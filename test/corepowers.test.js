// Core Powers (data/corepowers.mjs), the bought element core (data/boughtcore.mjs) and the new
// movement and sense skills (data/skills.mjs)
const test = require('node:test');
const assert = require('node:assert');

test('core powers: six powers, three ranked moves each, growth slower against players', async () => {
  const CP = await import('../public/js/data/corepowers.mjs');
  assert.deepStrictEqual(Object.keys(CP.CORE_POWERS).sort(), ['forcefield', 'gravity', 'invisibility', 'metal', 'override', 'space']);
  for (const p of Object.values(CP.CORE_POWERS)) {
    for (const k of CP.POWER_KEYS) assert.ok(p.moves.find((m) => m.id === k)?.rank, `${p.name} ${k} has a rank`);
  }
  assert.ok(CP.lockSecs(3, 0.05, 1000, { vsPlayer: true }) < CP.lockSecs(3, 0.05, 1000, {}));
  assert.ok(CP.lockSecs(3, 0.05, 1000, { vsPlayer: true }) > CP.lockSecs(3, 0.05, 100, { vsPlayer: true }));
});

test('core powers: a save never changes the power, and points only rise', async () => {
  const CP = await import('../public/js/data/corepowers.mjs');
  const had = { id: 'gravity', xp: 100, used: { cp1: 4 }, tech: [] };
  const out = CP.cleanCorePower({ id: 'metal', xp: 50, used: { cp1: 1 }, tech: ['gr_fusion'] }, had, 60);
  assert.strictEqual(out.id, 'gravity');
  assert.strictEqual(out.xp, 100);
  assert.strictEqual(out.used.cp1, 4);
  assert.deepStrictEqual(out.tech, []);
  assert.strictEqual(CP.cleanCorePower({ id: 'gravity', xp: 9 }, null, 60), null);
});

test('core powers: the level 10 roll gives every power', async () => {
  const CP = await import('../public/js/data/corepowers.mjs');
  const seen = new Set();
  for (let i = 0; i < 3000; i++) seen.add(CP.rollPower(Math.random, {})); // (Core Override is about 1 in 100)
  assert.strictEqual(seen.size, Object.keys(CP.CORE_POWERS).length);
});

test('bought element core: weaker than born, never opposite, price and materials taken', async () => {
  const BC = await import('../public/js/data/boughtcore.mjs');
  const E = await import('../public/js/data/elements.mjs');
  const c = { level: 60, elements: ['Earth'], coins: BC.BOUGHT_PRICE + 5, inventory: [{ id: 'orichalcum', n: 5 }, { id: 'diamond', n: 6 }, { id: 'moonstone', n: 10 }] };
  assert.match(BC.buyBlocked(c, 'Wind'), /fight your Earth/);
  assert.match(BC.buyBlocked(c, 'Earth'), /from birth/);
  assert.match(BC.buyBlocked({ ...c, level: 20 }, 'Fire'), /level 50/);
  assert.strictEqual(BC.buyBlocked(c, 'Fire'), '');
  BC.fitCore(c, 'Fire');
  assert.strictEqual(c.coins, 5);
  assert.deepStrictEqual(c.inventory, [{ id: 'diamond', n: 1 }]);
  assert.strictEqual(E.affinity(c, 'Fire'), 'bought');
  assert.ok(E.elementPower(c, 'Fire') < E.elementPower(c, 'Earth'));
  assert.ok(E.elementPower(c, 'Fire') > E.elementPower(c, 'Water'));
  assert.ok(E.fitsElement(c, 'Fire'));
  // (a bought Fire core does not shut you out of Water, the way a born one would)
  assert.ok(E.elementPower(c, 'Water') > 0);
});

test('new skills: Updraft Flight, Overclock, Silent Step, Scanner', async () => {
  const { SKILLS } = await import('../public/js/data/skills.mjs');
  assert.strictEqual(SKILLS.updraft_flight.el, 'Wind');
  assert.strictEqual(SKILLS.overclock.el, 'Lightning');
  assert.strictEqual(SKILLS.overclock.stat, 'speed');
  assert.ok(SKILLS.silent_step.cls.includes('assassin'));
  assert.ok(SKILLS.scanner_pulse.cls.includes('healer'));
  for (const id of ['updraft_flight', 'overclock', 'silent_step', 'scanner_pulse']) assert.ok(SKILLS[id].text.length > 30);
});
