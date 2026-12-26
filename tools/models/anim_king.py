# Animations for the King of Dragons (run inside stage_c.py: `arm` is the armature object).
# Poses are written as turns about the world axes in the rest pose (Blender: X to his left,
# -Y forward, Z up). Turning about +X tips a bone's lower end backward; a leg or arm raised
# forward is a negative turn about X.
FPS = 30
S.render.fps = FPS
PB = arm.pose.bones
for pb in PB: pb.rotation_mode = 'QUATERNION'
REST = {pb.name: arm.data.bones[pb.name].matrix_local.to_3x3() for pb in PB}
AX = {'x': Vector((1, 0, 0)), 'y': Vector((0, 1, 0)), 'z': Vector((0, 0, 1))}
def clamp01(x): return max(0.0, min(1.0, x))
def ease(x): x = clamp01(x); return x * x * (3 - 2 * x)
def seg(k, a, b): return ease((k - a) / (b - a))
def apply_pose(pose, lift=0.0):
    for pb in PB:
        R = Matrix.Identity(3)
        for ax, ang in pose.get(pb.name, []):
            R = Matrix.Rotation(ang, 3, AX[ax]) @ R
        M = REST[pb.name]
        pb.rotation_quaternion = (M.inverted() @ R @ M).to_quaternion()
        pb.location = (0, 0, 0)
    PB['root'].location = (0, lift, 0)  # (the root bone points up: its Y is the world's Z)
def side(s): return 1 if s == 'L' else -1

def idle(f, n):
    ph = 2 * math.pi * f / n
    P = {'chest': [('x', 0.018 * math.sin(ph))], 'spine': [('x', 0.01 * math.sin(ph))],
         'neck2': [('x', -0.02 * math.sin(ph))],
         'head': [('z', 0.12 * math.sin(ph * 0.5 + 0.6)), ('x', 0.03 * math.sin(ph + 1.2))]}
    for i in range(7): P[f'tail{i}'] = [('z', 0.05 * math.sin(ph - i * 0.55))]
    for s in 'LR':
        P[f'wing1.{s}'] = [('y', -side(s) * 0.04 * math.sin(ph))]
        P[f'wing2.{s}'] = [('y', -side(s) * 0.03 * math.sin(ph - 0.5))]
    return P, 0.004 * math.sin(ph)

def walk(f, n):
    ph = 2 * math.pi * f / n
    P = {}
    for s in 'LR':
        p = ph if s == 'L' else ph + math.pi
        swing = -0.36 * math.sin(p)                 # thigh forward (-) and back (+)
        lift = max(0.0, math.cos(p)) ** 1.5          # knee bent while the foot comes forward
        P[f'thigh.{s}'] = [('x', swing - 0.1 * lift)]
        P[f'shin.{s}'] = [('x', 0.55 * lift)]
        P[f'foot.{s}'] = [('x', -0.35 * lift + 0.12 * max(0.0, -math.cos(p)))]
        P[f'toe.{s}'] = [('x', 0.25 * max(0.0, math.sin(p)) * (1 - lift))]
        # the sword lifted off the ground and carried before him
        P[f'upperarm.{s}'] = [('x', -0.16 + 0.03 * math.sin(p + math.pi))]
        P[f'forearm.{s}'] = [('x', -0.14)]
        P[f'hand.{s}'] = [('x', 0.26)]  # (the blade kept upright, its point off the ground)
        P[f'wing1.{s}'] = [('y', side(s) * 0.06), ('z', -side(s) * 0.05)]  # wings drawn in a little
        P[f'wing2.{s}'] = [('y', -side(s) * 0.03 * math.sin(2 * ph))]
    P['hips'] = [('z', 0.07 * math.sin(ph))]
    P['chest'] = [('z', -0.09 * math.sin(ph)), ('x', 0.05)]
    P['head'] = [('z', 0.03 * math.sin(ph)), ('x', -0.05)]
    for i in range(7): P[f'tail{i}'] = [('z', 0.09 * math.sin(ph - i * 0.6))]
    return P, -0.035 * abs(math.cos(ph)) + 0.01

def attack(f, n):
    k = f / n
    wind = seg(k, 0.0, 0.37) * (1 - seg(k, 0.37, 0.45))
    hit = seg(k, 0.35, 0.45) * (1 - seg(k, 0.65, 1.0))
    P = {}
    for s in 'LR':
        P[f'upperarm.{s}'] = [('x', -2.5 * wind - 0.75 * hit), ('z', side(s) * -0.25 * wind)]
        P[f'forearm.{s}'] = [('x', -0.9 * wind - 0.45 * hit)]
        P[f'thigh.{s}'] = [('x', -0.18 * hit)]
        P[f'shin.{s}'] = [('x', 0.3 * hit)]
        P[f'foot.{s}'] = [('x', -0.12 * hit)]
        P[f'wing1.{s}'] = [('y', -side(s) * 0.35 * wind + side(s) * 0.1 * hit)]
        P[f'wing2.{s}'] = [('y', -side(s) * 0.25 * wind)]
    P['spine'] = [('x', -0.1 * wind + 0.18 * hit)]
    P['chest'] = [('x', -0.12 * wind + 0.2 * hit)]
    P['head'] = [('x', 0.12 * wind - 0.25 * hit)]
    for i in range(7): P[f'tail{i}'] = [('z', 0.15 * hit * math.sin(i * 0.7 + 1)), ('x', -0.04 * wind)]
    return P, -0.09 * hit

def record(name, fn, frames, step=2):
    arm.animation_data_create()
    act = bpy.data.actions.new(name); arm.animation_data.action = act
    for f in list(range(0, frames, step)) + [frames]:
        pose, lift = fn(f, frames)
        apply_pose(pose, lift)
        for pb in PB:
            pb.keyframe_insert('rotation_quaternion', frame=f)
            if pb.name == 'root': pb.keyframe_insert('location', frame=f)
    tr = arm.animation_data.nla_tracks.new(); tr.name = name
    tr.strips.new(name, 0, act)
    arm.animation_data.action = None
    return act
record('Idle', idle, 120, 3)
record('Walk', walk, 36, 2)
record('Attack', attack, 30, 1)
apply_pose({}, 0.0)
