// The bodies of the creatures of the wilds and farms: built from simple shapes at their size, with
// jointed legs that walk, trot and gallop (six-legged ones in a tripod gait), necks that bend down to
// recharge, ears and tails that twitch, and a body that falls onto its side when it dies. None is a
// real animal: on top of the body each kind gets what no real beast has (crystal horns, stone shells,
// crests, twin tails, wing fins, glowing markings and the Heart Gem in its chest). The look of each
// kind is in data/animals.mjs.
//
// To keep them light, everything that only rides along (horns, crests, plates, moss, markings) is
// merged into one mesh per material on each moving part (bake), so a creature costs about as many draw
// calls as before its new features.
import * as THREE from 'three';

const mats = new Map();
function mat(color, rough = 0.92, metal = 0) {
  const k = `${color}|${rough}|${metal}`;
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }));
  return mats.get(k);
}
// something lit from within (a Heart Gem, rune stripes): its own colour, no lights
function glow(color, k = 1) {
  const key = `glow|${color}|${k}`;
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9 * k, roughness: 0.4, metalness: 0 }));
  return mats.get(key);
}
// crystal (horns, fins, claws): glassy, with a faint glow of its own colour
function crystal(color) {
  const key = `crystal|${color}`;
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.28, roughness: 0.12, metalness: 0.25 }));
  return mats.get(key);
}
const STONE = () => mat('#6e6a62', 0.98);
const MOSS = () => mat('#4e7a2e', 1);
const BONE = () => mat('#d8d0bc', 0.7);

// Merge every mesh under `g` (fixed to it) into one mesh per material, in g's own frame. The merged
// shapes of a kind are the same every time (only colours differ from one creature to the next), so
// they are kept by `key` and shared by every later creature of that kind: only the first one pays.
const baked = new Map();
function bake(g, key) {
  const meshes = [];
  g.traverse((o) => { if (o.isMesh) meshes.push(o); });
  if (meshes.length < 2) return;
  const mats = [];
  for (const o of meshes) if (!mats.includes(o.material)) mats.push(o.material);
  const done = baked.get(key);
  if (done && done.length === mats.length) {
    for (const o of meshes) o.geometry.dispose();
    while (g.children.length) g.remove(g.children[0]);
    mats.forEach((m, i) => { const mesh = new THREE.Mesh(done[i], m); mesh.castShadow = true; g.add(mesh); });
    return;
  }
  g.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
  const byMat = new Map(mats.map((m) => [m, []]));
  for (const o of meshes) {
    const geo = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone());
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    byMat.get(o.material).push(geo);
    o.geometry.dispose();
  }
  while (g.children.length) g.remove(g.children[0]);
  const out = [];
  for (const [m, list] of byMat) {
    let n = 0;
    for (const q of list) n += q.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
    let at = 0;
    for (const q of list) {
      pos.set(q.attributes.position.array, at * 3);
      nor.set(q.attributes.normal.array, at * 3);
      at += q.attributes.position.count;
      q.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.computeBoundingSphere();
    out.push(geo);
    const mesh = new THREE.Mesh(geo, m);
    mesh.castShadow = true;
    g.add(mesh);
  }
  baked.set(key, out);
}
// a group for the trimmings on a moving part (baked when the body is done)
function deco(parent, list) {
  const g = new THREE.Group();
  parent.add(g);
  list.push(g);
  return g;
}

function mesh(geo, m, parent, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  parent.add(o);
  return o;
}
const sphere = (r, seg = 14) => new THREE.SphereGeometry(r, seg, Math.max(8, seg - 4));
// a limb hanging down from its joint: `len` long, thicker at the top
function limb(rTop, rBot, len) {
  const g = new THREE.CylinderGeometry(rBot, rTop, len, 9);
  g.translate(0, -len / 2, 0);
  return g;
}
// a curved horn or antler beam along points (in the head's frame)
function tube(points, r, parent, m) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const g = new THREE.TubeGeometry(curve, 12, r, 6, false);
  return mesh(g, m, parent);
}

// ---------- the head ----------
// A crystal shard (an octahedron drawn out to a point), its base at `at`, pointing along `rot`.
// Returns where its tip is (in the parent's frame), so branches can grow from it.
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _up = new THREE.Vector3();
function shard(parent, m, at, rot, len, r) {
  const g = new THREE.OctahedronGeometry(1, 0);
  g.translate(0, 1, 0);
  const o = mesh(g, m, parent, at[0], at[1], at[2]);
  o.scale.set(r, len / 2, r);
  o.rotation.set(rot[0], rot[1], rot[2]);
  _up.set(0, len, 0).applyQuaternion(_q.setFromEuler(_e.set(rot[0], rot[1], rot[2])));
  return [at[0] + _up.x, at[1] + _up.y, at[2] + _up.z];
}
// A point `k` of the way along from a to b
const along = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

// The head: one smooth shape from the back of the skull to a rounded muzzle `ml` long, sloping down.
// No creature has a face (Mohammed, 2026-12-28): no eyes, nose, beak or mouth.
function muzzleHead(hs, ml) {
  const g = new THREE.SphereGeometry(1, 18, 16).rotateX(Math.PI / 2); // (poles front and back)
  const p = g.attributes.position, tip = hs * 0.45 + ml;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i), k = Math.max(0, z); // 0 at the widest part, 1 at the tip
    const slim = (1 - 0.45 * k * k * (3 - 2 * k)) / Math.max(0.05, 1 - k * k) ** 0.17; // (narrower, with a blunt round end)
    p.setXYZ(i, p.getX(i) * hs * 0.92 * slim, p.getY(i) * hs * 0.95 * slim - k * k * ml * 0.3, z < 0 ? z * hs * 1.05 : z * tip);
  }
  g.computeVertexNormals();
  return g;
}

