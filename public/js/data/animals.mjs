// The creatures of the wilds and the farms: none of them is a real animal of our world. Each is a
// creature of the realm, with a believable body that moves well and a few things no real beast has
// (six legs, twin tails, crystal horns, stone shells, wing fins, glowing markings). Like every being
// they are Constructs: a frame under the skin, run by a Heart Gem that glows faintly through the
// chest, with power cells inside. The code still calls them by the ids they had (save files keep
// them), but players only ever see the names below.
// Sizes are in metres: `len` nose to rump, `tall` the height at the shoulder.
//
// temper: 'shy'    runs from you when you come close or run at it (Glimmerhops, Bramblehorns)
//         'calm'   stands recharging and lets you near; runs only when hurt (Galemanes, Bloomhorns)
//         'fierce' hunts you like a monster (Ashfangs, Stonehide Brutes)
// meat:   the kind of power cell its wreck gives (data/items.mjs raw_X drained / cooked_X charged; the
//         code keeps the old names), or null when it carries none worth taking (hunters, mounts).
// shape:  'quad' four (or six) legs, 'hopper' folded hind legs, 'bird' two legs and wings
// where:  the regions it lives in ('farm' = only kept on farms), and whether it keeps to woods
//
// What makes each one unreal (world/animalbody.js builds these):
//   glow     the colour of its Heart Gem (shows on the chest)
//   runes    glowing stripes along the flanks, in the glow colour
//   legs6    a third pair of legs, mid-body
//   tails    two or three tails
//   horn     one horn on the brow: 'crystal' straight, 'spiral' twisted
//   horns    'crystal' branching crystal antlers, 'crown' a ring of crystal points, 'stone' great
//            stone horns, 'four' two pairs (and the older shapes: antlers, palms, spikes, sweep, curve, short)
//   crest    a ridge along the back: 'fins' crystal fins, 'quills' quills, 'spines' dark spines
//   plates   stone plates down the back; shell: 'stone' a domed shell, 'pack' a grown pack-shell
//   moss     moss (and with `flowers`, flowers) growing on the back
//   wingfins small feathered wings at the shoulders; fronds: leaf-frond ears; frill: a neck frill
//   maneGlow a mane (and long tail) that glows softly in `maneColor`
//   wire     a fleece of copper-wire curls; streamers: ribbon trails from the tail; plume: a head plume
//   claws    crystal claws; boneMane: bone plates round the neck; motes: glowing motes about it
export const ANIMALS = {
  rabbit: { name: 'Glimmerhop', shape: 'hopper', len: 0.42, tall: 0.24, temper: 'shy', speed: 6, hp: 6, meat: 'rabbit', cuts: 1, hide: 1,
    coat: '#6f8a5a', belly: '#d8e0c0', dark: '#2f4a2c', ears: 'long', tail: 'puff', fronds: true, tails: 2, glow: '#b8ff7a', where: ['heart', 'fae', 'frost'], herd: [1, 3] },
  hare: { name: 'Duneskip', shape: 'hopper', len: 0.6, tall: 0.32, temper: 'shy', speed: 8, hp: 8, meat: 'rabbit', cuts: 2, hide: 1,
    coat: '#c89a5a', belly: '#f0dcb8', dark: '#6a3a1a', ears: 'long', tail: 'puff', crest: 'fins', glow: '#ffb84a', where: ['heart', 'sun', 'frost', 'warrens'], herd: [1, 2] },
  deer: { name: 'Bramblehorn', shape: 'quad', len: 1.7, tall: 1.15, legs: 0.62, temper: 'shy', speed: 9, hp: 40, meat: 'venison', cuts: 4, hide: 2,
    coat: '#6a5a3c', belly: '#c8c4a0', dark: '#2a3420', ears: 'deer', tail: 'short', horns: 'crystal', runes: true, glow: '#7ae0a0', neck: 0.55, where: ['heart', 'fae'], woods: true, herd: [2, 4] },
  stag: { name: 'Moonveil', shape: 'quad', len: 1.8, tall: 1.25, legs: 0.62, temper: 'shy', speed: 10, hp: 60, meat: 'venison', cuts: 4, hide: 2,
    coat: '#e8ecf4', belly: '#ffffff', dark: '#8a90b0', ears: 'deer', tail: 'short', horns: 'crown', runes: true, motes: true, glow: '#b8c8ff', neck: 0.55, where: ['fae'], rare: true, herd: [1, 1] },
  elk: { name: 'Mossmantle', shape: 'quad', len: 2.4, tall: 1.6, legs: 0.6, temper: 'calm', speed: 8, hp: 90, meat: 'venison', cuts: 7, hide: 3,
    coat: '#4a4a36', belly: '#7a7458', dark: '#22281a', ears: 'deer', tail: 'short', horns: 'palms', moss: true, glow: '#a0e05a', neck: 0.6, girth: 1.15, where: ['frost', 'heart'], woods: true, herd: [1, 3] },
  reindeer: { name: 'Frostcrown', shape: 'quad', len: 1.8, tall: 1.1, legs: 0.58, temper: 'shy', speed: 8, hp: 45, meat: 'venison', cuts: 4, hide: 2,
    coat: '#8a9cb0', belly: '#eef4fa', dark: '#3a4a60', ears: 'deer', tail: 'short', horns: 'crystal', hornColor: '#bfe8ff', runes: true, glow: '#7ad8ff', neck: 0.5, where: ['frost'], herd: [3, 6] },
  gazelle: { name: 'Sunflicker', shape: 'quad', len: 1.1, tall: 0.75, legs: 0.66, temper: 'shy', speed: 11, hp: 22, meat: 'venison', cuts: 2, hide: 1,
    coat: '#d8a04a', belly: '#fff0d0', dark: '#7a3a1a', ears: 'deer', tail: 'short', horn: 'spiral', streamers: true, glow: '#ffd23a', neck: 0.5, girth: 0.8, where: ['sun'], herd: [3, 6] },
  ibex: { name: 'Cragram', shape: 'quad', len: 1.4, tall: 0.9, legs: 0.55, temper: 'shy', speed: 8, hp: 35, meat: 'goat', cuts: 3, hide: 2,
    coat: '#7a7a80', belly: '#b8b8bc', dark: '#34343a', ears: 'goat', tail: 'short', horns: 'stone', plates: true, glow: '#ff9a5a', neck: 0.4, where: ['peaks', 'frost', 'warrens'], herd: [2, 4] },
  wild_goat: { name: 'Thornhorn', shape: 'quad', len: 1.2, tall: 0.75, legs: 0.55, temper: 'shy', speed: 7, hp: 28, meat: 'goat', cuts: 3, hide: 1,
    coat: '#5a4a5a', belly: '#9a8a9a', dark: '#2a1e2a', ears: 'goat', tail: 'short', horns: 'curve', crest: 'quills', glow: '#e07aff', neck: 0.4, where: ['warrens', 'heart'], herd: [2, 4] },
  wild_horse: { name: 'Wild Galemane', shape: 'quad', len: 2.3, tall: 1.5, legs: 0.58, temper: 'shy', speed: 12, hp: 80, meat: null, hide: 0,
    coat: '#5a6a8a', belly: '#7a8aa8', dark: '#1e2638', maneColor: '#e8f4ff', ears: 'horse', tail: 'long', mane: true, maneGlow: true, horn: 'crystal', wingfins: true, glow: '#8ad8ff', neck: 0.75, hooves: '#2a3448', where: ['heart', 'sun'], herd: [3, 6] },
  bison: { name: 'Boulderback', shape: 'quad', len: 3, tall: 1.8, legs: 0.48, temper: 'calm', speed: 8, hp: 160, meat: 'beef', cuts: 9, hide: 4,
    coat: '#4a3a3a', belly: '#3a2c2a', dark: '#1a1414', ears: 'cow', tail: 'tuft', horns: 'four', shell: 'stone', legs6: true, glow: '#ff7a3a', neck: 0.3, girth: 1.4, where: ['heart', 'frost'], herd: [3, 5] },
  camel: { name: 'Dunestrider', shape: 'quad', len: 3, tall: 1.9, legs: 0.66, temper: 'calm', speed: 7, hp: 120, meat: 'camel', cuts: 8, hide: 3,
    coat: '#c88a5a', belly: '#e0b088', dark: '#6a3a2a', ears: 'small', tail: 'tuft', humps: 2, legs6: true, frill: true, glow: '#5af0d8', neck: 0.95, neckUp: 0.35, girth: 1.05, where: ['sun'], herd: [2, 4] },
  duck: { name: 'Reedglider', shape: 'bird', len: 0.5, tall: 0.4, temper: 'shy', speed: 4, hp: 5, meat: 'poultry', cuts: 1, hide: 0,
    coat: '#3a6a6a', belly: '#a8d0c8', dark: '#e0902a', head: '#1e4a6a', plume: 'fin', glow: '#5affe0', where: ['mire', 'heart'], water: true, herd: [2, 5] },
  goose: { name: 'Fogwing', shape: 'bird', len: 0.8, tall: 0.7, temper: 'shy', speed: 5, hp: 9, meat: 'poultry', cuts: 2, hide: 0,
    coat: '#9aa0b0', belly: '#eceef4', dark: '#7a7088', head: '#5a5a70', longNeck: true, frill: true, streamers: true, glow: '#c8d0ff', where: ['mire', 'frost'], water: true, herd: [3, 6] },
  partridge: { name: 'Dustbobbin', shape: 'bird', len: 0.32, tall: 0.28, temper: 'shy', speed: 5, hp: 4, meat: 'poultry', cuts: 1, hide: 0,
    coat: '#a8784a', belly: '#e0c098', dark: '#5a3a2a', head: '#c8583a', plume: 'tuft', tails: 2, glow: '#ffa040', where: ['heart', 'sun', 'warrens'], herd: [3, 6] },
  // wild hunters that bite: their hides and fangs sell, but they carry no cell worth taking
  fox: { name: 'Emberbrush', shape: 'quad', len: 0.75, tall: 0.4, legs: 0.5, temper: 'shy', speed: 9, hp: 14, meat: null, hide: 1, fang: 1,
    coat: '#b8402a', belly: '#f0d8b0', dark: '#2a1218', ears: 'fox', tail: 'brush', tails: 2, tipGlow: true, glow: '#ff8a2a', snout: 1.3, neck: 0.3, girth: 0.75, where: ['heart', 'fae', 'frost'], woods: true, herd: [1, 1] },
  jackal: { name: 'Sandshade', shape: 'quad', len: 0.9, tall: 0.45, legs: 0.52, temper: 'shy', speed: 9, hp: 18, meat: null, hide: 1, fang: 1,
    coat: '#5a4a6a', belly: '#a898b0', dark: '#1a1424', ears: 'fox', tail: 'brush', crest: 'spines', glow: '#c08aff', snout: 1.25, neck: 0.3, girth: 0.75, where: ['sun', 'mire', 'warrens'], herd: [1, 2] },
  lynx: { name: 'Crag Prowler', shape: 'quad', len: 1.05, tall: 0.62, legs: 0.56, temper: 'fierce', speed: 9, hp: 40, atk: 1.0, meat: null, hide: 2, fang: 1,
    coat: '#7a8a8a', belly: '#d0dcd8', dark: '#1a2424', ears: 'fox', earBlades: true, tail: 'stub', tailSpike: true, claws: true, runes: true, glow: '#5affc8', snout: 0.8, neck: 0.3, girth: 0.85, where: ['peaks', 'frost', 'sun', 'fae'], herd: [1, 1] },
  wolf: { name: 'Ashfang', shape: 'quad', len: 1.3, tall: 0.8, legs: 0.55, temper: 'fierce', speed: 9, hp: 45, atk: 1.1, meat: null, hide: 2, fang: 2,
    coat: '#4a4448', belly: '#8a8288', dark: '#141214', ears: 'fox', tail: 'brush', tails: 2, boneMane: true, glow: '#ff5a3a', snout: 1.2, neck: 0.35, girth: 0.9, where: ['heart', 'frost', 'warrens', 'peaks'], woods: true, herd: [2, 4], night: true },
  bear: { name: 'Stonehide Brute', shape: 'quad', len: 2.2, tall: 1.2, legs: 0.42, temper: 'fierce', speed: 8, hp: 160, atk: 1.6, meat: null, hide: 4, fang: 2,
    coat: '#3e4a34', belly: '#2e3826', dark: '#14180e', ears: 'round', tail: 'stub', plates: true, moss: true, claws: true, glow: '#ffb03a', snout: 0.9, neck: 0.25, girth: 1.5, hump: 0.15, where: ['heart', 'frost', 'peaks'], woods: true, herd: [1, 1] },
  // kept on the farms: they belong to the farmer, so you charge and pet them, you don't hunt them
  horse: { name: 'Galemane', shape: 'quad', len: 2.4, tall: 1.6, legs: 0.58, temper: 'calm', speed: 6, hp: 90, meat: null, hide: 0, farm: true,
    coat: '#3a4a6a', belly: '#4a5a7a', dark: '#1a2234', maneColor: '#dff0ff', ears: 'horse', tail: 'long', mane: true, maneGlow: true, horn: 'crystal', wingfins: true, glow: '#7ac8ff', neck: 0.8, hooves: '#1a2234', where: ['farm'] },
  donkey: { name: 'Packling', shape: 'quad', len: 1.6, tall: 1.1, legs: 0.55, temper: 'calm', speed: 4, hp: 50, meat: null, hide: 0, farm: true,
    coat: '#6a7a6a', belly: '#c8d4c0', dark: '#2a3226', ears: 'donkey', fronds: true, tail: 'tuft', shell: 'pack', glow: '#b8f07a', neck: 0.55, where: ['farm'] },
  cow: { name: 'Bloomhorn', shape: 'quad', len: 2.4, tall: 1.4, legs: 0.48, temper: 'calm', speed: 3, hp: 110, meat: 'beef', cuts: 8, hide: 3, farm: true,
    coat: '#8a9a6a', belly: '#c8d0a8', dark: '#2a3020', ears: 'cow', tail: 'tuft', horns: 'short', hornColor: '#c8f0e8', moss: true, flowers: true, glow: '#7af0e0', neck: 0.35, girth: 1.3, where: ['farm'] },
  sheep: { name: 'Coilfleece', shape: 'quad', len: 1.3, tall: 0.8, legs: 0.42, temper: 'calm', speed: 4, hp: 30, meat: 'mutton', cuts: 3, hide: 1, farm: true,
    coat: '#c87a3a', belly: '#c87a3a', dark: '#2a2420', face: '#3a3040', ears: 'small', tail: 'short', wool: true, wire: true, glow: '#ffd27a', neck: 0.3, girth: 1.3, where: ['farm'] },
  goat: { name: 'Springhorn', shape: 'quad', len: 1.2, tall: 0.75, legs: 0.55, temper: 'calm', speed: 4, hp: 26, meat: 'goat', cuts: 3, hide: 1, farm: true,
    coat: '#d8d0e8', belly: '#f0ecf8', dark: '#5a5070', ears: 'goat', tail: 'short', horns: 'spiral', hornColor: '#a8e8ff', glow: '#a8e8ff', neck: 0.4, where: ['farm'] },
  chicken: { name: 'Sparkplume', shape: 'bird', len: 0.4, tall: 0.42, temper: 'calm', speed: 2.5, hp: 4, meat: 'poultry', cuts: 1, hide: 0, farm: true,
    coat: '#3a5a9a', belly: '#7a9ad8', dark: '#e0b040', head: '#3a5a9a', plume: 'spark', tails: 2, glow: '#ffe84a', where: ['farm'] },
  turkey: { name: 'Fanplume', shape: 'bird', len: 0.9, tall: 0.8, temper: 'calm', speed: 3, hp: 10, meat: 'poultry', cuts: 2, hide: 0, farm: true,
    coat: '#3a2e4a', belly: '#4a3a5a', dark: '#c8a08a', head: '#a8c0d8', fan: true, fanCrystal: true, plume: 'tuft', glow: '#c88aff', where: ['farm'] },
};

