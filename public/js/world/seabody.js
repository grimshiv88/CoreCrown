// The bodies of the sea's creatures (data/sealife.mjs), built from simple shapes at their size. None
// is a real sea creature: Razorfins have bladed crystal fins and glowing gill lines, Glimmerfins two
// back fins and glowing stripes, the Isleback a shell grown over with coral crystals, the Lanternbell
// a bell lit from within. Each faces +z with its back at y = 0 (the game sets that against the
// water's surface), and swims: a fish beats its tail, an Isleback rows its flippers, a Lanternbell
// pulses, a Sea Serpent arches through the water in humps, and the Kraken lifts its arms around it.
import * as THREE from 'three';

const mats = new Map();
function mat(color, rough = 0.6, opacity = 1) {
  const k = `${color}|${rough}|${opacity}`;
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, transparent: opacity < 1, opacity, depthWrite: opacity === 1 }));
  return mats.get(k);
}
const geos = new Map();
const ball = (seg = 12) => { const k = `b${seg}`; if (!geos.has(k)) geos.set(k, new THREE.SphereGeometry(1, seg, Math.max(6, seg - 4))); return geos.get(k); };
const cone = () => { if (!geos.has('c')) geos.set('c', new THREE.ConeGeometry(1, 1, 8)); return geos.get('c'); };
function part(geo, m, parent, [x, y, z], [sx, sy, sz]) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.scale.set(sx, sy, sz);
  parent.add(o);
  return o;
}
const EYE = '#0c0c10';
// lit from within (glowing eyes, stripes, a Heart Gem): its own colour, no lights
function glow(color, k = 1) {
  const key = `glow|${color}|${k}`;
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9 * k, roughness: 0.4 }));
  return mats.get(key);
}
function crystal(color) {
  const key = `crystal|${color}`;
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.3, roughness: 0.12, metalness: 0.25 }));
  return mats.get(key);
}
const eyeOf = (d) => (d.glow ? glow(d.glow, 0.9) : mat(EYE, 0.3));

