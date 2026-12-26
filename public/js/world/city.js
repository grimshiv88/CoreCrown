// The Central City at the heart of the map, owned by no one: a walled town on levelled ground
// round the main waystone, with the city's own shops (run by bots), a tavern and the Main Guild
// Hall. Villages are smaller: a waystone with a few houses and a tavern.
import * as THREE from 'three';
import { heightAt, CITY_R } from '../data/world-layout.mjs';
import { MARKETS, ITEMS } from '../data/items.mjs';
import { moneyWords } from '../data/money.mjs';
import { buildSpawn, textTexture } from './spawn.js';
import { buildCharacter, animateCharacter, bodyHeight } from '../characters/model.js';
import { lazyCharacter, isShown } from '../characters/crowd.js';
import { wearGear } from '../characters/gear.js';
import { mergeStill, mergeStillSteps, showDetail, freezeStill } from './merge.js';
import { buildHouse, buildTower, buildShack, paved, pavedGeometry, TOWN_TONES, LAYER_LIFT } from './houses.js';
import { onLayer, setLayer, flatPlane, flatDisc } from './depthlayer.js';
import { marketStall, twoFacedSign } from './farms.js';
import { cityHouses, CASTLE_SPOT, ACADEMIES, ACADEMY_W, ACADEMY_D, SCHOOLS, familyOf, PARENT_JOBS, townName, seeded } from '../data/birth.mjs';
import { TIERS, HILL, TERRACE, INNER_R, ROAD_ANGLES, ROAD_HALF, RAMP, RAMP_IN, RAMP_WALL, hillY, hillDist, rampAt, alongRoad, cityLift } from '../data/citylevels.mjs';
import { smithAt } from '../data/smiths.mjs';
import { cityPlan, knightPosts, castleName, PLAZA_R, GUILD_SPOT, RING_ROADS, HILL_ROAD, SIDE_LANE, ESTATE_ID, BANK_ID, RACE_HOME, homeFootprint } from '../data/citylayout.mjs';
import { COLOSSEUM, COLOSSEUM_CITIES, colosseumPlace, underColosseum } from '../data/arena.mjs';
import { knightsOnDuty, knightTitle } from '../data/mentors.mjs';
import { buildColosseum } from './colosseum.js';
import { GlowLight } from './lightpool.js';
import { buildEmperorsCastle } from './emperorcastle.js';
import { plazaGardens, castleGardens, guildTerrace, avenueTrees, dumpBleak } from './citygardens.js';

export { PLAZA_R, INNER_R };
// the look of the city's own buildings: [wall, roof, awning or banner colour]
const GATHER_MAX = 40; // how many townsfolk come to the plaza for a Ceremony or the news of an attack
const SHOP_LOOK = {
  guild: ['#cdbf9e', '#5a2a24', '#7a1a1a'], city_potions: ['#d8cdb0', '#3a6a3a', '#3a7a4a'], city_tailor: ['#e0d4c0', '#7a3a5a', '#7a3a6a'],
  city_food: ['#e2d2a8', '#8a5a2a', '#c8782a'], tavern: ['#c8b48e', '#6a3a1e', '#8a4a1e'], city_smith: ['#9a8e7e', '#3a3632', '#4a4a4a'],
  city_armoury: ['#b0a690', '#4a4a5a', '#2a4a7a'], furniture_common: ['#e4d6b8', '#7a4a2a', '#6a4a2a'], furniture_noble: ['#efe8da', '#2e3e5e', '#8a6a1a'],
  furniture_dump: ['#7a6a52', '#5a4a3a', '#6a5a3a'], [ESTATE_ID]: ['#e8e0cc', '#2a4a3a', '#1e5a3a'],
  [BANK_ID]: ['#ece6d6', '#3a3a4a', '#b8902a'], [JOB_OFFICE_ID]: ['#e6dcc4', '#5a3a2a', '#2a5a8a'],
};
export const ESTATE_NAME = 'Real Estate Office';
import { BANK_NAME } from '../data/economy.mjs';
import { JOB_OFFICE_ID, JOB_OFFICE_NAME } from '../data/jobs.mjs';

// The walls: the outer fortress wall, the moat inside it, then the inner wall. Only two gates (north
// and south), each with a bridge over the moat that can be raised to shut the inner gate.
export const MOAT = [INNER_R + 0.8, CITY_R - 1]; // right up to both walls: no strip of land to stand on
export const GATE_ANGLES = [0, Math.PI]; // the gates, along the south-north street (angle as sin = x, cos = z)
const GATE_HALF = ROAD_HALF; // metres either side of a gate's middle (as wide as the main roads)
export const VILLAGE_WALL = 54; // a village's wooden wall (inside its safe zone)
export const GUILD_NAME = 'Main Guild Hall';
export const DARK_GUILD_NAME = 'Dark Guild Hall';

// Each city is built in its land's own style: the Central City of the Heartland in pale stone, and
// the Monster Cities in the stone, colours and trimmings of their continents
export const CITY_STYLES = {
  heart: { paving: '#a39a88', street: '#8e8676', wall: '#8f8676', lamp: ['#ffe2a0', '#ffb84a'],
    tones: [['#d2c4a4', '#7a3a24'], ['#c4b494', '#4a5a6a'], ['#dccfb2', '#6a4a2a'], ['#b8a888', '#3a4a3a']],
    guards: ['dwarf', 'elf', 'giant', 'beastkin', 'hobbit', 'elf', 'dwarf', 'beastkin'], gear: { weapon: 'iron_spear', head: 'knight_helm', body: 'knight_plate' } },
  // Dragon Peaks: black basalt and red tiles, lit by pools of lava
  peaks: { paving: '#3a3230', street: '#2a2422', wall: '#3c3430', lamp: ['#ff8a3a', '#ff4a0a'], decor: 'lava', sand: '#5a4a42',
    tones: [['#4a3e38', '#8a2a1a'], ['#3e3430', '#6a1a10'], ['#54463e', '#a03a1a']], guards: ['dragonewt'], gear: { weapon: 'wyrm_glaive', head: 'horned_helm', body: 'drake_plate' },
    castle: { stone: '#4a3e3a', wall: '#3e3430', trim: '#2a2220', pale: '#5e504a', roof: '#6a1a10', gold: '#d8a030', cloth: '#9a1a10', carpet: '#7a1a10', glass: '#ffa050', glow: '#ff6a18', leaf: '#4a3a2a', horn: '#e8d8b8' } },
  // Ashen Wastes: sun-baked mud brick, bone spikes and hide awnings
  wastes: { paving: '#b08a5a', street: '#9a7a4e', wall: '#a0784a', lamp: ['#ffc070', '#ff8a2a'], decor: 'bones', sand: '#d4b27c',
    tones: [['#c49a62', '#6a4a2a'], ['#b88a52', '#5a3a22'], ['#d0a870', '#7a5232']], guards: ['goblin', 'slime'], gear: { weapon: 'tusk_spear', head: 'bone_mask', body: 'scale_mail' },
    castle: { stone: '#a8805a', wall: '#9a7450', trim: '#5a3e26', pale: '#c49a6a', roof: '#4e3a26', gold: '#b08a40', cloth: '#4a7a24', carpet: '#3d5a22', glass: '#ffb050', glow: '#ff9a30', leaf: '#6a6a30', horn: '#efe6cc' } },
  // The Fae Isles: white stone under violet and sea-green roofs, with floating crystals
  fae: { paving: '#d8e4e0', street: '#c4d4d0', wall: '#e8eef0', lamp: ['#d8b0ff', '#a060ff'], decor: 'crystals', sand: '#ece6da',
    tones: [['#f0f0f8', '#8a5ac8'], ['#e6f2ee', '#3aa89a'], ['#f4eef8', '#c060a8']], guards: ['fairy'], gear: { weapon: 'spirit_totem', head: 'warlord_crown', body: 'shaman_mantle' },
    castle: { stone: '#e4e0ee', wall: '#d4cee4', trim: '#a898d8', pale: '#f0eef8', roof: '#5e4ca8', gold: '#e8d8a0', cloth: '#8a5ad0', carpet: '#6a3a9a', glass: '#e0c8ff', glow: '#c890ff', leaf: '#3aa89a', horn: '#f4f0ff' } },
  // Mirefall: dark timber on stilts, reed roofs, moss and green lanterns
  mire: { paving: '#5a5a3a', street: '#4a4a30', wall: '#5a4a2e', lamp: ['#b0ffa0', '#40c060'], decor: 'reeds', sand: '#7a6e48',
    tones: [['#7a6a48', '#4a6a3a'], ['#6a5a3c', '#5a7a3a'], ['#82704c', '#3a5a2e']], guards: ['lizardman', 'naga'], gear: { weapon: 'tusk_spear', head: 'horned_helm', body: 'scale_mail' },
    castle: { stone: '#5a6644', wall: '#4a5638', trim: '#3a2e1c', pale: '#6e7a56', roof: '#3a5a2e', gold: '#b8a050', cloth: '#3a7a4a', carpet: '#2f5a3a', glass: '#d8ff90', glow: '#c8ff6a', leaf: '#4a6a3a', horn: '#e0d8b0' } },
};

// materials shared by colour, so a city's houses can be merged into a few meshes
const MATS = new Map();
const matOf = (color, roughness = 0.9, extra = null) => {
  const k = `${color}|${roughness}|${extra ? JSON.stringify(extra) : ''}`;
  if (!MATS.has(k)) MATS.set(k, new THREE.MeshStandardMaterial({ color, roughness, ...(extra || {}) }));
  return MATS.get(k);
};
// The city's stone walls (terraces, ramps, the gates between the rings): laid blocks of stone,
// not flat grey. stoneBox is a box whose faces show the blocks at their true size (about 1.2 m
// by 0.6 m a block) however big the box is.
let stoneTex = null;
function stoneTexture() {
  if (stoneTex) return stoneTex;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  let sd = 7;
  const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  g.fillStyle = '#6a6a6a'; g.fillRect(0, 0, 256, 256); // the mortar
  const rows = 4, bh = 256 / rows, bw = 128;
  for (let r = 0; r < rows; r++) {
    const off = r % 2 ? bw / 2 : 0;
    for (let x = -bw; x < 256 + bw; x += bw) {
      const v = 200 + Math.floor(rnd() * 50);
      g.fillStyle = `rgb(${v},${v},${Math.floor(v * 0.97)})`;
      g.fillRect(x + off + 3, r * bh + 3, bw - 6, bh - 6);
      // a little wear on each block
      for (let k = 0; k < 14; k++) { const w = 150 + Math.floor(rnd() * 60); g.fillStyle = `rgba(${w},${w},${w},0.35)`; g.fillRect(x + off + 3 + rnd() * (bw - 14), r * bh + 3 + rnd() * (bh - 12), 4 + rnd() * 8, 3 + rnd() * 6); }
    }
  }
  stoneTex = new THREE.CanvasTexture(c);
  stoneTex.wrapS = stoneTex.wrapT = THREE.RepeatWrapping;
  stoneTex.colorSpace = THREE.SRGBColorSpace;
  return stoneTex;
}
const STONE_MATS = new Map();
export const stoneWallMat = (color) => {
  if (!STONE_MATS.has(color)) STONE_MATS.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.95, map: stoneTexture() }));
  return STONE_MATS.get(color);
};
// Wall blocks that overlap their neighbour are made this much thicker every other one, so the two
// faces never lie in one plane and flicker into each other where they overlap
const JOINT = 0.02;
// (blocks of the same size share one shape: nothing changes it afterwards, and a city wall is
// hundreds of the same block)
const STONE_BOXES = new Map();
export function stoneBox(w, h, d) {
  const k = `${w},${h},${d}`;
  let geo = STONE_BOXES.get(k);
  if (geo) return geo;
  if (STONE_BOXES.size > 3000) STONE_BOXES.clear();
  geo = new THREE.BoxGeometry(w, h, d);
  STONE_BOXES.set(k, geo);
  const uv = geo.attributes.uv;
  // faces in order: +x, -x (d by h), +y, -y (w by d), +z, -z (w by h); one texture is 2.4 m by 2.4 m
  const size = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * size[f][0] / 2.4, uv.getY(i) * size[f][1] / 2.4); }
  geo.userData.laid = 2.4; // (merged, its texture runs on across the joints: see bake in merge.js)
  return geo;
}
// A guard in the city's armour, built only when you come near (see lazyCharacter)
const lazyGuard = (race, gear) => lazyCharacter(() => { const b = buildCharacter({ race, form: 'humanoid', look: {} }); wearGear(b, gear); return b; }, bodyHeight(race, 'humanoid'));

// A building in the town style (see world/houses.js): w wide, d deep, about h high (3.1 m a storey)
function house(w, d, h, wall, roof, label, opts = {}) {
  return buildHouse({ w, d, floors: Math.max(1, Math.round(h / 3.1)), wall, roof, seed: opts.seed ?? `${w}:${d}:${h}:${label}`, labelTex: label ? textTexture(label) : null, ...opts });
}

