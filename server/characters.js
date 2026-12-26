// Character creation and saving. The rules live in the shared game-data module.
const db = require('./db');
const anticheat = require('./anticheat');
const { rebornWith, mayChangeForm, growUp } = require('../public/js/data/game-data.mjs');
const { rollBirthTier, housesOnTier, PASS_ORDER, DAY_PASS_MS } = require('../public/js/data/citypass.mjs');
const { cleanVisas } = require('../public/js/data/visas.mjs');
const { cleanCountry } = require('../public/js/data/countries.mjs');
const { cleanLifeSkills } = require('../public/js/data/lifeskills.mjs');
const { cleanSecrets } = require('../public/js/data/hiddenclasses.mjs');
const { SCHOOLS, BIRTH_CITY, BIRTH_CITIES, KIDS_PER_HOUSE, rollBirth, bornCharacter, ceremonyDue, rollClass, CEREMONY_SHOW_MS } = require('../public/js/data/birth.mjs');
const { moveToNewWorld } = require('../public/js/data/world-layout.mjs');
const { pickUnique, uniqueSlot, APPRAISAL_AWAY_MS, rankProofs, climbedRank, rankOf, RANK_CAP, isAppraisal } = require('../public/js/data/unique.mjs');
const { SKILLS } = require('../public/js/data/skills.mjs');
const { MENTOR, cleanKnightQuests } = require('../public/js/data/mentors.mjs');
const { ITEMS, EFFECTS, BAG_SLOTS, BAG_MAX, gearLevel } = require('../public/js/data/items.mjs');
const { cleanTank } = require('../public/js/data/tank.mjs');
const { cleanCorePower } = require('../public/js/data/corepowers.mjs');
const { renameOld } = require('../public/js/data/elements.mjs');
const H = require('../public/js/data/hotbar.mjs');
const { SPELLS } = require('../public/js/data/spells.mjs');
const { INLAYS, tidyName, nameShape } = require('../public/js/data/forging.mjs');
const { cleanText } = require('../public/js/data/social.mjs');
const { cleanPrint } = require('./forgesign');
const { cleanPetName } = require('../public/js/data/voicecmd.mjs');
const { cleanPets } = require('../public/js/data/pets.mjs');
const { cleanHost } = require('../public/js/data/host.mjs');
const { CARD_RANKS } = require('../public/js/data/guildcard.mjs');
const { VILLAGE_RACES } = require('../public/js/data/mobvillages.mjs');
const { UNDYING_LEVEL, canMarry, deathOutcome } = require('../public/js/data/life.mjs');
const { MAX_CHILDREN } = require('../public/js/data/family.mjs');
const { RACES, CLASSES } = require('../public/js/data/game-data.mjs');
const { BODYGUARDS } = require('../public/js/data/hire.mjs');
const { cleanJob } = require('../public/js/data/jobs.mjs');
const { cleanEscort, cleanBought } = require('../public/js/data/caravans.mjs');
const { settleBag } = require('../public/js/data/artifacts.mjs');
const { cleanRests } = require('../public/js/data/gadgets.mjs');
const { cleanBeds } = require('../public/js/data/crops.mjs');
const { cleanHerd } = require('../public/js/data/livestock.mjs');
const artifacts = require('./artifacts');
const { cleanKnown } = require('../public/js/data/discoveries.mjs');
const { isLegend, cleanArts } = require('../public/js/data/smiths.mjs');
const { cleanBoatOut, cleanBoatBuild, cleanBerths, cleanSkipper, boatItem } = require('../public/js/data/boats.mjs');
const { cleanFound } = require('../public/js/data/discovery.mjs');
const { cleanAwaken } = require('../public/js/data/awakening.mjs');
const { cleanDeeds, holdsTitle, earnedTitles, cleanWorn } = require('../public/js/data/titles.mjs');

// The admins' health and healing numbers (data/game-data.mjs TUNING), sent to the game with the character
const { cleanTuning } = require('../public/js/data/game-data.mjs');
async function tuning() {
  const r = await db.get("SELECT data FROM world_state WHERE key = 'tuning'");
  return cleanTuning(r ? JSON.parse(r.data) : {});
}
// The death wait switched off for everyone by an admin (data/life.mjs)
async function deathWaitAllOff() {
  const r = await db.get("SELECT data FROM world_state WHERE key = 'death_wait'");
  return !!(r && JSON.parse(r.data).off);
}
const withTuning = async (c) => (c ? { ...c, tuning: await tuning(), deathWaitAllOff: await deathWaitAllOff() } : c);

async function load(accountId) {
  const row = await db.get('SELECT data FROM characters WHERE account_id = ?', accountId);
  if (!row) return null;
  const c = JSON.parse(row.data);
  // saved before the world grew: carried to the same spot on the new map
  const renamed = renameOld(c); // (the Dark element is Shadow now: data/elements.mjs)
  if (moveToNewWorld(c) || renamed) await db.run('UPDATE characters SET data = ? WHERE account_id = ?', JSON.stringify(c), accountId);
  return c;
}

