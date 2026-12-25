// Accounts: sign up, sign in (with 2-step sign-in), confirming the email, resetting and changing
// the password. Emails go out through mail.js; when no email service is set up, nothing that needs
// an email is asked for (and no code is ever shown on screen on the live site).
const crypto = require('node:crypto');
const db = require('./db');
const mail = require('./mail');
const totp = require('./totp');
const { cleanCountry } = require('../public/js/data/countries.mjs');
const { checkBirthdate, ageOf, ageRules, MIN_AGE, TOO_YOUNG } = require('../public/js/data/birthdate.mjs');
const { checkText } = require('../public/js/data/social.mjs');
const { TERMS_VERSION } = require('../public/js/data/terms.mjs');
const servers = require('./servers');
const { whoOf } = require('../public/js/data/servers.mjs');
const limits = require('./limits');
const { checkEmail } = require('./emailcheck');
const scrypt = require('node:util').promisify(crypto.scrypt);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const USERNAME_RE = /^[A-Za-z0-9_]{3,16}$/;
// Accounts made before email was required keep this stand-in (unique because the username is) and
// are asked to add a real email on their next visit.
const NO_EMAIL = '@no-email.local';
const hasEmail = (email) => !!email && !email.endsWith(NO_EMAIL);
const shownEmail = (email) => (hasEmail(email) ? email : '');
// "mo****@gmail.com", to say where a code went without showing the whole address
const hideEmail = (email) => email.replace(/^(.{1,2})[^@]*(@.*)$/, (m, a, b) => `${a}****${b}`);

const MIN = 60 * 1000;
const TTL = { verify: 5 * MIN, reset: 15 * MIN, signin: 10 * MIN, totp: 15 * MIN, staff: 10 * MIN };
const RESEND_AFTER = 45 * 1000; // a new code for the same thing at most this often
const MAX_TRIES = 5;

// (scrypt runs off the main thread: a sign-in never holds up the live world or other players)
async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(String(password), salt, 64);
  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

async function checkPassword(password, stored) {
  const [saltHex, hashHex] = String(stored || '').split(':');
  if (!saltHex || !hashHex || hashHex.length !== 128) return false;
  const hash = await scrypt(String(password || '').slice(0, 1024), Buffer.from(saltHex, 'hex'), 64);
  return crypto.timingSafeEqual(hash, Buffer.from(hashHex, 'hex'));
}

// A banned account: what the player is told (null when not banned)
function banned(row) {
  const until = Number(row?.banned_until) || 0;
  if (!(until === -1 || until > Date.now())) return null;
  const when = until === -1 ? 'for good' : `until ${new Date(until).toUTCString().replace(/:\d\d GMT$/, ' UTC')}`;
  return `This account is banned ${when}. Reason: ${row.ban_reason || 'not given'}.`;
}

// Sessions: the player keeps the token, the database only its SHA-256 (see schema.js). A session
// unused for SESSION_IDLE_MS ends; its last use is written at most every SESSION_TOUCH_MS.
const SESSION_IDLE_MS = 60 * 24 * 60 * MIN;
const SESSION_TOUCH_MS = 12 * 60 * MIN;
const tokenKey = (token) => `h${crypto.createHash('sha256').update(String(token)).digest('hex')}`;

async function newSession(accountId) {
  const token = crypto.randomBytes(32).toString('hex');
  await db.run('INSERT INTO sessions (token, account_id, seen_at) VALUES (?, ?, ?)', tokenKey(token), accountId, Date.now());
  return token;
}

async function publicAccount(row) {
  const character = await db.get('SELECT data FROM characters WHERE account_id = ?', row.id);
  return {
    username: row.username,
    email: shownEmail(row.email),
    emailVerified: !!row.email_verified,
    needsEmail: !hasEmail(row.email),
    twofa: row.twofa || null,
    birthdate: row.birthdate || null,
    age: ageOf(row.birthdate),
    needsBirthdate: !row.birthdate,
    // the age rules (under 13 can't play; blood and wounds from 14) and the game's terms
    ...ageRules(row.birthdate),
    termsVersion: Number(row.terms_version) || 0,
    needsTerms: (Number(row.terms_version) || 0) < TERMS_VERSION,
    tutorialDone: !!row.tutorial_done,
    // the official server this account plays on (it can't change), and who it is for
    server: await servers.find(row.server_code || await servers.mine()).then((s) => (s ? { code: s.code, name: s.name, continent: s.continent, region: s.region, who: whoOf(s) } : null)),
    // men and women play on separate servers: an account from before this gives its gender once; one
    // on a server not for its gender waits to be moved (see server/genders.js)
    gender: row.gender || null,
    needsGender: !row.gender,
    wrongServer: !!row.gender && !(await servers.fits(row)),
    // a message shown once when the player next comes in (the warning after being moved)
    notice: row.notice || null,
    keys: readKeys(row.keybinds),
    mail: mail.ready(),
    // admin access: the powers in the game this account has (fly, can't die, ...), and whether it can open the Admin Board
    powers: require('./staff').powersOf(row),
    adminBoard: require('./staff').canBoard(require('./staff').access(row)),
    character: character ? await require('./characters').withTuning(await require('./artifacts').settled(row.id, JSON.parse(character.data))) : null,
  };
}

