// Pictures of items for the Codex website's catalogue cards: the game's own item pictures
// (public/js/characters/icons.js, the same ones the bag and shop make), rendered once in a headless
// browser and saved as small WebP files, so the website never builds 3D models just to show a list.
// Run again after items or their models change:  node tools/sitepics/make.js
// Writes public/site/media/items/<id>.webp and public/site/js/item-pictures.js (which ids have one).
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const PUBLIC = path.join(__dirname, '..', '..', 'public');
const OUT = path.join(PUBLIC, 'site', 'media', 'items');
const PAGE = `<!doctype html><meta charset="utf-8"><script type="importmap">{ "imports": { "three": "../vendor/three.module.js" } }</script><body></body>`;
const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.txt': 'text/plain', '.bin': 'application/octet-stream', '.glb': 'model/gltf-binary' };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('page error:', e.message));
  await page.route('https://game.test/**', (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/site/pictures.html') return route.fulfill({ body: PAGE, contentType: 'text/html' });
    const file = path.join(PUBLIC, decodeURIComponent(url.pathname));
    if (!file.startsWith(PUBLIC) || !fs.existsSync(file)) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ body: fs.readFileSync(file), contentType: TYPES[path.extname(file)] || 'application/octet-stream' });
  });
  await page.goto('https://game.test/site/pictures.html');
  const ids = await page.evaluate(async () => {
    const { ITEMS } = await import('../js/data/items.mjs');
    // (Skill Stones show their skill's crest, drawn on the page itself; gifts are wrapped boxes)
    return Object.keys(ITEMS).filter((id) => !['stone', 'gift'].includes(ITEMS[id].kind) && !ITEMS[id].base);
  });
  const have = [];
  for (const id of ids) {
    const url = await page.evaluate(async (id) => {
      const { itemIcon } = await import('../js/characters/icons.js');
      const png = itemIcon(id, 0);
      if (!png) return null;
      // PNG -> WebP at the same 256 px
      const img = new Image();
      img.src = png;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width; c.height = img.height;
      c.getContext('2d').drawImage(img, 0, 0);
      return c.toDataURL('image/webp', 0.82);
    }, id);
    if (!url) continue;
    fs.writeFileSync(path.join(OUT, `${id}.webp`), Buffer.from(url.split(',')[1], 'base64'));
    have.push(id);
  }
  await browser.close();
  have.sort();
  fs.writeFileSync(path.join(PUBLIC, 'site', 'js', 'item-pictures.js'),
    `// Items with a picture in media/items/<id>.webp (written by tools/sitepics/make.js: run it again after items change)\nexport const PICTURES = new Set(${JSON.stringify(have)});\n`);
  console.log(`${have.length} of ${ids.length} items have a picture`);
})();
