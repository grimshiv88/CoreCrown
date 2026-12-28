// Sculpted body parts: a smooth humanoid with muscles, hands and feet, plus hair, ears and the
// clothing pieces used by the evolution outfits. Everything is in metres (1 unit = 1 metre).
import * as THREE from 'three';

const SPHERE = new THREE.SphereGeometry(1, 28, 20);
const CONE = new THREE.ConeGeometry(1, 1, 14);
const UP = new THREE.Vector3(0, 1, 0);

export function ellipsoid(rx, ry, rz, mat) {
  const m = new THREE.Mesh(SPHERE, mat);
  m.scale.set(rx, ry, rz);
  m.castShadow = true;
  return m;
}

// A cone whose base sits at `from` and whose tip points along `dir` for `len` metres.
function spike(from, dir, len, r, mat) {
  const m = new THREE.Mesh(CONE, mat);
  m.scale.set(r, len, r);
  const d = dir.clone().normalize();
  m.quaternion.setFromUnitVectors(UP, d);
  m.position.copy(from).addScaledVector(d, len / 2);
  m.castShadow = true;
  return m;
}

// Small seeded random numbers, so a character looks the same every time it is built.
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const matCache = new Map();
export function clothMat(hex, { metal = false, rough = 0.9 } = {}) {
  const key = `${hex}|${metal}|${rough}`;
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshStandardMaterial({
      color: hex, roughness: metal ? 0.32 : rough, metalness: metal ? 0.85 : 0, side: THREE.DoubleSide,
    }));
  }
  return matCache.get(key);
}

// A smooth limb (lathe) hanging down from y=0 to y=-len, with a muscle bulge and rounded ends.
function limbGeo(len, r1, r2, { bulge = 0, at = 0.35, width = 0.28 } = {}) {
  const pts = [];
  const c1 = r1 * 0.5;
  const c2 = r2 * 0.5;
  for (let i = 0; i <= 4; i++) {
    const a = (i / 4) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Math.max(r2 * Math.sin(a), 0.0004), -len - c2 * Math.cos(a)));
  }
  const n = 16;
  for (let i = 1; i < n; i++) {
    const k = 1 - i / n;
    const r = r1 + (r2 - r1) * k + r1 * bulge * Math.exp(-(((k - at) / width) ** 2)) * Math.sin(Math.PI * k);
    pts.push(new THREE.Vector2(r, -len * k));
  }
  for (let i = 4; i >= 0; i--) {
    const a = (i / 4) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Math.max(r1 * Math.sin(a), 0.0004), c1 * Math.cos(a)));
  }
  return new THREE.LatheGeometry(pts, 22);
}

function limb(len, r1, r2, mat, opts) {
  const joint = new THREE.Group();
  const mesh = new THREE.Mesh(limbGeo(len, r1, r2, opts), mat);
  mesh.castShadow = true;
  if (opts?.flat) mesh.scale.z = opts.flat;
  joint.add(mesh);
  const end = new THREE.Group();
  end.position.y = -len;
  joint.add(end);
  return { joint, end, mesh };
}

// The torso profile: [height as a share of the torso length, radius as a share of body height].
function torsoProfile(m, cb, belly) {
  return [
    [-0.16, 0.0005], [-0.12, 0.055], [-0.02, 0.08 + belly * 0.01], [0.22, 0.071 - m * 0.003 + belly * 0.022],
    [0.45, 0.077 + m * 0.004 + belly * 0.014], [0.66, (0.085 + m * 0.012) * cb], [0.82, (0.091 + m * 0.016) * cb],
    [0.93, (0.086 + m * 0.014) * cb], [1.0, 0.058 * cb], [1.05, 0.034], [1.075, 0.0005],
  ];
}

// The torso as one smooth shape: hips, waist, ribcage and shoulders, wider for muscular bodies.
function torsoGeo(H, tl, b, prof) {
  const pts = prof.map(([k, r]) => new THREE.Vector2(r * H * b, k * tl));
  return new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(48), 32);
}

// A hand: palm, four fingers and a thumb, gently curled. Points down from the wrist.
function hand(H, b, mat, { scale = 1, claws = null, fingerLen = 1 } = {}) {
  const g = new THREE.Group();
  const s = H * scale;
  const palm = ellipsoid(s * 0.027 * b, s * 0.036, s * 0.013 * b, mat);
  palm.position.y = -s * 0.03;
  g.add(palm);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * s * 0.0135 * b;
    const len = s * 0.036 * fingerLen * (i === 0 || i === 3 ? 0.85 : 1);
    const f = limb(len * 0.55, s * 0.0062 * b, s * 0.0055 * b, mat);
    f.joint.position.set(x, -s * 0.058, s * 0.002);
    f.joint.rotation.x = 0.25;
    const tip = limb(len * 0.5, s * 0.0055 * b, s * 0.0045 * b, mat);
    tip.joint.rotation.x = 0.45;
    f.end.add(tip.joint);
    if (claws) {
      const c = new THREE.Mesh(CONE, claws);
      c.scale.set(s * 0.004, s * 0.014, s * 0.004);
      c.rotation.x = Math.PI;
      c.position.y = -s * 0.008;
      tip.end.add(c);
    }
    g.add(f.joint);
  }
  const thumb = limb(s * 0.03, s * 0.0075 * b, s * 0.0055 * b, mat);
  thumb.joint.position.set(s * 0.022 * b, -s * 0.03, s * 0.008);
  thumb.joint.rotation.set(0.5, 0, 0.55);
  g.add(thumb.joint);
  return g;
}

