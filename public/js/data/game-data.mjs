// Game rules shared by the browser and the server. Numbers come from the rulebook.
import { cleanDragonLook } from './dragons.mjs';
import { homePlace, toWorld, PLACES, WORLD_VERSION } from './world-layout.mjs';
import { STARTER_ITEMS } from './items.mjs';
import { pickUnique, uniqueByName, uniqueSlot } from './unique.mjs';
import { HIDDEN_CLASSES, awakenBlocked } from './hiddenclasses.mjs';
import { hasLineages, lineagesFor, BASE_LINEAGE } from './lineages.mjs';

export const MAIN_STATS = ['str', 'agi', 'dex', 'sta', 'int'];
export const STAT_NAMES = { str: 'Strength', agi: 'Agility', dex: 'Dexterity (AIM)', sta: 'Stamina', int: 'Intelligence' };

// Every race totals 50 base points.
// skillGift (Elves): skills are ready 20% sooner and cost 15% less SP (magic belongs to the Dark Side)
export const RACES = {
  // Player races
  elf:       { side: 'player',  name: 'Elf',       stats: { str: 7,  agi: 13, dex: 14, sta: 8,  int: 8  }, element: 'Wind',      expMult: 1.0, skillGift: true,
               home: 'Central forest', blurb: 'Tall and graceful forest folk with long ears and bark-patterned skin. Quick, precise and gifted with skills: theirs are ready 20% sooner and cost 15% less GP.' },
  dwarf:     { side: 'player',  name: 'Dwarf',     stats: { str: 14, agi: 6,  dex: 10, sta: 13, int: 7  }, element: 'Earth',     expMult: 1.0,
               home: 'Central forest', blurb: 'Short, broad and stone-skinned, with heavy braided beards. Strong and hard to knock down.' },
  hobbit:    { side: 'player',  name: 'Fernling',  stats: { str: 6,  agi: 13, dex: 13, sta: 8,  int: 10 }, element: 'Nature',    expMult: 1.0,
               home: 'Central forest', blurb: 'Small, nimble folk with large furred feet and sharp eyes. Hard to catch and hard to miss with.' },
  giant:     { side: 'player',  name: 'Giant',     stats: { str: 16, agi: 5,  dex: 6,  sta: 16, int: 7  }, element: 'Earth',     expMult: 1.0,
               home: 'Central forest', blurb: 'Four metres of muscle with tusks and craggy skin. Slow, but nearly impossible to stop.' },
  // the Kagari (race id 'beastkin' kept for saves): the horned folk, see data/lineages.mjs
  beastkin:  { side: 'player',  name: 'Kagari',  stats: { str: 11, agi: 15, dex: 9,  sta: 10, int: 5  }, element: 'Lightning', expMult: 1.0,
               home: 'Central forest', blurb: 'A lean, horned folk with swept horn crests and Core lines that shine in battle. The fastest race of all.' },
  // Monster races
  goblin:    { side: 'monster', name: 'Goblin',    stats: { str: 10, agi: 12, dex: 10, sta: 10, int: 8  }, element: 'Shadow',      expMult: 1.0,
               home: 'Goblin Warrens', blurb: 'Small, cunning and green, with huge ears. The easiest monster race to grow.' },
  slime:     { side: 'monster', name: 'Slime',     stats: { str: 8,  agi: 8,  dex: 8,  sta: 14, int: 12 }, element: 'Water',     expMult: 1.15,
               home: 'Slime Caves', blurb: 'A living blob of gel that can take a person-like shape. Absorbs what it defeats.' },
  fairy:     { side: 'monster', name: 'Lumari',     stats: { str: 4,  agi: 14, dex: 11, sta: 6,  int: 15 }, element: 'Light',     expMult: 1.2,
               home: 'Lumari Glade', blurb: 'A tiny glowing mote with insect wings. Fragile, fast and full of element power.' },
  lizardman: { side: 'monster', name: 'Lizardman', stats: { str: 12, agi: 9,  dex: 9,  sta: 13, int: 7  }, element: 'Water',     expMult: 1.25,
               home: 'Lizardman Marsh', blurb: 'Scaled marsh warriors with a heavy tail. Tough, patient and dangerous in water.' },
  naga:      { side: 'monster', name: 'Undari',      stats: { str: 9,  agi: 10, dex: 11, sta: 8,  int: 12 }, element: 'Water',     expMult: 1.35,
               home: 'Undari Lake Hall', blurb: 'Serpent-bodied keepers of the deep lake. Clever, venomous and precise.' },
  dragonewt: { side: 'monster', name: 'Dragonewt', stats: { str: 13, agi: 10, dex: 8,  sta: 10, int: 9  }, element: 'Fire',      expMult: 1.6,
               home: 'Dragon Peaks', blurb: 'Young dragon-kin with horns, wings and fire in their blood. The hardest monster race to raise.' },
};