// A fish: a Razorfin or a Glimmerfin. The tail is the back third, beating from side to side.
function buildFish(d, root) {
  const L = d.len, r = L * 0.11, back = mat(d.back), belly = mat(d.belly);
  const body = new THREE.Group();
  body.position.y = -r; // (its back at the water line)
  root.add(body);
  part(ball(14), back, body, [0, 0, L * 0.08], [r, r, L * 0.36]);
  part(ball(12), belly, body, [0, -r * 0.22, L * 0.08], [r * 0.9, r * 0.85, L * 0.33]);
  // the snout: a Razorfin's is blunt and underslung, a Glimmerfin's a beak
  if (d.teeth) part(cone(), back, body, [0, -r * 0.1, L * 0.42], [r * 0.62, L * 0.14, r * 0.5]).rotation.x = Math.PI / 2;
  else part(ball(8), back, body, [0, -r * 0.25, L * 0.44], [r * 0.3, r * 0.26, L * 0.07]);
  for (const s of [-1, 1]) {
    part(ball(6), eyeOf(d), body, [s * r * 0.75, r * 0.1, L * 0.3], [r * 0.09, r * 0.09, r * 0.09]);
    // the side fins (a Razorfin's are crystal blades)
    const f = part(cone(), d.blades ? crystal(d.glow) : back, body, [s * r * 0.95, -r * 0.45, L * 0.14], [r * 0.3, L * (d.blades ? 0.2 : 0.16), r * 0.08]);
    f.rotation.set(0.5, 0, s * -2.0);
    // glowing lines along the flanks (gill lines on a Razorfin, long stripes on a Glimmerfin)
    if (d.stripes) for (const [y, z, len] of d.teeth ? [[0.05, 0.26, 0.02], [0.05, 0.23, 0.02], [0.05, 0.2, 0.02]] : [[0.25, 0.05, 0.3], [-0.15, 0.0, 0.24]]) {
      part(new THREE.BoxGeometry(1, 1, 1), glow(d.glow, 0.8), body, [s * r * 0.97, r * y, L * z], d.teeth ? [r * 0.03, r * 0.5, r * 0.04] : [r * 0.03, r * 0.06, L * len]);
    }
    // glowing spots down the sides, as in the deepest water
    if (d.spots) for (let i = 0; i < 5; i++) part(ball(6), glow(d.glow, 1.1), body, [s * r * 0.9, -r * 0.25, L * (0.25 - i * 0.09)], [r * 0.07, r * 0.07, r * 0.07]);
  }
  // the fin on its back: a Razorfin's stands tall and cuts the water, edged with crystal
  const fin = part(cone(), back, body, [0, r * (0.75 + d.fin), L * 0.02], [r * 0.12, r * d.fin * 2.2, r * 0.7]);
  fin.rotation.x = -0.45;
  if (d.blades) part(cone(), crystal(d.glow), body, [0, r * (0.85 + d.fin * 1.2), -L * 0.02], [r * 0.05, r * d.fin * 1.6, r * 0.35]).rotation.x = -0.6;
  // a second, smaller fin behind the first
  if (d.twinFin) part(cone(), back, body, [0, r * (0.7 + d.fin * 0.6), -L * 0.12], [r * 0.1, r * d.fin * 1.5, r * 0.5]).rotation.x = -0.5;
  // the Heart Gem under the throat
  if (d.glow) part(new THREE.OctahedronGeometry(1, 0), glow(d.glow, 1.3), body, [0, -r * 0.8, L * 0.24], [r * 0.14, r * 0.2, r * 0.1]);
  const tail = new THREE.Group();
  tail.position.set(0, 0, -L * 0.22);
  body.add(tail);
  part(ball(10), back, tail, [0, 0, -L * 0.1], [r * 0.55, r * 0.6, L * 0.16]);
  const fluke = new THREE.Group();
  fluke.position.z = -L * 0.24;
  tail.add(fluke);
  if (d.teeth) {
    // a Razorfin's tail stands up and down, the upper blade longer
    part(cone(), back, fluke, [0, r * 0.75, -L * 0.03], [r * 0.1, r * 1.9, r * 0.5]).rotation.x = -0.6;
    part(cone(), back, fluke, [0, -r * 0.5, -L * 0.02], [r * 0.1, r * 1.2, r * 0.45]).rotation.x = Math.PI + 0.6;
  } else {
    for (const s of [-1, 1]) part(cone(), back, fluke, [s * r * 0.6, 0, -L * 0.02], [r * 0.5, r * 1.5, r * 0.1]).rotation.set(0, 0, s * (Math.PI / 2 + 0.5));
  }
  return { body, tail, fluke, flat: !d.teeth, baseY: -r, leapH: L * 0.8, height: r * (1.2 + d.fin * 2) };
}

function buildTurtle(d, root) {
  const L = d.len, shell = mat(d.shell, 0.8), skin = mat(d.skin, 0.8);
  const body = new THREE.Group();
  body.position.y = -L * 0.12;
  root.add(body);
  part(ball(12), shell, body, [0, 0, 0], [L * 0.36, L * 0.17, L * 0.45]);
  part(ball(10), skin, body, [0, -L * 0.05, 0], [L * 0.33, L * 0.1, L * 0.42]);
  // an Isleback's shell is grown over with coral crystals, like a little island
  if (d.coral) for (const [x, z, h] of [[0.12, 0.15, 0.16], [-0.15, 0.05, 0.12], [0.05, -0.18, 0.14], [-0.08, -0.08, 0.1], [0.2, -0.05, 0.09]]) {
    const c = part(new THREE.OctahedronGeometry(1, 0), crystal(x > 0 ? d.coral : d.glow), body, [x * L, L * 0.15 + h * L * 0.4, z * L], [L * 0.035, h * L * 0.5, L * 0.035]);
    c.rotation.set(z * 2, 0, -x * 2.5);
  }
  const head = part(ball(10), skin, body, [0, 0, L * 0.5], [L * 0.1, L * 0.09, L * 0.13]);
  for (const s of [-1, 1]) part(ball(6), eyeOf(d), body, [s * L * 0.07, L * 0.03, L * 0.56], [L * 0.02, L * 0.02, L * 0.02]);
  const flippers = [];
  for (const [fx, fz, len] of [[1, 0.28, 0.4], [-1, 0.28, 0.4], [1, -0.32, 0.22], [-1, -0.32, 0.22]]) {
    const g = new THREE.Group();
    g.position.set(fx * L * 0.3, -L * 0.04, fz * L);
    body.add(g);
    part(ball(8), skin, g, [fx * L * len * 0.5, 0, 0], [L * len * 0.55, L * 0.025, L * 0.11]);
    flippers.push({ g, side: fx, front: fz > 0 });
  }
  return { body, head, flippers, height: L * 0.2 };
}

