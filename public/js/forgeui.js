// The anvil: the hammer work a Blacksmith does to forge a piece (rules in data/forging.mjs, the
// piece's own print and attributes in data/forgeprint.mjs). A window over the game showing the smithy
// as the smith sees it: the hearth on the left, the anvil before them with the hot billet held in
// tongs, the quench tubs on the right. The cursor becomes the hammer:
//  - click on the metal for a light blow; hold the click to charge a strong one, let go to strike;
//  - click the hearth to put the billet back in the fire; click a tub (twice) to quench it;
//  - on the wheel, hold on the stone to grind (Shift, or the Heavy switch, for a heavy grind),
//    click the trough to dip it and the strop to take the burr off, then Finish.
// Every step goes through the same rules the server replays (forgeRun): the server gives the
// forging its seed when it starts, and signs the print it gets from the very same blows at the end.
// The pictures behind (img/forge/*) were rendered in Blender; the metal, the outline, the hammer's
// swing, the sparks and the glow are drawn here, on one canvas, only while the window is open.
import { keyIs, codeFor, keyName } from './data/controls.mjs';
import { SEGMENTS, COLD, FREE_HEATS, quenchZone, BATHS, MAKES, PROFILES, keenBand, sliceRight, qualityName, qualityOf, INLAYS, NAME_MAX, hammerOf, metalOf, shapeFor, makeOf, seeded } from './data/forging.mjs';
import { forgeRun, printOf, attributes } from './data/forgeprint.mjs';
import { esc } from './esc.mjs';
import { ITEMS } from './data/items.mjs';

const kbd = (id) => (codeFor(id) ? `<kbd>${esc(keyName(codeFor(id)))}</kbd>` : '');
// the colour of the metal at each heat, coldest first
const HEAT_COLORS = [[0, [74, 74, 84]], [0.3, [150, 44, 26]], [0.5, [226, 92, 30]], [0.75, [255, 172, 64]], [1, [255, 240, 176]]];
function heatRGB(h, dim = 1) {
  const k = Math.max(1, HEAT_COLORS.findIndex(([at]) => at >= h));
  const [a, ca] = HEAT_COLORS[k - 1], [b, cb] = HEAT_COLORS[k];
  const f = Math.min(1, Math.max(0, (h - a) / (b - a)));
  return ca.map((v, i) => Math.round((v + (cb[i] - v) * f) * dim));
}
const heatColor = (h, dim = 1, a = 1) => `rgba(${heatRGB(h, dim).join(',')},${a})`;
const EYES = [[0.9, 'Master\'s eye'], [0.72, 'Keen eye'], [0.5, 'Steady eye'], [0.35, 'Learning eye'], [0, 'Untrained eye']];
const STRONG_MS = 320;   // hold the click this long for a strong blow
const SWING_MS = 110;    // the hammer's fall

// The smithy as drawn, in a fixed 1600 x 1000 frame (the pictures are rendered to it). Where the
// anvil's face, the hearth, the tubs, the wheel, its trough and the strop stand in that frame.
const W0 = 1600, H0 = 1000;
// the bed of coals in the painted hearth (centre and half-widths in the frame)
const COALS = { x: 222, y: 414, rx: 222, ry: 128 };
export const SCENE = {
  bar: { x0: 470, x1: 1090, y: 512, unit: 46 },          // the billet across the anvil's face
  face: { y: 560 },                                      // the front edge of the face
  hearth: { x: 0, y: 260, w: 470, h: 300 },
  water: { x: 1030, y: 370, w: 370, h: 300 },
  oil: { x: 905, y: 715, w: 350, h: 185 },
  wheel: { x: 733, y: 414, r: 325 },
  trough: { x: 448, y: 820, w: 590, h: 150 },
  strop: { x: 1170, y: 20, w: 170, h: 400 },
};
// the two hand-held pictures, drawn 1 pixel to 1 unit: where the hammer's face and the hand on its
// haft are, and where the tongs' jaws are
const HAMMER = { face: [60, 175], grip: [370, 125] };
const TONGS = { jaws: [700, 140] };
// the pictures: drawn when they have loaded, with a plain painted stand-in until then
const PICS = {};
function pic(name) {
  if (!PICS[name]) {
    const img = new Image();
    img.decoding = 'async';
    img.src = `img/forge/${name}`;
    PICS[name] = img;
  }
  const img = PICS[name];
  return img.complete && img.naturalWidth ? img : null;
}

