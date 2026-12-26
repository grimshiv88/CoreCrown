// The browser half of the lag test: opens the game in a headless browser (preview mode, so no
// database is needed), enters the world with a fixed character, and at each test spot measures
// standing still and then riding across the land at horse speed:
//   - frame work: how long the game's own code takes each frame (median, slowest 5%, worst),
//   - hitches: frames whose code took over 50 ms (the player feels these as a stutter),
//   - draw calls and triangles in view (the graphics card's work),
//   - shader programs built and pictures uploaded after arriving (each one can stall a frame),
//   - memory: the meshes held on the graphics card and the page's own memory, and garbage made per second,
// plus how much the game downloads before the world opens.
const path = require('node:path');
const fs = require('node:fs');
const { serve } = require('./static');

const HOOKS = fs.readFileSync(path.join(__dirname, 'hooks.js'), 'utf8');
// 10 March 2026, 11:30 in the Gulf: daylight, and well clear of every prayer pause (which stops the world)
const START = Date.UTC(2026, 2, 10, 7, 30);
const SPEED = 22; // m/s, a galloping horse (79 km/h): the land has to be built fast ahead of you
const STAND_MS = 4000, RIDE_MS = 10000;
const HITCH_MS = 50;

const median = (a) => quantile(a, 0.5);
function quantile(list, q) {
  if (!list.length) return 0;
  const a = [...list].sort((x, y) => x - y);
  return a[Math.min(a.length - 1, Math.floor(a.length * q))];
}
const r1 = (n) => Math.round(n * 10) / 10;

// what a list of recorded frames comes to
function sum(frames, ms) {
  const code = frames.map((f) => f[0]);
  let garbage = 0;
  for (let i = 1; i < frames.length; i++) garbage += Math.max(0, frames[i][3] - frames[i - 1][3]);
  return {
    frames: frames.length,
    codeMs: r1(median(code)),
    codeP95Ms: r1(quantile(code, 0.95)),
    worstMs: r1(Math.max(0, ...code)),
    hitches: code.filter((c) => c > HITCH_MS).length,
    drawCalls: Math.round(median(frames.map((f) => f[1]))),
    maxDrawCalls: Math.max(0, ...frames.map((f) => f[1])),
    kTriangles: Math.round(median(frames.map((f) => f[2])) / 1000),
    garbageMBs: r1(garbage / (ms / 1000)),
  };
}

