// The Codex: one searchable list of everything a traveller can look up, built straight from the
// game's own rules (public/js/data), so it never falls out of step with the game.
//
// Left out on purpose: what a character evolves or advances into, Unique Skills, cults and the
// Dark Side, the Monster Kings' powers, where lairs and hidden caves lie, and anything the game
// marks `hidden` or `dark`. Players find those out by playing.
import { ITEMS, RANKS, MARKETS, EFFECTS, RECIPES, SMELT, SMELT_SCRAP, BREWS, TAXIDERMY, sellPrice, weaponReach, marketStock, effectText, forgeCost, isDesign, ORDER, forgeLevel, workshopLevel, brewCost, brewHerbs, brewSeconds } from '../../js/data/items.mjs';
import { MERGES } from '../../js/data/merges.mjs';
import { withKeys } from '../../js/data/controls.mjs';
import { CROPS } from '../../js/data/crops.mjs';
import { itemInfo, ITEM_GROUPS, ITEM_SOURCES } from '../../js/data/itemfilter.mjs';
import { SKILLS, SKILL_CATEGORIES, SKILL_RANKS, SKILL_SHAPES, skillCategory, skillClasses, skillDetails, rankInfo } from '../../js/data/skills.mjs';
import { SPELLS, spellRank, spellCategory, spellText } from '../../js/data/spells.mjs';
import { RACES, CLASSES, CLASS_GUIDE, STAT_NAMES, MAIN_STATS } from '../../js/data/game-data.mjs';
import { ANIMALS } from '../../js/data/animals.mjs';
import { BEASTS } from '../../js/data/beasts.mjs';
import { CASTLES } from '../../js/data/kings.mjs';
import { BODYGUARDS } from '../../js/data/hire.mjs';
import { PARENT_JOBS } from '../../js/data/birth.mjs';
import { REGIONS, SECTIONS, PLACES } from '../../js/data/world-layout.mjs';
import { WONDERS } from '../../js/data/wonders.mjs';
import { CONTROLS, CATEGORIES as CONTROL_TABS, keyName } from '../../js/data/controls.mjs';
import { moneyWords } from '../../js/data/money.mjs';
import { WILD_MONSTERS, MONSTER_LANDS, PEOPLE, TEMPERS } from './lore.js';
import { tankCost, TANK_MAX, TANK_ELEMENTS, TANK_ICON, TANK_COLOR, SOURCES, BOTTLE_ITEMS } from '../../js/data/tank.mjs';
import { PICTURES } from './item-pictures.js';

export const CATEGORIES = [
  { id: 'weapons', name: 'Weapons', one: 'Weapon' },
  { id: 'armour', name: 'Armour', one: 'Armour' },
  { id: 'items', name: 'Items', one: 'Item' },
  { id: 'elements', name: 'Elements', one: 'Element' },
  { id: 'spells', name: 'Element Arts', one: 'Element Art' },
  { id: 'skills', name: 'Skills', one: 'Skill' },
  { id: 'races', name: 'Races', one: 'Race' },
  { id: 'classes', name: 'Classes', one: 'Class' },
  { id: 'creatures', name: 'Creatures', one: 'Creature' },
  { id: 'people', name: 'People', one: 'Person' },
  { id: 'places', name: 'Places', one: 'Place' },
  { id: 'moves', name: 'Moves and controls', one: 'Control' },
];
const LETTERS = SKILL_RANKS.map((r) => r.id);
// one colour scale for both kinds of rank: Basic to Mythic for gear, F to SSS for skills and spells
const letterColour = (letter) => RANKS[Math.min(RANKS.length - 1, Math.round((LETTERS.indexOf(letter) / (LETTERS.length - 1)) * (RANKS.length - 1)))].color;
const gearRank = (i) => ({ name: RANKS[i].name, colour: RANKS[i].color, order: i });
const letterRank = (letter) => ({ name: `${letter}-Rank`, colour: letterColour(letter), order: LETTERS.indexOf(letter) });

