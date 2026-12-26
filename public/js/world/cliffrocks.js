// Rocks standing out of the cliffs. The land is a smooth height grid, so close up a steep face read
// as a flat slab with stone painted on it: its outline against the sky was a straight line and it
// cast no shadows on itself. Here broken blocks of stone (8 pieces made in Blender, see
// tools/models/cliffrocks.py and data/cliffrocks.mjs) are set into every steep face, leaning out of
// it, sunk deep into it, so the face gets ledges, overhangs and an outline of real stone.
//
// Where: only on faces steeper than a climb (CLIFF, 45°) all round the piece, so no rock stands
// over ground you walk on; never by towns, plots or clearings, never in water.
// Solid: each piece is a solid you can't walk or climb through, from the lowest ground under it up
// to its drawn top, the same kind of solid as the boulders (you can stand on its top). The camera
// stops at it as at the boulders. Every graphics setting has the same rocks (only lighter builds
// on the lower ones), so nothing solid is ever missing from the picture.
// Drawn: through flora.js's pools like the trees and boulders, each piece by its distance (full,
// mid, lo), wearing the ground's own rock (groundlook.js dressRock). ?off=cliffrocks: no rocks.
import * as THREE from 'three';
import { CLIFF_ROCKS } from '../data/cliffrocks.mjs';
import { CLIFF } from './parkour.js';
import { vnoise } from '../data/world-layout.mjs';

const bytes = (s) => { const b = atob(s), out = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i); return out.buffer; };
function geometry({ p, i }) {
  const q = new Int16Array(bytes(p)), pos = new Float32Array(q.length);
  for (let k = 0; k < q.length; k++) pos[k] = q[k] / 32767;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(i)), 1));
  g.computeVertexNormals(); // (for the shadow pass; the faces are drawn flat)
  g.computeBoundingSphere();
  return g;
}
let built = null;
// the pieces, each in three weights: [{ full, mid, lo }]
export function cliffPieces() {
  return (built ??= CLIFF_ROCKS.map((r) => ({ kind: r.kind, full: geometry(r.full), mid: geometry(r.mid), lo: geometry(r.lo) })));
}

const CELL = 5; // (metres: one try per square this size)
const LEAN = 0.55; // (how far a piece's up leans from the sky towards the face's own outward way)
const SINK = 0.36; // (how much of a piece's size is pushed into the face)
const STEEP = CLIFF * 1.08; // (a little past where climbing starts: only real faces)

// The rocks for one tile: calls put(piece, matrix, entry) for each, where entry is its solid.
// `heightAt` is the land as drawn, `skip(x, z)` keeps towns, plots, clearings and water free, and
// `look(x, z)` tells { clay } (red stone) for the place. A generator: yields every few rows.
const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), qy = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3();
const up = new THREE.Vector3(), out = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
const ROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7071, 0.7071], [0.7071, -0.7071], [-0.7071, 0.7071], [-0.7071, -0.7071]];
export function* cliffRocksSteps(cx, cz, size, rand, { heightAt, skip, look, put }) {
  const n = Math.floor(size / CELL), pieces = cliffPieces().length;
  const slope = (x, z) => {
    const gx = (heightAt(x + 1.5, z) - heightAt(x - 1.5, z)) / 3, gz = (heightAt(x, z + 1.5) - heightAt(x, z - 1.5)) / 3;
    return [gx, gz, Math.hypot(gx, gz)];
  };
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = cx * size + (i + rand()) * CELL, z = cz * size + (j + rand()) * CELL;
      const chance = rand(), k = Math.floor(rand() * pieces), big = rand(), turn = rand(), jig = rand();
      const [gx, gz, st] = slope(x, z);
      if (st < STEEP) continue;
      // in outcrops, not spread evenly: a slow wander across the land says where the stone breaks
      // through the face, and there the pieces crowd and overlap into one broken wall
      const crop = vnoise(x / 70 + 31.7, z / 70 - 12.3) * 0.7 + vnoise(x / 23 - 5.1, z / 23 + 8.9) * 0.3;
      const want = Math.min(1, Math.max(0, (crop - 0.3) * 2.4)) * Math.min(1, (st - STEEP) * 2 + 0.45);
      if (chance > want) continue;
      // big pieces (5-16 m across), bigger inside an outcrop
      const s = 2.6 + (big * big * 3.8 + want * 2) * Math.min(1, (st - STEEP) * 1.2 + 0.5);
      if (skip(x, z)) continue;
      const y = heightAt(x, z);
      // lean out of the face, turned about that lean, and sunk into it
      out.set(-gx, 1, -gz).normalize();
      up.copy(Y).lerp(out, LEAN).normalize();
      q4.setFromUnitVectors(Y, up);
      // the beds of one outcrop lie the same way (a slow wander), each piece a little off it
      qy.setFromAxisAngle(Y, vnoise(x / 90 - 3.3, z / 90 + 7.7) * Math.PI * 4 + (turn - 0.5) * 0.9);
      q4.multiply(qy);
      scl.set(s * (0.85 + jig * 0.35), s * (0.85 + rand() * 0.45), s * (0.85 + rand() * 0.35));
      pos.set(x, y, z).addScaledVector(out, -SINK * s);
      m4.compose(pos, q4, scl);
      // its solid: a circle round the piece's middle as wide as it lies turned (the pieces reach 1
      // from their middle), from the lowest ground under it to its top
      const e = m4.elements;
      const wx = Math.hypot(e[0], e[4], e[8]), wz = Math.hypot(e[2], e[6], e[10]);
      const r = (wx + wz) * 0.4, top = pos.y + Math.hypot(e[1], e[5], e[9]) * 0.9;
      if (top < y + 0.3) continue; // (sunk out of sight)
      // steep all round the circle and a step past it, so it never stands over a ledge or a path at
      // the cliff's foot: what you can walk to is never in it
      let ok = true, low = heightAt(pos.x, pos.z);
      for (const [dx, dz] of ROUND) {
        const ax = pos.x + dx * (r + 0.6), az = pos.z + dz * (r + 0.6);
        if (slope(ax, az)[2] < CLIFF * 0.9) { ok = false; break; }
        low = Math.min(low, heightAt(ax, az));
      }
      if (!ok) continue;
      const solid = { x: pos.x, z: pos.z, r, y: low, height: top - low, step: true, kind: 'cliffrock' };
      const l = 0.85 + rand() * 0.3;
      put(k, m4, solid, l, look(x, z).clay ? 1 : 0);
    }
    if (j % 3 === 2) yield;
  }
}
