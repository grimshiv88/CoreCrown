// 3D pictures for everything that isn't a weapon or armour: energy cells and canisters (the
// Constructs' meals), bottles, Core Crystals, ores, ingots and cut stones, vegetables, materials,
// tools, furniture, seed pouches and Dragon eggs (Mohammed, 2026-12-01: every item precise and
// good to look at). Each is a small model at about its real size (metres), so the same model is
// used for its picture, a dropped item on the ground and a piece on a display stand.
//
// Living things are not drawn: mounts, farm stock and pets keep their plain mark, and a hunting
// trophy is a carved plaque with a bronze emblem rather than a creature's head.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const mats = new Map();
const std = (color, metalness = 0, roughness = 0.75, extra = {}) => {
  const k = `${color}|${metalness}|${roughness}|${JSON.stringify(extra)}`;
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra }));
  return mats.get(k);
};
const glow = (c, s = 1.6) => std(c, 0, 0.3, { emissive: c, emissiveIntensity: s });
const glass = (c = '#dfeaf2', o = 0.32) => std(c, 0, 0.05, { transparent: true, opacity: o, depthWrite: false });
const M = (geo, mat, fn) => { const o = new THREE.Mesh(geo, mat); o.castShadow = true; fn?.(o); return o; };
const lathe = (pts, n = 28) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r), y)), n);
const hash = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const rng = (seed) => { let x = seed || 1; return () => ((x = Math.imul(x ^ (x >>> 15), 2246822519) + 0x9e3779b9 >>> 0) / 4294967296); };
const UP = new THREE.Vector3(0, 1, 0);
const point = (o, x, y, z) => { o.quaternion.setFromUnitVectors(UP, new THREE.Vector3(x, y, z).normalize()); return o; };
// a lump: a ball pushed in and out at random, for ores, clay and stone
function lump(r, seed, { squash = 0.75, rough = 0.28, detail = 1 } = {}) {
  const g = new THREE.IcosahedronGeometry(r, detail), p = g.attributes.position, rnd = rng(seed);
  const seen = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
    if (!seen.has(k)) seen.set(k, 1 - rough / 2 + rnd() * rough);
    const s = seen.get(k);
    p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * squash, p.getZ(i) * s);
  }
  g.computeVertexNormals();
  return g;
}

