// The island finds: crystal outcrops and fuel plants that grow only on the islands (Mohammed,
// 2026-12-05: some materials only on some islands). Which island grows which is in goods.mjs
// (ISLE_GOODS); scenery.js scatters them over an island's dry land, a few to every square
// kilometre, and they are broken like a bush (the outcrops take more hits). Every find is one
// merged mesh with its colours baked in, drawn many times at once like the rest of the scenery.
import * as THREE from 'three';
import { ISLE_GOODS, ISLE_FIND, ISLE_FIND_CHANCE, ISLE_FIND_GIVES, ISLE_REGROW_MS } from '../data/goods.mjs';

// the scenery kind of each find ('isle_emberglass'...) and back
export const findKind = (good) => `isle_${good}`;
export const isFindKind = (kind) => typeof kind === 'string' && kind.startsWith('isle_');
export const FIND_KINDS = Object.values(ISLE_GOODS).map(findKind);

// What breaking one takes and gives (merged into scenery's BREAKABLE)
const LABELS = { emberglass: 'Emberglass outcrop', rime_crystal: 'Rime Crystal outcrop', fire_opal: 'Fire Opal outcrop', bog_amber: 'Bog Amber seam', starbloom: 'Starbloom', goldroot: 'Goldroot', sunthorn: 'Sunthorn bush' };
export const FIND_BREAKABLE = Object.fromEntries(Object.values(ISLE_GOODS).map((good) => {
  const crystal = ISLE_FIND[good] === 'crystal', [a, b] = ISLE_FIND_GIVES[ISLE_FIND[good]];
  return [findKind(good), { hp: crystal ? 10 : 1, drops: [[good, a, b]], label: LABELS[good], isle: good, mine: crystal }];
}));

// Does a find grow at (x, z)? `s` is the land's sample there. From the place alone (not the tile's
// dice), so the trees and rocks round it stay exactly where they were before islands had finds.
export function findAt(x, z, s) {
  if (!s.isle || s.h < 0.6 || s.h < s.water + 0.6) return null;
  const good = ISLE_GOODS[s.look];
  if (!good) return null;
  const k = Math.sin(Math.round(x * 10) * 12.9898 + Math.round(z * 10) * 78.233) * 43758.5453;
  return k - Math.floor(k) < ISLE_FIND_CHANCE ? findKind(good) : null;
}

// ---------- picked finds grow back (kept in this browser) ----------
const STORE = 'cc-isle-picked';
let picked = null;
function load() {
  if (picked) return picked;
  picked = new Map();
  try { for (const [k, t] of Object.entries(JSON.parse(localStorage.getItem(STORE) || '{}'))) if (Date.now() - t < ISLE_REGROW_MS) picked.set(k, t); } catch { /* (no storage: they grow back on the next visit) */ }
  return picked;
}
export const findPicked = (key) => { const t = load().get(key); return t != null && Date.now() - t < ISLE_REGROW_MS; };
export function pickFind(key) {
  load().set(key, Date.now());
  try { localStorage.setItem(STORE, JSON.stringify(Object.fromEntries(picked))); } catch { /* full or blocked */ }
}