export const CLASSES = {
  // a class like any other (it has its own school): Mages cast spells in their elements with a staff.
  // A Mage on the Dark Side casts the same spells in their dark, stronger form (see data/spells.mjs).
  mage:        { name: 'Elementalist',        bonus: { int: 6, dex: 4 },         main: 'int', blurb: 'Uses element arts in their elements with a staff. Element Arts cost 10% less GP.' },
  swordsman:   { name: 'Swordsman',   bonus: { str: 5, dex: 3, agi: 2 }, main: 'str', blurb: '+10% ATK with swords.' },
  tank:        { name: 'Tank',        bonus: { sta: 7, str: 3 },         main: 'sta', blurb: 'Taunts enemies. +15% DEF with shields.' },
  assassin:    { name: 'Assassin',    bonus: { agi: 6, dex: 4 },         main: 'agi', blurb: 'Stealth. +20% critical damage from behind.' },
  healer:      { name: 'Healer',      bonus: { int: 6, sta: 4 },         main: 'int', blurb: 'Healing skills are 20% stronger.' },
  blacksmith:  { name: 'Blacksmith',  bonus: { str: 4, sta: 4, dex: 2 }, main: 'str', blurb: 'Crafts and upgrades items 25% cheaper, and can open a shop.' },
  businessman: { name: 'Businessman', bonus: { int: 7, agi: 3 },         main: 'int', blurb: 'Can own trading buildings. Shops pay a Businessman far more for what they sell (70% of the price, not 40%).' },
  builder:     { name: 'Builder',     bonus: { str: 4, sta: 4, int: 2 }, main: 'sta', blurb: 'Builds 30% faster with 20% less material.' },
  potion_maker: { name: 'Medicine Maker', bonus: { int: 5, dex: 3, sta: 2 }, main: 'int', blurb: 'Mixes remedies and tonics from herbs for far less than the shop asks. The only class with a Medicine Maker\'s kit.' },
  farmer:      { name: 'Farmer',      bonus: { sta: 6, str: 4 },         main: 'sta', blurb: 'Grows fuel crops and keeps creatures. Cells and cans made remove 50% more Fatigue.' },
  // taken only at the Main Guild Hall, from level 30 (it has no Academy, so nobody is born to it):
  // binds the Heart Gems of beaten monsters and raises them as a host of soldiers (data/host.mjs)
  soulbinder:  { name: 'Corebinder',  bonus: { int: 5, sta: 3, dex: 2 }, main: 'int', guild: true, minLevel: 30, blurb: 'Binds the Heart Gems of beaten monsters and raises them again as a loyal host of soldiers. More of them as you level.' },
  // every character is a Child from birth (age 4) until the Ceremony of Revealing at 7 (see birth.mjs)
  child:       { name: 'Child',       bonus: {},                         main: 'int', blurb: 'Your class is revealed at the Ceremony, at the age of 7.', hidden: true },
  // the hidden classes, opened only by strange deeds (data/hiddenclasses.mjs)
  ...Object.fromEntries(Object.entries(HIDDEN_CLASSES).map(([id, h]) => [id, { name: h.name, bonus: h.bonus, main: h.main, blurb: h.blurb, like: h.like, hidden: true, secret: true }])),
};

// The classes a new character can grow into
export const STARTER_CLASSES = Object.keys(CLASSES).filter((id) => !CLASSES[id].dark && !CLASSES[id].hidden && !CLASSES[id].guild);
// The classes the Main Guild Hall changes you into: every starter class, and the Guild's own
export const GUILD_CLASSES = Object.keys(CLASSES).filter((id) => !CLASSES[id].dark && !CLASSES[id].hidden);
// Change a grown character's class: the old class's bonus points go and the new one's come in
// their place (a stat never drops below 1). Used by the Dark Side's switch to Mage, the Guild and the
// admins. A hidden class (secret) can be given this way too: by awakenClass, the Guild (back to one
// you once awakened) or the admins.
export function changeClass(c, cls) {
  if (c.cls === cls || !CLASSES[c.cls] || !CLASSES[cls] || (CLASSES[cls].hidden && !CLASSES[cls].secret)) return false;
  for (const [k, v] of Object.entries(CLASSES[c.cls].bonus)) c.stats[k] = Math.max(1, (c.stats[k] || 0) - v);
  for (const [k, v] of Object.entries(CLASSES[cls].bonus)) c.stats[k] = (c.stats[k] || 0) + v;
  const oldEl = CLASS_ELEMENT[c.cls], newEl = CLASS_ELEMENT[cls];
  c.elements = (c.elements || []).filter((e) => e !== oldEl || e === RACES[c.race]?.element);
  if (newEl && !c.elements.includes(newEl)) c.elements.push(newEl);
  c.cls = cls;
  return true;
}
export const becomeMage = (c) => changeClass(c, 'mage');
// Take a hidden class whose deed is done (data/hiddenclasses.mjs): '' when done, else why not.
// It is remembered (c.awakened), so the Guild can give it back after a change.
export function awakenClass(c, id) {
  const why = awakenBlocked(c, id);
  if (why) return why;
  if (!changeClass(c, id)) return 'That path can\'t be taken.';
  c.awakened = [...new Set([...(c.awakened || []), id])];
  return '';
}
// Change a character's race (admins only): the old race's base stats go and the new race's come in
// their place, with its side, its look and its element. Its Unique Skill and everything else stay.
export function changeRace(c, raceId) {
  const from = RACES[c.race], to = RACES[raceId];
  if (!to || c.race === raceId) return false;
  for (const k of MAIN_STATS) c.stats[k] = Math.max(1, (c.stats[k] || 0) - (from?.stats[k] || 0) + to.stats[k]);
  c.elements = (c.elements || []).filter((e) => e !== from?.element);
  if (!c.elements.includes(to.element)) c.elements.unshift(to.element);
  c.race = raceId;
  c.side = to.side;
  c.form = to.side === 'monster' ? 'monster' : 'humanoid';
  const pal = APPEARANCE[raceId];
  c.look = { ...(c.look || {}), skin: pal.skin[0], accent: pal.accent[0], eyes: pal.eyes[0] };
  return true;
}

