// Riding (see data/mounts.mjs): your own horse, donkey, camel, wyvern or dragon. One key does it all,
// the same for every mount (Mount: H at first, any key or pad button in Controls; Mohammed
// 2026-11-30): far away, the mount you chose in the Pets, mounts & ships window comes to you; beside it,
// you get on; on its back, you get off (and it waits there for you, even after you log out). The Use
// key (F, E) never gets you on or off (it kept putting him on his dragon when he meant something else).
// While you ride, you move at the mount's pace (run to gallop), jump higher, and tire much more
// slowly. You get off by yourself to go indoors or underground, to sit, to sleep, or when you fall.
// A tamed dragon or wyvern flies: Space climbs (it takes off from the ground), it goes the way you
// look (look down to go down, up to climb), Shift (or the Fly down key) dives, and the Mount key in
// the air brings it gently down onto the ground. You can only get off once it has landed.
// Off its back, a tamed dragon or wyvern is your companion: it follows you about (on foot close by,
// through the sky to catch up), fights whatever you set it on or whatever attacks you, and breathes
// fire (or frost, or lightning) at it (world.js decides what it fights; this moves it and shows the breath).
// Every pet is its own creature (data/pets.mjs): its size, colour and pace come from its nature, and
// it does what its order says: 'fight' and 'follow' keep it at your side (a horse too), 'stay' leaves
// it where it is. One that falls in a fight lies there (`down`) until it is revived or lost.
// Besides the mount (the one you chose to ride), up to PACK_MAX more of your tamed creatures can come
// along as companions (Mohammed 2026-11-28): they walk or fly beside you, each a little apart, and
// the dragons and wyverns among them fight beside you (world.js packFight). They are never ridden;
// choose one of them to ride and it swaps places with your mount.
import * as THREE from 'three';
import { ANIMALS } from '../data/animals.mjs';
import { MOUNTS, MOUNT_ITEMS, FLY_CAP, RUN_CAP } from '../data/mounts.mjs';
import { ITEMS } from '../data/items.mjs';
import { buildAnimal, animateAnimal, lieDown } from './animalbody.js';
import { BEASTS } from '../data/beasts.mjs';
import { buildBeast, animateBeast, makeBreath } from './beasts.js';
import { LAUNCH_VY, LAUNCH_S, flareSink, flareAt, flightPose, settlePose } from '../data/flightfeel.mjs';
import { keyName, codeFor } from '../data/controls.mjs';
import { petOf, petStats, tintAll } from '../data/pets.mjs';
import { inTower } from '../data/ascent.mjs';
import { sample, cityFloorAt } from '../data/world-layout.mjs';

const keyOf = (id) => keyName(codeFor(id));
const onOffKey = () => (codeFor('mount') ? keyOf('mount') : 'Get on / off in the Pets, mounts & ships window');

const MOUNT_REACH = 3.2;  // how close you stand to get on
const COME_FROM = 22;     // a called mount appears this far behind you (out of sight) and trots over
export const PACK_MAX = 4; // how many more tamed creatures can come along with you as companions
// A mount is a Construct too, and its charge (`fed`, the old name) runs down as you ride it
// (galloping most): full (100) lasts about 8 minutes of galloping or 40 of walking. Below HUNGRY it
// won't gallop, only trot. Each helping of hay, grain, a carrot, a button cell or another fuel plant
// charges it by FEED_FILL; mount cells, spark cubes and mount batteries by their own mountFill
// (data/items.mjs).
// A dragon or wyvern runs down as it carries you too (flying most: full lasts about 30 minutes in the
// air); below HUNGRY it flies at BEAST_SLOW of its speed. It takes drained cells from your hand
// (MEAT_FILL each).
// Left to itself it recharges itself: a horse, donkey or camel standing still on open ground draws
// charge with its head down (GRAZE_FILL a second, on grass; a camel or donkey also on desert scrub),
// and a dragon or wyvern told to stay, or waiting on your land, hunts weaker creatures for their
// gems when it runs low (world.js: prowl, eat).
const HUNGER_RUN = 100 / 480, HUNGER_WALK = 100 / 2400, HUNGRY = 15, FEED_FILL = 35, FEED_REACH = 4;
const BEAST_FLY = 100 / 1800, BEAST_WALK = 100 / 5400, BEAST_SLOW = 0.7, MEAT_FILL = 30;
const GRAZE_AFTER = 4, GRAZE_FILL = 100 / 300, HUNT_BELOW = 70, EAT_SECS = 6;
const MOUNT_FOOD = ['hay', 'oats', 'grain', 'carrot', 'apple']; // (picked first, cheapest first, when you hold nothing out)
const MEAT = Object.keys(ITEMS).filter((id) => id.startsWith('raw_')); // (the drained cells a dragon or wyvern takes from your hand)
// Is there something to graze at (x, z)? Dry ground below the snow, not ice, not a city's paved streets;
// the Sunscar and the Ashen Wastes only for a camel or a donkey (they browse the scrub)
const _s = {};
function grassAt(x, z, id) {
  if (cityFloorAt(x, z)) return false;
  const s = sample(x, z, _s);
  if (s.h <= s.water + 0.05 || s.ice > 0.3 || s.h > 1050 || s.look === 'frost') return false;
  return !(s.look === 'sun' || s.look === 'warrens') || id === 'camel' || id === 'donkey';
}

