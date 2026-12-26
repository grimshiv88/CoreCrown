// Gear and gadgets players buy (with in-game coins) or make: machines that help in a fight against
// monsters and players alike. They are things you own, not powers: anyone may buy them, and a
// power (see the main powers) is never bought. Asked for by Mohammed, 2026-12-26.
//
//   - Hover Jets: a pack of small jets on your back. Hold Jump to rise, let go to sink slowly; when the
//     charge runs out they ease you down to the ground (no fall damage). Higher marks fly higher
//     and longer. Ground monsters can't reach you up there, as with a flying mount.
//   - Fighting Drone: a small armed drone that flies at your shoulder and shoots your foe: the one you
//     are locked on to, else a monster that is fighting you, else a player who hit you in the last
//     few seconds (out where players may fight). It never starts a fight on its own.
//   - Scanner: one pulse shows every foe round you, through walls and hills, with its level, its
//     health, the way to it, and whether it is far too strong for you. The Mk II also finds the hidden.
//   - Repair Kit: patches your frame back up over a few seconds. A hit stops it.
//   - Recall Beacon: after a few seconds standing still, carries you home (your own house, else your
//     family's house, else the nearest Beacon). Not out of caves, Gates or the Tower, and not in
//     the middle of a fight with a player.
//   - Core Reboot: very dear. Wakes a friend or a party member who was knocked down, so they skip the
//     wait in the Repair Bay. Used up when it works. Only the game's server can do it (it checks the
//     friendship and the wait, and takes the Reboot from your bag).
//
// Each gadget that is kept (not used up) rests after use (`cd`, seconds). The rests are kept with the
// character (c.gadgetCd: { [item id]: epoch ms when ready }), so leaving does not reset them.
// (no imports: items.mjs builds the items from this list)

export const GADGET_IDS = ['hover_jets_1', 'hover_jets_2', 'hover_jets_3', 'drone_1', 'drone_2', 'drone_3', 'scanner_1', 'scanner_2', 'repair_kit', 'repair_kit_big', 'recall_beacon', 'core_reboot'];

// what each gadget does. `level`: the level it unlocks at in the Shop; price in Copper (100 = 1 Silver, 10000 = 1 Gold)
export const GADGETS = {
  hover_jets_1: { kind: 'jets', mark: 1, secs: 12, height: 8, cd: 60, level: 10, price: 1500, name: 'Hover Jets Mk I', icon: '🚀' },
  hover_jets_2: { kind: 'jets', mark: 2, secs: 20, height: 16, cd: 50, level: 60, price: 12000, name: 'Hover Jets Mk II', icon: '🚀' },
  hover_jets_3: { kind: 'jets', mark: 3, secs: 30, height: 30, cd: 40, level: 150, price: 60000, name: 'Hover Jets Mk III', icon: '🚀' },
  drone_1: { kind: 'drone', mark: 1, secs: 30, every: 1.2, mult: 0.35, range: 18, cd: 120, level: 15, price: 3000, name: 'Fighting Drone Mk I', icon: '🛸' },
  drone_2: { kind: 'drone', mark: 2, secs: 45, every: 1.0, mult: 0.5, range: 22, cd: 100, level: 70, price: 20000, name: 'Fighting Drone Mk II', icon: '🛸' },
  drone_3: { kind: 'drone', mark: 3, secs: 60, every: 0.8, mult: 0.7, range: 26, cd: 90, level: 180, price: 90000, name: 'Fighting Drone Mk III', icon: '🛸' },
  scanner_1: { kind: 'scan', mark: 1, radius: 60, secs: 20, cd: 30, level: 5, price: 800, name: 'Scanner Mk I', icon: '📡' },
  scanner_2: { kind: 'scan', mark: 2, radius: 120, secs: 30, cd: 25, level: 80, price: 15000, hidden: true, name: 'Scanner Mk II', icon: '📡' },
  repair_kit: { kind: 'repair', share: 0.35, secs: 6, used: true, level: 1, price: 120, name: 'Repair Kit', icon: '🛠️' },
  repair_kit_big: { kind: 'repair', share: 0.7, secs: 8, used: true, level: 40, price: 900, name: 'Field Repair Kit', icon: '🛠️' },
  recall_beacon: { kind: 'recall', secs: 8, cd: 30 * 60, level: 10, price: 5000, name: 'Recall Beacon', icon: '📍' },
  core_reboot: { kind: 'reboot', used: true, level: 50, price: 250000, name: 'Core Reboot', icon: '⚡' },
};

