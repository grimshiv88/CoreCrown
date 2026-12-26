// What each skill looks like when it's used: Whirlwind spins a whirlwind around you, Fire Bolt
// throws a fireball, Frost Nova bursts into a ring of ice, heals rise in green light, and so on.
// Every effect is a few glowing shapes that grow, spin and fade, then are thrown away.
// When the rich effects are ready (efkfx.js, Effekseer) the throws, bursts, heals and buffs are
// drawn by those instead; these shapes stay for when they aren't (Battery saver, phones, not loaded).
import * as THREE from 'three';

// The glowing materials are lent out and given back, never thrown away. three.js throws a shader
// away together with the last material that uses it, so when every effect made new materials and
// disposed of them, each skill (yours or another player's) rebuilt its shaders the moment it was
// used: the whole game stood still for a moment. Now the shaders are built once, while the world
// loads (the hidden keepers below), and stay.
const spare = { glow: [], wind: [], line: [] };
const newGlow = () => new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
function glow(color, opacity = 0.8) {
  const m = spare.glow.pop() || newGlow();
  m.userData.fx = 'glow'; m.color.set(color); m.opacity = opacity;
  return m;
}
function giveBack(m) {
  const kind = m.userData.fx;
  if (kind) spare[kind].push(m);
  else m.dispose();
}

