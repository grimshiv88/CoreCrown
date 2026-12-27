// The main Core Powers against other players (data/corepowers.mjs), on the game's own server.
// The game shows the move; the server decides who it really holds, and for how long:
//  - holds: Gravity Well, Lift, Magnet Grip, Iron Chains and an Ambush Strike from the cloak lock
//    the players they reach (Core Override's locks.js: one lock at a time, 8 s safe after it)
//  - the Light-Bend Cloak: while it lasts, the cloaked player's spot is not sent to anyone (a
//    changed game still can't find them), unless that player's Scanner pulse reaches them
//  - Disguise: other players are sent a plain townsperson's look, with no gear or titles
// Everything is checked here: the power and the move are theirs, it has rested, the targets stand
// in reach on fighting ground. A hold on a player grows slower than on a monster (PVP_GROWTH), and
// less the higher the target's level is above the user's (the same gap rule as Core Override).
const C = require('../../public/js/data/corepowers.mjs');
const O = require('../../public/js/data/override.mjs');

const LAG = 3;              // metres of room for where a player really was
const CLOAK_MAX_S = 30;     // the longest a cloak can last, whatever the game says
const DISGUISE_MAX_S = 300;
const SCAN_MAX_S = 30;
const RECENT_CLOAK_MS = 1500; // an Ambush Strike just after the cloak broke still counts as from the cloak
const SLACK_MS = 300;
const HOLDS = ['pull', 'lift', 'magnet', 'chains', 'ambush'];
const SCAN_SKILL = 'scanner_pulse', SCAN_SKILL_R = 40;
const SCAN_GEAR = { scanner_2: 120 }; // (gear: only the Mk II finds cloaked players)

