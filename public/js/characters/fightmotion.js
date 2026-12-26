// How a fighter's body moves in a fight, beyond the blows themselves (moves.js, world.js):
//
// Guard: held up (the Guard key) a shield is raised across the chest with its face to the foe, a
//   blade is held crosswise before the face with the other hand braced behind it, and bare fists
//   come up before the face. The knees give a little and the body leans into it. A blow that
//   meets the guard knocks it back towards the chest (the recoil), and the guard settles again.
//   Raised just as a blow lands (PARRY_WINDOW) it is a parry: the blow is turned aside and the
//   foe is thrown off balance.
// Flinch: struck, the body jolts back from the blow: the chest and head snap back, the arms are
//   flung out a little and the knees give, then it gathers itself again. Bodies without arms
//   (beasts on four legs, serpents, slimes) jolt their own way.
// Swing trail: a pale streak follows the edge of a blade through a swing and fades behind it.
//
// Everything here only turns a few joints that the walk (model.js) sets again each frame, so it
// is called after the walk and needs no undoing; the few joints the walk leaves alone are put
// back here when the move ends. No new meshes or materials per body (the trail is one mesh).
import * as THREE from 'three';
import { poseModelFlinch } from './glbmodel.js';

const L = THREE.MathUtils.lerp;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const jointed = (rig) => !!(rig?.arms?.length && rig.legs?.[0]?.knee);

// ---------- guard ----------
export const GUARD_RAISE = 0.14;   // seconds to bring the guard up
export const GUARD_DROP = 0.18;    // ...and to let it down
export const PARRY_WINDOW = 0.25;  // a guard raised this soon before a blow lands parries it
export const GUARD_PACE = 0.45;    // walking speed while guarding, as a share of a walk
export const GUARD_ARC = 1.4;      // radians either side of straight ahead the guard covers (80°)
export const RECOIL_TIME = 0.28;   // a blow on the guard knocks it back for this long
export const GUARD_BROKEN = 1.2;   // seconds you can't guard after it is broken (out of stamina)
// how much of a blow each guard stops, and the stamina a blocked blow costs
export const GUARD = {
  shield: { stops: 0.8, breath: 0.5, cost: 12 },
  weapon: { stops: 0.6, breath: 0, cost: 16 },
  fists: { stops: 0.35, breath: 0, cost: 20 },
};
// what you guard with: a shield on the arm first, then a weapon in hand (not a bow), else fists
export function guardKind(worn = {}, sheathed = false) {
  if (worn.shield) return 'shield';
  const w = worn.weapon;
  if (w && !sheathed && w.type !== 'bow') return 'weapon';
  return 'fists';
}
// whether a foe at (fx, fz) is in front of a guard at (x, z) facing `heading`
export function guardFaces(heading, x, z, fx, fz) {
  if (Math.hypot(fx - x, fz - z) < 0.05) return true;
  let d = Math.atan2(fx - x, fz - z) - heading;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  return Math.abs(d) <= GUARD_ARC;
}

