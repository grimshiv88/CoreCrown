"""Corecrown effects for Effekseer: writes one .efkproj per effect (Effekseer's own project format),
which the Effekseer editor (run headless) exports to the .efk files the game plays.

Units: metres and frames (60 a second). Colours 0-255. Every effect is built from a few kinds of
emitter (flash, burst, sparks, ring, trail ...) in each element's colours and textures.
"""
import os, sys, math
import xml.etree.ElementTree as ET

OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/fxgen/out'

# ---------------------------------------------------------------- xml helpers
def rv(c, s=0.0):
    """a value with a random spread: centre +- s"""
    return {'Center': c, 'Max': c + s, 'Min': c - s}

def rr(lo, hi):
    return {'Center': (lo + hi) / 2, 'Max': hi, 'Min': lo}

def v3(x=0, y=0, z=0):
    f = lambda a: a if isinstance(a, dict) else rv(a)
    return {'X': f(x), 'Y': f(y), 'Z': f(z)}

def build(parent, tag, val):
    e = ET.SubElement(parent, tag)
    if isinstance(val, dict):
        for k, v in val.items():
            if isinstance(v, list):
                for item in v:
                    build(e, k, item)
            else:
                build(e, k, v)
    elif isinstance(val, bool):
        e.text = 'True' if val else 'False'
    elif isinstance(val, float):
        e.text = ('%.5f' % val).rstrip('0').rstrip('.') if val != 0 else '0'
    elif val is not None:
        e.text = str(val)
    return e

def rgba(c, a=None):
    r, g, b = c[:3]
    a = c[3] if a is None and len(c) > 3 else (255 if a is None else a)
    return {'R': rv(int(r)), 'G': rv(int(g)), 'B': rv(int(b)), 'A': rv(int(a))}

def rgba_fixed(c, a=255):
    return {'R': int(c[0]), 'G': int(c[1]), 'B': int(c[2]), 'A': int(a)}

def mix(a, b, k):
    return tuple(a[i] + (b[i] - a[i]) * k for i in range(3))

# ---------------------------------------------------------------- nodes
def node(name, kids=(), **sec):
    return {'name': name, 'kids': list(kids), 'sec': sec}

def common(life=(30, 0), count=1, every=1.0, after=0.0, bind=2, rot_bind=2, scale_bind=2, infinite=False, die_with_parent=False):
    c = {}
    c['MaxGeneration'] = {'Infinite': True, 'Value': 1} if infinite else {'Value': count}
    c['LocationEffectType'] = bind
    c['RotationEffectType'] = rot_bind
    c['ScaleEffectType'] = scale_bind
    c['RemoveWhenParentIsRemoved'] = die_with_parent
    c['Life'] = rv(*life) if isinstance(life, tuple) else rv(life)
    c['GenerationTime'] = rv(*every) if isinstance(every, tuple) else rv(every)
    c['GenerationTimeOffset'] = rv(*after) if isinstance(after, tuple) else rv(after)
    return c

def loc_pva(pos=(0, 0, 0), vel=(0, 0, 0), acc=(0, 0, 0)):
    return {'Type': 1, 'PVA': {'Location': v3(*pos), 'Velocity': v3(*vel), 'Acceleration': v3(*acc)}}

def loc_fixed(x=0, y=0, z=0):
    return {'Type': 0, 'Fixed': {'Location': {'X': x, 'Y': y, 'Z': z}}}

def rot_pva(rot=(0, 0, 0), vel=(0, 0, 0), acc=(0, 0, 0)):
    return {'Type': 1, 'PVA': {'Rotation': v3(*rot), 'Velocity': v3(*vel), 'Acceleration': v3(*acc)}}

def rot_fixed(x=0, y=0, z=0):
    return {'Type': 0, 'Fixed': {'Rotation': {'X': x, 'Y': y, 'Z': z}}}

def scale_ease(start, end, sspeed=0, espeed=0):
    """start/end: a number, (x, y) or (x, y, z), or dicts from rv"""
    def s3(v):
        if isinstance(v, dict):
            return {'X': v, 'Y': v, 'Z': v}
        if isinstance(v, (int, float)):
            return v3(v, v, v)
        if len(v) == 2:
            return v3(v[0], v[1], 1)
        return v3(*v)
    return {'Type': 2, 'Easing': {'Start': s3(start), 'End': s3(end), 'StartSpeed': sspeed, 'EndSpeed': espeed}}

def scale_fixed(s):
    if isinstance(s, (int, float)):
        s = (s, s, s)
    if len(s) == 2:
        s = (s[0], s[1], 1)
    return {'Type': 0, 'Fixed': {'Scale': {'X': s[0], 'Y': s[1], 'Z': s[2]}}}

def scale_pva(s, v=0, a=0):
    f = lambda q: (q, q, q) if isinstance(q, (int, float, dict)) else q
    s, v, a = f(s), f(v), f(a)
    return {'Type': 1, 'PVA': {'Scale': v3(*s), 'Velocity': v3(*v), 'Acceleration': v3(*a)}}

