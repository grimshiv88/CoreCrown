// Is this a real email? Checked with no code sent (the player never types a code to play).
// This part runs the same in the game and on the server: the shape of the address, the obvious
// made-up ones ("fake@", "asdf@"), common typos of the big providers ("gmial.com", with the right
// one suggested), and the best-known throwaway services. The server adds two more checks in
// server/emailcheck.js: the full list of over 120,000 throwaway domains, and whether the domain
// can receive mail at all (it has a mail server in DNS).
// None of this can prove the mailbox exists or belongs to the player: only an emailed code or link
// can do that, and it is the player's choice in Settings (2-step sign-in).

// the big providers: never a typo, never checked further
export const KNOWN_PROVIDERS = new Set([
  'gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'live.com', 'msn.com', 'yahoo.com', 'ymail.com',
  'icloud.com', 'me.com', 'mac.com', 'aol.com', 'proton.me', 'protonmail.com', 'pm.me', 'mail.com', 'email.com',
  'gmx.com', 'gmx.de', 'gmx.net', 'web.de', 'yandex.com', 'yandex.ru', 'mail.ru', 'zoho.com', 'tutanota.com',
  'hotmail.co.uk', 'yahoo.co.uk', 'outlook.sa', 'hotmail.fr', 'yahoo.fr', 'live.co.uk', 'qq.com', '163.com',
  'naver.com', 'fastmail.com', 'hey.com', 'emirates.net.ae', 'eim.ae',
]);
// the ones typos are measured against (the most used; short names like aol.com are left out,
// because real domains one letter away from them are common)
const TYPO_TARGETS = ['gmail.com', 'outlook.com', 'hotmail.com', 'yahoo.com', 'icloud.com', 'protonmail.com'];

// throwaway inboxes anyone can read (the server knows many more)
export const COMMON_THROWAWAY = new Set([
  'mailinator.com', 'yopmail.com', 'guerrillamail.com', 'guerrillamail.net', 'sharklasers.com', '10minutemail.com',
  'temp-mail.org', 'tempmail.com', 'tempmail.net', 'tempmailo.com', 'tempail.com', 'throwawaymail.com', 'trashmail.com',
  'getnada.com', 'nada.email', 'maildrop.cc', 'dispostable.com', 'mailnesia.com', 'mintemail.com', 'fakeinbox.com',
  'emailondeck.com', 'mohmal.com', 'moakt.com', 'spamgourmet.com', 'mailcatch.com', 'mytemp.email', 'tmpmail.org',
  'tmail.ws', 'burnermail.io', 'discard.email', 'fakemail.net', 'emailfake.com', 'inboxkitten.com', 'mail.tm',
  'grr.la', 'spam4.me', 'trash-mail.com', 'mailpoof.com', 'linshiyouxiang.net', 'tempr.email', 'byom.de',
]);

// addresses people type when they don't want to give a real one
const MADE_UP = new Set(['fake', 'fakeemail', 'fakemail', 'noemail', 'nomail', 'none', 'nobody', 'null', 'nothing',
  'asdf', 'asdfgh', 'asdfghjkl', 'qwerty', 'qwertyuiop', 'test', 'testing', 'tester', 'example', 'sample', 'abc', 'abcd',
  'abcdef', 'abc123', '123', '1234', '12345', '123456', 'xxx', 'xyz', 'na', 'n/a', 'no', 'idk', 'random', 'someone', 'email', 'myemail']);
// endings that can never get mail (example.com is refused by the server's mail-server check)
const RESERVED_TLDS = new Set(['test', 'example', 'invalid', 'localhost', 'local', 'internal', 'lan', 'home', 'corp']);

const LOCAL_RE = /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/;
const LABEL_RE = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;
const TLD_RE = /^([a-z]{2,24}|xn--[a-z0-9-]{1,59})$/;

// Damerau-Levenshtein distance, stopping once it passes 1 (a typo is one wrong, missing, extra or
// swapped letter)
function oneOff(a, b) {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  const ra = a.slice(i), rb = b.slice(i);
  if (ra.slice(1) === rb.slice(1) || ra.slice(1) === rb || ra === rb.slice(1)) return true;
  return ra.length > 1 && ra[0] === rb[1] && ra[1] === rb[0] && ra.slice(2) === rb.slice(2);
}

// the domain a typo most likely meant ("gmial.com" -> "gmail.com"), or null
export function typoOf(domain) {
  if (KNOWN_PROVIDERS.has(domain)) return null;
  const hit = TYPO_TARGETS.find((t) => oneOff(domain, t));
  if (hit) return hit;
  // the right name with a wrong ending: gmail.con, gmail.co, hotmail.cm
  const [name, ...rest] = domain.split('.');
  const end = rest.join('.');
  const same = TYPO_TARGETS.find((t) => t.split('.')[0] === name);
  if (same && ['con', 'co', 'cm', 'om', 'cmo', 'comm', 'coom', 'vom', 'xom', 'c', 'ocm'].includes(end)) return same;
  return null;
}

// What is wrong with the address, without asking anyone: { error, suggest? } or { ok, email, domain }
export function checkEmailShape(input) {
  const email = String(input || '').trim();
  if (!email) return { error: 'Please enter your email. It gets your account back if you forget your password.' };
  const bad = { error: 'That doesn\'t look like a real email address. Please check it.' };
  if (email.length > 254 || (email.match(/@/g) || []).length !== 1) return bad;
  const [local, rawDomain] = email.split('@');
  const domain = rawDomain.toLowerCase().replace(/\.$/, '');
  if (!local || local.length > 64 || !LOCAL_RE.test(local)) return bad;
  const labels = domain.split('.');
  if (labels.length < 2 || domain.length > 253 || !labels.every((l) => LABEL_RE.test(l)) || !TLD_RE.test(labels.at(-1))) return bad;
  if (RESERVED_TLDS.has(labels.at(-1))) {
    return { error: 'That email can\'t receive mail. Please use your real email.' };
  }
  const suggest = typoOf(domain);
  if (suggest) return { error: `Did you mean ${local}@${suggest}? Please check the part after the @.`, suggest: `${local}@${suggest}` };
  const plain = local.toLowerCase().replace(/[._-]+/g, '');
  if (MADE_UP.has(plain) || /^(.)\1{2,}$/.test(plain)) return { error: 'That looks like a made-up email. Please use your real one: it is how you get your account back.' };
  if (COMMON_THROWAWAY.has(domain)) return throwaway();
  return { ok: true, email, domain };
}

export const throwaway = () => ({ error: 'Throwaway email services can\'t be used, because anyone can read them. Please use your own email.', throwaway: true });