function buildHead(a, parent, T, decos) {
  const head = new THREE.Group();
  parent.add(head);
  const hd = deco(head, decos); // (horns, plumes and the like: baked into one mesh per material)
  const hs = T * (a.shape === 'quad' ? 0.085 : 0.1) * (a.ears === 'round' ? 1.25 : 1);
  const faceM = mat(a.face || a.coat);
  const snout = a.snout || (a.ears === 'horse' || a.ears === 'donkey' ? 1.5 : a.ears === 'cow' ? 1.1 : 1);
  const ml = hs * 1.9 * snout;
  mesh(muzzleHead(hs, ml), faceM, hd);
  // ears
  const earM = mat(a.coat), inM = mat('#c8a090');
  const ear = { deer: [0.5, 0.95, 0.9], horse: [0.28, 0.75, 0.5], donkey: [0.38, 1.6, 0.6], cow: [0.45, 0.6, 1.7], goat: [0.3, 0.7, 1.3], fox: [0.4, 0.8, 0.3], round: [0.35, 0.35, 0.2], small: [0.3, 0.45, 1.4] }[a.ears] || [0.3, 0.6, 1];
  const ears = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group();
    e.position.set(s * hs * 0.55, hs * 0.65, -hs * 0.15);
    e.rotation.z = -s * ear[2];
    head.add(e);
    if (a.fronds) {
      // a leaf frond instead of an ear, tipped with a glowing seed
      const fl = hs * ear[1] * 1.9; // the frond's length
      const leaf = mesh(sphere(1, 10), earM, e, 0, fl * 0.5, 0);
      leaf.scale.set(hs * 0.12, fl * 0.52, hs * ear[0] * 0.9);
      mesh(new THREE.CylinderGeometry(hs * 0.035, hs * 0.05, fl, 5), mat(a.dark), e, 0, fl * 0.5, hs * 0.06);
      mesh(sphere(hs * 0.14, 8), glow(a.glow || '#b8ff7a'), e, 0, fl * 1.02, 0);
    } else {
      const cone = mesh(new THREE.ConeGeometry(hs * ear[0], hs * ear[1] * 1.6, 8), earM, e, 0, hs * ear[1] * 0.8, 0);
      cone.scale.z = 0.45;
      mesh(new THREE.ConeGeometry(hs * ear[0] * 0.6, hs * ear[1] * 1.2, 6), inM, cone, 0, -hs * 0.05, hs * 0.08).scale.z = 0.3;
    }
    // blade tufts: a crystal edge standing up from the ear's tip
    if (a.earBlades) shard(e, crystal(a.glow || '#9af0ff'), [0, hs * ear[1] * 1.5, 0], [0, 0, 0], hs * 0.9, hs * 0.08);
    ears.push(e);
  }
  // horns and antlers
  const hornM = a.hornColor ? crystal(a.hornColor) : a.horns === 'palms' && a.moss ? STONE() : mat(a.horns === 'antlers' || a.horns === 'palms' ? '#c8b494' : '#6a5a48', 0.7);
  const H = hs;
  const cry = crystal(a.hornColor || a.glow || '#bfe8ff');
  for (const s of [-1, 1]) {
    if (a.horns === 'crystal') {
      // antlers of crystal: a beam that branches twice, each branch a shard
      const tip = shard(hd, cry, [s * H * 0.35, H * 0.7, -H * 0.1], [-0.3, 0, -s * 0.42], H * 4.4, H * 0.16);
      const base = [s * H * 0.35, H * 0.7, -H * 0.1];
      for (const [k, lean, len] of [[0.35, 0.9, 1.8], [0.62, 0.5, 1.5], [0.85, 1.2, 1.1]]) {
        shard(hd, cry, along(base, tip, k), [0.55, 0, -s * lean], H * len, H * 0.1);
      }
      shard(hd, cry, along(base, tip, 0.5), [-0.9, 0, -s * 1.3], H * 1.2, H * 0.08);
    } else if (a.horns === 'crown') {
      // a ring of crystal points, the middle ones tallest (one side's half each time round)
      for (let i = 0; i < 4; i++) {
        const ang = (i + 0.5) / 4 * Math.PI * 0.95;
        const x = s * Math.sin(ang) * H * 0.75, z = Math.cos(ang) * H * 0.55 - H * 0.2;
        shard(hd, cry, [x, H * 0.75, z], [-Math.cos(ang) * 0.35, 0, -s * Math.sin(ang) * 0.4], H * (3.4 - Math.abs(i - 1.5) * 0.9), H * 0.13);
      }
    } else if (a.horns === 'stone') {
      tube([[s * H * 0.3, H * 0.6, 0], [s * H * 0.9, H * 2.6, -H * 1.4], [s * H * 1.2, H * 2.9, -H * 3.4], [s * H * 0.9, H * 1.3, -H * 4.6], [s * H * 0.7, H * 0.4, -H * 3.8]], H * 0.3, hd, STONE());
      shard(hd, crystal(a.glow || '#ff9a5a'), [s * H * 0.9, H * 1.4, -H * 4.4], [2.2, 0, s * 0.3], H * 0.9, H * 0.12);
    } else if (a.horns === 'four') {
      tube([[s * H * 0.5, H * 0.55, -H * 0.1], [s * H * 1.4, H * 0.9, -H * 0.1], [s * H * 1.75, H * 1.7, H * 0.2]], H * 0.15, hd, BONE());
      tube([[s * H * 0.55, H * 0.1, H * 0.1], [s * H * 1.5, -H * 0.1, H * 0.5], [s * H * 1.9, H * 0.4, H * 1.1]], H * 0.12, hd, BONE());
    } else if (a.horns === 'spiral') {
      // twisted horns, turning as they rise and sweep back
      const pts = [];
      for (let i = 0; i <= 10; i++) {
        const k = i / 10, ang = k * Math.PI * 3;
        pts.push([s * H * (0.35 + k * 0.7 + Math.cos(ang) * 0.22 * k), H * (0.6 + k * 2.4 + Math.sin(ang) * 0.2 * k), -H * (0.1 + k * 1.6)]);
      }
      tube(pts, H * 0.12, hd, hornM);
    } else if (a.horns === 'antlers') {
      tube([[s * H * 0.35, H * 0.7, -H * 0.1], [s * H * 1.1, H * 2.4, -H * 0.6], [s * H * 1.6, H * 4.2, -H * 0.4], [s * H * 1.4, H * 5.4, H * 0.3]], H * 0.1, hd, hornM);
      for (const [k, len] of [[0.35, 1.4], [0.6, 1.6], [0.85, 1.2]]) {
        const y = H * (0.7 + k * 4.4), x = s * H * (0.35 + k * 1.2), z = -H * (0.1 + k * 0.4);
        tube([[x, y, z], [x + s * H * 0.2, y + H * len * 0.6, z + H * len * 0.8], [x + s * H * 0.3, y + H * len, z + H * len * 0.9]], H * 0.07, hd, hornM);
      }
    } else if (a.horns === 'palms') {
      tube([[s * H * 0.4, H * 0.6, -H * 0.1], [s * H * 1.6, H * 1.4, -H * 0.3], [s * H * 2.4, H * 1.8, -H * 0.2]], H * 0.13, hd, hornM);
      const palm = mesh(new THREE.CylinderGeometry(H * 1.6, H * 1.4, H * 0.12, 14, 1, false, 0, Math.PI), hornM, hd, s * H * 2.6, H * 2.2, -H * 0.1);
      palm.rotation.set(Math.PI / 2, 0, s * 1.1);
    } else if (a.horns === 'spikes') {
      tube([[s * H * 0.3, H * 0.6, -H * 0.1], [s * H * 0.5, H * 2.4, -H * 0.9], [s * H * 0.35, H * 3.6, -H * 1.1]], H * 0.09, hd, hornM);
    } else if (a.horns === 'sweep') {
      tube([[s * H * 0.3, H * 0.6, 0], [s * H * 0.6, H * 2.4, -H * 1.4], [s * H * 0.7, H * 2.6, -H * 3.2], [s * H * 0.6, H * 1.2, -H * 4.2]], H * 0.2, hd, hornM);
    } else if (a.horns === 'curve') {
      tube([[s * H * 0.3, H * 0.6, 0], [s * H * 0.55, H * 1.6, -H * 0.8], [s * H * 0.7, H * 1.5, -H * 1.9]], H * 0.13, hd, hornM);
    } else if (a.horns === 'short') {
      tube([[s * H * 0.5, H * 0.55, -H * 0.1], [s * H * 1.2, H * 0.8, -H * 0.1], [s * H * 1.45, H * 1.4, H * 0.1]], H * 0.12, hd, a.hornColor ? hornM : mat('#d8d0bc', 0.6));
    }
  }
  // one horn on the brow: a crystal spike, or a twisted one
  if (a.horn === 'crystal') shard(hd, cry, [0, H * 0.55, H * 0.55], [0.75, 0, 0], H * 3.2, H * 0.2);
  else if (a.horn === 'spiral') {
    const pts = [];
    for (let i = 0; i <= 12; i++) { const k = i / 12, ang = k * Math.PI * 5; pts.push([Math.cos(ang) * H * 0.12 * (1 - k), H * (0.6 + k * 2.2), H * (0.4 + k * 1.6) + Math.sin(ang) * H * 0.12 * (1 - k)]); }
    tube(pts, H * 0.1, hd, crystal(a.glow || '#ffd23a'));
  }
  if (a.beard) mesh(new THREE.ConeGeometry(hs * 0.22, hs * 0.9, 6), mat(a.dark), head, 0, -hs * 0.95, ml * 0.75).rotation.x = Math.PI;
  return { head, ears, hs };
}

