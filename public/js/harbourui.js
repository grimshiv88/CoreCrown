// The windows of a harbour: the Shipwright (buy a boat, have one built from your own timber, sell
// one back), the Harbour Master (hire a boat by the hour, put your own in the water, have it brought
// round from where you left it, berths in the marina, a skipper) and, at sea, your skipper (pick a
// harbour and he sails you there). The rules are in data/boats.mjs.
import { BOATS, BOAT_IDS, LUXURY_IDS, HARBOURS, boatItem, buildFee, fetchFee, berth, harbourById, harbourLand, SELL_SHARE, BERTH_FEES, SKIPPER_DAY, weekFee, voyageMins } from './data/boats.mjs';
import { ITEMS } from './data/items.mjs';
import { SALTWOOD_LOGS } from './data/goods.mjs';
import { money } from './data/money.mjs';

import { esc } from './esc.mjs';
const mins = (ms) => { const m = Math.max(1, Math.ceil(ms / 60000)); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };
// (Saltwood from the islands does for Logs: each piece for SALTWOOD_LOGS of them)
const needsText = (id) => BOATS[id].build.needs.map(([it, n]) => `${n} ${ITEMS[it].name}${it === 'log' ? ` (or Saltwood, 1 for ${SALTWOOD_LOGS})` : ''}`).join(', ');
const spec = (B) => `${B.len} m long · ${kmh(B.full)} km/h near land, ${kmh(B.sea)} km/h at sea${B.shore ? ' · stays near the coast' : ' · crosses open sea'} · level ${B.level}`;
const kmh = (ms) => Math.round(ms * 3.6);
const SAILING_IDS = BOAT_IDS.filter((id) => !BOATS[id].luxury);
// a luxury ship's card: her picture, what she is, what she has aboard (and where to see inside her)
const luxuryCard = (id, B, buttons) => `<div class="boat-row lux-row">
  <img class="lux-pic" src="media/ships/${id}.jpg" alt="The ${esc(B.name)}, seen from her starboard bow" width="240" height="135" loading="lazy">
  <div class="lux-main"><p class="sys-top">${B.icon} <b>${esc(B.name)}</b> <span>·</span> ${B.len} m · ${B.decks} decks · sleeps ${B.guests}</p>
  <p class="sys-hint">${esc(B.text)} Engines: ${kmh(B.full)} km/h near land, ${kmh(B.sea)} km/h on the open sea. Level ${B.level}.</p>
  <details class="lux-rooms"><summary>Aboard her (${B.rooms.length})</summary><ul>${B.rooms.map((r) => `<li>${esc(r)}</li>`).join('')}</ul></details>
  <div class="land-actions">${buttons}<a class="sys-button ghost" href="site/#/ships/${id}" target="_blank" rel="noopener">See inside her</a></div></div></div>`;
// how far the boat you left out lies from this harbour's berth for it, in kilometres
const away = (h, out) => { const b = berth(h, out.id); return Math.hypot(out.x - b.x, out.z - b.z) / 1000; };
const until = (ms) => { const d = Math.floor(ms / 86400000); return d ? `${d} day${d > 1 ? 's' : ''} ${Math.floor((ms % 86400000) / 3600000)} h` : mins(ms); };
// the boats you own that lie ashore (not out on the water and not at a berth here)
const ashore = (game, out, h) => BOAT_IDS.filter((id) => game.has(boatItem(id)) && !(out?.id === id && !out.hire) && !game.berthAt(h.id, id));
const launchButtons = (ids) => (ids.length ? `<p class="sys-top">Your boats ashore</p><div class="land-actions">${ids.map((id) => `<button type="button" class="sys-button" data-harbour="launch:${id}">${BOATS[id].icon} Put the ${BOATS[id].name} in the water</button>`).join('')}</div>` : '');

