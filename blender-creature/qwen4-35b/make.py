#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
make.py -- builds "Umberback", a boreal-forest digging omnivore, from an empty
file: body, armature, walk cycle, procedural surface, lighting, renders.

Run:  blender --background --python make.py [-- <options>]

Options (after --):
  --stage model|rig|anim|mat|scene|render|export|all
  --preview          small/fast renders, no video
  --fast             fewer samples
  --out DIR          output directory (default: directory of this script)
"""

import bpy, bmesh, math, os, sys, time, random, json, struct
from mathutils import Vector, Matrix, Euler, Quaternion, noise as mnoise

# ----------------------------------------------------------------------------
# argument handling
# ----------------------------------------------------------------------------
_argv = sys.argv
if '--' in _argv:
    _argv = _argv[_argv.index('--') + 1:]
ARGS = _argv
def has(flag):
    return flag in ARGS
def val(flag, default):
    if flag in ARGS:
        i = ARGS.index(flag)
        if i + 1 < len(ARGS):
            return ARGS[i + 1]
    return default

STAGE = val('--stage', 'all')
PREVIEW = has('--preview')
FAST = has('--fast') or PREVIEW
OUTDIR = val('--out', os.path.dirname(os.path.realpath(__file__)))
os.makedirs(OUTDIR, exist_ok=True)

def log(*a):
    print("[make] " + " ".join(str(x) for x in a), flush=True)

def todo(stage):
    return STAGE == 'all' or STAGE == stage

# ----------------------------------------------------------------------------
# global scene helpers
# ----------------------------------------------------------------------------
def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.fps = 30
    sc.frame_start = 1
    sc.frame_end = 300
    return sc

SCENE = None

def obj_active(o):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o

def apply_modifiers(o):
    obj_active(o)
    bpy.ops.object.mode_set(mode='OBJECT')
    for m in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)

# ----------------------------------------------------------------------------
# mesh building primitives
# ----------------------------------------------------------------------------
_TEMPLATES = {}

def ico_template(subdiv):
    if subdiv in _TEMPLATES:
        return _TEMPLATES[subdiv]
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdiv, radius=1.0)
    o = bpy.context.object
    me = o.data
    verts = [v.co.copy() for v in me.vertices]
    faces = [tuple(f.vertices) for f in me.polygons]
    bpy.data.objects.remove(o, do_unlink=True)
    _TEMPLATES[subdiv] = (verts, faces)
    return verts, faces

def blob(bm, center, radii, rot=None, subdiv=2, mat_index=0):
    """add an axis-aligned (optionally rotated) ellipsoid to bmesh"""
    verts, faces = ico_template(subdiv)
    m = Matrix.Translation(Vector(center))
    if rot is not None:
        m = m @ rot
    m = m @ Matrix.Diagonal((radii[0], radii[1], radii[2], 1.0))
    nv = [bm.verts.new(m @ v) for v in verts]
    nf = []
    for f in faces:
        try:
            nf.append(bm.faces.new([nv[i] for i in f]))
        except ValueError:
            pass
    for f in nf:
        f.material_index = mat_index
    return nf

def tube(bm, pts, rads, subdiv=2, mat_index=0, samples=None):
    """tapered tube through pts with per-point radii; ellipsoid per segment"""
    pts = [Vector(p) for p in pts]
    out = []
    for i in range(len(pts) - 1):
        a, b = pts[i], pts[i + 1]
        ra, rb = rads[i], rads[i + 1]
        d = b - a
        L = d.length
        if L < 1e-6:
            continue
        r = 0.5 * (ra + rb)
        mid = (a + b) * 0.5
        # orient local +Z along the segment
        q = d.to_track_quat('Z', 'Y')
        rr = max(ra, rb)
        m = Matrix.Translation(mid) @ q.to_matrix().to_4x4() @ \
            Matrix.Diagonal((r, r, L * 0.5 + rr * 0.85, 1.0))
        verts, faces = ico_template(subdiv)
        nv = [bm.verts.new(m @ v) for v in verts]
        for f in faces:
            try:
                nf = bm.faces.new([nv[k] for k in f])
                nf.material_index = mat_index
                out.append(nf)
            except ValueError:
                pass
    return out

# ----------------------------------------------------------------------------
# CREATURE DEFINITION
# ----------------------------------------------------------------------------
# The Umberback: a heavy, low-slung boreal forest digger.  Deep barrel chest,
# muscular shoulder hump, short powerful forelimbs with broad digging paws and
# blunt claws, lighter hind limbs for propulsion, short thick tail, broad skull
# with a short rostrum, heavy brow over small deep-set eyes, small rounded ears.
#
# +X forward, +Y left, +Z up.  Ground at z = 0.

SIDE = {'L': 1.0, 'R': -1.0}

# torso cross sections: (x, centre_z, half_width_y, half_depth_z, half_len_x)
TORSO = [
    (-0.60, 0.455, 0.095, 0.100, 0.115),
    (-0.46, 0.445, 0.150, 0.155, 0.150),
    (-0.28, 0.425, 0.172, 0.190, 0.170),
    (-0.08, 0.410, 0.183, 0.205, 0.185),
    ( 0.12, 0.415, 0.186, 0.208, 0.185),
    ( 0.30, 0.435, 0.176, 0.196, 0.170),
    ( 0.44, 0.470, 0.140, 0.150, 0.140),
    ( 0.54, 0.500, 0.112, 0.120, 0.115),
]

# extra muscle masses: (center, radii)
HUMP = [
    ((0.16, 0.0, 0.560), (0.215, 0.150, 0.120)),
    ((0.30, 0.0, 0.545), (0.170, 0.140, 0.105)),
]
SCAPULA = [
    ((0.26,  0.105, 0.505), (0.150, 0.070, 0.135)),
    ((0.26, -0.105, 0.505), (0.150, 0.070, 0.135)),
]
HAUNCH = [
    ((-0.40,  0.115, 0.470), (0.165, 0.085, 0.155)),
    ((-0.40, -0.115, 0.470), (0.165, 0.085, 0.155)),
]
BELLY_SAG = [
    ((0.02, 0.0, 0.255), (0.230, 0.150, 0.075)),
    ((-0.20, 0.0, 0.275), (0.190, 0.140, 0.070)),
]

# head
SKULL   = ((0.660, 0.0, 0.560), (0.140, 0.105, 0.115))
MUZZLE  = ((0.790, 0.0, 0.505), (0.105, 0.072, 0.072))
JAW     = ((0.760, 0.0, 0.462), (0.095, 0.062, 0.052))
CHEEK_L = ((0.655,  0.088, 0.505), (0.075, 0.052, 0.072))
CHEEK_R = ((0.655, -0.088, 0.505), (0.075, 0.052, 0.072))
BROW_L  = ((0.665,  0.072, 0.600), (0.062, 0.046, 0.038))
BROW_R  = ((0.665, -0.072, 0.600), (0.062, 0.046, 0.038))
EAR_L   = ((0.585,  0.100, 0.618), (0.048, 0.026, 0.052))
EAR_R   = ((0.585, -0.100, 0.618), (0.048, 0.026, 0.052))
NEST_L  = ((0.865,  0.026, 0.520), (0.020, 0.016, 0.016))
NEST_R  = ((0.865, -0.026, 0.520), (0.020, 0.016, 0.016))

EYE_POS = {'L': Vector((0.700,  0.090, 0.566)),
           'R': Vector((0.700, -0.090, 0.566))}
EYE_R = 0.0245
NOSE = ((0.880, 0.0, 0.505), (0.034, 0.046, 0.034))

# limbs: joint positions (x, y_base, z) and radii
# fore: shoulder -> elbow -> wrist ;  hind: hip -> stifle -> hock
FORE = {
    'joint': [(0.300, 0.150, 0.490), (0.200, 0.163, 0.290), (0.300, 0.163, 0.105)],
    'radii': [0.098, 0.072, 0.052],
    'paw':   ((0.352, 0.163, 0.058), (0.108, 0.072, 0.052)),
    'toes':  [((0.452, 0.163 + d, 0.040), 0.030) for d in (-0.048, -0.016, 0.016, 0.048)],
}
HIND = {
    'joint': [(-0.420, 0.140, 0.470), (-0.320, 0.155, 0.300), (-0.440, 0.155, 0.130)],
    'radii': [0.112, 0.078, 0.048],
    'paw':   ((-0.372, 0.155, 0.055), (0.112, 0.070, 0.050)),
    'toes':  [((-0.272, 0.155 + d, 0.038), 0.029) for d in (-0.046, -0.015, 0.015, 0.046)],
}

TAIL_PTS = [(-0.560, 0.0, 0.470), (-0.660, 0.0, 0.435),
            (-0.760, 0.0, 0.395), (-0.850, 0.0, 0.352), (-0.920, 0.0, 0.318)]
TAIL_RADS = [0.096, 0.086, 0.072, 0.054, 0.030]

NECK_PTS = [(0.470, 0.0, 0.492), (0.560, 0.0, 0.520), (0.640, 0.0, 0.545)]
NECK_RADS = [0.128, 0.112, 0.100]

# ----------------------------------------------------------------------------
# armature definition
# ----------------------------------------------------------------------------
BONES = []   # (name, head, tail, parent, connect, deform)

def build_bone_list():
    B = []
    B.append(('root', (0, 0, 0.0), (0.25, 0, 0.0), None, False, False))
    B.append(('spine.001', (-0.46, 0, 0.445), (-0.24, 0, 0.428), 'root', False, True))
    B.append(('spine.002', (-0.24, 0, 0.428), (-0.02, 0, 0.412), 'spine.001', True, True))
    B.append(('spine.003', (-0.02, 0, 0.412), ( 0.20, 0, 0.420), 'spine.002', True, True))
    B.append(('spine.004', ( 0.20, 0, 0.420), ( 0.40, 0, 0.455), 'spine.003', True, True))
    B.append(('neck.001',  ( 0.40, 0, 0.455), ( 0.545, 0, 0.512), 'spine.004', True, True))
    B.append(('neck.002',  ( 0.545, 0, 0.512), ( 0.660, 0, 0.548), 'neck.001', True, True))
    B.append(('head',      ( 0.660, 0, 0.548), ( 0.860, 0, 0.500), 'neck.002', True, True))
    B.append(('tail.001',  (-0.560, 0, 0.470), (-0.665, 0, 0.432), 'spine.001', False, True))
    B.append(('tail.002',  (-0.665, 0, 0.432), (-0.765, 0, 0.392), 'tail.001', True, True))
    B.append(('tail.003',  (-0.765, 0, 0.392), (-0.855, 0, 0.350), 'tail.002', True, True))
    B.append(('tail.004',  (-0.855, 0, 0.350), (-0.925, 0, 0.316), 'tail.003', True, True))
    for s, sy in SIDE.items():
        # forelimb
        j = FORE['joint']
        B.append(('upper_arm.' + s, (j[0][0], sy * j[0][1], j[0][2]),
                  (j[1][0], sy * j[1][1], j[1][2]), 'spine.004', False, True))
        B.append(('forearm.' + s,   (j[1][0], sy * j[1][1], j[1][2]),
                  (j[2][0], sy * j[2][1], j[2][2]), 'upper_arm.' + s, True, True))
        B.append(('foot_fore.' + s, (j[2][0], sy * j[2][1], j[2][2]),
                  (0.430, sy * j[2][1], 0.048), 'forearm.' + s, True, True))
        B.append(('toe_fore.' + s,  (0.430, sy * j[2][1], 0.048),
                  (0.505, sy * j[2][1], 0.036), 'foot_fore.' + s, True, True))
        # hind limb
        j = HIND['joint']
        B.append(('thigh.' + s, (j[0][0], sy * j[0][1], j[0][2]),
                  (j[1][0], sy * j[1][1], j[1][2]), 'spine.001', False, True))
        B.append(('shin.' + s,  (j[1][0], sy * j[1][1], j[1][2]),
                  (j[2][0], sy * j[2][1], j[2][2]), 'thigh.' + s, True, True))
        B.append(('foot_hind.' + s, (j[2][0], sy * j[2][1], j[2][2]),
                  (-0.300, sy * j[2][1], 0.046), 'shin.' + s, True, True))
        B.append(('toe_hind.' + s, (-0.300, sy * j[2][1], 0.046),
                  (-0.235, sy * j[2][1], 0.036), 'foot_hind.' + s, True, True))
    return B

# leg descriptors used by the gait: (ik_bone, foot_bone, side, kind, phase)
LEGS = [
    ('shin', 'foot_hind', 'L', 'hind', 0.00),
    ('forearm', 'foot_fore', 'L', 'fore', 0.25),
    ('shin', 'foot_hind', 'R', 'hind', 0.50),
    ('forearm', 'foot_fore', 'R', 'fore', 0.75),
]

# ----------------------------------------------------------------------------
# gait constants
# ----------------------------------------------------------------------------
FPS = 30
N_FRAMES = 300
CYCLE = 30                 # frames per walk cycle  (300/30 = 10 cycles)
DUTY = 0.66                # fraction of cycle the foot is on the ground
LIFT = 0.075               # foot lift during swing
BOB_Z = 0.013
SWAY_Y = 0.014
ROLL = 0.028

def leg_reach_info():
    """compute how far a foot can travel fore/aft while staying on the ground"""
    info = {}
    for kind, J, radii in (('fore', FORE['joint'], FORE['radii']),
                           ('hind', HIND['joint'], HIND['radii'])):
        hip = Vector((J[0][0], 0, J[0][2]))
        ankle = Vector((J[2][0], 0, J[2][2]))
        L1 = (Vector(J[1]) - Vector(J[0])).length
        L2 = (Vector(J[2]) - Vector(J[1])).length
        vspan = (ankle - hip).length
        slack = math.sqrt(max(L1 + L2 - vspan, 0) * max(L1 + L2 + vspan, 0)) \
            if (L1 + L2) > vspan else 0.0
        # proper: max horizontal offset = sqrt((L1+L2)^2 - vspan^2)
        if (L1 + L2) > vspan:
            slack = math.sqrt((L1 + L2) ** 2 - vspan ** 2)
        else:
            slack = 0.0
        info[kind] = dict(L1=L1, L2=L2, vspan=vspan, slack=slack)
    return info

REACH = leg_reach_info()
MIN_SLACK = min(REACH['fore']['slack'], REACH['hind']['slack'])
STRIDE = 2.0 * MIN_SLACK * 0.68 / DUTY
SPEED = STRIDE / (CYCLE / FPS)
log("reach fore %s hind %s -> stride %.3f m, speed %.3f m/s"
    % ({k: round(v, 3) for k, v in REACH['fore'].items()},
       {k: round(v, 3) for k, v in REACH['hind'].items()}, STRIDE, SPEED))

# neutral (mid-stance) fore/aft position of each foot, body-relative
NEUTRAL_X = {'fore': FORE['joint'][2][0], 'hind': HIND['joint'][2][0]}
NEUTRAL_Y = {'fore': FORE['joint'][2][1], 'hind': HIND['joint'][2][1]}
NEUTRAL_Z = {'fore': FORE['joint'][2][2], 'hind': HIND['joint'][2][2]}

# ----------------------------------------------------------------------------
# MODEL
# ----------------------------------------------------------------------------
def build_body():
    bm = bmesh.new()
    # torso loft
    for (x, cz, ry, rz, rx) in TORSO:
        blob(bm, (x, 0.0, cz), (rx, ry, rz), subdiv=2)
    for (c, r) in HUMP:
        blob(bm, c, r, subdiv=2)
    for (c, r) in SCAPULA:
        blob(bm, c, r, subdiv=2)
    for (c, r) in HAUNCH:
        blob(bm, c, r, subdiv=2)
    for (c, r) in BELLY_SAG:
        blob(bm, c, r, subdiv=2)
    # neck
    tube(bm, NECK_PTS, NECK_RADS, subdiv=2)
    # head
    blob(bm, SKULL[0], SKULL[1], subdiv=3)
    blob(bm, MUZZLE[0], MUZZLE[1], subdiv=2)
    blob(bm, JAW[0], JAW[1], subdiv=2)
    blob(bm, CHEEK_L[0], CHEEK_L[1], subdiv=2)
    blob(bm, CHEEK_R[0], CHEEK_R[1], subdiv=2)
    blob(bm, BROW_L[0], BROW_L[1], subdiv=2)
    blob(bm, BROW_R[0], BROW_R[1], subdiv=2)
    # ears: flattened, swept back and out
    for (c, r, s) in ((EAR_L[0], EAR_L[1], 1.0), (EAR_R[0], EAR_R[1], -1.0)):
        rot = Euler((math.radians(-18 * s), math.radians(22), math.radians(-25 * s)), 'XYZ').to_matrix().to_4x4()
        blob(bm, c, r, rot=rot, subdiv=2)
    # tail
    tube(bm, TAIL_PTS, TAIL_RADS, subdiv=2)
    # limbs
    for s, sy in SIDE.items():
        for kind, D in (('fore', FORE), ('hind', HIND)):
            J = [(p[0], sy * p[1], p[2]) for p in D['joint']]
            tube(bm, J, D['radii'], subdiv=2)
            pc = (D['paw'][0][0], sy * D['paw'][0][1], D['paw'][0][2])
            blob(bm, pc, D['paw'][1], subdiv=2)
            for (tc, tr) in D['toes']:
                blob(bm, (tc[0], sy * tc[1], tc[2]), (tr * 1.25, tr, tr * 0.85), subdiv=2)
    me = bpy.data.meshes.new("creature_body")
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new("creature_body", me)
    bpy.context.scene.collection.objects.link(ob)
    return ob

def voxel_remesh(ob, voxel=0.011):
    obj_active(ob)
    m = ob.modifiers.new("Remesh", 'REMESH')
    m.mode = 'VOXEL'
    m.voxel_size = voxel
    m.adaptivity = 0.0
    m.use_remove_disconnected = True
    m.use_smooth_shade = True
    bpy.ops.object.modifier_apply(modifier=m.name)
    log("after remesh: %d verts %d faces" % (len(ob.data.vertices), len(ob.data.polygons)))
    # relax
    m = ob.modifiers.new("Relax", 'SMOOTH')
    m.factor = 0.55
    m.iterations = 6
    bpy.ops.object.modifier_apply(modifier=m.name)
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob

def add_details(ob):
    """eyeballs, claws, nostril darkness -- joined into the body mesh"""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    n_mat = len(ob.data.materials)
    # material slots: 0 fur, 1 eye, 2 claw, 3 dark
    for i in range(4):
        ob.data.materials.append(bpy.data.materials.new("m%d" % i))
    # eyeballs
    for s in ('L', 'R'):
        p = EYE_POS[s]
        blob(bm, p, (EYE_R, EYE_R, EYE_R), subdiv=3, mat_index=1)
    # nose / nostril pad (dark leather)
    blob(bm, NOSE[0], NOSE[1], subdiv=2, mat_index=3)
    for c in (NEST_L[0], NEST_R[0]):
        blob(bm, (c[0] + 0.012, c[1], c[2] - 0.004), (0.010, 0.012, 0.010), subdiv=1, mat_index=3)
    # claws: short blunt cones on each toe
    for s, sy in SIDE.items():
        for kind, D in (('fore', FORE), ('hind', HIND)):
            for (tc, tr) in D['toes']:
                base = Vector((tc[0], sy * tc[1], tc[2]))
                dirv = Vector((1.0, 0.0, -0.25)).normalized()
                if kind == 'hind':
                    dirv = Vector((1.0, 0.0, -0.22)).normalized()
                q = dirv.to_track_quat('Z', 'Y').to_matrix().to_4x4()
                c = base + dirv * (tr * 1.5)
                m = Matrix.Translation(c) @ q @ Matrix.Diagonal((tr * 0.34, tr * 0.34, tr * 1.05, 1.0))
                verts, faces = ico_template(2)
                nv = [bm.verts.new(m @ v) for v in verts]
                for f in faces:
                    try:
                        nf = bm.faces.new([nv[k] for k in f])
                        nf.material_index = 2
                    except ValueError:
                        pass
    bm.to_mesh(ob.data)
    bm.free()
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob

# ----------------------------------------------------------------------------
# RIG
# ----------------------------------------------------------------------------
REST = {}
OFFSET = {}
ORDER = ['root', 'spine.001', 'spine.002', 'spine.003', 'spine.004',
         'neck.001', 'neck.002', 'head',
         'tail.001', 'tail.002', 'tail.003', 'tail.004']
PARENT = {}

def build_armature():
    arm = bpy.data.armatures.new("creature_rig")
    ob = bpy.data.objects.new("creature_rig", arm)
    bpy.context.scene.collection.objects.link(ob)
    obj_active(ob)
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm.edit_bones
    made = {}
    for (name, head, tail, parent, conn, deform) in build_bone_list():
        b = eb.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        b.use_deform = deform
        if parent:
            b.parent = made[parent]
            b.use_connect = conn
            PARENT[name] = parent
        made[name] = b
    bpy.ops.object.mode_set(mode='OBJECT')
    for b in ob.pose.bones:
        b.rotation_mode = 'QUATERNION'
    bpy.context.view_layer.update()
    # rest matrices and hierarchy offsets:  M = parent.M @ offset @ basis
    for n in ob.pose.bones.keys():
        REST[n] = ob.pose.bones[n].matrix.copy()
    for n in ORDER:
        if n in PARENT:
            OFFSET[n] = REST[PARENT[n]].inverted() @ REST[n]
        else:
            OFFSET[n] = REST[n].copy()
    return ob

def build_ik_targets(arm):
    tgts = {}
    col = bpy.data.collections.new("rig_controls")
    bpy.context.scene.collection.children.link(col)
    for (lower, foot, s, kind, phase) in LEGS:
        name = "ik_%s_%s" % (kind, s)
        e = bpy.data.objects.new(name, None)
        e.empty_display_type = 'SPHERE'
        e.empty_display_size = 0.05
        col.objects.link(e)
        tgts[(kind, s)] = e
        pb = arm.pose.bones[lower + '.' + s]
        ik = pb.constraints.new('IK')
        ik.target = e
        ik.chain_count = 2
        cr = arm.pose.bones[foot + '.' + s].constraints.new('COPY_ROTATION')
        cr.target = e
    return tgts

def skin(ob, arm):
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    md = None
    for m in ob.modifiers:
        if m.type == 'ARMATURE':
            md = m
    if md is None:
        md = ob.modifiers.new("Armature", 'ARMATURE')
        md.object = arm
    md.use_deform_preserve_volume = True
    log("skinned: %d vertex groups" % len(ob.vertex_groups))
    return ob

# ----------------------------------------------------------------------------
# ANIMATION
# ----------------------------------------------------------------------------
def smoothstep(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3 - 2 * x)

def foot_state(f, kind, s, phase):
    """returns (world_pos, pitch, roll) for the foot ik target at frame f"""
    t = (f - 1) / FPS
    g = t / (CYCLE / FPS)              # global cycle count
    phi = (g + phase) % 1.0
    k = math.floor(g + phase)
    sy = SIDE[s]
    nx = NEUTRAL_X[kind]
    ny = sy * NEUTRAL_Y[kind]
    nz = NEUTRAL_Z[kind]
    if phi < DUTY:
        # stance: fixed world position
        tm = (k - phase + DUTY * 0.5) * (CYCLE / FPS)
        x = SPEED * tm + nx
        y = ny
        z = nz
        pitch = 0.0
        roll = 0.0
    else:
        u = (phi - DUTY) / (1.0 - DUTY)
        tm0 = (k - phase) * (CYCLE / FPS)
        x0 = SPEED * tm0 + nx + SPEED * DUTY * 0.5 * (CYCLE / FPS)
        x1 = x0 + STRIDE
        x = x0 + (x1 - x0) * smoothstep(u)
        y = ny
        z = nz + LIFT * math.sin(math.pi * u) ** 0.85
        pitch = -0.30 * math.sin(2 * math.pi * u) * (1.0 - 0.35 * u)
        roll = 0.10 * math.sin(math.pi * u)
    return Vector((x, y, z)), pitch, roll

def rot_about(pivot, R):
    return Matrix.Translation(pivot) @ R.to_4x4() @ Matrix.Translation(-Vector(pivot))

def euler_to_mat(rx, ry, rz):
    return Euler((rx, ry, rz), 'XYZ').to_matrix()

def set_basis_key(pb, name, M, Mparent, f):
    """set the pose bone so that its armature-space matrix equals M, keyframed"""
    basis = OFFSET[name].inverted()
    if Mparent is not None:
        basis = basis @ Mparent.inverted()
    basis = basis @ M
    loc, quat, scl = basis.decompose()
    b = pb[name]
    b.location = loc
    b.rotation_quaternion = quat
    b.keyframe_insert('location', frame=f)
    b.keyframe_insert('rotation_quaternion', frame=f)

def animate(arm, tgts):
    sc = SCENE
    pb = arm.pose.bones
    BODY_PIVOT = Vector((0.0, 0.0, 0.45))
    for f in range(1, N_FRAMES + 1):
        t = (f - 1) / FPS
        g = t / (CYCLE / FPS)
        ph = g % 1.0
        M = {}
        # ---- root: travel + body roll/pitch about the centreline ----
        travel = Vector((SPEED * t, SWAY_Y * math.sin(4 * math.pi * ph),
                         BOB_Z * math.cos(4 * math.pi * ph)))
        Rb = euler_to_mat(0.010 * math.sin(4 * math.pi * ph + 1.2),
                          ROLL * math.sin(4 * math.pi * ph + 0.6), 0.0)
        M['root'] = Matrix.Translation(travel) @ rot_about(BODY_PIVOT, Rb) @ OFFSET['root']
        set_basis_key(pb, 'root', M['root'], None, f)
        Mparent = M['root']
        # ---- spine ----
        for i, nm in enumerate(('spine.001', 'spine.002', 'spine.003', 'spine.004')):
            w = i / 3.0
            flex = 0.022 * math.sin(4 * math.pi * ph + 0.8 * i) * (1.0 - 0.35 * w)
            roll = 0.016 * math.sin(4 * math.pi * ph + 0.5 + 0.6 * i)
            twist = 0.012 * math.sin(2 * math.pi * ph + 1.1 * i)
            R = euler_to_mat(flex, roll, twist)
            M0 = Mparent @ OFFSET[nm]
            h = M0.translation
            M[nm] = rot_about(h, R) @ M0
            set_basis_key(pb, nm, M[nm], Mparent, f)
            Mparent = M[nm]
        # ---- neck + head ----
        look = 0.14 * math.sin(2 * math.pi * t / 10.0) + 0.06 * math.sin(4 * math.pi * t / 10.0)
        nod = 0.055 * math.sin(4 * math.pi * ph + 2.0)
        for nm, k, extra in (('neck.001', 0.35, 0.0), ('neck.002', 0.35, 0.4), ('head', 0.30, 0.8)):
            R = euler_to_mat(-k * nod + extra * 0.02 * math.sin(4 * math.pi * ph + 2.4),
                             0.012 * math.sin(4 * math.pi * ph + 1.5),
                             k * look)
            M0 = Mparent @ OFFSET[nm]
            h = M0.translation
            M[nm] = rot_about(h, R) @ M0
            set_basis_key(pb, nm, M[nm], Mparent, f)
            Mparent = M[nm]
        # ---- tail: follow through with lag ----
        Mparent = M['spine.001']
        for i, nm in enumerate(('tail.001', 'tail.002', 'tail.003', 'tail.004')):
            lag = 0.09 + 0.10 * i
            amp = 0.06 + 0.06 * i
            sw = amp * math.sin(4 * math.pi * (ph - lag))
            lift = 0.035 * math.sin(4 * math.pi * (ph - lag * 0.6) + 0.7)
            R = euler_to_mat(lift, 0.0, sw)
            M0 = Mparent @ OFFSET[nm]
            h = M0.translation
            M[nm] = rot_about(h, R) @ M0
            set_basis_key(pb, nm, M[nm], Mparent, f)
            Mparent = M[nm]
        # ---- feet (IK targets, world space) ----
        for (lower, foot, s, kind, phase) in LEGS:
            pos, pitch, rollf = foot_state(f, kind, s, phase)
            e = tgts[(kind, s)]
            e.location = pos
            e.rotation_mode = 'XYZ'
            e.rotation_euler = (rollf, pitch, 0.0)
            e.keyframe_insert('location', frame=f)
            e.keyframe_insert('rotation_euler', frame=f)
    sc.frame_set(1)
    log("animated %d frames" % N_FRAMES)

# ----------------------------------------------------------------------------
# MATERIALS  (all procedural, no image files)
# ----------------------------------------------------------------------------
def _ramp(nt, x, y, stops):
    n = nt.nodes.new('ShaderNodeValToRGB')
    n.location = (x, y)
    el = n.color_ramp.elements
    while len(el) > 1:
        el.remove(el[0])
    el[0].position = stops[0][0]
    el[0].color = stops[0][1]
    for p, c in stops[1:]:
        e = el.new(p)
        e.color = c
    return n

def build_materials():
    mats = {}
    # ---- fur ----
    m = bpy.data.materials.new("fur")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); out.location = (900, 0)
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled'); bsdf.location = (600, 0)
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])

    attr = nt.nodes.new('ShaderNodeVertexColor'); attr.location = (-800, 200)
    attr.layer_name = "coat"
    attr2 = nt.nodes.new('ShaderNodeVertexColor'); attr2.location = (-800, -100)
    attr2.layer_name = "coat_rough"

    # fine procedural mottling on top of the painted coat
    tex = nt.nodes.new('ShaderNodeTexCoord'); tex.location = (-1000, -350)
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.location = (-800, -350)
    nz.inputs['Scale'].default_value = 26.0
    nz.inputs['Detail'].default_value = 6.0
    nz.inputs['Roughness'].default_value = 0.62
    nt.links.new(tex.outputs['Object'], nz.inputs['Vector'])
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.location = (-560, -350)
    mr.inputs['From Min'].default_value = 0.30
    mr.inputs['From Max'].default_value = 0.70
    mr.inputs['To Min'].default_value = 0.72
    mr.inputs['To Max'].default_value = 1.28
    nt.links.new(nz.outputs['Fac'], mr.inputs['Value'])

    mixc = nt.nodes.new('ShaderNodeMix'); mixc.location = (-300, 150)
    mixc.data_type = 'RGBA'
    mixc.blend_type = 'MULTIPLY'
    mixc.inputs['Factor'].default_value = 0.55
    nt.links.new(attr.outputs['Color'], mixc.inputs[6])
    nt.links.new(mr.outputs['Result'], mixc.inputs[7])
    nt.links.new(attr.outputs['Color'], bsdf.inputs['Base Color'])  # DEBUG direct

    # roughness from painted attribute + noise
    rmix = nt.nodes.new('ShaderNodeMix'); rmix.location = (-300, -120)
    rmix.data_type = 'FLOAT'
    rmix.blend_type = 'MULTIPLY'
    rmix.inputs['Factor'].default_value = 1.0
    nt.links.new(attr2.outputs['Color'], rmix.inputs[2])
    nt.links.new(mr.outputs['Result'], rmix.inputs[3])
    rclamp = nt.nodes.new('ShaderNodeClamp'); rclamp.location = (-80, -120)
    nt.links.new(rmix.outputs[0], rclamp.inputs['Value'])
    nt.links.new(rclamp.outputs['Result'], bsdf.inputs['Roughness'])

    # sheen for a coated-fur look
    bsdf.inputs['Sheen Weight'].default_value = 0.10
    bsdf.inputs['Sheen Roughness'].default_value = 0.6
    bsdf.inputs['Sheen Tint'].default_value = (0.35, 0.30, 0.26, 1.0)
    bsdf.inputs['Specular IOR Level'].default_value = 0.22

    # bump: fine skin/fur grain
    nz2 = nt.nodes.new('ShaderNodeTexNoise'); nz2.location = (-560, -600)
    nz2.inputs['Scale'].default_value = 140.0
    nz2.inputs['Detail'].default_value = 4.0
    nt.links.new(tex.outputs['Object'], nz2.inputs['Vector'])
    bump = nt.nodes.new('ShaderNodeBump'); bump.location = (300, -400)
    bump.inputs['Strength'].default_value = 0.22
    bump.inputs['Distance'].default_value = 0.006
    nt.links.new(nz2.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    mats['fur'] = m

    # ---- eye ----
    m = bpy.data.materials.new("eye")
    m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); out.location = (400, 0)
    b = nt.nodes.new('ShaderNodeBsdfPrincipled'); b.location = (150, 0)
    nt.links.new(b.outputs['BSDF'], out.inputs['Surface'])
    b.inputs['Base Color'].default_value = (0.012, 0.009, 0.007, 1)
    b.inputs['Roughness'].default_value = 0.06
    b.inputs['Coat Weight'].default_value = 1.0
    b.inputs['Coat Roughness'].default_value = 0.02
    b.inputs['Specular IOR Level'].default_value = 0.7
    mats['eye'] = m

    # ---- claw ----
    m = bpy.data.materials.new("claw")
    m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); out.location = (400, 0)
    b = nt.nodes.new('ShaderNodeBsdfPrincipled'); b.location = (150, 0)
    nt.links.new(b.outputs['BSDF'], out.inputs['Surface'])
    b.inputs['Base Color'].default_value = (0.10, 0.082, 0.062, 1)
    b.inputs['Roughness'].default_value = 0.34
    b.inputs['Coat Weight'].default_value = 0.4
    mats['claw'] = m

    # ---- dark (nose / pad / mouth) ----
    m = bpy.data.materials.new("dark")
    m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); out.location = (400, 0)
    b = nt.nodes.new('ShaderNodeBsdfPrincipled'); b.location = (150, 0)
    nt.links.new(b.outputs['BSDF'], out.inputs['Surface'])
    b.inputs['Base Color'].default_value = (0.030, 0.024, 0.021, 1)
    b.inputs['Roughness'].default_value = 0.30
    b.inputs['Specular IOR Level'].default_value = 0.55
    mats['dark'] = m

    # ---- ground ----
    m = bpy.data.materials.new("ground")
    m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); out.location = (700, 0)
    b = nt.nodes.new('ShaderNodeBsdfPrincipled'); b.location = (450, 0)
    nt.links.new(b.outputs['BSDF'], out.inputs['Surface'])
    tex = nt.nodes.new('ShaderNodeTexCoord'); tex.location = (-700, 0)
    n1 = nt.nodes.new('ShaderNodeTexNoise'); n1.location = (-500, 100)
    n1.inputs['Scale'].default_value = 3.0
    n1.inputs['Detail'].default_value = 8.0
    nt.links.new(tex.outputs['Object'], n1.inputs['Vector'])
    n2 = nt.nodes.new('ShaderNodeTexNoise'); n2.location = (-500, -150)
    n2.inputs['Scale'].default_value = 42.0
    n2.inputs['Detail'].default_value = 6.0
    nt.links.new(tex.outputs['Object'], n2.inputs['Vector'])
    r1 = _ramp(nt, -280, 100, [(0.30, (0.055, 0.042, 0.030, 1)),
                               (0.55, (0.105, 0.080, 0.055, 1)),
                               (0.80, (0.150, 0.120, 0.082, 1))])
    nt.links.new(n1.outputs['Fac'], r1.inputs['Factor'])
    mixg = nt.nodes.new('ShaderNodeMix'); mixg.location = (0, 0)
    mixg.data_type = 'RGBA'; mixg.blend_type = 'MULTIPLY'
    mixg.inputs['Factor'].default_value = 0.45
    nt.links.new(r1.outputs['Color'], mixg.inputs[6])
    nt.links.new(n2.outputs['Fac'], mixg.inputs[7])
    nt.links.new(mixg.outputs[2], b.inputs['Base Color'])
    rr = nt.nodes.new('ShaderNodeMapRange'); rr.location = (0, -250)
    rr.inputs['From Min'].default_value = 0.0
    rr.inputs['From Max'].default_value = 1.0
    rr.inputs['To Min'].default_value = 0.72
    rr.inputs['To Max'].default_value = 0.98
    nt.links.new(n2.outputs['Fac'], rr.inputs['Value'])
    nt.links.new(rr.outputs['Result'], b.inputs['Roughness'])
    bp = nt.nodes.new('ShaderNodeBump'); bp.location = (200, -450)
    bp.inputs['Strength'].default_value = 0.45
    bp.inputs['Distance'].default_value = 0.02
    nt.links.new(n2.outputs['Fac'], bp.inputs['Height'])
    nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    mats['ground'] = m

    # ---- rock ----
    m = bpy.data.materials.new("rock")
    m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); out.location = (700, 0)
    b = nt.nodes.new('ShaderNodeBsdfPrincipled'); b.location = (450, 0)
    nt.links.new(b.outputs['BSDF'], out.inputs['Surface'])
    tex = nt.nodes.new('ShaderNodeTexCoord'); tex.location = (-700, 0)
    n1 = nt.nodes.new('ShaderNodeTexNoise'); n1.location = (-500, 0)
    n1.inputs['Scale'].default_value = 6.0
    n1.inputs['Detail'].default_value = 8.0
    nt.links.new(tex.outputs['Object'], n1.inputs['Vector'])
    r1 = _ramp(nt, -280, 0, [(0.25, (0.055, 0.055, 0.058, 1)),
                             (0.60, (0.115, 0.112, 0.108, 1)),
                             (0.85, (0.170, 0.163, 0.150, 1))])
    nt.links.new(n1.outputs['Fac'], r1.inputs['Factor'])
    nt.links.new(r1.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.85
    bp = nt.nodes.new('ShaderNodeBump'); bp.location = (200, -300)
    bp.inputs['Strength'].default_value = 0.6
    bp.inputs['Distance'].default_value = 0.03
    nt.links.new(n1.outputs['Fac'], bp.inputs['Height'])
    nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    mats['rock'] = m
    return mats

def paint_coat(ob):
    """per-vertex coat colour + roughness attributes, from rest-pose positions"""
    me = ob.data
    n = len(me.vertices)
    col = me.color_attributes.new("coat", 'FLOAT_COLOR', 'POINT')
    rgh = me.color_attributes.new("coat_rough", 'FLOAT_COLOR', 'POINT')

    # spine centreline interpolation
    xs = [t[0] for t in TORSO]
    czs = [t[1] for t in TORSO]
    rzs = [t[3] for t in TORSO]

    def spine(x):
        if x <= xs[0]:
            return czs[0], rzs[0]
        if x >= xs[-1]:
            return czs[-1], rzs[-1]
        for i in range(len(xs) - 1):
            if xs[i] <= x <= xs[i + 1]:
                u = (x - xs[i]) / (xs[i + 1] - xs[i])
                return czs[i] + (czs[i + 1] - czs[i]) * u, rzs[i] + (rzs[i + 1] - rzs[i]) * u
        return czs[0], rzs[0]

    BACK = (0.028, 0.022, 0.017)      # dark umber
    BACK2 = (0.050, 0.036, 0.026)
    BELLY = (0.150, 0.115, 0.080)     # warm buff
    MUZZ = (0.230, 0.185, 0.135)      # pale cream muzzle
    MASK = (0.014, 0.011, 0.009)      # dark eye mask
    STOCK = (0.020, 0.016, 0.013)     # dark stockings
    HUMP = (0.062, 0.044, 0.030)      # rust over the shoulders

    def sstep(a, b, x):
        if b == a:
            return 0.0
        t = max(0.0, min(1.0, (x - a) / (b - a)))
        return t * t * (3 - 2 * t)

    def mix(a, b, t):
        return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))

    for i, v in enumerate(me.vertices):
        p = v.co
        x, y, z = p.x, p.y, p.z
        cz, rz = spine(x)
        dv = (z - cz) / max(rz, 1e-5)
        dv = max(-1.0, min(1.0, dv))
        # base: dark back -> buff belly
        t = sstep(-0.55, 0.35, dv)
        c = mix(BELLY, BACK, t)
        # rust saddle over the shoulder hump
        humpm = sstep(0.02, 0.20, z - 0.50) * sstep(0.42, 0.24, abs(x - 0.20))
        c = mix(c, HUMP, 0.55 * humpm)
        # dark stockings on the lower limbs
        if z < 0.30:
            lm = sstep(0.30, 0.16, z)
            c = mix(c, STOCK, 0.85 * lm)
        # face: pale muzzle and cheeks, dark mask through the eyes
        if x > 0.52:
            fm = sstep(0.52, 0.62, x)
            muzzle = sstep(0.70, 0.78, x) * sstep(0.10, 0.05, abs(y)) * sstep(0.56, 0.47, z)
            c = mix(c, MUZZ, 0.85 * muzzle * fm)
            cheek = sstep(0.055, 0.10, abs(y)) * sstep(0.60, 0.66, x) * sstep(0.44, 0.52, z)
            c = mix(c, MUZZ, 0.45 * cheek * fm)
            # dark mask band across the eyes
            band = sstep(0.055, 0.028, abs(z - 0.566)) * sstep(0.045, 0.085, abs(y)) * sstep(0.60, 0.70, x)
            c = mix(c, MASK, 0.9 * band)
        # noise mottling
        nn = mnoise.fractal(Vector((x * 7.0, y * 7.0, z * 7.0)), 1.0, 2.0, 4)
        c = tuple(max(0.0, min(1.0, c[k] * (1.0 + 0.28 * nn))) for k in range(3))
        # subtle warm/cool variation
        nn2 = mnoise.noise(Vector((x * 2.2 + 11.0, y * 2.2, z * 2.2)))
        c = mix(c, (0.10, 0.075, 0.055), 0.18 * (0.5 + 0.5 * nn2))
        col.data[i].color = (c[0], c[1], c[2], 1.0)
        # roughness: fur is fairly rough, smoother on the muzzle/limbs
        r = 0.78 - 0.16 * sstep(0.70, 0.80, x)
        r += 0.10 * (0.5 + 0.5 * nn)
        r = max(0.12, min(0.98, r))
        rgh.data[i].color = (r, r, r, 1.0)
    me.update()
    # diagnostic
    import numpy as np
    zs = [v.co.z for v in me.vertices]
    xs = [v.co.x for v in me.vertices]
    top = max(range(len(zs)), key=lambda i: zs[i] if abs(xs[i])<0.3 else -9)
    bot = min(range(len(zs)), key=lambda i: zs[i] if abs(xs[i])<0.3 else 9)
    log("top vert", tuple(round(v,3) for v in me.vertices[top].co), "color", tuple(round(c,3) for c in col.data[top].color))
    log("bot vert", tuple(round(v,3) for v in me.vertices[bot].co), "color", tuple(round(c,3) for c in col.data[bot].color))

# ----------------------------------------------------------------------------
# SCENE
# ----------------------------------------------------------------------------
def build_scene(mats):
    sc = SCENE
    # ground
    bpy.ops.mesh.primitive_plane_add(size=90, location=(2.5, 0, 0))
    g = bpy.context.object
    g.name = "ground"
    g.data.materials.append(mats['ground'])
    # scatter rocks and tufts along the walk
    random.seed(7)
    rocks = []
    for i in range(26):
        x = random.uniform(-4.0, 9.0)
        y = random.choice([-1, 1]) * random.uniform(1.1, 5.0)
        s = random.uniform(0.05, 0.22)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=s, location=(x, y, s * 0.45))
        r = bpy.context.object
        r.name = "rock_%02d" % i
        r.scale = (random.uniform(0.8, 1.5), random.uniform(0.8, 1.4), random.uniform(0.45, 0.8))
        r.rotation_euler = (random.uniform(0, 3), random.uniform(0, 3), random.uniform(0, 3))
        r.data.materials.append(mats['rock'])
        for p in r.data.polygons:
            p.use_smooth = True
        rocks.append(r)
    # grass tufts (simple cones)
    tufts = []
    for i in range(34):
        x = random.uniform(-4.0, 9.5)
        y = random.choice([-1, 1]) * random.uniform(0.9, 6.0)
        h = random.uniform(0.07, 0.22)
        bpy.ops.mesh.primitive_cone_add(vertices=5, radius1=random.uniform(0.02, 0.05),
                                        radius2=0.0, depth=h,
                                        location=(x, y, h * 0.5))
        t = bpy.context.object
        t.name = "tuft_%02d" % i
        t.rotation_euler = (random.uniform(-0.25, 0.25), random.uniform(-0.25, 0.25), random.uniform(0, 3))
        t.data.materials.append(mats['ground'])
        tufts.append(t)
    # join scatter into one object
    bpy.ops.object.select_all(action='DESELECT')
    for o in rocks + tufts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = rocks[0]
    bpy.ops.object.join()
    scatter = bpy.context.view_layer.objects.active
    scatter.name = "scatter"

    # lights
    bpy.ops.object.light_add(type='SUN', location=(6, -4, 8))
    sun = bpy.context.object
    sun.name = "key"
    sun.data.energy = 3.5
    sun.data.angle = math.radians(4.0)
    sun.data.color = (1.0, 0.94, 0.84)
    sun.rotation_euler = (math.radians(47), 0.0, math.radians(-16))

    bpy.ops.object.light_add(type='AREA', location=(-3.0, -5.0, 2.6))
    fill = bpy.context.object
    fill.name = "fill"
    fill.data.energy = 90
    fill.data.size = 5.0
    fill.data.color = (0.66, 0.76, 1.0)
    fill.rotation_euler = (math.radians(62), 0.0, math.radians(8))

    bpy.ops.object.light_add(type='AREA', location=(-4.5, 3.5, 2.6))
    rim = bpy.context.object
    rim.name = "rim"
    rim.data.energy = 240
    rim.data.size = 3.0
    rim.data.color = (1.0, 0.88, 0.70)
    rim.rotation_euler = (math.radians(65), 0.0, math.radians(150))

    # world
    w = bpy.data.worlds.new("world")
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputWorld'); out.location = (400, 0)
    bg = nt.nodes.new('ShaderNodeBackground'); bg.location = (200, 0)
    nt.links.new(bg.outputs['Background'], out.inputs['Surface'])
    sky = nt.nodes.new('ShaderNodeTexSky'); sky.location = (-100, 0)
    try:
        sky.sky_type = 'HOSEK_WILKIE'
    except Exception as e:
        log("sky type fallback", e)
    try:
        sky.sun_elevation = math.radians(30)
        sky.sun_rotation = math.radians(125)
        sky.sun_intensity = 0.4
        sky.altitude = 300
        sky.dust_density = 2.0
        sky.ozone_density = 1.0
    except Exception as e:
        log("sky props fallback", e)
    nt.links.new(sky.outputs['Color'], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = 0.30

    # cameras
    tgt = bpy.data.objects.new("cam_target", None)
    tgt.empty_display_size = 0.3
    sc.collection.objects.link(tgt)
    # lights follow the creature so the look stays consistent along the walk
    for lo in (fill, rim):
        lo.parent = tgt
        lo.matrix_parent_inverse = tgt.matrix_world.inverted()

    def make_cam(name, loc, lens):
        cd = bpy.data.cameras.new(name)
        cd.lens = lens
        c = bpy.data.objects.new(name, cd)
        sc.collection.objects.link(c)
        c.location = loc
        c.parent = tgt
        c.matrix_parent_inverse = tgt.matrix_world.inverted()
        con = c.constraints.new('TRACK_TO')
        con.target = tgt
        con.track_axis = 'TRACK_NEGATIVE_Z'
        con.up_axis = 'UP_Y'
        return c

    cam_side = make_cam("cam_side", (0.0, -6.2, 1.05), 68)
    cam_3q = make_cam("cam_3q", (4.4, -4.4, 1.05), 58)
    return dict(ground=g, scatter=scatter, cam_side=cam_side, cam_3q=cam_3q, tgt=tgt)

def animate_cameras(tgt, arm):
    sc = SCENE
    for f in range(1, N_FRAMES + 1):
        sc.frame_set(f)
        dg = bpy.context.evaluated_depsgraph_get()
        aoe = arm.evaluated_get(dg)
        p = aoe.matrix_world @ aoe.pose.bones['spine.003'].matrix
        tgt.location = (p.translation.x, p.translation.y, p.translation.z + 0.06)
        tgt.keyframe_insert('location', frame=f)
    sc.frame_set(1)

def setup_render(res_x, res_y, samples):
    sc = SCENE
    sc.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'CUDA'
    prefs.get_devices()
    for d in prefs.devices:
        d.use = (d.type == 'CUDA')
    sc.cycles.device = 'GPU'
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.02
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    sc.cycles.denoising_use_gpu = True
    sc.cycles.denoising_prefilter = 'FAST'
    sc.cycles.max_bounces = 6
    sc.cycles.diffuse_bounces = 3
    sc.cycles.glossy_bounces = 3
    sc.cycles.transmission_bounces = 4
    sc.cycles.transparent_max_bounces = 4
    sc.cycles.caustics_reflective = False
    sc.cycles.caustics_refractive = False
    sc.render.resolution_x = res_x
    sc.render.resolution_y = res_y
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = False
    sc.view_settings.view_transform = 'AgX'
    for lk in ('AgX - Punchy', 'Punchy', 'AgX - Medium High Contrast'):
        try:
            sc.view_settings.look = lk
            break
        except Exception:
            continue
    sc.view_settings.exposure = 0.55

# ----------------------------------------------------------------------------
# RENDER
# ----------------------------------------------------------------------------
def render_still(path, frame=118, res=(1600, 1200), samples=160, cam='cam_3q'):
    sc = SCENE
    setup_render(res[0], res[1], samples)
    sc.frame_set(frame)
    sc.camera = bpy.data.objects[cam]
    sc.render.filepath = path
    sc.render.image_settings.file_format = 'PNG'
    t = time.time()
    bpy.ops.render.render(write_still=True)
    log("still %s in %.1fs" % (path, time.time() - t))

def render_video(dirpath, samples=64):
    sc = SCENE
    setup_render(1280, 720, samples)
    cam_side = bpy.data.objects['cam_side']
    cam_3q = bpy.data.objects['cam_3q']
    sc.render.image_settings.file_format = 'PNG'
    t0 = time.time()
    for f in range(1, N_FRAMES + 1):
        sc.frame_set(f)
        sc.camera = cam_side if f <= N_FRAMES // 2 else cam_3q
        sc.render.filepath = os.path.join(dirpath, "f_%04d.png" % f)
        bpy.ops.render.render(write_still=True)
        if f % 30 == 0:
            log("frame %d/%d  (%.1fs)" % (f, N_FRAMES, time.time() - t0))
    log("video frames in %.1fs" % (time.time() - t0))
    import subprocess
    out = os.path.join(OUTDIR, 'walk.mp4')
    subprocess.run(['ffmpeg', '-y', '-framerate', str(FPS), '-i',
                    os.path.join(dirpath, 'f_%04d.png'),
                    '-c:v', 'libx264', '-preset', 'medium', '-crf', '20',
                    '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    log("walk.mp4 written")

# ----------------------------------------------------------------------------
# EXPORT
# ----------------------------------------------------------------------------
def bake_armature(arm):
    obj_active(arm)
    arm.animation_data_create()
    act = bpy.data.actions.new("Walk")
    arm.animation_data.action = act
    bpy.ops.object.mode_set(mode='POSE')
    for b in arm.pose.bones:
        b.select = True
    bpy.ops.nla.bake(frame_start=1, frame_end=N_FRAMES, step=1,
                     visual_keying=True, clear_constraints=True,
                     use_current_action=True, clean_curves=False,
                     only_selected=True, bake_types={'POSE'},
                     channel_types={'LOCATION', 'ROTATION', 'SCALE'})
    bpy.ops.object.mode_set(mode='OBJECT')
    log("baked armature")

def export_glb(path):
    import addon_utils
    addon_utils.enable('io_scene_gltf2', default_set=False)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB',
                              export_animations=True, export_frame_range=True,
                              export_skins=True, export_def_bones=True,
                              export_apply=False, export_yup=True,
                              export_materials='EXPORT',
                              export_image_format='AUTO',
                              export_cameras=False, export_lights=False)
    log("glb written")

# ----------------------------------------------------------------------------
# main
# ----------------------------------------------------------------------------
def main():
    global SCENE
    t_start = time.time()
    SCENE = reset_scene()
    mats = build_materials()

    # ---- model ----
    body = build_body()
    body = voxel_remesh(body, voxel=0.010)
    body = add_details(body)
    body.data.materials.clear()
    for k in ('fur', 'eye', 'claw', 'dark'):
        body.data.materials.append(mats[k])
    paint_coat(body)
    log("body: %d verts %d faces" % (len(body.data.vertices), len(body.data.polygons)))

    # ---- rig ----
    arm = build_armature()
    tgts = build_ik_targets(arm)
    skin(body, arm)

    col = bpy.data.collections.new("creature")
    SCENE.collection.children.link(col)
    for o in (body, arm):
        for c in list(o.users_collection):
            c.objects.unlink(o)
        col.objects.link(o)

    # ---- animation ----
    animate(arm, tgts)

    # ---- scene ----
    sc_obj = build_scene(mats)
    animate_cameras(sc_obj['tgt'], arm)

    log("built in %.1fs" % (time.time() - t_start))

    if not has('--no-render'):
        fr = int(val('--frame', '118'))
        if PREVIEW:
            render_still(os.path.join(OUTDIR, 'preview_side.png'), frame=fr,
                         res=(900, 600), samples=40, cam='cam_side')
            render_still(os.path.join(OUTDIR, 'preview_3q.png'), frame=fr,
                         res=(900, 600), samples=40, cam='cam_3q')
        else:
            render_still(os.path.join(OUTDIR, 'still.png'), frame=fr,
                         res=(1600, 1200), samples=160)
            vdir = os.environ.get('FRAMES', '/tmp/opencode/w/frames')
            os.makedirs(vdir, exist_ok=True)
            render_video(vdir, samples=64)

    if not has('--no-export'):
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUTDIR, 'creature.blend'))
        bake_armature(arm)
        export_glb(os.path.join(OUTDIR, 'creature.glb'))

    log("total %.1fs" % (time.time() - t_start))

main()