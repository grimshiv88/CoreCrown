// The life of the sea: what swims in the salt water between the lands. None of it is a real creature
// of our world (the code keeps the old ids: turtle, dolphin, jellyfish, shark, great_shark). Shared by the game and the
// Rulebook. Sizes are in metres (`len` nose to tail).
//
// temper: 'calm'   swims about and leaves you alone (Islebacks, Glimmerfins: Glimmerfins come to swim
//                  beside a boat); it flees when hurt
//         'drift'  drifts where the water takes it and stings a swimmer who touches it (Lanternbells)
//         'fierce' hunts you: a swimmer always, and someone on a boat only if `boats` is set
//                  (a Razorfin can't reach a deck; a Sea Serpent or the Kraken can)
// shape:  how its body is built (world/seabody.js)
// open:   how far from the nearest land it lives, in metres [from, to]
// deep:   the least depth of water it keeps to (it never comes into the shallows)
// levels: its level grows with the distance from land, inside this range
// ride:   where its back is against the water's surface (above 0: it shows above the water)
// boss:   a great monster: far more health, harder blows, one at a time
// fights: gentle until it is struck, then it fights back
export const SEA = {
  turtle: { name: 'Isleback', shape: 'turtle', len: 1.4, temper: 'calm', speed: 2.2, hp: 60, levels: [1, 1], open: [30, 4000], deep: 2, ride: 0.05,
    shell: '#3a5a6a', skin: '#5a8a9a', coral: '#ff8ab0', glow: '#7affe0', drops: [] },
  dolphin: { name: 'Glimmerfin', shape: 'fish', len: 2.4, temper: 'calm', speed: 9, hp: 70, levels: [1, 1], open: [150, 30000], deep: 5, ride: 0.12, leaps: true, pod: [2, 4],
    back: '#3a5a8a', belly: '#d8e4f4', fin: 0.3, twinFin: true, stripes: true, glow: '#7ae8ff', drops: [] },
  jellyfish: { name: 'Lanternbell', shape: 'jelly', len: 0.7, temper: 'drift', speed: 0.5, hp: 20, atk: 0.6, levels: [3, 30], open: [20, 6000], deep: 1.5, ride: 0.12, pod: [2, 5],
    bell: '#e8a8d8', glow: '#ffd27a', lantern: true, drops: [['slime_gel', 0.6, 1, 2]] },
  shark: { name: 'Razorfin', shape: 'fish', len: 3.2, temper: 'fierce', speed: 7, hp: 55, atk: 1.2, levels: [8, 60], open: [200, 12000], deep: 3, ride: 0.15, notice: 40,
    back: '#4a5468', belly: '#e4e6ec', fin: 0.55, razor: true, blades: true, stripes: true, glow: '#ff6a5a', drops: [['shark_tooth', 0.8, 1, 3]] },
  great_shark: { name: 'Abyss Razorjaw', shape: 'fish', len: 6.5, temper: 'fierce', speed: 8, hp: 110, atk: 1.6, levels: [50, 180], open: [4000, 1e9], deep: 12, ride: 0.3, notice: 55,
    back: '#2a2e44', belly: '#c8ccd8', fin: 0.6, razor: true, blades: true, spots: true, glow: '#8a7aff', drops: [['shark_tooth', 1, 2, 5], ['pearl', 0.15, 1, 1]] },
  sea_serpent: { name: 'Sea Serpent', shape: 'serpent', len: 22, temper: 'fierce', speed: 7.5, hp: 220, atk: 1.8, levels: [40, 250], open: [3000, 1e9], deep: 15, ride: 0, notice: 80, boats: true, one: true,
    back: '#2a6a5a', belly: '#c8d8a8', crest: '#d85a3a', drops: [['serpent_fang', 1, 2, 4], ['sea_scale', 0.9, 1, 3], ['pearl', 0.3, 1, 2]] },
  kraken: { name: 'Deepcoil', shape: 'kraken', len: 16, temper: 'fierce', speed: 3.5, hp: 320, atk: 2.2, levels: [150, 400], open: [8000, 1e9], deep: 40, ride: 0, notice: 90, boats: true, one: true, boss: true, rare: 0.15,
    back: '#6a2a3a', belly: '#e0b8a8', drops: [['kraken_ink', 1, 2, 4], ['pearl', 1, 2, 5], ['sapphire', 0.6, 1, 3], ['moonstone', 0.4, 1, 2]] },
  // The Merfolk: the people of the underwater cities (data/seacities.mjs). Gentle, unless one of
  // them is struck: then the whole city turns on you. They live nowhere else (`city`).
  merfolk: { name: 'Tidekin', shape: 'merfolk', len: 2.3, temper: 'calm', fights: true, city: true, speed: 5, hp: 90, atk: 1.4, levels: [40, 250], open: [0, 1e9], deep: 6, ride: 0, notice: 45,
    skin: '#7fc8c0', back: '#2a7a8a', hair: '#1a3a4a', drops: [['pearl', 0.5, 1, 1]] },
};

// The level of a sea creature `open` metres from the nearest land
export function seaLevel(def, open) {
  const [lo, hi] = def.levels;
  return Math.max(lo, Math.min(hi, Math.round(lo + (open - def.open[0]) / 250)));
}
// What may turn up in water this far from land and this deep: ids, the commoner ones more than once
export function seaLifeAt(open, depth) {
  const out = [];
  for (const [id, d] of Object.entries(SEA)) {
    if (d.city || open < d.open[0] || open > d.open[1] || depth < d.deep) continue;
    if (d.rare) { if (Math.random() < d.rare) out.push(id); continue; }
    const n = d.temper === 'fierce' ? (d.one ? 1 : 2) : 2;
    for (let i = 0; i < n; i++) out.push(id);
  }
  return out;
}
