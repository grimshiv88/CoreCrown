// The Core Reboot (data/gadgets.mjs): a very dear machine that wakes a knocked-down friend or party
// member, so they skip the wait in the Repair Bay. The server checks everything: that you carry a
// Core Reboot (on its own copy of your bag), that they are your friend or in your party, and that
// they are still waiting. Then it takes the Reboot from your bag, ends their wait, and tells their
// open game at once (the same way as an admin's change: a note on their character).
const db = require('./db');
const characters = require('./characters');
const presence = require('./presence');
const groups = require('./groups');
const G = require('../public/js/data/groups.mjs');
const { rebootBlock } = require('../public/js/data/gadgets.mjs');

const ITEM = 'core_reboot';
const byName = (name) => db.get('SELECT id, username FROM accounts WHERE lower(username) = lower(?)', String(name || '').trim().slice(0, 40));
const pair = (x, y) => [Math.min(x, y), Math.max(x, y)];
const friends = async (a, b) => !!(await db.get('SELECT accepted FROM friends WHERE a = ? AND b = ? AND accepted <> 0', ...pair(a, b)));
const carries = (c) => (c?.inventory || []).some((s) => s.id === ITEM && (s.n || 1) > 0);

// who you could wake now: your friends and party members (on this server) who are knocked down,
// and how long each still has to wait
async function list(acc, now = Date.now()) {
  const me = await characters.load(acc.id);
  if (!me) return { error: 'No character yet.' };
  const rows = await db.all(`SELECT o.id, o.username FROM friends f JOIN accounts o ON o.id = CASE WHEN f.a = ? THEN f.b ELSE f.a END
    WHERE (f.a = ? OR f.b = ?) AND f.accepted <> 0`, acc.id, acc.id, acc.id);
  const party = G.partyOf(await groups.load(), acc.username);
  const names = new Map(rows.map((r) => [r.username.toLowerCase(), { id: r.id, name: r.username, friend: true }]));
  for (const n of party?.members || []) {
    if (String(n).toLowerCase() === acc.username.toLowerCase()) continue;
    const k = String(n).toLowerCase();
    if (names.has(k)) names.get(k).party = true;
    else { const a = await byName(n); if (a) names.set(k, { id: a.id, name: a.username, party: true }); }
  }
  const down = [];
  for (const p of names.values()) {
    const c = await characters.load(p.id);
    const left = Math.max(0, (Number(c?.downUntil) || 0) - now);
    if (left > 0) down.push({ name: p.name, friend: !!p.friend, party: !!p.party, left, by: c.downCause === 'player' ? c.downBy || null : null });
  }
  return { ok: true, has: carries(me), down: down.sort((a, b) => b.left - a.left) };
}

// wake `body.name`. Returns { ok, name } or { error }.
async function wake(acc, body = {}, now = Date.now()) {
  const target = await byName(body.name);
  if (!target) return { error: 'There is no player with that username here.' };
  const me = await characters.load(acc.id);
  if (!me) return { error: 'No character yet.' };
  const them = await characters.load(target.id);
  if (!them) return { error: 'They have no character.' };
  const party = G.partyOf(await groups.load(), acc.username);
  const why = rebootBlock({
    self: target.id === acc.id,
    hasReboot: carries(me),
    friend: await friends(acc.id, target.id),
    party: !!party && G.partyOf(await groups.load(), target.username) === party,
    downUntil: them.downUntil,
  }, now);
  if (why) return { error: why };
  // the Reboot leaves your bag first (so it is never used twice), then their wait ends
  const fresh = await characters.load(acc.id);
  const slot = (fresh.inventory || []).find((s) => s.id === ITEM && (s.n || 1) > 0);
  if (!slot) return { error: 'You have no Core Reboot in your bag.' };
  if ((slot.n || 1) > 1) slot.n -= 1; else fresh.inventory = fresh.inventory.filter((s) => s !== slot);
  await characters.store(acc.id, fresh);
  const c = await characters.load(target.id);
  c.downUntil = null;
  c.adminRev = (c.adminRev || 0) + 1;
  c.adminNotes = [...(c.adminNotes || []), { rev: c.adminRev, text: `${acc.username} restarted your Core with a Core Reboot`, reboot: acc.username }].slice(-10);
  await characters.store(target.id, c);
  await presence.adminChanged(target.id, c.adminRev);
  return { ok: true, name: target.username, id: target.id };
}

module.exports = { list, wake };