const regionName = Object.fromEntries(REGIONS.map((r) => [r.id, r.name]));
const lands = (ids) => (ids || []).map((id) => regionName[id]).filter(Boolean).join(', ');
const className = (id) => CLASSES[id]?.name;
const shown = (o) => o && !o.hidden && !o.dark;
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const ref = (cat, id) => `${cat}/${id}`;

// anything whose own words speak of these stays out, whatever kind of thing it is
const SECRET = /\bcult|dark side|\bpact\b|unique skill|\badmin/i;
const entries = [];
const byKey = new Map();
// facts: [label, value] rows (empty ones are dropped); links: [label, [entry keys]];
// facets: { 'Source': ['Sold in shops'] }, what the page's extra filters offer for this entry;
// level and price are numbers to sort by; makes: the ways it is made (see waysToMake)
function add(cat, id, e) {
  if (SECRET.test(`${e.name} ${e.text} ${e.more || ''}`)) return;
  const entry = {
    key: ref(cat, id), cat, id, icon: '', pic: null, spec: '', el: null, secret: false, kind: '', rank: null, text: '', more: '', tags: [], links: [], facets: {}, level: null, price: null, makes: [], ...e,
    facts: (e.facts || []).filter(([, v]) => v !== null && v !== undefined && v !== ''),
  };
  entries.push(entry);
  byKey.set(entry.key, entry);
}

// ---------- items ----------
const itemCat = (it) => (it.kind === 'weapon' ? 'weapons' : it.kind === 'armour' ? 'armour' : 'items');
// the catalogue card's picture: the game's own item picture, made once by tools/sitepics/make.js
export const picture = (id) => { const base = ITEMS[id]?.base || id; return PICTURES.has(base) ? `media/items/${base}.webp` : null; };
const itemKey = (id) => (ITEMS[id] && ITEMS[id].kind !== 'stone' ? ref(itemCat(ITEMS[id]), id) : null);
const groupName = Object.fromEntries(ITEM_GROUPS.map((g) => [g.id, g.name]));
const soldAt = {};
for (const id of Object.keys(MARKETS)) {
  // (level 1000 stock: everything the market ever sells)
  for (const item of marketStock(id, 1000)) (soldAt[item] ||= []).push(id);
}

// How a thing is made, from the game's own crafting rules: [{ title, note, needs: [[item id, how many]],
// coins, pairs: [[item id, item id]] }]. `needs` are all needed together; `pairs` are either-or.
const mergedFrom = {};
for (const [pair, m] of MERGES) if (m.kind === 'new') (mergedFrom[m.makes] ||= []).push(pair.split('|'));
const cookedFrom = {}, grownFrom = {};
for (const [id, it] of Object.entries(ITEMS)) if (it.raw) cookedFrom[it.raw] = id;
for (const c of Object.values(CROPS)) grownFrom[c.gives] = c;
function waysToMake(id, it) {
  const ways = [];
  const atForge = forgeLevel(id), atAnvil = workshopLevel(id);
  if (Number.isFinite(atAnvil)) {
    const own = !Number.isFinite(atForge);
    ways.push({
      title: 'Forged by a Blacksmith', needs: forgeCost(it).needs,
      note: `A Blacksmith of level ${atAnvil} or higher forges it${own ? ' at an anvil of their own, built on their land' : ' at any forge'}. ${it.ore ? '' : 'A better metal than the one listed makes the piece stronger. '}How well the hammer work goes decides its quality.`,
    });
  }
  // (the same rule as the game's own made-to-order form: progress.js, order)
  if (isDesign(it)) ways.push({ title: 'Made to order by a city smith', note: `Any class can ask a smith at a market with a forge for this design, at any rank up to ${RANKS[ORDER.maxRank].name} and any level of that rank up to ${ORDER.ahead} above their own. The price is fair for the level asked: all coins, or fewer coins with the materials brought.` });
  if (mergedFrom[id]) ways.push({ title: 'Merged at a smithy', pairs: mergedFrom[id], note: 'A Blacksmith melts two pieces of the same kind into this one. Any one of these pairs makes it. Merging costs coins, and monster parts for the higher ranks.' });
  const byHand = RECIPES.find((r) => r.makes === id);
  if (byHand) ways.push({ title: 'Made by hand', needs: byHand.needs, note: 'Anyone can make it from what they carry, from the bag.' });
  if (id === SMELT.makes) ways.push({ title: 'Smelted at a forge', needs: [[SMELT.ore, SMELT.n], [SMELT.fuel, 1]], note: 'A Blacksmith smelts it at a forge.' });
  if (id === SMELT_SCRAP.makes) ways.push({ title: 'Smelted from wreck scrap', needs: [[SMELT_SCRAP.ore, SMELT_SCRAP.n], [SMELT_SCRAP.fuel, 1]], note: 'A Blacksmith smelts it at a forge.' });
  if (BREWS.includes(id)) ways.push({ title: 'Mixed by a Medicine Maker', needs: [['herb', brewHerbs(id)]], coins: brewCost(id), note: `Only the Medicine Maker class mixes. It takes ${brewSeconds(id)} seconds.` });
  if (cookedFrom[id]) ways.push({ title: 'Recharged over a campfire', needs: [[cookedFrom[id], 1]], note: 'Light a campfire with Firewood, then recharge the drained cell at it.' });
  if (grownFrom[id]) { const c = grownFrom[id]; ways.push({ title: 'Grown in a farm bed', needs: [[c.seed, 1]], note: `Ripe in about ${c.mins} minutes, sooner if it is watered. One bed gives ${c.n[0]} to ${c.n[1]}, and a Farmer picks two more.` }); }
  if (it.trophy) ways.push({ title: 'Made with a Trophy Kit', needs: [['taxidermy_kit', TAXIDERMY[it.trophy].kits]], note: `Made beside a hunted ${ANIMALS[it.animal]?.name || 'animal'}.` });
  return ways;
}
const usedIn = {};  // item id -> ids of what it helps to make