// At sea with a skipper: where to? (`d.harbour`: the harbour you are at, if any)
function skipperBody(game, out, voyage) {
  const here = out ? HARBOURS.map((h) => ({ h, km: Math.hypot(h.x - out.x, h.z - out.z) / 1000 })).sort((a, b) => a.km - b.km) : [];
  const eta = (km) => { const m = Math.round(voyageMins(out.id, km)); return m >= 60 ? `about ${Math.floor(m / 60)} h ${m % 60} min` : `about ${Math.max(1, m)} min`; };
  return `<p class="sys-hint">Pick a harbour and your skipper sails you there, to your own berth if you have one in its marina. Walk about the deck while he sails, or take the helm yourself. He is hired for ${until(game.skipper() - Date.now())} more.</p>
    ${voyage ? `<p class="sys-top">${voyage.plotting ? 'Plotting a course' : 'Sailing'} for <b>${esc(voyage.to.name)}</b>.</p>` : ''}
    <div class="land-actions"><button type="button" class="sys-button ghost" data-harbour="helm">Take the helm yourself</button></div>
    <div class="land-actions">${here.filter((q) => q.km > 0.4).map((q) => `<button type="button" class="sys-button" data-harbour="sail:${q.h.id}">${esc(q.h.name)} <span>·</span> ${esc(harbourLand(q.h))} <span>·</span> ${q.km.toFixed(0)} km, ${eta(q.km)}</button>`).join('')}</div>
    <div class="land-actions"><button type="button" class="sys-button ghost" data-harbour="stepoff">Step off the boat</button></div>`;
}
// The marina's berths for your boats, and a skipper to hire (in the Harbour Master's window)
function berthsBody(game, h) {
  const now = Date.now();
  const mine = BOAT_IDS.filter((id) => game.has(boatItem(id)));
  const rows = mine.map((id) => {
    const B = BOATS[id], F = BERTH_FEES[id], b = game.berthAt(h.id, id);
    const state = !b ? 'no berth here' : b.until ? `berth rented for ${until(b.until - now)} more` : 'berth here is yours for good';
    return `<div class="boat-row"><p class="sys-top">${B.icon} <b>${B.name}</b> <span>·</span> ${state}</p><div class="land-actions">
      ${b && !b.until ? '' : `<button type="button" class="sys-button ghost" data-harbour="berth-day:${id}">Rent a day · ${money(F.day)}</button>
      <button type="button" class="sys-button ghost" data-harbour="berth-week:${id}">Rent a week · ${money(weekFee(F.day))}</button>
      <button type="button" class="sys-button" data-harbour="berth-buy:${id}">Buy it · ${money(F.buy)}</button>`}
      ${b ? `<button type="button" class="sys-button ghost" data-harbour="berth-leave:${id}">Give it up</button>` : ''}</div></div>`;
  }).join('');
  const sk = game.skipper();
  return `<p class="sys-top">Berths in the marina</p>
    <p class="sys-hint">A boat with a berth here lies tied up in the marina whenever you are not out in her: walk up to her and press Use to step aboard. Sail her back in beside her berth and step off, and she is tied up again.</p>
    ${rows || '<p class="sys-hint">Buy a boat from the Shipwright first.</p>'}
    <p class="sys-top">A skipper ${sk ? `<span>·</span> hired for ${until(sk - now)} more` : ''}</p>
    <p class="sys-hint">He sails your boat for you: walk up to the helm, press Use, pick a harbour, and he takes you there while you walk about the deck.</p>
    <div class="land-actions"><button type="button" class="sys-button ghost" data-harbour="skipper-day">Hire him for a day · ${money(SKIPPER_DAY)}</button>
      <button type="button" class="sys-button ghost" data-harbour="skipper-week">For a week · ${money(weekFee(SKIPPER_DAY))}</button></div>`;
}

