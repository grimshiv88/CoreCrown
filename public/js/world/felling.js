// Trees that come down. A tree you chop through (or one a gale brings down, see hazards.js) tips
// over away from you about its foot, slowly at first and faster as it goes, hits the ground with a
// crash and a little bounce, and leaves a stump. It lies there as a fallen trunk: chop it again and
// pieces of wood split off and land beside it, to be picked up (the use key). The last blow breaks
// what is left, and its last pieces scatter. A trunk nobody chops is gone after a while, and so
// are wood pieces and stumps, so the forest never fills up (and nothing here costs much to draw).
//
// All of it is your own game's: like a broken bush, a felled tree is gone for this session only.
import * as THREE from 'three';
import { BREAKABLE } from './scenery.js';
import { SALTWOOD, saltwoodFrom } from '../data/goods.mjs';

const G = 9.8;
const LIE_SECS = 300;       // a fallen trunk nobody chops is gone after 5 minutes...
const MAX_DOWN = 6;         // ...and only so many lie about at once (the oldest goes first)
const PIECE_SECS = 600;     // wood pieces lie 10 minutes
const MAX_PIECES = 96;
const STUMP_SECS = 1800;    // stumps stay half an hour
const MAX_STUMPS = 40;
export const FALLS = new Set(['young', 'dead', 'pine', 'snowpine', 'oak', 'swamp', 'glow', 'great']); // (bushes, reeds and cacti just break)
export const WOOD_NEAR = 3; // metres: you pick up every piece this close at once
// pieces that are not plain wood are tinted (reeds from a swamp tree, Lumari dust from a glowing one,
// pale Saltwood from a tree that grew on an island)
const TINT = { reed: '#9fc06a', fae_dust: '#e8a8ff', saltwood: '#e8e0d0' };

