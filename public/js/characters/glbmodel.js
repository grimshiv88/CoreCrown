// Bodies made in Blender (see tools/models): a .glb with its textures, a skeleton and its own
// animations (Idle, Walk, Attack), loaded the first time one is needed and shared after that.
//
// A creature that has one (`model` on its kind in creatures.js) is first built the usual way, so
// it stands there at once; when the .glb has come in, the built-up body is swapped for it. The
// creature code goes on driving it the same way: animateCharacter() moves it (idle and walk
// blended by speed), poseBlow() plays its Attack, poseFlinch() jolts it back, and a death lays the
// whole body down. Nothing is fetched before the world opens: the loader and the model come only
// when such a creature is made (the King of Dragons: when you come near Emberhorn Citadel).
// Off switch: ?off=models (features.mjs) keeps the built-up bodies.
import * as THREE from 'three';
import { featureOn } from '../features.mjs';

// `height`: how tall the model stands in the file (metres, top of the head), so it can be scaled
// to the height the game gives that body. Each model comes in two builds: `-full` (sharp 2048 body
// textures, for Far view and Finest detail) and `-lean` (1024 and smaller: phones, Balanced and
// Battery saver), so a phone neither downloads nor holds the big pictures.
export const MODELS = {
  'king-of-dragons': { url: 'models/king-of-dragons', height: 2.33 },
};
let full = true;
export function setModelDetail(sharp) { full = !!sharp; } // (from the graphics setting: world.js)

const cache = new Map(); // id (and build) -> Promise<{ scene, clips }>
let loader = null;
async function getLoader() {
  if (!loader) {
    loader = (async () => {
      const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
        import('../../vendor/three-addons/loaders/GLTFLoader.js'),
        import('../../vendor/three-addons/libs/meshopt_decoder.module.js'),
      ]);
      await MeshoptDecoder.ready;
      const l = new GLTFLoader();
      l.setMeshoptDecoder(MeshoptDecoder);
      return l;
    })();
  }
  return loader;
}
// the file as bytes: the .glb itself, or (the preview can only host text) the same file in base64
async function fetchBytes(url) {
  try {
    const res = await fetch(url);
    if (res.ok) {
      const buf = await res.arrayBuffer();
      if (new Uint32Array(buf, 0, 1)[0] === 0x46546c67) return buf; // 'glTF'
    }
  } catch { /* try the text copy */ }
  const res = await fetch(`${url}.b64.txt`);
  if (!res.ok) throw new Error(`no model at ${url}`);
  return Uint8Array.from(atob((await res.text()).trim()), (c) => c.charCodeAt(0)).buffer;
}
// A plain model (no skeleton) at `url`, such as a sword remade in Blender (gear.js): its scene,
// loaded once and shared (clone it to show it), with the same studio for its metal to reflect.
export const modelDetailSharp = () => full;
export function loadGlb(url) {
  if (!cache.has(url)) {
    cache.set(url, (async () => {
      const [l, buf] = await Promise.all([getLoader(), fetchBytes(url)]);
      const gltf = await new Promise((ok, fail) => l.parse(buf, '', ok, fail));
      const env = studioLight();
      gltf.scene.traverse((o) => {
        const m = o.isMesh && o.material;
        if (!m) return;
        o.castShadow = true;
        if (m.emissiveMap) m.emissiveIntensity = Math.max(m.emissiveIntensity, 1);
        m.envMap = env; m.envMapIntensity = 0.9;
      });
      return gltf.scene;
    })());
    cache.get(url).catch(() => cache.delete(url));
  }
  return cache.get(url);
}
export function loadModel(id) {
  const key = `${id}-${full ? 'full' : 'lean'}`;
  if (!cache.has(key)) {
    const def = MODELS[id];
    cache.set(key, (async () => {
      const [l, buf] = await Promise.all([getLoader(), fetchBytes(`${def.url}-${full ? 'full' : 'lean'}.glb`)]);
      const gltf = await new Promise((ok, fail) => l.parse(buf, '', ok, fail));
      const env = studioLight();
      gltf.scene.traverse((o) => {
        if (!o.isMesh) return;
        o.frustumCulled = false; // (a skinned body's bounds don't follow its pose)
        const m = o.material;
        if (!m) return;
        if (m.emissiveMap) m.emissiveIntensity = Math.max(m.emissiveIntensity, 1);
        // metal shows what it reflects: indoors the world has nothing for it to (scene.environment
        // is null there) and steel and gold went black, so the model carries a soft studio of its own
        m.envMap = env; m.envMapIntensity = 0.9;
      });
      return { scene: gltf.scene, clips: gltf.animations };
    })());
    cache.get(key).catch(() => cache.delete(key)); // (a failed fetch may be tried again by the next one)
  }
  return cache.get(key);
}

