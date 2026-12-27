// Wild monsters that roam the land around you. Each region has its own kinds and levels.
import * as THREE from 'three';
import { buildCharacter, animateCharacter } from '../characters/model.js';
import { joinCrowd, bakeCharacter } from '../characters/crowd.js';
import { modelBody } from '../characters/glbmodel.js';
import { featureOn } from '../features.mjs';
import { maim, startDeath as beginDeath, tickDeath, clearDeath } from './deaths.js';
import { sample, toWorld, PLACES, safeZoneAt, outsideZone, gorgeDepth, placesWithPositions, safeRadius } from '../data/world-layout.mjs';
import { EVOLUTIONS, APPEARANCE, rollKillExp, monsterHp, monsterAtk } from '../data/game-data.mjs';
import { wildLevelAt, stageForLevel, wardedAt } from '../data/wilds.mjs';
import { ANIMALS, wildAnimalsAt } from '../data/animals.mjs';
import { strengthOf } from '../data/butchery.mjs';
import { buildAnimal, animateAnimal, lieDown } from './animalbody.js';
import { CORPSE_SECS, animalWounds, tickAnimalOil } from './deaths.js';
import { TAMEABLE, TAME_FEEDS, BEAST_TAME } from '../data/mounts.mjs';
import { natureOf, rollSeed, tint, tintAll, REVIVE_SECS, REVIVE_HP, OFFER_CALM } from '../data/pets.mjs';
import { BEASTS, lairsNear, beastNumbers, beastReturns } from '../data/beasts.mjs';
import { wildBreathReach, breathFalloff, warriorFormOf, SHIFT_AFTER, SHIFT_HP } from '../data/dragons.mjs';
import { buildWarrior, makePillar, makeShockRing } from './warriorform.js';
import { SEA, seaLevel, seaLifeAt } from '../data/sealife.mjs';
import { buildSea, animateSea } from './seabody.js';
import { QUIET_NOTICE } from '../data/skills.mjs';
import { seaCityNear, SAFE_RADIUS } from '../data/seacities.mjs';
import { inPortalHall } from '../data/portals.mjs';
import { inDragonKeep } from '../data/dragonkeeps.mjs';
import { inTower } from '../data/ascent.mjs';
import { createFooting, stepOk, findFree, BAD_STEEP, STEEP } from '../data/footing.mjs';
import { mobWeapon, armedAtk, weaponDropChance } from '../data/mobweapons.mjs';
import { holdSharedWeapon } from '../characters/gear.js';
import { BLOW_TIME, BLOW_LANDS, blowStyle, blowShove, poseBlow } from './mobstrike.js';
import { FLINCH_TIME, poseFlinch, flinchCurve } from '../characters/fightmotion.js';
import { buildBeast, animateBeast, makeBreath, buildLavaLake, buildStarThrone, makeStarfall, makeNova } from './beasts.js';

// a monster struck down mid-blow is first put back at rest, so it falls from a plain stance
function startDeath(m, how, scene, o) {
  if (m.blow) { poseBlow(m, m.blow, 1); m.blow = null; }
  beginDeath(m, how, scene, o);
}

// [name, body to build, level range, aggressive?, speed m/s, drops [item, chance, min, max]]
export const KINDS = {
  slime: { name: 'Wild Slime', body: { race: 'slime', form: 'monster', look: { skin: '#6fb8e8' }, size: 0.6 }, levels: [1, 3], aggressive: false, speed: 1.2, drops: [['slime_gel', 0.8, 1, 2]] },
  // the goblin line, one kind per evolution, each stronger and found deeper in goblin land
  goblin: { name: 'Wild Goblin', body: { race: 'goblin', form: 'monster', stage: 0 }, levels: [1, 8], aggressive: true, speed: 2.4, pack: [1, 3], drops: [['goblin_ear', 0.6, 1, 1], ['bread', 0.15, 1, 1]] },
  hobgoblin: { name: 'Hobgoblin', body: { race: 'goblin', form: 'monster', stage: 1 }, levels: [8, 18], aggressive: true, speed: 2.8, pack: [2, 4], drops: [['goblin_ear', 0.8, 1, 2], ['herb', 0.2, 1, 1], ['rusty_sword', 0.05, 1, 1]] },
  chieftain: { name: 'Goblin Chieftain', body: { race: 'goblin', form: 'monster', stage: 2 }, levels: [18, 35], aggressive: true, speed: 3, pack: [1, 3], drops: [['goblin_ear', 1, 2, 3], ['potion', 0.2, 1, 1], ['hand_axe', 0.06, 1, 1], ['iron_dagger', 0.05, 1, 1]] },
  goblinlord: { name: 'Goblin Lord', body: { race: 'goblin', form: 'monster', stage: 3 }, levels: [35, 60], aggressive: true, speed: 3.2, pack: [1, 2], drops: [['goblin_ear', 1, 3, 4], ['potion', 0.35, 1, 2], ['iron_sword', 0.06, 1, 1], ['chainmail', 0.03, 1, 1]] },
  ogrelord: { name: 'Cragmaul Lord', body: { race: 'goblin', form: 'monster', stage: 4 }, levels: [60, 100], aggressive: true, speed: 3, pack: [1, 1], drops: [['goblin_ear', 1, 4, 6], ['big_potion', 0.3, 1, 1], ['war_axe', 0.06, 1, 1], ['iron_mace', 0.08, 1, 1]] },
  emperor: { name: 'Goblin Emperor', body: { race: 'goblin', form: 'monster', stage: 5 }, levels: [100, 150], aggressive: true, speed: 3.6, pack: [1, 1], drops: [['big_potion', 1, 1, 2], ['knight_blade', 0.1, 1, 1], ['steel_plate', 0.08, 1, 1]] },
  lizard: { name: 'Marsh Lizard', body: { race: 'lizardman', form: 'monster' }, levels: [6, 11], aggressive: true, speed: 2.6, drops: [['lizard_scale', 0.7, 1, 2]] },
  serpent: { name: 'Swamp Serpent', body: { race: 'naga', form: 'monster', size: 0.6 }, levels: [10, 15], aggressive: true, speed: 2.2, drops: [['serpent_fang', 0.6, 1, 1]] },
  wisp: { name: 'Glimmermote', body: { race: 'fairy', form: 'monster', size: 1.6 }, levels: [4, 8], aggressive: false, speed: 2.5, drops: [['fae_dust', 0.7, 1, 2]] },
  drake: { name: 'Young Drake', body: { race: 'dragonewt', form: 'monster', size: 0.7 }, levels: [20, 30], aggressive: true, speed: 3.2, drops: [['drake_horn', 0.4, 1, 1], ['potion', 0.2, 1, 1]] },
  frostslime: { name: 'Frost Slime', body: { race: 'slime', form: 'monster', look: { skin: '#dff3ff' }, size: 0.9 }, levels: [14, 20], aggressive: true, speed: 1.5, drops: [['frost_core', 0.5, 1, 1], ['slime_gel', 0.6, 1, 2]] },
  // the Colosseum's practice fighter (see world.js practice): no loot, it yields when beaten
  gladiator: { name: 'Gladiator', body: { race: 'beastkin', form: 'humanoid' }, levels: [1, 1], aggressive: true, speed: 3, drops: [] },
  // an Awakening Trial's Warden (see world.js awakeningTrial): a shadow of whoever takes the trial
  // (its body is theirs, given when it is made), no loot, it yields when beaten
  warden: { name: 'Trial Warden', body: { race: 'beastkin', form: 'humanoid' }, levels: [1, 1], aggressive: true, speed: 3.3, drops: [] },
  // a master's sparring partner self (see data/mentors.mjs and world.js spar): it yields when beaten
  ...Object.fromEntries(['dwarf', 'hobbit', 'beastkin', 'giant', 'elf', 'goblin', 'dragonewt', 'slime', 'fairy', 'naga', 'lizardman']
    .map((race) => [`mentor_${race}`, { name: 'Master', body: { race, form: 'humanoid' }, levels: [1, 1], aggressive: true, speed: 3.4, mentor: true, drops: [] }])),
  sandlizard: { name: 'Sand Lizard', body: { race: 'lizardman', form: 'monster', look: { skin: '#c9a060' } }, levels: [12, 18], aggressive: true, speed: 3, drops: [['lizard_scale', 0.7, 1, 2], ['cactus_flesh', 0.3, 1, 1]] },
};
// The Monster Kings' courts: the King (in humanoid form, crowned), the Overlords and the castle guards.
// They leave you alone unless you strike first, except the guards, who turn on any outsider (anyone
// who isn't a monster) who comes close.
const ROYAL_RACES = { goblin: {}, slime: { look: { skin: '#6fb8e8' } }, fairy: { size: 1.4 }, lizardman: {}, naga: {}, dragonewt: {} };
// Kings with a body made in Blender (characters/glbmodel.js): it takes over from the built-up one once loaded
const ROYAL_MODELS = { dragonewt: 'king-of-dragons' };
for (const [race, b] of Object.entries(ROYAL_RACES)) {
  const loot = [['big_potion', 1, 2, 4], ['moonstone', 0.8, 1, 3], ['dragonite', 0.5, 1, 2]];
  KINDS[`king_${race}`] = { name: 'Monster King', body: { race, form: 'humanoid', stage: 5, ...b }, model: ROYAL_MODELS[race], levels: [1000, 1000], aggressive: false, speed: 3.4, royal: true, drops: [...loot, ['knight_blade', 0.6, 1, 1], ['steel_plate', 0.5, 1, 1]] };
  KINDS[`overlord_${race}`] = { name: 'Overlord', body: { race, form: 'humanoid', stage: 4, ...b }, levels: [990, 999], aggressive: false, speed: 3.2, royal: true, drops: loot };
  // the bosses of the floors of a King's keep (see kingcastle.js): they fight whoever comes up to them
  KINDS[`floorboss_${race}`] = { name: 'Floor Boss', body: { race, form: 'monster', stage: 4, ...b }, levels: [500, 999], aggressive: true, speed: 3.4, royal: true, drops: [...loot, ['knight_blade', 0.3, 1, 1], ['steel_plate', 0.25, 1, 1]] };
  KINDS[`guard_${race}`] = { name: 'Royal Guard', body: { race, form: 'monster', stage: 3, ...b }, levels: [400, 600], aggressive: false, speed: 3, royal: true, watch: true, drops: [['big_potion', 0.6, 1, 2], ['gold_ore', 0.5, 1, 3]] };
}
// A nation's soldiers (see data/nations.mjs, the army): they stand guard round its castle, and in a
// war they turn on players of the enemy's side (world.js setGarrisons)
for (const race of ['elf', 'dwarf', 'hobbit', 'giant', 'beastkin']) KINDS[`soldier_${race}`] = { name: 'Soldier', body: { race, form: 'humanoid' }, levels: [10, 400], aggressive: false, speed: 3.2, royal: true, drops: [] };
export const BY_REGION = {
  heart: ['slime', 'slime', 'goblin'], warrens: ['goblin', 'hobgoblin', 'hobgoblin', 'slime'], peaks: ['drake'],
  fae: ['wisp', 'wisp', 'slime'], mire: ['lizard', 'lizard', 'serpent'], frost: ['frostslime'], sun: ['sandlizard'],
};
// The animals (data/animals.mjs) live among the monsters as kinds named `a_<id>`, so every blow,
// skill and spell works on them; they walk, flee, graze and fall in their own way below.
for (const [id, a] of Object.entries(ANIMALS)) {
  KINDS[`a_${id}`] = { name: a.name, animal: a, animalId: id, levels: [1, 1], aggressive: a.temper === 'fierce', speed: a.speed, drops: [] };
}
// The great beasts (data/beasts.mjs) live at their lairs as kinds named `b_<id>`
for (const [id, b] of Object.entries(BEASTS)) {
  KINDS[`b_${id}`] = { name: b.name, beast: b, beastId: id, levels: b.levels, aggressive: !b.peaceful, speed: b.fly, drops: b.drops };
}
// The life of the sea (data/sealife.mjs) swims as kinds named `s_<id>`
for (const [id, d] of Object.entries(SEA)) {
  KINDS[`s_${id}`] = { name: d.name, sea: d, seaId: id, levels: d.levels, aggressive: d.temper === 'fierce', speed: d.speed, drops: d.drops };
}
export const GOBLIN_LINE = ['goblin', 'hobgoblin', 'chieftain', 'goblinlord', 'ogrelord', 'emperor'];

// Goblin land: the closer to the Goblin Warrens, the further evolved the goblins.
// The Ogre Lords keep to the Gloomhollow cliffs in the south of the Ashen Wastes.
const WARRENS = (() => { const p = PLACES.find((q) => q.id === 'warrens'); return toWorld(p.px, p.py); })();
const GLOOM_Z = toWorld(0, 560).z;
export function kindsAt(x, z, region) {
  const d = Math.hypot(x - WARRENS.x, z - WARRENS.z);
  if (region === 'warrens') {
    if (d < 1500) return ['emperor', 'goblinlord', 'goblinlord', 'chieftain'];
    if (d < 5000) return ['goblinlord', 'chieftain', 'chieftain', 'hobgoblin'];
    if (z > GLOOM_Z) return ['ogrelord', 'chieftain', 'hobgoblin', 'slime'];
    if (d < 12000) return ['chieftain', 'hobgoblin', 'hobgoblin', 'goblin'];
    return BY_REGION.warrens;
  }
  // the west of the Heartland, towards the Wastes, has hobgoblin raiders
  if (region === 'heart' && x < toWorld(640, 0).x) return ['slime', 'goblin', 'goblin', 'hobgoblin'];
  return BY_REGION[region];
}

const MAX_NEAR = 8;           // monsters around you at once
const MAX_ANIMALS = 12;       // wild animals around you at once
const MAX_SEA = 6;            // creatures of the sea around you at once
const SHY_RANGE = 10, SHY_RUN = 20; // shy animals bolt when you come this close (further when you run)
const SPAWN_MIN = 45, SPAWN_MAX = 110, DESPAWN = 190;
// Down in the canyons: packs on the gorge floors near you (seen from the rim too), each a strong
// leader well above the land's level with weaker ones round it. `deep`: metres below the old land.
export const CANYON = { every: 5, packs: 2, deep: 15, near: [35, 120], lead: [1.4, 1.8], weak: [0.5, 0.8], size: [2, 4] };
const NOTICE = 30;            // aggressive monsters notice you this far away by day (night: further)
const STALK = 55;             // ...and creep towards you from this far
const AMBUSH_EVERY = [70, 140]; // seconds between ambush attempts while you travel through goblin land

const rand = (a, b) => a + Math.random() * (b - a);
// Every creature has a nature of its own (data/pets.mjs): its size, speed, strength, health and
// colour differ from the next of its kind. Kings, their courts and the practice fighter are as written.
const PLAIN = { seed: 0, size: 1, spd: 1, str: 1, hp: 1, shade: 0, tone: 0 };
const natureFor = (kind, kindId, extra) => (kind.royal || kind.beast?.king || kind.beast?.shape === 'spirit' || kindId === 'gladiator' || kind.mentor || kindId === 'warden' ? PLAIN : natureOf(extra.seed || rollSeed()));
const pickOne = (list) => list[Math.floor(Math.random() * list.length)];

function plate(name, level, showLevel = true) {
  const label = showLevel ? `${name}  Lv ${level}` : name;
  const c = document.createElement('canvas');
  // wide enough for the whole name (a King's long title is never cut off)
  const font = 'bold 22px Cinzel, Georgia, serif';
  const g0 = c.getContext('2d');
  g0.font = font;
  c.width = Math.max(256, Math.ceil(g0.measureText(label).width) + 24); c.height = 64;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  // (drawn at a fixed size on screen and laid out so tags never overlap or leave the screen: nametags.js)
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, transparent: true, sizeAttenuation: false }));
  sprite.scale.set(0.12 * c.width / 256, 0.03, 1);
  sprite.renderOrder = 50;
  const W = c.width, mid = W / 2;
  const draw = (hpFrac) => {
    const g = c.getContext('2d');
    g.clearRect(0, 0, W, 64);
    g.font = font;
    g.textAlign = 'center';
    g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,0.8)';
    g.strokeText(label, mid, 24);
    g.fillStyle = '#f5e6c0'; g.fillText(label, mid, 24);
    g.fillStyle = 'rgba(0,0,0,0.7)'; g.fillRect(mid - 100, 38, 200, 14);
    g.fillStyle = hpFrac > 0.5 ? '#c8382a' : '#e0662a'; g.fillRect(mid - 98, 40, 196 * Math.max(0, hpFrac), 10);
    tex.needsUpdate = true;
  };
  draw(1);
  return { sprite, draw };
}

