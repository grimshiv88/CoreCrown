"""Turn a built sword into a game .glb: every part but the glowing crystals joined into one mesh with
one material, its procedural look baked into four pictures (colour; ambient shade, roughness and
metalness packed as ORM; normal detail), the crystals kept as a second small mesh that glows.

The glTF export turns Blender's +Z (along the blade) into +Y, with the guard at the origin.
"""
import bpy, os, numpy as np


def _select(objs, active=None):
    for o in bpy.context.scene.objects:
        o.select_set(False)
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = active or objs[0]


def _join(objs, name):
    _select(objs)
    if len(objs) > 1:
        bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = name
    o.data.name = name
    return o


def _px(img):
    a = np.empty(img.size[0] * img.size[1] * 4, np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(img.size[1], img.size[0], 4)


def _principled(m):
    return next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)


def export(scn, info, out, size=1024):
    scn.render.engine = 'CYCLES'
    scn.cycles.device = 'CPU'
    scn.cycles.samples = 24
    scn.cycles.use_denoising = False
    bk = scn.render.bake
    bk.margin = 8
    bk.margin_type = 'EXTEND'
    meshes = [o for o in scn.objects if o.type == 'MESH']
    glow = [o for o in meshes if o.data.materials and o.data.materials[0].get('glow')]
    body = [o for o in meshes if o not in glow]
    # the blade stays its own mesh in the .glb (named 'blade', the steel only, its length along the
    # glTF +Y), so the game can reshape each forged copy: wider or narrower, a longer or shorter
    # taper, a thicker spine. Marked here, split off again after the bake (it shares the pictures).
    for o in body:
        a = o.data.attributes.new('part', 'INT', 'FACE')
        a.data.foreach_set('value', [1 if o.name.startswith('blade') else 0] * len(o.data.polygons))
    sword = _join(body, 'sword')

    # one UV layout for the whole sword: the blade is long and thin, so islands are packed tight
    _select([sword])
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.003, area_weight=0.0, scale_to_bounds=True)
    bpy.ops.object.mode_set(mode='OBJECT')

    mats = [m for m in sword.data.materials]

    def target(kind, colour):
        img = bpy.data.images.new(f'{kind}', size, size, alpha=False, float_buffer=False)
        img.colorspace_settings.name = 'sRGB' if colour else 'Non-Color'
        for m in mats:
            nt = m.node_tree
            n = nt.nodes.get('_bake') or nt.nodes.new('ShaderNodeTexImage')
            n.name = '_bake'
            n.image = img
            for q in nt.nodes:
                q.select = False
            n.select = True
            nt.nodes.active = n
        return img

    def bake(kind, **kw):
        _select([sword])
        bpy.ops.object.bake(type=kind, **kw)

    # colour: metals have no diffuse colour in Cycles, so for this one bake every surface is plain
    saved = {}
    for m in mats:
        p = _principled(m)
        saved[m.name] = (p.inputs['Metallic'].default_value, p.inputs['Transmission Weight'].default_value,
                         p.inputs['Metallic'].links[0].from_socket if p.inputs['Metallic'].is_linked else None)
        if p.inputs['Metallic'].is_linked:
            m.node_tree.links.remove(p.inputs['Metallic'].links[0])
        p.inputs['Metallic'].default_value = 0.0
        p.inputs['Transmission Weight'].default_value = 0.0
    col = target('basecolor', True)
    bake('DIFFUSE', pass_filter={'COLOR'})
    for m in mats:
        p = _principled(m)
        p.inputs['Metallic'].default_value, p.inputs['Transmission Weight'].default_value, src = saved[m.name]
        if src is not None:
            m.node_tree.links.new(src, p.inputs['Metallic'])

    rough = target('rough', False)
    bake('ROUGHNESS')

    # glow painted into the metal (set diamonds, stars, cracks of fire): its own picture
    def glows(m):
        p = _principled(m)
        return p.inputs['Emission Strength'].is_linked or p.inputs['Emission Strength'].default_value > 0
    emit = None
    if any(glows(m) for m in mats):
        emit = target('emissive', True)
        bake('EMIT')

    # metalness has no bake pass: shown as glow for one bake
    links = {}
    for m in mats:
        nt = m.node_tree
        p = _principled(m)
        out_n = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
        em = nt.nodes.new('ShaderNodeEmission')
        em.name = '_metal'
        if p.inputs['Metallic'].is_linked:
            nt.links.new(p.inputs['Metallic'].links[0].from_socket, em.inputs['Color'])
        else:
            v = p.inputs['Metallic'].default_value
            em.inputs['Color'].default_value = (v, v, v, 1)
        nt.links.new(em.outputs[0], out_n.inputs['Surface'])
        links[m.name] = (p, out_n)
    metal = target('metal', False)
    bake('EMIT')
    for m in mats:
        p, out_n = links[m.name]
        m.node_tree.links.new(p.outputs[0], out_n.inputs['Surface'])
        m.node_tree.nodes.remove(m.node_tree.nodes['_metal'])

    ao = target('ao', False)
    scn.world = scn.world or bpy.data.worlds.new('w')
    scn.world.light_settings.distance = 0.012
    bake('AO')

    nrm = target('normal', False)
    bake('NORMAL', normal_space='TANGENT')

    # ORM: ambient shade, roughness, metalness in one picture (as glTF reads it)
    orm = bpy.data.images.new('orm', size, size, alpha=False)
    orm.colorspace_settings.name = 'Non-Color'
    a = _px(ao)[..., 0]
    o = np.ones((size, size, 4), np.float32)
    o[..., 0] = 0.35 + 0.65 * a
    o[..., 1] = _px(rough)[..., 0]
    o[..., 2] = _px(metal)[..., 0]
    orm.pixels.foreach_set(o.ravel())
    for img in (col, nrm):
        img.pack()
    orm.pack()

    # the game material: the four pictures
    gm = bpy.data.materials.new(f'{os.path.splitext(os.path.basename(out))[0]}_body')
    gm.use_nodes = True
    gm.use_backface_culling = True
    nt = gm.node_tree
    p = _principled(gm)
    tc = nt.nodes.new('ShaderNodeTexImage'); tc.image = col
    tr = nt.nodes.new('ShaderNodeTexImage'); tr.image = orm
    tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = nrm
    sep = nt.nodes.new('ShaderNodeSeparateColor')
    nm = nt.nodes.new('ShaderNodeNormalMap')
    nt.links.new(tc.outputs['Color'], p.inputs['Base Color'])
    nt.links.new(tr.outputs['Color'], sep.inputs['Color'])
    nt.links.new(sep.outputs['Green'], p.inputs['Roughness'])
    nt.links.new(sep.outputs['Blue'], p.inputs['Metallic'])
    nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
    nt.links.new(nm.outputs['Normal'], p.inputs['Normal'])
    if emit is not None:
        emit.pack()
        te = nt.nodes.new('ShaderNodeTexImage'); te.image = emit
        nt.links.new(te.outputs['Color'], p.inputs['Emission Color'])
        p.inputs['Emission Strength'].default_value = 1.0
    # (the glTF export finds the ambient shade in the red of the same picture through this group)
    occ = bpy.data.node_groups.get('glTF Material Output') or bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
    if not occ.interface.items_tree:
        occ.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
    g = nt.nodes.new('ShaderNodeGroup'); g.node_tree = occ
    nt.links.new(sep.outputs['Red'], g.inputs['Occlusion'])
    sword.data.materials.clear()
    sword.data.materials.append(gm)

    import bmesh
    bm = bmesh.new(); bm.from_mesh(sword.data)
    lay = bm.faces.layers.int.get('part')
    _select([sword])
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='DESELECT')
    bpy.ops.object.mode_set(mode='OBJECT')
    vals = [0] * len(sword.data.polygons)
    sword.data.attributes['part'].data.foreach_get('value', vals)
    for p, v in zip(sword.data.polygons, vals):
        p.select = v == 1
    bm.free()
    objs = [sword]
    if any(vals):
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.separate(type='SELECTED')
        bpy.ops.object.mode_set(mode='OBJECT')
        blade = next(o for o in bpy.context.selected_objects if o is not sword)
        blade.name = 'blade'; blade.data.name = 'blade'
        objs.append(blade)
    for o in objs:
        if 'part' in o.data.attributes:
            o.data.attributes.remove(o.data.attributes['part'])
    if glow:
        # the crystals: one plain glowing material per colour
        for o in glow:
            src = o.data.materials[0]
            sp = _principled(src)
            name = f'glow_{src.name}'
            m = bpy.data.materials.get(name)
            if not m:
                m = bpy.data.materials.new(name); m.use_nodes = True
                q = _principled(m)
                q.inputs['Base Color'].default_value = sp.inputs['Base Color'].default_value
                q.inputs['Emission Color'].default_value = sp.inputs['Emission Color'].default_value
                q.inputs['Emission Strength'].default_value = min(1.6, sp.inputs['Emission Strength'].default_value)
                q.inputs['Roughness'].default_value = 0.1
                m.use_backface_culling = True
            o.data.materials.clear(); o.data.materials.append(m)
        objs.append(_join(glow, 'glow'))

    _select(objs)
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs)
    print(f'tris {tris}', flush=True)
    bpy.ops.export_scene.gltf(filepath=os.path.abspath(out), export_format='GLB', use_selection=True,
                              export_yup=True, export_apply=True, export_image_format='AUTO',
                              export_materials='EXPORT', export_attributes=False, export_extras=False,
                              export_cameras=False, export_lights=False)
    print('wrote', out, flush=True)
