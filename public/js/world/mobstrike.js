// How monsters and wild animals strike when they attack. Each body has its own move: a goblin claws
// or punches, an ogre brings both fists down, a beastkin or lizardman bites, a slime slams into
// you, a serpent rears and darts, a drake bites or lashes its tail, a wolf lunges and snaps, a bear
// rears up and mauls. Every move winds up, lands, then recovers; the blow's damage comes at the
// moment it lands (creatures.js), so a hit is seen before it is felt and a roll in the wind-up
// dodges it.
// A monster with a weapon (data/mobweapons.mjs) swings it with the same moves, always from its
// weapon hand.
// Only a few joints are turned per striking monster each frame (no new meshes or materials).

import { ITEMS } from '../data/items.mjs';
import { poseModelBlow } from '../characters/glbmodel.js';

export const BLOW_TIME = 0.6;   // seconds from the wind-up back to rest
export const BLOW_LANDS = 0.45; // the share of the move when it lands

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const seg = (k, a, b) => ease((k - a) / (b - a));
const L = (a, b, w) => a + (b - a) * w;

// k (0 -> 1 through the move) -> [wind-up 0..1, strike 0..1, how far into it overall 0..1]
function phases(k) {
  const wind = seg(k, 0, BLOW_LANDS - 0.08) * (1 - seg(k, BLOW_LANDS - 0.08, BLOW_LANDS));
  const hit = seg(k, BLOW_LANDS - 0.1, BLOW_LANDS) * (1 - seg(k, 0.65, 1));
  return [wind, hit, Math.max(wind, hit)];
}
// how far forward the body is thrown (0..1): most at the moment the blow lands
export function blowShove(k) { return phases(k)[1]; }

const SNOUTED = new Set(['beastkin', 'lizardman', 'dragonewt']);
const THRUST = new Set(['dagger']);
// The move for this blow. `n` counts its blows, so some kinds take turns between two moves.
export function blowStyle(m, n = 0) {
  const a = m.kind.animal;
  if (a) return a.shape === 'quad' && a.len >= 1.8 ? 'maul' : 'bite';
  const rig = m.body.userData.rig;
  if (!rig) return 'none';
  if (rig.glb) return 'smash'; // (a body made in Blender: its own Attack, a two-handed blow)
  if (rig.slither) return 'strike';
  if (rig.body && rig.core && !rig.arms) return 'slam';
  if (rig.torso && !rig.arms) return rig.tail && n % 3 === 2 ? 'tail' : 'bite';
  if (!rig.arms?.length) return 'none';
  if (rig.race === 'giant' || (rig.race === 'goblin' && m.stage >= 4) || m.height > 2.6) return 'smash';
  if (SNOUTED.has(rig.race) && n % 3 === 2) return 'bite';
  // armed: a knife is thrust, anything else (a spear's blade too) brought down on you
  if (m.weapon) return THRUST.has(ITEMS[m.weapon]?.type) ? 'punch' : 'claw';
  if (SNOUTED.has(rig.race) || (rig.race === 'goblin' && m.stage <= 1 && rig.form === 'monster')) return 'claw';
  return 'punch';
}

// which arm throws this blow: they take turns, but one holding a weapon always strikes with it
// (a punch becomes a thrust, a claw a chop)
const hand = (m, b, rig) => (m.weapon && !rig.arms[0].lost ? 0 : b.n % rig.arms.length);

