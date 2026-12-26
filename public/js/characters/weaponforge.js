// Every weapon in the catalogue drawn as its own piece (Mohammed, 2026-12-01: "each sword is
// different from the other type, with many details"). Before this, 69 weapons shared 17 shapes, so a
// Bronze Sword looked just like an Iron Sword. Each design here is built from real parts: a blade
// with a ground edge that catches the light, fullers, etched runes, a guard, a wrapped grip and a
// pommel; an axe head with its eye, langets and beard; a spear's socket, collar and butt cap.
//
// The model is in the hand's space (gear.js): the grip at the fist, the business end along +z, the
// flat of a blade facing ±y and its edges along ±x. `kit` hands over gear.js's shared materials, so
// a copper or orichalcum piece still draws its steel parts in its own metal, and a smith's inlay
// still fills the fuller.
//
// Every texture is drawn once on a small canvas; every material is shared. gear.js joins the parts
// into a few meshes afterwards, so a detailed weapon costs a handful of draw calls in the hand.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const hasDom = typeof document !== 'undefined';

// ---------- textures ----------
const texCache = new Map();
function canvasTex(key, w, h, draw, { repeat = [1, 1], color = true } = {}) {
  if (!hasDom) return null;
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = 4;
  texCache.set(key, t);
  return t;
}
// turn a part built along +y (a cone, a cylinder) to point along (x, y, z)
const UP = new THREE.Vector3(0, 1, 0);
const point = (o, x, y, z) => { o.quaternion.setFromUnitVectors(UP, new THREE.Vector3(x, y, z).normalize()); return o; };
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// polishing lines along the blade (a blade's face takes it in metres: x across, y along)
const brushed = () => canvasTex('brushed', 64, 256, (g, w, h) => {
  const r = rng(11);
  g.fillStyle = '#e0e0e0'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 160; i++) {
    const x = r() * w, v = 150 + r() * 90;
    g.fillStyle = `rgba(${v | 0},${v | 0},${v | 0},${0.25 + r() * 0.4})`;
    g.fillRect(x, 0, 0.6 + r() * 1.4, h);
  }
}, { repeat: [14, 1.2], color: false });

// folded steel: wavy light and dark layers, as a smith's pattern-welded blade shows them
const damascus = () => canvasTex('damascus', 256, 256, (g, w, h) => {
  const r = rng(5);
  g.fillStyle = '#9aa0a8'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) {
    const y0 = (i / 46) * h * 1.3 - h * 0.15, light = i % 2 ? 210 : 120;
    g.strokeStyle = `rgba(${light},${light + 4},${light + 10},0.75)`;
    g.lineWidth = 2 + r() * 3;
    g.beginPath();
    for (let x = 0; x <= w; x += 6) {
      const y = y0 + Math.sin(x / 23 + i * 0.7) * 7 + Math.sin(x / 9 + i) * 2.5;
      x ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
  }
}, { repeat: [16, 2.4] });

// wood grain running along a haft (u round it, v along it)
const grainTex = () => canvasTex('wgrain', 128, 256, (g, w, h) => {
  const r = rng(23);
  g.fillStyle = '#d0d0d0'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) {
    const x = r() * w, s = 120 + r() * 80;
    g.strokeStyle = `rgba(${s | 0},${(s * 0.9) | 0},${(s * 0.8) | 0},${0.3 + r() * 0.45})`;
    g.lineWidth = 0.6 + r() * 2;
    g.beginPath(); g.moveTo(x, 0);
    for (let y = 0; y <= h; y += 16) g.lineTo(x + Math.sin(y / 30 + i) * 2.2, y);
    g.stroke();
  }
  for (let k = 0; k < 4; k++) { // knots
    const kx = r() * w, ky = r() * h;
    for (let q = 2; q < 10; q += 2) { g.strokeStyle = 'rgba(90,70,50,0.5)'; g.beginPath(); g.ellipse(kx, ky, q * 0.7, q * 1.8, 0, 0, TAU); g.stroke(); }
  }
}, { repeat: [2, 3] });

// rough stone, speckled and pitted
const stoneTex = () => canvasTex('stone', 128, 128, (g, w, h) => {
  const r = rng(31);
  g.fillStyle = '#9a958c'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) {
    const s = 70 + r() * 120;
    g.fillStyle = `rgba(${s | 0},${(s * 0.97) | 0},${(s * 0.92) | 0},${0.25 + r() * 0.5})`;
    g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3);
  }
}, { repeat: [2, 2] });

// a column of etched glyphs (plain geometric marks: no letters, no symbols of any faith), white on
// clear, tinted by its material
function runeTex(seed) {
  return canvasTex(`runes|${seed}`, 32, 512, (g, w, h) => {
    const r = rng(seed * 97 + 3);
    g.clearRect(0, 0, w, h);
    g.strokeStyle = '#ffffff'; g.lineWidth = 2.4; g.lineCap = 'round';
    for (let y = 10; y < h - 24; y += 26) {
      const cx = w / 2;
      g.beginPath();
      g.moveTo(cx, y); g.lineTo(cx, y + 18); // the stem every mark hangs from
      const kind = Math.floor(r() * 6);
      if (kind === 0) { g.moveTo(cx, y + 4); g.lineTo(cx + 8, y + 10); }
      else if (kind === 1) { g.moveTo(cx - 8, y + 2); g.lineTo(cx, y + 9); g.lineTo(cx + 8, y + 2); }
      else if (kind === 2) { g.moveTo(cx, y + 9); g.lineTo(cx - 8, y + 16); g.moveTo(cx, y + 3); g.lineTo(cx + 7, y + 8); }
      else if (kind === 3) { g.moveTo(cx - 7, y + 18); g.lineTo(cx, y + 11); g.lineTo(cx + 7, y + 18); }
      else if (kind === 4) { g.moveTo(cx, y + 2); g.lineTo(cx + 7, y + 7); g.lineTo(cx, y + 12); }
      else { g.moveTo(cx - 6, y + 6); g.lineTo(cx + 6, y + 12); g.moveTo(cx + 6, y + 6); g.lineTo(cx - 6, y + 12); }
      g.stroke();
    }
  }, { repeat: [1, 1] });
}

// ---------- the forge ----------
export function forgeWeapon(id, plus, kit) {
  const design = DESIGNS[id];
  if (!design) return null;
  const g = new THREE.Group();
  design(new Smith(g, plus, kit));
  if (plus >= 7) g.add(kit.mesh(new THREE.SphereGeometry(0.03, 8, 6), kit.glow('#ffd76a', 2), (o) => { o.position.z = 0.02; }));
  return g;
}
export const hasDesign = (id) => !!DESIGNS[id];
export const designIds = () => Object.keys(DESIGNS);

// The smith's tools: each call adds a part to the weapon. Measurements are in metres.
class Smith {
  constructor(g, plus, kit) { this.g = g; this.plus = plus; this.kit = kit; }
  add(...o) { this.g.add(...o); return o[0]; }
  m(geo, mat, fn) { return this.add(this.kit.mesh(geo, mat, fn)); }

  // materials
  metal(name, edgeOf = false) { return this.kit.metal(name, edgeOf ? this.plus : 0); }
  glow(c, s = 2) { return this.kit.glow(c, s); }
  own(key, props) { return this.kit.mat(key, null, props); }
  // the flat of a blade: its metal with polishing lines, or folded-steel layers
  face(name, { pattern = 'brushed', tint = null } = {}) {
    const base = this.kit.metal(name, this.plus);
    if (!hasDom) return base;
    const key = `face|${base.uuid}|${pattern}|${tint || ''}`;
    return this.own(key, {
      color: tint ? new THREE.Color(tint) : base.color.clone(), metalness: base.metalness, roughness: Math.min(1, Math.max(0.42, base.roughness + 0.22)),
      roughnessMap: pattern === 'brushed' ? brushed() : null, map: pattern === 'damascus' ? damascus() : null,
      emissive: base.emissive, emissiveIntensity: base.emissiveIntensity,
    });
  }
  // the ground edge: the same metal, polished brighter
  edge(name, color = null) {
    const base = this.kit.metal(name, this.plus);
    const c = color ? new THREE.Color(color) : base.color.clone().lerp(new THREE.Color('#ffffff'), 0.28);
    return this.own(`edge|${c.getHexString()}|${base.metalness}`, { color: c, metalness: Math.max(0.6, base.metalness), roughness: Math.max(0.05, base.roughness * 0.45) });
  }
  wood(color = '#6b4a2e', rough = 0.75) {
    return this.own(`wood|${color}|${rough}`, { color, roughness: rough, metalness: 0, map: grainTex() });
  }
  stone(color = '#8d877c') { return this.own(`stone|${color}`, { color, roughness: 0.95, metalness: 0, map: stoneTex() }); }

