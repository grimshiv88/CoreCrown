// One square of the walk map (see pathing.js), made by Recast from the ground's triangles. Used
// in pathworker.js, away from the game, and on the page itself only where no worker can run.
// `lib`: vendor/recast-navigation.mjs (its init done). Gives back the square's bytes, or null
// when nothing in it is walkable.

const configs = new Map();
export function tileBytes(lib, job) {
  const key = JSON.stringify(job.recast);
  if (!configs.has(key)) configs.set(key, lib.buildTiledNavMeshRcConfig({ recastConfig: job.recast, navMeshBounds: job.bounds }).config);
  const rc = configs.get(key);
  const verts = new lib.VerticesArray(), tris = new lib.TrianglesArray(), chunky = new lib.RecastChunkyTriMesh();
  try {
    verts.copy(job.pos); tris.copy(job.idx);
    if (!chunky.init(verts, tris, job.idx.length / 3, 256)) return null;
    const res = lib.generateTileNavMeshData(verts, tris, rc, chunky, { x: job.tx, y: job.tz, bmin: job.bmin, bmax: job.bmax }, { buildBvTree: true });
    if (!res.success || !res.data) return null;
    const bytes = res.data.toTypedArray();
    res.data.destroy();
    return bytes;
  } finally {
    chunky.destroy(); verts.destroy(); tris.destroy();
  }
}
