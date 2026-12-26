"""Sword materials: procedural steel, iron, gold, leather, wire and crystal, all in object
coordinates (in metres) so the same look bakes into the game textures.

Every part's transform is applied before these are seen, so object coordinates are world
coordinates and a pattern runs on unbroken from one part to the next.
"""
import bpy


class N:
    """A small helper for writing node trees."""

    def __init__(self, name):
        self.m = bpy.data.materials.new(name)
        self.m.use_nodes = True
        self.t = self.m.node_tree
        for n in list(self.t.nodes):
            self.t.nodes.remove(n)
        self.out = self.t.nodes.new('ShaderNodeOutputMaterial')
        self.bsdf = self.t.nodes.new('ShaderNodeBsdfPrincipled')
        self.link(self.bsdf.outputs[0], self.out.inputs['Surface'])
        tc = self.t.nodes.new('ShaderNodeTexCoord')
        self.obj = tc.outputs['Object']

    def link(self, a, b):
        self.t.links.new(a, b)

    def node(self, kind, **inputs):
        n = self.t.nodes.new(kind)
        for k, v in inputs.items():
            if k.startswith('_'):
                setattr(n, k[1:], v)
                continue
            key = k.replace('__', ' ')
            if hasattr(v, 'node'):
                self.link(v, n.inputs[key])
            else:
                n.inputs[key].default_value = v
        return n

    def math(self, op, a, b=0.0, clamp=False):
        n = self.t.nodes.new('ShaderNodeMath')
        n.operation = op
        n.use_clamp = clamp
        for i, v in enumerate((a, b)):
            if hasattr(v, 'node'):
                self.link(v, n.inputs[i])
            else:
                n.inputs[i].default_value = v
        return n.outputs[0]

    def mix(self, fac, a, b):
        n = self.t.nodes.new('ShaderNodeMix')
        n.data_type = 'RGBA'
        for key, v in (('Factor', fac), ('A', a), ('B', b)):
            sock = n.inputs[key] if key == 'Factor' else [s for s in n.inputs if s.name == key and s.type == 'RGBA'][0]
            if hasattr(v, 'node'):
                self.link(v, sock)
            else:
                sock.default_value = v if key == 'Factor' else (*v, 1.0) if len(v) == 3 else v
        return [s for s in n.outputs if s.type == 'RGBA'][0]

    def scaled(self, sx, sy, sz):
        n = self.node('ShaderNodeVectorMath', _operation='MULTIPLY')
        self.link(self.obj, n.inputs[0])
        n.inputs[1].default_value = (sx, sy, sz)
        return n.outputs[0]

    def noise(self, vec, scale, detail=4.0, rough=0.5):
        n = self.node('ShaderNodeTexNoise', Scale=scale, Detail=detail, Roughness=rough)
        self.link(vec, n.inputs['Vector'])
        return n.outputs['Fac']

    def voronoi(self, vec, scale, feature='F1', out='Distance'):
        n = self.node('ShaderNodeTexVoronoi', Scale=scale, _feature=feature)
        self.link(vec, n.inputs['Vector'])
        return n.outputs[out]

    def attr(self, name):
        n = self.node('ShaderNodeAttribute', _attribute_name=name)
        return n.outputs['Fac']

    def bump(self, height, strength, distance=0.0004, normal=None):
        n = self.node('ShaderNodeBump', Strength=strength, Distance=distance)
        self.link(height, n.inputs['Height'])
        if normal is not None:
            self.link(normal, n.inputs['Normal'])
        return n.outputs['Normal']

    def set(self, **kw):
        for k, v in kw.items():
            key = k.replace('__', ' ')
            if hasattr(v, 'node'):
                self.link(v, self.bsdf.inputs[key])
            else:
                self.bsdf.inputs[key].default_value = v


