// Makers: the Blacksmiths of this server and their portfolios.
//   #/makers          every smith with a shop or a forged piece, those taking orders first
//   #/makers/<name>   one smith: what they have forged (with their mark on it), their price list with
//                     an Order button on each line, and, on your own page, your shop to set up
import { h, fill, number, day } from '../dom.js';
import { address } from '../app.js';
import { api, session } from '../api.js';
import { accountPage } from './gate.js';
import { coinsField } from './bag.js';
import { orderButton, smithCards } from '../smiths.js';
import { itemEntry, picture } from '../codex.js';
import { ITEMS, RANKS } from '../../../js/data/items.mjs';
import { RACES } from '../../../js/data/game-data.mjs';
import { moneyWords } from '../../../js/data/money.mjs';
import { QUALITY, PRICEABLE, MAX_PRICES, ABOUT_MAX } from '../../../js/data/makers.mjs';
import { INLAYS } from '../../../js/data/forging.mjs';

const face = (id, size = 64) => (picture(id) ? h('img', { src: picture(id), alt: '', loading: 'lazy', width: size, height: size }) : h('span.plate.mini', { 'aria-hidden': 'true' }, ITEMS[id]?.icon || ''));
const itemLink = (id, text) => { const e = itemEntry(id); return e ? h('a', { href: address('codex', [e.cat, e.id]) }, text) : h('span', null, text); };
const rankOf = (id) => RANKS[ITEMS[id]?.rank || 0];

function directory() {
  const el = h('div.makers', null, h('p.quiet', { role: 'status' }, 'Looking for smiths…'));
  let gone = false;
  api('site/makers').then((d) => {
    if (gone) return;
    const me = session.me;
    fill(el,
      h('p.lede', null, 'Every Blacksmith signs what they forge: their name stays on the piece. Here is what each one has made, and the price they ask to make it for you.'),
      d.makers.length ? smithCards(d.makers) : h('p', null, 'No Blacksmith on this server has forged a signed piece or opened a shop yet.'),
      me?.character?.cls === 'blacksmith' ? h('p', null, h('a.button', { href: address('makers', [me.character.name]) }, 'Open my shop page')) : null);
  }).catch((e) => { if (!gone) fill(el, h('p', { role: 'alert' }, e.message)); });
  return { el, leave() { gone = true; } };
}

// your own shop: open or closed, a few words, and a price for each piece you make
function shopForm(m, done) {
  const open = h('input', { type: 'checkbox', checked: m.open });
  const about = h('textarea', { rows: 3, maxLength: ABOUT_MAX, placeholder: 'What you forge best, how quickly you deliver…' });
  about.value = m.about;
  const lines = new Map(Object.entries(m.prices));
  const table = h('tbody');
  const pick = h('select', { 'aria-label': 'A piece to add' });
  const price = coinsField('Your price');
  const said = h('p.form-note', { role: 'status' });
  const choices = [...PRICEABLE].sort((a, b) => (ITEMS[a].rank || 0) - (ITEMS[b].rank || 0) || ITEMS[a].name.localeCompare(ITEMS[b].name));
  const draw = () => {
    fill(pick, choices.filter((id) => !lines.has(id)).map((id) => h('option', { value: id }, `${ITEMS[id].name} (${rankOf(id).name})`)));
    fill(table, [...lines].map(([id, p]) => h('tr', null,
      h('td', null, h('span.line-item', null, face(id, 40), itemLink(id, ITEMS[id].name))),
      h('td', null, rankOf(id).name),
      h('td.price', null, moneyWords(p)),
      h('td', null, h('button.link', { type: 'button', on: { click() { lines.delete(id); draw(); } } }, 'Remove')))));
  };
  draw();
  const save = async () => {
    said.textContent = '';
    said.classList.remove('bad');
    try {
      const d = await api('site/makers', { open: open.checked, about: about.value, prices: Object.fromEntries(lines) });
      said.textContent = 'Saved.';
      done(d);
    } catch (e) { said.textContent = e.message; said.classList.add('bad'); }
  };
  return h('section.shop-form', null, h('h2', null, 'Your shop'),
    h('label.check', null, open, h('span', null, 'Take orders from other players at these prices')),
    h('label.field', null, h('span.field-label', null, 'A few words about your work'), about),
    h('table.price-table', null, h('thead', null, h('tr', null, h('th', null, 'Piece'), h('th', null, 'Rank'), h('th', null, 'Your price'), h('th', null, h('span.sr', null, 'Remove')))), table),
    h('div.add-line', null,
      h('label.field', null, h('span.field-label', null, 'Add a piece you make'), pick), price.el,
      h('button.button.quiet', { type: 'button', on: { click() {
        const v = price.value();
        if (!pick.value || v < 1) { said.textContent = 'Choose a piece and a price.'; said.classList.add('bad'); return; }
        if (lines.size >= MAX_PRICES) { said.textContent = `A price list holds ${MAX_PRICES} pieces.`; said.classList.add('bad'); return; }
        lines.set(pick.value, v); price.clear(); said.textContent = ''; draw();
      } } }, 'Add to the list')),
    h('div.form-end', null, h('button.button', { type: 'button', on: { click: save } }, 'Save my shop')), said,
    h('p.quiet', null, 'When someone orders from you, the coins are taken from them and held. Deliver the piece from the Orders page and the coins are yours; turn it down, or let three days pass, and they go back.'));
}

