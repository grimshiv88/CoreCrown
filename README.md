# Corecrown

An online 3D adventure game where you play as a non-human race (Elf, Dwarf, Fernling, Giant, Beastkin) or a monster (Goblin, Slime, Lumari, Lizardman, Undari, Dragonewt), pick a class, and rise through the ranks. Each class has a single King crown for Players and one for Monsters, and only one character can hold each at a time.

## Playing it online (Vercel + Supabase)

The game runs on [Vercel](https://vercel.com), and every account, character and piece of the shared world is kept in a [Supabase](https://supabase.com) Postgres database.

1. In Vercel, **Add New → Project** and import this GitHub repository. Leave every build setting as it is (`vercel.json` sets them).
2. In the Vercel project, open **Storage** (or **Integrations**) and connect **Supabase**. It creates the database and fills in the `POSTGRES_URL` setting for you. (Or set `DATABASE_URL` yourself to the Supabase connection string: Supabase → Connect → Transaction pooler.)
3. In **Settings → Environment Variables**, add `ADMIN_EMAILS` with your own email, so your account can open the admin board.
4. Redeploy. The tables are made by the game itself the first time anyone opens it.

### Emails (confirm email, welcome, password reset, 2-step sign-in)

The game sends its emails through [Resend](https://resend.com) (free for 3,000 emails a month). Until it is set up, players can still sign up and play, but no email is sent, "Forgot password?" says it isn't switched on yet, and 2-step sign-in works only with an authenticator app.

1. Buy a domain (for example at Cloudflare, Porkbun or Namecheap).
2. In Resend: **Domains → Add Domain**, then copy the DNS records it shows into your domain's DNS settings and wait until it says **Verified**.
3. In Resend: **API Keys → Create API Key** with "Sending access".
4. In Vercel, **Settings → Environment Variables**, add:
   - `RESEND_API_KEY`: the key from step 3
   - `MAIL_FROM`: `Corecrown <noreply@yourdomain.com>`
   - `APP_URL`: the game's address, for the links in the emails (for example `https://ascendent-realms.vercel.app`)
5. Redeploy. `/api/health` then shows `"mail": true`.

Once emails are on, every account must confirm its email before playing (accounts from before email was required are asked to add one), and an admin must have confirmed the email listed in `ADMIN_EMAILS`.

### Voice chat (players 16 and over)

Players near each other can talk. Voices fade with distance and can't be heard past 40 m. Each voice has a Mute button (only for you) and a Report button (shows on the admin board). Players in a party (made from the Friends menu) also get a party voice room, heard at full loudness at any distance; a Nearby / Party switch picks where your mic goes. A player muted on the admin board can't talk either. The voices go through [LiveKit Cloud](https://cloud.livekit.io) (free plan to start). Until it is set up, the mic button says voice chat isn't switched on yet.

1. Sign up at cloud.livekit.io and make a project.
2. **Settings → API Keys → Create key**.
3. In Vercel, **Settings → Environment Variables**, add `LIVEKIT_URL` (starts with `wss://`), `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET`.
4. Redeploy. `/api/health` then shows `"voice": true`.

The age comes from the birth date given at sign-up. `VOICE_AGE_CHECK=id` makes voice also need `accounts.voice_verified`, for when an ID check service (for example Yoti) is added.

### The website (the Codex)

`/site/` is the game's website, outside the game: a search over every weapon, armour, item, skill, spell, race, class, creature, person, place and control (built from the game's own rules in `public/js/data`, so it never falls behind), with the trailer on its front page. Each section of the search is in order (rank then name unless another order is picked) and has its own filters, and anything that can be made (forged, merged, brewed, cooked, grown, smelted, made by hand or by taxidermy) shows what it takes, read from the same crafting rules the game uses. Signed in with their game account, players see their profile and achievements, chat, answer friend requests and Colosseum challenges, and write to the Support Team. The Profile page shows the character as the game draws it (the game's own body and gear code, loaded only there), and lets a player add a picture, a short bio, how they like to play and their country; only their friends can open that page (`server/profile.js`, table `profiles`). An account that has not accepted the Terms yet reads and accepts them on the website.

- **Support:** the owner (`ADMIN_EMAILS`) reads and answers every message on the same Support page, signed in with their own account. On the Admin Board the owner can tick **Answer Support messages** for another admin. With emails on, the owner is told of new messages (at most one email every 10 minutes) and a player is told when they are answered. A banned player can send one appeal from the sign-in page.
- **Phones first:** five tabs along the bottom (Home, Activity, Bag, Chat, Profile), and it can be added to an iPhone's Home Screen like an app.
- **Bag and trade offers:** a player sells from their bag for the shop's price, and sends a friend an offer (things and coins, for a price or as a gift) that moves all at once when accepted (`server/offers.js`, limits in `public/js/data/offers.mjs`). Selling and accepting are refused while that character is in the world.
- **Orders:** a player asks the Blacksmiths for gear or the Farmers for crops and puts the pay down (held until delivery, back after three days), and the townsfolk place six orders a day that pay more than a shop (`server/orders.js`, rules in `public/js/data/orders.mjs`).
- **Activity:** everything waiting for an answer, the keepers' announcement, how your offers went and which friends are in the realm.
- **What it never shows:** what a race evolves into or a class advances into, Unique Skills, cults and the Dark Side, and the Monster Kings' powers. `test/codex.test.js` checks this.
- **Tests:** `node --test` (set `DATABASE_URL` to an empty test database to run the Support and profile tests too).

Every change pushed to `main` goes live by itself. No secret key is ever kept in the code: they live only in Vercel's settings.

The tables have Row Level Security switched on with no rules, so Supabase's public web API can't read or change them. Only the game's own server can.

## Playing it on your own always-on server (no lag)

On a server of your own the game runs all the time with a live world: every player keeps one open
connection, every move is checked, and players near each other see each other 20 times a second.
Accounts and saves stay in Supabase. Docker setup, server specs and updating: [deploy/SERVER.md](deploy/SERVER.md).

## Running it on your computer

1. Install [Node.js](https://nodejs.org) version 22 (22.12 or newer).
2. In this folder, run `npm install`.
3. Point it at a Postgres database (a Supabase project, or one on your computer), for example
   `DATABASE_URL=postgres://user:pass@localhost:5432/ascendant npm start`.
4. Open http://localhost:3000 in your browser. (The live world runs too; `npm test` checks it.)

## The lag test (on every change)

`npm run lagtest` (or `node tools/lagtest/run.js`) measures the game and fails if it got laggier. GitHub runs it on every pull request and every change to `main` (`.github/workflows/lagtest.yml`), and a pull request is also measured against `main` on the same machine.

- **In a browser** (headless, the game's preview mode, no database): a fixed character on Far view graphics at four spots (`tools/lagtest/spots.json`: Central City, a village, the wilds, outside the walls of a Monster City), standing still and then riding across the land at horse speed. It reads the game's own work each frame (median and slowest 5%), hitches over 50 ms, draw calls and triangles in view, the meshes held on the graphics card, garbage made each second, shaders built after the loading screen, page errors, and how much is downloaded before the world opens. The test machine has no graphics card, so the drawing itself is skipped and draw calls and triangles stand for the graphics card's work.
- **The live game server:** 300 players crowded into one town square and 1,000 spread out, walking and swinging: tick time (of the 50 ms it has), how soon others see a move, memory in use after a clean-up.
- **Pass or fail:** hard limits in `tools/lagtest/budgets.json` (raise one only on purpose, in the same change, and say why), and against `main`: more than 15% more draw calls or triangles (and at least 150 more draw calls), 10% more mesh memory, 30% slower frames or server ticks, or more download fails (draw calls get a wider margin at spots where wandering creatures make them vary, `drawSpread`; hitches only have their hard limit, as they swing too much between runs of the same code). The label `lag-accepted` on a pull request says a slower change was meant: the comparisons then only warn, and the hard limits still hold.
- **The report** is on the check's summary page, with `lagtest-report.json` and a picture of each spot in its downloads. Locally, `--only browser` or `--only server`, `--shots <folder>`, `--base <another copy>` and `--tier low` also work.
- **Off switches:** each big addition (physics, effects, path finding) asks `featureOn('name')` from `public/js/features.mjs` before it loads; `?off=name` in the address, or `--off name` in the lag test, switches it off, to measure what it costs.

## Admin board

Open http://localhost:3000/admin.html and sign in with an admin account to see every account and character, set a new password for a player who forgot theirs, sign an account out everywhere, or delete it.

The board can also: raise a level (the Stat Points of every level gained come with it), give any number of lives, give extra HP, change race and class, grant a City Pass up to any ring of the cities, give or take skills and spells, change a Unique Skill and its rank, appoint the leaders of the evil sect (Dark Side) and the good sect (Order of the Dawn), change the health and healing numbers for everyone (World tab), list every Unique Skill held by kind and rank (Skills tab), and look at, change, or bring a player back to any life they have lost (Past lives, kept from now on).

Admins are set with the `ADMIN_EMAILS` setting (comma-separated emails) when starting the server, for example `ADMIN_EMAILS=you@example.com npm start`. Passwords are stored hashed, so they can't be shown, only replaced.
