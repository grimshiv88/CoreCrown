// The Codex catalogue: every weapon, piece of armour, item, element and power, skill, race, creature
// and place in the realm, laid out like a trade catalogue. Its pages:
//   #/codex                      the front of the catalogue: search, departments, powers by element
//   #/codex?q=fire&in=weapons    a listing: departments and filters down the side, picture cards
//   #/codex/weapons/iron_sword   one product page: picture, key figures, what it takes to make, who makes it
//   #/codex/elements/Fire        one element: how the body's machinery holds and uses it, and its powers
import { h, fill, number } from '../dom.js';
import { address, replaceAddress } from '../app.js';
import { api, session } from '../api.js';
import { CATEGORIES, ENTRIES, ELEMENTS, entry, itemEntry, picture } from '../codex.js';
import { search, SORTS } from '../search.js';
import { ITEMS, EFFECTS, weaponProfile } from '../../../js/data/items.mjs';
import { moneyWords } from '../../../js/data/money.mjs';
import { PRICEABLE } from '../../../js/data/makers.mjs';
import { insideSvg, INSIDE_PARTS, NOT_MAGIC } from '../../../js/data/inside.mjs';
import { tankCost, TANK_MAX } from '../../../js/data/tank.mjs';
import { SPELLS } from '../../../js/data/spells.mjs';
import { SKILLS } from '../../../js/data/skills.mjs';
import { icon } from '../icons.js';
import { orderButton, smithCards } from '../smiths.js';
import { seen } from '../seen.js';

const PAGE = 48; // cards shown at first, and added by "Show more"
const catOf = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));
const elementOf = Object.fromEntries(ELEMENTS.map((x) => [x.id, x]));
const GOODS = ['weapons', 'armour', 'items'];
const SEP = '|'; // between the choices of one filter in the address

// a short catalogue number for every entry, the same each time: department letter and four figures
function catalogueNo(e) {
  let n = 0;
  for (const ch of e.id) n = (n * 31 + ch.charCodeAt(0)) % 9973;
  return `${(catOf[e.cat]?.one || 'X').slice(0, 1).toUpperCase()}-${String(n).padStart(4, '0')}`;
}
// a jump to a part of the same page (the address after # names the page, so these never change it)
const jump = (label, id, cls = 'a.more-link') => h(cls, { href: '', role: 'button', on: { click(ev) { ev.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } } }, label);
const rankChip = (rank) => rank && h('span.rank', { style: { '--rank': rank.colour } }, rank.name);

// the picture of an entry: the game's own item picture where there is one, else its sign on a plate
function pic(e, size = 'card') {
  if (e.pic) return h('img', { src: e.pic, alt: '', loading: 'lazy', decoding: 'async', width: 256, height: 256 });
  return h(`span.plate.${size}`, { 'aria-hidden': 'true', style: e.el && elementOf[e.el] ? { '--el': elementOf[e.el].colour } : null }, e.icon || '');
}

// ---------- the cards ----------
const card = (e, back) => h('li', null, h(e.locked ? 'a.card.locked' : 'a.card', { href: address('codex', [e.cat, e.id], back), style: e.rank ? { '--rank': e.rank.colour } : null },
  h('span.card-pic', null, pic(e), e.rank ? h('span.card-rank', null, e.rank.name) : null),
  h('span.card-body', null,
    h('span.card-kind', null, e.kind),
    h('span.card-name', null, e.name),
    h('span.card-text', null, e.text),
    h('span.card-foot', null,
      e.spec ? h('span.card-spec', null, e.spec) : h('span'),
      e.price ? h('span.card-price', null, moneyWords(e.price)) : e.level ? h('span.card-price.quiet', null, `Level ${e.level}`) : null))));
const cardGrid = (list, back = {}) => h('ul.cards', null, list.map((e) => card(e, back)));

// ---------- the front of the catalogue ----------
// the picture each department shows on its tile: the first of these the site has a picture of
const DEPT_PICS = {
  weapons: ['steel_longsword', 'iron_sword', 'scalebreaker_pike'], armour: ['steel_plate', 'chainmail', 'leather_armor'], items: ['elixir_might', 'iron_ore', 'apple'],
};
function deptPic(c) {
  const id = (DEPT_PICS[c.id] || []).find((x) => picture(x));
  if (id) return h('img', { src: picture(id), alt: '', loading: 'lazy', width: 256, height: 256 });
  return h('span.dept-ic', null, icon(c.id));
}
const POPULAR = ['Fire', 'Sword', 'Healing', 'Lightning', 'Bow', 'Iron Ore', 'Shield', 'Water'];