// ---------- families ----------
// An energy cell: a glass tube of glowing charge in a metal case, with caps and a coloured band.
// `charge` is how full it glows (a raw cell, never charged, is dim and grey)
function cell({ glowC = '#ffb347', band = '#b8282a', case: cs = '#5a6270', charge = 0.85, fat = 1, tall = 1, ribs = 3 }) {
  const g = new THREE.Group(), r = 0.05 * fat, h = 0.16 * tall;
  const metal = std(cs, 0.85, 0.35), brass = std('#c9a24a', 1, 0.3);
  g.add(M(new THREE.CylinderGeometry(r * 1.06, r * 1.06, h * 0.14, 24), metal, (o) => { o.position.y = -h / 2; }));
  g.add(M(new THREE.CylinderGeometry(r * 1.06, r * 1.06, h * 0.14, 24), metal, (o) => { o.position.y = h / 2; }));
  g.add(M(new THREE.CylinderGeometry(r * 0.45, r * 0.55, h * 0.1, 16), brass, (o) => { o.position.y = h / 2 + h * 0.11; }));
  g.add(M(new THREE.CylinderGeometry(r, r, h * 0.86, 24, 1, true), glass('#e8f0ff', 0.28)));
  const fill = Math.max(0.12, charge) * h * 0.82;
  g.add(M(new THREE.CylinderGeometry(r * 0.86, r * 0.86, fill, 20), charge > 0.2 ? glow(glowC, 1.4 * charge + 0.2) : std('#4a4448', 0.2, 0.6), (o) => { o.position.y = -h * 0.41 + fill / 2; }));
  for (let i = 0; i < 4; i++) g.add(M(new THREE.BoxGeometry(r * 0.16, h * 0.86, r * 0.16), metal, (o) => { const a = (i / 4) * TAU + Math.PI / 4; o.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); }));
  for (let i = 0; i < ribs; i++) g.add(M(new THREE.TorusGeometry(r * 1.02, r * 0.07, 6, 24), i === 1 ? std(band, 0.3, 0.5) : metal, (o) => { o.rotation.x = Math.PI / 2; o.position.y = -h * 0.3 + i * h * 0.3; }));
  return g;
}
// a sealed canister (a can of something to drink or a ready meal), its label in two colours
function canister({ body = '#c8ccd2', label = '#2a7a4a', stripe = '#f0e0b0', w = 1, h = 1 }) {
  const g = new THREE.Group(), r = 0.045 * w, hh = 0.11 * h;
  const tin = std(body, 0.9, 0.3);
  g.add(M(new THREE.CylinderGeometry(r, r, hh, 28), tin));
  g.add(M(new THREE.CylinderGeometry(r * 1.01, r * 1.01, hh * 0.62, 28, 1, true), std(label, 0, 0.6)));
  g.add(M(new THREE.CylinderGeometry(r * 1.015, r * 1.015, hh * 0.1, 28, 1, true), std(stripe, 0, 0.5)));
  for (const y of [-hh / 2, hh / 2]) g.add(M(new THREE.TorusGeometry(r * 0.98, r * 0.06, 6, 28), tin, (o) => { o.rotation.x = Math.PI / 2; o.position.y = y; }));
  g.add(M(new THREE.TorusGeometry(r * 0.22, r * 0.04, 6, 16), tin, (o) => { o.rotation.x = Math.PI / 2; o.position.set(r * 0.3, hh / 2 + 0.003, 0); }));
  return g;
}
// a glass bottle of glowing liquid: shapes round, tall, flask, square, amphora, slim
function bottle({ liquid = '#e0262a', shape = 'round', cork = '#8a6a44', gold = false, glowS = 0.9 }) {
  const g = new THREE.Group();
  const B = {
    round: [[0, -0.07], [0.04, -0.068], [0.058, -0.03], [0.05, 0.02], [0.016, 0.045], [0.014, 0.075]],
    tall: [[0, -0.09], [0.032, -0.088], [0.034, 0.03], [0.016, 0.05], [0.013, 0.085]],
    flask: [[0, -0.07], [0.06, -0.068], [0.045, -0.01], [0.016, 0.035], [0.014, 0.08]],
    square: null,
    amphora: [[0, -0.08], [0.02, -0.078], [0.05, -0.03], [0.054, 0.01], [0.03, 0.04], [0.018, 0.06], [0.022, 0.075]],
    slim: [[0, -0.09], [0.022, -0.088], [0.026, 0.0], [0.012, 0.04], [0.011, 0.085]],
  }[shape];
  const liq = std(liquid, 0, 0.2, { emissive: liquid, emissiveIntensity: glowS });
  if (B) {
    g.add(M(lathe(B), glass()));
    const fillTop = B[Math.max(1, B.length - 3)][1];
    g.add(M(lathe(B.filter(([, y]) => y <= fillTop).map(([r, y]) => [r * 0.9, y + 0.002]).concat([[0, fillTop]])), liq));
  } else {
    g.add(M(new THREE.BoxGeometry(0.075, 0.11, 0.05), glass(), (o) => { o.position.y = -0.02; }));
    g.add(M(new THREE.BoxGeometry(0.066, 0.08, 0.042), liq, (o) => { o.position.y = -0.03; }));
    g.add(M(new THREE.CylinderGeometry(0.014, 0.02, 0.04, 12), glass(), (o) => { o.position.y = 0.055; }));
  }
  const top = B ? B[B.length - 1][1] : 0.075;
  g.add(M(new THREE.CylinderGeometry(0.016, 0.013, 0.024, 12), std(cork, 0, 0.9), (o) => { o.position.y = top + 0.008; }));
  if (gold) {
    g.add(M(new THREE.TorusGeometry(0.018, 0.004, 6, 16), std('#d9b45a', 1, 0.25), (o) => { o.rotation.x = Math.PI / 2; o.position.y = top - 0.012; }));
    g.add(M(new THREE.TorusGeometry(0.05, 0.003, 6, 28), std('#d9b45a', 1, 0.25), (o) => { o.rotation.x = Math.PI / 2; o.position.y = -0.02; }));
  }
  return g;
}
// a cut stone: brilliant, step-cut (emerald), round cabochon, a natural crystal or a pearl
function gem({ color = '#3aa0ff', cut = 'brilliant', size = 1, glowS = 0.35 }) {
  const g = new THREE.Group(), s = 0.04 * size;
  const m = std(color, 0.1, 0.06, { emissive: color, emissiveIntensity: glowS, transparent: cut !== 'pearl', opacity: 0.9 });
  if (cut === 'brilliant') {
    g.add(M(new THREE.CylinderGeometry(s * 0.62, s, s * 0.35, 8), m, (o) => { o.position.y = s * 0.18; }));
    g.add(M(new THREE.ConeGeometry(s, s * 1.1, 8), m, (o) => { o.rotation.x = Math.PI; o.position.y = -s * 0.55; }));
  } else if (cut === 'emerald') {
    g.add(M(new THREE.CylinderGeometry(s * 0.7, s * 0.95, s * 0.5, 8), m, (o) => { o.scale.z = 0.7; o.rotation.y = Math.PI / 8; }));
    g.add(M(new THREE.CylinderGeometry(s * 0.95, s * 0.5, s * 0.5, 8), m, (o) => { o.scale.z = 0.7; o.position.y = -s * 0.5; o.rotation.y = Math.PI / 8; }));
  } else if (cut === 'cabochon') {
    g.add(M(new THREE.SphereGeometry(s, 24, 16, 0, TAU, 0, Math.PI / 2), m, (o) => { o.scale.set(1, 0.6, 0.8); }));
  } else if (cut === 'pearl') {
    g.add(M(new THREE.SphereGeometry(s * 0.8, 24, 18), std(color, 0.2, 0.15, { emissive: color, emissiveIntensity: glowS })));
  } else { // a natural cluster of crystals
    const rnd = rng(hash(color));
    for (let i = 0; i < 5; i++) {
      const h = s * (1.2 + rnd() * 1.4), a = (i / 5) * TAU, lean = i ? 0.45 : 0;
      g.add(point(M(new THREE.CylinderGeometry(0, s * 0.35, h, 6), m, (o) => { o.position.set(Math.cos(a) * s * 0.3 * (i ? 1 : 0), h / 2 - s * 0.4, Math.sin(a) * s * 0.3 * (i ? 1 : 0)); }), Math.cos(a) * lean, 1, Math.sin(a) * lean));
    }
    g.add(M(lump(s * 0.8, hash(color) + 7), std('#5a5048', 0, 0.9), (o) => { o.position.y = -s * 0.5; }));
  }
  return g;
}
// a Core Crystal: the gem that runs a Construct, held in a small brass cradle, brighter by rank
function core(rank) {
  const C = ['#9ac8d8', '#bfe8ff', '#6ad8ff', '#7a9aff', '#ff8a3a', '#ffd84a', '#c89aff'][rank] || '#9ac8d8';
  const g = new THREE.Group(), s = 0.035 + rank * 0.008;
  const m = std(C, 0.1, 0.05, { emissive: C, emissiveIntensity: 0.5 + rank * 0.35, transparent: true, opacity: 0.88 });
  g.add(M(new THREE.OctahedronGeometry(s, 0), m, (o) => { o.scale.set(0.8, 1.5, 0.8); o.position.y = s * 0.4; }));
  g.add(M(new THREE.OctahedronGeometry(s * 0.55, 0), glow('#ffffff', 1.4 + rank * 0.4), (o) => { o.scale.set(0.8, 1.5, 0.8); o.position.y = s * 0.4; }));
  if (rank >= 3) for (let i = 0; i < 4; i++) g.add(M(new THREE.OctahedronGeometry(s * 0.35, 0), m, (o) => { const a = (i / 4) * TAU; o.position.set(Math.cos(a) * s * 0.75, -s * 0.2, Math.sin(a) * s * 0.75); o.scale.set(0.7, 1.4, 0.7); point(o, Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5); }));
  const brass = std(rank >= 5 ? '#f0c860' : '#c9a24a', 1, 0.3);
  g.add(M(new THREE.TorusGeometry(s * 0.75, s * 0.08, 6, 24), brass, (o) => { o.rotation.x = Math.PI / 2; o.position.y = -s * 0.55; }));
  for (let i = 0; i < 4; i++) g.add(M(new THREE.BoxGeometry(s * 0.12, s * 0.7, s * 0.12), brass, (o) => { const a = (i / 4) * TAU; o.position.set(Math.cos(a) * s * 0.72, -s * 0.3, Math.sin(a) * s * 0.72); point(o, -Math.cos(a) * 0.4, 1, -Math.sin(a) * 0.4); }));
  return g;
}
// ore: a rough rock lump with veins and glints of its metal
function ore({ rock = '#6a6460', vein = '#c0703a', seed = 1 }) {
  const g = new THREE.Group(), rnd = rng(seed);
  g.add(M(lump(0.06, seed), std(rock, 0, 0.92)));
  const v = std(vein, 1, 0.3, { emissive: vein, emissiveIntensity: 0.15 });
  for (let i = 0; i < 9; i++) { const a = rnd() * TAU, b = (rnd() - 0.5) * 1.4; g.add(M(lump(0.012 + rnd() * 0.01, seed + i * 13, { squash: 0.6 }), v, (o) => { o.position.set(Math.cos(a) * Math.cos(b) * 0.055, Math.sin(b) * 0.04, Math.sin(a) * Math.cos(b) * 0.055); })); }
  return g;
}
function ingot(color, metalness = 1) {
  const g = new THREE.Group(), m = std(color, metalness, 0.3);
  const geo = new THREE.CylinderGeometry(0.035 * Math.SQRT2, 0.05 * Math.SQRT2, 0.035, 4, 1);
  geo.rotateY(Math.PI / 4); geo.scale(1.8, 1, 0.9);
  g.add(M(geo, m));
  g.add(M(new THREE.BoxGeometry(0.07, 0.002, 0.03), std('#000000', 0, 0.9, { transparent: true, opacity: 0.25 }), (o) => { o.position.y = 0.0185; }));
  return g;
}
// a sheaf of stalks tied in the middle (hay, grain, reed, herbs)
function sheaf(color, head = null, n = 26, len = 0.3) {
  const g = new THREE.Group(), rnd = rng(hash(color));
  const stalk = std(color, 0, 0.85);
  for (let i = 0; i < n; i++) { const a = rnd() * TAU, r = rnd() * 0.025, lean = r * 2.5; g.add(point(M(new THREE.CylinderGeometry(0.002, 0.0025, len, 4), stalk, (o) => { o.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); }), Math.cos(a) * lean, 1, Math.sin(a) * lean)); if (head) g.add(M(new THREE.SphereGeometry(0.006, 6, 4), std(head, 0, 0.8), (o) => { o.position.set(Math.cos(a) * (r + lean * len * 0.5), len / 2, Math.sin(a) * (r + lean * len * 0.5)); o.scale.y = 2.4; })); }
  g.add(M(new THREE.TorusGeometry(0.03, 0.005, 6, 18), std('#8a6a3a', 0, 0.9), (o) => { o.rotation.x = Math.PI / 2; }));
  return g;
}
// a sack of cloth, tied at the top
function sack(color = '#c8a878', tie = '#6a4a2a') {
  const g = new THREE.Group();
  g.add(M(lathe([[0, -0.1], [0.07, -0.095], [0.085, -0.04], [0.078, 0.03], [0.04, 0.07], [0.025, 0.085], [0.04, 0.11], [0.0, 0.115]], 20), std(color, 0, 0.95), (o) => { o.scale.z = 0.85; }));
  g.add(M(new THREE.TorusGeometry(0.026, 0.006, 6, 16), std(tie, 0, 0.9), (o) => { o.rotation.x = Math.PI / 2; o.position.y = 0.083; }));
  return g;
}
// a fang, tooth, horn or tusk: a curved tapering point
function fang({ color = '#ece2c8', len = 0.12, r = 0.016, curve = 0.03, root = null }) {
  const pts = [];
  for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector3(curve * t * t, t * len, 0)); }
  const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, r, 10, true);
  const p = tube.attributes.position;
  for (let i = 0; i < p.count; i++) { const t = Math.min(1, Math.max(0, p.getY(i) / len)), cx = curve * t * t, k = 1 - t * 0.96; p.setXYZ(i, cx + (p.getX(i) - cx) * k, p.getY(i), p.getZ(i) * k); }
  tube.computeVertexNormals();
  const g = new THREE.Group();
  g.add(M(tube, std(color, 0, 0.4), (o) => { o.position.y = -len / 2; }));
  if (root) g.add(M(new THREE.CylinderGeometry(r * 0.95, r * 0.8, r * 1.2, 10), std(root, 0, 0.7), (o) => { o.position.y = -len / 2; }));
  return g;
}
// a scale: a rounded, ridged plate
function scale(color, size = 1, shine = 0.4) {
  const s = new THREE.Shape(), w = 0.05 * size;
  s.moveTo(0, -w * 1.1); s.quadraticCurveTo(w * 1.1, -w * 0.6, w * 0.9, w * 0.4); s.quadraticCurveTo(w * 0.4, w * 1.2, 0, w * 1.25); s.quadraticCurveTo(-w * 0.4, w * 1.2, -w * 0.9, w * 0.4); s.quadraticCurveTo(-w * 1.1, -w * 0.6, 0, -w * 1.1);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.004, bevelSegments: 2, curveSegments: 10 });
  const g = new THREE.Group();
  g.add(M(geo, std(color, 0.5, 0.25, { emissive: color, emissiveIntensity: shine * 0.3 })));
  g.add(M(new THREE.BoxGeometry(0.004, w * 1.8, 0.004), std(color, 0.6, 0.2), (o) => { o.position.set(0, 0, 0.011); }));
  g.rotation.x = -0.5;
  return g;
}
const veg = {
  carrot: () => { const g = new THREE.Group(); g.add(M(lathe([[0, -0.1], [0.006, -0.09], [0.018, -0.02], [0.022, 0.04], [0, 0.045]]), std('#f07a1a', 0, 0.7))); for (let i = 0; i < 5; i++) g.add(point(M(new THREE.ConeGeometry(0.006, 0.08, 4), std('#3a8a2a', 0, 0.8), (o) => { const a = (i / 5) * TAU; o.position.set(Math.cos(a) * 0.006, 0.08, Math.sin(a) * 0.006); }), Math.cos(i) * 0.4, 1, Math.sin(i) * 0.4)); return g; },
  cabbage: () => { const g = new THREE.Group(); g.add(M(new THREE.SphereGeometry(0.06, 20, 14), std('#9ac860', 0, 0.7))); for (let i = 0; i < 6; i++) g.add(M(new THREE.SphereGeometry(0.064, 16, 10, 0, 1.6, 0, 1.6), std('#6aa840', 0, 0.75, { side: THREE.DoubleSide }), (o) => { o.rotation.set(0.3, (i / 6) * TAU, 0.4); })); return g; },
  lettuce: () => { const g = new THREE.Group(); for (let i = 0; i < 9; i++) g.add(M(new THREE.SphereGeometry(0.06, 14, 8, 0, 1.2, 0, 1.2), std(i % 2 ? '#a8e070' : '#7ac850', 0, 0.7, { side: THREE.DoubleSide }), (o) => { o.rotation.set(0.6, (i / 9) * TAU, 0.2); o.scale.y = 1.3; })); return g; },
  turnip: () => { const g = new THREE.Group(); g.add(M(lathe([[0, -0.07], [0.01, -0.05], [0.045, -0.01], [0.04, 0.03], [0.012, 0.045], [0, 0.05]]), std('#e8e0f0', 0, 0.6))); g.add(M(lathe([[0.04, 0.0], [0.042, 0.02], [0.012, 0.045], [0, 0.05]]), std('#9a4aa0', 0, 0.6))); for (let i = 0; i < 4; i++) g.add(point(M(new THREE.ConeGeometry(0.008, 0.07, 4), std('#3a8a2a', 0, 0.8), (o) => { o.position.y = 0.08; }), Math.cos(i * 1.6) * 0.5, 1, Math.sin(i * 1.6) * 0.5)); return g; },
  potato: () => { const g = new THREE.Group(); g.add(M(lump(0.045, 5, { squash: 0.7, rough: 0.15 }), std('#b8925a', 0, 0.9), (o) => { o.scale.set(1.4, 1, 1); })); return g; },
  onion: () => { const g = new THREE.Group(); g.add(M(lathe([[0, -0.045], [0.03, -0.04], [0.05, -0.005], [0.035, 0.03], [0.008, 0.06], [0, 0.07]]), std('#c88a4a', 0, 0.45))); return g; },
  pumpkin: () => { const g = new THREE.Group(); for (let i = 0; i < 8; i++) g.add(M(new THREE.SphereGeometry(0.06, 16, 12), std('#f08a1a', 0, 0.6), (o) => { const a = (i / 8) * TAU; o.position.set(Math.cos(a) * 0.04, 0, Math.sin(a) * 0.04); o.scale.set(0.7, 0.85, 0.7); })); g.add(M(new THREE.CylinderGeometry(0.008, 0.012, 0.04, 6), std('#4a6a2a', 0, 0.8), (o) => { o.position.y = 0.06; o.rotation.z = 0.3; })); return g; },
  cactus: () => { const g = new THREE.Group(); g.add(M(new THREE.SphereGeometry(0.05, 14, 10), std('#5a9a4a', 0, 0.7), (o) => { o.scale.set(1.3, 0.5, 0.9); })); g.add(M(new THREE.SphereGeometry(0.04, 14, 10), std('#c8e0a0', 0, 0.5), (o) => { o.scale.set(1.2, 0.3, 0.8); o.position.y = 0.012; })); return g; },
};
// a dragon's or wyvern's egg: its shell in its line's colours, with glowing cracks of its element
function dragonEgg(id) {
  const looks = {
    fire_dragon: ['#3a1410', '#ff5a1a'], storm_dragon: ['#1e1838', '#9a7aff'], frost_dragon: ['#c8e0f0', '#5ac8ff'],
    fire_wyvern: ['#6a2a18', '#ff8a3a'], frost_wyvern: ['#e0f0f8', '#8ad8ff'], peak_wyvern: ['#5a5650', '#e8d8a0'],
  };
  const [shell, el] = looks[id.replace('egg_', '')] || ['#4a4040', '#ffd27a'];
  const g = new THREE.Group();
  g.add(M(lathe([[0, -0.11], [0.05, -0.1], [0.075, -0.04], [0.07, 0.04], [0.045, 0.1], [0, 0.125]], 32), std(shell, 0.3, 0.35)));
  const rnd = rng(hash(id));
  for (let i = 0; i < 8; i++) { const a = rnd() * TAU, y = -0.07 + rnd() * 0.14; g.add(point(M(new THREE.BoxGeometry(0.004, 0.05, 0.004), glow(el, 2), (o) => { o.position.set(Math.cos(a) * 0.072 * (1 - Math.abs(y) * 2.5), y, Math.sin(a) * 0.072 * (1 - Math.abs(y) * 2.5)); }), Math.sin(a), 0.6, -Math.cos(a))); }
  for (let i = 0; i < 14; i++) { const a = rnd() * TAU, y = -0.08 + rnd() * 0.16; const rr = 0.074 * Math.sqrt(Math.max(0.05, 1 - (y / 0.12) ** 2)); g.add(M(new THREE.SphereGeometry(0.008, 6, 4), std(shell, 0.4, 0.3), (o) => { o.position.set(Math.cos(a) * rr, y, Math.sin(a) * rr); o.scale.set(1.2, 0.5, 1.2); })); }
  return g;
}
const furniture = {
  bed(fine) { const g = new THREE.Group(), wd = std(fine ? '#5a2a1a' : '#8a6440', 0, 0.7); g.add(M(new THREE.BoxGeometry(0.9, 0.12, 2), wd, (o) => { o.position.y = 0.25; })); g.add(M(new THREE.BoxGeometry(0.86, 0.1, 1.9), std(fine ? '#e8e0f0' : '#e8dcc0', 0, 0.9), (o) => { o.position.y = 0.36; })); g.add(M(new THREE.BoxGeometry(0.88, 0.06, 1.2), std(fine ? '#7a1a3a' : '#5a7aa0', 0, 0.9), (o) => { o.position.set(0, 0.42, 0.38); })); g.add(M(new THREE.BoxGeometry(0.5, 0.1, 0.3), std('#ffffff', 0, 0.95), (o) => { o.position.set(0, 0.45, -0.75); })); g.add(M(new THREE.BoxGeometry(0.9, 0.6, 0.08), wd, (o) => { o.position.set(0, 0.5, -1); })); for (const [x, z] of [[-0.42, -0.96], [0.42, -0.96], [-0.42, 0.96], [0.42, 0.96]]) g.add(M(new THREE.BoxGeometry(0.07, 0.3, 0.07), wd, (o) => { o.position.set(x, 0.15, z); })); if (fine) for (const [x, z] of [[-0.42, -0.96], [0.42, -0.96], [-0.42, 0.96], [0.42, 0.96]]) g.add(M(new THREE.CylinderGeometry(0.025, 0.025, 1.7, 8), std('#c9a24a', 1, 0.3), (o) => { o.position.set(x, 0.85, z); })); g.rotation.y = 0.7; return g; },
  table(look) { const g = new THREE.Group(), top = look === 'marble' ? std('#f0ece4', 0.1, 0.2) : look === 'crate' ? std('#a8845a', 0, 0.85) : std('#7a5432', 0, 0.6); g.add(M(new THREE.BoxGeometry(1.2, 0.06, 0.8), top, (o) => { o.position.y = 0.75; })); for (const [x, z] of [[-0.52, -0.32], [0.52, -0.32], [-0.52, 0.32], [0.52, 0.32]]) g.add(M(look === 'marble' ? new THREE.CylinderGeometry(0.04, 0.05, 0.72, 10) : new THREE.BoxGeometry(0.07, 0.72, 0.07), look === 'marble' ? std('#c9a24a', 1, 0.3) : top, (o) => { o.position.set(x, 0.36, z); })); g.rotation.y = 0.5; return g; },
  chair(look) { const g = new THREE.Group(), wd = std('#6b4a2e', 0, 0.7), seat = look === 'velvet' ? std('#7a1a3a', 0, 0.9) : wd; g.add(M(new THREE.BoxGeometry(0.45, 0.06, 0.45), seat, (o) => { o.position.y = 0.45; })); if (look !== 'stool') g.add(M(new THREE.BoxGeometry(0.45, 0.5, 0.05), seat, (o) => { o.position.set(0, 0.72, -0.2); })); for (const [x, z] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) g.add(M(new THREE.CylinderGeometry(0.022, 0.025, 0.45, 8), look === 'velvet' ? std('#c9a24a', 1, 0.3) : wd, (o) => { o.position.set(x, 0.22, z); })); g.rotation.y = 0.6; return g; },
  rug(color) { const g = new THREE.Group(); g.add(M(new THREE.BoxGeometry(1.4, 0.015, 0.9), std(color, 0, 0.95))); g.add(M(new THREE.BoxGeometry(1.1, 0.017, 0.6), std('#e8d0a0', 0, 0.95))); g.add(M(new THREE.BoxGeometry(0.9, 0.019, 0.4), std(color, 0, 0.95))); g.rotation.set(0.9, 0.4, 0); return g; },
  candle(stub) { const g = new THREE.Group(); g.add(M(new THREE.CylinderGeometry(0.06, 0.07, 0.015, 16), std('#c9a24a', 1, 0.3))); g.add(M(new THREE.CylinderGeometry(0.02, 0.022, stub ? 0.05 : 0.14, 12), std('#f0e8d0', 0, 0.6), (o) => { o.position.y = (stub ? 0.05 : 0.14) / 2; })); g.add(M(new THREE.ConeGeometry(0.01, 0.03, 8), glow('#ffb347', 2.5), (o) => { o.position.y = (stub ? 0.05 : 0.14) + 0.02; })); return g; },
  lamp() { const g = new THREE.Group(); g.add(M(lathe([[0, -0.02], [0.08, -0.015], [0.09, 0.01], [0.03, 0.03], [0.012, 0.05]]), std('#c9a24a', 1, 0.3))); g.add(M(new THREE.ConeGeometry(0.012, 0.04, 8), glow('#ffb347', 2.5), (o) => { o.position.set(0.1, 0.03, 0); })); g.add(M(new THREE.TorusGeometry(0.03, 0.006, 6, 16, Math.PI), std('#c9a24a', 1, 0.3), (o) => { o.position.set(-0.08, 0.01, 0); })); return g; },
  wardrobe(grand) { const g = new THREE.Group(), wd = std(grand ? '#4a2416' : '#7a5432', 0, 0.6); g.add(M(new THREE.BoxGeometry(grand ? 1.4 : 1, 2, 0.6), wd, (o) => { o.position.y = 1; })); for (const s of [-1, 1]) g.add(M(new THREE.BoxGeometry(grand ? 0.62 : 0.44, 1.7, 0.02), std(grand ? '#5a2a1a' : '#8a6440', 0, 0.55), (o) => { o.position.set(s * (grand ? 0.34 : 0.24), 1.05, 0.31); })); for (const s of [-1, 1]) g.add(M(new THREE.SphereGeometry(0.025, 8, 6), std('#c9a24a', 1, 0.3), (o) => { o.position.set(s * 0.05, 1.05, 0.33); })); if (grand) g.add(M(new THREE.BoxGeometry(1.5, 0.12, 0.7), std('#c9a24a', 1, 0.35), (o) => { o.position.y = 2.06; })); g.rotation.y = 0.5; return g; },
  bookshelf() { const g = new THREE.Group(), wd = std('#6b4a2e', 0, 0.7); g.add(M(new THREE.BoxGeometry(1, 1.8, 0.35), wd, (o) => { o.position.y = 0.9; })); const rnd = rng(9); const cols = ['#7a1a1a', '#1a3a6a', '#2a5a2a', '#6a4a1a', '#4a1a5a']; for (let sh = 0; sh < 4; sh++) for (let i = 0; i < 9; i++) g.add(M(new THREE.BoxGeometry(0.08, 0.28 + rnd() * 0.08, 0.26), std(cols[(i + sh) % 5], 0, 0.8), (o) => { o.position.set(-0.4 + i * 0.1, 0.25 + sh * 0.42, 0.06); })); g.rotation.y = 0.5; return g; },
  plant() { const g = new THREE.Group(); g.add(M(lathe([[0, 0], [0.12, 0], [0.15, 0.22], [0.16, 0.24], [0, 0.24]]), std('#b8643a', 0, 0.8))); for (let i = 0; i < 9; i++) g.add(point(M(new THREE.SphereGeometry(0.06, 10, 6), std('#3a8a3a', 0, 0.7), (o) => { const a = (i / 9) * TAU; o.position.set(Math.cos(a) * 0.08, 0.38 + (i % 3) * 0.06, Math.sin(a) * 0.08); o.scale.set(0.5, 1.6, 0.2); }), Math.cos(i) * 0.5, 1, Math.sin(i) * 0.5)); return g; },
  chandelier() { const g = new THREE.Group(), gold = std('#d9b45a', 1, 0.25); g.add(M(new THREE.TorusGeometry(0.4, 0.02, 8, 32), gold, (o) => { o.rotation.x = Math.PI / 2; })); g.add(M(new THREE.CylinderGeometry(0.015, 0.015, 0.6, 6), gold, (o) => { o.position.y = 0.3; })); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; g.add(M(new THREE.CylinderGeometry(0.015, 0.015, 0.08, 8), std('#f0e8d0', 0, 0.6), (o) => { o.position.set(Math.cos(a) * 0.4, 0.05, Math.sin(a) * 0.4); })); g.add(M(new THREE.ConeGeometry(0.012, 0.035, 6), glow('#ffb347', 2.5), (o) => { o.position.set(Math.cos(a) * 0.4, 0.11, Math.sin(a) * 0.4); })); } g.rotation.x = 0.35; return g; },
  tapestry() { const g = new THREE.Group(); g.add(M(new THREE.BoxGeometry(1, 1.4, 0.02), std('#6a1a2a', 0, 0.95))); g.add(M(new THREE.BoxGeometry(0.8, 1.2, 0.022), std('#c8a040', 0, 0.9))); g.add(M(new THREE.BoxGeometry(0.7, 1.1, 0.024), std('#2a3a6a', 0, 0.95))); for (let i = 0; i < 4; i++) g.add(M(new THREE.OctahedronGeometry(0.1, 0), std('#e8c860', 0.5, 0.4), (o) => { o.position.set(0, -0.36 + i * 0.24, 0.02); o.scale.z = 0.1; })); g.add(M(new THREE.CylinderGeometry(0.025, 0.025, 1.15, 8), std('#c9a24a', 1, 0.3), (o) => { o.rotation.z = Math.PI / 2; o.position.y = 0.72; })); g.rotation.y = 0.35; return g; },
  mirror() { const g = new THREE.Group(); g.add(M(new THREE.TorusGeometry(0.34, 0.06, 10, 32), std('#d9b45a', 1, 0.25), (o) => { o.scale.y = 1.4; })); g.add(M(new THREE.CircleGeometry(0.32, 32), std('#dfe8f0', 1, 0.02), (o) => { o.scale.y = 1.4; })); g.rotation.y = 0.4; return g; },
  plaque(rank) { // a hunting trophy as a carved plaque: a shield of dark wood with a bronze emblem
    const g = new THREE.Group(), medal = std(['#b87a3a', '#c8ccd2', '#e0b85a'][rank] || '#b87a3a', 1, 0.3);
    g.add(M(lathe([[0, -0.2], [0.18, -0.12], [0.2, 0.18], [0, 0.22]], 6), std('#4a2a1a', 0, 0.6), (o) => { o.rotation.x = Math.PI / 2; o.scale.y = 0.12; }));
    g.add(M(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 24), medal, (o) => { o.rotation.x = Math.PI / 2; o.position.z = 0.03; }));
    for (let i = 0; i < 8; i++) g.add(M(new THREE.ConeGeometry(0.014, 0.05, 4), medal, (o) => { const a = (i / 8) * TAU; o.position.set(Math.cos(a) * 0.11, Math.sin(a) * 0.11, 0.03); o.rotation.z = a - Math.PI / 2; }));
    g.rotation.y = 0.4;
    return g;
  },
};
// tools and other things made by hand
const made = {
  tent: () => { const g = new THREE.Group(); g.add(M(new THREE.ConeGeometry(1, 1.4, 4, 1, true), std('#c8b088', 0, 0.95, { side: THREE.DoubleSide }), (o) => { o.position.y = 0.7; o.rotation.y = Math.PI / 4; })); g.add(M(new THREE.CylinderGeometry(0.02, 0.02, 1.6, 6), std('#5a3a1a', 0, 0.8), (o) => { o.position.y = 0.8; })); return g; },
  arrow: (n = 1) => { const g = new THREE.Group(); for (let i = 0; i < n; i++) { const a = new THREE.Group(); a.add(M(new THREE.CylinderGeometry(0.004, 0.004, 0.7, 6), std('#a8845a', 0, 0.7))); a.add(M(new THREE.ConeGeometry(0.012, 0.05, 4), std('#9ea4ac', 1, 0.35), (o) => { o.position.y = 0.37; })); for (let k = 0; k < 3; k++) a.add(M(new THREE.BoxGeometry(0.002, 0.08, 0.02), std('#e8e0d0', 0, 0.9), (o) => { const t = (k / 3) * TAU; o.position.set(Math.cos(t) * 0.012, -0.3, Math.sin(t) * 0.012); o.rotation.y = -t; })); a.position.set((i - (n - 1) / 2) * 0.03, 0, (i % 2) * 0.02); a.rotation.z = (i - (n - 1) / 2) * 0.06; g.add(a); } if (n > 1) g.add(M(new THREE.TorusGeometry(0.05, 0.008, 6, 16), std('#6a4a2a', 0, 0.9), (o) => { o.rotation.x = Math.PI / 2; o.scale.x = 1.4; })); g.rotation.z = -0.7; return g; },
  knife: (big) => { const g = new THREE.Group(); g.add(M(new THREE.BoxGeometry(big ? 0.06 : 0.03, big ? 0.2 : 0.16, 0.004), std('#d6dbe2', 1, 0.25), (o) => { o.position.y = 0.1; })); g.add(M(new THREE.CylinderGeometry(0.014, 0.016, 0.11, 10), std('#4a2a1a', 0, 0.7), (o) => { o.position.y = -0.055; })); g.rotation.z = -0.7; return g; },
  shovel: () => { const g = new THREE.Group(); g.add(M(new THREE.CylinderGeometry(0.018, 0.018, 1.1, 8), std('#8a6440', 0, 0.75))); g.add(M(new THREE.SphereGeometry(0.15, 16, 8, 0, Math.PI, 0, Math.PI / 2), std('#8a9098', 1, 0.4, { side: THREE.DoubleSide }), (o) => { o.position.y = -0.6; o.rotation.x = Math.PI / 2; o.scale.set(0.9, 1.4, 0.35); })); g.add(M(new THREE.BoxGeometry(0.16, 0.025, 0.03), std('#5a3a1a', 0, 0.8), (o) => { o.position.y = 0.55; })); g.rotation.z = -0.7; return g; },
  hoe: () => { const g = new THREE.Group(); g.add(M(new THREE.CylinderGeometry(0.018, 0.018, 1.2, 8), std('#8a6440', 0, 0.75))); g.add(M(new THREE.BoxGeometry(0.2, 0.1, 0.01), std('#8a9098', 1, 0.4), (o) => { o.position.set(0.06, 0.6, 0.04); o.rotation.x = 1.2; })); g.rotation.z = -0.7; return g; },
  can: (full) => { const g = new THREE.Group(), tin = std('#9aa4ac', 0.9, 0.35); g.add(M(new THREE.CylinderGeometry(0.1, 0.11, 0.18, 20), tin)); g.add(point(M(new THREE.CylinderGeometry(0.012, 0.02, 0.22, 10), tin, (o) => { o.position.set(0.15, 0.04, 0); }), 1, 0.8, 0)); g.add(M(new THREE.TorusGeometry(0.08, 0.01, 6, 20, Math.PI), tin, (o) => { o.position.y = 0.09; })); if (full) g.add(M(new THREE.CylinderGeometry(0.096, 0.096, 0.01, 20), std('#3a8ad8', 0, 0.1, { emissive: '#1a4a8a', emissiveIntensity: 0.4 }), (o) => { o.position.y = 0.08; })); return g; },
  trap: () => { const g = new THREE.Group(), iron = std('#5a5e66', 0.8, 0.45); g.add(M(new THREE.TorusGeometry(0.12, 0.008, 6, 24), iron, (o) => { o.rotation.x = Math.PI / 2; })); for (let i = 0; i < 12; i++) g.add(M(new THREE.ConeGeometry(0.008, 0.03, 4), iron, (o) => { const a = (i / 12) * TAU; o.position.set(Math.cos(a) * 0.12, 0.015, Math.sin(a) * 0.12); })); g.add(M(new THREE.BoxGeometry(0.06, 0.01, 0.06), std('#c9a24a', 1, 0.3))); g.rotation.x = 0.5; return g; },
  kit: () => { const g = new THREE.Group(); g.add(M(new THREE.BoxGeometry(0.32, 0.16, 0.2), std('#6a3a1a', 0, 0.7))); g.add(M(new THREE.BoxGeometry(0.34, 0.03, 0.22), std('#c9a24a', 1, 0.3), (o) => { o.position.y = 0.085; })); g.add(M(new THREE.TorusGeometry(0.05, 0.01, 6, 16, Math.PI), std('#3a2a1a', 0, 0.8), (o) => { o.position.y = 0.1; })); g.rotation.set(0.35, -0.5, 0); return g; },
  book: () => { const g = new THREE.Group(); g.add(M(new THREE.BoxGeometry(0.16, 0.22, 0.05), std('#6a1a1a', 0, 0.7))); g.add(M(new THREE.BoxGeometry(0.15, 0.21, 0.042), std('#f0e8d0', 0, 0.9), (o) => { o.position.x = 0.006; })); for (const y of [-0.08, 0.08]) g.add(M(new THREE.BoxGeometry(0.162, 0.02, 0.052), std('#d9b45a', 1, 0.3), (o) => { o.position.y = y; })); g.add(M(new THREE.CircleGeometry(0.035, 24), glow('#ffd27a', 1.2), (o) => { o.position.set(-0.012, 0, 0.0262); })); g.rotation.y = -0.5; return g; },
  feather: (fire) => { const g = new THREE.Group(); g.add(M(new THREE.CylinderGeometry(0.002, 0.003, 0.3, 5), std('#e8e0d0', 0, 0.6))); g.add(M(new THREE.SphereGeometry(0.06, 16, 10), fire ? std('#ff6a1a', 0, 0.5, { emissive: '#ff4a0a', emissiveIntensity: 1.2 }) : std('#dcd4c4', 0, 0.9), (o) => { o.scale.set(0.35, 2.2, 0.06); o.position.y = 0.04; })); g.rotation.z = -0.6; return g; },
  cloth: () => { const g = new THREE.Group(); g.add(M(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 20), std('#e8e0c8', 0, 0.95), (o) => { o.rotation.z = Math.PI / 2; })); g.add(M(new THREE.BoxGeometry(0.2, 0.002, 0.1), std('#e8e0c8', 0, 0.95), (o) => { o.position.set(0.1, -0.05, 0.05); })); for (const x of [-0.12, 0.12]) g.add(M(new THREE.TorusGeometry(0.052, 0.005, 6, 16), std('#6a4a2a', 0, 0.9), (o) => { o.rotation.y = Math.PI / 2; o.position.x = x; })); return g; },
  bridle: () => { const g = new THREE.Group(), lea = std('#5a3a1a', 0, 0.7), gold = std('#d9b45a', 1, 0.3); g.add(M(new THREE.TorusGeometry(0.12, 0.01, 6, 28), lea, (o) => { o.scale.y = 1.3; })); for (const a of [0, Math.PI]) g.add(M(new THREE.TorusGeometry(0.03, 0.007, 6, 16), gold, (o) => { o.position.set(Math.cos(a) * 0.12, -0.05, 0); })); return g; },
  box: () => { const g = new THREE.Group(); g.add(M(new THREE.BoxGeometry(0.2, 0.16, 0.2), std('#3a6ac8', 0, 0.6))); g.add(M(new THREE.BoxGeometry(0.21, 0.04, 0.21), std('#3a6ac8', 0, 0.5), (o) => { o.position.y = 0.09; })); g.add(M(new THREE.BoxGeometry(0.04, 0.202, 0.215), std('#f0c040', 0.4, 0.4), (o) => { o.position.y = 0.01; })); g.add(M(new THREE.BoxGeometry(0.215, 0.202, 0.04), std('#f0c040', 0.4, 0.4), (o) => { o.position.y = 0.01; })); for (const s of [-1, 1]) g.add(M(new THREE.TorusGeometry(0.04, 0.012, 6, 16), std('#f0c040', 0.4, 0.4), (o) => { o.position.set(s * 0.035, 0.13, 0); o.rotation.y = s * 0.6; o.scale.y = 0.6; })); g.rotation.set(0.35, -0.5, 0); return g; },
  pouch: (big) => { const g = sack(big ? '#6a4a2a' : '#8a5a2a', '#3a2a1a'); if (big) { g.add(M(new THREE.BoxGeometry(0.15, 0.06, 0.02), std('#4a3018', 0, 0.8), (o) => { o.position.set(0, -0.02, 0.08); })); for (const s of [-1, 1]) g.add(M(new THREE.TorusGeometry(0.06, 0.008, 6, 16, Math.PI), std('#4a3018', 0, 0.8), (o) => { o.position.set(s * 0.05, 0.02, -0.07); o.rotation.y = Math.PI / 2; })); } return g; },
  // a goblin's stamped frame tag: a brass plate on a short chain, punched with a number
  tag: () => { const g = new THREE.Group(), brass = std('#b8923a', 1, 0.35); const sh = new THREE.Shape(); sh.moveTo(-0.04, -0.02); sh.lineTo(0.03, -0.02); sh.lineTo(0.045, 0); sh.lineTo(0.03, 0.02); sh.lineTo(-0.04, 0.02); sh.closePath(); const hole = new THREE.Path(); hole.absarc(0.03, 0, 0.006, 0, TAU, true); sh.holes.push(hole); g.add(M(new THREE.ExtrudeGeometry(sh, { depth: 0.002, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.001, bevelSegments: 1 }), brass)); for (let i = 0; i < 4; i++) g.add(M(new THREE.BoxGeometry(0.006, 0.014, 0.001), std('#4a3a18', 0.5, 0.6), (o) => { o.position.set(-0.03 + i * 0.012, 0, 0.0036); })); for (let i = 0; i < 4; i++) g.add(M(new THREE.TorusGeometry(0.006, 0.0015, 4, 10), std('#8a8e96', 1, 0.4), (o) => { o.position.set(0.045 + i * 0.009, 0, 0.001); o.rotation.y = i % 2 ? Math.PI / 2 : 0; })); g.rotation.set(-0.3, 0.4, 0); return g; },
  // a steel strut from a monster's frame: an I-beam with bolt holes and a sheared end
  strut: () => { const g = new THREE.Group(), st = std('#8a9098', 0.9, 0.35); g.add(M(new THREE.BoxGeometry(0.2, 0.006, 0.04), st, (o) => { o.position.y = 0.02; })); g.add(M(new THREE.BoxGeometry(0.2, 0.006, 0.04), st, (o) => { o.position.y = -0.02; })); g.add(M(new THREE.BoxGeometry(0.2, 0.04, 0.006), st)); for (let i = 0; i < 4; i++) g.add(M(new THREE.CylinderGeometry(0.006, 0.006, 0.008, 10), std('#2a2c30', 0.6, 0.6), (o) => { o.rotation.x = Math.PI / 2; o.position.set(-0.075 + i * 0.05, 0, 0); })); g.rotation.set(0.5, 0.4, 0.5); return g; },
  // a coil of fine wire wool
  wirewool: () => { const g = new THREE.Group(), w = std('#b8bcc4', 1, 0.45), rnd = rng(17); for (let i = 0; i < 14; i++) g.add(M(new THREE.TorusGeometry(0.05 + rnd() * 0.02, 0.002, 4, 32), w, (o) => { o.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3); o.scale.y = 0.7; })); return g; },
  // a button cell: a flat round cell with its rim and mark
  button: () => { const g = new THREE.Group(); g.add(M(new THREE.CylinderGeometry(0.04, 0.04, 0.014, 32), std('#c8ccd4', 1, 0.25))); g.add(M(new THREE.CylinderGeometry(0.034, 0.034, 0.016, 32), std('#e8b040', 1, 0.3, { emissive: '#ff9a2a', emissiveIntensity: 0.2 }))); g.add(M(new THREE.BoxGeometry(0.02, 0.002, 0.005), std('#3a2a10', 0, 0.8), (o) => { o.position.y = 0.009; })); g.add(M(new THREE.BoxGeometry(0.005, 0.002, 0.02), std('#3a2a10', 0, 0.8), (o) => { o.position.y = 0.009; })); g.rotation.x = 0.8; return g; },
  // a spark pod: a small metal capsule with a window of charge (charged: bright)
  pod: (charged) => { const g = new THREE.Group(); g.add(M(lathe([[0, -0.035], [0.02, -0.032], [0.026, -0.01], [0.022, 0.022], [0, 0.036]]), std('#a8aeb8', 0.9, 0.3))); g.add(M(new THREE.TorusGeometry(0.025, 0.004, 6, 20), charged ? glow('#7ae0ff', 2) : std('#4a5058', 0.4, 0.6), (o) => { o.rotation.x = Math.PI / 2; o.position.y = -0.004; })); return g; },
  // a cube of bright charge
  spark: () => { const g = new THREE.Group(); g.add(M(new THREE.BoxGeometry(0.04, 0.04, 0.04), std('#fff4c0', 0, 0.2, { emissive: '#ffd040', emissiveIntensity: 0.9, transparent: true, opacity: 0.85 }))); g.add(M(new THREE.BoxGeometry(0.02, 0.02, 0.02), glow('#ffffff', 2))); g.rotation.set(0.5, 0.6, 0); return g; },
  scrap: () => { const g = new THREE.Group(), rnd = rng(3); for (let i = 0; i < 4; i++) g.add(M(new THREE.BoxGeometry(0.06 + rnd() * 0.05, 0.004, 0.04 + rnd() * 0.04), std(['#7a7e86', '#8a5a3a', '#5a5e66', '#9aa0a8'][i], 0.8, 0.5), (o) => { o.position.set((rnd() - 0.5) * 0.04, i * 0.008, (rnd() - 0.5) * 0.04); o.rotation.set(rnd() * 0.4, rnd() * 3, rnd() * 0.4); })); const gear = new THREE.Group(); gear.add(M(new THREE.CylinderGeometry(0.03, 0.03, 0.01, 16), std('#a8aeb6', 0.9, 0.35))); for (let i = 0; i < 10; i++) gear.add(M(new THREE.BoxGeometry(0.012, 0.01, 0.012), std('#a8aeb6', 0.9, 0.35), (o) => { const a = (i / 10) * TAU; o.position.set(Math.cos(a) * 0.034, 0, Math.sin(a) * 0.034); o.rotation.y = -a; })); gear.position.set(0.02, 0.04, 0); gear.rotation.x = 0.9; g.add(gear); return g; },
  hide: (color) => { const g = new THREE.Group(); g.add(M(new THREE.BoxGeometry(0.22, 0.012, 0.16), std(color, 0, 0.9), (o) => { o.position.y = 0; })); g.add(M(new THREE.BoxGeometry(0.22, 0.012, 0.16), std(color, 0, 0.9), (o) => { o.position.y = 0.014; o.rotation.y = 0.15; })); g.add(M(new THREE.BoxGeometry(0.02, 0.03, 0.17), std('#3a2a1a', 0, 0.9), (o) => { o.position.y = 0.01; })); g.rotation.x = 0.5; return g; },
  slime: () => { const g = new THREE.Group(); g.add(M(lump(0.06, 21, { squash: 0.55, rough: 0.12 }), std('#5ad88a', 0, 0.05, { transparent: true, opacity: 0.75, emissive: '#2a8a4a', emissiveIntensity: 0.3 }))); g.add(M(new THREE.SphereGeometry(0.012, 8, 6), glow('#c8ffd8', 0.8), (o) => { o.position.set(0.01, 0.005, 0.01); })); return g; },
  log: (split) => { const g = new THREE.Group(); const bark = std('#5a3e26', 0, 0.95), ring = std('#d8b888', 0, 0.8); const n = split ? 3 : 1; for (let i = 0; i < n; i++) { const r = split ? 0.035 : 0.07; const p = new THREE.Group(); p.add(M(new THREE.CylinderGeometry(r, r * 1.05, 0.3, split ? 3 : 16), bark)); for (const y of [-0.151, 0.151]) p.add(M(new THREE.CircleGeometry(r * 0.94, split ? 3 : 16), ring, (o) => { o.rotation.x = y > 0 ? -Math.PI / 2 : Math.PI / 2; o.position.y = y; })); p.rotation.z = Math.PI / 2; p.position.set(0, i * 0.05, (i - 1) * 0.05 * (split ? 1 : 0)); g.add(p); } g.rotation.set(0.25, 1.05, 0); return g; },
  heap: (color) => { const g = new THREE.Group(); g.add(M(new THREE.ConeGeometry(0.1, 0.07, 24), std(color, 0, 1), (o) => { o.position.y = 0.035; })); return g; },
  vial: (c, opaque) => { const g = bottle({ liquid: c, shape: 'slim', glowS: opaque ? 0.05 : 0.9 }); return g; },
  dust: () => { const g = sack('#6a3aa0', '#d9b45a'); const rnd = rng(77); for (let i = 0; i < 12; i++) g.add(M(new THREE.OctahedronGeometry(0.006, 0), glow('#ffe8ff', 2), (o) => { o.position.set((rnd() - 0.5) * 0.16, 0.1 + rnd() * 0.08, (rnd() - 0.5) * 0.16); })); return g; },
  ember: () => { const g = new THREE.Group(); g.add(M(lump(0.06, 41), std('#2a1a14', 0, 0.8, { emissive: '#ff4a0a', emissiveIntensity: 0.35 }))); for (let i = 0; i < 6; i++) g.add(M(new THREE.BoxGeometry(0.004, 0.09, 0.004), glow('#ff7a1a', 2.4), (o) => { o.rotation.set(i, i * 1.7, i * 0.6); })); return g; },
  galaxy: () => { const g = new THREE.Group(); g.add(M(new THREE.SphereGeometry(0.06, 24, 16), std('#1a1040', 0.2, 0.1, { emissive: '#4a2a9a', emissiveIntensity: 0.6, transparent: true, opacity: 0.9 }))); const rnd = rng(5); for (let i = 0; i < 30; i++) { const a = rnd() * TAU, r = rnd() * 0.05; g.add(M(new THREE.SphereGeometry(0.002 + rnd() * 0.002, 4, 3), glow(i % 3 ? '#ffffff' : '#ffb0f0', 2.5), (o) => { o.position.set(Math.cos(a) * r, (rnd() - 0.5) * 0.012, Math.sin(a) * r); })); } return g; },
  seeds: (color) => { const g = new THREE.Group(); g.add(M(lathe([[0, -0.05], [0.04, -0.045], [0.045, 0.02], [0.03, 0.04], [0.035, 0.06], [0, 0.062]], 16), std('#c8a878', 0, 0.95), (o) => { o.scale.z = 0.5; })); g.add(M(new THREE.BoxGeometry(0.05, 0.03, 0.002), std(color, 0, 0.6), (o) => { o.position.set(0, -0.005, 0.024); })); g.add(M(new THREE.TorusGeometry(0.03, 0.004, 6, 14), std('#3a8a3a', 0, 0.9), (o) => { o.rotation.x = Math.PI / 2; o.position.y = 0.04; o.scale.z = 0.5; })); return g; },
  // the island fuel plants: a glowing flower, a golden root, a bundle of dried thorns
  starbloom: () => { const g = new THREE.Group(), stem = std('#3a6a3a', 0, 0.8); g.add(M(new THREE.CylinderGeometry(0.003, 0.004, 0.14, 6), stem, (o) => { o.position.y = -0.03; o.rotation.z = 0.12; })); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; g.add(M(new THREE.SphereGeometry(0.022, 12, 8), glow('#c86aff', 0.9), (o) => { o.scale.set(1, 0.25, 0.5); o.position.set(Math.cos(a) * 0.022 + 0.008, 0.045, Math.sin(a) * 0.022); o.rotation.y = -a; })); } g.add(M(new THREE.SphereGeometry(0.009, 10, 8), glow('#fff0a0', 2.2), (o) => { o.position.set(0.008, 0.05, 0); })); for (const s of [-1, 1]) g.add(M(new THREE.SphereGeometry(0.02, 10, 6), std('#4a8a4a', 0, 0.7), (o) => { o.scale.set(1.4, 0.12, 0.5); o.position.set(s * 0.018, -0.03, 0); o.rotation.z = s * 0.4; })); return g; },
  goldroot: () => { const g = new THREE.Group(), skin = std('#c8922a', 0.15, 0.55, { emissive: '#7a4a0a', emissiveIntensity: 0.25 }); g.add(M(lathe([[0, -0.11], [0.006, -0.1], [0.02, -0.05], [0.03, 0.0], [0.032, 0.03], [0.02, 0.045], [0, 0.05]]), skin, (o) => { o.rotation.z = 0.25; })); for (let i = 0; i < 4; i++) g.add(M(new THREE.TorusGeometry(0.026 - i * 0.004, 0.0015, 4, 18), std('#8a5a1a', 0, 0.8), (o) => { o.rotation.x = Math.PI / 2; o.rotation.y = 0.25; o.position.set(-0.004 - i * 0.006, 0.015 - i * 0.02, 0); })); for (let i = 0; i < 5; i++) g.add(point(M(new THREE.ConeGeometry(0.005, 0.07, 4), std('#5a9a3a', 0, 0.8), (o) => { o.position.set(-0.012 + i * 0.002, 0.08, 0); }), Math.cos(i * 1.3) * 0.35 - 0.2, 1, Math.sin(i * 1.3) * 0.35)); return g; },
  sunthorn: () => { const g = sheaf('#b8864a', null, 14, 0.24), rnd = rng(31); for (let i = 0; i < 26; i++) { const y = (rnd() - 0.5) * 0.22, a = rnd() * TAU; g.add(point(M(new THREE.ConeGeometry(0.003, 0.022, 4), std('#f0d8a0', 0, 0.6), (o) => { o.position.set(Math.cos(a) * 0.02, y, Math.sin(a) * 0.02); }), Math.cos(a), 0.4, Math.sin(a))); } return g; },
  saltwood: () => { const g = made.log(false); g.traverse((o) => { if (o.isMesh) o.material = o.geometry.type === 'CircleGeometry' ? std('#efe6d4', 0, 0.7) : std('#b8b0a0', 0, 0.9); }); return g; },
  canteen: () => { const g = new THREE.Group(); g.rotation.y = 0.9; g.add(M(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 24), std('#8a9098', 0.8, 0.35), (o) => { o.rotation.x = Math.PI / 2; })); g.add(M(new THREE.TorusGeometry(0.08, 0.006, 6, 24), std('#5a3a1a', 0, 0.8))); g.add(M(new THREE.CylinderGeometry(0.012, 0.014, 0.03, 10), std('#3a3a3a', 0.5, 0.5), (o) => { o.position.y = 0.09; })); return g; },
};

