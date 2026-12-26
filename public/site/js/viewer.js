// The Codex's turning model of an item: the same model the game draws (characters/icons.js), lit in
// the same studio, that you turn all the way round by dragging (or with the arrow keys). It turns
// slowly by itself while you leave it be, unless the device asks for less motion.
// One WebGL canvas serves the whole site: opening another item moves it to the new page, so the
// site never holds more than one drawing context however many items are looked at.
import * as THREE from 'three';
import { itemModel, lightStudio } from '../../js/characters/icons.js';

let renderer = null, scene = null, camera = null, holder = null, current = null, studioEnv = null, bladeEnv = null;
const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const view = { yaw: 0.6, pitch: 0.12, dist: 3, zoom: 1, idleAt: 0, turning: false, running: false, shown: false, box: null };

function setup() {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.4; // (a touch brighter than the bag's pictures: it sits on a dark page)
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(30, 1, 0.01, 60);
  lightStudio(renderer, scene);
  studioEnv = scene.environment;
  holder = new THREE.Group();
  scene.add(holder);
  const cv = renderer.domElement;
  cv.className = 'viewer-canvas';
  cv.tabIndex = 0;
  cv.setAttribute('role', 'img');
  // drag to turn it (up and down a little too); a tap does nothing else
  let drag = null;
  cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, yaw: view.yaw, pitch: view.pitch }; cv.setPointerCapture(e.pointerId); view.turning = true; wake(); });
  cv.addEventListener('pointermove', (e) => {
    if (!drag) return;
    view.yaw = drag.yaw + (e.clientX - drag.x) * 0.011;
    view.pitch = Math.max(-0.7, Math.min(0.9, drag.pitch + (e.clientY - drag.y) * 0.006));
    wake();
  });
  const up = () => { drag = null; view.turning = false; view.idleAt = performance.now(); };
  // the wheel, or two fingers pinching, brings it closer to look at the detail
  cv.addEventListener('wheel', (e) => { e.preventDefault(); view.zoom = Math.max(0.35, Math.min(1.6, view.zoom * Math.exp(e.deltaY * 0.0012))); view.idleAt = performance.now(); wake(); }, { passive: false });
  const touches = new Map();
  let pinch = null;
  cv.addEventListener('pointerdown', (e) => { touches.set(e.pointerId, e); if (touches.size === 2) { const [a, b] = [...touches.values()]; pinch = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), zoom: view.zoom }; drag = null; } });
  cv.addEventListener('pointermove', (e) => {
    if (!touches.has(e.pointerId)) return;
    touches.set(e.pointerId, e);
    if (pinch && touches.size === 2) { const [a, b] = [...touches.values()]; view.zoom = Math.max(0.35, Math.min(1.6, pinch.zoom * pinch.d / Math.max(10, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)))); wake(); }
  });
  const lift = (e) => { touches.delete(e.pointerId); if (touches.size < 2) pinch = null; };
  cv.addEventListener('pointerup', lift);
  cv.addEventListener('pointercancel', lift);
  cv.addEventListener('dblclick', () => { view.zoom = 1; view.yaw = 0.6; view.pitch = 0.12; wake(); });
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('keydown', (e) => {
    const k = { ArrowLeft: [-0.25, 0], ArrowRight: [0.25, 0], ArrowUp: [0, -0.15], ArrowDown: [0, 0.15] }[e.key];
    if (!k) return;
    e.preventDefault();
    view.yaw += k[0]; view.pitch = Math.max(-0.7, Math.min(0.9, view.pitch + k[1])); view.idleAt = performance.now();
    wake();
  });
  // drawn only while it is on the screen
  new IntersectionObserver((list) => { view.shown = list.some((q) => q.isIntersecting); if (view.shown) wake(); }).observe(cv);
}