// ---------- the models ----------
// merge shapes with a colour per vertex and a glow per vertex (aGlow: how brightly that part lights
// itself, so the crystals glow and the rock they grow from does not)
function build(parts) {
  const pos = [], nor = [], col = [], glw = [];
  const c = new THREE.Color(), v = new THREE.Vector3();
  for (const { geo, color, glow = 0, at = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1] } of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.scale(...scale); g.rotateX(rot[0]); g.rotateY(rot[1]); g.rotateZ(rot[2]); g.translate(...at);
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      pos.push(v.x, v.y, v.z); nor.push(n.getX(i), n.getY(i), n.getZ(i));
      if (typeof color === 'function') color(v, c); else c.set(color);
      col.push(c.r, c.g, c.b); glw.push(glow);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.setAttribute('aGlow', new THREE.Float32BufferAttribute(glw, 1));
  out.computeBoundingSphere();
  return out;
}
const rnd = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
// a lumpy stone (the outcrop's foot)
function stone(r, seed) {
  const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position, seen = new Map(), R = rnd(seed);
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    if (!seen.has(k)) seen.set(k, 0.8 + R() * 0.35);
    const s = seen.get(k);
    p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * 0.55, p.getZ(i) * s);
  }
  g.computeVertexNormals();
  return g;
}
// one six-sided crystal with a pointed tip, standing on its base, `h` tall
function prism(r, h) {
  const body = new THREE.CylinderGeometry(r, r * 1.08, h * 0.78, 6, 1).translate(0, h * 0.39, 0);
  const tip = new THREE.ConeGeometry(r, h * 0.22, 6, 1).translate(0, h * 0.78 + h * 0.11, 0);
  return [body, tip];
}
// A crystal outcrop: a stone with crystals growing out of it, each lighter towards its tip
const OUTCROPS = {
  emberglass: { rock: '#2a2422', deep: '#1a0806', tip: '#ff4a1a', glow: 0.9, n: 9, h: 1.6, sharp: true },
  rime_crystal: { rock: '#8a949e', deep: '#5aa8d8', tip: '#e8fbff', glow: 0.35, n: 8, h: 1.5 },
  fire_opal: { rock: '#6a3e2a', deep: '#c8300a', tip: '#ffc04a', glow: 0.6, n: 7, h: 1.1, round: true },
  bog_amber: { rock: '#3e3a2a', deep: '#8a4006', tip: '#ffc84a', glow: 0.35, n: 7, h: 0.95, round: true },
};
function outcrop(o, seed) {
  const R = rnd(seed), parts = [{ geo: stone(0.95, seed), color: o.rock, at: [0, 0.12, 0] }];
  const deep = new THREE.Color(o.deep), tip = new THREE.Color(o.tip);
  for (let i = 0; i < o.n; i++) {
    const a = (i / o.n) * Math.PI * 2 + R() * 0.5, out = i ? 0.25 + R() * 0.45 : 0, lean = i ? 0.25 + R() * 0.45 : 0.05;
    const h = o.h * (i ? 0.45 + R() * 0.55 : 1), r = (o.round ? 0.2 : 0.13) * (0.7 + R() * 0.5);
    const y0 = 0.25;
    const color = (v, c) => c.copy(deep).lerp(tip, Math.min(1, Math.max(0, (v.y - y0) / (h * 1.1))));
    for (const geo of o.round ? [new THREE.DodecahedronGeometry(r * 1.3, 0).scale(1, 0.85 + R() * 0.4, 1).translate(0, r, 0)] : prism(r, h)) {
      parts.push({ geo: geo.rotateZ(-lean).rotateY(a), color, glow: o.glow, at: [Math.cos(a) * out, y0, -Math.sin(a) * out] });
    }
    if (o.round && i) parts.push({ geo: new THREE.OctahedronGeometry(r * 0.8, 0).translate(0, r * 0.6, 0), color, glow: o.glow, at: [Math.cos(a + 0.6) * (out + 0.25), y0 + 0.05, -Math.sin(a + 0.6) * (out + 0.25)] });
  }
  return build(parts);
}
// where the top of a stem `h` long ends up, turned as build() turns it (about x, then y, then z)
const tipOf = (h, rot) => new THREE.Vector3(0, h, 0).applyEuler(new THREE.Euler(rot[0], rot[1], rot[2], 'ZYX'));
// Starbloom: a rosette of leaves with tall stems of glowing violet five-petalled flowers
function starbloom(seed) {
  const R = rnd(seed), parts = [];
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; parts.push({ geo: new THREE.SphereGeometry(0.22, 8, 5), color: i % 2 ? '#2e5a34' : '#3a6a3a', at: [Math.cos(a) * 0.2, 0.05, Math.sin(a) * 0.2], scale: [1.4, 0.16, 0.5], rot: [0, -a, 0] }); }
  for (let s = 0; s < 7; s++) {
    const a = s * 0.9 + R(), lean = 0.15 + R() * 0.2, h = 0.45 + R() * 0.35, rot = [Math.sin(a) * lean, 0, -Math.cos(a) * lean];
    const { x: tx, y: ty, z: tz } = tipOf(h, rot);
    parts.push({ geo: new THREE.CylinderGeometry(0.012, 0.018, h, 4).translate(0, h / 2, 0), color: '#4a7a3a', rot });
    for (let p = 0; p < 5; p++) { const b = (p / 5) * Math.PI * 2; parts.push({ geo: new THREE.SphereGeometry(0.09, 7, 4), color: (v, c) => c.set('#8a2ac8').lerp(new THREE.Color('#f0c0ff'), 0.45), glow: 1.1, at: [tx + Math.cos(b) * 0.08, ty, tz + Math.sin(b) * 0.08], scale: [1, 0.3, 0.6], rot: [0, -b, 0.35] }); }
    parts.push({ geo: new THREE.SphereGeometry(0.035, 6, 5), color: '#fff0a0', glow: 1.6, at: [tx, ty + 0.015, tz] });
  }
  return build(parts);
}
// Goldroot: a tuft of broad leaves over the golden crown of a thick root, half out of the ground
function goldroot(seed) {
  const R = rnd(seed), parts = [];
  parts.push({ geo: new THREE.SphereGeometry(0.2, 12, 9), color: (v, c) => c.set('#a8701a').lerp(new THREE.Color('#ffd25a'), Math.min(1, Math.max(0, v.y / 0.2))), glow: 0.18, at: [0, 0.04, 0], scale: [1, 0.85, 1] });
  for (let i = 0; i < 4; i++) parts.push({ geo: new THREE.TorusGeometry(0.19 - i * 0.02, 0.008, 4, 16), color: '#7a4a12', at: [0, 0.02 + i * 0.045, 0], rot: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + R() * 0.3, lean = 0.35 + R() * 0.35, h = 0.5 + R() * 0.3;
    parts.push({ geo: new THREE.ConeGeometry(0.09, h, 4).translate(0, h / 2, 0), color: (v, c) => c.set('#3a7a2a').lerp(new THREE.Color('#8ac850'), Math.min(1, v.y / h)), at: [0, 0.18, 0], scale: [1, 1, 0.25], rot: [Math.sin(a) * lean, -a, -Math.cos(a) * lean] });
  }
  return build(parts);
}
// Sunthorn: a low, sun-dried bush of grey-brown twigs bristling with pale thorns and amber pods
function sunthorn(seed) {
  const R = rnd(seed), parts = [];
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + R() * 0.4, lean = 0.4 + R() * 0.6, h = 0.5 + R() * 0.5;
    const rot = [Math.sin(a) * lean, 0, -Math.cos(a) * lean];
    parts.push({ geo: new THREE.CylinderGeometry(0.012, 0.03, h, 4).translate(0, h / 2, 0), color: '#7a6248', rot });
    const end = tipOf(h, rot);
    for (let t = 0; t < 4; t++) { const k = 0.35 + t * 0.18, b = R() * Math.PI * 2; parts.push({ geo: new THREE.ConeGeometry(0.012, 0.11, 3).translate(0, 0.055, 0), color: '#e8d8b0', at: [end.x * k, end.y * k, end.z * k], rot: [Math.cos(b) * 1.3, 0, Math.sin(b) * 1.3] }); }
    if (i % 3 === 0) parts.push({ geo: new THREE.SphereGeometry(0.045, 7, 5), color: '#e8902a', glow: 0.25, at: [end.x, end.y, end.z], scale: [1, 1.3, 1] });
  }
  return build(parts);
}
export function findGeos() {
  const g = {};
  for (const good of Object.values(ISLE_GOODS)) {
    const seed = [...good].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7);
    g[findKind(good)] = OUTCROPS[good] ? outcrop(OUTCROPS[good], seed) : (good === 'starbloom' ? starbloom(seed) : good === 'goldroot' ? goldroot(seed) : sunthorn(seed)).scale(1.9, 1.9, 1.9); // (the plants stand knee to waist high)
  }
  return g;
}
// One material for them all: the vertex colours, lit by the sun, plus each part's own glow
export function findMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.05 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow;\nvarying float vGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vGlow;');
  };
  m.customProgramCacheKey = () => 'isle-find';
  return m;
}
