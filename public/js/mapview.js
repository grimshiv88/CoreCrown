// The world map window (M) and the minimap in the corner. Both follow you as you move.
// Zoom in far enough and the map shows the real ground at its true size.
import { allSeaCities } from './data/seacities.mjs';
import { drawWorldMap, warmWorldMap, worldMapVersion, LAND_NAMES, sectionNames } from './world/mapdraw.js';
import { createTerrainPainter } from './world/terrainmap.js';
import { toMap, toWorld, METRES_PER_PX, placesWithPositions, PLOT, sample } from './data/world-layout.mjs';
import { knowsLand, knowsTown, isDen, denRing, chartReward, landWord, landSize, landArea, landRiches, surveyed, surveyTime, mayChart, mayRename, WILD_LANDS, ISLE_NAME, GRANT_PLOTS } from './data/discovery.mjs';
import { allPortals, portalsFrom, portalLevel } from './data/portals.mjs';
import { allCastles } from './data/kings.mjs';
import { allWonders } from './data/wonders.mjs';
import { ascentPlace, ASCENT_NAME } from './data/ascent.mjs';
import { allLairs, BEASTS } from './data/beasts.mjs';
import { allCaves, caveLevel, bossLevel } from './data/depths.mjs';
import { allSites, campAway, siteLevels } from './data/sites.mjs';
import { RANK, riftName, timeLeft, MARCH_MS } from './data/rifts.mjs';
import { now as clockNow } from './data/clock.mjs';
import { allFarms, standOf, butcherOf } from './data/farms.mjs';
import { HARBOURS } from './data/boats.mjs';
import { CITY_R } from './data/world-layout.mjs';
import { drawCityPlan, myHomeSpots, homeMark, familyHomeSpot, familyMark } from './world/cityplan.js';
import { MAX_MAP_MARKS, MARK_NAME, MARK_COLOURS } from './data/social.mjs';
import { myBuildings } from './data/building.mjs';
import { where, xz, readXZ } from './coords.js';

import { esc } from './esc.mjs';

const W = 1600, H = 1000;          // the map canvas, in map pixels at zoom 1
const MAX_ZOOM = 2560;             // at the closest, the window is about 250 m across
// which names the map writes at which zoom (see drawNames): the great cities from ZOOM_CITIES, every
// city and home town from ZOOM_ALL_CITIES, the towns and villages from ZOOM_TOWNS
const ZOOM_CITIES = 1.6, ISLE_NAMES = 2.4, ZOOM_ALL_CITIES = 3.5, ZOOM_TOWNS = 7, ZOOM_LANDS_END = 6, ZOOM_PARTS_END = 12;
const ZOOM_SMALL = 60;             // a portal's or a Farm Stand's own name: only this close, clear of its town's name
const DETAIL_FROM = 4;             // real ground starts showing from this zoom
const VIEW_KEY = 'ar-mapview';

// The map opens where you left it, even after a reload
let view = (() => {
  try { const v = JSON.parse(localStorage.getItem(VIEW_KEY)); if (v && v.zoom) return v; } catch {}
  return { zoom: 1, cx: 800, cy: 500, follow: false };
})();
// friends are shown on the map unless you turn them off (the ON/OFF button on the map)
export const mapShowsFriends = () => view.friends !== false;
// your buildings (what you built on your land, and the houses you bought) too, unless you hide them
export const mapShowsBuildings = () => view.buildings !== false;
// what you built, worked out again only when your list of plots changes (not every time the map is drawn)
let builtFor = null, builtList = [];
export const builtOn = (plots) => { if (plots !== builtFor) { builtFor = plots; builtList = myBuildings(plots || []); } return builtList; };
// a building of yours: a gold house, or a gold tower with battlements for a castle, fort or wall
function builtMark(ctx, x, y, s, fort) {
  if (!fort) { homeMark(ctx, x, y, s); return; }
  const w = s * 0.8, n = s * 0.35;
  ctx.fillStyle = '#e8b228'; ctx.strokeStyle = '#3a2a08'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - w, y + s * 0.8); ctx.lineTo(x - w, y - s);
  ctx.lineTo(x - w + n, y - s); ctx.lineTo(x - w + n, y - s * 0.6); ctx.lineTo(x - n / 2, y - s * 0.6); ctx.lineTo(x - n / 2, y - s);
  ctx.lineTo(x + n / 2, y - s); ctx.lineTo(x + n / 2, y - s * 0.6); ctx.lineTo(x + w - n, y - s * 0.6); ctx.lineTo(x + w - n, y - s);
  ctx.lineTo(x + w, y - s); ctx.lineTo(x + w, y + s * 0.8);
  ctx.closePath(); ctx.fill(); ctx.stroke();
}
const saveView = () => { try { localStorage.setItem(VIEW_KEY, JSON.stringify(view)); } catch {} };

// your position: a small arrow, the same size at every zoom, with a ring so it's easy to find
// the mark for a farm's Salvager (on the world map, the minimap and the tutorial's city map)
export function butcherMark(ctx, x, y, r) {
  ctx.save();
  ctx.fillStyle = '#2a6a7a'; ctx.strokeStyle = '#fff4d8'; ctx.lineWidth = Math.max(1.5, r / 4);
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.font = `${Math.round(r * 1.3)}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff'; ctx.fillText('🔋', x, y + r / 9);
  ctx.restore();
}
// a survey timer for a land you found (see surveyTime in data/discovery.mjs), e.g. "⏳ 1:40 left of 5:00"
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const surveyLabel = (found, w) => (mayChart(found, w) ? '✓ Ready to chart' : `⏳ ${clock(surveyTime(w) - surveyed(found, w))} left of ${clock(surveyTime(w))}`);
function drawMe(ctx, x, y, heading, size, t) {
  const ring = (t / 1400) % 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = `rgba(255, 90, 70, ${0.7 * (1 - ring)})`; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, size * (0.9 + ring * 1.6), 0, Math.PI * 2); ctx.stroke();
  ctx.rotate(Math.PI - (heading || 0));
  ctx.fillStyle = '#e0301f'; ctx.strokeStyle = '#fff4d8'; ctx.lineWidth = Math.max(1.2, size * 0.16);
  ctx.beginPath(); ctx.moveTo(0, -size * 0.75); ctx.lineTo(size * 0.48, size * 0.55); ctx.lineTo(0, size * 0.28); ctx.lineTo(-size * 0.48, size * 0.55); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

// How dangerous a place of level `lv` is for you at level `me`: green once you are above it, yellow
// when you are close (within 5 levels, or a sixth of its level when that is more), red until then
const dangerColour = (lv, me = 1) => (me > lv ? '#6fd060' : lv - me <= Math.max(5, lv / 6) ? '#e8d048' : '#e8402a');
// The marks for caves, dungeons, Monster Towers and Monster Camps, edged in their danger's colour
function siteMark(ctx, x, y, kind, lv, me, k = 1) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(k, k);
  ctx.lineWidth = 2; ctx.strokeStyle = dangerColour(lv, me); ctx.lineJoin = 'round';
  if (kind === 'cave') { // a rocky mound with a dark way in
    ctx.fillStyle = '#6a5340';
    ctx.beginPath(); ctx.moveTo(-8, 5); ctx.quadraticCurveTo(-7, -7, 0, -7); ctx.quadraticCurveTo(7, -7, 8, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#100a06'; ctx.beginPath(); ctx.moveTo(-3, 5); ctx.lineTo(-3, 0); ctx.arc(0, 0, 3, Math.PI, 0); ctx.lineTo(3, 5); ctx.closePath(); ctx.fill();
  } else if (kind === 'dungeon') { // a stone gate: two pillars, a lintel and the dark way down
    ctx.fillStyle = '#8a8478';
    ctx.fillRect(-9, -9, 18, 4); ctx.strokeRect(-9, -9, 18, 4);
    ctx.fillRect(-8, -5, 4, 11); ctx.strokeRect(-8, -5, 4, 11);
    ctx.fillRect(4, -5, 4, 11); ctx.strokeRect(4, -5, 4, 11);
    ctx.fillStyle = '#120808'; ctx.fillRect(-4, -5, 8, 11);
    ctx.fillStyle = '#ff7a2a'; ctx.beginPath(); ctx.arc(0, -1, 1.6, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'tower') { // a tall tower with battlements and glowing windows
    ctx.fillStyle = '#4a4440';
    ctx.beginPath(); ctx.moveTo(-5, 9); ctx.lineTo(-5, -8); ctx.lineTo(-3.5, -8); ctx.lineTo(-3.5, -11); ctx.lineTo(-1, -11); ctx.lineTo(-1, -8); ctx.lineTo(1, -8); ctx.lineTo(1, -11);
    ctx.lineTo(3.5, -11); ctx.lineTo(3.5, -8); ctx.lineTo(5, -8); ctx.lineTo(5, 9); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffb050'; ctx.fillRect(-1, -4, 2, 3); ctx.fillRect(-1, 2, 2, 3);
  } else { // a camp: a hide tent and its fire
    ctx.fillStyle = '#8a6a44';
    ctx.beginPath(); ctx.moveTo(-8, 6); ctx.lineTo(-2, -7); ctx.lineTo(4, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff8a2a'; ctx.beginPath(); ctx.moveTo(5, 6); ctx.quadraticCurveTo(4, 1, 7, -2); ctx.quadraticCurveTo(10, 2, 9, 6); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
// every cave (and dungeon), tower and camp, for the maps (camps move: see moveCamp)
let caveMarks = null, markList = null, markAt = 0;
function siteMarks() {
  if (markList && Date.now() - markAt < 2000) return markList;
  caveMarks ||= allCaves().map((c) => ({ id: c.id, x: c.place.x, z: c.place.z, kind: c.dungeon ? 'dungeon' : 'cave', name: c.name, lv: caveLevel(c), top: bossLevel(c), den: isDen(c) }));
  markAt = Date.now();
  return (markList = [...caveMarks, ...allSites().filter((s) => !campAway(s)).map((s) => ({ id: s.id, x: s.x, z: s.z, kind: s.kind, name: s.name, lv: s.level, top: siteLevels(s)[1], floors: s.floors }))]);
}

// ---------- what your map shows (data/discovery.mjs) ----------
// `know` is { found(), charts(), beaten(cave id), dens() (the monster villages), all (an admin with
// See hidden places on sees everything, the dens and the villages marked where they truly are) }; without one, everything is shown.
const landCache = new WeakMap(); // a thing on the map -> the land it stands on
const tmpS = {};
function landOf(o) {
  let v = landCache.get(o);
  if (!v) { const q = sample(o.x, o.z, tmpS); landCache.set(o, (v = { region: q.region, isle: q.isle })); }
  return v;
}
const seesAll = (know) => !know || know.all;
// a monster village's level, for the colour of its mark (its strongest)
const villageLevel = (v) => Math.max(...v.folk.map((f) => f[1]));
// is the land under this thing on your map?
// has this player been to this town? (its name and its streets are on their map)
const named = (know, pl) => seesAll(know) || knowsTown(know.found(), pl.id);
const sees = (know, o) => { if (seesAll(know)) return true; const l = landOf(o); return knowsLand(know.found(), know.charts(), l.region, l.isle); };
// the lands to paint: { lands, isles: [{ id, name }] }, or null for all of them
function knownLands(know) {
  if (seesAll(know)) return null;
  const found = know.found(), charts = know.charts();
  return { lands: found.lands, isles: WILD_LANDS.filter((w) => w.known || found.isles[w.id] || charts[w.id]).map((w) => ({ id: w.id, name: charts[w.id]?.name || found.names?.[w.id] || w.name || '' })) };
}
// paint the map this player knows ahead of time (while the game is idle), so it opens at once
export const warmMap = (know) => warmWorldMap(knownLands(know), false); // (bare: the names are written on top, by zoom)
// How a cave, tower or camp shows: 'mark' (drawn in), 'ring' (a den hides somewhere in a ring), or null.
// A den is marked once beaten; anything else once you found it and the Guild's Cartographer drew it.
function siteShows(know, m) {
  if (seesAll(know)) return 'mark';
  if (m.den) return know.beaten(m.id) ? 'mark' : sees(know, m) ? 'ring' : null;
  return know.found().sites[m.id] === 2 ? 'mark' : null;
}
// a den's ring: dashed, with a question mark (`r` is the ring's size in canvas pixels)
function denMark(ctx, x, y, r) {
  ctx.save();
  ctx.setLineDash([4, 3]); ctx.lineWidth = 1.6; ctx.strokeStyle = '#ffcf8a'; ctx.fillStyle = 'rgba(60, 30, 10, 0.35)';
  ctx.beginPath(); ctx.arc(x, y, Math.max(7, r), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = '700 11px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffcf8a';
  ctx.fillText('?', x, y + 0.5);
  ctx.restore();
}
// a Gate (data/rifts.mjs): a swirl of its rank's colour with the rank written in it
function riftMark(ctx, x, y, g, k = 1, label = false) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(k, k);
  ctx.fillStyle = '#140a20'; ctx.strokeStyle = RANK[g.rank].colour; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(0, 0, 8, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = RANK[g.rank].colour; ctx.font = `700 ${g.rank.length > 2 ? 7 : 9}px Cinzel, Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(g.rank, 0, 1);
  ctx.restore();
  if (!label) return;
  const text = `${riftName(g)}${g.owner ? ` · ${g.owner}'s` : ''} · breaks in ${timeLeft(g.breaks - clockNow())}`;
  ctx.save(); ctx.font = '600 13px Cinzel, Georgia, serif'; ctx.textAlign = 'center';
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)'; ctx.strokeText(text, x, y - 16 * k);
  ctx.fillStyle = '#f5ebd0'; ctx.fillText(text, x, y - 16 * k);
  ctx.restore();
}
// a dungeon break's monsters on the march to their town (world/breakmarch.js): a red ring with
// crossed blades, and how long until they arrive
function marchMark(ctx, x, y, g, k = 1, label = false) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(k, k);
  ctx.fillStyle = '#3a0808'; ctx.strokeStyle = '#ff4a3a'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.font = '11px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffd0c8';
  ctx.fillText('⚔', 0, 1);
  ctx.restore();
  if (!label) return;
  const text = `Monsters marching on ${g.townName} · there in ${timeLeft(g.breaks + MARCH_MS - clockNow())}`;
  ctx.save(); ctx.font = '600 13px Cinzel, Georgia, serif'; ctx.textAlign = 'center';
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)'; ctx.strokeText(text, x, y - 16 * k);
  ctx.fillStyle = '#ffb8a8'; ctx.fillText(text, x, y - 16 * k);
  ctx.restore();
}

