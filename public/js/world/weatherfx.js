// What the weather looks like: falling rain, snow, blowing sand and ash; lightning; the tornado's
// funnel; and the colour and thickness it gives the air. (What the weather IS at a spot is worked
// out in data/weather.mjs, the same for every player; what it does to you is in hazards.js.)
//
// Cost: the rain (or snow, sand, ash) is one drawn thing however hard it falls: every drop is
// moved by the graphics card, none by the game. How many there are follows the graphics setting
// (quality.js `drops`), so a phone draws a fraction of what a computer does.
import * as THREE from 'three';
import { weatherFor, groundFor, hazeIn, TWISTER } from '../data/weather.mjs';

// how each thing falls: metres a second down, how much the wind carries it, the size of a drop
// (long, wide), the box round the camera it fills (wide, tall), and its colour
const FALLS = {
  rain: { down: 17, blown: 7, long: 0.9, wide: 0.03, box: [34, 22], flutter: 0, color: [0.66, 0.72, 0.8], alpha: 0.36, share: 1 },
  snow: { down: 1.6, blown: 9, long: 0.075, wide: 0.075, box: [28, 16], flutter: 0.5, color: [1, 1, 1], alpha: 0.9, share: 0.8 },
  sand: { down: 0.6, blown: 21, long: 0.5, wide: 0.03, box: [26, 9], flutter: 0.25, color: [0.86, 0.7, 0.45], alpha: 0.55, share: 1 },
  ash: { down: 1.1, blown: 4, long: 0.06, wide: 0.06, box: [28, 16], flutter: 0.7, color: [0.3, 0.28, 0.27], alpha: 0.85, share: 0.6 },
};
// the colour each weather gives the sky and the far land (by full daylight)
const VEIL = { rain: [0.6, 0.64, 0.69], storm: [0.27, 0.3, 0.35], snow: [0.86, 0.88, 0.92], sand: [0.8, 0.62, 0.38], ash: [0.34, 0.31, 0.3], fog: [0.78, 0.8, 0.82] };
const NOW = ['rain', 'snow', 'dust', 'severe', 'thunder', 'fog', 'overcast', 'wind', 'heat', 'cold'];

function fallMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, // (each drop is a flat strip turned to the camera)
    uniforms: {
      shift: { value: new THREE.Vector3() }, box: { value: new THREE.Vector3(30, 20, 30) }, way: { value: new THREE.Vector3(0, -1, 0) },
      size: { value: new THREE.Vector2(0.02, 0.9) }, flutter: { value: 0 }, time: { value: 0 }, color: { value: new THREE.Color() }, alpha: { value: 0 },
    },
    vertexShader: `
      attribute vec3 seed;
      uniform vec3 shift; uniform vec3 box; uniform vec3 way; uniform vec2 size; uniform float flutter; uniform float time;
      varying vec2 vUv; varying float vFade;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main() {
        vUv = uv;
        // each drop keeps its own place in a box that travels with the camera: as the box moves on,
        // a drop leaving one side comes back in on the other
        vec3 p = mod(seed * box + shift, box) - box * 0.5;
        p.xz += vec2(sin(time * 1.3 + seed.x * 40.0), cos(time * 1.1 + seed.z * 40.0)) * flutter;
        vec3 c = (modelViewMatrix * vec4(p, 1.0)).xyz;
        vec3 along = normalize(mat3(modelViewMatrix) * way);
        vec3 side = normalize(cross(along, c));
        c += along * (uv.y - 0.5) * size.y + side * (uv.x - 0.5) * size.x;
        float d = length(c);
        vFade = smoothstep(0.8, 3.5, d) * (1.0 - smoothstep(box.x * 0.34, box.x * 0.5, d));
        gl_Position = projectionMatrix * vec4(c, 1.0);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      uniform vec3 color; uniform float alpha;
      varying vec2 vUv; varying float vFade;
      #include <logdepthbuf_pars_fragment>
      void main() {
        #include <logdepthbuf_fragment>
        vec2 q = abs(vUv - 0.5) * 2.0;
        float a = (1.0 - q.x * q.x) * (1.0 - q.y * q.y) * alpha * vFade;
        if (a < 0.01) discard;
        gl_FragColor = vec4(color, a);
        #include <colorspace_fragment>
      }`,
  });
}

