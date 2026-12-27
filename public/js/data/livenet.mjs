// The live game server's rules, shared by the server (server/live/) and the game (public/js/live.js).
// When the game runs on its own always-on server, every player keeps one open connection to it.
// The server holds where everyone is, checks each move, and about 20 times a second tells each
// player where the players near them are. Accounts and saved progress stay in the database.
import { SEE_FAR, MAX_SEEN, cleanSpot, cleanPet, cleanBody } from './presence.mjs';

export const PATH = '/live';     // where the connection opens on the game's own address
export const TICK_HZ = 20;       // the server sends what changed this many times a second
export const SEND_MS = 50;       // a game sends its moves at most this often (20 a second)...
export const STILL_MS = 1000;    // ...and once a second while standing still
export const VIEW_EVERY = 4;     // who each player can see is worked out again every 4th tick (5 a second)
export const PING_MS = 5000;
// how often a player you see is sent, by how far away they are: close by every tick (20 a second),
// then every 2nd tick (10 a second) past NEAR, every 4th (5 a second) past MID
export const NEAR = 40, MID = 90;
export const everyFor = (d2) => (d2 < NEAR * NEAR ? 1 : d2 < MID * MID ? 2 : 4);     // how often the game measures its delay to the server
export { SEE_FAR, MAX_SEEN };

// Each message is a small JSON object with its kind in `t`:
//   game -> server  hi {token}        sign in (the first message, within HELLO_MS)
//                   m  {x,y,z,h,s,p,pl,pt}  where you are (pl: place, pt: your pet, or null)
//                   b  {body}         how you look (sent again when your body or gear changes)
//                   a  {a}            an attack, spell or monster update for the players near you
//                   w  {k,x,z,mins,h} an admin calls the weather (see weathercall.mjs)
//                   ping {c}          (c: your clock, sent back as it was)
//   server -> game  hi {me,now}       signed in
//                   in {p:[...]}      players who came into view (or changed how they look)
//                   out {ids}         players who left your view
//                   s  {n,m:[[id,x,y,z,h,s,p,pt],...]}  where the players you see are now
//                   a  {a}            something a player near you did (a.i is who)
//                   w  {l:[...]}      the weather the admins have called, whenever it changes
//                   fix {x,y,z}       the server did not accept your last move: you are here
//                   pong {c,n}        n: the server's clock
//                   bye {why}         the server closed your connection (why says why)
export const HELLO_MS = 5000;
export const MAX_MESSAGE = 24 * 1024;      // bytes; anything bigger closes the connection
export const MAX_ACT = 4 * 1024;           // an attack or spell, as text
export const MAX_MOBS = 16 * 1024;         // a monster update (the monsters near one player)
export const MAX_PER_SECOND = 80;          // messages a game may send in one second, whatever they are
export const ACTS = ['swing', 'arrow', 'skill', 'self', 'spell', 'mobs', 'mobhit', 'mobwon', 'haz', 'roll', 'flinch', 'parry', 'cpow'];
// how many of each a game may send in one second (more are dropped, not passed on)
export const ACT_RATE = { mobs: 6, mobhit: 12, mobwon: 12, other: 8 };

// The fastest anyone can really go (metres a second), with room to spare for boosts and lag.
// On foot the fastest run is 8 m/s before boosts; a mount gallops at most 40 (RUN_CAP), a dragon
// flies at most 190 (FLY_CAP, see mounts.mjs); a ship on the open sea up to 600 (boats.mjs), and
// only while she really is on water (the server checks, see `afloat` in hub.js).
export const TOP_SPEED = { foot: 30, ride: 55, fly: 220, sail: 700 };
const BURST_S = 1.5; // moves can arrive bunched up after a hiccup: this many seconds of travel may come at once
export const speedFor = (pose) => TOP_SPEED[pose === 'fly' || pose === 'ride' || pose === 'sail' ? pose : 'foot'];
// A jump further than this is a portal, a respawn or a summons (see anchors below), not a walk
export const ANCHOR_REACH = { portal: 30, place: 320 };
export const STRIKES_TO_FLAG = 5;          // refused moves in a minute before the admins are told
export const FLAG_EVERY_MS = 10 * 60 * 1000;

// Is a move from `was` (at time `wasAt`) to `to` (at `now`) something a player could really do?
// `budget` is the distance they may still cover in a burst; it refills at their top speed.
// Returns { ok, budget }.
export function checkStep(was, to, budget, wasAt, now) {
  const cap = speedFor(to.pose);
  const dt = Math.max(0, Math.min(10, (now - wasAt) / 1000));
  const room = Math.min(cap * BURST_S, budget + cap * dt);
  const d = Math.hypot(to.x - was.x, to.z - was.z);
  if (d <= room + 2) return { ok: true, budget: Math.max(0, room - d) };
  return { ok: false, budget: room };
}

// Back out in the open after a cave or a building: no further from where they went in than they
// could have gone on foot in the time they were away (with a little room)
export function withinReach(out, to, now) {
  const s = Math.max(0, (now - out.at) / 1000);
  return Math.hypot(to.x - out.x, to.z - out.z) <= TOP_SPEED.foot * s + 60;
}

// A move message, cleaned up: the spot (as presence.mjs cleans it) and the pet
export function cleanMove(m = {}) {
  const spot = cleanSpot({ x: m.x, y: m.y, z: m.z, heading: m.h, speed: m.s, place: m.pl, pose: m.p });
  return { ...spot, pet: cleanPet(m.pt) };
}
export { cleanBody };

// An attack, spell or monster update, cleaned up: only the kinds the game knows, small enough,
// with plain values (no functions, no huge nesting). Returns null when it should be dropped.
export function cleanAct(a) {
  if (!a || typeof a !== 'object' || !ACTS.includes(a.k)) return null;
  let text;
  try { text = JSON.stringify(a); } catch { return null; }
  if (text.length > (a.k === 'mobs' ? MAX_MOBS : MAX_ACT)) return null;
  const out = JSON.parse(text);
  delete out.i; // (who did it is filled in by the server, never by the sender)
  if (out.o !== undefined && !Number.isInteger(out.o)) return null;
  return out;
}
