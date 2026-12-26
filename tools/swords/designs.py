"""The swords of Corecrown, one design each, built with the kit.

Each design makes its parts and returns {'length': overall length, 'name': shown name}.
Sizes are in metres; the guard sits at Z = 0, the blade runs up +Z and the grip down -Z.
Rules every design keeps: no faces, skulls, figures or religious signs; elements are machine-made
(a Core Crystal feeding the blade through conduits), never magic.
"""
import math
from mathutils import Vector
import kit
import materials as M


def ferrule(name, mat, z, r, h=0.008, flare=1.12):
    return kit.lathe(name, mat, [(0, z + h / 2), (r * 0.98, z + h / 2), (r * flare, z + h * 0.25),
                                (r * flare, z - h * 0.25), (r * 0.98, z - h / 2), (0, z - h / 2)], segments=28, smooth=50)


def peen(name, mat, z, r=0.0055):
    """The end of the tang, hammered over the pommel."""
    return kit.lathe(name, mat, [(0, z - r * 0.9), (r * 0.7, z - r * 0.75), (r, z - r * 0.3), (r, z), (0, z)], segments=16, smooth=60)


def wheel_pommel(name, mat, zc, r=0.0258, t=0.0115, boss=0.0125):
    """A thick disc pommel (faces front and back) with a bevelled rim and a raised boss."""
    prof = [(0.0, t), (boss * 0.84, t * 0.97), (boss, t * 0.74), (r * 0.8, t * 0.63), (r * 0.98, t * 0.35),
            (r, 0.0), (r * 0.98, -t * 0.35), (r * 0.8, -t * 0.63), (boss, -t * 0.74), (boss * 0.84, -t * 0.97), (0.0, -t)]
    p = kit.lathe(name, mat, prof, segments=36, smooth=40)
    p.rotation_euler = (math.pi / 2, 0, 0)
    p.location = (0, 0, zc)
    return p


def scent_pommel(name, mat, z0, s=1.0, flutes=0, flat=0.78):
    """A scent-stopper pommel hanging from z0 (the end of the grip)."""
    prof = [(0.0, z0), (0.010 * s, z0), (0.0125 * s, z0 - 0.006 * s), (0.0205 * s, z0 - 0.022 * s), (0.0235 * s, z0 - 0.034 * s),
            (0.0215 * s, z0 - 0.044 * s), (0.0125 * s, z0 - 0.052 * s), (0.0095 * s, z0 - 0.056 * s), (0.0115 * s, z0 - 0.060 * s),
            (0.0085 * s, z0 - 0.066 * s), (0.0, z0 - 0.067 * s)]
    return kit.lathe(name, mat, prof, segments=32, smooth=40, ridges=(flutes, 0.06) if flutes else None, scale_xy=(1.0, flat))


def cross_guard(name, mat, half, *, curve=0.007, droop=0.0, height=0.0075, thick=0.0062, flare=0.25, flat=0.7):
    """A bar guard: curve turns the tips toward the blade, droop toward the hand."""
    path = []
    for i in range(25):
        x = -half + 2 * half * i / 24
        k = abs(x) / half
        path.append(Vector((x, 0, -0.004 + (curve - droop) * k ** 3)))
    sec = kit.ellipse(height, thick, 16, flat=flat)
    return kit.sweep(name, mat, path, sec, scale=lambda s: (1 - 0.18 * math.sin(s * math.pi), 1 + flare * (abs(s - 0.5) * 2) ** 3))


# ------------------------------------------------------------------ Iron Sword
def iron_sword():
    """'A soldier's blade.' A plain, honest arming sword: forge-dark iron with a bright ground edge,
    a broad fuller, a straight cross with flared ends and a centre plate, a cord-wrapped leather grip
    between iron collars, and a wheel pommel with a raised boss and the tang peened over it."""
    blade_m = M.steel('IronBlade', '#b2b8bf', 0.16, scale_mark=0.45, fuller_dark=0.45)
    iron = M.steel('IronFitting', '#8e949b', 0.27, brushed=False, hammer=0.6, edge_shine=False, fuller_dark=0)
    hide = M.leather('GripLeather', '#4a2c1a', 0.6, worn=0.45)

    L = 0.8
    kit.blade('blade', blade_m, L, 0.054, taper=0.74, tip=0.17, thick=0.0064, tip_thick=0.0028,
              bevel=0.34, fuller=(0.035, 0.66, 0.25, 0.0022), ricasso=0.022)

    # cross guard: a bar of square-ish iron, wider and thicker at the ends, the tips turned a little
    # toward the blade
    half = 0.1
    path = []
    for i in range(25):
        x = -half + 2 * half * i / 24
        k = abs(x) / half
        path.append(Vector((x, 0, -0.004 + 0.007 * k ** 3)))
    sec = kit.ellipse(0.0075, 0.0062, 16, flat=0.7)
    kit.sweep('guard', iron, path, sec, scale=lambda s: (1 - 0.18 * math.sin(s * math.pi), 1 + 0.25 * (abs(s - 0.5) * 2) ** 3))
    # flared terminals: a small bead at each end
    for sx in (-1, 1):
        kit.lathe(f'guardend{sx}', iron, [(0, 0.008), (0.006, 0.006), (0.0078, 0.0), (0.006, -0.006), (0, -0.008)],
                  segments=16).location = (sx * (half + 0.002), 0, 0.003)
    # centre plate (ecusson) over the root of the blade, both faces
    kit.box('ecusson', iron, (0.064, 0.0175, 0.022), (0, 0, 0.001), bevel=0.0035)
    for sy in (-1, 1):
        kit.rivet(f'ecrivet{sy}', iron, 0.0028, (0, sy * 0.0089, 0.003), axis='Y' if sy > 0 else '-Y')

    # grip: leather over a cord spiral, between two iron collars
    ferrule('collar_top', iron, -0.016, 0.0165)
    kit.grip('grip', hide, -0.019, -0.157, 0.0152, swell=0.1, wraps=5.5, wrap_depth=0.0011)
    ferrule('collar_bot', iron, -0.160, 0.0158)

    # wheel pommel: a thick disc with a bevelled rim and a raised boss on each face
    zc = -0.186
    prof = [(0.0, 0.0115), (0.0105, 0.0112), (0.0125, 0.0085), (0.0205, 0.0072), (0.0252, 0.004),
            (0.0258, 0.0), (0.0252, -0.004), (0.0205, -0.0072), (0.0125, -0.0085), (0.0105, -0.0112), (0.0, -0.0115)]
    p = kit.lathe('pommel', iron, prof, segments=36, smooth=40)
    p.rotation_euler = (math.pi / 2, 0, 0)
    p.location = (0, 0, zc)
    # the tang, peened over the far side
    peen('peen', iron, zc - 0.0258)
    return {'length': L + 0.215, 'blade': L, 'name': 'Iron Sword'}


