// Worn armour, shaped around the body that wears it. Every body carries its own measurements
// (`rig.fit`: the torso, hips and head as stacked rings, each limb as a tapering length; see
// anatomy.js and sculpt.js), and every piece here is drawn from those numbers. So a breastplate is
// as broad as a dwarf and as tall as a giant, a helm is the size of the head under it, greaves
// follow lizard legs, and nothing floats or sinks into the body.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const lerp = THREE.MathUtils.lerp;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- shapes ----------

// A sheet of rows x cols squares; fn(u, v, out) gives each corner (u across, v along, both 0..1)
function surf(rows, cols, fn, { su = 1, sv = 1 } = {}) {
  const n = (rows + 1) * (cols + 1);
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), index = [];
  const p = new THREE.Vector3();
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const i = r * (cols + 1) + c;
      fn(c / cols, r / rows, p);
      pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
      uv[i * 2] = (c / cols) * su; uv[i * 2 + 1] = (r / rows) * sv;
      if (r < rows && c < cols) index.push(i, i + cols + 1, i + 1, i + 1, i + cols + 1, i + cols + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  // where a sheet closes on itself the two edges share their shading, so no seam shows
  const nor = geo.attributes.normal, a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let r = 0; r <= rows; r++) {
    const i = r * (cols + 1), j = i + cols;
    if (Math.abs(pos[i * 3] - pos[j * 3]) + Math.abs(pos[i * 3 + 1] - pos[j * 3 + 1]) + Math.abs(pos[i * 3 + 2] - pos[j * 3 + 2]) > 1e-6) continue;
    a.fromBufferAttribute(nor, i).add(b.fromBufferAttribute(nor, j)).normalize();
    nor.setXYZ(i, a.x, a.y, a.z); nor.setXYZ(j, a.x, a.y, a.z);
  }
  return geo;
}

// Several shapes as one (so a whole piece is one thing to draw), each painted its own colour (`tint`)
function merge(geos) {
  let nv = 0, ni = 0;
  for (const g of geos) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), col = new Float32Array(nv * 3);
  const index = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let v = 0, k = 0;
  for (const g of geos) {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array, v * 3);
    nor.set(g.attributes.normal.array, v * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, v * 2);
    for (let i = 0; i < n; i++) { col[(v + i) * 3] = g.tint.r; col[(v + i) * 3 + 1] = g.tint.g; col[(v + i) * 3 + 2] = g.tint.b; }
    if (g.index) for (let i = 0; i < g.index.count; i++) index[k++] = g.index.array[i] + v;
    else for (let i = 0; i < n; i++) index[k++] = v + i;
    v += n;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setIndex(new THREE.BufferAttribute(index, 1));
  return out;
}

const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
// Move a shape: at [x, y, z], turned by [x, y, z] (or a quaternion), scaled
function at(geo, pos = [0, 0, 0], rot = null, scale = null) {
  if (rot?.isQuaternion) Q.copy(rot); else Q.setFromEuler(E.set(...(rot || [0, 0, 0])));
  geo.applyMatrix4(M4.compose(V.set(...pos), Q, scale ? new THREE.Vector3(...scale) : ONE));
  return geo;
}

// The body's ring at height y (between the measured ones), `mul` times as big plus `add` metres
function profile(rings, mul = 1, add = 0) {
  const R = rings[0].y <= rings[rings.length - 1].y ? rings : [...rings].reverse();
  return (y, out = {}) => {
    let i = 1;
    while (i < R.length - 1 && R[i].y < y) i++;
    const a = R[i - 1], b = R[i], t = Math.min(1, Math.max(0, (y - a.y) / (b.y - a.y || 1)));
    out.rx = lerp(a.rx, b.rx, t) * mul + add;
    out.zf = lerp(a.zf, b.zf, t) * mul + add;
    out.zb = lerp(a.zb, b.zb, t) * mul + add;
    out.cz = lerp(a.cz || 0, b.cz || 0, t);
    return out;
  };
}
// How big one repeat of a pattern (mail rings, scales) is on the piece being built
let tile = 0.09;
// A point on a ring: angle 0 is straight ahead, a quarter turn is the body's left
function onRing(r, a, y, out, k = 1) {
  const c = Math.cos(a);
  return out.set(r.rx * k * Math.sin(a), y, r.cz + (c >= 0 ? r.zf : r.zb) * k * c);
}
// A wrap round the body from height y0 to y1. `flare(v)` widens it along the way, `keel` gives
// a breastplate its ridge.
function shell(prof, y0, y1, { rows = 8, cols = 28, flare = null, keel = 0 } = {}) {
  const r = prof((y0 + y1) / 2, {}), su = (r.rx + r.zf) * Math.PI / tile, sv = Math.abs(y1 - y0) / tile;
  return surf(rows, cols, (u, v, out) => {
    const a = u * TAU, yy = lerp(y0, y1, v);
    prof(yy, r);
    if (keel) r.zf *= 1 + keel * Math.max(0, Math.cos(a)) ** 10;
    onRing(r, a, yy, out, flare ? flare(v) : 1);
  }, { su, sv });
}
// A rolled edge round the body at height y: what gives a plate its thickness
function rim(prof, y, t, { k = 1, cols = 28, edge = null } = {}) {
  const r = {}, c = new THREE.Vector3(), n = new THREE.Vector3();
  return surf(cols, 6, (u, v, out) => {
    const a = v * TAU, yy = edge ? edge(a) : y, b = u * TAU;
    onRing(prof(yy, r), a, yy, c, typeof k === 'function' ? k(a) : k);
    n.set(c.x, 0, c.z - r.cz).normalize();
    out.copy(c).addScaledVector(n, Math.cos(b) * t);
    out.y += Math.sin(b) * t;
  });
}