for (const [id, it] of Object.entries(ITEMS)) {
  if (it.kind === 'stone' || it.kind === 'gift') continue; // a Skill Stone is listed with its skill
  const info = itemInfo(id);
  const makes = waysToMake(id, it);
  for (const w of makes) for (const [part] of [...(w.needs || []), ...(w.pairs || []).flat().map((p) => [p])]) if (part !== id) (usedIn[part] ||= new Set()).add(id);
  const reach = it.kind === 'weapon' ? weaponReach(it) : null;
  const effect = it.effect && EFFECTS[it.effect.id];
  add(itemCat(it), id, {
    name: it.name, icon: it.icon, text: withKeys(it.text), pic: picture(id),
    spec: it.power ? `Attack ${it.power}` : it.def ? `Defence ${it.def}` : it.heal ? `Restores ${it.heal} HP` : it.tank ? `+${it.tank.n} ${it.tank.el}` : '',
    el: it.tank?.el || null, secret: !!it.secret,
    kind: info.sub || groupName[info.group] || cap(it.kind),
    rank: it.kind === 'weapon' || it.kind === 'armour' ? gearRank(info.rank) : null,
    tags: [info.sub, groupName[info.group], it.metal, effect?.name, ...info.from.map((f) => ITEM_SOURCES[f])],
    level: info.level, price: it.price || null, makes,
    facets: { 'How you get it': [info.shop != null && 'Sold in shops', makes.length && 'Can be made', !makes.length && info.shop == null && 'Found only'].filter(Boolean) },
    facts: [
      ['Needs level', info.need],
      ['Attack power', it.power],
      ['Reach', reach && `${Math.round(reach.reach * 10) / 10} m`],
      ['Defence', it.def],
      ['Element defence', it.mdef],
      ['Restores', [it.heal && `${it.heal} HP`, it.sp && `${it.sp} GP`, it.fill && `${it.fill} Energy`].filter(Boolean).join(', ')],
      ['On a hit', effectText(it)],
      ['Price', it.price ? moneyWords(it.price) : null],
      ['Shops pay', it.price && !it.bound ? moneyWords(sellPrice(it)) : null],
      ['Sold from level', info.shop],
      ['Forged from level', info.forge],
      ['Where from', info.from.map((f) => ITEM_SOURCES[f]).join('. ')],
    ],
    links: [['Sold at', (soldAt[id] || []).map((m) => ref('places', `market-${m}`))]],
  });
}