// The guard's [shoulder x, shoulder y, shoulder z, elbow x] for each arm. arms[0] is the weapon
// arm (the right), arms[1] the shield arm (the left); y and z are mirrored by the arm's side.
const GUARD_POSE = {
  //            weapon arm                    other arm
  // a shield across the chest, its face to the foe and its rim under the eyes; the blade kept
  // upright at the side, ready to cut back
  shield: [[-0.55, 0, 0.05, -1.25], [-0.55, 1.5, 0.55, -1.75]],
  // a high guard: the blade held level just above the eyes, the other hand braced under the fist
  weapon: [[-1.75, 1.2, 0.3, -1.25], [-1.45, 0.8, 0.25, -1.75]],
  // bare fists: forearms up and crossed before the chest, fists under the chin
  fists: [[-0.6, 0.55, 0.15, -2.1], [-0.7, 0.55, 0.15, -2.15]],
};
// Pose the guard: `up` 0..1 how far it is raised, `recoil` 0..1 a blow knocking it back.
// Call after the walk each frame while up > 0, and once more with up = 0 when it is down (to
// put back the shoulder's turn, which the walk leaves alone).
export function poseGuard(rig, kind, up, recoil = 0) {
  if (!jointed(rig)) return;
  rig.guarded = true;
  const u = ease(up), r = Math.sin(clamp01(recoil) * Math.PI) * u;
  const P = Array.isArray(kind) ? kind : GUARD_POSE[kind] || GUARD_POSE.fists;
  rig.arms.forEach((arm, i) => {
    const p = P[Math.min(i, 1)], s = arm.side > 0 ? 1 : -1;
    arm.shoulder.rotation.x = L(arm.shoulder.rotation.x, p[0] + r * 0.35, u);
    arm.shoulder.rotation.y = s * -p[1] * u;
    arm.shoulder.rotation.z = L(arm.shoulder.rotation.z, s * p[2], u);
    if (arm.elbow) arm.elbow.rotation.x = L(arm.elbow.rotation.x, p[3] - r * 0.3, u);
  });
  // knees give, the body leans in (and is rocked back by a blow on the guard)
  const H = rig.H || rig.root.userData.height || 1.7;
  for (const leg of rig.legs) { leg.hip.rotation.x -= 0.16 * u; leg.knee.rotation.x += 0.3 * u; }
  if (rig.hips) rig.hips.position.y -= H * 0.022 * u;
  if (rig.spine) rig.spine.rotation.x += 0.1 * u - 0.22 * r;
  if (rig.head) rig.head.rotation.x += 0.06 * u - 0.12 * r; // chin down behind it
}

// ---------- flinch ----------
export const FLINCH_TIME = 0.34;
// how hard the body is thrown at k (0..1 through the flinch): a quick snap, then easing back
// with a little sway past rest
export function flinchCurve(k) {
  if (k <= 0 || k >= 1) return 0;
  if (k < 0.16) return ease(k / 0.16);
  const q = (k - 0.16) / 0.84;
  return Math.cos(q * Math.PI * 1.35) * (1 - q) ** 1.5;
}
// Throw the body back from a blow: `k` 0..1 through the flinch, `s` how hard (1 a plain blow,
// up to 2 for a crushing one), `side` -1..1 which way the blow came from across the body.
export function poseFlinch(rig, k, s = 1, side = 0) {
  const a = flinchCurve(k) * Math.min(2, s);
  if (!a || !rig) return;
  if (rig.glb) { poseModelFlinch(rig, a); return; }
  if (jointed(rig)) {
    const H = rig.H || rig.root.userData.height || 1.7;
    if (rig.spine) { rig.spine.rotation.x -= 0.2 * a; rig.spine.rotation.y += 0.18 * a * side; }
    if (rig.head) rig.head.rotation.x -= 0.24 * a;
    for (const arm of rig.arms) {
      arm.shoulder.rotation.x += 0.28 * a;
      arm.shoulder.rotation.z += (arm.side > 0 ? 1 : -1) * 0.07 * a;
      if (arm.elbow) arm.elbow.rotation.x -= 0.3 * a;
    }
    for (const leg of rig.legs) { leg.hip.rotation.x -= 0.12 * a; leg.knee.rotation.x += 0.28 * a; }
    if (rig.hips) rig.hips.position.y -= H * 0.02 * Math.max(0, a);
    return;
  }
  // a beast on four legs: the head is thrown up and back (the walk sets it again each frame;
  // a serpent's it does not, so a serpent only shudders: see creatures.js)
  if (rig.head && rig.torso && rig.legs) rig.head.rotation.x -= 0.35 * a;
  // a slime is squashed by it, and bulges back out
  if (rig.body && rig.core) rig.body.scale.set(rig.body.scale.x * (1 + 0.18 * a), rig.body.scale.y * (1 - 0.22 * a), rig.body.scale.z * (1 + 0.18 * a));
}