// Doors that swing open while someone is near them (you, for now). Their places are worked out
// the first time, once the buildings stand where they will stay.
function doorKeeper() {
  const doors = [];
  const v = new THREE.Vector3();
  return {
    add(b) { if (b.userData.door) doors.push({ hinge: b.userData.door, x: null, z: null, y: 0, open: 0, held: 0 }); },
    // where each door's middle is in the world, worked out once the buildings stand in place
    // (a door's frame never moves, and the door only when it swings: see update)
    place(d) { for (const h of [d.hinge, d.hinge.userData.twin]) h?.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; }); d.hinge.updateWorldMatrix(true, false); d.hinge.localToWorld(v.set((d.hinge.userData.w || 1.3) / 2, 1, 0)); d.x = v.x; d.y = v.y; d.z = v.z; },
    // the doors near (x, z), to click or tap
    near(x, z, r) { const out = []; for (const d of doors) { if (d.x === null) this.place(d); if (Math.abs(d.x - x) < r && Math.abs(d.z - z) < r) out.push(d); } return out; },
    // doors further than `far` aren't drawn (like the window frames): each door is a piece of its
    // own, and a city's hundreds of doors were a thousand draw calls. Far off, a doorway is a few dots.
    lod(you, far) {
      for (const d of doors) {
        if (d.x === null) this.place(d);
        const show = Math.hypot(you.x - d.x, you.z - d.z) < far;
        if (d.hinge.visible !== show) { d.hinge.visible = show; if (d.hinge.userData.twin) d.hinge.userData.twin.visible = show; }
      }
    },
    // click a door: it swings open and stays open a while (click again to shut it)
    toggle(d, t) { if (d.open > 0.6) { d.held = 0; d.keepShut = true; } else { d.held = t + 8; d.keepShut = false; } },
    update(you, t = 0) {
      if (!you) return;
      for (const d of doors) {
        if (d.x === null) this.place(d);
        const last = d.last; d.last = t; d.lastWas = last;
        const dx = you.x - d.x, dz = you.z - d.z;
        const near = Math.abs(dx) < 4 && Math.abs(dz) < 4 && Math.hypot(dx, dz) < 3.4; // (it starts to open a few steps before you reach it)
        if (!near) d.keepShut = false; // shut by a click: it stays shut till you walk away
        const want = (near && !d.keepShut) || d.held > t ? 1.35 : 0;
        if (Math.abs(want - d.open) < 0.005) continue;
        // a smooth swing on its hinges, the same speed however fast the game draws (about half a second)
        const dt = Math.min(0.1, Math.max(0, t - (d.lastWas ?? t)));
        d.open += (want - d.open) * (1 - Math.exp(-dt * 9));
        if (Math.abs(want - d.open) < 0.01) d.open = want;
        d.hinge.rotation.y = d.open;
        d.hinge.updateMatrix();
        const twin = d.hinge.userData.twin; // (a great door's other leaf)
        if (twin) { twin.rotation.y = -d.open; twin.updateMatrix(); }
      }
    },
  };
}

// Raise a building 0.6 m on wooden stilts (Mirefall's mud): posts at its corners and along its
// sides, down into the ground, so it never looks as if it floats
const STILT = new THREE.CylinderGeometry(0.14, 0.18, 1.1, 6);
const STILT_MAT = new THREE.MeshStandardMaterial({ color: '#3a2e1e', roughness: 1 });
function stilts(b, w, d) {
  b.position.y = 0.6;
  for (let x = -w / 2 + 0.3; x <= w / 2 - 0.29; x += (w - 0.6) / Math.max(1, Math.round((w - 0.6) / 2.5))) {
    for (const z of [-d / 2 + 0.3, d / 2 - 0.3]) { const p = new THREE.Mesh(STILT, STILT_MAT); p.position.set(x, -0.5, z); b.add(p); }
  }
  for (const x of [-w / 2 + 0.3, w / 2 - 0.3]) for (let z = -d / 2 + 2.8; z < d / 2 - 2.5; z += 2.5) { const p = new THREE.Mesh(STILT, STILT_MAT); p.position.set(x, -0.5, z); b.add(p); }
}

// Solid circles along a rectangle's edges, so you can't walk through a building
function boxColliders(x, z, w, d, rot, out, height = 6) {
  const c = Math.cos(rot), s = Math.sin(rot);
  const put = (lx, lz) => out.push({ x: x + lx * c + lz * s, z: z - lx * s + lz * c, r: 1.1, kind: 'wall', height });
  // (spread evenly from corner to corner: stepped 1.8 m from one corner, the last post could stop
  // 1.7 m short of the other and leave its corner soft)
  const nw = Math.ceil(w / 1.8), nd = Math.ceil(d / 1.8);
  for (let i = 0; i <= nw; i++) { const lx = -w / 2 + (w * i) / nw; put(lx, -d / 2 + 0.6); put(lx, d / 2 - 0.6); }
  for (let i = 0; i <= nd; i++) { const lz = -d / 2 + (d * i) / nd; put(-w / 2 + 0.6, lz); put(w / 2 - 0.6, lz); }
}

// A building at angle `a` on a ring of radius `r` round (0, 0), its door facing the middle.
// Returns the door's spot (in the group's space) for the shop's E key.
// A building's steps and porch floors (to stand on) and its columns (solid), turned into the
// world's: `pads` gets { x, z, rot, w, d, top } (top above the city's ground), `solid` the columns.
// (bx, bz): the building's middle in the world; y: how high it stands above the city's ground
function fixtures(b, bx, bz, rot, y, solid, pads) {
  const c = Math.cos(rot), s = Math.sin(rot);
  const turn = (lx, lz) => [bx + lx * c + lz * s, bz - lx * s + lz * c];
  for (const p of b.userData.pads || []) { const [x, z] = turn(p.x, p.z); pads.push({ x, z, rot, w: p.w, d: p.d, top: y + p.top }); }
  for (const p of b.userData.posts || []) { const [x, z] = turn(p.x, p.z); solid.push({ x, z, r: p.r, kind: 'wall', height: p.height }); }
}
// the highest pad under (x, z), above the city's ground; undefined if none
// (the pads are sorted into squares of the ground once: every animal, townsperson and you look for the
// ground under them every frame, and going through a whole city's pads each time was a few ms a frame)
const PAD_CELL = 16;
const padKey = (gx, gz) => (gx + 40000) * 80000 + gz + 40000;
function padGrid(pads) {
  if (pads.grid && pads.gridN === pads.length) return pads.grid;
  const grid = new Map();
  for (const p of pads) {
    p.c = Math.cos(p.rot); p.s = Math.sin(p.rot);
    const r = Math.hypot(p.w, p.d) / 2;
    for (let gx = Math.floor((p.x - r) / PAD_CELL); gx <= Math.floor((p.x + r) / PAD_CELL); gx++) {
      for (let gz = Math.floor((p.z - r) / PAD_CELL); gz <= Math.floor((p.z + r) / PAD_CELL); gz++) {
        const k = padKey(gx, gz);
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(p);
      }
    }
  }
  pads.grid = grid; pads.gridN = pads.length;
  return grid;
}
function padAt(pads, x, z) {
  const near = padGrid(pads).get(padKey(Math.floor(x / PAD_CELL), Math.floor(z / PAD_CELL)));
  if (!near) return undefined;
  let top;
  for (const p of near) {
    const dx = x - p.x, dz = z - p.z;
    const lx = dx * p.c - dz * p.s, lz = dx * p.s + dz * p.c;
    if (Math.abs(lx) <= p.w / 2 && Math.abs(lz) <= p.d / 2 && (top === undefined || p.top > top)) top = p.top;
  }
  return top;
}

// put a building with its middle at (x, z) and its door facing (fx, fz); returns the spot in front of the door
function placeAt(g, b, x, z, fx, fz, d) {
  b.position.set(x, 0, z);
  b.rotation.y = Math.atan2(fx, fz);
  g.add(b);
  return { x: x + fx * (d / 2 + 1.6), z: z + fz * (d / 2 + 1.6), rot: b.rotation.y, bx: x, bz: z };
}
function placeFacing(g, b, a, r, d) {
  const x = Math.cos(a) * r, z = Math.sin(a) * r;
  b.position.set(x, 0, z);
  b.rotation.y = Math.atan2(-x, -z);
  g.add(b);
  return { x: x - Math.cos(a) * (d / 2 + 1.6), z: z - Math.sin(a) * (d / 2 + 1.6), rot: b.rotation.y, bx: x, bz: z };
}

// The gate onto Castle Hill: where the ramp climbs through the hill's wall, two stone towers stand
// on the ramp's walls with an arch between them, the hill's name on it (both sides) and an iron
// portcullis drawn up into the arch. `group` is in the hill's own space, (hx, hz) the hill's
// middle in the world, `y` the ramp's height at the gate. Returns { tier, name, a, line } (line:
// how far out from the hill's middle the gate stands; going in past it means going up onto the hill).
export const GATE_AT = TERRACE + 1; // the gate's line, this far out from the hill's edge
const GATE_LOOK = { iron: new THREE.MeshStandardMaterial({ color: '#2e2c2a', roughness: 0.5, metalness: 0.6 }) };
function cityGate(group, T, line, y, stoneMat, capMat, hx, hz, solid, base) {
  const a = RAMP.a;
  const gg = new THREE.Group();
  gg.position.set(Math.sin(a) * line, y, Math.cos(a) * line);
  gg.rotation.y = a;
  const add = (geo, m, x, yy, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, yy, z); o.castShadow = true; o.receiveShadow = true; gg.add(o); return o; };
  const span = ROAD_HALF + RAMP_WALL / 2, H = 9;
  // the towers on the walls, with battlements
  for (const sx of [-1, 1]) {
    add(stoneBox(RAMP_WALL + 0.4, H, 3), stoneMat, sx * span, H / 2 - 1, 0);
    for (const dz of [-1, 1]) for (const dx of [-1, 1]) add(stoneBox(0.9, 0.8, 0.9), stoneMat, sx * span + dx * 1.4, H - 0.6, dz * 1.05);
  }
  // the arch over the road, and the portcullis drawn up into it
  add(new THREE.BoxGeometry(ROAD_HALF * 2, 1.6, 2.6), capMat, 0, H - 2.2, 0);
  for (let x = -ROAD_HALF + 0.4; x <= ROAD_HALF - 0.39; x += 0.8) add(new THREE.BoxGeometry(0.12, 1.0, 0.12), GATE_LOOK.iron, x, H - 3.4, 0);
  add(new THREE.BoxGeometry(ROAD_HALF * 2 - 0.4, 0.12, 0.14), GATE_LOOK.iron, 0, H - 3.85, 0);
  // the hill's name, over the arch on both faces
  const tex = GATE_LOOK[T.id] ??= textTexture(T.name);
  for (const side of [1, -1]) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.2), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
    sign.position.set(0, H - 2.2, side * 1.32);
    sign.rotation.y = side > 0 ? 0 : Math.PI;
    gg.add(sign);
  }
  group.add(gg);
  // solid as drawn: the towers all the way up, and the arch with the portcullis under it (high
  // over the road: you walk under it, but nobody stands or flies inside it)
  const put = (lx, r, y0, height, dz = 0) => solid.push({ x: hx + Math.sin(a) * (line + dz) + Math.cos(a) * lx, z: hz + Math.cos(a) * (line + dz) - Math.sin(a) * lx, r, kind: 'wall', y: base + y + y0, height });
  for (const sx of [-1, 1]) for (const dx of [-1.1, 0, 1.1]) for (const dz of [-0.4, 0.4]) put(sx * span + dx, 1.1, -1, H + 0.2, dz);
  for (let lx = -ROAD_HALF + 0.5; lx <= ROAD_HALF - 0.5; lx += 1) put(lx, 1.3, H - 3.9, 2.5);
  return { tier: T.id, name: T.name, a, line };
}

// how far a city's small details (window frames, rails) are drawn: less on phones (quality.js)
let DETAIL_FAR = 90, CELL_FAR = Infinity;
// (cellFar: whole patches of the city further than this aren't drawn: quality.js)
export function setCityDetail(m, cellFar) { DETAIL_FAR = m || 90; CELL_FAR = cellFar || Infinity; }
const detailFar = () => DETAIL_FAR;

// a strip of road from its corners (pairs across it) and triangles, facing up
function roadGeometry(pos, idx) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  if (geo.attributes.normal.getY(0) < 0) { geo.setIndex(idx.map((v, i) => idx[i - (i % 3) + [0, 2, 1][i % 3]])); geo.computeVertexNormals(); }
  return geo;
}

