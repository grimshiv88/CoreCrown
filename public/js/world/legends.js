// The Living Legends' workshops (see data/smiths.mjs): a stone forge high in the far mountains of
// five lands, with the Legend at the anvil and their famous works on stands under the eaves.
// Each is built when you come within a couple of kilometres (its chimney smoke and forge glow show
// from far off) and taken down when you go; the stone, timber and stands are merged into a few
// meshes, and only the fire's light and the Legend move.
import * as THREE from 'three';
import { heightAt } from '../data/world-layout.mjs';
import { legendSpots } from '../data/smiths.mjs';
import { mergeStill } from './merge.js';
import { GlowLight } from './lightpool.js';
import { textTexture } from './spawn.js';
import { buildCharacter, animateCharacter, bodyHeight } from '../characters/model.js';
import { lazyCharacter, isShown } from '../characters/crowd.js';
import { weaponModel } from '../characters/gear.js';
import { ITEMS } from '../data/items.mjs';

const BUILD_AT = 2200, DROP_AT = 2600;
export const FOUND_AT = 40;   // you have found a workshop once you are this close
const TALK_AT = 3.2;          // how close to the Legend to talk

const M = new Map();
const mat = (color, r = 0.9, m = 0) => { const k = `${color}${r}${m}`; if (!M.has(k)) M.set(k, new THREE.MeshStandardMaterial({ color, roughness: r, metalness: m })); return M.get(k); };
const glowMat = (color, k) => { const key = `g${color}${k}`; if (!M.has(key)) M.set(key, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.5 })); return M.get(key); };
// each land's own stone and roof, so the five workshops don't look alike
const LOOKS = {
  heart: { stone: '#8e8a80', dark: '#5e5a52', roof: '#5a3a26', timber: '#6a4a30' },
  peaks: { stone: '#4e4644', dark: '#2e2828', roof: '#3a2622', timber: '#4a3226' },
  frost: { stone: '#a9b4bc', dark: '#6c7882', roof: '#3e4c5a', timber: '#5a4a3c' },
  warrens: { stone: '#a0604a', dark: '#6a3a2c', roof: '#5a3226', timber: '#5c3e2a' },
  sun: { stone: '#c8a878', dark: '#8e7450', roof: '#9a6a3a', timber: '#7a5432' },
};

