// Your profile: who you are (picture, a few lines, how you play), your character as the game draws
// it, your Colosseum record, and your achievements.
import { h, fill, number, day, form, field, act } from '../dom.js';
import { api, session, token } from '../api.js';
import { accountPage } from './gate.js';
import { address } from '../app.js';
import { ACHIEVEMENTS, GROUPS, progressOf } from '../../../js/data/achievements.mjs';
import { RACES, CLASSES, STAT_NAMES, MAIN_STATS } from '../../../js/data/game-data.mjs';
import { moneyWords } from '../../../js/data/money.mjs';
import { COUNTRIES, countryName } from '../../../js/data/countries.mjs';
import { BIO_MAX, PICTURE_SIDE, PICTURE_MAX, STYLES, styleName } from '../../../js/data/profile.mjs';
import { PRIVACY, PARTY_INVITES, SHARE_LOCATION } from '../../../js/data/social.mjs';
import { ID_PARTS, ID_ORDER, powerName } from '../../../js/data/idcard.mjs';
import { ITEMS } from '../../../js/data/items.mjs';

const figure = (n, label) => h('div.figure', null, h('span.figure-n', null, n), h('span.figure-label', null, label));

// The character as the game draws it, beside its sheet. `stops` collects what must end when the page goes.
export function portrait(looks, stops, label = 'Your character') {
  const box = h('div.figure-box', { 'aria-label': label }, h('p.quiet', null, 'Drawing your character…'));
  import('./figure.js').then(({ figure }) => figure(box, looks)).then((stop) => stops.push(stop))
    .catch(() => fill(box, h('p.quiet', null, 'This device can\'t draw the character here.')));
  return box;
}

function character(c, stops) {
  if (!c) return h('section.sheet', null, h('h2', null, 'No character yet'), h('p', null, 'Your account has no character yet. ', h('a', { href: '../' }, 'Enter the realm'), ' to be born into it.'));
  const share = c.expNext ? Math.min(1, c.exp / c.expNext) : 0;
  return h('section.sheet.with-figure', null,
    portrait(c.looks, stops),
    h('div', null,
      h('div.sheet-head', null,
        h('div', null, h('h2', null, c.name), h('p.sheet-what', null, [RACES[c.race]?.name, CLASSES[c.cls]?.name].filter(Boolean).join(', '), c.elements.length ? `, ${c.elements.join(' and ')}` : '')),
        h('div.sheet-level', null, h('span.figure-n', null, number(c.level)), h('span.figure-label', null, c.rank))),
      h('div.bar', { role: 'progressbar', 'aria-label': 'Experience to the next level', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(share * 100) }, h('span', { style: { '--share': String(share) } })),
      h('p.quiet', null, `${number(c.exp)} of ${number(c.expNext)} EXP to level ${number(c.level + 1)}`),
      h('dl.stats', null, MAIN_STATS.filter((k) => c.stats[k] != null).map((k) => h('div', null, h('dt', null, STAT_NAMES[k]), h('dd', null, number(c.stats[k]))))),
      h('p', null, 'Purse: ', h('strong', null, moneyWords(c.coins))),
      c.worn?.length ? h('p', null, `Wearing the title${c.worn.length > 1 ? 's' : ''} `, ...c.worn.flatMap((n, i) => [i ? ', ' : null, h('strong', null, n)])) : null,
      c.titles.length ? h('p', null, 'Titles: ', c.titles.join(', ')) : null));
}

// A chosen photo, cut square from its middle and made small, as a JPEG in base64
async function squared(file) {
  const img = await createImageBitmap(file).catch(() => { throw new Error('That file is not a picture this page can use.'); });
  const side = Math.min(img.width, img.height);
  const canvas = h('canvas', { width: PICTURE_SIDE, height: PICTURE_SIDE });
  canvas.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, PICTURE_SIDE, PICTURE_SIDE);
  for (const quality of [0.85, 0.7, 0.5]) {
    const data = canvas.toDataURL('image/jpeg', quality).split(',')[1];
    if (data.length <= PICTURE_MAX) return data;
  }
  throw new Error('That picture is too large. Please try another one.');
}

// The round picture: the player's own, or the first letter of their name
export const face = (name, picture) => (picture ? h('img.face', { src: picture, alt: `${name}'s picture`, width: 112, height: 112 })
  : h('span.face.blank', { 'aria-hidden': 'true' }, name.slice(0, 1).toUpperCase()));
export const aboutLine = (p, joined) => [styleName(p.style), countryName(p.country), joined ? `In the realm since ${day(joined)}` : null].filter(Boolean).join(' · ');

