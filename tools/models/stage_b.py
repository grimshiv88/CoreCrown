"""Stage B: bake the showcase materials (colour, roughness, metalness, glow, normal detail, shade in
creases) from the full-detail parts onto the game-weight copies. Usage: python stage_b.py <a.blend> <outdir> <out.blend>"""
import bpy, sys, os, numpy as np, time
A, OUTDIR, OUT = sys.argv[-3], sys.argv[-2], sys.argv[-1]
os.makedirs(OUTDIR, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=A)
S = bpy.context.scene
S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'
S.cycles.samples = 4; S.cycles.use_denoising = False
SIZE = {'body': 2048, 'gear': 2048, 'wings': 1024}
B = S.render.bake
B.margin = 12; B.margin_type = 'EXTEND'
HI = [o for o in bpy.data.collections['HI'].objects]
LO = {g: bpy.data.objects['LO_' + g] for g in SIZE}

# the Core Crystals are glass in the showcase: in the game they glow
for m in bpy.data.materials:
    if m.name == 'CoreCrystal':
        p = [n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'][0]
        p.inputs['Emission Color'].default_value = (1.0, 0.22, 0.04, 1); p.inputs['Emission Strength'].default_value = 3.0
        p.inputs['Base Color'].default_value = (0.9, 0.12, 0.03, 1)

def target(g, kind, size, flt=False):
    img = bpy.data.images.new(f'{g}_{kind}', size, size, alpha=False, float_buffer=flt)
    img.colorspace_settings.name = 'sRGB' if kind in ('color', 'emit') else 'Non-Color'
    m = bpy.data.materials.new(f'BAKE_{g}_{kind}'); m.use_nodes = True
    n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img
    for nn in m.node_tree.nodes: nn.select = False
    n.select = True; m.node_tree.nodes.active = n
    o = LO[g]; o.data.materials.clear(); o.data.materials.append(m)
    return img

def select(srcs, active):
    bpy.ops.object.select_all(action='DESELECT')
    for s in srcs: s.select_set(True)
    active.select_set(True); bpy.context.view_layer.objects.active = active

def save(img, name, arr=None):
    path = os.path.join(OUTDIR, name + '.png')
    if arr is not None:
        img2 = bpy.data.images.new(name + '_out', img.size[0], img.size[1], alpha=False)
        img2.colorspace_settings.name = 'Non-Color'
        img2.pixels.foreach_set(arr.ravel()); img = img2
    img.filepath_raw = path; img.file_format = 'PNG'; img.save()
    return path

def px(img):
    a = np.empty(img.size[0] * img.size[1] * 4, np.float32); img.pixels.foreach_get(a)
    return a.reshape(img.size[1], img.size[0], 4)

# metalness has no bake pass of its own: show it as glow for one bake
def metal_as_glow(on):
    for m in bpy.data.materials:
        if m.name.startswith('BAKE_') or not m.node_tree: continue
        nt = m.node_tree
        out = next((n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL' and n.is_active_output), None)
        if not out: continue
        if on:
            p = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
            em = nt.nodes.new('ShaderNodeEmission'); em.name = '_metal'
            if p and p.inputs['Metallic'].is_linked: nt.links.new(p.inputs['Metallic'].links[0].from_socket, em.inputs['Color'])
            else:
                v = p.inputs['Metallic'].default_value if p else 0.0
                em.inputs['Color'].default_value = (v, v, v, 1)
            m['_was'] = out.inputs['Surface'].links[0].from_socket.node.name if out.inputs['Surface'].is_linked else ''
            m['_wassock'] = out.inputs['Surface'].links[0].from_socket.identifier if out.inputs['Surface'].is_linked else ''
            nt.links.new(em.outputs[0], out.inputs['Surface'])
        else:
            em = nt.nodes.get('_metal')
            if em:
                src = nt.nodes.get(m['_was'])
                if src: nt.links.new(next(s for s in src.outputs if s.identifier == m['_wassock']), out.inputs['Surface'])
                nt.nodes.remove(em)

# Cycles' diffuse colour of a metal (or of glass) is black: for the colour bake every surface is
# made plain for a moment, so steel, gold and the crystals keep their own colour
def plain_for_colour(on):
    for m in bpy.data.materials:
        if m.name.startswith('BAKE_') or not m.node_tree: continue
        for p in (n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'):
            for name in ('Metallic', 'Transmission Weight'):
                sock = p.inputs.get(name)
                if sock is None: continue
                if on:
                    p[f'_{name}'] = sock.default_value
                    if sock.is_linked:
                        p[f'_{name}_from'] = [sock.links[0].from_node.name, sock.links[0].from_socket.identifier]
                        m.node_tree.links.remove(sock.links[0])
                    sock.default_value = 0.0
                else:
                    sock.default_value = p.get(f'_{name}', sock.default_value)
                    src = p.get(f'_{name}_from')
                    if src:
                        fn = m.node_tree.nodes[src[0]]
                        m.node_tree.links.new(next(o for o in fn.outputs if o.identifier == src[1]), sock)
                        del p[f'_{name}_from']

def bake(g, kind, typ, **kw):
    t = time.time()
    srcs = [o for o in HI if o['group'] == g]
    img = target(g, kind, SIZE[g], flt=(kind == 'emit'))
    select(srcs, LO[g])
    B.use_selected_to_active = True; CAGE = float(os.environ.get("CAGE", 0.005)); RAY = float(os.environ.get("RAY", 0.025))  # (how far from the game copy to look for the full-detail surface)
    bpy.ops.object.bake(type=typ, use_selected_to_active=True, cage_extrusion=CAGE, max_ray_distance=RAY, margin=12, **kw)
    print(f'baked {g} {kind} in {time.time() - t:.0f}s', flush=True)
    return img

ONLY = os.environ.get('ONLY', '').split(',') if os.environ.get('ONLY') else list(SIZE)
COLOUR_ONLY = bool(os.environ.get('COLOUR_ONLY'))
for g in ONLY:
    if COLOUR_ONLY:
        S.cycles.samples = 4 if g == 'body' else 2
        plain_for_colour(True); c = bake(g, 'color', 'DIFFUSE', pass_filter={'COLOR'}); plain_for_colour(False); save(c, f'{g}_color')
        continue
    S.cycles.samples = 4 if g == 'body' else 1  # (the armour's many parts are slow to bake into: one sample each)
    plain_for_colour(True); c = bake(g, 'color', 'DIFFUSE', pass_filter={'COLOR'}); plain_for_colour(False); save(c, f'{g}_color')
    r = bake(g, 'rough', 'ROUGHNESS')
    metal_as_glow(True); mt = bake(g, 'metal', 'EMIT'); metal_as_glow(False)
    e = bake(g, 'emit', 'EMIT')
    n = bake(g, 'normal', 'NORMAL', normal_space='TANGENT'); save(n, f'{g}_normal')
    R, M, E = px(r), px(mt), px(e)
    np.save(os.path.join(OUTDIR, f'{g}_rm.npy'), np.stack([R[..., 0], M[..., 0]], -1).astype(np.float16))
    np.save(os.path.join(OUTDIR, f'{g}_emit.npy'), E[..., :3].astype(np.float16))

# shade in creases: the game-weight copies shading each other (armour over scales, wings over back)
if COLOUR_ONLY: sys.exit(0)
S.cycles.samples = 48
for o in HI: o.hide_render = True
for g in SIZE:  # (all three: each shades the others)
    t = time.time()
    img = target(g, 'ao', SIZE[g])
    bpy.ops.object.select_all(action='DESELECT'); LO[g].select_set(True); bpy.context.view_layer.objects.active = LO[g]
    bpy.ops.object.bake(type='AO', use_selected_to_active=False, margin=12)
    a = px(img); np.save(os.path.join(OUTDIR, f'{g}_ao.npy'), a[..., 0].astype(np.float16))
    print(f'baked {g} ao in {time.time() - t:.0f}s', flush=True)
for o in HI: o.hide_render = False
# keep the colour and normal pictures linked so the next stage can use them
for g in SIZE: LO[g].data.materials.clear()
bpy.ops.wm.save_as_mainfile(filepath=OUT)