// `d` is { harbour, who } from the world (who: 'wright', 'master' or 'skipper'); `out` the boat you
// have in the water (world.boatOut()), `voyage` the skipper's (world.voyage())
export function renderHarbour(el, game, d, { out = null, message = '', bad = false, voyage = null } = {}) {
  const c = game.character, h = d.harbour, now = Date.now();
  const own = (id) => game.has(boatItem(id));
  let body;
  if (d.who === 'wright') {
    const job = c.boatBuild;
    const jobLine = !job ? ''
      : job.done <= now ? (job.at === h.id
        ? `<p class="sys-top">Your <b>${BOATS[job.id].name}</b> is finished.</p><div class="land-actions"><button type="button" class="sys-button" data-harbour="collect">Take her over</button></div>`
        : `<p class="sys-top">Your <b>${BOATS[job.id].name}</b> is finished, at ${esc(harbourById(job.at)?.name || 'another harbour')}. Collect her from the Shipwright there.</p>`)
        : `<p class="sys-top">Your <b>${BOATS[job.id].name}</b> is on the stocks${job.at === h.id ? '' : ` at ${esc(harbourById(job.at)?.name || 'another harbour')}`}: ready in ${mins(job.done - now)}.</p>`;
    const luxury = LUXURY_IDS.map((id) => {
      const B = BOATS[id], low = c.level < B.level, mine = own(id), afloat = out?.id === id && !out.hire;
      return luxuryCard(id, B, mine
        ? `<button type="button" class="sys-button ghost" data-harbour="sell:${id}" ${afloat ? 'disabled' : ''}>Sell for ${money(Math.round(B.price * SELL_SHARE))}${afloat ? ' (take her out of the water first)' : ''}</button>`
        : `<button type="button" class="sys-button" data-harbour="buy:${id}" ${low ? 'disabled' : ''}>Buy · ${money(B.price)}${low ? ` (level ${B.level})` : ''}</button>`);
    }).join('');
    body = `<p class="sys-hint">Buy a boat ready-made, or bring the timber and he builds it for a smaller fee. You have ${money(c.coins)}.</p>
      ${jobLine}
      ${SAILING_IDS.map((id) => {
    const B = BOATS[id], low = c.level < B.level, mine = own(id), afloat = out?.id === id && !out.hire;
    return `<div class="boat-row"><p class="sys-top">${B.icon} <b>${B.name}</b> <span>·</span> ${spec(B)}</p>
        <p class="sys-hint">${esc(B.text)}</p>
        <div class="land-actions">${mine
    ? `<button type="button" class="sys-button ghost" data-harbour="sell:${id}" ${afloat ? 'disabled' : ''}>Sell for ${money(Math.round(B.price * SELL_SHARE))}${afloat ? ' (take her out of the water first)' : ''}</button>`
    : `<button type="button" class="sys-button" data-harbour="buy:${id}" ${low ? 'disabled' : ''}>Buy · ${money(B.price)}</button>
          <button type="button" class="sys-button ghost" data-harbour="build:${id}" ${low || job ? 'disabled' : ''} title="Needs ${needsText(id)}">Build · ${money(buildFee(id, c.cls))} + ${needsText(id)} · ${mins(B.build.mins * 60000)}</button>`}</div></div>`;
  }).join('')}
      <p class="sys-top">Luxury ships</p>
      <p class="sys-hint">Modern motor yachts, sold whole: they are never hired or built from timber. Walk through every deck of her once she is yours.</p>
      ${luxury}
      <div class="land-actions"><button type="button" class="sys-button ghost" data-harbour="cloth">Buy a bolt of Sailcloth · ${money(ITEMS.sailcloth.price)}</button></div>
      ${launchButtons(ashore(game, out, h))}`;
  } else if (d.who === 'skipper') {
    body = skipperBody(game, out, voyage);
  } else {
    const km = out ? away(h, out) : 0;
    const outLine = !out ? '<p class="sys-top">You have no boat in the water.</p>'
      : `<p class="sys-top">Your ${out.hire ? 'hired ' : ''}<b>${BOATS[out.id].name}</b> lies ${km < 0.15 ? 'here' : `${km.toFixed(1)} km away`}${out.hire ? ` <span>·</span> hire paid for ${mins(out.hire - now)} more` : ''}.</p>
        <div class="land-actions">${km >= 0.15 ? `<button type="button" class="sys-button" data-harbour="fetch">Have her brought here · ${money(fetchFee(out.id, km))}</button>` : ''}
          <button type="button" class="sys-button ghost" data-harbour="stow">${out.hire ? 'Hand her back' : 'Take her out of the water'}</button></div>`;
    body = `<p class="sys-hint">One boat of yours can be out on the water at a time. She stays where you leave her. You have ${money(c.coins)}.</p>
      ${outLine}
      ${launchButtons(ashore(game, out, h))}
      ${berthsBody(game, h)}
      <p class="sys-top">Hire a boat by the hour</p>
      ${SAILING_IDS.map((id) => {
    const B = BOATS[id];
    return `<div class="boat-row"><p class="sys-top">${B.icon} <b>${B.name}</b> <span>·</span> ${spec(B)}</p>
        <div class="land-actions"><button type="button" class="sys-button ghost" data-harbour="hire:${id}" ${c.level < B.level ? 'disabled' : ''}>Hire · ${money(B.hire)} an hour</button></div></div>`;
  }).join('')}
      <p class="sys-hint">A hire renews itself each hour while you are aboard and can pay. Step off after that and the harbour's crew takes her back.</p>`;
  }
  const title = d.who === 'wright' ? 'Shipwright' : d.who === 'skipper' ? 'Your skipper' : 'Harbour Master';
  el.innerHTML = `
    <div class="system-window" role="dialog" aria-label="${title}">
      <button type="button" class="sys-close" data-close aria-label="Close">×</button>
      <div class="sys-title"><span class="sys-bang">!</span><h2>${title}${h ? ` · ${esc(h.name)}` : ''}</h2></div>
      ${h ? `<p class="sys-top">${esc(harbourLand(h))}</p>` : ''}
      <p class="sys-msg${bad ? ' bad' : ''}" role="status">${esc(message)}</p>
      ${body}
    </div>`;
}

