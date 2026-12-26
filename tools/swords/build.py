"""Build one sword in Blender, then render close-ups of it or export it for the game.

  python build.py <id> shots <outdir> [samples] [width]   close-up pictures (Cycles)
  python build.py <id> blend <out.blend>                  save the full-detail sword
  python build.py <id> export <out.glb> [texsize]         bake the materials and write a .glb
"""
import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils import Vector
import designs

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
SID, MODE = args[0], args[1]


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.unit_settings.scale_length = 1.0
    return s


def apply_all():
    for o in bpy.context.scene.objects:
        o.select_set(o.type == 'MESH')
    bpy.context.view_layer.objects.active = next(o for o in bpy.context.scene.objects if o.type == 'MESH')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)


def build():
    scn = reset()
    info = designs.DESIGNS[SID]()
    apply_all()
    return scn, info


# ------------------------------------------------------------------ studio for the close-ups
def studio(scn):
    w = bpy.data.worlds.new('studio'); scn.world = w
    w.use_nodes = True
    nt = w.node_tree
    bg = nt.nodes['Background']
    grad = nt.nodes.new('ShaderNodeTexGradient'); grad.gradient_type = 'LINEAR'
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (0.006, 0.007, 0.009, 1)
    ramp.color_ramp.elements[1].color = (0.05, 0.055, 0.065, 1)
    nt.links.new(sep.outputs['Z'], ramp.inputs[0])
    # what the steel reflects is not what the camera sees behind it: a horizon of soft light, a dark
    # floor and a brighter sky, so every small change in the blade's slope shows as light or dark
    tc2 = nt.nodes.new('ShaderNodeTexCoord')
    sep2 = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc2.outputs['Generated'], sep2.inputs[0])
    lp = nt.nodes.new('ShaderNodeLightPath')
    env = nt.nodes.new('ShaderNodeValToRGB')
    el = env.color_ramp.elements
    el[0].position = 0.0; el[0].color = (0.004, 0.004, 0.005, 1)
    el[1].position = 1.0; el[1].color = (0.35, 0.37, 0.42, 1)
    for pos, c in ((0.38, (0.01, 0.01, 0.012, 1)), (0.47, (0.9, 0.87, 0.82, 1)), (0.56, (0.7, 0.72, 0.76, 1)), (0.7, (0.08, 0.085, 0.095, 1))):
        e = el.new(pos); e.color = c
    # Generated coordinates of the world are the view direction mapped to 0..1
    zz = nt.nodes.new('ShaderNodeMath'); zz.operation = 'MULTIPLY_ADD'
    nt.links.new(sep2.outputs['Z'], zz.inputs[0]); zz.inputs[1].default_value = 0.5; zz.inputs[2].default_value = 0.5
    nt.links.new(zz.outputs[0], env.inputs[0])
    # round the horizon: tall soft windows and dark gaps, so a blade face, a bevel and a fuller
    # each catch a different one
    xx = nt.nodes.new('ShaderNodeMath'); xx.operation = 'MULTIPLY_ADD'
    nt.links.new(sep2.outputs['X'], xx.inputs[0]); xx.inputs[1].default_value = 0.5; xx.inputs[2].default_value = 0.5
    side = nt.nodes.new('ShaderNodeValToRGB')
    se = side.color_ramp.elements
    se[0].position = 0.0; se[0].color = (0.05, 0.05, 0.05, 1)
    se[1].position = 1.0; se[1].color = (0.05, 0.05, 0.05, 1)
    for pos, v in ((0.18, 0.05), (0.26, 2.2), (0.34, 0.03), (0.47, 0.25), (0.55, 0.02), (0.66, 0.02), (0.74, 1.6), (0.8, 0.04)):
        e = se.new(pos); e.color = (v, v, v, 1)
    nt.links.new(xx.outputs[0], side.inputs[0])
    tint = nt.nodes.new('ShaderNodeMix'); tint.data_type = 'RGBA'; tint.blend_type = 'MULTIPLY'; tint.inputs['Factor'].default_value = 1.0
    nt.links.new(env.outputs[0], tint.inputs[6]); nt.links.new(side.outputs[0], tint.inputs[7])
    pick = nt.nodes.new('ShaderNodeMix'); pick.data_type = 'RGBA'
    nt.links.new(lp.outputs['Is Camera Ray'], pick.inputs['Factor'])
    nt.links.new(tint.outputs[2], pick.inputs[6]); nt.links.new(ramp.outputs[0], pick.inputs[7])
    nt.links.new(pick.outputs[2], bg.inputs[0])
    bg.inputs[1].default_value = 1.0

    def softbox(name, loc, size, energy, color=(1, 1, 1), target=(0, 0, 0.3)):
        d = bpy.data.lights.new(name, 'AREA'); d.shape = 'RECTANGLE'
        d.size, d.size_y = size; d.energy = energy; d.color = color
        o = bpy.data.objects.new(name, d); scn.collection.objects.link(o)
        o.location = loc
        dirv = Vector(target) - Vector(loc)
        o.rotation_euler = dirv.to_track_quat('-Z', 'Y').to_euler()
        return o
    softbox('key', (1.2, -1.6, 1.4), (0.6, 1.6), 30, (1.0, 0.95, 0.88))
    softbox('fill', (-1.6, -1.0, 0.6), (1.0, 1.0), 8, (0.85, 0.9, 1.0))
    softbox('rim', (-0.6, 1.6, 1.2), (0.3, 2.0), 45, (0.8, 0.88, 1.0))
    softbox('top', (0.0, -0.2, 2.6), (1.4, 0.4), 14)
    # long strip lights the steel reflects as bright bands
    for i, x in enumerate((-0.9, 0.9)):
        sb = softbox(f'strip{i}', (x, -1.2, 0.4), (0.08, 2.4), 10, target=(0, 0, 0.4))
    # big glowing cards round the sword, unseen by the camera, for the steel to reflect: they
    # give the bevels, the fuller and the round parts their light and dark
    def card(name, loc, size, strength, color=(1, 1, 1)):
        bpy.ops.mesh.primitive_plane_add(size=1, location=loc)
        o = bpy.context.active_object; o.name = name
        o.scale = (size[0], size[1], 1)
        o.rotation_euler = (Vector((0, 0, 0.3)) - Vector(loc)).to_track_quat('Z', 'Y').to_euler()
        m = bpy.data.materials.new(name); m.use_nodes = True
        nt = m.node_tree; [nt.nodes.remove(x) for x in list(nt.nodes)]
        em = nt.nodes.new('ShaderNodeEmission'); em.inputs[0].default_value = (*color, 1); em.inputs[1].default_value = strength
        out = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(em.outputs[0], out.inputs[0])
        o.data.materials.append(m)
        o.visible_camera = False; o.visible_shadow = False
        o['studio'] = True
    card('cardL', (-1.3, -0.9, 0.5), (0.9, 2.2), 1.6, (1.0, 0.96, 0.9))
    card('cardR', (1.4, -0.3, 0.6), (0.5, 2.2), 2.4, (0.85, 0.9, 1.0))
    card('cardT', (0.2, -0.6, 1.9), (1.6, 0.8), 1.2)
    card('cardB', (0.0, -1.2, -0.9), (1.4, 0.6), 0.25, (1.0, 0.85, 0.7))
    scn.view_settings.view_transform = 'AgX'
    scn.view_settings.look = 'AgX - Medium High Contrast'
    scn.cycles.max_bounces = 8; scn.cycles.glossy_bounces = 6; scn.cycles.transmission_bounces = 8
    scn.cycles.use_denoising = True
    # glare round the crystals
    try:
        scn.use_nodes = True
        ct = scn.node_tree if hasattr(scn, 'node_tree') and scn.node_tree else None
    except Exception:
        ct = None
    try:
        tree = bpy.data.node_groups.new('comp', 'CompositorNodeTree')
        scn.compositing_node_group = tree
        rl = tree.nodes.new('CompositorNodeRLayers')
        gl = tree.nodes.new('CompositorNodeGlare')
        for k, v in (('Type', 'Bloom'), ('Quality', 'High')):
            if k in gl.inputs:
                gl.inputs[k].default_value = v
        for k, v in (('Threshold', 3.0), ('Strength', 0.25), ('Size', 0.5)):
            if k in gl.inputs:
                gl.inputs[k].default_value = v
        out = tree.nodes.new('NodeGroupOutput')
        tree.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
        tree.links.new(rl.outputs['Image'], gl.inputs['Image'])
        tree.links.new(gl.outputs['Image'], out.inputs[0])
    except Exception as e:
        print('no glare:', e)


