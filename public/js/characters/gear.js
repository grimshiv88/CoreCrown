// Draws equipped weapons on a character built by model.js, and hands the armour to armour.js.
import * as THREE from 'three';
import { ITEMS } from '../data/items.mjs';
import { wearArmour } from './armour.js';
import { bakeCharacter } from './crowd.js';
import { forgeWeapon, hasDesign } from './weaponforge.js';
import { loadGlb, modelDetailSharp } from './glbmodel.js';
import { featureOn } from '../features.mjs';
import { bladeLook, shapeBlade } from './bladeshape.js';
import { lookCode } from '../data/forgeprint.mjs';

const cache = new Map();
function mat(color, metal, props) {
  const k = `${color}|${metal}`;
  if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial(props || { color, roughness: metal ? 0.3 : 0.85, metalness: metal ? 0.85 : 0 }));
  return cache.get(k);
}
const mesh = (geo, m, setup) => {
  const o = new THREE.Mesh(geo, m);
  o.castShadow = true;
  setup?.(o);
  return o;
};

// ---------- weapons ----------
// Metals and woods, shaded for the world's sky reflections
const METALS = {
  steel: ['#d6dbe2', 1, 0.22], iron: ['#9ea4ac', 1, 0.38], rust: ['#8a5636', 0.55, 0.75], dark: ['#2c3038', 1, 0.3],
  gold: ['#e0b85a', 1, 0.25], bone: ['#e6dcc2', 0, 0.45], leather: ['#3a2418', 0, 0.8], wood: ['#6b4a2e', 0, 0.75],
  darkwood: ['#3e2a1c', 0, 0.7], cloth: ['#7a2a22', 0, 0.9],
  copper: ['#c0703a', 1, 0.35], diamond: ['#e8f6ff', 0.6, 0.05], orichalcum: ['#e0783a', 1, 0.2],
};
// a piece made of another metal (copper, diamond, orichalcum) draws its steel parts in that metal
let swap = null;
// a weapon its smith inlaid with silver, gold or an island stone (an INLAYS id), while it is being drawn
let inlay = null, inlaid = false;
// inlay metal catches the light a little more than the steel round it, so it reads in the hand
const INLAY_COLORS = { silver: '#eef2f8', gold: '#f2c24a', emberglass: '#ff3a1a', rime_crystal: '#9ae8ff', bog_amber: '#ffb028', fire_opal: '#ff7a2a' };
const inlayMat = () => mat(`inlay|${inlay}`, null, { color: INLAY_COLORS[inlay], emissive: INLAY_COLORS[inlay], emissiveIntensity: 0.35, metalness: 1, roughness: 0.2 });
function metal(name, plus = 0) {
  if (swap && (name === 'steel' || name === 'iron' || name === 'rust')) name = swap;
  const [color, metalness, roughness] = METALS[name];
  const c = new THREE.Color(color);
  if (plus >= 5 && metalness > 0.5 && name !== 'gold') c.lerp(new THREE.Color('#f2dc9a'), 0.25);
  return mat(`#${c.getHexString()}|${metalness}|${roughness}`, null, { color: c, metalness, roughness });
}
function glow(color, strength = 2) {
  return mat(`glow|${color}|${strength}`, null, { color, emissive: color, emissiveIntensity: strength, roughness: 0.15, metalness: 0.1 });
}