def renderer(tex, blend=2, fade_in=0, fade_out=0, atlas=None, uv=None, zwrite=False, ztest=True):
    r = {'ColorTexture': 'tex/' + tex, 'AlphaBlend': blend, 'ZWrite': zwrite, 'ZTest': ztest}
    if fade_in:
        r['FadeInType'] = 1; r['FadeIn'] = {'Frame': fade_in}
    if fade_out:
        r['FadeOutType'] = 1; r['FadeOut'] = {'Frame': fade_out}
    if atlas:  # (cell px, cells x, cells y): a random cell of the sheet, held
        px, cx, cy = atlas
        r['UV'] = 2
        r['UVAnimation'] = {'Start': {'X': 0, 'Y': 0}, 'Size': {'X': px, 'Y': px}, 'FrameLength': 100000,
                            'FrameCountX': cx, 'FrameCountY': cy, 'LoopType': 0,
                            'StartSheet': {'Center': (cx * cy - 1) // 2, 'Max': cx * cy - 1, 'Min': 0}}
    elif uv:
        r['UV'] = 1
        r['UVFixed'] = {'Start': {'X': uv[0], 'Y': uv[1]}, 'Size': {'X': uv[2], 'Y': uv[3]}}
    return r

def sprite(color0, color1=None, billboard=0, a0=255, a1=None):
    s = {'Billboard': billboard}
    if color1 is None:
        s['ColorAll'] = 0
        s['ColorAll_Fixed'] = rgba_fixed(color0, a0)
    else:
        s['ColorAll'] = 2
        s['ColorAll_Easing'] = {'Start': rgba(color0, a0), 'End': rgba(color1, a0 if a1 is None else a1)}
    return {'Type': 2, 'Sprite': s}

def group():
    return {'Type': 0}

def track(color_c, color_e, size=0.06):
    return {'Type': 6, 'Track': {
        'TrackSizeFor_Fixed': 0, 'TrackSizeMiddle_Fixed': size, 'TrackSizeBack_Fixed': size * 0.6,
        'ColorLeft_Fixed': rgba_fixed(color_e, 0), 'ColorLeftMiddle_Fixed': rgba_fixed(color_e, 90),
        'ColorCenter_Fixed': rgba_fixed(color_c, 0), 'ColorCenterMiddle_Fixed': rgba_fixed(color_c, 255),
        'ColorRight_Fixed': rgba_fixed(color_e, 0), 'ColorRightMiddle_Fixed': rgba_fixed(color_e, 90)}}

def circle_spawn(radius, div=16, spread=0.0, axis=1):
    return {'EffectsRotation': True, 'Type': 3, 'Circle': {'Division': div, 'Radius': rv(radius, spread), 'AxisDirection': axis}}

def sphere_spawn(radius, spread=0.0):
    return {'EffectsRotation': False, 'Type': 2, 'Sphere': {'Radius': rv(radius, spread)}}

def write(name, kids, frames, loop=False):
    root = ET.Element('EffekseerProject')
    r = ET.SubElement(root, 'Root')
    build(r, 'Name', 'Root')
    ch = ET.SubElement(r, 'Children')
    def emit(parent, n):
        e = ET.SubElement(parent, 'Node')
        for k, v in n['sec'].items():
            if v is not None:
                build(e, k, v)
        build(e, 'Name', n['name'])
        c = ET.SubElement(e, 'Children')
        for kid in n['kids']:
            emit(c, kid)
    for k in kids:
        emit(ch, k)
    build(root, 'ToolVersion', '1.30')
    build(root, 'Version', 3)
    build(root, 'StartFrame', 0)
    build(root, 'EndFrame', frames)
    build(root, 'IsLoop', loop)
    ET.indent(root)
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, name + '.efkproj'), 'wb') as f:
        f.write(b'\xef\xbb\xbf<?xml version="1.0" encoding="utf-8"?>\n')
        f.write(ET.tostring(root, encoding='utf-8'))

# ---------------------------------------------------------------- building blocks
def flash(c_hot, c_mid, size=2.5, life=12, y=0.0, a=255, name='Flash', after=0):
    return node(name,
        CommonValues=common(life=life, after=after),
        LocationValues=loc_fixed(0, y, 0),
        ScalingValues=scale_ease(size * 0.25, size, -30, 20),
        RendererCommonValues=renderer('Particle_Soft.png', 2, 0, life - 2),
        DrawingValues=sprite(c_hot, c_mid, 0, a, 0))

def glow(c, size, life, y=0.0, a=160, name='Glow', after=0):
    return node(name,
        CommonValues=common(life=life, after=after),
        LocationValues=loc_fixed(0, y, 0),
        ScalingValues=scale_ease(size * 0.6, size, -20, 0),
        RendererCommonValues=renderer('Particle_Soft.png', 2, 3, life - 3),
        DrawingValues=sprite(c, c, 0, a, 0))

