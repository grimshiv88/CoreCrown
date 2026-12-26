// Pictures of items for the shop and the bag: each item is modelled in 3D, lit like a showcase
// and rendered once into an image. Items without a model keep their emoji.
import * as THREE from 'three';
import { ITEMS } from '../data/items.mjs';
import { weaponModel, wearGear } from './gear.js';
import { buildCharacter } from './model.js';
import { shieldModel } from './armour.js';
import { SKILLS } from '../data/skills.mjs';
import { stoneCrestUrl } from '../crests.js';
import { goodsModel } from './goodsforge.js';
import { bakeCharacter } from './crowd.js';

const SIZE = 256;
let renderer = null, scene = null, camera = null;
const cache = new Map();

function setup() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(SIZE, SIZE, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(28, 1, 0.01, 50);
  lightStudio(renderer, scene);
}

// The lights the item pictures are taken in (also the Codex's turning models, site/js/viewer.js)
export function lightStudio(renderer, scene) {
  // A studio for reflections: a dark room with a few bright panels, so metal shows highlights
  const studio = new THREE.Scene();
  studio.background = new THREE.Color('#36404e');
  const panel = (color, intensity, pos, w, h) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }));
    m.position.copy(pos);
    m.lookAt(0, 0, 0);
    studio.add(m);
  };
  panel('#ffffff', 8, new THREE.Vector3(3, 4, 3), 5, 3);
  panel('#ffffff', 4, new THREE.Vector3(0, 0, 5), 6, 2);
  panel('#9fc8ff', 3, new THREE.Vector3(-4, 2, -2), 3, 3);
  panel('#ffd9a0', 2.5, new THREE.Vector3(0, -3, 4), 5, 1);
  panel('#ffffff', 2, new THREE.Vector3(-2, 5, 4), 2, 2);
  // a wide soft light behind the camera, so the flat of a polished blade shows silver, not black
  panel('#e8eef8', 1.6, new THREE.Vector3(0.5, 1.5, 6), 10, 6);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(studio, 0.02).texture;
  pmrem.dispose();
  studio.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });

  scene.add(new THREE.HemisphereLight('#dbe8ff', '#1a1410', 0.8));
  const key = new THREE.DirectionalLight('#ffffff', 2.2);
  key.position.set(2, 3, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight('#6aa8ff', 2.5);
  rim.position.set(-3, 1, -3);
  scene.add(rim);
}

const std = (color, metalness = 0, roughness = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });
const m = (geo, material, fn) => { const o = new THREE.Mesh(geo, material); fn?.(o); return o; };

function armourLook(it) {
  const metal = !!it.look?.metal;
  return std(it.look?.color || '#777', metal ? 1 : 0, metal ? 0.3 : 0.85);
}

