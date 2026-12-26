// Makers' portfolios on the website (rules in public/js/data/makers.mjs). A Blacksmith's page shows:
//   - their works: every piece the server saw them forge with their own name on it (forge_marks,
//     written when a save brings a new marked piece, see noteForged), so a sold sword stays on it.
//     Nothing from anyone's bag or chests is ever shown.
//   - how many orders they have delivered (the orders table)
//   - their shop: open for orders or not, a few words, and their own price for each piece.
// Orders to one smith are placed through server/orders.js (body.smith); this file only reads them.
const db = require('./db');
const characters = require('./characters');
const moderation = require('./moderation');
const M = require('../public/js/data/makers.mjs');
const { ITEMS } = require('../public/js/data/items.mjs');
const { lifeLevel } = require('../public/js/data/lifeskills.mjs');
const { shows } = require('../public/js/data/idcard.mjs');
const { isLegend } = require('../public/js/data/smiths.mjs');

const isMaker = (c) => !!c && M.MAKER_CLASSES.includes(c.cls);

// A save brought these bag entries: remember each piece this Blacksmith forged with their own name on
// it that the server has not seen before. A piece is kept by its own uid, so it counts once however
// often it is saved or traded, and pieces forged before portfolios existed are taken in as they are saved.
async function noteForged(accountId, c, inventory, now = Date.now()) {
  if (!isMaker(c) || !c.name) return;
  const marked = inventory.filter((e) => e.uid && e.by === c.name && (ITEMS[e.id]?.kind === 'weapon' || ITEMS[e.id]?.kind === 'armour'));
  if (!marked.length) return;
  const known = new Set((await db.all('SELECT uid FROM forge_marks WHERE uid = ANY(?)', marked.map((e) => e.uid))).map((r) => r.uid));
  for (const e of marked.filter((x) => !known.has(x.uid)).slice(0, M.LOG_PER_SAVE)) {
    await db.run(`INSERT INTO forge_marks (uid, account_id, item, q, nm, inl, mk, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (uid) DO NOTHING`, e.uid, accountId, e.id, e.q || 0, e.nm || null, e.inl || null, isLegend(e.mk) ? e.mk : null, now);
  }
  // a piece seen before that has since been stamped with a Living Legend's mark
  for (const e of marked.filter((x) => known.has(x.uid) && isLegend(x.mk)).slice(0, M.LOG_PER_SAVE)) {
    await db.run('UPDATE forge_marks SET mk = ? WHERE uid = ? AND account_id = ? AND mk IS NULL', e.mk, e.uid, accountId);
  }
}

// one smith as the directory and the item pages show them
async function card(row) {
  const c = row.data ? JSON.parse(row.data) : await characters.load(row.account_id);
  if (!isMaker(c)) return null;
  const shop = row.shop === undefined ? await db.get('SELECT open, about, prices FROM smith_shops WHERE account_id = ?', row.account_id) : row.shop;
  const counts = await db.get(`SELECT COUNT(*)::int AS made, COUNT(*) FILTER (WHERE q = 3)::int AS master FROM forge_marks WHERE account_id = ?`, row.account_id);
  const delivered = await db.get("SELECT COUNT(*)::int AS n FROM orders o JOIN accounts a ON a.username = o.filled_by WHERE a.id = ? AND o.state = 'filled' AND o.maker = ?", row.account_id, c.cls);
  const smithing = lifeLevel((c.lifeSkills?.smithing || [])[0] || 0);
  return {
    name: c.name, race: c.race, level: c.level || 1, cls: c.cls, smithing: smithing.level, smithingTitle: smithing.title,
    made: counts.made, masterworks: counts.master, delivered: delivered.n,
    open: !!shop?.open, about: shop?.about || '', prices: M.cleanPrices(typeof shop?.prices === 'string' ? JSON.parse(shop.prices) : shop?.prices),
  };
}