// ---------- four legs ----------
function buildQuad(a, root, decos) {
  const L = a.len, T = a.tall, g = a.girth || 1;
  const legLen = T * (a.legs || 0.55);
  const depth = (T - legLen) * 1.15;
  const r = depth / 2;
  const torsoY = legLen + r * 0.7;
  const W = r * g * 0.92; // half the body's width
  const coat = mat(a.coat), belly = mat(a.belly), dark = mat(a.dark);
  const fleece = a.wire ? mat(a.coat, 0.35, 0.85) : mat(a.coat, 1); // (copper-wire curls shine)
  const pose = new THREE.Group(); // turned onto its side when it dies
  root.add(pose);
  const body = new THREE.Group();
  body.position.y = torsoY;
  pose.add(body);
  const bd = deco(body, decos);   // the body's own shapes
  const back = deco(body, decos); // what grows on its back (left out when a saddle is fitted)
  const span = Math.max(0.02, L * 0.6 - 2 * r);
  const torso = mesh(new THREE.CapsuleGeometry(r, span, 6, 14), a.wool ? fleece : coat, bd);
  torso.rotation.x = Math.PI / 2;
  torso.scale.set(g * 0.92, 1, 1);
  // chest and haunches, so it isn't a plain tube
  const chest = mesh(sphere(r * 1.05), a.shag ? mat(a.dark) : coat, bd, 0, r * 0.08, L * 0.22);
  chest.scale.set(g * 0.92, a.shag ? 1.3 : 1, 1);
  for (const s of [-1, 1]) mesh(sphere(r * 0.72), coat, bd, s * W * 0.45, r * 0.05, -L * 0.2).scale.set(0.8, 1.05, 1.1);
  mesh(sphere(r * 0.9), belly, bd, 0, -r * 0.35, 0).scale.set(g * 0.85, 0.6, span / r * 0.5 + 1);
  if (a.hump) mesh(sphere(T * a.hump * 0.55), coat, bd, 0, r * 0.85, a.ears === 'cow' ? L * 0.15 : 0).scale.set(0.9, 1, 1.4);
  if (a.wool) for (let i = 0; i < 14; i++) {
    const t = i / 14 * Math.PI * 2, k = (i % 3) / 3;
    mesh(sphere(r * 0.42, 8), fleece, bd, Math.cos(t) * W * 0.8, Math.sin(t) * r * 0.7 + r * 0.1, (k - 0.33) * L * 0.5);
  }
  if (a.patches) for (const [x, y, z, s] of [[1, 0.3, 0.12, 0.8], [-1, 0.1, -0.12, 0.85], [1, -0.1, -0.22, 0.6], [-1, 0.45, 0.2, 0.7], [0, 1, -0.05, 0.7]]) {
    const p = mesh(sphere(r * s, 10), mat(a.patches), bd, x * W * 0.72, y * r * 0.75, z * L);
    p.scale.set(x ? 0.42 : 1.1, x ? 1 : 0.38, 1.2);
  }
  // ---- what no real beast has ----
  const gl = a.glow || '#9ad8ff';
  // the Heart Gem, glowing through the front of the chest
  mesh(new THREE.OctahedronGeometry(r * 0.2, 0), glow(gl, 1.3), bd, 0, -r * 0.05, L * 0.22 + r * 1.0).scale.set(1, 1.4, 0.6);
  // rune stripes along the flanks
  if (a.runes) for (const s of [-1, 1]) for (const [y, z, len] of [[0.25, 0.04, 0.5], [-0.1, -0.02, 0.38]]) {
    const st = mesh(new THREE.BoxGeometry(r * 0.04, r * 0.07, L * len * 0.5), glow(gl, 0.8), bd, s * W * 0.99, y * r, z * L);
    st.rotation.x = y * 0.4;
  }
  // a ridge down the back: crystal fins, quills or spines
  if (a.crest) {
    const n = 7;
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1), z = L * (0.24 - k * 0.48), h = r * (a.crest === 'quills' ? 0.75 : 0.5) * (1 - Math.abs(k - 0.35) * 0.9);
      const m = a.crest === 'fins' ? crystal(gl) : a.crest === 'quills' ? mat('#e8e0d0', 0.6) : mat(a.dark, 0.5);
      const c = mesh(new THREE.ConeGeometry(r * (a.crest === 'quills' ? 0.05 : 0.12), h, a.crest === 'fins' ? 4 : 6), m, back, 0, r * 0.92 + h * 0.4, z);
      c.rotation.x = a.crest === 'fins' ? -0.25 : -0.7;
      if (a.crest === 'fins') c.scale.z = 2.4;
    }
  }
  // stone plates down the back
  if (a.plates) for (let i = 0; i < 5; i++) {
    const z = L * (0.2 - i * 0.1);
    const pl = mesh(new THREE.DodecahedronGeometry(r * (0.3 - Math.abs(i - 1.5) * 0.03), 0), STONE(), back, (i % 2 ? 1 : -1) * W * 0.18, r * 0.88, z);
    pl.scale.set(1.2, 0.45, 1);
    pl.rotation.set(0.2 * i, i, 0);
  }
  // a shell: a great stone dome (rimmed, with crystal seams), or a grown pack-shell on the rump
  if (a.shell === 'stone') {
    const dome = mesh(new THREE.SphereGeometry(r * 1.25, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), STONE(), back, 0, r * 0.35, -L * 0.02);
    dome.scale.set(g * 0.95, 0.8, L * 0.42 / r);
    mesh(new THREE.TorusGeometry(r * 1.22, r * 0.09, 6, 18), mat('#4e4a44', 0.98), back, 0, r * 0.38, -L * 0.02).scale.set(g * 0.95, L * 0.42 / r, 1);
    back.children[back.children.length - 1].rotation.x = Math.PI / 2;
    for (const [x, z] of [[0.35, 0.12], [-0.4, -0.05], [0.1, -0.2], [-0.15, 0.22]]) {
      shard(back, crystal(gl), [x * W, r * 1.25, z * L], [z * 1.5, 0, -x * 1.6], r * 0.45, r * 0.08);
    }
  } else if (a.shell === 'pack') {
    const pack = mesh(new THREE.SphereGeometry(r * 0.75, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat('#7a6a4a', 0.85), back, 0, r * 0.6, -L * 0.24);
    pack.scale.set(g * 1.15, 0.95, 1.15);
    for (const k of [0.3, 0.6]) {
      const ring = mesh(new THREE.TorusGeometry(r * 0.75 * Math.cos(k), r * 0.04, 4, 14), mat('#4a3e2a', 0.9), back, 0, r * 0.6 + r * 0.7 * Math.sin(k), -L * 0.24);
      ring.rotation.x = Math.PI / 2; ring.scale.set(g * 1.15, 1.15, 1);
    }
  }
  // moss (and flowers) growing on its back
  if (a.moss) for (let i = 0; i < 6; i++) {
    const z = L * (0.18 - i * 0.075), x = (i % 2 ? 0.35 : -0.3) * W;
    mesh(sphere(r * (0.28 - (i % 3) * 0.04), 7), MOSS(), back, x, r * 0.86, z).scale.set(1.3, 0.45, 1.1);
    if (a.flowers) mesh(sphere(r * 0.07, 6), mat(i % 2 ? '#ff9ad8' : '#ffe07a', 0.6), back, x + r * 0.08, r * 1.0, z + r * 0.05);
  }
  // two humps that hold water in crystal sacs
  if (a.humps) for (const z of [0.21, -0.17]) {
    mesh(sphere(T * 0.16, 12), coat, back, 0, r * 0.78, z * L).scale.set(0.95, 1.05, 1.2);
    mesh(sphere(T * 0.08, 10), crystal(gl), back, 0, r * 0.78 + T * 0.13, z * L).scale.set(1.1, 0.7, 1.2);
  }
  // legs: each a thigh and a shin, with a hoof (or paw); six-legged kinds have a middle pair too
  const legs = [];
  const thick = Math.max(0.016, T * 0.045) * (g > 1.2 ? 1.2 : 1);
  const spots = [[-1, 1], [1, 1], [-1, -1], [1, -1]];
  if (a.legs6) spots.push([-1, 0], [1, 0]);
  for (const [fx, fz] of spots) {
    const front = fz > 0, mid = fz === 0;
    const hip = new THREE.Group();
    const hipY = torsoY - r * 0.05; // the thigh starts inside the body, so it grows out of it
    hip.position.set(fx * W * 0.6, hipY, mid ? L * 0.01 : fz * L * (front ? 0.24 : 0.22));
    pose.add(hip);
    const up = hipY * 0.52, low = hipY - up;
    const thd = deco(hip, decos);
    mesh(limb(thick * (front ? 1.9 : mid ? 2.1 : 2.6), thick, up), coat, thd);
    const knee = new THREE.Group();
    knee.position.y = -up;
    hip.add(knee);
    const kd = deco(knee, decos);
    mesh(limb(thick, thick * 0.75, low - thick * 1.2), a.shape === 'quad' && a.ears === 'fox' ? dark : coat, kd);
    const hoof = mesh(new THREE.CylinderGeometry(thick * 0.85, thick * 1.05, thick * 1.4, 8), mat(a.hooves || a.dark, 0.6), kd, 0, -low + thick * 0.7, thick * 0.15);
    hoof.scale.z = a.ears === 'round' ? 1.8 : 1.15;
    if (a.claws) for (const cx of [-0.5, 0, 0.5]) shard(kd, crystal(gl), [cx * thick, -low + thick * 0.4, thick * 1.1], [1.5, 0, 0], thick * 1.1, thick * 0.18);
    // feathered feet: a fringe of pale plumes round the hoof
    if (a.wingfins) mesh(new THREE.ConeGeometry(thick * 1.5, thick * 3, 8, 1, true), glow(a.maneColor || '#dff0ff', 0.25), kd, 0, -low + thick * 2.2, 0);
    legs.push({ hip, knee, front, side: fx, base: 0, mid });
  }
  // neck and head
  const neckLen = (a.neck || 0.4) * T * 0.7;
  const tilt = 0.95 - (a.neckUp || 0) - (a.ears === 'horse' ? 0.2 : 0);
  const neck = new THREE.Group();
  neck.position.set(0, torsoY + r * 0.35, L * 0.27);
  neck.rotation.x = tilt;
  pose.add(neck);
  const nd = deco(neck, decos);
  mesh(limb(r * 0.62 * (a.shag ? 1.4 : 1), r * 0.48, neckLen + r * 0.3), coat, nd, 0, neckLen + r * 0.15, 0);
  if (a.mane) {
    const maneM = a.maneGlow ? glow(a.maneColor || a.dark, 0.45) : mat(a.dark, 1);
    const mane = mesh(new THREE.BoxGeometry(r * 0.16, neckLen * 1.05, r * 0.35), maneM, nd, 0, neckLen * 0.5, -r * 0.42);
    mane.rotation.x = 0.05;
    // a glowing mane streams in locks, not a flat strip
    if (a.maneGlow) for (let i = 0; i < 4; i++) mesh(new THREE.ConeGeometry(r * 0.12, r * 0.9, 5), maneM, nd, (i % 2 ? 1 : -1) * r * 0.06, neckLen * (0.15 + i * 0.25), -r * 0.62).rotation.x = -1.9;
  }
  // a frill of crystal fins fanned out behind the head
  if (a.frill) for (let i = 0; i < 5; i++) {
    const ang = (i / 4 - 0.5) * Math.PI * 0.9;
    const f = mesh(new THREE.ConeGeometry(r * 0.16, r * 0.9, 4), crystal(gl), nd, Math.sin(ang) * r * 0.4, neckLen * 0.86, -Math.cos(ang) * r * 0.3);
    f.rotation.set(-0.9, 0, -Math.sin(ang) * 1.1);
    f.scale.z = 0.3;
  }
  // a mane of bone plates in two rows down the back of the neck, raked back
  if (a.boneMane) for (let i = 0; i < 6; i++) {
    const s = i % 2 ? 1 : -1, k = Math.floor(i / 2) / 2;
    const b = mesh(new THREE.ConeGeometry(r * 0.13, r * (0.9 - k * 0.3), 5), BONE(), nd, s * r * 0.18, neckLen * (0.15 + k * 0.6), -r * 0.42);
    b.rotation.set(-1.0, 0, s * 0.35);
  }
  const hd = buildHead(a, neck, T, decos);
  hd.head.position.y = neckLen;
  hd.head.rotation.x = -tilt + 0.15;
  // tails (one, two or three), each a fan apart
  const tail = new THREE.Group();
  // a long tail hangs from behind the rump, not from inside the haunches
  tail.position.set(0, torsoY + r * 0.45, -L * 0.3 - (a.tail === 'long' ? r * 0.1 : 0));
  pose.add(tail);
  const td = deco(tail, decos);
  const nt = a.tails || 1;
  for (let i = 0; i < nt; i++) {
    const one = new THREE.Group();
    one.rotation.z = nt > 1 ? (i / (nt - 1) - 0.5) * 0.7 : 0;
    td.add(one);
    const tm = a.tail === 'long' ? (a.maneGlow ? glow(a.maneColor || a.dark, 0.45) : mat(a.dark, 1)) : mat(a.tail === 'tuft' ? a.dark : a.coat, 1);
    if (a.tail === 'long') { mesh(limb(r * 0.2, r * 0.1, T * 0.55), tm, one); }
    else if (a.tail === 'tuft') { mesh(limb(r * 0.05, r * 0.04, T * 0.45), mat(a.coat), one); mesh(sphere(r * 0.12, 8), tm, one, 0, -T * 0.47, 0).scale.y = 2; }
    else if (a.tail === 'brush') { const b = mesh(new THREE.CapsuleGeometry(r * 0.3, L * 0.4, 4, 8), tm, one, 0, -L * 0.25, 0); mesh(sphere(r * 0.25, 8), a.tipGlow ? glow(gl, 1.2) : mat('#f4f0e8'), b, 0, -L * 0.25, 0); }
    else if (a.tail === 'short') { mesh(new THREE.ConeGeometry(r * 0.18, r * 0.6, 8), mat(a.belly), one, 0, -r * 0.2, 0).rotation.x = Math.PI; }
    else mesh(sphere(r * 0.12, 8), tm, one);
    if (a.tailSpike) shard(one, crystal(gl), [0, -r * 0.1, 0], [-2.4, 0, 0], r * 0.5, r * 0.08);
    // ribbon trails from the tail, in the colour of its glow
    if (a.streamers) for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(r * 0.12, T * 0.5, r * 0.01), glow(gl, 0.35), one, s * r * 0.08, -T * 0.25, 0).rotation.z = s * 0.15;
  }
  tail.rotation.x = a.tail === 'long' ? 0.4 : a.tail === 'tuft' ? -0.15 : a.tail === 'brush' ? -1.0 : a.tail === 'short' ? -0.5 : 0;
  // small feathered wings at the shoulders (they lift and beat when it gallops)
  let wingfins = null;
  if (a.wingfins) {
    wingfins = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group();
      w.position.set(s * W * 0.85, r * 0.55, L * 0.16);
      w.rotation.set(-0.35, 0, s * -0.5);
      body.add(w);
      const wd = deco(w, decos);
      // four long feathers fanned from the shoulder, the first the longest
      for (let i = 0; i < 4; i++) {
        const f = mesh(sphere(r * 0.3, 8), glow(a.maneColor || '#dff0ff', 0.3), wd, s * r * (0.2 + i * 0.1), r * (0.25 - i * 0.12), -r * (0.35 + i * 0.12));
        f.scale.set(0.5, 0.16, 3.2 - i * 0.45);
        f.rotation.set(0.15 * i, s * -0.25, 0);
      }
      wingfins.push(w);
    }
  }
  return { pose, body, back, legs, neck, tilt, head: hd.head, ears: hd.ears, tail, wingfins, torsoY, W, legLen, stride: legLen * 1.5 };
}