function armourModel(it) {
  const g = new THREE.Group();
  const look = armourLook(it);
  const trim = std('#d9b45a', 1, 0.25);
  const leather = std('#3a2418', 0, 0.8);
  switch (it.slot) {
    case 'head':
      if (it.look?.hat) {
        g.add(m(new THREE.CylinderGeometry(0.5, 0.5, 0.03, 32), look));
        g.add(m(new THREE.ConeGeometry(0.24, 0.75, 24), look, (o) => { o.position.set(0.04, 0.37, 0); o.rotation.z = -0.25; }));
        g.add(m(new THREE.TorusGeometry(0.23, 0.025, 8, 30), std('#c8a040', 1, 0.3), (o) => { o.rotation.x = Math.PI / 2; o.position.y = 0.04; }));
      } else {
        const cap = it.id === 'leather_cap';
        g.add(m(new THREE.SphereGeometry(0.3, 32, 16, 0, Math.PI * 2, 0, cap ? Math.PI * 0.45 : Math.PI * 0.6), look, (o) => { o.material.side = THREE.DoubleSide; }));
        g.add(m(new THREE.TorusGeometry(cap ? 0.29 : 0.27, 0.025, 8, 32), cap ? leather : look, (o) => { o.rotation.x = Math.PI / 2; o.position.y = cap ? 0.05 : -0.09; }));
        if (!cap) {
          g.add(m(new THREE.BoxGeometry(0.04, 0.24, 0.04), look, (o) => { o.position.set(0, -0.12, 0.28); }));
          for (const s of [-1, 1]) g.add(m(new THREE.BoxGeometry(0.03, 0.2, 0.14), look, (o) => { o.position.set(s * 0.27, -0.16, 0.08); o.rotation.y = s * 0.3; }));
          g.add(m(new THREE.BoxGeometry(0.03, 0.06, 0.55), look, (o) => { o.position.y = 0.3; }));
        }
        if (it.id === 'knight_helm') {
          for (let i = 0; i < 5; i++) g.add(m(new THREE.ConeGeometry(0.04, 0.16, 6), trim, (o) => { const a = (i - 2) * 0.35; o.position.set(Math.sin(a) * 0.26, 0.2, Math.cos(a) * 0.12); }));
          g.add(m(new THREE.SphereGeometry(0.12, 12, 8), std('#b8282a', 0, 0.9), (o) => { o.scale.set(0.5, 1.4, 2.2); o.position.set(0, 0.38, -0.12); }));
        }
      }
      g.rotation.y = -0.5;
      break;
    case 'body': {
      const robe = it.look?.robe;
      const pts = robe
        ? [[0.2, 0.55], [0.32, 0.45], [0.3, 0.2], [0.26, 0], [0.34, -0.4], [0.42, -0.75]]
        : [[0.16, 0.5], [0.33, 0.42], [0.36, 0.2], [0.3, -0.05], [0.27, -0.25], [0.3, -0.32]];
      const geo = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 32);
      g.add(m(geo, look, (o) => { o.scale.z = 0.7; o.material.side = THREE.DoubleSide; }));
      for (const s of [-1, 1]) g.add(m(new THREE.SphereGeometry(0.15, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), look, (o) => { o.position.set(s * 0.36, 0.4, 0); o.rotation.z = -s * 0.5; o.scale.set(1, 0.8, 0.9); }));
      if (!robe) g.add(m(new THREE.TorusGeometry(0.27, 0.025, 8, 32), it.look?.metal ? trim : leather, (o) => { o.rotation.x = Math.PI / 2; o.scale.y = 0.7; o.position.y = -0.22; }));
      else g.add(m(new THREE.TorusGeometry(0.26, 0.02, 8, 32), trim, (o) => { o.rotation.x = Math.PI / 2; o.scale.y = 0.7; }));
      g.rotation.y = -0.45;
      break;
    }
    case 'legs':
      g.add(m(new THREE.TorusGeometry(0.22, 0.04, 8, 28), leather, (o) => { o.rotation.x = Math.PI / 2; o.scale.y = 0.7; o.position.y = 0.42; }));
      for (const s of [-1, 1]) {
        g.add(m(new THREE.CylinderGeometry(0.12, 0.09, 0.5, 20), look, (o) => { o.position.set(s * 0.12, 0.15, 0); }));
        g.add(m(new THREE.CylinderGeometry(0.09, 0.07, 0.42, 20), look, (o) => { o.position.set(s * 0.12, -0.32, 0); }));
        if (it.look?.metal) g.add(m(new THREE.SphereGeometry(0.085, 14, 10), look, (o) => { o.position.set(s * 0.12, -0.1, 0.05); }));
      }
      g.rotation.y = -0.4;
      break;
    case 'feet':
      for (const s of [-1, 1]) {
        g.add(m(new THREE.CylinderGeometry(0.1, 0.09, 0.36, 20), look, (o) => { o.position.set(s * 0.15, 0.1, 0); }));
        g.add(m(new THREE.SphereGeometry(1, 20, 12), look, (o) => { o.scale.set(0.1, 0.08, 0.2); o.position.set(s * 0.15, -0.1, 0.08); }));
        g.add(m(new THREE.TorusGeometry(0.095, 0.015, 6, 20), it.look?.metal ? trim : leather, (o) => { o.rotation.x = Math.PI / 2; o.position.set(s * 0.15, 0.24, 0); }));
      }
      g.rotation.y = -0.6;
      break;
    case 'shield':
      g.add(shieldModel(it));
      g.rotation.y = -0.45;
      break;
  }
  return g;
}