// Unique Skills held by someone (alive, or kept by a fallen one): their names, how many of each top
// rank are held, and whether anyone holds Appraisal
async function uniquesHeld() {
  const rows = await db.all("SELECT (data::jsonb #>> '{uniqueSkill,name}') AS n, (data::jsonb #>> '{uniqueSkill,rank}') AS r FROM characters UNION ALL SELECT (data::jsonb #>> '{uniqueSkill,name}'), (data::jsonb #>> '{uniqueSkill,rank}') FROM fallen");
  const held = {};
  for (const r of rows) if (r.r) held[r.r] = (held[r.r] || 0) + 1;
  const takenUniques = new Set(rows.map((r) => r.n).filter(Boolean));
  return { takenUniques, held, appraisal: ![...takenUniques].some((n) => String(n).toLowerCase() === 'appraisal') };
}
// A house with room for one more child: in the city of the race first, then the others in turn.
// Birth luck picks the ring first (a noble house, the Common Quarter or the Dump: see
// data/citypass.mjs); if that ring's houses are all full, the other rings of the same city.
async function findHome(race) {
  const kids = await db.all("SELECT (data::jsonb #>> '{child,family,city}') AS city, (data::jsonb #>> '{child,family,house}') AS house, COUNT(*)::int AS n FROM characters WHERE jsonb_typeof(data::jsonb -> 'child') = 'object' GROUP BY 1, 2");
  const full = new Map(kids.map((k) => [`${k.city}:${k.house}`, k.n]));
  const first = BIRTH_CITY[race] || 'central';
  const luck = rollBirthTier();
  for (const city of [first, ...BIRTH_CITIES.filter((c) => c !== first)]) {
    for (const tier of [luck, ...PASS_ORDER.filter((t) => t !== luck)]) {
      const open = housesOnTier(city, tier).filter((h) => (full.get(`${city}:${h}`) || 0) < KIDS_PER_HOUSE);
      if (open.length) return { city, house: open[Math.floor(Math.random() * open.length)] };
    }
  }
  const open = PASS_ORDER.flatMap((t) => housesOnTier(first, t));
  return { city: first, house: open[Math.floor(Math.random() * open.length)] ?? 0 };
}

// Nobody chooses who they are: a new character is born at random into a family (see data/birth.mjs).
// `body.side` ('player' or 'monster') narrows the race to one side, if given.
async function create(accountId, username, body) {
  if (await load(accountId)) return { error: 'This account already has a character.' };
  await keepAppraisalHeld();
  const opts = await uniquesHeld();
  const kept = await db.get('SELECT data FROM fallen WHERE account_id = ?', accountId);
  const keep = kept ? JSON.parse(kept.data) : null;
  const birth = rollBirth(['player', 'monster'].includes(body?.side) ? body.side : null);
  const result = bornCharacter(username, birth, await findHome(birth.race), opts);
  if (result.error) return result;
  // the flag chosen at sign-up goes on the ID
  const acc = await db.get('SELECT country FROM accounts WHERE id = ?', accountId);
  result.character.country = cleanCountry(acc?.country);
  // an account whose character was set aside by an admin keeps its Unique Skill
  if (keep) rebornWith(result.character, keep);
  try {
    await db.run('INSERT INTO characters (account_id, data) VALUES (?, ?)', accountId, JSON.stringify(result.character));
  } catch (e) {
    if (e.code === '23505') return { error: 'This account already has a character.' };
    throw e;
  }
  await db.run('DELETE FROM fallen WHERE account_id = ?', accountId);
  return { ...result, character: await withTuning(result.character) };
}

// The Ceremony of Revealing: a child who has reached 7 learns their class
async function ceremony(accountId) {
  const character = await load(accountId);
  if (!character) return { error: 'No character yet.' };
  if (!ceremonyDue(character)) return { error: 'You are not old enough yet.' };
  const cls = rollClass(character);
  const city = character.child?.family?.city || 'central';
  growUp(character, cls);
  await store(accountId, character);
  // the new card is shown in the sky over the city's shrine for a while, for everyone there to see
  const now = Date.now();
  const list = await recentCeremonies(now);
  list.push({ city, name: character.name, race: character.race, cls, level: character.level, rank: character.uniqueSkill?.rank || null, unique: character.uniqueSkill?.name || null, at: now });
  await db.run("INSERT INTO world_state (key, data) VALUES ('ceremonies', ?) ON CONFLICT(key) DO UPDATE SET data = excluded.data", JSON.stringify(list.slice(-30)));
  return { ok: true, character };
}
// Ceremonies held in the last CEREMONY_SHOW_MS (see data/birth.mjs)
async function recentCeremonies(now = Date.now()) {
  const r = await db.get("SELECT data FROM world_state WHERE key = 'ceremonies'");
  return (r ? JSON.parse(r.data) : []).filter((c) => now - c.at < CEREMONY_SHOW_MS);
}

// Raise the Unique Skill one rank when the character has earned a proof of growth for it (see
// rankProofs): at most two ranks above its birth rank, and SS and SSS only while there is room.
async function rankUp(accountId) {
  const character = await load(accountId);
  if (!character?.uniqueSkill) return { error: 'No Unique Skill yet.' };
  const u = character.uniqueSkill;
  if (isAppraisal(character)) return { error: 'Appraisal has no ranks to climb.' };
  const raised = u.raised || 0;
  if (rankProofs(character).total <= raised) return { error: 'Not yet: it needs another proof of growth.' };
  const born = u.born || rankOf(u);
  const next = climbedRank(born, raised + 1);
  if (next === rankOf(u)) return { error: 'It is already as high as it can go.' };
  if (RANK_CAP[next] != null && ((await uniquesHeld()).held[next] || 0) >= RANK_CAP[next]) return { error: `Every ${next} place in the world is held. It will climb when one is free.`, full: true };
  character.uniqueSkill = { ...u, rank: next, born, raised: raised + 1 };
  await store(accountId, character);
  return { ok: true, uniqueSkill: character.uniqueSkill };
}