export function createRiding({ scene, game, say, getPos, getHeading, groundAt, canRide, riderHeight = () => 1.8, riderLegs = () => null }) {
  let horse = null;   // { item, id, a, m, root, x, z, heading, saddle, come, pet, down, leave }
  const pack = [];    // your companions out with you (not ridden): bodies like `horse`
  let riding = false;
  let flying = false; // (on a dragon or wyvern, up in the air)
  let landing = false; // (the Land key: it glides down and lands by itself)
  let checkT = 0, saveT = 0;
  let ridden = 0;     // metres ridden since Riding last grew (every 100 m counts)
  const mouthAt = new THREE.Vector3();

  const ownedItem = (want) => (want && game.has(want) ? want : MOUNT_ITEMS.find((id) => game.has(id)) || null);
  function remember() {
    game.character.mount = horse ? { item: horse.item, x: horse.x, z: horse.z, fed: Math.round(horse.fed ?? 100) } : null;
    game.character.pack = pack.map((o) => ({ item: o.item, fed: Math.round(o.fed ?? 100) }));
    game.touch('bag');
  }
  // its pace: its kind's, quicker or slower by its own nature and the skills it has learned
  const paced = (id, k) => { const m = MOUNTS[id]; return { ...m, walk: m.walk * k, run: Math.min(RUN_CAP, m.run * k), fly: m.fly ? Math.min(FLY_CAP, m.fly * k) : undefined }; };
  function make(item, x, z, heading = 0) {
    if (horse) { endBreath(); scene.remove(horse.root); }
    horse = build(item, x, z, heading);
    return horse;
  }
  // the body of one of your tamed creatures, standing at (x, z) (your mount, or a companion)
  function build(item, x, z, heading = 0) {
    const id = ITEMS[item].mount;
    const pet = petOf(game.character, item), st = petStats(item, pet);
    if (MOUNTS[id]?.beast) return makeBeast(item, id, x, z, heading, pet, st);
    const a = ANIMALS[id];
    const { root, saddle, seatZ: sz } = saddledAnimal(id, st.nature);
    // sized to its rider: a pony for a child or a short-legged dwarf or goblin, a great beast for a giant
    // (by height and by leg length, so the legs reach down its sides)
    const legs = riderLegs();
    const k = Math.max(0.55, Math.min(2.4, legs ? 0.5 * riderHeight() / 1.8 + 0.5 * legs / 0.9 : riderHeight() / 1.8)) * st.size;
    root.scale.setScalar(k);
    root.position.set(x, groundAt(x, z), z);
    root.rotation.y = heading;
    scene.add(root);
    return { item, id, a, m: paced(id, st.speed), root, x, z, heading, saddle: saddle * k, seatZ: sz * k, k, come: false, pet, reach: MOUNT_REACH, fed: lastFed(item), cam: camBox(root) };
  }

  // a tamed dragon or wyvern, with a saddle of dragonhide just in front of its wings
  function makeBeast(item, id, x, z, heading, pet, st) {
    const def = BEASTS[id], k = st.size;
    const root = buildBeast(st.nature.shade || st.nature.tone ? { ...def, colors: tintAll(def.colors, st.nature, ['scales', 'belly', 'wing', 'spine']) } : def);
    root.scale.setScalar(k);
    const B = root.userData.beast;
    const bh = B.body.scale.y, bl = B.body.scale.z, bw = B.body.scale.x;
    const seatZ = bl * 0.55;
    const leather = new THREE.MeshStandardMaterial({ color: '#3a2014', roughness: 0.6 });
    const gold = new THREE.MeshStandardMaterial({ color: '#c8a040', metalness: 0.8, roughness: 0.3 });
    const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; B.beast.add(o); return o; };
    add(new THREE.BoxGeometry(bw * 0.7, 0.12, 1.1), leather, 0, bh * 0.98, seatZ);
    add(new THREE.BoxGeometry(bw * 0.5, 0.35, 0.1), leather, 0, bh * 0.98 + 0.15, seatZ + 0.55);
    add(new THREE.BoxGeometry(bw * 0.6, 0.3, 0.1), leather, 0, bh * 0.98 + 0.12, seatZ - 0.55);
    // (a girth strap round its chest, with gold buckles)
    const strap = add(new THREE.TorusGeometry(1, 0.06, 6, 24), leather, 0, 0, seatZ); strap.scale.set(bw * 1.02, bh * 1.02, 1); strap.rotation.y = 0;
    for (const sd of [-1, 1]) add(new THREE.BoxGeometry(0.06, 0.18, 0.18), gold, sd * bw * 1.02, 0, seatZ);
    root.position.set(x, groundAt(x, z), z);
    root.rotation.y = heading;
    scene.add(root);
    const o = { item, id, a: { name: def.name }, m: paced(id, st.speed), root, x, z, heading, saddle: (B.y0 + bh * 0.98 + 0.1) * k, seatZ: seatZ * k, k, come: false, beast: true, air: 0, reach: def.len * k * 0.3 + 2.5, pet, fed: lastFed(item), feel: {} };
    // (the camera keeps out of all the room its wings take: beating up, beating down, folded back)
    const W = B.wings;
    o.cam = camBox(B.beast, [
      () => W.forEach((w) => w.g.rotation.set(0, 0, w.side * 0.95)), // (as high as its hardest beats, taking off)
      () => W.forEach((w) => w.g.rotation.set(0, 0, w.side * -0.7)),
      () => W.forEach((w) => w.g.rotation.set(0, w.side * 1.25, w.side * 0.35)),
    ]);
    W.forEach((w) => w.g.rotation.set(0, 0, 0));
    return o;
  }

  // how full it was when you left it (a new mount comes full)
  const lastFed = (item) => {
    const s = game.character.mount, q = (game.character.pack || []).find((e) => e?.item === item);
    return s?.item === item && Number.isFinite(s.fed) ? s.fed : Number.isFinite(q?.fed) ? q.fed : 100;
  };
  // the food in your bag it likes best
  // (what you hold out in your hand comes first, if it is something a horse eats)
  const MOUNT_EATS = [...new Set([...MOUNT_FOOD, ...Object.keys(ITEMS).filter((id) => ITEMS[id].feed)])];
  const eatsNow = () => (horse?.beast ? MEAT : MOUNT_EATS);
  const foodFor = (prefer = null) => { const L = eatsNow(); return prefer && L.includes(prefer) && game.has(prefer) ? prefer : L.find((id) => game.has(id)) || null; };
  const hungry = () => !!horse && horse.fed < 70;
  // Feed your mount: from the saddle, or standing beside it. 'ok', 'full', 'food', 'far' or 'none'
  function feed(prefer = null) {
    if (!horse) return 'none';
    const p = getPos();
    if (!riding && Math.hypot(horse.x - p.x, horse.z - p.z) > (horse.beast ? horse.reach + 1 : FEED_REACH)) return 'far';
    const name = horse.a.name.toLowerCase();
    if (horse.fed >= 95) { say(`Your ${name} is fully charged (${Math.round(horse.fed)}%) and takes no more now. ${horse.beast ? 'Fly' : 'Ride'} it a while and it will run down again`, 'note'); return 'full'; }
    const food = foodFor(prefer);
    if (!food) { say(horse.beast ? `You have nothing to charge your ${name} with: it takes drained cells (hunt, or buy them at a Salvager). Or tell it to stay, and it hunts for gems itself` : `You have nothing to charge your ${name} with. Mount cells, mount batteries, button cells, hay and carrots are sold in the Shop and at any Farm Stand. Or leave it standing on open ground, and it recharges itself`, 'hurt'); return 'food'; }
    game.giveAway(food);
    horse.fed = Math.min(100, horse.fed + (horse.beast ? MEAT_FILL : ITEMS[food].mountFill || FEED_FILL));
    warned = 0;
    remember();
    say(`You give your ${name} a ${ITEMS[food].name.toLowerCase()}. ${horse.fed >= 95 ? 'It is fully charged' : `It is ${Math.round(horse.fed)}% charged`}`, 'exp');
    return 'ok';
  }
  let warned = 0; // (the last hunger warning given: 1 getting hungry, 2 too hungry to gallop)

  const near = (item) => { const p = getPos(); return !!horse && (!item || horse.item === item) && Math.hypot(horse.x - p.x, horse.z - p.z) < (horse.reach || MOUNT_REACH); };
  // Get on beside your mount, off once it is on the ground; in the air it lands first
  const fallen = () => { if (!horse?.down) return false; say(`Your ${horse.a.name.toLowerCase()} has fallen. Only a Emberwing Feather can bring it back now`, 'hurt'); return true; };
  function ride(want = null) {
    if (fallen()) return 'no';
    if (riding) {
      if (flying) { startLanding(); return 'landing'; }
      dismount(); return 'off';
    }
    const item = ownedItem(want || horse?.item);
    if (!item) return 'none'; // (world.js then points the way to the nearest Farm Stand)
    // a companion close by: it becomes your mount (the one you rode stays out as a companion)
    const pal = pack[inPack(item)], p0 = getPos();
    if (pal && !pal.leave && Math.hypot(pal.x - p0.x, pal.z - p0.z) < (pal.reach || MOUNT_REACH)) { call(item); horse.come = false; }
    if (!near(item)) { say(`Your ${ITEMS[item].name.toLowerCase()} is not here. Press ${onOffKey()} to call it`, 'note'); return 'far'; }
    const why = canRide();
    if (why) { say(why, 'note'); return 'no'; }
    // a hungry mount is fed first (if you carry something it eats); press again and you get on
    if (!horse.beast && hungry() && foodFor()) { feed(); return 'fed'; }
    mount();
    return 'on';
  }
  // "Call it to me" in the Pets, mounts & ships window: that mount comes to you. It never puts you on its back
  function callFor(want = null) {
    if (fallen()) return 'no';
    if (riding) { say(flying ? `You are flying on it: press ${onOffKey()} to land` : `You are on it. ${onOffKey()} gets you off`, 'note'); return 'riding'; }
    const item = ownedItem(want || horse?.item);
    if (!item) return 'none';
    if (near(item)) { say(`Your ${ITEMS[item].name.toLowerCase()} is right here. Press ${onOffKey()} to get on`, 'note'); return 'here'; }
    call(item);
    return 'called';
  }
  // The Mount key, the same for every mount: on its back, off (in the air, it lands first); beside
  // your chosen mount, on; anywhere else, your chosen mount comes to you. (Tapping a mount on a phone
  // passes that one.) Chosen = the one picked in the Pets, mounts & ships window, else the one out,
  // else the first you own.
  const chosen = () => ownedItem(game.character.chosenMount || horse?.item);
  function press(want = null) {
    if (riding) return ride();
    const item = want ? ownedItem(want) : chosen();
    if (!item) return 'none'; // (world.js then points the way to the nearest Farm Stand)
    return near(item) ? ride(item) : callFor(item);
  }
  function startLanding() {
    if (!riding || !flying) return false;
    if (!landing) say(`Your ${horse.a.name.toLowerCase()} glides down to land…`, 'note');
    landing = true;
    return true;
  }
  function call(item) {
    const p = getPos(), h = getHeading();
    const beast = MOUNTS[ITEMS[item].mount]?.beast;
    // the one you rode until now stays out with you as a companion; one of your companions called to
    // be ridden comes as it is (it is already beside you)
    let kept = null;
    if (horse && horse.item !== item) { kept = toPack(horse) ? horse : null; if (!kept) { endBreath(); scene.remove(horse.root); } horse = null; }
    const at = inPack(item);
    if (at >= 0) { horse = pack.splice(at, 1)[0]; horse.goal = null; horse.leave = null; }
    if (kept) say(`Your ${kept.a.name.toLowerCase()} stays with you as a companion`, 'note');
    if (!horse || horse.item !== item || Math.hypot(horse.x - p.x, horse.z - p.z) > 150) {
      const from = beast ? 90 : COME_FROM; // (a dragon comes down out of the sky)
      const x = p.x - Math.sin(h) * from, z = p.z - Math.cos(h) * from;
      make(item, x, z, h);
      if (beast) horse.air = 45;
    }
    horse.come = true; horse.leave = null;
    horse.pet.at = null; // (it is with you now, not at home or on your land)
    say(beast ? `You call, and your ${horse.a.name.toLowerCase()} answers from the sky. Press ${onOffKey()} again beside it to climb on` : `You whistle. Your ${horse.a.name.toLowerCase()} trots over. Press ${onOffKey()} again beside it to get on`, 'note');
  }
  function mount() {
    if (!horse) return;
    riding = true;
    horse.come = false;
    flying = false; landing = false;
    say(horse.beast ? `You climb onto your ${horse.a.name.toLowerCase()}. ${keyOf('flyup')} to take off; it flies where you look (look down to go down, up to climb). Hold the left mouse button to breathe at the dot. ${onOffKey()} lands, and again gets you off` : `You climb into the saddle. Run to ${horse.id === 'donkey' ? 'trot' : 'gallop'}; ${onOffKey()} gets you off`, 'exp');
  }
  function dismount(quiet = false) {
    if (!riding) return;
    riding = false; flying = false; landing = false;
    remember();
    if (horse.beast) { horse.goal = null; endBreath(); }
    if (!quiet) say(`You get off your ${horse.a.name.toLowerCase()}. ${horse.pet.order === 'fight' ? 'It stays by your side and fights for you' : horse.pet.order === 'follow' ? 'It follows you' : 'It waits here for you'}`, 'note');
  }
  // The realm's keepers (Admin Board) send a pet to you, or home: it comes now (unless you are on
  // it), or it leaves the world (still yours: it comes when called). Not while you fly on it.
  function come(item) {
    if (!game.has(item)) return 'none';
    if (inPack(item) >= 0) { const o = pack[inPack(item)], p = getPos(); o.x = p.x + 5; o.z = p.z + 5; o.leave = null; return 'called'; }
    if (riding && horse?.item === item) return 'riding';
    if (horse?.down) return 'down';
    if (riding) dismount(true);
    call(item);
    return 'called';
  }
  const flyingOn = (item) => !!(riding && flying && (!item || horse?.item === item));
  function putAway(item) {
    if (flyingOn(item)) return 'flying';
    if (item && inPack(item) >= 0) { drop(pack.splice(inPack(item), 1)[0]); remember(); return 'ok'; }
    if (horse && (!item || horse.item === item)) {
      if (riding) { riding = false; flying = false; landing = false; }
      endBreath(); scene.remove(horse.root);
      horse = null;
      remember();
      return 'ok';
    }
    if (game.character.mount && (!item || game.character.mount.item === item)) { game.character.mount = null; game.touch('bag'); return 'ok'; }
    return 'none';
  }
  // a tamed animal becomes yours where it stands, and the one the Mount key calls
  function adopt(item, x, z, heading) {
    if (riding) dismount(true);
    game.character.chosenMount = item;
    if (inPack(item) >= 0) drop(pack.splice(inPack(item), 1)[0]);
    if (horse && horse.item !== item && toPack(horse)) horse = null; // (the one before stays out as a companion)
    make(item, x, z, heading);
    remember();
  }

  // ---------- companions (your pack): tamed creatures out with you besides your mount ----------
  const inPack = (item) => pack.findIndex((o) => o.item === item);
  function drop(o) { if (!o) return; endBreath(o); scene.remove(o.root); }
  // the one you rode stays out with you, if there is room and it is on its feet
  function toPack(o) {
    if (!o || o.down || o.leave || !game.has(o.item) || pack.length >= PACK_MAX || inPack(o.item) >= 0) return false;
    o.goal = null; o.come = false;
    pack.push(o);
    return true;
  }
  // "Bring along" in the Pets window: it comes to you (a dragon out of the sky) and stays with you.
  // 'ok', 'mount' (it is your mount), 'already', 'full', 'none'
  function bring(item) {
    if (!game.has(item) || ITEMS[item]?.kind !== 'mount') return 'none';
    if (horse?.item === item) return 'mount';
    if (inPack(item) >= 0) return 'already';
    if (pack.length >= PACK_MAX) return 'full';
    const rec = petOf(game.character, item);
    if (rec.hp != null && rec.hp <= 0) return 'none';
    const p = getPos(), h = getHeading(), beast = MOUNTS[ITEMS[item].mount]?.beast;
    const from = beast ? 90 : COME_FROM;
    const o = build(item, p.x - Math.sin(h) * from, p.z - Math.cos(h) * from, h);
    if (beast) o.air = 45;
    rec.at = null; // (it is with you now)
    pack.push(o);
    remember();
    return 'ok';
  }
  // sent home or to your land: off it goes, and it is gone from here
  function packLeave(item, to = null) {
    const o = pack[inPack(item)];
    if (!o) return false;
    const p = getPos();
    o.leave = { t: 7, h: to ? Math.atan2(to.x - o.x, to.z - o.z) : Math.atan2(o.x - p.x, o.z - p.z) };
    o.goal = null;
    return true;
  }
  // one companion, every frame (`slot` 1… keeps it apart from the others)
  function tickPal(o, slot, dt, t) {
    if (o.fx) tickBreath(dt, t, o);
    o.lunge = Math.max(0, (o.lunge || 0) - dt); o.claw = Math.max(0, (o.claw || 0) - dt); o.swipe = Math.max(0, (o.swipe || 0) - dt);
    let s = 0;
    if (o.leave) {
      const L = o.leave;
      L.t -= dt;
      s = o.beast ? o.m.fly * 0.6 : o.m.run * 0.8;
      o.heading += Math.atan2(Math.sin(L.h - o.heading), Math.cos(L.h - o.heading)) * Math.min(1, dt * 3);
      o.x += Math.sin(o.heading) * s * dt; o.z += Math.cos(o.heading) * s * dt;
      if (o.beast) o.air = (o.air || 0) + dt * 9;
      if (L.t <= 0) return false;
    } else s = follow(dt, o, slot);
    o.root.position.set(o.x, groundAt(o.x, o.z) + (o.beast ? o.air || 0 : 0), o.z);
    o.root.rotation.y = o.heading;
    if (o.beast) animateBeast(o.root, t, { air: o.air || 0, speed: o.air > 0.8 ? 0 : s, lunge: o.lunge, ...strikeLook(o) });
    else { o.root.rotation.x = o.lunge > 0 ? -Math.sin((o.lunge / 0.35) * Math.PI) * 0.22 : 0; animateAnimal(o.root, t, s); }
    return true;
  }
  // its mouth open, its claws up or its tail sweeping, as an attack plays out (see strike)
  const strikeLook = (o) => ({ open: !!o.fx || o.lunge > 0, swipe: o.swipe > 0 ? Math.sin((o.swipe / 0.6) * Math.PI) : 0, claw: o.claw > 0 ? Math.sin((o.claw / 0.5) * Math.PI) : 0 });

  // It fell in a fight (world.js): it lies where it fell until it is revived (rise) or lost (putAway)
  function fall() {
    if (!horse || horse.down) return;
    if (riding) dismount(true);
    endBreath();
    horse.down = 0.001; horse.come = false; horse.goal = null; horse.leave = null; horse.air = 0;
  }
  function rise() {
    if (!horse?.down) return;
    make(horse.item, horse.x, horse.z, horse.heading); // (a fresh body: the fallen one lay on its side)
    remember();
  }
  // Sent home, to your land, or set free: it goes off that way (a dragon into the sky) and is gone
  function sendOff(to = null) {
    if (!horse || horse.down || flyingOn()) return false;
    if (riding) dismount(true);
    const p = getPos();
    horse.leave = { t: 7, h: to ? Math.atan2(to.x - horse.x, to.z - horse.z) : Math.atan2(horse.x - p.x, horse.z - p.z) };
    horse.come = false; horse.goal = null;
    return true;
  }
  // a pet waiting on your land shows there when you come near (and no other pet is out)
  function showWaiting() {
    const p = getPos();
    for (const [item, r] of Object.entries(game.character.pets || {})) {
      if (r.at?.x == null || !game.has(item) || Math.hypot(r.at.x - p.x, r.at.z - p.z) > 120) continue;
      make(item, r.at.x, r.at.z, 0);
      return;
    }
  }

  // every frame; `speed` is how fast you are moving (m/s)
  function tick(dt, t, speed, airborne) {
    for (let i = pack.length - 1; i >= 0; i--) {
      // (gone off home, or no longer yours: it leaves the world)
      if (!game.has(pack[i].item) || !tickPal(pack[i], i + 1, dt, t)) { drop(pack[i]); pack.splice(i, 1); remember(); }
    }
    checkT -= dt;
    if (checkT <= 0) {
      checkT = 1;
      if (!horse) showWaiting();
      // sold it or gave it away: it is not yours any more
      else if (!game.has(horse.item)) { if (riding) riding = false; endBreath(); scene.remove(horse.root); horse = null; remember(); return; }
    }
    if (!horse) return;
    if (horse.fx) tickBreath(dt, t);
    horse.claw = Math.max(0, (horse.claw || 0) - dt); horse.swipe = Math.max(0, (horse.swipe || 0) - dt);
    if (horse.down) {
      horse.down += dt;
      horse.root.position.set(horse.x, groundAt(horse.x, horse.z), horse.z);
      if (horse.beast) animateBeast(horse.root, t, { dead: horse.down }); else lieDown(horse.root, horse.down / 0.7);
      return;
    }
    if (riding) {
      // it gets hungry as it carries you, galloping (or flying) most
      if (horse.beast && (flying || speed > 0.5)) {
        horse.fed = Math.max(0, horse.fed - (flying ? BEAST_FLY : BEAST_WALK) * dt);
        const name = horse.a.name.toLowerCase();
        if (horse.fed < HUNGRY && warned < 2) { warned = 2; say(`Your ${name} is too low on charge to fly fast. Give it drained cells, or land, tell it to stay and let it hunt for gems`, 'hurt'); }
        else if (horse.fed < 35 && warned < 1) { warned = 1; say(`Your ${name} is running low. Give it drained cells, or leave it to hunt for gems (tell it to stay)`, 'note'); }
      } else if (!horse.beast && speed > 0.5) {
        horse.fed = Math.max(0, horse.fed - (speed > horse.m.walk + 0.5 ? HUNGER_RUN : HUNGER_WALK) * dt);
        const name = horse.a.name.toLowerCase();
        if (horse.fed < HUNGRY && warned < 2) { warned = 2; say(`Your ${name} is too low on charge to ${horse.id === 'donkey' ? 'trot' : 'gallop'}. Get off and let it recharge on open ground, or give it a mount cell, hay or carrots`, 'hurt'); }
        else if (horse.fed < 35 && warned < 1) { warned = 1; say(`Your ${name} is running low. Let it recharge a while, or give it a cell`, 'note'); }
      }
      saveT -= dt;
      if (saveT <= 0) { saveT = 15; remember(); } // (where it is and how full, in case the game is closed mid-ride)
      const p = getPos();
      const turn = Math.atan2(Math.sin(getHeading() - horse.heading), Math.cos(getHeading() - horse.heading));
      const step = Math.hypot(p.x - horse.x, p.z - horse.z);
      if (step < 20) ridden += step; // (a portal jump is not riding)
      if (ridden >= 100) { ridden -= 100; game.practise('riding', 5); }
      horse.x = p.x; horse.z = p.z; horse.heading = getHeading();
      horse.root.position.set(p.x, p.y, p.z);
      horse.root.rotation.y = horse.heading;
      if (horse.beast) horse.lunge = Math.max(0, (horse.lunge || 0) - dt);
      if (horse.beast) {
        // in the air it banks, noses up and down, beats or glides from how it really moves (flightfeel.mjs)
        const pose = flying ? flightPose(horse.feel, { v: step / Math.max(dt, 1e-3), vy: horse.vyNow || 0, om: turn / Math.max(dt, 1e-3), launch: horse.launch, flare: horse.flare, t }, dt) : settlePose(horse.feel, dt);
        horse.settle = Math.max(0, (horse.settle || 0) - dt);
        animateBeast(horse.root, t, { ...strikeLook(horse), ...pose, lunge: horse.lunge, air: flying ? 6 : 0, speed: flying ? 0 : speed, dt, ridden: true, flare: flying ? horse.flare : 0, settle: horse.settle });
      }
      else animateAnimal(horse.root, t, airborne ? horse.m.walk : speed);
      return;
    }
    let s = 0;
    if (horse.come) {
      const p = getPos();
      const dx = p.x - horse.x, dz = p.z - horse.z, d = Math.hypot(dx, dz);
      const stop = horse.beast ? horse.reach - 1 : 2.4;
      if (d < stop) { horse.come = false; horse.air = 0; remember(); }
      else {
        horse.heading = Math.atan2(dx, dz);
        if (horse.beast) {
          // gliding down out of the sky to land beside you
          s = Math.min(horse.m.fly * 0.6, d * 0.8 + 2);
          horse.air = Math.max(0, Math.min(horse.air, (d - stop) * 0.5));
        } else s = Math.min(d > 8 ? horse.m.run * 0.6 : horse.m.walk * 0.6, d);
        horse.x += Math.sin(horse.heading) * s * dt; horse.z += Math.cos(horse.heading) * s * dt;
      }
    }
    if (horse.leave) {
      // on its way home: off it goes, and it is gone from here
      const L = horse.leave;
      L.t -= dt;
      s = horse.beast ? horse.m.fly * 0.6 : horse.m.run * 0.8;
      horse.heading += Math.atan2(Math.sin(L.h - horse.heading), Math.cos(L.h - horse.heading)) * Math.min(1, dt * 3);
      horse.x += Math.sin(horse.heading) * s * dt; horse.z += Math.cos(horse.heading) * s * dt;
      if (horse.beast) horse.air = (horse.air || 0) + dt * 9;
      if (L.t <= 0) { scene.remove(horse.root); horse = null; remember(); return; }
    } else if (!horse.come && (horse.goal || (horse.pet.order !== 'stay' && !horse.pet.at))) s = follow(dt, horse, 0);
    else if (horse.beast && !horse.come) horse.air = Math.max(0, (horse.air || 0) - dt * 8); // (told to stay: it settles on the ground)
    horse.lunge = Math.max(0, (horse.lunge || 0) - dt);
    // left to itself (standing, not called, not after anything): a horse, donkey or camel on grass grazes
    horse.idle = s < 0.05 && !horse.come && !horse.goal ? (horse.idle || 0) + dt : 0;
    let graze = false;
    if (!horse.beast && horse.idle > GRAZE_AFTER && horse.fed < 100) {
      if (!((horse.grassT -= dt) > 0)) { horse.grassT = 2; horse.grass = grassAt(horse.x, horse.z, horse.id); }
      if (horse.grass) { graze = true; horse.fed = Math.min(100, horse.fed + GRAZE_FILL * dt); }
    }
    horse.grazing = graze;
    if (horse.fed > 50) warned = 0; // (fed again, by grazing or a hunt: it may warn again later)
    if (horse.eatT > 0) horse.eatT -= dt; // (a dragon or wyvern eating what it caught)
    const mine = game.character.mount;
    if ((graze || horse.eatT > 0) && mine?.item === horse.item) mine.fed = Math.round(horse.fed); // (the Pets window shows it filling)
    saveT -= dt;
    if (saveT <= 0) { saveT = 15; if (s > 0 || graze) remember(); }
    if (horse.beast) {
      horse.root.position.set(horse.x, groundAt(horse.x, horse.z) + (horse.air || 0), horse.z);
      horse.root.rotation.y = horse.heading;
      const look = strikeLook(horse);
      animateBeast(horse.root, t, { air: horse.air || 0, speed: horse.air > 0.8 ? 0 : s, ...look, open: look.open || (horse.eatT > 0 && Math.sin(t * 9) > 0), lunge: horse.lunge });
      return;
    }
    horse.root.position.set(horse.x, groundAt(horse.x, horse.z), horse.z);
    horse.root.rotation.y = horse.heading;
    horse.root.rotation.x = horse.lunge > 0 ? -Math.sin((horse.lunge / 0.35) * Math.PI) * 0.22 : 0; // (it rears to kick)
    animateAnimal(horse.root, t, s, graze);
  }

  // Your pet off its back: it keeps near you, or goes after the foe world.js gives it (`goal`).
  // A dragon walks close by and takes to the air to catch up or to reach a foe far off; a horse runs.
  // A companion (`slot` 1…) keeps its own place behind you and off to one side, so they don't stand
  // on each other.
  function follow(dt, horse, slot = 0) {
    const p = getPos(), h = getHeading(), B = horse.beast;
    if (!horse.goal?.hunt && Math.hypot(p.x - horse.x, p.z - horse.z) > (B ? 250 : 120)) {
      // left far behind: it catches you up (a dragon through the sky)
      const back = B ? 60 : 25;
      horse.x = p.x - Math.sin(h) * back; horse.z = p.z - Math.cos(h) * back;
      if (B) horse.air = Math.max(horse.air || 0, 30);
    }
    const g = horse.goal;
    let gx = g ? g.x : p.x, gz = g ? g.z : p.z, stop = g ? g.r : B ? horse.reach + 3 : 3.5;
    if (!g && slot > 0) {
      const a = h + Math.PI + (slot % 2 ? 0.8 : -0.8), r = (B ? horse.reach + 3 : 3) + slot * (B ? 4 : 2);
      gx = p.x + Math.sin(a) * r; gz = p.z + Math.cos(a) * r; stop = 2;
    }
    const dx = gx - horse.x, dz = gz - horse.z, d = Math.hypot(dx, dz);
    const wantAir = !B ? 0 : g ? (g.air ?? (d > stop + 25 ? 10 : 0)) : d > 35 ? 14 : 0;
    horse.air = Math.max(0, (horse.air || 0) + (wantAir - (horse.air || 0)) * Math.min(1, dt * 1.5));
    const want = Math.atan2(dx, dz);
    const turn = Math.atan2(Math.sin(want - horse.heading), Math.cos(want - horse.heading));
    let s = 0;
    if (d > stop) {
      s = horse.air > 3 ? Math.min(horse.m.fly * 0.85, (d - stop) * 1.2 + 4) : Math.min(horse.m.run, (d - stop) * 1.5 + 1);
      horse.heading += turn * Math.min(1, dt * 4);
      const nx = horse.x + Math.sin(horse.heading) * s * dt, nz = horse.z + Math.cos(horse.heading) * s * dt;
      if (inTower(nx, nz)) s = 0; // (no animal may enter the Tower of Ascent: it waits at the door)
      else { horse.x = nx; horse.z = nz; }
    } else if (g || (slot === 0 && d > 1)) horse.heading += turn * Math.min(1, dt * (g ? 4 : 1.5)); // (it faces its foe, or you)
    else if (slot > 0) horse.heading += Math.atan2(Math.sin(h - horse.heading), Math.cos(h - horse.heading)) * Math.min(1, dt * 1.5); // (or the way you face)
    return s;
  }
  // its breath, from its jaws towards `to` ({ x, y, z }), for a moment; a Peak Wyvern has none and
  // bites, and a horse, donkey or camel rears and kicks
  function breathe(to, secs = 1.2, o = horse) {
    if (!o) return false;
    o.lunge = 0.35;
    const kind = o.beast && BEASTS[o.id].breath;
    if (!kind) return false;
    endBreath(o);
    const big = BEASTS[o.id].shape === 'dragon';
    o.fx = { g: makeBreath(kind, big ? 19 : 13, big ? 3 : 2), t: secs, to };
    scene.add(o.fx.g);
    return true;
  }
  // One of its attacks, for you to see (world.js deals the damage): 'breath' (towards `to`), 'bite',
  // 'claws' or 'tail'. `i`: 0 your mount, 1… a companion.
  function strike(how, to, i = 0) {
    const o = i === 0 ? horse : pack[i - 1];
    if (!o?.beast) { if (o) o.lunge = 0.35; return !!o; } // (a horse rears and kicks)
    if (how === 'breath') return breathe(to, 1.2, o);
    if (how === 'tail') o.swipe = 0.6;
    else if (how === 'claws') { o.claw = 0.5; o.lunge = 0.2; }
    else o.lunge = 0.35;
    return true;
  }
  // Breath for as long as you hold the button (call every frame while held): towards `to`, reaching
  // `far` metres from its jaws. It stops the moment you let go (stopBreath), not a second later.
  function breatheHold(to, far) {
    if (!horse?.beast) return false;
    const kind = BEASTS[horse.id].breath;
    if (!kind) return false;
    if (!horse.fx?.hold) {
      endBreath();
      const big = BEASTS[horse.id].shape === 'dragon';
      const len = big ? 19 : 13;
      horse.fx = { g: makeBreath(kind, len, big ? 3 : 2), t: 0.2, to, hold: true, len };
      scene.add(horse.fx.g);
    }
    horse.fx.t = 0.2; // (a frame or two missed doesn't put it out; letting go does)
    horse.fx.to = to;
    horse.fx.far = far;
    return true;
  }
  // where its jaws are now (for aiming)
  function mouth() {
    if (!horse?.beast) return null;
    horse.root.updateMatrixWorld(true);
    return horse.root.userData.beast.mouth.getWorldPosition(new THREE.Vector3());
  }
  function endBreath(horse = horse0()) { if (!horse?.fx) return; scene.remove(horse.fx.g); horse.fx.g.userData.dispose(); horse.fx = null; }
  function tickBreath(dt, t, horse = horse0()) {
    const f = horse.fx;
    f.t -= dt;
    if (f.t <= 0) { endBreath(horse); return; }
    horse.root.updateMatrixWorld(true);
    horse.root.userData.beast.mouth.getWorldPosition(mouthAt);
    f.g.position.copy(mouthAt);
    const to = typeof f.to === 'function' ? f.to() : f.to;
    f.g.lookAt(to.x, to.y, to.z);
    // a held breath stretches to what it hits (it never goes through the ground)
    if (f.hold) f.g.scale.set(1, 1, Math.max(0.3, Math.min(f.far ?? f.len, Math.hypot(to.x - mouthAt.x, to.y - mouthAt.y, to.z - mouthAt.z)) / f.len));
    f.g.userData.tick(t);
  }

  const horse0 = () => horse;
  // bring back the mount you left out last time, and the companions that were with you
  function restore() {
    const s = game.character.mount;
    if (s && game.has(s.item) && Number.isFinite(s.x) && !game.character.pets?.[s.item]?.at) make(s.item, s.x, s.z, 0);
    const p = getPos();
    for (const q of Array.isArray(game.character.pack) ? game.character.pack : []) {
      const item = q?.item;
      if (!item || ITEMS[item]?.kind !== 'mount' || !game.has(item) || item === horse?.item || inPack(item) >= 0 || pack.length >= PACK_MAX) continue;
      const rec = game.character.pets?.[item];
      if (rec?.at || (rec?.hp != null && rec.hp <= 0)) continue;
      const a = Math.random() * Math.PI * 2;
      pack.push(build(item, p.x + Math.sin(a) * 8, p.z + Math.cos(a) * 8, 0));
    }
  }

  // Flying (on a dragon or wyvern): Space climbs, and takes off from the ground; Shift (or Fly down)
  // dives; the Land key glides it down on its own. `lift` is how fast it climbs or sinks from where you
  // look (m/s, from world.js). It lands when it reaches the ground while diving or landing (not on
  // water: `canLand`). Gives the rider's new height.
  let wetSaid = 0;
  function fly(dt, up, down, ground, y, lift = 0, canLand = true) {
    if (!riding || !horse.beast) return y;
    if (up && !flying) {
      // a leap: it springs up off its legs, then beats hard for a moment to climb away
      flying = true; landing = false; horse.vy = LAUNCH_VY; horse.launch = LAUNCH_S; horse.flare = 0; horse.feel = {};
      say(`Your ${horse.a.name.toLowerCase()} spreads its wings and leaps into the sky!`, 'exp');
    }
    if (!flying) return ground;
    if (up) landing = false;
    horse.launch = Math.max(0, (horse.launch || 0) - dt);
    const descend = down || landing;
    const want = horse.launch > 0 ? 24 : up ? 18 : down ? -22 : landing ? -14 : 0;
    horse.vy = (horse.vy || 0) + (want - (horse.vy || 0)) * Math.min(1, dt * 3);
    let v = horse.vy + (landing ? Math.min(0, lift) : lift);
    // the flare: coming down to land, the nearer the ground the slower it sinks, so it touches down softly
    const flare = descend && canLand ? flareAt(y - ground) : 0;
    if (flare > 0) v = Math.max(v, flareSink(y - ground));
    horse.flare = (horse.flare || 0) + (flare - (horse.flare || 0)) * Math.min(1, dt * 6);
    let ny = Math.min(ground + 600, y + v * dt);
    horse.vyNow = (ny - y) / Math.max(dt, 1e-3);
    if (descend && canLand && ny <= ground + 0.4) {
      ny = ground; flying = false; landing = false; horse.vy = 0; horse.flare = 0; horse.launch = 0; horse.settle = 0.6;
      say(`You land. ${onOffKey()} gets you off`, 'note');
    } else if (descend && canLand) ny = Math.max(ny, ground);
    else if (ny < ground + 2) {
      // rising land (a slope, a crater's rim) just lifts it up, so it keeps flying over the mountains;
      // over water it hovers over the waves
      ny = Math.min(ground + 2, Math.max(ny, ground) + dt * 30);
      if (horse.vy < 0) horse.vy = 0;
      if (descend && !canLand && performance.now() - wetSaid > 4000) { wetSaid = performance.now(); say('It can\'t land on water. Fly over land first', 'note'); }
    }
    return ny;
  }

  const fighter = () => (horse && !horse.down && !horse.leave && game.has(horse.item) ? {
    i: 0, item: horse.item, id: horse.id, beast: !!horse.beast, pet: horse.pet, x: horse.x, z: horse.z, y: horse.root.position.y, air: riding ? (flying ? 6 : 0) : horse.air || 0, heading: horse.heading, riding,
    name: horse.a.name, len: (horse.beast ? BEASTS[horse.id].len : ANIMALS[horse.id].len) * horse.k, breath: (horse.beast && BEASTS[horse.id].breath) || null, reach: horse.reach,
  } : null);
  // your companions (not your mount), for world.js to fight with: the same as fighter(), `i` 1…
  const pals = () => pack.map((o, k) => (o.leave || !game.has(o.item) ? null : {
    i: k + 1, item: o.item, id: o.id, beast: !!o.beast, pet: o.pet, x: o.x, z: o.z, y: o.root.position.y, air: o.air || 0, heading: o.heading, riding: false,
    name: o.a.name, len: (o.beast ? BEASTS[o.id].len : ANIMALS[o.id].len) * o.k, breath: (o.beast && BEASTS[o.id].breath) || null, reach: o.reach,
  })).filter(Boolean);
  return {
    press, chosen, ride, callFor, startLanding, adopt, tick, restore, dismount, fly, come, putAway, flyingOn, fall, rise, sendOff, feed,
    bring, packLeave, pals, strike,
    // the items of the companions out with you
    pack: () => pack.filter((o) => !o.leave).map((o) => o.item),
    // your companions, for players close by to see
    packSeen: () => pack.map((o) => ({ k: o.beast ? o.id : `m:${o.id}`, x: o.x, y: o.root.position.y, z: o.z, h: o.heading, air: o.air || 0, s: o.beast ? 0 : o.k })),
    setPalGoal(i, g) { const o = pack[i - 1]; if (o && !o.leave) o.goal = g; },
    eats: (id) => eatsNow().includes(id),
    get down() { return horse?.down || 0; },
    // its pace again, after a level or a new skill
    refresh() { if (horse) horse.m = paced(horse.id, petStats(horse.item, horse.pet).speed); },
    get riding() { return riding; },
    get flying() { return riding && flying; },
    get landing() { return riding && flying && landing; },
    // 0..1, how far into its landing flare it is (it slows down for the touch-down)
    get flare() { return riding && flying ? horse.flare || 0 : 0; },
    // how its body is tilted and lifted under you right now, so you tilt with it in the saddle:
    // pitch and bank (rad), the height of the point it tilts about and how far it bobs (m, above its feet)
    tilt() {
      if (!riding || !horse.beast) return null;
      const B = horse.root.userData.beast, k = horse.root.scale.y;
      return { pitch: B.beast.rotation.x, bank: B.beast.rotation.z, pivot: B.y0 * k, bob: (B.beast.position.y - B.y0) * k };
    },
    // a dragon or wyvern (it flies)
    flyer: () => !!(riding && horse.beast),
    // how much faster than on foot: walking and running
    // (a hungry horse won't gallop: it trots, a little faster than it walks)
    pace: (running, walk, run) => (riding ? (flying ? (horse.fed < HUNGRY ? BEAST_SLOW : 1) * (running ? horse.m.fly / run : horse.m.fly / walk) : running ? (!horse.beast && horse.fed < HUNGRY ? horse.m.walk * 1.4 : horse.m.run) / run : horse.m.walk / walk) : 1),
    jump: () => (riding ? horse.m.jump : null),
    saddle: () => (riding ? horse.saddle : 0),
    animal: () => horse?.root || null, // (its body, for seatRider)
    camFrame: () => (riding ? horse.cam : null), // (the room its body takes, which the camera keeps out of)
    seatZ: () => (riding ? horse.seatZ : 0),
    // the mount's legs reach out further than yours
    radius: () => (riding ? (horse.beast ? 1.5 : 0.7) : 0),
    // your horse, donkey or camel (ridden or waiting), for players close by to see
    seen: () => (horse && !horse.beast && game.has(horse.item) ? { k: `m:${horse.id}`, x: horse.x, y: horse.root.position.y, z: horse.z, h: horse.heading, air: 0, s: horse.k } : null),
    mount: () => (horse ? { item: horse.item, id: horse.id, x: horse.x, z: horse.z, riding, coming: horse.come, fed: Math.round(horse.fed), doing: horse.down || riding ? null : horse.eatT > 0 ? 'eating' : horse.grazing ? 'grazing' : horse.goal?.hunt ? 'hunting' : null } : null),
    // a dragon or wyvern left to itself (told to stay, or waiting on your land) and hungry enough to hunt
    prowl: () => (horse?.beast && !riding && !horse.down && !horse.leave && !horse.come && horse.fed < HUNT_BELOW && (horse.pet.order === 'stay' || horse.pet.at?.x != null) ? fighter() : null),
    // it has caught something and eats it where it lies (it fills by `n`)
    eat(n) { if (!horse) return; horse.fed = Math.min(100, horse.fed + n); horse.eatT = EAT_SECS; horse.goal = null; remember(); },
    get eating() { return horse?.eatT > 0; },
    // your dragon or wyvern, ridden or at your side (for world.js: what it fights, and what others see)
    companion: () => (horse?.beast ? fighter() : null),
    // any pet that is out and on its feet (a horse too): where it is, how far it reaches, its record
    fighter,
    setGoal(g) { if (horse && !horse.leave) { horse.goal = g; if (g) horse.come = false; } }, // (a foe to fight comes before coming to you)
    breathe, // (to, secs)
    breatheHold, mouth, // (to, far)
    stopBreath: () => endBreath(),
    lunge() { if (horse?.beast) horse.lunge = 0.35; },
    clear() { if (horse) { endBreath(); scene.remove(horse.root); } for (const o of pack) drop(o); pack.length = 0; horse = null; riding = false; flying = false; landing = false; },
  };
}

