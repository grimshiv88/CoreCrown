// Fights between players out in the wild. Shared by the game (who it may aim at) and the live
// server (server/live/hub.js), which works out every blow itself.
//
//   - Inside a city's walls, a town or a village (the safe zones round every waystone, see
//     world-layout.mjs safeZoneAt) and inside buildings, nobody can hurt another player. Outside the
//     gates, and down in the caves, anyone may attack anyone.
//   - Children can't fight and can't be hurt by a player.
//   - Someone who has just risen at a shrine has SHIELD_MS of peace (they can't be hit, and their
//     own blows on players don't land until it ends).
//   - The game says what blow it struck (a swing, an arrow, a skill, a spell or a drone's shot, by its id) and at
//     whom; the server checks the attacker really has that skill or spell, that it is not still
//     resting, that the target is close enough, then works out the damage from both players' own
//     numbers (as in the Colosseum: arena.mjs duelDamage) and the blow's element (elements.mjs).
//   - A player slain by another must wait the full time before playing again (life.mjs).
import { safeZoneAt } from './world-layout.mjs';
import { duelStats, duelDamage } from './arena.mjs';
import { ITEMS, weaponReach, mythicSkill } from './items.mjs';
import { SKILLS } from './skills.mjs';
import { SPELLS, SELF_KINDS, spellPower } from './spells.mjs';
import { uniqueAbility } from './unique.mjs';
import { beastPower } from './beastpower.mjs';
import { corePowerOf, powerMoves } from './corepowers.mjs';
import { elementPower, elementsOf } from './elements.mjs';
import { RACES } from './game-data.mjs';
import { GADGETS } from './gadgets.mjs';

export const SHIELD_MS = 60 * 1000;
export const MAX_TARGETS = 5;      // one blow (a sweep, a burst) can catch this many players at most
export const SWING_GAP_MS = 300;   // the fastest anyone swings (a dagger is 0.38 s; this allows for lag)
export const ARROW_GAP_MS = 500;
export const CD_SLACK_MS = 300;    // a skill or spell may come this much before its rest is over (lag)
export const COMBAT_MS = 8000;     // hit or hurt by a player this recently: in a fight
export const HEAL_IN_FIGHT = 0.15; // in a fight, HP comes back at most this share of the most a second
export const SPELL_REACH = 14;     // (as world.js castSpell)
const LAG_REACH = 3;               // metres of room for where the other player really was

// May players fight here? `place` is the presence place ('out', 'cave:<id>', 'in:...', 'arena:...')
export function fightingGround(place, x, z) {
  if (place === 'out') return !safeZoneAt(x, z);
  return typeof place === 'string' && place.startsWith('cave:');
}

// What the server keeps of a character to work out blows (loaded when they come in, and again now
// and then as their level and gear change)
export function fighterOf(c) {
  const eq = c.equipped || {};
  const entry = (uid) => (c.inventory || []).find((s) => s.uid === uid);
  const we = eq.weapon && entry(eq.weapon);
  const weapon = we && ITEMS[we.id] ? { ...ITEMS[we.id], plus: we.plus || 0, spells: we.spells || [] } : null;
  const skills = new Set([...(c.skills || []), ...(c.techniques || []), ...(c.mastered || [])]);
  for (const uid of Object.values(eq)) for (const id of entry(uid)?.skills || []) skills.add(id);
  return {
    stats: duelStats(c), level: c.level || 1, child: !!c.child, elements: elementsOf(c), pact: c.pact || null,
    gift: !!RACES[c.race]?.skillGift, // (elves: skills ready sooner)
    weapon, skills, spells: new Set(c.spells || []),
    unique: c.uniqueSkill ? uniqueAbility(c) : null,
    beast: beastPower(c), // (only in monster form)
    core: corePowerOf(c) ? Object.fromEntries(powerMoves(c).map((m) => [m.id, m])) : null, // (the main power's moves, data/corepowers.mjs)
    downUntil: Number(c.downUntil) || 0,
    gadgets: new Set((c.inventory || []).filter((s) => GADGETS[s?.id]?.kind === 'drone').map((s) => s.id)), // (fighting drones in the bag)
    scanners: new Set((c.inventory || []).filter((s) => GADGETS[s?.id]?.kind === 'scan').map((s) => s.id)), // (a Scanner shows cloaked players: server/live/powers.js)
  };
}

