// Core Override (data/override.mjs, server/live/locks.js), a main Core Power (data/corepowers.mjs):
// the lock dome, its growth, the held blows that land at once and throw the locked back, Signal Jam,
// Virus Strike, Rollback, and the walls nobody may walk into.
// Run with: npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHub } = require('../server/live/hub');
const V = require('../public/js/data/pvp.mjs');
const O = require('../public/js/data/override.mjs');
const U = require('../public/js/data/unique.mjs');
const E = require('../public/js/data/elements.mjs');
const WL = require('../public/js/data/world-layout.mjs');
const CP = require('../public/js/data/corepowers.mjs');

const BODY = { race: 'goblin', form: 'monster', stage: 0, look: {}, gear: {} };
const WILD = (() => {
  for (let x = 3000; x < 200000; x += 977) if (!WL.safeZoneAt(x, 1234) && !WL.safeZoneAt(x + 60, 1234)) return { x, z: 1234 };
  throw new Error('no wild ground found');
})();
const hero = (over = {}) => ({
  name: 'Hero', race: 'dwarf', cls: 'swordsman', level: 20, elements: ['Earth'],
  stats: { str: 20, agi: 10, dex: 10, sta: 15, int: 8 }, inventory: [{ id: 'rusty_sword', n: 1, uid: 'w1' }], equipped: { weapon: 'w1' },
  skills: [], techniques: [], spells: [], ...over,
});
// a holder of the Core Override power at power level `lv`
const holder = (lv = 20) => hero({ level: 40, corePower: { id: 'override', xp: CP.xpForLevel(lv), used: {}, tech: [] } });

function world() {
  let t = 1_000_000;
  const hub = createHub({ now: () => t, onKill: () => t + 1000 });
  const add = (id, at = WILD, c = hero()) => {
    const got = [];
    const p = hub.join({ id, username: `p${id}` }, { send: (s) => got.push(JSON.parse(s)), buffered: () => 0 });
    hub.setBody(p, BODY);
    hub.move(p, { x: at.x, y: 0, z: at.z, h: 0, s: 0, p: '', pl: 'out' });
    hub.setFighter(id, V.fighterOf(c));
    return { p, got, last: (k) => got.filter((m) => m.t === k).pop(), all: (k) => got.filter((m) => m.t === k) };
  };
  return { hub, add, wait: (ms) => { t += ms; hub.tick(); }, now: () => t };
}

test('it grows with its level and never stops; slower on players; a minute of rest', () => {
  assert.equal(O.lockSecs(1), 3.1);
  assert.equal(O.lockSecs(1000), 53);           // monsters: 3 s + 0.05 s a level
  assert.ok(O.lockSecsPvp(1000) > 6.5 && O.lockSecsPvp(1000) < 7.2, 'players: about 4 s more by 1000');
  assert.ok(O.lockSecsPvp(3000) > O.lockSecsPvp(1000), 'still growing past 1000');
  assert.equal(O.domeRadius(1000), 16);
  assert.equal(O.REST_S, 60);
  assert.ok(O.lockFor(100, 300, 10) < 2, 'far above the user: shaken off sooner');
  assert.equal(O.lockFor(100, 50, 10), 10);
});

test('Core Override is a main Core Power: rare, capped, three moves; the old Unique is Stillcore Pulse', () => {
  assert.ok(CP.isCorePower('override'));
  assert.ok(CP.ROLL_WEIGHTS.override < 0.1 && CP.CORE_POWER_CAP.override === 10);
  // never rolled once 10 hold it
  for (let i = 0; i < 50; i++) assert.notEqual(CP.rollPower(Math.random, { override: 10 }), 'override');
  const c = holder(30);
  const moves = CP.powerMoves(c);
  assert.deepEqual(moves.map((m) => m.type), ['virus', 'override', 'rollback']);
  const dome = O.overrideMove(moves[1]);
  assert.equal(dome.level, 30);
  assert.equal(dome.secs, O.lockSecs(30));
  assert.equal(dome.cd, 60);
  assert.ok(dome.jam > 0, 'Signal Jam from power level 10');
  assert.equal(O.overrideMove(CP.powerMoves(holder(5))[1]).jam, 0, 'no Signal Jam below 10');
  assert.equal(O.overrideLevel(c), 30);
  for (const m of moves) assert.ok(!/\btime\b/i.test(m.text + m.about), 'no "time" in what players read');
  // a saved Unique 'Time Step' or 'Core Override' is Stillcore Pulse, a freeze
  for (const name of ['Time Step', 'Core Override']) {
    const old = { uniqueSkill: { name, kind: 'override', element: 'Lightning', rank: 'B' } };
    assert.ok(E.renameOld(old));
    assert.equal(old.uniqueSkill.name, 'Stillcore Pulse');
    assert.equal(old.uniqueSkill.kind, 'freeze');
    assert.equal(U.uniqueByName(name).name, 'Stillcore Pulse');
  }
});

