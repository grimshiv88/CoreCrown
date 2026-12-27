// Other players close by: drawn with their own body, colours and gear, walking smoothly between
// the spots their games report (see data/presence.mjs), with their username above their head.
// Their tamed dragon or wyvern (ridden, or at their side), their horse, donkey or camel (ridden,
// or waiting where they left it) and their hatchling show too, and the other tamed creatures out with
// them as companions; so do their dragons' attacks (breath, bite, claws, tail).
import * as THREE from 'three';
import { buildCharacter, animateCharacter } from '../characters/model.js';
import { poseSwim, endSwim } from '../characters/moves.js';
import { GUARD_RAISE, GUARD_DROP, FLINCH_TIME, poseGuard, endGuard, guardOf, poseFlinch } from '../characters/fightmotion.js';
import { wearGear } from '../characters/gear.js';
import { ITEMS } from '../data/items.mjs';
import { TITLES } from '../data/titles.mjs';
import { bodySig, GONE_MS } from '../data/presence.mjs';
import { BEASTS } from '../data/beasts.mjs';
import { buildBeast, animateBeast, makeBreath } from './beasts.js';
import { animateAnimal } from './animalbody.js';
import { saddledAnimal, poseRide, seatRider } from './riding.js';
import { MOUNTS } from '../data/mounts.mjs';
import { BOATS } from '../data/boats.mjs';
import { buildBoat, poseBoat } from './boats.js';

// a player's dragon, wyvern, hatchling ('h:<kind>'), saddled Galemane, Packling or Dunestrider ('m:<kind>') or the
// boat they sail ('b:<kind>'), drawn like the real thing
function makePet(k) {
  if (k.startsWith('b:')) return BOATS[k.slice(2)] ? { k, root: buildBoat(k.slice(2)), boat: true } : null;
  if (k.startsWith('m:')) {
    const id = k.slice(2);
    if (!MOUNTS[id] || MOUNTS[id].beast) return null;
    return { k, root: saddledAnimal(id).root, steed: true };
  }
  const kind = k.replace(/^h:/, ''), def = BEASTS[kind];
  if (!def || def.king || def.shape === 'spirit') return null;
  const root = buildBeast(def);
  const hatch = k.startsWith('h:');
  return { k, root, hatch, base: hatch ? (kind.endsWith('dragon') ? 2.2 : 1.5) / def.len : 1 };
}
// a dragon's attack as it plays out (petStrike): its breath from its jaws, its mouth open, claws or tail
const strikeAt = new THREE.Vector3();
function endFx(q) { if (q?.fx) { q.fx.g.parent?.remove(q.fx.g); q.fx.g.userData.dispose(); q.fx = null; } }
function strikeLook(q, dt, t) {
  q.lunge = Math.max(0, (q.lunge || 0) - dt); q.claw = Math.max(0, (q.claw || 0) - dt); q.swipe = Math.max(0, (q.swipe || 0) - dt);
  if (q.fx) {
    q.fx.t -= dt;
    if (q.fx.t <= 0) endFx(q);
    else {
      q.root.updateMatrixWorld(true);
      q.root.userData.beast.mouth.getWorldPosition(strikeAt);
      q.fx.g.position.copy(strikeAt);
      q.fx.g.lookAt(q.fx.to.x, q.fx.to.y, q.fx.to.z);
      q.fx.g.userData.tick(t);
    }
  }
  return { open: !!q.fx || q.lunge > 0, swipe: q.swipe > 0 ? Math.sin((q.swipe / 0.6) * Math.PI) : 0, claw: q.claw > 0 ? Math.sin((q.claw / 0.5) * Math.PI) : 0 };
}
const turnTo = (a, b, k) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * k; };

const WALK = 3.4; // (the walking speed the leg swing is timed to, as in world.js)

