// The Skills window (K): put your skills on keys, keep spare ones in storage.
// Also the skill bar at the bottom of the screen, which works by key on desktop and by tap on touch.
import { powerMove } from './data/corepowers.mjs';
import { SECRET_IDS } from './data/mentors.mjs';
import { SKILLS, SKILL_BAR, UPGRADE_EVERY, keyLabel, SKILL_CATEGORIES, skillCategory, byCategory, SKILL_RANKS, rankInfo } from './data/skills.mjs';
import { SPELLS, spellName, darkSpells, spellRank, spellCategory, spellText } from './data/spells.mjs';
import { DARK_SPELL_EVERY } from './data/cults.mjs';
import { keyName, codeFor } from './data/controls.mjs';
import { uniqueAbility, nextTierLevel, TIER_NAMES, UNBOUND_LEVEL } from './data/unique.mjs';
import { beastPower, inMonsterForm } from './data/beastpower.mjs';
import { awakeningHtml } from './awakening.js';
import { affinity, affinityTag } from './data/elements.mjs';
import { crestHtml, skillCrestUrl, spellCrestUrl, uniqueCrestUrl, mythicCrestUrl, beastCrestUrl } from './crests.js';
// a skill's painted crest (crests.js), or its emoji where no canvas can draw one
const ico = (sk, id) => crestHtml(skillCrestUrl(sk, id), sk.icon);

import { esc } from './esc.mjs';
// the longer description (what it looks like, when to use it): hidden under the numbers until you
// click or tap the skill, and it stays open while the game runs (data/descriptions.mjs)
const openDesc = new Set();
// the tiles in the Skills window whose full info is showing (kept while the game runs)
const openTiles = new Set();
export const descHtml = (d) => (d ? ` <span class="sk-more" data-desc="${esc(d)}">${openDesc.has(d) ? '▾ Hide description' : '▸ Description'}</span><span class="sk-desc"${openDesc.has(d) ? '' : ' hidden'}>${esc(d)}</span>` : '');
// one listener for every window (and the skills set in gear, bag.js): a click on a skill's name or text
// (not its buttons) opens or closes it
if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => {
    if (e.target.closest('button, select, input, a')) return;
    // a skill tile in the Skills window: tap it to see all about it, tap again to close
    const tile = e.target.closest('.sk-tile');
    if (tile) {
      const open = !openTiles.has(tile.dataset.tile);
      if (open) openTiles.add(tile.dataset.tile); else openTiles.delete(tile.dataset.tile);
      tile.classList.toggle('open', open);
      tile.querySelector('.sk-tile-info').hidden = !open;
      return;
    }
    const box = e.target.closest('.sk-name, .power-card, .gear-skill');
    const more = box?.querySelector('[data-desc]');
    if (!more) return;
    const d = more.dataset.desc, open = !openDesc.has(d);
    if (open) openDesc.add(d); else openDesc.delete(d);
    more.textContent = open ? '▾ Hide description' : '▸ Description';
    more.nextElementSibling.hidden = !open;
  });
}
// how strong its element is in your hands (data/elements.mjs): yours, another's, or the opposite
const elTag = (c, el) => { const t = c && affinityTag(c, el); return t ? ` <span class="sk-el sk-el-${affinity(c, el)}">${esc(el)}: ${esc(t)}</span>` : ''; };
export const what = (sk, c) => `${esc(sk.text)}${descHtml(sk.desc)} <span class="sk-cost">${sk.sp} GP · ${sk.cd}s rest</span>${elTag(c, sk.el)}`;
// the kind of a skill, from defence to attack (data/skills.mjs SKILL_CATEGORIES)
const kindTag = (sk) => { const k = SKILL_CATEGORIES.find((x) => x.id === skillCategory(sk)); return k ? ` <em class="forged-tag">${k.icon} ${esc(k.name)}</em>` : ''; };

