// The window a Living Legend opens (data/smiths.mjs): who they are, their famous works (on display,
// never sold), a weapon judged for anyone, and for a Blacksmith player the Legend's art and mark.
import { ITEMS, RANKS, isGear } from './data/items.mjs';
import { regionName } from './data/world-layout.mjs';
import { qualityName, qualityOf } from './data/forging.mjs';
import { STANDINGS, ART_TRIAL_Q, MARK_WORTH, trialPiece, judge, LEGEND } from './data/smiths.mjs';
import { money } from './data/money.mjs';
import { esc } from './esc.mjs';

const pic = (id, plus = 0) => `<span class="sys-mini"><img class="item-pic" data-icon="${id}" data-plus="${plus}" alt=""><span class="sys-emoji">${ITEMS[id]?.icon || '?'}</span></span>`;
const pieceName = (e) => `${e.nm ? `${e.nm}, ` : ''}${qualityName(ITEMS[e.id].name, e.q)}${e.plus ? ` +${e.plus}` : ''}`;
const keyOf = (e) => e.uid || e.id;
const KINDS = { sword: 'swords', dagger: 'daggers', axe: 'axes', mace: 'maces', spear: 'spears', club: 'clubs', staff: 'staves', head: 'helmets', body: 'body armour', legs: 'leg armour', feet: 'boots', shield: 'shields' };

// `s`: { message, bad, judged: { key, text } } (see main.js)
export function renderLegend(el, game, L, s = {}) {
  const c = game.character, smith = c.cls === 'blacksmith', knows = game.forgeArts().includes(L.id);
  const gear = c.inventory.filter((e) => isGear(ITEMS[e.id]) && !ITEMS[e.id].fashion);
  const works = L.works.map((w) => {
    const r = RANKS[w.rank];
    return `<div class="legend-work" style="--rank:${r.color}">${pic(w.design)}
      <div><b>${esc(w.name)}</b> <small class="legend-rank">${esc(r.name)}</small>
        <p class="sys-hint">${esc(w.tale)}</p>
        <p class="sys-hint"><i>Made ${esc(w.made)}.</i> ${esc(w.now)}</p></div></div>`;
  }).join('');
  // anyone: have a piece judged
  const judgeRows = gear.length
    ? gear.map((e) => `<div class="sys-row"><span class="sys-mini-wrap">${pic(e.id, e.plus)}</span><span class="sys-name"><b>${esc(pieceName(e))}</b><small style="color:${qualityOf(e.q).color}">${esc(qualityOf(e.q).name)}${e.by ? ` · forged by ${esc(e.by)}` : ''}</small>
        ${s.judged?.key === keyOf(e) ? `<small class="legend-says">${esc(s.judged.text)}</small>` : ''}</span>
        <button type="button" class="sys-button ghost" data-legend-judge="${esc(keyOf(e))}">Show it</button></div>`).join('')
    : '<p class="sys-hint">You carry no weapon or armour to show.</p>';
  // a Blacksmith: the art, then the mark
  const kinds = L.types.map((k) => KINDS[k] || k).join(' and ');
  let craft;
  if (!smith) craft = `<p class="sys-hint">${esc(L.name.split(' ')[0])} teaches only Blacksmiths. A Blacksmith who brings a ${qualityOf(ART_TRIAL_Q).name} piece of their own making learns <b>${esc(L.art.name)}</b>, and can then have their Masterworks stamped with ${esc(L.name.split(' ')[0])}'s mark.</p>`;
  else {
    const trial = gear.filter((e) => trialPiece(L, e, ITEMS[e.id], c.name));
    const marks = knows ? gear.map((e) => [e, game.markCost(L.id, keyOf(e))]).filter(([, fee]) => fee != null) : [];
    craft = `<p class="legend-art"><b>${esc(L.art.name)}</b> · ${esc(L.art.text)}</p>
      ${knows ? '<p class="sys-hint good">You know this art. Your eye is clearer on these pieces at any anvil.</p>'
        : `<p class="sys-hint">To learn it, show ${esc(L.name.split(' ')[0])} ${kinds === 'swords' ? 'a sword' : `one of your ${kinds}`} of your own making, ${qualityOf(ART_TRIAL_Q).name} or better. You keep the piece.</p>
          ${trial.length ? trial.map((e) => `<div class="sys-row">${pic(e.id, e.plus)}<span class="sys-name"><b>${esc(pieceName(e))}</b><small>${esc(qualityOf(e.q).name)} · your work</small></span><button type="button" class="sys-button" data-legend-learn="${esc(keyOf(e))}">Show it and learn</button></div>`).join('')
            : `<p class="sys-hint">You have no such piece with you yet.</p>`}`}
      <h4 class="sys-sub">${esc(L.name.split(' ')[0])}'s mark</h4>
      <p class="sys-hint">Once you know the art, ${esc(L.name.split(' ')[0])} will stamp a mark on any Masterwork you forged yourself (one mark to a piece). A marked piece is worth ${Math.round((MARK_WORTH - 1) * 100)}% more when sold.</p>
      ${marks.map(([e, fee]) => `<div class="sys-row">${pic(e.id, e.plus)}<span class="sys-name"><b>${esc(pieceName(e))}</b><small>Masterwork · your work</small></span><span class="sys-price">${money(fee)}</span><button type="button" class="sys-button" data-legend-mark="${esc(keyOf(e))}" ${c.coins < fee ? 'disabled' : ''}>${c.coins < fee ? 'Not enough' : 'Stamp it'}</button></div>`).join('')}`;
  }
  el.innerHTML = `
    <div class="system-window legend-window" role="dialog" aria-label="${esc(L.shop)}">
      <button type="button" class="sys-close" data-close aria-label="Close">×</button>
      <div class="sys-title"><span class="sys-bang">⚒</span><h2>${esc(L.shop)}</h2></div>
      <p class="smith-who"><b>${esc(L.name)}</b> <span class="smith-standing legend">${esc(STANDINGS.legend.name)}</span> <small>· ${esc(regionName(L.region))}</small></p>
      <p class="sys-hint">${esc(L.text)}</p>
      <p class="sys-msg${s.bad ? ' bad' : ''}" role="status">${esc(s.message || '')}</p>
      <h3 class="sys-sub">Famous works <small>on display here: never sold</small></h3>
      <div class="legend-works">${works}</div>
      <h3 class="sys-sub">Have a piece judged</h3>
      ${judgeRows}
      <h3 class="sys-sub">For Blacksmiths</h3>
      ${craft}
    </div>`;
}
// what the Legend says when shown a piece
export const judgeText = (L, e) => judge(L, e, ITEMS[e?.id]);
export { LEGEND };