function buildWorkshop(L) {
  const g = new THREE.Group(), still = new THREE.Group(), solid = [];
  const look = LOOKS[L.region] || LOOKS.heart;
  // its floor: level with the highest of a few points round it, so it never floats and the low side
  // stands on a stone footing
  let top = -Infinity, low = Infinity;
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, r = i % 2 ? 7 : 4; const h = heightAt(L.x + Math.cos(a) * r, L.z + Math.sin(a) * r); top = Math.max(top, h); low = Math.min(low, h); }
  top = Math.max(top, heightAt(L.x, L.z));
  const F = top + 0.15;
  // (the workshop faces south-east by default, turned a little for each Legend)
  const rot = 2.4 + L.id.length * 0.37;
  g.position.set(L.x, F, L.z);
  g.rotation.y = rot;
  const box = (m, x, y, z, w, h, d, ry = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y + h / 2, z); o.rotation.y = ry; o.castShadow = true; o.receiveShadow = true; still.add(o); return o; };
  const cyl = (m, x, y, z, r0, r1, h, n = 8) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, n), m); o.position.set(x, y + h / 2, z); o.castShadow = true; still.add(o); return o; };
  const c = Math.cos(rot), s = Math.sin(rot);
  const world = (x, z) => ({ x: L.x + x * c + z * s, z: L.z - x * s + z * c });
  const hard = (x, z, r, h = 4, y = 0) => { const w = world(x, z); solid.push({ x: w.x, z: w.z, r, kind: 'wall', built: true, y: F + y - 0.2, height: h }); };
  const wallLine = (x0, z0, x1, z1, h) => { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.8)); for (let i = 0; i <= n; i++) hard(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n, 0.45, h); };
  const stone = mat(look.stone), dark = mat(look.dark), roof = mat(look.roof, 0.85), timber = mat(look.timber, 0.85), iron = mat('#3c3e44', 0.45, 0.8);

  // the footing: a stone platform down to the lowest ground under it
  const foot = F - low + 0.4;
  box(dark, 0, -foot, 0, 15, foot, 12);
  // the house: thick stone walls at the back, its door on the left, the forge open to the front
  const W = 9, D = 6, H = 4.2, bz = -2.5;
  box(stone, 0, 0, bz - D / 2, W, H, 0.7);
  box(stone, -W / 2, 0, bz, 0.7, H, D);
  box(stone, W / 2, 0, bz, 0.7, H, D);
  box(stone, -2.6, 0, bz + D / 2, 3.8, H, 0.7);
  box(stone, 2.9, 0, bz + D / 2, 3.2, H, 0.7);
  box(stone, 0.3, 2.6, bz + D / 2, 2.4, H - 2.6, 0.7); // over the door
  box(timber, 0.3, 0, bz + D / 2 + 0.05, 1.6, 2.5, 0.12); // the door
  wallLine(-W / 2, bz - D / 2, W / 2, bz - D / 2, H); wallLine(-W / 2, bz - D / 2, -W / 2, bz + D / 2, H); wallLine(W / 2, bz - D / 2, W / 2, bz + D / 2, H);
  wallLine(-W / 2, bz + D / 2, -0.6, bz + D / 2, H); wallLine(1.2, bz + D / 2, W / 2, bz + D / 2, H);
  // its roof: two slopes of slate or tile
  for (const side of [-1, 1]) {
    const o = box(roof, 0, H + 0.6, bz + side * 1.7, W + 1.2, 0.25, D / 2 + 1.1);
    o.rotation.x = side * 0.5;
  }
  box(stone, 0, H, bz - D / 2, W, 1.6, 0.6); box(stone, 0, H, bz + D / 2, W, 1.6, 0.6);
  // the chimney over the forge, with its glow at the top
  box(stone, 3.2, 0, bz - D / 2 - 0.2, 1.6, H + 3.4, 1.6);
  hard(3.2, bz - D / 2 - 0.2, 1, H + 3.4);
  // the lean-to in front: a timber roof on posts over the forge, the anvil and the stands
  for (const [px, pz] of [[-W / 2 + 0.3, 3.2], [W / 2 - 0.3, 3.2]]) { box(timber, px, 0, pz, 0.3, 3.2, 0.3); hard(px, pz, 0.3, 3.2); }
  const eave = box(roof, 0, 3.1, 1.6, W + 0.8, 0.18, 4);
  eave.rotation.x = -0.18;
  // the hearth against the house wall, a bed of coals, and the bellows beside it
  box(dark, 2.8, 0, bz + D / 2 + 0.9, 2.2, 1, 1.4); hard(2.8, bz + D / 2 + 0.9, 1.1, 1.2);
  const coals = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.9), glowMat('#ff6a1a', 2.2));
  coals.position.set(2.8, 1.02, bz + D / 2 + 0.9);
  g.add(coals);
  box(mat('#6a4a34', 0.95), 1.3, 0.5, bz + D / 2 + 0.9, 0.9, 0.35, 0.7);
  // the anvil on its stump, the quench trough, a rack of hammers and tongs
  cyl(timber, 0.4, 0, 1.4, 0.4, 0.45, 0.7, 10); hard(0.4, 1.4, 0.55, 1.1);
  box(iron, 0.4, 0.7, 1.4, 1.0, 0.32, 0.42); box(iron, 0.95, 0.82, 1.4, 0.35, 0.16, 0.24);
  box(dark, 2.8, 0, 2.4, 1.6, 0.7, 0.8); hard(2.8, 2.4, 0.8, 0.8);
  const water = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.05, 0.6), mat('#2a4a5a', 0.15, 0.2));
  water.position.set(2.8, 0.66, 2.4);
  still.add(water);
  box(timber, -0.8, 0, bz + D / 2 + 0.5, 1.6, 1.8, 0.1);
  for (let i = 0; i < 4; i++) box(iron, -1.4 + i * 0.4, 0.9, bz + D / 2 + 0.58, 0.06, 0.7, 0.06);
  // a sign over the lean-to with the workshop's name
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.68), new THREE.MeshBasicMaterial({ map: textTexture(L.shop, { board: true }) }));
  sign.position.set(0, 3.05, 3.62);
  sign.rotation.x = -0.18;
  g.add(sign);

  // the famous works, each upright on a stand of its own along the left of the lean-to
  const stands = L.works.map((w, i) => {
    const sx = -3.6 + i * 1.25, sz = 1.2 + (i % 2) * 0.5;
    box(timber, sx, 0, sz, 0.7, 0.9, 0.5); box(mat('#7a2a2a', 0.95), sx, 0.9, sz, 0.72, 0.05, 0.52);
    hard(sx, sz, 0.45, 1.6);
    const m = ITEMS[w.design] && weaponModel({ id: w.design, inl: w.inl || null }, Math.min(9, Math.max(0, w.rank - (ITEMS[w.design].rank || 0))));
    if (m) {
      const holder = new THREE.Group();
      holder.add(m);
      const b = new THREE.Box3().setFromObject(holder), size = b.getSize(new THREE.Vector3());
      // the longest side upright
      if (size.x >= size.y && size.x >= size.z) holder.rotation.z = Math.PI / 2;
      else if (size.z > size.y) holder.rotation.x = Math.PI / 2;
      const b2 = new THREE.Box3().setFromObject(holder), s2 = b2.getSize(new THREE.Vector3()), mid = b2.getCenter(new THREE.Vector3());
      const k = 1.25 / Math.max(s2.x, s2.y, s2.z, 0.01);
      const outer = new THREE.Group();
      outer.add(holder);
      holder.position.set(-mid.x, -b2.min.y, -mid.z);
      outer.scale.setScalar(k);
      outer.position.set(sx, 0.96, sz);
      outer.rotation.y = 0.5;
      outer.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      g.add(outer);
    }
    return { work: w, ...world(sx, sz + 0.6) };
  });
  mergeStill(still, { cell: 0 });
  g.add(still);
  // the fire's light, and a soft one over the stands
  const fire = new GlowLight('#ff8a3a', 26, 14, 1.4);
  fire.position.set(2.8, 1.8, bz + D / 2 + 1.4);
  g.add(fire);
  const lamp = new GlowLight('#ffd890', 10, 8, 1.6);
  lamp.position.set(-2.4, 2.6, 1.8);
  g.add(lamp);
  // the Legend at the anvil, turned to the yard
  const race = L.race;
  const keeper = lazyCharacter(() => buildCharacter({ race, form: 'humanoid', look: {} }), bodyHeight(race, 'humanoid'));
  keeper.position.set(0.4, 0, 2.6);
  g.add(keeper);
  hard(0.4, 2.6, 0.45, 2);
  const at = world(0.4, 2.6);
  return { group: g, solid, keeper, fire, coals, F, at: { ...at, y: F }, stands };
}

