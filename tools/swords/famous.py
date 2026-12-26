"""The famous swords of the five Living Legends (public/js/data/smiths.mjs FAMOUS_WORKS): lore pieces
on display in their workshops, each its own design (ids = the works' ids). Same kit and layout as
designs.py: blade along +Z from the guard at the origin, the blade its own object named 'blade'."""
import math
from mathutils import Vector
import kit
import materials as M
from designs import (ferrule, peen, wheel_pommel, scent_pommel, cross_guard, face_y, traces, spike_pommel,
                     facet_pommel, wing_guard, fang_guard, crystal_set, leaf)


def strip(name, mat, L, th, tt, z0, z1, *, depth=0.0, w=0.0024, x=lambda s: 0.0, n=31):
    """A flat inlaid strip down the middle of both faces (metal or a glowing line)."""
    sec = [(w / 2, 0.00022), (-w / 2, 0.00022), (-w / 2, -0.00022), (w / 2, -0.00022)]
    for sy in (-1, 1):
        pts = []
        for i in range(n):
            z = z0 + (z1 - z0) * i / (n - 1)
            pts.append(Vector((x(z / L), sy * face_y(th, tt, L, z, depth), z)))
        kit.sweep(f'{name}{sy}', mat, pts, sec, smooth=5)


def gems_down(name, mat, L, th, tt, zs, r=0.0034, x=lambda s: 0.0):
    for i, z in enumerate(zs):
        for sy in (-1, 1):
            kit.gem(f'{name}{i}{sy}', mat, r, r * 0.6, (x(z / L), sy * (face_y(th, tt, L, z) + 0.0002), z), facets=8,
                    rot=(-math.pi / 2 * sy, 0, 0))


def ring_pommel(name, mat, zc, r=0.022, t=0.007):
    """An open ring for a pommel, edge on to the blade's faces."""
    pts = [Vector((math.cos(a) * r, 0, zc + math.sin(a) * r)) for a in [k / 40 * math.tau for k in range(41)]]
    return kit.sweep(name, mat, pts, kit.ellipse(t, t * 0.8, 14), closed=False, smooth=60)


# ------------------------------------------------------------------ Rasheed Emberhand
def heartwood_edge():
    """Heartwood Edge: the first Emperor's champion's sword. Bright steel with gold laid in the fuller,
    a gilded cross curving gently to the blade, a grip of pale golden wood from the Elder Tree held by
    gold bands, and a gold wheel pommel."""
    blade_m = M.steel('HeartBlade', '#d2d6dc', 0.11, fuller_dark=0.2)
    gilt = M.gold('Gilt', '#e7b558', 0.2, worn=0.15)
    wood = M.wood('Heartwood', '#b08a4a', 0.45)
    L, th, tt = 0.96, 0.0068, 0.0027
    kit.blade('blade', blade_m, L, 0.056, taper=0.76, tip=0.16, thick=th, tip_thick=tt, bevel=0.34,
              fuller=(0.035, 0.7, 0.22, 0.0021), ricasso=0.026)
    strip('goldline', gilt, L, th, tt, 0.05, 0.66, depth=0.0019, w=0.0032)
    cross_guard('guard', gilt, 0.115, curve=0.012, height=0.0078, thick=0.0068, flare=0.45, flat=0.6)
    for sx in (-1, 1):
        kit.lathe(f'end{sx}', gilt, [(0, 0.008), (0.0062, 0.006), (0.0082, 0.0), (0.0062, -0.006), (0, -0.008)], segments=18).location = (sx * 0.117, 0, 0.012)
    kit.box('plate', gilt, (0.058, 0.0185, 0.024), (0, 0, 0.001), bevel=0.004)
    ferrule('collar_top', gilt, -0.016, 0.0168, h=0.009)
    kit.grip('grip', wood, -0.02, -0.2, 0.0152, swell=0.09, along=50)
    for i, z in enumerate((-0.07, -0.13)):
        ferrule(f'band{i}', gilt, z, 0.0158, h=0.005, flare=1.06)
    ferrule('collar_bot', gilt, -0.203, 0.016, h=0.009)
    wheel_pommel('pommel', gilt, -0.23, r=0.027, t=0.012, boss=0.013)
    peen('peen', gilt, -0.257)
    return {'length': L + 0.27, 'blade': L, 'name': 'Heartwood Edge'}


