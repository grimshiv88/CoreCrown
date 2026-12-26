// Core Powers on the server (see public/js/data/corepowers.mjs): the Core Awakening's free random
// roll at level 10, done here and only once, and the secret techniques, opened here when their
// holder has earned them (server/data/secrettech.js). The game asks this after it loads and now
// and then while it plays.
const db = require('./db');
const characters = require('./characters');
const artifacts = require('./artifacts');
const CP = require('../public/js/data/corepowers.mjs');
const { SECRET_TECH } = require('./data/secrettech');
const BC = require('../public/js/data/boughtcore.mjs');

// how many hold each power now (for powers with a world limit)
async function holders() {
  if (!Object.keys(CP.CORE_POWER_CAP).length) return {};
  const rows = await db.all("SELECT (data::jsonb #>> '{corePower,id}') AS id, COUNT(*)::int AS n FROM characters GROUP BY 1");
  return Object.fromEntries(rows.filter((r) => r.id).map((r) => [r.id, r.n]));
}

// whether a secret is earned: the power's level, uses of a move, an Artifact borne
function earned(cp, need, borne) {
  if (!need) return false;
  if (need.level && CP.powerLevel(cp.xp) < need.level) return false;
  if (need.uses && (cp.used?.[need.uses.move] || 0) < need.uses.n) return false;
  if (need.artifact && !borne.includes(need.artifact)) return false;
  return true;
}
// what the holder's game may know of a secret they have opened
const told = (id) => { const s = SECRET_TECH[id]; return { id, name: s.name, teaser: s.teaser, ...(s.move && { move: s.move, mod: s.mod }) }; };

// The Awakening (if due) and any secret now earned. Returns { corePower, secrets, awakened }.
async function check(accountId, now = Date.now()) {
  const c = await characters.load(accountId);
  if (!c) return { error: 'No character yet.' };
  let changed = false, awakened = false;
  if (CP.awakeningDue(c)) {
    c.corePower = { id: CP.rollPower(Math.random, await holders()), xp: 0, used: {}, tech: [], at: now };
    changed = awakened = true;
  }
  const cp = CP.corePowerOf(c);
  if (cp) {
    const borne = await artifacts.heldBy(accountId);
    cp.tech = Array.isArray(cp.tech) ? cp.tech : [];
    for (const t of CP.CORE_TECHNIQUES) {
      if (!t.secret || t.power !== cp.id || cp.tech.includes(t.id)) continue;
      if (earned(cp, SECRET_TECH[t.id]?.need, borne)) { cp.tech.push(t.id); changed = true; }
    }
  }
  if (changed) await characters.store(accountId, c);
  const secrets = cp ? cp.tech.filter((id) => CP.techniqueById(id)?.secret && SECRET_TECH[id]).map(told) : [];
  return { ok: true, corePower: cp || null, secrets, awakened };
}

// For the website: a secret's name and teaser to someone who may see it (in its level range, or
// holding it), else only "???"
async function secretView(accountId, id) {
  const t = CP.techniqueById(id), s = SECRET_TECH[id];
  if (!t?.secret || !s) return { error: 'Unknown.' };
  const c = accountId ? await characters.load(accountId) : null;
  const cp = c && CP.corePowerOf(c);
  const holds = !!cp?.tech?.includes(id);
  const near = !!cp && cp.id === t.power && CP.powerLevel(cp.xp) >= t.level[0] - 20;
  return holds ? { id, name: s.name, teaser: s.teaser, how: s.how } : near ? { id, name: s.name, teaser: s.teaser } : { id, name: '???', teaser: t.teaser };
}

// The Core Surgeon fits a bought element core (data/boughtcore.mjs): checked and paid for here only.
// `body`: { el }. Returns what changed: { ok, boughtCore, coins, inventory }.
async function buyCore(accountId, body) {
  const c = await characters.load(accountId);
  if (!c) return { error: 'No character yet.' };
  const el = String(body?.el || '');
  const why = BC.buyBlocked(c, el);
  if (why) return { error: why };
  const had = BC.boughtOf(c)?.el || null;
  BC.fitCore(c, el);
  await characters.store(accountId, c);
  return { ok: true, boughtCore: c.boughtCore, replaced: had, coins: c.coins, inventory: c.inventory };
}

module.exports = { check, secretView, buyCore };
