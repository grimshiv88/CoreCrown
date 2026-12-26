// Secret techniques on the website. Their real names and how they are found live only on the server
// (server/data/secrettech.js: SECRET_TECH = { id: { name, teaser, how } }); the game's public data
// (public/js/data/corepowers.mjs, CORE_TECHNIQUES) holds only a placeholder for each:
// { id, power, level: [min, max], secret: true, teaser }. A signed-in player within reach of one
// (rules in public/js/data/codexview.mjs) is told its name and teaser line, never how it is found.
const characters = require('./characters');
const { IN_RANGE } = require('../public/js/data/codexview.mjs');

const optional = (path, name) => { try { return require(path)[name] || null; } catch { return null; } };

async function forViewer(acc) {
  const rows = optional('../public/js/data/corepowers.mjs', 'CORE_TECHNIQUES') || [];
  const names = optional('./data/secrettech.js', 'SECRET_TECH') || {};
  const c = await characters.load(acc.id);
  const level = c?.level || 1;
  const shown = rows.filter((r) => r && r.secret && names[r.id]).filter((r) => {
    const need = Array.isArray(r.level) ? r.level[0] : Number(r.level) || 0;
    return level >= need - IN_RANGE;
  });
  return { ok: true, secrets: shown.map((r) => ({ id: r.id, power: r.power, name: names[r.id].name, teaser: names[r.id].teaser || r.teaser || '' })) };
}

module.exports = { forViewer };
