// The knights who teach secret techniques. Shared by the game and the server.
//
// Each secret technique has two masters: a high-rank knight of the Emperors' Castle in the Central
// City for players, and a champion of the Hill Guard in a monster city for monsters (no one may
// enter a city of the other side). They are soldiers on duty, not teachers for hire: walk up to one
// and they send you on your way, and nothing tells you they have anything to teach.
// A technique is reached through a secret quest (KNIGHT_QUESTS) that the game says nothing of until
// it opens: once you are of the technique's level, it is of your own element, and your deeds out in
// the realm have grown great enough (`opens`), its knight sends you a sealed letter with tasks to
// do (`trials`, counted from the day the letter came). Only one such quest runs at a time, the
// lowest rank first. With the tasks done the knight summons you: the summons lets you through every
// gate of their city, up to their post. There you prove yourself in a sparring bout: their blows
// only come off your bout HP, never your real HP, and nobody is hurt. Beat them and they teach you
// their technique, which is yours for life. Lose and they want you to train for a while before you
// ask again. A secret technique is never given at random, never drops as a Skill Stone, and can't
// be taught twice.

// [id, name, icon, rank (a letter), element look, body move, numbers, short text, description]
// (the numbers have the same shape as in skills.mjs; secret techniques are a little stronger than
// other skills of their rank, as is right for something a master spent a life on)
export const SECRET_SKILLS = [
  ['secret_mountain_fist', 'Mountain Fist', '⛰️', 'E', 'Earth', 'thrust', { type: 'strike', mult: 2.6, sp: 10, cd: 6, stun: 1.2 }, 'A punch with the weight of a mountain behind it.',
    'You root your feet, breathe out and drive one fist forward from the hips. The foe is knocked senseless for a moment. An old dwarven way of fighting with nothing but your hands.'],
  ['secret_gutter_step', 'Gutter Step', '👣', 'D', 'Shadow', 'shadow', { type: 'dash', mult: 2.6, dist: 10, sp: 12, cd: 7, effect: { id: 'bleed', chance: 0.4 } }, 'Slip through the shadows and cut on the way past.',
    'You drop low, vanish into the shadows for a heartbeat and come out ten metres on, with a cut behind you. Learned in alleys, where the quick live and the slow do not.'],
  ['secret_cinder_breath', 'Cinder Breath', '🌋', 'C', 'Fire', 'lance', { type: 'bolt', mult: 3.2, reach: 18, sp: 22, cd: 10, effect: { id: 'burn', chance: 0.8 } }, 'Breathe a stream of hot cinders at a far foe.',
    'You draw the heat of your whole body into your chest and breathe it out as a stream of glowing cinders. It reaches far, and what it touches nearly always burns.'],
  ['secret_patient_ooze', 'Patient Ooze', '🫧', 'C', 'Water', 'nova', { type: 'sweep', mult: 1.6, radius: 5, sp: 20, cd: 16, stun: 3, hold: 4 }, 'Everything round you sinks into clinging ooze.',
    'The ground round you turns to thick, clinging ooze. Foes stick fast for a moment and wade at half speed for longer. The slimes say a patient fighter never needs to chase.'],
  ['secret_moonlit_mend', 'Moonlit Mend', '🌙', 'B', 'Light', 'channel', { type: 'heal', pct: 55, sp: 24, cd: 40 }, 'Pale moonlight closes your wounds.',
    'You stand still and let a pale, cool light settle over you. More than half your HP comes back. The Lumari of the glades keep this one for their own.'],
  ['secret_silver_wind', 'Silver Wind', '🌬️', 'B', 'Wind', 'scythe', { type: 'sweep', mult: 2.6, radius: 4.5, sp: 20, cd: 9, effect: { id: 'bleed', chance: 0.5 } }, 'A ring of cuts as fast as the wind.',
    'Your blade moves so fast it sings, and every foe near you is cut before they see it move. The elven blade-dancers pass it from master to pupil, one at a time.'],
  ['secret_dragon_scale', 'Dragon Scale', '🛡️', 'A', 'Fire', 'brace', { type: 'buff', stat: 'def', pct: 90, secs: 20, sp: 25, cd: 45 }, 'Your skin hardens like a dragon\'s scales.',
    'You brace and your skin hardens into overlapping scales that glow like embers at the edges. For a while blows that would floor you barely leave a mark.'],
  ['secret_thousand_petals', 'Thousand Petals', '🌸', 'S', 'Nature', 'nova', { type: 'sweep', mult: 4.4, radius: 7, magic: true, sp: 44, cd: 22, drain: 0.15 }, 'A storm of razor petals bursts out from you.',
    'A thousand petals burst out round you, each one sharp as a blade, and some of the life they cut comes back to you. Uses EATK.'],
  ['secret_coiling_fang', 'Coiling Fang', '🌀', 'SS', 'Nature', 'thrust', { type: 'strike', mult: 6, sp: 50, cd: 24, stun: 2, effect: { id: 'poison', chance: 1 } }, 'Coil, then strike like a serpent: always poisons.',
    'You draw back like a coiled snake and strike faster than the eye can follow. The foe is pinned by the shock and always poisoned. The Undari say no one has ever dodged it twice.'],
  ['secret_tide_breaker', 'Tide Breaker', '🌊', 'SSS', 'Water', 'stomp', { type: 'sweep', mult: 6.5, radius: 9, sp: 70, cd: 40, stun: 3 }, 'Stamp once and a wave of force breaks over every foe.',
    'You lift your foot and bring it down like the sea breaking on rocks. A wall of force rolls out nine metres, smashes every foe it meets and leaves them pinned. Only the greatest master of the mire knows it.'],
];

