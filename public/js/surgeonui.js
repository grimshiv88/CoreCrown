// The window the Core Surgeon opens (data/boughtcore.mjs): what a bought element core is, what it
// costs, the core you carry now, and an element to choose (with a second press to be sure, since the
// old core is gone and nothing is given back).
import { ITEMS } from './data/items.mjs';
import { regionName } from './data/world-layout.mjs';
import { SURGEON, BOUGHT_LEVEL, BOUGHT_PRICE, BOUGHT_MATERIALS, BOUGHT_POWER, BUY_ELEMENTS, boughtOf, buyBlocked, materialsHeld } from './data/boughtcore.mjs';
import { OWN_POWER, OTHER_POWER, elementsOf } from './data/elements.mjs';
import { money } from './data/money.mjs';
import { esc } from './esc.mjs';

const pct = (k) => `${Math.round(k * 100)}%`;
const pic = (id) => `<span class="sys-mini"><img class="item-pic" data-icon="${id}" alt=""><span class="sys-emoji">${ITEMS[id]?.icon || '?'}</span></span>`;
const ICON = { Fire: '🔥', Water: '💧', Earth: '🪨', Wind: '🍃', Lightning: '⚡', Nature: '🌿', Light: '✨', Shadow: '🌑' };

// `s`: { pick, message, bad, busy } (see main.js)
export function renderSurgeon(el, game, s = {}) {
  const c = game.character, mine = boughtOf(c), held = materialsHeld(c);
  const mats = Object.entries(BOUGHT_MATERIALS).map(([id, n]) => `<div class="sys-row">${pic(id)}<span class="sys-name"><b>${esc(ITEMS[id]?.name || id)}</b><small>${held[id]} of ${n}</small></span>${held[id] >= n ? '<span class="sys-hint good">✓</span>' : ''}</div>`).join('');
  const rows = BUY_ELEMENTS.map((e) => {
    const why = buyBlocked(c, e), born = elementsOf(c).includes(e), carry = mine?.el === e;
    const tag = born ? 'Yours from birth' : carry ? 'Your bought core' : why && !why.startsWith('Not enough') && !why.startsWith('You are missing') && !why.startsWith('Your body') ? 'Will not be fitted' : '';
    const picked = s.pick === e;
    return `<div class="sys-row surgeon-el${picked ? ' picked' : ''}"><span class="sys-mini"><span class="sys-emoji">${ICON[e]}</span></span>
      <span class="sys-name"><b>${esc(e)} core</b><small>${esc(tag || (why ? why : `Fit it: ${e} Element Arts and skills at ${pct(BOUGHT_POWER)}`))}</small></span>
      ${born || carry || (why && tag) ? '' : picked
        ? `<button type="button" class="sys-button" data-surgeon-fit="${e}" ${why || s.busy ? 'disabled' : ''}>${mine ? `Take out ${esc(mine.el)}, fit ${esc(e)}` : `Fit the ${esc(e)} core`}</button>`
        : `<button type="button" class="sys-button ghost" data-surgeon-pick="${e}" ${why ? 'disabled' : ''}>Choose</button>`}</div>`;
  }).join('');
  el.innerHTML = `
    <div class="system-window surgeon-window" role="dialog" aria-label="${esc(SURGEON.shop)}">
      <button type="button" class="sys-close" data-close aria-label="Close">×</button>
      <div class="sys-title"><span class="sys-bang">◈</span><h2>${esc(SURGEON.shop)}</h2></div>
      <p class="smith-who"><b>${esc(SURGEON.name)}</b> <span class="smith-standing legend">${esc(SURGEON.title)}</span> <small>· ${esc(regionName(SURGEON.region))}</small></p>
      <p class="sys-hint">${esc(SURGEON.about)}</p>
      <p class="sys-msg${s.bad ? ' bad' : ''}" role="status">${esc(s.message || '')}</p>
      <h3 class="sys-sub">A second element core</h3>
      <p class="sys-hint">An element core fitted beside your own lets you use that element's Element Arts and skills. It is never as strong as one you were born with: born elements work at ${pct(OWN_POWER)}, a bought core at ${pct(BOUGHT_POWER)}, any other element at ${pct(OTHER_POWER)}. You can use it freely in any fight, with your main power and your own elements. Only elements can be fitted, never a main power.</p>
      <p class="sys-hint">One bought core at a time. Fitting a new one takes the old one out, and it is gone with nothing given back. An element opposite one you were born with would fight your body, so it is never fitted. From level ${BOUGHT_LEVEL}.</p>
      ${mine ? `<p class="sys-hint good">You carry a bought ${esc(mine.el)} core.</p>` : ''}
      <h3 class="sys-sub">The price <small>${money(BOUGHT_PRICE)} and these materials</small></h3>
      <div class="sys-row"><span class="sys-mini"><span class="sys-emoji">🟡</span></span><span class="sys-name"><b>${money(BOUGHT_PRICE)}</b><small>You have ${money(c.coins || 0)}</small></span>${(c.coins || 0) >= BOUGHT_PRICE ? '<span class="sys-hint good">✓</span>' : ''}</div>
      ${mats}
      <h3 class="sys-sub">Choose an element</h3>
      ${rows}
    </div>`;
}
