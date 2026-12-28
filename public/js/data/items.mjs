// Every item in the game: materials you gather, food, potions, weapons and armour, plus the shop list.

// kind: 'material' | 'food' | 'weapon' | 'armour' | 'furniture'. price is what the shop charges; it buys things back for less.
// Armour: slot is where it is worn (head, body, legs, feet, shield); def and mdef add to defence;
// look is the colour and material it is drawn with.
// Weapons: type picks the 3D model and swing; power adds to damage; speed is seconds between swings;
// chop multiplies damage to trees and bushes; magic weapons use MATK instead of ATK.
import { SKILLS } from './skills.mjs';
import { ANIMALS } from './animals.mjs';
import { EGG_ITEMS } from './eggs.mjs';
import { GEM_ITEMS } from './gems.mjs';
import { BOTTLE_ITEMS, BOTTLE_IDS } from './tank.mjs';
import { ARTIFACT_ITEMS } from './artifacts.mjs';
import { GADGET_ITEMS, GADGET_SHOP } from './gadgets.mjs';
import { buyFactor, stocked, marketLand } from './goods.mjs';

const CATALOGUE = {
  // gathered
  log: { name: 'Log', icon: '🪵', kind: 'material', price: 3, text: 'Wood from a young tree. Used for crafting and building.' },
  // furniture for a home (kind 'furniture'), from the furniture shops: rough from the Dump's junk
  // dealer, plain in the Common Quarter, fine in the Noble Quarter
  straw_bed: { name: 'Straw Bed', icon: '🛏️', kind: 'furniture', price: 20, text: 'A sack of straw to sleep on. Better than the floor.' },
  crate_table: { name: 'Crate Table', icon: '📦', kind: 'furniture', price: 14, text: 'An old crate turned table.' },
  stool: { name: 'Stool', icon: '🪑', kind: 'furniture', price: 8, text: 'Three legs, mostly steady.' },
  rag_rug: { name: 'Rag Rug', icon: '🧶', kind: 'furniture', price: 10, text: 'Woven from old cloth.' },
  candle_stub: { name: 'Candle Stubs', icon: '🕯️', kind: 'furniture', price: 4, text: 'A little light for a dark room.' },
  wooden_bed: { name: 'Wooden Bed', icon: '🛏️', kind: 'furniture', price: 120, text: 'A sturdy bed with a wool blanket.' },
  oak_table: { name: 'Oak Table', icon: '🪵', kind: 'furniture', price: 90, text: 'A table for four.' },
  chair: { name: 'Chair', icon: '🪑', kind: 'furniture', price: 35, text: 'A plain wooden chair.' },
  wardrobe: { name: 'Wardrobe', icon: '🚪', kind: 'furniture', price: 150, text: 'Room for clothes and armour.' },
  wool_rug: { name: 'Wool Rug', icon: '🟫', kind: 'furniture', price: 60, text: 'Warm underfoot.' },
  oil_lamp: { name: 'Oil Lamp', icon: '🪔', kind: 'furniture', price: 40, text: 'A steady, warm light.' },
  bookshelf: { name: 'Bookshelf', icon: '📚', kind: 'furniture', price: 110, text: 'Shelves for books and keepsakes.' },
  potted_plant: { name: 'Potted Plant', icon: '🪴', kind: 'furniture', price: 25, text: 'A bit of green indoors.' },
  canopy_bed: { name: 'Canopy Bed', icon: '🛏️', kind: 'furniture', price: 1200, text: 'Carved posts and silk curtains, fit for a noble.' },
  marble_table: { name: 'Marble Table', icon: '⬜', kind: 'furniture', price: 900, text: 'Polished white marble on gilded legs.' },
  velvet_chair: { name: 'Velvet Chair', icon: '💺', kind: 'furniture', price: 300, text: 'Deep red velvet and carved arms.' },
  chandelier: { name: 'Chandelier', icon: '💡', kind: 'furniture', price: 800, text: 'Crystal and candles, hung high.' },
  tapestry: { name: 'Tapestry', icon: '🖼️', kind: 'furniture', price: 500, text: 'A woven scene of the realm\'s old wars.' },
  gilded_mirror: { name: 'Gilded Mirror', icon: '🪞', kind: 'furniture', price: 600, text: 'A tall mirror in a gold frame.' },
  // storage chests (data/chests.mjs): set one down on your own land and keep things in it
  wood_chest: { name: 'Wooden Chest', icon: '📦', kind: 'furniture', chest: 20, price: 60, text: 'A plain pine chest with a lid and a latch: 20 spaces. Set it down on a floor or foundation on your own land; only you can open it.' },
  iron_chest: { name: 'Iron-bound Chest', icon: '🧰', kind: 'furniture', chest: 40, price: 120, text: 'Oak bound with iron bands and a stout lock: 40 spaces. Set it down on a floor or foundation on your own land; only you can open it.' },
  strongbox: { name: 'Great Strongbox', icon: '🗄️', kind: 'furniture', chest: 80, price: 200, text: 'A great iron-plated box that takes two to lift: 80 spaces. Set it down on a floor or foundation on your own land; only you can open it.' },
  grand_wardrobe: { name: 'Grand Wardrobe', icon: '🚪', kind: 'furniture', price: 1000, text: 'Dark wood inlaid with silver.' },

  berries: { name: 'Fuel Berries', icon: '🫐', kind: 'food', heal: 15, price: 3, text: 'Sugar-rich berries from a bush. A Construct burns them for a little charge. Restores 15 HP.' },
  clay: { name: 'Clay', icon: '🟤', kind: 'material', price: 2, text: 'Wet river clay. Shaped and fired, it makes a kiln (see Discoveries in the Builder View).' },
  sand: { name: 'Sand', icon: '⏳', kind: 'material', price: 2, text: 'Clean river sand. Melted in a kiln, it becomes glass.' },
  reed: { name: 'Reed', icon: '🌾', kind: 'material', price: 2, text: 'A tough marsh reed.' },
  cactus_flesh: { name: 'Cactus Sap', icon: '🌵', kind: 'food', heal: 20, price: 4, text: 'Watery plant fuel. Restores 20 HP.' },
  // monster drops
  slime_gel: { name: 'Slime Gel', icon: '💧', kind: 'material', price: 4, text: 'Sticky gel left by a slime.' },
  monster_bone: { name: 'Frame Strut', icon: '🔩', kind: 'material', price: 5, text: 'A steel strut pulled from a fallen monster\'s frame. Smiths and builders buy it.' },
  monster_hide: { name: 'Monster Skin', icon: '🟫', kind: 'material', price: 7, text: 'The tough outer skin peeled off a fallen monster\'s frame. Tailors and armourers buy it.' },
  scrap_metal: { name: 'Scrap Metal', icon: '⚙️', kind: 'material', price: 12, text: 'Plates, gears and wire stripped from a wreck. A Blacksmith smelts 4 of it with a bundle of Firewood into a Steel Ingot; anyone can sell it.' },
  goblin_ear: { name: 'Goblin Tag', icon: '🏷️', kind: 'material', price: 6, text: 'The stamped tag from a goblin\'s frame. Proof of a goblin defeated.' },
  lizard_scale: { name: 'Lizard Scale', icon: '🟢', kind: 'material', price: 8, text: 'A hard green scale.' },
  serpent_fang: { name: 'Serpent Fang', icon: '💥', kind: 'material', price: 14, text: 'Still slightly venomous.' },
  shark_tooth: { name: 'Razorfin Tooth', icon: '💥', kind: 'material', price: 18, text: 'Sharp enough to cut rope. Sailors wear them for luck.' },
  sea_scale: { name: 'Sea Serpent Scale', icon: '🐚', kind: 'material', rank: 4, price: 140, text: 'A scale as wide as a hand, green as deep water.' },
  pearl: { name: 'Pearl', icon: '⚪', kind: 'material', rank: 4, price: 220, text: 'Grown in the deep. The creatures of the open sea swallow them.' },
  kraken_ink: { name: 'Deepcoil Ink', icon: '🖤', kind: 'material', rank: 8, price: 900, text: 'Black as a night with no stars. It never dries out.' },
  // island goods: found on no continent, only on the islands (see ISLE_GOODS in goods.mjs)
  emberglass: { name: 'Emberglass', icon: '🔥', kind: 'material', rank: 4, price: 160, text: 'Black volcanic glass with a red glow deep inside, broken off the outcrops of the fire islands. Found on no continent. A smith sets it into a blade as an inlay.' },
  rime_crystal: { name: 'Rime Crystal', icon: '🧊', kind: 'material', rank: 4, price: 140, text: 'A pale blue crystal that stays cold in the hand, from the outcrops of the ice islands. Found on no continent. A smith sets it into a blade as an inlay.' },
  fire_opal: { name: 'Fire Opal', icon: '🟠', kind: 'material', rank: 4, price: 220, text: 'An orange stone full of moving flecks of colour, from the outcrops of the red-rock islands. Found on no continent. Set into a blade, it makes the piece worth far more.' },
  bog_amber: { name: 'Bog Amber', icon: '🟡', kind: 'material', rank: 4, price: 120, text: 'Old tree resin turned to golden stone in the mud of the swamp islands. Found on no continent. A smith sets it into a blade as an inlay.' },
  starbloom: { name: 'Starbloom', icon: '🌸', kind: 'food', rank: 3, sp: 40, heal: 20, price: 30, text: 'A glowing violet fuel flower that grows only on the Lumari islands. Restores 40 GP and 20 HP. Three of them make a Starbloom Cell.' },
  goldroot: { name: 'Goldroot', icon: '🥕', kind: 'food', rank: 3, heal: 60, price: 26, text: 'A thick golden fuel root dug from the green islands. Found on no continent. Restores 60 HP. Three of them make a Goldroot Cell.' },
  sunthorn: { name: 'Sunthorn', icon: '🌵', kind: 'food', rank: 3, heal: 30, rest: 15, price: 24, text: 'A hard, sun-dried fuel thorn from the desert islands. Restores 30 HP and eases 15 Fatigue. Three of them make a Sunthorn Cell.' },
  saltwood: { name: 'Saltwood', icon: '🪵', kind: 'material', rank: 3, price: 20, text: 'Pale, salt-hardened timber that never rots. Every tree that grows on an island gives some when felled; no continent has it. A Shipwright takes each piece in place of 5 Logs.' },
  starbloom_cell: { name: 'Starbloom Cell', icon: '🔋', kind: 'food', rank: 3, sp: 150, heal: 80, price: 120, text: 'A cell charged with Starbloom. Restores 150 GP and 80 HP.' },
  goldroot_cell: { name: 'Goldroot Cell', icon: '🔋', kind: 'food', rank: 3, heal: 300, price: 110, text: 'A heavy cell charged with Goldroot. Restores 300 HP.' },
  sunthorn_cell: { name: 'Sunthorn Cell', icon: '🔋', kind: 'food', rank: 3, heal: 120, rest: 60, price: 100, text: 'A dry, steady cell charged with Sunthorn. Restores 120 HP and takes away 60 Fatigue.' },
  fae_dust: { name: 'Lumari Dust', icon: '✨', kind: 'material', price: 12, text: 'Glittering dust from a glimmermote.' },
  drake_horn: { name: 'Drake Horn', icon: '🦴', kind: 'material', price: 40, text: 'A young drake\'s horn. Prized by smiths.' },
  frost_core: { name: 'Frost Core', icon: '❄️', kind: 'material', price: 25, text: 'A cold heart from a frost slime.' },
  // from the great beasts (see data/beasts.mjs)
  dragon_scale: { name: 'Dragon Scale', icon: '🔶', kind: 'material', price: 900, text: 'A scale from a dragon or a wyvern, harder than steel. Smiths pay well for it.' },
  dragon_heart: { name: 'Dragon Heartstone', icon: '❤️‍🔥', kind: 'material', price: 6000, text: 'The still-warm heart stone of a slain dragon. Very rare.' },
  wyvern_fang: { name: 'Wyvern Fang', icon: '💥', kind: 'material', price: 350, text: 'A long, curved fang from a wyvern.' },
  star_scale: { name: 'Star Scale', icon: '✨', kind: 'material', price: 4000, text: 'A scale of Astrazhar, King of the Wild Dragons. Tiny stars still drift inside it.' },
  // the world bosses' own prizes (data/worldbosses.mjs): always to the fighter who did most, now and then to another
  tyrant_tusk: { name: "Tyrant's Tusk", icon: '💥', kind: 'material', rank: 6, price: 3000, text: 'A tusk of Gorrath the Goblin Tyrant, as long as a sword. Blacksmiths prize it.' },
  serpent_mother_scale: { name: "Serpent Mother's Scale", icon: '💠', kind: 'material', rank: 8, price: 7000, text: "A scale of Vel'Sarra, Mother of Serpents, green as deep water and harder than steel." },
  rime_core: { name: 'Rime Core', icon: '🧊', kind: 'material', rank: 8, price: 12000, text: 'The frozen heart of Rimeheart. It never melts, even in a forge.' },
  titan_ember: { name: 'Colossus Ember', icon: '🔥', kind: 'material', rank: 10, price: 30000, text: 'A coal from the chest of Ashkarr, the Cinder Colossus. It still burns.' },
  cosmic_heart: { name: 'Cosmic Heartstone', icon: '🌌', kind: 'material', price: 25000, text: 'The heartstone of the King of the Wild Dragons: a whole night sky turning inside a stone. There is only ever one at a time.' },
  spirit_pearl: { name: 'Tide Pearl', icon: '🫧', kind: 'material', price: 9000, text: 'The glowing heart of the Tide Warden of the great lake. There is only ever one at a time.' },
  // mined in the depths; rank shows how rare each one is
  copper_ore: { name: 'Copper Ore', icon: '🟠', kind: 'material', rank: 1, price: 3, text: 'Soft reddish ore, common in shallow caves. Minted into Copper coins, or forged into cheap copper gear.' },
  iron_ore: { name: 'Iron Ore', icon: '⚫', kind: 'material', rank: 1, price: 14, text: 'The smith\'s bread and butter.' },
  steel_ingot: { name: 'Steel Ingot', icon: '🧱', kind: 'material', price: 40, text: 'Iron smelted hard in a Blacksmith\'s forge (2 Iron Ore and a bundle of Firewood). Every piece above Common is built on steel.' },
  crystal_shard: { name: 'Crystal Shard', icon: '🔷', kind: 'material', rank: 2, price: 22, text: 'A shard of the glowing crystal that lights the caves.' },
  silver_ore: { name: 'Silver Ore', icon: '🩶', kind: 'material', rank: 2, price: 30, text: 'Bright ore that monsters seem to fear. Four of them mint a Silver coin.' },
  gold_ore: { name: 'Gold Ore', icon: '🪙', kind: 'material', rank: 4, price: 120, text: 'Heavy, soft and valuable. Each one mints a Silver coin; a hundred of them, a Gold coin.' },
  emerald: { name: 'Emerald', icon: '💚', kind: 'material', rank: 4, price: 90, text: 'A green gem from the damp hollows of the Mire.' },
  sapphire: { name: 'Sapphire', icon: '💙', kind: 'material', rank: 4, price: 110, text: 'A deep blue gem, cold to the touch.' },
  ruby: { name: 'Ruby', icon: '❤️', kind: 'material', rank: 6, price: 180, text: 'A blood-red gem that glows faintly in the dark. Found only deep in high-level Dungeons.' },
  // the Order of the Dawn's gift to those who become Light: it can't be sold or traded
  // a gift sent by the realm's keepers (Admin Board): it waits in the bag until you open it
  gift_box: { name: 'Gift', icon: '🎁', kind: 'gift', price: 0, bound: true, text: 'A gift from the keepers of the realm, tied with a ribbon. Open it to see what is inside.' },
  dawn_book: { name: 'Book of the Dawn', icon: '📖', kind: 'material', price: 0, bound: true, text: 'A worn old book. Kept in your bag, it stops Shadow Side element arts that hit you. Its level is your Intelligence: the whole hit when that reaches the element art\'s strength, part of it otherwise.' },
  moonstone: { name: 'Moonstone', icon: '🌙', kind: 'material', rank: 8, price: 450, text: 'Found only in the deepest chambers of high-level Dungeons. Said to hold moonlight.' },
  diamond: { name: 'Diamond', icon: '💎', kind: 'material', rank: 8, price: 800, text: 'The hardest stone there is. Set into an edge, it never dulls. Found only deep in high-level Dungeons: drake lairs, warrens and glimmer caves.' },
  orichalcum: { name: 'Orichalcum', icon: '🔶', kind: 'material', rank: 10, price: 1500, text: 'A legendary red-gold metal, lighter than steel and harder than diamond. Found only in the deepest chambers of high-level Dungeons.' },
  dragonite: { name: 'Dragonite', icon: '🪨', kind: 'material', rank: 8, price: 600, text: 'Ore fused by dragon fire. Only high-level drake Dungeons hold it.' },
  // food and potions
  torch: { name: 'Torch', icon: '🔥', kind: 'material', price: 12, text: 'Stand it in the ground with {key:torch}; press {key:torch} beside it to pick it back up. In the dark caves, T lights it in your hand instead. Its light keeps monsters away at night, and lets you sleep ({key:sleep}) beside it.' },
  tent: { name: 'Tent', icon: '⛺', kind: 'material', price: 60, text: 'Pitch it anywhere ({key:tent}, or from your bag) and sleep inside it ({key:sleep}) to clear your Fatigue. Monsters leave you alone near it. Pack it up again when you move on.' },
  water_flask: { name: 'Coolant Flask', icon: '🫗', kind: 'food', heal: 12, price: 2, text: 'Clean coolant for a warm frame. Restores 12 HP.' },
  apple: { name: 'Button Cell', icon: '🔘', kind: 'food', heal: 18, feed: true, price: 3, text: 'A small round cell. Restores 18 HP. Mounts and creatures take them too.' },
  bread: { name: 'Energy Cell', icon: '🔋', kind: 'food', heal: 25, price: 6, text: 'A plain cell. Restores 25 HP.' },
  herbal_tea: { name: 'Spark Can', icon: '🥫', kind: 'food', sp: 15, price: 4, text: 'A can that clears the circuits. Restores 15 GP.' },
  honey_cake: { name: 'Amber Cell', icon: '🔋', kind: 'food', sp: 35, heal: 10, price: 12, text: 'A rich amber cell. Restores 35 GP and 10 HP.' },
  roast_meat: { name: 'Energy Can', icon: '🥫', kind: 'food', heal: 70, price: 20, text: 'A full can of charge. Restores 70 HP.' },
  stew: { name: 'Large Battery', icon: '🔋', kind: 'food', heal: 180, price: 55, text: 'Heavy and long-lasting. Restores 180 HP.' },
  herb: { name: 'Repair Herb', icon: '🌿', kind: 'food', heal: 50, price: 15, text: 'Its sap seals a damaged frame. Restores 50 HP.' },
  potion: { name: 'Healing Tonic', icon: '🧪', kind: 'food', heal: 150, price: 45, text: 'Restores 150 HP.' },
  big_potion: { name: 'Greater Healing Tonic', icon: '🧴', kind: 'food', heal: 500, price: 160, text: 'Restores 500 HP.' },
  sp_potion: { name: 'GP Tonic', icon: '🔵', kind: 'food', sp: 60, price: 30, text: 'Restores 60 GP.' },
  strength_potion: { name: 'Strength Tonic', icon: '💪', kind: 'food', buff: { stat: 'atk', pct: 25, minutes: 2 }, price: 70, text: '+25% ATK for 2 minutes.' },
  stone_potion: { name: 'Stoneskin Salve', icon: '🪨', kind: 'food', buff: { stat: 'def', pct: 35, minutes: 2 }, price: 70, text: '+35% DEF for 2 minutes.' },
  swift_potion: { name: 'Swiftness Tonic', icon: '🪽', kind: 'food', buff: { stat: 'speed', pct: 25, minutes: 2 }, price: 60, text: 'Run 25% faster for 2 minutes.' },
  calm_draught: { name: 'Calming Syrup', icon: '🍵', kind: 'food', rest: 40, price: 50, text: 'Takes away 40 Fatigue.' },
  // coatings: a Blacksmith brushes these onto a weapon, and its next hits carry the effect
  poison_potion: { name: 'Poison Vial', icon: '🧪', kind: 'coating', coat: 'poison', hits: 15, price: 55, text: 'Too foul to drink. A Blacksmith can coat a weapon with it: the next 15 hits poison foes.' },
  fire_oil: { name: 'Fire Oil', icon: '🧯', kind: 'coating', coat: 'burn', hits: 15, price: 80, text: 'A Blacksmith can coat a weapon with it: the next 15 hits set foes burning.' },
  frost_oil: { name: 'Frost Oil', icon: '🧊', kind: 'coating', coat: 'frost', hits: 15, price: 80, text: 'A Blacksmith can coat a weapon with it: the next 15 hits slow foes with cold.' },
  // only a Potion-Maker can brew these
  elixir_might: { name: 'Tonic of Might', icon: '🏺', kind: 'food', buff: { stat: 'atk', pct: 50, minutes: 5 }, price: 400, brewOnly: true, text: '+50% ATK for 5 minutes. Only a Medicine Maker can mix it.' },
  elixir_life: { name: 'Full Restorative', icon: '❤️‍🔥', kind: 'food', heal: 9999, sp: 9999, rest: 100, price: 600, brewOnly: true, text: 'Fills HP and GP and clears all Fatigue. Only a Medicine Maker can mix it.' },
  air_pearl: { name: 'Air Pearl', icon: '🫧', kind: 'food', buff: { stat: 'breath', pct: 100, minutes: 10 }, price: 150, text: 'A pearl of the Tidekin, full of air. Swallow it and you breathe under water for 10 minutes.' },
  sp_booster: { name: 'GP Booster', icon: '💠', kind: 'food', sp: 9999, boost: { sp: 50, minutes: 10 }, price: 120, text: 'Fills your GP and raises max GP by 50 for 10 minutes.' },
  // armour
  leather_cap: { name: 'Leather Cap', icon: '🧢', kind: 'armour', rank: 0, slot: 'head', def: 2, price: 25, look: { color: '#6b4a2e' }, text: 'A simple leather cap.' },
  cloth_tunic: { name: 'Cloth Tunic', icon: '👕', kind: 'armour', rank: 0, slot: 'body', def: 3, price: 30, look: { color: '#5a6a8a' }, text: 'Better than nothing.' },
  leather_boots: { name: 'Leather Boots', icon: '🥾', kind: 'armour', rank: 0, slot: 'feet', def: 2, price: 25, look: { color: '#5a3a22' }, text: 'Sturdy walking boots.' },
  leather_pants: { name: 'Leather Trousers', icon: '👖', kind: 'armour', rank: 0, slot: 'legs', def: 3, price: 45, look: { color: '#5e4430' }, text: 'Tough leather trousers.' },
  wooden_shield: { name: 'Wooden Shield', icon: '🛡️', kind: 'armour', rank: 0, slot: 'shield', def: 4, price: 50, look: { color: '#7a5634' }, text: 'Planks bound with iron.' },
  leather_armor: { name: 'Leather Armour', icon: '🦺', kind: 'armour', rank: 1, slot: 'body', def: 6, price: 90, look: { color: '#6b4a2e' }, text: 'Hardened leather.' },
  mage_hat: { name: 'Elementalist Hat', icon: '🎩', kind: 'armour', rank: 1, slot: 'head', def: 1, mdef: 5, price: 80, look: { color: '#3a2a6a', hat: true }, text: 'A pointed hat that wards off element arts.' },
  mage_robe: { name: 'Elementalist Robe', icon: '🥻', kind: 'armour', slot: 'body', rank: 2, def: 3, mdef: 10, price: 200, look: { color: '#3a2a6a', robe: true }, text: 'Woven with protective circuits.' },
  iron_helm: { name: 'Iron Helm', icon: '⛑️', kind: 'armour', slot: 'head', rank: 2, def: 6, price: 140, look: { color: '#8f949c', metal: true }, text: 'A solid iron helmet.' },
  iron_boots: { name: 'Iron Boots', icon: '🥾', kind: 'armour', slot: 'feet', rank: 2, def: 5, price: 120, look: { color: '#8f949c', metal: true }, text: 'Heavy iron-shod boots.' },
  chainmail: { name: 'Chainmail', icon: '🦺', kind: 'armour', slot: 'body', rank: 2, def: 12, price: 320, look: { color: '#9aa0a8', metal: true }, text: 'Thousands of iron rings.' },
  chain_leggings: { name: 'Chain Leggings', icon: '👖', kind: 'armour', slot: 'legs', rank: 2, def: 8, price: 220, look: { color: '#9aa0a8', metal: true }, text: 'Chainmail for the legs.' },
  iron_shield: { name: 'Iron Shield', icon: '🛡️', kind: 'armour', slot: 'shield', rank: 2, def: 9, price: 260, look: { color: '#8f949c', metal: true }, text: 'A round iron shield.' },
  steel_helm: { name: 'Steel Helm', icon: '⛑️', kind: 'armour', slot: 'head', rank: 3, def: 12, price: 600, look: { color: '#c0c6ce', metal: true }, text: 'Polished steel.' },
  steel_plate: { name: 'Steel Plate', icon: '🦺', kind: 'armour', slot: 'body', rank: 4, def: 22, price: 1100, look: { color: '#c0c6ce', metal: true }, text: 'Full steel breastplate.' },
  steel_greaves: { name: 'Steel Greaves', icon: '👖', kind: 'armour', slot: 'legs', rank: 3, def: 15, price: 800, look: { color: '#c0c6ce', metal: true }, text: 'Steel leg plates.' },
  steel_boots: { name: 'Steel Boots', icon: '🥾', kind: 'armour', slot: 'feet', rank: 3, def: 9, price: 500, look: { color: '#c0c6ce', metal: true }, text: 'Steel sabatons.' },
  tower_shield: { name: 'Tower Shield', icon: '🛡️', kind: 'armour', slot: 'shield', rank: 4, def: 18, price: 1200, look: { color: '#b0b6be', metal: true }, text: 'A wall you can carry.' },
  knight_helm: { name: 'Knight\'s Helm', icon: '👑', kind: 'armour', slot: 'head', rank: 5, def: 20, mdef: 5, price: 1800, look: { color: '#d9c27a', metal: true }, text: 'Gold-trimmed and plumed.' },
  knight_plate: { name: 'Knight\'s Plate', icon: '🦺', kind: 'armour', slot: 'body', rank: 5, def: 34, mdef: 8, price: 3000, look: { color: '#d9c27a', metal: true }, text: 'Armour of the realm\'s knights.' },
  // Central City charging hall and tavern: cells and cans that heal and give a short buff.
  lentil_soup: { name: 'Hearth Cell', icon: '🔋', kind: 'food', heal: 60, rest: 10, price: 18, text: 'A warm, steady cell. Restores 60 HP and eases Fatigue a little.' },
  falafel_wrap: { name: 'Swift Cell', icon: '🔋', kind: 'food', heal: 90, buff: { stat: 'speed', pct: 10, minutes: 5 }, price: 30, text: 'Restores 90 HP and +10% speed for 5 minutes.' },
  lamb_kebab: { name: 'Power Cell', icon: '🔋', kind: 'food', heal: 140, buff: { stat: 'atk', pct: 10, minutes: 5 }, price: 45, text: 'A hard-driving cell. Restores 140 HP and +10% ATK for 5 minutes.' },
  chicken_rice: { name: 'Guard Battery', icon: '🔋', kind: 'food', heal: 220, buff: { stat: 'def', pct: 10, minutes: 5 }, price: 70, text: 'A battery that stiffens the frame. Restores 220 HP and +10% DEF for 5 minutes.' },
  date_bowl: { name: 'Quick-Charge Can', icon: '🥫', kind: 'food', sp: 40, heal: 20, price: 22, text: 'Small and quick. Restores 40 GP and 20 HP.' },
  mint_tea: { name: 'Cool Can', icon: '🥫', kind: 'food', sp: 25, rest: 15, price: 10, text: 'A cooling can. Restores 25 GP and eases Fatigue.' },
  fruit_juice: { name: 'Fruit-Fuel Can', icon: '🥫', kind: 'food', sp: 30, heal: 30, price: 14, text: 'Pressed from fuel fruit this morning. Restores 30 GP and 30 HP.' },
  ayran: { name: 'Coolant Can', icon: '🥫', kind: 'food', heal: 35, rest: 20, price: 9, text: 'Cold coolant. Restores 35 HP and eases Fatigue.' },
  // hunting and farming (see data/animals.mjs). A beaten animal's cells come out drained, and must be
  // recharged over a fire (or by a Salvager) before they can be used.
  raw_rabbit: { name: 'Drained Small Cell', icon: '🪫', kind: 'material', raw: 'cooked_rabbit', price: 4, text: 'A spent cell from a Glimmerhop. Recharge it over a campfire ({key:use_farm} by the fire).' },
  raw_venison: { name: 'Drained Swift Cell', icon: '🪫', kind: 'material', raw: 'cooked_venison', price: 8, text: 'A spent cell from a Bramblehorn. Recharge it over a campfire ({key:use_farm} by the fire).' },
  raw_mutton: { name: 'Drained Dense Cell', icon: '🪫', kind: 'material', raw: 'cooked_mutton', price: 8, text: 'A spent cell from a Coilfleece. Recharge it over a campfire ({key:use_farm} by the fire).' },
  raw_goat: { name: 'Drained Cell', icon: '🪫', kind: 'material', raw: 'cooked_goat', price: 7, text: 'A spent cell from a Springhorn. Recharge it over a campfire ({key:use_farm} by the fire).' },
  raw_beef: { name: 'Drained Heavy Cell', icon: '🪫', kind: 'material', raw: 'cooked_beef', price: 10, text: 'A spent cell from a Bloomhorn or Boulderback. Recharge it over a campfire ({key:use_farm} by the fire).' },
  raw_camel: { name: 'Drained Long-life Cell', icon: '🪫', kind: 'material', raw: 'cooked_camel', price: 9, text: 'A spent cell from a Dunestrider. Recharge it over a campfire ({key:use_farm} by the fire).' },
  raw_poultry: { name: 'Drained Light Cell', icon: '🪫', kind: 'material', raw: 'cooked_poultry', price: 5, text: 'A spent cell from a bird. Recharge it over a campfire ({key:use_farm} by the fire).' },
  cooked_rabbit: { name: 'Charged Small Cell', icon: '🔋', kind: 'food', heal: 45, fill: 25, price: 12, text: 'A Glimmerhop\'s cell, recharged over a fire. Restores 45 HP and a little Energy.' },
  cooked_venison: { name: 'Charged Swift Cell', icon: '🔋', kind: 'food', heal: 90, fill: 40, price: 24, text: 'A Bramblehorn\'s cell, recharged over a fire. Restores 90 HP.' },
  cooked_mutton: { name: 'Charged Dense Cell', icon: '🔋', kind: 'food', heal: 85, fill: 40, price: 22, text: 'A Coilfleece\'s cell, recharged over a fire. Restores 85 HP.' },
  cooked_goat: { name: 'Charged Cell', icon: '🔋', kind: 'food', heal: 80, fill: 38, price: 20, text: 'A Springhorn\'s cell, recharged over a fire. Restores 80 HP.' },
  cooked_beef: { name: 'Charged Heavy Cell', icon: '🔋', kind: 'food', heal: 110, fill: 45, price: 28, text: 'A Bloomhorn\'s cell, recharged over a fire. Restores 110 HP.' },
  cooked_camel: { name: 'Charged Long-life Cell', icon: '🔋', kind: 'food', heal: 100, fill: 45, price: 26, text: 'A Dunestrider\'s cell, recharged slowly. Restores 100 HP.' },
  cooked_poultry: { name: 'Charged Light Cell', icon: '🔋', kind: 'food', heal: 55, fill: 30, price: 15, text: 'A bird\'s cell, recharged over a fire. Restores 55 HP.' },
  animal_hide: { name: 'Creature Hide', icon: '🟫', kind: 'material', price: 6, text: 'The outer skin of a beaten creature Construct. Tailors and armourers buy it.' },
  animal_fang: { name: 'Steel Fang', icon: '💥', kind: 'material', price: 5, text: 'A steel fang from an Ashfang, Emberbrush or Stonehide Brute. They carry no cell worth taking.' },
  feather: { name: 'Feathers', icon: '🪶', kind: 'material', price: 1, text: 'Soft feathers from a bird Construct\'s skin.' },
  // bows shoot arrows (one used up with each shot); a bundle from the shop opens into 10 arrows
  arrow: { name: 'Arrow', icon: '🏹', kind: 'material', price: 1, text: 'A straight wooden shaft with an iron head and feathers. A bow uses one with every shot.' },
  arrow_bundle: { name: 'Bundle of 10 Arrows', icon: '🏹', kind: 'material', price: 10, unpack: ['arrow', 10], text: 'Ten arrows, tied together. They go into your bag as 10 Arrows.' },
  // a trap you set with a hunted animal's body as bait (see world/husbandry.js)
  // Smith's hammers (data/forging.mjs HAMMERS): the best one in the bag is used at the anvil
  rough_hammer: { name: 'Rough Hammer', icon: '🔨', kind: 'material', hammer: true, price: 60, text: 'A cheap smithing hammer with a pitted face. Better than the forge\'s old one, but it leaves its marks on the steel.' },
  iron_hammer: { name: 'Iron Hammer', icon: '🔨', kind: 'material', hammer: true, price: 400, text: 'A sound smithing hammer: blows land where they are aimed, and strong ones move a little more metal.' },
  steel_hammer: { name: 'Steel Hammer', icon: '🔨', kind: 'material', hammer: true, price: 2500, text: 'A true, heavy smithing hammer with a polished face: truer blows, more metal moved, a clean finish.' },
  master_hammer: { name: 'Master\'s Hammer', icon: '🔨', kind: 'material', hammer: true, price: 20000, text: 'Balanced like a part of the hand. Every blow lands where the smith means it, and leaves the steel mirror-smooth.' },
  taxidermy_kit: { name: 'Trophy Kit', icon: '🧰', kind: 'material', price: 12, text: 'Wire, stuffing and glass lenses, to keep a beaten creature\'s frame as a trophy ({key:use_body} beside the wreck, then Trophy). A head takes 1 kit, a head with paws 2, the full body 3.' },
  bait_trap: { name: 'Hunter\'s Snare Trap', icon: '🪤', kind: 'material', price: 25, text: 'Set it under a beaten creature\'s wreck ({key:use_body} beside it). The hum of its cell draws a bigger creature, and the snare holds it fast while you shoot or strike it.' },
  hunting_knife: { name: 'Salvage Knife', icon: '🔪', kind: 'material', price: 15, text: 'For stripping a beaten creature. Keeps about three quarters of its cells. (A sword, dagger or axe in your hand works too, but a poor blade spoils more.)' },
  butcher_knife: { name: 'Salvager\'s Tools', icon: '🔧', kind: 'material', price: 80, text: 'Fine tools made for stripping a wreck. Almost nothing is wasted, nearly as clean as a Salvager\'s own work.' },
  firewood: { name: 'Firewood', icon: '🔥', kind: 'material', price: 4, text: 'A bundle of dry wood. Light a campfire with it to recharge cells and keep warm (from your bag).' },
  // from the farms: fuel plants you can use as they are, or give to the animals (E beside one)
  carrot: { name: 'Carrot', icon: '🥕', kind: 'food', heal: 8, fill: 8, feed: true, price: 2, text: 'A fuel root, pressed for a little charge. Galemanes and Glimmerhops run well on them.' },
  cabbage: { name: 'Cabbage', icon: '🥬', kind: 'food', heal: 10, fill: 10, feed: true, price: 3, text: 'A firm green fuel plant. Springhorns and Coilfleece run well on it.' },
  lettuce: { name: 'Lettuce', icon: '🥬', kind: 'food', heal: 6, fill: 6, feed: true, price: 2, text: 'Crisp fuel leaves.' },
  turnip: { name: 'Turnip', icon: '🧅', kind: 'food', heal: 9, fill: 9, feed: true, price: 2, text: 'A purple-topped fuel root. Bloomhorns take them too.' },
  potato: { name: 'Potato', icon: '🥔', kind: 'food', heal: 6, fill: 10, feed: true, price: 2, text: 'Slow-burning plant fuel, if plain.' },
  onion: { name: 'Onion', icon: '🧅', kind: 'food', heal: 4, fill: 4, price: 1, text: 'Weak fuel on its own.' },
  pumpkin: { name: 'Pumpkin', icon: '🟠', kind: 'food', heal: 20, fill: 22, feed: true, price: 6, text: 'Big and orange. Fuel for a whole farmyard.' },
  hay: { name: 'Hay', icon: '🌾', kind: 'material', feed: true, price: 1, text: 'Dried grass, burnt as fuel by Galemanes, Bloomhorns, Coilfleece and Springhorns.' },
  grain: { name: 'Grain', icon: '🌾', kind: 'material', feed: true, price: 1, text: 'A handful of wheat. Sparkplumes, Reedgliders and Fanplumes run on it.' },
  // cells sold in the Shop for horses, donkeys, camels and farm animals (mountFill: how much one charges a
  // run-down mount, out of 100; fuel without it gives 35. A treat counts twice when taming a wild one)
  oats: { name: 'Mount Cell', icon: '🔋', kind: 'material', feed: true, mountFill: 50, price: 2, text: 'A cell made for mounts. A Galemane, Packling or Dunestrider is half charged on one. Sparkplumes take them too.' },
  sugar_cube: { name: 'Spark Cube', icon: '🧊', kind: 'food', heal: 3, fill: 2, feed: true, treat: true, mountFill: 15, price: 4, text: 'A little cube of bright charge. Galemanes go soft for it: a wild Galemane or Dunestrider being tamed counts one as two.' },
  feed_sack: { name: 'Mount Battery', icon: '🔋', kind: 'material', feed: true, mountFill: 100, price: 10, text: 'A big battery for mounts. One charges a run-down Galemane, Packling or Dunestrider right up.' },
  // growing your own (see data/crops.mjs): a packet plants one bed
  seed_carrot: { name: 'Carrot Seeds', icon: '🌱', kind: 'seed', crop: 'carrot', price: 3, text: 'Plant a bed of carrots. Ripe in about 8 minutes.' },
  seed_cabbage: { name: 'Cabbage Seeds', icon: '🌱', kind: 'seed', crop: 'cabbage', price: 4, text: 'Plant a bed of cabbages. Ripe in about 15 minutes.' },
  seed_lettuce: { name: 'Lettuce Seeds', icon: '🌱', kind: 'seed', crop: 'lettuce', price: 2, text: 'Plant a bed of lettuce. Ripe in about 6 minutes.' },
  seed_turnip: { name: 'Turnip Seeds', icon: '🌱', kind: 'seed', crop: 'turnip', price: 3, text: 'Plant a bed of turnips. Ripe in about 10 minutes.' },
  seed_potato: { name: 'Seed Potatoes', icon: '🌱', kind: 'seed', crop: 'potato', price: 4, text: 'Plant a bed of potatoes. Ripe in about 15 minutes.' },
  seed_onion: { name: 'Onion Sets', icon: '🌱', kind: 'seed', crop: 'onion', price: 2, text: 'Plant a bed of onions. Ripe in about 12 minutes.' },
  seed_pumpkin: { name: 'Pumpkin Seeds', icon: '🌱', kind: 'seed', crop: 'pumpkin', price: 6, text: 'Plant a bed of pumpkins. Slow, about 30 minutes, but big.' },
  seed_wheat: { name: 'Seed Wheat', icon: '🌱', kind: 'seed', crop: 'wheat', price: 3, text: 'Plant a bed of wheat for grain and hay. Ripe in about 20 minutes.' },
  shovel: { name: 'Shovel', icon: '🪏', kind: 'material', price: 15, text: 'Digs a test pit anywhere out in the wilds, to look for oil under the ground (from your bag). Even with no oil, the pit tells you which way it lies.' },
  hoe: { name: 'Hoe', icon: '⛏️', kind: 'material', price: 12, text: 'Digs a new bed on your own Farm land ({key:use_farm} where you want it).' },
  watering_can: { name: 'Watering Can', icon: '🪣', kind: 'material', price: 8, text: 'Fill it at a river, lake, well or trough ({key:use_farm}), then water a bed ({key:use_farm}) to make it grow faster.' },
  watering_can_full: { name: 'Watering Can (full)', icon: '🪣', kind: 'material', price: 8, text: 'Full of water. {key:use_farm} by a growing bed waters it: it grows half as fast again.' },
  // mounts (see data/mounts.mjs): the creature is yours while you keep this
  riding_horse: { name: 'Riding Galemane', icon: '🐾', kind: 'mount', mount: 'horse', price: 600, text: 'A saddled Galemane of your own. Press {key:mount} and it trots over (pick which mount comes in the Pets, mounts & ships window, {key:pets}); the same key beside it gets you on, run to gallop, and the same key again gets you off.' },
  riding_donkey: { name: 'Riding Packling', icon: '🎒', kind: 'mount', mount: 'donkey', price: 200, text: 'Slow but sure-footed, and cheap to keep. Press {key:mount} and it trots over (pick which mount comes in the Pets, mounts & ships window, {key:pets}); the same key beside it gets you on, and again gets you off.' },
  tamed_horse: { name: 'Tamed Wild Galemane', icon: '🐾', kind: 'mount', mount: 'wild_horse', price: 500, text: 'A wild Galemane that came to trust you. The fastest mount there is.' },
  // farm creatures of your own (data/livestock.mjs): let one out on your Farm land
  stock_cow: { name: 'Bloomhorn', icon: '🌸', kind: 'livestock', price: 300, text: 'A Bloomhorn of your own. Stand on your own land set to Farm and let it out (Pets, mounts & ships window, Farm creatures). It makes 2 Coolant every 20 minutes: press the use key beside it.' },
  stock_goat: { name: 'Springhorn', icon: '🌀', kind: 'livestock', price: 120, text: 'A Springhorn of your own. Let it out on your Farm land. It makes Coolant every 15 minutes.' },
  stock_sheep: { name: 'Coilfleece', icon: '🧶', kind: 'livestock', price: 150, text: 'A Coilfleece of your own. Let it out on your Farm land. Shear it for 2 Wire Wool every 30 minutes.' },
  stock_chicken: { name: 'Sparkplume', icon: '⚡', kind: 'livestock', price: 25, text: 'A Sparkplume of your own. Let it out on your Farm land. It makes a Spark Pod every 10 minutes.' },
  stock_turkey: { name: 'Fanplume', icon: '🪶', kind: 'livestock', price: 60, text: 'A Fanplume of your own. Let it out on your Farm land. It makes 2 Spark Pods every 20 minutes.' },
  milk: { name: 'Coolant', icon: '🧴', kind: 'food', heal: 20, fill: 12, price: 4, text: 'Fresh coolant from your own creatures. Restores 20 HP.' },
  egg: { name: 'Spark Pod', icon: '🔘', kind: 'material', raw: 'boiled_egg', price: 2, text: 'A small pod with a faint charge. Charge it over a campfire ({key:use_farm} by the fire).' },
  boiled_egg: { name: 'Charged Spark Pod', icon: '🔆', kind: 'food', heal: 15, fill: 10, price: 4, text: 'A fully charged pod. Restores 15 HP.' },
  wool: { name: 'Wire Wool', icon: '🧶', kind: 'material', price: 6, text: 'Fine wire wool, shorn from your own Coilfleece. Sells at any market.' },
  riding_camel: { name: 'Riding Dunestrider', icon: '🏜️', kind: 'mount', mount: 'camel', price: 450, text: 'A saddled Dunestrider, tireless on sand. Press {key:mount} and it comes (pick which mount comes in the Pets, mounts & ships window, {key:pets}); the same key beside it gets you on, and again gets you off.' },
  tamed_camel: { name: 'Tamed Dunestrider', icon: '🏜️', kind: 'mount', mount: 'camel', price: 400, text: 'A Dunestrider that came to trust you. Tireless in the desert.' },
  // dragons and wyverns you have tamed (see creatures.js: beat one down until it lands, worn out, then use a Dragon Bridle on it)
  tamed_peak_wyvern: { name: 'Tamed Peak Wyvern', icon: '🪽', kind: 'mount', mount: 'peak_wyvern', price: 30000, text: 'A grey wyvern of the Stonecrown peaks that you beat and tamed. It flies.' },
  tamed_frost_wyvern: { name: 'Tamed Frost Wyvern', icon: '🪽', kind: 'mount', mount: 'frost_wyvern', price: 34000, text: 'An ice-blue wyvern of Frostreach that you beat and tamed. It flies and breathes frost.' },
  tamed_fire_wyvern: { name: 'Tamed Fire Wyvern', icon: '🪽', kind: 'mount', mount: 'fire_wyvern', price: 36000, text: 'A wyvern of the Dragon Peaks that you beat and tamed. It flies and breathes fire.' },
  tamed_storm_dragon: { name: 'Tamed Storm Dragon', icon: '🪽', kind: 'mount', mount: 'storm_dragon', price: 90000, text: 'The Storm Dragon of the Stonecrown Highlands, beaten and tamed. It flies faster than any other.' },
  tamed_frost_dragon: { name: 'Tamed Frost Dragon', icon: '🪽', kind: 'mount', mount: 'frost_dragon', price: 90000, text: 'The Frost Dragon of Frostreach, beaten and tamed. It flies and breathes frost.' },
  tamed_fire_dragon: { name: 'Tamed Fire Dragon', icon: '🪽', kind: 'mount', mount: 'fire_dragon', price: 95000, text: 'A Fire Dragon of the volcanoes, beaten and tamed. It flies and breathes fire.' },
  // bag upgrades: used up as you buy them, each gives your bag more slots for good (see BAG_SLOTS)
  bag_pouch: { name: 'Extra Pouch', icon: '👝', kind: 'upgrade', bagSlots: 5, price: 1500, text: 'A stout leather pouch stitched onto your bag: 5 more slots for good. Always in the Shop.' },
  bag_pack: { name: "Traveller's Pack", icon: '🎒', kind: 'upgrade', bagSlots: 10, price: 2000, text: "A big pack with many pockets: 10 more slots for good. Only now and then in the Shop (about one time in ten), so buy it when you see it." },
  // boats (rules and sizes in boats.mjs): each is yours while its item is in your bag. A Harbour Master launches it
  boat_rowboat: { name: 'Rowboat', icon: '🛶', kind: 'boat', boat: 'rowboat', price: 250, text: 'A small open boat with two oars, for rivers, lakes and the coast. Ask any Harbour Master to put it in the water; the Open key beside it gets you in.' },
  boat_sailboat: { name: 'Sailboat', icon: '⛵', kind: 'boat', boat: 'sailboat', price: 2200, text: 'One mast, one sail and a tiller: the smallest boat that can cross the sea. Ask any Harbour Master to launch it.' },
  boat_cog: { name: 'Merchant Cog', icon: '🚢', kind: 'boat', boat: 'cog', price: 14000, text: 'A broad trading ship with a great square sail. Ask any Harbour Master to launch it.' },
  boat_galleon: { name: 'Great Galleon', icon: '⛴️', kind: 'boat', boat: 'galleon', price: 70000, text: 'Three masts and a high stern: the greatest ship on the sea. Ask any Harbour Master to launch it.' },
  boat_pearl: { name: 'Pearl Yacht', icon: '🛥️', kind: 'boat', boat: 'pearl', price: 250000, text: 'A 32-metre motor yacht on three decks: salon with a prayer corner, dining room, halal galley, four cabins. Ask any Harbour Master to launch her.' },
  boat_sapphire: { name: 'Sapphire Superyacht', icon: '🛳️', kind: 'boat', boat: 'sapphire', price: 800000, text: 'A 55-metre superyacht on four decks, with a prayer room, majlis, library, gym and a dragon pad on the bow. Ask any Harbour Master to launch her.' },
  boat_sovereign: { name: 'Sovereign Gigayacht', icon: '🚢', kind: 'boat', boat: 'sovereign', price: 2000000, text: 'An 80-metre gigayacht on five decks: prayer hall, banquet hall, family and guest wings, two dragon pads. The fastest ship on the sea. Ask any Harbour Master to launch her.' },
  sailcloth: { name: 'Sailcloth', icon: '🧵', kind: 'material', price: 80, text: 'A bolt of heavy canvas. A Shipwright needs it to build you a boat with sails (he sells it too).' },
  phoenix_feather: { name: 'Emberwing Feather', icon: '🪶', kind: 'material', price: 1500, text: 'A feather of gold fire. Used within 15 seconds of a death, it brings back your fallen pet or a fallen player beside you (press {key:use_animal} next to them), or a monster or creature that has just fallen (Use, here in your bag). It burns away as it works.' },
  dragon_bridle: { name: 'Dragon Bridle', icon: '🪢', kind: 'material', price: 12000, text: 'Chains and dragonhide straps. Beat a dragon or wyvern until it lands, worn out, then press {key:use_animal} beside it to tame it (the bridle is used up, whether it works or not). Every drained cell it has taken from you helps the bridle hold.' },
  // clothes: worn for looks, not protection (a little DEF at most)
  linen_shirt: { name: 'Linen Shirt', icon: '👕', kind: 'armour', slot: 'body', rank: 0, def: 1, fashion: true, price: 35, look: { color: '#e8e0cc' }, text: 'Light, clean linen.' },
  embroidered_tunic: { name: 'Embroidered Tunic', icon: '👘', kind: 'armour', slot: 'body', rank: 1, def: 1, fashion: true, price: 120, look: { color: '#7a2a3a' }, text: 'Gold thread at the collar and cuffs.' },
  silk_robe: { name: 'Silk Robe', icon: '🥻', kind: 'armour', slot: 'body', rank: 2, def: 1, fashion: true, price: 380, look: { color: '#2a4a8a', robe: true }, text: 'Long, flowing and very fine.' },
  wide_trousers: { name: 'Wide Trousers', icon: '👖', kind: 'armour', slot: 'legs', rank: 0, def: 1, fashion: true, price: 30, look: { color: '#4a4038' }, text: 'Loose and comfortable.' },
  felt_hat: { name: 'Felt Hat', icon: '🎩', kind: 'armour', slot: 'head', rank: 0, def: 0, fashion: true, price: 25, look: { color: '#5a3a2a', hat: true }, text: 'A soft felt hat.' },
  turban: { name: 'Turban', icon: '🧣', kind: 'armour', slot: 'head', rank: 1, def: 0, fashion: true, price: 60, look: { color: '#f0ece0' }, text: 'Neatly wound white cloth.' },
  sandals: { name: 'Sandals', icon: '🩴', kind: 'armour', slot: 'feet', rank: 0, def: 0, fashion: true, price: 15, look: { color: '#8a6a4a' }, text: 'For warm days in the city.' },
  riding_boots: { name: 'Riding Boots', icon: '👢', kind: 'armour', slot: 'feet', rank: 1, def: 1, fashion: true, price: 90, look: { color: '#2a1e16' }, text: 'Tall, polished leather.' },
  // weapons
  // forged only: blacksmiths make these, no shop sells them. `model` borrows another weapon's shape.
  copper_sword: { name: 'Copper Sword', icon: '🗡️', kind: 'weapon', type: 'sword', model: 'iron_sword', metal: 'copper', ore: 'copper_ore', power: 3, speed: 0.55, chop: 0.8, rank: 0, price: 18, forged: true, text: 'Soft copper, beaten into a blade. It bends, but it cuts.' },
  copper_dagger: { name: 'Copper Dagger', icon: '🔪', kind: 'weapon', type: 'dagger', model: 'iron_dagger', metal: 'copper', ore: 'copper_ore', power: 2, speed: 0.36, chop: 0.4, rank: 0, price: 14, forged: true, text: 'A little copper knife. Quick, if not deadly.' },
  copper_hatchet: { name: 'Copper Hatchet', icon: '🪓', kind: 'weapon', type: 'axe', model: 'hand_axe', metal: 'copper', ore: 'copper_ore', power: 3, speed: 0.65, chop: 2, rank: 0, price: 20, forged: true, text: 'A copper head on an ash handle. Good for firewood.' },
  copper_cap: { name: 'Copper Cap', icon: '⛑️', kind: 'armour', slot: 'head', rank: 0, def: 1, ore: 'copper_ore', price: 14, forged: true, look: { color: '#c0703a', metal: true }, text: 'A thin copper bowl with a leather lining.' },
  copper_buckler: { name: 'Copper Buckler', icon: '🛡️', kind: 'armour', slot: 'shield', rank: 0, def: 2, ore: 'copper_ore', price: 20, forged: true, look: { color: '#c0703a', metal: true }, text: 'A small round shield of hammered copper.' },
  crude_dagger: { name: 'Crude Dagger', icon: '🔪', kind: 'weapon', type: 'dagger', model: 'iron_dagger', power: 5, speed: 0.38, chop: 0.5, rank: 0, price: 30, forged: true, text: 'A sharpened iron spike with a leather grip.' },
  copper_spear: { name: 'Copper Spear', icon: '🔱', kind: 'weapon', type: 'spear', model: 'iron_spear', metal: 'copper', ore: 'copper_ore', power: 6, speed: 0.6, chop: 0.5, rank: 0, price: 45, forged: true, text: 'A copper point on a straight pole.' },
  willow_staff: { name: 'Willow Staff', icon: '🪵', kind: 'weapon', type: 'staff', power: 6, speed: 0.6, chop: 0.6, magic: true, rank: 0, price: 50, forged: true, text: 'A bent willow rod bound with copper wire.' },
  hide_vest: { name: 'Hide Vest', icon: '🦺', kind: 'armour', slot: 'body', rank: 0, def: 4, price: 40, forged: true, look: { color: '#7a5a3a' }, text: 'Tanned hide, stitched tight.' },
  bronze_sword: { name: 'Bronze Sword', icon: '🗡️', kind: 'weapon', type: 'sword', model: 'iron_sword', power: 8, speed: 0.55, chop: 1, rank: 1, price: 70, forged: true, text: 'A smith\'s first good blade.' },
  stone_maul: { name: 'Stone Maul', icon: '🔨', kind: 'weapon', type: 'mace', model: 'iron_mace', power: 10, speed: 0.8, chop: 1.4, rank: 1, price: 80, forged: true, text: 'An iron-bound stone on a thick haft.' },
  hunting_spear: { name: 'Hunting Spear', icon: '🔱', kind: 'weapon', type: 'spear', model: 'iron_spear', power: 8, speed: 0.6, chop: 0.6, rank: 1, price: 75, forged: true, text: 'Light, with a barbed iron head.' },
  bronze_helm: { name: 'Bronze Helm', icon: '⛑️', kind: 'armour', slot: 'head', rank: 1, def: 4, price: 70, forged: true, look: { color: '#b07a3a', metal: true }, text: 'Hammered bronze.' },
  bronze_cuirass: { name: 'Bronze Cuirass', icon: '🦺', kind: 'armour', slot: 'body', rank: 1, def: 8, price: 130, forged: true, look: { color: '#b07a3a', metal: true }, text: 'A bronze chest plate.' },
  tempered_sword: { name: 'Tempered Sword', icon: '🗡️', kind: 'weapon', type: 'sword', model: 'iron_sword', power: 14, speed: 0.52, chop: 1, rank: 2, price: 300, forged: true, text: 'Iron folded and quenched until it rings.' },
  iron_waraxe: { name: 'Iron War Axe', icon: '🪓', kind: 'weapon', type: 'axe', model: 'war_axe', power: 16, speed: 0.7, chop: 2.5, rank: 2, price: 340, forged: true, text: 'A broad iron head that bites deep.' },
  iron_cuirass: { name: 'Iron Cuirass', icon: '🦺', kind: 'armour', slot: 'body', rank: 2, def: 15, price: 420, forged: true, look: { color: '#7d838c', metal: true }, text: 'Riveted iron plates.' },
  runed_sword: { name: 'Circuit Steel Sword', icon: '⚔️', kind: 'weapon', type: 'sword', model: 'steel_sword', power: 27, speed: 0.5, chop: 1, rank: 4, effect: { id: 'bleed', chance: 0.25 }, price: 1300, forged: true, text: 'Steel etched with sharpening circuits.' },
  steel_warhammer: { name: 'Steel Warhammer', icon: '🔨', kind: 'weapon', type: 'mace', model: 'iron_mace', power: 31, speed: 0.8, chop: 1.8, rank: 4, effect: { id: 'frost', chance: 0.15 }, price: 1400, forged: true, text: 'Heavy enough to stagger a boghulk.' },
  runed_plate: { name: 'Circuit Plate', icon: '🦺', kind: 'armour', slot: 'body', rank: 4, def: 28, mdef: 6, price: 1800, forged: true, look: { color: '#a9b4c4', metal: true }, text: 'Steel plate with warding circuits.' },
  runeblade: { name: 'Circuit Blade', icon: '⚔️', kind: 'weapon', type: 'sword', model: 'knight_blade', power: 46, speed: 0.48, chop: 1.1, rank: 6, effect: { id: 'drain', chance: 1 }, price: 5200, forged: true, text: 'Its circuits drink a little life with every cut.' },
  titan_axe: { name: 'Colossus Axe', icon: '🪓', kind: 'weapon', type: 'axe', model: 'war_axe', power: 54, speed: 0.75, chop: 4, rank: 6, effect: { id: 'bleed', chance: 0.3 }, price: 6000, forged: true, text: 'Made for giants; a strong arm can swing it.' },
  runic_aegis: { name: 'Runic Aegis', icon: '🛡️', kind: 'armour', slot: 'shield', rank: 6, def: 30, mdef: 12, price: 5500, forged: true, look: { color: '#8fa8d8', metal: true }, text: 'A shield that hums when element arts come near.' },
  diamond_edge: { name: 'Diamond Edge', icon: '⚔️', kind: 'weapon', type: 'sword', model: 'knight_blade', metal: 'diamond', ore: 'diamond', power: 50, speed: 0.47, chop: 1.2, rank: 6, effect: { id: 'bleed', chance: 0.35 }, price: 6500, forged: true, text: 'Steel with a cutting edge of set diamonds. It never dulls.' },
  orichalcum_blade: { name: 'Orichalcum Blade', icon: '⚔️', kind: 'weapon', type: 'sword', model: 'knight_blade', metal: 'orichalcum', ore: 'orichalcum', power: 84, speed: 0.45, chop: 1.3, rank: 9, effect: { id: 'burn', chance: 0.4 }, price: 26000, forged: true, text: 'Red-gold and feather-light. It glows like a coal when it bites.' },
  orichalcum_plate: { name: 'Orichalcum Plate', icon: '🦺', kind: 'armour', slot: 'body', rank: 9, def: 64, mdef: 24, ore: 'orichalcum', price: 27000, forged: true, look: { color: '#d9773a', metal: true }, text: 'Armour of the legendary red-gold metal: light as leather, harder than any steel.' },
  sunforged_glaive: { name: 'Sunforged Glaive', icon: '🔱', kind: 'weapon', type: 'spear', model: 'steel_glaive', power: 78, speed: 0.62, chop: 1.4, rank: 8, effect: { id: 'burn', chance: 0.4 }, price: 22000, forged: true, text: 'Forged in dragon fire; the blade never cools.' },
  dragonscale_plate: { name: 'Dragonscale Plate', icon: '🦺', kind: 'armour', slot: 'body', rank: 8, def: 60, mdef: 20, price: 24000, forged: true, look: { color: '#7a2a24', metal: true }, text: 'Scales of an elder dragon set in steel.' },
  dragonscale_helm: { name: 'Dragonscale Helm', icon: '⛑️', kind: 'armour', slot: 'head', rank: 7, def: 34, mdef: 12, price: 15000, forged: true, look: { color: '#7a2a24', metal: true }, text: 'Horned, and hot to the touch.' },
  // bows: they shoot from far away, but each shot uses an Arrow
  hunting_bow: { name: 'Hunting Bow', icon: '🏹', kind: 'weapon', type: 'bow', power: 4, speed: 0.9, chop: 0.3, rank: 0, price: 35, text: 'A simple bow of bent ash. Shoots an Arrow up to 30 m.' },
  longbow: { name: 'Longbow', icon: '🏹', kind: 'weapon', type: 'bow', model: 'longbow', power: 9, speed: 1.0, chop: 0.3, rank: 1, price: 110, text: 'Taller than its archer. Slow to draw, but it shoots far.' },
  composite_bow: { name: 'Composite Bow', icon: '🏹', kind: 'weapon', type: 'bow', model: 'composite_bow', power: 15, speed: 0.85, chop: 0.3, rank: 2, price: 360, text: 'Horn, wood and sinew glued together: short, strong and quick.' },
  elven_bow: { name: 'Elven Warbow', icon: '🏹', kind: 'weapon', type: 'bow', model: 'elven_bow', power: 28, speed: 0.8, chop: 0.3, rank: 4, effect: { id: 'bleed', chance: 0.25 }, price: 1500, text: 'A pale curved bow with silver tips. Its arrows bite deep.' },
  wooden_club: { name: 'Wooden Club', icon: '🏏', kind: 'weapon', type: 'club', power: 4, speed: 0.6, chop: 1.5, rank: 0, price: 20, text: 'A heavy stick. Better than fists.' },
  rusty_sword: { name: 'Rusty Sword', icon: '🗡️', kind: 'weapon', type: 'sword', power: 6, speed: 0.55, chop: 1, rank: 0, price: 40, text: 'Old, but still sharp enough.' },
  hand_axe: { name: 'Hand Axe', icon: '🪓', kind: 'weapon', type: 'axe', power: 8, speed: 0.65, chop: 3, rank: 1, price: 90, text: 'Chops young trees in one or two swings.' },
  iron_dagger: { name: 'Iron Dagger', icon: '🔪', kind: 'weapon', type: 'dagger', power: 7, speed: 0.35, chop: 0.7, rank: 2, price: 75, text: 'Quick, light strikes.' },
  oak_staff: { name: 'Oak Staff', icon: '🪵', kind: 'weapon', type: 'staff', power: 8, speed: 0.6, chop: 0.8, magic: true, rank: 2, price: 90, text: 'Channels element power: uses EATK.' },
  iron_sword: { name: 'Iron Sword', icon: '⚔️', kind: 'weapon', type: 'sword', power: 11, speed: 0.55, chop: 1, rank: 2, price: 160, text: 'A soldier\'s blade.' },
  iron_mace: { name: 'Iron Mace', icon: '🔨', kind: 'weapon', type: 'mace', power: 14, speed: 0.75, chop: 1.6, rank: 2, price: 260, text: 'Slow, crushing blows.' },
  steel_sword: { name: 'Steel Sword', icon: '⚔️', kind: 'weapon', type: 'sword', power: 19, speed: 0.5, chop: 1, rank: 3, effect: { id: 'bleed', chance: 0.2 }, price: 650, text: 'Well balanced steel.' },
  war_axe: { name: 'War Axe', icon: '🪓', kind: 'weapon', type: 'axe', power: 24, speed: 0.7, chop: 4, rank: 3, effect: { id: 'bleed', chance: 0.25 }, price: 950, text: 'Fells trees and foes alike.' },
  crystal_staff: { name: 'Crystal Staff', icon: '💠', kind: 'weapon', type: 'staff', power: 26, speed: 0.6, chop: 0.8, magic: true, rank: 5, effect: { id: 'frost', chance: 0.3 }, price: 1800, text: 'A staff topped with a singing crystal.' },
  knight_blade: { name: 'Knight\'s Blade', icon: '⚔️', kind: 'weapon', type: 'sword', power: 32, speed: 0.5, chop: 1, rank: 5, effect: { id: 'drain', chance: 1 }, price: 2200, text: 'Forged for the realm\'s knights.' },
  iron_spear: { name: 'Iron Spear', icon: '🔱', kind: 'weapon', type: 'spear', power: 10, speed: 0.6, chop: 0.6, rank: 2, price: 140, text: 'A long ash shaft with an iron head. Keeps foes at a distance.' },
  steel_glaive: { name: 'Steel Glaive', icon: '🔱', kind: 'weapon', type: 'spear', power: 22, speed: 0.65, chop: 1, rank: 4, effect: { id: 'bleed', chance: 0.2 }, price: 1000, text: 'A curved blade on a long pole: the longest, widest reach in the shop.' },
  dragonbone_sword: { name: 'Dragonbone Sword', icon: '🗡️', kind: 'weapon', type: 'sword', power: 60, speed: 0.5, chop: 1.2, rank: 7, effect: { id: 'burn', chance: 0.35 }, price: 15000, text: 'Carved from an ancient dragon\'s bone.' },
  // Workshop pieces: only a Blacksmith at their own anvil can forge these (see FORGE_WORKSHOP), and
  // merging two pieces of the same sub-category can make them too (see merges.mjs).
  woodsman_hatchet: { name: 'Woodsman\'s Hatchet', icon: '🪓', kind: 'weapon', type: 'axe', model: 'hand_axe', power: 5, speed: 0.65, chop: 2.5, rank: 0, price: 35, workshop: true, text: 'A small axe for kindling and young trees.' },
  bearded_axe: { name: 'Bearded Axe', icon: '🪓', kind: 'weapon', type: 'axe', model: 'war_axe', power: 34, speed: 0.7, chop: 3.5, rank: 4, effect: { id: 'bleed', chance: 0.25 }, price: 1400, workshop: true, text: 'Its long lower edge hooks shields aside.' },
  dragonbite_axe: { name: 'Dragonbite Axe', icon: '🪓', kind: 'weapon', type: 'axe', model: 'war_axe', power: 82, speed: 0.75, chop: 4.5, rank: 8, effect: { id: 'burn', chance: 0.35 }, price: 22000, workshop: true, text: 'Its edge stays hot long after the forge.' },
  emberfang: { name: 'Emberfang', icon: '🗡️', kind: 'weapon', type: 'sword', model: 'dragonbone_sword', power: 70, speed: 0.5, chop: 1.2, rank: 8, effect: { id: 'burn', chance: 0.45 }, price: 20000, workshop: true, text: 'A blade quenched in dragon fire.' },
  winged_spear: { name: 'Winged Spear', icon: '🔱', kind: 'weapon', type: 'spear', model: 'steel_glaive', power: 44, speed: 0.62, chop: 1.2, rank: 6, effect: { id: 'bleed', chance: 0.3 }, price: 4500, workshop: true, text: 'Steel wings below the point stop a foe from closing in.' },
  bronze_dirk: { name: 'Bronze Dirk', icon: '🔪', kind: 'weapon', type: 'dagger', model: 'iron_dagger', power: 6, speed: 0.36, chop: 0.6, rank: 1, price: 50, workshop: true, text: 'A short bronze blade.' },
  steel_stiletto: { name: 'Steel Stiletto', icon: '🔪', kind: 'weapon', type: 'dagger', model: 'iron_dagger', power: 16, speed: 0.33, chop: 0.6, rank: 3, effect: { id: 'poison', chance: 0.25 }, price: 800, workshop: true, text: 'Thin enough to find any gap in armour.' },
  venom_fang: { name: 'Venom Fang', icon: '🔪', kind: 'weapon', type: 'dagger', model: 'iron_dagger', power: 30, speed: 0.32, chop: 0.6, rank: 5, effect: { id: 'poison', chance: 0.4 }, price: 3500, workshop: true, text: 'A hollow blade that carries poison.' },
  shadow_kris: { name: 'Shadow Kris', icon: '🔪', kind: 'weapon', type: 'dagger', model: 'iron_dagger', power: 52, speed: 0.3, chop: 0.6, rank: 7, effect: { id: 'drain', chance: 1 }, price: 16000, workshop: true, text: 'A wavy dark blade that drinks from every cut.' },
  knotted_club: { name: 'Knotted Club', icon: '🏏', kind: 'weapon', type: 'club', model: 'wooden_club', power: 7, speed: 0.62, chop: 1.5, rank: 1, price: 45, workshop: true, text: 'Hard oak with knots left on for weight.' },
  studded_club: { name: 'Studded Club', icon: '🏏', kind: 'weapon', type: 'club', model: 'wooden_club', power: 12, speed: 0.64, chop: 1.6, rank: 2, price: 200, workshop: true, text: 'Iron studs hammered into the head.' },
  spiked_cudgel: { name: 'Spiked Cudgel', icon: '🏏', kind: 'weapon', type: 'club', model: 'wooden_club', power: 22, speed: 0.66, chop: 1.7, rank: 3, effect: { id: 'frost', chance: 0.15 }, price: 800, workshop: true, text: 'Steel spikes through a heavy head.' },
  ogre_club: { name: 'Cragmaul Club', icon: '🏏', kind: 'weapon', type: 'club', model: 'wooden_club', power: 42, speed: 0.7, chop: 2, rank: 6, effect: { id: 'frost', chance: 0.25 }, price: 4000, workshop: true, text: 'Big enough for a cragmaul, bound in iron.' },
  earthshaker: { name: 'Earthshaker', icon: '🏏', kind: 'weapon', type: 'club', model: 'wooden_club', power: 68, speed: 0.72, chop: 2.2, rank: 7, effect: { id: 'frost', chance: 0.35 }, price: 18000, workshop: true, text: 'The ground shakes where it lands.' },
  flanged_mace: { name: 'Flanged Mace', icon: '🔨', kind: 'weapon', type: 'mace', model: 'iron_mace', power: 45, speed: 0.76, chop: 1.8, rank: 6, effect: { id: 'frost', chance: 0.2 }, price: 5000, workshop: true, text: 'Steel flanges that crack plate.' },
  dawn_hammer: { name: 'Dawn Hammer', icon: '🔨', kind: 'weapon', type: 'mace', model: 'iron_mace', power: 74, speed: 0.78, chop: 2, rank: 8, effect: { id: 'burn', chance: 0.35 }, price: 21000, workshop: true, text: 'Its head glows like the rising sun.' },
  ash_staff: { name: 'Ash Staff', icon: '🪵', kind: 'weapon', type: 'staff', model: 'oak_staff', power: 7, speed: 0.6, chop: 0.7, magic: true, rank: 1, price: 70, workshop: true, text: 'Straight ash wood. Channels element power: uses EATK.' },
  runed_staff: { name: 'Circuit Staff', icon: '🪵', kind: 'weapon', type: 'staff', model: 'oak_staff', power: 16, speed: 0.6, chop: 0.8, magic: true, rank: 3, effect: { id: 'burn', chance: 0.2 }, price: 900, workshop: true, text: 'Circuits burned down its length. Uses EATK.' },
  starwood_staff: { name: 'Starwood Staff', icon: '💠', kind: 'weapon', type: 'staff', model: 'crystal_staff', power: 46, speed: 0.6, chop: 0.8, magic: true, rank: 8, effect: { id: 'drain', chance: 0.35 }, price: 20000, workshop: true, text: 'Wood from a tree struck by a falling star. Uses EATK.' },
  studded_leggings: { name: 'Studded Leggings', icon: '👖', kind: 'armour', slot: 'legs', rank: 1, def: 5, price: 110, workshop: true, look: { color: '#5e4430' }, text: 'Leather with iron studs.' },
  knight_greaves: { name: 'Knight\'s Greaves', icon: '👖', kind: 'armour', slot: 'legs', rank: 5, def: 24, mdef: 5, price: 2400, workshop: true, look: { color: '#d9c27a', metal: true }, text: 'Gold-trimmed leg plates.' },
  dragonscale_greaves: { name: 'Dragonscale Greaves', icon: '👖', kind: 'armour', slot: 'legs', rank: 7, def: 42, mdef: 14, price: 17000, workshop: true, look: { color: '#7a2a24', metal: true }, text: 'Dragon scales over steel.' },
  studded_boots: { name: 'Studded Boots', icon: '🥾', kind: 'armour', slot: 'feet', rank: 1, def: 3, price: 70, workshop: true, look: { color: '#4a3020' }, text: 'Boots with iron toe caps.' },
  knight_sabatons: { name: 'Knight\'s Sabatons', icon: '🥾', kind: 'armour', slot: 'feet', rank: 5, def: 14, mdef: 4, price: 1500, workshop: true, look: { color: '#d9c27a', metal: true }, text: 'Jointed steel shoes, trimmed in gold.' },
  dragonscale_boots: { name: 'Dragonscale Boots', icon: '🥾', kind: 'armour', slot: 'feet', rank: 7, def: 26, mdef: 10, price: 12000, workshop: true, look: { color: '#7a2a24', metal: true }, text: 'Light, and they never burn.' },
  buckler: { name: 'Buckler', icon: '🛡️', kind: 'armour', slot: 'shield', rank: 1, def: 6, price: 110, workshop: true, look: { color: '#8a6a4a' }, text: 'A small round shield for the fist.' },
  dragonscale_shield: { name: 'Dragonscale Shield', icon: '🛡️', kind: 'armour', slot: 'shield', rank: 8, def: 46, mdef: 16, price: 20000, workshop: true, look: { color: '#7a2a24', metal: true }, text: 'One great scale, rimmed in dragonite.' },
};
// ITEMS is the catalogue above, plus every piece a smith has made to order: those are not listed
// (so no shop, filter or codex shows them) but are looked up by their id, which says what was asked
// for: the design, the rank and the level (see made, further down).
export const ITEMS = new Proxy(CATALOGUE, {
  get: (all, id) => all[id] ?? (typeof id === 'string' && id.includes('~') ? made(id) : undefined),
  has: (all, id) => id in all || (typeof id === 'string' && id.includes('~') && !!made(id)),
});
// Dragon and wyvern eggs, and the hatchlings that come out of them (see data/eggs.mjs)
Object.assign(ITEMS, EGG_ITEMS);
// Heart Gems: what every beaten creature leaves (see data/gems.mjs)
Object.assign(ITEMS, GEM_ITEMS, BOTTLE_ITEMS);
// The Artifacts: one of each in the whole world, won from their guardians (see data/artifacts.mjs)
Object.assign(ITEMS, ARTIFACT_ITEMS);
// gear and gadgets (data/gadgets.mjs): hover jets, fighting drones, scanners, repair kits, the Recall Beacon, the Core Reboot
Object.assign(ITEMS, GADGET_ITEMS);
// Skill Stones: each holds one skill. Set into a Refined or better piece of gear, it lets whoever
// wears that piece use the skill. They drop from monsters at random and can be taken out again.
for (const [id, sk] of Object.entries(SKILLS)) {
  if (sk.secret || sk.mastery) continue; // (a hidden class's own skill, or a master's technique, is never held in a stone)
  ITEMS[`stone_${id}`] = { name: `${sk.name} Stone`, icon: '💠', kind: 'stone', skill: id, price: 300 + sk.sp * 30, text: `Holds the skill ${sk.name}: ${sk.text} How to use it: open a Refined or better weapon or armour piece in your Bag, press Set in beside this stone, then put ${sk.name} on a key in the Skills window. It works while you wear that piece, and once set in it stays: Take out gives the stone back for a fee (more for better gear and higher-ranked skills).` };
}
// Monster gear, sold only to monster players at the Dark Market: made for claws, tusks, tails and
// hides. It is cut to fit the monster form, and when its wearer takes humanoid form it reshapes to fit
// (`human` is what it becomes). It merges only with other monster gear.
// Trophies: a hunted animal's frame kept with a Trophy Kit (E beside the wreck, then Trophy). Three ways:
// the head, the head with its paws (or hooves, or feet), or the full body. Each is furniture to
// keep in a home, and sells for more the bigger, fiercer and rarer the animal was.
export const TAXIDERMY = {
  head: { kits: 1, mult: 1, name: (a) => `Mounted ${a.name} Head`, about: 'the head, mounted on a wooden plaque' },
  paws: { kits: 2, mult: 1.7, name: (a) => `${a.name} Head and ${limbWord(a, true)}`, about: (a) => `the head and the ${limbWord(a)}, mounted together` },
  full: { kits: 3, mult: 3.2, name: (a) => `Mounted ${a.name}`, about: 'the whole frame, standing on a stand' },
};
// what the hands of an animal are called: paws for hunters and rabbits, feet for birds, hooves for the rest
export function limbWord(a, cap = false) {
  const w = a.shape === 'bird' ? 'feet' : (a.shape === 'hopper' || a.temper === 'fierce' || a.fang) ? 'paws' : 'hooves';
  return cap ? w[0].toUpperCase() + w.slice(1) : w;
}
export const trophyId = (how, animalId) => `trophy_${how}_${animalId}`;
for (const [id, a] of Object.entries(ANIMALS)) {
  if ((a.where || []).includes('farm') && a.where.length === 1) continue; // farm animals are not hunted
  const base = Math.round((8 + a.len * a.tall * 20) * (a.temper === 'fierce' ? 2 : 1) * (a.rare ? 3 : 1));
  for (const [how, t] of Object.entries(TAXIDERMY)) {
    const about = typeof t.about === 'function' ? t.about(a) : t.about;
    ITEMS[trophyId(how, id)] = { name: t.name(a), icon: '🏆', kind: 'furniture', trophy: how, animal: id, price: Math.round(base * t.mult),
      text: `A ${a.name} Construct kept as a trophy: ${about}. Something to show off in a home, or to sell.` };
  }
}

