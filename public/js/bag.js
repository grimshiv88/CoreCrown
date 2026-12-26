// The Bag (inventory with your character and equipment), the Shop and the Blacksmith's merging.
// They share one window with the Status Window, with tabs along the top.
import { regionName } from './data/world-layout.mjs';
import { LEGEND, MARK_WORTH, STANDINGS, legendSpots, wayTo } from './data/smiths.mjs';
import { aAn } from './data/words.mjs';
import { giftText } from './data/artifacts.mjs';
import { MOUNTS } from './data/mounts.mjs';
import { BOATS } from './data/boats.mjs';
import { ITEMS, shopFor, formName, SLOTS, isGear, slotOf, upgraded, reachText, RANKS, rankOf, evolvedName, effectText, EFFECTS, BREWS, POTION_MAKER, brewCost, brewSeconds, brewHerbs, categoryOf, forgeCost, orderCost, madeId, ORDER, forgeOres, FORGE, FORGE_WORKSHOP, FORGE_RANK_LEVEL, SMELT, SMELT_SCRAP, MARKETS, marketStock, gearSkillSlots, stoneOutFee, mythicSkill, shopStock, stockOf, gearLevel, restockIn, BAG_MAX, stacksOf, stackKey, isOwned } from './data/items.mjs';
import { SKILLS } from './data/skills.mjs';
import { mayHold } from './data/elements.mjs';
import { standing, homesWords, richIn, onlyIn, GOODS, landName, isLand, ISLE_GOODS, SALTWOOD } from './data/goods.mjs';
import { hotSlotHtml } from './hotbar.js';
import { HOT_SLOTS } from './data/hotbar.mjs';
import { descHtml } from './skillsui.js';
import { codeFor, keyName, keyOrName, withKeys } from './data/controls.mjs';
import { subOf, LADDERS, MERGES, MERGE_COUNT, mergesWith, ladderName } from './data/merges.mjs';
import { money, MINT } from './data/money.mjs';
import { withQuality, qualityName, qualityOf, makeOf, inlayOf, clarity } from './data/forging.mjs';
import { attributes } from './data/forgeprint.mjs';
import { DAY_TEXT } from './data/clock.mjs';
import { fillIcons } from './characters/icons.js';
import { ITEM_GROUPS, ITEM_RANKS, ITEM_TYPES, STONE_RANKS, itemInfo, itemMatches, emptyItemFilter } from './data/itemfilter.mjs';

import { esc } from './esc.mjs';
import { GADGETS, readyIn } from './data/gadgets.mjs';
const keyOf = (e) => e.uid || e.id;
// An item picture: the rendered model fills in later (see icons.js); the emoji shows until then
const pic = (id, plus = 0, cls = 'bag-icon') => `<img class="item-pic" data-icon="${id}" data-plus="${plus}" alt=""><span class="${cls}">${ITEMS[id]?.icon || '?'}</span>`;
// monster gear goes by another name while its wearer is in humanoid form (set by each window)
let wearerForm = null;
// a weapon its smith named shows its own name first: "Dawnfang, Fine Iron Sword +2"
const nameOf = (e) => `${e.nm ? `${e.nm}, ` : ''}${ITEMS[e.id] ? qualityName(evolvedName({ ...ITEMS[e.id], name: formName(ITEMS[e.id], wearerForm) }, e.plus || 0), e.q) : e.id}${e.plus ? ` +${e.plus}` : ''}`;
// A weapon's rank as a coloured tag
const rankTag = (it, plus = 0) => { const r = RANKS[rankOf(it, plus)]; return `<span class="rank-tag" style="--rank:${r.color}">${r.name}</span>`; };