def sparks(c_hot, c_mid, n=16, speed=0.14, grav=0.006, life=(24, 8), length=0.45, width=0.05, up=0.04, y=0.0, after=0, name='Sparks', spread=0.08):
    return node(name,
        CommonValues=common(life=life, count=n, every=0, after=after),
        LocationValues=loc_pva((rv(0, spread), rv(y, spread), rv(0, spread)), (rv(0, speed), rv(up, speed), rv(0, speed)), (0, -grav, 0)),
        ScalingValues=scale_ease((width, length), (width * 0.4, length * 0.25), 0, 0),
        RendererCommonValues=renderer('Particle_Hard.png', 2, 0, 10),
        DrawingValues=sprite(c_hot, c_mid, 4, 255, 0))

def shock(c, size=4.0, life=16, y=0.0, a=170, flat=False, after=0, name='Shock'):
    return node(name,
        CommonValues=common(life=life, after=after),
        LocationValues=loc_fixed(0, y, 0),
        RotationValues=rot_fixed(90 if flat else 0, 0, 0),
        ScalingValues=scale_ease(size * 0.15, size, -30, 10),
        RendererCommonValues=renderer('Shockwave.png', 2, 0, life - 1),
        DrawingValues=sprite(c, c, 2 if flat else 0, a, 0))

def smoke(c0, c1, n=6, size=(1.2, 3.0), life=(55, 15), rise=0.012, spread=0.4, blend=1, a=140, y=0.0, speed=0.02, after=0, name='Smoke'):
    return node(name,
        CommonValues=common(life=life, count=n, every=0, after=after),
        LocationValues=loc_pva((rv(0, spread), rv(y, spread * 0.5), rv(0, spread)), (rv(0, speed), rv(rise, rise * 0.4), rv(0, speed)), (0, 0, 0)),
        RotationValues=rot_pva((0, 0, rr(-180, 180)), (0, 0, rv(0, 1.2))),
        ScalingValues=scale_ease(rv(size[0], size[0] * 0.2), rv(size[1], size[1] * 0.2), -20, 0),
        RendererCommonValues=renderer('Smoke.png', blend, 6, 30, atlas=(128, 2, 2)),
        DrawingValues=sprite(c0, c1, 0, a, 0))

def flames(c_hot, c_deep, n=10, size=(0.6, 2.0), life=(30, 8), spread=0.35, speed=0.03, rise=0.02, y=0.0, after=0, name='Flames', billboard=0):
    return node(name,
        CommonValues=common(life=life, count=n, every=0, after=after),
        LocationValues=loc_pva((rv(0, spread), rv(y, spread * 0.6), rv(0, spread)), (rv(0, speed), rv(rise, rise * 0.5), rv(0, speed)), (0, 0.001, 0)),
        RotationValues=rot_pva((0, 0, rv(0, 25)), (0, 0, rv(0, 1))),
        ScalingValues=scale_ease(rv(size[0], size[0] * 0.25), rv(size[1], size[1] * 0.25), -25, 0),
        RendererCommonValues=renderer('Fire_Blur.png', 2, 3, 18, atlas=(128, 2, 2)),
        DrawingValues=sprite(c_hot, c_deep, billboard, 255, 0))

def shards(c0, c1, n=12, speed=0.12, grav=0.008, life=(40, 12), size=0.35, blend=1, up=0.08, y=0.0, after=0, name='Shards', a=255):
    return node(name,
        CommonValues=common(life=life, count=n, every=0, after=after),
        LocationValues=loc_pva((rv(0, 0.2), rv(y, 0.15), rv(0, 0.2)), (rv(0, speed), rv(up, speed * 0.6), rv(0, speed)), (0, -grav, 0)),
        RotationValues=rot_pva((0, 0, rr(-180, 180)), (0, 0, rv(0, 12))),
        ScalingValues=scale_ease(rv(size, size * 0.4), rv(size * 0.7, size * 0.3), 0, 0),
        RendererCommonValues=renderer('Glass.png', blend, 0, 14, atlas=(128, 2, 2)),
        DrawingValues=sprite(c0, c1, 0, a, a))

def motes(c0, c1, n=20, radius=0.8, rise=0.025, life=(60, 20), size=0.12, every=1.5, after=0, name='Motes', tex='Particle_Soft.png', infinite=False, y=0.1, swirl=0.0):
    return node(name,
        CommonValues=common(life=life, count=n, every=every, after=after, infinite=infinite),
        GenerationLocationValues=circle_spawn(radius, 24, radius * 0.4),
        LocationValues=loc_pva((0, rv(y, 0.2), 0), (rv(0, 0.004), rv(rise, rise * 0.5), rv(0, 0.004)), (0, 0, 0)),
        ScalingValues=scale_ease(rv(size, size * 0.4), size * 0.3, 0, 0),
        RendererCommonValues=renderer(tex, 2, 8, 20),
        DrawingValues=sprite(c0, c1, 0, 255, 0))

def bolts(c_hot, c_mid, n=6, size=(0.5, 2.2), life=(7, 2), every=2.5, spread=0.4, y=0.0, after=0, name='Arcs', flat=False, length_scale=1.0):
    return node(name,
        CommonValues=common(life=life, count=n, every=every, after=after),
        LocationValues=loc_pva((rv(0, spread), rv(y, spread * 0.6), rv(0, spread)), (0, 0, 0), (0, 0, 0)),
        RotationValues=rot_pva((90 if flat else 0, 0, rr(-180, 180)), (0, 0, 0)),
        ScalingValues=scale_fixed((size[0], size[1] * length_scale, 1)),
        RendererCommonValues=renderer('Thunder_Thin.png', 2, 0, 3),
        DrawingValues=sprite(c_hot, c_mid, 2 if flat else 3, 255, 120))

