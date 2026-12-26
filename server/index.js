// Corecrown game server: serves the game page and the account API.
// The database is Postgres (Supabase online): see db.js and schema.js.
const path = require('node:path');
const express = require('express');
const auth = require('./auth');
const characters = require('./characters');
const land = require('./land');
const chests = require('./chests');
const charts = require('./charts');
const kings = require('./kings');
const cults = require('./cults');
const admin = require('./admin');
const gifts = require('./gifts');
const social = require('./social');
const rooms = require('./rooms');
const bounties = require('./bounties');
const groups = require('./groups');
const db = require('./db');
const mail = require('./mail');
const voice = require('./voice');
const economy = require('./economy');
const presence = require('./presence');
const drops = require('./drops');
const arena = require('./arena');
const ascent = require('./ascent');
const prayer = require('./prayer');
const servers = require('./servers');
const genders = require('./genders');
const link = require('./live/link');

const app = express();
app.disable('x-powered-by');
// On Vercel the player's own address comes in x-forwarded-for (Vercel writes it, so it can't be faked);
// on the game's own server TRUST_PROXY=1 says the same of Caddy in front (see webServer below).
// The limits on guessing passwords count by that address (server/limits.js).
if (process.env.VERCEL) app.set('trust proxy', true);
// Safety headers on every answer: no guessing file types, no showing the game inside another site's
// frame (so no one can trick a player into clicking in a hidden copy), and no full address sent to
// other sites. The microphone (voice chat) and location (prayer times) are only for the game's own pages.
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Content-Security-Policy': "frame-ancestors 'self'",
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'microphone=(self), geolocation=(self), camera=(), payment=()',
  });
  if (req.path.startsWith('/api/')) res.set('Cache-Control', 'no-store');
  next();
});
// One of the game's servers asking this one (an account moving here with its whole character, a
// friend's message from another server): a bigger body than a player may send, and the shared secret
app.post('/api/servers/peer/:what', express.json({ limit: '4mb' }), async (req, res) => {
  try {
    const r = await servers.fromPeer(req.params.what, req.body || {});
    res.status(r.error === 'Not allowed.' ? 403 : 200).json(r);
  } catch (e) { console.error('server peer:', e.message); res.status(500).json({ error: 'That server had a problem. Please try again.' }); }
});
// (a long-played character's save is big: it can carry up to 80 planted beds)
app.use(express.json({ limit: '256kb' }));
app.use(express.static(path.join(__dirname, '..', 'public')));

const bearer = (req) => (req.get('authorization') || '').replace(/^Bearer\s+/i, '');

// Every request below talks to the database, so it waits for it; a failure is answered with an error
// instead of leaving the game hanging. A failed request is reported in the server log only.
const ROUTE = ['get', 'post'];
for (const m of ROUTE) {
  const plain = app[m].bind(app);
  app[m] = (route, ...handlers) => plain(route, ...handlers.map((h) => (req, res, next) => {
    Promise.resolve(h(req, res, next)).catch((e) => {
      console.error(`${m.toUpperCase()} ${route}:`, e);
      if (!res.headersSent) res.status(500).json({ error: 'Something went wrong on the server. Please try again.' });
    });
  }));
}
// Appraisal leaves a holder who has been away more than a month (checked at most hourly)
let appraisalCheckedAt = 0;
function checkAppraisalNow() {
  if (Date.now() - appraisalCheckedAt < 3600 * 1000) return;
  appraisalCheckedAt = Date.now();
  characters.keepAppraisalHeld().catch((e) => console.error('appraisal check:', e));
}

// (`server` says the game runs on its own always-on server, with the live connection at /live)
// (`serverCode`, `players` and `accounts`: which official server this is and how full, for the list)
app.get('/api/health', async (req, res) => {
  const n = await servers.numbers();
  res.json({ ok: true, now: Date.now(), mail: mail.ready(), voice: voice.ready(), live: !!(link.on || presence.liveConfig()), server: link.on, serverCode: n.code, players: n.players, accounts: n.accounts });
});
// The official servers a new player chooses from (see server/servers.js), and what the game's other
// servers ask the main one (each request carries the secret they share)
app.get('/api/servers', async (req, res) => res.json(await servers.forGame(String(req.query.code || ''))));
for (const what of servers.MAIN_ASKS) {
  app.post(`/api/servers/${what}`, async (req, res) => {
    const r = await servers.fromServer(what, req.body || {});
    res.status(r.error ? 403 : 200).json(r);
  });
}

app.post('/api/signup', async (req, res) => {
  const result = await auth.signUp(req.body || {}, req.ip);
  res.status(result.error ? 400 : 201).json(result);
});

app.post('/api/signin', async (req, res) => {
  const result = await auth.signIn(req.body || {}, req.ip);
  res.status(result.error ? 401 : 200).json(result);
});

// The second step of signing in (2-step sign-in), "Forgot password?" and the link in the email
const answer = (fn, bad = 400) => async (req, res) => {
  const result = await fn(req.body || {}, req.account);
  res.status(result.error ? bad : 200).json(result);
};
app.post('/api/signin/code', answer(auth.signInCode, 401));
app.post('/api/signin/by-email', answer(auth.signInByEmail));
// (these two are limited per address, so they are given it)
app.post('/api/password/forgot', (req, res) => answer((body) => auth.forgotPassword(body, req.ip))(req, res));
app.post('/api/password/reset', (req, res) => answer((body) => auth.resetPassword(body, req.ip))(req, res));
app.post('/api/email/verify', async (req, res) => {
  const result = await auth.verifyEmail(req.body || {}, await auth.accountRow(bearer(req)));
  res.status(result.error ? 400 : 200).json(result);
});