// Where a quest sends you: a gold disc with "!" and a ring that pulses out from it, with the
// place's name (the same gold as its pillar of light and its dot on the compass bar)
export const QUEST_GOLD = '#ffb627';
function questMark(ctx, x, y, label, size = 1, t = 0) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(size, size);
  const f = (t / 1400) % 1;
  ctx.strokeStyle = `rgba(255, 182, 39, ${0.9 * (1 - f)})`; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(0, 0, 10 + f * 12, 0, Math.PI * 2); ctx.stroke();
  ctx.shadowColor = QUEST_GOLD; ctx.shadowBlur = 10;
  ctx.fillStyle = QUEST_GOLD; ctx.strokeStyle = '#2a1600'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#2a1600'; ctx.font = '900 14px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('!', 0, 1);
  if (label) {
    ctx.font = 'bold 15px Cinzel, Georgia, serif'; ctx.textBaseline = 'alphabetic';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)'; ctx.strokeText(label, 0, -15);
    ctx.fillStyle = '#ffd98a'; ctx.fillText(label, 0, -15);
  }
  ctx.restore();
}

// one of your own marks: a pin in its colour, with its name
function drawPin(ctx, x, y, colour, label, size = 1, picked = false) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(size, size);
  if (picked) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -13, 13, 0, Math.PI * 2); ctx.stroke(); }
  ctx.fillStyle = colour; ctx.strokeStyle = '#1a1208'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-3, -6, -8, -9, -8, -14); ctx.arc(0, -14, 8, Math.PI, 0); ctx.bezierCurveTo(8, -9, 3, -6, 0, 0); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#1a1208'; ctx.beginPath(); ctx.arc(0, -14, 2.8, 0, Math.PI * 2); ctx.fill();
  if (label) {
    ctx.font = '600 14px Cinzel, Georgia, serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)'; ctx.strokeText(label, 0, -27);
    ctx.fillStyle = colour; ctx.fillText(label, 0, -27);
  }
  ctx.restore();
}

// a friend in the game: a green dot with their username (a little house when they are indoors or underground)
function drawFriend(ctx, x, y, f, size = 1) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(size, size);
  ctx.shadowColor = '#3fff8a'; ctx.shadowBlur = 8;
  ctx.fillStyle = '#3fdc7a'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
  if (f.inside) { ctx.beginPath(); ctx.moveTo(-6, 5); ctx.lineTo(-6, -2); ctx.lineTo(0, -8); ctx.lineTo(6, -2); ctx.lineTo(6, 5); ctx.closePath(); }
  else { ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); }
  ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.font = '700 13px Georgia, serif'; ctx.textAlign = 'center';
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)'; ctx.strokeText(f.name, 0, -12);
  ctx.fillStyle = '#a8ffc8'; ctx.fillText(f.name, 0, -12);
  ctx.restore();
}

// A rounded distance (1, 2 or 5 × a power of ten) that fits in about `maxM` metres
function niceMetres(maxM) {
  const p = 10 ** Math.floor(Math.log10(maxM));
  return [5, 2, 1].map((k) => k * p).find((m) => m <= maxM) || p;
}
const distText = (m) => (m >= 1000 ? `${m / 1000} km` : `${m} m`);

// a harbour's mark: a blue disc with an anchor
function anchorMark(ctx, x, y, r) {
  const font = ctx.font;
  ctx.fillStyle = '#1f4f8a'; ctx.strokeStyle = '#fff4d8'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.font = `${Math.round(r * 1.4)}px serif`; ctx.fillStyle = '#fff'; ctx.fillText('⚓', x, y + r * 0.5);
  ctx.font = font;
}