def rays(c, n=8, size=(1.5, 4.5), life=(24, 4), spin=1.5, y=0.0, after=0, name='Rays', a=200):
    return node(name,
        CommonValues=common(life=life, count=n, every=0, after=after),
        LocationValues=loc_fixed(0, y, 0),
        RotationValues=rot_pva((0, 0, rr(-180, 180)), (0, 0, rv(0, spin))),
        ScalingValues=scale_ease(size[0], size[1], -25, 0),
        RendererCommonValues=renderer('Burst_1.png', 2, 2, 16),
        DrawingValues=sprite(c, c, 3, a, 0))

def swirl(c, n=4, size=(1.0, 3.0), life=(26, 4), spin=14, y=0.0, after=0, name='Swirl', a=180, flat=False):
    return node(name,
        CommonValues=common(life=life, count=n, every=2, after=after),
        LocationValues=loc_pva((0, rv(y, 0.3), 0), (0, 0.01, 0), (0, 0, 0)),
        RotationValues=rot_pva((90 if flat else 0, 0, rr(-180, 180)), (0, 0, rv(spin, 3))),
        ScalingValues=scale_ease(size[0], size[1], -20, 0),
        RendererCommonValues=renderer('Wind.png', 2, 3, 14),
        DrawingValues=sprite(c, c, 2 if flat else 3, a, 0))

def splash(c0, c1, n=8, size=(0.6, 1.8), life=(26, 6), speed=0.05, grav=0.003, y=0.0, after=0, name='Splash'):
    return node(name,
        CommonValues=common(life=life, count=n, every=0, after=after),
        LocationValues=loc_pva((rv(0, 0.2), rv(y, 0.15), rv(0, 0.2)), (rv(0, speed), rv(0.03, 0.02), rv(0, speed)), (0, -grav, 0)),
        RotationValues=rot_pva((0, 0, rr(-180, 180)), (0, 0, rv(0, 2))),
        ScalingValues=scale_ease(rv(size[0], size[0] * 0.3), rv(size[1], size[1] * 0.3), -20, 0),
        RendererCommonValues=renderer('Splash.png', 2, 0, 14, atlas=(128, 2, 2)),
        DrawingValues=sprite(c0, c1, 0, 255, 0))

def leaves(c0, c1, n=14, speed=0.06, life=(50, 15), size=0.3, rise=0.02, y=0.0, after=0, name='Leaves', every=0.0, spread=0.3):
    return node(name,
        CommonValues=common(life=life, count=n, every=every, after=after),
        LocationValues=loc_pva((rv(0, spread), rv(y, 0.2), rv(0, spread)), (rv(0, speed), rv(rise, speed * 0.6), rv(0, speed)), (0, -0.0015, 0)),
        RotationValues=rot_pva((0, 0, rr(-180, 180)), (0, 0, rv(0, 8))),
        ScalingValues=scale_ease(rv(size, size * 0.3), rv(size * 0.8, size * 0.3), 0, 0),
        RendererCommonValues=renderer('Leaf.png', 1, 4, 16, atlas=(128, 2, 2)),
        DrawingValues=sprite(c0, c1, 0, 255, 230))

# ---------------------------------------------------------------- the elements
# hot = core (nearly white), mid = the element's colour, deep = its dark edge
EL = {
    'Fire':      dict(hot=(255, 236, 190), mid=(255, 128, 30), deep=(200, 40, 10)),
    'Water':     dict(hot=(225, 248, 255), mid=(70, 170, 255), deep=(20, 70, 200)),
    'Earth':     dict(hot=(255, 230, 190), mid=(190, 140, 80), deep=(90, 64, 40)),
    'Wind':      dict(hot=(240, 255, 250), mid=(170, 240, 215), deep=(80, 170, 150)),
    'Lightning': dict(hot=(255, 255, 235), mid=(255, 235, 110), deep=(170, 140, 255)),
    'Nature':    dict(hot=(235, 255, 215), mid=(110, 220, 70), deep=(40, 130, 30)),
    'Light':     dict(hot=(255, 252, 235), mid=(255, 225, 140), deep=(230, 170, 60)),
    'Shadow':    dict(hot=(230, 200, 255), mid=(150, 80, 220), deep=(40, 15, 60)),
    'Steel':     dict(hot=(255, 255, 255), mid=(200, 215, 235), deep=(110, 120, 140)),
    'Gold':      dict(hot=(255, 248, 210), mid=(255, 205, 70), deep=(190, 120, 20)),
}

