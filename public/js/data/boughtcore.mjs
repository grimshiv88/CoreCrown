// A bought element core (Mohammed, 2026-12-26): a rich player can have one extra ELEMENT core fitted
// into their body by the Core Surgeon, high in the far mountains, for a very high price in coins
// earned in the game and rare materials. Only an element (Fire, Water...) can be bought, never a main
// power, and it is clearly weaker than an element you were born with: a born element hits at
// OWN_POWER (120%), a bought one at BOUGHT_POWER (90%), any other at OTHER_POWER (60%). It can be
// used freely in a fight alongside your natural power and elements.
// Rules (council, 2026-12-26): one bought core at a time; never the opposite of an element you were
// born with (it would fight your body); never one you already have; fitting a new one takes the old
// one out and it is gone, with nothing given back. Shared by the game, the preview and the server.
// (Saved as c.boughtCore = { el, at }; only the server sets it.)
import { OPPOSITE, elementsOf, BOUGHT_POWER } from './elements.mjs';
import { GOLD } from './money.mjs';

export { BOUGHT_POWER };
export const BOUGHT_LEVEL = 50;                 // the level a body can take a second core from
export const BOUGHT_PRICE = 60 * GOLD;          // 600,000 Copper
export const BOUGHT_MATERIALS = { orichalcum: 5, diamond: 5, moonstone: 10 };
export const BUY_ELEMENTS = ['Fire', 'Water', 'Earth', 'Wind', 'Lightning', 'Nature', 'Light', 'Shadow'];

// The Core Surgeon's clinic, in the far northern peaks
export const SURGEON = {
  id: 'surgeon', name: 'Veyra Holloway', title: 'Core Surgeon', shop: 'The Quiet Clinic', region: 'peaks',
  at: [-30400, -145300], race: 'elf',
  about: 'A surgeon of cores. She fits a second element core into a body that can take it, for a price few can pay.',
};

export const boughtOf = (c) => (c?.boughtCore && BUY_ELEMENTS.includes(c.boughtCore.el) ? c.boughtCore : null);
const count = (c, id) => (c?.inventory || []).filter((s) => s.id === id).reduce((n, s) => n + (s.n || 1), 0);
export const materialsHeld = (c) => Object.fromEntries(Object.entries(BOUGHT_MATERIALS).map(([id, n]) => [id, Math.min(n, count(c, id))]));

// Why `el` can't be fitted now, in words, or '' when it can
export function buyBlocked(c, el) {
  if (!BUY_ELEMENTS.includes(el)) return 'That is not an element core.';
  if ((c?.level || 1) < BOUGHT_LEVEL) return `Your body can only take a second core from level ${BOUGHT_LEVEL}.`;
  if (elementsOf(c).includes(el)) return `${el} is already yours from birth.`;
  if (boughtOf(c)?.el === el) return `You already carry a ${el} core.`;
  const against = elementsOf(c).find((e) => OPPOSITE[e] === el);
  if (against) return `A ${el} core would fight your ${against}: the Surgeon won't fit it.`;
  if ((c?.coins || 0) < BOUGHT_PRICE) return 'Not enough coins.';
  for (const [id, n] of Object.entries(BOUGHT_MATERIALS)) if (count(c, id) < n) return 'You are missing some of the materials.';
  return '';
}

// Fit it (after buyBlocked said ''): the coins and materials are taken, and any old bought core is
// gone. Changes `c`; returns the new core.
export function fitCore(c, el, now = Date.now()) {
  c.coins -= BOUGHT_PRICE;
  for (const [id, need] of Object.entries(BOUGHT_MATERIALS)) {
    let left = need;
    for (const s of [...c.inventory]) {
      if (s.id !== id || left <= 0) continue;
      const take = Math.min(left, s.n || 1);
      left -= take;
      if ((s.n || 1) - take <= 0) c.inventory.splice(c.inventory.indexOf(s), 1);
      else s.n -= take;
    }
  }
  c.boughtCore = { el, at: now };
  return c.boughtCore;
}