def quiet_flame():
    """The Quiet Flame: folded two hundred times, dark waves running the length of it, with a thin line
    of emberglass down the middle that glows faintly; a dark guard with an ember crystal, black leather,
    a plain disc pommel."""
    blade_m = M.steel('FoldedDark', '#7c828b', 0.13, damascus=0.9, fuller_dark=0.5)
    dark = M.steel('BlackSteel', '#2c3036', 0.25, edge_shine=False, fuller_dark=0)
    hide = M.leather('BlackLeather', '#17120f', 0.5)
    ember = M.glowline('Emberglass', '#ff4a1a', 3.5)
    core = M.crystal('EmberCore', '#ff4a0a', 3.0)
    L, th, tt = 0.94, 0.0066, 0.0026
    kit.blade('blade', blade_m, L, 0.05, taper=0.8, tip=0.15, thick=th, tip_thick=tt, bevel=0.36,
              fuller=(0.04, 0.74, 0.14, 0.0018), ricasso=0.024)
    strip('ember', ember, L, th, tt, 0.05, 0.73, depth=0.0016, w=0.0016)
    cross_guard('guard', dark, 0.09, curve=0.0, height=0.0072, thick=0.0068, flare=0.15, flat=0.75)
    kit.box('plate', dark, (0.05, 0.019, 0.024), (0, 0, 0.0), bevel=0.004)
    crystal_set('gem', core, dark, 0.0, 0.0058, ring_mat=dark, prongs=False)
    ferrule('collar_top', dark, -0.016, 0.0162)
    kit.grip('grip', hide, -0.02, -0.2, 0.0148, swell=0.06, wraps=9, wrap_depth=0.0007)
    ferrule('collar_bot', dark, -0.203, 0.0155)
    wheel_pommel('pommel', dark, -0.226, r=0.023, t=0.009, boss=0.0)
    for sy in (-1, 1):
        kit.gem(f'pgem{sy}', core, 0.0045, 0.003, (0, sy * 0.0092, -0.226), facets=8, rot=(-math.pi / 2 * sy, 0, 0))
    return {'length': L + 0.26, 'blade': L, 'name': 'The Quiet Flame'}


def travellers_promise():
    """Traveller's Promise: a plain, light courier's sword that never failed her. Slim, clean steel, a
    straight bar guard, a cord grip worn smooth, a small round pommel."""
    blade_m = M.steel('PlainSteel', '#c6cbd2', 0.17, fuller_dark=0.3)
    iron = M.steel('PlainIron', '#9097a0', 0.3, brushed=False, hammer=0.3, edge_shine=False, fuller_dark=0)
    cd = M.cord('Cord', '#6a5236')
    L, th, tt = 0.82, 0.0058, 0.0024
    kit.blade('blade', blade_m, L, 0.044, taper=0.8, tip=0.15, thick=th, tip_thick=tt, bevel=0.36,
              fuller=(0.03, 0.6, 0.18, 0.0017))
    cross_guard('guard', iron, 0.075, curve=0.0, height=0.0065, thick=0.0062, flare=0.2, flat=0.7)
    ferrule('collar_top', iron, -0.013, 0.0148, h=0.007)
    kit.grip('grip', cd, -0.016, -0.15, 0.0138, swell=0.06, along=40)
    kit.lathe('pommel', iron, [(0, -0.15), (0.009, -0.151), (0.0175, -0.16), (0.019, -0.17), (0.0165, -0.18), (0.008, -0.187), (0, -0.188)], segments=28)
    return {'length': L + 0.19, 'blade': L, 'name': "Traveller's Promise"}