// Their name, and under it the title they wear (data/titles.mjs) in smaller gold letters
// (`titles`: the names of the titles they wear, one line each under the name)
function nameTag(name, titles = []) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 48 + titles.length * 26;
  const g = c.getContext('2d');
  g.textAlign = 'center';
  g.lineWidth = 5; g.strokeStyle = 'rgba(0,0,0,0.85)';
  g.font = 'bold 24px Cinzel, Georgia, serif';
  g.strokeText(name, 128, 32);
  g.fillStyle = '#9fd8ff'; g.fillText(name, 128, 32);
  g.font = 'italic 600 18px Cinzel, Georgia, serif';
  g.lineWidth = 4; g.fillStyle = '#f5c84c';
  titles.forEach((t, i) => { g.strokeText(t, 128, 62 + i * 26, 250); g.fillText(t, 128, 62 + i * 26, 250); });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  s.scale.set(1.8, 0.34 * c.height / 48, 1); // (the same size of letters with or without a title)
  s.userData.nameTag = true;
  return s;
}

// The soft glow around a player in your party, so you can pick them out of a crowd or a fight. One
// texture and one material are shared by every glow (no lights: it costs next to nothing to draw).
let glowMat = null;
function partyGlow(height) {
  if (!glowMat) {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(32, 64, 4, 32, 64, 62);
    grad.addColorStop(0, 'rgba(120, 255, 190, 0.9)');
    grad.addColorStop(0.45, 'rgba(70, 230, 160, 0.45)');
    grad.addColorStop(1, 'rgba(40, 200, 140, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    glowMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.6 });
  }
  const s = new THREE.Sprite(glowMat);
  s.scale.set(height * 0.95, height * 1.3, 1);
  s.position.y = height * 0.5;
  s.userData.partyGlow = true;
  return s;
}

function makeBody(b, name) {
  const body = buildCharacter({ race: b.race, form: b.form, stage: b.stage || 0, look: b.look || {}, age: b.age });
  const worn = {};
  for (const [slot, g] of Object.entries(b.gear || {})) if (ITEMS[g.id]) worn[slot] = { ...ITEMS[g.id], plus: g.plus || 0, inl: g.inl || null, look: g.look || null };
  wearGear(body, worn);
  const titles = (b.titles || []).map((id) => TITLES[id]?.name).filter(Boolean);
  const tag = nameTag(name, titles);
  tag.position.y = (body.userData.height || 1.8) + 0.35 + titles.length * 0.1;
  body.add(tag);
  return body;
}

// the shortest way round from heading a to heading b, as a signed angle
const angleTo = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

// Each player is drawn a moment in the past (DELAY), between the two updates either side of that
// moment, so they move smoothly even though updates come in steps. With live updates (10 a second)
// that moment is a tenth of a second ago; with only the slower server checks it has to be longer.
const DELAY_LIVE = 130, DELAY_SLOW = 1300; // milliseconds (20 or 10 updates a second: two of them fit in 130 ms)
const LIVE_FRESH = 1500; // live updates this recent mean the slower server spots are not needed
const KEEP = 24; // updates kept per player
const EXTRAPOLATE = 250; // past the newest update, carry on along their path for at most this long

// hooks.pose(o, act): bends their body for an attack or spell they did (world.js knows the moves)
export function createOthers(scene, hooks = {}) {
  // account id -> { body, sig, name, snaps: [{ t, x, y, z, h }], speed, pose, heard, live, glow }
  const seen = new Map();
  const nowMs = () => performance.now();
  // the usernames of the players in your party (lower case): they glow
  let party = new Set();
  function setGlow(o) {
    const want = party.has(o.name.toLowerCase());
    if (want && !o.glow) { o.glow = partyGlow(o.body.userData.height || 1.8); o.body.add(o.glow); }
    else if (!want && o.glow) { o.body.remove(o.glow); o.glow = null; }
  }

  function dropPet(o) { if (o.pet) { endFx(o.pet); scene.remove(o.pet.root); o.pet = null; } }
  function dropMore(o) { for (const q of o.more || []) if (q) { endFx(q); scene.remove(q.root); } o.more = []; }
  function drop(id) {
    const o = seen.get(id);
    if (!o) return;
    dropPet(o); dropMore(o);
    scene.remove(o.body);
    o.body.traverse((m) => { if (m.userData.nameTag) { m.material.map.dispose(); m.material.dispose(); } });
    seen.delete(id);
  }
  function addSnap(o, x, y, z, h, t = nowMs()) {
    const last = o.snaps[o.snaps.length - 1];
    // a big jump (a portal, a fast mount): there at once rather than sliding across the land
    if (last && Math.hypot(x - last.x, z - last.z) > 30) o.snaps.length = 0;
    o.snaps.push({ t, x, y, z, h });
    if (o.snaps.length > KEEP) o.snaps.shift();
  }

  // their pet now: `pt` { k, x, y, z, h, air, s } or null, `p` where they are { x, y, z, heading, pose }
  function petTo(o, pt, p) {
    if (o.pet && o.pet.k !== pt?.k) dropPet(o);
    if (pt && !o.pet) {
      try { o.pet = makePet(pt.k); } catch (e) { console.warn('could not draw pet', pt.k, e); }
      if (o.pet) { scene.add(o.pet.root); Object.assign(o.pet, { x: pt.x, y: pt.y, z: pt.z, h: pt.h, air: pt.air || 0 }); }
    }
    if (!o.pet) return;
    if (Math.hypot(pt.x - o.pet.x, pt.z - o.pet.z) > 40) Object.assign(o.pet, { x: pt.x, y: pt.y, z: pt.z });
    o.pet.to = pt;
    if (o.pet.steed) o.pet.root.scale.setScalar(pt.s || 1);
    // in the saddle: how far below and behind their body the animal is (its saddle is that high,
    // its seat that far forward), so it stays right under them between the slower updates
    if (p.pose === 'ride' || p.pose === 'fly') {
      const fw = (p.x - pt.x) * Math.sin(p.heading) + (p.z - pt.z) * Math.cos(p.heading);
      o.pet.under = { up: Math.max(-2, Math.min(15, p.y - pt.y)), fw: Math.max(-6, Math.min(6, fw)) };
    }
  }

  // their companions now (`want`: [{ k, x, y, z, h, air, s }])
  function moreTo(o, want) {
    o.more ||= [];
    if (o.more.length !== want.length || o.more.some((q, i) => (q?.k ?? null) !== want[i].k)) {
      dropMore(o);
      for (const w of want) {
        let q = null;
        try { q = makePet(w.k); } catch (e) { console.warn('could not draw pet', w.k, e); }
        if (q) { scene.add(q.root); Object.assign(q, { x: w.x, y: w.y, z: w.z, h: w.h, air: w.air || 0 }); }
        o.more.push(q ? q : { k: w.k, dummy: true });
      }
    }
    o.more.forEach((q, i) => {
      if (!q || q.dummy) return;
      const w = want[i];
      if (Math.hypot(w.x - q.x, w.z - q.z) > 40) Object.assign(q, { x: w.x, y: w.y, z: w.z });
      q.to = w;
      if (q.steed) q.root.scale.setScalar(w.s || 1);
    });
  }

  return {
    // one of their dragons attacked (`p`: 0 the one with them or under them, 1… their companions):
    // its breath towards `to`, a bite, a rake of its claws or a sweep of its tail (for show only)
    petStrike(id, p, how, to) {
      const o = seen.get(id);
      const q = o && (p === 0 ? o.pet : o.more?.[p - 1]);
      if (!q || q.dummy || q.boat || q.hatch) return;
      if (q.steed) { q.lunge = 0.35; return; }
      const def = BEASTS[q.k];
      if (!def) return;
      if (how === 'breath' && def.breath && to) {
        endFx(q);
        const big = def.shape === 'dragon';
        q.fx = { g: makeBreath(def.breath, big ? 19 : 13, big ? 3 : 2), t: 1.2, to };
        scene.add(q.fx.g);
        q.lunge = 0.35;
      } else if (how === 'tail') q.swipe = 0.6;
      else if (how === 'claws') { q.claw = 0.5; q.lunge = 0.2; }
      else q.lunge = 0.35;
    },
    // the latest list from the server: who is near, their body and name (and their spot, when no
    // live updates are coming from them)
    show(list) {
      const now = new Set();
      for (const p of list || []) {
        if (!p.body?.race) continue;
        now.add(p.id);
        let o = seen.get(p.id);
        // (a Disguise: the server sends a plain look and a `tag` for the name over their head; their
        // real name stays for targeting, trades and chat)
        const label = p.tag ? String(p.tag).slice(0, 24) : p.medal ? `🥇 ${p.name}` : p.name;
        const sig = bodySig(p.body) + label;
        if (o && o.sig !== sig) { drop(p.id); o = null; }
        if (!o) {
          let body;
          try { body = makeBody(p.body, label); } catch (e) { console.warn('could not draw player', p.name, e); continue; } // a race this game doesn't know yet
          scene.add(body);
          o = { body, sig, name: p.name, snaps: [], speed: 0, pose: '', live: 0, glow: null };
          seen.set(p.id, o);
          setGlow(o);
        }
        o.heard = Date.now();
        if (nowMs() - o.live > LIVE_FRESH) { addSnap(o, p.x, p.y, p.z, p.heading); o.speed = p.speed; o.pose = p.pose; }
        petTo(o, p.pet?.k === 'none' ? null : p.pet, p);
        moreTo(o, Array.isArray(p.pet?.more) ? p.pet.more : []);
      }
      for (const id of [...seen.keys()]) if (!now.has(id)) drop(id);
    },
    // a live update from a player close by (see live.js); players the server hasn't told us about are ignored
    move(m) {
      const o = seen.get(m.i);
      if (!o) return;
      const t = nowMs();
      // how far apart their updates come (players further off are sent less often): drawn far enough
      // in the past that there are always two updates to move between
      if (o.live && t - o.live < 1000) o.gap = (o.gap || 100) * 0.8 + (t - o.live) * 0.2;
      o.live = t; o.heard = Date.now();
      addSnap(o, m.x, m.y, m.z, m.h, t);
      o.speed = m.s; o.pose = m.p || '';
      // (the game's own server sends their pet with each move: `pt` is [k, x, y, z, h, air, s] or null)
      if (m.pt !== undefined) {
        const q = Array.isArray(m.pt) ? { k: String(m.pt[0]), x: +m.pt[1], y: +m.pt[2], z: +m.pt[3], h: +m.pt[4], air: +m.pt[5] || 0, s: +m.pt[6] || 0 } : null;
        petTo(o, q && [q.x, q.y, q.z].every(Number.isFinite) ? q : null, { x: m.x, y: m.y, z: m.z, heading: m.h, pose: o.pose });
      }
    },
    // every frame: where each one was a moment ago, and their legs moving
    tick(dt, t) {
      // nothing new about them for a while (your connection dropped): not left standing there frozen
      const stale = Date.now() - GONE_MS * 1.5;
      for (const [id, o] of seen) if (o.heard < stale) drop(id);
      const now = nowMs();
      for (const o of seen.values()) {
        const s = o.snaps;
        if (!s.length) continue;
        const at = now - (now - o.live < LIVE_FRESH ? Math.max(DELAY_LIVE, (o.gap || 0) * 1.6) : DELAY_SLOW);
        let x, y, z, h;
        if (at <= s[0].t) ({ x, y, z, h } = s[0]);
        else {
          let i = s.length - 1;
          while (i > 0 && s[i - 1].t > at) i--;
          const b = s[i], a = s[i - 1] || b;
          if (at <= b.t && a !== b) {
            const k = (at - a.t) / (b.t - a.t || 1);
            x = a.x + (b.x - a.x) * k; y = a.y + (b.y - a.y) * k; z = a.z + (b.z - a.z) * k; h = a.h + angleTo(a.h, b.h) * k;
          } else {
            // past the newest update: keep going the way they were for a moment
            const last = s[s.length - 1], prev = s[s.length - 2];
            const ahead = Math.min(at - last.t, EXTRAPOLATE);
            const span = prev ? last.t - prev.t : 0;
            const v = prev && span > 40 && span < 600 ? ahead / span : 0; // (two updates that came in together say nothing about speed)
            x = last.x + (prev ? (last.x - prev.x) * v : 0); y = last.y; z = last.z + (prev ? (last.z - prev.z) * v : 0); h = last.h;
          }
        }
        // (held up by a Lift: they float a little above the ground until it lets go)
        const up = o.liftUntil > t ? Math.min(1, (o.liftUntil - t) / 0.4, (t - o.liftFrom) / 0.4) * 2.2 + Math.sin(t * 3) * 0.12 : 0;
        o.body.position.set(x, y + up, z);
        o.body.rotation.y = h;
        const lying = o.pose === 'lie' || o.pose === 'dead';
        o.body.rotation.z = lying ? Math.PI / 2 : 0;
        const astride = o.pose === 'ride' || o.pose === 'fly';
        animateCharacter(o.body, t, lying || o.pose === 'sit' || astride || (o.pose === 'sail' && o.speed > 9) ? 0 : o.speed / WALK * 1.6);
        // in the saddle: sitting astride, hands on the reins (the walk puts their legs back after)
        if (astride && o.body.userData.rig) poseRide(o.body.userData.rig);
        // swimming: the same front crawl or treading water as your own body
        if (o.pose === 'swim') { poseSwim(o.body, x, y, z, h, t, o.speed / (WALK * 0.45)); o.swam = true; }
        else if (o.swam) { o.swam = false; endSwim(o.body); }
        // a blow (seen in a Colosseum fight): the weapon arm comes down from over the shoulder
        if (o.pose === 'swing') { const arm = o.body.userData.rig?.arms?.[0]; if (arm) arm.shoulder.rotation.x = -2.4 + ((t * 5) % 1) * 2.6; }
        // a swing or spell they did: their arms and body act it out over its own time
        if (o.act) {
          o.act.t += dt;
          try { hooks.pose?.(o, o.act); } catch { o.act = null; }
          if (o.act && o.act.t >= o.act.dur) o.act = null;
        }
        // their guard raised (fightmotion.js): shield, blade or fists, whichever they carry
        const rig = o.body.userData.rig;
        if (rig) {
          o.guardUp = Math.max(0, Math.min(1, (o.guardUp || 0) + (o.pose === 'guard' && !o.act ? dt / GUARD_RAISE : -dt / GUARD_DROP)));
          if (o.guardUp > 0) { o.guardWith ??= guardOf(rig); poseGuard(rig, o.guardWith, o.guardUp); } else { o.guardWith = null; endGuard(rig); }
          // struck: they jolt back from the blow
          if (o.flinch) { o.flinch.t += dt; poseFlinch(rig, o.flinch.t / FLINCH_TIME, o.flinch.s); if (o.flinch.t >= FLINCH_TIME) o.flinch = null; }
        }
        const q = o.pet;
        if (q) {
          const k = Math.min(1, dt * 3), was = { x: q.x, z: q.z };
          if (astride) {
            // under its rider (they are drawn in the saddle)
            const u = q.under;
            q.x = x - (u ? Math.sin(h) * u.fw : 0); q.z = z - (u ? Math.cos(h) * u.fw : 0); q.h = h;
            if (u) q.y = y - u.up;
            else q.y += ((q.to?.y ?? y) - q.y) * k;
          } else if (q.to) {
            q.x += (q.to.x - q.x) * k; q.y += (q.to.y - q.y) * k; q.z += (q.to.z - q.z) * k;
            q.h = turnTo(q.h, q.to.h, k);
          }
          q.air += ((q.to?.air || 0) - q.air) * k;
          if (q.hatch) q.root.scale.setScalar(q.to?.s || q.base);
          q.root.position.set(q.x, q.y, q.z);
          const v = Math.hypot(q.x - was.x, q.z - was.z) / Math.max(dt, 1e-3);
          if (q.boat) { poseBoat(q.root, t, dt, q.to?.s || 0, q.h, v); continue; }
          q.root.rotation.y = q.h;
          // on a horse: their legs down its sides, feet in its stirrups (fitted once to their body)
          if (astride && q.steed) seatRider(o.body, q.root);
          if (q.steed) animateAnimal(q.root, t, astride ? o.speed : v);
          else animateBeast(q.root, t, { air: o.pose === 'fly' ? 6 : o.pose === 'ride' ? 0 : q.air, speed: q.air > 0.8 ? 0 : v, ...strikeLook(q, dt, t) });
        }
        // their companions walk and fly where their game says
        for (const c of o.more || []) {
          if (!c?.to) continue;
          const k = Math.min(1, dt * 3), was = { x: c.x, z: c.z };
          c.x += (c.to.x - c.x) * k; c.y += (c.to.y - c.y) * k; c.z += (c.to.z - c.z) * k;
          c.h = turnTo(c.h, c.to.h, k);
          c.air += ((c.to.air || 0) - c.air) * k;
          c.root.position.set(c.x, c.y, c.z);
          c.root.rotation.y = c.h;
          const v = Math.hypot(c.x - was.x, c.z - was.z) / Math.max(dt, 1e-3);
          if (c.steed) { c.lunge = Math.max(0, (c.lunge || 0) - dt); c.root.rotation.x = c.lunge > 0 ? -Math.sin((c.lunge / 0.35) * Math.PI) * 0.22 : 0; animateAnimal(c.root, t, v); }
          else animateBeast(c.root, t, { air: c.air, speed: c.air > 0.8 ? 0 : v, ...strikeLook(c, dt, t) });
        }
      }
    },
    // they attacked or cast: show the move on their body (a newer one replaces it)
    act(id, a) { const o = seen.get(id); if (o) o.act = { t: 0, dur: 0.6, ...a }; },
    // they were struck: their body jolts back (s: how hard)
    flinch(id, s = 1) { const o = seen.get(id); if (o) o.flinch = { t: 0, s }; },
    // the boats other players are sailing close by (solid: see hullBlocks in boats.js)
    someBoat(test) { for (const o of seen.values()) if (o.pet?.boat && test(o.pet.root)) return true; return false; },
    entry: (id) => seen.get(id), // (their whole record: body, pose, act)
    // where the players standing within r metres of (x, z) are, to bump into (not ones lying down or riding)
    near(x, z, r) {
      const out = [];
      for (const o of seen.values()) {
        const b = o.body.position;
        if (o.pose === 'lie' || o.pose === 'ride' || o.pose === 'fly' || !o.snaps.length) continue;
        if (Math.abs(b.x - x) < r && Math.abs(b.z - z) < r) out.push(b);
      }
      return out;
    },
    // where every player close by is (monsters may go for them too: see creatures.js)
    // a player lying dead close by who can still be revived (pose 'dead': see world.js presence)
    fallenNear(x, z, r) { for (const [id, o] of seen) if (o.pose === 'dead' && o.snaps.length && Math.hypot(o.body.position.x - x, o.body.position.z - z) < r) return { id, name: o.name }; return null; },
    spots: () => [...seen.values()].filter((o) => o.snaps.length).map((o) => ({ x: o.body.position.x, z: o.body.position.z, dead: o.pose === 'lie' || o.pose === 'dead' })),
    clear() { for (const id of [...seen.keys()]) drop(id); },
    // who is in your party (their usernames): they glow for you
    setParty(names) {
      party = new Set((names || []).map((n) => String(n).toLowerCase()));
      for (const o of seen.values()) setGlow(o);
    },
    // the players on their feet (not lying down) whose bodies are within r metres of (x, z), for
    // blows between players out in the wild (see data/pvp.mjs): { id, x, y, z, height, name }
    targets(x, z, r) {
      const out = [];
      for (const [id, o] of seen) {
        const b = o.body.position;
        if (o.pose === 'lie' || o.unseen || !o.snaps.length || Math.abs(b.x - x) > r || Math.abs(b.z - z) > r) continue;
        out.push({ id, x: b.x, y: b.y, z: b.z, height: o.body.userData.height || 1.8, name: o.name });
      }
      return out;
    },
    // one player by their account id: where they stand now (for a duel in the Colosseum)
    // a player under a Light-Bend Cloak (world/corepowers.js): not drawn and not aimed at until it ends
    hide(id, on) { const o = seen.get(id); if (o) { o.unseen = !!on; o.body.visible = !on; } },
    get(id) { const o = seen.get(id); return o ? { x: o.body.position.x, y: o.body.position.y, z: o.body.position.z, height: o.body.userData.height || 1.8, name: o.name } : null; },
    count: () => seen.size,
    has: (id) => seen.has(id),
    // a Lift holds them up for `secs` (the server's word, server/live/powers.js)
    lift(id, secs, t) { const o = seen.get(id); if (o) { o.liftFrom = t; o.liftUntil = t + secs; } },
    list: () => [...seen.values()].map((o) => ({ name: o.name, x: o.body.position.x, z: o.body.position.z, live: nowMs() - o.live < LIVE_FRESH, snaps: o.snaps.length, act: o.act ? o.act.kind || o.act.move?.name : '' })),
  };
}