# ------------------------------------------------------------------ Knight's Blade
def knight_blade():
    """'Forged for the realm's knights.' A long, bright knightly sword: mirror-ground steel with a
    long fuller; a gilded guard whose quillons sweep up toward the blade and end in curls, with a
    blue Core Crystal set in a housing at the centre on both faces; a grip wound with twisted gold
    wire between gilded collars; a gilded scent-stopper pommel holding a second crystal."""
    blade_m = M.steel('KnightBlade', '#d3d8de', 0.1, fuller_dark=0.22)
    gilt = M.gold('Gilt', '#e7b558', 0.2, engrave=0.0, worn=0.25)
    gilt_plain = M.gold('GiltPlain', '#e7b558', 0.2, engrave=0.0, worn=0.2)
    wire = M.wire('GoldWire', '#d9a64a', 0.3, turns=140.0)
    core = M.crystal('CoreCrystal', '#0a3cff', 3.5)
    darksteel = M.steel('DarkSteel', '#3a3f48', 0.35, brushed=False, edge_shine=False, fuller_dark=0)

    L = 1.0
    kit.blade('blade', blade_m, L, 0.062, taper=0.8, tip=0.13, thick=0.0068, tip_thick=0.0026,
              bevel=0.3, fuller=(0.03, 0.74, 0.2, 0.0019), ricasso=0.03)

    # quillons: from the centre block out and up, ending in a tight curl
    half = 0.15
    for sx in (-1, 1):
        pts = kit.bezier((0.016 * sx, 0, -0.002), (0.07 * sx, 0, -0.008), (0.12 * sx, 0, 0.004), (0.142 * sx, 0, 0.03), 22)
        # the curl: a small loop back toward the blade
        c = Vector((0.13 * sx, 0, 0.034))
        for k in range(1, 11):
            a = -0.4 + k / 10 * 4.2
            r = 0.012 * (1 - k / 14)
            pts.append(c + Vector((math.cos(a) * r * sx, 0, math.sin(a) * r)))
        sec = kit.ellipse(0.0062, 0.0056, 16, flat=0.35)
        kit.sweep(f'quillon{sx}', gilt, pts, sec, scale=lambda s: (1.0 - 0.4 * s, 1.0 - 0.3 * s), smooth=60)
    # centre block with a crystal housing on each face
    kit.box('guardblock', gilt, (0.04, 0.02, 0.03), (0, 0, 0.0), bevel=0.004)
    for sy in (-1, 1):
        ring = kit.lathe(f'housing{sy}', gilt_plain, [(0.0, 0.0012), (0.0085, 0.0012), (0.0105, 0.0008), (0.011, -0.0015), (0.0, -0.0015)], segments=24)
        ring.rotation_euler = (-math.pi / 2 * sy, 0, 0)
        ring.location = (0, sy * 0.0105, 0.0)
        g = kit.gem(f'guardgem{sy}', core, 0.0078, 0.006, (0, sy * 0.0118, 0.0), facets=8, rot=(-math.pi / 2 * sy, 0, 0))
        # gilded points that hold the crystal
        for k in range(4):
            a = k / 4 * math.tau + math.pi / 4
            kit.box(f'prong{sy}{k}', gilt_plain, (0.0022, 0.003, 0.0022), (math.cos(a) * 0.0084, sy * 0.012, math.sin(a) * 0.0084), bevel=0.0006)

    # grip and collars
    ferrule('collar_top', gilt_plain, -0.019, 0.0172, h=0.01)
    kit.grip('grip', wire, -0.023, -0.218, 0.0158, swell=0.08, around=32, along=56)
    ferrule('collar_bot', gilt_plain, -0.222, 0.0165, h=0.01)

    # scent-stopper pommel with a crystal on each face
    z0 = -0.228
    prof = [(0.0, z0), (0.010, z0), (0.0125, z0 - 0.006), (0.0205, z0 - 0.022), (0.0235, z0 - 0.034),
            (0.0215, z0 - 0.044), (0.0125, z0 - 0.052), (0.0095, z0 - 0.056), (0.0115, z0 - 0.060), (0.0085, z0 - 0.066), (0.0, z0 - 0.067)]
    kit.lathe('pommel', gilt, prof, segments=32, smooth=40, ridges=(8, 0.05), scale_xy=(1.0, 0.72))
    for sy in (-1, 1):
        kit.gem(f'pommelgem{sy}', core, 0.0062, 0.005, (0, sy * 0.0158, z0 - 0.033), facets=8, rot=(-math.pi / 2 * sy, 0, 0))
        ring = kit.lathe(f'pomring{sy}', gilt_plain, [(0.0, 0.0008), (0.0068, 0.0008), (0.0082, 0.0), (0.0082, -0.001), (0, -0.001)], segments=20)
        ring.rotation_euler = (-math.pi / 2 * sy, 0, 0)
        ring.location = (0, sy * 0.0150, z0 - 0.033)
    peen('peen', gilt_plain, z0 - 0.067, 0.005)
    return {'length': L + 0.3, 'blade': L, 'name': "Knight's Blade"}


# ------------------------------------------------------------------ Steel Sword
def steel_sword():
    """A hand-and-a-half longsword of bright steel: a long fuller, quillons that bend gently toward
    the hand and swell at the tips, a long leather grip with a steel band at its middle where the
    hands change, and a faceted scent-stopper pommel."""
    blade_m = M.steel('SteelBlade', '#cfd4da', 0.13, fuller_dark=0.3)
    steel = M.steel('SteelFitting', '#b9bfc7', 0.2, brushed=True, edge_shine=False, fuller_dark=0)
    hide = M.leather('GripLeather', '#2e1d14', 0.55, worn=0.4)
    L = 0.94
    kit.blade('blade', blade_m, L, 0.05, taper=0.7, tip=0.16, thick=0.0066, tip_thick=0.0026,
              bevel=0.32, fuller=(0.03, 0.68, 0.24, 0.0021), ricasso=0.03)
    cross_guard('guard', steel, 0.125, curve=0.0, droop=0.03, height=0.0068, thick=0.0068, flare=0.45, flat=0.5)
    for sx in (-1, 1):
        kit.lathe(f'guardend{sx}', steel, [(0, 0.0085), (0.0062, 0.0062), (0.0082, 0.0), (0.0062, -0.0062), (0, -0.0085)],
                  segments=16).location = (sx * 0.127, 0, -0.034)
    kit.box('guardblock', steel, (0.058, 0.0165, 0.019), (0, 0, -0.001), bevel=0.004)
    ferrule('collar_top', steel, -0.014, 0.016)
    kit.grip('grip', hide, -0.018, -0.24, 0.0148, swell=0.06, wraps=7, wrap_depth=0.0009, along=60)
    ferrule('band', steel, -0.13, 0.0162, h=0.012, flare=1.06)
    ferrule('collar_bot', steel, -0.243, 0.0155)
    scent_pommel('pommel', steel, -0.248, 1.0, flutes=8, flat=0.82)
    peen('peen', steel, -0.248 - 0.067, 0.005)
    return {'length': L + 0.32, 'blade': L, 'name': 'Steel Sword'}