function buildJelly(d, root) {
  const L = d.len, bell = mat(d.bell, 0.3, 0.72), arm = mat(d.bell, 0.4, 0.5);
  const body = new THREE.Group();
  root.add(body);
  const dome = new THREE.Mesh(geos.get('dome') || geos.set('dome', new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2)).get('dome'), bell);
  dome.scale.set(L * 0.5, L * 0.38, L * 0.5);
  body.add(dome);
  // a Lanternbell's light, hanging inside its bell
  if (d.lantern) part(ball(8), glow(d.glow, 1.4), body, [0, L * 0.12, 0], [L * 0.14, L * 0.14, L * 0.14]);
  const arms = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const g = new THREE.Group();
    g.position.set(Math.cos(a) * L * 0.28, 0, Math.sin(a) * L * 0.28);
    body.add(g);
    part(cone(), arm, g, [0, -L * 0.6, 0], [L * 0.035, L * 1.2, L * 0.035]).rotation.x = Math.PI;
    arms.push(g);
  }
  return { body, dome, arms, L, height: L * 0.4 };
}

// A chain of segments along a line (a Sea Serpent's body, one of the Kraken's arms)
function chain(n, parent, m, seg = 8) {
  const out = [];
  for (let i = 0; i < n; i++) out.push(part(ball(seg), m, parent, [0, 0, 0], [1, 1, 1]));
  return out;
}

function buildSerpent(d, root) {
  const L = d.len, r = L * 0.035, back = mat(d.back, 0.5);
  const N = 16;
  const segs = chain(N, root, back, 10);
  const head = new THREE.Group();
  root.add(head);
  part(ball(12), back, head, [0, 0, r * 1.2], [r * 1.25, r * 1.05, r * 2.3]);
  part(ball(10), mat(d.belly, 0.6), head, [0, -r * 0.55, r * 1.5], [r * 1.0, r * 0.5, r * 1.9]); // the jaw
  for (const s of [-1, 1]) {
    part(ball(6), mat('#f0d040', 0.3), head, [s * r * 0.85, r * 0.45, r * 2.0], [r * 0.2, r * 0.2, r * 0.2]);
    part(cone(), mat(d.belly, 0.4), head, [s * r * 0.5, -r * 0.5, r * 3.1], [r * 0.12, r * 0.7, r * 0.12]).rotation.x = Math.PI; // fangs
    part(cone(), mat(d.crest, 0.6), head, [s * r * 1.3, r * 0.3, r * 0.2], [r * 0.15, r * 2.2, r * 0.9]).rotation.set(-0.9, 0, s * -1.1); // frills
  }
  const crest = part(cone(), mat(d.crest, 0.6), head, [0, r * 1.4, r * 0.6], [r * 0.12, r * 1.8, r * 1.2]);
  crest.rotation.x = -0.5;
  return { segs, head, N, L, r, serpent: true, height: L * 0.16 };
}