app.get('/api/me', async (req, res) => {
  const account = await auth.accountFromToken(bearer(req));
  if (!account) return res.status(401).json({ error: 'Not signed in.' });
  res.json({ account });
});

// Requests below need a signed-in account
async function requireSession(req, res, next) {
  req.account = await auth.accountRow(bearer(req));
  if (!req.account) return res.status(401).json({ error: 'Not signed in.' });
  if (auth.banned(req.account)) return res.status(403).json({ error: auth.banned(req.account), banned: true });
  next();
}
async function requireAccount(req, res, next) {
  req.account = await auth.accountRow(bearer(req));
  if (!req.account) return res.status(401).json({ error: 'Not signed in.' });
  if (auth.banned(req.account)) return res.status(403).json({ error: auth.banned(req.account), banned: true });
  // too young to play, or the game's terms not accepted yet (the title screen asks for them)
  const not = auth.mayNotPlay(req.account) || await auth.wrongServer(req.account);
  if (not) return res.status(403).json(not);
  checkAppraisalNow();
  next();
}

// The account itself: its email, password and 2-step sign-in
app.post('/api/email/send', requireSession, async (req, res) => {
  const result = await auth.sendVerify(req.account);
  res.status(result.error ? 400 : 200).json(result);
});
app.post('/api/birthdate', requireSession, answer((body, acc) => auth.setBirthdate(acc, body)));
// Men's and women's servers (server/genders.js): an account from before gives its gender once, one on
// the wrong server asks to be moved, and the warning after a move is seen
app.post('/api/gender', requireSession, answer((body, acc) => genders.choose(acc, body)));
app.post('/api/gender/move', requireSession, answer((body, acc) => genders.moveMe(acc)));
app.post('/api/notice/seen', requireSession, answer((body, acc) => genders.noticeSeen(acc)));
app.post('/api/terms', requireSession, answer((body, acc) => auth.acceptTerms(acc, body)));
app.post('/api/tutorial', requireSession, answer((body, acc) => auth.setTutorialDone(acc)));
app.post('/api/keys', requireSession, answer((body, acc) => auth.setKeys(acc, body)));
app.post('/api/email/set', requireSession, answer((body, acc) => auth.setEmail(acc, body)));
app.post('/api/password', requireSession, async (req, res) => {
  const result = await auth.changePassword(req.account, req.body || {}, bearer(req));
  res.status(result.error ? 400 : 200).json(result);
});
app.post('/api/2fa/email', requireSession, answer((body, acc) => auth.twofaEmail(acc, body)));
app.post('/api/2fa/app/start', requireSession, answer((body, acc) => auth.twofaAppStart(acc, body)));
app.post('/api/2fa/app/confirm', requireSession, answer((body, acc) => auth.twofaAppConfirm(acc, body)));
app.post('/api/2fa/off', requireSession, answer((body, acc) => auth.twofaOff(acc, body)));
app.post('/api/account/delete', requireSession, answer((body, acc) => auth.deleteAccount(acc, body)));
// "Unsubscribe" in the Colosseum's emails (server/arena.js): a page with one button, then done
for (const m of ['get', 'post']) {
  app[m]('/api/unsubscribe', express.urlencoded({ extended: false }), async (req, res) => {
    const r = await arena.unsubscribe(req.query.t, m === 'post');
    res.status(r.status).type('html').send(r.html);
  });
}

app.post('/api/character', requireAccount, async (req, res) => {
  const result = await characters.create(req.account.id, req.account.username, req.body || {});
  res.status(result.error ? 400 : 201).json(result);
});

// The bridges over the city moats (raised in war or when monsters attack; the admins set them)
const cityGates = async () => { const r = await db.get("SELECT data FROM world_state WHERE key = 'city_gates'"); return r ? JSON.parse(r.data) : {}; };
// (a monster attack on a city keeps its bridges raised while it lasts: see server/gifts.js)
app.get('/api/cities', async (req, res) => res.json({ raised: { ...(await cityGates()), ...(await gifts.raidCities()) }, ceremonies: await characters.recentCeremonies() }));
// a gift from the realm's keepers: the pop-up was seen, it is opened, or a pet order was carried out
app.post('/api/rift/clear', requireAccount, answer((body, acc) => require('./rifts').clear(acc, body)));
app.post('/api/rift/buy', requireAccount, answer((body, acc) => require('./rifts').buy(acc, body)));
app.post('/api/gifts', requireAccount, answer((body, acc) => gifts.act(acc.id, body)));
// forging at the anvil: the server seeds each forging and replays its blows (server/forge.js)
app.post('/api/forge', requireAccount, answer((body, acc) => require('./forge').act(acc, body)));

app.post('/api/character/ceremony', requireAccount, async (req, res) => {
  const result = await characters.ceremony(req.account.id);
  res.status(result.error ? 400 : 200).json(result);
});

// a death you rise from: the server starts the wait before you may play again (see data/life.mjs)
app.post('/api/character/died', requireAccount, answer(async (body, acc) => {
  const r = await characters.died(acc.id, body);
  if (r.ok) link.died(acc.id, r.downUntil || Date.now()); // (the live world: no blows on them while they rest)
  return r;
}));

// the Core Reboot (data/gadgets.mjs, server/reboot.js): who you could wake, and waking a friend
app.get('/api/reboot', requireAccount, async (req, res) => { const r = await require('./reboot').list(req.account); res.status(r.error ? 400 : 200).json(r); });
app.post('/api/reboot', requireAccount, answer(async (body, acc) => {
  const r = await require('./reboot').wake(acc, body);
  if (r.ok) link.woke(r.id); // (the live world: they may fight and be fought again)
  return r;
}));