def rgb(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92) if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def steel(name, color='#c9ced6', rough=0.26, *, brushed=True, hammer=0.0, scale_mark=0.0,
          damascus=0.0, edge_shine=True, fuller_dark=0.25, temper=None, pits=0.0, diamond_edge=False,
          stars=None, cracks=None):
    """Blade and fittings steel. hammer: hammer-mark dimples (fittings, rough iron); scale_mark: dark
    forge scale near the guard; damascus: folded-steel waves; temper: (colour, height) a heat-tint band;
    pits: rust pitting."""
    n = N(name)
    base = rgb(color)
    col = base
    # long brushing streaks run along the blade (Z), fine across it
    streak = n.noise(n.scaled(900, 900, 6), 1.0, 6, 0.6)
    fine = n.noise(n.obj, 2600.0, 3, 0.5)
    r = n.math('ADD', rough, n.math('MULTIPLY', n.math('SUBTRACT', streak, 0.5), 0.08))
    height = n.math('MULTIPLY', streak, 0.4)
    height = n.math('ADD', height, n.math('MULTIPLY', fine, 0.15))
    colsock = n.mix(0.0, col, col)
    if damascus:
        w = n.node('ShaderNodeTexWave', Scale=55.0, Distortion=14.0, Detail=6.0, Detail__Scale=1.6, _wave_type='BANDS', _bands_direction='Z')
        n.link(n.scaled(1.0, 1.0, 0.25), w.inputs['Vector'])
        band = n.math('POWER', w.outputs['Fac'], 1.6)
        darker = tuple(c * 0.42 for c in base)
        colsock = n.mix(n.math('MULTIPLY', band, damascus), colsock, darker)
        r = n.math('ADD', r, n.math('MULTIPLY', band, 0.12 * damascus))
        height = n.math('ADD', height, n.math('MULTIPLY', band, 0.6 * damascus))
    if hammer:
        v = n.voronoi(n.obj, 140.0, 'SMOOTH_F1')
        height = n.math('ADD', height, n.math('MULTIPLY', v, 2.2 * hammer))
        colsock = n.mix(n.math('MULTIPLY', n.math('SUBTRACT', 1, v), 0.25 * hammer), colsock, tuple(c * 0.6 for c in base))
    if scale_mark:
        z = n.node('ShaderNodeSeparateXYZ'); n.link(n.obj, z.inputs[0])
        near = n.math('SUBTRACT', 1.0, n.math('DIVIDE', z.outputs['Z'], 0.09), clamp=True)
        blot = n.noise(n.obj, 260.0, 6, 0.7)
        mask = n.math('MULTIPLY', near, n.math('MULTIPLY', n.math('SUBTRACT', blot, 0.52), 6.0, clamp=True))
        colsock = n.mix(n.math('MULTIPLY', mask, scale_mark), colsock, (0.08, 0.075, 0.07))
        r = n.math('ADD', r, n.math('MULTIPLY', mask, 0.4 * scale_mark))
    if pits:
        p = n.voronoi(n.obj, 420.0, 'F1')
        pit = n.math('LESS_THAN', p, 0.18)
        blot = n.noise(n.obj, 60.0, 4, 0.7)
        mask = n.math('MULTIPLY', pit, n.math('GREATER_THAN', blot, 0.48))
        colsock = n.mix(n.math('MULTIPLY', mask, pits), colsock, (0.16, 0.06, 0.02))
        height = n.math('SUBTRACT', height, n.math('MULTIPLY', mask, 1.5 * pits))
        r = n.math('ADD', r, n.math('MULTIPLY', mask, 0.5 * pits))
    if temper:
        tcol, th = temper
        z = n.node('ShaderNodeSeparateXYZ'); n.link(n.obj, z.inputs[0])
        band = n.math('SUBTRACT', 1.0, n.math('ABSOLUTE', n.math('DIVIDE', n.math('SUBTRACT', z.outputs['Z'], th), 0.035)), clamp=True)
        colsock = n.mix(n.math('MULTIPLY', band, 0.55), colsock, rgb(tcol))
    edge = n.attr('edge')
    ful = n.attr('fuller')
    if edge_shine:
        # the ground edge is brighter and smoother than the flat
        colsock = n.mix(n.math('MULTIPLY', edge, 0.55), colsock, tuple(min(1, c * 1.22 + 0.04) for c in base))
        r = n.math('SUBTRACT', r, n.math('MULTIPLY', edge, rough * 0.45))
    if fuller_dark:
        colsock = n.mix(n.math('MULTIPLY', ful, fuller_dark), colsock, tuple(c * 0.55 for c in base))
        r = n.math('ADD', r, n.math('MULTIPLY', ful, 0.08))
    metal = 1.0
    if diamond_edge:
        # the cutting edge is set diamond: clear white-blue, glassy, with sparkling facets
        spark = n.voronoi(n.obj, 1400.0, 'F1')
        glint = n.math('LESS_THAN', spark, 0.12)
        dcol = n.mix(glint, (0.78, 0.9, 1.0), (1.0, 1.0, 1.0))
        colsock = n.mix(edge, colsock, dcol)
        r = n.math('SUBTRACT', r, n.math('MULTIPLY', edge, 0.5))
        metal = n.math('SUBTRACT', 1.0, n.math('MULTIPLY', edge, 0.85))
        n.set(Emission__Color=(0.55, 0.8, 1.0, 1), Emission__Strength=n.math('MULTIPLY', n.math('MULTIPLY', edge, glint), 2.5))
    if stars:
        # a night sky inside the steel: points of light, a few bright, over a faint drifting haze
        scol, dens = stars
        st = n.voronoi(n.obj, 900.0, 'F1')
        star = n.math('LESS_THAN', st, 0.05 * dens)
        big = n.math('LESS_THAN', n.voronoi(n.obj, 180.0, 'F1'), 0.04)
        haze = n.math('MULTIPLY', n.math('POWER', n.noise(n.obj, 25.0, 4, 0.6), 3.0), 0.12)
        glow = n.math('ADD', n.math('ADD', star, n.math('MULTIPLY', big, 2.0)), haze)
        glow = n.math('MULTIPLY', glow, n.math('SUBTRACT', 1.0, edge))
        n.set(Emission__Color=(*rgb(scol), 1), Emission__Strength=n.math('MULTIPLY', glow, 3.0))
    if cracks:
        # glowing cracks running through dark steel, as if the fire never left it
        ccol = cracks
        v = n.node('ShaderNodeTexVoronoi', Scale=70.0, _feature='DISTANCE_TO_EDGE')
        n.link(n.scaled(1.0, 1.0, 0.35), v.inputs['Vector'])
        crack = n.math('LESS_THAN', v.outputs['Distance'], 0.03)
        crack = n.math('MULTIPLY', crack, n.math('GREATER_THAN', n.noise(n.obj, 30.0, 3, 0.5), 0.45))
        crack = n.math('MULTIPLY', crack, n.math('SUBTRACT', 1.0, edge))
        colsock = n.mix(crack, colsock, (0.3, 0.05, 0.0))
        n.set(Emission__Color=(*rgb(ccol), 1), Emission__Strength=n.math('MULTIPLY', crack, 4.0))
        height = n.math('SUBTRACT', height, n.math('MULTIPLY', crack, 1.0))
    n.set(Base__Color=colsock, Metallic=metal, Roughness=n.math('MAXIMUM', r, 0.06))
    n.set(Normal=n.bump(height, 0.06, 0.0002))
    return n.m


