// What a player says about themselves on the website (public/site, the Profile page): a picture, a
// few lines and how they like to play. Their friends can see it; nobody else can.
const db = require('./db');
const characters = require('./characters');
const moderation = require('./moderation');
const P = require('../public/js/data/profile.mjs');
const { ITEMS } = require('../public/js/data/items.mjs');
const { lookCode } = require('../public/js/data/forgeprint.mjs');
const { ageOf } = require('../public/js/data/birth.mjs');
const { cleanCountry } = require('../public/js/data/countries.mjs');
const { rankFor } = require('../public/js/data/game-data.mjs');
const S = require('../public/js/data/social.mjs');
const ID = require('../public/js/data/idcard.mjs');

const about = (acc, row) => ({ bio: row?.bio || '', style: row?.style || null, country: acc.country || null, picture: row?.picture || null });
const own = async (acc) => about(acc, await db.get('SELECT bio, style, picture FROM profiles WHERE account_id = ?', acc.id));

// what it takes to draw the character as the game does (the body and what it wears). For someone
// else's eyes (`forOthers`), the weapon and the armour are left out when the player hid them on their ID.
function looksOf(c, forOthers = false) {
  const gear = {};
  const on = ID.shownOf(c);
  for (const [slot, uid] of Object.entries(c.equipped || {})) {
    if (forOthers && (slot === 'weapon' ? !on.weapon : !on.armour)) continue;
    const e = uid && (c.inventory || []).find((s) => s.uid === uid);
    if (e && ITEMS[e.id]) gear[slot] = { id: e.id, plus: e.plus || 0, ...(e.inl ? { inl: e.inl } : {}), ...((l) => (l ? { look: l } : {}))(slot === 'weapon' && lookCode(ITEMS[e.id], e)) };
  }
  return { race: c.race, form: c.form, stage: c.stage || 0, look: c.look || {}, age: ageOf(c), gear };
}

async function save(acc, body) {
  const bio = String(body.bio ?? '').replace(/\s+/g, ' ').trim();
  const trouble = P.bioTrouble(bio);
  if (trouble) return { error: trouble };
  // a bio is checked like the chat: a strong bad word is a strike
  const said = await moderation.check(acc, bio, 'profile');
  if (said.banned) return { error: said.banned, banned: true };
  const country = body.country ? cleanCountry(body.country) : null;
  if (body.country && !country) return { error: 'Choose a country from the list.' };
  await db.run(`INSERT INTO profiles (account_id, bio, style) VALUES (?, ?, ?)
    ON CONFLICT (account_id) DO UPDATE SET bio = excluded.bio, style = excluded.style`, acc.id, said.text, P.cleanStyle(body.style));
  await db.run('UPDATE accounts SET country = ? WHERE id = ?', country, acc.id);
  return { ok: true, profile: await own({ ...acc, country }) };
}

// a small square JPEG, or `remove`
async function picture(acc, { image, remove }) {
  let data = null;
  if (!remove) {
    if (typeof image !== 'string' || image.length > P.PICTURE_MAX || !/^[A-Za-z0-9+/]+=*$/.test(image)) return { error: 'That picture is too large. Please try another one.' };
    const bytes = Buffer.from(image, 'base64');
    if (bytes.length < 100 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return { error: 'That file is not a picture this page can use.' };
    data = `data:image/jpeg;base64,${bytes.toString('base64')}`;
  }
  await db.run('INSERT INTO profiles (account_id, picture) VALUES (?, ?) ON CONFLICT (account_id) DO UPDATE SET picture = excluded.picture', acc.id, data);
  return { ok: true, profile: await own(acc) };
}

// a friend's page
async function friend(acc, name) {
  const them = await db.get('SELECT id, username, country, created_at FROM accounts WHERE lower(username) = lower(?)', String(name || ''));
  const linked = them && await db.get('SELECT 1 AS yes FROM friends WHERE accepted = 1 AND ((a = ? AND b = ?) OR (a = ? AND b = ?))', acc.id, them.id, them.id, acc.id);
  if (!linked) return { error: 'You can only see the pages of your friends.' };
  const c = await characters.load(them.id);
  return {
    ok: true, username: them.username, joined: Date.parse(them.created_at) || null, ...about(them, await db.get('SELECT bio, style, picture FROM profiles WHERE account_id = ?', them.id)),
    character: c ? idCharacter(c) : null,
  };
}

// the character on someone else's screen: only the parts of the ID its player left switched on
function idCharacter(c) {
  const on = ID.shownOf(c);
  const s = S.statusSummary(c);
  return {
    name: c.name, race: c.race, cls: c.cls,
    level: on.level ? c.level || 1 : null, rank: on.level ? rankFor(c.level || 1) : null,
    stats: s.stats, weapon: s.weapon, power: s.power, titles: s.titles, looks: looksOf(c, true),
  };
}

// The settings a player keeps on the website: who can open their ID, which parts it shows, and the
// other "who may" choices that the game's Status window also has (one setting each, kept on the character).
const settingsOf = (c) => ({
  privacy: S.privacyOf(c), partyInvites: S.partyInvitesOf(c), shareLocation: S.shareLocationOf(c), shown: ID.shownOf(c),
});
async function settings(acc, body = {}) {
  const c = await characters.load(acc.id);
  if (!c) return { error: 'Your account has no character yet.' };
  if (body.privacy !== undefined && !S.PRIVACY[body.privacy]) return { error: 'Choose Public, Friends only or Private.' };
  if (body.partyInvites !== undefined && !S.PARTY_INVITES[body.partyInvites]) return { error: 'Choose Anyone or Friends only.' };
  if (body.shareLocation !== undefined && !S.SHARE_LOCATION[body.shareLocation]) return { error: 'Choose My friends or Nobody.' };
  if (body.privacy) c.privacy = body.privacy;
  if (body.partyInvites) c.partyInvites = body.partyInvites;
  if (body.shareLocation) c.shareLocation = body.shareLocation;
  const shown = ID.cleanShown(body.shown);
  if (shown) c.shown = { ...ID.shownOf(c), ...shown };
  await characters.store(acc.id, c);
  return { ok: true, settings: settingsOf(c), preview: idCharacter(c) };
}

module.exports = { own, looksOf, save, picture, friend, settings, settingsOf, idCharacter };