export function createSkillFx(scene, rich = null) {
  const live = []; // { obj, t, life, step(k, dt), done? }
  const geo = {
    ring: new THREE.RingGeometry(0.85, 1, 48),
    disc: new THREE.CircleGeometry(1, 40),
    funnel: new THREE.CylinderGeometry(1, 0.25, 1, 28, 6, true),
    ball: new THREE.IcosahedronGeometry(1, 2),
    spike: new THREE.ConeGeometry(0.12, 1, 5),
    shard: new THREE.OctahedronGeometry(1, 0),
    pillar: new THREE.CylinderGeometry(1, 1, 1, 24, 1, true),
    coin: new THREE.CylinderGeometry(0.22, 0.22, 0.05, 14),
    spark: new THREE.TetrahedronGeometry(0.12, 0),
    lance: new THREE.ConeGeometry(0.16, 2.2, 6),
    // a breath: an open cone 1 long with its tip at the mouth, pointing along +z
    breath: new THREE.ConeGeometry(1, 1, 20, 4, true).rotateX(-Math.PI / 2).translate(0, 0, 0.5),
  };
  // stripes for the whirlwind's spinning walls
  const windTex = (() => {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 5; i++) {
      const grad = g.createLinearGradient(0, 0, 64, 0);
      grad.addColorStop(0, 'rgba(255,255,255,0)'); grad.addColorStop(0.5, 'rgba(255,255,255,0.9)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.save(); g.translate(0, i * 13 + 4); g.transform(1, 0, -0.9, 1, 0, 0); g.fillRect(0, 0, 90, 4); g.restore();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 1);
    return t;
  })();

  // the whirlwind's walls: a glow with its own copy of the stripes (each wall scrolls its own)
  function windGlow(color, opacity) {
    let m = spare.wind.pop();
    if (!m) { m = newGlow(); m.map = windTex.clone(); m.map.needsUpdate = true; m.userData.fx = 'wind'; }
    m.color.set(color); m.opacity = opacity; m.map.offset.x = 0;
    return m;
  }
  function lineGlow(color) {
    const m = spare.line.pop() || new THREE.LineBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending });
    m.userData.fx = 'line'; m.color.set(color); m.opacity = 1;
    return m;
  }
  // one hidden piece of each kind, never removed: the world's loading builds their shaders
  // (world.js settle compiles hidden things too), and while they live those shaders are kept
  const keepers = new THREE.Group();
  keepers.visible = false;
  keepers.add(new THREE.Mesh(geo.spark, newGlow()), new THREE.Mesh(geo.spark, windGlow('#ffffff', 0)),
    new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 1, 0)]), lineGlow('#ffffff')));
  scene.add(keepers);

  function add(obj, life, step) {
    scene.add(obj);
    live.push({ obj, t: 0, life, step });
    return obj;
  }
  const mesh = (g, color, opacity) => new THREE.Mesh(g, glow(color, opacity));
  const fade = (o, a) => o.traverse((m) => { if (m.material) m.material.opacity = a; });

  // a flat ring that spreads out over the ground
  function ring(at, color, from, to, life = 0.6, y = 0.12) {
    const m = mesh(geo.ring, color, 0.9);
    m.rotation.x = -Math.PI / 2;
    m.position.set(at.x, at.y + y, at.z);
    add(m, life, (k) => { const r = from + (to - from) * (1 - (1 - k) ** 2); m.scale.setScalar(r); fade(m, 0.9 * (1 - k)); });
  }
  // little glowing bits flying out from a point
  function burst(at, color, n = 14, speed = 4, life = 0.7, up = 2) {
    const g = new THREE.Group();
    const bits = [];
    for (let i = 0; i < n; i++) {
      const b = mesh(geo.spark, color, 1);
      const a = Math.random() * Math.PI * 2, s = speed * (0.5 + Math.random() * 0.7);
      b.userData.v = new THREE.Vector3(Math.cos(a) * s, up * (0.4 + Math.random()), Math.sin(a) * s);
      g.add(b); bits.push(b);
    }
    g.position.copy(at);
    add(g, life, (k, dt) => {
      for (const b of bits) {
        b.position.addScaledVector(b.userData.v, dt);
        b.userData.v.y -= 6 * dt;
        b.rotation.x += dt * 8; b.rotation.y += dt * 6;
      }
      fade(g, 1 - k);
    });
  }
  // a quick bright flash where a blow lands
  function flash(at, color, size = 0.9) {
    const m = mesh(geo.ball, color, 0.9);
    m.position.copy(at);
    add(m, 0.25, (k) => { m.scale.setScalar(size * (0.4 + k * 1.2)); fade(m, 0.9 * (1 - k)); });
    const r = mesh(geo.ring, color, 0.9);
    r.position.copy(at);
    r.lookAt(at.x, at.y + 1, at.z);
    add(r, 0.35, (k) => { r.scale.setScalar(size * (0.3 + k * 1.8)); r.rotation.z += 0.2; fade(r, 0.9 * (1 - k)); });
  }
  // something thrown from `from` to `to`
  function shot(obj, from, to, speed, trail, onHit) {
    const dist = from.distanceTo(to), life = Math.max(0.12, dist / speed);
    obj.position.copy(from);
    obj.lookAt(to);
    let tick = 0;
    add(obj, life, (k, dt) => {
      obj.position.lerpVectors(from, to, k);
      obj.rotateZ(dt * 10);
      tick += dt;
      if (trail && tick > 0.03) { tick = 0; trail(obj.position.clone()); }
      if (k >= 1) onHit?.();
    });
  }
  // a little puff that hangs in the air and fades (trails, dust, smoke)
  function puff(at, color, size = 0.35, life = 0.45, rise = 0.6) {
    const m = mesh(geo.ball, color, 0.55);
    m.position.copy(at);
    add(m, life, (k, dt) => { m.position.y += rise * dt; m.scale.setScalar(size * (1 + k)); fade(m, 0.55 * (1 - k)); });
  }

  // ---------- each skill ----------
  const chest = (p, h) => new THREE.Vector3(p.x, p.y + h * 0.6, p.z);

  // Dragon breath (data/dragons.mjs): a roaring cone the full length of its reach, widest at the far
  // end, its heart brighter and shorter; billows roll out along it and it fades from the mouth outwards.
  const BREATH_LOOK = {
    Fire: ['#ffd070', '#ff5a10', '#ff9a3a'], Water: ['#e8fbff', '#3aa8ff', '#8fd4ff'], Lightning: ['#ffffff', '#7ab8ff', '#fff27a'],
    Dark: ['#e0b0ff', '#7a3aa8', '#a060d0'],
  };
  function breathCone(p, h, heading, reach, element = 'Fire') {
    const mouth = new THREE.Vector3(p.x + Math.sin(heading) * h * 0.25, p.y + h * 0.78, p.z + Math.cos(heading) * h * 0.25);
    if (rich?.breathFrom(element === 'Dark' ? 'Shadow' : element, mouth, heading, reach)) return;
    const [c1, c2, c3] = BREATH_LOOK[element] || BREATH_LOOK.Fire;
    const g = new THREE.Group();
    g.position.copy(mouth);
    g.rotation.y = heading;
    const outer = new THREE.Mesh(geo.breath, glow(c2, 0.5)), inner = new THREE.Mesh(geo.breath, glow(c1, 0.75));
    g.add(outer, inner);
    const w = reach * 0.16;
    add(g, 0.95, (k) => {
      const grow = Math.min(1, k * 5);                      // (it bursts out in the first fifth)
      outer.scale.set(w * grow * (1 + Math.sin(k * 60) * 0.06), w * grow, reach * grow);
      inner.scale.set(w * 0.42 * grow, w * 0.42 * grow, reach * 0.8 * grow);
      inner.rotation.z = k * 9;
      fade(outer, 0.5 * (1 - k * k)); fade(inner, 0.75 * (1 - k));
    });
    // billows of flame rolling out along it, bigger the further they go
    for (let i = 0; i < 7; i++) setTimeout(() => {
      const d = reach * (0.15 + i * 0.12);
      puff(new THREE.Vector3(g.position.x + Math.sin(heading) * d, g.position.y - d * 0.02, g.position.z + Math.cos(heading) * d), c3, 0.3 + d * 0.06, 0.5, 0.8);
    }, i * 40);
  }

  function whirlwind(p, h, radius, color = '#d8f0ff') {
    if (rich?.whirl(p, radius)) return;
    const g = new THREE.Group();
    const walls = [];
    for (const [r, hgt, op] of [[1, 1, 0.55], [0.75, 1.15, 0.4]]) {
      const mat = windGlow(color, op);
      const w = new THREE.Mesh(geo.funnel, mat);
      w.scale.set(radius * r, h * 1.4 * hgt, radius * r);
      w.position.y = h * 0.7 * hgt;
      g.add(w); walls.push(w);
    }
    g.position.set(p.x, p.y, p.z);
    add(g, 0.9, (k, dt) => {
      walls.forEach((w, i) => { w.rotation.y += dt * (14 + i * 6); w.material.map.offset.x -= dt * 2; });
      g.scale.set(0.5 + k * 0.6, 0.6 + Math.sin(k * Math.PI) * 0.5, 0.5 + k * 0.6);
      fade(g, (k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8) * 0.6);
    });
    ring(p, color, radius * 0.4, radius * 1.1, 0.7);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      setTimeout(() => puff(new THREE.Vector3(p.x + Math.cos(a) * radius * 0.8, p.y + 0.3, p.z + Math.sin(a) * radius * 0.8), '#b9a98a', 0.4, 0.6, 1.2), i * 40);
    }
  }
  function frostNova(p, radius) {
    if (rich?.novaAt('Water', p, radius)) return;
    ring(p, '#bfe8ff', 0.5, radius, 0.7);
    ring(p, '#ffffff', 0.3, radius * 0.75, 0.5, 0.2);
    const g = new THREE.Group();
    const shards = [];
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + Math.random() * 0.2, r = radius * (0.45 + Math.random() * 0.5);
      const s = mesh(geo.shard, i % 3 ? '#9fd8ff' : '#ffffff', 0.85);
      s.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      s.rotation.set(Math.random() * 0.6, a, Math.random() * 0.6);
      s.userData.h = 0.6 + Math.random() * 0.8;
      g.add(s); shards.push(s);
    }
    g.position.set(p.x, p.y, p.z);
    add(g, 1.1, (k) => {
      const up = Math.min(1, k * 5);
      for (const s of shards) s.scale.set(0.25 * up, s.userData.h * up, 0.25 * up);
      fade(g, k < 0.6 ? 0.85 : 0.85 * (1 - (k - 0.6) / 0.4));
    });
  }
  function slam(p, radius, color, dust) {
    if (rich?.novaAt('Earth', p, radius)) return;
    ring(p, color, 0.4, radius, 0.55);
    ring(p, dust, 0.2, radius * 0.7, 0.8, 0.05);
    burst(new THREE.Vector3(p.x, p.y + 0.2, p.z), dust, 22, radius * 1.2, 0.8, 3);
  }
  function harvest(p, heading, radius) {
    // a golden crescent sweeping round in front of you
    const arc = new THREE.Mesh(new THREE.RingGeometry(radius * 0.55, radius, 40, 1, 0, Math.PI * 1.4), glow('#ffd862', 0.8));
    arc.rotation.x = -Math.PI / 2;
    arc.position.set(p.x, p.y + 0.9, p.z);
    add(arc, 0.4, (k) => { arc.rotation.z = heading - Math.PI * 0.2 + k * Math.PI * 1.2; fade(arc, 0.8 * (1 - k)); });
    arc.userData.disposeGeo = true;
  }
  // `element` picks the rich effect's colours (the simple shapes use `color`)
  function healRise(p, h, color = '#7dff9a', element = 'Nature') {
    if (rich?.healOn(element, () => p, h / 1.8)) return;
    const pil = mesh(geo.pillar, color, 0.35);
    pil.position.set(p.x, p.y + h * 0.75, p.z);
    add(pil, 1, (k) => { pil.scale.set(0.9 - k * 0.3, h * 1.5, 0.9 - k * 0.3); fade(pil, 0.35 * Math.sin(k * Math.PI)); });
    for (let i = 0; i < 3; i++) setTimeout(() => {
      const r = mesh(geo.ring, color, 0.9);
      r.rotation.x = -Math.PI / 2;
      add(r, 0.9, (k) => { r.position.set(p.x, p.y + 0.1 + k * h * 1.2, p.z); r.scale.setScalar(0.8 - k * 0.3); fade(r, 0.9 * (1 - k)); });
    }, i * 180);
    burst(new THREE.Vector3(p.x, p.y + h * 0.3, p.z), color, 12, 1, 1, 3);
  }
  function aura(p, h, color, shellColor, element = null) {
    if (element && rich?.buffOn(element, () => p, h / 1.8)) return;
    ring(p, color, 0.3, 3.5, 0.6);
    const s = mesh(geo.ball, shellColor || color, 0.35);
    s.position.set(p.x, p.y + h * 0.5, p.z);
    add(s, 0.7, (k) => { s.scale.set(0.7 + k * 0.3, h * 0.65, 0.7 + k * 0.3); fade(s, 0.35 * (1 - k)); });
  }
  function battleCry(p, h) {
    for (let i = 0; i < 3; i++) setTimeout(() => ring(p, '#ff6a3a', 0.4, 5 + i, 0.6, 0.15 + i * 0.4), i * 120);
    aura(p, h, '#ff9050', null, 'Fire');
  }
  function coins(p, h, n = 12) {
    for (let i = 0; i < n; i++) {
      const c = mesh(geo.coin, '#ffd24a', 1);
      const a = Math.random() * Math.PI * 2, s = 1.5 + Math.random() * 2;
      const v = new THREE.Vector3(Math.cos(a) * s, 4 + Math.random() * 2, Math.sin(a) * s);
      c.position.set(p.x, p.y + h * 0.8, p.z);
      add(c, 0.9, (k, dt) => { c.position.addScaledVector(v, dt); v.y -= 12 * dt; c.rotation.x += dt * 12; fade(c, 1 - k * k); });
    }
  }
  function dash(path, color, smoke) {
    path.forEach((q, i) => setTimeout(() => puff(q, color, smoke ? 0.5 : 0.35, smoke ? 0.7 : 0.5, smoke ? 0.4 : 0.8), i * 12));
  }

  // `p` your feet, `h` your height, `to` where the target stands (if any), `path` the dash's steps
  function play(sk, { p, h = 1.8, heading = 0, to = null, path = [] }) {
    const id = sk.id;
    const from = chest(p, h);
    const hit = to ? new THREE.Vector3(to.x, to.y + (to.h || 1.6) * 0.6, to.z) : null;
    if (sk.breath) return breathCone(p, h, heading, sk.reach || 20, sk.element || sk.el || 'Fire');
    if (sk.unique) return unique(sk, p, h, heading, from, to, hit, path);
    if (id === 'whirlwind') return whirlwind(p, h, sk.radius || 3.5);
    if (id === 'frost_nova') return frostNova(p, sk.radius || 5);
    if (id === 'ground_slam') return slam(p, sk.radius || 4, '#ffb060', '#8a6a44');
    if (id === 'harvest_swing') return harvest(p, heading, sk.radius || 3);
    if (id === 'battle_cry') return battleCry(p, h);
    if (id === 'iron_skin') return aura(p, h, '#c8d0dc', '#9aa4b4', 'Steel');
    if (id === 'quick_wall') { if (rich?.buffOn('Earth', () => p, h / 1.8)) return; aura(p, h, '#b89a6a', '#8a7454'); return burst(from, '#8a7454', 16, 2, 0.7, 2); }
    if (id === 'blessing') return healRise(p, h, '#ffe68a', 'Light');
    if (id === 'haggle') { aura(p, h, '#ffd24a', null, 'Gold'); return coins(p, h); }
    // flying on the wind, going silent, a Scanner pulse
    if (sk.type === 'fly') { aura(p, h, '#dff4ff', '#9fd8ff', 'Wind'); ring(p, '#cfefff', 0.4, 3.2, 0.7, 0.1); return ring(p, '#9fd8ff', 0.2, 2.2, 0.9, 0.5); }
    if (sk.type === 'quiet') { aura(p, h, '#5a6678', '#2e3440'); return ring(p, '#4a5566', 1.8, 0.3, 0.6, 0.1); }
    if (sk.type === 'scan') { for (let i = 0; i < 3; i++) setTimeout(() => ring(p, '#7fffd4', 0.4, Math.min(40, sk.radius || 40), 1.4, 0.3), i * 260); return aura(p, h, '#7fffd4', null); }
    // the wider book of skills: drawn in their element's colours, bigger for higher ranks
    if (sk.el) {
      const tier = { F: 0, E: 0, D: 1, C: 2, B: 3, A: 4, S: 5, SS: 5, SSS: 6 }[sk.rank] || 0;
      if (sk.el === 'Gold' && sk.type === 'bolt' && hit) {
        if (rich?.shoot('Gold', from, hit, { scale: 1 + tier * 0.15, onHit: () => coins(to, 0.5, 5 + tier * 2) })) return;
        const c = mesh(geo.coin, '#ffd24a', 1); return shot(c, from, hit, 28, null, () => { flash(hit, '#ffe070', 0.9 + tier * 0.2); coins(to, 0.5, 5 + tier * 2); });
      }
      if (sk.el === 'Gold' && sk.type === 'buff') { aura(p, h, '#ffd24a', null, 'Gold'); return coins(p, h); }
      return unique({ ...sk, element: sk.el, tier }, p, h, heading, from, to, hit, path);
    }
    if (sk.type === 'heal') return id === 'hearty_meal' ? healRise(p, h, '#ffc070', 'Gold') : healRise(p, h);
    if (sk.type === 'dash') return dash(path, id === 'shadow_step' ? '#4a2a6a' : '#b9a98a', id === 'shadow_step');
    if (id === 'fire_bolt' && hit) {
      if (rich?.shoot('Fire', from, hit, { speed: 30 })) return;
      const ball = mesh(geo.ball, '#ff7a1a', 1);
      ball.scale.setScalar(0.45);
      return shot(ball, from, hit, 30, (q) => puff(q, '#ff9a3a', 0.22, 0.35, 0.4), () => { flash(hit, '#ffb040', 1.1); burst(hit, '#ff6a1a', 14, 3); });
    }
    if (id === 'arcane_lance' && hit) {
      if (rich?.shoot('Shadow', from, hit, { speed: 45 })) return;
      const lance = mesh(geo.lance, '#c38aff', 1);
      const g = new THREE.Group(); g.add(lance); lance.rotation.x = Math.PI / 2;
      return shot(g, from, hit, 45, (q) => puff(q, '#a070ff', 0.15, 0.3, 0), () => { flash(hit, '#d0a0ff', 1.3); ring(to, '#b080ff', 0.3, 2, 0.5, 0.2); });
    }
    if (id === 'coin_toss' && hit) {
      if (rich?.shoot('Gold', from, hit, { onHit: () => coins(to, 0.5, 5) })) return;
      const c = mesh(geo.coin, '#ffd24a', 1);
      return shot(c, from, hit, 28, null, () => { flash(hit, '#ffe070', 0.7); coins(to, 0.5, 5); });
    }
    if (sk.type === 'strike' && hit) {
      const look = { power_strike: ['Light', 0.6], backstab: ['Shadow', 0.6], hammer_blow: ['Earth', 0.7] }[id];
      if (look ? rich?.burstAt(look[0], hit, look[1]) : rich?.hit(id === 'shield_bash' ? 'blunt' : 'blade', hit.x, hit.y, hit.z, 1.6)) return;
      const color = { power_strike: '#ffcf60', backstab: '#ff4a6a', shield_bash: '#a8c8ff', hammer_blow: '#ff9a40' }[id] || '#ffffff';
      flash(hit, color, id === 'hammer_blow' || id === 'power_strike' ? 1.3 : 1);
      burst(hit, color, 12, 3);
      if (id === 'hammer_blow') ring(to, '#ff9a40', 0.3, 2.2, 0.5);
      return;
    }
    if (hit && !rich?.hit('magic', hit.x, hit.y, hit.z)) flash(hit, '#ffffff');
  }

  // A Unique Skill, in its own element's colours, bigger the further it has been let out
  function unique(sk, p, h, heading, from, to, hit, path) {
    const L = ELEMENT_LOOK[sk.element] || ELEMENT_LOOK.Light;
    const big = 1 + sk.tier * 0.25 + (sk.tier >= 6 ? 1.5 : 0);
    if (sk.type === 'bolt') {
      const end = hit || new THREE.Vector3(p.x + Math.sin(heading) * sk.reach, p.y + h * 0.6, p.z + Math.cos(heading) * sk.reach);
      if (rich?.shoot(sk.element, from, end, { scale: Math.min(2.2, big) })) return;
      spell(sk.element, from, end);
      return setTimeout(() => { flash(end, L.hit, big); burst(end, L.core, 10 + sk.tier * 4, 3 * big); }, 250);
    }
    if (sk.type === 'sweep') {
      if (rich?.novaAt(sk.element, p, sk.radius * Math.min(1.6, 0.8 + big * 0.2))) return;
      for (let i = 0; i < 3; i++) setTimeout(() => ring(p, i % 2 ? L.trail : L.core, 0.3, sk.radius * (0.6 + i * 0.2), 0.6, 0.15 + i * 0.3), i * 110);
      const n = 6 + sk.tier * 2;
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; burst(new THREE.Vector3(p.x + Math.sin(a) * sk.radius * 0.7, p.y + 0.4, p.z + Math.cos(a) * sk.radius * 0.7), L.core, 4, 2, 0.6, 3); }
      return aura(p, h, L.core, L.trail);
    }
    if (sk.type === 'dash') { dash(path, L.core, false); if (hit && !rich?.burstAt(sk.element, hit, Math.min(2, big))) flash(hit, L.hit, big); return; }
    if (sk.type === 'heal') return healRise(p, h, L.core, sk.element);
    if (sk.type === 'buff') { if (rich?.buffOn(sk.element, () => p, (h / 1.8) * Math.min(1.8, big))) return; aura(p, h, L.core, L.trail); return ring(p, L.hit, 0.4, 3 * big, 0.7, 0.2); }
    // a blow
    const at = hit || new THREE.Vector3(p.x + Math.sin(heading) * 1.5, p.y + h * 0.6, p.z + Math.cos(heading) * 1.5);
    if (rich?.burstAt(sk.element, at, Math.min(2.4, big * 0.9))) return;
    flash(at, L.hit, big * 1.2);
    burst(at, L.core, 12 + sk.tier * 3, 3 * big);
    ring(to || p, L.core, 0.3, 1.5 * big, 0.5, 0.2);
  }

  // A mage's spell in their own element, thrown from `from` to `to` (both Vector3)
  const ELEMENT_LOOK = {
    Fire: { core: '#ff7a1a', trail: '#ff9a3a', hit: '#ffb040' },
    Water: { core: '#3aa8ff', trail: '#8fd4ff', hit: '#bfe8ff' },
    Earth: { core: '#a07a4a', trail: '#7a5a3a', hit: '#c09a6a', rock: true },
    Wind: { core: '#d8f8e8', trail: '#e8fff4', hit: '#c8f0e0', swirl: true },
    Lightning: { core: '#fff27a', trail: '#ffffff', hit: '#fff8b0', zap: true },
    Nature: { core: '#6ad04a', trail: '#9aff7a', hit: '#c0ff9a' },
    Light: { core: '#fff2c0', trail: '#ffffff', hit: '#fff6d8' },
    Shadow: { core: '#7a3aa8', trail: '#3a1a5a', hit: '#a060d0' },
    Steel: { core: '#e4e8f0', trail: '#aab0bc', hit: '#ffffff' },
    Gold: { core: '#ffd24a', trail: '#ffe9a0', hit: '#fff2c0' },
  };
  function spell(element, from, to) {
    if (rich?.shoot(element, from, to)) return;
    const L = ELEMENT_LOOK[element] || ELEMENT_LOOK.Light;
    if (L.zap) {
      // lightning: a jagged bolt that's there at once and flickers out
      const pts = [];
      for (let i = 0; i <= 10; i++) {
        const q = from.clone().lerp(to, i / 10);
        if (i > 0 && i < 10) q.add(new THREE.Vector3((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6));
        pts.push(q);
      }
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineGlow(L.core));
      line.userData.disposeGeo = true;
      add(line, 0.25, (k) => { line.material.opacity = (1 - k) * (Math.random() > 0.3 ? 1 : 0.3); });
      flash(to, L.hit, 0.9);
      burst(to, L.hit, 10, 3, 0.4);
      return;
    }
    const g = new THREE.Group();
    const core = mesh(L.rock ? geo.shard : geo.ball, L.core, 1);
    core.scale.setScalar(L.rock ? 0.3 : 0.28);
    g.add(core);
    if (L.swirl) { const r = mesh(geo.ring, L.core, 0.8); r.scale.setScalar(0.45); g.add(r); }
    else { const halo = mesh(geo.ball, L.trail, 0.35); halo.scale.setScalar(0.45); g.add(halo); }
    shot(g, from, to, L.rock ? 22 : 28, (q) => puff(q, L.trail, 0.18, 0.35, L.rock ? -0.5 : 0.3), () => {
      flash(to, L.hit, 1);
      burst(to, L.hit, 12, 3, 0.6);
      if (L.rock) burst(to, '#6a5a4a', 8, 2.5, 0.7, 3);
    });
  }

  // The game's owner changed you (the admin board): a beam of light comes down from the sky round you,
  // a ring of light spreads at your feet and two climb up the beam, motes rise, and it all fades.
  // `feet()` is where you stand now (it follows you as you walk); `h` is your height.
  function blessing(feet, h) {
    const R = Math.max(0.5, h * 0.45), TOP = 60;
    const g = new THREE.Group();
    const outer = mesh(geo.pillar, '#ffe39a', 0), core = mesh(geo.pillar, '#fffbe6', 0);
    const foot = mesh(geo.ring, '#ffe39a', 0), climbs = [mesh(geo.ring, '#fff4c8', 0), mesh(geo.ring, '#fff4c8', 0)];
    foot.rotation.x = -Math.PI / 2;
    for (const r of climbs) { r.rotation.x = -Math.PI / 2; r.scale.setScalar(R * 1.15); }
    const motes = Array.from({ length: 12 }, (_, i) => {
      const m = mesh(geo.spark, '#fff1b0', 0);
      m.scale.setScalar(0.4);
      m.userData = { a: (i / 12) * Math.PI * 2, r: R * (0.5 + Math.random() * 0.5), y: Math.random() * h, v: 0.8 + Math.random() * 1.2 };
      return m;
    });
    g.add(outer, core, foot, ...climbs, ...motes);
    g.position.copy(feet());
    add(g, 3, (k, dt) => {
      g.position.copy(feet());
      // in for the first 0.4 s, held, out over the last second
      const a = Math.min(1, k / 0.13, (1 - k) / 0.33);
      // the beam comes down from the sky: its foot drops to the ground in that first moment
      const len = TOP * Math.min(1, k / 0.13);
      outer.scale.set(R, len, R); core.scale.set(R * 0.42, len, R * 0.42);
      outer.position.y = core.position.y = TOP - len / 2;
      outer.material.opacity = 0.2 * a; core.material.opacity = 0.42 * a;
      // where it lands, a ring spreads out over the ground
      const f = Math.max(0, Math.min(1, (k - 0.1) / 0.35));
      foot.position.y = 0.08; foot.scale.setScalar(R * (0.6 + 1.6 * (1 - (1 - f) ** 2)));
      foot.material.opacity = k < 0.1 ? 0 : 0.85 * (1 - f);
      climbs.forEach((r, i) => {
        const q = (k * 2 + i * 0.5) % 1;
        r.position.y = q * h * 1.25;
        r.material.opacity = 0.7 * a * Math.sin(q * Math.PI);
      });
      for (const m of motes) {
        const u = m.userData;
        u.y = (u.y + u.v * dt) % (h * 1.4); u.a += dt * 1.6;
        m.position.set(Math.cos(u.a) * u.r, u.y, Math.sin(u.a) * u.r);
        m.rotation.y += dt * 5;
        m.material.opacity = a;
      }
    });
  }

  function update(dt) {
    for (let i = live.length - 1; i >= 0; i--) {
      const e = live[i];
      e.t += dt;
      const k = Math.min(1, e.t / e.life);
      e.step(k, dt);
      if (k >= 1) {
        live.splice(i, 1);
        drop(e.obj);
      }
    }
  }
  // an effect is over: off the scene, its materials back to the spares (its own geometry thrown away)
  function drop(obj) {
    scene.remove(obj);
    obj.traverse((m) => { if (m.material) giveBack(m.material); if (m.userData.disposeGeo) m.geometry.dispose(); });
  }
  function clear() { for (const e of live) drop(e.obj); live.length = 0; }

  return { play, spell, blessing, update, clear };
}
