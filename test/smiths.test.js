// Named smiths and the Living Legends (public/js/data/smiths.mjs). Run with: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { TOWN_SMITHS, LEGENDS, STANDINGS, smithAt, orderMaxOf, legendSpots, findLegendSpots, artEye, ART_EYE, trialPiece, markable, markWorth, markFee, MARK_MIN, judge, LEGEND, FAMOUS_WORKS, wayTo } from '../public/js/data/smiths.mjs';
import { ITEMS, MARKETS, ORDER, RANKS, orderFor, orderTop } from '../public/js/data/items.mjs';
import { PLACES, toWorld, sample, safeZoneAt } from '../public/js/data/world-layout.mjs';
import { cleanFound } from '../public/js/data/discovery.mjs';
import { factOf, TITLES } from '../public/js/data/titles.mjs';
import { newForging, clarity } from '../public/js/data/forging.mjs';
import { RACES } from '../public/js/data/game-data.mjs';

// words that must never name anyone or anything (see the no-religious-names rule)
const BANNED = /\b(holy|blessed|bless|prayer|pray|heaven|soul|spirit|shrine|temple|divine|angel|demon|god|gods|curse|cursed|hex|cult|sect|priest|saint|shaman|ritual|pact|rune|runed|charm|magic|spell|skull|wine|oath)\b/i;

test('every forge market has a named smith with a named shop, and every great city its own', () => {
  for (const [id, m] of Object.entries(MARKETS)) if (m.forge && id !== 'city_smith') assert.ok(TOWN_SMITHS[id], id);
  for (const p of PLACES.filter((q) => q.city)) {
    const w = toWorld(p.px, p.py), s = smithAt('city_smith', w.x + 50, w.z - 30);
    assert.equal(s.id, `city_smith@${p.id}`, p.id);
  }
  const shops = Object.values(TOWN_SMITHS).map((s) => s.shop), names = Object.values(TOWN_SMITHS).map((s) => s.name);
  assert.equal(new Set(shops).size, shops.length);
  assert.equal(new Set(names).size, names.length);
  for (const s of Object.values(TOWN_SMITHS)) {
    assert.ok(STANDINGS[s.standing] && s.standing !== 'legend', s.name);
    assert.ok(RACES[s.race], s.race);
    assert.ok(LEGEND[s.hint], s.hint);
  }
  assert.equal(smithAt('central'), null); // (a market with no forge has no smith)
});

test('a town Smith makes to order up to Legendary, a Forgemaster up to Heroic, never above the hired cap', () => {
  const town = smithAt('crossroads'), master = smithAt('nests');
  assert.equal(RANKS[orderMaxOf(town, ORDER.maxRank)].name, 'Legendary');
  assert.equal(RANKS[orderMaxOf(master, ORDER.maxRank)].name, 'Heroic');
  assert.equal(orderMaxOf(null, ORDER.maxRank), ORDER.maxRank);
  const c = { level: 300, side: 'player' };
  assert.ok(orderFor(c, 'steel_sword', 8, 190, orderMaxOf(master, ORDER.maxRank)));
  assert.equal(orderFor(c, 'steel_sword', 8, 190, orderMaxOf(town, ORDER.maxRank)), null);
  assert.equal(orderTop(300, orderMaxOf(town, ORDER.maxRank)), RANKS[6].levels[1]);
});

test('five Living Legends, each in their own land, on calm high ground that is kept clear and safe', () => {
  assert.equal(LEGENDS.length, 5);
  assert.equal(new Set(LEGENDS.map((l) => l.region)).size, 5);
  const found = findLegendSpots(), s = {};
  for (const [i, l] of legendSpots().entries()) {
    assert.deepEqual([l.x, l.z], [found[i].x, found[i].z], `${l.id}: its kept spot no longer matches the land (update at)`);
    sample(l.x, l.z, s, true);
    assert.equal(s.region, l.region, l.id);
    assert.ok(s.h > s.water + 4, l.id);
    assert.ok(safeZoneAt(l.x + 20, l.z), l.id);
    assert.ok(RACES[l.race], l.race);
  }
});