// How thick a limb is at `t` along it (0 at the top joint, 1 at the bottom)
const limbR = (s, t) => lerp(s.r1, s.r2, t) + s.r1 * (s.bulge || 0) * Math.exp(-(((t - (s.at ?? 0.5)) / 0.28) ** 2)) * Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
const DOWN = new THREE.Vector3(0, -1, 0);
const along = (s) => new THREE.Quaternion().setFromUnitVectors(DOWN, s.dir);
// A sleeve round a limb from t0 to t1, `k` times the limb's own thickness (k1 at the far end)
function sleeve(s, t0, t1, k, { k1 = k, cols = 14, rows = 5, a0 = 0, a1 = TAU, add = 0 } = {}) {
  const su = TAU * s.r1 * k / tile, sv = (t1 - t0) * s.len / tile;
  const g = surf(rows, cols, (u, v, out) => {
    const t = lerp(t0, t1, v), a = lerp(a0, a1, u), r = limbR(s, t) * lerp(k, k1, v) + add;
    out.set(Math.sin(a) * r, -t * s.len, Math.cos(a) * r);
  }, { su, sv });
  return at(g, [0, 0, 0], along(s));
}
// A rolled edge round a limb at t
function band(s, t, k, thick, { a0 = 0, a1 = TAU, add = 0 } = {}) {
  const r = limbR(s, t) * k + add;
  const g = surf(14, 5, (u, v, out) => {
    const a = lerp(a0, a1, v), b = u * TAU, rr = r + Math.cos(b) * thick;
    out.set(Math.sin(a) * rr, -t * s.len + Math.sin(b) * thick, Math.cos(a) * rr);
  });
  return at(g, [0, 0, 0], along(s));
}
// Part of a ball: a shoulder plate, a knee cap, a boss
function cap(r, angle, seg = 14) {
  const g = new THREE.SphereGeometry(r, seg, Math.max(4, seg >> 1), 0, TAU, 0, angle), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * r * TAU / tile, uv.getY(i) * r * Math.PI / tile);
  return g;
}
// A tube along a line of points (closed into a loop), lying in the plane that `up` stands out of
function pathTube(pts, r, up = new THREE.Vector3(0, 0, 1), closed = true) {
  const n = pts.length, T = new THREE.Vector3(), S = new THREE.Vector3();
  return surf(closed ? n : n - 1, 5, (u, v, out) => {
    const i = Math.round(v * (closed ? n : n - 1)) % n, b = u * TAU;
    const prev = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], next = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    T.copy(next).sub(prev).normalize();
    S.crossVectors(T, up).normalize();
    out.copy(pts[i]).addScaledVector(S, Math.cos(b) * r).addScaledVector(up, Math.sin(b) * r);
  });
}

// ---------- materials ----------

const mats = new Map();
const made = (key, make) => { if (!mats.has(key)) mats.set(key, make()); return mats.get(key); };
// A small repeating picture: rows of rings for mail, overlapping scales, planks for a wooden shield
function pattern(kind) {
  return made(`tex|${kind}`, () => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    if (kind === 'mail') {
      g.fillStyle = '#6a6a6a'; g.fillRect(0, 0, 64, 64);
      g.lineWidth = 2.2;
      for (let row = 0; row < 8; row++) for (let i = -1; i < 9; i++) {
        g.strokeStyle = row % 2 ? '#f4f4f4' : '#d0d0d0';
        g.beginPath(); g.arc(i * 8 + (row % 2 ? 4 : 0), row * 8 + 4, 3.6, 0, TAU); g.stroke();
      }
    } else if (kind === 'scale') {
      g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, 64, 64);
      for (let row = 4; row >= -1; row--) for (let i = -1; i < 5; i++) {
        const x = i * 16 + (row % 2 ? 8 : 0), y = row * 16;
        const grad = g.createLinearGradient(0, y, 0, y + 22);
        grad.addColorStop(0, '#ffffff'); grad.addColorStop(1, '#9a9a9a');
        g.fillStyle = grad; g.strokeStyle = '#3a3a3a'; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + 16, y); g.quadraticCurveTo(x + 15, y + 16, x + 8, y + 22); g.quadraticCurveTo(x + 1, y + 16, x, y); g.fill(); g.stroke();
      }
    } else {
      // planks running up and down, with a little grain
      for (let i = 0; i < 4; i++) {
        g.fillStyle = ['#f2f2f2', '#dcdcdc', '#ececec', '#d2d2d2'][i]; g.fillRect(i * 16, 0, 16, 64);
        g.fillStyle = '#5a5a5a'; g.fillRect(i * 16, 0, 1.5, 64);
        g.strokeStyle = 'rgba(60,60,60,0.25)'; g.lineWidth = 1;
        for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(i * 16 + 4 + k * 4, 0); g.bezierCurveTo(i * 16 + 2 + k * 4, 20, i * 16 + 7 + k * 4, 44, i * 16 + 4 + k * 4, 64); g.stroke(); }
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}
// A surface is described by its colour and its kind (how metallic, how rough, which pattern). The
// colour is painted onto the shape itself, so every piece of one kind on one part of the body can
// be a single mesh with a single shared material, however many colours it has.
const paint = (color, o) => ({ color, o, kind: JSON.stringify(o) + (o.glow ? color : '') });
const steel = (color) => paint(color, { metal: 0.9, rough: 0.34 });
const cloth = (color) => paint(color, { rough: 0.86 });
const leather = cloth;
const mail = (color) => paint(color, { metal: 0.75, rough: 0.5, tex: 'mail' });
// The material for a kind of surface: `solid` carries the colour itself (for a sculpt's cover,
// which has no painted colours of its own)
const matOf = ({ color, o, kind }, solid = !!o.glow) => made(`${kind}|${solid ? color : ''}`, () => {
  const m = new THREE.MeshStandardMaterial({ color: solid ? color : '#ffffff', vertexColors: !solid, side: THREE.DoubleSide, roughness: o.rough ?? 0.85, metalness: o.metal ?? 0 });
  if (o.tex) { m.map = pattern(o.tex); m.bumpMap = m.map; m.bumpScale = o.bump ?? 1.5; }
  if (o.glow) { m.emissive = new THREE.Color(color); m.emissiveIntensity = o.glow; }
  return m;
});
const tint = (hex, to, k) => `#${new THREE.Color(hex).lerp(new THREE.Color(to), k).getHexString()}`;

