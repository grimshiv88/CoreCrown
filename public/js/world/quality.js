// Graphics quality: how much of the world is drawn, and how sharply. Phones and tablets get a
// lighter setting so they stay cool and save battery; computers can see much further, and the
// strongest computers and the new consoles draw the most of all.
// 'auto' picks for the device (see data/device.mjs); the player can choose another in Settings.
import { thisDevice } from '../data/device.mjs';

// a phone or tablet (a touch screen with no fine pointer, or a mobile browser)
export const isMobile = () => ['phone', 'tablet'].includes(thisDevice().kind);
// short of memory: phones and tablets, and the consoles and TVs that start on Battery saver
export const isLean = () => isMobile() || (thisDevice().kind !== 'computer' && thisDevice().tier === 'low');

// crowdFar: townsfolk, guards and monsters further than this (metres) aren't drawn or animated;
// crowdMax: and never more than this many of them at once, the nearest first (see characters/crowd.js);
// detailFar: a city's small details (window frames, rails) further than this aren't drawn;
// cityFar: whole patches of a city (120 m squares) further than this aren't drawn.
// lights: how many lamps, fires and glows near you shine at once (see lightpool.js).
// rays: how finely the sun's rays are drawn (see sunrays.js); 0 = none, which costs nothing.
// drops: the most raindrops, snowflakes or grains of sand in the air at once (see weatherfx.js).
// farShadow: the size of the wide sun shadow beyond the sharp near one (0 = none; see world.js farSun).
// look: how strong the close-up looks are, 0 = off (see realism.js): rim light, soft light through
// leaves and skin, the fine detail of stone and wood, and the light on shallow water beds.
// land: [tile distance, grid detail] rings (a tile is 256 m; trimmed 2026-11-26 so the world draws
// less far and lags less: the fog thickens to match, so the edge is never seen). The nearest two must stay 64: the land you walk on,
// and the land around it where villages, huts and monsters stand, which would float over (or sink
// into) a coarser grid
export const QUALITY = {
  low: {
    name: 'Battery saver', pixelRatio: 1, shadows: false, shadowSize: 1024, fps: 30,
    lods: [[2, 64], [3, 16], [4, 8]], veg: 1, grass: 1, grassDensity: 0.4, nearTrees: 50, fog: 0.0006, crowdFar: 45, crowdMax: 16, detailFar: 50, cityFar: 300, lights: 4, rays: 0, drops: 500, farShadow: 0,
    look: { rim: 1, soft: 1, detail: 0, caustic: 0 },
  },
  medium: {
    name: 'Balanced', pixelRatio: 1.25, shadows: true, shadowSize: 1024, fps: 60,
    lods: [[2, 64], [3, 32], [5, 16], [8, 8]], veg: 2, grass: 1, grassDensity: 0.75, nearTrees: 90, fog: 0.00034, crowdFar: 75, crowdMax: 40, detailFar: 90, cityFar: 450, lights: 6, rays: 14, drops: 1500, farShadow: 0,
    look: { rim: 1, soft: 1, detail: 1, caustic: 1 },
  },
  high: {
    name: 'Far view', pixelRatio: 1.5, shadows: true, shadowSize: 2048, fps: 0,
    lods: [[2, 64], [4, 32], [7, 16], [11, 8]], veg: 3, grass: 2, grassDensity: 1, nearTrees: 140, fog: 0.00022, crowdFar: 100, crowdMax: 64, detailFar: 120, cityFar: 650, lights: 8, rays: 24, drops: 3000, farShadow: 2048,
    look: { rim: 1, soft: 1, detail: 1, caustic: 1 },
  },
  // the strongest computers and the new consoles: the sharpest picture, the finest shadows, thicker
  // grass, more lamps lit at once and the furthest view (the fog thins to match, so the edge of the
  // land is as hidden as on Far view)
  ultra: {
    name: 'Finest detail', pixelRatio: 2, shadows: true, shadowSize: 4096, fps: 0,
    lods: [[2, 64], [4, 32], [8, 16], [13, 8]], veg: 3, grass: 2, grassDensity: 1.3, nearTrees: 180, fog: 0.00019, crowdFar: 125, crowdMax: 80, detailFar: 160, cityFar: 850, lights: 10, rays: 32, drops: 5000, farShadow: 4096,
    look: { rim: 1, soft: 1, detail: 1, caustic: 1 },
  },
};
// from the most to the least drawn
export const TIERS = ['ultra', 'high', 'medium', 'low'];

