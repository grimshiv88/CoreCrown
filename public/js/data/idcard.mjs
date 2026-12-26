// Your ID: what other players see when they look you up (the card in the game, a friend's page and a
// Blacksmith's page on the website). Who can open it at all is your Status privacy (social.mjs
// PRIVACY: Public, Friends only, Private); these switches choose which parts it shows. They are set on
// the website (Profile, "Your ID"), and the server leaves out every part that is switched off, so a
// hidden part never reaches another player's screen. Your character in the world still carries what
// it holds and wears: these switches are for the ID, not for the 3D world.
// Shared by the game, the website and the server.

export const ID_PARTS = {
  level: { name: 'Level and rank', text: 'Your level and the rank that goes with it.', on: true },
  stats: { name: 'Stats', text: 'STR, AGI, DEX, STA and INT.', on: true },
  weapon: { name: 'Weapon', text: 'The weapon in your hand, with its name and maker if it has them.', on: true },
  armour: { name: 'Armour and clothes', text: 'What you wear, on your character picture.', on: true },
  power: { name: 'Power', text: 'The power your Heart Gem woke at level 10.', on: false },
  titles: { name: 'Titles', text: 'The titles you wear.', on: true },
  works: { name: 'Forged pieces', text: 'Blacksmiths: the pieces with your name on them, on your shop page.', on: true },
};
export const ID_ORDER = Object.keys(ID_PARTS);

// The player's main power, once their Heart Gem has woken it at level 10 (c.corePower, set by the powers rules).
export const powerOf = (c) => c?.corePower?.id || null;

// every part, on or off (unset = the part's own default)
export function shownOf(c) {
  const set = c?.shown && typeof c.shown === 'object' ? c.shown : {};
  return Object.fromEntries(ID_ORDER.map((k) => [k, typeof set[k] === 'boolean' ? set[k] : ID_PARTS[k].on]));
}
export const shows = (c, part) => shownOf(c)[part];

// what a save from the website may set: only known parts, only true or false
export function cleanShown(body) {
  if (!body || typeof body !== 'object') return null;
  const out = {};
  for (const k of ID_ORDER) if (typeof body[k] === 'boolean') out[k] = body[k];
  return out;
}
// a power's name for the ID (until the powers list is in, from its id: core_override -> Core Override)
export const powerName = (id) => String(id || '').split('_').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