export const rankTag = (r) => ` <em class="sk-rank sk-rank-${esc(r)}">${esc(rankInfo(r).name)}</em>`;

// One skill or spell in the Skills window: only its picture, name and buttons; a tap shows the rest
// (rank, kind, what it does, its description, SP and rest, how it suits your element).
// `key` is unique per tile, `tags` the filter's data-*, `info` the html shown when open.
function tileHtml({ key, tags = '', icon, name, info, buttons = '' }) {
  const open = openTiles.has(key);
  return `<div class="sk-tile${open ? ' open' : ''}" data-tile="${esc(key)}" ${tags} title="Tap to see more">
    <span class="sk-icon">${icon}</span><b class="sk-tname">${name}</b>
    <div class="sk-tile-btns">${buttons}</div>
    <div class="sk-tile-info"${open ? '' : ' hidden'}>${info}</div></div>`;
}
const skillInfo = (sk, c, extra = '') => `<p>${extra}${kindTag(sk)}${rankTag(sk.rank)}</p><p>${esc(sk.text)}</p>${sk.desc ? `<p class="sk-desc">${esc(sk.desc)}</p>` : ''}<span class="sk-cost">${sk.sp} GP · ${sk.cd}s rest</span>${elTag(c, sk.el)}`;

// ---------- the filter ----------
// Above your stored skills and spells: show only one kind (Attack, Defence, Support...), one rank,
// one element, or what matches a word you type. It stays as you left it while the game is open.
const filt = { cat: 'all', rank: 'all', el: 'all', q: '' };
// the data-* a row carries so the filter can find it
const rowTags = (cat, rank, el, name) => `data-fcat="${esc(cat)}" data-frank="${esc(rank)}" data-fel="${esc(el || '')}" data-fname="${esc(name.toLowerCase())}"`;
function filterHtml(elements) {
  const chip = (id, label) => `<button type="button" class="sk-chip${filt.cat === id ? ' on' : ''}" data-skf-cat="${id}">${label}</button>`;
  const busy = filt.q || filt.cat !== 'all' || filt.rank !== 'all' || filt.el !== 'all';
  const pickOn = (on) => `if-pick${on ? ' on' : ''}`;
  return `<div class="sk-filter" role="search">
    <div class="if-search">
      <input type="search" data-skf-q placeholder="Search skills by name" value="${esc(filt.q)}" aria-label="Search by name" autocomplete="off" spellcheck="false">
      <button type="button" data-skf-clear${busy ? '' : ' disabled'}>Clear all</button>
    </div>
    <div class="sk-chips">${chip('all', 'All')}${SKILL_CATEGORIES.map((k) => chip(k.id, `${k.icon} ${esc(k.name)}`)).join('')}</div>
    <div class="sk-filter-row">
      <label class="${pickOn(filt.rank !== 'all')}"><span>Rank</span><select data-skf-rank><option value="all">Any</option>${SKILL_RANKS.map((r) => `<option value="${r.id}"${filt.rank === r.id ? ' selected' : ''}>${esc(r.name)}</option>`).join('')}</select></label>
      ${elements.length ? `<label class="${pickOn(filt.el !== 'all')}"><span>Element</span><select data-skf-el><option value="all">Any</option>${elements.map((e) => `<option${filt.el === e ? ' selected' : ''}>${esc(e)}</option>`).join('')}</select></label>` : ''}
    </div>
    <p class="if-count" data-skf-count aria-live="polite"></p>
    <p class="bag-hint sk-filter-none" hidden>Nothing matches. Try another kind or rank.</p>
  </div>`;
}
// show only the rows that match, and hide a heading with nothing under it
function applyFilter(el) {
  const q = filt.q.trim().toLowerCase();
  let shown = 0, rows = 0;
  for (const r of el.querySelectorAll('[data-fcat]')) {
    rows++;
    const ok = (filt.cat === 'all' || r.dataset.fcat === filt.cat) && (filt.rank === 'all' || r.dataset.frank === filt.rank)
      && (filt.el === 'all' || r.dataset.fel === filt.el) && (!q || r.dataset.fname.includes(q));
    r.hidden = !ok;
    if (ok) shown++;
  }
  for (const h of el.querySelectorAll('.sk-kind')) {
    const grid = h.nextElementSibling;
    h.hidden = grid.hidden = !grid.querySelector('[data-fcat]:not([hidden])');
  }
  const none = el.querySelector('.sk-filter-none');
  if (none) none.hidden = !rows || shown > 0;
  for (const b of el.querySelectorAll('[data-skf-cat]')) b.classList.toggle('on', b.dataset.skfCat === filt.cat);
  // "4 of 30 match" while something is picked; filters in use are lit; Clear all wakes up
  const count = el.querySelector('[data-skf-count]');
  if (count) count.textContent = shown < rows ? `${shown} of ${rows} match` : `${rows} stored`;
  el.querySelector('[data-skf-rank]')?.parentElement.classList.toggle('on', filt.rank !== 'all');
  el.querySelector('[data-skf-el]')?.parentElement.classList.toggle('on', filt.el !== 'all');
  const clear = el.querySelector('[data-skf-clear]');
  if (clear) clear.disabled = !(filt.q || filt.cat !== 'all' || filt.rank !== 'all' || filt.el !== 'all');
}
function wireFilter(el) {
  const box = el.querySelector('.sk-filter');
  if (!box) return;
  box.addEventListener('click', (e) => {
    if (e.target.closest('[data-skf-clear]')) {
      e.stopPropagation();
      Object.assign(filt, { cat: 'all', rank: 'all', el: 'all', q: '' });
      for (const s of box.querySelectorAll('select')) s.value = 'all';
      box.querySelector('[data-skf-q]').value = '';
      applyFilter(el);
      box.querySelector('[data-skf-q]').focus();
      return;
    }
    const b = e.target.closest('[data-skf-cat]');
    if (b) { e.stopPropagation(); filt.cat = b.dataset.skfCat; applyFilter(el); }
  });
  box.addEventListener('change', (e) => {
    if (e.target.matches('[data-skf-rank]')) filt.rank = e.target.value;
    if (e.target.matches('[data-skf-el]')) filt.el = e.target.value;
    applyFilter(el);
  });
  const q = box.querySelector('[data-skf-q]');
  q.addEventListener('input', () => { filt.q = q.value; applyFilter(el); });
  // typing a name mustn't move you or open other windows
  q.addEventListener('keydown', (e) => e.stopPropagation());
  q.addEventListener('keyup', (e) => e.stopPropagation());
  applyFilter(el);
}