// pay the Guild to become another class or race (data/standing.mjs)
app.post('/api/character/change', requireAccount, answer((body, acc) => require('./standing').change(acc.id, body)));
app.post('/api/character/awaken', requireAccount, answer((body, acc) => require('./standing').awaken(acc.id, body)));

// the main power: the Core Awakening at level 10 (a free roll, once) and secret techniques earned (server/corepowers.js)
app.post('/api/character/corepower', requireAccount, answer((body, acc) => require('./corepowers').check(acc.id)));
app.post('/api/character/buycore', requireAccount, answer((body, acc) => require('./corepowers').buyCore(acc.id, body)));
app.post('/api/character/rankup', requireAccount, async (req, res) => {
  const r = await characters.rankUp(req.account.id);
  res.status(r.error ? 400 : 200).json(r);
});
app.post('/api/character/location', requireAccount, async (req, res) => {
  const result = await characters.saveLocation(req.account.id, req.body || {});
  res.status(result.adminChanged ? 409 : result.error ? 400 : 200).json(result);
});

app.post('/api/character/progress', requireAccount, async (req, res) => {
  const result = await characters.saveProgress(req.account.id, req.body || {});
  res.status(result.adminChanged ? 409 : result.error ? 400 : 200).json(result);
});

// Land: everyone's plots, buying one, choosing its purpose, and clearing it
app.get('/api/top', async (req, res) => res.json({ players: await characters.top() }));

app.get('/api/land', requireAccount, async (req, res) => res.json(await land.list(req.account.id)));
for (const [route, fn] of [['buy', land.buy], ['zone', land.zone], ['rent', land.rent], ['purpose', land.setPurpose], ['prepare', land.prepare], ['build', land.build], ['show', land.show]]) {
  app.post(`/api/land/${route}`, requireAccount, async (req, res) => {
    const result = await fn(req.account.id, req.body || {});
    res.status(result.error ? 400 : 200).json(result);
  });
}

// storage chests on your own land (server/chests.js)
app.post('/api/chest', requireAccount, async (req, res) => {
  const result = await chests.act(req.account.id, req.body || {});
  res.status(result.error ? 400 : 200).json(result);
});

app.get('/api/kings', requireAccount, async (req, res) => res.json(await kings.list()));
app.post('/api/kings/slain', requireAccount, async (req, res) => {
  const result = await kings.slain(req.account.id, req.body || {});
  res.status(result.error ? 400 : 200).json(result);
});
// cults and the Order of the Dawn
app.get('/api/cults', requireAccount, async (req, res) => { const r = await cults.list(req.account.id); res.status(r.error ? 400 : 200).json(r); });
app.post('/api/cults', requireAccount, async (req, res) => { const r = await cults.act(req.account.id, req.body || {}); res.status(r.error ? 400 : 200).json(r); });
// an Overlord as strong as the King challenges them; the King answers
for (const [route, fn] of [['challenge', kings.challenge], ['answer', kings.answer]]) {
  app.post(`/api/kings/${route}`, requireAccount, async (req, res) => {
    const result = await fn(req.account.id, req.body || {});
    res.status(result.error ? 400 : 200).json(result);
  });
}
// Marriage between players
const family = require('./family');
app.get('/api/family', requireAccount, async (req, res) => res.json(await family.list(req.account.id)));
app.post('/api/family', requireAccount, async (req, res) => { const r = await family.act(req.account.id, req.body || {}); res.status(r.error ? 400 : 200).json(r); });
app.get('/api/groups', requireAccount, async (req, res) => res.json(await groups.list(req.account.id)));
app.post('/api/groups', requireAccount, async (req, res) => {
  const r = await groups.act(req.account.id, req.body || {});
  res.status(r.error ? 400 : 200).json(r);
});
// The governments of the nations: ministers, the vault, passports (see server/nations.js)
const nations = require('./nations');
app.get('/api/nations', requireAccount, async (req, res) => { const r = await nations.list(req.account.id); res.status(r.error ? 400 : 200).json(r); });
app.post('/api/nations', requireAccount, async (req, res) => { const r = await nations.act(req.account.id, req.body || {}); res.status(r.error ? 400 : 200).json(r); });
// The Bounty Board in the Guild Hall
app.get('/api/bounties', requireAccount, async (req, res) => res.json(await bounties.list(req.account.id)));
app.post('/api/bounties', requireAccount, async (req, res) => {
  const r = await bounties.place(req.account.id, req.body || {});
  res.status(r.error ? 400 : 200).json(r);
});
app.get('/api/rooms', requireAccount, async (req, res) => res.json(await rooms.list(req.account.id)));
app.post('/api/rooms/rent', requireAccount, async (req, res) => {
  const r = await rooms.rent(req.account.id, req.body || {});
  res.status(r.error ? 400 : 200).json(r);
});
app.post('/api/rooms/guests', requireAccount, async (req, res) => {
  const r = await rooms.setGuests(req.account.id, req.body || {});
  res.status(r.error ? 400 : 200).json(r);
});
// the charts of the uncharted lands: everyone's, and charting one you found (claim it or sell the chart)
app.get('/api/charts', requireAccount, async (req, res) => res.json(await charts.list()));
app.post('/api/charts', requireAccount, answer((body, acc) => charts.chart(acc.id, body)));
app.get('/api/caves', requireAccount, async (req, res) => res.json(await land.caves(req.account.id)));
app.post('/api/caves/buy', requireAccount, async (req, res) => {
  const result = await land.buyCave(req.account.id, req.body || {});
  res.status(result.error ? 400 : 200).json(result);
});

app.get('/api/homes', requireAccount, async (req, res) => res.json(await land.homes(req.account.id)));
app.post('/api/homes/upkeep', requireAccount, answer((body, acc) => land.payUpkeep(acc.id, body)));
app.post('/api/homes/buy', requireAccount, async (req, res) => {
  const result = await land.buyHome(req.account.id, req.body || {});
  res.status(result.error ? 400 : 200).json(result);
});

