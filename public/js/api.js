// Talks to the game server. If no server is reachable (for example, a static preview page),
// it falls back to a preview mode that keeps accounts in this browser only.
import * as boughtData from './data/boughtcore.mjs';
import * as coreData from './data/corepowers.mjs';
import { rebornWith, growUp, changeClass, changeRace, awakenClass } from './data/game-data.mjs';
import { deathOutcome } from './data/life.mjs';
import { WEEK_MS, changeBlocked, CLASS_CHANGE, RACE_CHANGE } from './data/standing.mjs';
import { moneyWords } from './data/money.mjs';
import * as birthData from './data/birth.mjs';
import * as P from './data/citypass.mjs';
import { setServerNow } from './data/clock.mjs';
import * as uniqueData from './data/unique.mjs';
import { moveToNewWorld } from './data/world-layout.mjs';
import { checkBirthdate, ageOf, ageRules, MIN_AGE, TOO_YOUNG } from './data/birthdate.mjs';
import { TERMS_VERSION } from './data/terms.mjs';
import { checkText } from './data/social.mjs';
import { checkEmailShape } from './data/emailcheck.mjs';
import * as A from './data/artifacts.mjs';
import * as WB from './data/worldbosses.mjs';
import { FIRST_SERVER, isGender, whoFor, genderBlock } from './data/servers.mjs';
// The preview has no real servers: a men's one and a women's one, both in this browser
const PREVIEW_SERVERS = [FIRST_SERVER, { ...FIRST_SERVER, code: 'GULF-W1', name: 'Gulf Sisters 1', who: 'women', sort: 1 }];
const previewServerFor = (gender) => PREVIEW_SERVERS.find((s) => s.who === whoFor(gender)) || FIRST_SERVER;
import { riftById, breakRaids, canBuy as canBuyRift } from './data/rifts.mjs';

const TOKEN_KEY = 'ar.token';

const storage = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* storage blocked */ } },
  remove(key) { try { localStorage.removeItem(key); } catch { /* storage blocked */ } },
};

// The sign-in token: kept in this browser only when the player asks to stay signed in;
// otherwise it lasts until the tab is closed.
const token = {
  get() { try { return sessionStorage.getItem(TOKEN_KEY) || storage.get(TOKEN_KEY); } catch { return storage.get(TOKEN_KEY); } },
  set(value, remember) {
    this.remove();
    if (remember) storage.set(TOKEN_KEY, value);
    else { try { sessionStorage.setItem(TOKEN_KEY, value); } catch { storage.set(TOKEN_KEY, value); } }
  },
  remove() { storage.remove(TOKEN_KEY); try { sessionStorage.removeItem(TOKEN_KEY); } catch { /* blocked */ } },
};

// Not enough coins for something: the game shows "Insufficient funds" on screen
// (`need` is the price in Copper; the server sends it with its "You need …" message)
function poor(text, need = null) {
  if (need != null) window.dispatchEvent(new CustomEvent('ar-no-funds', { detail: { need } }));
  return new Error(text);
}
// The game reloads itself (logging out, a new class, the character gone): the browser's
// "Leave site?" question is for players closing the game, not for these (see world.js askLeave)
export function leaveQuietly() { window.dispatchEvent(new Event('ar-leaving')); }
async function request(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const t = token.get();
  if (t) headers.Authorization = `Bearer ${t}`;
  const text = body && JSON.stringify(body);
  // while the page is closing or hidden, a save is sent so that it still arrives after the tab is
  // gone (browsers only let small ones, under 64 KB, go that way)
  const keepalive = (closing || document.visibilityState === 'hidden') && (!text || text.length < 60000);
  const res = await fetch(path, { method, headers, body: text, keepalive });
  const data = await res.json().catch(() => ({}));
  // the game's owner changed this character after it was loaded: the game takes the change in where you
  // stand (main.js adminTake) instead of saving its older copy over it
  if (res.status === 409 && data.adminChanged) window.dispatchEvent(new Event('ar-admin-change'));
  // the game's terms changed (or the age rules stop this account) while playing: back to the title
  // screen, which asks for them (once, so a refusal can't loop)
  if (res.status === 403 && (data.needsTerms || data.tooYoung) && path !== 'api/me') {
    let again = false;
    try { again = sessionStorage.getItem('ar.terms-reload') === '1'; sessionStorage.setItem('ar.terms-reload', '1'); } catch { /* blocked */ }
    if (!again) { leaveQuietly(); location.reload(); }
  }
  // banned while playing: back to the title screen, where signing in shows why
  if (res.status === 403 && data.banned && path !== 'api/me') { token.remove(); leaveQuietly(); location.reload(); }
  if (!res.ok) {
    const err = poor(data.error || 'Something went wrong. Please try again.', data.need ?? null);
    if (data.goTo) err.goTo = data.goTo; // (the account is on another of the game's servers: its address)
    throw err;
  }
  // remember which admin change the loaded character has, so saves can say so
  const ch = ['api/me', 'api/signin', 'api/signin/code', 'api/signup'].includes(path) ? data.account?.character : path === 'api/character' ? data.character : null;
  if (ch && typeof ch === 'object') adminRev = Number(ch.adminRev) || 0;
  return data;
}
let adminRev = 0;
// the page is being closed or refreshed (set before the game's own leaving saves run, as this file
// is loaded first; a refresh can still count as a visible page at that moment)
let closing = false;
addEventListener('pagehide', () => { closing = true; });
addEventListener('pageshow', () => { closing = false; }); // (come back with the browser's Back button)
// which of the owner's changes this game has taken in (the server says when there is a newer one)
export const adminRevision = () => adminRev;

// ---------- private cloud saves ----------
// Inside the private preview page, accounts, characters and land are also kept in the page's own
// database, so they survive on any device the owner opens the game on. This browser keeps a copy
// and the database is brought up to date a few seconds after each change.
let cloud = null;
const cloudKey = (email) => email.toLowerCase().replace(/[^a-z0-9_.@+~:-]/g, '_');
const pushTimers = new Map();
const pushing = new Map();
const waiting = new Map(); // path -> latest body not yet sent
function cloudPush(path, body) {
  if (!cloud) return;
  waiting.set(path, JSON.parse(JSON.stringify(body)));
  clearTimeout(pushTimers.get(path));
  // (the page is closing or hidden: at once, as it may not be there in 2.5 s)
  if (document.visibilityState === 'hidden') { send(path); return; }
  pushTimers.set(path, setTimeout(() => send(path), 2500));
}
async function send(path) {
  clearTimeout(pushTimers.get(path));
  // one write at a time to each document
  await pushing.get(path);
  const body = waiting.get(path);
  if (!body) return;
  waiting.delete(path);
  const p = cloud.doc(path).set(body).catch((e) => console.warn('Cloud save failed', e?.code || e));
  pushing.set(path, p);
}
// send everything at once when the page is being closed or hidden
const flush = () => { for (const path of [...waiting.keys()]) send(path); };
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
// the newer copy of an account wins (characters carry savedAt; a new character beats none)
const stamp = (a) => a?.updatedAt || a?.character?.savedAt || 0;
async function cloudStart() {
  try {
    if (!window.claude?.use) return;
    const db = await Promise.race([window.claude.use('db'), new Promise((r) => setTimeout(() => r(null), 8000))]);
    if (!db) return;
    const [accSnap, landSnap, caveSnap, kingSnap, oilSnap] = await Promise.all([db.collection('accounts').get(), db.doc('world/lands').get(), db.doc('world/caves').get(), db.doc('world/kings').get(), db.doc('world/oil').get().catch(() => null)]);
    cloud = db;
    const local = preview.accounts();
    const merged = new Map(local.map((a) => [cloudKey(a.email), a]));
    for (const d of accSnap.docs) {
      const remote = d.data();
      const mine = merged.get(d.id);
      if (!mine || stamp(remote) > stamp(mine) || (remote.character && !mine.character)) merged.set(d.id, remote);
    }
    const list = [...merged.values()];
    storage.set('ar.preview.accounts', JSON.stringify(list));
    // accounts only on this device (made before the cloud) are copied up
    const remoteIds = new Set(accSnap.docs.map((d) => d.id));
    for (const a of list) {
      const k = cloudKey(a.email);
      const remote = accSnap.docs.find((d) => d.id === k)?.data();
      if (!remoteIds.has(k) || stamp(a) > stamp(remote)) await db.doc(`accounts/${k}`).set(JSON.parse(JSON.stringify(a))).catch(() => {});
    }
    const remotePlots = landSnap.exists ? landSnap.data().plots || [] : [];
    const plots = [...remotePlots];
    for (const p of previewLand.all()) if (!plots.some((q) => q.ix === p.ix && q.iz === p.iz)) plots.push(p);
    storage.set('ar.preview.lands', JSON.stringify(plots));
    if (plots.length !== remotePlots.length) await db.doc('world/lands').set({ plots }).catch(() => {});
    const remoteCaves = caveSnap.exists ? caveSnap.data().caves || [] : [];
    const caves = [...remoteCaves];
    for (const c of previewCaves.all()) if (!caves.some((q) => q.cave === c.cave)) caves.push(c);
    storage.set('ar.preview.caves', JSON.stringify(caves));
    if (caves.length !== remoteCaves.length) await db.doc('world/caves').set({ caves }).catch(() => {});
    // the charts of the uncharted lands: whoever charted a land first keeps it
    const chartSnap = await db.doc('world/charts').get().catch(() => null);
    const remoteCharts = chartSnap?.exists ? chartSnap.data().charts || {} : {};
    const charts = { ...previewCharts.all(), ...remoteCharts };
    storage.set('ar.preview.charts', JSON.stringify(charts));
    if (Object.keys(charts).length !== Object.keys(remoteCharts).length) await db.doc('world/charts').set({ charts }).catch(() => {});
    // oil derricks: the copy with the latest collection wins
    const wells = new Map(previewOil.all().map((w) => [w.id, w]));
    for (const w of (oilSnap?.exists ? oilSnap.data().wells || [] : [])) if (!wells.has(w.id) || (w.last || 0) > (wells.get(w.id).last || 0)) wells.set(w.id, w);
    storage.set('ar.preview.oil', JSON.stringify([...wells.values()]));
    // the Monster Kings' courts: the one with the latest change to its throne wins
    const remoteCourts = kingSnap.exists ? kingSnap.data().courts || [] : [];
    const courts = new Map(previewKings.saved().map((c) => [c.race, c]));
    for (const c of remoteCourts) if (!courts.has(c.race) || (c.slainAt || 0) >= (courts.get(c.race).slainAt || 0)) courts.set(c.race, c);
    storage.set('ar.preview.kings', JSON.stringify([...courts.values()]));
  } catch (e) {
    console.warn('Cloud saves are off for this visit', e?.code || e);
    cloud = null;
  }
}
export const cloudSaves = () => !!cloud;

// Accounts made before email was required keep this stand-in and are asked to add a real one.
// In the preview the stand-in stays the account's key (its place in the page's database), and the
// real email is kept beside it as `mail`.
const NO_EMAIL = '@no-email.local';
const shownEmail = (email) => (email && email.endsWith(NO_EMAIL) ? '' : email);
const realEmail = (a) => a.mail || shownEmail(a.email);

// Preview mode: no email is really sent. Each code is handed back as `previewCode` and shown on
// screen instead, so every step can be tried. (The live game never does this.)
const previewCodes = new Map(); // ticket -> { email, kind, code, expires, tries, data }
function previewCode(acc, kind, data = null) {
  for (const [t, c] of previewCodes) if (c.email === acc.email && c.kind === kind) previewCodes.delete(t);
  const ticket = [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e6).padStart(6, '0');
  previewCodes.set(ticket, { email: acc.email, kind, code, data, expires: Date.now() + 15 * 60 * 1000, tries: 0 });
  return { ticket, code };
}
async function usePreviewCode(ticket, kind, code, check = null) {
  const c = previewCodes.get(ticket);
  if (!c || c.kind !== kind || c.expires < Date.now()) throw new Error('That code has run out. Please ask for a new one.');
  if (c.tries >= 5) throw new Error('Too many wrong codes. Please ask for a new one.');
  code = String(code || '').replace(/\D/g, '');
  if (!(check ? await check(code) : code === c.code)) { c.tries++; throw new Error('That code isn\'t right. Check it and try again.'); }
  previewCodes.delete(ticket);
  return c;
}
const hideEmail = (email) => email.replace(/^(.{1,2})[^@]*(@.*)$/, (m, a, b) => `${a}****${b}`);
const previewAccount = (a) => ({
  email: realEmail(a), username: a.username, character: a.character, emailVerified: !!a.verified, needsEmail: !realEmail(a),
  twofa: a.twofa || null, mail: true, preview: true,
  birthdate: a.birthdate || null, age: ageOf(a.birthdate), needsBirthdate: !a.birthdate, keys: a.keys || null, tutorialDone: !!a.tutorialDone,
  ...ageRules(a.birthdate), termsVersion: a.terms || 0, needsTerms: (a.terms || 0) < TERMS_VERSION,
  server: ((s) => ({ code: s.code, name: s.name, continent: s.continent, region: s.region, who: s.who }))(previewServerFor(a.gender)),
  gender: a.gender || null, needsGender: !a.gender, wrongServer: false, notice: null,
});