Object.assign(ITEMS, {
  bone_club: { name: 'Bone Club', human: 'Bone-Studded Club', icon: '🦴', kind: 'weapon', type: 'club', model: 'wooden_club', power: 5, speed: 0.6, chop: 1.5, rank: 0, price: 20, beast: true, text: 'A thighbone as long as an arm.' },
  fang_knife: { name: 'Fang Knife', human: 'Fang Dirk', icon: '💥', kind: 'weapon', type: 'dagger', model: 'iron_dagger', power: 6, speed: 0.35, chop: 0.6, rank: 0, price: 40, beast: true, text: 'A great fang bound to a grip.' },
  claw_hatchet: { name: 'Claw Hatchet', human: 'Hooked Hatchet', icon: '🪓', kind: 'weapon', type: 'axe', model: 'hand_axe', power: 8, speed: 0.65, chop: 3, rank: 1, price: 90, beast: true, text: 'A claw on a haft. It chops wood too.' },
  sinew_bow: { name: 'Sinew Bow', human: 'Hunter\'s Sinew Bow', icon: '🏹', kind: 'weapon', type: 'bow', model: 'sinew_bow', power: 5, speed: 0.9, chop: 0.3, rank: 0, price: 40, beast: true, text: 'Bent bone strung with beast sinew. Shoots Arrows.' },
  horn_warbow: { name: 'Horn Warbow', human: 'Horned Warbow', icon: '🏹', kind: 'weapon', type: 'bow', model: 'composite_bow', power: 16, speed: 0.85, chop: 0.3, rank: 2, price: 380, beast: true, text: 'Two great horns bound at the grip. Shoots Arrows far.' },
  tusk_spear: { name: 'Tusk Spear', human: 'Tusk-Headed Spear', icon: '🔱', kind: 'weapon', type: 'spear', model: 'iron_spear', power: 10, speed: 0.6, chop: 0.6, rank: 2, price: 140, beast: true, text: 'A boar tusk on a long shaft.' },
  shaman_totem: { name: 'Elder Staff', human: 'Carved Staff', icon: '🪵', kind: 'weapon', type: 'staff', model: 'oak_staff', power: 8, speed: 0.6, chop: 0.8, magic: true, rank: 2, price: 90, beast: true, text: 'Feathers, bones and old element craft. Uses EATK.' },
  crude_cleaver: { name: 'Crude Cleaver', human: 'Heavy Cleaver', icon: '🗡️', kind: 'weapon', type: 'sword', model: 'iron_sword', power: 11, speed: 0.55, chop: 1, rank: 2, price: 160, beast: true, text: 'More slab than sword, and it does the job.' },
  skull_maul: { name: 'Granite Maul', human: 'Granite Maul', icon: '🔨', kind: 'weapon', type: 'mace', model: 'iron_mace', power: 14, speed: 0.75, chop: 1.6, rank: 2, price: 260, beast: true, text: 'A block of dark granite bound with iron, on a stout pole.' },
  serrated_fang: { name: 'Serrated Fang', human: 'Sawtooth Blade', icon: '⚔️', kind: 'weapon', type: 'sword', model: 'steel_sword', power: 19, speed: 0.5, chop: 1, rank: 3, effect: { id: 'bleed', chance: 0.25 }, price: 650, beast: true, text: 'Teeth along the whole edge.' },
  troll_cleaver: { name: 'Boghulk Cleaver', human: 'War Cleaver', icon: '🪓', kind: 'weapon', type: 'axe', model: 'war_axe', power: 24, speed: 0.7, chop: 4, rank: 3, effect: { id: 'bleed', chance: 0.25 }, price: 950, beast: true, text: 'Made for a boghulk\'s grip.' },
  wyrm_glaive: { name: 'Wyrmtooth Glaive', human: 'Wyrmtooth Glaive', icon: '🔱', kind: 'weapon', type: 'spear', model: 'steel_glaive', power: 22, speed: 0.65, chop: 1, rank: 4, effect: { id: 'poison', chance: 0.25 }, price: 1000, beast: true, text: 'A wyrm\'s tooth on a pole; the tip still weeps venom.' },
  spirit_totem: { name: 'Echo Staff', human: 'Echo Staff', icon: '💠', kind: 'weapon', type: 'staff', model: 'crystal_staff', power: 26, speed: 0.6, chop: 0.8, magic: true, rank: 5, effect: { id: 'drain', chance: 0.3 }, price: 1800, beast: true, text: 'The wind in it whispers back. Uses EATK.' },
  warlord_fang: { name: 'Warlord\'s Fang', human: 'Warlord\'s Blade', icon: '⚔️', kind: 'weapon', type: 'sword', model: 'knight_blade', power: 32, speed: 0.5, chop: 1, rank: 5, effect: { id: 'drain', chance: 1 }, price: 2200, beast: true, text: 'Carried by the warlords of the monster races.' },
  hide_cap: { name: 'Hide Hood', human: 'Hide Cap', icon: '🧢', kind: 'armour', rank: 0, slot: 'head', def: 2, price: 25, beast: true, look: { color: '#5a4a32' }, text: 'Rough hide, cut around horns and ears.' },
  hide_wrap: { name: 'Hide Wrap', human: 'Hide Jerkin', icon: '👕', kind: 'armour', rank: 0, slot: 'body', def: 3, price: 30, beast: true, look: { color: '#6a5236' }, text: 'Wrapped around a body of any shape.' },
  foot_wraps: { name: 'Foot Wraps', human: 'Hide Boots', icon: '🥾', kind: 'armour', rank: 0, slot: 'feet', def: 2, price: 25, beast: true, look: { color: '#4a3a26' }, text: 'For claws, hooves and paws.' },
  fur_leggings: { name: 'Fur Leggings', human: 'Fur Trousers', icon: '👖', kind: 'armour', rank: 0, slot: 'legs', def: 3, price: 45, beast: true, look: { color: '#5e4a34' }, text: 'Warm, with a gap for a tail.' },
  bone_shield: { name: 'Bone Shield', human: 'Bone Shield', icon: '🛡️', kind: 'armour', rank: 0, slot: 'shield', def: 4, price: 50, beast: true, look: { color: '#d8ccb0' }, text: 'Ribs lashed into a round.' },
  scale_harness: { name: 'Scale Harness', human: 'Scale Vest', icon: '🦺', kind: 'armour', rank: 1, slot: 'body', def: 6, price: 90, beast: true, look: { color: '#4a6a4a' }, text: 'Scales sewn to straps.' },
  bone_mask: { name: 'Bone Helm', human: 'Bone Helm', icon: '⛑️', kind: 'armour', rank: 2, slot: 'head', def: 6, price: 140, beast: true, look: { color: '#e0d6bc' }, text: 'Plates of old bone riveted into a helm.' },
  shaman_mantle: { name: 'Elder Mantle', human: 'Elder Robe', icon: '🥻', kind: 'armour', rank: 2, slot: 'body', def: 3, mdef: 10, price: 200, beast: true, look: { color: '#4a2a4a', robe: true }, text: 'Feathers and plates against element power.' },
  scale_mail: { name: 'Scale Mail', human: 'Scale Mail', icon: '🦺', kind: 'armour', rank: 2, slot: 'body', def: 12, price: 320, beast: true, look: { color: '#3e6a50', metal: true }, text: 'Overlapping scales over a hide coat.' },
  chitin_greaves: { name: 'Chitin Greaves', human: 'Chitin Greaves', icon: '👖', kind: 'armour', rank: 2, slot: 'legs', def: 8, price: 220, beast: true, look: { color: '#3a3a4a', metal: true }, text: 'Shell plates from a giant beetle.' },
  claw_boots: { name: 'Clawed Boots', human: 'Spiked Boots', icon: '🥾', kind: 'armour', rank: 2, slot: 'feet', def: 5, price: 120, beast: true, look: { color: '#3a3a3a', metal: true }, text: 'Iron caps for claws.' },
  tortoise_shield: { name: 'Tortoise Shield', human: 'Shell Shield', icon: '🛡️', kind: 'armour', rank: 2, slot: 'shield', def: 9, price: 260, beast: true, look: { color: '#5a6a3a' }, text: 'The shell of a great tortoise.' },
  horned_helm: { name: 'Horned Helm', human: 'Horned Helm', icon: '⛑️', kind: 'armour', rank: 3, slot: 'head', def: 12, price: 600, beast: true, look: { color: '#5a5048', metal: true }, text: 'Black iron, with room for horns.' },
  drake_plate: { name: 'Drakehide Plate', human: 'Drakehide Plate', icon: '🦺', kind: 'armour', rank: 4, slot: 'body', def: 22, price: 1100, beast: true, look: { color: '#6a2a24', metal: true }, text: 'Drake hide over iron plates.' },
  drake_greaves: { name: 'Drakehide Greaves', human: 'Drakehide Greaves', icon: '👖', kind: 'armour', rank: 3, slot: 'legs', def: 15, price: 800, beast: true, look: { color: '#6a2a24', metal: true }, text: 'They bend where a monster\'s legs bend.' },
  drake_boots: { name: 'Drakehide Boots', human: 'Drakehide Boots', icon: '🥾', kind: 'armour', rank: 3, slot: 'feet', def: 9, price: 500, beast: true, look: { color: '#6a2a24', metal: true }, text: 'Soft drake hide over iron soles.' },
  bulwark_shell: { name: 'Bulwark Shell', human: 'Bulwark Shield', icon: '🛡️', kind: 'armour', rank: 4, slot: 'shield', def: 18, price: 1200, beast: true, look: { color: '#4a4a3a', metal: true }, text: 'A wall of shell and iron.' },
  warlord_crown: { name: 'Warlord\'s Crown', human: 'Warlord\'s Helm', icon: '👑', kind: 'armour', rank: 5, slot: 'head', def: 20, mdef: 5, price: 1800, beast: true, look: { color: '#8a6a2a', metal: true }, text: 'Iron and gold, with a ring of fangs.' },
  warlord_harness: { name: 'Warlord\'s Harness', human: 'Warlord\'s Plate', icon: '🦺', kind: 'armour', rank: 5, slot: 'body', def: 34, mdef: 8, price: 3000, beast: true, look: { color: '#8a6a2a', metal: true }, text: 'Worn by the war chiefs of the monster races.' },
});
for (const [id, it] of Object.entries(ITEMS)) it.id = id;