// A bare foot with toes, pointing forward (+Z) from the ankle.
function foot(H, b, mat, { scale = 1, toes = true, claws = null } = {}) {
  const g = new THREE.Group();
  const s = H * scale;
  const sole = ellipsoid(s * 0.032 * b, s * 0.028, s * 0.065, mat);
  sole.position.set(0, -s * 0.012, s * 0.03);
  g.add(sole);
  const heel = ellipsoid(s * 0.026 * b, s * 0.028, s * 0.03, mat);
  heel.position.set(0, -s * 0.012, -s * 0.012);
  g.add(heel);
  if (toes) {
    for (let i = 0; i < 5; i++) {
      const big = i === 0 ? 1.35 : 1 - i * 0.06;
      const t = ellipsoid(s * 0.0085 * big * b, s * 0.008 * big, s * 0.016 * big, mat);
      t.position.set((i - 1.6) * s * 0.0125 * b, -s * 0.021, s * 0.092 - i * s * 0.004);
      g.add(t);
      if (claws) {
        const c = new THREE.Mesh(CONE, claws);
        c.scale.set(s * 0.004, s * 0.012, s * 0.004);
        c.rotation.x = Math.PI / 2;
        c.position.set(t.position.x, t.position.y, t.position.z + s * 0.016);
        g.add(c);
      }
    }
  }
  return g;
}