// The blow `b` ({ k, id, n }) in this fighter's hands: { mult, magic, reach, gap, key } or null
// when they can't strike it (they don't have it, or its element is opposite theirs)
export function blowOf(f, b) {
  const w = f.weapon;
  const who = { elements: f.elements, pact: f.pact };
  const cd = (s) => Math.max(0, s * (f.gift ? 0.8 : 1) * 1000 - CD_SLACK_MS);
  if (b.k === 'swing') {
    if (w?.type === 'bow') return null;
    if (w?.type === 'staff' || w?.magic) {
      // a staff's plain bolt, in the first of your own elements
      return { mult: elementPower(who, f.elements[0]), magic: true, reach: SPELL_REACH + LAG_REACH, gap: SWING_GAP_MS, key: 'swing' };
    }
    const r = weaponReach(w);
    // the strongest a swing can be: the third blow of a combo (x1.45), a short blade's edge
    const top = 1.45 * r.sharp * (w ? 1 : 0.6);
    return { mult: Math.min(top, Math.max(0.3, Number(b.n) || 1)), magic: false, reach: 1 + r.reach * 1.5 * 1.3 + LAG_REACH, gap: SWING_GAP_MS, key: 'swing' };
  }
  if (b.k === 'arrow') {
    if (w?.type !== 'bow') return null;
    return { mult: weaponReach(w).sharp, magic: false, reach: weaponReach(w).range + LAG_REACH * 2, gap: ARROW_GAP_MS, key: 'arrow' };
  }
  if (b.k === 'skill') {
    let sk = null;
    if (b.id === 'unique') sk = f.unique;
    else if (b.id === 'mythic') sk = w ? mythicSkill(w, w.plus) : null;
    else if (b.id === 'beast') sk = f.beast;
    else if (f.skills.has(b.id)) sk = SKILLS[b.id];
    if (!sk?.mult) return null;
    const pw = sk.unique ? 1 : elementPower(who, sk.el);
    if (!pw) return null;
    const reach = sk.type === 'bolt' ? sk.reach : sk.type === 'sweep' ? sk.radius : sk.type === 'dash' ? (sk.dist || 6) + 2 : 3;
    // a Unique Skill hits with whichever is stronger, ATK or MATK (see world.js useSkill)
    const magic = sk.unique && !sk.magic ? f.stats.matk > f.stats.atk : !!sk.magic;
    return { mult: sk.mult * pw, magic, reach: (reach || 3) + LAG_REACH, gap: cd(sk.cd || 1), key: `s:${b.id}` };
  }
  // a shot from your Fighting Drone (data/gadgets.mjs): only a drone you carry, as often as it shoots
  if (b.k === 'gadget') {
    const g = GADGETS[b.id];
    if (g?.kind !== 'drone' || !f.gadgets?.has(b.id)) return null;
    return { mult: g.mult, magic: false, reach: g.range + LAG_REACH * 2, gap: Math.max(0, g.every * 1000 - CD_SLACK_MS), key: `g:${b.id}` };
  }
  if (b.k === 'power') {
    // a main power's attack move (data/corepowers.mjs): it hits with whichever is stronger, ATK or EATK
    const sk = f.core?.[b.id];
    if (!sk?.mult) return null;
    const reach = sk.type === 'ambush' ? 4 : (sk.reach || 4) + (sk.radius || 0);
    return { mult: sk.mult, magic: f.stats.matk > f.stats.atk, reach: reach + LAG_REACH, gap: cd(sk.cd || 1), key: `c:${b.id}`, virus: sk.type === 'virus' ? sk.secs || 8 : 0 };
  }
  if (b.k === 'spell') {
    const sp = SPELLS[b.id];
    if (!sp || !f.spells.has(b.id) || SELF_KINDS.includes(sp.kind) || !w?.spells?.includes(b.id)) return null;
    const pw = elementPower(who, sp.element);
    if (!pw) return null;
    const reach = sp.kind === 'nova' ? 6 : SPELL_REACH + (sp.kind === 'burst' ? 3.5 : 0);
    return { mult: spellPower(sp, who) * pw, magic: true, reach: reach + LAG_REACH, gap: cd(sp.cd), key: `p:${b.id}` };
  }
  return null;
}

// One blow's damage: { dmg, crit }
export const blowDamage = (att, def, blow, rnd = Math.random) => duelDamage(att.stats, def.stats, blow.mult, blow.magic, rnd);