async function measureBrowser({ root, tier = 'high', spots, shots = null, off = '', log = () => {} }) {
  const { chromium } = require('playwright');
  const site = await serve(path.join(root, 'public'));
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] });
  const errors = [];
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, timezoneId: 'Asia/Dubai', locale: 'en-GB' });
    await context.addInitScript({ content: HOOKS.replace('__LAG_START__', String(START)) });
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(String(e.stack || e.message).split('\n').slice(0, 3).join(' ').slice(0, 400)));
    const q = `index.html?debug${off ? `&off=${encodeURIComponent(off)}` : ''}`;
    await page.goto(site.url + q);
    // a fixed account and character, made the way the sign-up page makes them, on fixed graphics
    await page.evaluate(async (graphics) => {
      const api = await import('/js/api.js');
      const { TERMS_VERSION } = await import('/js/data/terms.mjs');
      await api.isPreviewMode();
      await api.signUp({ email: 'lagtest@example.com', password: 'lagtest-pass', username: 'lagtest', remember: true, country: null, birthdate: '2000-01-01', terms: TERMS_VERSION, gender: 'male' });
      await api.createCharacter({});
      localStorage.setItem('ar-settings', JSON.stringify({ camera: 'free', graphics }));
      localStorage.removeItem('ar.inWorld');
    }, tier);
    site.reset();
    const t0 = Date.now();
    await page.reload();
    await page.waitForSelector('#continue-btn', { state: 'visible', timeout: 120000 });
    await page.evaluate(() => { window.__lag.noDraw = true; });
    await page.click('#continue-btn');
    await page.waitForFunction(() => window.__world, null, { timeout: 300000 });
    // the first time in, the game asks where you are for the prayer times and waits: pick the city it offers
    const city = page.getByRole('button', { name: /use this city/i });
    await city.waitFor({ state: 'visible', timeout: 30000 }).then(() => city.click(), () => {});
    const welcome = page.getByRole('button', { name: /^start$/i });
    await welcome.waitFor({ state: 'visible', timeout: 5000 }).then(() => welcome.click(), () => {});
    await page.evaluate(() => window.__world.settle(30000));
    const startup = { seconds: r1((Date.now() - t0) / 1000), download: site.fetched(), graphics: await page.evaluate(() => window.__world.graphics) };
    log(`in the world after ${startup.seconds} s, ${startup.download.gzipMb} MB downloaded (compressed), graphics ${startup.graphics}`);

    const results = [];
    for (const spot of spots) {
      const before = await page.evaluate(async ({ x, z }) => {
        const w = window.__world, L = window.__lag;
        w.debugTeleport(x, z);
        await w.settle(30000);
        await new Promise((r) => setTimeout(r, 1000));
        return { programs: L.programs, textures: L.textures };
      }, spot);
      const stand = await page.evaluate(async (ms) => {
        const L = window.__lag;
        L.frames = []; L.rec = true;
        await new Promise((r) => setTimeout(r, ms));
        L.rec = false;
        return { frames: L.frames, bufferMB: L.bufferBytes / 1048576, heapMB: performance.memory?.usedJSHeapSize / 1048576 || 0 };
      }, STAND_MS);
      // ride in a straight line (moved each frame, the way the game moves you)
      const ride = await page.evaluate(async ({ spot, ms, speed }) => {
        const w = window.__world, L = window.__lag;
        const p0 = w.debugPos();
        const len = Math.hypot(spot.dx, spot.dz) || 1, ux = spot.dx / len, uz = spot.dz / len;
        const heading = Math.atan2(ux, uz);
        L.frames = []; L.rec = true;
        const t0 = performance.now();
        await new Promise((done) => {
          const step = () => {
            const t = (performance.now() - t0) / 1000;
            w.debugMove(p0.x + ux * speed * t, p0.z + uz * speed * t, heading);
            if (t * 1000 < ms) requestAnimationFrame(step); else done();
          };
          requestAnimationFrame(step);
        });
        L.rec = false;
        return { frames: L.frames, programs: L.programs, textures: L.textures, bufferMB: L.bufferBytes / 1048576 };
      }, { spot, ms: RIDE_MS, speed: SPEED });
      const at = await page.evaluate(() => window.__lag);
      const res = {
        spot: spot.name,
        stand: { ...sum(stand.frames, STAND_MS), meshMB: Math.round(stand.bufferMB), heapMB: Math.round(stand.heapMB) },
        ride: { ...sum(ride.frames, RIDE_MS), meshMB: Math.round(ride.bufferMB) },
        // built after arriving and settling: anything here was missed by the loading screen
        lateShaders: at.programs - before.programs,
        lateTextures: at.textures - before.textures,
      };
      results.push(res);
      log(`${spot.name}: standing ${res.stand.codeMs} ms a frame (${res.stand.drawCalls} draws, ${res.stand.kTriangles}k triangles, ${res.stand.meshMB} MB meshes), riding ${res.ride.codeMs} ms (slowest 5% ${res.ride.codeP95Ms} ms, ${res.ride.hitches} hitches)`);
    }
    // pictures last, so the slow software drawing they need can never spill into a measurement;
    // a picture that takes too long ends the pictures (the numbers still count)
    if (shots) {
      fs.mkdirSync(shots, { recursive: true });
      await page.setViewportSize({ width: 960, height: 540 });
      for (const spot of spots) {
        try {
          await page.evaluate(async ({ x, z }) => {
            const w = window.__world;
            w.debugTeleport(x, z);
            await w.settle(30000);
            window.__lag.noDraw = false;
            await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          }, spot);
          await page.screenshot({ path: path.join(shots, `${spot.name}.png`), timeout: 180000 });
        } catch (e) {
          log(`(no picture of ${spot.name}, and none after it: ${e.message.split('\n')[0]})`);
          break;
        }
        await page.evaluate(() => { window.__lag.noDraw = true; }).catch(() => {});
      }
    }
    return { tier, startup, spots: results, errors };
  } finally {
    await browser.close();
    site.close();
  }
}

module.exports = { measureBrowser };