// ---------- which item gets which ----------
// The energy cells (the meals a Construct eats): each its own band and glow
const CELLS = {
  bread: { glowC: '#ffd27a', band: '#b87a3a' }, starbloom_cell: { glowC: '#c86aff', band: '#6a2a9a', fat: 1.1 }, goldroot_cell: { glowC: '#ffc83a', band: '#8a5a1a', fat: 1.3, tall: 0.85 }, sunthorn_cell: { glowC: '#ffe07a', band: '#a86a2a', fat: 0.95, tall: 1.15 }, honey_cake: { glowC: '#ffc040', band: '#e0a020', fat: 1.2, tall: 0.7 }, stew: { glowC: '#ff8a3a', band: '#7a3a1a', fat: 1.25 },
  lentil_soup: { glowC: '#ffb040', band: '#c88a2a', fat: 1.2, tall: 0.8 }, falafel_wrap: { glowC: '#c8e060', band: '#5a8a2a', tall: 1.2, fat: 0.85 }, lamb_kebab: { glowC: '#ff6a2a', band: '#8a2a1a', tall: 1.35, fat: 0.7, ribs: 4 },
  chicken_rice: { glowC: '#ffe8a0', band: '#d8c070', fat: 1.3, tall: 0.75 },
};
const CAN = {
  herbal_tea: { label: '#3a7a3a', stripe: '#e8f0c0' }, roast_meat: { label: '#8a2a1a', stripe: '#f0c080', w: 1.2, h: 0.8 }, date_bowl: { label: '#6a3a1a', stripe: '#e0b060', w: 1.3, h: 0.6 },
  mint_tea: { label: '#2a9a7a', stripe: '#e0fff0' }, fruit_juice: { label: '#e07a1a', stripe: '#fff0a0', h: 1.2 }, ayran: { label: '#e8eef8', stripe: '#3a6ab8', h: 1.15 },
};
const BOTTLES = {
  strength_potion: { liquid: '#ff5a2a', shape: 'flask' }, stone_potion: { liquid: '#8a8a7a', shape: 'square', glowS: 0.3 }, swift_potion: { liquid: '#3af0d0', shape: 'slim' },
  calm_draught: { liquid: '#7ad87a', shape: 'round' }, elixir_might: { liquid: '#ffb020', shape: 'amphora', gold: true }, elixir_life: { liquid: '#ff4a7a', shape: 'round', gold: true, glowS: 1.3 },
  milk: { liquid: '#cfeeff', shape: 'tall', glowS: 0.25, cork: '#8a9098' }, poison_potion: { liquid: '#5aff3a', shape: 'flask', cork: '#2a2a2a' }, fire_oil: { liquid: '#ff7a1a', shape: 'square' }, frost_oil: { liquid: '#8ae0ff', shape: 'square' },
};
const GEMS = {
  crystal_shard: { color: '#7ad0ff', cut: 'crystal', glowS: 0.5 }, emerald: { color: '#2ac86a', cut: 'emerald' }, sapphire: { color: '#2a6aff', cut: 'brilliant' }, ruby: { color: '#e01a3a', cut: 'brilliant' },
  diamond: { color: '#f0faff', cut: 'brilliant', glowS: 0.2 }, moonstone: { color: '#d8e0ff', cut: 'cabochon', glowS: 0.5 }, orichalcum: { color: '#ff8a3a', cut: 'crystal', glowS: 0.4 },
  dragonite: { color: '#a03aff', cut: 'crystal', glowS: 0.7 }, pearl: { color: '#f4f0ea', cut: 'pearl', glowS: 0.1 }, spirit_pearl: { color: '#bff8ff', cut: 'pearl', glowS: 0.9 },
  frost_core: { color: '#9ae8ff', cut: 'crystal', glowS: 0.9 }, rime_core: { color: '#d8f8ff', cut: 'crystal', glowS: 1.2, size: 1.3 },
  dragon_heart: { color: '#ff2a2a', cut: 'brilliant', glowS: 1.4, size: 1.4 },
  // the island stones, as they are broken off their outcrops
  emberglass: { color: '#3a0e0a', cut: 'crystal', glowS: 0.9 }, rime_crystal: { color: '#bfefff', cut: 'crystal', glowS: 0.6 },
  fire_opal: { color: '#ff7a2a', cut: 'cabochon', glowS: 0.7 }, bog_amber: { color: '#e8960a', cut: 'cabochon', glowS: 0.45, size: 1.2 },
};
const ORES = { copper_ore: ['#6a6058', '#d07a3a'], iron_ore: ['#4a4a50', '#8a8e96'], silver_ore: ['#5a5a60', '#e8eef4'], gold_ore: ['#6a6050', '#f0c040'] };
const FANGS = {
  serpent_fang: { len: 0.1, curve: 0.025 }, shark_tooth: { len: 0.06, r: 0.02, curve: 0.01 }, wyvern_fang: { len: 0.14, curve: 0.035 }, animal_fang: { len: 0.08, curve: 0.02 },
  tyrant_tusk: { len: 0.26, r: 0.03, curve: 0.07, color: '#efe4c8' }, drake_horn: { len: 0.2, r: 0.026, curve: 0.06, color: '#3a3030', root: '#2a2020' },
};
const SCALES = { lizard_scale: ['#4a8a3a', 0.8], sea_scale: ['#2a8ab8', 1], dragon_scale: ['#8a1a1a', 1.3], star_scale: ['#e8d8ff', 1.1], serpent_mother_scale: ['#1a5a4a', 1.5] };
const FURN = {
  straw_bed: () => furniture.bed(false), wooden_bed: () => furniture.bed(false), canopy_bed: () => furniture.bed(true),
  crate_table: () => furniture.table('crate'), oak_table: () => furniture.table('oak'), marble_table: () => furniture.table('marble'),
  stool: () => furniture.chair('stool'), chair: () => furniture.chair('wood'), velvet_chair: () => furniture.chair('velvet'),
  rag_rug: () => furniture.rug('#8a6a4a'), wool_rug: () => furniture.rug('#8a2a2a'), candle_stub: () => furniture.candle(true), oil_lamp: () => furniture.lamp(),
  wardrobe: () => furniture.wardrobe(false), grand_wardrobe: () => furniture.wardrobe(true), bookshelf: () => furniture.bookshelf(), potted_plant: () => furniture.plant(),
  chandelier: () => furniture.chandelier(), tapestry: () => furniture.tapestry(), gilded_mirror: () => furniture.mirror(),
};
const SEED_COLOURS = { carrot: '#f07a1a', cabbage: '#9ac860', lettuce: '#7ac850', turnip: '#9a4aa0', potato: '#b8925a', onion: '#c88a4a', pumpkin: '#f08a1a', wheat: '#e0c060' };

