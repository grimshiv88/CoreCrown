// Each forged piece's own "forge print": what the smith actually did to it, and the attributes that
// follow from it. The rules of the hammer work are in forging.mjs; this file turns one forging into a
// print, replays a forging from its blows (the game while it is played, the server to check it), and
// reads a print back into the piece's attributes, wear and look.
//
// A print (`fp` on a bag entry) holds:
//   v  how it was made: 1 forged and checked by the server, 0 an older piece given a print later
//   s  the thickness of each of the 12 slices as hammered, in hundredths (the blade's own outline)
//   p  the blade profile (forging.mjs PROFILES), w the make (MAKES)
//   m  the metal, h the hammer
//   t  the temper (-6..6), f the finish off the wheel (-8..5), k cracks, b heats that burnt metal
//   L, S light and strong blows, C strong blows on cold metal (the strain the piece carries)
//   n  the forging's own number (from the server), so a print can't be copied onto a second piece
// The server signs a print it replayed itself (`fs` on the entry: server/forge.js); a print without a
// good signature is dropped from the save. Attributes are never saved: they are always worked out
// from the print, with the rules of the print's own version, so a later change to the numbers below
// leaves pieces made before it as they were.
import { SEGMENTS, COOL_PER_SECOND, newForging, cool, strike, reheat, quench, grind, rest, dip, strop, finishEdge, score, shapeFor, makeOf, metalOf, hammerOf, seeded, PROFILES, METALS, HAMMERS, qualityOf } from './forging.mjs';

export const PRINT_VERSION = 1;
export const FIRE_MS = 1300;     // in the fire: the billet can't be struck until it comes out
export const STEAM_MS = 1100;    // in the quench tub, before it goes to the wheel
export const needleAt = (ms) => 0.5 + 0.5 * Math.sin((ms / 1000) * 3.4);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ---------- playing and replaying a forging ----------
// The work is a list of steps, each [ms since the step before, code, a, b]:
//   'l' / 's' a light / strong blow on slice a; 'f' into the fire; 'q' to the quench tub (a: 0 water,
//   1 oil); 'p' plunge it; 'g' grind for b ms (a: 0 light, 1 heavy); 'd' dip; 't' strop; 'F' finish.
// The game plays every step through here as it happens, and the server replays the same list with
// the same seed: the same blows give the same piece, to the last hundredth.
// spec: { level, need, w, p, metal, hammer, str }
export function forgeRun(it, spec, seed) {
  const rand = seeded(seed);
  const weapon = it.kind === 'weapon';
  const f = newForging(it, spec.level || 1, spec.need || 1, rand, weapon ? spec.w || 0 : 0, { ...spec, p: weapon ? spec.p || 0 : 0 });
  let phase = 'hammer', pause = 0, bath = 'water', qT = 0, total = 0;
  const log = [];
  // time passing before a step: the billet cools on the anvil, the steel on the wheel
  function pass(dt) {
    const live = Math.max(0, dt - pause);
    pause = Math.max(0, pause - dt);
    if (phase === 'hammer') cool(f, live / 1000);
    else if (phase === 'quench') qT += dt;
    else if (phase === 'wheel') rest(f, live / 1000);
  }
  function act(step) {
    if (!Array.isArray(step) || phase === 'done') return null;
    const [dt, code, a = 0, b = 0] = step;
    if (!(Number.isFinite(dt) && dt >= 0 && dt < 3.6e6)) return null;
    const ready = () => pause <= dt;
    let r = true;
    switch (code) {
      case 'l': case 's':
        if (phase !== 'hammer' || !ready() || !Number.isInteger(a)) return null;
        pass(dt); r = strike(f, a, code === 'l' ? 'light' : 'strong', rand); break;
      case 'f': if (phase !== 'hammer' || !ready()) return null; pass(dt); reheat(f); pause = FIRE_MS; break;
      case 'q': if (phase !== 'hammer' || !ready()) return null; pass(dt); bath = a ? 'oil' : 'water'; phase = 'quench'; qT = 0; break;
      case 'p': if (phase !== 'quench') return null; pass(dt); r = quench(f, needleAt(qT), bath); phase = 'wheel'; pause = STEAM_MS; f.done = true; break;
      case 'g': if (phase !== 'wheel' || !ready() || !(b > 0 && b <= 60000)) return null; pass(dt); r = grind(f, a ? 'heavy' : 'light', b / 1000); total += b; break;
      case 'd': if (phase !== 'wheel') return null; pass(dt); dip(f); break;
      case 't': if (phase !== 'wheel') return null; pass(dt); strop(f); break;
      case 'F': if (phase !== 'wheel' || !ready()) return null; pass(dt); r = finishEdge(f); phase = 'done'; break;
      default: return null;
    }
    total += dt;
    log.push(b ? [dt, code, a, b] : a ? [dt, code, a] : [dt, code]);
    return r;
  }
  // how things stand `dt` ms after the last step, without changing anything (for drawing): the heat
  // on the anvil, and on the wheel the edge as it would be after grinding `grinding` for that long
  function peek(dt, grinding = null) {
    const live = Math.max(0, dt - pause);
    if (phase === 'hammer') return { heat: Math.max(0, f.heat - (live / 1000) * COOL_PER_SECOND * metalOf(f.metal).cools), pause: Math.max(0, pause - dt) };
    if (phase === 'wheel') {
      const e = { ...f.edge }, g = { done: true, edge: e };
      if (grinding) grind(g, grinding, dt / 1000); else rest(g, live / 1000);
      return { edge: e, pause: Math.max(0, pause - dt) };
    }
    return { quenchAt: phase === 'quench' ? needleAt(qT + dt) : null };
  }
  return { f, act, peek, log, get phase() { return phase; }, get total() { return total; } };
}

