// The Kagari (the horned folk, race id 'beastkin'): a lean, anime-style people with horns, a horn
// crest where ears would be, a smooth blank face, and glowing Core lines on the skin.
// No animal parts. The lineage (data/lineages.mjs) sets the horns, build and colours; `stage` (the
// class rank, 0-5) grows the horns and spreads the Core lines.
import * as THREE from 'three';
import { sculptedHumanoid, hair, blankHead } from './anatomy.js';
import { lineageOf } from '../data/lineages.mjs';
import { APPEARANCE } from '../data/game-data.mjs';

const UP = new THREE.Vector3(0, 1, 0);
// small face parts and glow lines are tiny on screen, so they use a light sphere (192 triangles,
// not the 1,120 of the body's sphere)
const SMALL = new THREE.SphereGeometry(1, 12, 8);
function bit(rx, ry, rz, mat) {
  const m = new THREE.Mesh(SMALL, mat);
  m.scale.set(rx, ry, rz);
  m.castShadow = false;
  return m;
}

// ---------- one curved, tapering horn as a single mesh ----------
// The horn follows a smooth curve; growth rings darken bands of it (baked as vertex colours), and the
// last stretch blends into the lineage's glow colour. Shapes are cached, so a crowd reuses them.
const hornCache = new Map();
function hornGeometry(len, r, curve, sweep, jagged, rings, tipHex, baseHex) {
  const key = [len, r, curve, sweep, jagged, rings, tipHex, baseHex].map((v) => (typeof v === 'number' ? v.toFixed(3) : v)).join('|');
  if (hornCache.has(key)) return hornCache.get(key);
  // the horn rises from the base, leans back by `sweep` and bends by `curve`
  const pts = [];
  const N = 5;
  for (let i = 0; i <= N; i++) {
    const k = i / N;
    const a = sweep * k + curve * k * k;
    pts.push(new THREE.Vector3(0, Math.cos(a) * len * k, -Math.sin(a) * len * k));
  }
  const path = new THREE.CatmullRomCurve3(pts);
  const SEG = 18;
  const RAD = 10;
  const pos = [];
  const col = [];
  const idx = [];
  const base = new THREE.Color(baseHex);
  const tip = new THREE.Color(tipHex);
  const ring = base.clone().multiplyScalar(0.6);
  const frames = path.computeFrenetFrames(SEG, false);
  for (let s = 0; s <= SEG; s++) {
    const k = s / SEG;
    const p = path.getPointAt(k);
    const n = frames.normals[s];
    const b = frames.binormals[s];
    // taper to a sharp point; jagged horns step in and out
    let rad = r * Math.pow(1 - k, 0.85) + r * 0.02;
    if (jagged) rad *= 1 + 0.18 * Math.sin(k * Math.PI * 7) * (1 - k);
    // growth rings: thin dark bands spaced along the lower horn
    const band = rings > 0 && k < 0.8 && Math.abs(((k * rings) % 1) - 0.5) < 0.07;
    const c = band ? ring.clone() : base.clone();
    if (k > 0.72) c.lerp(tip, (k - 0.72) / 0.28);
    for (let j = 0; j <= RAD; j++) {
      const a = (j / RAD) * Math.PI * 2;
      // a little flatter side to side, like a real horn
      const v = n.clone().multiplyScalar(Math.cos(a) * rad).add(b.clone().multiplyScalar(Math.sin(a) * rad * 0.82));
      pos.push(p.x + v.x, p.y + v.y, p.z + v.z);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let s = 0; s < SEG; s++) {
    for (let j = 0; j < RAD; j++) {
      const a = s * (RAD + 1) + j;
      const b2 = a + RAD + 1;
      idx.push(a, b2, a + 1, b2, b2 + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.userData.path = path;
  hornCache.set(key, g);
  return g;
}

const hornMats = new Map();
// one horn material for everyone: the colours are in the shape (see hornGeometry)
function hornMat() {
  const key = 'horn';
  if (!hornMats.has(key)) {
    hornMats.set(key, new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.32, metalness: 0.15,
    }));
  }
  return hornMats.get(key);
}

const glowMats = new Map();
function glowMat(hex, strength) {
  const key = `${hex}|${strength.toFixed(2)}`;
  if (!glowMats.has(key)) {
    glowMats.set(key, new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: strength, roughness: 0.4 }));
  }
  return glowMats.get(key);
}