// How far and how wide each kind of weapon hits. reach is metres beyond your body; arc is half the
// angle of the swing in radians (wider arcs catch foes to the side); hits is how many foes one swing
// can catch (the first takes full damage, the rest 70%); sharp multiplies damage (short blades hit harder).
const REACH = {
  fist: { reach: 0.9, arc: 0.8, hits: 1, sharp: 1 },
  dagger: { reach: 1.1, arc: 0.6, hits: 1, sharp: 1.3 },
  sword: { reach: 1.6, arc: 1.0, hits: 2, sharp: 1 },
  axe: { reach: 1.6, arc: 1.0, hits: 2, sharp: 1 },
  club: { reach: 1.5, arc: 1.1, hits: 2, sharp: 1 },
  mace: { reach: 1.5, arc: 1.15, hits: 2, sharp: 1 },
  staff: { reach: 2.0, arc: 1.1, hits: 2, sharp: 1 },
  spear: { reach: 2.5, arc: 1.1, hits: 2, sharp: 1 },
  // a bow shoots one arrow at the foe you face, far away (range is how far an arrow can fly)
  bow: { reach: 1.0, arc: 0.6, hits: 1, sharp: 1, range: 30, aim: 0.3 },
};
// how far each bow shoots, beyond the plain one
const BOW_RANGE = { longbow: 45, composite_bow: 38, elven_bow: 50, horn_warbow: 40, stormcaller: 60 };
// some weapons are longer than others of their kind
const LONGER = { steel_sword: 0.15, knight_blade: 0.3, dragonbone_sword: 0.5, war_axe: 0.4, crystal_staff: 0.3, steel_glaive: 0.5, nightfall: 0.5, scalebreaker_pike: 0.5, hordebreaker: 0.3 };
export function weaponReach(it) {
  const r = { ...(REACH[it?.type] || REACH.fist) };
  const extra = LONGER[it?.base || it?.id] || 0;
  r.reach += extra;
  r.arc += extra * 0.4;
  if (extra >= 0.3) r.hits += 1;
  if (r.range) r.range = BOW_RANGE[it?.base || it?.id] || r.range;
  return r;
}
// A weapon's handling, as the Codex shows it beside the turning model. Every number comes from what
// the game itself uses for the weapon: its power, swing time (speed), reach and sweep (weaponReach),
// chopping (chop), rank and its edge. Sharpness is the edge's keenness on a 0-100 scale: none for a
// blunt weapon, more for a finer rank, and a dagger's thin edge adds its real +30% (see REACH.sharp).
// Weight is worked out from its kind and how long its swing takes (a heavier one swings slower), and
// balance from where its weight sits (a blade near the hand, an axe or mace in its head).
const EDGED = new Set(['sword', 'dagger', 'axe', 'spear']);
const KIND_KG = { dagger: 0.45, sword: 1.3, axe: 1.6, spear: 2.2, staff: 1.8, mace: 2.4, club: 2.2, bow: 1.1 };
const KIND_SWING = { dagger: 0.34, sword: 0.46, axe: 0.7, spear: 0.62, staff: 0.58, mace: 0.78, club: 0.68, bow: 0.85 };
const BALANCE = { dagger: 'Light in the hand', sword: 'Balanced near the guard', axe: 'Weight in the head', spear: 'Balanced along the shaft', staff: 'Even along its length', mace: 'Weight in the head', club: 'Weight toward the end', bow: 'Steady in the grip' };
export function weaponProfile(it, plus = 0) {
  if (it?.kind !== 'weapon') return null;
  const r = weaponReach(it), type = it.type;
  const sharp = EDGED.has(type) ? Math.min(100, Math.round((35 + (it.rank || 0) * 5 + Math.min(plus, 10) * 1.5) * (r.sharp || 1))) : 0;
  const kg = Math.round(KIND_KG[type] * Math.pow((it.speed || KIND_SWING[type]) / KIND_SWING[type], 1.4) * (1 + (LONGER[it.base || it.id] || 0) * 0.5) * 10) / 10;
  return {
    power: it.power || 0,
    swing: it.speed || null,                                   // seconds a swing (or a shot) takes
    perSecond: it.speed ? Math.round((1 / it.speed) * 10) / 10 : null,
    reach: Math.round(r.reach * 10) / 10, range: r.range || null, hits: r.hits,
    sharpness: sharp, edge: type === 'bow' ? 'Arrows' : EDGED.has(type) ? (type === 'axe' ? 'Cutting edge' : type === 'spear' ? 'Point' : 'Edge') : 'Blunt (it crushes)',
    chop: it.chop || 0,
    weight: kg,
    balance: BALANCE[type] || 'Even',
    effect: it.effect ? { id: it.effect.id, chance: it.effect.chance } : null,
  };
}
export function reachText(it) {
  const r = weaponReach(it);
  if (r.range) return `Shoots arrows up to ${r.range} m · uses 1 Arrow a shot`;
  const width = r.arc >= 1.25 ? 'very wide' : r.arc >= 1.05 ? 'wide' : r.arc >= 0.9 ? 'medium' : 'narrow';
  return `Reach ${r.reach.toFixed(1)} m · ${width} swing${r.hits > 1 ? ` (up to ${r.hits} foes)` : ''}${r.sharp > 1 ? ` · sharp: +${Math.round((r.sharp - 1) * 100)}% damage` : ''}`;
}