// The print of a finished forging (null if it isn't finished)
export function printOf(run, n = 0) {
  const f = run.f;
  if (run.phase !== 'done') return null;
  const sc = score(f);
  return { v: PRINT_VERSION, s: f.bar.map((v) => Math.round(v * 100)), p: f.p, w: f.w, m: f.metal, h: f.hammer,
    t: f.temper || 0, f: f.edge.finish || 0, k: f.cracks, b: sc.burnt, L: f.light, S: f.strong, C: f.coldStrong, n, q: sc.quality.q, total: sc.total };
}

// Is this a well-formed print for piece `it`? (the signature is checked by the server)
const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
export function printShape(it, fp) {
  if (!it || !fp || typeof fp !== 'object') return false;
  return int(fp.v, 0, PRINT_VERSION) && Array.isArray(fp.s) && fp.s.length === SEGMENTS && fp.s.every((x) => int(x, 0, 100))
    && int(fp.p, 0, PROFILES.length - 1) && int(fp.w, -1, 1) && !!METALS[fp.m] && !!HAMMERS[fp.h]
    && int(fp.t, -6, 6) && int(fp.f, -8, 5) && int(fp.k, 0, 999) && int(fp.b, 0, 99)
    && int(fp.L, 0, 9999) && int(fp.S, 0, 9999) && int(fp.C, 0, 9999) && int(fp.n, 0, 2 ** 31) && int(fp.q, -1, 3) && int(fp.total, 0, 100);
}
// the exact text a signature is made over: the piece and its print, in a fixed order
export const printText = (id, fp) => [id, fp.v, fp.s.join('.'), fp.p, fp.w, fp.m, fp.h, fp.t, fp.f, fp.k, fp.b, fp.L, fp.S, fp.C, fp.n, fp.q, fp.total].join('|');

// A piece forged before prints existed: a print made up from its own number, so it looks a little
// different from its fellows, exactly on its outline, with no cracks or strain (nothing is taken from
// it), the quality it already had and full wear left.
const hash = (s) => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };
export function legacyPrint(it, e) {
  const r = seeded(hash(`${e.uid || ''}~${e.by || ''}~${it.id}`));
  const w = it.kind === 'weapon' ? e.w || 0 : 0, p = it.kind === 'weapon' ? Math.floor(r() * PROFILES.length) : 0;
  const target = shapeFor(it, p).map((v) => Math.min(0.95, v * makeOf(w).thick));
  return { v: 0, s: target.map((v) => clamp(Math.round((v + (r() * 2 - 1) * 0.012) * 100), 0, 100)), p, w, m: METALS[it.ore] ? it.ore : 'iron_ore',
    h: 'iron_hammer', t: 0, f: 0, k: 0, b: 0, L: 0, S: 0, C: 0, n: 0, q: e.q || 0, total: qualityOf(e.q).min };
}
// the print a bag entry goes by: its own, one made up for an older forged piece, or none (a piece
// from a shop is the catalogue piece itself)
export const printFor = (it, e) => (e?.fp && printShape(it, e.fp) ? e.fp : e?.by && (it.kind === 'weapon' || it.kind === 'armour') ? legacyPrint(it, e) : null);