// the words in the Shop and the bag
const TEXT = {
  jets: (g) => `A pack of small jets worn on the back. Use it, then hold {key:jump} to rise and let go to sink slowly. It flies up to ${g.height} m above the ground for ${g.secs} s, then eases you down. Ground monsters can't reach you up there. Rests ${g.cd} s after.`,
  drone: (g) => `A small armed drone with a Core Crystal at its heart. It flies at your shoulder for ${g.secs} s and shoots your foe up to ${g.range} m away: the one you lock on to, else a monster fighting you, else a player who hit you. It never starts a fight. Rests ${g.cd} s after.`,
  scan: (g) => `One pulse shows every foe within ${g.radius} m, through walls and hills, for ${g.secs} s: level, health, the way to it, and whether it is far too strong for you.${g.hidden ? ' It also finds the hidden and the cloaked.' : ''} Rests ${g.cd} s after.`,
  repair: (g) => `Patches your frame back up: ${Math.round(g.share * 100)}% of your HP over ${g.secs} s. A hit stops the repair. Used up.`,
  recall: (g) => `Stand still for ${g.secs} s and it carries you home: your own house, else your family's house, else the nearest Beacon. It can't reach out of caves, Gates or the Tower, or out of a fight with a player. Rests ${g.cd / 60} minutes after.`,
  reboot: () => 'A rare machine that restarts a knocked-down friend\'s Core Crystal at once, so they skip the wait in the Repair Bay. Works on a friend or a member of your party, wherever they are. Used up.',
};

// the items for data/items.mjs (kind 'gadget')
export const GADGET_ITEMS = Object.fromEntries(GADGET_IDS.map((id) => {
  const g = GADGETS[id];
  return [id, { name: g.name, icon: g.icon, kind: 'gadget', gadget: id, price: g.price, text: TEXT[g.kind](g) }];
}));
// [id, level] for the Shop
export const GADGET_SHOP = GADGET_IDS.map((id) => [id, GADGETS[id].level]);

// ---------- rests ----------
export const readyIn = (c, id, now = Date.now()) => Math.max(0, (Number(c?.gadgetCd?.[id]) || 0) - now);
export function startRest(c, id, now = Date.now()) {
  const g = GADGETS[id];
  if (!g?.cd) return;
  c.gadgetCd = { ...cleanRests(c.gadgetCd, now), [id]: now + g.cd * 1000 };
}
// what the server keeps: only real gadgets, only rests still running, never more than the gadget's own rest
export function cleanRests(v, now = Date.now()) {
  const out = {};
  if (!v || typeof v !== 'object') return out;
  for (const id of GADGET_IDS) {
    const t = Number(v[id]), g = GADGETS[id];
    if (g.cd && Number.isFinite(t) && t > now) out[id] = Math.min(t, now + g.cd * 1000);
  }
  return out;
}

// ---------- the drone's shots and the repair ----------
// the drone's pick of a target among `foes` ({ id, locked, fighting, hitMeAt, dist }): the one you are
// locked on to, else the nearest monster fighting you, else the nearest player who hit you within
// DRONE_GRUDGE_MS. Never anyone else.
export const DRONE_GRUDGE_MS = 8000;
export function dronePick(foes, range, now = Date.now()) {
  const near = foes.filter((f) => f.dist <= range);
  const locked = near.find((f) => f.locked);
  if (locked) return locked;
  const by = (a, b) => a.dist - b.dist;
  return near.filter((f) => f.monster && f.fighting).sort(by)[0] || near.filter((f) => f.player && now - (f.hitMeAt || 0) < DRONE_GRUDGE_MS).sort(by)[0] || null;
}
// one shot's damage on a monster (before the level gap): the drone shoots with your ATK
export const droneDamage = (atk, mult, def = 0, rnd = Math.random) => Math.max(1, Math.round(atk * mult * (0.9 + rnd() * 0.2) - def * 0.5));
// HP a Repair Kit gives back each second
export const repairPerSec = (id, maxHp) => (GADGETS[id]?.kind === 'repair' ? (maxHp * GADGETS[id].share) / GADGETS[id].secs : 0);

// ---------- the Scanner ----------
// a compass word for the way from (x, z) to (tx, tz): north is -z (the world map's top)
export function compassWord(x, z, tx, tz) {
  const a = Math.atan2(tx - x, -(tz - z)); // 0 = north, clockwise
  return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(((a + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8];
}

// ---------- the Recall Beacon ----------
// why you can't recall now, or null. `w`: { depth, duel, hall, dead, pvpAt, riding }
export const PVP_BUSY_MS = 8000;
export function recallBlock(w, now = Date.now()) {
  if (w.dead || w.hall) return 'You are down. Wait out the Repair Bay first.';
  if (w.depth) return 'The Recall Beacon can\'t reach you down here. Climb out of the cave, Gate or Tower first.';
  if (w.duel) return 'Not in the middle of a Colosseum fight.';
  if (now - (w.pvpAt || 0) < PVP_BUSY_MS) return 'You are in a fight with a player. Get clear of it first.';
  return null;
}

// ---------- the Core Reboot ----------
// may `me` wake `them` now? (`rel`: 'friend', or in the same party; `downUntil`: their wait)
export function rebootBlock({ hasReboot, friend, party, downUntil, self }, now = Date.now()) {
  if (self) return 'A Core Reboot is for someone else. It can\'t restart your own Core.';
  if (!hasReboot) return 'You have no Core Reboot in your bag.';
  if (!friend && !party) return 'A Core Reboot only works on a friend or a member of your party.';
  if (!(Number(downUntil) > now)) return 'They are not knocked down just now.';
  return null;
}