// The colours of one item: its main surface, its edges, and what shows underneath
function palette(item, plus) {
  let base = item.look?.color || '#777777';
  if (plus >= 5) base = tint(base, '#e8c860', 0.35);
  const metal = !!item.look?.metal, id = item.id || '';
  const scaly = id.startsWith('dragonscale');
  return {
    metal, scaly,
    main: scaly ? paint(base, { metal: 0.7, rough: 0.42, tex: 'scale', bump: 2 }) : metal ? steel(base) : null,
    hide: leather(base), cloth: cloth(base), mail: mail(base),
    trim: metal ? steel(item.look?.trim || (scaly ? '#2a2226' : tint(base, '#1a1c20', 0.42))) : leather(tint(base, '#120c08', 0.5)),
    under: metal ? mail(tint(base, '#3a3c40', 0.6)) : cloth(tint(base, '#1a1410', 0.3)),
    strap: leather('#3a2418'), gold: steel('#d9b45a'),
  };
}

// ---------- the pieces ----------
// Each builder returns a list of [where, material, shape]. `where` names a part of the body
// ('torso', 'hips', 'head', 'pad0', 'upper1', 'thigh0', 'foot1' ...); shapes that share a place
// and a material are merged afterwards.

const bodyStyle = (it) => (it.look?.robe ? 'robe' : !it.look?.metal ? (/leather|hide/.test(it.id) ? 'leather' : 'cloth') : /chain|mail/.test(it.id) ? 'mail' : 'plate');
const legStyle = (it) => (!it.look?.metal ? (/wide/.test(it.id) ? 'wide' : 'cloth') : /chain|mail/.test(it.id) ? 'mail' : 'plate');
const headStyle = (it) => (it.look?.hat ? (/mage/.test(it.id) ? 'wizard' : 'hat') : /turban/.test(it.id) ? 'turban' : !it.look?.metal || /cap/.test(it.id) ? 'cap' : /knight/.test(it.id) ? 'knight' : /dragon/.test(it.id) ? 'horned' : 'helm');
const footStyle = (it) => (/sandal/.test(it.id) ? 'sandal' : it.look?.metal ? 'sabaton' : 'boot');

// What a piece is mostly made of
function mainOf(slot, it, P) {
  const style = slot === 'body' ? bodyStyle(it) : slot === 'legs' ? legStyle(it) : footStyle(it);
  if (style === 'plate' || style === 'sabaton') return P.main;
  return style === 'mail' ? P.mail : style === 'leather' || style === 'boot' || style === 'sandal' ? P.hide : P.cloth;
}
// A round plate over the shoulder with a rolled edge
function shoulderCap(a, i, R, H, main, trim, angle = 1.62) {
  const lean = a.side * 0.38, x = a.side * R * 0.1, y = R * 0.2, drop = R * Math.cos(angle) * 0.84;
  return [
    [`pad${i}`, main, at(cap(R, angle, 18), [x, y, 0], [0, 0, -lean], [1, 0.84, 1.06])],
    [`pad${i}`, trim, at(new THREE.TorusGeometry(R * Math.sin(angle), H * 0.005, 5, 20), [x + Math.sin(lean) * drop, y + Math.cos(lean) * drop, 0], [Math.PI / 2, -lean, 0], [1, 1.06, 1])],
  ];
}

// On a sculpted body the armour itself is a cover drawn from the body's own surface (see
// sculpt.js); only the loose plates are built here.
function loosePlates(slot, it, fit, plus) {
  const P = palette(it, plus), out = [];
  if (slot === 'body' && bodyStyle(it) === 'plate') fit.arms.forEach((a, i) => out.push(...shoulderCap(a, i, a.pad.r * 1.12, fit.H, P.main, P.trim, 1.45)));
  if (slot === 'body' && bodyStyle(it) === 'leather') fit.arms.forEach((a, i) => out.push(...shoulderCap(a, i, a.pad.r * 1.08, fit.H, P.hide, P.trim, 1.2)));
  return out;
}

