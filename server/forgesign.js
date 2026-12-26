// The server's signature on a forge print (see server/forge.js): made when the server has replayed the
// work itself, and checked on every save, so a print no one forged is dropped from the bag.
const crypto = require('node:crypto');
const { ITEMS } = require('../public/js/data/items.mjs');
const { printShape, printText } = require('../public/js/data/forgeprint.mjs');

// The key prints are signed with: FORGE_KEY if it is set, else one drawn from the database address
// (secret, and the same on every copy of the server)
const KEY = crypto.createHash('sha256').update(`corecrown-forge:${process.env.FORGE_KEY || process.env.DATABASE_URL || process.env.POSTGRES_URL || 'dev'}`).digest();
const sign = (id, fp) => crypto.createHmac('sha256', KEY).update(printText(id, fp)).digest('base64url').slice(0, 22);
const signedOk = (id, fp, fs) => typeof fs === 'string' && fs.length === 22 && crypto.timingSafeEqual(Buffer.from(sign(id, fp)), Buffer.from(fs));

// A bag entry's print as a save brings it: kept only if it is well formed and signed by this server
// (the version 0 prints made up for older pieces are never saved: the game makes them up again).
function cleanPrint(id, fp, fs) {
  const it = ITEMS[id];
  if (!it || !printShape(it, fp) || fp.v < 1 || !signedOk(id, fp, fs)) return null;
  return { fp: { v: fp.v, s: [...fp.s], p: fp.p, w: fp.w, m: fp.m, h: fp.h, t: fp.t, f: fp.f, k: fp.k, b: fp.b, L: fp.L, S: fp.S, C: fp.C, n: fp.n, q: fp.q, total: fp.total }, fs };
}

module.exports = { sign, cleanPrint };
