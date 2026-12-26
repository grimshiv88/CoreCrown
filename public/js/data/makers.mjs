// Makers' portfolios on the website (the Codex's "Makers" pages; server/makers.js). A Blacksmith's
// page shows every piece the server saw them forge with their name on it, how many orders they have
// delivered, and a price list they set themselves. A buyer can order a piece from that one smith at
// that smith's price: the pay is held, and comes back if the smith turns it down or lets it lapse.
import { ITEMS } from './items.mjs';
import { ORDERABLE } from './orders.mjs';

export const MAKER_CLASSES = ['blacksmith'];   // whose pages there are (Farmers can follow later)
export const MAX_PRICES = 40;                  // lines on one price list
export const ABOUT_MAX = 300;                  // letters in a smith's few words about their work
export const PRICE_MAX = 10_000_000;           // the dearest a line may be (in copper)
export const LOG_PER_SAVE = 20;                // new forged pieces taken from one save, at most
export const WORKS_SHOWN = 60;                 // pieces shown on a portfolio, newest first
export const QUALITY = { '-1': 'Flawed', 0: 'Plain', 1: 'Fine', 2: 'Superior', 3: 'Masterwork' };

// What can go on a Blacksmith's price list: the weapons and armour that can be ordered
export const PRICEABLE = new Set(ORDERABLE.blacksmith);

// A price list as the server keeps it: { item id: copper }, known gear only, whole coins in range
export function cleanPrices(v) {
  const out = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  for (const [id, p] of Object.entries(v)) {
    if (Object.keys(out).length >= MAX_PRICES) break;
    if (PRICEABLE.has(id) && Number.isInteger(p) && p >= 1 && p <= PRICE_MAX) out[id] = p;
  }
  return out;
}
export const cleanAbout = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, ABOUT_MAX);
export const itemName = (id) => ITEMS[id]?.name || id;
