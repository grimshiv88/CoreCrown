// Forging at the anvil: the rules of the hammer work (the window that plays it is forgeui.js).
//
// A hot billet lies on the anvil, cut into SEGMENTS slices along its length; each slice has a
// thickness (1 = the raw bar). Every piece has a shape to reach: a thickness for each slice. The
// smith aims a blow at a slice and picks its weight:
//  - a light hit moves a little metal, and lands true;
//  - a strong hit moves three times as much, but less exactly.
// Metal hammered too thin can't be put back. The billet cools as it is worked: cold metal barely
// moves and cracks under the hammer, so it goes back in the fire (the first few heats are free,
// later ones burn metal away). A quench sets the temper: water bites harder (a better temper at
// best, but a narrow moment to catch), oil is gentler (easier, but never as good). Last comes the wheel: a
// light or a heavy grind brings the piece up to keen, but grinding heats it (dip it before it
// scorches), grinding past keen can't be undone, and the burr it raises is stropped off.
//
// The smith's skill is what they can see: a gold outline of the finished piece. A new smith sees
// a wide, wavering band; a master sees a hairline, and marks on each slice once it is right.
// How well the piece matches its true shape (plus the temper and the finish, less any cracks and
// burnt metal) is its quality, and that changes how strong it is for good.

export const SEGMENTS = 12;
export const START_THICK = 1;
export const HITS = { light: { move: 0.04, cool: 0.02, wobble: 0.25 }, strong: { move: 0.13, cool: 0.045, wobble: 1 } };
export const SPREAD = 0.35;        // how much of a blow the slices on either side take
export const COLD = 0.3;           // below this heat the metal is too cold to work
export const COOL_PER_SECOND = 0.014;
export const FREE_HEATS = 4;       // times back in the fire that cost nothing
export const TOLERANCE = 0.02;     // a slice this close to its shape is right

// Quality of a made piece, worst first. `q` is what a bag entry stores (plain pieces store nothing).
export const QUALITIES = [
  { q: -1, name: 'Flawed', min: 0, mult: 0.88, color: '#a8a096' },
  { q: 0, name: 'Plain', min: 50, mult: 1, color: '#d9d2c0' },
  { q: 1, name: 'Fine', min: 74, mult: 1.08, color: '#8fd47a' },
  { q: 2, name: 'Superior', min: 87, mult: 1.16, color: '#6ab4ff' },
  { q: 3, name: 'Masterwork', min: 95, mult: 1.25, color: '#ffc94a' },
];
export const qualityOf = (q) => QUALITIES.find((x) => x.q === (q || 0)) || QUALITIES[1];
export const qualityFor = (score) => [...QUALITIES].reverse().find((x) => score >= x.min);
// a piece's stat with its quality counted in
export const withQuality = (value, q) => (q ? Math.round(value * qualityOf(q).mult) : value);
// its name with the quality in front ("Fine Iron Sword"); plain pieces keep their own name
export const qualityName = (name, q) => (q ? `${qualityOf(q).name} ${name}` : name);

// An inlay a Blacksmith sets into a weapon they have just forged, paid for in ore. `inl` is what a
// bag entry stores. Silver is the metal monsters fear, so it makes the weapon a little stronger;
// gold is soft and only for show, but the piece is worth far more when it is sold.
export const INLAYS = {
  silver: { name: 'Silver', ore: 'silver_ore', n: 3, power: 1.04, worth: 1.15, text: '4% stronger: monsters fear silver' },
  gold: { name: 'Gold', ore: 'gold_ore', n: 2, power: 1, worth: 1.5, text: 'worth half as much again when sold' },
  // the island stones (found on no continent: see ISLE_GOODS in goods.mjs)
  emberglass: { name: 'Emberglass', ore: 'emberglass', n: 2, power: 1.07, worth: 1.3, text: '7% stronger: the glass edge bites deep' },
  rime_crystal: { name: 'Rime Crystal', ore: 'rime_crystal', n: 2, power: 1.05, worth: 1.4, text: '5% stronger and worth more when sold' },
  bog_amber: { name: 'Bog Amber', ore: 'bog_amber', n: 2, power: 1.02, worth: 1.7, text: '2% stronger, and worth much more when sold' },
  fire_opal: { name: 'Fire Opal', ore: 'fire_opal', n: 1, power: 1, worth: 2.2, text: 'for show: worth more than twice as much when sold' },
};
export const inlayOf = (inl) => INLAYS[inl] || null;

