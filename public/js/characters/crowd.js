// Townsfolk, guards and monsters cost the most to draw, so the world keeps a list of them and,
// a few times a second, hides the far ones and lets only the near ones cast shadows.
// bakeCharacter() also joins a finished character's still parts (same joint, same material) into
// one mesh each, so a person costs a few draw calls instead of eighty.
import * as THREE from 'three';
import { joinParts } from '../world/merge.js';

const crowd = new Set();
export const SEE_FAR = 75;   // townsfolk further than this are not drawn
export const SHADOW_FAR = 22; // and only those this close cast shadows

const DETAIL_NEAR = 12; // nearer than this a body shows every finger; further off, its lighter build

let seeFar = SEE_FAR; // (lower on phones: see world/quality.js crowdFar)
let seeMost = 40;     // and never more than this many at once, the nearest first (crowdMax)
export function setCrowdFar(m, most) { seeFar = m || SEE_FAR; seeMost = most || 40; }

export function joinCrowd(body) { crowd.add(body); return body; }

// A townsperson or guard who is only built when you come near, and taken apart again when you go
// far away, so a big city doesn't hold the bodies of everyone in it at once (on a phone that
// filled the memory and the page crashed). `make()` builds and dresses the body; `height` is about
// how tall they stand, until they are built. Until then the holder has no rig, and isShown() is false.
export function lazyCharacter(make, height = 1.8) {
  const holder = new THREE.Group();
  const stand = new THREE.Group(); // stands in for the body (children[0]) until it is built
  stand.visible = false;
  holder.add(stand);
  holder.userData.height = height;
  holder.userData.make = make;
  return joinCrowd(holder);
}
// bodies built per update (about ten times a second): one at a time, so no single frame pays for
// several (three at once made walking through a city hitch each time new townsfolk came into view)
const BUILD_EACH = 1;
const KEEP = 1.4;     // a built body is kept until it is this many times further than the drawing distance

function build(holder) {
  const real = bakeCharacter(holder.userData.make());
  holder.remove(holder.children[0]);
  holder.add(real);
  holder.children.unshift(holder.children.pop()); // the body is always children[0]
  holder.userData.rig = real.userData.rig;
  holder.userData.height = real.userData.height;
  holder.userData.lodShadow = undefined;
}
function unbuild(holder) {
  const real = holder.children[0];
  real.traverse((o) => {
    if (o.isSkinnedMesh) { o.skeleton?.dispose(); return; } // (the sculpted body's shape is shared)
    if (o.isMesh) o.geometry?.dispose();
  });
  closeUp.delete(builds.get(real));
  for (const q of builds.get(real) || []) if (q.own) { q.hi.dispose(); q.lo.dispose(); } // (the build not worn just now, too)
  const stand = new THREE.Group();
  stand.visible = false;
  holder.remove(real);
  holder.add(stand);
  holder.children.unshift(holder.children.pop());
  delete holder.userData.rig;
}