function createPowers({ now, players, sendTo, fights, locks, recard }) {
  const stats = { holds: 0, refused: 0, cloaks: 0, disguises: 0, scans: 0 };
  const refuse = () => { stats.refused++; return false; };
  const moveOf = (p, type) => Object.values(p.fight?.core || {}).find((m) => m.type === type) || null;

  // the move's own base and growth for a hold (the server works out the player numbers itself)
  function holdSecs(sk, user, target) {
    const raw = C.CORE_POWERS[sk.power]?.moves.find((m) => m.id === sk.id);
    const base = sk.type === 'ambush' ? 0.8 : raw?.pin ?? 1;
    const per = sk.type === 'ambush' ? 0.01 : raw?.pinPer ?? 0;
    const secs = C.lockFor(sk, base, per, true, false);
    return O.lockFor(user.fight?.level || 1, target.fight?.level || 1, secs);
  }

  // `p` used a holding move: { id: 'cp2', o: [player ids], x, z } (x, z: where a Gravity Well opened)
  function hold(p, msg) {
    const t = now();
    const id = typeof msg?.id === 'string' ? msg.id.slice(0, 4) : '';
    const sk = p.fight?.core?.[id];
    if (!sk || !HOLDS.includes(sk.type) || !fights.canFight(p, t) || fights.shielded(p, t) || locks.isLocked(p, t)) return refuse();
    if (sk.type === 'ambush' && !(cloaked(p, t) || t - (p.cloakEnded || 0) < RECENT_CLOAK_MS)) return refuse();
    p.rested ||= {};
    const key = `cph:${id}`;
    if (t - (p.rested[key] || -1e12) < (sk.cd || 1) * 1000 - SLACK_MS) return refuse();
    // where it reaches, and how many it may hold
    let cx = p.x, cz = p.z, r, most = 1;
    if (sk.type === 'pull') {
      const x = Number(msg.x), z = Number(msg.z);
      if (!Number.isFinite(x) || !Number.isFinite(z) || Math.hypot(x - p.x, z - p.z) > 4 + LAG) return refuse();
      cx = x; cz = z; r = (sk.radius || 8) + LAG; most = 12;
    } else if (sk.type === 'lift') { r = (sk.radius || 4) + LAG; most = 12; }
    else if (sk.type === 'ambush') r = 4 + LAG;
    else r = (sk.reach || 12) + LAG;
    const ids = (Array.isArray(msg.o) ? msg.o : [msg.o]).filter(Number.isInteger).slice(0, most);
    if (!ids.length) return refuse();
    p.rested[key] = t;
    reveal(p, t); // (using a power on someone shows you)
    let n = 0;
    for (const qid of new Set(ids)) {
      const q = players.get(qid);
      if (!q || q === p || q.place !== p.place || !fights.canFight(q, t) || fights.shielded(q, t)) continue;
      if (Math.hypot(q.x - cx, q.z - cz) > r || Math.abs(q.y - p.y) > r + 4) continue;
      const secs = holdSecs(sk, p, q);
      if (secs < O.MIN_LOCK || !locks.lock(q, secs, p)) continue;
      n++;
      stats.holds++;
      // the one held, the user and everyone who sees the one held: who, how (lifted or pinned), how long
      const news = JSON.stringify({ t: 'held', id: q.id, k: sk.type === 'lift' ? 'lift' : 'pin', secs, mv: sk.name, by: p.name, c: sk.color });
      const told = new Set([q, p, ...q.seenBy]);
      for (const v of told) sendTo(v, news);
    }
    return n > 0;
  }

  // ---------- the cloak, Disguise and the Scanner ----------
  const cloaked = (p, t = now()) => (p.cloakUntil || 0) > t;
  const disguised = (p, t = now()) => (p.disguiseUntil || 0) > t;

  // what their game shares of its powers (the 'cpow' act): the ones the server must know of
  function shared(p, a) {
    const t = now(), secs = Number(a.s) || 0;
    if (a.t === 'cloak') {
      const sk = moveOf(p, 'cloak');
      if (!sk || !(secs > 0)) return refuse();
      p.cloakUntil = t + Math.min(secs, (sk.secs || 4) + 0.5, CLOAK_MAX_S) * 1000;
      stats.cloaks++;
      return true;
    }
    if (a.t === 'disguise') {
      const sk = moveOf(p, 'disguise');
      if (!sk || !(secs > 0)) return refuse();
      const was = disguised(p, t);
      p.disguiseUntil = t + Math.min(secs, (sk.secs || 60) + 0.5, DISGUISE_MAX_S) * 1000;
      stats.disguises++;
      if (!was) recard(p);
      return true;
    }
    if (a.t === 'reveal') { reveal(p, t); return true; }
    if (a.t === 'scan') return scan(p, a, t);
    return true;
  }

  // a Scanner pulse from `p` (the Healer's Scanner, or the gear Scanner Mk II): cloaked players in
  // reach are sent to them until it fades
  function scan(p, a, t) {
    const skillR = p.fight?.skills?.has(SCAN_SKILL) ? SCAN_SKILL_R : 0;
    const gearR = Math.max(0, ...[...(p.fight?.scanners || [])].map((id) => SCAN_GEAR[id] || 0));
    const most = Math.max(skillR, gearR);
    const x = Number(a.x), z = Number(a.z);
    if (!most || !Number.isFinite(x) || !Number.isFinite(z) || Math.hypot(x - p.x, z - p.z) > 6) return refuse();
    p.scanAt = { x, z, r: Math.min(most, Math.max(1, Number(a.r) || most)) };
    p.scanUntil = t + Math.min(SCAN_MAX_S, Math.max(1, Number(a.s) || 10)) * 1000;
    stats.scans++;
    return true;
  }

  // a blow or a hold shows the cloaked (and ends a Disguise)
  function reveal(p, t = now()) {
    if (cloaked(p, t)) { p.cloakUntil = 0; p.cloakEnded = t; recard(p); } // (their card again: a long cloak may have let games forget them)
    if (disguised(p, t)) { p.disguiseUntil = 0; recard(p); }
  }

  // May `v` be sent where `q` is? Not while `q` is cloaked, unless `v`'s Scanner reaches them
  function sees(v, q, t = now()) {
    if (!cloaked(q, t)) return true;
    return (v.scanUntil || 0) > t && Math.hypot(q.x - v.scanAt.x, q.z - v.scanAt.z) <= v.scanAt.r;
  }

  // once a second: a Disguise that ran out shows the real look again
  function tick(t = now()) {
    for (const p of players.values()) {
      if (p.disguiseUntil && p.disguiseUntil <= t) { p.disguiseUntil = 0; recard(p); }
      if (p.cloakUntil && p.cloakUntil <= t) { p.cloakUntil = 0; p.cloakEnded = t; recard(p); }
    }
  }

  // the look others are sent of a disguised player: their own race, plain, with no gear or titles
  const lookOf = (p) => (disguised(p) && p.body ? { body: { race: p.body.race, form: p.body.form, stage: 0, age: p.body.age, look: {}, gear: {} }, tag: 'Townsperson' } : null);

  return { hold, shared, reveal, sees, tick, lookOf, cloaked, disguised, stats: () => ({ ...stats }) };
}

module.exports = { createPowers };