// ---------- swing trail ----------
// One streak for a blade: `sample(weapon, t)` while it is swinging, `tick(dt)` every frame.
// The streak is a ribbon between the blade's middle and its point at the last few moments,
// brightest at the newest and fading to nothing at the oldest; it fades away soon after the
// swing ends. One mesh, one draw call, nothing new made per swing.
const TRAIL_N = 16;
const TRAIL_LIFE = 0.16; // seconds a point of the streak lasts
export function createSwingTrail(scene) {
  const pos = new Float32Array(TRAIL_N * 2 * 3), col = new Float32Array(TRAIL_N * 2 * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const idx = [];
  for (let i = 0; i < TRAIL_N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  geo.setIndex(idx);
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 2;
  scene.add(mesh);
  const pts = []; // newest first: { a: Vector3, b: Vector3, age }
  const tint = new THREE.Color('#dfe9ff');
  const va = new THREE.Vector3(), vb = new THREE.Vector3();
  // where along the weapon's own length (its +z: see gear.js) the streak runs, measured once
  function span(w) {
    if (w.userData.trailSpan) return w.userData.trailSpan;
    let zMax = 0;
    w.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(w.matrixWorld).invert(), box = new THREE.Box3();
    w.traverse((o) => {
      if (!o.isMesh) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      box.copy(o.geometry.boundingBox).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      zMax = Math.max(zMax, box.max.z);
    });
    return (w.userData.trailSpan = [zMax * 0.42, zMax]);
  }
  return {
    // the weapon model (a child of the hand) at this moment of the swing; `color` for a magic edge
    sample(w, color = null) {
      if (!w) return;
      const [z0, z1] = span(w);
      if (z1 <= 0.05) return;
      va.set(0, 0, z0).applyMatrix4(w.matrixWorld);
      vb.set(0, 0, z1).applyMatrix4(w.matrixWorld);
      const last = pts[0];
      if (last && last.b.distanceToSquared(vb) < 0.0004) return; // (not moved: no new point)
      const p = pts.length >= TRAIL_N ? pts.pop() : { a: new THREE.Vector3(), b: new THREE.Vector3(), age: 0 };
      p.a.copy(va); p.b.copy(vb); p.age = 0;
      pts.unshift(p);
      if (color) tint.set(color); else tint.set('#dfe9ff');
      mesh.visible = true;
    },
    tick(dt) {
      if (!mesh.visible) return;
      for (let i = pts.length - 1; i >= 0; i--) { pts[i].age += dt; if (pts[i].age > TRAIL_LIFE) pts.pop(); else break; }
      if (pts.length < 2) { mesh.visible = false; pts.length = 0; return; }
      for (let i = 0; i < TRAIL_N; i++) {
        const p = pts[Math.min(i, pts.length - 1)];
        const fade = i < pts.length ? (1 - p.age / TRAIL_LIFE) * (1 - i / pts.length) : 0;
        const j = i * 6;
        pos[j] = p.a.x; pos[j + 1] = p.a.y; pos[j + 2] = p.a.z;
        pos[j + 3] = p.b.x; pos[j + 4] = p.b.y; pos[j + 5] = p.b.z;
        // the edge (the point's side) brighter than the inner side
        const e = fade * 0.75, m = fade * 0.18;
        col[j] = tint.r * m; col[j + 1] = tint.g * m; col[j + 2] = tint.b * m;
        col[j + 3] = tint.r * e; col[j + 4] = tint.g * e; col[j + 5] = tint.b * e;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
    },
    clear() { pts.length = 0; mesh.visible = false; },
    dispose() { scene.remove(mesh); geo.dispose(); mat.dispose(); },
  };
}
// the weapon model in a body's weapon hand, if any (see gear.js holdWeapon)
export function weaponIn(rig) {
  const hand = rig?.arms?.[0]?.hand;
  if (!hand) return null;
  for (const c of hand.children) if (c.userData.weapon) return c;
  return null;
}
// the guard is fully down: put back the shoulders' turn (the walk leaves it alone)
export function endGuard(rig) {
  if (!rig?.guarded) return;
  rig.guarded = false;
  for (const a of rig.arms || []) a.shoulder.rotation.y = 0;
}
// what a body (yours or another player's) guards with, from the gear drawn on it
export function guardOf(rig) {
  const fore = rig?.fit?.arms?.[1]?.fore?.on;
  if (fore && fore.children.some((c) => c.userData.shield)) return 'shield';
  const w = weaponIn(rig);
  return w && w.userData.weapon !== 'bow' ? 'weapon' : 'fists';
}
