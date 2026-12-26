// The website's bag: selling to the shop, and trade offers between friends (limits in
// public/js/data/offers.mjs). In the game two players trade standing side by side (server/trade.js);
// from the website an offer is sent like a letter and waits for its answer.
//
// The server makes every change here itself, with the characters locked, and marks them (adminRev)
// so a game that is open with an older copy loads the character again instead of saving over it.
// Selling and accepting are refused while your own character is in the world: do it there instead.
const db = require('./db');
const characters = require('./characters');
const T = require('../public/js/data/trade.mjs');
const O = require('../public/js/data/offers.mjs');
const P = require('../public/js/data/presence.mjs');
const { ITEMS, sellPrice, bagSlotsOf } = require('../public/js/data/items.mjs');
const { qualityOf, inlayOf } = require('../public/js/data/forging.mjs');
const { markWorth } = require('../public/js/data/smiths.mjs');

const IN_WORLD = 'Your character is in the game right now. Do this there, or leave the game first.';
const inWorld = async (id, now) => !!(await db.get('SELECT 1 AS here FROM presence WHERE account_id = ? AND at > ?', id, now - P.GONE_MS));
// what a shop pays for one (the same sum as the game's own Sell button)
const priceOf = (e, cls) => Math.max(1, Math.floor(sellPrice(ITEMS[e.id], e.plus || 0, cls) * qualityOf(e.q).mult * (inlayOf(e.inl)?.worth || 1) * markWorth(e.mk)));
const wornOf = (c) => new Set(Object.values(c.equipped || {}).filter(Boolean));
const sameThing = (it) => (e) => (it.uid ? e.uid === it.uid : !e.uid && e.id === it.id);

const locked = async (t, id) => { const r = await t.get('SELECT data FROM characters WHERE account_id = ? FOR UPDATE', id); return r ? JSON.parse(r.data) : null; };
const keep = (t, id, c) => { c.adminRev = (c.adminRev || 0) + 1; return t.run('UPDATE characters SET data = ?, updated_at = now() WHERE account_id = ?', JSON.stringify(c), id); };

function take(c, items, coins) {
  for (const it of items) {
    let left = it.uid ? 1 : it.n;
    while (left > 0) {
      const e = c.inventory.find(sameThing(it));
      const n = it.uid ? 1 : Math.min(left, e.n);
      if (it.uid || e.n <= n) c.inventory.splice(c.inventory.indexOf(e), 1); else e.n -= n;
      left -= n;
    }
  }
  c.coins -= coins;
}
function put(c, items, coins) {
  for (const it of items) {
    const e = !it.uid && c.inventory.find(sameThing(it));
    if (e) e.n += it.n; else c.inventory.push({ ...it });
  }
  c.coins = Math.min(T.MAX_COINS, (c.coins || 0) + coins);
}

function bagOf(c, here) {
  const worn = wornOf(c);
  return {
    ok: true, inWorld: here, coins: c.coins || 0, slots: bagSlotsOf(c),
    items: (c.inventory || []).filter((e) => ITEMS[e.id]).map((e) => ({ ...e, worn: !!(e.uid && worn.has(e.uid)), bound: !!ITEMS[e.id].bound, price: priceOf(e, c.cls) })),
  };
}
async function bag(acc, now = Date.now()) {
  const c = await characters.load(acc.id);
  return c ? bagOf(c, await inWorld(acc.id, now)) : { error: 'Your account has no character yet.' };
}

// body: { uid } for a piece of gear, or { id, n } for things that stack
async function sell(acc, body = {}, now = Date.now()) {
  if (await inWorld(acc.id, now)) return { error: IN_WORLD };
  const clean = T.cleanOffer({ items: [body.uid ? { id: body.id, uid: body.uid, n: 1 } : { id: body.id, n: body.n }], coins: 0 }, characters.cleanItem);
  if (clean.error) return { error: 'Sell what?' };
  const [it] = clean.offer.items;
  return db.tx(async (t) => {
    const c = await locked(t, acc.id);
    if (!c) return { error: 'Your account has no character yet.' };
    if (!ITEMS[it.id] || ITEMS[it.id].bound) return { error: 'That can\'t be sold.' };
    const can = T.canGive(c, clean.offer);
    if (can.error) return { error: it.uid && wornOf(c).has(it.uid) ? 'Take it off before you sell it.' : 'You don\'t have that to sell.' };
    const earned = priceOf(c.inventory.find(sameThing(it)), c.cls) * (it.uid ? 1 : it.n);
    take(c, [it], 0);
    put(c, [], earned);
    await keep(t, acc.id, c);
    return { ...bagOf(c, false), earned };
  });
}

const friendOf = async (me, name) => db.get(`SELECT a.id, a.username FROM accounts a JOIN friends f ON f.accepted = 1 AND ((f.a = ? AND f.b = a.id) OR (f.b = ? AND f.a = a.id))
  WHERE lower(a.username) = lower(?)`, me, me, String(name || '').trim());

