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


DESIGNS = {
    'iron_sword': iron_sword,
    'knight_blade': knight_blade,
}
