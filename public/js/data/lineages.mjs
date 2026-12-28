// Lineages: the bloodlines within the horned folk (Beastkin) and the Giants. Shared by the browser
// and the server. Everyone is born to their race's base lineage; Commoners may take one of the
// lesser lineages, Nobles one of the noble lineages (see the Rulebook, "Lineages").
// No lineage has any animal part: horns, crests, stone and glowing Core lines only.
//
// Each lineage sets the look the body builder reads:
//   build  body plan changes (height in metres, bulk, muscle, shoulders)
//   horns  { count: 1 | 2, len, curve, sweep, spread, thick, from: 'brow' | 'temple', branch }
//   glow   colour of the Core lines and horn tips;  eyes  default eye colour
//   hair   default hair colour;  horn  horn colour;  skin  default skin tone
export const LINEAGE_RANKS = ['base', 'common', 'noble'];

export const LINEAGES = {
  beastkin: {
    // everyone is born a Kin
    kin:       { rank: 'base', name: 'Kin', blurb: 'The common horned folk: two short horns and faint Core lines.',
                 build: { height: 1.85, bulk: 0.97, muscle: 0.55 },
                 horns: { count: 2, len: 0.55, curve: 0.35, sweep: 0.5, spread: 0.42, thick: 1, from: 'brow' },
                 glow: '#ff9a4a', eyes: '#e0a040', hair: '#3a2a26', horn: '#2a2228', skin: '#e6c4a6' },
    // lesser lineages, open to Commoners
    swifthorn: { rank: 'common', name: 'Swifthorn', blurb: 'Lean and light, horns swept flat for speed.',
                 build: { height: 1.86, bulk: 0.92, muscle: 0.5 },
                 horns: { count: 2, len: 0.7, curve: 0.15, sweep: 0.95, spread: 0.4, thick: 0.8, from: 'temple' },
                 glow: '#7ad6ff', eyes: '#6ab8e0', hair: '#2a2c36', horn: '#30343c', skin: '#ecd0b6' },
    ironhorn:  { rank: 'common', name: 'Ironhorn', blurb: 'Sturdy, with thick blunt horns like old iron.',
                 build: { height: 1.88, bulk: 1.06, muscle: 0.68, shoulders: 1.06 },
                 horns: { count: 2, len: 0.5, curve: 0.3, sweep: 0.35, spread: 0.5, thick: 1.35, from: 'brow' },
                 glow: '#d0a060', eyes: '#b08850', hair: '#4a3a30', horn: '#4a4648', skin: '#d8b090' },
    duskhorn:  { rank: 'common', name: 'Duskhorn', blurb: 'Quiet and watchful, one horn half hidden by the hair.',
                 build: { height: 1.83, bulk: 0.94, muscle: 0.5 },
                 horns: { count: 1, len: 0.65, curve: 0.1, sweep: 0.45, spread: 0, thick: 0.85, from: 'brow' },
                 glow: '#8a7ad0', eyes: '#8070b0', hair: '#1e1c26', horn: '#26222e', skin: '#e2c8b4' },
    // noble lineages
    hornblade: { rank: 'noble', name: 'Hornblade', blurb: 'Proud blade-masters with two long black horns sweeping back.',
                 build: { height: 1.9, bulk: 0.95, muscle: 0.6 },
                 horns: { count: 2, len: 1.15, curve: 0.55, sweep: 0.8, spread: 0.36, thick: 1, from: 'brow', branch: true },
                 glow: '#ff4a3a', eyes: '#e8302a', hair: '#b8322a', horn: '#141216', skin: '#eccaae' },
    ogre:      { rank: 'noble', name: 'Cragmaul', blurb: 'Broad, calm and immensely strong, with two short thick horns.',
                 build: { height: 2.05, bulk: 1.18, muscle: 0.9, shoulders: 1.14 },
                 horns: { count: 2, len: 0.6, curve: 0.25, sweep: 0.25, spread: 0.55, thick: 1.6, from: 'brow' },
                 glow: '#ff8a2a', eyes: '#e0902a', hair: '#5a2a7a', horn: '#e8dcc4', skin: '#d6a888' },
    shade:     { rank: 'noble', name: 'Shade', blurb: 'Silent and cool, one thin straight horn; their Core lines fade in shadow.',
                 build: { height: 1.8, bulk: 0.9, muscle: 0.52 },
                 horns: { count: 1, len: 0.9, curve: 0.05, sweep: 0.3, spread: 0, thick: 0.7, from: 'brow' },
                 glow: '#4a6aff', eyes: '#a890e0', hair: '#16181e', horn: '#0e1016', skin: '#e8d4c4' },
    stormhorn: { rank: 'noble', name: 'Stormhorn', blurb: 'Restless and crackling, jagged horns tipped with sparking crystal.',
                 build: { height: 1.87, bulk: 0.94, muscle: 0.58 },
                 horns: { count: 2, len: 0.95, curve: 0.2, sweep: 0.6, spread: 0.46, thick: 0.95, from: 'temple', jagged: true, crystal: true, branch: true },
                 glow: '#4ad8ff', eyes: '#3ac0ff', hair: '#e8eef4', horn: '#262c3a', skin: '#e4ccb8' },
    emberhorn: { rank: 'noble', name: 'Emberhorn', blurb: 'Warm, steady guardians with crescent horns that glow from within.',
                 build: { height: 1.86, bulk: 1.0, muscle: 0.58 },
                 horns: { count: 2, len: 0.85, curve: 1.15, sweep: 0.2, spread: 0.5, thick: 1.1, from: 'temple' },
                 glow: '#ffb02a', eyes: '#f0b030', hair: '#8a3a1a', horn: '#5a2a1a', skin: '#e8c0a0' },
  },
  // Giants: stone titans. build as above; skin = face and hand stone, plate = the plate stone,
  // crest: 'spines' | 'slate' | 'ice' | 'magma' | 'crystal' | 'moss' | 'none'; tusks 0-1
  giant: {
    stoneborn:   { rank: 'base', name: 'Stoneborn', blurb: 'The common stone colossi: smooth plates and faint seams.',
                   build: { height: 4.0, bulk: 1.28, muscle: 0.72, shoulders: 1.18 }, crest: 'spines',
                   skin: '#8d877c', plate: '#6f6a62', glow: '#e0a050', eyes: '#ffb04a', tusks: 0.5 },
    fieldstone:  { rank: 'common', name: 'Fieldstone', blurb: 'Weathered brown stone, patient and plain.',
                   build: { height: 3.95, bulk: 1.3, muscle: 0.7, shoulders: 1.16 }, crest: 'spines',
                   skin: '#9a8670', plate: '#7a6a56', glow: '#d8b070', eyes: '#ffc070', tusks: 0.4 },
    slatehide:   { rank: 'common', name: 'Slatehide', blurb: 'Thin layered slate plates, dark and sharp-edged.',
                   build: { height: 4.05, bulk: 1.22, muscle: 0.74, shoulders: 1.2 }, crest: 'slate',
                   skin: '#6e7378', plate: '#4a5058', glow: '#90a8c0', eyes: '#a8d0ff', tusks: 0 },
    ironvein:    { rank: 'common', name: 'Ironvein', blurb: 'Grey stone with veins of rust-red ore.',
                   build: { height: 4.0, bulk: 1.32, muscle: 0.78, shoulders: 1.2 }, crest: 'spines',
                   skin: '#7e7a76', plate: '#5e5652', glow: '#d06a40', eyes: '#ff8a50', tusks: 0.6, veins: '#9a4a2a' },
    graniteborn: { rank: 'noble', name: 'Graniteborn', blurb: 'The classic mountain colossus, a crest of stone spines.',
                   build: { height: 4.0, bulk: 1.34, muscle: 0.85, shoulders: 1.24 }, crest: 'spines',
                   skin: '#9a958c', plate: '#7c766c', glow: '#ffb040', eyes: '#ffb040', tusks: 0.7, speckle: true },
    rimeborn:    { rank: 'noble', name: 'Rimeborn', blurb: 'Cold and patient, pale plates edged with ice crystals.',
                   build: { height: 4.1, bulk: 1.26, muscle: 0.8, shoulders: 1.2 }, crest: 'ice',
                   skin: '#b4c4cc', plate: '#d8e6ee', glow: '#8ae0ff', eyes: '#8ae0ff', tusks: 0.3, ice: true },
    magmaborn:   { rank: 'noble', name: 'Magmaborn', blurb: 'Fierce, black basalt plates with glowing cracks between them.',
                   build: { height: 3.9, bulk: 1.3, muscle: 0.9, shoulders: 1.22 }, crest: 'magma',
                   skin: '#3a3434', plate: '#1e1a1a', glow: '#ff6a1a', eyes: '#ff7a1a', tusks: 0.6, cracks: true },
    crystalborn: { rank: 'noble', name: 'Crystalborn', blurb: 'Wise and bright, plates of clear crystal over the shoulders.',
                   build: { height: 3.8, bulk: 1.2, muscle: 0.7, shoulders: 1.16 }, crest: 'crystal',
                   skin: '#8a8496', plate: '#c8b0ff', glow: '#b080ff', eyes: '#d0b0ff', tusks: 0, crystalPlates: true },
    grovewarden: { rank: 'noble', name: 'Grovewarden', blurb: 'Gentle keepers of the land, mossy stone with small plants in the seams.',
                   build: { height: 4.2, bulk: 1.3, muscle: 0.75, shoulders: 1.2 }, crest: 'moss',
                   skin: '#7e8270', plate: '#5e6a50', glow: '#7ad060', eyes: '#a0f070', tusks: 0.3, moss: '#4a7a34' },
  },
};

export const BASE_LINEAGE = { beastkin: 'kin', giant: 'stoneborn' };

export const hasLineages = (raceId) => !!LINEAGES[raceId];

// The lineage a look asks for, or the race's base one
export function lineageOf(raceId, look = {}) {
  const set = LINEAGES[raceId];
  if (!set) return null;
  const id = set[look.lineage] ? look.lineage : BASE_LINEAGE[raceId];
  return { id, ...set[id] };
}

// Which lineages a character of this social standing may take (Noble > Commoner > Lowborn)
export function lineagesFor(raceId, standing = 'commoner') {
  const set = LINEAGES[raceId];
  if (!set) return [];
  const ranks = standing === 'noble' ? ['base', 'common', 'noble'] : standing === 'lowborn' ? ['base'] : ['base', 'common'];
  return Object.keys(set).filter((id) => ranks.includes(set[id].rank));
}