// A city, built a step at a time (it pauses after each house, stretch of wall and merge round): the
// world builds it a few milliseconds a frame while you are still far off, instead of all at once (the
// Central City took several seconds, and froze the game as you walked or flew towards it). Run it to
// the end with finish() (merge.js) to have it at once.
export function* buildCitySteps(place, opts = {}) {
  const S = CITY_STYLES[place.style] || CITY_STYLES.heart;
  const monster = !!place.monster;
  const centre = buildSpawn(place, { market: false, lanterns: false });
  const g = centre.group;
  const cx = place.x, cz = place.z;
  const solid = [...centre.solid];
  const shops = [];
  const doors = doorKeeper();
  const pads = [];

  // how high (x, z) stands above the plaza (Castle Hill and its ramp rise over the city)
  const top = heightAt(cx, cz);
  // (inside the inner wall exactly, the ramp included: the land is drawn lower under its high end)
  const yAt = (x, z) => (Math.hypot(x, z) < INNER_R ? cityLift(x, z) : heightAt(cx + x, cz + z) - top);
  const plan = cityPlan();
  yield;

  // the paved plaza round the shrine
  const paving = paved(PLAZA_R + 6, 0, S.paving, true, 5);
  paving.position.y = 0.03;
  g.add(paving);
  // a strip of street along road `ra` from `from` to `to` metres out, `half` wide either side of
  // `lat`, lying on the ground as it is (so the north road climbs the ramp)
  // (a row every 4 m, and more where the ground bends, at the top and the foot of the ramp: cut
  // straight across a bend, the street sank under the hill's lawn and left a band of grass across it)
  const strip = (ra, from, to, half, lat, y, layer, colour = S.street) => {
    const gyAt = (along) => yAt(Math.sin(ra) * along + Math.cos(ra) * lat, Math.cos(ra) * along - Math.sin(ra) * lat);
    const rows = [];
    const fill = (a, ya, b, yb) => {
      const m = (a + b) / 2, ym = gyAt(m);
      if (b - a > 0.2 && Math.abs(ym - (ya + yb) / 2) > 0.005) { fill(a, ya, m, ym); rows.push([m, ym]); fill(m, ym, b, yb); }
    };
    const n = Math.ceil((to - from) / 4);
    for (let i = 0; i <= n; i++) {
      const along = from + (to - from) * (i / n), gy = gyAt(along);
      if (i) fill(rows[rows.length - 1][0], rows[rows.length - 1][1], along, gy);
      rows.push([along, gy]);
    }
    const pos = [], idx = [];
    rows.forEach(([along, gy], i) => {
      for (const l of [lat - half, lat + half]) pos.push(Math.sin(ra) * along + Math.cos(ra) * l, gy + y, Math.cos(ra) * along - Math.sin(ra) * l);
      if (i) { const k = (i - 1) * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    });
    g.add(pavedGeometry(roadGeometry(pos, idx), colour, layer));
  };
  // the four main roads, broad avenues from the plaza to the inner wall. The north one climbs the
  // ramp to the castle's gate; behind Castle Hill it runs on from the road round the hill's foot
  // to the north gate. A lane either side of the ramp leads round to that road.
  const hillEdge = HILL_ROAD.r + HILL_ROAD.w / 2;
  for (const [name, ra] of Object.entries(ROAD_ANGLES)) {
    if (name !== 'north') { strip(ra, PLAZA_R + 4, INNER_R - 1, ROAD_HALF, 0, 0.03, 3); continue; }
    strip(ra, PLAZA_R + 4, -HILL.z - RAMP.lo + 10, ROAD_HALF, 0, 0.03, 3);
    strip(ra, -HILL.z + hillEdge - 1, INNER_R - 1, ROAD_HALF, 0, 0.03, 3);
    for (const side of [-1, 1]) strip(ra, RING_ROADS[0].r, -HILL.z - Math.sqrt(HILL_ROAD.r ** 2 - SIDE_LANE.lat ** 2) + 2, SIDE_LANE.w / 2, side * SIDE_LANE.lat, 0.02, 4);
  }
  // a road in a ring `r` round (ox, oz), `w` wide, left out wherever `skip(x, z)` says
  const ringRoad = (ox, oz, r, w, y, layer, colour, skip) => {
    const n = Math.ceil((2 * Math.PI * r) / 3), pos = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      for (const q of [r - w / 2, r + w / 2]) pos.push(ox + Math.sin(a) * q, y, oz + Math.cos(a) * q);
      const am = ((i - 0.5) / n) * Math.PI * 2;
      if (i && !skip(ox + Math.sin(am) * r, oz + Math.cos(am) * r)) { const k = (i - 1) * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    return pavedGeometry(roadGeometry(pos, idx), colour, layer);
  };
  // the ring roads, and the Dump's dirt tracks: each stops where it meets the road round Castle Hill
  for (const R of RING_ROADS) {
    // (and the Dump's at the Colosseum, in the Central City)
    const m = ringRoad(0, 0, R.r, R.w, 0.025, 2, S.street, (x, z) => hillDist(x, z) < hillEdge - 1 || (R.dirt && underColosseum(place.id, x, z, -1)));
    if (R.dirt) m.material = matOf(DIRT, 1); // trodden mud, no cobbles
    g.add(m);
  }
  // the road round the foot of Castle Hill, from one side of the ramp to the other
  g.add(ringRoad(HILL.x, HILL.z, HILL_ROAD.r, HILL_ROAD.w, 0.02, 1, S.street, (x, z) => !!rampAt(x, z, RAMP_WALL + 0.5)));

  // the ground: one flat, solid floor for the whole city level, lawn in the middle and darker,
  // trodden earth out in the Dump, and another on top of Castle Hill (the land itself is sunk out
  // of sight inside the inner wall, so its coarse slopes never poke out over the streets)
  g.add(yield* cityFloors(S, monster));
  yield;

  // buildings and walls never move: they are merged into a few meshes at the end
  const fixed = new THREE.Group();
  g.add(fixed);
  const stoneMat = stoneWallMat(S.wall);
  const capMat = matOf(monster ? S.tones[0][0] : '#a8a090', 0.95);

  // ---------- the wall holding up Castle Hill, and the ramp through it ----------
  const wallBase = top; // the city's own height in the world
  const hx = cx + HILL.x, hz = cz + HILL.z;
  const hillG = new THREE.Group(); // (in the hill's own space: its middle at 0, 0)
  hillG.position.set(HILL.x, 0, HILL.z);
  fixed.add(hillG);
  // how high the ramp's road is, `along` metres from the hill's middle (beyond its ends: the ground there)
  const rampY = (along) => (along > RAMP.lo && along < RAMP.hi ? HILL.y * (RAMP.hi - along) / (RAMP.hi - RAMP.lo) : hillY(along));
  const ra = RAMP.a, b = HILL.r, up = HILL.y, face = b + TERRACE;
  {
    yield;
    const seg = 3;
    const n = Math.round((2 * Math.PI * face) / seg);
    const gap = (a, r, w) => { const { along, lat } = alongRoad(Math.sin(a) * r, Math.cos(a) * r, ra); return along > 0 && Math.abs(lat) < w; };
    const walkGeo = new THREE.BoxGeometry(seg * (b - 1.5) / face + 0.3, 0.3, TERRACE + 1.5); // (the same for the whole ring)
    for (let i = 0; i < n; i++) {
      if (i % 40 === 39) yield;
      const a = (i / n) * Math.PI * 2;
      // (none reaching into the ramp's road: a stretch is 3 m long, so one whose middle stood just
      // off the road stuck 0.65 m out into it; the ramp's own wall fills the corner)
      if (gap(a, face, ROAD_HALF + seg / 2)) continue;
      // the face of the wall, from the city up past the hill's top (a parapet), and the walk on top
      // (every other stretch a hair thicker: where neighbours overlap at the joint their faces never
      // lie in one plane, which made the joints flicker)
      const h = up + 1.1;
      const w = new THREE.Mesh(stoneBox(seg + 0.25, h + 0.6, 1.2 + (i % 2) * JOINT), stoneMat);
      w.position.set(Math.sin(a) * (face - 0.4), -0.6 + (h + 0.6) / 2, Math.cos(a) * (face - 0.4));
      w.rotation.y = a;
      hillG.add(w);
      if (!gap(a, b - 1, ROAD_HALF + 0.5)) {
        const walk = new THREE.Mesh(walkGeo, capMat);
        walk.position.set(Math.sin(a) * (b + TERRACE / 2 - 1.75), up - 0.12, Math.cos(a) * (b + TERRACE / 2 - 1.75));
        walk.rotation.y = a;
        hillG.add(walk);
      }
      if (i % 2 === 0) { const m = new THREE.Mesh(stoneBox(1.3, 0.6, 1.2), stoneMat); m.position.set(Math.sin(a) * (face - 0.4), up + 1.4, Math.cos(a) * (face - 0.4)); m.rotation.y = a; hillG.add(m); }
      // solid all along, up to a little over the battlements: too high to jump over, but you can
      // fly over it. Four posts to a stretch, down the middle of the wall and as thick as it, so its
      // face is smooth on both sides
      for (let q = 0; q < 4; q++) {
        const aq = a + ((q - 1.5) * seg / 4) / face;
        if (!gap(aq, face, ROAD_HALF + RAMP_WALL + 0.5)) solid.push({ x: hx + Math.sin(aq) * (face - 0.4), z: hz + Math.cos(aq) * (face - 0.4), r: 0.6, kind: 'wall', y: wallBase - 1, height: up + 4.2 });
      }
    }
    yield;
  }
  // the gate onto the hill, where the ramp climbs through the wall
  const innerGates = [cityGate(hillG, TIERS[0], b + GATE_AT, rampY(b + GATE_AT), stoneMat, capMat, hx, hz, solid, wallBase)];
  // the ramp: a road climbing between two stone walls, cut into the hill and built out over the city
  for (const side of [-1, 1]) {
    const lat = side * (ROAD_HALF + RAMP_WALL / 2);
    const at = (along) => [Math.sin(ra) * along + Math.cos(ra) * lat, Math.cos(ra) * along - Math.sin(ra) * lat];
    // where the ramp's wall passes through the hill's wall it stands as high as that wall, so no
    // notch is left open above the ramp's wall between the hill and the gate
    {
      const a0 = b - 0.5, a1 = b + GATE_AT - 1.4, [x, z] = at((a0 + a1) / 2);
      const w = new THREE.Mesh(stoneBox(RAMP_WALL, up + 1.7, a1 - a0), stoneMat);
      w.position.set(x, (-0.6 + up + 1.1) / 2, z);
      w.rotation.y = ra;
      hillG.add(w);
    }
    for (let along = RAMP.lo, j = 0; along < RAMP.hi; along += 2, j++) {
      const mid = along + 1, rY = rampY(mid), gY = hillY(mid), [x, z] = at(mid);
      const top2 = Math.max(rY, gY) + 0.9, bot = Math.min(rY, gY) - 0.6;
      const w = new THREE.Mesh(stoneBox(RAMP_WALL + (j % 2) * JOINT, top2 - bot, 2.05), stoneMat); // overlapping blocks a hair apart in thickness (see JOINT)
      w.position.set(x, (top2 + bot) / 2, z);
      w.rotation.y = ra;
      hillG.add(w);
    }
    // the wall is solid right through, ends and all: a row of posts every metre along the road's
    // edge, through the middle and along the outer edge, from its foot to well over its top (too
    // high to jump, but nothing invisible far above it)
    for (let along = RAMP.lo + 0.5; along < RAMP.hi; along += 1) {
      let wTop = -Infinity, wBot = Infinity;
      for (const m of [along - 1, along + 1]) { const rY = rampY(m), gY = hillY(m); wTop = Math.max(wTop, rY, gY); wBot = Math.min(wBot, rY, gY); }
      for (const Lw of [ROAD_HALF + 0.5, ROAD_HALF + 1.6, ROAD_HALF + 2.7, ROAD_HALF + RAMP_WALL - 0.2]) {
        solid.push({ x: hx + Math.sin(ra) * along + Math.cos(ra) * Lw * side, z: hz + Math.cos(ra) * along - Math.sin(ra) * Lw * side, r: 0.75, kind: 'wall', y: wallBase + wBot - 0.6, height: wTop - wBot + 3.1 });
      }
    }
  }

  // ---------- the buildings ----------
  // put one up: its middle at (x, z) on its ring, its door facing (fx, fz)
  const raise = (b, x, z, fx, fz, w, d) => {
    doors.add(b);
    if (S.decor === 'reeds') stilts(b, w, d); // up on stilts above the mud
    const at = placeAt(fixed, b, x, z, fx, fz, d);
    boxColliders(cx + at.bx, cz + at.bz, w, d, at.rot, solid, b.userData.height);
    fixtures(b, cx + at.bx, cz + at.bz, at.rot, b.position.y, solid, pads);
    return at;
  };
  const shopName = (id) => (id === 'guild' ? (monster ? DARK_GUILD_NAME : GUILD_NAME) : id === ESTATE_ID ? ESTATE_NAME : id === BANK_ID ? BANK_NAME : id === JOB_OFFICE_ID ? JOB_OFFICE_NAME : id === 'city_smith' ? smithAt(id, cx, cz)?.shop || MARKETS[id].name : MARKETS[id].name); // (each city's forge has its own smith: data/smiths.mjs)
  // the Main Guild Hall in the Common Quarter, by the south road: a great double door in the
  // middle of its front, its bell tower behind, and a terrace of tables before it (see guildTerrace)
  const lampSpots = []; // where the lamp posts stand: { x, z, y } (see below)
  let guildFolk = [];
  {
    const { x, z, w, d, h, fx, fz } = GUILD_SPOT;
    const [wall0, roof0, accent] = SHOP_LOOK.guild;
    const [wall, roof] = monster ? S.tones[0] : [wall0, roof0];
    const b = house(w, d, h, wall, roof, shopName('guild'), { style: 'guild', accent, doorX: 0, doorW: 5 });
    const at = raise(b, x, z, fx, fz, w, d);
    shops.push({ id: 'guild', name: shopName('guild'), x: cx + at.x, z: cz + at.z, building: true });
    const tower = buildTower({ size: 3.6, height: 19, wall: monster ? S.tones[0][0] : '#d8ccb0', roof });
    tower.position.set(x - fx * (d / 2 - 1.5), 0, z - fz * (d / 2 - 1.5));
    fixed.add(tower);
    solid.push({ x: cx + tower.position.x, z: cz + tower.position.z, r: 2.6, kind: 'wall', height: 19 });
    guildFolk = guildTerrace({ fixed, solid, lamps: lampSpots, cx, cz, matOf, S, spot: GUILD_SPOT });
  }
  // the city's shops, the Real Estate office and the furniture shops
  plan.shops.forEach((p, i) => {
    const [wall0, roof0, accent] = SHOP_LOOK[p.id];
    const [wall, roof] = monster ? S.tones[i % S.tones.length] : [wall0, roof0];
    const b = house(p.w, p.d, p.h, wall, roof, shopName(p.id), { style: [ESTATE_ID, BANK_ID, JOB_OFFICE_ID].includes(p.id) ? 'guild' : 'shop', accent });
    const at = raise(b, p.x, p.z, p.fx, p.fz, p.w, p.d);
    shops.push({ id: p.id, name: shopName(p.id), x: cx + at.x, z: cz + at.z, building: true });
  });
  // the Academies, each with its class's roof colour; children go in to register and train
  ACADEMIES.forEach(({ school, x, z, fx, fz }, i) => {
    const name = SCHOOLS[school].academy;
    const wall = monster ? S.tones[(i + 3) % S.tones.length][0] : '#e4dcc8';
    const b = house(ACADEMY_W, ACADEMY_D, 6.5, wall, SCHOOLS[school].roof, name, { style: 'academy', doorX: 0 });
    const at = raise(b, x, z, fx, fz, ACADEMY_W, ACADEMY_D);
    shops.push({ id: `academy_${school}`, name, school, x: cx + at.x, z: cz + at.z, building: true });
  });
  yield;
  const open = quarters(g, S, solid, cx, cz, plan);
  yield;
  // the plaza's gardens, and the trees along the main roads
  plazaGardens({ fixed, solid, cx, cz, matOf, S });
  yield;
  avenueTrees({ fixed, solid, lamps: lampSpots, cx, cz, matOf, S });
  yield;

  // the castle on top of Castle Hill, north of the plaza, its doors facing the middle of the city:
  // the Emperors' Castle, or in a Monster City its Citadel, the same castle in the city's own stone
  // and colours, with horns on its towers and its own guards (see emperorcastle.js)
  yield;
  const gearOf = Object.fromEntries(Object.entries(S.gear).map(([key, id]) => [key, ITEMS[id]]));
  const castleTitle = castleName(place), G = S.guards;
  const theme = monster ? { ...S.castle, name: castleTitle, horns: true, doorGuards: [G[0], G[1 % G.length]], gateGuards: [G[0], G[1 % G.length]], wallGuards: [G[1 % G.length], G[0]] } : null;
  const castle = yield* buildEmperorsCastle({ spot: CASTLE_SPOT, rot: Math.atan2(-CASTLE_SPOT.x, -CASTLE_SPOT.z), cx, cz, solid, theme,
    kit: { matOf, stoneWallMat, stoneBox, guard: (race) => lazyGuard(race, gearOf) } });
  g.add(castle.group);
  shops.push({ id: 'castle', name: castleTitle, x: castle.door.x, z: castle.door.z, building: true });
  yield;
  // its private gardens, round the outside of its walls (in a Monster City, the Elders' Circle and
  // its great fire stand in the garden behind the castle)
  const hillFire = castleGardens({ fixed, solid, pads, lamps: lampSpots, cx, cz, matOf, S, stone: stoneWallMat(monster ? S.castle.pale : '#d6cdb8'), stoneBox, elders: monster, name: monster ? 'Citadel Gardens' : 'Royal Gardens' });
  yield;

  // the houses of the townsfolk: shacks in the Dump, town houses in the Common Quarter, manors
  // in the Noble Quarter; and the houses standing empty, for sale (a sign in front says so, or
  // whose they are once bought: see setOwners)
  const tones = monster ? S.tones : TOWN_TONES;
  const houses = cityHouses(place.id);
  // the folk of each home: its size (storeys and door) suits them (RACE_HOME)
  const homeAt = opts.home?.city === place.id ? opts.home.house : -1;
  const homeRace = (h) => (h.i === homeAt ? opts.home.race : S.guards[h.i % S.guards.length]);
  const putHome = (h, key) => {
    const [wall, roof] = tones[(h.i * 7 + Math.floor(h.i / 3) + (key === 'sale' ? 3 : 0)) % tones.length];
    const size = key === 'sale' ? 1 : RACE_HOME[homeRace(h)] ?? 1, k = homeFootprint(size);
    const w = h.w * k, d = h.d * k, doorX = h.doorX * k;
    const hb = h.style === 'shack' ? buildShack({ w, d, seed: `${place.id}:${key}${h.i}`, doorX, size })
      : buildHouse({ w, d, floors: h.floors, wall: h.style === 'manor' && !monster ? '#ece4d4' : wall, roof, seed: `${place.id}:${key}${h.i}`, doorX, over: 0.1, style: h.style === 'manor' ? 'manor' : 'house', size });
    const at = raise(hb, h.x, h.z, h.fx, h.fz, w, d);
    if (h.tilt) hb.rotation.y += h.tilt;
    // your family's house carries a sign high over its roof, seen across the city
    if (!key && h.i === homeAt) { const sign = homeSign(); sign.position.set(at.bx, hb.position.y + (hb.userData.height || 6) + 2.4, at.bz); g.add(sign); }
    if (h.style === 'manor') garden(fixed, h, solid, cx, cz);
  };
  // (the Dump's shacks where the Colosseum stands in the Central City were cleared away for it)
  const cleared = (o) => underColosseum(place.id, o.x, o.z, (o.w ? Math.max(o.w, o.d) / 2 : 0) + 2);
  for (const h of houses) if (!h.gone && !cleared(h)) { putHome(h, ''); yield; } // (a 'gone' house gave its place to the Mages' Academy)
  const saleSigns = new Map();
  for (const h of plan.sale) {
    if (cleared(h)) continue;
    putHome(h, 'sale');
    const out = h.d / 2 + 2.2, side = (h.doorX > 0 ? -1 : 1) * Math.max(h.w / 2 - 1.1, Math.abs(h.doorX) + 1.9); // (beside the door, never in front of it)
    const sx = h.x + h.fx * out + h.fz * side, sz = h.z + h.fz * out - h.fx * side;
    saleSigns.set(h.id, houseSign(g, fixed, sx, 0, sz, h.rot, solid, cx, cz));
    yield;
  }
  // the junk piled up in the Dump, and its dead trees, puddles and barrel fires
  for (const j of plan.junk) if (!cleared(j)) junkPile(fixed, j, solid, cx, cz);
  const fires = dumpBleak({ fixed, solid, cx, cz, matOf, S, placeId: place.id });

  // the Colosseum, in the Dump between the south and east roads (see arena.mjs): the Central City's,
  // with the duels' notice board, and each Monster City's in its own stone, for its champions' bouts
  yield;
  let colosseum = null;
  if (COLOSSEUM_CITIES.includes(place.id)) {
    const lx = Math.sin(COLOSSEUM.a) * COLOSSEUM.r, lz = Math.cos(COLOSSEUM.a) * COLOSSEUM.r;
    const look = monster ? { ...S.castle, sand: S.sand, decor: S.decor, name: `${place.name} Colosseum` } : null;
    colosseum = buildColosseum({ fixed, g, lx, lz, turn: COLOSSEUM.a + Math.PI, y: 0, cx, cz, cityY: heightAt(cx, cz), solid, matOf, textTexture, lazyCharacter, buildCharacter, bodyHeight, races: S.guards, look });
    colosseum.place = colosseumPlace(place.id);
    if (!monster) {
      shops.push({ id: 'colosseum', name: 'The Colosseum', x: colosseum.board.x, z: colosseum.board.z });
      colosseumBoard(fixed, colosseum.board.x - cx, 0, colosseum.board.z - cz, colosseum.centre.x - cx, colosseum.centre.z - cz, solid, cx, cz, wallBase);
    }
  }

  // the walls: outer fortress wall, moat, inner wall (see walls())
  const wallMat = matOf(S.wall, 0.95);
  // (they stand at the city's foot, the Dump's level)
  const foot = yAt(0, INNER_R + 6), lowFixed = new THREE.Group(), lowLive = new THREE.Group();
  lowFixed.position.y = foot; lowLive.position.y = foot;
  fixed.add(lowFixed); g.add(lowLive);
  yield;
  const bridges = yield* walls(lowFixed, lowLive, S, wallMat, cx, cz, solid, wallBase + foot);
  yield;
  yield* mergeStillSteps(fixed, { cell: 120 }); // the city is big: coarse cells keep the draw calls down
  freezeStill(fixed);

  // street lamps: round the plaza, along the main roads, by the Guild Hall's terrace and in the
  // castle's gardens. Each is an iron post with an arm, a glass lantern under a little iron roof,
  // glowing warm, and a real glow on the stones around it at night (see lightpool.js: only the
  // nearest few cast light, so all these lamps cost no more than four)
  const lampMat = new THREE.MeshStandardMaterial({ color: S.lamp[0], emissive: S.lamp[1], emissiveIntensity: 1.6 });
  const iron = matOf('#2e2a26', 0.6, { metalness: 0.4 });
  const lampIron = new THREE.Group(); g.add(lampIron); // merged below, posts and glass alike
  const LAMP = { pole: new THREE.CylinderGeometry(0.08, 0.12, 3.4, 8), base: new THREE.CylinderGeometry(0.2, 0.24, 0.3, 8), arm: new THREE.BoxGeometry(0.06, 0.06, 0.6),
    roof: new THREE.ConeGeometry(0.34, 0.26, 4), cap: new THREE.BoxGeometry(0.34, 0.05, 0.34), glass: new THREE.BoxGeometry(0.3, 0.6, 0.3) };
  for (let i = 0; i < 16; i++) { const a = ((i + 0.5) / 16) * Math.PI * 2; lampSpots.push({ x: Math.cos(a) * (PLAZA_R - 2), z: Math.sin(a) * (PLAZA_R - 2), y: 0, face: Math.atan2(-Math.cos(a), -Math.sin(a)) }); }
  for (const { x: px, z: pz, y, face = 0 } of lampSpots) {
    const post = new THREE.Group(); post.position.set(px, y, pz); post.rotation.y = face; lampIron.add(post);
    const pole = new THREE.Mesh(LAMP.pole, iron); pole.position.y = 1.7; post.add(pole);
    const base = new THREE.Mesh(LAMP.base, iron); base.position.y = 0.15; post.add(base);
    const arm = new THREE.Mesh(LAMP.arm, iron); arm.position.set(0, 3.3, 0.28); post.add(arm);
    const roof = new THREE.Mesh(LAMP.roof, iron); roof.position.set(0, 3.12, 0.55); roof.rotation.y = Math.PI / 4; post.add(roof);
    const cap = new THREE.Mesh(LAMP.cap, iron); cap.position.set(0, 2.42, 0.55); post.add(cap);
    const glass = new THREE.Mesh(LAMP.glass, lampMat);
    glass.position.set(px + Math.sin(face) * 0.55, y + 2.72, pz + Math.cos(face) * 0.55);
    lampIron.add(glass);
    const glow = new GlowLight(S.lamp[1], 6, 11, 1.6); glow.position.set(glass.position.x, y + 2.6, glass.position.z); g.add(glow);
    solid.push({ x: cx + px, z: cz + pz, r: 0.18, kind: 'wall', height: 3.4 });
  }
  // (and the Dump's barrel fires: a low, red glow)
  for (const f of fires) { const glow = new GlowLight('#ff5a1a', 4, 8, 1.6); glow.position.set(f.x, 1.3, f.z); g.add(glow); }
  if (hillFire) { const glow = new GlowLight('#ff6a20', 9, 22, 1.6); glow.position.set(hillFire.x, hillFire.y + 2.4, hillFire.z); g.add(glow); }
  yield* mergeStillSteps(lampIron);

  // two guards at each gate, in plate with spears, who check everyone's ID on the way in
  const guards = [];
  const guardRaces = S.guards;
  const guardGear = Object.fromEntries(Object.entries(S.gear).map(([k, id]) => [k, ITEMS[id]]));
  const gates = [];
  for (const [k, a] of GATE_ANGLES.entries()) {
    const ox = Math.sin(a), oz = Math.cos(a); // outward
    gates.push({ x: cx + ox * CITY_R, z: cz + oz * CITY_R, a });
    for (const side of [-1, 1]) {
      const race = guardRaces[(k * 2 + (side > 0 ? 1 : 0)) % guardRaces.length];
      const body = lazyGuard(race, guardGear);
      const r = CITY_R + 3.5, lat = side * 3.4;
      const x = ox * r + oz * lat, z = oz * r - ox * lat;
      body.position.set(x, heightAt(cx + x, cz + z) - heightAt(cx, cz), z);
      body.rotation.y = a; // facing out, towards those coming in
      g.add(body);
      guards.push(body);
      solid.push({ x: cx + x, z: cz + z, r: 0.6, kind: 'wall', y: heightAt(cx + x, cz + z), height: 2 });
    }
  }
  // two guards at the gate onto Castle Hill, on the higher side, who read your City Pass on the
  // way in (see data/citypass.mjs); they stand at the road's edges and leave the middle open
  innerGates.forEach((G, n) => {
    for (const side of [-1, 1]) {
      const race = guardRaces[(n * 2 + (side > 0 ? 1 : 0) + 1) % guardRaces.length];
      const body = lazyGuard(race, guardGear);
      const along = G.line - 2.4, lat = side * (ROAD_HALF - 1.4); // (clear of the towers: a guard pressed into one looked half inside it)
      const x = HILL.x + Math.sin(G.a) * along + Math.cos(G.a) * lat, z = HILL.z + Math.cos(G.a) * along - Math.sin(G.a) * lat;
      body.position.set(x, yAt(x, z), z);
      body.rotation.y = G.a; // facing out, down the ramp, towards those coming up
      g.add(body);
      guards.push(body);
      solid.push({ x: cx + x, z: cz + z, r: 0.5, kind: 'wall', y: wallBase + yAt(x, z), height: 2 });
    }
  });

  // townsfolk: families at their doors, and merchants and businessmen round the plaza
  const npcs = [];
  // (`gear`: the armour and weapon they wear, for the city's soldiers)
  const addNpc = (race, x, z, faceA, { gear, ...info }) => {
    const body = lazyCharacter(() => {
      const b = buildCharacter({ race, form: 'humanoid', look: info.look || {} });
      if (gear) wearGear(b, gear);
      if (info.small) b.scale.setScalar(0.58);
      return b;
    }, bodyHeight(race, 'humanoid') * (info.small ? 0.58 : 1));
    body.position.set(x, heightAt(cx + x, cz + z) - heightAt(cx, cz), z);
    body.rotation.y = faceA;
    g.add(body);
    // your own parents carry a sign over their heads, so you can find them in a crowd
    if (info.mine) { const sign = parentSign(info.name); sign.position.y = (body.userData.height || 1.8) + 0.55; body.add(sign); }
    const npc = { ...info, x: cx + x, z: cz + z };
    npcs.push(npc);
    // townsfolk stroll about near their spot: parents in front of their house, traders round the plaza
    walkers.push({ body, npc, hx: x, hy: body.position.y, hz: z, range: info.still ? 0.4 : info.range ?? (info.kind === 'parent' ? 2.6 : info.kind === 'child' ? 7 : 5), tx: x, tz: z, wait: 1 + rnd2() * 4, talk: 0 });
    return npc;
  };
  const walkers = [];
  let seed2 = 7;
  const rnd2 = () => { seed2 = (seed2 * 16807) % 2147483647; return seed2 / 2147483647; };
  let lastT = null;
  // A Ceremony at the shrine: the townsfolk come to the plaza and stand in a ring round the shrine
  // to watch the child's card be revealed, then go home. Those far off come in from the plaza's edge
  // (and go back that way), so nobody walks through the houses.
  // Only the GATHER_MAX who live nearest the plaza come (and your own parents, always): a city has
  // some 500 townsfolk, and all of them packed into one ring was over twenty million triangles in
  // view at once, which is what made the plaza crawl whenever there was news of an attack.
  let gathering = false, comers = null;
  const EDGE = PLAZA_R - 6;
  const gather = (on) => {
    if (on === gathering) return;
    gathering = on;
    if (!comers) {
      const may = walkers.filter((w) => w.npc.kind !== 'teacher' && w.npc.kind !== 'stall' && w.npc.kind !== 'mentor');
      may.sort((p, q) => (q.npc.mine ? 1 : 0) - (p.npc.mine ? 1 : 0) || Math.hypot(p.hx, p.hz) - Math.hypot(q.hx, q.hz));
      comers = may.slice(0, GATHER_MAX);
    }
    comers.forEach((w, i) => {
      const a = (i * 2.399963) % (Math.PI * 2), r = 9.5 + (i % 3) * 1.3;
      if (on) {
        w.slot = { x: Math.cos(a) * r, z: Math.sin(a) * r };
        if (Math.hypot(w.body.position.x, w.body.position.z) > EDGE + 2) { w.body.position.set(Math.cos(a) * EDGE, yAt(Math.cos(a) * EDGE, Math.sin(a) * EDGE), Math.sin(a) * EDGE); w.away = true; }
        w.tx = w.slot.x; w.tz = w.slot.z; w.wait = (i % 7) * 0.4;
      } else if (w.slot) {
        if (w.away) { w.tx = Math.cos(a) * EDGE; w.tz = Math.sin(a) * EDGE; } else { w.tx = w.hx; w.tz = w.hz; }
        w.slot = null; w.wait = (i % 5) * 0.5;
      }
    });
  };
  // (`steer`: the walk map's way round houses and walls, pathing.js, where it has one)
  function walkFolk(t, you, blocked, steer) {
    const dt = lastT === null ? 0 : Math.min(0.1, t - lastT);
    lastT = t;
    for (const w of walkers) {
      const b = w.body;
      let speed = 0;
      if (w.slot && Math.hypot(w.tx - b.position.x, w.tz - b.position.z) < 0.15) {
        // in the ring: watch the shrine
        const want = Math.atan2(-b.position.x, -b.position.z);
        b.rotation.y += Math.atan2(Math.sin(want - b.rotation.y), Math.cos(want - b.rotation.y)) * Math.min(1, dt * 4);
      } else if (!w.slot && w.away && !gathering && Math.hypot(w.tx - b.position.x, w.tz - b.position.z) < 0.15) {
        // back at the plaza's edge: home again
        b.position.set(w.hx, w.hy, w.hz); w.tx = w.hx; w.tz = w.hz; w.away = false;
        w.npc.x = cx + w.hx; w.npc.z = cz + w.hz;
      } else if (w.npc.talkUntil && w.npc.talkUntil > t) {
        // talking: stop and face whoever spoke to them
        if (you) b.rotation.y = Math.atan2(you.x - cx - b.position.x, you.z - cz - b.position.z);
      } else if (w.wait > 0) w.wait -= dt;
      else {
        const dx = w.tx - b.position.x, dz = w.tz - b.position.z, d = Math.hypot(dx, dz);
        if (d < 0.15 && (w.slot || w.away)) speed = 0;
        else if (d < 0.15) {
          w.wait = 2 + rnd2() * 6;
          // the next spot: somewhere near home, never further from the middle than home (not into a house)
          for (let k = 0; k < 6; k++) {
            const a = rnd2() * Math.PI * 2, r = w.range * Math.sqrt(rnd2());
            const nx = w.hx + Math.cos(a) * r, nz = w.hz + Math.sin(a) * r, nd = Math.hypot(nx, nz);
            // (and on the same level: never up Castle Hill, never into the shrine)
            if (nd > 11 && Math.abs(yAt(nx, nz) - w.hy) < 0.3) { w.tx = nx; w.tz = nz; break; }
          }
        } else {
          speed = w.slot || w.away ? 1.6 : 1.1;
          const step = Math.min(d, speed * dt);
          const h = steer?.(w, cx + b.position.x, undefined, cz + b.position.z, cx + w.tx, cz + w.tz, t) ?? null;
          w.head = h ?? Math.atan2(dx, dz);
          const nx = b.position.x + Math.sin(w.head) * step, nz = b.position.z + Math.cos(w.head) * step;
          // people are solid: wait for you to step aside, and turn back from a wall
          if (you && Math.hypot(cx + nx - you.x, cz + nz - you.z) < 0.75) { speed = 0; w.wait = 0.5; }
          else if (blocked?.(cx + nx, cz + nz, 0.28)) { speed = 0; if (!w.slot && !w.away) { w.tx = b.position.x; w.tz = b.position.z; } }
          else {
            b.position.x = nx; b.position.z = nz;
            // up onto a porch or its steps (and down again), never wading through them
            b.position.y = padAt(pads, cx + nx, cz + nz) ?? w.hy;
          }
        }
        if (speed) {
          const want = w.head;
          b.rotation.y += Math.atan2(Math.sin(want - b.rotation.y), Math.cos(want - b.rotation.y)) * Math.min(1, dt * 6);
          w.npc.x = cx + b.position.x; w.npc.z = cz + b.position.z;
        }
      }
      if (isShown(b)) animateCharacter(b, t, speed ? 0.9 : 0); // (not the far ones nobody sees)
    }
  }
  for (const h of houses) {
    if (h.i !== homeAt && h.i % 12) continue;
    const race = homeRace(h);
    const fam = familyOf(place.id, h.i, race);
    const out = h.d / 2 + 1.4;
    fam.parents.forEach((p, j) => {
      if (h.i === homeAt && opts.home.dead?.includes(j)) return; // gone dark of old age
      const side = j ? 1.1 : -1.1;
      addNpc(race, h.x + (h.door?.x || 0) + h.fx * out - h.fz * side, h.z + (h.door?.z || 0) + h.fz * out + h.fx * side, h.rot, { kind: 'parent', name: p.name, job: p.job, mine: h.i === homeAt, house: h.i });
    });
  }
  // children playing in the playground
  open.kids.forEach(([x, z], i) => {
    const race = S.guards[(i * 3 + 1) % S.guards.length];
    addNpc(race, x, z, i, { kind: 'child', name: townName(monster ? 'monster' : 'player', seeded(`${place.id}:kid${i}`)), small: true });
  });
  const rnd = seeded(place.id);
  const side = monster ? 'monster' : 'player';
  [['merchant', 'Merchant'], ['businessman', 'Businessman'], ['merchant', 'Merchant'], ['businessman', 'Businessman'], ['merchant', 'Cloth Merchant'], ['merchant', 'Fruit Seller']].forEach(([kind, title], i) => {
    const a = (i / 6) * Math.PI * 2 + 0.3, r = PLAZA_R - 7;
    addNpc(S.guards[i % S.guards.length], Math.cos(a) * r, Math.sin(a) * r, Math.atan2(Math.cos(a), Math.sin(a)), { kind, title, name: townName(side, rnd) });
  });
  // folk about the tables in front of the Guild Hall
  guildFolk.forEach(([x, z], i) => addNpc(S.guards[(i * 2 + 1) % S.guards.length], x, z, GUILD_SPOT.rot + Math.PI, { kind: 'shopper', name: townName(side, rnd), range: 3 }));

  // ---------- the markets: stalls along the main roads, each with its seller, and shoppers ----------
  const STALL_LOOK = {
    stall_bread: [['#f0e2c0', '#b8782a'], ['#d8a85a', '#c89048', '#e8c890']], stall_greens: [['#e8d8a8', '#4a8a3a'], ['#e07020', '#6aa04a', '#c83a2a', '#e0b030']],
    stall_grill: [['#f0e4cc', '#a83a2a'], ['#8a4a2a', '#a85a3a', '#e8d0a0']], stall_drinks: [['#e8f0f0', '#2a7a8a'], ['#6ac8d0', '#e8a040', '#f0f0e0']],
    stall_cloth: [['#efe4d4', '#7a3a6a'], ['#c84a5a', '#4a6aa8', '#e8d8b0', '#6a8a4a']], stall_tools: [['#d8d0c0', '#4a4a4a'], ['#6a5a4a', '#8a8a8a', '#4a3a2a']],
    stall_herbs: [['#e8f0d8', '#3a6a3a'], ['#4a8a3a', '#8ac85a', '#c8d890']], stall_soup: [['#d8c8a8', '#8a5a2a'], ['#8a6a3a', '#c8a060', '#5a4a3a']],
    stall_sweets: [['#f8e8d8', '#c8506a'], ['#8a5a2a', '#c8a050', '#6a2a4a']], stall_roast: [['#f0e0c8', '#8a3a1a'], ['#9a5a2a', '#b8703a', '#e0c090']],
    stall_scrap: [['#a89a80', '#6a5a4a'], ['#7a5a3a', '#5a5a5a', '#8a6a4a', '#6a4a3a']],
  };
  const vendorRnd = seeded(`${place.id}:market`);
  // the stalls and the Dump's dirt patches never move: merged at the end like the houses (unmerged,
  // the market stalls alone were thousands of draw calls, and the game lagged in the city)
  const market = new THREE.Group();
  g.add(market);
  plan.stalls.forEach((st, i) => {
    const [colors, goods] = STALL_LOOK[st.id] || STALL_LOOK.stall_greens;
    const keeper = S.guards[(i * 5 + 2) % S.guards.length];
    const { group: sg, solid: parts, size } = marketStall(MARKETS[st.id].name, colors, goods, bodyHeight(keeper, 'humanoid'));
    sg.position.set(st.x, 0, st.z); sg.rotation.y = st.rot;
    market.add(sg);
    const c = Math.cos(st.rot), sn = Math.sin(st.rot);
    const local = (lx, lz) => ({ x: st.x + lx * c + lz * sn, z: st.z - lx * sn + lz * c });
    for (const [lx, lz, r, height, lift] of parts) { const w = local(lx, lz); solid.push({ x: cx + w.x, z: cz + w.z, r, kind: 'wall', height, ...(lift ? { lift, camOnly: true } : {}) }); }
    // the seller behind the counter (talk to them to buy), and a shopper or two in front
    const v = local(0, -0.45 * size[2]);
    addNpc(keeper, v.x, v.z, st.rot, { kind: 'stall', market: st.id, title: MARKETS[st.id].name, name: townName(side, vendorRnd), still: true });
    for (let k = 0; k < (i % 3 === 0 ? 2 : 1); k++) {
      const q = local((k ? 1 : -1) * 0.9, 2.1 * size[2] + vendorRnd() * 0.8);
      addNpc(S.guards[(i * 3 + k + 4) % S.guards.length], q.x, q.z, st.rot + Math.PI, { kind: 'shopper', name: townName(side, vendorRnd), range: 5 });
    }
  });
  // a sign at each end of Market Street, where it meets the south road
  {
    const r = plan.marketStreet.r + plan.marketStreet.w / 2 + 1.2;
    const postMat = matOf('#5a3e26', 1);
    for (const dir of [-1, 1]) {
      const a = dir * (11.5 / r);
      const at = new THREE.Group(); at.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); at.rotation.y = a + Math.PI / 2; market.add(at);
      for (const x of [-1.25, 1.25]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.4, 0.14), postMat); p.position.set(x, 1.7, 0); at.add(p); }
      const bar = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.1, 0.16), postMat); bar.position.set(0, 3.42, 0); at.add(bar);
      const board = twoFacedSign('Market Street', 2.4, 0.55); board.position.set(0, 3.0, 0); at.add(board);
      for (const x of [-1.25, 1.25]) { const w = { x: at.position.x + Math.cos(at.rotation.y) * x, z: at.position.z - Math.sin(at.rotation.y) * x }; solid.push({ x: cx + w.x, z: cz + w.z, r: 0.15, kind: 'wall', height: 3.4 }); }
    }
  }
  // ---------- life in the Dump: children playing in the dirt, folk lying or sitting about ----------
  const dirtMat = matOf('#6e5e46', 1);
  const ballMats = ['#c8402a', '#3a6ab0', '#d8b030'].map((col) => matOf(col, 0.6));
  plan.yards.forEach((Y) => {
    if (cleared(Y)) return;
    const patch = new THREE.Mesh(flatDisc(3.2, 16), onLayer(dirtMat, 1));
    patch.position.set(Y.x, 0.03, Y.z); market.add(patch);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), ballMats[Y.seed % 3]);
    ball.position.set(Y.x + 0.8, 0.16, Y.z - 0.5); ball.castShadow = true; market.add(ball);
    for (let k = 0; k < Y.kids; k++) {
      const a = (k / Y.kids) * Math.PI * 2 + Y.seed;
      const x = Y.x + Math.cos(a) * 1.8, z = Y.z + Math.sin(a) * 1.8;
      addNpc(S.guards[(Y.seed * 3 + k) % S.guards.length], x, z, a + Math.PI, { kind: 'child', name: townName(side, vendorRnd), small: true, range: 3 });
    }
  });
  const blanketMats = ['#6a5a48', '#7a4a3a', '#5a5a4a', '#8a7a5a'].map((col) => matOf(col, 1));
  plan.idlers.forEach((I) => {
    if (cleared(I)) return;
    const race = S.guards[(I.seed * 7 + 3) % S.guards.length];
    const H = bodyHeight(race, 'humanoid');
    const face = I.a + Math.PI / 2 + (I.seed % 2 ? 0.4 : -0.4);
    const at = new THREE.Group(); at.position.set(I.x, 0, I.z); at.rotation.y = face; g.add(at);
    const blanket = new THREE.Mesh(new THREE.PlaneGeometry(I.pose === 'lying' ? 1.1 : 1.2, I.pose === 'lying' ? H + 0.3 : 1.2), onLayer(blanketMats[I.seed % 4], 6));
    blanket.rotation.x = -Math.PI / 2; blanket.position.set(0, 0.03, I.pose === 'lying' ? -H / 2 : 0.2); at.add(blanket);
    // built only when you come near (like all townsfolk)
    const body = lazyCharacter(() => {
      const b = buildCharacter({ race, form: 'humanoid', look: {} });
      const h = b.userData.height || H;
      if (I.pose === 'lying') {
        // flat on their back on an old blanket, asleep
        b.rotation.x = -Math.PI / 2; b.position.y = 0.14;
      } else {
        // sitting on the ground, legs out in front
        const leg = b.userData.rig?.legs?.[0];
        for (const l of b.userData.rig?.legs || []) l.hip.rotation.x = -Math.PI / 2;
        b.position.y = Math.max(-(leg?.thighLen ?? h * 0.25) - (leg?.shinLen ?? h * 0.25) + 0.08, -h * 0.6);
      }
      return b;
    }, H);
    at.add(body);
    solid.push({ x: cx + I.x, z: cz + I.z, r: 0.5, kind: 'wall', height: 0.5 });
    npcs.push({ kind: 'idler', name: townName(side, vendorRnd), pose: I.pose, x: cx + I.x, z: cz + I.z });
  });
  yield* mergeStillSteps(market, { cell: 120 });
  // ---------- the checkpoint: the waystone in the Dump where you rise again after a death ----------
  {
    const C = plan.checkpoint;
    const cp = new THREE.Group(); cp.position.set(C.x, 0, C.z); g.add(cp);
    const stoneM = matOf('#8a857a', 0.9), runeM = new THREE.MeshStandardMaterial({ color: '#f5c84c', emissive: '#f5a81c', emissiveIntensity: 1.6, roughness: 0.3 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.5, 0.3, 16), stoneM); base.position.y = 0.15; cp.add(base);
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.6, 0.5), stoneM); pillar.position.y = 1.6; cp.add(pillar);
    for (const sd of [1, -1]) { const r = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 1.4), runeM); r.position.set(0, 1.7, sd * 0.26); if (sd < 0) r.rotation.y = Math.PI; cp.add(r); }
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.28), runeM); gem.position.y = 3.15; cp.add(gem);
    cp.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    const board = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.45), new THREE.MeshBasicMaterial({ map: textTexture('Checkpoint', { board: true }) }));
    board.position.set(0, 0.75, 0.9); cp.rotation.y = C.rot; cp.add(board);
    const back = board.clone(); back.rotation.y = Math.PI; back.position.z = 0.88; cp.add(back);
    solid.push({ x: cx + C.x, z: cz + C.z, r: 1.4, kind: 'wall', height: 3, step: false });
  }
  const glow = decorate(g, S, cx, cz, solid);
  let detailAt = -1;
  // castleOpen: the castle lets you in today (its guards open the great doors for you)
  const update = (t, you, blocked, castleOpen, steer) => {
    centre.update?.(t);
    if (you && t - detailAt > 0.5) { detailAt = t; showDetail(fixed, you.x, you.z, detailFar(), CELL_FAR); showDetail(market, you.x, you.z, detailFar(), CELL_FAR); doors.lod(you, detailFar() + 20); for (const sg of saleSigns.values()) sg.lod(you, detailFar()); }
    doors.update(you, t);
    for (const b of guards) if (isShown(b)) animateCharacter(b, t, 0);
    walkFolk(t, you, blocked, steer);
    for (const b of bridges) b.update();
    castle?.update(t, you, castleOpen);
    colosseum?.update(t);
    glow?.(t);
  };
  // raise or lower the bridges over the moat (raised, they shut the inner gates)
  const setRaised = (up, colliders) => { for (const b of bridges) b.raise(up, colliders); };
  // walking on a lowered bridge: its deck, to stand on
  const cityY = heightAt(cx, cz);
  const deckAt = (x, z) => {
    for (const b of bridges) { const y = b.deckAt(x, z); if (y !== undefined) return y; }
    const seats = colosseum?.topAt(x, z);
    if (seats !== undefined) return seats;
    const top = castle?.topAt(x, z);
    if (top !== undefined) return top;
    const pad = padAt(pads, x, z);
    if (pad !== undefined) return cityY + pad;
    // the ramp, and the walk along the top of Castle Hill's wall (exact, not as the land is drawn)
    const dx = x - cx, dz = z - cz;
    if (Math.hypot(dx, dz) > INNER_R) return undefined;
    const on = rampAt(dx, dz);
    if (on) return cityY + on.y;
    const hd = hillDist(dx, dz);
    return hd > HILL.r - 3.5 && hd < HILL.r + TERRACE && !rampAt(dx, dz, RAMP_WALL) ? cityY + HILL.y : undefined;
  };
  // in the moat's water (and not on a bridge)
  const inMoat = (x, z) => { const d = Math.hypot(x - cx, z - cz); return d > MOAT[0] && d < MOAT[1] && deckAt(x, z) === undefined; };

  // pulled out of the moat: onto the middle of the nearest bridge, the same way along it
  const rescue = (x, z) => {
    const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz);
    const ga = GATE_ANGLES.reduce((b, a) => (Math.sin(a) * dx + Math.cos(a) * dz > Math.sin(b) * dx + Math.cos(b) * dz ? a : b));
    return { x: cx + Math.sin(ga) * d, z: cz + Math.cos(ga) * d };
  };

  // ---------- the knights who teach secret techniques (data/mentors.mjs) ----------
  // High-rank soldiers of the city in its guard's armour, the highest rank first. In the Central
  // City they stand guard in the forecourt of the city's castle (knightPosts).
  const knights = knightsOnDuty(place.id);
  const posts = knightPosts(knights.length);
  knights.forEach((m, i) => addNpc(m.race, posts[i].x, posts[i].z, posts[i].face, { kind: 'mentor', mentor: m.id, name: m.name, title: knightTitle(m), still: true, gear: guardGear }));
  // a knight steps off their post for a sparring bout (their bout self fights you instead)
  const hideNpc = (npc, on) => { const w = walkers.find((q) => q.npc === npc); if (w) w.body.visible = !on; };

  // the houses for sale: show who owns each (`owners`: house id -> owner's name)
  const setOwners = (owners) => { for (const [id, sign] of saleSigns) sign.set(owners?.[id] || null, plan.sale.find((h) => h.id === id)); };
  setOwners({});
  // the city itself never moves (what moves in it keeps working out its own place)
  g.updateMatrix(); g.matrixAutoUpdate = false;
  return { group: g, update, gather, shops, solid, gates, innerGates, npcs, hideNpc, setRaised, deckAt, inMoat, rescue, setOwners, doors, colosseum, centre: { x: cx, z: cz }, checkpoint: { x: cx + plan.checkpoint.x + plan.checkpoint.fx * 3.4, z: cz + plan.checkpoint.z + plan.checkpoint.fz * 3.4 } };
}