  // A blade: `shape(t)` gives its left and right half-widths and how far its middle has moved
  // across at t (0 at the guard, 1 at the point). It is extruded with a flat chamfer all round, so
  // the edge is a separate, brighter band (the material pair [face, edge]).
  blade(len, shape, { face, edge, thick = 0.0055, bevel = 0.0045, at = 0, steps = 30 } = {}) {
    const left = [], right = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, s = shape(t);
      const l = Math.max(0.0004, s.l - bevel), r = Math.max(0.0004, s.r - bevel);
      left.push([s.c - l, t * len]);
      right.push([s.c + r, t * len]);
    }
    const sh = new THREE.Shape();
    sh.moveTo(...left[0]);
    for (const p of left.slice(1)) sh.lineTo(...p);
    for (const p of right.reverse()) sh.lineTo(...p);
    const depth = thick * 0.35;
    const geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: thick, bevelSize: bevel, bevelSegments: 1, curveSegments: 4 });
    geo.translate(0, 0, -depth / 2);
    const o = this.m(geo, [face, edge], (q) => { q.rotation.x = Math.PI / 2; q.position.z = at; });
    o.userData.faceAt = depth / 2 + thick; // how far each flat face sits from the middle
    o.userData.blade = true; // (a forged copy's own shape is laid on it: bladeshape.js)
    this.last = { len, shape, at }; // (strips and runes laid on it follow its curve)
    return o;
  }
  // where the middle of the last blade is across (x) at z along it
  centreAt(z) {
    const b = this.last;
    if (!b) return 0;
    return b.shape(Math.min(1, Math.max(0, (z - b.at) / b.len))).c;
  }
  // a flat ribbon from z = from to `to`, `width` across, following the blade's middle (+ `x`),
  // facing +y (side 1) or -y (side -1), u across it and v along it
  ribbon(from, to, width, x, y, side) {
    const n = 18, pos = [], uv = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const z = from + (to - from) * (i / n), cx = this.centreAt(z) + x;
      pos.push(cx - width / 2, y, z, cx + width / 2, y, z);
      uv.push(0, i / n, 1, i / n);
      if (i < n) { const a = i * 2, b = a + 1, c = a + 2, d = a + 3; idx.push(...(side > 0 ? [a, c, b, b, c, d] : [a, b, c, b, d, c])); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }
  // a strip lying on both flats of a blade (a fuller, a line of inlay, a glowing seam)
  strip(from, to, width, mat, { faceAt = 0.006, x = 0, raise = 0.0004 } = {}) {
    for (const side of [-1, 1]) this.m(this.ribbon(from, to, width, x, side * (faceAt + raise), side), mat);
  }
  fuller(from, to, width, faceAt) { this.strip(from, to, width, this.kit.fullerMat(), { faceAt, raise: 0.0001 }); }
  // etched glyphs down both flats, glowing in `color`
  runes(from, to, width, color, faceAt, seed = 1, strength = 1.8) {
    const tex = runeTex(seed);
    // a soft glow under the glyphs, so a runed blade reads as one even in a small picture
    this.strip(from, to, width * 0.45, this.own(`runeglow|${color}`, { color, emissive: color, emissiveIntensity: strength * 0.5, transparent: true, opacity: 0.55, depthWrite: false, roughness: 0.5 }), { faceAt, raise: 0.0003 });
    const mat = this.own(`runes|${seed}|${color}|${strength}`, { color: '#000000', emissive: color, emissiveIntensity: strength, emissiveMap: tex, alphaMap: tex, transparent: true, depthWrite: false, roughness: 0.4, metalness: 0 });
    for (const side of [-1, 1]) this.m(this.ribbon(from, to, width, 0, side * (faceAt + 0.0007), side), mat);
  }

  // ---- hilts ----
  // a wrapped grip from z = -len to 0: leather in a spiral, cord, silver wire or bare wood
  grip(len, r, kind = 'leather', color = null) {
    if (kind === 'wire') {
      const n = Math.round(len / 0.006), pts = [];
      for (let i = 0; i <= n; i++) pts.push(new THREE.Vector2(r * (i % 2 ? 1.06 : 0.97), (i / n) * len));
      return this.m(new THREE.LatheGeometry(pts, 12), this.metal(color || 'steel'), (o) => { o.rotation.x = Math.PI / 2; o.position.z = -len; });
    }
    if (kind === 'cord') {
      const mat = this.own(`cord|${color || '#2a1c14'}`, { color: color || '#2a1c14', roughness: 0.95 });
      this.m(new THREE.CylinderGeometry(r * 0.92, r * 0.92, len, 10), mat, (o) => { o.rotation.x = Math.PI / 2; o.position.z = -len / 2; });
      for (let z = -len + 0.012; z < -0.006; z += 0.022) {
        for (const s of [-1, 1]) this.m(new THREE.BoxGeometry(r * 1.9, r * 0.5, 0.008), mat, (o) => { o.position.z = z; o.rotation.z = s * 0.7; o.position.y = s * r * 0.3; });
      }
      return null;
    }
    if (kind === 'wood' || kind === 'bone') {
      const mat = kind === 'wood' ? this.wood(color || '#4a3220') : this.metal('bone');
      const pts = [];
      for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector2(r * (1.04 - 0.1 * Math.sin(t * Math.PI)), t * len)); }
      return this.m(new THREE.LatheGeometry(pts, 12), mat, (o) => { o.rotation.x = Math.PI / 2; o.position.z = -len; });
    }
    const mat = color ? this.own(`leather|${color}`, { color, roughness: 0.82 }) : this.metal('leather');
    return this.add(this.kit.grip(len, r, mat));
  }
  // the pommel at z
  pommel(z, kind, r, mat, gem = null) {
    const m = (geo, fn) => this.m(geo, mat, (o) => { o.position.z = z; fn?.(o); });
    switch (kind) {
      case 'wheel':
        m(new THREE.CylinderGeometry(r, r, r * 0.55, 20), (o) => { o.rotation.z = Math.PI / 2; });
        m(new THREE.CylinderGeometry(r * 0.45, r * 0.45, r * 0.75, 12), (o) => { o.rotation.z = Math.PI / 2; });
        break;
      case 'scent': {
        const pts = [[0.0001, -r * 1.3], [r * 0.5, -r * 1.15], [r * 0.9, -r * 0.5], [r * 0.75, r * 0.2], [r * 0.4, r * 0.6], [r * 0.45, r * 0.8], [0.0001, r * 0.85]];
        m(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 16), (o) => { o.rotation.x = Math.PI / 2; });
        break;
      }
      case 'cap': m(new THREE.CylinderGeometry(r, r * 0.8, r * 0.7, 14), (o) => { o.rotation.x = Math.PI / 2; }); break;
      case 'ring': m(new THREE.TorusGeometry(r, r * 0.28, 8, 20), (o) => { o.rotation.y = Math.PI / 2; o.position.z = z - r * 0.9; }); break;
      case 'spike': m(new THREE.ConeGeometry(r * 0.7, r * 3, 6), (o) => { o.rotation.x = -Math.PI / 2; o.position.z = z - r; }); break;
      case 'disc': m(new THREE.CylinderGeometry(r, r, r * 0.3, 20), (o) => { o.rotation.x = Math.PI / 2; }); break;
      case 'facet': m(new THREE.OctahedronGeometry(r, 0), (o) => { o.scale.set(1, 1, 1.4); }); break;
      default: m(new THREE.SphereGeometry(r, 16, 12), (o) => { o.scale.z = 0.8; });
    }
    if (gem) this.m(new THREE.OctahedronGeometry(r * 0.42, 0), this.glow(gem, 1.6), (o) => { o.position.set(0, kind === 'wheel' ? r * 0.3 : r * 0.55, z); o.scale.set(1, 0.5, 1); });
  }
  // the guard at z = 0
  guard(kind, w, mat, { droop = 0.03, gem = null, thick = 0.022 } = {}) {
    const g = this.g;
    switch (kind) {
      case 'quillon': { // arms curving towards the blade, with round ends
        const pts = [];
        for (let i = 0; i <= 10; i++) { const k = i / 10 * 2 - 1; pts.push(new THREE.Vector3(k * w / 2, 0, droop * k * k)); }
        this.m(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, thick * 0.42, 8), mat);
        for (const s of [-1, 1]) this.m(new THREE.SphereGeometry(thick * 0.7, 10, 8), mat, (o) => { o.position.set(s * w / 2, 0, droop); });
        this.m(new THREE.BoxGeometry(thick * 1.8, thick * 1.2, thick * 1.6), mat);
        break;
      }
      case 'disc': this.m(new THREE.CylinderGeometry(w / 2, w / 2, thick * 0.55, 24), mat, (o) => { o.rotation.x = Math.PI / 2; }); break;
      case 'wings': { // swept up towards the point, each a little blade of its own
        for (const s of [-1, 1]) {
          const sh = new THREE.Shape();
          // a horn-shaped arm: out along the bottom, curling up towards the point at its end
          sh.moveTo(0, -0.011); sh.lineTo(w * 0.44, -0.006 + droop * 0.2); sh.quadraticCurveTo(w * 0.53, droop * 0.4, w * 0.5, droop * 1.5);
          sh.quadraticCurveTo(w * 0.46, droop * 0.55, w * 0.4, droop * 0.3 + 0.008); sh.lineTo(0, 0.011);
          const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 1 });
          geo.translate(0, 0, -0.003);
          this.m(geo, mat, (o) => { o.rotation.x = Math.PI / 2; o.scale.x = s; });
        }
        this.m(new THREE.BoxGeometry(thick * 2, thick * 1.3, thick * 1.5), mat);
        break;
      }
      case 'kris': { // the wide, one-sided collar of a kris
        const sh = new THREE.Shape();
        sh.moveTo(-w * 0.35, -0.008); sh.lineTo(w * 0.6, -0.008); sh.quadraticCurveTo(w * 0.7, 0.01, w * 0.45, 0.02); sh.lineTo(-w * 0.25, 0.014); sh.quadraticCurveTo(-w * 0.42, 0.012, -w * 0.35, -0.008);
        const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.002, bevelSegments: 1 });
        geo.translate(0, 0, -0.004);
        this.m(geo, mat, (o) => { o.rotation.x = Math.PI / 2; });
        break;
      }
      case 'fangs': // two curved points reaching forward
        for (const s of [-1, 1]) this.m(new THREE.ConeGeometry(thick * 0.8, w * 0.55, 7), mat, (o) => { o.position.set(s * w * 0.32, 0, w * 0.12); point(o, s * 0.5, 0, 1); });
        this.m(new THREE.BoxGeometry(w * 0.6, thick, thick * 1.4), mat);
        break;
      case 'bolster': this.m(new THREE.BoxGeometry(w, thick * 0.9, thick * 1.3), mat); break;
      default: { // a straight cross with flared ends
        this.m(new THREE.BoxGeometry(w, thick, thick * 1.3), mat);
        for (const s of [-1, 1]) this.m(new THREE.CylinderGeometry(thick * 0.75, thick * 0.55, thick * 1.4, 8), mat, (o) => { o.position.x = s * (w / 2 + thick * 0.2); o.rotation.z = Math.PI / 2; });
      }
    }
    if (gem) this.m(new THREE.OctahedronGeometry(thick * 0.85, 0), this.glow(gem, 1.4), (o) => { o.position.set(0, thick * 0.55, 0); o.scale.set(1, 0.5, 1.3); });
    return g;
  }
  // a little rivet head on both sides of a part at (x, z)
  rivets(points, r, mat, faceAt = 0.012) {
    for (const [x, z] of points) for (const s of [-1, 1]) this.m(new THREE.SphereGeometry(r, 8, 6), mat, (o) => { o.position.set(x, s * faceAt, z); o.scale.y = 0.5; });
  }

  // ---- hafted weapons ----
  // a haft from z = from to from + len, with its grain, optionally wrapped where it is held
  haft(len, r, mat, from = -0.15) {
    return this.m(new THREE.CylinderGeometry(r * 0.92, r, len, 12), mat, (o) => { o.rotation.x = Math.PI / 2; o.position.z = from + len / 2; });
  }
  band(z, r, mat, h = 0.02) { return this.m(new THREE.CylinderGeometry(r, r, h, 14), mat, (o) => { o.rotation.x = Math.PI / 2; o.position.z = z; }); }
  ferrule(z, r, mat) { this.band(z + 0.015, r, mat, 0.03); this.m(new THREE.ConeGeometry(r, 0.05, 10), mat, (o) => { o.rotation.x = -Math.PI / 2; o.position.z = z - 0.024; }); }
  // An axe head at z on the haft: `outline` is its profile as [x out from the haft, y along it]
  // points in units of `size`, from the bottom of the eye round the edge to the top. The edge runs
  // through the points flagged with a third value of 1.
  axe(z, size, outline, face, edge, { double = false, poll = null, spike = 0, langets = 0.12, eyeMat = null } = {}) {
    const head = new THREE.Group();
    const sh = new THREE.Shape();
    sh.moveTo(outline[0][0] * size, outline[0][1] * size);
    for (const p of outline.slice(1)) {
      if (p.length === 4) sh.quadraticCurveTo(p[0] * size, p[1] * size, p[2] * size, p[3] * size);
      else sh.lineTo(p[0] * size, p[1] * size);
    }
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.011, bevelSize: 0.009, bevelSegments: 1, curveSegments: 10 });
    geo.translate(0, 0, -0.004);
    for (const side of double ? [1, -1] : [1]) head.add(this.kit.mesh(geo, [face, edge], (o) => { o.rotation.x = Math.PI / 2; o.scale.x = side; }));
    const eye = eyeMat || face;
    head.add(this.kit.mesh(new THREE.BoxGeometry(0.052, 0.05, size * 0.42), eye));
    if (poll === 'hammer') head.add(this.kit.mesh(new THREE.BoxGeometry(0.07, 0.055, size * 0.3), eye, (o) => { o.position.x = -0.05; }));
    else if (poll === 'spike') head.add(this.kit.mesh(new THREE.ConeGeometry(0.022, size * 0.55, 4), eye, (o) => { o.rotation.z = Math.PI / 2; o.position.x = -0.03 - size * 0.27; }));
    else if (!double) head.add(this.kit.mesh(new THREE.BoxGeometry(0.035, 0.042, size * 0.2), eye, (o) => { o.position.x = -0.04; }));
    head.position.z = z;
    head.rotation.z = -Math.PI / 2; // (the edge leads the swing, as in gear.js)
    this.add(head);
    if (langets) for (const s of [-1, 1]) this.m(new THREE.BoxGeometry(0.008, 0.006, langets), eye, (o) => { o.position.set(0, s * 0.02, z - size * 0.2 - langets / 2); });
    if (spike) this.m(new THREE.ConeGeometry(0.018, spike, 6), edge, (o) => { o.rotation.x = Math.PI / 2; o.position.z = z + size * 0.21 + spike / 2; });
    return head;
  }
  // a spear's socket: a tapering cone over the haft's end, with a collar
  socket(z, len, r, mat) {
    this.m(new THREE.CylinderGeometry(r * 0.75, r * 1.15, len, 12), mat, (o) => { o.rotation.x = Math.PI / 2; o.position.z = z - len / 2; });
    this.band(z - len + 0.006, r * 1.3, mat, 0.012);
  }
}