// ---------- searching the Bag and the Shop ----------
// A filter bar over the items: the kind of item, its rank (Basic to Mythic, or the F to SSS of the
// skill in a Skill Stone), its type for weapons and armour, a name, and in the Shop only what you
// can afford. Each window keeps its own filter while the game is open (data/itemfilter.mjs).
const ifilt = { bag: emptyItemFilter(), shop: { ...emptyItemFilter(), afford: false } };
function itemFilterHtml(which, ids) {
  const f = ifilt[which];
  const have = new Set(ids.map((id) => itemInfo(id)?.group));
  if (f.group !== 'all' && !have.has(f.group)) { f.group = 'all'; f.sub = 'all'; }
  const ranks = new Set(ids.map((id) => itemInfo(id)?.rank)), stones = new Set(ids.map((id) => itemInfo(id)?.skillRank).filter(Boolean));
  const opt = (v, label) => `<option value="${esc(v)}"${String(f.rank) === String(v) ? ' selected' : ''}>${esc(label)}</option>`;
  const chip = (id, label) => `<button type="button" class="sk-chip${f.group === id ? ' on' : ''}" data-if-group="${id}">${label}</button>`;
  const types = ITEM_TYPES[f.group];
  const busy = f.q || f.group !== 'all' || f.rank !== 'all' || f.sub !== 'all' || f.min !== '' || f.max !== '' || f.afford;
  return `<div class="sk-filter item-filter" role="search" data-if="${which}">
    <div class="if-search">
      <input type="search" data-if-q placeholder="Search items by name" value="${esc(f.q)}" aria-label="Search items by name" autocomplete="off" spellcheck="false">
      <button type="button" data-if-clear${busy ? '' : ' disabled'}>Clear all</button>
    </div>
    <div class="sk-chips">${chip('all', 'All')}${ITEM_GROUPS.filter((g) => have.has(g.id)).map((g) => chip(g.id, `${g.icon} ${esc(g.name)}`)).join('')}</div>
    <div class="sk-filter-row">
      <label class="if-pick${f.rank !== 'all' ? ' on' : ''}"><span>Rank</span><select data-if-rank>${opt('all', 'Any')}${ITEM_RANKS.filter((r) => ranks.has(Number(r.id))).map((r) => opt(r.id, r.name)).join('')}${stones.size ? `<optgroup label="Skill Stones">${STONE_RANKS.filter((r) => stones.has(r)).map((r) => opt(`stone:${r}`, `Stone ${r}`)).join('')}</optgroup>` : ''}</select></label>
      ${types ? `<label class="if-pick${f.sub !== 'all' ? ' on' : ''}"><span>Type</span><select data-if-sub><option value="all">Any</option>${Object.values(types).map((t) => `<option${f.sub === t ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>` : ''}
      <span class="if-pick if-lv${f.min !== '' || f.max !== '' ? ' on' : ''}"><span>Level</span><input type="number" data-if-min min="0" placeholder="from" value="${esc(f.min)}" aria-label="From level"><span aria-hidden="true">–</span><input type="number" data-if-max min="0" placeholder="to" value="${esc(f.max)}" aria-label="Up to level"></span>
      ${which === 'shop' ? `<label class="if-afford"><input type="checkbox" data-if-afford${f.afford ? ' checked' : ''}> Only what I can afford</label>` : ''}
    </div>
    <p class="if-count" data-if-count aria-live="polite"></p>
    <p class="bag-hint sk-filter-none" hidden>Nothing matches. Try another kind or rank.</p>
  </div>`;
}
// grey out (Bag) or hide (Shop) what doesn't match; hide a Shop heading with nothing left under it
function applyItemFilter(el, which, coins = Infinity) {
  const f = ifilt[which];
  let rows = 0, shown = 0;
  for (const r of el.querySelectorAll('[data-fid]')) {
    rows++;
    const ok = itemMatches(itemInfo(r.dataset.fid), f) && (!f.afford || r.dataset.fprice == null || Number(r.dataset.fprice) <= coins);
    if (which === 'bag') r.classList.toggle('f-off', !ok); else r.hidden = !ok;
    if (ok) shown++;
  }
  for (const g of el.querySelectorAll('.sys-group')) g.hidden = !g.querySelector('[data-fid]:not([hidden])');
  const none = el.querySelector('.item-filter .sk-filter-none');
  if (none) none.hidden = !rows || shown > 0;
  // "12 of 80 match" while something is picked, or how many there are
  const count = el.querySelector(`[data-if="${which}"] [data-if-count]`);
  if (count) count.textContent = shown < rows ? `${shown} of ${rows} match` : `${rows} ${rows === 1 ? 'item' : 'items'}`;
  for (const b of el.querySelectorAll('[data-if-group]')) b.classList.toggle('on', b.dataset.ifGroup === f.group);
  // a filter in use is lit
  const box = el.querySelector(`[data-if="${which}"]`);
  if (box) {
    box.querySelector('[data-if-rank]')?.parentElement.classList.toggle('on', f.rank !== 'all');
    box.querySelector('[data-if-sub]')?.parentElement.classList.toggle('on', f.sub !== 'all');
    box.querySelector('.if-lv')?.classList.toggle('on', f.min !== '' || f.max !== '');
  }
}
function wireItemFilter(el, which, coins) {
  const box = el.querySelector(`[data-if="${which}"]`);
  if (!box) return;
  const f = ifilt[which];
  // the bar is drawn again when the kind changes (the Type list changes with it) or all is cleared
  const rebuild = (focus) => {
    const ids = [...el.querySelectorAll('[data-fid]')].map((x) => x.dataset.fid);
    box.outerHTML = itemFilterHtml(which, ids);
    wireItemFilter(el, which, coins);
    if (focus) el.querySelector(`[data-if="${which}"] [data-if-q]`)?.focus();
  };
  const busy = () => { box.querySelector('[data-if-clear]').disabled = !(f.q || f.group !== 'all' || f.rank !== 'all' || f.sub !== 'all' || f.min !== '' || f.max !== '' || f.afford); };
  box.addEventListener('click', (e) => {
    if (e.target.closest('[data-if-clear]')) { e.stopPropagation(); Object.assign(f, emptyItemFilter(), which === 'shop' ? { afford: false } : {}); return rebuild(true); }
    const b = e.target.closest('[data-if-group]');
    if (!b) return;
    e.stopPropagation();
    const changed = f.group !== b.dataset.ifGroup;
    f.group = b.dataset.ifGroup;
    if (changed) { f.sub = 'all'; return rebuild(); }
  });
  box.addEventListener('change', (e) => {
    if (e.target.matches('[data-if-rank]')) f.rank = e.target.value;
    if (e.target.matches('[data-if-sub]')) f.sub = e.target.value;
    if (e.target.matches('[data-if-afford]')) f.afford = e.target.checked;
    applyItemFilter(el, which, coins); busy();
  });
  box.addEventListener('input', (e) => {
    const k = e.target.matches('[data-if-q]') ? 'q' : e.target.matches('[data-if-min]') ? 'min' : e.target.matches('[data-if-max]') ? 'max' : null;
    if (!k) return;
    f[k] = e.target.value;
    applyItemFilter(el, which, coins); busy();
  });
  // typing a name or a level mustn't move you or open other windows
  for (const t of ['keydown', 'keyup']) box.addEventListener(t, (e) => { if (e.target.matches('input:not([type="checkbox"])')) e.stopPropagation(); });
  applyItemFilter(el, which, coins);
}

// Only a Potion Maker sees the Potion-Maker tab (main.js says which class is playing)
let playingClass = null;
export const setTabsClass = (cls) => { playingClass = cls; };
export function tabsHtml(active) {
  const tab = (id, label, action) => `<button type="button" class="sw-tab" data-open="${id}" aria-pressed="${active === id}">${label}${action ? ` <kbd>${esc(keyName(codeFor(action)))}</kbd>` : ''}</button>`;
  return `<div class="sw-tabs">${tab('status', 'Status', 'status')}${tab('bag', 'Bag', 'bag')}${tab('shop', 'Shop', 'shop')}${tab('quests', 'Quests', 'quests')}${playingClass === 'blacksmith' ? tab('smith', 'Blacksmith') : ''}${playingClass === 'potion_maker' ? tab('potions', 'Medicine Maker') : ''}</div>`;
}
// "Weapon › Sword", "Armour › Helmet": what an item can be merged with
const catTag = (it) => { const k = categoryOf(it); return `<span class="cat-tag">${k.cat}${k.sub ? ` › ${k.sub}` : ''}</span>`; };

// `q` is how well a piece was forged and `w` the make it was given (see data/forging.mjs): they
// change its numbers for good. `by` is the Blacksmith who made it, `inl` its inlay.
const forgedTag = (q, w, by, inl) => { const k = qualityOf(q), pct = Math.round((k.mult - 1) * 100), m = makeOf(w); return `${q ? `<br><span style="color:${k.color}">⚒ ${k.name} forging: ${pct > 0 ? '+' : '−'}${Math.abs(pct)}% strength</span>` : ''}${w ? `<br>⚒ ${m.name} make: ${m.text}` : ''}${inlayOf(inl) ? `<br><span class="inlay-${inl}">◈ ${inlayOf(inl).name} inlay: ${inlayOf(inl).text}</span>` : ''}${by ? `<br><span class="faint">Forged by ${esc(by)}</span>` : ''}`; };
function describe(it, plus = 0, q = 0, w = 0, by = null, inl = null) {
  if (isGear(it)) return `${catTag(it)} ${describeGear(it, plus, q, w, inl)}${forgedTag(q, w, by, inl)}${it.artifact ? `<br><span class="gear-myth">✦ Artifact: the only one in the world · ${giftText(it)}</span>` : ''}${it.beast ? `<br><span class="faint">Monster gear · in humanoid form: ${esc(it.human || it.name)}</span>` : ''}`;
  return describeGear(it, plus);
}
function describeGear(it, plus = 0, q = 0, w = 0, inl = null) {
  if (it.kind === 'weapon') {
    const fx = effectText(it, plus);
    const next = [3, 6, 9].find((n) => n > plus);
    return `${rankTag(it, plus)} ${it.magic ? 'EATK' : 'ATK'} +${withQuality(upgraded(Math.round(it.power * makeOf(w).power * (inlayOf(inl)?.power || 1)), plus), q)} · ${Math.round(it.speed * makeOf(w).speed * 100) / 100}s per swing · ${reachText(it)}${it.chop >= 4 ? ' · fells even great trees' : it.chop >= 3 ? ' · fells big trees' : it.chop >= 1.5 ? ' · chops young trees fast' : ''}${fx ? `<br>${fx}` : ''}${next && !it.artifact ? `<br><span class="faint">Evolves at +${next}</span>` : ''}${it.artifact ? '' : `<br>⚔ Needs level <b>${gearLevel(it, plus)}</b> to buy or wield`}`;
  }
  if (it.chest) return `🗄️ Storage chest · ${it.chest} spaces · set it down on a floor or foundation on your own land`;
  if (it.kind === 'gadget') { const g = GADGETS[it.gadget]; return `🔧 Gadget${g.mark ? ` · Mk ${'I'.repeat(g.mark)}` : ''} · ${g.used ? 'used up when used' : `kept, rests ${g.cd >= 60 ? `${g.cd / 60} min` : `${g.cd} s`} after use`}<br>Needs level <b>${g.level}</b> to buy or use`; }
  if (it.kind === 'furniture') return '🏠 Furniture for a home';
  if (it.kind === 'upgrade') return `🎒 +${it.bagSlots} bag slots for good (used up as you buy it)`;
  if (it.kind === 'seed') return `🌱 Plants one bed (${keyOrName('use_farm')} by an empty bed)`;
  if (it.kind === 'mount') return `${MOUNTS[it.mount]?.beast ? '🐉 Yours to fly' : '🦄 Yours to ride'} · ${MOUNTS[it.mount]?.about || ''}`;
  if (it.kind === 'livestock') return '🌸 Yours to keep on your own Farm land';
  if (it.kind === 'boat') return `⛵ Yours to sail · up to ${Math.round(BOATS[it.boat].full * 3.6)} km/h near land, ${Math.round(BOATS[it.boat].sea * 3.6)} km/h on the open sea · needs water ${BOATS[it.boat].draft} m deep`;
  if (it.kind === 'egg') return '🥚 Set it down to hatch it (it needs the right place, and turning now and then)';
  if (it.kind === 'pet') return '🐣 Follows you everywhere, and grows up into a beast you can fly';
  if (it.kind === 'stone') return `💠 Skill Stone · set it into Refined or better gear`;
  if (it.kind === 'coating') return `${EFFECTS[it.coat].icon} Coats a weapon for ${it.hits} hits (Blacksmith)`;
  if (it.kind === 'armour') return `${rankTag(it, plus)} ${SLOTS.find(([s]) => s === it.slot)[1]} · DEF +${withQuality(upgraded(it.def || 0, plus), q)}${it.mdef ? ` · EDEF +${withQuality(upgraded(it.mdef, plus), q)}` : ''}${it.artifact || it.fashion ? '' : `<br>🛡 Needs level <b>${gearLevel(it, plus)}</b> to buy or wear`}`;
  if (it.kind === 'food') return [it.tank && `${it.tank.n >= 100 ? 'Fills' : `+${it.tank.n} to`} the ${it.tank.el} cell of your Element Tank`, it.heal && (it.heal > 999 ? 'Fills HP' : `Restores ${it.heal} HP`), it.sp && (it.sp > 999 ? 'Fills GP' : `Restores ${it.sp} GP`), it.boost && `+${it.boost.sp} max GP for ${it.boost.minutes} min`,
    it.buff && (it.buff.stat === 'breath' ? `Breathe under water for ${it.buff.minutes} min` : `+${it.buff.pct}% ${it.buff.stat === 'speed' ? 'speed' : it.buff.stat.toUpperCase()} for ${it.buff.minutes} min`), it.rest && (it.rest >= 100 ? 'Clears Fatigue' : `-${it.rest} Fatigue`)].filter(Boolean).join(' · ');
  if (it.id === 'torch') return `Hold it in the dark caves (${keyOrName('torch')}), or stand it in the ground; it keeps monsters away`;
  if (it.rank != null) return `${rankTag(it)} Mined in the caves`;
  if (it.id === 'tent') return 'Sleep anywhere and clear your Fatigue';
  return 'Material';
}

// Gear in the Bag and the item pop-up: its kind and rank as tags, then its numbers as rows (Attack,
// Swing, Reach... or Slot, DEF, MDEF), then the notes (what it does on a hit, forging, when it evolves)
function gearInfoHtml(it, plus = 0, q = 0, w = 0, by = null, inl = null, e = null) {
  const rows = it.artifact || it.fashion ? [] : [['Needs', `Level ${gearLevel(it, plus)}`]];
  if (it.kind === 'weapon') {
    const reach = reachText(it).split(' · ');
    rows.push([it.magic ? 'EATK' : 'ATK', `+${withQuality(upgraded(Math.round(it.power * makeOf(w).power * (inlayOf(inl)?.power || 1)), plus), q)}`],
      ['Swing', `${Math.round(it.speed * makeOf(w).speed * 100) / 100}s`],
      [reach[0].startsWith('Reach') ? 'Reach' : 'Range', esc(reach[0].replace(/^Reach /, '').replace(/^Shoots arrows up to /, ''))]);
    if (it.chop >= 1.5) rows.push(['Chops', it.chop >= 4 ? 'even great trees' : it.chop >= 3 ? 'big trees' : 'young trees fast']);
  } else if (it.kind === 'armour') {
    rows.unshift(['Slot', SLOTS.find(([sl]) => sl === it.slot)[1]]);
    rows.push(['DEF', `+${withQuality(upgraded(it.def || 0, plus), q)}`]);
    if (it.mdef) rows.push(['EDEF', `+${withQuality(upgraded(it.mdef, plus), q)}`]);
  }
  const next = it.kind === 'weapon' && !it.artifact ? [3, 6, 9].find((n) => n > plus) : null;
  const swing = it.kind === 'weapon' ? reachText(it).split(' · ').slice(1).join(' · ') : '';
  const notes = [swing && esc(swing[0].toUpperCase() + swing.slice(1)), it.kind === 'weapon' && effectText(it, plus), ...forgedTag(q, w, by, inl).split('<br>'),
    it.artifact && `<span class="gear-myth">✦ Artifact: the only one in the world · ${giftText(it)}</span>`,
    it.beast && `<span class="faint">Monster gear · in humanoid form: ${esc(it.human || it.name)}</span>`,
    next && `<span class="faint">Evolves at +${next}</span>`].filter(Boolean);
  return `<div class="gear-tags">${catTag(it)}${rankTag(it, plus)}</div>
    ${rows.length ? `<dl class="gear-stats">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>` : ''}
    ${it.artifact || it.fashion ? '' : pieceCard(it, e)}
    ${notes.length ? `<ul class="gear-notes">${notes.map((x) => `<li>${x}</li>`).join('')}</ul>` : ''}`;
}
// A piece's own make-up (data/forgeprint.mjs): its condition, and for a forged one the blade, metal,
// hammer and the attributes that came of the work, each with why
function pieceCard(it, e) {
  const a = attributes(it, e);
  const pct = (v) => `${v >= 1 ? '+' : '−'}${Math.abs(Math.round((v - 1) * 100))}%`;
  const rows = [['Condition', `<span style="color:${a.state.color}">${a.state.name}</span> · ${a.dur} / ${a.maxDur}`]];
  if (a.print) {
    if (a.profile) rows.push(['Blade', esc(a.profile)]);
    rows.push(['Metal', esc(a.metal)], ['Hammer', esc(a.hammer)]);
    if (it.kind === 'weapon') rows.push(['Sharpness', `${a.sharp} / 100`], ['Balance', `${a.balance} / 100`]);
    rows.push(['Weight', `${a.kg} kg`], ['Toughness', `${a.tough} / 100`]);
    if (it.kind === 'weapon' && Math.abs(a.power / a.state.power - 1) >= 0.005) rows.push(['Edge & heft', `${pct(a.power / a.state.power)} on every hit`]);
    if (it.kind === 'weapon' && Math.abs(a.speed - 1) >= 0.005) rows.push(['Swing', `${a.speed < 1 ? 'quicker' : 'slower'} by ${Math.abs(Math.round((a.speed - 1) * 100))}%`]);
  } else rows.push(['Weight', `${a.kg} kg`], ['Toughness', `${a.tough} / 100`]);
  const why = [...a.why.map(([k, v]) => `<b>${esc(k)}:</b> ${esc(v)}`), a.print?.v === 0 && 'Forged before forge prints: its look was given to it later', a.state.id === 'worn' && 'Badly worn: hits softer until it is mended at a forge', a.state.id === 'broken' && 'Broken: useless until it is mended at a forge'].filter(Boolean);
  return `<dl class="gear-stats piece-card">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>${why.length ? `<ul class="gear-notes">${why.map((x) => `<li>${x}</li>`).join('')}</ul>` : ''}`;
}
// what an item is and does, for the Bag and the pop-up: rows for gear, one line for the rest
const markLine = (e) => (LEGEND[e?.mk] ? `<br><span class="legend-mark">✪ Bears the mark of ${esc(LEGEND[e.mk].name)}, a Living Legend: worth ${Math.round((MARK_WORTH - 1) * 100)}% more when sold</span>` : '');
const infoBlock = (it, e, more = '') => (more = markLine(e) + more, isGear(it)
  ? `${gearInfoHtml(it, e?.plus || 0, e?.q, e?.w, e?.by, e?.inl, e)}${more ? `<p class="bag-stat">${more.replace(/^<br>/, '')}</p>` : ''}`
  : `<p class="bag-stat">${describe(it, e?.plus || 0, e?.q, e?.w, e?.by, e?.inl)}${more}</p>`);

// Mending at a forge: every worn piece in the bag, what it costs (a Blacksmith mends their own with a
// piece of its metal and a bundle of Firewood; anyone else pays the smith) and what it does to it
function mendHtml(game) {
  const worn = game.character.inventory.map((e) => ({ e, k: game.repairCost(keyOf(e)) })).filter(({ k }) => k && k.a.dur < k.a.maxDur);
  if (!worn.length) return '';
  return `<h3 class="sys-sub">Mend <small>worn and broken pieces; every mend takes a little off a piece's best, never below 70%</small></h3>${worn.map(({ e, k }) => `<div class="sys-row">
    <span class="sys-name" data-info-entry="${keyOf(e)}"><b>${esc(nameOf(e))}</b><small><span style="color:${k.a.state.color}">${k.a.state.name}</span> · ${k.a.dur} / ${k.a.maxDur}${k.a.rep ? ` · mended ${k.a.rep}×` : ''}</small></span>
    <button type="button" class="sys-button" data-mend="${keyOf(e)}">${k.own ? `Mend it yourself · 1 ${esc(ITEMS[k.metal]?.name || 'metal')} + 1 Firewood` : `Mend · ${money(k.coins)}`}</button></div>`).join('')}`;
}

// The pop-up an item opens when you touch it in a shop, at the Blacksmith or on a display stand:
// its picture, what it is, and everything it does. `e` is a bag entry (or what's on a stand), if any.
export function itemInfoHtml(id, e = null, { extra = '', form = null } = {}) {
  const it = ITEMS[id];
  if (!it) return '';
  wearerForm = form;
  const plus = e?.plus || 0;
  const name = e ? nameOf(e) : formName(it, form);
  const myth = isGear(it) ? mythicSkill(it, plus) : null;
  const skills = (e?.skills || []).map((k) => SKILLS[k]).filter(Boolean);
  const stone = it.kind === 'stone' ? SKILLS[it.skill] : null;
  return `<div class="item-pop-box" role="dialog" aria-label="${esc(name)}">
      <button type="button" class="sw-close" data-pop-close aria-label="Close">×</button>
      <div class="bag-detail"${isGear(it) || it.rank != null ? ` style="--rank:${RANKS[rankOf(it, plus)].color}"` : ''}><span class="bag-big">${pic(id, plus, '')}</span><div>
        <h3>${esc(name)}</h3>
        <p>${esc(withKeys(it.text))}</p>
        ${infoBlock(it, e, e?.coat ? `<br>${EFFECTS[e.coat.id].icon} Coated with ${EFFECTS[e.coat.id].name}: ${e.coat.hits} hits left` : '')}
        ${stone ? `<p class="bag-stat gear-skill">${stone.icon} <b>${esc(stone.name)}</b> · ${esc(stone.text)}${descHtml(stone.desc)}</p>` : ''}
        ${myth ? `<p class="gear-myth">🌟 <b>${esc(myth.name)}</b> · ${esc(myth.text)}</p>` : ''}
        ${skills.length ? `<p class="bag-stat"><b>Skills set in it:</b> ${skills.map((k) => `${k.icon} ${esc(k.name)}`).join(', ')}</p>` : ''}
        ${isGear(it) && !myth && gearSkillSlots(it, plus) ? `<p class="bag-hint">Holds up to ${gearSkillSlots(it, plus)} skills from Skill Stones.</p>` : ''}
        ${it.artifact ? '' : `<p class="bag-hint">Price in the shop: ${money(it.price)}</p>`}
        ${extra}
      </div></div>
    </div>`;
}

// The skills set into a piece of gear (from Skill Stones), and the Mythic weapon's own skill
function gearSkillsHtml(game, e, it) {
  const slots = gearSkillSlots(it, e.plus || 0);
  const myth = mythicSkill(it, e.plus || 0);
  const own = myth ? `<p class="gear-myth">🌟 <b>${esc(myth.name)}</b> · ${esc(myth.text)} Use it with ${esc(keyName(codeFor('mythic')))} while it's in your hand.</p>` : '';
  if (!slots) return `${own}<p class="bag-hint">Rare or better gear can hold skills from Skill Stones.</p>`;
  const set = e.skills || [];
  // each skill shows what it does, with its longer description a tap away (like the Skills window)
  const about = (sk) => `<span class="gear-skill-text">${esc(sk.text)}</span>${descHtml(sk.desc)}`;
  // one row per slot: the skill set in it (with Take out), or an empty slot waiting for a stone
  // (your stones show just their names: a tap on one opens what it does)
  const row = (sk, button, fold = false) => `<li class="gear-skill gs-row"><span class="gs-icon">${sk.icon}</span><div class="gs-body">${fold ? `<details class="gs-fold"><summary><b>${esc(sk.name)}</b></summary><span class="gear-skill-text">${esc(sk.text)}</span>${sk.desc ? `<span class="sk-desc">${esc(sk.desc)}</span>` : ''}</details>` : `<b>${esc(sk.name)}</b>${about(sk)}`}</div>${button}</li>`;
  const rows = set.map((id) => { const fee = stoneOutFee(it, e.plus || 0, id); return row(SKILLS[id], `<button type="button" class="gold-button small ghost gs-out" data-take-stone="${e.uid}|${id}" title="Taking it out costs ${money(fee)}"${game.character.coins < fee ? ' disabled' : ''}>Take out<small>${money(fee)}</small></button>`); }).join('')
    + (slots > set.length ? `<li class="gs-empty">${'<span class="gs-pip">◇</span>'.repeat(slots - set.length)}<span>${slots - set.length} empty slot${slots - set.length > 1 ? 's' : ''}</span></li>` : '');
  // (only stones of your element, or of none: the others can be sold or traded)
  const stones = set.length >= slots ? [] : game.character.inventory.filter((x) => ITEMS[x.id]?.kind === 'stone' && !set.includes(ITEMS[x.id].skill) && mayHold(game.character, ITEMS[x.id].skill, SKILLS[ITEMS[x.id].skill].el));
  const add = stones.map((x) => row(SKILLS[ITEMS[x.id].skill], `<button type="button" class="gold-button small" data-set-stone="${e.uid}|${x.id}">Set in</button>`, true)).join('');
  return `${own}<div class="gear-skills"><h4>Skills <span>${set.length} of ${slots}</span></h4><ul class="gs-list">${rows}</ul>
    ${add ? `<h5>Your Skill Stones</h5><ul class="gs-list">${add}</ul>` : set.length ? '' : '<p class="bag-hint">Skill Stones drop from monsters now and then.</p>'}
    <p class="bag-hint">Use these skills while you wear it: put them on a key in the Skills window. Once set in, a skill stays: taking its stone out costs coins, more for better gear and higher-ranked skills.</p></div>`;
}

// one bag space: a thing, or a stack of the same thing ("2x")
function slotButton({ e, n }, game, chosen) {
  const it = ITEMS[e.id] || { name: e.id, icon: '?' };
  const on = game.isEquipped(e);
  const ranked = it.kind === 'weapon' && rankOf(it, e.plus || 0) > 0;
  return `<button type="button" class="bag-slot${on ? ' equipped' : ''}${ranked ? ' ranked' : ''}"${ranked ? ` style="--rank:${RANKS[rankOf(it, e.plus || 0)].color}"` : ''} data-item="${keyOf(e)}" data-fid="${esc(e.id)}" aria-pressed="${chosen === stackKey(e)}" title="${esc(nameOf(e))}${n > 1 ? ` (${n})` : ''}">
    ${pic(e.id, e.plus)}${n > 1 ? `<span class="bag-n">${n}x</span>` : ''}${e.plus ? `<span class="bag-plus">+${e.plus}</span>` : ''}${on ? '<span class="bag-eq">E</span>' : ''}</button>`;
}

// `selected` is the key (gear id or item id) of the item whose details are shown.
// The 3D character is drawn by the caller into the element marked data-preview.
export function renderBag(el, game, selected, held = null) {
  wearerForm = game.character.form;
  const c = game.character;
  // worn gear sits in its slot under your character, not in the bag; the same things share one space
  // and what is on the hotbar shows only there (taken off it, it comes back into the bag)
  const onHot = game.hotStacks();
  // (horses, dragons, farm animals and boats are not kept here: see the Pets, mounts & ships window)
  const loose = c.inventory.filter((e) => !game.isEquipped(e) && !onHot.has(stackKey(e)) && !isOwned(e.id));
  const owned = c.inventory.filter((e) => isOwned(e.id)).reduce((n, e) => n + (e.n || 1), 0);
  const stacks = stacksOf(loose);
  const picked = selected && game.entry(selected);
  const chosen = picked && !game.isEquipped(picked) ? stackKey(picked) : null;
  const slots = [];
  for (let i = 0; i < game.bagSlots; i++) slots.push(stacks[i] ? slotButton(stacks[i], game, chosen) : '<div class="bag-slot empty"></div>');
  const gear = SLOTS.map(([slot, label]) => {
    const g = game.gearIn(slot);
    return g
      ? `<button type="button" class="gear-slot filled" data-item="${keyOf(g.entry)}" data-slot="${slot}" title="${esc(nameOf(g.entry))}"><span class="gear-pic">${pic(g.entry.id, g.plus)}</span><small>${label}</small>${g.plus ? `<span class="bag-plus">+${g.plus}</span>` : ''}</button>`
      : `<div class="gear-slot" data-slot="${slot}"><span class="bag-icon faint">${slot === 'weapon' ? '👊' : '·'}</span><small>${label}</small></div>`;
  });
  const e = picked;
  const sel = e && ITEMS[e.id];
  // how many of it you have: a pile's count, or the pieces in a stack of plain gear
  const many = chosen ? stacks.find((x) => x.key === chosen)?.n || 1 : e?.n || 1;
  let details = '<p class="bag-hint">Choose an item to see what it does. Weapons and armour can be put on from here.</p>';
  if (sel) {
    const actions = [];
    const need = gearLevel(sel, e.plus || 0), low = !game.isEquipped(e) && game.character.level < need;
    if (isGear(sel)) actions.push(`<button type="button" class="gold-button small" data-equip="${keyOf(e)}"${low ? ' disabled' : ''}>${game.isEquipped(e) ? 'Take off' : low ? `Needs level ${need}` : 'Equip'}</button>`);
    if (e.id === 'torch') actions.push(`<button type="button" class="gold-button small" data-hold-torch>Hold / put out (T at night)</button>`, `<button type="button" class="gold-button small" data-torch>Place here (T by day)</button>`);
    if (sel.chest) actions.push(`<button type="button" class="gold-button small" data-chest-place="${e.id}">Set it down here (on a floor of your own land)</button>`);
    if (e.id === 'tent') actions.push(`<button type="button" class="gold-button small" data-tent>Pitch here${codeFor('tent') ? ` (${esc(keyName(codeFor('tent')))})` : ''}</button>`);
    if (e.id === 'shovel') actions.push(`<button type="button" class="gold-button small" data-dig>Dig a test pit here (for oil)</button>`);
    if (e.id === 'firewood') actions.push(`<button type="button" class="gold-button small" data-campfire>Light a campfire here</button>`);
    if (sel.kind === 'seed') actions.push(`<button type="button" class="gold-button small" data-plant="${e.id}">Plant in the bed beside you</button>`);
    if (sel.kind === 'egg') actions.push(`<button type="button" class="gold-button small" data-egg="${e.id}">Set it down here to hatch it</button>`);
    if (e.id === 'phoenix_feather') actions.push(`<button type="button" class="gold-button small" data-feather>Use on the fallen beside you</button>`);
    if (sel.kind === 'food') actions.push(`<button type="button" class="gold-button small" data-use="${keyOf(e)}">Use</button>`);
    // gear and gadgets (data/gadgets.mjs): used from here or from the hotbar
    if (sel.kind === 'gadget') {
      const g = GADGETS[sel.gadget], wait = readyIn(game.character, sel.gadget), lowG = game.character.level < g.level;
      actions.push(`<button type="button" class="gold-button small" data-gadget="${keyOf(e)}"${wait || lowG ? ' disabled' : ''}>${lowG ? `Needs level ${g.level}` : wait ? `Resting: ready in ${Math.ceil(wait / 1000)} s` : g.kind === 'reboot' ? 'Wake a friend…' : 'Use'}</button>`);
    }
    // horse and animal food (vegetables, apples, hay, grain): held out in your hand to feed them
    if (sel.feed) actions.push(`<button type="button" class="gold-button small" data-hold-food="${e.id}">${held === e.id ? 'Put it back in the bag' : 'Hold in hand (to charge creatures)'}</button>`);
    if (sel.kind === 'gift') actions.push(`<button type="button" class="gold-button small" data-open-gift="${keyOf(e)}">🎁 Open the gift</button>`);
    else if (!sel.artifact) actions.push(`<button type="button" class="gold-button small ghost" data-drop="${keyOf(e)}">${many > 1 ? 'Drop one' : 'Drop on the ground'}</button>`, ...(many > 1 ? [`<button type="button" class="gold-button small ghost" data-drop-all="${e.uid ? chosen : keyOf(e)}">Drop all ${many}</button>`] : []));
    details = `<div class="bag-detail"${isGear(sel) || sel.rank != null ? ` style="--rank:${RANKS[rankOf(sel, e.plus || 0)].color}"` : ''}><span class="bag-big">${pic(e.id, e.plus, '')}</span><div class="bag-detail-main"><h3>${esc(nameOf(e))}${many > 1 ? ` <span class="bag-many">${many}x</span>` : ''}</h3><p>${esc(withKeys(sel.text))}</p>${infoBlock(sel, e, `${e.coat ? `<br>${EFFECTS[e.coat.id].icon} Coated with ${EFFECTS[e.coat.id].name}: ${e.coat.hits} hits left` : ''}`)}<div class="bag-actions">${actions.join('')}</div>${isGear(sel) && e.uid ? gearSkillsHtml(game, e, sel) : ''}</div></div>`;
  }
  const crafts = game.recipes.map((r) => {
    const it = ITEMS[r.makes];
    const need = r.needs.map(([id, n]) => `${n} ${ITEMS[id].name}${n > 1 ? 's' : ''}`).join(', ');
    return `<div class="shop-row"><span class="bag-icon">${it.icon}</span><div class="shop-name"><b>${esc(it.name)}</b><small>Needs ${need}</small></div>
      <button type="button" class="gold-button small" data-craft="${r.makes}" ${game.canCraft(r) ? '' : 'disabled'}>Craft</button></div>`;
  }).join('');
  const s = game.stats();
  el.innerHTML = `
    <div class="status-window bag-window" role="dialog" aria-label="Bag">
      <button type="button" class="sw-close" data-close aria-label="Close">×</button>
      ${tabsHtml('bag')}
      <h2>Bag</h2>
      <p class="bag-top"><span>Coins: <b>${money(c.coins)}</b></span><span>HP: <b>${Math.round(c.hp)} / ${s.hp}</b></span><span>GP: <b>${Math.round(c.sp)} / ${s.sp}</b></span>
        <span>ATK <b>${s.atk}</b> · DEF <b>${s.def}</b> · EATK <b>${s.matk}</b> · EDEF <b>${s.mdef}</b></span></p>
      <div class="bag-layout">
        <div class="bag-doll">
          <div class="bag-preview" data-preview aria-label="Your character"></div>
          <div class="gear-slots">${gear.join('')}</div>
        </div>
        <div class="bag-side">
          ${loose.length > 1 ? itemFilterHtml('bag', loose.map((x) => x.id)) : ''}
          <div class="bag-grid">${slots.join('')}</div>
          ${details}
          ${owned ? `<p class="bag-hint">Your animals and boats are not in the bag: <button type="button" class="link-button" data-open="pets">Pets, mounts &amp; ships${codeFor('pets') ? ` (${esc(keyName(codeFor('pets')))})` : ''}</button></p>` : ''}
          <p class="bag-hint bag-hot-hint">Hotbar: drag things here to have them at hand on screen (drag them back into the bag to put them away)</p>
          <div class="bag-hotrow">${Array.from({ length: HOT_SLOTS }, (_, i) => hotSlotHtml(game, i, true)).join('')}</div>
        </div>
      </div>
      <h3 class="bag-sub">Crafting</h3>
      ${crafts}
    </div>`;  wireItemFilter(el, 'bag');
}

// Where a good comes from, beside its price: cheap where it is found, dear (and well paid for) elsewhere
function fromTag(id, land, buying) {
  const st = standing(id, land);
  if (!st) return '';
  const text = st === 'home' ? (buying ? 'From this land: cheap here' : 'Plenty here: shops pay less')
    : buying ? `Brought from ${homesWords(id)}` : `Pays more here · from ${homesWords(id)}`;
  return `<small class="sys-from ${st}">${esc(text)}</small>`;
}
// What the land the shop stands in is rich in, and what it must get from other lands
function goodsHtml(land) {
  if (!isLand(land)) return '';
  const names = (ids) => ids.map((id) => `${ITEMS[id].icon || ''} ${esc(ITEMS[id].name)}`).join(', ');
  const rich = richIn(land).filter((id) => ITEMS[id]), only = onlyIn(land).filter((id) => ITEMS[id]);
  const lack = Object.keys(GOODS).filter((id) => ITEMS[id] && standing(id, land) === 'rare');
  return `<details class="sys-goods"><summary>Goods of ${esc(landName(land))}</summary>
    ${only.length ? `<p><b>Found only here:</b> ${names(only)}</p>` : ''}
    ${rich.length ? `<p><b>Plenty here:</b> ${names(rich)}</p>` : ''}
    ${lack.length ? `<p><b>Never found here:</b> ${names(lack)}. No shop here sells them; bring them from their lands and shops pay well.</p>` : ''}
    <p><b>Found only on islands:</b> ${names([...Object.values(ISLE_GOODS), SALTWOOD].filter((id) => ITEMS[id]))}. No continent has them and no shop sells them; sail out for them, and every shop pays well.</p>
  </details>`;
}

// The smith of a forge market: who they are, their standing, and what they say of the Living Legend
// they know (the way to their workshop, from here)
function smithCard(game, smith) {
  const L = LEGEND[smith.hint], at = game.shopSpot?.(), spot = L && legendSpots().find((l) => l.id === L.id);
  const first = smith.name.split(' ')[0] === 'Old' ? smith.name.split(' ')[1] : smith.name.split(' ')[0];
  const way = spot && at ? `far to the ${wayTo(at.x, at.z, spot.x, spot.z)}, about ${Math.round(Math.hypot(spot.x - at.x, spot.z - at.z) / 1000)} km from here` : '';
  const rumour = L ? `Ask ${esc(first)} about the great smiths and you hear of <b>${esc(L.name)}</b>, a Living Legend who still works at ${esc(L.shop)}, high in the mountains of ${esc(regionName(L.region).replace(/^The /, 'the '))}${way ? `, ${way}` : ''}. ${game.metLegend(L.id) ? 'You have met them: the workshop is on your map.' : '"Go and see, if your legs are good."'}` : '';
  return `<div class="smith-card"><p class="smith-who">⚒ <b>${esc(smith.name)}</b> <span class="smith-standing">${esc(STANDINGS[smith.standing].name)}</span></p>
    <p class="sys-hint">${esc(smith.text)}</p>${rumour ? `<p class="sys-hint smith-rumour">${rumour}</p>` : ''}</div>`;
}

// The shop, styled like a Solo Leveling system window. It only shows what your level can buy;
// more appears as you level up.
export function renderShop(el, game, message = '', market = null) {
  wearerForm = game.character.form;
  const c = game.character;
  const mk = market && MARKETS[market];
  const smith = mk ? game.smithHere(market) : null; // (a forge's own smith: data/smiths.mjs)
  // a spawn-point market sells its own speciality stock (and unlocks it a few levels early)
  const list = shopFor(c), dark = !mk && c.side === 'monster';
  // the Shop's stock is each player's own and changes every 30 minutes: everyday things are always
  // there, gear is picked for your level (a few pieces just above it show, locked)
  const land = game.landOf(market);
  const open = mk ? marketStock(market, c.level, land, stockOf(c)).map((id) => [id, 0]) : shopStock(c);
  const full = game.bagSlots >= BAG_MAX;
  const next = mk ? Infinity : list.filter(([, lvl]) => c.level < lvl).reduce((m, [, lvl]) => Math.min(m, lvl), Infinity);
  // (things animals eat have their own group, as feed, whatever their kind)
  const group = (title, kind) => {
    const cards = open.filter(([id]) => (kind === 'feed' ? !!ITEMS[id].feed : ITEMS[id].kind === kind && !ITEMS[id].feed)).map(([id, lvl]) => {
      const it = ITEMS[id];
      const price = game.priceOf(id, mk ? market : null);
      const poor = c.coins < price, maxed = it.bagSlots && full, locked = c.level < (isGear(it) ? gearLevel(it) : lvl);
      return `<div class="sys-card sys-item${poor || maxed || locked ? ' poor' : ''}" data-info="${id}" data-fid="${id}" data-fprice="${price}" title="Touch to see what it does">
        <div class="sys-pic">${pic(id, 0, 'sys-emoji')}</div>
        <div class="sys-side"><b>${esc(formName(it, c.form))}</b>${isGear(it) && !it.fashion ? `<small class="sys-lv">${rankTag(it)} Lv ${gearLevel(it)}</small>` : ''}<span class="sys-price">${money(price)}</span>${fromTag(id, land, true)}
        <button type="button" class="sys-button" data-buy="${id}"${locked ? ' disabled' : ''}>${locked ? `Needs level ${isGear(it) ? gearLevel(it) : lvl}` : maxed ? 'Bag is as big as it gets' : poor ? 'Not enough' : 'Buy'}</button></div></div>`;
    }).join('');
    return cards ? foldHtml(title, `<div class="sys-grid">${cards}</div>`) : '';
  };
  const sellable = c.inventory.filter((e) => !game.isEquipped(e) && !ITEMS[e.id]?.bound);
  // pieces of gear that are all the same (no upgrades or skills in them) share one row, as in the bag,
  // so two War Axes read "You have 2" and not as the same axe listed twice
  const rows = stacksOf(sellable);
  // each thing you can sell is a card like the ones you buy from: its picture in a frame of its rank's
  // colour, how many you have, what the shop pays for one, and Sell one / Sell all lined up underneath
  const sellCards = rows.map(({ e, n, key: all }) => {
    const it = ITEMS[e.id] || {}, each = game.sellPrice(e, market);
    const rank = RANKS[rankOf(it, e.plus || 0)], { cat, sub } = categoryOf(it);
    return `<div class="sys-card sell-card" style="--rank:${rank.color}" data-info-entry="${keyOf(e)}" data-fid="${esc(e.id)}" data-sort-name="${esc(nameOf(e).toLowerCase())}" data-sort-type="${SELL_TYPES.indexOf(cat)}" data-sort-value="${each * n}" title="Touch to see what it does">
      <div class="sell-pic">${pic(e.id, e.plus, 'sys-emoji')}${n > 1 ? `<span class="sell-n">×${n}</span>` : ''}</div>
      <div class="sell-info"><b>${esc(nameOf(e))}</b><small class="sell-kind"><span class="sell-rank">${rank.name}</span> · ${esc(sub || cat)}</small>
        <span class="sell-each"><span class="sys-price">${money(each)}</span>${n > 1 ? ' <small>each</small>' : ''}</span>${fromTag(e.id, land, false)}</div>
      <div class="sell-btns"><button type="button" class="sys-button ghost" data-sell="${keyOf(e)}">Sell one</button>${n > 1 ? `<button type="button" class="sys-button" data-sell-all="${all}">Sell all · ${money(each * n)}</button>` : ''}</div></div>`;
  });
  const sell = rows.length ? `<div class="sell-sort" data-sell-sorts><span>Sort</span>${SELL_SORTS.map(([k, label]) => `<button type="button" class="sk-chip${sellSort === k ? ' on' : ''}" data-sell-sort="${k}">${label}</button>`).join('')}</div>
    <div class="sell-grid" data-sell-grid>${sellCards.join('')}</div>`
    : '<p class="sys-hint">Nothing to sell yet. Gather wood and berries, or defeat monsters for their drops. Take gear off before selling it.</p>';
  // A market with a forge: its smith makes any piece to order, and a Blacksmith may use the forge
  const forgeHtml = !mk?.forge ? '' : `<div><h3 class="sys-sub">Made to order <small>ask for the piece, the rank and the level you want</small></h3>
    ${c.cls === 'blacksmith' ? '<div class="sys-row"><span class="sys-name"><b>Use the forge yourself</b><small>Smelt steel and forge at the anvil here. Your own hands can make better than Plain.</small></span><button type="button" class="sys-button" data-use-forge>Step up to the anvil</button></div>' : ''}
    ${mendHtml(game)}
    <div data-order-form>${orderHtml(game, market)}</div>
    <p class="sys-hint">${smith ? esc(smith.name.split(' ')[0]) : 'The smith'} works from any design, at any level up to ${ORDER.ahead} above your own, and stops at ${RANKS[game.orderMax(market)].name}${smith?.standing === 'smith' ? ' (a Forgemaster goes up to ' + RANKS[ORDER.maxRank].name + ')' : ''}. A hired smith's work is always Plain: for Fine work or better, find a Blacksmith player.</p></div>`;
  const bad = /\bnot\b|\bneed|bag is full|sold out|as big as/i.test(message);
  el.innerHTML = `
    <div class="system-window${dark ? ' dark-market' : ''}" role="dialog" aria-label="${mk ? esc(smith?.shop || mk.name) : dark ? 'Dark Market' : 'Shop'}">
      <button type="button" class="sys-close" data-close aria-label="Close">×</button>
      ${mk ? '' : tabsHtml('shop')}
      <div class="sys-title"><span class="sys-bang">!</span><h2>${mk ? esc(smith?.shop || mk.name) : dark ? 'Dark Market' : 'Shop'}</h2></div>
      ${smith ? smithCard(game, smith) : ''}
      ${dark ? '<p class="sys-hint">Gear made for monsters: cut for claws, horns, tails and hides. When you take humanoid form it reshapes to fit you.</p>' : ''}
      ${mk ? `<p class="sys-hint">${esc(withKeys(mk.text))}${mk.bot ? ' City shops charge more and pay less than player shops.' : ''}</p>` : ''}
      <p class="sys-top">Coins <b>${money(c.coins)}</b> <span>·</span> Level <b>${c.level}</b> <span>·</span> Bag <b>${game.bagSlots} slots</b>${next < Infinity ? ` <span>·</span> New items at level <b>${next}</b>` : ''}</p>
      ${mk?.bot ? '' : `<p class="sys-hint">The stock changes every 30 minutes (next in <b data-restock>${restockIn()}</b> min) and is your own: gear is picked for your level, so no two players see the same shelves. Everyday things are always here${mk ? '' : ". A few pieces a little above your level show, locked, and a Traveller's Pack only turns up now and then"}.</p>`}
      <p class="sys-msg${bad ? ' bad' : ''}" role="status">${esc(message)}</p>
      <p class="sys-hint">Touch an item to see what it does.</p>
      ${itemFilterHtml('shop', [...open.map(([id]) => id), ...sellable.map((e) => e.id)])}
      ${goodsHtml(land)}
      ${market === 'tavern' ? roomHtml(game) : ''}
      ${market === 'city_potions' ? treatHtml(game) : ''}
      ${forgeHtml}
      ${group('Weapons', 'weapon')}
      ${group(market === 'city_tailor' ? 'Clothes' : 'Armour', 'armour')}
      ${group(mk?.bot && market !== 'city_potions' ? 'Energy cells and cans' : 'Medicine and energy', 'food')}
      ${group('Coatings for weapons', 'coating')}
      ${group('Furniture', 'furniture')}
      ${group('Cells and fuel for your Galemane and creatures', 'feed')}
      ${group('Mounts to ride', 'mount')}
      ${group('Farm creatures to keep', 'livestock')}
      ${group('Seeds', 'seed')}
      ${group('Tools', 'material')}
      ${group('Bag upgrades', 'upgrade')}
      ${foldHtml('Sell', sell, '<small>for less than the shop price</small>', false)}
    </div>`;  wireItemFilter(el, 'shop', c.coins);
  wireSellSort(el);
  wireOrder(el, game, market);
}

// ---------- made to order (a market with a forge) ----------
// What you are asking the smith for just now: the kind of piece, its design, its rank and level,
// and whether you bring the materials. The form shows what that comes to before you pay.
const ask = { kind: 'sword', design: null, rank: null, level: null, parts: false };
export const orderAsk = () => ({ ...ask });
const ORDER_KINDS = [['sword', 'Sword'], ['dagger', 'Dagger'], ['axe', 'Axe'], ['mace', 'Mace'], ['club', 'Club'], ['spear', 'Spear'], ['bow', 'Bow'], ['staff', 'Staff'],
  ['head', 'Helmet'], ['body', 'Body armour'], ['legs', 'Leg armour'], ['feet', 'Boots'], ['shield', 'Shield']];
function orderHtml(game, market) {
  const c = game.character, top = game.orderTop(market), all = game.orderDesigns(market), cap = game.orderMax(market);
  const kinds = ORDER_KINDS.filter(([k]) => all.some((it) => (it.type || it.slot) === k));
  if (!kinds.some(([k]) => k === ask.kind)) ask.kind = kinds[0][0];
  const designs = all.filter((it) => (it.type || it.slot) === ask.kind).sort((a, b) => gearLevel(a) - gearLevel(b) || a.name.localeCompare(b.name));
  if (!designs.some((it) => it.id === ask.design)) ask.design = designs[0].id;
  // the ranks whose levels you may ask for; the form opens on the best one you can use today
  const ranks = RANKS.map((_, r) => r).filter((r) => r > 0 && r <= cap && RANKS[r].levels[0] <= top);
  if (!ranks.includes(ask.rank)) ask.rank = ranks.findLast((r) => RANKS[r].levels[0] <= c.level) ?? ranks[0];
  const lo = RANKS[ask.rank].levels[0], hi = Math.min(RANKS[ask.rank].levels[1], top);
  ask.level = Math.max(lo, Math.min(hi, ask.level ?? c.level));
  const it = ITEMS[madeId(ask.design, ask.rank, ask.level)], cost = orderCost(it, ask.parts);
  const short = cost.needs.filter(([n, k]) => game.count(n) < k), poor = c.coins < cost.coins;
  const opt = (v, label, on) => `<option value="${v}"${on ? ' selected' : ''}>${esc(label)}</option>`;
  const stat = it.kind === 'weapon' ? `${it.magic ? 'EATK' : 'ATK'} +${it.power}` : `DEF +${it.def}${it.mdef ? ` · EDEF +${it.mdef}` : ''}`;
  const fx = it.kind === 'weapon' ? effectText(it) : '';
  return `<div class="order-form">
      <label>Piece <select data-order="kind">${kinds.map(([k, label]) => opt(k, label, k === ask.kind)).join('')}</select></label>
      <label>Design <select data-order="design">${designs.map((d) => opt(d.id, formName(d, c.form), d.id === ask.design)).join('')}</select></label>
      <label>Rank <select data-order="rank">${ranks.map((r) => opt(r, `${RANKS[r].name} (level ${RANKS[r].levels[0]} to ${RANKS[r].levels[1]})`, r === ask.rank)).join('')}</select></label>
      <label>Level <input type="number" data-order="level" min="${lo}" max="${hi}" value="${ask.level}" inputmode="numeric"> <small>${lo} to ${hi}</small></label>
      <label class="order-pay"><input type="checkbox" data-order="parts"${ask.parts ? ' checked' : ''}> I bring the materials (their worth comes off the price)</label>
    </div>
    <div class="sys-row order-quote" style="--rank:${RANKS[ask.rank].color}"><span class="sys-mini">${pic(ask.design)}</span>
      <span class="sys-name"><b>${esc(formName(it, c.form))}</b><small>${rankTag(it)} Needs level ${ask.level}${ask.level > c.level ? ` (you are level ${c.level})` : ''} · ${stat}${fx ? ` · ${fx}` : ''}</small>
        ${cost.needs.length ? `<small>${cost.needs.map(([n, k]) => `${k} ${esc(ITEMS[n].name)} (you have ${game.count(n)})`).join(' · ')}</small>` : ''}</span>
      <span class="sys-price">${money(cost.coins)}</span>
      <button type="button" class="sys-button" data-order-place ${poor || short.length ? 'disabled' : ''}>${short.length ? 'Missing materials' : poor ? 'Not enough' : 'Have it made'}</button></div>`;
}
// changing anything on the form redraws only the form, so the rest of the shop stays where it is
function wireOrder(el, game, market) {
  const box = el.querySelector('[data-order-form]');
  if (!box) return;
  box.addEventListener('change', (e) => {
    const key = e.target.dataset.order;
    if (!key) return;
    ask[key] = key === 'parts' ? e.target.checked : key === 'rank' || key === 'level' ? Math.round(Number(e.target.value)) || 0 : e.target.value;
    if (key === 'rank') ask.level = null;
    box.innerHTML = orderHtml(game, market);
    fillIcons(box);
  });
  // typing a level mustn't move you or open other windows
  for (const t of ['keydown', 'keyup']) box.addEventListener(t, (e) => { if (e.target.matches('input')) e.stopPropagation(); });
}

// Each Shop section folds open and shut with the arrow beside its name; what you shut stays shut
// (kept in this browser) until you open it again
const SHOP_FOLDS = 'ar-shop-folds';
const shutFolds = (() => { try { return new Set(JSON.parse(localStorage.getItem(SHOP_FOLDS) || '[]')); } catch { return new Set(); } })();
function foldHtml(title, body, note = '', group = true) {
  return `<details class="${group ? 'sys-group ' : ''}sys-fold" data-fold="${esc(title)}"${shutFolds.has(title) ? '' : ' open'}>
    <summary class="sys-sub"><span class="sys-fold-arrow" aria-hidden="true"></span>${title}${note ? ` ${note}` : ''}</summary>${body}</details>`;
}
// ('toggle' doesn't bubble, so one capturing listener serves every Shop window)
document.addEventListener('toggle', (e) => {
  const d = e.target;
  if (!d?.matches?.('details.sys-fold')) return;
  if (d.open) shutFolds.delete(d.dataset.fold); else shutFolds.add(d.dataset.fold);
  try { localStorage.setItem(SHOP_FOLDS, JSON.stringify([...shutFolds])); } catch { /* private window: kept only while the game is open */ }
}, true);

// The Sell list's order: A to Z (the default), by type, or most valuable first (the whole stack). Kept in this browser.
const SELL_SORTS = [['name', 'A to Z'], ['type', 'By type'], ['value', 'Most valuable']];
const SELL_TYPES = ['Weapon', 'Armour', 'Medicine', 'Energy', 'Coating', 'Skill Stone', 'Mount', 'Boat', 'Seeds', 'Material'];
const SELL_SORT_KEY = 'ar-sell-sort';
let sellSort = (() => { try { const v = localStorage.getItem(SELL_SORT_KEY); return SELL_SORTS.some(([k]) => k === v) ? v : 'name'; } catch { return 'name'; } })();
function orderSell(grid) {
  const name = (x) => x.dataset.sortName;
  const by = {
    name: (a, b) => name(a).localeCompare(name(b)),
    type: (a, b) => a.dataset.sortType - b.dataset.sortType || name(a).localeCompare(name(b)),
    value: (a, b) => b.dataset.sortValue - a.dataset.sortValue || name(a).localeCompare(name(b)),
  }[sellSort];
  grid.append(...[...grid.children].sort(by));
}
function wireSellSort(el) {
  const bar = el.querySelector('[data-sell-sorts]'), grid = el.querySelector('[data-sell-grid]');
  if (!bar || !grid) return;
  orderSell(grid);
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('[data-sell-sort]');
    if (!b) return;
    e.stopPropagation();
    sellSort = b.dataset.sellSort;
    try { localStorage.setItem(SELL_SORT_KEY, sellSort); } catch { /* kept while the game is open */ }
    for (const x of bar.querySelectorAll('[data-sell-sort]')) x.classList.toggle('on', x === b);
    orderSell(grid);
  });
}

