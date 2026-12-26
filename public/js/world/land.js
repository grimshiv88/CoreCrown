// The whole world as 3D land, streamed in around the player at real scale (1 unit = 1 metre).
// Near the player the ground is detailed and has trees, rocks and grass; further away it gets
// coarser; a low-detail "horizon" covers everything out to about 24 km so mountains show far off.
import * as THREE from 'three';
import { flatDisc } from './depthlayer.js';
import { sample, rememberHeight, vnoise, SEA_LEVEL, lakesWithLevels, isFrozen, LAKE_DRAWN, VOLCANOES, toWorld, cityFloorAt } from '../data/world-layout.mjs';
import { scenery, hideInstance, BREAKABLE, setSceneryQuality } from './scenery.js';
import { freezeStill } from './merge.js';
import { groundLook } from './groundlook.js';
import { featureOn } from '../features.mjs';

// the mixed soil, rock and sand up close (groundlook.js); off: one colour per point with a grey grain over it
const RICH = featureOn('groundlook');

export const CHUNK = 256;                 // metres per terrain tile
// (these change with the graphics quality; see quality.js)
let LODS = [[2, 64], [4, 32], [7, 16], [11, 8]]; // [tile distance up to, grid segments]
let VEG_RANGE = 3;                      // tiles with trees and rocks
let GRASS_RANGE = 1;                    // tiles with grass
const UV_SCALE = 7;                       // metres per repeat of the ground detail texture
const UV_WRAP = UV_SCALE * 1024;          // keeps texture coordinates small far from the centre
const FAR_SIZE = 48000;                  // the horizon (distant forests are drawn into its colours)
const FAR_SEGS = 240;
const FAR_RECENTRE = 4000;

// ---------- ground colours ----------

const C = (hex) => new THREE.Color(hex);
const PAL = {
  grass: C('#5a7a32'), grass2: C('#71903c'), forestFloor: C('#3c5426'), canopy: C('#2c4420'),
  dirt: C('#6e5a3e'), rock: C('#6c675e'), darkRock: C('#3d3833'), ash: C('#4a4440'),
  snow: C('#e9eef3'), sand: C('#cdb88a'), seabed: C('#6a6450'), deep: C('#3c4a48'),
  clay: C('#a8764a'), clay2: C('#c69a68'), fae: C('#4f9a68'), fae2: C('#6fb08a'),
  mud: C('#4a4630'), moss: C('#566a32'), dune: C('#d8b678'), dune2: C('#c49a5e'),
  ice: C('#a9c9d8'), ice2: C('#d6e6ee'),
  tundra: C('#9aa08a'), darkFloor: C('#1f2a17'), gold: C('#a39a48'), gold2: C('#b8a457'),
  jungle: C('#3f8a2c'), heath: C('#7a7a52'), cinder: C('#2a2220'), lavaRock: C('#6a2412'),
};
// the volcanoes' black cinder cones, with no snow on them (they are too hot), and red rock round the craters
const VOLCANO_AT = VOLCANOES.map(([px, py]) => toWorld(px, py));
const tmpC = new THREE.Color();
const NOTHING_NEAR = []; // (see colliders.near)