// How much a monster's blow takes off you. Defence takes off a share of the hit (never all of it),
// measured against the monster's level, so armour stays useful at every level without making
// strong monsters harmless.
// `you`: the level of whoever it hits (you, your pet, a soldier); a foe far above them hits harder
export function monsterHit(atk, level, def, you = level) {
  const k = 50 + 5 * level;
  return Math.max(1, Math.round(atk * (0.85 + Math.random() * 0.3) * k / (k + Math.max(0, def)) * gapBoost(you, level)));
}
// The level gap: a foe far above whoever fights it barely feels their blows and hits them much
// harder, so a level 150 can't bring down a level 500 alone. How big a gap counts grows with level
// (10 levels above is a lot at level 10, little at level 300). A foe at or below you: no change.
const gapOver = (you, foe) => Math.max(0, (foe || 1) - (you || 1)) / (10 + (you || 1) * 0.15);
export const gapShrink = (you, foe) => { const g = gapOver(you, foe); return 1 / (1 + g * g); };
export const gapBoost = (you, foe) => Math.min(20, 1 + gapOver(you, foe));
// EXP for a kill: a small fraction of a level, more for higher levels and for evolved monsters
// (a Hobgoblin is worth more than a goblin of the same level)
export const monsterExp = (level, stage = 0) => rollKillExp(level, stage);

// The safe zones (towns, waystones, harbours) are for players: no monster spawns in one, walks into
// one or fights there. Only those that live there or are there on purpose may be inside: a monster
// city's royals, sparring partners, farm creatures, grazing creatures, the sea's and the sky's creatures,
// and anything under the ground or up a tower's floors.
export const keptOut = (kind, m) => !(kind.royal || kind.sea || kind.beast || (kind.animal && !kind.aggressive)
  || m.practice || m.farm || m.pen || m.depth || m.ghost || m.site === 'ascent');

