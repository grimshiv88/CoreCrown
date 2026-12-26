import * as THREE from 'three';
import { insideDome } from '../data/override.mjs';

// How a Core Override looks (data/override.mjs).
//   - The dome: a half-sphere of grey signal standing on the ground. From outside it is solid grey,
//     crawling with scanlines and static, so nothing inside can be seen; from inside it is a thin
//     grey veil. It snaps open, holds, then folds away as the lock lets go.
//   - The lock screen: what a locked player sees. Their world stops drawing (world.js holds it), so
//     the picture stays exactly as it was; over it go grey static, the word LOCKED, who locked them
//     and a countdown, so it never looks like the game froze by itself.
// Cheap: each dome is two meshes sharing one geometry and one pair of materials per dome (at most
// MAX_DOMES at once); the lock screen is plain page elements with a CSS animation.
const MAX_DOMES = 6;
const OPEN_S = 0.35, FOLD_S = 0.4;

const VERT = `
  varying vec3 vPos; varying vec3 vN; varying vec3 vView;
  #include <common>
  #include <logdepthbuf_pars_vertex>
  void main() {
    vPos = position;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
    #include <logdepthbuf_vertex>
  }`;
const FRAG = `
  uniform float time; uniform float alpha; uniform float inner;
  varying vec3 vPos; varying vec3 vN; varying vec3 vView;
  #include <logdepthbuf_pars_fragment>
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main() {
    #include <logdepthbuf_fragment>
    // scanlines running up the dome, a slow band of brighter signal, and fine static
    float lines = 0.5 + 0.5 * sin(vPos.y * 90.0 - time * 6.0);
    float band = smoothstep(0.92, 1.0, sin(vPos.y * 3.0 - time * 1.7));
    float grain = hash(floor(vPos.xz * 140.0) + floor(time * 24.0));
    float rim = pow(1.0 - abs(dot(vN, vView)), 2.0);
    float g = 0.42 + lines * 0.06 + grain * 0.10 + band * 0.18 + rim * 0.25;
    vec3 col = vec3(g * 0.97, g, g * 1.04);
    float a = inner > 0.5 ? (0.16 + rim * 0.25 + band * 0.12) : 1.0;
    gl_FragColor = vec4(col, a * alpha);
  }`;

