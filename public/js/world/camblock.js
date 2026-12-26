// What the third-person camera may not go into: the big still pieces of buildings (walls, roofs,
// floors, towers, gate leaves, spires). The camera's line from your head is tested against them,
// and the camera stops just in front of the first one, so it zooms in instead of going through a
// wall or under a roof. A box-shaped piece is kept as its box; any other shape (a round tower, a
// ring of floor with a hole, a gable) as its triangles, so its empty parts don't stop the camera.
// Everything is filed in squares of the ground, and only the few squares under the line are tested.
import * as THREE from 'three';

const CELL = 8; // (metres: the size of the squares)
const PAD = 0.06; // (a flat piece, like a roof sheet, still has some thickness to hit)
const MAX_TRIS = 6000; // (a piece with more triangles is left out: in a city those are only its walked-on ring floors, and
// the camera already stays above the ground)
const BOXY = new Set(['BoxGeometry', 'PlaneGeometry']);
const groups = new Set();
let stamp = 0;

// is it big enough to matter? (a wall or roof, not a post, a sign, a pot or a window frame)
function big(ex, ey, ez, moving) {
  const [a, b, c] = [ex, ey, ez].sort((p, q) => p - q);
  return moving ? b >= 0.8 && c >= 1.8 : b >= 0.9 && c >= 2 && a + b + c >= 3.4;
}
function solidLook(m) {
  return !Array.isArray(m) && m.depthWrite !== false && !(m.transparent && m.opacity < 0.5) && m.visible !== false;
}
// (row by row: x' = i0 x + i4 y + i8 z + i12, and so on)
const rows = (i) => [i[0], i[4], i[8], i[12], i[1], i[5], i[9], i[13], i[2], i[6], i[10], i[14]];
function boxEntry(bb, inv) {
  return { m: rows(inv.elements), lo: [bb.min.x - PAD, bb.min.y - PAD, bb.min.z - PAD], hi: [bb.max.x + PAD, bb.max.y + PAD, bb.max.z + PAD], seen: 0 };
}