function buildBody(it, fit, plus) {
  const out = [], P = palette(it, plus), H = fit.H, style = bodyStyle(it);
  const T = fit.torso.rings, y0 = T[0].y + (T[1].y - T[0].y) * 0.6, y1 = T[T.length - 1].y;
  const room = style === 'robe' ? 1.1 : style === 'cloth' ? 1.07 : 1.06;
  const chest = profile(T, room, H * 0.005);
  const main = style === 'plate' ? P.main : style === 'mail' ? P.mail : style === 'leather' ? P.hide : P.cloth;
  const waist = profile(fit.hips.rings, room, H * 0.006), wy = fit.hips.rings[0].y;
  const hipCloth = fit.hipCloth;

  out.push(['torso', main, shell(chest, y0, y1, { rows: 12, keel: style === 'plate' ? 0.07 : 0 })]);
  out.push(['torso', style === 'plate' ? P.trim : main, rim(chest, y1, H * 0.006)]);

  if (style === 'plate') {
    // a standing collar, layered shoulder plates, a skirt of plates over the hips, and plated arms
    const ny = fit.neck.y, nr = fit.neck.r;
    const neck = (y, o = {}) => { const k = lerp(1.75, 1.4, smooth(ny - H * 0.012, ny + H * 0.03, y)); o.rx = nr * k; o.zf = nr * k; o.zb = nr * k; o.cz = 0; return o; };
    out.push(['torso', P.main, shell(neck, ny - H * 0.012, ny + H * 0.03, { rows: 2, cols: 18 })]);
    out.push(['torso', P.trim, rim(neck, ny + H * 0.03, H * 0.005, { cols: 18 })]);
    out.push(['torso', P.trim, rim(chest, y0, H * 0.008)]);
    fit.arms.forEach((a, i) => {
      // a round shoulder cap, then two flared bands down the arm, each tucked under the one above
      out.push(...shoulderCap(a, i, a.pad.r * 1.42, H, P.main, P.trim));
      for (let j = 0; j < 2; j++) {
        out.push([`upper${i}`, P.main, sleeve(a.upper, 0.04 + j * 0.15, 0.27 + j * 0.15, 1.3 - j * 0.02, { k1: 1.62 - j * 0.1, rows: 2 })]);
        out.push([`upper${i}`, P.trim, band(a.upper, 0.27 + j * 0.15, 1.62 - j * 0.1, H * 0.0035)]);
      }
      out.push([`upper${i}`, P.under, sleeve(a.upper, 0.1, 1, 1.12)]);
      out.push([`upper${i}`, P.main, sleeve(a.upper, 0.42, 0.9, 1.34)], [`upper${i}`, P.trim, band(a.upper, 0.9, 1.34, H * 0.004)]);
      out.push([`fore${i}`, P.under, sleeve(a.fore, 0, 0.95, 1.12)]);
      out.push([`fore${i}`, P.main, at(cap(a.fore.r1 * 1.55, Math.PI, 12), [0, 0, -a.fore.r1 * 0.25], [-Math.PI / 2, 0, 0], [1, 1, 1.15])]);
      out.push([`fore${i}`, P.main, sleeve(a.fore, 0.2, 0.93, 1.42, { k1: 1.5 })], [`fore${i}`, P.trim, band(a.fore, 0.2, 1.42, H * 0.004)], [`fore${i}`, P.trim, band(a.fore, 0.93, 1.5, H * 0.004)]);
    });
    if (!hipCloth) {
      out.push(['hips', P.main, shell(waist, wy, wy - H * 0.075, { rows: 3, flare: (v) => 0.97 + v * 0.23 })]);
      out.push(['hips', P.trim, rim(waist, wy - H * 0.075, H * 0.005, { k: 1.2 })]);
      // hanging plates over the thighs, which swing with the legs
      fit.legs.forEach((l, i) => {
        out.push([`thigh${i}`, P.main, sleeve(l.thigh, 0.1, 0.45, 1.36, { k1: 1.52, a0: -1.9 + l.side * 0.5, a1: 1.9 + l.side * 0.5, cols: 12 })]);
        out.push([`thigh${i}`, P.trim, band(l.thigh, 0.45, 1.52, H * 0.004, { a0: -1.9 + l.side * 0.5, a1: 1.9 + l.side * 0.5 })]);
      });
    }
    if (/runed|runic/.test(it.id)) {
      // warding runes: a row of small lights across the chest
      const r = {}, p = new THREE.Vector3(), yy = lerp(y0, y1, 0.62), lit = paint('#7ac8ff', { glow: 2.2, rough: 0.2 });
      for (let k = -2; k <= 2; k++) out.push(['torso', lit, at(new THREE.OctahedronGeometry(H * 0.007, 0), onRing(chest(yy, r), k * 0.28, yy - Math.abs(k) * H * 0.012, p, 1.02).toArray(), [0, k * 0.28, 0], [1, 1.8, 0.5])]);
    }
  } else if (style === 'mail') {
    // a mail shirt: short sleeves, a leather belt, and a skirt of mail to the thigh
    fit.arms.forEach((a, i) => {
      out.push([`pad${i}`, P.mail, at(cap(a.pad.r * 1.28, 1.9), [a.side * a.pad.r * 0.1, a.pad.r * 0.1, 0], [0, 0, -a.side * 0.35])]);
      out.push([`upper${i}`, P.mail, sleeve(a.upper, 0.05, 0.8, 1.22, { k1: 1.3 })], [`upper${i}`, P.trim, band(a.upper, 0.8, 1.3, H * 0.004)]);
    });
    if (!hipCloth) {
      out.push(['hips', P.mail, shell(waist, wy, wy - H * 0.15, { rows: 4, flare: (v) => 0.97 + v * 0.33 })]);
      out.push(['hips', P.trim, rim(waist, wy - H * 0.15, H * 0.004, { k: 1.3 })]);
    }
    out.push(...belt(fit, waist, wy, P));
  } else if (style === 'leather') {
    // a jerkin: shoulder caps, bracers, a short skirt and a belt
    fit.arms.forEach((a, i) => {
      out.push(...shoulderCap(a, i, a.pad.r * 1.34, H, P.hide, P.trim));
      out.push([`fore${i}`, P.hide, sleeve(a.fore, 0.3, 0.92, 1.3)], [`fore${i}`, P.trim, band(a.fore, 0.3, 1.3, H * 0.004)], [`fore${i}`, P.trim, band(a.fore, 0.92, 1.3, H * 0.004)]);
    });
    if (!hipCloth) {
      out.push(['hips', P.hide, shell(waist, wy, wy - H * 0.09, { rows: 3, flare: (v) => 0.97 + v * 0.23 })]);
      out.push(['hips', P.trim, rim(waist, wy - H * 0.09, H * 0.004, { k: 1.2 })]);
    }
    out.push(...belt(fit, waist, wy, P));
  } else if (style === 'robe') {
    // a long robe: wide sleeves to the wrist, a sash, and a skirt to the shins
    const leg = fit.legs[0], drop = leg.thigh.len + leg.shin.len * 0.72;
    fit.arms.forEach((a, i) => {
      out.push([`upper${i}`, P.cloth, sleeve(a.upper, -0.05, 1.04, 1.45, { k1: 1.6 })]);
      out.push([`fore${i}`, P.cloth, sleeve(a.fore, -0.06, 0.9, 1.75, { k1: 2.5 })], [`fore${i}`, P.gold, band(a.fore, 0.9, 2.5, H * 0.004)]);
    });
    const hem = wy - H * 0.05 - drop;
    out.push(['hips', P.cloth, shell(waist, wy, hem, { rows: 8, flare: (v) => 0.97 + v * 0.98 + Math.sin(v * Math.PI) * 0.08 })]);
    out.push(['hips', P.gold, rim(waist, hem, H * 0.005, { k: 1.95 })], ['hips', P.gold, rim(waist, wy, H * 0.011, { k: 1.01 })]);
  } else {
    // a shirt or tunic: sleeves to the elbow and a hem below the belt
    fit.arms.forEach((a, i) => {
      out.push([`upper${i}`, P.cloth, sleeve(a.upper, -0.05, 0.78, 1.5, { k1: 1.42 })], [`upper${i}`, P.trim, band(a.upper, 0.78, 1.42, H * 0.0035)]);
    });
    if (!hipCloth) {
      out.push(['hips', P.cloth, shell(waist, wy, wy - H * 0.1, { rows: 3, flare: (v) => 0.97 + v * 0.25 })]);
      out.push(['hips', P.trim, rim(waist, wy - H * 0.1, H * 0.0035, { k: 1.22 })]);
    }
    out.push(...belt(fit, waist, wy, P));
  }
  return out;
}
function belt(fit, waist, wy, P) {
  const H = fit.H, r = {}, p = new THREE.Vector3();
  onRing(waist(wy, r), 0, wy, p, 1.03);
  return [['hips', P.strap, rim(waist, wy, H * 0.011, { k: 1.01 })], ['hips', P.gold, at(new THREE.BoxGeometry(H * 0.03, H * 0.028, H * 0.008), [0, wy, p.z + H * 0.008])]];
}

