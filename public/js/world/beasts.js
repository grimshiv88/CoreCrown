// The bodies of the great beasts (data/beasts.mjs): dragons with four legs and two great wings,
// wyverns whose wings are their front legs, and the Spirit King of the lake, a crowned giant of
// living water. Built from simple shapes, in metres, standing on the ground at y = 0.
import * as THREE from 'three';
import { GlowLight } from './lightpool.js';
import { buildDragonBody } from '../characters/dragonform.js';

const mats = new Map();
function mat(color, o = {}) {
  const k = `${color}|${JSON.stringify(o)}`;
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o }));
  return mats.get(k);
}
function mesh(geo, m, parent, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  parent.add(o);
  return o;
}
// a bone (a tapered cylinder) from a to b, in its parent's space
function bone(parent, a, b, r0, r1, m) {
  const d = new THREE.Vector3().subVectors(b, a);
  const o = mesh(new THREE.CylinderGeometry(r1, r0, d.length(), 7), m, parent);
  o.position.copy(a).addScaledVector(d, 0.5);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return o;
}

export function buildBeast(def) {
  return def.shape === 'spirit' ? buildSpirit(def) : buildDragon(def);
}

// ---------- dragons and wyverns ----------
// (the body itself: characters/dragonform.js; each kind its own horns, tail tip and spines)
const LOOKS = {
  fire_dragon: { horns: 6, tailTip: 'spade', spines: 13, frill: true },
  frost_dragon: { horns: 4, tailTip: 'blade', spines: 13 },
  storm_dragon: { horns: 4, tailTip: 'fork', spines: 13, frill: true },
  dragon_king: { horns: 8, tailTip: 'star', spines: 21, crown: true, frill: true },
  fire_wyvern: { horns: 2, spines: 9 }, frost_wyvern: { horns: 2, spines: 9 }, peak_wyvern: { horns: 4, spines: 9 },
};
const lookOf = (def) => def.look || LOOKS[Object.keys(LOOKS).find((k) => def.name && k.replace('_', ' ') === def.name.toLowerCase())] || LOOKS[def.cosmic ? 'dragon_king' : def.shape === 'wyvern' ? 'fire_wyvern' : 'fire_dragon'];
function buildDragon(def) {
  const L = def.len, wyvern = def.shape === 'wyvern';
  const root = buildDragonBody({ len: L, wyvern, colors: { ...def.colors, tip: def.colors.tip || '#16110e' }, ...lookOf(def) });
  const B = root.userData.beast;
  const { beast, head, wings } = B;
  const bw = L * (wyvern ? 0.058 : 0.07), bh = L * (wyvern ? 0.062 : 0.074), bl = L * (wyvern ? 0.15 : 0.17);
  const hs = L * (wyvern ? 0.036 : 0.04), S = L * (wyvern ? 0.62 : 0.56);
  const scales = B.mats.skin, wingM = B.mats.wing;
  void bl;
  // the King of the Wild Dragons: scales full of stars, wings like a nebula, a crown and a halo of stars
  let cosmic = null;
  if (def.cosmic) {
    wingM.emissive = new THREE.Color('#7a2ad0'); wingM.emissiveIntensity = 0.55;
    scales.emissive = new THREE.Color('#2a1a60'); scales.emissiveIntensity = 0.35;
    const starM = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const starG = new THREE.SphereGeometry(L * 0.0035, 5, 4);
    const sprinkle = (parent, n, at) => { for (let i = 0; i < n; i++) mesh(starG, starM, parent, ...at()).castShadow = false; };
    // (on the body's skin, and over each wing)
    sprinkle(beast, 70, () => { const a = Math.random() * 6.28, b = Math.random() * 2 - 1, r = Math.sqrt(1 - b * b); return [Math.cos(a) * r * bw * 1.01, Math.sin(a) * r * bh * 1.01, b * bl]; });
    for (const w of wings) {
      const inner = w.g.children[0];
      sprinkle(inner, 60, () => { const x = 0.05 + Math.random() * 0.75, b = Math.random() * 0.55 * (1 - x * 0.4); return [x * S, 0.02, -b * S]; });
    }
    // a crown of pale starlight horns
    const crownM = new THREE.MeshStandardMaterial({ color: '#fff4d0', emissive: '#e8c8ff', emissiveIntensity: 1.4, metalness: 0.6, roughness: 0.3 });
    const ring = mesh(new THREE.TorusGeometry(hs * 0.55, hs * 0.07, 6, 18), crownM, head, 0, hs * 0.75, hs * 0.1); ring.rotation.x = Math.PI / 2 - 0.2;
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; const c = mesh(new THREE.ConeGeometry(hs * 0.08, hs * (i % 2 ? 0.45 : 0.75), 5), crownM, head, Math.cos(a) * hs * 0.55, hs * 1.05, hs * 0.1 + Math.sin(a) * hs * 0.55); c.rotation.x = -0.2; }
    // the halo: stars that circle above his back, and a light that colours the land below him
    const halo = new THREE.Group(); halo.position.set(0, bh * 2.2, 0); beast.add(halo);
    const orbM = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#c8a0ff', emissiveIntensity: 3 });
    const orbs = [];
    for (let i = 0; i < 9; i++) { const o = mesh(new THREE.SphereGeometry(L * 0.012, 8, 6), orbM, halo); o.castShadow = false; orbs.push(o); }
    const light = new GlowLight('#a060ff', 60, L * 4, 1.4); light.position.y = bh * 1.5; beast.add(light);
    cosmic = { halo, orbs, light, r: bw * 2.2, wingM };
  }

  B.cosmic = cosmic;
  return root;
}

