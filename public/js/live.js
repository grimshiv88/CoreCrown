// Live movement. Two ways, picked by the server (see main.js):
//  - startGameServer: the game runs on its own always-on server. One open connection to it carries
//    everything: it checks each move, tells you who is near and how they look, and sends where
//    they are 20 times a second (see data/livenet.mjs and server/live/).
//  - startLive: on Vercel, players close by send each other where they are about 10 times a second
//    through Supabase Realtime (a websocket); the slower server check says who is near.
//
// The world is cut into squares (CELL metres). You send into the square you stand in and listen to
// it and the 8 around it, so only players close by get your updates.
// It speaks Supabase Realtime's own small protocol (Phoenix channels, JSON), so no library is needed.

export const CELL = 120;
const SEND_MS = 100;        // at most 10 updates a second while you move
const STILL_MS = 2000;      // standing still: one update every 2 seconds, so you don't vanish
const HEARTBEAT_MS = 25000; // the connection's own "still here", which Realtime needs

import * as N from './data/livenet.mjs';
import { setServerNow } from './data/clock.mjs';

const r2 = (v) => Math.round(v * 100) / 100;
const TAU = Math.PI * 2;
// the squares to listen to for a spot (one channel for a cave or a building)
function roomsFor(place, x, z) {
  const tag = String(place || 'out').replace(/[^\w-]/g, '_');
  if (place !== 'out') return [`ar-${tag}`];
  const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), out = [];
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) out.push(`ar-out-${cx + i}_${cz + j}`);
  return out;
}
const myRoom = (place, x, z) => (place === 'out' ? `ar-out-${Math.floor(x / CELL)}_${Math.floor(z / CELL)}` : roomsFor(place, x, z)[0]);

// { url: 'https://<ref>.supabase.co', key: '<anon key>' }, my account id, and what to do with an update
// onAct gets the attacks and spells they do (see world.js actOther). onAdmin hears that the game's
// owner just changed your character (the server says so on your own channel, ar-me-<id>): only a nudge
// to look, as the change itself is always asked of the server.
export function startLive({ url, key }, myId, onMove, onState = () => {}, onAct = () => {}, onAdmin = () => {}) {
  const ownRoom = `ar-me-${myId}`;
  let ws = null, ref = 0, beat = null, closed = false, tries = 0;
  let joined = new Map(); // topic -> join ref
  let lastSent = null, lastAt = 0, wantRooms = [], lastSpot = null, near = false, acts = [];
  const socketUrl = `${url.replace(/^http/, 'ws').replace(/\/$/, '')}/realtime/v1/websocket?apikey=${encodeURIComponent(key)}&vsn=1.0.0`;

  const send = (msg) => { if (ws?.readyState === 1) ws.send(JSON.stringify(msg)); };
  const join = (room) => {
    const topic = `realtime:${room}`;
    if (joined.has(topic) || ws?.readyState !== 1) return; // (joined once the connection is open)
    const r = String(++ref);
    joined.set(topic, r);
    send({ topic, event: 'phx_join', payload: { config: { broadcast: { ack: false, self: false }, presence: { key: '', enabled: false }, postgres_changes: [], private: false }, access_token: key }, ref: r, join_ref: r });
  };
  const leave = (topic) => { send({ topic, event: 'phx_leave', payload: {}, ref: String(++ref), join_ref: joined.get(topic) }); joined.delete(topic); };
  function listen(rooms) {
    wantRooms = rooms;
    if (ws?.readyState !== 1) return;
    const want = new Set(rooms.map((r) => `realtime:${r}`));
    for (const t of [...joined.keys()]) if (!want.has(t)) leave(t);
    for (const r of rooms) join(r);
  }

  function connect() {
    if (closed) return;
    try { ws = new WebSocket(socketUrl); } catch { retry(); return; }
    joined = new Map();
    ws.onopen = () => {
      tries = 0; joined = new Map(); onState('on');
      beat = setInterval(() => send({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(++ref) }), HEARTBEAT_MS);
      listen(wantRooms);
    };
    ws.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.event === 'broadcast' && m.payload?.event === 'pos') {
        const p = m.payload.payload;
        if (p && p.i !== myId && Number.isFinite(p.x) && Number.isFinite(p.z)) onMove(p);
      } else if (m.event === 'broadcast' && m.payload?.event === 'act') {
        const p = m.payload.payload;
        if (p && p.i !== myId && typeof p.k === 'string') onAct(p);
      } else if (m.event === 'broadcast' && m.payload?.event === 'admin' && m.topic === `realtime:${ownRoom}`) {
        onAdmin();
      } else if (m.event === 'phx_reply' && m.payload?.status === 'error') onState('refused', m.payload?.response);
    };
    ws.onclose = () => { clearInterval(beat); beat = null; onState('off'); retry(); };
    ws.onerror = () => {};
  }
  function retry() { if (!closed) setTimeout(connect, Math.min(30000, 1000 * 2 ** tries++)); }
  connect();

  return {
    // called every frame with where you are; sends when you moved (at most 10 a second)
    update(spot, anyoneNear) {
      listen([...roomsFor(spot.place, spot.x, spot.z), ownRoom]);
      lastSpot = spot; near = !!anyoneNear;
      if (!anyoneNear || ws?.readyState !== 1) return;
      const now = performance.now();
      const moved = !lastSent || lastSent.place !== spot.place || lastSent.pose !== spot.pose
        || Math.hypot(spot.x - lastSent.x, spot.z - lastSent.z) > 0.03 || Math.abs(spot.y - lastSent.y) > 0.05
        || Math.abs(spot.heading - lastSent.heading) > 0.03 || Math.abs(spot.speed - lastSent.speed) > 0.2;
      if (now - lastAt < (moved ? SEND_MS : STILL_MS)) return;
      lastSent = { ...spot }; lastAt = now;
      const topic = `realtime:${myRoom(spot.place, spot.x, spot.z)}`;
      send({ topic, event: 'broadcast', payload: { type: 'broadcast', event: 'pos',
        payload: { i: myId, x: r2(spot.x), y: r2(spot.y), z: r2(spot.z), h: Math.round(spot.heading * 1000) / 1000, s: r2(spot.speed), p: spot.pose || '' } },
      ref: String(++ref), join_ref: joined.get(topic) });
    },
    // an attack or spell you just did, for players close by to see (at most 8 a second)
    act(a) {
      if (!lastSpot || !near || ws?.readyState !== 1 || !a) return;
      // (monster updates have their own pace: see world.js)
      if (a.k !== 'mobs' && a.k !== 'mobhit' && a.k !== 'mobwon') {
        const now = performance.now();
        acts = acts.filter((t) => now - t < 1000);
        if (acts.length >= 8) return;
        acts.push(now);
      }
      const topic = `realtime:${myRoom(lastSpot.place, lastSpot.x, lastSpot.z)}`;
      send({ topic, event: 'broadcast', payload: { type: 'broadcast', event: 'act', payload: { ...a, i: myId } }, ref: String(++ref), join_ref: joined.get(topic) });
    },
    get on() { return ws?.readyState === 1; },
    stop() { closed = true; clearInterval(beat); try { ws?.close(); } catch { /* gone */ } },
  };
}

