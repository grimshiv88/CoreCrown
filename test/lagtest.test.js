// The lag test's pass/fail rules (tools/lagtest/run.js): over a hard limit fails; worse than main
// fails, or only warns with the "lag-accepted" label; noise-sized changes pass.
const test = require('node:test');
const assert = require('node:assert');
const { judge } = require('../tools/lagtest/run.js');
const spots = require('../tools/lagtest/spots.json');

const frame = (o = {}) => ({ drawCalls: 400, kTriangles: 500, meshMB: 200, codeP95Ms: 20, hitches: 0, garbageMBs: 20, ...o });
function report(change = {}) {
  return {
    browser: {
      startup: { download: { gzipMb: 2.5, files: 280 } },
      errors: [],
      spots: spots.map((s) => ({ spot: s.name, stand: frame(change.stand), ride: frame(change.ride), lateShaders: 0 })),
    },
    server: {
      crowd: { tickMs: 9, worstTickMs: 40, moveSeenMs: { p95: 70 }, heapMB: 18, connected: 300 },
      spread: { tickMs: 12, worstTickMs: 40, moveSeenMs: { p95: 70 }, heapMB: 21, connected: 1000 },
    },
  };
}
const bad = (v) => v.rows.filter((r) => r.result !== 'pass').map((r) => `${r.group}: ${r.name}: ${r.result}`);

test('the same numbers as main, or a little noise, pass', () => {
  assert.deepStrictEqual(bad(judge(report(), report(), false)), []);
  assert.deepStrictEqual(bad(judge(report({ stand: { drawCalls: 420, codeP95Ms: 23 } }), report(), false)), []);
});

test('a laggier change fails, and only warns when it was meant', () => {
  const slow = report({ stand: { drawCalls: 700 }, ride: { codeP95Ms: 40 } });
  const v = judge(slow, report(), false);
  assert.ok(v.failed);
  assert.ok(bad(v).some((r) => r.includes('draw calls') && r.endsWith('FAIL')));
  assert.ok(bad(v).some((r) => r.includes('slowest 5% (riding)') && r.endsWith('FAIL')));
  // hitches swing too much between runs of the same code to compare with main: only their limit counts
  assert.ok(!judge(report({ ride: { hitches: 7 } }), report(), false).failed);
  const meant = judge(slow, report(), true);
  assert.ok(!meant.failed && bad(meant).every((r) => r.endsWith('warn')));
});

test('over a hard limit fails even when meant, and a server that drops players fails', () => {
  assert.ok(judge(report({ stand: { drawCalls: 99999 } }), null, true).failed);
  assert.ok(judge(report({ ride: { hitches: 40 } }), null, true).failed);
  const lost = report();
  lost.server.crowd.connected = 250;
  assert.ok(judge(lost, null, false).failed);
  // a page error is shown as a warning, never a fail (one that comes now and then would fail changes at random)
  const broken = report();
  broken.browser.errors.push('TypeError');
  const v = judge(broken, null, false);
  assert.ok(!v.failed && bad(v).some((r) => r.includes('page errors') && r.endsWith('warn')));
});