// ---------- the Spirit King ----------
function buildSpirit(def) {
  const C = def.colors, H = def.height || 9;
  const water = new THREE.MeshStandardMaterial({ color: C.body, emissive: C.glow, emissiveIntensity: 0.55, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.72 });
  const deep = new THREE.MeshStandardMaterial({ color: '#2a8aa8', emissive: '#4ac0e0', emissiveIntensity: 0.4, roughness: 0.1, transparent: true, opacity: 0.6, side: THREE.DoubleSide });
  const gold = mat(C.crown, { metalness: 0.8, roughness: 0.25 });
  const glow = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: C.glow, emissiveIntensity: 3 });
  const root = new THREE.Group();
  const beast = new THREE.Group(); root.add(beast);
  // a robe of falling water, a broad chest, and a head crowned in gold and pearl
  const robe = mesh(new THREE.CylinderGeometry(H * 0.09, H * 0.24, H * 0.62, 20, 1, true), deep, beast, 0, H * 0.31, 0);
  void robe;
  const chest = mesh(new THREE.SphereGeometry(1, 16, 12), water, beast, 0, H * 0.66, 0); chest.scale.set(H * 0.11, H * 0.12, H * 0.08);
  const head = new THREE.Group(); head.position.y = H * 0.83; beast.add(head);
  mesh(new THREE.SphereGeometry(H * 0.065, 16, 12), water, head);
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(H * 0.011, 8, 6), glow, head, s * H * 0.024, H * 0.008, H * 0.055);
  // a beard of flowing water
  const beard = mesh(new THREE.ConeGeometry(H * 0.04, H * 0.12, 10), water, head, 0, -H * 0.08, H * 0.03); beard.rotation.x = Math.PI;
  const crown = new THREE.Group(); crown.position.y = H * 0.06; head.add(crown);
  mesh(new THREE.TorusGeometry(H * 0.055, H * 0.008, 8, 24), gold, crown).rotation.x = Math.PI / 2;
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; mesh(new THREE.ConeGeometry(H * 0.01, H * 0.05, 5), gold, crown, Math.sin(a) * H * 0.055, H * 0.025, Math.cos(a) * H * 0.055); }
  mesh(new THREE.SphereGeometry(H * 0.014, 10, 8), glow, crown, 0, H * 0.012, H * 0.058);
  // arms, held out over the water
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * H * 0.12, H * 0.72, 0); beast.add(sh);
    sh.rotation.z = s * 0.5;
    bone(sh, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -H * 0.2, H * 0.04), H * 0.03, H * 0.022, water);
    const hand = mesh(new THREE.SphereGeometry(H * 0.03, 10, 8), water, sh, 0, -H * 0.21, H * 0.05);
    arms.push({ sh, hand, side: s });
  }
  // orbs of water circling him, and rings spreading on the lake round his feet
  const orbs = [];
  for (let i = 0; i < 4; i++) { const o = mesh(new THREE.SphereGeometry(H * 0.025, 10, 8), glow, root, 0, H * 0.5, 0); orbs.push(o); }
  const rings = [];
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 40), new THREE.MeshBasicMaterial({ color: C.glow, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }));
    r.rotation.x = -Math.PI / 2; r.position.y = 0.05; root.add(r); rings.push(r);
  }
  const light = new GlowLight(C.glow, 30, 45, 1.6); light.position.y = H * 0.6; root.add(light);
  const mouth = new THREE.Object3D(); arms[1].hand.add(mouth);
  root.userData.beast = { shape: 'spirit', beast, head, arms, orbs, rings, light, mouth, H };
  root.userData.height = H;
  return root;
}