// Broken bones from a bad fall are set and treated here, once a day until they mend
function treatHtml(game) {
  const j = game.injury();
  if (!j) return '';
  return `<h3 class="sys-sub">Treatment</h3>
    <div class="sys-row"><span class="sys-name"><b>${esc(j.name)} · ${j.left} treatment${j.left > 1 ? 's' : ''} left</b><small>${esc(j.effect)} One treatment a day of the realm (${DAY_TEXT}).${j.waitMin ? ` Next treatment in ${j.waitMin} min.` : ''}</small></span>
      ${j.waitMin ? '' : `<button type="button" class="sys-button" data-treat>Treat · ${money(j.price)}</button>`}</div>`;
}

// A tavern room: rent it for a day of the realm, sleep in it to wake rested
function roomHtml(game) {
  const room = game.room();
  const price = game.roomPrice();
  return `<h3 class="sys-sub">Rooms</h3>
    <div class="sys-row"><span class="sys-name"><b>${room ? `Your room: Room ${room.n}, upstairs · ${room.minutes} min left` : 'A room for the day'}</b><small>${room ? 'Go up the stairs to your room and lie on the bed (E) to wake with full HP and GP and no Fatigue.' : `No land or money for a house? Rent a room upstairs for a day of the realm (${DAY_TEXT}). Sleep in its bed to wake fully rested.`}</small></span>
      ${room ? '' : `<button type="button" class="sys-button" data-room="rent">Rent · ${money(price)}</button>`}</div>
    <p class="sys-hint">Cans are filled to order: pay here, find a seat, and the waiter brings yours to you. A fresh can does a little more than one from your bag.</p>`;
}