// A blade outline (x across, y along) extruded with a bevelled edge, laid along +z
function blade(len, width, m, { tip = 0.16, taper = 0.85, curve = 0, notch = 0, thick = 0.006, single = false } = {}) {
  const s = new THREE.Shape();
  const bend = (y) => curve * (y / len) ** 2;
  const steps = 8;
  const left = [], right = [];
  for (let i = 0; i <= steps; i++) {
    const y = (len * (1 - tip)) * (i / steps);
    const w = width / 2 * (1 - (1 - taper) * (i / steps));
    const jag = notch && i > 0 && i < steps && i % 2 ? notch : 0;
    left.push([-w + bend(y) - jag, y]);
    right.push([(single ? w * 0.35 : w) + bend(y) + jag * 0.5, y]);
  }
  s.moveTo(...left[0]);
  for (const p of left.slice(1)) s.lineTo(...p);
  s.quadraticCurveTo(-width * 0.2 + bend(len * 0.96), len * 0.96, bend(len), len);
  s.quadraticCurveTo(width * 0.3 + bend(len * 0.92), len * 0.92, ...right[steps]);
  for (const p of right.slice(0, -1).reverse()) s.lineTo(...p);
  const geo = new THREE.ExtrudeGeometry(s, { depth: thick * 0.4, bevelEnabled: true, bevelThickness: thick, bevelSize: Math.min(width * 0.18, 0.012), bevelSegments: 2, curveSegments: 6 });
  geo.translate(0, 0, -thick * 0.2);
  return mesh(geo, m, (o) => { o.rotation.x = Math.PI / 2; });
}
// A straight groove down the middle of each face of a blade
// (on an inlaid blade the groove is filled with the inlay's metal)
function fuller(len, width, at, depth) {
  const g = new THREE.Group();
  if (inlay) inlaid = true;
  for (const side of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(width, 0.0015, len), inlay ? inlayMat() : metal('dark'), (o) => { o.position.set(0, side * depth, at + len / 2); }));
  return g;
}
// A leather-wrapped grip from z=-len to 0 with ridges where the strap crosses
function grip(len, r, m = metal('leather')) {
  const pts = [];
  const n = Math.round(len / 0.018);
  for (let i = 0; i <= n; i++) pts.push(new THREE.Vector2(r * (i % 2 ? 1.12 : 0.96), (i / n) * len));
  return mesh(new THREE.LatheGeometry(pts, 10), m, (o) => { o.rotation.x = Math.PI / 2; o.position.z = -len; });
}
const pommel = (z, r, m) => mesh(new THREE.SphereGeometry(r, 14, 10), m, (o) => { o.position.z = z; o.scale.z = 0.8; });
function guard(width, m, { wing = 0, gem = null } = {}) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(width, 0.022, 0.03), m));
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.SphereGeometry(0.016, 10, 8), m, (o) => { o.position.set(s * width / 2, 0, wing * 0.4); }));
    if (wing) g.add(mesh(new THREE.ConeGeometry(0.012, wing, 6), m, (o) => { o.position.set(s * width / 2, 0, wing * 0.2 + 0.01); o.rotation.x = Math.PI / 2; }));
  }
  if (gem) g.add(mesh(new THREE.OctahedronGeometry(0.02, 0), glow(gem, 1.2), (o) => { o.scale.set(1, 0.6, 1.3); }));
  return g;
}
function haft(len, r, m, from = -0.15) {
  return mesh(new THREE.CylinderGeometry(r * 0.9, r, len, 10), m, (o) => { o.rotation.x = Math.PI / 2; o.position.z = from + len / 2; });
}
// An axe head on the haft at z, facing +x; double gives a second blade
function axeHead(z, size, m, { double = false, beard = 0.4 } = {}) {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(0, -size * 0.18);
  s.lineTo(size * 0.55, -size * 0.3 - size * beard * 0.5);
  s.quadraticCurveTo(size * 0.82, 0, size * 0.55, size * 0.42);
  s.lineTo(0, size * 0.2);
  s.lineTo(0, -size * 0.18);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 2 });
  geo.translate(0, 0, -0.003);
  // the flat of the blade faces the same way as a sword's
  for (const side of double ? [1, -1] : [1]) {
    g.add(mesh(geo, m, (o) => { o.rotation.x = Math.PI / 2; o.scale.x = side; o.position.z = -size * 0.02; }));
  }
  g.add(mesh(new THREE.BoxGeometry(0.05, 0.05, size * 0.45), m));
  if (!double) g.add(mesh(new THREE.BoxGeometry(0.06, 0.04, size * 0.16), m, (o) => { o.position.x = -0.05; }));
  g.position.z = z;
  // stand the blade up so its edge leads the swing (forward and down), not flat like a wall ornament
  g.rotation.z = -Math.PI / 2;
  return g;
}

// A bow: its two limbs along z (the grip at the fist), bending forward (+y here, away from the
// archer once it is held up), a taut string behind. `recurve` flicks the tips forward again.
function bow(len, bend, limb, wood, { recurve = 0, tips = null, string = '#e8e0c8', wrap = metal('leather') } = {}) {
  const g = new THREE.Group();
  const half = len / 2;
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const k = i / 16 * 2 - 1; // -1 .. 1 along the bow
    const a = Math.abs(k);
    pts.push(new THREE.Vector3(0, bend * (1 - a * a) - bend + recurve * Math.max(0, a - 0.75) * 4 * (a - 0.75) * 4 * 0.5, k * half));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  // thicker at the grip, thinner to the tips
  const geo = new THREE.TubeGeometry(curve, 32, limb, 7, false);
  const p = geo.attributes.position, centre = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i), t = Math.min(1, Math.abs(z) / half);
    const c = curve.getPoint(Math.min(1, Math.max(0, z / len + 0.5)), centre);
    const sc = 1.25 - t * 0.6;
    p.setXYZ(i, c.x + (p.getX(i) - c.x) * sc, c.y + (p.getY(i) - c.y) * sc * 0.75, z);
  }
  geo.computeVertexNormals();
  g.add(mesh(geo, wood));
  g.add(mesh(new THREE.CylinderGeometry(limb * 1.45, limb * 1.45, 0.11, 8), wrap, (o) => { o.rotation.x = Math.PI / 2; }));
  // the string, tip to tip, straight and taut
  const ends = [pts[0], pts[16]];
  const sLen = ends[0].distanceTo(ends[1]);
  g.add(mesh(new THREE.CylinderGeometry(0.0025, 0.0025, sLen, 4), mat(`string|${string}`, null, { color: string, roughness: 0.9 }), (o) => { o.rotation.x = Math.PI / 2; o.position.set(0, ends[0].y, 0); }));
  if (tips) for (const e of ends) g.add(mesh(new THREE.ConeGeometry(limb * 0.9, 0.05, 6), tips, (o) => { o.position.copy(e); o.rotation.x = e.z > 0 ? Math.PI / 2 : -Math.PI / 2; }));
  return g;
}