// Move a beast's body. `o`: { air (in flight), speed, open (mouth open / casting), dead (seconds) }
export function animateBeast(root, t, o = {}) {
  const B = root.userData.beast;
  if (!B) return;
  if (B.shape === 'spirit') {
    B.beast.position.y = Math.sin(t * 1.1) * 0.25;
    B.beast.rotation.z = 0;
    for (const a of B.arms) {
      a.sh.rotation.x = o.open ? -1.4 : -0.2 + Math.sin(t * 0.8 + a.side) * 0.1;
      a.sh.rotation.z = a.side * (o.open ? 0.2 : 0.5);
    }
    B.orbs.forEach((orb, i) => { const a = t * 0.9 + (i / B.orbs.length) * Math.PI * 2; orb.position.set(Math.cos(a) * B.H * 0.28, B.H * (0.45 + Math.sin(t * 1.7 + i) * 0.08), Math.sin(a) * B.H * 0.28); });
    B.rings.forEach((r, i) => { const k = ((t * 0.35 + i / B.rings.length) % 1); r.scale.setScalar(1 + k * B.H * 0.9); r.material.opacity = 0.45 * (1 - k); });
    B.light.intensity = 26 + Math.sin(t * 2.3) * 5;
    if (o.dead) { const k = Math.min(1, o.dead / 3); B.beast.position.y = -k * B.H; B.light.intensity *= 1 - k; }
    return;
  }
  const { beast, neck, head, jaw, tail, wings, legs, y0, shape, cosmic } = B;
  if (cosmic) {
    cosmic.halo.visible = !o.dead;
    cosmic.orbs.forEach((orb, i) => { const a = t * 0.7 + (i / cosmic.orbs.length) * Math.PI * 2; orb.position.set(Math.cos(a) * cosmic.r, Math.sin(t * 1.3 + i * 2) * cosmic.r * 0.15, Math.sin(a) * cosmic.r); });
    cosmic.light.intensity = o.dead ? Math.max(0, 60 - o.dead * 20) : 50 + Math.sin(t * 1.7) * 12 + (o.glow || 0) * 300;
    cosmic.wingM.emissiveIntensity = 0.45 + Math.sin(t * 0.8) * 0.15 + (o.glow || 0) * 2;
  }
  if (o.dead) {
    // fallen on its side, wings spread on the ground
    const k = Math.min(1, o.dead / 1.2);
    beast.rotation.z = k * 1.35; beast.rotation.x = 0;
    beast.position.y = y0 * (1 - k * 0.55);
    for (const w of wings) { w.g.rotation.set(0, w.side * 1.25 * k, w.side * 0.35 * k); }
    for (const l of legs) { l.hip.rotation.x = 0.4 * k; l.knee.rotation.x = 0.5 * k; }
    jaw.rotation.x = 0.35 * k;
    neck.forEach((g, i) => { g.rotation.y = 0.15 * k; if (i > 1) g.rotation.x = 0.15 * k; });
    return;
  }
  const flying = o.air > 0.8;
  // wings beat while it flies (slower as it glides), and fold along its sides on the ground
  // (a ridden one is given how it flies, see flightfeel.mjs: o.flap how big its beats are, 0 when it
  //  glides; o.rate how fast; o.tuck wings swept back in a dive; o.flare wings forward to land. Its beat
  //  keeps its own phase, so beating faster or slower never jerks the wings)
  const rate = (shape === 'wyvern' ? 4.4 : 3.4) * (o.rate || 1);
  if (o.dt) B.phase = ((B.phase ?? t * rate) + o.dt * rate) % (Math.PI * 2);
  const beat = o.dt ? Math.sin(B.phase) : Math.sin(t * rate);
  const amp = o.flap ?? 1, tuck = o.tuck || 0, flare = o.flare || 0;
  // (folding: the arm swings back along its side and the fingers close up, so the skin bunches
  //  into a narrow folded wing; it opens out again over half a second when it takes off)
  B.fold = (B.fold ?? 1) + ((flying ? 0 : 1) - (B.fold ?? 1)) * Math.min(1, (o.dt || 0.016) * 4);
  const f = B.fold;
  for (const w of wings) {
    const inner = w.g.children[0];
    inner.scale.set(w.side * (1 - 0.58 * f), 1, 1 - 0.25 * f);
    // (gliding, the wings are held out a little above level; a steep dive sweeps them back and down;
    //  the flare swings them forward and tips them up to brake)
    const up = beat * 0.62 * amp + 0.12 + (1 - Math.min(1, amp)) * 0.06 - tuck * 0.25;
    w.g.rotation.set(0.25 * f - flare * 0.3 * (1 - f), w.side * (0.3 * f + (tuck * 0.55 - flare * 0.3) * (1 - f)), w.side * (up * (1 - f) + 1.05 * f));
  }
  // (a ridden one settles on its legs as it touches down: o.settle counts down from 0.6 s)
  beast.position.y = y0 + (flying ? -beat * y0 * 0.05 * Math.min(1, amp) : 0) - (o.settle ? Math.sin((o.settle / 0.6) * Math.PI) * y0 * 0.08 : 0);
  // (a ridden one eases back to level after landing, so it is given its tilt on the ground too)
  beast.rotation.x = flying || o.ridden ? (o.pitch || 0) : 0;
  beast.rotation.z = flying || o.ridden ? (o.bank || 0) : 0;
  // the tail sways (and swings out against a bank), the neck snakes a little, the head turns into a turn
  tail.forEach((g, i) => { g.rotation.y = Math.sin(t * 1.4 - i * 0.55) * 0.09 + (o.swipe || 0) * 0.32 + (flying ? (o.bank || 0) * 0.12 : 0); }); // (swipe: a sweep of the tail)
  neck.forEach((g, i) => { g.rotation.y = Math.sin(t * 0.9 - i * 0.4) * 0.04 + (o.look || 0) / neck.length; });
  head.rotation.x = 0.25 + (o.open ? -0.15 : 0);
  jaw.rotation.x = o.open ? 0.55 + Math.sin(t * 30) * 0.04 : 0.04;
  // legs tucked back in flight; a stride when it walks
  const step = Math.sin(t * (2 + (o.speed || 0) * 0.4));
  for (const l of legs) {
    if (flying) {
      // tucked back, and reaching down for the ground in the flare
      l.hip.rotation.x = (l.front ? 0.9 : 1.1) * (1 - flare) + (l.front ? -0.25 : 0.15) * flare;
      l.knee.rotation.x = (l.front ? -1.2 : 0.6) * (1 - flare) + (l.front ? 0.3 : -0.4) * flare;
    }
    else { const s = (o.speed || 0) > 0.3 ? step * 0.45 * l.side * (l.front ? 1 : -1) : 0; l.hip.rotation.x = s; l.knee.rotation.x = l.front ? 0.2 : -0.3; }
  }
  // a rake of the front claws (o.claw 0..1): the forelegs reach up and forward, and strike
  if (o.claw) for (const l of legs) if (l.front) { l.hip.rotation.x = (flying ? -0.4 : -1.2) * o.claw + l.hip.rotation.x * (1 - o.claw); l.knee.rotation.x = 0.9 * o.claw; }
  if (o.tired && !flying) {
    // worn out: down on its belly, head low, breathing hard
    beast.position.y = y0 * 0.55 + Math.sin(t * 3) * y0 * 0.02;
    for (const l of legs) { l.hip.rotation.x = l.front ? -0.9 : 0.9; l.knee.rotation.x = l.front ? 1.5 : -1.5; }
    neck.forEach((g, i) => { g.rotation.x = i < 2 ? 0.1 : 0.25; });
    head.rotation.x = 0.5;
  } else neck.forEach((g, i) => { g.rotation.x = i < 2 ? -0.32 : 0.12; });
}

