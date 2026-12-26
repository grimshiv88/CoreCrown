// Your character's progress while playing: HP and SP, EXP and levels, coins, the bag and what you wear.
// Every change is saved to the server a moment later.
import { powerMoves, powerLevel, usePoints } from './data/corepowers.mjs';
import { isArtifact, settleBag } from './data/artifacts.mjs';
import { BOATS, boatItem, buildFee, SELL_SHARE, HIRE_MS, cleanBoatOut, cleanBoatBuild, cleanBerths, cleanSkipper, BERTH_FEES, SKIPPER_DAY, DAY_MS as BOAT_DAY, weekFee } from './data/boats.mjs';
import { startFound, surveyTime, mayChart, checkLandName } from './data/discovery.mjs';
import { wildLand } from './data/world-layout.mjs';
import { CLASSES, RACES, KEY_LEVELS, derivedStats, fallShare, breakChance, expToNext, mayChangeForm, levelHeal, setTuning } from './data/game-data.mjs';
import { MINT } from './data/money.mjs';
import { HUNGER_MAX, fillOf, STARVE_ATK } from './data/hunger.mjs';
import { tankLevel, fillTank, TANK_MAX } from './data/tank.mjs';
import { cleanBeds } from './data/crops.mjs';
import { cleanHerd } from './data/livestock.mjs';
import { ruinVillage, rebuildVillage, folkFell, regrowFolk, levelVillage } from './data/mobvillages.mjs';
import { smithAt, orderMaxOf, LEGEND, isLegend, cleanArts, artEye, trialPiece, markable, markFee, markWorth } from './data/smiths.mjs';
import { ITEMS, shopStock, stockOf, gearLevel, orderDesigns, orderTop, orderFor, orderCost, ORDER, BAG_SLOTS, BAG_MAX, RECIPES, SLOTS, isGear, slotOf, sellPrice, upgraded, mergeCost, evolvedName, POTION_MAKER, BREWS, brewCost, brewSeconds, brewHerbs, forgeCost, forgeLevel, workshopLevel, SMELT, SMELT_SCRAP, rankOf, gearSkillSlots, stoneOutFee, mythicSkill, marketStock, marketPrice, MARKETS, BOT_BUY_SHARE, isPlainGear, bagSpaces, stacksOf, stackKey, isOwned } from './data/items.mjs';
import { mergeOutcome } from './data/merges.mjs';
import { buyFactor, sellFactor, marketLand, landAt, SALTWOOD, SALTWOOD_LOGS } from './data/goods.mjs';
import { HOT_SLOTS, cleanHotbar, cleanHotPick } from './data/hotbar.mjs';
import { withQuality, qualityOf, makeOf, inlayOf, tidyName, nameShape, bestHammer } from './data/forging.mjs';
import { attributes, wearFrom, repairPrice, repairMetal } from './data/forgeprint.mjs';
import { cleanText } from './data/social.mjs';
import { deathOutcome, applyRise, setDeathWaitForAll } from './data/life.mjs';
import { PERKS, SOCIAL_SKILL } from './data/standing.mjs';
import { HIDDEN_CLASSES, perkOf, bumpTally, GIANT_GAP, BRINK_SHARE } from './data/hiddenclasses.mjs';
import { DISCOVERIES, knownOf, discoverCheck } from './data/discoveries.mjs';
import { BODYGUARDS, HIRE_SPANS, hireCost, guardActive } from './data/hire.mjs';
import { JOBS, jobOf, newJob, startShift, shiftTasks, shiftDone, shiftBonus, forgedWage, SHIFT_EXP, WATCH_BELOW } from './data/jobs.mjs';
import { DAY_PASS, DAY_PASS_MS } from './data/citypass.mjs';
import { visaCheck, stampVisa, banVisa } from './data/visas.mjs';
import { cleanCountry } from './data/countries.mjs';
import { WEDDING_FEE, ADOPT_FEE, MAX_CHILDREN, newChild, nextChildIn } from './data/family.mjs';
import { canMarry } from './data/life.mjs';
import { ageOf, childStatShare, classOdds, SCHOOLS, TRAIN_FULL_MS, visitDue, CHILD_MAX_LEVEL, TRAIN_EXP, TRAIN_HIT_EXP, TECHNIQUE_AT, SCHOOL_TECHNIQUES } from './data/birth.mjs';
import { PACT_PCT, DARK_MATK_PCT, DARK_SPELL_EVERY, BOOK_ID, bookStops, spellStrength } from './data/cults.mjs';
import { GUILD_HALL_LEVEL, CARD_FEE, assess, mayTake } from './data/guildcard.mjs';
import { fillBoard, progressOf, questsToday, QUESTS_PER_DAY, BOARDS } from './quests.js';
import { rankProofs, TRIAL_LEVEL, UNIQUE_RANKS } from './data/unique.mjs';
import { beastPower } from './data/beastpower.mjs';
import { gameTime, DAY_MS, now as realmNow } from './data/clock.mjs';
import { legByKey, cargoOf, escortPay, JOIN_LATE_MS } from './data/caravans.mjs';
import { TITLES, cleanDeeds, addDeed, earnedTitles, holdsTitle, titleBonus, isTitle, cleanWorn, MAX_WORN } from './data/titles.mjs';

export const INJURY = {
  leg: { name: 'Broken leg', effect: 'You walk and run at 60% speed and can barely jump.' },
  arm: { name: 'Broken arm', effect: 'ATK and EATK are 30% lower.' },
  ribs: { name: 'Broken ribs', effect: 'Your GP is 30% lower.' },
};
import { BOSS_RETURNS_MS } from './data/depths.mjs';
import { portalById, portalFee, portalOpen, portalShut } from './data/portals.mjs';
import { actionFor } from './data/controls.mjs';
import { LIFE_SKILLS, LIFE_MAX, lifeLevel, cleanLifeSkills } from './data/lifeskills.mjs';
import { SKILLS, UPGRADE_EVERY, UPGRADE_STATS, SKILL_BAR, DEFAULT_KEYS, randomSkill } from './data/skills.mjs';
import { SPELLS, randomSpell, staffSlots } from './data/spells.mjs';
import { mayHold, fitsElement, renameOld } from './data/elements.mjs';
import { mentorFor, nextKnightQuest, startKnightQuest, openKnightQuests, trialsDone, cleanKnightQuests } from './data/mentors.mjs';

