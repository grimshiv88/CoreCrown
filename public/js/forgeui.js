// The anvil: the hammer work a Blacksmith does to forge a piece (the rules are in data/forging.mjs).
// A window over the game with the hot billet on the anvil. A weapon is first given its make (light,
// balanced or heavy). Then aim at the metal and strike: light hits
// for fine work, strong hits to move a lot; back in the fire when it cools; quench it; then bring
// it to keen on the wheel (dip it before it scorches) and strop off the burr.
// Drawn on one small 2D canvas, and only while the window is open.
import { keyIs, codeFor, keyName } from './data/controls.mjs';
import { SEGMENTS, COLD, FREE_HEATS, newForging, cool, strike, reheat, quench, quenchZone, BATHS, MAKES, grind, rest, dip, strop, keenBand, finishEdge, score, sliceRight, qualityName, INLAYS, NAME_MAX } from './data/forging.mjs';

import { esc } from './esc.mjs';
import { ITEMS } from './data/items.mjs';
// a key as shown on a forge button (nothing when the action has no key)
const kbd = (id) => (codeFor(id) ? `<kbd>${esc(keyName(codeFor(id)))}</kbd>` : '');
// the colour of the metal at each heat, coldest first
const HEAT_COLORS = [[0, [74, 74, 84]], [0.3, [150, 44, 26]], [0.5, [226, 92, 30]], [0.75, [255, 172, 64]], [1, [255, 240, 176]]];
function heatColor(h, dim = 1) {
  const k = Math.max(1, HEAT_COLORS.findIndex(([at]) => at >= h));
  const [a, ca] = HEAT_COLORS[k - 1], [b, cb] = HEAT_COLORS[k];
  const f = Math.min(1, Math.max(0, (h - a) / (b - a)));
  return `rgb(${ca.map((v, i) => Math.round((v + (cb[i] - v) * f) * dim)).join(',')})`;
}
const EYES = [[0.9, 'Master\'s eye'], [0.72, 'Keen eye'], [0.5, 'Steady eye'], [0.35, 'Learning eye'], [0, 'Untrained eye']];