# ------------------------------------------------------------------ Tempered Sword
def tempered_sword():
    """Iron folded and quenched until it rings: the folds run down the blade as dark and light
    waves, with a straw-to-blue temper line near the guard; a heavy dark cross, a grip wound with
    iron wire, and a dark wheel pommel."""
    blade_m = M.steel('TemperedBlade', '#c2c7ce', 0.15, damascus=0.85, fuller_dark=0.25, temper=('#8a6a3a', 0.06))
    dark = M.steel('DarkIron', '#4a4f58', 0.3, brushed=False, hammer=0.5, edge_shine=False, fuller_dark=0)
    wire = M.wire('IronWire', '#9aa0a8', 0.3, turns=150.0)
    L = 0.86
    kit.blade('blade', blade_m, L, 0.052, taper=0.72, tip=0.15, thick=0.0066, tip_thick=0.0026,
              bevel=0.34, fuller=(0.03, 0.6, 0.2, 0.0018), ricasso=0.026)
    cross_guard('guard', dark, 0.11, curve=0.004, height=0.0095, thick=0.0085, flare=0.2, flat=0.85)
    kit.box('guardblock', dark, (0.06, 0.019, 0.024), (0, 0, -0.001), bevel=0.0045)
    for sx in (-1, 1):
        kit.lathe(f'guardend{sx}', dark, [(0, 0.01), (0.0075, 0.007), (0.0095, 0.0), (0.0075, -0.007), (0, -0.01)],
                  segments=16).location = (sx * 0.112, 0, 0.0)
    ferrule('collar_top', dark, -0.016, 0.017, h=0.009)
    kit.grip('grip', wire, -0.02, -0.18, 0.0152, swell=0.08, around=32, along=50)
    ferrule('collar_bot', dark, -0.184, 0.0162, h=0.009)
    wheel_pommel('pommel', dark, -0.214, r=0.03, t=0.013, boss=0.014)
    peen('peen', dark, -0.214 - 0.03)
    return {'length': L + 0.25, 'blade': L, 'name': 'Tempered Sword'}


def leaf(waist=0.62, swell=0.35, neck=0.82):
    """A leaf-shaped blade: narrow at the shoulder, swelling toward its waist, then to the point."""
    def f(s):
        if s < waist:
            return neck + (1 + swell - neck) * math.sin(s / waist * math.pi / 2)
        return (1 + swell) * (1 - 0.32 * (s - waist) / (1 - waist))
    return f


def face_y(thick, tip_thick, L, z, depth=0.0):
    """How far a blade's face stands from its middle at height z (minus a fuller's depth)."""
    s = z / L
    return (thick * (1 - s) + tip_thick * s) / 2 - depth + 0.00025


def traces(name, mat, L, thick, tip_thick, z0, z1, depth, *, branches=6, width=0.0016, pads=True, seed=3):
    """Glowing circuit traces laid in a fuller on both faces: a spine with branches ending in pads.
    (Circuit Steel: machine-made element channels, not marks or letters.)"""
    import random
    rnd = random.Random(seed)
    sec = [(width / 2, 0.00018), (-width / 2, 0.00018), (-width / 2, -0.00018), (width / 2, -0.00018)]
    for sy in (-1, 1):
        def at(x, z):
            return Vector((x, sy * face_y(thick, tip_thick, L, z, depth), z))
        kit.sweep(f'{name}{sy}_spine', mat, [at(0, z0 + (z1 - z0) * i / 30) for i in range(31)], sec, smooth=5)
        for b in range(branches):
            z = z0 + (z1 - z0) * (b + 0.5) / branches
            side = 1 if b % 2 else -1
            dx = side * (0.0028 + rnd.random() * 0.0012)
            path = [at(0, z), at(dx * 0.5, z + 0.004), at(dx, z + 0.006), at(dx, z + 0.006 + 0.012 + rnd.random() * 0.012)]
            kit.sweep(f'{name}{sy}_br{b}', mat, path, sec, smooth=5)
            if pads:
                pd = kit.lathe(f'{name}{sy}_pad{b}', mat, [(0, 0.0003), (0.0011, 0.0003), (0.0011, -0.0003), (0, -0.0003)], segments=10)
                pd.rotation_euler = (math.pi / 2, 0, 0)
                pd.location = path[-1]


def rivets_on_blade(name, mat, pts, r, L, thick, tip_thick):
    for i, (x, z) in enumerate(pts):
        for sy in (-1, 1):
            kit.rivet(f'{name}{i}{sy}', mat, r, (x, sy * face_y(thick, tip_thick, L, z), z), axis='Y' if sy > 0 else '-Y')