// Authenticator-app codes (TOTP, the same as server/totp.js), for the preview
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function unbase32(s) {
  let bits = 0, val = 0; const out = [];
  for (const ch of s.toUpperCase().replace(/[^A-Z2-7]/g, '')) { val = (val << 5) | B32.indexOf(ch); bits += 5; if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } }
  return new Uint8Array(out);
}
function newSecret() {
  let bits = 0, val = 0, out = '';
  for (const b of crypto.getRandomValues(new Uint8Array(20))) { val = (val << 8) | b; bits += 8; while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } }
  return out;
}
async function totpCheck(secret, code) {
  if (!secret || code.length !== 6) return false;
  const key = await crypto.subtle.importKey('raw', unbase32(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const step = Math.floor(Date.now() / 30000);
  for (const d of [-1, 0, 1]) {
    const msg = new DataView(new ArrayBuffer(8));
    msg.setUint32(4, step + d);
    const h = new Uint8Array(await crypto.subtle.sign('HMAC', key, msg.buffer));
    const o = h[19] & 15;
    const n = (((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1e6;
    if (String(n).padStart(6, '0') === code) return true;
  }
  return false;
}
const totpUri = (secret, username) => `otpauth://totp/${encodeURIComponent(`Corecrown:${username}`)}?secret=${secret}&issuer=${encodeURIComponent('Corecrown')}&digits=6&period=30`;

// Preview mode: the same rules as the server, stored in localStorage (and the cloud, when there is one).
const preview = {
  accounts() { try { return JSON.parse(storage.get('ar.preview.accounts')) || []; } catch { return []; } },
  save(list, changed) {
    if (changed) changed.updatedAt = Date.now();
    storage.set('ar.preview.accounts', JSON.stringify(list));
    if (changed) cloudPush(`accounts/${cloudKey(changed.email)}`, changed);
  },
  emailTaken(email, me = null) {
    email = email.toLowerCase();
    return this.accounts().some((a) => a !== me && a.email !== me?.email && (a.email.toLowerCase() === email || (a.mail || '').toLowerCase() === email));
  },
  async signUp({ email, password, username, remember, country, birthdate, terms, gender, server }) {
    if (!isGender(gender)) throw new Error('Please choose Male or Female. Men and women play on separate servers.');
    const s = PREVIEW_SERVERS.find((x) => x.code === server) || previewServerFor(gender);
    if (genderBlock(s, gender)) throw new Error(genderBlock(s, gender));
    email = (email || '').trim(); username = username.trim();
    if (password.length < 8) throw new Error('Your password needs at least 8 characters.');
    if (!/^[A-Za-z0-9_]{3,16}$/.test(username)) throw new Error('Usernames are 3 to 16 letters, numbers or underscores.');
    if (checkText(username).words.length) throw new Error('Please choose a username without bad words.');
    const born = checkBirthdate(birthdate);
    if (born.error) throw new Error(born.error);
    if (ageOf(born.date) < MIN_AGE) throw new Error(TOO_YOUNG);
    if (Number(terms) !== TERMS_VERSION) throw new Error('Please tick the box to accept the game\'s policies to make an account.');
    // a real email (the same check as the server's, without its DNS look-up and full throwaway list)
    const real = checkEmailShape(email);
    if (real.error) throw new Error(real.error);
    const list = this.accounts();
    if (this.emailTaken(email)) throw new Error('An account with this email already exists. Try signing in.');
    if (list.some((a) => a.username.toLowerCase() === username.toLowerCase())) throw new Error('That username is taken. Please choose another.');
    const digest = await sha256(password);
    const acc = { email, username, digest, character: null, country: country || null, verified: false, welcomed: true, birthdate: born.date, terms: TERMS_VERSION, termsAt: Date.now(), gender };
    list.push(acc);
    this.save(list, acc);
    token.set(`preview:${email}`, remember);
    return { account: previewAccount(acc), isNew: true };
  },
  find(login) {
    login = (login || '').trim().toLowerCase();
    return this.accounts().find((a) => a.email.toLowerCase() === login || (a.mail || '').toLowerCase() === login || a.username.toLowerCase() === login);
  },
  async signIn({ login, password, remember }) {
    const digest = await sha256(password);
    const acc = this.find(login);
    if (!acc || acc.digest !== digest) throw new Error('That username or email and password don\'t match an account.');
    if (acc.twofa) {
      pendingRemember = remember;
      const c = previewCode(acc, 'signin', acc.twofa);
      return { twofa: acc.twofa, ticket: c.ticket, sentTo: acc.twofa === 'email' ? hideEmail(realEmail(acc)) : null, canEmail: !!acc.verified, previewCode: acc.twofa === 'email' ? c.code : null };
    }
    return this.enter(acc, remember);
  },
  enter(acc, remember) {
    token.set(`preview:${acc.email}`, remember);
    if (moveToNewWorld(acc.character)) preview.save(preview.accounts().map((a) => (a.email === acc.email ? acc : a)), acc);
    const account = previewAccount(acc), real = realEmail(acc) && checkEmailShape(realEmail(acc));
    if (real?.error) account.emailProblem = real.error;
    return { account, isNew: false };
  },
};
let pendingRemember = false;

// Preview mode: find the signed-in preview account and change it in place
function updatePreviewAccount(change) {
  const email = (token.get() || '').replace(/^preview:/, '');
  const list = preview.accounts();
  const acc = list.find((a) => a.email === email);
  if (!acc) throw new Error('Please sign in again.');
  const result = change(acc, list);
  preview.save(list, acc);
  return result;
}

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

let previewMode = null;
let modeCheck = null;
export function isPreviewMode() {
  modeCheck ??= (async () => {
    try {
      const res = await fetch('api/health');
      const data = res.ok ? await res.json() : {};
      previewMode = !data.ok;
      if (data.now) setServerNow(data.now); // share the server's clock for day and night
    } catch {
      previewMode = true;
    }
    if (previewMode) await cloudStart();
    return previewMode;
  })();
  return modeCheck;
}

// Preview mode only: the accounts saved in this browser (without their scrambled passwords)
export function deviceAccounts() {
  if (previewMode !== true) return null;
  return preview.accounts().map(({ email, mail, username, character: c }) => ({
    email: realEmail({ email, mail }), username, character: c && { name: c.name, race: c.race, cls: c.cls, level: c.level || 1, coins: c.coins || 0 },
  }));
}

// The official servers a new player chooses from: { servers, mine } (the preview has a men's and a
// women's one). `code`: a private Realm's code typed by the player (Realms are left out otherwise).
export async function servers(code = '') {
  if (await isPreviewMode()) return { servers: PREVIEW_SERVERS.map((s) => ({ ...s, online: 1, accounts: preview.accounts().filter((a) => previewServerFor(a.gender).code === s.code).length })), mine: FIRST_SERVER.code };
  return request(code ? `api/servers?code=${encodeURIComponent(code)}` : 'api/servers');
}

// `remember` (the "Keep me signed in" box) decides whether this browser keeps the sign-in
export async function signUp({ remember, ...fields }) {
  if (await isPreviewMode()) return preview.signUp({ ...fields, remember });
  const data = await request('api/signup', { method: 'POST', body: fields });
  token.set(data.token, remember);
  return data;
}

// With 2-step sign-in on, the answer has `twofa` and a `ticket` instead: then call signInCode
export async function signIn({ remember, ...fields }) {
  if (await isPreviewMode()) return preview.signIn({ ...fields, remember });
  const data = await request('api/signin', { method: 'POST', body: fields });
  if (data.twofa) { pendingRemember = remember; return data; }
  token.set(data.token, remember);
  return data;
}

export async function signInCode(ticket, code) {
  if (await isPreviewMode()) {
    const c = previewCodes.get(ticket);
    const acc = c && preview.accounts().find((a) => a.email === c.email);
    await usePreviewCode(ticket, 'signin', code, c?.data === 'app' ? (x) => totpCheck(acc?.totp, x) : null);
    return preview.enter(acc, pendingRemember);
  }
  const data = await request('api/signin/code', { method: 'POST', body: { ticket, code } });
  token.set(data.token, pendingRemember);
  return data;
}

// lost the phone with the authenticator app: the code by email instead
export async function signInByEmail(ticket) {
  if (await isPreviewMode()) {
    const c = previewCodes.get(ticket);
    const acc = c && preview.accounts().find((a) => a.email === c.email);
    if (!acc) throw new Error('This sign-in has run out. Please sign in again.');
    if (!acc.verified) throw new Error('This account has no confirmed email to send a code to.');
    previewCodes.delete(ticket);
    const n = previewCode(acc, 'signin', 'email');
    return { twofa: 'email', ticket: n.ticket, sentTo: hideEmail(realEmail(acc)), previewCode: n.code };
  }
  return request('api/signin/by-email', { method: 'POST', body: { ticket } });
}

// the email that confirms the address (optional): send it (again), or confirm with its code (or its link's ticket)
export async function sendVerify() {
  if (await isPreviewMode()) {
    return updatePreviewAccount((acc) => {
      if (!realEmail(acc)) throw new Error('Please add your email first.');
      if (acc.verified) return { ok: true, already: true };
      const c = previewCode(acc, 'verify');
      return { ok: true, sentTo: hideEmail(realEmail(acc)), previewCode: c.code };
    });
  }
  return request('api/email/send', { method: 'POST' });
}
export async function verifyEmail({ ticket = null, code }) {
  if (await isPreviewMode()) {
    let t = ticket;
    const me = (token.get() || '').replace(/^preview:/, '');
    if (!t) for (const [k, c] of previewCodes) if (c.email === me && c.kind === 'verify') t = k;
    const c = await usePreviewCode(t, 'verify', code);
    const list = preview.accounts();
    const acc = list.find((a) => a.email === c.email);
    acc.verified = true; acc.welcomed = true;
    preview.save(list, acc);
    return { ok: true, account: previewAccount(acc) };
  }
  return request('api/email/verify', { method: 'POST', body: { ticket, code } });
}
export async function setEmail(email, password = '') {
  email = String(email || '').trim();
  if (await isPreviewMode()) {
    const real = checkEmailShape(email);
    if (real.error) throw new Error(real.error);
    const digest = await sha256(password);
    return updatePreviewAccount((acc) => {
      if (realEmail(acc) && acc.digest !== digest) throw new Error('Your password isn\'t right.');
      if (realEmail(acc).toLowerCase() === email.toLowerCase()) throw new Error('That is already your email.');
      if (preview.emailTaken(email, acc)) throw new Error('Another account already uses this email.');
      acc.mail = email; acc.verified = false;
      if (acc.twofa === 'email') acc.twofa = null;
      return { ok: true, account: previewAccount(acc) };
    });
  }
  return request('api/email/set', { method: 'POST', body: { email, password } });
}

// the birth date, for accounts from before it was asked (once saved, only an admin can change it)
export async function setBirthdate(birthdate) {
  if (await isPreviewMode()) {
    const born = checkBirthdate(birthdate);
    if (born.error) throw new Error(born.error);
    return updatePreviewAccount((acc) => {
      if (acc.birthdate) throw new Error('Your birth date is already saved. If it is wrong, ask the game\'s owner.');
      acc.birthdate = born.date;
      return { ok: true, account: previewAccount(acc) };
    });
  }
  return request('api/birthdate', { method: 'POST', body: { birthdate } });
}

// Men and women play on separate servers: an account from before gives its gender once. The answer has
// `account`, or `moved` ({ code, name, url }: the account went to a server for its gender), or
// `waiting` (no server for it is open yet).
export async function setGender(gender) {
  if (await isPreviewMode()) {
    if (!isGender(gender)) throw new Error('Please choose Male or Female.');
    return updatePreviewAccount((acc) => {
      if (acc.gender) throw new Error('Your gender is already saved. It can\'t be changed.');
      acc.gender = gender;
      return { ok: true, account: previewAccount(acc) };
    });
  }
  return request('api/gender', { method: 'POST', body: { gender } });
}
// An account on a server that isn't for its gender asks again to be moved
export async function moveToMyServer() {
  if (await isPreviewMode()) return updatePreviewAccount((acc) => ({ ok: true, account: previewAccount(acc) }));
  return request('api/gender/move', { method: 'POST', body: {} });
}
// The one-time message (the warning after being moved) was read
export async function noticeSeen() {
  if (await isPreviewMode()) return { ok: true };
  return request('api/notice/seen', { method: 'POST', body: {} });
}

// the game's terms and privacy policy were read and accepted (data/terms.mjs)
export async function acceptTerms(version) {
  if (await isPreviewMode()) return updatePreviewAccount((acc) => { acc.terms = version; acc.termsAt = Date.now(); return { ok: true, account: previewAccount(acc) }; });
  const r = await request('api/terms', { method: 'POST', body: { version } });
  try { sessionStorage.removeItem('ar.terms-reload'); } catch { /* blocked */ }
  return r;
}

// the tutorial for new players was finished or skipped: it isn't shown again on this account
export async function setTutorialDone() {
  if (await isPreviewMode()) return updatePreviewAccount((acc) => { acc.tutorialDone = true; return { ok: true }; });
  return request('api/tutorial', { method: 'POST', body: {} });
}

// the player's keys (Settings → Controls), kept with the account
export async function saveKeys(keys) {
  if (await isPreviewMode()) return updatePreviewAccount((acc) => { acc.keys = keys; return { ok: true }; });
  return request('api/keys', { method: 'POST', body: { keys } });
}

// a signed-in player changes the password: the current one is needed
export async function changePassword(current, password) {
  if (password.length < 8) throw new Error('Your new password needs at least 8 characters.');
  if (await isPreviewMode()) {
    const [old, digest] = await Promise.all([sha256(current), sha256(password)]);
    return updatePreviewAccount((acc) => {
      if (acc.digest !== old) throw new Error('Your current password isn\'t right.');
      acc.digest = digest; return { ok: true };
    });
  }
  return request('api/password', { method: 'POST', body: { current, password } });
}

// "Forgot password?": a code by email, then the new password with that code
export async function forgotPassword(login) {
  if (await isPreviewMode()) {
    const acc = preview.find(login);
    if (!acc || !realEmail(acc)) return { ok: true, ticket: 'none' };
    const c = previewCode(acc, 'reset');
    return { ok: true, ticket: c.ticket, previewCode: c.code };
  }
  return request('api/password/forgot', { method: 'POST', body: { login } });
}
export async function resetPassword({ ticket, code, password }) {
  if (password.length < 8) throw new Error('Your new password needs at least 8 characters.');
  if (await isPreviewMode()) {
    const c = await usePreviewCode(ticket, 'reset', code).catch(() => { throw new Error('That code isn\'t right, or it has run out. Please ask for a new one.'); });
    const list = preview.accounts();
    const acc = list.find((a) => a.email === c.email);
    acc.digest = await sha256(password); acc.verified = true;
    preview.save(list, acc);
    return { ok: true, username: acc.username };
  }
  return request('api/password/reset', { method: 'POST', body: { ticket, code, password } });
}

// 2-step sign-in: by email code, or by an authenticator app (start shows the key, confirm checks its first code)
async function previewWithPassword(password, change) {
  const digest = await sha256(password);
  return updatePreviewAccount((acc) => { if (acc.digest !== digest) throw new Error('Your password isn\'t right.'); return change(acc); });
}
// codes by email: the password first; an email not confirmed yet gets a code ({ confirm: true }),
// and twofaEmail(null, code) then confirms it and turns 2-step sign-in on together
export async function twofaEmail(password, code) {
  if (await isPreviewMode()) {
    const on = (acc) => { acc.twofa = 'email'; delete acc.totp; return { ok: true, account: previewAccount(acc) }; };
    if (code !== undefined) {
      await verifyEmail({ code });
      return updatePreviewAccount(on);
    }
    return previewWithPassword(password, (acc) => {
      if (!realEmail(acc)) throw new Error('Please add your email first.');
      if (acc.verified) return on(acc);
      const c = previewCode(acc, 'verify');
      return { confirm: true, sentTo: hideEmail(realEmail(acc)), previewCode: c.code };
    });
  }
  return request('api/2fa/email', { method: 'POST', body: code !== undefined ? { code } : { password } });
}
export async function twofaAppStart(password) {
  if (await isPreviewMode()) return previewWithPassword(password, (acc) => {
    const secret = newSecret();
    previewCode(acc, 'totp', secret);
    return { ok: true, secret, uri: totpUri(secret, acc.username) };
  });
  return request('api/2fa/app/start', { method: 'POST', body: { password } });
}
export async function twofaAppConfirm(code) {
  if (await isPreviewMode()) {
    const me = (token.get() || '').replace(/^preview:/, '');
    let t = null;
    for (const [k, c] of previewCodes) if (c.email === me && c.kind === 'totp') t = k;
    const secret = previewCodes.get(t)?.data;
    await usePreviewCode(t, 'totp', code, (x) => totpCheck(secret, x));
    return updatePreviewAccount((acc) => { acc.twofa = 'app'; acc.totp = secret; return { ok: true, account: previewAccount(acc) }; });
  }
  return request('api/2fa/app/confirm', { method: 'POST', body: { code } });
}
export async function twofaOff(password) {
  if (await isPreviewMode()) return previewWithPassword(password, (acc) => { acc.twofa = null; delete acc.totp; return { ok: true, account: previewAccount(acc) }; });
  return request('api/2fa/off', { method: 'POST', body: { password } });
}

// the player deletes their own account (password and username typed again); signed out after
export async function deleteAccount(password, confirm) {
  if (await isPreviewMode()) {
    const digest = await sha256(password);
    const email = (token.get() || '').replace(/^preview:/, '');
    const list = preview.accounts();
    const acc = list.find((a) => a.email === email);
    if (!acc) throw new Error('Please sign in again.');
    if (acc.digest !== digest) throw new Error('Your password isn\'t right.');
    if (String(confirm || '').trim().toLowerCase() !== acc.username.toLowerCase()) throw new Error(`Type your username (${acc.username}) to confirm.`);
    preview.save(list.filter((a) => a !== acc));
  } else await request('api/account/delete', { method: 'POST', body: { password, confirm } });
  token.remove();
  return { ok: true };
}

// The highest-level characters
export async function topPlayers() {
  if (await isPreviewMode()) {
    const list = preview.accounts().filter((a) => a.character).map(({ character: c }) => ({ name: c.name, race: c.race, cls: c.cls, side: c.side, level: c.level || 1, exp: c.exp || 0 }));
    return { players: list.sort((a, b) => b.level - a.level || b.exp - a.exp).slice(0, 10) };
  }
  return request('api/top');
}

// The account this browser is still signed in to, or null
export async function resume() {
  const t = token.get();
  if (!t) return null;
  if (await isPreviewMode()) {
    const acc = preview.accounts().find((a) => `preview:${a.email}` === t);
    if (acc && moveToNewWorld(acc.character)) preview.save(preview.accounts().map((a) => (a.email === acc.email ? acc : a)), acc);
    return acc ? { account: previewAccount(acc) } : null;
  }
  try {
    return await request('api/me');
  } catch {
    token.remove(); // the session ended on the server
    return null;
  }
}

// The character as the server has it now, after the game's owner changed it (null: none any more).
// Asking also moves adminRevision on, so the game's next saves are taken.
export async function freshCharacter() {
  if (await isPreviewMode()) return null;
  return (await request('api/me')).account?.character || null;
}

export async function signOut() {
  if (!(await isPreviewMode())) await request('api/signout', { method: 'POST' }).catch(() => {});
  token.remove();
}

export async function createCharacter(choice) {
  if (await isPreviewMode()) {
    return updatePreviewAccount((acc) => {
      if (acc.character) throw new Error('This account already has a character.');
      // born at random into a house of the race's city (the preview keeps no count of full houses)
      const B = birthData;
      const birth = B.rollBirth(choice?.side || null);
      const city = B.BIRTH_CITY[birth.race];
      // birth luck: a noble house, the Common Quarter or the Dump (data/citypass.mjs)
      const onTier = P.housesOnTier(city, P.rollBirthTier());
      const held = acc.fallen?.uniqueSkill ? new Set([acc.fallen.uniqueSkill.name]) : new Set();
      const result = B.bornCharacter(acc.username, birth, { city, house: onTier.length ? onTier[Math.floor(Math.random() * onTier.length)] : Math.floor(Math.random() * B.houseCount(city)) }, { takenUniques: held, appraisal: !held.has('Appraisal') });
      if (result.error) throw new Error(result.error);
      result.character.country = acc.country || null; // the flag chosen at sign-up
      if (acc.fallen) { rebornWith(result.character, acc.fallen); delete acc.fallen; }
      acc.character = result.character;
      return result;
    });
  }
  return request('api/character', { method: 'POST', body: choice });
}

// Marriage between players: your spouse and the proposals waiting for you, and asking or answering
export async function family() {
  if (await isPreviewMode()) return { spouse: previewMe()?.character?.spouse || null, proposals: [], sent: [] };
  return request('api/family');
}
export async function familyAct(body) {
  if (await isPreviewMode()) throw new Error('Marrying another player needs the online game.');
  return request('api/family', { method: 'POST', body });
}

// Appraisal: everything about a player, even the side they secretly serve
export async function appraise(name) {
  if (await isPreviewMode()) {
    const U = await import('./data/unique.mjs');
    const C = await import('./data/cults.mjs');
    if (!U.isAppraisal(previewMe()?.character)) throw new Error('Only the holder of Appraisal can do that.');
    await previewSocial.sync();
    const acc = previewSocial.find(name);
    if (!acc?.character) throw new Error('There is no player with that username.');
    const s = previewSocial.load().cults || C.emptyCults();
    const cult = C.cultOf(s, acc.username);
    const side = cult ? { cult: cult.name, rank: C.CULT_RANKS[C.memberOf(cult, acc.username).rank] } : C.inOrder(s, acc.username) ? { order: C.ORDER_NAME } : null;
    return { player: U.appraisalOf({ ...acc.character, name: acc.username }, side) };
  }
  return request(`api/appraise/${encodeURIComponent(name)}`);
}

// Which cities have the bridges over their moats raised: { raised: { cityId: true } }
export async function cityGates() {
  if (await isPreviewMode()) {
    const read = (k, d) => { try { return JSON.parse(storage.get(k)) || d; } catch { return d; } };
    return { raised: read('ar.preview.gates', {}), ceremonies: read('ar.preview.ceremonies', []) };
  }
  return request('api/cities');
}

// The Ceremony of Revealing at 7: the class is drawn (by the server, or here in the preview)
export async function ceremony() {
  if (await isPreviewMode()) {
    return updatePreviewAccount((acc) => {
      const c = acc.character;
      if (!c || !birthData.ceremonyDue(c)) throw new Error('You are not old enough yet.');
      const city = c.child?.family?.city || 'central';
      growUp(c, birthData.rollClass(c));
      storage.set('ar.preview.ceremonies', JSON.stringify([{ city, name: c.name, race: c.race, cls: c.cls, at: Date.now() }]));
      return { ok: true, character: c };
    });
  }
  return request('api/character/ceremony', { method: 'POST' });
}

// Raise the Unique Skill a rank once a proof of growth is earned (see rankProofs in unique.mjs).
// `live` is the character as the game has it now, for the preview.
export async function rankUp(live) {
  if (await isPreviewMode()) {
    return updatePreviewAccount((acc) => {
      const c = acc.character;
      if (!c?.uniqueSkill || uniqueData.isAppraisal(c)) return { error: 'No ranks to climb.' };
      const u = c.uniqueSkill, raised = u.raised || 0;
      if (uniqueData.rankProofs(live || c).total <= raised) return { error: 'Not yet.' };
      const born = u.born || uniqueData.rankOf(u);
      const next = uniqueData.climbedRank(born, raised + 1);
      if (next === uniqueData.rankOf(u)) return { error: 'It is already as high as it can go.' };
      c.uniqueSkill = { ...u, rank: next, born, raised: raised + 1 };
      return { ok: true, uniqueSkill: c.uniqueSkill };
    });
  }
  return request('api/character/rankup', { method: 'POST' });
}

// The main power (data/corepowers.mjs): the Core Awakening's free roll at level 10, done by the
// server once, and any secret technique now earned. `live` is the character as the game has it now.
export async function corePower(live) {
  if (await isPreviewMode()) {
    return updatePreviewAccount((acc) => {
      const c = acc.character;
      if (!c) return { error: 'No character yet.' };
      let awakened = false;
      if (coreData.awakeningDue({ ...c, level: Math.max(c.level || 1, live?.level || 1) })) {
        c.corePower = { id: coreData.rollPower(), xp: 0, used: {}, tech: [], at: Date.now() };
        awakened = true;
      } else if (c.corePower && live?.corePower?.id === c.corePower.id) c.corePower = { ...c.corePower, xp: Math.max(c.corePower.xp || 0, live.corePower.xp || 0), used: live.corePower.used || c.corePower.used };
      return { ok: true, corePower: c.corePower || null, secrets: [], awakened };
    });
  }
  return request('api/character/corepower', { method: 'POST' });
}

// Have the Core Surgeon fit a bought element core ({ el }, data/boughtcore.mjs): { ok, boughtCore, coins, inventory }
export async function buyCore(el) {
  if (await isPreviewMode()) {
    return updatePreviewAccount((acc) => {
      const c = acc.character;
      if (!c) return { error: 'No character yet.' };
      const why = boughtData.buyBlocked(c, el);
      if (why) return { error: why };
      const replaced = boughtData.boughtOf(c)?.el || null;
      boughtData.fitCore(c, el);
      return { ok: true, boughtCore: c.boughtCore, replaced, coins: c.coins, inventory: c.inventory };
    });
  }
  return request('api/character/buycore', { method: 'POST', body: { el } });
}

// Pay the Guild to become another class ({ cls }) or race ({ race }) (data/standing.mjs); the game
// loads the character again afterwards
export async function changeSelf(body) {
  if (await isPreviewMode()) {
    return updatePreviewAccount((acc) => {
      const c = acc.character;
      if (!c) return { error: 'No character yet.' };
      const why = changeBlocked(c, body);
      if (why) throw new Error(why);
      if (body.cls) { changeClass(c, body.cls); c.coins -= CLASS_CHANGE; } else { changeRace(c, body.race); c.coins -= RACE_CHANGE; }
      c.changedAt = Date.now();
      return { ok: true };
    });
  }
  return request('api/character/change', { method: 'POST', body });
}

// Take a hidden class whose deed is done ({ cls }, data/hiddenclasses.mjs); free. The game loads the
// character again afterwards
export async function awaken(body) {
  if (await isPreviewMode()) {
    return updatePreviewAccount((acc) => {
      if (!acc.character) return { error: 'No character yet.' };
      const why = awakenClass(acc.character, body.cls);
      if (why) throw new Error(why);
      return { ok: true };
    });
  }
  return request('api/character/awaken', { method: 'POST', body });
}

// A death you rise from: the server starts the wait before you may play again (data/life.mjs)
export async function died(body) {
  if (await isPreviewMode()) {
    return updatePreviewAccount((acc) => {
      const c = acc.character;
      if (!c) return { error: 'No character yet.' };
      const out = deathOutcome(c, body.cause);
      if (out.waitMs) Object.assign(c, { downUntil: Math.max(Number(c.downUntil) || 0, Date.now() + out.waitMs), downBy: body.by || null, downCause: body.cause });
      return { ok: true, downUntil: out.waitMs ? c.downUntil : 0 };
    });
  }
  return request('api/character/died', { method: 'POST', body });
}

export async function saveLocation(loc) {
  if (await isPreviewMode()) {
    return updatePreviewAccount((acc) => {
      if (acc.character) acc.character.location = { ...acc.character.location, ...loc };
      return { ok: true };
    });
  }
  return request('api/character/location', { method: 'POST', body: { ...loc, adminRev } });
}

export async function saveProgress(progress) {
  if (await isPreviewMode()) {
    return updatePreviewAccount((acc) => {
      // (the main power is only ever set by the Awakening: a save never changes or clears it)
      const core = acc.character?.corePower || null;
      if (acc.character) Object.assign(acc.character, progress, { inventory: A.settleBag(progress.inventory, previewArtifacts.of(acc.character.name)) });
      if (acc.character) acc.character.corePower = core && progress.corePower?.id === core.id ? { ...core, xp: Math.max(core.xp || 0, progress.corePower.xp || 0), used: progress.corePower.used || core.used } : core;
      if (progress.country !== undefined) acc.country = progress.country || null; // (kept for the next life too)
      return { ok: true };
    });
  }
  return request('api/character/progress', { method: 'POST', body: { ...progress, adminRev } });
}

// ---------- forging (server/forge.js) ----------
// A forging begins: the server notes the smith, hammer and metal, and gives it a seed of its own.
// { run, seed, spec }. The preview has no server: the seed is made here and the piece is unsigned.
export async function forgeStart(body) {
  if (await isPreviewMode()) {
    const { ITEMS, forgeCost } = await import('./data/items.mjs');
    const it = ITEMS[body.item], cost = it && forgeCost(it, body.ore || null);
    if (!cost) throw new Error('That cannot be forged.');
    const weapon = it.kind === 'weapon';
    return { run: 0, seed: 1 + Math.floor(Math.random() * 2147483000), spec: { level: body.level || 1, need: body.need || 1, w: weapon ? body.w || 0 : 0, p: weapon ? body.p || 0 : 0, metal: cost.ore, hammer: body.hammer || 'forge_hammer', str: body.str || 0, eye: body.eye || 0 } };
  }
  return request('api/forge', { method: 'POST', body: { act: 'start', ...body } });
}
// The work is done: the server replays every step and signs the print. { fp, fs }
export async function forgeFinish(run, steps, local) {
  if (await isPreviewMode()) return { fp: local, fs: 'preview' };
  return request('api/forge', { method: 'POST', body: { act: 'finish', run, steps } });
}

// ---------- the Gates (see data/rifts.mjs) ----------
// Preview: who closed each Gate, and which guild bought which, is a small document of its own in the
// page's database (read again before a close or a sale is written, so the first is the one named).
// Read now and then with the chat's check, not every time.
const previewRifts = {
  // { cleared: { id: { by, at } }, owners: { id: { guild, name, at } } }
  load() { try { const d = JSON.parse(storage.get('ar.preview.rifts2')) || {}; return { cleared: d.cleared || {}, owners: d.owners || {} }; } catch { return { cleared: {}, owners: {} }; } },
  readAt: 0,
  async sync(force = false) {
    if (!cloud || (!force && Date.now() - this.readAt < 15000)) return;
    this.readAt = Date.now();
    try { const snap = await cloud.doc('world/rifts').get(); if (snap.exists) storage.set('ar.preview.rifts2', JSON.stringify({ cleared: snap.data().cleared || {}, owners: snap.data().owners || {} })); } catch (e) { console.warn('Could not read the Gates', e?.code || e); }
  },
  async save(d) {
    // (only the ones still worth knowing about)
    const fresh = (m) => Object.fromEntries(Object.entries(m).filter(([, c]) => Date.now() - (c.at || 0) < 6 * 3600 * 1000));
    const keep = { cleared: fresh(d.cleared), owners: fresh(d.owners) };
    storage.set('ar.preview.rifts2', JSON.stringify(keep));
    if (cloud) await cloud.doc('world/rifts').set(keep).catch((e) => console.warn('Cloud save failed', e?.code || e));
  },
  // what the chat's check carries, the same as the server's (server/rifts.js forGame)
  async forGame() {
    await this.sync();
    const d = this.load();
    const done = Object.fromEntries(Object.entries(d.cleared).map(([id, c]) => [id, c.by]));
    const owners = Object.fromEntries(Object.entries(d.owners).map(([id, o]) => [id, { guild: o.guild, name: o.name }]));
    return { rifts: done, riftOwners: owners, raids: breakRaids(done) };
  },
};
// The boss of a Gate's dungeon is beaten: close it for the whole realm. { ok, first, by }
export async function riftClear(id) {
  if (await isPreviewMode()) {
    const g = riftById(id);
    if (!g) throw new Error('There is no such Gate.');
    if (g.breaks <= Date.now()) throw new Error('Too late: the Gate has already broken.');
    await previewRifts.sync(true);
    const d = previewRifts.load();
    if (d.cleared[g.id]) return { ok: true, first: false, by: d.cleared[g.id].by };
    const by = previewMe().username;
    const owner = d.owners[g.id];
    if (owner && owner.guild !== (await previewGuildOf(by))?.id) throw new Error(`That Gate belongs to the guild ${owner.name}.`);
    d.cleared[g.id] = { by, at: Date.now() };
    await previewRifts.save(d);
    return { ok: true, first: true, by };
  }
  return request('api/rift/clear', { method: 'POST', body: { id } });
}
async function previewGuildOf(name) {
  const G = await import('./data/groups.mjs');
  await previewSocial.sync();
  const g = G.guildOf(previewSocial.load().groups || G.emptyGroups(), name);
  return g ? { id: g.id, name: g.name, mine: g.master.toLowerCase() === name.toLowerCase() } : null;
}
// A Guild Master buys an open Gate for their guild (data/rifts.mjs canBuy). { ok, coins, owner }
export async function riftBuy(id) {
  if (await isPreviewMode()) {
    const g = riftById(id), me = previewMe();
    await previewRifts.sync(true);
    const d = previewRifts.load();
    const done = Object.fromEntries(Object.entries(d.cleared).map(([k, c]) => [k, c.by]));
    const guild = await previewGuildOf(me.username);
    const ok = canBuyRift(g, done, d.owners, guild);
    if (ok.error) throw new Error(ok.error);
    if ((me.character?.coins || 0) < ok.price) throw poor(`You need ${moneyWords(ok.price)} to buy this Gate.`, ok.price);
    d.owners[g.id] = { guild: guild.id, name: guild.name, by: me.username, at: Date.now() };
    await previewRifts.save(d);
    const coins = updatePreviewAccount((acc) => { acc.character.coins -= ok.price; return acc.character.coins; });
    return { ok: true, coins, owner: { guild: guild.id, name: guild.name } };
  }
  return request('api/rift/buy', { method: 'POST', body: { id } });
}

// ---------- the Artifacts (see data/artifacts.mjs) ----------
// Preview: who bears each one is a small document of its own in the page's database, read again
// before every claim and written at once, so two devices can't both take the same artifact.
const previewArtifacts = {
  held() { try { return JSON.parse(storage.get('ar.preview.artifacts')) || {}; } catch { return {}; } },
  of(name) { return Object.entries(this.held()).filter(([, h]) => h.name === name).map(([id]) => id); },
  async sync() {
    if (!cloud) return;
    try { const snap = await cloud.doc('world/artifacts').get(); if (snap.exists) storage.set('ar.preview.artifacts', JSON.stringify(snap.data().held || {})); } catch (e) { console.warn('Could not read the artifacts', e?.code || e); }
  },
  async save(held) {
    storage.set('ar.preview.artifacts', JSON.stringify(held));
    if (cloud) await cloud.doc('world/artifacts').set({ held }).catch((e) => console.warn('Cloud save failed', e?.code || e));
  },
  // a character who died for good: theirs go back to their guardians
  giveBack(name) {
    const held = this.held();
    const mine = this.of(name);
    for (const id of mine) delete held[id];
    if (mine.length) this.save(held);
  },
};
// Every artifact, where the legends put it, who bears it, and which are yours
export async function artifactsList() {
  if (await isPreviewMode()) {
    await previewArtifacts.sync();
    return { ok: true, artifacts: A.legends(Object.fromEntries(Object.entries(previewArtifacts.held()).map(([id, h]) => [id, h.name]))), mine: previewArtifacts.of(previewMe().character?.name) };
  }
  return request('api/artifacts');
}
// You have just beaten the artifact's guardian: take it, if it still rests there
export async function artifactClaim(id) {
  if (await isPreviewMode()) {
    await previewArtifacts.sync();
    const held = previewArtifacts.held();
    const c = previewMe().character;
    if (held[id]) return { ok: true, won: false, mine: held[id].name === c.name, bearer: held[id].name };
    const bar = A.claimBar(id, c, previewArtifacts.of(c.name));
    if (bar) throw new Error(bar);
    held[id] = { name: c.name, since: Date.now() };
    await previewArtifacts.save(held);
    return { ok: true, won: true, held: previewArtifacts.of(c.name) };
  }
  return request('api/artifacts', { method: 'POST', body: { id } });
}

// ---------- world bosses (see data/worldbosses.mjs, server/worldbosses.js) ----------
// Preview: the bosses are one small document in the page's database (the newer copy wins). Only
// you stand at a seal here, so a boss wakes only when the game's owner breaks its seal.
const previewBosses = {
  load(now = Date.now()) {
    let all = {};
    try { all = JSON.parse(storage.get('ar.preview.worldbosses'))?.all || {}; } catch { /* none yet */ }
    for (const id of Object.keys(WB.WORLD_BOSSES)) all[id] ||= WB.fresh(id, 1, now);
    for (const s of Object.values(all)) WB.advance(s, now);
    return all;
  },
  save(all) {
    const doc = { t: Date.now(), all };
    storage.set('ar.preview.worldbosses', JSON.stringify(doc));
    if (cloud) cloud.doc('world/worldbosses').set({ t: doc.t, data: JSON.stringify(all) }).catch((e) => console.warn('Cloud save failed', e?.code || e));
  },
  syncedAt: 0,
  async sync() {
    if (!cloud || Date.now() - this.syncedAt < 3000) return;
    this.syncedAt = Date.now();
    try {
      const snap = await cloud.doc('world/worldbosses').get();
      let local = 0;
      try { local = JSON.parse(storage.get('ar.preview.worldbosses'))?.t || 0; } catch { /* none */ }
      if (snap.exists && (snap.data().t || 0) > local) storage.set('ar.preview.worldbosses', JSON.stringify({ t: snap.data().t, all: JSON.parse(snap.data().data) }));
    } catch (e) { console.warn('Could not read the world bosses', e?.code || e); }
  },
  me() { const me = previewMe(); return { id: me.username, name: me.character?.name || me.username, level: me.character?.level || 1 }; },
  views() { const me = this.me(), all = this.load(); return Object.values(all).map((s) => ({ ...WB.view(s, Date.now(), me.id), waiting: s.state === 'sleeping' ? 1 : 0 })); },
};
// Every world boss: where, what state, its health and your part in it
export async function worldBosses() {
  if (await isPreviewMode()) { await previewBosses.sync(); return { ok: true, worldBosses: previewBosses.views() }; }
  return request('api/worldbosses');
}
// your blows on a world boss since your last (its health, phase and state come back)
export async function bossStrike(id, dmg) {
  if (await isPreviewMode()) {
    await previewBosses.sync();
    const all = previewBosses.load(), me = previewBosses.me();
    if (!all[id]) throw new Error('There is no such boss.');
    const r = WB.hit(all[id], me, dmg);
    previewBosses.save(all);
    return { ok: !r.error, ...r, boss: WB.view(all[id], Date.now(), me.id) };
  }
  return request('api/worldbosses', { method: 'POST', body: { id, dmg } });
}
// your share of a fallen world boss's reward (once)
export async function bossClaim(id) {
  if (await isPreviewMode()) {
    const all = previewBosses.load();
    const r = all[id] && WB.claim(all[id], previewBosses.me().id);
    if (!r) throw new Error('Nothing to take.');
    previewBosses.save(all);
    return { ok: true, reward: r };
  }
  return request('api/worldbosses/claim', { method: 'POST', body: { id } });
}
// the game's owner: 'wake' (break its seal now), 'back' (bring a fallen one back) or 'sleep' (end its fight)
export async function bossAdmin(id, act) {
  if (await isPreviewMode()) {
    const all = previewBosses.load(), s = all[id], now = Date.now();
    if (!s) throw new Error('There is no such boss.');
    if (act === 'wake') { if (s.state !== 'sleeping') throw new Error('It is not asleep under its seal.'); WB.wake(s, [previewBosses.me()], now, true); }
    else if (act === 'back') { if (s.state !== 'slain' && s.state !== 'fled') throw new Error('It is already there.'); s.backAt = now; WB.advance(s, now); }
    else if (act === 'sleep') Object.assign(s, WB.fresh(id, s.gen + 1, now, { ...s.owed }));
    previewBosses.save(all);
    return { ok: true, worldBosses: previewBosses.views() };
  }
  return request('api/admin/worldboss', { method: 'POST', body: { id, act } });
}

// ---------- first titles (see data/titles.mjs): who holds each, and claiming one ----------
// Preview: one small document in the page's database, read again before every claim
const previewFirsts = {
  async held() {
    let held = {};
    try { held = JSON.parse(storage.get('ar.preview.firsts')) || {}; } catch { /* none yet */ }
    if (cloud) {
      try { const snap = await cloud.doc('world/titlefirsts').get(); if (snap.exists) held = snap.data().held || {}; } catch (e) { console.warn('Could not read the first titles', e?.code || e); }
    }
    storage.set('ar.preview.firsts', JSON.stringify(held));
    return held;
  },
  async save(held) {
    storage.set('ar.preview.firsts', JSON.stringify(held));
    if (cloud) await cloud.doc('world/titlefirsts').set({ held }).catch((e) => console.warn('Cloud save failed', e?.code || e));
  },
};
export async function titleFirsts() {
  if (await isPreviewMode()) {
    const held = await previewFirsts.held(), name = previewMe().character?.name;
    return { ok: true, firsts: Object.fromEntries(Object.entries(held).map(([id, f]) => [id, { name: f.name, at: f.at, mine: f.name === name }])) };
  }
  return request('api/titles/firsts');
}
export async function claimFirst(id) {
  if (await isPreviewMode()) {
    const held = await previewFirsts.held(), c = previewMe().character;
    if (held[id]) return { ok: true, won: held[id].name === c.name, holder: held[id].name };
    held[id] = { name: c.name, at: Date.now() };
    await previewFirsts.save(held);
    return { ok: true, won: true };
  }
  return request('api/titles/first', { method: 'POST', body: { id } });
}

// ---------- land ----------
// In preview mode the plots live in this browser; the rules are the same shared ones as the server's.
const previewLand = {
  all() { try { return JSON.parse(storage.get('ar.preview.lands')) || []; } catch { return []; } },
  save(list) { storage.set('ar.preview.lands', JSON.stringify(list)); cloudPush('world/lands', { plots: list }); },
  // what each nation's Emperor sells and rents out (data/land.mjs)
  zones() { try { return JSON.parse(storage.get('ar.preview.zones')) || {}; } catch { return {}; } },
  saveZones(z) { storage.set('ar.preview.zones', JSON.stringify(z)); },
  async run(fn) {
    const rules = await import('./data/land.mjs');
    return updatePreviewAccount((acc, accounts) => {
      let plots = this.all();
      const zones = rules.cleanZones(this.zones());
      // a renter whose time ran out gives the plot back
      for (const e of rules.endedLeases(zones)) {
        plots = plots.filter((p) => !(p.ix === e.ix && p.iz === e.iz && p.owner === e.renter));
        delete zones[e.key].renter; delete zones[e.key].until;
        if (zones[e.key].mode === 'closed') delete zones[e.key];
      }
      rules.setLandOwners(plots);
      rules.setLandZones(zones);
      const spend = (cost) => { if (acc.character.coins < cost) throw poor(`You need ${moneyWords(cost)}.`, cost); acc.character.coins -= cost; };
      // coins for the Emperors whose land was bought or rented
      const payTo = (pay) => { for (const [name, n] of Object.entries(pay || {})) { const to = accounts.find((a) => a.character?.name === name); if (to && to !== acc) to.character.coins += n; } };
      fn(plots, acc, spend, rules, { zones, payTo });
      this.save(plots);
      this.saveZones(zones);
      rules.setLandOwners(plots);
      rules.setLandZones(zones);
      return { ok: true, coins: acc.character.coins, zones, plots: plots.map((p) => ({ ...p, mine: p.owner === acc.character.name })) };
    });
  },
};

// ---------- caves you can buy once their boss is beaten ----------
const previewCaves = {
  all() { try { return JSON.parse(storage.get('ar.preview.caves')) || []; } catch { return []; } },
  save(list) { storage.set('ar.preview.caves', JSON.stringify(list)); cloudPush('world/caves', { caves: list }); },
};
const caveView = (list, name) => list.map((c) => ({ cave: c.cave, owner: c.owner, mine: c.owner === name }));
export async function caveList() {
  if (await isPreviewMode()) return updatePreviewAccount((acc) => ({ ok: true, caves: caveView(previewCaves.all(), acc.character.name) }));
  return request('api/caves');
}
export async function caveBuy(id) {
  if (await isPreviewMode()) {
    const R = await import('./data/depths.mjs');
    return updatePreviewAccount((acc) => {
      const list = previewCaves.all();
      const cave = R.caveById(id);
      if (!cave) throw new Error('There is no such cave.');
      if (list.some((c) => c.cave === id)) throw new Error('Someone already owns this cave.');
      if (!acc.character.caves?.[id]) throw new Error('Beat the boss in its depths first.');
      const price = R.cavePrice(cave);
      if (acc.character.coins < price) throw poor(`You need ${moneyWords(price)}.`, price);
      acc.character.coins -= price;
      list.push({ cave: id, owner: acc.character.name });
      previewCaves.save(list);
      return { ok: true, coins: acc.character.coins, caves: caveView(list, acc.character.name) };
    });
  }
  return request('api/caves/buy', { method: 'POST', body: { cave: id } });
}

// ---------- the charts of the uncharted lands (data/discovery.mjs) ----------
const previewCharts = {
  all() { try { return JSON.parse(storage.get('ar.preview.charts')) || {}; } catch { return {}; } },
  save(charts) { storage.set('ar.preview.charts', JSON.stringify(charts)); cloudPush('world/charts', { charts }); },
};
export async function chartList() {
  if (await isPreviewMode()) return { ok: true, charts: previewCharts.all() };
  return request('api/charts');
}
// Chart a land you found: how = 'claim' (make it yours) or 'sell' (to the Guild, for everyone's map)
export async function chartLand(isle, how, name) {
  if (await isPreviewMode()) {
    const D = await import('./data/discovery.mjs');
    return updatePreviewAccount((acc) => {
      const charts = D.cleanCharts(previewCharts.all());
      const r = D.chartLand(charts, acc.character, { isle, how, name });
      if (r.error) throw new Error(r.error);
      acc.character.coins += r.reward;
      previewCharts.save(charts);
      return { ok: true, reward: r.reward, coins: acc.character.coins, charts };
    });
  }
  return request('api/charts', { method: 'POST', body: { isle, how, name } });
}

// ---------- houses for sale at the Real Estate office of each great city ----------
const MAX_HOMES = 3;
const previewHomes = {
  all() { try { return JSON.parse(storage.get('ar.preview.homes')) || []; } catch { return []; } },
  save(list) { storage.set('ar.preview.homes', JSON.stringify(list)); cloudPush('world/homes', { homes: list }); },
};
const homeView = (list, name) => list.map((h) => ({ city: h.city, house: h.house, owner: h.owner, mine: h.owner === name, ...(h.owner === name ? { paidUntil: h.paidUntil || 0, keptSince: h.keptSince || 0 } : {}) }));
export async function homeList() {
  if (await isPreviewMode()) return updatePreviewAccount((acc) => ({ ok: true, homes: homeView(previewHomes.all(), acc.character.name) }));
  return request('api/homes');
}
export async function homeBuy(city, house) {
  if (await isPreviewMode()) {
    const { cityPlan } = await import('./data/citylayout.mjs');
    return updatePreviewAccount((acc) => {
      const list = previewHomes.all();
      const h = cityPlan().sale.find((q) => q.id === house);
      if (!h) throw new Error('That house is not for sale.');
      if (list.some((q) => q.city === city && q.house === house)) throw new Error('Someone already owns this house.');
      if (list.filter((q) => q.owner === acc.character.name).length >= MAX_HOMES) throw new Error(`You can own at most ${MAX_HOMES} houses.`);
      if (acc.character.coins < h.price) throw poor(`You need ${moneyWords(h.price)}.`, h.price);
      acc.character.coins -= h.price;
      list.push({ city, house, owner: acc.character.name, paidUntil: Date.now() + WEEK_MS, keptSince: Date.now() });
      previewHomes.save(list);
      return { ok: true, coins: acc.character.coins, homes: homeView(list, acc.character.name) };
    });
  }
  return request('api/homes/buy', { method: 'POST', body: { city, house } });
}
// pay a house's weekly upkeep (data/standing.mjs)
export async function homeUpkeep(city, house, weeks = 1) {
  if (await isPreviewMode()) {
    const S = await import('./data/standing.mjs');
    return updatePreviewAccount((acc) => {
      const list = previewHomes.all();
      const h = list.find((q) => q.city === city && q.house === house && q.owner === acc.character.name);
      if (!h) throw new Error('That house is not yours.');
      const next = S.payUpkeep(h, weeks);
      if (!next) throw new Error(`You can pay at most ${S.PREPAY_WEEKS} weeks ahead.`);
      const cost = weeks * S.UPKEEP[S.houseTier(house)];
      if (acc.character.coins < cost) throw poor(`You need ${moneyWords(cost)}.`, cost);
      acc.character.coins -= cost;
      Object.assign(h, next);
      previewHomes.save(list);
      return { ok: true, coins: acc.character.coins, homes: homeView(list, acc.character.name) };
    });
  }
  return request('api/homes/upkeep', { method: 'POST', body: { city, house, weeks } });
}

// ---------- the Bank and oil (rules in data/economy.mjs) ----------
// In preview mode the derricks live in this browser, like the plots.
const previewOil = {
  all() { try { return JSON.parse(storage.get('ar.preview.oil')) || []; } catch { return []; } },
  save(list) { storage.set('ar.preview.oil', JSON.stringify(list)); cloudPush('world/oil', { wells: list }); },
};
const econView = (E, c, now) => ({ coins: c.coins, bank: E.bankView(c, now), oil: E.oilView(c), worth: E.landWorthNow() });
// what every land is worth (data/economy.mjs), from what is kept in this browser in preview mode
function previewWorth(E) {
  const people = {};
  for (const a of preview.accounts()) { const city = a.character?.child?.family?.city || a.character?.family?.city; if (city) people[city] = (people[city] || 0) + 1; }
  E.setLandWorth(E.landWorth({ plots: previewLand.all(), homes: previewHomes.all(), wells: previewOil.all(), people }));
}
// the server sends what the lands are worth with the Bank; the notes' values here follow it
async function withWorth(r) {
  if (r?.worth) (await import('./data/economy.mjs')).setLandWorth(r.worth);
  return r;
}
export async function bankInfo() {
  if (await isPreviewMode()) {
    const E = await import('./data/economy.mjs');
    previewWorth(E);
    return updatePreviewAccount((acc) => ({ ok: true, ...econView(E, acc.character, Date.now()) }));
  }
  return withWorth(await request('api/bank'));
}
// { act: 'deposit' | 'withdraw' | 'borrow' | 'repay' | 'buy' | 'sell' | 'swap' | 'sell_oil', amount, cur, to, city }
export async function bankAct(body) {
  if (await isPreviewMode()) {
    const E = await import('./data/economy.mjs');
    previewWorth(E);
    return updatePreviewAccount((acc) => {
      const now = Date.now();
      const r = E.bankAct(acc.character, body, now);
      if (r.error) throw poor(r.error, r.need ?? null);
      return { ...r, ...econView(E, acc.character, now) };
    });
  }
  return withWorth(await request('api/bank', { method: 'POST', body }));
}
export async function oilInfo() {
  if (await isPreviewMode()) {
    const E = await import('./data/economy.mjs');
    return updatePreviewAccount((acc) => ({ ok: true, wells: wellsView(E, previewOil.all(), acc.character.name, Date.now()), oil: E.oilView(acc.character) }));
  }
  return request('api/oil');
}
// { act: 'dig' | 'found' | 'drill' | 'collect' | 'close', x, z, id, name }
export async function oilAct(body) {
  if (await isPreviewMode()) {
    const E = await import('./data/economy.mjs');
    return updatePreviewAccount((acc) => {
      const now = Date.now();
      const wells = previewOil.all();
      const lands = new Map(previewLand.all().map((p) => [`${p.ix},${p.iz}`, p.owner]));
      const r = E.oilAct(acc.character, wells, body, { now, plotOwner: (ix, iz) => lands.get(`${ix},${iz}`) || null });
      if (r.error) throw poor(r.error, r.need ?? null);
      previewOil.save(wells);
      const { changed, removed, ...rest } = r;
      return { ...rest, coins: acc.character.coins, wells: wellsView(E, wells, acc.character.name, now), oil: E.oilView(acc.character) };
    });
  }
  return request('api/oil', { method: 'POST', body });
}

export async function landList() {
  if (await isPreviewMode()) return previewLand.run(() => {});
  return request('api/land');
}

// Buy several plots at once ([{ix, iz}]); `at` is where you stand (the server checks its own copy)
export async function landBuy(list, purpose, at) {
  if (await isPreviewMode()) {
    return previewLand.run((plots, acc, spend, R, { zones, payTo }) => {
      const check = R.checkPurchase(list, {
        owned: new Set(plots.map((p) => `${p.ix},${p.iz}`)),
        mine: new Set(plots.filter((p) => p.owner === acc.character.name).map((p) => `${p.ix},${p.iz}`)),
        at, me: acc.character.name,
      });
      if (check.error) throw new Error(check.error);
      spend(check.total);
      payTo(check.pay);
      for (const p of list) { plots.push({ ix: p.ix, iz: p.iz, owner: acc.character.name, purpose, flat: null }); if (zones[`${p.ix},${p.iz}`]?.mode === 'sale') delete zones[`${p.ix},${p.iz}`]; }
      // a mini-continent's founder used some of their free plots
      if (Object.keys(check.grants).length) {
        const charts = previewCharts.all();
        for (const [isle, n] of Object.entries(check.grants)) if (charts[isle]?.founder) charts[isle].grant = Math.max(0, charts[isle].grant - n);
        previewCharts.save(charts);
        R.setLandCharts(charts);
      }
    });
  }
  return request('api/land/buy', { method: 'POST', body: { plots: list, purpose } });
}

// An Emperor marks their nation's empty land ([{ix, iz}]): mode 'closed', 'sale' or 'rent', at `price`
export async function landZone(list, mode, price) {
  if (await isPreviewMode()) {
    return previewLand.run((plots, acc, spend, R, { zones }) => {
      const r = R.zoneLand(zones, list, { me: acc.character.name, mode, price, owned: new Set(plots.map((p) => `${p.ix},${p.iz}`)), rented: (k) => !!zones[k]?.renter });
      if (r.error) throw new Error(r.error);
    });
  }
  return request('api/land/zone', { method: 'POST', body: { plots: list, mode, price } });
}
// Rent land an Emperor put up for rent (or rent yours for longer), for `weeks`
export async function landRent(list, weeks, purpose, at) {
  if (await isPreviewMode()) {
    return previewLand.run((plots, acc, spend, R, { zones, payTo }) => {
      const owned = new Set(plots.map((p) => `${p.ix},${p.iz}`));
      const check = R.checkRent(list, { owned, at, me: acc.character.name, weeks });
      if (check.error) throw new Error(check.error);
      spend(check.total);
      payTo(check.pay);
      for (const [k, until] of Object.entries(check.until)) {
        zones[k].renter = acc.character.name; zones[k].until = until;
        const [ix, iz] = k.split(',').map(Number);
        if (!owned.has(k)) plots.push({ ix, iz, owner: acc.character.name, purpose: purpose || 'property', flat: null });
      }
    });
  }
  return request('api/land/rent', { method: 'POST', body: { plots: list, weeks, purpose } });
}

export async function landPurpose(ix, iz, purpose) {
  if (await isPreviewMode()) {
    return previewLand.run((plots, acc, spend, R) => {
      const p = plots.find((q) => q.ix === ix && q.iz === iz && q.owner === acc.character.name);
      if (!p) throw new Error('That is not your plot.');
      spend(R.PURPOSE_FEE);
      p.purpose = purpose;
    });
  }
  return request('api/land/purpose', { method: 'POST', body: { ix, iz, purpose } });
}

// how: 'clear' (trees, rocks and grass go; the ground keeps its shape) or 'flatten' (also levelled)
// `admin`: an admin with the Shape the land power, on anyone's plot, for nothing
export async function landPrepare(ix, iz, how = 'flatten', admin = false) {
  if (await isPreviewMode()) {
    return previewLand.run((plots, acc, spend, R) => {
      const p = plots.find((q) => q.ix === ix && q.iz === iz && (admin || q.owner === acc.character.name));
      if (!p) throw new Error('That is not your plot.');
      if (admin) spend = () => {};
      if (how === 'clear') {
        if (p.cleared || p.flat != null) throw new Error('This plot is already cleared.');
        spend(R.clearCost(acc.character.cls));
        p.cleared = true;
        return;
      }
      if (p.flat != null) throw new Error('This plot is already cleared and level.');
      spend(R.prepareCost(ix, iz, acc.character.cls));
      p.flat = R.levelHeight(ix, iz);
      p.cleared = true;
    });
  }
  return request('api/land/prepare', { method: 'POST', body: { ix, iz, how, ...(admin && { admin: true }) } });
}

// Clear or flatten several of your plots at once ([{ix, iz}]); returns { coins, done, plots }
export async function landPrepareMany(list, how = 'flatten', admin = false) {
  if (await isPreviewMode()) {
    let done = 0;
    const r = await previewLand.run((plots, acc, spend, R) => {
      const plan = R.planPrepare(list, how, plots, (p) => admin || p.owner === acc.character.name, acc.character.cls);
      if (plan.error) throw new Error(plan.error);
      if (!admin) spend(plan.cost);
      for (const d of plan.done) {
        const p = plots.find((q) => q.ix === d.ix && q.iz === d.iz);
        p.cleared = true;
        if (d.flat !== null) p.flat = d.flat;
      }
      done = plan.done.length;
    });
    return { ...r, done };
  }
  return request('api/land/prepare', { method: 'POST', body: { plots: list, how, ...(admin && { admin: true }) } });
}

// Build on your land: { add, remove } pieces, or { building: { type, x, z, r, how } }
export async function landBuild(body) {
  if (await isPreviewMode()) {
    const BM = await import('./data/building.mjs');
    const { knownOf } = await import('./data/discoveries.mjs');
    const DG = body?.dig && await import('./data/dig.mjs');
    return previewLand.run((plots, acc, spend) => {
      const mine = plots.filter((p) => p.owner === acc.character.name);
      for (const p of mine) p.pieces ||= [];
      if (DG) {
        const d = DG.planDig(mine, body.dig, acc.character.cls);
        if (d.error) throw new Error(d.error);
        spend(d.cost);
        for (const [k, dug] of d.byPlot) { const p = mine.find((q) => `${q.ix},${q.iz}` === k); if (dug) p.dig = dug; else delete p.dig; }
        return;
      }
      const r = BM.applyBuild(mine, body, acc.character.cls, Date.now(), knownOf(acc.character));
      if (r.error) throw new Error(r.error);
      spend(r.cost);
      for (const [k, pieces] of r.byPlot) mine.find((q) => `${q.ix},${q.iz}` === k).pieces = pieces;
    });
  }
  return request('api/land/build', { method: 'POST', body });
}

// Put a piece of gear on one of your display stands ({ x, z, l, item }), or take it off (item null).
// Returns { old } (what was on it) and the land list.
export async function landShow(body) {
  if (await isPreviewMode()) {
    const BM = await import('./data/building.mjs');
    let old = null;
    const r = await previewLand.run((plots, acc) => {
      if (body.item && acc.character.cls !== 'blacksmith') throw new Error('Only a Blacksmith can show their work on a stand.');
      const res = BM.setStand(plots.filter((p) => p.owner === acc.character.name), body, body.item ? { ...body.item, n: 1 } : null);
      if (res.error) throw new Error(res.error);
      old = res.old;
    });
    return { ...r, old };
  }
  return request('api/land/show', { method: 'POST', body });
}

// Storage chests on your own land (data/chests.mjs): { act: 'place', t, x, z, l } sets one down,
// { act: 'open' | 'put' | 'take' | 'gather' | 'lift', c, ... } uses chest number c. In the preview
// what a chest holds is kept with its owner's account (only they may open it).
export async function chestAct(body) {
  if (!(await isPreviewMode())) return request('api/chest', { method: 'POST', body });
  const BM = await import('./data/building.mjs');
  const C = await import('./data/chests.mjs');
  const store = (acc) => (acc.chests ||= { next: 1, list: {} });
  const mine = (plots, acc) => plots.filter((p) => p.owner === acc.character.name);
  if (body.act === 'place') {
    let c = 0;
    const r = await previewLand.run((plots, acc) => {
      if (!C.isChest(body.t)) throw new Error('Choose a chest to set down.');
      const st = store(acc);
      const res = BM.placeChest(mine(plots, acc), body, st.next);
      if (res.error) throw new Error(res.error);
      c = st.next++;
      st.list[c] = { kind: body.t, items: [] };
    });
    return { ...r, c };
  }
  if (body.act === 'lift') {
    let kind = null;
    const r = await previewLand.run((plots, acc) => {
      const box = store(acc).list[body.c], piece = box && BM.chestsOn(mine(plots, acc)).find((q) => q.c === body.c);
      if (!piece) throw new Error('There is no chest of yours there.');
      if (box.items.length) throw new Error('Empty the chest before you pick it up.');
      BM.liftChest(mine(plots, acc), piece);
      delete store(acc).list[body.c];
      kind = box.kind;
    });
    return { ...r, kind };
  }
  return updatePreviewAccount((acc) => {
    const st = store(acc), box = st.list[body.c];
    const standing = BM.chestsOn(mine(previewLand.all(), acc));
    const on = new Set(standing.map((q) => q.c));
    const piece = box && standing.find((q) => q.c === body.c);
    if (!piece) throw new Error('Only its owner can open this chest.');
    const left = () => Object.entries(st.list).filter(([k]) => !on.has(Number(k)));
    const slots = C.chestSlots(box.kind);
    let out;
    if (body.act === 'put') {
      const r = C.putIn(box.items, body.items || [], slots);
      if (r.error) throw new Error(r.error);
      box.items = r.items;
    } else if (body.act === 'take') {
      const r = C.takeOut(box.items, body.want || []);
      if (r.error) throw new Error(r.error);
      box.items = r.items; out = r.out;
    } else if (body.act === 'gather') {
      let moved = 0;
      for (const [k, old] of left()) {
        const r = C.putIn(box.items, old.items, slots);
        if (r.error) continue;
        box.items = r.items; moved++;
        delete st.list[k];
      }
      if (!moved) throw new Error('There is no room in this chest for what was left behind. Make room, or use a bigger chest.');
    } else if (body.act !== 'open') throw new Error('Unknown chest action.');
    return { ok: true, chest: { c: body.c, kind: box.kind, slots, items: box.items }, left: left().reduce((n, [, b]) => n + b.items.length, 0), ...(out ? { out } : {}) };
  });
}

// ---------- the Monster Kings' courts ----------
const previewKings = {
  saved() { try { return JSON.parse(storage.get('ar.preview.kings')) || []; } catch { return []; } },
  async all() {
    const K = await import('./data/kings.mjs');
    const saved = this.saved();
    return Object.keys(K.CASTLES).map((race) => saved.find((c) => c.race === race) || K.startingCourt(race));
  },
  save(list) { storage.set('ar.preview.kings', JSON.stringify(list)); cloudPush('world/kings', { courts: list }); },
};
export async function kingsList() {
  if (await isPreviewMode()) {
    const K = await import('./data/kings.mjs');
    const courts = await previewKings.all();
    const settled = courts.map((c) => K.settleChallenge(c));
    if (settled.some((c, i) => c !== courts[i])) previewKings.save(settled);
    return { courts: settled };
  }
  return request('api/kings');
}
// Challenge the King of your race (an Overlord as strong as the King), or, as King, answer
export async function kingChallenge(race, answer = false) {
  if (await isPreviewMode()) {
    const K = await import('./data/kings.mjs');
    const { RACES } = await import('./data/game-data.mjs');
    const { courts } = await kingsList();
    return updatePreviewAccount((acc) => {
      const i = courts.findIndex((c) => c.race === race);
      if (i < 0) throw new Error('There is no such King.');
      const c = acc.character;
      if (answer) {
        if (courts[i].king.npc || courts[i].king.name !== c.name) throw new Error('Only the King can answer.');
        courts[i] = K.answerChallenge(courts[i]);
      } else {
        const bar = K.challengeBar(courts[i], { ...c, side: RACES[c.race]?.side });
        if (bar) throw new Error(bar);
        courts[i] = K.challenge(courts[i], c);
      }
      previewKings.save(courts);
      return { ok: true, courts };
    });
  }
  return request(`api/kings/${answer ? 'answer' : 'challenge'}`, { method: 'POST', body: { race } });
}
// You struck down the King of `race`
export async function kingSlain(race) {
  if (await isPreviewMode()) {
    const K = await import('./data/kings.mjs');
    const { RACES } = await import('./data/game-data.mjs');
    const courts = await previewKings.all();
    return updatePreviewAccount((acc) => {
      const i = courts.findIndex((c) => c.race === race);
      if (i < 0) throw new Error('There is no such King.');
      if (Date.now() - (courts[i].slainAt || 0) < K.KING_RETURNS_MS) throw new Error('The throne is already empty.');
      const c = acc.character;
      const r = K.afterKingSlain(courts[i], { name: c.name, race: c.race, level: c.level || 1, monster: RACES[c.race]?.side === 'monster' });
      courts[i] = r.court;
      previewKings.save(courts);
      return { ok: true, crowned: r.crowned, courts };
    });
  }
  return request('api/kings/slain', { method: 'POST', body: { race } });
}

// ---------- friends, chat and Status privacy ----------
// Preview mode keeps these in this browser (and the cloud, when there is one), between the
// accounts saved here: enough to try it out with two accounts on one device.
const previewSocial = {
  load() { try { return { friends: [], messages: [], ...JSON.parse(storage.get('ar.preview.social')) }; } catch { return { friends: [], messages: [] }; } },
  save(d) {
    d.messages = d.messages.slice(-400);
    storage.set('ar.preview.social', JSON.stringify(d));
    cloudPush('world/social', d);
  },
  // bring in what other devices wrote
  async sync() {
    if (!cloud) return;
    try {
      const snap = await cloud.doc('world/social').get();
      if (!snap.exists) return;
      const remote = snap.data(), d = this.load();
      const ids = new Set(d.messages.map((m) => m.id));
      for (const m of remote.messages || []) if (!ids.has(m.id)) d.messages.push(m);
      d.messages.sort((a, b) => a.at - b.at);
      d.messages.forEach((m, i) => { m.n = i + 1; });
      const links = new Map(d.friends.map((f) => [`${f.a}|${f.b}`, f]));
      for (const f of remote.friends || []) { const k = `${f.a}|${f.b}`; if (!links.has(k) || (f.t || 0) > (links.get(k).t || 0)) links.set(k, f); }
      d.friends = [...links.values()].filter((f) => !f.gone);
      // meeting rooms rented by anyone
      const rentals = new Map((d.rentals || []).map((r) => [r.id, r]));
      for (const r of remote.rentals || []) if (!rentals.has(r.id) || (r.t || 0) > (rentals.get(r.id).t || 0)) rentals.set(r.id, r);
      d.rentals = [...rentals.values()].filter((r) => r.until > Date.now() - 86400000);
      const bounties = new Map((d.bounties || []).map((b) => [b.id, b]));
      for (const b of remote.bounties || []) if (!bounties.has(b.id) || (b.t || 0) > (bounties.get(b.id).t || 0)) bounties.set(b.id, b);
      d.bounties = [...bounties.values()];
      // parties and guilds: the newest copy wins
      if (remote.groups && (remote.groups.t || 0) > (d.groups?.t || 0)) d.groups = remote.groups;
      // the cults and the Order: the newest copy wins
      if (remote.cults && (remote.cults.t || 0) > (d.cults?.t || 0)) d.cults = remote.cults;
      storage.set('ar.preview.social', JSON.stringify(d));
    } catch { /* stay with what this browser has */ }
  },
  me() { const email = (token.get() || '').replace(/^preview:/, ''); return preview.accounts().find((a) => a.email === email); },
  find(name) { return preview.accounts().find((a) => a.username.toLowerCase() === String(name || '').trim().toLowerCase()); },
  key(x, y) { const [a, b] = [x, y].map((n) => n.toLowerCase()).sort(); return { a, b }; },
  link(d, x, y) { const { a, b } = this.key(x, y); return d.friends.find((f) => f.a === a && f.b === b && !f.gone); },
  relation(d, me, other) {
    if (me.toLowerCase() === other.toLowerCase()) return 'self';
    const l = this.link(d, me, other);
    if (!l) return 'none';
    return l.accepted ? 'friend' : l.by === me.toLowerCase() ? 'sent' : 'received';
  },
  lists(d, me) {
    const out = { friends: [], received: [], sent: [] };
    for (const f of d.friends) {
      if (f.gone || (f.a !== me.toLowerCase() && f.b !== me.toLowerCase())) continue;
      const other = this.find(f.a === me.toLowerCase() ? f.b : f.a);
      if (!other) continue;
      const entry = { name: other.username, online: false };
      if (f.accepted) out.friends.push(entry); else (f.by === me.toLowerCase() ? out.sent : out.received).push(entry);
    }
    return out;
  },
};
const socialRules = () => import('./data/social.mjs');
function previewMe() { const me = previewSocial.me(); if (!me) throw new Error('Please sign in again.'); return me; }

export async function playerSearch(q) {
  if (await isPreviewMode()) {
    const me = previewMe(), d = previewSocial.load();
    q = String(q || '').trim().toLowerCase();
    if (q.length < 2) return { players: [] };
    return { players: preview.accounts().filter((a) => a.username.toLowerCase().startsWith(q) && a.username !== me.username).slice(0, 8)
      .map((a) => ({ name: a.username, relation: previewSocial.relation(d, me.username, a.username), online: false })) };
  }
  return request(`api/players?q=${encodeURIComponent(q)}`);
}
// Report a player to the game's owner
export async function reportPlayer(name, reason, text) {
  if (await isPreviewMode()) return { ok: true };
  return request('api/report', { method: 'POST', body: { name, reason, text } });
}
export async function playerProfile(name) {
  if (await isPreviewMode()) {
    const S = await socialRules();
    const me = previewMe(), other = previewSocial.find(name), d = previewSocial.load();
    if (!other) throw new Error('There is no player with that username.');
    const rel = previewSocial.relation(d, me.username, other.username);
    const c = other.character;
    const visible = !!c && S.canSeeStatus(c, { self: rel === 'self', friend: rel === 'friend' });
    const C = await import('./data/cults.mjs');
    return { player: { name: other.username, relation: rel, online: false, privacy: S.privacyOf(c), status: visible ? S.statusSummary(c) : null, cult: C.seenBy(d.cults || C.emptyCults(), me.username, other.username) } };
  }
  return request(`api/players/${encodeURIComponent(name)}`);
}
// A gift or a pet order from the realm's keepers (see server/gifts.js): `act` is 'seen' (the
// pop-up was shown), 'open' (unwrap it: gives back what is inside) or 'done' (a pet order carried out)
export async function giftAct(id, act) {
  if (await isPreviewMode()) throw new Error('Gifts come from the Admin Board of the online game.');
  return request('api/gifts', { method: 'POST', body: { id, act } });
}
export async function socialPoll(after = 0) {
  if (await isPreviewMode()) {
    await previewSocial.sync();
    const me = previewMe(), d = previewSocial.load(), my = me.username.toLowerCase();
    const extra = new Map((await previewChannels(d, me.username)).map((x) => [x.channel, x.label]));
    const mine = d.messages.filter((m) => (m.channel === 'x' ? extra.has(m.key) : m.channel === 'general' || m.to === my || m.from.toLowerCase() === my));
    const list = after ? mine.filter((m) => m.n > after) : mine.slice(-40);
    return {
      messages: list.map((m) => ({ id: m.n, channel: m.channel === 'x' ? extra.get(m.key) : m.channel === 'general' ? 'general' : (m.from.toLowerCase() === my ? previewSocial.find(m.to)?.username : m.from), from: m.from, mine: m.from.toLowerCase() === my, text: m.text, at: m.at })),
      rooms: [...extra.values()],
      ...previewSocial.lists(d, me.username),
      worldBosses: await previewBosses.sync().then(() => previewBosses.views()).catch(() => undefined),
      ...(await previewRifts.forGame().catch(() => ({}))),
    };
  }
  return request(`api/social?after=${Number(after) || 0}`);
}
async function previewFriend(name, change) {
  const me = previewMe(), other = previewSocial.find(name), d = previewSocial.load();
  if (!other) throw new Error('There is no player with that username.');
  change(d, me.username, other.username, previewSocial.relation(d, me.username, other.username));
  previewSocial.save(d);
  return { ok: true, ...previewSocial.lists(d, me.username) };
}
export async function friendRequest(name) {
  if (await isPreviewMode()) {
    return previewFriend(name, (d, me, other, rel) => {
      if (rel === 'self') throw new Error("You can't add yourself.");
      if (rel === 'friend') throw new Error('You are already friends.');
      if (rel === 'sent') throw new Error('You already asked. Waiting for them to accept.');
      if (rel === 'received') { const l = previewSocial.link(d, me, other); l.accepted = true; l.t = Date.now(); return; }
      d.friends.push({ ...previewSocial.key(me, other), by: me.toLowerCase(), accepted: false, t: Date.now() });
    });
  }
  return request('api/friends/request', { method: 'POST', body: { name } });
}
export async function friendRespond(name, accept) {
  if (await isPreviewMode()) {
    return previewFriend(name, (d, me, other, rel) => {
      if (rel !== 'received') throw new Error('There is no friend request from that player.');
      const l = previewSocial.link(d, me, other);
      if (accept) l.accepted = true; else l.gone = true;
      l.t = Date.now();
    });
  }
  return request('api/friends/respond', { method: 'POST', body: { name, accept } });
}
export async function friendRemove(name) {
  if (await isPreviewMode()) {
    return previewFriend(name, (d, me, other) => { const l = previewSocial.link(d, me, other); if (l) { l.gone = true; l.t = Date.now(); } });
  }
  return request('api/friends/remove', { method: 'POST', body: { name } });
}
// Send to the general chat, or (with `to`) to a friend
export async function chatSend(text, to = null, after = 0) {
  if (await isPreviewMode()) {
    const S = await socialRules();
    const me = previewMe(), d = previewSocial.load();
    const clean = S.cleanText(text);
    if (!clean) throw new Error('Write something first.');
    const room = to && (await previewChannels(d, me.username)).find((x) => x.label === to);
    if (to && !room && previewSocial.relation(d, me.username, to) !== 'friend') throw new Error('You can only send private messages to friends.');
    // a cult member who gives the cult away in chat is stripped of its powers and money
    const C = await import('./data/cults.mjs');
    if (d.cults && C.givesAway(C.cultOf(d.cults, me.username), clean)) { C.strip(d.cults, me.username); d.cults.t = Date.now(); }
    // those who have had the cults' call can't speak of it
    const said = d.cults ? C.censor(d.cults, me.username, clean) : clean;
    const n = (d.messages.at(-1)?.n || 0) + 1;
    d.messages.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, n, channel: room ? 'x' : to ? 'dm' : 'general', key: room ? room.channel : undefined, to: to && !room ? to.toLowerCase() : null, from: me.username, text: said, at: Date.now() });
    previewSocial.save(d);
    return { ok: true, ...(await socialPoll(after)) };
  }
  return request('api/chat', { method: 'POST', body: { text, to, after } });
}
// the private chats besides friends: meeting rooms you may be in, your party and your guild
async function previewChannels(d, name) {
  const [R, G] = await Promise.all([import('./data/interiors.mjs'), import('./data/groups.mjs')]);
  const rooms = (d.rentals || []).filter((r) => r.until > Date.now() && R.mayEnter(r, name)).map((r) => ({ channel: `room:${r.id}`, label: `${R.roomById(r.room)?.name || 'Room'} (private)` }));
  return [...rooms, ...G.groupChannels(d.groups || G.emptyGroups(), name)];
}

// ---------- cults and the Order of the Dawn (see data/cults.mjs) ----------
// a fallen character's place in a cult or the Order goes with them
async function forgetPreviewCults(name) {
  const C = await import('./data/cults.mjs');
  const d = previewSocial.load();
  if (!d.cults) return;
  C.forget(d.cults, name);
  d.cults.t = Date.now();
  previewSocial.save(d);
}
async function previewWho(acc) {
  const { RACES } = await import('./data/game-data.mjs');
  const c = acc?.character;
  return c ? { name: acc.username, race: c.race, side: RACES[c.race]?.side, level: c.level || 1 } : null;
}
export async function cultsView() {
  if (await isPreviewMode()) {
    const C = await import('./data/cults.mjs');
    await previewSocial.sync();
    const w = await previewWho(previewMe());
    if (!w) throw new Error('No character yet.');
    const d = previewSocial.load();
    const s = d.cults || C.emptyCults();
    if (C.touch(s, w)) { s.t = Date.now(); d.cults = s; previewSocial.save(d); }
    return C.view(s, w);
  }
  return request('api/cults');
}
// body: { action: 'found'|'deed'|'answer'|'ask'|'give'|'done'|'ack', name, deed, choice, id, pick }
export async function cultAct(body) {
  if (await isPreviewMode()) {
    const C = await import('./data/cults.mjs');
    await previewSocial.sync();
    const d = previewSocial.load();
    const s = d.cults || C.emptyCults();
    const w = await previewWho(previewMe());
    if (!w) throw new Error('No character yet.');
    C.touch(s, w);
    let r;
    switch (body.action) {
      case 'found': r = C.found(s, w, body.name); break;
      case 'deed': r = C.deed(s, w, String(body.deed || '')); break;
      case 'answer': r = C.answer(s, w, ['dark', 'light', 'none'].includes(body.choice) ? body.choice : 'none'); break;
      case 'ask': r = C.askMission(s, w); break;
      case 'give': r = C.giveMission(s, w, String(body.name || ''), body.pick, (await previewWho(previewSocial.find(body.name)))?.level); break;
      case 'done': r = C.finishMission(s, w, Number(body.id)); break;
      case 'ack': r = C.ackStrip(s, w.name); break;
      case 'mage': {
        if (!C.mayBecomeMage(s, w.name)) throw new Error('Only those who serve the Shadow Side may become Elementalists.');
        const { becomeMage } = await import('./data/game-data.mjs');
        r = updatePreviewAccount((acc) => {
          if (!becomeMage(acc.character)) throw new Error('You are an Elementalist already.');
          return { ok: true, mage: { cls: acc.character.cls, stats: acc.character.stats } };
        });
        break;
      }
      default: throw new Error('Do what?');
    }
    if (r.error && body.action !== 'answer') throw new Error(r.error);
    s.t = Date.now();
    d.cults = s;
    if (r.error) { previewSocial.save(d); throw new Error(r.error); }
    previewSocial.save(d);
    return { ...r, ...C.view(s, w) };
  }
  return request('api/cults', { method: 'POST', body });
}

// ---------- parties and guilds ----------
async function previewTerritory(name) {
  const B = await import('./data/building.mjs');
  return B.largestTerritory(previewLand.all().filter((p) => p.owner === name));
}
async function previewIsles(name) {
  const D = await import('./data/discovery.mjs');
  return D.islesOf(previewCharts.all(), name).length;
}
async function previewGroupsView(d, name) {
  const G = await import('./data/groups.mjs');
  const info = (n) => { const c = previewSocial.find(n)?.character; return c ? { level: c.level, cls: c.cls } : null; };
  d.groups ||= G.emptyGroups();
  if (G.npcWork(d.groups)) { d.groups.t = Date.now(); previewSocial.save(d); } // (the Hall's hired recruiters at work)
  return { ...G.view(d.groups, name, info), territory: await previewTerritory(name), isles: await previewIsles(name) };
}
export async function groupsList() {
  if (await isPreviewMode()) {
    await previewSocial.sync();
    return previewGroupsView(previewSocial.load(), previewMe().username);
  }
  return request('api/groups');
}
// body: { action, kind, name, id, accept } (see data/groups.mjs)
export async function groupsAct(body) {
  if (await isPreviewMode()) {
    const G = await import('./data/groups.mjs');
    const me = previewMe(), d = previewSocial.load();
    d.groups ||= G.emptyGroups();
    const kind = body.kind === 'guild' ? 'guild' : 'party';
    let r, coins;
    if (body.action === 'invite') {
      const { RACES } = await import('./data/game-data.mjs');
      const t = previewSocial.find(body.name);
      r = G.invite(d.groups, me.username, kind, t?.username || null, Date.now(), t?.character ? RACES[t.character.race]?.side === 'monster' : null);
    }
    else if (body.action === 'respond') r = G.respond(d.groups, me.username, body.id, body.accept === true);
    else if (body.action === 'leave') r = G.leave(d.groups, me.username, kind);
    else if (body.action === 'ping') r = G.ping(d.groups, me.username, body.clear ? null : { x: body.x, z: body.z, name: body.name });
    else if (['remove', 'lead', 'disband'].includes(body.action)) r = G.manage(d.groups, me.username, kind, body.action, body.name);
    else if (body.action === 'nation') r = G.foundNation(d.groups, me.username, body.name, await previewTerritory(me.username), await previewIsles(me.username));
    else if (body.action === 'rename-nation') {
      r = G.renameNation(d.groups, me.username, body.name, me.character?.coins || 0);
      if (r.need) throw poor(r.error, r.need);
      if (r.ok) coins = updatePreviewAccount((acc) => { acc.character.coins -= r.cost; return acc.character.coins; });
    }
    else if (body.action === 'found') {
      const c = me.character;
      if (!c || c.coins < G.GUILD_FEE) throw poor(`You need ${moneyWords(G.GUILD_FEE)} to found a guild.`, G.GUILD_FEE);
      const { RACES } = await import('./data/game-data.mjs');
      r = G.found(d.groups, me.username, body.name, c.level || 1, Date.now(), { dark: RACES[c.race]?.side === 'monster', badge: body.badge });
      if (r.ok) coins = updatePreviewAccount((acc) => { acc.character.coins -= G.GUILD_FEE; return acc.character.coins; });
    } else if (G.GUILD_ACTIONS.includes(body.action)) {
      // badges, recruiters, join requests and guild rooms
      const c = me.character || {};
      const { RACES } = await import('./data/game-data.mjs');
      r = G.guildAct(d.groups, me.username, body, { coins: c.coins || 0, level: c.level || 1, cls: c.cls, monster: RACES[c.race]?.side === 'monster' });
      if (r.need) throw poor(r.error, r.need);
      if (r.ok && r.cost) coins = updatePreviewAccount((acc) => { acc.character.coins -= r.cost; return acc.character.coins; });
    } else r = { error: 'Do what?' };
    if (r.error) throw new Error(r.error);
    d.groups.t = Date.now();
    previewSocial.save(d);
    return { ok: true, ...(coins !== undefined ? { coins } : {}), ...(await previewGroupsView(d, me.username)) };
  }
  return request('api/groups', { method: 'POST', body });
}

// ---------- the governments of the nations (see data/nations.mjs) ----------
// Preview: they live with the parties and guilds; the castle is looked for among the plots this
// browser knows, and the player's place is where they were last saved.
const builtKeys = (B, emperor) => new Set(previewLand.all().filter((p) => p.owner === emperor).flatMap((p) => p.pieces || []).map(B.pieceKey));
export async function nationsList() {
  if (await isPreviewMode()) {
    const N = await import('./data/nations.mjs');
    await previewSocial.sync();
    const me = previewMe();
    return { ok: true, ...N.view(previewSocial.load().groups || { nations: [] }, me.username, Date.now(), me.character?.race || null, me.character?.social === 'noble') };
  }
  return request('api/nations');
}
// body: { op, nation, ... }
export async function nationsAct(body) {
  if (await isPreviewMode()) {
    const [N, B] = await Promise.all([import('./data/nations.mjs'), import('./data/building.mjs')]);
    await previewSocial.sync();
    const me = previewMe(), d = previewSocial.load();
    const target = d.groups && N.nationById(d.groups, body.nation);
    if (!target) throw new Error('There is no such nation.');
    const noble = me.character?.social === 'noble'; // (the social class the game worked out from the houses kept)
    const r = N.act(d.groups, me.username, body, { now: Date.now(), coins: me.character?.coins || 0, at: me.character?.location, keys: builtKeys(B, target.emperor), race: me.character?.race || null, noble });
    if (r.error) throw poor(r.error, r.need ?? null);
    d.groups.t = Date.now();
    previewSocial.save(d);
    const coins = updatePreviewAccount((acc) => { acc.character.coins += r.delta || 0; return acc.character.coins; });
    return { ok: true, text: r.text, coins, ...N.view(d.groups, me.username, Date.now(), me.character?.race || null, noble) };
  }
  return request('api/nations', { method: 'POST', body });
}
// Preview: the nation (with a government) on whose land the player was last saved, and its tax on a trade
async function previewSoil(me) {
  const [N, { plotOf }] = await Promise.all([import('./data/nations.mjs'), import('./data/world-layout.mjs')]);
  const at = me.character?.location;
  if (!Number.isFinite(at?.x)) return null;
  const { ix, iz } = plotOf(at.x, at.z);
  const plot = previewLand.all().find((p) => p.ix === ix && p.iz === iz);
  return (plot && N.nationOfEmperor(previewSocial.load().groups || {}, plot.owner)?.id) || null;
}
async function previewTradeSeen(T, s, name, now) {
  const v = T.view(s, name, now);
  if (v.trade?.soil) v.trade.duty = (await import('./data/nations.mjs')).dutyView(previewSocial.load().groups || {}, v.trade.soil, name);
  return v;
}

// ---------- trading between players (see data/trade.mjs) ----------
// Preview: the trades are one small document of their own in the page's database, written at once
// after each change (not on the 2.5 s delay the rest of the social data uses). The two players
// change it in turn within seconds, so a delayed write let one player's change overwrite the
// other's, and the trade never got anywhere. Only this small document is read at each check.
const previewTrades = {
  load() { try { return JSON.parse(storage.get('ar.preview.trades')) || null; } catch { return null; } },
  keep(s) { storage.set('ar.preview.trades', JSON.stringify(s)); },
  async sync() {
    if (!cloud) return;
    try {
      const snap = await cloud.doc('world/trades').get();
      const remote = snap.exists ? snap.data() : null, local = this.load();
      if (!remote || !Array.isArray(remote.list)) return;
      // the newer copy wins, but a Confirm (or a "taken") the older copy has for the same offers is
      // kept, so two players pressing Confirm at nearly the same moment both count
      const remoteWins = (remote.t || 0) > (local?.t || 0);
      const [win, lose] = remoteWins ? [remote, local] : [local, remote];
      let added = false;
      for (const t of win.list) {
        const o = lose?.list?.find((x) => x.id === t.id && x.v === t.v);
        if (!o) continue;
        const ok = { ...o.ok, ...t.ok }, taken = { ...o.taken, ...t.taken };
        if (Object.keys(ok).length + Object.keys(taken).length === Object.keys(t.ok || {}).length + Object.keys(t.taken || {}).length) continue;
        t.ok = ok; t.taken = taken; added = true;
        if (t.state === 'open' && ok.a && ok.b) { t.state = 'done'; t.doneAt = t.t; }
      }
      if (remoteWins) this.keep(remote);
      if (added) { win.t = Date.now(); await this.save(win); } // (then the other player's game sees it too)
    } catch { /* stay with what this browser has */ }
  },
  async save(s) {
    this.keep(s);
    if (!cloud) return;
    await pushing.get('world/trades'); // one write at a time
    const p = cloud.doc('world/trades').set(JSON.parse(JSON.stringify(s))).catch((e) => console.warn('Cloud save failed', e?.code || e));
    pushing.set('world/trades', p);
    await p;
  },
};
// The preview page has nobody else in it, so there a trade is between two accounts of the owner's
// (on two devices); standing close together isn't checked there.
export async function tradeView() {
  if (await isPreviewMode()) {
    const T = await import('./data/trade.mjs');
    await previewTrades.sync();
    return { ok: true, ...(await previewTradeSeen(T, previewTrades.load() || T.emptyTrades(), previewMe().username, Date.now())) };
  }
  return request('api/trade');
}
// body: { action: 'ask'|'answer'|'offer'|'confirm'|'cancel'|'taken', name, id, accept, offer, v }
export async function tradeAct(body) {
  if (await isPreviewMode()) {
    const T = await import('./data/trade.mjs');
    const { ITEMS } = await import('./data/items.mjs');
    await previewTrades.sync();
    const me = previewMe(), now = Date.now();
    const s = previewTrades.load() || T.emptyTrades();
    const id = String(body.id || '');
    let r;
    if (body.action === 'ask') {
      const t = previewSocial.find(body.name);
      if (t && !t.character) throw new Error(`${t.username} has no character yet.`);
      r = T.ask(s, me.username, t?.username || null, now);
    } else if (body.action === 'answer') {
      r = T.answer(s, me.username, id, body.accept === true, now);
      const soil = r.trade && await previewSoil(me); // a trade on a nation's land pays that nation's tax
      if (soil) r.trade.soil = soil;
    }
    else if (body.action === 'offer') {
      r = T.cleanOffer(body.offer, (x) => (ITEMS[x?.id] && Number.isInteger(x.n) && x.n >= 1 ? { ...x } : null));
      if (!r.error) r = T.canGive(me.character, r.offer).error ? T.canGive(me.character, r.offer) : T.setOffer(s, me.username, id, r.offer, now);
    } else if (body.action === 'confirm') {
      const t = s.list.find((x) => x.id === id && x.state === 'open');
      const other = t && previewSocial.find(T.otherOf(t, me.username));
      if (t && other?.character) {
        const { give, get } = T.sides(t, me.username);
        const can = T.canGive(me.character, give);
        if (can.error) throw new Error(can.error);
        if (T.bagAfter(me.character, give, get) > 30) throw new Error('Your bag has no room for all of that. Make some space first.');
        if (T.bagAfter(other.character, get, give) > 30) throw new Error(`${other.username}'s bag has no room for all of that.`);
      }
      r = T.confirm(s, me.username, id, body.v, now);
      if (r.done && r.trade.soil) {
        const N = await import('./data/nations.mjs');
        const d = previewSocial.load(), n = d.groups && N.nationById(d.groups, r.trade.soil);
        if (n) { r.trade.cut = N.takeDuty(d.groups, n, T.coinsGot(r.trade), now); d.groups.t = now; previewSocial.save(d); }
      }
    } else if (body.action === 'cancel') r = T.cancel(s, me.username, id, now);
    else if (body.action === 'taken') r = T.taken(s, me.username, id, now);
    else r = { error: 'Do what?' };
    if (r.error) throw new Error(r.error);
    s.t = now;
    await previewTrades.save(s);
    return { ok: true, done: !!r.done, ...(await previewTradeSeen(T, s, me.username, now)) };
  }
  return request('api/trade', { method: 'POST', body });
}

// ---------- meeting rooms in the Main Guild Hall ----------
function roomView(rentals, name) {
  return import('./data/interiors.mjs').then((R) => ({
    rentals: rentals.filter((r) => r.until > Date.now()).map((r) => ({ id: r.id, room: r.room, renter: r.renter, until: r.until, mine: r.renter === name, allowed: R.mayEnter(r, name), guests: R.mayEnter(r, name) ? r.guests : [] })),
  }));
}
// The Bounty Board in the Guild Hall (see data/guildcard.mjs)
export async function bountiesList() {
  if (await isPreviewMode()) {
    const B = await import('./data/guildcard.mjs');
    await previewSocial.sync();
    return { board: B.boardView(previewSocial.load().bounties || [], Date.now(), previewMe().username) };
  }
  return request('api/bounties');
}
export async function bountyPost(target, prize) {
  if (await isPreviewMode()) {
    const B = await import('./data/guildcard.mjs');
    const me = previewMe(), d = previewSocial.load();
    const check = B.checkBounty({ target, prize }, me.username);
    if (check.error) throw new Error(check.error);
    const who = previewSocial.find(check.target)?.username;
    if (!who) throw new Error(`No player or monster is called ${check.target}.`);
    const cost = check.prize + check.fee;
    const coins = updatePreviewAccount((acc) => {
      if (acc.character.coins < cost) throw poor(`You need ${moneyWords(cost)}: the ${moneyWords(check.prize)} prize and a ${moneyWords(check.fee)} fee.`, cost);
      acc.character.coins -= cost;
      return acc.character.coins;
    });
    d.bounties = [...(d.bounties || []), { id: Date.now(), target: who, by: me.username, prize: check.prize, at: Date.now(), state: 'open', t: Date.now() }];
    previewSocial.save(d);
    return { ok: true, coins, board: B.boardView(d.bounties, Date.now(), me.username) };
  }
  return request('api/bounties', { method: 'POST', body: { target, prize } });
}

export async function roomsList() {
  if (await isPreviewMode()) {
    await previewSocial.sync();
    return roomView(previewSocial.load().rentals || [], previewMe().username);
  }
  return request('api/rooms');
}
export async function roomRent(room, minutes, guests) {
  if (await isPreviewMode()) {
    const R = await import('./data/interiors.mjs');
    const me = previewMe(), d = previewSocial.load();
    d.rentals = (d.rentals || []).filter((r) => r.until > Date.now() - 86400000);
    const G = await import('./data/groups.mjs');
    const check = R.checkRent({ room, minutes, guests }, d.rentals, Date.now(), { emperor: !!G.emperorTitle(d.groups || G.emptyGroups(), me.username) });
    if (check.error) throw new Error(check.error);
    const missing = check.guests.filter((g) => !previewSocial.find(g));
    if (missing.length) throw new Error(`No player is called ${missing.join(', ')}.`);
    const coins = updatePreviewAccount((acc) => {
      if (acc.character.coins < check.cost) throw poor(`You need ${moneyWords(check.cost)}.`, check.cost);
      acc.character.coins -= check.cost;
      return acc.character.coins;
    });
    d.rentals.push({ id: Date.now(), room, renter: me.username, guests: check.guests.filter((g) => g.toLowerCase() !== me.username.toLowerCase()), until: Date.now() + minutes * 60000, t: Date.now() });
    previewSocial.save(d);
    return { ok: true, coins, ...(await roomView(d.rentals, me.username)) };
  }
  return request('api/rooms/rent', { method: 'POST', body: { room, minutes, guests } });
}
export async function roomGuests(id, guests) {
  if (await isPreviewMode()) {
    const R = await import('./data/interiors.mjs');
    const me = previewMe(), d = previewSocial.load();
    const r = (d.rentals || []).find((x) => x.id === id && x.renter === me.username && x.until > Date.now());
    if (!r) throw new Error('You are not renting that room.');
    const clean = R.cleanGuests(guests);
    if (clean.error) throw new Error(clean.error);
    r.guests = clean;
    r.t = Date.now();
    previewSocial.save(d);
    return { ok: true, ...(await roomView(d.rentals, me.username)) };
  }
  return request('api/rooms/guests', { method: 'POST', body: { id, guests } });
}
export async function setPartyInvites(partyInvites) {
  if (await isPreviewMode()) {
    return updatePreviewAccount((acc) => { acc.character.partyInvites = partyInvites; return { ok: true, partyInvites }; });
  }
  return request('api/party-invites', { method: 'POST', body: { partyInvites } });
}
export async function setPrivacy(privacy) {
  if (await isPreviewMode()) {
    return updatePreviewAccount((acc) => { acc.character.privacy = privacy; return { ok: true, privacy }; });
  }
  return request('api/privacy', { method: 'POST', body: { privacy } });
}

// Who can see where you are on their world map: 'friends' or 'off'
export async function setShareLocation(shareLocation) {
  if (await isPreviewMode()) {
    return updatePreviewAccount((acc) => { acc.character.shareLocation = shareLocation; return { ok: true, shareLocation }; });
  }
  return request('api/share-location', { method: 'POST', body: { shareLocation } });
}
// Your own marks on the world map, kept with your character
export async function saveMapMarks(marks) {
  if (await isPreviewMode()) {
    return updatePreviewAccount((acc) => { acc.character.mapMarks = marks; return { ok: true, marks }; });
  }
  return request('api/map-marks', { method: 'POST', body: { marks } });
}
// Where your friends are right now (those who share it). The preview page is yours alone.
export async function friendSpots() {
  if (await isPreviewMode()) return { friends: [], preview: true };
  return request('api/friends/where');
}

// Seeing other players: say where you are, hear who is close by. The preview page is yours alone.
export async function presence(spot) {
  if (await isPreviewMode()) return { players: [], preview: true };
  return request('api/presence', { method: 'POST', body: spot });
}
// The sign-in token, for the live connection to the game's own server (see live.js)
export const liveToken = () => token.get();

// ---------- things dropped on the ground (see data/drops.mjs, server/drops.js) ----------
// Online, the drops close by come back with each presence report. The preview page has nobody else
// in it, so there they are kept in this browser (a drop you leave is still there after a reload).
const previewDrops = {
  load() { try { return JSON.parse(storage.get('ar.preview.drops')) || []; } catch { return []; } },
  save(list) { storage.set('ar.preview.drops', JSON.stringify(list)); },
};
export async function dropsAround(spot) {
  const D = await import('./data/drops.mjs');
  const now = Date.now();
  return previewDrops.load().filter((d) => d.state === 'ground' && now - d.at < D.LAST_MS && d.place === (spot.place || 'out')
    && Math.hypot(d.x - spot.x, d.z - spot.z) < D.SEE_FAR).map(D.view);
}
// body: { action: 'drop'|'take'|'eat'|'grab'|'spill', ... } (see server/drops.js)
export async function dropAct(body) {
  if (!(await isPreviewMode())) return request('api/drops', { method: 'POST', body });
  const D = await import('./data/drops.mjs');
  const now = Date.now(), id = Number(body.id);
  const list = previewDrops.load().filter((d) => now - d.at < (d.state === 'ground' ? D.LAST_MS : D.CARRY_MS));
  const d = list.find((q) => q.id === id);
  let out;
  if (body.action === 'drop') {
    const item = { ...body.item, n: body.item.uid ? 1 : body.item.n };
    let by = '';
    try { by = previewMe().username; } catch { /* not signed in */ }
    const row = { id: Math.max(0, ...list.map((q) => q.id)) + 1, place: body.place || 'out', x: body.x, y: body.y, z: body.z, h: body.h || 0, item, by, at: now, state: 'ground' };
    list.push(row);
    out = { ok: true, drop: D.view(row) };
  } else if (!d || d.state !== (body.action === 'spill' ? 'carried' : 'ground')) throw new Error(body.action === 'take' ? 'Someone got there first.' : 'It is gone.');
  else if (body.action === 'take' || body.action === 'eat') { list.splice(list.indexOf(d), 1); out = { ok: true, item: d.item }; }
  else if (body.action === 'grab') { d.state = 'carried'; d.at = now; out = { ok: true }; }
  else if (body.action === 'spill') { Object.assign(d, { state: 'ground', x: body.x, y: body.y, z: body.z, place: body.place || 'out', at: now }); out = { ok: true, drop: D.view(d) }; }
  else throw new Error('Do what?');
  previewDrops.save(list);
  return out;
}

// ---------- bridges across the canyons (see data/bridges.mjs, server/bridges.js) ----------
// The preview page keeps everyone's bridges in this browser and the shared cloud document
const previewBridges = {
  all() { try { return JSON.parse(storage.get('ar.preview.bridges')) || []; } catch { return []; } },
  save(list) { storage.set('ar.preview.bridges', JSON.stringify(list)); cloudPush('world/bridges', { bridges: list }); },
};
const bridgeView = (list, name) => list.map((b) => ({ ...b, mine: b.by === name || undefined }));
export async function bridgeList() {
  if (!(await isPreviewMode())) return request('api/bridges');
  if (cloud) { const snap = await cloud.doc('world/bridges').get().catch(() => null); if (snap?.exists) storage.set('ar.preview.bridges', JSON.stringify(snap.data().bridges || [])); }
  return updatePreviewAccount((acc) => ({ ok: true, bridges: bridgeView(previewBridges.all(), acc.character.name) }));
}
// body: { action: 'build', kind, x1, z1, x2, z2, at } or { action: 'remove', id } -> { bridges, coins? }
export async function bridgeAct(body) {
  if (!(await isPreviewMode())) return request('api/bridges', { method: 'POST', body });
  const B = await import('./data/bridges.mjs');
  const { knownOf } = await import('./data/discoveries.mjs');
  return updatePreviewAccount((acc) => {
    const c = acc.character;
    let list = previewBridges.all();
    if (body.action === 'remove') {
      if (!list.some((b) => b.id === body.id && b.by === c.name)) throw new Error('That is not your bridge.');
      list = list.filter((b) => b.id !== body.id);
    } else {
      const plan = B.planBridge(body, { cls: c.cls, known: knownOf(c) });
      if (plan.error) throw new Error(plan.error);
      if (list.filter((b) => b.by === c.name).length >= B.MAX_MINE) throw new Error(`You already have ${B.MAX_MINE} bridges. Take one down first.`);
      const owner = (ix, iz) => previewLand.all().find((p) => p.ix === ix && p.iz === iz)?.owner ?? null;
      if (!B.endsFree(plan.bridge, c.name, owner)) throw new Error('One end is on someone else\'s land.');
      if (c.coins < plan.cost) throw poor(`You need ${moneyWords(plan.cost)}.`, plan.cost);
      c.coins -= plan.cost;
      list.push({ id: `p${Date.now().toString(36)}`, ...plan.bridge, by: c.name });
    }
    previewBridges.save(list);
    return { ok: true, coins: c.coins, bridges: bridgeView(list, c.name) };
  });
}

// Prayer times where you are, from the server's live source (null in the preview page, which has no
// server: the game then works them out itself, see data/prayer.mjs)
export async function prayerTimes({ lat, lon }, country) {
  if (await isPreviewMode()) return null;
  return request(`api/prayer?lat=${Number(lat)}&lon=${Number(lon)}&country=${encodeURIComponent(country || '')}`);
}
// For admins: everyone in the world right now, and where they are
export async function onlineNow() {
  if (await isPreviewMode()) return { players: [] };
  return request('api/admin/online');
}
export async function presenceLeave() {
  if (await isPreviewMode()) return { ok: true };
  return request('api/presence/leave', { method: 'POST', body: {} });
}

// Voice chat (16+): a short pass to join the voice room. The preview page has no voice server.
export async function voicePass() {
  if (await isPreviewMode()) throw new Error('Voice chat works on the live game only, not in this preview.');
  return request('api/voice/pass', { method: 'POST', body: {} });
}

// what you said in voice chat, written down by the browser, checked for bad words (a strong one bans you)
export async function voiceHeard(text) {
  if (await isPreviewMode()) return { ok: true };
  return request('api/voice/heard', { method: 'POST', body: { text } });
}

// ---------- the Colosseum: duels and the Weekly Championship (see server/arena.js) ----------
// The preview page has nobody else in it: only the practice bout works there.
export async function arenaBoard() {
  if (await isPreviewMode()) {
    const A = await import('./data/arena.mjs');
    const week = A.cupStart();
    return { ok: true, preview: true, me: { wins: 0, losses: 0, cupWins: 0, mailDuels: true, mailCup: true }, live: [], cup: { week, drawAt: week - A.CUP.drawBefore, roundMs: A.CUP.roundMs, drawn: false }, duels: [], champion: null };
  }
  return request('api/arena');
}
export async function arenaAct(body) {
  if (await isPreviewMode()) throw new Error('Duels and the championship are between real players, on the live game. Here in the preview, try a practice bout.');
  return request('api/arena', { method: 'POST', body });
}

// ---------- the Tower of Ascent: starting a climb, each floor cleared, the Climbers' Board (see server/ascent.js) ----------
// In the preview the board is made from every preview player's character (they are shared there).
export async function ascentBoard() {
  if (await isPreviewMode()) {
    const list = preview.accounts().filter((a) => a.character?.ascent?.best > 0).map(({ character: c }) => ({ name: c.name, best: c.ascent.best, at: c.ascent.at || 0 }))
      .sort((a, b) => b.best - a.best || a.at - b.at);
    const mine = previewSocial.me()?.character, best = mine?.ascent?.best || 0;
    const rank = best ? list.findIndex((r) => r.name === mine.name) + 1 : 0;
    return { ok: true, preview: true, me: { best, rank, last: mine?.ascent?.last || 0 }, top: list.slice(0, 20).map(({ name, best: b }) => ({ name, best: b })) };
  }
  return request('api/ascent');
}
export async function ascentAct(body) {
  if (await isPreviewMode()) {
    const A = await import('./data/ascent.mjs');
    const mine = previewSocial.me()?.character?.ascent, best = mine?.best || 0;
    if (body.do === 'start' && !A.canStartAt(Number(body.from), best, mine?.last)) throw new Error('The Teleporter only goes to Floor 1, to the floor just above a Floor Boss you have beaten, or back to the floor you were last on.');
    return { ok: true, best };
  }
  return request('api/ascent', { method: 'POST', body });
}

// The Core Reboot (data/gadgets.mjs, server/reboot.js): your friends and party members who are knocked
// down now ({ has, down: [{ name, left, friend, party, by }] }), and waking one ({ ok, name }). Only the
// online game's server can do it: it checks the friendship, the wait and your bag itself.
const REBOOT_ONLINE = 'The Core Reboot works in the online game, where the server can reach your friend.';
export async function rebootList() {
  if (await isPreviewMode()) return { ok: true, has: true, down: [], preview: REBOOT_ONLINE };
  return request('api/reboot');
}
export async function reboot(name) {
  if (await isPreviewMode()) throw new Error(REBOOT_ONLINE);
  return request('api/reboot', { method: 'POST', body: { name } });
}