// Hide or show each one by its distance from (x, y, z), the camera. `buildEach` is how many new
// bodies may be built this time (behind the loading clouds every one in view is built at once).
// Only the nearest `seeMost` are drawn at all, however many stand about: a crowd costs by the head.
const seen = [], at = new THREE.Vector3();
// (-1/0/1 rather than the difference: a sort's fractional answer is a new number for the browser to clear, every comparison)
const nearerFirst = (p, q) => (p.userData.away < q.userData.away ? -1 : p.userData.away > q.userData.away ? 1 : 0);
export function updateCrowd(x, y, z, scene, buildEach = BUILD_EACH) {
  seen.length = 0;
  for (const b of crowd) {
    let top = b;
    while (top.parent) top = top.parent;
    if (top !== scene) { if (b.userData.inWorld) crowd.delete(b); continue; } // left the world (or not in yet)
    b.userData.inWorld = true;
    b.getWorldPosition(at);
    b.userData.away = Math.sqrt((at.x - x) ** 2 + (at.y - y) ** 2 + (at.z - z) ** 2) / Math.max(1, (b.userData.height || 1.8) / 2.2);
    seen.push(b);
  }
  seen.sort(nearerFirst);
  let built = 0, n = 0;
  for (const b of seen) {
    const d = b.userData.away;
    const far = b.userData.seeFar ? Math.max(b.userData.seeFar, seeFar) : seeFar;
    let show = d < far && n < seeMost;
    if (b.userData.make) {
      // (taken apart again when far off, or when a crowd of nearer ones has long hidden it)
      if (b.userData.rig && (d > far * KEEP + 10 || (!show && n >= seeMost * 2))) unbuild(b);
      else if (show && !b.userData.rig) { if (built < buildEach) { build(b); built++; } else show = false; }
      if (d < far) n++;
      if (!b.userData.rig) continue;
    } else if (d < far) n++;
    const inner = b.children[0];
    // (a hidden body's hundred-odd joints aren't worked out every frame either)
    if (inner && inner.visible !== show) { inner.visible = show; inner.matrixWorldAutoUpdate = show; }
    const shadow = show && d < SHADOW_FAR;
    if (b.userData.lodShadow !== shadow) {
      b.userData.lodShadow = shadow;
      b.traverse((o) => { if (o.isMesh) o.castShadow = shadow; });
    }
    // every finger and curve close by; the lighter build further off (a little slack, so one
    // standing right at the line doesn't flick between the two)
    const who = builds.has(b) ? b : inner, parts = show && who && builds.get(who);
    if (parts) {
      const near = d < (who.userData.fine ? DETAIL_NEAR + 2 : DETAIL_NEAR);
      if (who.userData.fine !== near) { who.userData.fine = near; wear(parts, near); }
      if (near && shadow) closeUp.add(parts); else closeUp.delete(parts);
    } else if (who) closeUp.delete(builds.get(who));
  }
}
// While the sun's shadows are drawn, the bodies close by wear their lighter build too: a shadow
// on the ground shows no fingers, and it halves what the people next to you cost.
const closeUp = new Set();
export function crowdShadowPass(on) { for (const parts of closeUp) wear(parts, !on); }
export const isShown = (b) => b.children[0]?.visible !== false && (!b.userData.make || !!b.userData.rig);

// Join the still parts of a dressed character. Parts the animation changes on their own (a slime's
// body, an aura) are left as they are. Call it after the gear is on, and only for characters whose
// gear never changes (townsfolk, guards, shopkeepers).
// A body with a rig is joined twice over: in full, and in a lighter build for when it stands
// further off than DETAIL_NEAR (round shapes with a third of the rings each way, and no separate
// finger joints). A townsperson in full is some 70,000 triangles in fifty pieces; forty of them in
// a plaza were most of what the game drew. updateCrowd() picks the build by distance.
const builds = new WeakMap(); // a baked body -> [{ mesh, hi, lo, own }] (lo null: not drawn far off)
const SMALL = 0.085; // a piece of its own smaller than this (metres, a finger joint) isn't drawn far off
function wear(parts, near) {
  for (const q of parts) {
    if (!q.lo) q.mesh.visible = near;
    else q.mesh.geometry = near ? q.hi : q.lo;
  }
}
export function bakeCharacter(body) {
  const rig = body.userData.rig;
  const keep = new Set();
  for (const k of ['body', 'core', 'aura', 'awakenFx']) rig?.[k]?.traverse((o) => keep.add(o));
  for (const w of rig?.wings || []) w.traverse((o) => keep.add(o));
  const groups = new Map(); // parent -> material -> meshes
  body.traverse((o) => {
    if (!o.isMesh || !o.visible || o.isSkinnedMesh || keep.has(o) || Array.isArray(o.material) || !o.parent || o.children.length) return;
    let byMat = groups.get(o.parent);
    if (!byMat) groups.set(o.parent, (byMat = new Map()));
    if (!byMat.has(o.material)) byMat.set(o.material, []);
    byMat.get(o.material).push(o);
  });
  const parts = rig ? [] : null;
  if (parts) body.updateMatrixWorld(true);
  for (const [parent, byMat] of groups) {
    for (const [mat, list] of byMat) {
      if (list.length < 2) {
        if (!parts) continue;
        // a piece on a joint of its own: its lighter shape far off, or nothing at all if it is tiny
        const m = list[0], g = m.geometry;
        if (!g.boundingSphere) g.computeBoundingSphere();
        if (g.boundingSphere.radius * m.matrixWorld.getMaxScaleOnAxis() < SMALL) parts.push({ mesh: m, hi: g, lo: null, own: false });
        else if (lowGeo(g) !== g) parts.push({ mesh: m, hi: g, lo: lowGeo(g), own: false });
        continue;
      }
      // (corners written straight into the joined mesh: copying every part first was half the time a
      // townsperson took to build, a stutter each time one came into view)
      const at = list.map((m) => { m.updateMatrix(); return m.matrix; });
      const merged = joinParts(list.map((m, i) => ({ geo: m.geometry, at: at[i], tint: null })), !!mat.map);
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = true; mesh.receiveShadow = true;
      for (const m of list) parent.remove(m);
      parent.add(mesh);
      if (parts && list.some((m) => lowGeo(m.geometry) !== m.geometry)) {
        parts.push({ mesh, hi: merged, lo: joinParts(list.map((m, i) => ({ geo: lowGeo(m.geometry), at: at[i], tint: null })), !!mat.map), own: true });
      }
    }
  }
  if (parts?.length) { builds.set(body, parts); body.userData.fine = true; }
  return body;
}