// Items remade in Blender (public/models/items/<id>.glb, listed in index.json): the detailed model
// takes the place of the game's own once it has come in. Fetched only when an item page opens.
let blenderList = null;
const blenderIds = () => (blenderList ||= fetch('../models/items/index.json').then((r) => (r.ok ? r.json() : [])).then((a) => new Set(Array.isArray(a) ? a : [])).catch(() => new Set()));
let gltf = null;
async function blenderModel(id) {
  gltf ||= Promise.all([import('../../vendor/three-addons/loaders/GLTFLoader.js'), import('../../vendor/three-addons/libs/meshopt_decoder.module.js')])
    .then(([{ GLTFLoader }, { MeshoptDecoder }]) => { const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder); return l; });
  const loader = await gltf;
  return (await loader.loadAsync(`../models/items/${encodeURIComponent(id)}.glb`)).scene;
}
// Mirror-polished Blender blades reflect what is round them, so they get a room of their own: dark,
// with tall bright strips all round the horizon and a soft sky, so the flat of the blade catches a
// clear line of light from any side instead of a dull grey. Made once, on the first Blender model.
function bladeRoom() {
  if (bladeEnv) return bladeEnv;
  const room = new THREE.Scene();
  room.background = new THREE.Color('#1e2733');
  const strip = new THREE.PlaneGeometry(0.7, 6);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2, warm = i % 3 === 0;
    const m = new THREE.Mesh(strip, new THREE.MeshBasicMaterial({ color: new THREE.Color(warm ? '#ffe2b8' : '#eef4ff').multiplyScalar(i % 2 ? 3 : 6), side: THREE.DoubleSide }));
    m.position.set(Math.cos(a) * 5, 0.5, Math.sin(a) * 5);
    m.lookAt(0, 0.5, 0);
    room.add(m);
  }
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#9fb6d6').multiplyScalar(1.2), side: THREE.DoubleSide }));
  sky.position.set(0, 5, 0);
  sky.lookAt(0, 0, 0);
  room.add(sky);
  const pmrem = new THREE.PMREMGenerator(renderer);
  bladeEnv = pmrem.fromScene(room, 0.01).texture;
  pmrem.dispose();
  strip.dispose();
  room.traverse((o) => { if (o.geometry !== strip) o.geometry?.dispose(); o.material?.dispose(); });
  return bladeEnv;
}
function dispose(o) { o.traverse((q) => { q.geometry?.dispose(); }); }

function place(id, plus) {
  for (const o of [...holder.children]) { holder.remove(o); dispose(o); }
  const obj = itemModel(id, plus);
  if (!obj) return false;
  scene.environment = studioEnv;
  obj.rotation.set(0, 0, 0); // (upright on the turntable, not leaning as in the bag's pictures)
  delete obj.userData.focus;
  fit(obj);
  // the Blender model, where there is one, comes in after (plus-upgraded looks stay the game's own)
  if (!plus) blenderIds().then((ids) => (ids.has(id) ? blenderModel(id) : null)).then((m) => {
    if (!m || current !== id) return;
    for (const o of [...holder.children]) { holder.remove(o); dispose(o); }
    scene.environment = bladeRoom();
    fit(m, true);
    wake();
  }).catch(() => {});
  return true;
}
function fit(obj, keepView = false) {
  holder.add(obj);
  holder.position.set(0, 0, 0);
  holder.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(holder);
  const centre = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  holder.position.sub(centre);
  // far enough back that it stays in the picture whichever way it is turned
  const across = Math.hypot(size.x, size.z), tall = size.y;
  const fit = (s) => s / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  view.dist = Math.max(fit(tall) * 1.12, fit(across) * 1.25, 0.4) + across / 2;
  if (!keepView) { view.yaw = 0.6; view.pitch = 0.12; view.zoom = 1; view.idleAt = performance.now(); }
}

function frame(t) {
  const cv = renderer.domElement;
  if (!cv.isConnected || !view.shown || document.hidden) { view.running = false; return; }
  const w = cv.clientWidth, h = cv.clientHeight;
  if (w && h && (cv.width !== Math.round(w * renderer.getPixelRatio()) || cv.height !== Math.round(h * renderer.getPixelRatio()))) {
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  // turning by itself once left alone for a moment
  const idle = !view.turning && t - view.idleAt > 2500;
  if (idle && !still) view.yaw += 0.006;
  const d = view.dist * view.zoom;
  camera.position.set(Math.sin(view.yaw) * Math.cos(view.pitch) * d, Math.sin(view.pitch) * d, Math.cos(view.yaw) * Math.cos(view.pitch) * d);
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
  // (with nothing moving, it stops drawing until you touch it)
  if (view.turning || !idle || !still) requestAnimationFrame(frame);
  else view.running = false;
}
function wake() { if (!view.running && renderer) { view.running = true; requestAnimationFrame(frame); } }
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });

// The turning model of an item, as an element to put in a page (null when it has no model or the
// device has no WebGL). `name` is read out to screen readers.
export function itemViewer(id, name, plus = 0) {
  try {
    if (!renderer) setup();
    current = id;
    if (!place(id, plus)) return null;
  } catch {
    return null;
  }
  const box = document.createElement('figure');
  box.className = 'viewer';
  renderer.domElement.setAttribute('aria-label', `${name}, a 3D model. Drag, or use the arrow keys, to turn it.`);
  box.append(renderer.domElement);
  const hint = document.createElement('figcaption');
  hint.className = 'viewer-hint';
  hint.textContent = 'Drag to turn · scroll or pinch to zoom';
  box.append(hint);
  view.shown = true;
  wake();
  return box;
}
export const viewing = () => current;