def body(el, P, k=1.0, y=0.0):
    """the element's own stuff at an impact, sized by k"""
    h, m, d = P['hot'], P['mid'], P['deep']
    if el == 'Fire':
        return [flames(mix(h, m, 0.35), d, 16, (0.7 * k, 2.6 * k), (34, 8), 0.32 * k, 0.03 * k, 0.025 * k, y),
                flames(h, m, 6, (0.4 * k, 1.2 * k), (16, 4), 0.15 * k, 0.015 * k, 0.01 * k, y, name='FlameCore'),
                smoke((95, 80, 68), (70, 64, 60), 5, (1.0 * k, 3.0 * k), (60, 15), 0.015 * k, 0.4 * k, 1, 90, y + 0.4 * k, after=14),
                sparks(h, m, int(18 * min(1.5, k)), 0.12 * k, 0.004, (36, 12), 0.25, 0.05, 0.06, y, name='Embers')]
    if el == 'Water':
        return [splash(h, m, 10, (0.6 * k, 2.0 * k), (24, 6), 0.05 * k, 0.003, y),
                sparks(h, m, int(22 * min(1.5, k)), 0.13 * k, 0.01, (30, 8), 0.18, 0.07, 0.08, y, name='Drops'),
                smoke((200, 230, 255), (120, 180, 255), 4, (1.2 * k, 3.0 * k), (40, 10), 0.006, 0.4 * k, 2, 70, y, name='Mist')]
    if el == 'Earth':
        return [shards(mix(m, d, 0.3), d, int(16 * min(1.5, k)), 0.13 * k, 0.012, (45, 12), 0.35 * k, 1, 0.12, y),
                smoke((185, 160, 120), (140, 120, 95), 7, (1.2 * k, 3.4 * k), (60, 15), 0.01, 0.5 * k, 1, 170, y, name='Dust'),
                sparks(h, m, 8, 0.1 * k, 0.008, (20, 6), 0.3, 0.05, 0.05, y)]
    if el == 'Wind':
        return [swirl(h, 4, (0.8 * k, 3.4 * k), (26, 4), 16, y, a=200),
                swirl(m, 3, (0.6 * k, 2.6 * k), (30, 4), -12, y, a=150, flat=True, name='SwirlFlat'),
                sparks(h, m, 14, 0.16 * k, 0.0, (22, 6), 0.7, 0.03, 0.0, y, name='Streaks')]
    if el == 'Lightning':
        return [bolts(h, m, 10, (0.6 * k, 2.6 * k), (6, 2), 2.0, 0.35 * k, y),
                bolts(h, d, 6, (0.4 * k, 1.6 * k), (5, 2), 3.0, 0.6 * k, y, after=4, name='Forks'),
                sparks(h, m, 20, 0.16 * k, 0.006, (18, 6), 0.35, 0.04, 0.04, y)]
    if el == 'Nature':
        return [leaves(mix(h, m, 0.5), m, int(16 * min(1.5, k)), 0.07 * k, (55, 15), 0.32 * k, 0.03, y),
                motes(h, m, 18, 0.5 * k, 0.02, (45, 15), 0.14, 0.6, y=y),
                smoke((170, 230, 140), (90, 160, 70), 3, (1.0 * k, 2.6 * k), (40, 10), 0.008, 0.3 * k, 2, 70, y, name='Pollen')]
    if el == 'Light':
        return [rays(m, 7, (1.0 * k, 3.4 * k), (24, 4), 1.2, y, a=150),
                shock(m, 3.2 * k, 18, y, 140, name='Halo'),
                motes(h, m, 16, 0.5 * k, 0.03, (40, 12), 0.14, 0.6, y=y)]
    if el == 'Shadow':
        return [smoke((40, 18, 60), (12, 6, 20), 8, (1.0 * k, 3.4 * k), (50, 12), 0.006, 0.35 * k, 1, 220, y, speed=0.025, name='Murk'),
                glow(m, 2.6 * k, 26, y, 150),
                sparks(h, m, 14, 0.1 * k, -0.002, (30, 8), 0.3, 0.05, 0.02, y, name='Wisps')]
    if el == 'Steel':
        return [sparks(h, m, int(26 * min(1.5, k)), 0.18 * k, 0.008, (22, 8), 0.5, 0.045, 0.05, y),
                shards(h, m, 6, 0.08 * k, 0.01, (24, 6), 0.18 * k, 2, 0.05, y, name='Glints', a=200),
                smoke((200, 205, 215), (150, 155, 165), 3, (0.8 * k, 2.0 * k), (30, 8), 0.008, 0.3 * k, 1, 90, y, name='Dust')]
    if el == 'Gold':
        return [sparks(h, m, int(22 * min(1.5, k)), 0.15 * k, 0.006, (30, 8), 0.3, 0.05, 0.06, y),
                shards(h, m, 10, 0.1 * k, 0.008, (36, 10), 0.22 * k, 2, 0.1, y, name='Flakes', a=230),
                motes(h, m, 14, 0.5 * k, 0.025, (40, 12), 0.13, 0.6, y=y)]
    return []

def impact(el, k=1.0):
    P = EL[el]
    h, m = P['hot'], P['mid']
    kids = [flash(h, m, 2.4 * k, 10, a=230), glow(m, 2.2 * k, 22, a=110), shock(mix(h, m, 0.5), 3.4 * k, 11, a=70)] + body(el, P, k)
    if el not in ('Steel', 'Gold', 'Lightning', 'Wind'):
        kids.append(sparks(h, m, 10, 0.12 * k, 0.006, (20, 6), 0.4, 0.04, 0.05))
    return kids

