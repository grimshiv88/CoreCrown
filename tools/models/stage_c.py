"""Stage C: game materials from the baked pictures, a skeleton, skin weights, animations, and a .glb.
Usage: python stage_c.py <b.blend> <texdir> <out.glb>"""
import bpy, bmesh, sys, os, math, numpy as np
from mathutils import Vector, Matrix, Quaternion
Bf, TEX, OUT = sys.argv[-3], sys.argv[-2], sys.argv[-1]
bpy.ops.wm.open_mainfile(filepath=Bf)
S = bpy.context.scene
GROUPS = ['body', 'gear', 'wings']
LO = {g: bpy.data.objects['LO_' + g] for g in GROUPS}
for o in list(bpy.data.collections['HI'].objects):
    if o.name != 'Body': bpy.data.objects.remove(o, do_unlink=True)  # (the body is kept for the skin weights)

# ------------------------------------------------------------------ materials from the bakes
def img_from(arr, name, colour):
    h, w = arr.shape[:2]
    im = bpy.data.images.new(name, w, h, alpha=False)
    im.colorspace_settings.name = 'sRGB' if colour else 'Non-Color'
    a = np.ones((h, w, 4), np.float32); a[..., :arr.shape[2]] = arr
    im.pixels.foreach_set(a.ravel())
    im.filepath_raw = os.path.join(TEX, name + '.png'); im.file_format = 'PNG'; im.save()
    return im
def load(name):
    im = bpy.data.images.load(os.path.join(TEX, name + '.png')); return im