// The city's ground (see buildCitySteps): one floor for the whole city level, a polar grid coloured
// by quarter (lawn round the plaza and in the Noble and Common Quarters, dark trodden earth in the
// Dump, each blending into the next), and one on top of Castle Hill with the ramp cut out of it.
const DIRT = '#544a3c';
const FLOOR_LOOK = { castle: '#5f7d38', noble: '#5a7a34', common: '#667a3c', dump: '#5e5444' };
let floorTex = null;
function floorTexture() {
  if (floorTex) return floorTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(128, 128);
  let sd = 9;
  const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  for (let i = 0; i < 128 * 128; i++) { const v = 205 + rnd() * 50; img.data[i * 4] = v; img.data[i * 4 + 1] = v; img.data[i * 4 + 2] = v * 0.97; img.data[i * 4 + 3] = 255; }
  ctx.putImageData(img, 0, 0);
  floorTex = new THREE.CanvasTexture(c);
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.colorSpace = THREE.SRGBColorSpace;
  return floorTex;
}
let floorMat = null;
function* cityFloors(S, monster) {
  const group = new THREE.Group();
  floorMat ||= new THREE.MeshStandardMaterial({ vertexColors: true, map: floorTexture(), roughness: 1 });
  // a floor of rings of `n` points at the radii `rows` round (ox, oz), `y` high; `colour(r)` paints
  // it and `cut(x, z)` leaves a cell out
  const floor = (ox, oz, y, rows, n, colour, cut) => {
    const pos = [], uv = [], col = [], idx = [];
    for (const r of rows) {
      const c = colour(r);
      for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, x = ox + Math.sin(a) * r, z = oz + Math.cos(a) * r; pos.push(x, y, z); uv.push(x / 6, z / 6); col.push(c.r, c.g, c.b); }
    }
    for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) {
      const am = ((i + 0.5) / n) * Math.PI * 2, rm = (rows[j] + rows[j + 1]) / 2;
      if (cut(ox + Math.sin(am) * rm, oz + Math.cos(am) * rm, rows[j + 1] - rows[j])) continue;
      const a = j * (n + 1) + i, b2 = a + 1, c = a + n + 1, d = c + 1;
      idx.push(a, c, b2, b2, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, floorMat);
    m.receiveShadow = true;
    group.add(m);
  };
  // the city level: a row every 6 m, the colour of the quarter it lies in (blended over the 12 m
  // either side of where two quarters meet); nothing under the middle of Castle Hill
  const look = (id) => new THREE.Color(monster && id !== 'dump' ? (S.ground || FLOOR_LOOK[id]) : FLOOR_LOOK[id]);
  const edges = TIERS.slice(1).map((T) => [T.r1, look(T.id)]);
  const colour = (r) => {
    const k = edges.findIndex(([r1]) => r < r1 + 12);
    if (k < 0 || k === edges.length - 1) return edges[edges.length - 1][1];
    return edges[k][1].clone().lerp(edges[k + 1][1], Math.min(1, Math.max(0, (r - edges[k][0] + 12) / 24)));
  };
  const rows = [0.5];
  while (rows[rows.length - 1] < INNER_R + 0.6) rows.push(Math.min(INNER_R + 0.6, rows[rows.length - 1] + 6));
  floor(0, 0, 0, rows, 360, colour, (x, z, step) => hillDist(x, z) < HILL.r - step - 6);
  yield;
  // Castle Hill's top: rows every 2 m out where the ramp cuts in, wider apart in the middle
  const top = [0.5], edge = HILL.r + TERRACE - 0.6, fine = HILL.r - RAMP_IN - 1;
  while (top[top.length - 1] < edge - 0.01) { const last = top[top.length - 1]; top.push(Math.min(edge, last + (last >= fine - 0.01 ? 2 : Math.max(4, Math.min(12, fine - last))))); }
  const lawn = look('castle');
  floor(HILL.x, HILL.z, HILL.y, top, Math.ceil((2 * Math.PI * edge) / 1.5), () => lawn, (x, z) => {
    const { along, lat } = alongRoad(x - HILL.x, z - HILL.z, RAMP.a);
    return Math.abs(lat) < ROAD_HALF + RAMP_WALL / 2 && along > RAMP.lo - 0.5;
  });
  return group;
}