// A breath (fire, frost, storm or water) from a beast's mouth: a cone of light pointing along +z,
// `len` metres long. Point it with lookAt.
const BREATH = {
  fire: ['#ffb030', '#ff5a10'], frost: ['#e8fbff', '#6ad0ff'], storm: ['#f4f8ff', '#7ab8ff'], water: ['#e0fcff', '#40c0e8'], cosmic: ['#fff0ff', '#9a40ff'],
};
export function makeBreath(kind, len = 16, width = 3) {
  const [c1, c2] = BREATH[kind] || BREATH.fire;
  const g = new THREE.Group();
  const cone = (r, l, color, op) => {
    const geo = new THREE.ConeGeometry(r, l, 18, 1, true);
    geo.rotateX(-Math.PI / 2); geo.translate(0, 0, l / 2);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    g.add(m);
    return m;
  };
  const outer = cone(width, len, c2, 0.55), inner = cone(width * 0.45, len * 0.85, c1, 0.8);
  const light = new GlowLight(c2, 40, len * 2.2, 1.5); light.position.z = len * 0.4; g.add(light);
  g.userData.tick = (t) => {
    outer.scale.set(1 + Math.sin(t * 40) * 0.08, 1 + Math.cos(t * 37) * 0.08, 1);
    inner.rotation.z = t * 9;
    light.intensity = 32 + Math.sin(t * 50) * 10;
  };
  g.userData.dispose = () => g.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  return g;
}

