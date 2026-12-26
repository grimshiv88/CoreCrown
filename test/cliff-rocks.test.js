// The rocks set into the cliffs (cliffrocks.js): only on faces too steep to walk, every one of them
// solid where it is drawn, and none standing over ground you can walk on (no unseen walls at a
// cliff's foot), the same every time a tile is built
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cliffRocksSteps, cliffPieces } from '../public/js/world/cliffrocks.js';
import { CLIFF } from '../public/js/world/parkour.js';

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// a cliff (rising 1.6 m a metre) west of x = 124, rounding over to flat land east of x = 132 (the land
// is drawn from a 4 m grid, so its edges are never sharp), with a bump along it to break it up
const heightAt = (x, z) => {
  const c = Math.max(0, 128 - x), f = Math.min(1, Math.max(0, (132 - x) / 8));
  return x >= 132 ? 0 : x <= 124 ? (128 - x) * 1.6 + Math.sin(z / 9) * 3 : (c * 1.6 + 0.4 * 1.6 * f * f) * (f * f * (3 - 2 * f)) + Math.sin(z / 9) * 3 * f;
};
const slopeAt = (x, z) => Math.hypot((heightAt(x + 0.5, z) - heightAt(x - 0.5, z)), (heightAt(x, z + 0.5) - heightAt(x, z - 0.5)));
function build(seed = 7) {
  const rocks = [];
  const it = cliffRocksSteps(0, 0, 256, rng(seed), { heightAt, skip: () => false, look: () => ({ clay: false }), put: (k, m, e, light, clay) => rocks.push({ k, m: m.clone(), e, light, clay }) });
  while (!it.next().done);
  return rocks;
}

test('there are rocks on the cliff, made from the Blender pieces', () => {
  const rocks = build();
  assert.ok(rocks.length > 40, `only ${rocks.length}`);
  const pieces = cliffPieces();
  assert.equal(pieces.length, 8);
  for (const p of pieces) for (const w of ['full', 'mid', 'lo']) assert.ok(p[w].index.count > 0 && p[w].attributes.position.count > 0);
  assert.ok(pieces[0].full.index.count > pieces[0].lo.index.count);
});

test('no rock stands over ground you can walk on, and none on the flat', () => {
  for (const { e } of build()) {
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
      const x = e.x + Math.cos(a) * e.r, z = e.z + Math.sin(a) * e.r;
      assert.ok(slopeAt(x, z) >= CLIFF * 0.9, `walkable ground under a rock at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
    assert.ok(e.x + e.r < 132, 'a rock reaching over the flat land');
  }
});

test('every rock is solid from the lowest ground under it to its drawn top, and can be stood on', () => {
  for (const { e, m } of build()) {
    assert.equal(e.step, true);
    assert.ok(e.r > 1 && e.height > 0.3);
    const top = m.elements[13] + Math.hypot(m.elements[1], m.elements[5], m.elements[9]) * 0.9;
    assert.ok(Math.abs(e.y + e.height - top) < 1e-6);
    assert.ok(e.y <= heightAt(e.x, e.z) + 1e-6);
  }
});

test('a tile gets the same rocks every time it is built', () => {
  const a = build(3), b = build(3);
  assert.equal(a.length, b.length);
  a.forEach((r, i) => { assert.equal(r.k, b[i].k); assert.deepEqual(r.m.elements, b[i].m.elements); });
});