// ---------- blade shapes: (t) => { l, r, c } ----------
// a straight blade that narrows slowly and then runs to a point over the last `tip`
const straight = (w, { taper = 0.78, tip = 0.14, belly = 1.25 } = {}) => (t) => {
  const s = 1 - tip;
  const h = t <= s ? (w / 2) * (1 - (1 - taper) * (t / s)) : (w / 2) * taper * (1 - Math.pow((t - s) / tip, belly));
  return { l: h, r: h, c: 0 };
};
// a leaf: waisted near the hilt, swelling past the middle, a long point
const leaf = (w, { waist = 0.72, swell = 0.62 } = {}) => (t) => {
  const h = t < 0.86 ? (w / 2) * (waist + (1 - waist) * Math.sin(Math.min(1, t / swell) * Math.PI / 2) - (t > swell ? (t - swell) * 0.6 : 0)) : 0;
  const tipH = (w / 2) * (waist + (1 - waist) - (0.86 - swell) * 0.6);
  return { l: t < 0.86 ? h : tipH * (1 - Math.pow((t - 0.86) / 0.14, 1.1)), r: t < 0.86 ? h : tipH * (1 - Math.pow((t - 0.86) / 0.14, 1.1)), c: 0 };
};
// a needle: a thin triangle
const needle = (w) => (t) => ({ l: (w / 2) * (1 - t) ** 0.9, r: (w / 2) * (1 - t) ** 0.9, c: 0 });
// a single-edged blade (the edge on -x), curving towards +x by `curve` at the point, a spine on +x;
// `clip` cuts the spine down to the point over the last part (a clipped point)
const sabre = (w, { curve = 0.06, tip = 0.22, clip = 0, spine = 0.18, grow = 0 } = {}) => (t) => {
  const s = 1 - tip;
  const base = (w / 2) * (1 + grow * t);
  const k = t <= s ? 1 : 1 - Math.pow((t - s) / tip, 1.15);
  const c = curve * t * t;
  const l = base * (t <= s ? 1 : k);
  let r = base * spine;
  if (clip && t > 1 - clip) r = r - (base * (1 + spine)) * ((t - (1 - clip)) / clip) * 0.9;
  return { l, r: Math.max(0.0005, t <= s ? r : r * k), c };
};
// a wide slab with a squared, slanted end (a cleaver)
const cleaver = (w, { slant = 0.2 } = {}) => (t) => {
  const h = w / 2 * (0.85 + 0.2 * t);
  const cut = t > 1 - slant ? (t - (1 - slant)) / slant : 0;
  return { l: Math.max(0.001, h * (1 - cut * 1.0)), r: Math.max(0.001, h * 0.55 * (1 - cut * 0.25)), c: -h * 0.15 };
};
// a wavy blade: its middle swings side to side `waves` times
const wavy = (inner, waves, amp) => (t) => { const s = inner(t); return { ...s, c: s.c + Math.sin(t * waves * TAU) * amp * (1 - t * 0.6) }; };
// teeth along one edge (+x side)
const saw = (inner, teeth, depth, from = 0.08, to = 0.8) => (t) => {
  const s = inner(t);
  if (t < from || t > to) return s;
  const f = ((t - from) / (to - from)) * teeth % 1;
  return { ...s, r: s.r + depth * f };
};
// a blade that flames out in waves on both edges (a flamberge)
const flame = (inner, waves, depth) => (t) => { const s = inner(t), k = Math.abs(Math.sin(t * waves * Math.PI)) * depth * (1 - t); return { ...s, l: s.l + k, r: s.r + k }; };

// ---------- axe outlines (x out, y along; [x, y] a line, [cx, cy, x, y] a curve) ----------
const AXES = {
  hatchet: [[0, -0.16], [0.42, -0.22], [0.58, -0.36], [0.74, 0, 0.58, 0.34], [0.42, 0.2], [0, 0.16]],
  bearded: [[0, -0.14], [0.24, -0.16], [0.34, -0.36], [0.5, -0.62], [0.78, -0.2, 0.62, 0.32], [0.38, 0.2], [0, 0.15]],
  crescent: [[0, -0.15], [0.3, -0.32], [0.55, -0.62], [0.86, 0, 0.55, 0.62], [0.3, 0.32], [0, 0.15]],
  broad: [[0, -0.15], [0.35, -0.25], [0.58, -0.5], [0.82, 0, 0.58, 0.45], [0.35, 0.22], [0, 0.15]],
  slab: [[0, -0.2], [0.68, -0.32], [0.74, -0.32], [0.78, 0.06, 0.72, 0.46], [0, 0.32]],
  claw: [[0, -0.12], [0.3, -0.14], [0.55, -0.42], [0.68, -0.62], [0.62, -0.32, 0.66, 0.05], [0.6, 0.28, 0.4, 0.2], [0, 0.14]],
  fang: [[0, -0.15], [0.28, -0.3], [0.42, -0.44], [0.48, -0.36], [0.56, -0.58], [0.88, 0, 0.56, 0.58], [0.48, 0.36], [0.42, 0.44], [0.28, 0.3], [0, 0.15]],
};

