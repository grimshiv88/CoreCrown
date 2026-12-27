// Fights between players in the live world (see public/js/data/pvp.mjs for the rules).
// The game only says which blow it struck and at whom; everything else is checked and worked out
// here: whether both stand on fighting ground, whether the attacker has that blow and it has
// rested, whether the target is in reach, the damage, and each player's HP in the fight.
// A player's HP comes from their own game (monsters, potions, rest) as `hp` messages: a fall in HP
// is always taken, a rise only as fast as a fight allows (so a game can't make itself unkillable).
const V = require('../../public/js/data/pvp.mjs');
const { SHIELD_MS } = V;
const { VIRUS_DEF } = require('../../public/js/data/override.mjs');

// players: the hub's map of players; sendTo(p, msg); onKill(killer, victim) when a blow slays
function createFights({ now, players, sendTo, onKill = () => {}, rnd = Math.random }) {
  const stats = { blows: 0, refused: 0, kills: 0 };
  let locks = null; // Core Override (locks.js), set by the hub: locked players can't strike, blows on them wait

  // a fighter's numbers came in (on joining, and again now and then)
  function setFighter(p, f) {
    p.fight = f;
    p.maxHp = Math.max(1, f.stats.hp);
    if (!Number.isFinite(p.hp)) p.hp = p.maxHp;
    p.hp = Math.min(p.hp, p.maxHp);
    p.downUntil = Math.max(p.downUntil || 0, f.downUntil || 0);
  }
  const down = (p, t) => (p.downUntil || 0) > t;
  const shielded = (p, t) => (p.downUntil || 0) + SHIELD_MS > t;
  const canFight = (p, t) => p.fight && !p.fight.child && !down(p, t) && p.placed && V.fightingGround(p.place, p.x, p.z);

  // their own game says how much HP they have now
  function reportHp(p, hp) {
    if (!p.fight || !Number.isFinite(hp) || locks?.isLocked(p)) return; // (a locked game is held still)
    const t = now();
    const want = Math.max(0, Math.min(p.maxHp, Math.round(hp)));
    if (want <= p.hp || t - (p.combatAt || 0) > V.COMBAT_MS) { p.hp = want; p.hpAt = t; return; }
    // in a fight: back up only as fast as HEAL_IN_FIGHT allows
    const room = p.maxHp * V.HEAL_IN_FIGHT * Math.min(10, (t - (p.hpAt || t)) / 1000);
    p.hp = Math.min(want, Math.round(p.hp + room));
    p.hpAt = t;
  }

  // a blow: { o: [target ids], k: 'swing'|'arrow'|'skill'|'spell'|'gadget', id, n } (n: a swing's combo strength)
  function hit(p, msg) {
    const t = now();
    const ids = (Array.isArray(msg?.o) ? msg.o : [msg?.o]).filter(Number.isInteger).slice(0, V.MAX_TARGETS);
    if (!ids.length || !canFight(p, t)) return refuse(p, 'You can\'t fight here.');
    if (shielded(p, t)) return refuse(p, 'You have just risen at the Beacon: you can\'t strike other players for a moment.');
    if (locks?.isLocked(p, t)) return refuse(p, null);
    // (Signal Jam, after a Core Override: no skills or Element Arts for a while)
    if ((p.jamUntil || 0) > t && (msg.k === 'skill' || msg.k === 'spell')) return refuse(p, 'Your core is jammed: no skills or Element Arts for a moment.');
    const blow = V.blowOf(p.fight, { k: msg.k, id: typeof msg.id === 'string' ? msg.id.slice(0, 40) : '', n: msg.n });
    if (!blow) return refuse(p, null);
    p.rested ||= {};
    if (t - (p.rested[blow.key] || 0) < blow.gap) return refuse(p, null);
    p.rested[blow.key] = t;
    for (const id of [...new Set(ids)]) {
      const q = players.get(id);
      if (!q || q === p || q.place !== p.place || !canFight(q, t) || shielded(q, t)) continue;
      if (Math.hypot(q.x - p.x, q.z - p.z) > blow.reach || Math.abs(q.y - p.y) > blow.reach + 4) continue;
      // (a Core Override's Virus: their defence is down for a while)
      const guard = (q.virusUntil || 0) > t ? { ...q.fight, stats: { ...q.fight.stats, def: q.fight.stats.def * VIRUS_DEF, mdef: q.fight.stats.mdef * VIRUS_DEF } } : q.fight;
      const { dmg, crit } = V.blowDamage(p.fight, guard, blow, rnd);
      p.combatAt = q.combatAt = t;
      if (blow.virus > 0) q.virusUntil = Math.max(q.virusUntil || 0, t + blow.virus * 1000); // (Core Override's Virus Strike)
      stats.blows++;
      // locked by a Core Override: the blow is held back and lands with the rest when it lets go
      if (locks?.hold(q, p, dmg, crit)) { sendTo(p, { t: 'hit', o: q.id, dmg, crit, hp: q.hp, max: q.maxHp, held: true }); continue; }
      q.hp = Math.max(0, q.hp - dmg);
      sendTo(q, { t: 'hurt', by: p.name, from: p.id, dmg, crit, hp: q.hp });
      sendTo(p, { t: 'hit', o: q.id, dmg, crit, hp: q.hp, max: q.maxHp });
      if (q.hp <= 0) slay(p, q, t);
    }
    return true;
  }
  function refuse(p, why) {
    stats.refused++;
    if (why && now() - (p.toldAt || 0) > 3000) { p.toldAt = now(); sendTo(p, { t: 'nofight', why }); }
    return false;
  }
  function slay(p, q, t) {
    stats.kills++;
    q.downUntil = t + 1; // (no more blows land; the real wait comes back from onKill)
    sendTo(q, { t: 'dead', by: p.name });
    sendTo(p, { t: 'kill', name: q.name });
    Promise.resolve(onKill(p, q)).then((until) => { if (Number.isFinite(until)) q.downUntil = Math.max(q.downUntil, until); q.hp = q.maxHp; }).catch((e) => console.error('pvp kill:', e));
  }
  // a death from anything else (a monster, a fall), told by the game's server: until when they rest
  function died(p, until) {
    p.downUntil = Math.max(p.downUntil || 0, until || now());
    p.hp = p.maxHp;
  }
  // an admin ended their wait
  function woke(p) { p.downUntil = 0; }

  return { setFighter, reportHp, hit, died, woke, slay, canFight, shielded, useLocks(l) { locks = l; }, stats: () => ({ ...stats }) };
}

module.exports = { createFights };
