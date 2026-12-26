// What the companion website (public/site) shows a signed-in player about their own account: the
// character, what the account holds, its achievements, and how much is waiting for an answer.
const db = require('./db');
const staff = require('./staff');
const support = require('./support');
const offers = require('./offers');
const orders = require('./orders');
const characters = require('./characters');
const profile = require('./profile');
const A = require('../public/js/data/achievements.mjs');
const T = require('../public/js/data/titles.mjs');
const { canAnswer } = require('../public/js/data/support.mjs');
const { expToNext, rankFor } = require('../public/js/data/game-data.mjs');

const count = async (sql, ...args) => (await db.get(sql, ...args)).n;

async function me(acc, now = Date.now()) {
  const id = acc.id;
  const c = await characters.load(id);
  const arena = await db.get('SELECT wins, losses, cup_wins FROM arena_players WHERE account_id = ?', id);
  const held = {
    plots: await count('SELECT COUNT(*)::int AS n FROM lands WHERE account_id = ?', id),
    homes: await count('SELECT COUNT(*)::int AS n FROM city_homes WHERE account_id = ?', id),
    caves: await count('SELECT COUNT(*)::int AS n FROM cave_owners WHERE account_id = ?', id),
    friends: await count('SELECT COUNT(*)::int AS n FROM friends WHERE (a = ? OR b = ?) AND accepted = 1', id, id),
    lives: await count('SELECT COUNT(*)::int AS n FROM past_lives WHERE account_id = ?', id),
    wins: arena?.wins || 0, cups: arena?.cup_wins || 0,
    joined: Date.parse(acc.created_at) || now,
  };
  const facts = A.factsOf(c, held, now);
  // note the day of anything newly earned; what was earned before stays, whatever the facts say now
  const ids = A.earnedIds(facts);
  if (ids.length) {
    await db.run(`INSERT INTO achievements (account_id, id, at) VALUES ${ids.map(() => '(?, ?, ?)').join(', ')} ON CONFLICT DO NOTHING`,
      ...ids.flatMap((a) => [id, a, now]));
  }
  const earned = Object.fromEntries((await db.all('SELECT id, at FROM achievements WHERE account_id = ?', id)).map((r) => [r.id, r.at]));
  const invitations = await count('SELECT COUNT(*)::int AS n FROM friends WHERE (a = ? OR b = ?) AND accepted = 0 AND requested_by != ?', id, id, id)
    + await count("SELECT COUNT(*)::int AS n FROM duels WHERE b_id = ? AND state = 'asked' AND until_at > ?", id, now);
  const access = staff.access(acc);
  return {
    ok: true,
    account: { username: acc.username, joined: held.joined, team: canAnswer(access), adminBoard: staff.canBoard(access) },
    character: c ? {
      name: c.name, race: c.race, cls: c.cls, side: c.side, level: c.level || 1, rank: rankFor(c.level || 1),
      exp: c.exp || 0, expNext: expToNext(c.level || 1), stats: c.stats || {}, elements: c.elements || [], coins: c.coins || 0,
      titles: T.earnedTitles(c).map((id) => T.TITLES[id].name), worn: T.wornTitles(c).map((t) => t.name), createdAt: c.createdAt || null, looks: profile.looksOf(c),
    } : null,
    profile: await profile.own(acc),
    settings: c ? profile.settingsOf(c) : null, seenAs: c ? profile.idCharacter(c) : null,
    record: { wins: held.wins, losses: arena?.losses || 0, cups: held.cups },
    facts, earned,
    waiting: { invitations, support: await support.waiting(acc), trades: await offers.waiting(id, now), orders: await orders.waiting(acc, c?.cls, now) },
  };
}

module.exports = { me };