# ------------------------------------------------------------------ Kharzul Ashenscale
def skyreach():
    """Skyreach: a long, narrow blade for striking from a dragon's saddle; a long grip for two hands,
    swept-back bone wings for a guard, gold laid along the blade, a bone pommel."""
    blade_m = M.steel('SkySteel', '#c9d0d8', 0.12, fuller_dark=0.3)
    bone_f = M.bone('WingBone', '#ddd0b0', 0.5)
    gilt = M.gold('Gilt', '#e2ae50', 0.22)
    hide = M.leather('RiderLeather', '#3a2a1c', 0.55)
    L, th, tt = 1.2, 0.0066, 0.0026
    kit.blade('blade', blade_m, L, 0.042, taper=0.86, tip=0.12, thick=th, tip_thick=tt, bevel=0.38,
              fuller=(0.04, 0.82, 0.2, 0.0018), ricasso=0.04)
    strip('gold', gilt, L, th, tt, 0.06, 0.6, depth=0.0016, w=0.0026)
    for sx in (-1, 1):
        pts = kit.bezier((0.01 * sx, 0, 0.0), (0.06 * sx, 0, 0.004), (0.1 * sx, 0, -0.02), (0.12 * sx, 0, -0.055), 24)
        kit.sweep(f'wing{sx}', bone_f, pts, kit.ellipse(0.009, 0.0075, 14, flat=0.3),
                  scale=lambda s: (max(0.15, 1 - 0.85 * s ** 1.4), max(0.2, 1 - 0.75 * s ** 1.4)), smooth=50)
    kit.box('block', bone_f, (0.05, 0.022, 0.026), (0, 0, -0.002), bevel=0.007)
    ferrule('collar_top', gilt, -0.019, 0.0165, h=0.008)
    kit.grip('grip', hide, -0.023, -0.31, 0.0152, swell=0.05, wraps=12, wrap_depth=0.0009, along=70)
    ferrule('collar_bot', gilt, -0.313, 0.016, h=0.008)
    kit.lathe('pommel', bone_f, [(0, -0.317), (0.012, -0.318), (0.022, -0.33), (0.024, -0.345), (0.018, -0.358), (0, -0.364)], segments=24)
    return {'length': L + 0.36, 'blade': L, 'name': 'Skyreach'}


def cinderline():
    """Cinderline: the only Mythic piece Kharzul made, from a fist of orichalcum found in the ash. Straight
    red-gold blade with a glowing emberglass channel branching like heat through cooling rock; a guard of
    orichalcum flames swept up toward the blade, an ember crystal, gold wire, an orichalcum crystal pommel."""
    blade_m = M.steel('Orichalcum', '#d8743a', 0.12, fuller_dark=0.7)
    ori = M.steel('OriFitting', '#c96a34', 0.2, edge_shine=False, fuller_dark=0)
    gilt = M.gold('Gilt', '#e7b558', 0.2)
    wire = M.wire('GoldWire', '#d9a64a', 0.3)
    ember = M.glowline('Emberglass', '#ffc040', 12.0)
    core = M.crystal('EmberCore', '#ff4a0a', 4.5)
    L, th, tt = 1.02, 0.0072, 0.0028
    kit.blade('blade', blade_m, L, 0.062, taper=0.8, tip=0.14, thick=th, tip_thick=tt, bevel=0.34,
              fuller=(0.04, 0.8, 0.2, 0.0022), ricasso=0.03)
    traces('heat', ember, L, th, tt, 0.05, 0.78, 0.002, branches=12, width=0.0022, pads=False, seed=11)
    wing_guard('wing', ori, 0.12, rise=0.05, curl=0.014, thick=0.0078)
    wing_guard('inner', gilt, 0.07, rise=0.03, curl=0.008, thick=0.0055)
    kit.box('block', gilt, (0.07, 0.022, 0.03), (0, 0, 0.0), bevel=0.006)
    crystal_set('gem', core, gilt, 0.0, 0.0085, ring_mat=gilt)
    ferrule('collar_top', gilt, -0.02, 0.017, h=0.01)
    kit.grip('grip', wire, -0.024, -0.23, 0.0158, swell=0.08, around=32, along=56)
    ferrule('collar_bot', gilt, -0.234, 0.0168, h=0.01)
    kit.gem('pommelstone', core, 0.02, 0.026, (0, 0, -0.258), facets=8, rot=(math.pi, 0, 0))
    for k in range(4):
        a = k / 4 * math.tau + math.pi / 4
        kit.box(f'pclaw{k}', ori, (0.003, 0.003, 0.016), (math.cos(a) * 0.0155, math.sin(a) * 0.0155, -0.248), bevel=0.0008)
    return {'length': L + 0.31, 'blade': L, 'name': 'Cinderline'}