// Gear ranks, from plain to mythic. `levels` is the band of levels a piece of that rank needs
// (see gearLevel); `tier` is which of the seven great steps of the craft it belongs to (the metal
// it is forged from, what merging it costs, how clean an edge it cuts).
export const RANKS = [
  { name: 'Basic', color: '#8a8a80', tier: 0, levels: [1, 1] }, { name: 'Common', color: '#b9b9b9', tier: 1, levels: [2, 9] },
  { name: 'Uncommon', color: '#62c462', tier: 2, levels: [10, 19] }, { name: 'Refined', color: '#3fc1b0', tier: 3, levels: [20, 34] },
  { name: 'Rare', color: '#4a9cff', tier: 3, levels: [35, 54] }, { name: 'Epic', color: '#b562ff', tier: 4, levels: [55, 79] },
  { name: 'Legendary', color: '#ffae2e', tier: 4, levels: [80, 119] }, { name: 'Exalted', color: '#ff62c0', tier: 5, levels: [120, 179] },
  { name: 'Heroic', color: '#e8d04a', tier: 5, levels: [180, 299] }, { name: 'Celestial', color: '#a8f0ff', tier: 5, levels: [300, 449] },
  { name: 'Mythic', color: '#ff5050', tier: 6, levels: [500, 500] },
];
// the ranks by name: RANK.RARE and so on
export const RANK = Object.fromEntries(RANKS.map((r, i) => [r.name.toUpperCase(), i]));
export const tierOf = (rank) => RANKS[Math.min(RANKS.length - 1, rank || 0)].tier;
// The level a weapon, armour piece or shield needs before you may buy it or put it on. Every piece
// has its own: the pieces of a rank are spread over that rank's band of levels, the cheapest at the
// bottom and dearer ones higher up (Basic pieces are all level 1, so everyone starts with gear
// they can use; clothes worn for looks need no level). A piece made to order carries the level
// that was asked for. An evolved weapon needs at least what its new rank needs. Artifacts keep
// their own level (data/artifacts.mjs), which is checked before they will go with you at all.
export const isGear = (it) => it && (it.kind === 'weapon' || it.kind === 'armour');
const levelled = (it) => isGear(it) && !it.artifact && !it.fashion;
const OWN_LEVEL = new Map();
for (const kind of ['weapon', 'armour']) {
  RANKS.forEach(({ levels: [lo, hi] }, r) => {
    const group = Object.values(ITEMS).filter((it) => it.kind === kind && levelled(it) && (it.rank || 0) === r);
    const prices = [...new Set(group.map((it) => it.price))].sort((x, y) => x - y);
    // (a rank with only a few pieces leaves the top of its band free)
    const steps = prices.length - 1 >= hi - lo ? prices.length - 1 : prices.length;
    for (const it of group) OWN_LEVEL.set(it.id, Math.round(lo + (hi - lo) * prices.indexOf(it.price) / steps));
  });
}
export function gearLevel(it, plus = 0) {
  if (!levelled(it)) return 1;
  return Math.max(it.lvl ?? OWN_LEVEL.get(it.id) ?? 1, RANKS[rankOf(it, plus)].levels[0]);
}