export function createOverrideFx(scene) {
  const geo = new THREE.SphereGeometry(1, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2);
  const domes = [];

  function material(inner) {
    return new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG,
      uniforms: { time: { value: 0 }, alpha: { value: 0 }, inner: { value: inner ? 1 : 0 } },
      side: inner ? THREE.BackSide : THREE.FrontSide, transparent: true, depthWrite: !inner,
    });
  }

  // a dome opens: { x, y, z, r, secs, owner, id } (y: the ground under its middle). `now`: world clock
  function open(d, now) {
    while (domes.length >= MAX_DOMES) close(domes[0]);
    const outer = new THREE.Mesh(geo, material(false));
    const inner = new THREE.Mesh(geo, material(true));
    outer.renderOrder = 2; inner.renderOrder = 3;
    const g = new THREE.Group();
    g.add(outer, inner);
    g.position.set(d.x, d.y - 0.6, d.z); // (sunk a little, so it meets sloping ground)
    g.scale.setScalar(0.01);
    scene.add(g);
    const dome = { ...d, g, outer, inner, from: now, until: now + d.secs };
    domes.push(dome);
    return dome;
  }
  function close(d) {
    const i = domes.indexOf(d);
    if (i >= 0) domes.splice(i, 1);
    scene.remove(d.g);
    d.outer.material.dispose(); d.inner.material.dispose();
  }
  function update(now) {
    for (const d of [...domes]) {
      const age = now - d.from, left = d.until - now;
      if (left < -FOLD_S) { close(d); continue; }
      // snaps open, holds, folds down
      const k = Math.min(1, age / OPEN_S), fold = left < 0 ? 1 + left / FOLD_S : 1;
      const s = d.r * (1 - (1 - k) ** 3) * Math.max(0.01, fold);
      d.g.scale.set(s, s * (0.35 + 0.65 * fold), s);
      for (const m of [d.outer, d.inner]) { m.material.uniforms.time.value = now; m.material.uniforms.alpha.value = Math.min(1, k * 1.5) * Math.max(0, fold); }
    }
  }
  // the dome a point stands in (still up), or null
  const domeAt = (x, z, now, pad = 0) => domes.find((d) => d.until > now && insideDome(d, x, z, pad)) || null;
  // keep a point { x, z } out of every dome that is up, except those `allowed(d)` says it may be in
  // (its own, or one it stood in when it opened): it is moved back to the edge, as at a wall
  function keepOut(p, now, radius = 0.5, allowed = () => false) {
    for (const d of domes) {
      if (d.until <= now || allowed(d)) continue;
      const dx = p.x - d.x, dz = p.z - d.z, dist = Math.hypot(dx, dz), edge = d.r + radius;
      if (dist >= edge) continue;
      const k = edge / Math.max(dist, 1e-3);
      p.x = d.x + dx * k; p.z = d.z + dz * k;
    }
  }

  // ---------- the lock screen ----------
  let screen = null, ticker = 0;
  function lockScreen(secs, by, canvas) {
    unlockScreen(canvas);
    if (!document.getElementById('ovr-style')) {
      const st = document.createElement('style');
      st.id = 'ovr-style';
      st.textContent = `
        .ovr-lock{position:fixed;inset:0;z-index:2000;pointer-events:none;display:flex;flex-direction:column;align-items:center;justify-content:center;
          color:#e8ecf0;font-family:inherit;text-shadow:0 2px 6px #000;letter-spacing:.06em;
          background:repeating-linear-gradient(0deg,rgba(200,205,210,.10) 0 2px,rgba(40,44,48,.16) 2px 4px);
          animation:ovr-roll .12s steps(2) infinite}
        .ovr-lock::before{content:'';position:absolute;inset:0;opacity:.22;mix-blend-mode:overlay;
          background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)'/%3E%3C/svg%3E");
          animation:ovr-grain .2s steps(3) infinite}
        .ovr-lock b{font-size:44px;font-weight:800;letter-spacing:.3em}
        .ovr-lock span{font-size:16px;margin-top:6px;opacity:.9}
        .ovr-lock i{font-style:normal;font-size:30px;margin-top:14px;font-variant-numeric:tabular-nums}
        @keyframes ovr-roll{to{background-position:0 4px}}
        @keyframes ovr-grain{0%{transform:translate(0,0)}33%{transform:translate(-12px,8px)}66%{transform:translate(9px,-6px)}}`;
      document.head.appendChild(st);
    }
    screen = document.createElement('div');
    screen.className = 'ovr-lock';
    screen.setAttribute('role', 'status');
    const b = document.createElement('b'); b.textContent = 'LOCKED';
    const s = document.createElement('span'); s.textContent = by ? `Your core was locked by ${by}` : 'Your core is locked';
    const n = document.createElement('i');
    screen.append(b, s, n);
    document.body.appendChild(screen);
    if (canvas) canvas.style.filter = 'grayscale(1) brightness(.85)';
    const end = performance.now() + secs * 1000;
    const draw = () => { n.textContent = `${Math.max(0, (end - performance.now()) / 1000).toFixed(1)} s`; };
    draw();
    ticker = setInterval(draw, 100);
  }
  function unlockScreen(canvas) {
    clearInterval(ticker);
    screen?.remove(); screen = null;
    if (canvas && canvas.style.filter.startsWith('grayscale')) canvas.style.filter = '';
  }

  return { open, close, update, domeAt, keepOut, lockScreen, unlockScreen, get domes() { return domes; } };
}