// A weapon model in the hand's space: the grip at the fist, the business end pointing forward (+z).
// `detailed`: false keeps the game's own model (the bag's pictures, monsters' shared weapons);
// otherwise a weapon remade in Blender takes its place once that has loaded (see below).
export function weaponModel(item, plus = 0, detailed = true) {
  const own = item.id || item.entry?.id;
  swap = item.metal || ITEMS[own]?.metal || null;
  inlay = item.entry?.inl || item.inl || null; inlaid = false;
  try {
    // every catalogue weapon has a design of its own (weaponforge.js); a piece made to order
    // looks like the design it was made from; the Artifacts and anything new fall back to the shapes below
    const design = [own, ITEMS[own]?.base, item.base].find((d) => d && hasDesign(d));
    const g = (design && forgeWeapon(design, plus, KIT)) || shapeWeapon(item, own, plus);
    // a forged sword or dagger is drawn as it was hammered (bladeshape.js): its own code from the bag,
    // or the one another player's game sent with their body
    const it = ITEMS[own], type = item.type || it?.type;
    const look = it && (type === 'sword' || type === 'dagger') ? bladeLook(it, item.look || (item.entry && lookCode(it, item.entry))) : null;
    if (look) g.traverse((o) => { if (o.userData.blade && o.geometry) shapeBlade(o.geometry, look); });
    if (inlay) addInlay(g, type);
    // its many small parts joined into a few meshes, one for each material
    const out = bakeCharacter(g);
    if (detailed) toBlender(out, [own, ITEMS[own]?.base, item.base].filter(Boolean), item, plus, look);
    return out;
  } finally { swap = null; inlay = null; }
}

// ---------- weapons remade in Blender ----------
// tools/swords builds them; public/models/items/index.json lists them (the website reads the same
// list). The game's own model shows at once and the Blender one replaces it inside the same group
// when it has come in: `<id>.glb` on Far view and Finest detail, `<id>-lean.glb` (smaller textures,
// half the triangles) on phones, Balanced and Battery saver. Off switch: ?off=swordmodels.
let blenderList = null;
const blenderIds = () => (blenderList ||= fetch('models/items/index.json')
  .then((r) => (r.ok ? r.json() : [])).then((a) => new Set(Array.isArray(a) ? a : [])).catch(() => new Set()));
