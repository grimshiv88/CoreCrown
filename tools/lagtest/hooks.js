// Runs in the game's page before any of its own code (the lag test's init script). It:
// - fixes the clock and the dice, so every run sees the same world (same birth, weather, raids),
// - counts each frame's work: the time the page's code took, draw calls, triangles,
// - counts shader programs built and pictures sent to the graphics card (each can stall a frame),
// - keeps a running total of the graphics card's buffer memory (all the meshes),
// - can skip the drawing itself (`__lag.noDraw`): the test machine has no graphics card, and a
//   software-drawn frame takes seconds, so frames are timed without it. Draw calls and triangles
//   stand in for the graphics card's share of the work.
(() => {
  const START = Number('__LAG_START__'); // the fixed date and time the page believes it is
  const perf0 = performance.now();
  const RealDate = Date;
  const now = () => START + (performance.now() - perf0);
  class FixedDate extends RealDate {
    constructor(...a) { if (a.length) super(...a); else super(now()); }
    static now() { return now(); }
  }
  window.Date = FixedDate;
  let seed = 0x2545f491;
  Math.random = () => { // (mulberry32)
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const L = window.__lag = {
    noDraw: false,
    rec: false, // recording frames
    frames: [], // [ms of code, draw calls, triangles, heap MB] per frame
    draws: 0, tris: 0,
    programs: 0, textures: 0, // built / sent since the page opened
    bufferBytes: 0,
  };
  // one browser frame can run several callbacks (the game's loop, the HUD, waits): add them up
  const raf = window.requestAnimationFrame.bind(window);
  let frameAt = -1, cur = null;
  const heap = () => (performance.memory ? performance.memory.usedJSHeapSize / 1048576 : 0);
  window.requestAnimationFrame = (cb) => raf((t) => {
    if (t !== frameAt) {
      frameAt = t;
      if (cur && L.rec) L.frames.push(cur);
      cur = [0, 0, 0, 0];
      L.draws = 0; L.tris = 0;
    }
    const a = performance.now();
    try { cb(t); } finally {
      cur[0] += performance.now() - a;
      cur[1] = L.draws; cur[2] = L.tris; cur[3] = heap();
    }
  });

  const TRIANGLES = 4, STRIP = 5, FAN = 6;
  const tris = (mode, count) => (mode === TRIANGLES ? count / 3 : mode === STRIP || mode === FAN ? Math.max(0, count - 2) : 0);
  const sizes = new WeakMap(); // buffer -> bytes
  for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) {
    if (!C) continue;
    const P = C.prototype;
    const wrap = (name, fn) => { const real = P[name]; if (real) P[name] = function (...a) { return fn.call(this, real, a); }; };
    // (the draw calls run thousands of times a frame: plain arguments, nothing made per call)
    const { drawArrays, drawElements, drawArraysInstanced, drawElementsInstanced } = P;
    P.drawArrays = function (m, f, c) { L.draws++; L.tris += tris(m, c); if (!L.noDraw) drawArrays.call(this, m, f, c); };
    P.drawElements = function (m, c, t, o) { L.draws++; L.tris += tris(m, c); if (!L.noDraw) drawElements.call(this, m, c, t, o); };
    if (drawArraysInstanced) P.drawArraysInstanced = function (m, f, c, n) { L.draws++; L.tris += tris(m, c) * n; if (!L.noDraw) drawArraysInstanced.call(this, m, f, c, n); };
    if (drawElementsInstanced) P.drawElementsInstanced = function (m, c, t, o, n) { L.draws++; L.tris += tris(m, c) * n; if (!L.noDraw) drawElementsInstanced.call(this, m, c, t, o, n); };
    wrap('linkProgram', function (real, a) { L.programs++; return real.apply(this, a); });
    for (const n of ['texImage2D', 'texImage3D', 'compressedTexImage2D', 'texStorage2D']) wrap(n, function (real, a) { L.textures++; return real.apply(this, a); });
    // buffer memory: what each buffer holds now, kept per buffer so a resize or a delete is counted
    const { bindBuffer } = P;
    P.bindBuffer = function (target, buf) { (this.__bound ||= new Map()).set(target, buf); bindBuffer.call(this, target, buf); };
    wrap('bufferData', function (real, a) {
      const buf = this.__bound?.get(a[0]);
      const bytes = typeof a[1] === 'number' ? a[1] : a[1]?.byteLength || 0;
      if (buf) { L.bufferBytes += bytes - (sizes.get(buf) || 0); sizes.set(buf, bytes); }
      return real.apply(this, a);
    });
    wrap('deleteBuffer', function (real, a) { if (a[0]) { L.bufferBytes -= sizes.get(a[0]) || 0; sizes.delete(a[0]); } return real.apply(this, a); });
  }
})();
