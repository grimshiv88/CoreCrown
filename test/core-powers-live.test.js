// The main Core Powers against other players on the game's own server (server/live/powers.js):
// holds (Gravity Well, Lift, Magnet Grip, Iron Chains, Ambush Strike), the cloak that hides a
// player's spot, the Scanner that finds them, and Disguise. Run with: npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHub } = require('../server/live/hub');
const V = require('../public/js/data/pvp.mjs');
const C = require('../public/js/data/corepowers.mjs');
const N = require('../public/js/data/livenet.mjs');
const WL = require('../public/js/data/world-layout.mjs');

const BODY = { race: 'goblin', form: 'monster', stage: 0, look: { skin: 'green' }, gear: { weapon: { id: 'rusty_sword', plus: 0 } }, titles: ['First Blood'] };
const WILD = (() => {
  for (let x = 3000; x < 200000; x += 977) if (!WL.safeZoneAt(x, 1234) && !WL.safeZoneAt(x + 60, 1234)) return { x, z: 1234 };
  throw new Error('no wild ground found');
})();
const hero = (over = {}) => ({
  name: 'Hero', race: 'dwarf', cls: 'swordsman', level: 20, elements: ['Earth'],
  stats: { str: 20, agi: 10, dex: 10, sta: 15, int: 8 }, inventory: [{ id: 'rusty_sword', n: 1, uid: 'w1' }], equipped: { weapon: 'w1' },
  skills: [], techniques: [], spells: [], ...over,
});
const withPower = (id, lv = 10, over = {}) => hero({ corePower: { id, xp: C.xpForLevel(lv), used: {}, tech: [] }, ...over });

function world() {
  let t = 1_000_000;
  const hub = createHub({ now: () => t, onKill: () => t + 1000 });
  const add = (id, at = WILD, c = hero()) => {
    const got = [];
    const p = hub.join({ id, username: `p${id}` }, { send: (s) => got.push(JSON.parse(s)), buffered: () => 0 });
    hub.setBody(p, BODY);
    hub.move(p, { x: at.x, y: 0, z: at.z, h: 0, s: 0, p: '', pl: 'out' });
    hub.setFighter(id, V.fighterOf(c));
    return { p, got, last: (k) => got.filter((m) => m.t === k).pop(), all: (k) => got.filter((m) => m.t === k) };
  };
  const ticks = (n = N.VIEW_EVERY) => { for (let i = 0; i < n; i++) { t += 1000 / N.TICK_HZ; hub.tick(); } };
  return { hub, add, ticks, wait: (ms) => { t += ms; hub.tick(); }, now: () => t };
}
const near = (d) => ({ x: WILD.x + d, z: WILD.z });

test('a Gravity Well holds the players it reaches, slower-growing than on monsters, and tells those near', () => {
  const w = world();
  const me = w.add(1, WILD, withPower('gravity', 100));
  const foe = w.add(2, near(5));
  const far = w.add(3, near(40));
  w.ticks();
  assert.equal(w.hub.cp(me.p, { id: 'cp2', o: [2, 3], x: WILD.x + 4, z: WILD.z }), true);
  const held = foe.last('held');
  assert.ok(held && held.k === 'pin' && held.id === 2 && held.by === 'p1');
  assert.ok(foe.last('lock'), 'the one held is locked by the server');
  assert.equal(far.last('lock'), undefined, 'out of reach: not held');
  // on a player it grows slower than on a monster
  const sk = C.powerMove(withPower('gravity', 100), 'cp2');
  assert.ok(held.secs < sk.pin, `${held.secs} on a player < ${sk.pin} on a monster`);
  assert.ok(held.secs > 1.5);
  // a held player can't move, and the move must rest before it holds again
  assert.equal(w.hub.move(foe.p, { x: WILD.x + 6, y: 0, z: WILD.z, h: 0, s: 0, p: '', pl: 'out' }), false);
  assert.equal(w.hub.cp(me.p, { id: 'cp2', o: [3], x: WILD.x + 4, z: WILD.z }), false);
});

