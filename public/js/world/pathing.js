// Finding the way round walls and buildings, for monsters and townsfolk.
//
// Recast Navigation (vendor/recast-navigation.mjs: recast-navigation-js, MIT; Recast & Detour,
// zlib) builds a walk map (a "navmesh") of the ground round you, one TILE-metre square at a time.
// A square is made from the same things that stop a body: wherever `openAt` says there is a wall,
// a fence, a tree, a rock or water is a hole in it, and Recast leaves out ground steeper than 45°
// (a cliff: only players climb) and steps higher than a knee. Someone going somewhere asks
// `steer` for the way and walks corner to corner along it, round a house and through its gate,
// instead of only sidestepping whatever is right in front of them (that is still how they keep
// out of each other's way, and round anything the map doesn't know of).
//
// The library (~750 KB, its WebAssembly built in) is fetched only once you are in the world.
// Until it is ready, and wherever no square is built (far off, in a cave, inside a building, on a
// tower's floors), `steer` gives back null and everyone walks as before.
//
// Lag: the ground of a square is looked at on the page, a few rows a frame (LOOK_MS), and Recast
// builds it in pathworker.js, away from the game; only putting the finished square into the map
// happens here (well under a millisecond). Squares are built nearest first and let go once you
// are far from them, so at most (2 * KEEP + 1)² are held. Each walker works its way out again only
// when its way is AGE seconds old or its goal has moved, and only QUERIES ways a frame.

const TILE = 15; // m on a side of one square: a whole number of Recast cells (bigger squares cost Recast far more than they save)
const SAMPLE = 0.5; // m between the points `openAt` is asked about
const NEAR = 5; // squares built round you each way (11 × 11: 165 m across)
const KEEP = 7; // squares further off than this are let go
const LOOK_MS = 1.5; // ms a frame spent looking at the ground for the next square
const IN_FLIGHT = 2; // squares being built in the worker at once
const AGE = 0.8; // s a worked-out way is followed before it is worked out again
const MOVED = 1.5; // m the goal may move before the way is worked out again
const QUERIES = 10; // ways worked out a frame at most
const REACHED = 0.6; // m from a corner that counts as at it
const SETTLE = 1500; // ms after the last change in a square (a wall built, a city finished) before it is built again
const SPAN = 256; // squares across the map's whole extent; it starts again round you near its edge

// Recast's settings, in its own cells (see recastnavigation's docs)
const CS = 0.3, CH = 0.2;
const RECAST = {
  cs: CS, ch: CH,
  tileSize: Math.round(TILE / CS),
  walkableSlopeAngle: 45, // (footing.mjs STEEP: 45° and over is a cliff)
  walkableHeight: Math.ceil(1.6 / CH),
  walkableClimb: Math.floor(0.6 / CH), // (a step or a porch, not a wall)
  walkableRadius: 1, // (and the holes already reach past the walls by up to SAMPLE: see geometry)
  maxEdgeLen: Math.round(12 / CS),
  maxSimplificationError: 1.3,
  minRegionArea: 6,
  mergeRegionArea: 20,
  maxVertsPerPoly: 6,
  detailSampleDist: 6,
  detailSampleMaxError: 1,
};
// Two maps from the same look at the ground: one for bodies of everyday size, and one for the big
// ones (a giant, a troll, an evolved monster lord) that keeps ROOM m clear of every wall, so a big
// body is never led into a gap only a small one fits through
const BIG = 0.8; // m: a body of a wider radius than this uses the big map
const ROOM = 1.2; // m the big map keeps clear of walls (the holes already give everyday bodies their room)
const SIZES = [RECAST, { ...RECAST, walkableRadius: Math.ceil(ROOM / CS) }];
const BORDER = (SIZES[1].walkableRadius + 3) * CS; // (Recast's own padding round a square, the wider one)
const HALF = { x: 3, y: 6, z: 3 }; // how far off the map a start or goal may be and still be found on it

