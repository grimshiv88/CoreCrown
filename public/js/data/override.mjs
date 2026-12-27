// Core Override (Mohammed, 2026-12-26): the user's core sends out a signal that locks every core
// around it. Nothing is magic and no time is stopped: a grey dome opens, and every Construct inside
// (monsters and players alike) is locked in place, their screen held still, while the user moves.
// The blows the user lands inside are held back and all land at once when the lock lets go.
// Shared by the game (world.js, overridefx.js) and the live server (server/live/hub.js, pvp.js).
//
//   - It grows with its level and has no top. On monsters the lock lasts LOCK_BASE + LOCK_PER_LEVEL
//     a level. On players it always grows too, but slower at the top (Mohammed chose this for every
//     power on 2026-12-26): about 4 seconds more by level 1000, and still a little more
//     after. The dome is DOME_BASE + DOME_PER_LEVEL a level wide.
//   - It rests REST_S (one minute) after each use.
//   - A Construct far above the user's level shakes it off sooner (the level-gap rule).
//   - Great beasts, world bosses and bosses are never locked; nobody is locked in a safe zone.
//   - Its support moves open with its level: Signal Jam (a released foe can't use skills or
//     Element Arts for a while), Virus (a released foe's defence drops for a while) and Rollback
//     (press it again while it rests: back to where you stood, and your health, ROLLBACK_S ago).
//
// Since 2026-12-27 it is one of the main Core Powers (data/corepowers.mjs, id 'override', the rarest
// roll, never bought): its level is the power's own level, raised by using it. Its three moves are
// Virus Strike (cp1), the dome (cp2) and Rollback (cp3); Signal Jam is a technique on the dome.
// When the held blows land, the locked are thrown back (harder the more blows were held).

import { powerLevel } from './corepowers.mjs';

export const LOCK_BASE = 3;          // seconds
export const LOCK_PER_LEVEL = 0.05;  // seconds more for every level (on monsters)
export const DOME_BASE = 6;          // metres (radius)
export const DOME_PER_LEVEL = 0.01;  // metres more for every level
export const REST_S = 60;
export const ROLLBACK_S = 5;         // how far back Rollback takes you
export const ROLLBACK_REST_S = 60;
export const JAM_LEVEL = 50, VIRUS_LEVEL = 100, ROLLBACK_LEVEL = 200;
export const JAM_BASE = 2, JAM_PER_LEVEL = 0.01;   // seconds of Signal Jam after the release
export const VIRUS_SECS = 8, VIRUS_DEF = 0.75;     // defence kept while the Virus runs
export const NAME = 'Core Override';
export const KIND = 'override';

const r1 = (v) => Math.round(v * 10) / 10;
export const overrideLevel = (c) => (c?.corePower?.id === 'override' ? powerLevel(c.corePower.xp) : 1);
export const lockSecs = (level) => r1(LOCK_BASE + LOCK_PER_LEVEL * Math.max(1, level));
// on a player: grows without end, but slowly: per x 20 x ln(1 + L/20), the shared rule for every
// Core Power (corepowers.mjs lockSecs with vsPlayer): +3.9 s at level 1000, +4.6 s at 2000
export const lockSecsPvp = (level) => r1(LOCK_BASE + LOCK_PER_LEVEL * 20 * Math.log(1 + Math.max(1, level) / 20));
// after any lock a player can't be locked again for this long (shared with the other Core Powers)
export const LOCK_IMMUNE_MS = 8000;
export const domeRadius = (level) => r1(DOME_BASE + DOME_PER_LEVEL * Math.max(1, level));
export const jamSecs = (level) => (level >= JAM_LEVEL ? r1(JAM_BASE + JAM_PER_LEVEL * level) : 0);
export const hasVirus = (level) => level >= VIRUS_LEVEL;
export const hasRollback = (level) => level >= ROLLBACK_LEVEL;

// How long a Construct of level `foe` stays locked by a user of level `you`: the full time at or
// below the user's level, less the further above it (the same gap measure as fights: creatures.js)
export function lockFor(you, foe, secs) {
  const g = Math.max(0, (foe || 1) - (you || 1)) / (10 + (you || 1) * 0.15);
  return r1(secs / (1 + g * g));
}
// Too short to matter: not locked at all
export const MIN_LOCK = 0.5;

// Whether a point is inside a dome { x, z, r } (the dome is a half-sphere standing on the ground;
// only the ground circle matters for who is inside)
export const insideDome = (d, x, z, pad = 0) => Math.hypot(x - d.x, z - d.z) < d.r + pad;

// The whole power at a level, as the game shows it
export function overrideAt(level) {
  return { level, secs: lockSecs(level), pvpSecs: lockSecsPvp(level), radius: domeRadius(level), rest: REST_S, jam: jamSecs(level), virus: hasVirus(level), rollback: hasRollback(level) };
}
export function overrideText(level) {
  const o = overrideAt(level);
  const extra = [
    o.jam ? `Signal Jam: freed foes can't use skills or Element Arts for ${o.jam} s` : `Signal Jam opens at level ${JAM_LEVEL}`,
    o.virus ? `Virus: freed foes keep only ${Math.round(VIRUS_DEF * 100)}% of their defence for ${VIRUS_SECS} s` : `Virus opens at level ${VIRUS_LEVEL}`,
    o.rollback ? `Rollback: use it again while it rests to go back to where you stood, and your health, ${ROLLBACK_S} s ago` : `Rollback opens at level ${ROLLBACK_LEVEL}`,
  ];
  return `Locks every core within ${o.radius} m: monsters for ${o.secs} s, players for ${o.pvpSecs} s; your blows inside land all at once when it lets go. ${extra.join('. ')}.`;
}

// The dome move of a Core Power holder (corepowers.mjs powerMove 'cp2', `sk.level` its power level)
// with everything the dome needs. Virus and Rollback are moves of their own, so the dome carries
// neither; Signal Jam comes with the technique (sk.jam: its base seconds).
export function overrideMove(sk) {
  const lv = Math.max(1, sk.level || 1);
  return { ...sk, level: lv, radius: domeRadius(lv), secs: lockSecs(lv), pvpSecs: lockSecsPvp(lv), rest: REST_S,
    jam: sk.jam > 0 ? r1(sk.jam + JAM_PER_LEVEL * lv) : 0, virus: false, rollback: false };
}

// Thrown back when the held blows land: players at this speed along the ground (metres a second,
// dying away over about half a second: world.js hazardToss), monsters this many metres
export const PUSH_BASE = 4, PUSH_PER_BLOW = 1.2, PUSH_MAX = 14;
export const pushSpeed = (blows) => (blows > 0 ? Math.min(PUSH_MAX, PUSH_BASE + PUSH_PER_BLOW * blows) : 0);
export const pushMetres = (blows) => (blows > 0 ? Math.min(5, 0.6 + 0.4 * blows) : 0);
