// Seeing other players: every few moments each game says where its player is, and hears back
// who else is close by in the same place (out in the world, the same cave, or the same building).
// The server keeps only the latest spot of each player; nothing here is saved for long.

export const SEE_FAR = 160;        // metres: players further away than this are not sent to you
export const MAX_SEEN = 40;        // at most this many other players are sent at once
export const GONE_MS = 12000;      // a player not heard from for this long has left (closed the game)
export const POLL_MS = 1200;        // how often the game reports in while someone is near (without live movement)
export const POLL_LIVE_MS = 2500;  // ...and with live movement, which moves them in between
export const POLL_ALONE_MS = 4000; // ...and while nobody is
export const POLL_SERVER_MS = 5000; // ...and on the game's own server, where the live connection does the rest
export const SLOTS = ['weapon', 'head', 'body', 'legs', 'feet', 'shield'];
const INLAY_IDS = ['silver', 'gold', 'emberglass', 'rime_crystal', 'bog_amber', 'fire_opal']; // (data/forging.mjs INLAYS)

import { cleanWorn } from './titles.mjs';

const num = (v, lo, hi, d = 0) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const word = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
const round = (v, k = 100) => Math.round(v * k) / k;
// How far from the spawn a spot can be, in metres: past the whole world (640 km × 400 km, see
// world-layout.mjs), so a spot anywhere on the map is kept as it is. (It was 100 km, which pulled
// everyone in the far lands, Mirehaven, the Fae Isles, the Dragon Peaks, out into the open sea.)
export const SPOT_FAR = 4e5;

// Where you are: 'out' in the open world, 'cave:<id>' underground, 'in:<what>:<x>,<z>' in a building,
// or 'arena:<fight>' in a Colosseum fight (the two fighters and those watching that fight)
export const placeKey = (v) => (/^(out|cave:[\w-]{1,40}|in:[\w-]{1,40}:-?\d{1,6},-?\d{1,6}|arena:\d{1,12})$/.test(String(v || '')) ? String(v) : 'out');

// A player's spot and pose, cleaned up (whatever a game sends, only these fields, in range)
export function cleanSpot(s = {}) {
  return {
    x: round(num(s.x, -SPOT_FAR, SPOT_FAR)), y: round(num(s.y, -1e4, 1e4)), z: round(num(s.z, -SPOT_FAR, SPOT_FAR)),
    heading: round(num(s.heading, -100, 100), 1000),
    speed: round(num(s.speed, 0, 12)),
    place: placeKey(s.place),
    // what they are doing that changes how they look: riding, sitting, lying down (asleep or knocked out)
    // (and 'swing': a blow, seen in a Colosseum fight)
    pose: ['ride', 'sit', 'lie', 'dead', 'fly', 'swim', 'swing', 'sail'].includes(s.pose) ? s.pose : '',
  };
}

// The tamed dragon or wyvern with them (ridden or at their side), their hatchling ('h:<kind>'), their
// horse ('m:<kind>') or the boat they sail ('b:<kind>', with s for how much sail is set):
// which beast, where it is, which way it faces, how high it flies, and (a hatchling) how big it is
// (`more`: the other tamed creatures out with them as companions, up to 4; k 'none' when only those are out)
export function cleanPet(p, top = true) {
  if (!p || typeof p !== 'object' || !/^([hmb]:)?\w{1,24}$/.test(String(p.k || ''))) return null;
  const out = {
    k: String(p.k),
    x: round(num(p.x, -SPOT_FAR, SPOT_FAR)), y: round(num(p.y, -1e4, 1e4)), z: round(num(p.z, -SPOT_FAR, SPOT_FAR)),
    h: round(num(p.h, -100, 100), 1000), air: round(num(p.air, 0, 700)),
    s: round(num(p.s, 0, 5, 0), 1000),
  };
  if (top && Array.isArray(p.more)) {
    const more = p.more.slice(0, 4).map((q) => cleanPet(q, false)).filter((q) => q && !q.k.startsWith('b:'));
    if (more.length) out.more = more;
  }
  return out;
}

// The torches a player has stood in the ground (see progress.js placeTorch): at most 10 [x, z] spots
export const TORCHES_MAX = 10;
export const TORCH_SEE_FAR = 240; // metres: torches further away than this are not sent to you
export function cleanTorches(list) {
  if (!Array.isArray(list)) return null;
  return list.slice(0, TORCHES_MAX).map((t) => [Number(t?.x ?? t?.[0]), Number(t?.z ?? t?.[1])])
    .filter(([x, z]) => Number.isFinite(x) && Number.isFinite(z) && Math.abs(x) < SPOT_FAR && Math.abs(z) < SPOT_FAR)
    .map(([x, z]) => [round(x, 10), round(z, 10)]);
}

// How a player's body looks: race, form, evolution, colours and what they wear
export function cleanBody(b) {
  if (!b || typeof b !== 'object') return null;
  const look = {};
  if (b.look && typeof b.look === 'object') {
    for (const [k, v] of Object.entries(b.look).slice(0, 24)) {
      if (!/^\w{1,24}$/.test(k)) continue;
      if (typeof v === 'string' && v.length <= 40) look[k] = v;
      else if (typeof v === 'number' && Number.isFinite(v)) look[k] = v;
      else if (typeof v === 'boolean') look[k] = v;
    }
  }
  const gear = {};
  for (const slot of SLOTS) {
    const g = b.gear?.[slot];
    if (g && typeof g.id === 'string' && /^\w{1,40}$/.test(g.id)) gear[slot] = { id: g.id, plus: Math.round(num(g.plus, 0, 99)), ...(INLAY_IDS.includes(g.inl) ? { inl: g.inl } : {}),
      // a forged weapon's own look (data/forgeprint.mjs lookCode)
      ...(slot === 'weapon' && typeof g.look === 'string' && /^[0-9a-z]{29,36}$/.test(g.look) ? { look: g.look } : {}) };
  }
  return {
    race: word(b.race, 24), form: word(b.form, 16) || 'monster', stage: Math.round(num(b.stage, 0, 20)),
    age: b.age == null ? null : Math.round(num(b.age, 0, 10000)), look, gear,
    // the titles they wear (up to 3), shown under their name (data/titles.mjs; an older game sends one `title`)
    ...((t) => (t.length ? { titles: t } : {}))(cleanWorn(b.titles ?? [b.title])),
  };
}

// The same body, as text, to tell when it changes
export const bodySig = (b) => JSON.stringify(b || null);
