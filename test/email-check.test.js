// The real-email check, with no code sent: the address's shape, made-up ones, typos, throwaway
// services, and whether the domain can receive mail (DNS, here a stand-in). An account whose email
// fails it still signs in: the player is only asked to change it.
// The server part needs a Postgres to run against: DATABASE_URL=postgres://... node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const { checkEmailShape } = require('../public/js/data/emailcheck.mjs');
const emailcheck = require('../server/emailcheck');
const { TERMS_VERSION } = require('../public/js/data/terms.mjs');

const err = (code) => Object.assign(new Error(code), { code });
// a stand-in DNS: real-mail.org has a mail server, web-only.org only a web address, nullmx.org
// says it takes no mail, nowhere-xyz.org doesn't exist, slow.org never answers
const fakeDns = {
  async resolveMx(d) {
    if (d === 'gmail.com' || d === 'real-mail.org') return [{ exchange: `mx.${d}`, priority: 10 }];
    if (d === 'nullmx.org' || d === 'example.com') return [{ exchange: '', priority: 0 }];
    if (d === 'slow.org') return new Promise(() => {});
    if (d === 'web-only.org') throw err('ENODATA');
    throw err('ENOTFOUND');
  },
  async resolve4(d) { if (d === 'web-only.org') return ['203.0.113.5']; throw err('ENOTFOUND'); },
  async resolve6() { throw err('ENOTFOUND'); },
};

test('the shape of an address, made-up ones and typos are caught without asking anyone', () => {
  assert.ok(checkEmailShape('Mo.Ali+game@gmail.com').ok);
  assert.ok(checkEmailShape('player@company.ae').ok);
  for (const bad of ['', 'no-at-sign', 'a@b', 'a..b@x.com', '.a@x.com', 'a@-x.com', 'a@x.c0m', 'a@@x.com', 'a b@x.com', 'p@site.test', 'p@my.local']) {
    assert.ok(checkEmailShape(bad).error, bad);
  }
  for (const madeUp of ['fake@gmail.com', 'test@outlook.com', 'asdf@yahoo.com', 'aaaa@real.org', 'no.email@x.com']) {
    assert.match(checkEmailShape(madeUp).error, /made-up/, madeUp);
  }
  assert.equal(checkEmailShape('ali@gmial.com').suggest, 'ali@gmail.com');
  assert.equal(checkEmailShape('ali@hotmial.com').suggest, 'ali@hotmail.com');
  assert.equal(checkEmailShape('ali@gmail.con').suggest, 'ali@gmail.com');
  assert.ok(checkEmailShape('ali@mail.com').ok, 'a real provider one letter from gmail.com');
  assert.ok(checkEmailShape('ali@yopmail.com').throwaway);
});

test('the server refuses throwaway services and domains that take no mail, and lets DNS faults through', async () => {
  emailcheck._setDns(fakeDns);
  // (the 3 s DNS timeout's timer is unref'd so it never holds the server open; without a database
  //  server running beside this test nothing else keeps Node alive while slow.org waits, and the test
  //  was cancelled. This keeps it alive until the test is done.)
  const hold = setInterval(() => {}, 1000);
  try {
    assert.ok((await emailcheck.checkEmail('ali@gmail.com')).ok);
    assert.ok((await emailcheck.checkEmail('ali@real-mail.org')).ok);
    assert.ok((await emailcheck.checkEmail('ali@web-only.org')).ok, 'no MX, but mail goes to its address');
    assert.ok((await emailcheck.checkEmail('ali@guerrillamailblock.com')).throwaway, 'from the full list');
    assert.ok((await emailcheck.checkEmail('ali@inbox.mailinator.com')).throwaway, 'a part of a throwaway domain');
    assert.match((await emailcheck.checkEmail('ali@nowhere-xyz.org')).error, /can't receive emails/);
    assert.match((await emailcheck.checkEmail('ali@nullmx.org')).error, /can't receive emails/);
    assert.match((await emailcheck.checkEmail('ali@example.com')).error, /can't receive emails/);
    assert.ok((await emailcheck.checkEmail('ali@slow.org')).ok, 'a DNS timeout never stops a player');
    // DNS not working at all (even gmail.com unknown): nothing is refused for it
    emailcheck._setDns({ resolveMx: async () => { throw err('ENOTFOUND'); }, resolve4: async () => { throw err('ENOTFOUND'); }, resolve6: async () => { throw err('ENOTFOUND'); } });
    assert.ok((await emailcheck.checkEmail('ali@nowhere-xyz.org')).ok);
  } finally { emailcheck._setDns(null); clearInterval(hold); }
});

const skip = !process.env.DATABASE_URL && 'set DATABASE_URL to a test database';
const NAME = 'sv_emailchk_a';
let server, base, db;
const call = async (token, path, body) => {
  const res = await fetch(base + path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  return { status: res.status, ...(await res.json().catch(() => ({}))) };
};
test.before(async () => {
  if (skip) return;
  const app = await require('../server/boot.js')();
  db = require('../server/db');
  await db.run('DELETE FROM accounts WHERE username = ?', NAME);
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(async () => { if (!skip) { server.close(); await db.run('DELETE FROM accounts WHERE username = ?', NAME); } emailcheck._setDns(null); });

test('sign-up refuses a fake email; an old account with one still signs in and is asked to change it', { skip }, async () => {
  emailcheck._setDns(fakeDns);
  const form = { username: NAME, password: 'correct horse', birthdate: '1995-04-12', terms: TERMS_VERSION, gender: 'male' };
  for (const email of ['ali@nowhere-xyz.org', 'ali@yopmail.com', 'fake@gmail.com', 'ali@gmial.com']) {
    const r = await call(null, '/api/signup', { ...form, email });
    assert.equal(r.status, 400, email);
    assert.ok(r.error, email);
  }
  const ok = await call(null, '/api/signup', { ...form, email: `${NAME}@real-mail.org` });
  assert.equal(ok.status, 201, ok.error);
  assert.equal(ok.account.emailProblem, undefined);
  // the email turns out fake later (or was made before the check): signing in still works
  await db.run('UPDATE accounts SET email = ? WHERE username = ?', `${NAME}@nowhere-xyz.org`, NAME);
  const si = await call(null, '/api/signin', { login: NAME, password: 'correct horse' });
  assert.ok(si.token, si.error);
  assert.match(si.account.emailProblem, /can't receive emails/);
  // changing it is checked the same way
  assert.match((await call(si.token, '/api/email/set', { email: 'ali@yopmail.com', password: 'correct horse' })).error, /Throwaway/);
  const fixed = await call(si.token, '/api/email/set', { email: `${NAME}@real-mail.org`, password: 'correct horse' });
  assert.ok(fixed.ok, fixed.error);
  const again = await call(null, '/api/signin', { login: NAME, password: 'correct horse' });
  assert.equal(again.account.emailProblem, undefined);
});
