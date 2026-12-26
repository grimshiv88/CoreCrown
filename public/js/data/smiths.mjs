// The realm's smiths: every forge has a smith with a name of their own and a shop with its own
// name, and in the far mountains live the Living Legends, the five greatest smiths of the realm.
// They are all bots (the game runs them); Blacksmith players stay the realm's real craftsmen, so
// no bot here ever makes better than Plain work.
//
// The ladder of standing (its words are kept apart from the gear ranks and the forging qualities,
// so "Legendary" or "Masterwork" always means a piece and never a person):
//   - Smith: a town smith. Makes any piece to order up to the Legendary rank.
//   - Forgemaster: the smith of a great forge. Makes to order up to Heroic, the highest a hired
//     smith goes.
//   - Living Legend: one of the five, far away in the mountains. They sell nothing. Anyone who
//     makes the journey sees their famous works and hears their story, and has a weapon judged;
//     the first meeting draws the workshop on your map. A Blacksmith player who brings a Superior
//     piece of their own making learns the Legend's art (a clearer eye at the anvil for that kind
//     of piece), and may then have their own Masterworks stamped with the Legend's mark, which
//     makes them worth more when sold.
// The famous works are lore: on display in each workshop, never sold, never won.
//
// Shared by the game, the server and the website (the Codex shows the Legends' portfolios).
import { PLACES, sample, toWorld, heightAt, addClearing, addSafeZone } from './world-layout.mjs';

export const STANDINGS = {
  smith: { name: 'Smith', orderMax: 6, text: 'A town smith: makes any piece to order up to the Legendary rank.' },
  forgemaster: { name: 'Forgemaster', orderMax: 8, text: 'The smith of a great forge: makes any piece to order up to Heroic.' },
  legend: { name: 'Living Legend', orderMax: 0, text: 'One of the five greatest smiths of the realm. Sells nothing; teaches Blacksmiths, judges weapons.' },
};

// ---------- the town smiths ----------
// keyed by market id, and for the great cities' forges (all called city_smith) by `city_smith@<city id>`.
// race: who stands at the anvil; hint: the Legend they tell you about (their rumour points the way)
export const TOWN_SMITHS = {
  'city_smith@central': { name: 'Bassam Qasim', shop: "Qasim's Hammer & Tongs", standing: 'forgemaster', race: 'dwarf', hint: 'rasheed',
    text: 'Bassam has kept the Central City\'s forge for forty years, and his father before him. Every blade he sells is plain and true, and he says so himself: "Plain is honest. For more, find a Blacksmith, or climb a mountain."' },
  'city_smith@emberfall': { name: 'Kael Cindermaw', shop: 'The Cinder Anvil', standing: 'forgemaster', race: 'dragonewt', hint: 'kharzul',
    text: 'Kael works his forge over a crack in the rock that breathes heat day and night, and never once lets the fire die. He learned from a smith who learned from Kharzul.' },
  'city_smith@ashgrave': { name: 'Grisk Two-Hammers', shop: "Grisk's Scrapforge", standing: 'smith', race: 'goblin', hint: 'seren',
    text: 'Grisk swings a hammer in each hand and talks the whole time. Half of what he forges comes from scrap hauled in off the wastes, and none of it has ever broken in a fight, he says.' },
  'city_smith@lumenhollow': { name: 'Liora Brightfile', shop: 'The Glass Hammer', standing: 'forgemaster', race: 'fairy', hint: 'seren',
    text: 'Liora files every edge by the light of her own glass lamps until it shines like a mirror. Small hands, she says, make fine work.' },
  'city_smith@mirehaven': { name: 'Ssareth Coldscale', shop: 'Coldscale Smithy', standing: 'forgemaster', race: 'lizardman', hint: 'nadira',
    text: 'Ssareth quenches in the cold black water of the mire and swears it gives the hardest temper in the realm. The fog never quite leaves the smithy door.' },
  crossroads: { name: 'Yusuf Ironbrow', shop: "Ironbrow's Crossroads Armoury", standing: 'smith', race: 'dwarf', hint: 'vorga',
    text: 'Yusuf has armed travellers at the Old Crossroads for longer than the road has had a name. Bows and arrows hang by the door; the anvil is out the back.' },
  nests: { name: 'Vessa Ashgrip', shop: "Ashgrip's Peak Forge", standing: 'forgemaster', race: 'dragonewt', hint: 'kharzul',
    text: 'Vessa forges among the Dragon Nests, where the finest drake horn and gold ore come down off the mountain. Her prices are high and her work is worth it.' },
  tower_forge: { name: 'Old Tamsin', shop: "Tamsin's Climbing Forge", standing: 'smith', race: 'hobbit', hint: 'rasheed',
    text: 'Tamsin mends what the Tower breaks. Climbers come down with notched blades and bent shields, and go back up with them straight.' },
};
// The great city a spot is in or nearest to (the city forges share the market id city_smith)
function nearestCity(x, z) {
  let best = null, bd = Infinity;
  for (const p of PLACES) if (p.city) { const w = toWorld(p.px, p.py), d = Math.hypot(w.x - x, w.z - z); if (d < bd) { bd = d; best = p; } }
  return best;
}
// The smith of a market, as one record: { id, name, shop, standing, race, hint, text }, or null for
// a market that has no smith (where you stand decides which great city's forge it is)
export function smithAt(marketId, x = 0, z = 0) {
  const key = marketId === 'city_smith' ? `city_smith@${nearestCity(x, z)?.id || 'central'}` : marketId;
  const s = TOWN_SMITHS[key];
  return s ? { id: key, ...s } : null;
}
// The highest rank a smith makes to order (the hired smiths' cap, ORDER.maxRank, is the most)
export const orderMaxOf = (smith, cap) => Math.min(cap, STANDINGS[smith?.standing]?.orderMax ?? cap);