// What each class can do and what to aim for: shown when you pick a class, and in Status.
export const CLASS_GUIDE = {
  child: { can: ['See your stats and your Unique Skill', 'Train at a school in the Academy: it raises the odds of that class', 'Explore your city (children may not leave it)'],
    goals: ['Choose the school that suits you and your Unique Skill', 'Grow up: at 7 the Ceremony of Revealing tells you your class'] },
  mage: { can: ['Use element arts in your elements with a staff (attack from a distance)', 'Element Arts cost 10% less GP', 'Learn new skills as you level'],
    goals: ['Clear caves other classes can\'t reach', 'Protect farmers and builders from monsters', 'Rise through the six Elementalist ranks and become the Elementalist King'] },
  swordsman: { can: ['Hit harder with swords (+10% ATK)', 'Fight at the front, up close', 'Merge and evolve your sword with a Blacksmith'],
    goals: ['Hunt the strongest monsters and their bosses', 'Take on quests and guild work for coins', 'Rise through the six ranks and become the Swordsman King'] },
  tank: { can: ['Draw monsters onto yourself (taunt)', '+15% DEF with a shield', 'Take hits that would beat other classes'],
    goals: ['Lead groups into caves and boss fights', 'Guard spawn points, roads and towns', 'Rise through the six ranks and become the Tank King'] },
  assassin: { can: ['Move unseen (stealth)', '+20% critical damage from behind', 'Strike fast with daggers'],
    goals: ['Take down lone strong monsters and bounties', 'Scout caves and far lands for others', 'Rise through the six ranks and become the Assassin King'] },
  healer: { can: ['Heal yourself and others (20% stronger heals)', 'Keep a group alive through long fights', 'Fight from behind the front line with a staff'],
    goals: ['Be the one every cave group needs', 'Keep the front line standing in boss and King fights', 'Rise through the six ranks and become the Healer King'] },
  blacksmith: { can: ['Forge weapons and armour by hand at a forge, from ore, steel and other materials: the better the hammer work, the better the piece', 'Merge two items into a stronger one, and coat weapons', 'Use better metal to make stronger pieces; unlock a new rank at levels 20, 50, 100, 200 and 500'],
    goals: ['Arm the fighters: they depend on your weapons and armour', 'Reach Epic, then Legendary forging', 'Open a shop and become the Blacksmith King'] },
  businessman: { can: ['Sell to shops for far more (70% of the price, not 40%)', 'Own trading buildings and shops', 'Buy caves and post quests for them'],
    goals: ['Build a trading empire across the continents', 'Hire others through quests and guild work', 'Become the Businessman King'] },
  builder: { can: ['Build houses, shops and roads 30% faster with 20% less material', 'Raise ready buildings for far less than others pay', 'Clear and level land cheaply'],
    goals: ['Build homes and shops for other players', 'Build towns, roads and one day a castle for a nation', 'Become the Builder King'] },
  potion_maker: { can: ['Mix remedies and tonics from herbs (Medicine Maker window)', 'Make tonics no shop sells', 'Make coatings that poison, burn or freeze'],
    goals: ['Keep every fighter supplied with remedies', 'Mix the rare tonics only you can make', 'Become the Medicine Maker King'] },
  soulbinder: { can: ['Bind the Heart Gem of a monster you just beat (stand beside its wreck and press Use) and raise it as your soldier', 'Lead a host that grows with your level: up to 60 gems, 8 beside you at once', 'Order the host to fight, follow or stay (Pets window)'],
    goals: ['Bind stronger gems: each soldier is as strong as the monster it was, and grows as it fights', 'Lead your host into caves and against strongholds', 'Become the Corebinder King'] },
  farmer: { can: ['Grow crops and raise creatures', 'Make cells and cans that remove 50% more Fatigue', 'Gather herbs and plants for Medicine Makers'],
    goals: ['Fuel the realm: every class needs Energy to heal and rest', 'Own a big farm with fields and creatures', 'Become the Farmer King'] },
  // the hidden classes (data/hiddenclasses.mjs): their perk and their own skill
  ...Object.fromEntries(Object.entries(HIDDEN_CLASSES).map(([id, h]) => [id, { can: [h.blurb, 'Use a skill no other class has', `Learn ${h.like.map((k) => CLASSES[k].name).join(', ').replace(/, ([^,]*)$/, ' and $1')} skills as often as your own`],
    goals: ['Few in the realm walk this path: make it count', 'You can go back to your old class at the Guild Hall, and return to this one later'] }])),
};