// `getPlayer()` gives {x, z, heading}; `marks` are where your quests send you [{ x, z, name }] (quests.js questTargets);
// `mine` is your territory: { plots: [{ix, iz}], caves: [{x, z, name}], others: plots of other owners };
// `pick(x, z)`, when given (the land grid is open), is called when you tap a spot to buy land there;
// then `mine.sweep(list)` gets the plots in a box you hold and drag out, and `mine.picked()` your own
// plots chosen to clear or flatten;
// `travel`, when given ({ from, to, onPick }), turns the map into a portal's: tap a portal on this
// continent to choose it
// `warp(x, z)`, when given (an admin's Teleport power is on), is called when you tap any spot.
// `extra` (the plain world map only): `pins` = your own marks { list(), save(list) };
// `friends` = where your friends are { spots(), refresh() }; `level()` = your level (for the danger colours).
export function renderMap(el, getPlayer, marks = [], mine = { plots: [], caves: [] }, pick = null, travel = null, warp = null, extra = {}) {
  const pins = !pick && !travel ? extra.pins : null;
  const myLevel = () => extra.level?.() ?? travel?.level;
  const pals = !travel ? extra.friends : null;
  const party = pins ? extra.party || null : null; // (your party's lights, and sharing yours)
  const know = extra.know || null;
  const built = travel ? [] : builtOn(mine.plots); // (your buildings: see myBuildings)
  const owned = built.length + myHomeSpots().length;
  let picked = null;     // the id of the mark being named or moved
  const portals = allPortals();
  const reachable = travel ? portalsFrom(travel.from) : [];
  // on a portal's map: how strong the monsters are round each one (a portal won't send you where
  // they are stronger than you)
  const lvOf = new Map(reachable.map((p) => [p, portalLevel(p)]));
  const locked = (p) => travel && ((lvOf.get(p) ?? 0) > (travel.level ?? Infinity) || !!travel.shut?.(p));
  if (travel) {
    // open on the whole continent
    const pts = [travel.from, ...reachable].map((q) => toMap(q.x, q.z));
    const xs = pts.map((q) => q.x), ys = pts.map((q) => q.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    view.follow = false;
    view.cx = (x0 + x1) / 2; view.cy = (y0 + y1) / 2;
    view.zoom = Math.max(1, Math.min(3, Math.min(W / (x1 - x0 + 160), H / (y1 - y0 + 160))));
    saveView();
  }
  el.innerHTML = `
    <div class="status-window map-window" role="dialog" aria-label="${travel ? 'Portal' : 'World map'}">
      <button type="button" class="sw-close" data-close aria-label="Close">×</button>
      <h2>${travel ? `${esc(travel.from.name)}: where to?` : 'World Map'}</h2>
      ${travel ? `<div class="portal-pick" aria-live="polite"><p>Tap a glowing portal on this continent to see the fee. Portals can't cross the sea, and only open where the monsters are your level or lower (red ones show the level you need).</p></div>` : ''}
      <div class="map-frame">
        <canvas width="${W}" height="${H}" aria-label="World map with your position"></canvas>
        <div class="map-zoom">
          <button type="button" data-zoom="1" aria-label="Zoom in">+</button>
          <button type="button" data-zoom="-1" aria-label="Zoom out">−</button>
          <button type="button" data-zoom="me" aria-label="Follow me">◎</button>
          <button type="button" data-zoom="0" aria-label="Show the whole map">⤢</button>
        </div>
        <div class="map-coords" aria-live="off"><b></b><span></span><i></i></div><button type="button" class="map-coords-toggle" aria-pressed="true" title="Show or hide your coordinates">X·Z</button>
        ${pick ? '<div class="map-basket" role="status" hidden></div>' : ''}
        ${pins || pals ? `<div class="map-tools">
          ${pins && familyHomeSpot() ? '<button type="button" data-map-tool="home" title="Show your family\'s house on the map and put a pillar of light over it">🏠 Home</button>' : ''}
          ${pins && owned ? `<button type="button" data-map-tool="buildings" aria-pressed="${mapShowsBuildings()}" title="Show or hide your buildings on the map and the minimap">🏰 My buildings: ${mapShowsBuildings() ? 'ON' : 'OFF'}</button>` : ''}
          ${pals ? `<button type="button" data-map-tool="friends" aria-pressed="${mapShowsFriends()}" title="Show or hide your friends on the map">👥 Friends: ${mapShowsFriends() ? 'ON' : 'OFF'}</button>` : ''}
        </div>` : ''}
        ${pins ? '<div class="map-pin-edit" hidden></div>' : ''}
      </div>
      ${pins || pals ? '<div class="map-lists"></div>' : ''}
      ${warp && !pick && !travel ? '<form class="map-goto"><label>Go to <input name="to" placeholder="X 1200 · Z −340" autocomplete="off" aria-label="Coordinates to teleport to"></label><button type="submit" class="gold-button">Go</button></form>' : ''}
      <div class="map-help">
        ${warp && !pick && !travel ? '<p class="map-tip"><b>Teleport is on:</b> tap anywhere to go there.</p>' : ''}
        ${pick ? '<p class="map-tip"><b>Buying land:</b> tap squares, then Buy. Hold still, then drag for a box. The dashed square is how far you can buy.</p>' : ''}
        <p class="map-tip">Pinch or scroll to zoom, drag to move, ◎ follows you.${mine.plots.length || mine.caves.length || owned ? ` <b class="map-gold">Yours:</b> ${mine.plots.length} plot${mine.plots.length === 1 ? '' : 's'}, ${mine.caves.length} cave${mine.caves.length === 1 ? '' : 's'}, ${owned} building${owned === 1 ? '' : 's'}.` : ''}</p>
        ${travel ? '' : `<details class="map-key"><summary>? Map key</summary>
          <ul>
            <li><i class="k-me"></i>You</li>
            <li><i class="k-portal"></i>Portal</li>
            <li><i class="k-town"></i>Town not visited yet</li>
            <li><i class="k-den">?</i>A den hides in here</li>
            <li><i class="k-danger"></i>Edge colour: too strong, close, easy</li>
            <li><i class="k-gold"></i>Yours</li>
            ${owned ? '<li><i class="k-built"></i>Your building (the button above hides them)</li>' : ''}
            ${familyHomeSpot() ? '<li><i class="k-home"></i>Home: your family\'s house</li>' : ''}
            ${pals ? '<li><i class="k-pal"></i>Friend</li>' : ''}
            ${pins ? '<li><i class="k-pin">📍</i>Your marks (only you see them)</li>' : ''}
            ${travel ? '' : '<li><i class="k-quest">!</i>Where a quest sends you</li>'}
          </ul>
          <p>You only see lands you have reached. Caves and dens show once you find them or the Guild Cartographer draws them. Zoom in for more names.</p>
        </details>`}
      </div>
    </div>`;
  // the painted map, drawn once at twice the size so it stays sharp when zoomed a little
  const full = document.createElement('canvas');
  full.width = W * 2; full.height = H * 2;
  const cv = el.querySelector('canvas');
  const ctx = cv.getContext('2d');
  const ground = createTerrainPainter(200, 125, seesAll(know) ? null : (q) => !knowsLand(know.found(), know.charts(), q.region, q.isle));
  let asked = null; // the area of real ground asked for
  const places = placesWithPositions().filter((p) => !p.cave); // (caves have marks of their own: see siteMark)
  // the painted map shows the lands you know; it is painted again when you find or chart another
  let knownKey = null, knownAt = -1e9;
  function paintKnown(t) {
    knownAt = t;
    const known = knownLands(know), key = JSON.stringify(known) + worldMapVersion(); // (and again once the painted relief is ready)
    if (key === knownKey) return;
    knownKey = key;
    drawWorldMap(full, { known, labels: false });
    ground.stale(); asked = null;
  }
  paintKnown(0);

  const clampView = () => {
    view.zoom = Math.min(MAX_ZOOM, Math.max(1, view.zoom));
    const sw = W / view.zoom, sh = H / view.zoom;
    view.cx = Math.min(W - sw / 2, Math.max(sw / 2, view.cx));
    view.cy = Math.min(H - sh / 2, Math.max(sh / 2, view.cy));
  };
  // map pixel -> canvas pixel
  const toCanvas = (mx, my) => [(mx - view.cx) * view.zoom + W / 2, (my - view.cy) * view.zoom + H / 2];
  // canvas pixel -> world metres
  const worldAt = (x, y) => toWorld(view.cx + (x - W / 2) / view.zoom, view.cy + (y - H / 2) / view.zoom);

  // With the land grid open, hold still a moment and then drag to choose every square in a box
  // (a quick drag just moves the map). Near the edge of the map, it scrolls along.
  const BOX_HOLD = 300; // ms
  const EDGE = 70;      // canvas px from the edge where the map starts to scroll
  let box = null;       // { a, b: corners in world metres, px, py: the pointer on the canvas }
  const boxRect = () => ({
    ix0: Math.floor(Math.min(box.a.x, box.b.x) / PLOT), ix1: Math.floor(Math.max(box.a.x, box.b.x) / PLOT),
    iz0: Math.floor(Math.min(box.a.z, box.b.z) / PLOT), iz1: Math.floor(Math.max(box.a.z, box.b.z) / PLOT),
  });
  // the plots in the box worth looking at: your own, and those within buying reach of you
  function boxPlots() {
    const r = boxRect();
    const inBox = (p) => p.ix >= r.ix0 && p.ix <= r.ix1 && p.iz >= r.iz0 && p.iz <= r.iz1;
    const out = mine.plots.filter(inBox).map((p) => ({ ix: p.ix, iz: p.iz }));
    const me = getPlayer();
    if (!me || !mine.reach) return out;
    const own = new Set(out.map((p) => `${p.ix},${p.iz}`));
    const ix0 = Math.max(r.ix0, Math.floor((me.x - mine.reach) / PLOT)), ix1 = Math.min(r.ix1, Math.floor((me.x + mine.reach) / PLOT));
    const iz0 = Math.max(r.iz0, Math.floor((me.z - mine.reach) / PLOT)), iz1 = Math.min(r.iz1, Math.floor((me.z + mine.reach) / PLOT));
    for (let iz = iz0; iz <= iz1; iz++) for (let ix = ix0; ix <= ix1; ix++) if (!own.has(`${ix},${iz}`)) out.push({ ix, iz });
    return out;
  }

  // The names on the map, by how far in you are: from far away only the continents; closer, the
  // great cities; closer still, every city and home town; right in, the towns and villages too.
  // A place you have not been to is a purple dot with no name. The names are written at one size
  // at every zoom, and kept off each other (each tries above its dot, then below and the sides).
  const TIER = (pl) => (pl.city ? ZOOM_CITIES : pl.village ? ZOOM_TOWNS : ZOOM_ALL_CITIES);
  const lands = LAND_NAMES, parts = sectionNames();
  const bossLairs = allLairs().filter((L) => BEASTS[L.kind].boss), townNames = new Set(places.map((pl) => pl.name));
  function drawNames(detail) {
    const z = view.zoom, onGround = detail > 0.5; // (over the real ground the letters are pale, on the painted map dark)
    const ink = onGround ? '#f5ebd0' : '#2a1c0c', halo = onGround ? 'rgba(0, 0, 0, 0.75)' : 'rgba(245, 235, 205, 0.9)';
    const found = seesAll(know) ? null : know.found();
    const charts = know?.charts() || {}, own = know?.found?.()?.names || {}, isleName = (w) => charts[w.id]?.name || own[w.id] || w.name; // (an admin seeing all sees the names too)
    ctx.save();
    ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    const write = (text, x, y, font, color = ink) => { ctx.font = font; ctx.lineWidth = 4; ctx.strokeStyle = halo; ctx.strokeText(text, x, y); ctx.fillStyle = color; ctx.fillText(text, x, y); };
    // the continents (and the uncharted lands that have been named), until you are close in
    if (z < ZOOM_LANDS_END) {
      ctx.globalAlpha = Math.min(1, (ZOOM_LANDS_END - z) / 1.5);
      for (const [id, mx, my, text, size] of lands) if (!found || found.lands.includes(id)) write(text.toUpperCase(), ...toCanvas(mx, my), `700 ${size}px Cinzel, Georgia, serif`, onGround ? ink : '#5a3a14');
      for (const w of WILD_LANDS) { const name = w.kind === 'continent' && isleName(w); if (name) write(name.toUpperCase(), ...toCanvas(w.px, w.py - w.r * w.stretch[1] - 4), '700 16px Cinzel, Georgia, serif', onGround ? ink : '#5a3a14'); }
      ctx.globalAlpha = 1;
    }
    // the lands you found and are still surveying: how long you must stay alive there, and how much is left
    const ours = know?.found?.();
    if (ours) for (const w of WILD_LANDS) {
      if (w.known || !ours.isles[w.id] || charts[w.id]) continue;
      const [x, y] = toCanvas(w.px, w.py + w.r * w.stretch[1] + 6);
      write(surveyLabel(ours, w), x, y, '700 12px Oswald, sans-serif', mayChart(ours, w) ? '#2f8a3a' : '#b07a10');
    }
    // the islands' names, once close enough that they don't crowd the sea
    if (z >= ISLE_NAMES && z < ZOOM_PARTS_END) for (const w of WILD_LANDS) { const name = w.kind === 'island' && isleName(w); if (name) write(name.toUpperCase(), ...toCanvas(w.px, w.py - w.r * w.stretch[1] - 4), '700 12px Cinzel, Georgia, serif', onGround ? ink : '#5a3a14'); }
    if (z < ZOOM_CITIES) { // (from far away: the great cities are dots, with no names)
      for (const pl of places) if (pl.city && sees(know, pl)) { const [x, y] = toCanvas(pl.px, pl.py); dot(x, y, 3, named(know, pl) ? '#8a1f1a' : '#7a4ac8'); }
      ctx.restore();
      return;
    }
    // the parts of a land (its forests, hills and vales), slanted
    if (z < ZOOM_PARTS_END) for (const sc of parts) if (!found || found.lands.includes(sc.region)) write(sc.name, ...toCanvas(sc.x, sc.y), 'italic 600 13px Cinzel, Georgia, serif', onGround ? ink : sc.dark ? '#2a1a10' : '#6a4a20');
    // the places: every dot first, then the names of those you know, the greatest first
    const list = [];
    for (const pl of places) {
      if (z < TIER(pl) || !sees(know, pl)) continue;
      const [x, y] = toCanvas(pl.px, pl.py);
      if (x < -150 || y < -40 || x > W + 150 || y > H + 40) continue;
      list.push({ pl, x, y, known: named(know, pl) });
    }
    const boxes = list.map((q) => [q.x - 7, q.y - 7, q.x + 7, q.y + 7]);
    const clear = (b) => boxes.every((o) => b[0] > o[2] || b[2] < o[0] || b[1] > o[3] || b[3] < o[1]);
    for (const q of list) dot(q.x, q.y, !q.known ? 4 : q.pl.village ? 4 : 6, !q.known ? '#7a4ac8' : q.pl.village ? '#5a3a14' : '#8a1f1a');
    list.sort((a, b) => TIER(a.pl) - TIER(b.pl));
    for (const q of list) {
      if (!q.known) continue;
      const size = q.pl.city ? 17 : q.pl.village ? 13 : 15, font = `${q.pl.city ? 700 : 600} ${size}px Cinzel, Georgia, serif`;
      ctx.font = font;
      const w = ctx.measureText(q.pl.name).width / 2 + 2, h = size * 0.55;
      const spots = [[q.x, q.y - size - 1], [q.x, q.y + size + 1], [q.x + w + 9, q.y], [q.x - w - 9, q.y]];
      const at = spots.find(([x, y]) => clear([x - w, y - h, x + w, y + h]));
      if (!at) continue; // (no room beside its dot at this zoom: it shows when you zoom in)
      boxes.push([at[0] - w, at[1] - h, at[0] + w, at[1] + h]);
      write(q.pl.name, at[0], at[1], font);
    }
    ctx.restore();
  }
  const dot = (x, y, r, color) => { ctx.fillStyle = color; ctx.strokeStyle = '#fff4d8'; ctx.lineWidth = r > 4 ? 2 : 1.5; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); };

  function frame(t) {
    const p = getPlayer();
    const me = p ? toMap(p.x, p.z) : null;
    if (view.follow && me) { view.cx = me.x; view.cy = me.y; }
    if (t - knownAt > 1000) paintKnown(t);
    // choosing a box of squares: near the edge, the map scrolls along under your finger
    if (box) {
      const push = (v, max) => (v < EDGE ? (v - EDGE) / EDGE : v > max - EDGE ? (v - max + EDGE) / EDGE : 0);
      const dx = push(box.px, W), dy = push(box.py, H);
      if (dx || dy) { view.follow = false; view.cx += dx * 10 / view.zoom; view.cy += dy * 10 / view.zoom; clampView(); box.b = worldAt(box.px, box.py); }
    }
    clampView();
    const sw = W / view.zoom, sh = H / view.zoom;
    const vx0 = view.cx - sw / 2, vy0 = view.cy - sh / 2;
    ctx.clearRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = true;
    // the real ground, faded in as you zoom closer
    const detail = Math.min(1, Math.max(0, (view.zoom - DETAIL_FROM) / DETAIL_FROM));
    if (detail < 1) ctx.drawImage(full, vx0 * 2, vy0 * 2, sw * 2, sh * 2, 0, 0, W, H);
    else { ctx.fillStyle = '#2b3a2a'; ctx.fillRect(0, 0, W, H); }
    if (detail > 0) {
      const a = toWorld(vx0, vy0), b = toWorld(vx0 + sw, vy0 + sh);
      const inside = asked && a.x >= asked.x0 && a.z >= asked.z0 && b.x <= asked.x1 && b.z <= asked.z1 && asked.x1 - asked.x0 < (b.x - a.x) * 1.8;
      if (!inside) {
        const padX = (b.x - a.x) * 0.2, padZ = (b.z - a.z) * 0.2;
        asked = { x0: a.x - padX, z0: a.z - padZ, x1: b.x + padX, z1: b.z + padZ };
        ground.want(asked);
      }
      ground.step(7);
      ctx.globalAlpha = detail;
      ground.draw(ctx, (g) => {
        const a = toMap(g.x0, g.z0), b = toMap(g.x1, g.z1);
        const [x0, y0] = toCanvas(a.x, a.y), [x1, y1] = toCanvas(b.x, b.y);
        return [x0, y0, x1 - x0, y1 - y0];
      });
      ctx.globalAlpha = 1;
      // zoomed in on a city: its plan, streets, buildings and names
      const k = view.zoom / METRES_PER_PX;
      const cityAlpha = Math.min(1, Math.max(0, (k * CITY_R * 2 - 160) / 160));
      if (cityAlpha > 0) for (const pl of places) {
        if (!pl.city || !sees(know, pl) || !named(know, pl)) continue;
        const m = toMap(pl.x, pl.z), [x, y] = toCanvas(m.x, m.y), r = CITY_R * k;
        if (x < -r || y < -r || x > W + r || y > H + r) continue;
        drawCityPlan(ctx, pl, (wx, wz) => { const q = toMap(wx, wz); return toCanvas(q.x, q.y); }, k, cityAlpha);
      }
      // place names stay readable over the real ground
      ctx.save();
      ctx.globalAlpha = detail;
      ctx.textAlign = 'center';
      // every farm's Farm Stand, where Galemanes and Packlings are sold
      ctx.font = '600 13px Cinzel, Georgia, serif';
      for (const f of allFarms()) {
        const st = standOf(f), m = toMap(st.x, st.z);
        const [x, y] = toCanvas(m.x, m.y);
        if (x < -100 || y < -40 || x > W + 100 || y > H + 40 || !sees(know, f)) continue;
        ctx.fillStyle = '#3d7a2a'; ctx.strokeStyle = '#fff4d8'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.font = '12px serif'; ctx.fillText('🦄', x, y + 4);
        ctx.font = '600 13px Cinzel, Georgia, serif';
        if (view.zoom < ZOOM_SMALL) continue; // (its name only close in, where it is clear of the town's)
        ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)'; ctx.strokeText('Farm Stand · Galemanes', x, y - 13);
        ctx.fillStyle = '#d8f5c0'; ctx.fillText('Farm Stand · Galemanes', x, y - 13);
      }
      // and the farm's Butcher (meat), beside it: its mark shows from as far out as the Farm Stand's
      for (const f of allFarms()) {
        const b = butcherOf(f), m = toMap(b.x, b.z);
        const [x, y] = toCanvas(m.x, m.y);
        if (x < -100 || y < -40 || x > W + 100 || y > H + 40 || !sees(know, f)) continue;
        butcherMark(ctx, x, y, 9);
        if (view.zoom < ZOOM_SMALL) continue;
        ctx.font = '600 13px Cinzel, Georgia, serif';
        ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)'; ctx.strokeText('Salvager · cells', x, y + 24);
        ctx.fillStyle = '#c0f0ff'; ctx.fillText('Salvager · cells', x, y + 24);
      }
      // every harbour (its anchor shows from far out, to sail for; its name once you zoom in)
      for (const hb of HARBOURS) {
        const m = toMap(hb.x, hb.z);
        const [x, y] = toCanvas(m.x, m.y);
        if (x < -100 || y < -40 || x > W + 100 || y > H + 40 || !sees(know, hb)) continue;
        ctx.globalAlpha = 1;
        anchorMark(ctx, x, y, 8);
        ctx.globalAlpha = detail;
        ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)'; ctx.strokeText(hb.name, x, y - 13);
        ctx.fillStyle = '#cfe6ff'; ctx.fillText(hb.name, x, y - 13);
      }
      ctx.restore();
    }
    drawNames(detail);

    // the land grid, once squares are big enough to tap; other people's land in red
    ctx.save();
    const plotPx = (PLOT / METRES_PER_PX) * view.zoom;
    if (pick && plotPx >= 8) {
      const a = toWorld(vx0, vy0), b = toWorld(vx0 + sw, vy0 + sh);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let ix = Math.floor(a.x / PLOT); ix <= Math.ceil(b.x / PLOT); ix++) { const [x] = toCanvas(toMap(ix * PLOT, 0).x, 0); ctx.moveTo(x, 0); ctx.lineTo(x, H); }
      for (let iz = Math.floor(a.z / PLOT); iz <= Math.ceil(b.z / PLOT); iz++) { const [, y] = toCanvas(0, toMap(0, iz * PLOT).y); ctx.moveTo(0, y); ctx.lineTo(W, y); }
      ctx.stroke();
    }
    // while buying: the 1 km square you can buy in, and the plots chosen so far
    if (pick && mine.reach) {
      const p = getPlayer();
      if (p) {
        const a = toMap(p.x - mine.reach, p.z - mine.reach), b = toMap(p.x + mine.reach, p.z + mine.reach);
        const [x0, y0] = toCanvas(a.x, a.y), [x1, y1] = toCanvas(b.x, b.y);
        ctx.setLineDash([6, 4]); ctx.strokeStyle = 'rgba(159, 212, 255, 0.9)'; ctx.lineWidth = 2;
        ctx.strokeRect(x0, y0, x1 - x0, y1 - y0); ctx.setLineDash([]);
      }
    }
    for (const p of mine.chosen?.() || []) {
      const a = toMap(p.ix * PLOT, p.iz * PLOT), b = toMap((p.ix + 1) * PLOT, (p.iz + 1) * PLOT);
      const [x0, y0] = toCanvas(a.x, a.y), [x1, y1] = toCanvas(b.x, b.y);
      const w = Math.max(4, x1 - x0), h = Math.max(4, y1 - y0);
      ctx.fillStyle = 'rgba(80, 170, 255, 0.55)'; ctx.strokeStyle = '#9fd4ff'; ctx.lineWidth = 1.5;
      ctx.fillRect(x0, y0, w, h); ctx.strokeRect(x0, y0, w, h);
    }
    for (const p of mine.others || []) {
      const a = toMap(p.ix * PLOT, p.iz * PLOT), b = toMap((p.ix + 1) * PLOT, (p.iz + 1) * PLOT);
      const [x0, y0] = toCanvas(a.x, a.y), [x1, y1] = toCanvas(b.x, b.y);
      if (x1 - x0 < 2) continue;
      ctx.fillStyle = 'rgba(200, 60, 50, 0.45)'; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    }
    // your territory, in gold: land plots (never smaller than a dot) and the caves you own
    for (const p of mine.plots) {
      const a = toMap(p.ix * PLOT, p.iz * PLOT), b = toMap((p.ix + 1) * PLOT, (p.iz + 1) * PLOT);
      const [x0, y0] = toCanvas(a.x, a.y), [x1, y1] = toCanvas(b.x, b.y);
      const w = Math.max(6, x1 - x0), h = Math.max(6, y1 - y0);
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      ctx.fillStyle = 'rgba(232, 178, 40, 0.55)'; ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 2;
      ctx.fillRect(cx - w / 2, cy - h / 2, w, h); ctx.strokeRect(cx - w / 2, cy - h / 2, w, h);
    }
    // your own plots chosen to clear or flatten together
    for (const p of mine.picked?.() || []) {
      const a = toMap(p.ix * PLOT, p.iz * PLOT), b = toMap((p.ix + 1) * PLOT, (p.iz + 1) * PLOT);
      const [x0, y0] = toCanvas(a.x, a.y), [x1, y1] = toCanvas(b.x, b.y);
      ctx.strokeStyle = '#fff4d8'; ctx.lineWidth = 3;
      ctx.strokeRect(x0, y0, Math.max(6, x1 - x0), Math.max(6, y1 - y0));
    }
    // the box being dragged out, snapped to whole squares
    if (box) {
      const r = boxRect();
      const a = toMap(r.ix0 * PLOT, r.iz0 * PLOT), b = toMap((r.ix1 + 1) * PLOT, (r.iz1 + 1) * PLOT);
      const [x0, y0] = toCanvas(a.x, a.y), [x1, y1] = toCanvas(b.x, b.y);
      ctx.fillStyle = 'rgba(159, 212, 255, 0.18)'; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      ctx.setLineDash([8, 5]); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      ctx.strokeRect(x0, y0, x1 - x0, y1 - y0); ctx.setLineDash([]);
      const label = `${r.ix1 - r.ix0 + 1} × ${r.iz1 - r.iz0 + 1} squares`;
      ctx.font = '600 15px Cinzel, Georgia, serif'; ctx.textAlign = 'left';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)'; ctx.strokeText(label, box.px + 14, box.py - 12);
      ctx.fillStyle = '#ffffff'; ctx.fillText(label, box.px + 14, box.py - 12);
    }
    ctx.font = '600 14px Cinzel, Georgia, serif'; ctx.textAlign = 'center';
    for (const c of mine.caves) {
      const q = toMap(c.x, c.z);
      const [x, y] = toCanvas(q.x, q.y);
      ctx.fillStyle = '#ffd76a'; ctx.strokeStyle = '#3a2a08'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x - 9, y + 6); ctx.lineTo(x, y - 9); ctx.lineTo(x + 9, y + 6); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)'; ctx.strokeText(c.name, x, y - 14);
      ctx.fillStyle = '#ffd76a'; ctx.fillText(c.name, x, y - 14);
    }
    // your buildings: the houses you own in the cities (the house itself turns gold on the city's plan)
    // and what you built on your land, a gold house each, or a gold tower for a castle or fort. Ones
    // that would sit on top of each other show once, and the names only once you zoom in to them.
    if (mapShowsBuildings()) {
      const drawn = [];
      for (const b of [...myHomeSpots(), ...built]) {
        const q = toMap(b.x, b.z);
        const [x, y] = toCanvas(q.x, q.y);
        if (x < -60 || y < -30 || x > W + 60 || y > H + 30 || drawn.some(([u, v]) => Math.abs(u - x) < 14 && Math.abs(v - y) < 14)) continue;
        drawn.push([x, y]);
        builtMark(ctx, x, y, 8, b.fort);
        if (view.zoom < ZOOM_TOWNS && drawn.length > 1) continue;
        ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)'; ctx.strokeText(b.name, x, y - 13);
        ctx.fillStyle = '#ffd76a'; ctx.fillText(b.name, x, y - 13);
      }
    }
    // your family's house: at every zoom, so you can always find your way home
    const fam = familyHomeSpot();
    if (fam) {
      const q = toMap(fam.x, fam.z);
      const [x, y] = toCanvas(q.x, q.y);
      if (x > -60 && y > -30 && x < W + 60 && y < H + 30) {
        familyMark(ctx, x, y, 10);
        ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)'; ctx.strokeText('Home', x, y - 15);
        ctx.fillStyle = '#ffd0d6'; ctx.fillText('Home', x, y - 15);
      }
    }
    ctx.restore();
    // portals: on a portal's map, the ones you can go to glow and carry their names
    ctx.save();
    ctx.font = '600 13px Cinzel, Georgia, serif'; ctx.textAlign = 'center';
    for (const pt of portals) {
      const q = toMap(pt.x, pt.z);
      const [x, y] = toCanvas(q.x, q.y);
      if (x < -60 || y < -30 || x > W + 60 || y > H + 30 || !sees(know, pt)) continue;
      const open = !travel || reachable.includes(pt), here = travel && pt === travel.from, chosen = travel && pt === travel.to;
      if (travel && !open && !here) { ctx.globalAlpha = 0.25; }
      const shut = open && !here && locked(pt);
      ctx.strokeStyle = chosen ? '#fff' : here ? '#ffd76a' : shut ? '#d0605a' : '#b98cff'; ctx.lineWidth = chosen || here ? 3.5 : 2.5;
      ctx.fillStyle = shut ? 'rgba(90, 20, 20, 0.6)' : 'rgba(60, 20, 120, 0.6)';
      ctx.beginPath(); ctx.arc(x, y, travel ? 7 : 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // (off a portal's own map its name shows only close in, and not where it would repeat its town's)
      if ((travel && (open || here)) || (view.zoom >= ZOOM_SMALL && !townNames.has(pt.name.replace(/ Portal$/, '')))) {
        const label = here ? 'You are here' : shut ? (travel.shut?.(pt) ? '🔒 Private' : `🔒 Lv ${lvOf.get(pt)}`) : pt.name.replace(/ Portal$/, '');
        ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)'; ctx.strokeText(label, x, y - 11);
        ctx.fillStyle = chosen ? '#fff' : here ? '#ffd76a' : shut ? '#ffb0a8' : '#e2d2ff'; ctx.fillText(label, x, y - 11);
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    // the Monster Kings' castles
    ctx.save();
    ctx.font = '700 14px Cinzel, Georgia, serif'; ctx.textAlign = 'center';
    for (const c of allCastles()) {
      if (!sees(know, c)) continue;
      const q = toMap(c.x, c.z);
      const [x, y] = toCanvas(q.x, q.y);
      ctx.fillStyle = '#3a2a4a'; ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x - 9, y + 7); ctx.lineTo(x - 9, y - 5); ctx.lineTo(x - 5, y - 1); ctx.lineTo(x, y - 9); ctx.lineTo(x + 5, y - 1); ctx.lineTo(x + 9, y - 5); ctx.lineTo(x + 9, y + 7); ctx.closePath();
      ctx.fill(); ctx.stroke();
      if (view.zoom < ZOOM_ALL_CITIES) continue; // (a sight's name: from where every city's is written)
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)'; ctx.strokeText(c.castle, x, y - 14);
      ctx.fillStyle = '#ffd76a'; ctx.fillText(c.castle, x, y - 14);
    }
    ctx.restore();
    // the wonders of the realm: a star and the wonder's name
    ctx.save();
    ctx.font = 'italic 600 13px Cinzel, Georgia, serif'; ctx.textAlign = 'center';
    for (const w of allWonders()) {
      if (!sees(know, w)) continue;
      const q = toMap(w.x, w.z);
      const [x, y] = toCanvas(q.x, q.y);
      ctx.fillStyle = '#bfe8ff'; ctx.strokeStyle = '#123'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 3.5 : 8; ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      if (view.zoom < ZOOM_ALL_CITIES) continue;
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)'; ctx.strokeText(w.name, x, y + 22);
      ctx.fillStyle = '#bfe8ff'; ctx.fillText(w.name, x, y + 22);
    }
    // the Tower of Ascent by the Central City (close up, where it stands clear of the city's mark)
    const tower = view.zoom >= ZOOM_ALL_CITIES && ascentPlace();
    if (tower) {
      const q = toMap(tower.x, tower.z), [x, y] = toCanvas(q.x, q.y);
      ctx.fillStyle = '#ffe0a0'; ctx.strokeStyle = '#3a2a10'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x - 5, y + 8); ctx.lineTo(x - 3, y - 6); ctx.lineTo(x, y - 12); ctx.lineTo(x + 3, y - 6); ctx.lineTo(x + 5, y + 8); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)'; ctx.strokeText(ASCENT_NAME, x, y + 22);
      ctx.fillStyle = '#ffe0a0'; ctx.fillText(ASCENT_NAME, x, y + 22);
    }
    // the great beasts' names under their lairs (the lairs themselves are painted on the map)
    if (view.zoom >= ZOOM_ALL_CITIES) for (const L of bossLairs) {
      if (!sees(know, L)) continue;
      const q = toMap(L.x, L.z), [x, y] = toCanvas(q.x, q.y), b = BEASTS[L.kind];
      if (x < -80 || y < -30 || x > W + 80 || y > H + 30) continue;
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)'; ctx.strokeText(b.name, x, y + 20);
      ctx.fillStyle = b.king ? '#d8b8ff' : '#ffb8a8'; ctx.fillText(b.name, x, y + 20);
    }
    ctx.restore();
    // the Merfolk's underwater cities you have found and had drawn in: a pearl in a ring of water
    ctx.save();
    ctx.font = 'italic 600 13px Cinzel, Georgia, serif'; ctx.textAlign = 'center';
    for (const c of allSeaCities()) {
      if (!seesAll(know) && know.found().sites[c.id] !== 2) continue;
      const [x, y] = toCanvas(c.px, c.py);
      if (x < -80 || y < -30 || x > W + 80 || y > H + 30) continue;
      ctx.strokeStyle = '#7ae8ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#f4fdff'; ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill();
      if (view.zoom < ZOOM_ALL_CITIES) continue;
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)'; ctx.strokeText(c.name, x, y + 21);
      ctx.fillStyle = '#bff3ff'; ctx.fillText(c.name, x, y + 21);
    }
    ctx.restore();
    // caves (once zoomed in), dungeons, Monster Towers and Monster Camps, with names and levels close up
    ctx.save();
    ctx.font = '600 14px Cinzel, Georgia, serif'; ctx.textAlign = 'center';
    const ringPx = (50 / METRES_PER_PX) * view.zoom; // a den's ring (DEN_RADIUS), in canvas pixels
    for (const m of siteMarks()) {
      const show = m.kind === 'tower' ? 1 : m.kind === 'dungeon' || m.kind === 'camp' ? 2 : 4;
      if (view.zoom < show) continue;
      const q = toMap(m.x, m.z);
      const [x, y] = toCanvas(q.x, q.y);
      if (x < -80 || y < -30 || x > W + 80 || y > H + 30) continue;
      const how = siteShows(know, m);
      if (!how) continue;
      if (how === 'ring') { const r = denRing(m.x, m.z), c = toMap(r.x, r.z); denMark(ctx, ...toCanvas(c.x, c.y), ringPx); continue; }
      siteMark(ctx, x, y, m.kind, m.lv, myLevel(), view.zoom < 2 ? 1.1 : 1.6);
      const named = m.kind === 'cave' ? view.zoom >= 8 : m.kind === 'tower' ? view.zoom >= 3 : view.zoom >= 5;
      if (!named) continue;
      const label = `${m.name}${m.floors ? ` (${m.floors} floors)` : ''} · Lv ${m.lv}${m.top ? `-${m.top}` : ''}`; // (its monsters up to its boss, chief or Warden)
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)'; ctx.strokeText(label, x, y - 21);
      ctx.fillStyle = '#f5ebd0'; ctx.fillText(label, x, y - 21);
    }
    // the monster villages are dens too: a ring with the village somewhere inside
    if (view.zoom >= 4) for (const v of know?.dens() || []) {
      if (seesAll(know)) { const q = toMap(v.x, v.z); siteMark(ctx, ...toCanvas(q.x, q.y), 'camp', villageLevel(v), myLevel(), 1.3); continue; }
      const r = denRing(v.x, v.z), c = toMap(r.x, r.z); denMark(ctx, ...toCanvas(c.x, c.y), ringPx);
    }
    ctx.restore();
    // the Gates open now (anywhere in the realm: everyone hears when one opens)
    for (const g of extra.rifts?.() || []) { const q = toMap(g.x, g.z); riftMark(ctx, ...toCanvas(q.x, q.y), g, view.zoom < 2 ? 1 : 1.3, view.zoom >= 2); }
    for (const g of extra.marching?.() || []) { const q = toMap(g.at.x, g.at.z); marchMark(ctx, ...toCanvas(q.x, q.y), g, view.zoom < 2 ? 1 : 1.3, view.zoom >= 2); }
    for (const m of marks) { const q = toMap(m.x, m.z); questMark(ctx, ...toCanvas(q.x, q.y), m.name, view.zoom < 2 ? 1 : 1.25, t); }
    if (party) for (const m of party.lights()) { const q = toMap(m.x, m.z); drawPin(ctx, ...toCanvas(q.x, q.y), m.colour, m.name, 1, false); }
    if (pins) for (const m of pins.list()) { const q = toMap(m.x, m.z); drawPin(ctx, ...toCanvas(q.x, q.y), m.colour, m.name, 1, m.id === picked); }
    if (pals && mapShowsFriends()) for (const f of pals.spots()) { const q = toMap(f.x, f.z); drawFriend(ctx, ...toCanvas(q.x, q.y), f); }
    if (me) drawMe(ctx, ...toCanvas(me.x, me.y), p.heading, 11, t);

    // a scale bar for the current zoom
    const mPerPx = METRES_PER_PX / view.zoom;
    const metres = niceMetres(200 * mPerPx);
    const len = metres / mPerPx;
    ctx.save();
    ctx.fillStyle = 'rgba(8, 6, 3, 0.72)'; ctx.fillRect(16, H - 58, len + 32, 42);
    ctx.fillStyle = '#f5ebd0'; ctx.fillRect(32, H - 30, len, 5);
    ctx.fillStyle = '#c8921a'; ctx.fillRect(32, H - 30, len / 2, 5);
    ctx.font = '600 16px Cinzel, Georgia, serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#f5ebd0';
    ctx.fillText(distText(metres), 32, H - 38);
    ctx.restore();

    // where you are (and the spot under the pointer), as text: 4 times a second is plenty
    if (p && t - coordsAt > 250) { coordsAt = t; const w = where(p); cYou.textContent = `You: ${w.line}`; cMore.textContent = w.more; }

    // stop once the window is closed
    if (cv.isConnected && cv.offsetParent) requestAnimationFrame(frame);
    else saveView();
  }

  // zoom keeping the map point under (px, py) on the canvas still
  const zoomAt = (factor, px = W / 2, py = H / 2) => {
    if (view.follow) { px = W / 2; py = H / 2; }
    const mx = view.cx + (px - W / 2) / view.zoom, my = view.cy + (py - H / 2) / view.zoom;
    view.zoom = Math.min(MAX_ZOOM, Math.max(1, view.zoom * factor));
    view.cx = mx - (px - W / 2) / view.zoom;
    view.cy = my - (py - H / 2) / view.zoom;
    saveView();
  };
  // an admin's Teleport power: type or paste coordinates ("X 1200 · Z −340", or just two numbers)
  el.querySelector('.map-goto')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const at = readXZ(e.target.to.value);
    if (!at) { e.target.to.setCustomValidity('Two numbers: X then Z'); e.target.to.reportValidity(); return; }
    e.target.to.setCustomValidity('');
    warp(at.x, at.z);
  });
  // the coordinates readout in the corner: you, and the spot under the mouse
  const coordsBox = el.querySelector('.map-coords'), coordsBtn = el.querySelector('.map-coords-toggle');
  const [cYou, cMore, cHover] = coordsBox.children;
  // the X·Z button hides or shows that box (remembered in this browser)
  const showCoords = (on) => { coordsBox.hidden = !on; coordsBtn.setAttribute('aria-pressed', String(on)); try { localStorage.setItem('ar.map-coords', on ? 'on' : 'off'); } catch {} };
  let coordsOn = true;
  try { coordsOn = localStorage.getItem('ar.map-coords') !== 'off'; } catch {}
  showCoords(coordsOn);
  coordsBtn.addEventListener('click', () => showCoords(coordsBox.hidden));
  let coordsAt = 0;
  cv.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') cHover.textContent = `Pointer: ${xz(worldAt(...pointer(e)))}`; });
  cv.addEventListener('pointerleave', () => { cHover.textContent = ''; });
  const pointer = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
  cv.addEventListener('wheel', (e) => { e.preventDefault(); zoomAt(e.deltaY < 0 ? 1.25 : 0.8, ...pointer(e)); }, { passive: false });
  const touches = new Map();
  let pinch = 0;
  let tap = null; // where a press started, to tell a tap from a drag
  let pressed = 0, dragged = false, tapAt = null; // when, whether it has moved the map, and the world spot under it
  cv.addEventListener('pointerdown', (e) => {
    cv.setPointerCapture(e.pointerId); touches.set(e.pointerId, pointer(e));
    tap = touches.size === 1 ? pointer(e) : null;
    if (tap) { pressed = performance.now(); dragged = false; tapAt = worldAt(...tap); }
    else if (box) { box = null; cv.classList.remove('boxing'); } // a second finger: pinch instead
  });
  cv.addEventListener('pointermove', (e) => {
    if (!touches.has(e.pointerId)) return;
    const [x, y] = pointer(e);
    const [ox, oy] = touches.get(e.pointerId);
    touches.set(e.pointerId, [x, y]);
    if (touches.size === 2) {
      const [a, b] = [...touches.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) zoomAt(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      pinch = d;
    } else if (box) { box.px = x; box.py = y; box.b = worldAt(x, y); }
    else if (x !== ox || y !== oy) {
      // the land grid is open, and the press was held still a moment: drag out a box of squares
      if (pick && tap && !dragged && performance.now() - pressed >= BOX_HOLD && (PLOT / METRES_PER_PX) * view.zoom >= 8) {
        box = { a: tapAt, b: worldAt(x, y), px: x, py: y };
        cv.classList.add('boxing');
        return;
      }
      if (tap && Math.hypot(x - tap[0], y - tap[1]) >= 6) dragged = true;
      view.follow = false; // dragging lets you look around; ◎ follows you again
      view.cx -= (x - ox) / view.zoom;
      view.cy -= (y - oy) / view.zoom;
    }
  });
  const lift = (e) => {
    // a box of squares dragged out: hand over every plot in it
    if (box) {
      if (e.type === 'pointerup') mine.sweep?.(boxPlots());
      box = null; cv.classList.remove('boxing');
      tap = null; touches.delete(e.pointerId); pinch = 0; saveView();
      return;
    }
    // on a portal's map, a tap picks the nearest portal you can go to
    if (travel && tap && e.type === 'pointerup' && touches.size === 1) {
      const [x, y] = pointer(e);
      if (Math.hypot(x - tap[0], y - tap[1]) < 6) {
        let best = null, bd = 26;
        for (const pt of reachable) { const q = toMap(pt.x, pt.z); const [px, py] = toCanvas(q.x, q.y); const d = Math.hypot(px - x, py - y); if (d < bd) { bd = d; best = pt; } }
        if (best) { travel.to = best; travel.onPick(best); }
      }
    }
    // a tap on the map with the land grid open picks the plot there
    if (pick && tap && e.type === 'pointerup' && touches.size === 1) {
      const [x, y] = pointer(e);
      if (Math.hypot(x - tap[0], y - tap[1]) < 6) {
        const w = worldAt(x, y);
        if ((PLOT / METRES_PER_PX) * view.zoom >= 8) pick(w.x, w.z);
        else zoomAt(4, x, y); // too small to tap a square: zoom in on it first
      }
    }
    // your own marks: a tap on one opens it (rename, colour, remove). A tap anywhere else puts a mark
    // there at once: a pillar of light rises over it in the world, and your party sees it too
    // (Mohammed, 2026-12-01: no key or button first). With a mark open, a tap elsewhere just closes it.
    let used = false;
    if (pins && tap && e.type === 'pointerup' && touches.size === 1) {
      const [x, y] = pointer(e);
      if (Math.hypot(x - tap[0], y - tap[1]) < 6) {
        let best = null, bd = 18;
        for (const m of pins.list()) { const q = toMap(m.x, m.z); const [px, py] = toCanvas(q.x, q.y); const d = Math.hypot(px - x, py + 12 - y); if (d < bd) { bd = d; best = m; } }
        if (best) { picked = best.id; used = true; drawPinEdit(); }
        else if (picked) { picked = null; used = true; drawPinEdit(); }
        else if (!warp) {
          used = true;
          const w = worldAt(x, y);
          const list = pins.list();
          if (list.length >= MAX_MAP_MARKS) note(`You already have ${MAX_MAP_MARKS} marks. Remove one first (tap it, then Remove).`);
          else {
            const m = { id: Math.random().toString(36).slice(2, 10), x: Math.round(w.x * 10) / 10, z: Math.round(w.z * 10) / 10, name: `Mark ${list.length + 1}`, colour: MARK_COLOURS[list.length % MARK_COLOURS.length] };
            pins.save([...list, m]);
            if (party?.on) party.share(m);
            picked = m.id;
            note(party?.on ? `${m.name}: a pillar of light rises there, for you and your party.` : `${m.name}: a pillar of light rises there.`);
            drawPinEdit();
          }
        }
      }
    }
    // an admin's Teleport power: a tap anywhere goes there
    if (warp && !used && !pick && !travel && tap && e.type === 'pointerup' && touches.size === 1) {
      const [x, y] = pointer(e);
      if (Math.hypot(x - tap[0], y - tap[1]) < 6) {
        const w = worldAt(x, y);
        warp(w.x, w.z);
      }
    }
    tap = null;
    touches.delete(e.pointerId); pinch = 0; saveView();
  };
  cv.addEventListener('pointerup', lift);
  cv.addEventListener('pointercancel', lift);
  el.querySelector('.map-zoom').addEventListener('click', (e) => {
    const z = e.target.closest('[data-zoom]')?.dataset.zoom;
    const p = getPlayer();
    if (z === '1') {
      if (view.zoom === 1 && p) { const m = toMap(p.x, p.z); view.cx = m.x; view.cy = m.y; }
      zoomAt(1.8);
    } else if (z === '-1') zoomAt(1 / 1.8);
    else if (z === 'me') { view.follow = true; if (view.zoom < 12) view.zoom = 12; saveView(); }
    else if (z === '0') { view.zoom = 1; view.follow = false; saveView(); }
  });
  // ---- your marks and your friends ----
  const toolsEl = el.querySelector('.map-tools');
  const editEl = el.querySelector('.map-pin-edit');
  const listsEl = el.querySelector('.map-lists');
  const centreOn = (x, z, zoom = 12) => { const q = toMap(x, z); view.follow = false; view.cx = q.x; view.cy = q.y; if (view.zoom < zoom) view.zoom = zoom; clampView(); saveView(); };
  let noteText = '';
  const note = (t) => { noteText = t; drawLists(); };
  function drawPinEdit(focus = false) {
    if (!editEl) return;
    const m = pins.list().find((q) => q.id === picked);
    editEl.hidden = !m;
    if (!m) { editEl.innerHTML = ''; return; }
    editEl.innerHTML = `
      <input type="text" maxlength="${MARK_NAME}" value="${esc(m.name)}" aria-label="Name of this mark" data-pin-name>
      <span class="map-pin-colours" role="radiogroup" aria-label="Colour">${MARK_COLOURS.map((c) => `<button type="button" role="radio" aria-checked="${c === m.colour}" data-pin-colour="${c}" style="background:${c}" aria-label="Colour"></button>`).join('')}</span>
      ${warp ? '<button type="button" data-pin-act="go" title="Teleport onto this mark">Go there</button>' : ''}
      ${party?.on ? (party.shared === m.id ? '<small class="map-pin-shared">Your party sees this light</small>' : '<button type="button" data-pin-act="share" title="Light this place for your party (instead of your last one)">Show my party</button>') : ''}
      <button type="button" data-pin-act="remove">Remove</button>
      <button type="button" data-pin-act="done">Done</button>`;
    if (focus) { const i = editEl.querySelector('input'); i.focus(); i.select(); }
  }
  const change = (id, fn) => pins.save(pins.list().map((q) => (q.id === id ? { ...q, ...fn(q) } : q)));
  // a mark your party sees, removed: its light goes out for them too
  const unshare = (id) => { if (party?.shared === id) party.clear(); };
  // The uncharted lands you found: name each one and claim it, sell its chart to the Guild, or
  // leave it be and it stays your secret (see data/discovery.mjs)
  const typed = {}; // isle id -> the name being typed
  let charting = false;
  function discoveriesHtml() {
    if (!know?.chart) return '';
    const found = know.found(), charts = know.charts();
    const mine = WILD_LANDS.filter((w) => found.isles[w.id] && !w.known);
    if (!mine.length) return '';
    const fresh = mine.filter((w) => !charts[w.id]);
    const row = (w) => {
      const c = charts[w.id], size = `${landWord(w)}, about ${landSize(w)} km across (${landArea(w)} km²)`;
      const nameBox = (label, how) => `<span class="isle-chart"><input type="text" maxlength="${ISLE_NAME}" placeholder="Name it" value="${esc(typed[w.id] ?? (c?.name || found.names?.[w.id] || ''))}" aria-label="Name for this ${landWord(w)}" data-isle-name="${w.id}">
        <button type="button" data-isle-chart="${how}" data-isle="${w.id}" ${charting ? 'disabled' : ''}>${label}</button></span>`;
      if (c) return `<li><i class="isle"></i><button type="button" class="map-link" data-isle-go="${w.id}">${esc(c.name)}</button><small>${size} · charted by ${esc(c.by)}${c.owner ? ` · the nation of ${esc(c.owner)}` : c.founder ? ` · founded by ${esc(c.founder)}` : ' · on everyone\'s map'}</small>${mayRename(c, know.me?.()) ? nameBox('Rename', 'rename') : ''}</li>`;
      // (it can be charted only once you have stayed alive on it long enough: see surveyTime; it can be named before then)
      if (!mayChart(found, w)) return `<li class="isle-new"><i class="isle"></i><button type="button" class="map-link" data-isle-go="${w.id}">${found.names?.[w.id] ? esc(found.names[w.id]) : `An uncharted ${landWord(w)}`}</button><small>${size} · only you know of it · stay alive on it to chart it: <b data-survey="${w.id}">${surveyLabel(found, w)}</b> (dying starts it over)</small>${nameBox('Save name', 'name')}</li>`;
      const riches = landRiches(w);
      return `<li class="isle-new"><i class="isle"></i><button type="button" class="map-link" data-isle-go="${w.id}">${found.names?.[w.id] ? esc(found.names[w.id]) : `An uncharted ${landWord(w)}`}</button><small>${size}${riches ? ` · ${riches}` : ''} · only you know of it</small>
        <span class="isle-chart"><input type="text" maxlength="${ISLE_NAME}" placeholder="Name it" value="${esc(typed[w.id] ?? (found.names?.[w.id] || ''))}" aria-label="Name for this ${landWord(w)}" data-isle-name="${w.id}">
        <button type="button" data-isle-chart="claim" data-isle="${w.id}" ${charting ? 'disabled' : ''} title="${w.kind === 'island' ? 'The whole island becomes your nation (or joins the one you already rule: nobody is the royal family of two nations). Land on it is free for you, and no one else can take any unless you sell or rent it out' : `Found a nation here (or it joins the nation you already rule). The first mini-continent you found is all free for you; on any other you found, ${GRANT_PLOTS} plots you choose are free and the rest is for other players to buy`}">${w.kind === 'island' ? 'Claim it as my nation' : 'Found my nation here'}</button>
        <button type="button" data-isle-chart="sell" data-isle="${w.id}" ${charting ? 'disabled' : ''} title="The Guild pays you by its size and what it holds, and puts it on everyone's map">Sell the chart · ${chartReward(w)} Copper</button></span></li>`;
    };
    return `<details class="map-list" ${fresh.length ? 'open' : ''}><summary title="Lands you have not charted stay on your map only">Your discoveries (${mine.length})${fresh.length ? ` · ${fresh.length} to name` : ''}</summary>
      <ul>${mine.map(row).join('')}</ul></details>`;
  }
  function drawLists() {
    if (!listsEl) return;
    const list = pins ? pins.list() : [];
    const spots = pals && mapShowsFriends() ? pals.spots() : [];
    listsEl.innerHTML = `
      ${noteText ? `<p class="map-tools-note">${esc(noteText)}</p>` : ''}
      ${discoveriesHtml()}
      ${pins && marks.length ? `<details class="map-list" open><summary>Where your quests send you (${marks.length})</summary>
        <ul>${marks.map((m, i) => `<li><i class="quest">!</i><button type="button" class="map-link" data-quest-go="${i}">${esc(m.name)}</button></li>`).join('')}</ul></details>` : ''}
      ${pins ? `<details class="map-list" ${list.length ? '' : 'open'}><summary>Your marks (${list.length}/${MAX_MAP_MARKS})</summary>
        ${list.length ? `<ul>${list.map((m) => `<li><i style="background:${m.colour}"></i><button type="button" class="map-link" data-pin-go="${m.id}">${esc(m.name)}</button><button type="button" class="map-x" data-pin-del="${m.id}" aria-label="Remove ${esc(m.name)}">×</button></li>`).join('')}</ul>`
        : `<p>Tap anywhere on the map to mark it: a pillar of light in its colour rises there in the world.${party?.on ? ' Your party sees your newest mark too.' : ' In a party, your party sees your newest mark too.'}</p>`}</details>` : ''}
      ${party?.on && party.lights().length ? `<details class="map-list" open><summary>Your party's lights (${party.lights().length})</summary>
        <ul>${party.lights().map((m) => `<li><i style="background:${m.colour}"></i><button type="button" class="map-link" data-party-go="${esc(m.id)}">${esc(m.name)}</button></li>`).join('')}</ul></details>` : ''}
      ${pins && owned && mapShowsBuildings() ? `<details class="map-list"><summary>Your buildings (${owned})</summary>
        <ul>${[...myHomeSpots(), ...built].map((b, i) => `<li><i class="built${b.fort ? ' fort' : ''}"></i><button type="button" class="map-link" data-built-go="${i}">${esc(b.name)}</button><small>${esc(xz(b))}</small></li>`).join('')}</ul></details>` : ''}
      ${pals && mapShowsFriends() ? `<details class="map-list"><summary>Friends on the map (${spots.length})</summary>
        ${spots.length ? `<ul>${spots.map((f) => `<li><i class="pal"></i><button type="button" class="map-link" data-pal-go="${esc(f.name)}">${esc(f.name)}</button><small>${esc(f.where || '')}</small></li>`).join('')}</ul>`
        : '<p>None of your friends are in the game right now, or they keep where they are hidden.</p>'}</details>` : ''}`;
  }
  // the survey timers in Your discoveries count down while the map is open (the rest of the list is left alone)
  if (know?.found) {
    const ticker = setInterval(() => {
      if (!cv.isConnected) { clearInterval(ticker); return; }
      const found = know.found();
      for (const el of listsEl?.querySelectorAll('[data-survey]') || []) {
        const w = WILD_LANDS.find((q) => q.id === el.dataset.survey);
        if (!w) continue;
        if (mayChart(found, w)) { drawLists(); return; } // (time is up: show the name box and buttons)
        el.textContent = surveyLabel(found, w);
      }
    }, 1000);
  }
  // the friends list changes as they move: redraw it when the names or places change
  let palsKey = '';
  if (pals) {
    const tick = setInterval(() => {
      if (!cv.isConnected) { clearInterval(tick); return; }
      const k = mapShowsFriends() ? pals.spots().map((f) => `${f.name}|${f.where}`).join(',') : 'off';
      if (k !== palsKey) { palsKey = k; const openNow = [...(listsEl?.querySelectorAll('details') || [])].map((d) => d.open); drawLists(); listsEl?.querySelectorAll('details').forEach((d, i) => { if (openNow[i] != null) d.open = openNow[i]; }); }
    }, 1000);
    if (mapShowsFriends()) pals.refresh();
  }
  toolsEl?.addEventListener('click', (e) => {
    const tool = e.target.closest('[data-map-tool]')?.dataset.mapTool;
    // Home: the map goes to your family's house, and a "Home" mark there leads you to it (a pillar of
    // light, a dot on the compass bar; it clears itself when you get there, like any mark)
    if (tool === 'home') {
      const fam = familyHomeSpot();
      if (!fam) return;
      centreOn(fam.x, fam.z, 1200); // (close enough to see the streets round it)
      const list = pins.list();
      const near = list.find((m) => Math.hypot(m.x - fam.x, m.z - fam.z) < 10);
      const who = fam.parents.length ? ` ${fam.parents.join(' and ')} live there.` : '';
      if (near) note(`Your family's house in ${fam.area}: follow your "${near.name}" mark.${who}`);
      else if (list.length >= MAX_MAP_MARKS) note(`Your family's house in ${fam.area} is the rose-red house.${who} (Your marks are full, so no pillar of light: remove one to get it.)`);
      else { pins.save([...list, { id: Math.random().toString(36).slice(2, 10), x: Math.round(fam.x * 10) / 10, z: Math.round(fam.z * 10) / 10, name: 'Home', colour: MARK_COLOURS[0] }]); note(`Your family's house in ${fam.area}: a pillar of light now stands over it.${who}`); }
    }
    if (tool === 'buildings') {
      view.buildings = !mapShowsBuildings(); saveView();
      const b = e.target.closest('button');
      b.setAttribute('aria-pressed', String(mapShowsBuildings())); b.textContent = `🏰 My buildings: ${mapShowsBuildings() ? 'ON' : 'OFF'}`;
      drawLists();
    }
    if (tool === 'friends') {
      view.friends = !mapShowsFriends(); saveView();
      const b = e.target.closest('button');
      b.setAttribute('aria-pressed', String(mapShowsFriends())); b.textContent = `👥 Friends: ${mapShowsFriends() ? 'ON' : 'OFF'}`;
      if (mapShowsFriends()) pals.refresh();
      drawLists();
    }
  });
  editEl?.addEventListener('input', (e) => {
    if (e.target.matches('[data-pin-name]') && picked) { const v = e.target.value.slice(0, MARK_NAME); change(picked, () => ({ name: v })); clearTimeout(editEl.t); editEl.t = setTimeout(drawLists, 300); }
  });
  editEl?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { picked = null; drawPinEdit(); drawLists(); } });
  editEl?.addEventListener('click', (e) => {
    const c = e.target.closest('[data-pin-colour]')?.dataset.pinColour;
    if (c && picked) { change(picked, () => ({ colour: c })); drawPinEdit(); drawLists(); return; }
    const act = e.target.closest('[data-pin-act]')?.dataset.pinAct;
    if (act === 'go' && picked) { const m = pins.list().find((q) => q.id === picked); if (m) warp(m.x, m.z); return; }
    if (act === 'share' && picked) { const m = pins.list().find((q) => q.id === picked); if (m) { party.share(m); drawPinEdit(); } return; }
    if (act === 'remove' && picked) { unshare(picked); pins.save(pins.list().filter((q) => q.id !== picked)); picked = null; drawPinEdit(); drawLists(); }
    if (act === 'done') { picked = null; drawPinEdit(); drawLists(); }
  });
  listsEl?.addEventListener('input', (e) => { if (e.target.matches('[data-isle-name]')) typed[e.target.dataset.isleName] = e.target.value; });
  listsEl?.addEventListener('click', (e) => {
    const isleGo = e.target.closest('[data-isle-go]')?.dataset.isleGo;
    if (isleGo) { const w = WILD_LANDS.find((q) => q.id === isleGo), at = toWorld(w.px, w.py); centreOn(at.x, at.z); view.zoom = Math.max(4, Math.min(view.zoom, 1000 / (w.r * 4))); saveView(); return; }
    const chartBtn = e.target.closest('[data-isle-chart]');
    if (chartBtn && !charting) {
      const id = chartBtn.dataset.isle;
      charting = true; note('The Cartographer is drawing it in…');
      const name = (typed[id] ?? know.charts()[id]?.name ?? know.found().names?.[id] ?? '').trim();
      know.chart(id, chartBtn.dataset.isleChart, name)
        .then((msg) => { delete typed[id]; charting = false; note(msg); paintKnown(performance.now()); drawLists(); })
        .catch((err) => { charting = false; note(err.message); fresh(); });
      return;
    }
    const go = e.target.closest('[data-pin-go]')?.dataset.pinGo;
    if (go) { const m = pins.list().find((q) => q.id === go); if (m) { centreOn(m.x, m.z); picked = m.id; drawPinEdit(); } return; }
    const del = e.target.closest('[data-pin-del]')?.dataset.pinDel;
    if (del) { unshare(del); pins.save(pins.list().filter((q) => q.id !== del)); if (picked === del) { picked = null; drawPinEdit(); } drawLists(); return; }
    const pg = e.target.closest('[data-party-go]')?.dataset.partyGo;
    if (pg) { const m = party?.lights().find((q) => q.id === pg); if (m) centreOn(m.x, m.z); return; }
    const qi = e.target.closest('[data-quest-go]')?.dataset.questGo;
    if (qi != null) { const m = marks[qi]; if (m) centreOn(m.x, m.z); return; }
    const bi = e.target.closest('[data-built-go]')?.dataset.builtGo;
    if (bi != null) { const b = [...myHomeSpots(), ...built][bi]; if (b) centreOn(b.x, b.z, 1200); return; }
    const pal = e.target.closest('[data-pal-go]')?.dataset.palGo;
    if (pal) { const f = pals.spots().find((q) => q.name === pal); if (f) centreOn(f.x, f.z); }
  });
  // the charts can change while you are away (someone charts a land, or a save lands late): fetch them again
  function fresh() { if (!know?.reload) { drawLists(); return; } know.reload().then(() => { paintKnown(performance.now()); drawLists(); }); }
  drawLists();
  fresh();
  requestAnimationFrame(frame);
}

