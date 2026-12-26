// The Core Surgeon's clinic (data/boughtcore.mjs): a round pale-stone clinic high in the far northern
// peaks, with a glass dome over its surgery table, where a second element core can be fitted into a
// body for a very high price. Built when you come within a couple of kilometres and taken down when
// you go (like the Living Legends' workshops, legends.js); its stone is merged into a few meshes and
// only the core on the table and the Surgeon move.
import * as THREE from 'three';
import { heightAt, addClearing, addSafeZone } from '../data/world-layout.mjs';
import { SURGEON } from '../data/boughtcore.mjs';
import { mergeStill } from './merge.js';
import { GlowLight } from './lightpool.js';
import { textTexture } from './spawn.js';
import { buildCharacter, animateCharacter, bodyHeight } from '../characters/model.js';
import { lazyCharacter, isShown } from '../characters/crowd.js';

const BUILD_AT = 2200, DROP_AT = 2600;
const FOUND_AT = 40, TALK_AT = 3.2;
export const SURGEON_SAFE_R = 60;
const [SX, SZ] = SURGEON.at;
addClearing({ x: SX, z: SZ, r: 18 });
addSafeZone({ id: 'core_surgeon', name: SURGEON.shop, x: SX, z: SZ, r: SURGEON_SAFE_R });

const M = new Map();
const mat = (color, r = 0.9, m = 0) => { const k = `${color}${r}${m}`; if (!M.has(k)) M.set(k, new THREE.MeshStandardMaterial({ color, roughness: r, metalness: m })); return M.get(k); };
const glow = (color, k) => { const key = `g${color}${k}`; if (!M.has(key)) M.set(key, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.4 })); return M.get(key); };