// ---------- a Glimmerhop or Duneskip (long hind legs, folded) ----------
function buildHopper(a, root, decos) {
  const L = a.len, T = a.tall;
  const coat = mat(a.coat), belly = mat(a.belly);
  const gl = a.glow || '#b8ff7a';
  const pose = new THREE.Group(); root.add(pose);
  const body = new THREE.Group(); pose.add(body);
  const bd = deco(body, decos);
  const r = T * 0.42;
  body.position.y = r * 1.05;
  mesh(sphere(r), coat, bd, 0, 0, -L * 0.1).scale.set(0.95, 1, 1.25);
  mesh(sphere(r * 0.75), coat, bd, 0, r * 0.15, L * 0.18);
  mesh(sphere(r * 0.7), belly, bd, 0, -r * 0.3, L * 0.05).scale.set(0.8, 0.6, 1.2);
  // its Heart Gem, glowing at the chest
  mesh(new THREE.OctahedronGeometry(r * 0.16, 0), glow(gl, 1.3), bd, 0, -r * 0.05, L * 0.18 + r * 0.72).scale.set(1, 1.3, 0.6);
  // a fin crest down its back
  if (a.crest) for (let i = 0; i < 5; i++) {
    const c = mesh(new THREE.ConeGeometry(r * 0.12, r * (0.55 - Math.abs(i - 1.5) * 0.1), 4), crystal(gl), bd, 0, r * 0.95, L * (0.12 - i * 0.09));
    c.rotation.x = -0.35; c.scale.z = 2.4;
  }
  // big folded hind legs and long feet
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * r * 0.55, r * 0.75, -L * 0.18); pose.add(hip);
    mesh(sphere(r * 0.55), coat, hip, 0, -r * 0.2, 0).scale.set(0.6, 1, 1.2);
    const knee = new THREE.Group(); knee.position.set(0, -r * 0.6, -r * 0.1); hip.add(knee);
    mesh(new THREE.BoxGeometry(r * 0.28, r * 0.18, L * 0.38), mat(a.belly), knee, 0, -r * 0.1, L * 0.1);
    legs.push({ hip, knee, front: false, side: s });
    const fh = new THREE.Group(); fh.position.set(s * r * 0.35, r * 0.75, L * 0.22); pose.add(fh);
    mesh(limb(r * 0.14, r * 0.1, r * 0.8), coat, fh);
    const fk = new THREE.Group(); fk.position.y = -r * 0.8; fh.add(fk);
    legs.push({ hip: fh, knee: fk, front: true, side: s });
  }
  const neck = new THREE.Group(); neck.position.set(0, r * 1.55, L * 0.3); neck.rotation.x = 0.4; pose.add(neck);
  const head = new THREE.Group(); neck.add(head); head.rotation.x = -0.4;
  const hd = deco(head, decos);
  const hs = r * 0.55;
  mesh(muzzleHead(hs, hs), coat, hd);
  const ears = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * hs * 0.35, hs * 0.7, -hs * 0.3); e.rotation.set(-0.35, 0, -s * 0.18); head.add(e);
    const len = hs * (a.ears === 'long' ? 2.4 : 1.5);
    if (a.fronds) {
      // leaf fronds for ears, each with a glowing seed at the tip
      const leaf = mesh(sphere(hs * 0.34, 10), coat, e, 0, len * 0.55, 0);
      leaf.scale.set(0.85, len / (hs * 0.34) * 0.55, 0.25);
      mesh(sphere(hs * 0.16, 8), glow(gl, 1.1), e, 0, len * 1.12, 0);
    } else {
      const c = mesh(new THREE.CapsuleGeometry(hs * 0.28, len, 4, 8), coat, e, 0, hs * 1.3, 0);
      c.scale.z = 0.4;
      mesh(new THREE.CapsuleGeometry(hs * 0.16, hs * 2, 4, 6), mat(a.belly), c, 0, 0, hs * 0.06).scale.z = 0.3;
      if (a.dark) mesh(sphere(hs * 0.2, 6), mat(a.dark), c, 0, hs * 1.4, 0).scale.z = 0.4;
    }
    ears.push(e);
  }
  const tail = new THREE.Group(); tail.position.set(0, r * 1.25, -L * 0.42); pose.add(tail);
  const td = deco(tail, decos);
  const nt = a.tails || 1;
  for (let i = 0; i < nt; i++) mesh(sphere(r * 0.26, 10), i ? glow(gl, 0.6) : mat(a.belly, 1), td, nt > 1 ? (i - 0.5) * r * 0.4 : 0, nt > 1 ? -i * r * 0.1 : 0, 0);
  return { pose, body, legs, neck, tilt: 0.4, head, ears, tail, torsoY: r * 1.05, W: r * 0.95, legLen: r, stride: L * 1.6, hop: true };
}

