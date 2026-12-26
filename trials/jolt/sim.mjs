// Jolt Physics trial for Corecrown: the physics side only (no drawing), shared by
// the test page (index.html) and the lag bench (bench.mjs).
//
// Jolt here is single precision, so it is only good to a few km from its origin.
// Corecrown's world is far bigger (interiors sit ~1,150,000 m out), so a real hookup
// would run one small physics bubble round the player with its own origin, the way
// this trial keeps everything inside a 128 m patch round (0, 0, 0).

export const KINDS = ['crate', 'stone', 'log', 'barrel'];

const LAYER_STILL = 0;
const LAYER_MOVING = 1;

// Gentle rolling ground, like a grassy hillside in the game.
export function groundHeight(x, z) {
  return 1.6 * Math.sin(x * 0.07) * Math.cos(z * 0.05) + 0.6 * Math.sin((x + z) * 0.21);
}

export async function makeWorld(initJolt, { size = 128, samples = 65, maxBodies = 10240, wasmUrl } = {}) {
  const t0 = performance.now();
  const Jolt = await initJolt(wasmUrl ? { locateFile: () => wasmUrl } : undefined);
  const loadMs = performance.now() - t0;

  const settings = new Jolt.JoltSettings();
  settings.mMaxBodies = maxBodies;
  settings.mMaxBodyPairs = maxBodies * 2;
  settings.mMaxContactConstraints = maxBodies * 2;
  const pairs = new Jolt.ObjectLayerPairFilterTable(2);
  pairs.EnableCollision(LAYER_STILL, LAYER_MOVING);
  pairs.EnableCollision(LAYER_MOVING, LAYER_MOVING);
  const bpStill = new Jolt.BroadPhaseLayer(0);
  const bpMoving = new Jolt.BroadPhaseLayer(1);
  const bp = new Jolt.BroadPhaseLayerInterfaceTable(2, 2);
  bp.MapObjectToBroadPhaseLayer(LAYER_STILL, bpStill);
  bp.MapObjectToBroadPhaseLayer(LAYER_MOVING, bpMoving);
  settings.mObjectLayerPairFilter = pairs;
  settings.mBroadPhaseLayerInterface = bp;
  settings.mObjectVsBroadPhaseLayerFilter = new Jolt.ObjectVsBroadPhaseLayerFilterTable(bp, 2, pairs, 2);
  const jolt = new Jolt.JoltInterface(settings);
  Jolt.destroy(settings);
  const system = jolt.GetPhysicsSystem();
  const bodies = system.GetBodyInterface();

  // Ground: one height field, the same kind of shape real terrain tiles would use.
  const cell = size / (samples - 1);
  const hf = new Jolt.HeightFieldShapeSettings();
  hf.mSampleCount = samples;
  hf.mBlockSize = 4;
  hf.mOffset = new Jolt.Vec3(-size / 2, 0, -size / 2);
  hf.mScale = new Jolt.Vec3(cell, 1, cell);
  hf.mHeightSamples.reserve(samples * samples);
  for (let z = 0; z < samples; z++) {
    for (let x = 0; x < samples; x++) hf.mHeightSamples.push_back(groundHeight(x * cell - size / 2, z * cell - size / 2));
  }
  const groundShape = hf.Create().Get();
  Jolt.destroy(hf);
  const gs = new Jolt.BodyCreationSettings(groundShape, new Jolt.RVec3(0, 0, 0), Jolt.Quat.prototype.sIdentity(), Jolt.EMotionType_Static, LAYER_STILL);
  gs.mFriction = 0.8;
  bodies.CreateAndAddBody(gs, Jolt.EActivation_DontActivate);
  Jolt.destroy(gs);

  // One shared shape per kind, sized like the game's props (metres).
  const shapes = {
    crate: new Jolt.BoxShape(new Jolt.Vec3(0.45, 0.45, 0.45), 0.03, null),
    stone: stoneShape(Jolt),
    log: new Jolt.CylinderShape(1.6, 0.28, 0.05, null),   // a felled trunk piece, 3.2 m long
    barrel: new Jolt.CylinderShape(0.45, 0.32, 0.05, null),
  };
  const density = { crate: 500, stone: 2600, log: 650, barrel: 700 };
  for (const k of KINDS) shapes[k].AddRef();

  const live = [];          // { id, kind }
  const pos = new Jolt.RVec3(0, 0, 0);
  const rot = new Jolt.Quat(0, 0, 0, 1);
  const axis = new Jolt.Vec3(0, 1, 0);

  function spawn(kind, x, y, z, yaw = 0, tilt = 0) {
    pos.Set(x, y, z);
    axis.Set(Math.sin(tilt) * 0.3, 1, Math.cos(tilt) * 0.3);
    const q = Jolt.Quat.prototype.sRotation(axis.Normalized(), yaw);
    const s = new Jolt.BodyCreationSettings(shapes[kind], pos, q, Jolt.EMotionType_Dynamic, LAYER_MOVING);
    s.mFriction = 0.7;
    s.mRestitution = kind === 'barrel' ? 0.15 : 0.05;
    s.mAngularDamping = 0.6;   // rolling slows down like on grass, so heaps come to rest
    s.mOverrideMassProperties = Jolt.EOverrideMassProperties_CalculateInertia;
    s.mMassPropertiesOverride.mMass = density[kind] * shapes[kind].GetVolume();
    const id = keep(bodies.CreateAndAddBody(s, Jolt.EActivation_Activate));
    Jolt.destroy(s);
    live.push({ id, kind });
    return id;
  }

  // A tree trunk standing upright that tips over, as when a tree is cut down.
  function fellTree(x, z, toward = 0) {
    const y = groundHeight(x, z) + 1.65;
    pos.Set(x, y, z);
    const id = spawnRaw('log', pos, Jolt.Quat.prototype.sIdentity());
    const push = new Jolt.Vec3(Math.cos(toward) * 0.6, 0, Math.sin(toward) * 0.6);
    const at = new Jolt.RVec3(x, y + 1.4, z);
    bodies.AddImpulse(id, push.Mul(density.log * shapes.log.GetVolume()), at);
    Jolt.destroy(push); Jolt.destroy(at);
    return id;
  }
  function spawnRaw(kind, p, q) {
    const s = new Jolt.BodyCreationSettings(shapes[kind], p, q, Jolt.EMotionType_Dynamic, LAYER_MOVING);
    s.mFriction = 0.7;
    s.mAngularDamping = 0.6;
    s.mOverrideMassProperties = Jolt.EOverrideMassProperties_CalculateInertia;
    s.mMassPropertiesOverride.mMass = density[kind] * shapes[kind].GetVolume();
    const id = keep(bodies.CreateAndAddBody(s, Jolt.EActivation_Activate));
    Jolt.destroy(s);
    live.push({ id, kind });
    return id;
  }

  // Drop n mixed props in a heap over (cx, cz).
  function dropHeap(n, cx = 0, cz = 0, spread = 6, rand = Math.random) {
    for (let i = 0; i < n; i++) {
      const kind = KINDS[i % KINDS.length];
      const x = cx + (rand() - 0.5) * spread;
      const z = cz + (rand() - 0.5) * spread;
      const y = groundHeight(x, z) + 3 + (i / (spread * spread)) * 2.2 + rand() * 2;
      spawn(kind, x, y, z, rand() * 6.28, rand() * 6.28);
    }
  }

  // A blast or a heavy hit: shove everything near (x, z) outward and up.
  function shove(x, z, radius = 8, power = 9) {
    const imp = new Jolt.Vec3(0, 0, 0);
    for (const b of live) {
      const p = bodies.GetPosition(b.id);
      const dx = p.GetX() - x, dz = p.GetZ() - z;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d > radius) continue;
      const k = power * (1 - d / radius) * density[b.kind] * shapes[b.kind].GetVolume() / Math.max(d, 0.5);
      imp.Set(dx * k * 0.5, power * (1 - d / radius) * density[b.kind] * shapes[b.kind].GetVolume(), dz * k * 0.5);
      bodies.AddImpulse(b.id, imp);
    }
    Jolt.destroy(imp);
  }

  // Jolt hands back a BodyID that the next call overwrites, so keep our own copy.
  const keep = (tmp) => new Jolt.BodyID(tmp.GetIndexAndSequenceNumber());

  function clear() {
    for (const b of live) { bodies.RemoveBody(b.id); bodies.DestroyBody(b.id); Jolt.destroy(b.id); }
    live.length = 0;
  }

  // Step once; returns the milliseconds the physics took.
  function step(dt = 1 / 60) {
    const s = performance.now();
    jolt.Step(dt, 1);
    return performance.now() - s;
  }

  const awake = () => system.GetNumActiveBodies(Jolt.EBodyType_RigidBody);

  // Read each body's place and turn into flat arrays (for drawing).
  function read(kind, outPos, outQuat) {
    let n = 0;
    for (const b of live) {
      if (b.kind !== kind) continue;
      const p = bodies.GetPosition(b.id), q = bodies.GetRotation(b.id);
      outPos[n * 3] = p.GetX(); outPos[n * 3 + 1] = p.GetY(); outPos[n * 3 + 2] = p.GetZ();
      outQuat[n * 4] = q.GetX(); outQuat[n * 4 + 1] = q.GetY(); outQuat[n * 4 + 2] = q.GetZ(); outQuat[n * 4 + 3] = q.GetW();
      n++;
    }
    return n;
  }

  return { Jolt, loadMs, spawn, fellTree, dropHeap, shove, clear, step, awake, read, live, count: () => live.length };
}

// A rough rock: a convex hull round a squashed, jittered ball of points.
function stoneShape(Jolt) {
  const hull = new Jolt.ConvexHullShapeSettings();
  const v = new Jolt.Vec3(0, 0, 0);
  let seed = 7;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 18; i++) {
    const a = r() * Math.PI * 2, b = Math.acos(2 * r() - 1), k = 0.75 + r() * 0.35;
    v.Set(Math.sin(b) * Math.cos(a) * 0.5 * k, Math.cos(b) * 0.32 * k, Math.sin(b) * Math.sin(a) * 0.42 * k);
    hull.mPoints.push_back(v);
  }
  const shape = hull.Create().Get();
  Jolt.destroy(hull); Jolt.destroy(v);
  return shape;
}

// The same stone points, for drawing it (keeps the look matching the collision).
export function stonePoints() {
  const pts = [];
  let seed = 7;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 18; i++) {
    const a = r() * Math.PI * 2, b = Math.acos(2 * r() - 1), k = 0.75 + r() * 0.35;
    pts.push([Math.sin(b) * Math.cos(a) * 0.5 * k, Math.cos(b) * 0.32 * k, Math.sin(b) * Math.sin(a) * 0.42 * k]);
  }
  return pts;
}
