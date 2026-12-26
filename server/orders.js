// Orders on the website (rules in public/js/data/orders.mjs). A player asks for a weapon or armour
// from the Blacksmiths, or crops and fruit from the Farmers, and the pay is taken from their purse
// at once and held. Whoever of that class delivers it first gets the pay, and the goods go straight
// into the asker's bag. An order nobody fills in three days is called off and the pay comes back.
// The townsfolk place a few orders of their own each day; each player may fill each one once.
//
// Like the rest of the website's bag (server/offers.js), every change is made here with the
// characters locked, and nothing is taken from a character that is in the world.
const db = require('./db');
const characters = require('./characters');
const B = require('./offers');
const T = require('../public/js/data/trade.mjs');
const makers = require('./makers');
const O = require('../public/js/data/orders.mjs');
const { ITEMS, bagSlotsOf } = require('../public/js/data/items.mjs');

// what a character can hand over for an order: gear by one unworn piece (the plainest first), the rest by count
function goods(c, item, n) {
  if (!O.isGear(item)) return { items: [{ id: item, n }], coins: 0 };
  const worn = B.wornOf(c);
  const piece = (c.inventory || []).filter((e) => e.id === item && e.uid && !worn.has(e.uid)).sort((a, b) => (a.plus || 0) - (b.plus || 0))[0];
  return piece ? { items: [{ ...piece }], coins: 0 } : null;
}
const lacking = (o) => `You don't have ${o.n > 1 ? `${o.n} ${ITEMS[o.item].name}` : `the ${ITEMS[o.item].name}`} in your bag${O.isGear(o.item) ? ' (worn gear doesn\'t count)' : ''}.`;
const has = (c, item, n) => { const g = goods(c, item, n); return !!g && !T.canGive(c, g).error; };

// orders past their time are called off and the pay goes back
async function sweep(now) {
  const late = await db.all("SELECT id FROM orders WHERE state = 'open' AND until_at <= ?", now);
  for (const { id } of late) await close(id, 'lapsed', now);
}
// call an open order off and give the pay back to the asker
// (`only`: the asker calling it off; `smith`: the one smith it was meant for turning it down)
function close(id, state, now, only = null, smith = null) {
  return db.tx(async (t) => {
    const o = await t.get("SELECT * FROM orders WHERE id = ? AND state = 'open' FOR UPDATE", id);
    if (!o || (only && o.from_id !== only) || (smith && o.to_id !== smith)) return { error: 'That order is no longer open.' };
    const c = await B.locked(t, o.from_id);
    if (c) { B.put(c, [], Number(o.pay)); await B.keep(t, o.from_id, c); }
    await t.run('UPDATE orders SET state = ?, done_at = ? WHERE id = ?', state, now, id);
    return { ok: true };
  });
}

const shown = (r, me, c) => ({
  id: r.id, mine: r.from_id === me, from: r.from_name, maker: r.maker, item: r.item, n: r.n, pay: Number(r.pay), state: r.state,
  by: r.filled_by, to: r.to_name || null, forMe: !!me && r.to_id === me, at: Number(r.at), until: Number(r.until_at), doneAt: Number(r.done_at), have: c ? has(c, r.item, r.n) : false,
});
async function list(acc, now = Date.now()) {
  await sweep(now);
  const c = await characters.load(acc.id);
  if (!c) return { error: 'Your account has no character yet.' };
  const mine = await db.all("SELECT * FROM orders WHERE from_id = ? AND (state = 'open' OR done_at > ?) ORDER BY id DESC LIMIT 30", acc.id, now - O.KEEP_MS);
  // (an order meant for one smith shows only to that smith, first)
  const board = O.MAKERS[c.cls] ? await db.all("SELECT * FROM orders WHERE state = 'open' AND maker = ? AND from_id != ? AND (to_id IS NULL OR to_id = ?) ORDER BY (to_id IS NOT NULL) DESC, pay DESC LIMIT 40", c.cls, acc.id, acc.id) : [];
  const day = O.dayOf(now);
  const done = new Set((await db.all('SELECT slot FROM town_orders_done WHERE account_id = ? AND day = ?', acc.id, day)).map((r) => r.slot));
  return {
    ok: true, cls: c.cls, maker: O.MAKERS[c.cls] ? c.cls : null, coins: c.coins || 0, inWorld: await B.inWorld(acc.id, now),
    mine: mine.map((r) => shown(r, acc.id)),
    board: board.map((r) => shown(r, acc.id, c)),
    town: O.townOrders(day).filter((o) => O.canFill(c.cls, o.maker)).map((o) => ({ ...o, done: done.has(o.slot), have: has(c, o.item, o.n) })),
  };
}

