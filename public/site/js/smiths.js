// Pieces the catalogue and the Makers pages both draw: a Blacksmith's card, and the button that
// orders a piece from one smith at their own price.
import { h, number } from './dom.js';
import { address } from './app.js';
import { api, session } from './api.js';
import { ITEMS } from '../../js/data/items.mjs';
import { RACES } from '../../js/data/game-data.mjs';
import { moneyWords } from '../../js/data/money.mjs';

// a smith as a card (the directory, and the catalogue's front page)
export const smithCard = (m) => h('li', null, h('a.smith', { href: address('makers', [m.name]) },
  h('span.smith-mark', { 'aria-hidden': 'true' }, m.name.slice(0, 1).toUpperCase()),
  h('span.smith-main', null,
    h('span.smith-name', null, m.name, m.open ? h('span.tag.open', null, 'Taking orders') : null),
    h('span.smith-what', null, `${RACES[m.race]?.name || 'Blacksmith'} · Level ${m.level} · Blacksmithing ${m.smithing} (${m.smithingTitle})`),
    h('span.smith-figures', null,
      h('span', null, h('strong', null, number(m.made)), ' forged'),
      h('span', null, h('strong', null, number(m.masterworks)), ' masterwork'),
      h('span', null, h('strong', null, number(m.delivered)), ' delivered'),
      h('span', null, h('strong', null, number(Object.keys(m.prices).length)), ' on the price list')))));
export const smithCards = (list) => h('ul.smiths', null, list.map(smithCard));


export function orderButton(item, m) {
  const b = h('button.button.small', { type: 'button', on: {
    async click() {
      if (!confirm(`Order ${ITEMS[item]?.name} from ${m.name} for ${moneyWords(m.price)}? The coins are held until it is delivered.`)) return;
      b.disabled = true;
      try {
        await api('site/orders', { action: 'place', item, smith: m.name });
        b.replaceWith(h('a.small', { href: address('orders') }, 'Ordered: see Orders'));
        session.refresh();
      } catch (err) { b.disabled = false; b.after(h('span.inline-bad', { role: 'alert' }, err.message)); }
    },
  } }, 'Order');
  return b;
}