// The room a mount's body takes, in the space of `obj` (its body, which turns, tilts and is scaled
// with it), over each of its `poses`, a little padded: the camera is kept out of it while you ride
// (world.js, camfit.mjs outOfMount). Measured once, when the mount is made.
export function camBox(obj, poses = [null]) {
  const box = new THREE.Box3(), bb = new THREE.Box3(), inv = new THREE.Matrix4(), rel = new THREE.Matrix4();
  for (const pose of poses) {
    pose?.();
    obj.updateMatrixWorld(true);
    inv.copy(obj.matrixWorld).invert();
    obj.traverse((m) => {
      if (!m.isMesh || !m.geometry?.attributes.position) return;
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      box.union(bb.copy(m.geometry.boundingBox).applyMatrix4(rel.multiplyMatrices(inv, m.matrixWorld)));
    });
  }
  box.expandByVector(box.getSize(new THREE.Vector3()).multiplyScalar(0.03));
  return { obj, lo: box.min.toArray(), hi: box.max.toArray() };
}

// A horse, donkey or camel with a saddle and a blanket on its back (on the moving body, so they rise
// and fall with the gait). Gives the animal, the saddle's height and how far forward its seat is
// (unscaled). Also used to draw other players' mounts (others.js).
export function saddledAnimal(id, nature = null) {
  const root = buildAnimal(nature ? tintAll(ANIMALS[id], nature, ['coat', 'belly', 'face']) : ANIMALS[id]);
  const p = root.userData.beast;
  // (what grows on its back, humps or a pack-shell, and its wing fins are left out of the measure: the
  // saddle sits between them)
  const aside = [p.back, ...(p.wingfins || [])].filter(Boolean);
  for (const o of aside) p.body.remove(o);
  root.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(p.body);
  for (const o of aside) p.body.add(o);
  const by = p.body.position.y;
  const top = bb.max.y - by, W = (bb.max.x - bb.min.x) / 2, len = bb.max.z - bb.min.z;
  const sz = len * 0.04; // a little in front of the middle of the back
  const leather = new THREE.MeshStandardMaterial({ color: '#5a3018', roughness: 0.6 });
  const blanket = new THREE.MeshStandardMaterial({ color: id === 'camel' ? '#8a2a3a' : '#2a4a7a', roughness: 0.95 });
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; p.body.add(o); return o; };
  const cloth = add(new THREE.CylinderGeometry(W * 1.06, W * 1.06, len * 0.3, 18, 1, true, -Math.PI * 0.62, Math.PI * 1.24), blanket, 0, top - W * 1.06 + 0.02, sz);
  cloth.rotation.x = Math.PI / 2; cloth.material.side = THREE.DoubleSide;
  add(new THREE.BoxGeometry(W * 0.95, 0.09, len * 0.2), leather, 0, top + 0.05, sz);
  add(new THREE.BoxGeometry(W * 0.7, 0.14, 0.07), leather, 0, top + 0.1, sz + len * 0.1);  // the pommel
  add(new THREE.BoxGeometry(W * 0.8, 0.12, 0.07), leather, 0, top + 0.09, sz - len * 0.1); // the cantle
  // the stirrups, each on a leather strap from the saddle (seatRider hangs them where the rider's feet are)
  const stirrups = [];
  for (const s of [-1, 1]) {
    const strap = add(new THREE.BoxGeometry(0.03, 1, 0.05), leather, s * W * 0.98, top * 0.7, sz);
    strap.scale.y = top * 0.55;
    const ring = add(new THREE.TorusGeometry(0.06, 0.012, 6, 12), new THREE.MeshStandardMaterial({ color: '#9a9a9a', metalness: 0.8, roughness: 0.3 }), s * W * 1.02, top * 0.42, sz);
    ring.rotation.y = Math.PI / 2;
    stirrups.push({ side: s, strap, ring });
  }
  const saddle = by + top + 0.1;
  // the shape of its barrel (an oval along its length, on the moving body), for the rider's legs to go round
  root.userData.seat = {
    stirrups, top, sz, W, Hh: (bb.max.y - bb.min.y) / 2,
    cx: (bb.min.x + bb.max.x) / 2 - p.body.position.x, cy: (bb.min.y + bb.max.y) / 2 - by,
    z0: bb.min.z - p.body.position.z, z1: bb.max.z - p.body.position.z,
  };
  return { root, saddle, seatZ: sz };
}