// `binding` is the skill waiting for a key press; `message` is shown at the top
export function renderSkills(el, game, { binding = null, message = '', barOff = false } = {}) {
  const c = game.character;
  const known = game.knownSkills(), fromGear = game.gearSkills().filter((id) => !c.skills.includes(id));
  const stored = known.filter((id) => !c.skillBar.some((b) => b.id === id));
  const tag = (id) => (SKILLS[id].mastery ? '<em class="forged-tag sk-secret">🥋 secret</em>' : fromGear.includes(id) ? '<em class="forged-tag">gear</em>' : !known.includes(id) ? '<em class="forged-tag">gear not worn</em>' : '');
  const bar = c.skillBar.length ? `<div class="sk-grid">${c.skillBar.map((b) => { const sk = SKILLS[b.id]; return tileHtml({
    key: `r:${b.id}`, icon: ico(sk, b.id), name: esc(sk.name), info: skillInfo(sk, c, tag(b.id)),
    buttons: `<button type="button" class="sk-key${binding === b.id ? ' waiting' : ''}" data-bind="${b.id}" title="Change the key">${binding === b.id ? 'Press a key…' : b.key ? `Key ${esc(keyLabel(b.key))}` : 'Set a key'}</button>
      <button type="button" class="link-button" data-store="${b.id}">Store</button>` }); }).join('')}</div>`
    : `<p class="bag-hint">No skills ready yet. Your first comes at level ${UPGRADE_EVERY}.</p>`;
  // stored skills, sorted by kind from defence to attack, the strongest first in each
  const full = c.skillBar.length >= SKILL_BAR;
  const kept = stored.length ? byCategory(stored).map((k) => `<p class="bag-hint sk-kind">${k.icon} <b>${esc(k.name)}</b></p><div class="sk-grid">` + k.skills.map((id) => { const sk = SKILLS[id]; return tileHtml({
    key: `s:${id}`, tags: rowTags(k.id, sk.rank, sk.el === 'Steel' || sk.el === 'Gold' ? '' : sk.el, sk.name), icon: ico(sk, id), name: esc(sk.name), info: skillInfo(sk, c, tag(id)),
    buttons: `<button type="button" class="gold-button small" data-ready="${id}" ${full ? 'disabled title="Store a ready skill first"' : ''}>Get ready</button>` }); }).join('') + '</div>').join('')
    : '<p class="bag-hint">Skills you aren\'t using wait here. Nothing stored.</p>';
  el.innerHTML = `
    <div class="status-window skills-window skills-main" role="dialog" aria-label="Skills">
      <button type="button" class="sw-close" data-close aria-label="Close">×</button>
      <h2>Skills</h2>
      <p class="bag-hint">Every ${UPGRADE_EVERY} levels you grow a little stronger and learn a new skill, given at random. Up to ${SKILL_BAR} are ready at once, each on a key of your choice; on a phone or iPad they are buttons at the bottom middle of the screen. <b>Tap a skill to see all about it.</b></p>
      <p class="shop-msg" role="status">${esc(message)}</p>
      <div class="sk-cols">
        <div class="sk-col">
          ${uniqueHtml(c)}
          ${awakeningHtml(c)}
          ${game.mythic() ? `<h3 class="bag-sub">Mythic weapon</h3><div class="sk-row"><span class="sk-icon">🌟</span><span class="sk-name"><b>${esc(game.mythic().name)}</b><small>${esc(game.mythic().text)} <span class="sk-cost">key ${esc(keyName(codeFor('mythic')))}</span></small></span></div>` : ''}
          ${beastHtml(c)}
          <p class="bag-hint">🥋 Secret techniques: ${c.mastered.length} of ${SECRET_IDS.length} learned. They are taught by high-rank soldiers of the great cities, but only to those they send for.</p>
          <h3 class="bag-sub">Ready <small>(${c.skillBar.length} of ${SKILL_BAR})</small></h3>
          ${bar}
          ${barLookHtml(game, barOff)}
        </div>
        <div class="sk-col">
          <h3 class="bag-sub">Stored</h3>
          ${stored.length + c.spells.length > 1 ? filterHtml([...new Set(c.spells.map((id) => SPELLS[id]?.element).filter(Boolean))]) : ''}
          ${kept}
          ${spellsHtml(game)}
        </div>
      </div>
    </div>`;
  el.querySelector('.bar-look-box')?.addEventListener('toggle', (e) => { barOpen = e.target.open; });
  wireFilter(el);
}

