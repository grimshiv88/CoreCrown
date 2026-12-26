// The secret Core Power techniques (public/js/data/corepowers.mjs keeps only a placeholder for each:
// its power, level range and a teaser line). Their real names and how each is opened live only here
// on the server, so nobody can read them from the game's files. The website and the game ask the
// server for a name, and get it only once they may see it (server/corepowers.js).
//   move, mod: what it changes once opened (sent to its holder's game only)
//   need: { level } the power's own level; { uses: { move, n } } a move used that many times;
//         { artifact } bearing that Artifact (data/artifacts.mjs), fused with your core
const SECRET_TECH = {
  iv_disguise: { name: 'Disguise', teaser: 'Some say a master of light can wear another face.',
    how: 'Reach Invisibility level 60 and fade under the Light-Bend Cloak 300 times.', need: { level: 60, uses: { move: 'cp3', n: 300 } } },
  ff_fusion: { name: 'Aegis of the Gel Heart', teaser: 'A field that answers to something very old.',
    how: 'Bear the Gelheart Aegis and reach Force Field level 300: the field takes its shape and a wall reflects blows.', need: { level: 300, artifact: 'gelheart_aegis' }, move: 'cp2', mod: { secs: '+4', width: '+4', hp: '*2' } },
  gr_fusion: { name: 'Starfall Weight', teaser: 'Weight itself bows to one who holds the right relic.',
    how: 'Bear Nightfall, the Star-Forged Blade, and reach Gravity level 300.', need: { level: 300, artifact: 'nightfall' }, move: 'cp2', mod: { radius: '+4', pin: '+1' } },
  sp_fusion: { name: 'Tidecrown Fold', teaser: 'Somewhere a relic remembers every place at once.',
    how: 'Bear the Tidecrown and reach Space level 300.', need: { level: 300, artifact: 'tidecrown' }, move: 'cp3', mod: { dist: '*2' } },
  mt_fusion: { name: 'Heart of the Anvil', teaser: 'Iron older than the kingdoms waits for a worthy core.',
    how: 'Bear the Forgeheart Hammer and reach Metal level 300.', need: { level: 300, artifact: 'forgeheart_hammer' }, move: 'cp1', mod: { mult: '*1.5', reach: '+6' } },
  iv_fusion: { name: 'Moonless Veil', teaser: 'Light bends further for one who carries the right relic.',
    how: 'Bear the Moonpetal Staff and reach Invisibility level 300.', need: { level: 300, artifact: 'moonpetal_staff' }, move: 'cp3', mod: { secs: '*2' } },
};
module.exports = { SECRET_TECH };