// Remember the big pieces under `group`. mergeStill calls it before it takes the pieces apart;
// call it yourself for a group of pieces that is never merged. A group already done is left alone.
export function addCamBlocks(group) { const it = addCamBlocksSteps(group); while (!it.next().done); }
// The same a step at a time (mergeStillSteps: a city is built a few milliseconds a frame), pausing
// every few thousand triangles: the Emperors' Castle alone took a quarter of a second
export function* addCamBlocksSteps(group) {
  let work = 0;
  if (group.userData.camBlocks) return;
  group.userData.camBlocks = true;
  group.updateMatrixWorld(true);
  const toLocal = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const rel = new THREE.Matrix4(), inv = new THREE.Matrix4(), p = new THREE.Vector3(), bb = new THREE.Box3();
  const grid = new Map(), all = new THREE.Box3(), tris = [];
  // put `en` in every square under x0..x1, z0..z1 (in the group's space)
  const file = (en, x0, x1, z0, z1) => {
    for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) {
      for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++) {
        const k = cx * 100003 + cz;
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(en);
      }
    }
  };
  const fileBox = (en, box, toGroup) => {
    const w = bb.copy(box).applyMatrix4(toGroup);
    all.union(w);
    file(en, w.min.x, w.max.x, w.min.z, w.max.z);
  };
  const fileTris = (geo) => {
    const pos = geo.attributes.position, idx = geo.index;
    const n = (idx ? idx.count : pos.count) / 3;
    if (n > MAX_TRIS) return;
    for (let t = 0; t < n; t++) {
      const at = tris.length / 9;
      for (let k = 0; k < 3; k++) {
        p.fromBufferAttribute(pos, idx ? idx.getX(t * 3 + k) : t * 3 + k).applyMatrix4(rel);
        tris.push(p.x, p.y, p.z);
      }
      const q = tris, i = at * 9;
      bb.min.set(Math.min(q[i], q[i + 3], q[i + 6]), Math.min(q[i + 1], q[i + 4], q[i + 7]), Math.min(q[i + 2], q[i + 5], q[i + 8]));
      bb.max.set(Math.max(q[i], q[i + 3], q[i + 6]), Math.max(q[i + 1], q[i + 4], q[i + 7]), Math.max(q[i + 2], q[i + 5], q[i + 8]));
      all.union(bb);
      file(at, bb.min.x, bb.max.x, bb.min.z, bb.max.z);
    }
  };
  const walk = function* (o) {
    for (const c of o.children) {
      if ((work += 1) > 3000) { work = 0; yield; }
      if (c.userData.rig || c.userData.noCam || c.isSkinnedMesh || c.isSprite || c.isPoints || c.isLine || c.userData.camBlocks) continue;
      if (c.userData.moves) {
        // a door or a gate leaf: one box round all of it, which turns with it
        c.updateMatrixWorld(true);
        const toMover = new THREE.Matrix4().copy(c.matrixWorld).invert();
        const box = new THREE.Box3();
        c.traverse((m) => {
          if (!m.isMesh || !solidLook(m.material)) return;
          if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
          box.union(bb.copy(m.geometry.boundingBox).applyMatrix4(rel.multiplyMatrices(toMover, m.matrixWorld)));
        });
        const size = box.getSize(p);
        if (!box.isEmpty() && big(size.x, size.y, size.z, true)) {
          const en = boxEntry(box, inv.identity());
          en.mover = c;
          fileBox(en, box, rel.multiplyMatrices(toLocal, c.matrixWorld));
        }
        continue;
      }
      if (c.isMesh && solidLook(c.material) && c.geometry.attributes.position) {
        rel.multiplyMatrices(toLocal, c.matrixWorld);
        const geo = c.geometry;
        if (!geo.boundingBox) geo.computeBoundingBox();
        const e = rel.elements, g = geo.boundingBox;
        const ex = (g.max.x - g.min.x) * Math.hypot(e[0], e[1], e[2]), ey = (g.max.y - g.min.y) * Math.hypot(e[4], e[5], e[6]), ez = (g.max.z - g.min.z) * Math.hypot(e[8], e[9], e[10]);
        if ((c.userData.camSolid || big(ex, ey, ez, false)) && rel.determinant() !== 0) { // (camSolid: a step of a great stair, too thin on its own to count but solid all the same)
          if (BOXY.has(geo.type)) fileBox(boxEntry(g, inv.copy(rel).invert()), g, rel);
          else { fileTris(geo); work += (geo.index ? geo.index.count : geo.attributes.position.count) / 3; }
        }
      }
      yield* walk(c);
    }
  };
  yield* walk(group);
  if (!grid.size) return;
  const tri = new Float32Array(tris);
  groups.add({ group, grid, tri, triSeen: new Uint32Array(tri.length / 9), lo: all.min.toArray(), hi: all.max.toArray(), inv: new THREE.Matrix4(), seen: false });
}

// Is the group in the scene and shown?
function shown(o) {
  for (; o; o = o.parent) { if (!o.visible) return false; if (o.isScene) return true; }
  return false;
}

// The line o + t d (t from 0 to len) against the box lo..hi: the distance where it goes in, or
// (starting inside, like under an arch) where it comes out; Infinity if never.
// With `any`, only whether it passes through at all (1 or Infinity).
function slab(ox, oy, oz, dx, dy, dz, lo, hi, len, any = false) {
  let t0 = -Infinity, t1 = Infinity;
  for (let a = 0; a < 3; a++) {
    const o = a === 0 ? ox : a === 1 ? oy : oz, d = a === 0 ? dx : a === 1 ? dy : dz; // (no arrays made: this runs hundreds of times a frame)
    if (Math.abs(d) < 1e-9) { if (o < lo[a] || o > hi[a]) return Infinity; continue; }
    let u = (lo[a] - o) / d, v = (hi[a] - o) / d;
    if (u > v) { const w = u; u = v; v = w; }
    if (u > t0) t0 = u;
    if (v < t1) t1 = v;
    if (t0 > t1) return Infinity;
  }
  if (any) return t1 >= 0 && t0 <= len ? 1 : Infinity;
  const t = t0 >= 0 ? t0 : t1;
  return t >= 0 && t <= len ? t : Infinity;
}