// The round minimap in the corner: the real ground about 560 m across, north at the top,
// with N, E, S and W round the rim (the map never turns, so the letters stay put).
// `extra` = { pins: () => your marks, quests: () => where your quests send you, friends: () => your friends' spots (when shown), level: () => your level }
export function createMinimap(el, getPlayer, onOpen, extra = {}) {
  const SIZE = 240;          // canvas pixels
  const SPAN = 560;          // metres across the minimap
  el.innerHTML = `<canvas width="${SIZE}" height="${SIZE}" aria-hidden="true"></canvas><span class="mm-d mm-n">N</span><span class="mm-d mm-e">E</span><span class="mm-d mm-s">S</span><span class="mm-d mm-w">W</span>`;
  el.title = 'Open the world map (M)';
  el.addEventListener('click', onOpen);
  const cv = el.querySelector('canvas');
  const ctx = cv.getContext('2d');
  const ground = createTerrainPainter(96, 96); // 1200 m square, 12.5 m per cell
  const AREA = 1200;
  let asked = null;
  const places = placesWithPositions().filter((p) => !p.cave);
  let alive = true, last = 0;
  // a city's plan, drawn once at the minimap's scale and then copied in (drawing its thousand-odd
  // houses afresh 20 times a second was most of the minimap's cost, every frame you were in a city)
  const plans = new Map();
  const planOf = (pl, k) => {
    let c = plans.get(pl.id);
    if (!c) {
      const D = Math.ceil((CITY_R + 30) * 2 * k);
      c = document.createElement('canvas');
      c.width = c.height = D;
      drawCityPlan(c.getContext('2d'), pl, (x, z) => [D / 2 + (x - pl.x) * k, D / 2 + (z - pl.z) * k], k, 1, false);
      plans.set(pl.id, c);
    }
    return c;
  };

  // (drawn 20 times a second, not every frame: plenty for a map, and lighter on the game)
  function frame(t) {
    if (!alive) return;
    const p = t - last >= 50 && getPlayer();
    if (p && !el.hidden) {
      last = t;
      if (!asked || Math.abs(p.x - (asked.x0 + AREA / 2)) > 240 || Math.abs(p.z - (asked.z0 + AREA / 2)) > 240) {
        const cx = Math.round(p.x / 50) * 50, cz = Math.round(p.z / 50) * 50;
        asked = { x0: cx - AREA / 2, z0: cz - AREA / 2, x1: cx + AREA / 2, z1: cz + AREA / 2 };
        ground.want(asked);
      }
      ground.step(5);
      const k = SIZE / SPAN; // canvas pixels per metre
      const at = (x, z) => [SIZE / 2 + (x - p.x) * k, SIZE / 2 + (z - p.z) * k];
      const sx = (x) => SIZE / 2 + (x - p.x) * k, sy = (z) => SIZE / 2 + (z - p.z) * k; // (the same, with no list made: for the long lists of places, 20 times a second)
      ctx.clearRect(0, 0, SIZE, SIZE);
      ctx.save();
      ctx.beginPath(); ctx.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 2, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = '#2b3a2a'; ctx.fillRect(0, 0, SIZE, SIZE);
      ground.draw(ctx, (g) => [...at(g.x0, g.z0), (g.x1 - g.x0) * k, (g.z1 - g.z0) * k]);
      // in or near a city: its plan
      const know = extra.know || null;
      for (const pl of places) if (pl.city && named(know, pl) && (pl.x - p.x) ** 2 + (pl.z - p.z) ** 2 < (CITY_R + SPAN / 2) ** 2) { const c = planOf(pl, k), [x, y] = at(pl.x, pl.z); ctx.drawImage(c, x - c.width / 2, y - c.height / 2); }
      ctx.font = '600 11px Cinzel, Georgia, serif'; ctx.textAlign = 'center';
      for (const pl of places) {
        const x = sx(pl.x), y = sy(pl.z);
        if (x < -40 || y < -20 || x > SIZE + 40 || y > SIZE + 20) continue;
        const known = named(know, pl);
        ctx.fillStyle = known ? '#8a1f1a' : '#7a4ac8'; ctx.strokeStyle = '#fff4d8'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        if (!known) continue;
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)'; ctx.strokeText(pl.name, x, y - 8);
        ctx.fillStyle = '#f5ebd0'; ctx.fillText(pl.name, x, y - 8);
      }
      for (const hb of HARBOURS) {
        const x = sx(hb.x), y = sy(hb.z);
        if (x < -40 || y < -20 || x > SIZE + 40 || y > SIZE + 20) continue;
        anchorMark(ctx, x, y, 7);
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)'; ctx.strokeText(hb.name, x, y - 11);
        ctx.fillStyle = '#cfe6ff'; ctx.fillText(hb.name, x, y - 11);
      }
      // the Butcher on each farm near you (meat)
      for (const f of allFarms()) {
        if (Math.abs(f.x - p.x) > SPAN / 2 + 30 || Math.abs(f.z - p.z) > SPAN / 2 + 30) continue;
        const b = butcherOf(f), [x, y] = at(b.x, b.z);
        butcherMark(ctx, x, y, 6);
        ctx.font = '600 11px Cinzel, Georgia, serif';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)'; ctx.strokeText('Salvager', x, y - 10);
        ctx.fillStyle = '#c0f0ff'; ctx.fillText('Salvager', x, y - 10);
      }
      for (const m of siteMarks()) {
        const x = sx(m.x), y = sy(m.z);
        if (x < -40 || y < -40 || x > SIZE + 40 || y > SIZE + 40) continue;
        const how = siteShows(know, m);
        if (!how) continue;
        if (how === 'ring') { const r = denRing(m.x, m.z); denMark(ctx, ...at(r.x, r.z), r.r * k); continue; }
        siteMark(ctx, x, y, m.kind, m.lv, extra.level?.(), 0.8);
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)'; ctx.strokeText(m.name, x, y - 12);
        ctx.fillStyle = '#f5ebd0'; ctx.fillText(m.name, x, y - 12);
      }
      for (const v of know?.dens() || []) {
        if (seesAll(know)) { const [x, y] = at(v.x, v.z); siteMark(ctx, x, y, 'camp', villageLevel(v), extra.level?.(), 0.8); continue; }
        const r = denRing(v.x, v.z), [x, y] = at(r.x, r.z); if (x > -40 && y > -40 && x < SIZE + 40 && y < SIZE + 40) denMark(ctx, x, y, r.r * k);
      }
      // your marks and your friends; ones beyond the edge sit on the rim, pointing the way
      const rim = (x, z) => {
        let [cx, cy] = at(x, z);
        const dx = cx - SIZE / 2, dy = cy - SIZE / 2, d = Math.hypot(dx, dy), max = SIZE / 2 - 12;
        if (d > max) { cx = SIZE / 2 + (dx / d) * max; cy = SIZE / 2 + (dy / d) * max; }
        return [cx, cy, d > max];
      };
      // what you own, in gold: your land plots and your houses
      for (const q of extra.plots?.() || []) {
        const [x, y] = at(q.ix * PLOT, q.iz * PLOT), w = Math.max(3, PLOT * k);
        if (x < -w || y < -w || x > SIZE || y > SIZE) continue;
        ctx.fillStyle = 'rgba(232, 178, 40, 0.55)'; ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 1.5;
        ctx.fillRect(x, y, w, w); ctx.strokeRect(x, y, w, w);
      }
      if (mapShowsBuildings()) { // (your buildings: the ones beyond the edge sit on the rim, pointing the way)
        for (const hm of myHomeSpots()) { const [x, y, edge] = rim(hm.x, hm.z); homeMark(ctx, x, y, edge ? 5 : 6); }
        for (const b of builtOn(extra.plots?.())) { const [x, y, edge] = rim(b.x, b.z); builtMark(ctx, x, y, edge ? 5 : 6, b.fort); }
      }
      const fam = familyHomeSpot(); // (your family's house: on the rim when it is far, pointing the way home)
      if (fam) { const [x, y, edge] = rim(fam.x, fam.z); familyMark(ctx, x, y, edge ? 6 : 7); }
      for (const m of [...(extra.pins?.() || []), ...(extra.party?.() || [])]) { const [x, y, edge] = rim(m.x, m.z); drawPin(ctx, x, y + 7, m.colour, edge ? '' : m.name, 0.7); }
      for (const m of extra.quests?.() || []) { const [x, y, edge] = rim(m.x, m.z); questMark(ctx, x, y, edge ? '' : m.name, edge ? 0.7 : 0.8, t); } // (a far one on the rim, pointing the way)
      for (const g of extra.rifts?.() || []) { const [x, y, edge] = rim(g.x, g.z); riftMark(ctx, x, y, g, edge ? 0.6 : 0.8); } // (every open Gate: a far one sits on the rim, pointing the way)
      for (const g of extra.marching?.() || []) { const [x, y, edge] = rim(g.at.x, g.at.z); marchMark(ctx, x, y, g, edge ? 0.6 : 0.8); }
      if (mapShowsFriends()) for (const f of extra.friends?.() || []) { const [x, y, edge] = rim(f.x, f.z); drawFriend(ctx, x, y, edge ? { ...f, name: '' } : f, 0.75); }
      drawMe(ctx, SIZE / 2, SIZE / 2, p.heading, 9, t);
      ctx.restore();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return { stop() { alive = false; el.innerHTML = ''; } };
}