// ---------- skills and spells ----------
const skillKind = Object.fromEntries(SKILL_CATEGORIES.map((k) => [k.id, k.name]));
const stoneOf = {};
for (const it of Object.values(ITEMS)) if (it.kind === 'stone') stoneOf[it.skill] = it;
for (const [id, s] of Object.entries(SKILLS)) {
  if (!shown(s)) continue;
  const classes = skillClasses(s).filter((k) => shown(CLASSES[k]));
  add('skills', id, {
    name: s.name, icon: s.icon, text: s.text, more: s.desc || '',
    kind: skillKind[skillCategory(s)], rank: letterRank(s.rank), el: s.el || null, spec: `${s.sp} GP`, level: rankInfo(s.rank).from, secret: !!s.secret,
    tags: [skillKind[skillCategory(s)], s.el, SKILL_SHAPES[s.type], ...classes.map(className)],
    facets: { Class: [(s.cls || []).includes('any') && 'Every class', ...classes.map(className)].filter(Boolean), Element: [s.el].filter(Boolean) },
    facts: [
      ['What it does', skillDetails(s)],
      ['Reaches', SKILL_SHAPES[s.type]],
      ['Costs', `${s.sp} GP`],
      ['Ready again in', `${s.cd} s`],
      ['Element', s.el],
      ['Offered to', (s.cls || []).includes('any') ? ['Every class', ...classes.map(className)].join(', ') : classes.map(className).join(', ')],
      ['Skill Stone', stoneOf[id] && `${stoneOf[id].name}, ${moneyWords(stoneOf[id].price)}`],
    ],
    links: [['Classes', classes.map((k) => ref('classes', k))]],
  });
}
const ELEMENT_ICON = TANK_ICON;
for (const [id, sp] of Object.entries(SPELLS)) {
  if (!shown(sp)) continue;
  add('spells', id, {
    name: sp.name, icon: ELEMENT_ICON[sp.element] || '✨', text: `${spellText(sp)}.`, more: sp.desc || '',
    kind: `${sp.element} element art`, rank: letterRank(spellRank(sp)), el: sp.element, secret: !!sp.secret, spec: `${sp.sp} GP · ${tankCost(sp.sp)} ${sp.element}`,
    tags: [sp.element, skillKind[spellCategory(sp)], 'element art', 'power'], level: sp.level, facets: { Element: [sp.element], Kind: [skillKind[spellCategory(sp)]] },
    facts: [['Element', sp.element], ['Learnt from level', sp.level], ['Costs', `${sp.sp} GP`], ['Draws from', `${sp.element} cell of the Element Tank (${tankCost(sp.sp)} of ${TANK_MAX})`], ['Ready again in', `${sp.cd} s`], ['Kind', skillKind[spellCategory(sp)]]],
  });
}

