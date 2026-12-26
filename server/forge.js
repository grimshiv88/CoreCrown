// Forging, checked by the server (rules in public/js/data/forging.mjs and forgeprint.mjs).
// The work at the anvil is played in the browser, but the piece it makes is the server's to decide:
//  - start: the server notes what is being forged and with what (the smith's own level and Strength,
//    the hammer in their bag, the metal) and gives the forging a secret seed of its own;
//  - finish: the game sends every step of the work, the server replays it with that seed and the same
//    rules, and signs the print that comes out. The game puts that print on the piece; a save that
//    brings a print without the server's signature loses it (see cleanPrint, used by characters.js).
// So the hammer, the smith and the metal are what the server knows, and no one can type in a perfect
// sword: only blows that make one do. Work that is left unfinished is simply lost, as the metal is.
const crypto = require('node:crypto');
const db = require('./db');
const characters = require('./characters');
const { ITEMS, forgeLevel, workshopLevel, forgeCost } = require('../public/js/data/items.mjs');
const { HAMMERS, PROFILES, bestHammer } = require('../public/js/data/forging.mjs');
const { forgeRun, printOf } = require('../public/js/data/forgeprint.mjs');
const { sign } = require('./forgesign');
const { artEye } = require('../public/js/data/smiths.mjs');

const MAX_STEPS = 4000;            // far more than any real forging takes
const MAX_AGE_MS = 3 * 3600 * 1000; // a forging left longer than this is cold and lost
const SLACK_MS = 15000;            // the game's clock may run a little ahead of the server's

async function start(acc, body) {
  const c = await characters.load(acc.id);
  if (!c) return { error: 'No character yet.' };
  if (c.cls !== 'blacksmith') return { error: 'Only a Blacksmith can forge.' };
  const it = ITEMS[body.item];
  const need = it ? Math.min(forgeLevel(body.item), workshopLevel(body.item)) : Infinity;
  if (!it || need === Infinity) return { error: 'That cannot be forged.' };
  if ((c.level || 1) < need) return { error: `You need level ${need} to forge that.` };
  const cost = forgeCost(it, typeof body.ore === 'string' ? body.ore : null);
  if (!cost) return { error: 'That metal will not do for this piece.' };
  const has = (id) => (c.inventory || []).some((e) => e.id === id);
  // the hammer they asked for if their bag holds it, else the best one it holds
  const hammer = HAMMERS[body.hammer] && (body.hammer === 'forge_hammer' || has(body.hammer)) ? body.hammer : bestHammer(has);
  const weapon = it.kind === 'weapon';
  const w = weapon && [-1, 0, 1].includes(body.w) ? body.w : 0;
  const p = weapon && Number.isInteger(body.p) && PROFILES[body.p] ? body.p : 0;
  const spec = { level: c.level || 1, need: Number.isInteger(body.need) && body.need >= need ? body.need : need, w, p, metal: cost.ore, hammer, str: c.stats?.str || 0, eye: artEye(c.forgeArts, it) };
  const seed = crypto.randomInt(1, 2 ** 31 - 1);
  const { rows: [row] } = await db.run('INSERT INTO forge_runs (account_id, item, spec, seed, at) VALUES (?, ?, ?, ?, ?) RETURNING id',
    acc.id, it.id, JSON.stringify(spec), seed, Date.now());
  // (older unfinished forgings of theirs are dropped: one anvil, one billet)
  await db.run('DELETE FROM forge_runs WHERE account_id = ? AND id <> ?', acc.id, row.id);
  return { ok: true, run: row.id, seed, spec };
}

async function finish(acc, body, now = Date.now()) {
  const row = await db.get('SELECT * FROM forge_runs WHERE id = ? AND account_id = ?', Number(body.run) || 0, acc.id);
  if (!row) return { error: 'That forging has gone cold.' };
  await db.run('DELETE FROM forge_runs WHERE id = ?', row.id);
  const steps = body.steps;
  if (!Array.isArray(steps) || !steps.length || steps.length > MAX_STEPS) return { error: 'That work could not be checked.' };
  if (now - Number(row.at) > MAX_AGE_MS) return { error: 'That forging has gone cold.' };
  const it = ITEMS[row.item], spec = JSON.parse(row.spec);
  const run = forgeRun(it, spec, Number(row.seed));
  for (const s of steps) if (run.act(s) === null) return { error: 'That work could not be checked.' };
  // the work can't have taken longer than the time since it began
  if (run.total > now - Number(row.at) + SLACK_MS) return { error: 'That work could not be checked.' };
  const fp = printOf(run, Number(row.id) % 2 ** 31);
  if (!fp) return { error: 'The piece was not finished.' };
  return { ok: true, fp, fs: sign(it.id, fp) };
}

async function act(acc, body = {}) {
  if (body.act === 'start') return start(acc, body);
  if (body.act === 'finish') return finish(acc, body);
  return { error: 'Unknown forging step.' };
}

module.exports = { act };