// A lake of lava in a volcano's crater (`r` metres across), glowing and slowly churning
export function buildLavaLake(r) {
  const g = new THREE.Group();
  const lava = new THREE.MeshStandardMaterial({ color: '#ff6a1a', emissive: '#ff3a00', emissiveIntensity: 2.2, roughness: 0.6 });
  const crust = new THREE.MeshStandardMaterial({ color: '#2a1a14', roughness: 1 });
  const pool = new THREE.Mesh(new THREE.CircleGeometry(r, 48), lava);
  pool.rotation.x = -Math.PI / 2; g.add(pool);
  // dark crusts drifting on it
  const crusts = [];
  for (let i = 0; i < 14; i++) {
    const c = new THREE.Mesh(new THREE.CircleGeometry(r * (0.05 + Math.random() * 0.08), 7), crust);
    c.rotation.x = -Math.PI / 2; c.position.y = 0.3;
    const a = Math.random() * 6.28, d = Math.random() * r * 0.8;
    c.userData.o = { a, d, s: (Math.random() - 0.5) * 0.02 };
    g.add(c); crusts.push(c);
  }
  const light = new GlowLight('#ff5a1a', 400, r * 4, 1.2); light.position.y = r * 0.3; g.add(light);
  g.userData.tick = (t) => {
    lava.emissiveIntensity = 2 + Math.sin(t * 0.9) * 0.4;
    for (const c of crusts) { const o = c.userData.o; const a = o.a + t * o.s; c.position.x = Math.cos(a) * o.d; c.position.z = Math.sin(a) * o.d; }
    light.intensity = 380 + Math.sin(t * 1.3) * 60;
  };
  return g;
}