// Pose `m` partway (k) through its blow; call after the walk has posed it this frame. At k = 1
// every joint the walk doesn't set again is put back as it was.
export function poseBlow(m, b, k) {
  const [wind, hit, on] = phases(k);
  if (m.kind.animal) { poseAnimal(m.body.userData.beast, b.style, wind, hit); return; }
  const rig = m.body.userData.rig;
  if (rig?.glb) { poseModelBlow(rig, k); return; } // (a body made in Blender plays its own Attack)
  if (!rig || (rig.arms && !rig.legs?.[0]?.knee)) return; // (the walk sets these joints again each frame)
  const H = rig.root.userData.height || 1.7;
  switch (b.style) {
    case 'punch': {
      // a jab: the fist drawn back, the shoulder turned, then thrown straight out; the other fist guards
      const i = hand(m, b, rig), arm = rig.arms[i], off = rig.arms[1 - i];
      const turn = i ? 1 : -1;
      arm.shoulder.rotation.x = L(L(arm.shoulder.rotation.x, 0.35, wind), -1.5, hit);
      arm.elbow.rotation.x = L(L(arm.elbow.rotation.x, -1.7, wind), -0.1, hit);
      if (off) { off.shoulder.rotation.x = L(off.shoulder.rotation.x, -0.7, on); off.elbow.rotation.x = L(off.elbow.rotation.x, -1.7, on); }
      if (rig.spine) { rig.spine.rotation.y += -turn * 0.35 * wind + turn * 0.4 * hit; rig.spine.rotation.x += 0.12 * hit; }
      break;
    }
    case 'claw': {
      // a claw raised high and out, then raked down and across
      const i = hand(m, b, rig), arm = rig.arms[i];
      arm.shoulder.rotation.x = L(L(arm.shoulder.rotation.x, -2.3, wind), -0.5, hit);
      arm.shoulder.rotation.z = L(L(arm.shoulder.rotation.z, arm.side * 0.65, wind), -arm.side * 0.35, hit);
      arm.elbow.rotation.x = L(L(arm.elbow.rotation.x, -1.0, wind), -0.25, hit);
      if (rig.spine) { rig.spine.rotation.x += -0.12 * wind + 0.3 * hit; rig.spine.rotation.y += (i ? 1 : -1) * (0.3 * hit - 0.25 * wind); }
      if (rig.head) rig.head.rotation.x -= 0.15 * hit; // (eyes stay on its prey)
      break;
    }
    case 'smash': {
      // both fists lifted overhead, the body arched back, then brought down hard with the knees giving
      for (const arm of rig.arms) {
        arm.shoulder.rotation.x = L(L(arm.shoulder.rotation.x, -2.7, wind), -1.2, hit);
        arm.shoulder.rotation.z = L(arm.shoulder.rotation.z, -arm.side * 0.15, on);
        arm.elbow.rotation.x = L(L(arm.elbow.rotation.x, -1.2, wind), -0.1, hit);
      }
      if (rig.spine) rig.spine.rotation.x += -0.22 * wind + 0.45 * hit;
      if (rig.head) rig.head.rotation.x -= 0.25 * hit;
      for (const l of rig.legs || []) if (l.knee) l.knee.rotation.x += 0.45 * hit;
      if (rig.hips) rig.hips.position.y -= H * 0.04 * hit;
      break;
    }
    case 'bite': {
      if (rig.torso && !rig.arms) {
        // on all fours: the front reared up, then the head driven down into the bite
        rig.torso0 ??= rig.torso.rotation.x;
        rig.torso.rotation.x = rig.torso0 - 0.22 * wind + 0.14 * hit;
        if (rig.head) rig.head.rotation.x += -0.35 * wind + 0.45 * hit;
        for (const l of rig.legs) if (l.front) l.hip.rotation.x += -0.5 * wind + 0.2 * hit;
        break;
      }
      // on two legs: the head thrown back, then the jaws driven forward, hands grabbing ahead
      if (rig.spine) rig.spine.rotation.x += -0.15 * wind + 0.45 * hit;
      if (rig.head) rig.head.rotation.x += -0.4 * wind + 0.35 * hit;
      for (const arm of rig.arms) { arm.shoulder.rotation.x = L(arm.shoulder.rotation.x, -1.0, on); arm.elbow.rotation.x = L(arm.elbow.rotation.x, -0.7, on); }
      break;
    }
    case 'tail': {
      // it swings side-on, then its tail lashes round at you
      m.body.rotation.y += L(L(0, 1.5, seg(k, 0, BLOW_LANDS - 0.1)), -0.3, seg(k, BLOW_LANDS - 0.1, BLOW_LANDS)) * (1 - seg(k, 0.65, 1));
      const parts = rig.tail.userData.parts;
      for (let j = 0; j < parts.length; j++) parts[j].rotation.y += -0.18 * wind + 0.32 * hit;
      break;
    }
    case 'slam': {
      // a slime squashes down, then springs forward stretched out
      rig.root.scale.set(1 + 0.2 * wind - 0.12 * hit, 1 - 0.28 * wind + 0.25 * hit, 1 + 0.2 * wind - 0.12 * hit);
      rig.root.position.y += H * 0.35 * hit;
      rig.root.position.z = H * 0.45 * hit;
      break;
    }
    case 'strike': {
      // a serpent's head reared up and back, then darting forward and down
      const h = rig.head, r = rig.headR;
      rig.head0 ??= { y: h.position.y, z: h.position.z, x: h.rotation.x };
      h.position.y = rig.head0.y + r * (1.0 * wind - 0.3 * hit);
      h.position.z = rig.head0.z + r * (-0.6 * wind + 1.1 * hit);
      h.rotation.x = rig.head0.x - 0.55 * wind + 0.45 * hit;
      break;
    }
  }
}

// a wild animal (animalbody.js): a snapping lunge, or a bear rearing up to maul
function poseAnimal(p, style, wind, hit) {
  if (!p || p.dying || p.hop) return;
  if (style === 'maul') {
    // up on its hind legs, forepaws raised, then crashing down onto you
    const rear = 0.75 * wind - 0.1 * hit;
    p.pose.rotation.x = -rear;
    p.pose.position.y = Math.max(0, rear) * p.torsoY * 0.55;
    for (const l of p.legs) if (l.front) { l.hip.rotation.x = -1.1 * wind + 0.3 * hit; l.knee.rotation.x = 0.9 * wind; }
    p.neck.rotation.x += -0.3 * wind + 0.35 * hit;
    return;
  }
  // crouched back on its haunches, then thrown forward with the jaws snapping
  p.pose.rotation.x = -0.08 * wind + 0.12 * hit;
  p.body.position.y -= p.legLen * 0.12 * wind;
  p.neck.rotation.x += -0.4 * wind + 0.5 * hit;
  for (const l of p.legs) {
    if (l.front) l.hip.rotation.x += -0.55 * hit;
    else { l.hip.rotation.x += 0.35 * wind; l.knee.rotation.x += 0.3 * wind; }
  }
}
