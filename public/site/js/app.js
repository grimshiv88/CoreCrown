// The Codex website: which page shows for which address, the bar across the top, and who is signed in.
// Addresses are kept after the # (#/codex?q=fire), so the site works from any plain file host.
import { h, fill } from './dom.js';
import { session } from './api.js';
import { DOCS, ownerLines } from '../../js/data/terms.mjs';

// page name -> the file that draws it (loaded the first time it is opened)
const PAGES = {
  '': () => import('./views/home.js'),
  codex: () => import('./views/codex.js'),
  signin: () => import('./views/signin.js'),
  profile: () => import('./views/profile.js'),
  player: () => import('./views/player.js'),
  chat: () => import('./views/chat.js'),
  activity: () => import('./views/activity.js'),
  bag: () => import('./views/bag.js'),
  orders: () => import('./views/orders.js'),
  invitations: () => import('./views/invitations.js'),
  support: () => import('./views/support.js'),
  news: () => import('./views/news.js'),
  world: () => import('./views/world.js'),
  media: () => import('./views/media.js'),
  legal: () => import('./views/legal.js'),
  ships: () => import('./views/ships.js'),
  makers: () => import('./views/makers.js'),
};
// the bar across the top: the game's own pages. Your account's pages sit in the menu under your name
// (and on phones in the five tabs along the bottom: Home, Activity, Bag, Chat, Profile).
const NAV = [['', 'Home'], ['news', 'News'], ['world', 'The World'], ['media', 'Media'], ['codex', 'Catalogue'], ['makers', 'Makers']];
const ACCOUNT = [['profile', 'Profile'], ['activity', 'Activity'], ['bag', 'Bag'], ['chat', 'Chat'], ['orders', 'Orders'], ['support', 'Support']];
// pages reached from another page light that page's tab
const UNDER = { invitations: 'activity', orders: 'activity', support: 'profile', player: 'activity', codex: '', news: '', world: '', media: '', ships: '', makers: '' };

const view = document.getElementById('view');
const nav = document.getElementById('nav');
const tabbar = document.getElementById('tabbar');
const topSearch = document.getElementById('top-search');
const topQ = document.getElementById('top-q');
const top = document.getElementById('top');
const topEnd = document.getElementById('top-end');