// The ground's colour at a point. With `layers` (the detailed tiles, see groundlook.js) the colour is
// the soil's alone, and how much bare rock (steep slopes) and sand (beaches, river banks) lie over
// it goes in layers.rock / layers.sand (layers.clay: the rock is the warrens' red clay); the shader
// mixes them by their bumps. Without, they are blended into the colour here.
const NO_LAYERS = { rock: 0, sand: 0, clay: 0 };
function groundColor(s, ny, wx, wz, far, out, layers = null) {
  const h = s.h;
  const n = vnoise(wx / 37, wz / 37);
  if (layers) Object.assign(layers, NO_LAYERS);
  // a frozen lake: pale blue ice, with whiter patches of snow blown over it
  if (s.ice) return out.copy(PAL.ice).lerp(PAL.ice2, Math.max(0, n - 0.35) * 1.4);
  if (h < -0.4) {
    out.copy(PAL.seabed).lerp(PAL.deep, Math.min(1, -h / 30));
    return out;
  }
  switch (s.look) {
    case 'heart':
      if (s.biome === 'plains') out.copy(PAL.gold).lerp(PAL.gold2, n).lerp(PAL.grass2, 0.25);
      else if (s.biome === 'jungle') out.copy(PAL.jungle).lerp(PAL.grass2, n * 0.6);
      else if (s.biome === 'highland') out.copy(PAL.grass).lerp(PAL.heath, 0.4 + n * 0.4);
      else out.copy(PAL.grass).lerp(PAL.grass2, n);
      out.lerp(far ? PAL.canopy : PAL.forestFloor, Math.min(1, s.forest * (far ? 1.3 : 1.1)));
      if (s.dark) out.lerp(PAL.darkFloor, Math.min(1, s.dark * 0.8));
      if (h > 260) out.lerp(PAL.rock, Math.min(1, (h - 260) / 300));
      break;
    case 'peaks': {
      out.copy(PAL.darkRock).lerp(PAL.ash, n);
      if (h < 300) out.lerp(PAL.grass, (1 - h / 300) * 0.7);
      let vd = Infinity;
      for (const v of VOLCANO_AT) vd = Math.min(vd, Math.hypot(wx - v.x, wz - v.z));
      const hot = vd < 9000 ? 1 - vd / 9000 : 0;
      if (h > 1100) out.lerp(PAL.snow, Math.min(1, (h - 1100) / 250) * (1 - Math.min(1, hot * 2.5)));
      if (hot > 0) out.lerp(PAL.cinder, Math.min(0.85, hot * 1.6));
      if (vd < 480) out.lerp(PAL.lavaRock, Math.min(1, (480 - vd) / 200) * (0.5 + n * 0.4));
      break;
    }
    case 'warrens':
      out.copy(PAL.clay).lerp(PAL.clay2, 0.5 + Math.sin(h / 6) * 0.5);
      out.lerp(PAL.dirt, n * 0.3);
      break;
    case 'fae':
      out.copy(PAL.fae).lerp(PAL.fae2, n);
      out.lerp(PAL.canopy, s.forest * (far ? 0.8 : 0.4));
      break;
    case 'mire':
      out.copy(PAL.mud).lerp(PAL.moss, n * 0.8 + s.forest * 0.4);
      break;
    case 'frost':
      out.copy(PAL.snow).lerp(PAL.tundra, Math.max(0, n - 0.55) * 1.5);
      break;
    case 'sun':
      out.copy(PAL.dune).lerp(PAL.dune2, n);
      break;
    default:
      out.copy(PAL.sand);
  }
  // steep slopes are bare rock
  const clay = s.look === 'warrens' || (layers && s.look === 'sun'); // (the deserts' cliffs: red sandstone)
  const rock = s.look === 'frost' ? (ny < 0.75 ? Math.min(1, (0.75 - ny) * 4) : 0) : ny < 0.82 ? Math.min(1, (0.82 - ny) * 4) : 0;
  // beaches and river banks
  const sand = h < 2.6 && s.look !== 'mire' ? Math.min(1, (2.6 - h) / 2) : 0;
  if (layers) { layers.rock = rock; layers.sand = sand; layers.clay = clay && rock ? 1 : 0; return out; }
  if (rock) out.lerp(clay ? PAL.clay : PAL.rock, rock);
  if (sand) out.lerp(PAL.sand, sand);
  return out;
}
const LAY = { rock: 0, sand: 0, clay: 0 };
// the layers as the tile's `ground` attribute stores them (0..255: rock, sand, clay, unused)
function putLayers(arr, k) {
  arr[k * 4] = Math.round(LAY.rock * 255); arr[k * 4 + 1] = Math.round(LAY.sand * 255); arr[k * 4 + 2] = LAY.clay * 255;
}

// ---------- textures made in code ----------

// Tileable noise, so the ground has fine detail up close without any downloaded images.
function tileNoise(size, period, seed) {
  const g = (ix, iy) => {
    const x = ((ix % period) + period) % period, y = ((iy % period) + period) % period;
    const s = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * period, fy = (y / size) * period;
      const ix = Math.floor(fx), iy = Math.floor(fy);
      const u = fx - ix, v = fy - iy;
      const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
      const a = g(ix, iy), b = g(ix + 1, iy), c = g(ix, iy + 1), d = g(ix + 1, iy + 1);
      out[y * size + x] = a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv;
    }
  }
  return out;
}

function detailTextures() {
  const size = 512;
  const layers = [[4, 0.35], [16, 0.3], [64, 0.22], [128, 0.13]].map(([p, w], i) => [tileNoise(size, p, i + 1), w]);
  const height = new Float32Array(size * size);
  for (const [l, w] of layers) for (let i = 0; i < height.length; i++) height[i] += l[i] * w;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < height.length; i++) {
    const v = Math.round(255 * (0.74 + height[i] * 0.3));
    img.data[i * 4] = v; img.data[i * 4 + 1] = v; img.data[i * 4 + 2] = Math.round(v * 0.97); img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return { map, height, size };
}