// The Bank (safekeeping, halal loans, changing money, selling oil) and oil derricks
app.get('/api/bank', requireAccount, async (req, res) => { const r = await economy.bank(req.account.id); res.status(r.error ? 400 : 200).json(r); });
app.post('/api/bank', requireAccount, async (req, res) => { const r = await economy.bankAct(req.account.id, req.body || {}); res.status(r.error ? 400 : 200).json(r); });
app.get('/api/oil', requireAccount, async (req, res) => res.json(await economy.oil(req.account.id)));
app.post('/api/oil', requireAccount, async (req, res) => { const r = await economy.oilAct(req.account.id, req.body || {}); res.status(r.error ? 400 : 200).json(r); });

// Trading between players who stand close together (see server/trade.js)
const trade = require('./trade');
app.get('/api/trade', requireAccount, async (req, res) => { const r = await trade.list(req.account.id); res.status(r.error ? 400 : 200).json(r); });
app.post('/api/trade', requireAccount, async (req, res) => { const r = await trade.act(req.account.id, req.body || {}); res.status(r.error ? 400 : 200).json(r); });

// The Artifacts: who bears each, and taking one from its guardian (see server/artifacts.js)
const artifacts = require('./artifacts');
// First titles: who holds each, and claiming one (see server/titles.js)
app.get('/api/titles/firsts', requireAccount, answer((body, acc) => require('./titles').firsts(acc.id)));
app.post('/api/titles/first', requireAccount, answer((body, acc) => require('./titles').claim(acc.id, body)));
app.get('/api/artifacts', requireAccount, answer((body, acc) => artifacts.list(acc.id)));
app.post('/api/artifacts', requireAccount, answer((body, acc) => artifacts.claim(acc.id, body)));
// World bosses: blows on the one true boss of each lair, and each fighter's share once it falls (server/worldbosses.js)
const worldBosses = require('./worldbosses');
// the Admin Board's Kings & dragons tab (server/adminkings.js)
const adminKings = require('./adminkings');
const adminUndo = require('./adminundo');
app.get('/api/worldbosses', requireAccount, answer((body, acc) => worldBosses.forGame(acc.id)));
app.post('/api/worldbosses', requireAccount, answer((body, acc) => worldBosses.strike(acc.id, body)));
app.post('/api/worldbosses/claim', requireAccount, answer((body, acc) => worldBosses.claimReward(acc.id, body)));

// Friends, chat and Status privacy
app.get('/api/players', requireAccount, async (req, res) => res.json(await social.search(req.account.id, req.query.q)));
app.get('/api/appraise/:name', requireAccount, async (req, res) => {
  const result = await social.appraise(req.account.id, req.params.name);
  res.status(result.error ? 400 : 200).json(result);
});
app.get('/api/players/:name', requireAccount, async (req, res) => {
  const result = await social.profile(req.account.id, req.params.name);
  res.status(result.error ? 404 : 200).json(result);
});
// where your friends are, for the world map (only those who share it with friends)
app.get('/api/friends/where', requireAccount, async (req, res) => res.json(await social.friendSpots(req.account.id)));
app.get('/api/social', requireAccount, async (req, res) => res.json(await social.poll(req.account.id, req.query.after, req.account)));
for (const [route, fn] of [['friends/request', social.request], ['friends/respond', social.respond], ['friends/remove', social.remove], ['chat', social.send], ['privacy', social.setPrivacy], ['party-invites', social.setPartyInvites], ['share-location', social.setShareLocation], ['map-marks', social.saveMarks]]) {
  app.post(`/api/${route}`, requireAccount, async (req, res) => {
    const result = await fn(req.account.id, req.body || {});
    res.status(result.banned ? 403 : result.error ? 400 : 200).json(result);
  });
}