// The rider's pose: sitting astride, knees bent round the Galemane's sides, hands forward on the reins.
// This is the plain pose (on a dragon, or before the legs are fitted to a horse: see seatRider).
// The rest values of what it turns are kept on each leg (leg.ride); the walk puts them back
// (walkCycle in model.js), so the legs are straight again as soon as you get off.
export function poseRide(rig, legs = null) {
  if (!rig.legs || !rig.arms) return;
  rig.legs.forEach((leg, i) => {
    leg.ride ??= { y: leg.hip.rotation.y, z: leg.hip.rotation.z, az: leg.ankle ? leg.ankle.rotation.z : 0 };
    const f = legs?.[i];
    if (f) {
      leg.hip.rotation.set(f[0], f[1], f[2]);
      leg.knee.rotation.x = f[3];
    } else {
      leg.hip.rotation.x = -0.8;
      leg.hip.rotation.z = (i === 0 ? -1 : 1) * 0.38;
      leg.knee.rotation.x = 1.05;
    }
    // the foot flat in the stirrup, toes forward
    if (leg.ankle) {
      leg.ankle0 ??= leg.ankle.rotation.x;
      leg.ankle.rotation.x = leg.ankle0 - (leg.hip.rotation.x + leg.knee.rotation.x) * 0.85;
      leg.ankle.rotation.z = leg.ride.az - leg.hip.rotation.z * 0.8;
    }
  });
  // upright, hands low and forward over the pommel, holding the reins
  for (const arm of rig.arms) { arm.shoulder.rotation.x = -0.2; if (arm.elbow) arm.elbow.rotation.x = -1.2; }
}

