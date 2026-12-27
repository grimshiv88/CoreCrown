// Core Powers, shared by the game and the server. Besides their elements and their Unique Skill,
// every character has one main power, worked by a machine part inside their body (a Construct's
// frame, see constructs-and-cores): Invisibility, Force Field, Gravity, Space or Metal. (Core
// Override, the freeze dome, belongs to the same family and is added by its own file.)
//
//   - It is given once, free, by a random roll on the server at the Core Awakening (level
//     AWAKEN_LEVEL, Mohammed 2026-12-26). It is never changed, rolled again or bought: no coin or
//     item is ever staked on it, so the roll is not gambling.
//   - Each power has three moves: an attack, a control and a defence (MOVES), on keys like the
//     Unique Skill ('cp1', 'cp2', 'cp3').
//   - A power has its own level, with no top, that rises the more it is used (powerLevel). Every
//     level makes its moves last a little longer and hit a little harder (grow).
//   - Against monsters the growth is the full amount every level. Against players it never stops
//     growing either, but each level adds a little less (PVP_GROWTH), so nobody can be held for most
//     of a minute.
//   - Techniques (CORE_TECHNIQUES) change a move: general ones for everyone at low levels, others by
//     class, by what you have done with the power, and secret ones from fusing an Artifact with your
//     core. A secret one is only a placeholder here: its real name and how to get it are kept on the
//     server (server/data/secrettech.js), so they can't be read from the game's files.
//
// Fair-play rules every move keeps (checked here, by the game and by the live server):
//   - no walls or lifts within NO_FIELD_NEAR_SAFE m of a town, gate or spawn (blocksSafe)
//   - after being stunned, pinned, lifted or frozen by anyone, a player can't be locked again for
//     LOCK_IMMUNE_MS, whatever the source
//   - bosses shake a lock off in half the time

export const AWAKEN_LEVEL = 10;
export const LOCK_IMMUNE_MS = 8000;
export const NO_FIELD_NEAR_SAFE = 20;
export const POWER_KEYS = ['cp1', 'cp2', 'cp3'];
// 'slow': never stops growing against players, each level adding a little less;
// 'same': the full growth against players too; 'limit': stops at PVP_LIMIT seconds more
export const PVP_GROWTH = 'slow';
export const PVP_LIMIT = 6;

// ---------- the power's own level ----------
// Each use gives 1 point, and 1 more for each foe it reaches (at most 5). The level climbs without
// end: level 10 after about 160 points, 50 after about 4800, 100 after about 19600.
export const powerLevel = (xp = 0) => 1 + Math.floor(Math.sqrt(Math.max(0, Number(xp) || 0) / 2));
export const xpForLevel = (lv) => 2 * Math.max(0, lv - 1) ** 2;
export const XP_PER_USE = 1, XP_PER_FOE = 1, XP_FOES_MAX = 5;

// How much a number grows at power level `lv`: `per` for every level against monsters; against
// players the same at first, then a little less each level (per x 20 x ln(1 + lv/20): +0.05 s per
// level gives about +3.9 s at level 1000 instead of +50 s)
export function grow(per, lv, vsPlayer = false) {
  const n = Math.max(0, (Number(lv) || 1) - 1);
  if (!vsPlayer || PVP_GROWTH === 'same') return per * n;
  if (PVP_GROWTH === 'limit') return Math.min(per * n, PVP_LIMIT);
  return per * 20 * Math.log(1 + n / 20);
}
// a lock's seconds on a monster or a player (bosses: half)
export const lockSecs = (base, per, lv, { vsPlayer = false, boss = false } = {}) => (base + grow(per, lv, vsPlayer)) * (boss ? 0.5 : 1);