def orb(el):
    """the thrown art in flight: loops until told to stop; leaves a trail as it is moved"""
    P = EL[el]
    h, m, d = P['hot'], P['mid'], P['deep']
    core = [
        node('Core', CommonValues=common(life=(5, 1), every=1, infinite=True),
             ScalingValues=scale_fixed(0.9), RendererCommonValues=renderer('Particle_Soft.png', 2),
             DrawingValues=sprite(h, h, 0, 255)),
        node('Halo', CommonValues=common(life=(6, 1), every=1, infinite=True),
             ScalingValues=scale_pva(rv(1.9, 0.25)), RendererCommonValues=renderer('Particle_Soft.png', 2, 1, 3),
             DrawingValues=sprite(m, m, 0, 150, 120)),
    ]
    trail_tex = {'Fire': 'Fire_Blur.png', 'Water': 'Splash.png', 'Earth': 'Smoke.png', 'Shadow': 'Smoke.png'}.get(el, 'Particle_Soft.png')
    atlas = (128, 2, 2) if trail_tex in ('Fire_Blur.png', 'Splash.png', 'Smoke.png') else None
    blend = 1 if el in ('Earth', 'Shadow') else 2
    tc0 = {'Earth': (150, 120, 90), 'Shadow': (50, 22, 70)}.get(el, m)
    tc1 = {'Earth': (110, 95, 75), 'Shadow': (20, 10, 30)}.get(el, d)
    core.append(node('Trail', CommonValues=common(life=(22, 6), every=0.5, infinite=True, bind=1),
                     LocationValues=loc_pva((rv(0, 0.08), rv(0, 0.08), rv(0, 0.08)), (rv(0, 0.004), rv(0.004, 0.004), rv(0, 0.004)), (0, 0, 0)),
                     RotationValues=rot_pva((0, 0, rr(-180, 180)), (0, 0, rv(0, 3))),
                     ScalingValues=scale_ease(rv(0.9, 0.2), 0.15, 0, 0),
                     RendererCommonValues=renderer(trail_tex, blend, 0, 16, atlas=atlas),
                     DrawingValues=sprite(tc0, tc1, 0, 220 if blend == 2 else 170, 0)))
    core.append(node('Sparkle', CommonValues=common(life=(18, 6), every=2, infinite=True, bind=1),
                     LocationValues=loc_pva((rv(0, 0.15), rv(0, 0.15), rv(0, 0.15)), (rv(0, 0.01), rv(0, 0.01), rv(0, 0.01)), (0, -0.0005, 0)),
                     ScalingValues=scale_ease(0.14, 0.02, 0, 0),
                     RendererCommonValues=renderer('Particle_Hard.png', 2, 0, 8),
                     DrawingValues=sprite(h, m, 0, 255, 0)))
    if el == 'Fire':
        core.append(node('Flame', CommonValues=common(life=(8, 2), every=1, infinite=True),
                         RotationValues=rot_pva((0, 0, rr(-180, 180)), (0, 0, rv(0, 4))),
                         ScalingValues=scale_ease(rv(1.0, 0.2), rv(1.5, 0.2), 0, 0),
                         RendererCommonValues=renderer('Fire_Blur.png', 2, 1, 5, atlas=(128, 2, 2)),
                         DrawingValues=sprite(h, m, 0, 230, 0)))
    if el == 'Lightning':
        core.append(node('Crackle', CommonValues=common(life=(3, 1), every=1.5, infinite=True),
                         RotationValues=rot_pva((0, 0, rr(-180, 180)), (0, 0, 0)),
                         ScalingValues=scale_fixed((0.5, 1.6, 1)),
                         RendererCommonValues=renderer('Thunder_Thin.png', 2),
                         DrawingValues=sprite(h, h, 3, 255)))
    if el == 'Wind':
        core.append(node('Spin', CommonValues=common(life=(10, 2), every=2, infinite=True),
                         RotationValues=rot_pva((0, 0, rr(-180, 180)), (0, 0, rv(18, 4))),
                         ScalingValues=scale_ease(0.8, 1.8, 0, 0),
                         RendererCommonValues=renderer('Wind.png', 2, 2, 6),
                         DrawingValues=sprite(h, m, 0, 220, 0)))
    if el == 'Earth':
        core.append(node('Rock', CommonValues=common(life=(10, 0), every=10, infinite=True),
                         RotationValues=rot_pva((0, 0, rr(-180, 180)), (0, 0, rv(10, 2))),
                         ScalingValues=scale_fixed(0.7),
                         RendererCommonValues=renderer('Glass.png', 1, 0, 0, atlas=(128, 2, 2)),
                         DrawingValues=sprite(mix(m, d, 0.4), mix(m, d, 0.4), 0, 255)))
    if el == 'Nature':
        core.append(node('Leaves', CommonValues=common(life=(30, 8), every=3, infinite=True, bind=1),
                         LocationValues=loc_pva((rv(0, 0.2), rv(0, 0.2), rv(0, 0.2)), (rv(0, 0.01), rv(0, 0.01), rv(0, 0.01)), (0, -0.001, 0)),
                         RotationValues=rot_pva((0, 0, rr(-180, 180)), (0, 0, rv(0, 8))),
                         ScalingValues=scale_fixed(0.22),
                         RendererCommonValues=renderer('Leaf.png', 1, 2, 12, atlas=(128, 2, 2)),
                         DrawingValues=sprite(mix(h, m, 0.5), mix(h, m, 0.5), 0, 255)))
    if el == 'Shadow':
        core.append(node('Murk', CommonValues=common(life=(10, 2), every=1, infinite=True),
                         RotationValues=rot_pva((0, 0, rr(-180, 180)), (0, 0, rv(0, 3))),
                         ScalingValues=scale_ease(rv(1.0, 0.2), rv(1.6, 0.2), 0, 0),
                         RendererCommonValues=renderer('Smoke.png', 1, 2, 6, atlas=(128, 2, 2)),
                         DrawingValues=sprite((35, 15, 50), (15, 6, 22), 0, 210, 0)))
    return core

