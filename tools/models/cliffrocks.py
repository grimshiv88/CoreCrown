# Cliff rock pieces for the steep faces of the land (scenery.js cliff rocks).
#
#   bvenv/bin/python tools/models/cliffrocks.py public/js/data/cliffrocks.mjs [preview.png]
#
# Each piece is built in Blender from a few faceted blocks (convex hulls of a handful of points, so
# the faces are big flat planes, cut like broken stone, not lumps), stacked or leaned together, fused
# by a voxel remesh, given layered bands (the stone splits along its beds) and cracks, then cut down
# to three weights: full (close by), mid and lo (far off). The pieces are written into a small
# JavaScript module (positions as 16-bit numbers, triangle lists), so the game loads them with the
# rest of its code: no model loader, no extra download step.
import sys, math, random, base64, struct
import bpy, bmesh
from mathutils import Vector, noise

OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else sys.argv[1]
PREVIEW = None
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
if len(args) > 1: PREVIEW = args[1]

TRIS = {'full': 900, 'mid': 220, 'lo': 60}

def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def hull(name, centre, size, n, rnd, flat_top=False):
    # a faceted block: the convex hull of n points on a squashed ball, some pulled onto flat beds
    pts = []
    for _ in range(n):
        v = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized()
        r = 0.75 + rnd.random() * 0.25
        p = Vector((v.x * size[0] * r, v.y * size[1] * r, v.z * size[2] * r))
        # stone breaks along its beds: many points snap to a few flat levels top and bottom
        if flat_top and p.z > size[2] * 0.35: p.z = size[2] * (0.62 + rnd.random() * 0.06)
        pts.append(p + Vector(centre))
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    for p in pts: bm.verts.new(p)
    bmesh.ops.convex_hull(bm, input=bm.verts)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob

def fuse(objs):
    for o in bpy.context.scene.objects: o.select_set(False)
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    return bpy.context.view_layer.objects.active

def apply_mod(ob, kind, **kw):
    m = ob.modifiers.new(kind.lower(), kind)
    for k, v in kw.items(): setattr(m, k, v)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.modifier_apply(modifier=m.name)

def shape(ob, seed, beds, crack):
    # bands: each bed of stone sticks out or sits back a little from the next (the layered look
    # of a cliff), cracks run across, and the whole is roughened gently so no face is perfectly flat
    rnd = random.Random(seed)
    offs = [rnd.uniform(-1, 1) for _ in range(64)]
    me = ob.data
    zs = [v.co.z for v in me.vertices]
    z0, z1 = min(zs), max(zs)
    for v in me.vertices:
        p = v.co
        n = v.normal
        side = max(0.0, 1.0 - abs(n.z) * 1.4)  # (the beds show on the sides, not the top)
        t = (p.z - z0) / max(1e-6, z1 - z0) * beds
        i = int(t)
        f = t - i
        step = offs[i % 64] * (1 - smooth(0.82, 1.0, f)) + offs[(i + 1) % 64] * smooth(0.82, 1.0, f)
        groove = -smooth(0.0, 0.08, 0.08 - min(f, 1 - f)) * 0.6
        d = (step * 0.045 + groove * 0.03) * side
        c = noise.noise(p * 2.7 + Vector((seed, 0, 0)))
        d += -max(0.0, abs(c) - 0.82) * crack * side
        d += noise.noise(p * 6.0 + Vector((0, seed, 0))) * 0.012
        v.co = p + n * d

def smooth(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)

def weights(ob):
    # three weights of the same piece, each a copy cut down by collapsing edges
    out = {}
    for key, n in TRIS.items():
        c = ob.copy(); c.data = ob.data.copy()
        bpy.context.scene.collection.objects.link(c)
        have = len(c.data.polygons)
        apply_mod(c, 'TRIANGULATE')
        have = len(c.data.polygons)
        if have > n: apply_mod(c, 'DECIMATE', ratio=n / have, use_collapse_triangulate=True)
        apply_mod(c, 'TRIANGULATE')
        out[key] = c
    return out