// A new level gives back only a little health and SP (a part of the full amount), not all of it
const LEVEL_HEAL = 0.15;
const uid = () => `g${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;

// Hand out one waiting skill at random, ready on the first free key if the bar has room
function giveSkill(c) {
  const id = randomSkill(c);
  c.skillPicks = Math.max(0, c.skillPicks - 1);
  if (!id) return null;
  c.skills.push(id);
  if (c.skillBar.length < SKILL_BAR) {
    const key = DEFAULT_KEYS.find((k) => !c.skillBar.some((b) => b.key === k)) || null;
    c.skillBar.push({ id, key });
  }
  return id;
}

// Only skills and spells of your own elements (or of none) may be held (2026-11-30). Any that aren't
// (an older save, or a new class or race) are swapped: a skill for another at random, keeping its key;
// a master's secret technique for another master's in your element (else a skill); a spell for another
// of yours, on the staff too; a Skill Stone comes out of its gear into the bag. Returns [[old, new], ...].
function matchElements(c) {
  const fits = (id) => mayHold(c, id, SKILLS[id]?.el), swaps = [];
  for (const id of c.skills.filter((x) => !fits(x))) {
    c.skills = c.skills.filter((x) => x !== id);
    const to = randomSkill(c);
    if (to) c.skills.push(to);
    swaps.push([id, to]);
  }
  for (const id of c.mastered.filter((x) => !fits(x))) {
    c.mastered = c.mastered.filter((x) => x !== id);
    let to = Object.keys(SKILLS).find((k) => SKILLS[k].mastery && !c.mastered.includes(k) && fits(k));
    if (to) c.mastered.push(to); else if ((to = randomSkill(c))) c.skills.push(to);
    swaps.push([id, to || null]);
  }
  for (const b of c.skillBar) b.id = swaps.find(([from]) => from === b.id)?.[1] ?? b.id;
  for (const s of c.inventory) {
    for (const id of (s.skills || []).filter((x) => !fits(x))) {
      s.skills = s.skills.filter((x) => x !== id);
      c.inventory.push({ id: `stone_${id}`, n: 1 }); // (piled with any others by the tidy that follows)
      swaps.push([id, `stone_${id}`]);
    }
  }
  c.skillBar = c.skillBar.filter((b) => b.id && fits(b.id));
  for (const id of c.spells.filter((x) => !mayHold(c, x, SPELLS[x].element))) {
    c.spells = c.spells.filter((x) => x !== id);
    const to = randomSpell(c);
    if (to) c.spells.push(to);
    for (const s of c.inventory) if (s.spells) s.spells = s.spells.map((x) => (x === id ? to : x)).filter(Boolean);
    swaps.push([id, to]);
  }
  return swaps;
}

// Spells due by now. Magic is the Dark Side's alone: joining gives a spell in each of your elements
// at once, then one every 10 levels (and one more for a Mage). Nobody else learns spells.
const magical = (c) => c.pact === 'dark' || c.cls === 'mage';
const spellGap = () => DARK_SPELL_EVERY;
const spellsDue = (c) => (!magical(c) ? 0 : (c.cls === 'mage' ? 1 : 0) + (c.pact === 'dark' ? (c.elements?.length || 1) : 0) + Math.floor(c.level / DARK_SPELL_EVERY));
function giveSpell(c) {
  if (!c.elements?.length) c.elements = [RACES[c.race]?.element].filter(Boolean);
  const id = randomSpell(c);
  if (id) c.spells.push(id);
  return id;
}

export function createProgress(c, { save, onChange, onEvent }) {
  let noDeath = false; // an admin's Can't die power is on
  let shielded = false; // nothing can hurt you (prayer time, until you move again)
  const swapped = []; // skills and spells swapped by matchElements, until the game tells you
  // The character as loaded is put in order (older saves, things still due). Done again when the game's
  // owner changes it while you play (see replace).
  function settle(first) {
    // the admins' health and healing numbers, sent with the character (see TUNING)
    if (c.tuning) { setTuning(c.tuning); delete c.tuning; }
    // the death wait switched off for everyone by an admin (data/life.mjs)
    if ('deathWaitAllOff' in c) { setDeathWaitForAll(c.deathWaitAllOff); delete c.deathWaitAllOff; }
    c.inventory ||= [];
    c.equipped = { ...Object.fromEntries(SLOTS.map(([s]) => [s, null])), ...(c.equipped || {}) };
    c.boosts ||= [];
    c.torches ||= [];
    c.tent ??= null; // where your tent is pitched
    c.fatigue ??= 0;
    renameOld(c); // (saved before the Dark element became Shadow: data/elements.mjs)
    c.hunger ??= HUNGER_MAX; // your Energy: how charged your Heart Gem is (data/hunger.mjs)
    c.crops = cleanBeds(c.crops); // the beds you have planted (data/crops.mjs)
    c.livestock = cleanHerd(c.livestock); // your farm animals let out on your land (data/livestock.mjs)
    c.petNames ??= {}; // what you named your dragon or mount (by its item id), for voice commands
    c.mount ??= null; // where you left your mount: { item, x, z, fed }
    c.pack ??= []; // the other tamed creatures out with you as companions (riding.js)
    c.chosenMount ??= null; // the mount the Mount key calls (picked in the Pets, mounts & ships window)
    c.bagExtra = Math.max(0, Math.min(BAG_MAX - BAG_SLOTS, c.bagExtra || 0)); // slots added by bag upgrades
    c.pets ??= {}; // each pet's own record, by its item id (data/pets.mjs)
    c.boat = cleanBoatOut(c.boat); // the boat you have on the water: { id, x, z, h, hire } (data/boats.mjs)
    c.boatBuild = cleanBoatBuild(c.boatBuild); // the boat a Shipwright is building for you: { id, at, done }
    c.berths = cleanBerths(c.berths); // your berths in the harbours' marinas: [{ h, id, until }]
    c.skipper = cleanSkipper(c.skipper); // when the skipper you hired goes home (0: none)
    c.forgeArts = cleanArts(c.forgeArts); // the Living Legends whose art you learned (data/smiths.mjs)
    c.found = startFound(c); // what is on your map: the lands, uncharted lands and hidden places you found (data/discovery.mjs)
    c.trained = { atk: 0, def: 0, matk: 0, mdef: 0, hp: 0, ...(c.trained || {}) }; // Stat Points put straight into ATK, DEF, MATK, MDEF or HP
    c.caves ??= {}; // cave id -> when you last beat its boss
    c.villages ??= { list: [] }; // monster villages out in the wilds
    c.potionMaker ??= null; // { until, queue: [{ id, ready }] } while a Businessman has one hired
    // titles (data/titles.mjs): the counts of deeds, the titles worn (up to 3), and the ones given (firsts, the owner's)
    c.deeds = cleanDeeds(c.deeds);
    c.titlesGiven = (c.titlesGiven || []).filter(isTitle);
    c.titlesWorn = cleanWorn(c.titlesWorn ?? [c.title]); // (older saves wore a single `title`)
    delete c.title;
    // Skills: learned ones, the ones ready on keys (the rest are kept in storage), and choices still to make
    c.skills = (c.skills || []).filter((id) => SKILLS[id]);
    c.techniques = (c.techniques || []).filter((id) => SKILLS[id]); // learned as a child at school
    c.mastered = [...new Set((c.mastered || []).filter((id) => SKILLS[id]?.mastery))]; // secret techniques, taught by masters (data/mentors.mjs)
    c.mentorLost ??= {}; // master id -> when you last lost a bout to them
    c.knightQuests = cleanKnightQuests(c.knightQuests); // the secret quests the knights have sent you (data/mentors.mjs)
    // (a skill from a Skill Stone in your gear stays on the bar while that gear is off, but only works when worn)
    c.skillBar = (c.skillBar || []).filter((b) => SKILLS[b?.id]);
    // how the bottom skill bar looks: the order of its buttons and which ones are hidden (still used by their keys)
    c.barLook = { order: Array.isArray(c.barLook?.order) ? c.barLook.order.filter((id) => typeof id === 'string') : [], hide: Array.isArray(c.barLook?.hide) ? c.barLook.hide.filter((id) => typeof id === 'string') : [] };
    // the hotbar's quick slots, and which one is in hand (data/hotbar.mjs)
    c.hotbar = cleanHotbar(c.hotbar); c.hotPick = cleanHotPick(c.hotPick);
    c.skillPicks ??= Math.max(0, Math.floor(c.level / UPGRADE_EVERY) - c.skills.length);
    // skills are given, not chosen: any still waiting are handed out now
    while (c.skillPicks > 0 && giveSkill(c));
    // Spells (cast with a staff): catch up on any due
    c.spells = (c.spells || []).filter((id) => SPELLS[id]);
    c.spellPick ??= 0;
    while (c.spells.length < spellsDue(c) && giveSpell(c));
    swapped.push(...matchElements(c));
    // time away counts as rest: fatigue falls 2 points per real minute you were gone
    if (first && c.savedAt) c.fatigue = Math.max(0, c.fatigue - ((Date.now() - c.savedAt) / 60000) * 2);
    // Each piece of gear keeps its own id so it can be equipped and upgraded (plain pieces of one kind
    // still show as one stack and share a bag space: see isPlainGear). A piece listed
    // twice under the same id is one piece (kept once), a pile of gear is split into single pieces, and
    // two piles of the same thing become one pile, so nothing shows up twice in the bag or the Shop.
    {
      const seen = new Set(), tidy = [];
      for (const s of c.inventory) {
        if (isGear(ITEMS[s.id])) {
          if (s.uid && seen.has(s.uid)) continue;
          for (let i = 0; i < Math.max(1, s.n); i++) { const one = { ...s, n: 1, uid: i === 0 && s.uid ? s.uid : uid() }; seen.add(one.uid); tidy.push(one); }
        } else {
          const pile = !s.uid && tidy.find((x) => !x.uid && x.id === s.id);
          if (pile) pile.n += s.n; else tidy.push(s);
        }
      }
      c.inventory = tidy;
    }
    // older saves stored the equipped weapon by item id
    for (const [slot, v] of Object.entries(c.equipped)) {
      if (v && !c.inventory.some((s) => s.uid === v)) c.equipped[slot] = c.inventory.find((s) => s.id === v)?.uid || null;
    }
  }
  settle(true);

  let forging = null; // the piece on the anvil right now: { id, plus }
  let shopSpot = null; // where you stood outdoors when you last went into a shop (for which city's smith it is)
  const entry = (key) => c.inventory.find((s) => s.uid === key) || c.inventory.find((s) => !s.uid && s.id === key);
  // a piece's attributes, worked out again only when its wear, repairs or print change (stats() asks
  // for them many times a frame)
  const attrMemo = new WeakMap();
  const attrsOf = (e) => {
    const m = attrMemo.get(e);
    if (m && m.dur === e.dur && m.rep === e.rep && m.fp === e.fp) return m.a;
    const a = attributes(ITEMS[e.id], e);
    attrMemo.set(e, { dur: e.dur, rep: e.rep, fp: e.fp, a });
    return a;
  };
  const gearIn = (slot) => {
    const e = c.equipped[slot] && c.inventory.find((s) => s.uid === c.equipped[slot]);
    if (!e) return null;
    const g = { ...ITEMS[e.id], entry: e, plus: e.plus || 0, q: e.q || 0, coat: e.coat || null };
    // a weapon forged heavy or light hits and swings that way, and a silver inlay makes it a little
    // stronger (see MAKES and INLAYS in data/forging.mjs)
    if ((e.w || e.inl) && g.kind === 'weapon') { const m = makeOf(e.w); g.power = Math.round(g.power * m.power * (inlayOf(e.inl)?.power || 1)); g.speed = Math.round(g.speed * m.speed * 100) / 100; }
    // the piece's own attributes from its forge print, and the wear on it (data/forgeprint.mjs): a
    // keen, well-balanced copy hits a little harder or swings a little quicker, a badly worn one hits
    // softer, and a broken one does nothing until it is mended
    if (g.kind === 'weapon' || g.kind === 'armour') {
      const a = attrsOf(e);
      g.broken = a.state.id === 'broken';
      if (g.kind === 'weapon') { g.power = Math.round(g.power * a.power); g.speed = Math.round(g.speed * a.speed * 100) / 100; }
      else if (a.state.id === 'worn' || g.broken) { g.def = Math.round((g.def || 0) * (g.broken ? 0 : a.state.power)); g.mdef = Math.round((g.mdef || 0) * (g.broken ? 0 : a.state.power)); }
    }
    return g;
  };

  // Bonuses from what you wear, and from boosters still running
  function bonus() {
    const b = { atk: 0, matk: 0, def: 0, mdef: 0, sp: 0, hp: 0 };
    for (const [slot] of SLOTS) {
      const g = gearIn(slot);
      if (!g || g.broken) continue;
      // an artifact's own gift to its wearer (data/artifacts.mjs)
      for (const [k, v] of Object.entries(g.gift || {})) b[k] += v;
      // how well a piece was forged counts too (see data/forging.mjs)
      if (g.kind === 'weapon') b[g.magic ? 'matk' : 'atk'] += withQuality(upgraded(g.power, g.plus), g.q);
      else { b.def += withQuality(upgraded(g.def || 0, g.plus), g.q); b.mdef += withQuality(upgraded(g.mdef || 0, g.plus), g.q); }
    }
    const now = Date.now();
    c.boosts = c.boosts.filter((x) => x.until > now);
    for (const x of c.boosts) if (!x.stat) b.sp += x.sp || 0;
    return b;
  }
  function stats() {
    // a child's body is still growing: only part of their stats count yet
    const share = c.child ? childStatShare(ageOf(c)) : 1;
    const base = share === 1 ? c.stats : Object.fromEntries(Object.entries(c.stats).map(([k, v]) => [k, Math.max(1, Math.round(v * share))]));
    const d = derivedStats(base, c.level, c.trained, c.extraHp);
    const b = bonus();
    // a broken arm weakens your blows; broken ribs leave you short of breath (less SP)
    const arm = (c.injury?.part === 'arm' ? 0.7 : 1) * (c.hunger <= 0 ? STARVE_ATK : 1), ribs = c.injury?.part === 'ribs' ? 0.7 : 1;
    // the worn titles' small bonuses (data/titles.mjs)
    // (at least 1 more, so even a low-level character sees it)
    const t = (k, v) => { const p = titleBonus(c, k); return p ? Math.max(Math.round(v) + 1, Math.round(v * (1 + p))) : Math.round(v); };
    return { ...d, hp: t('hp', d.hp + b.hp), sp: t('sp', (d.sp + b.sp) * ribs), atk: t('atk', (d.atk + b.atk) * arm), matk: t('matk', (d.matk + b.matk) * arm), def: t('def', d.def + b.def), mdef: t('mdef', d.mdef + b.mdef), bonus: b, base: d };
  }
  if (c.hp == null || c.hp > stats().hp) c.hp = stats().hp;
  if (c.sp == null || c.sp > stats().sp) c.sp = stats().sp;

  let saveTimer = null;
  // Life skills grow by doing them (data/lifeskills.mjs): `exp` for the skill, `times` on its tally
  c.lifeSkills = cleanLifeSkills(c.lifeSkills);
  function practise(id, exp, times = 1) {
    if (!LIFE_SKILLS[id] || !(exp > 0)) return;
    const row = (c.lifeSkills[id] ||= [0, 0]);
    const was = lifeLevel(row[0]).level;
    if (was < LIFE_MAX) row[0] += Math.round(exp);
    row[1] += times;
    const now = lifeLevel(row[0]);
    if (now.level > was) { onEvent?.('life-level', { id, level: now.level, title: now.title }); checkTitles(); }
    changed('life');
  }
  // Deeds that open a hidden class (data/hiddenclasses.mjs): the game says nothing of them until
  // halfway (a hint) and the goal (the offer)
  function tally(t, n = 1) {
    for (const x of bumpTally(c, t, n)) onEvent?.(x.open ? 'hidden-path' : 'hidden-hint', x.open || x.hint);
    changed('secrets');
  }
  // not enough coins: the game says so on screen
  // Proofs of growth for the Unique Skill's rank (see rankProofs): honest work adds up here
  c.growth = { work: 0, trials: 0, ...(c.growth || {}) };
  // grown before parents needed visiting: their clock starts now
  if (!c.child && !c.visitPlay && !c.grownPlay) c.visitPlay = c.playMs || 0;
  function work(n) {
    c.growth.work += n;
    const u = c.uniqueSkill;
    if (u && rankProofs(c).total > (u.raised || 0) && UNIQUE_RANKS.indexOf(u.born || u.rank) + (u.raised || 0) < UNIQUE_RANKS.length - 1) onEvent?.('rank-due');
  }
  // Titles earned since the game started are announced (the System window: see main.js); the ones held
  // when it loaded are not
  const held = new Set(earnedTitles(c));
  function checkTitles() {
    for (const id of earnedTitles(c)) if (!held.has(id)) { held.add(id); onEvent?.('title', TITLES[id]); }
    checkKnights();
  }
  // The knights' secret quests (data/mentors.mjs), looked at whenever a deed or a level is gained:
  // a knight whose quest your deeds have opened sends their letter, and one whose tasks you have
  // done summons you to their post.
  function checkKnights() {
    const monster = RACES[c.race]?.side === 'monster';
    const tech = nextKnightQuest(c, (el) => fitsElement(c, el));
    if (tech) {
      c.knightQuests[tech] = startKnightQuest(c, tech);
      onEvent?.('knight-letter', { tech, mentor: mentorFor(tech, monster) });
      changed('knights');
    }
    for (const t of openKnightQuests(c)) {
      if (c.knightQuests[t].called || !trialsDone(c, t)) continue;
      c.knightQuests[t].called = true;
      onEvent?.('knight-summons', { tech: t, mentor: mentorFor(t, monster) });
      changed('knights');
    }
  }
  const poor = (need) => { onEvent?.('no-funds', { need, have: c.coins }); return 'coins'; };
  function changed(what) {
    onChange?.(what);
    // saved at most every 1.5 s, so a steady trickle of changes (SP coming back) still gets saved
    saveTimer ??= setTimeout(() => { saveTimer = null; save?.(snapshot()); }, 1500);
  }
  const snapshot = () => ({
    level: c.level, exp: c.exp, coins: c.coins, hp: Math.round(c.hp), sp: Math.round(c.sp), maxHp: stats().hp, maxSp: stats().sp, stats: c.stats,
    unspentPoints: c.unspentPoints, uniquePoints: c.uniquePoints, inventory: c.inventory, equipped: c.equipped, boosts: c.boosts,
    known: c.known || [], journey: c.journey || null, tradesTaken: c.tradesTaken || [], room: c.room || null, guildQuests: c.guildQuests || [], guildNext: c.guildNext || 0, quests: c.quests, questNext: c.questNext || 0, questDay: c.questDay || null, fatigue: Math.round(c.fatigue), hunger: Math.round(c.hunger), crops: c.crops, livestock: c.livestock, mount: c.mount || null, pack: c.pack || [], chosenMount: c.chosenMount || null, bagExtra: c.bagExtra, gadgetCd: c.gadgetCd || {}, boat: c.boat || null, boatBuild: c.boatBuild || null, berths: c.berths || [], skipper: c.skipper || 0, torches: c.torches, savedAt: Date.now(), injury: c.injury || null, growth: c.growth, awaken: c.awaken || null, visitPlay: c.visitPlay || 0, neglect: !!c.neglect, guard: c.guard || null, dayPass: c.dayPass || null, visas: c.visas || [], country: c.country || null, spouse: c.spouse || null, children: c.children || [], lastChildPlay: c.lastChildPlay || 0, ageShift: c.ageShift || 0, techniques: c.techniques, forgeArts: c.forgeArts,
    tank: c.tank || {}, corePower: c.corePower || null, spells: c.spells, spellPick: c.spellPick, skills: c.skills, skillBar: c.skillBar, barLook: c.barLook, hotbar: c.hotbar, hotPick: c.hotPick, skillPicks: c.skillPicks, tent: c.tent, potionMaker: c.potionMaker, trained: c.trained, caves: c.caves, found: c.found, villages: c.villages, form: c.form, guildCard: c.guildCard || null, playMs: c.playMs || 0, pact: c.pact || null, child: c.child || null, petNames: c.petNames || {}, pets: c.pets || {}, host: c.host || null, lifeSkills: c.lifeSkills, job: c.job || null, ascent: c.ascent || null, secrets: c.secrets || {},
    deeds: c.deeds, titlesWorn: c.titlesWorn, titlesGiven: c.titlesGiven, mastered: c.mastered, mentorLost: c.mentorLost, knightQuests: c.knightQuests,
  });

  // worn gear doesn't take up room in the bag; upgrades make it bigger
  const bagSlots = () => BAG_SLOTS + c.bagExtra;
  // (plain gear of one kind shares a space, like a stack: see isPlainGear)
  // (what sits on the hotbar is kept there, out of the bag: see hotStacks)
  const used = () => bagSpaces(c.inventory, c.equipped, hotStacks());
  // whether a bag entry would fit: into a stack you already have, or into a free space
  const roomFor = (e) => bagSpaces([...c.inventory, e], c.equipped, hotStacks()) <= bagSlots();
  const count = (id) => c.inventory.reduce((n, s) => n + (s.id === id ? s.n : 0), 0);
  // `marks` is what a Blacksmith put on a piece they forged: { by, nm, inl } (see forgeEnd)
  function addItem(id, n = 1, plus = 0, q = 0, w = 0, marks = null) {
    const it = ITEMS[id];
    if (isGear(it)) {
      for (let i = 0; i < n; i++) {
        const e = { id, n: 1, uid: uid(), ...(plus ? { plus } : {}), ...(q ? { q } : {}), ...(w ? { w } : {}), ...marks };
        if (!roomFor(e)) { onEvent?.('bag-full'); return false; }
        c.inventory.push(e);
      }
    } else {
      const slot = c.inventory.find((s) => s.id === id);
      if (slot) slot.n += n;
      else if (used() < bagSlots() || isOwned(id)) c.inventory.push({ id, n });
      else { onEvent?.('bag-full'); return false; }
    }
    changed('bag');
    return true;
  }
  const plainGear = (id) => c.inventory.filter((e) => e.id === id && isPlainGear(e) && !Object.values(c.equipped).includes(e.uid));
  function hotEntryOf(i) {
    const s = c.hotbar[i];
    if (!s) return null;
    const e = entry(s.k);
    if (e && e.id === s.id) return e;
    if (isGear(ITEMS[s.id])) return plainGear(s.id)[0] || null;
    return entry(s.id) || null;
  }
  // the bag stacks kept on the hotbar: they show there and not in the bag, and take no bag space
  function hotStacks() {
    const out = new Set();
    for (let i = 0; i < HOT_SLOTS; i++) { const e = hotEntryOf(i); if (e) out.add(stackKey(e)); }
    return out;
  }
  // `key` is a gear piece's uid, or a stackable item's id
  function removeItem(key, n = 1) {
    const e = entry(key);
    if (!e || e.n < n) return false;
    if (isArtifact(e.id)) { onEvent?.('artifact-stays'); return false; }
    e.n -= n;
    if (e.n === 0) {
      c.inventory.splice(c.inventory.indexOf(e), 1);
      // Skill Stones in a piece that's gone (sold, merged, dropped) come back to the bag
      for (const id of e.skills || []) { const st = c.inventory.find((x) => x.id === `stone_${id}`); if (st) st.n += 1; else c.inventory.push({ id: `stone_${id}`, n: 1 }); }
      for (const [slot, v] of Object.entries(c.equipped)) if (e.uid && v === e.uid) c.equipped[slot] = null;
    }
    changed('bag');
    return true;
  }
  // gear worn from before the level rule (or evolved past your level) goes back in the bag
  for (const [slot] of SLOTS) { const g = c.equipped?.[slot] && entry(c.equipped[slot]); if (g && c.level < gearLevel(ITEMS[g.id], g.plus || 0)) c.equipped[slot] = null; }

  return {
    character: c,
    // the skills and spells swapped for ones of your element since last asked: [[old, new], ...]
    elementSwaps: () => swapped.splice(0),
    // The game's owner changed this character on the admin board while you play: the server's copy is
    // taken into this same object, so everything holding the character sees the change at once.
    // `keep`: what is fresher here than on the server (where you stand, your HP this moment).
    replace(fresh, keep = []) {
      const held = Object.fromEntries(keep.filter((k) => k in c).map((k) => [k, c[k]]));
      for (const k of Object.keys(c)) if (!(k in fresh) && k !== 'secretMenu') delete c[k]; // (the menu entry is worked out here)
      Object.assign(c, fresh, held);
      settle(false);
      if (swapped.length) onEvent?.('element-swaps', swapped.splice(0));
      checkTitles(); // (a title the game's owner just gave is announced)
      c.growth = { work: 0, trials: 0, ...(c.growth || {}) };
      const s = stats();
      if (c.hp == null || c.hp > s.hp) c.hp = s.hp;
      if (c.sp == null || c.sp > s.sp) c.sp = s.sp;
      changed('bag');
    },
    get bagSlots() { return bagSlots(); },
    stats,
    count,
    entry,
    addItem,
    removeItem,
    // a whole piece of gear leaving the bag as it is (onto a display stand), and coming back
    takeOut(key) {
      const e = entry(key);
      if (!e?.uid) return null;
      if (isArtifact(e.id)) { onEvent?.('artifact-stays'); return null; }
      c.inventory.splice(c.inventory.indexOf(e), 1);
      for (const [slot, v] of Object.entries(c.equipped)) if (v === e.uid) c.equipped[slot] = null;
      changed('bag');
      return e;
    },
    putBack(e) {
      if (e.uid && c.inventory.some((x) => x.uid === e.uid)) return true;
      if (!roomFor({ ...e, n: 1 })) return false;
      c.inventory.push({ ...e, n: 1 });
      changed('bag');
      return true;
    },
    bagFull: () => used() >= bagSlots(),
    roomFor,
    // An artifact you just won, or bear already (the server's list says so): it goes in even past a
    // full bag, once, under its own fixed id. One you no longer bear is taken out.
    bearArtifacts(held) {
      const before = JSON.stringify(c.inventory);
      c.inventory = settleBag(c.inventory, held);
      let worn = false;
      for (const [slot, v] of Object.entries(c.equipped)) if (v && !c.inventory.some((s) => s.uid === v)) { c.equipped[slot] = null; worn = true; }
      if (worn) changed('gear');
      if (JSON.stringify(c.inventory) !== before) changed('bag');
    },
    // A trade with another player (see data/trade.mjs): what was given leaves, what was got comes in
    // (even past a full bag: the server checked there was room, and nothing traded may be lost).
    // Each trade is taken in once: its id is remembered and saved with the bag.
    takeTrade(id, give, get) {
      c.tradesTaken ||= [];
      if (c.tradesTaken.includes(id)) return false;
      for (const it of give.items) {
        if (it.uid) { const e = c.inventory.find((x) => x.uid === it.uid); if (e) { c.inventory.splice(c.inventory.indexOf(e), 1); for (const [slot, v] of Object.entries(c.equipped)) if (v === it.uid) c.equipped[slot] = null; } }
        else { const e = c.inventory.find((x) => !x.uid && x.id === it.id); if (e) { e.n -= Math.min(e.n, it.n); if (e.n <= 0) c.inventory.splice(c.inventory.indexOf(e), 1); } }
      }
      for (const it of get.items) {
        if (!ITEMS[it.id]) continue;
        if (it.uid || isGear(ITEMS[it.id])) c.inventory.push({ ...it, n: 1, uid: it.uid && !c.inventory.some((x) => x.uid === it.uid) ? it.uid : uid() });
        else { const e = c.inventory.find((x) => !x.uid && x.id === it.id); if (e) e.n += it.n; else c.inventory.push({ id: it.id, n: it.n }); }
      }
      c.coins = Math.max(0, c.coins - (give.coins || 0)) + (get.coins || 0);
      c.tradesTaken = [...c.tradesTaken, id].slice(-50);
      practise('trading', 15);
      changed('bag'); changed('coins');
      return true;
    },
    // Mint every piece of one ore you carry into coins (see data/money.mjs MINT); returns the Copper made
    mint(id) {
      const n = count(id);
      if (!MINT[id] || !n) return 0;
      removeItem(id, n);
      const made = n * MINT[id];
      c.coins += made;
      changed('coins');
      return made;
    },
    gearIn,
    // the weapon in hand (a broken one is no weapon at all: you fight with your fists)
    weapon: () => { const g = gearIn('weapon'); return g?.broken ? null : g; },
    // Wear: a blow struck with the weapon in hand, or taken on a piece of armour (`hard`: a strong
    // blow). Says once when a piece goes badly worn, and when it breaks.
    wear(slot, hard = false) {
      const e = c.equipped[slot] && c.inventory.find((s) => s.uid === c.equipped[slot]);
      const it = e && ITEMS[e.id];
      if (!it || it.artifact || (it.kind !== 'weapon' && it.kind !== 'armour')) return null;
      const r = wearFrom(it, e, hard);
      if (!r.cost) return null;
      e.dur = r.dur;
      const now = attributes(it, e).state;
      if (now.id !== r.before.state.id && (now.id === 'worn' || now.id === 'broken')) onEvent?.('gear-wear', { name: e.nm || it.name, state: now.id, weapon: it.kind === 'weapon' });
      changed(now.id === 'broken' ? 'gear' : 'bag');
      return now.id;
    },
    // Mending a piece at a forge. A Blacksmith mends their own with metal (one of the piece's own and
    // a bundle of Firewood); anyone else pays the forge's smith. Every mend takes a little off the
    // piece's best (data/forgeprint.mjs REPAIR_FATIGUE, never below REPAIR_FLOOR).
    // 'ok', 'whole' (nothing to mend), 'parts', 'coins'
    repairCost(key) {
      const e = entry(key), it = e && ITEMS[e.id];
      if (!it || (it.kind !== 'weapon' && it.kind !== 'armour')) return null;
      const a = attributes(it, e);
      return { a, coins: repairPrice(it, a), metal: repairMetal(it), own: c.cls === 'blacksmith' };
    },
    repair(key, at = null) {
      const e = entry(key), k = this.repairCost(key);
      if (!k || !at) return 'forge';
      if (k.a.dur >= k.a.maxDur) return 'whole';
      if (k.own) {
        if (count(k.metal) < 1 || count('firewood') < 1) return 'parts';
        removeItem(k.metal, 1); removeItem('firewood', 1);
        practise('smithing', 10);
      } else {
        if (c.coins < k.coins) return 'coins';
        c.coins -= k.coins; changed('coins');
      }
      e.rep = (e.rep || 0) + 1;
      e.dur = attributes(ITEMS[e.id], e).maxDur;
      changed('gear');
      return 'ok';
    },
    isEquipped: (e) => !!e.uid && Object.values(c.equipped).includes(e.uid),
    // What to draw on the character: { weapon: item, head: item, ... }
    worn() {
      const out = {};
      for (const [slot] of SLOTS) { const g = gearIn(slot); if (g) out[slot] = g; }
      return out;
    },

    // Put on or take off. Gear can't be put on below the level it needs ('level'; see gearLevel)
    equip(key) {
      const e = entry(key);
      const it = e && ITEMS[e.id];
      if (!isGear(it)) return;
      const slot = slotOf(it);
      if (c.equipped[slot] !== e.uid && c.level < gearLevel(it, e.plus || 0)) { onEvent?.('gear-level', { name: it.name, need: gearLevel(it, e.plus || 0), weapon: it.kind === 'weapon' }); return 'level'; }
      c.equipped[slot] = c.equipped[slot] === e.uid ? null : e.uid;
      // (what an artifact added to your HP and SP goes when it comes off)
      const now = stats();
      c.hp = Math.min(c.hp, now.hp); c.sp = Math.min(c.sp, now.sp);
      changed('gear');
    },
    // ---------- the hotbar (data/hotbar.mjs) ----------
    // the bag entry a hotbar slot stands for: the piece it was set from, or another of the same kind
    // (a plain one if the piece is gone), or the pile of that item; null when you have none just now
    hotEntry: (i) => hotEntryOf(i),
    hotStacks: () => hotStacks(),
    // how many a slot has: a pile's count, or every plain piece of that gear
    hotCount(i) { const e = this.hotEntry(i); return !e ? 0 : e.uid ? (isPlainGear(e) ? Math.max(1, plainGear(e.id).length) : 1) : e.n; },
    // put a bag thing on slot i (taking it off any other slot), or clear the slot (key null)
    // (taken off the hotbar it goes back into the bag, so a full bag says 'full' and keeps it there)
    setHot(i, key) {
      if (!(i >= 0 && i < HOT_SLOTS)) return;
      const e = key && entry(key);
      const was = !key && hotEntryOf(i);
      if (was && !Object.values(c.equipped).includes(was.uid) && used() >= bagSlots()) return 'full';
      if (e) c.hotbar = c.hotbar.map((s) => (s && (s.k === key || (!e.uid && s.id === e.id)) ? null : s));
      c.hotbar[i] = e ? { k: key, id: e.id } : null;
      changed('hotbar');
    },
    swapHot(i, j) { if (i === j) return; [c.hotbar[i], c.hotbar[j]] = [c.hotbar[j], c.hotbar[i]]; changed('hotbar'); },
    // pick slot i: a weapon there goes into your hand (the hand is empty again when you pick away from it)
    pickHot(i) {
      i = ((i % HOT_SLOTS) + HOT_SLOTS) % HOT_SLOTS;
      const was = this.hotEntry(c.hotPick);
      c.hotPick = i;
      const e = this.hotEntry(i);
      if (e && ITEMS[e.id]?.kind === 'weapon') { if (c.equipped.weapon !== e.uid) this.equip(e.uid); }
      else if (was && ITEMS[was.id]?.kind === 'weapon' && c.equipped.weapon === was.uid) this.equip(was.uid);
      changed('hotbar');
    },
    // Dragged in the bag: the thing (its whole stack) swaps places with what is at `to`, or goes to
    // the end when `to` is an empty slot. Worn gear isn't in the bag and keeps its place.
    moveInBag(key, to) {
      const worn = new Set(Object.values(c.equipped).filter(Boolean));
      const out = c.inventory.filter((e) => e.uid && worn.has(e.uid));
      const stacks = stacksOf(c.inventory.filter((e) => !(e.uid && worn.has(e.uid))));
      const at = (k) => stacks.findIndex((s) => s.all.includes(entry(k)));
      const i = at(key), j = to ? at(to) : stacks.length - 1;
      if (i < 0 || j < 0 || i === j) return;
      if (to) [stacks[i], stacks[j]] = [stacks[j], stacks[i]]; else stacks.push(...stacks.splice(i, 1));
      c.inventory = [...stacks.flatMap((s) => s.all), ...out];
      changed('bag');
    },
    use(key) {
      const e = entry(key);
      const it = e && ITEMS[e.id];
      if (it?.kind !== 'food') return;
      // a bottle of an element is poured into that cell of your Element Tank (data/tank.mjs); a full cell takes none
      if (it.tank && tankLevel(c, it.tank.el) >= TANK_MAX) return 'full';
      removeItem(key, 1);
      if (it.tank) fillTank(c, it.tank.el, it.tank.n);
      if (it.boost) c.boosts.push({ sp: it.boost.sp, until: Date.now() + it.boost.minutes * 60000 });
      if (it.buff) {
        // the same kind of potion doesn't stack: drinking another starts the time again
        c.boosts = c.boosts.filter((x) => x.stat !== it.buff.stat);
        c.boosts.push({ stat: it.buff.stat, pct: it.buff.pct, until: Date.now() + it.buff.minutes * 60000 });
      }
      if (it.rest) c.fatigue = Math.max(0, c.fatigue - it.rest);
      const chef = perkOf(c.cls).food || 1; // (a Grand Charger gets more from every charge)
      if (it.heal) c.hp = Math.min(stats().hp, c.hp + levelHeal(it.heal, c.level) * chef);
      if (it.sp) c.sp = Math.min(stats().sp, c.sp + it.sp);
      c.hunger = Math.min(HUNGER_MAX, c.hunger + fillOf(e.id, it) * chef);
      changed('hp');
    },
    // ---------- hunting, cooking and the farms ----------
    // cook every piece of raw meat you carry (by a campfire); returns [[cooked id, n]]
    cookAll() {
      const out = [];
      for (const s of [...c.inventory]) {
        const to = ITEMS[s.id]?.raw;
        if (!to) continue;
        const n = s.n;
        removeItem(s.id, n);
        addItem(to, n);
        out.push([to, n]);
      }
      const cooked = out.reduce((a, [, n]) => a + n, 0);
      if (cooked) { work(cooked); practise('cooking', 3 * cooked, cooked); tally('cooked', cooked); changed('bag'); }
      return out;
    },
    has: (id) => count(id) > 0,
    // give one thing from the bag away (fed to an animal)
    giveAway(id) { if (!removeItem(id, 1)) return false; changed('bag'); return true; },
    // pay a fee (the Butcher's); false if you can't
    pay(n) { if (c.coins < n) { poor(n); return false; } c.coins -= n; changed('coins'); return true; },
    // hunger falls as you play (see world.js); `n` may be negative
    hungerBy(n) { c.hunger = Math.max(0, Math.min(HUNGER_MAX, c.hunger + n)); },

    // Shop: buying needs the level and the coins; selling pays less than the shop asks
    // buy from the ordinary shop, or from a market (by its id) when standing at one
    buy(id, market = null) {
      const it = ITEMS[id];
      const row = !market && shopStock(c).find(([sid]) => sid === id);
      if (market ? !marketStock(market, c.level, this.landOf(market), stockOf(c)).includes(id) : row && c.level < row[1]) return 'locked';
      if (!market && !row) return 'gone';
      const price = this.priceOf(id, market);
      if (it.bagSlots && bagSlots() >= BAG_MAX) return 'max';
      if (c.coins < price) return poor(price);
      // a bag upgrade is used at once: the bag is bigger for good
      if (it.bagSlots) {
        c.bagExtra = Math.min(BAG_MAX - BAG_SLOTS, c.bagExtra + it.bagSlots);
        c.coins -= price;
        changed('coins'); changed('bag');
        return 'ok';
      }
      // a bundle (of arrows) opens into the bag as what it holds
      if (!(it.unpack ? addItem(it.unpack[0], it.unpack[1]) : addItem(id, 1))) return 'full';
      c.coins -= price;
      changed('coins');
      return 'ok';
    },
    // the land a shop stands in: a waystone market's own, or else the land you are in (data/goods.mjs)
    landOf: (market = null) => marketLand(market) ?? landAt(c.location?.x, c.location?.z),
    // what an item costs you in a shop or market: less where it comes from, more where it had to be
    // carried in, and less for the higher social classes (data/standing.mjs)
    priceOf(id, market = null) {
      const land = this.landOf(market);
      const base = market ? marketPrice(market, id, land) : ITEMS[id].price * buyFactor(id, land);
      return Math.max(1, Math.round(base * (1 - (PERKS[c.social]?.shop || 0) / 100)));
    },
    // ---------- boats (data/boats.mjs; the harbour's window is harbourui.js) ----------
    // Buy one from a Shipwright. Each answer: 'ok', 'level', 'have', 'coins' or 'full'
    boatBuy(id) {
      const B = BOATS[id];
      if (c.level < B.level) return 'level';
      if (count(boatItem(id))) return 'have';
      if (c.coins < B.price) return poor(B.price);
      if (!addItem(boatItem(id), 1)) return 'full';
      c.coins -= B.price;
      changed('coins');
      return 'ok';
    },
    // Have him build one from your own timber: cheaper, but it takes a while ('busy': he is already building one for you)
    boatBuild(id, harbourId, now = Date.now()) {
      const B = BOATS[id], fee = buildFee(id, c.cls);
      if (!B?.build) return 'locked';
      if (c.level < B.level) return 'level';
      if (count(boatItem(id))) return 'have';
      if (c.boatBuild) return 'busy';
      // (he takes Saltwood in place of Logs, SALTWOOD_LOGS Logs a piece: your Logs go first)
      const has = (it) => count(it) + (it === 'log' ? count(SALTWOOD) * SALTWOOD_LOGS : 0);
      if (!B.build.needs.every(([it, n]) => has(it) >= n)) return 'needs';
      if (c.coins < fee) return poor(fee);
      for (const [it, n] of B.build.needs) {
        const own = Math.min(count(it), n);
        removeItem(it, own);
        if (it === 'log' && n > own) removeItem(SALTWOOD, Math.ceil((n - own) / SALTWOOD_LOGS));
      }
      c.coins -= fee;
      c.boatBuild = { id, at: harbourId, done: now + B.build.mins * 60000 };
      changed('coins');
      return 'ok';
    },
    // …and take it over when it is finished, at the harbour where it was built
    boatCollect(harbourId, now = Date.now()) {
      const b = c.boatBuild;
      if (!b || b.at !== harbourId || now < b.done) return 'wait';
      if (!addItem(boatItem(b.id), 1)) return 'full';
      c.boatBuild = null;
      changed('bag');
      return 'ok';
    },
    // Sell one back to a Shipwright, for half its price (her berths go with her)
    boatSell(id) {
      if (!removeItem(boatItem(id), 1)) return 0;
      c.berths = cleanBerths(c.berths).filter((b) => b.id !== id);
      const got = Math.round(BOATS[id].price * SELL_SHARE);
      c.coins += got;
      changed('coins');
      return got;
    },
    // A bolt of Sailcloth from the Shipwright's shelf
    boatCloth() {
      const price = ITEMS.sailcloth.price;
      if (c.coins < price) return poor(price);
      if (!addItem('sailcloth', 1)) return 'full';
      c.coins -= price;
      changed('coins');
      return 'ok';
    },
    // Hire one from a Harbour Master for an hour: gives when it is due back, or 'level' / 'coins'
    boatHire(id, now = Date.now()) {
      const B = BOATS[id];
      if (!B?.hire) return 'locked';
      if (c.level < B.level) return 'level';
      if (c.coins < B.hire) return poor(B.hire);
      c.coins -= B.hire;
      changed('coins');
      return now + HIRE_MS;
    },
    // ---------- berths in a harbour's marina, and a skipper (data/boats.mjs) ----------
    berths(now = Date.now()) { c.berths = cleanBerths(c.berths, now); return c.berths; },
    berthAt(harbourId, id) { return this.berths().find((b) => b.h === harbourId && b.id === id) || null; },
    // Rent a berth for a boat you own for `days` (1 or 7), or buy it for good (days 0). Renting
    // again adds the days on. Each answer: 'ok', 'boat' (you don't own her), 'have' or 'coins'
    berthTake(harbourId, id, days = 0, now = Date.now()) {
      if (!count(boatItem(id))) return 'boat';
      const F = BERTH_FEES[id], had = this.berthAt(harbourId, id);
      if (had && !had.until) return 'have';
      const fee = !days ? F.buy : days >= 7 ? weekFee(F.day) : F.day * days;
      if (c.coins < fee) return poor(fee);
      c.coins -= fee;
      if (had) had.until = days ? Math.max(had.until, now) + days * BOAT_DAY : 0;
      else c.berths.push({ h: harbourId, id, until: days ? now + days * BOAT_DAY : 0 });
      changed('coins');
      return 'ok';
    },
    // Give a berth up (nothing is paid back)
    berthLeave(harbourId, id) {
      c.berths = this.berths().filter((b) => !(b.h === harbourId && b.id === id));
      changed('bag');
    },
    // Hire a skipper for `days` (1 or 7); hiring again adds the days on. 'ok' or 'coins'
    skipperHire(days, now = Date.now()) {
      const fee = days >= 7 ? weekFee(SKIPPER_DAY) : SKIPPER_DAY * days;
      if (c.coins < fee) return poor(fee);
      c.coins -= fee;
      c.skipper = Math.max(cleanSkipper(c.skipper, now), now) + days * BOAT_DAY;
      changed('coins');
      return 'ok';
    },
    skipper: (now = Date.now()) => cleanSkipper(c.skipper, now),
    // ---------- spells on a staff ----------
    // the staff in your hand: its spells and how many it can hold
    staff() {
      const w = gearIn('weapon');
      if (!w || w.type !== 'staff') return null;
      const slots = staffSlots(rankOf(w, w.plus));
      // a staff picked up for the first time comes with your first spells on it
      w.entry.spells = w.entry.spells ? w.entry.spells.filter((id) => c.spells.includes(id)) : c.spells.slice(0, slots);
      return { entry: w.entry, spells: w.entry.spells, slots };
    },
    attachSpell(id) {
      const st = this.staff();
      if (!st) return 'staff';
      if (!c.spells.includes(id)) return 'pick';
      if (st.spells.includes(id)) return 'have';
      if (st.spells.length >= st.slots) return 'full';
      st.entry.spells.push(id);
      changed('gear');
      return 'ok';
    },
    detachSpell(id) {
      const st = this.staff();
      if (!st) return 'staff';
      st.entry.spells = st.spells.filter((x) => x !== id);
      changed('gear');
      return 'ok';
    },
    // the spell the attack key casts, and changing it
    chosenSpell() {
      const st = this.staff();
      if (!st?.spells.length) return null;
      return SPELLS[st.spells[c.spellPick % st.spells.length]];
    },
    nextSpell() {
      const st = this.staff();
      if (!st?.spells.length) return null;
      c.spellPick = (c.spellPick + 1) % st.spells.length;
      return SPELLS[st.spells[c.spellPick]];
    },
    // A tavern room: rented for a day of the realm. Sleeping in it restores everything.
    // ---- Falls and broken bones ----
    // A fall hurts past a safe height that grows with your size, level, Agility and Stamina; the same
    // things (and DEF) soften the landing (see fallShare in data/game-data.mjs). A bad one can break
    // a bone, which needs treating at The Green Vial once a day until it mends (a leg: 3, arm or ribs: 2).
    fall(fell, bodyH = 1.75) {
      const s = stats();
      const frac = fallShare(fell, bodyH, c.level, c.stats, s.def);
      if (frac <= 0) return null;
      const dmg = Math.round(s.hp * frac);
      let broke = null;
      if (Math.random() < breakChance(frac, c.level, c.stats)) {
        if (c.injury) c.injury.left = Math.min(5, c.injury.left + 1); // landing on it again sets it back
        else {
          const r = Math.random();
          const part = r < 0.6 ? 'leg' : r < 0.85 ? 'arm' : 'ribs';
          c.injury = { part, left: part === 'leg' ? 3 : 2, lastTreat: 0 };
          broke = part;
        }
        changed('hp');
      }
      return { dmg, broke };
    },
    injury() {
      const j = c.injury;
      if (!j) return null;
      const wait = Math.max(0, j.lastTreat + DAY_MS - Date.now());
      return { ...j, name: INJURY[j.part].name, effect: INJURY[j.part].effect, price: this.treatPrice(), waitMin: Math.ceil(wait / 60000) };
    },
    treatPrice: () => 150 + c.level * 8,
    // one treatment a day of the realm; the last one mends the bone
    treat() {
      const j = c.injury;
      if (!j) return 'none';
      if (j.lastTreat + DAY_MS > Date.now()) return 'wait';
      const price = this.treatPrice();
      if (c.coins < price) return poor(price);
      c.coins -= price;
      j.left -= 1; j.lastTreat = Date.now();
      if (j.left <= 0) c.injury = null;
      if (c.hp > stats().hp) c.hp = stats().hp;
      changed('coins');
      return c.injury ? 'treated' : 'healed';
    },
    // a broken leg slows you down
    // a seal just broke, or something else may have earned a proof: see if a rank climb is due
    checkRank() { work(0); },
    injurySpeed: () => (c.injury?.part === 'leg' ? 0.6 : 1),

    roomPrice: () => 20 + c.level * 2,
    room: () => (c.room?.until > Date.now() ? { minutes: Math.ceil((c.room.until - Date.now()) / 60000), n: c.room.n || 1 } : null),
    rentRoom() {
      if (this.room()) return 'have';
      const price = this.roomPrice();
      if (c.coins < price) return poor(price);
      c.coins -= price;
      c.room = { until: Date.now() + DAY_MS, n: 1 + Math.floor(Math.random() * 3) }; // one of the three rooms upstairs
      changed('coins');
      return 'ok';
    },
    // A drink ordered at the tavern counter: paid now, brought to you by the waiter (see serve)
    order(id, market) {
      const it = ITEMS[id];
      if (!it || !marketStock(market, c.level, this.landOf(market), stockOf(c)).includes(id)) return 'locked';
      const price = marketPrice(market, id, this.landOf(market));
      if (c.coins < price) return poor(price);
      c.coins -= price;
      changed('coins');
      return 'ok';
    },
    // the waiter brings it: you drink it at once (it does what it would from the bag, and a fresh
    // drink at the table gives a little more)
    serve(id) {
      const it = ITEMS[id];
      if (!it) return;
      if (it.heal) c.hp = Math.min(stats().hp, c.hp + levelHeal(Math.round(it.heal * 1.25), c.level));
      if (it.sp) c.sp = Math.min(stats().sp, c.sp + Math.round(it.sp * 1.25));
      if (it.rest) c.fatigue = Math.max(0, c.fatigue - it.rest);
      if (it.boost) c.boosts.push({ sp: it.boost.sp, until: Date.now() + it.boost.minutes * 60000 });
      c.hunger = Math.min(HUNGER_MAX, c.hunger + fillOf(id, it));
      changed('hp');
    },
    sleepInRoom() {
      if (!this.room()) return 'none';
      const s = this.stats();
      c.hp = s.hp; c.sp = s.sp; c.fatigue = 0;
      changed('hp');
      return 'ok';
    },
    // the city's own shops (bots) pay less than ordinary shops; goods from other lands fetch more
    sellPrice(e, market = null) {
      const land = this.landOf(market);
      return Math.max(1, Math.floor(sellPrice(ITEMS[e.id], e.plus || 0, c.cls) * qualityOf(e.q).mult * (inlayOf(e.inl)?.worth || 1) * markWorth(e.mk) * (MARKETS[market]?.bot ? BOT_BUY_SHARE : 1) * sellFactor(e.id, land)));
    },
    // sells `n` of an item (all of them when n is left out); returns the coins earned
    sell(key, n = 1, market = null) {
      const e = entry(key);
      if (!e || ITEMS[e.id]?.bound) return 0;
      n = Math.min(n ?? e.n, e.n);
      const price = this.sellPrice(e, market);
      if (!removeItem(key, n)) return 0;
      c.coins += price * n;
      work(3 * n);
      practise('trading', Math.min(40, 2 + Math.round(Math.sqrt(price * n))));
      changed('coins');
      return price * n;
    },
    // sells every loose plain piece of one kind of gear (no upgrades or skills set in it); returns the coins earned
    sellAllOf(id, market = null) {
      let got = 0;
      for (const e of plainGear(id)) got += this.sell(e.uid, 1, market);
      return got;
    },
    // the loose pieces of one kind of gear that are all the same (no upgrades, quality, maker, inlay, skills, coating or spells),
    // shown in the Shop as one row
    plainGear,
    canCraft: (r) => r.needs.every(([id, n]) => count(id) >= n),
    craft(r) {
      if (!r.needs.every(([id, n]) => count(id) >= n)) return;
      for (const [id, n] of r.needs) removeItem(id, n);
      addItem(r.makes, 1);
    },
    recipes: RECIPES,

    // A potion's strength still running: % more ATK, DEF or speed
    boostPct(stat) {
      const now = Date.now();
      // a cult's dark pact strengthens attacks and magic for good
      const pact = c.pact !== 'dark' ? 0 : stat === 'atk' ? PACT_PCT : stat === 'matk' ? DARK_MATK_PCT : 0;
      return pact + c.boosts.reduce((n, x) => (x.stat === stat && x.until > now ? n + x.pct : n), 0);
    },
    // The reward for answering a cult: { pact: 'dark', coins } (and magic: the spells now due) or
    // { pact: 'holy', book: true }. Returns the spells it gave.
    takePact(r) {
      if (!r) return [];
      c.pact = r.pact;
      if (r.coins) c.coins += r.coins;
      if (r.book && !count(BOOK_ID)) addItem(BOOK_ID, 1);
      const given = [];
      let id;
      while (c.spells.length < spellsDue(c) && (id = giveSpell(c))) given.push(id);
      changed('coins'); changed('stats'); changed('bag');
      return given;
    },
    // A Dark Side spell hits you (once players can fight each other): the Book of the Dawn stops all
    // or part of it. Returns the damage left.
    darkSpellHit(dmg, casterInt, power) {
      if (!count(BOOK_ID)) return dmg;
      return Math.round(dmg * (1 - bookStops(c.stats.int, spellStrength(casterInt, power))));
    },
    // ---------- childhood ----------
    age: () => ageOf(c),
    // choose the school to train at (training already done at others is kept)
    setSchool(cls) { if (c.child && SCHOOLS[cls]) { c.child.school = cls; changed('child'); } },
    // time spent training at your school, while at the Academy
    // a minute (or `ms`) of training on your Academy's training mat: it counts towards your class, raises
    // your level (up to CHILD_MAX_LEVEL) and in time teaches the school's techniques
    train(ms) {
      const school = c.child?.school;
      if (!school) return;
      c.child.train ||= {};
      c.child.train[school] = Math.min(TRAIN_FULL_MS, (c.child.train[school] || 0) + ms);
      if (c.level < CHILD_MAX_LEVEL) this.gainExp(Math.max(1, Math.round(expToNext(c.level, c.race) * TRAIN_EXP * (ms / 60000))));
      const done = c.child.train[school] / TRAIN_FULL_MS;
      (SCHOOL_TECHNIQUES[school] || []).forEach((id, i) => {
        if (done >= TECHNIQUE_AT[i] && !c.techniques.includes(id)) { c.techniques.push(id); onEvent?.('technique', { id }); }
      });
      changed('child');
    },
    // a swing at practice on your Academy's mat: a little EXP each time (up to CHILD_MAX_LEVEL).
    // Returns the EXP gained.
    trainHit() {
      if (!c.child?.school || c.level >= CHILD_MAX_LEVEL) return 0;
      const exp = Math.max(1, Math.round(expToNext(c.level, c.race) * TRAIN_HIT_EXP));
      this.gainExp(exp);
      return exp;
    },
    classOdds: () => classOdds(c),
    // the Ceremony is over: the grown-up character from the server takes the child's place
    grownUp(g) {
      Object.assign(c, { cls: g.cls, stats: g.stats, elements: g.elements, inventory: g.inventory, grown: g.grown });
      delete c.child;
      changed('stats'); changed('bag'); changed('form');
    },
    // Joined the Dark Side and took the Mage class (the server has done the same)
    becameMage(cls, stats) {
      c.cls = cls;
      c.stats = { ...c.stats, ...stats };
      let id;
      while (c.spells.length < spellsDue(c) && (id = giveSpell(c))) onEvent?.('spell', { id });
      changed('stats');
    },
    // Stripped by the cult: its powers go, and every coin it gave (as far as you have them)
    loseCult(coins) {
      c.pact = null;
      c.coins = Math.max(0, c.coins - (coins || 0));
      changed('coins');
    },

    // Blacksmiths merge two pieces of the same sub-category (see the merge book in merges.mjs): the
    // first becomes what the pair makes, the second is used up. Every merge costs coins (and monster
    // parts from Uncommon up), priced by what comes out.
    canMerge: () => c.cls === 'blacksmith',
    mergeCost(aKey, bKey) {
      const a = entry(aKey), b = bKey ? entry(bKey) : null;
      if (!a) return null;
      const out = b && a !== b ? mergeOutcome(a, b) : null;
      return out ? mergeCost(ITEMS[out.id], Math.max(0, out.plus - 1)) : mergeCost(ITEMS[a.id], a.plus || 0);
    },
    canPay: (cost) => c.coins >= cost.coins && cost.needs.every(([id, n]) => count(id) >= n),
    mergePreview(aKey, bKey) {
      const a = entry(aKey), b = entry(bKey);
      if (!a || !b || a === b) return null;
      return mergeOutcome(a, b);
    },
    merge(aKey, bKey) {
      if (c.cls !== 'blacksmith') return 'class';
      const a = entry(aKey), b = entry(bKey);
      if (!a || !b || a === b) return 'pick';
      const out = mergeOutcome(a, b);
      if (!out) return 'kind';
      if (out.id === a.id && out.plus === (a.plus || 0)) return 'max';
      const cost = this.mergeCost(aKey, bKey);
      if (c.coins < cost.coins) return poor(cost.coins);
      if (!cost.needs.every(([id, n]) => count(id) >= n)) return 'parts';
      c.coins -= cost.coins;
      for (const [id, n] of cost.needs) removeItem(id, n);
      const before = rankOf(ITEMS[a.id], a.plus || 0), was = a.id;
      a.id = out.id;
      if (out.plus) a.plus = out.plus; else delete a.plus;
      removeItem(b.uid, 1);
      work(30);
      practise('smithing', 30);
      changed('gear');
      if (out.id !== was) { onEvent?.('merged', { name: evolvedName(ITEMS[a.id], out.plus) }); return 'new'; }
      if (ITEMS[a.id].kind === 'weapon' && rankOf(ITEMS[a.id], out.plus) > before) {
        onEvent?.('evolved', { name: evolvedName(ITEMS[a.id], out.plus) });
        return 'evolved';
      }
      return 'ok';
    },
    // Blacksmiths forge weapons and armour at a forge, from real materials (no coins): each rank
    // unlocks at a class advancement, and a better metal than the rank needs makes the piece +1 or
    // +2 stronger. `at` is the forge they stand at: 'own' (their own anvil, which makes the workshop
    // pieces too) or 'public' (a city or market forge). forgeCheck says whether the work can start
    // (the hammer work itself is forgeui.js, its rules data/forging.mjs).
    forgeNeed: (id, at) => (at === 'own' ? workshopLevel(id) : forgeLevel(id)),
    forgeCheck(id, ore = null, at = null) {
      if (c.cls !== 'blacksmith') return 'class';
      if (!at) return 'forge';
      const it = ITEMS[id];
      const need = this.forgeNeed(id, at);
      if (!it || !isGear(it) || need === Infinity) return 'pick';
      if (c.level < need) return 'level';
      const cost = forgeCost(it, ore);
      if (!cost) return 'pick';
      if (!cost.needs.every(([n, k]) => count(n) >= k)) return 'parts';
      if (used() >= bagSlots()) return 'full';
      return 'ok';
    },
    // the billet goes on the anvil: the materials are used now, whatever comes of the work
    forgeBegin(id, ore = null, at = null) {
      const r = this.forgeCheck(id, ore, at);
      if (r !== 'ok') return r;
      const cost = forgeCost(ITEMS[id], ore);
      for (const [n, k] of cost.needs) removeItem(n, k);
      forging = { id, plus: cost.bonus, ore: cost.ore, hammer: bestHammer((h) => count(h) > 0) };
      changed('bag');
      return 'ok';
    },
    // A name for a weapon you forged: '' for none, null if it isn't allowed (bad words, odd letters)
    weaponName(text) {
      const t = tidyName(text);
      if (!t) return '';
      return nameShape(t) && !cleanText(t).includes('#') ? t : null;
    },
    // what an inlay would cost now: true if the ore is in the bag
    canInlay: (inl) => { const k = inlayOf(inl); return !!k && count(k.ore) >= k.n; },
    // the work is done: the piece goes in the bag with the quality it earned (null = scrapped), the
    // make it was given (heavy or light), signed with the smith's name. A weapon can also be given a
    // name of its own and an inlay of silver or gold (the ore is used now; without it there's none).
    // the piece now on the anvil: what it is made of and with ({ id, plus, ore, hammer }, or null)
    forgingNow: () => forging && { ...forging, str: c.stats.str || 0 },
    forgeEnd(q, w = 0, { nm = '', inl = null, fp = null, fs = null } = {}) {
      const job = forging;
      forging = null;
      if (!job || q == null) return null;
      const weapon = ITEMS[job.id].kind === 'weapon';
      // its forge print, as the server signed it (the server keeps the quality the print says)
      const marks = { by: c.name, ...(fp && fs ? { fp, fs } : {}) };
      if (fp && fs) q = fp.q;
      if (weapon && (nm = this.weaponName(nm))) marks.nm = nm;
      if (weapon && this.canInlay(inl)) { removeItem(inlayOf(inl).ore, inlayOf(inl).n); marks.inl = inl; }
      addItem(job.id, 1, job.plus, q, weapon ? w : 0, marks);
      work(40);
      practise('smithing', 40);
      changed('gear');
      return job;
    },
    // ---------- the Living Legends (data/smiths.mjs) ----------
    // Meeting one draws their workshop on your map. Returns true the first time.
    meetLegend(id) {
      const site = `legend_${id}`;
      if (!isLegend(id) || c.found.sites[site] === 2) return false;
      c.found.sites[site] = 2;
      changed('found');
      return true;
    },
    metLegend: (id) => c.found.sites[`legend_${id}`] === 2,
    forgeArts: () => c.forgeArts,
    // how much clearer a Legend's art makes the outline for this piece at the anvil
    artEye: (id) => artEye(c.forgeArts, ITEMS[id]),
    // A Blacksmith shows a Legend a piece of their own making (Superior or better, of the Legend's
    // kind) and learns their art. The piece stays theirs.
    learnArt(id, key) {
      const L = LEGEND[id], e = entry(key);
      if (!L) return 'pick';
      if (c.cls !== 'blacksmith') return 'class';
      if (c.forgeArts.includes(id)) return 'known';
      if (!trialPiece(L, e, ITEMS[e?.id], c.name)) return 'trial';
      c.forgeArts = [...c.forgeArts, id];
      practise('smithing', 200);
      changed('gear');
      return 'ok';
    },
    // the fee for a Legend's mark on one of your Masterworks (null if it can't take one)
    markCost(id, key) { const L = LEGEND[id], e = entry(key); return L && markable(L, e, ITEMS[e?.id], c.name, c.forgeArts) ? markFee(this.sellPrice(e)) : null; },
    markPiece(id, key) {
      const fee = this.markCost(id, key);
      if (fee == null) return 'pick';
      if (c.coins < fee) return poor(fee);
      c.coins -= fee;
      entry(key).mk = id;
      changed('gear');
      return 'ok';
    },
    // Discoveries (data/discoveries.mjs): what you know how to build. Working one out uses up the
    // materials of the experiment; `built` is how many pieces stand on your land.
    known: () => knownOf(c),
    discoverCheck: (id, built) => discoverCheck(id, knownOf(c), built, count),
    discover(id, built) {
      const r = this.discoverCheck(id, built);
      if (r !== 'ok') return r;
      for (const [item, n] of DISCOVERIES[id].cost) removeItem(item, n);
      c.known = [...(c.known || []), id];
      work(60);
      changed('bag');
      return 'ok';
    },
    // Smelting at a forge: Iron Ore and Firewood into Steel Ingots. Returns how many were made.
    // (`scrap`: melt down Scrap Metal from wrecks instead of ore)
    smelt(at = null, all = false, scrap = false) {
      if (c.cls !== 'blacksmith' || !at) return 0;
      const S = scrap ? SMELT_SCRAP : SMELT;
      const n = Math.min(Math.floor(count(S.ore) / S.n), count(S.fuel), all ? Infinity : 1);
      if (n < 1) return 0;
      removeItem(S.ore, n * S.n);
      removeItem(S.fuel, n);
      if (!addItem(S.makes, n)) { addItem(S.ore, n * S.n); addItem(S.fuel, n); return 0; }
      work(5 * n);
      changed('bag');
      return n;
    },
    // Made to order: at a market with a forge, anyone can ask the smith for any design of their
    // own side's gear, at the rank and level they want (up to Heroic, and no more than a few
    // levels above their own). The price is fair for what was asked: all coins, or fewer coins
    // with the materials brought (items.mjs orderCost). A hired smith's work is always Plain.
    orderDesigns: (market) => (MARKETS[market]?.forge ? orderDesigns(c) : []),
    // The smith at a forge market (data/smiths.mjs): their name, their shop's name and their
    // standing. Which great city's forge it is goes by where you stood when you went in (setShopSpot).
    shopSpot: () => shopSpot,
    setShopSpot(p) { shopSpot = p && Number.isFinite(p.x) ? { x: p.x, z: p.z } : null; },
    smithHere: (market) => (MARKETS[market]?.forge ? smithAt(market, shopSpot?.x ?? c.location?.x ?? 0, shopSpot?.z ?? c.location?.z ?? 0) : null),
    // the highest rank this smith makes to order (a town Smith stops lower than a Forgemaster)
    orderMax(market) { return orderMaxOf(this.smithHere(market), ORDER.maxRank); },
    // the highest level you may ask for
    orderTop(market = null) { return orderTop(c.level, this.orderMax(market)); },
    order(design, rank, level, parts, market) {
      const it = MARKETS[market]?.forge ? orderFor(c, design, rank, level, this.orderMax(market)) : null;
      if (!it) return 'pick';
      const cost = orderCost(it, parts), id = it.id;
      if (c.coins < cost.coins) return poor(cost.coins);
      if (!cost.needs.every(([n, k]) => count(n) >= k)) return 'parts';
      if (used() >= bagSlots()) return 'full';
      c.coins -= cost.coins;
      for (const [n, k] of cost.needs) removeItem(n, k);
      addItem(id, 1);
      changed('gear');
      return 'ok';
    },
    // Blacksmiths can brush a coating (Poison Potion, Fire Oil, Frost Oil) onto a weapon
    coat(weaponKey, coatId) {
      if (c.cls !== 'blacksmith') return 'class';
      const w = entry(weaponKey), it = ITEMS[coatId];
      if (!w || ITEMS[w.id].kind !== 'weapon' || it?.kind !== 'coating' || !count(coatId)) return 'pick';
      removeItem(coatId, 1);
      w.coat = { id: it.coat, hits: it.hits };
      practise('smithing', 10);
      changed('gear');
      return 'ok';
    },
    // one hit used from the coating on your weapon
    useCoat() {
      const w = gearIn('weapon')?.entry;
      if (!w?.coat) return;
      w.coat.hits -= 1;
      if (w.coat.hits <= 0) delete w.coat;
      changed('bag');
    },

    // Caves: when you last beat each one's boss. A boss comes home a day later.
    bossHome: (id) => !(c.caves[id] > Date.now() - BOSS_RETURNS_MS),
    caveCleared: (id) => !!c.caves[id],
    clearCave(id) { c.caves[id] = Date.now(); practise('exploring', 80); changed('caves'); },

    // Discovery (data/discovery.mjs). Each answers true the first time only.
    findLand(region) { if (c.found.lands.includes(region)) return false; c.found.lands.push(region); changed('found'); return true; },
    findIsle(id) { if (c.found.isles[id]) return false; c.found.isles[id] = 1; changed('found'); return true; },
    // Stay alive on an uncharted land you found (see surveyTime): `secs` more of it. Gives the
    // seconds still to go (0 the moment it is long enough to chart), or -1 once it was already.
    // (Saved every 15 seconds of it, so it is not lost on a reload.)
    surveyIsle(id, secs) {
      const w = wildLand(id), had = c.found.isles[id];
      if (!w || !had || mayChart(c.found, w)) return -1;
      const now = Math.min(surveyTime(w), had + secs);
      c.found.isles[id] = now;
      if (Math.floor(now / 15) !== Math.floor(had / 15) || now >= surveyTime(w)) changed('found');
      return surveyTime(w) - now;
    },
    // Name a land you found (any time, before it is charted): yours alone until you chart it, and
    // the name it is charted under. Returns { name } or { error }.
    nameIsle(id, name) {
      if (!c.found.isles[id]) return { error: 'You have not found that land yet.' };
      const n = checkLandName(name);
      if (n.error) return n;
      c.found.names ||= {};
      c.found.names[id] = n.name;
      changed('found');
      return n;
    },
    findTown(id) { if (c.found.towns[id]) return false; c.found.towns[id] = 1; changed('found'); return true; },
    findSite(id) { if (c.found.sites[id]) return false; c.found.sites[id] = 1; changed('found'); return true; },
    forgetSite(id) { if (c.found.sites[id]) { delete c.found.sites[id]; changed('found'); } }, // (a beaten camp packs up and moves away)
    // the Guild's Cartographer draws every place you found onto your map; returns how many were new
    drawFoundSites() {
      const fresh = Object.keys(c.found.sites).filter((id) => c.found.sites[id] !== 2);
      for (const id of fresh) c.found.sites[id] = 2;
      if (fresh.length) changed('found');
      return fresh.length;
    },

    // Monster villages (see data/mobvillages.mjs)
    villages: () => c.villages.list,
    addVillage(v) { c.villages.list.push(v); changed('villages'); },
    villageKill(id, i) {
      const v = c.villages.list.find((q) => q.id === id);
      if (v && folkFell(v, i)) changed('villages');
      return v;
    },
    // looting the chest leaves the village in ruins, rebuilt in a while
    lootVillage(id) {
      const v = c.villages.list.find((q) => q.id === id);
      if (!v) return;
      ruinVillage(v);
      practise('exploring', 40);
      changed('villages');
    },
    // a village's folk kept near its level (true when anything changed)
    levelVillage(v, level) {
      const n = levelVillage(v, level);
      if (n) changed('villages');
      return n;
    },
    // the fallen replaced and the ruins rebuilt, as time has passed (true when anything changed)
    tendVillage(v) {
      const n = regrowFolk(v) + (rebuildVillage(v) ? 1 : 0);
      if (n) changed('villages');
      return n > 0;
    },

    // Brewing: only a Potion Maker brews (no more hiring one)
    canBrew: () => c.cls === 'potion_maker',
    canHire: () => c.cls === 'potion_maker',
    makerHired: () => false,
    // Pay a portal's fee to go to another portal on the same continent
    usePortal(fromId, toId, access = {}) {
      const from = portalById(fromId), to = portalById(toId);
      if (!from || !to || from === to) return 'pick';
      if (from.region !== to.region) return 'sea';
      // the castle's private portal serves only the castle's own people
      if (portalShut(from, access) || portalShut(to, access)) return 'private';
      // only to where the monsters are your level or lower
      if (!portalOpen(to, c.level)) return 'level';
      const fee = portalFee(from, to);
      if (c.coins < fee) return poor(fee);
      c.coins -= fee;
      practise('exploring', 15);
      changed('coins');
      return 'ok';
    },
    brew(id) {
      if (c.cls !== 'potion_maker') return 'class';
      const pm = (c.potionMaker ||= { until: 0, queue: [] });
      if (!BREWS.includes(id)) return 'pick';
      if (pm.queue.length >= POTION_MAKER.queue) return 'busy';
      const cost = brewCost(id), herbs = brewHerbs(id);
      if (c.coins < cost) return poor(cost);
      if (count('herb') < herbs) return 'herbs';
      c.coins -= cost;
      removeItem('herb', herbs);
      // each potion starts when the one before it is done
      const start = Math.max(Date.now(), pm.queue.at(-1)?.ready || 0);
      pm.queue.push({ id, ready: start + brewSeconds(id) * 1000 });
      work(25);
      practise('potions', 25);
      changed('coins');
      return 'ok';
    },
    // potions that are ready go into the bag (if there's room); returns their names
    collectBrews() {
      const pm = c.potionMaker;
      if (!pm?.queue.length) return [];
      const got = [];
      const fits = (id) => c.inventory.some((e) => e.id === id) || used() < bagSlots();
      while (pm.queue.length && pm.queue[0].ready <= Date.now() && fits(pm.queue[0].id) && addItem(pm.queue[0].id, 1)) got.push(ITEMS[pm.queue.shift().id].name);
      if (got.length) changed('bag');
      return got;
    },

    heal(n) {
      c.hp = Math.min(stats().hp, c.hp + n);
      changed('hp');
    },
    // Returns true if this hit defeated you
    damage(n, struck = false) {
      if (shielded) return false; // (prayer time: see world.js prayerSafe)
      // a blow from a foe lands on a piece of the armour you wear, and wears it a little
      if (struck && n > 0) {
        const worn = ['head', 'body', 'legs', 'feet', 'shield'].filter((s) => c.equipped[s]);
        if (worn.length) this.wear(worn[Math.floor(Math.random() * worn.length)], n > stats().hp * 0.15);
      }
      // an admin who can't die (data/staff.mjs) is never brought below 1 HP
      if (noDeath) { c.hp = Math.max(Math.min(c.hp, 1), c.hp - n); changed('hp'); return false; }
      c.hp = Math.max(0, c.hp - n);
      changed('hp');
      return c.hp <= 0;
    },
    setNoDeath(v) { noDeath = !!v; },
    setShield(v) { shielded = !!v; },
    respawn() {
      c.hp = stats().hp;
      c.sp = stats().sp;
      changed('hp');
    },
    // ---------- a job in a great city (data/jobs.mjs) ----------
    // the job you hold (with today's work order), or null
    job() {
      const job = jobOf(c);
      if (!job) { if (c.job) { c.coins += c.job.owed || 0; c.job = null; changed('coins'); } return null; } // (a new class ends the old job, paid up)
      if (job.day !== gameTime().day) { startShift(job, c.level, gameTime().day); changed('job'); }
      return job;
    },
    // apply at the Job Office of `city`: 'ok', 'child', 'class' or 'one'
    jobApply(id, city) {
      if (c.child) return 'child';
      if (!JOBS[id]?.classes.includes(c.cls)) return 'class';
      if (this.job()) return 'one';
      c.job = newJob(id, city, c.level, gameTime().day);
      changed('job');
      return 'ok';
    },
    // wages still owed are paid at the office; returns the coins paid
    jobCollect() {
      const job = this.job(), pay = job?.owed || 0;
      if (!pay) return 0;
      job.owed = 0;
      this.gainCoins(pay);
      return pay;
    },
    // leave your job (paid up first); returns the coins paid
    jobQuit() {
      const pay = this.jobCollect();
      c.job = null;
      changed('job');
      return pay;
    },
    // the whole day's order done: the bonus (paid with your wages), EXP, and a day towards promotion
    jobShiftEnd(job) {
      if (job.bonus || !shiftDone(job)) return false;
      job.owed += shiftBonus(job);
      job.bonus = true; job.shifts += 1;
      this.gainExp(Math.round(expToNext(c.level, c.race) * SHIFT_EXP));
      work(40);
      return true;
    },
    // what you could hand in now for task i of today's order: { n, pay }
    jobReady(i) {
      const job = this.job(), t = job && shiftTasks(job)[i];
      if (!t || t.kills) return { n: 0, pay: 0 };
      const left = t.need - job.done[i];
      if (t.item) { const n = Math.min(left, count(t.item)); return { n, pay: n * t.wage }; }
      const worn = Object.values(c.equipped);
      const pieces = c.inventory.filter((e) => !worn.includes(e.uid) && forgedWage(e, t, job, c.name)).slice(0, left);
      return { n: pieces.length, pay: pieces.reduce((a, e) => a + forgedWage(e, t, job, c.name), 0), pieces };
    },
    // hand in work for task i at the office: paid at once, with anything else owed. Returns
    // { n, pay, done } (done: the day's order is now finished)
    jobHandIn(i) {
      const job = this.job(), t = job && shiftTasks(job)[i];
      const r = this.jobReady(i);
      if (!r.n) return { n: 0, pay: 0, done: false };
      if (t.item) removeItem(t.item, r.n); else for (const e of r.pieces) removeItem(e.uid, 1);
      job.done[i] += r.n;
      work(5 * r.n);
      const done = this.jobShiftEnd(job);
      job.owed += r.pay;
      return { n: r.n, pay: this.jobCollect(), done };
    },
    // a monster of `level` fell within the watch of `city`: counts for a City Watch job there.
    // Returns 'done' when that finishes the day's order, true if it counted
    jobKill(level, city) {
      const job = this.job();
      if (!job || job.city !== city || level < job.lv - WATCH_BELOW) return false;
      const tasks = shiftTasks(job), i = tasks.findIndex((q) => q.kills), t = tasks[i];
      if (!t || job.done[i] >= t.need) return false;
      job.done[i] += 1; job.owed += t.wage;
      const done = this.jobShiftEnd(job);
      changed('job');
      return done ? 'done' : true;
    },
    // Hire a bodyguard at the guild for `mins` minutes (see data/hire.mjs): 'hired', 'coins' or 'busy'
    hireGuard(tier, mins) {
      if (!BODYGUARDS[tier] || !HIRE_SPANS.includes(mins)) return 'bad';
      if (guardActive(c)) return 'busy';
      const cost = hireCost(tier, mins);
      if (c.coins < cost) return 'coins';
      c.coins -= cost;
      c.guard = { tier, until: Date.now() + mins * 60000 };
      changed('coins');
      this.saveNow();
      return 'hired';
    },
    dismissGuard() { c.guard = null; changed('guard'); },
    // ---- merchant caravans (see data/caravans.mjs) ----
    // take escort work for a caravan leg at the Guild: 'ok', 'card' (no Guild Card), 'busy' or 'late'
    escortTake(key) {
      const L = legByKey(key, realmNow());
      if (!L) return 'bad';
      if (!c.guildCard?.rank) return 'card';
      c.caravan ||= { escort: null, bought: {} };
      if (c.caravan.escort) return 'busy';
      if (realmNow() > L.depart + JOIN_LATE_MS) return 'late';
      c.caravan.escort = { key, pay: escortPay(L, c.level, expToNext(c.level, c.race)), with: 0, joined: false, fought: 0 };
      changed('quests');
      this.saveNow();
      return 'ok';
    },
    escortDrop() { if (c.caravan) c.caravan.escort = null; changed('quests'); },
    // what is left of a good on a caravan leg (its load less what you have bought from it)
    caravanLeft(key, id) {
      const L = legByKey(key, realmNow());
      const g = L && cargoOf(L).goods.find((q) => q.id === id);
      return g ? Math.max(0, g.n - (c.caravan?.bought?.[key]?.[id] || 0)) : 0;
    },
    // buy one of a good from a caravan's merchant, at the price it asks where it is going
    caravanBuy(key, id) {
      const L = legByKey(key, realmNow());
      const g = L && cargoOf(L).goods.find((q) => q.id === id);
      if (!g) return 'bad';
      if (this.caravanLeft(key, id) <= 0) return 'gone';
      if (c.coins < g.price) return poor(g.price);
      if (!addItem(id, 1)) return 'full';
      c.coins -= g.price;
      c.caravan ||= { escort: null, bought: {} };
      const row = (c.caravan.bought[key] ||= {});
      row[id] = (row[id] || 0) + 1;
      // (only the last few legs are remembered)
      const keys = Object.keys(c.caravan.bought);
      if (keys.length > 8) delete c.caravan.bought[keys[0]];
      changed('coins'); changed('bag');
      return 'ok';
    },
    // ---- the gates between a city's rings (see data/citypass.mjs) ----
    // buy a day pass at an inner gate: 'bought' or 'coins'
    buyDayPass(tier, city) {
      const cost = DAY_PASS[tier];
      if (!cost) return 'bad';
      if (c.coins < cost) return 'coins';
      c.coins -= cost;
      c.dayPass = { tier, city: city || null, until: Date.now() + DAY_PASS_MS };
      changed('coins');
      this.saveNow();
      return 'bought';
    },
    // ---- visas for the great cities of the other side (see data/visas.mjs) ----
    // apply at the Visa Office by the gate: { visa } or { error }
    applyVisa(city, kind, purpose) {
      const ok = visaCheck(c, city, kind);
      if (ok.error) return ok;
      c.coins -= ok.fee;
      const visa = stampVisa(c, city, kind, purpose);
      changed('coins');
      this.saveNow();
      return { visa };
    },
    // walked out of a city for overstaying
    overstayed(city) { banVisa(c, city); this.saveNow(); },
    // the real-world country on the ID (a code from data/countries.mjs, or null)
    // the first journey's progress (see journey.js)
    setJourney(j) { c.journey = j; changed('journey'); },
    setCountry(code) { c.country = cleanCountry(code); changed('country'); this.saveNow(); },
    // ---- marriage and children (see data/family.mjs) ----
    // marry a townsperson: 'married', 'young', 'married-already' or 'coins'
    marryNpc(s) {
      if (!canMarry(c)) return 'young';
      if (c.spouse) return 'married-already';
      if (c.coins < WEDDING_FEE) return 'coins';
      c.coins -= WEDDING_FEE;
      c.spouse = { name: s.name, race: s.race, cls: s.cls, npc: true, since: Date.now() };
      changed('coins');
      this.saveNow();
      return 'married';
    },
    setSpouse(sp) { c.spouse = sp || null; changed('spouse'); },
    // a child of your marriage ('born', 'single', 'wait', 'full') or given by the Temple ('coins')
    haveChild(school, adopt = false) {
      c.children ||= [];
      if (c.children.length >= MAX_CHILDREN) return 'full';
      if (adopt) {
        if (c.coins < ADOPT_FEE) return 'coins';
        c.coins -= ADOPT_FEE;
        changed('coins');
      } else {
        if (!c.spouse) return 'single';
        if (nextChildIn(c) > 0) return 'wait';
        c.lastChildPlay = c.playMs || 0;
      }
      c.children.push(newChild(c, school));
      changed('children');
      this.saveNow();
      return 'born';
    },
    setChildSchool(i, school) { if (c.children?.[i]) { c.children[i].school = school || null; changed('children'); } },
    guard: () => guardActive(c),
    // A death: what it costs (see data/life.mjs). You are healed at the shrine (the wait before
    // you may play again is started by the server: see main.js died)
    die(cause) {
      // a land not yet surveyed must be stayed on again from the start
      for (const id of Object.keys(c.found.isles)) { const w = wildLand(id); if (w && !mayChart(c.found, w)) c.found.isles[id] = 1; }
      const out = deathOutcome(c, cause);
      applyRise(c, out);
      c.injury = null; // the shrine mends broken bones too
      this.respawn();
      this.saveNow();
      return out;
    },

    gainCoins(n) { c.coins += n; changed('coins'); },
    gainExp(n) {
      n = Math.round(n * (1 + (PERKS[c.social]?.exp || 0) / 100 + titleBonus(c, 'exp'))); // (more for the higher social classes, and a title's bonus)
      c.exp += n;
      let levels = 0;
      while (c.exp >= expToNext(c.level, c.race)) {
        c.exp -= expToNext(c.level, c.race);
        c.level += 1;
        levels += 1;
        if (KEY_LEVELS.includes(c.level)) work(0); // a seal may have broken: a proof of growth
        // each level: 3 free Stat Points (10 at key levels), +1 to the class's main stat, Unique Points
        // and a purse of coins
        const key = KEY_LEVELS.includes(c.level);
        c.unspentPoints += key ? 10 : 3;
        c.coins += (key ? 5 : 1) * (10 + c.level * 5);
        c.uniquePoints += key ? 5 : 1;
        c.stats[CLASSES[c.cls].main] += 1;
        // every 25th level (an upgrade): a new skill at random, and (between evolutions) a little more of every stat
        if (c.level % spellGap(c) === 0 && c.spells.length < spellsDue(c)) {
          const sp = giveSpell(c);
          if (sp) onEvent?.('spell', { id: sp });
        }
        if (c.level % UPGRADE_EVERY === 0) {
          c.skillPicks += 1;
          const got = giveSkill(c);
          if (!key) for (const k of Object.keys(c.stats)) c.stats[k] += UPGRADE_STATS;
          onEvent?.('upgrade', { level: c.level, evolution: key, skill: got });
        }
        const s = stats();
        c.hp = Math.min(s.hp, c.hp + s.hp * LEVEL_HEAL);
        c.sp = Math.min(s.sp, c.sp + s.sp * LEVEL_HEAL);
      }
      if (levels) { onEvent?.('level', c.level); checkTitles(); }
      changed('exp');
    },

    // ---------- titles (data/titles.mjs) ----------
    // One more of a deed. The first step towards a hidden title opens its hidden quest.
    deed(key, n = 1) {
      const now = addDeed(c, key, n);
      if (!now) return;
      if (now === n) for (const t of Object.values(TITLES)) if (t.kind === 'hidden' && t.fact === key && t.goal > n) onEvent?.('hidden-quest', t);
      checkTitles();
      changed('deeds');
    },
    checkTitles,
    titles: () => earnedTitles(c),
    // put on one of your titles (up to MAX_WORN at once), or take one off
    wearTitle(id, on = true) {
      const worn = c.titlesWorn.filter((x) => x !== id && holdsTitle(c, x)); // (one taken away frees its place)
      if (on && (!holdsTitle(c, id) || worn.length >= MAX_WORN)) return false;
      c.titlesWorn = on ? [...worn, id] : worn;
      if (c.hp > stats().hp) c.hp = stats().hp;
      if (c.sp > stats().sp) c.sp = stats().sp;
      changed('title');
      return true;
    },
    // a first title won on the server (or given while you play): yours from now on
    gainTitle(id) {
      if (!isTitle(id)) return;
      if (!c.titlesGiven.includes(id)) c.titlesGiven.push(id);
      checkTitles();
      changed('title');
    },

    // Stat Points: place them, then confirm. Once confirmed they can't be taken back.
    spendPoints(add) {
      // only the main stats take points (HP, ATK, DEF and the rest grow from them)
      const main = Object.entries(add).filter(([k, v]) => v > 0 && k in c.stats);
      const total = main.reduce((a, [, v]) => a + v, 0);
      if (total <= 0 || total > c.unspentPoints) return;
      for (const [k, v] of main) c.stats[k] += v;
      c.unspentPoints -= total;
      changed('stats');
    },
    // Quests. `here` is where you stand, so new quests fit the area. `board` is 'quests' (the quest
    // board, 3 a day) or 'guild' (the Main Guild Hall, one at a time).
    fillQuests(here, board = 'quests') {
      const B = BOARDS[board], before = (c[B.list] || []).length, next = c[B.next];
      fillBoard(c, here, board);
      if (c[B.list].length !== before || c[B.next] !== next) changed('quests');
    },
    // returns 'ok', 'limit' when today's quests are used up, or 'one' when you already hold a guild request
    questAccept(i, board = 'quests') {
      const list = c[BOARDS[board].list] || [];
      const q = list[i];
      if (!q || q.accepted) return 'pick';
      if (board === 'guild') {
        if (!c.guildCard?.rank) return 'card';
        if (q.rank && !mayTake(c.guildCard, q.rank)) return 'rank';
        if (list.some((x) => x.accepted)) return 'one';
      }
      else {
        if (questsToday(c) >= QUESTS_PER_DAY) return 'limit';
        c.questDay = { day: gameTime().day, n: questsToday(c) + 1 };
      }
      q.accepted = true;
      changed('quests');
      return 'ok';
    },
    questDrop(i, here, board = 'quests') { c[BOARDS[board].list].splice(i, 1); fillBoard(c, here, board); changed('quests'); },
    // Returns the reward if the quest was finished
    questClaim(i, here, board = 'quests') {
      const list = c[BOARDS[board].list] || [];
      const q = list[i];
      if (!q?.accepted || progressOf(q, this) < q.need) return null;
      if (q.type === 'gather') removeItem(q.item, q.need);
      list.splice(i, 1);
      fillBoard(c, here, board);
      if (q.reward.item) addItem(q.reward.item, 1);
      this.gainCoins(q.reward.coins);
      this.gainExp(q.reward.exp);
      // a guild request done at a high level is a Rank Trial for the Unique Skill
      if (board === 'guild' && c.level >= TRIAL_LEVEL) c.growth.trials += 1;
      work(board === 'guild' ? 60 : 40);
      return q.reward;
    },
    // Called when you defeat a monster or move: returns titles of quests that just became complete
    // `boss`: it was a boss (a chief, a Warden, a cave boss...), for Boss Hunt quests
    questKill(kind, level = 0, boss = false) {
      const ready = [];
      const counts = (q) => q.accepted && ((q.type === 'hunt' && q.kind === kind) || (q.type === 'slay' && level >= q.min) || (q.type === 'boss' && boss));
      for (const q of [...(c.quests || []), ...(c.guildQuests || [])]) {
        if (counts(q) && q.have < q.need) { q.have += 1; if (q.have >= q.need) ready.push(q.title); }
      }
      if (ready.length || [...(c.quests || []), ...(c.guildQuests || [])].some(counts)) changed('quests');
      return ready;
    },
    // Called when you clear a den (a camp, a village, a cave) or a tower: `what` is 'den' or 'tower'
    questClear(what) {
      const ready = [];
      for (const q of [...(c.quests || []), ...(c.guildQuests || [])]) {
        if (q.accepted && q.type === 'clear' && q.what === what && q.have < q.need) { q.have += 1; if (q.have >= q.need) ready.push(q.title); }
      }
      if (ready.length || [...(c.quests || []), ...(c.guildQuests || [])].some((q) => q.accepted && q.type === 'clear' && q.what === what)) changed('quests');
      return ready;
    },
    questVisit(x, z) {
      const ready = [];
      for (const q of [...(c.quests || []), ...(c.guildQuests || [])]) {
        if (q.accepted && q.type === 'explore' && !q.have && Math.hypot(x - q.place.x, z - q.place.z) < q.place.r) { q.have = 1; ready.push(q.title); }
      }
      if (ready.length) changed('quests');
      return ready;
    },
    // ---------- skills ----------
    // Skills from Skill Stones set in the gear you're wearing (Refined and better gear holds 3, Exalted
    // and better 5)
    gearSkills() {
      const out = [];
      for (const [slot] of SLOTS) {
        const g = gearIn(slot);
        if (g && gearSkillSlots(g, g.plus)) for (const id of g.entry.skills || []) if (SKILLS[id] && !out.includes(id)) out.push(id);
      }
      return out;
    },
    // a master's bout: won (their secret technique is yours for life) or lost (train before asking again)
    learnSecret(id) {
      if (!SKILLS[id]?.mastery || c.mastered.includes(id)) return false;
      c.mastered.push(id);
      this.saveNow();
      return true;
    },
    lostToMentor(mentorId) { c.mentorLost[mentorId] = Date.now(); this.saveNow(); },
    // every skill you can use now: learned ones and those in your gear
    // (with a social class's own skill, while you belong to it: data/standing.mjs)
    knownSkills() { return [...new Set([...c.skills, ...c.techniques, ...c.mastered, ...this.gearSkills(), ...(SOCIAL_SKILL[c.social] ? [SOCIAL_SKILL[c.social]] : []), ...(HIDDEN_CLASSES[c.cls] ? [HIDDEN_CLASSES[c.cls].skill] : [])])]; },
    // the Mythic weapon in your hand's own skill, if you hold one
    mythic() { const w = gearIn('weapon'); return w ? mythicSkill(w, w.plus) : null; },
    // a monster race's own power, only while in monster form (data/beastpower.mjs)
    beast() { return beastPower(c); },
    // set a Skill Stone (by its item id) into a piece of gear (by uid), or take one out again
    setStone(uidKey, stoneId) {
      const e = entry(uidKey), st = ITEMS[stoneId];
      if (!e?.uid || !isGear(ITEMS[e.id]) || st?.kind !== 'stone' || !count(stoneId)) return 'none';
      const slots = gearSkillSlots(ITEMS[e.id], e.plus || 0);
      if (!slots) return 'rank';
      e.skills ||= [];
      if (e.skills.includes(st.skill)) return 'have';
      if (!mayHold(c, st.skill, SKILLS[st.skill].el)) return 'element';
      if (e.skills.length >= slots) return 'full';
      removeItem(stoneId, 1);
      e.skills.push(st.skill);
      changed('gear'); changed('skills');
      return 'ok';
    },
    takeStone(uidKey, skillId) {
      const e = entry(uidKey);
      if (!e?.skills?.includes(skillId)) return 'none';
      // (set in, it stays: taking it out costs a fee, by the piece and the skill's rank)
      const fee = stoneOutFee(ITEMS[e.id], e.plus || 0, skillId);
      if (c.coins < fee) return 'poor';
      if (!addItem(`stone_${skillId}`, 1)) return 'full';
      c.coins -= fee; changed('coins');
      e.skills = e.skills.filter((x) => x !== skillId);
      if (!e.skills.length) delete e.skills;
      changed('gear'); changed('skills');
      return 'ok';
    },
    // put a stored skill on the bar, on the first free key
    readySkill(id) {
      if (!this.knownSkills().includes(id) || c.skillBar.some((b) => b.id === id) || c.skillBar.length >= SKILL_BAR) return false;
      const key = DEFAULT_KEYS.find((k) => !c.skillBar.some((b) => b.key === k)) || null;
      c.skillBar.push({ id, key });
      changed('skills');
      return true;
    },
    storeSkill(id) { c.skillBar = c.skillBar.filter((b) => b.id !== id); changed('skills'); },
    // a Core Power move used (data/corepowers.mjs): points toward the power's level, and the count of
    // uses that opens some techniques
    powerUsed(key, foes = 0) {
      const cp = c.corePower;
      if (!cp) return;
      const before = powerLevel(cp.xp);
      cp.xp = (cp.xp || 0) + usePoints(foes);
      cp.used = { ...(cp.used || {}), [key]: ((cp.used || {})[key] || 0) + 1 };
      if (powerLevel(cp.xp) > before) onEvent?.('power-level', { level: powerLevel(cp.xp) });
      changed('progress');
    },
    // The bottom bar's buttons in the order you put them (the Unique Skill, a Mythic weapon's skill,
    // a monster's own power in monster form, then the ready skills)
    barEntries() {
      const ids = ['unique', ...powerMoves(c).map((m) => m.id), ...(this.mythic() ? ['mythic'] : []), ...(this.beast() ? ['beast'] : []), ...c.skillBar.map((b) => b.id)];
      const at = (id) => { const i = c.barLook.order.indexOf(id); return i < 0 ? 1e3 + ids.indexOf(id) : i; };
      return ids.sort((a, b) => at(a) - at(b)).map((id) => ({ id, hidden: c.barLook.hide.includes(id) }));
    },
    // move a button one place left (-1) or right (+1) on the bar
    moveBarSkill(id, dir) {
      const order = this.barEntries().map((e) => e.id);
      const i = order.indexOf(id), j = i + dir;
      if (i < 0 || j < 0 || j >= order.length) return false;
      [order[i], order[j]] = [order[j], order[i]];
      // (ids no longer on the bar are kept at the end, so a skill put back in storage and readied again keeps its place)
      c.barLook.order = [...order, ...c.barLook.order.filter((x) => !order.includes(x))].slice(0, 40);
      changed('skills');
      return true;
    },
    // hide a button from the bar (its key still works), or show it again
    toggleBarSkill(id) {
      const h = c.barLook.hide;
      c.barLook.hide = h.includes(id) ? h.filter((x) => x !== id) : [...h, id].slice(-40);
      changed('skills');
    },
    // any key the game doesn't already use; a key taken by another skill moves to this one
    setSkillKey(id, code) {
      if (actionFor(code)) return 'reserved';
      const b = c.skillBar.find((x) => x.id === id);
      if (!b) return 'none';
      for (const o of c.skillBar) if (o.key === code) o.key = null;
      b.key = code;
      changed('skills');
      return 'ok';
    },
    // Something changed that only the HUD shows (fatigue ticking)
    practise,
    tally,
    // a monster you beat yourself: the deeds it may count for (night: whether it is night in the realm)
    tallyKill({ race, unarmed, level = 0, night }) {
      if (unarmed && race === 'slime') tally('fists');
      if (night) tally('night');
      if (level - c.level >= GIANT_GAP) tally('giants');
      if (c.hp > 0 && c.hp < stats().hp * BRINK_SHARE) tally('brink');
    },
    touch(what) { changed(what); },
    // how full your horse, donkey or camel is (0-100; see riding.js)
    mountFed: (item) => (c.mount?.item === item && Number.isFinite(c.mount.fed) ? c.mount.fed : 100),
    // Torches: take one from the bag and stand it in the ground (up to 10 burn at once)
    placeTorch(x, z) {
      if (c.torches.length >= 10) return 'max';
      if (!removeItem('torch', 1)) return 'none';
      c.torches.push({ x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10 });
      changed('torches');
      return 'ok';
    },
    // Your tent: pitching it uses the one in your bag (or moves it if it's already up); packing it
    // puts it back in the bag
    pitchTent(x, z, heading) {
      if (!c.tent && !removeItem('tent', 1)) return 'none';
      c.tent = { x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, heading: Math.round(heading * 100) / 100 };
      changed('tent');
      return 'ok';
    },
    packTent() {
      if (!c.tent) return 'none';
      if (!addItem('tent', 1)) return 'full';
      c.tent = null;
      changed('tent');
      return 'ok';
    },
    // pick a placed torch back up (the nearest within `r` metres of x, z)
    takeTorch(x, z, r = 2.2) {
      let best = -1, bestD = r;
      c.torches.forEach((t, i) => { const d = Math.hypot(t.x - x, t.z - z); if (d < bestD) { bestD = d; best = i; } });
      if (best < 0) return 'none';
      if (!addItem('torch', 1)) return 'full';
      c.torches.splice(best, 1);
      changed('torches');
      return 'ok';
    },
    // real time spent playing, shown on the ID card
    addPlayTime(ms) {
      c.playMs = (c.playMs || 0) + ms;
      // grown, with a parent still living, and no visit for too long: a sinner for this life
      const due = visitDue(c);
      if (due !== null && due <= 0 && !c.neglect) { c.neglect = true; changed('soul'); onEvent?.('neglect'); }
    },
    // talking to your parents at their door counts as a visit
    visitParents() {
      if (c.child) return 'child';
      const before = visitDue(c);
      c.visitPlay = c.playMs || 0;
      changed('visit');
      return before;
    },
    // The Hunter's Guild Card: ask for one at the Guild Hall counter (paying the fee), then lay a
    // hand on the crystal in the Assessment Room to have it read and ranked
    requestCard() {
      if (c.level < GUILD_HALL_LEVEL) return 'level';
      if (c.guildCard) return c.guildCard.pending ? 'pending' : 'have';
      if (c.coins < CARD_FEE) return poor(CARD_FEE);
      c.coins -= CARD_FEE;
      c.guildCard = { pending: true, issued: Date.now() };
      changed('coins');
      return 'ok';
    },
    assessCard() {
      if (!c.guildCard) return 'none';
      const before = c.guildCard.rank;
      c.guildCard = assess(c);
      changed('card');
      return before && before !== c.guildCard.rank ? 'up' : before ? 'same' : 'new';
    },
    // Monster players from level 100: switch between monster and humanoid form
    changeForm() {
      if (!mayChangeForm(c)) return 'level';
      c.form = c.form === 'humanoid' ? 'monster' : 'humanoid';
      changed('form');
      return 'ok';
    },
    saveNow() { clearTimeout(saveTimer); saveTimer = null; return save?.(snapshot()); },
    // the server's count after it charged you (for land)
    setCoins(n) { c.coins = n; changed('coins'); },
  };
}