function buildHead(it, fit, plus) {
  const out = [], P = palette(it, plus), hd = fit.head, r = hd.r, style = headStyle(it);
  const snug = profile(hd.rings, fit.boxy ? 1.05 : 1.03, r * 0.035), boxy = (a) => 1 + (fit.boxy || 0) * Math.sin(2 * a) ** 2;
  const top = hd.top + r * 0.05, brow = hd.brow;
  // the measured rings stop just short of the crown; from there the last one closes in to a point
  const crown = hd.rings[hd.rings.length - 1].y, close = (v) => (v > 0.86 ? Math.cos(((v - 0.86) / 0.14) * Math.PI / 2) ** 0.6 : 1);
  // a bowl over the skull: `edge(a)` is how low it comes at each side of the head
  const bowl = (edge, mat, grow = 1) => {
    const ring = {};
    return ['head', mat, surf(10, 28, (u, v, o) => {
      const a = u * TAU, y = lerp(edge(a), top, v);
      onRing(snug(Math.min(y, crown), ring), a, y, o, grow * close(v) * boxy(a));
    }, { su: 8, sv: 3 })];
  };
  const main = P.main || (style === 'cap' ? P.hide : P.cloth);
  if (style === 'hat' || style === 'wizard') {
    const y = brow + r * 0.28, ring = snug(y), w = Math.max(ring.rx, ring.zf, ring.zb);
    const wiz = style === 'wizard';
    out.push(bowl(() => y, P.cloth, 1.02));
    // the brim dips a little front and back; a wizard's crown rises to a bent point
    out.push(['head', P.cloth, surf(2, 28, (u, v, o) => { const a = u * TAU, k = lerp(0.98, wiz ? 2.0 : 1.75, v); onRing(ring, a, y - v * r * 0.12 * Math.cos(a) ** 2, o, k); })]);
    out.push(['head', P.trim, rim(snug, y + r * 0.06, r * 0.05, { k: 1.03 })]);
    if (wiz) {
      out.push(['head', P.cloth, surf(8, 18, (u, v, o) => {
        const a = u * TAU, k = (1 - v) ** 1.25 * 0.9;
        o.set(Math.sin(a) * w * k, top - r * 0.25 + v * r * 2.1, ring.cz + Math.cos(a) * w * k - v * v * r * 0.9);
      })]);
    }
    return out;
  }
  if (style === 'turban') {
    // cloth wound round the head in overlapping bands, with a smooth crown
    out.push(bowl(() => brow + r * 0.3, P.cloth, 1.02));
    for (let i = 0; i < 3; i++) {
      const tilt = (i % 2 ? 1 : -1) * r * 0.12;
      out.push(['head', P.cloth, rim(snug, 0, r * 0.2, { k: 1.1 - i * 0.04, edge: (a) => brow + r * (0.32 + i * 0.17) + Math.sin(a) * tilt })]);
    }
    return out;
  }
  if (style === 'cap') {
    const edge = (a) => brow + r * lerp(0.22, -0.05, (1 - Math.cos(a)) / 2);
    out.push(bowl(edge, main), ['head', P.trim, rim(snug, 0, r * 0.045, { edge, k: boxy })]);
    out.push(['head', P.trim, at(cap(r * 0.09, Math.PI / 2, 8), [0, top - r * 0.02, snug(top).cz])]);
    return out;
  }
  // a helm: low at the back to guard the neck, open at the face, with a band round the brow
  const edge = (a) => brow + r * (Math.cos(a) > 0 ? lerp(-0.02, 0.06, Math.cos(a) ** 2) : lerp(-0.02, -0.62, Math.cos(a) ** 2));
  out.push(bowl(edge, main), ['head', P.trim, rim(snug, 0, r * 0.05, { edge, k: boxy })]);
  // a ridge over the crown from front to back
  out.push(['head', P.trim, surf(10, 4, (u, v, o) => {
    const a = lerp(0.35, Math.PI - 0.25, v), k = Math.sin(a), y = lerp(brow, top, k), ring = snug(Math.min(y, crown));
    o.set((u - 0.5) * r * 0.1, y + r * 0.035 * Math.sin(u * Math.PI), ring.cz + (Math.cos(a) > 0 ? ring.zf : ring.zb) * Math.cos(a) * close(k));
  })]);
  if (style === 'knight') {
    // a plume rising from the crown and sweeping back and down
    out.push(['head', cloth('#a8242a'), surf(10, 8, (u, v, o) => {
      const b = u * TAU, w = r * 0.2 * Math.sin(Math.PI * Math.min(1, v * 1.08 + 0.04)) ** 0.6;
      o.set(Math.cos(b) * w * 0.6, top + r * (0.7 * Math.sin(v * 2.4) - 0.75 * v * v) + Math.sin(b) * w, -r * (0.08 + 1.35 * v));
    })]);
    out.push(['head', P.gold, at(new THREE.CylinderGeometry(r * 0.07, r * 0.1, r * 0.16, 8), [0, top + r * 0.04, -r * 0.08])]);
  }
  if (style === 'horned') {
    for (const s of [-1, 1]) {
      const base = onRing(snug(brow + r * 0.45), s * 1.25, brow + r * 0.45, new THREE.Vector3());
      out.push(['head', steel('#e6dcc4'), surf(8, 8, (u, v, o) => {
        const a = u * TAU, k = r * 0.17 * (1 - v) ** 0.8;
        o.set(base.x + s * (v * r * 0.75 + Math.cos(a) * k * 0.4), base.y + v * v * r * 1.0 + Math.sin(a) * k, base.z - v * r * 0.35 + Math.cos(a) * k);
      })]);
    }
  }
  return out;
}