// Shown only in the designer gallery. Players never see the next form's name.
export const EVOLUTIONS = {
  goblin:    ['Goblin', 'Hobgoblin', 'Goblin Chieftain', 'Goblin Lord', 'Cragmaul Lord', 'Goblin Emperor'],
  slime:     ['Slime', 'Greater Slime', 'Elemental Slime', 'Slime Lord', 'Primordial Slime', 'Devourer Slime'],
  fairy:     ['Lumari', 'High Lumari', 'Lumari Knight', 'Lumari Noble', 'Lumari Monarch', 'Heart of the Wild'],
  lizardman: ['Lizardman', 'Lizard Warrior', 'Dragon Lizard', 'Lizard Lord', 'Wyrm Lord', 'Dragonborn Lord'],
  naga:      ['Undari', 'Serpent Undari', 'Undari Sage', 'Undari Lord', 'Abyss Undari', 'Tidemaw'],
  dragonewt: ['Dragonewt', 'Drake Knight', 'Dragon Knight', 'Lesser Dragon', 'True Dragon', 'Ancient Dragon'],
};
export const EVOLUTION_LEVELS = [1, 20, 50, 100, 200, 500];

export const ADVANCEMENTS = {
  mage:        ['Elementalist', 'Battle Elementalist', 'Arch-Elementalist', 'Sage', 'Grand Sage', 'Element Sovereign'],
  swordsman:   ['Swordsman', 'Knight', 'Sword Master', 'Blade Paragon', 'Sword Emperor', 'Sword Sovereign'],
  tank:        ['Tank', 'Guardian', 'Iron Wall', 'Fortress', 'Bastion Lord', 'Unbreakable'],
  assassin:    ['Assassin', 'Shadow', 'Nightblade', 'Phantom', 'Reaper', "Death's Shadow"],
  healer:      ['Healer', 'Mender', 'High Mender', 'Lifewarden', 'Arch-Lifewarden', 'Hand of Life'],
  blacksmith:  ['Blacksmith', 'Smith', 'Master Smith', 'Circuitsmith', 'Grand Artisan', 'Legendary Forger'],
  businessman: ['Businessman', 'Merchant', 'Trader', 'Guild Master', 'Tycoon', 'Merchant Sovereign'],
  builder:     ['Builder', 'Mason', 'Architect', 'Master Architect', 'City Builder', 'World Builder'],
  potion_maker: ['Medicine Maker', 'Apothecary', 'Chemist', 'Master Chemist', 'Grand Chemist', 'Medicine Sovereign'],
  soulbinder:  ['Corebinder', 'Corekeeper', 'Lantern Bearer', 'Host Marshal', 'Warden of Cores', 'Sovereign of the Host'],
  farmer:      ['Farmer', 'Rancher', 'Harvest Master', 'Land Steward', 'Grand Steward', 'Lord of Harvest'],
  child:       ['Child', 'Child', 'Child', 'Child', 'Child', 'Child'],
};

export const CLASS_ELEMENT = { assassin: 'Shadow', healer: 'Light', blacksmith: 'Fire', builder: 'Earth', farmer: 'Nature', potion_maker: 'Water' };
export const ELEMENTS = ['Fire', 'Water', 'Earth', 'Wind', 'Lightning', 'Nature', 'Light', 'Shadow'];

// Unique Skills live in unique.mjs
export { UNIQUE_SKILLS } from './unique.mjs';

export const SECOND_ELEMENT_CHANCE = { default: 0.2, mage: 0.35 };

// Calculated stats (rulebook: Stats → Calculated stats)
// Stat Points can also go straight into a combat stat: each point gives this much
export const TRAINED = { atk: 3, def: 2, matk: 3, mdef: 2, hp: 6 };
// Health and healing that grow with level. The admins can change these numbers on the admin board
// (they are kept on the server and sent to the game when it loads): base HP, HP added for every
// level, and how much stronger food, drink and potions heal for every level (in percent).
export const TUNING_DEFAULT = { hpBase: 50, hpPerLevel: 10, healPerLevel: 1 };
export const TUNING = { ...TUNING_DEFAULT };
export function cleanTuning(t = {}) {
  const n = (v, min, max, d) => (Number.isFinite(Number(v)) && Number(v) >= min && Number(v) <= max ? Number(v) : d);
  return { hpBase: n(t.hpBase, 1, 1e6, TUNING_DEFAULT.hpBase), hpPerLevel: n(t.hpPerLevel, 0, 1e4, TUNING_DEFAULT.hpPerLevel), healPerLevel: n(t.healPerLevel, 0, 100, TUNING_DEFAULT.healPerLevel) };
}
export function setTuning(t) { Object.assign(TUNING, cleanTuning(t)); }
// a heal from food, drink or a potion, made stronger by your level
export const levelHeal = (n, level = 1) => Math.round(n * (1 + ((level || 1) - 1) * TUNING.healPerLevel / 100));
// `extraHp`: HP an admin gave this one character on top
export function derivedStats(s, level = 1, t = {}, extraHp = 0) {
  const d = {
    // grows with Stamina, Strength and level (death is final, so there's a good amount of it)
    hp: Math.round(TUNING.hpBase + s.sta * 10 + s.str * 2 + level * TUNING.hpPerLevel + (Number(extraHp) || 0)),
    sp: Math.round(10 + s.int * 2 + level),
    atk: Math.round(s.str * 2 + s.dex * 0.5),
    matk: Math.round(s.int * 2 + s.dex * 0.5),
    def: Math.round(s.sta * 0.8 + s.str * 0.2),
    mdef: Math.round(s.int + s.sta * 0.5),
  };
  for (const k of Object.keys(TRAINED)) d[k] += (t[k] || 0) * TRAINED[k];
  return d;
}

