// Gear and gadgets (data/gadgets.mjs): the items and the Shop, making them from parts without printing
// coins, their rests, the drone's choice of target, drone shots between players, the Recall Beacon's
// limits and the Core Reboot's rules. The Core Reboot on the server needs a Postgres
// (DATABASE_URL=postgres://... node --test).
const test = require('node:test');
const assert = require('node:assert/strict');
const GD = require('../public/js/data/gadgets.mjs');
const { ITEMS, SHOP, RECIPES, sellPrice, BUSINESS_SHARE } = require('../public/js/data/items.mjs');
const PVP = require('../public/js/data/pvp.mjs');
const { TERMS_VERSION } = require('../public/js/data/terms.mjs');

test('every gadget is an item in the Shop at its level, and the dear ones cost more', () => {
  for (const id of GD.GADGET_IDS) {
    const it = ITEMS[id], g = GD.GADGETS[id];
    assert.equal(it.kind, 'gadget', id);
    assert.equal(it.gadget, id);
    assert.ok(it.text.length > 40, id);
    assert.deepEqual(SHOP.find(([x]) => x === id), [id, g.level], id);
  }
  // each mark flies higher, longer, shoots harder, and costs more
  for (const kind of ['hover_jets', 'drone']) {
    for (const m of [2, 3]) {
      const a = GD.GADGETS[`${kind}_${m - 1}`], b = GD.GADGETS[`${kind}_${m}`];
      assert.ok(b.price > a.price && b.level > a.level && b.secs > a.secs, `${kind} ${m}`);
    }
  }
  assert.ok(GD.GADGETS.core_reboot.price >= 200000, 'the Core Reboot is very dear (20 Gold or more)');
  // the words: knocked down, never dead
  assert.doesNotMatch(ITEMS.core_reboot.text, /\b(dead|die|died|death|revive|resurrect)/i);
});

test('making a gadget from parts takes about its worth in parts (no coins from nothing)', () => {
  for (const r of RECIPES.filter((q) => ITEMS[q.makes].kind === 'gadget')) {
    const parts = r.needs.reduce((a, [id, n]) => a + ITEMS[id].price * n, 0);
    // a Businessman sells for the most (70%): the parts at full Shop price are worth at least that
    assert.ok(parts >= sellPrice(ITEMS[r.makes], 0, 'businessman'), `${r.makes}: parts ${parts}`);
    assert.ok(parts <= ITEMS[r.makes].price, `${r.makes}: never dearer to make than to buy`);
  }
  assert.ok(BUSINESS_SHARE < 1);
});

test('rests: started on use, kept honest, and never longer than the gadget\'s own', () => {
  const c = {}, now = 1e12;
  GD.startRest(c, 'hover_jets_1', now);
  assert.equal(GD.readyIn(c, 'hover_jets_1', now + 1000), 59000);
  assert.equal(GD.readyIn(c, 'hover_jets_1', now + 61000), 0);
  GD.startRest(c, 'repair_kit', now); // (used up: no rest)
  assert.equal(c.gadgetCd.repair_kit, undefined);
  // what a save may carry: only real gadgets, only running rests, capped
  const clean = GD.cleanRests({ hover_jets_1: now + 9e9, drone_1: now - 5, junk: now + 50, scanner_1: 'x' }, now);
  assert.deepEqual(clean, { hover_jets_1: now + 60000 });
  assert.deepEqual(GD.cleanRests(null), {});
});

test('the drone shoots only a foe that is fighting you, and never starts a fight', () => {
  const now = 1e12;
  const calm = { ref: 'calm', monster: true, fighting: false, dist: 3 };
  const angry = { ref: 'angry', monster: true, fighting: true, dist: 10 };
  const locked = { ref: 'locked', monster: true, fighting: false, locked: true, dist: 15 };
  const stranger = { ref: 'p1', player: true, hitMeAt: 0, dist: 2 };
  const attacker = { ref: 'p2', player: true, hitMeAt: now - 2000, dist: 12 };
  assert.equal(GD.dronePick([calm, stranger], 20, now), null);
  assert.equal(GD.dronePick([calm, angry, stranger], 20, now).ref, 'angry');
  assert.equal(GD.dronePick([calm, angry, locked], 20, now).ref, 'locked');
  assert.equal(GD.dronePick([stranger, attacker], 20, now).ref, 'p2');
  assert.equal(GD.dronePick([{ ...attacker, hitMeAt: now - GD.DRONE_GRUDGE_MS - 1 }], 20, now), null);
  assert.equal(GD.dronePick([angry], 5, now), null, 'out of range');
  assert.equal(GD.droneDamage(100, 0.5, 0, () => 0.5), 50);
  assert.equal(GD.droneDamage(1, 0.35, 999), 1);
});

test('a drone\'s shot at a player only counts from a drone in your bag, at its own pace', () => {
  const c = { level: 40, stats: { str: 10, agi: 10, vit: 10, int: 10, dex: 10, luk: 10 }, inventory: [{ id: 'drone_2', n: 1 }], equipped: {} };
  const f = PVP.fighterOf(c);
  const b = PVP.blowOf(f, { k: 'gadget', id: 'drone_2' });
  assert.equal(b.mult, GD.GADGETS.drone_2.mult);
  assert.equal(b.key, 'g:drone_2');
  assert.ok(b.reach > GD.GADGETS.drone_2.range);
  assert.equal(PVP.blowOf(f, { k: 'gadget', id: 'drone_3' }), null, 'not carried');
  assert.equal(PVP.blowOf(f, { k: 'gadget', id: 'scanner_1' }), null, 'not a weapon');
});