// ---------- the Living Legends ----------
// map: near where their workshop stands (map pixels; the highest calm ground near it is used, kept in at);
// types: the kinds of piece their art helps a Blacksmith with; art: what the Legend teaches;
// works: their famous pieces, as lore. design: the catalogue weapon each is shown as on its stand
// (until the sculpted models are made), rank: the gear rank it would be, inl: the inlay drawn on it.
export const LEGENDS = [
  {
    id: 'rasheed', at: [102600, -35700], name: 'Rasheed Emberhand', shop: 'The Last Ember', region: 'heart', map: [1064, 432], race: 'dwarf',
    types: ['sword'], art: { name: 'The Even Heat', text: 'Rasheed shows you how to read the colour of the metal, so every slice is worked at the same heat. Your outline is clearer on swords.' },
    text: 'High in the eastern highlands of the Heartland, above the clouds on a still day, the oldest smith in the realm keeps a fire that has not gone out in three hundred years. Rasheed taught Bassam Qasim\'s grandfather. He no longer sells: "I have made enough swords. Now I make smiths."',
    works: [
      { id: 'heartwood_edge', name: 'Heartwood Edge', design: 'knight_blade', rank: 9, inl: 'gold', made: 'about 280 years ago',
        tale: 'Forged for the champion of the first Emperor of the Heartland, with a grip of wood from a fallen limb of the Elder Tree. It was said never to notch, even on stone.', now: 'Carried by the Emperors\' champions for two hundred years, then lost at the Crossroads in the year of the great flood.' },
      { id: 'quiet_flame', name: 'The Quiet Flame', design: 'emberfang', rank: 8, inl: 'emberglass', made: 'about 150 years ago',
        tale: 'A blade folded two hundred times, with a line of emberglass down its middle that glows faintly when it is drawn. Rasheed calls it the best sword he ever made.', now: 'Rasheed keeps it on his own wall. He has turned down three Emperors who offered a castle for it.' },
      { id: 'travellers_promise', name: "Traveller's Promise", design: 'steel_sword', rank: 6, made: 'about 90 years ago',
        tale: 'A plain, light sword made for a young courier who carried letters across all seven lands. It looks like nothing at all, and it never failed her.', now: 'When the courier grew old she brought it back to Rasheed, and it hangs beside his door.' },
    ],
  },
  {
    id: 'kharzul', at: [-31550, -146000], name: 'Kharzul Ashenscale', shop: 'The Highforge', region: 'peaks', map: [728, 160], race: 'dragonewt',
    types: ['spear', 'sword'], art: { name: 'The Long Draw', text: 'Kharzul teaches you to draw the metal out in long, even strokes from the middle to the tip. Your outline is clearer on spears and swords.' },
    text: 'Kharzul works at the top of the Dragon Peaks, where the air is thin and the volcanoes light the night sky red. He forges in the heat of the mountain itself and quenches in snowmelt. Dragons nest below his workshop and leave him in peace.',
    works: [
      { id: 'skyreach', name: 'Skyreach', design: 'dragonbone_sword', rank: 9, inl: 'gold', made: 'about 200 years ago',
        tale: 'A long, narrow blade made for a rider of dragons, so she could strike from the saddle without leaning out. Its balance sits a hand above the guard.', now: 'Fell with its rider into the crater of a volcano. Kharzul says he saw it glowing on the lava, and did not go down.' },
      { id: 'cinderline', name: 'Cinderline', design: 'orichalcum_blade', rank: 10, inl: 'emberglass', made: 'about 120 years ago',
        tale: 'Forged from a lump of orichalcum the size of a fist, found in the ash after an eruption. It is the only Mythic piece Kharzul ever made, and he says the ore did half the work.', now: 'On a stand in the Highforge, behind Kharzul\'s anvil.' },
      { id: 'rivals_answer', name: "The Rival's Answer", design: 'sandreaver', rank: 8, made: 'about 60 years ago',
        tale: 'Made in seven days to answer a challenge from Vorga Thunderanvil, who had sent him an axe and the words "beat that". Nobody agrees which of them won.', now: 'Vorga keeps it in Thunderanvil Hold. Kharzul keeps the axe.' },
    ],
  },
  {
    id: 'vorga', at: [-272000, -150150], name: 'Vorga Thunderanvil', shop: 'Thunderanvil Hold', region: 'frost', map: [120, 144], race: 'giant',
    types: ['axe', 'mace'], art: { name: "The Giant's Measure", text: 'Vorga shows you where the weight of a heavy head must sit before a single blow is struck. Your outline is clearer on axes and maces.' },
    text: 'Far in the frozen north of Frostreach, Vorga\'s hold is cut into the side of the highest mountain. Her anvil is a block of iron the size of a cart, and her hammer is heavier than most smiths. The cold never reaches her forge.',
    works: [
      { id: 'winterwall', name: 'Winterwall', design: 'diamond_edge', rank: 9, inl: 'rime_crystal', made: 'about 240 years ago',
        tale: 'A broad, heavy sword for holding a mountain pass alone. The blade is so thick at the spine that arrows bounced off it when it was held up as a shield.', now: 'Driven into the ice at the top of the northern pass, where its last bearer held it. No one has been able to pull it free.' },
      { id: 'frostline', name: 'Frostline', design: 'runeblade', rank: 7, inl: 'rime_crystal', made: 'about 130 years ago',
        tale: 'Quenched in a single plunge into snow at the exact moment of first light, Vorga says, which is why it never dulls in the cold.', now: 'Sold to a merchant of the Lumari Isles for a ship. The ship sank; the sword was never found.' },
      { id: 'small_mercy', name: 'Small Mercy', design: 'tempered_sword', rank: 6, made: 'about 50 years ago',
        tale: 'The smallest sword Vorga ever forged, for a Fernling child lost in the snow outside her hold who stayed the winter. It is no longer than her thumb is wide.', now: 'Given to the child when spring came. Where she is now, Vorga will not say.' },
    ],
  },
  {
    id: 'seren', at: [-194750, -71650], name: 'Seren Quietsteel', shop: 'The Hidden Whetstone', region: 'warrens', map: [320, 344], race: 'elf',
    types: ['dagger', 'sword'], art: { name: 'The Patient Edge', text: 'Seren teaches you to stop a blow short rather than strike once too often. Your outline is clearer on daggers and swords.' },
    text: 'Seren left the Lumari Isles long ago and climbed the red mesas of the Ashen Wastes to work where no one would bother her. Her workshop is hidden in a cleft in the highest mesa. She speaks little, and every blade she made is thin, quick and quiet.',
    works: [
      { id: 'whisperthread', name: 'Whisperthread', design: 'nightfall', rank: 10, made: 'about 190 years ago',
        tale: 'A blade so thin that it is hard to see edge-on, made without a single strong blow. Seren spent four years on it.', now: 'Lost. Seren will not say how, and her face goes still when she is asked.' },
      { id: 'redsand_sliver', name: 'Redsand Sliver', design: 'runed_sword', rank: 7, inl: 'silver', made: 'about 100 years ago',
        tale: 'Made from iron sand washed out of the red mesas and forged with silver along its spine, for a guide who led caravans through the wastes.', now: 'Carried by the guide\'s family to this day, they say, somewhere among the caravans.' },
      { id: 'lantern_cut', name: 'The Lantern Cut', design: 'knight_blade', rank: 8, inl: 'gold', made: 'about 70 years ago',
        tale: 'Forged by lamplight in a single night, the night Seren arrived in the wastes. It was her answer to everyone who said she had lost her touch.', now: 'On a stand in the Hidden Whetstone.' },
    ],
  },
  {
    id: 'nadira', at: [-242950, 132450], name: 'Nadira Sandforge', shop: 'The Sunken Forge', region: 'sun', map: [192, 848], race: 'beastkin',
    types: ['head', 'body', 'legs', 'feet', 'shield'], art: { name: 'The Desert Shell', text: 'Nadira shows you how to curve a plate so a blow slides off it. Your outline is clearer on armour and shields.' },
    text: 'Nadira\'s forge is half buried in the ridges of the Sunscar Desert, where the sand is hot enough to temper steel. She is the realm\'s greatest armourer, but the pieces she is famous for are swords: she made one each time a suit of her armour was beaten, to remember how.',
    works: [
      { id: 'dune_crescent', name: 'Dune Crescent', design: 'sandreaver', rank: 9, inl: 'fire_opal', made: 'about 170 years ago',
        tale: 'A curved blade made the year a raider cut through her finest breastplate. She studied the cut for a month, then forged the sword that made it, only better.', now: 'Hung over the door of the Sunken Forge, the breastplate beside it.' },
      { id: 'mirage', name: 'Mirage', design: 'diamond_edge', rank: 8, inl: 'gold', made: 'about 110 years ago',
        tale: 'Polished until it shows the sky, so in the desert sun its bearer seemed to hold nothing at all.', now: 'Taken across the sea by a Tidekin trader. Nadira still waits for it to come back.' },
      { id: 'last_lesson', name: 'The Last Lesson', design: 'iron_sword', rank: 6, made: 'about 40 years ago',
        tale: 'An ordinary iron sword, made in front of her last apprentice to show that a great smith can make a plain thing perfectly.', now: 'The apprentice keeps it. She is a smith in Mirehaven now, they say.' },
    ],
  },
];
export const LEGEND = Object.fromEntries(LEGENDS.map((l) => [l.id, l]));
export const isLegend = (id) => typeof id === 'string' && Object.hasOwn(LEGEND, id);
// every famous work, for the Codex and the sword-making list: [legend, work]
export const FAMOUS_WORKS = LEGENDS.flatMap((l) => l.works.map((w) => [l, w]));

