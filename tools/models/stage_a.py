"""Stage A: from the showcase .blend, keep the character, make game-weight copies (decimated, joined
per texture set, UV-unwrapped). Usage: python stage_a.py <in.blend> <out.blend>"""
import bpy, bmesh, sys, re, math
IN, OUT = sys.argv[-2], sys.argv[-1]
bpy.ops.wm.open_mainfile(filepath=IN)
SCENE_ONLY = re.compile(r'^(Brazier|BrazierCoals|Dais|Embers|Floor|Pillar)')
for o in list(bpy.data.objects):
    if o.type != 'MESH' or SCENE_ONLY.match(o.name):
        bpy.data.objects.remove(o, do_unlink=True)
dg = bpy.context.evaluated_depsgraph_get()
def group_of(o):
    mats = [m.name for m in o.data.materials if m]
    if o.name.startswith('WingMembrane'): return 'wings'
    if mats and mats[0] == 'DragonScales': return 'body'
    return 'gear'
# targets in triangles per texture set
TARGET = {'body': 30000, 'gear': 30000, 'wings': 3000}
hi = bpy.data.collections.new('HI'); lo = bpy.data.collections.new('LO')
bpy.context.scene.collection.children.link(hi); bpy.context.scene.collection.children.link(lo)
groups = {'body': [], 'gear': [], 'wings': []}
import numpy as np
def signed_volume(me):
    me.calc_loop_triangles()
    v = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3)
    t = np.empty(len(me.loop_triangles) * 3, np.int64); me.loop_triangles.foreach_get('vertices', t); t = t.reshape(-1, 3)
    return np.einsum('ij,ij->i', v[t[:, 0]], np.cross(v[t[:, 1]], v[t[:, 2]])).sum() / 6
for o in list(bpy.data.objects):
    g = group_of(o)
    # the high copy: modifiers applied, world transform baked in
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    me.transform(o.matrix_world)
    h = bpy.data.objects.new(o.name, me) if False else None
    for c in o.users_collection: c.objects.unlink(o)
    o.modifiers.clear(); old = o.data; o.data = me; o.matrix_world.identity()
    if old.users == 0: bpy.data.meshes.remove(old)
    hi.objects.link(o)
    # (the marching-cubes body came out inside-out: Cycles doesn't mind, a normal bake does)
    if signed_volume(me) < 0: me.flip_normals()
    o['group'] = g
    o['part'] = re.sub(r'(\.\d+|_-?1)$', '', o.name)
    groups[g].append(o)
def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)
for g, objs in groups.items():
    total = sum(tris(o) for o in objs)
    ratio = min(1.0, TARGET[g] / total)
    copies = []
    for o in objs:
        c = o.copy(); c.data = o.data.copy(); c.name = 'lo_' + o.name
        lo.objects.link(c)
        n = tris(o)
        r = ratio if n * ratio > 40 else min(1.0, 40 / max(n, 1))
        if r < 0.999:
            m = c.modifiers.new('dec', 'DECIMATE'); m.ratio = r; m.use_collapse_triangulate = True
            bpy.context.view_layer.objects.active = c
            with bpy.context.temp_override(object=c, active_object=c):
                bpy.ops.object.modifier_apply(modifier='dec')
        # remember which source part each triangle came from (for rigging)
        lay = c.data.attributes.new('part_id', 'INT', 'FACE')
        pid = abs(hash(o['part'])) % 100000
        for i in range(len(c.data.polygons)): lay.data[i].value = pid
        c['part'] = o['part']
        copies.append(c)
    print(g, 'from', total, 'to', sum(tris(c) for c in copies))
    # vertex group per part, then join
    for c in copies:
        vg = c.vertex_groups.new(name='P_' + c['part'])
        vg.add(list(range(len(c.data.vertices))), 1.0, 'REPLACE')
    bpy.ops.object.select_all(action='DESELECT')
    for c in copies: c.select_set(True)
    bpy.context.view_layer.objects.active = copies[0]
    bpy.ops.object.join()
    j = bpy.context.view_layer.objects.active; j.name = 'LO_' + g
    # one material slot per set (the baked one comes later); keep the old slots for now
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=0.0001)
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.004, area_weight=0.0, scale_to_bounds=False)
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, margin=0.004, shape_method='CONCAVE')
    bpy.ops.object.mode_set(mode='OBJECT')
    j.data.shade_smooth() if hasattr(j.data, 'shade_smooth') else None
    print(g, 'lo tris', tris(j))
bpy.ops.wm.save_as_mainfile(filepath=OUT)
