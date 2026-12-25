// Off switches for the big additions (physics, effects, path finding and the like). Each addition
// asks `featureOn('its-name')` before it loads or runs, and falls back to the game's own way when
// it is off. Switched off with ?off=name,name in the page's address (the lag test uses this to
// measure an addition's cost: tools/lagtest/run.js --off name), or for this browser with
// localStorage 'ar-off' = 'name,name'. 'all' switches every addition off.
const read = () => {
  let list = '';
  try { list = new URLSearchParams(location.search).get('off') || ''; } catch { /* no page address */ }
  try { list += `,${localStorage.getItem('ar-off') || ''}`; } catch { /* storage blocked */ }
  return new Set(list.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean));
};
const OFF = read();

export const featureOn = (name) => !OFF.has('all') && !OFF.has(String(name).toLowerCase());