// The direction words a rumour uses (map north is up)
const WAYS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
export function wayTo(fromX, fromZ, toX, toZ) {
  const a = Math.atan2(toX - fromX, -(toZ - fromZ)); // 0 = north (map up is -z)
  return WAYS[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];
}

// Where each workshop stands (world metres, `at` on each Legend): the highest ground near its map
// spot that is still calm enough to build on (no cliff edge), in its own land and above the water.
// findLegendSpots works that out (about a fifth of a second, so it is kept in `at` and only run by
// the test, which checks the two still agree whenever the land changes).
export const legendSpots = () => LEGENDS.map((l) => ({ ...l, x: l.at[0], z: l.at[1] }));
// (no trees on a workshop's yard, and no monster comes up to its door)
export const LEGEND_SAFE_R = 60;
for (const l of LEGENDS) { addClearing({ x: l.at[0], z: l.at[1], r: 18 }); addSafeZone({ id: `legend_${l.id}`, name: l.shop, x: l.at[0], z: l.at[1], r: LEGEND_SAFE_R }); }
export function findLegendSpots() {
  const s = {};
  return LEGENDS.map((l) => {
    const c = toWorld(l.map[0], l.map[1]);
    let best = null, bs = -Infinity;
    for (let gx = -12; gx <= 12; gx++) for (let gz = -12; gz <= 12; gz++) {
      const x = c.x + gx * 250, z = c.z + gz * 250;
      sample(x, z, s, true);
      if (s.region !== l.region || s.h < s.water + 4 || s.lake > 0.02) continue;
      const h = s.h;
      let steep = 0;
      for (const [dx, dz] of [[14, 0], [-14, 0], [0, 14], [0, -14], [10, 10], [-10, -10], [10, -10], [-10, 10]]) steep = Math.max(steep, Math.abs(heightAt(x + dx, z + dz) - h));
      const score = h - steep * 40 - Math.hypot(gx, gz) * 2;
      if (score > bs) { bs = score; best = { x: Math.round(x), z: Math.round(z) }; }
    }
    return best && { ...l, ...best };
  });
}