// "#/codex/weapons/iron_sword?q=iron" -> { page: 'codex', parts: ['weapons', 'iron_sword'], query: { q: 'iron' } }
export function readAddress(hash = location.hash) {
  const [path, qs = ''] = hash.replace(/^#\/?/, '').split('?');
  const [page = '', ...parts] = path.split('/').filter(Boolean).map((p) => { try { return decodeURIComponent(p); } catch { return p; } });
  return { page, parts, query: Object.fromEntries(new URLSearchParams(qs)) };
}
export function address(page, parts = [], query = {}) {
  const qs = new URLSearchParams(Object.entries(query).filter(([, v]) => v != null && v !== '')).toString();
  return `#/${[page, ...parts].filter(Boolean).map(encodeURIComponent).join('/')}${qs ? `?${qs}` : ''}`;
}
// change the address without adding a step to Back (typing in the search box)
export const replaceAddress = (hash) => history.replaceState(null, '', hash);

let current = null; // the page showing: { page, leave?, update? }
let turn = 0;
async function show() {
  const at = readAddress();
  const my = ++turn;
  if (!PAGES[at.page]) { location.replace('#/'); return; }
  // the same page with new details (another search, another conversation) redraws itself
  if (current?.page === at.page && current.update) { current.update(at); mark(at); return; }
  let mod;
  try { mod = await PAGES[at.page](); } catch {
    if (my === turn) fill(view, h('section.page', null, h('h1', null, 'This page didn\'t load'), h('p', null, 'Check your connection, then ', h('a', { href: location.hash, on: { click: (e) => { e.preventDefault(); show(); } } }, 'try again'), '.')));
    return;
  }
  if (my !== turn) return;
  current?.leave?.();
  const page = mod.default(at);
  current = { page: at.page, ...page };
  fill(view, page.el);
  mark(at);
  window.scrollTo(0, 0);
  if (document.activeElement && document.activeElement !== document.body && !view.contains(document.activeElement)) view.focus({ preventScroll: true });
}

// the bars: which page is marked, and the small search box (everywhere but the pages with their own)
function mark(at) {
  document.title = `${current?.title?.() || 'Codex'} · Corecrown`.replace(/^Codex · /, 'Codex of ');
  for (const bar of [nav, tabbar]) {
    const shown = [...bar.querySelectorAll('a[data-page]')];
    // the tab of the page itself, or of the page it is reached from where the bar has no tab for it
    const lit = shown.some((a) => a.dataset.page === at.page) ? at.page : UNDER[at.page];
    for (const a of shown) { if (a.dataset.page === lit) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
  }
  topSearch.hidden = at.page === '' || (at.page === 'codex' && !at.parts.length);
  // the front page's bar lies clear over the picture until you scroll
  document.body.classList.toggle('on-home', at.page === '');
  document.body.classList.remove('menu-open');
  topEnd.querySelector('details[open]')?.removeAttribute('open');
}
function drawNav(me) {
  const w = me?.waiting || {};
  const waiting = { activity: (w.invitations || 0) + (w.trades || 0) + (w.orders || 0), support: w.support || 0 };
  const all = waiting.activity + waiting.support;
  const badge = (n) => (n ? h('span.count', { title: `${n} waiting` }, String(n)) : null);
  fill(nav, ...NAV.map(([page, name]) => h('a', { href: address(page), 'data-page': page }, name)));
  fill(topEnd,
    me ? h('details.account', null,
      h('summary.account-button', { title: 'Your account' }, h('span.account-face', { 'aria-hidden': 'true' }, me.account.username.slice(0, 1).toUpperCase()), h('span.account-name', null, me.account.username), badge(all)),
      h('div.account-menu', null,
        ...ACCOUNT.map(([page, name]) => h('a', { href: address(page), 'data-page': page }, name, badge(waiting[page]))),
        h('button.account-out', { type: 'button', on: { click: () => session.signOut() } }, 'Sign out')))
      : h('a.nav-signin', { href: address('signin'), 'data-page': 'signin' }, 'Sign in'),
    h('a.button.play', { href: '../' }, 'Play now'),
    h('button.menu-toggle', { type: 'button', 'aria-label': 'Menu', 'aria-controls': 'nav', on: { click() { document.body.classList.toggle('menu-open'); } } }, h('span'), h('span'), h('span')),
  );
  // the bottom tabs: Activity carries everything that waits (Support has no tab of its own there)
  const tab = tabbar.querySelector('[data-page="activity"]');
  tab.querySelector('.count')?.remove();
  if (all) tab.append(badge(all));
  mark(readAddress());
}
// the account menu closes when you press anywhere else
document.addEventListener('click', (e) => { const open = topEnd.querySelector('details[open]'); if (open && !open.contains(e.target)) open.removeAttribute('open'); });
// the bar turns solid once the page moves under it
const solid = () => top.classList.toggle('solid', window.scrollY > 24);
window.addEventListener('scroll', solid, { passive: true });
solid();
document.getElementById('foot-year').textContent = String(new Date().getFullYear());

topSearch.addEventListener('submit', (e) => {
  e.preventDefault();
  location.hash = address('codex', [], { q: topQ.value.trim() });
  topQ.value = '';
});

window.addEventListener('hashchange', show);
// signing in or out redraws the bar, and the page too when it shows the account (a fresh count of
// what is waiting only redraws the bar)
let who;
session.watch((me) => {
  drawNav(me);
  const now = me ? `${me.account.username}|${me.limited || ''}` : '';
  if (now !== who && current?.account) { current.leave?.(); current = null; show(); }
  who = now;
});
// the foot of every page: the policies and who runs the game
fill(document.getElementById('foot-legal'),
  h('p.foot-head', null, 'Legal'),
  h('nav.foot-links', { 'aria-label': 'Policies' }, DOCS.map((d) => h('a', { href: address('legal', [d.id]) }, d.title)), h('a', { href: address('support') }, 'Contact')),
  ownerLines().map((l) => h('p.foot-quiet', null, l)));
// the first visit: what the site keeps on the device
// (loaded on its own, so the site still works if a blocker refuses it)
import('../../js/devicenote.js').then((m) => m.deviceNote(() => { location.hash = address('legal', ['cookies']); })).catch(() => {});
drawNav(null);
show();
session.refresh();
// what is waiting (invitations, answers from Support) is looked at again when you come back to the tab
document.addEventListener('visibilitychange', () => { if (!document.hidden && session.me) session.refresh(); });