// A tileable normal map for rippling water.
function waterNormals() {
  const size = 256;
  const a = tileNoise(size, 8, 11), b = tileNoise(size, 24, 12);
  const h = (x, y) => {
    const i = ((y + size) % size) * size + ((x + size) % size);
    return a[i] * 0.6 + b[i] * 0.4;
  };
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (h(x + 1, y) - h(x - 1, y)) * 6, dy = (h(x, y + 1) - h(x, y - 1)) * 6;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      img.data[i] = (-dx / len * 0.5 + 0.5) * 255;
      img.data[i + 1] = (-dy / len * 0.5 + 0.5) * 255;
      img.data[i + 2] = (1 / len * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// The sea's surface, `size` across, lying on y = 0: rings of squares that grow wider away from the
// middle (it follows you about). One huge quad drew its depth so unevenly that the shore and any
// land just over the water flickered through it (see depthlayer.js). UVs as a plane of that size.
function seaGeometry(size) {
  const radii = [0];
  for (let r = 24; r < size * 0.71; r *= 1.3) radii.push(r);
  radii.push(size * 0.71);
  const SEG = 64, pos = [], uv = [], idx = [];
  for (let k = 0; k < radii.length; k++) {
    for (let i = 0; i <= SEG; i++) {
      const a = (i / SEG) * Math.PI * 2, x = Math.cos(a) * radii[k], z = Math.sin(a) * radii[k];
      pos.push(x, 0, z); uv.push(x / size + 0.5, 0.5 - z / size);
      if (k && i) { const p = (k - 1) * (SEG + 1) + i - 1, q = p + SEG + 1; idx.push(p, p + 1, q, p + 1, q + 1, q); } // (facing up)
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// ---------- one terrain tile ----------

const S = {};
// (a generator: it hands back control every few rows, so a tile can be built over several frames;
// see buildTile)
function* tileGeometrySteps(cx, cz, segs) {
  const step = CHUNK / segs;
  const ox = cx * CHUNK, oz = cz * CHUNK;
  const n = segs + 1;
  const b = n + 2; // with a border of one sample for smooth normals across tiles
  const hs = new Float32Array(b * b);
  const info = new Array(n * n);
  for (let j = -1; j <= n; j++) {
    for (let i = -1; i <= n; i++) {
      const wx = ox + i * step, wz = oz + j * step;
      const inner = i >= 0 && j >= 0 && i < n && j < n;
      const s = sample(wx, wz, inner ? {} : S);
      rememberHeight(wx, wz, s.h); // (for surfaceAt: the trees, grass and you stand on these points)
      // inside a great city's inner wall the land sinks out of sight: the city draws its own floors
      const city = cityFloorAt(wx, wz, 0.3);
      hs[(j + 1) * b + (i + 1)] = city ? city.flat - 2.5 : s.h;
      if (inner) info[j * n + i] = s;
    }
    if (j % 6 === 5) yield;
  }
  const skirtN = 4 * segs;
  const vCount = n * n + skirtN;
  const pos = new Float32Array(vCount * 3);
  const nor = new Float32Array(vCount * 3);
  const col = new Float32Array(vCount * 3);
  const uv = RICH ? null : new Float32Array(vCount * 2); // (the old look's grain picture; the mixed ground works from where each point is)
  const lay = RICH ? new Uint8Array(vCount * 4) : null;
  const uo = (((ox % UV_WRAP) + UV_WRAP) % UV_WRAP) / UV_SCALE;
  const vo = (((oz % UV_WRAP) + UV_WRAP) % UV_WRAP) / UV_SCALE;
  const far = segs <= 16;
  const nv = new THREE.Vector3();
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k = j * n + i;
      const H = (di, dj) => hs[(j + 1 + dj) * b + (i + 1 + di)];
      nv.set(H(-1, 0) - H(1, 0), 2 * step, H(0, -1) - H(0, 1)).normalize();
      pos[k * 3] = i * step; pos[k * 3 + 1] = H(0, 0); pos[k * 3 + 2] = j * step;
      nor[k * 3] = nv.x; nor[k * 3 + 1] = nv.y; nor[k * 3 + 2] = nv.z;
      groundColor(info[k], nv.y, ox + i * step, oz + j * step, far, tmpC, lay && LAY);
      col[k * 3] = tmpC.r; col[k * 3 + 1] = tmpC.g; col[k * 3 + 2] = tmpC.b;
      if (lay) putLayers(lay, k);
      else { uv[k * 2] = uo + (i * step) / UV_SCALE; uv[k * 2 + 1] = vo + (j * step) / UV_SCALE; }
    }
  }
  const idx = [];
  for (let j = 0; j < segs; j++) {
    for (let i = 0; i < segs; i++) {
      const a = j * n + i, b2 = a + 1, c = a + n, d = c + 1;
      idx.push(a, c, b2, b2, c, d);
    }
  }
  // Skirts: a strip hanging down around the edge hides cracks between tiles of different detail
  const ring = [];
  for (let i = 0; i < segs; i++) ring.push(i);
  for (let j = 0; j < segs; j++) ring.push(j * n + segs);
  for (let i = segs; i > 0; i--) ring.push(segs * n + i);
  for (let j = segs; j > 0; j--) ring.push(j * n);
  const drop = step * 1.5 + 6;
  ring.forEach((src, r) => {
    const k = n * n + r;
    pos[k * 3] = pos[src * 3]; pos[k * 3 + 1] = pos[src * 3 + 1] - drop; pos[k * 3 + 2] = pos[src * 3 + 2];
    for (let q = 0; q < 3; q++) { nor[k * 3 + q] = nor[src * 3 + q]; col[k * 3 + q] = col[src * 3 + q]; }
    if (lay) for (let q = 0; q < 4; q++) lay[k * 4 + q] = lay[src * 4 + q];
    else { uv[k * 2] = uv[src * 2]; uv[k * 2 + 1] = uv[src * 2 + 1]; }
  });
  for (let r = 0; r < ring.length; r++) {
    const a = ring[r], b2 = ring[(r + 1) % ring.length];
    const a2 = n * n + r, b3 = n * n + ((r + 1) % ring.length);
    idx.push(a, b2, a2, b2, b3, a2, a, a2, b2, b2, a2, b3); // both sides
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (lay) geo.setAttribute('ground', new THREE.BufferAttribute(lay, 4, true));
  else geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  return { geo, info, n, step };
}

// The ground of a built tile changed inside a box (a plot was levelled): work out just the points
// in the box again and move them, a few rows a frame, instead of throwing the whole 256 m tile away
// and building it (and its trees and grass) again. The old ground stays drawn until it's done.
const RINGS = new Map(); // segs -> Map(point -> its skirt points), see tileGeometrySteps
function skirtsOf(segs) {
  if (RINGS.has(segs)) return RINGS.get(segs);
  const n = segs + 1, ring = [];
  for (let i = 0; i < segs; i++) ring.push(i);
  for (let j = 0; j < segs; j++) ring.push(j * n + segs);
  for (let i = segs; i > 0; i--) ring.push(segs * n + i);
  for (let j = segs; j > 0; j--) ring.push(j * n);
  const m = new Map();
  ring.forEach((src, r) => { if (!m.has(src)) m.set(src, []); m.get(src).push(n * n + r); });
  RINGS.set(segs, m);
  return m;
}
function* tilePatchSteps(geo, cx, cz, segs, box) {
  const step = CHUNK / segs, n = segs + 1;
  const ox = cx * CHUNK, oz = cz * CHUNK;
  const i0 = Math.max(0, Math.floor((box.x0 - ox) / step)), i1 = Math.min(segs, Math.ceil((box.x1 - ox) / step));
  const j0 = Math.max(0, Math.floor((box.z0 - oz) / step)), j1 = Math.min(segs, Math.ceil((box.z1 - oz) / step));
  if (i0 > i1 || j0 > j1) return;
  // the heights, with a border of one point all round for the slopes (normals)
  const w = i1 - i0 + 3, hs = new Float32Array(w * (j1 - j0 + 3)), info = new Array(hs.length);
  for (let j = j0 - 1; j <= j1 + 1; j++) {
    for (let i = i0 - 1; i <= i1 + 1; i++) {
      const wx = ox + i * step, wz = oz + j * step;
      const s = sample(wx, wz, {});
      rememberHeight(wx, wz, s.h);
      const city = cityFloorAt(wx, wz, 0.3);
      const q = (j - j0 + 1) * w + (i - i0 + 1);
      hs[q] = city ? city.flat - 2.5 : s.h; info[q] = s;
    }
    if ((j - j0) % 6 === 5) yield;
  }
  const pos = geo.attributes.position, nor = geo.attributes.normal, col = geo.attributes.color, gr = geo.attributes.ground;
  const skirts = skirtsOf(segs), drop = step * 1.5 + 6, far = segs <= 16;
  const nv = new THREE.Vector3();
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const q = (j - j0 + 1) * w + (i - i0 + 1), k = j * n + i;
      nv.set(hs[q - 1] - hs[q + 1], 2 * step, hs[q - w] - hs[q + w]).normalize();
      pos.setY(k, hs[q]);
      nor.setXYZ(k, nv.x, nv.y, nv.z);
      groundColor(info[q], nv.y, ox + i * step, oz + j * step, far, tmpC, gr && LAY);
      col.setXYZ(k, tmpC.r, tmpC.g, tmpC.b);
      if (gr) putLayers(gr.array, k);
      for (const e of skirts.get(k) || []) {
        pos.setY(e, hs[q] - drop); nor.setXYZ(e, nv.x, nv.y, nv.z); col.setXYZ(e, tmpC.r, tmpC.g, tmpC.b);
        if (gr) for (let c = 0; c < 4; c++) gr.array[e * 4 + c] = gr.array[k * 4 + c];
      }
    }
  }
  pos.needsUpdate = nor.needsUpdate = col.needsUpdate = true;
  if (gr) gr.needsUpdate = true;
  geo.computeBoundingSphere();
}

// ---------- the horizon ----------

// Built a few rows at a time (a generator: each step is a row), so moving the horizon along as you
// travel never stalls a frame: it used to work out all 58,000 of its points in one go every 4 km
let FAR_INDEX = null; // (the triangles are the same every time)
function* farGeometrySteps(centreX, centreZ) {
  const n = FAR_SEGS + 1;
  const step = FAR_SIZE / FAR_SEGS;
  const hs = new Float32Array(n * n);
  const infos = new Array(n * n);
  const x0 = centreX - FAR_SIZE / 2, z0 = centreZ - FAR_SIZE / 2;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) { const s = sample(x0 + i * step, z0 + j * step, {}); hs[j * n + i] = s.h; infos[j * n + i] = s; }
    yield;
  }
  const pos = new Float32Array(n * n * 3);
  const nor = new Float32Array(n * n * 3);
  const col = new Float32Array(n * n * 3);
  const nv = new THREE.Vector3();
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k = j * n + i;
      const H = (di, dj) => hs[Math.min(n - 1, Math.max(0, j + dj)) * n + Math.min(n - 1, Math.max(0, i + di))];
      nv.set(H(-1, 0) - H(1, 0), 2 * step, H(0, -1) - H(0, 1)).normalize();
      // sit a little lower than the detailed tiles, so it never pokes through them
      pos[k * 3] = x0 + i * step - centreX; pos[k * 3 + 1] = hs[k] - 18; pos[k * 3 + 2] = z0 + j * step - centreZ;
      nor[k * 3] = nv.x; nor[k * 3 + 1] = nv.y; nor[k * 3 + 2] = nv.z;
      groundColor(infos[k], nv.y, x0 + i * step, z0 + j * step, true, tmpC);
      col[k * 3] = tmpC.r; col[k * 3 + 1] = tmpC.g; col[k * 3 + 2] = tmpC.b;
    }
    if (j % 8 === 7) yield;
  }
  if (!FAR_INDEX) {
    FAR_INDEX = new Uint32Array(FAR_SEGS * FAR_SEGS * 6);
    let q = 0;
    for (let j = 0; j < FAR_SEGS; j++) for (let i = 0; i < FAR_SEGS; i++) {
      const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
      FAR_INDEX.set([a, c, b, b, c, d], q); q += 6;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(new THREE.BufferAttribute(FAR_INDEX, 1));
  geo.computeBoundingSphere();
  return geo;
}

// ---------- collisions with trees and rocks ----------

// Does a solid thing stop a body whose feet are at `y`? Only between its foot and its drawn top:
// something built on an upper storey (`y` given) stops you only on that storey, a thing standing
// on the ground stops you only below its top (`groundOf` gives the ground under it), and a low thing
// you can climb onto (a log, a step) doesn't stop you once you are up to it.
export function solidAt(t, y, groundOf = null) {
  const top = t.y !== undefined ? t.y + (t.height || 8) : groundOf ? groundOf(t.x, t.z) + (t.height || 8) : Infinity;
  if (y >= top - 0.4) return false;
  if (t.y !== undefined && y + 1.7 < t.y - (t.sink || 0)) return false;
  if (t.step && t.y + t.height <= y + 0.8) return false;
  return true;
}

export function makeColliderGrid() {
  const cell = 8;
  const grid = new Map();
  const key = (cx, cz) => cx * 100003 + cz;
  let told = null; // (who wants to hear of each thing put up or taken away: the walk map, pathing.js)
  return {
    add(list) {
      for (const t of list) {
        const k = key(Math.floor(t.x / cell), Math.floor(t.z / cell));
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(t);
        told?.(t.x, t.z, t.r);
      }
    },
    remove(list) {
      for (const t of list) {
        const arr = grid.get(key(Math.floor(t.x / cell), Math.floor(t.z / cell)));
        if (!arr) continue;
        const i = arr.indexOf(t);
        if (i >= 0) { arr.splice(i, 1); told?.(t.x, t.z, t.r); }
      }
    },
    // `fn(x, z, r)` is told of everything added or removed from now on
    watch(fn) { told = fn; },
    // everything whose centre is within `r` of (x, z)
    // (one empty list is shared by every ask that finds nothing, most of them: don't change what you get)
    near(x, z, r) {
      let out = NOTHING_NEAR;
      const c0x = Math.floor((x - r) / cell), c1x = Math.floor((x + r) / cell);
      const c0z = Math.floor((z - r) / cell), c1z = Math.floor((z + r) / cell);
      for (let cx = c0x; cx <= c1x; cx++) {
        for (let cz = c0z; cz <= c1z; cz++) {
          const arr = grid.get(key(cx, cz));
          if (!arr) continue;
          // (plain arithmetic: Math.hypot and an empty list for every empty square made rubbish for
          // the browser to clear, megabytes a second in a city, and this is asked hundreds of times a frame)
          for (let i = 0; i < arr.length; i++) { const t = arr[i], dx = t.x - x, dz = t.z - z, far = r + t.r; if (dx * dx + dz * dz <= far * far) { if (out === NOTHING_NEAR) out = []; out.push(t); } }
        }
      }
      return out;
    },
    // `groundOf(x, z)`: the ground as drawn, under things that stand on it without a height of their
    // own (`y`). With it, everything stops you only up to its drawn top (a low wall, a planter, a
    // fence: you go over it once you are above it); without it (bodies with no height) they always do
    push(pos, radius, groundOf = null) {
      const cx = Math.floor(pos.x / cell), cz = Math.floor(pos.z / cell);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          const arr = grid.get(key(cx + dx, cz + dz));
          if (!arr) continue;
          for (let i = 0; i < arr.length; i++) {
            const t = arr[i];
            if (t.camOnly || !(t.r > 0)) continue; // (an awning or roof you walk under: it only stops the camera)
            const ox = pos.x - t.x, oz = pos.z - t.z;
            const min = t.r + radius;
            if (ox * ox + oz * oz >= min * min) continue; // (not touching: the usual case)
            const d = Math.sqrt(ox * ox + oz * oz);
            if (d <= 1e-4) continue;
            if (pos.y !== undefined && !solidAt(t, pos.y, groundOf)) continue;
            pos.x = t.x + (ox / d) * min;
            pos.z = t.z + (oz / d) * min;
          }
        }
      }
    },
  };
}