function buildLegs(it, fit, plus) {
  const out = [], P = palette(it, plus), H = fit.H, style = legStyle(it);
  // the seat of the trousers (a body with a tunic or loincloth of its own keeps that instead)
  if (fit.seat) {
    const hips = profile(fit.hips.rings, 1.09, H * 0.004), wy = fit.hips.rings[0].y;
    out.push(['hips', style === 'plate' ? P.under : style === 'mail' ? P.mail : P.cloth, shell(hips, wy, wy - H * 0.085, { rows: 3 })]);
  }
  fit.legs.forEach((l, i) => {
    const knee = l.shin.r1;
    if (style === 'plate') {
      out.push([`thigh${i}`, P.under, sleeve(l.thigh, 0.02, 1, 1.1)], [`shin${i}`, P.under, sleeve(l.shin, 0, 0.6, 1.1)]);
      // a plate over the front and sides of the thigh, a knee cap with a wing, and a greave
      out.push([`thigh${i}`, P.main, sleeve(l.thigh, 0.22, 0.92, 1.24, { a0: -2.2, a1: 2.2, cols: 12 })], [`thigh${i}`, P.trim, band(l.thigh, 0.92, 1.24, H * 0.004, { a0: -2.2, a1: 2.2 })]);
      out.push([`shin${i}`, P.main, at(cap(knee * 1.5, 1.9, 12), [0, 0, knee * 0.15], [Math.PI / 2, 0, 0], [1, 1.15, 1])]);
      out.push([`shin${i}`, P.trim, at(new THREE.CylinderGeometry(knee * 0.9, knee * 0.9, knee * 0.16, 12), [l.side * knee * 1.35, 0, 0], [0, 0, Math.PI / 2])]);
      out.push([`shin${i}`, P.main, sleeve(l.shin, 0.12, 0.93, 1.22, { k1: 1.3 })], [`shin${i}`, P.trim, band(l.shin, 0.12, 1.22, H * 0.004)], [`shin${i}`, P.trim, band(l.shin, 0.93, 1.3, H * 0.004)]);
    } else {
      const wide = style === 'wide', m = style === 'mail' ? P.mail : P.cloth;
      out.push([`thigh${i}`, m, sleeve(l.thigh, 0.02, 1.02, wide ? 1.35 : 1.13, { k1: wide ? 1.7 : 1.2 })]);
      out.push([`shin${i}`, m, sleeve(l.shin, -0.04, 0.9, wide ? 1.75 : 1.22, { k1: wide ? 1.5 : 1.2 })], [`shin${i}`, P.trim, band(l.shin, 0.9, wide ? 1.5 : 1.2, H * 0.0035)]);
      if (/studded/.test(it.id)) out.push([`shin${i}`, steel('#8f949c'), at(cap(knee * 1.35, 1.5, 10), [0, 0, knee * 0.25], [Math.PI / 2, 0, 0])]);
    }
  });
  return out;
}

// A shoe over the foot: heel to toe along z, arched over the top, open underneath
function shoe(f, k, rows = 9) {
  const w = f.w * k, len = (f.front + f.back) * (1 + (k - 1) * 0.5), z0 = -f.back * (1 + (k - 1) * 0.5), h = f.drop + f.top;
  return surf(rows, 10, (u, v, o) => {
    const b = u * Math.PI, heel = v < 0.14 ? Math.sqrt(1 - ((0.14 - v) / 0.14) ** 2) : 1, toe = v > 0.8 ? Math.sqrt(Math.max(0, 1 - ((v - 0.8) / 0.2) ** 2)) : 1;
    const width = w * (0.78 + 0.22 * smooth(0.2, 0.65, v)) * Math.max(0.02, heel * toe);
    const height = h * k * lerp(1, 0.74, smooth(0.3, 0.9, v)) * Math.max(0.05, Math.min(1, heel + 0.3) * (0.35 + 0.65 * toe));
    o.set(f.cx - Math.cos(b) * width, -f.drop + Math.sin(b) ** 0.7 * height, z0 + v * len);
  });
}
function buildFeet(it, fit, plus) {
  const out = [], P = palette(it, plus), H = fit.H, style = footStyle(it);
  fit.legs.forEach((l, i) => {
    const f = l.foot, on = l.meta ? `meta${i}` : `shin${i}`, s = l.meta || l.shin, from = l.meta ? 0.1 : 0.52;
    if (style === 'sandal') {
      // a sole and two straps
      out.push([`foot${i}`, P.hide, at(new THREE.BoxGeometry(f.w * 2.1, H * 0.008, (f.front + f.back) * 1.02), [f.cx, -f.drop - H * 0.002, (f.front - f.back) / 2])]);
      for (const z of [0.25, 0.6]) out.push([`foot${i}`, P.trim, surf(1, 8, (u, v, o) => { const b = u * Math.PI; o.set(f.cx - Math.cos(b) * f.w * 1.08, -f.drop + Math.sin(b) * (f.drop + f.top) * lerp(1.08, 0.8, z), lerp(-f.back, f.front, z) + v * H * 0.012); })]);
      return;
    }
    const main = style === 'sabaton' ? P.main : P.hide, k = style === 'sabaton' ? 1.2 : 1.15;
    out.push([on, main, sleeve(s, from, 1.03, 1.42, { k1: 1.3, add: H * 0.003 })], [on, P.trim, band(s, from, 1.42, H * 0.0045, { add: H * 0.003 })]);
    out.push([`foot${i}`, main, shoe(f, k)]);
    out.push([`foot${i}`, style === 'sabaton' ? P.trim : P.strap, at(new THREE.BoxGeometry(f.w * 2 * k, H * 0.008, (f.front + f.back) * 1.04), [f.cx, -f.drop - H * 0.001, (f.front - f.back) / 2 * 1.04])]);
    // a metal shoe is made of overlapping bands
    if (style === 'sabaton') for (const z of [0.45, 0.62, 0.78]) out.push([`foot${i}`, P.trim, surf(1, 8, (u, v, o) => { const b = u * Math.PI, hh = (f.drop + f.top) * k * lerp(1, 0.74, smooth(0.3, 0.9, z)) * 1.04; o.set(f.cx - Math.cos(b) * f.w * k * 1.03, -f.drop + Math.sin(b) ** 0.7 * hh, lerp(-f.back, f.front, z) * 1.08 + v * H * 0.006); })]);
    else if (/studded/.test(it.id)) out.push([`foot${i}`, steel('#8f949c'), at(cap(f.w * 1.05, Math.PI / 2, 8), [f.cx, -f.drop * 0.55, f.front * 0.78], [Math.PI / 2.6, 0, 0], [1, 1, 0.9])]);
  });
  return out;
}