def bone(name, color='#e2d6b8', rough=0.5):
    """Old bone: ivory with long grain, darker in the fine cracks, worn smooth on the edges."""
    n = N(name)
    base = rgb(color)
    grain = n.noise(n.scaled(220, 220, 18), 1.0, 6, 0.6)
    pore = n.voronoi(n.obj, 600.0, 'F1')
    col = n.mix(n.math('MULTIPLY', grain, 0.5), base, tuple(c * 0.62 for c in base))
    v = n.node('ShaderNodeTexVoronoi', Scale=22.0, _feature='DISTANCE_TO_EDGE')
    n.link(n.scaled(1.0, 1.0, 0.12), v.inputs['Vector'])
    crack = n.math('LESS_THAN', v.outputs['Distance'], 0.007)
    col = n.mix(n.math('MULTIPLY', crack, 0.4), col, (0.3, 0.22, 0.14))
    edge = n.attr('edge')
    col = n.mix(n.math('MULTIPLY', edge, 0.5), col, tuple(min(1, c * 1.1) for c in base))
    height = n.math('SUBTRACT', n.math('ADD', n.math('MULTIPLY', grain, 0.7), n.math('MULTIPLY', pore, 0.2)), n.math('MULTIPLY', crack, 0.8))
    n.set(Base__Color=col, Metallic=0.0, Roughness=n.math('SUBTRACT', rough, n.math('MULTIPLY', edge, 0.2)), Subsurface__Weight=0.05)
    n.set(Normal=n.bump(height, 0.35, 0.0004))
    return n.m


def cloth(name, color='#7a2a22', rough=0.85):
    """A wrapped cloth band: woven threads."""
    n = N(name)
    base = rgb(color)
    w1 = n.node('ShaderNodeTexWave', Scale=900.0, _wave_type='BANDS', _bands_direction='Z')
    n.link(n.obj, w1.inputs['Vector'])
    w2 = n.node('ShaderNodeTexWave', Scale=900.0, _wave_type='BANDS', _bands_direction='X')
    n.link(n.obj, w2.inputs['Vector'])
    weave = n.math('MULTIPLY', w1.outputs['Fac'], w2.outputs['Fac'])
    col = n.mix(n.math('MULTIPLY', weave, 0.4), base, tuple(c * 0.6 for c in base))
    n.set(Base__Color=col, Metallic=0.0, Roughness=rough, Sheen__Weight=0.5)
    n.set(Normal=n.bump(weave, 0.4, 0.0003))
    return n.m