// What a hunter's bait draws in: the meat-eaters of the land (their meat is never eaten, but their
// hides and fangs sell). A body draws one bigger than itself if the land has one, so the bigger the
// bait, the bigger the beast that comes for it.
export function baitDraws(region, size) {
  const hunters = Object.entries(ANIMALS).filter(([, a]) => !a.farm && !a.meat && a.fang && a.where.includes(region));
  const bigger = hunters.filter(([, a]) => a.len > size);
  return (bigger.length ? bigger : hunters).map(([id]) => id);
}

// Wild animals by region; woodland kinds only where trees are thick
export function wildAnimalsAt(region, forest = 0, nearWater = false) {
  const out = [];
  for (const [id, a] of Object.entries(ANIMALS)) {
    if (a.farm || !a.where.includes(region)) continue;
    if (a.woods && forest < 0.35) continue;
    if (a.water && !nearWater) continue;
    const n = a.rare ? 1 : a.temper === 'fierce' ? 2 : 4; // how often it turns up (out of the others)
    for (let i = 0; i < n; i++) out.push(id);
  }
  return out;
}

// The farm animals in a farm's pens and yard
export const FARM_HERD = [['cow', 3], ['sheep', 5], ['goat', 3], ['horse', 2], ['donkey', 1], ['chicken', 6], ['turkey', 2]];