let running = null;
// Plays one forging. `job`: { item, level, need, eye, plus, ore, hammer, str, nameOk, canInlay, start,
// finish } (eye = a Legend's art; plus = the better-metal bonus, for the name; nameOk(text) gives the tidied name, '' for
// none or null if it isn't allowed; canInlay(id) says if the ore for that inlay is in the bag;
// start(body) and finish(run, steps, localPrint) are the server's two calls). onDone gets the score
// with the make `w`, the print `fp` and its signature `fs`, the name `nm` and the inlay `inl` when
// the piece is taken, or null if it was scrapped.
export function playForge(job, onDone = () => {}) {
  running?.();
  const it = job.item, designs = it.kind === 'weapon';
  const hammerName = hammerOf(job.hammer).name, metalName = metalOf(job.metal).name;
  let w = 0, p = 0, run = null, serverRun = null, unsigned = false;
  // what the outline would be for the make and profile picked (before the work starts)
  const plan = () => shapeFor(it, p).map((v) => Math.min(0.95, v * makeOf(w).thick));
  const el = document.createElement('div');
  el.className = 'forge-scene';
  el.innerHTML = `<div class="forge-box" role="dialog" aria-label="Forging">
    <div class="forge-head"><h2>${esc(it.name)}${job.plus ? ` +${job.plus}` : ''}</h2>
      <span class="forge-eye" data-eye></span>
      <span class="forge-tools" title="The hammer in your hand and the metal on the anvil. A better hammer lands truer blows, moves more metal with a strong one and leaves a cleaner face.">🔨 ${esc(hammerName)} · ${esc(metalName)}</span>
      <button type="button" class="link-button" data-scrap>Scrap it</button></div>
    <div class="forge-stage"><canvas></canvas></div>
    <div class="forge-design" data-design${designs ? '' : ' hidden'}>
      <div class="forge-chips"><span>Make</span>${MAKES.map((m) => `<button type="button" class="forge-chip${m.w ? '' : ' on'}" data-make="${m.w}" title="${esc(m.text)}">${m.name}</button>`).join('')}</div>
      <div class="forge-chips"><span>Blade</span>${PROFILES.map((x, i) => `<button type="button" class="forge-chip${i ? '' : ' on'}" data-profile="${i}" title="${esc(x.text)}">${x.name}</button>`).join('')}</div>
    </div>
    <div class="forge-bar">
      <p class="forge-tip" role="status"></p>
      <label class="forge-chip forge-heavy" data-heavy-wrap hidden><input type="checkbox" data-heavy> Heavy grind</label>
      <button type="button" class="forge-btn gold" data-start><b>Onto the anvil</b>${kbd('fa_go')}</button>
      <button type="button" class="forge-btn gold" data-finish hidden><b>Finish</b>${kbd('fg_finish')}</button>
    </div>
  </div>`;
  document.body.appendChild(el);
  const canvas = el.querySelector('canvas'), ctx = canvas.getContext('2d'), tip = el.querySelector('.forge-tip');
  const show = (sel, on) => { el.querySelector(sel).hidden = !on; };
  const say = (text) => { if (tip.textContent !== text) tip.textContent = text; };
  const eye = (c) => { el.querySelector('[data-eye]').textContent = `${EYES.find(([at]) => c >= at)[1]} · ${Math.round(c * 100)}%`; };
  eye(0);

  // ---------- state ----------
  // phase: design | lighting | hammer | quench | steam | grind | checking | done
  let phase = designs ? 'design' : 'lighting', phaseAt = performance.now();
  let lastT = 0;                      // when the last step ended (performance.now ms)
  let ptr = { x: -1, y: -1, in: false, at: 0 }, hover = -1;
  let charge = null;                  // the click held down on the metal: { at }
  let swing = null;                   // the hammer coming down: { i, kind, at, landed }
  let grinding = null;                // held on the wheel: { at, kind }
  let armed = null;                   // a tub clicked once: { bath, at }
  let fireFrom = 0, shake = 0, result = null, frame = 0, last = performance.now();
  let keyMode = 'light';
  const sparks = [], words = [], cracks = [];
  let scale = 1, ox = 0, oy = 0, CW = 0, CH = 0;

  const TIPS = {
    design: 'Pick the make and the blade. The gold outline shows the shape you will hammer it to.',
    lighting: 'The forge is being lit…',
    hammer: 'Click the metal where it stands outside the gold outline for a light blow. Hold the click for a strong one. Too thin can\'t be mended.',
    cold: 'The metal has gone cold: a strong blow now will crack it. Click the hearth to heat it.',
    fire: 'In the fire…',
    tub: (b) => `Click the ${b === 'oil' ? 'oil trough' : 'water tub'} again to quench it there.`,
    quench: 'Click when the needle is in the bright band.',
    grind: 'Hold on the wheel to grind it up to the gold mark, and no further. Click the trough to cool it, the strop for the burr, then Finish.',
    hot: 'It is nearly scorching: click the trough!',
    checking: 'The work is being checked…',
  };

  // ---------- the frame: the 1600 x 1000 scene fitted into the canvas ----------
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    CW = canvas.clientWidth; CH = canvas.clientHeight;
    canvas.width = Math.round(CW * dpr); canvas.height = Math.round(CH * dpr);
    scale = Math.min(CW / W0, CH / H0); ox = (CW - W0 * scale) / 2; oy = (CH - H0 * scale) / 2;
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
  }
  const toScene = (e) => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left - ox) / scale, y: (e.clientY - r.top - oy) / scale }; };
  const B = SCENE.bar;
  const barX = (i) => B.x0 + ((B.x1 - B.x0) * i) / (SEGMENTS - 1);
  const sliceAt = (x) => { const i = Math.round(((x - B.x0) / (B.x1 - B.x0)) * (SEGMENTS - 1)); return i >= 0 && i < SEGMENTS ? i : -1; };
  const inRect = (q, r) => q.x >= r.x && q.x <= r.x + r.w && q.y >= r.y && q.y <= r.y + r.h;
  const onBar = (q) => q.x > B.x0 - 50 && q.x < B.x1 + 50 && Math.abs(q.y - B.y) < B.unit * 1.6;
  const onWheel = (q) => Math.hypot(q.x - SCENE.wheel.x, q.y - SCENE.wheel.y) < SCENE.wheel.r;

  // ---------- steps: each one played through the rules and written down for the server ----------
  function step(code, a = 0, b = 0, at = performance.now()) {
    const dt = Math.max(0, Math.round(at - lastT));
    const r = run.act(b ? [dt, code, a, b] : a ? [dt, code, a] : [dt, code]);
    if (r === null) return null;
    lastT += dt + b;
    return r;
  }
  const f = () => run.f;
  const peek = (now = performance.now(), g = null) => run.peek(Math.max(0, now - lastT), g);

  // ---------- drawing ----------
  function trace(values, side, unit, move = true) {
    const y = (i) => B.y + side * values[i] * unit;
    if (move) ctx.moveTo(barX(0) - 12, y(0)); else ctx.lineTo(barX(0) - 12, y(0));
    for (let i = 0; i < SEGMENTS - 1; i++) ctx.quadraticCurveTo(barX(i), y(i), (barX(i) + barX(i + 1)) / 2, (y(i) + y(i + 1)) / 2);
    ctx.quadraticCurveTo(barX(SEGMENTS - 1), y(SEGMENTS - 1), barX(SEGMENTS - 1) + 12, y(SEGMENTS - 1));
  }
  function shapePath(values, unit = B.unit) {
    ctx.beginPath();
    trace(values, -1, unit);
    const back = [...values].reverse(), y = (i) => B.y + back[i] * unit, x = (i) => barX(SEGMENTS - 1 - i);
    ctx.lineTo(x(0) + 12, y(0));
    for (let i = 0; i < SEGMENTS - 1; i++) ctx.quadraticCurveTo(x(i), y(i), (x(i) + x(i + 1)) / 2, (y(i) + y(i + 1)) / 2);
    ctx.quadraticCurveTo(x(SEGMENTS - 1), y(SEGMENTS - 1), x(SEGMENTS - 1) - 12, y(SEGMENTS - 1));
    ctx.closePath();
  }
  // the room: the rendered picture, or a plain painted one until it loads
  function drawRoom(t, wheelScene) {
    const img = pic(wheelScene ? 'wheel.jpg' : 'smithy.jpg');
    if (img) ctx.drawImage(img, 0, 0, W0, H0);
    else {
      const g = ctx.createLinearGradient(0, 0, 0, H0); g.addColorStop(0, '#1b140e'); g.addColorStop(1, '#0a0806');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W0, H0);
      if (wheelScene) { ctx.fillStyle = '#77756e'; ctx.beginPath(); ctx.arc(SCENE.wheel.x, SCENE.wheel.y, SCENE.wheel.r, 0, Math.PI * 2); ctx.fill(); }
      else {
        ctx.fillStyle = '#2a2724'; ctx.beginPath();
        ctx.moveTo(380, SCENE.face.y); ctx.lineTo(1200, SCENE.face.y); ctx.lineTo(1230, SCENE.face.y + 30); ctx.lineTo(980, SCENE.face.y + 120); ctx.lineTo(960, H0); ctx.lineTo(640, H0); ctx.lineTo(620, SCENE.face.y + 120); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#3c2f22'; ctx.fillRect(SCENE.hearth.x, SCENE.hearth.y, SCENE.hearth.w, SCENE.hearth.h);
        ctx.fillStyle = '#18303c'; ctx.fillRect(SCENE.water.x, SCENE.water.y, SCENE.water.w, SCENE.water.h);
        ctx.fillStyle = '#2c2012'; ctx.fillRect(SCENE.oil.x, SCENE.oil.y, SCENE.oil.w, SCENE.oil.h);
      }
    }
    if (!wheelScene) ctx.drawImage(embers(), COALS.x - COALS.rx, COALS.y - COALS.ry);
    // the fire breathes, and blazes while the billet is in it
    const h = SCENE.hearth, hot = phase === 'hammer' && peek().pause > 0 ? 0.45 : 0;
    const glow = 0.55 + 0.1 * Math.sin(t * 2.3) + 0.06 * Math.sin(t * 5.7) + hot;
    const cx = h.x + h.w * 0.5, cy = h.y + h.h * 0.72;
    const fire = ctx.createRadialGradient(cx, cy, 10, cx, cy, wheelScene ? 500 : 720);
    fire.addColorStop(0, `rgba(255,170,70,${0.38 * glow})`); fire.addColorStop(0.35, `rgba(220,90,25,${0.16 * glow})`); fire.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = fire; ctx.fillRect(0, 0, W0, H0); ctx.restore();
  }
  // the bed of coals in the hearth, drawn once: lumps of dark coal with the fire showing between them
  let emberBed = null;
  function embers() {
    if (emberBed) return emberBed;
    const c = document.createElement('canvas'), g = c.getContext('2d'), { rx, ry } = COALS;
    c.width = rx * 2; c.height = ry * 2;
    g.save(); g.beginPath(); g.ellipse(rx, ry, rx, ry, 0, 0, Math.PI * 2); g.clip();
    const heat = g.createRadialGradient(rx, ry, 10, rx, ry, rx);
    heat.addColorStop(0, '#ffd27a'); heat.addColorStop(0.35, '#ff8a24'); heat.addColorStop(0.75, '#b2330c'); heat.addColorStop(1, '#3a0e04');
    g.fillStyle = heat; g.fillRect(0, 0, c.width, c.height);
    const r = seeded(77);
    for (let i = 0; i < 900; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()), x = rx + Math.cos(a) * d * rx, y = ry + Math.sin(a) * d * ry;
      const s = 4 + r() * 9 * (1.1 - d * 0.4), lit = Math.max(0, 1 - d) * r();
      g.fillStyle = `rgb(${18 + lit * 90 | 0},${10 + lit * 26 | 0},${8 + lit * 8 | 0})`;
      g.beginPath();
      const n = 5 + (r() * 3 | 0);
      for (let k = 0; k < n; k++) { const b = (k / n) * Math.PI * 2, q = s * (0.7 + r() * 0.5); g[k ? 'lineTo' : 'moveTo'](x + Math.cos(b) * q, y + Math.sin(b) * q * 0.7); }
      g.closePath(); g.fill();
    }
    g.restore();
    // a soft edge, so the bed sits in the hearth rather than on it
    const edge = g.createRadialGradient(rx, ry, rx * 0.8, rx, ry, rx);
    edge.addColorStop(0, 'rgba(0,0,0,0)'); edge.addColorStop(1, 'rgba(0,0,0,0.55)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = edge;
    g.beginPath(); g.ellipse(rx, ry, rx, ry, 0, 0, Math.PI * 2); g.fill();
    return (emberBed = c);
  }
  // a place you can click, lit gold under the hammer
  function hotspot(r, label, on) {
    if (!on) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,214,120,0.85)'; ctx.lineWidth = 3; ctx.setLineDash([10, 8]);
    ctx.strokeRect(r.x, r.y, r.w, r.h);
    ctx.setLineDash([]); ctx.fillStyle = 'rgba(20,14,8,0.8)';
    ctx.font = '600 26px Georgia, serif'; ctx.textAlign = 'center';
    const tw = ctx.measureText(label).width + 28;
    ctx.fillRect(r.x + r.w / 2 - tw / 2, r.y - 46, tw, 38);
    ctx.fillStyle = '#ffd77a'; ctx.fillText(label, r.x + r.w / 2, r.y - 18);
    ctx.restore();
  }
  function drawOutline(target, shown, band, clarity) {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      trace(shown.map((v) => v + band), side, B.unit);
      const inner = shown.map((v) => Math.max(0.02, v - band)).reverse();
      const y = (i) => B.y + side * inner[i] * B.unit, x = (i) => barX(SEGMENTS - 1 - i);
      ctx.lineTo(x(0) + 12, y(0));
      for (let i = 0; i < SEGMENTS - 1; i++) ctx.quadraticCurveTo(x(i), y(i), (x(i) + x(i + 1)) / 2, (y(i) + y(i + 1)) / 2);
      ctx.lineTo(x(SEGMENTS - 1) - 12, y(SEGMENTS - 1));
      ctx.closePath();
      ctx.fillStyle = `rgba(255,204,96,${0.12 + clarity * 0.1})`; ctx.fill();
      ctx.beginPath(); trace(shown, side, B.unit);
      ctx.setLineDash([12, 9]); ctx.lineWidth = 2 + clarity * 1.5; ctx.strokeStyle = `rgba(255,214,120,${0.4 + clarity * 0.55})`; ctx.stroke();
      ctx.setLineDash([]);
    }
    if (!run || clarity < 0.7) return;
    // a trained eye sees which slices are right (and, sharper still, which went too thin)
    for (let i = 0; i < SEGMENTS; i++) {
      const right = sliceRight(f(), i), thin = clarity >= 0.85 && f().bar[i] < target[i] && !right;
      if (!right && !thin) continue;
      ctx.fillStyle = right ? '#8fe36a' : '#e0584a';
      ctx.beginPath(); ctx.arc(barX(i), B.y + B.unit * 1.25, 6, 0, Math.PI * 2); ctx.fill();
    }
  }
  // the billet: glowing by its heat, grey steel once quenched; its hammer-marks and cracks on it
  function drawBar(values, heat, steel, unit = B.unit) {
    shapePath(values, unit);
    const g = ctx.createLinearGradient(0, B.y - unit, 0, B.y + unit);
    if (steel) { g.addColorStop(0, '#6f7882'); g.addColorStop(0.42, '#d5dbe0'); g.addColorStop(0.5, '#f4f7f9'); g.addColorStop(0.58, '#9aa2ab'); g.addColorStop(1, '#424850'); }
    else { g.addColorStop(0, heatColor(heat, 0.7)); g.addColorStop(0.45, heatColor(heat)); g.addColorStop(0.55, heatColor(Math.min(1, heat + 0.08))); g.addColorStop(1, heatColor(heat, 0.5)); }
    ctx.save();
    if (heat > COLD && !steel) { ctx.shadowColor = heatColor(heat, 0.9); ctx.shadowBlur = 60 * heat; }
    ctx.fillStyle = g; ctx.fill();
    ctx.restore();
    ctx.save(); shapePath(values, unit); ctx.clip();
    // scale on the hot metal, or the temper colours along a quenched blade
    if (!steel && heat > 0.2) {
      ctx.globalAlpha = 0.18;
      for (let i = 0; i < 26; i++) { ctx.fillStyle = i % 2 ? '#3a1408' : '#fff2c0'; ctx.fillRect(B.x0 - 20 + ((i * 97) % 600), B.y - unit + ((i * 53) % (unit * 2)), 14 + (i % 4) * 6, 3); }
    }
    if (steel && heat > 0.05) { ctx.globalAlpha = heat * 0.5; ctx.fillStyle = heat > 0.8 ? '#4660b0' : '#d6963c'; ctx.fillRect(0, 0, W0, H0); }
    ctx.restore();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(0,0,0,0.5)'; shapePath(values, unit); ctx.stroke();
    ctx.strokeStyle = 'rgba(20,14,10,0.9)'; ctx.lineWidth = 2.6;
    for (const c of cracks) {
      const y0 = B.y - values[c.i] * unit * c.a, x = barX(c.i) + c.dx;
      ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x + c.j, y0 + c.len * 0.5); ctx.lineTo(x - c.j, y0 + c.len); ctx.stroke();
    }
  }
  // the tongs in the smith's other hand, gripping the billet's grip end
  function drawTongs(y = B.y) {
    const img = pic('tongs.png'), jx = B.x0 - 14;
    if (img) { ctx.drawImage(img, jx - TONGS.jaws[0], y - TONGS.jaws[1]); return; }
    ctx.save();
    ctx.strokeStyle = '#2b2a2a'; ctx.lineCap = 'round';
    for (const s of [-1, 1]) { ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(jx + 10, y + s * 14); ctx.lineTo(jx - 90, y + s * 12); ctx.lineTo(jx - 600, y + 260 + s * 18); ctx.stroke(); }
    ctx.fillStyle = '#3a2414'; ctx.beginPath(); ctx.ellipse(jx - 590, y + 262, 64, 46, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // The hammer, where the pointer is: hovering over the slice it will strike, raised; drawn up
  // further as a strong blow is charged; falling when it is let go
  function drawHammer(now) {
    if (!ptr.in && !swing) return;
    const appear = Math.min(1, (now - ptr.at) / 220); // the cursor grows into the hammer
    // where its face would land, and how far it is swung up about the hand (0 = on the metal)
    let x = ptr.x, y = ptr.y, rot = 0.35, lift = 40;
    const target = swing ? swing.i : phase === 'hammer' ? hover : -1;
    if (target >= 0 && run) { x = barX(target); y = B.y - f().bar[target] * B.unit * 0.35; rot = 0.3; lift = 20; }
    if (charge) { const k = Math.min(1, (now - charge.at) / STRONG_MS); rot = 0.3 + 0.55 * k; lift = 20 + 40 * k; }
    if (swing) {
      const k = (now - swing.at) / SWING_MS, from = swing.kind === 'strong' ? 0.85 : 0.3, fromLift = swing.kind === 'strong' ? 60 : 20;
      if (k < 1) { rot = from * (1 - k * k); lift = fromLift * (1 - k * k); }
      else { const back = Math.sin(Math.min(1, (k - 1) * 1.2) * Math.PI); rot = 0.12 * back; lift = 6 * back; }
    }
    ctx.save();
    // the hand: up and to the right of the face, the hammer turning about it
    ctx.translate(x + (HAMMER.grip[0] - HAMMER.face[0]) * appear, y - lift + (HAMMER.grip[1] - HAMMER.face[1]) * appear);
    ctx.rotate(rot);
    ctx.scale(appear, appear);
    ctx.translate(-HAMMER.grip[0], -HAMMER.grip[1]);
    const img = pic('hammer.png');
    if (img) ctx.drawImage(img, 0, 0);
    else {
      ctx.fillStyle = '#6a4a2c'; ctx.fillRect(HAMMER.face[0], HAMMER.grip[1] - 10, HAMMER.grip[0] - HAMMER.face[0], 20);
      const g = ctx.createLinearGradient(HAMMER.face[0] - 36, 0, HAMMER.face[0] + 36, 0); g.addColorStop(0, '#9aa0a8'); g.addColorStop(0.5, '#5d6168'); g.addColorStop(1, '#33363b');
      ctx.fillStyle = g; ctx.fillRect(HAMMER.face[0] - 36, HAMMER.face[1] - 120, 72, 120);
      ctx.fillStyle = '#c8ccd2'; ctx.fillRect(HAMMER.face[0] - 38, HAMMER.face[1] - 10, 76, 10);
      ctx.fillStyle = '#3a2414'; ctx.beginPath(); ctx.ellipse(HAMMER.grip[0], HAMMER.grip[1], 54, 42, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    // the charge: a ring that fills as a strong blow is drawn back
    if (charge) {
      const k = Math.min(1, (now - charge.at) / STRONG_MS);
      ctx.save(); ctx.lineWidth = 7; ctx.strokeStyle = k >= 1 ? '#ff9a3a' : 'rgba(255,214,120,0.8)';
      ctx.beginPath(); ctx.arc(x, y - 30, 34, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); ctx.stroke();
      if (k >= 1) { ctx.font = '700 24px Georgia, serif'; ctx.fillStyle = '#ffb35a'; ctx.textAlign = 'center'; ctx.fillText('STRONG', x, y - 80); }
      ctx.restore();
    }
  }
  function drawHeat(heat, word, mark) {
    const x = 1500, y = 120, h = 360, w = 22;
    ctx.fillStyle = 'rgba(8,6,4,0.75)'; ctx.fillRect(x - 14, y - 46, w + 28, h + 96);
    const g = ctx.createLinearGradient(0, y + h, 0, y);
    for (const [at] of HEAT_COLORS) g.addColorStop(at, heatColor(at));
    ctx.fillStyle = '#0c0a08'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = g; ctx.fillRect(x, y + h * (1 - heat), w, h * heat);
    ctx.strokeStyle = '#e8d9b0'; ctx.lineWidth = 2; ctx.strokeRect(x - 1, y - 1, w + 2, h + 2);
    const markY = y + h * (1 - mark);
    ctx.beginPath(); ctx.moveTo(x - 10, markY); ctx.lineTo(x + w + 10, markY); ctx.stroke();
    ctx.fillStyle = '#e8d9b0'; ctx.font = '20px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('HEAT', x + w / 2, y - 16);
    ctx.fillText(word, x + w / 2, mark < 1 ? markY + 26 : y + h + 30);
  }
  function drawSparks(dt) {
    for (let n = sparks.length - 1; n >= 0; n--) {
      const s = sparks[n];
      s.life -= dt; if (s.life <= 0) { sparks.splice(n, 1); continue; }
      s.vy += 1800 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
      ctx.globalAlpha = Math.min(1, s.life * 3);
      ctx.strokeStyle = s.color; ctx.lineWidth = s.size;
      ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx * 0.02, s.y - s.vy * 0.02); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  // what each blow did, said at once where it landed
  function drawWords(dt) {
    ctx.textAlign = 'center';
    for (let n = words.length - 1; n >= 0; n--) {
      const w2 = words[n];
      w2.life -= dt; if (w2.life <= 0) { words.splice(n, 1); continue; }
      w2.y -= 60 * dt;
      ctx.globalAlpha = Math.min(1, w2.life * 2);
      ctx.font = `700 ${w2.big ? 34 : 26}px Georgia, serif`;
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.strokeText(w2.text, w2.x, w2.y);
      ctx.fillStyle = w2.color; ctx.fillText(w2.text, w2.x, w2.y);
    }
    ctx.globalAlpha = 1;
  }
  const word = (text, x, y, color = '#fff3cf', big = false) => { words.push({ text, x, y, color, big, life: 1.1 }); if (words.length > 8) words.shift(); };
  function drawQuench(at) {
    const x = 300, w2 = 1000, y = 880, h = 30, zone = quenchZone(f(), armed?.bath || bathNow);
    ctx.fillStyle = 'rgba(8,6,4,0.85)'; ctx.fillRect(x - 20, y - 60, w2 + 40, h + 80);
    ctx.fillStyle = '#0c0a08'; ctx.fillRect(x, y, w2, h);
    ctx.fillStyle = 'rgba(120,170,200,0.35)'; ctx.fillRect(x + w2 * (0.5 - zone), y, w2 * zone * 2, h);
    ctx.fillStyle = '#bfe6ff'; ctx.fillRect(x + w2 * (0.5 - zone / 2), y, w2 * zone, h);
    ctx.strokeStyle = '#e8d9b0'; ctx.lineWidth = 2; ctx.strokeRect(x - 1, y - 1, w2 + 2, h + 2);
    ctx.fillStyle = '#fff'; ctx.fillRect(x + w2 * at - 4, y - 14, 8, h + 28);
    ctx.fillStyle = '#e8d9b0'; ctx.font = '24px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(`TEMPER · ${BATHS[bathNow].name.toUpperCase()} QUENCH`, x + w2 / 2, y - 22);
  }
  let bathNow = 'water';
  function drawWheelBits(edge, now) {
    const wl = SCENE.wheel, spin = (now / 1000) * (grinding ? (grinding.kind === 'heavy' ? 16 : 9) : 0.4);
    if (!pic('wheel.jpg')) {
      ctx.strokeStyle = 'rgba(40,38,34,0.55)'; ctx.lineWidth = 4;
      for (let n = 0; n < 9; n++) { const a = spin + (n * Math.PI * 2) / 9; ctx.beginPath(); ctx.moveTo(wl.x + Math.cos(a) * wl.r * 0.2, wl.y + Math.sin(a) * wl.r * 0.2); ctx.lineTo(wl.x + Math.cos(a) * wl.r * 0.95, wl.y + Math.sin(a) * wl.r * 0.95); ctx.stroke(); }
    } else if (grinding) {
      // the stone's grit streaks round as it turns
      ctx.save(); ctx.globalAlpha = 0.22; ctx.strokeStyle = '#1b1a18'; ctx.lineWidth = 3;
      for (let n = 0; n < 14; n++) { const a = spin + n * 0.45; ctx.beginPath(); ctx.arc(wl.x, wl.y, wl.r * (0.55 + (n % 5) * 0.09), a, a + 0.25); ctx.stroke(); }
      ctx.restore();
    }
    // keenness against the smith's own gold mark, and the burr
    const x = 300, w2 = 1000, y = 46, h = 24, band = keenBand(f()) + (1 - f().clarity) * 0.05;
    ctx.fillStyle = 'rgba(8,6,4,0.8)'; ctx.fillRect(x - 20, y - 46, w2 + 40, h + 66);
    ctx.fillStyle = '#0c0a08'; ctx.fillRect(x, y, w2, h);
    ctx.fillStyle = '#cfd6dc'; ctx.fillRect(x, y, w2 * edge.sharp, h);
    ctx.fillStyle = `rgba(255,204,96,${0.3 + f().clarity * 0.4})`; ctx.fillRect(x + w2 * (edge.shown - band), y - 8, w2 * band * 2, h + 16);
    ctx.strokeStyle = '#e8d9b0'; ctx.lineWidth = 2; ctx.strokeRect(x - 1, y - 1, w2 + 2, h + 2);
    ctx.font = '22px Georgia, serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#e8d9b0'; ctx.fillText('KEENNESS', x, y - 14);
    ctx.textAlign = 'right'; ctx.fillStyle = edge.burr > 0.4 ? '#ff9a8a' : edge.burr < 0.05 ? '#8fe36a' : '#e8d9b0';
    ctx.fillText(edge.burr < 0.05 ? 'no burr' : `burr ${Math.round(edge.burr * 100)}%`, x + w2, y - 14);
  }

  function draw(now) {
    frame = requestAnimationFrame(draw);
    const dt = Math.min(0.1, (now - last) / 1000), t = now / 1000;
    last = now;
    if (swing && !swing.landed && now - swing.at >= SWING_MS) land(swing.at + SWING_MS);
    if (swing && now - swing.at > SWING_MS * 2.2) swing = null;
    if (armed && now - armed.at > 2500) armed = null;
    if (phase === 'steam' && now - phaseAt > 1100) toWheel();
    // while held on the wheel: scorching lets go of the piece by itself
    let edge = null;
    if (phase === 'grind') {
      edge = peek(now, grinding && now >= grinding.at ? grinding.kind : null).edge;
      if (grinding) {
        const held = now - grinding.at;
        if (edge.heat >= 1 || held >= 60000) stopGrind(now);
        for (let k = 0; k < (grinding?.kind === 'heavy' ? 4 : 2); k++) sparks.push({ x: SCENE.wheel.x - SCENE.wheel.r + 30, y: SCENE.wheel.y, vx: 100 + Math.random() * 500, vy: 200 + Math.random() * 300, life: 0.2 + Math.random() * 0.35, size: 2 + Math.random() * 2, color: Math.random() < 0.5 ? '#ffd27a' : '#ff9a3a' });
      }
    }
    ctx.save();
    ctx.clearRect(-ox / scale, -oy / scale, CW / scale + 2, CH / scale + 2);
    if (shake > 0) { ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake = Math.max(0, shake - dt * 60); }
    const wheelScene = phase === 'grind' || phase === 'checking' || phase === 'done';
    drawRoom(t, wheelScene);
    const values = run ? f().bar : plan().map(() => 1);
    if (!wheelScene) {
      const pk = run && phase === 'hammer' ? peek(now) : null;
      const infire = pk && pk.pause > 0;
      // into the fire: the billet slides into the hearth and back out glowing
      let heat = !run ? 0.95 : phase === 'steam' ? Math.max(0, 0.5 - (now - phaseAt) / 1000) : phase === 'quench' ? f().heat : pk.heat;
      ctx.save();
      if (infire) {
        const k = 1 - pk.pause / 1300, out = Math.sin(Math.min(1, k) * Math.PI);
        ctx.translate(-430 * out, -80 * out);
        heat = Math.min(1, fireFrom + (1 - fireFrom) * k);
      }
      if (phase === 'steam') ctx.translate(430, 10);
      drawBar(values, heat, false);
      drawTongs();
      ctx.restore();
      if (phase === 'design' || (phase === 'hammer' && !infire) || phase === 'lighting') {
        const target = run ? f().target : plan();
        drawOutline(target, run ? f().shown : target, run ? f().band : 0.03, run ? f().clarity : 0.6);
      }
      if (phase === 'hammer') {
        hotspot(SCENE.hearth, f().heats >= FREE_HEATS ? 'Into the fire (burns metal)' : `Into the fire (${FREE_HEATS - f().heats} free)`, ptr.in && inRect(ptr, SCENE.hearth));
        hotspot(SCENE.water, armed?.bath === 'water' ? 'Click again: water quench' : 'Water quench: best temper', ptr.in && inRect(ptr, SCENE.water) || armed?.bath === 'water');
        hotspot(SCENE.oil, armed?.bath === 'oil' ? 'Click again: oil quench' : 'Oil quench: gentler', ptr.in && inRect(ptr, SCENE.oil) || armed?.bath === 'oil');
        // the slice the hammer is over
        if (hover >= 0 && !infire) { ctx.fillStyle = 'rgba(255,240,200,0.08)'; const sw = (B.x1 - B.x0) / (SEGMENTS - 1); ctx.fillRect(barX(hover) - sw / 2, B.y - B.unit * 1.15, sw, B.unit * 2.3); }
        drawHeat(heat, 'cold', COLD);
        say(infire ? TIPS.fire : armed ? TIPS.tub(armed.bath) : heat < COLD ? TIPS.cold : TIPS.hammer);
      }
      if (phase === 'quench') drawQuench(peek(now).quenchAt);
      drawHammer(now);
      if (phase === 'steam') {
        ctx.fillStyle = `rgba(220,232,240,${0.55 * Math.max(0, 1 - (now - phaseAt) / 1100)})`;
        for (let n = 0; n < 12; n++) { ctx.beginPath(); ctx.arc(SCENE.water.x + 40 + n * 18, SCENE.water.y + 60 - (now - phaseAt) * (0.2 + (n % 3) * 0.08), 30 + (now - phaseAt) * 0.07, 0, Math.PI * 2); ctx.fill(); }
      }
    } else {
      // at the wheel: the blade laid against the stone
      ctx.save();
      ctx.translate(SCENE.wheel.x - SCENE.wheel.r + 30, SCENE.wheel.y);
      ctx.scale(0.7, 0.7);
      ctx.translate(-B.x1, -B.y);
      drawBar(values, edge ? edge.heat : 0, true);
      ctx.restore();
      if (edge) {
        drawWheelBits(edge, now);
        drawHeat(edge.heat, 'scorch', 1);
        hotspot(SCENE.trough, 'Dip it to cool', ptr.in && inRect(ptr, SCENE.trough));
        hotspot(SCENE.strop, 'Strop the burr', ptr.in && inRect(ptr, SCENE.strop));
        if (!grinding && ptr.in && onWheel(ptr)) hotspot({ x: SCENE.wheel.x - 120, y: SCENE.wheel.y - 20, w: 240, h: 0 }, 'Hold to grind', true);
        if (phase === 'grind') say(edge.heat > 0.75 ? TIPS.hot : TIPS.grind);
      }
    }
    drawSparks(dt);
    drawWords(dt);
    ctx.restore();
  }

  // ---------- the work ----------
  async function begin() {
    if (phase !== 'design' && phase !== 'lighting') return;
    phase = 'lighting'; show('[data-design]', false); show('[data-start]', false); say(TIPS.lighting);
    const body = { item: it.id, ore: job.ore || null, w, p, hammer: job.hammer, need: job.need, level: job.level, str: job.str, eye: job.eye || 0 };
    let s = null;
    try { s = await job.start(body); } catch (e) { console.warn('forge start:', e?.message || e); }
    if (!running) return;
    if (!s) { // no server to check it: forge on, but the piece won't carry a signed print
      unsigned = true;
      s = { run: 0, seed: 1 + Math.floor(Math.random() * 2147483000), spec: { ...body, metal: job.metal } };
    }
    serverRun = s.run;
    run = forgeRun(it, s.spec, s.seed);
    eye(f().clarity);
    lastT = performance.now();
    phase = 'hammer'; phaseAt = lastT;
  }
  function land(at) {
    swing.landed = true;
    const i = swing.i, kind = swing.kind;
    const before = f().bar[i];
    const r = step(kind === 'strong' ? 's' : 'l', i, 0, at);
    if (!r) return;
    const strong = kind === 'strong', x = barX(i), y = B.y - f().bar[i] * B.unit;
    const n = r.cold ? 6 : strong ? 36 : 14;
    for (let k = 0; k < n; k++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6, v = (strong ? 900 : 560) * (0.4 + Math.random() * 0.6);
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.25 + Math.random() * 0.45, size: 2 + Math.random() * 2.5, color: r.cold ? '#8a8a90' : Math.random() < 0.5 ? '#ffd27a' : '#ff9a3a' });
    }
    if (sparks.length > 240) sparks.splice(0, sparks.length - 240);
    shake = strong ? 9 : 3;
    if (r.cracked) { cracks.push({ i, dx: (Math.random() - 0.5) * 20, j: 6 + Math.random() * 6, len: B.unit * (0.25 + Math.random() * 0.3), a: 0.9 }); word(strong ? 'Cracked! Strain −' : 'Cracked!', x, y - 40, '#ff7a6a', true); }
    else if (strong && r.cold) word('Strain!', x, y - 40, '#ffb35a', true);
    else if (sliceRight(f(), i)) word('Right', x, y - 40, '#8fe36a');
    else if (f().bar[i] < f().target[i] - 0.02 && before >= f().target[i] - 0.02) word('Too thin', x, y - 40, '#ff7a6a');
    else word(strong ? `−${Math.round(r.moved * 100)}` : `−${Math.max(1, Math.round(r.moved * 100))}`, x, y - 40, strong ? '#ffb35a' : '#fff3cf');
  }
  function toFire(at = performance.now()) {
    if (phase !== 'hammer' || peek(at).pause > 0) return;
    fireFrom = peek(at).heat;
    step('f', 0, 0, at);
  }
  function quenchIn(bath, at = performance.now()) {
    if (phase !== 'hammer' || peek(at).pause > 0) return;
    if (armed?.bath !== bath) { armed = { bath, at }; return; }
    armed = null; bathNow = bath;
    if (step('q', bath === 'oil' ? 1 : 0, 0, at) === null) return;
    phase = 'quench'; phaseAt = at; say(TIPS.quench);
  }
  function plunge(at = performance.now()) {
    if (phase !== 'quench') return;
    const temper = step('p', 0, 0, at);
    phase = 'steam'; phaseAt = at;
    word(temper >= 5 ? 'A perfect temper!' : temper > 0 ? 'A good temper' : temper === 0 ? 'A fair temper' : 'It hissed too hard: a poor temper', 800, 420, temper > 0 ? '#bfe6ff' : '#ffb35a', true);
  }
  function toWheel() {
    phase = 'grind'; phaseAt = performance.now();
    show('[data-finish]', true); show('[data-heavy-wrap]', true);
  }
  const heavyOn = () => el.querySelector('[data-heavy]').checked;
  function startGrind(kind, at = performance.now()) {
    if (phase !== 'grind' || grinding || peek(at).pause > 0) return;
    grinding = { at, kind };
  }
  function stopGrind(at = performance.now()) {
    if (!grinding) return;
    const g = grinding; grinding = null;
    const dur = Math.round(at - g.at);
    if (dur <= 0) return;
    const was = f().edge.scorched;
    // (the step starts where the hold began: the time before it is the steel resting)
    const dt = Math.max(0, Math.round(g.at - lastT));
    if (run.act([dt, 'g', g.kind === 'heavy' ? 1 : 0, Math.min(60000, dur)]) === null) return;
    lastT += dt + Math.min(60000, dur);
    if (!was && f().edge.scorched) { shake = 10; word('Scorched! The temper has suffered', 800, 300, '#ff7a6a', true); }
  }
  function wheelAct(code) {
    if (phase !== 'grind' || grinding) return;
    if (step(code) === null) return;
    word(code === 'd' ? 'Cooled in the trough' : 'Stropped', 800, 300, '#bfe6ff');
  }
  async function finish() {
    if (phase !== 'grind' || grinding) return;
    if (step('F') === null) return;
    phase = 'checking'; show('[data-finish]', false); show('[data-heavy-wrap]', false); say(TIPS.checking);
    const local = printOf(run, 0);
    let fp = local, fs = null;
    if (!unsigned) {
      try { const r = await job.finish(serverRun, run.log, local); if (r?.fp) { fp = r.fp; fs = r.fs || null; } } catch (e) { console.warn('forge finish:', e?.message || e); }
    }
    if (!running) return;
    showResult(fp, fs);
  }
  function showResult(fp, fs) {
    phase = 'done';
    const q = qualityOf(fp.q), name = `${qualityName(it.name, q.q)}${job.plus ? ` +${job.plus}` : ''}`;
    const a = attributes(it, { fp, by: 'you' });
    result = { quality: q, total: fp.total, w: fp.w, fp: fs ? fp : null, fs, temper: fp.t, finish: fp.f, cracks: fp.k, burnt: fp.b };
    const pct = Math.round((q.mult - 1) * 100);
    const rows = [
      designs && ['Blade', `${a.profile}${fp.w ? `, ${MAKES.find((m) => m.w === fp.w).name.toLowerCase()} make` : ''}`],
      ['Metal', a.metal], ['Hammer', a.hammer],
      designs && ['Sharpness', `${a.sharp} / 100`], designs && ['Balance', `${a.balance} / 100`],
      ['Weight', `${a.kg} kg`], ['Toughness', `${a.tough} / 100`], ['Durability', `${a.maxDur}`],
      ['Temper', `${fp.t > 0 ? '+' : ''}${fp.t}`], ['Finish', `${fp.f > 0 ? '+' : ''}${fp.f}`],
    ].filter(Boolean);
    const extras = designs ? `<label class="forge-name">Name it <small>(optional)</small><input type="text" maxlength="${NAME_MAX}" placeholder="${esc(it.name)}" data-name autocomplete="off" spellcheck="false"></label>
      <div class="forge-inlays">${[['', 'No inlay', 'leave it plain'], ...Object.entries(INLAYS).map(([id, k]) => [id, `${k.name} inlay`, `${k.n} ${ITEMS[k.ore]?.name || k.name} · ${k.text}`])].map(([id, label, text]) => `<button type="button" class="forge-btn${id ? ` inlay-${id}` : ' on'}" data-inlay="${id}"${id && !job.canInlay?.(id) ? ' disabled' : ''}><b>${label}</b><small>${esc(text)}</small></button>`).join('')}</div>
      <p class="forge-sum" data-name-says></p>` : '';
    const card = document.createElement('div');
    card.className = 'forge-result';
    card.innerHTML = `<p class="forge-grade" style="--q:${q.color}">${esc(q.name)}</p><h3>${esc(name)}</h3>
      <p class="forge-sum">Score <b>${fp.total}</b> of 100 · ${pct ? `${pct > 0 ? `${pct}% stronger` : `${-pct}% weaker`} than a plain one, for good.` : 'as strong as any plain one.'}</p>
      <table class="sword-stats">${rows.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table>
      ${a.why.length ? `<ul class="sword-why">${a.why.map(([k, v]) => `<li><b>${esc(k)}:</b> ${esc(v)}</li>`).join('')}</ul>` : ''}
      ${fs || !job.finish ? '' : '<p class="forge-sum faint">The forge could not be checked just now, so this piece carries no forge print.</p>'}
      ${extras}<button type="button" class="gold-button" data-take>Take it</button>`;
    el.querySelector('.forge-box').appendChild(card);
    say('');
    card.querySelector('[data-name]')?.addEventListener('input', () => { card.querySelector('[data-name-says]').textContent = ''; });
    card.querySelector('[data-take]').focus();
  }
  function take() {
    if (phase !== 'done') return;
    const input = el.querySelector('[data-name]');
    if (input) {
      const nm = job.nameOk ? job.nameOk(input.value) : '';
      if (nm === null) { el.querySelector('[data-name-says]').textContent = 'That name is not allowed. Use letters and numbers, and nothing rude.'; input.focus(); return; }
      result.nm = nm;
      result.inl = el.querySelector('[data-inlay].on')?.dataset.inlay || null;
    }
    stop(result);
  }

  // ---------- controls ----------
  canvas.addEventListener('pointerenter', (e) => { ptr = { ...toScene(e), in: true, at: performance.now() }; });
  canvas.addEventListener('pointermove', (e) => { const q = toScene(e); ptr.x = q.x; ptr.y = q.y; if (!ptr.in) { ptr.in = true; ptr.at = performance.now(); } hover = phase === 'hammer' && onBar(q) ? sliceAt(q.x) : charge ? hover : -1; });
  canvas.addEventListener('pointerleave', () => { ptr.in = false; hover = -1; charge = null; stopGrind(); });
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    canvas.setPointerCapture?.(e.pointerId);
    const q = toScene(e), now = performance.now();
    ptr.x = q.x; ptr.y = q.y; if (!ptr.in) { ptr.in = true; ptr.at = now; }
    if (phase === 'quench') { plunge(now); return; }
    if (phase === 'grind') {
      if (inRect(q, SCENE.trough)) wheelAct('d');
      else if (inRect(q, SCENE.strop)) wheelAct('t');
      else if (onWheel(q)) startGrind(e.shiftKey || heavyOn() || e.button === 2 ? 'heavy' : 'light', now);
      return;
    }
    if (phase !== 'hammer') return;
    if (inRect(q, SCENE.hearth)) { toFire(now); return; }
    if (inRect(q, SCENE.water)) { quenchIn('water', now); return; }
    if (inRect(q, SCENE.oil)) { quenchIn('oil', now); return; }
    armed = null;
    if (onBar(q) && !swing && peek(now).pause <= 0) { hover = sliceAt(q.x); if (hover >= 0) charge = { at: now, right: e.button === 2 }; }
  });
  canvas.addEventListener('pointerup', () => {
    const now = performance.now();
    if (phase === 'grind') { stopGrind(now); return; }
    if (!charge || phase !== 'hammer') { charge = null; return; }
    const kind = charge.right || now - charge.at >= STRONG_MS ? 'strong' : 'light';
    charge = null;
    if (hover >= 0 && !swing) swing = { i: hover, kind, at: now, landed: false };
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.make != null) { if (phase !== 'design') return; w = Number(b.dataset.make); for (const x of el.querySelectorAll('[data-make]')) x.classList.toggle('on', x === b); }
    else if (b.dataset.profile != null) { if (phase !== 'design') return; p = Number(b.dataset.profile); for (const x of el.querySelectorAll('[data-profile]')) x.classList.toggle('on', x === b); }
    else if (b.dataset.start != null) begin();
    else if (b.dataset.finish != null) finish();
    else if (b.dataset.take != null) take();
    else if (b.dataset.inlay != null) { for (const x of el.querySelectorAll('[data-inlay]')) x.classList.toggle('on', x === b); }
    else if (b.dataset.scrap != null) {
      if (b.dataset.sure) stop(null);
      else { b.dataset.sure = '1'; b.textContent = 'Scrap it and lose the materials?'; }
    }
  });
  // the anvil takes the keyboard while it is open (its keys: Controls → Forging)
  function keys(e) {
    e.stopPropagation();
    if (e.target.matches?.('input[type=text]')) { if (e.type === 'keydown' && e.code === 'Enter') { e.preventDefault(); take(); } return; }
    if (phase === 'grind') {
      if (keyIs(e.code, 'fg_heavy') || keyIs(e.code, 'fg_grind')) { e.preventDefault(); if (e.type === 'keydown') { if (!e.repeat) startGrind(keyIs(e.code, 'fg_heavy') || e.shiftKey || heavyOn() ? 'heavy' : 'light'); } else stopGrind(); }
      else if (e.type === 'keydown' && !e.repeat) { if (keyIs(e.code, 'fg_dip')) wheelAct('d'); else if (keyIs(e.code, 'fg_strop')) wheelAct('t'); else if (keyIs(e.code, 'fg_finish')) { e.preventDefault(); finish(); } }
      return;
    }
    if (e.type !== 'keydown' || e.repeat) return;
    const is = (id) => keyIs(e.code, id);
    if (is('fa_light')) keyMode = 'light';
    else if (is('fa_strong')) keyMode = 'strong';
    else if (is('fa_fire')) toFire();
    else if (is('fa_water')) { quenchIn('water'); quenchIn('water'); }
    else if (is('fa_oil')) { quenchIn('oil'); quenchIn('oil'); }
    else if (is('fa_hit')) { e.preventDefault(); if (phase === 'quench') plunge(); else if (phase === 'hammer' && hover >= 0 && !swing && peek().pause <= 0) swing = { i: hover, kind: keyMode, at: performance.now(), landed: false }; }
    else if (is('fa_go')) { e.preventDefault(); if (phase === 'done') take(); else if (phase === 'design') begin(); }
  }
  for (const type of ['keydown', 'keyup']) window.addEventListener(type, keys, true);
  window.addEventListener('resize', resize);

  function stop(made) {
    if (!running) return;
    running = null;
    cancelAnimationFrame(frame);
    for (const type of ['keydown', 'keyup']) window.removeEventListener(type, keys, true);
    window.removeEventListener('resize', resize);
    el.remove();
    onDone(made);
  }
  running = () => stop(null);
  say(designs ? TIPS.design : TIPS.lighting);
  resize();
  frame = requestAnimationFrame(draw);
  if (!designs) begin();
  return running;
}
