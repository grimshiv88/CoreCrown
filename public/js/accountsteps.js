// The steps between typing the password and entering the realm: the 2-step sign-in code, the birth
// date, the game's terms and the gender (accounts from before they were asked), the age check (12 and over),
// adding an email (accounts from before it was required), and "Forgot password?". No emailed code is
// needed to make an account or to come in, unless the player turned on 2-step sign-in in Settings.
// They all show in the one panel #auth-step on the title screen.
import * as api from './api.js';
import { TERMS_VERSION, TERMS_DATE } from './data/terms.mjs';
import { TOO_YOUNG } from './data/birthdate.mjs';

import { esc } from './esc.mjs';
const codeInput = (value = '') => `<label>Code<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" value="${esc(value)}" required></label>`;
const pwInput = (name, label, auto) => `<label>${label}<input name="${name}" type="password" autocomplete="${auto}" required></label>`;
// in the preview no email can be sent, so the code is shown here (the live game never does this)
const previewNote = (r) => (r?.previewCode ? `<p class="preview-code">Preview only, no real email is sent here. Your code is <b>${esc(r.previewCode)}</b></p>` : '');

// `show(panelId)` switches the title-screen panel, `enter(result)` goes into the realm
export function accountSteps({ el, show, enter }) {
  function render(html, onSubmit, buttons = {}) {
    el.innerHTML = html;
    show('auth-step');
    const form = el.querySelector('form');
    const error = el.querySelector('.error');
    const submit = form.querySelector('button[type=submit]');
    const run = async (fn) => {
      error.textContent = '';
      if (submit) submit.disabled = true;
      try { await fn(); } catch (err) { error.textContent = err.message; } finally { if (submit) submit.disabled = false; }
    };
    form.addEventListener('submit', (e) => { e.preventDefault(); run(() => onSubmit(Object.fromEntries(new FormData(form)))); });
    for (const [sel, fn] of Object.entries(buttons)) el.querySelector(sel)?.addEventListener('click', () => run(fn));
  }
  const logOut = async () => { await api.signOut(); show('choose'); };

  // what comes next after signing in or up
  function next(r) {
    if (r.twofa) return askSignInCode(r);
    if (r.account.needsBirthdate) return askBirthdate(r);
    if (r.account.tooYoung) return tooYoung();
    if (r.account.needsTerms) return askTerms(r);
    if (r.account.needsGender) return askGender(r);
    if (r.account.wrongServer) return askMove(r);
    if (r.account.needsEmail) return askEmail(r);
    if (r.account.emailProblem) return askFixEmail(r);
    if (r.account.notice) return showNotice(r);
    return enter(r);
  }

  // Men and women play on separate servers: accounts from before give their gender once
  function askGender(r) {
    render(`<h2>Male or Female</h2><form novalidate>
      <p class="hint">Men and women now play on separate servers, so every account needs its gender. Others never see it. It can't be changed later. If this server is not for you, your account moves with your character to one that is.</p>
      <fieldset class="gender-pick"><legend>You are</legend>
        <label><input type="radio" name="gender" value="male"><span>Male</span></label>
        <label><input type="radio" name="gender" value="female"><span>Female</span></label>
      </fieldset>
      <p class="hint">Pretending to be the other gender gets an account moved with a warning, and banned the second time.</p>
      <p class="error" role="alert"></p>
      <button class="gold-button" type="submit">Save</button>
      <button class="link-button" type="button" data-logout>Log out</button></form>`,
    async ({ gender }) => {
      if (!gender) throw new Error('Choose Male or Female.');
      moved(r, await api.setGender(gender));
    }, { '[data-logout]': logOut });
  }
  // on a server that isn't for the account's gender (no server for it was open before)
  function askMove(r, waiting = '') {
    render(`<h2>Your server</h2><form novalidate>
      <p class="hint">${esc(waiting || `This server is not for your account: men and women play on separate servers. Press Move my account to go, with your character, to a ${r.account.gender === 'female' ? "women's" : "men's"} server.`)}</p>
      <p class="error" role="alert"></p>
      <button class="gold-button" type="submit">${waiting ? 'Try again' : 'Move my account'}</button>
      <button class="link-button" type="button" data-logout>Log out</button></form>`,
    async () => moved(r, await api.moveToMyServer()), { '[data-logout]': logOut });
  }
  // the answer to the gender or a move: carry on, wait, or go to the account's new server
  function moved(r, res) {
    if (res.waiting) return askMove({ ...r, account: res.account }, res.waiting);
    if (!res.moved) return next({ ...r, account: res.account });
    api.signOut().catch(() => {});
    const to = res.moved;
    render(`<h2>Your account moved</h2><form novalidate>
      <p class="hint">Your account is now on <b>${esc(to.name)}</b> (${esc(to.code)})${res.username && res.username !== r.account.username ? `, with the name <b>${esc(res.username)}</b> (yours was taken there)` : ''}. Your character, level, items and coins went with it. Sign in there with the same email and password.</p>
      <p class="error" role="alert"></p>
      ${to.url ? `<a class="gold-button" href="${esc(to.url)}/">Go to ${esc(to.name)}</a>` : ''}
      <button class="link-button" type="button" data-back>Back</button></form>`,
    async () => {}, { '[data-back]': () => show('choose') });
  }
  // a message for this player, shown once (the warning after being moved)
  function showNotice(r) {
    render(`<h2>Please read</h2><form novalidate>
      <p class="hint">${esc(r.account.notice)}</p>
      <p class="error" role="alert"></p>
      <button class="gold-button" type="submit">I understand</button></form>`,
    async () => { await api.noticeSeen(); next({ ...r, account: { ...r.account, notice: null } }); });
  }

  // accounts from before the birth date was asked
  function askBirthdate(r) {
    render(`<h2>Your birth date</h2><form novalidate>
      <p class="hint">Every account needs a birth date now. Others never see it. It keeps age rules fair, like voice chat for players 16 and over. It can't be changed later, so please make sure it's right.</p>
      <label>Birth date<input name="birthdate" type="date" min="1900-01-01" max="${new Date().toISOString().slice(0, 10)}" required></label>
      <p class="error" role="alert"></p>
      <button class="gold-button" type="submit">Save</button>
      <button class="link-button" type="button" data-logout>Log out</button></form>`,
    async ({ birthdate }) => next({ ...r, account: (await api.setBirthdate(birthdate)).account }), { '[data-logout]': logOut });
  }

  // nobody under 13 plays (the server refuses too)
  function tooYoung() {
    render(`<h2>Not yet</h2><form novalidate>
      <p class="hint">${esc(TOO_YOUNG)}</p>
      <p class="error" role="alert"></p>
      <button class="gold-button" type="submit">Log out</button></form>`, logOut);
  }

  // the game's four policies (data/terms.mjs): accepted at sign-up, and again whenever they change
  function askTerms(r) {
    render(`<h2>Game policies</h2><form novalidate>
      <p class="hint">${r.account.termsVersion ? 'The game\'s policies have changed' : 'Before you play, please read the game\'s policies'} (version ${TERMS_VERSION}, ${esc(TERMS_DATE)}). They cover the age rules, how to behave, the automatic bans for bad words, what the game keeps about you and how to delete it, refunds, and what is kept on your device.</p>
      <label class="remember terms-ok"><input name="ok" type="checkbox"> <span>I have read and accept the <button type="button" class="link-inline" data-terms="terms">Terms of Service</button>, <button type="button" class="link-inline" data-terms="privacy">Privacy Policy</button>, <button type="button" class="link-inline" data-terms="refunds">Refund Policy</button> and <button type="button" class="link-inline" data-terms="cookies">Cookie Policy</button>. If I am under 18, a parent or guardian agrees too.</span></label>
      <p class="hint">Select a policy's name to read it.</p>
      <p class="error" role="alert"></p>
      <button class="gold-button" type="submit">Accept and play</button>
      <button class="link-button" type="button" data-logout>Log out</button></form>`,
    async ({ ok }) => {
      if (ok === undefined) throw new Error('Tick the box to accept the policies, or log out.');
      next({ ...r, account: (await api.acceptTerms(TERMS_VERSION)).account });
    }, { '[data-logout]': logOut });
  }

  function askSignInCode(t) {
    const app = t.twofa === 'app';
    render(`<h2>2-step sign-in</h2><form novalidate>
      <p class="hint">${app ? 'Open your authenticator app and type the 6-digit code it shows for Corecrown.' : `We emailed a code to <b>${esc(t.sentTo)}</b>. Type it here. It works for 10 minutes.`}</p>
      ${previewNote(t)}${codeInput()}
      <p class="error" role="alert"></p>
      <button class="gold-button" type="submit">Sign In</button>
      ${app && t.canEmail ? '<button class="link-button" type="button" data-by-email>Lost your phone? Email me a code instead</button>' : ''}
      <button class="link-button" type="button" data-back>Back</button></form>`,
    async ({ code }) => next(await api.signInCode(t.ticket, code)),
    { '[data-by-email]': async () => askSignInCode(await api.signInByEmail(t.ticket)), '[data-back]': () => show('signin') });
  }

  // accounts from before an email was required
  function askEmail(r) {
    render(`<h2>Add your email</h2><form novalidate>
      <p class="hint">Every account needs an email now. It gets your account back if you forget your password. Others never see it.</p>
      <label>Email<input name="email" type="email" autocomplete="email" required></label>
      <p class="error" role="alert"></p>
      <button class="gold-button" type="submit">Add email</button>
      <button class="link-button" type="button" data-logout>Log out</button></form>`,
    async ({ email }) => next({ ...r, account: (await api.setEmail(email)).account }), { '[data-logout]': logOut });
  }

  // the account's email isn't a real one (made before the check, or its domain takes no mail): the
  // player is asked to change it, and can still play with "Not now" (asked again next sign-in)
  function askFixEmail(r) {
    render(`<h2>Check your email</h2><form novalidate>
      <p class="hint">Your account's email is <b>${esc(r.account.email)}</b>. ${esc(r.account.emailProblem)}</p>
      <p class="hint">Without a real email you can't get your account back if you forget your password. No code is sent.</p>
      <label>New email<input name="email" type="email" autocomplete="email" required></label>
      ${pwInput('password', 'Password', 'current-password')}
      <p class="error" role="alert"></p>
      <button class="gold-button" type="submit">Change email</button>
      <button class="link-button" type="button" data-later>Not now</button></form>`,
    async ({ email, password }) => next({ ...r, account: (await api.setEmail(email, password)).account }),
    { '[data-later]': () => next({ ...r, account: { ...r.account, emailProblem: null } }) });
  }

  // after "Forgot password?" (`f` holds the ticket), or the link in the reset email (with its code)
  function askReset(f, code = '') {
    render(`<h2>Choose a new password</h2><form novalidate>
      <p class="hint">${code ? 'Type your new password.' : 'If the account has an email, we sent it a code. Type it here with your new password. The code works for 15 minutes.'}</p>
      ${previewNote(f)}${codeInput(code)}
      ${pwInput('password', 'New password', 'new-password')}${pwInput('confirm', 'Type it again', 'new-password')}
      <p class="error" role="alert"></p>
      <button class="gold-button" type="submit">Save new password</button>
      <button class="link-button" type="button" data-back>Back</button></form>`,
    async ({ code: c, password, confirm }) => {
      if (password !== confirm) throw new Error('The two passwords don\'t match.');
      const r = await api.resetPassword({ ticket: f.ticket, code: c, password });
      done('Password changed', `Sign in as <b>${esc(r.username)}</b> with your new password. Every device was signed out.`);
    }, { '[data-back]': () => show('signin') });
  }

  function done(title, text) {
    render(`<h2>${esc(title)}</h2><form novalidate><p class="hint">${text}</p><p class="error" role="alert"></p>
      <button class="gold-button" type="submit">Sign In</button></form>`, () => show('signin'));
  }

  // the link in an email opens the game with ?verify=... or ?reset=...
  async function fromLink() {
    const q = new URLSearchParams(location.search);
    const verify = q.get('verify'), reset = q.get('reset'), code = q.get('code') || '';
    if (!verify && !reset) return false;
    history.replaceState(null, '', location.pathname);
    if (reset) { askReset({ ticket: reset }, code); return true; }
    try {
      await api.verifyEmail({ ticket: verify, code });
      const me = await api.resume();
      if (me?.account) {
        render(`<h2>Email confirmed</h2><form novalidate><p class="hint">Thank you. Your email is confirmed.</p><p class="error" role="alert"></p>
          <button class="gold-button" type="submit">Enter the realm</button></form>`, () => next(me));
      } else done('Email confirmed', 'Thank you. Sign in to play.');
    } catch (err) {
      done('That link didn\'t work', `${esc(err.message)} Sign in, and you can send a new email from Settings.`);
    }
    return true;
  }

  return { next, askReset, fromLink };
}