// ---------- a bird ----------
function buildBird(a, root, decos) {
  const L = a.len, T = a.tall;
  const coat = mat(a.coat), belly = mat(a.belly);
  const gl = a.glow || '#ffe84a';
  const pose = new THREE.Group(); root.add(pose);
  const legLen = T * (a.longNeck ? 0.28 : 0.34);
  const r = L * 0.3;
  const body = new THREE.Group(); body.position.y = legLen + r * 0.8; pose.add(body);
  const bd = deco(body, decos);
  mesh(sphere(r), coat, bd).scale.set(0.85, 0.85, 1.35);
  mesh(sphere(r * 0.85), belly, bd, 0, -r * 0.22, r * 0.25).scale.set(0.8, 0.75, 1.1);
  mesh(new THREE.OctahedronGeometry(r * 0.16, 0), glow(gl, 1.3), bd, 0, -r * 0.05, r * 1.15).scale.set(1, 1.3, 0.6);
  // wings folded at the sides
  const wings = [];
  for (const s of [-1, 1]) {
    const w = new THREE.Group(); w.position.set(s * r * 0.72, r * 0.2, r * 0.2); body.add(w);
    mesh(sphere(r * 0.75, 10), mat(a.coat, 0.85), w, 0, 0, -r * 0.45).scale.set(0.25, 0.6, 1.4);
    // a glowing edge along the wing
    mesh(new THREE.BoxGeometry(r * 0.04, r * 0.05, r * 1.6), glow(gl, 0.6), w, s * r * 0.17, -r * 0.3, -r * 0.5);
    wings.push(w);
  }
  if (a.fan) {
    const fan = mesh(new THREE.CylinderGeometry(r * 1.6, r * 1.6, r * 0.08, 16, 1, false, -Math.PI / 2, Math.PI), a.fanCrystal ? crystal(gl) : mat(a.coat), bd, 0, r * 0.5, -r * 1.1);
    fan.rotation.x = Math.PI / 2 - 0.25;
    // glowing shards along the fan's edge
    if (a.fanCrystal) for (let i = 0; i < 7; i++) {
      const ang = -Math.PI / 2 + (i + 0.5) / 7 * Math.PI;
      mesh(new THREE.OctahedronGeometry(r * 0.13, 0), glow(gl, 1.2), bd, Math.sin(ang) * r * 1.45, r * 0.5 + Math.cos(ang) * r * 1.4 * Math.cos(0.25), -r * 1.1 - Math.cos(ang) * r * 1.4 * Math.sin(0.25) - r * 0.04);
    }
  } else {
    const nt = a.tails || 1;
    for (let i = 0; i < nt; i++) {
      const c = mesh(new THREE.ConeGeometry(r * 0.4, r * (nt > 1 ? 1.5 : 1.1), 8), i ? glow(gl, 0.5) : mat(a.coat), bd, nt > 1 ? (i - 0.5) * r * 0.5 : 0, r * 0.35, -r * 1.35);
      c.rotation.set(-Math.PI / 2 - 0.5, 0, nt > 1 ? (i - 0.5) * 0.5 : 0);
    }
  }
  // ribbon plumes trailing from the tail
  if (a.streamers) for (const s of [-1, 1]) {
    const st = mesh(new THREE.BoxGeometry(r * 0.16, r * 0.02, r * 2.4), glow(gl, 0.35), bd, s * r * 0.15, r * 0.2, -r * 2.2);
    st.rotation.x = -0.25;
  }
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * r * 0.35, legLen, 0); pose.add(hip);
    mesh(limb(L * 0.03, L * 0.02, legLen * 0.5), mat(a.dark, 0.6), hip);
    const knee = new THREE.Group(); knee.position.y = -legLen * 0.5; hip.add(knee);
    const kd = deco(knee, decos);
    mesh(limb(L * 0.02, L * 0.018, legLen * 0.5), mat(a.dark, 0.6), kd);
    for (const k of [-0.5, 0, 0.5]) { const toe = mesh(new THREE.BoxGeometry(L * 0.012, L * 0.01, L * 0.12), mat(a.dark, 0.6), kd, 0, -legLen * 0.5, L * 0.04); toe.rotation.y = k; }
    legs.push({ hip, knee, front: true, side: s });
  }
  const neckLen = T * (a.longNeck ? 0.4 : 0.22);
  const neck = new THREE.Group(); neck.position.set(0, legLen + r * 1.2, r * 0.9); neck.rotation.x = 0.25; pose.add(neck);
  const nd = deco(neck, decos);
  mesh(limb(r * 0.32, r * 0.26, neckLen), mat(a.head || a.coat), nd, 0, neckLen, 0);
  // a frill fanned round the throat
  if (a.frill) mesh(new THREE.CylinderGeometry(r * 0.75, r * 0.3, r * 0.06, 12, 1, false, -Math.PI * 0.8, Math.PI * 1.6), crystal(gl), nd, 0, neckLen * 0.35, 0).rotation.x = 0.4;
  const head = new THREE.Group(); head.position.y = neckLen; head.rotation.x = -0.25; neck.add(head);
  const hd = deco(head, decos);
  const hs = r * (a.longNeck ? 0.38 : 0.45);
  mesh(muzzleHead(hs, hs * (a.water ? 0.8 : 0.4)), mat(a.head || a.coat), hd);
  // a plume on the head: a crystal fin, a tuft of feathers, or a crest that crackles with sparks
  if (a.plume === 'fin') { const f = mesh(new THREE.ConeGeometry(hs * 0.5, hs * 1.6, 4), crystal(gl), hd, 0, hs * 1.1, -hs * 0.3); f.rotation.x = -0.6; f.scale.z = 0.25; }
  else if (a.plume === 'tuft') for (const k of [-0.35, 0, 0.35]) { const f = mesh(new THREE.ConeGeometry(hs * 0.12, hs * 1.4, 5), mat(a.dark, 0.7), hd, k * hs * 0.4, hs * 1.3, -hs * 0.1); f.rotation.set(-0.4, 0, -k); mesh(sphere(hs * 0.12, 6), glow(gl, 1), hd, k * hs * 0.75, hs * 1.95, -hs * 0.35); }
  else if (a.plume === 'spark') for (const k of [-0.5, -0.17, 0.17, 0.5]) shard(hd, glow(gl, 1.1), [0, hs * 0.75, k * hs], [k * -0.8, 0, 0], hs * (1.1 - Math.abs(k) * 0.6), hs * 0.12);
  return { pose, body, legs, neck, tilt: 0.25, head, ears: [], wings, tail: new THREE.Group(), torsoY: legLen + r * 0.8, W: r * 0.85, legLen, stride: legLen * 2, bird: true };
}