EMIT_SCALE = 4.0  # glow strength that maps to white in the glow picture
for g in ([] if os.environ.get('RIGTEST') else GROUPS):
    col = load(f'{g}_color'); c = np.empty(col.size[0] * col.size[1] * 4, np.float32); col.pixels.foreach_get(c)
    c = c.reshape(col.size[1], col.size[0], 4)[..., :3]
    ao = np.load(os.path.join(TEX, f'{g}_ao.npy')).astype(np.float32)
    c = c * (0.45 + 0.55 * ao[..., None])          # creases a little darker
    colour = img_from(c, f'{g}_basecolor', True)
    rm = np.load(os.path.join(TEX, f'{g}_rm.npy')).astype(np.float32)
    orm = np.stack([np.ones_like(rm[..., 0]), rm[..., 0], rm[..., 1]], -1)
    ormi = img_from(orm, f'{g}_orm', False)
    e = np.load(os.path.join(TEX, f'{g}_emit.npy')).astype(np.float32)
    glow = e.max() > 0.01
    if glow: emi = img_from(np.clip(e / EMIT_SCALE, 0, 1), f'{g}_emissive', True)
    nrm = load(f'{g}_normal'); nrm.colorspace_settings.name = 'Non-Color'
    m = bpy.data.materials.new(f'king_{g}'); nt = m.node_tree
    p = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    def tex(im):
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = im; return n
    nt.links.new(tex(colour).outputs['Color'], p.inputs['Base Color'])
    t = tex(ormi); sep = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(t.outputs['Color'], sep.inputs['Color'])
    nt.links.new(sep.outputs['Green'], p.inputs['Roughness']); nt.links.new(sep.outputs['Blue'], p.inputs['Metallic'])
    nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(tex(nrm).outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], p.inputs['Normal'])
    if glow:
        nt.links.new(tex(emi).outputs['Color'], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = EMIT_SCALE
    if g == 'wings': m.use_backface_culling = False
    else: m.use_backface_culling = True
    LO[g].data.materials.clear(); LO[g].data.materials.append(m)
    print(g, 'glow' if glow else 'no glow', flush=True)

# ------------------------------------------------------------------ the skeleton (Blender: Z up, he faces -Y; his right is -X)
TAIL = [(0, 0.12, 1.02), (0, 0.36, 0.82), (0.04, 0.60, 0.52), (0.17, 0.86, 0.25), (0.42, 1.08, 0.10), (0.72, 1.17, 0.07), (1.0, 1.12, 0.055), (1.18, 0.98, 0.045)]
BONES = [  # name, head, tail, parent, deform
    ('root', (0, 0, 0), (0, 0, 0.3), None),
    ('hips', (0, 0.02, 1.0), (0, 0.0, 1.2), 'root'),
    ('spine', (0, 0.0, 1.2), (0, 0.015, 1.45), 'hips'),
    ('chest', (0, 0.015, 1.45), (0, 0.04, 1.72), 'spine'),
    ('neck', (0, 0.05, 1.72), (0, 0.01, 1.98), 'chest'),
    ('neck2', (0, 0.01, 1.98), (0, -0.06, 2.17), 'neck'),
    ('head', (0, -0.06, 2.17), (0, -0.33, 2.25), 'neck2'),
]
for s, side in ((1, 'L'), (-1, 'R')):
    BONES += [
        (f'clavicle.{side}', (s * 0.07, 0.03, 1.70), (s * 0.30, 0.02, 1.73), 'chest'),
        (f'upperarm.{side}', (s * 0.355, 0.02, 1.70), (s * 0.43, -0.05, 1.40), f'clavicle.{side}'),
        (f'forearm.{side}', (s * 0.43, -0.05, 1.40), (s * 0.215, -0.315, 1.075), f'upperarm.{side}'),
        (f'hand.{side}', (s * 0.215, -0.315, 1.075), (s * 0.17, -0.42, 1.03), f'forearm.{side}'),
        (f'thigh.{side}', (s * 0.13, 0.0, 1.0), (s * 0.17, -0.14, 0.60), 'hips'),
        (f'shin.{side}', (s * 0.17, -0.14, 0.60), (s * 0.18, 0.07, 0.24), f'thigh.{side}'),
        (f'foot.{side}', (s * 0.18, 0.07, 0.24), (s * 0.19, -0.075, 0.05), f'shin.{side}'),
        (f'toe.{side}', (s * 0.19, -0.075, 0.05), (s * 0.19, -0.24, 0.025), f'foot.{side}'),
        (f'wing1.{side}', (s * 0.15, 0.19, 1.70), (s * 0.56, 0.42, 2.03), 'chest'),
        (f'wing2.{side}', (s * 0.56, 0.42, 2.03), (s * 0.93, 0.52, 2.38), f'wing1.{side}'),
    ]
    T = [(s * 1.78, 0.68, 2.64), (s * 2.04, 0.76, 2.04), (s * 1.87, 0.74, 1.38), (s * 1.40, 0.62, 0.90)]
    for k, tp in enumerate(T): BONES.append((f'wingf{k}.{side}', (s * 0.93, 0.52, 2.38), tp, f'wing2.{side}'))
for i in range(len(TAIL) - 1):
    BONES.append((f'tail{i}', TAIL[i], TAIL[i + 1], 'hips' if i == 0 else f'tail{i - 1}'))
arm_d = bpy.data.armatures.new('KingRig'); arm = bpy.data.objects.new('KingRig', arm_d)
S.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
for name, h, t, par in BONES:
    b = arm_d.edit_bones.new(name); b.head = h; b.tail = t
    if par: b.parent = arm_d.edit_bones[par]; b.use_connect = False
    # roll: keep each bone's Z axis pointing as close to world -Y (forward) as possible
    b.align_roll(Vector((0, -1, 0)) if abs((Vector(t) - Vector(h)).normalized().dot(Vector((0, 1, 0)))) < 0.9 else Vector((0, 0, 1)))
bpy.ops.object.mode_set(mode='OBJECT')
arm_d.bones['root'].use_deform = False
WING = [b[0] for b in BONES if b[0].startswith('wing')]
DEFORM = [b[0] for b in BONES if b[0] != 'root']

# ------------------------------------------------------------------ skin weights
def seg_dist(P, a, b):
    a, b = np.array(a), np.array(b); ab = b - a
    t = np.clip(((P - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(P - (a + t[:, None] * ab), axis=1)
def verts(o): 
    a = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', a); return a.reshape(-1, 3)
def part_of(o):
    """part name per vertex, from the P_ vertex groups stage A left"""
    names = {vg.index: vg.name[2:] for vg in o.vertex_groups if vg.name.startswith('P_')}
    out = [''] * len(o.data.vertices)
    for v in o.data.vertices:
        for ge in v.groups:
            if ge.group in names: out[v.index] = names[ge.group]; break
    return out
def islands(o):
    bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table()
    lab = [-1] * len(bm.verts); k = 0
    for v in bm.verts:
        if lab[v.index] >= 0: continue
        stack = [v]; lab[v.index] = k
        while stack:
            x = stack.pop()
            for e in x.link_edges:
                y = e.other_vert(x)
                if lab[y.index] < 0: lab[y.index] = k; stack.append(y)
        k += 1
    bm.free(); return np.array(lab)
def set_weights(o, W, names):
    for vg in list(o.vertex_groups):
        if not vg.name.startswith('P_'): o.vertex_groups.remove(vg)
    groups = {n: o.vertex_groups.new(name=n) for n in names}
    for j, n in enumerate(names):
        col = W[:, j]; idx = np.nonzero(col > 0.004)[0]
        for i in idx: groups[n].add([int(i)], float(col[i]), 'REPLACE')
def wing_weights(P, side):
    s = 1 if side == 'L' else -1
    bones = [b for b in BONES if b[0].endswith('.' + side) and b[0].startswith('wing')]
    D = np.stack([seg_dist(P, b[1], b[2]) for b in bones], 1)
    W = 1.0 / np.maximum(D, 0.01) ** 4; W /= W.sum(1, keepdims=True)
    return W, [b[0] for b in bones]
def rigid(W):
    out = np.zeros_like(W); out[np.arange(len(W)), W.argmax(1)] = 1; return out

# body: heat weighting from the body bones only (wings and the root don't pull at the scales).
# Heat weighting needs one clean closed surface, which the decimated copy isn't: it is done on a
# voxel-remeshed copy of the body and passed to the game mesh by nearest surface.
for b in WING: arm_d.bones[b].use_deform = False
body = LO['body']
src = bpy.data.objects.get('Body')
proxy = bpy.data.objects.new('heatproxy', (src.data if src else body.data).copy())
S.collection.objects.link(proxy)
if src: proxy.data.transform(src.matrix_world)  # (in the rig's space)
rm = proxy.modifiers.new('rm', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = 0.012
dc = proxy.modifiers.new('dc', 'DECIMATE'); dc.ratio = 0.25
bpy.context.view_layer.objects.active = proxy
for md in list(proxy.modifiers):
    with bpy.context.temp_override(object=proxy, active_object=proxy): bpy.ops.object.modifier_apply(modifier=md.name)
print('heat proxy faces', len(proxy.data.polygons), flush=True)
bpy.ops.object.select_all(action='DESELECT'); proxy.select_set(True); arm.select_set(True); bpy.context.view_layer.objects.active = arm
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
for b in WING: arm_d.bones[b].use_deform = True
dt = body.modifiers.new('dt', 'DATA_TRANSFER'); dt.object = proxy; dt.use_vert_data = True
dt.data_types_verts = {'VGROUP_WEIGHTS'}; dt.vert_mapping = 'POLYINTERP_NEAREST'
dt.layers_vgroup_select_src = 'ALL'; dt.layers_vgroup_select_dst = 'NAME'
bpy.context.view_layer.objects.active = body
with bpy.context.temp_override(object=body, active_object=body):
    bpy.ops.object.datalayout_transfer(modifier='dt')
    bpy.ops.object.modifier_apply(modifier='dt')
bpy.data.objects.remove(proxy, do_unlink=True)
if src: bpy.data.objects.remove(src, do_unlink=True)
body.parent = arm; body.matrix_parent_inverse.identity()
md = body.modifiers.new('Armature', 'ARMATURE'); md.object = arm
names = DEFORM
def read_w(o):
    idx = {vg.name: vg.index for vg in o.vertex_groups}
    W = np.zeros((len(o.data.vertices), len(names)), np.float32)
    col = {idx[n]: j for j, n in enumerate(names) if n in idx}
    for v in o.data.vertices:
        for ge in v.groups:
            if ge.group in col: W[v.index, col[ge.group]] = ge.weight
    return W
Wb = read_w(body); Pb = verts(body); parts = part_of(body)
empty = Wb.sum(1) < 1e-4
print('body verts', len(Pb), 'without weights', int(empty.sum()), flush=True)
# parts of the wings, and any vertex heat missed: weights by distance to the bones
for i, pn in enumerate(parts):
    if pn.startswith(('WingBones', 'Sphere', 'WingClaw', 'WingTalon', 'WingJointRing', 'WingMembrane')):
        Wb[i] = 0
        w, wn = wing_weights(Pb[i:i + 1], 'L' if Pb[i, 0] > 0 else 'R')
        for j, n in enumerate(wn): Wb[i, names.index(n)] = w[0, j]
miss = Wb.sum(1) < 1e-4
if miss.any():
    body_bones = [b for b in BONES if b[0] in names and not b[0].startswith('wing')]
    D = np.stack([seg_dist(Pb[miss], b[1], b[2]) for b in body_bones], 1)
    w = 1.0 / np.maximum(D, 0.01) ** 4; w /= w.sum(1, keepdims=True)
    for j, b in enumerate(body_bones): Wb[miss, names.index(b[0])] = w[:, j]
# the hands' own islands follow their hand alone (heat sometimes reaches into the hips beside them)
lab = islands(body)
for i, pn in enumerate(parts):
    if pn.startswith(('Hand', 'Finger', 'Thumb', 'Claw')):
        Wb[i] = 0; Wb[i, names.index('hand.L' if Pb[i, 0] > 0 else 'hand.R')] = 1
# keep the 4 strongest, normalised
def top4(W):
    W = W.copy(); order = np.argsort(-W, 1)
    for i in range(len(W)): W[i, order[i, 4:]] = 0
    return W / np.maximum(W.sum(1, keepdims=True), 1e-6)
Wb = top4(Wb)
set_weights(body, Wb, names)

# gear and wings: each loose piece is rigid on one bone (armour doesn't stretch), chosen from the
# body under it; the sword is in his right hand; wing pieces blend between the wing bones
from mathutils.kdtree import KDTree
kd = KDTree(len(Pb))
for i, p in enumerate(Pb): kd.insert(p, i)
kd.balance()
SWORD = ('Cinderfall_Blade', 'Grip', 'GripRing', 'GripWire', 'GuardBezel', 'GuardBlock', 'GuardFin', 'GuardGem', 'Pommel', 'PommelGem', 'Quillon', 'QuillonGold')
for g in ('gear', 'wings'):
    o = LO[g]; P = verts(o); parts = part_of(o); lab = islands(o)
    near = np.zeros((len(P), len(names)), np.float32)
    for i, p in enumerate(P):
        hits = kd.find_n(p, 6)
        for co, j, d in hits: near[i] += Wb[j] / max(d, 0.005)
    W = np.zeros_like(near)
    for k in range(lab.max() + 1):
        sel = lab == k
        pn = parts[int(np.nonzero(sel)[0][0])]
        if pn.startswith(SWORD): W[sel, names.index('hand.R')] = 1; continue
        if pn.startswith(('WingMembrane', 'WingClaw', 'WingTalon', 'WingJointRing')):
            idx = np.nonzero(sel)[0]
            for side in ('L', 'R'):
                ss = idx[(P[idx, 0] > 0) == (side == 'L')]
                if len(ss) == 0: continue
                w, wn = wing_weights(P[ss], side)
                if pn != 'WingMembrane': w = rigid(w)
                for j, n in enumerate(wn): W[ss, names.index(n)] = w[:, j]
            continue
        if pn.startswith('Tabard'): W[sel, names.index('hips')] = 1; continue  # (cloth hangs from the belt)
        if pn.startswith('DorsalSpikes'):
            W[sel] = near[sel]; continue  # (the spikes run from neck to tail: they bend with the body under them)
        tot = near[sel].sum(0); W[sel, int(tot.argmax())] = 1
    W = top4(W)
    o.parent = arm; o.matrix_parent_inverse.identity()
    md = o.modifiers.new('Armature', 'ARMATURE'); md.object = arm
    set_weights(o, W, names)
# the part groups were only for this
for o in LO.values():
    for vg in list(o.vertex_groups):
        if vg.name.startswith('P_'): o.vertex_groups.remove(vg)
    for a in list(o.data.attributes):
        if a.name == 'part_id': o.data.attributes.remove(a)
# one mesh, three materials
bpy.ops.object.select_all(action='DESELECT')
for o in LO.values(): o.select_set(True)
bpy.context.view_layer.objects.active = body; bpy.ops.object.join()
king = bpy.context.view_layer.objects.active; king.name = 'KingOfDragons'
king.data.validate(clean_customdata=False)
# ------------------------------------------------------------------ animations
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), os.environ.get('ANIM', 'anim_king.py'))).read())  # (the model's own animations)
bpy.ops.wm.save_as_mainfile(filepath=OUT.replace('.glb', '.blend'))
bpy.ops.object.select_all(action='DESELECT'); king.select_set(True); arm.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_apply=False,
    export_animations=True, export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_frame_step=1,
    export_skins=True, export_all_influences=False, export_def_bones=True, export_image_format='AUTO',
    export_texcoords=True, export_normals=True, export_tangents=False, export_yup=True)
print('exported', OUT, os.path.getsize(OUT) // 1024, 'KB')
