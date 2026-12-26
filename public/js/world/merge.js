// Many small still meshes (a city's houses and walls) drawn as a few big ones: one mesh for each
// material, so the city costs a handful of draw calls instead of thousands.
import * as THREE from 'three';
import { addCamBlocksSteps } from './camblock.js';
import { setLayer } from './depthlayer.js';
import { FAR_LAYER } from './realism.js';

// Replace every mesh under `group` with merged meshes, one per material. Only for meshes that never
// move on their own: a mesh marked userData.moves (like a door) keeps its own place, but its parts
// are joined into it. Textured meshes keep their UVs.
// `cell` (metres): also split by squares of the ground this size, so far squares are skipped by
// the camera and by the sun's shadow. Meshes marked userData.detail (window frames, rails) go in
// meshes of their own marked userData.detailFar, which showDetail() hides beyond a distance.
// On a phone or tablet the small details (window frames, braces, rails) are not built at all: in a
// big city they were more than half of the houses' memory, and an iPhone closes a page that uses
// too much. They were only drawn within 50 m there anyway.
let leanDetail = false;
export function setLeanDetail(on) { leanDetail = !!on; }

export function mergeStill(group, opts) { return finish(mergeStillSteps(group, opts)); }
// Run steps to the end (a city is built a few steps a frame while you are still far off: see
// buildCitySteps in city.js; close by, or after a portal, it is built all at once)
export function finish(it) { let r; do r = it.next(); while (!r.done); return r.value; }
// mergeStill a step at a time: it pauses (yields) every few hundred pieces
export function* mergeStillSteps(group, { cell = 0 } = {}) {
  yield* addCamBlocksSteps(group); // (the camera's boxes round the big pieces, while they are still apart)
  group.updateMatrixWorld(true);
  const toLocal = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const buckets = new Map();
  const movers = [];
  const meshes = [];
  const walk = (o, isDetail) => {
    for (const c of [...o.children]) {
      if (c.userData.moves) { movers.push(c); continue; }
      const det = isDetail || !!c.userData.detail;
      if (c.isMesh && !Array.isArray(c.material) && !c.isSkinnedMesh && !c.userData.rig) meshes.push([c, det]);
      if (!c.userData.rig) walk(c, det);
    }
  };
  walk(group, false);
  const tmp = new THREE.Vector3();
  let n = 0;
  for (const [m, det] of meshes) {
    if (++n % 400 === 0) yield;
    m.parent.remove(m);
    if (det && leanDetail) continue;
    // (each piece is only measured and sorted here: its corners are written straight into the joined
    // mesh below, with no copy of every piece made first; that took most of a city's build time)
    const at = new THREE.Matrix4().multiplyMatrices(toLocal, m.matrixWorld);
    let key = '';
    if (cell) {
      const g = m.geometry;
      if (!g.boundingSphere) g.computeBoundingSphere();
      tmp.copy(g.boundingSphere.center).applyMatrix4(at);
      // (small details in squares a third the size: they are only drawn close by, and a whole
      // 120 m square of window frames, some 100,000 triangles, used to be drawn for one near corner)
      const c = det ? cell / 3 : cell;
      key = `${Math.floor(tmp.x / c)},${Math.floor(tmp.z / c)}`;
    }
    const look = sharedLook(m.material);
    const k = `${look.mat.uuid}|${key}|${det ? 1 : 0}`;
    if (!buckets.has(k)) buckets.set(k, { mat: look.mat, det, parts: [] });
    buckets.get(k).parts.push({ geo: m.geometry, at, tint: look.tint });
  }
  // empty groups left behind
  const empty = [];
  group.traverse((o) => { if (o !== group && !o.isMesh && !o.children.length && !o.userData.keep) empty.push(o); });
  for (const o of empty) o.parent?.remove(o);
  let size = 0;
  for (const { mat, det, parts } of buckets.values()) {
    if ((size += parts.length) > 400) { size = 0; yield; }
    const mesh = new THREE.Mesh(yield* bake(parts, !!mat.map), mat);
    mesh.castShadow = !det; mesh.receiveShadow = true;
    if (!det) mesh.onBeforeRender = mesh.onBeforeShadow = farOnceDrawn;
    if (det) mesh.userData.detailFar = true;
    else if (cell) mesh.userData.cellFar = true; // a whole patch of the city: hidden when far (showDetail)
    group.add(mesh);
  }
  for (const mv of movers) joinInto(mv);
  return group;
}