test('the famous works are real designs with real ranks, each name its own, and no banned words anywhere', () => {
  assert.ok(FAMOUS_WORKS.length >= 15);
  assert.equal(new Set(FAMOUS_WORKS.map(([, w]) => w.id)).size, FAMOUS_WORKS.length);
  for (const [l, w] of FAMOUS_WORKS) {
    assert.ok(ITEMS[w.design]?.kind === 'weapon', w.design);
    assert.ok(RANKS[w.rank], w.name);
    for (const t of [w.name, w.tale, w.now]) assert.doesNotMatch(t, BANNED, `${l.id}/${w.id}`);
  }
  for (const s of [...Object.values(TOWN_SMITHS), ...LEGENDS]) for (const t of [s.name, s.shop, s.text, s.art?.name || '', s.art?.text || '']) assert.doesNotMatch(t, BANNED, s.name);
});

test("a Legend's art clears the outline for their kinds of piece only", () => {
  const sword = ITEMS.steel_sword, axe = ITEMS.war_axe;
  assert.equal(artEye(['rasheed'], sword), ART_EYE);
  assert.equal(artEye(['rasheed'], axe), 0);
  assert.equal(artEye(['rasheed', 'kharzul', 'seren'], sword), 0.24); // (capped)
  assert.equal(artEye(['nope'], sword), 0);
  const plain = newForging(sword, 30, 10, () => 0.5), keen = newForging(sword, 30, 10, () => 0.5, 0, { eye: ART_EYE });
  assert.ok(Math.abs(keen.clarity - Math.min(1, clarity(30, 10) + ART_EYE)) < 1e-9 && keen.clarity > plain.clarity);
});

test('the trial and the mark go only to a Blacksmith\'s own fine work', () => {
  const L = LEGEND.rasheed, me = 'Hadi';
  const mine = { id: 'steel_sword', q: 2, by: me }, theirs = { id: 'steel_sword', q: 3, by: 'Other' };
  assert.ok(trialPiece(L, mine, ITEMS.steel_sword, me));
  assert.ok(!trialPiece(L, { ...mine, q: 1 }, ITEMS.steel_sword, me));
  assert.ok(!trialPiece(L, theirs, ITEMS.steel_sword, me));
  assert.ok(!trialPiece(L, { id: 'war_axe', q: 3, by: me }, ITEMS.war_axe, me));
  const master = { id: 'steel_sword', q: 3, by: me };
  assert.ok(!markable(L, master, ITEMS.steel_sword, me, [])); // (learn the art first)
  assert.ok(markable(L, master, ITEMS.steel_sword, me, ['rasheed']));
  assert.ok(!markable(L, { ...master, mk: 'vorga' }, ITEMS.steel_sword, me, ['rasheed']));
  assert.ok(!markable(L, mine, ITEMS.steel_sword, me, ['rasheed']));
  assert.equal(markWorth('rasheed'), 1.2);
  assert.equal(markWorth(undefined), 1);
  assert.equal(markFee(10), MARK_MIN);
  assert.ok(judge(L, master, ITEMS.steel_sword).includes('Masterwork'));
});

test('meeting a Legend draws the workshop on the map and counts towards two titles', () => {
  const f = cleanFound({ sites: { legend_rasheed: 2, legend_vorga: 2, legend_nobody: 2 } });
  assert.deepEqual(Object.keys(f.sites).sort(), ['legend_rasheed', 'legend_vorga']);
  assert.equal(factOf({ found: f }, 'legends'), 2);
  assert.ok(TITLES.forge_seeker && TITLES.five_forges);
});

test('a rumour gives the way in compass words', () => {
  assert.equal(wayTo(0, 0, 0, -100), 'north');
  assert.equal(wayTo(0, 0, 100, 0), 'east');
  assert.equal(wayTo(0, 0, -100, 100), 'south-west');
});