/*
 The humanoid body used by every two-legged character. Returns a rig the animator understands.
 P.height     standing height in metres
 P.bulk       overall thickness (1 = average)
 P.muscle     0 (skinny) to 1 (heavily muscled): grows the chest, shoulders, arms and legs and adds muscle shapes
 P.belly      0–1 belly size
 P.chestBroad extra shoulder width
 P.headScale  head size (1 = human proportion)
 P.hunch      forward lean of the spine, in radians
 P.legFrac / P.armFrac  limb lengths as a share of height
 P.handScale, P.toes, P.claws, P.digitigrade, P.bigFeet, P.bellyPlate, P.lowerMat, P.footMat, P.skull (a blankHead shape), P.noSkull
*/
export function sculptedHumanoid(P, mats) {
  const H = P.height;
  const b = P.bulk ?? 1;
  const m = P.muscle ?? 0.25;
  const cb = P.chestBroad ?? 1;
  const skin = mats.skin;
  const lower = P.lowerMat || skin;
  const clawMat = P.claws ? mats.bone : null;
  const root = new THREE.Group();
  const rig = { root, H, bulk: b, muscle: m, muscleParts: [] };

  const legLen = H * (P.legFrac ?? 0.47);
  const hips = new THREE.Group();
  hips.position.y = legLen;
  root.add(hips);
  rig.hips = hips;

  const pelvis = ellipsoid(H * 0.084 * b, H * 0.062, H * 0.062 * b, lower);
  pelvis.position.y = -H * 0.005;
  hips.add(pelvis);
  rig.pelvis = pelvis;

  const spine = new THREE.Group();
  spine.position.y = H * 0.02;
  spine.rotation.x = P.hunch || 0;
  hips.add(spine);
  rig.spine = spine;

  const tl = H * 0.29;
  rig.torsoLen = tl;
  const depth = 0.64 + m * 0.06;
  const prof = torsoProfile(m, cb, P.belly || 0);
  const torso = new THREE.Mesh(torsoGeo(H, tl, b, prof), skin);
  torso.scale.z = depth;
  torso.castShadow = true;
  spine.add(torso);
  rig.chest = torso;
  const rAt = (k) => {
    // radius of the torso at height k (share of the torso length)
    let i = 1;
    while (i < prof.length - 1 && prof[i][0] < k) i++;
    const [k0, r0] = prof[i - 1];
    const [k1, r1] = prof[i];
    return THREE.MathUtils.lerp(r0, r1, THREE.MathUtils.clamp((k - k0) / (k1 - k0), 0, 1)) * H * b;
  };

  // belly (also what a shirt is built from)
  const bellyR = rAt(0.35);
  const belly = ellipsoid(bellyR * 0.8, tl * 0.22, bellyR * depth * (0.95 + (P.belly || 0) * 0.5), skin);
  belly.position.set(0, tl * 0.3, (P.belly || 0) * bellyR * 0.25);
  spine.add(belly);
  rig.belly = belly;

  const detail = (mesh) => { spine.add(mesh); rig.muscleParts.push(mesh); return mesh; };
  if (P.bellyPlate) {
    const plate = ellipsoid(H * 0.06 * b, tl * 0.48, H * 0.03, mats.belly);
    plate.position.set(0, tl * 0.5, rAt(0.5) * depth * 0.72);
    detail(plate);
  }
  if (m > 0.15) {
    const chestR = rAt(0.8);
    const front = chestR * depth;
    const k = 0.5 + m * 0.5;
    for (const side of [-1, 1]) {
      // chest muscles
      const pec = ellipsoid(chestR * 0.52 * k, tl * 0.13 * k, front * 0.22, skin);
      pec.position.set(side * chestR * 0.38, tl * 0.76, front * 0.76);
      pec.rotation.z = side * 0.18;
      detail(pec);
      // the slope from the neck to the shoulders
      const trap = ellipsoid(chestR * 0.3, tl * 0.055 * k, front * 0.36, skin);
      trap.position.set(side * chestR * 0.34, tl * 0.95, -front * 0.12);
      trap.rotation.z = side * -0.45;
      detail(trap);
      // back muscles
      const lat = ellipsoid(chestR * 0.42, tl * 0.22, front * 0.32 * k, skin);
      lat.position.set(side * chestR * 0.45, tl * 0.62, -front * 0.55);
      detail(lat);
    }
    if (m > 0.35 && !P.bellyPlate) {
      const waistR = rAt(0.35);
      const s = (m - 0.2) * 1.1;
      for (let row = 0; row < 3; row++) {
        for (const side of [-1, 1]) {
          const ab = ellipsoid(waistR * 0.24, tl * 0.055, waistR * 0.03 * s, skin);
          ab.position.set(side * waistR * 0.24, tl * (0.2 + row * 0.12), waistR * depth * 0.93 + (P.belly || 0) * waistR * 0.2);
          detail(ab);
        }
      }
    }
  }

  const neck = new THREE.Group();
  neck.position.y = tl * 1.0;
  spine.add(neck);
  rig.neck = neck;
  const neckR = H * 0.028 * b * (1 + m * 0.4);
  const neckMesh = new THREE.Mesh(limbGeo(H * 0.06, neckR * 1.15, neckR, {}), skin);
  neckMesh.rotation.x = Math.PI;
  neckMesh.position.y = -H * 0.01;
  neck.add(neckMesh);

  const headR = H * 0.07 * (P.headScale ?? 1);
  const head = new THREE.Group();
  head.position.set(0, H * 0.045 + headR * 0.78, headR * 0.08);
  neck.add(head);
  rig.head = head;
  rig.headR = headR;
  if (!P.noSkull) blankHead(rig, skin, P.skull ?? ROUND);

  // arms
  const armLen = H * (P.armFrac ?? 0.37);
  const shoulderX = rAt(0.9) * 0.97;
  rig.arms = [];
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * shoulderX, tl * 0.88, 0);
    spine.add(shoulder);
    const delt = ellipsoid(H * 0.033 * b * (1 + m * 0.4), H * 0.037 * b * (1 + m * 0.3), H * 0.033 * b * (1 + m * 0.35), skin);
    delt.position.set(-side * H * 0.004, H * 0.002, 0);
    shoulder.add(delt);
    const upLen = armLen * 0.47;
    const upper = limb(upLen, H * 0.028 * b * (1 + m * 0.35), H * 0.021 * b * (1 + m * 0.2), skin, { bulge: 0.08 + m * 0.25, at: 0.45 });
    upper.joint.rotation.z = side * 0.1;
    shoulder.add(upper.joint);
    if (m > 0.3) {
      const bicep = ellipsoid(H * 0.018 * b * (0.6 + m), upLen * 0.26, H * 0.02 * b * (0.6 + m), skin);
      bicep.position.set(0, -upLen * 0.48, H * 0.012 * b);
      upper.joint.add(bicep);
    }
    const foreLen = armLen * 0.43;
    const fore = limb(foreLen, H * 0.024 * b * (1 + m * 0.35), H * 0.016 * b * (1 + m * 0.15), skin, { bulge: 0.1 + m * 0.22, at: 0.25 });
    fore.joint.rotation.x = -0.18;
    upper.end.add(fore.joint);
    const elbow = ellipsoid(H * 0.021 * b * (1 + m * 0.25), H * 0.022 * b, H * 0.021 * b * (1 + m * 0.25), skin);
    upper.end.add(elbow);
    const h = hand(H, b * (1 + m * 0.15), skin, { scale: P.handScale ?? 1, claws: clawMat, fingerLen: P.fingerLen ?? 1 });
    h.rotation.y = side * -0.3;
    fore.end.add(h);
    rig.arms.push({ shoulder: upper.joint, elbow: fore.joint, elbow0: -0.18, hand: fore.end, side, len: upLen, foreLen });
  }

  // legs
  rig.legs = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(side * H * 0.046 * b, -H * 0.01, 0);
    hips.add(hip);
    const digi = P.digitigrade;
    const thighLen = legLen * (digi ? 0.42 : 0.5);
    const shinLen = legLen * (digi ? 0.4 : 0.47);
    const thigh = limb(thighLen, H * 0.045 * b * (1 + m * 0.22), H * 0.029 * b * (1 + m * 0.1), lower, { bulge: 0.08 + m * 0.16, at: 0.35 });
    hip.add(thigh.joint);
    const knee = ellipsoid(H * 0.028 * b, H * 0.03 * b, H * 0.03 * b, lower);
    thigh.end.add(knee);
    const shin = limb(shinLen, H * 0.029 * b * (1 + m * 0.15), H * 0.018 * b, lower, { bulge: 0.15 + m * 0.28, at: 0.28 });
    thigh.end.add(shin.joint);
    let ankle = shin.end, metaJoint = null;
    if (digi) {
      thigh.joint.rotation.x = -0.35;
      shin.joint.rotation.x = 0.75;
      const meta = limb(legLen * 0.2, H * 0.024 * b, H * 0.02 * b, lower);
      meta.joint.rotation.x = -0.4;
      shin.end.add(meta.joint);
      ankle = meta.end;
      metaJoint = meta.joint;
    }
    const f = foot(H, b * (P.bigFeet || 1), P.footMat || skin, { scale: P.footScale ?? 1, toes: P.toes ?? true, claws: clawMat });
    ankle.add(f);
    rig.legs.push({ hip: thigh.joint, knee: shin.joint, ankle, meta: metaJoint, side, digi, shinLen, thighLen });
  }

  root.userData.height = H;

  // The body's measurements, for armour to be shaped around (see armour.js): the torso and hips as
  // rings (half-width, depth to the front and to the back), each limb as a tapering length
  const mm = (P.belly || 0);
  const torsoRing = (k) => {
    const r = rAt(k);
    let zf = r * depth;
    const by = (k - 0.3) / 0.22;
    if (Math.abs(by) < 1) zf = Math.max(zf, mm * bellyR * 0.25 + bellyR * depth * (0.95 + mm * 0.5) * Math.sqrt(1 - by * by));
    return { y: k * tl, rx: r, zf, zb: r * depth, cz: 0 };
  };
  const down = new THREE.Vector3(0, -1, 0);
  const sH = H * (P.footScale ?? 1), fb = b * (P.bigFeet || 1);
  const hipR = H * 0.046 * b + H * 0.045 * b * (1 + m * 0.22);
  rig.fit = {
    H,
    torso: { on: spine, rings: [0.04, 0.12, 0.22, 0.34, 0.45, 0.56, 0.66, 0.74, 0.82, 0.88, 0.93, 0.97, 1.0, 1.035].map(torsoRing) },
    hips: { on: hips, rings: [
      { y: H * 0.02 + 0.12 * tl, ...torsoRing(0.12), cz: 0 },
      { y: H * 0.01, rx: Math.max(H * 0.084 * b, hipR * 0.97), zf: H * 0.064 * b, zb: H * 0.066 * b, cz: 0 },
      { y: -H * 0.05, rx: hipR, zf: H * 0.06 * b, zb: H * 0.064 * b, cz: 0 },
      { y: -H * 0.2, rx: hipR, zf: H * 0.058 * b, zb: H * 0.06 * b, cz: 0 },
    ] },
    neck: { y: tl * 1.035, r: neckR * 1.15 },
    head: { on: head, r: headR, rings: [-0.5, -0.2, 0.1, 0.35, 0.6, 0.8, 0.95, 1.05, 1.1].map((k) => {
      const s = Math.sqrt(Math.max(0.02, 1 - (Math.max(0, k) / 1.12) ** 2));
      return { y: k * headR, rx: headR * 0.98 * s, zf: headR * 1.0 * s, zb: headR * 1.17 * s, cz: 0 }; // (room behind for a head of hair)
    }), top: headR * 1.12, brow: headR * 0.44 },
    arms: rig.arms.map((a) => ({
      side: a.side,
      pad: { on: a.shoulder.parent, r: H * 0.036 * b * (1 + m * 0.4) },
      upper: { on: a.shoulder, dir: down, len: a.len, r1: H * 0.028 * b * (1 + m * 0.35), r2: H * 0.021 * b * (1 + m * 0.2), bulge: 0.08 + m * 0.25, at: 0.45 },
      fore: { on: a.elbow, dir: down, len: a.foreLen, r1: H * 0.024 * b * (1 + m * 0.35), r2: H * 0.016 * b * (1 + m * 0.15), bulge: 0.1 + m * 0.22, at: 0.25 },
    })),
    legs: rig.legs.map((l) => ({
      side: l.side,
      thigh: { on: l.hip, dir: down, len: l.thighLen, r1: H * 0.045 * b * (1 + m * 0.22), r2: H * 0.029 * b * (1 + m * 0.1), bulge: 0.08 + m * 0.16, at: 0.35 },
      shin: { on: l.knee, dir: down, len: l.shinLen, r1: H * 0.029 * b * (1 + m * 0.15), r2: H * 0.018 * b, bulge: 0.15 + m * 0.28, at: 0.28 },
      meta: l.meta ? { on: l.meta, dir: down, len: legLen * 0.2, r1: H * 0.024 * b, r2: H * 0.02 * b, bulge: 0, at: 0.5 } : null,
      foot: { on: l.ankle, w: sH * 0.034 * fb, front: sH * ((P.toes ?? true) ? 0.108 : 0.097), back: sH * 0.043, top: sH * 0.018, drop: sH * 0.04, cx: 0 },
    })),
  };
  return rig;
}