// ---------- shields ----------
// A shield is modelled at the size a 1.8 m fighter carries, facing +z with its top at +y:
// a curved board or plate with a rolled rim, a boss, bands and rivets, and a grip behind.

const SHIELDS = {
  wooden_shield: { shape: 'round', r: 0.34, dome: 1.6, face: 'wood', rivets: 10 },
  copper_buckler: { shape: 'round', r: 0.2, dome: 0.5, boss: 0.38, rivets: 0 },
  iron_shield: { shape: 'round', r: 0.35, dome: 0.9, ring: 0.62, rivets: 12 },
  tower_shield: { shape: 'tower', w: 0.56, h: 1.02, curve: 0.42, bars: [0.3, -0.3] },
  runic_aegis: { shape: 'heater', w: 0.56, h: 0.76, curve: 0.55, runes: '#7ad0ff' },
};
const shieldSpec = (it) => SHIELDS[it.base || it.id] || (it.def >= 25 ? SHIELDS.runic_aegis : it.def >= 15 ? SHIELDS.tower_shield : it.look?.metal ? SHIELDS.iron_shield : SHIELDS.wooden_shield);

function buildShield(it, plus) {
  const S = shieldSpec(it), P = palette(it, plus), out = [];
  const round = S.shape === 'round';
  const W = round ? S.r * 2 : S.w, Hh = round ? S.r * 2 : S.h;
  // half the width at each height (v: 0 at the foot, 1 at the top)
  const half = (v) => {
    if (round) return S.r * Math.sqrt(Math.max(0, 1 - (2 * v - 1) ** 2));
    if (S.shape === 'tower') { const c = 0.07 / Hh, d = Math.max(0, c - Math.min(v, 1 - v)) / c; return W / 2 - 0.07 * (1 - Math.sqrt(1 - d * d)); }
    // a heater: square shoulders, then curving in to a point
    const c = 0.05 / Hh, d = Math.max(0, c - (1 - v)) / c;
    return (v > 0.58 ? W / 2 : W / 2 * Math.sin((v / 0.58) * Math.PI / 2) ** 0.75) - 0.05 * (1 - Math.sqrt(1 - d * d));
  };
  // how far forward the face bulges
  const bulge = (x, y) => (round ? -(x * x + y * y) / (2 * S.dome) : -(x * x) / (2 * S.curve));
  const face = S.face === 'wood' ? paint(it.look?.color || '#7a5634', { rough: 0.8, tex: 'wood', bump: 1 }) : P.main || P.hide;
  const rimMat = S.face === 'wood' ? steel('#70757c') : it.look?.trim ? steel(it.look.trim) : S.runes ? P.gold : P.trim;
  out.push([face, surf(16, 12, (u, v, o) => { const x = (u * 2 - 1) * half(v), y = (v - 0.5) * Hh; o.set(x, y, bulge(x, y)); }, { su: round ? 5 : 3, sv: 1 })]);
  const edge = [];
  for (let i = 0; i <= 28; i++) { const v = i / 28, x = half(v), y = (v - 0.5) * Hh; edge.push(new THREE.Vector3(x, y, bulge(x, y))); }
  for (let i = 27; i >= 1; i--) { const v = i / 28, x = -half(v), y = (v - 0.5) * Hh; edge.push(new THREE.Vector3(x, y, bulge(x, y))); }
  out.push([rimMat, pathTube(edge, round ? 0.017 : 0.02)]);
  const stud = (x, y, r = 0.013) => out.push([rimMat, at(cap(r, Math.PI / 2, 6), [x, y, bulge(x, y) + 0.002], [Math.PI / 2, 0, 0])]);
  if (round) {
    // an iron boss in the middle, a strengthening ring, and rivets round the edge
    const b = S.r * (S.boss || 0.26);
    out.push([S.face === 'wood' ? steel('#9ea4ac') : rimMat, at(cap(b, Math.PI / 2, 16), [0, 0, 0.004], [Math.PI / 2, 0, 0], [1, 0.8, 1])]);
    out.push([rimMat, at(new THREE.TorusGeometry(b * 1.04, 0.008, 5, 22), [0, 0, bulge(b, 0) + 0.006])]);
    if (S.ring) out.push([rimMat, at(new THREE.TorusGeometry(S.r * S.ring, 0.009, 5, 30), [0, 0, bulge(S.r * S.ring, 0) + 0.004])]);
    for (let i = 0; i < S.rivets; i++) { const a = (i / S.rivets) * TAU + 0.2; stud(Math.cos(a) * S.r * 0.86, Math.sin(a) * S.r * 0.86); }
  } else if (S.shape === 'tower') {
    // bands across the top and the foot, a boss between them, rivets at the corners
    for (const y of S.bars) {
      const w = W / 2 - 0.012;
      out.push([rimMat, surf(1, 10, (u, v, o) => { const x = (u * 2 - 1) * w; o.set(x, y * Hh + (v - 0.5) * 0.05, bulge(x, 0) + 0.006); })]);
      for (const k of [-0.8, -0.4, 0, 0.4, 0.8]) stud(k * w, y * Hh, 0.011);
    }
    out.push([rimMat, at(cap(0.085, Math.PI / 2, 16), [0, 0, 0.004], [Math.PI / 2, 0, 0], [1, 0.7, 1])]);
    out.push([rimMat, at(new THREE.TorusGeometry(0.095, 0.009, 5, 22), [0, 0, 0.004])]);
    for (const x of [-1, 1]) for (const y of [-1, 1]) stud(x * (W / 2 - 0.06), y * (Hh / 2 - 0.06));
  } else {
    // a ring of light round a gem, and a second ring of small lights
    const lit = paint(S.runes, { glow: 2.4, rough: 0.2 });
    out.push([lit, at(new THREE.TorusGeometry(0.15, 0.007, 5, 32), [0, 0.06, bulge(0.15, 0) + 0.008])]);
    out.push([lit, at(new THREE.OctahedronGeometry(0.05, 0), [0, 0.06, 0.012], [0, 0, 0], [0.8, 1.2, 0.45])]);
    out.push([rimMat, at(new THREE.TorusGeometry(0.07, 0.009, 5, 20), [0, 0.06, 0.004], null, [0.8, 1.2, 1])]);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; out.push([lit, at(new THREE.OctahedronGeometry(0.011, 0), [Math.cos(a) * 0.215, 0.06 + Math.sin(a) * 0.215, bulge(Math.cos(a) * 0.215, 0) + 0.008], [0, 0, a])]); }
  }
  // behind: a strap for the forearm and a grip for the hand
  const sy = round ? 0 : Hh * 0.08;
  for (const [y, w] of [[0.1, 0.014], [-0.12, 0.009]]) out.push([P.strap, at(new THREE.TorusGeometry(0.06, w, 5, 12, Math.PI), [0, sy + y, bulge(0.06, sy + y) - 0.008], [-Math.PI / 2, 0, 0], [1, 1, 1.6])]);
  return out;
}