function buildClinic() {
  const g = new THREE.Group(), still = new THREE.Group(), solid = [];
  let top = -Infinity, low = Infinity;
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, r = i % 2 ? 8 : 5; const h = heightAt(SX + Math.cos(a) * r, SZ + Math.sin(a) * r); top = Math.max(top, h); low = Math.min(low, h); }
  const F = Math.max(top, heightAt(SX, SZ)) + 0.15;
  const rot = 2.2;
  g.position.set(SX, F, SZ);
  g.rotation.y = rot;
  const c = Math.cos(rot), s = Math.sin(rot);
  const world = (x, z) => ({ x: SX + x * c + z * s, z: SZ - x * s + z * c });
  const hard = (x, z, r, h = 4) => { const w = world(x, z); solid.push({ x: w.x, z: w.z, r, kind: 'wall', built: true, y: F - 0.2, height: h }); };
  const box = (m, x, y, z, w, h, d) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y + h / 2, z); o.castShadow = true; o.receiveShadow = true; still.add(o); return o; };
  const cyl = (m, x, y, z, r0, r1, h, n = 16) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, n), m); o.position.set(x, y + h / 2, z); o.castShadow = true; o.receiveShadow = true; still.add(o); return o; };
  const stone = mat('#d8d4cc'), trim = mat('#8f8a80'), dark = mat('#5a5650'), steel = mat('#a8b0bc', 0.3, 0.9), wood = mat('#5a4636', 0.85);

  // the footing: a round stone platform down to the lowest ground, with steps at the front
  cyl(dark, 0, -(F - low + 0.4), 0, 8.6, 9, F - low + 0.4, 28);
  cyl(trim, 0, -0.05, 0, 8.4, 8.5, 0.12, 28);
  for (let i = 0; i < 3; i++) box(dark, 0, -0.3 * (i + 1), 8.6 + i * 0.5, 3.2, 0.3, 0.5);
  // the clinic: a ring of pale stone wall segments, open at the front for its doorway
  const R = 5.2, H = 3.6, N = 22;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.3) continue; // (the doorway, towards +z)
    const x = Math.cos(a) * R, z = Math.sin(a) * R;
    const seg = box(stone, x, 0, z, (2 * Math.PI * R) / N + 0.08, H, 0.6);
    seg.rotation.y = -a + Math.PI / 2;
    hard(x, z, 0.75, H);
    if (i % 3 === 0) { const p = box(trim, x * 1.04, 0, z * 1.04, 0.5, H + 0.2, 0.5); p.rotation.y = -a + Math.PI / 2; }
  }
  // the lintel over the doorway, and the sign on it
  box(trim, 0, H - 0.6, R, 2.6, 0.6, 0.7);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.62), new THREE.MeshBasicMaterial({ map: textTexture(SURGEON.shop, { board: true }) }));
  sign.position.set(0, H + 0.45, R + 0.4);
  g.add(sign);
  box(trim, 0, H, R, 3.6, 0.9, 0.3);
  // a stone cornice ring and a glass dome on a steel frame
  cyl(trim, 0, H, 0, R + 0.45, R + 0.45, 0.3, 28);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(R + 0.2, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#cfe8ff', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false }));
  dome.position.y = H + 0.3;
  g.add(dome);
  for (let i = 0; i < 8; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(R + 0.22, 0.05, 6, 24, Math.PI), steel);
    rib.rotation.y = (i / 8) * Math.PI; rib.position.y = H + 0.3;
    still.add(rib);
  }
  // inside: the surgery table under the dome, with its frame and the core held over it
  box(steel, 0, 0, -0.6, 2.4, 0.9, 1.0);
  box(mat('#e8eef4', 0.6), 0, 0.9, -0.6, 2.3, 0.08, 0.9);
  hard(0, -0.6, 1.2, 1.2);
  for (const sx of [-1, 1]) { box(steel, sx * 1.3, 0, -0.6, 0.12, 2.6, 0.12); }
  box(steel, 0, 2.5, -0.6, 2.72, 0.12, 0.12);
  // cabinets of glass phials round the back wall, and a lit bench of fine tools
  for (let i = -2; i <= 2; i++) {
    const a = Math.PI * 1.5 + i * 0.34, x = Math.cos(a) * (R - 0.9), z = Math.sin(a) * (R - 0.9);
    const cab = box(wood, x, 0, z, 1.0, 2.2, 0.5); cab.rotation.y = -a + Math.PI / 2;
    for (let k = 0; k < 3; k++) { const ph = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.22, 8), glow(['#7fd8ff', '#ff9a5a', '#a6ff8a', '#ffe27a', '#c9a6ff'][(i + 2 + k) % 5], 1.2)); ph.position.set(x * 0.97 + Math.cos(a + 1.57) * (k - 1) * 0.25, 1.5, z * 0.97 + Math.sin(a + 1.57) * (k - 1) * 0.25); g.add(ph); }
    hard(x, z, 0.6, 2.2);
  }
  box(dark, 3.0, 0, -2.6, 1.6, 0.95, 0.7); box(steel, 3.0, 0.95, -2.6, 1.5, 0.05, 0.6); hard(3.0, -2.6, 0.8, 1);
  mergeStill(still, { cell: 0 });
  g.add(still);
  // the core on the table: a slow turning crystal in a ring
  const core = new THREE.Group();
  core.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), glow('#8fd8ff', 2.4)));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.03, 8, 32), glow('#cfeaff', 1.6));
  ring.rotation.x = Math.PI / 2; core.add(ring);
  core.position.set(0, 1.7, -0.6);
  g.add(core);
  const light = new GlowLight('#9fd8ff', 16, 10, 1.6);
  light.position.set(0, 2.4, -0.6);
  g.add(light);
  // the Surgeon beside the table, turned to the door
  const keeper = lazyCharacter(() => buildCharacter({ race: SURGEON.race, form: 'humanoid', look: {} }), bodyHeight(SURGEON.race, 'humanoid'));
  keeper.position.set(1.6, 0, 0.6);
  keeper.rotation.y = 0.4;
  g.add(keeper);
  hard(1.6, 0.6, 0.45, 2);
  const at = world(1.6, 0.6);
  return { group: g, solid, keeper, core, light, at: { ...at, y: F } };
}

// `ctx`: { scene, colliders, onFound() }
export function createCoreSurgeon(ctx) {
  let built = null, found = false, near = false;
  return {
    update(x, z, t) {
      near = false;
      const d = Math.hypot(x - SX, z - SZ);
      if (d < BUILD_AT && !built) { built = buildClinic(); ctx.scene.add(built.group); ctx.colliders.add(built.solid); }
      else if (d > DROP_AT && built) { ctx.scene.remove(built.group); ctx.colliders.remove(built.solid); built = null; }
      if (!built || d > 120) return;
      if (isShown(built.keeper)) animateCharacter(built.keeper, t, 0);
      built.core.rotation.y = t * 0.8;
      built.core.position.y = 1.7 + Math.sin(t * 1.6) * 0.06;
      built.light.intensity = 14 + Math.sin(t * 2.3) * 2;
      if (d < FOUND_AT && !found) { found = true; ctx.onFound?.(SURGEON); }
      near = Math.hypot(x - built.at.x, z - built.at.z) < TALK_AT;
    },
    near: () => (near ? SURGEON : null),
    tapTargets(out, use) { if (built) out.push([built.at.x, built.at.y + 1.4, built.at.z, TALK_AT + 1, () => use(SURGEON)]); },
  };
}