// ---------- heads, ears and hair ----------

// A leaf-shaped pointed ear, flat face forward, pointing out to the side.
function leafEar(len, mat, innerMat) {
  const s = new THREE.Shape();
  s.moveTo(0, -0.22);
  s.quadraticCurveTo(0.45, -0.25, 1, 0.32);
  s.quadraticCurveTo(0.5, 0.28, 0, 0.3);
  s.lineTo(0, -0.22);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.03, bevelSegments: 2, curveSegments: 10 });
  geo.translate(0, 0, -0.025);
  const g = new THREE.Group();
  const ear = new THREE.Mesh(geo, mat);
  ear.castShadow = true;
  g.add(ear);
  const inner = new THREE.Mesh(new THREE.ShapeGeometry(s, 10), innerMat);
  inner.scale.set(0.72, 0.62, 1);
  inner.position.set(0.08, 0.02, 0.058);
  g.add(inner);
  g.scale.setScalar(len);
  return g;
}

export function pointedEars(head, r, mats, { size = 1, lift = 0.35, sweep = 0.35, y = 0.05, x = 0.82 } = {}) {
  const inner = new THREE.MeshStandardMaterial({ color: mats.skin.color.clone().lerp(new THREE.Color('#7a3a30'), 0.35), roughness: 0.8, side: THREE.DoubleSide });
  for (const side of [-1, 1]) {
    const g = new THREE.Group();
    g.scale.x = side;
    g.position.set(side * r * x, r * y, -r * 0.05);
    const ear = leafEar(r * size, mats.skin, inner);
    ear.rotation.set(0, sweep, lift);
    g.add(ear);
    head.add(g);
  }
}

