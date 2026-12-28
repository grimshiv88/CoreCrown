// The playable world: the whole map as streamed 3D land, your character, monsters, and a third-person camera.
import { aAn } from '../data/words.mjs';
import { createMarkBeams } from './markbeams.js';
import { itemModel } from '../characters/icons.js';
import * as THREE from 'three';
import { GlowLight, lightPool } from './lightpool.js';
import { sharedNotices } from '../notices.js';
import { createEvacTimer } from '../evactimer.js';
import { place as placeTags, restore as restoreTags } from './nametags.js';
import { createLand, solidAt } from './land.js';
import { pickQuality, createSmoothness, isMobile, isLean, lowerTier, learnLower, QUALITY } from './quality.js';
import { createRichFx } from './efkfx.js';
import { featureOn } from '../features.mjs';
import { setLeanDetail, mergeStill, farNews } from './merge.js';
import { addCamBlocks, castCam, camBlockStats } from './camblock.js';
import { CAM_GAP, fitCam, roomAlong, outOfMount } from '../data/camfit.mjs';
import { diveBoost, flightSpeed } from '../data/flightfeel.mjs';
import { setAir, stillAir } from './atmosphere.js';
import { setLook, FAR_SHADOW, FAR_LAYER } from './realism.js';
import { createSky, HORIZON } from './sky.js';
import { createSunRays } from './sunrays.js';
import { createWeatherFx } from './weatherfx.js';
import { createHazards } from './hazards.js';
import { createFelling, FALLS } from './felling.js';
import { createPhysics } from './physics.js';
import { createWeatherSound } from '../weathersound.js';
import { HERE, hungerIn, tiringIn, sightIn, makeOrder } from '../data/weather.mjs';
import { knockSpeed, knockLift } from '../data/knockback.mjs';
import { buildHomeTown } from './hometown.js';
import { buildCitySteps, buildVillage, setCityDetail } from './city.js';
import { finish } from './merge.js';
import { GUILD_HALL_LEVEL } from '../data/guildcard.mjs';
import { buildInterior } from './interiors.js';
import { mayEnterCastle, castleDay } from '../data/interiors.mjs';
import { buildCave } from './caves.js';
import { createCreatures, KINDS, monsterHit, gapShrink, GOBLIN_LINE } from './creatures.js';
import { createPathing } from './pathing.js';
import { buildMobVillage } from './mobvillage.js';
import { startWalkBuild } from './buildwalk.js';
import { startBridgeBuild } from './bridgebuild.js';
import { createBridges } from './bridges.js';
import { farSide } from '../data/bridges.mjs';
import { VILLAGES_AT_ONCE, VILLAGE_REBUILD_MS, VILLAGE_NEAR, VILLAGE_KIND, VILLAGE_SIZES, SPOT, pickSize, newVillage, villageName, villageCleared, villageLoot, folkRole, hutsStanding } from '../data/mobvillages.mjs';
import { createSkillFx } from './skillfx.js';
import { moveFor } from './skillmoves.js';
import { tickWind } from './trees.js';
import { codeFor, actionFor, keyName, keyOrName, isHeld, mouseCode, keyIs, isPad, ownKey, useCodeFor, USE_PARTS } from '../data/controls.mjs';
const ANY_PART = () => true; // (every Use part: the on-screen prompt, and taps)
import { buildDepths } from './depths.js';
import { buildFloorLand } from './floorland.js';
import { packsNear, PACK_BACK_MS, floorBoss, themeOf, regionOf, compass, distWords, FIND_ROOM } from '../data/floorlands.mjs';
import { buildPortal } from './portal.js';
import { buildPieces, pieceColliders, storeyY } from './buildings.js';
import { allPortals, nearestPortal, inPortalHall } from '../data/portals.mjs';
import { perkOf } from '../data/hiddenclasses.mjs';
import { allCastles, KING_RETURNS_MS, kingMaxHp, kingAtk, kingDef } from '../data/kings.mjs';
import { buildKingCastle } from './kingcastle.js';
import { setModelDetail } from '../characters/glbmodel.js';
import { allWonders } from '../data/wonders.mjs';
import { buildWonder } from './wonders.js';
import { CELL, STOREY, restPlaces, restsOn } from '../data/building.mjs';
import { isChest } from '../data/chests.mjs';
import { pickFind } from './islefinds.js';
import { allCaves, caveById, THEMES, chestLoot, bossLevel, caveOres, pickOre, SIZES, caveLevel, greatCave, GREAT } from '../data/depths.mjs';
import { SIGHT, SITE_NEAR, isDen, landNameAt, isleName, townNear, mayChart } from '../data/discovery.mjs';
import { allSites, floorLevel, wardenLevel, campChiefLevel, lootCave, SITE_RETURNS_MS, campAway, moveCamp } from '../data/sites.mjs';
import { buildTower, buildCamp } from './strongholds.js';
import { createAscent } from './ascent.js';
import { createLegends } from './legends.js';
import { createCoreSurgeon } from './coresurgeon.js';
import { ASCENT_NAME, HALL_H, inTower, floorCave, floorCoins, floorLevel as towerLevel, FAKE_CHEST, chestCoins, FALL_COSTS_LIFE } from '../data/ascent.mjs';
import { BREAKABLE, breakNeeds } from './scenery.js';
import { buildCharacter, animateCharacter } from '../characters/model.js';
import { COMBOS, COMBO_WINDOW, poseCombo, poseSwim, endSwim, poseRoll } from '../characters/moves.js';
import { createCombatFeel } from './combatfeel.js';
import { GUARD, GUARD_RAISE, GUARD_DROP, PARRY_WINDOW, GUARD_PACE, RECOIL_TIME, GUARD_BROKEN, FLINCH_TIME, guardKind, guardFaces, poseGuard, endGuard, guardOf, poseFlinch, createSwingTrail, weaponIn } from '../characters/fightmotion.js';
import { createSeaCities } from './seacity.js';
import { allSeaCities, CITY_NEAR } from '../data/seacities.mjs';
import { createOthers } from './others.js';
import { onFloor, inColosseum as inColosseumAt, startSpots, colosseumPlace, FLOOR_R } from '../data/arena.mjs';
import { updateCrowd, setCrowdFar, crowdShadowPass } from '../characters/crowd.js';
import { wearGear } from '../characters/gear.js';
import { allLairs, BEASTS } from '../data/beasts.mjs';
import { breathFalloff, BREATH_FOES } from '../data/dragons.mjs';
import { lakesWithLevels, LAKE_DRAWN, SEA_LEVEL as SEA_Y } from '../data/world-layout.mjs';
import { heightAt, surfaceAt, safeZoneAt, cityFloorAt, isFixedPlot, sample, placesWithPositions, regionName, wildLand, WORLD_BOUNDS, setPreparedPlots, plotReach, PLOT, setUnderground, CITY_R } from '../data/world-layout.mjs';
import { createPlots } from './plots.js';
import { gameTime, now as realmNow, DAY_MS } from '../data/clock.mjs';
import { RACES, restCap, killExpScale, EVOLUTIONS, expToNext, monsterHp, monsterAtk, climbCost, climbSpeed, climbsOn, CLIMB_PACE, CLIMB_FIGHT_S, WATER_FIGHT } from '../data/game-data.mjs';
import { SPELLS, spellPower, spellName, darkSpells, SELF_KINDS, DARK_SPELL_POWER } from '../data/spells.mjs';
import { elementPower, blockedText, fitsElement, ELEMENT_FX, ELEMENT_CHANCE } from '../data/elements.mjs';
import { BREATH_FX } from '../data/ailments.mjs';
import { createAilments } from './ailmentfx.js';
import { createOverrideFx } from './overridefx.js';
import { lockFor, MIN_LOCK, VIRUS_SECS, VIRUS_DEF, ROLLBACK_S, ROLLBACK_REST_S, overrideMove, pushMetres } from '../data/override.mjs';
import { fightingGround } from '../data/pvp.mjs';
import { gemOf, GEM_SHARD } from '../data/gems.mjs';
import { skyCard } from './skycard.js';
import { BODYGUARDS, guardHit } from '../data/hire.mjs';
import { setSettledLand, wildLevelAt } from '../data/wilds.mjs';
import { ITEMS, weaponReach, weaponEffect, EFFECTS, MARKETS, stoneChance, randomStone } from '../data/items.mjs';
import { ageOf, isChild, parentAlive, ceremonyDue, CEREMONY_SHOW_MS } from '../data/birth.mjs';
import { mayEnter, cityPass, PASS_NAME } from '../data/citypass.mjs';
import { visaFor } from '../data/visas.mjs';
import { rampAt, RAMP_WALL, INNER_R, HILL, TIERS, tierAt } from '../data/citylevels.mjs';
const GATHER_MS = 3 * 60 * 1000; // how long the townsfolk stay round the shrine after a new card goes up
import { money } from '../data/money.mjs';
import { howOf, canHarvest, harvest } from './deaths.js';
import { createHusbandry, BURN_EVERY, BURN_SHARE } from './husbandry.js';
import { createOil } from './oil.js';
import { createSailing, hullBlocks } from './boats.js';
import { createHarbours } from './harbour.js';
import { BOATS, HARBOUR_R, berth, berthSlot, boatItem, harbourNear, harbourById } from '../data/boats.mjs';
import { createCrops } from './crops.js';
import { createLivestock } from './livestock.js';
import { createRiding, poseRide, seatRider, PACK_MAX } from './riding.js';
import { createWildfire } from './wildfire.js';
import { createRaids } from './raids.js';
import { createWorldBosses } from './worldbosses.js';
import { createCaravans } from './caravans.js';
import { moneyWords } from '../data/money.mjs';
import { createRifts } from './rifts.js';
import { createBreakMarch } from './breakmarch.js';
import { riftCave, riftName, RIFT_RANKS, RANK as RIFT_RANK, CLEAR_EXP, EVACUATE_MS, EVAC_HURT } from '../data/rifts.mjs';
import { createDungeonLoad } from '../dungeonload.js';
import { createHatchery } from './hatchery.js';
import { BEAST_TAME, MOUNT_ITEMS } from '../data/mounts.mjs';
import { RIDE_FATIGUE } from '../data/mounts.mjs';
import { petOf, newPet, petStats, petGainExp, PET_SKILLS, ORDERS, REVIVE_SECS, REVIVE_ITEM, REVIVE_HP, habitatOf, OFFER_FEEDS, OFFER_BRIDLE, offerItem, mountOf, isBeastPet, petPlace } from '../data/pets.mjs';
import { allFarms, nearestStand } from '../data/farms.mjs';
import { HUNGER_DRAIN, HUNGRY, STARVE_HIT, STARVE_FLOOR, healRate, healDelay } from '../data/hunger.mjs';
import { TANK_ELEMENTS, TANK_LOW, tankLevel, tankCost, drawTank, soak, emptyText } from '../data/tank.mjs';
import { createPractice } from './practice.js';
import { awakenLook } from '../data/awakening.mjs';
import { createDrops } from './drops.js';
import { createHost } from './host.js';
import { createGadgets } from './gadgets.js';
import { droneDamage } from '../data/gadgets.mjs';
import { BIND_SECS, BIND_REACH, REST_SECS, HOST_ORDERS, hostCap, fieldCap, bindChance, bindCost, unbindable, newSoul, soldierStats } from '../data/host.mjs';
import { PICK_NEAR, SCENT, animalEats, isFood, landing } from '../data/drops.mjs';
import { createCorePowers } from './corepowers.js';
import { createParkour, CLIFF, SPRINT, COST, MANTLE_S, VAULT_S, OVER_S, SLIDE_S, poseClimb, poseMantle, poseVault, poseSlide } from './parkour.js';

const WALK = 3.4;   // metres per second, a brisk game walking pace
const RUN = 8;
const FAST_CAP = 150; // m/s: the most an admin's Run fast takes you (a dragon at its old 3x), so the land loads in time
const STEP = 0.2;      // the longest single step of movement checked against walls and trees (metres)
const MAX_STEPS = 60; // (beyond that the steps get longer: 12 m a frame, faster than anything goes)
// how hard you push off the ground to jump (m/s): about 1.5 m high, up to 1.9 m with high agility
// (it was 4.2, under a metre, and felt like a hop)
const JUMP_V = 5.4;
const JUMP_HOLD = 0.32;    // seconds Jump can be held on the way up to go higher
const JUMP_HOLD_G = 0.35;  // the share of gravity pulling you down while it is held
const FLOAT_DOWN = 2.5;    // m/s you sink at, floating down after Updraft Flight
const SWIM = 0.45;  // share of walking speed while swimming
const CANOPY_RING = [[0, 0], [10, 0], [-10, 0], [0, 10], [0, -10], [22, 22], [-22, 22], [22, -22], [-22, -22]]; // (where the forest roof is felt, metres from you)
const SWIM_LEAP = 0.3; // a jump at the top of the water clears it by this much (feet out), about a second in the air
const WADE_JUMP = 0.2; // how much lower a jump is from water up to the chest
const SWIM_TIRE = 2.5, SWIM_TIRED = 0.65; // stamina a second while swimming along; your pace once it runs out
const TURN = 9;     // how quickly you turn to face where you're going
const STEER = 1.2;  // radians a second you curve while walking forward and pressing left or right
const STEER_RUN = 0.9;

// `game` is the progress object (HP, bag, gear). `onEvent(type, data)` reports kills, pickups,
// defeat and level-ups to the page.
export function startWorld(canvas, character, { game, onSaveLocation, onKey, onArea, onEvent, onPlot, onSweep, onMouseFreed, onView, onWheel, windowOpen, view, pad } = {}) {
  allCastles(); // levels the ground under the Monster Kings' castles before any land is built
  allFarms(); // ...and under the farms outside the towns
  let quality = pickQuality(view?.graphics);
  setLeanDetail(isLean()); // phones, tablets and small consoles skip the cities' smallest parts (see merge.js)
  // (smoothing the edges is chosen once, as the page starts: it can't change later)
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality.key !== 'low', logarithmicDepthBuffer: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // (while the sun's shadows are drawn, the people close by wear their lighter builds: see
  // characters/crowd.js; the trees do the same in their own pools, see flora.js)
  const drawShadows = renderer.shadowMap.render;
  renderer.shadowMap.render = (lights, sc, cam) => {
    crowdShadowPass(true);
    try { drawShadows.call(renderer.shadowMap, lights, sc, cam); } finally { crowdShadowPass(false); }
  };
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  // If the phone takes the graphics away (low on memory, or the app was in the background), wait
  // for them to come back instead of crashing; if they don't come back soon, reload the page.
  let glLost = null;
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); // (asks the browser to give the graphics back)
    onEvent?.('graphicsLost');
    clearTimeout(glLost);
    glLost = setTimeout(() => onEvent?.('graphicsGone'), 6000);
  });
  canvas.addEventListener('webglcontextrestored', () => { clearTimeout(glLost); glLost = null; onEvent?.('graphicsBack'); });

  const scene = new THREE.Scene();
  scene.matrixAutoUpdate = false; // (the world itself never moves: see freezeStill in merge.js)
  scene.fog = new THREE.FogExp2(HORIZON, quality.fog);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.2, 40000);
  // rich effects (efkfx.js, Effekseer): Element Arts, hits, storm lightning. Not on phones and
  // tablets (or switched off: ?off=effekseer), and resting on Battery saver; skillfx.js draws its simpler shapes whenever these can't.
  const richFx = createRichFx({ renderer, camera, enabled: !isLean() && featureOn('effekseer') });
  richFx.on = quality.key !== 'low';
  richFx.start();
  // the lamps, fires and glows near you share a few real lights (see lightpool.js)
  const glowLights = lightPool(scene, camera, quality.lights);

  // Light: the sun (or the moon), sky fill, and a shadow that follows the player
  const sunDir = new THREE.Vector3(60, 90, 40).normalize();
  const sky = createSky(scene, renderer);
  const sunRays = createSunRays(renderer);
  // the weather over you: how it looks (weatherfx.js) and sounds; what it does to you is `hazards`, made further down
  const weatherFx = createWeatherFx({ scene, camera, heightAt, drops: quality.drops, rich: richFx });
  const weatherSound = createWeatherSound(view?.sound !== 'off');
  const weather = weatherFx.now;
  let hazards = null, felling = null, physics = null, hemiBase = 0.8;
  const hemi = new THREE.HemisphereLight('#dfeaff', '#4a5a30', 0.8);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff0d0', 2.8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -45; sc.right = 45; sc.top = 45; sc.bottom = -45; sc.near = 1; sc.far = 400;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);
  // The far shadows: the sharp shadows above reach only 45 m, so beyond them a second, wider shadow
  // from the same sun (it gives no light of its own) shades the buildings, trees and hills out to
  // about 400 m (realism.js blends the two). It is drawn again only when you have moved on a good way
  // or the sun has moved, so it costs little; Far view and Finest detail only (quality.js farShadow).
  const farSun = new THREE.DirectionalLight(0x000000, 0);
  farSun.castShadow = false;
  const fsc = farSun.shadow.camera;
  fsc.left = -FAR_SHADOW; fsc.right = FAR_SHADOW; fsc.top = FAR_SHADOW; fsc.bottom = -FAR_SHADOW; fsc.near = 1; fsc.far = 1800;
  farSun.shadow.bias = -0.0006;
  farSun.shadow.normalBias = 0.5;
  farSun.shadow.autoUpdate = false;
  scene.add(farSun, farSun.target);
  const farAt = { x: Infinity, z: Infinity, dir: new THREE.Vector3(), n: 0, t: 0 };
  // Drawn in a pass of its own through a stand-in camera that sees only FAR_LAYER (three picks lights
  // and shadow casters by the viewing camera's layers), so only farSun and the merged buildings and
  // walls take part. The camera looks at nothing, so that pass draws no picture, only the shadow.
  const farCam = new THREE.OrthographicCamera(-0.01, 0.01, 0.01, -0.01, 0.1, 0.2);
  farCam.position.set(0, -1e6, 0); farCam.layers.set(FAR_LAYER);
  farSun.layers.enable(FAR_LAYER);
  const farTarget = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const noRenderHook = () => {};
  const drawFarShadow = () => {
    farSun.shadow.needsUpdate = true;
    const was = renderer.getRenderTarget(), hook = scene.onBeforeRender;
    scene.onBeforeRender = noRenderHook; // (the street-light picker runs for the real view only)
    renderer.setRenderTarget(farTarget); renderer.render(scene, farCam); renderer.setRenderTarget(was);
    scene.onBeforeRender = hook;
  };

  const land = createLand(scene);
  // Graphics quality (see quality.js): sharpness, shadows, how far you see, and a frame cap on phones
  // On Automatic the sharpness also follows how smoothly the game runs (see createSmoothness)
  const smooth = createSmoothness();
  // (on a computer the automatic sharpness never drops below one dot per screen pixel: any lower
  // and the whole picture goes blurry, which was the blur after a refresh; phones can go lower)
  const phone = isMobile();
  const sharpness = () => {
    const base = Math.min(window.devicePixelRatio, quality.pixelRatio), s = base * (quality.auto ? smooth.scale : 1);
    return phone ? s : Math.max(Math.min(base, 1), s);
  };
  function applyQuality(q) {
    quality = q;
    smooth.reset();
    renderer.setPixelRatio(sharpness());
    setCrowdFar(q.crowdFar, q.crowdMax);
    setCityDetail(q.detailFar, q.cityFar);
    setModelDetail(q.key === 'high' || q.key === 'ultra');
    sun.castShadow = q.shadows;
    farSun.castShadow = q.shadows && !!q.farShadow;
    if (q.farShadow && farSun.shadow.mapSize.x !== q.farShadow) { farSun.shadow.mapSize.set(q.farShadow, q.farShadow); farSun.shadow.map?.dispose(); farSun.shadow.map = null; }
    farAt.x = Infinity; // (drawn afresh)
    glowLights.setSize(q.lights);
    sunRays.setSteps(q.rays);
    weatherFx.setDrops(q.drops);
    richFx.on = q.key !== 'low';
    if (sun.shadow.mapSize.x !== q.shadowSize) { sun.shadow.mapSize.set(q.shadowSize, q.shadowSize); sun.shadow.map?.dispose(); sun.shadow.map = null; }
    if (!depth && !inside) scene.fog.density = q.fog;
    land.setQuality(q);
  }
  // On Automatic, when the game stays slow even at its softest, the setting itself comes down one
  // step (Finest detail, Far view, Balanced, Battery saver), and this device starts there next time
  function stepDown() {
    const down = lowerTier(quality.key);
    if (!down) return;
    learnLower(down);
    applyQuality({ key: down, auto: true, ...QUALITY[down] });
    smooth.restart();
    renderer.setPixelRatio(sharpness());
    onEvent?.('graphicsLowered', QUALITY[down].name);
  }
  const colliders = land.colliders;

  // Waystone shrines (the spawn and each homeland) and caves, built when you come near
  const sites = placesWithPositions().map((p) => ({ place: p, built: null }));
  // Portal stones, built when you come near
  const portals = allPortals().map((p) => ({ p, built: null }));
  let atPortal = null;
  function updatePortals(x, z) {
    for (const q of portals) {
      const d = Math.hypot(x - q.p.x, z - q.p.z);
      if (d < 900 && !q.built) { q.built = buildPortal(q.p); addCamBlocks(q.built.group); scene.add(q.built.group); colliders.add(q.built.solid); }
      else if (d > 1200 && q.built) { scene.remove(q.built.group); colliders.remove(q.built.solid); q.built = null; }
    }
  }
  // The Monster Kings' castles, built when you come near, with their courts inside
  const castles = allCastles().map((c) => ({ c, built: null, court: null }));
  let courts = [];
  function updateCastles(x, z) {
    for (const q of castles) {
      const d = Math.hypot(x - q.c.x, z - q.c.z);
      if (d < 1100 && !q.built) {
        // a palace the size of half a city, in the King's own style (see kingcastle.js)
        const k = buildKingCastle(q.c);
        scene.add(k.group); colliders.add(k.solid);
        q.built = { group: k.group, solid: k.solid, floorAt: k.floorAt, blockAt: k.blockAt, ceilAt: k.ceilAt, spots: k.spots, roomAt: k.roomAt, unseal: k.unseal, seals: k.seals };
        colliders.add(k.seals);
        q.court = null;
        seatCourt(q);
      } else if (d > 1400 && q.built) {
        scene.remove(q.built.group); colliders.remove(q.built.solid); colliders.remove(q.built.seals);
        creatures?.removeWhere((m) => m.site === `castle-${q.c.race}`);
        q.built = null; q.court = null; q.guards = null;
      }
      // a Royal Guard that fell is back at its post 5 to 10 minutes later
      if (q.guards) for (const g of q.guards) {
        if (!g.m.dead) continue;
        if (!g.back) g.back = Date.now() + (5 + Math.random() * 5) * 60000;
        else if (Date.now() > g.back) { g.m = q.guard(g.gx, g.gz); g.back = 0; }
      }
    }
  }
  // ---------- the armies of the nations (data/nations.mjs) ----------
  // The armed soldiers of each nation (up to 16) stand in a ring round its castle while you are near. They
  // leave you alone, unless your nation is at war with theirs: then they attack you on sight.
  // `list`: [{ id, name, x, z, soldiers: [{ id, name, race, level }], hostile }]
  let garrisons = new Map();
  function setGarrisons(list) {
    const next = new Map();
    for (const g of list) {
      const old = garrisons.get(g.id);
      const same = old && old.x === g.x && old.z === g.z && old.ids === g.soldiers.map((sd) => `${sd.id}:${sd.level}`).join();
      if (old && !same) dropGarrison(old);
      const q = same ? old : { ...g, ids: g.soldiers.map((sd) => `${sd.id}:${sd.level}`).join(), men: null };
      q.hostile = g.hostile;
      if (q.men) for (const m of q.men) if (!m.dead) { m.post.hostile = q.hostile; m.angry = q.hostile; }
      next.set(g.id, q);
    }
    for (const [id, q] of garrisons) if (!next.has(id)) dropGarrison(q);
    garrisons = next;
  }
  function dropGarrison(q) { if (q.men) creatures?.removeWhere((m) => m.site === `army-${q.id}`); q.men = null; }
  function updateGarrisons(x, z) {
    if (!creatures) return;
    for (const q of garrisons.values()) {
      const d = Math.hypot(x - q.x, z - q.z);
      if (d > 450) { if (q.men) dropGarrison(q); continue; }
      if (q.men || d > 300) continue;
      const shown = q.soldiers.slice(0, 16), k = shown.length; // (at most 16 on guard at once: no lag)
      q.men = shown.map((sd, i) => {
        const a = (i / k) * Math.PI * 2, r = 26 + (i % 2) * 4;
        return creatures.spawnAt(`soldier_${sd.race}`, sd.level, q.x + Math.cos(a) * r, q.z + Math.sin(a) * r,
          { keep: true, site: `army-${q.id}`, angry: q.hostile, guard: { heading: a }, title: `${sd.name}, Soldier of ${q.name}` });
      });
    }
  }
  // The wonders of the realm (one in every land, see data/wonders.mjs), built when you come within sight
  const wonders = allWonders().map((w) => ({ w, built: null, seen: false }));
  function updateWonders(x, z) {
    for (const q of wonders) {
      const d = Math.hypot(x - q.w.x, z - q.w.z);
      if (d < 2500 && !q.built) { q.built = buildWonder(q.w); scene.add(q.built.group); colliders.add(q.built.solid); }
      else if (d > 3000 && q.built) { scene.remove(q.built.group); colliders.remove(q.built.solid); q.built = null; }
    }
  }
  // The far wilds' Monster Towers and Monster Camps (data/sites.mjs), built when you come near and
  // manned when you come close. A beaten Warden (and its treasure) comes back after a day; a camp
  // whose chief is beaten packs up once you leave it (or its warband is all beaten) and is pitched
  // again somewhere else (see moveCamp).
  const holds = allSites().map((s) => ({ s, built: null, manned: false, leaving: null }));
  const BEATEN_KEY = 'ar-strongholds-beaten';
  const beaten = (() => { try { return JSON.parse(localStorage.getItem(BEATEN_KEY) || '{}') || {}; } catch { return {}; } })();
  const holdHome = (id) => !(beaten[id] > Date.now() - SITE_RETURNS_MS);
  function beatHold(id) { beaten[id] = Date.now(); try { localStorage.setItem(BEATEN_KEY, JSON.stringify(beaten)); } catch { /* (kept for this visit only) */ } }
  function dropHold(q, built) {
    scene.remove(built.group); colliders.remove(built.solid);
    creatures?.removeWhere((m) => m.site === q.s.id);
  }
  function updateStrongholds(x, z) {
    for (const q of holds) {
      if (q.leaving) {
        const L = q.leaving;
        if (Math.hypot(x - L.x, z - L.z) > 150 || !creatures?.list.some((m) => m.site === q.s.id && !m.dead)) { dropHold(q, L.built); q.leaving = null; }
        continue;
      }
      if (campAway(q.s)) continue;
      const d = Math.hypot(x - q.s.x, z - q.s.z);
      const near = q.s.kind === 'tower' ? 1600 : 700, gone = q.s.kind === 'tower' ? 2000 : 900;
      if (d < near && !q.built) {
        q.built = q.s.kind === 'tower' ? buildTower(q.s) : buildCamp(q.s);
        scene.add(q.built.group); colliders.add(q.built.solid);
        q.manned = false;
      } else if (d > gone && q.built) {
        dropHold(q, q.built);
        q.built = null; q.manned = false;
      }
      if (!q.built || !creatures || !game) continue;
      if (!q.manned && d < (q.s.kind === 'tower' ? 140 : 120)) { q.manned = true; manHold(q); }
      else if (q.manned && d > 450) { q.manned = false; creatures.removeWhere((m) => m.site === q.s.id); }
    }
  }
  // fill a tower's floors (or a camp's fireside) with its monsters, and its Warden (or chief)
  function manHold(q) {
    const { s, built } = q;
    const extra = (more) => ({ keep: true, site: s.id, angry: true, ...more });
    const put = (kind, level, x, y, z, more = {}) => {
      const m = creatures.spawnAt(kind, level, x, z, extra(more));
      if (y !== null) { m.y = y; m.storey = true; m.body.position.y = y; }
      return m;
    };
    const reward = (title) => () => {
      if (s.kind === 'camp') { q.leaving = { built: q.built, x: s.x, z: s.z }; q.built = null; q.manned = false; moveCamp(s); game?.forgetSite(s.id); } else beatHold(s.id);
      const c = game.character;
      const loot = chestLoot(lootCave(s), c.cls, c.level);
      const coins = Math.round(loot.coins * (s.kind === 'tower' ? 1 + s.floors * 0.25 : 1));
      for (const [id, n] of loot.items) game.addItem(id, n);
      game.gainCoins(coins);
      say(`${title} is beaten! You take the treasure: +${money(coins)}${s.kind === 'camp' ? '. The warband will strike camp and move on' : ''}`, 'exp');
      onEvent?.('chest', { coins, items: loot.items.map(([id, n]) => `${n > 1 ? `${n} ` : ''}${ITEMS[id].name}`) });
      onEvent?.('cleared', { what: s.kind === 'tower' ? 'tower' : 'den' });
      onEvent?.('guard-beaten', `${s.kind}:${s.id}`);
    };
    if (s.kind === 'tower') {
      const T = s.theme;
      // every floor's stair up stays sealed until that floor's monsters are all beaten
      const left = built.spots.map(() => 0);
      built.spots.forEach((floor, f) => {
        const kinds = T.floors[Math.min(T.floors.length - 1, Math.floor((f / s.floors) * T.floors.length))];
        const lvl = floorLevel(s, f);
        built.setSealed(f, true);
        floor.forEach(([x, y, z], k) => {
          if (k >= 2 && f < s.floors / 2) return;
          left[f]++;
          put(kinds[k % kinds.length], lvl + Math.round(Math.random() * 4 - 2), x, y, z, { title: `${s.name} · Floor ${f + 1}` }).onDeath = () => {
            if (--left[f] > 0) return;
            q.built?.setSealed(f, false);
            say(`Floor ${f + 1} of the ${s.name} is cleared! The stair up to ${f + 1 === s.floors ? 'the roof' : `Floor ${f + 2}`} is open`, 'exp');
          };
        });
      });
      if (holdHome(s.id)) {
        const [x, y, z] = built.warden;
        const lvl = wardenLevel(s);
        const w = put(T.warden, lvl, x, y, z, { boss: true, title: `Warden of the ${s.name}`, maxHp: Math.round((8 + lvl * 3.5) * 4), hp: Math.round((8 + lvl * 3.5) * 4) });
        // (nobody flies up to the roof past the floors: the Warden can't be hurt while one is uncleared)
        let told = 0;
        w.shielded = () => {
          const on = left.some((n) => n > 0);
          if (on && performance.now() - told > 4000) { told = performance.now(); say(`The Warden is shielded until every floor of the ${s.name} is cleared`); }
          return on;
        };
        w.onDeath = reward(`The Warden of the ${s.name}`);
      }
    } else {
      const T = s.theme;
      built.spots.forEach(([x, z], k) => put(T.kinds[k % T.kinds.length], s.level + Math.round(Math.random() * 4 - 2), x, null, z)); // (about the camp's own level, the one on the map)
      const [x, z] = built.chief;
      const c = put(T.chief, campChiefLevel(s), x, null, z, { boss: true, title: `Chief of the ${s.name}` });
      c.onDeath = reward(`The chief of the ${s.name}`);
    }
  }
  // put the King, the Overlords and the guards in their places (once per visit)
  function seatCourt(q) {
    const court = courts.find((k) => k.race === q.c.race);
    if (!q.built || !court || !creatures || q.court) return;
    q.court = court;
    const { x, z, race, title } = q.c;
    const site = `castle-${race}`;
    const extra = (more) => ({ keep: true, site, angry: false, ...more });
    // guards outside the gate, along the avenue and in the keep's Hall of Guards
    const S = q.built.spots;
    const guard = (gx, gz) => creatures.spawnAt(`guard_${race}`, 400 + Math.round(Math.random() * 200), x + gx, z + gz, extra({ guard: { heading: 0 }, title: 'Royal Guard' }));
    q.guards = S.guards.map(([gx, gz]) => ({ gx, gz, m: guard(gx, gz), back: 0 }));
    q.guard = guard;
    // a boss on each floor of the keep, keeping the stair up sealed until it falls
    S.bosses.forEach((b, i) => {
      const hp = Math.round(monsterHp(b.level) * (7 + i));
      const boss = creatures.spawnAt(`floorboss_${race}`, b.level, x + b.x, z + b.z, extra({ y: q.c.flat + b.y, angry: true, boss: true, stage: i < 2 ? 4 : 5, leash: { x: x + b.x, z: z + b.z, r: 24 }, title: b.title, maxHp: hp, hp }));
      boss.onDeath = () => {
        const solid = q.built?.unseal(b.floor);
        if (solid) colliders.remove(solid);
        const next = b.floor === S.bosses.length ? 'the Throne Hall' : `Floor ${b.floor + 1}`;
        say(`${b.title} has fallen! The stair up to ${next} is open`, 'exp');
        onEvent?.('floor-boss', { race, floor: b.floor, title: b.title });
        if (b.room === 'The Treasury') onEvent?.('guard-beaten', `castle:${race}`);
      };
    });
    // the Overlords stand either side of the carpet before the throne, at the top of the keep
    court.overlords.forEach((o, i) => {
      const [ox, oz, oy] = S.overlords[i] || [(i % 2 ? 1 : -1) * 6, -62 + Math.floor(i / 2) * 9, S.king[2]];
      creatures.spawnAt(`overlord_${race}`, o.level, x + ox, z + oz, extra({ y: q.c.flat + oy, guard: { heading: 0 }, boss: true, title: o.name }));
    });
    seatKing(q);
  }
  // the King sits the throne, unless it is empty or a player wears the crown
  function seatKing(q) {
    const court = q.court, S = q.built.spots, { x, z, race, title } = q.c;
    if (!court.king?.npc || Date.now() - (court.slainAt || 0) < KING_RETURNS_MS) return;
    const lvl = court.king.level, hp = kingMaxHp(court.king);
    const king = creatures.spawnAt(`king_${race}`, lvl, x + S.king[0], z + S.king[1], { keep: true, site: `castle-${race}`, angry: false, y: q.c.flat + S.king[2], guard: { heading: 0 }, boss: true, title: `${court.king.name}, ${title}`, maxHp: hp, hp });
    king.baseAtk = king.atk; // (what the owner's strength multiplies)
    king.atk = kingAtk(court.king, king.baseAtk); king.def = kingDef(court.king);
    king.onDeath = () => onEvent?.('king-slain', { race, name: q.court.king.name, title: q.c.title });
    q.kingM = king;
  }
  // your family's house (its parents stand at the door), and which cities have their bridges raised
  const homeOf = () => { const f = character.child?.family || character.family; return f ? { city: f.city, house: f.house, race: f.race, dead: [0, 1].filter((j) => !parentAlive(game?.character || character, j)) } : null; };
  let cityRaised = {}, gatesSet = {};
  let raids = null; // (made once the monsters are)
  // (a monster attack on a city raises its bridges too, while it lasts: see raids.js)
  function setCityGates(raised = gatesSet) {
    gatesSet = { ...raised };
    cityRaised = { ...gatesSet, ...(raids?.raisedCities() || {}) };
    for (const s of sites) if (s.built?.setRaised) s.built.setRaised(!!cityRaised[s.place.id], colliders);
  }
  // who owns the houses for sale in each great city: { city: { house: owner } }
  let cityHomes = {};
  function setHomes(list = []) {
    cityHomes = {};
    for (const h of list) (cityHomes[h.city] ||= {})[h.house] = h.owner;
    for (const s of sites) if (s.place.city && s.built?.setOwners) s.built.setOwners(cityHomes[s.place.id] || {});
  }
  const builtCities = () => sites.filter((s) => s.place.city && s.built?.npcs);
  // the Colosseum of the great city built round you (see colosseum.js), and where it stands (arena.mjs)
  const colosseumHere = () => sites.find((s) => s.built?.colosseum)?.built.colosseum || null;
  const onSand = () => { const c = colosseumHere(); return !!c && onFloor(pos.x, pos.z, c.place); };
  let arenaLock = false; // in a fight: kept on the sand
  // the cards of new Ceremonies, hanging in the sky over each city's shrine (the latest one per city)
  const skyCards = new Map(); // city id -> { at, card, place }
  let gatherAt = -1;
  function setCeremonies(list = []) {
    const latest = {};
    for (const c of list) if (realmNow() - c.at < CEREMONY_SHOW_MS && (!latest[c.city] || latest[c.city].at < c.at)) latest[c.city] = c;
    for (const [city, k] of skyCards) if (!latest[city] || latest[city].at !== k.at) { scene.remove(k.card.group); k.card.dispose(); skyCards.delete(city); }
    for (const [city, c] of Object.entries(latest)) {
      if (skyCards.has(city)) continue;
      const place = placesWithPositions().find((p) => p.id === city);
      if (!place) continue;
      const card = skyCard(c);
      card.group.position.set(place.x, heightAt(place.x, place.z), place.z);
      scene.add(card.group);
      skyCards.set(city, { at: c.at, card, place });
    }
  }
  // whether you stand at the shrine in the middle of a city (where Ceremonies are held)
  const atShrine = () => !inside && !depth && builtCities().some((s) => Math.hypot(pos.x - s.place.x, pos.z - s.place.z) < 8);
  // clicking or tapping a townsperson (within 14 m) talks to them
  const talkV = new THREE.Vector3();
  function talkAt(sx, sy) {
    if (inside || depth || dead) return false;
    const r = canvas.getBoundingClientRect();
    let best = null, bd = 46;
    for (const s of builtCities()) for (const n of s.built.npcs) {
      if (n.away || Math.hypot(n.x - pos.x, n.z - pos.z) > 14) continue;
      talkV.set(n.x, groundAt(n.x, n.z, -Infinity) + 1.1, n.z).project(camera);
      if (talkV.z > 1) continue;
      const d = Math.hypot(r.left + (talkV.x + 1) / 2 * r.width - sx, r.top + (1 - talkV.y) / 2 * r.height - sy);
      if (d < bd) { bd = d; best = n; }
    }
    if (best) talkTo(best);
    return !!best;
  }
  // the house doors near (x, z) that open with a click, a tap or E (a shop's door takes you inside instead)
  function doorsNear(x, z, r) {
    const out = [];
    for (const s of sites) for (const d of s.built?.doors?.near(x, z, r) || []) {
      if ((s.built.shops || []).some((q) => Math.hypot(q.x - d.x, q.z - d.z) < 3.5)) continue;
      out.push({ d, keeper: s.built.doors });
    }
    return out;
  }
  const useDoor = ({ d, keeper }) => keeper.toggle(d, clock.elapsedTime);
  // a click on a house door (with the mouse): open it or shut it
  function clickDoor(sx, sy) {
    if (inside || depth) return false;
    const r = canvas.getBoundingClientRect();
    let best = null, bd = 60;
    for (const it of doorsNear(pos.x, pos.z, 14)) {
      tapV.set(it.d.x, it.d.y, it.d.z).project(camera);
      if (tapV.z > 1) continue;
      const dd = Math.hypot(r.left + (tapV.x + 1) / 2 * r.width - sx, r.top + (1 - tapV.y) / 2 * r.height - sy);
      if (dd < bd) { bd = dd; best = it; }
    }
    if (!best) return false;
    if (Math.hypot(best.d.x - pos.x, best.d.z - pos.z) > 6) { say('Walk a little closer to the door', 'note'); return true; }
    useDoor(best);
    return true;
  }
  // Phones and tablets: tap a door, a counter, a chair, a bed or a chest to use it (instead of E).
  // Each thing you can use is a point on screen; a tap close to one uses it if you are near enough.
  const tapV = new THREE.Vector3();
  function tapUse(sx, sy) {
    if (dead || !game) return false;
    const list = []; // [x, y, z, reach, use]
    const g = (x, z) => groundAt(x, z, pos.y);
    if (inside) {
      const b = inside.built;
      if (b.counter) list.push([b.counter.x, b.counter.y + 1.1, b.counter.z, 2.6, useIndoors]);
      for (const q of b.spots || []) list.push([q.x, q.y + 1, q.z, q.r, useIndoors]);
      for (const r of b.bedrooms || []) list.push([r.bed.x, r.bed.y + 0.3, r.bed.z, 1.9, useIndoors]);
      for (const r of b.rooms || []) if (onFloorOf(r)) list.push([r.door.x, pos.y + 1.2, r.door.z, 2, useIndoors]);
      for (const q of b.seats || []) if (Math.abs(q.y - pos.y) < 1) list.push([q.x, q.y + 0.5, q.z, 2.4, () => sitDown(q)]);
      if (!inHall) list.push([b.exit.x, pos.y + 1.2, b.exit.z, 3, () => leaveBuilding()]);
    } else if (!depth) {
      for (const s of sites) for (const shop of s.built?.shops || []) {
        if (Math.abs(shop.x - pos.x) > 14 || Math.abs(shop.z - pos.z) > 14) continue;
        list.push([shop.x, g(shop.x, shop.z) + 1.4, shop.z, 4.5, () => (shop.building ? enterBuilding(shop) : onEvent?.(shop.id === 'guild' ? 'guild' : 'market', shop.id))]);
      }
      for (const it of doorsNear(pos.x, pos.z, 14)) list.push([it.d.x, it.d.y, it.d.z, 6, () => useDoor(it)]);
      legends?.tapTargets(list, (L) => onEvent?.('legend', L));
      surgeon?.tapTargets(list, (S) => onEvent?.('surgeon', S));
    }
    if (!inside) for (const m of creatures?.list || []) if (canHarvest(m) && !m.kind.animal && Math.hypot(m.x - pos.x, m.z - pos.z) < 12) list.push([m.x, m.y + 0.3, m.z, 2.6, () => harvestBody(m)]);
    if (swimming) { const c = seaCities.traderNear(pos.x, pos.y, pos.z); if (c) { const tr = seaCities.trader(c); list.push([tr.x, tr.y, tr.z, 5, () => onEvent?.('market', 'merfolk')]); } }
    if (!inside && !depth) { husbandry?.tapTargets(list); crops?.tapTargets(list); const mt = riding?.mount(); if (mt && !mt.riding) list.push([mt.x, g(mt.x, mt.z) + 1.3, mt.z, 3.2, () => riding.press(mt.item)]); hatchery?.tapTargets(list); harbours.tapTargets(list, (harbour, who) => onEvent?.('harbour', { harbour, who })); const bo = !sailing?.aboard && sailing?.out(); if (bo) list.push([bo.x, 1.2, bo.z, BOATS[bo.id].len / 2 + 2, () => interact()]); const worn = creatures?.downedNear(pos.x, pos.z, 40); if (worn && !riding?.riding) list.push([worn.x, worn.y + 2, worn.z, worn.radius + 2, () => (Math.hypot(worn.x - pos.x, worn.z - pos.z) - worn.radius < 4 ? tameBeast(worn) : say('Walk up to it to tame it', 'note'))]); }
    for (const e of colliders.near(pos.x, pos.z, 12)) if (e.kind === 'chest') list.push([e.x, (e.y ?? g(e.x, e.z)) + 0.6, e.z, e.r + 1.6, () => openChest(e)]);
    if (!inside && !depth) { const box = storeNear(pos.x, pos.z, 3); if (box) { const p = lastLands.find((q) => (q.pieces || []).includes(box.piece)); list.push([(box.piece.x + 0.5) * CELL, storeyY(p.flat, box.piece.l) + 0.5, (box.piece.z + 0.5) * CELL, 2.4, () => onEvent?.('storechest', box)]); } }
    const r = canvas.getBoundingClientRect();
    let best = null, bd = 70;
    for (const it of list) {
      tapV.set(it[0], it[1], it[2]).project(camera);
      if (tapV.z > 1) continue;
      const d = Math.hypot(r.left + (tapV.x + 1) / 2 * r.width - sx, r.top + (1 - tapV.y) / 2 * r.height - sy);
      if (d < bd) { bd = d; best = it; }
    }
    if (!best) return false;
    if (Math.hypot(best[0] - pos.x, best[2] - pos.z) > best[3]) { say('Walk a little closer, then tap it', 'note'); return true; }
    if (sitting && best[4] !== useIndoors) standUp();
    best[4]();
    return true;
  }
  function talkTo(n) { n.talkUntil = clock.elapsedTime + 6; onEvent?.('npc', n); }
  let touched = null; // the townsperson you last walked into (they talk once, until you step away)
  // townsfolk close enough to talk to
  function npcNear(x, z, r = 2.4) {
    for (const s of builtCities()) for (const n of s.built.npcs) if (!n.away && Math.abs(n.x - x) < r && Math.abs(n.z - z) < r && (n.x - x) ** 2 + (n.z - z) ** 2 < r * r) return n;
    return null;
  }
  // Something solid (a wall, a column, a post) in the way of a body of radius r at (x, z)
  // (things up on an upper storey and low steps don't count)
  // Gives back what is in the way (or null). With `y` (the feet's height) something standing on
  // raised ground, like a farm's fence on its levelled yard, counts when it is at that height.
  function blockedAt(x, z, r, y) {
    for (const e of colliders.near(x, z, r)) {
      if (e.r <= 0 || e.step || e.camOnly || e.kind === 'chest') continue;
      if (e.y !== undefined && y === undefined) continue;
      if (y !== undefined && !solidAt(e, y, inside || depth ? null : surfaceAt)) continue;
      const dx = e.x - x, dz = e.z - z, min = e.r + r;
      if (dx * dx + dz * dz < min * min) return e;
    }
    return null;
  }
  // A wooden part (a stretch of fence) knocked down: it falls over and stops being solid, and is
  // put back up after a few minutes
  const PART_MENDS = 5 * 60 * 1000;
  function breakPart(part) {
    part.broken = true;
    for (const e of part.solid) { e.r0 = e.r; e.r = 0; }
    for (const o of part.meshes) { o.userData.up ??= { rx: o.rotation.x, rz: o.rotation.z, y: o.position.y }; o.rotation.z += (Math.random() - 0.5) * 2.6; o.rotation.x += (Math.random() - 0.5) * 0.6; o.position.y = Math.min(o.position.y, 0.12); }
    setTimeout(() => {
      part.broken = false; part.hp = part.maxHp;
      for (const e of part.solid) e.r = e.r0 ?? e.r;
      for (const o of part.meshes) { const u = o.userData.up; if (u) { o.rotation.x = u.rx; o.rotation.z = u.rz; o.position.y = u.y; } }
    }, PART_MENDS);
  }
  // People are solid too: you can't walk through townsfolk, your helper, your bodyguard, a monster or a soldier
  function pushOffFolk(p, r) {
    const off = (x, z, rr) => {
      const ox = p.x - x, oz = p.z - z, d = Math.hypot(ox, oz), min = r + rr;
      if (d < min && d > 1e-4) { p.x = x + (ox / d) * min; p.z = z + (oz / d) * min; }
    };
    if (!inside && !depth) for (const s of builtCities()) {
      if (Math.hypot(s.place.x - p.x, s.place.z - p.z) > 400) continue;
      for (const n of s.built.npcs) if (Math.abs(n.x - p.x) < 2 && Math.abs(n.z - p.z) < 2) off(n.x, n.z, n.small ? 0.22 : 0.32);
    }
    if (helper && helper.body.visible !== false) off(helper.x, helper.z, 0.32);
    if (guard && !inside && !depth) off(guard.x, guard.z, 0.34);
    for (const m of creatures?.list || []) if (!m.dead && m.hp > 0 && Math.abs(m.x - p.x) < 6 && Math.abs(m.z - p.z) < 6) off(m.x, m.z, m.radius * 0.8);
    // a town's soldiers out against a Gate's break, and a caravan's guards (breakmarch.js, caravans.js)
    if (!inside && !depth) { breakMarch?.solid(p, off); caravans?.solid(p, off); }
    // other players close by: you bump into them instead of walking through
    for (const b of others?.near(p.x, p.z, 2) || []) if (Math.abs(b.y - pos.y) < 1.6) off(b.x, b.z, 0.34);
  }
  // a helper or bodyguard: kept out of walls and out of you (tried in steps, so it slides along)
  function stepFollower(f, nx, nz) {
    const t = { x: nx, z: nz };
    colliders.push(t, 0.32);
    const ox = t.x - pos.x, oz = t.z - pos.z, d = Math.hypot(ox, oz), min = bodyR + 0.34;
    if (d < min && d > 1e-4) { t.x = pos.x + (ox / d) * min; t.z = pos.z + (oz / d) * min; }
    if (blockedAt(t.x, t.z, 0.25)) {
      if (!blockedAt(t.x, f.z, 0.25)) t.z = f.z;
      else if (!blockedAt(f.x, t.z, 0.25)) t.x = f.x;
      else return;
    }
    f.x = t.x; f.z = t.z;
  }
  // the school whose Academy's training floor you stand on (inside, by its teacher), or null
  function trainingAt() {
    const tr = inside?.built.training;
    if (tr && Math.hypot(tr.x - pos.x, tr.z - pos.z) < tr.r) return inside.shop.school;
    return null;
  }
  const seaCities = createSeaCities(scene); // the Merfolk's cities on the sea bed (seacity.js)
  // beside a city's Pearl Trader: say once how to trade
  let traderSaid = 0;
  function traderHint(t) {
    if (!swimming || t - traderSaid < 30 || !seaCities.traderNear(pos.x, pos.y, pos.z)) return;
    traderSaid = t;
    say(`The Pearl Trader greets you. Press ${keyName(codeFor('interact'))} to trade`, 'note');
  }
  // A city takes seconds to build, so it is started while you are still CITY_EARLY m off and built a
  // few milliseconds a frame (stepCityJobs) until it is done. Whatever is left when you come within
  // 1000 m (a fast flight, a portal) is finished at once. Turn back and the unfinished city is dropped.
  const CITY_EARLY = 1600, CITY_JOB_MS = 4;
  function stepCityJobs() {
    const s = sites.find((q) => q.job);
    if (!s) return;
    const t0 = performance.now();
    let r;
    do r = s.job.next(); while (!r.done && performance.now() - t0 < CITY_JOB_MS);
    if (r.done) { s.ready = r.value; s.job = null; }
  }
  // `early`: from the walk (every half second), when a far city may be started a step at a time
  function updateSites(x, z, early = false) {
    seaCities.update(x, z, creatures);
    updatePortals(x, z);
    updateCastles(x, z);
    updateWonders(x, z);
    updateGarrisons(x, z);
    updateStrongholds(x, z);
    for (const s of sites) {
      const d = Math.hypot(x - s.place.x, z - s.place.z);
      if (s.place.city && !s.built) {
        if (d > CITY_EARLY + 200) { s.job = s.ready = null; continue; }
        if (d >= 1000) { if (early && !s.job && !s.ready && d < CITY_EARLY) s.job = buildCitySteps(s.place, { home: homeOf() }); continue; }
      }
      if (d < 1000 && !s.built) {
        s.built = s.place.cave ? buildCave(s.place) : s.place.city ? s.ready || finish(s.job || buildCitySteps(s.place, { home: homeOf() })) : s.place.village ? buildVillage(s.place) : buildHomeTown(s.place);
        s.job = s.ready = null;
        s.built.group.name ||= s.place.id || 'place';
        if (!s.place.cave) addCamBlocks(s.built.group); // (a cave mouth's rock has its own camera rules)
        scene.add(s.built.group);
        if (s.built.solid) colliders.add(s.built.solid);
        if (cityRaised[s.place.id]) s.built.setRaised?.(true, colliders);
        if (s.place.city) s.built.setOwners?.(cityHomes[s.place.id] || {});
        if (s.place.cave) postGuards(s);
      } else if (d > 1400 && s.built) {
        s.built.setRaised?.(false, colliders);
        scene.remove(s.built.group);
        if (s.built.solid) colliders.remove(s.built.solid);
        if (s.place.cave) creatures?.removeWhere((m) => m.site === s.place.id);
        s.built = null;
      }
    }
  }
  const insideCave = (x, z) => sites.some((s) => s.built?.inside?.(x, z));
  // ---------- discovery (data/discovery.mjs) ----------
  // The map fills in as you go: a continent when you first set foot on it, an uncharted land when
  // you come within sight of its shore, and a cave, tower or camp when you come right up to it.
  let charts = {}; // what the uncharted lands were named, and whose they are (see setCharts)
  let hiddenPlaces = null, towns = null, lastDiscover = 0, surveyLeft = -1; // (seconds still to stay on an uncharted land, or -1)
  // what the place line says about the island you stand on: why it can or can't be claimed, and how long is left
  function isleHint(s) {
    if (!s.isle || s.coast <= 0) return '';
    const w = wildLand(s.isle), chart = charts[s.isle];
    if (w.known) return ' · charted long ago: land here is bought, not claimed';
    if (chart) return chart.owner ? ` · the nation of ${chart.owner}` : ` · charted by ${chart.by}`;
    if (surveyLeft > 0) return ` · stay alive here ${Math.ceil(surveyLeft / 60)} more min to chart it`;
    return mayChart(game?.character?.found, w) ? ' · ready to chart: open your map to name and claim it' : '';
  }
  function discover() {
    const s = sample(pos.x, pos.z, tmpS);
    if (!game) return s;
    const now = performance.now(), secs = Math.min(5, (now - lastDiscover) / 1000); // (real time, so a slow frame rate doesn't slow the survey; a long pause counts as 5 s)
    lastDiscover = now;
    surveyLeft = -1;
    if (s.isle) {
      if (!wildLand(s.isle).known) {
        if (s.coast > -SIGHT && game.findIsle(s.isle)) onEvent?.('found-isle', s.isle);
        // standing on it, alive: the survey a land needs before it can be charted
        if (s.coast > 0 && s.h > s.water && !dead) surveyLeft = game.surveyIsle(s.isle, secs);
        if (surveyLeft === 0) onEvent?.('surveyed-isle', s.isle);
      }
    } else if (s.region && s.coast > 0 && game.findLand(s.region)) say(`You have reached ${regionName(s.region)}. It is on your map now.`, 'note');
    // a town's name goes on your map when you get there
    towns ||= placesWithPositions().filter((p) => !p.cave).map((p) => ({ id: p.id, x: p.x, z: p.z, name: p.name, near: townNear(p) }));
    for (const p of towns) if (Math.abs(p.x - pos.x) < p.near && Math.abs(p.z - pos.z) < p.near && Math.hypot(p.x - pos.x, p.z - pos.z) < p.near && game.findTown(p.id)) say(`You have reached ${p.name}. Its name is on your map now.`, 'note');
    hiddenPlaces ||= [...allCaves().map((c) => ({ id: c.id, x: c.place.x, z: c.place.z, name: c.name, den: isDen(c) })), ...allSites().map((q) => ({ id: q.id, name: q.name, site: q })), ...allSeaCities().map((c) => ({ id: c.id, x: c.x, z: c.z, name: c.name, sea: true }))];
    for (const m of hiddenPlaces) {
      const at = m.site || m; // (a camp moves when it is beaten)
      const near = m.sea ? CITY_NEAR : SITE_NEAR;
      if (Math.abs(at.x - pos.x) > near || Math.abs(at.z - pos.z) > near || (m.site && campAway(m.site))) continue;
      if (game.findSite(m.id)) say(m.sea ? `Lights under the waves: you found ${m.name}, a city of the Tidekin. The Guild's Cartographer can draw it on your map.` : m.den ? `You found a den: ${m.name}. Beat it and it is marked on your map.` : `You found ${m.name}. The Guild's Cartographer can draw it on your map.`, 'note');
    }
    return s;
  }
  // Goblin dens keep guards at the door while their boss is home
  function postGuards(s) {
    const cave = caveById(s.place.id);
    const kind = cave && THEMES[cave.theme].guards;
    if (!kind || !creatures || !game?.bossHome(cave.id)) return;
    const lvl = caveLevel(cave);
    s.built.guardSpots.forEach((g, i) => {
      if (i === 2 && Math.random() < 0.5) return;
      creatures.spawnAt(kind, lvl + Math.round(Math.random() * 2 - 1), g.x, g.z, { guard: { heading: g.heading }, keep: true, site: s.place.id, angry: true, title: `${KINDS[kind].name} Guard` });
    });
  }

  // Land plots: the buying grid and owned land
  const plots = createPlots(scene);
  let prepared = new Set();

  // Other players close by (the game reports where you are and hears who is near: see main.js)
  const others = createOthers(scene, {
    // another player's swing, skill or spell, acted out on their body
    pose(o, a) {
      const rig = o.body.userData.rig, h = o.body.userData.height || 1.8;
      if (!rig?.root) return;
      if (a.kind === 'swing') {
        const k = Math.min(1, a.t / a.dur);
        poseAttack(rig, k, a.armed, a.bow, a.blade, h);
        // their blade's streak too (a few streaks are shared out between the players swinging)
        if (a.armed && !a.bow && k > 0.2 && k < 0.85) {
          if (!a.trail) { a.trail = otherTrails.length < 3 ? otherTrails[otherTrails.push(createSwingTrail(scene)) - 1] : otherTrails[(trailTurn = (trailTurn + 1) % 3)]; }
          a.trail.sample(weaponIn(rig));
        }
      }
      else if (a.kind === 'roll') { const b = o.body; poseRoll(b, b.position.x, b.position.y, b.position.z, b.rotation.y, Math.min(1, a.t / a.dur)); }
      else try { poseSkill(rig, a, { bodyH: h, avatar: o.body, heading: o.body.rotation.y }); } catch (e) { a.t = a.dur; } // (never stops your game)
    },
  });

  // Your character, wearing your gear
  let avatar = buildCharacter({ race: character.race, form: character.form, stage: character.stage || 0, look: { ...character.look, ...awakenLook(character) }, age: ageOf(character) });
  if (game) wearGear(avatar, game.worn());
  // Awakening rings (model.js awakenFx) can be hidden on your own body in Settings; others still see them
  let awakenRings = view?.awakenRings !== 'off';
  const showRings = () => { const fx = avatar.userData.rig?.awakenFx; if (fx) fx.visible = awakenRings; };
  showRings();
  scene.add(avatar);
  const loc = character.location || {};
  const pos = new THREE.Vector3(loc.x ?? 0, 0, loc.z ?? 6);
  let heading = loc.heading ?? Math.PI;
  let velY = 0;
  let airborne = false;
  let gadgets = null; // hover jets, fighting drone, scanner, repair kit, recall beacon (gadgets.js; made once the foes are known)
  let fallFrom = 0; // the height a fall started from
  let depth = null; // { cave, built, back, leftExit } while you're underground
  // A monster's tag shows only when it is in plain sight. Underground: close, and never through
  // rock, round a bend or past a cracked wall, so tags can't give away which tunnel is the true way.
  // Above ground: no hill and no wall, roof or tower between the camera and it. (Tags are drawn over
  // everything, so without this they showed through walls.) Checked a few times a second per
  // monster, not every frame.
  const CAVE_TAG_RANGE = 28;
  const tagSight = new WeakMap(); // sprite -> { at, ok }
  const sightDir = new THREE.Vector3(), sightTo = new THREE.Vector3();
  // nothing solid on the line from the camera to `at` (hills, and the big pieces of buildings)
  function inSight(at) {
    const c = camera.position, len = c.distanceTo(at);
    if (len < 1) return true;
    for (let i = 1; i < 8; i++) {
      sightTo.lerpVectors(c, at, i / 8);
      if (surfaceAt(sightTo.x, sightTo.z) > sightTo.y + 0.3) return false;
    }
    sightDir.subVectors(at, c).divideScalar(len);
    return castCam(c, sightDir, len) >= len - 0.6;
  }
  function seenTags(list, t) {
    const out = [];
    for (const g of list) {
      const p = g.sprite.position;
      if (depth && Math.hypot(p.x - pos.x, p.z - pos.z) > CAVE_TAG_RANGE) continue;
      let c = tagSight.get(g.sprite);
      if (!c) tagSight.set(g.sprite, (c = { at: t - Math.random() * 0.25, ok: false, first: true })); // (spread out over the frames)
      if (c.first || t - c.at > 0.25) {
        c.at = t; c.first = false;
        c.ok = depth ? depth.built.sees(pos.x, pos.z, p.x, p.z) : inside ? true : inSight(p);
      }
      if (c.ok) out.push(g);
      else g.sprite.visible = false, hiddenTags.push(g.sprite); // (back on after the frame: the game owns `visible`)
    }
    return out;
  }
  const hiddenTags = [];
  let inside = null; // { built, back, shop, leftExit } while you're inside a building
  const FALL_SAFE = 4; // metres you can drop without getting hurt
  let creatures = null; // made below; caves built before then get their guards later
  let corePw = null; // the main power's moves in the world (world/corepowers.js), made with the monsters
  // in the tower's doorway or its Lobby (not over its roofs)
  const inLobby = () => !!ascent?.built && !depth && !inside && pos.y < ascent.built.F + HALL_H && inTower(pos.x, pos.z);
  let ascent = null; // the Tower of Ascent (ascent.js), made once the monsters are
  let legends = null; // the Living Legends' workshops (legends.js)
  let surgeon = null; // the Core Surgeon's clinic (coresurgeon.js)
  let husbandry = null; // hunting, cooking and the farms (made below, with the creatures)
  let crops = null, riding = null, hatchery = null, livestock = null; // growing your own, and your horse (made with husbandry)
  let oil = null; // oil seeps, the Oil Companies' derricks and your test pits (see oil.js)
  let harbours = null, sailing = null; // the harbours on every coast, and your boat (see harbour.js, boats.js)
  let bridges = null; // the bridges across the canyons (see bridges.js)
  let myFarmPlots = []; // your own plots set to Farm, where you can dig beds
  let runningNow = false; // (the run key held, for the animals to notice)
  applyQuality(quality);
  updateSites(pos.x, pos.z);
  land.update(pos.x, pos.z, Infinity); // build the land around you before the clouds part

  // The ground under a point, counting the shrine platforms
  const solidTops = new Map(); // cell (see topsKey) -> heights of the foundations and floors built there
  const topsKey = (cx, cz) => (cx + 1048576) * 2097152 + cz + 1048576; // (a number: asked for every step of every body, a text key made rubbish)
  function groundAt(x, z, fromY = pos?.y ?? -Infinity) {
    // underground, the cave floor is exact; up top, the ground as drawn (see surfaceAt)
    let g = inside?.built.standAt ? inside.built.standAt(x, z, fromY) : depth || inside ? heightAt(x, z) : surfaceAt(x, z);
    // (the dais stands on the ground under the waystone as it is drawn: in a great city that is the
    // plaza on Castle Hill, about 18 m above the place's average height, so place.y left you in it)
    for (const s of sites) {
      if (!s.built || s.place.cave) continue;
      const d = Math.sqrt((x - s.place.x) ** 2 + (z - s.place.z) ** 2);
      if (d < 8.3) g = Math.max(g, (s.baseY ??= heightAt(s.place.x, s.place.z)) + (d < 7.3 ? 0.45 : 0.2));
    }
    // a portal stone's round dais, 15 cm above the hall's floor
    for (const q of portals) if (q.built && (x - q.p.x) ** 2 + (z - q.p.z) ** 2 < 4.4 * 4.4) g = Math.max(g, q.built.group.position.y + 0.15);
    // built foundations and floors are solid: you stand on the highest one you can step up to
    if (!depth && !inside) {
      const tops = solidTops.size ? solidTops.get(topsKey(Math.floor(x / CELL), Math.floor(z / CELL))) : undefined;
      if (tops) {
        const reach = Math.max(g, fromY) + 0.8;
        for (const t of tops) if (t <= reach && t > g) g = t;
      }
      // low solid things you can climb onto (logs, steps), and platforms such as a city's bridges
      for (const e of colliders.near(x, z, 1)) {
        if (!e.step || (e.x - x) ** 2 + (e.z - z) ** 2 > (e.r + 0.1) ** 2) continue;
        const top = e.y + e.height;
        if (top > g && top <= Math.max(g, fromY) + 0.8) g = top;
      }
      for (const s of sites) { const top = s.built?.deckAt?.(x, z); if (top !== undefined && top > g && top <= Math.max(g, fromY) + 0.8) g = top; }
      // a harbour's quay, piers and slipway
      const quay = harbours?.deckAt(x, z);
      if (quay !== undefined && quay > g && quay <= Math.max(g, fromY) + 0.8) g = quay;
      // a bridge's deck (a little more step up onto its ends, where a canyon's rim is rough)
      const deck = bridges?.deckAt(x, z);
      if (deck !== undefined && deck > g && deck <= Math.max(g, fromY) + 1.2) g = deck;
      // the floors, galleries, stairs and wall walks of the Monster Kings' castles
      for (const q of castles) { const top = q.built?.floorAt?.(x, z, Math.max(g, fromY) + 0.8); if (top > g) g = top; }
      // the floors and stairs of the Monster Towers
      for (const q of holds) { const top = q.built?.floorAt?.(x, z, Math.max(g, fromY) + 0.8); if (top > g) g = top; }
      const top = ascent?.built?.floorAt(x, z, Math.max(g, fromY) + 0.8); // (the Tower of Ascent's)
      if (top > g) g = top;
    }
    return g;
  }
  // The storeyed buildings (the Kings' castles, the Monster Towers): is there a stair or a floor
  // slab between the feet and the head of a body standing at (x, y, z)? And the underside of the
  // lowest one over its head (see solidfloors.js)
  const TALL = 2.2; // (how much of a body is checked: a rider's, or a big monster's, lower part)
  // (r: anywhere under a body that wide, not just its middle, so you can't stand half inside a stair)
  function stoneAt(x, z, y, r = 0) {
    if (r) return stoneAt(x, z, y) || stoneAt(x + r, z, y) || stoneAt(x - r, z, y) || stoneAt(x, z + r, y) || stoneAt(x, z - r, y);
    for (const q of castles) if (q.built?.blockAt(x, z, y, y + TALL)) return true;
    for (const q of holds) if (q.built?.blockAt?.(x, z, y, y + TALL)) return true;
    if (ascent?.built?.blockAt(x, z, y, y + TALL)) return true;
    // a harbour's quay face, piers and jetty, and the hulls of boats (yours when you are not aboard
    // her, those at a harbour's moorings, and other players')
    if (harbours?.blockAt(x, z, y, y + TALL)) return true;
    return hullAt(x, z, y);
  }
  function hullAt(x, z, y) {
    const mine = sailing && !sailing.aboard ? sailing.hull() : null;
    if (mine && hullBlocks(mine, x, z, y, y + TALL)) return true;
    for (const b of harbours?.hulls() || []) if (hullBlocks(b, x, z, y, y + TALL)) return true;
    return others.someBoat((b) => hullBlocks(b, x, z, y, y + TALL));
  }
  function ceilingOver(x, z, y) {
    let c = Infinity;
    for (const q of castles) if (q.built) c = Math.min(c, q.built.ceilAt(x, z, y + TALL));
    for (const q of holds) if (q.built?.ceilAt) c = Math.min(c, q.built.ceilAt(x, z, y + TALL));
    if (ascent?.built) c = Math.min(c, ascent.built.ceilAt(x, z, y + TALL));
    return c;
  }
  // nothing rises through a floor or a stair over its head: the height `y` you may climb to from `from`
  const underCeiling = (y, from) => (y > from ? Math.min(y, Math.max(from, ceilingOver(pos.x, pos.z, from) - TALL)) : y);
  // back where you left off: on the stair, floor or wall walk you stood on, not the ground under it
  // (see arrive below for the rest)
  let arrival = Number.isFinite(loc.y) && Number.isFinite(loc.x) ? { x: pos.x, z: pos.z, y: loc.y, at: performance.now() } : null;
  pos.y = groundAt(pos.x, pos.z, arrival ? arrival.y : -Infinity);
  let area = '';
  let atCave = null; // the cave you're standing in up top
  let lastArea = -10;

  // (worked out as you go: points put into agility count at once, not after a reload)
  const agiSpeed = () => 1 + Math.min((game?.character || character).stats.agi * 0.003, 0.6);
  // tall bodies take longer strides; a short one (a dwarf, a child) is never slower for it, so
  // agility decides who is faster (a dwarf with 37 AGI was slower than a human with 17)
  const bodyPace = () => Math.max(1, Math.sqrt(bodyH / 1.8));
  let bodyH = avatar.userData.height;
  let bodyR = Math.max(0.25, Math.min(bodyH * 0.18, 0.9));
  // A monster player switching between monster and humanoid form: a new body in the same spot
  function rebuildAvatar() {
    const was = avatar;
    avatar = buildCharacter({ race: character.race, form: character.form, stage: character.stage || 0, look: { ...character.look, ...awakenLook(character) }, age: ageOf(character) });
    if (game) { wearGear(avatar, game.worn()); showWeapon(); }
    showRings();
    avatar.position.copy(was.position);
    avatar.rotation.copy(was.rotation);
    scene.remove(was);
    scene.add(avatar);
    bodyH = avatar.userData.height;
    bodyR = Math.max(0.25, Math.min(bodyH * 0.18, 0.9));
    // (what was in your hands goes into the new body's hands)
    attachTorch();
    if (heldFood) holdFood(heldFood);
  }

  // Camera orbit
  let yaw = heading + Math.PI;
  let pitch = view?.pitch ?? 0.32;
  let dist = view?.dist ?? THREE.MathUtils.clamp(bodyH * 2.6 + 2, 3, 16);
  let camDist = dist;
  let camFootY = 0; // (the height the camera takes your feet to be at: eased over steps)
  // 'free': you turn the camera yourself and move relative to it. 'follow': it stays behind your body.
  let cameraMode = view?.camera === 'follow' ? 'follow' : 'free';
  // Free camera while the mouse isn't captured (Free Move mouse, or a touch screen): as you walk,
  // the camera swings round behind you on its own, unless the player turned that off in Settings
  let camFollow = view?.camFollow !== 'off';
  // Controls → Sensitivity: how fast the mouse, a finger and the keys turn the camera, upside-down
  // looking, how fast the wheel zooms, how fast a gamepad's stick turns, and how wide the camera
  // sees (field of view, in degrees) (and the fight's feel: screen shake, the status card fading out of a fight, tap twice to roll, the red edge when hurt,
  // and what tapping forward twice does: 'walk' auto-walk, 'roll' a dodge roll forward, 'off' nothing)
  const feel = { mouse: 1, touch: 1, invertY: false, zoom: 1, turn: 1, pad: 1, fov: 60, shake: true, hudFade: true, staminaFade: true, tapDodge: true, hurtGlow: true, tapForward: 'walk' };
  // (hudFade and staminaFade are set in Settings: does the status panel / stamina bar fade when not needed)
  function setFeel(f = {}) {
    const n = (v, lo, hi, d) => (Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Number(v))) : d);
    feel.mouse = n(f.mouse, 0.1, 4, 1); feel.touch = n(f.touch, 0.1, 4, 1); feel.zoom = n(f.zoom, 0.2, 4, 1);
    feel.turn = n(f.turn, 0.3, 3, 1); feel.pad = n(f.pad, 0.1, 4, 1); feel.fov = n(f.fov, 45, 100, 60); feel.invertY = !!f.invertY;
    feel.shake = f.shake !== false; feel.hudFade = f.hudFade !== false; feel.staminaFade = f.staminaFade !== false; feel.tapDodge = f.tapDodge !== false; feel.hurtGlow = f.hurtGlow !== false;
    feel.tapForward = f.tapForward === 'roll' || f.tapForward === 'off' ? f.tapForward : 'walk';
    if (camera.fov !== feel.fov) { camera.fov = feel.fov; camera.updateProjectionMatrix(); }
  }
  setFeel(view?.feel);
  let lookEnded = -10; // when you last let go after dragging the camera round
  // 'third': the camera is behind you. 'first': you see through your character's eyes (head hidden,
  // arms and weapon still there). Scrolling all the way in goes to first person, scrolling out comes back.
  let viewMode = view?.view === 'first' ? 'first' : 'third';
  const firstNow = () => viewMode === 'first' && !dead && !sleeping;
  // (in third person you can tilt below level too: the camera drops to the ground behind you and
  // looks up, to see the sky or a dragon overhead)
  // (flying, on a dragon or with Fly, it tilts down further: almost straight down at the land below you)
  const pitchLo = () => (firstNow() ? -1.35 : -0.95), pitchHi = () => (firstNow() ? 1.35 : aloftMe() ? 1.45 : 1.2);
  function setView(mode, tell) {
    viewMode = mode === 'first' ? 'first' : 'third';
    if (viewMode === 'third') { pitch = THREE.MathUtils.clamp(pitch, pitchLo(), 1.2); dist = Math.max(dist, 3); camDist = Math.min(camDist, 1.2); }
    if (tell) onView?.(viewMode);
  }

  // ---------- floating text (damage numbers, pickups) ----------
  const floatLayer = document.createElement('div');
  floatLayer.className = 'floaters';
  canvas.parentElement.appendChild(floatLayer);
  const floaters = [];
  // The words are drawn over the picture, so the land can't hide them: a blow far off, or behind a
  // hill, would print a number over empty grass. Only what you could see happen gets its words.
  const FLOAT_FAR = 90;
  function seenFrom(at) {
    const c = camera.position, d = c.distanceTo(at);
    if (d > FLOAT_FAR) return false;
    if (d < 4 || inside) return true;
    return depth ? depth.built.sees(pos.x, pos.z, at.x, at.z) : inSight(at); // (no hill, wall or rock in the way)
  }
  // big numbers short and readable: 2201970 is 2.2M, 48250 is 48.3K
  const shortNum = (n) => (n >= 1e9 ? `${+(n / 1e9).toFixed(1)}B` : n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : `${+(n / 1e3).toFixed(1)}K`);
  function floatText(text, at, kind = '') {
    if (!seenFrom(at)) return;
    const el = document.createElement('div');
    el.className = `floater ${kind}`;
    el.textContent = String(text).replace(/\d{5,}/g, (d) => shortNum(+d));
    floatLayer.appendChild(el);
    // (numbers pop in and drift a little to one side, so several blows don't print over each other)
    const num = kind === 'dmg' || kind === 'crit' || kind === 'hurt';
    floaters.push({ el, at: at.clone(), t: 0, dx: num ? (Math.random() - 0.5) * 50 : 0, pop: num ? (kind === 'crit' ? 0.8 : 0.35) : 0 });
  }
  const fight = createCombatFeel({ scene, layer: canvas.parentElement, feel, rich: richFx });
  // ---------- guard, flinching, swing trails (characters/fightmotion.js) ----------
  // guardUp 0..1 how far your guard is raised; it is up (blows meet it) past GUARD_AT
  const GUARD_AT = 0.6;
  let guardUp = 0, guardFrom = -9, parryOk = true, guardWas = false, guardRecoil = -1, guardBrokenTill = -9, guardWith = 'fists';
  let flinchT = -1, flinchS = 1, flinchSide = 0; // (you were struck: your body jolts back)
  const swingTrail = createSwingTrail(scene);
  const otherTrails = []; let trailTurn = 0; // (a few for other players' swings, handed out in turn)
  function flinch(s = 1, from = null) {
    flinchT = 0; flinchS = s;
    flinchSide = from ? Math.max(-1, Math.min(1, Math.sin(Math.atan2(from.x - pos.x, from.z - pos.z) - heading))) : 0;
    share({ k: 'flinch', s: Math.round(s * 10) / 10 });
  }
  // A blow from `m` meets your guard: what share of it still gets through (1 none stopped, 0 all).
  // `breath`: a great beast's breath (only a shield stops some of it). `heavy`: a world boss's slam
  // (it can't be parried). A guard raised just before the blow lands parries it.
  function guardTake(m, breath = null, heavy = false) {
    if (guardUp < GUARD_AT || !game || dead) return 1;
    if (!guardFaces(heading, pos.x, pos.z, m.x, m.z)) return 1; // (from behind or the side)
    const t = clock.elapsedTime, G = GUARD[guardWith];
    const at = guardPoint(), kind = guardWith === 'fists' ? 'blunt' : 'blade';
    if (!breath && !heavy && parryOk && !m.kind?.beast && t - guardFrom <= PARRY_WINDOW) {
      // a parry: the blow is turned aside, and the foe staggers back off balance
      fight.sparks(at.x, at.y, at.z, kind, 26);
      fight.hitStop(0.09); fight.shake(0.16);
      floatText('Parried!', pos.clone().add(new THREE.Vector3(0, bodyH + 0.1, 0)), 'crit');
      m.stun = Math.max(m.stun || 0, 1.1);
      creatures.stagger?.(m, 1.7);
      guardRecoil = 0;
      share({ k: 'parry', at: vec(at) });
      return 0;
    }
    const stops = breath ? G.breath : G.stops * (heavy ? 0.6 : 1);
    if (stops <= 0) return 1;
    if (!fight.useStamina(G.cost * (breath || heavy ? 1.5 : 1), t)) {
      // no strength left to hold it: the guard is knocked aside and the blow lands in full
      guardBrokenTill = t + GUARD_BROKEN; guardUp = 0;
      fight.sparks(at.x, at.y, at.z, kind, 14);
      floatText('Guard broken!', pos.clone().add(new THREE.Vector3(0, bodyH + 0.1, 0)), 'hurt');
      return 1;
    }
    fight.sparks(at.x, at.y, at.z, kind, guardWith === 'shield' ? 16 : 12);
    fight.shake(0.1);
    guardRecoil = 0;
    return 1 - stops;
  }
  // where a blow meets your guard: the shield, the blade's middle, or the fists
  const guardAt = new THREE.Vector3();
  function guardPoint() {
    const rig = avatar.userData.rig;
    const o = guardWith === 'shield' ? rig.fit?.arms?.[1]?.fore?.on : guardWith === 'weapon' ? weaponIn(rig) : rig.arms?.[0]?.hand;
    if (o) { o.updateWorldMatrix(true, false); return o.getWorldPosition(guardAt); }
    return guardAt.set(pos.x + Math.sin(heading) * 0.4, pos.y + bodyH * 0.7, pos.z + Math.cos(heading) * 0.4);
  }
  const canGuard = () => !!game && !dead && !windowOpen?.() && !riding?.riding && !sailing?.aboard && !swimming && !climbing && !sitting && !sleeping && !inBed && rollT < 0 && attackT < 0 && !feat && !slide && !skillPose && collapsed <= 0;
  const hpMax = () => game.stats().hp; // (asked for only when your health changes, or twice a second)
  // messages to you go to the readable stack at the top of the screen (notices.js), not floating off your head
  const say = (text, kind = 'note') => sharedNotices(canvas.parentElement).say(text, kind);

  // ---------- day and night ----------
  // A day of the realm is DAY_MINUTES real minutes (data/clock.mjs). The sun crosses the sky, low and
  // golden at dawn and dusk; at night a bright moon lights the land, enough to see the paths and creatures by. A mist lies low at dawn.
  let night = false, daylight = 1, warm = 0, mist = 0, mistGround = null, timeShift = 0;
  const SUN_COLOR = new THREE.Color('#fff0d0'), LOW_SUN = new THREE.Color('#ff9a55'), MOON_COLOR = new THREE.Color('#a4b8ec');
  const HEMI_SKY = [new THREE.Color('#9db0e6'), new THREE.Color('#dfeaff'), new THREE.Color('#ffc9a0')]; // night, day, dawn and dusk
  const HEMI_GROUND = [new THREE.Color('#56648a'), new THREE.Color('#4a5a30')];
  const GLOW = [new THREE.Color(0.05, 0.07, 0.12), new THREE.Color(0.16, 0.13, 0.08), new THREE.Color(0.6, 0.25, 0.06)]; // moon, high sun, low sun
  const MIST = 0.002; // the thickest the dawn mist gets (per metre, at the ground)
  const lightDir = new THREE.Vector3(), skyLight = new THREE.Vector3(), glow = new THREE.Color();
  const near = (hour, peak, wide) => Math.max(0, 1 - Math.abs(hour - peak) / wide);
  let underNow = false; // is the camera under water? (set each frame, far below)
  // the water surface nearest the camera (a lake it stands over, else the sea), for the light on
  // shallow lake and sea beds (see realism.js); looked up twice a second
  const LAKES = lakesWithLevels();
  const waterNear = (x, z) => { for (const L of LAKES) if (Math.hypot(x - L.x, z - L.z) < L.r * LAKE_DRAWN + 60) return L.level; return SEA_Y; };
  let waterAt = -1, waterY = SEA_Y;
  const skyLook = new THREE.Color(), sunLook = new THREE.Color(), farAhead = new THREE.Vector3();
  // How thick the forest roof is over you (0 open land to 1 deep woods), and how gloomy those woods
  // are (the Dark Forests): looked at twice a second, eased so walking under the trees fades in
  let canopy = 0, canopyDark = 0;
  const NIGHT_CANOPY = 0.85; // extra soft sky light under a full forest roof at midnight
  const LANTERN_WARM = new THREE.Color('#ffcf8a'), LANTERN_MOON = new THREE.Color('#a9bde8');
  const canopyS = {};
  function feelCanopy(x, z) {
    let f = 0, d = 0;
    for (const [dx, dz] of CANOPY_RING) { const s = sample(x + dx, z + dz, canopyS); f += s.forest; d += s.dark || 0; }
    f /= CANOPY_RING.length; d /= CANOPY_RING.length;
    canopy += (Math.min(1, f * 1.1) - canopy) * 0.35;
    canopyDark += (d - canopyDark) * 0.35;
  }
  function applyTime() {
    const gt = gameTime(realmNow() + timeShift);
    night = gt.night;
    daylight = gt.daylight;
    const a = ((gt.hour - 6) / 24) * Math.PI * 2; // sunrise at 6, noon overhead
    sunDir.set(Math.cos(a), Math.sin(a), 0.35).normalize();
    warm = Math.max(0, 1 - Math.abs(sunDir.y) / 0.32); // the sun is near the horizon (above or just below it)
    // the shadow-casting light is the sun by day and the moon (opposite the sun) by night
    skyLight.copy(sunDir).multiplyScalar(sunDir.y > 0 ? 1 : -1);
    lightDir.copy(skyLight);
    lightDir.y = Math.max(lightDir.y, 0.25);
    lightDir.normalize();
    // (as one sets and the other rises the light dims for a moment, so the shadows never jump)
    const up = THREE.MathUtils.smoothstep(Math.abs(sunDir.y), 0, 0.12);
    sun.color.copy(MOON_COLOR).lerp(SUN_COLOR, daylight).lerp(LOW_SUN, warm * daylight * 0.8);
    // (under the weather's clouds the sun is dimmed, and the haze no longer glows toward it)
    const air = weatherFx.look;
    sun.intensity = (0.9 + daylight * 1.9) * (0.2 + 0.8 * up) * (1 - air.dim);
    hemi.color.copy(HEMI_SKY[0]).lerp(HEMI_SKY[1], daylight).lerp(HEMI_SKY[2], warm * 0.5);
    hemi.groundColor.copy(HEMI_GROUND[0]).lerp(HEMI_GROUND[1], daylight);
    // (under a forest's roof the moon's light is shut out by the leaves: at night the sky's soft light
    // comes up under the trees instead, so you see the path and what is near you; the woods stay dark)
    const shade = depth || inside ? 0 : canopy * (1 - daylight) * (1 - canopyDark * 0.3);
    hemi.intensity = hemiBase = (1.6 - daylight * 0.8 + (1 - up) * 0.2 + shade * NIGHT_CANOPY) * (1 - air.dim * 0.45); // (by day the sky's own light does the rest: see sky.js)
    renderer.toneMappingExposure = (0.85 + daylight * 0.15) * (1 - air.dim * 0.4);
    glow.copy(GLOW[0]).lerp(GLOW[1], daylight).lerp(GLOW[2], warm * Math.min(1, daylight * 2 + 0.3)).multiplyScalar(up * (1 - Math.max(air.cloud, air.murk)));
    // the mist: thickest around sunrise, a little at dusk and through the night, nearly gone by day;
    // some days are mistier than others (the same for everyone)
    mist = MIST * (0.55 + 0.45 * Math.abs(Math.sin(gt.day * 12.9898))) * Math.max(0.04, near(gt.hour, 6.2, 2.4), 0.4 * near(gt.hour, 19.5, 2), 0.3 * (1 - daylight));
    scene.fog.color.copy(sky.setTime({ daylight, warm, sun: sunDir, light: skyLight, glow, day: gt.day, air }));
    if (underNow) scene.fog.color.copy(DEEP_BLUE).multiplyScalar(0.3 + daylight * 0.7); // (under water: the blue of the deep)
    // the glow around you at night: warm in the open; under the trees it reaches further and turns
    // to the cool silver of moonlight seeping through the leaves
    lantern.intensity = (1 - daylight) * (6 + shade * 3.5);
    lantern.distance = 14 + shade * 14;
    lantern.color.copy(LANTERN_WARM).lerp(LANTERN_MOON, shade * 0.75);
    if (depth) applyDark();
    else if (inside) applyIndoor();
    else scene.environment = sky.env;
  }
  // (indoors and underground the fill light keeps its plain daytime colours, whatever the hour)
  const plainHemi = () => { hemi.color.copy(HEMI_SKY[1]); hemi.groundColor.copy(HEMI_GROUND[1]); };
  // a soft glow around you at night, so you can still see your feet
  const lantern = new GlowLight('#ffcf8a', 0, 14, 1.6);
  scene.add(lantern);
  applyTime();

  // Torches you place light the area and keep monsters away at night. Other players' torches near
  // you show too (from the server), and light the dark and keep monsters off just the same.
  // All of them are drawn as two instanced meshes (posts and flames): two draw calls however many.
  const TORCHES_SHOWN = 64;
  const torchWood = new THREE.MeshStandardMaterial({ color: '#5a3a22', roughness: 0.9 });
  const torchFlame = new THREE.MeshStandardMaterial({ color: '#ffb347', emissive: '#ff8a1a', emissiveIntensity: 3 });
  const torchPosts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.07, 1.5, 6), torchWood, TORCHES_SHOWN);
  const torchFlames = new THREE.InstancedMesh(new THREE.ConeGeometry(0.12, 0.35, 8), torchFlame, TORCHES_SHOWN);
  for (const m of [torchPosts, torchFlames]) { m.count = 0; m.frustumCulled = false; scene.add(m); }
  const torchLights = [];
  const torchM = new THREE.Matrix4();
  let otherTorches = []; // [[x, z]] the torches other players placed near you
  function drawTorches() {
    torchLights.length = 0;
    const mine = (game?.character.torches || []).map((t) => [t.x, t.z]);
    for (const [x, z] of [...mine, ...otherTorches].slice(0, TORCHES_SHOWN)) {
      const y = heightAt(x, z), i = torchLights.length;
      torchPosts.setMatrixAt(i, torchM.makeTranslation(x, y + 0.75, z));
      torchFlames.setMatrixAt(i, torchM.makeTranslation(x, y + 1.62, z));
      torchLights.push({ x, z, y: y + 1.7 });
    }
    torchPosts.count = torchFlames.count = torchLights.length;
    torchPosts.instanceMatrix.needsUpdate = torchFlames.instanceMatrix.needsUpdate = true;
  }
  // only the nearest few torches get a real light, to keep the frame rate up
  const torchLamps = [0, 1, 2, 3].map(() => { const l = new GlowLight('#ff9a3a', 0, 16, 1.5); scene.add(l); return l; });
  function lightTorches(t) {
    const near = torchLights.map((tl) => ({ tl, d: Math.hypot(tl.x - pos.x, tl.z - pos.z) })).sort((a, b) => a.d - b.d);
    torchLamps.forEach((l, i) => {
      const n = near[i];
      if (!n || n.d > 120) { l.intensity = 0; return; }
      l.position.set(n.tl.x, n.tl.y, n.tl.z);
      l.intensity = (1.2 - daylight * 0.8) * (8 + Math.sin(t * 13 + i) * 1.2);
    });
    // the flames flicker (only those close enough to see)
    let moved = false;
    torchLights.forEach((tl, i) => {
      if (Math.abs(tl.x - pos.x) > 150 || Math.abs(tl.z - pos.z) > 150) return;
      torchM.makeScale(1, 1 + Math.sin(t * 11 + tl.x) * 0.15, 1).setPosition(tl.x, tl.y - 0.08, tl.z);
      torchFlames.setMatrixAt(i, torchM);
      moved = true;
    });
    if (moved) torchFlames.instanceMatrix.needsUpdate = true;
  }
  const TORCH_SAFE = 12;
  // Your tent: a canvas ridge tent on two poles
  const tentGroup = new THREE.Group();
  scene.add(tentGroup);
  const TENT_SAFE = 6, TENT_IN = 2.6;
  function drawTent() {
    for (const o of [...tentGroup.children]) { tentGroup.remove(o); o.geometry?.dispose(); }
    const tn = game?.character.tent;
    if (!tn) return;
    const y = heightAt(tn.x, tn.z);
    const cloth = new THREE.MeshStandardMaterial({ color: '#b89a6a', roughness: 0.95, side: THREE.DoubleSide });
    // a triangular prism: 2.6 m long, 2.2 m wide, 1.7 m high
    const shape = new THREE.Shape([new THREE.Vector2(-1.1, 0), new THREE.Vector2(1.1, 0), new THREE.Vector2(0, 1.7)]);
    const body = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 2.6, bevelEnabled: false }), cloth);
    body.geometry.translate(0, 0, -1.3);
    const dark = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1.1)])),
      new THREE.MeshBasicMaterial({ color: '#1a120a' }));
    dark.position.z = 1.31; // the doorway
    const pole = new THREE.MeshStandardMaterial({ color: '#5a3a22' });
    const poles = [-1.35, 1.35].map((z) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.9, 6), pole); m.position.set(0, 0.95, z); return m; });
    const g = new THREE.Group();
    g.add(body, dark, ...poles);
    g.position.set(tn.x, y, tn.z);
    g.rotation.y = tn.heading || 0;
    body.castShadow = true;
    tentGroup.add(g);
  }
  const nearTent = (x, z, r) => { const tn = game?.character.tent; return !!tn && Math.hypot(tn.x - x, tn.z - z) < r; };
  function pitchTent() {
    if (!game || dead) return;
    if (inside) { say('No room for a tent in here', 'note'); return; }
    const tn = game.character.tent;
    if (tn && nearTent(pos.x, pos.z, TENT_IN + 1)) {
      const r = game.packTent();
      say(r === 'ok' ? 'Tent packed into your bag' : 'Your bag is full', r === 'ok' ? 'note' : 'hurt');
    } else {
      const r = game.pitchTent(pos.x + Math.sin(heading) * 2.5, pos.z + Math.cos(heading) * 2.5, heading + Math.PI);
      say(r === 'ok' ? (tn ? 'Tent moved here. Sleep inside with Z' : 'Tent pitched. Sleep inside with Z') : 'You have no tent. Buy one in the shop, or craft one from 8 logs.', r === 'ok' ? 'note' : 'hurt');
    }
    drawTent();
  }
  drawTent();

  // Somewhere monsters won't come at night: beside a torch, your tent, or a waystone's campfire
  function isSafe(x, z) {
    if (inside) return true;
    if (nearTent(x, z, TENT_SAFE)) return true;
    if (torchLights.some((tl) => Math.hypot(tl.x - x, tl.z - z) < TORCH_SAFE)) return true;
    if (husbandry?.nearCampfire(x, z)) return true;
    return !!safeZoneAt(x, z);
  }

  // Sleeping (Z, only somewhere safe) and collapsing from exhaustion
  let inTent = false; // asleep inside your tent: hidden, and resting faster
  let starveAcc = 0;
  let sleeping = false, collapsed = 0, fatigueAcc = 0, warnedTired = false, lastTime = -1, lastCrowd = -1;
  const resting = () => sleeping || collapsed > 0;
  function toggleSleep() {
    if (!game || dead) return;
    if (sleeping) { sleeping = false; say('You wake up', 'note'); return; }
    if (!isSafe(pos.x, pos.z)) { say('Too dangerous to sleep here. Pitch a tent ({key:tent}), find a fire, or place a torch ({key:torch})', 'hurt'); return; }
    sleeping = true;
    inTent = nearTent(pos.x, pos.z, TENT_IN + 1);
    if (inTent) { const tn = game.character.tent; pos.x = tn.x; pos.z = tn.z; }
    say(inTent ? 'You crawl into your tent to sleep… (move to wake)' : 'You lie down to sleep… (move to wake)', 'note');
  }
  // `stand`: always stand one in the ground (the Bag's button), never take it in hand
  function placeTorch(stand = false) {
    if (!game || dead) return;
    // underground, T lights a torch in your hand (or puts it out); a lit one is put out anywhere
    if (depth || (holding && !stand)) { setHolding(!holding); return; }
    if (inside) { say('The lamps are lit in here', 'note'); return; }
    // standing by one of your torches, T picks it back up
    const took = game.takeTorch(pos.x, pos.z);
    if (took !== 'none') { say(took === 'ok' ? 'Torch picked up' : 'Your bag is full', took === 'ok' ? 'note' : 'hurt'); drawTorches(); return; }
    // at night T lights one in your hand to carry (Mohammed, 2026-11-30); by day it stands one in the
    // ground (the Bag's "Place here" still does that at night)
    if (!stand && (night || daylight < 0.35)) { setHolding(true); return; }
    const r = game.placeTorch(pos.x + Math.sin(heading) * 1.2, pos.z + Math.cos(heading) * 1.2);
    say(r === 'ok' ? 'Torch placed' : r === 'none' ? 'You have no torches. The shop sells them.' : 'You can only keep 10 torches lit', r === 'ok' ? 'note' : 'hurt');
    if (r === 'ok') drawTorches();
  }
  drawTorches();

  // ---------- things dropped on the ground (see drops.js and data/drops.mjs) ----------
  // You throw a thing a step in front of you; anyone can walk up and pick it up (E). Your animals
  // eat food they like that lies near them, and your monsters snatch whatever they find (the game
  // whose creature it is tells the server, so only one of them gets it).
  const drops = createDrops({ scene, groundAt: (x, z, fromY) => groundAt(x, z, fromY) });
  let throwT = -1, dropPrompt = null, dropCheck = 0;
  const dropName = (item) => `${ITEMS[item.id]?.name || 'something'}${item.plus ? ` +${item.plus}` : ''}${item.n > 1 ? ` ×${item.n}` : ''}`;
  // where you are, as the server knows places: out in the world, a cave, or a building
  function placeNow() {
    return depth ? `cave:${String(depth.cave.id).replace(/[^\w-]/g, '_').slice(0, 40)}` : inside ? `in:${String(inside.shop.id || 'room').replace(/[^\w-]/g, '_').slice(0, 40)}:${Math.round(inside.shop.x)},${Math.round(inside.shop.z)}` : 'out';
  }
  function throwItem(item) {
    if (!game || dead || sitting || riding?.flying) return null;
    const at = landing(pos.x, pos.z, heading);
    at.y = groundAt(at.x, at.z, pos.y + 1);
    // a wall, a ledge or a drop in front of you: it falls at your feet instead
    if (Math.abs(at.y - pos.y) > 1.5 || blockedAt(at.x, at.z, 0.2, pos.y)) Object.assign(at, landing(pos.x, pos.z, heading, 0.5), { y: pos.y });
    const from = new THREE.Vector3(pos.x + Math.sin(heading) * 0.35, pos.y + bodyH * 0.72, pos.z + Math.cos(heading) * 0.35);
    throwT = 0;
    return { key: drops.throwLocal(item, from, at, heading), spot: { ...at, h: heading, place: placeNow() }, from: vec(from) };
  }
  // twice a second: the drops near your animals and monsters, and the one you stand by
  function lookAtDrops(dt) {
    dropCheck -= dt;
    if (dropCheck > 0 || !drops.count) return;
    dropCheck = 0.5;
    const near = !dead && drops.nearest(pos.x, pos.z, PICK_NEAR);
    if (near && near.id !== dropPrompt) say(`Press ${keyName(codeFor('interact'))}: pick up ${dropName(near.item)}`, 'note');
    dropPrompt = near ? near.id : null;
    for (const d of drops.lying()) {
      if (d.taker && d.taker.lure?.drop === d.id && !d.taker.dead) continue; // (one is on its way to it)
      let best = null, bd = SCENT;
      for (const m of creatures.list) {
        if (m.dead || m.ghost || m.kind.beast || m.lure || m.snared || m.farm || m.guard || m.post || m.storey || m.hurtBy) continue;
        if (m.kind.animal ? !animalEats(m.kind.animal, d.item.id) : m.carry || m.state !== 'wander') continue;
        const k = Math.hypot(m.x - d.x, m.z - d.z);
        if (k < bd) { bd = k; best = m; }
      }
      d.taker = best;
      if (best) best.lure = { x: d.x, z: d.z, snare: false, drop: d.id };
    }
  }

  // ---------- monsters ----------
  let dead = false;
  let inHall = false; // in the Repair Bay, waiting out a death (see restInHall)
  // the powers an admin turned on (see data/staff.mjs): { fly, nodeath, speed } (speed: how many times as fast, or 0)
  let powers = {};
  let lastHurt = -99;
  let rollSafe = -1; // nothing can hit you until then (the middle of a dodge roll)
  let lastFoe = null, sicOn = null, dragonCd = 0; // (your pet: what attacked you, what you set it on)
  let myPlots = [], myRests = [], revivable = false; // (your land, for a pet to wait on; a player near you may still revive you)
  let wildfire = null;
  const SMALL_TREES = new Set(['young', 'bush', 'dead', 'cactus', 'reeds']); // (a low-flying dragon snaps these)
  // the dot while you ride a dragon or wyvern: where it breathes. It sits a little above the middle
  // of the screen (AIM_TOP of the way down) so it does not cover you on the dragon's back; aimAt
  // aims along the line through that same spot.
  const AIM_TOP = 0.38, AIM_NDC_Y = 1 - 2 * AIM_TOP;
  const crosshair = document.createElement('div');
  crosshair.id = 'dragon-aim';
  crosshair.setAttribute('aria-hidden', 'true');
  crosshair.style.cssText = `position:absolute;left:50%;top:${AIM_TOP * 100}%;width:6px;height:6px;margin:-3px 0 0 -3px;border-radius:50%;background:#fff;box-shadow:0 0 0 1.5px rgba(0,0,0,.55),0 0 5px rgba(255,140,40,.9);pointer-events:none;z-index:5;display:none`;
  canvas.parentElement.appendChild(crosshair);
  let crossOn = false;
  const showCrosshair = (on) => { if (on !== crossOn) { crossOn = on; crosshair.style.display = on ? 'block' : 'none'; } };
  const skillFx = createSkillFx(scene, richFx);
  const overrideFx = createOverrideFx(scene); // Core Override domes and the lock screen (data/override.mjs)
  // frozen, burning, shocked...: what an element does to a monster it hits, and how it looks (ailmentfx.js)
  const ailments = createAilments(scene, camera, {
    onHurt(m, id, dps) {
      floatText(`${EFFECTS[id]?.icon || ''} ${dps}`, new THREE.Vector3(m.x, m.y + m.height + 0.2, m.z), id === 'poison' ? 'exp' : 'hurt');
      finishHit(m, creatures.hit(m, dps, howOf({ dot: id })), { unarmed: false });
    },
    onWords: (m, text) => floatText(text, new THREE.Vector3(m.x, m.y + m.height + 0.6, m.z), 'crit'),
  });
  // Up in the air (on a flying dragon or wyvern, or with an admin's Fly power) above what a monster
  // on the ground can reach: its bite, claws or blade can't touch you there (only a great beast in the
  // sky, a breath or a ranged attack can). `feetY`: the bottom of whoever it swings at.
  const REACH_UP = 0.6; // (how far above its own head a monster can still strike)
  const aloftMe = () => !!riding?.flying || ((!!powers.fly || !!gadgets?.hovering()) && airborne && !inside && !depth && !riding?.riding); // (Hover Jets too)
  function aboveReach(m, feetY) { return !m.kind.beast && !m.kind.ranged && feetY > m.y + m.height + REACH_UP; }
  // The walk map round you (pathing.js, by Recast Navigation): monsters and townsfolk find their way
  // round walls and buildings with it. Ground is open where a body could stand: not in water, and
  // not inside anything solid (blockedAt, at the height of the ground there). Whatever is put up or
  // taken away (land.js colliders) has its squares built again.
  const tmpOpen = {};
  const pathing = createPathing({
    openAt(x, z) {
      const s = sample(x, z, tmpOpen);
      if (s.h <= s.water + 0.2) return null;
      const y = groundAt(x, z, -Infinity);
      return blockedAt(x, z, 0.15, y) ? null : y;
    },
  });
  colliders.watch((x, z, r) => pathing.changed(x, z, r));
  creatures = createCreatures(scene, {
    steer: (m, gx, gz, t) => pathing.steer(m, m.x, m.y, m.z, gx, gz, t, m.radius),
    // other players close by, and what is sent to them about the monsters (see creatures.js)
    getOthers: () => others.spots(),
    onHitAlly: (m, s) => (s.caravan ? caravans.hurt(s, m) : s.townSoldier ? breakMarch.hurt(s, m) : host.hurt(s, m)), // (a caravan's wagon or guard, a town's soldier, or a Soulbinder's soldier)
    onNet: (k, a) => share({ k, ...a }),
    getPlayer: () => ({ ...(corePw?.decoyAt() ? { x: corePw.decoyAt().x, z: corePw.decoyAt().z } : { x: pos.x, z: pos.z }), cloak: !!corePw && (corePw.cloaked() || corePw.disguised()), quiet: clock.elapsedTime < quietUntil, y: pos.y, heading, radius: bodyR, dead, safe: isSafe(pos.x, pos.z), praying: prayerSafe, monster: RACES[(game?.character || character).race]?.side === 'monster', level: game?.character.level || character.level || 1, stage: game?.character.stage || 0, moving: speedNow > 1, running: runningNow && speedNow > WALK, underground: !!depth || !!inside, flying: aloftMe(), swim: swimming, boat: !!sailing?.aboard, grudges: game?.character.grudges || null, lure: speedNow < 0.3 && !riding?.riding && !!game?.character.inventory.some((e) => ITEMS[e.id]?.feed) }),
    isNight: () => night,
    sight: () => (depth || inside ? 1 : sightIn(weather)), // (fog, driving snow and blowing sand hide you)
    groundAt: (x, z, fromY) => groundAt(x, z, fromY),
    onAmbush(n) { say('Ambush!', 'hurt'); onEvent?.('ambush', { n }); },
    // one of your animals or monsters reached a thing lying on the ground: it eats it or takes it
    onReach(m, id) {
      const d = drops.lying().find((q) => q.id === id);
      if (!d) return;
      const eat = !!m.kind.animal || isFood(d.item.id);
      drops.hide(id, true);
      onEvent?.('drop-reach', { id, item: d.item, eat, then: (ok) => {
        if (!ok) { drops.hide(id, false); return; }
        dropGone(id);
        const who = m.kind.animal?.name || m.kind.name;
        if (Math.hypot(m.x - pos.x, m.z - pos.z) < 40) say(eat ? `A ${who.toLowerCase()} takes in the ${dropName(d.item)} lying on the ground` : `A ${who} snatches up the ${dropName(d.item)}! Defeat it to get it back`, 'note');
        if (!eat && !m.dead) m.carry = { id, item: d.item };
      } });
    },
    // a monster that carried something off died (or wandered away): it falls to the ground there
    onSpill(m, carry) {
      onEvent?.('drop-spill', { id: carry.id, x: m.x, y: m.y, z: m.z, place: placeNow(), then: (row) => {
        drops.thrown(row, new THREE.Vector3(m.x, m.y + (m.height || 1.5) * 0.6, m.z));
        share({ k: 'drop', d: row, f: [rd(m.x), rd(m.y + 1), rd(m.z)], p: placeNow() });
      } });
    },
    // a beast drawn to your bait, caught in your snare (or tearing free of it)
    onSnare(m, what) {
      const name = m.kind.animal?.name || m.kind.name;
      if (what === 'caught') { say(`Your snare has caught ${aAn(name)}! It is held fast for 30 seconds`, 'exp'); floatText('Snared!', new THREE.Vector3(m.x, m.y + m.height + 0.5, m.z), 'crit'); }
      else say(`The ${name} tears free of the snare!`, 'hurt');
    },
    isInsideCave: insideCave,
    blockedAt: (x, z, r, y) => (!inside && !depth ? blockedAt(x, z, r, y) : null),
    // slide a creature out of anything solid it has ended up in (walls, fences, trees, rocks)
    pushOut: (p, r) => { if (!inside && !depth) colliders.push(p, r); },
    // an animal running into something solid at speed: wooden fences can break (see farms.js)
    onCrash(m, e, speed) {
      const top = new THREE.Vector3(m.x, m.y + m.height + 0.3, m.z);
      const part = e.part;
      if (part && !part.broken) {
        const hit = Math.round(m.kind.animal.len * speed * 3);
        part.hp -= hit;
        part.shake = 0.35;
        if (part.hp <= 0) { breakPart(part); floatText('Crash!', top, 'hurt'); if (Math.hypot(m.x - pos.x, m.z - pos.z) < 40) say(`A ${m.kind.animal.name.toLowerCase()} smashes through the ${part.name || 'fence'}!`, 'note'); }
        else floatText(`-${hit}`, new THREE.Vector3(e.x, (e.y ?? m.y) + 1, e.z), 'dmg');
      } else if (speed > 7) floatText('Thud!', top, 'note');
    },
    // the great beasts (see beasts.js): a dragon sees you, the Spirit King rises, one is slain
    onBeast(m, what, extra) {
      const name = m.kind.name;
      if (what === 'grudge') say(`The ${name} knows you: you stole its egg! It will never forget, and it comes for you!`, 'hurt');
      else if (what === 'notice') say(`The ${name} has seen you! ${m.kind.beast.breath ? 'Keep out of its breath' : 'It dives at you'}`, 'hurt');
      else if (what === 'rise') say('The still water of the lake begins to glow…', 'note');
      else if (what === 'greet' && !m.kind.beast.king) say('The Tide Warden rises from the lake: "Walk in peace, traveller. Raise your hand against me and the lake itself will answer."', 'note');
      else if (what === 'greet' && m.kind.beast.king) say(`${name}, ${m.kind.beast.title}, comes down from the stars to look at you: "Small one. I have watched your world turn since before your cities were stone. Go in peace, or strike, and learn what the sky can do."`, 'note');
      else if (what === 'land') say(`The ${name} lands with a crash and comes at you on foot! Watch its tail`, 'hurt');
      else if (what === 'downed') say(`The ${name} sinks to the ground, worn out! Use a Dragon Bridle on it now ({key:use_animal} beside it) to tame it, or finish it off`, 'exp');
      else if (what === 'fed') beastFed(m);
      else if (what === 'recover') say(`The ${name} gets its breath back and takes to the sky again!`, 'hurt');
      else if (what === 'shake') {} // (said in tameBeast)
      else if (what === 'shifting') say(`The ${name} drops out of the sky into a pillar of ${{ fire: 'fire', frost: 'frost', storm: 'lightning', cosmic: 'starlight' }[m.kind.beast.breath] || 'light'}…`, 'hurt');
      else if (what === 'shifted') say(`…and steps out of it on two legs: ${extra.name}! It is fast on its feet now, but your blades can reach it. Watch its wind-ups and roll`, 'hurt');
      else if (what === 'revert') say(`${extra.name} takes its dragon shape again and climbs into the sky`, 'note');
      else if (what === 'unshift') say(`${extra.name} staggers and falls back into its dragon shape!`, 'exp');
      else if (what === 'move') floatText(`${extra.name}!`, new THREE.Vector3(m.x, m.y + m.height + 0.9, m.z), 'note');
      else if (what === 'quake') fight.shake(0.35);
      else if (what === 'wrath') say(`${name} roars, and the sky darkens: "So be it!"`, 'hurt');
      else if (what === 'starfall') say('Stars fall from the sky! Get out of the rings of light!', 'hurt');
      else if (what === 'nova') say(`${name} gathers the light of the stars… get far away before it bursts!`, 'hurt');
      if (what === 'slain') onEvent?.('guard-beaten', `beast:${m.kind.beastId}`);
      if (what === 'slain' && m.lair && game?.character.grudges?.[m.lair.id]) { delete game.character.grudges[m.lair.id]; game.touch('bag'); }
      if (what === 'slain' && m.kind.beast.king) say(`${name}, ${m.kind.beast.title}, falls from the sky! His Star Throne will stand empty for a day.`, 'exp');
      else if (what === 'slain') say(m.kind.beast.shape === 'spirit' ? 'The Tide Warden sinks back into the lake. One day he will rise again' : `The ${name} crashes to the ground!`, 'exp');
    },
    // `breath`: fire, frost, storm or water from a great beast (half again as strong as a bite)
    onHitPlayer(m, breath = null, scale = 1, fx = null) {
      if (!game || dead) return;
      // flying (a dragon or wyvern, or an admin's Fly), out of reach above it: a monster on the ground
      // can't bite or claw you (only great beasts in the sky, and ranged attacks, reach you up there)
      if (!breath && aloftMe() && aboveReach(m, pos.y)) return;
      // rolled out of the way
      if (clock.elapsedTime < rollSafe) { floatText('Dodged!', pos.clone().add(new THREE.Vector3(0, bodyH, 0)), 'note'); return; }
      // dazzled by Light: half its blows miss (data/ailments.mjs)
      if (m.miss > 0 && Math.random() < m.miss) { floatText('Missed!', pos.clone().add(new THREE.Vector3(0, bodyH, 0)), 'note'); return; }
      fight.shake(breath ? 0.45 : 0.3);
      fight.fought(clock.elapsedTime);
      if (m.practice) { const d = Math.max(1, Math.round(monsterHit(m.atk, m.level, game.stats().def * buffed('def'), game.character.level))); floatText(`-${d}`, pos.clone().add(new THREE.Vector3(0, bodyH, 0)), 'hurt'); m.onStrike?.(d); return; }
      // a hologram copy (Invisibility) takes the blow meant for you
      if (!breath && corePw?.decoyTakes(m)) return;
      const s = game.stats();
      // (the King of the Wild Dragons: his breath of the void, falling stars, and the Supernova)
      // your guard, if it is up and facing the blow, stops some (or, parried, all) of it
      const through = guardTake(m, breath);
      if (through <= 0) return;
      const hit = Math.max(1, Math.round(monsterHit(m.atk, m.level, s.def * buffed('def'), game.character.level) * (breath ? ({ cosmic: 1.6, star: 1.2, nova: 2.5, tail: 1.3 }[breath] ?? 1.5) : 1) * through * scale)); // (scale: a breath is weaker far off)
      // a Field Bubble or Iron Plating (Core Powers) takes some or all of it first
      const dmg = corePw ? corePw.absorb(hit) : hit;
      if (dmg <= 0) { floatText('Blocked', pos.clone().add(new THREE.Vector3(0, bodyH, 0)), 'note'); return; }
      lastHurt = clock.elapsedTime;
      lastFoe = { m, at: clock.elapsedTime }; // (your dragon turns on whatever attacks you)
      floatText(breath ? `${{ fire: '🔥', frost: '❄️', storm: '⚡', water: '🌊', cosmic: '🌌', star: '☄️', nova: '💥', tail: '💢' }[breath] || ''} -${dmg}` : `-${dmg}`, pos.clone().add(new THREE.Vector3(0, bodyH, 0)), 'hurt');
      if (game.damage(dmg, true)) defeated(m);
      // (a blow your guard took doesn't throw you: you hold your ground behind it)
      else if (through >= 1) { knockBack(m, breath || (m.kind.ranged ? 'ranged' : null)); flinch(1 + Math.min(1, (dmg / s.hp) * 5), m); }
      // (a warrior dragon's Glacial Ring slows you, its Thunderclap stuns you for a moment)
      if (fx?.slow) { slowUntil = Math.max(slowUntil, clock.elapsedTime + fx.slow); floatText('Slowed', pos.clone().add(new THREE.Vector3(0, bodyH + 0.4, 0)), 'note'); }
      if (fx?.stun) { pinnedUntil = Math.max(pinnedUntil, clock.elapsedTime + fx.stun); floatText('Stunned', pos.clone().add(new THREE.Vector3(0, bodyH + 0.4, 0)), 'note'); }
    },
  });

  for (const s of sites) if (s.built && s.place.cave) postGuards(s); // caves built before the monsters existed
  // ---------- Core Powers (data/corepowers.mjs): walls, bubbles, cloaks, copies, gravity, space, metal ----------
  const cloakLook = new THREE.MeshBasicMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.12, depthWrite: false });
  corePw = createCorePowers({
    scene, colliders, time: () => clock.elapsedTime, say: (...a) => say(...a), share: (a) => share(a),
    getPos: () => pos, getHeading: () => heading, bodyH: () => bodyH, maxHp: () => game.stats().hp,
    heightAt: (x, z) => groundAt(x, z),
    indoors: () => !!depth || !!inside,
    safeAt: (x, z) => !!safeZoneAt(x, z),
    reachNear: () => bodyR + Math.max(1.8, weaponReach(game.weapon()).reach) * Math.max(0.8, bodyH / 1.8),
    foeAt: (range) => foeAt(pos.x, pos.z, heading, range),
    foesInFront: (range, arc) => foesAt(pos.x, pos.z, heading, range, arc),
    // every foe within r of a spot (monsters, players on fighting ground, a duel foe)
    foesAround(x, z, r) {
      const out = creatures.list.filter((m) => !m.dead && !m.farm && Math.hypot(m.x - x, m.z - z) - (m.radius || 0.5) < r);
      for (const q of playerFoes(x, z, 0, r, 4)) if (Math.hypot(q.x - x, q.z - z) < r + 0.45) out.push(q);
      const f = foeProxy();
      if (f && Math.hypot(f.x - x, f.z - z) < r + f.radius) out.unshift(f);
      return out.slice(0, 24);
    },
    aimPoint(reach) {
      const m = foeAt(pos.x, pos.z, heading, reach, 0.5);
      return m ? { x: m.x, z: m.z } : { x: pos.x + Math.sin(heading) * reach * 0.6, z: pos.z + Math.cos(heading) * reach * 0.6 };
    },
    hit(m, mult) { const st = game.stats(); return damageMonster(m, mult, st.matk > st.atk, howOf({ skill: { type: 'sweep' }, weapon: game.weapon() })); },
    pin: (m, secs) => pinFoe(m, secs),
    spark: (x, y, z) => fight.sparks(x, y, z, 'magic', 16),
    shake: (n) => fight.shake(n),
    heavyWeapon: () => ['mace', 'club', 'axe', 'hammer', 'maul'].includes(game.weapon()?.type),
    // a Space Step may go where you could walk: not through walls, rock or off a cliff
    openAt(x, z) {
      if (inside) return false;
      if (depth) return depth.built.openAt(x, z, bodyR * 0.6);
      return !blockedAt(x, z, bodyR, pos.y + 0.5) && Math.abs(groundAt(x, z) - pos.y) < 2.5;
    },
    moveTo(x, z) { pos.x = x; pos.z = z; pos.y = Math.max(pos.y, groundAt(x, z)); },
    // cloaked: your own body shows only as a faint shimmer, so you still see where you are
    setCloak(on) {
      avatar.traverse((o) => {
        if (!o.isMesh) return;
        if (on && !o.userData.preCloak) { o.userData.preCloak = o.material; o.material = cloakLook; }
        else if (!on && o.userData.preCloak) { o.material = o.userData.preCloak; delete o.userData.preCloak; }
      });
    },
    setOtherHidden: (o, on) => others.hide(o.id, on),
    otherPos: (id) => others.get(id),
    // a main power reached other players: the game's own server works out whom it holds (server/live/powers.js)
    holdPlayers: (id, ids, at) => { if (pvp?.hold && onFightingGround()) pvp.hold({ id, o: ids, ...(at ? { x: Math.round(at.x * 10) / 10, z: Math.round(at.z * 10) / 10 } : {}) }); },
    liftOther: (id, secs) => others.lift(id, secs, clock.elapsedTime),
  });
  // the gear Scanner Mk II (world/gadgets.js) shows cloaked players too
  addEventListener('cc-scan', (e) => { const d = e.detail; if (d?.hidden && Number.isFinite(d.x)) corePw?.scanReveal(d.x, d.z, Number(d.radius) || 30, Number(d.secs) || 8); });
  // the Tower of Ascent and its endless climb (see ascent.js)
  ascent = createAscent({
    scene, colliders, hud: canvas.parentElement, say, onEvent: (type, data) => onEvent?.(type, data),
  });
  // the Living Legends' workshops in the far mountains (see legends.js, data/smiths.mjs)
  legends = createLegends({ scene, colliders, onFound: (L) => onEvent?.('legend-found', L) });
  // the Core Surgeon's clinic, where a second element core is bought (see coresurgeon.js, data/boughtcore.mjs)
  surgeon = createCoreSurgeon({ scene, colliders, onFound: (S) => onEvent?.('surgeon-found', S) });

  // ---------- monster attacks on the towns (see raids.js), started by the realm's keepers ----------
  raids = createRaids({ creatures, say, beatenBefore: (id) => breakMarch.beatenBefore(id), getPos: () => (inside ? { x: inside.back.x, z: inside.back.z } : { x: pos.x, z: pos.z }), inWorld: () => !inside && !depth });
  // ---------- world bosses (see worldbosses.js): sealed at their lairs until 10 to 30 players come ----------
  const worldBosses = createWorldBosses({
    scene, creatures, say,
    getPos: () => (inside ? { x: inside.back.x, z: inside.back.z } : { x: pos.x, z: pos.z }), inWorld: () => !inside && !depth,
    myLevel: () => game?.character.level || 1, isAdmin: () => !!castleAccess.admin,
    // its slam: a heavy blow on you, unless you rolled out of the way
    hitMe(m) {
      if (!game || dead) return;
      if (clock.elapsedTime < rollSafe) { floatText('Dodged!', pos.clone().add(new THREE.Vector3(0, bodyH, 0)), 'note'); return; }
      fight.shake(0.6);
      fight.fought(clock.elapsedTime);
      const through = guardTake(m, null, true);
      const dmg = Math.max(1, Math.round(monsterHit(m.atk, m.level, game.stats().def * buffed('def')) * 2.2 * through));
      lastHurt = clock.elapsedTime;
      floatText(`💥 -${dmg}`, pos.clone().add(new THREE.Vector3(0, bodyH, 0)), 'hurt');
      if (game.damage(dmg, true)) defeated(m);
      else if (through >= 1) { knockBack(m, 'slam'); flinch(2, m); }
    },
    // your share once it falls
    onReward(r, b) {
      game.gainExp(r.exp);
      game.gainCoins(r.coins);
      for (const [id, n] of r.items) if (ITEMS[id]) game.addItem(id, n);
      const things = r.items.filter(([id]) => ITEMS[id]).map(([id, n]) => `${n > 1 ? `${n} ` : ''}${ITEMS[id].name}`);
      say(`${b.name} has fallen! You did ${r.share}% of the fight (No. ${r.rank}): +${r.exp.toLocaleString()} EXP, ${moneyWords(r.coins)}${things.length ? `, ${things.join(', ')}` : ''}`, 'exp');
    },
  });
  // ---------- merchant caravans on the roads (see caravans.js), and their Guild escorts ----------
  const caravans = createCaravans({
    scene, creatures, say, game: () => game,
    getPos: () => (inside ? { x: inside.back.x, z: inside.back.z } : { x: pos.x, z: pos.z }), inWorld: () => !inside && !depth,
    // a guard's blow (the kill is yours only if you fought that monster too)
    onBlow(m, dmg) {
      floatText(`-${dmg}`, new THREE.Vector3(m.x, (m.y ?? heightAt(m.x, m.z)) + m.height, m.z), 'hit');
      const r = creatures.hit(m, dmg, 'slash');
      if (r && m.caravanHelped) finishHit(m, r);
    },
  });
  // ---------- the Gates (see rifts.js): walk into one and you are in its dungeon ----------
  let riftGuild = null; // (your guild's id: a Gate a guild bought lets in only its members)
  const rifts = createRifts({
    scene, say, getPos: () => (depth ? depth.back : inside ? inside.back : pos), inWorld: () => !inside && !depth && !dead, level: () => game?.character.level || 1, guild: () => riftGuild,
    onEnter(g) {
      // (you come back out a few steps in front of it, facing away)
      const dx = pos.x - g.x, dz = pos.z - g.z, d = Math.hypot(dx, dz) || 1;
      openDepths(riftCave(g), { x: g.x + (dx / d) * 6, z: g.z + (dz / d) * 6, heading: Math.atan2(dx, dz) }, g);
    },
  });
  // a broken Gate's monsters on the march to their town, and the town's soldiers out to meet them
  const breakMarch = createBreakMarch(scene, {
    creatures, say, floatText, groundAt: (x, z) => groundAt(x, z, pos.y + 1.5),
    getPos: () => ({ x: pos.x, z: pos.z }), inWorld: () => !inside && !depth && !dead,
  });
  const evacTimer = createEvacTimer(canvas.parentElement);
  // once a Gate's boss falls (yours or someone else's kill) the Gate collapses: everyone inside has
  // EVACUATE_MS to reach the way out, with a timer at the top of the screen
  function startEvac(text = '') {
    if (!depth?.rift || depth.evacEnd) return;
    depth.closed = true;
    depth.evacEnd = performance.now() + EVACUATE_MS;
    say(`${text ? `${text} ` : ''}The Gate is collapsing: get out by the way out within ${EVACUATE_MS / 60000} minutes!`, 'hurt big');
  }
  // time up: the Gate throws you out, hurt, and whatever was left inside (an unopened chest) is lost
  function collapseGate() {
    leaveDepths(true);
    const c = game.character, n = Math.min(Math.ceil(game.stats().hp * EVAC_HURT), Math.max(0, Math.floor(c.hp - 1)));
    if (n > 0) { c.hp -= n; floatText(`-${n}`, pos.clone().add(new THREE.Vector3(0, bodyH, 0)), 'hurt'); game.touch('hp'); }
    say('The Gate collapsed with you still inside and hurled you out! Anything left in there is lost.', 'hurt big');
  }
  // in a Gate's dungeon: if someone else closes it you must get out in time; if it breaks, or a guild
  // buys it, it throws you straight back out
  function checkRift() {
    const g = depth?.rift;
    if (!g) return;
    if (depth.evacEnd) {
      const left = depth.evacEnd - performance.now();
      evacTimer.set(left);
      if (left <= 60000 && !depth.evacWarned) { depth.evacWarned = true; say('One minute before the Gate collapses! Get to the way out.', 'hurt big'); }
      if (left <= 0 && !dead && !veiled) collapseGate();
      return;
    }
    if (depth.closed) return;
    if (!rifts.allowed(g)) { leaveDepths(); const who = rifts.open().find((x) => x.id === g.id)?.owner; say(`${who ? `The guild ${who}` : 'A guild'} has bought this Gate. You are sent back out.`, 'hurt'); return; }
    if (rifts.stillOpen(g.id)) return;
    const by = rifts.closedBy(g.id);
    if (by) { startEvac(`${by} beat the boss and closed the Gate.`); return; }
    leaveDepths();
    say('The Gate breaks and throws you back out! Its monsters are pouring out toward the town.', 'hurt');
  }
  // the server's answer once you beat a Gate's boss (main.js): the first to beat it closes it
  function riftClosed(r, id) {
    if (!depth?.rift || depth.rift.id !== id) return;
    depth.closed = true;
    rifts.markClosed(id, r.by);
    if (!r.first) { say(`${r.by} closed this Gate a moment before you. The chest is still yours.`, 'note'); return; }
    const g = depth.rift;
    const exp = Math.round(expToNext(Math.min(g.level, game.character.level), game.character.race) * CLEAR_EXP(RIFT_RANKS.indexOf(g.rank))); // (a share of a level at your own level, or the Gate's if lower)
    game.gainExp(exp);
    say(`You closed the ${riftName(g)}! +${exp} EXP. The whole realm hears of it.`, 'exp');
  }
  let chatterT = 6;
  const CHATTER_NEAR = 14, CHATTER_AGAIN_MS = 4 * 60 * 1000;
  const chatterSaid = new Map(); // line -> when you last heard it
  // while the news is fresh the townsfolk crowd the plaza, and you hear what they say as you pass
  function townChatter(dt) {
    chatterT -= dt;
    if (chatterT > 0 || inside || depth) return;
    chatterT = 9;
    const now = performance.now();
    for (const [k, t] of chatterSaid) if (now - t > CHATTER_AGAIN_MS) chatterSaid.delete(k);
    for (const s of builtCities()) {
      if (!raids.gatherAt(s.place) || Math.hypot(pos.x - s.place.x, pos.z - s.place.z) > 45) continue;
      // (only someone standing near you: you overhear them, you don't hear the far side of the plaza)
      const folk = s.built.npcs.filter((n) => n.kind !== 'teacher' && n.kind !== 'stall' && n.kind !== 'child' && n.kind !== 'mentor' && Math.hypot(pos.x - n.x, pos.z - n.z) < CHATTER_NEAR);
      const n = folk[Math.floor(Math.random() * folk.length)];
      if (!n) return;
      // (the same news is not told again by the next one along: a line you just heard waits a while)
      const start = Math.floor(Math.random() * 5);
      for (let k = 0; k < 5; k++) {
        const line = raids.talk(s.place.x, s.place.z, (start + k) % 5);
        if (!line || chatterSaid.has(line)) continue;
        chatterSaid.set(line, now);
        say(`${n.name}: "${line}"`, 'chat');
        break;
      }
      return;
    }
  }

  // ---------- hunting, cooking and the farms (see husbandry.js) ----------
  husbandry = createHusbandry({
    scene, colliders, game, say, floatText, onEvent,
    // your free hand (the rope's end), or your waist if your body has no hands
    getHand: () => { const a = avatar.userData.rig?.arms; const hand = a?.[1]?.hand || a?.[0]?.hand; if (hand) { avatar.updateMatrixWorld(true); return hand.getWorldPosition(new THREE.Vector3()); } return new THREE.Vector3(pos.x, pos.y + bodyH * 0.5, pos.z); },
    onTame: (item, m) => adoptPet(item, m, 1),
    heldFood: () => heldNow(),
    creatures: () => creatures,
    getPos: () => pos, getHeading: () => heading, isNight: () => night,
    groundAt: (x, z) => groundAt(x, z, pos.y),
    // the campfire beside each waystone (see spawn.js)
    siteFires: () => sites.filter((s) => s.built && !s.place.cave && Math.hypot(s.place.x - pos.x, s.place.z - pos.z) < 60).map((s) => ({ x: s.place.x + 9.5, z: s.place.z - 11 })),
  });
  oil = createOil({ scene, colliders, groundAt: (x, z) => groundAt(x, z, 1e4), getPos: () => pos });
  // (your own boats lie at their berths in the marinas while they are not out: see harbour.js)
  harbours = createHarbours({ scene, colliders, berthed: () => {
    if (!game) return [];
    const out = sailing?.out();
    return game.berths().filter((b) => game.has(boatItem(b.id)) && !(out && !out.hire && out.id === b.id));
  } });
  bridges = createBridges({ scene, colliders });
  // ---------- growing your own and riding (see crops.js, riding.js) ----------
  if (game) {
    crops = createCrops({
      scene, game, say, floatText, onEvent,
      getPos: () => pos, getHeading: () => heading,
      groundAt: (x, z) => groundAt(x, z, pos.y),
      farmBeds: () => husbandry.built().flatMap((b) => b.beds),
      farmTroughs: () => husbandry.built().map((b) => b.trough),
      myFarmPlots: () => myFarmPlots,
      // a river, lake or the sea within a step or two
      nearWater: (x, z) => [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2], [1.5, 1.5], [-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5]].some(([dx, dz]) => { const s = sample(x + dx, z + dz, tmpS); return s.h < s.water + 0.05; }),
    });
    // your own farm animals on your Farm land
    livestock = createLivestock({ game, creatures: () => creatures, say, floatText, getPos: () => pos, myFarmPlots: () => myFarmPlots });
    riding = createRiding({
      scene, game, say,
      getPos: () => pos, getHeading: () => heading,
      groundAt: (x, z) => groundAt(x, z, pos.y),
      riderHeight: () => bodyH,
      riderLegs: () => { const l = avatar?.userData.rig?.legs?.[0]; return l?.thighLen ? l.thighLen + (l.shinLen || 0) : null; },
      canRide: () => (inside ? 'Your mount waits outside' : depth ? 'Mounts can\'t go underground' : dead ? 'You can\'t ride now' : inLobby() ? 'No creature may enter the Tower of Ascent' : null),
    });
    riding.restore();
    // your boat (see boats.js): sailed from its helm, left lying where you step off it
    sailing = createSailing({
      scene, game, say,
      getPos: () => pos,
      // dry ground or a pier to step onto at (x, z): its height, or null where there is only water
      standAt: (x, z) => { const y = groundAt(x, z, 4); return y > sample(x, z, tmpS).water + 0.3 ? y : null; },
      pierAt: (x, z, r) => harbours.pierAt(x, z, r),
      canBoard: () => (riding?.riding ? 'Get off your mount first' : dead ? 'You can\'t sail now' : null),
    });
    sailing.restore();
    // trees set alight by your dragon's fire (see wildfire.js)
    wildfire = createWildfire({ scene, colliders, land });
    // trees that come down, the trunks they leave to chop up, their stumps and wood (see felling.js)
    // real physics for things that topple and tumble (see physics.js): nothing loads until it's wanted
    physics = createPhysics({ colliders, groundAt: (x, z, fromY) => groundAt(x, z, fromY) });
    felling = createFelling({ scene, land, physics, sound: weatherSound, groundAt: (x, z, fromY) => groundAt(x, z, fromY) });
    // lightning, tornadoes, the cold, falling trees, rockslides, quicksand and floods (see hazards.js)
    hazards = createHazards({
      scene, fx: weatherFx, sound: weatherSound, colliders, land, felling, wildfire, heightAt, say, share: (a) => share(a),
      hurt: hazardHurt, toss: hazardToss, fireNear: (x, z, r) => husbandry.fireNear(x, z, r) || nearTorch(x, z, r),
    });
    // dragon eggs: the nests at the lairs, hatching, and the hatchling that follows you (see hatchery.js)
    hatchery = createHatchery({
      scene, game, say, onEvent,
      getPos: () => pos, getPlayer: () => ({ heading, flying: !!riding?.flying }),
      landAt: (x, z, full) => (full ? sample(x, z, {}) : groundAt(x, z, 1e4)),
      fireNear: (x, z, r) => husbandry.fireNear(x, z, r),
      angerParent: (lairId) => creatures.angerLair(lairId),
      canPlace: () => (inside ? 'Set it down outdoors' : depth ? 'Not down here: eggs need the open air' : riding?.flying ? 'Land first' : null),
      onGrown: (item, x, z, h) => riding?.adopt(item, x, z, h),
      solid: { add: (l) => colliders.add(l), remove: (l) => colliders.remove(l) }, // (the Dragon Keeps' walls)
    });
  }
  husbandry.updateFarms(pos.x, pos.z);

  // ---------- monster villages out in the wilds (see data/mobvillages.mjs) ----------
  const mobVillages = new Map(); // village id -> { v, built, out: whether its folk are about, alarm: roused }
  const tmpV = {};
  // somewhere a few kilometres out from a town (mostly the one nearest you), on dry land
  function planVillage() {
    const towns = placesWithPositions().filter((p) => !p.cave && !p.monster);
    const nearest = towns.reduce((a, b) => (Math.hypot(b.x - pos.x, b.z - pos.z) < Math.hypot(a.x - pos.x, a.z - pos.z) ? b : a));
    const B = WORLD_BOUNDS;
    for (let tries = 0; tries < 60; tries++) {
      const from = Math.random() < 0.6 ? nearest : towns[Math.floor(Math.random() * towns.length)];
      const a = Math.random() * Math.PI * 2, d = VILLAGE_NEAR[0] + Math.random() * (VILLAGE_NEAR[1] - VILLAGE_NEAR[0]);
      const x = from.x + Math.cos(a) * d, z = from.z + Math.sin(a) * d;
      if (x < B.minX + 300 || x > B.maxX - 300 || z < B.minZ + 300 || z > B.maxZ - 300) continue;
      const s = sample(x, z, tmpV);
      if (s.h < s.water + 1 || safeZoneAt(x, z)) continue;
      const region = s.region;
      // dry, open ground right across the camp (in the end, a clearing in a wood will do)
      const open = tries < 45 ? 0.25 : 1;
      if (s.forest > open) continue;
      const size = pickSize(), SZ = VILLAGE_SIZES[size], reach = SZ.fence + 3;
      if ([[reach, 0], [-reach, 0], [0, reach], [0, -reach]].some(([dx, dz]) => { const q = sample(x + dx, z + dz, tmpV); return q.h < q.water + 0.5 || q.forest > open; })) continue;
      // and fairly flat, so the huts stand on the ground instead of hanging off a hillside
      const hs = [[0, 0], [reach, 0], [-reach, 0], [0, reach], [0, -reach], [reach * 0.7, reach * 0.7], [-reach * 0.7, -reach * 0.7]].map(([dx, dz]) => surfaceAt(x + dx, z + dz));
      if (Math.max(...hs) - Math.min(...hs) > reach * (tries < 45 ? 0.15 : 0.35)) continue;
      const lvl = wildLevelAt(x, z);
      if (lvl < SZ.levels[0] || lvl > SZ.levels[1]) continue;
      if (game.villages().some((v) => Math.hypot(v.x - x, v.z - z) < 1500)) continue;
      return newVillage(x, z, region, Math.random, size, lvl);
    }
    return null;
  }
  // one of the folk, at its place for its part in the village (folkRole): the gate guards at their
  // posts, the lookout up the tower, the chief and captain round the fire, the workers at their work
  function spawnFolk(q, i, stage, level) {
    const { v, built: B } = q;
    let id = VILLAGE_KIND[v.race];
    const role = folkRole(v, i);
    const extra = { keep: true, site: v.id, village: v.id, folk: i, role, angry: false, spared: true }; // (calm until the village is roused)
    if (v.race === 'goblin') id = GOBLIN_LINE[stage];
    else if (stage) { extra.stage = stage; extra.title = EVOLUTIONS[v.race][stage]; }
    if (role === 'chief') { extra.title = `${EVOLUTIONS[v.race][stage]} (Chief)`; extra.chief = true; }
    else if (role === 'captain') extra.title = `${EVOLUTIONS[v.race][stage]} (Captain)`;
    const post = role === 'guard' ? B.posts[i % B.posts.length] : null;
    const tower = role === 'lookout' ? B.tower : null;
    const lead = role === 'chief' || role === 'captain';
    const spots = lead ? B.chiefSpots : tower ? [0, 1, 2, 3].map((k) => ({ x: tower.x, z: tower.z, face: k * Math.PI / 2 })) : B.work;
    if (post) extra.guard = { heading: post.heading };
    else extra.life = { spots, bed: role === 'worker' && B.beds.length ? B.beds[i % B.beds.length] : null };
    if (tower) extra.y = tower.y;
    const at = post || tower || spots[i % spots.length];
    creatures.spawnAt(id, level, at.x + (post || tower ? 0 : Math.random() - 0.5), at.z + (post || tower ? 0 : Math.random() - 0.5), extra);
  }
  // build (or build again, as its huts go back up) a village near you
  function raiseVillage(v) {
    const q = { v, built: buildMobVillage(v), out: false, alarm: false };
    scene.add(q.built.group);
    colliders.add(q.built.solid);
    if (villageCleared(v) && !v.ruined) q.built.unlock();
    mobVillages.set(v.id, q);
    return q;
  }
  function dropVillage(q) {
    scene.remove(q.built.group);
    colliders.remove(q.built.solid);
    creatures.removeWhere((m) => m.site === q.v.id);
    q.built.dispose();
    mobVillages.delete(q.v.id);
  }
  // keep enough villages in the world, build the ones near you and bring out their folk when you come close
  function tendVillages() {
    if (!game || depth || inside) return;
    let want = VILLAGES_AT_ONCE - game.villages().length;
    while (want-- > 0) { const v = planVillage(); if (!v) break; game.addVillage(v); }
    for (const v of game.villages()) {
      const d = Math.hypot(pos.x - v.x, pos.z - v.z);
      let q = mobVillages.get(v.id);
      if (!q?.out && game.levelVillage(v, Math.round(wildLevelAt(v.x, v.z))) && q) { dropVillage(q); q = null; } // (older villages: folk near its level)
      if (d > 900) { if (q) dropVillage(q); continue; }
      if (d > 700 && !q) continue;
      if (q?.lootedAt > Date.now() - 2500) continue;
      // time has passed: fallen folk replaced, ruins rebuilt (only while you are away from it)
      if (!q?.out && game.tendVillage(v) && q) { dropVillage(q); q = null; }
      if (!q || (v.ruined && q.built.standing !== hutsStanding(v))) { if (q) dropVillage(q); q = raiseVillage(v); }
      if (v.ruined) continue; // (nobody lives in the ruins yet)
      if (d < 170 && !q.out) {
        q.out = true; q.alarm = false;
        v.folk.forEach(([stage, level], i) => { if (!v.dead.includes(i)) spawnFolk(q, i, stage, level); });
      } else if (d > 260 && q.out) {
        q.out = false;
        creatures.removeWhere((m) => m.site === v.id);
      } else if (q.out && !q.alarm) watchVillage(q);
    }
  }
  // Has the village seen you? A guard, the lookout or any of them awake spots you within its reach
  // (SPOT, shorter at night); a blow on any of them rouses them all. A monster of the village's own
  // race walks among them unnoticed until it strikes.
  function watchVillage(q) {
    const kin = (game.character.race) === q.v.race;
    for (const m of creatures.list) {
      if (m.site !== q.v.id || m.dead) continue;
      const reach = kin || dead || m.life?.asleep ? 0 : (SPOT[m.role] || SPOT.worker)[night ? 1 : 0];
      if (m.hurtBy || Math.hypot(m.x - pos.x, m.z - pos.z) < reach) { villageAlarm(q, m); return; }
    }
  }
  function villageAlarm(q, by) {
    q.alarm = true;
    for (const m of creatures.list) {
      if (m.site !== q.v.id || m.dead) continue;
      creatures.wakeFolk(m);
      m.angry = true; m.spared = false; m.hunting = true;
      if (m.post) m.post.hostile = true;
    }
    say(`${villageName(q.v)}: ${by.role === 'lookout' ? 'the lookout has' : by.role === 'guard' ? 'a guard has' : 'they have'} spotted you! The whole village is coming`, 'hurt');
  }
  function villageFallen(m) {
    const v = game.villageKill(m.village, m.folk);
    if (!v || !villageCleared(v)) return;
    mobVillages.get(v.id)?.built.unlock();
    say(`${villageName(v)} is beaten! Its chest is open to you`, 'exp');
    onEvent?.('cleared', { what: 'den' });
  }
  function openVillageChest(e) {
    const q = mobVillages.get(e.village);
    if (!q || e.open) { say('The chest is empty', 'note'); return; }
    if (!e.unlocked) { say('Locked. Beat every monster in the village first', 'hurt'); return; }
    const loot = villageLoot(q.v);
    for (const [id, n] of loot.items) game.addItem(id, n);
    game.gainCoins(loot.coins);
    q.built.openChest();
    say(`+${money(loot.coins)} and treasure! The village burns; its folk will build it again in about ${Math.round(VILLAGE_REBUILD_MS / 60000)} minutes`, 'exp');
    onEvent?.('chest', { village: true, coins: loot.coins, items: loot.items.map(([id, n]) => `${n > 1 ? `${n} ` : ''}${ITEMS[id].name}`) });
    // it lies in ruins, and goes up again hut by hut
    game.lootVillage(q.v.id);
    q.lootedAt = Date.now(); // (the lid is seen to open before the ruins take its place)
  }

  // Mohammed: from a prayer pause until you come back and move, nothing can hurt or kill you (no blows,
  // hunger, weather or falls) and no monster comes for you
  let prayerSafe = false;
  const prayerSafeNow = (v) => { prayerSafe = v; game?.setShield?.(v); };
  // A death: main.js decides whether you rise at a shrine or it is the end (see data/life.mjs)
  function defeated(m, cause = 'monster') {
    if (prayerSafe) return;
    if (dead) return;
    // an admin who can't die: brought back to their feet instead
    if (powers.nodeath) { game?.heal(1); if (cause === 'drown' || cause === 'fall') say('Death passes you by.', 'note'); return; }
    if (cause !== 'age' && depth?.cave.tower && depth.cave.tower < FALL_COSTS_LIFE) { towerFall(); return; } // (a fall low in the Tower of Ascent costs no life)
    dead = true;
    gadgets?.stopAll();
    onEvent?.('defeated', { by: m.kind.name, cause });
  }
  // Hurt by the weather or the land (lightning, a tornado, the cold, a rockslide, quicksand): `part`
  // of your full health. Inside a city's walls it can't kill you; `floor`: never below this share.
  function hazardHurt(part, by, cause, floor = 0) {
    if (!game || dead) return;
    const full = game.stats().hp;
    const inCity = builtCities().some((c) => Math.hypot(pos.x - c.place.x, pos.z - c.place.z) < CITY_R);
    const keep = Math.max(inCity ? 1 : 0, Math.ceil(full * floor));
    const dmg = Math.min(Math.max(1, Math.round(full * part)), keep ? Math.max(0, Math.ceil(game.character.hp) - keep) : Infinity);
    if (dmg <= 0) return;
    floatText(`-${dmg}`, pos.clone().add(new THREE.Vector3(0, bodyH, 0)), 'hurt');
    lastHurt = clock.elapsedTime;
    if (game.damage(dmg)) defeated({ kind: { name: by } }, cause);
  }
  // Thrown by a blow (a bolt, a boulder, a tornado): flung along the ground, dying away, and up
  const shove = new THREE.Vector3();
  function hazardToss(vx, vz, up) {
    shove.x += vx; shove.z += vz;
    if (shove.length() > 22) shove.setLength(22);
    autoWalk = false;
    if (up > 0 && !swimming && !riding?.riding && !inside && !depth) { velY = up; airborne = true; fallFrom = pos.y; }
  }
  // A creature's blow throws you back, away from it (data/knockback.mjs): further the bigger,
  // stronger and higher-level it is than you. In the saddle your mount takes most of it; flying or at
  // a ship's helm it doesn't move you.
  function knockBack(m, kind) {
    if (riding?.flying || sailing?.aboard || sitting) return;
    const c = game.character;
    let v = knockSpeed({ size: Math.max(m.height || 1, (m.radius || 0.3) * 3), level: m.level, str: (m.nature?.str || 1) * (m.boss ? 1.3 : 1) },
      { size: bodyH, level: c.level, stats: c.stats }, kind);
    if (!v) return;
    if (riding?.riding) v *= 0.4;
    let dx = pos.x - m.x, dz = pos.z - m.z, d = Math.hypot(dx, dz);
    if (d < 1e-3) { dx = -Math.sin(heading); dz = -Math.cos(heading); d = 1; } // (right on top of you: straight back)
    hazardToss((dx / d) * v, (dz / d) * v, knockLift(v));
  }
  // Never wedged outdoors: if you are pressing to move, haven't moved for a moment, and solid things
  // hem you in on three sides or more (a slot between two walls, a gap behind a stair), you are put
  // back on the last spot you stood with room all round you. (Pushing into one wall, or a corner, is
  // not being stuck, so that never moves you.)
  let roomAt = null, roomCheckAt = -1, wedgedT = 0;
  function unwedge(px, pz, dt, t) {
    if (inside || depth || sailing?.aboard || riding?.riding || airborne || dead) { wedgedT = 0; return; }
    const y = pos.y;
    if (t - roomCheckAt > 0.3) {
      roomCheckAt = t;
      if (!blockedAt(pos.x, pos.z, bodyR + 0.35, y) && !stoneAt(pos.x, pos.z, y)) roomAt = { x: pos.x, z: pos.z, y };
    }
    const moved = Math.hypot(pos.x - px, pos.z - pz);
    if (speedNow < 0.5 || moved > speedNow * dt * 0.2) { wedgedT = 0; return; }
    const shut = (x, z) => !!blockedAt(x, z, bodyR * 0.8, y) || stoneAt(x, z, y + 0.3);
    const d = bodyR + 0.35, sides = shut(pos.x + d, pos.z) + shut(pos.x - d, pos.z) + shut(pos.x, pos.z + d) + shut(pos.x, pos.z - d);
    if (sides < 3 && !shut(pos.x, pos.z)) { wedgedT = 0; return; }
    if ((wedgedT += dt) < 1.2) return;
    wedgedT = 0;
    const near = roomAt && Math.hypot(roomAt.x - pos.x, roomAt.z - pos.z) < 25 && Math.abs(roomAt.y - y) < 8;
    const to = near ? { x: roomAt.x, z: roomAt.z, y: groundAt(roomAt.x, roomAt.z, roomAt.y + 0.5) } : openSpotNear(pos.x, pos.z, y);
    if (!to) return;
    pos.set(to.x, to.y, to.z);
    velY = 0; speedNow = 0; autoWalk = false; snapCam = true;
    say('You squeeze back out', 'note');
  }
  // One short step of movement (walking, or carried by the wind or a blow), checked against
  // everything solid. Gives back false when it stopped dead.
  function stepBy(dx, dz, tops, t, folk) {
    const px = pos.x, pz = pos.z;
    pos.x += dx;
    pos.z += dz;
    if (folk) pushOffFolk(pos, bodyR);
    colliders.push(pos, bodyR, tops);
    if (depth) {
      // the cave walls: slide along them instead of walking in
      const open = (x, z) => depth.built.openAt(x, z, bodyR * 0.6);
      if (!open(pos.x, pos.z)) {
        if (open(pos.x, pz)) pos.z = pz;
        else if (open(px, pos.z)) pos.x = px;
        else { pos.x = px; pos.z = pz; }
      }
    } else if (inside) {
      // never out through the walls, whatever the colliders miss
      inside.built.clampPos(pos);
    } else {
      pos.x = THREE.MathUtils.clamp(pos.x, B.minX + 50, B.maxX - 50);
      pos.z = THREE.MathUtils.clamp(pos.z, B.minZ + 50, B.maxZ - 50);
      // stairs and floors are solid from the side too: slide along them instead of walking or
      // flying in (never when already inside one, so nothing can trap you)
      // (your whole width, unless you already stand touching one: then only your middle, as before)
      const sr = stoneAt(px, pz, pos.y, bodyR - 0.12) ? 0 : bodyR - 0.12;
      if (stoneAt(pos.x, pos.z, pos.y, sr) && !stoneAt(px, pz, pos.y, sr)) {
        if (!stoneAt(pos.x, pz, pos.y, sr)) pos.z = pz;
        else if (!stoneAt(px, pos.z, pos.y, sr)) pos.x = px;
        else { pos.x = px; pos.z = pz; }
      }
      if (lineCity) crossCityLine(px, pz, t);
    }
    return pos.x !== px || pos.z !== pz;
  }
  const nearTorch = (x, z, r) => (game?.character.torches || []).some((q) => Math.hypot(q.x - x, q.z - z) < r);
  let safeHere = false, safeChecked = -1;
  // Are you on built ground (a city's rings, a castle's or tower's floors, a portal hall, a quay, a
  // bridge, foundations, ground levelled for good)? Rain never floods it: the flood's flat sheet of
  // water lay in the same plane as the stone floors and flickered through them (see hazards.js)
  let builtHere = false, builtChecked = -1;
  const onBuiltGround = () => cityFloorAt(pos.x, pos.z) || isFixedPlot(Math.floor(pos.x / PLOT), Math.floor(pos.z / PLOT)) || inPortalHall(pos.x, pos.z, 1)
    || groundAt(pos.x, pos.z, pos.y) > surfaceAt(pos.x, pos.z) + 0.05;
  const CALM = { pace: 1, driftX: 0, driftZ: 0, sunk: 0, water: -Infinity, stuck: false };
  // Standing in a lit campfire burns you, a little every half second, until you step out (jump over
  // it and it can't). Inside a city's walls it can't kill you: it leaves you at 1 HP at worst.
  let burnFor = 0;
  function stepInFire(dt) {
    if (!game || dead || airborne || riding?.riding || !husbandry.burningAt(pos.x, pos.z, pos.y)) { burnFor = 0; return; }
    if (burnFor === 0) say('You stepped in the fire!', 'hurt');
    burnFor -= dt;
    if (burnFor > 0) return;
    burnFor = BURN_EVERY;
    const full = game.stats().hp;
    let dmg = Math.max(1, Math.round(full * BURN_SHARE));
    floatText(`-${dmg}`, pos.clone().add(new THREE.Vector3(0, bodyH, 0)), 'hurt');
    lastHurt = clock.elapsedTime;
    const inCity = builtCities().some((c) => Math.hypot(pos.x - c.place.x, pos.z - c.place.z) < CITY_R);
    if (inCity) dmg = Math.min(dmg, Math.max(0, Math.ceil(game.character.hp) - 1));
    if (game.damage(dmg)) defeated({ kind: { name: 'campfire' } }, 'fire');
  }
  // Rise again at the nearest shrine (a city's plaza, a village's waystone or a waypoint)
  function riseAtShrine() {
    if (inside) leaveBuilding();
    if (depth) leaveDepths();
    if (sleeping) toggleSleep();
    const spots = placesWithPositions().filter((p) => !p.cave && (p.city || p.village || p.spawn));
    const best = spots.reduce((a, b) => (Math.hypot(b.x - pos.x, b.z - pos.z) < Math.hypot(a.x - pos.x, a.z - pos.z) ? b : a));
    pos.set(best.x + 3, 0, best.z + 3);
    // in a great walled city you rise at its checkpoint in the Dump, by the south gate, far below the castle
    if (best.city) { updateSites(best.x, best.z); const c = builtCities().find((q) => q.place.id === best.id)?.built.checkpoint; if (c) pos.set(c.x, 0, c.z); }
    updateSites(pos.x, pos.z);
    // only the ground under your feet now; the rest of the land catches up while the death
    // screen is still up (see catchUpLand), so dying no longer freezes the game
    land.update(pos.x, pos.z, 25);
    pos.y = groundAt(pos.x, pos.z);
    velY = 0; fallFrom = pos.y; airborne = false;
    creatures.removeWhere((m) => Math.hypot(m.x - pos.x, m.z - pos.z) < 60 && !m.keep);
    snapCam = true; // (you stay down, still, until stand() as the death screen lifts)
    saveNow();
    return best.name;
  }
  // The Repair Bay under the shrine (interiors.js): after a death with a wait you walk about in it
  // until the wait is over, then step out at the shrine (see deathscreen.js). Its doors stay shut
  // till then, and nothing can carry you out of it.
  function restInHall() {
    if (inHall) return;
    if (inside) leaveBuilding();
    if (depth) leaveDepths();
    dead = false;
    enterBuilding({ id: 'rest', name: 'Repair Bay', x: pos.x, z: pos.z });
    inHall = !!inside;
  }
  function leaveRest() {
    if (!inHall) return;
    inHall = false;
    if (sitting) sitting = null;
    leaveBuilding();
  }
  // dying of old age (checked by main.js as play time passes)
  const oldAge = () => defeated({ kind: { name: 'old age' } }, 'age');

  // ---------- the depths below each cave ----------
  let holding = false; // a lit torch in your hand
  const heldTorch = (() => {
    const g = new THREE.Group();
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.55, 6), torchWood);
    stick.position.y = 0.15;
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 8), torchFlame);
    flame.position.y = 0.52;
    // the light itself rides just above your shoulder, so it lights you as well as the way ahead
    const light = new GlowLight('#ffa040', 0, 24, 1.3);
    g.add(stick, flame);
    g.visible = false;
    return { g, flame, light };
  })();
  function attachTorch() {
    const hand = avatar.userData.rig.arms?.[1]?.hand;
    heldTorch.g.removeFromParent();
    if (hand) {
      // held in the left hand like a weapon, flame forward and up
      heldTorch.g.scale.setScalar(Math.max(0.6, bodyH / 1.8));
      heldTorch.g.rotation.set(Math.PI / 2 - 0.5, 0, 0);
      heldTorch.g.position.set(0, -bodyH * 0.04, 0);
      hand.add(heldTorch.g);
    } else {
      heldTorch.g.position.set(bodyR * 0.8, bodyH * 0.9, 0);
      avatar.add(heldTorch.g);
    }
  }
  attachTorch();
  heldTorch.light.position.set(0, bodyH * 1.5 + 0.4, bodyR * 2 + 0.6); // (far enough off that it lights you evenly, not in hard patches)
  avatar.add(heldTorch.light);
  function setHolding(v) {
    if (v && !game?.count('torch')) { say('You have no torch. The shop sells them.', 'hurt'); return; }
    holding = v;
    heldTorch.g.visible = v;
    heldTorch.light.intensity = v ? 22 : 0;
    say(v ? 'Torch lit' : 'Torch put out', 'note');
  }
  // Food held out in your hand (a cabbage, a carrot, hay…) to feed your horse or an animal: the use
  // key beside it feeds it that. It goes back in the bag once the last one is eaten.
  let heldFood = null;
  const heldFoodG = new THREE.Group();
  function holdFood(id) {
    heldFoodG.removeFromParent();
    heldFoodG.clear();
    heldFood = id && ITEMS[id]?.feed && game?.has(id) ? id : null;
    if (!heldFood) return;
    let obj = null;
    try { obj = itemModel(heldFood); } catch { obj = null; }
    if (obj) {
      const size = new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3());
      obj.scale.multiplyScalar(0.2 / Math.max(size.x, size.y, size.z, 1e-3));
      heldFoodG.add(obj);
    }
    // in the free hand (the right one while a torch is lit in the left), or at your side
    const arms = avatar.userData.rig?.arms, hand = (holding ? arms?.[0] : arms?.[1] || arms?.[0])?.hand;
    if (hand) { heldFoodG.position.set(0, -bodyH * 0.05, 0.04); hand.add(heldFoodG); } else { heldFoodG.position.set(bodyR * 0.8, bodyH * 0.55, bodyR * 0.6); avatar.add(heldFoodG); }
  }
  // what you hold, if you still have one in the bag
  function heldNow() {
    if (heldFood && !game?.has(heldFood)) holdFood(null);
    return heldFood;
  }
  // a cave's gloom: no sun or sky, but never pitch black (Mohammed, 2026-11-30: caves were far too
  // dark). A dim cold light shows the walls, the floor and the monsters near you; a torch still lights
  // far more, and the crystals and ore veins glow through the dark.
  function applyDark() {
    if (depth?.built.open) { openSky(); return; }
    if (depth?.built.world) { applyGateWorld(depth.built.world); return; }
    sun.intensity = 0;
    hemi.intensity = 0.9;
    hemi.color.set('#b8c4d8');
    hemi.groundColor.set('#4a4038');
    renderer.toneMappingExposure = 1.1;
    scene.fog.color.set('#16140f');
    scene.fog.density = 0.022;
    scene.environment = null;
    stillAir();
    scene.background = new THREE.Color('#16140f');
    lantern.intensity = 4;
    sky.setVisible(false);
  }
  // a floor of the Tower of Ascent is a land under its own sky: the sun, the moon, the stars and the
  // haze of the world outside (applyTime has set them; only the dark of a cave is taken away)
  function openSky() {
    scene.environment = sky.env;
    scene.background = null;
    scene.fog.density = quality.fog;
    sky.setVisible(true);
  }
  // the world beyond a Gate (data/rifts.mjs WORLDS) is lit, never pitch dark: an even light from
  // its sky (or its glowing rock), a sun over an open world, and a haze of its own colour
  function applyGateWorld(W) {
    sun.intensity = W.sun || 0;
    hemi.intensity = W.hemi;
    hemi.color.set(W.light);
    hemi.groundColor.set(W.ground);
    renderer.toneMappingExposure = 1;
    scene.fog.color.set(W.fog);
    scene.fog.density = W.fogD;
    scene.environment = null;
    stillAir();
    scene.background = new THREE.Color(W.sky);
    lantern.intensity = 0.35;
    sky.setVisible(false);
  }
  function enterDepths(site) {
    const cave = caveById(site.place.id);
    if (cave) openDepths(cave, site.built.mouth);
  }
  // Going down shows the dungeon loading screen (dungeonload.js) first, and the depths are built
  // behind it (building them takes a moment, and so do the first frames down there). While it is up
  // you can't walk: `veiled`.
  const downScreen = createDungeonLoad();
  let veiled = false;
  // what the loading screen says of the place: its name and kind, how strong its monsters are, and
  // what to beware of
  function downInfo(cave, rift) {
    const me = game.character.level || 1;
    if (cave.tower) {
      const n = cave.tower, lvl = towerLevel(n), boss = floorBoss(n), gap = lvl - me;
      return {
        world: cave.world, over: depth ? 'Rising to' : 'The Teleporter takes you to', name: `Floor ${n}`, kind: `${ASCENT_NAME} · ${themeOf(n).name}`,
        level: `Creatures from Lv ${lvl} · Boss Lv ${boss.level} · You: Lv ${me}`,
        danger: Math.min(4, (gap <= -10 ? 0 : gap <= 5 ? 1 : gap <= 20 ? 2 : gap <= 45 ? 3 : 4) + (boss.great ? 1 : 0)),
        warn: [gap > 20 && 'Its creatures are far above your level!', 'A whole land: the further from the town, the stronger the creatures.',
          'The boss room is marked nowhere. Explore to find it; the Rising Gate waits behind its boss.',
          n >= FALL_COSTS_LIFE ? 'From Floor 10 up, falling here costs a life.' : 'The red light in the town square takes you back down to the Lobby.'].filter(Boolean).slice(0, 3),
      };
    }
    const lvl = rift ? rift.level : caveLevel(cave);
    const great = greatCave(cave), T = THEMES[cave.theme];
    const boss = rift ? Math.round(rift.level * 1.1 + 3) : game.bossHome(cave.id) ? bossLevel(cave) : 0;
    const gap = lvl - me;
    const danger = Math.min(4, (gap <= -10 ? 0 : gap <= 5 ? 1 : gap <= 20 ? 2 : gap <= 45 ? 3 : 4) + (great ? 1 : 0) + (cave.dungeon && !rift ? 1 : 0));
    const lit = rift && cave.world; // (a Gate's world beyond is lit: no torch needed)
    const warn = [];
    if (gap > 20) warn.push('Its monsters are far above your level!');
    if (!holding && !lit) warn.push(game.count('torch') ? 'Dark below. Light a torch ({key:torch}) to see far.' : 'Dark below, and you have no torch! The shop sells them.');
    if (cave.dungeon) warn.push('Chasms to jump, traps in the floor, and secret rooms behind cracked walls.');
    warn.push(rift ? 'Beat its boss in the last hall to close the Gate before it breaks.' : 'Some tunnels are false routes that go deep and end in rock.');
    if (!rift && !boss) warn.push('Its boss is beaten for now: the chest waits open.');
    // (a Gate's name in the preview's newer Gates reads "C-Rank Gate: Deep Forest (Lv 55-100)": the world is the middle part)
    const beyond = rift ? (cave.name.split(': ')[1] || '').replace(/ \(Lv.*\)$/, '') : '';
    return {
      gate: !!rift, rank: rift?.rank, colour: rift && RIFT_RANK[rift.rank].colour, world: cave.world, glow: T?.glow,
      over: rift ? 'Stepping through the Gate into' : 'Descending into',
      name: rift ? beyond || 'A World Beyond' : cave.name,
      kind: rift ? `${riftName(rift)} · ${T?.name || 'Dungeon'}` : [great ? 'Great Cavern' : `${SIZES[cave.size].name} ${cave.dungeon ? 'Dungeon' : 'Cave'}`, T?.name !== cave.name && T?.name].filter(Boolean).join(' · '),
      level: `Monsters about Lv ${lvl}${boss ? ` · Boss Lv ${boss}` : ''} · You: Lv ${me}`,
      danger, warn: warn.slice(0, 3),
    };
  }
  // `rift`: a Gate's dungeon (see rifts.js): its monsters are the Gate's own level, whoever you are,
  // and its boss is always there (each Gate opens once)
  // (in the Tower of Ascent a Rising Gate takes you from one floor straight to the next)
  async function openDepths(cave, back, rift = null) {
    if (!game || veiled || (depth && !(cave.tower && depth.cave.tower))) return;
    veiled = true; keys.clear(); autoWalk = false; speedNow = 0;
    try {
      await downScreen.show(downInfo(cave, rift));
      if (game && !dead && (!depth || cave.tower)) { if (depth) leaveDepths(true, true); goDown(cave, back, rift); }
    } finally {
      await downScreen.hide(); // (lifted even if building went wrong, so you are never stuck behind it)
      veiled = false;
    }
  }
  function goDown(cave, back, rift) {
    const built = cave.tower ? buildFloorLand(cave) : buildDepths(cave);
    setUnderground(built.sample);
    scene.add(built.group);
    colliders.add(built.solid);
    creatures.clear();
    others.clear(); // (the players in here are shown at the next report)
    depth = { cave, built, back, rift, leftExit: false };
    safeAt = null; pitTime = 0; openAt = null; stuckT = 0;
    pos.set(built.start.x, built.floorAt(built.start.x, built.start.z), built.start.z);
    heading = built.start.heading; yaw = heading + Math.PI; velY = 0; speedNow = 0; snapCam = true;
    if (built.open) land.update(pos.x, pos.z, Infinity); // (the land round the town, behind the loading screen)
    if (cave.tower) { beginFloor(built); return; }
    const lvl = rift ? rift.level : caveLevel(cave); // (the cave's own level, the one on the map, whoever you are)
    const T = built.theme;
    // (a Gate's world adds monsters of its own: frost slimes on the ice, sand lizards in the desert...)
    const kinds = rift && built.world?.also.length ? [...T.kinds, ...built.world.also] : T.kinds;
    for (const n of built.nests) { n.hp = n.maxHp = Math.round(30 + lvl * 8); }
    built.layout.chambers.forEach((c, i) => {
      if (i === 0) return;
      const spots = (k) => { const a = Math.random() * Math.PI * 2, r = c.r * (0.3 + Math.random() * 0.4); return [c.x + Math.cos(a) * r, c.z + Math.sin(a) * r]; };
      if (c.boss && rift) {
        const boss = creatures.spawnAt(T.boss, Math.round(rift.level * 1.1 + 3), c.x, c.z, { boss: true, keep: true, depth: true, angry: true, title: `${riftName(rift)} Boss`, ...(greatCave(cave) ? { bossHp: GREAT.bossHp, bossHit: GREAT.bossHit } : {}) });
        boss.onDeath = () => {
          built.unlockChest();
          say('The Gate\'s boss is beaten! Its chest is open to you', 'exp');
          startEvac(); // (you leave by the way out, before the timer runs out)
          onEvent?.('rift-boss', { id: rift.id });
          onEvent?.('cleared', { what: 'den' });
        };
        for (let k = 0; k < 2 + RIFT_RANKS.indexOf(rift.rank) / 3; k++) creatures.spawnAt(kinds[k % kinds.length], lvl, ...spots(k), { keep: true, depth: true });
        return;
      }
      if (c.boss) {
        if (!game.bossHome(cave.id)) { built.openChest(); return; }
        // a Great Cavern's boss is bigger, with far more HP, and hits harder
        const G = greatCave(cave) ? GREAT : null;
        const boss = creatures.spawnAt(T.boss, bossLevel(cave), c.x, c.z, { boss: true, keep: true, depth: true, angry: true, title: `${G ? 'Great ' : ''}${KINDS[T.boss].name} Boss`, ...(G ? { bossHp: G.bossHp, bossHit: G.bossHit } : {}) });
        boss.onDeath = () => {
          built.unlockChest();
          game.clearCave(cave.id);
          say('The boss is beaten! Its chest is open to you', 'exp');
          onEvent?.('cave-boss', { name: cave.name });
          onEvent?.('cleared', { what: 'den' });
          onEvent?.('guard-beaten', `cave:${cave.id}`);
        };
        for (let k = 0; k < 2; k++) creatures.spawnAt(T.kinds[0], lvl, ...spots(k), { keep: true, depth: true });
        return;
      }
      const n = Math.round((1 + Math.floor(Math.random() * 3)) * (greatCave(cave) ? GREAT.monsters : 1));
      for (let k = 0; k < n; k++) creatures.spawnAt(kinds[Math.floor(Math.random() * kinds.length)], lvl + Math.round(Math.random() * 3 - 2), ...spots(k), { keep: true, depth: true });
    });
    // the false routes have a few monsters too, so they look like the way on
    for (const c of built.layout.branches) {
      if (Math.random() < 0.5) continue;
      const a = Math.random() * Math.PI * 2, r = c.r * 0.4;
      creatures.spawnAt(kinds[Math.floor(Math.random() * kinds.length)], lvl + Math.round(Math.random() * 2 - 2), c.x + Math.cos(a) * r, c.z + Math.sin(a) * r, { keep: true, depth: true });
    }
    applyDark();
    say(holding || built.world ? `${cave.name}` : 'Dark in here. Light a torch ({key:torch}) to see far.', 'note');
    onEvent?.(rift ? 'rift-enter' : 'depths', { cave, rift });
  }
  // ---------- a floor of the Tower of Ascent: an open land (data/floorlands.mjs, floorland.js) ----------
  // You arrive in its town. Out in the land its creatures come to meet you as you walk (each square
  // of the land has its pack, the same for everyone; a beaten pack comes back after a while). The
  // boss room is marked nowhere: come close and you have found it (the badge then shows the way).
  // Walk into it and its Floor Boss rises, shared with the climbers beside you (the copies of
  // creatures.js): whoever comes in after meets the same boss. The Rising Gate behind it opens when
  // it falls, in anyone's game, and its chest is yours the first time you beat it.
  function beginFloor(built) {
    const n = built.cave.tower, c = game.character;
    depth.floor = { checkT: 0, badgeT: 0, bossDown: false, bossUp: false, first: n > (c.ascent?.best || 0), packs: new Map(), found: (c.ascent?.found || []).includes(n) };
    built.gate.set(false);
    if (!depth.floor.first) built.openChest();
    // the floor you were last on: the Teleporter takes you back to it after a fall (the server keeps its own note)
    if (c.ascent?.last !== n) { c.ascent = { best: 0, ...c.ascent, last: n }; game.touch('ascent'); }
    for (const e of built.floorChests) e.fake = Math.random() < FAKE_CHEST.chance;
    applyDark();
    floorBadge();
    say(`Floor ${n}: ${themeOf(n).name}. The town is safe; out in the land, find the boss room`, 'area');
    onEvent?.('depths', { cave: built.cave });
  }
  // the line under the minimap: where the town is, and the boss room once you have found it
  function floorBadge() {
    const { built: b, floor: F } = depth, n = depth.cave.tower;
    const inTown = Math.hypot(pos.x - b.town.x, pos.z - b.town.z) < b.town.r;
    const town = inTown ? 'In the town' : `Town ${distWords(Math.hypot(pos.x - b.town.x, pos.z - b.town.z))} ${compass(pos.x, pos.z, b.town.x, b.town.z)}`;
    const room = F.bossDown ? 'Rising Gate open' : F.found ? `Boss room ${distWords(Math.hypot(pos.x - b.room.x, pos.z - b.room.z))} ${compass(pos.x, pos.z, b.room.x, b.room.z)}` : 'Boss room: not found';
    ascent.badge(`Floor ${n} · ${town} · ${room}`);
  }
  function bossBeaten() {
    const F = depth.floor, n = depth.cave.tower;
    if (F.bossDown) return;
    F.bossDown = true;
    depth.built.gate.set(true);
    if (F.first) depth.built.unlockChest();
    say(`The Boss of Floor ${n} is beaten! The Rising Gate is open${F.first ? ', and its chest is yours' : ''}`, 'exp');
    onEvent?.('cleared', { what: 'tower' });
    floorBadge();
  }
  // the creatures of the land near you: a pack comes when you are near its square, and goes when
  // you are far (unless it is after you); a beaten one stays away for PACK_BACK_MS
  const PACK_NEAR = 210, PACK_FAR = 320;
  function tickPacks() {
    const F = depth.floor, n = depth.cave.tower, now = performance.now();
    for (const p of packsNear(n, pos.x, pos.z, PACK_NEAR)) {
      const had = F.packs.get(p.id);
      if (had?.mobs || (had && now - had.beatenAt < PACK_BACK_MS)) continue;
      const mobs = [];
      for (let k = 0; k < p.count; k++) {
        const a = Math.random() * Math.PI * 2, r = k ? 2 + Math.random() * 4 : 0;
        const m = creatures.spawnAt(p.kind, p.level + (k ? Math.round(Math.random() * 2 - 1) : 0), p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, { keep: true, depth: true, title: `${p.tier.name ? `${p.tier.name} ` : ''}${KINDS[p.kind].name}` });
        if (p.tier.size > 1) { m.body.scale.multiplyScalar(p.tier.size); m.height *= p.tier.size; m.radius *= p.tier.size; }
        if (p.tier.hp > 1) { m.maxHp = m.hp = Math.round(m.maxHp * p.tier.hp); m.tag.draw(1); }
        mobs.push(m);
      }
      F.packs.set(p.id, { mobs, x: p.x, z: p.z, beatenAt: 0 });
    }
    for (const [id, q] of F.packs) {
      if (!q.mobs) continue;
      if (q.mobs.every((m) => m.dead)) { q.mobs = null; q.beatenAt = now; continue; }
      if (Math.hypot(q.x - pos.x, q.z - pos.z) > PACK_FAR && !q.mobs.some((m) => m.angry && !m.dead)) {
        creatures.removeWhere((m) => q.mobs.includes(m) && !m.dead);
        F.packs.delete(id);
      }
    }
  }
  function tickFloor(dt) {
    const F = depth.floor, b = depth.built, n = depth.cave.tower;
    if ((F.badgeT -= dt) <= 0) { F.badgeT = 0.5; floorBadge(); }
    if ((F.checkT -= dt) > 0) return;
    F.checkT = 0.5;
    tickPacks();
    // the boss room, found
    if (!F.found && Math.hypot(pos.x - b.room.x, pos.z - b.room.z) < FIND_ROOM) {
      F.found = true;
      const c = game.character;
      c.ascent = { best: 0, ...c.ascent, found: [...(c.ascent?.found || []).filter((f) => f !== n), n].slice(-40) };
      game.touch('ascent');
      say(`You have found the boss room of Floor ${n}!`, 'exp');
    }
    // another climber's boss here already: it is the one, and when it falls the gate opens for you too
    const theirs = creatures.list.filter((m) => m.ghost && m.title?.endsWith(`Floor ${n}`) && m.boss);
    if (theirs.length) F.bossUp = true;
    if (!F.bossDown && theirs.some((m) => m.dead)) bossBeaten();
    // you walk into the boss room: its Floor Boss rises (unless someone else's is already there)
    if (!F.bossUp && !F.bossDown && b.inRoom(pos.x, pos.z)) {
      F.bossUp = true;
      const B = floorBoss(n);
      const boss = creatures.spawnAt(B.kind, B.level, b.room.boss.x, b.room.boss.z, { keep: true, depth: true, shared: true, boss: true, angry: true, bossHp: B.bossHp, title: B.title });
      boss.onDeath = bossBeaten;
      say(`${B.title} rises!`, 'hurt big');
    }
  }
  // a chest hidden in the land: treasure, or a trap that bites
  function openFloorChest(e) {
    if (e.open) { say('The chest is empty', 'note'); return; }
    depth.built.openSecret(e);
    if (e.fake) {
      const dmg = Math.max(1, Math.round(game.stats().hp * FAKE_CHEST.hurt));
      floatText(`-${dmg}`, pos.clone().add(new THREE.Vector3(0, bodyH, 0)), 'hurt');
      say('The chest snaps shut on your hand. It was a trap!', 'hurt');
      lastHurt = clock.elapsedTime;
      if (game.damage(dmg)) defeated({ kind: { name: 'a trap chest' } }, 'trap');
      return;
    }
    const n = depth.cave.tower, c = game.character, coins = chestCoins(n, depth.floor.first);
    const items = depth.floor.first ? [[c.level >= 20 ? 'big_potion' : 'potion', 1]] : [];
    for (const [id, k] of items) game.addItem(id, k);
    game.gainCoins(coins);
    say(`Treasure! +${money(coins)}`, 'exp');
    onEvent?.('chest', { coins, items: items.map(([id]) => ITEMS[id].name) });
  }
  // you stepped into the open Rising Gate: the floor is cleared (coins, your best floor), and the next one is built
  function riseFloor() {
    const n = depth.cave.tower, c = game.character, first = n > (c.ascent?.best || 0);
    game.gainCoins(floorCoins(n));
    if (first) { c.ascent = { ...c.ascent, best: n, at: Date.now() }; game.touch('ascent'); }
    say(`Floor ${n} cleared! +${money(floorCoins(n))}`, 'exp');
    onEvent?.('ascent-cleared', { floor: n, first });
    openDepths(floorCave(n + 1), depth.back);
  }
  // you fell on a floor below FALL_COSTS_LIFE: no life is lost, you wake in the Lobby with half your health
  function towerFall() {
    const n = depth.cave.tower;
    leaveDepths(true);
    game.heal(Math.ceil(game.stats().hp * 0.5));
    say(`You fall on Floor ${n}, and the tower carries you down to its Lobby. You lose no life below Floor ${FALL_COSTS_LIFE}, and the Teleporter can take you back to Floor ${n}`, 'hurt');
  }
  // (`quiet`: carried out of the tower, or going `on` to its next floor)
  function leaveDepths(quiet = false, on = false) {
    const { built, back, cave } = depth;
    creatures.removeWhere((m) => m.depth);
    colliders.remove(built.solid);
    scene.remove(built.group);
    built.dispose();
    setUnderground(null);
    depth = null;
    evacTimer.set(null);
    others.clear();
    pos.set(back.x, back.y ?? heightAt(back.x, back.z), back.z);
    heading = back.heading; yaw = heading + Math.PI; velY = 0; speedNow = 0; snapCam = true;
    if (built.open) land.update(pos.x, pos.z, 60); // (the land round the tower again; the rest streams in)
    scene.fog.density = quality.fog;
    scene.background = null;
    sky.setVisible(true);
    applyTime();
    if (cave.tower && !on) { ascent.badge(''); onEvent?.('ascent-end'); }
    if (!quiet) say(cave.tower ? 'Back in the Lobby of the tower' : 'Back in the daylight', 'note');
    onEvent?.('surface');
  }
  // ---------- inside a building ----------
  function applyIndoor() {
    sun.intensity = 0;
    hemi.intensity = 0.55;
    plainHemi();
    renderer.toneMappingExposure = 1;
    scene.fog.color.set('#1a120a');
    scene.fog.density = 0.004;
    scene.environment = null;
    stillAir();
    scene.background = new THREE.Color('#1a120a');
    lantern.intensity = 0;
    sky.setVisible(false);
  }
  let castleAccess = {}; // { emperor, guildMaster, guest } from the game
  function enterBuilding(shop) {
    if (!game || inside || depth) return;
    if (shop.id === 'castle' && !mayEnterCastle(castleAccess)) {
      say(castleDay() === 'council' ? 'Guard: "Emperors and Guild Masters only today."' : 'Guard: "Emperors and their invited guests only today."', 'hurt');
      onEvent?.('castle-denied', { day: castleDay() });
      return;
    }
    if (shop.id === 'guild' && (game.character.level || 1) < GUILD_HALL_LEVEL) {
      say(`Guard: "Hunters of level ${GUILD_HALL_LEVEL} and above only."`, 'hurt');
      onEvent?.('guild-denied', { level: GUILD_HALL_LEVEL });
      return;
    }
    if (sleeping) toggleSleep();
    const built = buildInterior(shop);
    setUnderground(built.sample);
    scene.add(built.group);
    colliders.add(built.solid);
    creatures.clear();
    others.clear(); // (the players in here are shown at the next report)
    // back outside: a step out of the door, facing away from it
    const out = Math.atan2(pos.x - shop.x, pos.z - shop.z);
    // (y: a door can stand up a flight of stairs, like the castle's; you come out at the same height)
    inside = { built, shop, leftExit: false, back: { x: shop.x, y: pos.y, z: shop.z, heading: heading + Math.PI } };
    pos.set(built.start.x, built.floorAt(built.start.x, built.start.z), built.start.z);
    heading = built.start.heading; yaw = heading + Math.PI; velY = 0; speedNow = 0; autoWalk = false; snapCam = true;
    void out;
    applyIndoor();
    say(shop.name, 'note');
    onEvent?.('indoors', { shop, kind: built.kind });
  }
  function leaveBuilding(toHall = false) {
    if (!inside) return;
    const { built, back } = inside;
    endBout(); // (a bout in the castle's Training Hall ends at the door)
    sitting = null;
    built.flushOrders?.(); // a drink still on its way is handed over at the door
    colliders.remove(built.solid);
    scene.remove(built.group);
    built.dispose();
    setUnderground(null);
    inside = null;
    others.clear();
    pos.set(back.x, groundAt(back.x, back.z, back.y ?? -Infinity), back.z);
    heading = back.heading; yaw = heading + Math.PI; velY = 0; speedNow = 0; snapCam = true;
    scene.fog.density = quality.fog;
    scene.background = null;
    sky.setVisible(true);
    applyTime();
    onEvent?.('outdoors');
    void toHall;
  }
  // inside a building: the counter, a spot, your bed, a meeting room's door or a chair (see useHere)
  function indoorUse(ok = ANY_PART) {
    const b = inside.built;
    if (sitting && ok('use_sit')) return ['Stand up', standUp, 'use_sit'];
    if (ok('use_talk') && b.counter && Math.hypot(pos.x - b.counter.x, pos.z - b.counter.z) < 2.6 && Math.abs(pos.y - b.counter.y) < 1) {
      return [b.kind === 'academy' ? 'Talk at the counter' : b.kind === 'castle' ? 'Head Butler' : `${inside.shop.name || 'The counter'}`, () => {
        if (inside.built.kind === 'academy') onEvent?.('academy', inside.shop.school);
        else onEvent?.(inside.shop.id === 'guild' ? 'guild' : inside.shop.id === 'castle' ? 'castle' : 'market', inside.shop.id);
      }, 'use_talk'];
    }
    const spot = ok('use_talk') && (b.spots || []).find((q) => Math.hypot(pos.x - q.x, pos.z - q.z) < q.r && Math.abs(pos.y - q.y) < 1);
    if (spot) return [{ guild: 'Guild requests', assess: 'Read your card at the crystal', recruit: 'Find a guild, or players for yours', 'castle-train': 'Training Master', crown: "The Emperor's seat" }[spot.event] || 'Use', () => onEvent?.(spot.event, inside.shop.id), 'use_talk'];
    // the bed in your room at the tavern: lie down and wake fully rested
    const bed = ok('use_sit') && (b.bedrooms || []).find((r) => Math.hypot(pos.x - r.bed.x, pos.z - r.bed.z) < 1.9 && pos.y > 2);
    if (bed) {
      return [game?.room()?.n === bed.n ? 'Sleep in your bed' : `Room ${bed.n}`, () => {
        if (game?.room()?.n !== bed.n) { say(`Room ${bed.n} isn't yours`, 'hurt'); return; }
        game.sleepInRoom();
        sleeping = true; inBed = bed.bed;
        say('You lie down in your bed and wake fully rested (move to get up)', 'exp');
        onEvent?.('slept-room');
      }, 'use_sit'];
    }
    const door = ok('use_open') && b.rooms.find((r) => onFloorOf(r) && Math.hypot(pos.x - r.door.x, pos.z - r.door.z) < 2);
    if (door) return ['Meeting room', () => onEvent?.('meeting-room', { id: door.id }), 'use_open'];
    const seat = ok('use_sit') && b.seats.filter((q) => Math.abs(q.y - pos.y) < 1).sort((p, q) => Math.hypot(p.x - pos.x, p.z - pos.z) - Math.hypot(q.x - pos.x, q.z - pos.z))[0];
    if (seat && Math.hypot(seat.x - pos.x, seat.z - pos.z) < 1.6) return ['Sit down', () => sitDown(seat), 'use_sit'];
    return null;
  }
  function useIndoors() {
    const use = indoorUse();
    if (use) use[1]();
    else say('Walk to the counter, a chair or a door and press ' + keyName(codeFor('interact')), 'note');
  }
  let sitting = null;
  function sitDown(seat) {
    sitting = seat;
    pos.set(seat.x, seat.y, seat.z);
    heading = seat.heading; velY = 0; speedNow = 0; autoWalk = false;
    say('You sit down', 'note');
  }
  function standUp() {
    if (!sitting) return;
    const s = sitting;
    sitting = null;
    pos.x = s.x + Math.sin(s.heading) * -0.6; pos.z = s.z + Math.cos(s.heading) * -0.6;
  }
  function poseSit(rig) {
    if (!rig.legs || !rig.arms) return;
    for (const leg of rig.legs) { leg.hip.rotation.x = -1.45; leg.knee.rotation.x = 1.45; }
    for (const arm of rig.arms) arm.shoulder.rotation.x = -0.35;
  }
  // meeting rooms you may be in: { room id -> until }, from the game
  let allowedRooms = {};
  // the tavern's bedrooms: only the one you rented lets you in
  function checkInn() {
    const b = inside.built;
    const room = (b.bedrooms || []).find((r) => pos.x > r.x0 && pos.x < r.x1 && pos.z > r.z0 && pos.z < r.z1);
    if (!room) return;
    const mine = game?.room();
    if (mine?.n === room.n) return;
    pos.set(room.door.x, b.floorAt(room.door.x, room.door.z), room.door.z);
    heading = Math.PI; yaw = heading + Math.PI; velY = 0; speedNow = 0; autoWalk = false;
    say(mine ? `That's not your room. Yours is Room ${mine.n}.` : `Room ${room.n} is locked. Rent a room at the counter downstairs.`, 'hurt');
  }
  let inBed = null; // the bed you're sleeping in
  // You walk out of the Training Hall (or the castle): the bout is over
  function endBout() { const b = inside?.bout; if (!b) return; b.stop(); b.onLeave?.(); }
  // Are you on a room's own floor (the castle has rooms above rooms), and within its walls?
  const onFloorOf = (r) => r.y === undefined || Math.abs(pos.y - r.y) < 3;
  const inRoom = (r) => onFloorOf(r) && pos.x > r.x0 && pos.x < r.x1 && pos.z > r.z0 && pos.z < r.z1;
  function checkRooms() {
    const b = inside.built;
    if (!b.rooms.length) return;
    const room = b.rooms.find(inRoom);
    if (!room || (allowedRooms[room.id] || 0) > Date.now()) return;
    // not yours (or your time is up): back out into the hallway
    const was = (allowedRooms[room.id] || 0) > 0;
    sitting = null;
    pos.set(room.door.x, b.floorAt(room.door.x, room.door.z), room.door.z);
    heading = Math.PI; yaw = heading + Math.PI; velY = 0; speedNow = 0; autoWalk = false;
    if (was) { delete allowedRooms[room.id]; say('Your time in the room is up', 'note'); onEvent?.('room-ended', { id: room.id }); } else { say(`The ${room.name} is locked`, 'hurt'); onEvent?.('meeting-room', { id: room.id }); }
  }

  // nests send out another monster now and then, while you're near and it still stands
  function tickNests(dt) {
    for (const n of depth.built.nests) {
      if (n.hp <= 0) continue;
      n.timer -= dt;
      if (n.timer > 0) continue;
      n.timer = 16;
      if (Math.hypot(pos.x - n.x, pos.z - n.z) > 35) continue;
      if (creatures.list.filter((m) => m.nest === n && !m.dead).length >= 3) continue;
      // (a nest's young are the cave's own level, a little under it; they used to hatch at YOUR level,
      //  so a Lv 10 den sent a Lv 183 player Lv 183 goblins: Mohammed, 2026-12-01)
      const lvl = depth.rift?.level ?? (depth.cave.tower ? towerLevel(depth.cave.tower) : caveLevel(depth.cave));
      const m = creatures.spawnAt(depth.built.theme.nest, lvl - 1 - Math.floor(Math.random() * 2), n.x + 1.5, n.z + 1.5, { keep: true, depth: true, nest: n, angry: true });
      m.state = 'chase';
    }
  }
  function mineVein(e) {
    const w = game?.weapon();
    e.hits -= w?.type === 'axe' || w?.type === 'mace' ? 2 : 1; // heavy heads break rock faster
    floatText('⛏', new THREE.Vector3(e.x, e.mesh.position.y + 1, e.z), 'dmg');
    if (e.hits > 0) return;
    // bigger veins break into more ore
    const [lo, hi] = e.size?.ore || [1, 3];
    const n = lo + Math.floor(Math.random() * (hi - lo + 1));
    if (!game.addItem(e.ore, n)) return;
    game.practise('mining', 8 * n);
    say(`+${n} ${ITEMS[e.ore].name}${e.size ? ` (${e.size.name.toLowerCase()} vein)` : ''}`, 'exp');
    colliders.remove([e]);
    depth.built.removeSolid(e);
  }
  function hitNest(e) {
    const s = game.stats();
    const dmg = Math.max(1, Math.round((game.weapon()?.magic ? s.matk * buffed('matk') : s.atk) * buffed('atk') * (0.9 + Math.random() * 0.2)));
    e.hp -= dmg;
    floatText(`${dmg}`, new THREE.Vector3(e.x, e.mesh.position.y + 1.2, e.z), 'dmg');
    if (e.hp > 0) return;
    const lvl = game.character.level;
    const exp = Math.round(5 + lvl * 2), coins = Math.round(15 + lvl * 4);
    game.gainExp(exp); game.gainCoins(coins);
    floatText(`+${exp} EXP`, new THREE.Vector3(e.x, e.mesh.position.y + 1.8, e.z), 'exp');
    say(`Nest destroyed! +${money(coins)}`, 'exp');
    colliders.remove([e]);
    depth.built.removeSolid(e);
  }
  // A hard cave's dangers: traps go off under your feet (jump a plate and it can't catch you), a
  // fall into a chasm hurts and you climb back out where you jumped from, and a cracked wall nearby
  // lets a cold draught through
  let safeAt = null, pitTime = 0, openAt = null, stuckT = 0;
  function tickDangers(dt, t) {
    const b = depth.built;
    if (dead) return;
    // never stuck in the rock: whatever put you there (a dash, a blow, a roll, a lag spike), if you
    // stand inside a wall or under the floor for a moment you are put back where you last stood clear
    const inRock = !b.openAt(pos.x, pos.z), under = !b.inPit(pos.x, pos.z) && pos.y < b.floorAt(pos.x, pos.z) - 1.5;
    if (!inRock && !under) { stuckT = 0; if (b.openAt(pos.x, pos.z, bodyR)) openAt = { x: pos.x, z: pos.z }; }
    else if ((stuckT += dt) > 0.25) {
      const to = openAt || b.start;
      pos.set(to.x, b.floorAt(to.x, to.z), to.z);
      velY = 0; speedNow = 0; autoWalk = false; snapCam = true; stuckT = 0;
    }
    if (!airborne) {
      const tr = b.trapAt(pos.x, pos.z, t);
      if (tr) {
        const dmg = Math.max(1, Math.round(game.stats().hp * tr.hurt));
        floatText(`-${dmg}`, pos.clone().add(new THREE.Vector3(0, bodyH, 0)), 'hurt');
        say(tr.say, 'hurt');
        lastHurt = clock.elapsedTime;
        if (game.damage(dmg)) { defeated({ kind: { name: tr.name } }, 'trap'); return; }
      }
      if (b.inPit(pos.x, pos.z)) {
        pitTime += dt;
        if (pitTime > 1.5 && safeAt) {
          pos.set(safeAt.x, b.floorAt(safeAt.x, safeAt.z), safeAt.z);
          velY = 0; speedNow = 0; autoWalk = false; snapCam = true; pitTime = 0;
          say('You climb back out of the chasm', 'note');
        }
      } else { pitTime = 0; safeAt = { x: pos.x, z: pos.z }; }
    }
    const c = b.crackNear(pos.x, pos.z);
    if (c) { c.hinted = true; say('A cold draught seeps through a crack in the wall…', 'note'); }
  }
  // a cracked wall in a cave: heavy weapons break it faster; behind it is a secret room
  function hitCrack(c) {
    const w = game?.weapon();
    floatText('⛏', new THREE.Vector3(c.x, c.mesh.position.y + 1, c.z), 'dmg');
    if (!depth.built.hitCrack(c, w?.type === 'axe' || w?.type === 'mace' ? 2 : 1)) return;
    colliders.remove(c.parts);
    say('The wall gives way. A secret passage!', 'exp');
  }
  // a secret room's chest: coins, some of the cave's ore and a potion, for whoever finds it
  function openSecretChest(e) {
    if (e.open) { say('The chest is empty', 'note'); return; }
    const c = game.character, cave = depth.cave;
    const coins = Math.round((25 + c.level * 6) * SIZES[cave.size].chambers / 2);
    const items = [];
    for (let i = 0; i < 2 + Math.floor(Math.random() * 2); i++) items.push([pickOre(caveOres(cave, 1), Math.random, 0.5), 1 + Math.floor(Math.random() * 2)]);
    items.push([c.level >= 20 ? 'big_potion' : 'potion', 1]);
    for (const [id, n] of items) game.addItem(id, n);
    game.gainCoins(coins);
    depth.built.openSecret(e);
    say(`A hidden treasure! +${money(coins)}`, 'exp');
    onEvent?.('chest', { coins, items: items.map(([id, n]) => `${n > 1 ? `${n} ` : ''}${ITEMS[id].name}`) });
    onEvent?.('guard-beaten', `secret:${cave.id}`);
  }
  function openChest(e) {
    if (e.village) { openVillageChest(e); return; }
    if (e.secret) { openSecretChest(e); return; }
    if (e.floor) { openFloorChest(e); return; }
    if (e.open) { say('The chest is empty', 'note'); return; }
    if (!e.unlocked) { say('Locked tight. Beat the boss to open it', 'hurt'); return; }
    const c = game.character;
    // (a Floor Boss's chest in the Tower of Ascent: as rich as its floor is high)
    const loot = chestLoot(depth.cave.tower ? lootCave({ region: 'heart', kind: 'tower', level: towerLevel(depth.cave.tower) }) : depth.cave, c.cls, c.level);
    for (const [id, n] of loot.items) game.addItem(id, n);
    game.gainCoins(loot.coins);
    depth.built.openChest();
    say(`+${money(loot.coins)} and treasure!`, 'exp');
    onEvent?.('chest', { coins: loot.coins, items: loot.items.map(([id, n]) => `${n > 1 ? `${n} ` : ''}${ITEMS[id].name}`) });
  }

  // The use key (E): open a chest, pick up a torch or pack up your tent, whichever is closest at hand
  let inZone = null, atStall = null, atKeeper = null;
  // the shop door or market stall you're standing at, if any
  function shopNear(x, z) {
    for (const s of sites) {
      const list = s.built?.shops || [...(s.built?.market ? [{ ...s.built.market, name: MARKETS[s.built.market.id].name }] : []), ...(s.built?.kiosk ? [s.built.kiosk] : [])];
      for (const shop of list) if (Math.hypot(shop.x - x, shop.z - z) < 4.5) return shop;
    }
    return null;
  }
  // a fallen monster's wreck you can strip for Scrap Metal, struts and skin (E beside it), before it falls apart
  const corpseNear = (x, z, r) => creatures?.list.filter((m) => canHarvest(m) && !m.kind.animal && Math.hypot(m.x - x, m.z - z) < r).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0] || null;
  function harvestBody(m) {
    const got = harvest(m);
    if (!got) return;
    for (const [id, n] of got) game.addItem(id, n);
    game.practise('butchery', 10);
    say(`You strip the wreck: ${got.map(([id, n]) => `${n} ${ITEMS[id].name}`).join(', ')}`, 'exp');
  }
  // Taming a worn-out dragon or wyvern with a Dragon Bridle (see creatures.js and data/mounts.mjs)
  function tameBeast(m) {
    const id = m.kind.beastId, name = m.kind.name.toLowerCase();
    const need = Math.ceil(m.level / 2);
    if (!game.has('dragon_bridle')) { say(`The ${name} is worn out. Use a Dragon Bridle on it now to tame it (the Shop or a Farm Stand sell them, from level 195)`, 'note'); return; }
    if (game.character.level < need) { say(`The ${name} is too strong for you to tame. You need to be level ${need} or more`, 'note'); return; }
    game.removeItem('dragon_bridle', 1);
    // (every offering of meat it has eaten helps the bridle hold)
    const ok = Math.random() < Math.min(0.95, BEAST_TAME[id] + (m.trust || 0) * OFFER_BRIDLE);
    if (creatures.tame(m, ok)) {
      beastIsYours(m);
      say(`You throw the bridle over the ${name}'s head and hold on… it bows its head to you. It is yours! Press ${keyOrName('mount')} beside it to climb on`, 'exp');
    } else say(`The ${name} throws off the bridle and tears it apart! It takes to the sky again…`, 'hurt');
  }
  // a thing lying at your feet goes into your bag (the server says whether you got there first)
  function pickUp() {
    const d = drops.nearest(pos.x, pos.z, PICK_NEAR);
    if (!d) return false;
    drops.hide(d.id, true);
    onEvent?.('pickup', { id: d.id, item: d.item, name: dropName(d.item), then: (ok, gone) => {
      if (ok || gone) dropGone(d.id); else drops.hide(d.id, false);
    } });
    return true;
  }
  // it was picked up, eaten or taken: gone from here, and from the games of players close by
  function dropGone(id) { drops.remove(id); share({ k: 'gone', n: id }); }
  // Off your boat: onto the ground or pier beside her, or over the side into the water
  function stepOff(quiet = false) {
    const out = sailing.out();
    const to = sailing.leave(quiet || !!tieUpSpot(out));
    if (!to) return;
    pos.set(to.x, to.y ?? sample(to.x, to.z, tmpS).water - bodyH * 0.7, to.z);
    velY = 0; airborne = false; speedNow = 0; autoWalk = false;
    // brought in beside her own berth: she is tied up there (and waits for you in the marina)
    const h = tieUpSpot(out);
    if (h) { sailing.remove(); harbours.refresh(); if (!quiet) say(`You tie the ${BOATS[out.id].name} up at her berth in ${h.name}. She waits for you there`, 'note'); }
  }
  // the harbour where your boat (one you own) is beside her own berth, or null
  function tieUpSpot(out) {
    if (!out || out.hire) return null;
    const h = harbourNear(out.x, out.z, HARBOUR_R);
    if (!h || !game.berthAt(h.id, out.id)) return null;
    const sl = berthSlot(h, out.id);
    return Math.hypot(sl.x - out.x, sl.z - out.z) < 40 ? h : null;
  }
  // Aboard your boat where she lies at her berth: she is yours to sail from there (another boat of
  // yours that was out is taken back by the harbour's crew)
  function boardAtBerth(tied) {
    const out = sailing.out();
    if (out && out.id !== tied.id) say(out.hire ? `The harbour's crew takes the hired ${BOATS[out.id].name} back` : `The harbour's crew brings your ${BOATS[out.id].name} in and keeps her for you`, 'note');
    sailing.launch(tied.id, tied.x, tied.z, tied.heading, 0);
    harbours.refresh();
    sailing.interact();
  }
  // The skipper sails her to harbour `id`: to her own berth there if she has one, else to the
  // harbour's mooring for a boat like her
  function sailTo(id) {
    const h = harbourById(id), out = sailing?.out();
    if (!h || !out || !sailing.aboard) return 'aboard';
    const slot = !out.hire && game.berthAt(h.id, out.id) ? berthSlot(h, out.id) : berth(h, out.id);
    sailing.sailTo(h, slot, harbourNear(out.x, out.z, HARBOUR_R + 100));
    return 'ok';
  }
  // the voyage is over: arrived, no way there, or aground for good
  function voyageEnd(end) {
    const v = lastVoyage, name = v ? v.to.name : 'harbour';
    if (end === 'here') say(`The skipper brings her in at ${name}. Press ${keyName(codeFor('interact'))} to step off`, 'exp');
    else if (end === 'none') say(`The skipper shakes his head: there is no way to ${name} by sea for this boat`, 'note');
    else say('The skipper can\'t find a way through here. The helm is yours', 'note');
  }
  let lastVoyage = null;
  // A creature you tamed becomes your pet where it stands, and stays the creature it was: the same
  // size, colour, speed and strength (its nature), and for a great beast the level it had in the wild
  function adoptPet(item, m, level) {
    const c = game.character;
    c.pets ??= {};
    if (!c.pets[item] || game.count(item) <= 1) c.pets[item] = newPet(item, { seed: m.seed, level });
    riding?.adopt(item, m.x, m.z, m.heading);
  }
  function beastIsYours(m) {
    const item = `tamed_${m.kind.beastId}`;
    if (m.lair && game.character.grudges?.[m.lair.id]) delete game.character.grudges[m.lair.id];
    game.addItem(item, 1);
    adoptPet(item, m, m.level);
    onEvent?.('tamed', { id: m.kind.beastId });
  }
  // Offering meat to a dragon or wyvern (E with raw meat in your bag, and nothing nearer to use):
  // it comes down, eats, and leaves you be for a minute. After enough offerings it is yours without
  // a fight or a bridle (see data/pets.mjs OFFER_FEEDS). You must be at least half its level.
  function offerMeat() {
    const meat = !riding?.riding && offerItem((id) => game.has(id));
    const m = meat && creatures.beastToFeed(pos.x, pos.z, 120);
    if (!m) return false;
    const name = m.kind.name.toLowerCase(), need = Math.ceil(m.level / 2);
    if (game.character.level < need) { say(`The ${name} will take nothing from one so weak. You need to be level ${need} or more`, 'note'); return true; }
    game.removeItem(meat, 1);
    creatures.offer(m, pos.x + Math.sin(heading) * 7, pos.z + Math.cos(heading) * 7);
    say(`You throw the ${ITEMS[meat].name.toLowerCase()} down in front of you. The ${name} senses it and comes down to take it…`, 'note');
    return true;
  }
  function beastFed(m) {
    const name = m.kind.name.toLowerCase(), need = OFFER_FEEDS[m.kind.beast.shape] || OFFER_FEEDS.dragon;
    if (m.trust < need) { say(`The ${name} takes it in, and looks at you for a long moment (${m.trust} of ${need} offerings). It leaves you be for a minute: offer it a drained cell again ({key:use_animal}), or strike it and lose its trust`, 'exp'); return; }
    creatures.tame(m, true);
    beastIsYours(m);
    say(`The ${name} takes the cell from your hand and lowers its head to you. It trusts you: it is yours! Press ${keyOrName('mount')} beside it to climb on`, 'exp');
  }
  // What the use key (F) does where you stand: [what the prompt on screen says, do it, which Use part
  // it is], or null. The first that fits wins, in this order (the prompt and the key always agree).
  // ok(part) says which Use parts this press may do (Controls → Use key: a part with a key of its own
  // is done by that key, and the Use key leaves it alone)
  function useHere(ok = ANY_PART) {
    if (!game || dead) return null;
    if (ok('use_open')) {
      const chest = colliders.near(pos.x, pos.z, 3).find((e) => e.kind === 'chest' && Math.hypot(e.x - pos.x, e.z - pos.z) - e.r < 1.6);
      if (chest) return ['Open the chest', () => openChest(chest), 'use_open'];
    }
    if (inside) return indoorUse(ok);
    if (depth) { const u = ok('use_open') && depth.built.useLabel?.(pos.x, pos.z, onEvent); return u ? [...u, 'use_open'] : null; }
    if (sitting && ok('use_sit')) return ['Stand up', standUp, 'use_sit'];
    const tower = ok('use_open') && ascent?.useLabel(pos.x, pos.z);
    if (tower) return [...tower, 'use_open'];
    if (ok('use_talk') && swimming && seaCities.traderNear(pos.x, pos.y, pos.z)) return ['Trade with the Tidekin', () => onEvent?.('market', 'merfolk'), 'use_talk'];
    // your boat: off her if you are aboard, aboard if you stand beside her
    // (on her deck: at her helm, take it or talk to your skipper; at it, let it go; elsewhere, step off)
    if (ok('use_board')) {
      if (sailing?.aboard) {
        const skipper = () => onEvent?.('harbour', { who: 'skipper', harbour: harbourNear(pos.x, pos.z, HARBOUR_R + 100) });
        const what = sailing.helmName();
        if (sailing.steering) return what === 'oars' ? (game.skipper() ? ['Talk to your skipper', skipper, 'use_board'] : ['Step off the boat', () => stepOff(), 'use_board']) : [`Let go of the ${what}`, () => sailing.leaveHelm(), 'use_board'];
        if (sailing.nearHelm()) return game.skipper() ? ['Talk to your skipper', skipper, 'use_board'] : [`Take the ${what}`, () => sailing.takeHelm(), 'use_board'];
        return ['Step off the boat', () => stepOff(), 'use_board'];
      }
      const bo = sailing?.near() && sailing.out();
      if (bo) return [`Board the ${BOATS[bo.id].name}`, () => sailing.interact(), 'use_board'];
      const tied = harbours.berthedAt(pos.x, pos.z);
      if (tied) return [`Board your ${BOATS[tied.id].name}`, () => boardAtBerth(tied), 'use_board'];
    }
    const quay = ok('use_talk') && harbours.at(pos.x, pos.z);
    if (quay?.who) return [quay.who === 'wright' ? 'Talk to the Shipwright' : 'Talk to the Harbour Master', () => onEvent?.('harbour', quay), 'use_talk'];
    const seat = ok('use_sit') && colosseumHere()?.seatNear(pos.x, pos.z, pos.y);
    if (seat) return ['Sit down', () => { sitDown(seat); onEvent?.('colosseum-seat'); }, 'use_sit'];
    if (ok('use_pickup')) {
      if (game.character.torches?.some((q) => Math.hypot(q.x - pos.x, q.z - pos.z) < 2.2)) {
        return ['Pick up the torch', () => { const took = game.takeTorch(pos.x, pos.z); if (took === 'none') return; say(took === 'ok' ? 'Torch picked up' : 'Your bag is full', took === 'ok' ? 'note' : 'hurt'); drawTorches(); }, 'use_pickup'];
      }
      const drop = drops.nearest(pos.x, pos.z, PICK_NEAR);
      if (drop) return [`Pick up the ${dropName(drop.item)}`, pickUp, 'use_pickup'];
      const wood = felling?.woodNear(pos.x, pos.z);
      if (wood?.length) return [`Pick up the wood (${wood.reduce((a, [, n]) => a + n, 0)})`, pickUpWood, 'use_pickup'];
      if (nearTent(pos.x, pos.z, TENT_IN + 1)) return ['Pack up your tent', pitchTent, 'use_pickup'];
    }
    if (ok('use_talk')) {
      const stand = standNear(pos.x, pos.z);
      if (stand) return [stand.mine ? 'Your display stand' : 'Look at the stand', () => onEvent?.('stand', stand), 'use_talk'];
      if (myAnvilNear(pos.x, pos.z)) return ['Use your anvil', () => onEvent?.('anvil'), 'use_talk'];
    }
    if (ok('use_open')) {
      const box = storeNear(pos.x, pos.z);
      if (box) return [box.mine ? `Open your ${ITEMS[box.piece.t].name.toLowerCase()}` : `${box.owner}'s chest (locked)`, () => onEvent?.('storechest', box), 'use_open'];
    }
    const bed = ok('use_farm') && crops?.useLabelFirst();
    if (bed) return [bed, () => crops.interactFirst(), 'use_farm'];
    if (ok('use_animal')) {
      // food it eats in your hand, on foot beside your own hungry mount: feed it that (never while you
      // ride it: Mohammed saw "Feed your Galemane" all the time in the saddle)
      const food = heldNow(), mine = food && riding?.eats(food) && riding.mount();
      if (mine && !mine.riding && !mine.coming && mine.fed < 95 && Math.hypot(mine.x - pos.x, mine.z - pos.z) < (riding.companion() ? riding.companion().reach + 1 : 3.5)) {
        return [`Give your ${ITEMS[mine.item]?.name.toLowerCase() || 'mount'} the ${ITEMS[food].name.toLowerCase()}`, () => riding.feed(food), 'use_animal'];
      }
      const stock = livestock?.useLabel();
      if (stock) return [stock, () => livestock.collect(), 'use_animal'];
    }
    const farm = husbandry.useLabel();
    if (farm && ok(farm[1])) return [farm[0], () => husbandry.interact(), farm[1]];
    const nest = ok('use_animal') && !riding?.riding && hatchery?.useLabel();
    if (nest) return [nest, () => hatchery.interact(), 'use_animal'];
    const worn = ok('use_animal') && !riding?.riding && creatures.downedNear(pos.x, pos.z, 4);
    if (worn) return [`Tame the ${worn.kind.name.toLowerCase()}`, () => tameBeast(worn), 'use_animal'];
    const dig = ok('use_farm') && crops?.useLabel();
    if (dig) return [dig, () => crops.interact(), 'use_farm'];
    if (ok('use_body')) {
      const soul = soulNear();
      if (soul) return [`Bind the ${(soul.title || soul.kind.name).replace(/^Wild /, '').toLowerCase()}'s gem`, () => bindSoul(soul), 'use_body'];
      const body = corpseNear(pos.x, pos.z, 2.4);
      if (body) return [`Strip the ${body.kind.name.toLowerCase()} wreck`, () => harvestBody(body), 'use_body'];
    }
    if (ok('use_talk')) {
      const well = oil?.near(pos.x, pos.z);
      if (well) return ['Oil derrick', () => onEvent?.('derrick', well), 'use_talk'];
      const seep = oil?.seepAt(pos.x, pos.z);
      if (seep) return ['Look at the oil', () => onEvent?.('oil-spot', seep), 'use_talk'];
      const van = caravans.traderNear(pos.x, pos.z);
      if (van) return [van.label, () => onEvent?.('caravan', van), 'use_talk'];
      const legend = legends?.near();
      if (legend) return [`Talk to ${legend.name}`, () => onEvent?.('legend', legend), 'use_talk'];
      const doc = surgeon?.near();
      if (doc) return [`Talk to ${doc.name}`, () => onEvent?.('surgeon', doc), 'use_talk'];
      const npc = npcNear(pos.x, pos.z);
      if (npc) return [`Talk to ${npc.name || 'them'}`, () => talkTo(npc), 'use_talk'];
      const shop = shopNear(pos.x, pos.z);
      if (shop?.building) return [`Go into ${shop.name || 'the building'}`, () => enterBuilding(shop), 'use_talk'];
      if (shop?.id === 'bank_kiosk') return ['Bank kiosk', () => onEvent?.('kiosk', shop.place), 'use_talk'];
      if (shop) return [shop.name || 'Shop', () => onEvent?.(shop.id === 'guild' ? 'guild' : 'market', shop.id), 'use_talk'];
    }
    if (ok('use_open')) {
      const door = doorsNear(pos.x, pos.z, 4).sort((a, b) => Math.hypot(a.d.x - pos.x, a.d.z - pos.z) - Math.hypot(b.d.x - pos.x, b.d.z - pos.z))[0];
      if (door && Math.hypot(door.d.x - pos.x, door.d.z - pos.z) < 3.5) return ['Open / close the door', () => useDoor(door), 'use_open'];
    }
    return null;
  }
  // The use key: whatever is in front of you; with nothing there it does nothing (only the Attack
  // key, a click or the fist button swing your weapon). code: the key pressed (null: the on-screen
  // prompt was tapped, which does whatever it shows)
  function interact(code = null) {
    if (!game || dead || riding?.flyer()) return;
    const pad = isPad(code), main = !code || keyIs(code, 'interact');
    // the Use parts this key does: its own parts, and (the Use key) every part with no key of its own
    const ok = !code ? ANY_PART : (part) => keyIs(code, part) || (main && !ownKey(part, pad));
    if (!inside && !depth && !sitting && ok('use_animal') && useFeather(false) !== 'none') return;
    const use = useHere(ok);
    if (use) use[1]();
    else if (inside) { if (main) useIndoors(); } // (says where to go)
    else if (!depth && ok('use_animal')) offerMeat();
  }

  // ---------- the Potion-Maker a Businessman hires: walks a few steps behind you ----------
  let helper = null;
  function refreshHelper() {
    const want = !!game?.makerHired();
    if (want === !!helper) return;
    if (helper) { scene.remove(helper.body); helper = null; return; }
    const body = buildCharacter({ race: 'elf', form: 'humanoid', look: { hair: '#c8c8c8' } });
    wearGear(body, { body: { ...ITEMS.mage_robe, look: { color: '#3d6b3a', robe: true } }, head: { ...ITEMS.mage_hat, look: { color: '#2e4f2c', hat: true } } });
    helper = { body, x: pos.x - Math.sin(heading) * 2.5, z: pos.z - Math.cos(heading) * 2.5, heading };
    scene.add(body);
  }
  function moveHelper(dt, t) {
    if (!helper) return;
    // keep about 2.5 m behind and to one side
    const tx = pos.x - Math.sin(heading) * 2.2 + Math.cos(heading) * 1.2, tz = pos.z - Math.cos(heading) * 2.2 - Math.sin(heading) * 1.2;
    const dx = tx - helper.x, dz = tz - helper.z, d = Math.hypot(dx, dz);
    let speed = 0;
    if (d > 40) { helper.x = tx; helper.z = tz; }
    else if (d > 0.4) {
      speed = Math.min(d * 2.5, RUN * 1.2);
      stepFollower(helper, helper.x + (dx / d) * speed * dt, helper.z + (dz / d) * speed * dt);
      helper.heading = Math.atan2(dx, dz);
    } else helper.heading = heading;
    helper.body.position.set(helper.x, heightAt(helper.x, helper.z), helper.z);
    helper.body.rotation.y = helper.heading;
    animateCharacter(helper.body, t, speed / WALK * 1.6);
  }

  // ---------- a bodyguard hired at the guild: follows you and fights what comes near ----------
  let guard = null;
  const GUARD_GEAR = {
    novice: { weapon: 'iron_sword', body: 'leather_armor', head: 'leather_cap' },
    veteran: { weapon: 'steel_sword', body: 'chainmail', head: 'iron_helm' },
    elite: { weapon: 'steel_sword', body: 'knight_plate', head: 'knight_helm' },
  };
  function refreshGuard() {
    const g = game?.guard();
    if (guard && (!g || g.tier !== guard.tier)) { scene.remove(guard.body); guard = null; }
    if (!g || guard) return;
    const race = ['dwarf', 'elf', 'beastkin', 'giant'][Math.floor(Math.random() * 4)];
    const body = buildCharacter({ race, form: 'humanoid' });
    wearGear(body, Object.fromEntries(Object.entries(GUARD_GEAR[g.tier]).map(([k, id]) => [k, ITEMS[id]])));
    guard = { tier: g.tier, body, x: pos.x - Math.sin(heading) * 2.5, z: pos.z - Math.cos(heading) * 2.5, heading, swing: 0, target: null };
    scene.add(body);
    say(`Your ${BODYGUARDS[g.tier].name} falls in beside you`, 'note');
  }
  function moveGuard(dt, t) {
    if (!guard) { if (game?.guard() && !dead) refreshGuard(); return; }
    if (!game?.guard()) { refreshGuard(); say('Your bodyguard\'s time is up. They head back to the guild', 'note'); return; }
    guard.body.visible = !inside && !depth;
    if (inside || depth) return;
    guard.swing = Math.max(0, guard.swing - dt);
    // the nearest monster that is close to you (or already its target)
    if (guard.target && (guard.target.dead || guard.target.hp <= 0 || Math.hypot(guard.target.x - pos.x, guard.target.z - pos.z) > 25)) guard.target = null;
    if (!guard.target) guard.target = creatures.list.filter((m) => !m.dead && m.hp > 0 && (!m.kind.animal || m.kind.aggressive) && Math.hypot(m.x - pos.x, m.z - pos.z) < 12).sort((a, b) => Math.hypot(a.x - pos.x, a.z - pos.z) - Math.hypot(b.x - pos.x, b.z - pos.z))[0] || null;
    const m = guard.target;
    let tx, tz, reach = 0.4;
    if (m) { tx = m.x; tz = m.z; reach = m.radius + 1.1; } else { tx = pos.x - Math.sin(heading) * 2.2 - Math.cos(heading) * 1.2; tz = pos.z - Math.cos(heading) * 2.2 + Math.sin(heading) * 1.2; }
    const dx = tx - guard.x, dz = tz - guard.z, d = Math.hypot(dx, dz);
    let speed = 0;
    if (d > 60) { guard.x = pos.x; guard.z = pos.z; }
    else if (d > reach) {
      speed = Math.min(d * 2.5, RUN * 1.25);
      stepFollower(guard, guard.x + (dx / d) * speed * dt, guard.z + (dz / d) * speed * dt);
      guard.heading = Math.atan2(dx, dz);
    } else if (m) {
      guard.heading = Math.atan2(dx, dz);
      if (guard.swing === 0) {
        guard.swing = 1.1;
        const dmg = Math.max(1, Math.round(guardHit(guard.tier) * (0.85 + Math.random() * 0.3) * gapShrink(BODYGUARDS[guard.tier].level, m.level)));
        floatText(`-${dmg}`, new THREE.Vector3(m.x, (m.y ?? heightAt(m.x, m.z)) + m.height, m.z), 'hit');
        finishHit(m, creatures.hit(m, dmg, 'slash'));
      }
    } else guard.heading = heading;
    guard.body.position.set(guard.x, groundAt(guard.x, guard.z, -Infinity), guard.z);
    guard.body.rotation.y = guard.heading;
    animateCharacter(guard.body, t, speed / WALK * 1.6);
    // a swing of the sword arm
    const arm = guard.body.userData.rig?.arms?.[0];
    if (arm) { const k = guard.swing > 0.6 ? (1.1 - guard.swing) / 0.5 : 0; arm.shoulder.rotation.x = k > 0 ? -2.6 + k * 2.4 : READY[0]; arm.elbow.rotation.x = READY[1]; }
  }

  // ---------- a Soulbinder's host: beaten monsters bound and raised as soldiers (host.js, data/host.mjs) ----------
  const host = createHost(scene, {
    groundAt: (x, z) => groundAt(x, z, pos.y + 1.5),
    step: stepFollower,
    player: () => ({ x: pos.x, z: pos.z, heading, foe: lastFoe?.m || null }),
    onBlow(m, dmg, s) {
      dmg = Math.max(1, Math.round(dmg * gapShrink(s.soul.level, m.level)));
      floatText(`${dmg}`, new THREE.Vector3(m.x, m.y + m.height + 0.2, m.z), 'dmg');
      finishHit(m, creatures.hit(m, dmg, 'slash'));
    },
    onFell(s) { say(`Your ${s.soul.title.toLowerCase()} is beaten. Its gem goes back into your Gem Lantern to rest for ${REST_SECS / 60} minutes`, 'hurt'); game.touch('bag'); },
    floatText,
  });
  // ---------- gear and gadgets (gadgets.js, data/gadgets.mjs) ----------
  // the foes round you for the drone and the Scanner: monsters (only those fighting you, or the one
  // you are locked on to, unless `all`), and players (out where players may fight, unless `all`)
  function gadgetFoes(range, all = false) {
    const out = [], lvl = game?.character.level || 1;
    for (const m of creatures.list) {
      if (m.dead || m.hp <= 0 || m.farm || m.noHit) continue;
      const dx = m.x - pos.x, dz = m.z - pos.z;
      if (Math.abs(dx) > range || Math.abs(dz) > range) continue;
      const d = Math.hypot(dx, dz);
      if (d > range || (!all && m !== lockOn && !m.angry)) continue;
      out.push({ ref: m, monster: true, locked: m === lockOn, fighting: !!m.angry, dist: d, x: m.x, y: m.y, z: m.z, height: m.height,
        name: m.title || m.kind.name, level: m.level, hpShare: m.hp / Math.max(1, m.maxHp), strong: !m.wb && gapShrink(lvl, m.level) < 0.3, boss: !!(m.boss || m.chief || m.kind.beast?.king) });
    }
    if (all || onFightingGround()) {
      const place = placeNow();
      for (const o of others.targets(pos.x, pos.z, range)) {
        if (!all && place === 'out' && !fightingGround('out', o.x, o.z)) continue;
        const d = Math.hypot(o.x - pos.x, o.z - pos.z);
        if (d > range) continue;
        out.push({ ref: o.id, player: true, hitMeAt: pvpHitBy.get(o.id) || 0, dist: d, x: o.x, y: o.y, z: o.z, height: o.height, name: o.name, live: () => others.get(o.id) });
      }
    }
    return out;
  }
  gadgets = createGadgets(scene, {
    me: () => ({ x: pos.x, y: pos.y, z: pos.z, heading, height: bodyH, dead: !!dead }),
    foes: gadgetFoes,
    shootMonster(m, mult) {
      const s = game.stats();
      let dmg = droneDamage(s.atk * buffed('atk'), mult, m.def || 0);
      if (!m.wb) dmg = Math.max(1, Math.round(dmg * gapShrink(game.character.level, m.level)));
      floatText(`${dmg}`, new THREE.Vector3(m.x, m.y + m.height + 0.2, m.z), 'dmg');
      fight.fought(clock.elapsedTime);
      finishHit(m, creatures.hit(m, dmg, 'pierce'));
      return dmg;
    },
    shootPlayer: (id, gid) => pvp?.hit({ k: 'gadget', id: gid, o: [id] }),
    heal: (n) => game?.heal(n),
    maxHp: () => game?.stats().hp || 1,
    hurtAt: () => lastHurt,
    say: (text, kind) => say(text, kind),
    sparks: (x, y, z, kind, n) => fight.sparks(x, y, z, kind, n),
    layer: floatLayer,
    toScreen(x, y, z) {
      const v = scanV.set(x, y, z).project(camera);
      if (v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) return null;
      return { x: (v.x + 1) / 2 * viewW, y: (1 - v.y) / 2 * viewH };
    },
  });
  const scanV = new THREE.Vector3();
  const isBinder = () => game?.character.cls === 'soulbinder';
  const hostOf = () => (game.character.host ??= { order: 'fight', souls: [], next: 1 });
  let hostSyncT = 0;
  function tickHost(dt, t) {
    if (!game) return;
    const on = isBinder() && !dead;
    if ((hostSyncT -= dt) <= 0) {
      hostSyncT = 2;
      if (on) { host.setLevel(game.character.level); host.sync(hostOf(), game.character.level); } else host.clear();
    }
    if (on) host.update(dt, t, hostOf().order, creatures.list, !!inside || !!depth || !!riding?.flying);
  }
  // the fallen monster beside you whose soul you could bind now, or null
  function soulNear() {
    if (!isBinder() || inside || depth) return null;
    let best = null, bd = BIND_REACH;
    for (const m of creatures.list) {
      if (!m.dead || m.dead > BIND_SECS || m.bindTried || unbindable(m)) continue;
      const d = Math.hypot(m.x - pos.x, m.z - pos.z) - m.radius;
      if (d < bd) { bd = d; best = m; }
    }
    return best;
  }
  function bindSoul(m) {
    const c = game.character, h = hostOf(), cap = hostCap(c.level), name = (m.title || m.kind.name).replace(/^Wild /, '');
    if (h.souls.length >= cap) { say(`Your host is full (${cap} gems). Set a soldier free in the Pets window (${keyName(codeFor('pets'))}), or grow in level to hold more`, 'note'); return; }
    const cost = bindCost(m.level);
    if (c.sp < cost) { say(`Binding this gem takes ${cost} GP`, 'note'); return; }
    c.sp -= cost;
    game.touch('sp');
    m.bindTried = true;
    const at = new THREE.Vector3(m.x, m.y + 1.2, m.z);
    if (Math.random() >= bindChance(c.level, m.level, c.stats.int)) {
      floatText('The gem slips away', at, 'note');
      say(`The ${name}'s gem slips through your fingers. Stronger gems are harder to hold`, 'note');
      return;
    }
    const soul = newSoul(m, h.next++);
    h.souls.push(soul);
    creatures.removeWhere((q) => q === m);
    host.sync(h, c.level);
    floatText('Bound!', at, 'crit');
    say(host.shown(soul.id) ? `The ${name}'s gem is bound to you. It rises again as a soldier of your host (${h.souls.length} of ${cap})`
      : `The ${name}'s gem is bound to you and waits in your Gem Lantern: ${fieldCap(c.level)} can stand beside you at once (${h.souls.length} of ${cap})`, 'exp');
    game.touch('bag');
    onEvent?.('host-bound', { kind: soul.kind, level: soul.level });
  }
  // the Host part of the Pets window (petsui.js): every soul, and what each one is doing
  function hostList() {
    if (!isBinder()) return null;
    const c = game.character, h = hostOf(), now = Date.now();
    return {
      order: h.order, cap: hostCap(c.level), field: fieldCap(c.level),
      souls: h.souls.map((q) => {
        const s = host.shown(q.id), st = soldierStats(q);
        return { ...q, maxHp: st.maxHp, atk: st.atk, def: st.def, hp: s ? Math.round(s.hp) : st.maxHp, where: s ? 'out' : q.rest > now ? 'resting' : q.out ? 'waiting' : 'lantern', left: Math.max(0, Math.ceil((q.rest - now) / 1000)) };
      }),
    };
  }
  function hostOrder(order) {
    if (!isBinder() || !HOST_ORDERS[order]) return '';
    hostOf().order = order;
    game.touch('bag');
    return `Your host: ${HOST_ORDERS[order].text}`;
  }
  // call a soul out (or every soul: id 'all'), or send it back into the lantern
  function hostCall(id, out) {
    if (!isBinder()) return '';
    const h = hostOf();
    for (const q of h.souls) if (id === 'all' || q.id === Number(id)) q.out = out;
    host.sync(h, game.character.level);
    game.touch('bag');
    return out ? (id === 'all' ? `Your host stands up beside you (${fieldCap(game.character.level)} at most at once)` : '') : id === 'all' ? 'Your whole host goes back into your Gem Lantern' : '';
  }
  function hostRelease(id) {
    if (!isBinder()) return '';
    const h = hostOf(), q = h.souls.find((s) => s.id === Number(id));
    if (!q) return '';
    h.souls.splice(h.souls.indexOf(q), 1);
    host.remove(q.id);
    host.sync(h, game.character.level);
    game.touch('bag');
    return `The ${q.title.toLowerCase()}'s gem is set free, and its light goes out in peace`;
  }

  // ---------- attacking ----------
  let attackT = -1;      // time since the swing started, or -1
  let swungAt = -10;     // when you last swung, struck with a skill or cast (others see you swing)
  let swingDone = false;
  let cooldown = 0;
  // Combos (moves.js): click again soon after a hit and the next swing chains on. Hit 2 is a
  // flat Cross Cut, hit 3 a Piercing Lunge, then it starts over. A click during a swing is kept
  // and the next one follows as soon as you can swing again.
  let comboStep = 1, sinceSwing = 10, comboQueued = false; // (sinceSwing: game seconds since the last swing ended)
  const meleeNow = () => { const w = game?.weapon(); return !(w?.type === 'bow' || w?.type === 'staff' || (w?.magic && character.cls === 'mage')); };
  const comboNow = () => (meleeNow() ? COMBOS[game?.weapon() ? 'blade' : 'fist'][comboStep] : COMBOS.fist[1]);
  const FIST = { speed: 0.45, chop: 1 };
  // Inside a city's walls weapons stay put away: no drawing them, no fighting
  let sheathed = false;
  let sheathSaidAt = -10;
  const sayPutAway = () => { if (clock.elapsedTime - sheathSaidAt > 3) { sheathSaidAt = clock.elapsedTime; say('Weapons stay put away inside the city walls', 'note'); } };
  function showWeapon() { avatar.traverse((o) => { if (o.userData.weapon) o.visible = !sheathed; }); }
  function checkSheathed() {
    const now = !depth && builtCities().some((c) => Math.hypot(pos.x - c.place.x, pos.z - c.place.z) < CITY_R) && !onSand();
    if (now === sheathed) return;
    sheathed = now;
    showWeapon();
    if (sheathed && game?.weapon()) say('You put your weapon away: no weapons are drawn inside the city', 'note');
    if (!sheathed && !depth && onSand() && game?.weapon()) say('On the Colosseum\'s sand you may draw your weapon', 'note');
  }
  // ---------- your tamed dragon or wyvern, fighting beside you (see riding.js) ----------
  // ---------- your pet in a fight (see riding.js and data/pets.mjs) ----------
  // Told to fight, it goes for the foe you set it on (the dragon key), or else whatever has hit you
  // in the last little while: a dragon breathes on it or bites, a horse rears and kicks. Told to just
  // follow or to stay, it keeps out of fights unless you set it on a foe. The foe strikes back at it,
  // and a pet whose health runs out falls (petFell). Out of a fight its wounds close by themselves.
  const BREATH_HOW = { fire: 'fire', frost: 'frost', storm: 'shock' };
  let petCalm = 0, petSweep = 0, petRoar = 0, petDown = null; // (petDown: { item, name, t } while a fallen pet can still be revived)
  const petTop = (c) => new THREE.Vector3(c.x, c.y + (c.beast ? c.len * 0.25 : 1.8), c.z);
  // `fxPower`: how strongly its breath's element takes hold (the rider's steady breath lands in many small bites)
  // `move`: which attack it was (PET_MOVES: a bite, its claws, its tail, a horse's kick), else its breath
  function dragonHit(foe, c, mult = 1, fxPower = mult, move = null) {
    const st = petStats(c.item, c.pet);
    const mv = move && move !== 'breath' ? PET_MOVES[move] : null;
    let dmg = (st.atk * (0.85 + Math.random() * 0.3) * mult - foe.def * 0.3) * gapShrink(c.pet.level, foe.level);
    if (c.pet.skills.includes('fury') && (c.pet.hp ?? st.maxHp) < st.maxHp / 3) dmg *= 1.5;
    dmg *= perkOf(game.character.cls).pet || 1; // (a Beast Lord's pet strikes harder)
    dmg = Math.max(1, Math.round(dmg));
    floatText(`${mv ? mv.icon : c.breath ? { fire: '🔥', frost: '❄️', storm: '⚡' }[c.breath] : c.beast ? '💥' : '🐾'} ${dmg}`, new THREE.Vector3(foe.x, foe.y + foe.height + 0.2, foe.z), 'dmg');
    const r = creatures.hit(foe, dmg, mv ? mv.how : c.breath ? BREATH_HOW[c.breath] : c.beast ? 'pierce' : 'blunt');
    if (foe === huntOn) { if (r) preyDown(foe, c); return; } // (its own meal: nothing for you, no EXP for it)
    foe.byPet = true; // (it helped with this one: a share of the EXP is its own)
    finishHit(foe, r);
    // frost slows and then freezes, fire burns, a storm shocks (data/ailments.mjs)
    if (!mv && BREATH_FX[c.breath]) applyEffect(foe, BREATH_FX[c.breath], dmg, fxPower, c.pet.level);
  }
  // ---------- whatever it can: the dragon you ride, and your companions (Mohammed 2026-11-28) ----------
  // On its back, your dragon or wyvern goes for what you strike (a skill, a spell, an arrow) or for
  // whatever strikes you, and so do your companions (riding.js pack). Each uses whatever it can reach
  // from where it is: its breath from afar, a bite or a rake of its claws close up, a sweep of its tail
  // at a foe behind it (a Peak Wyvern has no breath, so it must close in); a horse rears and kicks.
  // Holding the attack button on its back still breathes at the dot, as before.
  const PET_MOVES = {
    breath: { mult: 1, cd: 1.6 },
    bite: { mult: 1, how: 'pierce', icon: '💥', cd: 1.4 },
    claws: { mult: 0.9, how: 'slash', icon: '🐾', cd: 1.2 },
    tail: { mult: 1.15, how: 'blunt', icon: '💢', cd: 1.8 },
    kick: { mult: 0.8, how: 'blunt', icon: '🐾', cd: 1.6 },
  };
  let myFoe = null; // { m, at }: the last foe you struck yourself
  let mountCd = 0;
  const packCd = {}, packCalm = {};
  const breathFar = (c) => (c.riding ? c.len * 1.2 + 10 : Math.max(9, c.len * 0.7) + 2);
  // which attack it can use on `foe` from where it is now (null: nothing reaches)
  function petMove(c, foe) {
    const dx = foe.x - c.x, dz = foe.z - c.z, d = Math.hypot(dx, dz) - (foe.radius || 1);
    const up = Math.abs((foe.y + foe.height * 0.5) - (c.y + (c.riding ? 0 : 2)));
    if (up > 25) return null;
    const near = up < 7 + (c.air || 0) * 0.3;
    if (!c.beast) return d < c.reach + 1.5 && near ? 'kick' : null;
    let da = Math.atan2(dx, dz) - c.heading; da = Math.abs(Math.atan2(Math.sin(da), Math.cos(da)));
    if (da > 2.1 && d < c.len * 0.65 && near) return 'tail'; // (behind it)
    if (da > 1.6) return null; // (it has to turn to face it first)
    if (d < c.reach + 1 && near) return c.breath && Math.random() < 0.3 ? 'breath' : Math.random() < 0.5 ? 'bite' : 'claws';
    if (c.breath && d < breathFar(c)) return 'breath';
    return null;
  }
  // it attacks: you see it, players close by see it, and the foe takes the blow
  function petStrike(c, foe, mv) {
    const at = () => ({ x: foe.x, y: foe.y + foe.height * 0.5, z: foe.z });
    riding.strike(mv, at, c.i);
    share({ k: 'petatk', p: c.i, how: mv, t: vec(at()) });
    dragonHit(foe, c, PET_MOVES[mv].mult, PET_MOVES[mv].mult, mv);
  }
  // the foe they all go for: the one you set them on, else the one you last struck, else what struck you
  function teamFoe() {
    if (myFoe && (!alive(myFoe.m) || clock.elapsedTime - myFoe.at > 25 || Math.hypot(myFoe.m.x - pos.x, myFoe.m.z - pos.z) > 80)) myFoe = null;
    return dead ? null : sicOn || myFoe?.m || lastFoe?.m || null;
  }
  // the dragon or wyvern under you
  function mountFight(dt, c) {
    mountCd -= dt;
    if (!c.beast || breathing || mountCd > 0 || sheathed) return;
    const foe = teamFoe();
    const mv = foe && !foe.farm && petMove(c, foe);
    if (!mv) return;
    mountCd = PET_MOVES[mv].cd;
    petStrike(c, foe, mv);
  }
  // your companions: each goes for the foe (if its order is to fight, or you set it on one), and the
  // foe strikes back at the nearest of them. One worn out to nothing flies (or runs) home to recover.
  function packFight(dt) {
    const pals = riding?.pals() || [];
    if (!pals.length) return;
    const foe = teamFoe();
    for (const c of pals) {
      packCd[c.item] = (packCd[c.item] || 0) - dt;
      const rec = c.pet, st = petStats(c.item, rec);
      const mine = foe && !foe.farm && (rec.order === 'fight' || foe === sicOn) ? foe : null;
      if (!mine) {
        riding.setPalGoal(c.i, null);
        // (out of a fight its wounds close by themselves)
        if (rec.hp != null && (packCalm[c.item] = (packCalm[c.item] || 0) + dt) > 4) {
          rec.hp += st.maxHp * 0.02 * dt;
          if (rec.hp >= st.maxHp) { rec.hp = null; game.touch('bag'); }
        }
        continue;
      }
      packCalm[c.item] = 0;
      const foeAir = mine.air || 0;
      riding.setPalGoal(c.i, { x: mine.x, z: mine.z, r: Math.max(2, c.reach + (mine.radius || 1) - 1.5), air: foeAir > 4 ? foeAir : undefined });
      if (packCd[c.item] > 0) continue;
      const mv = petMove(c, mine);
      if (!mv) continue;
      packCd[c.item] = mv === 'breath' ? 2.2 : PET_MOVES[mv].cd;
      petStrike(c, mine, mv);
    }
    // the foe strikes back at the nearest companion within its reach
    if (!foe || !alive(foe)) return;
    foe.packCd = (foe.packCd ?? 1.5) - dt;
    if (foe.packCd > 0) return;
    foe.packCd = 2.4;
    const near = pals.map((c) => ({ c, d: Math.hypot(c.x - foe.x, c.z - foe.z) - c.reach - (foe.radius || 1) }))
      .filter((q) => q.d < 2 && Math.abs(q.c.y - foe.y) < 10 && !(q.c.air > 0.5 && aboveReach(foe, q.c.y))).sort((a, b) => a.d - b.d)[0];
    if (!near) return;
    const c = near.c, rec = c.pet, st = petStats(c.item, rec);
    const dmg = monsterHit(foe.atk, foe.level, st.def, rec.level);
    rec.hp = (rec.hp ?? st.maxHp) - dmg;
    floatText(`-${dmg}`, petTop(c), 'hurt');
    if (rec.hp <= 0) {
      rec.hp = Math.max(1, Math.round(st.maxHp * 0.05)); rec.at = 'home';
      riding.packLeave(c.item);
      game.touch('bag');
      say(`Your ${c.name.toLowerCase()} is badly hurt by the ${foe.title || foe.kind.name} and ${c.beast ? 'flies' : 'runs'} home to recover`, 'hurt');
    }
  }
  const alive = (m) => m && !m.dead && m.hp > 0 && creatures.list.includes(m);
  // ---------- a dragon or wyvern left to itself hunts when it is hungry (riding.js prowl) ----------
  // Told to stay, or waiting on your land, it looks round its spot every HUNT_EVERY seconds for the
  // weakest wild creature within HUNT_R metres (never above its own level), outside every safe zone:
  // never a player, another player's pet, a farm creature, a town's folk, a boss, a royal or another
  // great beast. It kills it, eats it where it lies (the body is gone after), and goes back to its spot.
  const HUNT_R = 70, HUNT_EVERY = 3;
  let huntOn = null, huntHome = null, huntT = 0, huntMeal = null;
  function preyFor(c) {
    let best = null, bestS = Infinity;
    for (const m of creatures.list) {
      const k = m.kind;
      if (m.dead || m.hp <= 0 || m.level > c.pet.level || m.farm || m.pen || m.practice || m.friend || m.ghost || m.wb || m.noHit
        || m.boss || m.chief || m.depth || m.tamed || m.fedT > 0 || m.inZone || k.royal || k.beast || k.sea) continue;
      const d = Math.hypot(m.x - huntHome.x, m.z - huntHome.z);
      if (d > HUNT_R) continue;
      const score = (m.level / Math.max(1, c.pet.level)) * 40 + d; // (the weakest first, then the nearest)
      if (score < bestS && !safeZoneAt(m.x, m.z)) { bestS = score; best = m; }
    }
    return best;
  }
  function preyDown(m, c) {
    huntOn = null; huntMeal = m;
    const fill = Math.round(Math.max(15, Math.min(60, 15 + (m.height || 1) * 20)));
    riding.eat(fill);
    floatText('Taking its gem…', petTop(c), 'note');
    if (Math.hypot(c.x - pos.x, c.z - pos.z) < 150) say(`Your ${c.name.toLowerCase()} caught a ${m.title || m.kind.name} and takes in its gem`, 'note');
  }
  // What it hunts now (a foe for dragonFight), 'busy' while it eats or goes back to its spot, or null
  function huntStep(dt, c) {
    const rec = c.pet, left = rec.order === 'stay' || rec.at?.x != null;
    if (!c.beast || !left) { huntOn = null; huntHome = null; return null; }
    if (riding.eating) { riding.setGoal(null); return 'busy'; }
    if (huntMeal) { const meal = huntMeal; huntMeal = null; creatures.removeWhere((q) => q === meal); }
    if (huntOn && (!alive(huntOn) || Math.hypot(huntOn.x - huntHome.x, huntOn.z - huntHome.z) > HUNT_R + 30)) huntOn = null; // (gone, or ran too far)
    if (!huntOn && (huntT -= dt) <= 0) {
      huntT = HUNT_EVERY;
      const st = petStats(c.item, rec);
      if (riding.prowl() && (rec.hp ?? st.maxHp) > st.maxHp * 0.6) {
        huntHome ??= rec.at?.x != null ? { x: rec.at.x, z: rec.at.z } : { x: c.x, z: c.z };
        huntOn = preyFor(c);
      }
    }
    if (huntOn) return huntOn;
    if (huntHome) {
      if (Math.hypot(c.x - huntHome.x, c.z - huntHome.z) > 3) { riding.setGoal({ x: huntHome.x, z: huntHome.z, r: 2, air: 0, hunt: true }); return 'busy'; }
      huntHome = null;
    }
    return null;
  }
  const foesNear = (c, r, not) => creatures.list.filter((o) => o !== not && alive(o) && !o.farm && (!o.kind.animal || o.kind.aggressive) && Math.hypot(o.x - c.x, o.z - c.z) - o.radius < r);
  function dragonFight(dt) {
    dragonCd -= dt;
    if (petDown) { petDown.t -= dt; if (petDown.t <= 0) losePet(); return; }
    packFight(dt);
    const c = riding?.fighter();
    if (!c || c.riding) { huntOn = null; huntHome = null; if (c) { riding.setGoal(null); mountFight(dt, c); } return; }
    const rec = c.pet, has = (id) => rec.skills.includes(id);
    if (sicOn && (!alive(sicOn) || Math.hypot(sicOn.x - pos.x, sicOn.z - pos.z) > 120)) sicOn = null;
    if (lastFoe && (!alive(lastFoe.m) || clock.elapsedTime - lastFoe.at > 25 || Math.hypot(lastFoe.m.x - pos.x, lastFoe.m.z - pos.z) > 60)) lastFoe = null;
    let foe = sicOn || (rec.order === 'fight' && lastFoe?.m) || null;
    if (foe) huntOn = null;
    else { const h = huntStep(dt, c); if (h === 'busy') return; foe = h; }
    const hunting = !!foe && foe === huntOn;
    if (!foe || dead) {
      // (one waiting on your land keeps to its place there)
      riding.setGoal(rec.at?.x != null ? { x: rec.at.x, z: rec.at.z, r: 2, air: 0 } : null);
      if (rec.hp != null && (petCalm += dt) > 4) {
        const max = petStats(c.item, rec).maxHp;
        rec.hp += max * 0.02 * (has('second_wind') ? 3 : 1) * dt;
        if (rec.hp >= max) { rec.hp = null; game.touch('bag'); }
      }
      return;
    }
    petCalm = 0; petSweep -= dt; petRoar -= dt;
    const reach = c.breath ? Math.max(9, c.len * 0.7) : c.reach + (foe.radius || 1);
    const foeAir = foe.air || 0;
    riding.setGoal({ x: foe.x, z: foe.z, r: reach - 1, air: foeAir > 4 ? foeAir : undefined, hunt: hunting });
    const d = Math.hypot(foe.x - c.x, foe.z - c.z);
    if (d > reach + 2 || Math.abs((foe.y + foe.height * 0.5) - (c.y + 2)) > 25) return;
    if (dragonCd <= 0) {
      dragonCd = c.breath ? 2.2 : 1.4;
      riding.breathe(() => ({ x: foe.x, y: foe.y + foe.height * 0.5, z: foe.z }), 1.2);
      const also = has('trample') && !hunting ? foesNear(c, 3, foe) : [];
      dragonHit(foe, c);
      for (const o of also) dragonHit(o, c, 0.6);
    }
    if (has('tail_sweep') && petSweep <= 0 && !hunting) { petSweep = 8; for (const o of foesNear(c, c.len * 0.6, null)) dragonHit(o, c, 0.7); }
    if (has('roar') && petRoar <= 0 && !hunting) {
      petRoar = 20;
      floatText('ROAR!', petTop(c), 'crit');
      for (const o of foesNear(c, 15, null)) if (!o.kind.beast && !o.boss) o.stun = Math.max(o.stun || 0, 2);
    }
    // the foe strikes back at it (not from the ground at a dragon in the air above it)
    if (!alive(foe) || (c.air > 0.5 && aboveReach(foe, c.y))) return;
    foe.petCd = (foe.petCd ?? 1.2) - dt;
    if (foe.petCd > 0) return;
    foe.petCd = 2.4;
    const st = petStats(c.item, rec);
    const dmg = monsterHit(foe.atk, foe.level, st.def, rec.level);
    rec.hp = (rec.hp ?? st.maxHp) - dmg;
    floatText(`-${dmg}`, petTop(c), 'hurt');
    if (rec.hp <= 0) petFell(c, foe);
  }
  // Its health has run out: it falls where it stands. A Phoenix Feather used on it within
  // REVIVE_SECS real seconds brings it back; after that it is gone for good.
  function petFell(c, foe) {
    c.pet.hp = 0;
    if (sicOn === foe) sicOn = null;
    riding.fall();
    petDown = { item: c.item, name: c.name.toLowerCase(), t: REVIVE_SECS };
    game.touch('bag');
    say(`Your ${petDown.name} has fallen to the ${foe.title || foe.kind.name}! ${game.has(REVIVE_ITEM) ? `Press ${keyName(codeFor('interact'))} beside it within ${REVIVE_SECS} seconds to use a Emberwing Feather` : `Only a Emberwing Feather can bring it back, within ${REVIVE_SECS} seconds`}, or it is lost for good`, 'hurt');
    onEvent?.('pet-fell', { item: c.item, secs: REVIVE_SECS });
  }
  function losePet() {
    const { item, name } = petDown;
    petDown = null;
    riding.putAway(item);
    game.removeItem(item, 1);
    if (!game.has(item)) delete game.character.pets[item];
    game.touch('bag');
    say(`Your ${name} is dead. It is gone for good`, 'hurt');
    onEvent?.('pet-lost', { item });
  }
  // EXP for a kill your pet helped with: what the kill is worth to a creature of its own level (as
  // yours is worked out from your level). It levels as you do, and learns a new skill every few
  // levels (data/pets.mjs).
  function petShare(m, exp) {
    const c = m.byPet && !m.revived && exp > 0 && riding?.fighter();
    if (!c) return;
    const got = petGainExp(c.item, c.pet, Math.max(1, Math.round(exp * killExpScale(c.pet.level - m.level))));
    if (got.levels) {
      riding.refresh();
      floatText(`Level ${c.pet.level}!`, petTop(c), 'crit');
      say(`Your ${c.name.toLowerCase()} is now level ${c.pet.level}${got.learned.length ? `, and has learned ${got.learned.map((id) => PET_SKILLS[id].name).join(' and ')}` : ''}!`, 'exp');
    }
    game.touch('bag');
  }
  // A Phoenix Feather. E uses it on your fallen pet, or on a fallen player beside you; from the bag
  // (`any`) it is also used on a fallen monster or animal. It only works within REVIVE_SECS of the death.
  function useFeather(any) {
    if (!game.has(REVIVE_ITEM)) return 'none';
    const mt = petDown && riding.mount();
    if (mt && Math.hypot(mt.x - pos.x, mt.z - pos.z) < 8) {
      const rec = petOf(game.character, petDown.item);
      game.removeItem(REVIVE_ITEM, 1);
      rec.hp = Math.round(petStats(petDown.item, rec).maxHp * REVIVE_HP);
      riding.rise();
      say(`The Emberwing Feather burns away in gold fire, and your ${petDown.name} opens its eyes and gets to its feet!`, 'exp');
      petDown = null;
      return 'pet';
    }
    const friend = !inside && !depth && others.fallenNear(pos.x, pos.z, 6);
    if (friend) {
      game.removeItem(REVIVE_ITEM, 1);
      share({ k: 'revive', to: friend.id });
      say(`You lay the Emberwing Feather on ${friend.name}. It burns away in gold fire…`, 'exp');
      return 'friend';
    }
    const m = any && !inside && !depth && creatures.fallenNear(pos.x, pos.z, 5);
    if (m) {
      game.removeItem(REVIVE_ITEM, 1);
      const n = creatures.revive(m), name = (n.title || n.kind.name).toLowerCase();
      floatText('Revived!', new THREE.Vector3(n.x, n.y + n.height + 0.6, n.z), 'crit');
      say(n.kind.beast ? `The Emberwing Feather burns away, and the ${name}'s gem lights again. It lies worn out and will not forget this: a Dragon Bridle holds far better on it now`
        : n.kind.animal ? `The Emberwing Feather burns away, and the ${name} gets to its feet. It trusts you now`
          : `The Emberwing Feather burns away, and the ${name} gets to its feet. It leaves you be unless you strike it again`, 'exp');
      return 'creature';
    }
    return any ? 'nothing' : 'none';
  }
  // ---------- the Pets window (see petsui.js) ----------
  const out = (item) => { const m = riding?.mount(); return m?.item === item ? m : null; };
  function petList() {
    return MOUNT_ITEMS.filter((item) => game.has(item)).map((item) => {
      const rec = petOf(game.character, item), m = out(item);
      if (!m && riding?.pack().includes(item)) return { item, rec, st: petStats(item, rec), where: 'along', doing: null, left: 0 };
      return { item, rec, st: petStats(item, rec), where: m ? (petDown?.item === item ? 'fallen' : m.riding ? 'riding' : rec.at ? 'land' : 'out') : rec.at === 'home' ? 'home' : rec.at ? 'land' : 'away', doing: m?.doing || null, left: petDown?.item === item ? Math.ceil(petDown.t) : 0 };
    });
  }
  // your plots of land nearest you, for a pet to wait on: the resting places built on each (see
  // restPlaces) and the island it is on, if any; petPlace() picks the name and spot for each pet
  function petPlaces() {
    return myPlots.map((p) => ({ p, x: (p.ix + 0.5) * PLOT, z: (p.iz + 0.5) * PLOT }))
      .map((q) => ({ ...q, d: Math.hypot(q.x - pos.x, q.z - pos.z) })).sort((a, b) => a.d - b.d).slice(0, 4)
      .map(({ p, x, z, d }) => {
        const isle = sample(x, z, tmpS).isle;
        return { x, z, d, rests: restsOn(myRests, p.ix, p.iz), isle: wildLand(isle)?.kind === 'island' ? isleName(charts, isle) : null };
      });
  }
  // Home (it rests there until you call it) or one of your plots (it waits there, and you find it
  // there when you visit). Returns a line to show.
  function petSend(item, where) {
    if (!game?.has(item)) return null;
    if (riding.flyingOn(item)) return 'Land first';
    if (petDown?.item === item) return 'It has fallen';
    const rec = petOf(game.character, item), name = ITEMS[item].name.toLowerCase();
    const plot = where === 'home' ? null : petPlaces()[Number(where)];
    if (where !== 'home' && !plot) return 'You own no land yet. Buy a plot (L shows the land grid) and it can wait there';
    const place = plot && { ...petPlace(plot, item), d: plot.d };
    rec.at = place ? { x: place.x, z: place.z, label: place.to } : 'home';
    game.touch('bag');
    // (already near that plot: it walks over and waits there; otherwise it goes off that way)
    if (out(item) && !(place && place.d < 150)) riding.sendOff(place);
    if (riding.pack().includes(item)) { if (place && place.d < 150) riding.putAway(item); else riding.packLeave(item, place); }
    return place ? `Your ${name} goes to ${place.to} and waits for you there` : `Your ${name} goes home to rest. Call it when you want it`;
  }
  function petSetOrder(item, order) {
    if (!game?.has(item) || !ORDERS[order]) return null;
    petOf(game.character, item).order = order;
    if (order !== 'fight' && out(item)) { sicOn = null; lastFoe = null; }
    game.touch('bag');
    return `${ITEMS[item].name}: ${ORDERS[order].name.toLowerCase()}`;
  }
  // Set free: it goes back to the wild place that suits its kind, and is no longer yours
  function petRelease(item) {
    if (!game?.has(item)) return null;
    if (riding.flyingOn(item)) return 'Land first';
    if (petDown?.item === item) return 'It has fallen';
    const rec = petOf(game.character, item), id = mountOf(item), hab = habitatOf(item), name = ITEMS[item].name.toLowerCase();
    const pal = riding.pals().find((q) => q.item === item);
    const m = out(item) || pal;
    if (m) {
      const c = pal || riding.fighter();
      riding.putAway(item);
      if (!inside && !depth) creatures.release(isBeastPet(item) ? `b_${id}` : `a_${id}`, rec.level, m.x, m.z, rec.seed, hab, c?.air || 0);
    }
    game.removeItem(item, 1);
    if (!game.has(item)) delete game.character.pets[item];
    game.touch('bag');
    onEvent?.('pet-freed', { item });
    return `You set your ${name} free. It ${isBeastPet(item) ? 'flies' : 'heads'} back to ${hab?.name || 'the wilds'}`;
  }
  // the dragon key: set your dragon on the foe in front of you, or call it back to your side;
  // on its back, it breathes ahead of you
  function commandDragon() {
    if (!game || dead) return;
    if (riding?.flyer()) { riderBreath(); return; }
    const c = riding?.fighter();
    if (!c) { say('You have no pet with you. Call your mount, or tame a dragon or wyvern (offer it meat, or a Dragon Bridle on a worn-out one)', 'note'); return; }
    const foe = creatures.target(pos.x, pos.z, heading, 40, 0.6);
    const name = c.name.toLowerCase();
    if (foe && foe !== sicOn) { sicOn = foe; say(`You point at the ${foe.kind.name}. Your ${name} goes for it!`, 'note'); }
    else { sicOn = null; lastFoe = null; say(`Your ${name} comes back to your side`, 'note'); }
  }
  // ---------- orders spoken aloud (see voicecmd.js and data/voicecmd.mjs) ----------
  // attack: the foe you face, or the nearest one whose name you said ("attack the Ashfang");
  // breathe: a burst of breath at what you face; back: stop and come to you (a horse is called);
  // stay: wait on this spot; follow: come along again. Returns what happened, as a line to show.
  function petOrder(order, what = null) {
    if (!game || dead) return null;
    const c = riding?.companion();
    const m = riding?.mount();
    if (!c) {
      // no dragon: a horse, donkey or camel can still be called over
      if (m && (order === 'back' || order === 'follow')) { riding.callFor(m.item); return null; }
      if (m) return `Your ${ITEMS[m.item]?.name?.toLowerCase() || 'mount'} only knows "come"`;
      return 'You have no dragon with you to command. Tame one (a Dragon Bridle on a worn-out one) or hatch an egg';
    }
    const name = BEASTS[c.id].name.toLowerCase();
    if (order === 'attack') {
      if (what && /\bplayers?\b/.test(what)) return `Your ${name} won't attack other players outside the Colosseum`;
      let foe = null;
      if (what) {
        const words = what.split(' ').filter((w) => w.length > 2);
        const named = creatures.list.filter((o) => !o.dead && o.hp > 0 && !o.farm && Math.hypot(o.x - pos.x, o.z - pos.z) < 60 && words.some((w) => (o.title || o.kind?.name || '').toLowerCase().includes(w.replace(/s$/, ''))));
        foe = named.sort((a, b) => Math.hypot(a.x - pos.x, a.z - pos.z) - Math.hypot(b.x - pos.x, b.z - pos.z))[0] || null;
      }
      foe ||= creatures.target(pos.x, pos.z, heading, 40, 0.6) || lastFoe?.m || null;
      if (!foe || !alive(foe)) return `Your ${name} looks about, but sees nothing to attack. Face a foe and say it again`;
      if (c.riding) { riderBreath(); return null; }
      sicOn = foe;
      return `Your ${name} goes for the ${foe.title || foe.kind.name}!`;
    }
    if (order === 'breathe') {
      if (c.riding) { riderBreath(); return null; }
      const foe = creatures.target(pos.x, pos.z, heading, 40, 0.6) || sicOn || lastFoe?.m || null;
      if (foe && alive(foe)) { sicOn = foe; dragonCd = 0; return `Your ${name} turns on the ${foe.title || foe.kind.name} and breathes!`; }
      if (dragonCd > 0) return null;
      dragonCd = 1.5;
      const far = 14;
      riding.breathe(() => ({ x: pos.x + Math.sin(heading) * far, y: pos.y + 1, z: pos.z + Math.cos(heading) * far }), 1.1);
      return null;
    }
    if (order === 'stay') {
      if (c.riding) return `You are on your ${name}'s back`;
      sicOn = null; lastFoe = null; c.pet.order = 'stay'; game.touch('bag');
      return `Your ${name} stays where it is. Say "follow" to call it along`;
    }
    // back / follow
    sicOn = null; lastFoe = null;
    if (c.pet.order === 'stay') { c.pet.order = 'fight'; game.touch('bag'); }
    return `Your ${name} comes back to your side`;
  }
  // a spell said aloud: any spell on the staff in your hand, not only the chosen one
  function castSpellNamed(id) {
    if (!game || dead || resting()) return 'busy';
    if (sheathed) { sayPutAway(); return 'busy'; }
    const st = game.staff();
    if (!st) return 'staff';
    if (!st.spells.includes(id)) return game.character.spells.includes(id) ? 'off' : 'unknown';
    const sp = SPELLS[id];
    if (clock.elapsedTime < (spellReady[id] || 0)) return 'cooling';
    const cost = Math.max(1, Math.round(sp.sp * (game.character.cls === 'mage' ? 0.9 : 1)));
    if (game.character.sp < cost) return 'sp';
    if (tankLevel(game.character, sp.element) < tankCost(sp.sp)) { tankEmpty(sp.element, sp.name); return 'busy'; }
    castSpell(sp);
    cooldown = Math.max(cooldown, (game.weapon() || FIST).speed);
    return 'ok';
  }
  // a burst of breath from your dragon's jaws while you ride it (the dragon key, a voice order, a tap
  // of a phone's attack button): it breathes at the dot for a moment
  function riderBreath(secs = 1) { breathTap = Math.max(breathTap, secs); }

  // ---------- on a dragon's back: breathe at the dot while the button is held ----------
  // The dot (a little above the middle of the screen) is where it aims: the first monster or animal
  // on the line from the camera through the dot, else the tree or ground it meets, within its reach. Fire sets
  // trees alight (wildfire.js). It breathes only while you hold the left mouse button (or Attack),
  // and stops the moment you let go. A Peak Wyvern has no breath: it bites what is at the dot, close up.
  let mouseHeld = false, breathTap = 0, breathing = false, breathDmg = 0, lightT = 0, aimAge = 0, aim = null, toldFire = false;
  const aimDir = new THREE.Vector3(), aimTo = new THREE.Vector3(), aimFrom = new THREE.Vector3();
  const breathReach = (c) => c.len * 2 + 25;
  function aimAt(c) {
    const far = breathReach(c);
    aimDir.set(0, AIM_NDC_Y, 0.5).unproject(camera).sub(camera.position).normalize(); // (through the dot)
    const o = camera.position;
    // the line starts at you (not behind you, where the camera is)
    const t0 = Math.max(0, aimDir.dot(aimFrom.set(pos.x - o.x, pos.y + 1.5 - o.y, pos.z - o.z)));
    let foe = null, bestT = t0 + far;
    for (const m of creatures.list) {
      if (m.dead || m.farm || m.hp <= 0) continue;
      if (Math.abs(m.x - pos.x) > far + 10 || Math.abs(m.z - pos.z) > far + 10) continue;
      const cy = m.y + m.height * 0.5;
      const dx = m.x - o.x, dy = cy - o.y, dz = m.z - o.z;
      const t = dx * aimDir.x + dy * aimDir.y + dz * aimDir.z;
      if (t < t0 || t > bestT) continue;
      const off = Math.hypot(dx - aimDir.x * t, dy - aimDir.y * t, dz - aimDir.z * t);
      if (off < m.radius + Math.max(1.5, m.height * 0.5) + 1 && Math.hypot(m.x - pos.x, cy - pos.y, m.z - pos.z) < far + m.radius) { foe = m; bestT = t; }
    }
    if (foe) return { foe, x: foe.x, y: foe.y + foe.height * 0.5, z: foe.z, ground: false };
    // nothing alive: march along the line to the first tree or the ground
    for (let t = t0 + 2; t <= t0 + far; t += 2) {
      const x = o.x + aimDir.x * t, y = o.y + aimDir.y * t, z = o.z + aimDir.z * t;
      if (wildfire?.treeAt(x, y, z)) return { x, y, z, ground: true };
      if (y <= groundAt(x, z, y + 2) + 0.2) return { x, y: groundAt(x, z, y + 2), z, ground: true };
    }
    const t = t0 + far;
    return { x: o.x + aimDir.x * t, y: o.y + aimDir.y * t, z: o.z + aimDir.z * t, ground: false };
  }
  function dragonBreath(dt) {
    const c = riding.companion();
    if (!c) return;
    // (the aim is worked out ten times a second, not every frame)
    aimAge -= dt;
    if (aimAge <= 0 || !aim) { aimAge = 0.1; aim = aimAt(c); }
    aimTo.set(aim.x, aim.y, aim.z);
    if (!c.breath) {
      // a Peak Wyvern: a bite at what is at the dot, if it is close enough
      if (dragonCd > 0) return;
      const foe = aim.foe && Math.hypot(aim.foe.x - c.x, aim.foe.z - c.z) < c.reach + aim.foe.radius + 3 && Math.abs(aim.foe.y - pos.y) < 8 ? aim.foe : null;
      if (!foe) return;
      dragonCd = 1;
      riding.lunge();
      dragonHit(foe, c, 0.8);
      return;
    }
    riding.breatheHold(aimTo, breathReach(c));
    breathing = true;
    // the breath hurts all along its length, a few times a second
    breathDmg -= dt;
    if (breathDmg <= 0) {
      breathDmg = 0.3;
      const from = riding.mouth() || aimFrom.set(pos.x, pos.y + 2, pos.z);
      const len = Math.max(1, from.distanceTo(aimTo));
      const hits = [];
      for (const m of creatures.list) {
        if (m.dead || m.farm || m.hp <= 0) continue;
        const cy = m.y + m.height * 0.5;
        const k = THREE.MathUtils.clamp(((m.x - from.x) * (aimTo.x - from.x) + (cy - from.y) * (aimTo.y - from.y) + (m.z - from.z) * (aimTo.z - from.z)) / (len * len), 0, 1);
        const off = Math.hypot(from.x + (aimTo.x - from.x) * k - m.x, from.y + (aimTo.y - from.y) * k - cy, from.z + (aimTo.z - from.z) * k - m.z);
        if (off < m.radius + m.height * 0.4 + 1.2 + k * 2) hits.push(m);
      }
      // (hardest up close, weaker the further along the breath: data/dragons.mjs)
      const reach = breathReach(c);
      for (const m of hits.slice(0, BREATH_FOES)) {
        const f = breathFalloff(Math.max(0, Math.hypot(m.x - from.x, m.y + m.height * 0.5 - from.y, m.z - from.z) - m.radius), reach);
        if (f > 0) dragonHit(m, c, 0.22 * f, 0.6);
      }
      // fire sets what it reaches alight (frost and lightning don't)
      lightT -= 0.3;
      if (lightT <= 0 && aim.ground && (c.breath === 'fire' || c.breath === 'cosmic') && Math.hypot(aim.x - from.x, aim.y - from.y, aim.z - from.z) < breathReach(c)) {
        lightT = 0.6;
        const n = wildfire?.ignite(aim.x, aim.y, aim.z, 3) || 0;
        if (n && !toldFire) { toldFire = true; say('The trees catch fire! A fire can spread from tree to tree', 'note'); }
      }
    }
  }
  // Flying low: small trees and bushes in its way snap and fall, and monsters and animals it sweeps
  // through are knocked about and hurt (more the faster it flies). Never inside a city's walls.
  let lowT = 0, snapSaid = -99;
  function lowFlight(dt) {
    lowT -= dt;
    if (lowT > 0 || !riding?.flying || sheathed) return;
    lowT = 0.1;
    const c = riding.companion();
    if (!c) return;
    const above = pos.y - groundAt(pos.x, pos.z, pos.y);
    if (above > 9) return;
    const r = c.len * 0.3 + 1, fx = pos.x + Math.sin(heading) * c.len * 0.25, fz = pos.z + Math.cos(heading) * c.len * 0.25;
    let snapped = 0;
    for (const e of colliders.near(fx, fz, r + 1)) {
      if (!SMALL_TREES.has(e.kind) || !e.mesh || e.burning) continue;
      if (Math.hypot(e.x - fx, e.z - fz) > r + (e.r || 0)) continue;
      if (pos.y > (e.y ?? 0) + (e.height || 1.5) + 0.8) continue; // (it flies over the top)
      land.breakThing(e);
      if (snapped++ < 2) floatText('Snap!', new THREE.Vector3(e.x, (e.y ?? 0) + (e.height || 1.5) * 0.7, e.z), 'dmg');
    }
    if (snapped && clock.elapsedTime - snapSaid > 20) { snapSaid = clock.elapsedTime; say(`Your ${BEASTS[c.id].name.toLowerCase()} flies so low it snaps the young trees!`, 'note'); }
    if (speedNow < 8) return;
    for (const m of creatures.list) {
      if (m.dead || m.farm || m.hp <= 0 || (m.kind.beast && m.air > 3)) continue;
      if (Math.abs(m.x - fx) > r + 6 || Math.abs(m.z - fz) > r + 6) continue;
      if (Math.hypot(m.x - fx, m.z - fz) > r + m.radius) continue;
      if (pos.y - 1 > m.y + m.height || pos.y + 4 < m.y) continue;
      if (clock.elapsedTime - (m.rammedAt || -99) < 1.2) continue;
      m.rammedAt = clock.elapsedTime;
      dragonHit(m, { ...c, breath: null }, 0.35 + Math.min(0.5, speedNow / 100));
    }
  }
  function stopDragonBreath() { if (breathing) { riding?.stopBreath(); breathing = false; } breathTap = 0; aim = null; }
  function attack() {
    if (dead) return;
    // (on a dragon's back it breathes for you, only while you hold the button: see dragonBreath; a
    //  tap, as on a phone's attack button, is a short burst)
    if (riding?.flyer()) { comboQueued = false; if (!mouseHeld && !held('attack')) riderBreath(0.5); return; }
    if (cooldown > 0) { if (attackT >= 0 || sinceSwing < 0.3) comboQueued = true; return; }
    comboQueued = false;
    if (rollT >= 0) return; // (mid-roll)
    if (sheathed) { sayPutAway(); return; }
    faceLock();
    const w = game?.weapon();
    // a bow needs an arrow for every shot
    if (w?.type === 'bow' && !game.has('arrow')) { cooldown = 0.6; say('No arrows. Buy a Bundle of 10 Arrows at a shop or market', 'hurt'); return; }
    comboStep = meleeNow() && comboStep < 3 && sinceSwing < COMBO_WINDOW ? comboStep + 1 : 1;
    const c = comboNow();
    cooldown = (w || FIST).speed * c.time * (swimming ? WATER_FIGHT : 1); // (slower in the water)
    attackT = 0;
    swingDone = false;
    if (comboStep > 1) floatText(`${c.name}${comboStep === 3 ? '!' : ''}`, pos.clone().add(new THREE.Vector3(0, bodyH + 0.35, 0)), 'crit');
    swungAt = clock.elapsedTime;
    // (a bow's shot is shared as the arrow; see shootArrow)
    if (w?.type !== 'bow') share({ k: 'swing', armed: !!w, blade: bladeHeld(), d: Math.round(Math.max(0.25, (w || FIST).speed * 0.8) * 100) / 100 });
  }

  // ---------- arrows ----------
  // A bow shoots at the foe you face (a little either side counts, so you needn't aim exactly):
  // the arrow flies in a shallow arc and hits when it gets there, if the foe is still in its path.
  // One that misses sticks in the ground for a while.
  const arrows = [];
  const ARROW_SPEED = 45;
  const arrowMats = { shaft: new THREE.MeshStandardMaterial({ color: '#8a6a44', roughness: 0.8 }), head: new THREE.MeshStandardMaterial({ color: '#9ea4ac', metalness: 1, roughness: 0.35 }), fletch: new THREE.MeshStandardMaterial({ color: '#e8e2d4', roughness: 0.9, side: THREE.DoubleSide }) };
  function arrowMesh() {
    const g = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.75, 5), arrowMats.shaft);
    shaft.rotation.x = Math.PI / 2;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.06, 5), arrowMats.head);
    head.rotation.x = Math.PI / 2; head.position.z = 0.4;
    g.add(shaft, head);
    for (let i = 0; i < 3; i++) {
      const f = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.1), arrowMats.fletch);
      f.position.z = -0.32; f.rotation.set(0, Math.PI / 2, (i / 3) * Math.PI * 2);
      f.rotateY(0); g.add(f);
    }
    g.traverse((o) => { o.castShadow = true; });
    return g;
  }
  function shootArrow(w) {
    if (!game.giveAway('arrow')) { say('No arrows left', 'hurt'); return; }
    const r = weaponReach(w);
    const from = new THREE.Vector3(pos.x + Math.sin(heading) * 0.5, pos.y + bodyH * 0.78, pos.z + Math.cos(heading) * 0.5);
    const m = foeAt(pos.x, pos.z, heading, r.range, r.aim);
    let to;
    if (m) to = new THREE.Vector3(m.x, m.y + m.height * 0.55, m.z);
    else to = new THREE.Vector3(pos.x + Math.sin(heading) * r.range, 0, pos.z + Math.cos(heading) * r.range);
    if (!m) to.y = from.y - 0.5;
    const dist = from.distanceTo(to);
    const obj = arrowMesh();
    obj.position.copy(from);
    scene.add(obj);
    arrows.push({ obj, from, to, m, t: 0, dur: Math.max(0.08, dist / ARROW_SPEED), lift: dist * 0.04, stuck: 0, sharp: r.sharp, w });
    share({ k: 'arrow', f: vec(from), t: vec(to), d: Math.round(Math.max(0.25, w.speed * 0.8) * 100) / 100 });
    if (!game.has('arrow')) say('That was your last arrow', 'note');
  }
  const arrowPrev = new THREE.Vector3();
  function tickArrows(dt) {
    for (let i = arrows.length - 1; i >= 0; i--) {
      const a = arrows[i];
      if (a.stuck) {
        a.stuck -= dt;
        if (a.stuck <= 0) { scene.remove(a.obj); arrows.splice(i, 1); }
        continue;
      }
      a.t += dt;
      const k = Math.min(1, a.t / a.dur);
      arrowPrev.copy(a.obj.position);
      a.obj.position.lerpVectors(a.from, a.to, k);
      a.obj.position.y += Math.sin(k * Math.PI) * a.lift;
      if (k < 1 || !a.m) a.obj.lookAt(a.obj.position.clone().multiplyScalar(2).sub(arrowPrev));
      // into the ground (or out of range): it sticks where it lands
      const g = groundAt(a.obj.position.x, a.obj.position.z, a.obj.position.y + 2);
      if (k >= 1 || a.obj.position.y < g) {
        const m = a.m;
        if (m && !m.dead && k >= 1 && Math.hypot(m.x - a.to.x, m.z - a.to.z) < m.radius + 0.8) {
          // a hit: it stays in the foe for a moment
          damageMonster(m, a.sharp, null, 'pierce', a.w);
          scene.remove(a.obj); arrows.splice(i, 1);
          continue;
        }
        if (!m && k < 1) { a.obj.position.y = g + 0.15; }
        else if (k >= 1 && a.obj.position.y > g + 0.05) {
          // missed (the foe moved): keep flying on and down until it lands
          const dir = a.to.clone().sub(a.from).setY(0).normalize();
          a.from = a.obj.position.clone(); a.to = a.from.clone().addScaledVector(dir, 6); a.to.y = g - 0.5; a.m = null; a.t = 0; a.dur = 0.15; a.lift = 0;
          continue;
        }
        a.obj.position.y = Math.max(a.obj.position.y, g + 0.12);
        a.stuck = 20;
      }
    }
  }
  // Skills that raise ATK or DEF for a while
  const buffs = { atk: { pct: 0, until: 0 }, def: { pct: 0, until: 0 } };
  // Updraft Flight (Wind), Silent Step (Assassin) and the gentle float down after a flight
  let windFlyUntil = 0, windFlyTop = 0, floatDownUntil = 0, quietUntil = 0, jumpHold = 0;
  const speedBuff = () => (buffs.speed && clock.elapsedTime < buffs.speed.until ? 1 + buffs.speed.pct / 100 : 1);
  // a stronger body jumps higher (Strength, up to +1.4 m/s)
  const jumpStrength = () => Math.min(((game?.character || character).stats.str || 0) * 0.006, 1.4);
  // skill buffs and potion buffs add together
  const buffed = (stat) => 1 + ((buffs[stat] && clock.elapsedTime < buffs[stat].until ? buffs[stat].pct : 0) + (game?.boostPct(stat) || 0)) / 100;

  // The other fighter in a Colosseum duel (arenaui.js tells where they are): blows, skills and
  // spells aimed at them work as they do on monsters, but the server works out the damage
  let duelFoe = null; // () => { x, y, z, height } or null
  function foeProxy() {
    const f = duelFoe?.();
    return f ? { duel: true, x: f.x, y: f.y, z: f.z, height: f.height || 1.8, radius: 0.45, hp: 1, maxHp: 1, def: 0, level: 1, kind: { name: f.name || 'Foe' }, body: { position: new THREE.Vector3(f.x, f.y, f.z) } } : null;
  }
  function inArc(m, x, z, h, range, aim = 0.9) {
    const dx = m.x - x, dz = m.z - z, d = Math.hypot(dx, dz);
    if (d - m.radius > range) return false;
    if (d < 0.8) return true;
    let da = Math.atan2(dx, dz) - h; da = Math.atan2(Math.sin(da), Math.cos(da));
    return Math.abs(da) < aim;
  }
  // Other players out in the wild, where players may fight (data/pvp.mjs): aimed at like monsters,
  // but the game's server works out whether a blow lands and what it does (see pvpBlow)
  let pvp = null; // { hit(blow) } while on the game's own server
  let blowKind = { k: 'swing' }; // the blow being struck now, for the server: a swing, a skill or a spell
  const onFightingGround = () => !!pvp && !game?.character.child && fightingGround(placeNow(), pos.x, pos.z);
  function playerFoes(x, z, h, range, arc) {
    if (!onFightingGround()) return [];
    const place = placeNow();
    return others.targets(x, z, range + 1)
      .filter((o) => (place !== 'out' || fightingGround('out', o.x, o.z)) && inArc({ ...o, radius: 0.45 }, x, z, h, range, arc ?? 0.9))
      .map((o) => ({ pvp: o.id, x: o.x, y: o.y, z: o.z, height: o.height, radius: 0.45, hp: 1, maxHp: 1, def: 0, level: 1, kind: { name: o.name }, body: { position: new THREE.Vector3(o.x, o.y, o.z) } }));
  }
  const gapTo = (m, x, z) => Math.hypot(m.x - x, m.z - z) - (m.radius || 0);
  // the duel foe first (if in reach and in front), then the nearest monster or player
  const foeAt = (x, z, h, range, aim) => {
    const f = foeProxy();
    if (f && inArc(f, x, z, h, range, aim ?? 0.9)) return f;
    const m = creatures.target(x, z, h, range, aim), p = playerFoes(x, z, h, range, aim)[0];
    return !p ? m : !m || gapTo(p, x, z) < gapTo(m, x, z) ? p : m;
  };
  const foesAt = (x, z, h, range, arc) => {
    const f = foeProxy();
    let list = creatures.targets(x, z, h, range, arc);
    const ps = playerFoes(x, z, h, range, arc);
    if (ps.length) list = [...list, ...ps].sort((a, b) => gapTo(a, x, z) - gapTo(b, x, z));
    return f && inArc(f, x, z, h, range, arc ?? 0.9) ? [f, ...list] : list;
  };
  // blows at players this moment go to the server together (one sweep or burst, one message)
  let pvpQueue = null;
  function pvpBlow(m, mult, shotWith) {
    const b = shotWith?.type === 'bow' ? { k: 'arrow' } : blowKind;
    const key = `${b.k}:${b.id || ''}`;
    if (pvpQueue && pvpQueue.key !== key) flushPvp();
    if (!pvpQueue) { pvpQueue = { key, b: { ...b, n: b.k === 'swing' ? Math.round(mult * 100) / 100 : undefined }, o: [] }; queueMicrotask(flushPvp); }
    if (!pvpQueue.o.includes(m.pvp)) pvpQueue.o.push(m.pvp);
  }
  // when a player last hit you, and who (your Fighting Drone shoots back; no Recall Beacon in a fight)
  let pvpHurtAt = 0;
  const pvpHitBy = new Map();
  // what the server says of a fight between players (see live.js onFight)
  function fightNews(m) {
    if (m.t === 'hit') {
      const o = others.get(m.o);
      if (o) floatText(`${m.dmg}${m.crit ? '!' : ''}`, new THREE.Vector3(o.x, o.y + o.height + 0.2, o.z), m.crit ? 'crit' : 'dmg');
    } else if (m.t === 'hurt') {
      if (!game || dead) return;
      pvpHurtAt = Date.now();
      if (Number.isInteger(m.from)) pvpHitBy.set(m.from, pvpHurtAt);
      lastHurt = clock.elapsedTime;
      const took = corePw ? corePw.absorb(m.dmg) : m.dmg; // (your bubble or plating, as on the server's word)
      floatText(`-${took}${m.crit ? '!' : ''}`, pos.clone().add(new THREE.Vector3(0, bodyH, 0)), 'hurt');
      if (took > 0 && game.damage(took)) defeated({ kind: { name: m.by } }, 'player');
      else {
        flinch(m.crit ? 1.6 : 1.1);
        // the blows held by a Core Override landed: thrown back, away from who struck (server/live/locks.js)
        if (m.push && Number.isFinite(m.push.x) && Number.isFinite(m.push.z) && !riding?.flying && !sailing?.aboard) {
          const v = Math.hypot(m.push.x, m.push.z);
          if (v > 0 && v <= 20) hazardToss(m.push.x, m.push.z, knockLift(v));
        }
      }
    } else if (m.t === 'dead') defeated({ kind: { name: m.by } }, 'player');
    else if (m.t === 'kill') { say(`You beat ${m.name}! A Gem Shard is yours`, 'exp'); game.addItem(GEM_SHARD, 1); }
    else if (m.t === 'nofight' && m.why) say(m.why, 'note');
    else if (m.t === 'war' && m.text) say(m.text, 'exp');
    else if (m.t === 'dome' || m.t === 'lock' || m.t === 'free' || m.t === 'rb') overrideNews(m);
    else if (m.t === 'held') heldNews(m);
  }
  // a main power held a player (the server's word, server/live/powers.js): you, or someone near
  function heldNews(m) {
    const secs = Math.min(20, Number(m.secs) || 1);
    if (m.id !== pvp?.me?.()) {
      const o = others.get(m.id);
      if (o) corePw?.heldOther({ id: m.id, ...o }, m, clock.elapsedTime);
      return;
    }
    // you: held where you stand (the lock screen is Core Override's: a hold shows lighter, with its name)
    overrideFx.unlockScreen(canvas);
    say(`${String(m.mv || 'A hold').slice(0, 30)} from ${String(m.by || 'a player').slice(0, 24)}: ${m.k === 'lift' ? 'lifted off the ground' : 'held still'} for ${secs.toFixed(1)} s`, 'hurt');
    skillFx.play({ type: 'sweep', el: 'Shadow', name: m.mv || 'Hold', radius: 1.2 }, { p: pos.clone(), h: bodyH, heading });
    if (m.k === 'lift') liftedMe = { from: clock.elapsedTime, until: clock.elapsedTime + secs };
  }
  let liftedMe = null;
  function flushPvp() {
    const q = pvpQueue;
    pvpQueue = null;
    if (q?.o.length) pvp?.hit({ ...q.b, o: q.o });
  }

  // ---------- Core Override (data/override.mjs, overridefx.js) ----------
  // A grey dome opens round the user. Every monster inside is locked where it stands (creatures.js
  // skips it, and the blows it takes are held back until it is let go: all of them land at once);
  // on the game's server every player inside who may be fought is locked too, their own world held
  // still behind a lock screen. Nobody outside may walk in. From level 200 a second press while it
  // rests is Rollback: back to where you stood, and your health, ROLLBACK_S seconds ago.
  const lockedMobs = [];    // monsters you locked: [{ m, virus }]
  let myDome = null, lockedSaid = 0, jammedUntil = 0, rollbackAt = -1e9, ovrTint = false;
  const trail = [];         // where you were and your health, every quarter second, for Rollback
  const domesIn = new Set(); // domes you stood in as they opened (you may stay in one, not walk into one)
  const immuneToLock = (m) => m.dead || m.kind?.beast || m.wb || m.boss || m.practice || m.duel || m.pvp;
  function lockMonster(m, until, sk) {
    if (immuneToLock(m) || m.locked > until) return;
    const secs = lockFor(game.character.level, m.level, until - clock.elapsedTime) * (m.chief ? 0.5 : 1);
    if (secs < MIN_LOCK) return;
    m.locked = clock.elapsedTime + secs; m.held = 0; m.heldStrong = false;
    if (!lockedMobs.some((e) => e.m === m)) lockedMobs.push({ m, virus: !!sk.virus });
  }
  function useOverride(sk) {
    const t = clock.elapsedTime, y = depth || inside ? pos.y : heightAt(pos.x, pos.z);
    myDome = overrideFx.open({ x: pos.x, y, z: pos.z, r: sk.radius, secs: sk.secs, owner: 'me' }, t);
    myDome.sk = sk;
    domesIn.add(myDome);
    for (const m of creatures.list) if (Math.hypot(m.x - pos.x, m.z - pos.z) - (m.radius || 0) < sk.radius) lockMonster(m, t + sk.secs, sk);
    // the game's server locks the players inside who may be fought, and shows the dome to everyone near
    if (pvp?.override && onFightingGround()) pvp.override({ x: pos.x, y, z: pos.z });
    faceLock();
    skillFx.play({ ...sk, type: 'sweep', el: 'Steel' }, { p: pos.clone(), h: bodyH, heading });
    fight.shake(0.25);
    say(`${sk.name}: every core within ${sk.radius} m is locked for ${sk.secs} s`, 'exp');
    return 'ok';
  }
  // let a locked monster go: everything it was dealt lands now
  function releaseMonster(e, t) {
    const m = e.m;
    m.locked = 0;
    if (e.virus && !m.dead) m.virusUntil = t + VIRUS_SECS;
    const dmg = Math.round(m.held || 0), blows = m.heldN || 0;
    m.held = 0; m.heldN = 0;
    if (!dmg || m.dead) return;
    floatText(`${dmg}!`, new THREE.Vector3(m.x, m.y + m.height + 0.5, m.z), 'crit');
    finishHit(m, creatures.hit(m, dmg, m.heldHow || 'blunt', true), { unarmed: false });
    // every blow that waited lands at once: it is thrown back, away from you (further the more blows)
    const far = pushMetres(blows) * (m.chief ? 0.5 : 1);
    if (far > 0 && !m.dead) {
      let dx = m.x - pos.x, dz = m.z - pos.z;
      const d = Math.hypot(dx, dz) || 1;
      thrown.push({ m, dx: dx / d, dz: dz / d, left: far });
    }
  }
  // monsters thrown back as their held blows land: slid along the ground, stopped by walls
  const thrown = [];
  let throwAt = 0;
  function throwTick(dt) {
    for (let i = thrown.length - 1; i >= 0; i--) {
      const e = thrown[i], m = e.m, step = Math.min(e.left, 12 * dt);
      const nx = m.x + e.dx * step, nz = m.z + e.dz * step;
      if (m.dead || step <= 0 || blockedAt(nx, nz, m.radius || 0.4, m.y)) { thrown.splice(i, 1); continue; }
      m.x = nx; m.z = nz; e.left -= step;
      if (e.left <= 0.01) thrown.splice(i, 1);
    }
  }
  function overrideTick(t) {
    overrideFx.update(t);
    if (thrown.length) throwTick(Math.min(0.05, t - (throwAt || t))); throwAt = t;
    // monsters that wander into your dome while it is up are locked too, for the time it has left
    if (myDome && myDome.until > t) {
      for (const m of creatures.list) if (!m.locked && Math.hypot(m.x - myDome.x, m.z - myDome.z) < myDome.r) lockMonster(m, myDome.until, myDome.sk);
    } else myDome = null;
    for (let i = lockedMobs.length - 1; i >= 0; i--) {
      const e = lockedMobs[i];
      if (e.m.locked > t && !e.m.dead && creatures.list.includes(e.m)) continue;
      lockedMobs.splice(i, 1);
      releaseMonster(e, t);
    }
    // the walls of a dome that is not yours can't be walked into
    if (overrideFx.domes.length) {
      const was = { x: pos.x, z: pos.z };
      overrideFx.keepOut(pos, t, bodyR, (d) => domesIn.has(d));
      if ((was.x !== pos.x || was.z !== pos.z) && t - lockedSaid > 3) { lockedSaid = t; say('A grey dome of signal: you can\'t get in until it lets go', 'note'); }
      for (const d of [...domesIn]) if (d.until <= t) domesIn.delete(d);
    }
    // inside your own dome the world loses its colour
    const tint = !!myDome && Math.hypot(pos.x - myDome.x, pos.z - myDome.z) < myDome.r;
    if (tint !== ovrTint) { ovrTint = tint; if (!canvas.style.filter.startsWith('grayscale')) canvas.style.filter = tint ? 'saturate(.25) contrast(1.05)' : ''; }
    // where you were, for Rollback (not while dead, and only in the same place: out, a cave, a room)
    if (!trail.length || t - trail[trail.length - 1].t >= 0.25) {
      trail.push({ t, x: pos.x, y: pos.y, z: pos.z, hp: game.character.hp, where: placeNow() });
      while (trail.length && t - trail[0].t > ROLLBACK_S + 2) trail.shift();
    }
  }
  function rollback() {
    const t = clock.elapsedTime;
    if (dead || inHall) return false;
    if (t - rollbackAt < ROLLBACK_REST_S) { say(`Rollback: ready in ${Math.ceil(ROLLBACK_REST_S - (t - rollbackAt))}s`, 'hurt'); return false; }
    const here = placeNow();
    const back = trail.find((e) => t - e.t <= ROLLBACK_S + 0.2 && e.where === here);
    if (!back) { say('Rollback: nowhere to go back to here', 'hurt'); return false; }
    rollbackAt = t;
    // on the game's server it says where you were (it keeps its own record): see overrideNews 'rb'
    if (pvp?.rollback && onFightingGround()) { pvp.rollback(); return true; }
    rollTo(back.x, back.y, back.z, back.hp);
    return true;
  }
  // Core Override as a main Core Power (data/corepowers.mjs 'override'): its dome, Virus Strike and
  // Rollback, paid for in GP and counted toward the power's level like any other move
  function useOverridePower(sk) {
    const c = game.character;
    if (c.sp < sk.sp) return 'sp';
    let r = 'busy', foes = 0;
    if (sk.type === 'override') {
      const had = lockedMobs.length;
      r = useOverride(overrideMove(sk));
      foes = Math.max(0, lockedMobs.length - had);
    } else if (sk.type === 'rollback') r = rollback() ? 'ok' : 'busy';
    else if (sk.type === 'virus') { const n = virusStrike(sk); r = n ? 'ok' : 'none'; foes = n; }
    if (r !== 'ok') return r;
    c.sp = Math.max(0, c.sp - sk.sp);
    game.touch('sp');
    game.powerUsed?.(sk.id, foes);
    return 'ok';
  }
  // Virus Strike: the foe in front of you (or a player) is hit and keeps less of its defence for a while
  function virusStrike(sk) {
    const m = foeAt(pos.x, pos.z, heading, sk.reach);
    if (!m) { say(`${sk.name}: nothing in reach`, 'note'); return 0; }
    blowKind = { k: 'power', id: sk.id };
    faceLock();
    const st = game.stats();
    damageMonster(m, sk.mult, st.matk > st.atk, howOf({ skill: { type: 'bolt' }, weapon: game.weapon() }));
    if (!m.pvp && !m.duel && !m.dead) m.virusUntil = clock.elapsedTime + (sk.secs || VIRUS_SECS);
    const mv = moveFor({ type: 'bolt', stat: 'def' });
    attackT = -1; swungAt = clock.elapsedTime;
    skillPose = { move: mv, t: 0, dur: mv.dur };
    skillFx.play({ ...sk, type: 'bolt', el: 'Lightning', color: sk.color }, { p: pos.clone(), h: bodyH, heading });
    say(`${sk.name}: its defence is down for ${Math.round(sk.secs || VIRUS_SECS)} s`, 'exp');
    return 1;
  }
  function rollTo(x, y, z, hp) {
    pos.set(x, y, z); velY = 0; speedNow = 0; autoWalk = false; snapCam = true;
    if (Number.isFinite(hp) && hp > game.character.hp) game.heal(hp - game.character.hp);
    trail.length = 0;
    skillFx.play({ type: 'sweep', el: 'Steel', name: 'Rollback', radius: 1.5 }, { p: pos.clone(), h: bodyH, heading });
    say('Rollback: back where you stood', 'exp');
  }
  // what the game's server says of Core Overrides near you
  function overrideNews(m) {
    const t = clock.elapsedTime;
    if (m.t === 'dome') {
      if (m.mine || !Number.isFinite(m.x)) return;
      const d = overrideFx.open({ x: m.x, y: Number.isFinite(m.y) ? m.y : heightAt(m.x, m.z), z: m.z, r: m.r, secs: m.secs, owner: m.by }, t);
      if (Math.hypot(pos.x - m.x, pos.z - m.z) < m.r) domesIn.add(d);
    } else if (m.t === 'lock') {
      // your core is locked: your world holds still behind the lock screen until the server lets you go
      overrideFx.lockScreen(m.secs, m.by, canvas);
      hold('locked', true);
      clearTimeout(lockTimer);
      lockTimer = setTimeout(() => overrideNews({ t: 'free' }), (m.secs + 3) * 1000); // (in case the word is lost)
    } else if (m.t === 'free') {
      clearTimeout(lockTimer);
      overrideFx.unlockScreen(canvas);
      hold('locked', false);
      if (m.jam > 0) { jammedUntil = performance.now() + m.jam * 1000; say(`Signal Jam: no skills or Element Arts for ${m.jam} s`, 'hurt'); }
    } else if (m.t === 'rb' && [m.x, m.y, m.z].every(Number.isFinite)) rollTo(m.x, m.y, m.z, m.hp);
  }
  let lockTimer = 0;
  // a locked monster's name tag can't be seen through the dome from outside it
  const tagHidden = (m) => { const d = overrideFx.domeAt(m.x, m.z, clock.elapsedTime); return !!d && Math.hypot(camera.position.x - d.x, camera.position.z - d.z) > d.r; };
  const jammed = () => performance.now() < jammedUntil;

  // Hit a monster with your weapon (or fists); `mult` and `magic` come from skills
  function damageMonster(m, mult = 1, magic = null, how = null, shotWith = null) {
    corePw?.struck(); // (a blow shows you: the Light-Bend Cloak and a Disguise end)
    if (quietUntil) { quietUntil = 0; say('Silent Step ends: they can hear you', 'note'); }
    const w = shotWith || game?.weapon();
    const s = game.stats();
    const useMagic = magic ?? !!w?.magic;
    if (m.duel) { onEvent?.('duel-hit', { mult: (w || magic !== null ? 1 : 0.6) * mult, magic: !!useMagic }); return 1; }
    if (m.pvp) { pvpBlow(m, (w || magic !== null ? 1 : 0.6) * mult, shotWith); return 1; }
    // (an Iron Fist's bare hands hit with full ATK and more; anyone else's fists at 60%)
    const perk = perkOf(game.character.cls), fists = !w && !useMagic && perk.fists;
    let dmg = (fists ? s.atk * perk.fists : w || magic !== null ? (useMagic ? s.matk * buffed('matk') : s.atk) : s.base.atk * 0.6 + 2) * mult * buffed('atk') * hiddenEdge(perk, m, s.hp);
    dmg = dmg * (0.9 + Math.random() * 0.2) - m.def * 0.5 * (m.virusUntil > clock.elapsedTime ? VIRUS_DEF : 1); // (a Core Override's Virus)
    // a foe far above your level barely feels your blows (world bosses are for a crowd: not there)
    const shrink = m.wb ? 1 : gapShrink(game.character.level, m.level);
    dmg *= shrink;
    if (shrink < 0.3 && !m.gapSaid) { m.gapSaid = true; say(`Your blows barely scratch the level ${m.level} ${m.title || m.kind.name}. It is far too strong for you`, 'hurt'); }
    const crit = Math.random() < 0.1 + Math.min(character.stats.dex * 0.002, 0.25);
    if (crit) dmg *= 1.6;
    dmg = Math.max(1, Math.round(dmg));
    floatText(`${dmg}${crit ? '!' : ''}`, new THREE.Vector3(m.x, m.y + m.height + 0.2, m.z), crit ? 'crit' : 'dmg');
    // the blow lands: sparks (or dust, or a flash of magic) where it hit, a little shake, and on a
    // heavy blow (a critical hit, the last hit of a combo, a strong skill) a moment's freeze
    const heavy = crit || mult >= 1.4;
    const toward = Math.atan2(pos.x - m.x, pos.z - m.z), skin = Math.min(m.radius || 0.5, 1.5);
    fight.sparks(m.x + Math.sin(toward) * skin, m.y + m.height * 0.6, m.z + Math.cos(toward) * skin, useMagic ? 'magic' : w ? 'blade' : 'blunt', heavy ? 18 : 9);
    fight.shake(heavy ? 0.3 : 0.14);
    if (heavy) fight.hitStop(0.07);
    fight.fought(clock.elapsedTime);
    // the blade takes wear from every blow (more from hard ones), unless it was an arrow or Element Arts
    if (w && !shotWith && !useMagic) game.wear('weapon', heavy || m.def > s.atk * 0.5);
    // the weapon's own effect, and a coating's, if it has one
    if (w && !magic) {
      const own = weaponEffect(w, w.plus);
      if (own && Math.random() < own.chance) applyEffect(m, own.id, dmg, own.power);
      if (w.coat) { applyEffect(m, w.coat.id, dmg, 1); game.useCoat(); }
    }
    finishHit(m, creatures.hit(m, dmg, how || howOf({ weapon: w }), crit), { unarmed: !w });
    return dmg;
  }
  // a hidden class's edge in a fight (data/hiddenclasses.mjs): at night, against a stronger foe, near falling
  function hiddenEdge(perk, m, maxHp) {
    const c = game.character;
    return (night ? perk.night || 1 : 1) * (m.level > c.level ? perk.above || 1 : 1) * (c.hp < maxHp * (perk.brinkAt || 0) ? perk.brink || 1 : 1);
  }
  // pin a foe in place: it can't move or strike for a while (bosses shake it off in half the time)
  function pinFoe(m, secs) {
    m.stun = Math.max(m.stun || 0, m.boss || m.chief ? secs / 2 : secs);
  }
  // A blow's effect: drain heals you; the rest (burn, poison, frost, shock...) ails the foe, as
  // strongly as the level gap allows (data/ailments.mjs). `level`: the attacker's (yours, or your dragon's)
  function applyEffect(m, id, dmg, power, level = game.character.level) {
    const fx = EFFECTS[id];
    if (!fx || m.dead || m.hp <= 0) return;
    if (fx.heal) { game.heal(Math.max(1, Math.round(dmg * fx.heal * power))); return; }
    ailments.apply(m, id, { dmg, power, level });
  }
  // a skill's or spell's own effect, or else its element's (a Fire skill can burn, a Lightning one shock...)
  const effectOf = (own, el) => own || (ELEMENT_FX[el] ? { id: ELEMENT_FX[el], chance: ELEMENT_CHANCE } : null);
  // `blow`: set when the blow was your own ({ unarmed }), so a kill can count for your deeds
  function finishHit(m, reward, blow = null) {
    if (m.caravanFoe && !m.caravanHelped) { m.caravanHelped = true; caravans.helped(m); } // (you are defending a caravan)
    if (m.practice) { if (reward) { m.onYield?.(); setTimeout(() => creatures.removeWhere((q) => q === m), 2500); } return; }
    if (!reward && !lastFoe) lastFoe = { m, at: clock.elapsedTime }; // (a pet told to fight joins in against what you strike)
    if (blow && !reward && !m.farm) myFoe = { m, at: clock.elapsedTime }; // (and your mount and companions go for it too)
    if (reward?.animal) {
      petShare(m, reward.exp);
      reward.exp = m.revived ? 0 : Math.max(1, Math.round(reward.exp * killExpScale(game.character.level - m.level)));
      floatText(`+${reward.exp} EXP`, new THREE.Vector3(m.x, m.y + m.height + 0.5, m.z), 'exp');
      game.gainExp(reward.exp);
      takeCore(m);
      say(`${reward.name} down. {key:use_body} beside the wreck: drag it to a Salvager, or strip it yourself`, 'note');
      onEvent?.('hunt', reward);
      return;
    }
    if (reward?.maimed) { floatText('Hand cut off!', new THREE.Vector3(m.x, m.y + m.height + 0.6, m.z), 'crit'); return; }
    if (reward) {
      m.onDeath?.();
      if (m.village) villageFallen(m);
      // what kind of foe it was (a village chief, a cave boss, a royal guard), for whoever is watching
      Object.assign(reward, { chief: !!m.chief, boss: !!m.boss, depth: !!m.depth, royal: !!m.kind.royal, race: m.kind.body?.race, mine: blow, night });
      // monsters far below your level teach you little
      petShare(m, reward.exp);
      reward.exp = m.revived ? 0 : Math.max(1, Math.round(reward.exp * killExpScale(game.character.level - m.level)));
      floatText(`+${reward.exp} EXP`, new THREE.Vector3(m.x, m.y + m.height + 0.7, m.z), 'exp');
      game.gainExp(reward.exp);
      reward.coins = Math.round(reward.coins * (perkOf(game.character.cls).loot || 1)); // (more for a Treasure Seeker)
      game.gainCoins(reward.coins);
      // now and then a Skill Stone, with a skill of your element (or none) chosen at random
      if (Math.random() < stoneChance(m.level)) {
        const st = randomStone((el) => fitsElement(game.character, el));
        reward.drops.push([st, 1]);
        floatText(ITEMS[st].name, new THREE.Vector3(m.x, m.y + m.height + 1.2, m.z), 'crit');
      }
      for (const [id, n] of reward.drops) game.addItem(id, n);
      takeCore(m);
      onEvent?.('kill', reward);
    }
  }
  // every beaten creature leaves you its Heart Gem (data/gems.mjs); one you raised again has none left
  function takeCore(m) {
    if (m.revived) return;
    const id = gemOf(m.kind, m.kindId, m.level, !!(m.boss || m.chief || m.wb || m.kind.royal || m.kind.beast?.boss));
    game.addItem(id, 1);
    floatText(ITEMS[id].name, new THREE.Vector3(m.x, m.y + m.height + 0.25, m.z), 'note');
  }

  // ---------- what you do, shown to players close by (see live.js), and what they do, shown here ----------
  const rd = (v) => Math.round(v * 100) / 100;
  const vec = (v) => [rd(v.x), rd(v.y), rd(v.z)];
  const toVec = (a) => (Array.isArray(a) && a.length === 3 && a.every(Number.isFinite) ? new THREE.Vector3(a[0], a[1], a[2]) : null);
  const share = (a) => onEvent?.('act', a);
  // the parts of a skill its look and move need (a Unique Skill is your own, so it is sent whole)
  function slimSkill(sk) {
    const out = {};
    for (const [k, v] of Object.entries(sk)) if (['string', 'number', 'boolean'].includes(typeof v) && k.length < 24 && String(v).length < 60) out[k] = v;
    return out;
  }
  function actOther(m) {
    // their monsters, and their blows on yours
    if (m.k === 'haz') { hazards?.fromOther(m, { pos, outdoors: !depth && !inside, safe: safeHere, dead }); return; } // (a bolt or a rockslide beside a player near you)
    if (m.k === 'mobs') { if (!inside) creatures.netApply(m.i, m.l); return; }
    // another player's blow killed one of your monsters: the kill is theirs, so tell their game
    if (m.k === 'mobhit') { if (creatures.netHit(m.n, Number(m.d), m.how)) share({ k: 'mobwon', o: m.i, n: m.n }); return; }
    // your blow killed another player's monster in their game (yours had not caught up yet): your EXP and loot
    if (m.k === 'mobwon') { const won = creatures.netWon(m.i, m.n); if (won) finishHit(won.m, won.reward); return; }
    // a thing someone picked up (or their animal ate): gone; one they threw: it flies from their hand
    if (m.k === 'gone') { drops.remove(Number(m.n)); return; }
    if (m.k === 'drop') {
      const row = m.d, from = toVec(m.f);
      if (row && Number.isInteger(row.id) && ITEMS[row.item?.id] && [row.x, row.y, row.z].every(Number.isFinite) && from && from.distanceTo(new THREE.Vector3(row.x, row.y, row.z)) < 20 && m.p === placeNow()) drops.thrown(row, from);
      return;
    }
    if (m.k === 'cpow') { const q = others.get(m.i); if (q) corePw?.fromOther(m, { id: m.i, ...q }); return; }
    const o = others.entry(m.i);
    if (!o || !o.body.visible) return;
    const b = o.body, p = b.position.clone(), h = b.userData.height || 1.8, hd = b.rotation.y;
    if (Math.hypot(p.x - pos.x, p.z - pos.z) > 150) return;
    const pose = (move, dur) => others.act(m.i, { move, t: 0, dur });
    if (m.k === 'roll') others.act(m.i, { kind: 'roll', t: 0, dur: ROLL_TIME });
    else if (m.k === 'flinch') others.flinch(m.i, Math.max(0.5, Math.min(2, Number(m.s) || 1)));
    else if (m.k === 'parry') { const at = toVec(m.at); if (at && at.distanceTo(p) < 4) fight.sparks(at.x, at.y, at.z, 'blade', 20); }
    else if (m.k === 'petatk') { if (['breath', 'bite', 'claws', 'tail', 'kick'].includes(m.how)) others.petStrike(m.i, Math.max(0, Math.min(PACK_MAX, Math.round(Number(m.p) || 0))), m.how, toVec(m.t)); }
    else if (m.k === 'swing') others.act(m.i, { kind: 'swing', t: 0, dur: Math.min(2, Math.max(0.2, Number(m.d) || 0.4)), armed: !!m.armed, blade: !!m.blade, bow: false });
    else if (m.k === 'arrow') {
      const from = toVec(m.f), to = toVec(m.t);
      others.act(m.i, { kind: 'swing', t: 0, dur: Math.min(2, Math.max(0.2, Number(m.d) || 0.6)), armed: true, bow: true, blade: false });
      if (from && to && from.distanceTo(to) < 200) {
        const obj = arrowMesh();
        obj.position.copy(from);
        scene.add(obj);
        const dist = from.distanceTo(to);
        // (only for show: it hurts nothing here; the shooter's own game deals the damage)
        arrows.push({ obj, from, to, m: null, t: 0, dur: Math.max(0.08, dist / ARROW_SPEED), lift: dist * 0.04, stuck: 0, sharp: 0, w: null });
      }
    } else if (m.k === 'skill' && m.sk && typeof m.sk === 'object') {
      const sk = { ...m.sk };
      const mv = moveFor(sk);
      pose(mv, mv.dur);
      const to = m.to && [m.to.x, m.to.y, m.to.z].every(Number.isFinite) ? m.to : null;
      const look = { p, h, heading: hd, to, path: Array.isArray(m.path) ? m.path.slice(0, 20).map(toVec).filter(Boolean) : [] };
      const go = () => { try { skillFx.play(sk, look); } catch { /* a skill this game doesn't know */ } };
      if (mv.hit > 0) setTimeout(go, mv.dur * mv.hit * 1000); else go();
    } else if (m.k === 'self') {
      skillFx.play({ id: 'self', unique: true, element: String(m.el || 'Light'), tier: 1, type: m.heal ? 'heal' : 'buff' }, { p, h, heading: hd });
      pose(moveFor(m.heal ? { type: 'heal' } : { type: 'buff', stat: 'def' }), 0.8);
    } else if (m.k === 'spell') {
      const from = toVec(m.f), to = toVec(m.t), el = String(m.el || 'Light');
      if (!m.plain) pose(moveFor({ type: 'bolt' }), 0.6);
      if (from && to && from.distanceTo(to) < 100) skillFx.spell(el, from, to);
      else if (from && !m.t) for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; skillFx.spell(el, from, new THREE.Vector3(p.x + Math.sin(a) * 6, p.y + 0.4, p.z + Math.cos(a) * 6)); }
    }
  }

  // A Core Power's move: GP, the move itself, the body's move and its points toward the power's level
  function usePower(sk) {
    const c = game.character;
    if (c.sp < sk.sp) return 'sp';
    blowKind = { k: 'power', id: sk.id };
    faceLock();
    const before = c.sp;
    const r = corePw.use(sk);
    if (r !== 'ok') { blowKind = { k: 'swing' }; return r; }
    c.sp = Math.max(0, before - sk.sp);
    game.touch('sp');
    game.powerUsed?.(sk.id, 1);
    const mv = moveFor({ type: sk.slot === 'attack' ? (sk.type === 'ambush' ? 'strike' : 'bolt') : 'buff', stat: 'def' });
    attackT = -1; swungAt = clock.elapsedTime;
    skillPose = { move: mv, t: 0, dur: mv.dur };
    const f = { x: pos.x + Math.sin(heading) * 6, z: pos.z + Math.cos(heading) * 6 };
    share({ k: 'cpow', t: 'fx', ty: sk.type, x: rd(f.x), z: rd(f.z), h: rd(heading), c: sk.color });
    say(sk.name, 'exp');
    return 'ok';
  }

  // The Healer's Scanner: every foe within reach shows its level and HP (and a lurker waiting to
  // spring), and players hidden by a cloak can be seen again for a while (world/corepowers.js)
  function scanAround(sk) {
    const near = creatures.list.filter((m) => !m.dead && !m.farm && Math.hypot(m.x - pos.x, m.z - pos.z) < sk.radius)
      .sort((a, b) => Math.hypot(a.x - pos.x, a.z - pos.z) - Math.hypot(b.x - pos.x, b.z - pos.z)).slice(0, 12);
    near.forEach((m, i) => setTimeout(() => {
      if (m.dead) return;
      const hp = Math.max(1, Math.round(100 * m.hp / m.maxHp));
      floatText(`${m.state === 'lurk' ? 'Lurking! ' : ''}${m.title || m.kind?.name || 'Monster'} Lv ${m.level} · ${hp}% HP`, new THREE.Vector3(m.x, m.y + m.height + 0.6, m.z), m.state === 'lurk' ? 'hurt' : 'note');
    }, 120 + i * 90));
    const shown = corePw?.scanReveal(pos.x, pos.z, sk.radius, sk.secs) || 0;
    say(`Scanner: ${near.length} foe${near.length === 1 ? '' : 's'} within ${sk.radius} m${shown ? `, ${shown} hidden player${shown === 1 ? '' : 's'} shown` : ''}`, 'exp');
  }

  // Use a skill (see data/skills.mjs). Returns 'ok', 'sp' (not enough SP), 'none' (nothing to hit) or 'busy'.
  function useSkill(sk) {
    if (!game || dead || resting() || stoppedFor.has('locked')) return 'busy';
    if (jammed() && sk.type !== 'appraise') { say('Your core is jammed: no skills for a moment', 'hurt'); return 'busy'; }
    if (sheathed && sk.type !== 'appraise') { sayPutAway(); return 'busy'; }
    // Appraisal: look at whatever is in front of you (a monster, if one is near) and open the window
    if (sk.type === 'appraise') {
      const m = creatures.target(pos.x, pos.z, heading, 30);
      onEvent?.('appraise', { monster: m ? { name: m.title || m.kind?.name || 'Monster', level: m.level, hp: Math.round(m.hp), maxHp: m.maxHp, atk: m.atk, def: m.def, boss: !!m.boss, chief: !!m.chief } : null });
      return 'ok';
    }
    if (sk.power === 'override') return useOverridePower(sk); // (Core Override's three moves: below)
    const c = game.character;
    // a Core Power's move (data/corepowers.mjs, played by world/corepowers.js)
    if (sk.power) return usePower(sk);
    // a skill of another element is weaker in your hands, one of the element opposite yours can't
    // be used at all, and one of your own is the strongest (data/elements.mjs; a Unique Skill has none)
    if (!sk.unique && sk.mult) {
      const pw = elementPower(c, sk.el);
      if (!pw) { say(blockedText(c, sk.el, sk.name), 'hurt'); return 'busy'; }
      if (pw !== 1) sk = { ...sk, mult: sk.mult * pw };
    }
    if (c.sp < sk.sp) return 'sp';
    // an element skill draws on that element's cell of your Element Tank too (a weapon skill has none)
    if (!sk.unique && TANK_ELEMENTS.includes(sk.el) && tankLevel(c, sk.el) < tankCost(sk.sp)) { tankEmpty(sk.el, sk.name); return 'busy'; }
    blowKind = { k: 'skill', id: sk.id };
    faceLock();
    const reachNear = bodyR + Math.max(1.8, weaponReach(game.weapon()).reach) * Math.max(0.8, bodyH / 1.8);
    const look = { p: pos.clone(), h: bodyH, heading };
    // a Unique Skill (and a monster-form power, data/beastpower.mjs) hits with whichever is stronger,
    // ATK or MATK, and carries its element's effect (a freeze slows every foe it hits; a devouring blow heals you)
    const skHow = howOf({ skill: sk, weapon: game.weapon() });
    let hitFoe = (m, mult, magic) => damageMonster(m, mult, magic, skHow);
    const skFx = sk.unique ? null : effectOf(sk.effect, sk.el);
    if (!sk.unique && (skFx || sk.hold || sk.stun || sk.drain)) {
      // the wider book of skills (data/skills.mjs): burns and poisons, slows, pins, and life drain
      hitFoe = (m, mult, magic) => {
        const hp = m.hp;
        const dmg = damageMonster(m, mult, magic, skHow);
        if (sk.drain) game.heal(Math.max(1, Math.round(dmg * sk.drain)));
        if (m.dead || m.hp <= 0) return;
        if (sk.hold) m.slow = Math.max(m.slow || 0, sk.hold);
        if (sk.stun) pinFoe(m, sk.stun);
        if (skFx && Math.random() < skFx.chance) applyEffect(m, skFx.id, Math.max(1, hp - m.hp), 1);
      };
    }
    if (sk.unique) {
      const st = game.stats();
      hitFoe = (m, mult) => {
        const hp = m.hp;
        const dmg = damageMonster(m, mult, st.matk > st.atk, skHow);
        if (sk.drain) game.heal(Math.max(1, Math.round(dmg * sk.drain)));
        if (m.dead || m.hp <= 0) return;
        if (sk.hold) m.slow = Math.max(m.slow || 0, sk.hold);
        if (sk.stun) pinFoe(m, sk.stun);
        if (sk.effect) applyEffect(m, sk.effect, Math.max(1, hp - m.hp), 1 + sk.tier * 0.3);
      };
    }
    if (sk.breath) {
      // dragon breath (data/dragons.mjs): a cone that burns every foe along it, hardest up close and
      // weaker the further it reaches
      const foes = foesAt(pos.x, pos.z, heading, sk.reach, 0.32).slice(0, BREATH_FOES);
      for (const m of foes) hitFoe(m, sk.mult * breathFalloff(Math.max(0, gapTo(m, pos.x, pos.z)), sk.reach), sk.magic || null);
      const d = sk.reach, x = pos.x + Math.sin(heading) * d, z = pos.z + Math.cos(heading) * d;
      look.to = { x, y: heightAt(x, z), z, h: bodyH };
      look.breath = true;
    } else if (sk.type === 'strike' || sk.type === 'bolt') {
      // with nobody in reach the skill still goes off, into the air in front of you
      const m = foeAt(pos.x, pos.z, heading, sk.type === 'bolt' ? sk.reach : reachNear + 0.4);
      if (m) {
        look.to = { x: m.x, y: m.y, z: m.z, h: m.height };
        hitFoe(m, sk.mult, sk.magic || null);
      } else {
        const d = sk.type === 'bolt' ? sk.reach : reachNear;
        const x = pos.x + Math.sin(heading) * d, z = pos.z + Math.cos(heading) * d;
        look.to = { x, y: sk.type === 'bolt' ? heightAt(x, z) : pos.y, z, h: bodyH };
      }
    } else if (sk.type === 'sweep') {
      const near = creatures.list.filter((m) => !m.dead && !m.farm && Math.hypot(m.x - pos.x, m.z - pos.z) - m.radius < sk.radius);
      const f = foeProxy();
      if (f && Math.hypot(f.x - pos.x, f.z - pos.z) - f.radius < sk.radius) near.unshift(f);
      for (const m of near) hitFoe(m, sk.mult, sk.magic || null);
    } else if (sk.type === 'dash') {
      // rush forward, stopping at the first foe in the way
      look.path = [];
      for (let d = 0; d < sk.dist; d += 0.4) {
        const px = pos.x, pz = pos.z;
        pos.x += Math.sin(heading) * 0.4; pos.z += Math.cos(heading) * 0.4;
        // (a dash stops at a cave's or a Gate's wall, or a room's, instead of running on into it)
        if (depth && !depth.built.openAt(pos.x, pos.z, bodyR * 0.6)) { pos.x = px; pos.z = pz; break; }
        if (inside) inside.built.clampPos(pos);
        colliders.push(pos, bodyR);
        look.path.push(new THREE.Vector3(pos.x, heightAt(pos.x, pos.z) + bodyH * 0.5, pos.z));
        const m = foeAt(pos.x, pos.z, heading, reachNear);
        if (m) { hitFoe(m, sk.mult, null); break; }
      }
      pos.y = Math.max(pos.y, heightAt(pos.x, pos.z));
    } else if (sk.type === 'heal') {
      game.heal(game.stats().hp * sk.pct / 100);
      floatText(`+${Math.round(game.stats().hp * sk.pct / 100)} HP`, pos.clone().add(new THREE.Vector3(0, bodyH, 0)), 'exp');
    } else if (sk.type === 'buff') {
      buffs[sk.stat] = { pct: sk.pct, until: clock.elapsedTime + sk.secs };
    } else if (sk.type === 'fly') {
      // Updraft Flight: no room for it indoors, underground, in the water or in the saddle
      if (inside || depth || riding?.riding || swimming) { say('No open sky to fly in here', 'hurt'); return 'busy'; }
      windFlyUntil = clock.elapsedTime + sk.secs; windFlyTop = sk.height;
      pos.y += 0.6; // (a little lift as the wind takes you)
    } else if (sk.type === 'quiet') {
      quietUntil = clock.elapsedTime + sk.secs;
    } else if (sk.type === 'scan') {
      scanAround(sk);
    }
    c.sp = Math.max(0, c.sp - sk.sp);
    if (!sk.unique) spendTank(c, sk.el, sk.sp);
    game.touch('sp');
    // the body acts it out with the skill's own move (skillmoves.js), and its effect shows the
    // moment the blow lands: the dust flies as the stamping foot comes down
    const mv = moveFor(sk);
    attackT = -1;
    swungAt = clock.elapsedTime;
    skillPose = { move: mv, t: 0, dur: mv.dur };
    share({ k: 'skill', sk: slimSkill(sk), to: look.to ? { x: rd(look.to.x), y: rd(look.to.y), z: rd(look.to.z), h: rd(look.to.h || 1.6) } : null,
      path: look.path ? look.path.filter((q, i, a) => i % Math.ceil(a.length / 16) === 0 || i === a.length - 1).map(vec) : null });
    if (mv.hit > 0) setTimeout(() => skillFx.play(sk, look), mv.dur * mv.hit * 1000);
    else skillFx.play(sk, look);
    say(sk.name, 'exp');
    return 'ok';
  }

  // With a staff in hand the attack key casts a spell instead of swinging: the spell chosen on the
  // staff (see data/spells.mjs), or, with none attached or while it rests, a plain bolt of your element
  let spellTurn = 0;
  const SPELL_REACH = 14;
  const spellReady = {}; // spell id -> clock time it can be cast again
  // The Element Tank (data/tank.mjs): each use of an element takes a little from its cell
  let tankSaid = 0;
  const WOODS = ['forest', 'jungle', 'darkwood', 'swamp', 'fae'];
  function tankEmpty(el, name) {
    if (clock.elapsedTime < tankSaid) return;
    tankSaid = clock.elapsedTime + 3;
    say(emptyText(el, name), 'hurt');
  }
  function spendTank(c, el, gp) {
    if (!TANK_ELEMENTS.includes(el)) return;
    const was = tankLevel(c, el);
    drawTank(c, el, Math.min(was, tankCost(gp)));
    if (was > TANK_LOW && tankLevel(c, el) <= TANK_LOW) say(`Your ${el} cell is running low`, 'note');
  }
  function castSpell(pick = null) {
    if (jammed()) { say('Your core is jammed: no Element Arts for a moment', 'hurt'); return; }
    const c = game.character;
    const els = c.elements?.length ? c.elements : [RACES[c.race].element];
    const from = new THREE.Vector3(pos.x + Math.sin(heading) * 0.5, pos.y + bodyH * 0.7, pos.z + Math.cos(heading) * 0.5);
    const ahead = (d) => new THREE.Vector3(pos.x + Math.sin(heading) * d, pos.y + bodyH * 0.6, pos.z + Math.cos(heading) * d);
    const at = (m) => new THREE.Vector3(m.x, m.y + m.height * 0.6, m.z);
    let sp = pick || game.chosenSpell();
    if (sp && !elementPower(c, sp.element)) { say(blockedText(c, sp.element, sp.name), 'hurt'); sp = null; }
    // an Element Art drives the stored element out of your Element Tank: no element in the cell, no Art
    if (sp && tankLevel(c, sp.element) < tankCost(sp.sp)) { tankEmpty(sp.element, sp.name); sp = null; }
    const cost = sp ? Math.max(1, Math.round(sp.sp * (c.cls === 'mage' ? 0.9 : 1))) : 0;
    if (sp && SELF_KINDS.includes(sp.kind) && clock.elapsedTime >= (spellReady[sp.id] || 0) && c.sp >= cost) {
      // a spell on yourself: heal, guard (+DEF) or empower (+MATK); the Dark Side's are stronger too
      const boost = darkSpells(c) ? DARK_SPELL_POWER : 1;
      const pct = Math.round(sp.pct * boost);
      if (sp.kind === 'heal') {
        const amt = Math.round(game.stats().hp * pct / 100);
        game.heal(amt);
        floatText(`+${amt} HP`, pos.clone().add(new THREE.Vector3(0, bodyH, 0)), 'exp');
      } else buffs[sp.kind === 'ward' ? 'def' : 'matk'] = { pct, until: clock.elapsedTime + sp.secs };
      const look = darkSpells(c) ? 'Shadow' : sp.element;
      skillFx.play({ id: sp.id, unique: true, element: look, tier: 1, type: sp.kind === 'heal' ? 'heal' : 'buff' }, { p: pos.clone(), h: bodyH, heading });
      share({ k: 'self', el: look, heal: sp.kind === 'heal' });
      c.sp = Math.max(0, c.sp - cost);
      spendTank(c, sp.element, sp.sp);
      game.touch('sp');
      spellReady[sp.id] = clock.elapsedTime + sp.cd * (swimming ? WATER_FIGHT : 1);
      skillPose = { move: moveFor(sp.kind === 'heal' ? { type: 'heal' } : { type: 'buff', stat: 'def' }), t: 0, dur: 0.8 };
      say(spellName(sp, c), 'exp');
      return;
    }
    if (sp && !SELF_KINDS.includes(sp.kind) && clock.elapsedTime >= (spellReady[sp.id] || 0) && c.sp >= cost) {
      blowKind = { k: 'spell', id: sp.id };
      let foes = [], to;
      if (sp.kind === 'bolt' || sp.kind === 'burst') {
        const m = foeAt(pos.x, pos.z, heading, SPELL_REACH);
        if (m) {
          foes = [m];
          if (sp.kind === 'burst') foes.push(...creatures.list.filter((o) => o !== m && !o.dead && !o.farm && Math.hypot(o.x - m.x, o.z - m.z) - o.radius < 3.5));
          to = at(m);
        } else to = ahead(SPELL_REACH);
      } else if (sp.kind === 'nova') {
        foes = foesAt(pos.x, pos.z, heading, 6, Math.PI);
        to = null;
      } else {
        foes = foesAt(pos.x, pos.z, heading, SPELL_REACH, 0.25).slice(0, 3);
        to = foes.length ? at(foes[foes.length - 1]) : ahead(SPELL_REACH);
      }
      const spFx = effectOf(sp.effect, sp.element);
      for (const m of foes) {
        const hp = m.hp;
        damageMonster(m, spellPower(sp, c) * elementPower(c, sp.element), true, howOf({ spell: sp }));
        if (spFx && Math.random() < spFx.chance) applyEffect(m, spFx.id, Math.max(1, hp - m.hp), 1);
        if (sp.stun && !m.dead && m.hp > 0) pinFoe(m, sp.stun);
      }
      // the Dark Side's spells come out black with shadow (the Dark element's look)
      const look = darkSpells(c) ? 'Shadow' : sp.element;
      if (to) skillFx.spell(look, from, to);
      else for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; skillFx.spell(look, from, new THREE.Vector3(pos.x + Math.sin(a) * 6, pos.y + 0.4, pos.z + Math.cos(a) * 6)); }
      share({ k: 'spell', el: look, f: vec(from), t: to ? vec(to) : null });
      c.sp = Math.max(0, c.sp - cost);
      spendTank(c, sp.element, sp.sp);
      game.touch('sp');
      spellReady[sp.id] = clock.elapsedTime + sp.cd * (swimming ? WATER_FIGHT : 1);
      skillPose = { move: moveFor({ type: 'bolt' }), t: 0, dur: 0.6 };
      say(spellName(sp, c), 'exp');
      return;
    }
    if (sp && c.sp < cost && !castSpell.warned) { castSpell.warned = true; say(`Not enough GP for ${sp.name}`, 'hurt'); setTimeout(() => { castSpell.warned = false; }, 3000); }
    const element = els[spellTurn++ % els.length];
    blowKind = { k: 'swing' }; // (a staff's plain bolt: the server works it out in your first element)
    const m = foeAt(pos.x, pos.z, heading, SPELL_REACH);
    let to;
    if (m) { to = at(m); damageMonster(m, elementPower(c, element), true, howOf({ element })); }
    else to = ahead(SPELL_REACH);
    skillFx.spell(element, from, to);
    share({ k: 'spell', el: element, f: vec(from), t: vec(to), plain: true });
  }
  // ---------- the city line: the guards check your ID going in and out ----------
  // Everyone carries an ID, so the guards glance at it and wave you through, in and out, with no
  // ID screen. Only those they turn away are stopped: a monster at the Central City (or a player at
  // a Monster City) without a visa for it (data/visas.mjs), and children leaving before their
  // Ceremony. The line is the outer wall and,
  // above it, an unseen wall in the sky all the way up: flying in or out (on a dragon, say) the
  // guards on the wall check you just as at the gate, and those turned away can't fly past it.
  // Arriving by waystone or portal crosses no line, so needs no check. An admin with any of their
  // powers on goes where they like.
  const gate = { asked: 0, city: null };
  let lineCity = null;
  // the walled city whose line is close enough to cross this frame (the Central City, a Monster City)
  function cityLineNear() {
    for (const s of sites) {
      if (!s.place.city || !s.built?.gates) continue;
      const c = s.built.centre, d = Math.hypot(pos.x - c.x, pos.z - c.z);
      if (Math.abs(d - CITY_R) < 80) return s;
    }
    return null;
  }
  // after a step from (px, pz): did it cross the line, and may you?
  function crossCityLine(px, pz, t) {
    const { x: cx, z: cz } = lineCity.built.centre;
    const d0 = Math.hypot(px - cx, pz - cz), d1 = Math.hypot(pos.x - cx, pos.z - cz);
    if ((d0 < CITY_R) === (d1 < CITY_R)) return;
    const city = lineCity.place, leaving = d1 >= CITY_R;
    const monster = RACES[character.race].side === 'monster';
    const visa = !leaving && monster !== !!city.monster && visaFor(game?.character || character, city.id);
    const ok = Object.values(powers).some(Boolean) || (leaving ? !isChild(character) : monster === !!city.monster || !!visa);
    const aloft = pos.y > groundAt(pos.x, pos.z, pos.y) + 4; // (over the wall, not through the gate)
    if (ok) {
      if (t - gate.asked > 4) {
        gate.asked = t;
        if (leaving) say(aloft ? 'A guard on the wall checks your ID: "Safe travels."' : 'Guard: "ID checked. Safe travels."', 'exp');
        else if (visa) say(`${aloft ? 'A guard on the wall' : 'The guard'} reads your visa: "In order. Welcome to ${city.name}, traveller."`, 'exp');
        else say(aloft ? `A guard on the wall checks your ID: "Welcome to ${city.name}."` : `Guard: "ID checked. Welcome to ${city.name}."`, 'exp');
      }
      return;
    }
    // turned away: held on your own side of the line (sliding along it), and the guard says why
    const k = (leaving ? CITY_R - 0.6 : CITY_R + 0.6) / Math.max(d1, 1e-3);
    pos.x = cx + (pos.x - cx) * k; pos.z = cz + (pos.z - cz) * k;
    autoWalk = false;
    if (t - gate.asked > 4) {
      gate.asked = t;
      gate.city = city;
      if (leaving) { say(aloft ? 'A guard shouts from the wall: "Children stay inside the walls until their Ceremony!"' : 'Guard: "Children stay inside the walls until their Ceremony."', 'hurt'); return; }
      say(monster ? 'Guard: "Halt, monster! Not without a visa."' : 'Guard: "Halt, outsider! Not without a visa."', 'hurt');
      onEvent?.('gate', { barred: true, monster, city: city.name, cityId: city.id });
    }
  }
  // ---------- the gates between a city's rings: the guards read your City Pass going in ----------
  // (see data/citypass.mjs) Going down and out is free. Going up past a gate's line without the
  // pass (or a day pass) stops you there and the guard asks to see your ID.
  const inner = { prev: null, asked: 0, nodded: null };
  let passPerks = { homes: [], crowned: false };
  function checkInnerGates(t) {
    const city = builtCities().find((s) => s.built.innerGates && Math.hypot(pos.x - s.place.x, pos.z - s.place.z) < INNER_R);
    if (!city) { inner.prev = null; return; }
    const { x: cx, z: cz } = city.built.centre;
    const on = rampAt(pos.x - cx, pos.z - cz, RAMP_WALL);
    const G = on && city.built.innerGates[0];
    if (!G) { inner.prev = null; return; }
    const prev = inner.prev?.G === G ? inner.prev.along : null;
    inner.prev = { G, along: on.along };
    if (prev === null || prev < G.line || on.along >= G.line || prev - on.along > 3) return;
    // going in past the gate: is the pass good for the ring above?
    const homes = passPerks.homes.filter((h) => h.city === city.place.id).map((h) => h.tier);
    const may = mayEnter(character, G.tier, { perks: { homes, crowned: passPerks.crowned }, city: city.place.id, ceremony: ceremonyDue(character) });
    if (may.ok) {
      if (inner.nodded !== G || t - inner.asked > 20) {
        inner.nodded = G; inner.asked = t;
        say({ pass: `Guard: "${PASS_NAME[cityPass(character, { homes, crowned: passPerks.crowned }).tier]} pass. Go ahead."`, day: 'Guard: "Your day pass is good. Go ahead."', summons: 'Guard: "A summons from the guard. Go on up, you are expected."', school: 'Guard: "Off to school? Up you go."', ceremony: 'Guard: "Your Ceremony is today? Go up to the Beacon, young one."' }[may.how], 'exp');
      }
      return;
    }
    // stopped: back a step, and the guard asks for your ID
    const back = G.line + 0.6;
    pos.x = cx + HILL.x + Math.sin(G.a) * back + Math.cos(G.a) * on.lat;
    pos.z = cz + HILL.z + Math.cos(G.a) * back - Math.sin(G.a) * on.lat;
    inner.prev = { G, along: back };
    autoWalk = false;
    speedNow = 0;
    if (t - inner.asked > 4 || inner.nodded !== G) {
      inner.asked = t; inner.nodded = null;
      say(`Guard: "Halt! The ${G.name} is not for everyone. Your ID."`, 'hurt');
      onEvent?.('citygate', { tier: G.tier, name: G.name, city: city.place.name, cityId: city.place.id });
    }
  }
  // Beyond the gates: nobody stands on a ring their pass doesn't open, however they got there
  // (flying over a terrace wall, slipping past a gate in a slow frame, a portal or a load that sets
  // them down on Castle Hill). Flying up to a ring you may not enter stops you at its edge; finding
  // yourself inside one, the guards walk you down to the checkpoint by the south gate. An admin
  // with any of their powers switched on may go anywhere.
  const ring = { ok: null, okAt: 0, last: null, warned: -99 };
  // The Dump's gloom (0..1): the air thickens and the light dims as you walk out of the Common
  // Quarter into a city's Dump, and clears again at the gates
  const DUMP_R = TIERS[TIERS.length - 1].r0;
  function dumpGloom() {
    for (const c of builtCities()) {
      const d = Math.hypot(pos.x - c.place.x, pos.z - c.place.z);
      if (d < CITY_R) return THREE.MathUtils.smoothstep(d, DUMP_R - 15, DUMP_R + 25) * (1 - THREE.MathUtils.smoothstep(d, INNER_R - 6, CITY_R));
    }
    return 0;
  }
  function keepToPass(t) {
    const city = builtCities().find((s) => s.built.innerGates && Math.hypot(pos.x - s.place.x, pos.z - s.place.z) < INNER_R);
    if (!city || dead) { ring.last = null; return; }
    const { x: cx, z: cz } = city.built.centre;
    const T = tierAt(pos.x - cx, pos.z - cz).id;
    if (Object.values(powers).some(Boolean) || T !== 'castle') { ring.last = { x: pos.x, z: pos.z, city }; return; }
    if (ring.ok?.T !== T || ring.ok.city !== city || t - ring.okAt > 2) {
      const homes = passPerks.homes.filter((h) => h.city === city.place.id).map((h) => h.tier);
      ring.ok = { T, city, may: mayEnter(character, T, { perks: { homes, crowned: passPerks.crowned }, city: city.place.id, ceremony: ceremonyDue(character) }).ok };
      ring.okAt = t;
    }
    if (ring.ok.may) { ring.last = { x: pos.x, z: pos.z, city }; return; }
    const name = PASS_NAME[T];
    if (ring.last?.city === city && Math.hypot(ring.last.x - pos.x, ring.last.z - pos.z) < 30) {
      // stopped at the edge, where you were a moment ago
      pos.x = ring.last.x; pos.z = ring.last.z;
      speedNow = 0; autoWalk = false;
      if (t - ring.warned > 4) { ring.warned = t; say(`A guard shouts from the wall: "Halt! The ${name} is not for you without a pass. Come up through the gate."`, 'hurt'); }
      return;
    }
    // already inside a ring you may not be on: walked down to the checkpoint in the Dump
    const c = city.built.checkpoint;
    if (c) { pos.set(c.x, groundAt(c.x, c.z, Infinity), c.z); velY = 0; speedNow = 0; autoWalk = false; snapCam = true; }
    ring.last = null;
    if (t - ring.warned > 4) { ring.warned = t; say(`Guards found you in the ${name} without a pass and walked you down to the gate checkpoint`, 'hurt'); }
  }
  // A visitor from the other side whose visa runs out (or who got in with none: a portal, a load)
  // is walked out through the nearest gate by the watch, and may not have a new visa there for a
  // while. A nation's land closed to you (no visa, or banned: data/nations.mjs) turns you back to
  // where you last stood outside it. Checked twice a second.
  let visaAt = 0, borders = new Map(), lastOpen = null, borderSaid = -99;
  function keepVisa(t) {
    if (t - visaAt < 0.5) return;
    visaAt = t;
    if (dead || Object.values(powers).some(Boolean)) return;
    const owner = borders.size ? plots.ownerAt(pos.x, pos.z) : null;
    const shut = owner && borders.get(owner.toLowerCase());
    if (!shut) lastOpen = { x: pos.x, z: pos.z };
    else if (lastOpen && Math.hypot(lastOpen.x - pos.x, lastOpen.z - pos.z) < 60) {
      pos.set(lastOpen.x, groundAt(lastOpen.x, lastOpen.z, pos.y + 2), lastOpen.z); speedNow = 0; autoWalk = false;
      if (t - borderSaid > 4) { borderSaid = t; say(shut.banned ? `Border guards of ${shut.name}: "You are banned from our land."` : `Border guards of ${shut.name}: "No entry without a visa. Ask for one in Nations and passports."`, 'hurt'); }
      return;
    }
    const me = game?.character || character, monster = RACES[me.race].side === 'monster';
    const city = sites.find((s) => s.place.city && s.built?.gates && !!s.place.monster !== monster && Math.hypot(pos.x - s.built.centre.x, pos.z - s.built.centre.z) < CITY_R);
    if (!city || visaFor(me, city.place.id)) return;
    const g = city.built.gates.reduce((a, b) => (Math.hypot(b.x - pos.x, b.z - pos.z) < Math.hypot(a.x - pos.x, a.z - pos.z) ? b : a));
    const x = g.x + Math.sin(g.a) * 8, z = g.z + Math.cos(g.a) * 8;
    pos.set(x, groundAt(x, z, Infinity), z); velY = 0; speedNow = 0; autoWalk = false; snapCam = true;
    const had = (me.visas || []).some((v) => v.city === city.place.id);
    if (had) game?.overstayed(city.place.id);
    say(had ? `Your visa for ${city.place.name} has run out. The watch walked you out of the gate.` : `The watch found you in ${city.place.name} without a visa and walked you out of the gate.`, 'hurt');
  }
  // the ID card shown at the gate: the guards only stop those they turn away, so it never opens the way
  function passGate() {
    const monster = RACES[character.race].side === 'monster';
    if (monster !== !!gate.city?.monster && !visaFor(game?.character || character, gate.city?.id)) return false;
    say(`Guard: "All in order. Welcome to ${gate.city?.name || 'Central City'}."`, 'exp');
    return true;
  }

  // the spell the Spell key (X) moves on to
  function nextSpell() {
    const sp = game?.nextSpell();
    say(sp ? `Element Art: ${sp.name}` : game?.staff() ? 'No element arts on this staff yet: attach some in Skills ({key:skills})' : 'Hold a staff to use element arts', sp ? 'exp' : 'note');
  }
  // the practice monster of the Academy you are in (made the first time it is needed)
  function practiceHere() {
    const p = inside?.built.practice;
    if (!p) return null;
    return (inside.practiceCtl ??= createPractice(p, {
      say, float: floatText, tip: (text) => onEvent?.('practice-tip', text),
      won() {
        // beaten the way the school teaches: a good bit of EXP for a child of this Academy
        if (game?.character.child?.school === p.school) {
          let exp = 0;
          for (let i = 0; i < 5; i++) exp += game.trainHit() || 0;
          if (exp) floatText(`+${exp} EXP`, pos.clone().add(new THREE.Vector3(0, bodyH + 0.3, 0)), 'exp');
        }
        say('You beat the practice monster the way your Academy teaches!', 'exp');
        onEvent?.('practice-win', { school: p.school });
      },
    }));
  }
  function resolveSwing() {
    const w = game?.weapon();
    // the practice monster in an Academy takes the blow if it is aimed at it
    if (practiceHere()?.swing(pos, heading, speedNow)) {
      if (game?.character.child && trainingAt() === game.character.child.school) { const exp = game.trainHit(); if (exp) floatText(`+${exp} EXP`, pos.clone().add(new THREE.Vector3(0, bodyH + 0.3, 0)), 'exp'); }
      return;
    }
    // practice on your Academy's mat: every swing earns a little EXP
    if (game?.character.child && trainingAt() === game.character.child.school) {
      const exp = game.trainHit();
      if (exp) floatText(`+${exp} EXP`, pos.clone().add(new THREE.Vector3(0, bodyH + 0.3, 0)), 'exp');
      return;
    }
    if (w?.type === 'staff' || (w?.magic && character.cls === 'mage')) { castSpell(); return; }
    if (w?.type === 'bow') { shootArrow(w); return; }
    const r = weaponReach(w);
    blowKind = { k: 'swing' };
    // a combo's later hits: the Cross Cut sweeps wider and catches one more foe, the Lunge reaches further and hits hardest
    const c = comboNow();
    r.arc *= c.arc || 1; r.hits += c.hits || 0; r.reach *= c.reach || 1;
    const reach = bodyR + r.reach * Math.max(0.8, bodyH / 1.8);
    // monsters first: a long or wide weapon can catch more than one
    const foes = foesAt(pos.x, pos.z, heading, reach, r.arc).slice(0, r.hits);
    if (foes.length) { foes.forEach((m, i) => damageMonster(m, r.sharp * c.mult * (i ? 0.7 : 1))); return; }
    const chop = w ? w.chop : FIST.chop, str = game?.character.stats.str || 0, power = chop * (1 + str / 100); // (stronger arms chop faster)
    const fx = pos.x + Math.sin(heading) * reach * 0.6, fz = pos.z + Math.cos(heading) * reach * 0.6;
    // a trunk lying on the ground in front of you: each blow splits off pieces of wood
    const cut = felling?.chop(fx, fz, reach * 0.8, power);
    if (cut) {
      if (cut.pieces) game.practise('woodcutting', 3 * cut.pieces);
      floatText(cut.done ? 'It breaks up!' : 'Chop!', cut.at, 'dmg');
      return;
    }
    // then bushes and small trees in front of you
    let best = null, bestD = Infinity;
    for (const e of colliders.near(fx, fz, reach * 0.8)) {
      if (e.camOnly || e.kind === 'stump') continue;
      const d = Math.hypot(e.x - pos.x, e.z - pos.z) - e.r;
      if (d < bestD && d < reach) { best = e; bestD = d; }
    }
    if (!best) return;
    if (best.kind === 'vein') { mineVein(best); return; }
    if (best.kind === 'nest') { hitNest(best); return; }
    if (best.kind === 'crack') { hitCrack(best.crack); return; }
    // with a keyboard a chest opens with the use key; on a touch screen a tap of the attack button does it
    if (best.kind === 'chest') { if (matchMedia('(pointer: coarse)').matches) openChest(best); else say(`Press ${keyName(codeFor('interact'))} to open the chest`, 'note'); return; }
    const info = BREAKABLE[best.kind];
    if (!info) {
      say(best.built ? 'Change buildings in the Builder View ({key:builder})' : best.kind === 'rock' ? 'Too hard to break' : best.kind === 'wall' ? 'Too solid to break' : 'Too big to break by hand');
      return;
    }
    // big trees need an axe and strength (or huge strength); tell the player what it takes
    const need = info.needs;
    if (need && !((chop >= need.chop && str >= need.str) || str >= need.bare)) {
      say(`${info.label}: ${breakNeeds(best.kind)}`, 'hurt');
      return;
    }
    best.hp -= power;
    const tree = FALLS.has(best.kind) && felling;
    if (best.hp > 0) weatherSound.chop();
    // (a tree is coming down soon: get the physics, and the ground round it, ready for it)
    if (tree && best.hp > 0) { const e = best; physics.load().then(() => physics.prepare(e.x, e.y ?? pos.y, e.z)); }
    floatText(best.hp > 0 ? 'Crack!' : tree ? 'Timber!' : '', new THREE.Vector3(best.x, best.y + Math.min(best.height * 0.6, 2), best.z), 'dmg');
    if (best.hp > 0) return;
    // a tree goes over, away from you, and lies there to be chopped up; anything else breaks at once
    if (tree) { felling.fell(best, best.x - pos.x, best.z - pos.z); return; }
    land.breakThing(best);
    for (const [id, min, max] of info.drops) {
      const n = min + Math.floor(Math.random() * (max - min + 1));
      if (!game.addItem(id, n) || !info.isle) continue;
      // an island find (islefinds.js): it grows back in a few hours, and it says what it is
      pickFind(best.key);
      if (info.mine) game.practise('mining', 8 * n);
      say(`+${n} ${ITEMS[id].name} · found only on islands`, 'exp');
    }
  }
  // the wood lying at your feet (felling.js): all of it into your bag
  function pickUpWood() {
    const took = felling.takeWood(pos.x, pos.z, (id, n) => game.addItem(id, n));
    if (took.length) say(`Picked up ${took.map(([id, n]) => `${ITEMS[id]?.name || id} ×${n}`).join(', ')}`, 'note');
  }

  // ---------- input ----------
  const NO_STICKS = { lx: 0, ly: 0, rx: 0, ry: 0 };
  const keys = new Set();
  // Auto-walk: tap forward twice quickly (W, ↑, or the touch / pad stick pushed forward twice) and
  // you keep walking on your own; tap forward or back again to stop. In Controls → Sensitivity the
  // double tap can roll forward instead, or do nothing.
  let autoWalk = false, lastForward = 0;
  function forwardTap() {
    const now = performance.now();
    if (autoWalk) { autoWalk = false; lastForward = 0; say('Auto-walk off', 'note'); return; }
    if (now - lastForward >= 320 || feel.tapForward === 'off') { lastForward = now; return; }
    lastForward = 0;
    if (feel.tapForward === 'roll') rollWant = 'forward';
    else { autoWalk = true; say('Auto-walk on: tap forward or back to stop', 'note'); }
  }
  let stickFwd = false; // (the touch or pad stick is pushed forward: each push counts as a tap)

  // ---------- lock-on ----------
  // Middle mouse (or Tab): the camera holds on the nearest foe in front of you, you face it and
  // side-step round it, and your swings and skills go at it. Again lets go. If it dies the lock
  // moves to the next foe close by, or lets go.
  let lockOn = null, lockView = 0;
  const lockPt = new THREE.Vector3();
  const LOCK_REACH = 30, LOCK_LOSE = 40;
  const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  function pickFoe(range = LOCK_REACH, not = null) {
    const look = yaw + Math.PI; // (the way the camera faces)
    let best = null, bestScore = Infinity;
    for (const m of creatures.list) {
      if (m === not || m.dead || m.hp <= 0 || m.farm) continue;
      const dx = m.x - pos.x, dz = m.z - pos.z;
      if (Math.abs(dx) > range || Math.abs(dz) > range) continue;
      const d = Math.hypot(dx, dz);
      const off = Math.abs(wrapA(Math.atan2(dx, dz) - look));
      if (d > range || off > 1.2) continue;
      const score = d + off * 12; // near, and near the middle of the screen
      if (score < bestScore) { best = m; bestScore = score; }
    }
    return best;
  }
  let lockSaid = -9;
  function toggleLock() {
    if (lockOn) { lockOn = null; return; }
    if (dead || !game || riding?.flyer()) return;
    lockOn = pickFoe();
    if (!lockOn && clock.elapsedTime - lockSaid > 2) { lockSaid = clock.elapsedTime; say('No foe in front of you to lock on to', 'note'); }
  }
  function keepLock() {
    if (!lockOn) return;
    const m = lockOn;
    if (dead || riding?.flyer()) { lockOn = null; return; }
    if (m.dead || m.hp <= 0) { lockOn = pickFoe(15, m); return; }
    if (Math.hypot(m.x - pos.x, m.z - pos.z) > LOCK_LOSE || !creatures.list.includes(m)) lockOn = null;
  }
  // turn to the locked foe at once (a swing or a skill goes at it)
  function faceLock() { if (lockOn) heading = Math.atan2(lockOn.x - pos.x, lockOn.z - pos.z); }

  // ---------- the dodge roll ----------
  // Alt (or tapping left, right or back twice, or forward twice if chosen in Controls): a quick roll the way you are moving, or back if you
  // stand still. For most of it nothing can hit you. It costs stamina, which comes back on its own.
  const ROLL_TIME = 0.5, ROLL_SAFE = 0.36, ROLL_COST = 25, ROLL_SPEED = 8.5;
  let rollT = -1, rollDir = 0, rollWant = null, rolled = false, tiredSaid = -9;
  const tapAt = { left: 0, right: 0, back: 0 };
  function startRoll(want, fx, fz, t) {
    if (!game || dead || resting() || sitting || swimming || airborne || riding?.riding || sailing?.aboard || rollT >= 0 || windowOpen?.()) return; // (not at a ship's helm)
    if (!fight.useStamina(ROLL_COST, t)) { if (t - tiredSaid > 2) { tiredSaid = t; say('Too worn out to roll', 'note'); } return; }
    const ix = want === 'left' ? -1 : want === 'right' ? 1 : want === 'input' ? fx : 0;
    const iz = want === 'back' ? -1 : want === 'forward' ? 1 : want === 'input' ? fz : 0;
    if (Math.hypot(ix, iz) < 0.1) rollDir = heading + Math.PI; // standing still: back, away from what's in front
    else {
      const cx = -Math.sin(yaw), cz = -Math.cos(yaw); // (the way the camera faces, as you walk)
      rollDir = Math.atan2(cx * iz - cz * ix, cz * iz + cx * ix);
    }
    // a roll cuts a swing short (the blow never lands)
    if (attackT >= 0) { attackT = -1; swingDone = true; }
    comboQueued = false;
    rollT = 0;
    rollSafe = t + ROLL_SAFE;
    share({ k: 'roll' });
  }

  const down = (e) => {
    if (e.target.closest && e.target.closest('input, textarea')) return;
    keys.add(e.code);
    const act = actionFor(e.code);
    // a key the game uses doesn't also do what the browser would (F5 reloading, Tab, Space scrolling...)
    if (act && act !== 'chat' && !windowOpen?.() && !e.ctrlKey && !e.metaKey) e.preventDefault();
    if (act === 'autowalk' && !e.repeat) { autoWalk = !autoWalk; lastForward = 0; say(autoWalk ? 'Auto-walk on' : 'Auto-walk off', 'note'); }
    if (!e.repeat && act === 'forward') forwardTap();
    if (!e.repeat && autoWalk && act === 'back') { autoWalk = false; say('Auto-walk off', 'note'); }
    // tap Run twice quickly and hold it the second time: sprint
    if (!e.repeat && keyIs(e.code, 'run')) { const now = performance.now(); sprintOn = now - sprintTap < 320; sprintTap = now; }
    if (act === 'lockon' && !e.repeat && !e.altKey) toggleLock(); // (not Alt+Tab, going to another window)
    if (act === 'dodge' && !e.repeat) rollWant = 'input';
    if (!e.repeat && feel.tapDodge && (act === 'left' || act === 'right' || act === 'back')) {
      const now = performance.now();
      if (now - tapAt[act] < 280) { rollWant = act; tapAt[act] = 0; } else tapAt[act] = now;
    }
    if (act === 'attack') attack();
    if (act === 'sleep') toggleSleep();
    if (act === 'torch') placeTorch();
    if (act === 'tent') pitchTent();
    // Slide and the use key share E at first: running, it slides; otherwise it uses what is in front of you
    if (!e.repeat && keyIs(e.code, 'slide') && speedNow > WALK * 1.3 && !windowOpen?.()) slidePress = true;
    else if (!e.repeat && (keyIs(e.code, 'interact') || USE_PARTS.some((part) => keyIs(e.code, part)))) interact(e.code); // (holding it down uses once)
    // the Mount key, the same for every mount: call the chosen one, get on beside it, get off (in the air, land)
    if (act === 'mount' && !e.repeat && game && riding && !windowOpen?.()) {
      if (sailing.aboard) stepOff();
      else if (riding.press() === 'none') guideToStand();
    }
    if (act === 'dragon' && !e.repeat) commandDragon();
    if (act === 'spell' && !e.repeat) nextSpell();
    if ((act === 'zoomin' || act === 'zoomout') && !windowOpen?.()) zoomBy(act === 'zoomin' ? -150 : 150);
    if (act === 'mouse' && !e.repeat) { if (locked()) { letGo = true; document.exitPointerLock(); } else lockMouse(); }
    if (act === 'jump' && !e.repeat) jumpPress = true;
    onKey?.(e);
  };
  const up = (e) => { keys.delete(e.code); if ((e.code === 'AltLeft' || e.code === 'AltRight') && actionFor(e.code)) e.preventDefault(); };
  const held = (action) => isHeld(keys, action);
  // the middle and side mouse buttons can be keys too (Settings → Controls)
  const fakeKey = (code, repeat = false) => ({ code, key: code, repeat, target: document.body, shiftKey: false, preventDefault() {} });
  window.addEventListener('mousedown', (e) => {
    const code = mouseCode(e.button);
    if (!code || (e.target.closest && e.target.closest('input, textarea, #overlay'))) return;
    if (e.button === 1 || actionFor(code)) e.preventDefault(); // (no scroll wheel autoscroll, no browser back)
    down(fakeKey(code, keys.has(code)));
  });
  window.addEventListener('mouseup', (e) => { if (e.button === 0) mouseHeld = false; const code = mouseCode(e.button); if (code) { keys.delete(code); if (actionFor(code)) e.preventDefault(); } });
  // Fly down has no key until the player picks one: until then Run (Shift) dives, as it always did
  const flyDownHeld = () => (codeFor('flydown') ? held('flydown') : held('run'));
  let jumpQueued = false; // the jump button on touch screens
  let jumpPress = false, slidePress = false; // (pressed since the last frame)
  let climbFor = 0, flyDown = false; // (flying on a dragon or wyvern)
  let flyLift = 0; // (m/s up or down from where you look, while flying forward on one)
  // Let go of every key and the touch stick when the game stops hearing the keyboard (another window
  // or tab): a key let go meanwhile never sends its keyup, and you'd keep walking. Opening a window
  // in the game doesn't: keep holding a movement key and you keep moving, let go and you stop.
  const letGoKeys = () => {
    keys.clear(); mouseHeld = false;
    if (stick.id !== null || stick.x || stick.y) { stick.id = null; stick.x = 0; stick.y = 0; stickEl.classList.add('hidden'); }
  };
  const hidden = () => { if (document.hidden) letGoKeys(); };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', letGoKeys);
  document.addEventListener('visibilitychange', hidden);

  // Mouse: drag to turn the camera, click to attack. Touch: a stick appears where your left thumb
  // lands and moves you in any direction; dragging on the right turns the camera.
  let look = null;
  const stick = { id: null, x0: 0, y0: 0, x: 0, y: 0 };
  const stickEl = document.createElement('div');
  stickEl.className = 'stick hidden';
  stickEl.innerHTML = '<span></span>';
  canvas.parentElement.appendChild(stickEl);
  // the use key's prompt: what it does where you stand (useHere), a few times a second
  const promptEl = document.createElement('button');
  promptEl.type = 'button';
  promptEl.className = 'use-prompt hidden';
  promptEl.innerHTML = '<kbd></kbd><span></span>';
  canvas.parentElement.appendChild(promptEl);
  promptEl.addEventListener('click', (e) => { e.preventDefault(); promptEl.blur(); if (promptWas.endsWith('|mount')) riding?.press(); else interact(); });
  let promptAt = -1, promptWas = '';
  // beside the mount the Mount key would get you on: that key's prompt (the Use key never mounts)
  function mountPrompt() {
    const mt = riding && !riding.riding && riding.mount();
    if (!mt || mt.coming || mt.item !== riding.chosen() || Math.hypot(mt.x - pos.x, mt.z - pos.z) > 3) return null;
    return [`Get on your ${ITEMS[mt.item]?.name.toLowerCase() || 'mount'}`, null, 'mount'];
  }
  function showPrompt(t) {
    if (t - promptAt < 0.2) return;
    promptAt = t;
    const use = windowOpen?.() || riding?.flyer() || feat ? null : useHere() || mountPrompt();
    const key = matchMedia('(pointer: coarse)').matches ? 'Tap' : use?.[2] === 'mount' ? keyOrName('mount') : keyName(useCodeFor(use?.[2]));
    const text = use ? `${key}|${use[0]}|${use[2]}` : '';
    if (text === promptWas) return;
    promptWas = text;
    promptEl.classList.toggle('hidden', !use);
    if (use) { promptEl.firstChild.textContent = key; promptEl.lastChild.textContent = use[0]; }
  }
  const STICK_R = 55;
  // Desktop mouse: the first click captures the mouse, then moving it turns your view (and the way
  // you walk) and clicking swings your weapon. Esc lets the mouse go again.
  const locked = () => document.pointerLockElement === canvas;
  let letGo = false; // the game released the mouse itself (a window opened), not the player's Esc
  let noLock = false; // some pages can't capture the mouse: then you drag to look, as before
  // A refused capture used to switch to drag-to-look for good. Browsers also refuse it for about a
  // second after Esc, so one quick click after Esc left the mouse free (moving with the view) until
  // the page was reloaded. Now the game only gives up on capturing after 3 refusals in a row on a
  // page where it never worked, and otherwise tries again on the next click.
  let lockEver = false, lockFails = 0;
  const lockRefused = () => { lockFails++; if (!lockEver && lockFails >= 3) noLock = true; };
  let freeMouse = view?.mouse === 'free'; // Settings: the mouse stays free (drag to look) instead of being captured
  const fingers = new Map(); // fingers on the screen (not the walking stick), for pinch-to-zoom
  let pinch = null;
  document.addEventListener('pointerlockerror', lockRefused);
  document.addEventListener('pointerlockchange', () => {
    if (!locked()) mouseHeld = false;
    if (locked()) { lockEver = true; lockFails = 0; }
    if (!locked() && !letGo) onMouseFreed?.();
    letGo = false;
  });
  document.addEventListener('mousemove', (e) => {
    if (!locked() || windowOpen?.()) return;
    if (!lockOn) yaw -= e.movementX * 0.0025 * feel.mouse; // (locked on, the camera holds on the foe)
    pitch = THREE.MathUtils.clamp(pitch + e.movementY * 0.0018 * feel.mouse * (feel.invertY ? -1 : 1), pitchLo(), pitchHi());
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button === 0 && riding?.flyer()) mouseHeld = true; // (held: your dragon breathes)
    // building from your character: a click on the ground builds there (a tap does, when it lifts)
    if (walkBuild && e.pointerType === 'mouse' && e.button === 0) { walkBuild.place(); if (locked()) return; }
    if (e.pointerType === 'mouse' && locked()) { if (e.button === 0 && !talkAt(window.innerWidth / 2, window.innerHeight / 2)) attack(); return; }
    if (e.pointerType === 'mouse' && e.button === 0 && !plots.on && !noLock && !freeMouse && !windowOpen?.() && canvas.requestPointerLock) {
      let refused = false;
      try { const r = canvas.requestPointerLock(); r?.catch?.(() => {}); } catch { refused = true; lockRefused(); }
      if (!refused) return;
    }
    if (e.pointerType === 'touch' && e.clientX < window.innerWidth * 0.45) {
      stick.id = e.pointerId; stick.x0 = e.clientX; stick.y0 = e.clientY; stick.x = 0; stick.y = 0;
      stickEl.style.left = `${e.clientX}px`;
      stickEl.style.top = `${e.clientY}px`;
      stickEl.classList.remove('hidden');
      stickEl.firstChild.style.transform = 'translate(-50%, -50%)';
    } else {
      look = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), mouse: e.pointerType === 'mouse' };
      if (e.pointerType === 'touch') {
        // two fingers on the screen: pinch them together or apart to zoom out or in
        fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (fingers.size === 2) { const [a, b] = [...fingers.values()]; pinch = { d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, dist0: dist }; look = null; }
      }
    }
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId === stick.id) {
      let dx = e.clientX - stick.x0, dy = e.clientY - stick.y0;
      const len = Math.hypot(dx, dy);
      if (len > STICK_R) { dx *= STICK_R / len; dy *= STICK_R / len; }
      stick.x = dx / STICK_R;
      stick.y = dy / STICK_R;
      stickEl.firstChild.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    } else if (fingers.has(e.pointerId) && pinch) {
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const [a, b] = [...fingers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      if (viewMode === 'first') { if (d < pinch.d0 * 0.7) { setView('third', true); pinch = { d0: d, dist0: dist }; } }
      else {
        const want = pinch.dist0 * pinch.d0 / d;
        if (want < 1.6) { setView('first', true); pinch = { d0: d, dist0: 2 }; } else dist = THREE.MathUtils.clamp(want, 2, 30);
      }
    } else if (look && e.pointerId === look.id && plots.on && (look.sweep || (!look.turned && performance.now() - look.t >= SWEEP_HOLD))) {
      // held still on the land grid, then moved: sweep over plots to choose them all (no turning)
      look.sweep ||= [];
      const at = plotUnder(e.clientX, e.clientY);
      if (at && !look.sweep.some((q) => q.ix === at.ix && q.iz === at.iz)) { look.sweep.push(at); onSweep?.(look.sweep, false); }
    } else if (look && e.pointerId === look.id) {
      if (Math.hypot(e.clientX - look.sx, e.clientY - look.sy) >= 8) look.turned = true;
      // a finger turns the camera more gently than a mouse, so small swipes are small turns
      const k = look.mouse ? feel.mouse : 0.55 * feel.touch;
      // a mouse drag turns by how far the mouse moved (movementX/Y), so the view keeps turning even
      // when the pointer reaches the edge of the screen; the pointer is hidden while it turns the
      // view, so it no longer slides across the screen with the camera
      const dx = look.mouse && e.movementX != null ? e.movementX : e.clientX - look.x;
      const dy = look.mouse && e.movementY != null ? e.movementY : e.clientY - look.y;
      if (look.mouse && !look.hid && Math.hypot(e.clientX - look.sx, e.clientY - look.sy) >= 8) { look.hid = true; canvas.style.cursor = 'none'; }
      if (!lockOn) yaw -= dx * 0.006 * k;
      pitch = THREE.MathUtils.clamp(pitch + dy * 0.004 * k * (feel.invertY ? -1 : 1), pitchLo(), pitchHi());
      look.x = e.clientX; look.y = e.clientY;
    }
  });
  // the plot under a point on the screen, or null
  const SWEEP_HOLD = 300; // ms held still before a drag sweeps over plots instead of turning the view
  function plotUnder(cx, cy) {
    const r = canvas.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), camera);
    return plots.pick(ray.ray);
  }
  const release = (e) => {
    if (fingers.delete(e.pointerId) && fingers.size < 2) pinch = null;
    if (e.pointerId === stick.id) { stick.id = null; stick.x = 0; stick.y = 0; stickEl.classList.add('hidden'); }
    if (look && e.pointerId === look.id) {
      if (look.hid) canvas.style.cursor = '';
      // a quick click without dragging is an attack, or picks a plot while the land grid is showing
      const tap = !look.sweep && e.type === 'pointerup' && Math.hypot(e.clientX - look.sx, e.clientY - look.sy) < 8 && performance.now() - look.t < 350;
      if (look.sweep) { if (e.type === 'pointerup' && look.sweep.length) onSweep?.(look.sweep, true); }
      else if (tap && walkBuild) { if (!look.mouse) walkBuild.place(); }
      else if (tap && plots.on) {
        const at = plotUnder(e.clientX, e.clientY);
        if (at) onPlot?.(plots.select(at));
      } else if (tap && e.pointerType !== 'mouse' && tapUse(e.clientX, e.clientY)) { /* tapped a door, counter, chair, bed or chest */
      } else if (tap && talkAt(e.clientX, e.clientY)) { /* clicked a townsperson: they talk */
      } else if (tap && look.mouse && clickDoor(e.clientX, e.clientY)) { /* clicked a house door: it swings open or shut */
      } else if (tap && look.mouse) attack();
      if (!tap) lookEnded = clock.elapsedTime;
      look = null;
    }
  };
  canvas.addEventListener('pointerup', release);
  canvas.style.touchAction = 'none'; // the game handles pinches itself (the page doesn't zoom)
  canvas.addEventListener('pointercancel', release);
  // the mouse wheel (or the Camera closer / further keys) zooms
  function zoomBy(deltaY) {
    if (viewMode === 'first') { if (deltaY > 0) setView('third', true); }
    else if (dist <= 2 && deltaY < 0) setView('first', true);
    else dist = THREE.MathUtils.clamp(dist + deltaY * 0.01 * feel.zoom, 2, 30);
  }
  // (the wheel moves along the item hotbar when the game takes it: then Ctrl + wheel, or a trackpad pinch, zooms)
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (!e.ctrlKey && onWheel?.(e.deltaY)) return; zoomBy(e.deltaY); }, { passive: false });
  // catch the mouse for the camera again (after the chat, or the Free the mouse key); a key press
  // counts as the player asking, so the browser allows it
  function lockMouse() {
    if (locked() || noLock || freeMouse || windowOpen?.() || !canvas.requestPointerLock) return;
    try { const r = canvas.requestPointerLock(); r?.catch?.(() => {}); } catch { /* not allowed now */ }
  }

  // ---------- loop ----------
  const clock = new THREE.Clock();
  const move = new THREE.Vector3();
  let speedNow = 0;
  let slowUntil = 0, pinnedUntil = 0; // (slowed or stunned by a blow: see onHitPlayer)
  // Moving with weight (parkour.js): sprint (tap Run twice and hold), cliffs to climb, ledges to pull
  // up onto, low things to vault, slides. They use the same stamina as the dodge roll (fight, combatfeel.js)
  // (room for a body to land: nothing solid overlapping it, the big round things too, and no stone)
  const fitsAt = (x, z, r, y) => !stoneAt(x, z, y, r) && !colliders.near(x, z, r + 3).some((e) => e.r > 0 && !e.step && !e.camOnly && e.kind !== 'chest' && (e.x - x) ** 2 + (e.z - z) ** 2 < (e.r + r) ** 2 && solidAt(e, y, depth ? null : surfaceAt));
  const parkour = createParkour({ groundAt, colliders, blockedAt, roomAt: fitsAt });
  let sprintTap = 0, sprintOn = false, sprinting = false;
  let feat = null; // a pull-up or vault carrying you along: { kind, t, dur, x0, y0, z0, x, y, z, top }
  let slide = null; // { t, v, dx, dz }
  let climbing = false, climbFace = 0, climbP = 0, slipping = false, toldTired = -10, grabTry = 0;
  let lean = 0, lastHeading = heading;
  // On a dragon or wyvern you tilt with it as it banks and noses up or down (and rise and fall with its
  // wingbeats), about the point its body tilts round, so you stay in the saddle (riding.tilt)
  const tiltAt = new THREE.Vector3(), tiltQ = new THREE.Quaternion(), tiltBack = new THREE.Quaternion(), tiltE = new THREE.Euler(0, 0, 0, 'YXZ'), TILT_UP = new THREE.Vector3(0, 1, 0);
  function tiltWithMount(m) {
    if (!m || (Math.abs(m.pitch) < 1e-3 && Math.abs(m.bank) < 1e-3 && Math.abs(m.bob) < 1e-3)) return;
    // (its turn in the world: round its heading, tipped by pitch and bank, and back)
    tiltQ.setFromEuler(tiltE.set(m.pitch, heading, m.bank, 'YXZ')).multiply(tiltBack.setFromAxisAngle(TILT_UP, -heading));
    tiltAt.set(pos.x, pos.y + m.pivot, pos.z);
    avatar.position.sub(tiltAt).applyQuaternion(tiltQ).add(tiltAt);
    avatar.position.y += m.bob;
    avatar.rotation.x = m.pitch; avatar.rotation.z = m.bank;
  }
  // free to climb, vault and slide: on your own feet, out of the water and up and about
  const canParkour = () => !!game && !dead && !riding?.riding && !swimming && !inside && !sitting && !resting() && !powers.fly && !sailing?.aboard;
  function startFeat(kind, to) {
    feat = { kind, t: 0, dur: kind === 'mantle' ? MANTLE_S * Math.max(1, Math.sqrt(bodyH / 1.8)) : kind === 'over' ? OVER_S * Math.max(1, Math.sqrt(bodyH / 1.8)) : VAULT_S, x0: pos.x, y0: pos.y, z0: pos.z, ...to };
    slide = null; velY = 0; airborne = false; autoWalk = false;
    if (kind !== 'vault') speedNow = 0;
  }
  // Jump pressed: vault the low thing in front of you, or pull up onto a ledge your hands reach
  function tryFeat(t) {
    if (!canParkour() || feat) return false;
    const v = parkour.vaultAhead(pos.x, pos.y, pos.z, heading, bodyR, bodyH, speedNow > WALK * 0.5);
    // never over a city's line (that is the guards' business, at the gate) or out of a Colosseum fight
    const crosses = v && (arenaLock || sites.some((s) => s.place.city && s.built?.gates && (Math.hypot(pos.x - s.built.centre.x, pos.z - s.built.centre.z) < CITY_R) !== (Math.hypot(v.x - s.built.centre.x, v.z - s.built.centre.z) < CITY_R)));
    if (v && !crosses) {
      if (!fight.useStamina(v.high ? COST.over : COST.vault, t)) return false;
      startFeat(v.high ? 'over' : 'vault', v);
      return true;
    }
    const l = parkour.ledgeAhead(pos.x, pos.y, pos.z, heading, bodyR, bodyH);
    if (l && fight.useStamina(COST.mantle, t)) { startFeat('mantle', l); return true; }
    return false;
  }
  // Pressing back turns you round to face behind you (the camera swings round too); keep holding it
  // and you walk on in the new direction
  let moatAt = -10; // when you last fell in a moat
  let camOverride = null; // (testing) a fixed camera: [[x, y, z], [look x, y, z]]
  let snapCam = true; // the camera jumps straight to its place (after a door, a portal, a fall in the moat)
  let backWas = false, aboutFace = false, turnLeft = 0, backYaw = 0, backHeading = 0;
  let boatFocus = null; // (aboard: where the camera looked last frame, to carry it along with her)
  let lastSave = 0;
  let regenAcc = 0;
  // healing by rest stops at a cap: eat, drink or use a potion or skill for the rest. How fast it
  // comes depends on how full you are (data/hunger.mjs healRate): starving, it doesn't come at all
  let toldCap = false, toldHungry = 0;
  function restHeal(n, asleep) {
    const max = game.stats().hp, c = game.character, h = c.hunger ?? 100;
    const tier = h <= 0 ? 2 : h < HUNGRY ? 1 : 0;
    if (tier && toldHungry !== tier && c.hp < max) { toldHungry = tier; say(tier === 2 ? 'Drained: your frame won\'t repair itself. Use a cell or a can' : 'Low Energy: your frame repairs slowly. Charge up to repair faster', 'note'); }
    if (!tier) toldHungry = 0;
    n *= healRate(h);
    if (!n) return;
    const cap = Math.floor(max * restCap(c.level, asleep));
    if (c.hp >= cap) {
      if (!toldCap && c.hp < max) { toldCap = true; say(`Rest only heals you to ${Math.round(restCap(c.level, asleep) * 100)}%. Use a cell, a can or a remedy to heal more.`, 'note'); }
      return;
    }
    toldCap = false;
    game.heal(Math.min(n, cap - c.hp));
  }
  const B = WORLD_BOUNDS;
  // does this solid stand in the camera's way at (px, py, pz)? An awning or roof (camOnly) only
  // blocks between its underside and its top; everything else from the ground up to its height
  const camBlocks = (px, py, pz) => (e) => {
    if (!(e.r > 0)) return false;
    const base = (e.y ?? groundAt(e.x, e.z)) + (e.lift || 0);
    if (py - base >= (e.height || 8)) return false;
    // (a solid that starts overhead, like the stone over a doorway or a spire above a hall, is not in the way down here)
    if (e.y != null && !e.camOnly && py < base - 0.5) return false;
    if (e.camOnly) return py > base - 0.2 && Math.hypot(px - e.x, pz - e.z) < e.r;
    // (a wall only when the line is really in it: counted a fifth wider, walking along a wall an
    // arm's length off pulled the camera right in behind your head, and a step sideways let it out again)
    return Math.hypot(px - e.x, pz - e.z) < Math.min(e.r * (e.kind === 'wall' ? 1 : 4), 3.5);
  };
  let swimming = false;
  // Diving: while you swim, the Dive key (Run, until you choose one) takes you under and Jump brings
  // you up. You hold your breath for BREATH seconds; after that the sea takes your health. Near an
  // underwater city's Pearl Lantern the water is full of air and you breathe freely.
  const BREATH = 60, DIVE_SPEED = 4, DEEP_BLUE = new THREE.Color('#0f4a66');
  let dive = 0, breath = BREATH, drownT = 0, diveTold = false, riseFor = 0;
  const breathBar = document.createElement('div');
  breathBar.id = 'breath';
  breathBar.setAttribute('aria-hidden', 'true');
  breathBar.innerHTML = '<i></i>';
  canvas.parentElement.appendChild(breathBar);
  let breathShown = -1;
  function showBreath(f) {
    const v = f >= 1 ? -1 : Math.round(f * 50);
    if (v === breathShown) return;
    breathShown = v;
    breathBar.style.display = v < 0 ? 'none' : 'block';
    if (v >= 0) { breathBar.firstChild.style.width = `${v * 2}%`; breathBar.classList.toggle('low', v < 13); }
  }
  let wasSwimming = false; // (the swim pose is showing)
  const tmpS = {};
  const v3 = new THREE.Vector3();
  // Riding a dragon, a wyvern or a horse: the camera's place `p` is never inside its body or wings. If
  // it is, it goes back along the line from `focus` (or along `dir`, right at `focus`) to just outside.
  const mInv = new THREE.Matrix4(), mFrom = new THREE.Vector3(), mDir = new THREE.Vector3(), mTip = new THREE.Vector3();
  function offMount(p, focus, dir) {
    const f = riding?.camFrame();
    if (!f) return;
    mDir.subVectors(p, focus);
    let len = mDir.length();
    if (len > 1e-3) mDir.divideScalar(len); else { mDir.copy(dir); len = 0; }
    f.obj.updateWorldMatrix(true, false); // (where it is this frame, not where it was last drawn)
    mInv.copy(f.obj.matrixWorld).invert();
    mFrom.copy(focus).applyMatrix4(mInv);
    mTip.copy(focus).add(mDir).applyMatrix4(mInv).sub(mFrom); // (not unit length: the answer stays in metres)
    const t = outOfMount(mFrom, mTip, len, f.lo, f.hi);
    if (t !== len) p.copy(focus).addScaledVector(mDir, t);
  }

  // The canvas's size on the page, kept here: reading canvas.clientWidth in the frame loop, after the
  // name tags and numbers have moved, made the browser lay out the whole page again every frame.
  let viewW = 0, viewH = 0;
  function resize() {
    viewW = canvas.clientWidth || window.innerWidth;
    viewH = canvas.clientHeight || window.innerHeight;
    renderer.setSize(viewW, viewH, false);
    camera.aspect = viewW / viewH;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  // (the canvas can also change size without the window doing so: a panel opening, the phone turning)
  if (typeof ResizeObserver === 'function') new ResizeObserver(() => resize()).observe(canvas);
  resize();

  // The arm swing: punch straight ahead, or a downward slash with a weapon
  let mobsSent = 0; // (see the world loop: your monsters shared with players close by)
  let skillPose = null; // { kind, t, dur } while a skill is being acted out
  // (`who` is another player's body: see others.js; your own by default)
  function poseSkill(rig, p, who = { bodyH, avatar, heading }) {
    const k = Math.min(1, p.t / p.dur);
    if (rig.arms || rig.legs) {
      rig.restPose ??= { head: rig.head?.rotation.x || 0, y: rig.root.position.y };
      p.move.pose({ arms: rig.arms, legs: rig.legs, spine: rig.spine, head: rig.head, headBase: rig.restPose.head, root: rig.root, baseY: rig.restPose.y, bodyH: who.bodyH, avatar: who.avatar, heading: who.heading }, k);
      if (k >= 1) { // (back to standing, nothing left bent)
        rig.root.position.y = rig.restPose.y;
        if (rig.head) rig.head.rotation.x = rig.restPose.head;
        if (rig.spine) rig.spine.rotation.x = 0;
        for (const l of rig.legs || []) if (l.hip) l.hip.rotation.z = 0;
        for (const a of rig.arms || []) if (a.elbow) a.elbow.rotation.x = 0;
      }
    } else rig.root.position.z = Math.sin(k * Math.PI) * who.bodyH * 0.2; // (bodies without arms lunge instead)
  }
  // the weapon arm's ready pose [shoulder, elbow] with a blade (see gear.js: the blade then points ahead)
  const READY = [-0.35, -0.85];
  const bladeHeld = () => { const w = game?.weapon(); return !sheathed && !!w && w.type !== 'spear' && w.type !== 'staff' && w.type !== 'bow'; };
  // (`bow` and `blade` for another player's swing: see others.js)
  function poseAttack(rig, k, armed, bow = game?.weapon()?.type === 'bow', blade = bladeHeld(), h = bodyH) {
    const arm = rig.arms?.[0];
    if (comboStep > 1 && meleeNow()) { poseCombo(rig, comboStep, k, armed, bladeHeld() ? READY : [0, -0.3]); return; }
    if (arm) {
      if (armed && bow) {
        // a shot: the bow arm comes up straight ahead, the other hand draws the string back to the
        // cheek, lets go, then both come down
        const L = THREE.MathUtils.lerp, pull = rig.arms[1];
        const up = k < 0.3 ? k / 0.3 : k < 0.8 ? 1 : 1 - (k - 0.8) / 0.2;
        const ease = up * up * (3 - 2 * up);
        arm.shoulder.rotation.x = L(0, -1.55, ease); arm.elbow.rotation.x = L(0, -0.05, ease);
        if (pull) {
          const draw = k < 0.45 ? Math.min(1, k / 0.4) : Math.max(0, 1 - (k - 0.45) / 0.1) * 0.35 + (k < 0.8 ? 0.65 : 0.65 * (1 - (k - 0.8) / 0.2));
          pull.shoulder.rotation.x = L(0, -1.45, ease); pull.elbow.rotation.x = L(0, -2.1, draw * ease);
        }
        if (rig.spine) { rig.spine.rotation.y = -0.45 * ease; rig.spine.rotation.x = 0; }
        return;
      }
      if (armed) {
        // an overhead slash: up from the ready pose until the blade points at the sky, down hard
        // until it points ahead and low, then back to ready
        const L = THREE.MathUtils.lerp, from = blade ? READY : [0, -0.3];
        if (k < 0.35) { const q = k / 0.35; arm.shoulder.rotation.x = L(from[0], -2.6, q); arm.elbow.rotation.x = L(from[1], -0.3, q); }
        else if (k < 0.75) { const q = (k - 0.35) / 0.4; arm.shoulder.rotation.x = L(-2.6, -0.5, q * q); arm.elbow.rotation.x = -0.3; }
        else { const q = (k - 0.75) / 0.25; arm.shoulder.rotation.x = L(-0.5, from[0], q); arm.elbow.rotation.x = L(-0.3, from[1], q); }
        if (rig.spine) rig.spine.rotation.x = 0.18 * Math.sin(Math.min(1, k / 0.75) * Math.PI); // lean into it
      } else {
        const p = Math.sin(Math.min(1, k) * Math.PI);
        arm.shoulder.rotation.x = -1.5 * p;
        arm.elbow.rotation.x = -1.2 * (1 - p);
      }
      if (rig.spine) rig.spine.rotation.y = -0.35 * Math.sin(k * Math.PI);
    } else {
      // bodies without arms lunge forward instead
      rig.root.position.z = Math.sin(Math.min(1, k) * Math.PI) * h * 0.25;
    }
  }

  let walkBuild = null; // building from your character (see buildwalk.js)
  let bridgeBuild = null; // building a bridge across a gap (see bridgebuild.js)
  // a gap to bridge just ahead of where you look (a canyon's edge in front of you)
  function gapAhead() {
    if (depth || inside || sailing?.aboard) return false;
    return !!farSide(pos.x, pos.z, Math.atan2(pos.x - camera.position.x, pos.z - camera.position.z));
  }
  // standing at a canyon's edge: a word on building a bridge, now and then (checked every few seconds)
  let hintAt = -1e9, hintCheck = 0;
  function bridgeHint(t) {
    if (t - hintCheck < 3 || t - hintAt < 600 || bridgeBuild || walkBuild) return;
    hintCheck = t;
    if (bridges.near(pos.x, pos.z, 30) || !gapAhead()) return;
    hintAt = t;
    say(`A canyon! Shift + ${keyName(codeFor('builder'))} builds a bridge across it.`, 'note');
  }
  const stoppedFor = new Set(); // why the world is stopped: 'builder' (the Builder View covers it), 'prayer', 'locked' (a Core Override)
  function hold(why, on) {
    if (on === stoppedFor.has(why)) return;
    if (on) stoppedFor.add(why); else stoppedFor.delete(why);
    if (on) { for (const f of floaters) f.el.remove(); floaters.length = 0; } // (no numbers left hanging over a stopped world)
    if (why === 'prayer' && on) prayerSafeNow(true); // (and it stays on after, until you move)
    keys.clear();
  }
  let lastFrame = 0;
  renderer.setAnimationLoop((now) => {
    if (stoppedFor.size) { clock.getDelta(); return; }
    // a frame cap (phones): fewer frames keep the device cooler and save battery
    if (quality.fps && now - lastFrame < 1000 / quality.fps - 2) return;
    lastFrame = now;
    if (quality.auto) {
      const want = quality.fps || 60;
      // (on a computer the sharpness can't go under one dot per pixel: there only the setting can come down)
      const r = smooth.frame(now, want * 0.9, phone || sharpness() > Math.min(window.devicePixelRatio, quality.pixelRatio, 1) + 0.01);
      if (r === 'lower') stepDown();
      else if (r !== null) renderer.setPixelRatio(sharpness());
    }
    // (a slow frame still moves you the full distance; just after a heavy blow, time nearly stops)
    const dt = fight.slow(Math.min(clock.getDelta(), 0.1));
    const t = clock.elapsedTime;
    if (veiled) keys.clear(); // (the dungeon loading screen is up)
    tickWind(t, weather.wind); // (the trees and grass sway, harder in a storm)
    showPrompt(t);
    // a window or the chat is open: the mouse is always free to use it, even while you keep walking
    if (locked() && windowOpen?.()) { letGo = true; document.exitPointerLock(); }

    // a gamepad: its buttons are pressed as keys, its left stick moves you, its right stick turns the camera
    const sticks = pad && !veiled ? pad.poll(dt) : NO_STICKS;
    // ...and the camera keys (Controls → Camera: the arrows on a laptop's touchpad set) turn it the same way
    const turnX = sticks.rx + (held('cam_right') ? 1 : 0) - (held('cam_left') ? 1 : 0);
    const turnY = sticks.ry + (held('cam_down') ? 1 : 0) - (held('cam_up') ? 1 : 0);
    if (turnX || turnY) {
      yaw -= turnX * dt * 2.8 * feel.pad;
      pitch = THREE.MathUtils.clamp(pitch + turnY * dt * 1.9 * feel.pad * (feel.invertY ? -1 : 1), pitchLo(), pitchHi());
      lookEnded = t;
    }

    // Movement relative to the camera, in any direction
    let fx = 0, fz = 0;
    if (dead || sleeping) autoWalk = false;
    if (!dead && !resting()) {
      if (held('forward') || autoWalk) fz += 1;
      if (held('back')) fz -= 1;
      if (held('left')) fx -= 1;
      if (held('right')) fx += 1;
      fx += stick.x + sticks.lx; fz -= stick.y + sticks.ly;
    }
    const push = -(stick.y + sticks.ly);
    if (!stickFwd && push > 0.7) { stickFwd = true; if (!dead && !resting()) forwardTap(); } else if (stickFwd && push < 0.3) stickFwd = false;
    if (prayerSafe && !stoppedFor.has('prayer') && (Math.abs(fx) > 0.3 || Math.abs(fz) > 0.3 || held('jump') || held('attack'))) {
      prayerSafeNow(false);
      say('Welcome back. You can be hurt again.', 'note');
    }
    // sitting: any move gets you up; until then you stay in the chair
    if (sitting) {
      if (Math.abs(fx) > 0.3 || Math.abs(fz) > 0.3) standUp();
      else { fx = 0; fz = 0; pos.set(sitting.x, sitting.y, sitting.z); heading = sitting.heading; }
    }
    const fp = firstNow();
    // Follow camera: back turns you round. Free camera: you turn and walk towards the camera, which
    // stays where it is. First person: back is a step back.
    const aloftNow = !!riding?.flying, onBoat = !!sailing?.aboard, atHelm = onBoat && sailing.steering;
    // the weather here, and what it does to you this frame (see weatherfx.js, hazards.js)
    const outside = !depth && !inside;
    const air = weatherFx.tick(dt, t, pos, realmNow(), outside && !underNow, daylight, dumpGloom());
    HERE.kind = weather.kind;
    if (t - safeChecked > 1) { safeChecked = t; safeHere = outside && !!safeZoneAt(pos.x, pos.z); }
    if (t - builtChecked > 0.3) { builtChecked = t; builtHere = outside && !!onBuiltGround(); }
    const hz = hazards && game ? hazards.tick(dt, t, realmNow(), {
      pos, outdoors: outside, safe: safeHere, built: builtHere, dead, flying: aloftNow || !!powers.fly, swimming, riding: !!riding?.riding, helm: onBoat, speed: speedNow, jump: held('jump') || jumpQueued,
    }, { fog: scene.fog, fields: crops, campfires: husbandry }) : CALM;
    physics?.step(dt);
    felling?.update(dt); // (trees coming down, and the wood they leave)
    const backNow = cameraMode === 'follow' && !fp && !aloftNow && !atHelm && !lockOn && fz < -0.4 && Math.abs(fx) < 0.6; // (locked on, back steps back)
    if (backNow && !backWas && !look) { aboutFace = true; turnLeft = Math.PI; backYaw = yaw + Math.PI; backHeading = heading + Math.PI; }
    if (fz > -0.1) aboutFace = false;
    backWas = backNow;
    if (turnLeft > 0) {
      const step = Math.min(turnLeft, dt * Math.PI / 0.35); // half a turn in about a third of a second
      turnLeft -= step;
      if (cameraMode === 'follow') heading += step; else yaw += step;
    }
    else { backYaw = yaw; backHeading = heading; } // once round, carry on from wherever you face
    if (aboutFace) fz = -fz;
    const running = held('run') || Math.hypot(stick.x, stick.y) > 0.9;
    runningNow = running;
    if (!held('run')) sprintOn = false;
    // sprinting uses stamina; when it runs out you drop back to a run (tap Run twice again to sprint)
    sprinting = sprintOn && guardUp <= 0 && fz > 0.3 && !aloftNow && !riding?.riding && !swimming && !climbing && !slide && !feat;
    if (sprinting && !fight.useStamina(COST.sprint * dt, t)) { sprinting = sprintOn = false; }
    // swimming tires you: moving through the water uses a little stamina, and with none left you swim slower
    fight.setWet(swimming);
    const swimPace = !swimming ? 1 : speedNow > 0.5 && !dead && !riding?.riding && !fight.useStamina(SWIM_TIRE * dt, t) ? SWIM_TIRED : 1;
    const amount = Math.min(1, Math.hypot(fx, fz));
    let target = 0;
    flyLift = 0;
    // Aboard your boat (boats.js), walking her deck: she sails on under you (the skipper has her, or
    // nobody and she loses way), and carries you and the camera round as she turns
    if (onBoat && !atHelm) {
      let ap = sailing.pilot(dt);
      if (ap) lastVoyage = sailing.voyage() || lastVoyage;
      if (ap?.end) { voyageEnd(ap.end); ap = null; }
      const at = sailing.steer(dt, t, ap?.fx || 0, ap?.fz || 0, !!ap?.run, ap?.cap), turn = sailing.turned();
      pos.set(at.x, at.y, at.z); heading += turn; yaw += turn; backYaw += turn; backHeading += turn;
    }
    if (atHelm) {
      // At the helm of your boat (boats.js): forward and back set her sail, left and right her rudder.
      // You stand (or sit) where her helm is, and the camera comes round behind her.
      // with a skipper sailing her, he has the helm (until you take it: any move of yours)
      let ap = sailing.pilot(dt);
      if (ap) lastVoyage = sailing.voyage() || lastVoyage;
      if (ap && !ap.end && (Math.abs(fx) > 0.15 || Math.abs(fz) > 0.15)) { sailing.stopCourse(); say('You take the helm. The skipper stands aside', 'note'); ap = null; }
      if (ap?.end) { voyageEnd(ap.end); ap = null; }
      const at = ap ? sailing.steer(dt, t, ap.fx, ap.fz, ap.run, ap.cap) : sailing.steer(dt, t, fx, fz, running);
      pos.set(at.x, at.y, at.z); heading = at.heading; speedNow = 0; aboutFace = false;
      if (cameraMode === 'follow' && !fp && !look) yaw += Math.atan2(Math.sin(heading + Math.PI - yaw), Math.cos(heading + Math.PI - yaw)) * Math.min(1, dt * 2);
    } else if (aloftNow) {
      // Flying a dragon or wyvern: it goes where you look. The mouse (or a drag) turns the camera and
      // it banks round after it; left and right turn the camera and it with it. Look down and it
      // dives, look up and it climbs (see riding.fly), as fast as it is flying.
      const turn = fx * dt * 1.3 * feel.turn;
      yaw -= turn; backYaw -= turn;
      const want = yaw + Math.PI;
      heading += Math.atan2(Math.sin(want - heading), Math.cos(want - heading)) * Math.min(1, dt * 3);
      const d = (fp ? 0 : 0.32) - pitch; // (0.32: the camera's usual tilt behind you is level flight)
      const tip = fz > 0.05 ? THREE.MathUtils.clamp(Math.sign(d) * Math.max(0, Math.abs(d) - 0.05) * 1.5, -1, 1) : 0; // (+ looking up)
      if (Math.abs(fz) > 0.05) {
        move.set(Math.sin(heading) * Math.sign(fz), 0, Math.cos(heading) * Math.sign(fz));
        // a dive gathers speed, a climb costs it, and it slows right down in its landing flare
        target = riding.pace(running, WALK, RUN) * (running ? RUN : WALK) * Math.min(1, Math.abs(fz)) * (fz < 0 ? 0.3 : 1) * (powers.speed || 1) * diveBoost(tip) * (1 - 0.75 * riding.flare);
      }
      if (fz > 0.05) flyLift = tip * Math.max(0, speedNow) * 0.85;
    } else if (cameraMode === 'follow' && !fp && !lockOn) {
      // Follow camera: left and right turn your body, forward and back walk the way you face,
      // and the camera swings round behind you
      heading -= fx * dt * (running ? STEER_RUN * (sprinting ? 0.75 : 1) : STEER) * feel.turn;
      if (Math.abs(fz) > 0.05) {
        const h = aboutFace ? backHeading : heading; // turning round: walk the new way straight away
        move.set(Math.sin(h) * Math.sign(fz), 0, Math.cos(h) * Math.sign(fz));
        target = (running && fz > 0 ? RUN : WALK) * (fz < 0 ? 0.6 : 1) * agiSpeed() * (1 + (game?.boostPct('speed') || 0) / 100) * Math.min(1, Math.abs(fz)) * bodyPace() * (swimming ? SWIM * swimPace : 1) * (game?.injurySpeed() ?? 1) * (husbandry?.dragSlow() ?? 1) * (riding?.pace(running, WALK, RUN) ?? 1) * (powers.speed || 1) * speedBuff();
      }
      if (!look) {
        const back = Math.atan2(Math.sin(heading + Math.PI - yaw), Math.cos(heading + Math.PI - yaw));
        yaw += back * Math.min(1, dt * 4);
      }
    } else if (amount > 0.05) {
      // Steering: while you go forward (walking or sprinting), left and right turn you gently,
      // as much as you press, and the camera turns with you. Only sideways on its own steps sideways.
      const steering = fz > 0.1 && !look && !fp && !lockOn; // in first person (or locked on), left and right step sideways
      if (steering) { const turn = fx * dt * (running ? STEER_RUN : STEER) * feel.turn; yaw -= turn; backYaw -= turn; }
      const ya = aboutFace ? backYaw : yaw; // turning round: walk the new way while the camera catches up
      const camFwd = v3.set(-Math.sin(ya), 0, -Math.cos(ya));
      const side = steering ? fx * 0.25 : fx; // a slight lean into the turn instead of a sharp angle
      move.set(camFwd.x * fz - camFwd.z * side, 0, camFwd.z * fz + camFwd.x * side).normalize();
      const want = Math.atan2(move.x, move.z);
      let diff = want - heading;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      if (!fp) heading += diff * Math.min(1, dt * TURN * (1 - 0.55 * Math.min(1, speedNow / (RUN * SPRINT))));
      if (!fp && Math.abs(diff) > 1.2 && speedNow > RUN * 0.8) speedNow *= 1 - Math.min(1, dt * 1.5);
      // the mouse is free (not captured): the camera comes round behind you while you walk, so it
      // looks where you go. Never while you drag it, nor for a moment after; never while you walk
      // towards the camera (it would spin round and round)
      if (camFollow && !fp && !lockOn && !locked() && !look && t - lookEnded > 0.8 && turnLeft <= 0) {
        const back = Math.atan2(Math.sin(heading + Math.PI - yaw), Math.cos(heading + Math.PI - yaw));
        if (Math.abs(back) < 2) { const turn = back * Math.min(1, dt * 2.2) * Math.min(1, amount); yaw += turn; backYaw += turn; }
      }
      // move the way you want to go, even while still turning to face it
      target = (running && fz > -0.1 ? RUN : WALK) * (fp && fz < -0.1 ? 0.6 : 1) * agiSpeed() * (1 + (game?.boostPct('speed') || 0) / 100) * amount * bodyPace() * hz.pace * (swimming ? SWIM * swimPace : 1) * (game?.injurySpeed() ?? 1) * (husbandry?.dragSlow() ?? 1) * (riding?.pace(running, WALK, RUN) ?? 1) * (powers.speed || 1) * speedBuff();
    }
    if (sprinting) target *= SPRINT;
    if (clock.elapsedTime < pinnedUntil) target = 0; else if (clock.elapsedTime < slowUntil) target *= 0.45;
    if (powers.speed && target > FAST_CAP) target = FAST_CAP; // (an admin's Run fast never outruns the world loading round you)
    if (guardUp > GUARD_AT) target = Math.min(target, WALK * GUARD_PACE); // (behind a raised guard you step, never run)
    // Slopes: uphill slows you, downhill a little faster. Steeper than 45° is a cliff: you climb it,
    // slowly, holding on with stamina, or slide back down when it runs out
    const wasClimbing = climbing;
    climbing = false;
    // (not in a city: its terraces and banks are walked as before, and its walls are never climbed)
    const onFoot = canParkour() && !aloftNow && !feat && !depth && !builtCities().some((c) => Math.hypot(pos.x - c.place.x, pos.z - c.place.z) < CITY_R);
    if (onFoot) {
      const gx = heightAt(pos.x + 0.5, pos.z) - heightAt(pos.x - 0.5, pos.z), gz = heightAt(pos.x, pos.z + 0.5) - heightAt(pos.x, pos.z - 0.5);
      const steep = Math.hypot(gx, gz);
      const along = target > 0 ? (gx * move.x + gz * move.z) : 0;
      // only a face you walk at (or still face, holding on) is climbed: walking or turning away lets go
      const into = steep > 0 ? (target > 0 ? along : gx * Math.sin(heading) + gz * Math.cos(heading)) / steep : 0;
      // is it cliff a metre up and down the slope too? (on an edge, at a cliff's foot you just stand)
      const faceAt = (d) => { const x = pos.x + (gx / steep) * d, z = pos.z + (gz / steep) * d; return Math.hypot(heightAt(x + 0.5, z) - heightAt(x - 0.5, z), heightAt(x, z + 0.5) - heightAt(x, z - 0.5)) > CLIFF; };
      const moving = target > 0, fighting = !!lockOn || t - fight.foughtAt() < CLIMB_FIGHT_S;
      if (steep > CLIFF * (slipping ? 0.9 : 1) && !airborne && (slipping || climbsOn({ into, wasClimbing, moving, fighting, steep, faceAbove: !fighting && faceAt(1), faceBelow: wasClimbing && !moving && faceAt(-1) }))) {
        // Stamina: you hold on longer; Agility and Strength: you climb faster (game-data.mjs)
        const st = (game?.character || character).stats, pace = climbSpeed(st);
        if (!slipping && fight.useStamina(climbCost(st) * dt * (target > 0 ? 1 : 0.5), t)) {
          climbing = true; climbFace = Math.atan2(gx, gz);
          if (target > 0) { target = Math.min(target, pace / Math.max(1, Math.abs(along))); climbP += dt * 4.5 * pace / CLIMB_PACE; }
          slide = null;
        } else {
          // too tired to hold on: you slide down the face until it is less steep
          if (!slipping && t - toldTired > 4) { toldTired = t; say('Too tired to hold on! You slide down…', 'hurt'); }
          slipping = true; target = 0;
          pos.x -= (gx / steep) * 3 * dt; pos.z -= (gz / steep) * 3 * dt;
        }
      } else {
        slipping = false;
        if (target > 0) target *= along > 0 ? 1 / (1 + along * 1.2) : 1 + Math.min(0.1, -along * 0.2);
      }
    } else slipping = false;
    // locked on: you keep facing the foe (and the camera stays behind you, looking at it)
    keepLock();
    if (lockOn && !aloftNow && !atHelm) {
      const at = Math.atan2(lockOn.x - pos.x, lockOn.z - pos.z);
      if (!fp && rollT < 0) heading += wrapA(at - heading) * Math.min(1, dt * 10);
      yaw += wrapA(at + Math.PI - yaw) * Math.min(1, dt * 6);
    }
    // a heavy body: it takes a moment to get going and to stop (horses and dragons as before)
    if (riding?.flying) speedNow = flightSpeed(speedNow, target, dt, riding.flare); // (a dragon has weight: it gathers and loses speed over seconds)
    else speedNow += (target - speedNow) * Math.min(1, dt * (riding?.riding ? 8 : target > speedNow ? (sprinting ? 2.5 : 4.5) : 7));
    // the Slide key while running: you drop and slide on along the ground, slowing as you go
    if (slidePress && !slide && !feat && !climbing && !airborne && canParkour() && speedNow > WALK * 1.3 && fight.useStamina(COST.slide, t)) {
      slide = { t: 0, v: speedNow * 1.15, dx: move.x, dz: move.z }; autoWalk = false;
    }
    slidePress = false;
    if (slide) {
      slide.t += dt;
      const k = slide.t / SLIDE_S;
      speedNow = slide.v * (1 - 0.75 * k);
      move.set(slide.dx, 0, slide.dz);
      if (k >= 1 || swimming || !canParkour()) slide = null;
    }
    // the dodge roll: fast at first, slowing as you come up
    if (rollWant) { slide = null; startRoll(rollWant, fx, fz, t); rollWant = null; }
    if (rollT >= 0) {
      rollT += dt;
      const k = Math.min(1, rollT / ROLL_TIME);
      heading = rollDir;
      move.set(Math.sin(rollDir), 0, Math.cos(rollDir));
      speedNow = ROLL_SPEED * Math.sqrt(agiSpeed()) * (1 - 0.6 * k);
      if (k >= 1) { rollT = -1; rolled = true; speedNow = Math.min(speedNow, target); }
    }
    const preX = pos.x, preZ = pos.z;
    if (speedNow > 0.01 && !feat) {
      // Moved in short steps, each checked against everything solid: fast (sprinting, a slow frame,
      // a dragon at full speed) you never jump past a wall or a tree in one step and out the far side
      const aloft = riding?.flying; // (flying a dragon or wyvern: over the trees, rocks and roofs, not through them)
      // (on foot too: a low wall, a planter or a fence stops you only up to its drawn top, so from a
      // terrace, a stair or a jump you go over it; there is no unseen wall standing above it)
      const tops = inside ? null : depth ? heightAt : surfaceAt;
      const go = speedNow * dt, steps = Math.min(MAX_STEPS, Math.ceil(go / STEP)), d = go / steps;
      if (onBoat) { const at = sailing.walk(move.x * go, move.z * go); pos.set(at.x, at.y, at.z); } // (on her deck: its own floor, rails and stairs)
      else {
        lineCity = cityLineNear();
        for (let i = 0; i < steps; i++) if (!stepBy(move.x * d, move.z * d, tops, t, !aloft && i === steps - 1)) break; // (stopped dead: the rest of the way is blocked too)
      }
    }
    if (!feat) unwedge(preX, preZ, dt, t);

    // carried by the wind or the water (a tornado's pull, a flood's current), or thrown by a blow:
    // in short steps like walking, so it never carries you through a wall, a cave wall or a city's line
    const windX = outside ? hz.driftX : 0, windZ = outside ? hz.driftZ : 0;
    if ((windX || windZ || shove.lengthSq() > 0.04) && !onBoat && !feat) {
      const gx = (windX + shove.x) * dt, gz = (windZ + shove.z) * dt, n = Math.min(MAX_STEPS, Math.ceil(Math.hypot(gx, gz) / STEP));
      if (outside) lineCity = cityLineNear();
      for (let i = 0; i < n; i++) if (!stepBy(gx / n, gz / n, null, t, false)) break;
      shove.multiplyScalar(Math.max(0, 1 - dt * 2.2));
    } else shove.set(0, 0, 0);
    // in a Colosseum fight: kept on the sand (the gates are shut to the fighters)
    if (arenaLock && !inside && !depth) {
      const c = colosseumHere()?.place || colosseumPlace(), dx = pos.x - c.x, dz = pos.z - c.z, d = Math.hypot(dx, dz), max = FLOOR_R - 0.7;
      if (d > max) { pos.x = c.x + (dx / d) * max; pos.z = c.z + (dz / d) * max; }
    }
    // The city moats are deep: those who live in the city are hauled out by the watch, and anyone
    // who doesn't belong there (a monster in a players' city, a player in a Monster City, with no
    // visa for it) drowns. Only those down in the water: flying over it (a dragon, a wyvern, an
    // admin's Fly) or leaping across it never counts; you are in it only once you come down into it
    if (!inside && !depth && !dead && !airborne && !riding?.flying && !powers.fly && t - moatAt > 1) {
      const city = sites.find((s) => s.place.city && s.built?.inMoat?.(pos.x, pos.z) && pos.y < groundAt(pos.x, pos.z) + 1.5);
      if (city) {
        moatAt = t;
        const monster = RACES[character.race].side === 'monster';
        if (monster !== !!city.place.monster && !visaFor(game?.character || character, city.place.id)) { say('You sink into the moat and drown…', 'hurt'); defeated({ kind: { name: 'the moat' } }, 'drown'); }
        else {
          const back = city.built.rescue(pos.x, pos.z);
          pos.set(back.x, pos.y, back.z); pos.y = groundAt(pos.x, pos.z); speedNow = 0; autoWalk = false;
          snapCam = true;
          say('Splash! The city watch hauls you out of the moat.', 'note');
        }
      }
    }
    // Ground, jumping, the shrine platforms, and swimming in deep water
    let ground = groundAt(pos.x, pos.z);
    const water = Math.max(sample(pos.x, pos.z, tmpS).water, hz.water); // (the sea or a lake, or a flood)
    const floatAt = water - bodyH * 0.7;
    swimming = ground < floatAt;
    if (onBoat) { ground = pos.y; swimming = false; } // (on her deck, wherever the swell has it)
    if (swimming) {
      if (jumpQueued) riseFor = 0.8; // (a tap of the jump button on a phone swims up for a moment)
      riseFor = Math.max(0, riseFor - dt);
      if (!dead && !riding?.riding) dive += ((flyDownHeld() || flyDown ? 1 : 0) - (held('jump') || riseFor > 0 ? 1 : 0)) * DIVE_SPEED * dt;
      dive = Math.max(0, Math.min(dive, floatAt - ground - 0.4)); // (no deeper than the sea bed)
      ground = floatAt - dive;
    } else dive = 0;
    // holding your breath
    const under = dive > 1 && !dead;
    if (under && !seaCities.airAt(pos.x, pos.z) && !(game?.boostPct('breath') > 0)) {
      if (!diveTold) { diveTold = true; say(`You are under water. Hold ${keyName(codeFor('jump'))} to come up for air.`, 'note'); }
      breath -= dt;
      if (breath <= 0 && game && (drownT += dt) >= 1) {
        drownT = 0;
        const dmg = Math.max(1, Math.ceil(game.stats().hp * 0.08));
        floatText(`-${dmg}`, pos.clone().add(new THREE.Vector3(0, bodyH, 0)), 'hurt');
        if (game.damage(dmg)) defeated({ kind: { name: 'the deep' } }, 'drown');
      }
    } else { breath = Math.min(BREATH, breath + dt * (under ? 20 : 12)); drownT = 0; }
    showBreath(breath / BREATH);
    // an admin's Fly power (outdoors, on foot): Jump goes up, Fly down goes down, and you hang in the air
    const windFly = t < windFlyUntil && !dead && !inside && !depth && !riding?.riding && !swimming;
    if (windFlyUntil && !windFly) { windFlyUntil = 0; floatDownUntil = t + 8; say('The wind lets you down gently', 'note'); }
    const flying = (powers.fly || windFly) && !dead && !inside && !depth && !riding?.riding;
    // in the air, moving on towards a ledge your hands reach: you catch it and pull yourself up
    if (airborne && !feat && fz > 0.3 && velY < 3 && canParkour() && t - grabTry > 0.08) {
      grabTry = t;
      const l = parkour.ledgeAhead(pos.x, pos.y, pos.z, heading, bodyR, bodyH);
      if (l && fight.useStamina(COST.mantle, t)) startFeat('mantle', l);
    }
    if (feat) {
      // a pull-up (up first, then in over the edge) or a vault (an arc over the top)
      feat.t += dt;
      const k = Math.min(1, feat.t / feat.dur);
      const sm = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
      if (feat.kind === 'mantle') {
        const up = sm(k / 0.6), fwd = sm((k - 0.45) / 0.55);
        pos.set(feat.x0 + (feat.x - feat.x0) * fwd, feat.y0 + (feat.y - feat.y0) * up, feat.z0 + (feat.z - feat.z0) * fwd);
      } else if (feat.kind === 'over') {
        // up the face with your hands on the top, a leg over, across it, and down the far side
        const top = feat.top + 0.05, fwd = sm((k - 0.35) / 0.4);
        const y = k < 0.75 ? feat.y0 + (top - feat.y0) * sm(k / 0.45) : top + (feat.y - top) * sm((k - 0.75) / 0.25);
        pos.set(feat.x0 + (feat.x - feat.x0) * fwd, y, feat.z0 + (feat.z - feat.z0) * fwd);
      } else {
        const mid = feat.y0 + (feat.y - feat.y0) * k;
        pos.set(feat.x0 + (feat.x - feat.x0) * k, mid + Math.sin(Math.PI * k) * Math.max(0.3, feat.top + 0.05 - (feat.y0 + feat.y) / 2), feat.z0 + (feat.z - feat.z0) * k);
      }
      ground = pos.y; velY = 0; airborne = false; fallFrom = pos.y;
      if (k >= 1) { pos.set(feat.x, feat.y, feat.z); feat = null; }
    }
    else if (riding?.flyer()) {
      // on a dragon or wyvern: Space climbs (and takes off), where you look takes it up or down, Shift
      // (or Fly down) dives, and the Land key lands it
      // (over water it hovers just above the waves instead)
      if (jumpQueued) climbFor = 0.7; // (a tap of the jump button on a phone climbs for a moment)
      climbFor = Math.max(0, climbFor - dt);
      const land0 = groundAt(pos.x, pos.z), g0 = Math.max(land0, water + 2.5);
      pos.y = underCeiling(riding.fly(dt, held('flyup') || climbFor > 0, flyDownHeld() || flyDown, g0, pos.y, flyLift, g0 === land0), pos.y); // (no landing on water)
      if (riding.flying) swimming = false;
      ground = pos.y; velY = 0; airborne = false; fallFrom = pos.y;
    }
    else if (gadgets.hovering() && (dead || inside || depth || riding?.riding || sailing?.aboard)) gadgets.stopHover();
    else if (gadgets.hovering()) {
      // Hover Jets (or flying under Wind): hold Jump to rise, let go to drift down; no fall damage
      pos.y = underCeiling(gadgets.hoverY(dt, pos.y, ground, held('jump') || held('flyup') || jumpQueued, flyDownHeld() || flyDown), pos.y);
      velY = 0; airborne = pos.y > ground + 0.05; fallFrom = pos.y;
    }
    else if (flying) {
      const climb = (powers.fly ? (running ? 18 : 7) : 5) * dt;
      if (held('flyup') || held('jump') || jumpQueued) pos.y = underCeiling(pos.y + climb, pos.y);
      if (flyDownHeld() || flyDown) pos.y -= climb;
      pos.y = Math.min(Math.max(pos.y, ground), ground + (powers.fly ? 600 : windFlyTop));
      velY = 0; airborne = pos.y > ground + 0.05; fallFrom = pos.y;
    }
    else if ((jumpPress || jumpQueued) && !airborne && !onBoat && tryFeat(t)) { /* a vault or a pull-up instead of a jump */ }
    else if ((held('jump') || jumpQueued) && !airborne && (!swimming || dive < 0.3) && !onBoat && !dead && !hz.stuck) {
      velY = riding?.jump() ?? (game?.injurySpeed() < 1 ? 2.4 : JUMP_V + Math.min(character.stats.agi * 0.01, 0.9) + jumpStrength());
      jumpHold = riding?.riding || swimming || game?.injurySpeed() < 1 ? 0 : JUMP_HOLD;
      // swimming at the top: a leap clear of the water for about a second, then a splash back in
      if (swimming) velY = Math.sqrt(2 * 9.81 * (water - ground + SWIM_LEAP)) * (game?.injurySpeed() < 1 ? 0.75 : 1);
      // standing in water you can still jump, a little lower the deeper it is
      else if (water > ground + 0.15) velY *= 1 - WADE_JUMP * Math.min(1, (water - ground) / (bodyH * 0.7));
      airborne = true; fallFrom = pos.y;
    }
    jumpQueued = false; jumpPress = false;
    // walking down a slope keeps your feet on it; only a real drop (a cliff, a ledge) is a fall
    const drop = pos.y - ground;
    // stepping up (a stair, a log, a bridge) lifts you over a moment instead of in one jump
    if (flying || feat || gadgets.hovering()) { /* held in the air above (or carried by a vault or pull-up, or by jets) */ } else if (!airborne && drop < 0.35 + speedNow * dt * 2.2) { pos.y = drop < -0.05 && drop > -0.85 ? pos.y + Math.min(-drop, dt * 5) : ground; velY = 0; } else {
      if (!airborne && drop > 0) { airborne = true; fallFrom = pos.y; }
      // holding Jump on the way up carries you higher (up to JUMP_HOLD s); floating down after a flight
      // you sink slowly and land softly
      const holding = jumpHold > 0 && velY > 0 && held('jump');
      jumpHold = holding ? jumpHold - dt : 0;
      velY -= 9.81 * dt * (holding ? JUMP_HOLD_G : 1);
      if (t < floatDownUntil) { velY = Math.max(velY, -FLOAT_DOWN); fallFrom = pos.y; }
      const rise = underCeiling(pos.y + velY * dt, pos.y);
      if (velY > 0 && rise < pos.y + velY * dt) velY = 0; // (bumped your head)
      pos.y = rise;
      if (pos.y <= ground) {
        // landing hard hurts: past a safe height that grows with level, Agility and Stamina (water breaks the fall)
        const fell = fallFrom - ground;
        pos.y = ground; velY = 0; airborne = false;
        // (how much a fall hurts, and whether a bone breaks: see game.fall)
        const hit = fell > FALL_SAFE && !swimming && game && !dead ? game.fall(fell, bodyH) : null;
        if (hit?.dmg > 0) {
          floatText(`-${hit.dmg}`, pos.clone().add(new THREE.Vector3(0, bodyH, 0)), 'hurt');
          say(hit.broke ? `You broke your ${hit.broke === 'ribs' ? 'ribs' : hit.broke}! Get it treated at The Green Vial.` : fell > 12 ? 'A hard landing!' : 'Ouch!', 'hurt');
          lastHurt = clock.elapsedTime;
          if (hit.broke) onEvent?.('injury', { part: hit.broke });
          // nobody can be killed inside a city's walls: a fall there leaves you at 1 HP at worst
          const inCity = builtCities().some((c) => Math.hypot(pos.x - c.place.x, pos.z - c.place.z) < CITY_R);
          if (game.damage(inCity ? Math.min(hit.dmg, Math.max(0, Math.ceil(game.character.hp) - 1)) : hit.dmg)) defeated({ kind: { name: 'long fall' } }, 'fall');
        }
        fallFrom = pos.y;
      }
    }
    if (!airborne) { fallFrom = pos.y; floatDownUntil = 0; }

    const eyes = firstNow();
    if (eyes && !sitting) heading = yaw - Math.PI; // in first person your body faces where you look
    avatar.position.copy(pos);
    // (held up by another player's Lift: a little off the ground until it lets go)
    if (liftedMe) { const t = clock.elapsedTime; if (t > liftedMe.until) liftedMe = null; else avatar.position.y += Math.min(1, (liftedMe.until - t) / 0.4, (t - liftedMe.from) / 0.4) * 2.2; }
    if (hz.sunk > 0) avatar.position.y -= hz.sunk * bodyH * 0.5; // (sinking into quicksand)
    // the body leans into a turn, more the faster you go (none on a horse, in the water or on a cliff)
    let turned = Math.atan2(Math.sin(heading - lastHeading), Math.cos(heading - lastHeading)) / Math.max(dt, 1e-3);
    lastHeading = heading;
    turned = THREE.MathUtils.clamp(turned, -3, 3);
    const leanTo = canParkour() && !eyes && rollT < 0 && !climbing && !feat && !airborne ? THREE.MathUtils.clamp(-turned * speedNow * 0.017, -0.28, 0.28) : 0;
    lean += (leanTo - lean) * Math.min(1, dt * 6);
    avatar.rotation.order = 'YXZ'; // (so a lean or a tilt is about the body's own axes)
    avatar.rotation.y = climbing ? climbFace : heading; // on a cliff you face into it
    avatar.rotation.x = climbing ? 0.3 : 0;
    if (!sleeping) inBed = null;
    if (inBed) { avatar.position.set(inBed.x, inBed.y, inBed.z); avatar.rotation.y = 0; } // lying in the bed
    avatar.rotation.z = dead || resting() ? Math.min(Math.PI / 2, (avatar.rotation.z || 0) + dt * 3) : lean;
    avatar.visible = !(sleeping && inTent); // hidden inside the tent
    const rig = avatar.userData.rig;
    if (rig.head) rig.head.visible = !eyes; // so your own head (and helmet) doesn't fill the view
    rig.root.position.z = 0;
    // in the saddle you get off to go in, sit, sleep, or when you are knocked down
    if (riding?.riding && (inside || depth || sitting || sleeping || dead || collapsed > 0)) riding.dismount(true);
    else if (riding?.riding && inLobby()) { riding.dismount(true); say('No creature may enter the Tower of Ascent. Your mount waits at the door', 'note'); }
    if (onBoat && (sleeping || dead || collapsed > 0)) sailing.leave(true); // (you lie where you fell, on her deck)
    const onHorse = !!riding?.riding;
    animateCharacter(avatar, t, onHorse ? 0 : airborne ? 0.3 : speedNow / WALK * 1.6);
    if (onHorse) {
      poseRide(rig);
      // sit on the saddle: your hips on its seat, a little in front of the middle of its back
      avatar.position.x += Math.sin(heading) * riding.seatZ(); avatar.position.z += Math.cos(heading) * riding.seatZ();
      avatar.updateMatrixWorld(true);
      const hipY = rig.legs?.[0]?.hip ? rig.legs[0].hip.getWorldPosition(v3).y - pos.y : bodyH * 0.5;
      avatar.position.y = pos.y + riding.saddle() - hipY + bodyH * 0.01;
      tiltWithMount(riding.tilt());
      // legs down its sides and feet in the stirrups, fitted to your body (riding.js)
      avatar.updateMatrixWorld(true);
      seatRider(avatar, riding.animal());
    }
    if (sitting) { poseSit(rig); avatar.position.y = sitting.y + 0.5 - bodyH * 0.27; }
    // swimming: a front crawl when you move, treading water when you stay still (moves.js); in first
    // person you stay upright so the view doesn't tip
    else if (swimming && !onHorse && !dead && !sleeping) { poseSwim(avatar, pos.x, pos.y, pos.z, heading, t, speedNow / (WALK * SWIM), !!eyes); wasSwimming = true; }
    // a blade (sword, axe, club...) is held ready: the hand in front at the waist, the blade pointing ahead
    else if (bladeHeld() && !sleeping && !dead && rig.arms) { rig.arms[0].shoulder.rotation.x = READY[0]; rig.arms[0].elbow.rotation.x = READY[1]; }
    if (wasSwimming && !(swimming && !onHorse && !dead && !sleeping)) { wasSwimming = false; endSwim(avatar); }
    // the dodge roll, round about the middle of the body (in first person you slide, so the view stays level)
    if (rollT >= 0 && !eyes) poseRoll(avatar, pos.x, pos.y, pos.z, heading, rollT / ROLL_TIME);
    else if (rolled) { rolled = false; avatar.rotation.x = 0; }
    // climbing, pulling up, vaulting and sliding (parkour.js)
    if (!swimming && !onHorse && !dead && rollT < 0) {
      if (feat?.kind === 'mantle') poseMantle(rig, feat.t / feat.dur);
      else if (feat?.kind === 'over') { const k = feat.t / feat.dur; if (k < 0.5) poseMantle(rig, k / 0.5 * 0.8); else poseVault(rig, 0.35 + (k - 0.5) * 1.3); }
      else if (feat) { const k = feat.t / feat.dur; poseVault(rig, k); avatar.rotation.z = -0.45 * Math.sin(Math.PI * Math.min(1, k)); }
      else if (climbing) poseClimb(rig, climbP);
      else if (slide) {
        const w = Math.min(1, slide.t / 0.15, (SLIDE_S - slide.t) / 0.2);
        poseSlide(rig, w);
        avatar.rotation.x = -0.55 * w; // leaning back, low to the ground
        avatar.position.y -= bodyH * 0.12 * w;
      }
    }
    // at the helm: sitting at the oars (your back to the bow, pulling with each stroke), or standing
    // with your hands on the tiller or the wheel
    const helm = sailing?.seat() || null;
    if (helm) {
      if (helm.astern) avatar.rotation.y = heading + Math.PI;
      if (helm.sit) { poseSit(rig); avatar.position.y = pos.y - bodyH * 0.27; }
      const pull = helm.rowing ? Math.sin(helm.stroke) : 0;
      for (const arm of rig.arms || []) { arm.shoulder.rotation.x = helm.sit ? -1 + pull * 0.4 : -0.85; if (arm.elbow) arm.elbow.rotation.x = helm.sit ? -0.7 - pull * 0.5 : -0.6; }
    }
    moveHelper(dt, t);
    moveGuard(dt, t);
    tickHost(dt, t);
    gadgets.tick(dt, t);
    others.tick(dt, t);
    drops.update(dt);
    lookAtDrops(dt);
    // your monsters, for players close by to see (4 times a second)
    mobsSent -= dt;
    if (mobsSent <= 0 && others.count() > 0) { mobsSent = 0.25; share({ k: 'mobs', l: creatures.netState(pos) }); }

    // (a pose that goes wrong only ends the pose: an error here would stop the whole game's loop)
    if (skillPose) { skillPose.t += dt; try { poseSkill(rig, skillPose); } catch (e) { console.warn('skill pose', e); skillPose.t = skillPose.dur; } if (skillPose.t >= skillPose.dur) skillPose = null; }
    // throwing a thing down: the arm swings back, then forward and lets go
    if (throwT >= 0 && rig.arms) {
      throwT += dt;
      const k = Math.min(1, throwT / 0.45), arm = rig.arms[0];
      arm.shoulder.rotation.x = k < 0.35 ? 0.8 * (k / 0.35) : 0.8 - 2.1 * Math.sin(((k - 0.35) / 0.65) * Math.PI * 0.5);
      arm.elbow.rotation.x = -0.5 * Math.sin(k * Math.PI);
      if (k >= 1) throwT = -1;
    }
    // Attacks
    cooldown = Math.max(0, cooldown - dt);
    if (attackT >= 0) {
      const dur = Math.max(0.25, (game?.weapon() || FIST).speed * 0.8) * comboNow().time * (swimming ? WATER_FIGHT : 1);
      attackT += dt;
      const k = attackT / dur;
      poseAttack(rig, Math.min(1, k), !!game?.weapon());
      // the edge leaves a streak through the cut (not a bow's shot, not bare fists)
      const wpn = game?.weapon();
      if (wpn && wpn.type !== 'bow' && k > 0.2 && k < 0.85 && !firstNow()) swingTrail.sample(weaponIn(rig), wpn.magic ? '#9cc4ff' : null);
      // (the Lunge lands as the blade drives home, a little later than a cut)
      if (!swingDone && k > (comboStep === 3 && meleeNow() ? 0.5 : 0.45)) { swingDone = true; resolveSwing(); }
      if (k >= 1) { attackT = -1; sinceSwing = 0; }
    } else sinceSwing += dt;
    // Guard (fightmotion.js): raised while the Guard key is held; blows meet it in guardTake. Raised
    // again too soon after the last time it can't parry (no parrying by tapping it).
    const wantGuard = held('guard') && canGuard() && t >= guardBrokenTill;
    if (wantGuard && !guardWas) { parryOk = t - guardFrom >= 0.7; guardFrom = t; guardWith = guardKind(game.worn(), sheathed); }
    guardWas = wantGuard;
    guardUp = wantGuard ? Math.min(1, guardUp + dt / GUARD_RAISE) : Math.max(0, guardUp - dt / GUARD_DROP);
    if (guardRecoil >= 0) { guardRecoil += dt; if (guardRecoil >= RECOIL_TIME) guardRecoil = -1; }
    if (guardUp > 0 && attackT < 0 && rollT < 0 && !dead) poseGuard(rig, guardWith, guardUp, guardRecoil >= 0 ? guardRecoil / RECOIL_TIME : 0);
    else endGuard(rig);
    // struck: the body jolts back from the blow, then gathers itself
    if (flinchT >= 0) {
      flinchT += dt;
      if (!dead && rollT < 0) poseFlinch(rig, flinchT / FLINCH_TIME, flinchS, flinchSide);
      if (flinchT >= FLINCH_TIME) flinchT = -1;
    }
    swingTrail.tick(dt);
    for (const tr of otherTrails) tr.tick(dt);
    checkSheathed();
    if ((held('attack') || comboQueued) && cooldown <= 0 && attackT < 0 && !riding?.flyer()) attack();
    // on a dragon's back: it breathes at the dot while you hold the button, and stops when you let go
    if (riding?.flyer() && !dead && game) {
      breathTap = Math.max(0, breathTap - dt);
      const want = (mouseHeld || held('attack') || breathTap > 0) && !windowOpen?.();
      if (want && sheathed) { sayPutAway(); stopDragonBreath(); }
      else if (want) dragonBreath(dt);
      else if (breathing) stopDragonBreath();
    } else if (breathing) stopDragonBreath();

    // Fatigue: it builds while you're awake (faster when running) and falls while you sleep.
    // At 100 you collapse where you stand, and monsters may find you.
    if (game && !dead) {
      const c = game.character;
      fatigueAcc += dt;
      if (fatigueAcc > 1) {
        const step = fatigueAcc;
        fatigueAcc = 0;
        if (sleeping) {
          c.fatigue = Math.max(0, c.fatigue - step * (inTent ? 3 : 1.6));
          restHeal(game.stats().hp * 0.03 * step, true);
          if (c.fatigue <= 0) { sleeping = false; say('You wake up rested', 'exp'); }
        } else if (collapsed > 0) {
          collapsed -= step;
          c.fatigue = Math.max(0, c.fatigue - step * 0.6);
          if (collapsed <= 0) say('You get back on your feet', 'note');
        } else {
          c.fatigue = Math.min(100, c.fatigue + step * (100 / 5400) * (riding?.riding ? RIDE_FATIGUE : running && speedNow > WALK ? 2.5 : 1) * (night ? 1.3 : 1) * (outside ? tiringIn(weather) : 1));
          if (c.fatigue >= 100) { collapsed = 25; say('Exhausted! You collapse', 'hurt'); onEvent?.('collapsed'); }
          else if (c.fatigue >= 85 && !warnedTired) { warnedTired = true; onEvent?.('tired'); }
          if (c.fatigue < 80) warnedTired = false;
        }
        // Energy: your Heart Gem runs down as you play (faster running, slower asleep). Low, your frame repairs slowly;
        // drained, it doesn't repair and you slowly lose health (never below a tenth)
        const was = c.hunger ?? 100;
        if (!prayerSafe) game.hungerBy(-step * HUNGER_DRAIN * (sleeping ? 0.5 : riding?.riding ? 1 : running && speedNow > WALK ? 1.8 : 1) * (outside ? hungerIn(weather) : 1));
        if (was >= HUNGRY && c.hunger < HUNGRY) { say('Your Energy is low. Use a cell or a can soon', 'hurt'); onEvent?.('hungry'); }
        if (was > 0 && c.hunger <= 0) say('Your Heart Gem is drained! Charge up, or you will grow weak', 'hurt');
        if (c.hunger <= 0 && !prayerSafe) {
          starveAcc += step;
          const max = game.stats().hp;
          if (starveAcc >= 5 && c.hp > max * STARVE_FLOOR) { starveAcc = 0; const n = Math.min(Math.ceil(max * STARVE_HIT), Math.floor(c.hp - max * STARVE_FLOOR)); if (n > 0) { c.hp -= n; floatText(`-${n}`, pos.clone().add(new THREE.Vector3(0, bodyH, 0)), 'hurt'); game.touch('hp'); } }
        } else starveAcc = 0;
        game.touch('fatigue');
      }
      if (sleeping && (held('forward') || held('back') || held('left') || held('right') || Math.hypot(stick.x + sticks.lx, stick.y + sticks.ly) > 0.3)) { sleeping = false; say('You wake up', 'note'); }
    }

    // Rest heals you when nothing has hit you for a while
    if (game && !dead) {
      regenAcc += dt;
      if (regenAcc > 1) {
        regenAcc = 0;
        const s = game.stats();
        const c = game.character;
        // SP always comes back slowly (faster at rest); HP only when nothing has hit you for a while
        // SP comes back by itself only up to the same cap as HP; drinks and potions do the rest
        const spCap = Math.floor(s.sp * restCap(c.level, sleeping));
        const calm = t - lastHurt > healDelay(c.hunger ?? 100);
        if (c.sp < spCap) { c.sp = Math.min(spCap, c.sp + s.sp * (calm ? 0.03 : 0.012)); game.touch('sp'); }
        if (calm && c.hp < s.hp) restHeal(s.hp * 0.015, false);
        // the Element Tank takes in whatever element is around you (data/tank.mjs SOURCES)
        const open = !depth && !inside, k = open ? weather.kind : '';
        const filled = soak(c, {
          fire: open && !!husbandry?.nearCampfire(pos.x, pos.z), swim: swimming, rain: k === 'rain' || k === 'storm', snow: k === 'snow' || k === 'blizzard',
          storm: k === 'storm', wind: !!riding?.flying || k === 'storm' || k === 'tornado' || k === 'blizzard' || k === 'sand', high: open && pos.y > 400,
          cave: !!depth, woods: open && WOODS.includes(sample(pos.x, pos.z, tmpS).biome), day: open && !night && k !== 'storm', night: open && night,
          heat: k === 'heat', ash: k === 'ash', dust: k === 'sand',
        });
        if (filled.length) { say(`${filled.join(' and ')} cell${filled.length > 1 ? 's' : ''} full`, 'note'); game.touch('sp'); }
      }
    }

    // Stream the land, places and monsters
    if (!depth && !inside) {
      land.update(pos.x, pos.z);
      plots.update(pos.x, pos.z);
      stepCityJobs();
    } else if (depth?.built.open) land.update(pos.x, pos.z);
    land.animate(t);
    for (const k of skyCards.values()) { k.card.group.visible = !inside && !depth && Math.hypot(pos.x - k.place.x, pos.z - k.place.z) < 1500; if (k.card.group.visible) k.card.update(t, 42); }
    pathing.update(pos.x, pos.z, !!depth || !!inside);
    creatures.update(dt, t);
    overrideTick(t);
    corePw?.update(dt); // (after the monsters: a lifted one floats above where they stood it)
    raids?.tick(dt); townChatter(dt);
    worldBosses.tick(dt, t);
    caravans.tick(dt, t);
    ailments.update(dt, t, alive);
    tickArrows(dt);
    skillFx.update(dt);
    richFx.tick(dt);
    rifts.tick(dt);
    breakMarch.tick(dt, t, rifts.marching());
    checkRift();
    if (depth) {
      tickNests(dt);
      depth.built.update(t);
      tickDangers(dt, t);
      // the shaft of daylight in the first chamber takes you back up
      const d = Math.hypot(pos.x - depth.built.exit.x, pos.z - depth.built.exit.z);
      if (d > 4) depth.leftExit = true;
      else if (depth.leftExit && d < 1.4 && !dead) leaveDepths();
      // a tower floor's Rising Gate, once open, takes you up
      if (depth?.cave.tower) tickFloor(dt);
      const up = depth?.built.gate;
      if (up?.open && !dead && !veiled && Math.hypot(pos.x - up.x, pos.z - up.z) < up.r) riseFloor();
    } else {
      // the shaft at the back of a cave leads down
      for (const s of sites) {
        if (s.built?.hole && !dead && Math.hypot(pos.x - s.built.hole.x, pos.z - s.built.hole.z) < 1.6) { enterDepths(s); break; }
      }
    }
    if (!depth && !inside) {
      checkInnerGates(t);
      keepToPass(t);
      keepVisa(t);
      // walk into a townsperson and they talk to you
      const n = npcNear(pos.x, pos.z, bodyR + 0.55);
      if (n && n !== touched) { touched = n; talkTo(n); }
      else if (touched && Math.hypot(touched.x - pos.x, touched.z - pos.z) > 2.5) touched = null;
    }
    if (inside) {
      inside.built.update(t, pos);
      if (inside.bout && inside.built.planAt(pos).zone !== 'training') endBout();
      // an Academy's practice monster: it turns to you, lunges now and then and knocks you back
      const pr = practiceHere();
      const knock = pr?.update(pos, speedNow);
      if (knock) { pos.x += knock.x; pos.z += knock.z; inside.built.clampPos(pos); }
      checkRooms();
      checkInn();
      const d = Math.hypot(pos.x - inside.built.exit.x, pos.z - inside.built.exit.z);
      if (d > 3) inside.leftExit = true;
      else if (inside.leftExit && d < 1.2 && !dead && !inHall) leaveBuilding();
    }
    for (const q of portals) q.built?.update(t);
    if (!depth && !inside) oil?.animate(t);
    if (holding) heldTorch.light.intensity = 20 + Math.sin(t * 13) * 2 + Math.sin(t * 7.3) * 1.5;
    if (t - lastArea > 0.5) {
      lastArea = t;
      let here;
      if (depth) here = depth.cave.tower ? depth.cave.name : `${depth.cave.name} · ${Math.max(0, Math.round(-pos.y))} m down`;
      else if (inside) here = inside.shop.name;
      else {
        updateSites(pos.x, pos.z, true);
        husbandry.updateFarms(pos.x, pos.z);
        checkHorseGuide();
        oil?.update(pos.x, pos.z);
        harbours.update(pos.x, pos.z);
        bridges.update(pos.x, pos.z);
        bridgeHint(t);
        tendVillages();
        const near = sites.find((s) => !s.place.cave && Math.hypot(pos.x - s.place.x, pos.z - s.place.z) < 400);
        const caveHere = sites.find((s) => s.built?.inside?.(pos.x, pos.z));
        const spot = discover();
        const land = landNameAt(spot, charts), hint = caveHere ? '' : isleHint(spot);
        here = caveHere ? caveById(caveHere.place.id)?.name || 'A cave' : near ? `${regionName(near.place.region)} · ${near.place.name}` : land;
        // a King's castle, or one of the wonders of the realm
        const castle = castles.find((q) => Math.abs(pos.x - q.c.x) < 125 && Math.abs(pos.z - q.c.z) < 125);
        const wonder = wonders.find((q) => Math.hypot(pos.x - q.w.x, pos.z - q.w.z) < q.w.r + 150);
        if (castle) { const room = castle.built?.roomAt?.(pos.x, pos.z, pos.y); here = `${land} · ${castle.c.castle}${room ? ` · ${room}` : ''}`; }
        else if (legends?.list.some((q) => q.built && Math.hypot(pos.x - q.L.x, pos.z - q.L.z) < 150)) {
          const q = legends.list.find((w) => Math.hypot(pos.x - w.L.x, pos.z - w.L.z) < 150);
          here = `${regionName(q.L.region)} · ${q.L.shop}`;
        } else if (wonder) {
          here = `${regionName(wonder.w.region)} · ${wonder.w.name}`;
          if (!wonder.seen) { wonder.seen = true; say(`You found ${wonder.w.name}`, 'note'); onEvent?.('wonder', wonder.w); }
        }
        const port = harbourNear(pos.x, pos.z, 260);
        if (port) here = `${regionName(port.region)} · ${port.name}`;
        here += hint; // (on an uncharted island: whether it can be claimed, and how long is left)
        // beside the Shipwright, the Harbour Master or your boat: what the Open key does there
        const keeper = sailing?.aboard ? null : harbours.at(pos.x, pos.z)?.who || (sailing?.near() ? 'boat' : null);
        if (keeper !== atKeeper) { atKeeper = keeper; if (keeper) say(`Press ${keyName(codeFor('interact'))}: ${keeper === 'boat' ? `board your ${BOATS[sailing.out().id].name}` : keeper === 'wright' ? 'Shipwright (buy or build a boat)' : 'Harbour Master (launch or hire a boat, berths, a skipper)'}`, 'note'); }
        const nowCave = caveHere?.place.id || null;
        if (nowCave !== atCave) { atCave = nowCave; onEvent?.('cave', atCave ? caveById(atCave) : null); }
        const nowPortal = nearestPortal(pos.x, pos.z);
        if (nowPortal !== atPortal) { atPortal = nowPortal; onEvent?.('portal', atPortal); }
        const zone = safeZoneAt(pos.x, pos.z);
        if ((zone?.id || null) !== inZone) { inZone = zone?.id || null; if (zone) say(`Safe zone: monsters can't come in here`, 'note'); }
        const shop = shopNear(pos.x, pos.z);
        if ((shop?.name || null) !== atStall) { atStall = shop?.name || null; if (shop) setTimeout(() => say(`Press ${keyName(codeFor('interact'))}: ${shop.name}`, 'note'), 1200); }
      }
      if (here !== area) { area = here; onArea?.(area, { x: pos.x, z: pos.z }); }
    }

    // Camera follows behind and above, pulled in so trees, walls, stall awnings and cave walls don't block the view
    // (on steps your feet go up and down a step at a time; the camera follows them smoothly, or the
    // whole view shook all the way up and down a staircase)
    if (airborne || snapCam || swimming || riding?.riding || powers.fly || Math.abs(pos.y - camFootY) > 1.2) camFootY = pos.y;
    else camFootY += (pos.y - camFootY) * Math.min(1, dt * 9);
    const focus = new THREE.Vector3(pos.x, camFootY + bodyH * 0.8 + (riding?.saddle() || 0) * 0.85 + (helm?.eye || 0), pos.z);
    // flying fast on a dragon the view widens a little (up to 8 degrees), so its speed is felt
    const fovTo = feel.fov + (riding?.flying ? THREE.MathUtils.clamp((speedNow - 40) / 80, 0, 1) * 8 : 0);
    if (camera.fov !== fovTo) { camera.fov = Math.abs(fovTo - camera.fov) < 0.05 ? fovTo : camera.fov + (fovTo - camera.fov) * Math.min(1, dt * 2); camera.updateProjectionMatrix(); }
    // locked on: the camera rises a little (and below, looks half way to the foe), so the foe is seen over you
    lockView += ((lockOn && !eyes ? 1 : 0) - lockView) * Math.min(1, dt * 5);
    if (lockView > 0.01) focus.y += bodyH * 0.35 * lockView;
    if (lockOn) lockPt.set(lockOn.x, lockOn.y + lockOn.height * 0.5, lockOn.z); // (kept a moment after letting go, as the camera eases back)
    // (tilted below level in third person, the camera stays behind you at full distance and sinks
    // towards the ground instead, then looks up: see below)
    if (pitch > pitchHi()) pitch += (pitchHi() - pitch) * Math.min(1, dt * 4); // (landed: back to the usual tilt)
    const up = eyes ? 0 : Math.max(0, -pitch);
    const pp = eyes ? pitch : Math.max(0, pitch);
    const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pp), Math.sin(pp), Math.cos(yaw) * Math.cos(pp));
    let want = dist + (helm?.cam || 0); // (further back from a ship, to see all of her)
    // (indoors the walls keep the camera in instead: pulling it in for every chair and table made it shake)
    // (down a cave the rock is checked in finer steps, so the camera eases along the tunnel walls
    // instead of hopping in and out by most of a metre at a time)
    for (let d = 1; d < (inside ? 0 : dist); d += depth ? 0.3 : 0.75) {
      const px = focus.x + dir.x * d, py = focus.y + dir.y * d, pz = focus.z + dir.z * d;
      const hit = (depth && depth.built.shape(px, pz).d > -0.4) || colliders.near(px, pz, 0.6).some(camBlocks(px, py, pz));
      if (hit) { want = Math.max(1.2, d - 0.6); break; }
    }
    // indoors: a wall, a pillar, a staircase or a floor between you and the camera brings it in to
    // just in front of it (only what stands taller than you: chairs and tables never move it)
    if (inside && !eyes) {
      const tall = (px, py, pz) => (e) => e.kind === 'wall' && !e.rail && e.height >= 2.4 && py >= e.y && py < e.y + e.height && Math.hypot(px - e.x, pz - e.z) < e.r;
      for (let d = 0.6; d < dist; d += 0.3) {
        const px = focus.x + dir.x * d, py = focus.y + dir.y * d, pz = focus.z + dir.z * d;
        if (inside.built.camHit?.(px, py, pz) || colliders.near(px, pz, 0.1).some(tall(px, py, pz))) { want = Math.max(0.9, d - 0.5); break; }
      }
    }
    camDist += (want - camDist) * Math.min(1, dt * (want < camDist ? 14 : 3));
    if (snapCam) camDist = want;
    // a building's wall, roof, floor or tower really in the way of the line to the camera: the
    // camera comes in to just in front of it at once, never into it (outdoors; indoors the room
    // keeps it in, below). With your back to a wall and little room left, it rises up the wall and
    // looks over your head instead of squeezing into your head (see camfit.mjs)
    let rise = 0, tight = 0;
    if (!inside && !eyes) ({ dist: camDist, rise, tight } = fitCam(focus, dir, camDist, castCam));
    const cam = focus.clone().addScaledVector(dir, camDist);
    // (looking up, it sinks towards the ground behind you: not when it is rising up a wall)
    if (up > 0) cam.y -= (cam.y - heightAt(cam.x, cam.z) - 0.5) * Math.min(1, up / 0.45) * (1 - tight);
    cam.y += rise;
    // (above the waves, or right under them with you once you dive: never cut in half by the surface)
    const camUnder = swimming && dive > 1.2 && !depth && !inside;
    cam.y = camUnder ? Math.max(Math.min(cam.y, water - 0.5), heightAt(cam.x, cam.z) + 0.5) : Math.max(cam.y, heightAt(cam.x, cam.z) + 0.5, water + 0.3);
    if (camUnder !== underNow) { underNow = camUnder; if (!depth && !inside) scene.fog.density = underNow ? 0.022 : quality.fog; }
    // (the roof over the camera, or over you where the camera is in the rock: the rock's nearest
    // chamber can be a deeper one, whose roof would drag the camera far below you)
    if (depth) cam.y = Math.min(cam.y, Math.max(depth.built.roofAt(cam.x, cam.z), depth.built.roofAt(pos.x, pos.z)) - 0.5);
    if (!depth && !inside) { const cave = sites.find((s) => s.built?.clampCam && s.built.inside(pos.x, pos.z)); if (cave) cave.built.clampCam(cam); }
    if (inside) {
      inside.built.clampCam(cam, inside.built.upstairs(pos), pos);
      // in a meeting room (or the Assessment Room and its hallway) the camera stays in the room
      const rm = [...inside.built.rooms, ...(inside.built.nooks || [])].find(inRoom);
      if (rm) { cam.x = Math.max(rm.x0 + 0.4, Math.min(rm.x1 - 0.4, cam.x)); cam.z = Math.max(rm.z0 + 0.4, Math.min(rm.z1 - 0.4, cam.z)); }
      cam.y = Math.min(cam.y, inside.built.roofAt(cam.x, cam.z, pos.y) - 0.2); }
    if (!eyes && !inside) { offMount(cam, focus, dir); cam.y = Math.max(cam.y, heightAt(cam.x, cam.z) + 0.5); }
    const near = eyes || camDist < 1.2 ? 0.08 : 0.2; // (close up to a wall, the near edge of the view stays out of it)
    if (camera.near !== near) { camera.near = near; camera.updateProjectionMatrix(); }
    if (eyes) {
      // First person: at the eyes, a little in front of the face, looking the way the camera faces
      if (rig.head) avatar.updateMatrixWorld(true);
      const eye = rig.head ? rig.head.getWorldPosition(v3) : v3.set(pos.x, pos.y + bodyH * 0.92, pos.z);
      eye.addScaledVector(dir, -(rig.headR || 0.12) * 0.9);
      camera.position.copy(eye);
      camera.lookAt(eye.x - dir.x, eye.y - dir.y, eye.z - dir.z);
      camDist = 0;
    } else {
      // after going through a door (or a portal), the camera jumps with you instead of flying across
      // (aboard, the camera is carried along with her first: out at sea she goes far too fast to ease after)
      if (sailing?.aboard && boatFocus) camera.position.add(v3.subVectors(focus, boatFocus));
      boatFocus = sailing?.aboard ? (boatFocus || new THREE.Vector3()).copy(focus) : null;
      if (snapCam) camera.position.copy(cam); else camera.position.lerp(cam, Math.min(1, dt * 10));
      // (easing round a corner, the camera cuts across: never through a building on the way)
      if (!inside) {
        v3.subVectors(camera.position, focus);
        const len = v3.length();
        if (len > 0.05) { v3.divideScalar(len); const t = roomAlong(focus, v3, len + CAM_GAP, castCam); if (t < len + CAM_GAP) camera.position.copy(focus).addScaledVector(v3, Math.max(0, t - CAM_GAP)); }
      }
      offMount(camera.position, focus, dir); // (nor through your own mount on the way)
      // so close that your own head would fill the view: it is hidden, as in first person
      if (rig.head) rig.head.visible = camera.position.distanceTo(v3.set(pos.x, pos.y + bodyH * 0.92, pos.z)) > 0.7;
      // (risen up a wall, it looks out ahead of you, over your head: straight down at you would spin the view)
      const aim = tight > 0 ? v3.set(pos.x - Math.sin(yaw) * 2.5 * tight, focus.y, pos.z - Math.cos(yaw) * 2.5 * tight) : focus;
      // looking up, the view aims above your head, so you sink to the bottom of the screen and the
      // sky fills the rest
      if (up > 0) {
        // tilt up by as much as you asked (all the way up, you sink out of the bottom of the screen and
        // see only sky, like a person looking straight up)
        const flat = Math.max(0.5, Math.hypot(aim.x - camera.position.x, aim.z - camera.position.z));
        const toHead = Math.atan2(focus.y + bodyH * 0.25 - camera.position.y, flat);
        const a = Math.max(up * 1.45, toHead);
        camera.lookAt(aim.x, camera.position.y + Math.tan(a) * flat, aim.z);
      } else if (lockView > 0.01) camera.lookAt(v3.copy(lockPt).lerp(focus, 1 - 0.5 * lockView));
      else camera.lookAt(aim);
      sailing?.clearView(focus, camera.position, dt); // (your boat's sails between you and the camera: see-through)
    }
    snapCam = false;

    if (t - lastTime > 0.5) { lastTime = t; if (outside && !depth) feelCanopy(pos.x, pos.z); applyTime(); }
    lantern.position.set(pos.x, pos.y + bodyH + 1, pos.z);
    lightTorches(t);
    sun.position.copy(pos).addScaledVector(lightDir, 120);
    sun.target.position.copy(pos);
    if (farSun.castShadow && sun.intensity > 0) {
      // (centred a little ahead of where you look, on a 60 m grid; drawn again when that moves or
      // the sun has turned more than about a degree)
      camera.getWorldDirection(farAhead).setY(0).normalize();
      const fx = Math.round((pos.x + farAhead.x * 150) / 60) * 60, fz = Math.round((pos.z + farAhead.z * 150) / 60) * 60;
      // (and again, at most once a second, after newly seen buildings have joined it)
      if (fx !== farAt.x || fz !== farAt.z || farAt.dir.dot(lightDir) < 0.99985 || (farNews.n !== farAt.n && t - farAt.t > 1)) {
        farAt.x = fx; farAt.z = fz; farAt.dir.copy(lightDir); farAt.n = farNews.n; farAt.t = t;
        farSun.target.position.set(fx, pos.y, fz);
        farSun.position.copy(farSun.target.position).addScaledVector(lightDir, 900);
        farSun.target.updateMatrixWorld(); farSun.updateMatrixWorld();
        drawFarShadow();
      }
    }
    const castleOpen = mayEnterCastle(castleAccess);
    for (const s of sites) s.built?.update?.(t, pos, blockedAt, castleOpen, pathing.steer);
    // a Ceremony: the townsfolk gather round the shrine while you stand there for yours, and while
    // a new card (yours or anyone's) is fresh in the sky over it
    if (t - gatherAt > 1) {
      gatherAt = t;
      for (const s of builtCities()) {
        if (!s.built.gather) continue;
        const k = skyCards.get(s.place.id);
        if (!inside && !depth && game && ceremonyDue(game.character) && Math.hypot(pos.x - s.place.x, pos.z - s.place.z) < 12) s.ceremonyAt = t;
        // (yours: they stay a little while after, until your card shows in the sky)
        s.built.gather(t - (s.ceremonyAt ?? -1e9) < 30 || (!!k && realmNow() - k.at < GATHER_MS) || !!raids?.gatherAt(s.place));
      }
    }
    for (const q of mobVillages.values()) q.built.update(t, pos, creatures.list);
    if (!depth && !inside) { ascent.update(pos.x, pos.z, dt, t); legends?.update(pos.x, pos.z, t); surgeon?.update(pos.x, pos.z, t); husbandry.tick(dt, t); crops?.tick(t); livestock?.tick(t); riding?.tick(dt, t, speedNow, airborne); sailing?.tick(dt, t); harbours.animate(t, dt, pos); seaCities.tick(t, creatures); traderHint(t); dragonFight(dt); hatchery?.tick(dt, t); stepInFire(dt); lowFlight(dt); }
    wildfire?.tick(dt, t, outside ? weather.rain : 0);
    showCrosshair(!!riding?.flyer() && !dead && !windowOpen?.());
    walkBuild?.update();
    bridgeBuild?.update();
    sky.follow(camera, t, air.flash);
    if (outside) hemi.intensity = hemiBase + air.flash * 3; // (lightning lights the land for a moment)

    if (camOverride) { camera.position.set(...camOverride[0]); camera.lookAt(...camOverride[1]); avatar.visible = !!camOverride[2]; }
    if (t - lastCrowd > 0.1) { lastCrowd = t; updateCrowd(camera.position.x, camera.position.y, camera.position.z, scene); }
    // monster name tags: just above each head, never overlapping, always on the screen
    camera.updateMatrixWorld();
    placeTags(camera, viewW, viewH, seenTags(creatures.tags(overrideFx.domes.length ? tagHidden : null), t));
    const outdoors = !depth && !inside;
    if (outdoors) {
      // the mist lies on the land around you (and stays there as you jump or fly up out of it)
      const g = heightAt(pos.x, pos.z);
      mistGround = mistGround === null ? g : mistGround + (g - mistGround) * Math.min(1, dt * 0.5);
      if (underNow) stillAir(); else { setAir(camera, skyLight, glow, mist, mistGround); scene.fog.density = quality.fog + air.haze; } // (under water: no sun or mist in the deep's own blue)
    }
    fight.placeMark(lockOn, camera, viewW, viewH);
    fight.tick(dt, t, dead ? null : game?.character, !!lockOn, hpMax);
    if (!camOverride) fight.shakeOn(camera, dt);
    // the look of things up close (rim light, soft light, detail, water: see realism.js)
    if (t - waterAt > 0.5) { waterAt = t; waterY = waterNear(camera.position.x, camera.position.z); }
    setLook(camera, skyLook.copy(hemi.color).multiplyScalar(hemi.intensity), sunLook.copy(sun.color).multiplyScalar(sun.intensity), waterY, quality.look, t);
    renderer.render(scene, camera);
    richFx.draw();
    if (outdoors && !underNow && sunDir.y > 0) sunRays.draw(camera, sunDir, daylight * (0.55 + 0.45 * warm) * THREE.MathUtils.smoothstep(sunDir.y, 0, 0.1) * (1 - Math.max(air.cloud, air.murk)));
    fight.shakeOff(camera);
    restoreTags();
    for (const sp of hiddenTags) sp.visible = true;
    hiddenTags.length = 0;

    // floating text rises and fades
    const w = viewW, h = viewH;
    for (const f of [...floaters]) {
      f.t += dt;
      v3.copy(f.at); v3.y += f.t * 0.8; v3.project(camera);
      if (f.t > 1.4 || v3.z > 1) { f.el.remove(); floaters.splice(floaters.indexOf(f), 1); continue; }
      const grow = 1 + f.pop * Math.max(0, 1 - f.t / 0.18);
      f.el.style.transform = `translate(${(v3.x * 0.5 + 0.5) * w + f.dx * Math.min(1, f.t * 2)}px, ${(-v3.y * 0.5 + 0.5) * h}px) translate(-50%, -50%)${grow > 1 ? ` scale(${grow.toFixed(2)})` : ''}`;
      f.el.style.opacity = String(Math.min(1, 2.2 - f.t * 1.6));
    }

    if (t - lastSave > 10 && onSaveLocation && !dead) {
      lastSave = t;
      onSaveLocation(here());
    }
  });

  // where you are, for saving: underground counts as the cave's mouth
  // (in a cave or a Gate: just outside its mouth; in a building: by its door; climbing the Tower of
  // Ascent: at the tower's door, as a climb ends when you leave; anywhere else: right where you stand)
  const outAt = (b, h = 0) => ({ x: b.x, y: heightAt(b.x, b.z), z: b.z, heading: b.heading ?? h });
  const here = () => (depth?.cave.tower && ascent.built ? outAt(ascent.built.door) : depth ? outAt(depth.back)
    : inside ? outAt(inside.back)
      : { x: pos.x, y: pos.y, z: pos.z, heading });
  const saveNow = () => onSaveLocation?.(here());
  // Leaving the game (closing the tab, refreshing, going back): where you stand is saved at once,
  // and the browser asks first ("Leave site?": browsers only allow their own plain question there).
  // Hiding the tab or switching app saves too, as phones often close a hidden tab without a word.
  let leaveOk = false; // (the game's own reloads, and logging out, don't ask)
  let leftAt = -1e4;
  const leaveSave = () => { if (performance.now() - leftAt > 1500) { leftAt = performance.now(); saveNow(); } }; // (hiding and closing come together: saved once)
  const askLeave = (e) => { if (leaveOk || dead) return; e.preventDefault(); e.returnValue = ''; };
  const hiddenSave = () => { if (document.visibilityState === 'hidden') leaveSave(); };
  const letLeave = () => { leaveOk = true; };
  window.addEventListener('pagehide', leaveSave);
  window.addEventListener('beforeunload', askLeave);
  document.addEventListener('visibilitychange', hiddenSave);
  window.addEventListener('ar-leaving', letLeave);


  // What everyone has built on their land; redrawn when it changes or a hired builder finishes
  const structures = new Map(); // "ix,iz" -> { group, solid, sig }
  let lastLands = [];
  // your own finished anvil close by, if any
  function myAnvilNear(x, z, r = 2.6) {
    const now = Date.now();
    for (const p of lastLands) {
      if (!p.mine || !Number.isFinite(p.flat)) continue;
      for (const q of p.pieces || []) {
        if (q.t !== 'anvil' || q.u > now) continue;
        if (Math.hypot((q.x + 0.5) * CELL - x, (q.z + 0.5) * CELL - z) < r) return q;
      }
    }
    return null;
  }
  // a finished display stand close by (anyone's): { piece, mine, owner }
  function standNear(x, z, r = 2.1) {
    const now = Date.now();
    let best = null, bd = r;
    for (const p of lastLands) {
      if (!Number.isFinite(p.flat)) continue;
      for (const q of p.pieces || []) {
        if (q.t !== 'stand' || q.u > now || Math.abs(storeyY(p.flat, q.l) - pos.y) > 2.5) continue;
        const d = Math.hypot((q.x + 0.5) * CELL - x, (q.z + 0.5) * CELL - z);
        if (d < bd) { bd = d; best = { piece: q, mine: !!p.mine, owner: p.owner }; }
      }
    }
    return best;
  }
  // a storage chest close by on the storey you're on (anyone's): { piece, mine, owner }
  function storeNear(x, z, r = 2.4) {
    let best = null, bd = r;
    for (const p of lastLands) {
      if (!Number.isFinite(p.flat)) continue;
      for (const q of p.pieces || []) {
        if (!isChest(q.t) || Math.abs(storeyY(p.flat, q.l) - pos.y) > 2.5) continue;
        const d = Math.hypot((q.x + 0.5) * CELL - x, (q.z + 0.5) * CELL - z);
        if (d < bd) { bd = d; best = { piece: q, mine: !!p.mine, owner: p.owner }; }
      }
    }
    return best;
  }
  // The cell and storey under your feet, for setting a chest down: { x, z, l }
  function cellHere() {
    const x = Math.floor(pos.x / CELL), z = Math.floor(pos.z / CELL);
    const plot = lastLands.find((p) => p.mine && Number.isFinite(p.flat) && (p.pieces || []).some((q) => q.x === x && q.z === z));
    const l = plot ? Math.max(0, Math.round((pos.y - storeyY(plot.flat, 0)) / STOREY)) : 0;
    return { x, z, l };
  }
  function showStructures(list) {
    lastLands = list;
    const now = Date.now();
    const seen = new Set();
    for (const p of list) {
      if (!p.pieces?.length || !Number.isFinite(p.flat)) continue;
      const k = `${p.ix},${p.iz}`;
      seen.add(k);
      // the drawing changes when the pieces do, or when scaffolding comes down
      const sig = JSON.stringify(p.pieces) + p.pieces.filter((q) => q.u && q.u > now).length;
      const old = structures.get(k);
      if (old?.sig === sig) continue;
      if (old) { scene.remove(old.group); colliders.remove(old.solid); for (const g of old.own) g.dispose(); }
      const group = buildPieces(p.pieces, () => p.flat, { now });
      const solid = pieceColliders(p.pieces, () => p.flat);
      // joined into one mesh per material (a city wall is thousands of pieces), with its corners
      // kept near the plot so they stay sharp far from the middle of the world
      for (const c of group.children) { c.position.x -= p.ix * PLOT; c.position.z -= p.iz * PLOT; }
      group.position.set(p.ix * PLOT, 0, p.iz * PLOT);
      const shared = new Set();
      group.traverse((o) => { if (o.isMesh) shared.add(o.geometry); });
      mergeStill(group); scene.add(group); colliders.add(solid);
      const own = [];
      group.traverse((o) => { if (o.isMesh && !shared.has(o.geometry)) own.push(o.geometry); });
      structures.set(k, { group, solid, sig, own });
    }
    for (const [k, old] of structures) if (!seen.has(k)) { scene.remove(old.group); colliders.remove(old.solid); for (const g of old.own) g.dispose(); structures.delete(k); }
    // the tops of foundations and floors, cell by cell, to walk on
    solidTops.clear();
    for (const p of list) {
      if (!p.pieces?.length || !Number.isFinite(p.flat)) continue;
      for (const q of p.pieces) {
        if ((q.t !== 'foundation' && q.t !== 'floor') || (q.u && q.u > now)) continue;
        const k = topsKey(q.x, q.z);
        if (!solidTops.has(k)) solidTops.set(k, []);
        solidTops.get(k).push(storeyY(p.flat, q.l));
      }
    }
  }
  setInterval(() => { if (lastLands.length) showStructures(lastLands); }, 15000);

  // Back in the world after a refresh: if something solid now stands where you left off (someone
  // built there, a wall, a rock, a stair), you are set down at the nearest open spot right outside it.
  // A spot on someone else's built land counts as inside their building, so you step off their land.
  // Runs at the start, and once more when the land's buildings arrive from the server.
  const othersBuilt = (x, z) => lastLands.find((p) => !p.mine && p.pieces?.length && p.ix === Math.floor(x / PLOT) && p.iz === Math.floor(z / PLOT));
  const clearAt = (x, z, y) => !blockedAt(x, z, bodyR, y) && !stoneAt(x, z, y);
  function openSpotNear(x, z, y) {
    const theirs = othersBuilt(x, z);
    for (let r = 0.5; r <= 30; r += 0.5) {
      const n = Math.ceil((Math.PI * 2 * r) / 0.5), a0 = Math.random() * Math.PI * 2;
      for (let i = 0; i < n; i++) {
        const a = a0 + (i / n) * Math.PI * 2, nx = x + Math.cos(a) * r, nz = z + Math.sin(a) * r;
        if (theirs && othersBuilt(nx, nz) === theirs) continue;
        const ny = groundAt(nx, nz, y);
        if (clearAt(nx, nz, ny)) return { x: nx, z: nz, y: ny };
      }
    }
    return null;
  }
  function arrive(final = false) {
    if (!arrival || depth || inside) { arrival = null; return; }
    // (only while you are still standing where you came in, and not long after)
    if (Math.hypot(pos.x - arrival.x, pos.z - arrival.z) > 1.5 || performance.now() - arrival.at > 60000) { arrival = null; return; }
    pos.y = Math.max(pos.y, groundAt(pos.x, pos.z, arrival.y)); // (an upper floor of a house drawn only now)
    if (!clearAt(pos.x, pos.z, pos.y)) {
      const to = openSpotNear(pos.x, pos.z, pos.y);
      if (to) {
        pos.set(to.x, to.y, to.z); velY = 0; snapCam = true;
        arrival.x = to.x; arrival.z = to.z;
        say('Something was built where you left off, so you step out right beside it.', 'note');
        saveNow();
      }
    }
    if (final) arrival = null;
  }
  arrive();

  // Step out of a portal somewhere else (a few metres in front of its stones)
  function teleport(x, z) {
    if (depth || dead || inHall) return false;
    if (sleeping) toggleSleep();
    pos.set(x, 0, z + 5);
    updateSites(pos.x, pos.z);
    land.update(pos.x, pos.z, Infinity);
    pos.y = groundAt(pos.x, pos.z);
    velY = 0;
    atPortal = nearestPortal(pos.x, pos.z, 6);
    snapCam = true;
    saveNow();
    return true;
  }

  // The game's owner moved you (the admin board): out of any building or cave, then onto the spot
  function moveTo(x, z) {
    if (dead || inHall) return false;
    if (inside) leaveBuilding();
    if (depth) leaveDepths();
    return teleport(x, z - 5); // (teleport steps you out in front of a portal's stones)
  }

  // The tutorial's beam of light over the place it wants you to go (see tutorial.js): a tall soft
  // column you can see from across the city, and a gold arrow bobbing over the spot
  let guide = null;
  const guideMats = {
    beam: new THREE.MeshBasicMaterial({ color: 0xffd56a, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }),
    arrow: new THREE.MeshBasicMaterial({ color: 0xffc23a, fog: false }),
  };
  // The journey's guide (setGuide), and for a while instead of it the way to the nearest Farm
  // Stand when you press H with no mount (horseGuide, gone once you get there or own a mount)
  let journeyGuide = null, horseGuide = null;
  // pillars of light over the places you marked on the world map (markbeams.js)
  const markBeams = createMarkBeams(scene, () => !!inside || !!depth, () => pos);
  function setGuide(at) {
    journeyGuide = at || null;
    if (!horseGuide) showGuide(journeyGuide);
  }
  function guideToStand() {
    const st = nearestStand(pos.x, pos.z);
    if (!st) { say('You have no mount. Buy a Galemane or a Packling at a Farm Stand (on the farm outside every town), or tame a wild Galemane', 'note'); return; }
    horseGuide = { x: st.x, z: st.z, farm: st.farm };
    showGuide(horseGuide);
    const d = st.d < 1000 ? `${Math.round(st.d)} m` : `${(st.d / 1000).toFixed(1)} km`;
    say(`You have no mount yet. Follow the gold beam to the Farm Stand at ${st.farm.name} (${d}): it sells a Riding Galemane for ${money(ITEMS.riding_horse.price)}, a Riding Dunestrider for ${money(ITEMS.riding_camel.price)} and a Riding Packling for ${money(ITEMS.riding_donkey.price)}. Or tame a wild Galemane: stand still with a carrot or a button cell in your bag and give it one 3 times`, 'note');
  }
  function checkHorseGuide() {
    if (!horseGuide) return;
    const owned = MOUNT_ITEMS.some((id) => game?.has(id));
    if (owned || Math.hypot(pos.x - horseGuide.x, pos.z - horseGuide.z) < 5) {
      if (!owned) say('This is the Farm Stand. Press {key:use_talk} to buy a Riding Galemane or a Riding Packling, then {key:mount} to call it', 'note');
      horseGuide = null;
      showGuide(journeyGuide);
    }
  }
  function showGuide(at) {
    if (guide) { scene.remove(guide); guide = null; }
    if (!at || !Number.isFinite(at.x) || !Number.isFinite(at.z)) return;
    guide = new THREE.Group();
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 60, 16, 1, true), guideMats.beam);
    beam.position.y = 30;
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.4, 4), guideMats.arrow);
    arrow.rotation.x = Math.PI; // pointing down at the spot
    arrow.position.y = 3.2;
    arrow.onBeforeRender = () => { const t = performance.now() / 1000; arrow.position.y = 3.2 + Math.sin(t * 2.4) * 0.35; arrow.rotation.y = t * 1.5; };
    guide.add(beam, arrow);
    guide.position.set(at.x, surfaceAt(at.x, at.z), at.z);
    scene.add(guide);
  }

  return {
    rebuildAvatar,
    setGuide,
    setMarkBeams: (list) => markBeams.set(list),
    // the nearest living boss close to you (a Warden, a chief, a cave boss, a dragon...), for the bar
    // at the top of the screen: within 40 m, or 120 m for one in the air
    nearBoss() {
      let best = null, bd = Infinity;
      for (const m of creatures?.list || []) {
        if (m.dead || m.hp <= 0 || m.wbAsleep || !(m.boss || m.chief || m.kind.beast?.king)) continue; // (a world boss asleep under its seal has no bar)
        const d = Math.hypot(m.x - pos.x, m.y - pos.y, m.z - pos.z);
        if (d < (m.kind.beast || m.wb ? 120 : 40) && d < bd) { bd = d; best = m; }
      }
      // (a world boss also has its phase and rage timer under its name)
      return best && { id: best, name: best.title || best.kind.name, level: best.level, hp: best.hp, maxHp: best.maxHp, note: best.wbNote || '' };
    },
    // for the tutorial's arrow: where you stand, which way the camera looks, and whether you are
    // indoors or down a cave (the arrow points outside the world then)
    guideView: () => ({ x: pos.x, z: pos.z, yaw, inside: !!inside, depth: !!depth }),
    jump() { jumpQueued = true; },
    // the phone's roll and lock-on buttons
    dodge() { rollWant = 'input'; },
    lockOn: () => toggleLock(),
    get lockedOn() { return !!lockOn; },
    // an admin's powers turned on or off; landing after flying never hurts
    setPowers(p) {
      if (powers.fly && !p.fly) fallFrom = -Infinity;
      powers = { ...p };
    },
    // on a flying mount: the phone's dive button (held) and whether you are in the air
    flyDown(on) { flyDown = !!on; },
    // monster attacks on the towns (the list from the server, every few seconds)
    setRaids(list) { raids.set(list); setCityGates(); },
    setRifts(cleared, owners) { rifts.set(cleared, owners); },
    setRiftGuild(id) { riftGuild = id ?? null; },
    riftBought: (id, owner) => rifts.markBought(id, owner),
    riftClosed,
    openRifts: () => rifts.open(),
    marchingRifts: () => rifts.marchingNow().filter((g) => !breakMarch.broken(g)), // (a march you have beaten is off the map)
    debugRifts: () => rifts.debugList(),
    // what a townsperson says about the news, if there is any where they live
    raidTalk: (n, speaker = 0) => raids.talk(n.x, n.z, speaker),
    debugRaids: () => raids.debugList(),
    // world bosses: the server's list (every few seconds, and at once from the live connection)
    setWorldBosses: (list) => worldBosses.set(list),
    worldBossNews: (v) => worldBosses.news(v),
    debugWorldBosses: () => worldBosses.debugList(),
    // merchant caravans near you, and the trader you stand beside (main.js opens the market)
    caravanTrader: () => (!inside && !depth ? caravans.traderNear(pos.x, pos.z) : null),
    debugCaravans: () => caravans.debugList(),
    debugCaravanAmbush: (n, level) => caravans.debugAmbush(n, level),
    debugHitWorldBoss(dmg = 1000) { const m = creatures.list.find((q) => q.wb && !q.dead); if (!m) return null; finishHit(m, creatures.hit(m, dmg, 'slash')); return { hp: m.hp, maxHp: m.maxHp, noHit: !!m.noHit, note: m.wbNote }; },
    // the realm's keepers bring slain great beasts back to life (`kind`: a beast id, or 'all')
    reviveBeasts(kind = 'all') {
      const n = creatures.revive(allLairs().filter((L) => kind === 'all' || L.kind === kind).map((L) => L.id));
      if (n) say(kind === 'all' ? 'The great beasts stir in their lairs again…' : `The ${BEASTS[kind]?.name || 'beast'} returns to its lair…`, 'note');
      return n;
    },
    commandDragon: () => commandDragon(),
    // ---------- gear and gadgets (gadgets.js; main.js checks the bag, the level and the rest) ----------
    // hover(secs, height): jets on (also for flying under Wind); scanFoes(radius): foes round you
    hover(secs, height) { if (dead || inside || depth || riding?.riding || sailing?.aboard) return 'Hover Jets work outdoors, on foot.'; return gadgets.startHover(secs, height); },
    get hovering() { return gadgets.hovering(); },
    scanFoes: (radius) => gadgets.scanFoes(radius),
    gadgets,
    // why a Recall Beacon can't be used now (data/gadgets.mjs recallBlock)
    recallState: () => ({ dead: !!dead, hall: !!inHall, depth: !!depth, duel: !!arenaLock || !!duelFoe, pvpAt: pvpHurtAt }),
    // the nearest Beacon out in the open (where you would rise): { x, z, name }
    nearestBeacon() {
      const spots = placesWithPositions().filter((p) => !p.cave && (p.city || p.village || p.spawn));
      const at = inside ? inside.back : pos;
      const best = spots.reduce((q, r) => (Math.hypot(r.x - at.x, r.z - at.z) < Math.hypot(q.x - at.x, q.z - at.z) ? r : q));
      if (best.city) { updateSites(best.x, best.z); const c = builtCities().find((q) => q.place.id === best.id)?.built.checkpoint; if (c) return { x: c.x, z: c.z, name: best.name }; }
      return { x: best.x + 3, z: best.z + 3, name: best.name };
    },
    petOrder, castSpellNamed,
    hostList, hostOrder, hostCall, hostRelease,
    petNow: () => { const c = riding?.companion(), m = riding?.mount(); return c ? { kind: 'dragon', id: c.id, item: m?.item, name: BEASTS[c.id].name } : m ? { kind: 'mount', id: m.id, item: m.item, name: ITEMS[m.item]?.name } : null; },
    get hasDragon() { return !!riding?.companion(); },
    // an admin's Dragon radar: every dragon and wyvern lair and the Spirit King's lake, and where the
    // beast is now if it is near
    radar() {
      const out = [];
      for (const L of allLairs()) {
        const b = BEASTS[L.kind];
        const m = creatures.list.find((q) => q.lair === L && !q.dead);
        const x = m ? m.x : L.x, z = m ? m.z : L.z;
        out.push({ id: L.id, name: b.name, king: !!b.king, boss: !!b.boss, wyvern: b.shape === 'wyvern', spirit: b.shape === 'spirit', x, z, dist: Math.hypot(x - pos.x, z - pos.z),
          seen: !!m, air: m ? Math.round(m.air || 0) : 0, hp: m ? Math.round(100 * m.hp / m.maxHp) : null, backIn: creatures.slainIn(L.id) });
      }
      return { x: pos.x, z: pos.z, yaw, beasts: out.sort((a, b) => a.dist - b.dist) };
    },
    get swimming() { return swimming; },
    get flying() { return !!riding?.flying; },
    get flyer() { return !!riding?.flyer(); },
    position: () => ({ x: pos.x, y: pos.y, z: pos.z, heading, look: yaw + Math.PI }), // (look: the way the camera faces)
    outdoors: () => (inside ? { x: inside.back.x, z: inside.back.z } : { x: pos.x, z: pos.z }), // (where you stand, or the door you came in by)
    // for seeing each other: exactly where you are and what you are doing, and which place you are in
    presence() {
      const place = placeNow();
      const pose = dead && revivable ? 'dead' : dead || sleeping || collapsed > 0 ? 'lie' : sitting ? 'sit' : riding?.flying ? 'fly' : riding?.riding ? 'ride' : sailing?.aboard ? 'sail' : clock.elapsedTime - swungAt < 0.6 ? 'swing' : swimming ? 'swim' : guardUp > GUARD_AT ? 'guard' : '';
      // your dragon (ridden or beside you) or your hatchling, for everyone to see
      // (or your horse, donkey or camel, under you or waiting where you left it; one animal is shown:
      // the one you ride, else your hatchling, else the horse left waiting)
      // (at the helm of your boat, it is the boat that shows)
      const c = riding?.companion(), h = hatchery?.petSpot(), m = !c && riding?.seen(), boat = sailing?.seen();
      let pet = boat ? boat : c ? { k: c.id, x: c.x, y: c.y, z: c.z, h: c.heading, air: c.air } : m && (riding.riding || !h) ? m : h ? { k: `h:${h.kind}`, x: h.x, y: h.y, z: h.z, h: h.heading, air: h.air, s: h.scale } : null;
      // (and your companions, the other tamed creatures out with you)
      const more = !boat && riding ? riding.packSeen() : [];
      if (more.length) pet = { ...(pet || { k: 'none', x: pos.x, y: pos.y, z: pos.z, h: 0, air: 0 }), more };
      // (a swimmer's body is tipped and moved about the hips: send where they really are)
      const at = pose === 'swim' ? pos : avatar.position;
      return { x: at.x, y: at.y, z: at.z, heading, speed: speedNow, place, pose, pet };
    },
    showOthers: (list) => others.show(list),
    // ---------- things on the ground (see drops.js; main.js talks to the server) ----------
    dropItem: (item) => throwItem(item),
    dropDone(key, row, from, place) { drops.confirm(key, row); share({ k: 'drop', d: row, f: from, p: place }); },
    dropFailed: (key) => drops.cancel(key),
    showDrops: (list) => drops.show(list),
    setParty: (names) => others.setParty(names), // (your party glows for you)
    // the torches other players have placed near you: redrawn only when the list changes
    showOtherTorches(list) {
      if (JSON.stringify(list) === JSON.stringify(otherTorches)) return;
      otherTorches = list;
      drawTorches();
    },
    // fights between players out in the wild (data/pvp.mjs): the link to the game's server, its news,
    // and whether you stand where players may fight
    setPvp(link) { pvp = link; },
    fightNews,
    rollback,
    get fightingGround() { return onFightingGround(); },
    // the game's server refused a move (further than anyone could go): back where it has you
    putBack(x, y, z) { pos.set(x, y, z); velY = 0; speedNow = 0; autoWalk = false; snapCam = true; },
    moveOther: (m) => others.move(m),
    // ---------- the Colosseum (see arenaui.js) ----------
    // the other fighter, for your blows to find; a fighter is kept on the sand during a fight
    setDuelFoe(fn) { duelFoe = fn || null; },
    otherPlayer: (id) => others.get(id),
    lockToFloor(on) { arenaLock = !!on; },
    colosseum: () => colosseumHere(),
    // where you are in it: 'floor', 'stands' or null
    inColosseum() {
      const at = colosseumHere()?.place;
      if (inside || depth || !at) return null;
      if (onFloor(pos.x, pos.z, at)) return 'floor';
      return inColosseumAt(pos.x, pos.z, at) ? 'stands' : null;
    },
    // summoned: straight onto the sand at this spot, facing this way
    goTo(x, z, h) {
      if (dead || inHall) return false;
      if (depth) leaveDepths();
      if (inside) leaveBuilding();
      if (sleeping) toggleSleep();
      if (sitting) sitting = null;
      if (riding?.riding) riding.dismount(true);
      if (sailing?.aboard) sailing.leave(true);
      pos.set(x, 0, z);
      updateSites(pos.x, pos.z);
      land.update(pos.x, pos.z, Infinity);
      pos.y = groundAt(pos.x, pos.z, -1e4);
      velY = 0; speedNow = 0; autoWalk = false;
      if (h !== undefined) { heading = h; yaw = h + Math.PI; }
      snapCam = true;
      saveNow();
      return true;
    },
    floatAt(text, x, y, z, kind = 'dmg') { floatText(text, new THREE.Vector3(x, y, z), kind); },
    floatOnMe(text, kind = 'hurt') { floatText(text, pos.clone().add(new THREE.Vector3(0, bodyH + 0.2, 0)), kind); },
    cheer(on) { colosseumHere()?.cheer(on); },
    // a practice bout: a Gladiator of about your level on the sand (`onStrike(dmg)` when it hits you,
    // `onYield()` when it is beaten)
    practice(level, { onStrike, onYield }) {
      const col = colosseumHere();
      if (!col) return null;
      creatures.removeWhere((q) => q.practice);
      const spot = startSpots(col.place)[1];
      const m = creatures.spawnAt('gladiator', level, spot.x, spot.z, { practice: true, keep: true, hurtBy: true, title: 'Gladiator', onStrike, onYield });
      m.angry = true; m.heading = spot.heading;
      return { stop: () => creatures.removeWhere((q) => q === m), hp: () => ({ hp: Math.max(0, Math.round(m.hp)), max: m.maxHp }) };
    },
    // an Awakening Trial (data/awakening.mjs, awakening.js): your shadow, the Trial Warden, steps out
    // in front of you. Like a practice bout its blows never touch your real HP (`onStrike(dmg)`), and
    // it yields when beaten (`onYield()`). `w`: its { level, hp, atk }; `look`: how it looks
    awakeningTrial(w, look, { onStrike, onYield }) {
      if (dead) return { error: 'dead' };
      if (inside || depth) return { error: 'inside' };
      if (riding?.riding || sailing?.aboard) return { error: 'mounted' };
      creatures.removeWhere((q) => q.trial);
      const x = pos.x + Math.sin(heading) * 7, z = pos.z + Math.cos(heading) * 7;
      const s = sample(x, z, tmpS);
      if (s.h < s.water + 0.1 || sample(pos.x, pos.z, tmpS).h < tmpS.water + 0.1) return { error: 'water' };
      const m = creatures.spawnAt('warden', w.level, x, z, {
        likeness: { race: character.race, form: character.form, stage: character.stage || 0, look }, practice: true, trial: true, keep: true, hurtBy: true,
        title: 'Trial Warden', maxHp: w.hp, hp: w.hp, atk: w.atk, onStrike, onYield,
      });
      m.angry = true; m.heading = heading + Math.PI;
      return { stop: () => creatures.removeWhere((q) => q === m), hp: () => ({ hp: Math.max(0, Math.round(m.hp)), max: m.maxHp }), away: () => Math.hypot(m.x - pos.x, m.z - pos.z) };
    },
    // a knight's sparring bout (data/mentors.mjs). No weapon is drawn in a city's streets, so the
    // knight takes you to the sand of their city's Colosseum (kept on it like a duel) and their bout
    // self fights you there, `hp` and `hit` times as tough as a monster of `level` (`onStrike(dmg)`
    // when it hits you, `onYield()` when it is beaten); `stop()` takes you back to where you spoke to
    // them, and `dist()` is how far you are from the middle of the sand
    spar(npc, level, { hp = 1, hit = 1, race, onStrike, onYield }) {
      const city = builtCities().find((q) => q.built.npcs.includes(npc));
      const col = city?.built.colosseum?.place;
      if (!col || inside || depth || dead) return null;
      const back = { x: pos.x, y: pos.y, z: pos.z, h: heading };
      const [me, foe] = startSpots(col);
      if (!this.goTo(me.x, me.z, me.heading)) return null;
      arenaLock = true;
      creatures.removeWhere((q) => q.practice);
      const m = creatures.spawnAt(`mentor_${race}`, level, foe.x, foe.z, { practice: true, keep: true, hurtBy: true, title: npc.name, onStrike, onYield });
      m.maxHp = m.hp = Math.round(m.maxHp * hp); m.atk = Math.round(m.atk * hit);
      m.angry = true; m.heading = foe.heading;
      npc.away = true; city.built.hideNpc(npc, true);
      return {
        stop: () => {
          creatures.removeWhere((q) => q === m);
          arenaLock = false;
          npc.away = false;
          if (city.built?.npcs.includes(npc)) city.built.hideNpc(npc, false);
          if (this.goTo(back.x, back.z, back.h)) pos.y = groundAt(back.x, back.z, back.y + 1); // (on the floor you stood on, not the ground under it)
        },
        hp: () => ({ hp: Math.max(0, Math.round(m.hp)), max: m.maxHp }),
        dist: () => Math.hypot(pos.x - col.x, pos.z - col.z),
        where: `the sand of the ${city.place.monster ? `${city.place.name} ` : ''}Colosseum`,
      };
    },
    actOther: (m) => actOther(m),
    get othersNear() { return others.count(); },
    debugOthers: () => others.list(),
    debugMobs: () => creatures.list.filter((m) => m.nid || m.ghost).map((m) => ({ k: m.kindId, ghost: !!m.ghost, hp: m.hp, x: Math.round(m.x), z: Math.round(m.z), dead: !!m.dead })),
    // where you are out in the world (the door you came in by, while indoors)
    outdoors: () => (inside ? { x: inside.back.x, z: inside.back.z } : { x: pos.x, z: pos.z }),
    // for testing: where you and the camera are
    // Build from your character: a see-through piece in front of you, where the camera looks
    startWalkBuild(host, opts) {
      if (walkBuild) return walkBuild;
      plots.setMode(false); // (the land grid's clicks would open the Land window instead of building)
      walkBuild = startWalkBuild(scene, host, {
        ...opts,
        aim(d) {
          const dx = pos.x - camera.position.x, dz = pos.z - camera.position.z, l = Math.hypot(dx, dz) || 1;
          return { x: pos.x + (dx / l) * d, z: pos.z + (dz / l) * d };
        },
        onClose() { walkBuild = null; opts.onClose?.(); },
      });
      return walkBuild;
    },
    get walkBuilding() { return !!walkBuild; },
    // Bridges: everyone's (from the server), building one across the gap ahead, and the one you are at
    setBridges(list) { bridges?.setList(list); },
    bridgeHere: () => bridges?.near(pos.x, pos.z) || null,
    startBridgeBuild(host, opts) {
      if (bridgeBuild) return bridgeBuild;
      bridgeBuild = startBridgeBuild(scene, host, {
        ...opts,
        at: () => ({ x: pos.x, z: pos.z, heading: Math.atan2(pos.x - camera.position.x, pos.z - camera.position.z) }),
        nearMine: () => { const b = bridges?.near(pos.x, pos.z); return b?.mine ? b : null; },
        onClose() { bridgeBuild = null; opts.onClose?.(); },
      });
      return bridgeBuild;
    },
    // is there a gap to bridge just ahead of you? (for the hint at a canyon's edge)
    gapAhead,
    debugSlayVillage(id) { for (const m of creatures.list.filter((q) => q.village === id && !q.dead)) { creatures.wakeFolk(m); finishHit(m, creatures.hit(m, m.hp)); } },
    debugUse: () => interact(),
    // hunting (the choice shown for a body, a campfire from Firewood)
    dragCarcass: () => husbandry.drag(),
    cutCarcass: () => husbandry.cut(),
    baitCarcass: () => husbandry.bait(),
    stuffCarcass: (how) => husbandry.stuff(how),
    debugBaits: () => husbandry.debugBaits(),
    debugBaitNow: () => husbandry.debugBaitNow(),
    debugPullVisitor: (d) => husbandry.debugPullVisitor(d),
    lightCampfire: () => (!inside && !depth ? husbandry.lightCampfire() : 'inside'),
    // oil: everyone's derricks, and where you would dig a test pit (just in front of you), or why not
    setWells: (list) => oil?.setWells(list),
    digSpot() {
      if (inside || depth) return { error: 'You can only dig outside, in the open.' };
      if (riding?.riding) return { error: 'Get off your mount to dig.' };
      const x = pos.x + Math.sin(heading) * 1.2, z = pos.z + Math.cos(heading) * 1.2;
      const s = sample(x, z, tmpS);
      if (s.h < s.water + 0.1) return { error: 'You can\'t dig in water.' };
      return { x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10 };
    },
    digPit: (x, z) => oil?.pit(x, z, heading),
    plantSeed: (id) => (!inside && !depth ? crops?.plantSeed(id) : 'inside'),
    // boats (the harbour's window: harbourui.js): put one on the water at a harbour's berth (`hire`:
    // when a hired one is due back), where your boat lies now, and take it off the water
    // (your own boat with a berth at this harbour goes in at her berth in the marina)
    launchBoat(id, harbour, hire = 0) { if (sailing.aboard) stepOff(true); const b = !hire && game.berthAt(harbour.id, id) ? berthSlot(harbour, id) : berth(harbour, id); sailing.launch(id, b.x, b.z, b.heading, hire); harbours.refresh(); },
    boatOut: () => sailing?.out() || null,
    // the Pets, mounts & ships window: the harbour you stand at (to put a boat in the water), how far
    // away a point is, and your farm animals
    harbourHere: () => (!inside && !depth ? harbourNear(pos.x, pos.z) : null),
    distTo: (x, z) => Math.hypot(x - pos.x, z - pos.z),
    herd: () => livestock?.herd() || [],
    stowBoat() { if (sailing.aboard) stepOff(true); sailing.remove(); harbours.refresh(); },
    berthsChanged: () => harbours.refresh(),
    // the skipper: sail to a harbour, give you the helm back, the voyage now; and stepping off
    sailTo, takeHelm: () => { sailing?.stopCourse(); sailing?.takeHelm(); }, voyage: () => sailing?.voyage() || null,
    stepOffBoat: () => { if (sailing?.aboard) stepOff(); },
    chosenMount: () => riding?.chosen() || null,
    callMount: (id) => { const r = riding?.callFor(id); if (r === 'none') guideToStand(); return r; },
    rideMount: (id) => { const r = riding?.ride(id); if (r === 'none') guideToStand(); return r; },
    landNow: () => riding?.startLanding(),
    // feed your horse, donkey or camel (from the bag): 'ok', 'full', 'food', 'far' or 'none'
    feedMount: () => riding?.feed(heldNow()) || 'none',
    mountNow: () => riding?.mount() || null,
    // the realm's keepers move a pet (see gifts.js): to you, home, and whether you are flying on it
    petCome: (id) => riding?.come(id) || 'none',
    // the Pets window: every pet you own with its numbers, its orders, and where it can be sent
    pets: () => (game ? petList() : []),
    petPlaces, petSend, petSetOrder, petRelease,
    // bring one of your tamed creatures along as a companion (not your mount): a line to show
    petAlong(item) {
      if (!game?.has(item)) return null;
      const name = ITEMS[item].name.toLowerCase();
      if (inside || depth) return 'Bring it along once you are outside';
      const r = riding?.bring(item);
      return r === 'ok' ? `Your ${name} comes to join you as a companion. It fights beside you; choose it with ★ to ride it instead`
        : r === 'mount' ? `Your ${name} is your mount already` : r === 'already' ? `Your ${name} is with you already`
          : r === 'full' ? `You have ${PACK_MAX} companions out already, besides your mount. Send one home first` : `Your ${name} can't come now`;
    },
    useFeather: () => (game && !dead ? useFeather(true) : 'none'),
    // while you lie dead and a player is near, they can still revive you (main.js waits for them)
    playerName: (id) => others.entry(id)?.name || null,
    someoneNear: (r) => !inside && !depth && others.spots().some((o) => Math.hypot(o.x - pos.x, o.z - pos.z) < r),
    setRevivable(v) { revivable = !!v; },
    petHome: (id) => riding?.putAway(id) || 'none',
    petFlying: (id) => !!riding?.flyingOn(id),
    placeEgg: (id) => hatchery?.placeEgg(id),
    debugHatchery: () => hatchery?.debug(),
    debugWarmEggs: (secs) => hatchery?.debugWarm(secs),
    debugGrowPet: (secs) => hatchery?.debugGrow(secs),
    riding: () => !!riding?.riding,
    debugCrops: () => crops?.beds(),
    // make every bed `mins` minutes older (for tests)
    debugAgeCrops(mins) { for (const b of game.character.crops) if (b.at) { b.at -= mins * 60000; if (b.w) b.w -= mins * 60000; } crops?.redraw(); },
    debugMount: () => riding?.mount(),
    debugGround: (x, z, fromY) => groundAt(x, z, fromY),
    debugBlocked: (x, z, r, y) => { const e = blockedAt(x, z, r, y); return e ? { x: e.x, z: e.z, y: e.y, r: e.r, kind: e.kind, part: !!e.part } : null; },
    debugAnimalYs: () => creatures.list.filter((m) => m.kind.animal).map((m) => ({ id: m.kind.animalId, x: m.x, y: m.y, z: m.z, r: m.radius })),
    debugCalmAnimals() { for (const m of creatures.list) if (m.kind.animal) { m.fedT = Math.min(m.fedT || 0, 20); m.fleeT = 0; } },
    debugSetFarmPlots(list) { myFarmPlots = list; crops?.redraw(); },
    debugFarms: () => husbandry.farms(),
    debugAnimals: () => creatures.list.filter((m) => m.kind.animal).map((m) => ({ id: m.kind.animalId, x: m.x, z: m.z, dead: !!m.dead, farm: m.farm || null, hp: m.hp, death: m.death ? { t: m.death.t, left: m.death.left } : null, vis: m.body.visible })),
    debugHitAnimal(id, dmg = 15) { const m = creatures.list.filter((q) => q.kind.animalId === id && !q.dead).sort((a, b) => Math.hypot(a.x - pos.x, a.z - pos.z) - Math.hypot(b.x - pos.x, b.z - pos.z))[0]; if (!m) return null; finishHit(m, creatures.hit(m, dmg, 'slash')); return { hp: m.hp, dead: !!m.dead }; },
    debugBodies: () => creatures.list.filter((m) => m.death && !m.death.animal).map((m) => ({ t: m.death.t, left: Math.round(m.death.left), gone: m.death.gone || 0 })),
    debugAgeMonsterBodies(ms) { for (const m of creatures.list) if (m.death && !m.death.animal) m.death.at -= ms; },
    debugAgeBodies() { for (const m of creatures.list) if (m.death?.animal) m.death.t = Math.max(m.death.t, 2); },
    debugAt: () => ({ x: pos.x, z: pos.z, dragging: husbandry.dragging?.kind.animalId || null }),
    // the great beasts' lairs, and a jump to one of them (kind: fire_dragon, spirit_king, ...)
    debugLairs() { return allLairs().map((l) => ({ id: l.id, kind: l.kind, x: Math.round(l.x), z: Math.round(l.z) })); },
    debugGoLair(kind, back = 150) { const l = allLairs().find((q) => q.kind === kind || q.id === kind); if (!l) return null; const x = l.x + back, z = l.z; this.debugTeleport(x, z); return { x, z }; },
    debugBeast() { const m = creatures.list.find((q) => q.kind.beast); return m ? { name: m.kind.name, x: Math.round(m.x), z: Math.round(m.z), y: Math.round(m.y), air: Math.round(m.air || 0), mode: m.mode, hp: m.hp, maxHp: m.maxHp, risen: m.risen, dead: m.dead, dist: Math.round(Math.hypot(m.x - pos.x, m.z - pos.z)), war: m.war?.F.name || null, act: m.war?.act?.mv.id || null } : null; },
    debugBeastFought(secs) { const m = creatures.list.find((q) => q.kind.beast && !q.dead); if (!m) return null; m.fightT = secs; return true; },
    debugBeastClose(d = 25, air = 10) { const m = creatures.list.find((q) => q.kind.beast && !q.dead); if (!m) return null; m.x = pos.x + d; m.z = pos.z; m.air = air; m.heading = -Math.PI / 2; if (m.kind.beast.shape !== 'spirit') { m.mode = 'dive'; m.angry = true; } return true; },
    debugBeastMode(mode) { const m = creatures.list.find((q) => q.kind.beast && !q.dead); if (!m) return null; m.mode = mode; m.modeT = 0; m.angry = true; return true; },
    debugInteract() { interact(); },
    debugRide() { return { mount: riding?.mount(), flying: !!riding?.flying, landing: !!riding?.landing, flare: riding?.flare || 0, tilt: riding?.tilt() || null, fov: camera.fov, flyer: !!riding?.flyer(), breathing, y: pos.y, ground: groundAt(pos.x, pos.z) }; },
    debugHitBeast(dmg) { const m = creatures.list.find((q) => q.kind.beast && !q.dead); if (!m) return null; const r = creatures.hit(m, dmg, 'slash'); finishHit(m, r); return r ? { exp: r.exp, drops: r.drops } : { hp: m.hp }; },
    debugDragon: () => ({ c: riding?.companion(), sic: sicOn ? sicOn.kind.name : null, foe: lastFoe ? lastFoe.m.kind.name : null, mine: myFoe ? myFoe.m.kind.name : null, grudges: game?.character.grudges || null, cd: dragonCd, mountCd, packCd: { ...packCd }, pals: riding?.pals() || [] }),
    // for testing: hit the nearest monster as if with your own blow (your mount and companions join in)
    debugStrike() { const m = creatures.list.filter((q) => !q.dead && q.hp > 0 && !q.farm).sort((a, b) => Math.hypot(a.x - pos.x, a.z - pos.z) - Math.hypot(b.x - pos.x, b.z - pos.z))[0]; if (!m) return null; finishHit(m, creatures.hit(m, 1, 'slash'), { unarmed: true }); return { name: m.kind.name, hp: m.hp, x: m.x, z: m.z }; },
    // for testing pets: the creatures themselves, the fallen pet's countdown, and setting your pet on a foe
    debugCreatures: () => creatures,
    debugPathing: () => pathing,
    debugPet: (foe) => { if (foe) sicOn = foe; return { down: petDown && { ...petDown }, sic: sicOn ? sicOn.kind.name : null }; },
    debugSpawnAnimal(id, dx = 0, dz = 6) { return creatures.spawnAt(`a_${id}`, 1, pos.x + dx, pos.z + dz, { keep: true }); },
    debugSpawnSea(id, dx = 0, dz = 12, level = 20, extra = {}) { const m = creatures.spawnAt(`s_${id}`, level, pos.x + dx, pos.z + dz, extra); return m && { hp: m.maxHp, atk: m.atk, y: m.y }; },
    debugSea: () => creatures.debugSea(),
    debugDive: () => ({ dive: +dive.toFixed(1), breath: Math.round(breath), y: +pos.y.toFixed(1), swimming, under: underNow }),
    debugDiveTo(x, z, d) { this.debugTeleport(x, z); dive = d; },
    debugHitSea(id, dmg = 1e6) { const m = creatures.list.find((q) => q.kind.seaId === id && !q.dead); if (!m) return null; finishHit(m, creatures.hit(m, dmg, 'slash')); return { hp: m.hp, dead: !!m.dead }; },
    debugFace(h) { heading = h; yaw = h + Math.PI; snapCam = true; },
    debugView(p, d) { pitch = p; dist = d; snapCam = true; },
    debugLook: () => ({ pitch, yaw, dist, camDist, view: viewMode }),
    // the Monster Towers and Camps: whether one is built and manned, and who is in it
    debugSlayHold(id) { for (const m of creatures.list.filter((q) => q.site === id && !q.dead)) finishHit(m, creatures.hit(m, m.hp)); },
    debugHold(id) { const q = holds.find((h) => h.s.id === id); if (!q) return null; return { x: q.s.x, z: q.s.z, away: campAway(q.s), leaving: !!q.leaving, built: !!q.built, manned: q.manned, home: holdHome(id), monsters: (creatures?.list || []).filter((m) => m.site === id).map((m) => ({ kind: m.kind.name, level: m.level, y: Math.round(m.y * 10) / 10, dead: !!m.dead })) }; },
    debugStone: (x, z, y) => ({ blocked: stoneAt(x, z, y), ceiling: ceilingOver(x, z, y) }),
    debugPos: () => ({ x: pos.x, y: pos.y, z: pos.z }),
    // (tests: how long one picture of the view takes to draw, and what it took; `farToo` draws the
    // far shadow again each time too, to see what that costs)
    debugFar() { let casters = 0; scene.traverse((o) => { if (o.isMesh && o.visible && o.layers.isEnabled(FAR_LAYER)) casters++; }); return { cast: farSun.castShadow, map: !!farSun.shadow.map, casters, news: farNews.n, at: [farAt.x, farAt.z], sun: sun.intensity }; },
    debugRender(n = 5, farToo = false) { const gl = renderer.getContext(); renderer.render(scene, camera); gl.finish(); const t0 = performance.now(); for (let i = 0; i < n; i++) { if (farToo) drawFarShadow(); renderer.render(scene, camera); } gl.finish(); return { ms: (performance.now() - t0) / n, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, programs: renderer.info.programs.length }; },
    // (tests) the rich effects (efkfx.js): whether they're up, and a skill's look or a storm bolt played here
    debugRichFx: () => ({ ready: richFx.ready, on: richFx.on, playing: richFx.playing }),
    debugRich: () => richFx,
    debugCamPos: () => { const d = new THREE.Vector3(); camera.getWorldDirection(d); return [...camera.position.toArray(), ...d.toArray()]; },
    debugSkillFx(sk, at = {}) { skillFx.play(sk, { p: pos.clone(), h: bodyH, heading, ...at }); },
    debugSpellFx(element, to) { skillFx.spell(element, new THREE.Vector3(pos.x, pos.y + bodyH * 0.6, pos.z), new THREE.Vector3(to.x, to.y, to.z)); },
    debugSparks(kind, n, at) { fight.sparks(at.x, at.y, at.z, kind, n); },
    debugStrike(x, z) { weatherFx.strike(x, heightAt(x, z), z); },
    // a foe beside you, angry (tests); and how your guard and flinch stand
    debugSpawnFoe(kind = 'goblin', level = 5, dx = 0, dz = 2.2) { const m = creatures.spawnAt(kind, level, pos.x + dx, pos.z + dz, { angry: true, keep: true }); return m && { hp: m.hp, atk: m.atk }; },
    debugGuard(up, since = 1, kind = null) { guardUp = up; guardFrom = clock.elapsedTime - since; parryOk = true; guardWith = kind || guardKind(game.worn(), sheathed); },
    debugHitMe() { const m = creatures.list.filter((q) => !q.dead && q.angry).sort((a, b) => Math.hypot(a.x - pos.x, a.z - pos.z) - Math.hypot(b.x - pos.x, b.z - pos.z))[0]; if (m) creatures.debugHitPlayer(m); return !!m; },
    debugFoeStrike() { const m = creatures.list.filter((q) => !q.dead && q.angry).sort((a, b) => Math.hypot(a.x - pos.x, a.z - pos.z) - Math.hypot(b.x - pos.x, b.z - pos.z))[0]; if (m) creatures.debugBlow(m); return !!m; },
    debugFight: () => ({ held: held('guard'), can: canGuard(), win: !!windowOpen?.(), stopped: [...stoppedFor], keys: [...keys], dead, child: !!game?.character.child, guardUp, guardWith, parryOk, flinchT, stamina: fight.stamina, hp: game?.character.hp, heading, foes: creatures.list.filter((m) => !m.dead && m.angry).map((m) => ({ k: m.kindId, d: Math.hypot(m.x - pos.x, m.z - pos.z), stun: m.stun || 0, flinch: !!m.flinch, blow: !!m.blow })) }),
    debugWall(x0, z0, x1, z1, r = 0.5) { const list = []; const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / r); for (let i = 0; i <= n; i++) list.push({ x: x0 + (x1 - x0) * i / n, z: z0 + (z1 - z0) * i / n, r, kind: "wall" }); colliders.add(list); return list.length; },
    debugSolids: (r = 10) => colliders.near(pos.x, pos.z, r).map((e) => ({ x: e.x, z: e.z, y: e.y, r: e.r, h: e.height, kind: e.kind, step: !!e.step, cam: !!e.camOnly })),
    debugMoves: () => ({ stamina: Math.round(fight.stamina), sprinting, climbing, slipping, feat: feat?.kind || null, slide: !!slide, lean: Math.round(lean * 100) / 100, speed: Math.round(speedNow * 10) / 10, prompt: promptWas }),
    debugTeleport(x, z) { pos.set(x, groundAt(x, z, 1e4), z); snapCam = true; updateSites(x, z); husbandry.updateFarms(x, z); land.update(x, z, Infinity); },
    // for testing: the masters in the cities near you, and talking to one
    debugMentors: () => builtCities().flatMap((c) => c.built.npcs.filter((n) => n.kind === 'mentor').map((n) => ({ id: n.mentor, x: n.x, z: n.z, y: groundAt(n.x, n.z, 1e4), away: !!n.away }))),
    debugTalkMentor(id) { for (const c of builtCities()) { const n = c.built.npcs.find((q) => q.mentor === id); if (n) { pos.set(n.x + 2, groundAt(n.x + 2, n.z, 1e4), n.z); heading = -Math.PI / 2; talkTo(n); return true; } } return false; },
    debugTalkParent() { for (const c of builtCities()) { const n = c.built.npcs.find((q) => q.kind === 'parent' && q.mine); if (n) { pos.set(n.x + 1, pos.y, n.z); talkTo(n); return true; } } return false; },
    // for testing: what a frame draws, grouped by what it is
    debugCensus() {
      const frus = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      const out = {}; let calls = 0, tris = 0, shadowCalls = 0;
      scene.traverseVisible((o) => {
        if (!o.isMesh && !o.isPoints && !o.isLine) return;
        const g = o.geometry; const n = (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1);
        if (o.frustumCulled !== false && g.boundingSphere !== null && !frus.intersectsObject(o)) { if (o.castShadow) shadowCalls++; return; }
        let top = o; const chain = []; while (top.parent && top.parent !== scene) { if (top.name) chain.push(top.name); top = top.parent; }
        let k = (top.name || top.userData.kind || top.type) + '/' + (chain[chain.length - 1] || '') + '/' + g.type + (o.isInstancedMesh ? '[inst]' : '') + (o.isSkinnedMesh ? '[skin]' : '');
        const e = out[k] || (out[k] = { n: 0, tris: 0, shadow: 0 }); e.n++; e.tris += n; if (o.castShadow) { e.shadow++; shadowCalls++; }
        calls++; tris += n;
      });
      return { calls, tris: Math.round(tris), shadowCalls, top: Object.entries(out).sort((a, b) => b[1].n - a[1].n).slice(0, 25).map(([k, v]) => `${k}: ${v.n} draws ${Math.round(v.tris / 1000)}k tris ${v.shadow} shadow`) };
    },
    debugScene: () => scene,
    // go into the first open Gate, seeing it as world `w` (data/rifts.mjs WORLDS), for tests
    debugGate(w) { const g0 = rifts.open()[0]; if (!g0) return false; if (depth) leaveDepths(); const g = { ...g0, world: w || g0.world }; openDepths(riftCave(g), { x: pos.x, z: pos.z, heading }, g); return g.world; },
    debugDepths() { const q = sites.find((c) => c.place.cave && c.built); if (q) enterDepths(q); return !!q; },
    debugTorch(v) { holding = !v; setHolding(v); },
    debugDangers() {
      if (!depth) return null;
      const b = depth.built, L = b.layout;
      const pits = (L?.tunnels || []).filter((t) => t.chasm).map((t) => { const dx = t.b.x - t.a.x, dz = t.b.z - t.a.z, l = Math.hypot(dx, dz), u = t.a.r + (l - t.a.r - t.b.r) * t.chasm.at; return { x: t.a.x + dx / l * u, z: t.a.z + dz / l * u, dir: Math.atan2(dx, dz) }; });
      return { pits, traps: b.traps.map((t) => ({ x: t.x, z: t.z, kind: t.kind })), cracks: b.cracks.map((c) => ({ x: c.x, z: c.z, ux: c.ux, uz: c.uz })), hp: game.character.hp };
    },
    // straight onto floor `n` of the tower from wherever you are (for tests; the game goes by the Teleporter)
    debugFloor(n) { if (depth) leaveDepths(true); return openDepths(floorCave(n), { x: pos.x, z: pos.z, heading }); },
    // the tower floor you are on (for tests): its Rising Gate, chests and monsters; `slay`: its monsters all fall
    debugTower(slay = false) {
      if (!depth?.cave.tower) return null;
      if (slay) for (const m of creatures.list.filter((q) => q.depth && !q.dead)) finishHit(m, creatures.hit(m, m.hp));
      const b = depth.built;
      return { floor: depth.cave.tower, gate: { x: b.gate.x, z: b.gate.z, open: b.gate.open }, room: { x: b.room.x, z: b.room.z }, town: b.town, start: b.start, chests: b.floorChests.map((e) => ({ x: e.x, z: e.z, fake: e.fake, open: e.open })), mobs: creatures.list.filter((m) => m.depth && !m.dead).length, region: regionOf(depth.cave.tower, pos.x, pos.z)?.name, checkT: depth.floor.checkT, found: depth.floor.found, bossDown: depth.floor.bossDown };
    },
    debugCam(at, look, showSelf = false) { camOverride = at ? [at, look, showSelf] : null; if (!at) avatar.visible = true; },
    debugMove(x, z, h) { pos.set(x, groundAt(x, z), z); if (h !== undefined) { heading = h; yaw = h + Math.PI; } },
    debugMonsters: () => creatures.list.filter((m) => !m.dead).map((m) => ({ n: m.title || m.kind.name, x: m.x, y: m.y, z: m.z, g: surfaceAt(m.x, m.z), by: m.body.position.y })),
    debugCamBlocks: () => camBlockStats(),
    debugRoofs: (r = 80) => colliders.near(pos.x, pos.z, r).filter((e) => e.camOnly).map((e) => [e.x, e.z]),
    debugState: () => ({ x: pos.x, y: pos.y, z: pos.z, heading, yaw, cam: camera.position.toArray(), inside: !!inside, sitting: !!sitting, monsters: creatures.list.filter((m) => !m.dead).map((m) => `${m.title || m.kind.name} ${m.level}`), villages: game?.villages().map((v) => ({ id: v.id, x: v.x, z: v.z, race: v.race, folk: v.folk.length, dead: v.dead.length, ruined: v.ruined || null, built: mobVillages.has(v.id), alarm: !!mobVillages.get(v.id)?.alarm })) }),
    teleport,
    moveTo,
    // ---------- the Tower of Ascent (see ascent.js and data/ascent.mjs) ----------
    // the Teleporter takes you to floor `n` (main.js has asked the server it may): false if you have left it
    ascentStart(n) {
      const b = ascent?.built;
      if (!b || depth || inside || dead || !b.atTeleporter(pos.x, pos.z)) return false;
      openDepths(floorCave(n), { ...b.arrive, y: b.F });
      return true;
    },
    // the beam of light when the game's owner changes you (see skillfx.js blessing)
    blessing: () => skillFx.blessing(() => pos, bodyH),
    get atPortal() { return atPortal; },
    // stop or carry on the world for one reason; it runs again once no reason is left
    hold,
    // the Monster Kings' courts, from the server
    setCourts(list) {
      courts = list || [];
      for (const q of castles) {
        if (!(q.court && q.built)) { seatCourt(q); continue; }
        // the owner changed the NPC King on the Admin Board: the King on the throne takes it at once
        const was = q.court;
        q.court = courts.find((c) => c.race === q.c.race) || q.court;
        const k = q.court.king, m = q.kingM;
        // (the owner filled the empty throne on the Admin Board: the King sits it again at once)
        if (was.slainAt && !q.court.slainAt && k?.npc && (!m || m.dead)) { seatKing(q); continue; }
        if (!k?.npc || !m || m.dead) continue;
        const title = `${k.name}, ${q.c.title}`;
        const lvl = k.level, hp = kingMaxHp(k);
        // (a new level changes its blows as it would a new King's: see creatures.js make)
        const base = lvl !== m.level ? m.baseAtk * monsterAtk(lvl) / monsterAtk(m.level) : m.baseAtk;
        if (lvl === m.level && hp === m.maxHp && title === (m.tagName ?? m.title) && kingAtk(k, base) === m.atk && kingDef(k) === m.def) continue;
        m.baseAtk = base;
        creatures.retune(m, { level: lvl, maxHp: hp, atk: kingAtk(k, base), def: kingDef(k), title });
      }
    },
    // the owner changed the great beasts on the Admin Board (data/beasts.mjs applyBeastRules)
    retuneBeasts: () => creatures.retuneBeasts(),
    attack,
    useSkill,
    nextSpell,
    passGate,
    // what lifts your City Pass besides birth and level: houses you own ({ city, tier }) and a crown
    setPassPerks(p) { passPerks = { homes: p?.homes || [], crowned: p?.crowned || false }; },
    passPerks: () => passPerks,
    setCityGates,
    setHomes,
    setCeremonies,
    atShrine,
    riseAtShrine,
    // Behind the loading clouds: do now the work the first seconds of play would otherwise do a bit
    // at a time in front of you (the townsfolk in view, the last pieces of land) and get every
    // shader ready, so the world is smooth the moment the clouds part (it used to lag after a
    // refresh while all of that caught up). Never waits longer than `maxMs`.
    // `onStep(key, frac)` tells the loading screen how far along it is (see loading.js). The last
    // step waits for the frames themselves to come steadily, so the clouds only part when the
    // world truly runs smoothly. Never waits longer than `maxMs`.
    async settle(maxMs = 14000, onStep = () => {}) {
      const end = performance.now() + maxMs;
      const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
      const left = () => Math.max(0, end - performance.now());
      onStep('world', 0);
      await frame(); await frame(); // (the camera is in place)
      let first = 0;
      while (left() > 0 && !depth && !inside) {
        const n = land.update(pos.x, pos.z, 40);
        if (n <= 0) break;
        first = Math.max(first, n);
        onStep('world', 1 - n / first);
        await frame();
      }
      onStep('folk', 0);
      await frame();
      updateCrowd(camera.position.x, camera.position.y, camera.position.z, scene, Infinity);
      onStep('light', 0);
      await frame();
      // every material in the world, hidden ones too (far city detail, townsfolk just built),
      // compiled side by side instead of one by one as each first comes into view
      try { await Promise.race([renderer.compileAsync(scene, camera), new Promise((r) => setTimeout(r, left()))]); } catch { /* only a head start */ }
      // and every picture sent to the graphics card now (a first look at each one used to stall a frame)
      const pics = new Set();
      scene.traverse((o) => {
        for (const m of [].concat(o.material || [])) for (const k of ['map', 'normalMap', 'roughnessMap', 'emissiveMap', 'alphaMap', 'bumpMap', 'aoMap']) if (m[k]?.isTexture) pics.add(m[k]);
      });
      let done = 0;
      for (const t of pics) {
        if (left() <= 0) break;
        try { renderer.initTexture(t); } catch { /* only a head start */ }
        if (++done % 12 === 0) { onStep('light', done / pics.size); await frame(); }
      }
      // the rich effects' runtime and shaders, ready behind the clouds too (never waits past `maxMs`)
      await richFx.whenReady(Math.min(left(), 6000));
      // steady: draw until 20 frames in a row come quickly (or the time runs out). A slow computer
      // that never gets there still goes in, just after the wait.
      onStep('steady', 0);
      let last = performance.now(), good = 0;
      const need = 20, quick = 1000 / 24;
      while (left() > 0 && good < need) {
        await frame();
        const now = performance.now();
        good = now - last < quick ? good + 1 : 0;
        last = now;
        onStep('steady', good / need);
      }
      smooth.reset(true); // (the slow frames behind the clouds don't count against the sharpness)
    },
    // build a little more of the land around you (`ms` of work); returns how many pieces are left
    catchUpLand: (ms = 12) => (depth || inside ? 0 : land.update(pos.x, pos.z, ms)),
    // hold still while the death screen is up (no input, monsters leave you be)
    get dead() { return dead; },
    stand() { dead = false; },
    // back in the game while a death's wait is still running: lying still at the shrine
    lieDown() { dead = true; },
    restInHall,
    leaveRest,
    get inHall() { return inHall; },
    oldAge,
    trainingAt,
    // Redraw your gear after equipping or taking something off
    refreshGear() { if (game) { wearGear(avatar, game.worn()); showWeapon(); } },
    holdTorch() { setHolding(!holding); },
    // hold a food out to feed animals (null puts it away); heldFood() is what you hold
    holdFood(id) { holdFood(id === heldFood ? null : id); if (heldFood) say(`You hold out ${aAn(ITEMS[heldFood].name.toLowerCase())}. Go up to your Galemane or a creature and press ${keyName(codeFor('interact'))} to charge it`, 'note'); },
    heldFood: () => heldNow(),
    // the hotbar took food in hand (or put it down): no message, no toggling
    setHeldFood(id) { if ((id || null) !== heldFood) holdFood(id); },
    // feed what you hold to your horse or the animal beside you; false when nothing here eats it
    feedHere() { const u = heldNow() && useHere(); if (u && /^Feed /.test(u[0])) { u[1](); return true; } return false; },
    // let one of your farm animals out on the Farm land you stand on (data/livestock.mjs)
    letOut: (item) => livestock?.letOut(item) || 'none',
    debugHerd: () => livestock?.herd() || [],
    get holding() { return holding; },
    get underground() { return !!depth || !!inside; },
    // the meeting rooms you may be in: { room id: until (ms) }
    setRooms(map) { allowedRooms = { ...map }; },
    setCastleAccess(a) { castleAccess = { ...a }; },
    leaveBuilding: () => leaveBuilding(),
    // where you are inside a building (in its own metres from the door), for the castle's map
    indoors: () => (inside ? { kind: inside.built.kind, x: pos.x - inside.built.exit.x, z: pos.z - inside.built.exit.z + 0.4, up: pos.y > 2, ...inside.built.planAt?.(pos) } : null),
    // The castle's Training Hall: a monster of the level you name steps into the ring. Like a
    // practice bout at the Colosseum its blows never touch your real health (`onStrike(dmg)`), it
    // yields when beaten (`onYield()`) and nothing is won. `onLeave()`: you walked out of the hall.
    castleTrain(kind, level, { onStrike, onYield, onLeave }) {
      const ring = inside?.built.ring;
      if (!ring || dead || inside.built.planAt(pos).zone !== 'training') return null;
      creatures.removeWhere((q) => q.practice);
      const m = creatures.spawnAt(kind, level, ring.x, ring.z, { practice: true, keep: true, hurtBy: true, y: 0, title: `Training ${KINDS[kind].name.replace(/^Wild /, '')}`, onStrike, onYield });
      m.angry = true; m.heading = Math.atan2(pos.x - ring.x, pos.z - ring.z);
      const bout = { stop: () => { creatures.removeWhere((q) => q === m); if (inside?.bout === bout) inside.bout = null; }, hp: () => ({ hp: Math.max(0, Math.round(m.hp)), max: m.maxHp }), onLeave };
      inside.bout = bout;
      return bout;
    },
    // for testing: go into a city building by its id
    // for testing: a goblin a few steps ahead, killed (or maimed) by a blow of this kind
    debugKill(how, { maim = false, strong = false, kind = 'goblin', d = 3, side = 0 } = {}) {
      const x = pos.x + Math.sin(heading) * d + Math.cos(heading) * side, z = pos.z + Math.cos(heading) * d - Math.sin(heading) * side;
      const m = creatures.spawnAt(kind, 5, x, z, { keep: true });
      m.heading = heading + Math.PI; m.body.rotation.y = m.heading; m.angry = false; m.state = 'lurk';
      if (maim) { for (let i = 0; i < 30 && !m.bits; i++) { m.hp = m.maxHp; creatures.hit(m, Math.ceil(m.maxHp / 5), "slash"); } m.hp = m.maxHp; return !!m.bits; }
      finishHit(m, creatures.hit(m, m.hp * (strong ? 3 : 1), how, strong));
      return { x: m.x, y: m.y, z: m.z };
    },
    debugDie(name = 'Goblin') { defeated({ kind: { name } }); },
    debugDeaths: () => creatures.list.filter((m) => m.death).map((m) => m.death.t),
    debugLeave() { if (inside) leaveBuilding(); },
    debugHitTrial(dmg) { const m = creatures.list.find((q) => q.trial && !q.dead); if (!m) return null; finishHit(m, creatures.hit(m, dmg)); return { hp: Math.round(m.hp), max: m.maxHp, x: Math.round(m.x - pos.x), z: Math.round(m.z - pos.z) }; },
    debugCounter() { const c = inside?.built?.counter; if (!c) return false; pos.set(c.x, c.y, c.z); useIndoors(); return true; },
    // for testing: the Academy's practice monster (where it is) and a swing
    debugPractice() { const p = inside?.built.practice; practiceHere(); return p ? { x: p.ox + p.body.position.x, z: p.oz + p.body.position.z, school: p.school, facing: p.body.rotation.y, lying: p.body.rotation.z } : null; },
    debugSwing: () => resolveSwing(),
    debugEnter(id) { for (const c of builtCities()) { const sh = c.built.shops.find((q) => q.id === id); if (sh) { pos.set(sh.x, pos.y, sh.z); enterBuilding(sh); return true; } } return false; },
    refreshHelper,
    refreshGuard,
    sleep: toggleSleep,
    placeTorch,
    cellHere,
    pitchTent,
    get resting() { return sleeping ? 'sleeping' : collapsed > 0 ? 'collapsed' : null; },
    say,
    // Land: show or hide the buying grid, and take everyone's plots from the server
    setLandMode(v) { plots.setMode(v); },
    // the nations whose land is closed to you: [{ emperor, name, banned }] (see data/nations.mjs entryOf)
    setBorders(list) { borders = new Map(list.map((b) => [b.emperor.toLowerCase(), b])); },
    get landMode() { return plots.on; },
    selectPlot(p) { return plots.select(p); },
    plotInfo(p) { return plots.info(p); },
    choosePlots(list) { plots.setChosen(list); },
    pickMine(list) { plots.setPicked(list); },
    // where you are, as saved
    here: () => here(),
    setCharts(c) { charts = c || {}; plots.rulesChanged(); },
    setGarrisons,
    landRulesChanged() { plots.rulesChanged(); },
    setLands(list) {
      const before = new Set(prepared);
      // a plot redraws when it is cleared, flattened, or dug
      prepared = new Set(list.filter((p) => Number.isFinite(p.flat) || p.cleared || p.dig).map((p) => `${p.ix},${p.iz}${Number.isFinite(p.flat) ? `,${p.flat}` : ''}${p.dig ? `,${JSON.stringify(p.dig)}` : ''}`));
      setPreparedPlots(list);
      // (only the ground on and around those plots is mended, a little each frame: see land.js)
      const mend = new Set([...prepared].filter((k) => !before.has(k)).concat([...before].filter((k) => !prepared.has(k))).map((k) => k.split(',').slice(0, 2).join(',')));
      for (const k of mend) {
        const [ix, iz] = k.split(',').map(Number);
        land.refreshAt(plotReach(ix, iz));
      }
      plots.setLands(list);
      myPlots = list.filter((p) => p.mine);
      myRests = restPlaces(myPlots);
      myFarmPlots = myPlots.filter((p) => p.purpose === 'farm');
      crops?.redraw();
      setSettledLand(list); // settled land tames the wilds around it
      showStructures(list);
      arrive(true); // (the buildings around where you came back in are all here now)
    },
    // let the mouse go (a window is opening)
    releaseMouse() { if (locked()) { letGo = true; document.exitPointerLock(); } },
    lockMouse,
    get mouseLocked() { return locked(); },
    setMouseMode(mode) { freeMouse = mode === 'free'; if (freeMouse && locked()) { letGo = true; document.exitPointerLock(); } },
    setGraphics(choice) { applyQuality(pickQuality(choice)); return quality.key; },
    get graphics() { return quality.key; },
    debug: { scene, renderer, camera, weatherFx, colliders, get hazards() { return hazards; }, get felling() { return felling; }, get physics() { return physics; } }, // (tests: what is drawn, and how much)
    get weather() { return weather; },
    setSound(on) { weatherSound.turn(on === 'on' || on === true); },
    // an admin calls the weather where they stand (a tornado sets off ahead of you, to cross your path)
    weatherOrder(kind) {
      const f = [Math.sin(heading), Math.cos(heading)], far = kind === 'tornado' ? 110 : 0, off = kind === 'tornado' ? 70 : 0;
      return makeOrder(kind, pos.x + f[0] * far - f[1] * off, pos.z + f[1] * far + f[0] * off, undefined, realmNow(), Math.atan2(-f[0], f[1]));
    },
    debugHour(h) { timeShift += (((h - gameTime(realmNow() + timeShift).hour) % 24 + 24) % 24) / 24 * DAY_MS; applyTime(); }, // (tests: jump to an hour of the day)
    setCameraMode(mode) { cameraMode = mode === 'follow' ? 'follow' : 'free'; },
    setCameraFollow(on) { camFollow = on !== 'off' && on !== false; },
    setAwakenRings(on) { awakenRings = on !== 'off'; showRings(); },
    setFeel,
    setView(mode) { setView(mode); },
    // order a drink in the tavern: `served` runs when the waiter brings it to you (wherever you are inside)
    tavernOrder(served) { if (inside?.built.order) inside.built.order(() => ({ x: pos.x, z: pos.z }), served); },
    toggleView() { setView(viewMode === 'first' ? 'third' : 'first', true); },
    stop() {
      saveNow();
      renderer.setAnimationLoop(null);
      raids?.dispose();
      worldBosses.dispose();
      caravans.dispose();
      rifts.dispose();
      breakMarch.dispose();
      creatures.clear();
      others.clear();
      skillFx.clear();
      richFx.dispose();
      land.dispose();
      sky.dispose();
      sunRays.dispose();
      weatherFx.dispose();
      hazards?.dispose();
      felling?.dispose();
      physics?.dispose();
      weatherSound.dispose();
      stillAir();
      floatLayer.remove();
      downScreen.remove();
      fight.dispose();
      plots.dispose();
      oil?.dispose();
      sailing?.dispose();
      harbours.dispose();
      bridges.dispose();
      stickEl.remove();
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', letGoKeys);
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pagehide', leaveSave);
      window.removeEventListener('beforeunload', askLeave);
      document.removeEventListener('visibilitychange', hiddenSave);
      window.removeEventListener('ar-leaving', letLeave);
      renderer.dispose();
    },
  };
}
