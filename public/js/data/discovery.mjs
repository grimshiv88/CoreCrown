// Discovery: the map starts out nearly empty and fills in as you explore. Shared by the game and the
// server, so both agree on what a character knows and what a find is worth.
//   - Each race knows its own homeland from the start. Another continent goes on your map the first
//     time you reach it. The great continents were named long ago by the races that live there.
//   - The uncharted lands (WILD_LANDS in world-layout.mjs, and most of the sea's islands in
//     isles.mjs) are on no map at all. Whoever finds one
//     chooses: claim it (an island becomes a nation of your own, where land is free for you alone; a
//     mini-continent is too big for one owner, so its founder is granted land for a nation there),
//     sell the chart to the Guild for coins (it goes on everyone's map), or keep it secret (it
//     stays on your map only). Whoever charts it first names it. A few of the sea's islands (`known`)
//     were charted long ago: they are on every map from the start, and land on them is bought as anywhere.
//   - An admin with the See hidden places power sees everything on the map.
//   - A town, village or city is a nameless dot on your map until you have been there (your own
//     home town and Central City are known from the start).
//   - Caves, Dungeons, Monster Towers, Monster Camps and the Merfolk's underwater cities
//     (seacities.mjs) are never on the map until you find them
//     yourself and have the Guild's Cartographer draw them in.
//   - Dens (the small caves, and the monster villages) are small and hidden: once you know the land,
//     the map shows only a ring with a den somewhere inside it. Beat the den and it is marked.
import { LEGENDS } from './smiths.mjs';
import { PLACES, WILD_LANDS, UNCHARTED, wildLand, regionName, sample, METRES_PER_PX, CITY_R } from './world-layout.mjs';
import { allCaves } from './depths.mjs';
import { allSites } from './sites.mjs';
import { allSeaCities } from './seacities.mjs';
import { cleanText } from './social.mjs';
import { RACES } from './game-data.mjs';

export const SIGHT = 600;        // you have found an uncharted land once you are this close to its shore (metres)
export const SITE_NEAR = 70;     // and a cave, tower or camp once you are this close to it
export const TOWN_NEAR = 220;    // a town or village once you are this close to its middle (a city: this far outside its wall)
export const townNear = (p) => (p.city ? CITY_R + TOWN_NEAR : TOWN_NEAR);
export const DEN_RADIUS = 50;    // the ring a hidden den lies somewhere inside (metres)
export const GRANT_PLOTS = 100;  // free plots for the founder of a mini-continent: enough to found a nation
export const ISLE_NAME = 24;     // the longest name a land can be given
// One royal family, one nation: every island an Emperor claims joins the nation they already rule
// (an island's owner is its Emperor, and all their lands are one nation by that name).

export const landWord = (w) => (w.kind === 'continent' ? 'mini-continent' : 'island');
// how much ground it has, in square kilometres
export const landArea = (w) => Math.round(Math.PI * (w.r * w.stretch[0] * METRES_PER_PX / 1000) * (w.r * w.stretch[1] * METRES_PER_PX / 1000));
// What a land holds besides its ground, by the land it is like: [what the Guild says of it, how much more its chart is worth]
const RICHES = {
  volcanic: ['ore and gems in its rock', 1.35], highland: ['ore in its crags', 1.25], badlands: ['ore in its crags', 1.2], icefield: ['ore under the ice', 1.15],
  jungle: ['timber and wild fruit', 1.2], forest: ['good timber', 1.15], darkwood: ['dark timber', 1.1], plains: ['good farmland', 1.15],
  oasis: ['fresh water and a lagoon', 1.1], fae: ['glowing herbs', 1.25], desert: ['sand and little else', 0.9], swamp: ['reeds and marsh herbs', 0.95],
};
export const landRiches = (w) => RICHES[w.biome]?.[0] || '';
// What the Guild pays for the chart of an uncharted land: by its size (a price for each square
// kilometre on top of a starting sum) and by what it holds
export function chartReward(w) {
  const km2 = landArea(w), rich = RICHES[w.biome]?.[1] || 1;
  const base = w.kind === 'continent' ? 4000 + km2 * 6 : 250 + km2 * 55;
  return Math.round(base * rich / 50) * 50;
}
// Before a land can be charted, its finder must set foot on it and stay alive there this long
// (seconds): longer for a bigger land. Dying before then means starting over.
export const surveyTime = (w) => (w.kind === 'continent' ? 900 : Math.min(600, 120 + landArea(w) * 10));
// how far a character got (seconds), and whether they may chart it yet
export const surveyed = (found, w) => Math.min(Number(found?.isles?.[w.id]) || 0, surveyTime(w));
export const mayChart = (found, w) => surveyed(found, w) >= surveyTime(w);
// how far across it is, in kilometres (for the chart)
export const landSize = (w) => Math.round(w.r * 2 * METRES_PER_PX * Math.max(...w.stretch) / 100) / 10;