def nova(el):
    """a burst around you on the ground, radius about 4 m at scale 1"""
    P = EL[el]
    h, m, d = P['hot'], P['mid'], P['deep']
    kids = [shock(mix(h, m, 0.3), 9.0, 24, 0.12, 170, flat=True), shock(m, 6.0, 34, 0.1, 110, flat=True, after=5, name='Shock2'),
            flash(h, m, 3.4, 14, 1.0, a=200), glow(m, 5.0, 30, 0.6, 90)]
    ring = lambda kid: node('Ring', [kid], CommonValues=common(life=40, count=14, every=0),
                            GenerationLocationValues=circle_spawn(3.2, 14, 0.6), DrawingValues=group())
    kids.append(ring(node('Burst', body(el, P, 0.55, 0.3), CommonValues=common(life=60), DrawingValues=group())))
    kids.append(smoke((150, 140, 125), (110, 100, 90), 10, (1.2, 3.0), (50, 12), 0.006, 3.0, 1, 90, 0.2, 0.03, name='GroundDust'))
    return kids

def heal(el):
    P = EL[el]
    h, m, d = P['hot'], P['mid'], P['deep']
    return [
        shock(h, 3.2, 30, 0.08, 180, flat=True),
        node('Column', CommonValues=common(life=70),
             LocationValues=loc_fixed(0, 1.2, 0),
             ScalingValues=scale_ease((0.9, 3.0), (1.8, 4.2), -20, 0),
             RendererCommonValues=renderer('Particle_Soft.png', 2, 15, 40),
             DrawingValues=sprite(m, m, 1, 150, 0)),
        motes(h, m, 50, 0.8, 0.035, (60, 15), 0.22, 1.0, y=0.1),
        motes(m, m, 18, 0.5, 0.05, (50, 10), 0.5, 2.5, name='MotesBig', tex='Particle_Soft.png'),
        leaves(mix(h, m, 0.4), m, 10, 0.02, (60, 15), 0.2, 0.03, 0.2, name='Petals', every=4, spread=0.6) if el == 'Nature' else glow(m, 2.6, 60, 1.0, 90),
        sparks(h, m, 10, 0.03, -0.0008, (50, 10), 0.25, 0.04, 0.03, 0.6, name='Rise', spread=0.5),
    ]

def buff(el):
    P = EL[el]
    h, m, d = P['hot'], P['mid'], P['deep']
    return [
        shock(h, 4.0, 24, 0.08, 200, flat=True),
        shock(m, 2.6, 30, 0.9, 120, flat=True, after=6, name='Waist'),
        flash(h, m, 3.4, 14, 1.0, a=200),
        motes(h, m, 24, 0.6, 0.04, (40, 10), 0.14, 0.8, y=0.1),
        sparks(h, m, 16, 0.07, 0.0, (26, 6), 0.4, 0.04, 0.09, 0.3, name='Burst', spread=0.3),
    ] + body(el, P, 0.5, 1.0)[:1]

def hit(kind):
    if kind == 'blade':
        h, m = (255, 245, 210), (255, 170, 60)
        return [flash(h, m, 1.9, 8), sparks(h, m, 24, 0.17, 0.008, (20, 6), 0.7, 0.05, 0.03),
                shock((255, 230, 180), 1.8, 9, a=110)]
    if kind == 'blunt':
        h, m = (255, 240, 220), (230, 200, 160)
        return [flash(h, m, 1.4, 8, a=180), shock((240, 225, 200), 2.4, 12, a=140),
                smoke((190, 175, 150), (140, 130, 115), 4, (0.5, 1.6), (26, 6), 0.01, 0.15, 1, 130, speed=0.02, name='Dust'),
                sparks(h, m, 10, 0.1, 0.008, (16, 4), 0.35, 0.05, 0.04)]
    if kind == 'guard':
        h, m = (235, 245, 255), (140, 190, 255)
        return [flash(h, m, 2.3, 9), sparks((255, 250, 230), (255, 190, 90), 32, 0.2, 0.008, (22, 6), 0.75, 0.05, 0.04),
                shock(h, 2.6, 10, a=160)]
    if kind == 'magic':
        h, m = (225, 240, 255), (120, 180, 255)
        return [flash(h, m, 1.5, 9), shock(h, 2.2, 12, a=140), motes(h, m, 10, 0.2, 0.02, (24, 6), 0.1, 0.5)]