// the level a technique's secret quest can open at (the level its rank begins at, see SKILL_RANKS)
export const RANK_LEVEL = { F: 1, E: 25, D: 100, C: 175, B: 250, A: 375, S: 500, SS: 750, SSS: 1000 };

// The masters. `teaches`: a secret technique; `city`: a place id; `race`: their look.
// (their rank in the guard comes from their technique's rank: see knightTitle)
export const MENTORS = [
  // the Central City: knights of the Emperors' Castle, for players
  { id: 'brannoc', name: 'Brannoc Stonefist', race: 'dwarf', city: 'central', teaches: 'secret_mountain_fist' },
  { id: 'tibbet', name: 'Tibbet Quickfoot', race: 'hobbit', city: 'central', teaches: 'secret_gutter_step' },
  { id: 'harrow', name: 'Harrow Emberhide', race: 'beastkin', city: 'central', teaches: 'secret_cinder_breath' },
  { id: 'gundra', name: 'Gundra the Still', race: 'giant', city: 'central', teaches: 'secret_patient_ooze' },
  { id: 'elowen', name: 'Elowen Moonbrook', race: 'elf', city: 'central', teaches: 'secret_moonlit_mend' },
  { id: 'sylwen', name: 'Sylwen Ashleaf', race: 'elf', city: 'central', teaches: 'secret_silver_wind' },
  { id: 'dorrik', name: 'Dorrik Flamebeard', race: 'dwarf', city: 'central', teaches: 'secret_dragon_scale' },
  { id: 'faelin', name: 'Faelin Thornsong', race: 'elf', city: 'central', teaches: 'secret_thousand_petals' },
  { id: 'rusk', name: 'Rusk Longtooth', race: 'beastkin', city: 'central', teaches: 'secret_coiling_fang' },
  { id: 'ostra', name: 'Ostra Deepstride', race: 'giant', city: 'central', teaches: 'secret_tide_breaker' },
  // the monster cities: champions of the Hill Guard, for monsters
  { id: 'grakk', name: 'Grakk Rockjaw', race: 'goblin', city: 'ashgrave', teaches: 'secret_mountain_fist' },
  { id: 'grizzek', name: 'Grizzek One-Ear', race: 'goblin', city: 'ashgrave', teaches: 'secret_gutter_step' },
  { id: 'vhaerax', name: 'Vhaerax the Cinder Sage', race: 'dragonewt', city: 'emberfall', teaches: 'secret_cinder_breath' },
  { id: 'murk', name: 'Old Murk', race: 'slime', city: 'ashgrave', teaches: 'secret_patient_ooze' },
  { id: 'liora', name: 'Liora Glimmerwing', race: 'fairy', city: 'lumenhollow', teaches: 'secret_moonlit_mend' },
  { id: 'zephyra', name: 'Zephyra Galewing', race: 'fairy', city: 'lumenhollow', teaches: 'secret_silver_wind' },
  { id: 'korrath', name: 'Korrath Scalewall', race: 'dragonewt', city: 'emberfall', teaches: 'secret_dragon_scale' },
  { id: 'thistle', name: 'Thistle Brightbloom', race: 'fairy', city: 'lumenhollow', teaches: 'secret_thousand_petals' },
  { id: 'sesska', name: 'Sesska of the Reeds', race: 'naga', city: 'mirehaven', teaches: 'secret_coiling_fang' },
  { id: 'ghorr', name: 'Ghorr Tidecaller', race: 'lizardman', city: 'mirehaven', teaches: 'secret_tide_breaker' },
];
export const MENTOR = Object.fromEntries(MENTORS.map((m) => [m.id, m]));
export const SECRET_IDS = SECRET_SKILLS.map((s) => s[0]);
const RANK_OF = Object.fromEntries(SECRET_SKILLS.map((s) => [s[0], s[3]]));
export const mentorRank = (m) => RANK_OF[m.teaches];
export const mentorLevel = (m) => RANK_LEVEL[mentorRank(m)];
export const mentorsIn = (cityId) => MENTORS.filter((m) => m.city === cityId);
// a city's knights in the order they stand at their posts (citylayout knightPosts): the highest rank first
const RANK_ORDER = Object.keys(RANK_LEVEL);
export const knightsOnDuty = (cityId) => mentorsIn(cityId).sort((a, b) => RANK_ORDER.indexOf(mentorRank(b)) - RANK_ORDER.indexOf(mentorRank(a)));