// Resting (standing still, or sleeping) only heals you up to a share of your HP; past that you need
// food, drink, potions or a healing skill. Low levels rely on food most; the cap rises with level.
// Falls. The stronger you are, the higher you can drop unhurt and the less a hard landing takes:
// level, Agility (landing well) and Stamina (a tough body) raise the safe height by up to 16 m and
// soften the blow, along with size and DEF. Toughness can take off at most 80% of a fall, so a
// very high drop still hurts badly, and a long enough one still kills. Returns the share of max HP lost.
export const FALL_EXTRA_MAX = 16, FALL_FLOOR = 0.2;
const fallMight = (level, s) => (level || 1) / 100 + ((s.agi || 0) + (s.sta || 0)) / 200;
export function fallSafe(bodyH = 1.75, level = 1, s = {}) {
  const might = fallMight(level, s);
  return Math.max(4, bodyH * 2.3) + Math.min(FALL_EXTRA_MAX, 4 * might ** 0.7);
}
export function fallShare(fell, bodyH = 1.75, level = 1, s = {}, def = 0) {
  const safe = fallSafe(bodyH, level, s);
  if (!(fell > safe)) return 0;
  const raw = (fell - safe) * 0.035;
  const tough = (bodyH / 1.75) ** 1.5 * (1 + (level || 1) / 150) * (1 + def / 150) * (1 + ((s.agi || 0) + (s.sta || 0)) / 300);
  return Math.min(1.2, Math.max(raw * FALL_FLOOR, raw / tough));
}
// The chance a hard landing breaks a bone. Stronger bodies need a harder fall before a bone can go
// (a share of 25% of max HP for a new player, up to 45%) and break far less often, but a terrible
// fall can still break the strongest (never under 15% of the usual chance).
export function breakChance(share, level = 1, s = {}) {
  const might = fallMight(level, s);
  if (share < 0.25 + Math.min(0.2, might * 0.03)) return 0;
  return Math.min(0.9, share * 1.5) * Math.max(0.15, 1 / (1 + might));
}

// Climbing cliffs (world.js, parkour.js). More Stamina: each second on a cliff costs less of the
// stamina pool, so you hold on longer (up to 4x as long). More Agility and Strength: you climb faster
// (up to 2.5x the starting pace). New ~8 s and 0.9 m/s; Lv100 ~13 s and 1.2 m/s; capped from ~Lv400.
export const CLIMB_COST = 14, CLIMB_PACE = 0.9;
// Fighting in deep water works, only slower: blows, skills and spells take this much longer
export const WATER_FIGHT = 1.4;
export const climbCost = (s = {}) => CLIMB_COST / Math.min(4, 1 + (s.sta || 0) / 100);
export const climbSpeed = (s = {}) => CLIMB_PACE * (1 + Math.min(1.5, (s.agi || 0) * 0.002 + (s.str || 0) * 0.0015));
// You only climb a cliff face you go at: into = how straight you face or walk up it (1 head-on, 0
// along it, -1 straight away from it). faceAbove/faceBelow: the ground a metre up / down the slope is
// cliff too; steep: how steep it is where you stand. You take hold walking at it (within ~70°); once
// on, you can edge along it, and you let go the moment you walk or turn away. Standing still you only
// hang on in the middle of a steep face (cliff above and below, steeper than ~54°): on an edge, at a
// foot or on a steep bank you just stand. Fighting (a blow in the last 2 s, or locked on) you never climb.
export const CLIMB_START = 0.35, CLIMB_KEEP = -0.2, CLIMB_HANG = 1.4, CLIMB_FIGHT_S = 2;
export function climbsOn({ into, wasClimbing, moving, fighting, steep, faceAbove, faceBelow }) {
  if (fighting || !faceAbove) return false; // (at the top edge the ground above is flat: you step up onto it)
  if (moving) return into > (wasClimbing ? CLIMB_KEEP : CLIMB_START);
  return wasClimbing && faceBelow && steep >= CLIMB_HANG && into > CLIMB_KEEP;
}

export const restCap = (level, sleeping = false) => Math.min(sleeping ? 0.9 : 0.7, 0.35 + (level || 1) * 0.0035 + (sleeping ? 0.2 : 0));