// A monster race's own power: usable in monster form, asleep (greyed) in humanoid form
function beastHtml(c) {
  const p = beastPower(c, true);
  if (!p) return '';
  const on = inMonsterForm(c), k = codeFor('beast');
  return `<h3 class="bag-sub">Monster form power</h3>
    <div class="sk-row${on ? '' : ' sk-off'}"><span class="sk-icon">${crestHtml(beastCrestUrl(p), p.icon)}</span><span class="sk-name"><b>${esc(p.name)}</b>
      <small>${esc(p.element)} · ${esc(p.text)} <span class="sk-cost">${on ? `key ${esc(k ? keyName(k) : 'none (Settings → Controls)')}` : 'Asleep: you are in humanoid form'}</span></small></span></div>
    <p class="bag-hint">It belongs to your monster body and grows stronger with each evolution. Your humanoid form can never use it.</p>`;
}

// Your Unique Skill: how much of it is let out so far
export function uniqueHtml(c) {
  const u = uniqueAbility(c), next = nextTierLevel(c.level);
  return `<h3 class="bag-sub">Unique Skill <b class="u-rank u-${esc(u.rank)}">${esc(u.rank)}-Rank</b> <small>(${esc(TIER_NAMES[u.tier])})</small></h3>
    <div class="sk-row sk-unique-row"><span class="sk-icon">${crestHtml(uniqueCrestUrl(u), u.icon)}</span><span class="sk-name"><b>${esc(u.name)}${kindTag(u)}</b>
      <small>${esc(u.element)} · ${esc(u.text)}${descHtml(u.desc)} <span class="sk-cost">No GP · key ${esc(keyName(codeFor('unique')))}</span></small></span></div>
    <p class="bag-hint">${next ? `It is held back. Each evolution lets out more of it${next === UNBOUND_LEVEL ? '' : ` (next at level ${next})`}, and at level ${UNBOUND_LEVEL} it is Unbound, used to the full.` : 'Unbound: nothing holds it back any more.'} It stays yours even if you fall and begin again.</p>`;
}