function front() {
  const input = h('input.search-input', { id: 'codex-q', type: 'search', placeholder: 'Search a power, a weapon, a material…', autocomplete: 'off', spellcheck: false, maxLength: 60 });
  const go = (q) => { location.hash = address('codex', [], { q }); };
  if (window.matchMedia('(hover: hover) and (min-width: 700px)').matches) queueMicrotask(() => input.focus());
  const smiths = h('div');
  // the smiths taking orders (signed-in players only: each server keeps its own)
  if (session.me && !session.me.limited) {
    api('site/makers').then((d) => {
      const open = d.makers.filter((m) => m.open).slice(0, 4);
      if (open.length) fill(smiths, h('section.cat-band', null, h('div.band-head', null, h('h2', null, 'Smiths taking orders'), h('a.more-link', { href: address('makers') }, 'All makers', icon('arrow'))), smithCards(open)));
    }).catch(() => {});
  }
  return h('section.cat-front', null,
    h('header.cat-hero', null,
      h('p.eyebrow', null, 'The Codex'),
      h('h1', null, 'The Corecrown Catalogue'),
      h('p.lede', null, `Every weapon, piece of armour, element power and skill in the realm: what it does, what it costs and what it takes to make. ${number(ENTRIES.length)} entries, straight from the game's own rules.`),
      h('form.searchbar.big', { role: 'search', on: { submit(e) { e.preventDefault(); go(input.value.trim()); } } }, icon('search', 'ic searchbar-ic'), h('label.sr', { for: 'codex-q' }, 'Search the catalogue'), input, h('button.button', { type: 'submit' }, 'Search')),
      h('p.popular', null, h('span.quiet', null, 'Popular:'), POPULAR.map((q) => h('a.chip', { href: address('codex', [], { q }) }, q)))),
    h('section.cat-band', null, h('h2', null, 'Departments'),
      h('ul.depts', null, CATEGORIES.map((c) => {
        const n = ENTRIES.reduce((s, e) => s + (e.cat === c.id), 0);
        return h('li', null, h('a.dept', { href: address('codex', [], { in: c.id }) },
          h('span.dept-pic', null, deptPic(c)), h('span.dept-name', null, c.name), h('span.dept-n', null, `${number(n)} ${n === 1 ? 'entry' : 'entries'}`)));
      }))),
    h('section.cat-band', { id: 'elements' },
      h('div.band-head', null, h('h2', null, 'Powers by element'), jump(['How powers work', icon('arrow')], 'how-powers-work')),
      h('p.quiet', null, 'Every power in Corecrown is machinery. Pick an element to see its powers, what each one costs and how to refill it.'),
      h('ul.el-tiles', null, ELEMENTS.map((x) => h('li', null, h('a.el-tile', { href: address('codex', ['elements', x.id]), style: { '--el': x.colour } },
        h('span.el-ic', { 'aria-hidden': 'true' }, x.icon), h('span.el-name', null, x.name), h('span.el-n', null, `${x.arts.length} arts · ${x.skills.length} skills`)))))),
    smiths,
    h('section.cat-band', { id: 'how-powers-work' }, h('h2', null, 'How powers work'), machine(null), inside()));
}

// ---------- how a power works: the machine, step by step ----------
// `x`: the element (null for powers in general); `art`: the power itself, when on its own page
function machine(x, art = null) {
  const el = x?.id || 'Fire';
  const cost = art?.gp ? tankCost(art.gp) : null;
  const steps = [
    ['Filled', x ? `A ${el} Bottle, or standing ${x.fills}, fills the ${el} cell.` : 'An element bottle from the remedy shops, or the right weather and place, fills a cell.'],
    ['Stored', x ? `The ${el} cell of the Element Tank, under the Heart Gem, holds up to ${TANK_MAX}.` : `The Element Tank sits in the chest: eight sealed cells, ${TANK_MAX} each.`],
    ['Driven', art ? `The Heart Gem spends ${art.gp} GP to open the valve and draws ${cost} from the ${el} cell.` : 'The Heart Gem spends GP, its power, to open a valve and drive the element along the feed lines.'],
    ['Released', art ? `It leaves through the palm vents as ${art.name}.` : 'It leaves the body through vents in the palms (a staff is a longer barrel).'],
  ];
  return h('div.machine', { style: x ? { '--el': x.colour } : null },
    h('ol.machine-steps', null, steps.map(([name, text], i) => h('li', null, h('span.machine-n', null, String(i + 1)), h('strong', null, name), h('span', null, text)))),
    h('p.machine-note', null, 'No spells and no magic: a body in Corecrown is a machine, and this is how it works, like an engine that burns fuel. When a cell is empty, that element can\'t be used until it is filled again.'));
}
// the cutaway drawing of a body (the same one the game's Status window shows)
function inside() {
  const pic = h('div.inside-pic');
  pic.innerHTML = insideSvg(null); // (our own drawing, made from fixed numbers: no player text in it)
  return h('div.inside', null, pic, h('div.inside-words', null, h('p.inside-note', null, NOT_MAGIC),
    h('ol.inside-parts', null, INSIDE_PARTS.map(([name, text]) => h('li', null, h('b', null, `${name}.`), ` ${text}`)))));
}