def rivals_answer():
    """The Rival's Answer: made in seven days to beat an axe. A heavy single-edged blade that widens to a
    clipped, cleaving point, a thick spine, a dark-bronze guard and leather grip, a heavy faceted pommel."""
    blade_m = M.steel('AnswerSteel', '#bfc5cc', 0.15, hammer=0.25, fuller_dark=0.3)
    bronze = M.steel('DarkBronze', '#8a6236', 0.3, edge_shine=False, fuller_dark=0)
    hide = M.leather('Leather', '#3a2216', 0.6)
    L, th, tt = 0.9, 0.0085, 0.0036
    kit.blade('blade', blade_m, L, 0.072, taper=1.0, tip=0.2, thick=th, tip_thick=tt, bevel=0.3, single=True,
              curve=0.03, wide_tip=0.3, fuller=(0.03, 0.45, 0.16, 0.002))
    cross_guard('guard', bronze, 0.085, curve=-0.006, height=0.009, thick=0.0085, flare=0.4, flat=0.6)
    kit.box('block', bronze, (0.06, 0.024, 0.026), (0, 0, -0.001), bevel=0.005)
    ferrule('collar_top', bronze, -0.017, 0.0175, h=0.009)
    kit.grip('grip', hide, -0.021, -0.2, 0.0162, swell=0.1, wraps=7, wrap_depth=0.001)
    ferrule('collar_bot', bronze, -0.204, 0.017, h=0.009)
    facet_pommel('pommel', bronze, -0.208, 0.029)
    return {'length': L + 0.27, 'blade': L, 'name': "The Rival's Answer"}


# ------------------------------------------------------------------ Vorga Thunderanvil
def winterwall():
    """Winterwall: a broad, heavy sword for holding a pass alone, so thick at the spine that arrows
    bounced off it. Frosted steel with a rime-crystal line, a wide block guard, a long grip, an ice
    crystal for a pommel."""
    blade_m = M.steel('FrostSteel', '#c4cdd6', 0.2, hammer=0.2, fuller_dark=0.35)
    steel = M.steel('HoldSteel', '#9aa3ad', 0.28, hammer=0.4, edge_shine=False, fuller_dark=0)
    hide = M.leather('PaleLeather', '#5a4a3c', 0.6)
    rime = M.glowline('Rime', '#9ae8ff', 9.0)
    ice = M.crystal('Ice', '#8ad8ff', 2.5)
    L, th, tt = 1.04, 0.012, 0.004
    kit.blade('blade', blade_m, L, 0.095, taper=0.85, tip=0.16, thick=th, tip_thick=tt, bevel=0.26,
              fuller=(0.04, 0.72, 0.18, 0.0026), ricasso=0.04)
    strip('rime', rime, L, th, tt, 0.06, 0.7, depth=0.0024, w=0.0024)
    kit.box('guard', steel, (0.22, 0.03, 0.026), (0, 0, -0.002), bevel=0.006)
    for sx in (-1, 1):
        kit.box(f'guardend{sx}', steel, (0.02, 0.034, 0.036), (sx * 0.112, 0, -0.002), bevel=0.006)
    crystal_set('gem', ice, steel, -0.002, 0.008, ring_mat=steel, y=0.0152)
    ferrule('collar_top', steel, -0.021, 0.0185, h=0.01)
    kit.grip('grip', hide, -0.025, -0.28, 0.0175, swell=0.06, wraps=10, wrap_depth=0.0012, along=64)
    ferrule('collar_bot', steel, -0.284, 0.0185, h=0.01)
    kit.gem('pommelstone', ice, 0.022, 0.03, (0, 0, -0.31), facets=6, rot=(math.pi, 0, 0))
    return {'length': L + 0.36, 'blade': L, 'name': 'Winterwall'}


def frostline():
    """Frostline: quenched in snow at first light, it never dulls in the cold. Slim, ice-blue steel with
    a pale blue temper and rime lines, silver quillons swept down, a white cloth grip, a rime crystal."""
    blade_m = M.steel('IceBlue', '#b6cfe2', 0.12, fuller_dark=0.3, temper=('#8ab8e8', 0.22))
    silver = M.steel('Silver', '#dde2e8', 0.18, edge_shine=False, fuller_dark=0)
    cl = M.cloth('WhiteCloth', '#d8d6d0')
    rime = M.glowline('Rime', '#a8ecff', 9.0)
    ice = M.crystal('Rime', '#7ad4ff', 3.0)
    L, th, tt = 0.98, 0.0064, 0.0025
    kit.blade('blade', blade_m, L, 0.048, taper=0.82, tip=0.15, thick=th, tip_thick=tt, bevel=0.36,
              fuller=(0.04, 0.75, 0.2, 0.0019), ricasso=0.026)
    traces('rime', rime, L, th, tt, 0.06, 0.72, 0.0017, branches=7, width=0.0013, seed=21)
    cross_guard('guard', silver, 0.1, curve=0.0, droop=0.022, height=0.007, thick=0.0066, flare=0.3, flat=0.6)
    kit.box('block', silver, (0.054, 0.019, 0.024), (0, 0, -0.001), bevel=0.004)
    crystal_set('gem', ice, silver, 0.0, 0.0066, ring_mat=silver)
    ferrule('collar_top', silver, -0.016, 0.0158)
    kit.grip('grip', cl, -0.02, -0.21, 0.0148, swell=0.06, wraps=7, wrap_depth=0.0013)
    ferrule('collar_bot', silver, -0.213, 0.0155)
    scent_pommel('pommel', silver, -0.217, 0.9)
    return {'length': L + 0.27, 'blade': L, 'name': 'Frostline'}