// Spells: the ones you know, and which are attached to the staff in your hand
function spellsHtml(game) {
  const c = game.character;
  const st = game.staff();
  const chosen = game.chosenSpell();
  // Mages and the Dark Side have magic (the Dark Side's spells are dark and stronger)
  if (!c.spells.length && c.pact !== 'dark' && c.cls !== 'mage') return '';
  const dark = darkSpells(c);
  const head = `<h3 class="bag-sub">Element Arts ${st ? `<small>(${st.spells.length} of ${st.slots} on your staff)</small>` : ''}</h3>
    <p class="bag-hint">You learn an element art in your elements every ${DARK_SPELL_EVERY} levels, given at random.${dark ? ' Your element arts are used in their shadow form: stronger, and black with shadow.' : ''} Attach element arts to a staff (3, or 5 on an Exalted or better staff), then the attack key uses the chosen one and ${esc(keyName(codeFor('spell')))} changes element art.${st ? '' : ' <b>Hold a staff to attach element arts.</b>'}</p>`;
  if (!c.spells.length) return `${head}<p class="bag-hint">No element arts yet.</p>`;
  return head + '<div class="sk-grid">' + c.spells.map((id) => {
    const sp = SPELLS[id];
    const on = st?.spells.includes(id);
    const btn = !st ? '' : on
      ? `<button type="button" class="link-button" data-unspell="${id}">Detach</button>`
      : `<button type="button" class="gold-button small" data-spell="${id}" ${st.spells.length >= st.slots ? 'disabled title="Your staff is full: detach one first"' : ''}>Attach</button>`;
    const k = SKILL_CATEGORIES.find((x) => x.id === spellCategory(sp));
    return tileHtml({ key: `p:${id}`, tags: rowTags(k.id, spellRank(sp), sp.element, spellName(sp, c)), icon: crestHtml(spellCrestUrl(dark ? { ...sp, element: 'Shadow' } : sp, spellRank(sp), id), dark ? '🌑' : '✨'), name: `${esc(spellName(sp, c))}${chosen?.id === id ? ' · chosen' : ''}`, buttons: btn,
      info: `<p><em class="forged-tag">${k.icon} ${esc(k.name)}</em>${rankTag(spellRank(sp))}</p><p>${esc(sp.element)}${dark ? ' (dark)' : ''} · ${esc(spellText(sp))}</p>${sp.desc ? `<p class="sk-desc">${esc(sp.desc)}</p>` : ''}<span class="sk-cost">${sp.sp} GP · ${sp.cd}s rest</span>${elTag(c, sp.element)}` });
  }).join('') + '</div>';
}

