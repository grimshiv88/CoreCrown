// The live connection (a WebSocket at /live, see public/js/data/livenet.mjs): signs each player in
// with their game token, keeps out floods and bad messages, and hands the rest to the hub.
// Only runs on an always-on server (npm start, or the Docker image); on Vercel the game falls back
// to the slower way (see public/js/live.js).
const { WebSocketServer } = require('ws');
const N = require('../../public/js/data/livenet.mjs');
const { allPortals } = require('../../public/js/data/portals.mjs');
const WL = require('../../public/js/data/world-layout.mjs');
const { createHub } = require('./hub');

const MAX_PER_IP = Number(process.env.LIVE_MAX_PER_IP) || 8; // connections from one address
const BEAT_MS = 20000;     // the server checks each connection is still alive this often
const RECHECK_MS = 60000;  // ...and that the account is still allowed in (a ban takes them out)
const FIGHTER_MS = 30000;  // a player's fighting numbers (level, gear, skills) are read again this often

// Where a long jump may land: a portal (any portal: the trip costs coins in the game) or a town or
// landmark (where players come back to life, and where the Colosseum summons them)
// where a ship can be: water a few metres from the shore or further out (a ship's hull reaches a
// little past the waterline, and moves arrive a little late)
function makeAfloat() {
  const { seaAt } = require('../../public/js/data/boats.mjs');
  const q = {};
  return (x, z) => { seaAt(x, z, q); return q.depth > -2 || q.open > 0; };
}

function makeAnchors() {
  let list = null;
  return (x, z) => {
    if (!list) {
      list = [];
      try { for (const p of allPortals()) list.push({ x: p.x, z: p.z, r: N.ANCHOR_REACH.portal }); } catch (e) { console.error('live: portals', e.message); }
      try { for (const p of WL.placesWithPositions()) list.push({ x: p.x, z: p.z, r: N.ANCHOR_REACH.place }); } catch (e) { console.error('live: places', e.message); }
    }
    return list.some((a) => Math.abs(a.x - x) <= a.r && Math.abs(a.z - z) <= a.r && Math.hypot(a.x - x, a.z - z) <= a.r);
  };
}

