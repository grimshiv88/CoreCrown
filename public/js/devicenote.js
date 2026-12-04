// The notice about what the game keeps on the player's device, shown once on the first visit (the
// game's title screen and the website). The game keeps only what it needs (sign-in, settings), sets
// no cookies and uses no tracking, so there is nothing to accept or refuse: the notice says so,
// links the Cookie Policy, and goes away for good with "OK". Its own "seen" mark is kept the same way.
// `into`: where it sits (the game puts it on the title screen, so it goes when the world opens).
const KEY = 'ar.cookie-notice'; // (the old name kept, so players who pressed OK don't see it again)

export function deviceNote(readPolicy, into = document.body) {
  try { if (localStorage.getItem(KEY)) return; } catch { /* storage blocked: shown each visit */ }
  const bar = document.createElement('section');
  bar.className = 'device-note';
  bar.setAttribute('role', 'region');
  bar.setAttribute('aria-label', 'What is kept on your device');
  bar.innerHTML = `<p>Corecrown keeps only what it needs on your device: your sign-in and your settings. No cookies, no adverts, no tracking. <button type="button" class="dn-read">Cookie Policy</button></p>
    <button type="button" class="dn-ok">OK</button>`;
  bar.querySelector('.dn-read').addEventListener('click', () => readPolicy());
  bar.querySelector('.dn-ok').addEventListener('click', () => {
    try { localStorage.setItem(KEY, '1'); } catch { /* blocked */ }
    bar.remove();
  });
  into.appendChild(bar);
}