// A Blacksmith can name a weapon they forge. The name is checked with the chat's bad-word filter
// before it is kept; this only tidies it and says whether its letters are allowed.
export const NAME_MAX = 20;
export const tidyName = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
export const nameShape = (s) => /^[\p{L}\p{N}][\p{L}\p{N} '-]*$/u.test(s);

// The make of a weapon, chosen before the work starts: a heavy make is left thicker, hits harder
// and swings slower; a light make is drawn thinner, hits softer and swings quicker. `w` is what a
// bag entry stores (a balanced piece stores nothing). `speed` multiplies the seconds per swing.
export const MAKES = [
  { w: -1, id: 'light', name: 'Light', thick: 0.86, power: 0.92, speed: 0.9, text: 'quicker swings, softer hits' },
  { w: 0, id: 'balanced', name: 'Balanced', thick: 1, power: 1, speed: 1, text: 'the piece as it is known' },
  { w: 1, id: 'heavy', name: 'Heavy', thick: 1.14, power: 1.08, speed: 1.1, text: 'harder hits, slower swings' },
];
export const makeOf = (w) => MAKES.find((m) => m.w === (w || 0)) || MAKES[1];

// The shape each kind of piece is hammered to: thickness at points along the bar (0 = the grip or
// rim end, 1 = the tip), joined smoothly into one value per slice.
const SHAPES = {
  sword: [[0, 0.2], [0.14, 0.2], [0.2, 0.62], [0.55, 0.52], [0.82, 0.4], [1, 0.1]],
  dagger: [[0, 0.22], [0.26, 0.22], [0.34, 0.6], [0.7, 0.42], [1, 0.08]],
  axe: [[0, 0.24], [0.45, 0.24], [0.6, 0.4], [0.78, 0.8], [0.92, 0.9], [1, 0.55]],
  spear: [[0, 0.26], [0.4, 0.22], [0.52, 0.3], [0.7, 0.62], [0.86, 0.4], [1, 0.08]],
  mace: [[0, 0.22], [0.5, 0.22], [0.62, 0.5], [0.8, 0.88], [0.94, 0.7], [1, 0.4]],
  club: [[0, 0.2], [0.3, 0.26], [0.6, 0.5], [0.85, 0.78], [1, 0.6]],
  staff: [[0, 0.3], [0.2, 0.22], [0.5, 0.28], [0.74, 0.22], [0.88, 0.5], [1, 0.3]],
  head: [[0, 0.3], [0.2, 0.62], [0.5, 0.8], [0.8, 0.62], [1, 0.3]],
  body: [[0, 0.5], [0.18, 0.78], [0.5, 0.6], [0.82, 0.78], [1, 0.5]],
  legs: [[0, 0.6], [0.3, 0.5], [0.5, 0.66], [0.7, 0.44], [1, 0.34]],
  feet: [[0, 0.5], [0.3, 0.4], [0.62, 0.52], [0.86, 0.7], [1, 0.3]],
  shield: [[0, 0.24], [0.25, 0.56], [0.5, 0.86], [0.75, 0.56], [1, 0.24]],
};
// where the grip ends and the blade (or head) begins, 0..1 along the bar
export const gripEnd = (it) => SHAPES[shapeKind(it)][1][0];
export const shapeKind = (it) => (it.kind === 'weapon' ? (SHAPES[it.type] ? it.type : 'sword') : (SHAPES[it.slot] ? it.slot : 'body'));
// A weapon's blade profile, picked with its make: the same piece hammered to another outline. Each
// bends the shape along the working part only (from `from` on; the grip end is never touched):
// `belly` swells or thins the middle, `tip` the last third, `base` the shoulder by the guard.
export const PROFILES = [
  { id: 'straight', name: 'Straight', text: 'even width, the classic line', belly: 0, tip: 0, base: 0 },
  { id: 'leaf', name: 'Leaf', text: 'swells past the middle: deep cuts', belly: 0.16, tip: -0.1, base: -0.08 },
  { id: 'taper', name: 'Tapered', text: 'narrows to a long point: thrusts', belly: -0.06, tip: -0.22, base: 0.06 },
  { id: 'broad', name: 'Broad', text: 'wide to the tip: heavy chops', belly: 0.08, tip: 0.18, base: 0.1 },
];
export const profileOf = (p) => PROFILES[p] || PROFILES[0];
export function shapeFor(it, p = 0) {
  const pts = SHAPES[shapeKind(it)], pr = profileOf(it.kind === 'weapon' ? p : 0);
  const from = pts[1][0];
  return Array.from({ length: SEGMENTS }, (_, i) => {
    const x = i / (SEGMENTS - 1);
    const k = Math.max(1, pts.findIndex(([px]) => px >= x));
    const [x0, y0] = pts[k - 1], [x1, y1] = pts[k];
    const f = Math.min(1, Math.max(0, (x - x0) / (x1 - x0 || 1)));
    const v = y0 + (y1 - y0) * f * f * (3 - 2 * f);
    if (x <= from) return v;
    const u = (x - from) / (1 - from); // 0 at the shoulder, 1 at the tip
    const bend = pr.base * Math.max(0, 1 - u * 3) + pr.belly * Math.sin(Math.PI * Math.min(1, u * 1.25)) + pr.tip * Math.max(0, u * 1.5 - 0.5);
    return Math.max(0.06, v * (1 + bend));
  });
}

// The metals a piece can be forged from, and how each behaves under the hammer (placeholder
// numbers, for the owner to tune): `soft` how much metal a blow moves, `cools` how fast it loses
// heat, `hard` how keen an edge it holds (and how readily it cracks cold), `tough` how well it takes
// knocks without chipping, `dense` how heavy it is. 1 is plain iron.
export const METALS = {
  copper_ore: { name: 'Copper', soft: 1.25, cools: 1.2, hard: 0.55, tough: 0.8, dense: 1.05 },
  scrap_metal: { name: 'Scrap steel', soft: 0.95, cools: 1.05, hard: 0.9, tough: 0.75, dense: 1 },
  iron_ore: { name: 'Iron', soft: 1, cools: 1, hard: 1, tough: 1, dense: 1 },
  silver_ore: { name: 'Silver', soft: 1.15, cools: 0.9, hard: 0.9, tough: 0.95, dense: 1.12 },
  gold_ore: { name: 'Gold', soft: 1.3, cools: 0.85, hard: 0.8, tough: 0.9, dense: 1.3 },
  ruby: { name: 'Ruby steel', soft: 0.85, cools: 1, hard: 1.2, tough: 0.9, dense: 0.95 },
  dragonite: { name: 'Dragonite', soft: 0.8, cools: 0.75, hard: 1.25, tough: 1.2, dense: 1 },
  diamond: { name: 'Diamond steel', soft: 0.7, cools: 1.1, hard: 1.4, tough: 0.85, dense: 0.9 },
  orichalcum: { name: 'Orichalcum', soft: 0.9, cools: 0.7, hard: 1.35, tough: 1.3, dense: 0.95 },
};
export const metalOf = (m) => METALS[m] || METALS.iron_ore;

// Smith's hammers. The hammer in hand changes every blow: `true` how near the aim it lands (lower is
// truer), `head` how much metal a strong blow moves, `marks` how rough a face it leaves on the
// steel (a worn, uneven face pits the metal, seen on the finished piece). Without one of these in the
// bag the smith borrows the forge's old hammer.
export const HAMMERS = {
  forge_hammer: { name: 'Borrowed forge hammer', true: 1.35, head: 0.9, marks: 0.9 },
  rough_hammer: { name: 'Rough Hammer', true: 1.15, head: 1, marks: 0.65 },
  iron_hammer: { name: 'Iron Hammer', true: 1, head: 1.05, marks: 0.4 },
  steel_hammer: { name: 'Steel Hammer', true: 0.8, head: 1.1, marks: 0.2 },
  master_hammer: { name: "Master's Hammer", true: 0.6, head: 1.18, marks: 0.05 },
};
export const hammerOf = (h) => HAMMERS[h] || HAMMERS.forge_hammer;
// the best hammer among the bag's item ids
export const bestHammer = (has) => ['master_hammer', 'steel_hammer', 'iron_hammer', 'rough_hammer'].find((h) => has(h)) || 'forge_hammer';
// a strong arm moves more metal with a strong blow (Strength 0..400 gives up to a quarter more)
export const armOf = (str) => 1 + Math.min(0.25, Math.max(0, Number(str) || 0) / 1600);

// Numbers that repeat from a seed: the server gives each forging its own seed and replays the work
// with it, so the game and the server get exactly the same piece from the same blows.
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// How clearly a smith sees the outline, 0.25 (a beginner at a piece they have only just learned)
// to 1 (a master): it grows with their level, and with how far past the piece's own level they are.
export function clarity(level, need = 1) {
  const skill = Math.min(1, Math.log(1 + level) / Math.log(501));
  const practice = Math.min(1, Math.max(0, level - need) / (20 + need));
  return Math.min(1, 0.2 + 0.45 * skill + 0.35 * practice);
}

// One forging. `rand` gives numbers in [0, 1).
// `tools`: { metal, hammer, str, p } (the metal used, the hammer in hand, the smith's Strength and
// the blade profile, and `eye`: how much clearer a Living Legend's art makes the outline for this kind
// of piece, data/smiths.mjs artEye); left out, it is plain iron, the forge's own hammer and a Straight blade.
export function newForging(it, level, need = 1, rand = Math.random, w = 0, tools = {}) {
  const c = Math.min(1, clarity(level, need) + (tools.eye || 0));
  const target = shapeFor(it, tools.p || 0).map((v) => Math.min(0.95, v * makeOf(w).thick));
  // what the smith is shown: the true shape, off by a waver that shrinks with skill
  const waver = (1 - c) * 0.15;
  const shown = target.map((v) => Math.min(0.97, Math.max(0.05, v + (rand() * 2 - 1) * waver)));
  return {
    item: it.id, w, p: tools.p || 0, clarity: c, target, shown,
    metal: METALS[tools.metal] ? tools.metal : 'iron_ore', hammer: HAMMERS[tools.hammer] ? tools.hammer : 'forge_hammer', arm: armOf(tools.str),
    // light and strong blows, and strong blows on cold metal (they strain it: see `stress`)
    light: 0, strong: 0, coldStrong: 0,
    band: 0.012 + (1 - c) * 0.1,   // half-width of the outline as drawn
    bar: target.map(() => START_THICK),
    heat: 1, heats: 0, hits: 0, cracks: 0, temper: null, done: false,
    // the wheel: how keen the piece is (0..1), where the smith believes keen lies, the heat of
    // the grinding, the burr left on it, and whether it was scorched
    edge: { sharp: 0, shown: KEEN + (rand() * 2 - 1) * (1 - c) * 0.07, heat: 0, burr: 0, scorched: false, finish: null },
  };
}

// Time passing at the anvil: the billet cools
export function cool(f, seconds) { if (!f.done) f.heat = Math.max(0, f.heat - seconds * COOL_PER_SECOND * metalOf(f.metal).cools); }

// One blow on slice `i`. Returns { moved, cold, cracked } for the window to show.
export function strike(f, i, kind, rand = Math.random) {
  const h = HITS[kind];
  if (f.done || !h || !(i >= 0 && i < SEGMENTS)) return null;
  const cold = f.heat < COLD, strong = kind === 'strong';
  const metal = metalOf(f.metal), hammer = hammerOf(f.hammer);
  // an unsure hand: the less skilled the smith, the more a blow's weight varies (strong hits most);
  // a true hammer lands nearer the aim, a worn one wanders
  const sway = 1 + (rand() * 2 - 1) * (0.05 + (1 - f.clarity) * 0.4) * h.wobble * hammer.true;
  // soft metal moves more; a heavy head and a strong arm move more with a strong blow
  const moved = h.move * sway * (cold ? 0.3 : 0.55 + 0.45 * f.heat) * metal.soft * (strong ? hammer.head * f.arm : 1);
  for (const [k, share] of [[i, 1], [i - 1, SPREAD], [i + 1, SPREAD]]) {
    if (k >= 0 && k < SEGMENTS) f.bar[k] = Math.max(0.03, f.bar[k] - moved * share);
  }
  // hard metal cracks more readily when it is struck cold
  const cracked = cold && (strong || rand() < 0.4 * metal.hard);
  if (cracked) f.cracks += strong ? 2 : 1;
  if (strong) { f.strong += 1; if (cold) f.coldStrong += 1; } else f.light += 1;
  f.heat = Math.max(0, f.heat - h.cool);
  f.hits += 1;
  return { moved, cold, cracked };
}

// Back into the fire. The first FREE_HEATS are free; after that each one burns a little metal away.
export function reheat(f) {
  if (f.done) return false;
  f.heats += 1;
  f.heat = 1;
  return true;
}
export const burnt = (f) => Math.max(0, f.heats - FREE_HEATS);

// The quench: `at` is where the needle stopped, 0..1; the sweet spot is the middle, wider for a
// more skilled smith. Sets the temper, best to worst, by how far off the plunge was.
export const BATHS = { water: { name: 'Water', zone: 0.75, temper: [6, 2, 0, -3, -6] }, oil: { name: 'Oil', zone: 1.35, temper: [3, 2, 0, -1, -3] } };
export const quenchZone = (f, bath) => (0.07 + f.clarity * 0.1) * BATHS[bath].zone;
export function quench(f, at, bath = 'water') {
  const off = Math.abs(at - 0.5), zone = quenchZone(f, bath), t = BATHS[bath].temper;
  f.temper = off <= zone / 2 ? t[0] : off <= zone ? t[1] : off <= zone * 2 ? t[2] : off <= zone * 3 ? t[3] : t[4];
  f.done = true;
  return f.temper;
}

// ---------- the wheel ----------
export const KEEN = 0.8;            // how keen a finished piece should be
export const GRINDS = { light: { rate: 0.2, heat: 0.14 }, heavy: { rate: 0.55, heat: 0.5 } };
export const keenBand = (f) => 0.03 + f.clarity * 0.03;
// Grinding for `seconds`: keener, hotter, and more burr. Returns true if it scorched just now.
export function grind(f, kind, seconds) {
  const g = GRINDS[kind], e = f.edge;
  if (!f.done || e.finish != null || !g) return false;
  e.sharp = Math.min(1, e.sharp + g.rate * seconds);
  e.burr = Math.min(1, e.burr + g.rate * seconds * 0.9);
  e.heat += g.heat * seconds;
  if (e.heat < 1 || e.scorched) { e.heat = Math.min(1, e.heat); return false; }
  e.scorched = true; e.heat = 1;
  return true;
}
// off the wheel the piece cools slowly; a dip in the trough cools it at once
export function rest(f, seconds) { f.edge.heat = Math.max(0, f.edge.heat - seconds * 0.06); }
export function dip(f) { f.edge.heat = 0; }
// one pass on the strop takes off a third of the burr
export function strop(f) { f.edge.burr = Math.max(0, f.edge.burr - 0.34); }
// The finish, -8 to +5: keen but not past it, cool, and the burr stropped off
export function finishEdge(f) {
  const e = f.edge, d = e.sharp - KEEN, band = keenBand(f);
  const keen = Math.abs(d) <= band ? 4 : Math.abs(d) <= band * 2.5 ? 1 : d > 0 ? -4 : d > -0.3 ? -1 : -3;
  e.finish = keen + (e.burr < 0.05 ? 1 : e.burr > 0.4 ? -2 : 0) - (e.scorched ? 3 : 0);
  // what the smith is told went wrong, worst first
  e.word = e.scorched ? 'Scorched on the wheel' : d > band * 2.5 ? 'Ground too far' : d < -band * 2.5 ? 'Left dull' : e.burr > 0.4 ? 'Burr left on' : null;
  return e.finish;
}

// How right one slice is, 0..1 (too thin counts for more than too thick: it can't be mended)
const sliceScore = (have, want) => {
  const d = have - want, off = Math.max(0, Math.abs(d) - TOLERANCE) * (d < 0 ? 1.6 : 1);
  return Math.max(0, 1 - off / 0.15);
};
export const sliceRight = (f, i) => Math.abs(f.bar[i] - f.target[i]) <= TOLERANCE;
// The piece's score out of 100, and what it is made of
export function score(f) {
  const shape = (f.bar.reduce((s, v, i) => s + sliceScore(v, f.target[i]), 0) / SEGMENTS) * 100;
  const finish = f.edge.finish || 0;
  const total = Math.max(0, Math.min(100, Math.round(shape + (f.temper || 0) + finish - f.cracks * 2 - burnt(f) * 4)));
  return { shape: Math.round(shape), temper: f.temper || 0, finish, word: f.edge.word || null, cracks: f.cracks, burnt: burnt(f), total, quality: qualityFor(total) };
}
