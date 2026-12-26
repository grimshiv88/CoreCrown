// Makers' portfolios, orders to one smith at their own price, and what a player shows on their ID.
// Needs a Postgres to run against: DATABASE_URL=postgres://... node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const { TERMS_VERSION } = require('../public/js/data/terms.mjs');

const skip = !process.env.DATABASE_URL && 'set DATABASE_URL to a test database';
let server, base, db, characters, makers;
const call = async (path, { token, body } = {}) => {
  const res = await fetch(base + path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  return { status: res.status, ...(await res.json()) };
};
const names = ['mk_smith', 'mk_buyer', 'mk_other'];
const who = {}, ids = {};
const make = (name, cls, coins, inventory, more = {}) => db.run('INSERT INTO characters (account_id, data) VALUES (?, ?) ON CONFLICT (account_id) DO UPDATE SET data = excluded.data',
  ids[name], JSON.stringify({ name, race: 'human', cls, level: 30, coins, stats: { str: 9 }, inventory, equipped: {}, ...more }));
const read = async (name) => JSON.parse((await db.get('SELECT data FROM characters WHERE account_id = ?', ids[name])).data);

test.before(async () => {
  if (skip) return;
  const app = await require('../server/boot.js')();
  db = require('../server/db');
  characters = require('../server/characters');
  makers = require('../server/makers');
  await db.run('DELETE FROM accounts WHERE username = ANY(?)', names);
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
  for (const username of names) {
    const r = await call('/api/signup', { body: { email: `${username}@example.com`, username, password: 'correct horse', birthdate: '1995-04-12', terms: TERMS_VERSION, gender: 'male' } });
    assert.equal(r.status, 201, r.error);
    who[username] = r.token;
    ids[username] = (await db.get('SELECT id FROM accounts WHERE username = ?', username)).id;
  }
});
test.after(async () => {
  if (skip) return;
  await db.run('DELETE FROM accounts WHERE username = ANY(?)', names);
  server.close();
  await db.end();
});

test('a Blacksmith\'s forged pieces are logged once, and their shop takes orders at their own price', { skip }, async () => {
  const { mk_smith: smith, mk_buyer: buyer, mk_other: other } = who;
  await db.run('DELETE FROM orders');
  const mine = [{ id: 'iron_sword', n: 1, uid: 'mk1', by: 'mk_smith', q: 3, nm: 'Ember', mk: 'rasheed' }, { id: 'knight_blade', n: 1, uid: 'mk4', by: 'mk_smith', q: 3, mk: 'nobody' }, { id: 'iron_sword', n: 1, uid: 'mk2', by: 'someone_else' }, { id: 'iron_ore', n: 4, by: 'mk_smith' }];
  await make('mk_smith', 'blacksmith', 0, mine);
  await make('mk_buyer', 'warrior', 5000, []);
  await make('mk_other', 'farmer', 0, []);

  // only the smith's own named weapon or armour counts, once, however often it is saved
  await makers.noteForged(ids.mk_smith, await read('mk_smith'), mine);
  await makers.noteForged(ids.mk_smith, await read('mk_smith'), mine);
  await makers.noteForged(ids.mk_buyer, await read('mk_buyer'), [{ id: 'iron_sword', n: 1, uid: 'mk3', by: 'mk_buyer' }]);
  const page = await call('/api/site/makers/mk_smith', { token: buyer });
  // a Living Legend's mark is kept; a made-up one is not
  assert.deepEqual(page.works.map((w) => [w.item, w.q, w.nm, w.mk]).sort(), [['iron_sword', 3, 'Ember', 'rasheed'], ['knight_blade', 3, null, null]]);
  assert.deepEqual([page.maker.made, page.maker.masterworks, page.mine], [2, 2, false]);
  // a piece stamped later gets its mark too
  await makers.noteForged(ids.mk_smith, await read('mk_smith'), [{ id: 'knight_blade', n: 1, uid: 'mk4', by: 'mk_smith', q: 3, mk: 'kharzul' }]);
  assert.equal((await call('/api/site/makers/mk_smith', { token: buyer })).works.find((w) => w.item === 'knight_blade').mk, 'kharzul');
  assert.equal((await call('/api/site/makers/mk_buyer', { token: smith })).status, 404);

  // the shop: only a Blacksmith has one, prices are cleaned, closed shops take no orders
  assert.equal((await call('/api/site/makers', { token: other, body: { open: true, prices: {} } })).status, 400);
  const saved = await call('/api/site/makers', { token: smith, body: { open: false, about: '  Fine  steel ', prices: { iron_sword: 400, iron_ore: 5, knights_blade: -3 } } });
  assert.deepEqual([saved.maker.about, saved.maker.prices], ['Fine steel', { iron_sword: 400 }], saved.error);
  assert.deepEqual((await call('/api/site/makers?item=iron_sword', { token: buyer })).makers, []);
  assert.match((await call('/api/site/orders', { token: buyer, body: { action: 'place', item: 'iron_sword', smith: 'mk_smith' } })).error, /isn't taking orders/);
  await call('/api/site/makers', { token: smith, body: { open: true, about: 'Fine steel', prices: { iron_sword: 400 } } });
  const list = await call('/api/site/makers?item=iron_sword', { token: buyer });
  assert.deepEqual(list.makers.map((m) => [m.name, m.price]), [['mk_smith', 400]]);
  assert.equal((await call('/api/site/makers', { token: buyer })).makers[0].name, 'mk_smith');

  // an order to this smith: their price is the pay, whatever the buyer sends; nobody else sees or fills it
  assert.match((await call('/api/site/orders', { token: smith, body: { action: 'place', item: 'iron_sword', smith: 'mk_smith' } })).error, /yourself/);
  const placed = await call('/api/site/orders', { token: buyer, body: { action: 'place', item: 'iron_sword', smith: 'mk_smith', pay: 1 } });
  assert.deepEqual([placed.coins, placed.mine[0].pay, placed.mine[0].to], [4600, 400, 'mk_smith'], placed.error);
  const board = await call('/api/site/orders', { token: smith });
  assert.deepEqual([board.board.length, board.board[0].forMe], [1, true]);
  // turning it down gives the pay back at once
  assert.equal((await call('/api/site/orders', { token: smith, body: { action: 'decline', id: placed.mine[0].id } })).error, undefined);
  const after = await call('/api/site/orders', { token: buyer });
  assert.deepEqual([after.coins, after.mine[0].state], [5000, 'declined']);
  assert.match((await call('/api/site/orders', { token: smith, body: { action: 'decline', id: placed.mine[0].id } })).error, /no longer open/);
});

test('your ID: the website chooses who can open it and which parts show, and the server leaves the rest out', { skip }, async () => {
  const { mk_smith: smith, mk_buyer: buyer } = who;
  await make('mk_buyer', 'warrior', 10, [{ id: 'iron_sword', n: 1, uid: 'b1', nm: 'Kestrel', by: 'mk_smith' }], { equipped: { weapon: 'b1' }, corePower: { id: 'core_override' }, privacy: 'public' });
  await db.run('INSERT INTO forge_marks (uid, account_id, item, q, at) VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING', 'mk9', ids.mk_smith, 'iron_sword', 1, Date.now());

  // what the game's player card gets: the weapon by default, the power only once switched on
  let card = (await call('/api/players/mk_buyer', { token: smith })).player;
  assert.deepEqual([card.status.level, card.status.weapon?.nm, card.status.power, card.status.stats?.str], [30, 'Kestrel', null, 9]);
  const me = await call('/api/site/me', { token: buyer });
  assert.deepEqual([me.settings.privacy, me.settings.shown.weapon, me.settings.shown.power], ['public', true, false]);

  // bad choices are refused; unknown parts and non-booleans are dropped
  assert.match((await call('/api/site/settings', { token: buyer, body: { privacy: 'everyone' } })).error, /Public/);
  const saved = await call('/api/site/settings', { token: buyer, body: { partyInvites: 'friends', shown: { weapon: false, stats: false, power: true, coins: true, level: 'no' } } });
  assert.deepEqual([saved.settings.partyInvites, saved.settings.shown.weapon, saved.settings.shown.stats, saved.settings.shown.power, saved.settings.shown.level, 'coins' in saved.settings.shown], ['friends', false, false, true, true, false], saved.error);
  assert.deepEqual([saved.preview.weapon, saved.preview.power, saved.preview.looks.gear.weapon], [null, 'core_override', undefined]);
  card = (await call('/api/players/mk_buyer', { token: smith })).player;
  assert.deepEqual([card.status.weapon, card.status.stats, card.status.power, card.status.level], [null, null, 'core_override', 30]);
  // a game save leaves the website's choices alone
  const c = await read('mk_buyer');
  assert.deepEqual([c.shown.weapon, c.partyInvites], [false, 'friends']);
  await characters.store(ids.mk_buyer, { ...c, coins: 11 });
  assert.equal((await call('/api/site/me', { token: buyer })).settings.shown.weapon, false);

  // private: nothing at all; a smith who hides their works keeps them off their page for others only
  await call('/api/site/settings', { token: buyer, body: { privacy: 'private' } });
  assert.equal((await call('/api/players/mk_buyer', { token: smith })).player.status, null);
  await call('/api/site/settings', { token: smith, body: { shown: { works: false } } });
  const hidden = await call('/api/site/makers/mk_smith', { token: buyer });
  assert.deepEqual([hidden.works, hidden.worksHidden], [[], true]);
  assert.ok((await call('/api/site/makers/mk_smith', { token: smith })).works.length > 0);
});