// What Automatic chose for this device last time it had to lower the graphics to keep the game
// smooth: it starts there from then on, instead of lagging again first. Kept in this browser.
const LEARNT = 'ar.autoGraphics';
function learnt() {
  try { const v = localStorage.getItem(LEARNT); return QUALITY[v] ? v : null; } catch { return null; }
}
export function learnLower(key) { try { localStorage.setItem(LEARNT, key); } catch { /* private window */ } }
// one step less drawn than `key` (null at the bottom)
export const lowerTier = (key) => TIERS[TIERS.indexOf(key) + 1] || null;

export function pickQuality(choice) {
  // 'auto': what suits this device (its kind and graphics chip), or less if it had to come down here before
  let key = choice;
  if (!QUALITY[key]) {
    key = thisDevice().tier;
    const was = learnt();
    if (was && TIERS.indexOf(was) > TIERS.indexOf(key)) key = was;
  }
  return { key, auto: !QUALITY[choice], ...QUALITY[key] };
}

// On Automatic, the game watches how smoothly it runs and lowers the sharpness (fewer pixels to
// draw) when frames come too slowly, then raises it again once there is room. It never goes
// below 60% of the setting's sharpness, and it waits a few seconds between changes so the picture
// doesn't flicker. Returns the new scale (1 = the setting's own sharpness), or 'lower' when the
// game stays slow even at the lowest sharpness (or on a computer, where the sharpness can't drop
// below one dot per pixel: `canSharpen` false): then the whole setting should come down a step.
export function createSmoothness() {
  const floor = 0.6;
  let scale = 1, frames = 0, since = 0, goodFor = 0, slowSpans = 0, graceUntil = 0, stuckSpans = 0;
  return {
    get scale() { return scale; },
    // start counting afresh; `grace` also ignores the next few seconds (just after the world opens,
    // the browser is still tidying up from loading and a slow moment there is no sign of lag)
    reset(grace = false) { frames = 0; since = 0; goodFor = 0; slowSpans = 0; stuckSpans = 0; if (grace) graceUntil = performance.now() + 5000; },
    // after the setting came down a step: start again from its own sharpness
    restart() { scale = 1; this.reset(true); },
    // call once per drawn frame; `want` is the frames per second aimed for
    frame(now, want, canSharpen = true) {
      if (now < graceUntil) { since = 0; return null; }
      if (!since) { since = now; frames = 0; return null; }
      frames++;
      const span = now - since;
      if (span < 3000) return null;
      const fps = (frames * 1000) / span;
      since = now; frames = 0;
      if (span > 6000) return null; // the tab was hidden or the game paused: not a fair count
      // only lower the sharpness when it stays slow (two counts in a row), never for one hitch:
      // a lowered sharpness is what made the picture look blurry after a refresh
      if (fps < want * 0.75 && scale > floor && canSharpen) {
        goodFor = 0;
        if (++slowSpans < 2) return null;
        slowSpans = 0;
        scale = Math.max(floor, +(scale - 0.15).toFixed(2));
        return scale;
      }
      slowSpans = 0;
      // already as soft as it goes and still well under: four slow counts in a row (12 seconds or
      // more) bring the setting itself down, never one bad moment
      if (fps < want * 0.6) { goodFor = 0; if (++stuckSpans >= 4) { stuckSpans = 0; return 'lower'; } return null; }
      stuckSpans = 0;
      if (fps > want * 0.95 && scale < 1) {
        goodFor += span;
        if (goodFor >= 6000) { scale = Math.min(1, +(scale + 0.15).toFixed(2)); goodFor = 0; return scale; }
      } else goodFor = 0;
      return null;
    },
  };
}