// A merged piece casts the far shadow (world.js farSun) from the first time it is drawn by the
// camera or the near shadow: by then its shape is on the graphics card anyway, so the far shadow
// never loads the shapes of pieces you haven't come near.
// farNews.n counts them, so world.js draws the far shadow again once new pieces have joined.
export const farNews = { n: 0 };
function farOnceDrawn() { this.layers.enable(FAR_LAYER); delete this.onBeforeRender; delete this.onBeforeShadow; farNews.n++; }

// Join the parts of a moving piece (a door leaf and its knob) into it
function joinInto(mover) {
  const parts = [];
  mover.traverse((o) => { if (o !== mover && o.isMesh && !Array.isArray(o.material)) parts.push(o); });
  if (!parts.length) return;
  mover.updateMatrixWorld(true);
  const toLocal = new THREE.Matrix4().copy(mover.matrixWorld).invert();
  const byMat = new Map();
  for (const m of parts) {
    if (!byMat.has(m.material)) byMat.set(m.material, []);
    byMat.get(m.material).push({ geo: m.geometry, at: new THREE.Matrix4().multiplyMatrices(toLocal, m.matrixWorld), tint: null });
    m.parent.remove(m);
  }
  for (const [mat, list] of byMat) {
    const mesh = new THREE.Mesh(finish(bake(list, !!mat.map)), mat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    mover.add(mesh);
  }
}

// Show the detail meshes under `group` only when (x, z) is within `far` metres of them
// cellFar: the city's patches (cells) further than this aren't drawn at all (quality.js)
export function showDetail(group, x, z, far = 90, cellFar = Infinity) {
  const p = new THREE.Vector3();
  for (const m of group.children) {
    const lim = m.userData.detailFar ? far : m.userData.cellFar ? cellFar : 0;
    if (!lim) continue;
    const s = m.geometry.boundingSphere;
    p.copy(s.center).applyMatrix4(group.matrixWorld);
    m.visible = Math.hypot(p.x - x, p.z - z) - s.radius < lim;
  }
}

// Houses come in many colours of the same few materials (plaster, timber, tiles, stone...). One
// mesh per colour per square of ground made a city about a thousand draw calls, so plain colours
// share one white material each and the colour goes on the corners of the shapes (vertex colours).
// Glowing, see-through or changing materials keep their own.
const shared = new Map();
function sharedLook(m) {
  if (!m.isMeshStandardMaterial || m.vertexColors || m.transparent || m.userData.own || (m.emissive && m.emissive.getHex() !== 0)) return { mat: m, tint: null };
  const key = [m.type, m.map?.uuid, m.normalMap?.uuid, m.roughnessMap?.uuid, m.roughness, m.metalness, m.side, m.flatShading, m.alphaTest,
    m.polygonOffset, m.polygonOffsetFactor, m.polygonOffsetUnits, m.depthWrite, m.userData.depthLayer].join('|');
  let s = shared.get(key);
  // (a copy loses its defines: the layer it is drawn on goes back on, see depthlayer.js)
  if (!s) {
    s = setLayer(m.clone(), m.userData.depthLayer); s.color.set(0xffffff); s.vertexColors = true;
    // matte stone, plaster and wood get their fine grain and weathering in the shader (see realism.js)
    if (m.metalness < 0.5 && m.roughness > 0.45) s.defines = { ...s.defines, DETAIL: '' };
    shared.set(key, s);
  }
  return { mat: s, tint: m.color };
}

// Things that never move again (a city's merged stone, the trees of a tile): their place is worked
// out once, and the game stops working it out again every frame for each of them (with ~14,000
// things in a city that was the biggest steady cost of a frame). Anything moving is left alone: a
// character (rig, or a townsperson built when near), a piece marked userData.moves, a light. Code that
// later turns or moves a frozen thing must call its updateMatrix() (see the doors in city.js).
export function freezeStill(o) {
  if (o.userData.rig || o.userData.make || o.userData.moves || o.isLight) return;
  o.updateMatrix();
  o.matrixAutoUpdate = false;
  for (const c of o.children) freezeStill(c);
}
// The same, all at once (a townsperson's still parts: see bakeCharacter in crowd.js)
export const joinParts = (parts, withUv) => finish(bake(parts, withUv));
// One mesh from many pieces: each piece's corners (one per corner of every triangle, so no index),
// moved by its matrix `at`, with its normals turned to match and, if `tint`, its colour on every corner
const nm = new THREE.Matrix3();
function* bake(parts, withUv) {
  let n = 0;
  for (const p of parts) n += p.geo.index ? p.geo.index.count : p.geo.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  const uv = withUv ? new Float32Array(n * 2) : null;
  const col = parts.some((p) => p.tint) ? new Float32Array(n * 3) : null;
  let o = 0;
  let since = 0;
  for (const { geo, at, tint } of parts) {
    if ((since += geo.index ? geo.index.count : geo.attributes.position.count) > 20000) { since = 0; yield; }
    const P = geo.attributes.position, N = geo.attributes.normal, U = uv && geo.attributes.uv;
    const idx = geo.index?.array, count = idx ? idx.length : P.count;
    const e = at.elements;
    const n3 = nm.getNormalMatrix(at).elements;
    const laid = uv && N && geo.userData.laid;
    for (let i = 0; i < count; i++, o++) {
      const v = idx ? idx[i] : i;
      const x = P.getX(v), y = P.getY(v), z = P.getZ(v);
      const w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]);
      pos[o * 3] = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w;
      pos[o * 3 + 1] = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w;
      pos[o * 3 + 2] = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w;
      if (N) {
        const a = N.getX(v), b = N.getY(v), c = N.getZ(v);
        const nx = n3[0] * a + n3[3] * b + n3[6] * c, ny = n3[1] * a + n3[4] * b + n3[7] * c, nz = n3[2] * a + n3[5] * b + n3[8] * c;
        const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; // (not Math.hypot: it makes garbage, and this runs for every corner)
        nor[o * 3] = nx / l; nor[o * 3 + 1] = ny / l; nor[o * 3 + 2] = nz / l;
      }
      if (laid) {
        // laid stone (see stoneBox): the blocks' texture is laid by where each corner ends up, so the
        // courses run on unbroken from one block to the next (no seam where two blocks meet, on a
        // wall top or round a bend, and the courses of a stepped wall line up)
        const px = pos[o * 3], py = pos[o * 3 + 1], pz = pos[o * 3 + 2], nx = nor[o * 3], nz = nor[o * 3 + 2];
        if (Math.abs(nor[o * 3 + 1]) > 0.7) { uv[o * 2] = px / laid; uv[o * 2 + 1] = pz / laid; }
        else { const l = Math.sqrt(nx * nx + nz * nz) || 1; uv[o * 2] = (px * -nz + pz * nx) / l / laid; uv[o * 2 + 1] = py / laid; }
      } else if (U) { uv[o * 2] = U.getX(v); uv[o * 2 + 1] = U.getY(v); }
      if (col && tint) { col[o * 3] = tint.r; col[o * 3 + 1] = tint.g; col[o * 3 + 2] = tint.b; }
    }
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (uv) merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (col) merged.setAttribute('color', new THREE.BufferAttribute(col, 3));
  merged.computeBoundingSphere();
  return merged;
}