export function goodsModel(it, id) {
  if (!it) return null;
  if (CELLS[id]) return cell(CELLS[id]);
  if (/^cooked_/.test(id)) { const r = rng(hash(id)); return cell({ glowC: ['#ff9a3a', '#ff7a2a', '#ffb040', '#ff6a4a', '#ffc860', '#ff8a5a', '#ffd070'][Math.floor(r() * 7)], band: '#6a3a1a', fat: 0.9 + r() * 0.3 }); }
  if (/^raw_/.test(id)) { const r = rng(hash(id)); return cell({ charge: 0.15, band: '#5a4a4a', case: '#4a4e56', fat: 0.9 + r() * 0.3 }); }
  if (CAN[id]) return canister(CAN[id]);
  if (BOTTLES[id]) return bottle(BOTTLES[id]);
  if (it.core != null) return it.core === 0 ? gem({ color: '#7ad0ff', cut: 'crystal', size: 0.6, glowS: 1 }) : core(it.core - 1);
  if (GEMS[id]) return gem(GEMS[id]);
  if (ORES[id]) return ore({ rock: ORES[id][0], vein: ORES[id][1], seed: hash(id) });
  if (FANGS[id]) return fang(FANGS[id]);
  if (SCALES[id]) return scale(...SCALES[id]);
  if (FURN[id]) return FURN[id]();
  if (/^trophy_/.test(id)) return furniture.plaque(/_full_/.test(id) ? 2 : /_paws_/.test(id) ? 1 : 0);
  if (/^egg_/.test(id)) return dragonEgg(id);
  if (/^seed_/.test(id)) return made.seeds(SEED_COLOURS[id.slice(5)] || '#8a6a3a');
  const V = { carrot: veg.carrot, cabbage: veg.cabbage, lettuce: veg.lettuce, turnip: veg.turnip, potato: veg.potato, onion: veg.onion, pumpkin: veg.pumpkin, apple: made.button, cactus_flesh: veg.cactus, egg: () => made.pod(false), boiled_egg: () => made.pod(true) };
  if (V[id]) return V[id]();
  switch (id) {
    case 'steel_ingot': return ingot('#c8ccd4');
    case 'log': return made.log(false);
    case 'firewood': return made.log(true);
    case 'clay': return (() => { const g = new THREE.Group(); g.add(M(lump(0.06, 9, { squash: 0.6, rough: 0.1 }), std('#a85a3a', 0, 0.95))); return g; })();
    case 'sand': return made.heap('#e0c890');
    case 'reed': return sheaf('#a8b070', '#7a5a3a', 22, 0.34);
    case 'hay': return sheaf('#e0c870', null, 34, 0.26);
    case 'grain': return sheaf('#e0c060', '#c8a040', 26, 0.3);
    case 'oats': return cell({ glowC: '#9ae05a', band: '#6a4a2a', case: '#6a5a48', fat: 1.1, tall: 0.9 });
    case 'feed_sack': return cell({ glowC: '#9ae05a', band: '#6a4a2a', case: '#6a5a48', fat: 1.6, tall: 1.1, ribs: 4 });
    case 'slime_gel': return made.slime();
    case 'monster_bone': return made.strut();
    case 'monster_hide': return made.hide('#5a4a3a');
    case 'animal_hide': return made.hide('#8a6a4a');
    case 'scrap_metal': return made.scrap();
    case 'goblin_ear': return made.tag();
    case 'kraken_ink': return made.vial('#141018', true);
    case 'fae_dust': return made.dust();
    case 'titan_ember': return made.ember();
    case 'cosmic_heart': return made.galaxy();
    case 'dawn_book': return made.book();
    case 'tent': return made.tent();
    case 'arrow': return made.arrow(1);
    case 'arrow_bundle': return made.arrow(5);
    case 'taxidermy_kit': return made.kit();
    case 'bait_trap': return made.trap();
    case 'hunting_knife': return made.knife(false);
    case 'butcher_knife': return made.knife(true);
    case 'shovel': return made.shovel();
    case 'hoe': return made.hoe();
    case 'watering_can': return made.can(false);
    case 'watering_can_full': return made.can(true);
    case 'wool': return made.wirewool();
    case 'sailcloth': return made.cloth();
    case 'feather': return made.feather(false);
    case 'phoenix_feather': return made.feather(true);
    case 'dragon_bridle': return made.bridle();
    case 'gift_box': return made.box();
    case 'bag_pouch': return made.pouch(false);
    case 'bag_pack': return made.pouch(true);
    case 'sugar_cube': return made.spark();
    case 'starbloom': return made.starbloom();
    case 'goldroot': return made.goldroot();
    case 'sunthorn': return made.sunthorn();
    case 'saltwood': return made.saltwood();
    case 'water_flask': return made.canteen();
    case 'air_pearl': return gem({ color: '#c8f0ff', cut: 'pearl', glowS: 0.6 });
  }
  return null;
}
