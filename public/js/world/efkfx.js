// Rich effects: Element Art throws and impacts, bursts round you, heals, weapon hits and the foot of
// a storm's lightning, drawn by Effekseer (effekseer.github.io, MIT licence). Each effect is a real
// particle system made in Effekseer's own editor format (tools/effects/gen.py writes them; the
// textures are Effekseer's CC0 samples and our own leaf sheet).
//
// It loads a few seconds after the world opens and is only a layer on top: until it is ready, on Battery
// saver and phones, or if it can't load at all, every call here answers false and skillfx.js /
// combatfeel.js draw their own simpler shapes as before.
//
// How it fits the game's drawing:
//   - Effekseer draws straight into the game's WebGL context, after three.js has drawn the scene.
//   - The game's depth buffer is logarithmic (world.js), which Effekseer's shaders know nothing of,
//     so as they are built we add three.js's same formula to their vertex shaders. Without it every
//     effect was hidden behind the ground; with it, effects hide behind walls and hills properly.
//   - Effekseer keeps one copy of each texture however many effects use it, and builds its shaders
//     once, when it starts.
//   - It costs nothing while no effect is playing (no draw at all).
import * as THREE from 'three';

const LIB = 'vendor/effekseer/';
const FX = 'fx/';
export const ELEMENTS = ['Fire', 'Water', 'Earth', 'Wind', 'Lightning', 'Nature', 'Light', 'Shadow', 'Steel', 'Gold'];
const MAX_LIVE = 40; // effects playing at once; past this a new one is left to the simple shapes
const FAR = 160; // metres: further than this from the camera an effect isn't worth playing

function loadScript(src) {
  return new Promise((res, rej) => {
    if (globalThis.effekseer) return res();
    const s = document.createElement('script');
    s.src = src; s.async = true;
    s.onload = () => res(); s.onerror = () => rej(new Error('effekseer script'));
    document.head.appendChild(s);
  });
}
const b64bytes = (txt) => Uint8Array.from(atob(txt.trim()), (c) => c.charCodeAt(0));
// the runtime as a blob: URL. The .wasm file first; where a host won't serve .wasm files (the
// preview), its base64 copy next to it.
async function wasmUrl() {
  const isWasm = (u8) => u8.length > 8 && u8[0] === 0 && u8[1] === 0x61 && u8[2] === 0x73 && u8[3] === 0x6d;
  let bytes = null;
  try { const r = await fetch(LIB + 'effekseer.wasm'); if (r.ok) bytes = new Uint8Array(await r.arrayBuffer()); } catch { /* try the copy */ }
  if (!bytes || !isWasm(bytes)) {
    const r = await fetch(LIB + 'effekseer.wasm.b64.txt');
    if (!r.ok) throw new Error('effekseer wasm');
    bytes = b64bytes(await r.text());
  }
  if (!isWasm(bytes)) throw new Error('effekseer wasm');
  return URL.createObjectURL(new Blob([bytes], { type: 'application/wasm' }));
}