// ---------- what one character knows ----------
// found: { lands: [region id], isles: { id: seconds stayed alive on it }, names: { isle id: the name you gave it
// (yours alone until you chart it) }, towns: { place id: 1 }, sites: { id: 1 found | 2 drawn on the map by the Guild } }
const SITE_IDS = () => (siteIds ||= new Set([...allCaves().map((c) => c.id), ...allSites().map((s) => s.id), ...allSeaCities().map((s) => s.id), ...LEGENDS.map((l) => `legend_${l.id}`)]));
let siteIds = null;
const LAND_IDS = new Set(PLACES.map((p) => p.region));
const TOWN_IDS = new Set(PLACES.map((p) => p.id));
export function cleanFound(f) {
  const out = { lands: [], isles: {}, names: {}, towns: {}, sites: {} };
  for (const id of Array.isArray(f?.lands) ? f.lands : []) if (LAND_IDS.has(id) && !out.lands.includes(id)) out.lands.push(id);
  // (an island's value is how many seconds its finder has stayed alive on it: see surveyTime)
  for (const [id, v] of Object.entries(f?.isles && typeof f.isles === 'object' ? f.isles : {})) { const w = wildLand(id); if (w) out.isles[id] = Math.max(1, Math.min(surveyTime(w), Math.round(Number(v)) || 1)); }
  for (const [id, v] of Object.entries(f?.names && typeof f.names === 'object' ? f.names : {})) { const n = out.isles[id] && checkLandName(v).name; if (n) out.names[id] = n; }
  for (const id of Object.keys(f?.towns && typeof f.towns === 'object' ? f.towns : {})) if (TOWN_IDS.has(id)) out.towns[id] = 1;
  const ids = SITE_IDS();
  for (const [id, v] of Object.entries(f?.sites && typeof f.sites === 'object' ? f.sites : {})) if (ids.has(id)) out.sites[id] = v === 2 ? 2 : 1;
  return out;
}
// A character's knowledge to begin with: their race's homeland, the land they stand on, and the
// caves they have already beaten (drawn in, as they were on the old map)
export function startFound(c) {
  const f = cleanFound(c.found);
  const home = PLACES.find((p) => p.home && p.home === RACES?.[c.race]?.home)?.region || 'heart';
  if (!f.lands.includes(home)) f.lands.push(home);
  // the towns everyone knows: Central City and the home town of their own race
  for (const p of PLACES) if (p.spawn || (p.home && p.home === RACES?.[c.race]?.home)) f.towns[p.id] = 1;
  if (!c.found) {
    const here = Number.isFinite(c.location?.x) ? sample(c.location.x, c.location.z, {}) : null;
    if (here?.region && LAND_IDS.has(here.region) && !f.lands.includes(here.region)) f.lands.push(here.region);
    for (const id of Object.keys(c.caves || {})) if (SITE_IDS().has(id)) f.sites[id] = 2;
  }
  return f;
}