const EL_OF = Object.fromEntries(SECRET_SKILLS.map((s) => [s[0], s[4]]));
const NAME_OF = Object.fromEntries(SECRET_SKILLS.map((s) => [s[0], s[1]]));
// a master's rank in the guard, by the rank of what they teach: [the castle's knights, the Hill Guard's champions]
const GUARD_RANK = {
  E: ['Knight', 'Champion'], D: ['Knight', 'Champion'], C: ['Knight-Lieutenant', 'War-Lieutenant'], B: ['Knight-Lieutenant', 'War-Lieutenant'],
  A: ['Knight-Captain', 'War-Captain'], S: ['Knight-Captain', 'War-Captain'], SS: ['Knight-Commander', 'War-Commander'], SSS: ['Lord Commander', 'High Warlord'],
};
const ofCastle = (m) => m.city === 'central';
export const guardName = (m) => (ofCastle(m) ? 'Castle Guard' : 'Hill Guard');
export const knightTitle = (m) => `${GUARD_RANK[mentorRank(m)][ofCastle(m) ? 0 : 1]} of the ${guardName(m)}`;
export const masterTitle = (m) => `Master of the ${NAME_OF[m.teaches]}`;
// where a master's post is, in words (`cityName`: their city's name)
export const postWords = (m, cityName) => (ofCastle(m) ? "in the yard of the Emperors' Castle, in the Central City" : `on Castle Hill in ${cityName}`);
// the master of a technique for your side
export const mentorFor = (tech, monster) => MENTORS.find((m) => m.teaches === tech && ofCastle(m) === !monster);

