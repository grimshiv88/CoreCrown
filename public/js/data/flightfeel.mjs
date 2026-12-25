// How a ridden dragon or wyvern feels in the air (Mohammed 2026-12-25, "Improve how ridden dragons
// fly"). Pure numbers, no three.js, so they can be tested (test/flightfeel.test.js).
//  - Take-off is a leap: it springs up off its legs (LAUNCH_VY) and beats hard for LAUNCH_S.
//  - It has weight: it takes a few seconds to reach full speed and longer to lose it (flightSpeed).
//  - Diving trades height for speed, climbing costs speed (diveBoost).
//  - It flares to land: near the ground its sink slows, nose up, so it touches down softly (flareSink).
//  - It banks into turns as much as speed and turn need, noses up and down with its real climb and
//    sink, and beats hard to climb or hover, glides between beats in level flight, and holds its
//    wings still (swept back in a steep dive) when it comes down (flightPose).

export const LAUNCH_VY = 14;  // m/s straight up the moment it leaves the ground
export const LAUNCH_S = 1;    // seconds of hard beats after take-off
export const FLARE_H = 12;    // m above the ground where it starts to flare when landing
export const SPEED_UP = 0.9;  // how quickly it gathers speed (per second)
export const SLOW_DOWN = 1.4; // and loses it
export const FLARE_SLOW = 3;  // losing speed in the flare, just before it lands

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// The fastest it may sink at `h` m above the ground while landing: gentler the lower it is.
export function flareSink(h) {
  return -(1.5 + Math.max(0, h) * 1.2);
}
// 0 high up, 1 at the ground: how far into its landing flare it is
export function flareAt(h) {
  return clamp(1 - Math.max(0, h) / FLARE_H, 0, 1);
}

// Speed `lean` (from -1 looking well down, to +1 looking well up) adds or takes away: a dive is up to
// 30% faster than level flight, a steep climb up to 20% slower.
export function diveBoost(lean) {
  return 1 + clamp(-lean, 0, 1) * 0.3 - clamp(lean, 0, 1) * 0.2;
}

// Its new forward speed after `dt` s, going from `now` towards `want` (m/s).
export function flightSpeed(now, want, dt, flare = 0) {
  const rate = want > now ? SPEED_UP : flare > 0.05 ? FLARE_SLOW : SLOW_DOWN;
  return now + (want - now) * Math.min(1, dt * rate);
}

// How it holds itself this frame. `s` is its own smoothed state (kept between frames, start with {}):
// v forward speed (m/s), vy climb or sink (m/s, + up), om turn rate (rad/s, + left), launch (s of
// take-off left), flare (0..1), t (s, for the rhythm of beats and glides).
// Gives { bank, pitch, flap, rate, tuck, look } for animateBeast:
//  bank  roll into the turn (rad, + the right wing up);  pitch  nose (rad, - up)
//  flap  how big the wingbeats are (0 = gliding, wings still);  rate  how fast they beat (x normal)
//  tuck  wings swept back in a steep dive (0..1);  look  the head turned into the turn (rad)
export function flightPose(s, { v = 0, vy = 0, om = 0, launch = 0, flare = 0, t = 0 }, dt) {
  const k = Math.min(1, dt * 4);
  s.v = (s.v ?? v) + (v - (s.v ?? v)) * k;
  s.vy = (s.vy ?? vy) + (vy - (s.vy ?? vy)) * k;
  s.om = (s.om ?? 0) + (clamp(om, -3, 3) - (s.om ?? 0)) * k;
  // banked as a real flier must be to turn at that speed (tan bank = speed x turn rate / g, softened),
  // and a little even hovering on the spot
  const bankTo = clamp(-Math.atan(s.v * s.om / 25 + s.om * 0.25), -0.8, 0.8);
  // the nose follows its real path up or down; up in the flare and the leap
  // (slow or hovering it stays nearer level: only a fast flier points its nose along a steep path)
  const pitchTo = clamp(-Math.atan2(s.vy, Math.max(25, s.v)) * Math.min(1, 0.4 + s.v / 60) - flare * 0.45 - (launch > 0 ? 0.2 : 0), -0.6, 0.55);
  const kk = Math.min(1, dt * 3);
  s.bank = (s.bank ?? 0) + (bankTo - (s.bank ?? 0)) * kk;
  s.pitch = (s.pitch ?? 0) + (pitchTo - (s.pitch ?? 0)) * kk;
  // effort: hard beats to leap, climb, hover and flare; in level flight a few beats then a glide
  // (about 60% beating); none on the way down
  const climb = clamp(s.vy / 15, 0, 1), dive = clamp(-s.vy / 25, 0, 1), hover = clamp(1 - s.v / 25, 0, 1);
  const cruise = Math.sin(t * 0.55) > -0.2 ? 0.75 : 0.12;
  const flapTo = Math.max(launch > 0 ? 1.3 : 0, climb * 1.25, hover * 0.95, flare * 1.2, cruise * (1 - dive));
  s.flap = (s.flap ?? flapTo) + (flapTo - (s.flap ?? flapTo)) * Math.min(1, dt * 2.5);
  return {
    bank: s.bank,
    pitch: s.pitch,
    flap: s.flap,
    rate: 0.8 + 0.5 * Math.max(climb, launch > 0 ? 1 : 0, flare) + 0.2 * hover,
    tuck: clamp((-s.vy - 30) / 40, 0, 1),
    look: clamp(s.om * 0.35, -0.5, 0.5),
  };
}

// Back to level once it has landed (bank and nose ease back, no beats).
export function settlePose(s, dt) {
  const kk = Math.min(1, dt * 4);
  s.bank = (s.bank ?? 0) * (1 - kk); s.pitch = (s.pitch ?? 0) * (1 - kk);
  s.v = 0; s.vy = 0; s.om = 0; s.flap = 0;
  return { bank: s.bank, pitch: s.pitch };
}