// ---------- the attributes ----------
// How heavy each kind of piece is when made of plain iron to its shape, in kilograms
const BASE_KG = { sword: 1.3, dagger: 0.5, axe: 1.8, spear: 2.2, mace: 2.4, club: 1.6, staff: 1.8, bow: 1, head: 2.2, body: 9, legs: 5, feet: 2, shield: 4 };
export const baseKg = (it) => BASE_KG[it.kind === 'weapon' ? it.type : it.slot] || 1.5;
// how much wear a piece can take before it breaks, by its rank (rank 0 = 120, each rank +30)
export const baseDurability = (it) => 120 + 30 * Math.max(0, it.rank || 0);
export const REPAIR_FLOOR = 0.7;   // repairs never take a piece below this share of its best
export const REPAIR_FATIGUE = 0.03; // each repair takes this share off

// A piece's attributes. `e` is its bag entry (or null for the catalogue piece). Every number has a
// reason in `why`, shown on its card.
export function attributes(it, e = null) {
  const fp = printFor(it, e);
  const metal = metalOf(fp?.m || (METALS[it.ore] ? it.ore : 'iron_ore'));
  const kg0 = baseKg(it);
  const why = [];
  let sharp = 60, balance = 85, tough = Math.round(60 * metal.tough), kg = kg0 * metal.dense, stress = 0;
  if (fp) {
    const target = shapeFor(it, fp.p).map((v) => Math.min(0.95, v * makeOf(fp.w).thick));
    const bar = fp.s.map((x) => x / 100);
    const sum = (a) => a.reduce((s, v) => s + v, 0);
    // more metal left on than its outline makes it heavier; where the metal sits sets the balance
    const mass = sum(bar) / sum(target);
    kg = kg0 * metal.dense * Math.pow(mass, 0.8);
    const com = (a) => a.reduce((s, v, i) => s + v * i, 0) / (sum(a) || 1);
    const off = com(bar) - com(target);           // + towards the tip, - towards the grip
    balance = Math.round(clamp(100 - Math.abs(off) * 40, 35, 100));
    if (Math.abs(off) > 0.25) why.push(['Balance', off > 0 ? 'heavy towards the tip' : 'heavy towards the grip']);
    sharp = Math.round(clamp(55 + fp.f * 5 + (metal.hard - 1) * 40 + Math.max(0, fp.t) * 1.5, 5, 100));
    why.push(['Sharpness', fp.f >= 4 ? 'brought to a true keen edge' : fp.f > 0 ? 'a good edge' : fp.f <= -3 ? 'the wheel work went wrong' : 'a plain edge']);
    // strong blows pack the metal (tougher, up to +15); cracks and cold strong blows weaken it
    stress = fp.C * 3 + fp.k * 2;
    tough = Math.round(clamp(60 * metal.tough + Math.min(15, fp.S * 0.5) - stress * 1.5 + (fp.t >= 0 ? 4 : fp.t * 2), 5, 100));
    if (fp.S) why.push(['Toughness', `${fp.S} strong blows packed the metal${Math.min(15, Math.round(fp.S * 0.5)) >= 15 ? ' (as far as it goes)' : ''}`]);
    if (stress) why.push(['Strain', `${fp.C ? `${fp.C} strong blow${fp.C > 1 ? 's' : ''} on cold metal` : ''}${fp.C && fp.k ? ', ' : ''}${fp.k ? `${fp.k} crack${fp.k > 1 ? 's' : ''}` : ''}`]);
  }
  // the make leaves it thicker or thinner
  kg *= fp ? 1 : makeOf(e?.w).thick;
  const rep = Math.max(0, e?.rep || 0);
  const fatigue = Math.max(REPAIR_FLOOR, 1 - REPAIR_FATIGUE * rep);
  const maxDur = Math.max(10, Math.round(baseDurability(it) * (0.6 + (tough / 100) * 0.8) * fatigue));
  if (rep) why.push(['Durability', `mended ${rep} time${rep > 1 ? 's' : ''} (${Math.round((1 - fatigue) * 100)}% off its best${fatigue === REPAIR_FLOOR ? ', and no further' : ''})`]);
  const dur = e?.dur == null ? maxDur : clamp(e.dur, 0, maxDur);
  // what they do in a fight, kept within a small spread so no copy is far above its fellows
  const heft = kg / (kg0 * metal.dense) - 1;
  const power = it.kind === 'weapon' ? 1 + clamp((sharp - 60) / 400 + heft * 0.15, -0.05, 0.06) : 1;
  const speed = it.kind === 'weapon' ? 1 + clamp(heft * 0.25 - (balance - 85) / 600, -0.06, 0.05) : 1;
  const state = wearState(dur, maxDur);
  return { print: fp, metal: metal.name, hammer: fp ? hammerOf(fp.h).name : null, profile: fp && it.kind === 'weapon' ? PROFILES[fp.p].name : null,
    sharp, balance, tough, kg: Math.round(kg * 100) / 100, stress, dur, maxDur, rep, power: power * state.power, speed, state, why };
}

