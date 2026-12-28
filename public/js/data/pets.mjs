// Every creature is its own: two wolves of the same level, or two horses from the same herd, differ
// in size, speed, strength, health and colour (its "nature", rolled when it is born). A creature you
// tame or buy keeps its nature for life, and from then on it is a pet with a record of its own:
// a level, EXP from the kills it helps with, skills it learns as it grows, its health, and the
// order you gave it (fight beside you, just follow, stay, or wait at home or on your land).
// A pet whose health runs out dies: a Phoenix Feather brings it back within REVIVE_SECS real
// seconds, and after that it is gone for good.
import { expToNext } from './game-data.mjs';
import { ITEMS } from './items.mjs';
import { MOUNTS } from './mounts.mjs';
import { BEASTS } from './beasts.mjs';
import { toWorld } from './world-layout.mjs';

export const REVIVE_SECS = 15;      // real seconds a Phoenix Feather still works after a death
export const REVIVE_ITEM = 'phoenix_feather';
export const REVIVE_HP = 0.4;       // the share of its health something revived comes back with
export const PET_MAX_LEVEL = 999;
export const SKILL_EVERY = 5;       // a pet learns its next skill every 5 levels it gains with you

// ---------- natures ----------
const mulberry = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const rollSeed = () => 1 + Math.floor(Math.random() * 2147483646);
// The nature that goes with a seed (the same on every player's screen). Most creatures are near the
// middle; a few are plainly bigger, faster, stronger or tougher than their kin.
//   size, spd, str, hp: multipliers (1 = the usual for its kind)
//   shade: -2..2 (darker to lighter coat), tone: -1..1 (cooler to warmer)
export function natureOf(seed) {
  const r = mulberry(seed | 0);
  const bell = (lo, hi) => { const k = (r() + r()) / 2; return Math.round((lo + (hi - lo) * k) * 100) / 100; };
  return { seed: seed | 0, size: bell(0.84, 1.18), spd: bell(0.82, 1.2), str: bell(0.78, 1.24), hp: bell(0.78, 1.24), shade: Math.round(bell(-2.4, 2.4)) || 0, tone: Math.round(bell(-1.4, 1.4)) || 0 };
}
// its nature in a word or two ("Big, swift"), or '' for an ordinary one
export function natureWords(n) {
  const w = [];
  const say = (v, hi, lo) => { if (v >= 1.1) w.push(hi); else if (v <= 0.9) w.push(lo); };
  say(n.size, 'big', 'small'); say(n.spd, 'swift', 'slow'); say(n.str, 'strong', 'weak'); say(n.hp, 'tough', 'frail');
  return w.join(', ');
}
// a colour of its kind, shifted to this creature's shade and tone (a few fixed steps, so bodies of
// the same shade share their materials)
export function tint(hex, n) {
  if (!n || (!n.shade && !n.tone) || !/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  const v = parseInt(hex.slice(1), 16);
  let r = (v >> 16) & 255, g = (v >> 8) & 255, b = v & 255;
  const l = n.shade * 0.07;
  const lift = (c) => (l >= 0 ? c + (255 - c) * l : c * (1 + l));
  r = lift(r) * (1 + n.tone * 0.05); g = lift(g); b = lift(b) * (1 - n.tone * 0.06);
  const to = (c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, '0');
  return `#${to(r)}${to(g)}${to(b)}`;
}
// every colour of a look (an animal's coat, belly… or a dragon's scales, wings…) tinted alike
export function tintAll(colors, n, keys) {
  const out = { ...colors };
  for (const k of keys) if (typeof out[k] === 'string') out[k] = tint(out[k], n);
  return out;
}
const SHADES = ['very dark', 'dark', '', 'pale', 'very pale'];
export const coatWord = (n) => [SHADES[(n.shade || 0) + 2], n.tone > 0 ? 'warm' : n.tone < 0 ? 'cool' : ''].filter(Boolean).join(', ') || 'the usual colour';

// ---------- pets ----------
// what each kind of pet is made of (multipliers on the numbers for its level)
const KIND = {
  horse: { hp: 1, atk: 0.6, def: 0.6 }, wild_horse: { hp: 1, atk: 0.7, def: 0.6 }, donkey: { hp: 0.8, atk: 0.5, def: 0.7 }, camel: { hp: 1.2, atk: 0.6, def: 0.7 },
  peak_wyvern: { hp: 2.4, atk: 1.5, def: 1.2 }, frost_wyvern: { hp: 2.4, atk: 1.5, def: 1.2 }, fire_wyvern: { hp: 2.4, atk: 1.55, def: 1.2 },
  storm_dragon: { hp: 5, atk: 2.2, def: 1.6 }, frost_dragon: { hp: 5.4, atk: 2.1, def: 1.7 }, fire_dragon: { hp: 5, atk: 2.3, def: 1.6 },
};
// The skills a pet learns, in order: the first when it becomes yours, then one every SKILL_EVERY
// levels it gains with you. (What each does is in petStats below and in world.js petFight.)
export const PET_SKILLS = {
  kick: { name: 'Kick', icon: '🦵', text: 'Told to fight, it kicks the foe beside it.' },
  sure_foot: { name: 'Sure-footed', icon: '🐾', text: '8% faster, walking and at the gallop.' },
  thick_hide: { name: 'Thick Hide', icon: '🛡️', text: '20% more defence.' },
  second_wind: { name: 'Second Wind', icon: '💨', text: 'Out of a fight, its wounds close three times as fast.' },
  trample: { name: 'Trample', icon: '💥', text: 'Its kick strikes every foe within 3 m.' },
  stout_heart: { name: 'Stout Heart', icon: '❤️', text: '20% more health.' },
  fleet: { name: 'Fleet', icon: '⚡', text: 'Another 10% faster.' },
  bite: { name: 'Bite and Breath', icon: '💥', text: 'Told to fight, it bites, or breathes on the foe from afar.' },
  tail_sweep: { name: 'Tail Sweep', icon: '🌀', text: 'Every 8 seconds its tail strikes every foe near it.' },
  iron_scales: { name: 'Iron Scales', icon: '🛡️', text: '20% more defence.' },
  roar: { name: 'Roar', icon: '📣', text: 'Every 20 seconds its roar holds the foes within 15 m still for 2 seconds.' },
  deep_breath: { name: 'Deep Breath', icon: '🔥', text: 'Its bite and breath do 30% more.' },
  sky_heart: { name: 'Sky Heart', icon: '🪽', text: '10% faster in the air and on the ground.' },
  fury: { name: 'Ancient Fury', icon: '💢', text: 'Below a third of its health, it strikes half again as hard.' },
};
const STEED_SKILLS = ['kick', 'sure_foot', 'thick_hide', 'second_wind', 'trample', 'stout_heart', 'fleet'];
const BEAST_SKILLS = ['bite', 'tail_sweep', 'iron_scales', 'roar', 'deep_breath', 'sky_heart', 'fury'];
export const mountOf = (item) => ITEMS[item]?.mount || null;
export const isBeastPet = (item) => !!MOUNTS[mountOf(item)]?.beast;
// Where a pet goes when sent to one of your plots (a place from world.petPlaces()): the resting place
// built there for its kind (a Stable, a Dragon Roost...), else the island it is on, else "Property".
// { label: for the button, to: for the message, x, z: where it waits }
export function petPlace(place, item) {
  const rest = place.rests?.[isBeastPet(item) ? 'beast' : 'steed'];
  if (rest) return { label: rest.name, to: `your ${rest.name.toLowerCase()}`, x: rest.x, z: rest.z };
  return { label: place.isle || 'Property', to: place.isle || 'your property', x: place.x, z: place.z };
}
export const skillLine = (item) => (isBeastPet(item) ? BEAST_SKILLS : STEED_SKILLS);
export const ORDERS = {
  fight: { name: 'Fight with me', text: 'It follows you and fights whatever attacks you, or whatever you set it on.' },
  follow: { name: 'Just follow me', text: 'It follows you and keeps out of every fight.' },
  stay: { name: 'Stay here', text: 'It waits where it is until you call it.' },
};
const firstOrder = (item) => (isBeastPet(item) ? 'fight' : 'stay'); // (a horse waits where you leave it, as it always has)

// A new pet's record. `seed`: the nature of the creature it was (or a fresh one, for a bought one);
// `level`: the creature's level when you tamed it (a great beast keeps its might)
export function newPet(item, { seed = rollSeed(), level = null } = {}) {
  const id = mountOf(item);
  const lv = Math.max(1, Math.min(PET_MAX_LEVEL, Math.round(level ?? (BEASTS[id]?.levels[0] || 1))));
  return { seed: seed | 0, level: lv, exp: 0, ups: 0, hp: null, skills: [skillLine(item)[0]], order: firstOrder(item), at: null };
}
// your pet's record, made the first time it is needed (a pet from before pets had records)
export function petOf(c, item, init) {
  c.pets ??= {};
  return (c.pets[item] ??= newPet(item, init));
}
// what a pet can do now: health, attack, defence, and how much faster than its kind it moves
export function petStats(item, pet) {
  const k = KIND[mountOf(item)] || KIND.horse, n = natureOf(pet.seed), has = (s) => pet.skills.includes(s);
  return {
    maxHp: Math.round((40 + pet.level * 6) * k.hp * n.hp * (has('stout_heart') ? 1.2 : 1)),
    atk: Math.round((6 + pet.level * 0.9) * k.atk * n.str * (has('deep_breath') ? 1.3 : 1)),
    def: Math.round((2 + pet.level * 0.8) * k.def * (has('thick_hide') || has('iron_scales') ? 1.2 : 1)),
    speed: Math.round(n.spd * (has('sure_foot') ? 1.08 : 1) * (has('fleet') ? 1.1 : 1) * (has('sky_heart') ? 1.1 : 1) * 100) / 100,
    size: n.size, nature: n,
  };
}
export const petExpToNext = (level) => expToNext(level, null);
// EXP for a kill it helped with. Returns { levels, learned: [skill ids] }
export function petGainExp(item, pet, n) {
  const out = { levels: 0, learned: [] };
  if (pet.level >= PET_MAX_LEVEL || !(n > 0)) return out;
  pet.exp += Math.round(n);
  const line = skillLine(item);
  while (pet.level < PET_MAX_LEVEL && pet.exp >= petExpToNext(pet.level)) {
    pet.exp -= petExpToNext(pet.level);
    pet.level += 1; pet.ups = (pet.ups || 0) + 1; out.levels += 1;
    if (pet.ups % SKILL_EVERY === 0) {
      const next = line.find((s) => !pet.skills.includes(s));
      if (next) { pet.skills.push(next); out.learned.push(next); }
    }
  }
  if (out.levels) pet.hp = null; // (a level heals it)
  return out;
}

// ---------- where a released pet goes: the wild place that suits its kind ----------
const HABITAT = {
  horse: ['the Amberfields plains', 690, 420], wild_horse: ['the Amberfields plains', 690, 420], donkey: ['the hills of Northmarch', 830, 330], camel: ['the Sunscar Dunes', 290, 880],
  fire_wyvern: ['the Dragon Peaks', 800, 120], fire_dragon: ['the volcanoes of the Dragon Peaks', 800, 120],
  frost_wyvern: ['the Whiteveil Icefield', 240, 110], frost_dragon: ['the Whiteveil Icefield', 240, 110],
  peak_wyvern: ['the Stonecrown Highlands', 1010, 440], storm_dragon: ['the Stonecrown Highlands', 1010, 440],
};
export function habitatOf(item) {
  const h = HABITAT[mountOf(item)];
  return h ? { name: h[0], ...toWorld(h[1], h[2]) } : null;
}

// ---------- taming a dragon or wyvern by offering it meat (see creatures.js 'feed') ----------
export const OFFER_FEEDS = { wyvern: 4, dragon: 7 }; // offerings before it trusts you
export const OFFER_CALM = 60;    // seconds it leaves you alone after eating
export const OFFER_BRIDLE = 0.1; // each offering it has eaten also helps a Dragon Bridle hold
export const offerItem = (has) => Object.keys(ITEMS).find((id) => id.startsWith('raw_') && has(id)) || null;

// ---------- what the server keeps (whatever a game sends, only these fields, in range) ----------
export function cleanPets(p) {
  const out = {};
  if (!p || typeof p !== 'object') return out;
  for (const [item, r] of Object.entries(p).slice(0, 24)) {
    if (ITEMS[item]?.kind !== 'mount' || !r || typeof r !== 'object') continue;
    const int = (v, lo, hi, d) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : d);
    const line = skillLine(item);
    const at = r.at && Number.isFinite(r.at.x) && Number.isFinite(r.at.z) ? { x: Math.round(r.at.x), z: Math.round(r.at.z), label: String(r.at.label || 'your land').slice(0, 40) } : r.at === 'home' ? 'home' : null;
    out[item] = {
      seed: int(r.seed, 1, 2147483647, 1), level: int(r.level, 1, PET_MAX_LEVEL, 1), exp: int(r.exp, 0, 1e12, 0), ups: int(r.ups, 0, PET_MAX_LEVEL, 0),
      hp: r.hp == null ? null : int(r.hp, 1, 1e9, null),
      skills: [...new Set((Array.isArray(r.skills) ? r.skills : []).filter((s) => line.includes(s)))].slice(0, line.length),
      order: ORDERS[r.order] ? r.order : firstOrder(item), at,
    };
    if (!out[item].skills.length) out[item].skills = [line[0]];
  }
  return out;
}
