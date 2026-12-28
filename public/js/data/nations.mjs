// The government of a nation, shared by the game (and its preview) and the server so both follow
// the same rules. A nation is founded in data/groups.mjs (100 joined-up plots, an Emperor); this
// file is what the Emperor does with it afterwards.
//
//   - The Emperor builds a Castle on the nation's land (Builder View) and pays to open the Head
//     Office in it. Government business is done there, in person.
//   - The Emperor appoints ministers from the citizens: a Prime Minister, a Minister of Finance
//     and a Minister of the Interior.
//   - The Minister of Finance names the nation's currency and sets what a note is worth, sets the
//     fees and taxes, and makes trade deals with other nations.
//   - Every fee goes into the National Vault. What is paid out of it is written in a ledger that
//     every citizen can read.
//   - Players get a nation's passport at its castle. Nobody holds more than two.
//   - Foreign affairs (alliances, war and peace) are for the Emperor, the Prime Minister, the
//     Minister of Foreign Affairs, and the nation's Nobles (citizens of the Noble class who have
//     held its passport for NOBLE_WAIT_MS). See "Alliances and war" below.
//   - The nation's army: soldiers recruited from its own people, paid a wage every day from the
//     vault and given arms and armour bought from it. See "The army" below.
//   - A new nation has no flag and no passport of its own: its Emperor designs both (colours,
//     pattern, emblem, passport cover, a motto) before it gives a single passport. Founding a
//     nation means giving up every other passport you held (see groups.mjs foundNation).
//   - A nation with a government may close its land to foreigners: they then need its visa to
//     walk onto it. The Emperor or the Minister of the Interior sets the rules (visas needed, the
//     fee for each day, approving every one or letting them through at once), decides on each
//     request, takes visas back, and may ban a whole race, the holders of another nation's
//     passport, or one player. A ban keeps them out even with a visa.
//
// Everything lives on the nation records inside the groups state ({ nations, deals, pacts, wars,
// truces, next }), and
// each act changes that state in place. Money is counted in Copper.
import { cleanText } from './social.mjs';
import { moneyWords, SILVER, GOLD } from './money.mjs';
import { CELL, BUILDINGS, placeBuilding, pieceKey, buildingSize } from './building.mjs';
import { RACES } from './game-data.mjs';
import { ITEMS } from './items.mjs';
import { VISAS, PURPOSES } from './visas.mjs';

export const MAX_PASSPORTS = 2;
export const OFFICE_FEE = 5 * GOLD;        // opening the Head Office in a castle
export const PASSPORT_FEE = 5 * SILVER;    // what a new nation charges until its minister changes it
export const PASSPORT_FEE_MAX = 10 * GOLD;
// Taxes follow the sharia's rates on trade: citizens pay at most the zakat rate on trade goods
// (2.5%), foreign merchants at most the customs ('ushr) a state may take from them (10%).
export const MARKET_MAX = 2.5;             // % of the coins in a trade on the nation's land (citizens)
export const TARIFF_MAX = 10;              // % for foreigners (and the most a trade deal's rate may be)
export const SPREAD_MAX = 5;               // % the Treasury keeps when it sells or buys back notes
export const NOTE_MIN = 1, NOTE_MAX = 10000; // what one note may be worth, in Copper
export const NOTE_STEP = 0.1;              // the value moves at most this share in a day
export const MINISTER_PAY_SHARE = 0.25;    // a minister pays out at most this share of the free vault at a time
export const CHANGE_FEE = 100 * GOLD;     // changing the flag (here) or the nation's name (groups.mjs) once set: a great deal
export const CAPITAL_FEE = CHANGE_FEE;     // moving the capital (the Head Office) to another castle: as much again
export const VISA_DAY_FEE_MAX = GOLD;      // what a nation may charge for each day of its visa
export const VISA_ASKS_MAX = 50, BANS_MAX = 100;
export const SEAT_REACH = 45;              // metres from the middle of the castle
const DAY = 24 * 3600 * 1000;
const LOG_KEEP = 30;

export const POSTS = {
  pm: { name: 'Prime Minister', text: 'Stands in for the Emperor: may do the work of every minister, and appoint the other ministers.' },
  finance: { name: 'Minister of Finance', text: 'The currency and its value, fees and taxes, trade deals, and payments from the vault.' },
  interior: { name: 'Minister of the Interior', text: 'Passports: who gets one, who loses one, and whether the borders are open.' },
  foreign: { name: 'Minister of Foreign Affairs', text: 'Alliances with other nations, declaring war, and making peace.' },
  marshal: { name: 'Marshal', text: 'The army: recruits soldiers from the nation\'s people, buys their arms and armour, and can name one of them General.' },
};

// ---------- the flag and the passport ----------
// No religious symbols: emblems are beasts, tools, buildings and the land.
export const FLAG_COLOURS = {
  crimson: '#a3222a', scarlet: '#d8342c', orange: '#de7a26', gold: '#e0b030', white: '#f3efe4', silver: '#a9aeb5',
  black: '#1c1c1f', brown: '#6b4a2b', forest: '#2e6b3a', emerald: '#2fa36b', sky: '#5a9bd4', navy: '#1f3263', purple: '#5b3a85',
};
export const FLAG_PATTERNS = {
  plain: 'Plain', halves: 'Two bands', bands: 'Three bands', pales: 'Three stripes, upright', diagonal: 'Split corner to corner',
  border: 'Bordered', chevron: 'Chevron at the pole', saltire: 'Diagonal cross',
};
export const EMBLEMS = {
  none: { name: 'None', icon: '' }, lion: { name: 'Galemane', icon: '🐾' }, eagle: { name: 'Emberwing flame', icon: '🔥' }, dragon: { name: 'Dragon', icon: '🪽' },
  wolf: { name: 'Star', icon: '⭐' }, horse: { name: 'Crystal', icon: '💎' }, tree: { name: 'Tree', icon: '🌳' }, castle: { name: 'Castle', icon: '🏰' },
  swords: { name: 'Crossed swords', icon: '⚔️' }, crown: { name: 'Crown', icon: '👑' }, mountain: { name: 'Mountain', icon: '⛰️' },
  wave: { name: 'Wave', icon: '🌊' }, sun: { name: 'Sun', icon: '☀️' }, key: { name: 'Key', icon: '🗝️' }, anvil: { name: 'Hammer and pick', icon: '⚒️' },
  wheat: { name: 'Wheat', icon: '🌾' }, shield: { name: 'Shield', icon: '🛡️' },
};
// the parts of a flag/passport design in a request, checked: { flag, cover, motto } or { error }
export function checkDesign(body) {
  const cols = [body?.c1, body?.c2, body?.c3].map(String);
  if (!FLAG_PATTERNS[body?.pattern]) return { error: 'Choose a pattern for the flag.' };
  if (!cols.every((c) => FLAG_COLOURS[c])) return { error: 'Choose the flag\'s colours.' };
  if (cols[0] === cols[1]) return { error: 'The flag needs two different colours at least.' };
  if (!EMBLEMS[body?.emblem]) return { error: 'Choose an emblem (or none).' };
  if (!FLAG_COLOURS[body?.cover]) return { error: 'Choose a colour for the passport cover.' };
  const motto = String(body?.motto || '').trim().replace(/\s+/g, ' ');
  if (motto.length > 40) return { error: 'A motto is at most 40 letters.' };
  if (motto && cleanText(motto) !== motto) return { error: 'Choose a cleaner motto.' };
  return { flag: { pattern: body.pattern, colours: cols, emblem: body.emblem }, cover: body.cover, motto };
}
const sameFlag = (a, b) => !!a && !!b && a.pattern === b.pattern && a.emblem === b.emblem && a.colours.join() === b.colours.join();
// does the nation have its own flag and passport yet?
export const designed = (n) => !!(n.flag && n.cover);

const low = (s) => String(s || '').trim().toLowerCase();
const same = (a, b) => low(a) === low(b);
const whole = (v) => (Number.isInteger(Number(v)) ? Number(v) : NaN);
const half = (v) => (Number.isInteger(Number(v) * 2) ? Number(v) : NaN); // whole or a half (2.5%)