// ---------- the head ----------
// A smooth, blank head (anatomy.js blankHead) with a V-shaped jaw and a pointed chin. Where ears
// would be, a smooth horn crest.
function kagariHead(rig, mats, L) {
  const { head, headR: r } = rig;
  blankHead(rig, mats.skin);
  for (const side of [-1, 1]) {
    // the horn crest: a smooth swept blade of horn
    // it starts just behind the cheekbone and sweeps straight back, below the hair
    const crest = new THREE.Mesh(hornGeometry(r * 0.62, r * 0.19, -0.35, 0.2, false, 0, L.glow, L.horn), mats.crest);
    crest.position.set(side * r * 0.9, -r * 0.04, r * 0.14);
    crest.rotation.set(-1.45, side * 0.12, 0);
    crest.scale.x = 0.7;
    head.add(crest);
  }
}

// ---------- horns, by lineage and rank ----------
function kagariHorns(rig, L, stage) {
  const { head, headR: r } = rig;
  const h = L.horns;
  const grow = 1 + Math.min(stage, 5) * 0.14; // horns lengthen with every rank
  const len = r * h.len * grow;
  const rad = r * 0.13 * h.thick * (stage >= 4 ? 1.15 : 1);
  const rings = stage >= 1 ? 2 + stage : 0;
  const glowing = stage >= 3;
  const mat = hornMat();
  const tipHex = stage >= 3 ? L.glow : L.horn;
  const geo = hornGeometry(len, rad, h.curve, h.sweep, !!h.jagged, rings, tipHex, L.horn);
  const sides = h.count === 1 ? [0] : [-1, 1];
  const horns = [];
  for (const side of sides) {
    const g = new THREE.Group();
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    g.add(m);
    const brow = h.from === 'brow';
    // single horns sit a little off centre, so the hair can fall over the other side
    const x = side === 0 ? r * 0.14 : side * r * (brow ? 0.3 : 0.48) * (0.8 + h.spread * 0.5);
    g.position.set(x, r * (brow ? 0.6 : 0.56), r * (brow ? 0.56 : 0.36));
    g.rotation.set(0.3, 0, (side === 0 ? -0.08 : side * -(0.18 + h.spread * 0.4)));
    head.add(g);
    horns.push(g);
    // from rank 100 the tip glows with the lineage's light
    if (glowing && !h.crystal) {
      const tipGlow = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.22, len * 0.16, 8), glowMat(L.glow, 0.6 + stage * 0.2));
      const end = geo.userData.path.getPointAt(0.93);
      tipGlow.position.copy(end);
      tipGlow.quaternion.setFromUnitVectors(UP, geo.userData.path.getTangentAt(0.93));
      tipGlow.castShadow = false;
      g.add(tipGlow);
    }
    // a second, smaller branch from the rank of 200 on (Hornblade, Stormhorn)
    if (h.branch && stage >= 4) {
      const bGeo = hornGeometry(len * 0.45, rad * 0.55, h.curve * 0.6, h.sweep * 0.6, !!h.jagged, 0, tipHex, L.horn);
      const br = new THREE.Mesh(bGeo, mat);
      br.position.copy(geo.userData.path.getPointAt(0.35));
      br.rotation.set(0.5, 0, side * -0.7);
      g.add(br);
    }
    // crystal tips that spark (Stormhorn)
    if (h.crystal) {
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(rad * 0.9, 0), glowMat(L.glow, 0.9 + stage * 0.15));
      c.position.copy(geo.userData.path.getPointAt(1));
      c.scale.set(0.7, 1.6, 0.7);
      g.add(c);
    }
  }
  rig.horns = horns;
}