export function startingStats(raceId, classId) {
  const base = RACES[raceId].stats;
  const bonus = CLASSES[classId].bonus;
  const out = {};
  for (const k of MAIN_STATS) out[k] = base[k] + (bonus[k] || 0);
  return out;
}

export function rankFor(level) {
  const ranks = [[1001, 'Overlord'], [700, 'Sovereign'], [500, 'Mythic'], [300, 'Legend'], [200, 'Hero'],
    [150, 'Champion'], [100, 'Elite'], [50, 'Veteran'], [20, 'Adept'], [10, 'Apprentice'], [1, 'Wanderer']];
  return ranks.find(([min]) => level >= min)[1];
}

// EXP needed to go from `level` to `level + 1` (rulebook: Levelling → EXP formulas)
export const KEY_LEVELS = [20, 50, 100, 150, 200, 300, 400, 500, 700, 1000];
const roundNice = (x) => {
  const m = 10 ** Math.max(String(Math.floor(x)).length - 2, 0);
  return Math.round(x / m) * m;
};
function normalExp(level) {
  return level < 20 ? 30 + 18 * (level - 1) : roundNice(600 * (level / 20) ** 1.8);
}
export function expToNext(level, raceId) {
  let need = normalExp(level);
  if (KEY_LEVELS.includes(level + 1)) need = level < 20 ? 600 : roundNice(2.5 * need);
  return Math.round(need * (RACES[raceId]?.expMult || 1));
}
// Stat Points earned by levelling from `from` up to `to`: 3 a level, 10 at a key level (the same as
// levelling up in the game). Used when an admin raises a level, so the points come with it.
export function pointsForLevels(from, to) {
  let n = 0;
  for (let l = from + 1; l <= to; l++) n += KEY_LEVELS.includes(l) ? 10 : 3;
  return n;
}
// Spreading Stat Points by a plan instead of one at a time (offered after a big level jump, e.g. an
// admin raising someone to level 1000 with 3,000+ points to place). Shown first as a preview; like any
// placed points they can't be taken back once confirmed. 'build' follows the character: their race's
// starting stats, three times their class bonus, and a large share for the class's main stat.
export const SPREAD_PLANS = {
  build: { name: 'Class build', text: 'Follows your race and class, most into your class\'s main stat' },
  even:  { name: 'Even',        text: 'The same into all five stats' },
  might: { name: 'Warrior',     text: 'Strength and Stamina first' },
  swift: { name: 'Swift',       text: 'Agility and Dexterity first' },
  magic: { name: 'Element power',       text: 'Intelligence first, some Stamina' },
  tough: { name: 'Tough',       text: 'Stamina first, then Strength' },
};
const PLAN_WEIGHTS = {
  even: { str: 1, agi: 1, dex: 1, sta: 1, int: 1 },
  might: { str: 4, agi: 1, dex: 2, sta: 3, int: 0 },
  swift: { str: 1, agi: 4, dex: 4, sta: 1, int: 0 },
  magic: { str: 0, agi: 1, dex: 2, sta: 2, int: 5 },
  tough: { str: 3, agi: 1, dex: 0, sta: 5, int: 1 },
};
function buildWeights(c) {
  const base = RACES[c.race]?.stats || {}, cls = CLASSES[c.cls] || {};
  // +4 each so no stat is left bare, and +4 more Stamina so every build keeps enough HP
  return Object.fromEntries(MAIN_STATS.map((k) => [k, 4 + (base[k] || 5) + 3 * (cls.bonus?.[k] || 0) + (cls.main === k ? 10 : 0) + (k === 'sta' ? 4 : 0)]));
}
// { str, agi, dex, sta, int } adding up to exactly `n` (largest share first for the odd points)
export function spreadPoints(c, n, plan = 'build') {
  n = Math.max(0, Math.floor(Number(n) || 0));
  const w = plan === 'build' ? buildWeights(c) : PLAN_WEIGHTS[plan] || PLAN_WEIGHTS.even;
  const sum = MAIN_STATS.reduce((a, k) => a + w[k], 0);
  const out = {}, rest = [];
  let left = n;
  for (const k of MAIN_STATS) { const exact = n * w[k] / sum; out[k] = Math.floor(exact); left -= out[k]; rest.push([exact - out[k], w[k], k]); }
  rest.sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  for (let i = 0; left > 0; i++, left--) out[rest[i % rest.length][2]]++;
  return out;
}
// EXP for beating a wild monster, on average (each kill gives between 0.8 and 1.2 times this). Every
// level of monster gives more than the one below it, so that about 15 monsters of your own level take
// you up a level at the start, rising slowly to about 40 by level 500. A level 1 monster gives 2, a
// level 10 one about 12. An evolved one gives a tenth more for each evolution.
// A common monster's health and attack at a level (bosses, beasts and animals multiply these).
// Health is set so a monster about your level takes 3 or 4 good blows.
export const monsterHp = (level) => 50 + level * 14;
export const monsterAtk = (level) => 7 + level * 1.5;
export function killExp(level, stage = 0) {
  return Math.max(2, normalExp(level) / (15 + level / 20)) * (1 + 0.1 * (stage || 0));
}
export const rollKillExp = (level, stage = 0, rnd = Math.random) => Math.max(1, Math.round(killExp(level, stage) * (0.8 + 0.4 * rnd())));
// `gap` = your level minus the monster's. A monster above you gives a twentieth more for each level
// it is above you (up to half as much again). One far below teaches you little: from 5 levels under
// you, a twelfth less for each level more, down to a quarter (so a level 10 monster still gives
// several times what a level 1 one does).
export const killExpScale = (gap) => (gap < 0 ? 1 + Math.min(0.5, -gap * 0.05) : gap <= 5 ? 1 : Math.max(0.25, 1 - (gap - 5) / 12));