// A nation's government, with everything a nation founded before this had not yet got
export function gov(n) {
  n.posts ||= {};
  n.citizens ||= [];
  n.asks ||= [];
  n.passed ||= [];
  n.fees ||= { passport: PASSPORT_FEE, market: 0, tariff: 0, spread: 2 };
  // (fees set before the sharia caps came in are brought down to them)
  n.fees.market = Math.min(n.fees.market, MARKET_MAX);
  n.fees.tariff = Math.min(n.fees.tariff, TARIFF_MAX);
  n.vault ||= 0;
  n.held ||= {};
  n.due ||= {};
  n.log ||= [];
  n.since ||= {};
  n.army ||= { soldiers: [], paidTo: 0, general: null, muster: 0, kit: null };
  n.entry ||= { need: false, fee: 0, auto: false };
  n.bans ||= { races: [], nations: [], players: [] };
  n.visas ||= {};
  n.visaAsks ||= [];
  return n;
}
export const nationById = (s, id) => { const n = (s.nations || []).find((x) => x.id === Number(id)); return n ? gov(n) : null; };
export const isCitizen = (n, name) => same(n.emperor, name) || (n.citizens || []).some((c) => same(c, name));
// the nations whose passport a player holds (an Emperor holds their own nation's)
export const passportsOf = (s, name) => (s.nations || []).filter((n) => isCitizen(n, name));
export const roleOf = (n, name) => (same(n.emperor, name) ? 'emperor' : Object.keys(POSTS).find((p) => same(n.posts?.[p], name)) || (isCitizen(n, name) ? 'citizen' : null));
export const roleName = (role) => (role === 'emperor' ? 'Emperor' : POSTS[role]?.name || (role === 'citizen' ? 'Citizen' : ''));
// may this player do the work of that post?
const may = (n, name, post) => { const r = roleOf(n, name); return r === 'emperor' || r === 'pm' || r === post; };
// may this player speak for the nation abroad? (a citizen from before the date was kept counts as long-standing)
export const envoy = (n, name, noble, now = Date.now()) => may(n, name, 'foreign') || (!!noble && roleOf(n, name) === 'citizen' && now - (n.since?.[low(name)] || 0) >= NOBLE_WAIT_MS);

// ---------- the castle ----------
// The Head Office opens in a Castle or a Great castle (the ruler's ready-made buildings) standing
// whole on the Emperor's land. `keys` is the set of pieceKey()s of everything the Emperor has built.
// A seat is { x, z, r, t, s } (t: which castle, s: its size; seats saved before Great castles have
// neither: a 'castle' of its usual size then).
const SEATS = ['castle', 'great_castle'];
const CASTLES = Object.fromEntries(SEATS.map((t) => [t, BUILDINGS[t].sizes.map((_, s) => [0, 1, 2, 3].map((r) => placeBuilding(t, 0, 0, r, s)))]));
const seatSize = (t, s) => (Number.isInteger(s) && CASTLES[t]?.[s] ? s : BUILDINGS[t]?.def ?? 0);
const stands = (keys, x, z, r, t = 'castle', s) => !!CASTLES[t] && CASTLES[t][seatSize(t, s)][r].every((p) => keys.has(pieceKey({ ...p, x: p.x + x, z: p.z + z })));
export const seatStands = (keys, seat) => !!seat && stands(keys, seat.x, seat.z, seat.r, seat.t, seat.s);
// the castle a player standing at `at` ({ x, z } in metres) is inside, as { x, z, r, t, s }, or null
export function castleAround(keys, at) {
  if (!Number.isFinite(at?.x) || !Number.isFinite(at?.z)) return null;
  const cx = Math.floor(at.x / CELL), cz = Math.floor(at.z / CELL);
  for (const t of SEATS) {
    for (let s = CASTLES[t].length - 1; s >= 0; s--) {
      const n = buildingSize(t, 0, s)[0] - 1;
      for (let x = cx - n; x <= cx; x++) for (let z = cz - n; z <= cz; z++) {
        if (!keys.has(pieceKey({ t: 'foundation', x, z, l: 0 }))) continue;
        for (let r = 0; r < 4; r++) if (stands(keys, x, z, r, t, s)) return { x, z, r, t, s };
      }
    }
  }
  return null;
}
export const seatCentre = (seat) => { const t = seat.t || 'castle', h = buildingSize(t, 0, seatSize(t, seat.s))[0] / 2; return { x: (seat.x + h) * CELL, z: (seat.z + h) * CELL }; };
// a player whose place isn't known (never saved) is given the benefit of the doubt, as at the Bank
const atSeat = (at, seat) => { const c = seatCentre(seat); return !Number.isFinite(at?.x) || Math.hypot(at.x - c.x, at.z - c.z) < SEAT_REACH; };

// ---------- money ----------
// The vault must always hold what the notes in people's hands are worth, so the Treasury can buy
// every one of them back. Only what is above that is free to spend.
const notesOut = (n) => Object.values(n.held || {}).reduce((a, b) => a + b, 0);
export const reserveOf = (n) => (n.cur ? n.cur.value * notesOut(n) : 0);
export const freeVault = (n) => Math.max(0, (n.vault || 0) - reserveOf(n));
const feeOn = (amount, pct) => Math.ceil(amount * pct / 100);
// how far the value may be moved today: within NOTE_STEP of what it was when the day began
export function valueRange(cur, now = Date.now()) {
  const base = now - (cur.day || 0) < DAY ? cur.base : cur.value;
  const step = Math.max(1, Math.round(base * NOTE_STEP));
  return { min: Math.max(NOTE_MIN, base - step), max: Math.min(NOTE_MAX, base + step) };
}

