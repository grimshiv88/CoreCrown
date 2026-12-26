// What the website's catalogue (the Codex) shows to whom. Basic things are open to everyone. Things
// for high levels show as "???" until a signed-in player is close enough to reach them, and then in
// full, with how to get them. Secret things (marked `secret: true` in the game's data: secret
// techniques, rare skills, artifact and core combinations) never show how they are got: a signed-in
// player in range sees only the name and a line about it; everyone else sees "???".
export const HIGH_FROM = 100;   // a thing needing this level or more is a high-level thing
export const IN_RANGE = 20;     // seen in full from this many levels below what it needs

// viewer: null when signed out, else { level }. Returns 'full', 'teaser' or 'hidden'.
export function sight(entry, viewer) {
  const need = entry.level ?? 0;
  const near = !!viewer && (viewer.level || 1) >= need - IN_RANGE;
  if (entry.secret) return near ? 'teaser' : 'hidden';
  if (need < HIGH_FROM) return 'full';
  return near ? 'full' : 'hidden';
}