// The bar of ready skills. `cooling(id)` is the share of the rest still to go (0 when ready).
export function renderSkillBar(el, game) {
  const c = game.character;
  const u = uniqueAbility(c), uk = codeFor('unique');
  const known = game.knownSkills(), myth = game.mythic(), mk = codeFor('mythic'), beast = game.beast(), bk = codeFor('beast');
  // each button where you put it (Skills window → Skill bar on screen); a hidden one is left off but its key still works
  const button = (id) => {
    if (/^cp[1-4]$/.test(id)) {
      const m = powerMove(c, id), k = codeFor(id);
      if (!m) return '';
      return `<button type="button" class="sk-btn sk-power" data-skill="${id}" style="--pw:${esc(m.color)}" aria-label="${esc(m.name)}" title="${esc(m.name)} (${esc(m.powerName)} level ${m.level}, rank ${esc(m.rank)}, ${m.sp} GP)">
      <span class="sk-icon">${esc(m.icon)}</span>${k ? `<kbd>${esc(keyLabel(k))}</kbd>` : ''}<span class="sk-cool"></span><b class="sk-time" hidden></b></button>`;
    }
    if (id === 'unique') return `<button type="button" class="sk-btn sk-unique" data-skill="unique" aria-label="${esc(u.name)}" title="${esc(u.name)} (Unique Skill)">
      <span class="sk-icon">${crestHtml(uniqueCrestUrl(u), u.icon)}</span>${uk ? `<kbd>${esc(keyLabel(uk))}</kbd>` : ''}<span class="sk-cool"></span><b class="sk-time" hidden></b></button>`;
    if (id === 'mythic') return `<button type="button" class="sk-btn sk-mythic" data-skill="mythic" aria-label="${esc(myth.name)}" title="${esc(myth.name)} (Mythic weapon, ${myth.sp} GP)">
      <span class="sk-icon">${crestHtml(mythicCrestUrl(myth), myth.icon)}</span>${mk ? `<kbd>${esc(keyLabel(mk))}</kbd>` : ''}<span class="sk-cool"></span><b class="sk-time" hidden></b></button>`;
    if (id === 'beast') return `<button type="button" class="sk-btn sk-beast" data-skill="beast" aria-label="${esc(beast.name)}" title="${esc(beast.name)} (monster form power, ${beast.sp} GP)">
      <span class="sk-icon">${crestHtml(beastCrestUrl(beast), beast.icon)}</span>${bk ? `<kbd>${esc(keyLabel(bk))}</kbd>` : ''}<span class="sk-cool"></span><b class="sk-time" hidden></b></button>`;
    const sk = SKILLS[id], b = c.skillBar.find((x) => x.id === id);
    return `<button type="button" class="sk-btn${known.includes(id) ? '' : ' sk-off'}" data-skill="${id}" aria-label="${esc(sk.name)}" title="${esc(sk.name)} (${sk.sp} GP)">
      <span class="sk-icon">${ico(sk, id)}</span>${b?.key ? `<kbd>${esc(keyLabel(b.key))}</kbd>` : ''}<span class="sk-cool"></span><b class="sk-time" hidden></b></button>`;
  };
  el.innerHTML = game.barEntries().filter((e) => !e.hidden).map((e) => button(e.id)).join('');
  el.classList.remove('hidden');
}