def small_mercy():
    """Small Mercy: the smallest sword Vorga ever forged, for a Fernling child who stayed the winter. A
    tiny, perfect sword, a hand long, with everything a great sword has: fuller, cross, wrapped grip and
    a little ring pommel."""
    blade_m = M.steel('SmallSteel', '#cdd2d9', 0.14, fuller_dark=0.3)
    steel = M.steel('SmallFitting', '#a6adb6', 0.24, edge_shine=False, fuller_dark=0)
    cl = M.cloth('RedWrap', '#8a2a24')
    L, th, tt = 0.2, 0.0034, 0.0016
    kit.blade('blade', blade_m, L, 0.022, taper=0.75, tip=0.2, thick=th, tip_thick=tt, bevel=0.36,
              fuller=(0.012, 0.6, 0.2, 0.0008))
    cross_guard('guard', steel, 0.032, curve=0.003, height=0.0036, thick=0.0034, flare=0.4, flat=0.6)
    kit.grip('grip', cl, -0.005, -0.055, 0.0068, swell=0.08, wraps=3, wrap_depth=0.0006, along=24)
    ring_pommel('pommel', steel, -0.066, r=0.0095, t=0.0026)
    return {'length': L + 0.08, 'blade': L, 'name': 'Small Mercy'}


# ------------------------------------------------------------------ Seren Quietsteel
def whisperthread():
    """Whisperthread: so thin it is hard to see edge-on, made without a single strong blow. Long, narrow
    and pale, a small disc for a guard, a dark silk grip, a small pommel."""
    blade_m = M.steel('ThinSilver', '#dfe3e8', 0.08, fuller_dark=0.15)
    silver = M.steel('Silver', '#d6dbe1', 0.16, edge_shine=False, fuller_dark=0)
    silk = M.cloth('Silk', '#1e2434', 0.5)
    L, th, tt = 1.0, 0.0034, 0.0014
    kit.blade('blade', blade_m, L, 0.032, taper=0.9, tip=0.12, thick=th, tip_thick=tt, bevel=0.42)
    d = kit.lathe('guard', silver, [(0.0, 0.003), (0.03, 0.002), (0.032, 0.0), (0.03, -0.002), (0.0, -0.003)], segments=40)
    d.location = (0, 0, -0.002)
    ferrule('collar_top', silver, -0.009, 0.013, h=0.007)
    kit.grip('grip', silk, -0.012, -0.21, 0.0128, swell=0.04, wraps=14, wrap_depth=0.0005, along=60)
    kit.lathe('pommel', silver, [(0, -0.21), (0.008, -0.211), (0.0135, -0.218), (0.0125, -0.228), (0.006, -0.234), (0, -0.235)], segments=28)
    return {'length': L + 0.24, 'blade': L, 'name': 'Whisperthread'}


def redsand_sliver():
    """Redsand Sliver: forged from iron sand washed out of the red mesas, with silver along its spine,
    for a guide of caravans. A slightly curved single edge in rust-red steel, silver fittings, a cloth grip."""
    blade_m = M.steel('RedSandSteel', '#a8786a', 0.15, fuller_dark=0.3)
    silver = M.steel('Silver', '#dde2e8', 0.18, edge_shine=False, fuller_dark=0)
    cl = M.cloth('SandCloth', '#b89a6a')
    L, th, tt = 0.86, 0.0062, 0.0025
    kit.blade('blade', blade_m, L, 0.046, taper=0.85, tip=0.18, thick=th, tip_thick=tt, bevel=0.34, single=True, curve=0.05)
    strip('spine', silver, L, th, tt, 0.03, 0.66, w=0.004, x=lambda s: -0.017 + 0.05 * s * s * 0.9)
    cross_guard('guard', silver, 0.06, curve=0.004, height=0.0066, thick=0.0068, flare=0.4, flat=0.6)
    ferrule('collar_top', silver, -0.013, 0.015, h=0.008)
    kit.grip('grip', cl, -0.017, -0.18, 0.0142, swell=0.07, wraps=8, wrap_depth=0.0011)
    ferrule('collar_bot', silver, -0.183, 0.015, h=0.008)
    kit.lathe('pommel', silver, [(0, -0.187), (0.01, -0.188), (0.017, -0.198), (0.016, -0.208), (0, -0.214)], segments=24, ridges=(10, 0.05))
    return {'length': L + 0.22, 'blade': L, 'name': 'Redsand Sliver'}