// The funnel: a tube that widens as it climbs and leans as it goes, with dark bands winding up it
function funnelMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    uniforms: {
      time: { value: 0 }, color: { value: new THREE.Color() }, power: { value: 1 }, wide: { value: new THREE.Vector2(5, 70) }, tall: { value: TWISTER.tall },
      haze: { value: new THREE.Color() }, thick: { value: 0 }, // (the air's colour and thickness: it fades into the haze far off, but stays darker than the sky)
    },
    vertexShader: `
      uniform float time; uniform vec2 wide; uniform float tall;
      varying vec2 vAt; varying float vEdge; varying float vFar;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main() {
        float y = position.y;
        float r = mix(wide.x, wide.y, pow(y, 2.2)) * (1.0 + 0.08 * sin(y * 19.0 - time * 4.0));
        vec3 p = vec3(position.x * r, y * tall, position.z * r);
        p.xz += vec2(sin(y * 3.1 + time * 0.6), cos(y * 2.3 + time * 0.45)) * 26.0 * y * (1.0 - y * 0.5);
        vAt = vec2(atan(position.z, position.x), y);
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        vec3 n = normalize(normalMatrix * vec3(position.x, 0.0, position.z));
        vEdge = abs(dot(n, normalize(-mvPosition.xyz)));
        gl_Position = projectionMatrix * mvPosition;
        vFar = length(mvPosition.xyz);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      uniform float time; uniform vec3 color; uniform float power; uniform vec3 haze; uniform float thick;
      varying vec2 vAt; varying float vEdge; varying float vFar;
      #include <logdepthbuf_pars_fragment>
      void main() {
        #include <logdepthbuf_fragment>
        float band = 0.5 + 0.5 * sin(vAt.x * 3.0 + vAt.y * 26.0 - time * 7.0);
        float wisp = 0.5 + 0.5 * sin(vAt.x * 7.0 - vAt.y * 61.0 + time * 11.0);
        float a = (0.64 + 0.24 * band + 0.12 * wisp) * smoothstep(0.0, 0.3, vEdge) * smoothstep(0.0, 0.03, vAt.y) * (1.0 - smoothstep(0.82, 1.0, vAt.y)) * power;
        float lost = 1.0 - exp(-pow(vFar * thick * 0.45, 2.0));
        gl_FragColor = vec4(mix(color * (0.75 + 0.35 * band), haze, lost), a * 0.94 * (1.0 - lost * lost * 0.85));
        #include <colorspace_fragment>
      }`,
  });
}