// The game's own server. `token` is your sign-in; handlers:
//   onMove(m)       a player you see moved: { i, x, y, z, h, s, p, pt }
//   onPlayers(list) everyone you see now, with body and name (each time someone comes or goes)
//   onAct(a)        an attack, spell or monster update from a player you see
//   onFix(spot)     the server did not accept your move: you are back at { x, y, z }
//   onState(state, why)  'on', 'off', or 'bye' (the server closed the connection and says why)
//   onFight(m)      a fight between players (see data/pvp.mjs): m.t is 'hit' (your blow landed),
//                   'hurt' (a player hit you), 'dead' (a player slew you), 'kill', 'nofight' or
//                   'war' (a slaying counted in a war between nations: m.text)
//   onAdmin()       the game's owner just changed your character (main.js adminTake asks the server for it)
//   onBoss(m)       a world boss rose, woke, fell or fled: m.b is the boss (see data/worldbosses.mjs)
//   onWeather(list) the weather an admin has called, for everyone (see data/weathercall.mjs)
export function startGameServer(token, { onMove, onPlayers, onAct, onFix = () => {}, onState = () => {}, onFight = () => {}, onAdmin = () => {}, onBoss = () => {}, onWeather = () => {} }) {
  let ws = null, closed = false, tries = 0, signedIn = false, pinger = null;
  let lastSent = null, lastAt = 0, body = null, bodySent = '', me = null, lastHp = null;
  const seen = new Map(); // id -> their card (body, name, where), for onPlayers
  const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${N.PATH}`;
  const send = (m) => { if (ws?.readyState === 1 && signedIn) ws.send(JSON.stringify(m)); };
  const ping = () => { if (ws?.readyState === 1) ws.send(JSON.stringify({ t: 'ping', c: performance.now() })); };
  const told = () => onPlayers([...seen.values()]);

  function connect() {
    if (closed) return;
    try { ws = new WebSocket(url); } catch { retry(); return; }
    ws.onopen = () => ws.send(JSON.stringify({ t: 'hi', token }));
    ws.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      switch (m.t) {
        case 's':
          for (const r of m.m || []) {
            const c = seen.get(r[0]);
            if (c) Object.assign(c, { x: r[1], y: r[2], z: r[3], heading: r[4], speed: r[5], pose: r[6] });
            onMove({ i: r[0], x: r[1], y: r[2], z: r[3], h: r[4], s: r[5], p: r[6], pt: r[7] });
          }
          break;
        case 'in': for (const p of m.p || []) seen.set(p.id, p); told(); break;
        case 'out': for (const id of m.ids || []) seen.delete(id); told(); break;
        case 'a': if (m.a && m.a.i !== me) onAct(m.a); break;
        case 'admin': onAdmin(); break;
        case 'w': onWeather(m.l); break;
        case 'boss': if (m.b) onBoss(m); break;
        case 'fix': if ([m.x, m.y, m.z].every(Number.isFinite)) { lastSent = null; onFix(m); } break;
        case 'hit': case 'hurt': case 'dead': case 'kill': case 'nofight': case 'war': onFight(m); break;
        // a Core Override (data/override.mjs): a dome opened near you, you were locked or let go, your Rollback
        case 'dome': case 'lock': case 'free': case 'rb': onFight(m); break;
        // a main power held a player (server/live/powers.js): you, or someone you see
        case 'held': onFight(m); break;
        case 'pong': if (Number.isFinite(m.n)) setServerNow(m.n + (performance.now() - (Number(m.c) || 0)) / 2); break;
        case 'hi':
          me = m.me; signedIn = true; tries = 0; lastSent = null; bodySent = ''; lastHp = null;
          if (Number.isFinite(m.now)) setServerNow(m.now);
          clearInterval(pinger); pinger = setInterval(ping, N.PING_MS); ping();
          onState('on');
          break;
        case 'bye':
          onState('bye', m.why);
          // signed out, banned, or signed in somewhere else: no coming back (a restart: back in a moment)
          if (!m.again) closed = true;
          break;
        default: break;
      }
    };
    ws.onclose = () => {
      signedIn = false; clearInterval(pinger);
      if (seen.size) { seen.clear(); told(); }
      onState('off');
      retry();
    };
    ws.onerror = () => {};
  }
  // (a little randomness, so a restarted server isn't hit by every player in the same moment)
  function retry() { if (!closed) setTimeout(connect, Math.min(30000, 500 * 2 ** tries++) * (0.75 + Math.random() * 0.5)); }
  connect();

  return {
    // called often with where you are; sends when you moved (at most 20 a second, once a second standing still)
    update(spot) {
      if (!signedIn) return;
      if (body && !bodySent) this.body(body); // (just signed in again: the server needs your look)
      const now = performance.now();
      const moved = !lastSent || lastSent.place !== spot.place || lastSent.pose !== spot.pose
        || Math.hypot(spot.x - lastSent.x, spot.z - lastSent.z) > 0.03 || Math.abs(spot.y - lastSent.y) > 0.05
        || Math.abs(spot.heading - lastSent.heading) > 0.03 || Math.abs(spot.speed - lastSent.speed) > 0.2
        || JSON.stringify(spot.pet || null) !== JSON.stringify(lastSent.pet || null);
      if (now - lastAt < (moved ? N.SEND_MS : N.STILL_MS)) return;
      lastSent = { ...spot }; lastAt = now;
      const pt = spot.pet ? { k: spot.pet.k, x: r2(spot.pet.x), y: r2(spot.pet.y), z: r2(spot.pet.z), h: Math.round((spot.pet.h || 0) * 1000) / 1000, air: r2(spot.pet.air || 0), s: spot.pet.s || 0 } : null;
      const h = ((spot.heading % TAU) + TAU) % TAU; // (turning round and round must not run past what the server takes)
      send({ t: 'm', x: r2(spot.x), y: r2(spot.y), z: r2(spot.z), h: Math.round(h * 1000) / 1000, s: r2(spot.speed), p: spot.pose || '', pl: spot.place, pt });
    },
    // how you look: race, colours and gear (sent again whenever it changes)
    body(b) { body = b; const sig = JSON.stringify(b); if (sig !== bodySent && signedIn) { bodySent = sig; send({ t: 'b', body: b }); } },
    act(a) { if (a) send({ t: 'a', a }); },
    callWeather(o) { send({ t: 'w', ...o }); }, // (an admin with that power: see data/weathercall.mjs)
    // a blow at other players: { o: [ids], k, id, n } (the server works out whether it lands)
    hit(b) { send({ t: 'h', ...b }); },
    // a Core Override where you stand (the server finds who it locks), and its Rollback
    override(o) { send({ t: 'ov', x: r2(o.x), y: r2(o.y), z: r2(o.z) }); },
    rollback() { send({ t: 'rb' }); },
    // a main power's hold on players it reached: { id: 'cp2', o: [ids], x, z } (the server checks it)
    hold(b) { send({ t: 'cp', ...b }); },
    get me() { return me; },
    // your HP, when it changes (the server keeps it for fights between players)
    hp(n) { if (Math.round(n) !== lastHp) { lastHp = Math.round(n); send({ t: 'hp', hp: lastHp }); } },
    get on() { return signedIn; },
    stop() { closed = true; clearInterval(pinger); try { ws?.close(); } catch { /* gone */ } },
  };
}