# ------------------------------------------------------------------ Rusty Sword
def rusty_sword():
    """A soldier's old blade gone brown: crusted and pitted, nicks along both edges, the point
    snapped off at a slant; a short iron cross, a rotted dark leather grip, a rust-eaten ball pommel."""
    rusted = M.rust('RustBlade', '#7d838b', 0.4, amount=0.55)
    rusted_f = M.rust('RustFitting', '#6e737a', 0.5, amount=0.9)
    hide = M.leather('OldLeather', '#2e2018', 0.75, worn=0.6)
    L = 0.64
    import random
    rnd = random.Random(11)
    nicks = [(rnd.uniform(0.12, 0.95), rnd.uniform(0.04, 0.1)) for _ in range(9)]
    def prof(s):
        w = 1 - 0.1 * s
        for (c, d) in nicks:
            w -= d * math.exp(-((s - c) / 0.012) ** 2)
        return w
    b = kit.blade('blade', rusted, L, 0.054, taper=0.9, tip=0.04, thick=0.0062, tip_thick=0.004,
              bevel=0.3, fuller=(0.04, 0.6, 0.24, 0.0016), profile=prof, point=False)
    # the break runs at a slant: the top of the blade is sheared off higher on one side
    for v in b.data.vertices:
        if v.co.z > L - 0.05:
            v.co.z -= (L - 0.05 < v.co.z) * (0.5 - v.co.x / 0.05) * 0.035 * ((v.co.z - (L - 0.05)) / 0.05)
    cross_guard('guard', rusted_f, 0.075, curve=0.002, height=0.009, thick=0.0085, flare=0.15, flat=0.8)
    kit.box('guardblock', rusted_f, (0.06, 0.018, 0.02), (0, 0, -0.001), bevel=0.003)
    ferrule('collar_top', rusted_f, -0.014, 0.0165)
    kit.grip('grip', hide, -0.018, -0.15, 0.015, swell=0.1, wraps=5, wrap_depth=0.0012)
    ferrule('collar_bot', rusted_f, -0.153, 0.016)
    kit.lathe('pommel', rusted_f, [(0, -0.155), (0.012, -0.157), (0.022, -0.168), (0.024, -0.178), (0.02, -0.19), (0.01, -0.197), (0, -0.198)], segments=24)
    return {'length': L + 0.2, 'blade': L, 'name': 'Rusty Sword'}


# ------------------------------------------------------------------ Copper Sword
def copper_sword():
    """Soft copper beaten into a leaf blade: a dark hammered midline, no cross but a heavy riveted
    shoulder, a grip bound in waxed cord, and a copper wheel pommel."""
    cu = M.steel('CopperBlade', '#d08a5c', 0.22, hammer=0.25, fuller_dark=0)
    cu_f = M.steel('CopperFitting', '#b8754a', 0.3, brushed=False, hammer=0.6, edge_shine=False, fuller_dark=0)
    dark = M.steel('CopperDark', '#5a3424', 0.4, brushed=False, edge_shine=False, fuller_dark=0)
    grip = M.cord('Cord', '#5a3a22')
    L, th, tt = 0.66, 0.0072, 0.003
    kit.blade('blade', cu, L, 0.054, taper=1.0, tip=0.2, thick=th, tip_thick=tt, bevel=0.38, profile=leaf(0.6, 0.22), diamond=True)
    for sy in (-1, 1):
        kit.box(f'midline{sy}', dark, (0.004, 0.0006, 0.34), (0, sy * face_y(th, tt, L, 0.19), 0.19))
    kit.box('shoulder', cu_f, (0.07, 0.022, 0.028), (0, 0, -0.004), bevel=0.006)
    for x in (-0.022, 0.022):
        for sy in (-1, 1):
            kit.rivet(f'rv{x}{sy}', cu_f, 0.004, (x, sy * 0.011, -0.002), axis='Y' if sy > 0 else '-Y')
    kit.grip('grip', grip, -0.018, -0.14, 0.0148, swell=0.12, along=40)
    ferrule('collar_bot', cu_f, -0.143, 0.0158)
    wheel_pommel('pommel', cu_f, -0.17, r=0.026, t=0.011)
    return {'length': L + 0.2, 'blade': L, 'name': 'Copper Sword'}


# ------------------------------------------------------------------ Bronze Sword
def bronze_sword():
    """A smith's first good blade: cast bronze, a leaf blade with a strong raised midrib, short
    quillons turned toward the blade, a cord grip, and a flat crescent pommel."""
    bz = M.steel('BronzeBlade', '#c89a52', 0.2, fuller_dark=0)
    bz_f = M.gold('BronzeFitting', '#b0823e', 0.3, worn=0.4)
    grip = M.cord('Cord', '#3a2618')
    L, th, tt = 0.74, 0.0078, 0.003
    kit.blade('blade', bz, L, 0.05, taper=1.0, tip=0.2, thick=th, tip_thick=tt, bevel=0.34, profile=leaf(0.68, 0.28, 0.85), diamond=True)
    cross_guard('guard', bz_f, 0.06, curve=0.012, height=0.008, thick=0.0085, flare=0.4, flat=0.6)
    kit.box('guardblock', bz_f, (0.05, 0.02, 0.02), (0, 0, -0.001), bevel=0.004)
    kit.grip('grip', grip, -0.012, -0.15, 0.0148, swell=0.12, along=44)
    ferrule('collar_bot', bz_f, -0.153, 0.016)
    # the crescent: a half disc with its horns up toward the grip
    pts = [Vector((math.cos(a) * 0.036, 0, -0.157 - math.sin(a) * 0.02)) for a in [math.pi * i / 20 for i in range(21)]]
    kit.sweep('crescent', bz_f, pts, kit.ellipse(0.006, 0.007, 12, flat=0.4), scale=lambda s: (0.7 + 0.3 * math.sin(s * math.pi), 1.0))
    kit.box('crescentneck', bz_f, (0.012, 0.012, 0.022), (0, 0, -0.165), bevel=0.003)
    return {'length': L + 0.2, 'blade': L, 'name': 'Bronze Sword'}


# ------------------------------------------------------------------ Circuit Steel Sword
def runed_sword():
    """Circuit Steel Sword: bright steel with machine channels laid into the fuller that carry
    element power from a Core Crystal in the guard and glow blue; dark curved quillons, a grip
    wound with steel wire, and a dark disc pommel with a second crystal at its heart."""
    blade_m = M.steel('CircuitBlade', '#cdd2d8', 0.13, fuller_dark=0.75)
    dark = M.steel('DarkSteel', '#3c414a', 0.28, brushed=True, edge_shine=False, fuller_dark=0)
    wire = M.wire('SteelWire', '#b4bac2', 0.28, turns=150.0)
    lines = M.glowline('CircuitGlow', '#3ab4ff', 20.0)
    core = M.crystal('CoreCrystal', '#1a7dff', 4.0)
    L, th, tt = 0.92, 0.0066, 0.0026
    kit.blade('blade', blade_m, L, 0.054, taper=0.72, tip=0.15, thick=th, tip_thick=tt, bevel=0.32,
              fuller=(0.03, 0.68, 0.24, 0.0022), ricasso=0.03)
    traces('trace', lines, L, th, tt, 0.06, 0.58, 0.0021, branches=7, width=0.0024)
    cross_guard('guard', dark, 0.12, curve=0.0, droop=0.022, height=0.0075, thick=0.0075, flare=0.4, flat=0.6)
    kit.box('guardblock', dark, (0.062, 0.02, 0.024), (0, 0, -0.001), bevel=0.0045)
    for sy in (-1, 1):
        kit.gem(f'guardgem{sy}', core, 0.0062, 0.005, (0, sy * 0.0105, 0.0), facets=8, rot=(-math.pi / 2 * sy, 0, 0))
    ferrule('collar_top', dark, -0.016, 0.0168)
    kit.grip('grip', wire, -0.02, -0.215, 0.0152, swell=0.07, around=32, along=54)
    ferrule('collar_bot', dark, -0.218, 0.016)
    wheel_pommel('pommel', dark, -0.246, r=0.029, t=0.011, boss=0.0)
    for sy in (-1, 1):
        kit.gem(f'pommelgem{sy}', core, 0.008, 0.005, (0, sy * 0.0105, -0.246), facets=8, rot=(-math.pi / 2 * sy, 0, 0))
    return {'length': L + 0.3, 'blade': L, 'name': 'Circuit Steel Sword'}