export function createWeatherFx({ scene, camera, heightAt, drops, rich = null }) {
  // ---------- what is falling ----------
  const MAX = 3200;
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const seeds = new Float32Array(MAX * 3);
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
  geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 3));
  const fallMat = fallMaterial();
  const fall = new THREE.Mesh(geo, fallMat);
  fall.frustumCulled = false;
  fall.renderOrder = 5;
  fall.visible = false;
  scene.add(fall);
  let most = drops, falling = 'rain', amount = 0;
  const travel = new THREE.Vector3(), vel = new THREE.Vector3();

  // ---------- lightning ----------
  const SEG = 14, BOLTS = 3; // (a main stroke and two forks)
  const boltGeo = new THREE.BufferGeometry();
  boltGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SEG * BOLTS * 6 * 3), 3));
  const bolt = new THREE.Mesh(boltGeo, new THREE.MeshBasicMaterial({ color: '#e8f0ff', transparent: true, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  bolt.frustumCulled = false;
  bolt.visible = false;
  scene.add(bolt);
  // the ring of sparks on the ground where a bolt is about to fall on you
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 1, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#bcd6ff', transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: THREE.AdditiveBlending }));
  ring.visible = false;
  scene.add(ring);
  let boltLeft = 0, flash = 0, ringLeft = 0, light = 1;
  const a3 = new THREE.Vector3(), b3 = new THREE.Vector3(), side3 = new THREE.Vector3();
  function stroke(arr, at, from, to, width, kinks) {
    // a jagged line of flat strips, turned to face the camera
    side3.subVectors(camera.position, from).setY(0).normalize().cross(a3.set(0, 1, 0)).multiplyScalar(width);
    a3.copy(from);
    for (let i = 1; i <= SEG; i++) {
      const k = i / SEG;
      b3.lerpVectors(from, to, k);
      if (i < SEG) { b3.x += (Math.random() - 0.5) * kinks; b3.z += (Math.random() - 0.5) * kinks; }
      const w = 1 - k * 0.5;
      for (const [p, s] of [[a3, -1], [a3, 1], [b3, 1], [a3, -1], [b3, 1], [b3, -1]]) { arr[at++] = p.x + side3.x * s * w; arr[at++] = p.y; arr[at++] = p.z + side3.z * s * w; }
      a3.copy(b3);
    }
    return at;
  }
  // a bolt of lightning down to (x, y, z); gives how bright it is from here (0 to 1)
  function strike(x, y, z) {
    const d = Math.hypot(camera.position.x - x, camera.position.z - z);
    const arr = boltGeo.attributes.position.array, width = Math.max(0.12, d * 0.0035);
    const top = new THREE.Vector3(x + (Math.random() - 0.5) * 160, y + 520, z + (Math.random() - 0.5) * 160), foot = new THREE.Vector3(x, y, z);
    let at = stroke(arr, 0, top, foot, width, 30);
    for (let f = 1; f < BOLTS; f++) {
      const k = 0.25 + Math.random() * 0.4, from = new THREE.Vector3().lerpVectors(top, foot, k);
      const to = from.clone().add(new THREE.Vector3((Math.random() - 0.5) * 220, -(90 + Math.random() * 120), (Math.random() - 0.5) * 220));
      at = stroke(arr, at, from, to, width * 0.5, 18);
    }
    boltGeo.attributes.position.needsUpdate = true;
    bolt.visible = true;
    boltLeft = 0.24;
    const bright = Math.max(0.25, 1 - d / 1100);
    flash = Math.max(flash, bright);
    rich?.strike(x, y, z); // (where it lands: the blinding burst, arcs over the ground, sparks and smoke)
    return bright;
  }
  function warnAt(x, y, z, secs) { ring.position.set(x, y + 0.08, z); ring.visible = true; ringLeft = secs; }

  // ---------- tornadoes ----------
  const funnelGeo = new THREE.CylinderGeometry(1, 1, 1, 20, 22, true).translate(0, 0.5, 0);
  const debrisGeo = new THREE.BoxGeometry(0.5, 0.18, 0.35);
  const funnels = []; // { group, mat, debris, id }
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), s4 = new THREE.Vector3(), p4 = new THREE.Vector3();
  function funnelFor(i) {
    while (funnels.length <= i) {
      const mat = funnelMaterial();
      const group = new THREE.Group();
      const tube = new THREE.Mesh(funnelGeo, mat);
      tube.frustumCulled = false;
      tube.renderOrder = 4;
      const debris = new THREE.InstancedMesh(debrisGeo, new THREE.MeshLambertMaterial({ color: '#3b332b' }), 36);
      debris.frustumCulled = false;
      group.add(tube, debris);
      group.visible = false;
      scene.add(group);
      funnels.push({ group, mat, debris });
    }
    return funnels[i];
  }
  // draw the tornadoes that are about (`list` from weather.mjs twistersNear)
  function showTwisters(list, t, fog) {
    for (let i = 0; i < Math.max(list.length, funnels.length); i++) {
      const tw = list[i];
      if (!tw) { funnels[i].group.visible = false; continue; }
      const f = funnelFor(i);
      f.group.visible = true;
      f.group.position.set(tw.x, heightAt(tw.x, tw.z) - 1, tw.z);
      const u = f.mat.uniforms;
      u.time.value = t + (tw.id % 97);
      u.power.value = tw.power;
      u.color.value.setRGB(...(tw.dry ? [0.5, 0.38, 0.22] : [0.13, 0.14, 0.16])).multiplyScalar(0.3 + 0.7 * light);
      u.haze.value.copy(fog.color);
      u.thick.value = fog.density;
      u.wide.value.set(3 + 3 * tw.power, 55 + 25 * tw.power);
      // what it has torn up, whirling round its foot (only drawn when you are near enough to see it)
      const near = Math.hypot(camera.position.x - tw.x, camera.position.z - tw.z) < 500;
      f.debris.visible = near;
      if (near) {
        for (let j = 0; j < f.debris.count; j++) {
          const h = (j * 0.618 + t * (0.05 + (j % 5) * 0.012)) % 1, r = 5 + h * 22 + (j % 3) * 2, a = t * (3.4 - h * 1.8) + j * 2.4;
          p4.set(Math.cos(a) * r, 1 + h * 46, Math.sin(a) * r);
          m4.compose(p4, q4.setFromEuler(e4.set(a * 2, a * 3, a)), s4.setScalar((1 + (j % 4) * 0.5) * tw.power));
          f.debris.setMatrixAt(j, m4);
        }
        f.debris.instanceMatrix.needsUpdate = true;
      }
    }
  }

  // ---------- the weather here, eased from one moment to the next ----------
  const now = { kind: 'clear', carries: 'sand', wx: 0.8, wz: 0.6 };
  for (const k of NOW) now[k] = 0;
  const want = {};
  let sampled = -1e9, ground = null, groundAt = null, first = true;
  const veil = new THREE.Color(), grey = new THREE.Color();
  const look = { veil, cloud: 0, murk: 0, haze: 0, dim: 0, flash: 0 };

  // call every frame. `outdoors` false hides everything (in a building, a cave, under water)
  // (gloom: 0..1, how deep you are in a city's Dump, where the air is thick and the light poor)
  function tick(dt, t, pos, ms, outdoors, daylight, gloom = 0) {
    // the weather over you, asked for twice a second (and what the land is like, when you have moved)
    if (t - sampled > 0.5) {
      sampled = t;
      if (!groundAt || Math.hypot(pos.x - groundAt.x, pos.z - groundAt.z) > 60) { ground = groundFor(pos.x, pos.z); groundAt = { x: pos.x, z: pos.z }; }
      weatherFor(ground.biome, ground.h, pos.x, pos.z, ms, want);
    }
    light = daylight;
    const ease = first ? 1 : Math.min(1, dt * 0.35);
    first = false;
    for (const k of NOW) now[k] += (want[k] - now[k]) * ease;
    now.kind = want.kind; now.carries = want.carries; now.wx = want.wx; now.wz = want.wz;

    // the air: its colour, and how far you see through it
    const storm = now.thunder, parts = [[VEIL.rain, now.rain * (1 - storm)], [VEIL.storm, Math.max(now.rain * storm, now.overcast * 0.4)], [VEIL.snow, now.snow], [VEIL[now.carries], now.dust], [VEIL.fog, now.fog]];
    let sum = 0;
    veil.setRGB(0, 0, 0);
    for (const [c, w] of parts) { veil.r += c[0] * w; veil.g += c[1] * w; veil.b += c[2] * w; sum += w; }
    if (sum > 0) veil.multiplyScalar(1 / sum); else veil.setRGB(...VEIL.rain);
    veil.multiplyScalar(0.2 + 0.8 * daylight);
    look.haze = hazeIn(now) + 0.0022 * gloom;
    look.cloud = now.overcast;
    look.murk = Math.min(1, look.haze / 0.012);
    look.dim = Math.min(0.85, 0.45 * now.overcast + 0.2 * now.rain + 0.2 * storm + 0.3 * gloom);
    flash = Math.max(0, flash - dt * 4);
    look.flash = flash * (0.6 + 0.4 * Math.sin(t * 90)); // (it flickers)

    if (boltLeft > 0) { boltLeft -= dt; bolt.visible = boltLeft > 0 && Math.sin(boltLeft * 80) > -0.3; }
    if (ringLeft > 0) { ringLeft -= dt; ring.visible = ringLeft > 0; ring.material.opacity = 0.5 + 0.5 * Math.sin(t * 40); ring.rotation.y = t * 9; }

    // what falls: one kind at a time (changing over, the old one thins out first)
    const kind = now.rain > 0.02 ? 'rain' : now.snow > 0.02 ? 'snow' : now.dust > 0.02 ? now.carries : null;
    const much = kind === 'rain' ? now.rain : kind === 'snow' ? now.snow : kind ? now.dust : 0;
    if (kind && kind !== falling && amount < 0.03) falling = kind;
    amount += ((kind === falling ? much : 0) - amount) * Math.min(1, dt * 1.5);
    fall.visible = outdoors && amount > 0.02 && most > 0;
    if (fall.visible) {
      const f = FALLS[falling], u = fallMat.uniforms, blown = f.blown * (0.4 + now.wind);
      vel.set(now.wx * blown, -f.down, now.wz * blown);
      travel.addScaledVector(vel, dt);
      u.box.value.set(f.box[0], f.box[1], f.box[0]);
      // (where the box has got to, less where the camera is: kept small, so far from the middle of
      // the world the drops don't shake)
      u.shift.value.set(wrap(travel.x - camera.position.x, f.box[0]), wrap(travel.y - camera.position.y, f.box[1]), wrap(travel.z - camera.position.z, f.box[0]));
      u.way.value.copy(vel).normalize();
      u.size.value.set(f.wide, f.long);
      u.flutter.value = f.flutter;
      u.time.value = t;
      u.color.value.setRGB(...f.color).multiplyScalar(0.25 + 0.75 * daylight).lerp(grey.setRGB(1, 1, 1), look.flash * 0.5);
      u.alpha.value = f.alpha * Math.min(1, 0.4 + amount);
      geo.instanceCount = Math.max(1, Math.round(Math.min(MAX, most) * f.share * Math.min(1, amount * 1.15)));
      fall.position.copy(camera.position);
    }
    if (!outdoors) { bolt.visible = false; ring.visible = false; for (const f of funnels) f.group.visible = false; }
    return look;
  }
  const wrap = (v, size) => ((v % size) + size) % size;

  return {
    now, look, tick, strike, warnAt, showTwisters,
    get drawn() { return fall.visible ? geo.instanceCount : 0; },
    snap() { first = true; sampled = -1e9; amount = 0; }, // (take the weather as it is at once, with no easing: after a far jump, and for tests)
    setDrops(n) { most = n; },
    dispose() {
      scene.remove(fall, bolt, ring);
      geo.dispose(); fallMat.dispose(); boltGeo.dispose(); bolt.material.dispose(); ring.geometry.dispose(); ring.material.dispose();
      for (const f of funnels) { scene.remove(f.group); f.mat.dispose(); f.debris.material.dispose(); }
      funnelGeo.dispose(); debrisGeo.dispose();
    },
  };
}
