// The server's real-email check, with no code sent: everything in data/emailcheck.mjs, then
// - the full list of throwaway email services (the disposable-email-domains package, 120,000+), and
// - whether the domain can receive mail: it has a mail server (MX) in DNS, or at least an address
//   record, and has not said it takes no mail (a "null MX", like example.com).
// When DNS can't answer (a timeout, or DNS not working here at all) the address is let through:
// a fault on our side must never stop a real player. Answers are kept for a while so a busy
// sign-up hour asks DNS about gmail.com once, not a thousand times.
// This can't prove the mailbox exists or is the player's: only an emailed code can, and that is
// the player's choice (2-step sign-in in Settings).
const dnsDefault = require('node:dns').promises;
const { checkEmailShape, throwaway, KNOWN_PROVIDERS } = require('../public/js/data/emailcheck.mjs');

let dns = dnsDefault;
let throwawaySet = null; // loaded on the first check (about 2 MB), not when the server starts
const throwawayDomains = () => {
  if (!throwawaySet) {
    throwawaySet = new Set(require('disposable-email-domains'));
    throwawaySet.wildcards = require('disposable-email-domains/wildcard.json');
  }
  return throwawaySet;
};
// "x.mailinator.com" counts too, and the wildcard list covers whole families of domains
function isThrowaway(domain) {
  const set = throwawayDomains();
  const parts = domain.split('.');
  for (let i = 0; i < parts.length - 1; i++) if (set.has(parts.slice(i).join('.'))) return true;
  return set.wildcards.some((w) => domain === w || domain.endsWith(`.${w}`));
}

const TIMEOUT_MS = 3000;
const KEEP_MS = 6 * 60 * 60 * 1000;
const KEEP_UNKNOWN_MS = 2 * 60 * 1000;
const cache = new Map(); // domain -> { ok: true | false | null, until }
const withTimeout = (p) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(Object.assign(new Error('timeout'), { code: 'ETIMEOUT' })), TIMEOUT_MS).unref())]);
const NOT_THERE = new Set(['ENOTFOUND', 'ENODATA', 'NXDOMAIN']);

// true: it takes mail; false: it can't; null: DNS couldn't tell
async function lookUp(domain) {
  try {
    const mx = await withTimeout(dns.resolveMx(domain));
    if (mx.length) return !mx.every((m) => !m.exchange || m.exchange === '.'); // a null MX says "no mail here"
  } catch (e) {
    if (!NOT_THERE.has(e.code)) return null;
  }
  // no MX: mail still goes to the domain's own address, if it has one
  for (const kind of ['resolve4', 'resolve6']) {
    try { if ((await withTimeout(dns[kind](domain))).length) return true; } catch (e) { if (!NOT_THERE.has(e.code)) return null; }
  }
  return false;
}

// "gmail.com has no mail server" only means something if DNS works here at all
let dnsWorks = { ok: null, until: 0 };
async function dnsWorking() {
  if (dnsWorks.until > Date.now()) return dnsWorks.ok;
  const ok = (await lookUp('gmail.com')) === true;
  dnsWorks = { ok, until: Date.now() + (ok ? KEEP_MS : KEEP_UNKNOWN_MS) };
  return ok;
}

async function receivesMail(domain) {
  const kept = cache.get(domain);
  if (kept && kept.until > Date.now()) return kept.ok;
  let ok = await lookUp(domain);
  if (ok === false && !(await dnsWorking())) ok = null;
  if (cache.size > 5000) cache.clear();
  cache.set(domain, { ok, until: Date.now() + (ok === null ? KEEP_UNKNOWN_MS : KEEP_MS) });
  return ok;
}

// { ok, email } or { error, suggest?, throwaway? }
async function checkEmail(input) {
  const shape = checkEmailShape(input);
  if (shape.error) return shape;
  const { email, domain } = shape;
  if (KNOWN_PROVIDERS.has(domain)) return { ok: true, email };
  if (isThrowaway(domain)) return throwaway();
  if (process.env.EMAIL_DNS_CHECK === 'off') return { ok: true, email };
  if ((await receivesMail(domain)) === false) {
    return { error: `${domain} can't receive emails. Please check the address, or use another email.`, noMail: true };
  }
  return { ok: true, email };
}

module.exports = {
  checkEmail,
  // for tests: a stand-in for DNS, and forgetting what was kept
  _setDns(d) { dns = d || dnsDefault; cache.clear(); dnsWorks = { ok: null, until: 0 }; },
};