def spike_pommel(name, mat, z0, r=0.024, h=0.06):
    """A faceted pommel that ends in a short blunt spike."""
    prof = [(0.0, z0), (r * 0.5, z0), (r, z0 - h * 0.28), (r * 0.9, z0 - h * 0.45), (r * 0.35, z0 - h * 0.85), (r * 0.12, z0 - h), (0.0, z0 - h * 1.02)]
    return kit.lathe(name, mat, prof, segments=8, smooth=5)


def facet_pommel(name, mat, z0, r=0.026):
    """A pommel cut like a gem, in metal."""
    prof = [(0.0, z0), (r * 0.45, z0), (r, z0 - r * 0.7), (r, z0 - r * 1.1), (r * 0.5, z0 - r * 1.8), (0.0, z0 - r * 2.0)]
    return kit.lathe(name, mat, prof, segments=8, smooth=5)


def wing_guard(name, mat, half, *, rise=0.03, curl=0.012, thick=0.0062):
    """Quillons sweeping out and up toward the blade, ending in a curl."""
    for sx in (-1, 1):
        pts = kit.bezier((0.016 * sx, 0, -0.002), (half * 0.45 * sx, 0, -0.008), (half * 0.8 * sx, 0, rise * 0.15), (half * 0.95 * sx, 0, rise), 22)
        c = Vector((half * 0.87 * sx, 0, rise + curl * 0.35))
        for k in range(1, 11):
            a = -0.4 + k / 10 * 4.2
            r = curl * (1 - k / 14)
            pts.append(c + Vector((math.cos(a) * r * sx, 0, math.sin(a) * r)))
        kit.sweep(f'{name}{sx}', mat, pts, kit.ellipse(thick, thick * 0.9, 16, flat=0.35), scale=lambda s: (1.0 - 0.4 * s, 1.0 - 0.3 * s), smooth=60)


def fang_guard(name, mat, half, *, rise=0.05, thick=0.008):
    """Two curved prongs from the guard toward the blade, tapering to blunt points."""
    for sx in (-1, 1):
        pts = kit.bezier((0.012 * sx, 0, -0.004), (half * 0.6 * sx, 0, -0.01), (half * sx, 0, rise * 0.2), (half * 0.9 * sx, 0, rise), 24)
        kit.sweep(f'{name}{sx}', mat, pts, kit.ellipse(thick, thick * 0.85, 12, flat=0.2), scale=lambda s: (max(0.12, 1.0 - 0.88 * s ** 1.3), max(0.15, 1.0 - 0.8 * s ** 1.3)), smooth=50)


def crystal_set(name, core, gilt, z, r=0.0078, ring_mat=None, y=0.0105, prongs=True):
    """A Core Crystal on each face of a guard block, held by claws."""
    for sy in (-1, 1):
        if ring_mat:
            ring = kit.lathe(f'{name}ring{sy}', ring_mat, [(0.0, 0.0012), (r * 1.09, 0.0012), (r * 1.35, 0.0008), (r * 1.4, -0.0015), (0.0, -0.0015)], segments=24)
            ring.rotation_euler = (-math.pi / 2 * sy, 0, 0)
            ring.location = (0, sy * y, z)
        kit.gem(f'{name}{sy}', core, r, r * 0.77, (0, sy * (y + 0.0013), z), facets=8, rot=(-math.pi / 2 * sy, 0, 0))
        if prongs:
            for k in range(4):
                a = k / 4 * math.tau + math.pi / 4
                kit.box(f'{name}prong{sy}{k}', gilt, (0.0022, 0.003, 0.0022), (math.cos(a) * r * 1.08, sy * (y + 0.0015), z + math.sin(a) * r * 1.08), bevel=0.0006)


# ------------------------------------------------------------------ Circuit Blade
def runeblade():
    """Circuit Blade: a wide war sword of dark folded steel. Red channels branch down both faces
    from a red Core Crystal in the black winged guard (they draw a little power back with every
    cut); a dark leather grip and a spiked pommel."""
    blade_m = M.steel('CircuitDarkBlade', '#6a707a', 0.16, damascus=0.45, fuller_dark=0.45)
    dark = M.steel('BlackSteel', '#2a2d33', 0.26, brushed=True, edge_shine=False, fuller_dark=0)
    hide = M.leather('DarkLeather', '#1e1414', 0.55)
    lines = M.glowline('RedCircuit', '#ff2a3a', 7.0)
    core = M.crystal('RedCore', '#ff1a2a', 4.0)
    L, th, tt = 1.02, 0.0072, 0.0028
    kit.blade('blade', blade_m, L, 0.07, taper=0.75, tip=0.13, thick=th, tip_thick=tt, bevel=0.3,
              fuller=(0.03, 0.78, 0.2, 0.0022), ricasso=0.03)
    traces('trace', lines, L, th, tt, 0.05, 0.76, 0.0021, branches=9, seed=7)
    wing_guard('wing', dark, 0.14, rise=0.03, curl=0.011)
    kit.box('guardblock', dark, (0.078, 0.021, 0.03), (0, 0, 0.0), bevel=0.005)
    crystal_set('gem', core, dark, 0.0, 0.0078, ring_mat=dark)
    ferrule('collar_top', dark, -0.019, 0.0175, h=0.01)
    kit.grip('grip', hide, -0.023, -0.218, 0.0162, swell=0.08, wraps=8, wrap_depth=0.0009, along=56)
    ferrule('collar_bot', dark, -0.222, 0.017, h=0.01)
    spike_pommel('pommel', dark, -0.226, 0.025, 0.06)
    return {'length': L + 0.3, 'blade': L, 'name': 'Circuit Blade'}


