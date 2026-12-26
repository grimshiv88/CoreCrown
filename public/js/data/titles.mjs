// Titles: earned by deeds, such as "Slime Slayer" for 100 slimes or "First to Reach Dragon Peaks".
// A character keeps every title they earn and wears up to three at a time (MAX_WORN). The ones worn show
// under your name for other players and give their small bonuses (only worn ones count, so choosing matters).
// Shared by the game, the server and the website.
//
// How each kind is earned:
//   - deed titles: a count kept in the character's `deeds` (kills, bosses, dens...) or a fact the game
//     already keeps (level, life skills, lands found). Earned once the goal is reached.
//   - hidden titles: deed titles that show as "???" until earned. The first step towards one opens a
//     hidden quest (the System window says so), with a hint of what it takes.
//   - first titles: only one character in the whole realm can hold each, the first to do it (the server
//     keeps who). They are kept for good, even if someone else does it later.
//   - given titles: only the game's owner gives them, from the admin board.
// The game's owner can also give any title, or take one away, on the admin board.
import { REGIONS, PLACES } from './world-layout.mjs';
import { LIFE_SKILLS, lifeLevel } from './lifeskills.mjs';
import { RACES } from './game-data.mjs';

// what a bonus raises: a share of a stat, or of the EXP you earn
export const BONUS_NAMES = { atk: 'ATK', def: 'DEF', matk: 'EATK', mdef: 'EDEF', hp: 'HP', sp: 'GP', exp: 'EXP earned' };
export const bonusText = (b) => (b ? `+${b.pct}% ${BONUS_NAMES[b.stat]}` : 'No bonus');

// The counts kept in `deeds` (each only ever goes up). `kill:<group>` counts one family of monsters.
export const DEEDS = ['kill', 'kill:slime', 'kill:goblin', 'kill:mire', 'kill:wisp', 'kill:drake', 'kill:beast', 'kill:dragon', 'kill:king',
  'boss', 'chief', 'den', 'tower', 'hunt', 'chest', 'tame', 'night', 'bare', 'midnight'];
const DEED_SET = new Set(DEEDS);

// Which family a monster belongs to, from its kind (see KINDS in world/creatures.js)
export function killGroup(kind) {
  const k = String(kind || '');
  if (k === 'slime' || k === 'frostslime') return 'slime';
  if (['goblin', 'hobgoblin', 'chieftain', 'goblinlord', 'ogrelord', 'emperor'].includes(k)) return 'goblin';
  if (k === 'lizard' || k === 'sandlizard' || k === 'serpent') return 'mire';
  if (k === 'wisp') return 'wisp';
  if (k === 'drake') return 'drake';
  if (k.startsWith('king_')) return 'king';
  if (k.startsWith('b_')) return /dragon/.test(k) ? 'dragon' : 'beast';
  return null;
}