// ---------- wear ----------
// A piece's state by the wear left: worn pieces hit softer, and a broken one can't be used
export function wearState(dur, maxDur) {
  const r = maxDur ? dur / maxDur : 1;
  if (dur <= 0) return { id: 'broken', name: 'Broken', power: 0, color: '#e0584a' };
  if (r < 0.3) return { id: 'worn', name: 'Badly worn', power: 0.8 + (0.2 * r) / 0.3, color: '#e0a04a' };
  if (r < 0.6) return { id: 'used', name: 'Worn', power: 1, color: '#d9d2c0' };
  return { id: 'good', name: 'In good order', power: 1, color: '#8fd47a' };
}
// One blow struck (a weapon) or taken (armour): the wear it costs, by chance. Hard blows (`hard`:
// a skill, a block, a big foe) cost more; a tough piece shrugs most of it off; a strained one can chip.
export function wearFrom(it, e, hard = false, rand = Math.random) {
  const a = attributes(it, e);
  let cost = rand() < (hard ? 0.5 : 0.22) * (1.4 - a.tough / 100) ? 1 : 0;
  if (a.stress && rand() < Math.min(0.05, a.stress / 600)) cost += 3; // a chip off a strained edge
  return { dur: Math.max(0, a.dur - cost), cost, before: a };
}
// Mending: what it costs (in Copper, at a smith) and what the piece is like after
export const repairPrice = (it, a) => Math.max(5, Math.round((a.maxDur - a.dur) * (2 + (it.rank || 0) * 1.5)));
export const repairMetal = (it) => (METALS[it.ore] ? it.ore : 'iron_ore');

// ---------- the look ----------
// What it takes to draw one forged copy as it is, in a short code other players' games get with the
// body (presence): the 12 slices as hammered (two base-36 letters each), the profile, the make, the
// hammer (its rough face shows as a wavier edge), cracks (0-9), wear (0 sharp .. 9 broken) and the
// forging's own number (so two copies hammered alike still differ a little). Shop pieces have none.
const HAMMER_IDS = Object.keys(HAMMERS);
export const LOOK_RE = /^[0-9a-z]{29,36}$/;
export function lookCode(it, e) {
  if (!it || it.kind !== 'weapon') return null;
  const fp = printFor(it, e);
  if (!fp) return null;
  const a = attributes(it, e);
  const wear = Math.round((1 - a.dur / Math.max(1, a.maxDur)) * 9);
  const seed = (fp.n || hashSeed(e?.uid || it.id)) % 2 ** 31;
  return fp.s.map((v) => v.toString(36).padStart(2, '0')).join('') + fp.p + (fp.w + 1) + Math.max(0, HAMMER_IDS.indexOf(fp.h)) + Math.min(9, fp.k) + clamp(wear, 0, 9) + seed.toString(36);
}
const hashSeed = (s) => hash(s) % 2 ** 31;
// the code read back: null if it isn't one
export function readLook(code) {
  if (typeof code !== 'string' || !LOOK_RE.test(code)) return null;
  const s = [];
  for (let i = 0; i < SEGMENTS; i++) s.push(clamp(parseInt(code.slice(i * 2, i * 2 + 2), 36), 0, 100));
  const d = code.slice(SEGMENTS * 2).split('').map((c) => parseInt(c, 36));
  if (d.slice(0, 5).some((x) => !(x >= 0 && x <= 9))) return null;
  const [p, w1, h, k, wear] = d;
  return { s, p: clamp(p, 0, PROFILES.length - 1), w: clamp(w1 - 1, -1, 1), h: HAMMER_IDS[h] || 'iron_hammer', k, wear, seed: parseInt(code.slice(SEGMENTS * 2 + 5), 36) || 1 };
}