// The admin board (admin.html): the owner (the accounts listed in ADMIN_EMAILS) can do everything;
// an account the owner gave admin access to can make only the requests its permissions allow, and
// only if the owner also gave it the website permission (see public/js/data/staff.mjs). Checked here,
// on the server, for every request.
const staff = require('./staff');
const ST = require('../public/js/data/staff.mjs');
const adminGate = (method, route) => async (req, res, next) => {
  // (passed on from the main server's Admin Board, for this world: see servers.adminPass)
  req.account = servers.adminFrom(req) || await auth.accountRow(bearer(req));
  if (!req.account) return res.status(401).json({ error: 'Please sign in.' });
  if (auth.banned(req.account)) return res.status(403).json({ error: auth.banned(req.account) });
  const a = staff.access(req.account);
  if (!a) return res.status(403).json({ error: 'This account is not an admin.' });
  if (a.owner) return next();
  const key = `${method} ${route}`;
  // the board itself only for those the owner gave the website to (a few buttons in the game still work)
  if (!staff.canBoard(a) && !ST.IN_GAME_ROUTES.includes(key)) return res.status(403).json({ error: 'Only the owner can give you access to the Admin Board website.', noBoard: true });
  const body = req.body || {};
  if (!ST.allowed(a.perms, key, body)) return res.status(403).json({ error: 'Only the owner can do that (or give you permission for it).' });
  // an admin the owner made can't use their powers on the owner or on another admin, and on
  // themselves only if the owner ticked "Use these on their own character"
  if (ST.ON_A_PLAYER.includes(key)) {
    const target = await db.get('SELECT id, email, email_verified, admin_perms FROM accounts WHERE id = ?', Number(body.id) || 0);
    const self = target?.id === req.account.id;
    // (moving themselves to a player or a spot is always fine: "Take me there")
    const guarded = !!target && !(self && key === 'POST move') && (staff.isOwner(target) || !!staff.staffOf(target));
    if (!ST.mayActOn(a.perms, self, guarded)) return res.status(403).json({ error: self ? 'Only the owner can let you change your own character.' : 'Only the owner can do that to an admin.' });
  }
  next();
};
app.get('/api/admin/accounts', adminGate('GET', 'accounts'), async (req, res) => res.json(await admin.accounts()));
// The worlds this board can work on (the switch at its top): every admin may see the list
app.get('/api/admin/worlds', async (req, res) => {
  const acc = await auth.accountRow(bearer(req));
  if (!acc || auth.banned(acc) || !staff.access(acc)) return res.status(403).json({ error: 'This account is not an admin.' });
  res.json({ worlds: await servers.worlds() });
});
// One Admin Board for every world: a request for another world (the women's) is passed on to its
// server by this one. Only an admin of this board may; that server checks the permissions again.
for (const m of ['get', 'post']) {
  app[m](/^\/api\/admin-world\/([A-Z0-9-]{3,16})\/(.+)$/, async (req, res) => {
    const acc = await auth.accountRow(bearer(req));
    if (!acc || auth.banned(acc) || !staff.access(acc)) return res.status(403).json({ error: 'This account is not an admin.' });
    // who is an admin and the server list are kept by each board's own server only
    if (/^(staff|servers|me)(\/|$)/.test(req.params[1])) return res.status(400).json({ error: 'That is done on this world only.' });
    const q = req.url.indexOf('?');
    const r = await servers.adminPass(req.params[0], acc, { method: m.toUpperCase(), path: req.params[1], query: q >= 0 ? req.url.slice(q) : '', body: req.body });
    res.status(r.status).json(r.body);
  });
}
// the official servers: only the owner adds, changes or removes them (see server/servers.js)
app.get('/api/admin/servers', adminGate('GET', 'servers'), async (req, res) => res.json(await servers.adminList()));
app.post('/api/admin/servers', adminGate('POST', 'servers'), answer((body, acc) => adminUndo.around('servers', body, acc, () => servers.adminSave(body, acc))));
app.post('/api/admin/servers/remove', adminGate('POST', 'servers/remove'), answer((body, acc) => adminUndo.around('servers/remove', body, acc, () => servers.adminRemove(body, acc))));
// who is in the world right now, and where (see server/presence.js)
app.get('/api/admin/online', adminGate('GET', 'online'), async (req, res) => res.json({ ...(await presence.online()), today: (await presence.today(Number(req.query.since))).players }));
app.post('/api/admin/gates', adminGate('POST', 'gates'), async (req, res) => {
  const { city, raised } = req.body || {};
  if (!['central', 'emberfall', 'ashgrave', 'lumenhollow', 'mirehaven'].includes(city)) return res.status(400).json({ error: 'No such city.' });
  res.json(await adminUndo.around('gates', req.body, req.account, async () => {
    const all = await cityGates();
    if (raised) all[city] = true; else delete all[city];
    await db.run("INSERT INTO world_state (key, data) VALUES ('city_gates', ?) ON CONFLICT(key) DO UPDATE SET data = excluded.data", JSON.stringify(all));
    await admin.log(req.account, raised ? 'raise bridges' : 'lower bridges', city);
    return { ok: true, raised: all };
  }));
});
for (const [route, fn] of [['password', admin.setPassword], ['birthdate', admin.setBirthdate], ['signout', admin.signOutEverywhere], ['delete', admin.remove],
  ['edit', admin.edit], ['move', admin.move], ['ban', admin.ban], ['mute', admin.mute], ['chat/delete', admin.deleteMessage], ['reports/close', admin.closeReport],
  ['announce', admin.announce], ['take', admin.take], ['kings/reset', admin.resetKing], ['skip/childhood', admin.skipChildhood],
  ['life/edit', admin.editPastLife], ['life/restore', admin.restoreLife], ['sects', admin.appointLeader], ['tuning', admin.setTuning], ['deathwait', admin.setDeathWait], ['staff', admin.setStaff],
  ['artifact', admin.artifact], ['gift', admin.gift], ['gift/unsend', admin.unsendGift], ['pet', admin.pet], ['raid', admin.raid], ['raid/end', admin.endRaid], ['revive', admin.revive], ['land', admin.changeLand], ['worldboss', (body, acc) => worldBosses.admin(body, acc)],
  ['beast', adminKings.setBeast], ['court', adminKings.setCourt], ['dragon', adminKings.setDragon], ['reports/gender', genders.review], ['undo', adminUndo.undo]]) {
  app.post(`/api/admin/${route}`, adminGate('POST', route), async (req, res) => {
    // (what the change touched is kept on its Log line, so the owner can undo it: server/adminundo.js)
    const result = await adminUndo.around(route, req.body || {}, req.account, () => fn(req.body || {}, req.account));
    if (route === 'edit' && (req.body?.wake === true || req.body?.deathWaitOff === true) && !result.error) link.woke(Number(req.body.id));
    if (route === 'deathwait') for (const id of result.woken || []) link.woke(Number(id));
    res.status(result.error ? 400 : 200).json(result);
  });
}
// the Monitor tab: strikes for bad words (server/moderation.js)
const moderation = require('./moderation');
app.get('/api/admin/monitor', adminGate('GET', 'monitor'), async (req, res) => res.json(await moderation.list()));
app.post('/api/admin/monitor/seen', adminGate('POST', 'monitor/seen'), async (req, res) => res.json(await moderation.markSeen()));
app.post('/api/admin/monitor/pardon', adminGate('POST', 'monitor/pardon'), answer((body, acc) => adminUndo.around('monitor/pardon', body, acc, () => moderation.pardon(body, acc))));
for (const [route, fn] of [['stats', admin.stats], ['player', admin.player], ['catalogue', admin.catalogue], ['chat', admin.chat], ['reports', admin.reports], ['world', admin.world], ['log', admin.adminLog], ['tuning', admin.tuning], ['deathwait', admin.deathWait], ['skills', admin.skillsBoard], ['sects', admin.leaders], ['me', admin.me], ['staff', admin.staffList], ['gifts', admin.giftsSent], ['raids', admin.raidsBoard], ['land', admin.landOf], ['worldbosses', () => worldBosses.board()], ['kingsdragons', () => adminKings.board()]]) {
  app.get(`/api/admin/${route}`, adminGate('GET', route), async (req, res) => {
    const result = await fn(req.query || {}, req.account);
    res.status(result.error ? 400 : 200).json(result);
  });
}