// options:
//   server       the http server to share (the game's own address and port)
//   signIn(token) -> { account, staff } | { error }   (see index.js)
//   stillAllowed(id) -> true while the account may play (not banned)
//   onFlag(player, why)   a player keeps sending moves that can't be real
//   fighter(id) -> their numbers for fights between players (data/pvp.mjs fighterOf), or null
//   onKill(killer, victim) -> until when the victim rests (a player's blow slew them)
//   origins       other web addresses allowed to open it, besides the game's own (LIVE_ORIGINS)
//   trustProxy    true behind Caddy or nginx: the player's address is in X-Forwarded-For
function startLive({ server, signIn, stillAllowed = async () => true, onFlag = () => {}, fighter = async () => null, onKill, origins = [], trustProxy = false, now = Date.now }) {
  const hub = createHub({ now, anchors: makeAnchors(), afloat: makeAfloat(), onFlag, onKill });
  const wss = new WebSocketServer({ noServer: true, maxPayload: N.MAX_MESSAGE, perMessageDeflate: false, clientTracking: false });
  const perIp = new Map();
  const sockets = new Set();

  // (behind a proxy, the last address in X-Forwarded-For is the one the proxy itself saw: the ones
  // before it are whatever the player's browser sent, so they could be made up to dodge MAX_PER_IP)
  const addressOf = (req) => (trustProxy && String(req.headers['x-forwarded-for'] || '').split(',').pop().trim()) || req.socket.remoteAddress || '?';

  server.on('upgrade', (req, socket, head) => {
    let url;
    try { url = new URL(req.url, 'http://x'); } catch { socket.destroy(); return; }
    if (url.pathname !== N.PATH) return; // (some other upgrade; not ours)
    const origin = req.headers.origin || '';
    const host = req.headers.host || '';
    // only pages of this game may open a live connection (stops other sites using a player's browser)
    const sameSite = origin && (() => { try { return new URL(origin).host === host; } catch { return false; } })();
    if (origin && !sameSite && !origins.includes(origin)) { socket.write('HTTP/1.1 403 Forbidden\r\n\r\n'); socket.destroy(); return; }
    const ip = addressOf(req);
    if ((perIp.get(ip) || 0) >= MAX_PER_IP) { socket.write('HTTP/1.1 429 Too Many Requests\r\n\r\n'); socket.destroy(); return; }
    wss.handleUpgrade(req, socket, head, (ws) => opened(ws, ip));
  });

  function opened(ws, ip) {
    perIp.set(ip, (perIp.get(ip) || 0) + 1);
    sockets.add(ws);
    let player = null, alive = true, closed = false, signing = false;
    let windowAt = Date.now(), count = 0, lastMove = 0;
    const send = (text) => { if (ws.readyState === 1) ws.send(text); };
    const conn = { send, close: () => ws.close(4000, 'replaced'), buffered: () => ws.bufferedAmount };
    const bye = (why, code = 4001) => { send(JSON.stringify({ t: 'bye', why })); ws.close(code, why.slice(0, 100)); };
    const hello = setTimeout(() => { if (!player) bye('Sign in took too long.'); }, N.HELLO_MS);
    ws.on('pong', () => { alive = true; });
    const beat = setInterval(() => {
      if (!alive) { ws.terminate(); return; }
      alive = false;
      try { ws.ping(); } catch { /* closing */ }
    }, BEAT_MS);
    const recheck = setInterval(async () => {
      if (!player) return;
      try { if (!(await stillAllowed(player.id))) bye('You were taken out of the game by an admin.', 4003); } catch { /* the database is busy; try next time */ }
    }, RECHECK_MS);
    const readFighter = async () => { if (player) try { hub.setFighter(player.id, await fighter(player.id)); } catch { /* the database is busy; try next time */ } };
    const refight = setInterval(readFighter, FIGHTER_MS);

    ws.on('message', async (data, isBinary) => {
      if (closed) return;
      // a flood closes the connection; the game opens a new one after a pause
      const t = Date.now();
      if (t - windowAt >= 1000) { windowAt = t; count = 0; }
      if (++count > N.MAX_PER_SECOND) { bye('Too many messages.', 4008); return; }
      if (isBinary) return;
      let m;
      try { m = JSON.parse(data.toString()); } catch { return; }
      if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
      if (!player) {
        if (signing) return; // (still checking the sign-in)
        if (m.t !== 'hi' || typeof m.token !== 'string' || m.token.length > 200) { bye('Please sign in first.'); return; }
        signing = true;
        const who = await signIn(m.token).catch(() => ({ error: 'The server could not check your sign-in. Please try again.' }));
        if (closed) return;
        signing = false;
        if (who.error) { bye(who.error, who.banned ? 4003 : 4001); return; }
        clearTimeout(hello);
        player = hub.join(who.account, conn, { staff: !!who.staff, weather: !!who.weather });
        readFighter();
        return;
      }
      if (hub.get(player.id) !== player) return; // (signed in again elsewhere; this one is closing)
      switch (m.t) {
        case 'm':
          // (a game sends at most 20 moves a second; extra ones in the same moment are dropped)
          if (t - lastMove < N.SEND_MS * 0.5) return;
          lastMove = t;
          hub.move(player, m);
          break;
        case 'b': hub.setBody(player, m.body); break;
        case 'a': hub.act(player, m.a); break;
        case 'w': hub.callWeather(player, m); break;
        case 'h': hub.hit(player, m); break;
        case 'ov': hub.override(player); break;
        case 'cp': hub.cp(player, m); break;
        case 'rb': hub.rollback(player); break;
        case 'hp': hub.reportHp(player, Number(m.hp)); break;
        case 'ping': send(JSON.stringify({ t: 'pong', c: Number(m.c) || 0, n: now() })); break;
        default: break;
      }
    });
    ws.on('close', () => {
      closed = true;
      clearTimeout(hello); clearInterval(beat); clearInterval(recheck); clearInterval(refight);
      sockets.delete(ws);
      const n = (perIp.get(ip) || 1) - 1;
      if (n > 0) perIp.set(ip, n); else perIp.delete(ip);
      if (player && hub.get(player.id) === player) hub.leave(player.id);
    });
    ws.on('error', () => {});
  }

  // the world's heartbeat: 20 ticks a second (a late tick is not made up for: the next one comes on time)
  const period = 1000 / N.TICK_HZ;
  let next = Date.now() + period, timer = null, stopped = false;
  const loop = () => {
    if (stopped) return;
    try { hub.tick(); } catch (e) { console.error('live tick:', e); }
    next += period;
    const wait = next - Date.now();
    if (wait < -period * 5) next = Date.now() + period; // (the machine stalled: start counting again)
    timer = setTimeout(loop, Math.max(0, wait));
  };
  timer = setTimeout(loop, period);
  const sweeper = setInterval(() => hub.sweep(), 60000);

  return {
    hub,
    // closing the server (an update or restart): everyone is told, and their game reconnects by itself
    stop(why = 'The server is restarting. You will be back in a moment.') {
      stopped = true;
      clearTimeout(timer); clearInterval(sweeper);
      for (const ws of sockets) {
        try { ws.send(JSON.stringify({ t: 'bye', why, again: true })); ws.close(1012, 'restart'); } catch { /* gone */ }
      }
    },
  };
}

module.exports = { startLive };