# ------------------------------------------------------------------ Diamond Edge
def diamond_edge():
    """Steel with a cutting edge of set diamond that never dulls: the edge is clear and glints
    with tiny facets; quillons with a pale crystal, a steel wire grip, and a gem-cut pommel of
    clear diamond."""
    blade_m = M.steel('DiamondBlade', '#c9ced6', 0.13, fuller_dark=0.3, diamond_edge=True)
    steel = M.steel('SteelFitting', '#b9bfc7', 0.18, edge_shine=False, fuller_dark=0)
    wire = M.wire('SteelWire', '#c0c6ce', 0.26, turns=150.0)
    clear = M.crystal('Diamond', '#9fd4ff', 1.6)
    L, th, tt = 0.98, 0.0068, 0.0026
    kit.blade('blade', blade_m, L, 0.058, taper=0.82, tip=0.14, thick=th, tip_thick=tt, bevel=0.36,
              fuller=(0.03, 0.72, 0.2, 0.002), ricasso=0.03)
    cross_guard('guard', steel, 0.12, curve=0.0, droop=0.012, height=0.0072, thick=0.0068, flare=0.5, flat=0.5)
    for sx in (-1, 1):
        kit.gem(f'tip{sx}', clear, 0.0075, 0.006, (sx * 0.123, 0, -0.016), facets=8, rot=(0, sx * math.pi / 2, 0))
    kit.box('guardblock', steel, (0.066, 0.019, 0.024), (0, 0, -0.001), bevel=0.004)
    crystal_set('gem', clear, steel, 0.0, 0.0072, ring_mat=steel)
    ferrule('collar_top', steel, -0.016, 0.017)
    kit.grip('grip', wire, -0.02, -0.21, 0.0152, swell=0.07, around=32, along=54)
    ferrule('collar_bot', steel, -0.213, 0.0162)
    p = facet_pommel('pommel', clear, -0.217, 0.024)
    return {'length': L + 0.3, 'blade': L, 'name': 'Diamond Edge'}


# ------------------------------------------------------------------ Orichalcum Blade
def orichalcum_blade():
    """Red-gold and feather-light: orichalcum that ripples along both edges like flame, with
    orange channels down the middle that glow like a coal when it bites; a gilded winged guard
    with an ember Core Crystal, a gold wire grip, and a gem-cut orichalcum pommel."""
    blade_m = M.steel('OrichalcumBlade', '#d9773a', 0.14, fuller_dark=0.65)
    gilt = M.gold('Gilt', '#e7b558', 0.2, worn=0.25)
    ori = M.steel('OrichalcumFitting', '#d67a48', 0.2, edge_shine=False, fuller_dark=0)
    wire = M.wire('GoldWire', '#d9a64a', 0.3, turns=140.0)
    lines = M.glowline('EmberCircuit', '#ffc23a', 9.0)
    core = M.crystal('EmberCore', '#ff5a0a', 4.0)
    L, th, tt = 1.04, 0.0066, 0.0026
    kit.blade('blade', blade_m, L, 0.052, taper=0.85, tip=0.13, thick=th, tip_thick=tt, bevel=0.36,
              fuller=(0.06, 0.74, 0.2, 0.002), ricasso=0.04, flame=(9, 0.0045))
    traces('trace', lines, L, th, tt, 0.08, 0.72, 0.0019, branches=10, seed=5)
    wing_guard('wing', gilt, 0.14, rise=0.035, curl=0.012)
    kit.box('guardblock', gilt, (0.062, 0.021, 0.03), (0, 0, 0.0), bevel=0.005)
    crystal_set('gem', core, gilt, 0.0, 0.0078, ring_mat=gilt)
    ferrule('collar_top', gilt, -0.019, 0.0172, h=0.01)
    kit.grip('grip', wire, -0.023, -0.22, 0.0158, swell=0.08, around=32, along=56)
    ferrule('collar_bot', gilt, -0.224, 0.0165, h=0.01)
    facet_pommel('pommel', ori, -0.228, 0.026)
    return {'length': L + 0.3, 'blade': L, 'name': 'Orichalcum Blade'}


# ------------------------------------------------------------------ Dragonbone Sword
def dragonbone_sword():
    """Carved whole from an ancient great beast's bone: a broad curved blade with a saw-toothed
    back, a red seam of old fire glowing down it (a conduit to the crystal in the guard), two
    bone prongs for a guard, a leather grip, and a bone ball pommel."""
    bone = M.bone('OldBone', '#e2d6b8', 0.5)
    bone_f = M.bone('BoneFitting', '#d6c8a6', 0.55)
    hide = M.leather('GripLeather', '#3a2418', 0.6)
    seam = M.glowline('FireSeam', '#ff3a1a', 5.0)
    core = M.crystal('FireCore', '#ff3a0a', 3.5)
    L, th, tt = 1.1, 0.0095, 0.0035
    kit.blade('blade', bone, L, 0.11, taper=0.8, tip=0.2, thick=th, tip_thick=tt, bevel=0.3, single=True,
              curve=0.08, teeth=(9, 0.06, -1), wide_tip=0.1)
    # the seam: a glowing line down each face, following the curve
    for sy in (-1, 1):
        pts = []
        for i in range(31):
            z = 0.05 + (L * 0.78 - 0.05) * i / 30
            s = z / L
            pts.append(Vector((0.012 + 0.08 * s * s, sy * face_y(th, tt, L, z), z)))
        kit.sweep(f'seam{sy}', seam, pts, [(0.0012, 0.0002), (-0.0012, 0.0002), (-0.0012, -0.0002), (0.0012, -0.0002)], smooth=5)
    fang_guard('prong', bone_f, 0.08, rise=0.045, thick=0.011)
    kit.box('guardblock', bone_f, (0.06, 0.026, 0.032), (0, 0, -0.002), bevel=0.008)
    crystal_set('gem', core, bone_f, -0.002, 0.007, prongs=False, y=0.0128)
    ferrule('collar_top', bone_f, -0.022, 0.019, h=0.01)
    kit.grip('grip', hide, -0.026, -0.24, 0.017, swell=0.1, wraps=6, wrap_depth=0.0012, along=56)
    ferrule('collar_bot', bone_f, -0.244, 0.0185, h=0.01)
    kit.lathe('pommel', bone_f, [(0, -0.248), (0.014, -0.25), (0.028, -0.265), (0.032, -0.28), (0.026, -0.296), (0.012, -0.306), (0, -0.308)], segments=24)
    return {'length': L + 0.31, 'blade': L, 'name': 'Dragonbone Sword'}