// A player reports another player (the Report button on a player's card); the admins see it on the board
// Voice chat (16+): a short pass to join the voice room, or why not
app.post('/api/voice/pass', requireAccount, async (req, res) => {
  const r = await voice.pass(req.account);
  res.status(r.error ? (r.off ? 503 : 403) : 200).json(r);
});
// what a player said in voice chat (written down by their browser while their mic is on), checked
// for bad words like the chat: a strong one bans them (server/moderation.js)
app.post('/api/voice/heard', requireAccount, async (req, res) => {
  const text = String(req.body?.text || '').slice(0, 500);
  if (!text.trim()) return res.json({ ok: true });
  const r = await require('./moderation').check(req.account, text, 'voice');
  if (r.banned) return res.status(403).json({ error: r.banned, banned: true });
  res.json({ ok: true });
});

// Seeing other players: report where you are, hear who is close by (see server/presence.js)
app.post('/api/presence', requireAccount, answer(async (body, acc) => {
  const r = await presence.report(acc, body, Date.now(), require('./staff').canBoard(require('./staff').access(acc)), !link.on);
  // and the Colosseum: your fights and challenges, a fight you watch, and who holds the No.1 medal
  const fights = await arena.status(acc, body).catch((e) => { console.error('arena:', e); return null; });
  if (fights?.champion) for (const p of r.players) p.medal = p.id === fights.champion.id;
  // and the things lying on the ground close by (see server/drops.js)
  const spot = require('../public/js/data/presence.mjs').cleanSpot(body);
  const near = await drops.around(spot.place, spot.x, spot.z).catch((e) => { console.error('drops:', e); return null; });
  // on the game's own server, players near you come through the live connection instead
  if (link.on) {
    if (fights) link.setChampion(fights.champion?.id ?? null);
    if (body.wantLive) r.server = LIVE.PATH;
  }
  return { ...r, arena: fights, ...(near ? { drops: near } : {}) };
}));
// Dropping things on the ground, and picking them up (see server/drops.js)
app.post('/api/drops', requireAccount, answer((body, acc) => drops.act(acc, body)));
// Bridges across the canyons (see server/bridges.js)
app.get('/api/bridges', requireAccount, answer((body, acc) => require('./bridges').list(acc)));
app.post('/api/bridges', requireAccount, answer((body, acc) => require('./bridges').act(acc, body)));

// The Colosseum (see server/arena.js): the board, and challenging, answering, coming to fight, blows
app.get('/api/arena', requireAccount, answer((body, acc) => arena.board(acc)));
app.post('/api/arena', requireAccount, answer((body, acc) => arena.act(acc, body)));
// The Tower of Ascent (see server/ascent.js): the Climbers' Board, and starting a climb, each floor cleared, the end
app.get('/api/ascent', requireAccount, answer((body, acc) => ascent.board(acc)));
app.post('/api/ascent', requireAccount, answer((body, acc) => ascent.act(acc, body)));
// Vercel's timer calls this at the championship's draw (see vercel.json); with CRON_SECRET set, only it may
app.get('/api/arena/tick', async (req, res) => {
  if (process.env.CRON_SECRET && bearer(req) !== process.env.CRON_SECRET) return res.status(401).json({ error: 'Not allowed.' });
  res.json(await arena.tick());
});
// Prayer times where the player is, for the prayer pause (see server/prayer.js)
app.get('/api/prayer', requireAccount, async (req, res) => {
  const result = await prayer.times(req.query || {}, req.account);
  res.status(result.error ? 400 : 200).json(result);
});
app.post('/api/presence/leave', requireAccount, answer((body, acc) => presence.leave(acc)));

app.post('/api/report', requireAccount, answer((body, acc) => admin.report(acc, body)));