// every smith with a shop or a forged piece, those taking orders first, then by pieces made
async function directory() {
  const rows = await db.all(`SELECT DISTINCT account_id FROM (SELECT account_id FROM smith_shops UNION SELECT account_id FROM forge_marks) x`);
  const list = (await Promise.all(rows.map(card))).filter(Boolean);
  list.sort((a, b) => b.open - a.open || b.made - a.made || b.level - a.level || a.name.localeCompare(b.name));
  return { ok: true, makers: list.slice(0, 200) };
}

// the smiths who take orders for this one piece, cheapest first
async function forItem(id) {
  if (!M.PRICEABLE.has(id)) return { ok: true, makers: [] };
  const rows = await db.all("SELECT account_id, open, about, prices FROM smith_shops WHERE open AND jsonb_exists(prices::jsonb, ?)", id);
  const list = (await Promise.all(rows.map((r) => card({ account_id: r.account_id, shop: r })))).filter((m) => m && m.prices[id]);
  list.sort((a, b) => a.prices[id] - b.prices[id] || b.made - a.made);
  return { ok: true, makers: list.map((m) => ({ ...m, price: m.prices[id] })) };
}

// the account of the character with this name (characters keep their name in their saved data)
const byName = (name) => db.get("SELECT account_id, data FROM characters WHERE lower(data::jsonb->>'name') = lower(?)", String(name || '').slice(0, 24));

// one smith's whole page
async function portfolio(acc, name) {
  const row = await byName(name);
  const m = row && await card(row);
  if (!m) return { error: 'There is no Blacksmith by that name.' };
  // the pieces are left out when the smith hid them on their ID (they always see their own)
  const mine = row.account_id === acc.id, hidden = !mine && !shows(JSON.parse(row.data), 'works');
  const works = hidden ? [] : await db.all('SELECT item, q, nm, inl, mk, at FROM forge_marks WHERE account_id = ? ORDER BY at DESC LIMIT ?', row.account_id, M.WORKS_SHOWN);
  return { ok: true, maker: m, mine, worksHidden: hidden, works: works.map((w) => ({ item: w.item, q: w.q, nm: w.nm, inl: w.inl, mk: w.mk || null, at: Number(w.at) })) };
}

// your own shop: { open, about, prices: { item: copper } }
async function saveShop(acc, body = {}) {
  const c = await characters.load(acc.id);
  if (!isMaker(c)) return { error: 'Only a Blacksmith has a shop page.' };
  let about = M.cleanAbout(body.about);
  if (about) {
    const said = await moderation.check(acc, about, 'profile');
    if (said.banned) return { error: said.banned, banned: true };
    about = said.text;
  }
  const prices = M.cleanPrices(body.prices);
  await db.run(`INSERT INTO smith_shops (account_id, open, about, prices, updated_at) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (account_id) DO UPDATE SET open = excluded.open, about = excluded.about, prices = excluded.prices, updated_at = excluded.updated_at`,
  acc.id, !!body.open, about, JSON.stringify(prices), Date.now());
  return portfolio(acc, c.name);
}

// The shop's price for an order to one smith (server/orders.js): { accountId, name, price } or an error
async function priceFor(name, item) {
  const row = await byName(name);
  if (!row) return { error: 'There is no Blacksmith by that name.' };
  const c = JSON.parse(row.data);
  if (!isMaker(c)) return { error: 'There is no Blacksmith by that name.' };
  const shop = await db.get('SELECT open, prices FROM smith_shops WHERE account_id = ?', row.account_id);
  const price = shop?.open && M.cleanPrices(typeof shop.prices === 'string' ? JSON.parse(shop.prices) : shop.prices)[item];
  if (!price) return { error: `${c.name} isn't taking orders for that right now.` };
  return { accountId: row.account_id, name: c.name, cls: c.cls, price };
}

module.exports = { noteForged, directory, forItem, portfolio, saveShop, priceFor };
