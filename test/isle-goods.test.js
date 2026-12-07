// Island goods (ISLE_GOODS in public/js/data/goods.mjs): materials found on no continent, only on
// the islands, so players must sail out or trade for them. Run with: npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('../public/js/data/goods.mjs');
const I = require('../public/js/data/items.mjs');
const F = require('../public/js/data/forging.mjs');
const L = require('../public/js/data/world-layout.mjs');
const C = require('../public/js/data/caravans.mjs');

const LANDS = ['heart', 'peaks', 'warrens', 'fae', 'mire', 'frost', 'sun'];
const ALL = [...Object.values(G.ISLE_GOODS), G.SALTWOOD];

test('every kind of island has its own good, and each is a real item', () => {
  assert.deepEqual(Object.keys(G.ISLE_GOODS).sort(), [...LANDS].sort());
  assert.equal(new Set(Object.values(G.ISLE_GOODS)).size, LANDS.length);
  for (const id of ALL) assert.ok(I.ITEMS[id], id);
  for (const id of Object.values(G.ISLE_GOODS)) assert.ok(G.ISLE_FIND[id], id);
});

test('no continent has them: never in caves, never in a continent shop, always paid the most', () => {
  for (const id of ALL) {
    assert.ok(!G.GOODS[id], `${id} is not a continent good`);
    for (const land of LANDS) {
      assert.equal(G.standing(id, land), 'rare', `${id} in ${land}`);
      assert.equal(G.stocked(id, land), false);
      assert.equal(G.sellFactor(id, land), G.SELL_AT.rare);
    }
    assert.match(G.homesWords(id), /island/);
  }
  for (const m of Object.keys(I.MARKETS)) for (const id of ALL) assert.ok(!I.marketStock(m, 999).includes(id), `${m} sells ${id}`);
});

test('caravans never carry island goods', () => {
  let legs = 0;
  for (const r of C.ROUTES) for (const k of [0, 1]) for (let h = 0; h < 6; h++) { const L0 = C.legAt(r, k, Date.UTC(2026, 11, 5) + h * 3600e3); legs++; for (const g of C.cargoOf(L0).goods) assert.ok(!G.isleOnly(g.id), `${L0.key} carries ${g.id}`); }
  assert.ok(legs > 0);
});

test('the island stones are inlays, and the fuel plants make cells', () => {
  for (const id of ['emberglass', 'rime_crystal', 'fire_opal', 'bog_amber']) { assert.equal(F.INLAYS[id]?.ore, id); assert.ok(F.INLAYS[id].power >= 1 && F.INLAYS[id].worth >= 1); }
  for (const id of ['starbloom', 'goldroot', 'sunthorn']) {
    const r = I.RECIPES.find((q) => q.needs.some(([n]) => n === id));
    assert.ok(r && I.ITEMS[r.makes]?.kind === 'food', id);
  }
  assert.equal(G.saltwoodFrom(1), 1);
  assert.equal(G.saltwoodFrom(20), 5);
});

test('islands really grow finds, a few to the square kilometre, and the continents none', async () => {
  const { findAt } = await import('../public/js/world/islefinds.js');
  const s = {};
  let island = 0, finds = 0, mainland = 0, seed = 7;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (const w of L.WILD_LANDS.slice(0, 8)) {
    const c = L.toWorld(w.px, w.py), R = w.r * L.METRES_PER_PX;
    for (let n = 0; n < 40000; n++) {
      const x = c.x + (rnd() * 2 - 1) * R, z = c.z + (rnd() * 2 - 1) * R; // (spots as the scenery picks them: anywhere)
      L.sample(x, z, s);
      if (s.isle !== w.id || s.h < 0.6 || s.h < s.water + 0.6) continue;
      island++;
      const f = findAt(x, z, s);
      if (f) { finds++; assert.equal(f, `isle_${G.ISLE_GOODS[w.look]}`); }
    }
  }
  for (let x = -60000; x < 60000; x += 9) { L.sample(x, 1234, s); if (s.h > 0.6 && findAt(x, 1234, s)) mainland++; }
  const perKm2 = (finds / island) * (1e6 / 81); // (one chance in each 9 m square)
  assert.ok(perKm2 > 4 && perKm2 < 30, `about ${perKm2.toFixed(1)} finds a square kilometre`);
  assert.equal(mainland, 0);
});
