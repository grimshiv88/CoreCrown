// A small web server for the game's pages, for the lag test: serves `public/` as a static site,
// so the game runs in its preview mode (no database), and counts every file the browser fetched,
// with its size as sent and as it would travel compressed (gzip, as Vercel and most hosts send it).
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.wasm': 'application/wasm',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.ktx2': 'image/ktx2',
};
// (pictures, sounds, video and fonts are already packed: compressing them again saves nothing)
const PACKED = new Set(['.png', '.jpg', '.jpeg', '.webp', '.woff2', '.woff', '.mp3', '.ogg', '.mp4', '.webm', '.ktx2']);

function serve(root) {
  root = path.resolve(root);
  const sent = new Map(); // path -> { bytes, gzip }
  const gzipOf = new Map();
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(root, p);
    let stat = null;
    try { stat = file.startsWith(root + path.sep) && fs.statSync(file); } catch { /* not there */ }
    // (no game server here: /api/health answers 404, so the game plays in preview mode)
    if (!stat || !stat.isFile()) { res.writeHead(404); res.end(); return; }
    const ext = path.extname(file).toLowerCase();
    if (!gzipOf.has(file)) gzipOf.set(file, PACKED.has(ext) ? stat.size : zlib.gzipSync(fs.readFileSync(file), { level: 6 }).length);
    sent.set(p, { bytes: stat.size, gzip: gzipOf.get(file) });
    res.writeHead(200, { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Content-Length': stat.size, 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({
    url: `http://127.0.0.1:${server.address().port}/`,
    // what has been fetched since the last reset
    fetched() {
      let bytes = 0, gzip = 0;
      for (const f of sent.values()) { bytes += f.bytes; gzip += f.gzip; }
      const biggest = [...sent].sort((a, b) => b[1].gzip - a[1].gzip).slice(0, 8).map(([p, f]) => ({ path: p, kb: Math.round(f.gzip / 1024) }));
      return { files: sent.size, mb: round(bytes / 1048576), gzipMb: round(gzip / 1048576), biggest };
    },
    reset() { sent.clear(); },
    close() { server.closeAllConnections?.(); server.close(); },
  })));
}
const round = (n) => Math.round(n * 100) / 100;

module.exports = { serve };
