"""Sword kit: the parts every Corecrown sword is built from in Blender, by script.

Blender is Z-up: the blade runs along +Z, the guard sits at Z = 0 and the grip runs down -Z, the
same as the game's own sword models (characters/weaponforge.js), so the hand holds it in the same
place. The glTF export turns +Z into +Y.

Every part is real geometry kept to game weight (a whole sword is a few thousand triangles); the fine
work (brushed steel, hammer marks, leather grain, wire twist, engraving) is in the materials, which
build.py bakes into textures for the game.
"""
import bpy, bmesh, math
from mathutils import Vector

TAU = math.tau


def smoothstep(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a if b != a else 1e-9)))
    return t * t * (3 - 2 * t)


def new_object(name, bm, mat, smooth_angle=None):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if mat:
        me.materials.append(mat)
    for p in me.polygons:
        p.use_smooth = True
    if smooth_angle is not None:
        # sharp creases stay sharp (blade bevels), curved surfaces stay smooth
        bpy.context.view_layer.objects.active = ob
        for o in bpy.context.selected_objects:
            o.select_set(False)
        ob.select_set(True)
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(smooth_angle), keep_sharp_edges=True)
    return ob


def set_attr(me, name, values):
    """A per-vertex float the materials read (edge polish, fuller, engraving masks)."""
    a = me.attributes.new(name, 'FLOAT', 'POINT')
    a.data.foreach_set('value', values)