// ---------- glowing Core lines ----------
// Thin lines from the collarbone up the neck to the jaw, and along the forearms. They spread with rank
// (shoulders from rank 2, along the spine from rank 4) and glow brighter at rest from rank 5.
function coreLines(rig, L, stage) {
  const { H } = rig;
  const strength = 0.5 + stage * 0.22;
  const mat = glowMat(L.glow, strength);
  const line = (parent, x, y, z, len, rotZ, rotX = 0) => {
    const m = bit(H * 0.0022, len, H * 0.0022, mat);
    m.position.set(x, y, z);
    m.rotation.set(rotX, 0, rotZ);
    m.castShadow = false;
    parent.add(m);
    return m;
  };
  const r = rig.headR;
  for (const side of [-1, 1]) {
    // up the side of the neck toward the jaw
    line(rig.neck, side * H * 0.02, H * 0.02, H * 0.012, H * 0.03, side * 0.25);
  }
  for (const a of rig.arms) {
    // forearm lines, sleeves are short over the forearm so they stay visible
    for (const off of [-1, 1]) {
      line(a.elbow, off * H * 0.009, -a.foreLen * 0.55, H * 0.016, a.foreLen * 0.28, off * 0.06);
    }
    if (stage >= 2) line(a.shoulder, 0, -H * 0.01, H * 0.03, H * 0.035, 0.3);
  }
  if (stage >= 4) {
    // down the spine
    for (let i = 0; i < 3; i++) line(rig.spine, 0, rig.torsoLen * (0.35 + i * 0.22), -H * 0.07, H * 0.03, 0);
  }
}

// The whole Kagari body. Returns the rig, with the lineage on it.
export function kagariBody(m, stage = 0, look = {}) {
  const L = lineageOf('beastkin', look);
  const b = L.build;
  // look colours: the player's choices win, else the lineage's own. Characters made before the
  // Kagari (fur colours from the old wolf look) get their lineage's colours instead.
  const pal = APPEARANCE.beastkin;
  const ok = (key) => look[key] && pal[key].includes(String(look[key]).toLowerCase());
  if (!ok('skin')) m.skin.color.set(L.skin);
  if (!ok('accent')) m.accent.color.set(L.hair);
  const hairMat = look.hair ? new THREE.MeshStandardMaterial({ color: look.hair, roughness: 0.55 }) : m.accent;
  m.crest = hornMat();
  m.bone = new THREE.MeshStandardMaterial({ color: '#2a2226', roughness: 0.35 }); // dark, hard nails

  const rig = sculptedHumanoid({
    height: b.height, bulk: b.bulk, muscle: b.muscle, chestBroad: b.shoulders || 1,
    legFrac: 0.49, headScale: 0.96, armFrac: 0.38, claws: true, toes: false, noSkull: true,
  }, m);
  rig.root.userData.height = b.height;
  kagariHead(rig, m, L);
  // silky hair: swept and spiky for most, longer for the Shade and Emberhorn
  const long = L.id === 'shade' || L.id === 'emberhorn' || L.id === 'stormhorn';
  const hg = hair(rig.head, rig.headR, hairMat, { volume: 1.1, length: long ? 2.4 : 0, spiky: L.id === 'ogre' ? 0.7 : 1.05, seed: 41 + L.id.length, swept: true, fringe: false });
  // sit the hair's base cap higher and narrower, behind the face and the horn crests
  const cap = hg.children[0];
  cap.scale.x *= 0.92;
  cap.position.y += rig.headR * 0.1;
  cap.position.z -= rig.headR * 0.06;
  // anime bangs: a few sharp locks falling over the forehead
  const r = rig.headR;
  const bangs = L.id === 'shade' ? 7 : 5;
  const bangMat = hg.children[1]?.material || hairMat;
  for (let i = 0; i < bangs; i++) {
    const k = i / (bangs - 1) - 0.5; // -0.5 .. 0.5 across the brow
    const lock = new THREE.Mesh(new THREE.ConeGeometry(r * 0.1, r * (0.42 - Math.abs(k) * 0.2 + (i % 2) * 0.06), 6), bangMat);
    lock.rotation.set(Math.PI - 0.45, 0, k * 0.7 + (L.id === 'shade' ? 0.25 : 0));
    lock.position.set(k * r * 0.9, r * 0.4, r * 0.8 - Math.abs(k) * r * 0.32);
    lock.scale.z = 0.45;
    lock.castShadow = false;
    hg.add(lock);
  }
  kagariHorns(rig, L, stage);
  coreLines(rig, L, stage);
  rig.lineage = L.id;
  rig.glowHex = L.glow;
  return rig;
}

export const kagariHeight = (look = {}) => lineageOf('beastkin', look).build.height;
