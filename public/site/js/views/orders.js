// Orders: ask the Blacksmiths for a weapon or armour, or the Farmers for crops and fruit, with the
// pay held until it is delivered; fill the orders meant for your own class; and sell to the
// townsfolk, who place a few orders of their own every day.
import { h, fill, act, number, ago, dayAndClock } from '../dom.js';
import { api, session } from '../api.js';
import { accountPage } from './gate.js';
import { coinsField } from './bag.js';
import { ITEMS } from '../../../js/data/items.mjs';
import { moneyWords } from '../../../js/data/money.mjs';
import { MAKERS, ORDERABLE, MAX_FOOD } from '../../../js/data/orders.mjs';

// "a Bronze Sword", "12 Carrot"
export const wanted = (o) => (o.n > 1 ? `${number(o.n)} ${ITEMS[o.item].name}` : `${/^[aeiou]/i.test(ITEMS[o.item].name) ? 'an' : 'a'} ${ITEMS[o.item].name}`);
export function fate(o) {
  if (o.state === 'filled') return `${o.by} delivered ${wanted(o)} to your bag`;
  if (o.state === 'cancelled') return `You called off your order for ${wanted(o)}`;
  if (o.state === 'declined') return `${o.to} turned down your order for ${wanted(o)}, so the pay came back`;
  if (o.to) return `${o.to} didn't fill your order for ${wanted(o)} in time, so the pay came back`;
  return `Nobody filled your order for ${wanted(o)}, so the pay came back`;
}

export default function orders() {
  return accountPage('Orders', 'Sign in with your game account to place orders and fill them.', () => {
    const el = h('div.orders', null, h('p.quiet', { role: 'status' }, 'Reading the order board…'));
    let gone = false, data = null;
    const said = h('p.said', { role: 'status' });
    const maker = h('select', { name: 'maker' }, Object.entries(MAKERS).map(([id, name]) => h('option', { value: id }, `The ${name}s`)));
    const item = h('select', { name: 'item' });
    const count = h('input', { type: 'text', inputMode: 'numeric', pattern: '[0-9]*', maxLength: 2, value: '1', autocomplete: 'off' });
    const countField = h('label.field.narrow', null, h('span.field-label', null, 'How many'), count);
    const pay = coinsField('What you will pay');
    const choose = () => {
      fill(item, ...ORDERABLE[maker.value].map((id) => h('option', { value: id }, ITEMS[id].name)));
      countField.hidden = maker.value !== 'farmer';
    };
    maker.addEventListener('change', choose);
    choose();

    const send = (body, done) => async () => {
      data = await api('site/orders', body);
      said.textContent = done(data);
      draw();
      session.refresh();
    };
    const earned = (d) => `Delivered. ${moneyWords(d.earned)} is in your purse.`;
    const row = (what, note, ...buttons) => h('li.invite', null, h('div', null, h('p.invite-what', null, what), h('p.quiet', null, note)), h('div.invite-acts', null, buttons));
    // an order to fill: the button waits until the goods are in your bag
    const deliver = (o, body) => (o.have ? act(`Deliver for ${moneyWords(o.pay)}`, send(body, earned))
      : h('span.quiet', null, 'Not in your bag yet'));

    function draw() {
      if (gone) return;
      fill(el,
        h('p.purse', null, h('span', null, 'Purse: ', h('strong', null, moneyWords(data.coins)))),
        data.inWorld ? h('p.notice', null, 'Your character is in the game right now, so placing and delivering wait until you leave it.') : null,
        said,
        data.maker ? h('section', null, h('h2', null, `Orders for ${MAKERS[data.maker]}s`),
          data.board.length ? h('ul.invite-list', null, data.board.map((o) => row(`${o.from} wants ${wanted(o)}${o.forMe ? ' from you' : ''}`, `${o.forMe ? 'Ordered from your shop at your price. ' : ''}Pays ${moneyWords(o.pay)}. Open until ${dayAndClock(o.until)}.`,
            deliver(o, { action: 'fill', id: o.id }), o.forMe ? act('Turn it down', send({ action: 'decline', id: o.id }, () => 'Turned down. The pay went back to them.'), 'button.small.quiet') : null)))
            : h('p.quiet', null, 'No player is waiting on an order right now.')) : null,
        h('section', null, h('h2', null, 'The townsfolk today'),
          h('ul.invite-list', null, data.town.map((o) => row(`${o.from} wants ${wanted(o)}`,
            `Pays ${moneyWords(o.pay)}, more than a shop.${o.maker === 'anyone' ? '' : ` For ${MAKERS[o.maker]}s only.`}`,
            o.done ? h('span.quiet', null, 'Filled today') : deliver(o, { action: 'town', slot: o.slot })))),
          h('p.quiet', null, 'New orders come every day. You can fill each one once.')),
        h('section', null, h('h2', null, 'Ask for something'),
          h('div.stack', null, h('label.field', null, h('span.field-label', null, 'Who makes it'), maker), h('label.field', null, h('span.field-label', null, 'What you want'), item), countField, pay.el),
          h('div.form-end', null, act('Place the order', () => send({ action: 'place', item: item.value, n: Number(count.value) || 1, pay: pay.value() }, () => { pay.clear(); return 'Your order is on the board.'; })(), 'button')),
          h('p.quiet', null, `The pay leaves your purse now and is held. It goes to whoever delivers, or back to you if nobody does within three days. Farm goods can be ordered up to ${MAX_FOOD} at a time.`)),
        data.mine.length ? h('section', null, h('h2', null, 'Your orders'), h('ul.invite-list', null, data.mine.map((o) => (o.state === 'open'
          ? row(o.to ? `You asked ${o.to} for ${wanted(o)}` : `You asked the ${MAKERS[o.maker]}s for ${wanted(o)}`, `${moneyWords(o.pay)} is held. Open until ${dayAndClock(o.until)}.`, act('Call it off', send({ action: 'cancel', id: o.id }, () => 'Called off. The pay is back in your purse.'), 'button.small.quiet'))
          : row(fate(o), `${moneyWords(o.pay)}, ${ago(o.doneAt)}`))))) : null,
      );
    }
    api('site/orders').then((d) => { data = d; draw(); }).catch((e) => { if (!gone) fill(el, h('p', { role: 'alert' }, e.message)); });
    return { el, leave() { gone = true; } };
  });
}