// ---------- the streaming world ----------

export function createLand(scene) {
  const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: RICH ? null : detailTextures().map, roughness: 0.95, metalness: 0 });
  groundMat.defines.CAUSTIC = ''; // (the light on shallow water beds: see realism.js)
  const look = RICH ? groundLook(groundMat, { rock: PAL.rock, clay: PAL.clay, sand: PAL.sand, sea: SEA_LEVEL }) : null;
  const farMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  // The horizon is coarse (a point every 200 m), so in a narrow valley it can rise above the real
  // ground. Wherever the detailed land is already drawn, the horizon is not drawn at all.
  const nearBox = { value: new THREE.Vector4(1, 1, -1, -1) }; // minX, minZ, maxX, maxZ (empty to start)
  farMat.onBeforeCompile = (sh) => {
    sh.uniforms.uNearBox = nearBox;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFarW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFarW = (modelMatrix * vec4(transformed, 1.0)).xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFarW;\nuniform vec4 uNearBox;')
      .replace('void main() {', 'void main() {\n  if (vFarW.x > uNearBox.x && vFarW.y > uNearBox.y && vFarW.x < uNearBox.z && vFarW.y < uNearBox.w) discard;');
  };
  const colliders = makeColliderGrid();
  const veg = scenery({ rock: PAL.rock, clay: PAL.clay, look });

  const tiles = new Map(); // key -> { mesh, segs, veg, cx, cz }
  const broken = new Set(); // small trees and bushes already broken this session
  const root = new THREE.Group();
  root.matrixAutoUpdate = false; // (it never moves; nor do the tiles and trees in it: see freezeStill)
  scene.add(root);
  root.add(veg.drawn); // (the trees, rocks and reeds of every tile, drawn together: see flora.js)

  // the sea, lakes and rivers all sit at sea level
  const normals = waterNormals();
  normals.repeat.set((FAR_SIZE * 1.4) / 14, (FAR_SIZE * 1.4) / 14);
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#1f4f62', roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.86, side: THREE.DoubleSide,
    normalMap: normals, normalScale: new THREE.Vector2(0.35, 0.35),
  });
  waterMat.defines.WATER = ''; // (see-through looking down, a mirror at a low angle: see realism.js)
  const water = new THREE.Mesh(seaGeometry(FAR_SIZE * 1.4), waterMat);
  water.position.y = SEA_LEVEL;
  water.receiveShadow = true;
  scene.add(water);

  // inland lakes, each with its own water surface
  const lakeMats = [], lakeDiscs = [];
  for (const L of lakesWithLevels()) {
    if (isFrozen(L)) continue; // (ice: the land itself is drawn flat and pale blue there)
    const n = normals.clone();
    n.repeat.set((L.r * 2.6) / 14, (L.r * 2.6) / 14);
    const lakeMat = waterMat.clone();
    lakeMat.normalMap = n;
    lakeMats.push(lakeMat);
    const disc = new THREE.Mesh(flatDisc(L.r * LAKE_DRAWN, 64, Math.max(8, (L.r * LAKE_DRAWN) / 12)), lakeMat);
    disc.position.set(L.x, L.level, L.z);
    disc.receiveShadow = true;
    disc.userData.reach = L.r * LAKE_DRAWN + 30000; // far lakes are hidden (the fog covers them anyway)
    lakeDiscs.push(disc);
    scene.add(disc);
  }

  let far = null;
  let farCentre = null;
  let farJob = null; // the next horizon, being built a few rows a frame (the old one stays till it's done)
  function placeFar(x, z, budgetMs) {
    const cx = Math.round(x / 1000) * 1000, cz = Math.round(z / 1000) * 1000;
    if (farJob?.cx !== cx || farJob?.cz !== cz) farJob = { it: farGeometrySteps(cx, cz), cx, cz };
    const t0 = performance.now();
    let r;
    do r = farJob.it.next(); while (!r.done && performance.now() - t0 < budgetMs);
    if (!r.done) return;
    const geo = r.value;
    if (far) { far.geometry.dispose(); far.geometry = geo; } else {
      far = new THREE.Mesh(geo, farMat);
      far.receiveShadow = false;
      scene.add(far);
    }
    far.position.set(cx, 0, cz);
    farCentre = { x: cx, z: cz };
    farJob = null;
  }

  const tkey = (cx, cz) => (cx + 1048576) * 2097152 + cz + 1048576; // (a number, not text: hundreds are asked for every frame)
  const lodFor = (d) => { for (const [r, s] of LODS) if (d <= r) return s; return 0; };

  // A tile being built a few rows a frame: key -> { segs, it }. Building a whole detailed tile
  // (4,500 points of the land) in one frame was the biggest stutter while walking.
  const building = new Map();
  // work on tile (cx, cz) for up to budgetMs; the finished tile, or null if it isn't done yet
  function buildTile(cx, cz, segs, d, budgetMs = Infinity) {
    const k0 = tkey(cx, cz);
    let b = building.get(k0);
    if (!b || b.segs !== segs) building.set(k0, (b = { segs, it: tileGeometrySteps(cx, cz, segs) }));
    const t0 = performance.now();
    let r;
    do r = b.it.next(); while (!r.done && performance.now() - t0 < budgetMs);
    if (!r.done) return null;
    building.delete(k0);
    const { geo } = r.value;
    const mesh = new THREE.Mesh(geo, groundMat);
    mesh.position.set(cx * CHUNK, 0, cz * CHUNK);
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    const k = tkey(cx, cz);
    const old = tiles.get(k);
    if (old) { root.remove(old.mesh); old.mesh.geometry.dispose(); }
    root.add(mesh);
    const t = { mesh, segs, cx, cz, veg: old?.veg || null, grass: old?.grass || null, noGrass: !!old?.noGrass, vegIt: old?.vegIt || null, grassIt: old?.grassIt || null };
    tiles.set(k, t);
    return t;
  }

  // Trees and grass for a tile, a few rows at a time: with `budgetMs` (while walking) each step stops
  // when its time is up and carries on next frame; the trees first, then the grass, never both in one
  // frame. Making a tile's grass in one go was a ~30 ms stall each time you came to a new tile (it
  // showed most going up mountains, where new tiles come into reach quickly).
  function setVeg(t, want, wantGrass, budgetMs = Infinity) {
    const t0 = performance.now();
    const run = (it) => { let r; do r = it.next(); while (!r.done && performance.now() - t0 < budgetMs); return r.done ? r.value : undefined; };
    if (want && !t.veg) {
      t.vegIt ||= veg.forTileSteps(t.cx, t.cz, CHUNK, (k) => broken.has(k));
      const v = run(t.vegIt);
      if (v === undefined) return;
      t.vegIt = null;
      t.veg = v;
      t.veg.sync();
      freezeStill(t.veg.group);
      root.add(t.veg.group);
      colliders.add(t.veg.solid);
      if (budgetMs !== Infinity && wantGrass && !t.grass && !t.noGrass) return;
    } else if (!want) {
      t.vegIt = null;
      if (t.veg) {
        root.remove(t.veg.group);
        colliders.remove(t.veg.solid);
        t.veg.dispose();
        t.veg = null;
      }
    }
    if (wantGrass && !t.grass && !t.noGrass) {
      t.grassIt ||= veg.grassSteps(t.cx, t.cz, CHUNK);
      const g = run(t.grassIt);
      if (g === undefined) return;
      t.grassIt = null;
      // (no grass grows here: remembered, so it isn't looked for again every frame, which it was,
      // all over the mountains, the snow and the deserts)
      t.grass = g; t.noGrass = !g;
      if (g) { freezeStill(g); root.add(g); }
    } else if (!wantGrass) {
      t.grassIt = null;
      if (t.grass) { root.remove(t.grass); t.grass.dispose(); }
      t.grass = null; t.noGrass = false;
    }
  }

  // Bring the land around (x, z) up to date. `budgetMs` limits the work per frame;
  // pass Infinity to build everything at once (used while the loading clouds are up).
  let lastX = 0, lastZ = 0;
  const keep = new Set(); // (the tiles wanted this frame: one set, emptied each time)
  function update(x, z, budgetMs = 6) {
    lastX = x; lastZ = z;
    look?.update(x, z);
    for (const t of tiles.values()) t.veg?.sync();
    for (const d of lakeDiscs) d.visible = Math.hypot(x - d.position.x, z - d.position.z) < d.userData.reach;
    if (!farCentre) placeFar(x, z, Infinity);
    else if (farJob || Math.hypot(x - farCentre.x, z - farCentre.z) > FAR_RECENTRE) placeFar(farJob && budgetMs !== Infinity ? farJob.cx : x, farJob && budgetMs !== Infinity ? farJob.cz : z, Math.min(budgetMs, 3));
    // snap the water to whole ripple repeats so the ripples don't jump when it moves
    water.position.set(Math.round(x / 1400) * 1400, SEA_LEVEL, Math.round(z / 1400) * 1400);

    const pcx = Math.floor(x / CHUNK), pcz = Math.floor(z / CHUNK);
    const maxR = LODS[LODS.length - 1][0];
    const jobs = [];
    keep.clear();
    for (let dz = -maxR; dz <= maxR; dz++) {
      for (let dx = -maxR; dx <= maxR; dx++) {
        const d = Math.max(Math.abs(dx), Math.abs(dz));
        const segs = lodFor(d);
        const cx = pcx + dx, cz = pcz + dz;
        const k = tkey(cx, cz);
        keep.add(k);
        const t = tiles.get(k);
        if (!t || t.segs !== segs) jobs.push({ cx, cz, segs, d, kind: 'tile' });
        const wantVeg = d <= VEG_RANGE, wantGrass = d <= GRASS_RANGE;
        if (t && (!!t.veg !== wantVeg || !!(t.grass || t.noGrass) !== wantGrass)) jobs.push({ cx, cz, d, kind: 'veg', wantVeg, wantGrass });
      }
    }
    for (const k of building.keys()) if (!keep.has(k)) building.delete(k);
    for (const [k, t] of tiles) {
      if (keep.has(k)) continue;
      setVeg(t, false, false);
      root.remove(t.mesh);
      t.mesh.geometry.dispose();
      tiles.delete(k);
    }
    jobs.sort((a, b) => a.d - b.d);
    const start = performance.now();
    const mending = runPatches(budgetMs);
    for (const j of jobs) {
      if (performance.now() - start > budgetMs) break;
      if (j.kind === 'tile') {
        const t = buildTile(j.cx, j.cz, j.segs, j.d, budgetMs === Infinity ? Infinity : Math.max(2, budgetMs - (performance.now() - start)));
        if (!t) break; // (carries on next frame)
        // its trees and grass come on a later frame (a 'veg' job), so one frame never pays for both
        // (when everything is built at once, behind the loading clouds, they come now)
        if (budgetMs === Infinity) setVeg(t, j.d <= VEG_RANGE, j.d <= GRASS_RANGE);
      } else {
        const t = tiles.get(tkey(j.cx, j.cz));
        if (t) setVeg(t, j.wantVeg, j.wantGrass, budgetMs === Infinity ? Infinity : Math.max(1, budgetMs - (performance.now() - start)));
      }
    }
    // the square around you where every detailed tile is built: the horizon is hidden inside it
    let r = maxR;
    for (const j of jobs) if (j.kind === 'tile' && j.d <= r && !tiles.has(tkey(j.cx, j.cz))) r = j.d - 1;
    if (r >= 0) nearBox.value.set((pcx - r) * CHUNK, (pcz - r) * CHUNK, (pcx + r + 1) * CHUNK, (pcz + r + 1) * CHUNK);
    else nearBox.value.set(1, 1, -1, -1);
    return jobs.length + mending;
  }

  // A tree that has come down (felling.js): it stops blocking and won't grow back when the land is
  // rebuilt, but it is still drawn (lying where it fell) until it is broken up
  function fellThing(entry) {
    colliders.remove([entry, ...(entry.roots || [])]);
    broken.add(entry.key);
  }
  // Break a bush or small tree: hide it, stop it blocking, and remember it
  function breakThing(entry) {
    hideInstance(entry.mesh, entry.index);
    fellThing(entry);
    return BREAKABLE[entry.kind];
  }

  // The ground changed inside a box (a plot was cleared or levelled): the tiles there are mended in
  // place over the next frames (see tilePatchSteps), and their trees, rocks and grass with them
  const patches = []; // [{ t, it, box }]
  function refreshAt(box) {
    for (const [k, t] of tiles) {
      const x0 = t.cx * CHUNK, z0 = t.cz * CHUNK;
      if (box.x1 < x0 || box.x0 > x0 + CHUNK || box.z1 < z0 || box.z0 > z0 + CHUNK) continue;
      patches.push({ t, k, box, it: tilePatchSteps(t.mesh.geometry, t.cx, t.cz, t.segs, box) });
      building.delete(k); // (a tile half-built from the old ground starts again)
    }
  }
  // work through the mending for up to budgetMs
  function runPatches(budgetMs) {
    const t0 = performance.now();
    while (patches.length && performance.now() - t0 < budgetMs) {
      const P = patches[0];
      if (tiles.get(P.k) !== P.t) { patches.shift(); continue; } // (rebuilt meanwhile, from the new ground)
      if (!P.it.next().done) continue;
      patches.shift();
      const t = P.t;
      if (t.veg) { colliders.remove(t.veg.refresh(P.box)); t.veg.sync(); }
      if (t.grass) veg.refreshGrass(t.grass, P.box);
    }
    return patches.length;
  }

  // graphics quality: how far the land, trees and grass reach (tiles catch up on the next updates)
  function setQuality(q) {
    LODS = q.lods; VEG_RANGE = q.veg; GRASS_RANGE = q.grass;
    look?.setLite(q.key === 'low');
    setSceneryQuality(q);
    for (const t of tiles.values()) { if (t.grass) { root.remove(t.grass); t.grass.dispose(); } t.grass = null; t.noGrass = false; t.grassIt = null; } // regrown at the new thickness
  }

  return {
    update,
    refreshAt,
    setQuality,
    colliders,
    breakThing,
    fellThing,
    animate(t) {
      // the ripples drift and swell, so the water looks like it moves (each repeat is 14 m)
      normals.offset.set(t * 0.03, t * 0.019);
      waterMat.normalScale.setScalar(0.3 + Math.sin(t * 0.7) * 0.08);
      for (const L of lakeMats) { L.normalMap.offset.set(t * 0.024, -t * 0.016); L.normalScale.copy(waterMat.normalScale); }
      veg.animate?.(t);
    },
    dispose() {
      for (const t of tiles.values()) { setVeg(t, false, false); t.mesh.geometry.dispose(); }
      tiles.clear();
      far?.geometry.dispose();
    },
  };
}