// The companion website (public/site): your own profile and achievements, and the Support Team's
// messages. Support stays open to an account that is banned or hasn't confirmed its email yet,
// since those are things a player writes to Support about.
const site = require('./site');
const support = require('./support');
async function requireSignedIn(req, res, next) {
  req.account = await auth.accountRow(bearer(req));
  if (!req.account) return res.status(401).json({ error: 'Not signed in.' });
  next();
}
app.get('/api/site/me', requireAccount, answer((body, acc) => site.me(acc)));
// what a player says about themselves there, and a friend's page (server/profile.js)
const profile = require('./profile');
app.post('/api/site/profile', requireAccount, async (req, res) => {
  const r = await profile.save(req.account, req.body || {});
  res.status(r.banned ? 403 : r.error ? 400 : 200).json(r);
});
app.post('/api/site/picture', requireAccount, answer((body, acc) => profile.picture(acc, body)));
app.post('/api/site/settings', requireAccount, answer((body, acc) => profile.settings(acc, body)));
app.get('/api/site/player/:name', requireAccount, async (req, res) => {
  const r = await profile.friend(req.account, req.params.name);
  res.status(r.error ? 403 : 200).json(r);
});
app.get('/api/support', requireSignedIn, answer((body, acc) => support.list(acc)));
app.get('/api/support/thread', requireSignedIn, async (req, res) => {
  const r = await support.read(req.account, req.query || {});
  res.status(r.error ? 404 : 200).json(r);
});
for (const [route, fn] of [['new', support.open], ['reply', support.reply], ['close', support.close]]) {
  app.post(`/api/support/${route}`, requireSignedIn, answer((body, acc) => fn(acc, body)));
}
// the bag on the website: selling to the shop, and trade offers between friends (server/offers.js)
const offers = require('./offers');
app.get('/api/site/bag', requireAccount, answer((body, acc) => offers.bag(acc)));
app.post('/api/site/sell', requireAccount, answer((body, acc) => offers.sell(acc, body)));
app.get('/api/site/offers', requireAccount, answer((body, acc) => offers.list(acc)));
app.post('/api/site/offers', requireAccount, answer((body, acc) => (body.action === 'send' ? offers.send(acc, body) : offers.answer(acc, body))));
// orders for Blacksmiths and Farmers, and the townsfolk's daily orders (server/orders.js)
const orders = require('./orders');
app.get('/api/site/orders', requireAccount, answer((body, acc) => orders.list(acc)));
app.post('/api/site/orders', requireAccount, answer((body, acc) => orders.act(acc, body)));
// Blacksmiths' portfolios, their shops and who makes a piece (server/makers.js)
const makers = require('./makers');
app.get('/api/site/makers', requireAccount, async (req, res) => res.json(typeof req.query.item === 'string' ? await makers.forItem(req.query.item) : await makers.directory()));
app.get('/api/site/makers/:name', requireAccount, async (req, res) => {
  const r = await makers.portfolio(req.account, req.params.name);
  res.status(r.error ? 404 : 200).json(r);
});
// secret techniques: the name and teaser line of those within this player's reach (server/secrets.js)
app.get('/api/site/secrets', requireAccount, async (req, res) => res.json(await require('./secrets').forViewer(req.account)));
app.post('/api/site/makers', requireAccount, async (req, res) => {
  const r = await makers.saveShop(req.account, req.body || {});
  res.status(r.banned ? 403 : r.error ? 400 : 200).json(r);
});
app.post('/api/support/appeal', (req, res) => answer((body) => support.appeal(body, Date.now(), req.ip))(req, res));

app.post('/api/signout', async (req, res) => {
  await auth.signOut(bearer(req));
  res.json({ ok: true });
});

module.exports = app;

// ---------- the game's own always-on server ----------
// Run directly (npm start, or the Docker image) it listens on a port and also runs the live world
// (server/live/): every player keeps one open connection, moves are checked, and players near each
// other see each other about 20 times a second. On Vercel the same app is used by api/index.js,
// without the live world (the game then falls back to the slower way).
// With API_WORKERS set (a number, or "auto" for one per spare CPU core) the work is split over the
// machine's cores: this main process keeps the live world, on its own port, and worker processes
// answer the account API and serve the pages (see serveSplit below and server/live/link.js).
const LIVE = require('../public/js/data/livenet.mjs');

// the live connection signs in with the same token as the rest of the game
async function liveSignIn(token) {
  const row = await auth.accountRow(token);
  if (!row) return { error: 'Not signed in.' };
  const ban = auth.banned(row);
  if (ban) return { error: ban, banned: true };
  // (men and women play on separate servers: no gender yet, or the wrong server for it)
  const not = (!row.gender && auth.mayNotPlay(row)) || await auth.wrongServer(row);
  if (not) return { error: not.error };
  const staff = require('./staff').access(row);
  // (an admin's own powers let them fly fast and teleport, so their moves are not checked)
  return { account: { id: row.id, username: row.username }, staff: !!staff && (staff.owner || staff.perms.some((p) => ['speed', 'teleport', 'fly'].includes(p))),
    weather: !!staff && (staff.owner || staff.perms.includes('weather')) }; // (may call the weather: see data/weathercall.mjs)
}
async function liveAllowed(id) {
  const row = await db.get('SELECT banned_until, ban_reason FROM accounts WHERE id = ?', id);
  return !!row && !auth.banned(row);
}
// a player's numbers for fights out in the wild (see data/pvp.mjs), read again now and then
const PVP = require('../public/js/data/pvp.mjs');
async function liveFighter(id) {
  const c = await characters.load(id);
  return c ? PVP.fighterOf(c) : null;
}
// a player slain by another: the wait starts on the server (they can't skip it by leaving)
async function liveKill(killer, victim) {
  const c = await characters.load(victim.id);
  if (!c) return null;
  const { deathOutcome } = require('../public/js/data/life.mjs');
  const r = await characters.startWait(victim.id, c, deathOutcome(c, 'player', await characters.deathWaitAllOff()).waitMs, killer.name, 'player');
  const k = await characters.load(killer.id);
  if (k) { k.pvpKills = (k.pvpKills || 0) + 1; await characters.store(killer.id, k); }
  // a war between their nations, fought on this land: a point for the slayer's side
  if (victim.place === 'out') {
    const war = await nations.warKill(killer.name, victim.name, victim.x, victim.z).catch((e) => { console.error('war kill:', e); return null; });
    if (war) for (const p of [killer, victim]) link.tell(p.id, { t: 'war', text: war });
  }
  return r.downUntil;
}
// a player whose moves keep being impossible: written in the admins' log (at most every 10 minutes each)
function liveFlag(p, why) {
  console.warn(`live: ${p.name} (#${p.id}) ${why}`);
  admin.log({ username: 'Anti-cheat' }, 'impossible moves', p.name, `${why}; ${p.strikes.length} refused in a minute at ${Math.round(p.x)}, ${Math.round(p.z)} (${p.place})`).catch(() => {});
}