// Glass bottles with glowing liquid, bread, herbs and berries
function foodModel(it) {
  const g = new THREE.Group();
  const glass = std('#dfeaf2', 0, 0.05, { transparent: true, opacity: 0.35 });
  const cork = std('#8a6a44', 0, 0.9);
  const bottle = (liquid, { big = false, tall = false } = {}) => {
    const r = big ? 0.3 : 0.24;
    const body = tall
      ? [[0.001, -0.4], [0.14, -0.38], [0.15, 0.2], [0.07, 0.3], [0.06, 0.42]]
      : [[0.001, -0.3], [r * 0.7, -0.28], [r, -0.05], [r * 0.7, 0.18], [0.07, 0.28], [0.06, 0.42]];
    g.add(m(new THREE.LatheGeometry(body.map(([a, b]) => new THREE.Vector2(a, b)), 32), glass));
    const fill = tall ? [[0.001, -0.37], [0.125, -0.35], [0.13, 0.12], [0.001, 0.12]] : [[0.001, -0.27], [r * 0.66, -0.25], [r * 0.93, -0.05], [r * 0.6, 0.12], [0.001, 0.12]];
    g.add(m(new THREE.LatheGeometry(fill.map(([a, b]) => new THREE.Vector2(a, b)), 32), std(liquid, 0, 0.2, { emissive: liquid, emissiveIntensity: 0.9 })));
    g.add(m(new THREE.CylinderGeometry(0.065, 0.055, 0.1, 14), cork, (o) => { o.position.y = 0.46; }));
    if (big || tall) g.add(m(new THREE.TorusGeometry(0.07, 0.015, 6, 20), std('#d9b45a', 1, 0.25), (o) => { o.rotation.x = Math.PI / 2; o.position.y = 0.36; }));
  };
  switch (it.id) {
    case 'potion': bottle('#e0262a'); break;
    case 'big_potion': bottle('#ff3a3a', { big: true }); break;
    case 'sp_potion': bottle('#2a7aff'); break;
    case 'sp_booster': bottle('#3ae0ff', { tall: true }); break;
    case 'herb':
      for (let i = 0; i < 7; i++) g.add(m(new THREE.SphereGeometry(1, 12, 8), std('#4a9a3a', 0, 0.7), (o) => { const a = (i / 7) * Math.PI * 2; o.scale.set(0.06, 0.02, 0.22); o.position.set(Math.cos(a) * 0.12, 0.1 + (i % 2) * 0.05, Math.sin(a) * 0.12); o.rotation.y = -a + Math.PI / 2; o.rotation.x = 0.5; }));
      g.add(m(new THREE.CylinderGeometry(0.012, 0.015, 0.4, 6), std('#5a7a2a', 0, 0.8), (o) => { o.position.y = -0.1; }));
      break;
    case 'berries':
      for (let i = 0; i < 9; i++) g.add(m(new THREE.SphereGeometry(0.08, 14, 10), std('#3a3a8a', 0, 0.35), (o) => { o.position.set(Math.cos(i * 2.4) * (0.05 + i * 0.012), (i % 3) * 0.06, Math.sin(i * 2.4) * (0.05 + i * 0.012)); }));
      break;
    case 'torch':
      g.add(m(new THREE.CylinderGeometry(0.04, 0.05, 0.8, 8), std('#5a3a22', 0, 0.9)));
      g.add(m(new THREE.CylinderGeometry(0.07, 0.06, 0.14, 10), std('#3a2a1a', 0, 0.9), (o) => { o.position.y = 0.4; }));
      g.add(m(new THREE.ConeGeometry(0.09, 0.3, 10), std('#ffb347', 0, 0.3, { emissive: '#ff7a1a', emissiveIntensity: 2.5 }), (o) => { o.position.y = 0.6; }));
      g.rotation.z = -0.4;
      break;
    default: return null;
  }
  return g;
}