function toBlender(out, ids, item, plus, look) {
  if (!featureOn('swordmodels')) return;
  const inl = item.entry?.inl || item.inl || null;
  blenderIds().then((have) => {
    const id = ids.find((d) => have.has(d));
    if (!id) return null;
    // a one-of-a-kind piece (a Legend's famous work) has its inlay and finish in its own model
    const bespoke = !ITEMS[id];
    return loadGlb(`models/items/${id}${modelDetailSharp() ? '' : '-lean'}.glb`).then((src) => {
      const m = src.clone();
      m.rotation.x = Math.PI / 2; // (the file's blade runs along +Y, the game's along +Z)
      const blade = m.getObjectByName('blade');
      if (blade?.isMesh) {
        // a forged copy's blade drawn as it was hammered, the same as on the game's own model
        if (look) {
          blade.geometry = shapeBlade(plainGeometry(blade), look);
        }
        // +5: a gold edge on the steel, as on the game's own models
        if (plus >= 5 && !bespoke) { blade.material = blade.material.clone(); blade.material.color.lerp(new THREE.Color('#f2dc9a'), 0.25); }
      }
      if (inl && INLAY_COLORS[inl] && !bespoke) addBlenderInlay(m, blade, inl);
      if (plus >= 7 && !bespoke) m.add(mesh(new THREE.SphereGeometry(0.03, 8, 6), glow('#ffd76a', 2)));
      for (const o of [...out.children]) { out.remove(o); o.traverse((q) => q.geometry?.dispose()); }
      out.add(m);
      return null;
    });
  }).catch((e) => console.warn('[sword model] keeps the game model:', e.message));
}
// A copy of a model's mesh in plain metres, ready to be reshaped: the file packs its points as small
// whole numbers scaled by the mesh's own transform, so they are unpacked and that transform is folded in
function plainGeometry(o) {
  const g = o.geometry.clone();
  for (const k of ['position', 'normal']) {
    const a = g.attributes[k];
    if (!a) continue;
    const f = new Float32Array(a.count * 3);
    for (let i = 0; i < a.count; i++) { f[i * 3] = a.getX(i); f[i * 3 + 1] = a.getY(i); f[i * 3 + 2] = a.getZ(i); }
    g.setAttribute(k, new THREE.BufferAttribute(f, 3));
  }
  o.updateMatrix();
  g.applyMatrix4(o.matrix);
  o.position.set(0, 0, 0); o.quaternion.identity(); o.scale.set(1, 1, 1);
  return g;
}
// the inlay on a Blender sword: a ring round the top of the grip and a line down each face of the
// blade (file coordinates: blade along +Y, faces towards +Z and -Z)
function addBlenderInlay(m, blade, inl) {
  inlay = inl;
  try {
    const mt = inlayMat();
    m.add(mesh(new THREE.TorusGeometry(0.021, 0.004, 6, 18), mt, (o) => { o.rotation.x = Math.PI / 2; o.position.y = -0.035; }));
    if (!blade) return;
    blade.geometry.computeBoundingBox();
    const t = blade.geometry.boundingBox.max.z * 0.62 + 0.0004, len = blade.geometry.boundingBox.max.y;
    for (const side of [-1, 1]) {
      m.add(mesh(new THREE.BoxGeometry(0.004, len * 0.42, 0.0012), mt, (o) => { o.position.set(0, len * 0.3, side * t); }));
      m.add(mesh(new THREE.BoxGeometry(0.014, 0.014, 0.0012), mt, (o) => { o.position.set(0, 0.04, side * (t + 0.0003)); o.rotation.z = Math.PI / 4; }));
    }
  } finally { inlay = null; }
}
// what the forge borrows from here: the shared materials (with the metal swap and the inlay)
const KIT = {
  metal, glow, mat, mesh,
  grip: (len, r, m) => grip(len, r, m),
  bow: (...a) => bow(...a),
  fullerMat: () => { if (inlay) { inlaid = true; return inlayMat(); } return metal('dark'); },
};
// The inlay: a ring of it round the top of the grip, and on a blade with no groove to fill, a line
// of it down the middle of each face
// with a small diamond of it where the blade leaves the guard
function addInlay(g, type) {
  const m = inlayMat();
  g.add(mesh(new THREE.TorusGeometry(0.021, 0.004, 6, 18), m, (o) => { o.position.z = -0.035; }));
  if (type !== 'sword' && type !== 'dagger') return;
  const dagger = type === 'dagger';
  for (const side of [-1, 1]) {
    g.add(mesh(new THREE.BoxGeometry(0.02, 0.0015, 0.02), m, (o) => { o.position.set(0, side * 0.0078, 0.05); o.rotation.y = Math.PI / 4; }));
    if (!inlaid) g.add(mesh(new THREE.BoxGeometry(0.006, 0.0015, dagger ? 0.12 : 0.34), m, (o) => { o.position.set(0, side * 0.0078, dagger ? 0.13 : 0.25); }));
  }
}
function shapeWeapon(item, own, plus) {
  const g = new THREE.Group();
  const id = item.model || ITEMS[own]?.model || own;
  switch (id) {
    case 'wooden_club': {
      const pts = [];
      for (let i = 0; i <= 12; i++) { const k = i / 12; pts.push(new THREE.Vector2(0.022 + k * k * 0.05 + (i % 3 === 1 ? 0.006 : 0), k * 0.7)); }
      pts.push(new THREE.Vector2(0, 0.72));
      g.add(mesh(new THREE.LatheGeometry(pts, 9), metal('wood'), (o) => { o.rotation.x = Math.PI / 2; o.position.z = -0.12; }));
      g.add(grip(0.12, 0.024, metal('leather')));
      break;
    }
    case 'rusty_sword':
      g.add(grip(0.15, 0.017), pommel(-0.16, 0.024, metal('iron')), guard(0.15, metal('iron')));
      g.add(blade(0.68, 0.055, metal('rust', plus), { notch: 0.004, taper: 0.9 }));
      break;
    case 'iron_dagger':
      g.add(grip(0.1, 0.015, metal('dark')), pommel(-0.11, 0.018, metal('dark')), guard(0.09, metal('dark')));
      g.add(blade(0.3, 0.045, metal('steel', plus), { curve: 0.035, tip: 0.3, taper: 0.7, single: true }));
      break;
    case 'iron_sword':
      g.add(grip(0.17, 0.017), pommel(-0.18, 0.026, metal('iron')), guard(0.2, metal('iron'), { wing: 0.03 }));
      g.add(blade(0.8, 0.052, metal('iron', plus)), fuller(0.5, 0.012, 0.03, 0.0075));
      break;
    case 'steel_sword':
      g.add(grip(0.22, 0.017, metal('leather')), pommel(-0.23, 0.028, metal('steel')), guard(0.24, metal('steel'), { wing: 0.05 }));
      g.add(blade(0.92, 0.05, metal('steel', plus), { taper: 0.75 }), fuller(0.62, 0.012, 0.03, 0.0075));
      break;
    case 'knight_blade':
      g.add(grip(0.22, 0.018, metal('dark')), pommel(-0.235, 0.03, metal('gold')), guard(0.3, metal('gold'), { wing: 0.08, gem: '#3a8cff' }));
      g.add(blade(1.0, 0.064, metal('steel', plus), { taper: 0.8, tip: 0.12 }), fuller(0.7, 0.016, 0.03, 0.008));
      g.add(mesh(new THREE.OctahedronGeometry(0.018, 0), glow('#3a8cff', 1.5), (o) => { o.position.z = -0.27; }));
      break;
    case 'dragonbone_sword': {
      g.add(grip(0.24, 0.02, metal('leather')), pommel(-0.26, 0.032, metal('bone')));
      for (const s of [-1, 1]) g.add(mesh(new THREE.ConeGeometry(0.02, 0.14, 7), metal('bone'), (o) => { o.position.set(s * 0.07, 0, -0.02); o.rotation.set(-Math.PI / 2, 0, s * -0.9); }));
      g.add(blade(1.1, 0.12, metal('bone', plus), { curve: 0.08, notch: 0.012, taper: 0.7, tip: 0.2, thick: 0.01 }));
      g.add(mesh(new THREE.BoxGeometry(0.008, 0.002, 0.8), glow('#ff4a2a', 1.6), (o) => { o.position.set(0.012, 0.012, 0.42); }));
      break;
    }
    case 'hand_axe':
      g.add(haft(0.62, 0.017, metal('wood')), grip(0.14, 0.019));
      g.add(axeHead(0.4, 0.2, metal('iron', plus)));
      break;
    case 'war_axe':
      g.add(haft(1.0, 0.02, metal('darkwood'), -0.2), grip(0.2, 0.022));
      g.add(axeHead(0.68, 0.32, metal('steel', plus), { double: true }));
      g.add(mesh(new THREE.ConeGeometry(0.02, 0.1, 6), metal('steel'), (o) => { o.rotation.x = Math.PI / 2; o.position.z = 0.85; }));
      break;
    case 'iron_spear':
      g.add(haft(1.7, 0.017, metal('wood'), -0.55), grip(0.18, 0.019));
      // a leaf-shaped head, flat like a blade
      g.add(mesh(new THREE.OctahedronGeometry(0.06, 0), metal('iron', plus), (o) => { o.position.z = 1.24; o.scale.set(0.7, 0.18, 2.6); }));
      g.add(mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.08, 8), metal('dark'), (o) => { o.rotation.x = Math.PI / 2; o.position.z = 1.12; }));
      break;
    case 'steel_glaive': {
      g.add(haft(1.8, 0.019, metal('darkwood'), -0.6), grip(0.2, 0.021));
      const head = blade(0.5, 0.075, metal('steel', plus), { curve: 0.07, taper: 0.6, tip: 0.25, single: true });
      head.position.z += 1.2;
      g.add(head);
      g.add(mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.09, 8), metal('steel'), (o) => { o.rotation.x = Math.PI / 2; o.position.z = 1.18; }));
      break;
    }
    case 'iron_mace':
      g.add(haft(0.6, 0.018, metal('dark')), grip(0.15, 0.02));
      g.add(mesh(new THREE.SphereGeometry(0.05, 16, 12), metal('iron', plus), (o) => { o.position.z = 0.48; }));
      for (let i = 0; i < 6; i++) {
        g.add(mesh(new THREE.BoxGeometry(0.008, 0.06, 0.13), metal('iron', plus), (o) => {
          const a = (i / 6) * Math.PI * 2;
          o.position.set(Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0.48);
          o.rotation.z = a + Math.PI / 2;
        }));
      }
      g.add(mesh(new THREE.ConeGeometry(0.02, 0.07, 6), metal('iron'), (o) => { o.rotation.x = Math.PI / 2; o.position.z = 0.57; }));
      break;
    case 'crystal_staff': {
      g.add(haft(1.5, 0.018, metal('dark'), -0.6), grip(0.2, 0.021, metal('cloth')));
      for (let i = 0; i < 3; i++) g.add(mesh(new THREE.TorusGeometry(0.1, 0.01, 6, 20, Math.PI * 1.2), metal('gold'), (o) => { o.position.z = 0.98; o.rotation.set(Math.PI / 2, (i / 3) * Math.PI * 2, 0); }));
      g.add(mesh(new THREE.OctahedronGeometry(0.11, 0), glow('#8a6aff', 2.2), (o) => { o.position.z = 1.0; o.scale.set(0.7, 0.7, 1.4); }));
      break;
    }
    case 'hunting_bow':
      g.add(bow(1.15, 0.13, 0.014, metal('wood')));
      break;
    case 'longbow':
      g.add(bow(1.6, 0.15, 0.016, metal('darkwood'), { tips: metal('bone') }));
      break;
    case 'composite_bow':
      g.add(bow(1.05, 0.1, 0.017, metal('bone'), { recurve: 0.06, tips: metal('dark'), wrap: metal('cloth') }));
      break;
    case 'elven_bow':
      g.add(bow(1.4, 0.12, 0.014, mat('elfwood', null, { color: '#e8e2cf', roughness: 0.35 }), { recurve: 0.07, tips: metal('steel', plus), wrap: metal('gold'), string: '#cfe8ff' }));
      g.add(mesh(new THREE.OctahedronGeometry(0.018, 0), glow('#7ad0ff', 1.4), (o) => { o.position.y = 0.025; }));
      break;
    case 'sinew_bow':
      g.add(bow(1.1, 0.14, 0.017, metal('bone'), { string: '#8a5a3a' }));
      break;
    // ---------- the Artifacts (data/artifacts.mjs): each is the only one of its shape ----------
    case 'nightfall':
      g.add(grip(0.24, 0.018, metal('dark')), pommel(-0.255, 0.03, glow('#b48aff', 1.6)), guard(0.32, metal('gold'), { wing: 0.1, gem: '#d8a0ff' }));
      g.add(blade(1.15, 0.07, mat('nightsteel', null, { color: '#1c1440', metalness: 1, roughness: 0.18 }), { taper: 0.7, tip: 0.14 }));
      // a line of starlight down each face
      for (const side of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.01, 0.0015, 0.85), glow('#d8c8ff', 2.2), (o) => { o.position.set(0, side * 0.0085, 0.47); }));
      break;
    case 'cinderheart':
      g.add(haft(1.05, 0.021, metal('dark'), -0.2), grip(0.22, 0.023, metal('cloth')));
      g.add(axeHead(0.7, 0.36, mat('cinder', null, { color: '#1e1614', metalness: 0.6, roughness: 0.55 }), { beard: 0.7 }));
      g.add(mesh(new THREE.IcosahedronGeometry(0.045, 0), glow('#ff5a1a', 2.4), (o) => { o.position.z = 0.7; }));
      g.add(mesh(new THREE.ConeGeometry(0.022, 0.12, 6), glow('#ff8a2a', 1.6), (o) => { o.rotation.x = Math.PI / 2; o.position.z = 0.9; }));
      break;
    case 'winters_tooth':
      g.add(grip(0.11, 0.015, metal('bone')), pommel(-0.12, 0.02, glow('#8adcff', 1.4)), guard(0.1, metal('steel'), { gem: '#8adcff' }));
      g.add(blade(0.36, 0.05, mat('ice', null, { color: '#dff4ff', metalness: 0.5, roughness: 0.05, emissive: '#3a9ad8', emissiveIntensity: 0.5 }), { curve: 0.05, tip: 0.35, taper: 0.6, single: true }));
      break;
    case 'stormcaller':
      g.add(bow(1.5, 0.14, 0.016, mat('stormwood', null, { color: '#22304e', metalness: 0.6, roughness: 0.3 }), { recurve: 0.09, tips: metal('gold'), wrap: metal('gold'), string: '#bff0ff' }));
      for (const z of [-0.3, 0.3]) g.add(mesh(new THREE.OctahedronGeometry(0.02, 0), glow('#9ae8ff', 2.2), (o) => { o.position.set(0, -0.02, z); }));
      break;
    case 'hordebreaker': {
      // a great tusk, bound in black iron
      const pts = [];
      for (let i = 0; i <= 12; i++) { const k = i / 12; pts.push(new THREE.Vector2(0.026 + k * k * 0.075 - Math.max(0, k - 0.85) * 0.25, k * 0.85)); }
      pts.push(new THREE.Vector2(0, 0.9));
      g.add(mesh(new THREE.LatheGeometry(pts, 10), metal('bone'), (o) => { o.rotation.x = Math.PI / 2; o.position.z = -0.12; }));
      for (const [z, r] of [[0.3, 0.036], [0.5, 0.054], [0.68, 0.078]]) g.add(mesh(new THREE.TorusGeometry(r, 0.011, 6, 16), metal('dark'), (o) => { o.position.z = z - 0.12; }));
      for (let i = 0; i < 6; i++) g.add(mesh(new THREE.ConeGeometry(0.016, 0.08, 5), metal('dark'), (o) => { const a = (i / 6) * Math.PI * 2; o.position.set(Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0.56); o.rotation.z = a - Math.PI / 2; }));
      g.add(grip(0.14, 0.026, metal('leather')));
      break;
    }
    case 'moonpetal_staff':
      g.add(haft(1.55, 0.017, mat('moonwood', null, { color: '#e8e2f0', roughness: 0.4 }), -0.6), grip(0.2, 0.02, metal('cloth')));
      // a crescent moon round a pale light, and five petals under it
      g.add(mesh(new THREE.TorusGeometry(0.11, 0.014, 8, 24, Math.PI * 1.35), metal('steel'), (o) => { o.position.z = 1.06; o.rotation.set(0, Math.PI / 2, Math.PI * 0.82); }));
      g.add(mesh(new THREE.SphereGeometry(0.05, 14, 10), glow('#cfe0ff', 2.4), (o) => { o.position.z = 1.06; }));
      for (let i = 0; i < 5; i++) g.add(mesh(new THREE.ConeGeometry(0.016, 0.07, 5), glow('#ffd0f0', 0.9), (o) => { const a = (i / 5) * Math.PI * 2; o.position.set(Math.cos(a) * 0.035, Math.sin(a) * 0.035, 0.93); o.rotation.x = Math.PI / 2; }));
      break;
    case 'scalebreaker_pike': {
      g.add(haft(2.0, 0.019, metal('darkwood'), -0.7), grip(0.22, 0.021, metal('leather')));
      const head = blade(0.55, 0.06, mat('scalesteel', null, { color: '#7fd0a8', metalness: 1, roughness: 0.2 }), { taper: 0.5, tip: 0.3 });
      head.position.z += 1.3;
      g.add(head);
      for (const s of [-1, 1]) g.add(mesh(new THREE.ConeGeometry(0.014, 0.12, 6), metal('gold'), (o) => { o.position.set(s * 0.06, 0, 1.3); o.rotation.z = s * -Math.PI / 2; }));
      g.add(mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.1, 8), metal('gold'), (o) => { o.rotation.x = Math.PI / 2; o.position.z = 1.27; }));
      break;
    }
    case 'forgeheart_hammer':
      g.add(haft(0.75, 0.02, metal('dark')), grip(0.18, 0.022, metal('leather')));
      g.add(mesh(new THREE.BoxGeometry(0.26, 0.11, 0.13), metal('iron'), (o) => { o.position.z = 0.55; }));
      for (const s of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.03, 0.125, 0.145), metal('gold'), (o) => { o.position.set(s * 0.115, 0, 0.55); }));
      // the forge fire still burning in its heart
      g.add(mesh(new THREE.BoxGeometry(0.12, 0.115, 0.05), glow('#ff7a1a', 2.2), (o) => { o.position.z = 0.55; }));
      break;
    case 'sandreaver':
      g.add(grip(0.18, 0.017, metal('cloth')), pommel(-0.19, 0.024, metal('gold')), guard(0.14, metal('gold'), { gem: '#40d8c8' }));
      g.add(blade(0.82, 0.07, mat('sungold', null, { color: '#f0c860', metalness: 1, roughness: 0.16 }), { curve: 0.22, taper: 0.9, tip: 0.22, single: true }));
      break;
    case 'oak_staff':
    default: {
      if (item.type === 'staff' || id === 'oak_staff') {
        const pts = [];
        for (let i = 0; i <= 16; i++) pts.push(new THREE.Vector2(0.02 + (i % 4 === 2 ? 0.005 : 0) + (i > 13 ? (i - 13) * 0.01 : 0), (i / 16) * 1.45));
        g.add(mesh(new THREE.LatheGeometry(pts, 8), metal('wood'), (o) => { o.rotation.x = Math.PI / 2; o.position.z = -0.6; }));
        for (let i = 0; i < 3; i++) g.add(mesh(new THREE.ConeGeometry(0.012, 0.16, 5), metal('wood'), (o) => { const a = (i / 3) * Math.PI * 2; o.position.set(Math.cos(a) * 0.035, Math.sin(a) * 0.035, 0.9); o.rotation.set(Math.PI / 2 - Math.sin(a) * 0.25, 0, 0); o.rotation.y = Math.cos(a) * 0.25; }));
        g.add(mesh(new THREE.IcosahedronGeometry(0.065, 0), glow('#5ab8ff', 1.8), (o) => { o.position.z = 0.92; }));
      } else {
        g.add(grip(0.17, 0.017), pommel(-0.18, 0.026, metal('iron')), guard(0.2, metal('iron')));
        g.add(blade(0.8, 0.052, metal('iron', plus)));
      }
    }
  }
  if (plus >= 7) g.add(mesh(new THREE.SphereGeometry(0.03, 8, 6), glow('#ffd76a', 2), (o) => { o.position.z = 0.02; }));
  return g;
}