def piece(kind, seed):
    rnd = random.Random(seed * 7919 + 13)
    blocks = []
    if kind == 'slab':  # a tall broken block, standing out of the face
        blocks.append(hull('a', (0, 0, 0), (0.75, 0.55, 1.2), 18, rnd, True))
        blocks.append(hull('b', (rnd.uniform(-.35, .35), rnd.uniform(-.1, .1), -0.65), (0.8, 0.6, 0.6), 14, rnd, True))
    elif kind == 'ledge':  # a wide shelf of stone with a flat top
        blocks.append(hull('a', (0, 0, 0), (1.3, 0.8, 0.5), 20, rnd, True))
        blocks.append(hull('b', (rnd.uniform(-.4, .4), 0.1, -0.3), (1.0, 0.75, 0.42), 16, rnd, True))
    elif kind == 'shard':  # a leaning wedge, split off the face
        a = hull('a', (0, 0, 0), (0.55, 0.45, 1.3), 14, rnd)
        a.rotation_euler = (rnd.uniform(-.2, .2), rnd.uniform(.15, .35), 0)
        blocks.append(a)
        blocks.append(hull('b', (0.45, 0.05, -0.55), (0.5, 0.45, 0.7), 12, rnd))
    else:  # 'stack': three beds of stone piled a little askew
        for k in range(3):
            blocks.append(hull(f's{k}', (rnd.uniform(-.25, .25), rnd.uniform(-.15, .15), -0.5 + k * 0.42), (0.95 - k * 0.12, 0.7, 0.38), 16, rnd, True))
    for b in blocks:
        bpy.context.view_layer.objects.active = b
        b.select_set(True)
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    ob = fuse(blocks)
    # fuse into one closed skin, fine enough for the beds and cracks
    dims = ob.dimensions
    apply_mod(ob, 'REMESH', mode='VOXEL', voxel_size=max(dims) / 90, adaptivity=0.0)
    shape(ob, seed, beds=rnd.choice([6, 7, 9]), crack=0.25)
    apply_mod(ob, 'SMOOTH', factor=0.35, iterations=1)
    # centre it and scale its longest half-size to 1
    me = ob.data
    lo = Vector((min(v.co[i] for v in me.vertices) for i in range(3)))
    hi = Vector((max(v.co[i] for v in me.vertices) for i in range(3)))
    mid = (lo + hi) / 2
    k = 2 / max(hi - lo)
    for v in me.vertices: v.co = (v.co - mid) * k
    return ob

def pack(ob):
    me = ob.data
    me.calc_loop_triangles()
    pos = []
    for v in me.vertices: pos += [max(-32767, min(32767, round(c * 32767))) for c in v.co]
    idx = []
    for t in me.loop_triangles: idx += list(t.vertices)
    # (in the game y is up: Blender's z)
    q = []
    for i in range(0, len(pos), 3): q += [pos[i], pos[i + 2], -pos[i + 1]]
    pb = struct.pack(f'<{len(q)}h', *q)
    ib = struct.pack(f'<{len(idx)}H', *idx)
    return base64.b64encode(pb).decode(), base64.b64encode(ib).decode(), len(idx) // 3

KINDS = ['slab', 'slab', 'ledge', 'ledge', 'shard', 'shard', 'stack', 'slab']
clear()
pieces = []
total = 0
for i, kind in enumerate(KINDS):
    ob = piece(kind, i + 1)
    w = weights(ob)
    p = {}
    for key, o in w.items():
        pb, ib, n = pack(o)
        p[key] = (pb, ib, n)
        total += len(pb) + len(ib)
    pieces.append((kind, p))
    print(kind, {k: v[2] for k, v in p.items()})
    if PREVIEW:
        w['full'].location = ((i % 4) * 2.6 - 3.9, 0, (i // 4) * -2.6)
        w['full'].name = f'show{i}'
    for o in list(bpy.context.scene.objects):
        if not (PREVIEW and o is w['full']): bpy.data.objects.remove(o, do_unlink=True)

with open(OUT, 'w') as f:
    f.write('// Cliff rock pieces, made in Blender by tools/models/cliffrocks.py (do not edit by hand).\n')
    f.write('// Each: kind, and three weights (full, mid, lo), each { p: positions as 16-bit numbers\n')
    f.write('// (x, y, z; the longest half-size is 1), i: triangle corners as 16-bit numbers }, both base64.\n')
    f.write('export const CLIFF_ROCKS = [\n')
    for kind, p in pieces:
        f.write(f"  {{ kind: '{kind}',\n")
        for key in ('full', 'mid', 'lo'):
            pb, ib, n = p[key]
            f.write(f"    {key}: {{ p: '{pb}', i: '{ib}' }},\n")
        f.write('  },\n')
    f.write('];\n')
print('bytes', total)

if PREVIEW:
    scn = bpy.context.scene
    mat = bpy.data.materials.new('stone')
    mat.diffuse_color = (0.55, 0.52, 0.48, 1)
    for o in scn.objects:
        o.data.materials.append(mat)
        for poly in o.data.polygons: poly.use_smooth = False
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    scn.collection.objects.link(cam)
    cam.location = (0, -13, 1.0)
    cam.rotation_euler = (math.radians(84), 0, 0)
    cam.data.lens = 40
    scn.camera = cam
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy = 4
    sun.rotation_euler = (math.radians(50), math.radians(10), math.radians(-40))
    scn.collection.objects.link(sun)
    scn.world = bpy.data.worlds.new('w'); scn.world.color = (0.35, 0.4, 0.5)
    scn.render.engine = 'BLENDER_WORKBENCH'
    scn.display.shading.light = 'STUDIO'
    scn.display.shading.show_shadows = True
    scn.render.resolution_x, scn.render.resolution_y = 1400, 800
    scn.render.filepath = PREVIEW
    bpy.ops.render.render(write_still=True)