// `openAt(x, z)`: the height of the ground a body could stand on at (x, z), or null where it can't
// (inside a wall, fence, tree or rock, or in water). `load`: gives the library. `worker`: makes the
// worker that builds squares (null: build them on the page, as the tests do).
export function createPathing({ openAt, load = () => import('../../vendor/recast-navigation.mjs'), worker = () => new Worker(new URL('./pathworker.js', import.meta.url), { type: 'module' }) }) {
  let R = null, loading = false, tile = null; // the library, and pathtile.mjs for building on the page
  let builder = null, onPage = !worker;
  let maps = null, orig = null, bounds = null, gen = 0; // maps[size]: { mesh, query }
  const tiles = new Map(); // key(tx, tz) → { x, z, refs: [per size], changed } (ref 0: being built, or nothing walkable in it)
  let flying = 0, queries = 0;
  const key = (tx, tz) => tx * 4096 + tz; // (a number, not a string: asked for every walker every frame)
  const stats = { built: 0, lookMs: 0, addMs: 0 };

  function start(x, z) {
    clear();
    const half = (SPAN / 2) * TILE;
    orig = { x: Math.floor(x / TILE) * TILE - half, y: -2000, z: Math.floor(z / TILE) * TILE - half };
    bounds = [[orig.x, orig.y, orig.z], [orig.x + SPAN * TILE, 6000, orig.z + SPAN * TILE]];
    maps = SIZES.map(() => {
      const mesh = new R.NavMesh();
      // up to 512 squares at once (KEEP 7 holds 225), 8,192 shapes each
      const params = R.NavMeshParams.create({ orig: { ...orig }, tileWidth: TILE, tileHeight: TILE, maxTiles: 512, maxPolys: 1 << 13 });
      if (!mesh.initTiled(params)) { mesh.destroy(); return null; }
      return { mesh, query: new R.NavMeshQuery(mesh) };
    });
    if (maps.includes(null)) clear();
  }
  function clear() {
    for (const m of maps || []) { m?.query.destroy(); m?.mesh.destroy(); }
    maps = null; tiles.clear(); look = null;
    gen++; flying = 0; // (squares still in the worker are thrown away when they come back)
  }

  // The ground of one square (and a little round it, so the squares join) as triangles: a patch
  // of ground between four open points is walkable; anything else is left out, a hole. Looking at
  // the ground costs a few milliseconds a square, so it is done a few rows a frame (LOOK_MS).
  // (a square built again keeps its old ref, walked on until the new one is in)
  let look = null;
  function begin(tx, tz) {
    const k = key(tx, tz);
    const t = tiles.get(k) || { x: tx, z: tz, refs: SIZES.map(() => 0) };
    t.changed = 0;
    tiles.set(k, t);
    const pad = BORDER + SAMPLE, n = Math.ceil((TILE + pad * 2) / SAMPLE) + 1;
    look = { k, t, gen, tx, tz, n, j: 0, x0: orig.x + tx * TILE - pad, z0: orig.z + tz * TILE - pad, pos: new Float32Array(n * n * 3), open: new Uint8Array(n * n), lo: Infinity, hi: -Infinity };
  }
  function lookOn(t0) {
    const L = look, { n, pos, open } = L;
    while (L.j < n) {
      for (let i = 0, k = L.j * n; i < n; i++, k++) {
        const x = L.x0 + i * SAMPLE, z = L.z0 + L.j * SAMPLE, y = openAt(x, z);
        pos[k * 3] = x; pos[k * 3 + 1] = y ?? NaN; pos[k * 3 + 2] = z;
        if (y != null) { open[k] = 1; if (y < L.lo) L.lo = y; if (y > L.hi) L.hi = y; }
      }
      L.j++;
      if (performance.now() - t0 > LOOK_MS) break;
    }
    if (L.j < n) return;
    look = null;
    if (L.gen !== gen || tiles.get(L.k) !== L.t) return; // (let go, or the map started again, meanwhile)
    if (L.lo === Infinity) { unref(L.t); return; }
    for (let k = 0; k < n * n; k++) if (!open[k]) pos[k * 3 + 1] = L.lo; // (the holes' points are never used)
    const tri = [];
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
      const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
      if (open[a] && open[b] && open[c] && open[d]) tri.push(a, c, b, b, c, d); // (wound to face up)
    }
    if (!tri.length) { unref(L.t); return; }
    const idx = new Uint32Array(tri);
    // (Recast keeps heights in 8,191 steps of CH, so a square's box hugs its own ground)
    const bmin = [orig.x + L.tx * TILE, L.lo - 2, orig.z + L.tz * TILE], bmax = [bmin[0] + TILE, L.hi + 4, bmin[2] + TILE];
    SIZES.forEach((recast, size) => {
      const job = { key: L.k, gen, size, tx: L.tx, tz: L.tz, bmin, bmax, recast, bounds, pos, idx };
      if (onPage) { put(L.k, gen, size, tile.tileBytes(R, job)); return; }
      flying++;
      builder.postMessage(job, size === SIZES.length - 1 ? [pos.buffer, idx.buffer] : []); // (copied for all but the last)
    });
  }
  // a finished square from the worker (or the page): into the map, unless the map has started
  // again since, or you have gone far from it
  function put(k, g, size, bytes) {
    const t = tiles.get(k);
    if (g !== gen || !t) return;
    unrefOne(t, size);
    if (!bytes) return;
    const t0 = performance.now();
    const data = new R.UnsignedCharArray();
    data.copy(bytes);
    const added = maps[size].mesh.addTile(data, R.Detour.DT_TILE_FREE_DATA, 0); // (the map owns the bytes now)
    if (R.statusFailed(added.status)) data.destroy();
    else t.refs[size] = added.tileRef;
    stats.built++;
    stats.addMs += performance.now() - t0;
  }
  function unrefOne(t, size) {
    if (t.refs[size]) maps[size].mesh.removeTile(t.refs[size]);
    t.refs[size] = 0;
  }
  function unref(t) { for (let s = 0; s < SIZES.length; s++) unrefOne(t, s); }
  // Something solid was put up or taken away round (x, z) (r: its size): the squares it touches are
  // built again once things there have settled
  function changed(x, z, r = 0) {
    if (!maps) return;
    const now = performance.now();
    const x0 = Math.floor((x - r - BORDER - SAMPLE - orig.x) / TILE), x1 = Math.floor((x + r + BORDER + SAMPLE - orig.x) / TILE);
    const z0 = Math.floor((z - r - BORDER - SAMPLE - orig.z) / TILE), z1 = Math.floor((z + r + BORDER + SAMPLE - orig.z) / TILE);
    for (let tx = x0; tx <= x1; tx++) for (let tz = z0; tz <= z1; tz++) { const t = tiles.get(key(tx, tz)); if (t) t.changed = now; }
  }
  function makeBuilder() {
    try {
      builder = worker();
      builder.onmessage = ({ data }) => { if (data.gen === gen) flying--; put(data.key, data.gen, data.size, data.bytes); };
      builder.onerror = (e) => { e.preventDefault?.(); builder.terminate(); builder = null; toPage(); };
    } catch { builder = null; toPage(); }
  }
  // no worker here (or it failed): squares are built on the page, which costs a frame some milliseconds each
  function toPage() {
    onPage = true;
    import('./pathtile.mjs').then((m) => { tile = m; for (const [k, t] of tiles) if (!t.refs[0]) tiles.delete(k); flying = 0; });
  }

  // Each frame: you are at (x, z) (`off`: in a cave, inside a building, or anywhere no map is
  // wanted). Lets go of far squares and starts the nearest missing one.
  function update(x, z, off = false) {
    queries = 0;
    if (!R) {
      if (!loading) {
        loading = true;
        load().then(async (lib) => {
          await lib.init();
          if (onPage) tile = await import('./pathtile.mjs'); else makeBuilder();
          R = lib;
        }).catch((e) => console.warn('Way-finding is off:', e?.message || e));
      }
      return;
    }
    if (off) return;
    const half = (SPAN / 2) * TILE;
    if (!maps || Math.abs(x - orig.x - half) > half - TILE * (KEEP + 2) || Math.abs(z - orig.z - half) > half - TILE * (KEEP + 2)) start(x, z);
    if (!maps || (onPage && !tile)) return;
    const cx = Math.floor((x - orig.x) / TILE), cz = Math.floor((z - orig.z) / TILE);
    for (const [k, t] of tiles) {
      if (Math.abs(t.x - cx) <= KEEP && Math.abs(t.z - cz) <= KEEP) continue;
      unref(t);
      tiles.delete(k);
    }
    const t0 = performance.now();
    if (!look && (onPage || flying < IN_FLIGHT * SIZES.length)) next(cx, cz, t0);
    if (look) { lookOn(t0); stats.lookMs += performance.now() - t0; }
  }
  // the nearest square not built yet; when every square near is built, the one that changed
  // longest ago, once it has settled
  function next(cx, cz, now) {
    for (let ring = 0; ring <= NEAR; ring++) {
      for (let dz = -ring; dz <= ring; dz++) for (let dx = -ring; dx <= ring; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== ring || tiles.has(key(cx + dx, cz + dz))) continue;
        begin(cx + dx, cz + dz);
        return;
      }
    }
    let old = null;
    for (const t of tiles.values()) if (t.changed && now - t.changed > SETTLE && (!old || t.changed < old.changed)) old = t;
    if (old) begin(old.x, old.z);
  }
  // Is there walk map under (x, z)?
  function covered(x, z) {
    if (!maps) return false;
    return tiles.get(key(Math.floor((x - orig.x) / TILE), Math.floor((z - orig.z) / TILE)))?.refs[0] > 0;
  }

  // The heading (as Math.atan2(dx, dz)) for walker `w` at (x, y, z) going to (gx, gz), or null
  // where the map can't help (it walks straight at it, as before). The way is kept on `w.nav`.
  // (y: the height of its feet; left out, the ground's there. r: how wide it is, as a radius)
  const from = { x: 0, y: 0, z: 0 }, goal = { x: 0, y: 0, z: 0 };
  function steer(w, x, y, z, gx, gz, now, r = 0) {
    if (!covered(x, z)) { w.nav = null; return null; }
    const map = maps[r > BIG ? 1 : 0];
    let nav = w.nav;
    if ((!nav || nav.map !== map || now - nav.t > AGE || Math.abs(nav.gx - gx) + Math.abs(nav.gz - gz) > MOVED) && queries < QUERIES) {
      queries++;
      from.x = x; from.y = y ?? openAt(x, z) ?? 0; from.z = z;
      goal.x = gx; goal.y = from.y; goal.z = gz;
      const way = map.query.computePath(from, goal, { halfExtents: HALF, maxPathPolys: 128, maxStraightPathPoints: 24 });
      nav = w.nav = { map, t: now, gx, gz, pts: way.success && way.path.length > 1 ? way.path : null, i: 1 };
    }
    if (!nav?.pts || nav.map !== map) return null;
    // on to the next corner once at this one
    const pts = nav.pts;
    while (nav.i < pts.length - 1 && Math.hypot(pts[nav.i].x - x, pts[nav.i].z - z) < REACHED) nav.i++;
    const p = pts[nav.i], dx = p.x - x, dz = p.z - z;
    return dx * dx + dz * dz < 0.01 ? null : Math.atan2(dx, dz);
  }

  return { update, steer, covered, changed, clear, get ready() { return !!maps; }, get stats() { return { ...stats, tiles: tiles.size }; } };
}