def gold(name, color='#e8b85c', rough=0.24, *, engrave=0.0, worn=0.3):
    n = N(name)
    base = rgb(color)
    nz = n.noise(n.obj, 700.0, 4, 0.5)
    r = n.math('ADD', rough, n.math('MULTIPLY', n.math('SUBTRACT', nz, 0.5), 0.12))
    height = n.math('MULTIPLY', nz, 0.2)
    colsock = n.mix(0.0, base, base)
    if engrave:
        # fine engraved lines: interlocking curls cut into the metal, dark in the cut
        w = n.node('ShaderNodeTexWave', Scale=170.0, Distortion=9.0, Detail=3.0, Detail__Scale=1.5, _wave_type='RINGS', _rings_direction='SPHERICAL')
        n.link(n.obj, w.inputs['Vector'])
        keep = n.math('GREATER_THAN', n.noise(n.obj, 45.0, 2, 0.5), 0.5)
        line = n.math('MULTIPLY', n.math('LESS_THAN', w.outputs['Fac'], 0.07), keep)
        colsock = n.mix(n.math('MULTIPLY', line, 0.7 * engrave), colsock, tuple(c * 0.25 for c in base))
        height = n.math('SUBTRACT', height, n.math('MULTIPLY', line, 1.2 * engrave))
        r = n.math('ADD', r, n.math('MULTIPLY', line, 0.25))
    if worn:
        # rubbed bright on the high spots
        hi = n.noise(n.obj, 120.0, 3, 0.5)
        colsock = n.mix(n.math('MULTIPLY', n.math('GREATER_THAN', hi, 0.6), worn), colsock, tuple(min(1, c * 1.15) for c in base))
    n.set(Base__Color=colsock, Metallic=1.0, Roughness=r)
    n.set(Normal=n.bump(height, 0.3, 0.0003))
    return n.m


def leather(name, color='#3a2418', rough=0.62, *, worn=0.35):
    n = N(name)
    base = rgb(color)
    grain = n.voronoi(n.obj, 900.0, 'F1')
    blot = n.noise(n.obj, 160.0, 5, 0.6)
    colsock = n.mix(n.math('MULTIPLY', blot, 0.45), base, tuple(c * 0.6 for c in base))
    # rubbed lighter and smoother where the hand holds it
    colsock = n.mix(n.math('MULTIPLY', n.math('GREATER_THAN', blot, 0.58), worn), colsock, tuple(min(1, c * 1.5) for c in base))
    r = n.math('SUBTRACT', rough, n.math('MULTIPLY', n.math('GREATER_THAN', blot, 0.58), 0.18 * worn))
    height = n.math('ADD', n.math('MULTIPLY', grain, 0.6), n.math('MULTIPLY', blot, 0.4))
    n.set(Base__Color=colsock, Metallic=0.0, Roughness=r, Sheen__Weight=0.15)
    n.set(Normal=n.bump(height, 0.35, 0.0003))
    return n.m


def wire(name, color='#e8b85c', rough=0.28, *, turns=150.0, twist=7.0):
    """A grip wound with twisted wire: tight ridges in a spiral, each strand twisted."""
    n = N(name)
    base = rgb(color)
    sep = n.node('ShaderNodeSeparateXYZ'); n.link(n.obj, sep.inputs[0])
    ang = n.node('ShaderNodeMath', _operation='ARCTAN2'); n.link(sep.outputs['Y'], ang.inputs[0]); n.link(sep.outputs['X'], ang.inputs[1])
    a = n.math('DIVIDE', ang.outputs[0], 6.2831853)
    ph = n.math('ADD', n.math('MULTIPLY', sep.outputs['Z'], turns), a)
    ridge = n.math('ABSOLUTE', n.math('SINE', n.math('MULTIPLY', ph, 3.14159265)))
    tw = n.math('ABSOLUTE', n.math('SINE', n.math('MULTIPLY', n.math('SUBTRACT', n.math('MULTIPLY', sep.outputs['Z'], turns * twist), n.math('MULTIPLY', a, twist * 2)), 3.14159265)))
    height = n.math('ADD', n.math('POWER', ridge, 0.5), n.math('MULTIPLY', tw, 0.25))
    groove = n.math('LESS_THAN', ridge, 0.25)
    colsock = n.mix(n.math('MULTIPLY', groove, 0.75), base, tuple(c * 0.2 for c in base))
    n.set(Base__Color=colsock, Metallic=1.0, Roughness=n.math('ADD', rough, n.math('MULTIPLY', groove, 0.3)))
    n.set(Normal=n.bump(height, 0.55, 0.0006))
    return n.m