// ---------- made to order ----------
// A city smith makes any design at the rank and level you ask for (progress.js order). What comes
// out is the design's look and handling with the strength of that level, at a fair price for it:
//  - strength follows the level: a weapon's power, an armour piece's defence, by these curves
//    (they run through the catalogue's own pieces), shaped by the kind of weapon or the slot;
//  - the worth follows the level too, so asking for more always costs more;
//  - a design keeps its own effect only at its own rank or above.
// Its id is `design~rank~level`; nothing else is stored, so two orders for the same thing stack.
const POWER_AT = (level) => 4 + 1.6 * level ** 0.7, DEF_AT = (level) => 3 + 2.3 * level ** 0.57, WORTH_AT = (level) => 12 * level ** 1.35;
const WEAPON_SHAPE = { sword: 1, axe: 1.1, mace: 1.08, club: 1, spear: 0.95, bow: 0.9, dagger: 0.75, staff: 0.75 };
const SLOT_SHAPE = { body: [1, 0.8], shield: [0.85, 0.7], legs: [0.68, 0.55], head: [0.58, 0.45], feet: [0.42, 0.35] }; // [defence, worth]
export const ORDER = { coins: 1.3, labour: 0.25, maxRank: RANKS.length - 3, ahead: 10 }; // (up to Heroic; up to 10 levels above you)
export const madeId = (design, rank, level) => `${design}~${rank}~${level}`;
// a design a smith will work from: any catalogue weapon, armour piece or shield but artifacts and clothes
export const isDesign = (it) => levelled(it) && !it.base;
const MADE = new Map();
function made(id) {
  if (MADE.has(id)) return MADE.get(id);
  const m = /^([a-z_]+)~(\d{1,2})~(\d{1,3})$/.exec(id), base = m && CATALOGUE[m[1]], rank = Number(m?.[2]), level = Number(m?.[3]), band = RANKS[rank]?.levels;
  let it;
  if (isDesign(base) && rank > 0 && rank < RANKS.length - 1 && level >= band[0] && level <= band[1]) {
    const { forged, workshop, ore, effect, ...design } = base;
    it = { ...design, id, base: base.id, model: base.model || base.id, rank, lvl: level };
    if (effect && rank >= (base.rank || 0)) it.effect = effect;
    if (base.kind === 'weapon') {
      const shape = WEAPON_SHAPE[base.type] || 1;
      it.power = Math.round(POWER_AT(level) * shape);
      it.price = Math.round(WORTH_AT(level) * shape / 5) * 5;
    } else {
      const [guard, worth] = SLOT_SHAPE[base.slot], d = DEF_AT(level) * guard, magic = (base.mdef || 0) > (base.def || 0);
      it.def = Math.round(d * (magic ? 0.3 : 1));
      if (base.mdef) it.mdef = Math.round(d * (magic ? 0.85 : Math.min(0.4, base.mdef / base.def)));
      it.price = Math.round(WORTH_AT(level) * worth / 5) * 5;
    }
    it.text = `${base.text} Made to order by a city smith, for level ${level}.`;
  }
  MADE.set(id, it);
  return it;
}
// Who may ask for what: any design of your own side's gear, at a rank up to Heroic and a level
// no more than a few above your own
// (`maxRank`: the smith's own cap, lower for a town Smith than a Forgemaster: see data/smiths.mjs)
export const orderTop = (level, maxRank = ORDER.maxRank) => Math.min(RANKS[maxRank].levels[1], level + ORDER.ahead);
export const orderDesigns = (c) => Object.values(CATALOGUE).filter((it) => isDesign(it) && !it.beast === (c?.side !== 'monster'));
export const orderFor = (c, design, rank, level, maxRank = ORDER.maxRank) => (rank <= Math.min(maxRank, ORDER.maxRank) && level <= orderTop(c.level, maxRank) && orderDesigns(c).includes(CATALOGUE[design]) && made(madeId(design, rank, level))) || null;
// What a smith asks for an order: the piece's worth and a third more, for the metal and the work.
// Bring the materials yourself (the metal of its rank, iron for the steel, the fittings and the
// firewood: see commissionCost) and what they are worth comes off the price, down to the labour alone.
export function orderCost(it, parts = false) {
  const round = (coins) => Math.max(5, Math.round(coins / 5) * 5), full = it.price * ORDER.coins;
  if (!parts) return { coins: round(full), needs: [] };
  const { needs } = commissionCost(it);
  return { coins: round(Math.max(it.price * ORDER.labour, full - needs.reduce((sum, [id, n]) => sum + CATALOGUE[id].price * n, 0))), needs };
}
const STAGE_NAMES = ['', 'Honed', 'Awakened', 'Ascended'];
export const evolveStage = (plus = 0) => (plus >= 9 ? 3 : plus >= 6 ? 2 : plus >= 3 ? 1 : 0);
// each evolution carries a weapon up two ranks
export const rankOf = (it, plus = 0) => Math.min(RANKS.length - 1, (it.rank || 0) + (it.kind === 'weapon' ? evolveStage(plus) * 2 : 0));
export const evolvedName = (it, plus = 0) => (it.kind === 'weapon' && evolveStage(plus) ? `${STAGE_NAMES[evolveStage(plus)]} ${it.name}` : it.name);