// ---------- the elements ----------
// What each element is to the machine that is a body: how it is held in its cell of the Element Tank
// and how the Heart Gem drives it out. Nothing here is magic (see data/tank.mjs and data/inside.mjs).
const HOW = {
  Fire: 'Held as a pressed, burning fuel in its cell. Opened, it is lit at the palm vents and thrown out as flame, the way a forge bellows drive a fire.',
  Water: 'Held as water under pressure. The Heart Gem pumps it out of the vents as a jet, a wave or a cold spray that freezes what it soaks.',
  Earth: 'Held as packed grit and stone dust. Driven out hard, it is pressed into shards and walls, or shakes the ground it is struck into.',
  Wind: 'Held as squeezed air. Let go all at once through the vents, it bursts out as a blast, a cutting gust or a spinning current.',
  Lightning: 'Held as a stored charge, like a battery. The Heart Gem lets it go along the feed lines and it leaps from the vents as a spark or a bolt.',
  Nature: 'Held as living sap and seed drawn from green places. Pushed out, it binds, roots and mends, which is why healing arts draw on it.',
  Light: 'Held as gathered sunlight. Focused through the vents it shines as a beam or a flash that dazzles, and warms a hurt frame back to strength.',
  Shadow: 'Held as cold dark gathered at night and underground. Let out, it dims and chills what it touches and hides the user from sight.',
};
const bottlesOf = (el) => Object.keys(BOTTLE_ITEMS).filter((id) => BOTTLE_ITEMS[id].tank.el === el && ITEMS[id]);
export const ELEMENTS = TANK_ELEMENTS.map((el) => ({
  id: el, name: el, icon: TANK_ICON[el] || '✨', colour: TANK_COLOR[el] || '#f5c84c',
  // (an element added to the tank later gets a plain line until it has its own)
  how: HOW[el] || `Held in its own sealed cell of the Element Tank. The Heart Gem spends GP to drive it out through the palm vents.`, fills: SOURCES[el]?.where || 'where it is found around you', bottles: bottlesOf(el),
  arts: Object.keys(SPELLS).filter((id) => shown(SPELLS[id]) && SPELLS[id].element === el),
  skills: Object.keys(SKILLS).filter((id) => shown(SKILLS[id]) && SKILLS[id].el === el),
}));
for (const x of ELEMENTS) {
  add('elements', x.id, {
    name: x.name, icon: x.icon, kind: 'Element', el: x.id, spec: `${x.arts.length} Element Arts`,
    text: `${x.how.split('. ')[0]}.`, more: x.how,
    tags: ['element', 'power', 'element art', x.id.toLowerCase()],
    facts: [['Stored in', `The ${x.id} cell of the Element Tank (${TANK_MAX} full)`], ['Driven out by', 'The Heart Gem, spending GP'], ['Fills by itself', cap(x.fills)], ['Element Arts', x.arts.length], ['Skills that use it', x.skills.length]],
    links: [['Element Arts', x.arts.map((id) => ref('spells', id))], ['Refill bottles', x.bottles.map((id) => ref('items', id))], ['Skills', x.skills.map((id) => ref('skills', id))]],
  });
}

// ---------- races and classes ----------
const statLine = (stats) => MAIN_STATS.map((k) => `${STAT_NAMES[k]} ${stats[k]}`).join(', ');
for (const [id, r] of Object.entries(RACES)) {
  if (!shown(r)) continue;
  const monster = r.side === 'monster';
  add('races', id, {
    name: r.name, icon: monster ? '⚙️' : '🛡️', text: r.blurb,
    more: monster ? 'A monster race has two looks: its full monster form, and a humanoid form that keeps its monster features. It changes as it grows, and what it becomes is for you to find out.' : '',
    kind: monster ? 'Monster race' : 'Player race', tags: [r.element, r.home, monster ? 'monster' : 'player'],
    facts: [['Side', monster ? 'Monsters' : 'Players'], ['Homeland', r.home], ['Element', r.element], ['Starting stats', statLine(r.stats)]],
  });
}
for (const [id, c] of Object.entries(CLASSES)) {
  if (!shown(c)) continue;
  const guide = CLASS_GUIDE[id] || {};
  add('classes', id, {
    name: c.name, icon: '🎓', text: c.blurb, kind: 'Class', tags: [STAT_NAMES[c.main]],
    facts: [
      ['Main stat', STAT_NAMES[c.main]],
      ['Class bonus', Object.entries(c.bonus).map(([k, v]) => `+${v} ${STAT_NAMES[k]}`).join(', ')],
      ['You can', (guide.can || []).join('. ')],
      ['Things to aim for', (guide.goals || []).join('. ')],
    ],
  });
}