// The whole creature, facing +z, feet on y = 0
export function buildAnimal(a) {
  const root = new THREE.Group();
  const decos = [];
  const parts = a.shape === 'bird' ? buildBird(a, root, decos) : a.shape === 'hopper' ? buildHopper(a, root, decos) : buildQuad(a, root, decos);
  const kind = `${a.shape}|${a.name}|${a.len}|${a.tall}|${a.girth || 1}|${a.legs || 0}`;
  decos.forEach((g, i) => bake(g, `${kind}|${i}`));
  // glowing motes drifting about it (the rarest kinds)
  if (a.motes) {
    parts.motes = [];
    for (let i = 0; i < 5; i++) {
      const m = mesh(sphere(a.tall * 0.025, 6), glow(a.glow || '#ffffff', 1.4), root);
      m.castShadow = false;
      parts.motes.push(m);
    }
  }
  parts.phase = Math.random() * 10;
  parts.seed = Math.random() * 100;
  parts.last = null;
  root.userData.beast = parts;
  root.userData.height = a.shape === 'quad' ? a.tall * 1.12 : a.tall;
  return root;
}

// Walk, trot, gallop or hop at `speed` m/s; recharge (head down to the ground), look about and swish
// the tail when still. `grazing`: head down, drawing charge from the ground (a pet charging itself,
// see riding.js)
export function animateAnimal(root, t, speed = 0, grazing = false) {
  const p = root.userData.beast;
  if (!p || p.dying) return;
  const dt = p.last === null ? 0 : Math.min(0.1, t - p.last);
  p.last = t;
  // past 10 m/s the stride lengthens instead of the legs going faster (a mount galloping 80 km/h
  // would otherwise be a blur of legs)
  p.phase += dt * (Math.min(speed, Math.max(10, 2.8 * p.stride)) / p.stride) * Math.PI * 2;
  const ph = p.phase;
  const run = speed > p.stride * 2.4;
  const amp = Math.min(0.85, speed * 0.12 + (speed > 0.05 ? 0.25 : 0));
  if (p.hop) {
    // a hop: hind legs kick, the body lifts and pitches
    const k = speed > 0.1 ? Math.abs(Math.sin(ph)) : 0;
    p.pose.position.y = k * p.torsoY * 0.9;
    p.pose.rotation.x = speed > 0.1 ? Math.cos(ph) * 0.25 : 0;
    for (const l of p.legs) l.hip.rotation.x = l.front ? -k * 0.6 : k * 0.9;
  } else {
    for (let i = 0; i < p.legs.length; i++) {
      const l = p.legs[i];
      // walking: one foot after another round the body; galloping: front pair, then hind pair.
      // Six legs walk in two tripods (front and back of one side with the middle of the other).
      const off = p.bird ? (l.side > 0 ? Math.PI : 0)
        : run ? (l.front ? 0 : l.mid ? Math.PI * 0.5 : Math.PI) + (l.side > 0 ? 0.6 : 0)
          : p.legs.length > 4 ? ((l.side < 0) !== !!l.mid ? 0 : Math.PI)
            : [Math.PI * 0.5, Math.PI * 1.5, 0, Math.PI][i];
      const s = Math.sin(ph + off), c = Math.cos(ph + off);
      l.hip.rotation.x = -s * amp * (p.bird ? 0.9 : 0.75);
      l.knee.rotation.x = Math.max(0, c) * amp * (l.front ? 1.3 : 0.9) * (p.bird ? -1 : 1);
    }
    p.body.position.y = p.torsoY + (speed > 0.05 ? Math.abs(Math.sin(ph * (run ? 1 : 2))) * p.legLen * (run ? 0.08 : 0.03) : 0);
    p.pose.rotation.x = run ? Math.sin(ph) * 0.06 : 0;
  }
  // recharging (head down to the ground) now and then while standing; a bird pecks
  const still = speed < 0.05;
  const g = still ? (grazing ? 0.88 + Math.sin(t * 3.1 + p.seed) * 0.1 : Math.min(1, Math.max(0, Math.sin(t * 0.35 + p.seed) * 2.2 - 0.9))) : 0;
  p.graze = (p.graze || 0) + (g - (p.graze || 0)) * Math.min(1, dt * 3);
  const peck = p.bird && still ? Math.max(0, Math.sin(t * 5 + p.seed)) * 0.6 * p.graze : 0;
  p.neck.rotation.x = p.tilt + p.graze * (p.bird ? 0.9 : 1.25) + peck + (p.bird && !still ? Math.sin(ph * 2) * 0.15 : 0);
  p.neck.rotation.y = still ? Math.sin(t * 0.5 + p.seed * 2) * 0.25 * (1 - p.graze) : 0;
  for (let i = 0; i < p.ears.length; i++) p.ears[i].rotation.x = Math.sin(t * 7 + i + p.seed) > 0.96 ? -0.3 : 0;
  p.tail.rotation.z = Math.sin(t * 2.2 + p.seed) * 0.3;
  if (p.wings) for (const w of p.wings) w.rotation.z = speed > 3.5 ? Math.sin(t * 25) * 0.8 * (w.position.x > 0 ? -1 : 1) : 0;
  // wing fins: folded at rest, lifted and beating at a gallop
  if (p.wingfins) for (const w of p.wingfins) {
    const s = w.position.x > 0 ? 1 : -1;
    const lift = run ? 0.9 + Math.sin(ph * 2) * 0.35 : speed > 0.05 ? 0.2 : Math.max(0, Math.sin(t * 0.6 + p.seed)) * 0.15;
    w.rotation.z = s * (-0.5 - lift);
  }
  if (p.motes) for (let i = 0; i < p.motes.length; i++) {
    const k = t * 0.6 + i * 1.257 + p.seed;
    p.motes[i].position.set(Math.cos(k) * p.W * 2.2, p.torsoY * (1.1 + Math.sin(k * 1.7) * 0.35), Math.sin(k) * p.W * 3);
  }
}

// Fallen: it rolls onto its side (k from 0 to 1), legs stiff
export function lieDown(root, k) {
  const p = root.userData.beast;
  if (!p) return;
  p.dying = true;
  const e = 1 - (1 - Math.min(1, k)) ** 3;
  p.pose.rotation.set(0, 0, e * Math.PI / 2);
  p.pose.position.set(e * p.torsoY * 0.95, e * p.W * 0.95, 0);
  for (const l of p.legs) { l.hip.rotation.x = (l.front ? -0.3 : 0.3) * e; l.knee.rotation.x = 0.1 * e; }
  p.neck.rotation.x = p.tilt + 0.4 * e;
}