// What a hit can do to a foe. Weapons of higher rank have one built in; coatings add one for a while.
// poison/burn/bleed/wither hurt a foe each second; frost and soak slow it; shock, quake and gust stun
// it for a moment; dazzle makes its blows miss; drain heals you. How they play out: data/ailments.mjs.
export const EFFECTS = {
  poison: { name: 'Poison', icon: '🧪', dot: 0.12, secs: 6, text: 'poison the foe for 6 s' },
  burn: { name: 'Burn', icon: '🔥', dot: 0.2, secs: 4, text: 'set the foe burning for 4 s' },
  bleed: { name: 'Oil Leak', icon: '🛢️', dot: 0.1, secs: 5, text: 'make the foe leak oil for 5 s' },
  frost: { name: 'Frost', icon: '❄️', slow: 0.5, secs: 3, text: 'slow the foe to half speed for 3 s (enough frost freezes it solid)' },
  shock: { name: 'Shock', icon: '⚡', stun: 0.7, text: 'stun the foe for a moment' },
  soak: { name: 'Soak', icon: '💧', slow: 0.75, secs: 5, text: 'soak the foe: slower, quicker to freeze, shocked for longer, and its burning goes out' },
  quake: { name: 'Knockdown', icon: '💫', stun: 1.2, text: 'knock the foe off its feet for a moment' },
  gust: { name: 'Gust', icon: '🌀', stun: 0.4, slow: 0.6, secs: 2, text: 'throw the foe off balance so it staggers' },
  dazzle: { name: 'Dazzle', icon: '✨', miss: 0.5, secs: 4, text: 'dazzle the foe: half its blows miss for 4 s' },
  wither: { name: 'Wither', icon: '🌑', dot: 0.15, secs: 6, text: 'wither the foe for 6 s' },
  drain: { name: 'Life Drain', icon: '🩸', heal: 0.08, text: 'heal you by 8% of the damage', always: 'every hit heals you by 8% of the damage' },
};
// the effect a weapon gains when it first evolves, if it had none
const TYPE_EFFECT = { sword: 'bleed', axe: 'bleed', spear: 'bleed', dagger: 'poison', club: 'frost', mace: 'frost', staff: 'burn' };
// A weapon's own effect: built in, or gained by evolving. Each later stage makes it fire more often.
export function weaponEffect(it, plus = 0) {
  const stage = evolveStage(plus);
  const base = it.effect || (stage ? { id: TYPE_EFFECT[it.type] || 'bleed', chance: 0.15 } : null);
  if (!base) return null;
  const bonus = Math.max(0, stage - (it.effect ? 0 : 1)) * 0.1;
  return { id: base.id, chance: Math.min(1, base.chance + bonus), power: 1 + stage * 0.25 };
}
export function effectText(it, plus = 0) {
  const e = weaponEffect(it, plus);
  if (!e) return '';
  const fx = EFFECTS[e.id];
  return `${fx.icon} ${fx.name}: ${e.chance >= 1 ? fx.always || `${fx.text} on every hit` : `${Math.round(e.chance * 100)}% chance to ${fx.text}`}`;
}

// Merging gets dearer as a weapon climbs: coins and monster parts, more for each rank and upgrade
const MERGE_PARTS = [null, null, 'goblin_ear', 'lizard_scale', 'serpent_fang', 'frost_core', 'drake_horn'];
export function mergeCost(it, plus = 0) {
  const r = tierOf(rankOf(it, plus));
  const coins = Math.round(25 * Math.max(1, r) ** 2 * (plus + 1));
  const part = MERGE_PARTS[r];
  return { coins, needs: part ? [[part, Math.ceil((plus + 1) / 2) + r]] : [] };
}

// What the shop sells, and the level at which each item unlocks (gear: the level it needs, see gearLevel)
const withGearLevels = (list) => list.map(([id, lvl]) => [id, isGear(ITEMS[id]) ? gearLevel(ITEMS[id]) : lvl]);
export const SHOP = withGearLevels([
  // potions and food
  ['water_flask', 1], ['bread', 1], ['herbal_tea', 1], ['herb', 1], ['honey_cake', 3], ['roast_meat', 4], ['stew', 12], ['torch', 1], ['tent', 1], ['hunting_knife', 1], ['firewood', 1], ['clay', 1], ['sand', 1], ['shovel', 1], ['sp_potion', 2], ['calm_draught', 2], ['poison_potion', 3], ['potion', 5], ['sp_booster', 5],
  ['dragon_bridle', 200], ['phoenix_feather', 10], ['swift_potion', 5], ['strength_potion', 6], ['stone_potion', 6], ['fire_oil', 8], ['frost_oil', 8], ['big_potion', 20],
  // weapons
  ['arrow_bundle', 1], ['bait_trap', 1], ['taxidermy_kit', 1], ['hunting_bow', 1], ['longbow', 5], ['composite_bow', 12], ['elven_bow', 20],
  ['wooden_club', 1], ['rusty_sword', 1], ['hand_axe', 3], ['iron_dagger', 3], ['oak_staff', 3], ['iron_sword', 5],
  ['iron_spear', 6], ['iron_mace', 8], ['steel_sword', 12], ['war_axe', 15], ['steel_glaive', 16], ['crystal_staff', 20], ['knight_blade', 20], ['dragonbone_sword', 50],
  // armour
  ['leather_cap', 1], ['cloth_tunic', 1], ['leather_boots', 1], ['leather_pants', 2], ['wooden_shield', 2],
  ['leather_armor', 3], ['mage_hat', 3], ['mage_robe', 5], ['iron_helm', 6], ['iron_boots', 6], ['chainmail', 8],
  ['chain_leggings', 8], ['iron_shield', 8], ['steel_helm', 15], ['steel_plate', 15], ['steel_greaves', 15],
  ['steel_boots', 15], ['tower_shield', 18], ['knight_helm', 25], ['knight_plate', 25],
  // feed for your horse and farm animals (also at every Farm Stand)
  ['hay', 1], ['grain', 1], ['oats', 1], ['carrot', 1], ['apple', 1], ['sugar_cube', 1], ['feed_sack', 1],
  // bag upgrades (the Traveller's Pack only turns up now and then: see shopStock)
  ['bag_pouch', 1], ['bag_pack', 1],
  // storage chests to set down on your own land (data/chests.mjs)
  ['wood_chest', 1], ['iron_chest', 5], ['strongbox', 15],
  // gear and gadgets (data/gadgets.mjs)
  ...GADGET_SHOP,
]);