export function createFelling({ scene, land, groundAt, sound }) {
  const m4 = new THREE.Matrix4(), m5 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), v2 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const col = new THREE.Color(), eul = new THREE.Euler();
  const bark = new THREE.MeshLambertMaterial({ color: '#5b4330' }), heart = new THREE.MeshLambertMaterial({ color: '#c9a273' });

  // ---------- stumps ----------
  const stumpMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.9, 1, 1, 9).translate(0, 0.5, 0), [bark, heart, bark], MAX_STUMPS);
  stumpMesh.count = 0;
  stumpMesh.frustumCulled = false; // (a handful of tiny things, scattered far apart)
  stumpMesh.receiveShadow = true;
  scene.add(stumpMesh);
  const stumps = []; // { col, at }
  function addStump(e, now) {
    const r = Math.max(0.12, e.r || 0.2) * 1.05, h = 0.35 + r * 0.6, y = e.y ?? groundAt(e.x, e.z);
    if (stumps.length >= MAX_STUMPS) land.colliders.remove([stumps.shift().col]);
    // you step up onto it; it reaches a little into the slope it stands on
    const c = { x: e.x, z: e.z, r, y, height: h, step: true, kind: 'stump' };
    land.colliders.add([c]);
    stumps.push({ col: c, at: now, h });
    drawStumps();
  }
  function drawStumps() {
    stumps.forEach((s, i) => stumpMesh.setMatrixAt(i, m4.compose(v.set(s.col.x, s.col.y - 0.25, s.col.z), q.identity(), v2.set(s.col.r, s.h + 0.25, s.col.r))));
    stumpMesh.count = stumps.length;
    stumpMesh.instanceMatrix.needsUpdate = true;
  }

  // ---------- wood pieces ----------
  const pieceGeo = new THREE.CylinderGeometry(0.11, 0.12, 0.55, 7).rotateZ(Math.PI / 2);
  const pieceMesh = new THREE.InstancedMesh(pieceGeo, [bark, heart, heart], MAX_PIECES);
  pieceMesh.count = 0;
  pieceMesh.frustumCulled = false;
  pieceMesh.castShadow = true;
  pieceMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PIECES * 3).fill(1), 3);
  scene.add(pieceMesh);
  const pieces = []; // { id, x, y, z, vx, vy, vz, yaw, roll, spin, rest, at }
  let piecesMoved = false;
  // a piece flies off from (x, y, z), mostly out to the side `sx, sz` and up
  function throwPiece(id, x, y, z, sx, sz, now) {
    if (pieces.length >= MAX_PIECES) pieces.shift();
    const a = Math.atan2(sx, sz) + (Math.random() - 0.5) * 1.6, sp = 1.5 + Math.random() * 2.5;
    pieces.push({ id, x, y, z, vx: Math.sin(a) * sp, vy: 2.5 + Math.random() * 2.5, vz: Math.cos(a) * sp, yaw: Math.random() * 6.3, roll: 0, spin: (Math.random() - 0.5) * 14, rest: false, at: now });
    piecesMoved = true;
  }
  function stepPieces(dt, now) {
    for (let i = pieces.length - 1; i >= 0; i--) {
      const p = pieces[i];
      if (now - p.at > PIECE_SECS) { pieces.splice(i, 1); piecesMoved = true; continue; }
      if (p.rest) continue;
      p.vy -= G * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.roll += p.spin * dt;
      const floor = groundAt(p.x, p.z, p.y + 1) + 0.11;
      if (p.y <= floor) {
        p.y = floor;
        // a bounce or two, then it lies on its side
        if (p.vy < -2.5) { p.vy *= -0.3; p.vx *= 0.5; p.vz *= 0.5; p.spin *= 0.5; } else { p.rest = true; p.roll = Math.round(p.roll / Math.PI) * Math.PI; }
      }
      piecesMoved = true;
    }
    if (!piecesMoved) return;
    piecesMoved = false;
    pieces.forEach((p, i) => {
      pieceMesh.setMatrixAt(i, m4.compose(v.set(p.x, p.y, p.z), q.setFromEuler(eul.set(p.roll, p.yaw, 0, 'YXZ')), one));
      pieceMesh.setColorAt(i, col.set(TINT[p.id] || '#ffffff'));
    });
    pieceMesh.count = pieces.length;
    pieceMesh.instanceMatrix.needsUpdate = true;
    pieceMesh.instanceColor.needsUpdate = true;
  }

  // ---------- trees coming down and lying ----------
  const down = []; // { e, base, foot, axis, dir: [x, z], len, angle, w, top, state: 'fall' | 'down', at, left: [[id, n]], onLand }
  let clock = 0;
  function gone(d) { land.breakThing(d.e); down.splice(down.indexOf(d), 1); }

  // how far over the tree goes before it rests on the ground (more on a downhill slope, less uphill)
  function restAngle(e, dx, dz, len, y0) {
    const clear = Math.min(1.5, len * 0.1); // (its branches hold the trunk up off the ground a little)
    for (let a = 1.0; a < 1.75; a += 0.05) {
      const r = len * 0.8 * Math.sin(a);
      if (y0 + len * 0.8 * Math.cos(a) <= groundAt(e.x + dx * r, e.z + dz * r, y0 + len) + clear) return a;
    }
    return 1.75;
  }
  // how long it takes to come down (for the creak): a rod tipping about its foot
  function fallTime(len, top) {
    let a = 0.08, w = 0.15, t = 0;
    while (a < top && t < 8) { w += (1.5 * G / len) * Math.sin(a) * 0.02; a += w * 0.02; t += 0.02; }
    return t;
  }

  // Bring a standing tree down, toward (dx, dz). `onLand(d)` runs as it hits the ground.
  function fell(e, dx, dz, onLand = null) {
    if (!e?.mesh || e.index == null || e.fallen) return null;
    const n = Math.hypot(dx, dz) || 1;
    dx /= n; dz /= n;
    e.fallen = true;
    land.fellThing(e); // (no longer in anyone's way, and it won't grow back when the land is rebuilt)
    while (down.length >= MAX_DOWN) gone(down[0]);
    const y0 = e.y ?? groundAt(e.x, e.z), len = Math.max(1.5, e.height || 4);
    e.mesh.getMatrixAt(e.index, m4);
    const inv = m5.copy(e.mesh.matrixWorld).invert();
    const d = {
      e, base: m4.clone(), dir: [dx, dz], len, y0,
      foot: new THREE.Vector3(e.x, y0, e.z).applyMatrix4(inv),
      axis: new THREE.Vector3(dz, 0, -dx).transformDirection(inv),
      angle: 0.08, w: 0.15, top: restAngle(e, dx, dz, len, y0), state: 'fall', at: clock, onLand,
      left: (BREAKABLE[e.kind]?.drops || []).map(([id, a, b]) => [id, a + Math.floor(Math.random() * (b - a + 1))]),
    };
    // a tree that grew on an island is Saltwood too (found on no continent: see goods.mjs)
    const logs = d.left.find((l) => l[0] === 'log')?.[1];
    if (e.isle && logs) d.left.push([SALTWOOD, saltwoodFrom(logs)]);
    down.push(d);
    addStump(e, clock);
    sound?.creak(fallTime(len, d.top));
    lean(d);
    return d;
  }
  function lean(d) {
    const { e, foot } = d;
    m4.makeTranslation(foot.x, foot.y, foot.z).multiply(m5.makeRotationFromQuaternion(q.setFromAxisAngle(d.axis, d.angle))).multiply(m5.makeTranslation(-foot.x, -foot.y, -foot.z)).multiply(d.base);
    e.mesh.setMatrixAt(e.index, m4);
    e.mesh.instanceMatrix.needsUpdate = true;
  }

  // Chop at fallen trunks from (x, z): the one whose trunk passes within `reach` of you.
  // `power` is how hard the blow is; it splits off that many pieces (at least one). Returns
  // { pieces, done } or null when there is no fallen trunk in reach.
  function chop(x, z, reach, power) {
    let best = null, bd = Infinity, bt = 0;
    for (const d of down) {
      if (d.state !== 'down') continue;
      // the trunk lies from its foot out along `dir`
      const lx = x - d.e.x, lz = z - d.e.z, L = d.len * 0.85 * Math.sin(d.top);
      const t = Math.max(0, Math.min(L, lx * d.dir[0] + lz * d.dir[1]));
      const dist = Math.hypot(lx - d.dir[0] * t, lz - d.dir[1] * t) - Math.max(0.3, d.e.r || 0.3);
      if (dist < reach && dist < bd) { best = d; bd = dist; bt = t; }
    }
    if (!best) return null;
    const d = best;
    d.at = clock; // (being worked on: it stays)
    const wood = d.left.find((l) => l[0] === 'log' && l[1] > 0);
    const out = wood ? Math.min(wood[1], Math.max(1, Math.round(power / 2))) : 0;
    // where the blade bit: on the trunk, at the height it lies there
    const px = d.e.x + d.dir[0] * bt, pz = d.e.z + d.dir[1] * bt, py = Math.max(groundAt(px, pz, d.y0 + 2) + 0.3, d.y0 + bt / Math.tan(d.top) + 0.3);
    const side = (Math.random() < 0.5 ? 1 : -1);
    for (let i = 0; i < out; i++) throwPiece('log', px, py, pz, d.dir[1] * side, -d.dir[0] * side, clock);
    if (wood) wood[1] -= out;
    sound?.chop();
    const done = d.left.every((l) => l[0] !== 'log' || l[1] <= 0);
    if (done) {
      // the last blow: what is left breaks up, and the rest of it (reeds, fae dust...) scatters too
      for (const [id, n] of d.left) for (let i = 0; i < n; i++) {
        const t = Math.random() * d.len * 0.7 * Math.sin(d.top);
        throwPiece(id, d.e.x + d.dir[0] * t, d.y0 + 0.6, d.e.z + d.dir[1] * t, Math.random() - 0.5, Math.random() - 0.5, clock);
      }
      sound?.crash(0.5);
      gone(d);
    }
    return { pieces: out, done, at: new THREE.Vector3(px, py + 0.5, pz) };
  }

  // the wood (and whatever else) lying within WOOD_NEAR of (x, z): [[id, n], ...]
  function woodNear(x, z) {
    const got = new Map();
    for (const p of pieces) if (p.rest && Math.abs(p.x - x) < WOOD_NEAR && Math.abs(p.z - z) < WOOD_NEAR && Math.hypot(p.x - x, p.z - z) < WOOD_NEAR) got.set(p.id, (got.get(p.id) || 0) + 1);
    return [...got];
  }
  // pick them up: `put(id, n)` puts them in your bag (false if it is full); what didn't fit stays
  function takeWood(x, z, put) {
    const took = [];
    for (const [id, n] of woodNear(x, z)) {
      if (!put(id, n)) continue;
      took.push([id, n]);
      for (let i = pieces.length - 1; i >= 0; i--) { const p = pieces[i]; if (p.id === id && p.rest && Math.hypot(p.x - x, p.z - z) < WOOD_NEAR) pieces.splice(i, 1); }
      piecesMoved = true;
    }
    return took;
  }

  function update(dt) {
    clock += dt;
    for (let i = down.length - 1; i >= 0; i--) {
      const d = down[i];
      // its part of the land was taken away (you went far off): it goes with it
      if (!d.e.mesh.parent?.parent) { down.splice(i, 1); continue; }
      if (d.state === 'down') { if (clock - d.at > LIE_SECS) gone(d); continue; }
      // it tips over faster and faster, like a pole pushed over at its foot...
      d.w += (1.5 * G / d.len) * Math.sin(d.angle) * dt;
      d.angle += d.w * dt;
      if (d.angle >= d.top) {
        // ...hits the ground, bounces a little and settles
        d.angle = d.top;
        if (d.w > 0.25) { if (!d.landed) { d.landed = true; sound?.crash(); d.onLand?.(d); } d.w *= -0.2; } else { d.state = 'down'; d.at = clock; }
      }
      lean(d);
    }
    for (let i = stumps.length - 1; i >= 0; i--) if (clock - stumps[i].at > STUMP_SECS) { land.colliders.remove([stumps[i].col]); stumps.splice(i, 1); drawStumps(); }
    stepPieces(dt, clock);
  }

  return {
    fell, chop, woodNear, takeWood, update,
    get count() { return down.length; },
    dispose() {
      land.colliders.remove(stumps.map((s) => s.col));
      scene.remove(stumpMesh, pieceMesh);
      stumpMesh.geometry.dispose(); pieceGeo.dispose(); bark.dispose(); heart.dispose();
      stumpMesh.dispose(); pieceMesh.dispose();
    },
  };
}