// Appraisal is held by one person only. If they stay away for more than a month it leaves them
// and they are given another Unique Skill (alive or fallen).
async function keepAppraisalHeld(now = Date.now()) {
  const away = (iso) => !iso || now - Date.parse(String(iso).replace(' ', 'T') + (String(iso).includes('Z') ? '' : 'Z')) > APPRAISAL_AWAY_MS;
  const fresh = async () => { const o = await uniquesHeld(); return uniqueSlot(pickUnique(o.takenUniques, Math.random, { held: o.held })); };
  for (const r of await db.all("SELECT account_id, data, updated_at FROM characters WHERE lower((data::jsonb #>> '{uniqueSkill,name}')) = 'appraisal'")) {
    if (!away(r.updated_at)) continue;
    const c = JSON.parse(r.data);
    c.uniqueSkill = await fresh();
    c.appraisalLost = true;
    await db.run('UPDATE characters SET data = ? WHERE account_id = ?', JSON.stringify(c), r.account_id);
  }
  for (const r of await db.all("SELECT account_id, data FROM fallen WHERE lower((data::jsonb #>> '{uniqueSkill,name}')) = 'appraisal'")) {
    const k = JSON.parse(r.data);
    if (!away(k.fell)) continue;
    k.uniqueSkill = await fresh();
    await db.run('UPDATE fallen SET data = ? WHERE account_id = ?', JSON.stringify(k), r.account_id);
  }
}

// A death the player rises from: the server starts the wait (see data/life.mjs) and keeps it, so
// leaving the game and coming back does not cut it short. A wait already running (a player's
// killing blow, written by the live world) is never made shorter.
const DEATH_CAUSES = ['monster', 'fall', 'drown', 'fire', 'age', 'player'];
async function died(accountId, body = {}, now = Date.now()) {
  const character = await load(accountId);
  if (!character) return { error: 'No character yet.' };
  const cause = DEATH_CAUSES.includes(body.cause) ? body.cause : 'monster';
  const out = deathOutcome(character, cause, await deathWaitAllOff());
  return { ok: true, ...(await startWait(accountId, character, out.waitMs, typeof body.by === 'string' ? body.by.slice(0, 40) : '', cause, now)) };
}
async function startWait(accountId, character, waitMs, by, cause, now = Date.now()) {
  const until = Math.max(Number(character.downUntil) || 0, now + waitMs);
  if (waitMs > 0) Object.assign(character, { downUntil: until, downBy: by || null, downCause: cause });
  character.hp = null; // (the shrine heals you)
  character.injury = null;
  await store(accountId, character);
  return { downUntil: waitMs > 0 ? until : 0 };
}

// The character was changed after the game loaded it (by an admin, or by its player on the website):
// the game must take the change in (see adminTake in public/js/main.js) instead of saving its older copy over it
const staleCopy = (character, p) => ((character.adminRev || 0) > (Number(p?.adminRev) || 0)
  ? { error: 'Your character was changed outside this window.', adminChanged: true } : null);

async function saveLocation(accountId, loc) {
  const character = await load(accountId);
  if (!character) return { error: 'No character yet.' };
  const stale = staleCopy(character, loc);
  if (stale) return stale;
  const n = (v) => (Number.isFinite(Number(v)) ? Math.round(Number(v) * 100) / 100 : 0);
  const location = { ...character.location, x: n(loc.x), y: n(loc.y), z: n(loc.z), heading: n(loc.heading) };
  // only the spot is written: closing the game sends this and the last progress together, and
  // neither may put back the other's older copy
  await db.run("UPDATE characters SET data = jsonb_set(data::jsonb, '{location}', ?::jsonb)::text, updated_at = now() WHERE account_id = ?", JSON.stringify(location), accountId);
  return { ok: true };
}