def lantern_cut():
    """The Lantern Cut: forged by lamplight in a single night. Warm steel with gold in the fuller, a gilt
    cross, and a pommel like a small lantern: an open gold cage round a glowing amber crystal."""
    blade_m = M.steel('WarmSteel', '#d4d0c8', 0.12, fuller_dark=0.25)
    gilt = M.gold('Gilt', '#e7b558', 0.2, worn=0.2)
    hide = M.leather('Leather', '#4a2c1a', 0.55)
    amber = M.crystal('Lamp', '#ffb040', 5.0)
    L, th, tt = 0.92, 0.0066, 0.0026
    kit.blade('blade', blade_m, L, 0.052, taper=0.8, tip=0.15, thick=th, tip_thick=tt, bevel=0.34,
              fuller=(0.035, 0.68, 0.2, 0.002), ricasso=0.024)
    strip('gold', gilt, L, th, tt, 0.05, 0.64, depth=0.0018, w=0.0028)
    cross_guard('guard', gilt, 0.1, curve=0.01, height=0.0074, thick=0.0066, flare=0.4, flat=0.6)
    kit.box('plate', gilt, (0.052, 0.0185, 0.022), (0, 0, 0.0), bevel=0.004)
    ferrule('collar_top', gilt, -0.016, 0.0162)
    kit.grip('grip', hide, -0.02, -0.19, 0.0148, swell=0.08, wraps=6, wrap_depth=0.0009)
    ferrule('collar_bot', gilt, -0.193, 0.0158)
    zc = -0.222
    kit.gem('lamp', amber, 0.0125, 0.02, (0, 0, zc + 0.008), facets=8, rot=(math.pi, 0, 0))
    kit.gem('lamp2', amber, 0.0125, 0.012, (0, 0, zc + 0.008), facets=8)
    for k in range(6):
        a = k / 6 * math.tau
        pts = [Vector((math.cos(a) * r, math.sin(a) * r, z)) for r, z in ((0.008, zc + 0.026), (0.0175, zc + 0.012), (0.0175, zc - 0.006), (0.008, zc - 0.02))]
        kit.sweep(f'cage{k}', gilt, pts, kit.ellipse(0.0016, 0.0016, 8), smooth=40)
    kit.lathe('cap', gilt, [(0, zc - 0.018), (0.009, zc - 0.019), (0.011, zc - 0.025), (0.006, zc - 0.03), (0, zc - 0.031)], segments=20)
    return {'length': L + 0.26, 'blade': L, 'name': 'The Lantern Cut'}


# ------------------------------------------------------------------ Nadira Sandforge
def dune_crescent():
    """Dune Crescent: the curved blade that cut Nadira's finest breastplate, forged again, only better.
    A deep crescent of bright steel with fire opals set down the spine, a gold guard, a cloth grip and a
    gold pommel with a fire opal."""
    blade_m = M.steel('DuneSteel', '#d0d4da', 0.12, fuller_dark=0.25)
    gilt = M.gold('Gilt', '#e2ae50', 0.22, worn=0.3)
    cl = M.cloth('IndigoCloth', '#2a3a6a')
    opal = M.crystal('FireOpal', '#ff7a2a', 5.0)
    L, th, tt = 0.9, 0.0066, 0.0026
    kit.blade('blade', blade_m, L, 0.058, taper=0.95, tip=0.22, thick=th, tip_thick=tt, bevel=0.34, single=True,
              curve=0.24, fuller=(0.05, 0.62, 0.16, 0.0016))
    gems_down('opal', opal, L, th, tt, (0.12, 0.24, 0.36), r=0.0034, x=lambda s: -0.019 + 0.24 * s * s * 0.95)
    cross_guard('guard', gilt, 0.07, curve=0.01, height=0.0085, thick=0.0085, flare=0.5, flat=0.5)
    kit.box('block', gilt, (0.056, 0.02, 0.026), (0, 0, -0.001), bevel=0.005)
    ferrule('collar_top', gilt, -0.017, 0.016, h=0.009)
    kit.grip('grip', cl, -0.021, -0.18, 0.015, swell=0.06, wraps=6, wrap_depth=0.0013, along=44)
    ferrule('collar_bot', gilt, -0.183, 0.0155, h=0.009)
    wheel_pommel('pommel', gilt, -0.205, r=0.02, t=0.0105, boss=0.0)
    for sy in (-1, 1):
        kit.gem(f'pgem{sy}', opal, 0.0055, 0.0035, (0, sy * 0.0105, -0.205), facets=8, rot=(-math.pi / 2 * sy, 0, 0))
    return {'length': L + 0.23, 'blade': L, 'name': 'Dune Crescent'}