test('players inside are locked, their blows held, and everything lands at once', () => {
  const w = world();
  const a = w.add(1, WILD, holder(100));
  const b = w.add(2, { x: WILD.x + 3, z: WILD.z });
  const out = w.add(3, { x: WILD.x + 30, z: WILD.z });
  w.wait(V.SHIELD_MS);
  assert.ok(w.hub.override(a.p));
  const lock = b.last('lock');
  assert.ok(lock && lock.secs === O.lockSecsPvp(100) && lock.by === 'p1');
  assert.ok(!out.last('lock'), 'outside the dome: not locked');
  assert.ok(out.last('dome') && a.last('dome').mine, 'everyone near sees the dome');
  // b can't move or strike while locked
  assert.equal(w.hub.move(b.p, { x: WILD.x + 4, y: 0, z: WILD.z, h: 0, s: 0, p: '', pl: 'out' }), false);
  assert.equal(w.hub.hit(b.p, { o: [1], k: 'swing', n: 1 }), false);
  // a's blows are held: no hurt yet
  const hp0 = b.p.hp;
  w.hub.hit(a.p, { o: [2], k: 'swing', n: 1 }); w.wait(400);
  w.hub.hit(a.p, { o: [2], k: 'swing', n: 1 });
  assert.equal(b.p.hp, hp0);
  assert.ok(!b.last('hurt'));
  assert.equal(a.all('hit').filter((m) => m.held).length, 2);
  // the lock lets go: one hurt with both blows
  w.wait(lock.secs * 1000);
  assert.ok(b.last('free'));
  const hurt = b.last('hurt');
  assert.ok(hurt && hurt.dmg > 0 && b.p.hp === hp0 - hurt.dmg);
  // thrown back, away from a (who stands west of b): harder the more blows waited
  assert.ok(hurt.push && hurt.push.x > 0 && Math.abs(Math.hypot(hurt.push.x, hurt.push.z) - O.pushSpeed(2)) < 0.2);
  // Signal Jam (power level 10+): no skills for a moment
  assert.ok(b.last('free').jam > 0 && b.p.jamUntil > w.now());
  // and a fresh lock can't come straight away
  assert.equal(w.hub.lock(2, 3, a.p), false);
});

test('no lock in a town, a minute of rest, and nobody walks into the dome', () => {
  const w = world();
  const a = w.add(1, WILD, holder(20));
  const c = w.add(4, { x: WILD.x + 20, z: WILD.z });
  w.wait(V.SHIELD_MS);
  assert.ok(w.hub.override(a.p));
  assert.equal(w.hub.override(a.p), false, 'resting');
  // c tries to walk in from outside: refused, put back
  assert.equal(w.hub.move(c.p, { x: WILD.x + 1, y: 0, z: WILD.z, h: 0, s: 0, p: '', pl: 'out' }), false);
  w.wait(O.REST_S * 1000);
  assert.ok(w.hub.override(a.p), 'ready again after a minute');
  const town = WL.placesWithPositions().find((p) => !p.cave && !p.city);
  const w2 = world();
  const t1 = w2.add(1, { x: town.x, z: town.z }, holder(20));
  w2.add(2, { x: town.x + 1, z: town.z });
  w2.wait(V.SHIELD_MS);
  assert.equal(w2.hub.override(t1.p), false, 'safe ground');
});

test('Virus Strike lowers a player\'s defence', () => {
  const w = world();
  const a = w.add(1, WILD, holder(20));
  const b = w.add(2, { x: WILD.x + 6, z: WILD.z });
  w.wait(V.SHIELD_MS);
  assert.ok(w.hub.hit(a.p, { o: [2], k: 'power', id: 'cp1' }));
  assert.ok(b.p.virusUntil > w.now() && b.last('hurt'));
});

test('only a holder can use it or Rollback', () => {
  const w = world();
  const a = w.add(1, WILD, hero());
  w.wait(V.SHIELD_MS);
  assert.equal(w.hub.override(a.p), false);
  assert.equal(w.hub.rollback(a.p), false, 'not a holder');
  const hi = w.add(3, { x: WILD.x + 80, z: WILD.z }, holder(5));
  for (let i = 1; i <= 12; i++) { w.wait(500); w.hub.move(hi.p, { x: WILD.x + 80 + i * 2, y: 0, z: WILD.z, h: 0, s: 4, p: '', pl: 'out' }); }
  assert.ok(w.hub.rollback(hi.p));
  const rb = hi.last('rb');
  assert.ok(rb && Math.abs(rb.x - (WILD.x + 84)) < 2.1, `back where they stood about 5 s ago (${rb?.x - WILD.x})`);
  assert.equal(hi.p.x, rb.x);
  assert.equal(w.hub.rollback(hi.p), false, 'Rollback rests too');
});
