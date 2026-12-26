// Real physics for things that fall and tumble (Jolt Physics, see trials/jolt for the lag tests).
//
// Only a small patch of the world round what is happening is simulated: Jolt counts in single
// precision, good to a few km, and Corecrown's world is far bigger. So the patch has its own origin,
// set where the first thing falls and moved when nothing is moving any more. The ground there is
// copied in from the drawn land (a height field, 2 m a point) and the trunks, stumps, rocks and walls
// standing near are copied in as plain upright cylinders (from the colliders).
//
// Nothing is downloaded until it is first wanted (the first blow on a tree), and a body is only kept
// while it moves: the moment it comes to rest the caller freezes it where it lies and removes it. If
// the library can't load, or too much is already moving, callers fall back to their simple motion.
const PATCH = 40;          // metres of ground per height field...
const STEP = 2;            // ...with a height every 2 m
const SAMPLES = PATCH / STEP + 1;
const MAX_PATCHES = 12;
const FAR = 1500;          // the origin moves when something falls this far from it (and nothing is moving)
const MAX_LIVE = 300;      // moving things at once (the lag tests: ~2 ms a frame at 300)
const MAX_STILL = 150;     // standing things copied in round each event
const STILL_REACH = 24;    // ...within this many metres
const DT = 1 / 60;
const STILL = 0, MOVING = 1;

async function loadJolt() {
  try {
    const m = await import('../../vendor/jolt/jolt-physics.wasm.js');
    return await m.default({ locateFile: () => new URL('../../vendor/jolt/jolt-physics.wasm.wasm', import.meta.url).href });
  } catch {
    // (where the game's own copy can't be served, e.g. the preview: the same build, wasm inside the script)
    const m = await import('https://cdn.jsdelivr.net/npm/jolt-physics@1.1.2/dist/jolt-physics.wasm-compat.js');
    return await m.default();
  }
}