// One bag entry from the game, checked and with only the fields that matter (null if it is not real)
function cleanItem(s) {
  const int = (v, min, max) => (Number.isInteger(v) && v >= min && v <= max ? v : null);
  if (typeof s?.id !== 'string' || !/^[a-z_]{1,32}(~\d{1,2}~\d{1,3})?$/.test(s.id) || !int(s.n, 1, 1e6)) return null;
  if (s.id.includes('~') && !ITEMS[s.id]) return null; // (a piece made to order: its id must be one a smith could have made)
  const item = { id: s.id, n: s.n };
  if (s.uid !== undefined) {
    if (typeof s.uid !== 'string' || !/^g[a-z0-9]{1,24}$/.test(s.uid)) return null;
    item.uid = s.uid;
  }
  if (s.plus !== undefined) {
    if (int(s.plus, 0, 10) === null) return null;
    item.plus = s.plus;
  }
  // how well a Blacksmith forged it: -1 Flawed, 1 Fine, 2 Superior, 3 Masterwork (Plain stores nothing)
  if (s.q !== undefined) {
    if (int(s.q, -1, 3) === null) return null;
    if (s.q) item.q = s.q;
  }
  // the make a Blacksmith gave a weapon: -1 light, 1 heavy
  if (s.w !== undefined) {
    if (int(s.w, -1, 1) === null) return null;
    if (s.w) item.w = s.w;
  }
  // the Blacksmith who forged it (their name stays on the piece); anything that isn't a name is dropped
  if (typeof s.by === 'string' && /^[\p{L}\p{N}_ '-]{1,24}$/u.test(s.by)) item.by = s.by;
  // a weapon's own name from its smith, and its inlay; a name that isn't allowed is dropped
  if (typeof s.nm === 'string' && ITEMS[s.id]?.kind === 'weapon' && tidyName(s.nm) === s.nm && nameShape(s.nm) && !cleanText(s.nm).includes('#')) item.nm = s.nm;
  if (s.inl !== undefined) {
    if (!INLAYS[s.inl] || ITEMS[s.id]?.kind !== 'weapon') return null;
    item.inl = s.inl;
  }
  // its forge print, kept only with the server's own signature (server/forgesign.js); the quality is
  // then the print's, whatever the save says
  if (s.fp !== undefined) {
    const kept = cleanPrint(s.id, s.fp, s.fs);
    if (kept) { Object.assign(item, kept); if (kept.fp.q) item.q = kept.fp.q; else delete item.q; }
  }
  // the wear left on a weapon or armour, and how often it was mended (data/forgeprint.mjs)
  if (s.dur !== undefined && ['weapon', 'armour'].includes(ITEMS[s.id]?.kind)) {
    if (int(s.dur, 0, 100000) === null) return null;
    item.dur = s.dur;
  }
  if (s.rep !== undefined) {
    if (int(s.rep, 0, 1000) === null) return null;
    if (s.rep) item.rep = s.rep;
  }
  // a Living Legend's mark (data/smiths.mjs): only ever on a Masterwork with its smith's name on it
  if (s.mk !== undefined && isLegend(s.mk) && item.q === 3 && item.by && ['weapon', 'armour'].includes(ITEMS[s.id]?.kind)) item.mk = s.mk;
  // a coating a Blacksmith put on a weapon: its effect and the hits left
  if (s.coat !== undefined) {
    if (!EFFECTS[s.coat?.id] || int(s.coat?.hits, 1, 100) === null) return null;
    item.coat = { id: s.coat.id, hits: s.coat.hits };
  }
  // spells attached to a staff
  if (s.spells !== undefined) {
    if (!Array.isArray(s.spells) || s.spells.length > 5 || !s.spells.every((id) => typeof id === 'string' && SPELLS[id])) return null;
    item.spells = [...new Set(s.spells)];
  }
  // skills from Skill Stones set into a piece of gear (5 at most)
  if (s.skills !== undefined) {
    if (!Array.isArray(s.skills) || s.skills.length > 5 || !s.skills.every((id) => typeof id === 'string' && SKILLS[id])) return null;
    item.skills = [...new Set(s.skills)];
  }
  return item;
}

// Saves level, EXP, coins, HP, stats and the bag. The game runs these rules in the browser for now,
// so every save is checked against what is possible since the last (see server/anticheat.js).
async function saveProgress(accountId, p, now = Date.now()) {
  const character = await load(accountId);
  if (!character) return { error: 'No character yet.' };
  const stale = staleCopy(character, p);
  if (stale) return stale;
  // the character's growth as the server has it (kept when a save asks for more than play can give)
  const kept = { level: character.level, exp: character.exp, coins: character.coins, unspentPoints: character.unspentPoints, uniquePoints: character.uniquePoints,
    stats: character.stats, trained: character.trained, growth: character.growth };
  const int = (v, min, max) => (Number.isInteger(v) && v >= min && v <= max ? v : null);
  const fields = {
    level: int(p.level, 1, 10000), exp: int(p.exp, 0, 1e12), coins: int(p.coins, 0, 1e12), hp: int(p.hp, 0, 1e12), sp: int(p.sp, 0, 1e12),
    // (the full HP and SP the game works out with gear and titles, for the admin board: 0 when an old game doesn't send them)
    maxHp: int(p.maxHp ?? 0, 0, 1e12), maxSp: int(p.maxSp ?? 0, 0, 1e12),
    unspentPoints: int(p.unspentPoints, 0, 1e6), uniquePoints: int(p.uniquePoints, 0, 1e6),
    fatigue: int(p.fatigue ?? 0, 0, 100), hunger: int(p.hunger ?? 100, 0, 100), savedAt: int(p.savedAt ?? 0, 0, 1e15),
  };
  for (const [k, v] of Object.entries(fields)) if (v === null) return { error: `Bad value for ${k}.` };
  const stats = {};
  for (const k of Object.keys(character.stats)) {
    const v = int(p.stats?.[k], 0, 1e6);
    if (v === null) return { error: `Bad value for stat ${k}.` };
    stats[k] = v;
  }
  const trained = {};
  for (const k of ['atk', 'def', 'matk', 'mdef', 'hp']) {
    const v = int(p.trained?.[k] ?? 0, 0, 1e6);
    if (v === null) return { error: `Bad value for ${k}.` };
    trained[k] = v;
  }
  // (up to 60 bag slots with every upgrade, plus the gear being worn)
  if (!Array.isArray(p.inventory) || p.inventory.length > BAG_MAX + 10) return { error: 'Bad inventory.' };
  const sent = [];
  for (const s of p.inventory) {
    const item = cleanItem(s);
    if (!item) return { error: 'Bad inventory item.' };
    sent.push(item);
  }
  // one forging makes one piece: a print copied onto a second piece is taken off it
  const prints = new Set();
  for (const e of sent) {
    if (!e.fp) continue;
    if (prints.has(e.fp.n)) { delete e.fp; delete e.fs; } else prints.add(e.fp.n);
  }
  // artifacts are in the bag only if the artifacts table says this player bears them (and then always)
  const inventory = settleBag(sent, await artifacts.heldBy(accountId));
  const equipped = {};
  for (const slot of ['weapon', 'head', 'body', 'legs', 'feet', 'shield']) {
    const v = p.equipped?.[slot];
    equipped[slot] = typeof v === 'string' && inventory.some((s) => s.uid === v) ? v : null;
  }
  // gear can't be worn below the level it needs (data/items.mjs gearLevel): it goes back in the bag
  for (const slot of Object.keys(equipped)) {
    const worn = equipped[slot] && inventory.find((s) => s.uid === equipped[slot]);
    if (worn && (fields.level ?? character.level) < gearLevel(ITEMS[worn.id], worn.plus || 0)) equipped[slot] = null;
  }
  const boosts = Array.isArray(p.boosts)
    ? p.boosts.slice(0, 10).filter((b) => int(b?.until, 0, 1e15) !== null
      && (b.stat === undefined ? int(b?.sp, 0, 1e6) !== null : ['atk', 'def', 'speed'].includes(b.stat) && int(b.pct, 0, 200) !== null))
      .map((b) => (b.stat ? { stat: b.stat, pct: b.pct, until: b.until } : { sp: b.sp, until: b.until }))
    : [];
  // caves whose boss you beat, and when
  const caves = {};
  for (const [id, at] of Object.entries(p.caves && typeof p.caves === 'object' ? p.caves : {}).slice(0, 200)) {
    if (/^cave\d{1,4}$/.test(id) && int(at, 0, 1e15) !== null) caves[id] = at;
  }
  // monster villages out in the wilds: where they are, who lives there and who is beaten
  const vv = p.villages && typeof p.villages === 'object' ? p.villages : {};
  const villages = {
    list: (Array.isArray(vv.list) ? vv.list.slice(0, 8) : []).filter((v) => typeof v?.id === 'string' && /^v[a-z0-9]{1,20}$/.test(v.id)
      && int(v.x, -1e6, 1e6) !== null && int(v.z, -1e6, 1e6) !== null && VILLAGE_RACES.includes(v.race)
      && Array.isArray(v.folk) && v.folk.length <= 16 && v.folk.every((f) => Array.isArray(f) && int(f[0], 0, 3) !== null && int(f[1], 1, 499) !== null)
      && Array.isArray(v.dead) && v.dead.every((i) => int(i, 0, 15) !== null))
      .map((v) => ({ id: v.id, x: v.x, z: v.z, race: v.race, size: ['small', 'village', 'big'].includes(v.size) ? v.size : 'village', ...(int(v.level, 1, 499) !== null ? { level: v.level } : {}), folk: v.folk.map(([a, b]) => [a, b]), dead: [...new Set(v.dead)], looted: false,
        ruined: int(v.ruined, 1, 1e15) !== null ? v.ruined : null, fell: int(v.fell, 1, 1e15) !== null ? v.fell : null })), // (in ruins until; when the last of its folk fell)
  };
  // a Potion-Maker hired by a Businessman, and the potions brewing
  const pm = p.potionMaker;
  const potionMaker = pm && int(pm.until, 0, 1e15) !== null
    ? { until: pm.until, queue: (Array.isArray(pm.queue) ? pm.queue.slice(0, 5) : []).filter((q) => ITEMS[q?.id] && int(q.ready, 0, 1e15) !== null).map((q) => ({ id: q.id, ready: q.ready })) }
    : null;
  // Quests are kept as plain data: only known types, small numbers and short text
  const str = (v, n) => (typeof v === 'string' && v.length <= n ? v : null);
  const cleanQuests = (list, max) => {
    const quests = [];
    for (const q of Array.isArray(list) ? list.slice(0, max) : []) {
      if (!['hunt', 'slay', 'gather', 'explore', 'clear', 'boss'].includes(q?.type)) continue;
      const r = q.reward || {};
      const clean = {
        type: q.type, need: int(q.need, 1, 100), have: int(q.have, 0, 100), accepted: q.accepted === true,
        title: str(q.title, 120), text: str(q.text, 300),
        reward: { exp: int(r.exp, 0, 1e9), coins: int(r.coins, 0, 1e9), ...(r.item ? { item: str(r.item, 32) } : {}) },
      };
      if (q.type === 'hunt') clean.kind = str(q.kind, 32);
      if (q.type === 'slay') clean.min = int(q.min, 1, 10000);
      if (q.type === 'gather') clean.item = str(q.item, 32);
      if (q.type === 'clear') clean.what = ['den', 'tower'].includes(q.what) ? q.what : null;
      if (q.type === 'explore') clean.place = { x: int(q.place?.x, -1e6, 1e6), z: int(q.place?.z, -1e6, 1e6), r: int(q.place?.r, 1, 1000) };
      const flat = JSON.stringify(clean);
      if (flat.includes('null')) continue;
      if (q.guild === true) clean.guild = true;
      quests.push(clean);
    }
    return quests;
  };
  const quests = cleanQuests(p.quests, 4);
  const guildQuests = cleanQuests(p.guildQuests, 3);
  const guildNext = int(p.guildNext ?? 0, 0, 1e15) ?? 0;
  // the quest board's clock: when the next quest is posted, and how many were taken on today
  const questNext = int(p.questNext ?? 0, 0, 1e15) ?? 0;
  const questDay = p.questDay && int(p.questDay.day, 0, 1e9) !== null && int(p.questDay.n, 0, 100) !== null ? { day: p.questDay.day, n: p.questDay.n } : null;
  const room = p.room && int(p.room.until, 0, 1e15) !== null ? { until: p.room.until, n: int(p.room.n ?? 1, 1, 3) ?? 1 } : null;
  // visiting your parents (play time of the last visit), and whether you once left them unvisited
  const visitPlay = int(p.visitPlay ?? 0, 0, 1e15) ?? 0;
  const neglect = p.neglect === true || character.neglect === true; // once a sinner, always (this life)
  // lives only ever go down; an undying character (level 250+) can be renewed younger after old age
  // a hired bodyguard: which kind, and until when (at most 3 hours ahead)
  const guard = p.guard && BODYGUARDS[p.guard.tier] && int(p.guard.until, 0, Date.now() + 3 * 3600 * 1000 + 60000) !== null ? { tier: p.guard.tier, until: p.guard.until } : null;
  // a job in a great city (data/jobs.mjs)
  const job = p.job ? cleanJob(p.job, character) : null;
  // merchant caravans: escort work taken at the Guild, and what was bought from each wagon
  const caravan = p.caravan && typeof p.caravan === 'object' ? { escort: cleanEscort(p.caravan.escort), bought: cleanBought(p.caravan.bought) } : null;
  // married: a player spouse is set only by the server (see family.js); a townsperson by the game
  const okStr = (v, n) => typeof v === 'string' && v.length > 0 && v.length <= n;
  const spouse = character.spouse?.npc === false ? character.spouse
    : p.spouse && p.spouse.npc === true && okStr(p.spouse.name, 24) && RACES[p.spouse.race] && CLASSES[p.spouse.cls] && canMarry(character)
      ? { name: p.spouse.name, race: p.spouse.race, cls: p.spouse.cls, npc: true, since: int(p.spouse.since, 0, 1e15) ?? Date.now() } : (character.spouse || null);
  const children = (Array.isArray(p.children) ? p.children : character.children || []).slice(0, MAX_CHILDREN)
    .filter((k) => okStr(k?.name, 24) && RACES[k.race] && (k.school == null || SCHOOLS[k.school]))
    .map((k) => ({ name: k.name, race: k.race, plan: { a: CLASSES[k.plan?.a] ? k.plan.a : null, b: CLASSES[k.plan?.b] ? k.plan.b : null }, school: k.school || null, born: int(k.born, 0, 1e15) ?? 0 }));
  // a newcomer's first journey: which steps are done, and whether it was hidden
  const journey = p.journey === undefined ? (character.journey || null) : p.journey && Array.isArray(p.journey.seen)
    ? { seen: [...new Set(p.journey.seen.filter((s) => typeof s === 'string' && /^[a-z_]{1,20}$/.test(s)))].slice(0, 40), off: p.journey.off === true } : null;
  const lastChildPlay = int(p.lastChildPlay ?? character.lastChildPlay ?? 0, 0, 1e15) ?? 0;
  const ageShift = character.level >= UNDYING_LEVEL && Number.isFinite(p.ageShift) && p.ageShift <= 0 && p.ageShift > -1e5 ? p.ageShift : (character.ageShift || 0);
  const lifeSkills = p.lifeSkills === undefined ? (character.lifeSkills || {}) : cleanLifeSkills(p.lifeSkills);
  // the tallies of deeds that open hidden classes (data/hiddenclasses.mjs); they only ever go up
  const secrets = cleanSecrets(p.secrets, character.secrets);
  const growth = { work: int(p.growth?.work ?? 0, 0, 1e9) ?? 0, trials: int(p.growth?.trials ?? 0, 0, 1e6) ?? 0 };
  // the Awakening Trials passed (data/awakening.mjs): never past what your level has reached, one at a time
  const awaken = p.awaken === undefined ? (character.awaken || null) : cleanAwaken(p.awaken, character.awaken, fields.level);
  // a broken bone from a bad fall, and the treatments it has had (one a day)
  // a day pass bought at a city's inner gate: which ring, which city, until when (one day of the realm)
  const dp = p.dayPass;
  const dayPass = dp && PASS_ORDER.includes(dp.tier) && (dp.city == null || (typeof dp.city === 'string' && dp.city.length <= 32)) && int(dp.until, 0, Date.now() + DAY_PASS_MS + 60000) !== null
    ? { tier: dp.tier, city: dp.city || null, until: dp.until } : null;
  // visas for the great cities of the other side (data/visas.mjs)
  const visas = p.visas === undefined ? (character.visas || []) : cleanVisas(p.visas);
  // the real-world country the player said they are from (a flag on the ID), or none
  if (p.country !== undefined && cleanCountry(p.country) !== (character.country ?? null)) {
    character.country = cleanCountry(p.country);
    await db.run('UPDATE accounts SET country = ? WHERE id = ?', character.country, accountId); // (kept for the next life too)
  }
  const injury = p.injury && ['leg', 'arm', 'ribs'].includes(p.injury.part) && int(p.injury.left, 1, 5) !== null
    ? { part: p.injury.part, left: p.injury.left, lastTreat: int(p.injury.lastTreat ?? 0, 0, 1e15) ?? 0 } : null;
  const torches = (Array.isArray(p.torches) ? p.torches.slice(0, 10) : [])
    .filter((t) => Number.isFinite(t?.x) && Number.isFinite(t?.z) && Math.abs(t.x) < 1e6 && Math.abs(t.z) < 1e6)
    .map((t) => ({ x: t.x, z: t.z }));
  // Skills: known skill ids, up to 6 on keys
  const skills = (Array.isArray(p.skills) ? p.skills.slice(0, 200) : []).filter((id) => typeof id === 'string' && SKILLS[id]);
  // techniques learned as a child at school (two per school)
  // the Living Legends whose art a Blacksmith learned (data/smiths.mjs)
  const forgeArts = cleanArts([...(Array.isArray(character.forgeArts) ? character.forgeArts : []), ...(Array.isArray(p.forgeArts) ? p.forgeArts.slice(0, 10) : [])]); // (only ever grows)
  const techniques = [...new Set((Array.isArray(p.techniques) ? p.techniques.slice(0, 20) : []).filter((id) => typeof id === 'string' && SKILLS[id]))];
  // secret techniques taught by masters after a sparring bout (data/mentors.mjs), and when you last lost to each master
  const mastered = [...new Set((Array.isArray(p.mastered) ? p.mastered.slice(0, 40) : []).filter((id) => typeof id === 'string' && SKILLS[id]?.mastery))];
  const mentorLost = Object.fromEntries(Object.entries(p.mentorLost && typeof p.mentorLost === 'object' ? p.mentorLost : {})
    .filter(([id, t]) => MENTOR[id] && Number.isFinite(t)).map(([id, t]) => [id, Math.max(0, Math.min(Date.now(), t))]));
  // the knights' secret quests (none that was open is ever lost)
  const knightQuests = cleanKnightQuests(p.knightQuests, character.knightQuests);
  const skillBar = (Array.isArray(p.skillBar) ? p.skillBar.slice(0, 6) : [])
    .filter((b) => SKILLS[b?.id] && (b.key === null || (typeof b.key === 'string' && /^[A-Za-z0-9]{1,20}$/.test(b.key))))
    .map((b) => ({ id: b.id, key: b.key }));
  // the bottom skill bar's look: button order and hidden buttons (skill ids, 'unique', 'mythic' or 'beast')
  const barId = (id) => typeof id === 'string' && (id === 'unique' || id === 'mythic' || id === 'beast' || /^cp[1-4]$/.test(id) || !!SKILLS[id]);
  const barLook = { order: [...new Set(Array.isArray(p.barLook?.order) ? p.barLook.order.slice(0, 40).filter(barId) : [])], hide: [...new Set(Array.isArray(p.barLook?.hide) ? p.barLook.hide.slice(0, 40).filter(barId) : [])] };
  // the item hotbar's quick slots and the one in hand (data/hotbar.mjs)
  const hotbar = H.cleanHotbar(p.hotbar), hotPick = H.cleanHotPick(p.hotPick);
  // Spells you know, and which one the attack key casts
  const spells = [...new Set((Array.isArray(p.spells) ? p.spells.slice(0, 100) : []).filter((id) => typeof id === 'string' && SPELLS[id]))];
  const spellPick = int(p.spellPick ?? 0, 0, 10) ?? 0;
  const skillPicks = int(p.skillPicks ?? 0, 0, 1000) ?? 0;
  const t = p.tent;
  const tent = t && Number.isFinite(t.x) && Number.isFinite(t.z) && Math.abs(t.x) < 1e6 && Math.abs(t.z) < 1e6
    ? { x: t.x, z: t.z, heading: Number.isFinite(t.heading) ? t.heading : 0 } : null;
  // a cult's dark pact or the Order's holy blessing
  character.pact = ['dark', 'holy'].includes(p.pact) ? p.pact : null;
  // real time played (it only ever grows)
  const playMs = int(Math.round(Number(p.playMs) || 0), 0, 1e13);
  if (playMs !== null && playMs >= (character.playMs || 0)) character.playMs = playMs;
  // a child's school and time trained at each (never more than the time they have lived)
  if (character.child && p.child && typeof p.child === 'object') {
    const lived = Math.max(0, (character.playMs || 0) - (character.child.bornPlay || 0)) + 60000;
    const train = {};
    for (const [k, v] of Object.entries(p.child.train || {})) if (SCHOOLS[k] && Number.isFinite(v) && v > 0) train[k] = Math.min(Math.round(v), lived);
    character.child.train = train;
    character.child.school = SCHOOLS[p.child.school] ? p.child.school : null;
  }
  // the Hunter's Guild Card: asked for (pending) or read by the crystal (with a rank)
  const gc = p.guildCard;
  if (gc && typeof gc === 'object') {
    const t = (v) => (Number.isFinite(v) && v > 0 ? Math.round(v) : Date.now());
    if (gc.pending === true) character.guildCard = { pending: true, issued: t(gc.issued) };
    else if (CARD_RANKS.some((r) => r.id === gc.rank)) character.guildCard = { rank: gc.rank, level: int(gc.level, 1, 10000) ?? 1, issued: t(gc.issued), assessed: t(gc.assessed) };
  }
  // monster players from level 100 can switch to their humanoid form and back
  if ((p.form === 'monster' || p.form === 'humanoid') && mayChangeForm({ ...character, level: fields.level ?? character.level })) character.form = p.form;
  // the beds you planted (data/crops.mjs) and where you left your mount (data/mounts.mjs)
  const crops = cleanBeds(p.crops);
  const livestock = cleanHerd(p.livestock); // your farm animals on your land (data/livestock.mjs)
  const mount = p.mount && ITEMS[p.mount.item]?.kind === 'mount' && Number.isFinite(p.mount.x) && Number.isFinite(p.mount.z)
    ? { item: p.mount.item, x: Math.round(p.mount.x * 10) / 10, z: Math.round(p.mount.z * 10) / 10, ...(Number.isFinite(p.mount.fed) ? { fed: Math.max(0, Math.min(100, Math.round(p.mount.fed))) } : {}) } : null;
  // the mount the Mount key calls (picked in the Pets, mounts & ships window): only one you own
  const chosenMount = ITEMS[p.chosenMount]?.kind === 'mount' && inventory.some((s) => s.id === p.chosenMount) ? p.chosenMount : null;
  // the other tamed creatures out with you as companions (not your mount), and how charged each is
  const pack = (Array.isArray(p.pack) ? p.pack : []).filter((q) => q && ITEMS[q.item]?.kind === 'mount' && inventory.some((s) => s.id === q.item) && q.item !== mount?.item)
    .filter((q, i, all) => all.findIndex((r) => r.item === q.item) === i).slice(0, 4)
    .map((q) => ({ item: q.item, fed: Number.isFinite(q.fed) ? Math.max(0, Math.min(100, Math.round(q.fed))) : 100 }));
  // the bag slots added by bag upgrades bought in the Shop
  const bagExtra = int(p.bagExtra ?? 0, 0, BAG_MAX - BAG_SLOTS) ?? 0;
  const gadgetCd = cleanRests(p.gadgetCd); // (gear and gadgets resting after use, data/gadgets.mjs)
  // what the character has discovered how to build (data/discoveries.mjs)
  const known = cleanKnown(p.known ?? character.known, character.cls);
  // the boat you left on the water and the one a Shipwright is building for you (data/boats.mjs)
  const outBoat = cleanBoatOut(p.boat);
  const boat = outBoat && (outBoat.hire || inventory.some((s) => s.id === boatItem(outBoat.id))) ? outBoat : null;
  const boatBuild = cleanBoatBuild(p.boatBuild);
  // your berths in the marinas (only for boats you own) and your skipper's hire
  const berths = cleanBerths(p.berths).filter((b) => inventory.some((q) => q.id === boatItem(b.id)));
  const skipper = cleanSkipper(p.skipper);
  // what you have discovered (data/discovery.mjs): a land once found is never lost again (the hidden
  // places are as the game last had them: a beaten camp moves away and must be found anew)
  const seen = cleanFound(p.found), had = cleanFound(character.found);
  const found = p.found ? { lands: [...new Set([...had.lands, ...seen.lands])], isles: { ...had.isles, ...seen.isles }, names: { ...had.names, ...seen.names }, towns: { ...had.towns, ...seen.towns }, sites: seen.sites } : had;
  // trades whose goods this game has already taken in (so a trade never lands twice)
  const tradesTaken = (Array.isArray(p.tradesTaken) ? p.tradesTaken : []).filter((id) => typeof id === 'string' && /^t[a-z0-9]{1,24}$/.test(id)).slice(-50);
  // the names you gave your dragons and mounts (for voice commands), by their item id
  const petNames = {};
  if (p.petNames && typeof p.petNames === 'object') {
    for (const [item, name] of Object.entries(p.petNames).slice(0, 12)) {
      const clean = ITEMS[item]?.kind === 'mount' ? cleanPetName(name) : null;
      if (clean) petNames[item] = clean;
    }
  }
  // each pet's own record: its nature, level, skills, health and orders (data/pets.mjs)
  const pets = cleanPets(p.pets);
  // a Soulbinder's host: the souls bound and how they stand (data/host.mjs)
  const host = cleanHost(p.host);
  // titles (data/titles.mjs): the counts of deeds only go up; `titlesGiven` and `titlesTaken` are the
  // server's own (firsts, and the owner's changes), never taken from the game
  const deeds = cleanDeeds(p.deeds, character.deeds);
  const verdict = anticheat.check(character, { ...fields, stats, trained, growth, inventory }, now);
  // the main power's points and use counts (the power itself is only ever set by server/corepowers.js)
  if (character.corePower) {
    const cp = cleanCorePower(p.corePower, character.corePower, (now - (character.corePower.at || now - 60000)) / 1000);
    character.corePower = cp && { ...cp, at: now };
  }
  Object.assign(character, fields, { tank: cleanTank(p.tank), deeds, mastered, mentorLost, knightQuests, known, tradesTaken, petNames, pets, host, crops, livestock, mount, pack, chosenMount, bagExtra, boat, boatBuild, berths, skipper, found, stats, inventory, equipped, boosts, quests, questNext, questDay, guildQuests, guildNext, room, injury, dayPass, visas, growth, awaken, lifeSkills, secrets, visitPlay, neglect, guard, job, caravan, ageShift, spouse, children, lastChildPlay, techniques, forgeArts, torches, skills, skillBar, barLook, hotbar, hotPick, skillPicks, spells, spellPick, tent, gadgetCd, potionMaker, trained, caves, villages, journey });
  // the titles worn (up to 3), only ones they hold (a game from before kept one `title`)
  const wear = p.titlesWorn ?? (p.title !== undefined ? [p.title] : null);
  if (wear) { character.titlesWorn = cleanWorn(wear).filter((id) => holdsTitle(character, id)); delete character.title; }
  // an impossible save: the rest is kept, the growth stays as it was, and the game loads the
  // server's copy (as after an admin's change); the admins see why in the log
  const held = verdict.hold.length > 0;
  if (held) {
    for (const [k, v] of Object.entries(kept)) if (v === undefined) delete character[k]; else character[k] = v;
    character.adminRev = (character.adminRev || 0) + 1;
  }
  // (a "watch" line at most every 10 minutes for each character, so the log isn't flooded)
  const watchNow = verdict.watch.length > 0 && now - (verdict.ac.watched || 0) > 10 * 60 * 1000;
  if (watchNow) verdict.ac.watched = now;
  character.ac = verdict.ac;
  character.titles = earnedTitles(character);
  // everything but the spot, which saveLocation keeps (see there)
  await db.run("UPDATE characters SET data = (?::jsonb || jsonb_build_object('location', data::jsonb -> 'location'))::text, updated_at = now() WHERE account_id = ?", JSON.stringify(character), accountId);
  const notes = [...verdict.hold, ...(watchNow ? verdict.watch : [])];
  if (notes.length) {
    require('./admin').log({ username: 'Anti-cheat' }, held ? 'held a save' : 'watch', character.name, notes.join('; ').slice(0, 500)).catch((e) => console.error('anti-cheat log:', e));
  }
  if (held) return { error: 'Your progress didn\'t add up, so the server kept its own copy.', adminChanged: true, held: true };
  // pieces this Blacksmith forged with their name on them, for their portfolio on the website
  await require('./makers').noteForged(accountId, character, inventory, now).catch((e) => console.error('forge marks:', e));
  return { ok: true };
}

async function store(accountId, character) {
  await db.run('UPDATE characters SET data = ?, updated_at = now() WHERE account_id = ?', JSON.stringify(character), accountId);
}

// The highest-level characters on the server (EXP breaks ties). The database picks them, so only ten
// small rows come back instead of every save; the answer is kept for half a minute.
let topMemo = null;
async function top(limit = 10, now = Date.now()) {
  if (topMemo && topMemo.limit === limit && now - topMemo.at < 30000) return topMemo.list;
  const rows = await db.all(`SELECT d->>'name' AS name, d->>'race' AS race, d->>'cls' AS cls, d->>'side' AS side,
      COALESCE((d->>'level')::numeric, 1) AS level, COALESCE((d->>'exp')::numeric, 0) AS exp
    FROM (SELECT data::jsonb AS d FROM characters) c ORDER BY level DESC, exp DESC LIMIT ?`, limit);
  const list = rows.map((r) => ({ name: r.name, race: r.race, cls: r.cls, side: r.side, level: Number(r.level) || 1, exp: Number(r.exp) || 0 }));
  topMemo = { at: now, limit, list };
  return list;
}

module.exports = { tuning, withTuning, deathWaitAllOff, cleanItem, create, died, startWait, rankUp, load, store, saveLocation, saveProgress, top, ceremony, recentCeremonies, keepAppraisalHeld };