// ---------- the powers ----------
// Each move: slot (attack, control, defence), type (how world/corepowers.js plays it), gp (cost),
// cd (rest, seconds), and its numbers: base and `per` (growth for every power level).
export const CORE_POWERS = {
  invisibility: {
    name: 'Invisibility', icon: '🫥', color: '#9fd8ff', part: 'Light-Bend Lens',
    text: 'A lens of bent light in your frame. You fade from sight, send out hologram copies of yourself, and strike from where nobody looks.',
    moves: [
      { id: 'cp1', rank: 'D', slot: 'attack', name: 'Ambush Strike', icon: '🗡️', type: 'ambush', gp: 8, cd: 6, mult: 1.6, multPer: 0.004, cloakedMult: 1.5,
        about: 'A strike from the blind side. From the cloak it hits 1.5 times as hard and staggers.' },
      { id: 'cp2', rank: 'D', slot: 'control', name: 'Hologram Copies', icon: '👥', type: 'decoy', gp: 14, cd: 25, count: 2, secs: 6, secsPer: 0.05, hits: 2,
        about: 'Copies of you made of light. Foes chase and strike them instead of you until they burst.' },
      { id: 'cp3', rank: 'D', slot: 'defence', name: 'Light-Bend Cloak', icon: '🫥', type: 'cloak', gp: 12, cd: 20, secs: 4, secsPer: 0.05,
        about: 'Fade from sight. Monsters lose you and other players stop seeing you. Attacking shows you again.' },
    ],
  },
  forcefield: {
    name: 'Force Field', icon: '🔷', color: '#5fb8ff', part: 'Field Projector',
    text: 'A projector of hard light in your chest. You raise walls, wrap yourself in a bubble and slam foes back with a wave of force.',
    moves: [
      { id: 'cp1', rank: 'D', slot: 'attack', name: 'Field Slam', icon: '💠', type: 'shove', gp: 8, cd: 6, mult: 1.2, multPer: 0.004, reach: 5, push: 5,
        about: 'A wave of force in front of you that hits every foe and throws them back.' },
      { id: 'cp2', rank: 'D', slot: 'control', name: 'Field Wall', icon: '🧱', type: 'wall', gp: 14, cd: 18, width: 6, height: 3, secs: 6, secsPer: 0.05, hp: 0.6,
        about: 'A wall of hard light in front of you. Nothing walks through it until it fades or is broken.' },
      { id: 'cp3', rank: 'D', slot: 'defence', name: 'Field Bubble', icon: '🔵', type: 'bubble', gp: 12, cd: 22, pct: 25, pctPer: 0.02, secs: 8,
        about: 'A bubble around you that takes the damage meant for you until it breaks.' },
    ],
  },
  gravity: {
    name: 'Gravity', icon: '🌀', color: '#b48cff', part: 'Gravity Coil',
    text: 'A coil that bends weight. You crush foes into the ground, drag them together and lift them helpless into the air.',
    moves: [
      { id: 'cp1', rank: 'D', slot: 'attack', name: 'Crush', icon: '⬇️', type: 'crush', gp: 9, cd: 7, mult: 1.5, multPer: 0.004, reach: 16, radius: 2.5, slow: 2, slowPer: 0.02,
        about: 'Weight slams down on a spot up to 16 m away: damage, and every foe there is slowed.' },
      { id: 'cp2', rank: 'D', slot: 'control', name: 'Gravity Well', icon: '🕳️', type: 'pull', gp: 14, cd: 22, radius: 8, pin: 1.5, pinPer: 0.05,
        about: 'A point of heavy pull in front of you drags every foe within 8 m into one spot and holds them.' },
      { id: 'cp3', rank: 'D', slot: 'defence', name: 'Lift', icon: '⬆️', type: 'lift', gp: 14, cd: 20, radius: 4, pin: 1.5, pinPer: 0.05,
        about: 'Every foe around you floats off the ground and can\'t strike until it falls.' },
    ],
  },
  space: {
    name: 'Space', icon: '🌌', color: '#7cf0d8', part: 'Space Drive',
    text: 'A drive that folds the space around you, with a magnet core inside it. You step across a gap in a blink, pull or push foes, and cut the air itself.',
    moves: [
      { id: 'cp1', rank: 'D', slot: 'attack', name: 'Rift Cut', icon: '✴️', type: 'rift', gp: 9, cd: 7, mult: 1.4, multPer: 0.004, reach: 14, radius: 3,
        about: 'Space splits open on a spot up to 14 m away and cuts every foe there.' },
      { id: 'cp2', rank: 'D', slot: 'control', name: 'Magnet Grip', icon: '🧲', type: 'magnet', gp: 12, cd: 14, reach: 16, pin: 1, pinPer: 0.05,
        about: 'Grip a foe up to 16 m away with your magnet core and pull it to you. With a heavy weapon held, push it away instead.' },
      { id: 'cp3', rank: 'D', slot: 'defence', name: 'Space Step', icon: '🌌', type: 'blink', gp: 10, cd: 12, dist: 8, distPer: 0.01,
        about: 'Fold space and step 8 m the way you face in an instant, out of any blow.' },
    ],
  },
  metal: {
    name: 'Metal', icon: '⚙️', color: '#c9ccd6', part: 'Ferro Core',
    text: 'A ferro core that moves metal. You raise spikes of iron from the ground, plate yourself in steel and chain foes where they stand.',
    moves: [
      { id: 'cp1', rank: 'D', slot: 'attack', name: 'Iron Spikes', icon: '🔩', type: 'spikes', gp: 9, cd: 7, mult: 1.6, multPer: 0.004, reach: 10, width: 1.6,
        about: 'A line of iron spikes bursts from the ground ahead and hits every foe along it.' },
      { id: 'cp2', rank: 'D', slot: 'control', name: 'Iron Chains', icon: '⛓️', type: 'chains', gp: 12, cd: 16, reach: 12, pin: 2, pinPer: 0.05,
        about: 'Chains of iron wrap the foe in front of you and pin it where it stands.' },
      { id: 'cp3', rank: 'D', slot: 'defence', name: 'Iron Plating', icon: '🛡️', type: 'plating', gp: 12, cd: 22, pct: 30, secs: 6, secsPer: 0.05,
        about: 'Steel plates close over your body: every blow does 30% less to you.' },
    ],
  },
  // Core Override (thread "Add a time stop hacking power", data/override.mjs): the rarest power,
  // never bought. Its dome, Virus and Rollback are played by world.js (useOverride), not corepowers.js.
  override: {
    name: 'Core Override', icon: '📡', color: '#b9c2cc', part: 'Signal Core', rare: true,
    text: 'A signal core that reaches into other cores. You lock every core around you in a grey dome, plant a virus in a foe and roll your own frame back a few seconds.',
    moves: [
      { id: 'cp1', rank: 'A', slot: 'attack', name: 'Virus Strike', icon: '💾', type: 'virus', gp: 9, cd: 8, mult: 1.4, multPer: 0.004, reach: 12, secs: 8, secsPer: 0.02,
        about: 'A signal hits the foe in front of you, up to 12 m away, and plants a virus: it keeps only 75% of its defence for 8 s.' },
      { id: 'cp2', rank: 'S', slot: 'control', name: 'Core Override', icon: '📡', type: 'override', gp: 20, cd: 60,
        about: 'A grey dome locks every core around you. Nothing inside moves but you, outsiders can\'t get in, and every blow you land waits, then all land at once.' },
      { id: 'cp3', rank: 'S', slot: 'defence', name: 'Rollback', icon: '🔁', type: 'rollback', gp: 12, cd: 60,
        about: 'Your frame rolls back to where you stood 5 s ago, with your health as it was then if that was more.' },
    ],
  },
};
export const CORE_POWER_IDS = Object.keys(CORE_POWERS);
export const isCorePower = (id) => Object.prototype.hasOwnProperty.call(CORE_POWERS, id);