// ---------- the designs ----------
// Each takes the smith and builds the piece. Grouped by kind; the notes say what makes each one
// itself, so the next person to touch it keeps that.
const DESIGNS = {
  // ===== swords =====
  // a Bronze-Age leaf blade beaten from copper: no cross, a riveted shoulder and a wheel pommel
  copper_sword(s) {
    const f = s.face('copper'), e = s.edge('copper');
    const b = s.blade(0.66, leaf(0.062, { waist: 0.62 }), { face: f, edge: e });
    s.strip(0.02, 0.5, 0.004, s.metal('dark'), { faceAt: b.userData.faceAt });
    s.guard('bolster', 0.08, s.metal('copper'), { thick: 0.024 });
    s.rivets([[-0.022, 0.006], [0.022, 0.006]], 0.005, s.metal('copper'), 0.013);
    s.grip(0.13, 0.016, 'cord', '#5a3a22');
    s.pommel(-0.14, 'wheel', 0.026, s.metal('copper'));
  },
  // a soldier's old blade gone brown: pitted, notched, its point snapped off
  rusty_sword(s) {
    const rust = s.face('rust', { pattern: 'brushed' }), e = s.edge('rust', '#a07050');
    s.blade(0.66, (t) => { const h = (0.054 / 2) * (1 - 0.1 * t); const k = t > 0.94 ? 1 - (t - 0.94) / 0.06 * 0.55 : 1; return { l: h * k + (Math.sin(t * 61) > 0.85 ? -0.004 : 0), r: h * (t > 0.97 ? 0.3 : 1) + (Math.sin(t * 47) > 0.9 ? -0.004 : 0), c: 0 }; }, { face: rust, edge: e });
    s.guard('cross', 0.15, s.metal('iron'), { thick: 0.02 });
    s.grip(0.15, 0.017, 'leather', '#2e2018');
    s.pommel(-0.16, 'ball', 0.024, s.metal('rust'));
  },
  // a smith's first good sword: bronze, a leaf blade with a strong midrib, a flat crescent pommel
  bronze_sword(s) {
    const bronze = s.own('bronze', { color: '#b88a44', metalness: 1, roughness: 0.32 });
    const f = s.face('copper', { tint: '#c89650' }), e = s.edge('copper', '#f0c27a');
    const b = s.blade(0.74, leaf(0.06, { waist: 0.7, swell: 0.55 }), { face: f, edge: e });
    s.strip(0.01, 0.62, 0.006, bronze, { faceAt: b.userData.faceAt, raise: 0.0012 });
    s.guard('quillon', 0.12, bronze, { droop: -0.02, thick: 0.02 });
    s.grip(0.15, 0.017, 'cord', '#3a2618');
    s.m(new THREE.CylinderGeometry(0.038, 0.038, 0.014, 20, 1, false, 0, Math.PI), bronze, (o) => { o.rotation.set(0, 0, Math.PI / 2); o.position.z = -0.16; });
  },
  // the arming sword every guard carries: straight cross, one long fuller, a round pommel
  iron_sword(s) {
    const b = s.blade(0.8, straight(0.054), { face: s.face('iron'), edge: s.edge('iron') });
    s.fuller(0.04, 0.56, 0.012, b.userData.faceAt);
    s.guard('cross', 0.2, s.metal('iron'));
    s.grip(0.17, 0.017, 'leather');
    s.pommel(-0.18, 'ball', 0.026, s.metal('iron'));
  },
  // folded until it rings: the folds show as waves down the blade; a wheel pommel and wire grip
  tempered_sword(s) {
    const b = s.blade(0.86, straight(0.052, { taper: 0.72 }), { face: s.face('steel', { pattern: 'damascus' }), edge: s.edge('steel') });
    s.fuller(0.03, 0.52, 0.01, b.userData.faceAt);
    s.guard('cross', 0.22, s.metal('dark'), { thick: 0.02 });
    s.grip(0.18, 0.017, 'wire', 'iron');
    s.pommel(-0.19, 'wheel', 0.03, s.metal('dark'));
  },
  // a hand-and-a-half longsword: curved quillons, a long grip, a pear (scent-stopper) pommel
  steel_sword(s) {
    const b = s.blade(0.94, straight(0.05, { taper: 0.7, tip: 0.16 }), { face: s.face('steel'), edge: s.edge('steel') });
    s.fuller(0.03, 0.64, 0.012, b.userData.faceAt);
    s.guard('quillon', 0.25, s.metal('steel'), { droop: 0.04 });
    s.grip(0.23, 0.017, 'leather', '#3a2418');
    s.band(-0.006, 0.02, s.metal('steel'), 0.012);
    s.pommel(-0.255, 'scent', 0.026, s.metal('steel'));
  },
  // steel etched with sharpening runes that glow blue down the fuller
  runed_sword(s) {
    const b = s.blade(0.92, straight(0.054, { taper: 0.72 }), { face: s.face('steel'), edge: s.edge('steel') });
    s.fuller(0.03, 0.66, 0.014, b.userData.faceAt);
    s.runes(0.06, 0.62, 0.012, '#4ab8ff', b.userData.faceAt, 3);
    s.guard('quillon', 0.24, s.metal('dark'), { droop: 0.025, gem: '#4ab8ff' });
    s.grip(0.21, 0.018, 'wire', 'steel');
    s.pommel(-0.23, 'disc', 0.03, s.metal('dark'), '#4ab8ff');
  },
  // the knights' blade: broad, a gilded winged guard with a sapphire, a gold scent-stopper
  knight_blade(s) {
    const b = s.blade(1.0, straight(0.064, { taper: 0.8, tip: 0.12 }), { face: s.face('steel'), edge: s.edge('steel') });
    s.fuller(0.03, 0.7, 0.016, b.userData.faceAt);
    s.guard('wings', 0.3, s.metal('gold'), { droop: 0.05, gem: '#3a8cff' });
    s.grip(0.22, 0.018, 'wire', 'gold');
    s.pommel(-0.24, 'scent', 0.03, s.metal('gold'));
    s.m(new THREE.OctahedronGeometry(0.014, 0), s.glow('#3a8cff', 1.5), (o) => { o.position.set(0, 0.022, -0.235); o.scale.set(1, 0.6, 1); });
  },
  // a wide war sword whose runes drink: red runes, a black winged guard, a spiked pommel
  runeblade(s) {
    const b = s.blade(1.02, straight(0.07, { taper: 0.75, tip: 0.13 }), { face: s.face('dark', { pattern: 'damascus' }), edge: s.edge('steel') });
    s.runes(0.05, 0.78, 0.016, '#ff3a4a', b.userData.faceAt, 7, 2.2);
    s.guard('wings', 0.28, s.metal('dark'), { droop: 0.04, gem: '#ff3a4a' });
    s.grip(0.22, 0.019, 'leather', '#1e1414');
    s.pommel(-0.235, 'spike', 0.026, s.metal('dark'));
  },
  // a steel core with an edge of real diamond: the edge is clear and glints; a cut-gem pommel
  diamond_edge(s) {
    const core = s.face('steel'), clear = s.own('diamondEdge', { color: '#eaf8ff', metalness: 0.15, roughness: 0.02, transparent: true, opacity: 0.75, emissive: '#6ac8ff', emissiveIntensity: 0.25 });
    const b = s.blade(0.98, straight(0.058, { taper: 0.82 }), { face: core, edge: clear, bevel: 0.009 });
    s.fuller(0.03, 0.7, 0.012, b.userData.faceAt);
    s.guard('quillon', 0.24, s.metal('steel'), { droop: 0.02, gem: '#bfe8ff' });
    s.grip(0.21, 0.018, 'wire', 'steel');
    s.pommel(-0.24, 'facet', 0.03, clear);
  },
  // orichalcum flames out in waves like fire along both edges
  orichalcum_blade(s) {
    const b = s.blade(1.04, flame(straight(0.05, { taper: 0.85 }), 9, 0.008), { face: s.face('orichalcum'), edge: s.edge('orichalcum', '#ffc070') });
    s.runes(0.08, 0.7, 0.012, '#ff8a2a', b.userData.faceAt, 11, 1.6);
    s.guard('wings', 0.28, s.metal('gold'), { droop: 0.05, gem: '#ff7a1a' });
    s.grip(0.22, 0.019, 'wire', 'gold');
    s.pommel(-0.245, 'facet', 0.028, s.metal('orichalcum'));
  },
  // carved whole from an ancient bone: a curved, saw-backed blade with a red seam of old fire
  dragonbone_sword(s) {
    const bone = s.own('oldbone', { color: '#e2d6b8', roughness: 0.5, metalness: 0 });
    const b = s.blade(1.1, saw(sabre(0.12, { curve: 0.08, tip: 0.2, spine: 0.55 }), 9, 0.012, 0.1, 0.75), { face: bone, edge: s.own('boneEdge', { color: '#fff6e0', roughness: 0.3 }), thick: 0.009, bevel: 0.006 });
    s.strip(0.05, 0.85, 0.006, s.glow('#ff4a2a', 1.6), { faceAt: b.userData.faceAt, x: 0.01 });
    s.guard('fangs', 0.16, bone, { thick: 0.024 });
    s.grip(0.24, 0.02, 'leather', '#3a2418');
    s.pommel(-0.26, 'ball', 0.032, bone);
  },
  // quenched in dragon fire: black glass-like steel, glowing cracks, a fang guard
  emberfang(s) {
    const black = s.own('obsidianSteel', { color: '#1c1816', metalness: 0.7, roughness: 0.25 });
    const b = s.blade(1.0, sabre(0.075, { curve: 0.1, tip: 0.24, spine: 0.3, clip: 0.18 }), { face: black, edge: s.edge('dark', '#ff7a3a') });
    s.runes(0.05, 0.8, 0.02, '#ff5a1a', b.userData.faceAt, 13, 2.4);
    s.guard('fangs', 0.15, s.metal('dark'), { thick: 0.022, gem: '#ff5a1a' });
    s.grip(0.22, 0.019, 'leather', '#2a1410');
    s.pommel(-0.235, 'spike', 0.024, s.metal('dark'));
  },
  // more slab than sword: a wide cleaver with a hanging hole and a plain wooden grip
  crude_cleaver(s) {
    const b = s.blade(0.74, cleaver(0.11, { slant: 0.22 }), { face: s.face('iron'), edge: s.edge('iron'), thick: 0.007 });
    s.m(new THREE.TorusGeometry(0.012, 0.004, 6, 14), s.metal('dark'), (o) => { o.rotation.x = Math.PI / 2; o.position.set(-0.015, 0, 0.62); });
    s.rivets([[-0.01, 0.03], [0.01, 0.06]], 0.006, s.metal('dark'), b.userData.faceAt);
    s.guard('bolster', 0.07, s.metal('dark'), { thick: 0.026 });
    s.grip(0.18, 0.02, 'wood', '#4a3220');
    s.pommel(-0.19, 'cap', 0.022, s.metal('iron'));
  },
  // teeth all down one edge
  serrated_fang(s) {
    const b = s.blade(0.9, saw(straight(0.058, { taper: 0.8 }), 14, 0.012), { face: s.face('steel'), edge: s.edge('steel') });
    s.fuller(0.03, 0.5, 0.01, b.userData.faceAt);
    s.guard('fangs', 0.14, s.metal('dark'), { thick: 0.02 });
    s.grip(0.2, 0.018, 'cord', '#3a2a1a');
    s.pommel(-0.21, 'spike', 0.022, s.metal('dark'));
  },
  // a warlord's broad curved blade, gold-chased, with a spiked guard and a red stone
  warlord_fang(s) {
    const b = s.blade(1.0, sabre(0.09, { curve: 0.12, tip: 0.2, spine: 0.35, grow: 0.25 }), { face: s.face('dark'), edge: s.edge('steel') });
    s.strip(0.04, 0.7, 0.004, s.metal('gold'), { faceAt: b.userData.faceAt, x: 0.022 });
    s.guard('fangs', 0.2, s.metal('gold'), { thick: 0.024, gem: '#d0283a' });
    s.grip(0.22, 0.02, 'wire', 'gold');
    s.pommel(-0.24, 'facet', 0.03, s.metal('gold'), '#d0283a');
  },

  // ===== daggers =====
  copper_dagger(s) {
    s.blade(0.28, leaf(0.05, { waist: 0.65 }), { face: s.face('copper'), edge: s.edge('copper') });
    s.guard('bolster', 0.05, s.metal('copper'), { thick: 0.02 });
    s.grip(0.1, 0.014, 'cord', '#5a3a22');
    s.pommel(-0.11, 'disc', 0.02, s.metal('copper'));
  },
  // a sharpened iron spike with a leather grip
  crude_dagger(s) {
    s.blade(0.27, needle(0.034), { face: s.face('iron'), edge: s.edge('iron'), thick: 0.008, bevel: 0.006 });
    s.grip(0.11, 0.016, 'leather', '#4a3020');
    s.pommel(-0.115, 'ring', 0.016, s.metal('iron'));
  },
  // the iron knife: single-edged, a clipped point, a black grip
  iron_dagger(s) {
    s.blade(0.3, sabre(0.046, { curve: 0.02, tip: 0.3, clip: 0.25, spine: 0.25 }), { face: s.face('steel'), edge: s.edge('steel') });
    s.guard('cross', 0.09, s.metal('dark'), { thick: 0.016 });
    s.grip(0.1, 0.015, 'leather', '#1c1612');
    s.pommel(-0.11, 'ball', 0.018, s.metal('dark'));
  },
  // a straight double-edged dirk with a disc guard
  bronze_dirk(s) {
    const b = s.blade(0.32, straight(0.044, { taper: 0.6, tip: 0.3 }), { face: s.face('copper', { tint: '#c89650' }), edge: s.edge('copper', '#f0c27a') });
    s.strip(0.01, 0.24, 0.004, s.own('bronze', { color: '#b88a44', metalness: 1, roughness: 0.32 }), { faceAt: b.userData.faceAt, raise: 0.001 });
    s.guard('disc', 0.06, s.own('bronze', { color: '#b88a44', metalness: 1, roughness: 0.32 }), { thick: 0.02 });
    s.grip(0.1, 0.015, 'wood', '#3a2618');
    s.pommel(-0.11, 'disc', 0.022, s.own('bronze', { color: '#b88a44', metalness: 1, roughness: 0.32 }));
  },
  // thin as a needle, three-sided, to find the gaps in armour
  steel_stiletto(s) {
    s.blade(0.3, needle(0.022), { face: s.face('steel'), edge: s.edge('steel'), thick: 0.006, bevel: 0.005 });
    s.guard('quillon', 0.08, s.metal('steel'), { droop: 0.012, thick: 0.012 });
    s.grip(0.1, 0.013, 'wire', 'steel');
    s.pommel(-0.108, 'facet', 0.016, s.metal('steel'));
  },
  // a hollow blade that carries poison: a green channel down the middle
  venom_fang(s) {
    const b = s.blade(0.32, sabre(0.05, { curve: 0.04, tip: 0.35, spine: 0.4 }), { face: s.face('dark'), edge: s.edge('steel', '#c8f0c0') });
    s.strip(0.02, 0.22, 0.008, s.glow('#5aff6a', 1.4), { faceAt: b.userData.faceAt, x: 0.002 });
    s.guard('fangs', 0.08, s.metal('dark'), { thick: 0.014 });
    s.grip(0.1, 0.015, 'cord', '#1e2a18');
    s.pommel(-0.11, 'facet', 0.017, s.metal('dark'), '#5aff6a');
  },
  // a wavy dark kris: seven waves, a one-sided collar, a purple glow along its pattern
  shadow_kris(s) {
    const b = s.blade(0.36, wavy(needle(0.05), 3.5, 0.007), { face: s.face('dark', { pattern: 'damascus', tint: '#4a4458' }), edge: s.edge('dark', '#b8a0ff') });
    s.runes(0.03, 0.26, 0.01, '#a070ff', b.userData.faceAt, 17, 1.4);
    s.guard('kris', 0.07, s.metal('dark'));
    s.grip(0.1, 0.016, 'wood', '#2a1a14');
    s.m(new THREE.TorusGeometry(0.012, 0.006, 6, 14, Math.PI), s.metal('dark'), (o) => { o.rotation.y = Math.PI / 2; o.position.z = -0.1; });
  },
  // a great fang bound to a grip with sinew-cord
  fang_knife(s) {
    const fang = s.own('fang', { color: '#ece2c8', roughness: 0.45 });
    s.blade(0.3, sabre(0.05, { curve: 0.06, tip: 0.6, spine: 0.9 }), { face: fang, edge: s.own('fangEdge', { color: '#fffaf0', roughness: 0.25 }), thick: 0.01, bevel: 0.007 });
    s.grip(0.11, 0.017, 'cord', '#6a4a2a');
    s.pommel(-0.12, 'cap', 0.018, fang);
  },

  // ===== axes =====
  copper_hatchet(s) {
    s.haft(0.6, 0.016, s.wood('#a07a50'));
    s.grip(0.12, 0.018, 'cord', '#5a3a22');
    s.axe(0.4, 0.18, AXES.hatchet, s.face('copper'), s.edge('copper'), { langets: 0 });
  },
  woodsman_hatchet(s) {
    s.haft(0.62, 0.017, s.wood('#8a6440'));
    s.grip(0.12, 0.019, 'leather', '#4a3020');
    s.axe(0.42, 0.2, AXES.hatchet, s.face('iron'), s.edge('iron'), { poll: 'hammer', langets: 0.06 });
  },
  hand_axe(s) {
    s.haft(0.66, 0.017, s.wood('#6b4a2e'));
    s.grip(0.14, 0.019);
    s.axe(0.44, 0.21, AXES.broad, s.face('iron'), s.edge('iron'), { langets: 0.08 });
    s.ferrule(-0.15, 0.019, s.metal('iron'));
  },
  // a claw on a haft: a long hooked edge
  claw_hatchet(s) {
    s.haft(0.66, 0.018, s.wood('#4a3220'));
    s.grip(0.14, 0.02, 'cord', '#3a2a1a');
    s.axe(0.44, 0.24, AXES.claw, s.face('dark'), s.edge('steel'), { langets: 0.06 });
  },
  iron_waraxe(s) {
    s.haft(0.95, 0.02, s.wood('#5a3e26'), -0.2);
    s.grip(0.2, 0.022);
    s.axe(0.66, 0.3, AXES.broad, s.face('iron'), s.edge('iron'), { poll: 'spike', langets: 0.14 });
    s.ferrule(-0.2, 0.021, s.metal('iron'));
  },
  // the double-bitted war axe
  war_axe(s) {
    s.haft(1.0, 0.02, s.wood('#3e2a1c'), -0.2);
    s.grip(0.2, 0.022);
    s.axe(0.68, 0.32, AXES.crescent, s.face('steel'), s.edge('steel'), { double: true, spike: 0.1 });
    for (const z of [0.3, 0.42]) s.band(z, 0.022, s.metal('steel'), 0.012);
    s.ferrule(-0.2, 0.021, s.metal('steel'));
  },
  // a long lower edge that hooks shields aside
  bearded_axe(s) {
    s.haft(1.0, 0.02, s.wood('#5a3e26'), -0.2);
    s.grip(0.2, 0.022, 'leather', '#2e1e14');
    s.axe(0.66, 0.36, AXES.bearded, s.face('steel', { pattern: 'damascus' }), s.edge('steel'), { langets: 0.16 });
    s.ferrule(-0.2, 0.021, s.metal('dark'));
  },
  // a troll's cleaver: a huge slab head on a short thick haft, riveted
  troll_cleaver(s) {
    s.haft(0.9, 0.026, s.wood('#3a2818'), -0.2);
    s.grip(0.22, 0.028, 'cord', '#2a1e14');
    const h = s.axe(0.6, 0.42, AXES.slab, s.face('iron'), s.edge('iron'), { langets: 0.1 });
    for (const [x, y] of [[0.12, -0.04], [0.12, 0.08], [0.22, 0.02]]) h.add(s.kit.mesh(new THREE.SphereGeometry(0.008, 8, 6), s.metal('dark'), (o) => { o.position.set(x, 0.013, y); o.scale.y = 0.5; }));
  },
  // made for giants: a huge crescent, double-bitted, banded in black iron
  titan_axe(s) {
    s.haft(1.25, 0.026, s.wood('#2e2016'), -0.3);
    s.grip(0.26, 0.028, 'leather', '#1e1410');
    s.axe(0.82, 0.48, AXES.crescent, s.face('dark', { pattern: 'damascus' }), s.edge('steel'), { double: true, spike: 0.16, langets: 0.2 });
    for (const z of [0.2, 0.36, 0.52]) s.band(z, 0.028, s.metal('dark'), 0.016);
    s.ferrule(-0.3, 0.028, s.metal('dark'));
  },
  // its toothed edge stays hot: fanged crescents with glowing seams
  dragonbite_axe(s) {
    s.haft(1.05, 0.022, s.wood('#1e1612'), -0.2);
    s.grip(0.22, 0.024, 'wire', 'dark');
    const h = s.axe(0.7, 0.4, AXES.fang, s.own('cinderSteel', { color: '#2a2220', metalness: 0.7, roughness: 0.35 }), s.edge('dark', '#ff8a3a'), { double: true, spike: 0.12, langets: 0.14 });
    h.add(s.kit.mesh(new THREE.IcosahedronGeometry(0.03, 0), s.glow('#ff5a1a', 2.2)));
  },

  // ===== spears and glaives =====
  copper_spear(s) {
    s.haft(1.6, 0.016, s.wood('#a07a50'), -0.5);
    s.grip(0.16, 0.018, 'cord', '#5a3a22');
    s.blade(0.24, leaf(0.05), { face: s.face('copper'), edge: s.edge('copper'), at: 1.12 });
    s.socket(1.12, 0.08, 0.019, s.metal('copper'));
  },
  // light, with a barbed iron head
  hunting_spear(s) {
    s.haft(1.65, 0.016, s.wood('#7a5838'), -0.5);
    s.grip(0.16, 0.018, 'leather', '#4a3020');
    const b = s.blade(0.26, (t) => { const base = straight(0.044, { taper: 0.8, tip: 0.5 })(t); const barb = t < 0.16 ? 0.016 * (1 - t / 0.16) : 0; return { ...base, l: base.l + barb, r: base.r + barb }; }, { face: s.face('iron'), edge: s.edge('iron'), at: 1.15 });
    s.strip(1.16, 1.36, 0.004, s.metal('iron'), { faceAt: b.userData.faceAt, raise: 0.0015 });
    s.socket(1.15, 0.1, 0.019, s.metal('iron'));
    s.ferrule(-0.5, 0.017, s.metal('iron'));
  },
  // the long ash spear with a leaf head and a midrib
  iron_spear(s) {
    s.haft(1.7, 0.017, s.wood('#7a5838'), -0.55);
    s.grip(0.18, 0.019);
    const b = s.blade(0.3, leaf(0.056), { face: s.face('iron'), edge: s.edge('iron'), at: 1.18 });
    s.strip(1.19, 1.42, 0.005, s.metal('iron'), { faceAt: b.userData.faceAt, raise: 0.0015 });
    s.socket(1.18, 0.1, 0.02, s.metal('dark'));
    s.ferrule(-0.55, 0.018, s.metal('dark'));
  },
  // a boar-tusk head: a curved, tapering point lashed on with cord
  tusk_spear(s) {
    s.haft(1.7, 0.018, s.wood('#5a3e26'), -0.55);
    s.grip(0.18, 0.02, 'cord', '#3a2a1a');
    const pts = [];
    for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector3(0.05 * t * t, 0, 1.12 + t * 0.34)); }
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.026, 10, false);
    const p = tube.attributes.position, c = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { const t = Math.min(1, Math.max(0, (p.getZ(i) - 1.12) / 0.34)); const at = 0.05 * t * t; c.set(at, 0, p.getZ(i)); const k = 1 - t * 0.95; p.setXYZ(i, c.x + (p.getX(i) - c.x) * k, p.getY(i) * k, p.getZ(i)); }
    tube.computeVertexNormals();
    s.m(tube, s.own('tusk', { color: '#efe4c8', roughness: 0.4 }));
    for (let z = 1.06; z < 1.16; z += 0.016) s.band(z, 0.024, s.own('cord|#6a4a2a', { color: '#6a4a2a', roughness: 0.95 }), 0.01);
  },
  // the glaive: a curved single-edged blade on a long pole, a back spike
  steel_glaive(s) {
    s.haft(1.8, 0.019, s.wood('#3e2a1c'), -0.6);
    s.grip(0.2, 0.021);
    s.blade(0.5, sabre(0.075, { curve: 0.07, tip: 0.25 }), { face: s.face('steel'), edge: s.edge('steel'), at: 1.2 });
    s.m(new THREE.ConeGeometry(0.012, 0.08, 4), s.metal('steel'), (o) => { o.rotation.z = -Math.PI / 2; o.position.set(0.05, 0, 1.25); });
    s.socket(1.2, 0.1, 0.023, s.metal('steel'));
    s.ferrule(-0.6, 0.02, s.metal('steel'));
  },
  // steel wings below the point stop a foe running up the shaft
  winged_spear(s) {
    s.haft(1.85, 0.019, s.wood('#4a3220'), -0.6);
    s.grip(0.2, 0.021, 'leather', '#2e1e14');
    const b = s.blade(0.38, leaf(0.06, { waist: 0.6 }), { face: s.face('steel'), edge: s.edge('steel'), at: 1.28 });
    s.strip(1.29, 1.6, 0.005, s.metal('steel'), { faceAt: b.userData.faceAt, raise: 0.0015 });
    for (const sd of [-1, 1]) s.m(new THREE.ConeGeometry(0.014, 0.12, 4), s.metal('steel'), (o) => { o.rotation.z = sd * Math.PI / 2; o.position.set(-sd * 0.065, 0, 1.2); o.scale.x = 0.4; });
    s.socket(1.28, 0.12, 0.023, s.metal('steel'));
    s.ferrule(-0.6, 0.02, s.metal('steel'));
  },
  // a wyrm's tooth for a head: a serrated green-steel glaive
  wyrm_glaive(s) {
    s.haft(1.8, 0.019, s.wood('#2e3a24'), -0.6);
    s.grip(0.2, 0.021, 'cord', '#1e2a18');
    s.blade(0.52, saw(sabre(0.08, { curve: 0.08, tip: 0.25, spine: 0.3 }), 8, 0.01, 0.1, 0.7), { face: s.own('wyrmsteel', { color: '#7aa88a', metalness: 0.9, roughness: 0.3 }), edge: s.edge('steel', '#d8ffe0'), at: 1.2 });
    s.socket(1.2, 0.1, 0.023, s.metal('dark'));
    s.m(new THREE.OctahedronGeometry(0.016, 0), s.glow('#5aff8a', 1.4), (o) => { o.position.set(0, 0.024, 1.16); });
  },
  // forged in dragon fire: a gilded sun at the socket, a glowing edge
  sunforged_glaive(s) {
    s.haft(1.85, 0.02, s.wood('#2a1e14'), -0.6);
    s.grip(0.2, 0.022, 'wire', 'gold');
    const b = s.blade(0.56, sabre(0.085, { curve: 0.09, tip: 0.24, spine: 0.3 }), { face: s.face('steel'), edge: s.edge('gold', '#ffd06a'), at: 1.26 });
    s.runes(1.32, 1.62, 0.014, '#ffb040', b.userData.faceAt, 19, 1.8);
    s.m(new THREE.CylinderGeometry(0.045, 0.045, 0.012, 24), s.metal('gold'), (o) => { o.position.z = 1.24; });
    for (let i = 0; i < 10; i++) s.m(new THREE.ConeGeometry(0.008, 0.04, 4), s.metal('gold'), (o) => { const a = (i / 10) * TAU; o.position.set(Math.cos(a) * 0.062, 0, 1.24 + Math.sin(a) * 0.062); point(o, Math.cos(a), 0, Math.sin(a)); });
    s.m(new THREE.SphereGeometry(0.018, 12, 8), s.glow('#ffb040', 2), (o) => { o.position.z = 1.24; o.scale.y = 0.6; });
    s.socket(1.22, 0.1, 0.024, s.metal('gold'));
  },

  // ===== maces, hammers and mauls =====
  // flanges round a ball, a spike on top
  iron_mace(s) {
    s.haft(0.6, 0.018, s.metal('dark'));
    s.grip(0.15, 0.02);
    const iron = s.metal('iron', true);
    s.m(new THREE.SphereGeometry(0.045, 16, 12), iron, (o) => { o.position.z = 0.48; });
    for (let i = 0; i < 6; i++) s.m(new THREE.BoxGeometry(0.008, 0.06, 0.13), iron, (o) => { const a = (i / 6) * TAU; o.position.set(Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0.48); o.rotation.z = a + Math.PI / 2; });
    s.m(new THREE.ConeGeometry(0.02, 0.07, 6), iron, (o) => { o.rotation.x = Math.PI / 2; o.position.z = 0.57; });
    s.band(0.4, 0.022, s.metal('iron'), 0.02);
  },
  // eight tall steel flanges, each with a notched profile, a long langet collar
  flanged_mace(s) {
    s.haft(0.68, 0.019, s.metal('dark'));
    s.grip(0.17, 0.021, 'wire', 'steel');
    const st = s.metal('steel', true);
    const sh = new THREE.Shape();
    sh.moveTo(0, 0); sh.lineTo(0.05, 0.02); sh.lineTo(0.065, 0.07); sh.lineTo(0.045, 0.11); sh.lineTo(0.05, 0.13); sh.lineTo(0, 0.17);
    const fg = new THREE.ExtrudeGeometry(sh, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1 });
    fg.translate(0, 0, -0.002);
    for (let i = 0; i < 8; i++) s.m(fg, st, (o) => { const a = (i / 8) * TAU; o.rotation.set(Math.PI / 2, 0, a, 'ZYX'); o.position.set(Math.cos(a) * 0.012, Math.sin(a) * 0.012, 0.44); });
    s.m(new THREE.CylinderGeometry(0.02, 0.024, 0.2, 12), st, (o) => { o.rotation.x = Math.PI / 2; o.position.z = 0.52; });
    s.m(new THREE.SphereGeometry(0.024, 12, 8), st, (o) => { o.position.z = 0.62; });
  },
  // a heavy war hammer: a squared face, a back spike, steel langets
  steel_warhammer(s) {
    s.haft(0.74, 0.02, s.wood('#3e2a1c'));
    s.grip(0.18, 0.022, 'leather', '#2e1e14');
    const st = s.metal('steel', true);
    s.m(new THREE.BoxGeometry(0.06, 0.06, 0.08), st, (o) => { o.position.z = 0.56; });
    s.m(new THREE.BoxGeometry(0.075, 0.075, 0.075), st, (o) => { o.position.set(0.06, 0, 0.56); });
    for (let i = 0; i < 4; i++) s.m(new THREE.ConeGeometry(0.008, 0.012, 4), st, (o) => { o.rotation.z = -Math.PI / 2; o.position.set(0.1, ((i >> 1) - 0.5) * 0.04, 0.56 + ((i & 1) - 0.5) * 0.04); });
    s.m(new THREE.ConeGeometry(0.03, 0.16, 4), st, (o) => { o.rotation.z = Math.PI / 2; o.position.set(-0.1, 0, 0.56); o.rotation.x = Math.PI / 4; });
    s.m(new THREE.ConeGeometry(0.016, 0.08, 4), st, (o) => { o.rotation.x = Math.PI / 2; o.position.z = 0.64; });
    for (const sd of [-1, 1]) s.m(new THREE.BoxGeometry(0.008, 0.006, 0.16), st, (o) => { o.position.set(0, sd * 0.022, 0.44); });
  },
  // an iron-bound stone on a thick haft
  stone_maul(s) {
    s.haft(0.72, 0.022, s.wood('#5a3e26'));
    s.grip(0.18, 0.024, 'cord', '#3a2a1a');
    const rock = new THREE.IcosahedronGeometry(0.09, 1);
    const p = rock.attributes.position, r = rng(41);
    for (let i = 0; i < p.count; i++) { const k = 0.85 + r() * 0.25; p.setXYZ(i, p.getX(i) * k * 1.3, p.getY(i) * k, p.getZ(i) * k * 0.9); }
    rock.computeVertexNormals();
    s.m(rock, s.stone(), (o) => { o.position.z = 0.56; });
    for (const x of [-0.05, 0.05]) s.m(new THREE.TorusGeometry(0.085, 0.008, 6, 20), s.metal('iron'), (o) => { o.rotation.y = Math.PI / 2; o.position.set(x, 0, 0.56); o.scale.set(1, 1, 0.95); });
  },
  // the Granite Maul (its id is still skull_maul, so saved bags keep it): a plain block of dark
  // granite bound with three iron bands and capped with iron at both ends. No skull, no horns,
  // no face (Mohammed, 2026-12-01)
  skull_maul(s) {
    s.haft(0.72, 0.022, s.wood('#3a2818'));
    s.grip(0.18, 0.024, 'cord', '#2a1e14');
    const granite = s.own('granite', { color: '#6f6a66', roughness: 0.85, map: stoneTex() });
    s.m(new THREE.BoxGeometry(0.15, 0.11, 0.12), granite, (o) => { o.position.z = 0.56; });
    for (const z of [0.515, 0.56, 0.605]) s.m(new THREE.BoxGeometry(0.155, 0.116, 0.008), s.metal('iron'), (o) => { o.position.z = z; });
    for (const sd of [-1, 1]) s.m(new THREE.BoxGeometry(0.008, 0.096, 0.106), s.metal('dark'), (o) => { o.position.set(sd * 0.078, 0, 0.56); });
  },
  // its head glows like the rising sun: gold faces round a burning core
  dawn_hammer(s) {
    s.haft(0.78, 0.021, s.wood('#2a1e14'));
    s.grip(0.18, 0.023, 'wire', 'gold');
    const gold = s.metal('gold', true);
    s.m(new THREE.CylinderGeometry(0.055, 0.055, 0.22, 16), gold, (o) => { o.rotation.z = Math.PI / 2; o.position.z = 0.58; });
    for (const sd of [-1, 1]) {
      s.m(new THREE.CylinderGeometry(0.062, 0.062, 0.012, 24), s.metal('steel'), (o) => { o.rotation.z = Math.PI / 2; o.position.set(sd * 0.112, 0, 0.58); });
      s.m(new THREE.CircleGeometry(0.045, 24), s.glow('#ffb040', 2.4), (o) => { o.rotation.y = sd * Math.PI / 2; o.position.set(sd * 0.119, 0, 0.58); });
    }
    for (let i = 0; i < 8; i++) s.m(new THREE.BoxGeometry(0.21, 0.006, 0.012), gold, (o) => { const a = (i / 8) * TAU; o.position.set(0, Math.cos(a) * 0.056, 0.58 + Math.sin(a) * 0.056); });
  },

  // ===== clubs =====
  wooden_club(s) {
    const pts = [];
    for (let i = 0; i <= 12; i++) { const k = i / 12; pts.push(new THREE.Vector2(0.022 + k * k * 0.05 + (i % 3 === 1 ? 0.004 : 0), k * 0.7)); }
    pts.push(new THREE.Vector2(0.0001, 0.72));
    s.m(new THREE.LatheGeometry(pts, 12), s.wood('#8a6440'), (o) => { o.rotation.x = Math.PI / 2; o.position.z = -0.12; });
    s.grip(0.12, 0.024, 'leather', '#4a3020');
  },
  // hard oak with its knots left on for weight
  knotted_club(s) {
    DESIGNS.wooden_club(s);
    const r = rng(53), wd = s.wood('#6b4a2e');
    for (let i = 0; i < 9; i++) { const z = 0.22 + r() * 0.34, a = r() * TAU, rad = 0.028 + ((z + 0.12) / 0.7) ** 2 * 0.05; s.m(new THREE.SphereGeometry(0.014 + r() * 0.01, 8, 6), wd, (o) => { o.position.set(Math.cos(a) * rad, Math.sin(a) * rad, z); }); }
  },
  // iron studs hammered into the head
  studded_club(s) {
    DESIGNS.wooden_club(s);
    const iron = s.metal('iron');
    for (let row = 0; row < 4; row++) for (let i = 0; i < 7; i++) {
      const z = 0.3 + row * 0.07, rad = 0.024 + ((z + 0.12) / 0.7) ** 2 * 0.05, a = (i / 7) * TAU + row * 0.4;
      s.m(new THREE.CylinderGeometry(0.008, 0.01, 0.012, 6), iron, (o) => { o.position.set(Math.cos(a) * rad, Math.sin(a) * rad, z); point(o, Math.cos(a), Math.sin(a), 0); });
    }
  },
  // steel spikes driven right through a heavy head
  spiked_cudgel(s) {
    DESIGNS.wooden_club(s);
    const st = s.metal('steel', true);
    for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) {
      const z = 0.32 + row * 0.09, rad = 0.024 + ((z + 0.12) / 0.7) ** 2 * 0.05, a = (i / 6) * TAU + row * 0.5;
      s.m(new THREE.ConeGeometry(0.008, 0.05, 6), st, (o) => { o.position.set(Math.cos(a) * (rad + 0.02), Math.sin(a) * (rad + 0.02), z); o.rotation.z = a - Math.PI / 2; });
    }
    s.band(0.2, 0.034, s.metal('iron'), 0.016);
  },
  // big enough for an ogre, bound in iron with riveted bands and corner spikes
  ogre_club(s) {
    const pts = [];
    for (let i = 0; i <= 14; i++) { const k = i / 14; pts.push(new THREE.Vector2(0.03 + k ** 1.6 * 0.085, k * 0.95)); }
    pts.push(new THREE.Vector2(0.0001, 0.97));
    s.m(new THREE.LatheGeometry(pts, 14), s.wood('#5a3e26'), (o) => { o.rotation.x = Math.PI / 2; o.position.z = -0.16; });
    s.grip(0.16, 0.032, 'cord', '#2a1e14');
    for (const z of [0.35, 0.55, 0.72]) {
      const rad = 0.03 + ((z + 0.16) / 0.95) ** 1.6 * 0.085 + 0.004;
      s.band(z, rad, s.metal('dark'), 0.03);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; s.m(new THREE.ConeGeometry(0.01, 0.05, 5), s.metal('iron'), (o) => { o.position.set(Math.cos(a) * (rad + 0.02), Math.sin(a) * (rad + 0.02), z); o.rotation.z = a - Math.PI / 2; }); }
    }
  },
  // the ground shakes where it lands: a stone head with frost-blue seams
  earthshaker(s) {
    s.haft(0.8, 0.026, s.wood('#2e2016'), -0.16);
    s.grip(0.18, 0.028, 'wire', 'dark');
    const rock = new THREE.DodecahedronGeometry(0.13, 1);
    const p = rock.attributes.position, r = rng(77);
    for (let i = 0; i < p.count; i++) { const k = 0.88 + r() * 0.18; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k * 1.25); }
    rock.computeVertexNormals();
    s.m(rock, s.stone('#6a6a72'), (o) => { o.position.z = 0.66; });
    for (let i = 0; i < 7; i++) s.m(new THREE.BoxGeometry(0.009, 0.3, 0.012), s.glow('#7ad8ff', 2.2), (o) => { o.position.z = 0.66; o.rotation.set(r() * 3, r() * 3, r() * 3); });
    for (const z of [0.5, 0.82]) s.band(z, 0.07, s.metal('dark'), 0.02);
  },
  // a thighbone as long as an arm, its knuckled end studded
  bone_club(s) {
    const bone = s.own('oldbone', { color: '#e2d6b8', roughness: 0.5, metalness: 0 });
    s.m(new THREE.CylinderGeometry(0.024, 0.02, 0.62, 12), bone, (o) => { o.rotation.x = Math.PI / 2; o.position.z = 0.16; });
    for (const sd of [-1, 1]) s.m(new THREE.SphereGeometry(0.042, 14, 10), bone, (o) => { o.position.set(sd * 0.03, 0, 0.5); });
    s.m(new THREE.SphereGeometry(0.03, 12, 8), bone, (o) => { o.position.set(0, 0, -0.15); o.scale.set(1.4, 1, 1); });
    s.grip(0.12, 0.026, 'cord', '#5a3a22');
  },

  // ===== bows =====
  // two great horns bound at a gold grip: dark ridged limbs, pale tips
  horn_warbow(s) {
    const horn = s.own('horn', { color: '#3a2e26', roughness: 0.35, metalness: 0.1 });
    s.add(s.kit.bow(1.08, 0.11, 0.019, horn, { recurve: 0.08, tips: s.own('hornTip', { color: '#e8dcc0', roughness: 0.4 }), wrap: s.metal('gold'), string: '#d8c8a0' }));
    for (const z of [-0.36, -0.26, -0.16, 0.16, 0.26, 0.36]) s.m(new THREE.TorusGeometry(0.021, 0.0035, 5, 12), s.own('hornRidge', { color: '#5a4a3a', roughness: 0.5 }), (o) => { o.position.set(0, -0.11 * (z / 0.54) ** 2, z); });
  },

  // ===== staffs =====
  // a bent willow rod bound with copper wire, its head curling over
  willow_staff(s) {
    const pts = [];
    for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push(new THREE.Vector3(Math.sin(t * 2.2) * 0.03, 0, -0.6 + t * 1.42)); }
    for (let i = 1; i <= 6; i++) { const a = (i / 6) * Math.PI * 1.3; pts.push(new THREE.Vector3(Math.sin(2.2) * 0.03 - 0.06 + Math.cos(a) * 0.06, 0, 0.82 + Math.sin(a) * 0.06)); }
    s.m(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.015, 8, false), s.wood('#a8885a'));
    for (const z of [0.0, 0.2, 0.62]) for (let k = 0; k < 4; k++) s.band(z + k * 0.007, 0.018, s.metal('copper'), 0.004);
    s.m(new THREE.SphereGeometry(0.02, 12, 8), s.glow('#8ae0a0', 1.4), (o) => { o.position.set(-0.035, 0, 0.84); });
  },
  // gnarled oak: three roots grip a blue stone
  oak_staff(s) {
    const pts = [];
    for (let i = 0; i <= 16; i++) pts.push(new THREE.Vector2(0.02 + (i % 4 === 2 ? 0.005 : 0) + (i > 13 ? (i - 13) * 0.01 : 0), (i / 16) * 1.45));
    s.m(new THREE.LatheGeometry(pts, 10), s.wood('#6b4a2e'), (o) => { o.rotation.x = Math.PI / 2; o.position.z = -0.6; });
    for (let i = 0; i < 3; i++) s.m(new THREE.ConeGeometry(0.012, 0.16, 5), s.wood('#6b4a2e'), (o) => { const a = (i / 3) * TAU; o.position.set(Math.cos(a) * 0.035, Math.sin(a) * 0.035, 0.9); o.rotation.set(Math.PI / 2 - Math.sin(a) * 0.25, Math.cos(a) * 0.25, 0); });
    s.m(new THREE.IcosahedronGeometry(0.06, 0), s.glow('#5ab8ff', 1.8), (o) => { o.position.z = 0.92; });
  },
  // straight ash with iron ferrules and a small blue gem
  ash_staff(s) {
    s.haft(1.5, 0.017, s.wood('#c8a878'), -0.6);
    s.grip(0.2, 0.019, 'leather', '#4a3020');
    for (const z of [0.86, 0.2]) s.band(z, 0.02, s.metal('iron'), 0.022);
    s.m(new THREE.ConeGeometry(0.02, 0.06, 8), s.metal('iron'), (o) => { o.rotation.x = Math.PI / 2; o.position.z = 0.93; });
    s.m(new THREE.OctahedronGeometry(0.024, 0), s.glow('#5ab8ff', 1.6), (o) => { o.position.z = 0.98; o.scale.z = 1.5; });
    s.ferrule(-0.6, 0.018, s.metal('iron'));
  },
  // runes burned down its length, glowing ember-orange
  runed_staff(s) {
    s.haft(1.55, 0.019, s.wood('#3a2818'), -0.6);
    s.grip(0.2, 0.021, 'cord', '#2a1e14');
    const rt = runeTex(23), rm = s.own('runes|23|#ff8a2a|1.8', { color: '#000000', emissive: '#ff8a2a', emissiveIntensity: 1.8, emissiveMap: rt, alphaMap: rt, transparent: true, depthWrite: false });
    for (let i = 0; i < 4; i++) s.m(new THREE.PlaneGeometry(0.012, 0.9), rm, (o) => { const a = (i / 4) * TAU; o.position.set(Math.cos(a) * 0.0196, Math.sin(a) * 0.0196, 0.32); o.rotation.set(-Math.PI / 2, 0, a - Math.PI / 2, 'ZYX'); });
    for (const z of [0.1, 0.45, 0.8]) s.band(z, 0.021, s.glow('#ff8a2a', 1.2), 0.008);
    s.m(new THREE.TorusGeometry(0.04, 0.008, 6, 16), s.metal('dark'), (o) => { o.position.z = 0.98; o.rotation.y = Math.PI / 2; });
    s.m(new THREE.SphereGeometry(0.026, 14, 10), s.glow('#ff8a2a', 2), (o) => { o.position.z = 0.98; });
  },
  // a gold cage round a singing crystal
  crystal_staff(s) {
    s.haft(1.5, 0.018, s.metal('dark'), -0.6);
    s.grip(0.2, 0.021, 'cord', '#5a1a22');
    for (let i = 0; i < 3; i++) s.m(new THREE.TorusGeometry(0.1, 0.009, 6, 24, Math.PI * 1.2), s.metal('gold'), (o) => { o.position.z = 0.98; o.rotation.set(Math.PI / 2, (i / 3) * TAU, 0); });
    s.m(new THREE.OctahedronGeometry(0.1, 0), s.glow('#8a6aff', 2.2), (o) => { o.position.z = 1.0; o.scale.set(0.7, 0.7, 1.4); });
    s.band(0.86, 0.024, s.metal('gold'), 0.03);
  },
  // wood from a fallen star: blue-black, flecked with light, a star crystal at the top
  starwood_staff(s) {
    s.haft(1.6, 0.019, s.own('starwood', { color: '#1c2238', roughness: 0.4, metalness: 0.3, map: grainTex() }), -0.62);
    s.grip(0.2, 0.021, 'wire', 'gold');
    const r = rng(91);
    for (let i = 0; i < 14; i++) { const z = -0.5 + r() * 1.4, a = r() * TAU; s.m(new THREE.SphereGeometry(0.0035, 6, 4), s.glow('#cfe0ff', 2.5), (o) => { o.position.set(Math.cos(a) * 0.019, Math.sin(a) * 0.019, z); }); }
    for (const sp of [0, Math.PI / 4]) s.m(new THREE.OctahedronGeometry(0.06, 0), s.glow('#b8c8ff', 2), (o) => { o.position.z = 1.06; o.rotation.z = sp; o.scale.set(1, 0.35, 1); });
    for (let i = 0; i < 4; i++) s.m(new THREE.ConeGeometry(0.008, 0.1, 4), s.metal('gold'), (o) => { const a = (i / 4) * TAU; o.position.set(Math.cos(a) * 0.03, Math.sin(a) * 0.03, 0.97); point(o, Math.cos(a) * 0.3, Math.sin(a) * 0.3, 1); });
  },
  // a carved totem: painted blocks stacked up the pole, strings of beads
  shaman_totem(s) {
    s.haft(1.4, 0.019, s.wood('#5a3e26'), -0.6);
    s.grip(0.2, 0.021, 'cord', '#3a2a1a');
    const paints = ['#a0302a', '#d8b050', '#2a6a8a'];
    for (let i = 0; i < 3; i++) s.m(new THREE.CylinderGeometry(0.04 - i * 0.004, 0.044 - i * 0.004, 0.07, 6), s.own(`paintwood|${paints[i]}`, { color: paints[i], roughness: 0.85, map: grainTex() }), (o) => { o.rotation.x = Math.PI / 2; o.position.z = 0.6 + i * 0.075; o.rotation.y = i * 0.3; });
    for (const sd of [-1, 1]) for (let k = 0; k < 5; k++) s.m(new THREE.SphereGeometry(0.008, 8, 6), s.own(`bead|${k % 2}`, { color: k % 2 ? '#e8e0c8' : '#3a7a6a', roughness: 0.4 }), (o) => { o.position.set(sd * 0.045, 0, 0.6 - k * 0.02); });
    s.m(new THREE.ConeGeometry(0.03, 0.06, 6), s.wood('#5a3e26'), (o) => { o.rotation.x = Math.PI / 2; o.position.z = 0.84; });
  },
  // a carved ring at the top round a pale floating wisp
  spirit_totem(s) {
    s.haft(1.5, 0.019, s.wood('#3a2a1e'), -0.6);
    s.grip(0.2, 0.021, 'cord', '#2a2a3a');
    s.m(new THREE.TorusGeometry(0.075, 0.014, 8, 24), s.wood('#4a3424'), (o) => { o.position.z = 0.98; o.rotation.y = Math.PI / 2; });
    for (let i = 0; i < 6; i++) s.m(new THREE.BoxGeometry(0.01, 0.03, 0.01), s.metal('gold'), (o) => { const a = (i / 6) * TAU; o.position.set(0, Math.cos(a) * 0.075, 0.98 + Math.sin(a) * 0.075); });
    s.m(new THREE.SphereGeometry(0.035, 16, 12), s.glow('#a8f0ff', 2.4), (o) => { o.position.z = 0.98; });
    s.m(new THREE.SphereGeometry(0.05, 16, 12), s.own('wisp', { color: '#a8f0ff', emissive: '#a8f0ff', emissiveIntensity: 1, transparent: true, opacity: 0.25, depthWrite: false }), (o) => { o.position.z = 0.98; });
  },
};
// the beast-made and human-named copies of a design share it
DESIGNS.claw_hatchet ||= DESIGNS.hand_axe;