const shieldCache = new Map();
// The shield on its own (worn on the arm, in the bag's pictures and on display stands)
export function shieldModel(item, plus = 0) {
  const key = `${item.id}|${plus >= 5 ? 5 : 0}`;
  if (!shieldCache.has(key)) shieldCache.set(key, group(buildShield(item, plus).map(([m, g]) => ['shield', m, g])));
  const g = new THREE.Group();
  for (const [, m, geo] of shieldCache.get(key)) { const o = new THREE.Mesh(geo, m); o.castShadow = true; g.add(o); }
  return g;
}

// ---------- putting it on ----------

// Shapes that share a place and a kind of surface become one
function group(parts) {
  const by = new Map();
  for (const [where, m, geo] of parts) {
    const k = `${where}|${m.kind}`;
    if (!by.has(k)) by.set(k, [where, matOf(m), []]);
    geo.tint = new THREE.Color(m.color);
    by.get(k)[2].push(geo);
  }
  return [...by.values()].map(([where, m, geos]) => [where, m, merge(geos)]);
}
const BUILD = { body: buildBody, head: buildHead, legs: buildLegs, feet: buildFeet };
const pieces = new Map();
const where = (fit, name) => {
  const i = Number(name.slice(-1));
  switch (name.slice(0, -1)) {
    case 'pad': return fit.arms[i].pad.on;
    case 'upper': return fit.arms[i].upper.on;
    case 'fore': return fit.arms[i].fore.on;
    case 'thigh': return fit.legs[i].thigh.on;
    case 'shin': return fit.legs[i].shin.on;
    case 'meta': return fit.legs[i].meta.on;
    case 'foot': return fit.legs[i].foot.on;
    default: return fit[name].on;
  }
};

// Put the armour in `worn` ({ head, body, legs, feet, shield }) on a body. Every mesh it adds goes
// through `tag`, so it can be taken off again. Bodies of the same race and stage share the shapes.
export function wearArmour(rig, worn, tag) {
  const fit = rig.fit;
  if (!fit) return;
  fit.hipCloth = !!rig.hipCloth;
  fit.seat = !rig.hipCloth;
  const who = `${rig.race}|${rig.form}|${rig.stage}|${rig.sculpt ? 1 : 0}`;
  for (const slot of ['body', 'legs', 'feet', 'head']) {
    const it = worn[slot];
    if (!it || !fit[slot === 'head' ? 'head' : 'arms']) continue; // (a head crowned with horns wears nothing)
    const covered = rig.cover && slot !== 'head';
    if (covered) tag(rig.cover(slot, matOf(mainOf(slot, it, palette(it, it.plus || 0)), true)));
    const key = `${who}|${slot}|${it.id}|${it.look?.color}|${it.plus >= 5 ? 5 : 0}`;
    tile = fit.H * 0.05;
    if (!pieces.has(key)) pieces.set(key, group(covered ? loosePlates(slot, it, fit, it.plus || 0) : BUILD[slot](it, fit, it.plus || 0)));
    for (const [name, m, geo] of pieces.get(key)) {
      const o = tag(new THREE.Mesh(geo, m));
      o.castShadow = true;
      where(fit, name).add(o);
    }
  }
  if (worn.shield && fit.arms[1]) {
    // strapped to the forearm: its face turned out from the body, its top towards the elbow
    const a = fit.arms[1], f = a.fore, s = tag(shieldModel(worn.shield, worn.shield.plus || 0));
    s.userData.shield = true; // (fightmotion.js: a guard with it raises it)
    const up = f.dir.clone().negate(), out = new THREE.Vector3(a.side, 0, 0);
    out.addScaledVector(up, -out.dot(up)).normalize();
    s.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(up, out), up, out));
    s.scale.setScalar(Math.max(0.5, fit.H / 1.8));
    s.position.copy(f.dir).multiplyScalar(f.len * 0.55).addScaledVector(out, f.r1 * 1.5 + fit.H * 0.012);
    f.on.add(s);
  }
}
