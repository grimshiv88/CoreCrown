// Lag bench for the Jolt trial: how long the physics step takes as more things fall.
// Run: node trials/jolt/bench.mjs   (uses the same single-thread WebAssembly build a
// browser would load; no drawing, so this is the physics cost alone).
import initJolt from '../../public/vendor/jolt/jolt-physics.wasm.js';
import { makeWorld } from './sim.mjs';

const SIM_SECONDS = 10;
const DT = 1 / 60;

function stats(arr) {
  const s = [...arr].sort((a, b) => a - b);
  const pick = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))];
  return { mean: arr.reduce((a, b) => a + b, 0) / arr.length, p95: pick(0.95), max: s[s.length - 1] };
}

let seed = 1;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const world = await makeWorld(initJolt);
console.log(`Jolt loaded and ready in ${world.loadMs.toFixed(0)} ms`);

// One heap = everything piled in one spot (the hardest case: Jolt 1.1.2 has a fixed
// 10 MB scratch space, which runs out somewhere past ~600 things touching in one pile).
// Spread = the same number in heaps of 50 across the 120 m patch (more like a real scene).
const heaps = (n) => Math.ceil(n / 50);
const cases = (process.argv[2] || '50:1,200:1,500:1,500:s,1000:s,2000:s').split(',');
const rows = [];
for (const c of cases) {
  const [nStr, mode] = c.split(':');
  const n = +nStr;
  world.clear();
  seed = n + (mode === 's' ? 7 : 0);
  const tSpawn = performance.now();
  if (mode === 's') {
    for (let h = 0; h < heaps(n); h++) {
      const a = h * 2.4, r = 10 + h * 1.4;
      world.dropHeap(Math.min(50, n - h * 50), Math.cos(a) * Math.min(r, 52), Math.sin(a) * Math.min(r, 52), 6, rand);
    }
  } else {
    world.dropHeap(n, 0, 0, Math.max(6, Math.sqrt(n) * 1.1), rand);
  }
  const spawnMs = performance.now() - tSpawn;
  const times = [];
  let settledAt = null;
  for (let i = 0; i < SIM_SECONDS / DT; i++) {
    times.push(world.step(DT));
    if (settledAt === null && world.awake() === 0) settledAt = (i + 1) * DT;
  }
  // first 3 s = the heap falling and tumbling (the worst part)
  const fall = stats(times.slice(0, 180));
  const after = stats(times.slice(-60));
  rows.push({ n, mode, spawnMs, fall, after, settledAt, awake: world.awake() });
  console.log(`${String(n).padStart(5)} things ${mode === 's' ? 'spread' : 'one heap'} | add ${spawnMs.toFixed(1).padStart(6)} ms | falling: avg ${fall.mean.toFixed(2)} ms, 95% under ${fall.p95.toFixed(2)} ms, worst ${fall.max.toFixed(2)} ms | after 9 s: avg ${after.mean.toFixed(2)} ms | still moving ${world.awake()} | all at rest ${settledAt ? settledAt.toFixed(1) + ' s' : 'not within 10 s'}`);
}

// Felled trees: 40 trunks tipping over at once, a woodcutting camp's worth.
world.clear();
const tt = [];
for (let i = 0; i < 40; i++) world.fellTree((i % 8) * 6 - 21, Math.floor(i / 8) * 6 - 12, i);
for (let i = 0; i < 300; i++) tt.push(world.step(DT));
const t = stats(tt);
console.log(`   40 trees felled at once | avg ${t.mean.toFixed(2)} ms, worst ${t.max.toFixed(2)} ms`);

const mem = process.memoryUsage();
console.log(`memory: rss ${(mem.rss / 1048576).toFixed(0)} MB, wasm+js heap ${((mem.arrayBuffers) / 1048576).toFixed(0)} MB in array buffers`);
console.log(JSON.stringify({ loadMs: world.loadMs, rows, trees: t }));