// ---------- a Blacksmith player and the Legends ----------
// c.forgeArts: the Legends whose art you learned (their ids). The art makes the outline clearer
// at the anvil for the Legend's kinds of piece; arts from two Legends who share a kind add up.
export const ART_EYE = 0.12;
export const cleanArts = (list) => [...new Set((Array.isArray(list) ? list : []).filter(isLegend))];
const kindOf = (it) => (it?.kind === 'weapon' ? it.type : it?.slot);
export const artEye = (arts, it) => Math.min(0.24, cleanArts(arts).filter((id) => LEGEND[id].types.includes(kindOf(it))).length * ART_EYE);
// The trial: a piece of the Legend's kind, of your own making, Superior or better
export const ART_TRIAL_Q = 2;
export const trialPiece = (legend, e, it, me) => !!(e && it && legend.types.includes(kindOf(it)) && e.by === me && (e.q || 0) >= ART_TRIAL_Q);
// The mark: on a Masterwork you forged yourself, once you know that Legend's art. One mark per
// piece. A marked piece is worth MARK_WORTH times as much when sold; the stamp costs MARK_FEE of
// what the piece would sell for (at least MARK_MIN copper).
export const MARK_WORTH = 1.2, MARK_FEE = 0.15, MARK_MIN = 200;
export const markable = (legend, e, it, me, arts) => !!(e && it && (it.kind === 'weapon' || it.kind === 'armour') && !e.mk && e.by === me && e.q === 3 && cleanArts(arts).includes(legend.id));
export const markWorth = (mk) => (isLegend(mk) ? MARK_WORTH : 1);
export const markFee = (sellsFor) => Math.max(MARK_MIN, Math.round(sellsFor * MARK_FEE));

// What a Legend says of a weapon they are shown (anyone may ask): a short judgement from its
// quality, make and maker
export function judge(legend, e, it) {
  if (!e || !it) return '';
  const q = e.q || 0;
  const of = e.by ? `${e.by}'s work` : 'shop work';
  if (it.artifact) return `"${it.name}. I know this piece. No smith alive made it; take good care of it."`;
  if (e.mk) return `"My own mark${e.mk === legend.id ? '' : ` (well, ${LEGEND[e.mk]?.name.split(' ')[0]}'s)`} is on it. ${q === 3 ? 'It earned it.' : ''}"`.replace(' "', '"');
  if (q === 3) return `"Masterwork. ${of}, and I could not do much better myself. Whoever made this should come and see me."`;
  if (q === 2) return `"Superior. ${of}. The shape is very nearly true; a little more patience at the wheel and it would be great."`;
  if (q === 1) return `"Fine. ${of}. Good, honest metal, a little uneven near the tip."`;
  if (q === -1) return `"Flawed. ${of}. Cracked in the cold, I'd say, and never put right. Use it, but don't trust it."`;
  return `"Plain. ${of}. It is what it says it is: a sound piece, nothing more. There's no shame in that."`;
}