// ---------- one element ----------
function elementPage(x) {
  const arts = x.arts.map((id) => seen(entry(`spells/${id}`))).filter(Boolean).sort((a, b) => (a.level ?? 0) - (b.level ?? 0));
  const skills = x.skills.map((id) => seen(entry(`skills/${id}`))).filter(Boolean).sort((a, b) => (a.level ?? 0) - (b.level ?? 0) || a.name.localeCompare(b.name));
  const bottles = x.bottles.map((id) => seen(itemEntry(id))).filter(Boolean);
  return h('article.element-page', { style: { '--el': x.colour } },
    h('nav.crumbs', { 'aria-label': 'Where you are' }, h('a', { href: address('codex') }, 'Catalogue'), ' › ', h('a', { href: address('codex', [], { in: 'elements' }) }, 'Elements'), ' › ', h('span', null, x.name)),
    h('header.el-hero', null,
      h('span.el-badge', { 'aria-hidden': 'true' }, x.icon),
      h('div', null, h('p.eyebrow', null, 'Element'), h('h1', null, x.name), h('p.lede', null, x.how)),
      h('dl.el-figures', null,
        h('div', null, h('dt', null, 'Element Arts'), h('dd', null, String(arts.length))),
        h('div', null, h('dt', null, 'Skills'), h('dd', null, String(skills.length))),
        h('div', null, h('dt', null, 'Cell holds'), h('dd', null, String(TANK_MAX))))),
    h('section', null, h('h2', null, `How a body uses ${x.name}`), machine(x)),
    h('section', null, h('h2', null, 'Refill'),
      h('p', null, `The ${x.name} cell fills by itself ${x.fills}. To fill it at once, pour in a bottle:`),
      cardGrid(bottles)),
    h('section', null, h('h2', null, `${x.name} Element Arts`), h('p.quiet', null, 'From the first one learnt to the greatest. The figure on each card is its GP and what it draws from the cell.'), cardGrid(arts)),
    skills.length ? h('section', null, h('h2', null, `Skills that use ${x.name}`), cardGrid(skills)) : null,
    h('section', null, h('h2', null, 'Inside a body'), inside()));
}

// ---------- one product page ----------
const meter = (label, value, max, text) => h('div.stat', null,
  h('span.stat-name', null, label),
  h('span.stat-bar', { role: 'meter', 'aria-valuemin': 0, 'aria-valuemax': max, 'aria-valuenow': value, 'aria-label': label }, h('span.stat-fill', { style: { '--v': `${Math.max(0, Math.min(1, value / max)) * 100}%` } })),
  h('span.stat-value', null, text));
function handling(it) {
  const p = weaponProfile(it);
  if (!p) return null;
  const effect = p.effect && EFFECTS[p.effect.id];
  return h('section.handling', null, h('h2', null, 'How it handles'),
    meter('Attack power', p.power, 170, number(p.power)),
    meter('Sharpness', p.sharpness, 100, p.sharpness ? `${p.sharpness} / 100` : p.edge),
    meter('Speed', p.perSecond || 0, 3.2, p.perSecond ? `${p.perSecond} ${p.range ? 'shots' : 'swings'} a second` : '—'),
    p.range ? meter('Range', p.range, 60, `${p.range} m`) : meter('Reach', p.reach, 3, `${p.reach} m${p.hits > 1 ? `, up to ${p.hits} foes a swing` : ''}`),
    meter('Weight', p.weight, 3, `${p.weight} kg`),
    meter('Chopping', p.chop, 4, `${p.chop}× on trees`),
    h('dl.facts', null, h('dt', null, 'Edge'), h('dd', null, p.edge), h('dt', null, 'Balance'), h('dd', null, p.balance),
      effect ? [h('dt', null, 'On a hit'), h('dd', null, `${Math.round(p.effect.chance * 100)}% chance: ${effect.name}`)] : null));
}
// the turning model (three.js loads only when an item's page opens: see ../viewer.js)
function viewer(id, it) {
  const spot = h('div.viewer-spot', { 'aria-busy': 'true' }, h('span.viewer-wait', { 'aria-hidden': 'true' }, it.icon || ''));
  import('../viewer.js').then(({ itemViewer }) => {
    const v = itemViewer(id, it.name);
    if (v) fill(spot, v); else spot.classList.add('viewer-none');
    spot.removeAttribute('aria-busy');
  }).catch(() => { spot.classList.add('viewer-none'); spot.removeAttribute('aria-busy'); });
  return spot;
}

