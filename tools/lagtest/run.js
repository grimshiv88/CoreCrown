#!/usr/bin/env node
// The lag test: measures the game in a browser and the live game server, then checks the numbers
// against hard limits (budgets.json) and, given --base, against main measured the same way on the
// same machine (so a change that makes the game slower fails even when it is still under the limits).
//
//   node tools/lagtest/run.js                       this copy against the limits
//   node tools/lagtest/run.js --base ../main-copy   and against another copy (CI: main)
//   options: --only browser|server   --shots <folder> (a picture of each spot)   --tier high|medium|low
//            --off name,name (switch additions off, see public/js/features.mjs)   --out report.json
//            --accept (a slower change was meant: compared numbers only warn; the limits still hold)
const fs = require('node:fs');
const path = require('node:path');
const { measureBrowser } = require('./browser');
const { measureServer } = require('./server');

const args = process.argv.slice(2);
const opt = (name, def = null) => { const i = args.indexOf(`--${name}`); return i < 0 ? def : (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true); };
const HEAD = path.resolve(__dirname, '../..');
const BASE = opt('base') && path.resolve(opt('base'));
const ONLY = opt('only');
const BUDGETS = JSON.parse(fs.readFileSync(path.join(__dirname, 'budgets.json'), 'utf8'));
const SPOTS = JSON.parse(fs.readFileSync(path.join(__dirname, 'spots.json'), 'utf8'));
const log = (s) => console.log(s);

async function measure(root, label) {
  const out = {};
  if (ONLY !== 'server') {
    log(`\n== ${label}: browser ==`);
    out.browser = await measureBrowser({ root, tier: opt('tier', 'high'), spots: SPOTS, shots: label === 'this change' && opt('shots'), off: opt('off', ''), log });
  }
  if (ONLY !== 'browser') {
    out.server = {};
    for (const [name, s] of Object.entries(BUDGETS.server.scenarios)) {
      log(`\n== ${label}: server, ${name} (${s.players} players in ${s.area} m) ==`);
      out.server[name] = await measureServer({ root, players: s.players, seconds: s.seconds, area: s.area, log });
    }
  }
  return out;
}

// every number checked: [group, name, read(report), limit, how much worse than main fails it]
// `worse` is [times, plus]: fails when this > main × times AND this > main + plus (null: the limit only)
function checks() {
  const list = [];
  const b = BUDGETS.browser;
  list.push(['Download', 'compressed MB before the world opens', (r) => r.browser?.startup.download.gzipMb, b.downloadGzipMb, [1.05, 0.15]]);
  list.push(['Download', 'files fetched before the world opens', (r) => r.browser?.startup.download.files, b.downloadFiles, [1.1, 5]]);
  for (const spot of SPOTS) {
    const lim = b.spots[spot.name] || {};
    const at = (r) => r.browser?.spots.find((s) => s.spot === spot.name);
    list.push([spot.name, 'draw calls (standing)', (r) => at(r)?.stand.drawCalls, lim.drawCalls, [1.15, lim.drawSpread || 150]]);
    list.push([spot.name, 'thousand triangles (standing)', (r) => at(r)?.stand.kTriangles, lim.kTriangles, [1.15, 200]]);
    list.push([spot.name, 'mesh memory MB (riding)', (r) => at(r)?.ride.meshMB, lim.meshMB, [1.1, 20]]);
    list.push([spot.name, 'ms of code a frame, slowest 5% (standing)', (r) => at(r)?.stand.codeP95Ms, lim.codeP95Ms, [1.3, 4]]);
    list.push([spot.name, 'ms of code a frame, slowest 5% (riding)', (r) => at(r)?.ride.codeP95Ms, lim.rideP95Ms, [1.3, 4]]);
    // (only the hard limit: on GitHub the same code gave 0 and 9 hitches, so a comparison with main would be noise)
    list.push([spot.name, 'hitches over 50 ms (riding 10 s)', (r) => at(r)?.ride.hitches, lim.hitches, null]);
    list.push([spot.name, 'garbage MB a second (riding)', (r) => at(r)?.ride.garbageMBs, lim.garbageMBs, [2, 30]]);
    list.push([spot.name, 'shaders built after arriving', (r) => at(r) && at(r).lateShaders, lim.lateShaders, [1, 2]]);
  }
  // (a warning, not a fail: an error that only shows up now and then would fail changes at random)
  list.push(['Browser', 'page errors (warning only)', (r) => r.browser?.errors.length, null, [1, 0], true]);
  for (const [name, lim] of Object.entries(BUDGETS.server.scenarios)) {
    const at = (r) => r.server?.[name];
    list.push([`server ${name}`, 'tick ms (of 50)', (r) => at(r)?.tickMs, lim.tickMs, [1.3, 2]]);
    list.push([`server ${name}`, 'worst tick ms', (r) => at(r)?.worstTickMs, lim.worstTickMs, [1.5, 10]]);
    list.push([`server ${name}`, 'move seen by others, 95% within ms', (r) => at(r)?.moveSeenMs.p95, lim.moveSeenP95Ms, [1.3, 20]]);
    // (in use after a full clean-up: the process's total size swung 102-150 MB with the same code)
    list.push([`server ${name}`, 'memory MB in use (after a clean-up)', (r) => at(r)?.heapMB, lim.heapMB, [1.2, 8]]);
    list.push([`server ${name}`, 'players connected', (r) => -(at(r)?.connected ?? NaN), -lim.players, [1, 0]]);
  }
  return list;
}