// ---------- the roll ----------
// How likely each power is at the Awakening (a rarer one has a smaller weight), and how many may
// hold one at once in the whole world (none listed: no limit). `held` counts the holders now.
// (Core Override: about 1 roll in 100, and never more than 10 holders in the world at once)
export const ROLL_WEIGHTS = { invisibility: 1, forcefield: 1, gravity: 1, space: 1, metal: 1, override: 0.05 };
export const CORE_POWER_CAP = { override: 10 };
export function rollPower(rnd = Math.random, held = {}) {
  const open = Object.entries(ROLL_WEIGHTS).filter(([id, w]) => w > 0 && isCorePower(id) && (CORE_POWER_CAP[id] == null || (held[id] || 0) < CORE_POWER_CAP[id]));
  const total = open.reduce((a, [, w]) => a + w, 0);
  let r = rnd() * total;
  for (const [id, w] of open) { if ((r -= w) < 0) return id; }
  return open[open.length - 1]?.[0] || 'forcefield';
}

// ---------- techniques ----------
// rank: fixed letter (F-SSS, data/unique.mjs UNIQUE_RANKS): base moves D, general techniques C,
// deeds B, class A, secret S-SSS; the power's level makes each stronger, never changes its rank.
// level: [from, to] the levels it can be learned at (the website shows anything above your level
// as "???"); power: whose it is; how: what opens it; mod: what it changes on a move (+ adds, * times).
// cls: only that class; deed: { move, uses } used a move that many times; artifact: fused with an
// Artifact (secret). A secret row here has no name or way in: those are on the server.
export const CORE_TECHNIQUES = [
  // general: for everyone, early
  { id: 'ff_thick', rank: 'C', power: 'forcefield', name: 'Thick Field', level: [1, 30], move: 'cp2', mod: { secs: '+2' }, about: 'Field Wall stands 2 s longer.' },
  { id: 'ff_wide', rank: 'B', power: 'forcefield', name: 'Wide Field', level: [15, 60], move: 'cp2', mod: { width: '+3' }, deed: { move: 'cp2', uses: 50 }, about: 'Field Wall is 3 m wider.' },
  { id: 'ff_guard', rank: 'A', power: 'forcefield', name: 'Guardian Field', level: [40, 120], move: 'cp3', mod: { pct: '+10' }, cls: ['tank', 'healer'], about: 'Field Bubble takes 10% more.' },
  { id: 'gr_heavy', rank: 'C', power: 'gravity', name: 'Heavy Hand', level: [1, 30], move: 'cp1', mod: { radius: '+1' }, about: 'Crush covers 1 m more.' },
  { id: 'gr_deep', rank: 'B', power: 'gravity', name: 'Deep Well', level: [20, 80], move: 'cp2', mod: { radius: '+3' }, deed: { move: 'cp2', uses: 60 }, about: 'Gravity Well reaches 3 m further.' },
  { id: 'gr_slam', rank: 'A', power: 'gravity', name: 'Lift and Drop', level: [50, 150], move: 'cp3', mod: { mult: '+1.2' }, cls: ['tank', 'swordsman'], about: 'Lifted foes are hurt when they fall.' },
  { id: 'sp_far', rank: 'C', power: 'space', name: 'Long Step', level: [1, 30], move: 'cp3', mod: { dist: '+4' }, about: 'Space Step goes 4 m further.' },
  { id: 'sp_twin', rank: 'B', power: 'space', name: 'Twin Rift', level: [25, 90], move: 'cp1', mod: { radius: '+1.5' }, deed: { move: 'cp1', uses: 80 }, about: 'Rift Cut opens wider.' },
  { id: 'sp_strong', rank: 'A', power: 'space', name: 'Strong Magnet', level: [40, 140], move: 'cp2', mod: { reach: '+6' }, cls: ['assassin', 'swordsman', 'blacksmith'], about: 'Magnet Grip reaches 6 m further.' },
  { id: 'mt_more', rank: 'C', power: 'metal', name: 'Spike Field', level: [1, 30], move: 'cp1', mod: { reach: '+4' }, about: 'Iron Spikes run 4 m further.' },
  { id: 'mt_thick', rank: 'B', power: 'metal', name: 'Heavy Plate', level: [20, 80], move: 'cp3', mod: { pct: '+10' }, deed: { move: 'cp3', uses: 60 }, about: 'Iron Plating stops 10% more.' },
  { id: 'mt_forge', rank: 'A', power: 'metal', name: 'Forge-Hot Iron', level: [40, 140], move: 'cp1', mod: { mult: '*1.25' }, cls: ['blacksmith', 'builder'], about: 'Iron Spikes hit a quarter harder.' },
  { id: 'iv_more', rank: 'C', power: 'invisibility', name: 'Third Copy', level: [1, 40], move: 'cp2', mod: { count: '+1' }, about: 'Hologram Copies makes one more copy.' },
  { id: 'iv_long', rank: 'B', power: 'invisibility', name: 'Deep Cloak', level: [20, 80], move: 'cp3', mod: { secs: '+2' }, deed: { move: 'cp3', uses: 60 }, about: 'The cloak holds 2 s longer.' },
  { id: 'iv_kill', rank: 'A', power: 'invisibility', name: 'Unseen Blade', level: [40, 140], move: 'cp1', mod: { cloakedMult: '+0.5' }, cls: ['assassin'], about: 'Ambush Strike from the cloak hits even harder.' },
  { id: 'ov_jam', rank: 'A', power: 'override', name: 'Signal Jam', level: [10, 80], move: 'cp2', mod: { jam: '+2' }, about: 'Foes let go by your Core Override can\'t use skills or Element Arts for 2 s (more as the power grows).' },
  // Disguise: Invisibility's hidden skill. Its name may be seen, but not how it is opened.
  { id: 'iv_disguise', rank: 'S', power: 'invisibility', secret: true, level: [60, 200], move: 'cp4', teaser: 'Some say a master of light can wear another face.',
    grant: { id: 'cp4', rank: 'S', slot: 'hidden', name: 'Disguise', icon: '🎭', type: 'disguise', gp: 20, cd: 60, secs: 60, secsPer: 0.5,
      about: 'Look like a townsperson of another race. Your real name still shows when anyone targets, trades or speaks with you, and it ends the moment you attack.' } },
  // secret: an Artifact fused with your core (the server keeps what each one is)
  { id: 'ff_fusion', rank: 'SS', power: 'forcefield', secret: true, level: [300, null], teaser: 'A field that answers to something very old.' },
  { id: 'gr_fusion', rank: 'SS', power: 'gravity', secret: true, level: [300, null], teaser: 'Weight itself bows to one who holds the right relic.' },
  { id: 'sp_fusion', rank: 'SS', power: 'space', secret: true, level: [300, null], teaser: 'Somewhere a relic remembers every place at once.' },
  { id: 'mt_fusion', rank: 'SS', power: 'metal', secret: true, level: [300, null], teaser: 'Iron older than the kingdoms waits for a worthy core.' },
  { id: 'iv_fusion', rank: 'SS', power: 'invisibility', secret: true, level: [300, null], teaser: 'Light bends further for one who carries the right relic.' },
];
const TECH = new Map(CORE_TECHNIQUES.map((t) => [t.id, t]));
export const techniqueById = (id) => TECH.get(id) || null;
// The secret ones this player has opened, as the server told their game ({ id, name, move, mod }):
// only then does the game know what they are called and what they do
const KNOWN_SECRETS = new Map();
export function knowSecrets(list) {
  KNOWN_SECRETS.clear();
  for (const s of Array.isArray(list) ? list : []) if (TECH.get(s?.id)?.secret) KNOWN_SECRETS.set(s.id, s);
}

