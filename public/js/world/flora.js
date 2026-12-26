// The trees, rocks and reeds of all the land near you are drawn through one InstancedMesh2
// (vendor/instanced-mesh.mjs) per shape, not one InstancedMesh per kind in every quarter of every
// tile. Measured 2026-12-26 in a deep wood: the old way was ~850 draw calls a frame, most of them a
// dozen far trees each, ~2.5 ms of the game's own code every frame; and every tree of a quarter
// that reached into view was drawn, those behind you too (1.1 million of 3.1 million triangles).
// Each pool here checks tree by tree what is in view (through a bounding volume tree, so whole
// hidden stretches are passed over at once) and picks each tree's build by its own distance: every
// leaf close by, the lighter build further on, the plain stand-in far off. In the sun's shadow pass
// the trees wear their lighter build (only those in the shadow's own box, ~45 m round you, are drawn).
// Grass stays one InstancedMesh per tile (scenery.js): checking its ~25,000 tufts one by one cost
// more of the game's time (~1 ms a frame) than drawing a third more tufts costs the graphics card.
// The tiles keep their own InstancedMesh (never drawn) with every tree's place and colour: felling,
// fires and levelled land change those, and the changes are copied here (sync).
import * as THREE from 'three';
import { InstancedMesh2 } from '../../vendor/instanced-mesh.mjs';

const m4 = new THREE.Matrix4(), col = new THREE.Color();
// a place scaled to nothing (a broken bush, a tree on land that was cleared) is left out
const gone = (a, o) => a[o] === 0 && a[o + 1] === 0 && a[o + 2] === 0;

export function floraPools() {
  const group = new THREE.Group();
  const pools = new Map(); // key -> InstancedMesh2

  // `spec`: key, geo, mat, depth (the leaves' shadow material), mid and lo (the lighter builds),
  // full and far (metres from where the lighter and the plain builds take over), size (instances
  // to make room for at first). Everything casts shadows; a tree's are of its lighter build.
  function poolFor(spec) {
    let p = pools.get(spec.key);
    if (p) return p;
    p = new InstancedMesh2(spec.geo, spec.mat, { capacity: spec.size || 2048 });
    p.frustumCulled = false; // (it culls tree by tree itself; the bounding sphere of all of them would only cost)
    p.castShadow = p.receiveShadow = true;
    p.initColorsTexture(); // (now, not at the first tree: that would make the material compile again)
    p.computeBVH({ margin: 0 });
    const lo = spec.lo?.clone(); // (each pool its own copy: the stand-in is shared by every shape of a kind)
    if (spec.mid) p.addLOD(spec.mid, spec.mat, spec.full);
    if (lo) p.addLOD(lo, spec.mat, spec.far);
    for (const l of p.LODinfo?.render.levels || []) l.object.receiveShadow = true;
    if (spec.sameShadow) {
      // (the cliff rocks: each casts its shadow with the build it is drawn with, or its faces would
      // catch the shadow of a slightly different shape of themselves, and show dark)
      p.addShadowLOD(spec.geo);
      p.addShadowLOD(spec.mid, spec.full);
      p.addShadowLOD(lo, spec.far);
    } else if (spec.mid) {
      p.addShadowLOD(spec.mid);
      for (const l of p.LODinfo.shadowRender.levels) l.object.customDepthMaterial = spec.depth;
      p.customDepthMaterial = spec.depth;
    }
    p.userData.spec = spec;
    pools.set(spec.key, p);
    group.add(p);
    return p;
  }
  // draw the instanced mesh `src` (a tile's, never drawn itself) through the pool for `spec`
  function show(src, spec) {
    const pool = poolFor(spec), n = src.count, a = src.instanceMatrix.array, ids = new Array(n);
    let k = 0;
    pool.addInstances(n, (obj, id) => { m4.fromArray(a, k * 16).decompose(obj.position, obj.quaternion, obj.scale); ids[k++] = id; });
    for (let i = 0; i < n; i++) if (gone(a, i * 16)) pool.setVisibilityAt(ids[i], false);
    const link = { src, pool, ids, mv: src.instanceMatrix.version, cv: -1 };
    sync(link);
    return link;
  }
  // copy what changed in the tile's mesh (only the places that differ: a falling tree moves one)
  function sync(link) {
    const { src, pool, ids } = link, c = src.instanceColor;
    if (src.instanceMatrix.version !== link.mv) {
      link.mv = src.instanceMatrix.version;
      const a = src.instanceMatrix.array, d = pool.matricesTexture._data; // (the pool's own copy of its places)
      for (let i = 0; i < ids.length; i++) {
        const o = i * 16, t = ids[i] * 16;
        let j = 0;
        while (j < 16 && a[o + j] === d[t + j]) j++;
        if (j === 16) continue;
        pool.setMatrixAt(ids[i], m4.fromArray(a, o));
        pool.setVisibilityAt(ids[i], !gone(a, o));
      }
    }
    if (c && c.version !== link.cv) {
      link.cv = c.version;
      for (let i = 0; i < ids.length; i++) pool.setColorAt(ids[i], col.fromArray(c.array, i * 3));
    }
  }
  function drop(link) { if (link.ids.length) link.pool.removeInstances(...link.ids); link.ids = []; }

  return {
    group, show, sync, drop,
    // the graphics quality changed how far each build reaches
    reach(r) {
      for (const p of pools.values()) {
        const s = Object.assign(p.userData.spec, r);
        let lv = 1;
        if (s.mid) p.updateLOD(lv++, s.full);
        if (s.lo) p.updateLOD(lv, s.far);
        if (s.sameShadow) { p.updateShadowLOD(1, s.full); p.updateShadowLOD(2, s.far); }
      }
    },
  };
}