// The Dark Market: the monster players' shop (food and potions as in the Shop, all halal; the gear is monster gear)
export const MONSTER_SHOP = withGearLevels([
  ...SHOP.filter(([id]) => !['weapon', 'armour'].includes(ITEMS[id].kind)),
  ['bone_club', 1], ['fang_knife', 1], ['sinew_bow', 1], ['horn_warbow', 12], ['claw_hatchet', 3], ['shaman_totem', 3], ['tusk_spear', 6], ['crude_cleaver', 5], ['skull_maul', 8],
  ['serrated_fang', 12], ['troll_cleaver', 15], ['wyrm_glaive', 16], ['spirit_totem', 20], ['warlord_fang', 20],
  ['hide_cap', 1], ['hide_wrap', 1], ['foot_wraps', 1], ['fur_leggings', 2], ['bone_shield', 2], ['scale_harness', 3], ['bone_mask', 6], ['shaman_mantle', 5],
  ['claw_boots', 6], ['scale_mail', 8], ['chitin_greaves', 8], ['tortoise_shield', 8], ['horned_helm', 15], ['drake_plate', 15], ['drake_greaves', 15],
  ['drake_boots', 15], ['bulwark_shell', 18], ['warlord_crown', 25], ['warlord_harness', 25],
]);
// the shop a character buys from: monster players get the Dark Market
export const shopFor = (c) => (c?.side === 'monster' ? MONSTER_SHOP : SHOP);

// Your bag starts with 30 slots; bag upgrades add more, up to 60
export const BAG_SLOTS = 30, BAG_MAX = 60;
// a character's bag size: the 30 slots plus every bag upgrade bought (see bagExtra)
export const bagSlotsOf = (c) => BAG_SLOTS + Math.max(0, Math.min(BAG_MAX - BAG_SLOTS, Number(c?.bagExtra) || 0));

// The Shop's stock changes every 30 minutes, and each player's is their own: rolled from their name,
// so two players never see quite the same shelves. Everyday things (food, potions, tools, feed) are
// always there. Gear is picked for your level: pieces near your level are in stock 2 times in 3,
// older ones below it only 1 in 5, and a few pieces a little above your level show (locked) so you
// can see what is coming. At least two weapons you can use are always on the shelf. The Traveller's
// Pack turns up 1 time in 10.
export const STOCK_MS = 30 * 60 * 1000;
const NEAR_STOCK = 0.65, OLD_STOCK = 0.2, AHEAD_STOCK = 0.3, AHEAD_LEVELS = 15, PACK_STOCK = 0.1, MIN_WEAPONS = 2;
const hashOf = (text) => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
};
const stockRoll = (id, period, seed = 0) => {
  let h = Math.imul(hashOf(id) ^ seed, 2654435761) ^ period;
  h = Math.imul(h, 2654435761); h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};
// whose stock: { seed, level } (no one: the old shared roll, as the markets' tests use)
export const stockOf = (c) => ({ seed: hashOf(String(c?.name || '')), level: c?.level || 1 });
export const alwaysStocked = (id) => id !== 'bag_pack' && !isGear(ITEMS[id]);
// how likely a piece is on the shelf for a player of `level` when it unlocks at `need`
const near = (need, level) => level - need <= Math.max(5, Math.round(level * 0.3));
const stockChance = (id, need, level) => {
  if (id === 'bag_pack') return PACK_STOCK;
  if (need > level) return need - level <= AHEAD_LEVELS ? AHEAD_STOCK : 0;
  return near(need, level) ? NEAR_STOCK : OLD_STOCK;
};
const SHOP_NEED = new Map([...MONSTER_SHOP, ...SHOP]);
const shopNeed = (id) => SHOP_NEED.get(id) ?? 1;
export function inStock(id, now = Date.now(), who = null) {
  if (alwaysStocked(id)) return true;
  const level = who?.level ?? shopNeed(id);
  return stockRoll(id, Math.floor(now / STOCK_MS), who?.seed || 0) < stockChance(id, shopNeed(id), level);
}
// A player's Shop just now: [id, level it unlocks] for everything on their shelves, the locked
// pieces a little above their level included (see stockChance)
export function shopStock(c, now = Date.now()) {
  const who = stockOf(c), list = shopFor(c);
  const out = list.filter(([id, lvl]) => (lvl <= who.level || isGear(ITEMS[id])) && inStock(id, now, who));
  // never a shelf without good weapons you can use: the best ones up to your level fill the gap
  const usable = out.filter(([id, lvl]) => ITEMS[id].kind === 'weapon' && lvl <= who.level && near(lvl, who.level)).length;
  if (usable < MIN_WEAPONS) {
    const more = list.filter(([id, lvl]) => ITEMS[id].kind === 'weapon' && lvl <= who.level && !out.some(([o]) => o === id))
      .sort((a, b) => b[1] - a[1]).slice(0, MIN_WEAPONS - usable);
    out.push(...more);
  }
  return out;
}
// minutes until the stock changes
export const restockIn = (now = Date.now()) => Math.ceil((STOCK_MS - (now % STOCK_MS)) / 60000);
// a piece of monster gear's name in its wearer's form
export const formName = (it, form) => (it.beast && form === 'humanoid' && it.human ? it.human : it.name);
export const SLOTS = [['weapon', 'Weapon'], ['head', 'Head'], ['body', 'Body'], ['legs', 'Legs'], ['feet', 'Feet'], ['shield', 'Shield']];
export const slotOf = (it) => (it.kind === 'weapon' ? 'weapon' : it.slot);
// Plain gear (no upgrade, forging marks, name, skills, spells or coating) is all alike, so pieces of the
// same kind stack: they show as one "2x" in the bag and share one bag space, as stackable things do.
// Anything special keeps a space of its own.
export const isPlainGear = (e) => !!e?.uid && isGear(ITEMS[e.id]) && !e.plus && !e.q && !e.w && !e.by && !e.nm && !e.inl && !e.skills?.length && !e.coat && !e.spells?.length && !e.fp && e.dur == null && !e.rep;
export const stackKey = (e) => (isPlainGear(e) ? `gear:${e.id}` : e.uid || e.id);
// Creatures and boats you own (horses, camels, dragons, hatchlings, farm animals, ships) are not
// things in the bag: they live in the Pets, mounts & ships window (petsui.js). They are still kept
// in character.inventory, so trading, saves and the server need no change, but they take no bag space.
export const OWNED_KINDS = new Set(['mount', 'pet', 'livestock', 'boat']);
export const isOwned = (id) => OWNED_KINDS.has(ITEMS[id]?.kind);
// how many bag spaces a bag uses (worn gear takes none, nor do owned creatures and boats, nor the
// stacks kept on the hotbar: `onHot`)
export function bagSpaces(inventory = [], equipped = {}, onHot = new Set()) {
  const worn = new Set(Object.values(equipped || {}).filter(Boolean));
  const keys = new Set(inventory.filter((e) => !(e.uid && worn.has(e.uid)) && !isOwned(e.id)).map(stackKey));
  for (const k of onHot) keys.delete(k);
  return keys.size;
}
// a list of bag entries as stacks, in bag order: { e: the first of them, n: how many, all: every entry }
export function stacksOf(list) {
  const by = new Map();
  for (const e of list) {
    const k = stackKey(e), s = by.get(k);
    if (s) { s.n += e.n || 1; s.all.push(e); } else by.set(k, { key: k, e, n: e.n || 1, all: [e] });
  }
  return [...by.values()];
}

// Sell price: the shop buys things back for 40% of what it sells them for, more for upgraded gear
// Shops buy at 40% of their price; a Businessman knows how to bargain and gets 70%
export const SELL_SHARE = 0.4, BUSINESS_SHARE = 0.7;
export const sellPrice = (it, plus = 0, cls = null) => Math.max(1, Math.floor(it.price * (cls === 'businessman' ? BUSINESS_SHARE : SELL_SHARE) * (1 + plus * 0.5)));

// Upgrades from merging: each + makes a weapon or armour 12% stronger
export const UPGRADE_STEP = 0.12;
export const MAX_PLUS = 10;
export const upgraded = (value, plus = 0) => Math.round(value * (1 + plus * UPGRADE_STEP));

// What kind of thing an item is, for the shop and the Blacksmith. Merging needs two pieces of the
// same sub-category (see merges.mjs): a sword with a sword, a helmet with a helmet.
const TYPE_NAMES = { sword: 'Sword', axe: 'Axe', club: 'Club', dagger: 'Dagger', mace: 'Mace', spear: 'Spear', staff: 'Staff' };
const SLOT_NAMES = { head: 'Helmet', body: 'Chest armour', legs: 'Leg armour', feet: 'Boots', shield: 'Shield' };
export function categoryOf(it) {
  if (it.kind === 'weapon') return { cat: 'Weapon', sub: TYPE_NAMES[it.type] || 'Weapon' };
  if (it.kind === 'armour') return { cat: 'Armour', sub: SLOT_NAMES[it.slot] || 'Armour' };
  if (it.kind === 'coating') return { cat: 'Coating', sub: 'For weapons' };
  if (it.kind === 'food') return { cat: it.heal || it.sp ? 'Energy' : 'Medicine', sub: null };
  if (it.kind === 'seed') return { cat: 'Seeds', sub: null };
  if (it.kind === 'mount') return { cat: 'Mount', sub: null };
  if (it.kind === 'boat') return { cat: 'Boat', sub: null };
  if (it.kind === 'stone') return { cat: 'Skill Stone', sub: null };
  return { cat: 'Material', sub: it.rank != null ? 'Ore' : null };
}

// Forging. A Blacksmith unlocks the ranks of gear as they level: Basic from the start, Common at
// level 20, Uncommon at 50, Refined at 75, Rare at 100, Epic at 150, Legendary at 200, Exalted at 350,
// Heroic at 500 and Celestial at 700. Mythic is never
// forged; only the Kings hold those. What a smith can make: everything in the shop plus the forge-only pieces.
export const FORGE_RANK_LEVEL = [1, 20, 50, 75, 100, 150, 200, 350, 500, 700, Infinity];
// metal for each rank (iron for Basic and Common up to dragonite for Heroic). Forging with a better metal
// than needed makes the piece stronger: +1 for each step up, at most +2 (diamond and orichalcum are
// the best there are). Pieces made of one metal of their own (copper gear, the diamond and
// orichalcum pieces) name it as `ore` and always use it.
export const FORGE_ORES = ['iron_ore', 'silver_ore', 'gold_ore', 'ruby', 'dragonite', 'diamond', 'orichalcum'];
export const FORGE_MAX_BONUS = 2;
const FORGE_ONLY_LEVEL = { copper_sword: 1, copper_dagger: 1, copper_hatchet: 1, copper_cap: 1, copper_buckler: 1, diamond_edge: 120, orichalcum_blade: 220, orichalcum_plate: 230, crude_dagger: 1, copper_spear: 3, willow_staff: 5, hide_vest: 4, bronze_sword: 4, stone_maul: 6, hunting_spear: 8, bronze_helm: 5, bronze_cuirass: 10, tempered_sword: 22, iron_waraxe: 25, iron_cuirass: 24,
  runed_sword: 55, steel_warhammer: 60, runed_plate: 58, runeblade: 100, titan_axe: 110, runic_aegis: 105, sunforged_glaive: 210, dragonscale_plate: 200, dragonscale_helm: 205 };
// [id, level a Blacksmith needs] for everything forgeable, lowest first
export const FORGE = [
  ...SHOP.filter(([id]) => isGear(ITEMS[id])).map(([id, lvl]) => [id, Math.max(lvl, FORGE_RANK_LEVEL[ITEMS[id].rank || 0])]),
  ...Object.entries(FORGE_ONLY_LEVEL).map(([id, lvl]) => [id, Math.max(lvl, FORGE_RANK_LEVEL[ITEMS[id].rank || 0])]),
].sort((a, b) => a[1] - b[1]);
export const forgeLevel = (id) => FORGE.find(([f]) => f === id)?.[1] ?? Infinity;
// At their own anvil (built on their land) a Blacksmith can forge more: the workshop pieces too.
// Each still opens at the level its rank needs, a few levels into that rank.
export const FORGE_WORKSHOP = Object.values(ITEMS).filter((it) => it.workshop)
  .map((it) => [it.id, FORGE_RANK_LEVEL[it.rank || 0] + Math.min(40, Math.round(it.price / 600))])
  .sort((a, b) => a[1] - b[1]);
export const workshopLevel = (id) => FORGE_WORKSHOP.find(([f]) => f === id)?.[1] ?? forgeLevel(id);
// What forging `it` with `ore` takes (the rank's own metal when left out): real materials, never
// coins. The metal, Steel Ingots for every rank above Common, what the piece is fitted with (a hide for a
// grip or straps, logs for a haft) and firewood for the fire.
const oreTier = (it) => Math.min(Math.max(0, tierOf(it.rank) - 1), 4);
// Steel is smelted at a forge: two Iron Ore and one Firewood make one Steel Ingot
export const SMELT = { ore: 'iron_ore', n: 2, fuel: 'firewood', makes: 'steel_ingot' };
// ...and the scrap stripped from wrecks melts down into the same ingots
export const SMELT_SCRAP = { ore: 'scrap_metal', n: 4, fuel: 'firewood', makes: 'steel_ingot' };
const FITTINGS = { sword: ['animal_hide', 1], dagger: ['animal_hide', 1], axe: ['log', 1], mace: ['log', 1], club: ['log', 2], spear: ['log', 2], staff: ['log', 2],
  head: ['animal_hide', 1], body: ['animal_hide', 2], legs: ['animal_hide', 2], feet: ['animal_hide', 1], shield: ['log', 1] };
export function forgeCost(it, ore = null) {
  const r = oreTier(it);
  const tier = it.ore ? r : ore ? FORGE_ORES.indexOf(ore) : r;
  if (it.ore ? ore && ore !== it.ore : tier < r) return null;
  const bonus = it.ore ? 0 : Math.min(FORGE_MAX_BONUS, tier - r);
  const metal = it.ore || FORGE_ORES[tier];
  return { bonus, ore: metal,
    needs: [[metal, it.ore ? (it.ore === 'copper_ore' ? 4 : 2 + r) : 2 + r * 2], ...(r >= 1 ? [['steel_ingot', 1 + r]] : []),
      FITTINGS[it.kind === 'weapon' ? it.type : it.slot] || ['animal_hide', 1], ['firewood', 1 + Math.floor(r / 2)]] };
}
// The materials a city smith needs to make `it` for you: as forgeCost, but Iron Ore in place of
// the Steel Ingots (the smith smelts it)
function commissionCost(it) {
  const cost = forgeCost(it), needs = new Map();
  for (const [id, n] of cost.needs) { const [as, k] = id === SMELT.makes ? [SMELT.ore, n * SMELT.n] : [id, n]; needs.set(as, (needs.get(as) || 0) + k); }
  return { needs: [...needs] };
}
// the metals a piece can be forged with: its own, then up to two better ones
export const forgeOres = (it) => (it.ore ? [it.ore] : FORGE_ORES.slice(oreTier(it), oreTier(it) + 1 + FORGE_MAX_BONUS));