// ---------- the charts everyone shares ----------
// charts: { isle id: { name, by (who charted it), owner (the island's Emperor, if it was claimed),
// founder + grant (a mini-continent's founder and the free plots they have left), whole (the first
// mini-continent its founder founded: all of it is free for them), at } }
export function cleanCharts(charts) {
  const out = {};
  for (const [id, c] of Object.entries(charts && typeof charts === 'object' ? charts : {})) {
    if (!wildLand(id) || !c || typeof c.name !== 'string') continue;
    out[id] = { name: c.name.slice(0, ISLE_NAME), by: String(c.by || ''), owner: c.owner ? String(c.owner) : null, founder: c.founder ? String(c.founder) : null, grant: Math.max(0, Math.floor(c.grant) || 0), ...(c.whole && { whole: true }), at: Number(c.at) || 0 };
  }
  return out;
}
// Does this character's map show this land? (`isle`: an uncharted land's id, else `region`)
export const knowsLand = (found, charts, region, isle = null) => (isle ? !!(found?.isles?.[isle] || charts?.[isle] || wildLand(isle)?.known) : region === UNCHARTED ? false : !region || !!found?.lands?.includes(region));
// Is this town's name on this character's map? (they have been there)
export const knowsTown = (found, id) => !!found?.towns?.[id];
// the name to show for an uncharted land
export const isleName = (charts, id) => charts?.[id]?.name || wildLand(id)?.name || (wildLand(id)?.kind === 'continent' ? 'Uncharted land' : 'Uncharted island');
// the name of the land at a spot: the continent, or what an uncharted land was named
export const landNameAt = (s, charts) => (s.isle ? isleName(charts, s.isle) : regionName(s.region));