// Messy hair made of clumps, plus long strands down the back when `length` is above 0.
// `swept` brushes everything up and back off the face, like the goblin-line sculpts.
export function hair(rig, baseMat, { volume = 1, length = 0, seed = 7, spiky = 1, fringe = true, swept = false } = {}) {
  const { head, headR: r } = rig;
  const rand = seeded(seed);
  const mat = new THREE.MeshStandardMaterial({ color: baseMat.color.clone().multiplyScalar(0.7), roughness: 0.95 });
  const g = new THREE.Group();
  // swept hair starts higher, leaving the forehead clear
  g.add(hairCap(rig, mat, { front: swept ? 54 : 66, thick: 0.13 }));
  const clumps = Math.round(34 * volume);
  for (let i = 0; i < clumps; i++) {
    const az = rand() * Math.PI * 2;
    const el = 0.15 + rand() * 1.2;
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    if (dir.z > 0.45 && dir.y < 0.75 && !fringe) continue;
    if (dir.z > 0.55 && dir.y < 0.45) continue; // keep the face clear
    if (swept && dir.z > 0.2 && dir.y < 0.35) continue; // and the temples
    const base = dir.clone().multiplyScalar(r * 0.88).add(new THREE.Vector3(0, r * (swept ? 0.22 : 0.14), -r * (swept ? 0.16 : 0.08)));
    const out = dir.clone().lerp(new THREE.Vector3(dir.x * 0.5, -0.7, -1), 0.5 + rand() * 0.2);
    if (swept) out.copy(dir).lerp(new THREE.Vector3(dir.x * 0.4, 0.45, -1), 0.7); // spikes brushed up and back
    else if (dir.z > 0.3) out.lerp(new THREE.Vector3(dir.x * 0.6, -0.6, 0.8), 0.5); // fringe falls forward over the brow
    g.add(spike(base, out, r * (0.4 + rand() * 0.4) * spiky, r * (0.2 + rand() * 0.08), mat));
  }
  if (length > 0) {
    const n = Math.round(22 * volume);
    for (let i = 0; i < n; i++) {
      const az = Math.PI * (0.55 + rand() * 0.9); // the back half of the head
      const base = new THREE.Vector3(Math.sin(az) * r * 0.85, r * (0.1 + rand() * 0.35), Math.cos(az) * r * 0.85 - r * 0.08);
      const dir = new THREE.Vector3(Math.sin(az) * 0.25, -1, -0.28 + Math.cos(az) * 0.1);
      g.add(spike(base, dir, r * length * (0.75 + rand() * 0.4), r * (0.13 + rand() * 0.06), mat));
    }
    if (length > 3) {
      // long hair also falls forward over both shoulders
      for (const side of [-1, 1]) {
        for (let i = 0; i < 5; i++) {
          const base = new THREE.Vector3(side * r * (0.72 + rand() * 0.12), r * (0.05 + rand() * 0.2), -r * (rand() * 0.2));
          const dir = new THREE.Vector3(side * 0.55, -1, 0.5);
          g.add(spike(base, dir, r * length * (0.45 + rand() * 0.2), r * 0.13, mat));
        }
      }
    }
  }
  // hair throws no shadow, so the face isn't striped by the clumps above it
  g.traverse((o) => { o.castShadow = false; });
  g.userData.under = 'helm';
  head.add(g);
  return g;
}