// one material: a link to its own page where the catalogue has one
function part(id, n) {
  const e = seen(itemEntry(id)), it = e?.locked ? null : ITEMS[id];
  const face = e?.pic ? h('img', { src: e.pic, alt: '', loading: 'lazy', width: 48, height: 48 }) : h('span.part-ic', { 'aria-hidden': 'true' }, it?.icon || '');
  const name = [face, h('span', null, e?.locked ? e.name : it?.name || id)];
  return [n ? h('span.part-n', null, `${number(n)} ×`) : null, e ? h('a.part', { href: address('codex', [e.cat, e.id]) }, name) : h('span.part', null, name)];
}
// "What it takes to make": every way the game has of making this thing
const making = (e) => (e.makes.length ? h('section.making', { id: 'making' }, h('h2', null, 'What it takes to make'),
  h('div.ways', null, e.makes.map((w) => h('div.way', null, h('h3', null, w.title),
    w.needs ? h('ul.parts', null, w.needs.map(([id, n]) => h('li', null, part(id, n))), w.coins ? h('li', null, h('span.part-n', null, 'and'), h('span', null, moneyWords(w.coins))) : null) : null,
    w.pairs ? h('ul.parts.pairs', null, w.pairs.map(([a, b]) => h('li', null, part(a), h('span.part-n', null, a === b ? '× 2' : '+'), a === b ? null : part(b)))) : null,
    h('p.quiet', null, w.note))))) : null);

