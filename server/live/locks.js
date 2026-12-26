// Core Override on the live server (see public/js/data/override.mjs): the domes, which players they
// lock, the blows held back until the lock lets go, Signal Jam and Virus after it, the walls nobody
// may walk through, and Rollback. Everything is worked out here from the server's own record of
// where everyone is and what they hold: the game only says "I used it" or "roll me back".
//
// Shared with the other Core Powers: lock(p, secs, by) locks any player (a pin, a lift...), and
// after any lock a player can't be locked again for LOCK_IMMUNE_MS.
const O = require('../../public/js/data/override.mjs');
const N = require('../../public/js/data/livenet.mjs');

const SLACK_MS = 300;       // a use may come this much early (lag), as with skills (pvp.mjs CD_SLACK_MS)
const TRAIL_MS = 250;       // how often where a player was is kept, for Rollback
const MAX_DOMES = 64;

// fights: pvp.js (canFight, shielded, slay); players: the hub's map; sendTo(p, msg)
function createLocks({ now, players, sendTo, fights }) {
  const domes = [];          // { owner, place, x, y, z, r, until, inside: Set of ids }
  const locked = new Set();  // players locked now
  const stats = { overrides: 0, locks: 0, refused: 0, rollbacks: 0 };

  const isLocked = (p, t = now()) => (p.lockedUntil || 0) > t;

  // Lock a player for `secs`, by `by` (a player): false when they can't be locked now
  function lock(q, secs, by, after = {}) {
    const t = now();
    if (isLocked(q, t) || t < (q.lockImmuneUntil || 0) || !(secs > 0)) return false;
    q.lockedUntil = t + secs * 1000;
    q.lockBy = by?.id ?? null;
    q.held = [];
    q.after = after; // { jam: seconds, virus: true } once it lets go
    locked.add(q);
    stats.locks++;
    sendTo(q, { t: 'lock', secs, by: by?.name || '' });
    return true;
  }

  // Let a player go: their screen moves again, and every blow held back lands at once
  function release(q, t) {
    locked.delete(q);
    q.lockedUntil = 0;
    q.lockImmuneUntil = t + O.LOCK_IMMUNE_MS;
    const after = q.after || {};
    if (after.jam > 0) q.jamUntil = t + after.jam * 1000;
    if (after.virus) q.virusUntil = t + O.VIRUS_SECS * 1000;
    sendTo(q, { t: 'free', jam: after.jam || 0 });
    const held = q.held || [];
    q.held = []; q.after = null;
    if (!held.length || !players.has(q.id)) return;
    const dmg = held.reduce((n, h) => n + h.dmg, 0);
    const by = [...new Set(held.map((h) => h.by.name))];
    q.hp = Math.max(0, q.hp - dmg);
    q.combatAt = t;
    sendTo(q, { t: 'hurt', by: by.join(', '), from: held[held.length - 1].by.id, dmg, crit: held.some((h) => h.crit), hp: q.hp });
    for (const p of new Set(held.map((h) => h.by))) if (players.has(p.id)) sendTo(p, { t: 'hit', o: q.id, dmg: held.filter((h) => h.by === p).reduce((n, h) => n + h.dmg, 0), crit: false, hp: q.hp, max: q.maxHp });
    if (q.hp <= 0) {
      const last = held[held.length - 1].by;
      fights.slay(players.get(last.id) || last, q, t);
    }
  }

  // A blow on a locked player: held back (true), to land when the lock lets go
  function hold(q, p, dmg, crit) {
    if (!isLocked(q)) return false;
    q.held.push({ by: p, dmg, crit });
    return true;
  }

  // `p` used Core Override where the server has them
  function override(p) {
    const t = now();
    const f = p.fight, u = f?.unique;
    if (!u || u.type !== 'override' || isLocked(p, t) || !fights.canFight(p, t)) return refuse();
    p.rested ||= {};
    if (t - (p.rested.override || -1e12) < O.REST_S * 1000 - SLACK_MS) return refuse();
    p.rested.override = t;
    stats.overrides++;
    const level = u.level || f.level || 1;
    const r = O.domeRadius(level), monsterSecs = O.lockSecs(level), pvpSecs = O.lockSecsPvp(level);
    const d = { owner: p.id, place: p.place, x: p.x, y: p.y, z: p.z, r, until: t + monsterSecs * 1000, inside: new Set() };
    for (const q of players.values()) if (q.place === p.place && O.insideDome(d, q.x, q.z)) d.inside.add(q.id);
    while (domes.length >= MAX_DOMES) domes.shift();
    domes.push(d);
    const after = { jam: O.jamSecs(level), virus: O.hasVirus(level) };
    // every player inside who may be fought is locked (less long the further above the user's level)
    for (const id of d.inside) {
      const q = players.get(id);
      if (!q || q === p || !fights.canFight(q, t) || fights.shielded(q, t)) continue;
      const secs = O.lockFor(level, q.fight?.level || 1, pvpSecs);
      if (secs >= O.MIN_LOCK) lock(q, secs, p, after);
    }
    // everyone near sees the dome
    const msg = { t: 'dome', x: d.x, y: d.y, z: d.z, r, secs: monsterSecs, by: p.name };
    for (const q of players.values()) {
      if (q.place !== p.place || Math.hypot(q.x - d.x, q.z - d.z) > N.SEE_FAR + r) continue;
      sendTo(q, q === p ? { ...msg, mine: true } : msg);
    }
    return true;
  }
  function refuse() { stats.refused++; return false; }

  // May `p` step to `to`? Not into a dome that is up, unless it is theirs or they stood in it as it opened
  function blocked(p, to, t = now()) {
    for (const d of domes) {
      if (d.until <= t || d.place !== to.place || d.owner === p.id || d.inside.has(p.id)) continue;
      if (O.insideDome(d, to.x, to.z) && !O.insideDome(d, p.x, p.z)) return true;
    }
    return false;
  }

  // keep where a player was (for Rollback): a short trail, every TRAIL_MS
  function trail(p, t = now()) {
    p.trail ||= [];
    const last = p.trail[p.trail.length - 1];
    if (last && t - last.t < TRAIL_MS) return;
    p.trail.push({ t, x: p.x, y: p.y, z: p.z, place: p.place, hp: p.hp });
    while (p.trail.length && t - p.trail[0].t > (O.ROLLBACK_S + 2) * 1000) p.trail.shift();
  }
  // Rollback: the spot (and health) the server had for them ROLLBACK_S ago, or null
  function rollback(p) {
    const t = now();
    const u = p.fight?.unique;
    if (!u || u.type !== 'override' || !O.hasRollback(u.level || 1) || isLocked(p, t)) { refuse(); return null; }
    p.rested ||= {};
    if (t - (p.rested.rollback || -1e12) < O.ROLLBACK_REST_S * 1000 - SLACK_MS) { refuse(); return null; }
    const back = (p.trail || []).find((e) => t - e.t <= O.ROLLBACK_S * 1000 + 200 && e.place === p.place);
    if (!back) { refuse(); return null; }
    p.rested.rollback = t;
    stats.rollbacks++;
    if (Number.isFinite(back.hp) && back.hp > p.hp) { p.hp = Math.min(p.maxHp, back.hp); p.hpAt = t; }
    p.trail = [];
    return { x: back.x, y: back.y, z: back.z, hp: p.hp };
  }

  function tick(t = now()) {
    for (const q of locked) if (!players.has(q.id)) locked.delete(q); else if (q.lockedUntil <= t) release(q, t);
    while (domes.length && domes[0].until <= t) domes.shift();
  }
  // a player left: nothing of theirs is held
  function left(p) { locked.delete(p); }

  return { lock, isLocked, hold, override, blocked, trail, rollback, tick, left, domes: () => domes, stats: () => ({ ...stats, locked: locked.size, domes: domes.length }) };
}

module.exports = { createLocks };
