// How a fight feels: sparks where a blow lands, the camera shaking a little, a tiny freeze on a
// heavy hit (hit-stop), stamina for the dodge roll (a small bar that shows only while it is used),
// the marker on the foe you are locked on to, the status card fading away out of a fight, and the
// screen's edges glowing red when you are hurt.
// One draw call for all the sparks; the bars and the marker are plain page elements moved only
// when they change.
import * as THREE from 'three';

const SPARKS = 96; // at most this many in the air at once (old ones are reused first)
export const STAMINA_MAX = 100;
const STAMINA_BACK = 34; // per second, once you stop using it for a moment
const STAMINA_WAIT = 0.6;
// in the water you tire faster: everything costs more stamina and it comes back slower
export const WET_COST = 1.25, WET_BACK = 0.6;
const QUIET_AFTER = 8; // seconds without a fight before the status card fades
const SHOW_FOR = 4; // seconds it stays after your health or SP changes
const LOW_HP = 1 / 3; // under this share of your health the screen's edges pulse red

export function createCombatFeel({ scene, layer, feel, rich = null }) {
  // ---------- sparks ----------
  const geo = new THREE.BufferGeometry();
  const at = new Float32Array(SPARKS * 3), col = new Float32Array(SPARKS * 3);
  const vel = new Float32Array(SPARKS * 3), life = new Float32Array(SPARKS);
  geo.setAttribute('position', new THREE.BufferAttribute(at, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  // each spark a soft round glow with a white-hot middle (not a square dot)
  const dot = document.createElement('canvas');
  dot.width = dot.height = 32;
  const dg = dot.getContext('2d'), grad = dg.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.25, 'rgba(255,255,255,0.85)'); grad.addColorStop(0.6, 'rgba(255,255,255,0.25)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  dg.fillStyle = grad; dg.fillRect(0, 0, 32, 32);
  const glowTex = new THREE.CanvasTexture(dot);
  const points = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.11, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  points.frustumCulled = false;
  points.visible = false;
  scene.add(points);
  let next = 0, alive = 0;
  const tint = new THREE.Color();
  // `kind`: 'blade' (hot orange sparks), 'blunt' (pale dust), 'magic' (blue)
  function sparks(x, y, z, kind = 'blade', n = 10) {
    // the rich version when it's ready (efkfx.js): a guard's ring of steel is the big shower
    if (rich?.hit(n >= 16 && kind === 'blade' ? 'guard' : kind, x, y, z, Math.min(1.8, 0.6 + n / 22))) return;
    tint.set({ blade: '#ffcf7a', blunt: '#e8e0cc', magic: '#8fc8ff' }[kind] || '#ffcf7a');
    if (kind !== 'blunt') burst(x, y, z, tint, Math.min(1.6, 0.5 + n / 20));
    for (let i = 0; i < n; i++) {
      const j = next; next = (next + 1) % SPARKS;
      at[j * 3] = x; at[j * 3 + 1] = y; at[j * 3 + 2] = z;
      const a = Math.random() * Math.PI * 2, s = 2 + Math.random() * 4;
      vel[j * 3] = Math.cos(a) * s; vel[j * 3 + 1] = 1 + Math.random() * 3.5; vel[j * 3 + 2] = Math.sin(a) * s;
      col[j * 3] = tint.r; col[j * 3 + 1] = tint.g; col[j * 3 + 2] = tint.b;
      life[j] = 0.25 + Math.random() * 0.2;
    }
    alive = 0.5;
    points.visible = true;
  }
  // the flash where steel meets steel: a bright star that swells and is gone in a tenth of a second
  // (a few reused sprites, one material each)
  const flashes = [];
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    f.visible = false; f.userData.t = 1; f.renderOrder = 3;
    scene.add(f); flashes.push(f);
  }
  let nextFlash = 0;
  function burst(x, y, z, color, size) {
    const f = flashes[nextFlash]; nextFlash = (nextFlash + 1) % flashes.length;
    f.position.set(x, y, z); f.material.color.copy(color).lerp(WHITE, 0.4);
    f.userData.t = 0; f.userData.size = size * 0.55; f.visible = true;
  }
  const WHITE = new THREE.Color('#ffffff');
  function tickFlashes(dt) {
    for (const f of flashes) {
      if (!f.visible) continue;
      const k = (f.userData.t += dt) / 0.12;
      if (k >= 1) { f.visible = false; continue; }
      f.scale.setScalar(f.userData.size * (0.4 + 0.6 * Math.sqrt(k)));
      f.material.opacity = 1 - k * k;
    }
  }
  function tickSparks(dt) {
    tickFlashes(dt);
    if (alive <= 0) return;
    alive -= dt;
    for (let j = 0; j < SPARKS; j++) {
      if (life[j] <= 0) continue;
      life[j] -= dt;
      vel[j * 3 + 1] -= 12 * dt;
      at[j * 3] += vel[j * 3] * dt; at[j * 3 + 1] += vel[j * 3 + 1] * dt; at[j * 3 + 2] += vel[j * 3 + 2] * dt;
      if (life[j] <= 0) { at[j * 3 + 1] = -1e5; } // (gone: out of sight until it is used again)
      else { const f = 1 - dt * 5; col[j * 3] *= f; col[j * 3 + 1] *= f; col[j * 3 + 2] *= f; }
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
    if (alive <= 0) points.visible = false;
  }

  // ---------- screen shake and hit-stop ----------
  let trauma = 0, stop = 0, shakeT = 0;
  const off = new THREE.Vector3();
  // (a skill that hits a crowd adds up, but never past a firm jolt)
  const shake = (amount) => { if (feel.shake) trauma = Math.min(0.75, trauma + amount); };
  const hitStop = (secs) => { stop = Math.max(stop, secs); };
  // the frame's time, nearly frozen for a moment after a heavy hit
  function slow(dt) {
    if (stop <= 0) return dt;
    stop -= dt;
    return dt * 0.08;
  }
  // moved just for the picture, then put back, so the camera's own easing never sees it
  function shakeOn(camera, dt) {
    if (trauma <= 0) return;
    shakeT += dt * 32;
    const k = trauma * trauma * 0.22;
    off.set(Math.sin(shakeT * 1.3) * k, Math.sin(shakeT * 1.7 + 1) * k * 0.7, Math.sin(shakeT * 1.1 + 2) * k);
    camera.position.add(off);
    trauma = Math.max(0, trauma - dt * 2.4);
  }
  const shakeOff = (camera) => { camera.position.sub(off); off.set(0, 0, 0); };

  // ---------- stamina (for the dodge roll) ----------
  let stamina = STAMINA_MAX, restAt = 0, wet = false;
  const bar = document.createElement('div');
  bar.className = 'stamina-bar';
  bar.innerHTML = '<span></span>';
  layer.appendChild(bar);
  const fill = bar.firstChild;
  let shown = -1, fades = null;
  function useStamina(n, t) {
    if (wet) n *= WET_COST;
    if (stamina < n) return false;
    stamina -= n; restAt = t + STAMINA_WAIT;
    return true;
  }
  function tickStamina(dt, t) {
    if (t > restAt && stamina < STAMINA_MAX) stamina = Math.min(STAMINA_MAX, stamina + STAMINA_BACK * (wet ? WET_BACK : 1) * dt);
    const v = Math.round(stamina);
    if (v === shown && feel.staminaFade === fades) return;
    shown = v; fades = feel.staminaFade;
    fill.style.width = `${v}%`;
    bar.classList.toggle('full', fades && v >= STAMINA_MAX); // (hidden when full, unless Settings says always show)
    bar.classList.toggle('low', v < 25);
  }

  // ---------- the lock-on marker ----------
  const mark = document.createElement('div');
  mark.className = 'lock-mark hidden';
  layer.appendChild(mark);
  const v = new THREE.Vector3();
  function placeMark(target, camera, w, h) {
    if (!target) { if (!mark.classList.contains('hidden')) mark.classList.add('hidden'); return; }
    v.set(target.x, target.y + target.height * 0.6, target.z).project(camera);
    const off = v.z > 1;
    mark.classList.toggle('hidden', off);
    if (!off) mark.style.transform = `translate(${(v.x * 0.5 + 0.5) * w}px, ${(-v.y * 0.5 + 0.5) * h}px) translate(-50%, -50%)`;
  }

  // ---------- the status card fades out of a fight ----------
  let fightAt = -99, wakeUntil = 0, checkAt = 0, last = '', quiet = false, poked = false;
  // (a tap on the faded card brings it back on a touch screen; a mouse only has to hover)
  const poke = (e) => { if (e.target.closest?.('#hud')) poked = true; };
  document.addEventListener('pointerdown', poke, true);
  const fought = (t) => { fightAt = t; };
  const wake = (t) => { wakeUntil = Math.max(wakeUntil, t + SHOW_FOR); };
  function tickHud(t, c, locked) {
    if (t < checkAt) return;
    checkAt = t + 0.25;
    const hud = document.getElementById('hud');
    if (!hud) return;
    const now = c ? `${Math.round(c.hp)}|${Math.round(c.sp ?? 0)}` : '';
    if (now !== last) { if (last) wake(t); last = now; }
    if (poked) { poked = false; wake(t); }
    // never while it has something to tell you (points to place, a portal, an injury, hunger)
    const busy = hud.querySelector('.hud-points, .hud-injury, .hud-bar.low');
    const want = feel.hudFade && !locked && !busy && t - fightAt > QUIET_AFTER && t > wakeUntil;
    if (want !== quiet) { quiet = want; hud.classList.toggle('hud-quiet', quiet); }
  }

  // ---------- the red edge when you are hurt ----------
  // Any drop in your health (a blow, a fall, fire, a trap, starving) makes the screen's edges flash
  // red, harder for a bigger share of your health, then fade. While your health is under a third it
  // keeps pulsing softly. A plain glow, never blood (fine for the youngest players). One page
  // element; its opacity is only written when it changes.
  const edge = document.createElement('div');
  edge.className = 'hurt-edge';
  layer.appendChild(edge);
  let hpWas = -1, max = 1, maxAt = 0, flash = 0, edgeShown = 0;
  function tickHurt(dt, t, c, hpMax) {
    const hp = c ? c.hp : -1;
    if (c && (hp !== hpWas || t > maxAt)) { max = Math.max(1, hpMax()); maxAt = t + 0.5; }
    if (hp >= 0 && hpWas >= 0 && hp < hpWas - 0.5) flash = Math.min(1, Math.max(flash, 0.45) + ((hpWas - hp) / max) * 3);
    hpWas = hp;
    flash = Math.max(0, flash - dt * 1.0);
    const share = hp >= 0 ? hp / max : 1;
    const k = 1 - share / LOW_HP; // (0 just under a third, 1 at no health: a stronger, faster pulse)
    const low = k > 0 ? (0.35 + 0.65 * k) * (0.42 + 0.16 * Math.sin(t * (3 + 3 * k))) : 0;
    const want = feel.hurtGlow ? Math.round(Math.max(flash, low) * 50) / 50 : 0;
    if (want === edgeShown) return;
    edgeShown = want;
    edge.style.opacity = want;
  }

  return {
    sparks, shake, hitStop, slow, shakeOn, shakeOff,
    useStamina, get stamina() { return stamina; }, setWet(v) { wet = v; },
    placeMark, fought, wake, foughtAt: () => fightAt,
    tick(dt, t, c, locked, hpMax) { tickSparks(dt); tickStamina(dt, t); tickHud(t, c, locked); tickHurt(dt, t, c, hpMax); },
    dispose() {
      document.removeEventListener('pointerdown', poke, true);
      scene.remove(points); geo.dispose(); points.material.dispose(); glowTex.dispose(); for (const f of flashes) { scene.remove(f); f.material.dispose(); } bar.remove(); mark.remove(); edge.remove();
      document.getElementById('hud')?.classList.remove('hud-quiet');
    },
  };
}