def strike():
    """where storm lightning comes down: flash, arcs over the ground, sparks, scorch smoke"""
    h, m, d = (255, 255, 255), (200, 220, 255), (120, 140, 255)
    return [
        flash(h, m, 14.0, 14, 1.0),
        glow(m, 9.0, 40, 0.5, 120),
        shock(h, 14.0, 22, 0.15, 220, flat=True),
        bolts(h, m, 12, (1.2, 5.0), (6, 2), 1.5, 1.0, 0.2, flat=True, name='GroundArcs'),
        bolts(h, d, 6, (0.8, 3.4), (5, 2), 4, 0.8, 1.0, after=6, name='Crackle'),
        sparks(h, m, 50, 0.3, 0.01, (40, 12), 0.6, 0.06, 0.15, 0.2),
        sparks((255, 220, 160), (255, 120, 40), 30, 0.12, 0.004, (70, 20), 0.2, 0.05, 0.08, 0.2, name='Embers', after=4),
        smoke((70, 70, 78), (40, 40, 46), 10, (2.0, 6.0), (90, 20), 0.02, 1.2, 1, 150, 0.5, 0.03, after=6),
    ]

def whirl():
    """a spinning wall of wind round you, about 3.5 m across at scale 1"""
    h, m = (245, 255, 250), (175, 225, 215)
    rings = [swirl(h if i % 2 == 0 else m, 4, (1.6 + i * 0.5, 3.6 + i * 0.7), (24, 4), 18 * (1 if i % 2 == 0 else -1), 0.15 + i * 0.7, a=190 - i * 25, flat=True, name='Swirl%d' % i) for i in range(4)]
    return rings + [
            smoke((185, 170, 140), (150, 140, 120), 10, (1.0, 2.6), (40, 10), 0.014, 1.6, 1, 120, 0.2, 0.04, name='Dust'),
            leaves((150, 170, 110), (120, 140, 90), 12, 0.05, (50, 10), 0.22, 0.04, 0.3, spread=1.5, name='Debris')]

def breath(el):
    """a ridden dragon's breath / cone art: a stream pushed out along +Z for ~1 s"""
    P = EL[el]
    h, m, d = P['hot'], P['mid'], P['deep']
    tex = {'Fire': 'Fire_Blur.png', 'Water': 'Splash.png', 'Earth': 'Smoke.png', 'Shadow': 'Smoke.png'}.get(el, 'Particle_Soft.png')
    atlas = (128, 2, 2) if tex != 'Particle_Soft.png' else None
    blend = 1 if el in ('Earth', 'Shadow') else 2
    c0 = {'Earth': (170, 140, 100), 'Shadow': (50, 22, 70), 'Fire': m}.get(el, h)  # (fire's pale core reads white when added up)
    c1 = {'Earth': (120, 100, 80), 'Shadow': (20, 10, 30)}.get(el, d)
    return [
        node('Stream', CommonValues=common(life=(30, 6), count=80, every=0.75),
             LocationValues=loc_pva((rv(0, 0.1), rv(0, 0.1), 0), (rv(0, 0.04), rv(0, 0.04), rv(0.55, 0.08)), (0, 0.001, -0.004)),
             RotationValues=rot_pva((0, 0, rr(-180, 180)), (0, 0, rv(0, 3))),
             ScalingValues=scale_ease(rv(0.5, 0.1), rv(3.6, 0.6), -10, 0),
             RendererCommonValues=renderer(tex, blend, 2, 14, atlas=atlas),
             DrawingValues=sprite(c0, c1, 0, 170 if blend == 2 else 180, 0)),
        node('Core', CommonValues=common(life=(18, 4), count=60, every=1),
             LocationValues=loc_pva((0, 0, 0), (rv(0, 0.02), rv(0, 0.02), rv(0.7, 0.08)), (0, 0, 0)),
             ScalingValues=scale_ease(0.6, 1.8, 0, 0),
             RendererCommonValues=renderer('Particle_Soft.png', 2, 0, 10),
             DrawingValues=sprite(h, m, 0, 150, 0)),
    ]

if __name__ == '__main__':
    for el in EL:
        write('impact_' + el.lower(), impact(el), 90)
        write('orb_' + el.lower(), orb(el), 60, loop=True)
        write('nova_' + el.lower(), nova(el), 100)
        write('heal_' + el.lower(), heal(el), 110)
        write('buff_' + el.lower(), buff(el), 80)
        write('breath_' + el.lower(), breath(el), 140)
    for k in ('blade', 'blunt', 'guard', 'magic'):
        write('hit_' + k, hit(k), 40)
    write('strike', strike(), 120)
    write('whirl', whirl(), 80)
    print('written', len(os.listdir(OUT)))