# ------------------------------------------------------------------ blade
def blade(name, mat, length, width, *, taper=0.8, tip=0.14, thick=0.0062, tip_thick=0.0026,
          bevel=0.36, fuller=None, ricasso=0.0, single=False, curve=0.0, flame=None,
          wide_tip=0.0, stations=96, diamond=False, rings=None, profile=None, point=True, teeth=None):
    """A blade lofted from cross-sections.

    width: full width at the guard; taper: width at the start of the tip as a share of it;
    tip: share of the length that is the point; bevel: share of each half-width that is the edge
    bevel; fuller: (start, end, half_width_share, depth) groove down both faces, or a list of them;
    ricasso: length of the unsharpened block at the base; single: one edge (back is flat and thick);
    curve: sideways bend of the tip (m); flame: (waves, amplitude) wavy edges; wide_tip: extra
    width swelling toward the tip (falchion); diamond: a raised middle ridge instead of a flat face.
    """
    fullers = [] if fuller is None else (fuller if isinstance(fuller[0], (tuple, list)) else [fuller])
    bm = bmesh.new()
    # points across one face, from -1 (left edge) to +1 (right edge)
    xs = [-1.0, -0.97, -1 + bevel * 0.6, -1 + bevel, -0.42, -0.3, -0.2, -0.1, 0.0,
          0.1, 0.2, 0.3, 0.42, 1 - bevel, 1 - bevel * 0.6, 0.97, 1.0]
    n = len(xs)
    rings_v = []
    for i in range(stations + 1):
        s = i / stations
        z = s * length
        body = 1 - tip
        if s <= body:
            k = s / body
            w = width / 2 * (1 - (1 - taper) * k) + wide_tip * k * k * width / 2
        else:
            k = (s - body) / tip
            w0 = width / 2 * taper + wide_tip * width / 2
            w = w0 * math.sqrt(max(0.0, 1 - k ** 1.6)) if i < stations else 0.0
        if profile is not None and (s <= body or not point):
            w = width / 2 * profile(s)
        if ricasso and z < ricasso:
            w = width / 2 * 1.0
        t = (thick * (1 - s) + tip_thick * s) / 2
        bend = curve * s * s
        ring = []
        for side in (1, -1):
            row = []
            for j, x in enumerate(xs if side == 1 else list(reversed(xs))):
                ax = abs(x)
                # thickness: full in the middle, falling across the bevel to a fine edge
                if ax <= 1 - bevel:
                    y = t
                    if diamond:
                        y = t * (1.0 - 0.35 * ax / (1 - bevel))
                else:
                    e = min(1.0, (ax - (1 - bevel)) / bevel)
                    y = t * (1 - e) ** 1.25 * (0.65 if diamond else 1) + 0.00012
                if single and x < 0:  # the back stays square and thick
                    y = t if ax < 0.97 else t * 0.9
                # fuller grooves
                fv = 0.0
                for (f0, f1, fw, fd) in fullers:
                    if f0 * length <= z <= f1 * length and ax <= fw:
                        ramp = smoothstep(f0 * length, f0 * length + 0.05, z) * (1 - smoothstep(f1 * length - 0.08, f1 * length, z))
                        prof = math.cos(min(1.0, ax / fw) * math.pi / 2)
                        y -= fd * ramp * prof
                        fv = max(fv, ramp * (1 if ax < fw * 0.85 else 0.5))
                px = x * w
                if flame and 0.08 < s < body and ax > 1 - bevel:
                    waves, amp = flame
                    px += math.copysign(amp * math.sin(s * waves * TAU) * ((ax - (1 - bevel)) / bevel), x)
                if single and x < 0:
                    px = x * w * 0.92
                if teeth and 0.06 < s < body * 0.96 and x * teeth[2] > 0 and ax > 1 - bevel:
                    cnt, dep, _ = teeth
                    saw = (s * cnt) % 1.0  # a ramp up then a sharp drop: teeth that point toward the tip
                    px -= math.copysign(dep * w * 2 * (1 - saw) * ((ax - (1 - bevel)) / bevel), x)
                if i == stations and point:
                    px, y = 0.0, 0.0
                v = bm.verts.new((px + bend, side * max(y, 0.00012), z))
                row.append(v)
            ring.extend(row[:-1] if side == 1 else row[:-1])
        rings_v.append(ring)
    m = len(rings_v[0])
    for i in range(stations):
        a, b = rings_v[i], rings_v[i + 1]
        for j in range(m):
            f = bm.faces.new((a[j], a[(j + 1) % m], b[(j + 1) % m], b[j]))
    # the base is closed (it sits in the guard); the tip ring collapses to a point
    bm.faces.new(list(reversed(rings_v[0])))
    if point:
        bmesh.ops.remove_doubles(bm, verts=rings_v[-1], dist=1e-3)
    else:
        bm.faces.new(rings_v[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = new_object(name, bm, mat, smooth_angle=12)
    _masks_from_shape(ob.data, length, width, taper, tip, bevel, fullers, wide_tip)
    return ob


def _masks_from_shape(me, length, width, taper, tip, bevel, fullers, wide_tip):
    import collections
    # group vertices by height, the widest in each group is the edge
    rows = collections.defaultdict(list)
    for v in me.vertices:
        rows[round(v.co.z, 5)].append(v)
    edge = [0.0] * len(me.vertices)
    ful = [0.0] * len(me.vertices)
    for z, vs in rows.items():
        xmin = min(v.co.x for v in vs)
        xmax = max(v.co.x for v in vs)
        mid = (xmin + xmax) / 2
        half = max(1e-6, (xmax - xmin) / 2)
        for v in vs:
            ax = abs(v.co.x - mid) / half
            edge[v.index] = 1.0 if ax >= 1 - bevel * 0.6 - 1e-4 else (0.5 if ax > 1 - bevel + 1e-4 else 0.0)
            for (f0, f1, fw, fd) in fullers:
                if f0 * length <= z <= f1 * length and ax < fw:
                    ful[v.index] = 1.0
    set_attr(me, 'edge', edge)
    set_attr(me, 'fuller', ful)


# ------------------------------------------------------------------ lathe (round parts)
def lathe(name, mat, profile, segments=24, z0=0.0, scale_xy=(1.0, 1.0), smooth=40, ridges=None):
    """Turn a profile [(r, z), ...] round the Z axis. ridges: (count, depth) facets/flutes round it."""
    bm = bmesh.new()
    rings = []
    for (r, z) in profile:
        ring = []
        for k in range(segments):
            a = k / segments * TAU
            rr = r
            if ridges and r > 1e-5:
                cnt, dep = ridges
                rr = r * (1 - dep * (0.5 - 0.5 * math.cos(a * cnt)))
            ring.append(bm.verts.new((math.cos(a) * rr * scale_xy[0], math.sin(a) * rr * scale_xy[1], z + z0)) if r > 1e-5 else None)
        if r <= 1e-5:
            ring = [bm.verts.new((0, 0, z + z0))]
        rings.append(ring)
    for i in range(len(rings) - 1):
        a, b = rings[i], rings[i + 1]
        if len(a) == 1 and len(b) == 1:
            continue
        if len(a) == 1:
            for k in range(segments):
                bm.faces.new((a[0], b[(k + 1) % segments], b[k]))
        elif len(b) == 1:
            for k in range(segments):
                bm.faces.new((a[k], a[(k + 1) % segments], b[0]))
        else:
            for k in range(segments):
                bm.faces.new((a[k], a[(k + 1) % segments], b[(k + 1) % segments], b[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return new_object(name, bm, mat, smooth_angle=smooth)


# ------------------------------------------------------------------ grip
def grip(name, mat, z_top, z_bot, r, *, swell=0.12, wraps=0, wrap_depth=0.0012, around=28, along=48,
         flat=0.82, risers=0):
    """An oval grip from z_top down to z_bot. wraps: turns of a raised spiral (cord under leather);
    risers: raised rings (cord bands)."""
    bm = bmesh.new()
    L = z_top - z_bot
    rings = []
    for i in range(along + 1):
        s = i / along
        z = z_top - s * L
        rr = r * (1 + swell * math.sin(s * math.pi) - 0.06 * s)
        ring = []
        for k in range(around):
            a = k / around * TAU
            d = 0.0
            if wraps:
                ph = (a / TAU + s * wraps) % 1.0
                d += wrap_depth * (1 - abs(ph * 2 - 1)) ** 3
            if risers:
                ph = (s * (risers + 1)) % 1.0
                d += wrap_depth * 1.6 * math.exp(-((min(ph, 1 - ph)) * 18) ** 2) if 0.03 < s < 0.97 else 0
            ring.append(bm.verts.new((math.cos(a) * (rr + d), math.sin(a) * (rr + d) * flat, z)))
        rings.append(ring)
    for i in range(along):
        a, b = rings[i], rings[i + 1]
        for k in range(around):
            bm.faces.new((a[k], b[k], b[(k + 1) % around], a[(k + 1) % around]))
    bm.faces.new(rings[0])
    bm.faces.new(list(reversed(rings[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return new_object(name, bm, mat, smooth_angle=60)


# ------------------------------------------------------------------ swept parts (guards, rings)
def sweep(name, mat, path, section, *, closed=False, scale=None, twist=None, cap=True, smooth=50):
    """Sweep a 2D section [(u, v), ...] (closed loop) along a 3D path [Vector, ...].
    scale(t) -> (su, sv) sizes the section along the way. The section's u axis lies in the plane of
    the path and its up vector; v is the path's 'thickness' direction."""
    bm = bmesh.new()
    P = [Vector(p) for p in path]
    N = len(P)
    rings = []
    up = Vector((0, 1, 0))
    for i, p in enumerate(P):
        if closed:
            t = (P[(i + 1) % N] - P[(i - 1) % N]).normalized()
        else:
            t = (P[min(i + 1, N - 1)] - P[max(i - 1, 0)]).normalized()
        u = t.cross(up)
        if u.length < 1e-6:
            u = t.cross(Vector((1, 0, 0)))
        u.normalize()
        v = u.cross(t).normalized()
        s = i / (N - 1 if not closed else N)
        su, sv = scale(s) if scale else (1.0, 1.0)
        ring = [bm.verts.new(p + u * (a * su) + v * (b * sv)) for (a, b) in section]
        rings.append(ring)
    M = len(section)
    last = N if closed else N - 1
    for i in range(last):
        a, b = rings[i], rings[(i + 1) % N]
        for k in range(M):
            bm.faces.new((a[k], a[(k + 1) % M], b[(k + 1) % M], b[k]))
    if cap and not closed:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return new_object(name, bm, mat, smooth_angle=smooth)


def ellipse(rx, ry, n=12, flat=0.0):
    """A section; flat > 0 squares it off (0..1)."""
    pts = []
    for k in range(n):
        a = k / n * TAU
        c, s = math.cos(a), math.sin(a)
        if flat:
            c = math.copysign(abs(c) ** (1 - flat * 0.7), c)
            s = math.copysign(abs(s) ** (1 - flat * 0.7), s)
        pts.append((c * rx, s * ry))
    return pts


def diamond_section(rx, ry):
    return [(rx, 0), (rx * 0.35, ry), (-rx * 0.35, ry), (-rx, 0), (-rx * 0.35, -ry), (rx * 0.35, -ry)]


def bezier(p0, p1, p2, p3, n=24):
    P = [Vector(p) for p in (p0, p1, p2, p3)]
    out = []
    for i in range(n + 1):
        t = i / n
        out.append(((1 - t) ** 3) * P[0] + 3 * ((1 - t) ** 2) * t * P[1] + 3 * (1 - t) * t * t * P[2] + t ** 3 * P[3])
    return out


def box(name, mat, size, loc=(0, 0, 0), bevel=0.0, rot=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= size[0]; v.co.y *= size[1]; v.co.z *= size[2]
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, affect='EDGES', profile=0.5)
    for v in bm.verts:
        v.co += Vector(loc)
    ob = new_object(name, bm, mat, smooth_angle=35)
    if rot:
        ob.rotation_euler = rot
    return ob


def gem(name, mat, r, h, loc, facets=8, rot=(0, 0, 0)):
    """A cut crystal: a crown and a pavilion."""
    prof = [(0.0, h * 0.55), (r * 0.55, h * 0.48), (r, h * 0.12), (r, 0.0), (0.0, -h * 0.7)]
    ob = lathe(name, mat, prof, segments=facets, smooth=5)
    ob.location = loc
    ob.rotation_euler = rot
    return ob


def rivet(name, mat, r, loc, axis='Y'):
    prof = [(0.0, r * 0.6), (r * 0.7, r * 0.45), (r, 0.0), (r, -r * 0.2), (0.0, -r * 0.2)]
    ob = lathe(name, mat, prof, segments=10, smooth=60)
    ob.location = loc
    if axis == 'Y':
        ob.rotation_euler = (-math.pi / 2, 0, 0)
    elif axis == '-Y':
        ob.rotation_euler = (math.pi / 2, 0, 0)
    elif axis == 'X':
        ob.rotation_euler = (0, math.pi / 2, 0)
    return ob


def mirror_x(ob, name=None):
    c = ob.copy()
    c.data = ob.data.copy()
    c.name = name or ob.name + '_m'
    bpy.context.scene.collection.objects.link(c)
    c.scale.x *= -1
    bpy.context.view_layer.objects.active = c
    for o in bpy.context.selected_objects:
        o.select_set(False)
    c.select_set(True)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    # flipping one axis turns the faces inside out
    bm = bmesh.new(); bm.from_mesh(c.data)
    bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    bm.to_mesh(c.data); bm.free()
    return c