let barOpen = false; // the arranging list is folded away until you open it
// The Skills window's "Skill bar on screen": move each button left or right, or hide it
function barLookHtml(game, off) {
  const c = game.character, list = game.barEntries();
  const about = (id) => {
    if (id === 'unique') { const u = uniqueAbility(c); return { icon: u.icon, name: u.name, sub: 'Unique Skill', key: codeFor('unique') }; }
    if (/^cp[1-4]$/.test(id)) { const m = powerMove(c, id); return m ? { icon: m.icon, name: m.name, sub: `${m.powerName} · rank ${m.rank}`, key: codeFor(id) } : { icon: '?', name: id, sub: '' }; }
    if (id === 'mythic') { const m = game.mythic(); return { icon: m.icon, name: m.name, sub: 'Mythic weapon', key: codeFor('mythic') }; }
    if (id === 'beast') { const b = game.beast(); return { icon: b.icon, name: b.name, sub: 'Monster form power', key: codeFor('beast') }; }
    const sk = SKILLS[id]; return { icon: sk.icon, name: sk.name, sub: `${sk.sp} GP`, key: c.skillBar.find((b) => b.id === id)?.key };
  };
  return `<h3 class="bag-sub bar-look-head">Skill bar on screen
      <button type="button" class="gold-button small" data-skillbar="${off ? 'on' : 'off'}">${off ? 'Show the skill bar' : 'Hide the skill bar'}</button></h3>
    <p class="bag-hint">${off ? 'The skill buttons at the bottom of the screen are hidden. Every skill still works with its key.' : 'The skill buttons at the bottom of the screen. Hide them all with the button, or arrange them one by one below.'}</p>
    <details class="bar-look-box"${barOpen ? ' open' : ''}><summary>Arrange the buttons (${list.length})</summary>
    <p class="bag-hint">Put the buttons in the order you like, or hide any you don't want to see. A hidden skill still works with its key.</p>
    <div class="bar-look">${list.map((e, i) => { const a = about(e.id); return `
      <div class="sk-row${e.hidden ? ' bl-hidden' : ''}"><span class="sk-icon">${a.icon}</span><span class="sk-name"><b>${esc(a.name)}</b><small>${esc(a.sub)}${a.key ? ` · key ${esc(keyLabel(a.key))}` : ''}${e.hidden ? ' · hidden' : ''}</small></span>
        <span class="bl-btns"><span class="bl-pos">${i + 1}</span>
          <button type="button" class="gold-button small bl-move" data-barmove="${e.id}" data-dir="-1" aria-label="Move ${esc(a.name)} left" ${i === 0 ? 'disabled' : ''}>◀</button>
          <button type="button" class="gold-button small bl-move" data-barmove="${e.id}" data-dir="1" aria-label="Move ${esc(a.name)} right" ${i === list.length - 1 ? 'disabled' : ''}>▶</button>
          <button type="button" class="link-button" data-barhide="${e.id}">${e.hidden ? 'Show' : 'Hide'}</button></span></div>`; }).join('')}</div></details>`;
}

export function updateSkillBar(el, game, cooling, skillOf) {
  for (const btn of el.querySelectorAll('[data-skill]')) {
    const sk = skillOf(btn.dataset.skill);
    const left = cooling(btn.dataset.skill);
    // (each part is only written when it changes, so an idle bar costs nothing ten times a second)
    const cool = btn.querySelector('.sk-cool'), h = `${Math.round(left * 100)}%`;
    if (cool.style.height !== h) cool.style.height = h;
    // the seconds until it can be used again, counting down on the button
    const secs = left * sk.cd, time = btn.querySelector('.sk-time');
    if (time.hidden !== secs <= 0) time.hidden = secs <= 0;
    if (secs > 0) { const txt = secs < 10 ? secs.toFixed(1) : String(Math.ceil(secs)); if (time.textContent !== txt) time.textContent = txt; }
    const noSp = game.character.sp < sk.sp;
    if (btn.classList.contains('no-sp') !== noSp) btn.classList.toggle('no-sp', noSp);
  }
}