// The open ground of the Common Quarter: the lots kept for Businessmen's shops on the market
// street, and the children's playground by the west road (see data/citylayout.mjs). Each is laid
// out in its own space, turned to face the ring road.
function quarters(g, S, solid, cx, cz, plan) {
  const wood = matOf('#7a5a3a', 0.9), dark = matOf('#4a3424', 0.9), sand = matOf('#cdb88a', 1), rope = matOf('#c8b48a', 0.9);
  // a spot in its own space (x along the street, z out towards it), turned onto the ring
  const space = (p) => {
    const sg = new THREE.Group();
    sg.position.set(p.x, 0, p.z);
    sg.rotation.y = Math.atan2(Math.sin(p.a), Math.cos(p.a));
    g.add(sg);
    const c = Math.cos(sg.rotation.y), sn = Math.sin(sg.rotation.y);
    const world = (lx, lz) => ({ x: p.x + lx * c + lz * sn, z: p.z - lx * sn + lz * c });
    const add = (geo, m, x, y, z, ry = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = true; o.receiveShadow = true; sg.add(o); return o; };
    const put = (lx, lz, r, height) => { const w = world(lx, lz); solid.push({ x: cx + w.x, z: cz + w.z, r, kind: 'wall', height }); };
    const flat = (w, d, m, x, z, y = 0.025, layer = 7) => {
      const o = new THREE.Mesh(flatPlane(w, d), onLayer(m, layer)); o.position.set(x, y + layer * LAYER_LIFT, z); o.receiveShadow = true; sg.add(o); return o;
    };
    // a signpost: a wooden board hung beside its post, the name on both faces
    const sign = (text, x, z, ry) => {
      const sp = new THREE.Group();
      sp.position.set(x, 0, z); sp.rotation.y = ry; sg.add(sp);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.5, 6), dark);
      post.position.set(-1.38, 1.25, 0); sp.add(post);
      put(x - 1.38 * Math.cos(ry), z + 1.38 * Math.sin(ry), 0.25, 2.5);
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.72, 0.06), wood);
      back.position.set(0, 2, 0); sp.add(back);
      const tex = textTexture(text, { board: true });
      for (const side of [1, -1]) {
        const face = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.62), new THREE.MeshBasicMaterial({ map: tex }));
        face.position.set(0, 2, side * 0.035); face.rotation.y = side > 0 ? 0 : Math.PI; sp.add(face);
      }
    };
    return { sg, world, add, put, flat, sign };
  };
  // Shop lots: marked out with corner stones and a sign, waiting for a Businessman
  for (const L of plan.lots) {
    const { sg, add, sign } = space(L);
    const lot = paved(L.size, L.size, S.paving, false, 7); lot.position.set(0, 0.022, 0); sg.add(lot);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(new THREE.BoxGeometry(0.5, 0.5, 0.5), dark, sx * L.size / 2, 0.25, sz * L.size / 2);
    sign('Shop lot: for Businessmen', 0, L.size / 2 + 1, 0);
  }
  // the playground: a sandpit, swings, a see-saw and a slide
  const P = plan.playground;
  const { add, put, flat, sign, world } = space(P);
  flat(P.w, P.d, matOf('#7fa24a', 1), 0, 0, 0.02);
  flat(5, 5, sand, -4.5, -1.5, 0.03, 8);
  for (const sx of [-1.6, 1.6]) for (const sz of [-1, 1]) {
    const leg = add(new THREE.CylinderGeometry(0.07, 0.07, 3, 6), wood, 4 + sx, 1.45, -1 + sz * 0.7);
    leg.rotation.x = -sz * 0.22;
  }
  add(new THREE.BoxGeometry(4.2, 0.12, 0.12), wood, 4, 2.9, -1);
  for (const sx of [-0.8, 0.8]) {
    for (const rx of [-0.25, 0.25]) add(new THREE.CylinderGeometry(0.015, 0.015, 2.2, 4), rope, 4 + sx + rx, 1.8, -1);
    add(new THREE.BoxGeometry(0.6, 0.06, 0.3), dark, 4 + sx, 0.7, -1);
  }
  put(4, -1, 1.6, 3);
  const plank = add(new THREE.BoxGeometry(4, 0.1, 0.35), wood, -4, 0.55, 3); plank.rotation.z = 0.12;
  add(new THREE.BoxGeometry(0.4, 0.5, 0.4), dark, -4, 0.25, 3);
  const slide = add(new THREE.BoxGeometry(0.9, 0.08, 3.4), matOf('#c8503a', 0.6), 0.5, 1.1, -1.5); slide.rotation.x = 0.5;
  add(new THREE.BoxGeometry(1.2, 2.2, 1.2), wood, 0.5, 1.1, -3.6);
  put(0.5, -2.6, 1.4, 2.2); put(0.5, -3.6, 0.85, 2.2); // (the slide, and its tower behind)
  sign('Playground', 0, P.d / 2 + 1, 0);
  const kids = [[-4.5, -1.5], [-3, 0], [4, 1], [0, 2], [-2, 3], [2, 3.5]].map(([lx, lz]) => { const w = world(lx, lz); return [w.x, w.z]; });
  return { kids };
}