def camera(scn, target, dist, yaw, pitch, lens, w, h, roll=0.0):
    c = bpy.data.cameras.new('cam'); c.lens = lens; c.clip_start = 0.005
    o = bpy.data.objects.new('cam', c); scn.collection.objects.link(o); scn.camera = o
    t = Vector(target)
    o.location = t + Vector((math.sin(yaw) * math.cos(pitch), -math.cos(yaw) * math.cos(pitch), math.sin(pitch))) * dist
    q = (t - o.location).to_track_quat('-Z', 'Y')
    o.rotation_euler = q.to_euler()
    o.rotation_euler.rotate_axis('Z', roll)
    scn.render.resolution_x, scn.render.resolution_y = w, h
    return o


def shots(scn, info, outdir, samples, width):
    os.makedirs(outdir, exist_ok=True)
    studio(scn)
    scn.cycles.samples = samples
    L = info['length']
    # the point, wherever a curved blade puts it: the blade's highest corner, a little below
    bl = bpy.data.objects.get('blade')
    top = max((bl.matrix_world @ v.co for v in bl.data.vertices), key=lambda p: p.z) if bl else Vector((0, 0, info['blade']))
    tip = (top.x, 0, top.z - 0.08)
    plan = [
        # name, target, dist, yaw, pitch, lens, w, h, roll
        ('1-hero', (0, 0, (info['blade'] - (L - info['blade'])) / 2), L * 1.2, 0.5, 0.12, 50, width * 9 // 16, width, 0),
        ('2-guard', (0, 0, -0.005), 0.55, 0.45, 0.2, 85, width, width * 3 // 4, 0),
        ('3-grip-pommel', (0, 0, -0.14), 0.62, -0.5, 0.15, 85, width * 3 // 4, width, 0),
        ('4-blade-up', (0, 0, info['blade'] * 0.22), 0.42, 0.55, -0.42, 50, width * 3 // 4, width, 0),
        ('5-tip', tip, 0.5, 0.25, 0.1, 85, width * 3 // 4, width, 0),
    ]
    only = [x for x in os.environ.get('SWORD_SHOTS', '').split(',') if x]  # (e.g. SWORD_SHOTS=1-hero,2-guard)
    for (nm, tgt, d, yaw, pitch, lens, w, h, roll) in plan:
        if only and nm not in only:
            continue
        if scn.camera:
            bpy.data.objects.remove(scn.camera)
        camera(scn, tgt, d, yaw, pitch, lens, w, h, roll)
        scn.render.filepath = os.path.join(outdir, f'{nm}.png')
        bpy.ops.render.render(write_still=True)
        print('rendered', nm, flush=True)


if __name__ == '__main__':
    scn, info = build()
    if MODE == 'shots':
        shots(scn, info, args[2], int(args[3]) if len(args) > 3 else 64, int(args[4]) if len(args) > 4 else 1600)
    elif MODE == 'blend':
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(args[2]))
    elif MODE == 'export':
        import bake
        bake.export(scn, info, args[2], int(args[3]) if len(args) > 3 else 1024)