// `groundAt(x, z, fromY)` is where feet rest (the drawn ground, and built floors); monsters walk on it as players do
export function createCreatures(scene, { getPlayer, onHitPlayer, isInsideCave, isNight = () => false, sight = () => 1, onAmbush, groundAt = null, blockedAt = null, pushOut = null, onCrash = null, onBeast = null, onSnare = null, getOthers = () => [], onNet = null, onReach = null, onSpill = null, onHitAlly = null, steer = null }) {

  // Is something solid (a wall, fence, tree, rock) in the way of `m` stepping to (nx, nz)? Checks
  // its body and its nose, so long animals don't push their heads into walls. Gives back what it hit.
  function wallAhead(m, nx, nz, h = m.heading) {
    if (!blockedAt) return null;
    const r = m.radius * 0.8;
    const hit = blockedAt(nx, nz, r, m.y);
    if (hit) return hit;
    const reach = m.kind.animal ? m.kind.animal.len * (m.grow || 1) * 0.45 : m.radius * 0.7;
    return blockedAt(nx + Math.sin(h) * reach, nz + Math.cos(h) * reach, Math.max(0.1, r * 0.5), m.y);
  }
  // after moving: slide out of anything it has ended up inside
  const tmpP = { x: 0, z: 0, y: 0 };
  function unstick(m) {
    if (!pushOut) return;
    tmpP.x = m.x; tmpP.z = m.z; tmpP.y = m.y;
    pushOut(tmpP, m.radius * 0.8);
    m.x = tmpP.x; m.z = tmpP.z;
  }
  // How steep the ground is under each square metre (see data/footing.mjs): nothing walks up or
  // down a cliff, where its body would sink into the rock face
  const footing = createFooting(sample);
  const tmpF = {};
  // Is `m` stuck inside the rock (a cave's wall underground, a cliff face, or deep in something
  // solid)? Looked at once a second; one found so is moved to the nearest open ground round it
  // (a monster on a castle's or tower's floor keeps to its floor, so is left alone)
  function inRock(m, x = m.x, z = m.z) {
    const s = sample(x, z, tmpF);
    if (m.depth) return s.h <= s.water + 0.2; // (underground the walls count as deep water)
    if (s.h <= s.water - 0.6 && !m.kind.sea) return false; // (in the water is not in the rock)
    return footing.steepAt(x, z) > BAD_STEEP || !!blockedAt?.(x, z, 0.05, m.y);
  }
  function free(m, dt) {
    if (m.floorY != null || m.storey || m.ghost || m.kind.sea || m.kind.beast || m.life?.asleep) return;
    if ((m.freeT = (m.freeT ?? Math.random()) - dt) > 0) return;
    m.freeT = 1;
    if (!inRock(m)) { m.rockT = 0; return; }
    if ((m.rockT = (m.rockT || 0) + 1) < 2) return; // (two looks in a row: not just brushing past)
    const cave = !!isInsideCave?.(m.x, m.z), r = m.radius * 0.8;
    const at = findFree(m.x, m.z, (x, z) => {
      const s = sample(x, z, tmpF);
      if (s.h <= s.water + 0.3 || footing.steepAt(x, z) > STEEP || !!isInsideCave?.(x, z) !== cave) return false;
      if (!m.kind.royal && keptOut(m.kind, m) && safeZoneAt(x, z)) return false;
      return !blockedAt?.(x, z, r, feet(x, z, s.h, s.h)) && (!m.depth || !inRock(m, x + r, z) && !inRock(m, x - r, z) && !inRock(m, x, z + r) && !inRock(m, x, z - r));
    });
    if (!at) return;
    const s = sample(at.x, at.z, tmpF);
    m.x = at.x; m.z = at.z; m.y = feet(at.x, at.z, s.h, s.h);
    m.rockT = 0; m.stuck = 0; m.slope = undefined;
    m.roam = null; // (it roams round its new spot from now on)
  }  const list = [];
  const tmp = {};
  const feet = (x, z, fromY, h) => (groundAt ? groundAt(x, z, fromY) : h);
  let spawnTimer = 0, animalTimer = 1, seaTimer = 2;
  const animate = (m, t, speed) => (m.kind.animal ? animateAnimal(m.body, t, speed) : animateCharacter(m.body, t, speed / 1.6));
  // A blow (moves in mobstrike.js): the monster winds up, and the hit lands with the move if its
  // target is still in reach then. `who`: you (null), a soldier on your side, or another player
  // (their own game takes that hit; here it is only seen). A villager at work swings with no target.
  // you are flying (a dragon, or an admin's Fly) above where a monster on the ground can reach:
  // it waits under you instead of swinging at the air (great beasts fly up to you; see world.js aboveReach)
  const overHead = (m, p) => p.flying && !m.kind.beast && !m.kind.ranged && (p.y ?? m.y) > m.y + m.height + 0.6;
  function startBlow(m, who = null, hurts = true) {
    const n = (m.blows = (m.blows || 0) + 1);
    m.blow = { k: 0, n, who, hurts, style: !hurts && m.body.userData.rig?.arms ? 'smash' : blowStyle(m, n) };
  }
  // moves the blow on; returns how far forward it throws the body (0..1)
  function tickBlow(m, dt, p) {
    const b = m.blow;
    if (!b) return 0;
    const was = b.k;
    b.k = Math.min(1, b.k + dt / BLOW_TIME);
    if (was < BLOW_LANDS && b.k >= BLOW_LANDS && b.hurts && !(m.stun > 0)) {
      const w = b.who, slack = m.radius + 1.5;
      if (!w) { if (!p.dead && Math.hypot(p.x - m.x, p.z - m.z) <= slack + p.radius) onHitPlayer(m); }
      else if (w.ally && !w.gone && !w.fade && Math.hypot(w.x - m.x, w.z - m.z) <= slack + (w.radius || 0.5)) onHitAlly?.(m, w);
    }
    return blowShove(b.k);
  }
  // (after the walk has posed the body this frame)
  function poseStrike(m) {
    if (m.blow) {
      poseBlow(m, m.blow, m.blow.k);
      if (m.blow.k >= 1) m.blow = null;
    }
    // struck: the body jolts back from the blow (characters/fightmotion.js)
    const f = m.flinch;
    if (f) {
      const k = (nowT - f.t) / FLINCH_TIME;
      if (k >= 1 || m.dead) m.flinch = null;
      else poseFlinch(m.body.userData.rig, k, f.s, f.side);
    }
  }
  // how far back a struck body is thrown this moment (metres)
  const shoved = (m) => (m.flinch ? flinchCurve((nowT - m.flinch.t) / FLINCH_TIME) * m.flinch.s * Math.min(0.25, 0.06 + m.height * 0.03) : 0);
  // the body jolts back; `s` 0.4 (a scratch on a giant) .. 2 (a crushing blow)
  function jolt(m, s) { m.flinch = { t: nowT, s: Math.max(0.3, Math.min(2, s)), side: Math.random() - 0.5 }; }
  // thrown off balance (a parried blow): its own blow is cut short and it reels back
  function stagger(m, s = 1.7) {
    if (!m || m.dead) return;
    if (m.blow) { poseBlow(m, m.blow, 1); m.blow = null; }
    jolt(m, s);
  }

  // A wild monster's level comes from where it is, not from you: weak near towns, villages and
  // settled land, stronger the further into the wilds (see data/wilds.mjs), give or take a tenth
  function levelFor(x, z) {
    const base = wildLevelAt(x, z);
    return Math.max(1, Math.min(499, Math.round(base * rand(0.9, 1.1))));
  }

  // The kind to spawn here: whatever lives in this part of the land
  function kindFor(s, x, z) {
    const kinds = kindsAt(x, z, s.look);
    return kinds ? { id: pickOne(kinds) } : null;
  }

  // Stronger monsters have evolved as far as a player of their level would have: a goblin becomes
  // the goblin of that stage (a Hobgoblin, a Chieftain…), and other monsters take their race's
  // evolved form and name. A few stay one stage behind.
  function evolveFor(kindId, level) {
    const want = Math.max(0, stageForLevel(level) - (Math.random() < 0.3 ? 1 : 0));
    const kind = KINDS[kindId];
    if (kind.royal || kindId.startsWith('king_') || kindId.startsWith('overlord_') || kindId.startsWith('guard_')) return { id: kindId };
    // the goblin of the monster's own stage, so a weak one near a town is a plain goblin
    if (GOBLIN_LINE.includes(kindId)) return { id: GOBLIN_LINE[Math.min(GOBLIN_LINE.length - 1, want)] };
    if (!want) return { id: kindId };
    if (want <= (kind.body.stage || 0)) return { id: kindId };
    const names = EVOLUTIONS[kind.body.race];
    return { id: kindId, stage: want, title: names?.[want] ? `Wild ${names[want]}` : kind.name };
  }

  // Who may carry a weapon: two-legged bodies with hands, but not a wisp, the practice fighters,
  // the Masters or the soldiers (they fight as they are)
  const armable = (kind, kindId, kb, body) => !kind.mentor && !kindId.startsWith('soldier_') && kindId !== 'gladiator' && kindId !== 'warden'
    && kb.race !== 'fairy' && !!body.userData.rig?.arms?.length && !!body.userData.rig.legs?.length;

  function make(kindId, level, x, y, z, extra = {}) {
    const kind = KINDS[kindId];
    if (kind.animal) return makeAnimal(kindId, level, x, y, z, extra);
    if (kind.beast) return makeBeast(kindId, level, x, y, z, extra);
    if (kind.sea) return makeSea(kindId, level, x, y, z, extra);
    const kb = extra.likeness || kind.body; // (a Trial Warden is given the body of whoever it shadows)
    const stage = extra.stage ?? kb.stage ?? 0;
    const nature = natureFor(kind, kindId, extra);
    const look = { ...(kb.look || {}), size: (kb.size || 1) * nature.size };
    if (nature.shade || nature.tone) look.skin = tint(look.skin || APPEARANCE[kb.race].skin[0], nature);
    const built = buildCharacter({ race: kb.race, form: kb.form, stage, look });
    bakeCharacter(built);
    // a monster with hands and two legs carries a weapon as good as its level allows (mobweapons.mjs)
    // (a body made in Blender holds its own: the weapon still counts in the fight)
    const weapon = armable(kind, kindId, kb, built) ? mobWeapon(kindId, level, nature.seed || extra.seed || 0, !!(extra.boss || kind.royal || stage >= 2)) : null;
    if (weapon && !(kind.model && featureOn('models'))) holdSharedWeapon(built, weapon);
    const body = joinCrowd(kind.model ? modelBody(kind.model, built) : built);
    body.position.set(x, y, z);
    const h = body.userData.height;
    const tag = plate(extra.title || kind.name, level);
    tag.sprite.position.set(x, y + h + 0.5, z);
    scene.add(body, tag.sprite);
    // a normal monster has less HP than a player of its level and hits harder as it levels, but still
    // needs 5 or more hits to beat even the frailest unarmoured player of its level (see monsterHit);
    // a boss has far more HP and hits twice as hard
    // (a Great Cavern's boss: `bossHp` times the HP and `bossHit` times the blows of other bosses)
    const maxHp = Math.round(monsterHp(level) * (extra.boss ? 6 * (extra.bossHp || 1) : 1) * nature.hp);
    const bare = Math.round(monsterAtk(level) * (extra.boss ? 2 * (extra.bossHit || 1) : 1) * nature.str);
    const atk = weapon ? armedAtk(bare, weapon) : bare;
    const m = {
      kind, kindId, level, stage, body, tag, x, z, y, heading: Math.random() * 6.28, hp: maxHp, maxHp, nature, seed: nature.seed, weapon,
      atk, def: 1 + level, speed: kind.speed * nature.spd, radius: Math.max(0.4, h * 0.3), height: h,
      state: 'wander', timer: 0, attackCd: 0, angry: kind.aggressive, hurt: 0, dead: 0, ...extra,
    };
    if (m.guard) m.post = { x, z, hostile: !!m.angry, calm: 0, reset: rand(...GUARD_RESET), back: false };
    list.push(m);
    return m;
  }

  // An animal: its own body, and health from its size. Hunters (wolves, bears) are as strong as
  // the monsters of the land they roam; the rest are just animals.
  function makeAnimal(kindId, level, x, y, z, extra = {}) {
    const kind = KINDS[kindId], a = kind.animal;
    const fierce = a.temper === 'fierce';
    const nature = natureFor(kind, kindId, extra);
    const body = buildAnimal(tintAll(a, nature, ['coat', 'belly', 'face', 'patches']));
    body.position.set(x, y, z);
    // each one is born a little bigger or smaller than the next: a bigger one is stronger and
    // carries more meat (data/butchery.mjs)
    const grow = extra.grow ?? nature.size;
    body.scale.setScalar(grow);
    const h = body.userData.height * grow;
    const tag = plate(extra.title || a.name, level, fierce);
    tag.sprite.visible = fierce;
    scene.add(body, tag.sprite);
    const maxHp = Math.max(1, Math.round((fierce ? monsterHp(level) * (a.hp / 50) : a.hp) * strengthOf(grow) * nature.hp));
    const m = {
      kind, kindId, level, stage: 0, body, tag, x, z, y, heading: Math.random() * 6.28, hp: maxHp, maxHp, nature, seed: nature.seed,
      atk: Math.round(monsterAtk(level) * (a.atk || 1) * nature.str), def: fierce ? 1 + level : 0, speed: a.speed * nature.spd,
      radius: Math.max(0.12, Math.min(a.len * grow * 0.3, 0.9)), height: h, grow, state: 'wander', timer: 0, attackCd: 0,
      angry: fierce, hurt: 0, dead: 0, fleeT: 0, ...extra,
    };
    list.push(m);
    return m;
  }
  // ---------- the great beasts: dragons, wyverns and the Spirit King (data/beasts.mjs) ----------
  const slain = new Map(); // lair id -> when a new beast comes to it
  let nowT = 0, beastTimer = 0;
  const groundH = (x, z) => { const s = sample(x, z, tmp); return Math.max(s.h, s.water); };
  const lookOf = (b) => `${Object.values(b.colors).join()}|${b.len}|${b.height}`; // (what its body is built from)
  function makeBeast(kindId, level, x, y, z, extra = {}) {
    const kind = KINDS[kindId], b = kind.beast;
    const nature = natureFor(kind, kindId, extra);
    const body = buildBeast(nature.shade || nature.tone ? { ...b, colors: tintAll(b.colors, nature, ['scales', 'belly', 'wing', 'spine']) } : b);
    body.scale.setScalar(nature.size);
    const h = body.userData.height * nature.size;
    const tag = plate(b.name, level);
    scene.add(body, tag.sprite);
    const spirit = b.shape === 'spirit';
    const { hp: maxHp, atk, def } = beastNumbers(b, level, nature); // (the King of the Wild Dragons is as strong as the Monster Kings)
    const m = {
      kind, kindId, level, stage: 5, body, tag, x, z, y, heading: Math.random() * 6.28, hp: maxHp, maxHp, nature, seed: nature.seed,
      atk, def, speed: b.fly * nature.spd,
      radius: (spirit ? b.height * 0.16 : b.len * 0.16) * nature.size, height: h, state: 'wander', timer: 0, attackCd: 0, angry: false, hurt: 0, dead: 0,
      keep: true, boss: !!b.boss, tagName: b.name, look: lookOf(b), air: spirit ? 0 : b.cruise, mode: 'circle', modeT: 0, orbit: Math.random() * 6.28, breathCd: 3, ...extra,
    };
    if (spirit) body.visible = false; // (until he rises from the lake)
    body.position.set(x, y + m.air, z);
    list.push(m);
    return m;
  }
  // the lava lakes in the volcanoes' craters (drawn while you are near)
  const lavaLakes = new Map(); // lair id -> lake
  const LAVA_R = 170;
  // (no lake where a town or city stands in the crater, as the Dragon Nests do: it would flood the
  // town's levelled floor up to the rooftops)
  const townInCrater = (x, z) => placesWithPositions().some((q) => (q.home || q.city) && Math.hypot(q.x - x, q.z - z) < LAVA_R + safeRadius(q));
  function updateLava(p) {
    for (const [id, g] of lavaLakes) if (Math.hypot(g.position.x - p.x, g.position.z - p.z) > 3000) { scene.remove(g); lavaLakes.delete(id); }
    for (const L of lairsNear(p.x, p.z, 2500)) {
      if (lavaLakes.has(L.id)) continue;
      let g;
      if (L.kind === 'fire_dragon' && !L.moved && !townInCrater(L.x, L.z)) { g = buildLavaLake(LAVA_R); g.position.set(L.x, sample(L.x + LAVA_R, L.z, tmp).h - 6, L.z); } // (in its volcano's crater only)
      else if (L.kind === 'dragon_king') { g = buildStarThrone(40); g.position.set(L.x, groundH(L.x, L.z), L.z); } // (the Star Throne)
      else continue;
      g.userData.lair = L; g.userData.lairX = L.x; g.userData.lairZ = L.z;
      scene.add(g); lavaLakes.set(L.id, g);
    }
  }
  function spawnBeasts(p) {
    updateLava(p);
    for (const L of lairsNear(p.x, p.z, 700)) {
      if ((slain.get(L.id) || 0) > nowT || list.some((m) => m.lair === L)) continue;
      const kindId = `b_${L.kind}`, b = BEASTS[L.kind];
      const level = Math.round(rand(...b.levels));
      const a = Math.random() * 6.28, r = b.shape === 'spirit' ? 0 : b.circle;
      const x = L.x + Math.cos(a) * r, z = L.z + Math.sin(a) * r;
      const m = make(kindId, level, x, b.shape === 'spirit' ? sample(x, z, tmp).water : groundH(x, z), z, { lair: L, orbit: a });
      m.home = { x: L.x, z: L.z };
    }
  }
  // a breath of fire, frost, lightning or water, from its mouth (or the Spirit King's hand)
  function breathe(m, p, secs) {
    endBreath(m);
    const b = m.kind.beast;
    const reach = wildBreathReach(b);
    m.breath = makeBreath(b.breath, reach, b.shape === 'spirit' ? 1.2 : reach * 0.16);
    m.breathT = secs; m.breathHit = 0.4; m.breathReach = 0;
    scene.add(m.breath);
  }
  function endBreath(m) {
    if (!m.breath) return;
    scene.remove(m.breath); m.breath.userData.dispose(); m.breath = null; m.breathT = 0;
  }
  const mouthAt = new THREE.Vector3();
  function stepBreath(m, dt, t, p, dist) {
    if (!m.breath) return;
    m.breathT -= dt;
    if (m.breathT <= 0 || m.dead) { endBreath(m); return; }
    if (m.war) { const W = m.war.body; W.updateMatrixWorld(true); W.userData.rig.head.getWorldPosition(mouthAt); }
    else { m.body.updateMatrixWorld(true); m.body.userData.beast.mouth.getWorldPosition(mouthAt); }
    m.breath.position.copy(mouthAt);
    m.breath.lookAt(p.x, (p.y ?? m.y) + 1, p.z);
    m.breath.userData.tick(t);
    // it scorches (or freezes) you if you are still in its path
    if (m.breathHit > 0) {
      m.breathHit -= dt;
      // (hardest up close, weaker the further it reaches: data/dragons.mjs)
      const reach = m.breathReach || wildBreathReach(m.kind.beast);
      const d = Math.hypot(p.x - mouthAt.x, (p.y ?? mouthAt.y) + 1 - mouthAt.y, p.z - mouthAt.z), f = breathFalloff(d, reach);
      if (m.breathHit <= 0 && !p.dead && f > 0) onHitPlayer(m, m.kind.beast.breath, f);
    }
  }
  const turnTo = (m, want, rate, dt) => {
    const d = Math.atan2(Math.sin(want - m.heading), Math.cos(want - m.heading));
    m.heading += Math.max(-rate * dt, Math.min(rate * dt, d));
    return d;
  };

  function stepBeast(m, dt, t, p, dx, dz, dist) {
    const b = m.kind.beast, fly = m.speed; // (its own speed: see natureFor)
    if (dist > 1200) { remove(m); return; }
    if (b.shape === 'spirit') { stepSpirit(m, dt, t, p, dx, dz, dist); return; }
    if (m.dead) {
      // it falls from the sky and lies where it lands
      m.dead += dt;
      m.air = Math.max(0, m.air - dt * (6 + m.dead * 14));
      m.y = groundH(m.x, m.z) + m.air;
      m.body.position.set(m.x, m.y, m.z);
      animateBeast(m.body, t, { dead: m.dead });
      if (m.dead > 150) remove(m);
      return;
    }
    const L = m.home;
    const fromLair = Math.hypot(p.x - L.x, p.z - L.z);
    const pAir = p.flying ? Math.max(0, (p.y ?? 0) - groundH(p.x, p.z)) : 0; // (how high you fly)
    // (one whose egg you stole hunts you down whenever it sees you, far from its lair too)
    const grudge = !!(m.lair && p.grudges?.[m.lair.id]);
    const sees = !p.dead && !p.underground && !p.zone && (fromLair < b.range || (grudge && (fromLair < b.range * 3 || dist < b.notice * 4)));
    // (the King of the Wild Dragons never strikes first: he only fights once you have struck him)
    const calmKing = b.peaceful && !m.angry; // (the owner may make any dragon or wyvern so, or the King not: Admin Board)
    // (one you set free, or brought back to life, leaves you be unless you strike it; one that has
    //  eaten your offering leaves you be for a while)
    if (m.calmT > 0) m.calmT -= dt;
    if (calmKing || (m.friend && !m.angry && m.mode !== 'downed')) m.mode = 'circle';
    else if (!sees) { if (m.mode !== 'circle') { m.mode = 'circle'; m.angry = false; m.hover = null; endNova(m); } }
    else if (m.mode === 'circle' && !(m.calmT > 0) && (m.angry || grudge || dist < b.notice || fromLair < b.circle * 0.8)) { m.mode = 'dive'; m.modeT = 0; m.angry = true; onBeast?.(m, grudge ? 'grudge' : 'notice'); } // (close to it, or into the lair it circles)
    m.modeT += dt;
    m.attackCd -= dt; m.breathCd -= dt;
    // the warrior form (data/dragons.mjs): after a while in a hard fight it comes down in a pillar of its
    // element and fights on two legs, fast and close, where swords can reach it
    if (m.angry && sees && m.mode !== 'circle') m.fightT = (m.fightT || 0) + dt;
    if (m.war || m.mode === 'shift') { if (stepWarrior(m, dt, t, p, dx, dz, dist)) return; }
    else if (m.fightT > SHIFT_AFTER && m.hp < m.maxHp * SHIFT_HP && warriorFormOf(m.kind.beastId) && !p.flying && !m.nova && !m.friend && (m.mode === 'dive' || m.mode === 'ground' || m.mode === 'land' || m.mode === 'climb')) {
      endBreath(m); m.mode = 'shift'; m.modeT = 0; onBeast?.(m, 'shifting');
      if (stepWarrior(m, dt, t, p, dx, dz, dist)) return;
    }
    let tx = p.x, tz = p.z, wantAir = b.cruise, speed = fly, rate = 1.4;
    if (calmKing && sees && fromLair < b.notice && !m.hover) {
      // he comes down from the sky to look at you, and hangs in the air a little way off
      const d = Math.max(1, dist);
      m.hover = { x: p.x - (dx / d) * 32, z: p.z - (dz / d) * 32 };
      if (!m.greeted) { m.greeted = true; onBeast?.(m, 'greet'); }
    }
    if (calmKing && (!sees || fromLair > b.notice * 1.5)) m.hover = null;
    if (m.nova) {
      // gathering the Supernova: he holds still in the air while the starlight swells round him
      tx = p.x; tz = p.z; speed = 0; wantAir = 14; rate = 2;
    } else if (calmKing && m.hover) {
      const hd = Math.hypot(m.hover.x - m.x, m.hover.z - m.z);
      if (hd > 5) { tx = m.hover.x; tz = m.hover.z; speed = Math.min(fly * 0.6, hd * 0.5 + 2); rate = 1.8; wantAir = hd > 70 ? 30 : 6; }
      else { speed = 0; rate = 1.2; wantAir = 6; } // (facing you)
    } else if (m.mode === 'circle') {
      m.orbit += (dt * fly * 0.45) / b.circle;
      tx = L.x + Math.cos(m.orbit) * b.circle; tz = L.z + Math.sin(m.orbit) * b.circle;
      speed = fly * 0.45;
    } else if (m.mode === 'dive') {
      // down at you: it breathes from a little way off, then claws and bites from just above
      const close = m.radius + p.radius + 2.5;
      wantAir = (dist > 45 ? Math.min(b.cruise, 14 + dist * 0.35) : dist > 18 ? 9 : 3.5) + pAir; // (up to you, if you are flying too)
      speed = dist > 25 ? fly : Math.max(0, Math.min(fly * 0.5, dist - close));
      rate = dist < 30 ? 3 : 1.6;
      const facing = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - m.heading), Math.cos(Math.atan2(dx, dz) - m.heading)));
      if (b.breath && dist > (b.king ? 10 : 6) && dist < wildBreathReach(b) * 0.85 && m.breathCd <= 0 && facing < 0.5) { breathe(m, p, 1.6); m.breathCd = 6 + Math.random() * 3; }
      if (dist < close + 1.5 && Math.abs(m.y - (p.y ?? m.y)) < 7 && m.attackCd <= 0 && !p.dead) { m.attackCd = 2; m.lunge = 0.3; onHitPlayer(m); }
      // after a pass or two it may come down and fight you on the ground (not the King, and not if you fly)
      if (m.modeT > 14) { m.mode = !b.king && !p.flying && Math.random() < 0.55 ? 'land' : 'climb'; m.modeT = 0; }
    } else if (m.mode === 'land') {
      // down beside you, wings wide, then onto its feet
      const close = m.radius + p.radius + 4;
      wantAir = dist < 40 ? 0 : 8;
      speed = dist > close ? Math.min(fly * 0.5, dist - close + 2) : 0;
      rate = 2.2;
      if (m.air < 0.4) { m.mode = 'ground'; m.modeT = 0; onBeast?.(m, 'land'); }
      if (m.modeT > 12 || p.flying) { m.mode = 'climb'; m.modeT = 0; }
    } else if (m.mode === 'ground') {
      // on its feet: it stalks you, bites and claws, breathes, and sweeps its tail at anyone behind it
      const close = m.radius + p.radius + 1.5;
      wantAir = 0; rate = 2;
      speed = dist > close ? Math.min(fly * 0.22, dist - close) : 0;
      const facing = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - m.heading), Math.cos(Math.atan2(dx, dz) - m.heading)));
      m.tailCd = (m.tailCd || 0) - dt;
      if (facing > 2.2 && dist < b.len * 0.65 && m.tailCd <= 0 && !p.dead) { m.tailCd = 3.5; m.swipe = 0.6; onHitPlayer(m, 'tail'); }
      else if (b.breath && dist > 5 && dist < wildBreathReach(b) * 0.6 && m.breathCd <= 0 && facing < 0.5) { breathe(m, p, 1.4); m.breathCd = 6 + Math.random() * 3; }
      else if (dist < close + 1.8 && facing < 0.8 && m.attackCd <= 0 && !p.dead) { m.attackCd = 1.7; m.lunge = 0.3; onHitPlayer(m); }
      if (m.modeT > 16 + Math.random() * 6 || p.flying || dist > 80) { m.mode = 'climb'; m.modeT = 0; } // (back into the sky)
    } else if (m.mode === 'downed') {
      // worn out: it sinks to the ground and lies there panting (now it can be tamed)
      speed = 0; wantAir = 0; rate = 0.3;
      if (m.modeT > 45) { m.mode = 'climb'; m.modeT = 0; m.hp = Math.max(m.hp, Math.round(m.maxHp * 0.3)); onBeast?.(m, 'recover'); }
    } else if (m.mode === 'feed') {
      // meat thrown down for it: it lands beside it and eats, then goes back to the sky
      const fd = Math.hypot(m.feedAt.x - m.x, m.feedAt.z - m.z);
      tx = m.feedAt.x; tz = m.feedAt.z; rate = 2.2;
      wantAir = fd < 40 ? 0 : 8;
      speed = fd > m.radius + 1 ? Math.min(fly * 0.5, fd) : 0;
      if (!speed && m.air < 0.4) m.eatT = (m.eatT || 0) + dt;
      if (m.eatT > 6 || m.modeT > 40) {
        if (m.eatT > 6) { m.trust = (m.trust || 0) + 1; m.angry = false; m.calmT = OFFER_CALM; onBeast?.(m, 'fed'); }
        m.eatT = 0; m.mode = 'circle'; m.modeT = 0;
      }
    } else {
      // up and away for a moment, then round for another pass
      tx = m.x + Math.sin(m.heading) * 50; tz = m.z + Math.cos(m.heading) * 50;
      wantAir = b.cruise * 0.7;
      if (m.modeT > 4) { m.mode = 'dive'; m.modeT = 0; }
    }
    if (b.king && m.angry && sees) kingPowers(m, dt, t, p, dist);
    const onFoot = m.mode === 'ground' || m.mode === 'downed' || ((m.mode === 'land' || m.mode === 'feed') && m.air < 3);
    const turn = turnTo(m, Math.atan2(tx - m.x, tz - m.z), rate, dt);
    m.x += Math.sin(m.heading) * speed * dt; m.z += Math.cos(m.heading) * speed * dt;
    const before = m.air;
    m.air += Math.max(-12 * dt, Math.min(9 * dt, wantAir - m.air));
    m.air = Math.max(onFoot ? 0 : 2.5, m.air);
    m.y = groundH(m.x, m.z) + m.air;
    m.hurt = Math.max(0, m.hurt - dt);
    m.lunge = Math.max(0, (m.lunge || 0) - dt);
    m.swipe = Math.max(0, (m.swipe || 0) - dt);
    const lunge = m.lunge > 0 ? Math.sin((m.lunge / 0.3) * Math.PI) * 1.2 : 0;
    m.body.position.set(m.x + Math.sin(m.heading) * lunge, m.y - lunge * 0.5, m.z + Math.cos(m.heading) * lunge);
    m.body.rotation.y = m.heading;
    animateBeast(m.body, t, { tired: m.mode === 'downed', swipe: m.swipe > 0 ? Math.sin((m.swipe / 0.6) * Math.PI) : 0, glow: m.nova ? Math.min(1, m.nova.k) : 0, air: m.air, speed, open: m.breathT > 0 || m.lunge > 0 || !!m.nova || (m.eatT > 0 && Math.sin(t * 9) > 0), pitch: Math.max(-0.4, Math.min(0.4, -(m.air - before) / dt * 0.04)), bank: Math.max(-0.5, Math.min(0.5, -turn * 0.6)) });
    stepBreath(m, dt, t, p, dist);
    m.tag.sprite.position.set(m.x, m.y + m.height + 1, m.z);
  }

  // ---------- the warrior form ----------
  // shift: down to the ground, a pillar of its element round it, and out steps the warrior. warrior: it
  // runs at you and round you, and fights with its form's moves (each has a wind-up you can see and
  // roll out of). It takes its dragon shape again if you fly off or get away, is worn out (tameable)
  // in its dragon shape, and dies in it.
  const warPos = new THREE.Vector3();
  function stepWarrior(m, dt, t, p, dx, dz, dist) {
    // (you flew off, got away or fell: it takes to the sky again, and changes again sooner if you come back down)
    if (m.mode === 'circle' || p.flying || p.dead) {
      if (m.war) endWarrior(m, 'revert');
      endPillar(m);
      m.fightT = SHIFT_AFTER * 0.5;
      if (m.mode !== 'circle') { m.mode = 'climb'; m.modeT = 0; }
      return false;
    }
    if (m.mode === 'shift') {
      const F = warriorFormOf(m.kind.beastId);
      if (!m.pillar) {
        // down out of the sky first
        m.air = Math.max(0, m.air - dt * 22);
        m.y = groundH(m.x, m.z) + m.air;
        turnTo(m, Math.atan2(dx, dz), 2, dt);
        m.body.position.set(m.x, m.y, m.z); m.body.rotation.y = m.heading;
        animateBeast(m.body, t, { air: m.air, speed: 0, open: true });
        m.tag.sprite.position.set(m.x, m.y + m.height + 1, m.z);
        if (m.air > 0.3) return true;
        m.pillar = makePillar(F.colors.glow, F.height * 3, Math.max(2.2, m.radius * 0.9));
        m.pillar.position.set(m.x, m.y, m.z); scene.add(m.pillar);
        m.modeT = 0;
      }
      const k = m.modeT / 1.6;
      m.pillar.userData.tick(Math.min(1, k), t);
      if (!m.war && k > 0.45) {
        const body = buildWarrior(F);
        scene.add(body);
        m.body.visible = false;
        m.war = { F, body, cd: {}, act: null, strafe: Math.random() < 0.5 ? 1 : -1, strafeT: 0, back: 0, beastR: m.radius, beastH: m.height };
        m.radius = 0.32 * F.height * F.bulk; m.height = F.height;
        onBeast?.(m, 'shifted', F);
      }
      if (k >= 1) { endPillar(m); m.mode = 'warrior'; m.modeT = 0; }
      if (m.war) poseWarrior(m, t, 0);
      return true;
    }
    if (!m.war) { m.mode = 'climb'; return false; }
    const W = m.war, F = W.F;
    for (const id in W.cd) W.cd[id] -= dt;
    turnTo(m, Math.atan2(dx, dz), W.act ? 3 : 7, dt);
    let vx = 0, vz = 0;
    const toX = dist > 0.01 ? dx / dist : 0, toZ = dist > 0.01 ? dz / dist : 1;
    const reachOf = (mv) => mv.range + m.radius + p.radius;
    if (W.act) {
      const A = W.act, mv = A.mv;
      const T = mv.windup / BLOW_LANDS;
      const was = A.k; A.k += dt / T;
      const lands = was < BLOW_LANDS && A.k >= BLOW_LANDS;
      if (mv.id === 'combo') {
        if (dist > reachOf(mv) * 0.6) { vx = toX * F.run * 0.3; vz = toZ * F.run * 0.3; }
        if (lands && dist <= reachOf(mv) + 0.4) onHitPlayer(m, null, mv.mult);
        if (A.k >= 0.8 && A.n < mv.hits) { A.n++; A.k = 0; A.blow = { n: A.n, style: 'claw' }; } // (the next blow follows straight on)
      } else if (mv.id === 'lunge') {
        // a crouch, then the leap: it covers the ground in an instant
        if (A.k > BLOW_LANDS - 0.2 && A.k < BLOW_LANDS) { const left = Math.max(0, dist - (m.radius + p.radius + 0.6)); const v = left / Math.max(dt, (BLOW_LANDS - A.k) * T); vx = toX * Math.min(v, 60); vz = toZ * Math.min(v, 60); }
        if (lands) { if (dist <= m.radius + p.radius + 2) onHitPlayer(m, null, mv.mult); if (mv.back) W.back = 0.35; }
      } else if (mv.id === 'ring') {
        A.ring?.position.set(m.x, groundH(m.x, m.z) + 0.15, m.z);
        A.ring?.userData.tick(Math.min(1, A.k / BLOW_LANDS), A.k > BLOW_LANDS ? (A.k - BLOW_LANDS) / 0.4 : 0);
        if (lands) { onBeast?.(m, 'quake', mv); if (dist <= mv.radius + p.radius) onHitPlayer(m, null, mv.mult, { slow: mv.slow, stun: mv.stun, kind: mv.kind }); }
      } else if (mv.id === 'breath') {
        if (lands) { breathe(m, p, 1.1); m.breathReach = mv.reach; }
      } else if (mv.id === 'blink') {
        // it flickers, then is gone and behind you, striking as it lands
        W.body.visible = A.k < BLOW_LANDS - 0.25 || Math.sin(t * 60) > 0 || A.k >= BLOW_LANDS;
        if (lands) {
          const bx = p.x + toX * (p.radius + m.radius + 0.8), bz = p.z + toZ * (p.radius + m.radius + 0.8);
          m.x = bx; m.z = bz; m.heading = Math.atan2(p.x - bx, p.z - bz);
          onBeast?.(m, 'blink', mv);
          onHitPlayer(m, null, mv.mult);
        }
      }
      if (A.k >= 1 && !(mv.id === 'combo' && A.n < mv.hits)) {
        if (A.ring) { scene.remove(A.ring); A.ring.userData.dispose(); }
        W.body.visible = true;
        W.act = null;
      }
    } else {
      // choose its next move: the first that is ready and fits how far off you are
      let pick = null;
      for (const mv of F.moves) {
        if ((W.cd[mv.id] || 0) > 0) continue;
        const ok = mv.id === 'combo' ? dist <= reachOf(mv)
          : mv.id === 'lunge' ? dist > 5 && dist <= mv.range + m.radius
            : mv.id === 'ring' ? dist <= mv.radius * 0.8
              : mv.id === 'breath' ? dist > 4 && dist <= mv.reach * 0.8
                : mv.id === 'blink' ? dist > 7 && dist <= mv.range : false;
        if (ok && (!pick || mv.id !== 'combo')) pick = mv; // (a special move before a plain combo)
      }
      if (pick && dist < 40) {
        W.cd[pick.id] = pick.cd;
        W.act = { mv: pick, k: 0, n: 1, blow: { n: 1, style: { combo: 'claw', lunge: 'claw', ring: 'smash', breath: 'bite', blink: 'claw' }[pick.id] } };
        if (pick.id === 'ring') { W.act.ring = makeShockRing(F.crack, pick.radius); scene.add(W.act.ring); }
        onBeast?.(m, 'move', pick);
      } else if (W.back > 0) {
        W.back -= dt; vx = -toX * F.run * 1.4; vz = -toZ * F.run * 1.4; // (the Rimeblade's step back out of reach)
      } else if (dist > 3.5 + m.radius) {
        vx = toX * F.run; vz = toZ * F.run;
      } else {
        // close in, waiting on its moves: it circles you, now one way, now the other
        W.strafeT -= dt;
        if (W.strafeT <= 0) { W.strafeT = 1.2 + Math.random() * 1.8; W.strafe = -W.strafe; }
        vx = toZ * W.strafe * F.run * 0.45 - toX * 0.6; vz = -toX * W.strafe * F.run * 0.45 - toZ * 0.6;
      }
    }
    if (W.back > 0 && W.act) W.back -= dt;
    m.x += vx * dt; m.z += vz * dt;
    m.air = 0; m.y = groundH(m.x, m.z);
    m.hurt = Math.max(0, m.hurt - dt);
    poseWarrior(m, t, Math.hypot(vx, vz) / (F.run * 0.5));
    stepBreath(m, dt, t, p, dist);
    return true;
  }
  function poseWarrior(m, t, speed) {
    const W = m.war, body = W.body;
    body.position.set(m.x, m.y, m.z); body.rotation.y = m.heading;
    animateCharacter(body, t, Math.min(2.2, speed));
    if (W.act) poseBlow({ kind: m.kind, body, weapon: null }, W.act.blow, Math.min(1, W.act.k));
    if (body.userData.spin) body.userData.spin.rotation.y = t * 0.7;
    m.tag.sprite.position.set(m.x, m.y + m.height + 0.6, m.z);
  }
  function endPillar(m) { if (m.pillar) { scene.remove(m.pillar); m.pillar.userData.dispose(); m.pillar = null; } }
  // back into its dragon shape (`why`: 'revert' it flies again, 'fall' worn out or dying)
  function endWarrior(m, why) {
    const W = m.war;
    if (!W) return;
    if (W.act?.ring) { scene.remove(W.act.ring); W.act.ring.userData.dispose(); }
    endBreath(m); endPillar(m);
    scene.remove(W.body);
    m.body.visible = true;
    m.radius = W.beastR; m.height = W.beastH;
    m.war = null;
    m.body.position.set(m.x, m.y, m.z);
    if (why !== 'gone') onBeast?.(m, why === 'fall' ? 'unshift' : 'revert', W.F);
  }

  // The powers of the stars (the King of the Wild Dragons, once you have struck him):
  //   - Starfall: stars fall round you; a ring of light shows where each will strike
  //   - Supernova (below a third of his health): he gathers the light of the stars, then it bursts
  const falls = [];
  function kingPowers(m, dt, t, p, dist) {
    m.starCd = (m.starCd ?? 5) - dt; m.novaCd = (m.novaCd || 0) - dt;
    if (m.starCd <= 0 && dist < 140 && !m.nova) {
      m.starCd = 9 + Math.random() * 4;
      for (let i = 0; i < 6; i++) {
        const a = Math.random() * 6.28, r = i === 0 ? 0 : 5 + Math.random() * 10;
        const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
        const g = makeStarfall(4.5); g.position.set(x, groundH(x, z), z); scene.add(g);
        falls.push({ g, x, z, m, t: -i * 0.25, T: 1.8 });
      }
      onBeast?.(m, 'starfall');
    }
    if (!m.nova && !m.war && m.novaCd <= 0 && m.hp < m.maxHp * 0.35) {
      m.nova = { k: 0, g: makeNova(45) }; scene.add(m.nova.g);
      endBreath(m);
      onBeast?.(m, 'nova');
    }
    if (m.nova) {
      const was = m.nova.k;
      m.nova.k += dt / (m.nova.k < 1 ? 3.5 : 0.8);
      m.nova.g.position.set(m.x, m.y + m.height * 0.5, m.z);
      m.nova.g.userData.tick(m.nova.k, t);
      if (was < 1 && m.nova.k >= 1 && !p.dead && Math.hypot(p.x - m.x, p.z - m.z) < 45) onHitPlayer(m, 'nova');
      if (m.nova.k >= 2) endNova(m);
    }
  }
  function endNova(m) {
    if (!m.nova) return;
    scene.remove(m.nova.g); m.nova.g.userData.dispose(); m.nova = null; m.novaCd = 35;
  }
  function stepFalls(dt, t, p) {
    for (const f of [...falls]) {
      const was = f.t / f.T;
      f.t += dt;
      const k = f.t / f.T;
      f.g.visible = k > 0;
      if (k > 0) f.g.userData.tick(k, t);
      if (was < 1 && k >= 1 && !p.dead && Math.hypot(p.x - f.x, p.z - f.z) < 4.5) onHitPlayer(f.m, 'star');
      if (k > 1.4) { scene.remove(f.g); f.g.userData.dispose(); falls.splice(falls.indexOf(f), 1); }
    }
  }

  // The Spirit King rests under the lake; he rises when you come near, and only fights you if you
  // strike him first. He never leaves the water.
  function stepSpirit(m, dt, t, p, dx, dz, dist) {
    const b = m.kind.beast;
    const surf = sample(m.x, m.z, tmp).water;
    if (m.dead) {
      m.dead += dt;
      animateBeast(m.body, t, { dead: m.dead });
      m.tag.sprite.visible = false;
      if (m.dead > 6) remove(m);
      return;
    }
    if (!m.risen) {
      m.tag.sprite.visible = false;
      if (dist > 120 || p.dead) return;
      m.risen = true; m.riseT = 0; m.body.visible = true;
      onBeast?.(m, 'rise');
    }
    m.riseT += dt;
    const up = Math.min(1, m.riseT / 4);
    if (up >= 1 && !m.greeted) { m.greeted = true; onBeast?.(m, 'greet'); }
    m.tag.sprite.visible = up >= 1;
    m.attackCd -= dt;
    let speed = 0;
    if (m.angry && !p.dead && dist < b.range) {
      m.heading = Math.atan2(dx, dz);
      // he glides across the water towards you (never onto land), and hurls the lake at you
      if (dist > 14) {
        const nx = m.x + Math.sin(m.heading) * b.fly * dt, nz = m.z + Math.cos(m.heading) * b.fly * dt;
        const s = sample(nx, nz, tmp);
        if (s.h < s.water - 0.6) { m.x = nx; m.z = nz; speed = b.fly; }
      }
      if (dist < 32 && m.attackCd <= 0) { m.attackCd = 3.2; breathe(m, p, 1.1); }
    } else {
      if (m.angry && (p.dead || dist >= b.range)) m.angry = false;
      if (dist < 80) turnTo(m, Math.atan2(dx, dz), 1, dt);
      // drifting back to his resting place
      const hx = m.home.x - m.x, hz = m.home.z - m.z, hd = Math.hypot(hx, hz);
      if (hd > 3) { m.x += (hx / hd) * Math.min(hd, 2) * dt; m.z += (hz / hd) * Math.min(hd, 2) * dt; }
    }
    m.y = surf - (1 - up) * (b.height + 1);
    m.hurt = Math.max(0, m.hurt - dt);
    m.body.position.set(m.x, m.y, m.z);
    m.body.rotation.y = m.heading;
    animateBeast(m.body, t, { open: m.breathT > 0, speed });
    stepBreath(m, dt, t, p, dist);
    m.tag.sprite.position.set(m.x, m.y + m.height + 0.8, m.z);
  }

  // a few metres of open water near (x, z)? (ducks and geese keep to the shore)
  function nearWater(x, z) {
    for (const [dx, dz] of [[25, 0], [-25, 0], [0, 25], [0, -25], [18, 18], [-18, -18]]) { const q = sample(x + dx, z + dz, tmp); if (q.h < q.water) return true; }
    return false;
  }
  // A creature of the sea: it swims with its back at the water's surface (`ride` above or below it)
  function makeSea(kindId, level, x, y, z, extra = {}) {
    const kind = KINDS[kindId], d = kind.sea;
    const body = buildSea(d);
    body.position.set(x, y, z);
    const fierce = d.temper !== 'calm' || !!d.fights;
    const tag = plate(extra.title || d.name, level, fierce && !extra.noHit);
    tag.sprite.visible = fierce;
    scene.add(body, tag.sprite);
    const maxHp = Math.max(1, Math.round(fierce ? monsterHp(level) * (d.hp / 50) * (d.boss ? 6 : 1) : d.hp));
    const m = {
      kind, kindId, level, stage: 0, body, tag, x, z, y, heading: Math.random() * 6.28, hp: maxHp, maxHp,
      atk: Math.round(monsterAtk(level) * (d.atk || 1)), def: fierce ? 1 + level : 0, speed: d.speed,
      radius: Math.min(d.len * 0.3, 3), height: body.userData.height, boss: !!d.boss, state: 'wander', timer: 0, attackCd: 0,
      angry: d.temper === 'fierce', hurt: 0, dead: 0, fleeT: 0, turn: rand(2, 6), leap: -1, base: y, dy: 0, ...extra,
    };
    list.push(m);
    return m;
  }
  // The sea around you fills with its own life: more of it, and stronger, the further from land
  function spawnSea(p) {
    for (let tries = 0; tries < 4; tries++) {
      const a = Math.random() * Math.PI * 2, d = SPAWN_MIN + Math.random() * (SPAWN_MAX - SPAWN_MIN);
      const x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
      const s = sample(x, z, tmp);
      if (!(s.coast < 0) || s.ice || seaCityNear(x, z, SAFE_RADIUS)) continue; // (salt water only: not a lake, a river or the frozen sea; and never by a city of the Merfolk)
      const open = -s.coast, deep = s.water - s.h;
      const kinds = seaLifeAt(open, deep).filter((id) => !SEA[id].one || !list.some((m) => m.kind.sea?.one && !m.dead));
      if (!kinds.length) continue;
      const id = pickOne(kinds), def = SEA[id];
      const n = Math.round(rand(...(def.pod || [1, 1])));
      for (let i = 0; i < n; i++) make(`s_${id}`, seaLevel(def, open), x + (i ? rand(-6, 6) : 0), s.water + def.ride, z + (i ? rand(-6, 6) : 0));
      return;
    }
  }
  // A creature of the sea swims about; a hunter comes for a swimmer (and the great ones for a boat),
  // a jellyfish stings whoever swims into it, a dolphin keeps a boat company. None leaves the water.
  function stepSea(m, dt, t, p, dx, dz, dist) {
    const d = m.kind.sea;
    if (m.dead) {
      // it rolls over and sinks
      m.dead += dt;
      m.body.rotation.z = Math.min(Math.PI, m.dead * 1.5);
      m.body.position.y -= dt * 0.8;
      if (m.dead > 6) remove(m);
      return;
    }
    const afloat = !p.dead && (p.swim || p.boat);
    const prey = afloat && !p.zone && (p.swim || d.boats) && (d.temper === 'fierce' || (m.angry && d.fights)); // (`fights`: gentle until it is struck)
    const reach = m.radius + (d.boats ? 5 : 1.6);
    const hunting = prey && dist < (d.notice || 30);
    // how far under the surface it swims: a hunter goes down after a diver; the folk of an
    // underwater city keep to its depth (`deepHome`)
    const wantDy = hunting && p.swim ? Math.min(0, p.y + 0.4 - m.base) : m.deepHome || 0;
    m.dy += Math.max(-2.5 * dt, Math.min(2.5 * dt, wantDy - m.dy));
    let speed = d.speed * 0.3, want = m.heading;
    m.attackCd -= dt;
    if (m.stun > 0) { m.stun -= dt; speed = 0; }
    else if (m.fleeT > 0) { m.fleeT -= dt; want = Math.atan2(-dx, -dz); speed = d.speed; }
    else if (hunting) {
      want = Math.atan2(dx, dz);
      speed = dist > reach ? d.speed : 0;
      if (dist < reach + 0.5 && (p.boat || Math.abs(p.y - m.y) < reach + 1.5) && m.attackCd <= 0) { m.attackCd = d.boss ? 2.6 : 2; m.lunge = 0.5; onHitPlayer(m); }
    } else if (d.temper === 'drift') {
      if (p.swim && dist < m.radius + 0.9 && Math.abs(p.y - m.y) < 2 && m.attackCd <= 0) { m.attackCd = 2.5; onHitPlayer(m); }
    } else if (d.leaps && p.boat && dist < 70) {
      // dolphins race a boat: up alongside her, then leaping ahead
      want = dist > 9 ? Math.atan2(dx, dz) : p.heading;
      speed = d.speed * (dist > 9 ? 1 : 0.8);
      if (m.leap < 0 && Math.random() < dt * 0.25) m.leap = 0;
    }
    if (m.slow > 0) { m.slow -= dt; speed *= m.slowBy ?? 0.5; }
    // (the folk of a city turn back when they stray from it)
    if (m.leash && !hunting && !(m.fleeT > 0) && Math.hypot(m.x - m.leash.x, m.z - m.leash.z) > m.leash.r) want = Math.atan2(m.leash.x - m.x, m.leash.z - m.z);
    // wandering: a new way to go now and then
    m.turn -= dt;
    if (m.turn <= 0) { m.turn = rand(3, 8); m.wander = m.heading + rand(-1.2, 1.2); }
    if (want === m.heading && m.wander != null) want = m.wander;
    turnTo(m, want, d.temper === 'fierce' ? 2.2 : 1.2, dt);
    if (speed > 0) {
      const nx = m.x + Math.sin(m.heading) * speed * dt, nz = m.z + Math.cos(m.heading) * speed * dt;
      const s = sample(nx, nz, tmp);
      // it keeps to water deep enough for it: at the shallows it turns back out to sea
      if (s.coast < 0 && s.water - s.h >= d.deep && !s.ice) { m.x = nx; m.z = nz; m.base = s.water + d.ride; m.dy = Math.max(m.dy, s.h + 1 - m.base); } else { m.wander = m.heading + Math.PI * 0.8; m.turn = 3; speed = 0; }
    }
    m.y = m.base + Math.min(0, m.dy);
    if (m.leap >= 0) { m.leap += dt / 1.3; if (m.leap >= 1) m.leap = -1; }
    m.hurt = Math.max(0, m.hurt - dt);
    m.lunge = Math.max(0, (m.lunge || 0) - dt);
    m.body.position.set(m.x, m.y + Math.sin(t * 1.3 + m.x) * 0.06, m.z);
    m.body.rotation.y = m.heading;
    animateSea(m.body, t, speed, m.lunge * 2, m.leap);
    m.tag.sprite.position.set(m.x, m.y + m.height + 0.6, m.z);
  }

  function spawnAnimals(p) {
    for (let tries = 0; tries < 6; tries++) {
      const at = spot(p.x, p.z, SPAWN_MIN + Math.random() * (SPAWN_MAX - SPAWN_MIN));
      if (!at) continue;
      const kinds = wildAnimalsAt(at.region, at.s.forest || 0, nearWater(at.x, at.z));
      if (!kinds.length) continue;
      const id = pickOne(kinds), a = ANIMALS[id];
      const level = a.temper === 'fierce' ? levelFor(at.x, at.z) : 1;
      const n = Math.round(rand(...(a.herd || [1, 1])));
      for (let i = 0; i < n; i++) {
        const q = i ? spot(at.x, at.z, rand(2, 6)) : at;
        if (q) make(`a_${id}`, level, q.x, q.y, q.z, a.temper === 'fierce' ? { pack: `w${++packs}` } : {});
      }
      return;
    }
  }

  // A place on dry land about `d` metres from (px, pz) in direction `a` (or a random one)
  function spot(px, pz, d, a = Math.random() * Math.PI * 2) {
    const x = px + Math.cos(a) * d, z = pz + Math.sin(a) * d;
    const s = sample(x, z, tmp);
    if (s.h < s.water + 0.4 || safeZoneAt(x, z) || wardedAt(x, z) || inPortalHall(x, z, 3) || inDragonKeep(x, z, 3)) return null; // never in the water, a safe zone (the Tower of Ascent's door is one), built land or a portal's hall
    const y = feet(x, z, s.h, s.h);
    if (footing.steepAt(x, z) > STEEP || blockedAt?.(x, z, 1, y)) return null; // (nor on a cliff face, or in a rock, tree or wall)
    return { x, z, y, region: s.look, s: { ...s } };
  }

  // A pack's monsters are made one a frame (each body takes 10-45 ms to build: five at once was a
  // stutter every time a pack turned up)
  const toMake = [];
  const later = (f) => toMake.push(f);
  function spawn(p) {
    for (let tries = 0; tries < 6; tries++) {
      const at = spot(p.x, p.z, SPAWN_MIN + Math.random() * (SPAWN_MAX - SPAWN_MIN));
      if (!at) continue;
      const found = kindFor(at.s, at.x, at.z);
      if (!found) continue;
      const level = levelFor(at.x, at.z);
      const pick = evolveFor(found.id, level);
      const kind = KINDS[pick.id];
      // goblins roam in small packs
      const n = Math.round(rand(...(kind.pack || [1, 1])));
      for (let i = 0; i < n; i++) {
        later(() => {
          const q = i ? spot(at.x, at.z, rand(2, 5)) : at;
          if (q) share(make(pick.id, i ? levelFor(q.x, q.z) : level, q.x, q.y, q.z, pick.stage ? { stage: pick.stage, title: pick.title } : {}));
        });
      }
      return;
    }
  }

  // A canyon pack on the gorge floor near you (at most CANYON.packs at once)
  let canyonTimer = 3, canyonPacks = 0;
  function spawnCanyon(p) {
    const packs = new Set(list.filter((m) => m.canyon && !m.dead).map((m) => m.canyon));
    if (packs.size >= CANYON.packs) return;
    for (let tries = 0; tries < 6; tries++) {
      const at = spot(p.x, p.z, rand(...CANYON.near));
      if (!at || gorgeDepth(at.x, at.z) < CANYON.deep) continue;
      const kinds = kindsAt(at.x, at.z, at.region);
      if (!kinds?.length) return;
      const pack = ++canyonPacks, base = levelFor(at.x, at.z);
      const n = 1 + Math.round(rand(...CANYON.size));
      for (let i = 0; i < n; i++) {
        later(() => {
          const level = Math.max(1, Math.min(499, Math.round(base * (i ? rand(...CANYON.weak) : rand(...CANYON.lead)))));
          const pick = evolveFor(pickOne(kinds), level);
          const q = i ? spot(at.x, at.z, rand(3, 9)) : at;
          if (q) share(make(pick.id, level, q.x, q.y, q.z, { canyon: pack, ...(pick.stage ? { stage: pick.stage, title: pick.title } : {}) }));
        });
      }
      return;
    }
  }

  // An ambush: a pack crouches in hiding on the way ahead of you and springs out when you come close
  let ambushTimer = rand(...AMBUSH_EVERY);
  let packs = 0;
  function ambush(p) {
    const ahead = Math.atan2(Math.cos(p.heading), Math.sin(p.heading)); // your heading as an angle on the ground
    const at = spot(p.x, p.z, rand(28, 40), ahead + rand(-0.5, 0.5));
    if (!at) return;
    const kinds = (kindsAt(at.x, at.z, at.region) || []).filter((k) => GOBLIN_LINE.includes(k));
    if (!kinds.length) return;
    // the strongest goblins near you lead, with weaker ones around them
    const lead = kinds.reduce((a, b) => (KINDS[b].levels[0] > KINDS[a].levels[0] ? b : a));
    const pack = ++packs;
    const n = Math.round(rand(3, 5));
    for (let i = 0; i < n; i++) {
      later(() => {
        const level = levelFor(at.x, at.z);
        const id = evolveFor(i === 0 ? lead : pickOne(kinds), level).id;
        const q = i ? spot(at.x, at.z, rand(3, 7), Math.random() * 6.28) : at;
        if (!q) return;
        const m = share(make(id, level, q.x, q.y, q.z, { state: 'lurk', pack }));
        m.heading = Math.atan2(p.x - q.x, p.z - q.z);
        m.tag.sprite.visible = false;
        m.body.scale.y = 0.72; // crouched low in the grass
      });
    }
  }
  // the whole pack charges at once
  function spring(pack) {
    let n = 0;
    for (const m of list) {
      if (m.pack !== pack || m.state !== 'lurk') continue;
      m.state = 'chase'; m.hunting = true; m.angry = true;
      m.tag.sprite.visible = true;
      m.body.scale.y = 1;
      n++;
    }
    if (n) onAmbush?.(n);
  }

  // ---------- monsters shared with players close by (see live.js) ----------
  // The wild monsters your game spawns are yours: your game moves them and tells players close by
  // where they are a few times a second (netState). Theirs show in your game as copies (m.ghost)
  // that walk where their game says. A copy still bites you if you stand next to it while it is
  // fighting; your blows on it are sent to its owner (onNet 'mobhit'), and the blow that kills it
  // here is yours, with its EXP and loot.
  let nextNid = 1;
  const ghosts = new Map(); // 'owner:nid' -> monster
  const fallen = new Set(); // copies that died here: not brought back by a late update
  const claimed = new Set(); // copies whose kill was rewarded here (so a late 'mobwon' can't pay twice)
  const claim = (key) => { claimed.add(key); if (claimed.size > 300) claimed.delete(claimed.values().next().value); };
  function share(m) { if (m) m.nid = nextNid++; return m; }
  function netState(me) {
    const out = [];
    for (const m of list) {
      if (!m.nid || m.ghost) continue;
      if (m.dead && m.dead > 2) continue;
      if (Math.hypot(m.x - me.x, m.z - me.z) > DESPAWN) continue;
      out.push([m.nid, m.kindId, m.level, m.stage || 0, m.title || '', Math.round(m.x * 100) / 100, Math.round(m.y * 100) / 100, Math.round(m.z * 100) / 100,
        Math.round(m.heading * 100) / 100, Math.ceil(m.hp), m.maxHp, m.state === 'chase' ? 1 : m.state === 'lurk' ? 2 : 0, m.lastSpeed ? Math.round(m.lastSpeed * 10) / 10 : 0, m.lastHow || '', m.seed]);
      if (out.length >= 30) break;
    }
    return out;
  }
  function netApply(owner, rows) {
    if (!Array.isArray(rows)) return;
    const got = new Set();
    for (const r of rows) {
      if (!Array.isArray(r) || r.length < 14) continue;
      const [nid, kindId, level, stage, title, x, y, z, heading, hp, maxHp, mode, speed, how, seed] = r;
      if (!KINDS[kindId] || KINDS[kindId].animal || KINDS[kindId].beast || KINDS[kindId].sea || ![x, y, z, heading, hp, maxHp].every(Number.isFinite)) continue;
      const key = `${owner}:${nid}`;
      got.add(key);
      let m = ghosts.get(key);
      if (!m && fallen.has(key)) continue;
      if (!m) {
        if (hp <= 0) continue; // (already dead when we first heard of it)
        try { m = make(kindId, Math.max(1, Math.min(9999, level | 0)), x, y, z, { stage: stage | 0 || undefined, title: title || undefined, seed: seed | 0 }); } catch { continue; }
        m.ghost = { owner, nid, key }; m.heading = heading; m.keep = true;
        m.maxHp = maxHp; m.hp = hp; m.tag.draw(hp / maxHp);
        ghosts.set(key, m);
      }
      const g = m.ghost;
      g.x = x; g.y = y; g.z = z; g.h = heading; g.speed = speed; g.mode = mode; g.heard = nowT;
      if (m.dead) continue;
      if (hp < m.hp) { m.hurt = 0.25; }
      m.maxHp = maxHp; m.hp = Math.min(m.hp, hp); m.tag.draw(m.hp / m.maxHp);
      if (mode === 2 && m.state !== 'lurk') { m.state = 'lurk'; m.tag.sprite.visible = false; m.body.scale.y = 0.72; }
      else if (mode !== 2 && m.state === 'lurk') { m.state = 'wander'; m.tag.sprite.visible = true; m.body.scale.y = 1; }
      if (m.hp <= 0) { m.dead = 0.001; startDeath(m, how || 'blunt', scene, {}); }
    }
    // the owner's game no longer has it (gone too far from them): it goes here too
    for (const [key, m] of ghosts) if (m.ghost.owner === owner && !got.has(key) && !m.dead) { ghosts.delete(key); remove(m); }
  }
  // a blow from another player's game on one of your monsters (they get the reward if it killed)
  function netHit(nid, dmg, how) {
    const m = list.find((q) => q.nid === nid && !q.ghost);
    if (!m || m.dead || !Number.isFinite(dmg) || dmg <= 0) return;
    m.hp = Math.max(0, m.hp - Math.min(dmg, 1e7));
    m.hurt = 0.25; m.angry = true; m.hurtBy = true;
    if (m.state === 'lurk') spring(m.pack);
    m.tag.draw(m.hp / m.maxHp);
    if (m.hp <= 0) { m.dead = 0.001; m.lastHow = String(how || 'blunt').slice(0, 12); startDeath(m, m.lastHow, scene, {}); return true; }
    return false;
  }
  // The owner's game says your blow killed its monster. Your copy may not have died yet (its health
  // here had not caught up with the owner's), or died here from the owner's update with nothing for
  // you: either way the kill is yours. Returns the copy and its reward, once.
  function netWon(owner, nid) {
    const key = `${owner}:${nid}`;
    if (claimed.has(key)) return null;
    const m = list.find((q) => q.ghost?.key === key);
    if (!m) return null;
    claim(key);
    if (!m.dead) { m.hp = 0; m.tag.draw(0); m.dead = 0.001; startDeath(m, m.lastHow || 'blunt', scene, {}); }
    return { m, reward: rewardFor(m) };
  }
  // a copy, every frame: walks to where its owner's game says it is, and bites you if you are in reach
  function stepGhost(m, dt, t, p, dist) {
    const g = m.ghost;
    if (nowT - g.heard > 4) { ghosts.delete(g.key); remove(m); return; }
    const k = Math.min(1, dt * 8);
    const was = { x: m.x, z: m.z };
    m.x += (g.x - m.x) * k; m.z += (g.z - m.z) * k; m.y += (g.y - m.y) * k;
    if (Math.hypot(g.x - m.x, g.z - m.z) > 20) { m.x = g.x; m.z = g.z; m.y = g.y; }
    let d = g.h - m.heading; d = Math.atan2(Math.sin(d), Math.cos(d)); m.heading += d * k;
    const speed = Math.hypot(m.x - was.x, m.z - was.z) / Math.max(dt, 1e-3);
    if (m.state !== 'lurk' && g.mode === 1 && !p.dead && !p.zone) {
      const reach = m.radius + p.radius + 0.6;
      m.attackCd -= dt;
      if (dist <= reach + 0.3 && m.attackCd <= 0 && !(m.stun > 0) && !overHead(m, p)) { m.attackCd = 1.6; startBlow(m); }
    }
    if (m.stun > 0) m.stun -= dt;
    m.hurt = Math.max(0, m.hurt - dt);
    const lunge = tickBlow(m, dt, p) * 0.4;
    const fw = lunge - shoved(m); // (thrown forward by its own blow, back by yours)
    m.body.position.set(m.x + Math.sin(m.heading) * fw, m.y + (m.hurt > 0 && !m.flinch ? Math.sin(m.hurt * 30) * 0.05 : 0), m.z + Math.cos(m.heading) * fw);
    m.body.rotation.y = m.heading;
    animate(m, t, m.state === 'lurk' ? 0 : Math.max(speed, g.speed * 0.3));
    poseStrike(m);
    m.tag.sprite.position.set(m.x, m.y + m.height + 0.45, m.z);
  }

  // new numbers for one that is about (the owner changed it): its health keeps its share, and its
  // tag is drawn again when its name or level changed
  function retune(m, { level = m.level, maxHp = m.maxHp, atk = m.atk, def = m.def, title = null }) {
    const frac = m.maxHp ? m.hp / m.maxHp : 1;
    m.maxHp = Math.max(1, Math.round(maxHp)); m.hp = Math.max(1, Math.round(m.maxHp * frac)); m.atk = Math.round(atk); m.def = def;
    const was = m.tagName ?? m.title ?? m.kind.name, name = title || was;
    if (level !== m.level || name !== was) {
      m.level = level; m.tagName = name;
      const old = m.tag, tag = plate(name, level);
      tag.sprite.position.copy(old.sprite.position); tag.sprite.visible = old.sprite.visible;
      scene.remove(old.sprite); old.sprite.material.map.dispose(); old.sprite.material.dispose();
      scene.add(tag.sprite); m.tag = tag;
    }
    m.tag.draw(m.hp / m.maxHp);
  }
  function remove(m) {
    if (m.ghost) {
      ghosts.delete(m.ghost.key);
      if (m.dead) { fallen.add(m.ghost.key); if (fallen.size > 300) fallen.delete(fallen.values().next().value); }
    }
    if (m.breath) endBreath(m);
    if (m.nova) endNova(m);
    if (m.war) endWarrior(m, 'gone');
    endPillar(m);
    if (m.carry) { onSpill?.(m, m.carry); m.carry = null; } // (one that wanders off leaves what it took behind)
    clearDeath(m);
    m.body.userData.gone = true; // (a model still loading for it isn't put on)
    scene.remove(m.body, m.tag.sprite);
    m.tag.sprite.material.map.dispose();
    m.tag.sprite.material.dispose();
    list.splice(list.indexOf(m), 1);
  }

  // ---------- finding the way ----------
  // Is the step from `m` along heading `h` blocked? Monsters stay out of the water, caves they
  // weren't in, the safe zones round the waystones, land with buildings on it or that belongs to a
  // nation, walls, fences, trees and rocks, and cliffs (ground steeper than 45°: only players climb).
  // Underground its whole body keeps out of the rock, not only its middle. Gives back what is in
  // the way (true: the land itself), or null with the spot it would step to in `to`.
  const to = { x: 0, z: 0, y: 0, slope: 0 };
  const tmpN = {};
  function blockedTo(m, h, step) {
    const nx = m.x + Math.sin(h) * step, nz = m.z + Math.cos(h) * step;
    const s = sample(nx, nz, tmp);
    if (s.h <= s.water + 0.2 || (isInsideCave?.(nx, nz) && !isInsideCave?.(m.x, m.z))
      || (!m.kind.royal && ((safeZoneAt(nx, nz) && !safeZoneAt(m.x, m.z)) || (wardedAt(nx, nz) && !wardedAt(m.x, m.z))))
      || (inPortalHall(nx, nz) && !inPortalHall(m.x, m.z)) || (inDragonKeep(nx, nz) && !inDragonKeep(m.x, m.z) && !m.kind.beast) || (inTower(nx, nz) && !inTower(m.x, m.z))) return true; // (no animal or monster wanders into a portal's hall, or the Tower of Ascent)
    if (m.depth) {
      const r = m.radius * 0.8, q = sample(nx + Math.sin(h) * r, nz + Math.cos(h) * r, tmpN);
      if (q.h <= q.water + 0.2) return true;
    }
    const slope = m.floorY != null || m.storey ? 0 : footing.steepAt(nx, nz);
    if (!stepOk(m.slope ??= footing.steepAt(m.x, m.z), slope)) return true;
    const wall = wallAhead(m, nx, nz, h);
    if (wall) return wall;
    const ny = feet(nx, nz, m.y, s.h);
    if (m.floorY != null && Math.abs(ny - m.floorY) > 1.2) return true; // (it keeps to its own floor)
    to.x = nx; to.z = nz; to.y = ny; to.slope = slope;
    return null;
  }
  // Walk `m` towards heading `want`. When something is in the way (a tree, a wall, water) it tries a
  // little to one side, then the other, then further, keeping to the side it went round last time,
  // so it walks round the thing instead of into it. Gives back how fast it really went (0: stuck).
  const SIDESTEP = [0, 0.45, 0.9, 1.35, 1.8, 2.3];
  function walk(m, want, speed, dt) {
    if (m.blockT > 0) { m.blockT -= dt; return 0; }
    const side = m.side || 1;
    for (let i = 0; i < SIDESTEP.length * 2 - 1; i++) {
      const k = SIDESTEP[(i + 1) >> 1] * (i % 2 ? side : -side);
      const hit = blockedTo(m, want + k, speed * dt);
      if (!hit) {
        if (k) m.side = Math.sign(k);
        m.x = to.x; m.z = to.z; m.y = to.y; m.slope = to.slope;
        turnTo(m, want + k, 9, dt);
        m.stuck = 0;
        return speed;
      }
      // a charging wolf or bear crashes into what's in its way (and may break a fence)
      if (!i && hit !== true && m.kind.animal && speed >= 5 && !(m.crashT > 0)) { m.crashT = 0.8; onCrash?.(m, hit, speed); }
    }
    // boxed in: it waits a moment and tries round the other side
    m.side = -side; m.blockT = 0.4; m.stuck = (m.stuck || 0) + 0.4;
    return 0;
  }
  // Out in the wild a monster walks from spot to spot round the place it first stood, stopping at
  // each to look about for a while
  const ROAM = 18;
  function roam(m, dt) {
    const r = (m.roam ||= { x: m.x, z: m.z, tx: m.x, tz: m.z, wait: rand(0.5, 3), left: 0, want: m.heading });
    if (r.wait > 0) {
      r.wait -= dt;
      if (r.wait > 0) return 0;
      pickRoam(m, r);
    }
    r.left -= dt;
    const dx = r.tx - m.x, dz = r.tz - m.z;
    if (Math.hypot(dx, dz) < 1 || r.left <= 0 || m.stuck > 1.5) { r.wait = rand(2, 6); m.stuck = 0; return 0; }
    r.want = Math.atan2(dx, dz);
    return m.speed * 0.45;
  }
  function pickRoam(m, r) {
    const inCave = !!isInsideCave?.(m.x, m.z);
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI * 2, d = m.storey || m.floorY != null ? rand(2, 5) : rand(5, ROAM);
      const x = r.x + Math.cos(a) * d, z = r.z + Math.sin(a) * d;
      const s = sample(x, z, tmp);
      if (s.h <= s.water + 0.3 || !!isInsideCave?.(x, z) !== inCave || (!m.kind.royal && safeZoneAt(x, z)) || inPortalHall(x, z, 2) || inDragonKeep(x, z, 2)) continue;
      r.tx = x; r.tz = z; r.left = (d / (m.speed * 0.45)) * 2 + 3;
      return;
    }
    r.tx = r.x; r.tz = r.z; r.left = 20; // (nowhere better: back to where it started)
  }
  // ---------- village folk (see mobvillage.js) ----------
  // `m.life`: { spots: where it works or sits ({ x, z, face, work }), bed: the door of its hut (none
  // for those that keep watch at night) }. By day it walks from spot to spot, working at each a while
  // (a swing of the axe or the ladle); at night it goes to its hut and is out of sight and reach until
  // morning, or until the village is roused (world.js wakes it).
  function folkLife(m, dt, night) {
    const L = m.life;
    if (L.asleep) { if (!night) wakeFolk(m); return 0; }
    const goal = night && L.bed && !m.angry ? L.bed : L.spots[L.i ??= Math.floor(Math.random() * L.spots.length)]; // (once roused, nobody goes to bed)
    const dx = goal.x - m.x, dz = goal.z - m.z;
    if (Math.hypot(dx, dz) > 0.9 && !(m.stuck > 3)) { L.want = Math.atan2(dx, dz); L.goal = goal; return m.speed * 0.4; }
    m.stuck = 0;
    if (goal === L.bed) {
      L.asleep = true; m.noHit = true; m.body.visible = false; m.tag.sprite.visible = false;
      return 0;
    }
    if (goal.face != null) turnTo(m, goal.face, 3, dt);
    if (goal.work && (L.swing = (L.swing ?? 1) - dt) <= 0) { L.swing = rand(1.1, 1.8); startBlow(m, null, false); }
    if ((L.wait = (L.wait ?? rand(8, 20)) - dt) <= 0) { L.wait = rand(8, 20); L.i = Math.floor(Math.random() * L.spots.length); }
    return 0;
  }
  function wakeFolk(m) {
    if (!m.life?.asleep) return;
    m.life.asleep = false; m.noHit = false; m.body.visible = true;
    m.tag.sprite.visible = m.hp < m.maxHp;
  }

  // ---------- guards ----------
  // A guard goes no further than GUARD_REACH from its post after anyone. A Royal Guard turns on an
  // outsider (anyone who isn't a monster) who comes within GUARD_WARN of it. Left in peace for 5 to
  // 10 minutes after a fight, a guard is fresh again: its wounds healed and its temper back to what
  // it was (world.js brings back the guards that fell, after the same wait).
  const GUARD_REACH = 30, GUARD_WARN = 14;
  const GUARD_RESET = [300, 600];
  function guardWatch(m, dt, p, dist, other) {
    const P = m.post;
    const away = Math.hypot(m.x - P.x, m.z - P.z);
    if (P.back && away < 1.5) P.back = false;
    if (!P.back && away > GUARD_REACH) { P.back = true; m.hurtBy = false; }
    if (P.back) { m.angry = false; return; }
    if (m.state !== 'chase' && !(m.hurt > 0)) P.calm += dt;
    else if (P.calm) { P.calm = 0; P.reset = rand(...GUARD_RESET); }
    if (P.calm > P.reset && (m.hp < m.maxHp || m.hurtBy || m.angry !== P.hostile)) { m.hp = m.maxHp; m.tag.draw(1); m.hurtBy = false; m.angry = P.hostile; }
    if (!m.angry) m.angry = P.hostile || (!!m.kind.watch && !p.dead && !p.monster && !other && dist < GUARD_WARN);
  }

  function update(dt, t) {
    const p = getPlayer();
    p.zone = !p.underground && !p.dead && !!safeZoneAt(p.x, p.z); // (in a town or by a waystone: no monster comes for you there)
    if (toMake.length) toMake.shift()();
    spawnTimer -= dt;
    nowT = t;
    const alive = list.filter((m) => !m.dead && !m.kind.animal && !m.kind.beast && !m.kind.sea);
    // night brings more monsters, and every one of them hunts
    const night = isNight();
    // (never underground or indoors: a cave or a Gate brings its own monsters, and the wilds' level
    // there, far past the map's edge, is the top one, 499)
    if (spawnTimer <= 0 && alive.length < (night ? MAX_NEAR + 4 : MAX_NEAR) && !p.dead && !p.underground) {
      spawnTimer = night ? 1 : 1.5;
      spawn(p);
    }
    canyonTimer -= dt;
    if (canyonTimer <= 0 && !p.dead && !p.underground) { canyonTimer = CANYON.every; spawnCanyon(p); }
    // the wild animals of the land: herds of deer, rabbits in the grass, wolves in the woods
    animalTimer -= dt;
    if (animalTimer <= 0 && !p.dead && !p.underground) {
      animalTimer = 2;
      if (list.filter((m) => m.kind.animal && !m.dead && !m.farm).length < MAX_ANIMALS) spawnAnimals(p);
    }
    // the life of the sea, while you are on or by the water
    seaTimer -= dt;
    if (seaTimer <= 0 && !p.dead && !p.underground) {
      seaTimer = 2.5;
      if (list.filter((m) => m.kind.sea && !m.dead).length < MAX_SEA) spawnSea(p);
    }
    // the dragons, wyverns and the Spirit King at their lairs near you
    beastTimer -= dt;
    if (beastTimer <= 0 && !p.underground) { beastTimer = 3; spawnBeasts(p); }
    for (const g of lavaLakes.values()) g.userData.tick(t);
    if (falls.length) stepFalls(dt, t, p);
    // ambushes only catch you while you're on the move and away from shelter
    if (p.moving && !p.safe && !p.dead && !p.underground) {
      ambushTimer -= dt;
      if (ambushTimer <= 0) { ambushTimer = rand(...AMBUSH_EVERY); ambush(p); }
    }
    // no more than 20 bodies lying about: the oldest rots away first
    const bodies = list.filter((m) => m.death && m.death.left > 0 && !m.death.harvested);
    if (bodies.length > 20) bodies.sort((a, b) => a.death.left - b.death.left)[0].death.left = 0;
    const folk = getOthers() || [];
    const folkOut = folk.filter((o) => !o.dead && !safeZoneAt(o.x, o.z)); // (the players a monster may go for)
    for (const m of [...list]) {
      if (m.locked > t && !m.dead) continue; // (locked by a Core Override: held still, as it was)
      let dx = p.x - m.x, dz = p.z - m.z;
      let dist = Math.hypot(dx, dz);
      if (m.floorY != null && Math.abs(p.y - m.y) > 6) dist = 1e4; // (you are on another floor)
      if (m.kind.beast) { stepBeast(m, dt, t, p, dx, dz, dist); continue; }
      if (m.ghost && !m.dead) { stepGhost(m, dt, t, p, dist); continue; }
      // (one of yours that another player is near stays for them)
      if (dist > DESPAWN && !m.keep && !(m.nid && folk.some((o) => Math.hypot(o.x - m.x, o.z - m.z) < DESPAWN))) { remove(m); continue; }
      if (m.kind.sea) { stepSea(m, dt, t, p, dx, dz, dist); continue; }
      if (m.dead && m.kind.animal) {
        // a fallen animal rolls onto its side and lies there until it is cut up, taken to the
        // Butcher, or left to rot (a body being dragged doesn't rot)
        m.dead += dt;
        lieDown(m.body, m.dead / 0.7);
        if (!m.dragged) m.death.left -= dt;
        m.death.t += dt;
        tickAnimalOil(m);
        if (m.death.left <= 0 || m.death.harvested) remove(m);
        continue;
      }
      if (m.dead) {
        // it dies the way the blow says (deaths.js): a body left lying, ash, a crack in the ground…
        m.dead += dt;
        if (!m.death) startDeath(m, 'blunt', scene);
        if (tickDeath(m, dt)) remove(m);
        continue;
      }
      // a cut-off hand falling to the ground
      if (m.bits) for (const p of m.bits) { if (p.done) continue; p.vy -= 9.8 * dt; p.obj.position.y += p.vy * dt; p.obj.rotation.x += dt * 4; if (p.obj.position.y < m.y + 0.08) { p.obj.position.y = m.y + 0.08; p.done = true; } }
      if (m.kind.animal && !m.kind.aggressive) { stepAnimal(m, dt, t, p, dx, dz, dist); continue; }
      let speed = 0;
      // one of yours goes for whichever player is nearest (their own game takes the bites: see stepGhost)
      let other = null;
      if (m.nid && folkOut.length && !m.kind.animal) {
        for (const o of folkOut) { const d = Math.hypot(o.x - m.x, o.z - m.z); if (d < dist - 1) { dist = d; dx = o.x - m.x; dz = o.z - m.z; other = o; } }
      }
      // a foe that a Soulbinder's soldier struck turns on that soldier while it stands near (host.js)
      if (m.vs) {
        const s = m.vs, d = s.gone || s.fade ? 1e9 : Math.hypot(s.x - m.x, s.z - m.z);
        if (d > 30) m.vs = null;
        else if (d < dist + 2 || p.dead) { dist = d; dx = s.x - m.x; dz = s.z - m.z; other = s; }
      }
      // (a monster on a tower's floor only comes for you when you're on the same floor)
      const otherFloor = m.storey && !other && Math.abs((p.y ?? m.y) - m.y) > 3.5;
      // a monster that finds itself in a safe zone (pushed in by a blow, or sent there) heads straight
      // back out and fights nobody on the way (looked at twice a second)
      if ((m.zoneT = (m.zoneT ?? Math.random() * 0.5) - dt) <= 0) {
        m.zoneT = 0.5;
        m.inZone = m.floorY == null && keptOut(m.kind, m) ? safeZoneAt(m.x, m.z) : null;
      }
      // a torch or a campfire keeps you hidden (but not from monsters attacking a town); a safe zone
      // keeps you from all of them (but a monster city's royals, in their own city)
      const hidden = (p.praying && !other) || (p.cloak && !other && !m.raid) || (p.safe && !m.hurtBy && !m.raid && !other) || otherFloor || (p.zone && !other && !m.kind.royal && !m.practice); // (a practice or bout fighter fights you anyway)
      // lurkers wait without moving until you walk into them (or hit one)
      if (m.state === 'lurk') {
        if (!p.dead && (dist < (p.quiet && !other ? QUIET_NOTICE : 13) || m.hurtBy)) spring(m.pack);
        else { animate(m, t, 0); continue; }
      }
      // a guard fights whoever strikes it (a Royal Guard also anyone who isn't a monster coming close
      // to its post), never strays far from its post, and walks back to it once the fight is over
      if (m.post) guardWatch(m, dt, p, dist, other);
      // by day only angry monsters come for you; at night they all do (but not guards, which keep
      // to their orders). They notice you from afar and creep closer before they charge; an ambusher
      // that has sprung tracks you down.
      const sense = m.hunting ? 140 : m.raid ? 45 : m.state === 'chase' ? 40 : (night ? NOTICE + 10 : NOTICE) * sight(); // (the weather can hide you)
      // (Silent Step: they only notice you close by, and lose you once you slip further off, unless you hurt them)
      const senseNow = p.quiet && !other && !m.hurtBy && !m.raid ? Math.min(sense, QUIET_NOTICE) : sense;
      const seen = !hidden || (m.post && m.kind.royal && !otherFloor); // (a Royal Guard sees you inside its own city too)
      const chase = (m.angry || (night && !m.post && !m.spared)) && !p.dead && seen && dist < (m.post ? GUARD_REACH + 10 : senseNow);
      const stalk = !chase && !m.post && m.angry && !p.dead && !hidden && dist < STALK;
      const baited = m.kind.animal || m.lure ? lureMove(m, dt, p, dist, dx, dz) : -1;
      let want = m.heading;
      let gx = null, gz = 0; // (where it is making for, when it is: the walk map finds the way there)
      if (m.inZone) {
        m.state = 'wander';
        const out = outsideZone(m.inZone, m.x, m.z);
        want = Math.atan2(out.x - m.x, out.z - m.z);
        speed = m.speed;
      } else if (baited >= 0) {
        m.state = 'wander';
        speed = baited;
      } else if (stalk) {
        m.state = 'stalk';
        want = Math.atan2(dx, dz);
        speed = m.speed * 0.5;
        gx = m.x + dx; gz = m.z + dz;
      } else if (chase) {
        m.state = 'chase';
        want = Math.atan2(dx, dz);
        const reach = m.radius + p.radius + 0.6;
        if (dist > reach) { speed = m.speed * 1.25; gx = m.x + dx; gz = m.z + dz; } else m.heading = want; // (face who it strikes)
        m.attackCd -= dt;
        if (dist <= reach + 0.3 && m.attackCd <= 0 && !(m.stun > 0) && (other || !overHead(m, p))) {
          m.attackCd = 1.6;
          startBlow(m, other);
        }
      } else if (m.post) {
        // back to its post, then it stands facing the way in
        m.state = 'wander';
        const hx = m.post.x - m.x, hz = m.post.z - m.z, hd = Math.hypot(hx, hz);
        if (hd > 0.8) { want = Math.atan2(hx, hz); speed = Math.min(m.speed * 0.8, hd * 2); gx = m.post.x; gz = m.post.z; } else turnTo(m, m.guard.heading, 3, dt);
      } else if (m.life) {
        // one of a village's folk going about its day (see folkLife)
        m.state = 'wander';
        speed = folkLife(m, dt, night);
        want = m.life.want ?? m.heading;
        if (speed > 0) { gx = m.life.goal.x; gz = m.life.goal.z; }
      } else if (m.leash && Math.hypot(m.leash.x - m.x, m.leash.z - m.z) > m.leash.r) {
        // (monsters attacking a town keep close to it: back they go)
        m.state = 'wander';
        want = Math.atan2(m.leash.x - m.x, m.leash.z - m.z);
        speed = m.speed * 0.6;
        gx = m.leash.x; gz = m.leash.z;
      } else {
        m.state = 'wander';
        speed = roam(m, dt);
        want = m.roam.want;
        if (speed > 0) { gx = m.roam.tx; gz = m.roam.tz; }
      }
      // round walls and buildings by the walk map (pathing.js) where there is one, rather than
      // straight at the goal; on a tower's or a castle's floors, underground, in the sea and in
      // the air it walks as before
      if (speed > 0 && gx !== null && steer && m.floorY == null && !m.storey && !m.depth && !m.kind.sea && !m.kind.beast && !m.ghost) {
        const h = steer(m, gx, gz, t);
        if (h !== null) want = h;
      }
      // frost slows a monster to half speed for a while (soaked: three quarters; data/ailments.mjs)
      if (m.slow > 0) { m.slow -= dt; speed *= m.slowBy ?? 0.5; }
      // a pinned monster (a skill or spell that holds it) can't move or strike until it breaks free
      if (m.stun > 0) { m.stun -= dt; speed = 0; }
      if (speed > 0) speed = walk(m, want, speed, dt);
      unstick(m);
      free(m, dt);
      if (m.crashT > 0) m.crashT -= dt;
      m.hurt = Math.max(0, m.hurt - dt);
      const lunge = tickBlow(m, dt, p) * (m.kind.animal ? Math.min(0.6, m.kind.animal.len * 0.25) : 0.4);
      const fw = lunge - shoved(m);
      m.body.position.set(m.x + Math.sin(m.heading) * fw, m.y + (m.hurt > 0 && !m.flinch ? Math.sin(m.hurt * 30) * 0.05 : 0), m.z + Math.cos(m.heading) * fw);
      m.body.rotation.y = m.heading;
      m.lastSpeed = speed;
      animate(m, t, speed);
      poseStrike(m);
      m.tag.sprite.position.set(m.x, m.y + m.height + 0.45, m.z);
    }
  }

  // ---------- bait and snares (see husbandry.js) ----------
  // An animal drawn to a hunter's bait walks to it, unless it is hurt or you come too close (a
  // hunter waits back out of sight). At the bait the snare catches it: it can't get away for a
  // while (a wolf or bear still bites if you come within reach), then it tears free.
  const SNARE_HOLD = 30;
  function lureMove(m, dt, p, dist, dx, dz) {
    if (m.snared > 0) {
      m.snared -= dt;
      m.heading = Math.atan2(dx, dz) + Math.sin(nowT * 6 + m.x) * 0.5; // tugging at the snare
      if (Math.sin(nowT * 2.3 + m.z) > 0.7) m.hurt = Math.max(m.hurt, 0.12); // ...and jerking against it
      if (m.kind.aggressive && !p.dead) {
        const reach = m.radius + p.radius + 0.6;
        m.attackCd -= dt;
        if (dist <= reach + 0.3 && m.attackCd <= 0 && !overHead(m, p)) { m.attackCd = 1.6; startBlow(m); }
      }
      if (m.snared <= 0) {
        m.snared = 0; m.lure = null;
        if (m.kind.aggressive) { m.angry = true; m.hunting = true; } else m.fleeT = 8;
        onSnare?.(m, 'free');
      }
      return 0;
    }
    if (!m.lure) return -1;
    if (m.hurtBy || (!p.dead && dist < (m.kind.aggressive ? 9 : SHY_RANGE))) { m.lure = null; return -1; }
    const lx = m.lure.x - m.x, lz = m.lure.z - m.z, ld = Math.hypot(lx, lz);
    if (ld < 1.2) {
      if (m.lure.snare) { m.snared = SNARE_HOLD; onSnare?.(m, 'caught'); return 0; }
      // something lying on the ground it came for (see world/drops.js): it eats it or takes it
      const drop = m.lure.drop;
      m.lure = null;
      if (drop != null) { m.timer = 2.5; m.walking = false; onReach?.(m, drop); }
      return 0;
    }
    m.heading = Math.atan2(lx, lz);
    return Math.min(m.speed * 0.55, ld);
  }

  // A grazing animal: wanders and grazes; a shy one bolts when you come close (or run at it),
  // any of them runs when hurt; one you have fed trots after you for a while; farm animals stay
  // in their pens.
  function stepAnimal(m, dt, t, p, dx, dz, dist) {
    const a = m.kind.animal;
    let speed = 0;
    if (m.fedT > 0) m.fedT -= dt;
    const friendly = m.fedT > 0 || m.farm;
    // a wild horse or camel is curious: stand still with food in your bag and it comes to you
    const lured = !friendly && p.lure && TAMEABLE[m.kind.animalId] && !p.dead && m.fleeT <= 0 && dist < 28;
    const baited = lureMove(m, dt, p, dist, dx, dz);
    if (baited < 0 && !friendly && !lured && !p.dead && a.temper === 'shy' && dist < (p.moving && p.running ? SHY_RUN : SHY_RANGE)) m.fleeT = Math.max(m.fleeT, 2.5);
    if (baited >= 0) {
      speed = baited;
    } else if (m.fleeT > 0) {
      m.fleeT -= dt;
      m.heading = Math.atan2(-dx, -dz) + Math.sin(t * 1.7 + m.x) * 0.3;
      speed = m.speed * (m.farm ? 0.5 : 1);
    } else if (lured && dist > 2.2) {
      m.heading = Math.atan2(dx, dz);
      speed = Math.min(1.1, dist - 2);
    } else if (m.fedT > 0 && !m.farm && dist > 3 && dist < 30) {
      // following the one who fed it
      m.heading = Math.atan2(dx, dz);
      speed = Math.min(m.speed * 0.5, dist - 2.5);
    } else {
      m.timer -= dt;
      if (m.timer <= 0) { m.timer = 3 + Math.random() * 6; m.walking = Math.random() < 0.4; m.heading += (Math.random() - 0.5) * 2.5; }
      if (m.walking) speed = Math.min(1.2, m.speed * 0.18);
      if (m.petT > 0) { m.petT -= dt; speed = 0; m.heading = Math.atan2(dx, dz); }
    }
    if (speed > 0) {
      const nx = m.x + Math.sin(m.heading) * speed * dt, nz = m.z + Math.cos(m.heading) * speed * dt;
      const s = sample(nx, nz, tmp);
      const out = m.pen && (Math.abs(nx - m.pen.x) > m.pen.hw || Math.abs(nz - m.pen.z) > m.pen.hd);
      const wall = !(s.h <= s.water + 0.1 || out) && wallAhead(m, nx, nz);
      const slope = footing.steepAt(nx, nz), cliff = !stepOk(m.slope ??= footing.steepAt(m.x, m.z), slope); // (no deer up a cliff face)
      const blocked = s.h <= s.water + 0.1 || out || (isInsideCave?.(nx, nz) && !isInsideCave?.(m.x, m.z)) || !!wall || cliff;
      if (!blocked) { m.x = nx; m.z = nz; m.y = feet(nx, nz, m.y, s.h); m.slope = slope; }
      else if (m.pen && out) { m.heading = Math.atan2(m.pen.x - m.x, m.pen.z - m.z) + (Math.random() - 0.5); m.walking = true; m.timer = 2; }
      else {
        // running flat out into it: a crash (it may break a fence), then it reels back and turns
        if (wall && speed >= 5 && !(m.crashT > 0)) { m.crashT = 0.8; onCrash?.(m, wall, speed); m.hurt = 0.3; }
        m.heading += Math.PI * (0.5 + Math.random() * 0.3);
      }
    }
    if (m.crashT > 0) m.crashT -= dt;
    unstick(m);
    free(m, dt);
    m.hurt = Math.max(0, m.hurt - dt);
    m.body.position.set(m.x, m.y + (m.hurt > 0 ? Math.sin(m.hurt * 30) * 0.03 : 0), m.z);
    m.body.rotation.y = m.heading;
    animateAnimal(m.body, t, speed);
    m.tag.sprite.visible = m.hp < m.maxHp;
    m.tag.sprite.position.set(m.x, m.y + m.height + 0.35, m.z);
  }

  // The living monsters in front of (x, z) facing `heading`, within `reach` metres and `arc` radians
  // either side, nearest first
  function targets(x, z, heading, reach, arc = 1.0) {
    const out = [];
    let py; // (your height, looked up only if a monster keeps to a floor)
    for (const m of list) {
      if (m.dead || m.farm) continue; // (the farmer's animals are not for hunting)
      if (m.kind.beast && (m.air > 7 && reach < 12 || (m.kind.beast.shape === 'spirit' && !m.risen))) continue; // (out of reach up in the sky, or still under the lake)
      if (m.floorY != null && Math.abs(m.y - (py ??= getPlayer()?.y ?? m.y)) > 6) continue; // (on another floor)
      const dx = m.x - x, dz = m.z - z;
      const d = Math.hypot(dx, dz) - m.radius;
      if (d > reach) continue;
      let ang = Math.atan2(dx, dz) - heading;
      ang = Math.atan2(Math.sin(ang), Math.cos(ang));
      if (Math.abs(ang) > arc && d > 0.6) continue;
      out.push([d, m]);
    }
    return out.sort((a, b) => a[0] - b[0]).map(([, m]) => m);
  }
  const target = (x, z, heading, reach, arc) => targets(x, z, heading, reach, arc)[0] || null;

  // Hit a monster. Returns its drops and rewards if it was defeated.
  // `how`: the kind of blow (deaths.js howOf), and whether it was a hard one (a crit, or a big share
  // of its health), for what it does to the body
  function hit(m, dmg, how, strong) {
    const r = strike(m, dmg, how, strong);
    // (one brought back with a Phoenix Feather gives nothing a second time)
    if (r && m.revived && !r.maimed) { r.exp = 0; r.coins = 0; r.drops = []; }
    return r;
  }
  function strike(m, dmg, how = 'blunt', strong = false) {
    if (m.dead || m.noHit || m.shielded?.()) return null;
    // locked by a Core Override (data/override.mjs): the blow is held back and lands, with every
    // other one, when the lock lets go (world.js overrideTick)
    if (m.locked > nowT) { m.held = (m.held || 0) + dmg; m.heldN = (m.heldN || 0) + 1; m.heldHow = how; m.heldStrong ||= strong; return null; }
    // a world boss (see worldbosses.js): the blow is sent to the server, which holds its health and
    // says when it falls; here it never drops below 1
    if (m.wb) {
      m.hp = Math.max(1, m.hp - dmg); m.hurt = 0.25; m.tag.draw(m.hp / m.maxHp);
      jolt(m, 0.4);
      m.wb.blow(dmg);
      return null;
    }
    if (m.ghost) { onNet?.('mobhit', { o: m.ghost.owner, n: m.ghost.nid, d: Math.round(dmg), how: String(how || 'blunt') }); m.lastHow = String(how || 'blunt').slice(0, 12); }
    if (m.nid && !m.ghost) m.lastHow = String(how || 'blunt').slice(0, 12);
    const before = m.hp;
    m.hp = Math.max(0, m.hp - dmg);
    m.hurt = 0.25;
    // a blow that takes a big share of its health (or a hard one) throws it further
    if (m.hp > 0) jolt(m, (strong ? 1.5 : 0.8) + Math.min(0.6, (dmg / Math.max(1, m.maxHp)) * 3));
    m.angry = true;
    m.hurtBy = true; // it fights back even near a fire
    m.spared = false;
    if (m.state === 'lurk') spring(m.pack);
    m.tag.draw(m.hp / m.maxHp);
    if (m.kind.animal) {
      // a grazing animal runs from the hunter; a wolf or bear turns on them
      if (!m.kind.aggressive) { m.fleeT = 5; m.fedT = 0; }
      m.hitCount = (m.hitCount || 0) + 1;
      if (m.hp > 0) return null;
      m.dead = 0.001; m.dragged = false;
      m.tag.sprite.visible = false;
      m.death = { corpse: true, animal: true, t: 0, left: CORPSE_SECS, harvested: false };
      try { animalWounds(m, how, scene); } catch { /* the wounds are only for show */ }
      const a = m.kind.animal;
      return { exp: Math.max(1, Math.round(a.temper === 'fierce' ? monsterExp(m.level, 0) : a.hp / 12)), coins: 0, drops: [], name: a.name, kind: m.kindId, level: m.level, animal: m.kind.animalId };
    }
    if (m.kind.sea) {
      // strike one of the Merfolk and their whole city turns on you; a turtle or a dolphin makes off
      if (m.kind.sea.fights) { for (const q of list) if (q.kind === m.kind && q.site === m.site && !q.noHit) q.angry = true; }
      else if (m.kind.sea.temper !== 'fierce') m.fleeT = 6;
      if (m.hp > 0) return null;
      m.dead = 0.001;
      m.tag.sprite.visible = false;
      const r = rewardFor(m);
      return m.boss ? { ...r, exp: r.exp * 5, coins: r.coins * 10 } : m.kind.sea.temper === 'calm' ? { ...r, exp: Math.max(1, Math.round(m.maxHp / 12)), coins: 0 } : r;
    }
    if (m.kind.beast) {
      if (m.kind.beast.peaceful && !m.angry) { m.angry = true; m.hover = null; onBeast?.(m, 'wrath'); }
      if (m.mode === 'circle' || m.mode === 'feed') { m.mode = 'dive'; m.modeT = 0; m.calmT = 0; m.trust = 0; m.eatT = 0; }
      // a dragon or wyvern beaten below 15% of its health lands, worn out, and can be tamed
      if (m.war && (m.hp <= 0 || (BEAST_TAME[m.kind.beastId] && !m.downedOnce && m.hp < m.maxHp * 0.15))) endWarrior(m, 'fall'); // (it falls back into its dragon shape)
      if (m.hp > 0 && BEAST_TAME[m.kind.beastId] && !m.downedOnce && m.hp < m.maxHp * 0.15) { m.downedOnce = true; m.mode = 'downed'; m.modeT = 0; endBreath(m); onBeast?.(m, 'downed'); }
      if (m.hp > 0) return null;
      m.dead = 0.001;
      endBreath(m); endNova(m);
      if (m.lair) slain.set(m.lair.id, nowT + beastReturns(m.kind.beast));
      const drops = [];
      for (const [id, chance, min, max] of m.kind.drops) if (Math.random() < chance) drops.push([id, min + Math.floor(Math.random() * (max - min + 1))]);
      onBeast?.(m, 'slain');
      const king = m.kind.beast.king;
      return { exp: monsterExp(m.level, 5) * (king ? 15 : m.boss ? 5 : 2), coins: (1 + m.level + Math.floor(Math.random() * (m.level / 2 + 2))) * (king ? 40 : m.boss ? 10 : 3), drops, name: m.kind.name, kind: m.kindId, level: m.level };
    }
    if (m.hp > 0) { const lost = maim(m, how, dmg, scene); return lost ? { maimed: lost } : null; }
    m.dead = 0.001;
    startDeath(m, how, scene, { strong: strong || dmg >= before * 1.5 || dmg >= m.maxHp * 0.5 });
    if (m.ghost) claim(m.ghost.key);
    // what it snatched off the ground falls where it dies
    if (m.carry) { onSpill?.(m, m.carry); m.carry = null; }
    return rewardFor(m);
  }
  // what a fallen monster gives: EXP, coins and its drops
  function rewardFor(m) {
    const drops = [];
    for (const [id, chance, min, max] of m.kind.drops) {
      if (Math.random() < chance) drops.push([id, min + Math.floor(Math.random() * (max - min + 1))]);
    }
    // now and then the weapon it carried (rarer weapons less often)
    if (m.weapon && Math.random() < weaponDropChance(m.weapon, m.boss)) drops.push([m.weapon, 1]);
    return { exp: monsterExp(m.level, m.stage), coins: 1 + m.level + Math.floor(Math.random() * (m.level / 2 + 2)), drops, name: m.title || m.kind.name, kind: m.kindId, level: m.level };
  }

  // every monster's tag, for laying them out on screen before each frame is drawn (nametags.js)
  const tagList = [];
  // `hidden(m)`: true for one whose tag can't be seen now (inside a Core Override dome, seen from outside it)
  const muted = []; // tags put out for one frame (inside a dome): back on before the next
  function tags(hidden = null) {
    tagList.length = 0;
    for (const sp of muted) sp.visible = true;
    muted.length = 0;
    for (const m of list) {
      if (hidden && m.tag?.sprite.visible && m.locked > nowT && hidden(m)) { m.tag.sprite.visible = false; muted.push(m.tag.sprite); }
    }
    for (const m of list) if (m.tag?.sprite.visible) tagList.push({ sprite: m.tag.sprite, icons: m.ailIcon || null, foot: m.body?.position.y ?? m.y, far: m.kind.beast ? 400 : m.boss ? 150 : 90 });
    return tagList;
  }

  return {
    update, target, targets, tags, hit, stagger, debugBlow: (m) => startBlow(m), debugHitPlayer: (m) => onHitPlayer(m), netState, netApply, netHit, netWon,
    // how many seconds until a slain great beast's lair has a new one (0: it is there)
    slainIn: (lairId) => Math.max(0, (slain.get(lairId) || 0) - nowT),
    // the realm's keepers bring slain great beasts back: their empty lairs have them again at once
    revive(lairIds) { let n = 0; for (const id of lairIds) if ((slain.get(id) || 0) > nowT) { slain.delete(id); n++; } beastTimer = 0; return n; },
    // the owner changed the great beasts (Admin Board, data/beasts.mjs applyBeastRules): the ones in
    // the world now take their new names, levels, health, strength, speed, temper and drops at once
    // (keeping how hurt they are) and fly to a moved lair; one with a new look or size is drawn anew;
    // a slain one's lair keeps its wait
    retuneBeasts() {
      for (const [id, b] of Object.entries(BEASTS)) Object.assign(KINDS[`b_${id}`], { name: b.name, levels: b.levels, speed: b.fly, aggressive: !b.peaceful, drops: b.drops });
      // (a lair the owner moved: its lava lake or Star Throne is drawn again where it is now)
      for (const [id, g] of lavaLakes) { const L = g.userData.lair; if (g.userData.lairX !== L.x || g.userData.lairZ !== L.z) { scene.remove(g); lavaLakes.delete(id); } }
      for (const m of [...list]) { // (a copy: one may go)
        const b = m.kind.beast;
        if (!b || m.dead || m.friend) continue;
        if (m.lair) m.home = { x: m.lair.x, z: m.lair.z }; // (it flies to its lair's new place)
        // (a new look or size: one not fighting anyone goes, and its lair has it again at once, new)
        if (m.lair && !m.angry && m.look !== lookOf(b)) { remove(m); continue; }
        const level = Math.max(b.levels[0], Math.min(b.levels[1], m.level)), n = beastNumbers(b, level, m.nature);
        retune(m, { level, maxHp: n.hp, atk: n.atk, def: n.def, title: b.name });
        m.speed = b.fly * m.nature.spd;
      }
    },
    retune,
    wakeFolk,
    calm() { for (const m of list) { m.angry = false; m.state = 'wander'; m.timer = 4; } },
    // the living grazing animal nearest (x, z) within r metres (to feed or pet)
    animalNear(x, z, r) {
      let best = null, bd = r;
      for (const m of list) { if (m.dead || !m.kind.animal || m.kind.aggressive) continue; const d = Math.hypot(m.x - x, m.z - z) - m.radius; if (d < bd) { bd = d; best = m; } }
      return best;
    },
    clear() { footing.clear(); toMake.length = 0; for (const m of [...list]) remove(m); for (const g of lavaLakes.values()) scene.remove(g); lavaLakes.clear(); for (const f of falls) scene.remove(f.g); falls.length = 0; },
    // put a monster somewhere on purpose (cave guards, cave dwellers, bosses)
    // (`extra.y`: stand on the floor at that height, such as a floor of a castle's keep; it then keeps
    //  to that floor, and only fights someone on it)
    debugSea: () => list.filter((m) => m.kind.sea).map((m) => ({ id: m.kind.seaId, lv: m.level, hp: m.hp, dead: +(+m.dead).toFixed(1), x: Math.round(m.x), z: Math.round(m.z), y: +m.y.toFixed(2) })),
    spawnAt(kindId, level, x, z, extra = {}) {
      // (one sent somewhere in a safe zone stands just outside it instead)
      const zone = extra.y == null && KINDS[kindId] && keptOut(KINDS[kindId], extra) && safeZoneAt(x, z);
      if (zone) ({ x, z } = outsideZone(zone, x, z, 4 + Math.random() * 6));
      const s = sample(x, z, tmp);
      const y = KINDS[kindId]?.sea ? s.water + KINDS[kindId].sea.ride : feet(x, z, extra.y ?? s.h, s.h);
      const m = make(kindId, Math.max(1, level), x, y, z, extra);
      if (extra.y != null) m.floorY = y;
      if (extra.boss) { const k = extra.bossHp ? 1.9 : 1.45; m.body.scale.multiplyScalar(k); m.height *= k; m.radius *= k; }
      if (extra.shared) share(m); // (the players beside you see it and fight it too: a floor of the Tower of Ascent)
      return m;
    },
    // an animal drawn to bait at (x, z): it comes from 50 to 75 m away (`snare`: a trap waits there)
    lureAnimal(id, x, z, snare = true) {
      const a = ANIMALS[id];
      for (let i = 0; i < 10; i++) {
        const at = spot(x, z, rand(50, 75));
        if (!at || isInsideCave?.(at.x, at.z)) continue;
        return make(`a_${id}`, a.temper === 'fierce' ? levelFor(at.x, at.z) : 1, at.x, at.y, at.z, { lure: { x, z, snare } });
      }
      return null;
    },
    // where the great beasts are, and one put in front of you (for testing)
    // a worn-out dragon or wyvern lying within r metres (to tame), and taming it (see world.js)
    downedNear: (x, z, r) => list.find((m) => m.kind.beast && !m.dead && m.mode === 'downed' && m.air < 1 && Math.hypot(m.x - x, m.z - z) - m.radius < r) || null,
    // a dragon or wyvern to offer meat to: the nearest one about that is not already eating or worn out
    beastToFeed(x, z, r) {
      let best = null, bd = r;
      for (const m of list) { if (!m.kind.beast || m.dead || !BEAST_TAME[m.kind.beastId] || m.mode === 'feed' || m.mode === 'downed') continue; const d = Math.hypot(m.x - x, m.z - z); if (d < bd) { bd = d; best = m; } }
      return best;
    },
    offer(m, x, z) { endBreath(m); m.mode = 'feed'; m.modeT = 0; m.eatT = 0; m.feedAt = { x, z }; },
    // A Phoenix Feather: the fallen creature nearest (x, z) that can still be brought back (it fell
    // within REVIVE_SECS, and is not a King's, a boss, a raider or another player's)
    fallenNear(x, z, r) {
      let best = null, bd = r;
      for (const m of list) {
        if (!m.dead || m.dead > REVIVE_SECS || m.ghost || m.practice || m.kind.royal || m.village || m.raid || m.kind.beast?.king || (m.boss && !m.kind.beast)) continue;
        const d = Math.hypot(m.x - x, m.z - z) - m.radius;
        if (d < bd) { bd = d; best = m; }
      }
      return best;
    },
    // ...and bringing it back: the same creature stands again with part of its health, and it leaves
    // you be unless you strike it. An animal trusts you (a wild horse or camel needs one more feed to
    // be yours); a dragon or wyvern lies worn out, and a Dragon Bridle holds better on it.
    revive(m) {
      const keep = {};
      for (const k of ['stage', 'title', 'lair', 'home', 'farm', 'pen', 'floorY', 'storey', 'depth', 'grow', 'orbit']) if (m[k] != null) keep[k] = m[k];
      const { kindId, level, x, z, seed, heading } = m;
      const y = m.kind.beast ? groundH(x, z) : m.y;
      if (m.lair) slain.delete(m.lair.id);
      remove(m);
      const n = make(kindId, level, x, y, z, { ...keep, seed, revived: true, spared: true });
      n.heading = heading; n.hp = Math.max(1, Math.round(n.maxHp * REVIVE_HP)); n.angry = false;
      n.tag.draw(n.hp / n.maxHp);
      if (n.kind.animal) { n.fedT = 120; if (TAMEABLE[n.kind.animalId] && !n.farm) n.tamed = TAME_FEEDS - 1; }
      if (n.kind.beast) { n.air = 0; n.friend = true; n.downedOnce = true; n.mode = 'downed'; n.modeT = 0; n.trust = 3; }
      return n;
    },
    // a pet set free where it stands: it makes for the wilds it belongs in (a beast flies home to
    // `home`), and never turns on you unless you strike it
    release(kindId, level, x, z, seed, home = null, air = 0) {
      const s = sample(x, z, tmp);
      if (!KINDS[kindId].beast) return make(kindId, level, x, feet(x, z, s.h, s.h), z, { seed, fleeT: 25 });
      const m = make(kindId, level, x, groundH(x, z), z, { seed, friend: true, air: Math.max(air, 3) });
      m.home = home || { x, z };
      return m;
    },
    tame(m, ok) {
      if (ok) { if (m.lair) slain.set(m.lair.id, nowT + beastReturns(m.kind.beast)); remove(m); return true; }
      m.mode = 'climb'; m.modeT = 0; m.angry = true; m.hp = Math.max(m.hp, Math.round(m.maxHp * 0.3)); onBeast?.(m, 'shake');
      return false;
    },
    // someone took an egg from this lair's nest: its beast (if it is about) comes for them
    angerLair(lairId) {
      const m = list.find((q) => q.kind.beast && !q.dead && q.lair?.id === lairId);
      if (!m) return null;
      m.angry = true; m.hover = null;
      if (m.mode === 'circle' || m.mode === 'downed') { m.mode = 'dive'; m.modeT = 0; }
      return m;
    },
    beastNear: (x, z, r) => list.find((m) => m.kind.beast && !m.dead && Math.hypot(m.x - x, m.z - z) < r) || null,
    removeWhere(fn) { for (const m of [...list]) if (fn(m)) remove(m); },
    // it falls without a reward here (a world boss: the server hands out the rewards)
    slay(m, how = 'slash') { if (m.dead) return; m.hp = 0; m.dead = 0.001; m.tag.draw(0); startDeath(m, how, scene, { strong: true }); },
    get list() { return list; },
  };
}
