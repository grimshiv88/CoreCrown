// A friend's page: their picture, what they wrote about themselves, and their character.
import { h, fill, number } from '../dom.js';
import { api } from '../api.js';
import { accountPage } from './gate.js';
import { address } from '../app.js';
import { face, aboutLine, portrait, idLines } from './profile.js';
import { RACES, CLASSES } from '../../../js/data/game-data.mjs';

export default function player(at) {
  const name = at.parts[0] || '';
  return accountPage(name || 'Player', 'Sign in with your game account to see your friends\' pages.', () => {
    const el = h('div.profile', null, h('p.quiet', { role: 'status' }, 'Opening their page…'));
    const stops = [];
    let gone = false;
    api(`site/player/${encodeURIComponent(name)}`).then((p) => {
      if (gone) return;
      const c = p.character;
      fill(el,
        h('section.about', null, h('div.about-head', null,
          h('div.about-face', null, face(p.username, p.picture)),
          h('div.about-text', null, h('h2', null, p.username), h('p.quiet', null, aboutLine(p, p.joined)),
            p.bio ? h('p.bio', null, p.bio) : h('p.quiet', null, 'They have not written anything about themselves yet.'),
            h('p.home-actions', null, h('a.button.small', { href: address('chat') }, 'Open chat'), h('a.button.small.quiet', { href: address('bag') }, 'Send a trade offer'))))),
        c ? h('section.sheet.with-figure', null, portrait(c.looks, stops, `${c.name}, their character`),
          h('div', null, h('div.sheet-head', null,
            h('div', null, h('h2', null, c.name), h('p.sheet-what', null, [RACES[c.race]?.name, CLASSES[c.cls]?.name].filter(Boolean).join(', '))),
            c.level != null ? h('div.sheet-level', null, h('span.figure-n', null, number(c.level)), h('span.figure-label', null, c.rank)) : null),
            h('dl.id-lines', null, idLines(c).slice(1).map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, v))))))
          : h('p.quiet', null, 'They have no character right now.'));
    }).catch((e) => { if (!gone) fill(el, h('p', { role: 'alert' }, e.message), h('p', null, h('a', { href: address('activity') }, 'Back to Activity'))); });
    return { el, leave() { gone = true; for (const stop of stops.splice(0)) stop(); } };
  });
}