// The live world, started on `server` (an http server) in this process
function startLiveWorld(server) {
  const live = require('./live/socket').startLive({
    server, signIn: liveSignIn, stillAllowed: liveAllowed, onFlag: liveFlag, fighter: liveFighter, onKill: liveKill,
    origins: (process.env.LIVE_ORIGINS || '').split(',').map((o) => o.trim()).filter(Boolean),
    trustProxy: process.env.TRUST_PROXY === '1',
  });
  link.attach(live.hub);
  return live;
}
// What the account API tells the live world, wherever it runs (see server/live/link.js)
function useLiveWorld() {
  // the owner changed a player's character: their game takes it in at once (see presence.adminChanged)
  presence.hooks.adminChanged = (id, rev) => link.tell(id, { t: 'admin', rev });
  // an admin moving a player: where they stand now, and the server putting them on the new spot first
  presence.hooks.standing = (id) => link.standing(id);
  presence.hooks.relocate = (id, x, z) => link.relocate(id, x, z);
  // a world boss rises, wakes, falls or flees: every player hears at once (not only at their next chat check)
  worldBosses.setNews((view, what) => link.tellAll({ t: 'boss', b: view, what }));
  servers.setOnline(() => link.count());
}
// (Vercel's timer calls /api/arena/tick for the championship's draw; here the server does it itself)
function startCup() {
  const cup = setInterval(() => arena.tick().catch((e) => console.error('arena tick:', e)), 5 * 60 * 1000);
  cup.unref();
  return cup;
}
function webServer() {
  if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);
  const server = require('node:http').createServer(app);
  // (players keep their connection open; idle ones are closed by the live world's own checks)
  server.keepAliveTimeout = 65000;
  return server;
}

// Everything in one process: the pages, the account API and the live world
function serve(port = Number(process.env.PORT) || 3000) {
  const server = webServer();
  const live = process.env.LIVE_OFF !== '1' ? startLiveWorld(server) : null;
  if (live) useLiveWorld();
  const cup = startCup();
  // an update or restart: players are told, saves in flight finish, then the server stops
  const stop = () => {
    console.log('Stopping...');
    clearInterval(cup);
    live?.stop();
    server.close(() => db.end().finally(() => process.exit(0)));
    setTimeout(() => process.exit(0), 8000).unref();
  };
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
  return new Promise((resolve) => server.listen(port, () => {
    console.log(`Corecrown running at http://localhost:${port}${live ? ` (live world on, ${LIVE.TICK_HZ} ticks a second)` : ''}`);
    resolve(server);
  }));
}
module.exports.serve = serve;

// Split over the CPU cores. The main process: the live world on its own port (LIVE_PORT, by default
// the one after PORT; the web server in front sends /live there, see deploy/Caddyfile), and `workers`
// worker processes that share PORT. A worker that dies is started again.
function serveSplit(workers, port = Number(process.env.PORT) || 3000, livePort = Number(process.env.LIVE_PORT) || port + 1) {
  const cluster = require('node:cluster');
  const liveHttp = require('node:http').createServer((req, res) => { res.statusCode = 404; res.end(); });
  const live = startLiveWorld(liveHttp);
  const counting = link.serveWorkers(cluster);
  const cup = startCup();
  let stopping = false;
  // (the tables are already made: the workers need not all check them again at once)
  const start = () => cluster.fork({ DB_SCHEMA_READY: '1' });
  cluster.on('exit', (worker, code) => {
    if (stopping) { if (!Object.keys(cluster.workers).length) db.end().finally(() => process.exit(0)); return; }
    console.error(`An API worker stopped (code ${code}); starting another.`);
    setTimeout(start, 1000);
  });
  const stop = () => {
    console.log('Stopping...');
    stopping = true;
    clearInterval(cup); clearInterval(counting);
    live.stop();
    liveHttp.close();
    for (const w of Object.values(cluster.workers)) w.process.kill('SIGTERM');
    setTimeout(() => process.exit(0), 8000).unref();
  };
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
  for (let i = 0; i < workers; i++) start();
  return new Promise((resolve) => liveHttp.listen(livePort, () => {
    console.log(`Corecrown running at http://localhost:${port} on ${workers} API worker${workers === 1 ? '' : 's'}, live world on port ${livePort} (${LIVE.TICK_HZ} ticks a second)`);
    resolve(liveHttp);
  }));
}
// One of the split server's workers: the pages and the account API
function serveWorker(port = Number(process.env.PORT) || 3000) {
  link.asWorker();
  useLiveWorld();
  const server = webServer();
  const stop = () => {
    server.close(() => db.end().finally(() => process.exit(0)));
    setTimeout(() => process.exit(0), 6000).unref();
  };
  process.once('SIGTERM', stop);
  process.once('SIGINT', () => {}); // (Ctrl+C reaches every process: the main one tells the workers to stop)
  server.listen(port);
}
// How many API workers to run: API_WORKERS, or with "auto" one per CPU core besides the live world's
function workersWanted() {
  const want = String(process.env.API_WORKERS || '').trim().toLowerCase();
  if (!want || process.env.LIVE_OFF === '1') return 0;
  const n = want === 'auto' ? require('node:os').availableParallelism() - 1 : Math.round(Number(want));
  return Number.isFinite(n) ? Math.min(32, Math.max(0, n)) : 0;
}

if (require.main === module) {
  const cluster = require('node:cluster');
  const workers = workersWanted();
  db.ready()
    .then(() => (cluster.isWorker ? serveWorker() : workers ? serveSplit(workers) : serve()))
    .catch((e) => { console.error('Could not reach the database:', e.message); process.exit(1); });
}