// Sitting properly on a saddled horse, donkey or camel (`mount` = its root, from saddledAnimal): each leg
// goes over the saddle and down the animal's side, knee against the saddle flap, foot in the stirrup
// low on its flank. Bodies differ (a dwarf's short legs, a giant's long ones, other leg shapes), so the
// legs are fitted to this rider on this animal the first time, by trying small turns of the hip and knee
// until the foot is as low as it reaches and no part of the leg goes into the animal; the fit is kept
// (on the rig) and the stirrups are hung where the feet are. Call after the body is placed in the saddle.
export function seatRider(body, mount) {
  const rig = body.userData.rig;
  const seat = mount?.userData.seat;
  if (!rig?.legs || !rig.arms || !seat || !rig.legs.every((l) => l.knee)) { if (rig) poseRide(rig); return; }
  const key = `${mount.uuid}:${mount.scale.x.toFixed(3)}`;
  if (rig.rideFit?.key !== key) {
    // (only once the body is really on its back: the moment you get on, it may not be under you yet)
    mount.updateMatrixWorld(true);
    body.updateMatrixWorld(true);
    const h = mount.userData.beast.body.worldToLocal(rig.legs[0].hip.getWorldPosition(_v));
    if (Math.abs(h.x - seat.cx) > seat.W || h.z < seat.z0 || h.z > seat.z1 || h.y < seat.cy) { poseRide(rig); return; }
    rig.rideFit = { key, legs: fitLegs(body, rig, mount, seat) };
  }
  poseRide(rig, rig.rideFit.legs);
}

