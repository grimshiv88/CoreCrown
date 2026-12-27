// Elements: how strongly a character can call on each one. Shared by the game and the server.
//   - Your own elements (your race's, your class's, and any you were born with: c.elements) are the
//     strongest in your hands: OWN_POWER.
//   - Any other element still works, but much weaker: OTHER_POWER.
//   - The element opposite one of yours fights you: you can't call on it at all (Fire and Water,
//     Earth and Wind, Light and Dark, Lightning and Nature). Someone born with both halves of a pair
//     (both are their own) can use both.
//   - Plain steel, gold and a Unique Skill belong to no element: they are as strong as they are.
//   - Since 2026-11-30 a skill or spell of an element only comes to someone whose own element it is
//     (fitsElement); skills of no element come to anyone. An admin can still give one on purpose
//     (c.elementWaived, kept by the server).
// (no imports: skills.mjs uses this, and game-data.mjs leads back to skills.mjs)

export const OPPOSITE = {
  Fire: 'Water', Water: 'Fire',
  Earth: 'Wind', Wind: 'Earth',
  Light: 'Shadow', Shadow: 'Light',
  Lightning: 'Nature', Nature: 'Lightning',
};
// What each element does to a foe it hits (an EFFECTS id, data/items.mjs; how it plays out:
// data/ailments.mjs). A skill or spell of an element with no effect of its own has ELEMENT_CHANCE
// of this one. Steel and Gold have none.
export const ELEMENT_FX = { Fire: 'burn', Water: 'soak', Lightning: 'shock', Nature: 'poison', Earth: 'quake', Wind: 'gust', Light: 'dazzle', Shadow: 'wither' };
export const ELEMENT_CHANCE = 0.2;
export const OWN_POWER = 1.2;
export const OTHER_POWER = 0.6;
// an element core bought from the Core Surgeon (data/boughtcore.mjs, saved as c.boughtCore): weaker than born
export const BOUGHT_POWER = 0.9;

// Names changed on 2026-12-01 (no religious or occult words): the Dark element is Shadow, and a few
// words in Unique Skill names. A character saved before then is brought up to date when loaded;
// returns true when something changed.
const OLD_WORDS = { Alchemist: 'Chemist', Phoenix: 'Emberwing', Titan: 'Colossus', Leviathan: 'Tidemaw', Golem: 'Sentinel', Halo: 'Beacon', Seraph: 'Daybreak', Holy: 'Lumen', Grave: 'Murk', Wraith: 'Gloom', Blessing: 'Uplift', Rebirth: 'Reboot', Tomb: 'Vault' };
const OLD_NAMES = { 'Time Step': 'Stillcore Pulse', 'Core Override': 'Stillcore Pulse', 'Blade Saint': 'Blade Paragon', 'Saint\'s Grace': 'Lifewarden\'s Grace', 'Ox Strength': 'Boulder Strength' };
export function renameOld(c) {
  if (!c) return false;
  let changed = false;
  if (Array.isArray(c.elements) && c.elements.includes('Dark')) { c.elements = c.elements.map((e) => (e === 'Dark' ? 'Shadow' : e)); changed = true; }
  if (c.tank && c.tank.Dark !== undefined) { c.tank.Shadow ??= c.tank.Dark; delete c.tank.Dark; changed = true; }
  const u = c.uniqueSkill;
  if (u?.element === 'Dark') { u.element = 'Shadow'; changed = true; }
  if (typeof u?.name === 'string') {
    const name = OLD_NAMES[u.name] || u.name.replace(/[A-Za-z]+/g, (w) => OLD_WORDS[w] || w);
    if (name !== u.name) { u.name = name; changed = true; }
  }
  // (Time Step, then for a day the Unique Skill 'Core Override', is Stillcore Pulse: a freeze again.
  // Core Override is now a main Core Power, data/corepowers.mjs)
  if (u?.name === 'Stillcore Pulse' && u.kind !== 'freeze') {
    Object.assign(u, { kind: 'freeze', text: 'Your core sends one sharp pulse that stops the foes around you where they stand.', fit: 'potion_maker' });
    changed = true;
  }
  return changed;
}
export const elementsOf = (c) => (Array.isArray(c?.elements) ? c.elements : []);

// 'own', 'bought', 'other', 'opposite' or 'none' (no element: steel, gold, an unknown name)
export function affinity(c, el) {
  if (!OPPOSITE[el]) return 'none';
  const mine = elementsOf(c);
  if (mine.includes(el)) return 'own';
  if (c?.boughtCore?.el === el) return 'bought';
  return mine.some((e) => OPPOSITE[e] === el) ? 'opposite' : 'other';
}
// whether a skill or spell of element `el` may be held: one of your own elements, or none at all
export function fitsElement(c, el) { const a = affinity(c, el); return a === 'own' || a === 'bought' || a === 'none'; }
// the same for one skill or spell by id, counting the ones an admin gave on purpose
export const mayHold = (c, id, el) => fitsElement(c, el) || (Array.isArray(c?.elementWaived) && c.elementWaived.includes(id));
// how strong a blow in element `el` is in this character's hands (0: they can't use it)
export function elementPower(c, el) {
  const a = affinity(c, el);
  return a === 'own' ? OWN_POWER : a === 'bought' ? BOUGHT_POWER : a === 'other' ? OTHER_POWER : a === 'opposite' ? 0 : 1;
}
// the element of yours that `el` is opposite to (for the message), or null
export const opposedBy = (c, el) => elementsOf(c).find((e) => OPPOSITE[e] === el && !elementsOf(c).includes(el)) || null;
// why a skill or spell can't be used, in words, or '' when it can
export function blockedText(c, el, name) {
  const mine = opposedBy(c, el);
  return mine ? `${name} is ${el}, the opposite of your ${mine}: you can't call on it` : '';
}
// a short tag for windows: "Your element", "Weaker (60%)", "Opposite: can't use"
export function affinityTag(c, el) {
  const a = affinity(c, el);
  return a === 'own' ? `Your element (${Math.round(OWN_POWER * 100)}%)` : a === 'bought' ? `Bought core (${Math.round(BOUGHT_POWER * 100)}%)` : a === 'other' ? `Not your element (${Math.round(OTHER_POWER * 100)}%)` : a === 'opposite' ? 'Opposite element: can\'t use' : '';
}