// body: { item, n, pay } or, for one smith at their own price, { item, smith: their name }
async function place(acc, body, now) {
  const item = String(body.item || '');
  const maker = O.makerOf(item);
  const n = O.isGear(item) ? 1 : Number(body.n);
  if (!maker) return { error: 'That can\'t be ordered.' };
  let to = null;
  if (body.smith) {
    to = await makers.priceFor(body.smith, item);
    if (to.error) return to;
    if (to.accountId === acc.id) return { error: 'You can\'t order from yourself.' };
    if (to.cls !== maker) return { error: 'That smith doesn\'t make this.' };
  }
  const pay = to ? to.price : Number(body.pay);
  if (!Number.isInteger(n) || n < 1 || n > O.MAX_FOOD) return { error: `Ask for 1 to ${O.MAX_FOOD}.` };
  if (!Number.isInteger(pay) || pay < 1 || pay > T.MAX_COINS) return { error: 'Say what you will pay.' };
  if (await B.inWorld(acc.id, now)) return { error: B.IN_WORLD };
  return db.tx(async (t) => {
    const c = await B.locked(t, acc.id);
    if (!c) return { error: 'Your account has no character yet.' };
    if ((c.coins || 0) < pay) return { error: 'You don\'t have that many coins.' };
    const open = await t.get("SELECT COUNT(*)::int AS n FROM orders WHERE from_id = ? AND state = 'open'", acc.id);
    if (open.n >= O.MAX_OPEN) return { error: `You have ${O.MAX_OPEN} orders waiting already. Call one off first.` };
    c.coins -= pay;
    await B.keep(t, acc.id, c);
    await t.run('INSERT INTO orders (from_id, from_name, maker, item, n, pay, at, until_at, to_id, to_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', acc.id, acc.username, maker, item, n, pay, now, now + O.ORDER_MS, to?.accountId ?? null, to?.name ?? null);
    return { ok: true };
  });
}

// a maker delivers a player's order: the goods go to the asker, the held pay to the maker
async function fill(acc, body, now) {
  if (await B.inWorld(acc.id, now)) return { error: B.IN_WORLD };
  return db.tx(async (t) => {
    const o = await t.get("SELECT * FROM orders WHERE id = ? AND state = 'open' AND until_at > ? AND from_id != ? FOR UPDATE", Number(body.id), now, acc.id);
    if (!o) return { error: 'That order is no longer open.' };
    if (o.to_id && o.to_id !== acc.id) return { error: `This order is for ${o.to_name} only.` };
    const chars = {};
    for (const who of [o.from_id, acc.id].sort((a, b) => a - b)) chars[who] = await B.locked(t, who);
    const me = chars[acc.id], asker = chars[o.from_id];
    if (!me || me.cls !== o.maker) return { error: `Only a ${O.MAKERS[o.maker]} can fill this order.` };
    const g = goods(me, o.item, o.n);
    if (!g || T.canGive(me, g).error) return { error: lacking(o) };
    if (!asker) return { error: `${o.from_name} has no character any more.` };
    if (T.bagAfter(asker, { items: [], coins: 0 }, g) > bagSlotsOf(asker)) return { error: `${o.from_name}'s bag is full. Try again later.` };
    B.take(me, g.items, 0); B.put(me, [], Number(o.pay));
    B.put(asker, g.items, 0);
    await B.keep(t, acc.id, me);
    await B.keep(t, o.from_id, asker);
    await t.run("UPDATE orders SET state = 'filled', filled_by = ?, done_at = ? WHERE id = ?", acc.username, now, o.id);
    return { ok: true, earned: Number(o.pay) };
  });
}

// a player delivers one of today's townsfolk orders
async function fillTown(acc, body, now) {
  const day = O.dayOf(now);
  const o = O.townOrders(day).find((x) => x.slot === Number(body.slot));
  if (!o) return { error: 'That order is gone.' };
  if (await B.inWorld(acc.id, now)) return { error: B.IN_WORLD };
  return db.tx(async (t) => {
    const me = await B.locked(t, acc.id);
    if (!me) return { error: 'Your account has no character yet.' };
    if (!O.canFill(me.cls, o.maker)) return { error: `Only a ${O.MAKERS[o.maker]} can fill this order.` };
    // (the character's row is locked, so the same player can't slip the same order through twice)
    if (await t.get('SELECT 1 AS done FROM town_orders_done WHERE account_id = ? AND day = ? AND slot = ?', acc.id, day, o.slot)) return { error: 'You already filled that order today.' };
    const g = goods(me, o.item, o.n);
    if (!g || T.canGive(me, g).error) return { error: lacking(o) };
    await t.run('INSERT INTO town_orders_done (account_id, day, slot) VALUES (?, ?, ?)', acc.id, day, o.slot);
    B.take(me, g.items, 0); B.put(me, [], o.pay);
    await B.keep(t, acc.id, me);
    return { ok: true, earned: o.pay };
  });
}

// body: { action: 'place' | 'fill' | 'town' | 'cancel' | 'decline', ... }
async function act(acc, body = {}, now = Date.now()) {
  const r = body.action === 'place' ? await place(acc, body, now)
    : body.action === 'fill' ? await fill(acc, body, now)
      : body.action === 'town' ? await fillTown(acc, body, now)
        : body.action === 'cancel' ? await close(Number(body.id), 'cancelled', now, acc.id)
          : body.action === 'decline' ? await close(Number(body.id), 'declined', now, null, acc.id)
          : { error: 'Do what?' };
  return r.error ? r : { ...(await list(acc, now)), earned: r.earned };
}
// how many open orders this account's class could fill (for the count on the Activity tab)
async function waiting(acc, cls, now = Date.now()) {
  return O.MAKERS[cls] ? (await db.get("SELECT COUNT(*)::int AS n FROM orders WHERE state = 'open' AND maker = ? AND from_id != ? AND until_at > ? AND (to_id IS NULL OR to_id = ?)", cls, acc.id, now, acc.id)).n : 0;
}

module.exports = { list, act, waiting };