// ---------- the blank face ----------
// No character or beast has a face (Mohammed, 2026-12-28): the front of every head is one smooth surface of
// skin, with no eyes, brows, nose or mouth and nothing on it that moves. A head is told apart by its
// outline alone: how wide its jaw is, how far its chin comes down, its ears, hair and horns.
// `w`, `h`, `d`: half its width, height and depth; `taper`: how much the jaw narrows to the chin
// (0 a ball .. 0.6 a pointed chin); `chin`: how far the chin comes forward. Unit size, shared.
// `muzzle`: how far a rounded muzzle swells out of the lower face, `muzzleWide` how broad it is.
export const ROUND = { w: 0.92, h: 1, d: 0.98, taper: 0, chin: 0 };
const heads = new Map();
function headPoint({ w = 0.88, h = 0.98, d = 0.84, taper = 0.44, chin = 0.06, muzzle = 0, muzzleWide = 0.7 }, p) {
  const { x, y, z } = p, t = Math.max(0, -y); // 0 at the widest part of the head, 1 at the chin
  p.set(x * w * (1 - taper * Math.pow(t, 1.5)), y * h, z * d);
  if (z < 0) p.z *= 1 - 0.35 * t; // the back of the jaw tucks in under the skull
  else p.z += chin * t;           // the jaw comes a little forward toward the chin
  if (muzzle && z > 0) {
    const near = 1 - Math.min(1, (x / muzzleWide) ** 2 + ((y + 0.25) / 0.75) ** 2);
    p.z += muzzle * near * near * (3 - 2 * near) * Math.min(1, z * 2); // blunt, and it runs into the face with no crease
  }
  return p;
}
function blankHeadGeo(shape) {
  const key = JSON.stringify(shape);
  let g = heads.get(key);
  if (g) return g;
  g = new THREE.SphereGeometry(1, 40, 32);
  g.rotateY(-Math.PI / 2); // the sphere's seam goes to the back of the head, under the hair
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    headPoint(shape, v.fromBufferAttribute(p, i));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  heads.set(key, g);
  return g;
}
export function blankHead(rig, mat, shape = {}) {
  const { head, headR: r } = rig;
  const skull = new THREE.Mesh(blankHeadGeo(shape), mat);
  skull.scale.setScalar(r);
  skull.position.set(0, r * 0.05, -r * 0.06);
  skull.castShadow = true;
  head.add(skull);
  rig.skull = { mesh: skull, shape };
  return skull;
}

// A cap of hair fitted to the head it sits on, so its edge is one clean curve across the forehead.
// `front` and `back`: how far down it comes, in degrees from the crown.
const caps = new Map();
export function hairCap(rig, mat, { front = 72, back = 125, thick = 0.09 } = {}) {
  const { mesh: skull, shape } = rig.skull;
  const key = JSON.stringify([shape, front, back, thick]);
  let g = caps.get(key);
  if (!g) {
    const rows = 12, n = 40;
    g = new THREE.SphereGeometry(1, n, rows, 0, Math.PI * 2, 0, 3); // (short of a full ball, so the last row is whole)
    const p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      const row = Math.floor(i / (n + 1)) / rows, a = ((i % (n + 1)) / n) * Math.PI * 2 + Math.PI; // (the seam is at the back)
      const down = row * THREE.MathUtils.degToRad(front + (back - front) * ((1 - Math.cos(a)) / 2) ** 1.5);
      headPoint(shape, v.set(Math.sin(a) * Math.sin(down), Math.cos(down), Math.cos(a) * Math.sin(down)));
      v.multiplyScalar(1 + thick * Math.sqrt(1 - row ** 4) + 0.014); // full on top, lying close to the skin at the edge
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    caps.set(key, g);
  }
  const cap = new THREE.Mesh(g, mat);
  cap.position.copy(skull.position);
  cap.scale.copy(skull.scale);
  return cap;
}

// ---------- clothing pieces ----------