// A soft warm studio for metal to reflect: bright above, a mid wall all round, dark floor. Six
// small pictures; the renderer turns them into the blurred reflections rough metal needs.
let studio = null;
function studioLight() {
  if (studio) return studio;
  const side = (top, mid, low) => {
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 32);
    gr.addColorStop(0, top); gr.addColorStop(0.5, mid); gr.addColorStop(1, low);
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
    return c;
  };
  const wall = side('#e8ddd0', '#8a7a6c', '#2a2420');
  const up = side('#fff4e6', '#fff4e6', '#fff4e6'), down = side('#1c1814', '#1c1814', '#1c1814');
  studio = new THREE.CubeTexture([wall, wall, up, down, wall, wall]);
  studio.colorSpace = THREE.SRGBColorSpace;
  studio.needsUpdate = true;
  return studio;
}

// Wrap a built-up body so it can be swapped for model `id` once that has loaded. Returns the
// holder: a group whose first child is the body (as crowd.js expects), with the same userData.
export function modelBody(id, built) {
  const holder = new THREE.Group();
  holder.add(built);
  holder.userData.height = built.userData.height;
  holder.userData.rig = built.userData.rig;
  if (!featureOn('models') || !MODELS[id]) return holder;
  loadModel(id).then(async (src) => {
    if (holder.userData.gone) return;
    const { clone } = await import('../../vendor/three-addons/utils/SkeletonUtils.js');
    const body = clone(src.scene);
    const H = holder.userData.height, s = H / MODELS[id].height;
    const inner = new THREE.Group();
    inner.add(body);
    body.scale.setScalar(s);
    inner.userData.height = H;
    const was = holder.children[0];
    inner.visible = was.visible;
    holder.remove(was);
    holder.add(inner);
    holder.children.unshift(holder.children.pop()); // (the body is always children[0])
    holder.userData.lodShadow = undefined; // (crowd.js sets the new meshes' shadows again)
    holder.userData.rig = inner.userData.rig = makeRig(holder, body, src.clips, H);
    disposeBuilt(was);
  }).catch((e) => console.warn(`[model] ${id} stays built-up:`, e.message));
  return holder;
}
// the built-up body's own shapes (its materials and shared shapes are left alone)
function disposeBuilt(body) {
  body.traverse((o) => { if (o.isMesh && !o.geometry.userData.shared) o.geometry.dispose?.(); });
}

function makeRig(root, body, clips, height) {
  const mixer = new THREE.AnimationMixer(body);
  const act = {};
  for (const c of clips) act[c.name.toLowerCase()] = mixer.clipAction(c);
  for (const k of ['idle', 'walk']) if (act[k]) { act[k].play(); act[k].setEffectiveWeight(k === 'idle' ? 1 : 0); }
  if (act.attack) { act.attack.play(); act.attack.setEffectiveWeight(0); act.attack.paused = true; } // (its time is set by the blow)
  return { root, glb: { mixer, act, last: null, walk: 0 }, height };
}

// Each frame: idle and walk blended by speed (game units: about 1 at a walk). A blow or a flinch
// is put on top afterwards, the same frame (poseModelBlow, poseModelFlinch).
export function animateModel(rig, t, speed) {
  const G = rig.glb;
  const dt = G.last === null ? 0 : Math.max(0, Math.min(0.1, t - G.last));
  G.last = t;
  const want = Math.min(1, speed / 0.6);
  G.walk += (want - G.walk) * Math.min(1, dt * 6);
  const { idle, walk, attack } = G.act;
  if (walk) { walk.setEffectiveWeight(G.walk); walk.setEffectiveTimeScale(0.6 + Math.min(speed, 2) * 0.5); }
  if (idle) idle.setEffectiveWeight(1 - G.walk);
  if (attack) attack.setEffectiveWeight(0);
  G.mixer.update(dt);
  rig.root.children[0].rotation.x = 0;
}

// `k`: 0 -> 1 through a blow (mobstrike.js): the Attack, at that moment of it
export function poseModelBlow(rig, k) {
  const G = rig.glb, a = G.act.attack;
  if (!a || k >= 1) return;
  a.setEffectiveWeight(1);
  a.time = k * a.getClip().duration;
  G.act.idle?.setEffectiveWeight(0);
  G.act.walk?.setEffectiveWeight(0);
  G.mixer.update(0);
}
// struck: `a` 0..1 how far back it is thrown just now (the whole body rocks back a little)
export function poseModelFlinch(rig, a) { rig.root.children[0].rotation.x = -0.08 * a; }