// The line against triangle k of `tri` (both sides): the distance, or Infinity
function hitTri(tri, k, ox, oy, oz, dx, dy, dz, len) {
  const i = k * 9;
  const ax = tri[i], ay = tri[i + 1], az = tri[i + 2];
  const e1x = tri[i + 3] - ax, e1y = tri[i + 4] - ay, e1z = tri[i + 5] - az;
  const e2x = tri[i + 6] - ax, e2y = tri[i + 7] - ay, e2z = tri[i + 8] - az;
  const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
  const det = e1x * px + e1y * py + e1z * pz;
  if (Math.abs(det) < 1e-12) return Infinity;
  const f = 1 / det, sx = ox - ax, sy = oy - ay, sz = oz - az;
  const u = f * (sx * px + sy * py + sz * pz);
  if (u < 0 || u > 1) return Infinity;
  const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
  const v = f * (dx * qx + dy * qy + dz * qz);
  if (v < 0 || u + v > 1) return Infinity;
  const t = f * (e2x * qx + e2y * qy + e2z * qz);
  return t >= 0 && t <= len ? t : Infinity;
}

const mv = new THREE.Matrix4();
const NONE = [];
// How far the camera can go from `from` (a Vector3) along the unit direction `dir` before a
// building's piece is in the way; `len` if nothing is.
export function castCam(from, dir, len) {
  stamp++;
  let best = len;
  for (const G of groups) {
    if (!shown(G.group)) { if (G.seen && !G.group.parent) groups.delete(G); continue; } // (taken away: forgotten)
    G.seen = true;
    // the line in the group's own space (a boat moves, so this is done every time)
    const e = G.inv.copy(G.group.matrixWorld).invert().elements;
    const ox = e[0] * from.x + e[4] * from.y + e[8] * from.z + e[12], oy = e[1] * from.x + e[5] * from.y + e[9] * from.z + e[13], oz = e[2] * from.x + e[6] * from.y + e[10] * from.z + e[14];
    const dx = e[0] * dir.x + e[4] * dir.y + e[8] * dir.z, dy = e[1] * dir.x + e[5] * dir.y + e[9] * dir.z, dz = e[2] * dir.x + e[6] * dir.y + e[10] * dir.z;
    if (slab(ox, oy, oz, dx, dy, dz, G.lo, G.hi, best, true) === Infinity) continue;
    const ex = ox + dx * best, ez = oz + dz * best;
    for (let cx = Math.floor(Math.min(ox, ex) / CELL); cx <= Math.floor(Math.max(ox, ex) / CELL); cx++) {
      for (let cz = Math.floor(Math.min(oz, ez) / CELL); cz <= Math.floor(Math.max(oz, ez) / CELL); cz++) {
        for (const en of G.grid.get(cx * 100003 + cz) || NONE) {
          let t;
          if (typeof en === 'number') { // a triangle
            if (G.triSeen[en] === stamp) continue;
            G.triSeen[en] = stamp;
            t = hitTri(G.tri, en, ox, oy, oz, dx, dy, dz, best);
          } else {
            if (en.seen === stamp) continue;
            en.seen = stamp;
            // (a door: where it is now)
            const m = en.mover ? rows(mv.copy(G.group.matrixWorld).invert().multiply(en.mover.matrixWorld).invert().elements) : en.m;
            t = slab(m[0] * ox + m[1] * oy + m[2] * oz + m[3], m[4] * ox + m[5] * oy + m[6] * oz + m[7], m[8] * ox + m[9] * oy + m[10] * oz + m[11],
              m[0] * dx + m[1] * dy + m[2] * dz, m[4] * dx + m[5] * dy + m[6] * dz, m[8] * dx + m[9] * dy + m[10] * dz, en.lo, en.hi, best);
          }
          if (t < best) best = t;
        }
      }
    }
  }
  return best;
}

// (tests) how many groups, boxes and triangles are kept
export function camBlockStats() {
  let boxes = 0, tris = 0, shownGroups = 0;
  for (const G of groups) {
    const s = new Set();
    for (const a of G.grid.values()) for (const en of a) if (typeof en !== 'number') s.add(en);
    boxes += s.size; tris += G.tri.length / 9;
    if (shown(G.group)) shownGroups++;
  }
  return { groups: groups.size, shownGroups, boxes, tris };
}