// the smiths who take orders for this piece, cheapest first, each with an Order button
function makersOf(e) {
  const el = h('section.makers-of', { id: 'makers' }, h('h2', null, 'Smiths who make this'));
  const me = session.me;
  if (!me || me.limited) {
    el.append(h('p', null, 'Players who are Blacksmiths set their own prices for the pieces they forge. ',
      h('a', { href: address('signin', [], { next: location.hash.replace(/^#\/?/, '') }) }, 'Sign in'), ' to see who makes this and order from them.'));
    return el;
  }
  const list = h('div', null, h('p.quiet', { role: 'status' }, 'Looking for smiths…'));
  el.append(list);
  api(`site/makers?item=${encodeURIComponent(e.id)}`).then((d) => {
    if (!d.makers.length) {
      fill(list, h('p', null, 'No Blacksmith takes orders for this piece yet. ', h('a', { href: address('orders') }, 'Place an open order'), ' and any Blacksmith can fill it.'));
      return;
    }
    fill(list, h('table.price-table', null,
      h('thead', null, h('tr', null, h('th', null, 'Smith'), h('th', null, 'Pieces forged'), h('th', null, 'Delivered'), h('th', null, 'Price'), h('th', null, h('span.sr', null, 'Order')))),
      h('tbody', null, d.makers.map((m) => h('tr', null,
        h('td', null, h('a', { href: address('makers', [m.name]) }, m.name), h('small.quiet', null, ` Level ${m.level}`)),
        h('td', null, number(m.made), m.masterworks ? h('small.quiet', null, ` (${number(m.masterworks)} masterwork)`) : null),
        h('td', null, number(m.delivered)),
        h('td.price', null, moneyWords(m.price)),
        h('td', null, orderButton(e.id, m)))))),
    h('p.quiet', null, 'The price leaves your purse when you order and is held. If the smith turns it down or hasn\'t delivered within three days, it comes back to you.'));
  }).catch((err) => fill(list, h('p.quiet', null, err.message)));
  return el;
}
// what it is linked to (sold at, used to make, dropped by...), as small cards
const linkCards = (keys) => h('ul.mini-cards', null, keys.map((k) => seen(entry(k))).filter(Boolean).map((x) => h('li', null,
  h('a.mini', { href: address('codex', [x.cat, x.id]) }, h('span.mini-pic', null, pic(x, 'mini')), h('span.mini-name', null, x.name), h('span.mini-kind', null, x.kind)))));

function productPage(e, query) {
  const cat = catOf[e.cat];
  const it = GOODS.includes(e.cat) ? ITEMS[e.id] : null;
  const back = address('codex', [], query.q || query.in ? query : { in: e.cat });
  const x = e.el && elementOf[e.el];
  const art = e.cat === 'spells' ? { gp: SPELLS[e.id]?.sp, name: e.name } : e.cat === 'skills' && x ? { gp: SKILLS[e.id]?.sp, name: e.name } : null;
  const key = e.facts.slice(0, 5);
  const media = it ? viewer(e.id, it) : h('div.product-plate', { style: x ? { '--el': x.colour } : null }, pic(e, 'big'));
  return h('article.product', null,
    h('nav.crumbs', { 'aria-label': 'Where you are' },
      h('a', { href: address('codex') }, 'Catalogue'), ' › ',
      h('a', { href: address('codex', [], { in: e.cat }) }, cat.name), ' › ',
      e.kind && e.kind !== cat.one ? [h('a', { href: address('codex', [], { in: e.cat, type: e.kind }) }, e.kind), ' › '] : null,
      h('span', null, e.name),
      query.q ? h('a.crumb-back', { href: back }, `Back to “${query.q}”`) : null),
    h('div.product-top', null,
      h('div.product-media', null, media),
      h('div.product-info', null,
        h('p.product-kind', null, e.kind, rankChip(e.rank)),
        h('h1', null, e.name),
        h('p.product-no', null, `Catalogue no. ${catalogueNo(e)}`),
        h('p.entry-text', null, e.text),
        e.more ? h('p.entry-more', null, e.more) : null,
        key.length ? h('dl.key-figures', null, key.map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, String(v))))) : null,
        it && it.price ? h('div.buy-box', null,
          h('div.buy-price', null, h('span.quiet', null, 'Shop price'), h('strong', null, moneyWords(it.price))),
          e.makes.length ? jump('What it takes to make', 'making', 'a.button.ghost') : null,
          PRICEABLE.has(e.id) ? jump('Order from a smith', 'makers', 'a.button') : null) : null,
        x ? h('p.product-el', null, 'Element: ', h('a', { href: address('codex', ['elements', x.id]) }, `${x.icon} ${x.name}`), art?.gp ? ` · draws ${tankCost(art.gp)} from the ${x.name} cell each use` : '') : null)),
    art && x ? h('section', null, h('h2', null, 'How your body does it'), machine(x, art)) : null,
    making(e),
    it ? handling(it) : null,
    e.facts.length ? h('section', null, h('h2', null, 'Specifications'), h('table.spec-table', null, h('tbody', null, e.facts.map(([k, v]) => h('tr', null, h('th', { scope: 'row' }, k), h('td', null, String(v))))))) : null,
    it && PRICEABLE.has(e.id) ? makersOf(e) : null,
    e.links.map(([label, keys]) => h('section.entry-links', null, h('h2', null, label), linkCards(keys))));
}

// a thing this visitor may not see yet: "???", or a secret's name and one line
function lockedPage(e) {
  const signIn = address('signin', [], { next: location.hash.replace(/^#\/?/, '') });
  return h('article.product.locked-page', null,
    h('nav.crumbs', { 'aria-label': 'Where you are' }, h('a', { href: address('codex') }, 'Catalogue'), ' › ', h('a', { href: address('codex', [], { in: e.cat }) }, catOf[e.cat].name), ' › ', h('span', null, e.name)),
    h('div.locked-box', null,
      h('span.locked-mark', { 'aria-hidden': 'true' }, e.locked === 'teaser' ? '✦' : '?'),
      h('p.product-kind', null, e.kind, rankChip(e.rank)),
      h('h1', null, e.name),
      h('p.entry-text', null, e.text),
      e.locked === 'teaser' ? h('p.quiet', null, 'A secret. How it is found is for you to discover in the game.')
        : session.me ? null : h('p', null, h('a.button', { href: signIn }, 'Sign in to see more'))));
}

// ---------- the listing ----------
// the orders a list can be put in: [id, name, what the list must have for it to be offered]
const ORDERS = [
  ['', 'Rank, then A to Z'], ['best', 'Best match first'], ['name', 'A to Z'], ['rank-low', 'Lowest rank first', 'rank'], ['rank', 'Highest rank first', 'rank'],
  ['type', 'By type'], ['level', 'Lowest level first', 'level'], ['price', 'Cheapest first', 'price'], ['price-high', 'Dearest first', 'price'],
];
const VIEW_KEY = 'codex-view';
const splitPick = (v) => (v ? String(v).split(SEP).filter(Boolean) : []);

function listing(query) {
  // each filter group holds the values ticked: Element, Type, Rank, and the department's own (`more`)
  const f = { q: query.q || '', in: catOf[query.in] ? query.in : '', el: splitPick(query.el), type: splitPick(query.type), rank: splitPick(query.rank), more: {},
    sort: SORTS[query.sort] || query.sort === 'best' ? query.sort : '' };
  for (const [k, v] of Object.entries(query)) if (k.startsWith('f.')) f.more[k.slice(2)] = splitPick(v);
  let shown = PAGE;
  let view = (() => { try { return localStorage.getItem(VIEW_KEY) || 'grid'; } catch { return 'grid'; } })();
  const input = h('input.search-input', { id: 'codex-q', type: 'search', value: f.q, placeholder: 'Search a power, a weapon, a material…', autocomplete: 'off', spellcheck: false, maxLength: 60, 'aria-controls': 'results' });
  const wipe = h('button.search-wipe', { type: 'button', 'aria-label': 'Clear the search', hidden: !f.q, on: { click() { input.value = ''; f.q = ''; wipe.hidden = true; shown = PAGE; results(); input.focus(); } } }, icon('close'));
  const title = h('h1');
  const depts = h('ul.side-depts');
  const groups = h('div.side-groups');
  const side = h('aside.cat-side', { id: 'cat-side', 'aria-label': 'Departments and filters' });
  const openSide = h('button.button.quiet.side-open', { type: 'button', 'aria-controls': 'cat-side', 'aria-expanded': 'false', on: { click() { toggleSide(true); } } }, icon('filter'), h('span', null, 'Filters'));
  const toggleSide = (on) => { side.classList.toggle('open', on); openSide.setAttribute('aria-expanded', String(on)); document.body.classList.toggle('side-open', on); };
  const sort = h('select.sort-select', { 'aria-label': 'Order' });
  const viewBtns = h('div.view-pick', { role: 'group', 'aria-label': 'Show as' });
  const chosen = h('div.chosen', { 'aria-label': 'Filters in use' });
  const count = h('p.result-count', { role: 'status' });
  const list = h('ul.cards', { id: 'results' });
  const more = h('button.button.quiet.show-more', { type: 'button', hidden: true, on: { click() { shown += PAGE; results(); } } }, 'Show more');
  const powers = h('div');

  // a ticked value of a group: does the entry match it?
  const GROUPS = [
    ['el', 'Element', (e) => (e.el ? [e.el] : [])],
    ['type', 'Type', (e) => (e.kind ? [e.kind] : [])],
    ['rank', 'Rank', (e) => (e.rank ? [e.rank.name] : [])],
  ];
  const valuesOf = (e, g) => (g in f.more ? e.facets[g] || [] : GROUPS.find(([k]) => k === g)[2](e));
  const picked = (g) => (g in f.more ? f.more[g] : f[g]);
  const passes = (e, skip) => [...GROUPS.map(([k]) => k), ...Object.keys(f.more)].every((g) => g === skip || !picked(g).length || valuesOf(e, g).some((v) => picked(g).includes(v)));

  function results() {
    const by = f.sort === 'best' && !f.q ? '' : f.sort;
    const everywhere = search(ENTRIES.map(seen), f.q, { sort: by || (f.q ? 'best' : 'rank-low') });
    const here = f.in ? everywhere.filter((e) => e.cat === f.in) : everywhere;
    // the department's own filters (only inside a department), from what its entries offer
    const facetNames = new Set();
    if (f.in) for (const e of here) for (const k of Object.keys(e.facets)) if (k !== 'Element') facetNames.add(k);
    for (const k of Object.keys(f.more)) if (!facetNames.has(k)) delete f.more[k];
    for (const k of facetNames) f.more[k] ||= [];
    // each group lists its values with how many would show if it were ticked (the other groups applied)
    const groupList = [
      ...GROUPS.filter(([k]) => k !== 'type' || f.in).map(([k, name]) => [k, name]),
      ...[...facetNames].sort().map((k) => [k, k]),
    ];
    // (skill letters F to SSS first, then the gear ranks Basic to Mythic)
    const rankOrder = new Map(here.filter((e) => e.rank).map((e) => [e.rank.name, (/-Rank$/.test(e.rank.name) ? 0 : 100) + e.rank.order]));
    const drawn = groupList.map(([g, name]) => {
      const counts = new Map();
      for (const e of here) if (passes(e, g)) for (const v of new Set(valuesOf(e, g))) counts.set(v, (counts.get(v) || 0) + 1);
      // a ticked value the list no longer holds is let go
      const keep = picked(g).filter((v) => counts.has(v));
      if (g in f.more) f.more[g] = keep; else f[g] = keep;
      const values = [...counts.keys()].sort(g === 'rank' ? (a, b) => rankOrder.get(a) - rankOrder.get(b) : (a, b) => a.localeCompare(b));
      return values.length > 1 || keep.length ? [g, name, values, counts] : null;
    }).filter(Boolean);
    const found = here.filter((e) => passes(e, null));

    fill(depts, ...[{ id: '', name: 'Everything' }, ...CATEGORIES].map((c) => {
      const n = c.id ? everywhere.reduce((s, e) => s + (e.cat === c.id), 0) : everywhere.length;
      return h('li', null, h('button.side-dept', { type: 'button', disabled: !n && c.id !== f.in, 'aria-pressed': String(c.id === f.in), on: { click() { f.in = c.id; f.type = []; f.more = {}; shown = PAGE; results(); toggleSide(false); } } },
        c.id ? icon(c.id) : icon('search'), h('span', null, c.name), h('span.side-n', null, number(n))));
    }));
    fill(groups, drawn.map(([g, name, values, counts]) => h('fieldset.side-group', null, h('legend', null, name),
      h('ul', null, values.map((v) => h('li', null, h('label.side-check', null,
        h('input', { type: 'checkbox', checked: picked(g).includes(v), on: { change(ev) {
          const now = picked(g).filter((x) => x !== v);
          if (ev.target.checked) now.push(v);
          if (g in f.more) f.more[g] = now; else f[g] = now;
          shown = PAGE; results();
        } } }),
        g === 'el' && elementOf[v] ? h('span.side-el', { 'aria-hidden': 'true' }, elementOf[v].icon) : null,
        h('span.side-v', null, v), h('span.side-n', null, number(counts.get(v) || 0)))))))));

    // chips of what is ticked: press one to drop it, or Clear all
    const ticks = groupList.flatMap(([g, name]) => picked(g).map((v) => [g, name, v]));
    fill(chosen, ticks.length ? [
      ...ticks.map(([g, name, v]) => h('button.chip', { type: 'button', 'aria-label': `Remove ${name}: ${v}`, on: { click() {
        const now = picked(g).filter((x) => x !== v);
        if (g in f.more) f.more[g] = now; else f[g] = now;
        shown = PAGE; results();
      } } }, h('span.quiet', null, `${name}:`), ` ${v}`, icon('close'))),
      h('button.link.chip-clear', { type: 'button', on: { click() { f.el = []; f.type = []; f.rank = []; for (const k of Object.keys(f.more)) f.more[k] = []; shown = PAGE; results(); } } }, 'Clear all'),
    ] : null);
    chosen.hidden = !ticks.length;
    openSide.querySelector('span').textContent = ticks.length ? `Filters (${ticks.length})` : 'Filters';

    const has = { rank: rankOrder.size, level: here.some((e) => e.level != null), price: here.some((e) => e.price != null) };
    fill(sort, ...ORDERS.filter(([id, , needs]) => (id === 'best' ? f.q : id === '' ? !f.q : !needs || has[needs]))
      .map(([id, name]) => h('option', { value: id, selected: id === by }, id === '' && !has.rank ? 'A to Z' : name)));

    // a search for an element's name opens with that element's own page at the top
    const asked = f.q.toLowerCase();
    const x = ELEMENTS.find((el) => asked === el.id.toLowerCase() || asked === `${el.id.toLowerCase()} power` || asked === `${el.id.toLowerCase()} powers`);
    fill(powers, x && (!f.in || f.in === 'spells' || f.in === 'elements') ? h('a.el-banner', { href: address('codex', ['elements', x.id]), style: { '--el': x.colour } },
      h('span.el-ic', { 'aria-hidden': 'true' }, x.icon),
      h('span', null, h('strong', null, `${x.name} powers`), h('span', null, `${x.arts.length} Element Arts and ${x.skills.length} skills, and how the body's machinery holds and drives ${x.name.toLowerCase()}.`)),
      icon('arrow')) : null);

    const back = { q: f.q, in: f.in };
    title.textContent = f.q ? `Results for “${f.q}”` : f.in ? catOf[f.in].name : 'Everything';
    list.className = view === 'list' ? 'cards list' : 'cards';
    fill(list, ...found.slice(0, shown).map((e) => card(e, back)));
    more.hidden = found.length <= shown;
    count.textContent = found.length
      ? `${number(Math.min(shown, found.length))} of ${number(found.length)} ${found.length === 1 ? 'entry' : 'entries'}`
      : f.q ? `Nothing in the catalogue matches “${f.q}”${f.in ? ` in ${catOf[f.in].name}` : ''}. Try fewer letters, or look in Everything.` : 'Nothing matches these filters.';
    const pickQ = (a) => a.join(SEP);
    replaceAddress(address('codex', [], { q: f.q, in: f.in, el: pickQ(f.el), type: pickQ(f.type), rank: pickQ(f.rank), ...Object.fromEntries(Object.entries(f.more).map(([k, v]) => [`f.${k}`, pickQ(v)])), sort: f.sort }));
  }
  input.addEventListener('input', () => { f.q = input.value.trim(); wipe.hidden = !input.value; shown = PAGE; results(); });
  sort.addEventListener('change', () => { f.sort = sort.value; results(); });
  const viewButton = (id, label) => h('button.view-b', { type: 'button', 'aria-pressed': String(view === id), on: { click() {
    view = id; try { localStorage.setItem(VIEW_KEY, id); } catch { /* not kept */ }
    for (const b of viewBtns.children) b.setAttribute('aria-pressed', String(b === this));
    results();
  } } }, label);
  fill(viewBtns, viewButton('grid', 'Grid'), viewButton('list', 'List'));
  fill(side,
    h('div.side-head', null, h('strong', null, 'Filters'), h('button.search-wipe', { type: 'button', 'aria-label': 'Close the filters', on: { click() { toggleSide(false); } } }, icon('close'))),
    h('nav.side-block', { 'aria-label': 'Departments' }, h('p.side-title', null, 'Departments'), depts),
    groups,
    h('button.button.side-done', { type: 'button', on: { click() { toggleSide(false); } } }, 'Show results'));
  results();
  if (window.matchMedia('(hover: hover) and (min-width: 700px)').matches) queueMicrotask(() => { input.focus(); input.setSelectionRange(input.value.length, input.value.length); });

  return {
    el: h('section.catalog', null,
      h('div.cat-top', null,
        h('nav.crumbs', { 'aria-label': 'Where you are' }, h('a', { href: address('codex') }, 'Catalogue'), ' › ', h('span', null, f.in ? catOf[f.in].name : 'Search')),
        title,
        h('form.searchbar', { role: 'search', on: { submit: (e) => e.preventDefault() } }, icon('search', 'ic searchbar-ic'), h('label.sr', { for: 'codex-q' }, 'Search the catalogue'), input, wipe)),
      h('div.cat-layout', null,
        side,
        h('div.cat-main', null,
          powers,
          h('div.cat-toolbar', null, openSide, count, h('div.toolbar-end', null, h('label.sort-pick', null, h('span.quiet', null, 'Order'), sort), viewBtns)),
          chosen, list, more))),
    leave() { document.body.classList.remove('side-open'); },
  };
}

// ---------- which page ----------
export default function codex(at) {
  const el = h('div.codex');
  let state = at, page = null;
  const draw = () => {
    page?.leave?.();
    page = null;
    const { parts, query } = state;
    if (parts.length) {
      const key = parts.slice(0, 2).join('/');
      const e = seen(entry(key));
      if (e?.cat === 'elements' && elementOf[e.id]) fill(el, elementPage(elementOf[e.id]));
      else if (e?.locked) fill(el, lockedPage(e));
      else fill(el, e ? productPage(e, query) : h('section.page', null, h('h1', null, 'No such entry'), h('p', null, 'The catalogue has no page by that name. ', h('a', { href: address('codex') }, 'Search the catalogue'), '.')));
      return;
    }
    const filtered = Object.keys(query).some((k) => query[k] && k !== 'sort');
    if (!filtered) { fill(el, front()); return; }
    page = listing(query);
    fill(el, page.el);
  };
  draw();
  return {
    el,
    update(next) {
      // (typing in the listing's own box changes the address without a hashchange, so this is a real move)
      state = next;
      draw();
      window.scrollTo(0, 0);
    },
    leave() { page?.leave?.(); },
    account: true, // (what may be seen depends on who is signed in: the page is drawn again when that changes)
    title: () => (state.parts.length ? seen(entry(state.parts.slice(0, 2).join('/')))?.name : state.query.q ? `“${state.query.q}”` : catOf[state.query.in]?.name) || 'Catalogue',
  };
}