// Appearance options offered at creation. Colours are hex strings.
export const APPEARANCE = {
  elf:       { skin: ['#c9b48a', '#9fb38a', '#b7a6c9', '#d9c7a8'], accent: ['#e8e2c8', '#3b2a1e', '#7fbf6a', '#c0c8d8'], eyes: ['#7fe0a8', '#8fc7ff', '#f2d16b', '#c58cff'] },
  dwarf:     { skin: ['#8e8a84', '#a08670', '#6f7a80', '#b09a7a'], accent: ['#b5562a', '#2b2622', '#d8d2c4', '#a77b3a'], eyes: ['#5fb0ff', '#ffb347', '#8fe07f', '#e0e0e0'] },
  hobbit:    { skin: ['#c99b6d', '#a7764f', '#d8b48a', '#8a6a4a'], accent: ['#6b3f1f', '#2f2018', '#c78a3a', '#9a5a2a'], eyes: ['#5a8f4a', '#4a6fa5', '#8a5a2a', '#3a3a3a'] },
  giant:     { skin: ['#8f8778', '#7d8a8f', '#9a7f6a', '#6f7a64'], accent: ['#e8e0cc', '#4a3a2a', '#9aa3a8', '#c9b98f'], eyes: ['#ffd36b', '#8fd3ff', '#ff8f6b', '#d0d0d0'] },
  // Kagari: skin tones, hair colours (accent) and eye colours
  beastkin:  { skin: ['#e6c4a6', '#ecd0b6', '#d6a888', '#c49478'], accent: ['#3a2a26', '#b8322a', '#e8eef4', '#16181e'], eyes: ['#e0a040', '#e8302a', '#3ac0ff', '#a890e0'] },
  goblin:    { skin: ['#5f7a36', '#5a7f3a', '#8aa35a', '#4f6f5a'], accent: ['#3a2a1e', '#8a3a2a', '#c9b98f', '#2a2a3a'], eyes: ['#ffd23f', '#ff5f3f', '#9fff7f', '#ffffff'] },
  slime:     { skin: ['#4fb3ff', '#5fe0a0', '#c07fff', '#ff7fae'], accent: ['#dff4ff', '#e6fff2', '#f2e6ff', '#ffe6f0'], eyes: ['#ffffff', '#1a1a2a', '#ffe14f', '#ff4f4f'] },
  fairy:     { skin: ['#f4dcc8', '#c8e8d8', '#dcd0f4', '#f4e8b8'], accent: ['#9fe8ff', '#ffb8f0', '#b8ffb0', '#ffe08a'], eyes: ['#5ff0ff', '#ff7fe0', '#7fff8f', '#ffd24f'] },
  lizardman: { skin: ['#4f7a4a', '#3f6a7a', '#8a7a3a', '#6a4a3a'], accent: ['#d8c88a', '#c8d8a8', '#e0b07a', '#a8c0c8'], eyes: ['#ffcf3f', '#ff6f3f', '#bfff5f', '#5fdfff'] },
  naga:      { skin: ['#2f6f6a', '#5a3f7a', '#7a6a2f', '#2f4f7a'], accent: ['#e8d8a8', '#c8a8e8', '#f0c060', '#a8e0e8'], eyes: ['#ffd700', '#7fff7f', '#ff5fbf', '#5fdfff'] },
  dragonewt: { skin: ['#9a2f2a', '#2f4f8a', '#3a3a3a', '#7a5a1a'], accent: ['#f0c060', '#c8d0e0', '#e05a2a', '#a0e0b0'], eyes: ['#ffb000', '#5fdfff', '#ff3f3f', '#e0ff5f'] },
};

// ---------- new characters (used by the server, and by the browser in preview mode) ----------

const pick = (list) => list[Math.floor(Math.random() * list.length)];

export function rollElements(raceId, classId) {
  const elements = [RACES[raceId].element];
  const classElement = CLASS_ELEMENT[classId];
  if (classElement && !elements.includes(classElement)) elements.push(classElement);
  const chance = SECOND_ELEMENT_CHANCE[classId] ?? SECOND_ELEMENT_CHANCE.default;
  if (Math.random() < chance) elements.push(pick(ELEMENTS.filter((e) => !elements.includes(e))));
  return elements;
}