// The game's own markets, one beside each waystone (inside its safe zone). Each has a speciality:
// more of it, and its specialities unlock 5 levels before the ordinary shop sells them. They also
// stock things the ordinary shop doesn't (ore, wood, gems, more cells and cans).
export const MARKETS = {
  central: { name: 'Central Market', text: 'A bit of everything, and plenty of cells and cans.', kinds: ['food', 'weapon', 'armour', 'coating'], extra: ['arrow_bundle', 'bait_trap', 'taxidermy_kit', 'log', 'iron_ore', 'roast_meat', 'stew', 'apple', 'water_flask'] },
  crossroads: { forge: true, name: 'Crossroads Armoury', text: 'Weapons of every kind, bows and arrows too.', kinds: ['weapon', 'coating'], extra: ['arrow_bundle', 'iron_ore', 'silver_ore', 'rough_hammer', 'iron_hammer', 'steel_hammer', 'master_hammer'] },
  riverhold: { name: 'Riverhold Apothecary', text: 'Medicine, herbs and energy cells.', kinds: ['food'], extra: ['herb', 'herbal_tea', 'honey_cake', 'stew', 'roast_meat', 'apple', 'water_flask', 'slime_gel', 'fae_dust'] },
  hills: { name: 'Hillfort Outfitters', text: 'Armour and shields.', kinds: ['armour'], extra: ['iron_ore', 'copper_ore', 'silver_ore', 'log'] },
  warrens: { name: 'Warren Trading Post', text: 'Goblin goods: crude weapons and cells.', kinds: ['weapon', 'food'], extra: ['goblin_ear', 'iron_ore', 'roast_meat'] },
  slimecaves: { name: 'Gloomhollow Exchange', text: 'Ore, gel and remedies.', kinds: ['food', 'coating'], extra: ['slime_gel', 'copper_ore', 'iron_ore', 'crystal_shard'] },
  glade: { name: 'Glade Bazaar', text: 'Element power: staves, robes and Lumari goods.', kinds: ['weapon', 'armour', 'food'], only: (it) => it.kind === 'food' || it.magic || /mage/.test(it.id || ''), extra: ['fae_dust', 'herb', 'crystal_shard'] },
  temple: { name: 'Lake Hall Market', text: 'Medicine and gems from the lake.', kinds: ['food', 'coating'], extra: ['sapphire', 'emerald', 'serpent_fang', 'herb'] },
  marsh: { name: 'Marsh Market', text: 'Scale armour and spears.', kinds: ['armour', 'weapon'], only: (it) => it.kind === 'armour' || it.type === 'spear', extra: ['lizard_scale', 'reed', 'herb'] },
  nests: { forge: true, name: 'Peak Forge', text: 'The finest weapons and armour, for those who can afford them.', kinds: ['weapon', 'armour'], extra: ['drake_horn', 'gold_ore', 'iron_ore'] }, // (rare ores and gems are never sold: only strong Dungeons hold them)
};
// The Central City's shops are run by the city (bots), not players: everything costs more there
// and they buy for less.
export const BOT_MARKUP = 1.4, BOT_BUY_SHARE = 0.7;
const basicGear = (kind) => SHOP.filter(([id]) => ITEMS[id].kind === kind && (ITEMS[id].rank || 0) <= RANK.COMMON && !ITEMS[id].fashion).map(([id]) => id);
Object.assign(MARKETS, {
  // the Pearl Trader of an underwater city (data/seacities.mjs)
  merfolk: { name: 'The Pearl Grotto', text: 'The Tidekin trade the goods of the deep. An Air Pearl lets you breathe under water.', items: ['air_pearl', 'pearl', 'sea_scale', 'shark_tooth'] },
  city_potions: { bot: true, name: 'The Green Vial', text: 'Small tonics and remedies, run by the city.', items: ['potion', 'sp_potion', 'calm_draught', 'herb', 'big_potion', 'strength_potion', 'stone_potion', 'swift_potion', ...BOTTLE_IDS] },
  city_smith: { bot: true, forge: true, name: 'City Forge', text: 'Basic weapons and tools, run by the city.', items: [...basicGear('weapon'), 'poison_potion', 'fire_oil', 'frost_oil', 'torch', 'tent', 'hunting_knife', 'firewood', 'shovel', 'arrow_bundle', 'bait_trap', 'taxidermy_kit', 'repair_kit', 'repair_kit_big', 'drone_1', 'recall_beacon', 'rough_hammer', 'iron_hammer'] },
  city_armoury: { bot: true, name: 'City Armoury', text: 'Plain armour and shields, run by the city.', items: basicGear('armour') },
  city_tailor: { bot: true, name: 'The Silk Thread', text: 'Clothes to wear for looks, not for battle.', items: ['linen_shirt', 'wide_trousers', 'felt_hat', 'sandals', 'embroidered_tunic', 'turban', 'riding_boots', 'silk_robe'] },
  city_food: { bot: true, name: 'The Olive Tree', text: 'Cells and batteries that heal and give a short boost.', items: ['bread', 'apple', 'lentil_soup', 'falafel_wrap', 'lamb_kebab', 'chicken_rice', 'date_bowl', 'stew'] },
  furniture_dump: { bot: true, name: 'Junk Dealer', text: 'Second-hand furniture, cheap and a little broken.', items: ['straw_bed', 'crate_table', 'stool', 'rag_rug', 'candle_stub', 'wood_chest'] },
  furniture_common: { bot: true, name: 'Oak & Hearth Furniture', text: 'Good plain furniture for a family home.', items: ['wooden_bed', 'oak_table', 'chair', 'wardrobe', 'wool_rug', 'oil_lamp', 'bookshelf', 'potted_plant', 'wood_chest', 'iron_chest'] },
  furniture_noble: { bot: true, name: 'The Gilded Room', text: 'The finest furniture in the realm, for noble houses.', items: ['canopy_bed', 'marble_table', 'velvet_chair', 'chandelier', 'tapestry', 'gilded_mirror', 'grand_wardrobe', 'iron_chest', 'strongbox'] },
  // the market stalls in the great cities' markets (on the main roads of the Common Quarter and the Dump)
  stall_bread: { bot: true, name: 'Cell Maker', text: 'Plain cells and quick-charge cans, made this morning.', items: ['bread', 'honey_cake', 'date_bowl'] },
  stall_greens: { bot: true, name: 'Fuel Plants', text: 'Button cells and fuel plants from the farms outside the walls.', items: ['apple', 'carrot', 'cabbage', 'lettuce', 'turnip', 'onion', 'potato', 'pumpkin'] },
  stall_grill: { bot: true, name: 'Power Cells', text: 'Strong cells and batteries that give a short boost.', items: ['lamb_kebab', 'falafel_wrap', 'chicken_rice'] },
  stall_drinks: { bot: true, name: 'Cans & Coolant', text: 'Cool cans, fruit-fuel and coolant.', items: ['mint_tea', 'fruit_juice', 'ayran', 'water_flask'] },
  stall_cloth: { bot: true, name: 'Cloth Stall', text: 'Plain clothes at market prices.', items: ['linen_shirt', 'wide_trousers', 'felt_hat', 'sandals', 'turban'] },
  stall_tools: { bot: true, name: 'Tools', text: 'Torches, firewood, salvage knives and tools.', items: ['torch', 'firewood', 'hunting_knife', 'butcher_knife', 'hoe', 'tent', 'repair_kit', 'scanner_1', 'hover_jets_1'] },
  stall_herbs: { bot: true, name: 'Herbalist', text: 'Repair herbs, spark cans and small remedies.', items: ['herb', 'herbal_tea', 'potion', 'sp_potion', ...BOTTLE_IDS.filter((id) => !id.endsWith('_great'))] },
  stall_soup: { bot: true, name: 'Charging Post', text: 'A cheap charge for anyone.', items: ['lentil_soup', 'stew', 'bread', 'water_flask'] },
  stall_sweets: { bot: true, name: 'Quick Charge', text: 'Amber cells, quick-charge cans and fuel berries.', items: ['honey_cake', 'date_bowl', 'berries', 'fruit_juice'] },
  stall_roast: { bot: true, name: 'Battery Stall', text: 'Energy cans and charged cells.', items: ['roast_meat', 'cooked_poultry', 'cooked_mutton', 'bread'] },
  stall_scrap: { bot: true, name: 'Second-hand', text: 'Old things, mended and sold again.', items: ['stool', 'rag_rug', 'candle_stub', 'crate_table', 'straw_bed', 'torch', 'firewood'] },
  farm_stand: { name: 'Farm Stand', text: 'Galemanes, Packlings and Dunestriders to ride (buy one, press {key:mount} to call it, then {key:mount} again beside it to get on), Bloomhorns, Springhorns, Coilfleece, Sparkplumes and Fanplumes to keep on your own Farm land, fuel plants, hay, grain, mount cells, spark cubes and mount batteries for your creatures, and seeds and tools to grow your own.', items: ['riding_horse', 'riding_donkey', 'riding_camel', 'stock_cow', 'stock_goat', 'stock_sheep', 'stock_chicken', 'stock_turkey', 'carrot', 'cabbage', 'lettuce', 'turnip', 'potato', 'onion', 'pumpkin', 'apple', 'hay', 'grain', 'oats', 'sugar_cube', 'feed_sack', 'seed_carrot', 'seed_cabbage', 'seed_lettuce', 'seed_turnip', 'seed_potato', 'seed_onion', 'seed_pumpkin', 'seed_wheat', 'hoe', 'shovel', 'watering_can', 'dragon_bridle'] },
  butcher: { name: 'Salvager', text: 'Cells, drained and charged. Bring a beaten creature (drag its wreck here) and he will strip it for you, wasting nothing. Snare traps, arrows and trophy kits for hunters.', items: ['cooked_poultry', 'cooked_mutton', 'cooked_beef', 'cooked_venison', 'raw_mutton', 'raw_beef', 'raw_poultry', 'hunting_knife', 'butcher_knife', 'firewood', 'bait_trap', 'arrow_bundle', 'taxidermy_kit'] },
  // the stalls in the Lobby of the Tower of Ascent (data/ascent.mjs LOBBY_STALLS), run by the tower
  tower_potions: { bot: true, name: "Climbers' Remedies", text: 'Tonics and remedies for the climb.', items: ['potion', 'sp_potion', 'big_potion', 'calm_draught', 'herb', 'strength_potion', 'stone_potion', 'swift_potion', ...BOTTLE_IDS] },
  tower_forge: { bot: true, forge: true, name: 'Tower Forge', text: 'Weapons for the climb, and a forge to work at.', items: [...basicGear('weapon'), 'poison_potion', 'fire_oil', 'frost_oil', 'arrow_bundle'] },
  tower_kitchen: { bot: true, name: "Climbers' Charging Post", text: 'Cells, batteries and cans before you go up.', items: ['bread', 'lentil_soup', 'falafel_wrap', 'lamb_kebab', 'chicken_rice', 'stew', 'date_bowl', 'mint_tea', 'fruit_juice', 'water_flask'] },
  tower_armoury: { bot: true, name: 'Tower Armoury', text: 'Plain armour and shields.', items: basicGear('armour') },
  tower_outfitter: { bot: true, name: 'Outfitter', text: 'Torches, tents and tools for a long climb.', items: ['torch', 'tent', 'firewood', 'hunting_knife', 'shovel', 'arrow_bundle'] },
  tavern: { bot: true, name: 'Tavern', text: 'Halal food, fresh drinks and rooms to rent. No alcohol is served here.', items: ['mint_tea', 'fruit_juice', 'ayran', 'water_flask', 'herbal_tea', 'lentil_soup', 'bread'] },
});
// what a market charges for an item, and pays for one. `land`: the land it stands in (a market by a
// waystone knows its own; the city's shops and stalls are told), as goods cost less where they come from
export const marketPrice = (marketId, id, land = marketLand(marketId)) => Math.round(ITEMS[id].price * (MARKETS[marketId]?.bot ? BOT_MARKUP : 1) * buyFactor(id, land));
// What a market sells to a character of `level` (its gear changes with the Shop's stock, every 30
// minutes, and is their own when `who` says whose: see stockOf). Its specialities unlock 5 levels
// early, but never gear: no one buys a weapon or armour below the level it needs (gearLevel).
// Goods found only in other lands are never stocked (see goods.mjs): players must bring them.
const earlyLevel = (id, lvl) => (isGear(ITEMS[id]) ? lvl : Math.max(1, lvl - 5));
export function marketStock(marketId, level, land = marketLand(marketId), who = null) {
  const m = MARKETS[marketId];
  if (!m) return [];
  if (m.items) return m.items.filter((id) => ITEMS[id] && level >= earlyLevel(id, SHOP.find(([sid]) => sid === id)?.[1] ?? 1) && stocked(id, land));
  const out = SHOP.filter(([id, lvl]) => m.kinds.includes(ITEMS[id].kind) && (!m.only || m.only({ ...ITEMS[id], id })) && level >= earlyLevel(id, lvl) && inStock(id, Date.now(), who && { ...who, level })).map(([id]) => id);
  for (const id of m.extra) if (ITEMS[id] && !out.includes(id) && stocked(id, land)) out.push(id);
  return out;
}

// Things you can make from what you carry
export const RECIPES = [
  { makes: 'wooden_club', needs: [['log', 3]] },
  { makes: 'tent', needs: [['log', 8]] },
  { makes: 'firewood', needs: [['log', 2]] },
  // from the island goods
  { makes: 'starbloom_cell', needs: [['starbloom', 3]] },
  { makes: 'goldroot_cell', needs: [['goldroot', 3]] },
  { makes: 'sunthorn_cell', needs: [['sunthorn', 3]] },
  // gear and gadgets you can put together yourself (data/gadgets.mjs); the rest are bought. Each
  // takes about its own worth in parts, so making one and selling it never prints coins.
  { makes: 'repair_kit', needs: [['herb', 4], ['scrap_metal', 3]] },
  { makes: 'scanner_1', needs: [['copper_ore', 30], ['crystal_shard', 12], ['scrap_metal', 25]] },
  { makes: 'hover_jets_1', needs: [['iron_ore', 40], ['copper_ore', 40], ['scrap_metal', 50]] },
  { makes: 'drone_1', needs: [['iron_ore', 60], ['crystal_shard', 30], ['scrap_metal', 80]] },
];

// The weapon each class starts with in the bag
// (all Basic, so a level 1 character can hold it: see gearLevel)
export const STARTER_ITEMS = {
  swordsman: [['rusty_sword', 1]], assassin: [['crude_dagger', 1]], tank: [['wooden_club', 1]], mage: [['willow_staff', 1]],
  healer: [['willow_staff', 1]], blacksmith: [['copper_hatchet', 1]], builder: [['copper_hatchet', 1]], farmer: [['copper_hatchet', 1]],
  businessman: [['wooden_club', 1]], potion_maker: [['willow_staff', 1], ['herb', 5]],
};

// Brewing: only the Potion Maker class brews. Each potion needs herbs and a few coins (far less
// than the shop asks), and two elixirs can't be bought anywhere. (fee and minutes are no longer used.)
export const POTION_MAKER = { fee: 150, minutes: 30, queue: 5, share: 0.45 };
export const BREWS = ['potion', 'big_potion', 'sp_potion', 'calm_draught', 'strength_potion', 'stone_potion', 'swift_potion',
  'poison_potion', 'fire_oil', 'frost_oil', 'elixir_might', 'elixir_life'];
export const brewCost = (id) => Math.round(ITEMS[id].price * POTION_MAKER.share);
// herbs each brew needs (the Potion Maker's raw material)
export const brewHerbs = (id) => (ITEMS[id].brewOnly ? 6 : ITEMS[id].price >= 150 ? 4 : ITEMS[id].price >= 60 ? 2 : 1);
export const brewSeconds = (id) => (ITEMS[id].brewOnly ? 90 : 20);

// ---------- skills on gear ----------
// Refined to Legendary gear holds up to 3 skills (from Skill Stones), Exalted and above up to 5
export const gearSkillSlots = (it, plus = 0) => { const r = rankOf(it, plus); return r >= RANK.EXALTED ? 5 : r >= RANK.REFINED ? 3 : 0; };
// Once a skill is set into a piece of gear it stays: taking its stone out again costs coins, more
// for a higher-ranked, higher-level piece and more again for a higher-ranked skill (F to SSS).
// Each skill letter up costs 30% more. A Refined level 20 sword with an F skill: 5 Silver 70 Copper;
// with an SSS skill: about 47 Silver. A Mythic blade with an SSS skill: about 17 Gold.
const SKILL_STEP = ['F', 'E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
export function stoneOutFee(it, plus = 0, skillId) {
  const rank = rankOf(it, plus), skill = Math.max(0, SKILL_STEP.indexOf(SKILLS[skillId]?.rank));
  // (a piece's level, or its rank's lowest level if that is higher: Mythic artifacts carry their own)
  const level = Math.max(gearLevel(it, plus), RANKS[rank].levels[0]);
  const fee = (100 + level * 10) * (1 + rank * 0.3) * 1.3 ** skill;
  return Math.round(fee / 10) * 10;
}
export const STONES = Object.values(ITEMS).filter((it) => it.kind === 'stone').map((it) => it.id);
// the chance a slain monster drops a Skill Stone (a little more for stronger monsters), and which one
export const stoneChance = (level = 1) => Math.min(0.05, 0.012 + level * 0.0001);
// (only stones whose skill's element `fits` the one who finds it: see fitsElement)
export const randomStone = (fits = () => true, rnd = Math.random) => { const ok = STONES.filter((id) => fits(SKILLS[ITEMS[id].skill].el)); return ok[Math.floor(rnd() * ok.length)]; };

// Every Mythic weapon has a skill of its own, which nobody can take off it: used with the J key
// (or the red button on the skill bar) while it is in your hand.
const MYTHIC_ARTS = {
  sword: { type: 'sweep', mult: 6, radius: 7, names: ['Heaven-Splitting Arc', 'Crescent of Ruin', 'Last Light', 'Kingsbane'] },
  axe: { type: 'strike', mult: 9, names: ['World Cleaver', 'Mountain Splitter', 'Red Harvest', 'Executioner\'s Verdict'] },
  spear: { type: 'bolt', mult: 7, reach: 32, names: ['Skypiercer', 'Dragon Lance', 'Falling Star', 'Spear of Dawn'] },
  dagger: { type: 'dash', mult: 8, dist: 14, names: ['Thousand Cuts', 'Silent Death', 'Shadow Waltz', 'Viper\'s Kiss'] },
  club: { type: 'sweep', mult: 7, radius: 6, names: ['Earthbreaker', 'Colossus Fall', 'Quake Heart', 'Giant\'s Wrath'] },
  mace: { type: 'sweep', mult: 7, radius: 6, names: ['Sunstrike', 'Radiant Hammerfall', 'Doom Bell', 'Sun Crusher'] },
  bow: { type: 'bolt', mult: 7, reach: 50, names: ['Star Arrow', 'Sky Volley', 'Falcon\'s Eye', 'Arrow of Dawn'] },
  staff: { type: 'bolt', mult: 7, reach: 36, magic: true, names: ['Star Fall', 'Eye of the Storm', 'Force Cataclysm', 'Moon Collapse'] },
};
const EFFECT_ELEMENT = { burn: 'Fire', frost: 'Water', poison: 'Nature', drain: 'Shadow', bleed: 'Light' };
export const isMythic = (it, plus = 0) => it?.kind === 'weapon' && rankOf(it, plus) >= RANK.MYTHIC;
export function mythicSkill(it, plus = 0) {
  if (!isMythic(it, plus)) return null;
  const art = MYTHIC_ARTS[it.type] || MYTHIC_ARTS.sword;
  const h = [...it.id].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const fx = weaponEffect(it, plus);
  return {
    id: 'mythic', unique: true, tier: 4, name: it.art || art.names[h % art.names.length], icon: '🌟', type: art.type, sp: 30, cd: 40,
    mult: art.mult, radius: art.radius, reach: art.reach, dist: art.dist, magic: !!art.magic,
    element: EFFECT_ELEMENT[fx?.id] || 'Light', effect: fx?.id && fx.id !== 'drain' ? fx.id : null, drain: fx?.id === 'drain' ? 0.3 : null,
    text: `${it.name}'s own skill: ${art.mult}× damage${art.radius ? ` to every foe within ${art.radius} m` : art.reach ? ` up to ${art.reach} m away` : art.dist ? ` after a ${art.dist} m rush` : ''}. 30 GP, rests 40 s.`,
  };
}
