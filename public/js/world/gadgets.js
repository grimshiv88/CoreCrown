// Gear and gadgets in the world (rules and numbers in data/gadgets.mjs): the Hover Jets' thrust,
// the Fighting Drone at your shoulder, the Scanner's pulse and its marks, the Repair Kit's repair
// and the Recall Beacon's light. main.js decides when a gadget may be used (owned, rested, level);
// world.js lends this its body, its foes and its blows through `deps`.
//
// Kept light: every mesh and material is made once when the world starts (so using a gadget never
// builds a shader in the middle of a fight), nothing here casts a shadow or adds a light, the drone
// looks for a target only when its gun is ready, and the Scanner marks at most MAX_MARKS foes.
import * as THREE from 'three';
import { GADGETS, dronePick, droneDamage, repairPerSec, compassWord } from '../data/gadgets.mjs';

const MAX_MARKS = 16;
const RISE = 5, SINK = 1.1, DIVE = 6, FALL_OUT = 2.6; // hover speeds in m/s: up, drifting down, Fly down, charge spent

// deps: {
//   me() -> { x, y, z, heading, height, dead }       where you are
//   foes(range) -> [{ ref, monster|player, locked, fighting, hitMeAt, dist, x, y, z, height, name, level, strong }]
//   shootMonster(m, mult) -> damage dealt               (a drone shot at a monster)
//   shootPlayer(id, gadgetId)                          (a drone shot at a player: the server works it out)
//   heal(n), maxHp(), hurtAt() -> time of your last hurt (clock seconds), now() -> clock seconds
//   say(text, kind), sparks(x, y, z, kind, n)
//   layer: the element over the game to put the Scanner's marks in; toScreen(x, y, z) -> { x, y } in pixels, or null when not in view
// }
// the Recall Beacon's light column: bright at the foot, fading out up high, with thin rising streaks
function beamTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 128;
  const g = c.getContext('2d');
  const up = g.createLinearGradient(0, 128, 0, 0);
  up.addColorStop(0, 'rgba(255,255,255,1)');
  up.addColorStop(0.25, 'rgba(255,240,200,0.7)');
  up.addColorStop(1, 'rgba(255,220,150,0)');
  g.fillStyle = up;
  g.fillRect(0, 0, 64, 128);
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 9; i++) {
    const x = (i * 23) % 64, h = 20 + (i * 37) % 50, y = (i * 53) % 128;
    const s = g.createLinearGradient(0, y + h, 0, y);
    s.addColorStop(0, 'rgba(255,255,255,0)'); s.addColorStop(0.5, 'rgba(255,255,255,0.5)'); s.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = s;
    g.fillRect(x, y, 2, h);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createGadgets(scene, deps) {
  // ---------- shared materials ----------
  const M = {
    gun: new THREE.MeshStandardMaterial({ color: 0x2c3138, metalness: 0.85, roughness: 0.32 }),
    plate: new THREE.MeshStandardMaterial({ color: 0x59626e, metalness: 0.9, roughness: 0.25 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xb8893a, metalness: 1, roughness: 0.3 }),
    core: new THREE.MeshStandardMaterial({ color: 0x2ad8ff, emissive: 0x1cc8ff, emissiveIntensity: 2.2, metalness: 0.1, roughness: 0.15, transparent: true, opacity: 0.92 }),
    blur: new THREE.MeshBasicMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }),
    flame: new THREE.MeshBasicMaterial({ color: 0x7fd8ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
    flameCore: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }),
    bolt: new THREE.MeshBasicMaterial({ color: 0x8ff0ff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }),
    ring: new THREE.MeshBasicMaterial({ color: 0x59e1ff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }),
    beam: new THREE.MeshBasicMaterial({ color: 0xffe28a, map: beamTexture(), transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }),
    mote: new THREE.PointsMaterial({ color: 0x7dffc8, size: 0.09, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }),
  };

  // ---------- the Fighting Drone: a round gunmetal body with a brass band, four rotors on short
  // arms, a glowing Core Crystal slung underneath and a twin-barrelled gun at the front ----------
  const drone = new THREE.Group();
  {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 14), M.gun);
    body.scale.set(1, 0.55, 1.15);
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.plate);
    top.position.y = 0.05;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.172, 0.016, 8, 32), M.brass);
    band.rotation.x = Math.PI / 2; band.scale.set(1, 1.15, 1);
    drone.add(body, top, band);
    // arms and rotors
    drone.userData.rotors = [];
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.022, 0.035), M.plate);
      arm.position.set(Math.cos(a) * 0.2, 0.02, Math.sin(a) * 0.2);
      arm.rotation.y = -a;
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.05, 12), M.brass);
      hub.position.set(Math.cos(a) * 0.3, 0.04, Math.sin(a) * 0.3);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.11, 24), M.blur);
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(hub.position.x, 0.068, hub.position.z);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.004, 0.022), M.gun);
      blade.position.copy(disc.position);
      drone.add(arm, hub, disc, blade);
      drone.userData.rotors.push(blade);
    }
    // the Core Crystal under the body
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), M.core);
    core.scale.set(1, 1.5, 1);
    core.position.y = -0.11;
    const cradle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.01, 6, 20), M.brass);
    cradle.rotation.x = Math.PI / 2; cradle.position.y = -0.08;
    drone.add(core, cradle);
    drone.userData.core = core;
    // the gun: twin barrels at the front (+z)
    for (const s of [-1, 1]) {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.16, 10), M.gun);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(s * 0.035, -0.03, 0.2);
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.025, 10), M.brass);
      tip.rotation.x = Math.PI / 2;
      tip.position.set(s * 0.035, -0.03, 0.28);
      drone.add(barrel, tip);
    }
    drone.visible = false;
    scene.add(drone);
  }
  // the drone's shot: a short bright bolt from the gun to the foe
  const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1, 6, 1, true), M.bolt);
  bolt.visible = false;
  scene.add(bolt);

  // ---------- the Hover Jets: two nozzles on your back, each with a flame ----------
  const jets = new THREE.Group();
  const flames = [];
  {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.34, 0.1), M.gun);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.02), M.plate);
    plate.position.z = -0.06;
    jets.add(pack, plate);
    for (const s of [-1, 1]) {
      const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 0.16, 16, 1, true), M.brass);
      noz.position.set(s * 0.12, -0.2, -0.02);
      const can = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.26, 16), M.plate);
      can.position.set(s * 0.12, -0.02, -0.02);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.6, 14, 1, true), M.flame);
      flame.rotation.x = Math.PI; flame.position.set(s * 0.12, -0.58, -0.02);
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.32, 10, 1, true), M.flameCore);
      inner.rotation.x = Math.PI; inner.position.set(s * 0.12, -0.42, -0.02);
      jets.add(noz, can, flame, inner);
      flames.push(flame, inner);
    }
    jets.visible = false;
    scene.add(jets);
  }

  // ---------- the Scanner's pulse and the Recall Beacon's light ----------
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 96), M.ring);
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;
  scene.add(ring);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1, 32, 1, true), M.beam);
  beam.visible = false;
  scene.add(beam);
  // the Repair Kit's motes: little green sparks spiralling up round you
  const MOTES = 28;
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MOTES * 3), 3));
  const motes = new THREE.Points(moteGeo, M.mote);
  motes.visible = false; motes.frustumCulled = false;
  scene.add(motes);

  // warm the shaders once (drawn off-screen for a frame), so the first use never stutters
  for (const o of [drone, bolt, jets, ring, beam, motes]) { o.visible = true; o.position.set(0, -9999, 0); }
  let warm = 2;

  // ---------- state ----------
  let hover = null;   // { left, height, out } while the jets are on
  let droneOn = null; // { id, left, ready }
  let shot = 0;       // the bolt's fade (s)
  let scan = null;    // { t, radius, left, marks: [{ ref, f, el }] }
  let repair = null;  // { id, left, per, hurt }
  let recall = null;  // { left, secs, x, z, hurt, go }

  // ---------- Hover Jets ----------
  // switch the jets on: `secs` of charge, up to `height` m above the ground. Also used by flying
  // under Wind (the main powers), with its own numbers.
  function startHover(secs, height) {
    hover = { left: secs, height, out: false };
    return true;
  }
  const hovering = () => !!hover;
  // the new height for this frame: up while Jump is held, down fast with Fly down, else drifting
  // slowly down; spent jets ease you down and switch off on the ground. Never below `ground`.
  function hoverY(dt, y, ground, up, down) {
    if (!hover) return y;
    hover.left -= dt;
    if (hover.left <= 0 && !hover.out) { hover.out = true; deps.say('Your jets are spent: they ease you down', 'note'); }
    let ny;
    if (hover.out) ny = y - FALL_OUT * dt;
    else if (up) ny = Math.min(y + RISE * dt, Math.max(y, ground + hover.height));
    else ny = y - (down ? DIVE : SINK) * dt;
    hover.thrust = hover.out ? 0.35 : up ? 1 : down ? 0.2 : 0.55;
    if (ny <= ground) { ny = ground; if (hover.out) hover = null; }
    return ny;
  }
  const stopHover = () => { hover = null; };

  // ---------- Fighting Drone ----------
  function startDrone(id) {
    const g = GADGETS[id];
    const me = deps.me();
    droneOn = { id, g, left: g.secs, ready: 0.6 };
    drone.position.set(me.x, me.y + me.height + 0.6, me.z);
    deps.say(`${g.name} out for ${g.secs} s. It shoots your foe; it never starts a fight`, 'note');
    return true;
  }
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  function shoot(f) {
    const g = droneOn.g;
    // the bolt, from the gun to the middle of the foe
    tmpA.set(drone.position.x, drone.position.y - 0.03, drone.position.z);
    tmpB.set(f.x, f.y + (f.height || 1.6) * 0.6, f.z);
    const len = tmpA.distanceTo(tmpB);
    bolt.position.copy(tmpA).lerp(tmpB, 0.5);
    bolt.scale.set(1, len, 1);
    bolt.quaternion.setFromUnitVectors(UP, tmpB.clone().sub(tmpA).normalize());
    bolt.visible = true; shot = 0.12; M.bolt.opacity = 0.95;
    deps.sparks(tmpB.x, tmpB.y, tmpB.z, 'magic', 7);
    if (f.monster) deps.shootMonster(f.ref, g.mult);
    else deps.shootPlayer(f.ref, droneOn.id);
  }
  function tickDrone(dt, t, me) {
    if (!droneOn) { drone.visible = false; return; }
    droneOn.left -= dt;
    if (droneOn.left <= 0 || me.dead) { deps.say(`Your ${droneOn.g.name} folds away to rest`, 'note'); droneOn = null; drone.visible = false; return; }
    drone.visible = true;
    // at your right shoulder, bobbing a little
    const sx = me.x + Math.cos(me.heading) * -0.75 - Math.sin(me.heading) * 0.35;
    const sz = me.z - Math.sin(me.heading) * -0.75 - Math.cos(me.heading) * 0.35;
    const sy = me.y + me.height + 0.45 + Math.sin(t * 2.3) * 0.07;
    const k = Math.min(1, dt * 6);
    drone.position.x += (sx - drone.position.x) * k;
    drone.position.y += (sy - drone.position.y) * k;
    drone.position.z += (sz - drone.position.z) * k;
    for (const r of drone.userData.rotors) r.rotation.y += dt * 60;
    drone.userData.core.rotation.y += dt * 1.5;
    M.core.emissiveIntensity = 2 + Math.sin(t * 6) * 0.5;
    // its gun: when ready, a target (only one that is fighting you, see dronePick)
    droneOn.ready -= dt;
    let face = me.heading;
    if (droneOn.ready <= 0) {
      const f = dronePick(deps.foes(droneOn.g.range), droneOn.g.range, Date.now());
      if (f) { shoot(f); droneOn.ready = droneOn.g.every; droneOn.face = Math.atan2(f.x - drone.position.x, f.z - drone.position.z); droneOn.faceT = 0.8; } else droneOn.ready = 0.25;
    }
    if (droneOn.faceT > 0) { droneOn.faceT -= dt; face = droneOn.face; }
    let da = face - drone.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da));
    drone.rotation.y += da * Math.min(1, dt * 8);
    drone.rotation.z = Math.sin(t * 1.7) * 0.06;
  }

  // ---------- Scanner ----------
  // every foe within `radius`: [{ name, level, hp (share), dist, way, strong, player }], nearest first.
  // (Also for the Healer's Scanner skill in the main powers.)
  function scanFoes(radius) {
    const me = deps.me();
    return deps.foes(radius, true).map((f) => ({ ref: f.ref, name: f.name, level: f.level, hp: f.hpShare, dist: Math.round(f.dist), way: compassWord(me.x, me.z, f.x, f.z), strong: !!f.strong, player: !!f.player, boss: !!f.boss, f }))
      .sort((a, b) => a.dist - b.dist);
  }
  // a mark is a label over the page (crisp at any size, seen through walls and hills), moved each frame
  function markEl(text, colour) {
    const el = document.createElement('div');
    el.className = 'scan-mark';
    el.style.setProperty('--mark', colour);
    el.textContent = text;
    deps.layer.appendChild(el);
    return el;
  }
  function clearMarks() {
    for (const m of scan?.marks || []) m.el.remove();
  }
  function startScan(id) {
    const g = GADGETS[id];
    const me = deps.me();
    clearMarks();
    const found = scanFoes(g.radius);
    const marks = found.slice(0, MAX_MARKS).map((q) => {
      const colour = q.player ? '#7fb8ff' : q.strong ? '#ff6a5a' : q.boss ? '#ffcc4a' : '#8ff0c8';
      const el = markEl(q.player ? `${q.name}` : `${q.name} · Lv ${q.level} · ${Math.round(q.hp * 100)}%${q.strong ? ' · too strong' : ''}`, colour);
      return { ref: q.ref, f: q.f, el };
    });
    scan = { t: 0, radius: g.radius, left: g.secs, marks, x: me.x, y: me.y, z: me.z };
    ring.position.set(me.x, me.y + 0.3, me.z); ring.visible = true;
    // what it found, in one line: how many, and the most dangerous one
    const worst = found.filter((q) => !q.player).sort((a, b) => Number(b.strong) - Number(a.strong) || b.level - a.level)[0];
    const players = found.filter((q) => q.player).length;
    deps.say(found.length
      ? `Scan: ${found.length} within ${g.radius} m${players ? ` (${players} player${players > 1 ? 's' : ''})` : ''}.${worst ? ` Strongest: ${worst.name}, level ${worst.level}, ${worst.dist} m ${worst.way}${worst.strong ? ', far too strong for you' : ''}` : ''}`
      : `Scan: nothing hostile within ${g.radius} m`, 'note');
    // (the main powers' cloaking listens for this: a Mk II shows the cloaked)
    window.dispatchEvent(new CustomEvent('cc-scan', { detail: { x: me.x, z: me.z, radius: g.radius, secs: g.secs, hidden: !!g.hidden } }));
    return true;
  }
  function tickScan(dt) {
    if (!scan) return;
    scan.t += dt; scan.left -= dt;
    // the ring sweeps out to the scan's reach in the first 1.4 s
    const k = Math.min(1, scan.t / 1.4);
    if (k < 1) { const r = Math.max(0.5, scan.radius * (1 - (1 - k) ** 3)); ring.scale.set(r, r, r); M.ring.opacity = 0.7 * (1 - k * 0.8); } else ring.visible = false;
    // nearest first; a mark that would cover one already placed moves up above it, so a crowd stays readable
    const placed = [];
    const fade = String(Math.min(1, scan.left / 2));
    for (const m of scan.marks) {
      const f = m.f;
      const at = f.monster ? f.ref : f.live?.();
      const sp = at && !at.dead && !(at.hp <= 0) && deps.toScreen(at.x, (at.y ?? f.y) + (at.height || f.height || 1.8) + 1.6, at.z);
      if (!sp) { m.el.style.display = 'none'; continue; }
      m.el.style.display = '';
      m.w ??= m.el.offsetWidth || 160; // (measured once)
      let y = sp.y;
      for (let tries = 0; tries < 8; tries++) {
        const hit = placed.find((b) => Math.abs(b.x - sp.x) < (b.w + m.w) / 2 && Math.abs(b.y - y) < 24);
        if (!hit) break;
        y = hit.y - 25;
      }
      placed.push({ x: sp.x, y, w: m.w });
      m.el.style.transform = `translate(${sp.x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
      m.el.style.opacity = fade;
    }
    if (scan.left <= 0) { clearMarks(); scan = null; ring.visible = false; }
  }

  // ---------- Repair Kit ----------
  function startRepair(id) {
    repair = { id, left: GADGETS[id].secs, per: repairPerSec(id, deps.maxHp()), hurt: deps.hurtAt() };
    motes.visible = true;
    return true;
  }
  function tickRepair(dt, t, me) {
    if (!repair) { motes.visible = false; return; }
    if (deps.hurtAt() !== repair.hurt || me.dead) { deps.say('The repair stopped: you were hit', 'hurt'); repair = null; motes.visible = false; return; }
    const step = Math.min(dt, repair.left);
    repair.left -= dt;
    deps.heal(repair.per * step);
    // the motes spiral up round you
    const p = moteGeo.attributes.position.array;
    for (let i = 0; i < MOTES; i++) {
      const ph = (t * 0.7 + i / MOTES) % 1, a = i * 2.39996 + t * 2;
      p[i * 3] = me.x + Math.cos(a) * 0.45; p[i * 3 + 1] = me.y + ph * me.height * 1.1; p[i * 3 + 2] = me.z + Math.sin(a) * 0.45;
    }
    moteGeo.attributes.position.needsUpdate = true;
    if (repair.left <= 0) { deps.say(`${GADGETS[repair.id].name}: repair done`, 'exp'); repair = null; motes.visible = false; }
  }

  // ---------- Recall Beacon ----------
  // stand still for `secs`; then `go()` carries you home. Moving or being hit stops it.
  function startRecall(id, go) {
    const g = GADGETS[id], me = deps.me();
    recall = { left: g.secs, secs: g.secs, x: me.x, z: me.z, hurt: deps.hurtAt(), go };
    deps.say(`Recall Beacon: stand still for ${g.secs} s`, 'note');
    return true;
  }
  function tickRecall(dt, t, me) {
    if (!recall) { beam.visible = false; return; }
    if (me.dead || Math.hypot(me.x - recall.x, me.z - recall.z) > 0.6 || deps.hurtAt() !== recall.hurt) {
      deps.say('The recall stopped: you moved or were hit', 'hurt');
      recall = null; beam.visible = false; return;
    }
    recall.left -= dt;
    const k = 1 - recall.left / recall.secs;
    beam.visible = true;
    beam.position.set(me.x, me.y + 6, me.z);
    beam.scale.set(0.6 + k * 0.5, 12, 0.6 + k * 0.5);
    M.beam.opacity = 0.18 + k * 0.42 + Math.sin(t * 9) * 0.04;
    M.beam.map.offset.x = t * 0.15;
    if (recall.left <= 0) { const go = recall.go; recall = null; beam.visible = false; go(); }
  }
  // the beacon is charging (main.js shows the count)
  const recalling = () => (recall ? Math.max(0, recall.left) : 0);

  // ---------- each frame ----------
  function tick(dt, t) {
    if (warm > 0 && --warm === 0) for (const o of [drone, bolt, jets, ring, beam, motes]) o.visible = false;
    if (warm > 0) return;
    const me = deps.me();
    tickDrone(dt, t, me);
    if (shot > 0) { shot -= dt; M.bolt.opacity = Math.max(0, shot / 0.12) * 0.95; if (shot <= 0) bolt.visible = false; }
    tickScan(dt);
    tickRepair(dt, t, me);
    tickRecall(dt, t, me);
    // the jets on your back while they are on: the flames burn longer as you climb
    if (hover && !me.dead) {
      jets.visible = true;
      jets.position.set(me.x - Math.sin(me.heading) * 0.2, me.y + me.height * 0.62, me.z - Math.cos(me.heading) * 0.2);
      jets.rotation.y = me.heading;
      const th = hover.thrust ?? 0.5;
      for (let i = 0; i < flames.length; i++) {
        const f = flames[i], flick = 0.85 + Math.sin(t * 40 + i * 1.7) * 0.15;
        const sc = Math.max(0.05, th * flick), h0 = i % 2 ? 0.32 : 0.6; // (flame, inner core, flame, inner core)
        f.scale.set(1, sc, 1);
        f.position.y = -0.28 - (h0 * sc) / 2; // (always hanging from the nozzle's mouth)
      }
    } else jets.visible = false;
  }

  // a death or a trip indoors ends everything that was running
  function stopAll() {
    hover = null; droneOn = null; repair = null; recall = null;
    clearMarks(); scan = null;
    for (const o of [drone, bolt, jets, ring, beam, motes]) o.visible = false;
  }

  return {
    startHover, hovering, hoverY, stopHover,
    startDrone, droneOut: () => !!droneOn,
    startScan, scanFoes,
    startRepair, repairing: () => !!repair,
    startRecall, recalling,
    tick, stopAll,
  };
}
