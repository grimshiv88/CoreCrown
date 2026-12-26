// The Core Reboot window (data/gadgets.mjs, server/reboot.js): your friends and party members who are
// knocked down now, each with how long they still have to wait, and a button to wake them.
// main.js loads the list (api.rebootList) and does the waking (api.reboot).
import { esc } from './esc.mjs';

const left = (ms) => { const s = Math.ceil(ms / 1000); return s >= 60 ? `${Math.floor(s / 60)} min ${s % 60 ? `${s % 60} s` : ''}`.trim() : `${s} s`; };

// st: { busy, list: { has, down: [{ name, left, friend, party, by }], preview }, msg }
export function renderReboot(el, st = {}) {
  const l = st.list;
  let body;
  if (!l) body = '<p class="bag-hint">Looking for your friends…</p>';
  else if (l.preview) body = `<p class="bag-hint">${esc(l.preview)}</p>`;
  else if (!l.down.length) body = '<p class="bag-hint">None of your friends or party members is knocked down just now. Keep the Core Reboot: it waits in your bag until someone needs it.</p>';
  else {
    body = `<div class="reboot-list">${l.down.map((p) => `
      <div class="shop-row"><span class="bag-icon">⚡</span>
        <div class="shop-name"><b>${esc(p.name)}</b><small>${[p.friend && 'Friend', p.party && 'Party'].filter(Boolean).join(' · ')} · in the Repair Bay for ${left(p.left)} more${p.by ? ` · knocked down by ${esc(p.by)}` : ''}</small></div>
        <button type="button" class="gold-button small" data-reboot-wake="${esc(p.name)}"${st.busy || !l.has ? ' disabled' : ''}>Wake them</button>
      </div>`).join('')}</div>`;
  }
  el.innerHTML = `
    <div class="status-window reboot-window" role="dialog" aria-label="Core Reboot">
      <button type="button" class="sw-close" data-close aria-label="Close">×</button>
      <h2>⚡ Core Reboot</h2>
      <p>Restart a knocked-down friend's Core Crystal, so they step out of the Repair Bay at once. Works on a friend or a member of your party, wherever they are. The Core Reboot is used up.</p>
      ${body}
      ${st.msg ? `<p class="shop-msg" role="status">${esc(st.msg)}</p>` : ''}
    </div>`;
}
