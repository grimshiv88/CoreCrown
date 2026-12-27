// The live world, held in the server's memory: every connected player, where they are, how they
// look, and who can see whom. Moves come in as players send them; about 20 times a second (a tick)
// each player is sent one message with where the players they see are now.
// This file knows nothing about sockets (see socket.js): each player has a `send(text)` and a
// `buffered` count, so the hub can be tested without a network.
const N = require('../../public/js/data/livenet.mjs');
const P = require('../../public/js/data/presence.mjs');
const W = require('../../public/js/data/weathercall.mjs');
const { createFights } = require('./pvp');
const { createLocks } = require('./locks');
const { createPowers } = require('./powers');

const CELL = N.SEE_FAR; // players are filed by square, so finding who is near looks at 9 squares, not everyone
const SLOW_CLIENT = 512 * 1024; // bytes waiting to go out: a player this far behind skips ticks until caught up
const r2 = (v) => Math.round(v * 100) / 100;

const cellKey = (place, x, z) => (place === 'out' ? `out|${Math.floor(x / CELL)}|${Math.floor(z / CELL)}` : place);

// options: now() (ms), anchors(x, z) -> true where a jump may land (portals, towns),
// onFlag(player, why) when a player keeps sending moves that can't be real,
// onKill(killer, victim) -> (a promise of) until when the victim must rest (see pvp.js)
// afloat(x, z) -> true where a ship can be (only there may a move go at a ship's speed)
function createHub({ now = Date.now, anchors = () => false, afloat = () => true, onFlag = () => {}, onKill } = {}) {
  const players = new Map(); // account id -> player
  const cells = new Map();   // cell key -> Set of players
  const lastSeen = new Map(); // account id -> { x, y, z, place, at }: where players who left were (a reconnect starts there)
  let champion = null; // the Colosseum's No.1 (a medal by their name)
  let ticks = 0;
  const stats = { ticks: 0, tickMs: 0, maxTickMs: 0, sentBytes: 0, refused: 0, dropped: 0 };

  function file(p) {
    const key = cellKey(p.place, p.x, p.z);
    if (key === p.cell) return;
    if (p.cell) { const s = cells.get(p.cell); s?.delete(p); if (s && !s.size) cells.delete(p.cell); }
    p.cell = key;
    let s = cells.get(key);
    if (!s) cells.set(key, (s = new Set()));
    s.add(p);
  }
  function unfile(p) {
    const s = cells.get(p.cell);
    s?.delete(p);
    if (s && !s.size) cells.delete(p.cell);
    p.cell = null;
  }

  const sendTo = (p, msg) => {
    const text = typeof msg === 'string' ? msg : JSON.stringify(msg);
    stats.sentBytes += text.length;
    try { p.send(text); } catch { /* the connection is closing */ }
  };
  // fights between players out in the wild (pvp.js)
  const fights = createFights({ now, players, sendTo, onKill });
  // Core Override (locks.js): domes, locked players, held blows, Rollback
  const locks = createLocks({ now, players, sendTo, fights });
  fights.useLocks(locks);
  // the main Core Powers on players (powers.js): holds, the cloak, Disguise, the Scanner
  const recard = (p) => { if (!p.body) return; const c = JSON.stringify({ t: 'in', p: [card(p)] }); for (const q of p.seenBy) sendTo(q, c); };
  const powers = createPowers({ now, players, sendTo, fights, locks, recard });

  // what others are told about a player when they come into view
  // (a Disguise: a plain look and a townsperson's tag, see powers.js; the real name stays for targets, trades and chat)
  const card = (p) => ({ id: p.id, name: p.name, body: p.body, pet: p.pet, x: p.x, y: p.y, z: p.z, heading: p.h, speed: p.s, pose: p.pose, medal: p.id === champion, ...(powers.lookOf(p) || {}) });
  // where they are now, as a short list (see livenet.mjs, message 's')
  const line = (p) => {
    if (p.lineVer !== p.ver) {
      const pt = p.pet ? [p.pet.k, p.pet.x, p.pet.y, p.pet.z, p.pet.h, p.pet.air, p.pet.s] : null;
      p.lineText = JSON.stringify([p.id, r2(p.x), r2(p.y), r2(p.z), Math.round(p.h * 1000) / 1000, r2(p.s), p.pose, pt]);
      p.lineVer = p.ver;
    }
    return p.lineText;
  };

  // A player signed in: `acc` is their account { id, username }, `conn` their connection,
  // `staff` true for an admin (their own powers let them fly fast and teleport)
  function join(acc, conn, { staff = false, weather = false } = {}) {
    const old = players.get(acc.id);
    if (old) { sendTo(old, { t: 'bye', why: 'You signed in somewhere else.' }); leave(acc.id); old.close?.(); }
    const back = lastSeen.get(acc.id);
    const p = {
      id: acc.id, name: acc.username, send: conn.send, close: conn.close, buffered: conn.buffered || (() => 0), staff, weather,
      x: 0, y: 0, z: 0, h: 0, s: 0, pose: '', place: 'out', pet: null, body: null, bodySig: '',
      placed: false, movedAt: now(), budget: 0, ver: 0, lineVer: -1, lineText: '',
      sees: new Map(), // the players this one sees -> the version of them last sent
      seenBy: new Set(), strikes: [], flaggedAt: 0, cell: null,
    };
    if (back && now() - back.at < 10 * 60 * 1000) Object.assign(p, { x: back.x, y: back.y, z: back.z, place: back.place, placed: true });
    players.set(p.id, p);
    sendTo(p, { t: 'hi', me: p.id, now: now(), tick: N.TICK_HZ });
    if (standing().length) sendTo(p, { t: 'w', l: orders });
    return p;
  }

  function leave(id) {
    const p = players.get(id);
    if (!p) return;
    players.delete(id);
    locks.left(p);
    if (p.placed) lastSeen.set(id, { x: p.x, y: p.y, z: p.z, place: p.place, at: now() });
    unfile(p);
    for (const q of p.seenBy) { q.sees.delete(id); sendTo(q, { t: 'out', ids: [id] }); }
    for (const q of p.sees.keys()) players.get(q)?.seenBy.delete(p);
  }

  // A move. Refused when it is further than they could have gone (they are told where they still are).
  function move(p, msg) {
    const to = N.cleanMove(msg);
    if (to.pose === 'sail' && !afloat(to.x, to.z)) to.pose = ''; // (no ship on dry land: a ship's speed only at sea)
    const t = now();
    // locked by a Core Override: held where they are (their own game is held still too)
    if (locks.isLocked(p, t)) { p.movedAt = t; return false; }
    // nobody walks into someone else's Core Override dome (it lets nobody in until it lets go)
    if (p.placed && locks.blocked(p, to, t)) { p.movedAt = t; sendTo(p, { t: 'fix', x: p.x, y: p.y, z: p.z, pl: p.place }); return false; }
    // coming back out of a cave or a building: no further from where they went in than they could
    // have gone in the time inside (a cave's far exit, say), unless at a portal or a town
    const backOut = p.placed && !p.staff && to.place === 'out' && p.place !== 'out' && p.out;
    if (backOut && !N.withinReach(p.out, to, t) && !anchors(to.x, to.z)) return refuse(p, to, t);
    if (p.placed && !p.staff && to.place === p.place) {
      // (just moved by an admin: the steps their game sends from the old spot are let go quietly
      // until it has put them on the new one; see relocate)
      if (t < (p.movedByAdmin || 0) && Math.hypot(to.x - p.x, to.z - p.z) > N.speedFor(to.pose) * 3) return false;
      const step = N.checkStep(p, to, p.budget, p.movedAt, t);
      if (!step.ok && !anchors(to.x, to.z)) {
        p.budget = step.budget;
        return refuse(p, to, t);
      }
      p.budget = step.ok ? step.budget : 0;
    } else p.budget = N.speedFor(to.pose);
    p.movedAt = t;
    p.x = to.x; p.y = to.y; p.z = to.z; p.h = to.heading; p.s = to.speed; p.pose = to.pose;
    const placeChanged = p.place !== to.place;
    p.place = to.place;
    if (p.place === 'out') p.out = { x: p.x, z: p.z, at: t };
    p.pet = to.pet;
    p.placed = true;
    p.ver++;
    file(p);
    locks.trail(p, t);
    if (placeChanged) for (const q of [...p.seenBy]) if (q.place !== p.place) unsee(q, p);
    return true;
  }

  // An admin moved this player (server/admin.js move): the server puts them on the new spot first,
  // and their game follows when it takes the change in (main.js adminTake). Not connected: the
  // spot they left is forgotten, so coming back in starts where they were moved to.
  function relocate(id, x, z) {
    const p = players.get(id);
    if (!p) { lastSeen.delete(id); return; }
    const t = now();
    Object.assign(p, { x, z, place: 'out', out: { x, z, at: t }, movedAt: t, budget: 0, placed: true, movedByAdmin: t + 15000 });
    p.ver++;
    file(p); // (who sees them is settled by the next view refresh)
  }

  // a move that can't be real: kept where they were, and told so
  function refuse(p, to, t) {
    stats.refused++;
    p.movedAt = t;
    const far = Math.round(Math.hypot(to.x - (p.place === 'out' || !p.out ? p.x : p.out.x), to.z - (p.place === 'out' || !p.out ? p.z : p.out.z)));
    strike(p, `jumped ${far} m (${to.pose || 'on foot'}${to.place !== p.place ? `, ${p.place} to ${to.place}` : ''})`);
    sendTo(p, { t: 'fix', x: p.x, y: p.y, z: p.z, pl: p.place });
    return false;
  }

  function strike(p, why) {
    const t = now();
    p.strikes = p.strikes.filter((s) => t - s < 60000);
    p.strikes.push(t);
    if (p.strikes.length >= N.STRIKES_TO_FLAG && t - p.flaggedAt > N.FLAG_EVERY_MS) {
      p.flaggedAt = t;
      onFlag(p, why);
    }
  }

  function setBody(p, body) {
    const b = N.cleanBody(body);
    if (!b?.race) return;
    const sig = P.bodySig(b);
    if (sig === p.bodySig) return;
    p.body = b; p.bodySig = sig;
    // everyone who sees them gets the new look
    const c = JSON.stringify({ t: 'in', p: [card(p)] });
    for (const q of p.seenBy) sendTo(q, c);
  }

  // Weather an admin called (the "Call the weather" power, see data/weathercall.mjs): kept here and
  // sent to everyone, so the whole world sees it. `o`: { k: kind, x, z, mins, h }; k 'natural' ends
  // every order. Only for an admin who holds that power.
  let orders = [];
  const standing = () => (orders = orders.filter((o) => o.until > now()));
  function callWeather(p, o) {
    if (!p.weather || !o) return false;
    const order = o.k === 'natural' ? null : W.makeOrder(o.k, Number(o.x), Number(o.z), Number(o.mins) || W.ORDER_MINS, now(), Number(o.h));
    if (!order && o.k !== 'natural') return false;
    orders = order ? [...standing(), order].slice(-W.ORDER_MAX) : [];
    const text = JSON.stringify({ t: 'w', l: orders });
    for (const q of players.values()) sendTo(q, text);
    return true;
  }

  // An attack, spell or monster update: passed to the players who see them
  // (a blow on someone else's monster goes only to that monster's owner)
  function act(p, a) {
    const clean = N.cleanAct(a);
    if (!clean || !p.placed) { stats.dropped++; return false; }
    const t = now();
    const kind = N.ACT_RATE[clean.k] ? clean.k : 'other';
    p.rates ||= {};
    const r = (p.rates[kind] ||= { at: t, n: 0 });
    if (t - r.at >= 1000) { r.at = t; r.n = 0; }
    if (++r.n > N.ACT_RATE[kind]) { stats.dropped++; return false; }
    // (the main powers' cloak, Disguise and Scanner: the server keeps them, see powers.js)
    if (clean.k === 'cpow' && !powers.shared(p, clean)) { stats.dropped++; return false; }
    if (clean.k === 'cpow' && clean.t === 'scan') return true; // (a Scanner pulse is the user's own)
    clean.i = p.id;
    const text = JSON.stringify({ t: 'a', a: clean });
    if (clean.o !== undefined) {
      const q = players.get(clean.o);
      if (q && q.place === p.place && Math.hypot(q.x - p.x, q.z - p.z) <= N.SEE_FAR * 1.25) sendTo(q, text);
      return true;
    }
    for (const q of p.seenBy) sendTo(q, text);
    return true;
  }

  function unsee(viewer, p) {
    viewer.sees.delete(p.id);
    p.seenBy.delete(viewer);
    sendTo(viewer, { t: 'out', ids: [p.id] });
  }

  // who `v` can see: the nearest players in the same place, up to MAX_SEEN, within SEE_FAR
  function view(v) {
    if (!v.placed) return [];
    const near = [];
    const far2 = N.SEE_FAR * N.SEE_FAR;
    const look = (key) => {
      const s = cells.get(key);
      if (!s) return;
      for (const q of s) {
        if (q === v || !q.body || !powers.sees(v, q)) continue; // (a cloaked player is nowhere to be seen)
        const d = (q.x - v.x) ** 2 + (q.z - v.z) ** 2;
        if (v.place !== 'out' || d <= far2) near.push([d, q]);
      }
    };
    if (v.place === 'out') {
      const cx = Math.floor(v.x / CELL), cz = Math.floor(v.z / CELL);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) look(`out|${cx + i}|${cz + j}`);
    } else look(v.place);
    if (near.length > N.MAX_SEEN) { near.sort((a, b) => a[0] - b[0]); near.length = N.MAX_SEEN; }
    return near.map((e) => e[1]);
  }

  function refreshView(v) {
    const want = view(v);
    const keep = new Set(want);
    const gone = [];
    for (const id of v.sees.keys()) {
      const q = players.get(id);
      if (!q || !keep.has(q)) { v.sees.delete(id); q?.seenBy.delete(v); gone.push(id); }
    }
    if (gone.length) sendTo(v, { t: 'out', ids: gone });
    const fresh = [];
    for (const q of want) {
      if (v.sees.has(q.id)) continue;
      v.sees.set(q.id, q.ver);
      q.seenBy.add(v);
      fresh.push(card(q));
    }
    if (fresh.length) sendTo(v, { t: 'in', p: fresh });
  }

  // One tick: who sees whom (every few ticks), then each player gets the moves of those they see
  function tick() {
    const start = process.hrtime.bigint();
    ticks++;
    if (ticks % N.VIEW_EVERY === 0) for (const v of players.values()) refreshView(v);
    const n = now();
    locks.tick(n);
    if (ticks % N.TICK_HZ === 0) powers.tick(n);
    for (const v of players.values()) {
      // (a locked player's screen is held still: nothing is sent until they are let go)
      if (!v.sees.size || v.buffered() > SLOW_CLIENT || (v.lockedUntil || 0) > n) continue;
      let parts = null;
      for (const [id, sent] of v.sees) {
        const q = players.get(id);
        if (!q || q.ver === sent || !powers.sees(v, q, n)) continue; // (cloaked: their spot is not sent)
        // players further off are sent less often (they look the same from there, and a crowded
        // square would otherwise send everyone 20 updates a second of 40 people)
        const every = v.place === q.place ? N.everyFor((q.x - v.x) ** 2 + (q.z - v.z) ** 2) : 1;
        if (every > 1 && (ticks + id) % every) continue;
        v.sees.set(id, q.ver);
        (parts ||= []).push(line(q));
      }
      if (parts) sendTo(v, `{"t":"s","n":${n},"m":[${parts.join(',')}]}`);
    }
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    stats.ticks++;
    stats.tickMs = stats.tickMs * 0.95 + ms * 0.05;
    stats.maxTickMs = Math.max(stats.maxTickMs, ms);
  }

  // forget where long-gone players were
  function sweep() {
    const t = now();
    for (const [id, s] of lastSeen) if (t - s.at > 10 * 60 * 1000) lastSeen.delete(id);
  }

  function setChampion(id) {
    if (id === champion) return;
    const was = champion;
    champion = id ?? null;
    // the medal moves: those who see either player get their card again
    for (const pid of [was, champion]) {
      const p = players.get(pid);
      if (!p?.body) continue;
      const c = JSON.stringify({ t: 'in', p: [card(p)] });
      for (const q of p.seenBy) sendTo(q, c);
    }
  }

  return {
    join, leave, move, relocate, setBody, act, callWeather, tick, sweep, setChampion,
    // fights between players: a blow, your HP, your numbers, and deaths told by the game's server
    hit: (p, m) => { powers.reveal(p); return fights.hit(p, m); },
    // a main power's hold on players: Gravity Well, Lift, Magnet Grip, Iron Chains, Ambush Strike (powers.js)
    cp: (p, m) => powers.hold(p, m),
    // Core Override (locks.js): use it, and its Rollback (the server's own record says where to)
    override: (p) => locks.override(p),
    rollback(p) {
      const to = locks.rollback(p);
      if (!to) return false;
      const t = now();
      Object.assign(p, { x: to.x, y: to.y, z: to.z, movedAt: t, budget: 0 });
      if (p.place === 'out') p.out = { x: p.x, z: p.z, at: t };
      p.ver++;
      file(p);
      sendTo(p, { t: 'rb', ...to });
      return true;
    },
    lock: (id, secs, by) => { const p = players.get(id); return !!p && locks.lock(p, secs, by); },
    reportHp: (p, hp) => fights.reportHp(p, hp),
    setFighter(id, f) { const p = players.get(id); if (p && f) fights.setFighter(p, f); },
    died(id, until) { const p = players.get(id); if (p) fights.died(p, until); },
    woke(id) { const p = players.get(id); if (p) fights.woke(p); },
    get: (id) => players.get(id) || null,
    count: () => players.size,
    // everyone connected, for the admins' "Online now" list
    list: () => [...players.values()].filter((p) => p.placed).map((p) => ({ id: p.id, name: p.name, x: p.x, z: p.z, place: p.place, pose: p.pose })),
    stats: () => ({ ...stats, players: players.size, cells: cells.size, fights: fights.stats(), locks: locks.stats(), powers: powers.stats() }),
    // tell one player something without closing their connection (the owner changed their character)
    tell(id, msg) { const p = players.get(id); if (p) sendTo(p, msg); },
    // tell everyone connected (a world boss rose or fell)
    tellAll(msg) { const text = JSON.stringify(msg); for (const p of players.values()) if (p.placed) sendTo(p, text); },
    // say something to one player (a kick, a notice) and close their connection when `close`
    kick(id, why) { const p = players.get(id); if (!p) return; sendTo(p, { t: 'bye', why }); leave(id); p.close?.(); },
  };
}

module.exports = { createHub };