// Merging: pick a piece, then a second of the same sub-category; the merge book shows what each
// pair makes. Forging needs a forge: `at` is 'own' (the smith's own anvil, which makes the workshop
// pieces too), 'public' (a city or market forge) or null (away from any forge: the list only).
const KIND_SAYS = { same: 'the same piece, stronger', new: 'a new piece', up: 'the stronger piece, +1' };
function mergeBook(game, a) {
  const have = new Set(game.character.inventory.map((e) => e.id));
  const line = (x, y, r) => `<li${have.has(x) && have.has(y) ? ' class="have"' : ''}>${ITEMS[x].icon} ${esc(ITEMS[x].name)} + ${ITEMS[y].icon} ${esc(ITEMS[y].name)} → <b>${esc(ITEMS[r.makes].name)}</b>${r.kind === 'new' ? ' <em class="forged-tag">new</em>' : r.kind === 'same' ? ' +1' : ' +1'}</li>`;
  if (a) {
    const list = mergesWith(a.id).map((r) => line(a.id, r.with, r)).join('');
    return `<details class="merge-book" open><summary>What ${esc(aAn(ITEMS[a.id].name))} merges with <small>(${ladderName(subOf(ITEMS[a.id])).sub})</small></summary><ul>${list}</ul></details>`;
  }
  const byLadder = Object.entries(LADDERS).map(([sub, ids]) => {
    const rows = [];
    for (const [k, r] of MERGES) { const [x, y] = k.split('|'); if (ids.includes(x)) rows.push(line(x, y, r)); }
    const c = ladderName(sub);
    return `<details class="merge-book"><summary>${c.cat} › ${c.sub} <small>(${rows.length})</small></summary><ul>${rows.join('')}</ul></details>`;
  }).join('');
  return `<h3 class="bag-sub">Merge Book <small>(${MERGE_COUNT} merges; gold lines are ones you can make with what you carry)</small></h3>${byLadder}`;
}
export function renderSmith(el, game, pick = [], message = '', { at = null } = {}) {
  const workshop = at === 'own';
  wearerForm = game.character.form;
  const c = game.character;
  const can = game.canMerge();
  const gear = c.inventory.filter((e) => isGear(ITEMS[e.id]));
  const [a, b] = pick.map((k) => game.entry(k));
  const result = a && b ? game.mergePreview(keyOf(a), keyOf(b)) : null;
  const cost = a ? game.mergeCost(keyOf(a), b ? keyOf(b) : null) : null;
  const row = (e) => {
    const it = ITEMS[e.id];
    const which = a && keyOf(a) === keyOf(e) ? 'first' : b && keyOf(b) === keyOf(e) ? 'second' : '';
    const fits = !a || which || subOf(ITEMS[a.id]) === subOf(it);
    return `<button type="button" class="shop-row smith-row${which ? ` ${which}` : ''}" data-pick="${keyOf(e)}" ${fits ? '' : 'disabled'}>
      <span class="smith-pic" data-info-entry="${keyOf(e)}" title="See what it does">${pic(e.id, e.plus)}</span><span class="shop-name"><b>${esc(nameOf(e))}</b><small>${rankTag(it, e.plus)}${game.isEquipped(e) ? ' · equipped' : ''}</small></span>
      <span class="smith-tag">${which === 'first' ? 'Keep' : which === 'second' ? 'Melt in' : ''}</span></button>`;
  };
  const weapons = gear.filter((e) => ITEMS[e.id].kind === 'weapon'), armour = gear.filter((e) => ITEMS[e.id].kind !== 'weapon');
  let summary = '<p class="bag-hint">To merge, pick a piece, then a second of the same sub-category (a sword with a sword, boots with boots) to melt into it. The Merge Book below shows what every pair makes.</p>';
  if (a && b) {
    summary = result == null
      ? '<p class="shop-msg">These two are different sub-categories. Merge a sword with a sword, a helmet with a helmet, and so on.</p>'
      : `<p class="smith-result">${esc(nameOf(a))} + ${esc(nameOf(b))} makes <b>${esc(evolvedName(ITEMS[result.id], result.plus))}${result.plus ? ` +${result.plus}` : ''}</b> (${KIND_SAYS[result.kind]}).</p>
         <p class="bag-hint">${describe(ITEMS[result.id], result.plus)}</p>
         <p class="bag-hint">Cost: <b>${money(cost.coins)}</b>${cost.needs.map(([id, n]) => ` + <b>${n} ${esc(ITEMS[id].name)}</b> (you have ${game.count(id)})`).join('')}</p>
         <button type="button" class="gold-button small" data-merge ${can && game.canPay(cost) ? '' : 'disabled'}>${game.canPay(cost) ? 'Merge' : 'Not enough to pay'}</button>`;
  }
  // Coatings: brush a potion onto your weapon
  const w = game.gearIn('weapon');
  const coatings = c.inventory.filter((e) => ITEMS[e.id]?.kind === 'coating');
  const coatHtml = (w?.coat ? `<p class="bag-hint">${EFFECTS[w.coat.id].icon} ${esc(nameOf(w.entry))} is coated with ${EFFECTS[w.coat.id].name}: ${w.coat.hits} hits left. A new coating replaces it.</p>` : '')
    + (coatings.length ? coatings.map((e) => { const it = ITEMS[e.id]; return `<div class="shop-row"><span class="bag-icon">${it.icon}</span><span class="shop-name"><b>${esc(it.name)}</b><small>You have ${e.n} · ${esc(EFFECTS[it.coat].text)} on each of the next ${it.hits} hits</small></span>
      <button type="button" class="gold-button small" data-coat="${e.id}" ${can && w ? '' : 'disabled'}>${w ? `Coat ${esc(nameOf(w.entry))}` : 'Equip a weapon'}</button></div>`; }).join('')
    : '<p class="bag-hint">No coatings. Buy a Poison Vial, Fire Oil or Frost Oil in the shop (or ask a Medicine Maker) to coat your weapon.</p>');
  // Minting: anyone can have their ore struck into coins here
  const mintHtml = Object.entries(MINT).map(([id, v]) => {
    const n = game.count(id);
    return `<div class="shop-row" data-info="${id}"><span class="smith-pic">${pic(id)}</span>
      <span class="shop-name"><b>${esc(ITEMS[id].name)}</b><small>Each one mints ${money(v)} · you have ${n}</small></span>
      <button type="button" class="gold-button small" data-mint="${id}" ${n ? '' : 'disabled'}>${n ? `Mint ${n} into ${money(n * v)}` : 'None to mint'}</button></div>`;
  }).join('');
  // What a piece needs, as a row of tags (green once you carry enough)
  const needTags = (needs) => needs.map(([n, k]) => `<span class="need${game.count(n) >= k ? ' ok' : ''}">${ITEMS[n].icon} ${k} ${esc(ITEMS[n].name)} <small>(you have ${game.count(n)})</small></span>`).join('');
  // Smelting: Iron Ore and Firewood into the Steel Ingots every finer piece is built on
  const smeltRow = (S, key) => {
    const n = Math.min(Math.floor(game.count(S.ore) / S.n), game.count(S.fuel));
    return `<div class="shop-row forge-row" data-info="${S.makes}"><span class="smith-pic">${pic(S.makes)}</span>
    <span class="shop-name"><b>${esc(ITEMS[S.makes].name)}</b><span class="forge-needs">${needTags([[S.ore, S.n], [S.fuel, 1]])}</span></span>
    <span class="forge-btns"><button type="button" class="gold-button small" data-smelt="${key}" ${can && at && n ? '' : 'disabled'}>${at ? 'Smelt one' : 'At a forge'}</button>${n > 1 && at ? `<button type="button" class="gold-button small" data-smelt="${key}-all" ${can ? '' : 'disabled'}>Smelt ${n}</button>` : ''}</span></div>`;
  };
  // from ore, or from the Scrap Metal stripped off wrecks
  const smeltHtml = smeltRow(SMELT, 'ore') + smeltRow(SMELT_SCRAP, 'scrap');
  // Forging: only what the smith's level allows. Each rank opens at a class advancement, and a
  // better metal than the rank needs gives a stronger piece (+1 or +2). It takes materials, not
  // coins, and the hammer work at the anvil decides how good the piece is.
  const forgeRow = ([id, lvl]) => {
    const it = ITEMS[id];
    const opts = forgeOres(it).map((ore) => forgeCost(it, ore)).filter((fc, i) => i === 0 || game.count(fc.ore) >= fc.needs[0][1]);
    const btns = opts.map((fc) => {
      const have = fc.needs.every(([n, k]) => game.count(n) >= k);
      return `<button type="button" class="gold-button small" data-forge="${id}" data-ore="${fc.ore}" ${can && at && have ? '' : 'disabled'}
        title="${fc.needs.map(([n, k]) => `${k} ${ITEMS[n].name} (you have ${game.count(n)})`).join(', ')}">${!at ? 'At a forge' : fc.bonus ? `+${fc.bonus} with ${esc(ITEMS[fc.ore].name)}` : 'Forge'}</button>`;
    }).join('');
    return `<div class="shop-row forge-row" data-info="${id}">
      <span class="smith-pic">${pic(id)}</span>
      <span class="shop-name"><b>${esc(it.name)}${it.forged ? ' <em class="forged-tag">· forged only</em>' : it.workshop ? ' <em class="forged-tag">· own anvil</em>' : ''}</b>
        <span class="forge-needs">${needTags(opts[0].needs)}<span class="need ok"><small>outline ${Math.round(clarity(c.level, lvl) * 100)}% clear</small></span></span></span>
      <span class="forge-btns">${btns}</span></div>`;
  };
  const forgeable = [...FORGE, ...(workshop ? FORGE_WORKSHOP : [])].filter(([, lvl]) => c.level >= lvl).sort((x, y) => x[1] - y[1]);
  const forgeWeapons = forgeable.filter(([id]) => ITEMS[id].kind === 'weapon').map(forgeRow).join('');
  const forgeItems = forgeable.filter(([id]) => ITEMS[id].kind !== 'weapon').map(forgeRow).join('');
  const myRank = FORGE_RANK_LEVEL.filter((l) => c.level >= l).length - 1;
  const nextRank = FORGE_RANK_LEVEL[myRank + 1];
  const nextPiece = [...FORGE, ...(workshop ? FORGE_WORKSHOP : [])].sort((x, y) => x[1] - y[1]).find(([, lvl]) => lvl > c.level);
  const forgeNote = `You forge up to <b>${RANKS[Math.max(0, myRank)].name}</b>.${nextRank < Infinity ? ` ${RANKS[myRank + 1].name} pieces unlock at level ${nextRank}.` : ''}${nextPiece ? ` Next new piece at level ${nextPiece[1]}.` : ''} Mythic weapons can't be forged: only the Kings hold them.`;
  el.innerHTML = `
    <div class="status-window bag-window smith-window" role="dialog" aria-label="Blacksmith">
      <button type="button" class="sw-close" data-close aria-label="Close">×</button>
      ${tabsHtml('smith')}
      <h2>${workshop ? 'Your Anvil' : 'Blacksmith'}</h2>
      <p class="bag-top">${can ? '<span>As a Blacksmith you can merge, coat and forge.</span>' : '<span><b>Only the Blacksmith class can merge, coat and forge.</b> You can still see how it works here.</span>'}<span>Coins: <b>${money(c.coins)}</b></span></p>
      <p class="bag-hint">Merging: two pieces of the same sub-category. Two of the same piece make it +1 and keep both pieces' upgrades. Two different pieces of about the same strength make a new, stronger piece. A weak piece melted into a much stronger one makes the stronger one +1. Each + is 12% stronger, up to +10. Weapons evolve at +3, +6 and +9 and climb a rank.</p>
      ${workshop ? `<p class="bag-hint"><b>Your own anvil:</b> here you can also forge the ${FORGE_WORKSHOP.length} workshop pieces (marked “own anvil”), which no shop sells.</p>`
    : at ? `<p class="bag-hint"><b>The public forge:</b> you can smelt and forge here. Build an Anvil on your own land to forge ${FORGE_WORKSHOP.length} more pieces there.</p>`
    : `<p class="bag-hint"><b>Smelting and forging need a forge.</b> Use the forge at the City Forge, the Crossroads Armoury or the Peak Forge, or build an Anvil on your own land (which also makes ${FORGE_WORKSHOP.length} pieces no shop sells).</p>`}
      <p class="shop-msg" role="status">${esc(message)}</p>
      ${summary}
      <p class="bag-hint">Touch a picture to see what a piece does.</p>
      <h3 class="bag-sub">Current Weapons <small>(${weapons.length})</small></h3>
      <div class="smith-list">${weapons.map(row).join('') || '<p class="bag-hint">No weapons in your bag.</p>'}</div>
      <h3 class="bag-sub">Current Armour <small>(${armour.length})</small></h3>
      <div class="smith-list">${armour.map(row).join('') || '<p class="bag-hint">No armour in your bag.</p>'}</div>
      <h3 class="bag-sub">Current Coats</h3>
      ${coatHtml}
      <h3 class="bag-sub">Mint Coins <small>(anyone can; 100 Copper make 1 Silver, 100 Silver make 1 Gold)</small></h3>
      <p class="bag-hint">Bring ore from the caves and the Blacksmith strikes it into coins. Bigger veins break into more ore, so a huge copper vein makes about 16 Copper and a small one 2.</p>
      <div class="smith-list">${mintHtml}</div>
      <h3 class="bag-sub">Smelt Steel</h3>
      <div class="smith-list">${smeltHtml}</div>
      <h3 class="bag-sub">Can Build <small>(forged from materials, no coins; better pieces need rarer metal)</small></h3>
      <p class="bag-hint">${forgeNote} A better metal than a piece needs makes it stronger (+1 or +2).</p>
      <p class="bag-hint">Forging is done by hand at the anvil: hammer the hot metal to the gold outline with light and strong hits, quench it, then grind and strop it. How well you do it makes the piece Flawed, Plain, Fine, Superior or a Masterwork, and that changes its strength for good. The outline grows clearer as your level rises. The materials are used when the work starts.</p>
      <h4 class="bag-sub2">Weapons</h4>
      <div class="smith-list">${forgeWeapons || '<p class="bag-hint">No weapons you can forge yet.</p>'}</div>
      <h4 class="bag-sub2">Items <small>(armour and shields)</small></h4>
      <div class="smith-list">${forgeItems || '<p class="bag-hint">No items you can forge yet.</p>'}</div>
      ${mergeBook(game, a)}
    </div>`;
}