const WHY = { boat: 'You don\'t own that boat', aboard: 'Be aboard her first', level: 'Your level is too low for her', have: 'You already own one', coins: 'You can\'t afford that', full: 'Your bag is full', busy: 'He is already building a boat for you', needs: 'You don\'t have the materials', wait: 'She isn\'t ready yet', locked: 'He won\'t sell you that' };

// A button of either window was pressed (`v` is its data-harbour value): does it, and gives
// { message, bad } to show. `world` puts boats in the water and takes them out.
export function harbourAct(v, game, world, d) {
  const [act, id] = v.split(':'), B = BOATS[id], h = d.harbour, out = world.boatOut();
  const no = (why) => ({ message: WHY[why] || 'That can\'t be done', bad: true });
  const ok = (message) => ({ message, bad: false });
  if (act === 'buy') { const r = game.boatBuy(id); return r === 'ok' ? ok(`The ${B.name} is yours. Press "Put the ${B.name} in the water" below, then walk to her and press Use (F) to step aboard`) : no(r); }
  if (act === 'build') { if (!B?.build) return no(); const r = game.boatBuild(id, h.id); return r === 'ok' ? ok(`He lays her keel today. Come back in ${mins(B.build.mins * 60000)}`) : no(r); }
  if (act === 'collect') { const r = game.boatCollect(h.id); return r === 'ok' ? ok('She is yours. Press "Put her in the water" below, then walk to her and press Use (F) to step aboard') : no(r); }
  if (act === 'sell') {
    if (out?.id === id && !out.hire) return no();
    const got = game.boatSell(id);
    return got ? ok(`Sold for ${money(got)}`) : no();
  }
  if (act === 'cloth') { const r = game.boatCloth(); return r === 'ok' ? ok('A bolt of Sailcloth is in your bag') : no(r); }
  if (act === 'launch') {
    if (!game.has(boatItem(id))) return no();
    world.launchBoat(id, h, 0);
    return ok(`Your ${B.name} is in the water ${B.luxury ? 'at her berth in the marina' : `at the ${B.len > 10 ? 'long pier' : 'low jetty'}`}. Walk to her and press Use (F) beside her to step aboard`);
  }
  if (act.startsWith('berth-')) {
    const what = act.slice(6);
    if (what === 'leave') { game.berthLeave(h.id, id); world.berthsChanged(); return ok('Berth given up'); }
    const r = game.berthTake(h.id, id, what === 'day' ? 1 : what === 'week' ? 7 : 0);
    if (r !== 'ok') return no(r);
    world.berthsChanged();
    return ok(`Your ${B.name} has her berth in the marina${what === 'buy' ? ' for good' : ''}. She waits for you there whenever you are not out in her`);
  }
  if (act.startsWith('skipper-')) {
    const r = game.skipperHire(act === 'skipper-week' ? 7 : 1);
    return r === 'ok' ? ok('Your skipper comes aboard whenever you sail. Walk up to the helm and press Use (F) to tell him where to go') : no(r);
  }
  if (act === 'sail') { const to = harbourById(id), r = world.sailTo(id); return r === 'ok' ? { ...ok(`Course set for ${to.name}. He has the helm: walk about the deck as you like`), close: true } : no(r); }
  if (act === 'helm') { world.takeHelm(); return { ...ok('The helm is yours'), close: true }; }
  if (act === 'stepoff') { world.stepOffBoat(); return { ...ok(''), close: true }; }
  if (act === 'hire') {
    if (!B?.hire) return no();
    const until = game.boatHire(id);
    if (typeof until !== 'number') return no(until);
    world.launchBoat(id, h, until);
    return ok(`The ${B.name} is yours for an hour, at the ${B.len > 10 ? 'pier' : 'jetty'}. Press Open beside her to step aboard`);
  }
  if (act === 'stow' && out) { world.stowBoat(); return ok(out.hire ? 'Handed back' : `Your ${BOATS[out.id].name} is out of the water, kept for you`); }
  if (act === 'fetch' && out) {
    if (!game.pay(fetchFee(out.id, away(h, out)))) return no('coins');
    world.launchBoat(out.id, h, out.hire || 0);
    return ok(`The crew has brought your ${BOATS[out.id].name} round`);
  }
  return no();
}