// Put the worn items on the character. `worn` is { weapon, head, body, legs, feet, shield }.
export function wearGear(character, worn) {
  const rig = character.userData.rig;
  // take off whatever was drawn before
  const old = [];
  rig.root.traverse((o) => { if (o.userData.gear) old.push(o); });
  for (const o of old) o.parent.remove(o);
  if (!rig.arms || !rig.legs) return; // creature bodies (slimes, serpents, beasts) don't show gear
  // armour replaces what it covers: bare muscle and loose clothes under body armour, the body's
  // own boots under worn ones, a loincloth under a long robe, and hair and upright ears under a helm
  // (a hat sits on top of them)
  const covered = { body: !!worn.body, robe: !!worn.body?.look?.robe, feet: !!worn.feet, helm: !!worn.head && !worn.head.look?.hat };
  for (const m of rig.muscleParts || []) m.visible = !rig.shirt && !worn.body;
  rig.root.traverse((o) => { if (o.userData.under) o.visible = !covered[o.userData.under]; });
  const H = rig.H || character.userData.height;
  const tag = (o) => { o.userData.gear = true; return o; };

  if (worn.weapon) holdWeapon(rig, H, tag(weaponModel(worn.weapon, worn.weapon.plus)), worn.weapon);
  wearArmour(rig, worn, tag);
}