let running = null;
// Plays one forging. `job`: { item, level, need, eye, plus, nameOk, canInlay } (eye = a Legend's art; plus = the better-metal
// bonus, for the name; nameOk(text) gives the tidied name, '' for none or null if it isn't allowed;
// canInlay(id) says if the ore for that inlay is in the bag). onDone gets the score (see
// forging.mjs) with the make `w`, the weapon's name `nm` and its inlay `inl` when the piece is
// taken, or null if it was scrapped.
export function playForge(job, onDone = () => {}) {
  running?.();
  const designs = job.item.kind === 'weapon';
  let f = newForging(job.item, job.level, job.need, Math.random, 0, job.eye || 0);
  const el = document.createElement('div');
  el.className = 'forge-scene';
  el.innerHTML = `<div class="forge-box" role="dialog" aria-label="Forging">
    <div class="forge-head"><h2>${esc(job.item.name)}${job.plus ? ` +${job.plus}` : ''}</h2>
      <span class="forge-eye" title="How clearly you see the outline. It sharpens as your Blacksmith level rises, and with pieces you have long known.">${EYES.find(([at]) => f.clarity >= at)[1]} · ${Math.round(f.clarity * 100)}%</span>
      <button type="button" class="link-button" data-scrap>Scrap it</button></div>
    <canvas></canvas>
    <div class="forge-controls" data-design${designs ? '' : ' hidden'}>
      ${MAKES.map((m) => `<button type="button" class="forge-btn${m.w ? '' : ' on'}" data-make="${m.w}"><b>${m.name}</b><small>${m.text}</small></button>`).join('')}
      <button type="button" class="forge-btn gold" data-start><b>Onto the anvil</b><small>${kbd('fa_go')}</small></button>
    </div>
    <div class="forge-controls" data-hammer${designs ? ' hidden' : ''}>
      <button type="button" class="forge-btn on" data-hit="light"><b>Light hit</b><small>fine work · ${kbd('fa_light')}</small></button>
      <button type="button" class="forge-btn" data-hit="strong"><b>Strong hit</b><small>moves a lot · ${kbd('fa_strong')}</small></button>
      <button type="button" class="forge-btn" data-reheat><b>Back in the fire</b><small data-heats></small></button>
      <button type="button" class="forge-btn gold" data-quench="water"><b>Water quench</b><small>best temper, hard to time · ${kbd('fa_water')}</small></button>
      <button type="button" class="forge-btn gold" data-quench="oil"><b>Oil quench</b><small>gentler, easier · ${kbd('fa_oil')}</small></button>
    </div>
    <div class="forge-controls" data-wheel hidden>
      <button type="button" class="forge-btn" data-grind="light"><b>Grind</b><small>hold · ${kbd('fg_grind')}</small></button>
      <button type="button" class="forge-btn" data-grind="heavy"><b>Heavy grind</b><small>hold · ${codeFor('fg_heavy') ? kbd('fg_heavy') : `<kbd>Shift</kbd> ${kbd('fg_grind')}`}</small></button>
      <button type="button" class="forge-btn" data-dip><b>Dip</b><small>cool it · ${kbd('fg_dip')}</small></button>
      <button type="button" class="forge-btn" data-strop><b>Strop</b><small>off with the burr · ${kbd('fg_strop')}</small></button>
      <button type="button" class="forge-btn gold" data-finish><b>Finish</b><small>${kbd('fg_finish')}</small></button>
    </div>
    <p class="forge-tip" role="status"></p>
  </div>`;
  document.body.appendChild(el);
  const canvas = el.querySelector('canvas'), ctx = canvas.getContext('2d'), tip = el.querySelector('.forge-tip');
  const heatsLabel = el.querySelector('[data-heats]');

  // ---------- state of the window ----------
  let mode = 'light', hover = -1, phase = designs ? 'design' : 'hammer', bath = 'water'; // 'design' | 'hammer' | 'fire' | 'quench' | 'steam' | 'grind' | 'done'
  let grinding = null, spin = 0;                     // on the wheel: 'light' | 'heavy' while held, and how far it has turned
  let phaseT = 0, swing = null, shake = 0, result = null, last = performance.now(), frame = 0, W = 0, H = 0;
  const sparks = [], cracks = [];
  const say = (text) => { if (tip.textContent !== text) tip.textContent = text; };
  const TIPS = {
    design: 'Choose the make. The gold outline shows the shape you will hammer it to.',
    hammer: 'Strike the metal where it stands outside the gold outline. Too thin can\'t be mended, so finish with light hits.',
    cold: 'The metal has gone cold: it will crack. Put it back in the fire.',
    fire: 'Heating…',
    quench: `Plunge it when the needle is in the bright band (click${codeFor('fa_hit') ? `, or ${keyName(codeFor('fa_hit'))}` : ''}).`,
    grind: 'Hold Grind to bring it up to the gold mark, and no further. Dip it before it scorches, then strop off the burr.',
    hot: 'It is nearly scorching: dip it!',
  };
  function labels() {
    const left = FREE_HEATS - f.heats;
    heatsLabel.innerHTML = `${left > 0 ? `${left} free` : 'burns metal'}${codeFor('fa_fire') ? ` · ${kbd('fa_fire')}` : ''}`;
    for (const b of el.querySelectorAll('[data-hit]')) b.classList.toggle('on', b.dataset.hit === mode);
    for (const b of el.querySelectorAll('[data-hammer] .forge-btn')) b.disabled = phase !== 'hammer';
  }

  // ---------- layout: everything is placed from the canvas size ----------
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const barX = (i) => W * 0.2 + (W * 0.6 * i) / (SEGMENTS - 1); // centre of slice i
  const midY = () => H * 0.5;
  const unit = () => H * 0.17;                                    // pixels for a thickness of 1
  const sliceAt = (x) => { const i = Math.round(((x - W * 0.2) / (W * 0.6)) * (SEGMENTS - 1)); return i >= 0 && i < SEGMENTS ? i : -1; };

  // a smooth line through one value per slice, `side` -1 above the middle or +1 below
  function trace(values, side, move = true) {
    const y = (i) => midY() + side * values[i] * unit();
    if (move) ctx.moveTo(barX(0) - W * 0.02, y(0)); else ctx.lineTo(barX(0) - W * 0.02, y(0));
    for (let i = 0; i < SEGMENTS - 1; i++) ctx.quadraticCurveTo(barX(i), y(i), (barX(i) + barX(i + 1)) / 2, (y(i) + y(i + 1)) / 2);
    ctx.quadraticCurveTo(barX(SEGMENTS - 1), y(SEGMENTS - 1), barX(SEGMENTS - 1) + W * 0.02, y(SEGMENTS - 1));
  }
  function shapePath(values) {
    ctx.beginPath();
    trace(values, -1);
    const back = [...values].reverse();
    // the under side, drawn back from the tip
    const y = (i) => midY() + back[i] * unit(), x = (i) => barX(SEGMENTS - 1 - i);
    ctx.lineTo(x(0) + W * 0.02, y(0));
    for (let i = 0; i < SEGMENTS - 1; i++) ctx.quadraticCurveTo(x(i), y(i), (x(i) + x(i + 1)) / 2, (y(i) + y(i + 1)) / 2);
    ctx.quadraticCurveTo(x(SEGMENTS - 1), y(SEGMENTS - 1), x(SEGMENTS - 1) - W * 0.02, y(SEGMENTS - 1));
    ctx.closePath();
  }

  // ---------- drawing ----------
  function drawRoom(t) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#15110d'); g.addColorStop(1, '#0a0806');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // the forge fire, off to the left, breathing
    const glow = 0.5 + 0.08 * Math.sin(t * 2.3) + 0.05 * Math.sin(t * 5.1) + (phase === 'fire' ? 0.35 : 0);
    const fire = ctx.createRadialGradient(0, H * 0.62, 4, 0, H * 0.62, W * 0.5);
    fire.addColorStop(0, `rgba(255,150,50,${0.55 * glow})`); fire.addColorStop(0.4, `rgba(200,70,20,${0.22 * glow})`); fire.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fire; ctx.fillRect(0, 0, W, H);
    if (phase === 'grind') return; // at the wheel, not the anvil
    // the anvil: face, waist and foot
    const top = midY() + unit() * 1.08, ax = W * 0.14, aw = W * 0.72;
    ctx.fillStyle = '#23211f';
    ctx.beginPath();
    ctx.moveTo(ax - W * 0.06, top + 6); ctx.lineTo(ax, top); ctx.lineTo(ax + aw, top); ctx.lineTo(ax + aw + W * 0.03, top + 10);
    ctx.lineTo(ax + aw * 0.72, top + H * 0.09); ctx.lineTo(ax + aw * 0.68, H); ctx.lineTo(ax + aw * 0.3, H); ctx.lineTo(ax + aw * 0.26, top + H * 0.09);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3a3733'; ctx.fillRect(ax, top, aw, 3);
  }
  function drawOutline() {
    // the band the smith believes the finished piece lies in, and a line down its middle
    for (const side of [-1, 1]) {
      ctx.beginPath();
      trace(f.shown.map((v) => v + f.band), side);
      const inner = f.shown.map((v) => Math.max(0.02, v - f.band)).reverse();
      const y = (i) => midY() + side * inner[i] * unit(), x = (i) => barX(SEGMENTS - 1 - i);
      ctx.lineTo(x(0) + W * 0.02, y(0));
      for (let i = 0; i < SEGMENTS - 1; i++) ctx.quadraticCurveTo(x(i), y(i), (x(i) + x(i + 1)) / 2, (y(i) + y(i + 1)) / 2);
      ctx.lineTo(x(SEGMENTS - 1) - W * 0.02, y(SEGMENTS - 1));
      ctx.closePath();
      ctx.fillStyle = `rgba(255,204,96,${0.1 + f.clarity * 0.1})`; ctx.fill();
      ctx.beginPath(); trace(f.shown, side);
      ctx.setLineDash([7, 5]); ctx.lineWidth = 1 + f.clarity; ctx.strokeStyle = `rgba(255,214,120,${0.35 + f.clarity * 0.6})`; ctx.stroke();
      ctx.setLineDash([]);
    }
    // a trained eye sees which slices are already right (and, sharper still, which went too thin)
    if (f.clarity < 0.7) return;
    for (let i = 0; i < SEGMENTS; i++) {
      const right = sliceRight(f, i), thin = f.clarity >= 0.85 && f.bar[i] < f.target[i] && !right;
      if (!right && !thin) continue;
      ctx.fillStyle = right ? '#8fe36a' : '#e0584a';
      ctx.beginPath(); ctx.arc(barX(i), midY() + unit() * 1.04 - 7, 2.6, 0, Math.PI * 2); ctx.fill();
    }
  }
  // the piece: glowing by its heat while it is worked, grey steel once it is quenched
  function drawBar(heat, steel) {
    shapePath(f.bar);
    const g = ctx.createLinearGradient(0, midY() - unit(), 0, midY() + unit());
    if (steel) { g.addColorStop(0, '#7f8892'); g.addColorStop(0.4, '#c3cad1'); g.addColorStop(0.55, '#8c949d'); g.addColorStop(1, '#4d535b'); }
    else { g.addColorStop(0, heatColor(heat, 0.82)); g.addColorStop(0.45, heatColor(heat)); g.addColorStop(1, heatColor(heat, 0.6)); }
    ctx.save();
    if (heat > COLD && !steel) { ctx.shadowColor = heatColor(heat, 0.9); ctx.shadowBlur = 26 * heat; }
    ctx.fillStyle = g; ctx.fill();
    ctx.restore();
    // friction on the wheel warms the steel towards straw, then blue
    if (steel && heat > 0.05) { ctx.fillStyle = `rgba(${heat > 0.8 ? '70,90,170' : '214,150,60'},${heat * 0.45})`; ctx.fill(); }
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.stroke();
    ctx.strokeStyle = 'rgba(20,14,10,0.85)'; ctx.lineWidth = 1.3;
    for (const c of cracks) {
      const y0 = midY() - f.bar[c.i] * unit() * c.a, x = barX(c.i) + c.dx;
      ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x + c.j, y0 + c.len * 0.5); ctx.lineTo(x - c.j, y0 + c.len); ctx.stroke();
    }
  }
  function drawHammer(now) {
    const i = swing ? swing.i : hover;
    if (i < 0 || phase !== 'hammer') return;
    const strong = (swing ? swing.kind : mode) === 'strong';
    const k = swing ? Math.min(1, (now - swing.at) / 110) : 0;       // 0 raised .. 1 on the metal
    const down = swing ? (k < 1 ? k * k : 1) : 0;
    const top = midY() - f.bar[i] * unit();
    const size = (strong ? 1.25 : 0.9) * H * 0.07, rise = (strong ? H * 0.2 : H * 0.12) * (1 - down);
    // where it will land
    ctx.fillStyle = 'rgba(255,240,200,0.07)'; ctx.fillRect(barX(i) - (W * 0.6) / (SEGMENTS - 1) / 2, midY() - unit() * 1.06, (W * 0.6) / (SEGMENTS - 1), unit() * 2.12);
    ctx.save();
    ctx.translate(barX(i), top - rise);
    ctx.rotate(-0.5 * (1 - down));
    ctx.fillStyle = '#6a4a2c'; ctx.fillRect(size * 0.2, -size * 2.6, size * 0.28, size * 2.2);       // haft
    ctx.fillStyle = strong ? '#8d9199' : '#7b7f86'; ctx.fillRect(-size * 0.6, -size * 0.8, size * 1.7, size * 0.8); // head
    ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(-size * 0.6, -size * 0.8, size * 1.7, size * 0.16);
    ctx.restore();
  }
  function drawHeat(heat, word, mark) {
    const x = W * 0.92, y = H * 0.14, h = H * 0.62, w = 12;
    ctx.fillStyle = '#0c0a08'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    const g = ctx.createLinearGradient(0, y + h, 0, y);
    for (const [at] of HEAT_COLORS) g.addColorStop(at, heatColor(at));
    ctx.fillStyle = g; ctx.fillRect(x, y + h * (1 - heat), w, h * heat);
    ctx.strokeStyle = '#e8d9b0'; ctx.lineWidth = 1; ctx.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
    const coldY = y + h * (1 - mark);
    ctx.beginPath(); ctx.moveTo(x - 6, coldY); ctx.lineTo(x + w + 6, coldY); ctx.stroke();
    ctx.fillStyle = '#e8d9b0'; ctx.font = '11px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('HEAT', x + w / 2, y - 8);
    ctx.fillText(word, x + w / 2, coldY + (mark < 1 ? 14 : h + 14));
  }
  function drawSparks(dt) {
    for (let n = sparks.length - 1; n >= 0; n--) {
      const s = sparks[n];
      s.life -= dt; if (s.life <= 0) { sparks.splice(n, 1); continue; }
      s.vy += 900 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
      ctx.globalAlpha = Math.min(1, s.life * 3);
      ctx.fillStyle = s.color; ctx.fillRect(s.x, s.y, s.size, s.size);
    }
    ctx.globalAlpha = 1;
  }
  function drawQuench(t) {
    const x = W * 0.2, w = W * 0.6, y = H * 0.82, h = 14, zone = quenchZone(f, bath);
    ctx.fillStyle = '#0c0a08'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(120,170,200,0.3)'; ctx.fillRect(x + w * (0.5 - zone), y, w * zone * 2, h);
    ctx.fillStyle = '#bfe6ff'; ctx.fillRect(x + w * (0.5 - zone / 2), y, w * zone, h);
    ctx.strokeStyle = '#e8d9b0'; ctx.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
    const at = needle(t);
    ctx.fillStyle = '#fff'; ctx.fillRect(x + w * at - 1.5, y - 6, 3, h + 12);
    ctx.fillStyle = '#e8d9b0'; ctx.font = '12px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText(`TEMPER · ${BATHS[bath].name.toUpperCase()} QUENCH`, x + w / 2, y - 10);
  }
  const needle = (t) => 0.5 + 0.5 * Math.sin((t - phaseT) * 3.4);
  // the grindstone under the piece, its trough, and how keen the piece is against the smith's mark
  function drawWheel() {
    const cx = W * 0.5, r = H * 0.24, cy = midY() + f.bar[6] * unit() + r - 2;
    ctx.fillStyle = '#3a2a1a'; ctx.fillRect(W * 0.28, cy + r * 0.4, W * 0.44, H);
    ctx.fillStyle = '#1d3a4a'; ctx.fillRect(W * 0.29, cy + r * 0.48, W * 0.42, r * 0.2);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, cy + r * 0.4); ctx.clip();
    ctx.fillStyle = '#8b8a84'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(40,38,34,0.55)'; ctx.lineWidth = 2;
    for (let n = 0; n < 7; n++) { const a = spin + (n * Math.PI * 2) / 7; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r * 0.25, cy + Math.sin(a) * r * 0.25); ctx.lineTo(cx + Math.cos(a) * r * 0.94, cy + Math.sin(a) * r * 0.94); ctx.stroke(); }
    ctx.restore();
    const x = W * 0.2, w = W * 0.6, y = H * 0.1, h = 12, e = f.edge, band = keenBand(f) + (1 - f.clarity) * 0.05;
    ctx.fillStyle = '#0c0a08'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#cfd6dc'; ctx.fillRect(x, y, w * e.sharp, h);
    ctx.fillStyle = `rgba(255,204,96,${0.3 + f.clarity * 0.4})`; ctx.fillRect(x + w * (e.shown - band), y - 4, w * band * 2, h + 8);
    ctx.strokeStyle = '#e8d9b0'; ctx.lineWidth = 1; ctx.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
    ctx.fillStyle = '#e8d9b0'; ctx.font = '12px Georgia, serif'; ctx.textAlign = 'left';
    ctx.fillText('KEENNESS', x, y - 8);
    ctx.textAlign = 'right'; ctx.fillStyle = e.burr > 0.4 ? '#ff9a8a' : e.burr < 0.05 ? '#8fe36a' : '#e8d9b0';
    ctx.fillText(e.burr < 0.05 ? 'no burr' : `burr ${Math.round(e.burr * 100)}%`, x + w, y - 8);
  }

  function draw(now) {
    frame = requestAnimationFrame(draw);
    const dt = Math.min(0.1, (now - last) / 1000), t = now / 1000;
    last = now;
    if (phase === 'hammer') cool(f, dt);
    if (phase === 'fire' && t - phaseT > 1.3) { reheat(f); phase = 'hammer'; labels(); }
    if (phase === 'steam' && t - phaseT > 1.1) toWheel();
    if (phase === 'grind') {
      if (grinding) {
        spin += dt * (grinding === 'heavy' ? 16 : 9);
        if (grind(f, grinding, dt)) { shake = 8; say('Scorched! The temper has suffered.'); }
        else if (!f.edge.scorched) say(f.edge.heat > 0.75 ? TIPS.hot : TIPS.grind);
        for (let k = 0; k < (grinding === 'heavy' ? 3 : 1); k++) sparks.push({ x: W * 0.5 + (Math.random() - 0.5) * 12, y: midY() + f.bar[6] * unit(), vx: 240 + Math.random() * 260, vy: -60 - Math.random() * 160, life: 0.2 + Math.random() * 0.3, size: 1.5 + Math.random(), color: Math.random() < 0.5 ? '#ffd27a' : '#ff9a3a' });
      } else rest(f, dt);
    }
    if (swing && now - swing.at > 110 && !swing.landed) land(now);
    if (swing && now - swing.at > 230) swing = null;
    // in the fire the billet glows up; in the trough it goes dark
    const heat = phase === 'fire' ? Math.min(1, f.heat + (t - phaseT) / 1.3) : phase === 'steam' ? Math.max(0, 0.5 - (t - phaseT) * 0.9) : phase === 'grind' ? f.edge.heat : phase === 'done' ? 0 : f.heat;
    ctx.save();
    if (shake > 0) { ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake = Math.max(0, shake - dt * 40); }
    drawRoom(t);
    if (phase === 'grind') drawWheel();
    drawBar(heat, phase === 'grind' || phase === 'done');
    if (phase !== 'grind' && phase !== 'done') drawOutline();
    drawHammer(now);
    drawSparks(dt);
    ctx.restore();
    if (phase === 'steam') {
      ctx.fillStyle = `rgba(210,225,235,${0.5 * Math.max(0, 1 - (t - phaseT) / 1.1)})`;
      for (let n = 0; n < 9; n++) { ctx.beginPath(); ctx.arc(barX(n + 1), midY() - (t - phaseT) * H * (0.2 + (n % 3) * 0.08), H * (0.05 + (t - phaseT) * 0.07), 0, Math.PI * 2); ctx.fill(); }
    }
    if (phase === 'grind') drawHeat(f.edge.heat, 'scorch', 1);
    else if (phase !== 'done') drawHeat(heat, 'cold', COLD);
    if (phase === 'quench') drawQuench(t);
    if (phase === 'hammer') say(f.heat < COLD ? TIPS.cold : TIPS.hammer);
    else if (phase === 'design') say(TIPS.design);
  }

  // ---------- the work ----------
  function hit(i, kind = mode) {
    if (phase !== 'hammer' || swing || i < 0) return;
    swing = { i, kind, at: performance.now(), landed: false };
  }
  function land() {
    swing.landed = true;
    const r = strike(f, swing.i, swing.kind);
    if (!r) return;
    const strong = swing.kind === 'strong', x = barX(swing.i), y = midY() - f.bar[swing.i] * unit();
    const n = r.cold ? 4 : strong ? 22 : 9;
    for (let k = 0; k < n; k++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = (strong ? 420 : 260) * (0.4 + Math.random() * 0.6);
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.25 + Math.random() * 0.4, size: 1.5 + Math.random() * 1.6, color: r.cold ? '#8a8a90' : Math.random() < 0.5 ? '#ffd27a' : '#ff9a3a' });
    }
    if (sparks.length > 160) sparks.splice(0, sparks.length - 160);
    if (strong) shake = 6;
    if (r.cracked) cracks.push({ i: swing.i, dx: (Math.random() - 0.5) * 10, j: 3 + Math.random() * 3, len: unit() * (0.25 + Math.random() * 0.3), a: 0.9 });
  }
  function toFire() { if (phase !== 'hammer') return; phase = 'fire'; phaseT = performance.now() / 1000; say(TIPS.fire); labels(); }
  function toQuench(which) { if (phase !== 'hammer') return; bath = which; phase = 'quench'; phaseT = performance.now() / 1000; say(TIPS.quench); labels(); }
  function plunge() {
    if (phase !== 'quench') return;
    const t = performance.now() / 1000;
    quench(f, needle(t), bath);
    phase = 'steam'; phaseT = t;
    say(f.temper >= 5 ? 'A perfect temper!' : f.temper > 0 ? 'A good temper.' : f.temper === 0 ? 'The temper is fair.' : 'It hissed too hard: the temper is poor.');
  }
  // the make is chosen: the billet comes out of the fire and the work begins
  function setMake(w) {
    if (phase !== 'design') return;
    f = newForging(job.item, job.level, job.need, Math.random, w, job.eye || 0);
    for (const b of el.querySelectorAll('[data-make]')) b.classList.toggle('on', Number(b.dataset.make) === w);
  }
  function start() {
    if (phase !== 'design') return;
    phase = 'hammer';
    el.querySelector('[data-design]').hidden = true;
    el.querySelector('[data-hammer]').hidden = false;
    labels();
  }
  function toWheel() {
    phase = 'grind';
    el.querySelector('[data-hammer]').hidden = true;
    el.querySelector('[data-wheel]').hidden = false;
    say(TIPS.grind);
  }
  function finish() {
    if (phase !== 'grind') return;
    grinding = null;
    finishEdge(f);
    phase = 'done';
    el.querySelector('[data-wheel]').hidden = true;
    result = { ...score(f), w: f.w };
    const q = result.quality, name = `${qualityName(job.item.name, q.q)}${job.plus ? ` +${job.plus}` : ''}`;
    const pct = Math.round((q.mult - 1) * 100);
    // a weapon can be given a name of its own and an inlay, before it is taken
    const extras = designs ? `<label class="forge-name">Name it <small>(optional)</small><input type="text" maxlength="${NAME_MAX}" placeholder="${esc(job.item.name)}" data-name autocomplete="off" spellcheck="false"></label>
      <div class="forge-inlays">${[['', 'No inlay', 'leave it plain'], ...Object.entries(INLAYS).map(([id, k]) => [id, `${k.name} inlay`, `${k.n} ${ITEMS[k.ore]?.name || k.name} · ${k.text}`])].map(([id, label, text]) => `<button type="button" class="forge-btn${id ? ` inlay-${id}` : ' on'}" data-inlay="${id}"${id && !job.canInlay?.(id) ? ' disabled' : ''}><b>${label}</b><small>${esc(text)}</small></button>`).join('')}</div>
      <p class="forge-sum" data-name-says></p>` : '';
    const card = document.createElement('div');
    card.className = 'forge-result';
    card.innerHTML = `<p class="forge-grade" style="--q:${q.color}">${esc(q.name)}</p><h3>${esc(name)}</h3>
      <p class="forge-sum">Shape <b>${result.shape}</b> · Temper <b>${result.temper > 0 ? '+' : ''}${result.temper}</b> · Finish <b>${result.finish > 0 ? '+' : ''}${result.finish}</b>${result.word ? ` (${result.word.toLowerCase()})` : ''}${result.cracks ? ` · Cracks <b>−${result.cracks * 2}</b>` : ''}${result.burnt ? ` · Burnt metal <b>−${result.burnt * 4}</b>` : ''} · Score <b>${result.total}</b> of 100</p>
      <p class="forge-sum">${pct ? `${pct > 0 ? `${pct}% stronger` : `${-pct}% weaker`} than a plain one, for good.` : 'As strong as any plain one.'}${f.w ? ` ${MAKES.find((m) => m.w === f.w).name} make: ${MAKES.find((m) => m.w === f.w).text}.` : ''}</p>
      ${extras}<button type="button" class="gold-button" data-take>Take it</button>`;
    el.querySelector('.forge-box').appendChild(card);
    say('');
    card.querySelector('[data-name]')?.addEventListener('input', () => { card.querySelector('[data-name-says]').textContent = ''; });
    card.querySelector('[data-take]').focus(); // not the name box: on a phone that would pop up the keyboard
  }
  // the piece leaves the anvil, with its name (if it is allowed) and inlay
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
  const pointSlice = (e) => { const r = canvas.getBoundingClientRect(); return sliceAt(e.clientX - r.left); };
  canvas.addEventListener('pointermove', (e) => { hover = pointSlice(e); });
  canvas.addEventListener('pointerleave', () => { hover = -1; });
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (phase === 'quench') { plunge(); return; }
    hover = pointSlice(e);
    hit(hover, e.button === 2 ? 'strong' : mode);
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.hit) { mode = b.dataset.hit; labels(); }
    else if (b.dataset.reheat != null) toFire();
    else if (b.dataset.quench) toQuench(b.dataset.quench);
    else if (b.dataset.make != null) setMake(Number(b.dataset.make));
    else if (b.dataset.start != null) start();
    else if (b.dataset.dip != null) wheel('dip');
    else if (b.dataset.strop != null) wheel('strop');
    else if (b.dataset.finish != null) finish();
    else if (b.dataset.take != null) take();
    else if (b.dataset.inlay != null) { for (const x of el.querySelectorAll('[data-inlay]')) x.classList.toggle('on', x === b); }
    else if (b.dataset.scrap != null) {
      if (b.dataset.sure) stop(null);
      else { b.dataset.sure = '1'; b.textContent = 'Scrap it and lose the materials?'; }
    }
  });
  function wheel(act) {
    if (phase !== 'grind') return;
    if (act === 'dip') { dip(f); say('Cooled in the trough.'); } else strop(f);
  }
  // the grind buttons work while they are held
  for (const b of el.querySelectorAll('[data-grind]')) {
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (phase === 'grind') grinding = b.dataset.grind; });
    for (const type of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(type, () => { grinding = null; });
  }
  // the anvil takes the keyboard while it is open, so nothing moves or opens behind it
  function keys(e) {
    e.stopPropagation();
    // typing a name: the keys are letters, and Enter takes the piece
    if (e.target.matches?.('input')) { if (e.type === 'keydown' && e.code === 'Enter') { e.preventDefault(); take(); } return; }
    // (its keys: Controls → Forging)
    if (phase === 'grind') {
      if (keyIs(e.code, 'fg_heavy') || keyIs(e.code, 'fg_grind')) { e.preventDefault(); grinding = e.type === 'keydown' ? (keyIs(e.code, 'fg_heavy') || e.shiftKey ? 'heavy' : 'light') : null; }
      else if (e.type === 'keydown' && !e.repeat) { if (keyIs(e.code, 'fg_dip')) wheel('dip'); else if (keyIs(e.code, 'fg_strop')) wheel('strop'); else if (keyIs(e.code, 'fg_finish')) { e.preventDefault(); finish(); } }
      return;
    }
    if (e.type !== 'keydown' || e.repeat) return;
    const is = (id) => keyIs(e.code, id);
    if (is('fa_light')) { mode = 'light'; labels(); }
    else if (is('fa_strong')) { mode = 'strong'; labels(); }
    else if (is('fa_fire')) toFire();
    else if (is('fa_water')) toQuench('water');
    else if (is('fa_oil')) toQuench('oil');
    else if (is('fa_hit')) { e.preventDefault(); if (phase === 'quench') plunge(); else hit(hover); }
    else if (is('fa_go')) { e.preventDefault(); if (phase === 'done') take(); else start(); }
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
  resize(); labels();
  frame = requestAnimationFrame(draw);
  return running;
}
