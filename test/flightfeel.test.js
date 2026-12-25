// How a ridden dragon feels in the air (public/js/data/flightfeel.mjs). Run with: npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('../public/js/data/flightfeel.mjs');

test('the flare: the nearer the ground, the slower it may sink', () => {
  assert.ok(F.flareSink(12) < F.flareSink(4));
  assert.ok(F.flareSink(0) >= -1.6 && F.flareSink(-3) === F.flareSink(0));
  assert.equal(F.flareAt(50), 0);
  assert.equal(F.flareAt(0), 1);
  // landing from the top of the flare takes a second or two, not a drop
  let h = F.FLARE_H, s = 0;
  while (h > 0.4 && s < 10) { h += F.flareSink(h) * 0.016; s += 0.016; }
  assert.ok(s > 1 && s < 3, `took ${s.toFixed(2)} s`);
});

test('diving is faster, climbing slower, level flight unchanged', () => {
  assert.equal(F.diveBoost(0), 1);
  assert.ok(Math.abs(F.diveBoost(-1) - 1.3) < 1e-9);
  assert.ok(Math.abs(F.diveBoost(1) - 0.8) < 1e-9);
  assert.equal(F.diveBoost(-5), F.diveBoost(-1));
});

test('it has weight: seconds to reach full speed, quicker to slow in the flare', () => {
  let v = 0, s = 0;
  while (v < 114 && s < 20) { v = F.flightSpeed(v, 120, 0.016); s += 0.016; }
  assert.ok(s > 2 && s < 5, `took ${s.toFixed(2)} s to reach speed`);
  const slow = F.flightSpeed(120, 0, 0.1), flare = F.flightSpeed(120, 0, 0.1, 1);
  assert.ok(flare < slow && slow < 120);
});

const settle = (input, n = 200) => { const s = {}; let p; for (let i = 0; i < n; i++) p = F.flightPose(s, { ...input, t: i * 0.016 }, 0.016); return p; };

test('banks into the turn, more at speed, within limits', () => {
  const left = settle({ v: 100, om: 1 }), right = settle({ v: 100, om: -1 }), slow = settle({ v: 10, om: 1 });
  assert.ok(left.bank < 0 && right.bank > 0, 'opposite turns bank opposite ways');
  assert.ok(Math.abs(slow.bank) < Math.abs(left.bank), 'less bank when slow');
  assert.ok(Math.abs(settle({ v: 200, om: 3 }).bank) <= 0.8 + 1e-9);
  assert.ok(Math.abs(settle({ v: 100 }).bank) < 1e-6, 'level when flying straight');
  assert.ok(left.look > 0 && right.look < 0, 'head turns into the turn');
});

test('nose follows climb and dive; wings beat to climb, still in a dive', () => {
  const climb = settle({ v: 60, vy: 20 }), dive = settle({ v: 100, vy: -60 }), cruise = settle({ v: 100 });
  assert.ok(climb.pitch < 0 && dive.pitch > 0, 'nose up climbing, down diving');
  assert.ok(climb.flap > 1 && dive.flap < 0.2, `climb ${climb.flap} dive ${dive.flap}`);
  assert.ok(dive.tuck > 0.5 && cruise.tuck === 0, 'wings swept back only in a steep dive');
  assert.ok(climb.rate > cruise.rate);
  const flare = settle({ v: 20, vy: -3, flare: 1 });
  assert.ok(flare.pitch < -0.25 && flare.pitch > -0.6 && flare.flap > 1, 'nose up and hard beats in the flare');
  const s = { bank: 0.5, pitch: -0.4 };
  for (let i = 0; i < 100; i++) F.settlePose(s, 0.016);
  assert.ok(Math.abs(s.bank) < 0.01 && Math.abs(s.pitch) < 0.01, 'level again after landing');
});