// The Star Throne: the King of the Wild Dragons' peak. Rune stones float in a ring round the top and
// a pillar of starlight rises into the sky (seen from far away).
export function buildStarThrone(r = 40) {
  const g = new THREE.Group();
  const stoneM = new THREE.MeshStandardMaterial({ color: '#2a2440', roughness: 0.8 });
  const runeM = new THREE.MeshBasicMaterial({ color: '#c8a0ff' });
  const stones = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const s = new THREE.Group(); s.position.set(Math.cos(a) * r, 6, Math.sin(a) * r); s.rotation.y = -a; g.add(s);
    mesh(new THREE.BoxGeometry(2.2, 6, 1.2), stoneM, s);
    for (let k = 0; k < 3; k++) { const m = mesh(new THREE.PlaneGeometry(1, 0.5), runeM, s, 0, -1.5 + k * 1.5, 0.61); m.castShadow = false; m.rotation.z = k * 0.6; }
    stones.push(s);
  }
  const beamM = new THREE.MeshBasicMaterial({ color: '#b080ff', transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(3, 6, 900, 16, 1, true), beamM); beam.position.y = 450; g.add(beam);
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.6, 900, 10, 1, true), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending })); core.position.y = 450; g.add(core);
  const light = new GlowLight('#a070ff', 80, 140, 1.2); light.position.y = 10; g.add(light);
  g.userData.tick = (t) => {
    stones.forEach((s, i) => { s.position.y = 6 + Math.sin(t * 0.6 + i) * 1.2; s.rotation.x = Math.sin(t * 0.4 + i) * 0.1; });
    g.rotation.y = t * 0.05;
    beamM.opacity = 0.18 + Math.sin(t * 1.3) * 0.05;
  };
  return g;
}

// Starfall: a falling star (a burning rock and its trail) and the ring of light on the ground where it
// will strike. `land(t)` from 0 (just called) to 1 (it strikes).
export function makeStarfall(radius = 4.5) {
  const g = new THREE.Group();
  const ringM = new THREE.MeshBasicMaterial({ color: '#c080ff', transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  const ring = new THREE.Mesh(new THREE.RingGeometry(radius * 0.85, radius, 32), ringM); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.3; g.add(ring);
  const rock = new THREE.Group(); g.add(rock);
  const rockM = new THREE.MeshStandardMaterial({ color: '#fff0ff', emissive: '#c080ff', emissiveIntensity: 3 });
  rock.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1.2, 0), rockM));
  const trailGeo = new THREE.ConeGeometry(1.1, 14, 10, 1, true); trailGeo.translate(0, 7, 0);
  const trailM = new THREE.MeshBasicMaterial({ color: '#a060ff', transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
  rock.add(new THREE.Mesh(trailGeo, trailM));
  const flashM = new THREE.MeshBasicMaterial({ color: '#f0d8ff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const flash = new THREE.Mesh(new THREE.SphereGeometry(radius, 16, 10), flashM); flash.visible = false; g.add(flash);
  g.userData.tick = (k, t) => {
    ringM.opacity = 0.35 + Math.sin(t * 14) * 0.25;
    rock.visible = k < 1; rock.position.set(-(1 - k) * 30, (1 - k) * 90, 0); rock.rotation.z = 0.32;
    if (k >= 1) { const e = Math.min(1, (k - 1) * 3); flash.visible = true; flash.scale.setScalar(0.4 + e); flashM.opacity = 0.8 * (1 - e); ring.visible = false; }
  };
  g.userData.dispose = () => g.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  return g;
}

// The Supernova: a ball of starlight that swells round the King while he gathers it, then bursts.
// `k` from 0 to 1 while it gathers, then 1 to 2 as it bursts outwards.
export function makeNova(radius = 45) {
  const m = new THREE.MeshBasicMaterial({ color: '#e8c8ff', transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const s = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), m);
  const light = new GlowLight('#c090ff', 0, radius * 3, 1.2); s.add(light);
  s.userData.tick = (k, t) => {
    if (k < 1) { s.scale.setScalar(4 + k * 8 + Math.sin(t * 20) * 0.5); m.opacity = 0.2 + k * 0.4; light.intensity = 100 + k * 400; }
    else { const e = Math.min(1, k - 1); s.scale.setScalar(12 + e * radius); m.opacity = 0.7 * (1 - e); light.intensity = 900 * (1 - e); }
  };
  s.userData.dispose = () => { s.geometry.dispose(); m.dispose(); };
  return s;
}
