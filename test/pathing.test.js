// Monsters and townsfolk find their way round walls (world/pathing.js, with the bundled Recast Navigation)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPathing } from '../public/js/world/pathing.js';
import * as lib from '../public/vendor/recast-navigation.mjs';

// A flat field with a long wall across it (x from -30 to 30 at z = 0) and a gap at its east end
const wallAt = (x, z) => Math.abs(z) < 0.6 && x > -30 && x < 26;
const openAt = (x, z) => (wallAt(x, z) ? null : 0);

async function ready() {
  const nav = createPathing({ openAt, load: async () => lib, worker: null });
  nav.update(0, 0);
  for (let i = 0; i < 50 && !nav.ready; i++) { await new Promise((r) => setTimeout(r, 20)); nav.update(0, 0); }
  for (let i = 0; i < 2000; i++) nav.update(0, 0); // (every square near is built)
  return nav;
}

test('a walker on one side of a wall is led round its end, not into it', async () => {
  const nav = await ready();
  assert.ok(nav.covered(0, -5) && nav.covered(0, 5), 'the squares round you are built');
  const w = {};
  // from (0, -5) to (0, 5): straight ahead is the wall; the way goes east round the gap
  let x = 0, z = -5, steps = 0, crossedAt = null;
  while (Math.hypot(x, z - 5) > 0.7 && steps++ < 2000) {
    const h = nav.steer(w, x, 0, z, 0, 5, steps * 0.05);
    assert.notStrictEqual(h, null, 'the map gives a heading');
    const nx = x + Math.sin(h) * 0.1, nz = z + Math.cos(h) * 0.1;
    assert.ok(!wallAt(nx, nz), `never steps into the wall (at ${nx.toFixed(1)}, ${nz.toFixed(1)})`);
    if (z < 0 && nz >= 0) crossedAt = nx;
    x = nx; z = nz;
  }
  assert.ok(steps < 2000, 'gets there');
  assert.ok(crossedAt > 26, `goes through the gap (crossed at x ${crossedAt?.toFixed(1)})`);
});

test('far squares are let go and nothing is built where you are not', async () => {
  const nav = await ready();
  const before = nav.stats.tiles;
  assert.ok(before >= 121 && before <= 225, `about 11 × 11 squares held (${before})`);
  assert.strictEqual(nav.steer({}, 500, 0, 500, 510, 500, 0), null, 'no map out where nobody is');
  for (let i = 0; i < 3000; i++) nav.update(400, 400);
  assert.ok(!nav.covered(0, 0), 'the old squares are gone');
  assert.ok(nav.stats.tiles <= 225);
});

test('a wall put up later is walked round once its squares are built again', async () => {
  let up = false;
  const nav = createPathing({ openAt: (x, z) => (up && wallAt(x, z) ? null : 0), load: async () => lib, worker: null });
  nav.update(0, 0);
  for (let i = 0; i < 50 && !nav.ready; i++) { await new Promise((r) => setTimeout(r, 20)); nav.update(0, 0); }
  for (let i = 0; i < 2000; i++) nav.update(0, 0);
  const straight = {};
  nav.steer(straight, 0, 0, -5, 0, 5, 0);
  assert.ok(straight.nav.pts.every((p) => Math.abs(p.x) < 0.2), 'open field: straight there');
  up = true;
  for (let x = -30; x < 26; x += 1) nav.changed(x, 0, 0.6);
  await new Promise((r) => setTimeout(r, 1600)); // (squares wait for things to settle)
  for (let i = 0; i < 2000; i++) nav.update(0, 0);
  const round = {};
  nav.steer(round, 0, 0, -5, 0, 5, 0);
  assert.ok(round.nav.pts.length > 2 && round.nav.pts.some((p) => p.x > 25), 'now round the end of the wall');
});

test('a big body is led round the end of a wall, not through a gap only a small one fits', async () => {
  // the wall across z = 0 again, with a 2 m gap at x = 0, a gate's width
  const gapped = (x, z) => wallAt(x, z) && Math.abs(x) > 1;
  const nav = createPathing({ openAt: (x, z) => (gapped(x, z) ? null : 0), load: async () => lib, worker: null });
  nav.update(0, 0);
  for (let i = 0; i < 50 && !nav.ready; i++) { await new Promise((r) => setTimeout(r, 20)); nav.update(0, 0); }
  for (let i = 0; i < 2000; i++) nav.update(0, 0);
  const small = {}, big = {};
  nav.steer(small, 0, 0, -5, 0, 5, 0, 0.4);
  nav.steer(big, 0, 0, -5, 0, 5, 0, 1.5);
  assert.ok(small.nav.pts.every((p) => Math.abs(p.x) < 0.5), 'an everyday body goes straight through the gap');
  assert.ok(big.nav.pts.some((p) => p.x > 26), 'a giant goes round the end of the wall');
});