// A manor's garden: a low hedge round its sides and back, with trimmed trees at the front corners
function garden(fixed, h, solid, cx, cz) {
  const hedge = matOf('#3e6a32', 1), trunk = matOf('#5a4030', 0.9), leaf = matOf('#4a7a3a', 1);
  const g = new THREE.Group();
  g.position.set(h.x, 0, h.z);
  g.rotation.y = h.rot;
  fixed.add(g);
  const W = h.w + 5, D = h.d + 5, c = Math.cos(h.rot), s = Math.sin(h.rot);
  const run = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const m = new THREE.Mesh(new THREE.BoxGeometry(len, 1.1, 0.7), hedge);
    m.position.set((x0 + x1) / 2, 0.55, (z0 + z1) / 2);
    m.rotation.y = Math.atan2(-(z1 - z0), x1 - x0);
    g.add(m);
    // (posts close enough together that nobody slips between them through the hedge)
    for (let t = 0; t <= len; t += 0.6) {
      const lx = x0 + (x1 - x0) * (t / len), lz = z0 + (z1 - z0) * (t / len);
      solid.push({ x: cx + h.x + lx * c + lz * s, z: cz + h.z - lx * s + lz * c, r: 0.5, kind: 'wall', height: 1.1, step: false });
    }
  };
  run(-W / 2, -D / 2, W / 2, -D / 2);
  run(-W / 2, -D / 2, -W / 2, D / 2 - 1);
  run(W / 2, -D / 2, W / 2, D / 2 - 1);
  for (const sx of [-1, 1]) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 1.6, 6), trunk);
    t.position.set(sx * (W / 2 - 1), 0.8, D / 2 - 1.5);
    const b = new THREE.Mesh(new THREE.SphereGeometry(1.1, 10, 8), leaf);
    b.position.set(sx * (W / 2 - 1), 2.3, D / 2 - 1.5);
    g.add(t, b);
    solid.push({ x: cx + h.x + sx * (W / 2 - 1) * c + (D / 2 - 1.5) * s, z: cz + h.z - sx * (W / 2 - 1) * s + (D / 2 - 1.5) * c, r: 0.4, kind: 'wall', height: 3 });
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
}