// ---------- creatures ----------
const dropLinks = (ids) => [['Can drop', ids.map(itemKey).filter(Boolean)]];
for (const [id, name, lo, hi, fierce, drops] of WILD_MONSTERS) {
  add('creatures', id, {
    name, icon: '⚙️', kind: 'Wild monster', tags: ['monster', lands(MONSTER_LANDS[id])], level: lo,
    facets: { Land: (MONSTER_LANDS[id] || []).map((l) => regionName[l]).filter(Boolean) },
    text: `${fierce ? 'Attacks on sight' : 'Leaves you alone unless struck'}. Found in ${lands(MONSTER_LANDS[id]) || 'the wilds'}.`,
    facts: [['Levels', `${lo} to ${hi}`], ['Temper', fierce ? 'Attacks on sight' : 'Peaceful unless struck'], ['Lives in', lands(MONSTER_LANDS[id])]],
    links: dropLinks(drops),
  });
}
for (const [id, a] of Object.entries(ANIMALS)) {
  add('creatures', `animal-${id}`, {
    name: a.name, icon: '🦌', kind: a.where ? 'Wild animal' : 'Farm animal', tags: ['animal', 'hunting', lands(a.where)],
    facets: { Land: (a.where || []).map((l) => regionName[l]).filter(Boolean) },
    text: a.where ? `${TEMPERS[a.temper]}. Roams ${lands(a.where)}${a.woods ? ', mostly in the woods' : ''}.` : 'Kept on farms.',
    facts: [['Temper', TEMPERS[a.temper]], ['Health', `${a.hp} HP`], ['Runs at', `${Math.round(a.speed * 3.6)} km/h`], ['Lives in', lands(a.where)], ['Herd', a.herd && `${a.herd[0]} to ${a.herd[1]} together`]],
    links: dropLinks([a.meat].filter(Boolean)),
  });
}
for (const [id, b] of Object.entries(BEASTS)) {
  if (!shown(b)) continue;
  add('creatures', `beast-${id}`, {
    name: b.name, icon: '🐉', kind: 'Great beast', tags: ['boss', b.shape, b.breath], level: b.levels[0],
    text: `One of the great beasts of the realm. ${b.peaceful ? 'It does not attack unless it is struck first.' : 'It attacks whoever comes too near its lair.'}`,
    facts: [['Levels', b.levels[0] === b.levels[1] ? b.levels[0] : `${b.levels[0]} to ${b.levels[1]}`], ['Breath', b.breath && cap(b.breath)], ['Length', `${b.len} m`]],
    links: dropLinks((b.drops || []).map(([item]) => item)),
  });
}

// ---------- people ----------
for (const [race, k] of Object.entries(CASTLES)) {
  add('people', `king-${race}`, {
    name: k.king, icon: '👑', kind: k.title, tags: ['Monster King', RACES[race]?.name, k.castle],
    text: `${k.title}, who holds court at ${k.castle}. A Monster King leaves visitors alone unless they strike first.`,
    facts: [['Title', k.title], ['Castle', k.castle], ['Land', regionName[k.home]]],
    links: [['Race', RACES[race] ? [ref('races', race)] : []]],
  });
}
for (const [id, name, where, text] of PEOPLE) add('people', id, { name, icon: '🏘️', kind: 'People of the realm', text, tags: [where], facts: [['Where', where]] });
for (const [id, g] of Object.entries(BODYGUARDS)) {
  add('people', `hunter-${id}`, {
    name: g.name, icon: '🏹', kind: 'Bodyguard for hire', tags: ['bodyguard', 'hire', 'Guild Hall'],
    text: `${g.blurb} Hired at the Main Guild Hall to walk with you and fight beside you for a while.`,
    facts: [['Level', g.level], ['Costs', `${moneyWords(g.per30)} for 30 minutes`], ['Where', 'Main Guild Hall, Central City']],
  });
}
for (const [id, j] of Object.entries(PARENT_JOBS)) {
  add('people', `job-${id}`, {
    name: j.name, icon: '🧰', kind: 'A parent\'s trade', tags: ['parents', 'family', className(j.cls)],
    text: `One of the trades the parents of a newborn character may have. A child of a ${j.name} leans towards the ${className(j.cls)} class.`,
    facts: [['Leans a child towards', className(j.cls)]],
    links: [['Class', [ref('classes', j.cls)]]],
  });
}