export function createPhysics({ groundAt, colliders }) {
  let J = null, jolt = null, bodies = null, system = null, loading = null, failed = false;
  let origin = null;                // { x, y, z } in world metres
  const patches = new Map();        // key -> { id, used }
  let stills = [];                  // body ids of the copied-in standing things
  const live = new Set();           // handles of moving bodies
  let acc = 0, use = 0;
  const queue = [];                 // ground patches to build ahead of time, one a frame (see prepare)
  let rv, q0, v0, v1;               // scratch Jolt values (made once loaded)

  function load() {
    if (loading) return loading;
    loading = loadJolt().then((Jolt) => {
      J = Jolt;
      const s = new J.JoltSettings();
      s.mMaxBodies = 2048; s.mMaxBodyPairs = 4096; s.mMaxContactConstraints = 4096;
      const pairs = new J.ObjectLayerPairFilterTable(2);
      pairs.EnableCollision(STILL, MOVING);
      pairs.EnableCollision(MOVING, MOVING);
      const bp = new J.BroadPhaseLayerInterfaceTable(2, 2);
      bp.MapObjectToBroadPhaseLayer(STILL, new J.BroadPhaseLayer(0));
      bp.MapObjectToBroadPhaseLayer(MOVING, new J.BroadPhaseLayer(1));
      s.mObjectLayerPairFilter = pairs;
      s.mBroadPhaseLayerInterface = bp;
      s.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(bp, 2, pairs, 2);
      jolt = new J.JoltInterface(s);
      J.destroy(s);
      system = jolt.GetPhysicsSystem();
      bodies = system.GetBodyInterface();
      rv = new J.RVec3(0, 0, 0); q0 = new J.Quat(0, 0, 0, 1); v0 = new J.Vec3(0, 0, 0); v1 = new J.Vec3(0, 0, 0);
    }).catch((err) => { failed = true; console.warn('Physics could not load; things fall the simple way', err); });
    return loading;
  }

  // Jolt hands back a BodyID that its next call overwrites: keep our own copy
  const keep = (tmp) => new J.BodyID(tmp.GetIndexAndSequenceNumber());
  function drop(id) { bodies.RemoveBody(id); bodies.DestroyBody(id); J.destroy(id); }

  function addGround(cx, cz) {
    const key = `${cx},${cz}`;
    const had = patches.get(key);
    if (had) { had.used = ++use; return; }
    const hf = new J.HeightFieldShapeSettings();
    hf.mSampleCount = SAMPLES;
    hf.mBlockSize = 4;
    const x0 = cx * PATCH, z0 = cz * PATCH, top = origin.y + 400;
    hf.mOffset = new J.Vec3(x0 - origin.x, 0, z0 - origin.z);
    hf.mScale = new J.Vec3(STEP, 1, STEP);
    hf.mHeightSamples.reserve(SAMPLES * SAMPLES);
    for (let j = 0; j < SAMPLES; j++) for (let i = 0; i < SAMPLES; i++) hf.mHeightSamples.push_back(groundAt(x0 + i * STEP, z0 + j * STEP, top) - origin.y);
    const res = hf.Create();
    J.destroy(hf);
    if (!res.IsValid()) return;
    rv.Set(0, 0, 0);
    const bs = new J.BodyCreationSettings(res.Get(), rv, q0, J.EMotionType_Static, STILL);
    bs.mFriction = 0.9;
    const id = keep(bodies.CreateAndAddBody(bs, J.EActivation_DontActivate));
    J.destroy(bs);
    patches.set(key, { id, used: ++use });
    while (patches.size > MAX_PATCHES) {
      let old = null;
      for (const [k, p] of patches) if (!old || p.used < old[1].used) old = [k, p];
      drop(old[1].id); patches.delete(old[0]);
    }
  }

  // The standing things round (x, z), copied in afresh (trees come down, stumps go...).
  function refreshStill(x, z, now) {
    for (const id of stills) drop(id);
    stills = [];
    const near = colliders.near(x, z, STILL_REACH).filter((t) => !t.camOnly && t.r > 0.05 && !(t.kind === 'stump' && now - (t.born || 0) < 10000));
    near.sort((a, b) => (a.x - x) ** 2 + (a.z - z) ** 2 - ((b.x - x) ** 2 + (b.z - z) ** 2));
    for (const t of near.slice(0, MAX_STILL)) {
      const h = Math.min(t.height || 8, 30), y = t.y ?? groundAt(t.x, t.z);
      const shape = new J.CylinderShape(h / 2, Math.min(t.r, 6), 0.05, null);
      rv.Set(t.x - origin.x, y + h / 2 - origin.y, t.z - origin.z);
      const bs = new J.BodyCreationSettings(shape, rv, q0, J.EMotionType_Static, STILL);
      stills.push(keep(bodies.CreateAndAddBody(bs, J.EActivation_DontActivate)));
      J.destroy(bs);
    }
  }

  // the origin is moved to (x, y, z) when that is far from it and nothing is moving; false if it can't be
  function reach(x, y, z) {
    if (origin && Math.hypot(x - origin.x, z - origin.z) <= FAR) return true;
    if (live.size) return false;
    for (const p of patches.values()) drop(p.id);
    patches.clear();
    for (const id of stills) drop(id);
    stills = [];
    queue.length = 0;
    origin = { x: Math.round(x), y: Math.round(y), z: Math.round(z) };
    return true;
  }
  // the ground patches round (x, z): the one it is in, and any it is near the edge of
  function patchesAt(x, z) {
    const cx = Math.floor(x / PATCH), cz = Math.floor(z / PATCH);
    const fx = x / PATCH - cx, fz = z / PATCH - cz;
    const ex = fx < 0.4 ? -1 : fx > 0.6 ? 1 : 0, ez = fz < 0.4 ? -1 : fz > 0.6 ? 1 : 0;
    const out = [[cx, cz]];
    if (ex) out.push([cx + ex, cz]);
    if (ez) out.push([cx, cz + ez]);
    if (ex && ez) out.push([cx + ex, cz + ez]);
    return out;
  }

  // Something may fall here soon (a tree is being chopped): build its ground ahead, a patch a frame,
  // so the moment it comes down costs next to nothing.
  function prepare(x, y, z) {
    if (!jolt || !reach(x, y, z)) return;
    for (const [cx, cz] of patchesAt(x, z)) if (!patches.has(`${cx},${cz}`) && !queue.some((k) => k[0] === cx && k[1] === cz)) queue.push([cx, cz]);
  }

  // Get the patch ready round (x, y, z). False when physics isn't there (or busy far away):
  // the caller then does it the simple way.
  function area(x, y, z) {
    if (!jolt) { load(); return false; }
    if (live.size >= MAX_LIVE || !reach(x, y, z)) return false;
    for (const [cx, cz] of patchesAt(x, z)) addGround(cx, cz);
    refreshStill(x, z, Date.now());
    return true;
  }

  // A moving body made of parts: [{ kind: 'capsule'|'sphere'|'cylinder', at: [x, y, z], ...size, density }],
  // placed at world (x, y, z) with the part offsets measured from there.
  function add(x, y, z, parts, { friction = 0.8, restitution = 0.05, damping = 0.4 } = {}) {
    const cs = new J.StaticCompoundShapeSettings();
    for (const p of parts) {
      const s = p.kind === 'sphere' ? new J.SphereShapeSettings(p.r)
        : p.kind === 'capsule' ? new J.CapsuleShapeSettings(p.half, p.r)
          : new J.CylinderShapeSettings(p.half, p.r, Math.min(0.05, p.r * 0.5));
      s.mDensity = p.density || 600;
      v0.Set(p.at[0], p.at[1], p.at[2]);
      cs.AddShapeShapeSettings(v0, q0, s, 0);
    }
    const res = cs.Create();
    J.destroy(cs);
    if (!res.IsValid()) return null;
    rv.Set(x - origin.x, y - origin.y, z - origin.z);
    const bs = new J.BodyCreationSettings(res.Get(), rv, q0, J.EMotionType_Dynamic, MOVING);
    bs.mFriction = friction; bs.mRestitution = restitution; bs.mAngularDamping = damping;
    const h = { id: keep(bodies.CreateAndAddBody(bs, J.EActivation_Activate)), age: 0 };
    J.destroy(bs);
    live.add(h);
    return h;
  }
  function push(h, lin, ang) {
    v0.Set(lin[0], lin[1], lin[2]); v1.Set(ang[0], ang[1], ang[2]);
    bodies.SetLinearAndAngularVelocity(h.id, v0, v1);
  }
  // where it is now, in world metres, and how it is turned
  function read(h, pos, quat) {
    const p = bodies.GetPosition(h.id);
    pos.set(p.GetX() + origin.x, p.GetY() + origin.y, p.GetZ() + origin.z);
    const r = bodies.GetRotation(h.id);
    quat.set(r.GetX(), r.GetY(), r.GetZ(), r.GetW());
  }
  const fallSpeed = (h) => bodies.GetLinearVelocity(h.id).GetY();
  const moving = (h) => bodies.IsActive(h.id);
  function remove(h) { if (live.delete(h)) drop(h.id); }

  // fixed 60 steps a second, at most 2 a frame (a slow frame can't snowball), and nothing at all
  // while nothing moves
  function step(dt) {
    if (queue.length) { const [cx, cz] = queue.shift(); addGround(cx, cz); }
    if (!live.size) { acc = 0; return; }
    acc = Math.min(acc + dt, DT * 2);
    while (acc >= DT) { jolt.Step(DT, 1); acc -= DT; for (const h of live) h.age += DT; }
  }

  function dispose() {
    if (!jolt) return;
    for (const h of [...live]) remove(h);
    for (const p of patches.values()) drop(p.id);
    for (const id of stills) drop(id);
    patches.clear(); stills = [];
    J.destroy(jolt); jolt = null;
  }

  return {
    load, prepare, area, add, push, read, fallSpeed, moving, remove, step, dispose,
    get ready() { return !!jolt; }, get failed() { return failed; }, get live() { return live.size; },
  };
}