// A wrap-around cloth skirt with a torn, uneven hem.
export function raggedSkirt(rig, { color, height, flare = 1.25, seed = 3, tears = 0.5, mat }) {
  const { H, bulk: b } = rig;
  const top = H * 0.087 * b;
  const geo = new THREE.CylinderGeometry(top, top * flare, height, 36, 3, true);
  const pos = geo.attributes.position;
  const rand = seeded(seed);
  const cuts = Array.from({ length: 37 }, () => rand());
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const k = (height / 2 - y) / height; // 0 at the waist, 1 at the hem
    if (k > 0.3) {
      const a = Math.atan2(pos.getZ(i), pos.getX(i));
      const idx = Math.round(((a + Math.PI) / (Math.PI * 2)) * 36);
      const zig = (idx % 2 ? 1 : 0.35) * cuts[idx] * tears;
      pos.setY(i, y + zig * height * (k - 0.3) * 1.2);
    }
  }
  geo.computeVertexNormals();
  const skirt = new THREE.Mesh(geo, mat || clothMat(color));
  skirt.position.y = -height / 2 + H * 0.03;
  skirt.scale.z = 0.8;
  skirt.castShadow = true;
  skirt.userData.under = 'robe'; // a long robe hangs over the loincloth
  rig.hips.add(skirt);
  return skirt;
}

// A hanging cloth panel (front or back of a loincloth), curved to the body, torn at the bottom.
export function flap(rig, { color, length, width, back = false, trim = null, seed = 5, tears = 0.35 }) {
  const { H, bulk: b } = rig;
  const w = width ?? H * 0.095 * b;
  const geo = new THREE.PlaneGeometry(w, length, 8, 10);
  geo.translate(0, -length / 2, 0);
  const pos = geo.attributes.position;
  const rand = seeded(seed);
  const cuts = Array.from({ length: 9 }, () => rand());
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const k = -y / length;
    const col = Math.round((x / w + 0.5) * 8);
    let ny = y;
    if (k > 0.98) ny = y + cuts[col] * length * tears * (col % 2 ? 1 : 0.4);
    const nx = x * (1 - k * 0.18);
    const nz = -((nx / w) ** 2) * w * 0.9 + k * H * 0.012;
    pos.setXYZ(i, nx, ny, nz);
  }
  geo.computeVertexNormals();
  const g = new THREE.Group();
  const panel = new THREE.Mesh(geo, clothMat(color));
  panel.castShadow = true;
  g.add(panel);
  if (trim) {
    const edge = new THREE.Mesh(geo, clothMat(trim, { metal: true }));
    edge.scale.set(1.1, 1.03, 1);
    edge.position.z = -0.004;
    g.add(edge);
  }
  g.position.set(0, H * 0.035, (back ? -1 : 1) * H * 0.064 * b);
  if (back) g.rotation.y = Math.PI;
  g.userData.under = 'robe';
  rig.hips.add(g);
  return g;
}

// A belt around the hips, with an optional gold buckle or bone skull.
export function belt(rig, mats, { color = '#3a2818', buckle = null, thick = 1 }) {
  const { H, bulk: b } = rig;
  const band = new THREE.Mesh(new THREE.TorusGeometry(H * 0.087 * b, H * 0.009 * thick, 8, 36), clothMat(color, { rough: 0.7 }));
  band.rotation.x = Math.PI / 2;
  band.scale.y = 0.76;
  band.position.y = H * 0.035;
  rig.hips.add(band);
  const front = H * 0.066 * b;
  if (buckle === 'gold') {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(H * 0.022, H * 0.012, H * 0.026, 3), clothMat('#c99a3a', { metal: true }));
    plate.rotation.set(Math.PI / 2, 0, Math.PI);
    plate.position.set(0, H * 0.03, front + H * 0.004);
    plate.scale.z = 0.4;
    rig.hips.add(plate);
  } else if (buckle === 'bone') { // a plain round plate of bone with two short bone spikes (no face)
    const s = new THREE.Mesh(new THREE.CylinderGeometry(H * 0.016, H * 0.016, H * 0.008, 14), mats.bone);
    s.rotation.x = Math.PI / 2;
    s.position.set(0, H * 0.028, front + H * 0.006);
    rig.hips.add(s);
    for (const side of [-1, 1]) {
      const hornB = spike(new THREE.Vector3(side * H * 0.012, H * 0.038, front + H * 0.004), new THREE.Vector3(side, 0.8, 0), H * 0.016, H * 0.004, mats.bone);
      rig.hips.add(hornB);
    }
  }
}

export function wraps(rig, { color, arms = true, legs = true }) {
  const { H, bulk: b, muscle: m } = rig;
  const mat = clothMat(color);
  const ring = (parent, r, y, n, gap) => {
    for (let i = 0; i < n; i++) {
      const t = new THREE.Mesh(new THREE.TorusGeometry(r, H * 0.005, 6, 18), mat);
      t.rotation.x = Math.PI / 2 + (i % 2 ? 0.12 : -0.12);
      t.position.y = y - i * gap;
      parent.add(t);
    }
  };
  if (arms) for (const a of rig.arms) ring(a.elbow, H * 0.019 * b * (1 + m * 0.2), -a.foreLen * 0.6, 4, H * 0.012);
  if (legs) for (const l of rig.legs) ring(l.knee, H * 0.022 * b, -l.shinLen * 0.55, 5, H * 0.014);
}