// ---------- places ----------
for (const r of REGIONS) {
  add('places', `land-${r.id}`, { name: r.name, icon: '🗺️', kind: 'Land', text: r.text, tags: [r.who], facts: [['Home of', r.who], ['Size', r.size]] });
}
for (const s of SECTIONS) {
  add('places', `wild-${s.name.toLowerCase().replace(/[^a-z]+/g, '-')}`, {
    name: s.name, icon: '🌲', kind: 'Wild country', tags: [s.biome, regionName[s.region]], facets: { Land: [regionName[s.region]] },
    text: `${cap(s.biome)} country in ${regionName[s.region]}.`, facts: [['Land', regionName[s.region]], ['Country', cap(s.biome)]],
    links: [['Part of', [ref('places', `land-${s.region}`)]]],
  });
}
for (const p of PLACES) {
  const kind = p.city ? (p.monster ? 'Monster City' : 'City') : p.village ? 'Village' : 'Homeland';
  add('places', `town-${p.id}`, {
    name: p.name, icon: p.city ? '🏰' : '🏘️', kind, tags: [regionName[p.region], kind], facets: { Land: [regionName[p.region]] },
    text: p.city ? (p.monster ? `The Monster City of ${regionName[p.region]}, owned by no one and built in its land's own style.` : 'The great city at the heart of the realm, owned by no one. Every player race starts here.')
      : p.village ? `A village of the Heartland with a waystone, property to buy or rent and a tavern with rooms.` : `Where the monsters of ${p.home} first open their eyes.`,
    facts: [['Land', regionName[p.region]]],
    links: [['Part of', [ref('places', `land-${p.region}`)]], ['Market', MARKETS[p.id] ? [ref('places', `market-${p.id}`)] : []]],
  });
}
for (const [id, m] of Object.entries(MARKETS)) {
  const stock = marketStock(id, 1000).map(itemKey).filter(Boolean);
  add('places', `market-${id}`, {
    name: m.name, icon: '🛒', kind: 'Shop', text: withKeys(m.text), tags: ['shop', 'market', ...(m.kinds || [])],
    facts: [['Things on its shelves', stock.length]],
    links: [['Sells', stock]],
  });
}
for (const w of WONDERS) {
  add('places', `wonder-${w.id}`, { name: w.name, icon: '✨', kind: 'Wonder', text: w.text, tags: ['wonder', regionName[w.region]], facets: { Land: [regionName[w.region]] }, facts: [['Land', regionName[w.region]]], links: [['Found in', [ref('places', `land-${w.region}`)]]] });
}

// ---------- moves and controls ----------
const tabName = Object.fromEntries(CONTROL_TABS);
for (const [id, name, keys, tab, about] of CONTROLS) {
  if (tab === 'admin') continue;
  const shownKeys = (keys || []).filter(Boolean).map(keyName);
  add('moves', id, {
    name, icon: '🎮', kind: tabName[tab] || 'Controls', text: about || `${name}.`, tags: [tabName[tab], ...shownKeys],
    facts: [['Key', shownKeys.join(' or ') || 'Not set at first'], ['Change it in', 'Settings, then Controls, in the game']],
  });
}

// the other way round: what a material goes into, and which creatures drop a thing
const droppedBy = {};
for (const e of entries) for (const [label, keys] of e.links) if (label === 'Can drop') for (const k of keys) (droppedBy[k] ||= []).push(e.key);
for (const e of entries) {
  if (!['weapons', 'armour', 'items'].includes(e.cat)) continue;
  e.links.push(['Used to make', [...(usedIn[e.id] || [])].map(itemKey).filter(Boolean)], ['Dropped by', droppedBy[e.key] || []]);
}

// what a search reads, lower-cased once: the name, then everything else
for (const e of entries) {
  e.tags = e.tags.filter(Boolean);
  e.nameLow = e.name.toLowerCase();
  e.restLow = [e.kind, ...e.tags, e.rank?.name, e.text].filter(Boolean).join(' ').toLowerCase();
  e.links = e.links.map(([label, keys]) => [label, [...new Set(keys)]]).filter(([, keys]) => keys.length);
  for (const [k, v] of Object.entries(e.facets)) { if (!v.length) delete e.facets[k]; }
}

export const ENTRIES = entries;
export const entry = (key) => byKey.get(key) || null;
// the Codex page of an item (null for what the Codex doesn't list)
export const itemEntry = (id) => byKey.get(itemKey(id)) || null;
export const countIn = (cat) => entries.reduce((n, e) => n + (e.cat === cat), 0);