export function checkLandName(name) {
  name = String(name || '').trim().replace(/\s+/g, ' ');
  if (name.length < 3 || name.length > ISLE_NAME) return { error: `A name is 3 to ${ISLE_NAME} letters long.` };
  if (!/^[\p{L}][\p{L} '-]*$/u.test(name)) return { error: 'A name is made of letters, spaces, hyphens and apostrophes.' };
  if (cleanText(name) !== name) return { error: 'Choose a cleaner name.' };
  return { name };
}

// Chart a land you found. how: 'claim' (make it yours) or 'sell' (to the Guild, for everyone's map).
// Changes `charts` and returns { ok, reward (coins the Guild pays), chart }, or { error }.
// `c` is the character (name, found). Keeping it secret needs no chart at all.
export function chartLand(charts, c, { isle, how, name }, now = Date.now()) {
  const w = wildLand(isle);
  if (!w) return { error: 'There is no such land.' };
  if (how === 'rename') { const r = renameLand(charts, c?.name, isle, name); return r.error ? r : { ok: true, reward: 0, chart: r.chart }; }
  if (w.known) return { error: `${w.name} is on every map already.` };
  if (!c?.found?.isles?.[isle]) return { error: 'You have not found that land yet.' };
  if (!mayChart(c.found, w)) return { error: `Set foot on it and stay alive there for ${Math.ceil(surveyTime(w) / 60)} minutes before you chart it.` };
  if (charts[isle]) return { error: mayRename(charts[isle], c.name) ? `You charted it already, as ${charts[isle].name}. Rename it from your map if you like.` : `${charts[isle].name} is on the map already: ${charts[isle].by} charted it first.` };
  if (how !== 'claim' && how !== 'sell') return { error: 'Choose what to do with it.' };
  const n = checkLandName(name);
  if (n.error) return n;
  if (Object.values(charts).some((q) => q.name.toLowerCase() === n.name.toLowerCase())) return { error: 'Another land has that name already.' };
  const chart = { name: n.name, by: c.name, owner: null, founder: null, grant: 0, at: now };
  if (how === 'claim') {
    if (w.kind === 'island') {
      chart.owner = c.name;
    } else { chart.whole = !wholeLand(charts, c.name); chart.founder = c.name; chart.grant = GRANT_PLOTS; }
  }
  charts[isle] = chart;
  return { ok: true, reward: how === 'sell' ? chartReward(w) : 0, chart };
}

// The islands `me` claimed, as [{ id, name }]: each has its own name, and all of them are one nation
export const islesOf = (charts, me) => Object.entries(charts || {}).filter(([id, c]) => c.owner && c.owner.toLowerCase() === String(me).toLowerCase() && wildLand(id)?.kind === 'island').map(([id, c]) => ({ id, name: c.name }));

// Who may rename a charted land: whoever owns it (an island's Emperor, a mini-continent's founder),
// or whoever charted it if it was sold to the Guild
export const mayRename = (chart, me) => !!chart && !!me && String(chart.owner || chart.founder || chart.by).toLowerCase() === String(me).toLowerCase();
// Rename a charted land. Changes `charts`; returns { ok, chart } or { error }.
export function renameLand(charts, me, isle, name) {
  const chart = charts[isle];
  if (!chart) return { error: 'That land is on no map yet.' };
  if (!mayRename(chart, me)) return { error: `Only ${chart.owner || chart.founder || chart.by} can rename ${chart.name}.` };
  const n = checkLandName(name);
  if (n.error) return n;
  if (n.name === chart.name) return { error: `It is already called ${chart.name}.` };
  if (Object.entries(charts).some(([id, q]) => id !== isle && q.name.toLowerCase() === n.name.toLowerCase())) return { error: 'Another land has that name already.' };
  chart.name = n.name;
  return { ok: true, chart };
}

// ---------- land on the uncharted lands ----------
// Why a plot on an uncharted land can't be taken by `me`, or null if it can
export function isleLandWhyNot(isle, charts, me) {
  const w = wildLand(isle), chart = charts?.[isle];
  if (!w) return 'This land can\'t be bought.';
  if (w.known) return null; // (charted long ago: bought like land anywhere)
  if (!chart) return w.kind === 'island' ? 'This island belongs to no one yet. Whoever finds it can claim it as their own nation.' : 'This land is on no map yet. It must be charted before land here can be sold.';
  if (w.kind === 'island') return chart.owner === me ? null : chart.owner ? `${chart.name} is the nation of ${chart.owner}. Only its Emperor takes land here.` : `${chart.name} was given to the Guild's map and belongs to everyone.`;
  return null;
}
// The first mini-continent `founder` founded (Mohammed, 2026-12-03): all of its land is free for
// them; any other one they found gives them GRANT_PLOTS plots of their choice, the rest is for other
// players. It is the one marked `whole`, or (for land founded before the mark) their earliest founded.
export function wholeLand(charts, founder) {
  const founded = Object.entries(charts || {}).filter(([id, c]) => founder && c.founder === founder && wildLand(id)?.kind === 'continent');
  return (founded.find(([, c]) => c.whole) || founded.sort((a, b) => a[1].at - b[1].at)[0])?.[0] || null;
}
// How many of `n` plots on this land are free for `me`: all of them for an island's Emperor and on
// the first mini-continent `me` founded; on any other one they founded, a grant of GRANT_PLOTS plots
// they choose (the rest of that land is for other players).
export function freePlots(isle, charts, me, n) {
  const w = wildLand(isle), chart = charts?.[isle];
  if (!w || !chart) return 0;
  if (w.kind === 'island') return chart.owner === me ? n : 0;
  if (chart.founder !== me) return 0;
  return wholeLand(charts, me) === isle ? n : Math.min(n, chart.grant);
}

// ---------- the hidden places ----------
// a den: a small cave, easy to miss
export const isDen = (cave) => !cave.dungeon && cave.size === 'small';
// The ring a den hides in: its middle is pushed off the den by a fixed amount (worked out from the
// den's own place, so it never moves), and the den lies somewhere inside
export function denRing(x, z) {
  const a = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453, b = Math.sin(x * 39.346 + z * 11.135) * 24634.6345;
  const ang = (a - Math.floor(a)) * Math.PI * 2, d = (b - Math.floor(b)) * DEN_RADIUS * 0.8;
  return { x: x + Math.cos(ang) * d, z: z + Math.sin(ang) * d, r: DEN_RADIUS };
}
export { WILD_LANDS, wildLand };