// [id, name, what it takes, deed or fact counted, goal, bonus stat, bonus %, kind ('deed', 'hidden', 'first', 'given')]
const LIST = [
  ['slime_slayer', 'Slime Slayer', 'Defeat 100 slimes.', 'kill:slime', 100, 'atk', 2],
  ['slime_bane', 'Bane of Slimes', 'Defeat 1,000 slimes.', 'kill:slime', 1000, 'atk', 4],
  ['goblin_hunter', 'Goblin Hunter', 'Defeat 100 goblins of any kind.', 'kill:goblin', 100, 'atk', 2],
  ['goblin_scourge', 'Scourge of Goblins', 'Defeat 1,000 goblins of any kind.', 'kill:goblin', 1000, 'atk', 4],
  ['marsh_stalker', 'Marsh Stalker', 'Defeat 100 lizards and serpents.', 'kill:mire', 100, 'def', 3],
  ['wisp_catcher', 'Mote Catcher', 'Defeat 100 Glimmermotes.', 'kill:wisp', 100, 'matk', 3],
  ['drake_breaker', 'Drake Breaker', 'Defeat 100 Young Drakes.', 'kill:drake', 100, 'atk', 3],
  ['beast_hunter', 'Beast Hunter', 'Defeat 10 great beasts at their lairs.', 'kill:beast', 10, 'hp', 4],
  ['dragonslayer', 'Dragonslayer', 'Defeat a great dragon.', 'kill:dragon', 1, 'atk', 5],
  ['kingslayer', 'Kingslayer', 'Defeat a Monster King.', 'kill:king', 1, 'atk', 5],
  ['monster_hunter', 'Monster Hunter', 'Defeat 500 monsters.', 'kill', 500, 'exp', 2],
  ['thousand_slayer', 'The Thousand-Slayer', 'Defeat 5,000 monsters.', 'kill', 5000, 'exp', 4],
  ['boss_breaker', 'Boss Breaker', 'Defeat 25 bosses (cave bosses, Wardens, chiefs of the deep).', 'boss', 25, 'atk', 3],
  ['chief_toppler', 'Chief Toppler', 'Defeat 10 monster village chiefs.', 'chief', 10, 'def', 2],
  ['den_cleaner', 'Den Cleaner', 'Clear 10 monster dens.', 'den', 10, 'def', 3],
  ['tower_breaker', 'Tower Breaker', 'Clear 5 Monster Towers.', 'tower', 5, 'def', 4],
  ['huntsman', 'Huntsman', 'Hunt 100 creatures.', 'hunt', 100, 'sp', 3],
  ['beast_friend', 'Beast Friend', 'Tame 3 great beasts.', 'tame', 3, 'hp', 2],
  ['treasure_seeker', 'Treasure Seeker', 'Open 50 chests.', 'chest', 50, 'exp', 2],
  ['seasoned', 'Seasoned', 'Reach level 50.', 'level', 50, 'hp', 2],
  ['ascendant', 'The Ascendant', 'Reach level 500.', 'level', 500, 'hp', 4],
  ['jack_of_trades', 'Jack of All Trades', 'Bring every life skill to level 10.', 'lifeAll', 10, 'exp', 2],
  ['craft_master', 'Master of a Craft', 'Bring one life skill to level 100.', 'lifeBest', 100, 'sp', 3],
  ['wanderer', 'Wanderer', 'Find 15 towns, villages and cities.', 'towns', 15, 'sp', 2],
  ['far_traveller', 'Far Traveller', 'Set foot on every great land of the realm.', 'lands', REGIONS.length, 'sp', 4],
  ['forge_seeker', 'Seeker of Forges', 'Find one of the Living Legends in their far mountain workshop.', 'legends', 1, 'sp', 1],
  ['five_forges', 'Friend of the Five Forges', 'Meet all five Living Legends.', 'legends', 5, 'def', 3],
  // hidden: "???" until earned
  ['night_owl', 'Night Owl', 'Defeat 200 monsters under the night sky.', 'night', 200, 'atk', 3, 'hidden'],
  ['iron_fist', 'Iron Fist', 'Defeat 100 monsters with your bare hands.', 'bare', 100, 'atk', 4, 'hidden'],
  ['midnight_blade', 'Midnight Blade', 'Strike down a monster of level 50 or more on the stroke of midnight.', 'midnight', 1, 'matk', 3, 'hidden'],
  // given by the game's owner only
  ['realm_tester', 'Tester of the Realm', 'Given by the game\'s owner to those who helped test the realm.', null, 0, 'exp', 1, 'given'],
  ['honoured', 'Honoured of the Realm', 'Given by the game\'s owner for a great service to the realm.', null, 0, 'exp', 2, 'given'],
];
// only one holder each: the first to reach a great land that is not their own race's homeland, and
// the first to reach the highest levels
const FIRSTS = [
  ...REGIONS.map((r) => [`first_${r.id}`, `First to Reach ${r.name.replace(/^The /, '')}`, `Be the first in the realm to reach ${r.name} (from another land).`, `land:${r.id}`, 1, 'exp', 3, 'first']),
  ['first_lv100', 'First to Level 100', 'Be the first in the realm to reach level 100.', 'level', 100, 'hp', 3, 'first'],
  ['first_lv500', 'First to Level 500', 'Be the first in the realm to reach level 500.', 'level', 500, 'hp', 4, 'first'],
  ['first_lv1000', 'First to Level 1000', 'Be the first in the realm to reach level 1000.', 'level', 1000, 'hp', 5, 'first'],
];
export const TITLES = Object.fromEntries([...LIST, ...FIRSTS].map(([id, name, how, fact, goal, stat, pct, kind = 'deed']) => [id, { id, name, how, fact, goal, bonus: { stat, pct }, kind }]));
export const TITLE_LIST = Object.values(TITLES);
export const isTitle = (id) => typeof id === 'string' && Object.hasOwn(TITLES, id);