export function createRichFx({ renderer, camera, enabled = true }) {
  const gl = renderer.getContext();
  let ctx = null, ready = false, failed = !enabled, starting = null, on = true;
  const effects = new Map(); // name -> loaded effect
  const live = []; // { h, follow, life } playing now
  const shots = []; // thrown arts in flight: { h, from, to, at, len, speed, onHit }

  // three.js's logarithmic depth, added to each Effekseer vertex shader as it is built (only while
  // Effekseer is the one building: three's own shaders go through untouched)
  let building = false;
  const FC = (2 / Math.log2(camera.far + 1)).toFixed(8);
  const shaderSource = gl.shaderSource.bind(gl);
  gl.shaderSource = (sh, src) => {
    if (building && src.includes('gl_Position') && /void\s+main\s*\(\s*\)/.test(src)) {
      src = src.replace(/void\s+main\s*\(\s*\)/, 'void efk_main()')
        + `\nvoid main(){ efk_main(); gl_Position.z = (log2(max(1e-6, 1.0 + gl_Position.w)) * ${FC} - 1.0) * gl_Position.w; }\n`;
    }
    shaderSource(sh, src);
  };
  const asEffekseer = (fn) => { building = true; try { return fn(); } finally { building = false; } };

  async function boot() {
    await loadScript(LIB + 'effekseer.min.js');
    const url = await wasmUrl();
    await new Promise((res, rej) => globalThis.effekseer.initRuntime(url, res, () => rej(new Error('effekseer runtime'))));
    URL.revokeObjectURL(url);
    ctx = globalThis.effekseer.createContext();
    if (!ctx) throw new Error('effekseer context');
    asEffekseer(() => ctx.init(gl, { instanceMaxCount: 3000, squareMaxCount: 8000 }));
    // fast mode: Effekseer doesn't read back the GL state; three.js is told to forget its own
    // record of it after each Effekseer draw instead (resetState)
    ctx.setRestorationOfStatesFlag(false);
    const pack = await (await fetch(FX + 'effects.json')).json();
    await Promise.all(Object.entries(pack).map(([name, b64]) => new Promise((res) => {
      const buf = b64bytes(b64).buffer;
      let e = null;
      const done = (ok) => { if (ok && e) effects.set(name, e); res(); };
      asEffekseer(() => { e = ctx.loadEffect(buf, 1, () => done(true), () => done(false), (p) => FX + p); });
    })));
    ready = effects.size > 0;
    if (!ready) throw new Error('no effects');
  }
  function start() {
    if (failed || starting) return starting;
    starting = boot().catch((err) => { failed = true; ready = false; console.warn('Rich effects are off:', err?.message || err); });
    return starting;
  }
  // wait (at most `ms`) for the effects to be ready
  function whenReady(ms = 0) {
    if (failed || ready) return Promise.resolve(ready);
    start();
    return Promise.race([starting.then(() => ready), new Promise((r) => setTimeout(() => r(ready), ms))]);
  }

  const near = (x, y, z, far = FAR) => (camera.position.x - x) ** 2 + (camera.position.y - y) ** 2 + (camera.position.z - z) ** 2 < far * far;
  // play effect `name` at (x, y, z): `scale` sizes it, `heading` turns it (radians, as the game's
  // headings: 0 faces +z), `follow()` gives where it should be each frame (a heal stays on you).
  // Answers the handle, or null when it wasn't played (then draw the simple version).
  function play(name, x, y, z, { scale = 1, heading = 0, follow = null, far = FAR } = {}) {
    if (!ready || !on) { if (on) start(); return null; }
    const e = effects.get(name);
    if (!e || live.length >= MAX_LIVE || !near(x, y, z, far)) return null;
    const h = ctx.play(e, x, y, z);
    if (!h) return null;
    if (scale !== 1) h.setScale(scale, scale, scale);
    if (heading) h.setRotation(0, heading, 0);
    live.push({ h, follow });
    return h;
  }
  const el = (element) => (ELEMENTS.includes(element) ? element : 'Light').toLowerCase();
  // an Element Art thrown from `from` to `to` (Vector3s): it flies there at `speed` m/s, trailing
  // its element, and bursts on arrival (then `onHit()`). False when it can't be drawn here.
  function shoot(element, from, to, { speed = 28, scale = 1, onHit = null } = {}) {
    if (!ready || !on || !(near(from.x, from.y, from.z) || near(to.x, to.y, to.z))) return false;
    const h = play('orb_' + el(element), from.x, from.y, from.z, { scale: 0.55 * scale });
    if (!h) return false;
    shots.push({ h, element, from: from.clone(), to: to.clone(), at: 0, len: Math.max(0.01, from.distanceTo(to)), speed, scale, onHit });
    return true;
  }
  const burstAt = (element, p, scale = 1) => play('impact_' + el(element), p.x, p.y, p.z, { scale });
  const novaAt = (element, p, radius = 4) => play('nova_' + el(element), p.x, p.y, p.z, { scale: radius / 4 });
  const healOn = (element, feet, scale = 1) => play('heal_' + el(element), feet().x, feet().y, feet().z, { scale, follow: feet });
  const buffOn = (element, feet, scale = 1) => play('buff_' + el(element), feet().x, feet().y, feet().z, { scale, follow: feet });
  const breathFrom = (element, mouth, heading, reach = 20) => play('breath_' + el(element), mouth.x, mouth.y, mouth.z, { heading, scale: Math.max(0.5, reach / 20) });
  // a weapon's blow landing: 'blade', 'blunt', 'guard' (steel on a raised guard) or 'magic'
  const hit = (kind, x, y, z, scale = 1) => !!play('hit_' + kind, x, y, z, { scale });
  // where storm lightning comes down (seen from far: it's a big flash)
  const strike = (x, y, z) => !!play('strike', x, y, z, { scale: 1.4, far: 700 });
  const whirl = (p, radius = 3.5) => play('whirl', p.x, p.y, p.z, { scale: radius / 3.5 });

  const v = new THREE.Vector3();
  function tick(dt) {
    if (!ready || !live.length) return;
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i];
      s.at += s.speed * dt;
      const k = Math.min(1, s.at / s.len);
      v.lerpVectors(s.from, s.to, k);
      s.h.setLocation(v.x, v.y, v.z);
      if (k >= 1) {
        s.h.stopRoot(); // (its trail fades out on its own)
        shots.splice(i, 1);
        burstAt(s.element, s.to, s.scale);
        s.onHit?.();
      }
    }
    for (const e of live) if (e.follow) { const p = e.follow(); e.h.setLocation(p.x, p.y, p.z); }
    ctx.update(Math.min(dt, 0.1) * 60);
    // (a handle only counts as existing once it has been updated once)
    for (let i = live.length - 1; i >= 0; i--) if (!live[i].h.exists) live.splice(i, 1);
  }
  // after three.js has drawn the scene (same camera, so effects sit in the world and shake with it)
  function draw() {
    if (!ready || !live.length) return;
    ctx.setProjectionMatrix(camera.projectionMatrix.elements);
    ctx.setCameraMatrix(camera.matrixWorldInverse.elements);
    asEffekseer(() => ctx.draw());
    renderer.resetState();
  }
  function clear() {
    if (ctx && ready) ctx.stopAll();
    live.length = 0; shots.length = 0;
  }
  function dispose() {
    clear();
    if (ctx) { for (const e of effects.values()) ctx.releaseEffect(e); globalThis.effekseer?.releaseContext?.(ctx); }
    effects.clear(); ctx = null; ready = false; failed = true;
    gl.shaderSource = shaderSource;
  }

  return {
    start, whenReady, play, shoot, burstAt, novaAt, healOn, buffOn, breathFrom, hit, strike, whirl, tick, draw, clear, dispose,
    get ready() { return ready; },
    // false: play nothing new (Battery saver); what is already playing finishes
    get on() { return on; },
    set on(v) { on = !!v; },
    get playing() { return live.length; },
  };
}