const _v = new THREE.Vector3(), _w = new THREE.Vector3();
function fitLegs(body, rig, mount, seat) {
  const B = mount.userData.beast.body;
  mount.updateMatrixWorld(true);
  body.updateMatrixWorld(true);
  const { W, Hh, cx, cy, z0, z1, sz } = seat;
  // where a point of the leg is, in the animal's body (its own size, before scaling to the rider)
  const at = (o, y = 0) => B.worldToLocal(o.localToWorld(_v.set(0, y, 0)));
  // how far inside the animal's barrel a point is (0 when outside it)
  const inside = (p) => {
    if (p.z < z0 || p.z > z1) return 0;
    const r = Math.hypot((p.x - cx) / W, (p.y - cy) / Hh);
    return Math.max(0, 1.1 - r);
  };
  const out = [];
  rig.legs.forEach((leg, i) => {
    const hipAt = at(leg.hip).clone();
    const side = Math.sign(hipAt.x - cx) || (i === 0 ? -1 : 1);
    const footY = cy - Hh * 0.5; // the stirrup hangs low on its flank...
    const footZ = sz + (z1 - z0) * 0.02; // ...just under the seat
    const foot = () => (leg.ankle ? at(leg.ankle) : at(leg.knee, -(leg.shinLen || 0.4)));
    const cost = () => {
      leg.hip.updateMatrixWorld(true);
      let c = 0;
      const k = at(leg.knee).clone();
      for (const t of [0.35, 0.7]) c += inside(_w.copy(hipAt).lerp(k, t)) ** 2 * 60;
      c += inside(k) ** 2 * 60;
      const f = foot().clone();
      for (const t of [0.5]) c += inside(_w.copy(k).lerp(f, t)) ** 2 * 60;
      c += inside(f) ** 2 * 60;
      c += ((f.y - footY) / Hh) ** 2 + ((f.z - footZ) / Hh) ** 2 * 0.6;
      c += ((f.x - cx) * side / W - 1.25) ** 2 * 0.15; // the foot just out from its side
      c += ((k.z - hipAt.z) / Hh) ** 2 * 0.05; // the knee not far forward or back
      c += leg.hip.rotation.y ** 2 * 0.25; // (toes forward, not turned out)
      return c;
    };
    // start from the plain pose, then improve it
    const q = [-0.8, 0, (i === 0 ? -1 : 1) * 0.38, 1.05];
    const lo = [-1.6, -0.6, -1.3, 0], hi = [0.4, 0.6, 1.3, 2.2];
    const apply = () => { leg.hip.rotation.set(q[0], q[1], q[2]); leg.knee.rotation.x = q[3]; };
    apply();
    let best = cost(), step = 0.25;
    for (let round = 0; round < 120 && step > 0.004; round++) {
      let better = false;
      for (let j = 0; j < 4; j++) {
        for (const d of [step, -step]) {
          const was = q[j];
          q[j] = Math.min(hi[j], Math.max(lo[j], was + d));
          apply();
          const c = cost();
          if (c < best - 1e-7) { best = c; better = true; break; }
          q[j] = was;
          apply();
        }
      }
      if (!better) step *= 0.6;
    }
    out.push(q.slice());
    // hang the stirrup on this side where the foot is
    const st = seat.stirrups.find((s) => s.side === side);
    if (st) {
      leg.hip.updateMatrixWorld(true);
      const f = foot();
      st.ring.position.set(f.x, f.y - 0.03, f.z);
      const topY = seat.top + 0.02;
      st.strap.scale.y = Math.max(0.05, topY - f.y);
      st.strap.position.set(f.x - side * 0.01, (topY + f.y) / 2, f.z);
    }
  });
  return out;
}