def crystal(name, color='#3a8cff', glow=3.0):
    """A Core Crystal: clear, cut, lit from inside. Kept out of the bake: in the game it is its own
    small glowing material."""
    n = N(name)
    c = rgb(color)
    n.set(Base__Color=(*c, 1), Metallic=0.0, Roughness=0.05, Transmission__Weight=0.15, IOR=1.7,
          Coat__Weight=1.0, Coat__Roughness=0.02, Emission__Color=(*c, 1), Emission__Strength=glow)
    n.m['glow'] = True
    return n.m


def glowline(name, color='#3a8cff', glow=4.0):
    n = N(name)
    c = rgb(color)
    n.set(Base__Color=(*c, 1), Metallic=0.0, Roughness=0.3, Emission__Color=(*c, 1), Emission__Strength=glow)
    n.m['glow'] = True
    return n.m


def wood(name, color='#5a3a22', rough=0.6):
    n = N(name)
    base = rgb(color)
    w = n.node('ShaderNodeTexWave', Scale=30.0, Distortion=5.0, Detail=4.0, _wave_type='RINGS', _rings_direction='Z')
    n.link(n.scaled(1, 1, 0.05), w.inputs['Vector'])
    colsock = n.mix(n.math('MULTIPLY', w.outputs['Fac'], 0.5), base, tuple(c * 0.55 for c in base))
    n.set(Base__Color=colsock, Metallic=0.0, Roughness=rough)
    n.set(Normal=n.bump(w.outputs['Fac'], 0.2, 0.0003))
    return n.m


def rust(name, color='#8a8f96', rough=0.45, *, amount=0.7):
    """Old iron going brown: crusted rust patches (not metal), pitted, with bare grey steel left
    where the edge was last sharpened."""
    n = N(name)
    base = rgb(color)
    blot = n.noise(n.obj, 70.0, 6, 0.68)
    fine = n.noise(n.obj, 700.0, 4, 0.6)
    mask = n.math('MULTIPLY', n.math('SUBTRACT', n.math('ADD', blot, n.math('MULTIPLY', fine, 0.3)), 0.72 - 0.25 * amount), 3.0, clamp=True)
    edge = n.attr('edge')
    mask = n.math('MULTIPLY', mask, n.math('SUBTRACT', 1.0, n.math('MULTIPLY', edge, 0.6)), clamp=True)
    rust_dark, rust_light = rgb('#2e160b'), rgb('#6e3a1c')
    rc = n.mix(fine, rust_dark, rust_light)
    col = n.mix(mask, base, rc)
    p = n.voronoi(n.obj, 380.0, 'F1')
    pit = n.math('MULTIPLY', n.math('LESS_THAN', p, 0.2), mask)
    col = n.mix(n.math('MULTIPLY', pit, 0.7), col, (0.12, 0.05, 0.02))
    height = n.math('ADD', n.math('MULTIPLY', mask, 0.8), n.math('MULTIPLY', fine, 0.5))
    height = n.math('SUBTRACT', height, n.math('MULTIPLY', pit, 1.2))
    n.set(Base__Color=col, Metallic=n.math('SUBTRACT', 1.0, mask, clamp=True),
          Roughness=n.math('ADD', rough, n.math('MULTIPLY', mask, 0.4)))
    n.set(Normal=n.bump(height, 0.25, 0.0003))
    return n.m


def cord(name, color='#5a3a22', rough=0.8, turns=95.0):
    """A grip wound with waxed cord: round turns side by side."""
    n = N(name)
    base = rgb(color)
    sep = n.node('ShaderNodeSeparateXYZ'); n.link(n.obj, sep.inputs[0])
    ang = n.node('ShaderNodeMath', _operation='ARCTAN2'); n.link(sep.outputs['Y'], ang.inputs[0]); n.link(sep.outputs['X'], ang.inputs[1])
    ph = n.math('ADD', n.math('MULTIPLY', sep.outputs['Z'], turns), n.math('DIVIDE', ang.outputs[0], 6.2831853))
    ridge = n.math('ABSOLUTE', n.math('SINE', n.math('MULTIPLY', ph, 3.14159265)))
    fib = n.noise(n.scaled(3000, 3000, 300), 1.0, 3, 0.6)
    height = n.math('ADD', n.math('POWER', ridge, 0.6), n.math('MULTIPLY', fib, 0.2))
    col = n.mix(n.math('MULTIPLY', n.math('LESS_THAN', ridge, 0.3), 0.6), base, tuple(c * 0.35 for c in base))
    n.set(Base__Color=col, Metallic=0.0, Roughness=rough, Sheen__Weight=0.3)
    n.set(Normal=n.bump(height, 0.6, 0.0008))
    return n.m
