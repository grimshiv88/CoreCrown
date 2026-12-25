// Builds squares of the walk map away from the game (see pathing.js), so a frame never waits on Recast
import { tileBytes } from './pathtile.mjs';

let lib = null;
const ready = import('../../vendor/recast-navigation.mjs').then(async (m) => { await m.init(); lib = m; });
self.onmessage = async ({ data }) => {
  if (!lib) await ready;
  let bytes = null;
  try { bytes = tileBytes(lib, data); } catch { bytes = null; }
  self.postMessage({ key: data.key, gen: data.gen, size: data.size, bytes }, bytes ? [bytes.buffer] : []);
};