function checkName(raw, what) {
  const name = String(raw || '').trim().replace(/\s+/g, ' ');
  if (name.length < 3 || name.length > 20) return { error: `A ${what} name is 3 to 20 letters long.` };
  if (!/^[A-Za-z ']+$/.test(name)) return { error: 'Use only letters and spaces in the name.' };
  if (cleanText(name) !== name) return { error: 'Choose a cleaner name.' };
  return { name };
}
function note(n, who, text, now) {
  n.log.push({ at: now, who, text });
  if (n.log.length > LOG_KEEP) n.log.splice(0, n.log.length - LOG_KEEP);
}

// ---------- entering a nation's land ----------
// Why `name` (of race `race`) is kept off the nation's land: 'race', 'nation', 'player', or null
export function banOf(s, n, name, race) {
  gov(n);
  if (isCitizen(n, name)) return null;
  if (n.bans.players.some((p) => same(p, name))) return 'player';
  if (race && n.bans.races.includes(race)) return 'race';
  if (passportsOf(s, name).some((o) => n.bans.nations.includes(o.id))) return 'nation';
  return null;
}
export const visaOf = (n, name, now = Date.now()) => { const v = gov(n).visas[low(name)]; return v && v.until > now ? v : null; };
// May `name` walk onto the nation's land? 'citizen', 'free', 'visa' (they hold one), or, when
// not, 'banned' or 'need' (a visa)
export function entryOf(s, n, name, race, now = Date.now()) {
  gov(n);
  if (isCitizen(n, name)) return 'citizen';
  if (!n.seat) return 'free'; // (no government, no border guards)
  if (banOf(s, n, name, race)) return 'banned';
  if (!n.entry.need) return 'free';
  return visaOf(n, name, now) ? 'visa' : 'need';
}
function stampNationVisa(n, ask, now) {
  const old = visaOf(n, ask.name, now);
  n.visas[low(ask.name)] = { name: ask.name, kind: ask.kind, purpose: ask.purpose, until: Math.max(old?.until || 0, now) + VISAS[ask.kind].days * DAY };
  // visas long run out are forgotten
  for (const [k, v] of Object.entries(n.visas)) if (v.until < now - DAY) delete n.visas[k];
}

// ---------- trade deals ----------
// Two nations with a deal: each other's citizens pay the deal's rate instead of the tariff on
// trades, and swap one nation's notes for the other's with no charge.
// (a war between the two suspends their deal until peace)
export const dealBetween = (s, a, b, now = Date.now()) => (atWar(s, a, b, now) ? null : (s.deals || []).find((d) => d.state === 'on' && pair(d, a, b)) || null);

// What share (in %) of the coins a player receives in a trade on `n`'s land goes to its vault
export function dutyRate(s, n, name) {
  gov(n);
  if (!n.seat) return 0;
  if (isCitizen(n, name)) return n.fees.market;
  let rate = n.fees.tariff;
  for (const other of passportsOf(s, name)) {
    if (allied(s, n.id, other.id)) rate = Math.min(rate, n.fees.market); // an ally's citizens pay as citizens do
    const d = dealBetween(s, n.id, other.id); if (d) rate = Math.min(rate, d.rate);
  }
  return Math.min(rate, TARIFF_MAX);
}
// The nation whose land a trade stands on takes its cut of the coins each side receives.
// `coins`: { name: coins they are about to receive }. Returns { name in small letters: cut } and
// fills the vault.
export function takeDuty(s, n, coins, now = Date.now()) {
  const cuts = {};
  let total = 0;
  for (const [name, got] of Object.entries(coins)) {
    const cut = Math.floor(got * dutyRate(s, n, name) / 100);
    if (cut > 0) { cuts[low(name)] = cut; total += cut; }
  }
  if (total) { n.vault += total; note(n, 'Market', `Tax on a trade: ${moneyWords(total)}`, now); }
  return cuts;
}

// what a player in a trade on nation `soil`'s land is told before they confirm
export function dutyView(s, soil, me) {
  const n = soil ? nationById(s, soil) : null;
  return n?.seat ? { nation: n.name, rate: dutyRate(s, n, me) } : null;
}
// the nation (with a government) that the plot's owner rules, if any
export const nationOfEmperor = (s, name) => { const n = (s.nations || []).find((x) => same(x.emperor, name)); return n?.seat ? n : null; };

// ---------- the army ----------
// The Emperor, the Prime Minister or the Marshal recruits soldiers (NPCs) from the nation's own
// people at the Head Office. Every soldier is paid a wage each day from the free vault; on a day
// the vault can't pay them all, the newest recruits go home until it can. A soldier fights only
// with a weapon, and the arms and armour they are given are bought from the vault at shop prices
// (the better the arms, the stronger the soldier: soldierLevel). Armed soldiers stand guard round
// the nation's castle, and in a war they turn on any player of the enemy's side who comes near.
// One soldier may be named General (a higher wage): a General musters the army by themself,
// recruiting up to the number the Marshal sets and arming each recruit with the standard kit,
// whenever the vault has the coins (and three days of wages to spare).
export const MAX_SOLDIERS = 30;
export const WAGE = { soldier: 2 * SILVER, general: 10 * SILVER }; // Copper a day
const GENERAL_SPARE_DAYS = 3;
// what a soldier may be given: any weapon but a staff, and armour for the body that any race wears
export const ARMS = Object.keys(ITEMS).filter((id) => ITEMS[id].kind === 'weapon' && ITEMS[id].price && ITEMS[id].type !== 'staff' && !ITEMS[id].magic).sort((a, b) => ITEMS[a].price - ITEMS[b].price);
export const ARMOUR = Object.keys(ITEMS).filter((id) => ITEMS[id].kind === 'armour' && ITEMS[id].slot === 'body' && ITEMS[id].price && !ITEMS[id].race && ITEMS[id].def >= 3).sort((a, b) => ITEMS[a].price - ITEMS[b].price);
export const soldierLevel = (sd) => (!sd.weapon ? 0 : Math.min(400, 10 + 3 * (ITEMS[sd.weapon]?.power || 0) + 2 * (ITEMS[sd.armour]?.def || 0)));
const wageOf = (a, sd) => (a.general === sd.id ? WAGE.general : WAGE.soldier);
const wages = (a) => a.soldiers.reduce((t, sd) => t + wageOf(a, sd), 0);
const kitCost = (kit) => (kit ? (ITEMS[kit.weapon]?.price || 0) + (ITEMS[kit.armour]?.price || 0) : 0);
const FOLK = Object.keys(RACES).filter((r) => RACES[r].side === 'player');
const SYL = ['Ar', 'Bel', 'Cor', 'Dan', 'Ed', 'Fen', 'Gar', 'Hal', 'Ior', 'Kel', 'Lor', 'Mar', 'Nor', 'Os', 'Per', 'Ran', 'Sel', 'Tor', 'Ul', 'Var', 'Wen', 'Yor'];
const END = ['an', 'ek', 'in', 'or', 'ric', 'wyn', 'mar', 'dor', 'ith', 'uld', 'en', 'as'];
function recruit(s, n, now) {
  const k = s.next++;
  const sd = { id: k, name: `${SYL[(k * 7) % SYL.length]}${END[(k * 5 + n.id) % END.length]}`, race: FOLK[(k * 3 + n.id) % FOLK.length], weapon: null, armour: null, since: now };
  n.army.soldiers.push(sd);
  if (!n.army.paidTo) n.army.paidTo = now;
  return sd;
}
function arm(n, sd, kit) {
  const cost = kitCost(kit);
  n.vault -= cost;
  sd.weapon = kit.weapon; sd.armour = kit.armour || null;
  return cost;
}
// Wages for every day gone by, then the General's mustering
function keepArmy(s, n, now) {
  const a = n.army;
  if (!a?.soldiers.length) { if (a) a.paidTo = 0; return; }
  for (let i = 0; i < 60 && now - a.paidTo >= DAY; i++) {
    let gone = 0;
    while (a.soldiers.length && wages(a) > freeVault(n)) { const sd = a.soldiers.pop(); if (a.general === sd.id) a.general = null; gone++; }
    if (gone) note(n, 'Army', `${gone} soldier${gone === 1 ? '' : 's'} went home unpaid`, now);
    if (!a.soldiers.length) { a.paidTo = 0; return; }
    n.vault -= wages(a);
    a.paidTo += DAY;
  }
  const general = a.soldiers.find((sd) => sd.id === a.general);
  if (!general || !a.kit) return;
  let made = 0;
  while (a.soldiers.length < Math.min(a.muster, MAX_SOLDIERS) && freeVault(n) >= kitCost(a.kit) + (wages(a) + WAGE.soldier) * GENERAL_SPARE_DAYS) { arm(n, recruit(s, n, now), a.kit); made++; }
  for (const sd of a.soldiers) if (!sd.weapon && freeVault(n) >= kitCost(a.kit) + wages(a) * GENERAL_SPARE_DAYS) { arm(n, sd, a.kit); made++; }
  if (made) note(n, `General ${general.name}`, `Mustered and armed ${made} soldier${made === 1 ? '' : 's'}`, now);
}

// ---------- alliances and war ----------
// Alliance: two nations sign it at their castles. Their citizens pay each other's market tax as
// citizens do (not the tariff), they can't go to war with each other while it holds, and when
// someone declares war on one of them the other joins the defence by itself (unless it is allied
// to the attacker as well). Ending an alliance is at once, but neither may declare war on the
// other for BREAK_MS after.
// War: declared at the castle, paid for from the vault (WAR_COST), and it begins WAR_NOTICE_MS
// later so both sides can make ready. While it lasts, trade deals between the two are suspended,
// neither side's citizens can take the other's passport, and every player of one side slain by a
// player of the other on the land of a nation in the war (out in the wild: the safe ground of
// cities, towns and villages stays safe) scores a point for the slayer's side. Either nation may
// offer peace, with or without coins paid from one vault to the other; when the other signs, the
// war ends and a truce of TRUCE_MS follows. A war that is never ended stops by itself after
// WAR_MAX_MS.
export const MAX_ALLIES = 5;
export const MAX_WARS = 3;                           // wars one nation may have declared at once
export const WAR_COST = 5 * GOLD;                    // from the declaring nation's free vault
export const WAR_NOTICE_MS = 60 * 60 * 1000;         // an hour from declaring to fighting
export const WAR_MAX_MS = 7 * DAY;
export const TRUCE_MS = 3 * DAY;                     // after peace: no new war between the two
export const BREAK_MS = DAY;                         // after an alliance ends: no war between the two
export const NOBLE_WAIT_MS = 3 * DAY;                // a Noble speaks for the nation after this long a citizen

const pair = (x, a, b) => (x.a === a && x.b === b) || (x.a === b && x.b === a);
const liveWar = (w, now) => now - w.at < WAR_MAX_MS + WAR_NOTICE_MS;
export const allied = (s, a, b) => a !== b && (s.pacts || []).some((p) => p.state === 'on' && pair(p, a, b));
export const alliesOf = (s, id) => (s.pacts || []).filter((p) => p.state === 'on' && (p.a === id || p.b === id)).map((p) => (p.a === id ? p.b : p.a));
export const warBetween = (s, a, b, now = Date.now()) => (s.wars || []).find((w) => pair(w, a, b) && liveWar(w, now)) || null;
// is there fighting (past the notice) between these two nations, directly or as a defending ally?
export function atWar(s, a, b, now = Date.now()) {
  return (s.wars || []).some((w) => {
    if (now < w.from || !liveWar(w, now)) return false;
    const [x, y] = sides(s, w);
    return (x.includes(a) && y.includes(b)) || (x.includes(b) && y.includes(a));
  });
}
const truceUntil = (s, a, b, now) => Math.max(0, ...(s.truces || []).filter((t) => pair(t, a, b) && t.until > now).map((t) => t.until));
// The nations on each side of a war: [attackers, defenders]. The defender's allies join it unless
// they are allied to the attacker too.
export function sides(s, w) {
  const def = [w.b, ...alliesOf(s, w.b).filter((id) => id !== w.a && !allied(s, id, w.a))];
  return [[w.a], def];
}
// which side of war `w` a player is on: 0 (attackers), 1 (defenders), or null (neither, or both)
export function sideOf(s, w, name) {
  const [x, y] = sides(s, w);
  const of = (ids) => ids.some((id) => { const n = nationById(s, id); return n && isCitizen(n, name); });
  const a = of(x), b = of(y);
  return a === b ? null : a ? 0 : 1;
}
// a nation whose citizen this player is and which is fighting `n` (to keep them from its passport)
const foeOf = (s, n, name, now) => passportsOf(s, name).find((o) => o !== n && warBetween(s, o.id, n.id, now)) || null;

// Wars that ran out end, wars of nations that are gone are dropped, old truces fade
export function settle(s, now = Date.now()) {
  s.pacts ||= []; s.wars ||= []; s.truces ||= [];
  const has = (id) => (s.nations || []).some((n) => n.id === id);
  s.pacts = s.pacts.filter((p) => has(p.a) && has(p.b));
  for (const w of s.wars) {
    if (has(w.a) && has(w.b) && liveWar(w, now)) continue;
    const a = nationById(s, w.a), b = nationById(s, w.b);
    if (a && b) {
      s.truces.push({ a: w.a, b: w.b, until: w.at + WAR_MAX_MS + WAR_NOTICE_MS + TRUCE_MS });
      for (const [n, o] of [[a, b], [b, a]]) note(n, 'Herald', `The war with ${o.name} ran its course and ended (${scoreText(w, n.id)})`, now);
    }
  }
  s.wars = s.wars.filter((w) => has(w.a) && has(w.b) && liveWar(w, now));
  s.truces = s.truces.filter((t) => t.until > now && has(t.a) && has(t.b));
  for (const n of s.nations || []) keepArmy(s, gov(n), now);
}
const scoreText = (w, id) => { const us = w.a === id ? 0 : 1; return `${w.score[us]} to ${w.score[1 - us]}`; };

// A player of one side was slain by a player of the other. `soil`: the id of the nation whose land
// it happened on (or null). Returns { war, nation (the slayer's side's leader), text } or null.
export function warKill(s, killer, victim, soil, now = Date.now()) {
  settle(s, now);
  if (!soil) return null;
  for (const w of s.wars) {
    if (now < w.from) continue;
    const all = sides(s, w);
    if (!all.flat().includes(soil)) continue;
    const k = sideOf(s, w, killer), v = sideOf(s, w, victim);
    if (k == null || v == null || k === v) continue;
    w.score[k]++;
    const us = nationById(s, k ? w.b : w.a), them = nationById(s, k ? w.a : w.b);
    return { war: w.id, text: `War: a point for ${us.name} against ${them.name} (${w.score[k]} to ${w.score[1 - k]}).` };
  }
  return null;
}

// ---------- everything a player can do ----------
// `body`: { op, nation (id), ... }. `ctx`: { now, coins (the player's purse), at ({ x, z } where
// they stand), keys (pieceKeys of what the nation's Emperor has built), noble (the player is of
// the Noble class) }.
// Returns { ok, text, delta (change to the player's purse) } or { error }.
export function act(s, me, body, ctx) {
  const now = ctx.now ?? Date.now();
  const n = nationById(s, body?.nation);
  if (!n) return { error: 'There is no such nation.' };
  s.deals ||= [];
  settle(s, now);
  const role = roleOf(n, me);
  const open = seatStands(ctx.keys, n.seat);
  const here = open && atSeat(ctx.at, n.seat);
  const needOffice = () => (!n.seat ? { error: `${n.name} has no Head Office yet. Its Emperor must build a Castle and open one.` }
    : !open ? { error: `The castle of ${n.name} no longer stands whole. Its Emperor must rebuild it or open the Head Office in another castle.` }
      : !here ? { error: `Go to the Head Office in the castle of ${n.name} to do that.` } : null);
  const needPost = (post) => (may(n, me, post) ? needOffice() : { error: `Only the Emperor, the Prime Minister or the ${POSTS[post].name} can do that.` });
  const needEnvoy = () => (envoy(n, me, ctx.noble, now) ? needOffice() : { error: `Only the Emperor, the Prime Minister, the ${POSTS.foreign.name} or a Noble citizen of ${n.name} (after ${NOBLE_WAIT_MS / DAY} days with its passport) can speak for it abroad.` });
  const otherGov = () => { const o = nationById(s, body.other); return !o || o === n ? { error: 'Choose another nation.' } : !o.seat ? { error: `${o.name} has no government to deal with yet.` } : { o }; };
  const pay = (cost) => (ctx.coins < cost ? { error: `You need ${moneyWords(cost)}.`, need: cost } : null);
  const count = passportsOf(s, me).length;
  let stop;

  switch (body.op) {
    // --- the Emperor ---
    // The Head Office is the nation's capital. Opening it the first time costs OFFICE_FEE; moving it
    // to another castle, on any of the Emperor's lands or islands, costs CAPITAL_FEE, whether or not
    // the old castle still stands (rebuilt where it stood, it is the capital again by itself).
    case 'office': {
      if (role !== 'emperor') return { error: 'Only the Emperor can open the Head Office.' };
      const seat = castleAround(ctx.keys, ctx.at);
      const again = !!n.seat && seat?.x === n.seat.x && seat?.z === n.seat.z;
      if (open && (!seat || again)) return { error: seat ? 'Your capital is already here.' : 'To move your capital, stand inside another finished Castle of yours.' };
      if (!seat) return { error: 'Stand inside your finished Castle to open the Head Office there. Build one first in the Builder View (Castle and city).' };
      const moving = !!n.seat && !again, cost = moving ? CAPITAL_FEE : OFFICE_FEE;
      if ((stop = pay(cost))) return stop;
      n.seat = seat;
      note(n, me, moving ? 'Moved the capital to another castle' : 'Opened the Head Office', now);
      return { ok: true, delta: -cost, text: moving ? `The capital of ${n.name} has moved here. It cost ${moneyWords(cost)}.` : `The Head Office of ${n.name} is open. Appoint your ministers.` };
    }
    case 'appoint': {
      const post = String(body.post);
      if (!POSTS[post]) return { error: 'Choose a post.' };
      if (!(role === 'emperor' || (role === 'pm' && post !== 'pm'))) return { error: post === 'pm' ? 'Only the Emperor appoints the Prime Minister.' : 'Only the Emperor or the Prime Minister appoints ministers.' };
      if ((stop = needOffice())) return stop;
      if (!body.name) {
        if (!n.posts[post]) return { error: 'Nobody holds that post.' };
        note(n, me, `Dismissed ${n.posts[post]} as ${POSTS[post].name}`, now);
        delete n.posts[post];
        return { ok: true, text: `The post of ${POSTS[post].name} is empty.` };
      }
      const who = n.citizens.find((c) => same(c, body.name));
      if (!who) return { error: 'A minister must hold your nation\'s passport (and the Emperor holds no post).' };
      for (const p of Object.keys(POSTS)) if (same(n.posts[p], who)) delete n.posts[p];
      n.posts[post] = who;
      note(n, me, `Appointed ${who} as ${POSTS[post].name}`, now);
      return { ok: true, text: `${who} is now ${POSTS[post].name}.` };
    }

    // the flag, the passport cover and the motto: the Emperor's to design, from anywhere
    case 'design': {
      if (role !== 'emperor') return { error: 'Only the Emperor designs the flag and the passport.' };
      const d = checkDesign(body);
      if (d.error) return d;
      const copy = s.nations.find((x) => x !== n && sameFlag(x.flag, d.flag));
      if (copy) return { error: `That is the flag of ${copy.name}. Make yours your own.` };
      const first = !designed(n);
      if (!first && (stop = pay(CHANGE_FEE))) return stop;
      n.flag = d.flag; n.cover = d.cover; n.motto = d.motto;
      note(n, me, first ? 'Raised the flag and issued the first passports' : 'Changed the flag and the passport', now);
      return { ok: true, delta: first ? 0 : -CHANGE_FEE, text: first ? `The flag of ${n.name} is raised, and its passport is ready.` : `The new flag and passport are in use. The change cost ${moneyWords(CHANGE_FEE)}.` };
    }

    // --- the Minister of the Interior: who may come onto the land ---
    case 'entry': {
      if ((stop = needPost('interior'))) return stop;
      const fee = whole(body.fee);
      if (!(fee >= 0 && fee <= VISA_DAY_FEE_MAX)) return { error: `A visa costs 0 to ${moneyWords(VISA_DAY_FEE_MAX)} for each day.` };
      n.entry = { need: body.need === true, fee, auto: body.auto === true };
      note(n, me, n.entry.need ? `Foreigners need a visa: ${moneyWords(fee) || 'free'} a day, ${n.entry.auto ? 'given at once' : 'each one approved'}` : 'Foreigners may come in without a visa', now);
      return { ok: true, text: n.entry.need ? 'Foreigners now need a visa to come onto your land.' : 'Your land is open to visitors.' };
    }
    case 'ban': {
      if ((stop = needPost('interior'))) return stop;
      const list = { race: 'races', nation: 'nations', player: 'players' }[body.kind];
      if (!list) return { error: 'Ban whom?' };
      let v = body.kind === 'nation' ? Number(body.value) : String(body.value || '').trim();
      if (body.kind === 'race' && !RACES[v]) return { error: 'Choose a race.' };
      if (body.kind === 'nation' && (!nationById(s, v) || v === n.id)) return { error: 'Choose another nation.' };
      if (body.kind === 'player') {
        if (!/^[A-Za-z0-9_]{2,16}$/.test(v)) return { error: 'Write the player\'s name.' };
        if (isCitizen(n, v)) return { error: 'They hold your passport. Take it back first.' };
      }
      const label = body.kind === 'race' ? RACES[v].name : body.kind === 'nation' ? `holders of the ${nationById(s, v).name} passport` : v;
      if (body.on === false) {
        n.bans[list] = n.bans[list].filter((x) => (body.kind === 'player' ? !same(x, v) : x !== v));
        note(n, me, `Lifted the ban on ${label}`, now);
        return { ok: true, text: `${label} may come again.` };
      }
      if (n.bans[list].some((x) => (body.kind === 'player' ? same(x, v) : x === v))) return { error: 'Already banned.' };
      if (Object.values(n.bans).flat().length >= BANS_MAX) return { error: `A nation keeps at most ${BANS_MAX} bans.` };
      n.bans[list].push(v);
      if (body.kind === 'player') { delete n.visas[low(v)]; n.visaAsks = n.visaAsks.filter((a) => !same(a.name, v)); }
      note(n, me, `Banned ${label} from the land`, now);
      return { ok: true, text: `${label[0].toUpperCase()}${label.slice(1)} may not come onto your land, visa or not.` };
    }
    case 'visa-decide': {
      if ((stop = needPost('interior'))) return stop;
      const ask = n.visaAsks.find((a) => same(a.name, body.name));
      if (!ask) return { error: 'That request has gone.' };
      n.visaAsks = n.visaAsks.filter((a) => a !== ask);
      if (body.accept === true) { stampNationVisa(n, ask, now); n.vault += ask.paid; }
      else if (ask.paid) n.due[low(ask.name)] = (n.due[low(ask.name)] || 0) + ask.paid; // the fee goes back
      note(n, me, `${body.accept === true ? 'Gave' : 'Declined'} a visa for ${ask.name}`, now);
      return { ok: true, text: body.accept === true ? `${ask.name} has a visa.` : `${ask.name}'s visa is declined${ask.paid ? ' and the fee is waiting for them to collect' : ''}.` };
    }
    case 'visa-revoke': {
      if ((stop = needPost('interior'))) return stop;
      const v = visaOf(n, body.name, now);
      if (!v) return { error: 'They hold no visa.' };
      delete n.visas[low(v.name)];
      note(n, me, `Took back the visa of ${v.name}`, now);
      return { ok: true, text: `${v.name}'s visa is cancelled.` };
    }

    // --- the Minister of Finance ---
    case 'currency': {
      if ((stop = needPost('finance'))) return stop;
      const value = whole(body.value);
      if (!(value >= NOTE_MIN && value <= NOTE_MAX)) return { error: `One note is worth ${NOTE_MIN} to ${NOTE_MAX} Copper.` };
      if (!n.cur) {
        const check = checkName(body.name, 'currency');
        if (check.error) return check;
        if (s.nations.some((x) => x.cur && same(x.cur.name, check.name))) return { error: 'Another nation already prints notes with that name.' };
        n.cur = { name: check.name, value, base: value, day: now };
        note(n, me, `Founded the currency: the ${check.name}, worth ${moneyWords(value)}`, now);
        return { ok: true, text: `${n.name} now prints the ${check.name}.` };
      }
      const range = valueRange(n.cur, now);
      if (value < range.min || value > range.max) return { error: `The value can move only ${NOTE_STEP * 100}% in a day: between ${range.min} and ${range.max} Copper today.` };
      if (value * notesOut(n) > n.vault) return { error: 'The vault can\'t back every note at that value. Fill the vault first.' };
      if (now - (n.cur.day || 0) >= DAY) { n.cur.base = n.cur.value; n.cur.day = now; }
      note(n, me, `Set the ${n.cur.name} at ${moneyWords(value)} (was ${moneyWords(n.cur.value)})`, now);
      n.cur.value = value;
      return { ok: true, text: `One ${n.cur.name} is now worth ${moneyWords(value)}.` };
    }
    case 'fees': {
      if ((stop = needPost('finance'))) return stop;
      const f = { passport: whole(body.passport), market: half(body.market), tariff: whole(body.tariff), spread: whole(body.spread) };
      if (!(f.passport >= 0 && f.passport <= PASSPORT_FEE_MAX)) return { error: `The passport fee is at most ${moneyWords(PASSPORT_FEE_MAX)}.` };
      if (!(f.market >= 0 && f.market <= MARKET_MAX)) return { error: `The market tax is 0 to ${MARKET_MAX}%.` };
      if (!(f.tariff >= f.market && f.tariff <= TARIFF_MAX)) return { error: `The tariff is at least the market tax and at most ${TARIFF_MAX}%.` };
      if (!(f.spread >= 0 && f.spread <= SPREAD_MAX)) return { error: `The Treasury keeps 0 to ${SPREAD_MAX}% on notes.` };
      n.fees = f;
      note(n, me, `Set the fees: passport ${moneyWords(f.passport) || 'free'}, market tax ${f.market}%, tariff ${f.tariff}%, notes ${f.spread}%`, now);
      return { ok: true, text: 'The new fees are in force.' };
    }
    case 'pay': {
      if ((stop = needPost('finance'))) return stop;
      const amount = whole(body.amount);
      const who = same(n.emperor, body.name) ? n.emperor : n.citizens.find((c) => same(c, body.name));
      if (!who) return { error: 'The vault pays only citizens of the nation.' };
      if (!(amount > 0)) return { error: 'Pay how much?' };
      const free = freeVault(n);
      if (amount > free) return { error: `The vault has ${moneyWords(free) || 'nothing'} free to spend${reserveOf(n) ? ' (the rest backs the notes)' : ''}.` };
      if (role !== 'emperor' && amount > Math.floor(free * MINISTER_PAY_SHARE)) return { error: `A minister pays out at most ${MINISTER_PAY_SHARE * 100}% of the free vault at a time (${moneyWords(Math.floor(free * MINISTER_PAY_SHARE)) || 'nothing'} now). Larger sums are the Emperor's to pay.` };
      n.vault -= amount;
      n.due[low(who)] = (n.due[low(who)] || 0) + amount;
      note(n, me, `Paid ${moneyWords(amount)} to ${who}${body.why ? `: ${cleanText(String(body.why)).slice(0, 40)}` : ''}`, now);
      return { ok: true, text: `${moneyWords(amount)} is set aside for ${who} to collect.` };
    }
    case 'deal': {
      if ((stop = needPost('finance'))) return stop;
      const other = nationById(s, body.other);
      const rate = whole(body.rate);
      if (!other || other === n) return { error: 'Choose another nation.' };
      if (!other.seat) return { error: `${other.name} has no government to deal with yet.` };
      if (!(rate >= 0 && rate <= TARIFF_MAX)) return { error: `The deal's rate is 0 to ${TARIFF_MAX}%.` };
      if (s.deals.some((d) => (d.a === n.id && d.b === other.id) || (d.a === other.id && d.b === n.id))) return { error: `There is already a deal, or an offer of one, with ${other.name}. End it first.` };
      s.deals.push({ id: s.next++, a: n.id, b: other.id, rate, state: 'asked', at: now });
      note(n, me, `Offered ${other.name} a trade deal at ${rate}%`, now);
      return { ok: true, text: `The offer is with ${other.name}'s Minister of Finance.` };
    }
    case 'deal-answer': {
      if ((stop = needPost('finance'))) return stop;
      const d = s.deals.find((x) => x.id === Number(body.id) && x.state === 'asked' && x.b === n.id);
      if (!d) return { error: 'That offer has gone.' };
      const other = nationById(s, d.a);
      if (body.accept === true) { d.state = 'on'; d.at = now; if (other) note(other, n.name, `Accepted the trade deal at ${d.rate}%`, now); } else s.deals = s.deals.filter((x) => x !== d);
      note(n, me, `${body.accept === true ? 'Signed' : 'Turned down'} a trade deal with ${other?.name || 'a nation'} at ${d.rate}%`, now);
      return { ok: true, text: body.accept === true ? 'The deal is signed.' : 'Offer turned down.' };
    }
    case 'deal-end': {
      if ((stop = needPost('finance'))) return stop;
      const d = s.deals.find((x) => x.id === Number(body.id) && (x.a === n.id || x.b === n.id));
      if (!d) return { error: 'That deal has gone.' };
      s.deals = s.deals.filter((x) => x !== d);
      const other = nationById(s, d.a === n.id ? d.b : d.a);
      if (other) note(other, n.name, 'Ended the trade deal', now);
      note(n, me, `Ended the trade deal with ${other?.name || 'a nation'}`, now);
      return { ok: true, text: 'The deal is ended.' };
    }

    // --- the Minister of the Interior ---
    case 'borders': {
      if ((stop = needPost('interior'))) return stop;
      n.open = body.open === true;
      note(n, me, n.open ? 'Opened the borders: anyone who pays the fee gets a passport' : 'Closed the borders: passports need approval', now);
      return { ok: true, text: n.open ? 'The borders are open.' : 'Passports now need approval.' };
    }
    case 'decide': {
      if ((stop = needPost('interior'))) return stop;
      const ask = n.asks.find((a) => same(a, body.name));
      if (!ask) return { error: 'That request has gone.' };
      n.asks = n.asks.filter((a) => a !== ask);
      if (body.accept === true) n.passed.push(ask);
      note(n, me, `${body.accept === true ? 'Approved' : 'Refused'} a passport for ${ask}`, now);
      return { ok: true, text: body.accept === true ? `${ask} may now pay the fee and take the passport.` : `${ask} was refused.` };
    }
    case 'revoke': {
      if ((stop = needPost('interior'))) return stop;
      const who = n.citizens.find((c) => same(c, body.name));
      if (!who) return { error: 'They hold no passport of this nation.' };
      if (roleOf(n, who) === 'pm' && role !== 'emperor') return { error: 'Only the Emperor can take the Prime Minister\'s passport.' };
      leave(n, who);
      note(n, me, `Took back the passport of ${who}`, now);
      return { ok: true, text: `${who} is no longer a citizen.` };
    }

    // --- the army: the Emperor, the Prime Minister, the Marshal ---
    case 'recruit': {
      if ((stop = needPost('marshal'))) return stop;
      const a = n.army, k = Math.max(1, Math.min(10, whole(body.count) || 1));
      if (a.soldiers.length + k > MAX_SOLDIERS) return { error: `An army has at most ${MAX_SOLDIERS} soldiers.` };
      if (freeVault(n) < wages(a) + k * WAGE.soldier) return { error: `The vault must hold a day's wages for the whole army: ${moneyWords(wages(a) + k * WAGE.soldier)} free.` };
      const names = [];
      for (let i = 0; i < k; i++) names.push(recruit(s, n, now).name);
      note(n, me, `Recruited ${names.join(', ')}`, now);
      return { ok: true, text: `${names.join(', ')} joined the army. Give ${k === 1 ? 'them' : 'each'} a weapon so they can fight.` };
    }
    case 'equip': {
      if ((stop = needPost('marshal'))) return stop;
      const kit = { weapon: String(body.weapon), armour: body.armour ? String(body.armour) : null };
      if (!ARMS.includes(kit.weapon)) return { error: 'Choose a weapon.' };
      if (kit.armour && !ARMOUR.includes(kit.armour)) return { error: 'Choose armour a soldier can wear.' };
      const who = body.id === 'all' ? n.army.soldiers : n.army.soldiers.filter((sd) => sd.id === Number(body.id));
      if (!who.length) return { error: 'Choose a soldier.' };
      const cost = kitCost(kit) * who.length;
      if (cost > freeVault(n)) return { error: `That costs ${moneyWords(cost)}, and the vault has ${moneyWords(freeVault(n)) || 'nothing'} free.` };
      for (const sd of who) arm(n, sd, kit);
      note(n, me, `Armed ${who.length === 1 ? who[0].name : `${who.length} soldiers`} with ${ITEMS[kit.weapon].name}${kit.armour ? ` and ${ITEMS[kit.armour].name}` : ''} (${moneyWords(cost)})`, now);
      return { ok: true, text: `Armed for ${moneyWords(cost)} from the vault.` };
    }
    case 'dismiss': {
      if ((stop = needPost('marshal'))) return stop;
      const sd = n.army.soldiers.find((x) => x.id === Number(body.id));
      if (!sd) return { error: 'That soldier has gone.' };
      n.army.soldiers = n.army.soldiers.filter((x) => x !== sd);
      if (n.army.general === sd.id) n.army.general = null;
      note(n, me, `Sent ${sd.name} home`, now);
      return { ok: true, text: `${sd.name} went home.` };
    }
    // name a soldier General (or none), and what the General musters: how many, armed with what
    case 'general': {
      if ((stop = needPost('marshal'))) return stop;
      const a = n.army, sd = body.id ? a.soldiers.find((x) => x.id === Number(body.id)) : null;
      if (body.id && !sd) return { error: 'Choose a soldier.' };
      const muster = Math.max(0, Math.min(MAX_SOLDIERS, whole(body.muster) || 0));
      const kit = body.weapon ? { weapon: String(body.weapon), armour: body.armour ? String(body.armour) : null } : null;
      if (kit && (!ARMS.includes(kit.weapon) || (kit.armour && !ARMOUR.includes(kit.armour)))) return { error: 'Choose a weapon and armour from the list.' };
      a.general = sd?.id ?? null; a.muster = muster; a.kit = kit;
      keepArmy(s, n, now); // (the General sets to work at once)
      note(n, me, sd ? `Named ${sd.name} General: muster ${muster}${kit ? `, armed with ${ITEMS[kit.weapon].name}` : ''}` : 'Left the army with no General', now);
      return { ok: true, text: sd ? `General ${sd.name} will keep the army at ${muster}${kit ? '' : ' (give a standard kit so recruits can be armed)'}.` : 'The army has no General.' };
    }

    // --- foreign affairs: the Emperor, the Prime Minister, the Minister of Foreign Affairs, Nobles ---
    case 'ally': {
      if ((stop = needEnvoy())) return stop;
      const { o, error } = otherGov();
      if (error) return { error };
      if (s.pacts.some((p) => pair(p, n.id, o.id))) return { error: `There is already an alliance, or an offer of one, with ${o.name}.` };
      if (warBetween(s, n.id, o.id, now)) return { error: `You are at war with ${o.name}. Make peace first.` };
      if (s.pacts.filter((p) => p.a === n.id || p.b === n.id).length >= MAX_ALLIES) return { error: `A nation has at most ${MAX_ALLIES} alliances (and offers of one).` };
      s.pacts.push({ id: s.next++, a: n.id, b: o.id, state: 'asked', at: now });
      note(n, me, `Offered ${o.name} an alliance`, now);
      return { ok: true, text: `The offer of alliance is with ${o.name}.` };
    }
    case 'ally-answer': {
      if ((stop = needEnvoy())) return stop;
      const p = s.pacts.find((x) => x.id === Number(body.id) && x.state === 'asked' && x.b === n.id);
      if (!p) return { error: 'That offer has gone.' };
      const o = nationById(s, p.a);
      if (body.accept === true) { p.state = 'on'; p.at = now; note(o, n.name, 'Accepted the alliance', now); } else s.pacts = s.pacts.filter((x) => x !== p);
      note(n, me, `${body.accept === true ? 'Signed' : 'Turned down'} an alliance with ${o.name}`, now);
      return { ok: true, text: body.accept === true ? `${n.name} and ${o.name} are allies.` : 'Offer turned down.' };
    }
    case 'ally-end': {
      if ((stop = needEnvoy())) return stop;
      const p = s.pacts.find((x) => x.id === Number(body.id) && (x.a === n.id || x.b === n.id));
      if (!p) return { error: 'That alliance has gone.' };
      const o = nationById(s, p.a === n.id ? p.b : p.a);
      s.pacts = s.pacts.filter((x) => x !== p);
      if (p.state === 'on') { s.truces.push({ a: p.a, b: p.b, until: now + BREAK_MS }); note(o, n.name, 'Ended the alliance', now); }
      note(n, me, `${p.state === 'on' ? 'Ended the alliance' : 'Withdrew the offer of alliance'} with ${o.name}`, now);
      return { ok: true, text: p.state === 'on' ? `The alliance with ${o.name} is over.` : 'Offer withdrawn.' };
    }
    case 'war': {
      if ((stop = needEnvoy())) return stop;
      const { o, error } = otherGov();
      if (error) return { error };
      if (allied(s, n.id, o.id)) return { error: `${o.name} is your ally. End the alliance first.` };
      if (warBetween(s, n.id, o.id, now)) return { error: `You are already at war with ${o.name}.` };
      const t = truceUntil(s, n.id, o.id, now);
      if (t) return { error: `There is a truce with ${o.name} for ${Math.ceil((t - now) / 3600000)} more hour${t - now > 3600000 ? 's' : ''}.` };
      if (s.wars.filter((w) => w.a === n.id).length >= MAX_WARS) return { error: `A nation can wage at most ${MAX_WARS} wars it declared at once.` };
      if (freeVault(n) < WAR_COST) return { error: `Going to war costs ${moneyWords(WAR_COST)} from the free vault. ${n.name} has ${moneyWords(freeVault(n)) || 'nothing'} free.` };
      n.vault -= WAR_COST;
      s.pacts = s.pacts.filter((p) => !pair(p, n.id, o.id)); // (an offer of alliance between them is void)
      s.wars.push({ id: s.next++, a: n.id, b: o.id, at: now, from: now + WAR_NOTICE_MS, score: [0, 0], offer: null });
      note(n, me, `Declared war on ${o.name} (${moneyWords(WAR_COST)} from the vault). It begins in an hour`, now);
      note(o, n.name, `Declared war on ${o.name}. It begins in an hour`, now);
      return { ok: true, text: `War is declared on ${o.name}. The fighting begins in an hour.` };
    }
    case 'peace': {
      if ((stop = needEnvoy())) return stop;
      const w = s.wars.find((x) => x.id === Number(body.id) && (x.a === n.id || x.b === n.id));
      if (!w) return { error: 'That war is over.' };
      const o = nationById(s, w.a === n.id ? w.b : w.a);
      const amount = whole(body.amount || 0);
      if (!(amount >= 0)) return { error: 'How many coins change hands?' };
      const payer = !amount ? null : body.payer === 'them' ? o.id : n.id;
      if (payer === n.id && amount > freeVault(n)) return { error: `The vault has ${moneyWords(freeVault(n)) || 'nothing'} free to pay.` };
      w.offer = { by: n.id, payer, amount, at: now };
      note(n, me, `Offered ${o.name} peace${amount ? `: ${payer === n.id ? 'we pay' : 'they pay'} ${moneyWords(amount)}` : ''}`, now);
      return { ok: true, text: `The offer of peace is with ${o.name}.` };
    }
    case 'peace-answer': {
      if ((stop = needEnvoy())) return stop;
      const w = s.wars.find((x) => x.id === Number(body.id) && (x.a === n.id || x.b === n.id) && x.offer);
      if (!w) return { error: 'That offer has gone.' };
      const o = nationById(s, w.a === n.id ? w.b : w.a), mine = w.offer.by === n.id;
      if (mine || body.accept !== true) {
        w.offer = null;
        note(n, me, `${mine ? 'Withdrew' : 'Turned down'} the offer of peace ${mine ? 'to' : 'from'} ${o.name}`, now);
        return { ok: true, text: mine ? 'Offer withdrawn.' : 'Offer turned down. The war goes on.' };
      }
      const { payer, amount } = w.offer;
      if (payer) {
        const from = nationById(s, payer), to = payer === n.id ? o : n;
        if (amount > freeVault(from)) return { error: `The vault of ${from.name} no longer has ${moneyWords(amount)} free to pay.` };
        from.vault -= amount; to.vault += amount;
      }
      s.wars = s.wars.filter((x) => x !== w);
      s.truces.push({ a: w.a, b: w.b, until: now + TRUCE_MS });
      const terms = payer ? `, ${nationById(s, payer).name} paying ${moneyWords(amount)}` : '';
      note(n, me, `Signed peace with ${o.name} (${scoreText(w, n.id)})${terms}`, now);
      note(o, n.name, `Signed peace (${scoreText(w, o.id)})${terms}`, now);
      return { ok: true, text: `Peace with ${o.name}. A truce holds for ${TRUCE_MS / DAY} days.` };
    }

    // --- anyone ---
    case 'apply': {
      if ((stop = needOffice())) return stop;
      if (!designed(n)) return { error: `${n.name} has no passport of its own yet. Its Emperor must design its flag and passport first.` };
      if (role) return { error: 'You already hold this passport.' };
      const foe = foeOf(s, n, me, now);
      if (foe) return { error: `You hold the passport of ${foe.name}, at war with ${n.name}.` };
      if (count >= MAX_PASSPORTS) return { error: `Nobody holds more than ${MAX_PASSPORTS} passports. Give one up first.` };
      if (!n.open) {
        if (n.passed.some((a) => same(a, me))) return { error: 'You are approved already. Pay the fee and take your passport.' };
        if (n.asks.some((a) => same(a, me))) return { error: 'Your request is already with the Minister of the Interior.' };
        if (n.asks.length >= 50) return { error: 'The passport desk has too many requests waiting. Come back later.' };
        n.asks.push(me);
        return { ok: true, text: `Your request is with ${n.name}. You'll be able to take the passport once it is approved.` };
      }
      return grant(n, me, ctx.coins, now);
    }
    case 'take': {
      if (!designed(n)) return { error: `${n.name} has no passport of its own yet.` };
      if (!n.passed.some((a) => same(a, me))) return { error: 'You have no approved passport waiting here.' };
      const foe = foeOf(s, n, me, now);
      if (foe) return { error: `You hold the passport of ${foe.name}, at war with ${n.name}.` };
      if (count >= MAX_PASSPORTS) return { error: `Nobody holds more than ${MAX_PASSPORTS} passports. Give one up first.` };
      return grant(n, me, ctx.coins, now);
    }
    // a visa to come onto the land, asked for from anywhere (the nation's embassy desk)
    case 'visa-apply': {
      if (!n.seat) return { error: `${n.name} has no government to give visas yet.` };
      if (role) return { error: 'You hold its passport: you need no visa.' };
      const ban = banOf(s, n, me, ctx.race);
      if (ban) return { error: { player: `${n.name} has banned you from its land.`, race: `${n.name} lets none of your race onto its land.`, nation: `${n.name} lets no holder of your passport onto its land.` }[ban] };
      if (!n.entry.need) return { error: `${n.name} asks no visa: walk on in.` };
      if (!VISAS[body.kind]) return { error: 'Choose a visa.' };
      if (n.visaAsks.some((a) => same(a.name, me))) return { error: 'Your request is already waiting.' };
      const old = visaOf(n, me, now);
      if (old && old.until > now + VISAS.long.days * DAY) return { error: 'Your visa still has more than 30 days left.' };
      const fee = n.entry.fee * VISAS[body.kind].days;
      if ((stop = pay(fee))) return stop;
      const ask = { name: me, race: ctx.race || null, kind: body.kind, purpose: PURPOSES[body.purpose] ? body.purpose : 'visit', paid: fee, at: now };
      if (n.entry.auto) {
        stampNationVisa(n, ask, now);
        n.vault += fee;
        note(n, me, `Took a visa${fee ? ` (fee ${moneyWords(fee)})` : ''}`, now);
        return { ok: true, delta: -fee, text: `Your visa for ${n.name} is stamped: ${VISAS[body.kind].days} day${VISAS[body.kind].days > 1 ? 's' : ''}.` };
      }
      if (n.visaAsks.length >= VISA_ASKS_MAX) return { error: 'The visa desk has too many requests waiting. Come back later.' };
      n.visaAsks.push(ask);
      return { ok: true, delta: -fee, text: `Your request is with ${n.name}. If it is declined, the fee comes back to you here.` };
    }
    case 'renounce': {
      if (role === 'emperor') return { error: 'An Emperor can\'t give up their own nation\'s passport.' };
      if (!role) return { error: 'You hold no passport of this nation.' };
      leave(n, me);
      note(n, me, 'Gave up their passport', now);
      return { ok: true, text: `You gave up the passport of ${n.name}.` };
    }
    case 'give': {
      if ((stop = needOffice())) return stop;
      const amount = whole(body.amount);
      if (!(amount > 0)) return { error: 'Give how much?' };
      if ((stop = pay(amount))) return stop;
      n.vault += amount;
      note(n, me, `Gave ${moneyWords(amount)} to the vault`, now);
      return { ok: true, delta: -amount, text: `${moneyWords(amount)} went into the vault of ${n.name}.` };
    }
    case 'collect': {
      const amount = n.due[low(me)] || 0;
      if (!amount) return { error: 'Nothing is waiting for you.' };
      delete n.due[low(me)];
      return { ok: true, delta: amount, text: `You collected ${moneyWords(amount)} from the vault of ${n.name}.` };
    }
    // notes: bought from and sold back to the Treasury at the minister's value
    // (if the castle has fallen, notes can still be sold back from anywhere)
    case 'buy': case 'sell': {
      if ((body.op === 'buy' || open) && (stop = needOffice())) return stop;
      if (!n.cur) return { error: `${n.name} prints no notes yet.` };
      const k = whole(body.amount);
      if (!(k > 0 && k <= 1e6)) return { error: 'How many notes?' };
      const worth = k * n.cur.value, fee = feeOn(worth, n.fees.spread);
      if (body.op === 'buy') {
        if ((stop = pay(worth + fee))) return stop;
        n.vault += worth + fee;
        n.held[low(me)] = (n.held[low(me)] || 0) + k;
        return { ok: true, delta: -(worth + fee), text: `You bought ${k} ${n.cur.name} for ${moneyWords(worth + fee)}.` };
      }
      if ((n.held[low(me)] || 0) < k) return { error: `You hold only ${n.held[low(me)] || 0} ${n.cur.name}.` };
      takeNotes(n, me, k);
      n.vault -= worth - fee;
      return { ok: true, delta: worth - fee, text: `The Treasury bought back ${k} ${n.cur.name} for ${moneyWords(worth - fee)}.` };
    }
    // one nation's notes for another's, free of charge under a trade deal (at either castle)
    case 'swap': {
      const to = nationById(s, body.to);
      if (!to || to === n) return { error: 'Swap for which nation\'s notes?' };
      if (!n.cur || !to.cur) return { error: 'Both nations must print notes.' };
      if (!dealBetween(s, n.id, to.id)) return { error: `${n.name} and ${to.name} have no trade deal. Sell the notes at one castle and buy at the other.` };
      if (!((open && atSeat(ctx.at, n.seat)) || (to.seat && atSeat(ctx.at, to.seat)))) return { error: `Go to the castle of ${n.name} or of ${to.name} to swap notes.` };
      const k = whole(body.amount);
      if (!(k > 0) || (n.held[low(me)] || 0) < k) return { error: `You hold only ${n.held[low(me)] || 0} ${n.cur.name}.` };
      const worth = k * n.cur.value, got = Math.floor(worth / to.cur.value), change = worth - got * to.cur.value;
      if (!got) return { error: `That is worth less than one ${to.cur.name}.` };
      takeNotes(n, me, k);
      n.vault -= worth;
      to.vault += worth - change;
      to.held[low(me)] = (to.held[low(me)] || 0) + got;
      return { ok: true, delta: change, text: `You swapped ${k} ${n.cur.name} for ${got} ${to.cur.name}${change ? ` and ${moneyWords(change)} in change` : ''}.` };
    }
    default: return { error: 'Do what?' };
  }
}
function takeNotes(n, me, k) {
  n.held[low(me)] -= k;
  if (!n.held[low(me)]) delete n.held[low(me)];
}
function grant(n, me, coins, now) {
  const fee = n.fees.passport;
  if (coins < fee) return { error: `The passport fee is ${moneyWords(fee)}.`, need: fee };
  n.passed = n.passed.filter((a) => !same(a, me));
  n.citizens.push(me);
  n.since[low(me)] = now;
  n.vault += fee;
  note(n, me, `Took a passport${fee ? ` (fee ${moneyWords(fee)})` : ''}`, now);
  return { ok: true, delta: -fee, text: `You now hold the passport of ${n.name}.` };
}
// Founding a nation: the founder gives up every passport they held, to carry only their own.
// Returns the names of the nations whose passport they gave up.
export function giveUpPassports(s, me, now = Date.now()) {
  const left = [];
  for (const raw of s.nations || []) {
    const n = gov(raw);
    n.asks = n.asks.filter((a) => !same(a, me));
    n.passed = n.passed.filter((a) => !same(a, me));
    if (same(n.emperor, me) || !n.citizens.some((c) => same(c, me))) continue;
    leave(n, me);
    note(n, me, 'Gave up their passport to found a nation of their own', now);
    left.push(n.name);
  }
  return left;
}
function leave(n, who) {
  n.citizens = n.citizens.filter((c) => !same(c, who));
  delete n.since[low(who)];
  for (const p of Object.keys(POSTS)) if (same(n.posts[p], who)) delete n.posts[p];
}

// ---------- what one player is shown ----------
// Every nation with what anyone may know of it, and, for the nations whose passport the player
// holds, the inside of the government (the vault and its ledger, the citizens, requests waiting).
// `race`: the player's race (for the visa rules); `noble`: the player is of the Noble class (they may then speak for their nations abroad).
export function view(s, me, now = Date.now(), race = null, noble = false) {
  const names = new Map((s.nations || []).map((n) => [n.id, n.name]));
  const wars = (s.wars || []).filter((w) => liveWar(w, now));
  return {
    max: MAX_PASSPORTS,
    // every war, with the nations on each side, for the war-zone sign out in the world
    wars: wars.map((w) => ({ id: w.id, sides: sides(s, w), names: [names.get(w.a), names.get(w.b)], on: now >= w.from, side: sideOf(s, w, me) })),
    nations: (s.nations || []).map((raw) => {
      const n = gov(raw), role = roleOf(n, me);
      const out = {
        id: n.id, name: n.name, emperor: n.emperor, role, flag: n.flag || null, cover: n.cover || null, motto: n.motto || '', office: !!n.seat, seat: n.seat ? seatCentre(n.seat) : null,
        posts: { ...n.posts }, citizens: n.citizens.length + 1, open: !!n.open, fees: { ...n.fees },
        cur: n.cur ? { name: n.cur.name, value: n.cur.value } : null,
        notes: n.held[low(me)] || 0, due: n.due[low(me)] || 0,
        asked: n.asks.some((a) => same(a, me)), passed: n.passed.some((a) => same(a, me)),
        entry: { need: n.entry.need, fee: n.entry.fee, auto: n.entry.auto, mine: entryOf(s, n, me, race, now), visa: visaOf(n, me, now), asked: n.visaAsks.some((a) => same(a.name, me)) },
        deals: (s.deals || []).filter((d) => d.a === n.id || d.b === n.id).map((d) => ({ id: d.id, with: names.get(d.a === n.id ? d.b : d.a) || '?', withId: d.a === n.id ? d.b : d.a, rate: d.rate, on: d.state === 'on', mine: d.a === n.id })),
        pacts: (s.pacts || []).filter((p) => p.a === n.id || p.b === n.id).map((p) => ({ id: p.id, with: names.get(p.a === n.id ? p.b : p.a) || '?', withId: p.a === n.id ? p.b : p.a, on: p.state === 'on', mine: p.a === n.id })),
        wars: wars.filter((w) => sides(s, w).flat().includes(n.id)).map((w) => {
          const lead = w.a === n.id || w.b === n.id, us = sides(s, w)[0].includes(n.id) ? 0 : 1;
          return { id: w.id, with: names.get(us ? w.a : w.b) || '?', withId: us ? w.a : w.b, declared: !us, ally: !lead, from: w.from, on: now >= w.from, score: [w.score[us], w.score[1 - us]],
            offer: lead && w.offer ? { mine: w.offer.by === n.id, amount: w.offer.amount, wePay: w.offer.payer === n.id } : null };
        }),
        // (the armed ones stand guard at the castle, for everyone to see)
        army: { soldiers: n.army.soldiers.length, guard: n.army.soldiers.filter((sd) => sd.weapon).map((sd) => ({ id: sd.id, name: sd.name, race: sd.race, level: soldierLevel(sd) })) },
        truces: (s.truces || []).filter((t) => (t.a === n.id || t.b === n.id) && t.until > now).map((t) => ({ with: names.get(t.a === n.id ? t.b : t.a) || '?', withId: t.a === n.id ? t.b : t.a, until: t.until })),
      };
      if (role) {
        out.gov = {
          vault: n.vault, reserve: reserveOf(n), free: freeVault(n), people: [...n.citizens], log: n.log.slice().reverse(),
          range: n.cur ? valueRange(n.cur, now) : null,
          can: { emperor: role === 'emperor', appoint: role === 'emperor' || role === 'pm', finance: may(n, me, 'finance'), interior: may(n, me, 'interior'), foreign: envoy(n, me, noble, now), army: may(n, me, 'marshal') },
          ...(may(n, me, 'interior') ? { asks: [...n.asks], visaAsks: n.visaAsks.map((a) => ({ ...a })), visas: Object.values(n.visas).filter((v) => v.until > now), bans: { races: [...n.bans.races], nations: [...n.bans.nations], players: [...n.bans.players] } } : {}),
          army: { list: n.army.soldiers.map((sd) => ({ ...sd, level: soldierLevel(sd), wage: wageOf(n.army, sd) })), general: n.army.general, muster: n.army.muster, kit: n.army.kit, wages: wages(n.army) },
        };
      }
      return out;
    }),
  };
}