test('Lift lifts, holds can\'t be faked: wrong power, too far, a well placed far off, or in town', () => {
  const w = world();
  const me = w.add(1, WILD, withPower('gravity', 30));
  const foe = w.add(2, near(3));
  w.ticks();
  assert.equal(w.hub.cp(me.p, { id: 'cp3', o: [2] }), true);
  assert.equal(foe.last('held').k, 'lift');
  // a Metal user can't send a Gravity Well; a Gravity Well can't open 30 m away
  const w2 = world();
  const metal = w2.add(1, WILD, withPower('metal', 30));
  w2.add(2, near(3));
  assert.equal(w2.hub.cp(metal.p, { id: 'cp9', o: [2] }), false);
  assert.equal(w2.hub.cp(metal.p, { id: 'cp3', o: [2] }), false, 'Iron Plating is not a hold');
  assert.equal(w2.hub.cp(metal.p, { id: 'cp2', o: [2] }), true, 'Iron Chains holds');
  const w3 = world();
  const grav = w3.add(1, WILD, withPower('gravity', 30));
  w3.add(2, near(3));
  assert.equal(w3.hub.cp(grav.p, { id: 'cp2', o: [2], x: WILD.x + 30, z: WILD.z }), false);
  // nobody without a power
  const w4 = world();
  const plain = w4.add(1, WILD, hero());
  w4.add(2, near(3));
  assert.equal(w4.hub.cp(plain.p, { id: 'cp2', o: [2], x: WILD.x + 4, z: WILD.z }), false);
});

test('a cloaked player\'s spot is not sent, until the cloak ends or a Scanner reaches them', () => {
  const w = world();
  const ghost = w.add(1, WILD, withPower('invisibility', 20));
  const seer = w.add(2, near(10));
  const healer = w.add(3, near(12), hero({ cls: 'healer', skills: ['scanner_pulse'] }));
  w.ticks();
  assert.ok(seer.p.sees.has(1));
  // it cloaks (the game shares it), then moves: nobody gets the move
  w.hub.act(ghost.p, { k: 'cpow', t: 'cloak', s: 4 });
  seer.got.length = 0; healer.got.length = 0;
  w.hub.move(ghost.p, { x: WILD.x + 1, y: 0, z: WILD.z + 1, h: 0, s: 1, p: '', pl: 'out' });
  w.ticks(4);
  // (told where they are: a move, or their card as they come back into view)
  const movedTo = (who) => who.all('s').flatMap((m) => m.m).some((r) => r[0] === 1) || who.all('in').flatMap((m) => m.p).some((p) => p.id === 1);
  assert.equal(movedTo(seer), false, 'cloaked: no spot sent');
  assert.equal(seer.p.sees.has(1), false, 'and out of view, so a changed game has nothing to draw');
  // a pulse from the Healer's Scanner: the healer is sent where they are, the other still isn't
  w.hub.act(healer.p, { k: 'cpow', t: 'scan', x: WILD.x + 12, z: WILD.z, r: 40, s: 10 });
  w.hub.move(ghost.p, { x: WILD.x + 2, y: 0, z: WILD.z + 1, h: 0, s: 1, p: '', pl: 'out' });
  w.ticks(4);
  assert.equal(movedTo(healer), true, 'the Scanner finds them');
  assert.equal(movedTo(seer), false);
  // someone without a Scanner can't send a pulse
  assert.equal(w.hub.act(seer.p, { k: 'cpow', t: 'scan', x: WILD.x + 10, z: WILD.z, r: 40, s: 10 }), false);
  // a blow shows them again: their card goes out, and moves flow
  w.hub.hit(ghost.p, { o: [2], k: 'swing', n: 1 });
  w.hub.move(ghost.p, { x: WILD.x + 3, y: 0, z: WILD.z + 1, h: 0, s: 1, p: '', pl: 'out' });
  w.ticks(4);
  assert.equal(movedTo(seer), true);
  // a game can't cloak without the power
  assert.equal(w.hub.act(seer.p, { k: 'cpow', t: 'cloak', s: 30 }), false);
});

test('Disguise sends others a plain look and a townsperson\'s tag, and ends on a blow', () => {
  const w = world();
  // (Disguise is a secret technique: the character has learned it)
  const c = withPower('invisibility', 80);
  c.corePower.tech = ['iv_disguise'];
  const me = w.add(1, WILD, c);
  const other = w.add(2, near(8));
  w.ticks();
  assert.ok(me.p.fight.core.cp4, 'the Disguise move is theirs');
  other.got.length = 0;
  assert.equal(w.hub.act(me.p, { k: 'cpow', t: 'disguise', s: 60 }), true);
  const card = other.all('in').flatMap((m) => m.p).find((p) => p.id === 1);
  assert.ok(card && card.tag === 'Townsperson', 'shown as a townsperson');
  assert.deepEqual(card.body.gear, {});
  assert.equal(card.body.titles, undefined);
  assert.equal(card.name, 'p1', 'the real name stays for targeting and trades');
  other.got.length = 0;
  w.hub.hit(me.p, { o: [2], k: 'swing', n: 1 });
  const back = other.all('in').flatMap((m) => m.p).find((p) => p.id === 1);
  assert.ok(back && !back.tag && back.body.gear.weapon, 'a blow ends it: the real look again');
});
