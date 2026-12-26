// The System window: a floating glass panel that tells you the big moments, one at a time:
// a level up, an upgrade or evolution, a new title, a hidden quest found or cleared, a Unique Skill rank.
// Small everyday messages ("Torch placed") stay in the notices stack (notices.js); this is only for
// the moments worth stopping for. It never stops the game: it waits its turn, stays for the time the
// player picked in Settings (4 seconds unless changed) and goes; tap or click it to close it sooner.

const FADE = 350; // ms
export const SHOW_SECONDS = { min: 2, max: 15, start: 4 };
let showMs = SHOW_SECONDS.start * 1000;
// Settings -> Messages: how many seconds each window stays up (the next one waiting uses it straight away)
export function setSystemWindowSeconds(sec) {
  const n = Number(sec);
  showMs = (Number.isFinite(n) ? Math.max(SHOW_SECONDS.min, Math.min(SHOW_SECONDS.max, n)) : SHOW_SECONDS.start) * 1000;
}
const MAX_WAITING = 8; // more than this at once (a big jump in levels): the oldest waiting ones are merged away

// kind -> the small heading over the window
const HEADS = {
  level: 'Level up', upgrade: 'Upgrade', evolve: 'Evolution', title: 'Title earned',
  hidden: 'Hidden quest', cleared: 'Hidden quest cleared', rank: 'Unique Skill', first: 'A first in the realm', core: 'Core Awakening', power: 'Main power',
};

export function createSystemWindow(host) {
  const el = document.createElement('div');
  el.className = 'syswin';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  el.hidden = true;
  host.appendChild(el);
  const waiting = [];
  let showing = null, timer = null;

  function close() {
    if (!showing) return;
    clearTimeout(timer);
    showing = null;
    el.classList.remove('in');
    timer = setTimeout(() => { el.hidden = true; next(); }, FADE);
  }
  function next() {
    if (showing || !waiting.length) return;
    showing = waiting.shift();
    const { kind, main, lines } = showing;
    el.dataset.kind = kind;
    el.innerHTML = '<span class="syswin-head"></span><b class="syswin-main"></b><span class="syswin-lines"></span>';
    el.querySelector('.syswin-head').textContent = HEADS[kind] || 'Notice';
    el.querySelector('.syswin-main').textContent = main;
    const box = el.querySelector('.syswin-lines');
    for (const line of lines) { const p = document.createElement('span'); p.textContent = line; box.appendChild(p); }
    el.hidden = false;
    void el.offsetWidth; // (so the opening animation plays again)
    el.classList.add('in');
    timer = setTimeout(close, showMs);
  }
  el.addEventListener('pointerdown', (e) => { e.stopPropagation(); close(); });

  // show({ kind, main, lines }): `main` is the big line, `lines` the smaller ones under it
  function show({ kind = 'level', main = '', lines = [] } = {}) {
    main = String(main || '').trim();
    if (!main) return;
    lines = (Array.isArray(lines) ? lines : [lines]).map((l) => String(l ?? '').trim()).filter(Boolean);
    // several levels in a row: one window says the newest
    const same = waiting.find((w) => w.kind === kind && kind === 'level');
    if (same) Object.assign(same, { main, lines });
    else waiting.push({ kind, main, lines });
    while (waiting.length > MAX_WAITING) waiting.shift();
    next();
  }
  return { show, close, el };
}

// one for the whole page, like the notices
let shared = null;
export function sharedSystemWindow(host) {
  if (!shared || !shared.el.isConnected) shared = createSystemWindow(host || document.getElementById('game') || document.body);
  return shared;
}