function portfolio(name) {
  const el = h('div.portfolio', null, h('p.quiet', { role: 'status' }, 'Opening the portfolio…'));
  let gone = false;
  const draw = (d) => {
    if (gone) return;
    const m = d.maker;
    const lines = Object.entries(m.prices).sort((a, b) => a[1] - b[1]);
    fill(el,
      h('nav.crumbs', { 'aria-label': 'Where you are' }, h('a', { href: address('makers') }, 'Makers'), ' › ', h('span', null, m.name)),
      h('header.smith-head', null,
        h('span.smith-mark.big', { 'aria-hidden': 'true' }, m.name.slice(0, 1).toUpperCase()),
        h('div', null,
          h('p.eyebrow', null, 'Blacksmith'),
          h('h1', null, m.name),
          h('p.quiet', null, `${RACES[m.race]?.name || ''} · Level ${m.level} · Blacksmithing ${m.smithing} (${m.smithingTitle})`, m.open ? h('span.tag.open', null, 'Taking orders') : h('span.tag', null, 'Not taking orders')),
          m.about ? h('p.smith-about', null, m.about) : null),
        h('dl.el-figures', null,
          h('div', null, h('dt', null, 'Pieces forged'), h('dd', null, number(m.made))),
          h('div', null, h('dt', null, 'Masterworks'), h('dd', null, number(m.masterworks))),
          h('div', null, h('dt', null, 'Orders delivered'), h('dd', null, number(m.delivered))))),
      h('section', null, h('h2', null, 'Price list'),
        lines.length && m.open ? h('table.price-table', null,
          h('thead', null, h('tr', null, h('th', null, 'Piece'), h('th', null, 'Rank'), h('th', null, 'Price'), h('th', null, h('span.sr', null, 'Order')))),
          h('tbody', null, lines.map(([id, p]) => h('tr', null,
            h('td', null, h('span.line-item', null, face(id, 40), itemLink(id, ITEMS[id]?.name || id))),
            h('td', null, rankOf(id).name),
            h('td.price', null, moneyWords(p)),
            h('td', null, d.mine ? h('span.quiet', null, 'Yours') : orderButton(id, { name: m.name, price: p }))))))
          : h('p.quiet', null, m.open ? 'Nothing on the price list yet.' : `${m.name} isn't taking orders right now.`)),
      h('section', null, h('h2', null, 'Forged works'),
        d.works.length ? h('ul.works', null, d.works.map((w) => h('li.work', { style: { '--rank': rankOf(w.item).color } },
          h('span.work-pic', null, face(w.item, 128)),
          h('span.work-name', null, itemLink(w.item, w.nm ? `“${w.nm}”` : ITEMS[w.item]?.name || w.item)),
          h('span.work-what', null, [w.nm ? ITEMS[w.item]?.name : null, QUALITY[w.q], w.inl && INLAYS[w.inl] ? `${INLAYS[w.inl].name || w.inl} inlay` : null].filter(Boolean).join(' · ')),
          h('span.work-when', null, day(w.at)))))
          : h('p.quiet', null, d.worksHidden ? `${m.name} keeps their forged pieces private.` : 'No signed piece seen yet. Pieces show here once they are forged at the anvil and the game saves.'),
        d.works.length ? h('p.quiet', null, `Each piece carries ${m.name}'s name. It stays here after it is sold or traded.`) : null),
      d.mine ? shopForm(m, draw) : null);
  };
  api(`site/makers/${encodeURIComponent(name)}`).then(draw).catch((e) => {
    if (gone) return;
    // your own page before your first piece or shop: a Blacksmith can still set the shop up
    fill(el, h('p', { role: 'alert' }, e.message), h('p', null, h('a', { href: address('makers') }, 'See every maker'), '.'));
  });
  return { el, leave() { gone = true; } };
}

const WHY = 'Sign in with your game account to see the Blacksmiths of your server, their works and their prices.';
export default function makers(at) {
  const name = at.parts[0];
  if (!name) return accountPage('Makers', WHY, directory);
  // (a portfolio carries its own heading: the smith's name)
  const page = accountPage('Maker', WHY, () => portfolio(name));
  if (session.me && !session.me.limited) page.el.querySelector(':scope > h1')?.remove();
  return { ...page, title: () => name };
}