// `ctx`: { scene, colliders, onFound(legend) }
export function createLegends(ctx) {
  const list = legendSpots().map((L) => ({ L, built: null, found: false }));
  let near = null;
  return {
    list,
    // build each workshop when you come near, take it down when you are far
    update(x, z, t) {
      near = null;
      for (const q of list) {
        const d = Math.hypot(x - q.L.x, z - q.L.z);
        if (d < BUILD_AT && !q.built) { q.built = buildWorkshop(q.L); ctx.scene.add(q.built.group); ctx.colliders.add(q.built.solid); }
        else if (d > DROP_AT && q.built) { ctx.scene.remove(q.built.group); ctx.colliders.remove(q.built.solid); q.built = null; }
        if (!q.built || d > 120) continue;
        const b = q.built;
        if (isShown(b.keeper)) animateCharacter(b.keeper, t, 0);
        b.fire.intensity = 22 + Math.sin(t * 7.3) * 3 + Math.sin(t * 13.1) * 2;
        b.coals.material.emissiveIntensity = 2 + Math.sin(t * 5.1) * 0.3;
        if (d < FOUND_AT && !q.found) { q.found = true; ctx.onFound?.(q.L); }
        if (Math.hypot(x - b.at.x, z - b.at.z) < TALK_AT) near = q;
      }
    },
    // the Legend you are standing beside, if any
    near: () => near?.L || null,
    // tap targets [x, y, z, reach, use] (see tapUse in world.js)
    tapTargets(out, use) { for (const q of list) if (q.built) out.push([q.built.at.x, q.built.at.y + 1.4, q.built.at.z, TALK_AT + 1, () => use(q.L)]); },
    // where a Legend is, for the map and the rumours
    spot: (id) => list.find((q) => q.L.id === id)?.L || null,
  };
}