const int = (v) => (Number.isFinite(Number(v)) ? Math.max(0, Math.floor(Number(v))) : 0);

// The deeds as saved: only known counts, whole numbers, and never fewer than before
export function cleanDeeds(d, was = {}) {
  const out = {};
  for (const k of DEEDS) {
    const v = Math.min(1e9, Math.max(int(d?.[k]), int(was?.[k])));
    if (v) out[k] = v;
  }
  return out;
}
// add `n` to one count
export function addDeed(c, key, n = 1) {
  if (!DEED_SET.has(key)) return 0;
  c.deeds ||= {};
  c.deeds[key] = int(c.deeds[key]) + n;
  return c.deeds[key];
}

const homeRegion = (c) => PLACES.find((p) => p.home && p.home === RACES?.[c?.race]?.home)?.region || 'heart';
// How far along a character is towards one title's goal
export function factOf(c, fact) {
  if (!c || !fact) return 0;
  if (fact === 'level') return int(c.level || 1);
  if (fact === 'lands') return Array.isArray(c.found?.lands) ? c.found.lands.length : 0;
  if (fact === 'towns') return c.found?.towns ? Object.keys(c.found.towns).length : 0;
  if (fact === 'legends') return c.found?.sites ? Object.keys(c.found.sites).filter((id) => id.startsWith('legend_') && c.found.sites[id] === 2).length : 0;
  if (fact.startsWith('land:')) { const r = fact.slice(5); return r !== homeRegion(c) && c.found?.lands?.includes(r) ? 1 : 0; }
  if (fact === 'lifeAll' || fact === 'lifeBest') {
    // (each life skill's row is [EXP, times done]: see lifeskills.mjs)
    const levels = Object.keys(LIFE_SKILLS).map((id) => lifeLevel(int(c.lifeSkills?.[id]?.[0])).level);
    return fact === 'lifeAll' ? Math.min(...levels) : Math.max(...levels);
  }
  return int(c.deeds?.[fact]);
}

export function progressOf(c, t) {
  const have = Math.min(t.goal || 1, factOf(c, t.fact));
  return { have, goal: t.goal || 1, share: have / (t.goal || 1) };
}

// Every title a character holds: deed titles reached (unless the owner took one away), and the ones
// given to them (a first, or by the owner). `titlesGiven` and `titlesTaken` are kept by the server.
export function holdsTitle(c, id) {
  const t = isTitle(id) && c ? TITLES[id] : null;
  if (!t || (Array.isArray(c.titlesTaken) && c.titlesTaken.includes(id))) return false;
  if (Array.isArray(c.titlesGiven) && c.titlesGiven.includes(id)) return true;
  return (t.kind === 'deed' || t.kind === 'hidden') && factOf(c, t.fact) >= t.goal;
}
export const earnedTitles = (c) => TITLE_LIST.filter((t) => holdsTitle(c, t.id)).map((t) => t.id);
// How many titles can be worn at once
export const MAX_WORN = 3;
// A list of worn title ids as saved: real titles only, no repeats, at most MAX_WORN
export const cleanWorn = (list) => [...new Set((Array.isArray(list) ? list : []).filter(isTitle))].slice(0, MAX_WORN);
// the ids worn (`titlesWorn`; older saves kept a single `title`)
const wornIds = (c) => cleanWorn(Array.isArray(c?.titlesWorn) ? c.titlesWorn : [c?.title]);
// the titles worn, in the order put on, that they still hold
export const wornTitles = (c) => wornIds(c).filter((id) => holdsTitle(c, id)).map((id) => TITLES[id]);
// the worn titles' bonus to one stat added together, as a share (0.03 for +3%)
export const titleBonus = (c, stat) => wornTitles(c).reduce((n, t) => n + (t.bonus.stat === stat ? t.bonus.pct : 0), 0) / 100;

// May this character claim a first title now? (they have done the deed; the server checks nobody was first)
export const mayClaimFirst = (c, id) => TITLES[id]?.kind === 'first' && factOf(c, TITLES[id].fact) >= TITLES[id].goal;