// The lighter shape of a round piece: the same corners, but only every third ring each way (a
// ball, a limb turned on a lathe, a ring). Kept per shape, since bodies share their shapes.
// Anything else, or a shape already light, is given back as it is.
const lows = new WeakMap();
function lowGeo(geo) {
  let lo = lows.get(geo);
  if (!lo) { lo = thin(geo) || geo; lows.set(geo, lo); }
  return lo;
}
const every = (segs) => { const m = Math.max(Math.min(segs, 5), Math.round(segs / 3)), out = []; for (let k = 0; k <= m; k++) out.push(Math.round((k * segs) / m)); return out; };
function thin(geo) {
  const p = geo.parameters, idx = geo.index, n = geo.attributes.position.count;
  if (!p || !idx) return null;
  // (these shapes lay their corners out as a grid: `rows` rings of `cols` corners)
  let rows = 0;
  if (geo.type === 'SphereGeometry') rows = Math.floor(p.heightSegments) + 1;
  else if (geo.type === 'LatheGeometry') rows = Math.floor(p.segments) + 1;
  else if (geo.type === 'CapsuleGeometry') rows = Math.floor(p.radialSegments) + 1;
  else if (geo.type === 'TorusGeometry') rows = Math.floor(p.radialSegments) + 1;
  const cols = rows ? n / rows : 0;
  if (rows < 4 || !Number.isInteger(cols) || cols < 4 || idx.count < 240) return null;
  const R = every(rows - 1), C = every(cols - 1);
  // which way round the shape's own triangles go, so the lighter ones face out too
  let turn = 0;
  for (let i = 0; i < idx.count && !turn; i += 3) {
    const a = idx.getX(i), b = idx.getX(i + 1), c = idx.getX(i + 2);
    const ra = Math.floor(a / cols), ca = a % cols;
    turn = Math.sign((Math.floor(b / cols) - ra) * ((c % cols) - ca) - (Math.floor(c / cols) - ra) * ((b % cols) - ca));
  }
  if (!turn) return null;
  const lo = new THREE.BufferGeometry();
  for (const [name, src] of Object.entries(geo.attributes)) {
    const size = src.itemSize, arr = new src.array.constructor(R.length * C.length * size);
    let o = 0;
    for (const r of R) for (const c of C) for (let k = 0; k < size; k++) arr[o++] = src.array[(r * cols + c) * size + k];
    lo.setAttribute(name, new THREE.BufferAttribute(arr, size, src.normalized));
  }
  const tris = [], W = C.length;
  for (let r = 0; r < R.length - 1; r++) {
    for (let c = 0; c < W - 1; c++) {
      const A = r * W + c, B = (r + 1) * W + c, D = A + 1, E = B + 1;
      if (turn > 0) tris.push(A, B, E, A, E, D); else tris.push(A, E, B, A, D, E);
    }
  }
  lo.setIndex(tris);
  lo.boundingSphere = geo.boundingSphere?.clone() ?? null;
  return lo;
}