# ------------------------------------------------------------------ Emberfang
def emberfang():
    """A blade quenched in great-beast fire: black glassy steel with cracks that still glow
    orange, a curved clipped point, a dark prong guard with an ember crystal, a dark leather
    grip and a spiked pommel."""
    black = M.steel('ObsidianSteel', '#2a2420', 0.12, fuller_dark=0, cracks='#ff6a1a')
    dark = M.steel('BlackSteel', '#2a2d33', 0.26, edge_shine=False, fuller_dark=0)
    hide = M.leather('DarkLeather', '#2a1410', 0.55)
    core = M.crystal('EmberCore', '#ff4a0a', 4.0)
    L, th, tt = 1.0, 0.0072, 0.0028
    kit.blade('blade', black, L, 0.075, taper=0.85, tip=0.24, thick=th, tip_thick=tt, bevel=0.32, single=True, curve=0.1)
    fang_guard('prong', dark, 0.075, rise=0.04, thick=0.009)
    kit.box('guardblock', dark, (0.06, 0.022, 0.028), (0, 0, -0.001), bevel=0.005)
    crystal_set('gem', core, dark, 0.0, 0.0072, ring_mat=dark)
    ferrule('collar_top', dark, -0.017, 0.017, h=0.01)
    kit.grip('grip', hide, -0.021, -0.215, 0.0158, swell=0.08, wraps=7, wrap_depth=0.0009, along=54)
    ferrule('collar_bot', dark, -0.219, 0.0165, h=0.01)
    spike_pommel('pommel', dark, -0.223, 0.023, 0.055)
    return {'length': L + 0.29, 'blade': L, 'name': 'Emberfang'}


# ------------------------------------------------------------------ Crude Cleaver
def crude_cleaver():
    """More slab than sword: a wide iron cleaver, widest near its squared point, with a hanging
    ring through it, two rough rivets, a short iron bolster, a plain wooden grip and an iron cap."""
    iron = M.steel('CleaverIron', '#8e949b', 0.32, hammer=0.6, scale_mark=0.6, fuller_dark=0)
    dark = M.steel('DarkIron', '#4a4f58', 0.35, brushed=False, hammer=0.5, edge_shine=False, fuller_dark=0)
    wood = M.wood('GripWood', '#4a3220')
    L, th, tt = 0.74, 0.0078, 0.005
    kit.blade('blade', iron, L, 0.085, taper=1.0, tip=0.1, thick=th, tip_thick=tt, bevel=0.28, single=True,
              wide_tip=0.35)
    ring = kit.lathe('ring', dark, [(0.0105, 0.0035), (0.0145, 0.0035), (0.0145, -0.0035), (0.0105, -0.0035), (0.0105, 0.0035)], segments=20)
    ring.rotation_euler = (math.pi / 2, 0, 0); ring.location = (-0.018, 0, 0.62)
    rivets_on_blade('rv', dark, [(-0.01, 0.03), (0.012, 0.06)], 0.0055, L, th, tt)
    kit.box('bolster', dark, (0.07, 0.026, 0.03), (0, 0, -0.006), bevel=0.004)
    kit.grip('grip', wood, -0.021, -0.2, 0.0175, swell=0.06, flat=0.85, along=40)
    kit.lathe('cap', dark, [(0, -0.198), (0.018, -0.2), (0.02, -0.207), (0.016, -0.214), (0, -0.216)], segments=20)
    return {'length': L + 0.22, 'blade': L, 'name': 'Crude Cleaver'}


# ------------------------------------------------------------------ Serrated Fang
def serrated_fang():
    """Teeth along the whole edge: a steel blade with one edge cut into a saw, a short fuller,
    dark prongs for a guard, a cord grip and a spiked pommel."""
    blade_m = M.steel('SawSteel', '#c4c9d0', 0.16, fuller_dark=0.3)
    dark = M.steel('BlackSteel', '#33363d', 0.28, edge_shine=False, fuller_dark=0)
    grip = M.cord('Cord', '#3a2a1a')
    L, th, tt = 0.9, 0.0068, 0.0026
    kit.blade('blade', blade_m, L, 0.058, taper=0.8, tip=0.15, thick=th, tip_thick=tt, bevel=0.34,
              fuller=(0.03, 0.5, 0.2, 0.002), teeth=(14, 0.11, 1))
    fang_guard('prong', dark, 0.07, rise=0.035, thick=0.008)
    kit.box('guardblock', dark, (0.064, 0.02, 0.024), (0, 0, -0.001), bevel=0.004)
    ferrule('collar_top', dark, -0.013, 0.0165, h=0.008)
    kit.grip('grip', grip, -0.017, -0.2, 0.0152, swell=0.1, along=50)
    ferrule('collar_bot', dark, -0.203, 0.016)
    spike_pommel('pommel', dark, -0.207, 0.021, 0.05)
    return {'length': L + 0.26, 'blade': L, 'name': 'Serrated Fang'}


# ------------------------------------------------------------------ Warlord's Fang
def warlord_fang():
    """Carried by the warlords of the monster races: a broad curved blade of dark steel growing
    wider toward the point, a chased gold line along it, gold prongs with a red Core Crystal, a
    gold wire grip and a gem-cut gold pommel holding a second red crystal."""
    blade_m = M.steel('WarlordBlade', '#6c727b', 0.16, fuller_dark=0)
    gilt = M.gold('Gilt', '#e2ae50', 0.22, worn=0.3)
    wire = M.wire('GoldWire', '#d9a64a', 0.3, turns=140.0)
    core = M.crystal('RedCore', '#e01a2a', 3.5)
    L, th, tt = 1.0, 0.0075, 0.003
    kit.blade('blade', blade_m, L, 0.085, taper=0.9, tip=0.2, thick=th, tip_thick=tt, bevel=0.3, single=True,
              curve=0.12, wide_tip=0.25)
    for sy in (-1, 1):
        pts = []
        for i in range(31):
            z = 0.04 + (L * 0.7 - 0.04) * i / 30
            s = z / L
            pts.append(Vector((-0.024 + 0.12 * s * s, sy * face_y(th, tt, L, z), z)))
        kit.sweep(f'chase{sy}', gilt, pts, [(0.0018, 0.0003), (-0.0018, 0.0003), (-0.0018, -0.0003), (0.0018, -0.0003)], smooth=5)
    fang_guard('prong', gilt, 0.1, rise=0.045, thick=0.009)
    kit.box('guardblock', gilt, (0.07, 0.022, 0.03), (0, 0, -0.001), bevel=0.005)
    crystal_set('gem', core, gilt, 0.0, 0.0078, ring_mat=gilt)
    ferrule('collar_top', gilt, -0.019, 0.0175, h=0.01)
    kit.grip('grip', wire, -0.023, -0.22, 0.0162, swell=0.08, around=32, along=56)
    ferrule('collar_bot', gilt, -0.224, 0.017, h=0.01)
    facet_pommel('pommel', gilt, -0.228, 0.028)
    for sy in (-1, 1):
        kit.gem(f'pomgem{sy}', core, 0.0065, 0.005, (0, sy * 0.0185, -0.228 - 0.03), facets=8, rot=(-math.pi / 2 * sy, 0, 0))
    return {'length': L + 0.3, 'blade': L, 'name': "Warlord's Fang"}