// ---------- a character's power ----------
// c.corePower = { id, xp, used: { cp1: n, ... }, tech: [ids learned] } (or null before the Awakening)
export const corePowerOf = (c) => (isCorePower(c?.corePower?.id) ? c.corePower : null);
export const corePowerLevel = (c) => powerLevel(corePowerOf(c)?.xp);
export const awakeningDue = (c) => !corePowerOf(c) && (c?.level || 1) >= AWAKEN_LEVEL && !c?.child;

// whether a technique is open to this character now (the server checks secret ones itself)
export function techniqueOpen(c, t, lv = corePowerLevel(c)) {
  const cp = corePowerOf(c);
  if (!cp || t.power !== cp.id || t.secret) return false;
  if (lv < t.level[0]) return false;
  if (t.cls && !t.cls.includes(c.cls)) return false;
  if (t.deed && (cp.used?.[t.deed.move] || 0) < t.deed.uses) return false;
  return true;
}
// the techniques this character has (learned ones stay even past their level range)
export function techniquesOf(c) {
  const cp = corePowerOf(c);
  if (!cp) return [];
  const learned = new Set(Array.isArray(cp.tech) ? cp.tech : []);
  return CORE_TECHNIQUES.filter((t) => t.power === cp.id && (learned.has(t.id) || techniqueOpen(c, t)))
    .map((t) => (t.secret ? { ...t, ...(KNOWN_SECRETS.get(t.id) || {}) } : t));
}
function applyMod(m, mod) {
  const out = { ...m };
  for (const [k, v] of Object.entries(mod || {})) {
    const n = Number(String(v).slice(1));
    if (!Number.isFinite(n)) continue;
    out[k] = String(v)[0] === '*' ? (Number(out[k]) || 0) * n : (Number(out[k]) || 0) + n;
  }
  return out;
}

