// Each forged blade drawn as it was hammered (Mohammed, 2026-12-26: every sword its own). The
// catalogue design gives the blade its kind (a broadsword, a falchion); the forge print (a look code,
// data/forgeprint.mjs lookCode) bends that one blade to the copy in hand:
//  - its width along the length follows the 12 slices as they were hammered, against the plain
//    outline, so a leaf blade swells, a broad one stays wide to the tip, a slice left thick shows;
//  - a rough hammer leaves the edge a little wavy, a master's hammer leaves it true;
//  - cracks and wear take small bites out of the edge (a broken piece is badly notched).
// The same code always gives the same blade (no Math.random), so every player sees the same sword.
//
// shapeBlade works on any blade mesh in place: the procedural ones (weaponforge.js, the blade's own
// space: width along x, length along y from the guard, thickness along z) and the Blender ones
// (public/models/items/<id>.glb, node "blade", laid out the same way). `axes` names which local
// axis is which, for a model laid out otherwise.
import { readLook } from '../data/forgeprint.mjs';
import { SEGMENTS, shapeFor, gripEnd } from '../data/forging.mjs';

const AX = { x: 0, y: 1, z: 2 };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// smooth noise along the blade, from the copy's own seed
function wave(seed, freq) {
  let s = seed >>> 0 || 1;
  const pts = Array.from({ length: freq + 2 }, () => { s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 >>> 0; return (s / 2 ** 32) * 2 - 1; });
  return (t) => { const x = clamp(t, 0, 1) * freq, i = Math.floor(x), f = x - i, k = f * f * (3 - 2 * f); return pts[i] + (pts[i + 1] - pts[i]) * k; };
}

// What the code means for the blade of catalogue piece `it`: width(t) and bite(t, side) for t from
// the guard (0) to the point (1). null when there is nothing to change.
export function bladeLook(it, code) {
  const L = readLook(code);
  if (!L || !it || it.kind !== 'weapon') return null;
  const plain = shapeFor(it, 0), from = gripEnd(it);
  const at = (arr, x) => { const u = clamp(x, 0, 1) * (SEGMENTS - 1), i = Math.min(SEGMENTS - 2, Math.floor(u)), f = u - i; return arr[i] + (arr[i + 1] - arr[i]) * f; };
  const ratio = (t) => { const x = from + t * (1 - from); return clamp(at(L.s, x) / 100 / Math.max(0.06, at(plain, x)), 0.72, 1.32); };
  const rough = { forge_hammer: 0.035, rough_hammer: 0.025, iron_hammer: 0.015, steel_hammer: 0.008, master_hammer: 0.002 }[L.h] ?? 0.015;
  const edge = wave(L.seed, 9);
  // where the bites are: a few for cracks, more as it wears; each [t, side, depth, width]
  const r = wave(L.seed ^ 0x5bd1e995, 40);
  const bites = [];
  const n = Math.min(14, L.k + (L.wear >= 3 ? L.wear - 2 : 0) * 2);
  for (let i = 0; i < n; i++) bites.push([0.1 + 0.8 * ((r(i / 40) + 1) / 2), i % 2 ? 1 : -1, Math.min(0.85, 0.25 + 0.06 * L.wear + 0.1 * (i < L.k)), 0.035 + 0.025 * ((r((i + 20) / 40) + 1) / 2)]);
  return {
    width: (t) => ratio(t) * (1 + rough * edge(t)),
    bite: (t, side) => { let b = 0; for (const [bt, bs, depth, w] of bites) if (bs === side) b = Math.max(b, depth * Math.max(0, 1 - Math.abs(t - bt) / w)); return b; },
    wear: L.wear,
  };
}

// Bends `geo` (a THREE.BufferGeometry, changed in place) to `look` (bladeLook). The blade's length is
// measured from the geometry itself; each ring of it keeps its own middle, so a curved blade stays curved.
export function shapeBlade(geo, look, axes = { len: 'y', wide: 'x', thick: 'z' }) {
  const pos = geo?.attributes?.position;
  if (!look || !pos) return geo;
  const li = AX[axes.len], wi = AX[axes.wide], a = pos.array, n = pos.count;
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < n; i++) { const v = a[i * 3 + li]; if (v < lo) lo = v; if (v > hi) hi = v; }
  const span = hi - lo;
  if (!(span > 0)) return geo;
  // each ring's middle and half-width, before any change
  const B = 64, mn = new Float32Array(B).fill(Infinity), mx = new Float32Array(B).fill(-Infinity);
  const ring = (t) => Math.min(B - 1, Math.floor(t * B));
  for (let i = 0; i < n; i++) { const b = ring((a[i * 3 + li] - lo) / span), w = a[i * 3 + wi]; if (w < mn[b]) mn[b] = w; if (w > mx[b]) mx[b] = w; }
  for (let i = 0; i < n; i++) {
    const t = (a[i * 3 + li] - lo) / span, b = ring(t);
    const mid = (mn[b] + mx[b]) / 2, half = (mx[b] - mn[b]) / 2;
    let d = a[i * 3 + wi] - mid;
    const out = half > 0 ? Math.abs(d) / half : 0;
    // a bite only takes the edge band, not the middle of the blade
    if (out > 0.55) d *= 1 - look.bite(t, Math.sign(d) || 1) * ((out - 0.55) / 0.45);
    a[i * 3 + wi] = mid + d * look.width(t);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingBox?.(); geo.computeBoundingSphere?.();
  return geo;
}
