// The game server half of the lag test: starts the live world on its own (no database: every
// token signs in) in a separate process, connects many fake players that walk about and swing,
// and measures how the server holds up:
//   - tick: how long the live world takes for each of its 20 updates a second (it has 50 ms),
//   - how soon another player hears of a move (median, 95%, 99%),
//   - CPU (of one core), memory (in use after a full clean-up), and how much it sends.
// `root` is the copy of the game to measure (the lag test compares a change with main this way).
const { fork } = require('node:child_process');
const http = require('node:http');
const path = require('node:path');

if (process.argv[2] === '--serve') {
  const { startLive } = require(path.join(process.argv[3], 'server/live/socket'));
  const server = http.createServer();
  let n = 0;
  const live = startLive({ server, signIn: async () => ({ account: { id: ++n, username: `bot${n}` } }) });
  server.listen(0, () => process.send({ port: server.address().port }));
  let last = { t: Date.now(), cpu: process.cpuUsage(), bytes: 0 };
  process.on('disconnect', () => process.exit(0));
  // memory in use after a full clean-up: what the world holds, not when the clean-up last ran
  // (the process's total size swings by a third between runs of the same code)
  process.on('message', (m) => { if (m === 'heap') { global.gc(); process.send({ heapMB: process.memoryUsage().heapUsed / 1048576 }); } });
  setInterval(() => {
    const s = live.hub.stats(), now = Date.now(), cpu = process.cpuUsage();
    const busy = (cpu.user + cpu.system - last.cpu.user - last.cpu.system) / 1000 / (now - last.t);
    process.send({ stats: { ...s, cpu: Math.round(busy * 100), outKBs: Math.round((s.sentBytes - last.bytes) / 1024 / ((now - last.t) / 1000)), memMB: Math.round(process.memoryUsage().rss / 1048576) } });
    last = { t: now, cpu, bytes: s.sentBytes };
  }, 2000);
  return;
}

const BODY = { race: 'goblin', form: 'monster', stage: 0, look: {}, gear: {} };
const quantile = (a, q) => (a.length ? a[Math.min(a.length - 1, Math.floor(a.length * q))] : 0);

// `area` is the width in metres they wander in: small packs them together (a crowded town square,
// everyone seeing many others), large spreads them out like the real world.
function measureServer({ root, players = 500, seconds = 20, area = 600, log = () => {} }) {
  const WebSocket = require(require.resolve('ws', { paths: [root, __dirname] }));
  const N = require(path.join(root, 'public/js/data/livenet.mjs'));
  return new Promise((resolve, reject) => {
    // (every bot comes from this one machine: the limit on connections from one address is lifted)
    const child = fork(__filename, ['--serve', path.resolve(root)], { execArgv: ['--expose-gc'], env: { ...process.env, LIVE_MAX_PER_IP: '100000' } });
    child.on('error', reject);
    const reports = [];
    let heapMB = null;
    child.on('message', async (m) => {
      if (m.stats) { reports.push(m.stats); log(`  server: ${m.stats.players} players, tick ${m.stats.tickMs.toFixed(2)} ms (max ${m.stats.maxTickMs.toFixed(1)}), CPU ${m.stats.cpu}%, ${m.stats.outKBs} KB/s out, ${m.stats.memMB} MB`); }
      if (m.heapMB != null) { heapMB = m.heapMB; return; }
      if (!m.port) return;
      const url = `ws://127.0.0.1:${m.port}${N.PATH}`;
      const bots = [];
      const lag = []; // how long after a move was sent another game heard of it (ms)
      const sentAt = new Map(); // `${id},${x}` -> time sent
      let dice = 7; // (the same walks every run)
      const rnd = () => { dice = (dice * 16807) % 2147483647; return dice / 2147483647; };
      for (let i = 0; i < players; i++) {
        const ws = new WebSocket(url);
        const b = { ws, x: rnd() * area, z: rnd() * area, h: rnd() * 6.28, id: 0, inView: 0 };
        ws.on('open', () => ws.send(JSON.stringify({ t: 'hi', token: 'x' })));
        ws.on('error', () => {});
        ws.on('message', (d) => {
          const msg = JSON.parse(d);
          if (msg.t === 'hi') { b.id = msg.me; ws.send(JSON.stringify({ t: 'b', body: BODY })); }
          else if (msg.t === 'in') b.inView += msg.p.length;
          else if (msg.t === 'out') b.inView -= msg.ids.length;
          else if (msg.t === 's' && i % 10 === 0) for (const r of msg.m) { const at = sentAt.get(`${r[0]},${r[1]}`); if (at) lag.push(Date.now() - at); }
          else if (msg.t === 'fix') { b.x = msg.x; b.z = msg.z; }
        });
        bots.push(b);
        if (i % 50 === 49) await new Promise((r) => setTimeout(r, 20)); // (not all in one instant)
      }
      // every bot walks or runs (up to 8 m/s), turning now and then, sending 20 moves a second, and swings
      const walk = setInterval(() => {
        const now = Date.now();
        for (const b of bots) {
          if (!b.id || b.ws.readyState !== 1) continue;
          b.h += (rnd() - 0.5) * 0.3;
          const v = 3 + rnd() * 5;
          b.x = Math.max(0, Math.min(area, b.x + Math.sin(b.h) * v * 0.05));
          b.z = Math.max(0, Math.min(area, b.z + Math.cos(b.h) * v * 0.05));
          const x = Math.round(b.x * 100) / 100;
          sentAt.set(`${b.id},${x}`, now);
          b.ws.send(JSON.stringify({ t: 'm', x, y: 0, z: Math.round(b.z * 100) / 100, h: Math.round(b.h * 1000) / 1000, s: v, p: '', pl: 'out', pt: null }));
          if (rnd() < 0.02) b.ws.send(JSON.stringify({ t: 'a', a: { k: 'swing', d: 0.4, armed: true } }));
        }
        if (sentAt.size > 200000) sentAt.clear();
      }, N.SEND_MS);
      setTimeout(async () => {
        clearInterval(walk);
        child.send('heap');
        for (let i = 0; i < 100 && heapMB == null; i++) await new Promise((r) => setTimeout(r, 50));
        lag.sort((a, b) => a - b);
        // the last three reports (6 s), once everyone is in and walking
        const last = reports.slice(-3);
        const avg = (k) => Math.round(last.reduce((s, r) => s + r[k], 0) / Math.max(1, last.length) * 100) / 100;
        const res = {
          players, area, seconds,
          connected: last.at(-1)?.players || 0,
          seesOthers: Math.round(bots.reduce((s, b) => s + b.inView, 0) / bots.length),
          tickMs: avg('tickMs'),
          tickBudgetMs: 1000 / N.TICK_HZ,
          worstTickMs: Math.round(Math.max(0, ...last.map((r) => r.maxTickMs)) * 10) / 10,
          moveSeenMs: { median: quantile(lag, 0.5), p95: quantile(lag, 0.95), p99: quantile(lag, 0.99) },
          cpu: avg('cpu'),
          outKBs: avg('outKBs'),
          memMB: avg('memMB'),
          heapMB: Math.round(heapMB ?? NaN),
        };
        for (const b of bots) b.ws.terminate();
        child.kill();
        resolve(res);
      }, seconds * 1000);
    });
  });
}

module.exports = { measureServer };