function buildKraken(d, root) {
  const L = d.len, back = mat(d.back, 0.45), belly = mat(d.belly, 0.5);
  const body = new THREE.Group();
  root.add(body);
  // the mantle leans back out of the water, the eyes just above it
  const mantle = part(ball(14), back, body, [0, L * 0.08, -L * 0.1], [L * 0.16, L * 0.2, L * 0.3]);
  mantle.rotation.x = -0.5;
  for (const s of [-1, 1]) {
    part(ball(8), mat('#f0e060', 0.3), body, [s * L * 0.11, L * 0.02, L * 0.08], [L * 0.035, L * 0.035, L * 0.035]);
    part(ball(6), mat(EYE, 0.3), body, [s * L * 0.125, L * 0.02, L * 0.1], [L * 0.016, L * 0.03, L * 0.016]);
  }
  const arms = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    arms.push({ a, segs: chain(7, root, i % 2 ? belly : back, 8), seed: i * 1.7 });
  }
  return { body, mantle, arms, L, kraken: true, height: L * 0.3 };
}

// One of the Merfolk: a slender upper body with arms, a fish below, swimming head first. The head is
// sea-folk, not human: a fin crest in place of hair, gill frills, and a smooth, blank face.
function buildMerfolk(d, root) {
  const L = d.len, r = L * 0.085, skin = mat(d.skin), scale = mat(d.back, 0.35), hair = mat(d.hair);
  const body = new THREE.Group();
  root.add(body);
  part(ball(12), skin, body, [0, 0, L * 0.2], [r * 1.05, r * 0.75, L * 0.14]);          // chest and shoulders
  part(ball(12), skin, body, [0, r * 0.25, L * 0.39], [r * 0.62, r * 0.66, r * 0.7]);   // the head, looking ahead
  // a fin crest from the brow down the back of the head
  for (let i = 0; i < 4; i++) part(cone(), hair, body, [0, r * (0.85 - i * 0.12), L * 0.39 - r * (0.1 + i * 0.4)], [r * 0.06, r * (0.7 - i * 0.1), r * 0.35]).rotation.x = -1.1;
  for (const s of [-1, 1]) {
    part(cone(), scale, body, [s * r * 0.5, r * 0.05, L * 0.39 - r * 0.1], [r * 0.05, r * 0.45, r * 0.25]).rotation.set(-1.4, 0, s * -0.9); // gill frills
    part(ball(8), skin, body, [s * r * 1.2, -r * 0.1, L * 0.1], [r * 0.24, r * 0.24, L * 0.13]); // arms swept back
    part(cone(), scale, body, [s * r * 0.55, r * 0.5, L * 0.36], [r * 0.12, r * 0.7, r * 0.3]).rotation.set(-0.9, 0, s * -0.5); // ear fins
  }
  part(ball(12), scale, body, [0, 0, L * 0.02], [r * 0.95, r * 0.72, L * 0.12]);        // the hips, scaled
  const tail = new THREE.Group();
  tail.position.set(0, 0, -L * 0.06);
  body.add(tail);
  part(ball(10), scale, tail, [0, 0, -L * 0.13], [r * 0.7, r * 0.55, L * 0.17]);
  const fluke = new THREE.Group();
  fluke.position.z = -L * 0.3;
  tail.add(fluke);
  part(ball(8), scale, fluke, [0, 0, -L * 0.05], [r * 0.4, r * 0.3, L * 0.08]);
  for (const s of [-1, 1]) part(cone(), scale, fluke, [s * r * 0.75, 0, -L * 0.13], [r * 0.6, r * 1.7, r * 0.1]).rotation.set(0, 0, s * (Math.PI / 2 + 0.5));
  return { body, tail, fluke, flat: true, baseY: 0, leapH: 0, height: r * 2 };
}

export function buildSea(d) {
  const root = new THREE.Group();
  const p = d.shape === 'merfolk' ? buildMerfolk(d, root) : d.shape === 'turtle' ? buildTurtle(d, root) : d.shape === 'jelly' ? buildJelly(d, root) : d.shape === 'serpent' ? buildSerpent(d, root) : d.shape === 'kraken' ? buildKraken(d, root) : buildFish(d, root);
  p.phase = Math.random() * 10;
  p.last = null;
  root.userData.sea = p;
  root.userData.height = p.height;
  return root;
}