// Who you are: your picture, a few lines about you, and how you like to play. Your friends see it.
function about(me, redraw) {
  const p = me.profile, name = me.account.username;
  const el = h('section.about');
  const note = h('p.form-note', { role: 'status' });
  const send = async (path, body) => { me.profile = (await api(path, body)).profile; redraw(); };
  const say = (e) => { note.textContent = e.message; note.classList.add('bad'); };
  const pick = h('input.visually-hidden', { type: 'file', accept: 'image/*', 'aria-label': 'Choose a picture' });
  pick.addEventListener('change', async () => {
    if (!pick.files[0]) return;
    note.classList.remove('bad');
    note.textContent = 'Saving your picture…';
    try { await send('site/picture', { image: await squared(pick.files[0]) }); } catch (e) { say(e); }
  });
  const show = () => fill(el,
    h('div.about-head', null,
      h('div.about-face', null, face(name, p.picture),
        h('label.button.small.quiet', null, p.picture ? 'Change picture' : 'Add a picture', pick),
        p.picture ? act('Remove', () => send('site/picture', { remove: true }), 'button.small.quiet') : null),
      h('div.about-text', null,
        h('h2', null, name),
        h('p.quiet', null, aboutLine(p, me.account.joined), me.account.adminBoard ? [' · ', h('a', { href: '../admin.html' }, 'Admin Board')] : null),
        p.bio ? h('p.bio', null, p.bio) : h('p.quiet', null, 'You have not written anything about yourself yet.'),
        h('p.home-actions', null, h('button.button.small', { type: 'button', on: { click: edit } }, 'Edit profile'),
          h('a.button.small.quiet', { href: address('invitations') }, 'Invitations'), h('a.button.small.quiet', { href: address('support') }, 'Support Team'),
          h('button.button.small.quiet', { type: 'button', on: { click: () => session.signOut() } }, 'Sign out')),
        note)),
    h('p.quiet', null, 'Only your friends can see your picture and what you write here. Keep real names, addresses and phone numbers out of it.'));
  function edit() {
    const left = h('span.quiet');
    const bio = field('About you', { name: 'bio', rows: 4, maxLength: BIO_MAX, value: p.bio, placeholder: 'What you do in the realm, what you are looking for…' });
    const count = () => { left.textContent = `${BIO_MAX - bio.lastChild.value.length} letters left`; };
    bio.lastChild.addEventListener('input', count);
    count();
    const style = field('How you like to play', { name: 'style', options: [['', 'Not chosen'], ...STYLES] });
    style.lastChild.value = p.style || '';
    const country = field('Country', { name: 'country', options: [['', 'Not shown'], ...COUNTRIES] });
    country.lastChild.value = p.country || '';
    fill(el, h('h2', null, 'Edit profile'),
      form('about-form', [bio, left, h('div.inline-form', null, style, country)], { label: 'Save', send: (body) => send('site/profile', body) }),
      h('p', null, h('button.button.small.quiet', { type: 'button', on: { click: show } }, 'Cancel')));
    bio.lastChild.focus();
  }
  show();
  return el;
}

// Your ID: who can open it, which parts it shows, and the other "who may" choices. The game's Status
// window keeps the same settings; here they are all in one place. The server leaves hidden parts out.
const choices = (table) => Object.entries(table).map(([k, v]) => [k, v.name]);
export function idLines(c) {
  if (!c) return [];
  const w = c.weapon;
  return [
    ['Character', [c.name, RACES[c.race]?.name, CLASSES[c.cls]?.name].filter(Boolean).join(', ')],
    c.level != null ? ['Level', `${number(c.level)}${c.rank ? ` · ${c.rank}` : ''}`] : null,
    c.power ? ['Power', powerName(c.power)] : null,
    w ? ['Weapon', `${w.nm ? `“${w.nm}”, ` : ''}${ITEMS[w.id]?.name || w.id}${w.plus ? ` +${w.plus}` : ''}${w.by ? `, made by ${w.by}` : ''}`] : null,
    c.titles?.length ? ['Titles', c.titles.join(', ')] : null,
    c.stats ? ['Stats', MAIN_STATS.filter((k) => c.stats[k] != null).map((k) => `${STAT_NAMES[k]} ${c.stats[k]}`).join(' · ')] : null,
  ].filter(Boolean);
}
function idCard(me, redraw) {
  const set = me.settings;
  if (!set) return null;
  const pick = (label, name, table) => {
    const f = field(label, { name, options: choices(table) });
    f.lastChild.value = set[name];
    const note = h('p.quiet.small-note', null, table[set[name]].text);
    f.lastChild.addEventListener('change', () => { note.textContent = table[f.lastChild.value]?.text || ''; });
    return h('div', null, f, note);
  };
  const switches = h('fieldset.id-switches', null, h('legend', null, 'Show on your ID'),
    ID_ORDER.filter((k) => k !== 'works' || me.character?.cls === 'blacksmith').map((k) => h('label.id-switch', null,
      h('input', { type: 'checkbox', name: `shown.${k}`, checked: set.shown[k] }),
      h('span', null, h('strong', null, ID_PARTS[k].name), h('span.quiet', null, ID_PARTS[k].text)))));
  const seen = h('dl.id-lines', null, idLines(me.seenAs).map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, v))));
  return h('section.id-card', null,
    h('h2', null, 'Your ID'),
    h('p', null, 'Choose who can open your ID and what it shows. Other players see only what you leave switched on, in the game and on this website. Your character in the world still carries what it holds and wears.'),
    form('id-form', [
      h('div.id-picks', null, pick('Who can open your ID', 'privacy', PRIVACY), pick('Who can invite you to a party', 'partyInvites', PARTY_INVITES), pick('Who sees you on their map', 'shareLocation', SHARE_LOCATION)),
      switches,
    ], {
      label: 'Save',
      async send(body, el) {
        const shown = Object.fromEntries(ID_ORDER.map((k) => [k, !!el.elements[`shown.${k}`]?.checked]).filter(([k]) => el.elements[`shown.${k}`]));
        const r = await api('site/settings', { privacy: body.privacy, partyInvites: body.partyInvites, shareLocation: body.shareLocation, shown });
        me.settings = r.settings;
        me.seenAs = r.preview;
        redraw();
      },
    }),
    h('div.id-preview', null, h('h3', null, set.privacy === 'private' ? 'Nobody else can open your ID' : `What ${set.privacy === 'public' ? 'other players' : 'your friends'} see`), seen));
}

