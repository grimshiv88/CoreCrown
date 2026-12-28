// Give the packed King of Dragons a blank face: no eyes, teeth or open mouth, one smooth closed muzzle.
// (No character has a face: Mohammed, 2026-12-28.) Works on a packed build, whose own pictures are left
// untouched:  node blank_face.mjs in-full.glb out-full.glb 512   (and in-lean.glb out-lean.glb 256)
// 1. writes the model's points out, 2. blank_face.py cuts the face away and makes the muzzle and its
// pictures (coloured from the scales it replaces), 3. puts them into the .glb and packs it again.
// Needs @gltf-transform/core, functions, extensions 4, meshoptimizer and sharp; python3 with numpy, scipy, pillow.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
const need = createRequire(path.join(process.cwd(), 'x.js')); // (the packages are in the folder it is run from)
const { NodeIO } = need('@gltf-transform/core');
const { ALL_EXTENSIONS } = need('@gltf-transform/extensions');
const { dequantize, meshopt, prune } = need('@gltf-transform/functions');
const { MeshoptDecoder, MeshoptEncoder } = need('meshoptimizer');
const sharp = need('sharp');

const [, , src, dst, size = '512'] = process.argv;
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(src);
await doc.transform(dequantize());
const root = doc.getRoot(), mesh = root.listMeshes()[0], tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'king-'));
const prim = (name) => mesh.listPrimitives().find((p) => p.getMaterial().getName() === name);
const put = (n, a) => fs.writeFileSync(path.join(tmp, n), Buffer.from(a.buffer, a.byteOffset, a.byteLength));
for (const name of ['king_body', 'king_gear']) {
  const p = prim(name);
  for (const s of ['POSITION', 'TEXCOORD_0', 'NORMAL']) put(`${name}.${s}`, Float32Array.from(p.getAttribute(s).getArray()));
  put(`${name}.IDX`, Uint32Array.from(p.getIndices().getArray()));
}
const M = prim('king_body').getMaterial();
await sharp(M.getBaseColorTexture().getImage()).png().toFile(path.join(tmp, 'color.png'));
await sharp(M.getMetallicRoughnessTexture().getImage()).png().toFile(path.join(tmp, 'orm.png'));
execFileSync('python3', [path.join(path.dirname(fileURLToPath(import.meta.url)), 'blank_face.py'), tmp, size], { stdio: 'inherit' });

const get = (n, T) => { const b = fs.readFileSync(path.join(tmp, n)); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
for (const name of ['king_body', 'king_gear']) prim(name).getIndices().setArray(get(`${name}.KEEP`, Uint32Array));
const buffer = root.listBuffers()[0];
const acc = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
const pos = get('new.POSITION', Float32Array), n = pos.length / 3;
const head = root.listSkins()[0].listJoints().findIndex((j) => j.getName() === 'head');
const joints = new Uint8Array(n * 4), weights = new Float32Array(n * 4);
for (let i = 0; i < n; i++) { joints[i * 4] = head; weights[i * 4] = 1; }
const pic = async (file, name) => doc.createTexture(name).setMimeType('image/webp').setImage(await sharp(path.join(tmp, file)).webp({ quality: 85 }).toBuffer());
const mat = doc.createMaterial('king_face').setBaseColorTexture(await pic('new_color.png', 'face_basecolor'))
  .setNormalTexture(await pic('new_normal.png', 'face_normal')).setMetallicRoughnessTexture(await pic('new_orm.png', 'face_orm'));
mat.setRoughnessFactor(M.getRoughnessFactor()).setMetallicFactor(M.getMetallicFactor());
mesh.addPrimitive(doc.createPrimitive().setMaterial(mat).setIndices(acc('SCALAR', get('new.IDX', Uint32Array)))
  .setAttribute('POSITION', acc('VEC3', pos)).setAttribute('NORMAL', acc('VEC3', get('new.NORMAL', Float32Array)))
  .setAttribute('TEXCOORD_0', acc('VEC2', get('new.TEXCOORD_0', Float32Array)))
  .setAttribute('JOINTS_0', acc('VEC4', joints)).setAttribute('WEIGHTS_0', acc('VEC4', weights)));
await doc.transform(prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(dst, doc);
fs.writeFileSync(`${dst}.b64.txt`, fs.readFileSync(dst).toString('base64')); // (the preview can only host text)
fs.rmSync(tmp, { recursive: true });