function judge(head, base, accept) {
  const rows = [];
  let failed = false;
  for (const [group, name, read, limit, worse, warnOnly] of checks()) {
    const [times, plus] = worse || [];
    const now = read(head);
    if (now == null || Number.isNaN(now)) continue;
    const was = base ? read(base) : null;
    const show = (v) => (v == null || Number.isNaN(v) ? '' : name === 'players connected' ? String(-v) : String(v));
    let result = 'pass';
    const notes = [];
    if (limit != null && now > limit) { result = 'FAIL'; notes.push(`over the limit of ${show(limit)}`); }
    if (worse && was != null && !Number.isNaN(was) && now > was * times && now > was + plus) {
      notes.push(`worse than main (${show(was)})`);
      if (result === 'pass') result = accept ? 'warn' : 'FAIL';
    }
    if (warnOnly && now > 0) { result = 'warn'; if (!notes.length) notes.push('see the errors below'); }
    if (result === 'FAIL') failed = true;
    rows.push({ group, name, main: show(was), now: show(now), limit: show(limit), result, note: notes.join('; ') });
  }
  return { rows, failed };
}

function markdown({ rows, failed }, head, base) {
  const icon = { pass: '✅', warn: '⚠️', FAIL: '❌' };
  const lines = [`## Lag test: ${failed ? '❌ failed' : '✅ passed'}`, ''];
  if (head.browser) lines.push(`Browser on **${head.browser.tier}** graphics, in the world after ${head.browser.startup.seconds} s (a test machine with no graphics card: frame times are the game's own code, draw calls and triangles stand for the graphics card's work).`, '');
  lines.push(`| Where | What | ${base ? 'main | ' : ''}this change | limit | |`, `| --- | --- | ${base ? '--- | ' : ''}--- | --- | --- |`);
  for (const r of rows) lines.push(`| ${r.group} | ${r.name} | ${base ? `${r.main} | ` : ''}${r.now} | ${r.limit} | ${icon[r.result]} ${r.note} |`);
  if (head.browser?.startup.download.biggest) lines.push('', `Biggest downloads: ${head.browser.startup.download.biggest.map((f) => `${f.path} (${f.kb} KB)`).join(', ')}`);
  if (head.browser?.errors.length) lines.push('', 'Page errors:', ...head.browser.errors.map((e) => `- \`${e}\``));
  return lines.join('\n');
}

module.exports = { judge };
if (require.main !== module) return;

(async () => {
  const head = await measure(HEAD, 'this change');
  const base = BASE ? await measure(BASE, 'main') : null;
  const verdict = judge(head, base, !!opt('accept'));
  const md = markdown(verdict, head, base);
  log(`\n${md}`);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${md}\n`);
  fs.writeFileSync(opt('out', 'lagtest-report.json'), JSON.stringify({ head, base, verdict }, null, 1));
  fs.writeFileSync(String(opt('out', 'lagtest-report.json')).replace(/\.json$/, '') + '.md', md);
  process.exit(verdict.failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