// One move as the world uses it (the same shape as a skill, data/skills.mjs), at this character's
// power level, with their techniques. `key` is 'cp1'..'cp4'. Numbers are worked out for monsters;
// world/corepowers.js asks lockFor() for a player target.
export function powerMove(c, key) {
  const cp = corePowerOf(c);
  if (!cp) return null;
  const P = CORE_POWERS[cp.id], lv = powerLevel(cp.xp);
  const techs = techniquesOf(c);
  let m = P.moves.find((x) => x.id === key);
  if (!m) { const g = techs.find((t) => t.grant?.id === key); m = g?.grant; }
  if (!m) return null;
  for (const t of techs) if (t.move === key && t.mod) m = applyMod(m, t.mod);
  const r1 = (v) => Math.round(v * 100) / 100;
  const sk = {
    ...m, id: key, power: cp.id, powerName: P.name, el: null, color: P.color, level: lv, sp: m.gp, unique: true,
    mult: m.mult != null ? r1(m.mult + grow(m.multPer || 0, lv)) : undefined,
    secs: m.secs != null ? r1(m.secs + grow(m.secsPer || 0, lv)) : undefined,
    pin: m.pin != null ? r1(m.pin + grow(m.pinPer || 0, lv)) : undefined,
    slow: m.slow != null ? r1(m.slow + grow(m.slowPer || 0, lv)) : undefined,
    pct: m.pct != null ? Math.min(90, r1(m.pct + grow(m.pctPer || 0, lv))) : undefined,
    dist: m.dist != null ? r1(m.dist + grow(m.distPer || 0, lv)) : undefined,
  };
  sk.text = `${m.about} Power level ${lv}.`;
  return sk;
}
// a lock (pin, lift, chains) on a player: grows slower (PVP_GROWTH)
export function lockFor(sk, base, per, vsPlayer, boss = false) {
  return Math.round(lockSecs(base, per, sk.level, { vsPlayer, boss }) * 100) / 100;
}
export const powerMoves = (c) => {
  const keys = [...POWER_KEYS];
  if (techniquesOf(c).some((t) => t.grant?.id === 'cp4')) keys.push('cp4');
  return keys.map((k) => powerMove(c, k)).filter(Boolean);
};

