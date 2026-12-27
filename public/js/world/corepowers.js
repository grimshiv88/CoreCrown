// Core Powers in the world (data/corepowers.mjs): what each move does and how it looks. world.js
// hands its moves here from useSkill (a skill with `power` set), asks for the cloak and the
// hologram copies when the monsters look for you, lets a bubble or plating take a blow first, and
// draws other players' walls, bubbles and cloaks from what their game shares.
//
// Everything here is cheap: one shared material per look, a handful of meshes at a time (walls
// MAX_WALLS, copies MAX_DECOYS), all made once and reused, and nothing at all runs while no power
// is in use.
import * as THREE from 'three';
import { blocksSafe, lockFor } from '../data/corepowers.mjs';

const MAX_WALLS = 3;      // walls of your own standing at once (a new one takes the oldest's place)
const MAX_DECOYS = 4;
const WALL_POST = 0.5;    // the wall stops things as a row of posts this far apart
const LIFT_UP = 1.6;      // metres a lifted foe floats

// ---------- the look of hard light ----------
// A field: hexagon cells that glow at their edges, brighter where you see it side on, with a
// ripple running up it. Additive, so it never hides what is behind it.
function fieldMaterial(color, strength = 1) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(color) }, uFade: { value: 1 }, uHit: { value: 0 }, uStrength: { value: strength } },
    vertexShader: `
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vN = normalize(mat3(modelMatrix) * normal);
        vV = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      uniform float uTime, uFade, uHit, uStrength; uniform vec3 uColor;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      #include <logdepthbuf_pars_fragment>
      // distance to the nearest hexagon edge
      float hexEdge(vec2 p) {
        p *= vec2(1.0, 1.1547);
        vec2 a = mod(p, vec2(1.0, 1.732)) - vec2(0.5, 0.866);
        vec2 b = mod(p + vec2(0.5, 0.866), vec2(1.0, 1.732)) - vec2(0.5, 0.866);
        vec2 g = dot(a, a) < dot(b, b) ? a : b;
        g = abs(g);
        return 0.5 - max(dot(g, normalize(vec2(1.0, 1.732))), g.x);
      }
      void main() {
        #include <logdepthbuf_fragment>
        float e = hexEdge(vUv * vec2(9.0, 5.0));
        float line = smoothstep(0.06, 0.0, e);
        float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
        float wave = 0.5 + 0.5 * sin(vUv.y * 18.0 - uTime * 4.0);
        float a = (0.10 + line * 0.55 * (0.6 + 0.4 * wave) + rim * 0.5 + uHit * 0.6) * uFade * uStrength;
        // the edges of the sheet fade out, so it has no hard border
        a *= smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x) * smoothstep(0.0, 0.05, vUv.y) * smoothstep(1.0, 0.9, vUv.y);
        gl_FragColor = vec4(uColor * (1.0 + line + uHit), a);
      }`,
  });
}
// a soft glowing ring on the ground (a slam, a crush, a rift, a well)
function ringMaterial(color) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(color) }, uT: { value: 0 }, uSwirl: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uT, uSwirl; varying vec2 vUv;
      #include <logdepthbuf_pars_fragment>
      void main() {
        #include <logdepthbuf_fragment>
        vec2 p = vUv * 2.0 - 1.0; float r = length(p); float ang = atan(p.y, p.x);
        float band = smoothstep(0.18, 0.0, abs(r - mix(0.2, 1.0, uT)));
        float spokes = uSwirl * (0.5 + 0.5 * sin(ang * 6.0 + r * 10.0 - uT * 20.0)) * smoothstep(1.0, 0.2, r);
        float a = (band + spokes * 0.6) * (1.0 - uT) * smoothstep(1.0, 0.95, r);
        gl_FragColor = vec4(uColor * 1.6, a);
      }`,
  });
}

// the Gravity Well's dome: a glassy half-sphere standing over the well, with bands
// that spiral down and in towards its middle, as if everything is being drawn there
function wellMaterial(color) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(color) }, uFade: { value: 0 } },
    vertexShader: `
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vN = normalize(mat3(modelMatrix) * normal);
        vV = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      uniform float uTime, uFade; uniform vec3 uColor;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      #include <logdepthbuf_pars_fragment>
      void main() {
        #include <logdepthbuf_fragment>
        float ang = vUv.x * 6.2831853;
        float h = vUv.y;                       // 0 at the ground, 1 at the top
        // spiral bands sliding down the dome
        float spiral = 0.5 + 0.5 * sin(ang * 7.0 - h * 14.0 + uTime * 5.0);
        spiral = pow(spiral, 6.0);
        // rings that climb from the ground to the top and vanish there
        float climb = fract(h * 3.0 - uTime * 0.8);
        float rings = smoothstep(0.08, 0.0, abs(climb - 0.5) - 0.42) * (1.0 - h);
        float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.5);
        float base = smoothstep(0.12, 0.0, h);  // a bright seam where it meets the ground
        float a = (0.03 + spiral * 0.26 + rings * 0.3 + rim * 0.5 + base * 0.6) * uFade;
        gl_FragColor = vec4(uColor * (0.8 + spiral * 0.8 + base), a);
      }`,
  });
}

export function createCorePowers(ctx) {
  const { scene } = ctx;
  const live = [];          // effects playing out: { update(dt) -> false when done }
  const walls = [];         // { mesh, posts, until, hp, mine }
  const decoys = [];        // { mesh, until, hits }
  const lifted = [];        // { m, until }
  const state = { cloakUntil: 0, bubble: 0, bubbleUntil: 0, plateCut: 0, plateUntil: 0, disguiseUntil: 0, ambushFromCloak: false };
  const now = () => ctx.time();

  // ---------- shared meshes ----------
  const unitPlane = new THREE.PlaneGeometry(1, 1, 1, 1);
  const sphereGeo = new THREE.SphereGeometry(1, 32, 20);
  const ringGeo = new THREE.PlaneGeometry(2, 2);
  const domeGeo = new THREE.SphereGeometry(1, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  const spikeGeo = new THREE.ConeGeometry(0.22, 1.5, 6);
  const chainGeo = new THREE.TorusGeometry(0.75, 0.06, 6, 24);
  const steel = new THREE.MeshStandardMaterial({ color: 0x9aa0ad, metalness: 0.95, roughness: 0.28 });
  const holoGeo = new THREE.CapsuleGeometry(0.32, 1.1, 6, 12);
  const mats = new Map();
  const matFor = (kind, color, make) => { const k = `${kind}:${color}`; if (!mats.has(k)) mats.set(k, make(color)); return mats.get(k); };

  function ring(x, z, radius, color, secs = 0.6, swirl = 0) {
    const mat = ringMaterial(color);
    mat.uniforms.uSwirl.value = swirl;
    const mesh = new THREE.Mesh(ringGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.scale.setScalar(radius);
    mesh.position.set(x, ctx.heightAt(x, z) + 0.08, z);
    mesh.renderOrder = 3;
    scene.add(mesh);
    let t = 0;
    live.push({ update(dt) { t += dt / secs; mat.uniforms.uT.value = Math.min(1, t); if (t >= 1) { scene.remove(mesh); mat.dispose(); return false; } return true; } });
  }
  // a standing dome over a Gravity Well, for as long as its pull holds
  function wellDome(x, z, radius, secs, color) {
    const mat = wellMaterial(color);
    const mesh = new THREE.Mesh(domeGeo, mat);
    const y = ctx.heightAt(x, z);
    mesh.position.set(x, y, z);
    mesh.renderOrder = 4;
    scene.add(mesh);
    const core = new THREE.Mesh(sphereGeo, fieldMaterial(color, 1.6));
    core.position.set(x, y + radius * 0.35, z);
    core.renderOrder = 5;
    scene.add(core);
    let t = 0;
    const life = Math.max(1, Math.min(20, secs));
    live.push({ update(dt) {
      t += dt;
      const grow = Math.min(1, t / 0.35), out = Math.min(1, Math.max(0, (life - t) / 0.5));
      // it swells up out of the ground, then sinks back at the end
      mesh.scale.set(radius * (0.6 + 0.4 * grow), radius * 0.75 * grow * (0.4 + 0.6 * out), radius * (0.6 + 0.4 * grow));
      mat.uniforms.uTime.value = t;
      mat.uniforms.uFade.value = grow * out;
      const pulse = 0.35 + 0.08 * Math.sin(t * 9);
      core.scale.setScalar(pulse * grow * out + 0.001);
      core.material.uniforms.uTime.value = t;
      core.material.uniforms.uFade.value = out;
      if (t >= life) { scene.remove(mesh); scene.remove(core); mat.dispose(); core.material.dispose(); return false; }
      return true;
    } });
  }
  const forward = (d) => { const p = ctx.getPos(), h = ctx.getHeading(); return { x: p.x + Math.sin(h) * d, z: p.z + Math.cos(h) * d }; };
  const near = (x, z, r) => ctx.foesAround(x, z, r);
  const isPlayer = (m) => !!m.pvp;
  // a lock (pin) on a foe: monsters by the power's growth, players by the slower curve, bosses half
  let holdIds = null, holdAt = null; // the players this use reaches: the live server decides whom it holds
  function lock(m, sk, base, per) {
    if (isPlayer(m)) { (holdIds ||= []).push(m.pvp); return; } // (players: server/live/powers.js)
    const secs = lockFor(sk, base, per, false, !!(m.boss || m.chief));
    ctx.pin(m, secs);
    return secs;
  }
  // monsters only: the server moves players
  function moveFoe(m, x, z) {
    if (isPlayer(m) || m.duel || m.boss || m.wb) return;
    m.x = x; m.z = z;
  }

  // ---------- the moves ----------
  const MOVES = {
    // Invisibility
    ambush(sk) {
      const m = ctx.foeAt(ctx.reachNear() + 0.6);
      const cloaked = now() < state.cloakUntil;
      reveal();
      if (!m) return 'none';
      ctx.hit(m, sk.mult * (cloaked ? sk.cloakedMult || 1.5 : 1));
      if (cloaked) lock(m, sk, 0.8, 0.01);
      const p = ctx.getPos();
      ring(m.x, m.z, 1.4, sk.color, 0.4);
      ctx.spark(m.x, m.y + (m.height || 1.6) * 0.6, m.z, p);
      return 'ok';
    },
    decoy(sk) {
      const p = ctx.getPos(), h = ctx.getHeading(), n = Math.min(MAX_DECOYS, Math.round(sk.count || 2));
      clearDecoys();
      for (let i = 0; i < n; i++) {
        const a = h + Math.PI / 2 + (i / Math.max(1, n - 1)) * Math.PI - Math.PI / 2 + (n === 1 ? Math.PI / 2 : 0);
        const x = p.x + Math.sin(a) * 2.6, z = p.z + Math.cos(a) * 2.6;
        const mesh = new THREE.Group();
        const body = new THREE.Mesh(holoGeo, matFor('holo', sk.color, (c) => fieldMaterial(c, 1.4)));
        body.position.y = 0.9 * ctx.bodyH() / 1.8;
        body.scale.setScalar(ctx.bodyH() / 1.8);
        mesh.add(body);
        mesh.position.set(x, ctx.heightAt(x, z), z);
        scene.add(mesh);
        decoys.push({ mesh, until: now() + sk.secs, hits: sk.hits || 2, x, z });
      }
      ctx.share({ k: 'cpow', t: 'decoy', n, s: sk.secs, c: sk.color });
      return 'ok';
    },
    cloak(sk) {
      state.cloakUntil = now() + sk.secs;
      ctx.setCloak(true);
      ctx.share({ k: 'cpow', t: 'cloak', s: sk.secs });
      ctx.say(`${sk.name}: unseen for ${sk.secs.toFixed(1)} s`, 'exp');
      return 'ok';
    },
    disguise(sk) {
      state.disguiseUntil = now() + sk.secs;
      ctx.share({ k: 'cpow', t: 'disguise', s: sk.secs });
      ctx.say(`${sk.name}: you look like a townsperson. Attacking ends it, and your name still shows to anyone who looks at you`, 'exp');
      return 'ok';
    },
    // Force Field
    shove(sk) {
      const p = ctx.getPos(), h = ctx.getHeading();
      const foes = ctx.foesInFront(sk.reach, 0.9);
      for (const m of foes) {
        ctx.hit(m, sk.mult);
        const dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz) || 1;
        moveFoe(m, m.x + (dx / d) * sk.push, m.z + (dz / d) * sk.push);
      }
      const f = forward(sk.reach * 0.5);
      ring(f.x, f.z, sk.reach * 0.7, sk.color, 0.45);
      fieldFlash(p, h, sk.color, sk.reach);
      return foes.length ? 'ok' : 'ok';
    },
    wall(sk) {
      const f = forward(3.2);
      if (ctx.indoors() || blocksSafe(f.x, f.z, ctx.safeAt)) { ctx.say('A Field Wall can\'t stand this close to a town, a gate or a spawn', 'hurt'); return 'busy'; }
      raiseWall(f.x, f.z, ctx.getHeading(), sk.width, sk.height, sk.secs, sk.color, true);
      ctx.share({ k: 'cpow', t: 'wall', x: Math.round(f.x * 10) / 10, z: Math.round(f.z * 10) / 10, h: Math.round(ctx.getHeading() * 100) / 100, w: sk.width, ht: sk.height, s: sk.secs, c: sk.color });
      return 'ok';
    },
    bubble(sk) {
      state.bubble = Math.round(ctx.maxHp() * sk.pct / 100);
      state.bubbleUntil = now() + sk.secs;
      showBubble(sk.color);
      ctx.share({ k: 'cpow', t: 'bubble', s: sk.secs, c: sk.color });
      ctx.say(`${sk.name}: takes the next ${state.bubble} damage`, 'exp');
      return 'ok';
    },
    // Gravity
    crush(sk) {
      const at = ctx.aimPoint(sk.reach);
      for (const m of near(at.x, at.z, sk.radius)) { ctx.hit(m, sk.mult); if (!isPlayer(m)) m.slow = Math.max(m.slow || 0, sk.slow); }
      ring(at.x, at.z, sk.radius, sk.color, 0.5);
      ring(at.x, at.z, sk.radius * 0.6, '#ffffff', 0.35);
      ctx.shake(0.25);
      return 'ok';
    },
    pull(sk) {
      const c = forward(4);
      holdAt = c;
      const foes = near(c.x, c.z, sk.radius);
      let held = lockFor(sk, sk.pin, 0, false, false);
      for (const m of foes) {
        const dx = c.x - m.x, dz = c.z - m.z, d = Math.hypot(dx, dz);
        if (d > 1) moveFoe(m, m.x + (dx / d) * (d - 1), m.z + (dz / d) * (d - 1));
        held = Math.max(held, lock(m, sk, sk.pin, 0) || 0);
      }
      ring(c.x, c.z, sk.radius, sk.color, 0.9, 1);
      wellDome(c.x, c.z, sk.radius, held, sk.color);
      return 'ok';
    },
    lift(sk) {
      const p = ctx.getPos();
      if (blocksSafe(p.x, p.z, ctx.safeAt)) { ctx.say('Lift can\'t be used this close to a town, a gate or a spawn', 'hurt'); return 'busy'; }
      const foes = near(p.x, p.z, sk.radius);
      for (const m of foes) {
        const secs = lock(m, sk, sk.pin, 0);
        if (secs) lifted.push({ m, until: now() + secs, t: 0, drop: sk.mult || 0 });
      }
      ring(p.x, p.z, sk.radius, sk.color, 0.7, 0.6);
      return 'ok';
    },
    // Space (with Magnet)
    rift(sk) {
      const at = ctx.aimPoint(sk.reach);
      for (const m of near(at.x, at.z, sk.radius)) ctx.hit(m, sk.mult);
      riftSlash(at.x, at.z, ctx.getHeading(), sk.color);
      ring(at.x, at.z, sk.radius, sk.color, 0.4);
      return 'ok';
    },
    magnet(sk) {
      const m = ctx.foeAt(sk.reach);
      if (!m) return 'none';
      const p = ctx.getPos(), push = ctx.heavyWeapon();
      const dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz) || 1;
      if (push) moveFoe(m, m.x + (dx / d) * 6, m.z + (dz / d) * 6);
      else moveFoe(m, p.x + (dx / d) * 1.6, p.z + (dz / d) * 1.6);
      lock(m, sk, sk.pin, 0);
      beam(p, m, sk.color);
      return 'ok';
    },
    blink(sk) {
      const p = ctx.getPos(), h = ctx.getHeading();
      let got = 0;
      for (let d = 0.4; d <= sk.dist; d += 0.4) {
        const x = p.x + Math.sin(h) * d, z = p.z + Math.cos(h) * d;
        if (!ctx.openAt(x, z)) break;
        got = d;
      }
      if (got < 1) return 'busy';
      ring(p.x, p.z, 1.2, sk.color, 0.5, 1);
      ctx.moveTo(p.x + Math.sin(h) * got, p.z + Math.cos(h) * got);
      const q = ctx.getPos();
      ring(q.x, q.z, 1.2, sk.color, 0.5, 1);
      ctx.share({ k: 'cpow', t: 'blink', c: sk.color });
      return 'ok';
    },
    // Metal
    spikes(sk) {
      const p = ctx.getPos(), h = ctx.getHeading();
      const hitSet = new Set();
      for (let d = 1.2; d <= sk.reach; d += 0.9) {
        const x = p.x + Math.sin(h) * d, z = p.z + Math.cos(h) * d;
        spike(x, z, d * 0.03);
        for (const m of near(x, z, sk.width * 0.5)) if (!hitSet.has(m)) { hitSet.add(m); ctx.hit(m, sk.mult); }
      }
      ctx.shake(0.2);
      return 'ok';
    },
    chains(sk) {
      const m = ctx.foeAt(sk.reach);
      if (!m) return 'none';
      const secs = lock(m, sk, sk.pin, 0) || 1.5;
      chainUp(m, secs);
      return 'ok';
    },
    plating(sk) {
      state.plateCut = sk.pct / 100;
      state.plateUntil = now() + sk.secs;
      plateFlash();
      ctx.share({ k: 'cpow', t: 'plate', s: sk.secs });
      ctx.say(`${sk.name}: ${sk.pct}% less damage for ${sk.secs.toFixed(1)} s`, 'exp');
      return 'ok';
    },
  };

  // ---------- looks ----------
  function raiseWall(x, z, heading, width, height, secs, color, mine) {
    if (mine) { const own = walls.filter((w) => w.mine); if (own.length >= MAX_WALLS) dropWall(own[0]); }
    const mat = fieldMaterial(color);
    const mesh = new THREE.Mesh(unitPlane, mat);
    mesh.scale.set(width, height, 1);
    const y = ctx.heightAt(x, z);
    mesh.position.set(x, y + height / 2, z);
    mesh.rotation.y = heading;
    mesh.renderOrder = 4;
    scene.add(mesh);
    // the posts it stops things with (a row across, data/land colliders), only for walls in your own game
    const posts = [];
    const ax = Math.cos(heading), az = -Math.sin(heading);
    for (let s = -width / 2 + WALL_POST / 2; s <= width / 2; s += WALL_POST) posts.push({ x: x + ax * s, z: z + az * s, r: WALL_POST * 0.6, kind: 'field' });
    ctx.colliders.add(posts);
    const w = { mesh, mat, posts, until: now() + secs, born: now(), mine };
    walls.push(w);
    return w;
  }
  function dropWall(w) {
    const i = walls.indexOf(w);
    if (i < 0) return;
    walls.splice(i, 1);
    ctx.colliders.remove(w.posts);
    scene.remove(w.mesh);
    w.mat.dispose();
  }
  let bubbleMesh = null;
  function showBubble(color) {
    if (!bubbleMesh) { bubbleMesh = new THREE.Mesh(sphereGeo, fieldMaterial(color, 0.9)); bubbleMesh.renderOrder = 4; scene.add(bubbleMesh); }
    bubbleMesh.material.uniforms.uColor.value.set(color);
    bubbleMesh.visible = true;
  }
  function fieldFlash(p, h, color, reach) {
    const mat = fieldMaterial(color, 1.2);
    const mesh = new THREE.Mesh(unitPlane, mat);
    mesh.scale.set(3, 2.2, 1);
    mesh.rotation.y = h;
    scene.add(mesh);
    let t = 0;
    live.push({ update(dt) {
      t += dt / 0.35;
      const d = 0.8 + t * reach;
      mesh.position.set(p.x + Math.sin(h) * d, ctx.heightAt(p.x, p.z) + 1.1, p.z + Math.cos(h) * d);
      mesh.scale.set(3 + t * 3, 2.2 + t, 1);
      mat.uniforms.uFade.value = 1 - t;
      if (t >= 1) { scene.remove(mesh); mat.dispose(); return false; }
      return true;
    } });
  }
  function riftSlash(x, z, h, color) {
    const mat = fieldMaterial(color, 2);
    const mesh = new THREE.Mesh(unitPlane, mat);
    mesh.scale.set(0.25, 3.2, 1);
    mesh.position.set(x, ctx.heightAt(x, z) + 1.4, z);
    mesh.rotation.set(0, h + Math.PI / 2, 0.5);
    scene.add(mesh);
    let t = 0;
    live.push({ update(dt) { t += dt / 0.5; mesh.scale.x = 0.25 + Math.sin(Math.min(1, t) * Math.PI) * 1.6; mat.uniforms.uFade.value = 1 - t; if (t >= 1) { scene.remove(mesh); mat.dispose(); return false; } return true; } });
  }
  function beam(p, m, color) {
    const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending });
    const line = new THREE.Line(geo, mat);
    scene.add(line);
    let t = 0;
    live.push({ update(dt) {
      t += dt / 0.6;
      const a = ctx.getPos();
      geo.attributes.position.setXYZ(0, a.x, a.y + ctx.bodyH() * 0.6, a.z);
      geo.attributes.position.setXYZ(1, m.x, (m.y || 0) + (m.height || 1.6) * 0.6, m.z);
      geo.attributes.position.needsUpdate = true;
      mat.opacity = 1 - t;
      if (t >= 1) { scene.remove(line); geo.dispose(); mat.dispose(); return false; }
      return true;
    } });
  }
  function spike(x, z, delay) {
    const mesh = new THREE.Mesh(spikeGeo, steel);
    const y = ctx.heightAt(x, z);
    mesh.position.set(x, y - 1, z);
    mesh.rotation.set((Math.random() - 0.5) * 0.4, Math.random() * 6, (Math.random() - 0.5) * 0.4);
    scene.add(mesh);
    let t = -delay;
    live.push({ update(dt) {
      t += dt;
      const up = t < 0 ? 0 : t < 0.12 ? t / 0.12 : t < 0.9 ? 1 : Math.max(0, 1 - (t - 0.9) / 0.4);
      mesh.position.y = y - 1 + up * 1.55;
      if (t > 1.3) { scene.remove(mesh); return false; }
      return true;
    } });
  }
  function chainUp(m, secs) {
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(chainGeo, steel); r.rotation.x = Math.PI / 2; r.position.y = 0.4 + i * 0.45; g.add(r); }
    scene.add(g);
    let t = 0;
    live.push({ update(dt) {
      t += dt;
      const s = Math.max(0.6, (m.radius || 0.5) * 1.3);
      g.scale.set(s, 1, s);
      g.position.set(m.x, m.y || 0, m.z);
      g.rotation.y += dt * 1.5;
      if (t > secs || m.dead) { scene.remove(g); return false; }
      return true;
    } });
  }
  function plateFlash() {
    const mesh = new THREE.Mesh(sphereGeo, new THREE.MeshStandardMaterial({ color: 0xb9bfcc, metalness: 1, roughness: 0.2, transparent: true, opacity: 0.55 }));
    scene.add(mesh);
    let t = 0;
    live.push({ update(dt) {
      t += dt / 0.5;
      const p = ctx.getPos();
      mesh.position.set(p.x, p.y + ctx.bodyH() * 0.5, p.z);
      mesh.scale.set(0.6, ctx.bodyH() * 0.55, 0.6).multiplyScalar(1.4 - t * 0.4);
      mesh.material.opacity = 0.55 * (1 - t);
      if (t >= 1) { scene.remove(mesh); mesh.material.dispose(); return false; }
      return true;
    } });
  }
  function clearDecoys() { for (const d of decoys.splice(0)) scene.remove(d.mesh); }
  function reveal() { if (state.cloakUntil > now()) { state.cloakUntil = 0; ctx.setCloak(false); ctx.share({ k: 'cpow', t: 'reveal' }); } state.disguiseUntil = 0; }

  // ---------- each frame ----------
  function update(dt) {
    const t = now();
    for (let i = live.length - 1; i >= 0; i--) if (!live[i].update(dt)) live.splice(i, 1);
    for (const w of [...walls]) {
      const left = w.until - t;
      w.mat.uniforms.uTime.value = t;
      w.mat.uniforms.uFade.value = Math.min(1, (t - w.born) * 4, left * 2);
      if (left <= 0) dropWall(w);
    }
    for (const d of [...decoys]) {
      if (t > d.until || d.hits <= 0) { scene.remove(d.mesh); decoys.splice(decoys.indexOf(d), 1); continue; }
      d.mesh.children[0].material.uniforms.uTime.value = t;
      d.mesh.rotation.y += dt * 0.6;
    }
    for (let i = lifted.length - 1; i >= 0; i--) {
      const L = lifted[i];
      L.t += dt;
      const up = Math.min(1, L.t * 3) * LIFT_UP + Math.sin(L.t * 3) * 0.08;
      if (L.m.body) L.m.body.position.y += up;
      if (t > L.until || L.m.dead) { if (L.drop && !L.m.dead) ctx.hit(L.m, L.drop); lifted.splice(i, 1); }
    }
    if (state.cloakUntil && t > state.cloakUntil) { state.cloakUntil = 0; ctx.setCloak(false); ctx.say('You can be seen again', 'note'); }
    if (bubbleMesh?.visible) {
      if (t > state.bubbleUntil || state.bubble <= 0) { bubbleMesh.visible = false; state.bubble = 0; }
      else { const p = ctx.getPos(); bubbleMesh.position.set(p.x, p.y + ctx.bodyH() * 0.5, p.z); bubbleMesh.scale.setScalar(ctx.bodyH() * 0.75); bubbleMesh.material.uniforms.uTime.value = t; bubbleMesh.material.uniforms.uHit.value = Math.max(0, bubbleMesh.material.uniforms.uHit.value - dt * 3); }
    }
    others.update(dt, t);
  }

  // ---------- other players' powers, as their games share them ----------
  const others = (() => {
    const fx = new Map(); // player id -> { bubble, cloak, until }
    const veiled = new Map(); // player id -> the player, while their cloak (or disguise) lasts
    const hideNow = (o) => ctx.setOtherHidden(o, o.cloakUntil > now() && !(o.scanUntil > now()));
    return {
      apply(m, o) {
        if (!o) return;
        if (m.t === 'wall' && Number.isFinite(m.x) && Number.isFinite(m.z)) {
          const w = raiseWall(m.x, m.z, Number(m.h) || 0, Math.min(12, Number(m.w) || 6), Math.min(6, Number(m.ht) || 3), Math.min(30, Number(m.s) || 6), String(m.c || '#5fb8ff').slice(0, 9), false);
          w.from = o.id;
        } else if (m.t === 'bubble') {
          const e = fx.get(o.id) || {};
          if (!e.bubble) { e.bubble = new THREE.Mesh(sphereGeo, fieldMaterial(String(m.c || '#5fb8ff').slice(0, 9), 0.9)); scene.add(e.bubble); }
          e.bubbleUntil = now() + Math.min(30, Number(m.s) || 8);
          e.o = o; fx.set(o.id, e);
        } else if (m.t === 'cloak' || m.t === 'disguise') {
          o.cloakUntil = now() + Math.min(m.t === 'cloak' ? 30 : 0, Number(m.s) || 4);
          veiled.set(o.id, o);
          hideNow(o);
        } else if (m.t === 'reveal') { o.cloakUntil = 0; veiled.delete(o.id); ctx.setOtherHidden(o, false); }
        else if (m.t === 'blink') ring(o.x, o.z, 1.2, String(m.c || '#7cf0d8').slice(0, 9), 0.5, 1);
        // the look of their attack or control move (only for show: their game and the server do the rest)
        else if (m.t === 'fx' && Number.isFinite(m.x) && Number.isFinite(m.z) && Math.hypot(m.x - o.x, m.z - o.z) < 20) {
          const c = String(m.c || '#ffffff').slice(0, 9), ty = String(m.ty || '');
          if (ty === 'spikes') { const h = Number(m.h) || 0; for (let d = 1.2; d <= 10; d += 0.9) spike(o.x + Math.sin(h) * d, o.z + Math.cos(h) * d, d * 0.03); }
          else if (ty === 'rift') riftSlash(m.x, m.z, Number(m.h) || 0, c);
          else if (ty === 'pull') {
            // their well stands 4 m in front of them, as in their own game
            const h = Number(m.h) || 0, x = o.x + Math.sin(h) * 4, z = o.z + Math.cos(h) * 4;
            ring(x, z, 8, c, 0.9, 1);
            wellDome(x, z, 8, 2, c);
          }
          else if (['crush', 'lift', 'shove'].includes(ty)) ring(ty === 'lift' ? o.x : m.x, ty === 'lift' ? o.z : m.z, ty === 'pull' ? 8 : ty === 'lift' ? 4 : 3, c, 0.7, ty === 'pull' || ty === 'lift' ? 1 : 0);
        }
      },
      // a Scanner pulse: cloaked players within reach can be seen until it fades
      scan(x, z, r, secs) {
        let n = 0;
        for (const o of veiled.values()) {
          const q = ctx.otherPos?.(o.id) || o;
          if (o.cloakUntil <= now() || Math.hypot(q.x - x, q.z - z) > r + 15) continue; // (their last known spot: the server sends where they really are)
          o.scanUntil = now() + secs; hideNow(o); n++;
          ring(q.x, q.z, 1, '#7fffd4', 0.8);
        }
        return n;
      },
      update(dt, t) {
        for (const [id, o] of veiled) {
          if (o.cloakUntil <= t) { veiled.delete(id); ctx.setOtherHidden(o, false); }
          else if (o.scanUntil && o.scanUntil <= t) { o.scanUntil = 0; hideNow(o); }
        }
        for (const [id, e] of fx) {
          if (e.bubble) {
            if (t > e.bubbleUntil) { scene.remove(e.bubble); e.bubble.material.dispose(); fx.delete(id); continue; }
            e.bubble.position.set(e.o.x, e.o.y + (e.o.height || 1.8) * 0.5, e.o.z);
            e.bubble.scale.setScalar((e.o.height || 1.8) * 0.75);
            e.bubble.material.uniforms.uTime.value = t;
          }
        }
      },
    };
  })();

  return {
    // use a move (a skill with `power` set): 'ok', 'none' (nothing to aim at) or 'busy'
    use(sk) {
      const play = MOVES[sk.type];
      if (!play) return 'busy';
      if (sk.slot === 'attack' && sk.type !== 'ambush') reveal();
      holdIds = null; holdAt = null;
      const out = play(sk);
      // players it reached: the server checks and holds them (and tells everyone who sees them)
      if (out === 'ok' && holdIds?.length) ctx.holdPlayers?.(sk.id, [...new Set(holdIds)], holdAt);
      holdIds = null; holdAt = null;
      return out;
    },
    update,
    // the monsters look for you: cloaked, they can't see you; with copies out, they go for one of them
    cloaked: () => now() < state.cloakUntil,
    disguised: () => now() < state.disguiseUntil,
    decoyAt: () => (decoys.length ? decoys[0] : null),
    // a monster's blow on you lands on a copy first, if it was aimed at one
    decoyTakes() {
      const d = decoys[0];
      if (!d) return false;
      d.hits--;
      ring(d.x, d.z, 0.8, '#9fd8ff', 0.3);
      return true;
    },
    // what of a blow gets through your bubble and plating
    absorb(dmg) {
      const t = now();
      let left = dmg;
      if (t < state.plateUntil) left = Math.round(left * (1 - state.plateCut));
      if (state.bubble > 0 && t < state.bubbleUntil) {
        const took = Math.min(state.bubble, left);
        state.bubble -= took; left -= took;
        if (bubbleMesh) bubbleMesh.material.uniforms.uHit.value = 1;
        if (state.bubble <= 0) ctx.say('Your Field Bubble breaks', 'note');
      }
      return Math.max(0, left);
    },
    // you struck at something: the cloak and the disguise end
    struck: reveal,
    fromOther: (m, o) => others.apply(m, o),
    // a Scanner pulse: the live server starts sending where cloaked players in reach are (server/live/powers.js)
    scanReveal: (x, z, r, secs) => { ctx.share({ k: 'cpow', t: 'scan', x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, r, s: secs }); return others.scan(x, z, r, secs); },
    // the server held a player near you: a Lift floats them, any hold shows a ring where they stand
    heldOther(o, m, t) {
      const c = String(m.c || '#b48cff').slice(0, 9);
      ring(o.x, o.z, 1.2, c, Math.min(3, Number(m.secs) || 1), 1);
      if (m.k === 'lift') ctx.liftOther?.(o.id, Math.min(20, Number(m.secs) || 1));
    },
    clear() {
      for (const w of [...walls]) dropWall(w);
      clearDecoys();
      lifted.length = 0;
      state.cloakUntil = 0; state.bubble = 0; state.plateUntil = 0; state.disguiseUntil = 0;
      if (bubbleMesh) bubbleMesh.visible = false;
    },
  };
}