// The secret quest behind each technique: its name, the deeds of a lifetime that open it (counts in
// the character's `deeds`, see data/titles.mjs), and the tasks the knight's letter sets, each
// [deed, how many more since the letter came, in words].
export const KNIGHT_QUESTS = {
  secret_mountain_fist: { name: 'The Weight of a Mountain', opens: { kill: 50, den: 1 },
    trials: [['bare', 20, 'Defeat 20 monsters with your bare hands'], ['den', 1, 'Clear a monster den']] },
  secret_gutter_step: { name: 'Quick and Unseen', opens: { night: 60, chest: 5 },
    trials: [['night', 40, 'Defeat 40 monsters under the night sky'], ['chest', 5, 'Open 5 chests']] },
  secret_cinder_breath: { name: 'Heart of the Furnace', opens: { boss: 5, den: 5 },
    trials: [['boss', 3, 'Defeat 3 bosses'], ['den', 3, 'Clear 3 monster dens']] },
  secret_patient_ooze: { name: 'The Patient One', opens: { 'kill:slime': 200, hunt: 20 },
    trials: [['kill:slime', 100, 'Defeat 100 slimes'], ['hunt', 20, 'Hunt 20 creatures']] },
  secret_moonlit_mend: { name: 'Under the Pale Moon', opens: { night: 300, chief: 3 },
    trials: [['night', 80, 'Defeat 80 monsters under the night sky'], ['midnight', 1, 'Strike down a monster of level 50 or more on the stroke of midnight']] },
  secret_silver_wind: { name: 'Faster than the Eye', opens: { kill: 1500, chief: 5 },
    trials: [['kill', 150, 'Defeat 150 monsters'], ['chief', 2, 'Defeat 2 monster village chiefs']] },
  secret_dragon_scale: { name: 'Skin of Embers', opens: { boss: 20, tower: 1 },
    trials: [['kill:beast', 3, 'Defeat 3 great beasts at their lairs'], ['tower', 1, 'Clear a Monster Tower']] },
  secret_thousand_petals: { name: 'A Thousand Cuts', opens: { chief: 10, den: 20 },
    trials: [['kill:wisp', 100, 'Defeat 100 Glimmermotes'], ['boss', 5, 'Defeat 5 bosses']] },
  secret_coiling_fang: { name: "The Serpent's Patience", opens: { boss: 50, tower: 3 },
    trials: [['kill:mire', 200, 'Defeat 200 lizards and serpents'], ['boss', 10, 'Defeat 10 bosses'], ['tower', 2, 'Clear 2 Monster Towers']] },
  secret_tide_breaker: { name: 'Where the Sea Breaks', opens: { 'kill:dragon': 1, tower: 5 },
    trials: [['kill:dragon', 1, 'Defeat a great dragon'], ['tower', 3, 'Clear 3 Monster Towers'], ['boss', 20, 'Defeat 20 bosses']] },
};
// A character's secret quests are kept in `knightQuests`: technique -> { at: when the letter came,
// base: each task's deed count on that day, called: true once the knight has summoned you }.
// how far each task of an open quest has come: [{ text, need, have, done }]
export function questTrials(c, tech) {
  const q = c?.knightQuests?.[tech];
  return KNIGHT_QUESTS[tech].trials.map(([deed, need, text]) => {
    const have = q ? Math.min(need, Math.max(0, (c.deeds?.[deed] || 0) - (q.base?.[deed] || 0))) : 0;
    return { text, need, have, done: have >= need };
  });
}
export const trialsDone = (c, tech) => !!c?.knightQuests?.[tech] && questTrials(c, tech).every((t) => t.done);
// the open quests you have not finished yet (technique ids)
export const openKnightQuests = (c) => Object.keys(c?.knightQuests || {}).filter((t) => KNIGHT_QUESTS[t] && !(c.mastered || []).includes(t));
// The technique whose secret quest opens for `c` now, or null. `fits(el)`: whether that element is one of theirs.
export function nextKnightQuest(c, fits) {
  if (c?.child || openKnightQuests(c).some((t) => fits(EL_OF[t]))) return null;
  const known = c.mastered || [], deeds = c.deeds || {};
  return SECRET_IDS.find((t) => !known.includes(t) && !c.knightQuests?.[t] && (c.level || 1) >= RANK_LEVEL[RANK_OF[t]] && fits(EL_OF[t])
    && Object.entries(KNIGHT_QUESTS[t].opens).every(([d, n]) => (deeds[d] || 0) >= n)) || null;
}
// a new quest's record
export const startKnightQuest = (c, tech, now = Date.now()) => ({ at: now, base: Object.fromEntries(KNIGHT_QUESTS[tech].trials.map(([d]) => [d, c.deeds?.[d] || 0])) });
// is `c` summoned by a master of that city (their tasks done, the bout still to win)?
export const summonedTo = (c, city) => openKnightQuests(c).some((t) => trialsDone(c, t) && MENTORS.some((m) => m.teaches === t && m.city === city));
// the quests as saved: only real techniques, whole numbers, and none that was open before is lost
export function cleanKnightQuests(q, was = {}) {
  const out = {}, int = (v) => (Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0);
  for (const t of SECRET_IDS) {
    const v = was?.[t] || q?.[t];
    if (!v || typeof v !== 'object') continue;
    out[t] = { at: int(v.at), base: Object.fromEntries(KNIGHT_QUESTS[t].trials.map(([d]) => [d, int(v.base?.[d])])) };
    if (v.called || q?.[t]?.called) out[t].called = true;
  }
  return out;
}