def mirage():
    """Mirage: polished until it shows the sky, so in the desert sun its bearer seemed to hold nothing at
    all. A mirror-bright blade, gold fittings, a clear crystal in the guard and a gold scent pommel."""
    blade_m = M.steel('Mirror', '#e8ebef', 0.03, fuller_dark=0.0)
    gilt = M.gold('Gilt', '#e7b558', 0.16, worn=0.1)
    wire = M.wire('GoldWire', '#d9a64a', 0.28)
    clear = M.crystal('Clear', '#bfe6ff', 1.2)
    L, th, tt = 0.94, 0.0062, 0.0024
    kit.blade('blade', blade_m, L, 0.05, taper=0.82, tip=0.15, thick=th, tip_thick=tt, bevel=0.4, ricasso=0.02)
    wing_guard('wing', gilt, 0.1, rise=0.02, curl=0.009, thick=0.0058)
    kit.box('block', gilt, (0.05, 0.018, 0.024), (0, 0, 0.0), bevel=0.004)
    crystal_set('gem', clear, gilt, 0.0, 0.0062, ring_mat=gilt)
    ferrule('collar_top', gilt, -0.016, 0.0155)
    kit.grip('grip', wire, -0.02, -0.2, 0.0145, swell=0.07, around=32, along=50)
    ferrule('collar_bot', gilt, -0.203, 0.015)
    scent_pommel('pommel', gilt, -0.207, 0.92, flutes=8)
    return {'length': L + 0.27, 'blade': L, 'name': 'Mirage'}


def last_lesson():
    """The Last Lesson: an ordinary iron sword, made in front of an apprentice to show that a plain thing
    can be made perfectly. Every line true: clean iron, a straight cross, a leather grip, a round pommel."""
    blade_m = M.steel('TrueIron', '#bcc2c9', 0.14, fuller_dark=0.35)
    iron = M.steel('TrueFitting', '#8a9199', 0.24, brushed=True, edge_shine=False, fuller_dark=0)
    hide = M.leather('Leather', '#3e2616', 0.58)
    L, th, tt = 0.82, 0.0064, 0.0027
    kit.blade('blade', blade_m, L, 0.052, taper=0.76, tip=0.16, thick=th, tip_thick=tt, bevel=0.34,
              fuller=(0.03, 0.64, 0.24, 0.0021), ricasso=0.02)
    cross_guard('guard', iron, 0.095, curve=0.0, height=0.0074, thick=0.0066, flare=0.25, flat=0.7)
    ferrule('collar_top', iron, -0.015, 0.016)
    kit.grip('grip', hide, -0.019, -0.165, 0.015, swell=0.08, wraps=5, wrap_depth=0.0009)
    ferrule('collar_bot', iron, -0.168, 0.0155)
    kit.lathe('pommel', iron, [(0, -0.171), (0.012, -0.172), (0.021, -0.182), (0.023, -0.194), (0.02, -0.205), (0.01, -0.212), (0, -0.213)], segments=32)
    peen('peen', iron, -0.213)
    return {'length': L + 0.22, 'blade': L, 'name': 'The Last Lesson'}


FAMOUS = {f.__name__: f for f in (heartwood_edge, quiet_flame, travellers_promise, skyreach, cinderline, rivals_answer,
                                  winterwall, frostline, small_mercy, whisperthread, redsand_sliver, lantern_cut,
                                  dune_crescent, mirage, last_lesson)}