# ------------------------------------------------------------------ Nightfall (Artifact)
def nightfall():
    """Nightfall, the Star-Forged Blade: hammered from a fallen star, a night sky still turns
    inside the deep blue steel, with a line of starlight down each face; a gilded winged guard
    with a violet Core Crystal, a dark grip, and a violet crystal for a pommel."""
    blade_m = M.steel('NightSteel', '#1e1844', 0.12, fuller_dark=0.0, stars=('#d8ccff', 1.0))
    gilt = M.gold('Gilt', '#e7b558', 0.2, worn=0.2)
    dark = M.leather('NightLeather', '#16122a', 0.5)
    line = M.glowline('Starlight', '#e6dcff', 6.0)
    core = M.crystal('VioletCore', '#9a5aff', 4.0)
    L, th, tt = 1.15, 0.0072, 0.0026
    kit.blade('blade', blade_m, L, 0.07, taper=0.7, tip=0.14, thick=th, tip_thick=tt, bevel=0.32,
              fuller=(0.04, 0.8, 0.12, 0.0016), ricasso=0.03)
    for sy in (-1, 1):
        pts = [Vector((0, sy * face_y(th, tt, L, z, 0.0015), z)) for z in [0.06 + (L * 0.78 - 0.06) * i / 30 for i in range(31)]]
        kit.sweep(f'starline{sy}', line, pts, [(0.0012, 0.0002), (-0.0012, 0.0002), (-0.0012, -0.0002), (0.0012, -0.0002)], smooth=5)
    wing_guard('wing', gilt, 0.16, rise=0.045, curl=0.014)
    kit.box('guardblock', gilt, (0.076, 0.022, 0.032), (0, 0, 0.0), bevel=0.006)
    crystal_set('gem', core, gilt, 0.0, 0.0085, ring_mat=gilt)
    ferrule('collar_top', gilt, -0.02, 0.0175, h=0.01)
    kit.grip('grip', dark, -0.024, -0.245, 0.0158, swell=0.07, wraps=9, wrap_depth=0.0008, along=60)
    ferrule('collar_bot', gilt, -0.249, 0.017, h=0.01)
    kit.gem('pommelstone', core, 0.022, 0.028, (0, 0, -0.272), facets=8, rot=(math.pi, 0, 0))
    for k in range(4):
        a = k / 4 * math.tau
        kit.box(f'pclaw{k}', gilt, (0.003, 0.003, 0.018), (math.cos(a) * 0.017, math.sin(a) * 0.017, -0.262), bevel=0.0008)
    return {'length': L + 0.33, 'blade': L, 'name': 'Nightfall'}


# ------------------------------------------------------------------ Sandreaver (Artifact)
def sandreaver():
    """Sandreaver: a light curved blade of sun-gold steel with one edge, walled up with the guard
    captain who carried it; a short gold guard with a sea-green Core Crystal, a grip wrapped in
    faded red cloth, and a gold pommel."""
    blade_m = M.steel('SunGold', '#f0c868', 0.12, fuller_dark=0.25)
    gilt = M.gold('Gilt', '#e2ae50', 0.22, worn=0.3)
    cl = M.cloth('RedCloth', '#7a2a22')
    core = M.crystal('TealCore', '#20d0b8', 3.5)
    L, th, tt = 0.82, 0.0066, 0.0026
    kit.blade('blade', blade_m, L, 0.062, taper=0.9, tip=0.22, thick=th, tip_thick=tt, bevel=0.34, single=True,
              curve=0.16, fuller=(0.05, 0.62, 0.18, 0.0016))
    cross_guard('guard', gilt, 0.07, curve=0.006, height=0.0085, thick=0.0085, flare=0.5, flat=0.5)
    kit.box('guardblock', gilt, (0.06, 0.02, 0.026), (0, 0, -0.001), bevel=0.005)
    crystal_set('gem', core, gilt, 0.0, 0.007, ring_mat=gilt)
    ferrule('collar_top', gilt, -0.017, 0.016, h=0.009)
    kit.grip('grip', cl, -0.021, -0.17, 0.015, swell=0.06, wraps=6, wrap_depth=0.0014, along=44)
    ferrule('collar_bot', gilt, -0.173, 0.0155, h=0.009)
    kit.lathe('pommel', gilt, [(0, -0.177), (0.01, -0.178), (0.02, -0.19), (0.022, -0.2), (0.016, -0.21), (0, -0.214)], segments=24, ridges=(12, 0.05))
    return {'length': L + 0.22, 'blade': L, 'name': 'Sandreaver'}


DESIGNS = {
    'iron_sword': iron_sword,
    'knight_blade': knight_blade,
    'steel_sword': steel_sword,
    'tempered_sword': tempered_sword,
    'rusty_sword': rusty_sword,
    'copper_sword': copper_sword,
    'bronze_sword': bronze_sword,
    'runed_sword': runed_sword,
    'runeblade': runeblade,
    'diamond_edge': diamond_edge,
    'orichalcum_blade': orichalcum_blade,
    'dragonbone_sword': dragonbone_sword,
    'emberfang': emberfang,
    'crude_cleaver': crude_cleaver,
    'serrated_fang': serrated_fang,
    'warlord_fang': warlord_fang,
    'nightfall': nightfall,
    'sandreaver': sandreaver,
}


# the Living Legends' famous swords (famous.py) are built the same way
def _famous():
    import famous
    DESIGNS.update(famous.FAMOUS)


_famous()
