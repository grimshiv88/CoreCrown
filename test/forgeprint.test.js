// Forge prints: every hit, hammer, metal and smith shape each forged piece; the server replays and
// signs it (public/js/data/forgeprint.mjs, server/forge.js). Run with: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { ITEMS } from '../public/js/data/items.mjs';
import { forgeRun, printOf, printShape, attributes, legacyPrint, printFor, wearFrom, lookCode, readLook, REPAIR_FLOOR } from '../public/js/data/forgeprint.mjs';
import { bladeLook } from '../public/js/characters/bladeshape.js';

const require = createRequire(import.meta.url);
const { sign, cleanPrint } = require('../server/forgesign.js');
const { cleanItem } = require('../server/characters.js');
const it = ITEMS.iron_sword;

// a steady smith: works each slice down to the outline, then quenches, grinds and finishes
function forge(spec, seed = 1234) {
  const run = forgeRun(it, { level: 20, need: 1, metal: 'iron_ore', ...spec }, seed), f = run.f;
  for (let pass = 0; pass < 200; pass++) {
    let any = false;
    for (let i = 0; i < 12; i++) {
      const d = f.bar[i] - f.target[i];
      if (d > 0.03) { assert.notEqual(run.act([200, d > 0.15 ? 's' : 'l', i]), null); any = true; if (f.heat < 0.35) { run.act([100, 'f']); run.act([1400, 'l', 0]); } }
    }
    if (!any) break;
  }
  for (const s of [[1400, 'q', 0], [500, 'p'], [1200, 'g', 0, 3000], [300, 'd'], [100, 't'], [100, 'F']]) run.act(s);
  return run;
}

test('the same blows with a different hammer or smith give a different piece', () => {
  const bad = printOf(forge({ hammer: 'forge_hammer' }), 1), good = printOf(forge({ hammer: 'master_hammer' }), 1);
  const strong = printOf(forge({ hammer: 'forge_hammer', level: 200, str: 300 }), 1);
  assert.ok(printShape(it, bad) && printShape(it, good) && printShape(it, strong));
  assert.notDeepEqual(bad.s, good.s);
  assert.notDeepEqual(bad.s, strong.s);
});

test('the server replays the steps to exactly the same print', () => {
  const spec = { hammer: 'iron_hammer', p: 1 }, run = forge(spec, 99);
  const again = forgeRun(it, { level: 20, need: 1, metal: 'iron_ore', ...spec }, 99);
  for (const s of run.log) again.act(s);
  assert.deepEqual(printOf(again, 5), printOf(run, 5));
});

test('only a print the server signed is kept on a saved piece', () => {
  const fp = printOf(forge({ hammer: 'iron_hammer' }), 7);
  assert.ok(cleanPrint('iron_sword', fp, sign('iron_sword', fp)));
  assert.equal(cleanPrint('iron_sword', { ...fp, total: 100, q: 3 }, sign('iron_sword', fp)), null);
  assert.equal(cleanPrint('iron_sword', fp, 'made-up-signature-xxx'), null);
  const kept = cleanItem({ id: 'iron_sword', uid: 'g1', n: 1, fp, fs: sign('iron_sword', fp) });
  assert.equal(kept.fp.n, 7);
  const dropped = cleanItem({ id: 'iron_sword', uid: 'g2', n: 1, fp, fs: 'nope' });
  assert.equal(dropped?.fp, undefined);
});

test('attributes stay in range; wear breaks a piece and repairs never go below the floor', () => {
  const fp = printOf(forge({ hammer: 'steel_hammer' }), 3), e = { id: 'iron_sword', fp };
  const a = attributes(it, e);
  for (const k of ['sharp', 'balance', 'tough']) assert.ok(a[k] >= 0 && a[k] <= 100, k);
  assert.ok(a.kg > 0 && a.maxDur > 0 && a.power > 0.5 && a.power < 1.5);
  assert.equal(attributes(it, { ...e, dur: 0 }).state.id, 'broken');
  assert.ok(attributes(it, { ...e, rep: 500 }).maxDur >= Math.floor(a.maxDur * REPAIR_FLOOR));
  let worn = { ...e };
  for (let i = 0; i < 5000 && (worn.dur ?? 1) > 0; i++) worn = { ...worn, dur: wearFrom(it, worn, true, () => 0).dur ?? worn.dur };
  assert.ok(worn.dur >= 0);
});

test('older forged pieces get a gentle made-up print; shop pieces get none', () => {
  const old = { id: 'iron_sword', uid: 'gOld', by: 'Mo', q: 2 };
  const lp = legacyPrint(it, old);
  assert.equal(lp.v, 0); assert.equal(lp.k, 0); assert.equal(lp.C, 0); assert.equal(lp.q, 2);
  assert.deepEqual(printFor(it, old), lp);
  assert.equal(printFor(it, { id: 'iron_sword', uid: 'gShop' }), null);
});

test('the look code round-trips and draws worn pieces notched', () => {
  const fp = printOf(forge({ hammer: 'rough_hammer' }), 77), e = { id: 'iron_sword', uid: 'g', fp };
  const code = lookCode(it, e), L = readLook(code);
  assert.deepEqual(L.s, fp.s);
  assert.equal(readLook('<script>'), null);
  assert.equal(lookCode(it, { id: 'iron_sword' }), null);
  const fresh = bladeLook(it, code), broken = bladeLook(it, lookCode(it, { ...e, dur: 0 }));
  const bites = (look) => { let m = 0; for (let t = 0; t <= 1; t += 0.002) m = Math.max(m, look.bite(t, 1), look.bite(t, -1)); return m; };
  assert.equal(bites(fresh), 0);
  assert.ok(bites(broken) > 0.3);
});