// A storage chest at its real size, standing on y = 0 with its front to +z: planked wood with a
// rounded lid, an oak chest bound in iron, or a riveted iron strongbox. Used for its picture and
// for the chest set down in the world, so both look the same.
const chestMats = new Map();
let grain = null;
// wood grain drawn once: long darker streaks along the plank, tinted by each wood's colour
function woodGrain() {
  if (grain || typeof document === 'undefined') return grain;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#e6e6e6';
  x.fillRect(0, 0, 256, 64);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 70; i++) {
    const y = rnd() * 64, shade = 150 + rnd() * 70;
    x.strokeStyle = `rgba(${shade | 0},${(shade * 0.92) | 0},${(shade * 0.85) | 0},${0.35 + rnd() * 0.4})`;
    x.lineWidth = 0.5 + rnd() * 1.6;
    x.beginPath();
    x.moveTo(0, y);
    for (let u = 0; u <= 256; u += 32) x.lineTo(u, y + Math.sin(u / 40 + i) * 1.5 + (rnd() - 0.5));
    x.stroke();
  }
  // a knot or two
  for (const [kx, ky] of [[70, 22], [190, 44]]) {
    x.strokeStyle = 'rgba(120,100,80,0.6)';
    for (let r = 2; r < 9; r += 2) { x.beginPath(); x.ellipse(kx, ky, r * 1.8, r * 0.7, 0, 0, Math.PI * 2); x.stroke(); }
  }
  grain = new THREE.CanvasTexture(c);
  grain.colorSpace = THREE.SRGBColorSpace;
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  return grain;
}
export function chestModel(id) {
  const g = new THREE.Group();
  // one material of each look, shared by every chest in the world; wood gets its grain
  const std = (color, metalness, roughness, wood = false) => {
    const k = `${color}|${metalness}|${roughness}|${wood}`;
    if (!chestMats.has(k)) chestMats.set(k, new THREE.MeshStandardMaterial({ color, metalness, roughness, map: wood ? woodGrain() : null }));
    return chestMats.get(k);
  };
  const box = (mat, x, y, z, w, h, d) => g.add(m(new THREE.BoxGeometry(w, h, d), mat, (o) => o.position.set(x, y, z)));
  // a half-round lid along x, its flat side on y
  const dome = (mat, r, len, y, squash = 0.6) => g.add(m(new THREE.CylinderGeometry(r, r, len, 28, 1, false, 0, Math.PI), mat, (o) => { o.rotation.z = Math.PI / 2; o.scale.set(squash, 1, 1); o.position.y = y; }));
  const iron = std('#45474d', 0.6, 0.45), dark = std('#141210', 0, 0.9);
  const brass = std('#c9a24a', 1, 0.3);
  const lock = (x, y, z, s = 1) => {
    box(brass, x, y, z, 0.16 * s, 0.2 * s, 0.03);
    box(dark, x, y - 0.02 * s, z + 0.017, 0.025 * s, 0.06 * s, 0.01);
    g.add(m(new THREE.CylinderGeometry(0.014 * s, 0.014 * s, 0.01, 12), dark, (o) => { o.rotation.x = Math.PI / 2; o.position.set(x, y + 0.02 * s, z + 0.017); }));
  };
  if (id === 'strongbox') {
    const [w, h, d] = [1.5, 0.72, 0.9];
    const plate = std('#5f666f', 0.55, 0.45), rivet = std('#b4b9c0', 1, 0.25);
    for (const [fx, fz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(iron, fx * (w / 2 - 0.08), 0.04, fz * (d / 2 - 0.08), 0.12, 0.08, 0.12);
    box(plate, 0, 0.08 + h / 2, 0, w, h, d);
    box(plate, 0, 0.08 + h + 0.07, 0, w + 0.05, 0.14, d + 0.05);
    for (const x of [-w * 0.4, 0, w * 0.4]) {
      box(iron, x, 0.08 + h / 2 + 0.07, d / 2 + 0.03, 0.09, h + 0.16, 0.02);
      box(iron, x, 0.08 + h + 0.15, 0, 0.09, 0.02, d + 0.08);
      for (let i = 0; i < 5; i++) g.add(m(new THREE.SphereGeometry(0.018, 8, 6), rivet, (o) => o.position.set(x, 0.14 + i * (h / 4.2), d / 2 + 0.045)));
    }
    for (const sx of [-1, 1]) for (const sy of [0.12, 0.08 + h + 0.1]) box(brass, sx * (w / 2 - 0.02), sy, d / 2 - 0.02, 0.1, 0.1, 0.1);
    for (const sx of [-1, 1]) g.add(m(new THREE.TorusGeometry(0.08, 0.016, 8, 20, Math.PI), iron, (o) => { o.rotation.set(0, Math.PI / 2, Math.PI); o.position.set(sx * (w / 2 + 0.02), 0.08 + h * 0.7, 0); }));
    lock(w * 0.2, 0.08 + h * 0.78, d / 2 + 0.03, 1.5);
    return g;
  }
  const big = id === 'iron_chest';
  const [w, h, d] = big ? [1.2, 0.46, 0.7] : [1.0, 0.4, 0.6];
  const wood = big ? std('#7a4e2c', 0, 0.7, true) : std('#b98450', 0, 0.78, true);
  const groove = big ? std('#2e1c10', 0, 0.9) : std('#5e3d1f', 0, 0.9);
  // the body: a dark core with planks laid across it, a little gap between each
  box(groove, 0, h / 2, 0, w - 0.02, h, d - 0.02);
  const planks = 3, ph = h / planks;
  for (let i = 0; i < planks; i++) box(wood, 0, ph * (i + 0.5), 0, w, ph - 0.015, d);
  // the lid: a flat rim and a rounded top
  box(wood, 0, h + 0.03, 0, w + 0.04, 0.06, d + 0.04);
  dome(wood, d / 2 + 0.02, w + 0.04, h + 0.06, big ? 0.62 : 0.55);
  const metal = big ? iron : std('#4a3a2a', 0.6, 0.5);
  const bandsAt = big ? [-w * 0.38, -w * 0.13, w * 0.13, w * 0.38] : [-w * 0.36, w * 0.36];
  for (const x of bandsAt) {
    box(metal, x, h / 2 + 0.03, d / 2 + 0.03, 0.06, h + 0.06, 0.012);
    box(metal, x, h / 2 + 0.03, -d / 2 - 0.03, 0.06, h + 0.06, 0.012);
    g.add(m(new THREE.CylinderGeometry(d / 2 + 0.035, d / 2 + 0.035, 0.06, 28, 1, true, 0, Math.PI), metal, (o) => { o.rotation.z = Math.PI / 2; o.scale.set(big ? 0.62 : 0.55, 1, 1); o.position.set(x, h + 0.06, 0); }));
  }
  if (big) {
    // iron caps on every corner and a ring handle at each end
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(iron, sx * (w / 2 - 0.03), 0.06, sz * (d / 2 - 0.03), 0.1, 0.12, 0.1);
    for (const sx of [-1, 1]) g.add(m(new THREE.TorusGeometry(0.07, 0.014, 8, 20), iron, (o) => { o.rotation.y = Math.PI / 2; o.position.set(sx * (w / 2 + 0.03), h * 0.6, 0); }));
  }
  // the hasp hanging from the lid onto the lock
  box(metal, 0, h + 0.02, d / 2 + 0.035, 0.07, 0.14, 0.015);
  lock(0, h * 0.72, d / 2 + 0.02, big ? 1.1 : 0.9);
  return g;
}

function modelFor(it, plus) {
  if (it.kind === 'weapon') {
    const pivot = new THREE.Group();
    const w = weaponModel(it, plus, false); // (a still picture: the game's own model)
    // stand the weapon up and lean it across the picture
    w.rotation.x = -Math.PI / 2;
    // a bow is turned so its bend shows (side on, it is only a line)
    if (it.type === 'bow') w.rotation.z = Math.PI / 2;
    pivot.add(w);
    pivot.rotation.set(0.25, 0.5, -Math.PI / 4);
    // a spear, glaive or staff is framed on its head and the top of its haft (the rest runs off the
    // corner), so its point is big enough to see what it is
    const box = new THREE.Box3().setFromObject(w);
    const long = box.max.y - box.min.y;
    if (long > 1.3 && (it.type === 'spear' || it.type === 'staff')) {
      pivot.updateMatrixWorld(true);
      const top = box.max.y, from = top - Math.max(0.75, long * 0.42);
      const focus = new THREE.Box3();
      for (const x of [box.min.x, box.max.x]) for (const y of [from, top]) for (const z of [box.min.z, box.max.z]) focus.expandByPoint(new THREE.Vector3(x, y, z).applyMatrix4(pivot.matrixWorld));
      pivot.userData.focus = focus;
    }
    return pivot;
  }
  if (it.kind === 'armour') return armourModel(it);
  if (it.kind === 'food' || it.id === 'torch') { const f = foodModel(it); if (f) return f; }
  if (it.chest) {
    // seen from a little above and to one side, so the lid and the front both show
    const pivot = new THREE.Group();
    pivot.add(chestModel(it.id));
    pivot.rotation.set(0.42, -0.55, 0);
    return pivot;
  }
  // everything else made of things (goodsforge.js), its parts joined into a few meshes
  const goods = goodsModel(it, it.id || Object.keys(ITEMS).find((k) => ITEMS[k] === it));
  if (goods) {
    const pivot = new THREE.Group();
    pivot.add(bakeCharacter(goods));
    pivot.rotation.set(0.3, -0.5, 0);
    return pivot;
  }
  return null;
}

// The item's 3D model on its own (for display stands), or null when it has none
export function itemModel(id, plus = 0) {
  const it = ITEMS[id];
  return it ? modelFor(it, plus) : null;
}

// Returns an image URL for the item, or null when it has no model
export function itemIcon(id, plus = 0) {
  const it = ITEMS[id];
  if (!it) return null;
  // a Skill Stone shows its skill's crest set into a cut stone (crests.js)
  if (it.kind === 'stone' && SKILLS[it.skill]) return stoneCrestUrl(SKILLS[it.skill], it.skill);
  const key = `${it.base || id}|${plus >= 5 ? 5 : 0}`; // (a piece made to order looks like its design)
  if (cache.has(key)) return cache.get(key);
  let url = null;
  try {
    if (!renderer) setup();
    const obj = modelFor(it, plus);
    if (obj) {
      const holder = new THREE.Group();
      holder.add(obj);
      scene.add(holder);
      // fit the model in the frame
      const box = obj.userData.focus ? obj.userData.focus.clone() : new THREE.Box3().setFromObject(holder);
      const centre = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      holder.position.sub(centre);
      const d = Math.max(size.x, size.y) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) * 1.08 + size.z / 2;
      camera.position.set(0, 0, d);
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
      url = renderer.domElement.toDataURL('image/png');
      scene.remove(holder);
    }
  } catch {
    url = null; // no WebGL: the emoji stays
  }
  cache.set(key, url);
  return url;
}

// Fill every <img data-icon="id" data-plus="n"> inside `root`, a few per frame so the window opens at once
export function fillIcons(root) {
  const imgs = [...root.querySelectorAll('img[data-icon]:not([src])')];
  const step = () => {
    const t0 = performance.now();
    while (imgs.length && performance.now() - t0 < 8) {
      const img = imgs.shift();
      const url = itemIcon(img.dataset.icon, Number(img.dataset.plus || 0));
      if (url) { img.src = url; img.nextElementSibling?.classList.add('hidden'); }
      else img.remove();
    }
    if (imgs.length) requestAnimationFrame(step);
  };
  // pictures already made go in at once; a new one waits a frame, so the window opens first
  const made = (img) => cache.has(`${img.dataset.icon}|${Number(img.dataset.plus || 0) >= 5 ? 5 : 0}`);
  if (imgs.length && imgs.every(made)) step();
  else if (imgs.length) requestAnimationFrame(step);
}

// Make the pictures of these items ahead of time, one at a time while the game is idle, so the
// first look in the bag or the shop doesn't stall (the first picture also sets up the studio)
export function warmIcons(ids) {
  const todo = [...new Set(ids)].filter((id) => ITEMS[id] && !cache.has(`${id}|0`));
  if (todo.length) itemIcon(todo.shift(), 0); // the first now (call this while a loading screen is up)
  const idle = window.requestIdleCallback || ((f) => setTimeout(() => f({ timeRemaining: () => 8 }), 200));
  const next = (dl) => {
    while (todo.length && dl.timeRemaining() > 4) itemIcon(todo.shift(), 0);
    if (todo.length) idle(next, { timeout: 3000 });
  };
  idle(next, { timeout: 3000 });
}

// A photo of a character for their ID card: head and shoulders, in their gear
export function characterPortrait(c, worn = {}) {
  try {
    if (!renderer) setup();
    const body = buildCharacter({ race: c.race, form: c.form, stage: c.stage || 0, look: c.look });
    wearGear(body, worn);
    const holder = new THREE.Group();
    holder.add(body);
    body.rotation.y = 0.35;
    scene.add(holder);
    holder.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(body);
    const h = box.max.y - box.min.y;
    // frame the top 45% of the body
    const top = box.max.y, cy = top - h * 0.2, span = h * 0.44;
    const d = span / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    camera.position.set(0, cy, d + (box.max.z - box.min.z) / 2);
    camera.lookAt(0, cy, 0);
    renderer.render(scene, camera);
    const url = renderer.domElement.toDataURL('image/png');
    scene.remove(holder);
    return url;
  } catch {
    return null;
  }
}
