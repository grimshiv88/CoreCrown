// The dragon's body (design: "Dragon Race Design" doc, 2026-12-01), shared by every dragon in the
// game: the wild dragons and wyverns at their lairs, the ones you raise and fly, and a Dragonewt
// player's own dragon form. Built from smooth shapes at real size (metres), with real scales
// (characters/scales.js): overlapping back scales, wide belly plates, hexagon shields on the feet and
// brows, fine pebbled wing skin. Standing on the ground at y = 0, nose along +z.
//
// The parts are laid out the way world/beasts.js animateBeast moves them:
//   { beast, body, neck[], neckBase, head, jaw, mouth, tail[], wings[{ g, side, fold }], legs[{ hip, knee, front, side }], y0, L }
import * as THREE from 'three';
import { scaleMat, scaled } from './scales.js';

const UP = new THREE.Vector3(0, 1, 0);
const plain = new Map();
function mat(color, o = {}) {
  const k = `${color}|${JSON.stringify(o)}`;
  if (!plain.has(k)) plain.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...o }));
  return plain.get(k);
}
function put(geo, m, parent, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  parent.add(o);
  return o;
}
const JOINT = new THREE.SphereGeometry(1, 12, 10); // (a round joint, scaled to fit)
const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

// A smooth body part lying along +z from 0 to `len`: `prof(k)` gives [half-width, half-height, lift] at
// k = 0..1 along it. Rounded shut at both ends. (Torsos, necks, tails, jaws.)
function loft(len, prof, rings = 24, around = 20) {
  const pos = [], idx = [];
  for (let i = 0; i <= rings; i++) {
    const k = i / rings;
    const [w, h, lift = 0] = prof(k);
    for (let j = 0; j <= around; j++) {
      const a = (j / around) * Math.PI * 2;
      pos.push(Math.sin(a) * w, lift + Math.cos(a) * h, k * len);
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < around; j++) {
      const a = i * (around + 1) + j, b = a + around + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// (a round end: the radius closes like a quarter circle over the first/last `e` of the length)
const capped = (k, e0 = 0.08, e1 = 0.08) => Math.sqrt(Math.max(0.0004, Math.min(1, k / e0, (1 - k) / e1) * (2 - Math.min(1, k / e0, (1 - k) / e1))));

// A curved, tapering horn or claw: from its root along `dir`, bending by `bend` radians toward `curl`
// over its length, `r` thick at the root.
export function hornGeo(len, r, bend, { tip = 0.06, seg = 10, around = 8 } = {}) {
  const pts = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, a = bend * t;
    // (an arc in the y-z plane: up from the root, curling back toward -z)
    const R = bend ? len / bend : 0;
    pts.push(bend ? new THREE.Vector3(0, R * Math.sin(a), -R * (1 - Math.cos(a))) : new THREE.Vector3(0, len * t, 0));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const g = new THREE.TubeGeometry(curve, seg * 2, 1, around, false);
  const p = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  const rings = seg * 2;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    curve.getPointAt(t, c);
    const rad = r * (tip + (1 - tip) * (1 - t) ** 0.9);
    for (let j = 0; j <= around; j++) {
      const n = i * (around + 1) + j;
      v.fromBufferAttribute(p, n).sub(c).setLength(rad).add(c);
      p.setXYZ(n, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  return g;
}
// a horn put on `parent` at (x, y, z), pointing along (rx, ry) and bending back
function hornAt(parent, m, len, r, bend, x, y, z, rx, rz, ry = 0) {
  const o = put(hornGeo(len, r, bend), m, parent, x, y, z);
  o.rotation.set(rx, ry, rz);
  return o;
}

// ---------- the head ----------
// The skull: a long wedge, flat on top, wide at the cheeks, narrowing to a blunt snout, with heavy brows
// over the eyes and a nose shield. `hs` = the head's size unit (the skull is about 2.5 hs long).
// `blank` (a Dragonewt character, not a beast): one smooth muzzle, deep enough to need no separate jaw.
function skullGeo(hs, snout = 1, blank = false) {
  const g = new THREE.SphereGeometry(1, 40, 28).rotateX(Math.PI / 2); // (poles front and back)
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const f = (z + 1) / 2; // 0 the back of the skull, 1 the tip of the snout
    const wid = f < 0.3 ? 0.6 + f * 0.45 : 0.735 - (f - 0.3) * 0.56;
    const hgt = f < 0.34 ? 0.6 : 0.6 - (f - 0.34) * 0.43;
    let X = x * wid, Y = y * hgt * (y > 0 ? 0.88 : blank ? 0.85 : 0.5);
    if (blank) { p.setXYZ(i, X * hs, Y * hs, (-0.5 + f * (1.5 + 1.1 * snout)) * hs); continue; }
    // the brows: a ridge over each eye; the nose shield: a low ridge down the snout
    Y += Math.exp(-((f - 0.4) ** 2) / 0.006) * Math.max(0, y) * smooth(0.25, 0.75, Math.abs(x)) * 0.2;
    Y += Math.exp(-((f - 0.86) ** 2) / 0.004) * Math.max(0, y) * (1 - smooth(0, 0.5, Math.abs(x))) * 0.08;
    // the cheeks flare out under the eyes
    X += Math.sign(x) * Math.exp(-((f - 0.3) ** 2) / 0.01) * Math.max(0, -y + 0.2) * 0.12;
    p.setXYZ(i, X * hs, Y * hs, (-0.5 + f * (1.5 + 1.1 * snout)) * hs);
  }
  g.computeVertexNormals();
  return g;
}
// the lower jaw: long and narrow, hinged at the back of the cheeks
function jawGeo(hs, snout = 1) {
  const L = (1.95 + 1.0 * snout) * hs;
  return loft(L, (k) => {
    const c = capped(k, 0.12, 0.06);
    return [hs * (0.5 - k * 0.24) * c, hs * (0.2 - k * 0.08) * c, -hs * 0.05 * k];
  }, 18, 14);
}

export function buildHead(o) {
  const { hs, skin, horn, tip, eye, horns = 2, snout = 1, frill = false, crown = false, teeth = '#efe8d6', blank = false } = o;
  const head = new THREE.Group();
  const skull = put(skullGeo(hs, snout, blank), skin, head);
  const front = (-0.5 + 1.5 + 1.1 * snout) * hs; // (the snout's tip)
  // a beast's face: its jaw, teeth, eyes and nostrils (a character's head is left blank)
  function addFace() {
    // the jaw
    const jaw = new THREE.Group(); jaw.position.set(0, -hs * 0.14, -hs * 0.25); head.add(jaw);
    put(jawGeo(hs, snout), skin, jaw, 0, 0, 0);
    // teeth: a row along each side of the upper jaw, and smaller ones below (one draw each)
    const toothGeo = new THREE.ConeGeometry(hs * 0.028, hs * 0.12, 5).rotateX(Math.PI);
    const tm = mat(teeth, { roughness: 0.35 });
    const upper = new THREE.InstancedMesh(toothGeo, tm, 16), lower = new THREE.InstancedMesh(toothGeo, tm, 12);
    const q = new THREE.Object3D();
    let n = 0;
    for (const s of [-1, 1]) for (let i = 0; i < 8; i++) {
      const f = 0.42 + i * 0.07, z = (-0.5 + f * (1.5 + 1.1 * snout)) * hs;
      const w = (f < 0.3 ? 0.6 + f * 0.45 : 0.735 - (f - 0.3) * 0.56) * hs * 0.78;
      q.position.set(s * w, -hs * 0.2, z); q.scale.setScalar(i === 1 ? 1.7 : 1 - i * 0.04); q.rotation.set(0, 0, s * 0.1); q.updateMatrix();
      upper.setMatrixAt(n++, q.matrix);
    }
    n = 0;
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
      const k = 0.3 + i * 0.11, L = (1.95 + snout) * hs;
      q.position.set(s * hs * (0.5 - k * 0.24) * 0.8, hs * 0.1, k * L); q.scale.setScalar(i === 0 ? 1.3 : 0.85); q.rotation.set(Math.PI, 0, 0); q.updateMatrix();
      lower.setMatrixAt(n++, q.matrix);
    }
    upper.castShadow = lower.castShadow = false;
    head.add(upper); jaw.add(lower);
    // eyes set to the sides under the brows: a glowing iris and a slit pupil
    // (big enough to read from afar, with a soft glow round each so they stand out on a dark face)
    const eyeR = hs * 0.19;
    const pupilM = mat('#050505', { roughness: 0.2 });
    const haloM = new THREE.MeshBasicMaterial({ color: eye.color, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false });
    for (const s of [-1, 1]) {
      const e = put(new THREE.SphereGeometry(1, 16, 12), eye, head, s * hs * 0.56, hs * 0.18, hs * 0.62);
      e.scale.set(eyeR * 0.55, eyeR * 0.8, eyeR);
      const pu = put(new THREE.SphereGeometry(1, 10, 8), pupilM, e, s * 0.66, 0, 0.18);
      pu.scale.set(0.38, 0.9, 0.14);
      const halo = put(new THREE.SphereGeometry(1, 12, 8), haloM, e, s * 0.2, 0, 0); halo.scale.setScalar(1.45); halo.castShadow = false;
      // nostrils on the nose shield
      const ns = put(new THREE.SphereGeometry(1, 8, 6), pupilM, head, s * hs * 0.17, hs * 0.1, front * 0.93);
      ns.scale.set(hs * 0.05, hs * 0.03, hs * 0.06); ns.rotation.z = s * 0.5;
    }
    return jaw;
  }
  // the mouth: only the place breath comes from
  const mouth = new THREE.Object3D(); mouth.position.set(0, -hs * 0.12, front * 0.95); head.add(mouth);
  const jaw = blank ? null : addFace();
  // horns from behind the brows, sweeping back; more with age (brow horns, cheek spurs, a crown)
  const hornM = horn, tipM = tip || horn;
  // (style: how the main horns bend and stand, data/dragons.mjs HORN_STYLES; size: smaller on the young)
  const st = o.hornStyle || { bend: 0.9, rx: -1.25, len: 1 }, hz = o.hornSize ?? 1;
  const H = (len, r, bend, x, y, z, rx, rz, ry) => hornAt(head, hornM, len * hs * hz, r * hs * Math.sqrt(hz), bend, x * hs, y * hs, z * hs, rx, rz, ry);
  for (const s of [-1, 1]) {
    H(1.7 * st.len, 0.17, st.bend, s * 0.36, 0.42, -0.25, st.rx, s * -0.32);
    if (horns >= 4) H(0.8, 0.09, 0.6, s * 0.48, 0.32, 0.2, -1.1, s * -0.75);
    if (horns >= 6) H(0.65, 0.07, 0.4, s * 0.58, -0.15, -0.05, -1.75, s * -1.2);
    if (horns >= 8) { H(1.1, 0.1, 1.1, s * 0.22, 0.5, -0.45, -0.85, s * -0.12); }
  }
  if (st.ring) {
    // a crown of short points ringing the back of the skull
    for (let i = 0; i < 6; i++) { const a = -0.9 + i * 0.36; H(0.55, 0.06, 0.3, Math.sin(a) * 0.45, 0.45, -0.2 - Math.cos(a) * 0.2, -0.5, -Math.sin(a) * 0.6); }
  }
  if (frill) {
    // a fan of thin spines behind each cheek, with skin between
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) hornAt(head, tipM, hs * (0.55 - i * 0.06), hs * 0.035, 0.3, s * hs * 0.5, hs * (0.1 - i * 0.12), -hs * 0.35, -1.5 - i * 0.18, s * -1.1);
  }
  if (crown) {
    // the oldest dragons: a mane of thin spines from the crown down the back of the head
    for (let i = 0; i < 7; i++) hornAt(head, tipM, hs * (0.6 - Math.abs(i - 3) * 0.06), hs * 0.04, 0.5, (i - 3) * hs * 0.09, hs * 0.45, -hs * 0.45, -1.9, (i - 3) * -0.12);
  }
  return { head, jaw, mouth, skull };
}

// ---------- the dragon ----------
// def: { len (nose to tail, m), wyvern?, colors: { scales, belly, wing, horn, spine, eye, tip? },
//        horns (2/4/6/8), frill?, crown?, spines (row count), tailTip ('spade'|'blade'|'fork'|'star'), young? }
export function buildDragonBody(def) {
  const L = def.len, C = def.colors, wyvern = !!def.wyvern, young = !!def.young;
  const skin = scaleMat(C.scales, 'back', L * 0.012, { rough: 0.42, metal: 0.18, bump: 0.45 });
  const bellyM = scaleMat(C.belly, 'belly', L * 0.016, { rough: 0.6, metal: 0.05, bump: 0.4 });
  const shield = scaleMat(C.scales, 'shield', L * 0.011, { rough: 0.4, metal: 0.2, bump: 0.4 });
  const hornM = mat(C.horn, { roughness: 0.35, metalness: 0.1 });
  const spineM = mat(C.spine || C.horn, { roughness: 0.4 });
  const clawM = mat(C.tip || '#16110e', { roughness: 0.25, metalness: 0.2 });
  const eyeM = new THREE.MeshStandardMaterial({ color: C.eye, emissive: C.eye, emissiveIntensity: 2.2, roughness: 0.15 });
  const wingM = scaleMat(C.wing, 'fine', L * 0.009, { rough: 0.75, metal: 0, bump: 0.2 });
  if (!wingM.userData.ds) { wingM.side = THREE.DoubleSide; wingM.userData.ds = true; }

  const root = new THREE.Group();
  const y0 = L * (wyvern ? 0.15 : 0.165) * (young ? 1.1 : 1);
  const beast = new THREE.Group(); beast.position.y = y0; root.add(beast);
  // the body: deep at the chest, narrowing to the hips (from -bl to +bl along z)
  const bw = L * (wyvern ? 0.058 : 0.07), bh = L * (wyvern ? 0.062 : 0.074), bl = L * (wyvern ? 0.15 : 0.17);
  const body = put(loft(bl * 2.1, (k) => {
    const c = capped(k, 0.18, 0.2);
    const chest = 0.78 + 0.28 * Math.exp(-((k - 0.68) ** 2) / 0.05);
    return [bw * chest * c, bh * (0.82 + 0.2 * Math.exp(-((k - 0.62) ** 2) / 0.06)) * c, bh * 0.05 * Math.sin(k * Math.PI)];
  }, 28, 24), skin, beast, 0, 0, -bl * 1.05);
  // belly plates from the throat to the groin, a little lower and narrower
  put(loft(bl * 2.0, (k) => {
    const c = capped(k, 0.2, 0.2);
    const chest = 0.78 + 0.28 * Math.exp(-((k - 0.68) ** 2) / 0.05);
    return [bw * chest * 0.86 * c, bh * (0.8 + 0.2 * Math.exp(-((k - 0.62) ** 2) / 0.06)) * 0.86 * c, bh * 0.05 * Math.sin(k * Math.PI) - bh * 0.17];
  }, 24, 20), bellyM, beast, 0, 0, -bl * 1.0);

  // the neck: a chain of joints rising forward to the head
  const neck = [];
  const nSeg = wyvern ? 4 : 5, segL = L * (wyvern ? 0.046 : 0.052);
  let parent = new THREE.Group(); parent.position.set(0, bh * 0.38, bl * 0.9); beast.add(parent);
  const neckBase = parent;
  for (let i = 0; i < nSeg; i++) {
    const g = new THREE.Group();
    g.position.z = i === 0 ? 0 : segL;
    g.rotation.x = i < 2 ? -0.32 : 0.12;
    parent.add(g);
    const r0 = L * (wyvern ? 0.03 : 0.037) * (1 - i * 0.09), r1 = r0 * 0.91;
    put(loft(segL * 1.7, (k) => { const c = capped(k, 0.14, 0.14); const r = r0 + (r1 - r0) * k; return [r * c, r * 1.08 * c]; }, 12, 14), skin, g, 0, 0, -segL * 0.35);
    put(loft(segL * 1.5, (k) => { const c = capped(k, 0.2, 0.2); const r = (r0 + (r1 - r0) * k) * 0.86; return [r * c, r * 0.78 * c, -r * 0.32]; }, 10, 12), bellyM, g, 0, 0, -segL * 0.25);
    neck.push(g);
    parent = g;
  }
  // the head, with a jaw that opens, horns swept back and burning eyes
  const hs = L * (wyvern ? 0.036 : 0.04) * (young ? 1.35 : 1);
  const H = buildHead({ hs, skin, horn: hornM, tip: clawM, eye: eyeM, horns: def.horns ?? (wyvern ? 2 : 4), snout: young ? 0.75 : wyvern ? 1.1 : 1, frill: !!def.frill, crown: !!def.crown, hornStyle: def.hornStyle, hornSize: def.hornSize });
  const head = H.head; head.position.z = segL * 0.95; head.rotation.x = 0.25; parent.add(head);
  // brow shields over the eyes
  for (const s of [-1, 1]) { const b = put(new THREE.SphereGeometry(1, 12, 8), shield, head, s * hs * 0.42, hs * 0.36, hs * 0.5); b.scale.set(hs * 0.2, hs * 0.07, hs * 0.32); b.rotation.z = s * -0.25; }

  // spines down the back from the neck to the tail tip (tallest over the shoulders)
  const spineGeo = new THREE.ConeGeometry(1, 1, 6);
  const spike = (p, s, z, y, lean = -0.55) => { const c = put(spineGeo, spineM, p, 0, y, z); c.scale.set(s * 0.28, s, s * 0.6); c.rotation.x = lean; return c; };
  const nSp = def.spines ?? 9;
  if (nSp > 0) for (let i = 0; i < 7; i++) { const k = i / 6; spike(beast, L * 0.026 * (1.1 - Math.abs(k - 0.75) * 0.7), (k - 0.5) * bl * 1.7, bh * (0.95 + 0.08 * Math.sin(k * Math.PI))); }
  if (nSp > 0) neck.forEach((g, i) => spike(g, L * 0.017 * (1 - i * 0.08), segL * 0.4, L * 0.034 * (1 - i * 0.09)));

  // the tail, tapering, with belly plates beneath and its own tip
  const tail = [];
  parent = new THREE.Group(); parent.position.set(0, bh * 0.1, -bl * 0.95); parent.rotation.y = Math.PI; beast.add(parent);
  const tSeg = 9, tL = L * (wyvern ? 0.062 : 0.056);
  for (let i = 0; i < tSeg; i++) {
    const g = new THREE.Group();
    g.position.z = i === 0 ? 0 : tL;
    g.rotation.x = i === 0 ? 0.15 : 0.03;
    parent.add(g);
    const r0 = L * 0.045 * (1 - i / (tSeg + 0.6)), r1 = L * 0.045 * (1 - (i + 1) / (tSeg + 0.6));
    put(loft(tL * 1.6, (k) => { const c = capped(k, 0.12, 0.12); const r = r0 + (r1 - r0) * k; return [r * c, r * 0.95 * c]; }, 10, 12), skin, g, 0, 0, -tL * 0.3);
    if (nSp > 0 && i % 2 === 0) spike(g, L * 0.016 * (1 - i / tSeg), tL * 0.5, r0 * 0.9, 0.55);
    tail.push(g);
    parent = g;
  }
  const tipKind = def.tailTip || 'spade';
  if (tipKind === 'blade') {
    // frost: a long blade of ice
    const b = put(hornGeo(L * 0.07, L * 0.012, 0.2), mat('#dff4ff', { roughness: 0.1, emissive: '#6ad0ff', emissiveIntensity: 0.4, transparent: true, opacity: 0.9 }), parent, 0, 0, tL);
    b.rotation.x = Math.PI / 2;
  } else if (tipKind === 'fork') {
    // storm: two fins like a forked bolt
    for (const s of [-1, 1]) { const f = put(hornGeo(L * 0.05, L * 0.01, 0.6), spineM, parent, 0, 0, tL); f.rotation.set(Math.PI / 2, 0, s * 0.6); }
  } else {
    const spade = put(new THREE.ConeGeometry(L * 0.026, L * 0.055, 4), spineM, parent, 0, 0, tL + L * 0.022);
    spade.rotation.x = Math.PI / 2; spade.scale.set(1.5, 1, 0.28);
    if (tipKind === 'star') spade.material = mat('#f0e0ff', { emissive: '#b070ff', emissiveIntensity: 1.2 });
  }

  // the wings: an arm to the wrist, four fingers fanning back, the skin between them scalloped
  const wings = [];
  const S = L * (wyvern ? 0.62 : 0.56) * (young ? 0.75 : 1);
  for (const side of [1, -1]) {
    const g = new THREE.Group();
    g.position.set(side * bw * 0.65, bh * 0.62, wyvern ? bl * 0.5 : bl * 0.38);
    beast.add(g);
    const inner = new THREE.Group(); inner.scale.x = side; g.add(inner);
    const P = (x, back) => new THREE.Vector3(x * S, 0, -back * S);
    const elbow = P(0.2, -0.12), wrist = P(0.44, -0.03);
    const tips = [P(1, 0.08), P(0.84, 0.44), P(0.6, 0.64), P(0.34, 0.68)];
    const bone = (a, b, r0, r1, m = skin) => {
      const d = new THREE.Vector3().subVectors(b, a);
      const o = put(new THREE.CylinderGeometry(r1, r0, d.length(), 10), m, inner);
      o.position.copy(a).addScaledVector(d, 0.5);
      o.quaternion.setFromUnitVectors(UP, d.normalize());
      // (a round joint where it starts, so the bones run on from one another without flat ends)
      if (r0 > S * 0.02) put(JOINT, m, inner, a.x, a.y, a.z).scale.setScalar(r0 * 1.12);
      return o;
    };
    bone(P(0, 0), elbow, S * 0.045, S * 0.034);
    bone(elbow, wrist, S * 0.034, S * 0.026);
    for (const tp of tips) bone(wrist, tp, S * 0.017, S * 0.005);
    // the thumb claw at the wrist
    const th = put(hornGeo(S * 0.08, S * 0.014, 0.9), clawM, inner, wrist.x, wrist.y, wrist.z);
    th.rotation.set(Math.PI / 2 + 0.3, 0, 0);
    // the skin: from the shoulder out along the arm, tip to tip with a curve inward between, back to the body
    const sh = new THREE.Shape();
    const v2 = (v) => [v.x, -v.z]; // (the shape's y runs back along the body, flipped below)
    sh.moveTo(0, 0);
    sh.lineTo(...v2(elbow)); sh.lineTo(...v2(wrist)); sh.lineTo(...v2(tips[0]));
    for (let i = 1; i < tips.length; i++) {
      const a = tips[i - 1], b = tips[i];
      const mid = a.clone().add(b).multiplyScalar(0.5).lerp(wrist, 0.28);
      sh.quadraticCurveTo(...v2(mid), ...v2(b));
    }
    const body = P(0.02, 0.5);
    sh.quadraticCurveTo(...v2(tips[3].clone().lerp(body, 0.5).lerp(wrist, 0.25)), ...v2(body));
    sh.lineTo(0, 0);
    const memb = new THREE.Mesh(new THREE.ShapeGeometry(sh, 10), wingM);
    memb.rotation.x = -Math.PI / 2; // (lay the shape flat: its y runs back along the body)
    memb.castShadow = true;
    inner.add(memb);
    wings.push({ g, side });
  }

  // legs: four on a dragon (a wyvern stands on its two hind legs); thighs, shins, a raised heel on the
  // hind legs, and three clawed toes forward with a dewclaw behind
  const legs = [];
  const legL = y0 - bh * 0.35;
  const toeGeo = hornGeo(1, 0.16, 1.1); // (scaled per foot)
  for (const [z, front] of wyvern ? [[-bl * 0.32, false]] : [[bl * 0.58, true], [-bl * 0.5, false]]) {
    for (const side of [1, -1]) {
      const hip = new THREE.Group(); hip.position.set(side * bw * 0.78, -bh * 0.35, z); beast.add(hip);
      const thick = L * (front ? 0.025 : wyvern ? 0.034 : 0.032);
      const up = legL * (front ? 0.5 : 0.46), lo = legL * (front ? 0.48 : 0.36);
      // (the thigh starts up inside the body, so it grows out of it instead of hanging off it)
      const th = put(loft(up * 1.35, (k) => { const c = capped(k, 0.06, 0.06); const r = thick * (0.62 + 0.85 * Math.sin(Math.PI * Math.min(1, k * 1.2)) * (1 - k * 0.3)); return [r * 0.78 * c, r * c]; }, 14, 12), skin, hip, 0, up * 0.35, 0);
      th.rotation.x = Math.PI / 2;
      const knee = new THREE.Group(); knee.position.y = -up * 0.96; hip.add(knee);
      knee.rotation.x = front ? 0.2 : -0.3;
      // (round knee and ankle joints, so thigh, shin and foot run on from one another as one leg)
      put(JOINT, skin, knee).scale.set(thick * 0.6, thick * 0.66, thick * 0.66);
      put(loft(lo * 1.08, (k) => { const c = capped(k, 0.08, 0.1); const r = thick * (0.7 - k * 0.18); return [r * 0.8 * c, r * c]; }, 10, 10), skin, knee, 0, lo * 0.08, 0).rotation.x = Math.PI / 2;
      let foot = new THREE.Group(); foot.position.y = -lo * 0.97; knee.add(foot);
      if (front) foot.rotation.x = -knee.rotation.x; // (the front foot stays flat on the ground, toes forward)
      put(JOINT, skin, foot).scale.setScalar(thick * 0.5);
      if (!front) {
        // the raised heel: a long foot bone angled down to the toes
        const meta = new THREE.Group(); meta.rotation.x = 0.55; foot.add(meta);
        put(loft(legL * 0.2, (k) => { const r = thick * 0.55 * capped(k, 0.1, 0.1); return [r * 0.8, r]; }, 6, 10), skin, meta).rotation.x = Math.PI / 2;
        const f2 = new THREE.Group(); f2.position.y = -legL * 0.19; f2.rotation.x = -0.55; meta.add(f2);
        foot = f2;
      }
      // a shield plate on top of the foot, then the toes and their claws
      const top = put(new THREE.SphereGeometry(1, 12, 8), shield, foot, 0, -thick * 0.15, thick * 0.35); top.scale.set(thick * 0.75, thick * 0.4, thick * 1.0);
      for (const a of [-0.38, 0, 0.38]) {
        const toe = put(loft(thick * 1.3, (k) => { const r = thick * 0.22 * capped(k, 0.2, 0.15); return [r, r * 0.85]; }, 6, 8), skin, foot, Math.sin(a) * thick * 0.6, -thick * 0.4, thick * 0.3);
        toe.rotation.y = a;
        const c = put(toeGeo, clawM, foot, Math.sin(a) * thick * 1.45, -thick * 0.42, thick * 0.3 + Math.cos(a) * thick * 1.25);
        c.scale.setScalar(thick * 0.75); c.rotation.set(Math.PI / 2 - 0.2, a, 0);
      }
      const dew = put(toeGeo, clawM, foot, 0, -thick * 0.25, -thick * 0.45); dew.scale.setScalar(thick * 0.45); dew.rotation.set(-Math.PI / 2 - 0.4, 0, 0);
      legs.push({ hip, knee, front, side });
    }
  }
  root.traverse((o) => { if (o.isMesh) o.receiveShadow = false; });
  const B = { shape: wyvern ? 'wyvern' : 'dragon', beast, body, neck, neckBase, head, jaw: H.jaw, mouth: H.mouth, tail, wings, legs, y0, L, mats: { skin, belly: bellyM, wing: wingM, eye: eyeM } };
  joinStill(root, [body, H.jaw, H.mouth, ...neck, ...tail]);
  root.userData.beast = B;
  root.userData.height = y0 + bh + L * 0.12;
  return root;
}

// ---------- the humanoid form (a Dragonewt player's, stages 0 to 3, and 4 to 5 when the sculpted
// model is missing) ----------
// A dragon standing upright like a knight: chest lifted, neck rising forward, head held level on
// digitigrade legs; a wedge-skulled dragon head with a smooth, blank muzzle, belly plates from the throat down,
// hexagon shields on the backs of three-fingered hands with a thumb, curved black claws, wings folded
// down the back like a cloak and a tail held off the ground. `m`: the character's materials
// (model.js makeMaterials); `look`: its colours and the player's own choices.
const HUMANOID = [
  { H: 1.55, bulk: 0.9, muscle: 0.15, head: 1.2, chest: 1.0, wing: 0.55, tail: 0.75 },
  { H: 1.85, bulk: 0.95, muscle: 0.4, head: 1.1, chest: 1.04, wing: 0.7, tail: 0.85 },
  { H: 2.1, bulk: 1.0, muscle: 0.62, head: 1.04, chest: 1.08, wing: 0.85, tail: 0.95 },
  { H: 2.4, bulk: 1.05, muscle: 0.8, head: 1.0, chest: 1.12, wing: 0.95, tail: 1.0 },
  { H: 2.9, bulk: 1.08, muscle: 0.92, head: 0.98, chest: 1.15, wing: 1.0, tail: 1.05 },
  { H: 3.3, bulk: 1.1, muscle: 0.95, head: 0.98, chest: 1.16, wing: 1.05, tail: 1.1 },
];
export function dragonewtHumanoid(m, stage, look, { sculptedHumanoid, line, hornStyle }) {
  const P = HUMANOID[Math.max(0, Math.min(5, stage))];
  const H = P.H;
  // the coat: back scales everywhere, belly plates on the front, shields on the hands
  scaled(m.skin, 'back', H * 0.0075, 0.45); m.skin.roughness = 0.45; m.skin.metalness = 0.15;
  m.belly.color.set(look.belly || line.belly);
  scaled(m.belly, 'belly', H * 0.024, 0.55); m.belly.roughness = 0.55;
  const shield = scaleMat(`#${m.skin.color.getHexString()}`, 'shield', H * 0.0075, { rough: 0.35, metal: 0.2, bump: 0.7 });
  const ancient = stage >= 5;
  const hornM = mat(look.hornColor || (ancient ? line.ancientHorn : line.horn), { roughness: 0.3, metalness: ancient ? 0.5 : 0.1 });
  const clawM = mat(ancient ? '#2a2010' : line.tip, { roughness: 0.22, metalness: ancient ? 0.6 : 0.2 });
  m.wing.color.set(look.wing || line.wing); m.wing.opacity = 1; m.wing.transparent = false;
  scaled(m.wing, 'fine', H * 0.004, 0.25);

  const rig = sculptedHumanoid({
    height: H, bulk: P.bulk, muscle: P.muscle, legFrac: 0.47, headScale: P.head, armFrac: 0.4, chestBroad: P.chest,
    hunch: 0.05, digitigrade: true, claws: true, bellyPlate: true, toes: true, noSkull: true, handScale: 1.1, fingerLen: 1.18,
  }, { ...m, bone: clawM });
  // ---- the front: no human chest shapes; one long keeled run of belly plates from the throat down ----
  const [plate, ...muscles] = rig.muscleParts;
  for (let i = 0; i < muscles.length; i += 3) muscles[i].removeFromParent(); // (the chest muscles of each side)
  rig.muscleParts = rig.muscleParts.filter((p) => p.parent);
  if (plate) { plate.scale.set(plate.scale.x * 1.15, plate.scale.y * 1.42, plate.scale.z * 1.25); plate.position.y += rig.torsoLen * 0.12; }
  // ---- hands: three fingers and a thumb, a shield on the back and one over each knuckle; long claws ----
  const claw = dragonStageClaw(stage) / (H * 0.014);
  for (const a of rig.arms) {
    const h = a.hand.children[0];
    if (!h) continue;
    h.remove(h.children[1]); // (the fourth finger)
    const s = H * 1.1;
    const back = put(new THREE.SphereGeometry(1, 12, 8), shield, h, 0, -s * 0.03, s * 0.011); back.scale.set(s * 0.022, s * 0.028, s * 0.006);
    for (const f of h.children.slice(1, 4)) {
      const k = put(new THREE.SphereGeometry(1, 8, 6), shield, f, 0, -s * 0.008, s * 0.005); k.scale.set(s * 0.0065, s * 0.009, s * 0.003);
    }
    h.traverse((o) => { if (o.isMesh && o.material === clawM) { o.scale.y *= claw; o.scale.x *= 1.3; o.scale.z *= 1.3; } });
  }
  for (const l of rig.legs) l.ankle.traverse((o) => { if (o.isMesh && o.material === clawM) { o.scale.y *= claw * 1.2; o.scale.x *= 1.4; o.scale.z *= 1.4; } });
  // ---- an elbow spur from the Dragon Knight on ----
  if (stage >= 2) for (const a of rig.arms) { const sp = put(hornGeo(H * 0.06, H * 0.008, 0.5), hornM, a.elbow, 0, H * 0.005, -H * 0.018); sp.rotation.x = -2.4; }
  // ---- the head: a dragon's, on a neck that rises forward ----
  const hs = rig.headR * 0.95;
  const Hd = buildHead({
    hs, skin: m.skin, horn: hornM, tip: clawM, blank: true, horns: [2, 2, 4, 6, 8, 8][stage], snout: 0.72 + stage * 0.05,
    frill: stage >= 3, crown: ancient, hornStyle, hornSize: [0.3, 0.6, 0.8, 0.95, 1.05, 1.15][stage],
  });
  Hd.head.position.set(0, -rig.headR * 0.15, -rig.headR * 0.55);
  rig.head.add(Hd.head);
  rig.mouth = Hd.mouth;
  rig.neck.rotation.x = 0.32; rig.head.rotation.x = -0.36; // (the neck leans forward, the head stays level)
  // a thicker neck with belly plates down the throat
  const nk = put(loft(H * 0.11, (k) => { const r = H * 0.036 * P.bulk * (1 - k * 0.2) * capped(k, 0.15, 0.15); return [r, r * 1.1]; }, 10, 14), m.skin, rig.neck, 0, -H * 0.02, 0);
  nk.rotation.x = -Math.PI / 2;
  const th = put(loft(H * 0.1, (k) => { const r = H * 0.03 * P.bulk * (1 - k * 0.2) * capped(k, 0.2, 0.2); return [r * 0.85, r * 0.8, -r * 0.45]; }, 8, 12), m.belly, rig.neck, 0, -H * 0.015, H * 0.012);
  th.rotation.x = -Math.PI / 2 - 0.1;
  // ---- spines down the back ----
  const spines = [0, 4, 6, 8, 9, 10][stage];
  const spineGeo = new THREE.ConeGeometry(1, 1, 6);
  for (let i = 0; i < spines; i++) {
    const k = i / Math.max(1, spines - 1), s = H * 0.03 * (1.1 - Math.abs(k - 0.25) * 0.8);
    const c = put(spineGeo, hornM, rig.spine, 0, rig.torsoLen * (0.95 - k * 0.85), -H * 0.07 * P.bulk * (1 + P.muscle * 0.15) * (1 - 0.25 * Math.abs(k - 0.5)));
    c.scale.set(s * 0.25, s, s * 0.55); c.rotation.x = -0.9;
  }
  // ---- the tail: held off the ground as a counterweight, swaying ----
  const tailLen = H * 0.62 * P.tail, n = 9;
  const tail = new THREE.Group(); tail.position.set(0, -H * 0.02, -H * 0.05); tail.rotation.x = -0.55; rig.hips.add(tail);
  const parts = [];
  let parent = tail;
  for (let i = 0; i < n; i++) {
    const g = new THREE.Group(); if (i) g.position.z = -tailLen / n; g.rotation.x = i ? -0.06 : 0; parent.add(g);
    const r0 = H * 0.058 * P.bulk * (1 - i / (n + 0.5)), r1 = H * 0.058 * P.bulk * (1 - (i + 1) / (n + 0.5));
    const seg = put(loft(tailLen / n * 1.5, (k) => { const r = (r0 + (r1 - r0) * k) * capped(k, 0.12, 0.12); return [r, r]; }, 8, 12), m.skin, g, 0, 0, tailLen / n * 0.25);
    seg.rotation.y = Math.PI;
    if (spines && i % 2 === 0) { const c = put(spineGeo, hornM, g, 0, r0 * 0.9, -tailLen / n * 0.4); c.scale.set(r0 * 0.25, r0 * 0.9, r0 * 0.5); c.rotation.x = 0.7; }
    parts.push(g); parent = g;
  }
  const spade = put(new THREE.ConeGeometry(H * 0.03, H * 0.07, 4), hornM, parent, 0, 0, -tailLen / n - H * 0.03);
  spade.rotation.x = -Math.PI / 2; spade.scale.set(1.4, 1, 0.3);
  tail.userData.parts = parts;
  rig.tail = tail;
  // ---- wings folded down the back like a cloak (spread a little as it moves) ----
  rig.wings = [];
  const S = H * 0.55 * P.wing;
  for (const side of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(side * H * 0.045, rig.torsoLen * 0.86, -H * 0.06 * P.bulk); rig.spine.add(g);
    const inner = new THREE.Group(); inner.scale.x = side; inner.rotation.x = 0.18; g.add(inner);
    const V = (x, y) => new THREE.Vector3(x * S, y * S, 0);
    const elbow = V(0.2, 0.14), wrist = V(0.3, 0.26);
    const tips = [V(0.42, -0.02), V(0.36, -0.36), V(0.26, -0.6), V(0.13, -0.7)];
    const bone = (a, b, r0, r1) => {
      const d = new THREE.Vector3().subVectors(b, a);
      const o = put(new THREE.CylinderGeometry(r1, r0, d.length(), 8), m.skin, inner);
      o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(UP, d.normalize());
    };
    bone(V(0, 0), elbow, S * 0.04, S * 0.03); bone(elbow, wrist, S * 0.03, S * 0.022);
    for (const t of tips) bone(wrist, t, S * 0.015, S * 0.005);
    const thumb = put(hornGeo(S * 0.08, S * 0.014, 0.9), clawM, inner, wrist.x, wrist.y, wrist.z); thumb.rotation.z = -0.4;
    const sh = new THREE.Shape();
    sh.moveTo(0, 0); sh.lineTo(elbow.x, elbow.y); sh.lineTo(wrist.x, wrist.y); sh.lineTo(tips[0].x, tips[0].y);
    for (let i = 1; i < tips.length; i++) { const mid = tips[i - 1].clone().add(tips[i]).multiplyScalar(0.5).lerp(wrist, 0.22); sh.quadraticCurveTo(mid.x, mid.y, tips[i].x, tips[i].y); }
    sh.quadraticCurveTo(S * 0.06, -S * 0.5, S * 0.02, -S * 0.36); sh.lineTo(0, 0);
    const memb = put(new THREE.ShapeGeometry(sh, 8), m.wing, inner, 0, 0, -S * 0.01);
    void memb;
    rig.wings.push(g);
  }
  rig.dragonHead = Hd;
  return rig;
}
const dragonStageClaw = (s) => [0.015, 0.025, 0.035, 0.05, 0.07, 0.09][Math.max(0, Math.min(5, s))];

// Fewer draw calls: under each joint, the still pieces that share a material are joined into one mesh
// (a foot's toes, a wing's bones, a skull's horns). Pieces that move on their own are left alone.
export function joinStill(root, keep = []) {
  const skip = new Set(keep);
  const joints = [];
  root.traverse((o) => joints.push(o));
  for (const j of joints) {
    const groups = new Map();
    for (const c of j.children) {
      if (!c.isMesh || c.isInstancedMesh || c.isSkinnedMesh || c.children.length || skip.has(c) || !c.geometry.index) continue;
      if (!groups.has(c.material)) groups.set(c.material, []);
      groups.get(c.material).push(c);
    }
    for (const [mat, list] of groups) {
      if (list.length < 2) continue;
      let nv = 0, ni = 0;
      for (const c of list) { nv += c.geometry.attributes.position.count; ni += c.geometry.index.count; }
      const withUv = list.every((c) => c.geometry.attributes.uv); // (textured stone keeps its blocks)
      const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), idx = new Uint32Array(ni), uvs = withUv ? new Float32Array(nv * 2) : null;
      const v = new THREE.Vector3(), nm = new THREE.Matrix3();
      let ov = 0, oi = 0;
      for (const c of list) {
        c.updateMatrix();
        nm.getNormalMatrix(c.matrix);
        const g = c.geometry, P = g.attributes.position, N = g.attributes.normal, I = g.index;
        for (let i = 0; i < P.count; i++) {
          v.fromBufferAttribute(P, i).applyMatrix4(c.matrix); pos.set([v.x, v.y, v.z], (ov + i) * 3);
          v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.set([v.x, v.y, v.z], (ov + i) * 3);
          if (uvs) { const U = g.attributes.uv; uvs[(ov + i) * 2] = U.getX(i); uvs[(ov + i) * 2 + 1] = U.getY(i); }
        }
        for (let i = 0; i < I.count; i++) idx[oi + i] = I.getX(i) + ov;
        ov += P.count; oi += I.count;
        j.remove(c);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      if (uvs) g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      g.setIndex(new THREE.BufferAttribute(idx, 1));
      const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = list[0].receiveShadow;
      j.add(m);
    }
  }
}