export function cleanLook(raceId, look = {}) {
  const pal = APPEARANCE[raceId];
  const out = {};
  for (const key of ['skin', 'accent', 'eyes']) {
    const v = String(look[key] || '').toLowerCase();
    out[key] = pal[key].includes(v) ? v : pal[key][0];
  }
  const size = Number(look.size);
  out.size = Number.isFinite(size) ? Math.min(1.1, Math.max(0.9, Math.round(size * 100) / 100)) : 1;
  // a dragon's own choices: horn style and colour, belly plates, wing skin (data/dragons.mjs)
  if (raceId === 'dragonewt') Object.assign(out, cleanDragonLook(look));
  // a lineage chosen by the player: only the base and Commoner ones here (Noble lineages are
  // given by the server when the character has earned them)
  if (hasLineages(raceId)) out.lineage = lineagesFor(raceId, 'commoner').includes(look.lineage) ? look.lineage : BASE_LINEAGE[raceId];
  return out;
}

// Monster players can switch between their monster form and a humanoid form from level 100
export const FORM_SWITCH_LEVEL = 100;
export const mayChangeForm = (c) => c.side === 'monster' && (c.level || 1) >= FORM_SWITCH_LEVEL;

// No death is final (data/life.mjs): you always stay the same character. Only an admin can set a
// character aside (server/admin.js); the account's next one then keeps the Unique Skill and its
// Awakenings, which is all `keep` is read for.
export function rebornWith(character, keep) {
  const skill = uniqueByName(keep?.uniqueSkill?.name);
  // Appraisal is kept only while nobody else has been given it (the server checks)
  if (skill && !(skill.kind === 'appraise' && keep?.appraisalGone)) character.uniqueSkill = uniqueSlot({ ...skill, rank: keep.uniqueSkill.rank });
  if (keep?.awaken > 0) character.awaken = { n: Math.min(5, Math.floor(keep.awaken)), failAt: 0 };
  return character;
}

// Returns { character } or { error }.
export function newCharacter(name, { side, race: raceId, cls: classId, form, look }, { takenUniques, held, appraisal } = {}) {
  const race = RACES[raceId];
  if (!race) return { error: 'Please choose a race.' };
  if (!CLASSES[classId]) return { error: 'Please choose a class.' };
  if (CLASSES[classId].dark || (CLASSES[classId].hidden && classId !== 'child')) return { error: 'That class can\'t be chosen.' };
  if (side && side !== race.side) return { error: 'That race is not on the side you chose.' };
  return {
    character: {
      name,
      side: race.side,
      race: raceId,
      cls: classId,
      form: race.side === 'monster' ? (form === 'humanoid' ? 'humanoid' : 'monster') : 'humanoid',
      look: cleanLook(raceId, look),
      level: 1,
      exp: 0,
      stage: 0,
      stats: startingStats(raceId, classId),
      unspentPoints: 0,
      uniquePoints: 0,
      fatigue: 0,
      coins: 100,
      titles: [],
      elements: rollElements(raceId, classId),
      // one nobody else holds, while there are any left (the server says which are taken)
      uniqueSkill: uniqueSlot(pickUnique(takenUniques, Math.random, { held, appraisal })),
      skills: [],
      // A new character starts at a random safe zone (waystone) on their home continent
      location: startLocation(race.home),
      worldV: WORLD_VERSION, // made in the bigger world (see moveToNewWorld)
      hp: null, // current HP; null means full
      inventory: [...(STARTER_ITEMS[classId] || []), ['bread', 3], ['water_flask', 3], ['herbal_tea', 2]].map(([id, n]) => ({ id, n })),
      equipped: { weapon: null },
      createdAt: new Date().toISOString(),
    },
  };
}

// The Ceremony of Revealing: a child of 7 becomes `cls`. The class's bonus points are added, its
// element (and maybe another) joins the race's, and its starting kit is handed over.
export function growUp(c, cls) {
  if (c.cls !== 'child' || !CLASSES[cls] || CLASSES[cls].hidden) return false;
  for (const [k, v] of Object.entries(CLASSES[cls].bonus)) c.stats[k] = (c.stats[k] || 0) + v;
  c.cls = cls;
  for (const e of rollElements(c.race, cls)) if (!c.elements.includes(e)) c.elements.push(e);
  for (const [id, n] of STARTER_ITEMS[cls] || []) {
    const have = c.inventory.find((x) => x.id === id && !x.uid);
    if (have) have.n += n; else c.inventory.push({ id, n });
  }
  if (c.child?.family) c.family = c.child.family;
  c.grown = { cls, at: new Date().toISOString(), school: c.child?.school || null };
  c.grownPlay = c.playMs || 0; // from now on, parents must be visited (see visitDue)
  delete c.child;
  return true;
}

export function startLocation(homeName) {
  // Player races start in the Central City; monster races at a spawn point in their homeland
  const home = homePlace(homeName);
  const choices = home.id === 'central' ? [home] : PLACES.filter((p) => p.region === home.region && !p.village && !p.city);
  const place = choices[Math.floor(Math.random() * choices.length)] || home;
  const { x, z } = toWorld(place.px, place.py);
  return { area: place.name, x, y: 0, z: z + 6, heading: Math.PI };
}