test('the Recall Beacon is not a way out of caves, the Colosseum or a fight with a player', () => {
  const now = 1e12;
  assert.equal(GD.recallBlock({}, now), null);
  assert.match(GD.recallBlock({ depth: true }, now), /cave, Gate or Tower/);
  assert.match(GD.recallBlock({ duel: true }, now), /Colosseum/);
  assert.match(GD.recallBlock({ pvpAt: now - 3000 }, now), /fight with a player/);
  assert.equal(GD.recallBlock({ pvpAt: now - GD.PVP_BUSY_MS - 1 }, now), null);
  assert.match(GD.recallBlock({ hall: true }, now), /Repair Bay/);
});

test('a Core Reboot wakes only a knocked-down friend or party member, never yourself', () => {
  const now = 1e12, base = { hasReboot: true, friend: true, downUntil: now + 60000 };
  assert.equal(GD.rebootBlock(base, now), null);
  assert.equal(GD.rebootBlock({ ...base, friend: false, party: true }, now), null);
  assert.match(GD.rebootBlock({ ...base, friend: false }, now), /friend or a member of your party/);
  assert.match(GD.rebootBlock({ ...base, hasReboot: false }, now), /no Core Reboot/);
  assert.match(GD.rebootBlock({ ...base, downUntil: now - 1 }, now), /not knocked down/);
  assert.match(GD.rebootBlock({ ...base, self: true }, now), /your own Core/);
  assert.equal(GD.compassWord(0, 0, 0, -10), 'N');
  assert.equal(GD.compassWord(0, 0, 10, 0), 'E');
  assert.equal(GD.compassWord(0, 0, -7, 7), 'SW');
});

// ---------- on the server ----------
const skip = !process.env.DATABASE_URL && 'set DATABASE_URL to a test database';
const NAMES = ['sv_reboot_a', 'sv_reboot_b', 'sv_reboot_c'];
let server, base, db;
const tokens = {};
const call = async (who, path, body) => {
  const res = await fetch(base + path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokens[who]}` }, body: body && JSON.stringify(body) });
  return { status: res.status, ...(await res.json()) };
};
test.before(async () => {
  if (skip) return;
  const app = await require('../server/boot.js')();
  db = require('../server/db');
  for (const n of NAMES) await db.run('DELETE FROM accounts WHERE username = ?', n);
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
  for (const n of NAMES) {
    const r = await call(n, '/api/signup', { email: `${n}@example.com`, username: n, password: 'correct horse', birthdate: '1995-04-12', terms: TERMS_VERSION, gender: 'male' });
    assert.equal(r.status, 201, r.error);
    tokens[n] = r.token;
    assert.ok((await call(n, '/api/character', { side: 'player' })).character);
  }
});
test.after(async () => {
  if (skip) return;
  for (const n of NAMES) await db.run('DELETE FROM accounts WHERE username = ?', n);
  server.close();
  await db.end();
});
const charOf = async (n) => { const r = await db.get('SELECT a.id, c.data FROM accounts a JOIN characters c ON c.account_id = a.id WHERE a.username = ?', n); return { id: r.id, c: JSON.parse(r.data) }; };
const setChar = (id, c) => db.run('UPDATE characters SET data = ? WHERE account_id = ?', JSON.stringify(c), id);

test('the server wakes a knocked-down friend with a Core Reboot, once', { skip }, async () => {
  const [a, b, c] = NAMES;
  // a and b are friends; c is a stranger. b and c are both knocked down.
  assert.equal((await call(a, '/api/friends/request', { name: b })).status, 200);
  assert.equal((await call(b, '/api/friends/respond', { name: a, accept: true })).status, 200);
  for (const n of [b, c]) { const { id, c: ch } = await charOf(n); ch.downUntil = Date.now() + 5 * 60000; ch.downCause = 'monster'; await setChar(id, ch); }
  // without a Reboot in the bag: refused
  assert.match((await call(a, '/api/reboot', { name: b })).error, /no Core Reboot/);
  const A = await charOf(a);
  A.c.inventory.push({ id: 'core_reboot', n: 1 });
  await setChar(A.id, A.c);
  // the list shows the friend, not the stranger
  const l = await call(a, '/api/reboot');
  assert.equal(l.status, 200, l.error);
  assert.deepEqual(l.down.map((p) => p.name), [b]);
  assert.equal(l.has, true);
  // a stranger can't be woken, nor yourself
  assert.match((await call(a, '/api/reboot', { name: c })).error, /friend or a member of your party/);
  assert.match((await call(a, '/api/reboot', { name: a })).error, /your own Core/);
  // the friend is woken, the Reboot is gone, and their game is told
  const r = await call(a, '/api/reboot', { name: b });
  assert.equal(r.status, 200, r.error);
  const B = await charOf(b);
  assert.ok(!(B.c.downUntil > Date.now()));
  assert.equal(B.c.adminNotes.at(-1).reboot, a);
  assert.ok(!(await charOf(a)).c.inventory.some((s) => s.id === 'core_reboot'));
  // and it can't be used a second time
  const again = (await charOf(b)); again.c.downUntil = Date.now() + 60000; await setChar(again.id, again.c);
  assert.match((await call(a, '/api/reboot', { name: b })).error, /no Core Reboot/);
});