// the points one use earns (foes: how many it reached)
export const usePoints = (foes = 0) => XP_PER_USE + Math.min(XP_FOES_MAX, Math.max(0, foes | 0)) * XP_PER_FOE;

// The server's copy, from what the game sends: the power itself is never changed here (only the
// Awakening sets it, server/characters.js choosePower); points and use counts only go up, and by
// no more than play allows since the last save (`secs` since then)
export function cleanCorePower(sent, had, secs = 60) {
  if (!had || !isCorePower(had.id)) return null;
  const most = Math.max(10, Math.ceil(secs) * (XP_PER_USE + XP_FOES_MAX)); // (at most one use a second)
  const xp = Math.max(had.xp || 0, Math.min((had.xp || 0) + most, Math.floor(Number(sent?.xp) || 0)));
  const used = {};
  for (const k of [...POWER_KEYS, 'cp4']) {
    const before = had.used?.[k] || 0, want = Math.floor(Number(sent?.used?.[k]) || 0);
    used[k] = Math.max(before, Math.min(before + Math.ceil(secs) + 5, want));
  }
  const tech = [...new Set([...(had.tech || []), ...(Array.isArray(sent?.tech) ? sent.tech : [])])]
    .filter((id) => { const t = TECH.get(id); return t && t.power === had.id && (!t.secret || (had.tech || []).includes(id)); })
    .slice(0, 64);
  return { id: had.id, xp, used, tech, at: had.at || 0 };
}

// No walls or lifts this close to a safe zone (a town, a gate, a spawn): `safeAt(x, z)` is
// world-layout.mjs safeZoneAt
export function blocksSafe(x, z, safeAt, r = NO_FIELD_NEAR_SAFE) {
  if (safeAt(x, z)) return true;
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; if (safeAt(x + Math.sin(a) * r, z + Math.cos(a) * r)) return true; }
  return false;
}