// Swim at `speed` m/s. `strike` (1 → 0) is a bite or a blow just struck; `leap` (0 → 1) a Glimmerfin's
// jump out of the water.
export function animateSea(root, t, speed = 0, strike = 0, leap = -1) {
  const p = root.userData.sea;
  const dt = p.last === null ? 0 : Math.min(0.1, t - p.last);
  p.last = t;
  p.phase += dt * (1.5 + speed * 0.9);
  const ph = p.phase;
  if (p.serpent) {
    // humps travelling down its length: the crests break the surface, the troughs go under
    const sp = p.L / p.N;
    for (let i = 0; i < p.N; i++) {
      const s = p.segs[i], k = i / (p.N - 1);
      const w = Math.sin(ph * 0.9 - i * 0.75);
      const taper = p.r * (1.15 - k * 0.8);
      s.position.set(Math.sin(ph * 0.5 - i * 0.4) * p.r * 1.5, w * p.r * 2.6 - p.r * 1.2, -(i + 1) * sp * 0.92);
      s.scale.set(taper, taper, sp * 0.62);
    }
    // the head rears up to strike
    p.head.position.y = p.r * (1.2 + Math.sin(ph * 0.9) * 0.8) + strike * p.r * 3;
    p.head.rotation.x = -0.25 - strike * 0.6;
    return;
  }
  if (p.kraken) {
    p.body.position.y = Math.sin(ph * 0.5) * p.L * 0.015;
    for (const arm of p.arms) {
      // each arm rises out of the water, curls and sways; a strike throws them all forward
      const reach = p.L * 0.085, cx = Math.sin(arm.a), cz = Math.cos(arm.a);
      const front = Math.max(0, cz);
      let x = cx * p.L * 0.14, y = -p.L * 0.05, z = cz * p.L * 0.14;
      for (let i = 0; i < arm.segs.length; i++) {
        const k = i / (arm.segs.length - 1);
        const lift = Math.sin(k * Math.PI * 0.85 + Math.sin(ph * 0.7 + arm.seed) * 0.5) * (1 - strike * front * 0.6);
        const curl = Math.sin(ph * 0.8 + arm.seed + k * 2.2) * 0.35 * k;
        x += (cx * Math.cos(curl) - cz * Math.sin(curl)) * reach * (0.75 + strike * front * 0.5);
        z += (cz * Math.cos(curl) + cx * Math.sin(curl)) * reach * (0.75 + strike * front * 0.5);
        y += lift * reach * 0.9;
        const r = p.L * 0.03 * (1.1 - k * 0.75);
        arm.segs[i].position.set(x, y, z);
        arm.segs[i].scale.set(r, r, r * 1.6);
      }
    }
    return;
  }
  if (p.dome) {
    const pulse = Math.sin(ph * 1.6);
    p.dome.scale.set(p.L * (0.5 - pulse * 0.05), p.L * (0.38 + pulse * 0.06), p.L * (0.5 - pulse * 0.05));
    for (let i = 0; i < p.arms.length; i++) { p.arms[i].rotation.x = Math.sin(ph + i) * 0.18; p.arms[i].rotation.z = Math.cos(ph * 0.8 + i * 2) * 0.18; }
    return;
  }
  if (p.flippers) {
    for (const f of p.flippers) f.g.rotation.z = f.side * Math.sin(ph * (f.front ? 1 : 0.6) + (f.front ? 0 : 1)) * (f.front ? 0.55 : 0.25);
    p.head.position.y = Math.sin(ph * 0.5) * 0.02;
    return;
  }
  // a fish: the tail beats (a Glimmerfin's up and down), the body answers; a bite lunges
  const beat = Math.sin(ph * 2.2) * (0.25 + Math.min(0.3, speed * 0.04));
  const axis = p.flat ? 'x' : 'y';
  p.tail.rotation[axis] = beat;
  p.fluke.rotation[axis] = beat * 1.2;
  p.body.rotation.set(0, 0, 0);
  p.body.rotation[axis] = -beat * 0.25;
  p.body.position.z = strike * 0.6;
  if (leap >= 0) {
    // out of the water in an arc, nose first, and back in
    p.body.position.y = p.baseY + Math.sin(leap * Math.PI) * p.leapH;
    p.body.rotation.x = (leap - 0.5) * 1.6;
  } else p.body.position.y = p.baseY;
}