// the bout: the master fights a little above your level (never below their own), with far more HP
// and harder blows than a monster of that level; you have your full HP for the bout; it ends after
// BOUT_MS, or if you walk more than BOUT_REACH metres from the middle of the sand of the city's
// Colosseum, where the bout is fought (world.js spar)
export const BOUT = { over: 5, hp: 2.5, hit: 1.6 };
export const BOUT_MS = 3 * 60 * 1000;
export const BOUT_REACH = 30;
// after a lost bout, the master wants you to train this long before you ask again
export const RETRY_MS = 10 * 60 * 1000;
export const boutLevel = (m, level) => Math.max(mentorLevel(m), level || 1) + BOUT.over;

// What a master says when you come to them, and whether they will spar:
// { ok, line, secret: nothing has opened yet, so they give nothing away }
// (`known`: the secret techniques you know, `lost`: when you last lost to each master,
// `fits(el)`: whether that element is one of yours)
export function mentorAnswer(m, c, { known, lost, fits, now = Date.now(), el }) {
  const tech = m.teaches;
  if (known.includes(tech)) return { ok: false, done: true, line: 'You already carry my technique. Use it well, and train every day.' };
  if (!c.knightQuests?.[tech]) return { ok: false, secret: true, line: `I am on duty. The ${guardName(m)} does not train strangers. Make a name for yourself out in the realm, and one day one of us may send for you.` };
  if (el && !fits(el)) return { ok: false, line: `My way is the way of ${el}, and it is no longer your element. I can't teach you.` };
  if (!trialsDone(c, tech)) return { ok: false, line: 'You have my letter, and my tasks. Finish them, then come back and we will see what you are made of.' };
  const wait = (lost?.[m.id] || 0) + RETRY_MS - now;
  if (wait > 0) return { ok: false, line: `Not yet. Train some more and come back in ${Math.ceil(wait / 60000)} minute${wait > 60000 ? 's' : ''}.` };
  return { ok: true, line: 'You did all I asked. One thing is left: beat me in a sparring bout and I will teach you. Nobody gets hurt, but I will not go easy on you.' };
}