// ---------- codes ----------
const sixDigits = () => String(crypto.randomInt(0, 1e6)).padStart(6, '0');
const codeHash = (ticket, code) => crypto.createHash('sha256').update(`${ticket}:${code}`).digest('hex');

// A new code of `kind` for the account (the older one of that kind stops working)
async function makeCode(accountId, kind, data = null) {
  const last = await db.get('SELECT created FROM auth_codes WHERE account_id = ? AND kind = ? ORDER BY created DESC LIMIT 1', accountId, kind);
  if (last && Date.now() - last.created < RESEND_AFTER && kind !== 'totp') {
    return { error: `A code was just sent. Please wait ${Math.ceil((RESEND_AFTER - (Date.now() - last.created)) / 1000)} seconds before asking for another.` };
  }
  await db.run('DELETE FROM auth_codes WHERE account_id = ? AND kind = ?', accountId, kind);
  await db.run('DELETE FROM auth_codes WHERE expires < ?', Date.now());
  const ticket = crypto.randomBytes(18).toString('hex');
  const code = sixDigits();
  await db.run('INSERT INTO auth_codes (ticket, account_id, kind, code_hash, data, expires, created) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ticket, accountId, kind, codeHash(ticket, code), data, Date.now() + TTL[kind], Date.now());
  return { ticket, code };
}

// Check a code. `check` replaces the normal check (for authenticator apps). The code is used up when right.
async function useCode(row, code, check = null) {
  if (!row || row.expires < Date.now()) return { error: 'That code has run out. Please ask for a new one.' };
  if (row.tries >= MAX_TRIES) return { error: 'Too many wrong codes. Please ask for a new one.' };
  code = String(code || '').replace(/\D/g, '');
  const right = check ? check(code) : code.length === 6 && crypto.timingSafeEqual(Buffer.from(codeHash(row.ticket, code)), Buffer.from(row.code_hash));
  if (!right) {
    await db.run('UPDATE auth_codes SET tries = tries + 1 WHERE ticket = ?', row.ticket);
    return { error: row.tries + 1 >= MAX_TRIES ? 'Too many wrong codes. Please ask for a new one.' : 'That code isn\'t right. Check it and try again.' };
  }
  await db.run('DELETE FROM auth_codes WHERE ticket = ?', row.ticket);
  return { ok: true };
}
const ticketRow = (ticket, kind) => db.get('SELECT * FROM auth_codes WHERE ticket = ? AND kind = ?', String(ticket || ''), kind);

// ---------- sign up and sign in ----------
async function signUp({ email, password, username, country, birthdate, terms, server, continent, gender }, ip = null) {
  email = String(email || '').trim();
  username = String(username || '').trim();
  password = String(password || '');

  if (password.length < 8) return { error: 'Your password needs at least 8 characters.' };
  if (!USERNAME_RE.test(username)) return { error: 'Usernames are 3 to 16 letters, numbers or underscores.' };
  if (checkText(username).words.length) return { error: 'Please choose a username without bad words.' };
  const born = checkBirthdate(birthdate);
  if (born.error) return born;
  if (ageOf(born.date) < MIN_AGE) return { error: TOO_YOUNG, tooYoung: true };
  if (!terms || Number(terms) !== TERMS_VERSION) return { error: 'Please tick the box to accept the game\'s policies to make an account.' };
  // a real email, checked with no code sent (made-up, throwaway, or a domain that takes no mail)
  const real = await checkEmail(email);
  if (real.error) return real;
  email = real.email;
  // (only accounts that pass every check above count towards the limit from one address)
  const flood = await limits.hit('signup-ip', ip, limits.RULES.signupIp);
  if (flood.error) return flood;
  if (await db.get('SELECT 1 FROM accounts WHERE lower(email) = lower(?)', email)) {
    return { error: 'An account with this email already exists. Try signing in.' };
  }
  if (await db.get('SELECT 1 FROM accounts WHERE lower(username) = lower(?)', username)) {
    return { error: 'That username is taken. Please choose another.' };
  }
  // the server they chose (its code, or any): the account is made on it and stays on it
  // (men and women play on separate servers: the gender picks which, and stays with the email)
  const chosen = await servers.choose(server, continent, gender);
  if (chosen.error) return chosen;
  const place = await servers.take(email, { gender, username });
  if (place.error) return place;

  let row;
  try {
    ({ rows: [row] } = await db.run('INSERT INTO accounts (email, username, password_hash, country, birthdate, terms_version, terms_at, server_code, gender) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *', email, username, await hashPassword(password), cleanCountry(country), born.date, TERMS_VERSION, Date.now(), chosen.server.code, gender));
  } catch (e) {
    await servers.release(email);
    // someone else took the name in the same moment
    if (e.code === '23505') return { error: 'That username or email was just taken. Please choose another.' };
    throw e;
  }
  // no code is needed to play: the player goes straight in and gets a welcome email. Confirming the email
  // is optional (Settings), and is asked only when they turn on 2-step sign-in with email codes.
  if (mail.ready()) {
    ({ rows: [row] } = await db.run('UPDATE accounts SET welcomed = true WHERE id = ? RETURNING *', row.id));
    await mail.welcome(row.email, row.username).catch(() => {});
  }
  return { token: await newSession(row.id), account: await publicAccount(row), isNew: true };
}

// `login` is a username or an email. With 2-step sign-in on, the answer is a ticket and the kind of
// code wanted ({ twofa: 'email' | 'app', ticket, sentTo }) instead of a sign-in.
// Guessing is limited: so many tries from one address, and so many wrong ones for one account.
async function signIn({ login, email, password }, ip = null) {
  login = String(login || email || '').trim().slice(0, 254);
  const flood = await limits.hit('signin-ip', ip, limits.RULES.signinIp);
  if (flood.error) return flood;
  const row = login && await db.get('SELECT * FROM accounts WHERE lower(email) = lower(?) OR lower(username) = lower(?)', login, login);
  if (row) {
    const locked = await limits.peek('signin-fail', row.id, limits.RULES.signinFail);
    if (locked.error) return locked;
  }
  if (!row || !(await checkPassword(password, row.password_hash))) {
    if (row) await limits.hit('signin-fail', row.id, limits.RULES.signinFail);
    // an email that plays on another of the game's servers: they are shown the way there
    const other = !row && EMAIL_RE.test(login) ? await servers.elsewhere(login) : null;
    if (other) return { error: `Your account is on the server ${other.name} (${other.code}).`, goTo: other.url || null };
    return { error: 'That username or email and password don\'t match an account.' };
  }
  if (banned(row)) return { error: banned(row), banned: true };
  await limits.clear('signin-fail', row.id);
  const way = row.twofa === 'app' && row.totp_secret ? 'app' : row.twofa === 'email' && mail.ready() && hasEmail(row.email) ? 'email' : null;
  if (way) return askSignInCode(row, way);
  return signedIn(row);
}

// A player whose email turns out not to be real (made before the check, or a domain that stopped
// taking mail) still comes in: they are only asked to change it (data/emailcheck.mjs).
async function signedIn(row) {
  const account = await publicAccount(row);
  if (hasEmail(row.email)) {
    const real = await checkEmail(row.email).catch(() => ({ ok: true }));
    if (real.error) account.emailProblem = real.error;
  }
  return { token: await newSession(row.id), account, isNew: false };
}

async function askSignInCode(row, way) {
  // an app ticket has no code of its own (the app makes them), so it is never held back for being recent
  if (way === 'app') await db.run("DELETE FROM auth_codes WHERE account_id = ? AND kind = 'signin'", row.id);
  const c = await makeCode(row.id, 'signin', way);
  if (c.error) return c;
  if (way === 'email') {
    const sent = await mail.signInCode(row.email, row.username, c.code);
    if (!sent.sent) {
      // never say a code went out when it didn't: drop it so "send again" isn't held back
      await db.run('DELETE FROM auth_codes WHERE ticket = ?', c.ticket);
      return { error: 'The sign-in code email couldn\'t be sent just now. Please try again in a minute.' };
    }
  }
  return { twofa: way, ticket: c.ticket, sentTo: way === 'email' ? hideEmail(row.email) : null, canEmail: mail.ready() && hasEmail(row.email) && !!row.email_verified };
}

// the second step: the code from the email or the app
async function signInCode({ ticket, code }) {
  const t = await ticketRow(ticket, 'signin');
  if (!t) return { error: 'This sign-in has run out. Please sign in again.' };
  const row = await db.get('SELECT * FROM accounts WHERE id = ?', t.account_id);
  const locked = await limits.peek('signin-fail', row.id, limits.RULES.signinFail);
  if (locked.error) return locked;
  const r = await useCode(t, code, t.data === 'app' ? (c) => totp.check(row.totp_secret, c) : null);
  if (r.error) { await limits.hit('signin-fail', row.id, limits.RULES.signinFail); return r; }
  await limits.clear('signin-fail', row.id);
  if (banned(row)) return { error: banned(row), banned: true };
  return signedIn(row);
}

// Lost the phone: send the sign-in code by email instead (only to a confirmed email)
async function signInByEmail({ ticket }) {
  const t = await ticketRow(ticket, 'signin');
  if (!t) return { error: 'This sign-in has run out. Please sign in again.' };
  const row = await db.get('SELECT * FROM accounts WHERE id = ?', t.account_id);
  if (!mail.ready() || !hasEmail(row.email) || !row.email_verified) return { error: 'This account has no confirmed email to send a code to.' };
  await db.run('UPDATE auth_codes SET created = 0 WHERE ticket = ?', t.ticket); // not held back by the app ticket
  return askSignInCode(row, 'email');
}

async function accountRow(token) {
  if (!token || typeof token !== 'string' || token.length > 128) return null;
  const key = tokenKey(token);
  const row = await db.get('SELECT a.*, s.seen_at AS session_seen_at FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.token = ?', key);
  if (!row) return null;
  const seen = row.session_seen_at;
  delete row.session_seen_at;
  const now = Date.now();
  // (a session from before seen_at was kept counts from now)
  if (seen && now - seen > SESSION_IDLE_MS) {
    await db.run('DELETE FROM sessions WHERE token = ?', key);
    return null;
  }
  if (now - seen > SESSION_TOUCH_MS) {
    await db.run('UPDATE sessions SET seen_at = ? WHERE token = ?', now, key);
    // and now and then, every long-unused session is cleared away
    if (Math.random() < 0.02) db.run('DELETE FROM sessions WHERE seen_at > 0 AND seen_at < ?', now - SESSION_IDLE_MS).catch(() => {});
  }
  return row;
}

async function accountFromToken(token) {
  const row = await accountRow(token);
  return row ? publicAccount(row) : null;
}

async function signOut(token) {
  if (token) await db.run('DELETE FROM sessions WHERE token = ?', tokenKey(token));
}

// ---------- the email ----------
// send (again) the email with the code that confirms the address (optional: from Settings, or when
// turning on 2-step sign-in with email codes)
async function sendVerify(row) {
  if (!mail.ready()) return { error: 'Emails aren\'t switched on in the game yet.' };
  if (!hasEmail(row.email)) return { error: 'Please add your email first.' };
  if (row.email_verified) return { ok: true, already: true };
  const c = await makeCode(row.id, 'verify');
  if (c.error) return c;
  const sent = await mail.verify(row.email, row.username, c.ticket, c.code);
  if (!sent.sent) {
    // never leave a code behind for an email that didn't go out: the next try sends straight away
    await db.run('DELETE FROM auth_codes WHERE ticket = ?', c.ticket);
    return { error: 'The email couldn\'t be sent just now. Please press Send the email again in a minute.' };
  }
  return { ok: true, sentTo: hideEmail(row.email) };
}

// confirm the email: from the link in the email (ticket and code), or by typing the code while signed in
async function verifyEmail({ ticket, code }, row = null) {
  let t;
  if (ticket) t = await ticketRow(ticket, 'verify');
  else if (row) t = await db.get("SELECT * FROM auth_codes WHERE account_id = ? AND kind = 'verify' ORDER BY created DESC LIMIT 1", row.id);
  if (!t) {
    if (row?.email_verified) return { ok: true };
    return { error: 'That code has run out. Please ask for a new one.' };
  }
  const r = await useCode(t, code);
  if (r.error) return r;
  const { rows: [acc] } = await db.run('UPDATE accounts SET email_verified = true WHERE id = ? RETURNING *', t.account_id);
  if (!acc.welcomed) {
    await db.run('UPDATE accounts SET welcomed = true WHERE id = ?', acc.id);
    await mail.welcome(acc.email, acc.username);
  }
  return { ok: true, account: await publicAccount(acc) };
}

// add an email (accounts from before it was required) or change it. Changing a real email needs the password.
async function setEmail(row, { email, password }) {
  email = String(email || '').trim();
  if (hasEmail(row.email) && !(await checkPassword(password, row.password_hash))) return { error: 'Your password isn\'t right.' };
  const real = await checkEmail(email);
  if (real.error) return real;
  email = real.email;
  if (email.toLowerCase() === row.email.toLowerCase()) return { error: 'That is already your email.' };
  if (await db.get('SELECT 1 FROM accounts WHERE lower(email) = lower(?) AND id != ?', email, row.id)) return { error: 'Another account already uses this email.' };
  const old = row.email, wasReal = hasEmail(old) && row.email_verified;
  // the new email takes this account's place on the server (refused if it already plays on another)
  const place = await servers.take(email, { gender: row.gender, username: row.username, was: hasEmail(old) ? old : null });
  if (place.error) return { error: place.error };
  let acc;
  try {
    ({ rows: [acc] } = await db.run('UPDATE accounts SET email = ?, email_verified = false WHERE id = ? RETURNING *', email, row.id));
  } catch (e) {
    await servers.release(email);
    if (e.code === '23505') return { error: 'Another account already uses this email.' };
    throw e;
  }
  if (hasEmail(old)) await servers.release(old);
  // 2-step sign-in by email can't go to an address that isn't confirmed yet
  if (acc.twofa === 'email') ({ rows: [acc] } = await db.run('UPDATE accounts SET twofa = NULL WHERE id = ? RETURNING *', acc.id));
  await db.run("DELETE FROM auth_codes WHERE account_id = ? AND kind = 'verify'", acc.id);
  if (wasReal) await mail.emailChanged(old, acc.username, email);
  return { ok: true, account: await publicAccount(acc) };
}

// the birth date, for accounts from before it was asked. Once saved, only an admin can change it.
async function setBirthdate(row, { birthdate }) {
  if (row.birthdate) return { error: 'Your birth date is already saved. If it is wrong, ask the game\'s owner.' };
  const born = checkBirthdate(birthdate);
  if (born.error) return born;
  const { rows: [acc] } = await db.run('UPDATE accounts SET birthdate = ? WHERE id = ? AND birthdate IS NULL RETURNING *', born.date, row.id);
  return { ok: true, account: await publicAccount(acc || row) };
}

// the player read and accepted the game's terms and privacy policy (data/terms.mjs)
async function acceptTerms(row, { version }) {
  if (Number(version) !== TERMS_VERSION) return { error: 'The terms changed while you were reading. Please read them again.' };
  const { rows: [acc] } = await db.run('UPDATE accounts SET terms_version = ?, terms_at = ? WHERE id = ? RETURNING *', TERMS_VERSION, Date.now(), row.id);
  return { ok: true, account: await publicAccount(acc || row) };
}
// may this account not play yet? (too young, or the terms not accepted): what it is told, or null
function mayNotPlay(row) {
  if (ageRules(row.birthdate).tooYoung) return { error: TOO_YOUNG, tooYoung: true };
  if ((Number(row.terms_version) || 0) < TERMS_VERSION) return { error: 'Please read and accept the game\'s policies first.', needsTerms: true };
  if (!row.gender) return { error: 'Please choose Male or Female first.', needsGender: true };
  return null;
}
// An account on a server that isn't for its gender can't play here (it waits to be moved)
async function wrongServer(row) {
  return (await servers.fits(row)) ? null : { error: 'This server is not for your account. Please sign in again to be moved to the right one.', wrongServer: true };
}

// the tutorial for new players was finished or skipped (it is shown once per account)
async function setTutorialDone(row) {
  await db.run('UPDATE accounts SET tutorial_done = true WHERE id = ?', row.id);
  return { ok: true };
}

// ---------- the player's keys (Settings → Controls) ----------
// only the shape is checked: action names and key names, at most 200 actions a set. Since devices
// keep their own keys the save is { v: 3, book: { device: { set, sets: [keys or null, keys or null] } } }
// for at most 12 devices; an older game still sends one set ({ action: [keys] }), kept as it is.
function readKeys(text) { try { return text ? JSON.parse(text) : null; } catch { return null; } }
function keySet(keys) {
  const out = {};
  for (const [id, v] of Object.entries(keys).slice(0, 200)) {
    if (!/^[a-z_0-9]{1,24}$/.test(id) || !Array.isArray(v)) continue; // (hot1, pick2 ...)
    // (main key, second key, gamepad button; a save from before gamepads has two and stays two)
    out[id] = v.slice(0, 3).map((k) => (typeof k === 'string' && /^[A-Za-z0-9]{1,24}$/.test(k) ? k : null));
  }
  return out;
}
const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
async function setKeys(row, { keys }) {
  if (!isObj(keys)) return { error: 'Those keys could not be saved.' };
  let out;
  if (keys.v === 3) {
    if (!isObj(keys.book)) return { error: 'Those keys could not be saved.' };
    const book = {};
    for (const [kind, page] of Object.entries(keys.book).slice(0, 12)) {
      if (!/^[a-z]{2,16}$/.test(kind) || !isObj(page)) continue;
      const sets = Array.isArray(page.sets) ? page.sets : [];
      book[kind] = { set: page.set === 1 ? 1 : 0, sets: [0, 1].map((i) => (isObj(sets[i]) ? keySet(sets[i]) : null)) };
    }
    out = { v: 3, book };
  } else out = keySet(keys);
  await db.run('UPDATE accounts SET keybinds = ? WHERE id = ?', JSON.stringify(out), row.id);
  return { ok: true };
}

// ---------- the password ----------
// a signed-in player changes it: the old password is needed
async function changePassword(row, { current, password }, keepToken) {
  password = String(password || '');
  if (!(await checkPassword(current, row.password_hash))) return { error: 'Your current password isn\'t right.' };
  if (password.length < 8) return { error: 'Your new password needs at least 8 characters.' };
  await db.run('UPDATE accounts SET password_hash = ? WHERE id = ?', await hashPassword(password), row.id);
  await db.run('DELETE FROM sessions WHERE account_id = ? AND token != ?', row.id, tokenKey(keepToken)); // other devices sign in again
  if (hasEmail(row.email)) await mail.passwordChanged(row.email, row.username);
  return { ok: true };
}

// "Forgot password?": a code by email. The answer is the same whether or not the account exists.
async function forgotPassword({ login }, ip = null) {
  if (!mail.ready()) return { error: 'Password reset by email isn\'t switched on yet. Please ask the game\'s owner for help.' };
  const flood = await limits.hit('code-ip', ip, limits.RULES.codeIp);
  if (flood.error) return flood;
  login = String(login || '').trim();
  const row = login && await db.get('SELECT * FROM accounts WHERE lower(email) = lower(?) OR lower(username) = lower(?)', login, login);
  if (!row || !hasEmail(row.email)) return { ok: true, ticket: crypto.randomBytes(18).toString('hex') };
  const c = await makeCode(row.id, 'reset');
  if (c.error) return c;
  await mail.reset(row.email, row.username, c.ticket, c.code);
  return { ok: true, ticket: c.ticket };
}

async function resetPassword({ ticket, code, password }, ip = null) {
  password = String(password || '');
  const flood = await limits.hit('code-ip', ip, limits.RULES.codeIp);
  if (flood.error) return flood;
  if (password.length < 8) return { error: 'Your new password needs at least 8 characters.' };
  const t = await ticketRow(ticket, 'reset');
  if (!t) return { error: 'That code isn\'t right, or it has run out. Please ask for a new one.' };
  const r = await useCode(t, code);
  if (r.error) return r;
  // the code came by email, so the email is confirmed too
  const { rows: [row] } = await db.run('UPDATE accounts SET password_hash = ?, email_verified = true WHERE id = ? RETURNING *', await hashPassword(password), t.account_id);
  await db.run('DELETE FROM sessions WHERE account_id = ?', row.id); // every device signs in again
  await db.run('DELETE FROM auth_codes WHERE account_id = ?', row.id);
  await mail.passwordChanged(row.email, row.username);
  return { ok: true, username: row.username };
}

// ---------- 2-step sign-in ----------
// Turn on codes by email. Step 1 is the password; if the email isn't confirmed yet, a code goes to it
// and step 2 is that code ({ code }), which confirms the email and turns 2-step sign-in on together.
async function twofaEmail(row, { password, code }) {
  if (!mail.ready()) return { error: 'Emails aren\'t switched on in the game yet, so codes can\'t be sent.' };
  if (!hasEmail(row.email)) return { error: 'Please add your email first.' };
  if (code !== undefined && !row.email_verified) {
    const v = await verifyEmail({ code }, row);
    if (v.error) return v;
  } else {
    if (!(await checkPassword(password, row.password_hash))) return { error: 'Your password isn\'t right.' };
    if (!row.email_verified) {
      const sent = await sendVerify(row);
      return sent.error ? sent : { confirm: true, sentTo: sent.sentTo };
    }
  }
  const { rows: [acc] } = await db.run("UPDATE accounts SET twofa = 'email', totp_secret = NULL WHERE id = ? RETURNING *", row.id);
  await mail.twofaChanged(acc.email, acc.username, true);
  return { ok: true, account: await publicAccount(acc) };
}

// set up an authenticator app: a new secret, shown as a key and a QR code; confirmed by its first code
async function twofaAppStart(row, { password }) {
  if (!(await checkPassword(password, row.password_hash))) return { error: 'Your password isn\'t right.' };
  const secret = totp.newSecret();
  const c = await makeCode(row.id, 'totp', secret);
  return { ok: true, secret, uri: totp.uri(secret, row.username), ticket: c.ticket };
}

async function twofaAppConfirm(row, { code }) {
  const t = await db.get("SELECT * FROM auth_codes WHERE account_id = ? AND kind = 'totp' ORDER BY created DESC LIMIT 1", row.id);
  if (!t) return { error: 'Please start setting up the app again.' };
  const r = await useCode(t, code, (c) => totp.check(t.data, c));
  if (r.error) return r;
  const { rows: [acc] } = await db.run("UPDATE accounts SET twofa = 'app', totp_secret = ? WHERE id = ? RETURNING *", t.data, row.id);
  if (hasEmail(acc.email)) await mail.twofaChanged(acc.email, acc.username, true);
  return { ok: true, account: await publicAccount(acc) };
}

async function twofaOff(row, { password }) {
  if (!(await checkPassword(password, row.password_hash))) return { error: 'Your password isn\'t right.' };
  const { rows: [acc] } = await db.run('UPDATE accounts SET twofa = NULL, totp_secret = NULL WHERE id = ? RETURNING *', row.id);
  if (row.twofa && hasEmail(acc.email)) await mail.twofaChanged(acc.email, acc.username, false);
  return { ok: true, account: await publicAccount(acc) };
}

// ---------- deleting the account ----------
// The player deletes their own account (Options > Settings in the game, or Profile on the website):
// the password and the username typed again. Everything the account owns goes with it (ON DELETE
// CASCADE), and so do its chat lines; the email is free to join a server again. The owner's account
// can't be deleted this way (another owner, or the database, has to do it).
async function deleteAccount(row, { password, confirm }) {
  if (!(await checkPassword(password, row.password_hash))) return { error: 'Your password isn\'t right.' };
  if (String(confirm || '').trim().toLowerCase() !== String(row.username || '').toLowerCase()) return { error: `Type your username (${row.username}) to confirm.` };
  if (require('./staff').isOwner(row)) return { error: 'This is an owner account: remove its email from ADMIN_EMAILS first.' };
  await db.run("DELETE FROM chat WHERE from_id = ? OR channel LIKE ? OR channel LIKE ?", row.id, `dm:${row.id}:%`, `dm:%:${row.id}`);
  await db.run('DELETE FROM accounts WHERE id = ?', row.id);
  await require('./servers').release(row.email);
  if (hasEmail(row.email) && row.email_verified) await mail.accountDeleted(row.email, row.username).catch(() => {});
  return { ok: true };
}

module.exports = {
  shownEmail, hasEmail, banned, publicAccount, hashPassword, checkPassword, signUp, signIn, signInCode, signInByEmail, signOut, accountFromToken, accountRow,
  makeCode, useCode, ticketRow, hideEmail,
  sendVerify, verifyEmail, setEmail, setBirthdate, acceptTerms, mayNotPlay, wrongServer, setKeys, setTutorialDone, changePassword, forgotPassword, resetPassword, twofaEmail, twofaAppStart, twofaAppConfirm, twofaOff, deleteAccount,
};