// The Potion-Maker window: a Potion Maker brews from herbs and a few coins
export function renderPotions(el, game, message = '') {
  const c = game.character;
  const pm = c.potionMaker;
  const can = game.canBrew();
  const top = can ? `<span>Mix from herbs: each remedy needs <b>Healing Herbs</b> and a few coins. You have <b>${game.count('herb')} herbs</b>.</span>`
    : '<span><b>Only the Medicine Maker class can mix.</b> You can still see what they mix.</span>';
  const queue = pm?.queue?.length ? pm.queue.map((q) => {
    const left = Math.max(0, Math.ceil((q.ready - Date.now()) / 1000));
    return `<div class="shop-row"><span class="bag-icon">${ITEMS[q.id].icon}</span><span class="shop-name"><b>${esc(ITEMS[q.id].name)}</b><small>${left ? `Ready in ${left}s` : 'Ready: make room in your bag'}</small></span></div>`;
  }).join('') : '<p class="bag-hint">Nothing being mixed.</p>';
  const list = BREWS.map((id) => {
    const it = ITEMS[id];
    const price = brewCost(id), herbs = brewHerbs(id);
    const ok = can && c.coins >= price && game.count('herb') >= herbs && (pm?.queue?.length || 0) < POTION_MAKER.queue;
    return `<div class="shop-row"><span class="bag-icon">${it.icon}</span><span class="shop-name"><b>${esc(it.name)}</b><small>${describe(it)} · ${brewSeconds(id)}s to mix${it.brewOnly ? ' · <b>not sold in shops</b>' : ` · shop price ${money(it.price)}`}</small></span>
      <button type="button" class="gold-button small" data-brew="${id}" ${ok ? '' : 'disabled'}>Mix · ${herbs} 🌿 + ${money(price)}</button></div>`;
  }).join('');
  el.innerHTML = `
    <div class="status-window bag-window" role="dialog" aria-label="Potion-Maker">
      <button type="button" class="sw-close" data-close aria-label="Close">×</button>
      ${tabsHtml('potions')}
      <h2>Medicine Maker</h2>
      <p class="bag-top">${top}</p>
      <p class="bag-top"><span>Coins: <b>${money(c.coins)}</b></span></p>
      <p class="shop-msg" role="status">${esc(message)}</p>
      <h3 class="bag-sub">Mixing <small>(up to ${POTION_MAKER.queue} at a time; finished remedies go into your bag)</small></h3>
      ${queue}
      <h3 class="bag-sub">Mix a remedy</h3>
      ${list}
    </div>`;
}
