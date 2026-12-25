// Load test for the live world: starts the live server on its own (no database: every token signs
// in), then connects many fake players that walk about and swing, and reports how the server holds up.
//   node tools/loadtest.js [players=500] [seconds=20] [area=600]
// `area` is the width in metres they wander in: small packs them together (the worst case: a
// crowded town square, everyone seeing 40 others), large spreads them out like the real world.
// (The lag test, tools/lagtest/run.js, runs the same measurement on every change.)
const path = require('node:path');
const { measureServer } = require('./lagtest/server');

const players = Number(process.argv[2]) || 500;
const seconds = Number(process.argv[3]) || 20;
const area = Number(process.argv[4]) || 600;

measureServer({ root: path.resolve(__dirname, '..'), players, seconds, area, log: console.log }).then((r) => {
  console.log(`\n${r.players} players in ${r.area} x ${r.area} m for ${r.seconds} s (${r.connected} connected)`);
  console.log(`each sees ${r.seesOthers} others on average`);
  console.log(`move seen by others after: median ${r.moveSeenMs.median} ms, 95% within ${r.moveSeenMs.p95} ms, 99% within ${r.moveSeenMs.p99} ms`);
  console.log(`server tick ${r.tickMs} ms of the ${r.tickBudgetMs} ms it has (worst ${r.worstTickMs} ms), CPU ${r.cpu}% of one core, ${r.outKBs} KB/s out, ${r.memMB} MB`);
  process.exit(0);
});