// The board in front of a house for sale: "For sale" and its price, or, once bought, whose it is.
// Returns { set(owner, house) }.
// The posts and board go in `fixed` (merged with the houses); only the two painted faces stay
// pieces of their own, and they are drawn only near (see lod).
function houseSign(g, fixed, x, y, z, rot, solid, cx, cz) {
  const sp = new THREE.Group(), words = new THREE.Group();
  for (const o of [sp, words]) { o.position.set(x, y, z); o.rotation.y = rot; }
  fixed.add(sp); g.add(words);
  // two posts at the ends, the board hung between them, so nothing ever covers the words
  const W = 2.3, BH = 0.7, Y = 1.55;
  for (const px of [-W / 2 - 0.08, W / 2 + 0.08]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.1, 6), matOf('#4a3424', 0.9));
    post.position.set(px, 1.05, 0);
    sp.add(post);
    const at = new THREE.Vector3(px, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot);
    solid.push({ x: cx + x + at.x, z: cz + z + at.z, r: 0.22, kind: 'wall', height: 2.1 });
  }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(W + 0.4, 0.08, 0.08), matOf('#4a3424', 0.9));
  bar.position.y = 2.05;
  sp.add(bar);
  const board = new THREE.Mesh(new THREE.BoxGeometry(W, BH, 0.06), matOf('#7a5a3a', 0.9));
  board.position.y = Y;
  sp.add(board);
  const faces = [1, -1].map((side) => {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.06, BH - 0.06), new THREE.MeshBasicMaterial());
    f.position.set(0, Y, side * 0.04); f.rotation.y = side > 0 ? 0 : Math.PI;
    words.add(f);
    return f;
  });
  let shown = undefined;
  return {
    // the words can only be read close up: further than `far` they aren't drawn
    lod(you, far) { const show = Math.hypot(you.x - cx - x, you.z - cz - z) < far; if (words.visible !== show) words.visible = show; },
    set(owner, house) {
      const text = owner ? `Home of ${owner}` : `For sale · ${moneyWords(house.price)}`;
      if (text === shown) return;
      shown = text;
      const tex = textTexture(text, { board: true });
      for (const f of faces) { f.material.map?.dispose(); f.material.map = tex; f.material.needsUpdate = true; }
    },
  };
}

// A pile of junk in the Dump: broken crates, an old barrel, planks, a cart wheel
function junkPile(fixed, j, solid, cx, cz) {
  const R = seeded(`junk${j.seed}`);
  const woods = ['#6a5038', '#5a4430', '#7a5c3e'].map((c) => matOf(c, 1)), rust = matOf('#7a4a2a', 0.8);
  const g = new THREE.Group();
  g.position.set(j.x, 0, j.z);
  g.rotation.y = R() * 6;
  fixed.add(g);
  const k = j.size;
  for (let i = 0; i < 3 + Math.floor(R() * 3); i++) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.6 * k, 0.5 * k, 0.6 * k), woods[i % 3]);
    c.position.set((R() - 0.5) * 1.4 * k, 0.25 * k + (i > 2 ? 0.5 * k : 0), (R() - 0.5) * 1.4 * k);
    c.rotation.set((R() - 0.5) * 0.4, R() * 3, (R() - 0.5) * 0.4);
    g.add(c);
  }
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * k, 0.32 * k, 0.8 * k, 10), rust);
  barrel.position.set(0.9 * k, 0.32 * k, -0.4 * k); barrel.rotation.z = Math.PI / 2; barrel.rotation.y = R() * 3;
  g.add(barrel);
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(2 * k, 0.05, 0.22), woods[(i + 1) % 3]);
    p.position.set((R() - 0.5) * k, 0.1 + i * 0.06, (R() - 0.5) * k); p.rotation.set(0, R() * 3, (R() - 0.5) * 0.3);
    g.add(p);
  }
  if (R() < 0.5) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.06, 5, 12), woods[0]); w.position.set(-0.8 * k, 0.5, 0.6 * k); w.rotation.set(0.3, R() * 3, 0.2); g.add(w); }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  solid.push({ x: cx + j.x, z: cz + j.z, r: 1.1 * k, kind: 'wall', height: k });
}

// The Colosseum's notice board outside its city gate: the fights on now, challenges, the championship
function colosseumBoard(fixed, x, y, z, fx, fz, solid, cx, cz, base) {
  const b = new THREE.Group();
  b.position.set(x, y, z);
  b.rotation.y = Math.atan2(x - fx, z - fz); // its face to those coming from the city
  const wood = matOf('#6a4a2e', 0.9), dark = matOf('#3e2a1a', 0.9);
  for (const sx of [-1.3, 1.3]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.6, 0.18), dark); p.position.set(sx, 1.3, 0); b.add(p); }
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.7, 0.1), wood); back.position.set(0, 1.75, 0); b.add(back);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 0.6), dark); roof.position.set(0, 2.7, 0.1); b.add(roof);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.5), new THREE.MeshBasicMaterial({ map: textTexture('Fights · Challenges · Championship', { board: true }) }));
  face.position.set(0, 1.75, 0.06); b.add(face);
  b.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  fixed.add(b);
  solid.push({ x: cx + x, z: cz + z, r: 1.2, kind: 'wall', y: base + y, height: 2.7 });
}

// The outer fortress wall at CITY_R with two great gates, the moat inside it, and the inner wall at
// INNER_R with a gate behind each bridge. Returns the bridges, which can be raised.
function* walls(g, live, S, wallMat, cx, cz, solid, base) {
  const angleOff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const inGate = (a, R) => GATE_ANGLES.some((ga) => angleOff(a, ga) < GATE_HALF / R);
  const roofMat = matOf(S.tones[0][1], 0.8);
  // a round wall tower with a pointed roof, h high
  const tower = (a, R, r, h) => {
    const x = Math.sin(a) * R, z = Math.cos(a) * R;
    const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.12, h, 12), wallMat);
    t.position.set(x, h / 2, z);
    t.castShadow = true;
    const top = new THREE.Mesh(new THREE.ConeGeometry(r * 1.25, r * 1.4, 12), roofMat);
    top.position.set(x, h + r * 0.7, z);
    g.add(t, top);
    solid.push({ x: cx + x, z: cz + z, r: r * 1.12, kind: 'wall', height: h });
  };
  // `every`: a tower each so many metres round the wall (none: only the gate towers)
  const ring = function* (R, height, thick, every) {
    const seg = 4;
    const n = Math.round((2 * Math.PI * R) / seg);
    const wallGeo = new THREE.BoxGeometry(seg + 0.3, height, thick), topGeo = new THREE.BoxGeometry(1.4, 1.1, thick); // (one shape for every stretch)
    for (let i = 0; i < n; i++) {
      if (i % 60 === 59) yield;
      const a = (i / n) * Math.PI * 2;
      if (inGate(a, R)) continue;
      const x = Math.sin(a) * R, z = Math.cos(a) * R;
      const w = new THREE.Mesh(wallGeo, wallMat);
      w.position.set(x, height / 2, z);
      w.rotation.y = a;
      w.castShadow = true; w.receiveShadow = true;
      g.add(w);
      // battlements along the top
      if (i % 2 === 0) { const m = new THREE.Mesh(topGeo, wallMat); m.position.set(x, height + 0.55, z); m.rotation.y = a; g.add(m); }
      // solid as drawn: a close row of posts down its middle, as thick as the wall and a hair more,
      // from end to end (two fat posts a stretch stood a metre proud of its faces, and left the last
      // stretch's end by a gate open to walk half into)
      const pr = thick / 2 + 0.15;
      for (let l = -seg / 2 - 0.15; l <= seg / 2 + 0.16; l += (seg + 0.3) / 6) solid.push({ x: cx + x + Math.cos(a) * l, z: cz + z - Math.sin(a) * l, r: pr, kind: 'wall', height });
    }
    if (every) {
      const count = Math.round((2 * Math.PI * R) / every);
      for (let i = 0; i < count; i++) { const a = ((i + 0.5) / count) * Math.PI * 2; if (!GATE_ANGLES.some((ga) => angleOff(a, ga) < 14 / R)) tower(a, R + 1, 3.4, height + 7); }
    }
    // a tower either side of each gate
    for (const ga of GATE_ANGLES) {
      for (const side of [-1, 1]) tower(ga + side * ((GATE_HALF + 1.8) / R), R, 2.5, height + 5);
      // the arch over the gate
      const arch = new THREE.Mesh(new THREE.BoxGeometry(GATE_HALF * 2 + 1, 2, thick + 0.4), wallMat);
      arch.position.set(Math.sin(ga) * R, height - 1, Math.cos(ga) * R);
      arch.rotation.y = ga;
      g.add(arch);
      // (solid: high over the gate, so you walk under it but never stand or fly inside it)
      for (let s2 = -GATE_HALF; s2 <= GATE_HALF; s2 += 1) solid.push({ x: cx + Math.sin(ga) * R + Math.cos(ga) * s2, z: cz + Math.cos(ga) * R - Math.sin(ga) * s2, r: (thick + 0.4) / 2, kind: 'wall', y: base + height - 2, height: 2 });
    }
  };
  yield* ring(CITY_R, 14, 2, 55);  // the outer fortress wall, with towers all the way round
  yield* ring(INNER_R, 9, 1.6);    // the inner wall

  // the moat: water between stone banks, all the way round between the walls
  const [m0, m1] = MOAT;
  const water = new THREE.Mesh(new THREE.RingGeometry(m0, m1, 256, 3), setLayer(new THREE.MeshStandardMaterial({ color: '#2a5a7a', roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.88 }), 2));
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.05;
  live.add(water);
  const bank = matOf('#6a665e', 0.95);
  for (const R of [m0, m1]) {
    const kerb = new THREE.Mesh(new THREE.TorusGeometry(R, 0.25, 4, 160), bank);
    kerb.rotation.x = -Math.PI / 2;
    kerb.position.y = 0.12;
    g.add(kerb);
  }
  // the moat is deep: anyone who falls in is pulled out by the watch, or drowns if they don't
  // belong in the city (see inMoat and world.js)

  // the bridges: hinged at the inner gate; raised, they stand up and shut it
  const wood = new THREE.MeshStandardMaterial({ color: '#6a4a2a', roughness: 0.9 });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#3a3a40', metalness: 0.7, roughness: 0.5 });
  const len = CITY_R - INNER_R - 1;
  return GATE_ANGLES.map((ga) => {
    const hinge = new THREE.Group();
    hinge.position.set(Math.sin(ga) * (INNER_R + 0.6), 0.2, Math.cos(ga) * (INNER_R + 0.6));
    hinge.rotation.y = ga;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(GATE_HALF * 2 - 1, 0.35, len), wood);
    deck.position.z = len / 2;
    deck.castShadow = true; deck.receiveShadow = true;
    hinge.add(deck);
    for (const sx of [-1, 1]) { const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, len, 6), ironMat); ch.rotation.x = Math.PI / 2; ch.position.set(sx * (GATE_HALF - 0.8), 0.3, len / 2); hinge.add(ch); }
    live.add(hinge);
    // when raised: solid across the gap, so nobody gets in (or out)
    const block = [];
    for (let s2 = -GATE_HALF + 1; s2 <= GATE_HALF - 1; s2 += 1.6) block.push({ x: cx + Math.sin(ga) * (INNER_R + 1) + Math.cos(ga) * s2, z: cz + Math.cos(ga) * (INNER_R + 1) - Math.sin(ga) * s2, r: 1, kind: 'wall', height: 8 });
    let up = false, tilt = 0;
    const baseY = heightAt(cx + Math.sin(ga) * (INNER_R + 6), cz + Math.cos(ga) * (INNER_R + 6));
    return {
      // the top of the deck under (x, z), if it is lowered and you are on it
      deckAt(x, z) {
        if (up) return undefined;
        const dx = x - cx, dz = z - cz;
        const along = dx * Math.sin(ga) + dz * Math.cos(ga), lat = dx * Math.cos(ga) - dz * Math.sin(ga);
        return along > INNER_R - 0.5 && along < INNER_R + 0.6 + len + 0.5 && Math.abs(lat) < GATE_HALF - 0.4 ? baseY + 0.2 + 0.175 : undefined;
      },
      // `colliders` is the world's store: the gap is made solid while the bridge is up
      raise(v, colliders) {
        if (!!v === up) return;
        up = !!v;
        if (up) colliders?.add(block); else colliders?.remove(block);
      },
      update() {
        const want = up ? -Math.PI / 2 : 0;
        tilt += Math.max(-0.02, Math.min(0.02, want - tilt));
        hinge.rotation.x = tilt;
      },
    };
  });
}