const shown = (r, me) => ({
  id: r.id, mine: r.from_id === me, with: r.from_id === me ? r.to_name : r.from_name, items: JSON.parse(r.give), coins: Number(r.give_coins), ask: Number(r.ask_coins),
  state: r.state, at: Number(r.at), until: Number(r.until_at), doneAt: Number(r.done_at),
});
async function list(acc, now = Date.now()) {
  const rows = await db.all(`SELECT * FROM trade_offers WHERE (from_id = ? OR to_id = ?) AND ((state = 'open' AND until_at > ?) OR (state != 'open' AND done_at > ?)) ORDER BY id DESC LIMIT 60`,
    acc.id, acc.id, now, now - O.KEEP_MS);
  const all = rows.map((r) => shown(r, acc.id));
  const open = all.filter((o) => o.state === 'open');
  return { ok: true, incoming: open.filter((o) => !o.mine), outgoing: open.filter((o) => o.mine), past: all.filter((o) => o.state !== 'open') };
}
const waiting = async (id, now = Date.now()) => (await db.get("SELECT COUNT(*)::int AS n FROM trade_offers WHERE to_id = ? AND state = 'open' AND until_at > ?", id, now)).n;

// body: { to, items: [{ id, n } | { id, uid }], coins, ask }
async function send(acc, body = {}, now = Date.now()) {
  const them = await friendOf(acc.id, body.to);
  if (!them) return { error: 'You can send offers to your friends. Add this player as a friend first.' };
  const clean = T.cleanOffer({ items: body.items, coins: body.coins }, characters.cleanItem);
  if (clean.error) return clean;
  const ask = Number(body.ask ?? 0);
  if (!Number.isInteger(ask) || ask < 0 || ask > T.MAX_COINS) return { error: 'Bad price.' };
  if (!clean.offer.items.length && !clean.offer.coins) return { error: 'Put something in the offer first.' };
  const c = await characters.load(acc.id);
  if (!c) return { error: 'Your account has no character yet.' };
  if (!(await characters.load(them.id))) return { error: `${them.username} has no character yet.` };
  if (clean.offer.items.some((it) => ITEMS[it.id]?.bound)) return { error: 'One of those can\'t be given away.' };
  const can = T.canGive(c, clean.offer);
  if (can.error) return can;
  const out = (await db.get("SELECT COUNT(*)::int AS n FROM trade_offers WHERE from_id = ? AND state = 'open' AND until_at > ?", acc.id, now)).n;
  if (out >= O.MAX_OUT) return { error: `You have ${O.MAX_OUT} offers waiting already. Take one back first.` };
  // the pieces as they really are in the bag (their forging marks go with them), not as the page said
  const items = clean.offer.items.map((it) => (it.uid ? { ...c.inventory.find(sameThing(it)) } : it));
  await db.run('INSERT INTO trade_offers (from_id, to_id, from_name, to_name, give, give_coins, ask_coins, at, until_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    acc.id, them.id, acc.username, them.username, JSON.stringify(items), clean.offer.coins, ask, now, now + O.OFFER_MS);
  return list(acc, now);
}

// body: { id, action: 'accept' | 'decline' | 'cancel' }
async function answer(acc, body = {}, now = Date.now()) {
  const id = Number(body.id);
  const accept = body.action === 'accept';
  if (!['accept', 'decline', 'cancel'].includes(body.action)) return { error: 'Do what?' };
  if (accept && await inWorld(acc.id, now)) return { error: IN_WORLD };
  const r = await db.tx(async (t) => {
    const o = await t.get(`SELECT * FROM trade_offers WHERE id = ? AND state = 'open' AND until_at > ? AND ${body.action === 'cancel' ? 'from_id' : 'to_id'} = ? FOR UPDATE`, id, now, acc.id);
    if (!o) return { error: 'That offer is no longer open.' };
    const close = (state) => t.run('UPDATE trade_offers SET state = ?, done_at = ? WHERE id = ?', state, now, id);
    if (!accept) { await close(body.action === 'cancel' ? 'cancelled' : 'declined'); return { ok: true }; }
    // both characters are locked in the same order every time, so two answers can't wait on each other
    const chars = {};
    for (const who of [o.from_id, o.to_id].sort((a, b) => a - b)) chars[who] = await locked(t, who);
    const giver = chars[o.from_id], me = chars[o.to_id];
    const give = { items: JSON.parse(o.give), coins: Number(o.give_coins) };
    const ask = Number(o.ask_coins);
    if (!me) return { error: 'Your account has no character yet.' };
    if (!giver || T.canGive(giver, give).error) { await close('lapsed'); return { ok: true, lapsed: `${o.from_name} no longer has what was offered, so the offer is off.` }; }
    if ((me.coins || 0) < ask) return { error: 'You don\'t have enough coins for this.' };
    if (T.bagAfter(me, { items: [], coins: 0 }, give) > bagSlotsOf(me)) return { error: 'Your bag has no room for all of that. Make some space first.' };
    take(giver, give.items, give.coins); put(giver, [], ask);
    take(me, [], ask); put(me, give.items, give.coins);
    await keep(t, o.from_id, giver);
    await keep(t, o.to_id, me);
    await close('accepted');
    return { ok: true };
  });
  return r.error ? r : { ...(await list(acc, now)), lapsed: r.lapsed };
}

module.exports = { bag, sell, list, send, answer, waiting, IN_WORLD, inWorld, wornOf, sameThing, locked, keep, take, put };