// Put weapon model `w` (for `item`) in the right fist of a body `H` tall.
function holdWeapon(rig, H, w, item) {
  w.scale.setScalar(Math.max(0.55, H / 1.8));
  w.position.y = -H * 0.045;
  // a spear or staff stands up from the fist; a blade sits so that, with the arm in its ready pose
  // (see world.js), it points straight ahead, and it follows the arm through an overhead slash
  const type = item.type || ITEMS[item.id || item.entry?.id]?.type;
  w.userData.weapon = type || 'blade';
  w.rotation.x = type === 'spear' || type === 'staff' ? -0.85 : 1.2;
  // a bow is gripped across the fist: carried level at your side, and upright, string towards
  // you, when the arm comes up to shoot
  if (type === 'bow') { w.rotation.set(0.2, 0, Math.PI); w.position.y = -H * 0.03; }
  // a sword or dagger is held as a fighter holds it: edge up and down (not lying flat), the point
  // raised a little in front, ready to cut
  if (type === 'sword' || type === 'dagger') w.rotation.set(0.7, 0, Math.PI / 2);
  rig.arms[0].hand.add(w);
}

// A monster's weapon (data/mobweapons.mjs): each kind of weapon is built and joined into a few
// meshes once, and every monster holding one shares those meshes (no new shapes per monster)
const shared = new Map();
export function holdSharedWeapon(character, id) {
  const rig = character.userData.rig;
  if (!rig?.arms || !rig.legs || !ITEMS[id]) return;
  if (!shared.has(id)) shared.set(id, bakeCharacter(weaponModel(ITEMS[id], 0, false))); // (a crowd keeps the light models)
  const w = shared.get(id).clone();
  w.userData.gear = true;
  holdWeapon(rig, rig.H || character.userData.height, w, ITEMS[id]);
  // its arm hangs at its side (no ready pose), so the point is tipped up and forward off the ground
  if (ITEMS[id].type !== 'spear') w.rotation.x -= 0.6;
}