function achievements(me) {
  const earned = me.earned || {};
  const have = ACHIEVEMENTS.filter((a) => earned[a.id]).length;
  return h('section.achievements', null,
    h('h2', null, 'Achievements'),
    h('p', null, `${have} of ${ACHIEVEMENTS.length} earned. They stay with your account, whatever becomes of your character.`),
    GROUPS.map((g) => h('section.achievement-group', null, h('h3', null, g.name),
      h('ul.achievement-list', null, ACHIEVEMENTS.filter((a) => a.group === g.id).map((a) => {
        const p = progressOf(a, me.facts);
        const done = !!earned[a.id];
        return h(`li.achievement${done ? '.earned' : ''}`, null,
          h('span.achievement-mark', { 'aria-hidden': 'true' }, done ? '✦' : '✧'),
          h('div', null,
            h('p.achievement-name', null, a.name),
            h('p.achievement-text', null, a.text),
            done ? h('p.achievement-when', null, `Earned ${day(earned[a.id])}`)
              : a.goal > 1 ? h('p.achievement-when', null, `${number(p.have)} of ${number(a.goal)}`, h('span.bar.thin', { 'aria-hidden': 'true' }, h('span', { style: { '--share': String(p.share) } }))) : null));
      })))));
}

// Deleting the account for good: the password and the username typed again (the same as in the game)
function deleting(me) {
  const gone = h('p', { role: 'status' });
  return h('section.danger-zone', null,
    h('h2', null, 'Delete your account'),
    h('p', null, 'This deletes your account, your character and everything they own (items, coins, land, houses, pets, friends and messages) straight away, and from backups within 30 days. ', h('strong', null, 'It cannot be undone.')),
    h('p', null, 'You can read what the game keeps about you in the ', h('a', { href: address('legal', ['privacy']) }, 'Privacy Policy'), '.'),
    h('details', null, h('summary', null, 'Delete my account'),
      form('delete-account', [
        field('Password', { name: 'password', type: 'password', autocomplete: 'current-password', required: true }),
        field(`Type your username (${me.account.username}) to confirm`, { name: 'confirm', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, required: true }),
      ], {
        label: 'Delete my account for good',
        async send({ password, confirm }) {
          await api('account/delete', { password, confirm });
          token.remove();
          gone.textContent = 'Your account was deleted. Goodbye, traveller.';
          setTimeout(() => { session.set(null); location.hash = '#/'; }, 2000);
        },
      })),
    gone);
}

const sheet = (me, stops, redraw) => [
  about(me, redraw),
  character(me.character, stops),
  idCard(me, redraw),
  h('section.record', null, h('h2', null, 'Colosseum'),
    h('div.figures', null, figure(number(me.record.wins), 'Duels won'), figure(number(me.record.losses), 'Duels lost'), figure(number(me.record.cups), 'Championships')),
    h('p', null, h('a', { href: address('invitations') }, 'See your challenges'))),
  achievements(me),
  deleting(me),
];

export default function profile() {
  return accountPage('Profile', 'Sign in with your game account to see your character and your achievements.', (me) => {
    const el = h('div.profile');
    const stops = [];
    let gone = false, now = me;
    const end = () => { for (const stop of stops.splice(0)) stop(); };
    const draw = () => { if (gone) return; end(); fill(el, ...sheet(now, stops, draw)); };
    draw();
    // what is known is shown at once, then brought up to date
    session.refresh().then((fresh) => { if (fresh && !fresh.limited) { now = fresh; draw(); } });
    return { el, leave() { gone = true; end(); } };
  });
}