// A new power has come to you: what it is, what it does, and where it is now, so you can choose
// to keep it on a key or put it away. `power` is { kind: 'skill'|'spell'|'unique', id }.
export function renderPower(el, game, power, { binding = null, message = '', more = 0 } = {}) {
  const c = game.character;
  let icon = '✨', name = '', kind = '', does = '', where = '', buttons = '';
  if (power.kind === 'skill') {
    const sk = SKILLS[power.id];
    const b = c.skillBar.find((x) => x.id === power.id);
    icon = sk.icon; name = sk.name; kind = `New ${rankInfo(sk.rank).name} skill`;
    does = what(sk, c);
    if (b) {
      where = b.key ? `It is ready on key <kbd>${esc(keyLabel(b.key))}</kbd>${matchMedia('(pointer: coarse)').matches ? ' and as a button at the bottom of the screen' : ''}.` : 'It is on your skill bar, but has no key yet.';
      buttons = `<button type="button" class="gold-button small${binding === power.id ? ' waiting' : ''}" data-bind="${power.id}">${binding === power.id ? 'Press a key…' : b.key ? 'Change its key' : 'Choose a key'}</button>
        <button type="button" class="gold-button small" data-store="${power.id}">Keep it in storage</button>`;
    } else {
      const full = c.skillBar.length >= SKILL_BAR;
      where = full ? `Your skill bar is full (${SKILL_BAR} of ${SKILL_BAR}), so it is kept in storage. Store another skill to make room for it.` : 'It is kept in storage.';
      buttons = `<button type="button" class="gold-button small" data-ready="${power.id}" ${full ? 'disabled' : ''}>Put it on a key</button>`;
    }
  } else if (power.kind === 'spell') {
    const sp = SPELLS[power.id];
    const st = game.staff();
    const on = st?.spells.includes(power.id);
    name = spellName(sp, c); kind = `New ${rankInfo(spellRank(sp)).name} element art`;
    does = `${esc(sp.element)} · ${esc(spellText(sp))}${descHtml(sp.desc)} <span class="sk-cost">${sp.sp} GP · ${sp.cd}s rest</span>`;
    where = on ? `It is attached to your staff. The attack key uses the chosen element art; ${esc(keyName(codeFor('spell')))} changes element art.` : st ? 'It is not on your staff yet.' : 'Hold a staff to use it: attach it in Skills (K).';
    if (st && !on) buttons = `<button type="button" class="gold-button small" data-spell="${power.id}" ${st.spells.length >= st.slots ? 'disabled' : ''}>Attach it to your staff</button>`;
    else if (on) buttons = `<button type="button" class="gold-button small" data-unspell="${power.id}">Detach it</button>`;
  } else {
    const u = uniqueAbility(c);
    icon = u.icon; name = u.name; kind = `Unique Skill · ${TIER_NAMES[u.tier]}`;
    does = `${esc(u.text)}${descHtml(u.desc)}`;
    where = `It needs no GP and is always on key <kbd>${esc(keyName(codeFor('unique')))}</kbd> (and a button on your skill bar unless you hid it).`;
  }
  el.innerHTML = `
    <div class="status-window power-window" role="dialog" aria-label="${kind}">
      <button type="button" class="sw-close" data-close aria-label="Close">×</button>
      <h2>${power.kind === 'unique' ? 'Your power grows' : 'You received a new power'}</h2>
      <p class="shop-msg" role="status">${esc(message)}</p>
      <div class="power-card"><span class="power-icon">${icon}</span>
        <div><small class="power-kind">${esc(kind)}</small><b class="power-name">${esc(name)}</b><p>${does}</p></div></div>
      <p class="bag-hint">${where}</p>
      <div class="bag-actions">${buttons}
        <button type="button" class="link-button" data-open="skills">All skills${codeFor('skills') ? ` (${esc(keyName(codeFor('skills')))})` : ''}</button>
        <button type="button" class="gold-button small" data-power-next>${more ? `Next (${more} more)` : 'Got it'}</button></div>
    </div>`;
}
