// Every table the game keeps (Postgres). Run on start; safe to run again and again.
// Row Level Security is switched on for every table with no rules, so the public Supabase web API
// can't read or change anything: only the game's own server (which connects as the owner) can.
const TABLES = ['admin_log', 'reports', 'accounts', 'sessions', 'characters', 'fallen', 'world_state', 'lands', 'cave_owners', 'city_homes', 'courts', 'friends', 'chat', 'rentals', 'bounties', 'auth_codes', 'past_lives', 'oil_wells', 'presence', 'torches', 'deliveries', 'duels', 'arena_players', 'achievements', 'support_threads', 'support_messages', 'trade_offers', 'orders', 'town_orders_done', 'moderation', 'artifacts', 'drops', 'profiles', 'title_firsts', 'ascent_climbers', 'bridges', 'chests', 'game_servers', 'server_claims', 'rate_hits', 'email_genders', 'player_names', 'far_friends', 'forge_marks', 'smith_shops'];

const SCHEMA = `
CREATE TABLE IF NOT EXISTS accounts (
  id            SERIAL PRIMARY KEY,
  email         TEXT NOT NULL,
  username      TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen     BIGINT NOT NULL DEFAULT 0,
  last_sent     BIGINT NOT NULL DEFAULT 0
);
-- the real-world country the player said they are from (its flag shows on the in-game ID)
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS country TEXT;
-- emails: confirmed or not, the welcome email sent, and 2-step sign-in ('email' or 'app')
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS welcomed BOOLEAN NOT NULL DEFAULT false;
-- the secret in the Colosseum emails' "Unsubscribe" link (server/arena.js), made the first time one is sent
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS mail_token TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS accounts_mail_token ON accounts (mail_token);
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS twofa TEXT;
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS totp_secret TEXT;
-- the player's real birth date (YYYY-MM-DD), for age rules; only the player sees it
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS birthdate TEXT;
-- the admin board: a ban (until when, 0 = none, -1 = forever, and why) and a chat mute (until when)
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS banned_until BIGINT NOT NULL DEFAULT 0;
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS ban_reason TEXT;
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS muted_until BIGINT NOT NULL DEFAULT 0;
-- admin access the owner gave this account: JSON { perms: [...], banDays } (see public/js/data/staff.mjs)
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS admin_perms TEXT;
-- voice chat: passed a real age check (an ID check service, for later; the birth date is used until then)
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS voice_verified BOOLEAN NOT NULL DEFAULT false;
-- the tutorial for new players was finished or skipped (it is shown once per account)
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS tutorial_done BOOLEAN NOT NULL DEFAULT false;
-- the player's keys (Settings → Controls): JSON { action: [main key, second key] }, so they follow the account
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS keybinds TEXT;
-- the game's terms and privacy policy: the version this account accepted, and when
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS terms_version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS terms_at BIGINT NOT NULL DEFAULT 0;
-- the official server this account joined when it signed up; it never changes (see server/servers.js)
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS server_code TEXT;
-- the official servers players choose from (data: JSON, see public/js/data/servers.mjs), kept by the
-- main server, and which email plays on which (a hash of the email, never the email itself)
CREATE TABLE IF NOT EXISTS game_servers (
  code TEXT PRIMARY KEY,
  data TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS server_claims (
  email_hash TEXT PRIMARY KEY,
  code       TEXT NOT NULL,
  at         BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS server_claims_code ON server_claims (code);
-- Men and women play on separate servers (public/js/data/servers.mjs): the gender given at sign-up,
-- and a one-time message shown when the player next signs in (the warning after being moved)
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS gender TEXT;
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS notice TEXT;
-- kept by the main server: the gender of each email (by its hash), the same on every server, and how
-- many times an admin found it pretending to be the other gender (1: moved and warned, 2: banned)
CREATE TABLE IF NOT EXISTS email_genders (
  email_hash TEXT PRIMARY KEY,
  gender     TEXT NOT NULL,
  strikes    INTEGER NOT NULL DEFAULT 0,
  at         BIGINT NOT NULL
);
-- kept by the main server: every username on every server, so a name is one player's everywhere and
-- a player on another server can be found ("not on this server")
CREATE TABLE IF NOT EXISTS player_names (
  name_lower TEXT PRIMARY KEY,
  username   TEXT NOT NULL,
  email_hash TEXT NOT NULL,
  code       TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS player_names_email ON player_names (email_hash);
-- friends who play on another server (no trading with them; adding and chatting only). Their private
-- chat is kept in the chat table under the channel far:<account id>:<their name in small letters>
CREATE TABLE IF NOT EXISTS far_friends (
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  name_lower TEXT NOT NULL,
  name       TEXT NOT NULL,
  code       TEXT NOT NULL,
  state      TEXT NOT NULL,
  at         BIGINT NOT NULL,
  PRIMARY KEY (account_id, name_lower)
);
CREATE UNIQUE INDEX IF NOT EXISTS accounts_email ON accounts (lower(email));
CREATE UNIQUE INDEX IF NOT EXISTS accounts_username ON accounts (lower(username));

-- codes sent by email (or waiting for an authenticator app): only a scrambled copy of each code is kept
CREATE TABLE IF NOT EXISTS auth_codes (
  ticket     TEXT PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL,
  code_hash  TEXT NOT NULL,
  data       TEXT,
  expires    BIGINT NOT NULL,
  tries      INTEGER NOT NULL DEFAULT 0,
  created    BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS auth_codes_account ON auth_codes (account_id, kind);

-- strikes for bad words (server/moderation.js): what was said, the ban it gave, pardoned or not,
-- and whether the owner has looked at it on the Monitor tab
CREATE TABLE IF NOT EXISTS moderation (
  id         SERIAL PRIMARY KEY,
  at         BIGINT NOT NULL,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  username   TEXT NOT NULL,
  source     TEXT NOT NULL,
  said       TEXT NOT NULL,
  words      TEXT,
  strike     INTEGER NOT NULL,
  days       INTEGER NOT NULL,
  pardoned   BOOLEAN NOT NULL DEFAULT false,
  seen       BOOLEAN NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS moderation_account ON moderation (account_id, at);

CREATE TABLE IF NOT EXISTS sessions (
  token      TEXT PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_account ON sessions (account_id);
-- a session is kept as the SHA-256 of its token ('h' + hex), so the database never holds a token that
-- signs anyone in; older rows (the plain token) are turned into that once. seen_at: last used (ms),
-- refreshed at most twice a day; a session unused for 60 days ends (see server/auth.js).
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS seen_at BIGINT NOT NULL DEFAULT 0;
UPDATE sessions SET token = 'h' || encode(sha256(convert_to(token, 'UTF8')), 'hex') WHERE token NOT LIKE 'h%';

-- how many times something was tried lately, for the limits on guessing (see server/limits.js)
CREATE TABLE IF NOT EXISTS rate_hits (
  key      TEXT PRIMARY KEY,
  start_at BIGINT NOT NULL,
  n        INTEGER NOT NULL
);

-- one character per account
CREATE TABLE IF NOT EXISTS characters (
  account_id INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  data       TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- what a fallen character passes on to the next one
CREATE TABLE IF NOT EXISTS fallen (
  account_id INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  data       TEXT NOT NULL
);
-- every life a player has lost (the whole character as it was), for the admins: they can change one
-- and bring the player back to it
CREATE TABLE IF NOT EXISTS past_lives (
  id         SERIAL PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  at         BIGINT NOT NULL,
  cause      TEXT,
  data       TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS past_lives_account ON past_lives (account_id);
-- small shared states kept as one JSON value each (guilds, cults, proposals, ceremonies, city gates)
CREATE TABLE IF NOT EXISTS world_state (
  key  TEXT PRIMARY KEY,
  data TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS lands (
  ix         INTEGER NOT NULL,
  iz         INTEGER NOT NULL,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  owner      TEXT NOT NULL,
  purpose    TEXT NOT NULL,
  flat       DOUBLE PRECISION,
  cleared    INTEGER NOT NULL DEFAULT 0,
  build      TEXT,
  bought_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (ix, iz)
);
-- ground dug out on a plot (data/dig.mjs): { "i,j": metres }
ALTER TABLE lands ADD COLUMN IF NOT EXISTS dig TEXT;
-- what each storage chest holds (data/chests.mjs). The chest itself stands on its owner's land as a
-- piece (lands.build) carrying this row's id as c; a row whose piece is gone (a lease that ended)
-- is "left behind": its owner moves those things into another chest of theirs.
CREATE TABLE IF NOT EXISTS chests (
  id         SERIAL PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL,
  items      TEXT NOT NULL DEFAULT '[]',
  at         BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS chests_account ON chests (account_id);
CREATE TABLE IF NOT EXISTS cave_owners (
  cave       TEXT PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  owner      TEXT NOT NULL,
  bought_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS city_homes (
  city       TEXT NOT NULL,
  house      TEXT NOT NULL,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  owner      TEXT NOT NULL,
  bought_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (city, house)
);
-- a house's weekly upkeep (data/standing.mjs): paid until when, and kept without a break since when
-- (houses bought before upkeep began count as kept since they were bought, with a week paid)
ALTER TABLE city_homes ADD COLUMN IF NOT EXISTS paid_until BIGINT NOT NULL DEFAULT 0;
ALTER TABLE city_homes ADD COLUMN IF NOT EXISTS kept_since BIGINT NOT NULL DEFAULT 0;
UPDATE city_homes SET paid_until = (extract(epoch FROM now()) * 1000)::bigint + 604800000, kept_since = (extract(epoch FROM bought_at) * 1000)::bigint WHERE paid_until = 0;
-- the Monster Kings' courts, one per monster race
CREATE TABLE IF NOT EXISTS courts (
  race TEXT PRIMARY KEY,
  data TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS friends (
  a            INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  b            INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  requested_by INTEGER NOT NULL,
  accepted     INTEGER NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (a, b)
);
CREATE TABLE IF NOT EXISTS chat (
  id        SERIAL PRIMARY KEY,
  channel   TEXT NOT NULL,
  from_id   INTEGER NOT NULL,
  from_name TEXT NOT NULL,
  text      TEXT NOT NULL,
  at        BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS chat_channel ON chat (channel, id);

-- meeting rooms in the Main Guild Hall
CREATE TABLE IF NOT EXISTS rentals (
  id        SERIAL PRIMARY KEY,
  room      TEXT NOT NULL,
  renter_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  renter    TEXT NOT NULL,
  guests    TEXT NOT NULL,
  until     BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS bounties (
  id         SERIAL PRIMARY KEY,
  target     TEXT NOT NULL,
  by_id      INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  by_name    TEXT NOT NULL,
  prize      BIGINT NOT NULL,
  placed_at  BIGINT NOT NULL,
  state      TEXT NOT NULL DEFAULT 'open',
  claimed_by TEXT
);

-- every change made from the admin board, newest last
CREATE TABLE IF NOT EXISTS admin_log (
  id     SERIAL PRIMARY KEY,
  at     BIGINT NOT NULL,
  admin  TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT,
  detail TEXT
);
-- Undo on the Admin Board (server/adminundo.js): what a change did, kept so the owner can put it back
-- (undo: JSON of the before/after of what it touched, or {"no": why it can't be undone}), when and by
-- whom it was undone, and for an Undo entry the change it undid
ALTER TABLE admin_log ADD COLUMN IF NOT EXISTS undo TEXT;
ALTER TABLE admin_log ADD COLUMN IF NOT EXISTS undone_at BIGINT;
ALTER TABLE admin_log ADD COLUMN IF NOT EXISTS undone_by TEXT;
ALTER TABLE admin_log ADD COLUMN IF NOT EXISTS undo_of INTEGER;
CREATE INDEX IF NOT EXISTS admin_log_target ON admin_log (lower(target));
-- players reported by other players (the "Report" button on a player's card)
CREATE TABLE IF NOT EXISTS reports (
  id      SERIAL PRIMARY KEY,
  at      BIGINT NOT NULL,
  by_id   INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
  by_name TEXT NOT NULL,
  target  TEXT NOT NULL,
  reason  TEXT NOT NULL,
  text    TEXT,
  done    BOOLEAN NOT NULL DEFAULT false
);

-- oil derricks of the Oil Companies, one per pool (see data/economy.mjs)
CREATE TABLE IF NOT EXISTS oil_wells (
  id          TEXT PRIMARY KEY,
  x           INTEGER NOT NULL,
  z           INTEGER NOT NULL,
  account_id  INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  owner       TEXT NOT NULL,
  company     TEXT NOT NULL,
  last        BIGINT NOT NULL,
  tank        INTEGER NOT NULL DEFAULT 0,
  out_barrels INTEGER NOT NULL DEFAULT 0
);

-- where each player is right now, so players close by can see each other (see server/presence.js)
CREATE TABLE IF NOT EXISTS presence (
  account_id INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  x          DOUBLE PRECISION NOT NULL,
  y          DOUBLE PRECISION NOT NULL,
  z          DOUBLE PRECISION NOT NULL,
  heading    DOUBLE PRECISION NOT NULL DEFAULT 0,
  speed      DOUBLE PRECISION NOT NULL DEFAULT 0,
  place      TEXT NOT NULL DEFAULT 'out',
  pose       TEXT NOT NULL DEFAULT '',
  body       TEXT,
  at         BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS presence_place_at ON presence (place, at);
-- the dragon, wyvern or hatchling with them (see cleanPet in public/js/data/presence.mjs)
ALTER TABLE presence ADD COLUMN IF NOT EXISTS pet TEXT;
-- the torches each player has stood in the ground out in the world (up to 10), for players close by
-- to see, even after their owner has gone (see server/presence.js)
CREATE TABLE IF NOT EXISTS torches (
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  x          DOUBLE PRECISION NOT NULL,
  z          DOUBLE PRECISION NOT NULL
);
CREATE INDEX IF NOT EXISTS torches_x ON torches (x);
CREATE INDEX IF NOT EXISTS torches_account ON torches (account_id);
-- the latest change the game's owner made to this player's character (the game takes it in live, see adminChanged)
ALTER TABLE presence ADD COLUMN IF NOT EXISTS admin_rev INTEGER NOT NULL DEFAULT 0;

-- Colosseum fights (see server/arena.js): a challenge, a fight waiting for both, a fight on, or one over.
-- 'friendly' duels and 'cup' fights of the Weekly Championship. The server keeps both fighters' HP.
CREATE TABLE IF NOT EXISTS duels (
  id         SERIAL PRIMARY KEY,
  kind       TEXT NOT NULL DEFAULT 'friendly',
  a_id       INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  b_id       INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  a_name     TEXT NOT NULL,
  b_name     TEXT NOT NULL,
  state      TEXT NOT NULL,
  made_at    BIGINT NOT NULL,
  until_at   BIGINT NOT NULL,
  a_in       BOOLEAN NOT NULL DEFAULT false,
  b_in       BOOLEAN NOT NULL DEFAULT false,
  start_at   BIGINT,
  ends_at    BIGINT,
  hp_a       INTEGER,
  hp_b       INTEGER,
  max_a      INTEGER,
  max_b      INTEGER,
  stats      TEXT,
  last_a     BIGINT NOT NULL DEFAULT 0,
  last_b     BIGINT NOT NULL DEFAULT 0,
  winner_id  INTEGER,
  how        TEXT,
  ended_at   BIGINT,
  cup_week   BIGINT,
  cup_round  INTEGER,
  cup_match  INTEGER
);
CREATE INDEX IF NOT EXISTS duels_a ON duels (a_id, state);
CREATE INDEX IF NOT EXISTS duels_b ON duels (b_id, state);
CREATE INDEX IF NOT EXISTS duels_state ON duels (state);
-- each player's Colosseum record, and whether they want its emails
CREATE TABLE IF NOT EXISTS arena_players (
  account_id INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  wins       INTEGER NOT NULL DEFAULT 0,
  losses     INTEGER NOT NULL DEFAULT 0,
  cup_wins   INTEGER NOT NULL DEFAULT 0,
  mail_duels BOOLEAN NOT NULL DEFAULT true,
  mail_cup   BOOLEAN NOT NULL DEFAULT true
);
-- the Tower of Ascent (see server/ascent.js): each climber's best floor, and the climb they are on
CREATE TABLE IF NOT EXISTS ascent_climbers (
  account_id INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  best       INTEGER NOT NULL DEFAULT 0,
  best_at    BIGINT NOT NULL DEFAULT 0,
  run_floor  INTEGER,
  run_at     BIGINT
);
-- (the floor the climber was last on: the Teleporter takes them back to it)
ALTER TABLE ascent_climbers ADD COLUMN IF NOT EXISTS last_floor INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS ascent_climbers_best ON ascent_climbers (best DESC, best_at);
-- what the realm's keepers send into a player's game without a reload (see server/gifts.js):
-- gifts (kind 'gift', opened from the bag) and orders for their pets (kind 'pet')
CREATE TABLE IF NOT EXISTS deliveries (
  id         SERIAL PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL,
  data       TEXT NOT NULL,
  at         BIGINT NOT NULL,
  seen_at    BIGINT,
  done_at    BIGINT
);
CREATE INDEX IF NOT EXISTS deliveries_waiting ON deliveries (account_id, done_at);
-- things lying on the ground, dropped by players (see server/drops.js); 'carried' while a monster has one
CREATE TABLE IF NOT EXISTS drops (
  id         SERIAL PRIMARY KEY,
  account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
  by_name    TEXT NOT NULL DEFAULT '',
  place      TEXT NOT NULL DEFAULT 'out',
  x          DOUBLE PRECISION NOT NULL,
  y          DOUBLE PRECISION NOT NULL,
  z          DOUBLE PRECISION NOT NULL,
  h          DOUBLE PRECISION NOT NULL DEFAULT 0,
  item       TEXT NOT NULL,
  state      TEXT NOT NULL DEFAULT 'ground',
  at         BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS drops_place ON drops (place, state, at);
CREATE INDEX IF NOT EXISTS drops_account ON drops (account_id, state);
-- bridges players built across the canyons (see server/bridges.js); everyone can cross them
CREATE TABLE IF NOT EXISTS bridges (
  id         SERIAL PRIMARY KEY,
  account_id INTEGER REFERENCES accounts(id) ON DELETE CASCADE,
  by_name    TEXT NOT NULL DEFAULT '',
  kind       TEXT NOT NULL,
  x1         DOUBLE PRECISION NOT NULL,
  z1         DOUBLE PRECISION NOT NULL,
  y1         DOUBLE PRECISION NOT NULL,
  x2         DOUBLE PRECISION NOT NULL,
  z2         DOUBLE PRECISION NOT NULL,
  y2         DOUBLE PRECISION NOT NULL,
  at         BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS bridges_account ON bridges (account_id);
-- the day each account first earned each achievement (see public/js/data/achievements.mjs); they stay
-- with the account when its character falls
CREATE TABLE IF NOT EXISTS achievements (
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  id         TEXT NOT NULL,
  at         BIGINT NOT NULL,
  PRIMARY KEY (account_id, id)
);
-- first titles (see public/js/data/titles.mjs): one row per first that has been won, by whom
CREATE TABLE IF NOT EXISTS title_firsts (
  id         TEXT PRIMARY KEY,
  account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
  name       TEXT NOT NULL DEFAULT '',
  at         BIGINT NOT NULL
);
-- what a player says about themselves on the website (see server/profile.js); the picture is a
-- small JPEG kept as a data: address
CREATE TABLE IF NOT EXISTS profiles (
  account_id INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  bio        TEXT NOT NULL DEFAULT '',
  style      TEXT,
  picture    TEXT
);
-- messages to the Support Team from the website (see server/support.js): one row per conversation,
-- and its messages. *_seen is the newest message each side has read.
CREATE TABLE IF NOT EXISTS support_threads (
  id          SERIAL PRIMARY KEY,
  account_id  INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  username    TEXT NOT NULL,
  topic       TEXT NOT NULL,
  subject     TEXT NOT NULL,
  state       TEXT NOT NULL DEFAULT 'open',
  created_at  BIGINT NOT NULL,
  updated_at  BIGINT NOT NULL,
  last_id     INTEGER NOT NULL DEFAULT 0,
  player_seen INTEGER NOT NULL DEFAULT 0,
  staff_seen  INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS support_threads_account ON support_threads (account_id, updated_at);
CREATE INDEX IF NOT EXISTS support_threads_state ON support_threads (state, updated_at);
CREATE TABLE IF NOT EXISTS support_messages (
  id         SERIAL PRIMARY KEY,
  thread_id  INTEGER NOT NULL REFERENCES support_threads(id) ON DELETE CASCADE,
  from_staff BOOLEAN NOT NULL DEFAULT false,
  from_name  TEXT NOT NULL,
  text       TEXT NOT NULL,
  at         BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS support_messages_thread ON support_messages (thread_id, id);
-- trade offers sent between friends from the website (see server/offers.js). state: open, accepted,
-- declined, cancelled, or lapsed (the sender no longer had what was offered)
CREATE TABLE IF NOT EXISTS trade_offers (
  id         SERIAL PRIMARY KEY,
  from_id    INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  to_id      INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  from_name  TEXT NOT NULL,
  to_name    TEXT NOT NULL,
  give       TEXT NOT NULL,
  give_coins BIGINT NOT NULL DEFAULT 0,
  ask_coins  BIGINT NOT NULL DEFAULT 0,
  state      TEXT NOT NULL DEFAULT 'open',
  at         BIGINT NOT NULL,
  until_at   BIGINT NOT NULL,
  done_at    BIGINT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS trade_offers_to ON trade_offers (to_id, state);
CREATE INDEX IF NOT EXISTS trade_offers_from ON trade_offers (from_id, state);
-- orders for Blacksmiths and Farmers placed on the website (see server/orders.js). The pay is taken
-- from the asker when the order is placed and held here. state: open, filled, cancelled, lapsed
CREATE TABLE IF NOT EXISTS orders (
  id         SERIAL PRIMARY KEY,
  from_id    INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  from_name  TEXT NOT NULL,
  maker      TEXT NOT NULL,
  item       TEXT NOT NULL,
  n          INTEGER NOT NULL,
  pay        BIGINT NOT NULL,
  state      TEXT NOT NULL DEFAULT 'open',
  filled_by  TEXT,
  at         BIGINT NOT NULL,
  until_at   BIGINT NOT NULL,
  done_at    BIGINT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS orders_open ON orders (state, maker);
CREATE INDEX IF NOT EXISTS orders_from ON orders (from_id, state);
-- an order can be meant for one smith only (placed from their page at their price): only they may fill
-- it, and it comes back to the asker if they turn it down or let it lapse
ALTER TABLE orders ADD COLUMN IF NOT EXISTS to_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS to_name TEXT;
CREATE INDEX IF NOT EXISTS orders_to ON orders (to_id, state);
-- every piece the server saw a Blacksmith forge with their own name on it (server/makers.js), for
-- their portfolio on the website: kept by the piece's uid, so selling it doesn't take it off
CREATE TABLE IF NOT EXISTS forge_marks (
  uid        TEXT PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  item       TEXT NOT NULL,
  q          INTEGER NOT NULL DEFAULT 0,
  nm         TEXT,
  inl        TEXT,
  at         BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS forge_marks_by ON forge_marks (account_id, at);
-- a forging under way (server/forge.js): what is being forged and with what, and the secret seed the
-- server replays its blows with when it is finished (one per smith; dropped when finished)
CREATE TABLE IF NOT EXISTS forge_runs (
  id         SERIAL PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  item       TEXT NOT NULL,
  spec       TEXT NOT NULL,
  seed       BIGINT NOT NULL,
  at         BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS forge_runs_by ON forge_runs (account_id);
-- a Masterwork stamped with a Living Legend's mark (data/smiths.mjs LEGENDS id)
ALTER TABLE forge_marks ADD COLUMN IF NOT EXISTS mk TEXT;
-- a Blacksmith's shop on the website: open for orders, a few words, and their price for each piece
CREATE TABLE IF NOT EXISTS smith_shops (
  account_id INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  open       BOOLEAN NOT NULL DEFAULT false,
  about      TEXT NOT NULL DEFAULT '',
  prices     TEXT NOT NULL DEFAULT '{}',
  updated_at BIGINT NOT NULL DEFAULT 0
);
-- which of a day's townsfolk orders each player has already filled
CREATE TABLE IF NOT EXISTS town_orders_done (
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  day        INTEGER NOT NULL,
  slot       INTEGER NOT NULL,
  PRIMARY KEY (account_id, day, slot)
);

-- the Artifacts that are out in the world, and who bears each (see server/artifacts.js). An artifact's
-- id is the key, so it can only ever be with one player; no row means it rests with its guardian.
CREATE TABLE IF NOT EXISTS artifacts (
  id         TEXT PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  since      BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS artifacts_account ON artifacts (account_id);

${TABLES.map((t) => `ALTER TABLE ${t} ENABLE ROW LEVEL SECURITY;`).join('\n')}
`;

module.exports = { SCHEMA, TABLES };