// A strap from one shoulder across the chest.
export function chestStrap(rig, color) {
  const { H, bulk: b, torsoLen: tl } = rig;
  const strap = new THREE.Mesh(new THREE.TorusGeometry(H * 0.085 * b, H * 0.008, 6, 32), clothMat(color));
  strap.scale.set(1.05, 1.0, 0.7);
  strap.rotation.set(Math.PI / 2, 0.75, 0);
  strap.position.y = tl * 0.62;
  strap.userData.under = 'body';
  rig.spine.add(strap);
}

// A fur mantle over one shoulder and the upper back.
export function furMantle(rig, color, seed = 11) {
  const { H, bulk: b, torsoLen: tl } = rig;
  const rand = seeded(seed);
  const mat = clothMat(color, { rough: 1 });
  const g = new THREE.Group();
  for (let i = 0; i < 26; i++) {
    const a = -0.3 + rand() * 2.4; // around the left shoulder and back
    const x = -Math.cos(a) * H * 0.085 * b;
    const z = -Math.sin(a) * H * 0.052 * b;
    const base = new THREE.Vector3(x, tl * (0.88 + rand() * 0.1), z);
    const dir = new THREE.Vector3(x * 4, -1.2, z * 4 - 0.2);
    g.add(spike(base, dir, H * (0.05 + rand() * 0.04), H * 0.022, mat));
  }
  const pad = ellipsoid(H * 0.06 * b, H * 0.03, H * 0.055 * b, mat);
  pad.position.set(-H * 0.06 * b, tl * 0.95, 0);
  g.add(pad);
  g.userData.under = 'body';
  rig.spine.add(g);
}

// A cord necklace of fangs, resting on the collarbones and dipping onto the chest.
export function toothNecklace(rig, mats) {
  const { H, bulk: b, torsoLen: tl, muscle: m } = rig;
  const r = H * 0.07 * b * (1 + m * 0.2);
  const g = new THREE.Group();
  g.position.set(0, tl * 0.98, 0);
  g.rotation.x = 0.6;
  const cord = new THREE.Mesh(new THREE.TorusGeometry(r, H * 0.003, 6, 28), clothMat('#2a1a10'));
  cord.rotation.x = Math.PI / 2;
  cord.scale.y = 0.8;
  g.add(cord);
  for (let i = 0; i < 7; i++) {
    const a = Math.PI / 2 + (i - 3) * 0.28;
    const p = new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r * 0.8);
    g.add(spike(p, new THREE.Vector3(0, -1, -0.5), H * (i === 3 ? 0.03 : 0.022), H * 0.005, mats.bone));
  }
  g.userData.under = 'body';
  rig.spine.add(g);
}

// Red war paint: bands on the arms (never on the face, which stays blank).
export function warPaint(rig, color) {
  const { H } = rig;
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
  for (const a of rig.arms) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(H * 0.026 * rig.bulk * (1 + rig.muscle * 0.33), H * 0.004, 6, 20), mat);
    band.rotation.x = Math.PI / 2;
    band.position.y = -a.len * 0.35;
    a.shoulder.add(band);
  }
}

// A tall spiked gold crown.
export function spikedCrown(head, r, { color = '#c4703f', gem = '#2a1a3a', points = 7 } = {}) {
  const gold = clothMat(color, { metal: true });
  const g = new THREE.Group();
  const band = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.86, r * 0.82, r * 0.22, 32, 1, true), gold);
  g.add(band);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.84, r * 0.035, 6, 32), gold);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = -r * 0.1;
  g.add(rim);
  for (let i = 0; i < points; i++) {
    const a = Math.PI / 2 + ((i - (points - 1) / 2) / points) * Math.PI * 1.7;
    const front = 1 - Math.abs(i - (points - 1) / 2) / points;
    const len = r * (0.35 + front * 0.55);
    const base = new THREE.Vector3(Math.cos(a) * r * 0.84, r * 0.08, Math.sin(a) * r * 0.84);
    g.add(spike(base, new THREE.Vector3(Math.cos(a) * 0.25, 1, Math.sin(a) * 0.25), len, r * 0.11, gold));
  }
  const stone = ellipsoid(r * 0.08, r * 0.1, r * 0.04, new THREE.MeshStandardMaterial({ color: gem, roughness: 0.15, metalness: 0.3 }));
  stone.position.set(0, 0, r * 0.86);
  g.add(stone);
  g.position.set(0, r * 0.62, -r * 0.05);
  g.rotation.x = -0.12;
  g.userData.under = 'helm';
  head.add(g);
  return g;
}