// What makes each Monster City its own: lava pools in the Peaks, bone spikes in the Wastes, floating
// crystals on the Fae Isles, reeds and stilt-posts in Mirefall. Returns an animation, if any.
function decorate(g, S, cx, cz, solid) {
  const baseY = heightAt(cx, cz);
  const at = (a, r) => ({ x: Math.cos(a) * r, z: Math.sin(a) * r });
  const glowMat = (c, e, k = 2) => new THREE.MeshStandardMaterial({ color: c, emissive: e, emissiveIntensity: k, roughness: 0.4 });
  if (S.decor === 'lava') {
    const lava = glowMat('#ff7a1a', '#ff4a00', 2.4), rock = new THREE.MeshStandardMaterial({ color: '#1e1a1a', roughness: 0.9 });
    const pools = [];
    for (let i = 0; i < 6; i++) {
      const p = at((i / 6) * Math.PI * 2 + 0.5, 22);
      const pool = new THREE.Mesh(flatDisc(2.2, 20), setLayer(lava, 1)); // (its own material: it glows on and off below)
      pool.position.set(p.x, 0.06, p.z);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.35, 6, 20), rock);
      rim.rotation.x = -Math.PI / 2; rim.position.set(p.x, 0.15, p.z);
      g.add(pool, rim); pools.push(pool);
      solid.push({ x: cx + p.x, z: cz + p.z, r: 2.5, kind: 'wall', height: 1 });
    }
    for (let i = 0; i < 14; i++) {
      const p = at((i / 14) * Math.PI * 2 + 0.22, INNER_R - 3.5); // just inside the inner wall, clear of the roads
      const spike = new THREE.Mesh(new THREE.ConeGeometry(1.2, 6 + (i % 4) * 2, 5), rock);
      spike.position.set(p.x, heightAt(cx + p.x, cz + p.z) - baseY + 3, p.z);
      g.add(spike);
      solid.push({ x: cx + p.x, z: cz + p.z, r: 1.1, kind: 'wall', height: 8 });
    }
    return (t) => { lava.emissiveIntensity = 2 + Math.sin(t * 1.7) * 0.6; };
  }
  if (S.decor === 'bones') {
    const bone = new THREE.MeshStandardMaterial({ color: '#e8dcc0', roughness: 0.7 });
    const n = 48;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      if ([0, 1, 2, 3].some((k) => Math.abs(Math.atan2(Math.sin(a - (k * Math.PI) / 2), Math.cos(a - (k * Math.PI) / 2))) < 0.08)) continue;
      const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.35, 3, 6), bone);
      tusk.position.set(Math.sin(a) * (CITY_R - 1.5), 6.8 + heightAt(cx + Math.sin(a) * (CITY_R - 1.5), cz + Math.cos(a) * (CITY_R - 1.5)) - baseY, Math.cos(a) * (CITY_R - 1.5));
      tusk.rotation.x = 0.4 * Math.cos(a); tusk.rotation.z = -0.4 * Math.sin(a);
      g.add(tusk);
    }
    // great tusks arching over the plaza
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const t = new THREE.Mesh(new THREE.TorusGeometry(6, 0.6, 8, 20, Math.PI * 0.8), bone);
      const p = at(a, PLAZA_R - 6);
      t.position.set(p.x, 0, p.z); t.rotation.y = -a;
      g.add(t);
      solid.push({ x: cx + p.x + Math.cos(a) * 6, z: cz + p.z + Math.sin(a) * 6, r: 0.8, kind: 'wall', height: 4 }); // its foot
    }
    return null;
  }
  if (S.decor === 'crystals') {
    const cr = glowMat('#c8a0ff', '#8a50ff', 1.8), cr2 = glowMat('#90fff0', '#20c0b0', 1.8);
    const floats = [];
    for (let i = 0; i < 10; i++) {
      const p = at((i / 10) * Math.PI * 2 + 0.3, 20 + (i % 2) * 6);
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.8, 0), i % 2 ? cr : cr2);
      c.scale.set(1, 2, 1); c.position.set(p.x, 5, p.z);
      g.add(c); floats.push(c);
    }
    return (t) => floats.forEach((c, i) => { c.position.y = 5 + Math.sin(t * 1.2 + i) * 0.6; c.rotation.y = t * 0.5 + i; });
  }
  if (S.decor === 'reeds') {
    const reed = new THREE.MeshStandardMaterial({ color: '#7a8a4a', roughness: 1 });
    const post = new THREE.MeshStandardMaterial({ color: '#3a2e1e', roughness: 1 });
    for (let i = 0; i < 80; i++) {
      const p = at(Math.random() * Math.PI * 2, PLAZA_R + 14 + Math.random() * 50);
      if (Math.abs(Math.sin(Math.atan2(p.z, p.x) * 2)) < 0.25) continue;
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 1.6 + Math.random(), 4), reed);
      r.position.set(p.x, heightAt(cx + p.x, cz + p.z) - baseY + 0.8, p.z);
      g.add(r);
    }
    for (let i = 0; i < 24; i++) {
      const p = at((i / 24) * Math.PI * 2, PLAZA_R + 2);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 2.4, 6), post);
      m.position.set(p.x, 1.2, p.z);
      g.add(m);
    }
    return null;
  }
  return null;
}

// A village: the waystone with a few cottages round it and a tavern
export function buildVillage(place) {
  const centre = buildSpawn(place);
  const g = centre.group;
  const cx = place.x, cz = place.z, baseY = heightAt(cx, cz);
  const solid = [...centre.solid];
  const doors = doorKeeper();
  const pads = [];
  const shops = centre.market ? [{ ...centre.market, name: MARKETS[centre.market.id].name }] : [];
  if (centre.kiosk) shops.push(centre.kiosk);
  // (kept off the north-south street between the gates: each at least 10 m to the side of it)
  const spots = [[-0.6, 30, 'tavern'], [0.05, 33], [0.7, 30], [2.45, 32], [3.14, 30], [3.83, 33]];
  for (const [a, r, id] of spots) {
    const tavern = id === 'tavern';
    const w = tavern ? 11 : 7, d = tavern ? 8 : 6, h = tavern ? 6 : 4;
    const b = house(w, d, h, tavern ? '#c8b48e' : '#d0c2a2', tavern ? '#6a3a1e' : '#5a4a3a', tavern ? `${place.name} Tavern` : null, { seed: `${place.id}:${a}` });
    doors.add(b);
    const at = placeFacing(g, b, a, r, d);
    b.position.y = heightAt(cx + at.bx, cz + at.bz) - baseY;
    boxColliders(cx + at.bx, cz + at.bz, w, d, at.rot, solid, b.userData.height);
    fixtures(b, cx + at.bx, cz + at.bz, at.rot, b.position.y, solid, pads);
    if (tavern) shops.push({ id: 'tavern', name: `${place.name} Tavern`, x: cx + at.x, z: cz + at.z, building: true });
  }
  // a tall wooden wall of sharpened logs all round, with a gate north and south, a watchtower beside
  // each gate, and two guards outside it
  const fixed = new THREE.Group();
  g.add(fixed);
  const logMat = matOf('#6a4a2c', 0.95), tipMat = matOf('#8a6a44', 0.9);
  const guards = [];
  const gearOf = { weapon: ITEMS.iron_spear, head: ITEMS.knight_helm, body: ITEMS.knight_plate };
  const R = VILLAGE_WALL;
  const n = Math.round((2 * Math.PI * R) / 0.55);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    if (GATE_ANGLES.some((ga) => Math.abs(Math.atan2(Math.sin(a - ga), Math.cos(a - ga))) < 3.2 / R)) continue;
    const x = Math.sin(a) * R, z = Math.cos(a) * R, y = heightAt(cx + x, cz + z) - baseY;
    const hgt = 5.2 + ((i * 7) % 5) * 0.12;
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.29, hgt, 6), logMat);
    log.position.set(x, y + hgt / 2 - 0.3, z);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.6, 6), tipMat);
    tip.position.set(x, y + hgt - 0.3 + 0.3, z);
    fixed.add(log, tip);
    if (i % 2 === 0) solid.push({ x: cx + x, z: cz + z, r: 0.62, kind: 'wall', height: hgt, y: baseY + y });
  }
  for (const ga of GATE_ANGLES) {
    const ox = Math.sin(ga), oz = Math.cos(ga), sx = Math.cos(ga), sz = -Math.sin(ga);
    for (const side of [-1, 1]) {
      // a watchtower each side of the gate: four posts, a platform and a little roof
      const tx = ox * R + sx * side * 4.6, tz = oz * R + sz * side * 4.6, ty = heightAt(cx + tx, cz + tz) - baseY;
      for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 7.5, 6), logMat); post.position.set(tx + px, ty + 3.75 - 0.3, tz + pz); fixed.add(post); }
      const deck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.25, 2.6), logMat); deck.position.set(tx, ty + 5.4, tz); fixed.add(deck);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.1, 1.4, 4), tipMat); roof.position.set(tx, ty + 8, tz); roof.rotation.y = Math.PI / 4; fixed.add(roof);
      solid.push({ x: cx + tx, z: cz + tz, r: 1.5, kind: 'wall', height: 8, y: baseY + ty });
      // a guard outside the gate
      const gx = ox * (R + 2.2) + sx * side * 2.2, gz = oz * (R + 2.2) + sz * side * 2.2;
      const b = lazyGuard(['dwarf', 'elf', 'beastkin', 'hobbit'][(guards.length + place.id.length) % 4], gearOf);
      b.position.set(gx, heightAt(cx + gx, cz + gz) - baseY, gz);
      b.rotation.y = ga;
      g.add(b); guards.push(b);
      solid.push({ x: cx + gx, z: cz + gz, r: 0.55, kind: 'wall', height: 2 });
    }
    // a beam across the top of the gateway
    const beam = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.5, 0.5), logMat);
    beam.position.set(ox * R, heightAt(cx + ox * R, cz + oz * R) - baseY + 5.2, oz * R); beam.rotation.y = ga;
    fixed.add(beam);
  }
  mergeStill(fixed);
  const deckAt = (x, z) => { const pad = padAt(pads, x, z); return pad === undefined ? undefined : baseY + pad; };
  return { group: g, update: (t, you) => { centre.update(t); doors.update(you, t); for (const b of guards) if (isShown(b)) animateCharacter(b, t, 0); }, shops, solid, market: centre.market, deckAt, doors };
}

// A sign that always faces you and shows through walls: a heart, a line of words and a smaller
// line under it (made once for each text)
const signTexes = new Map();
function heartSign(text, sub, w, h) {
  const key = `${text}|${sub}`;
  let tex = signTexes.get(key);
  if (!tex) {
    const c = document.createElement('canvas');
    c.width = 384; c.height = sub ? 112 : 64;
    const x = c.getContext('2d');
    x.fillStyle = 'rgba(30, 20, 14, 0.72)';
    x.beginPath(); x.roundRect(4, 6, 376, c.height - 12, 24); x.fill();
    x.textAlign = 'center'; x.textBaseline = 'middle';
    const y = sub ? 40 : 33;
    x.font = 'bold 30px sans-serif'; x.fillStyle = '#ff7a8a'; x.fillText('\u2665', 44, y);
    x.fillStyle = '#ffe9c8'; x.fillText(text, 206, y, 300);
    if (sub) { x.font = '24px sans-serif'; x.fillStyle = '#ffd0d6'; x.fillText(sub, 192, 80, 340); }
    tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    signTexes.set(key, tex);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  s.scale.set(w, h, 1);
  s.renderOrder = 10;
  return s;
}
// over your parents' heads: "Your parent" and their name, so you can find them in a crowd
const parentSign = (name) => heartSign('Your parent', name || '', 2.1, 0.62);
// high over your family's house
const homeSign = () => heartSign('Your home', 'Your family lives here', 6.3, 1.84);
