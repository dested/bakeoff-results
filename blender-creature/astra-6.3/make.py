"""The estuary torchnewt | Eurybranchus

An amphibious shellfish hunter. Broad forefeet uncover bivalves in the
intertidal sand. It breathes through six external gill fans in the shallows
and sculls with the long, laterally compressed tail. Under its chin and
belly the pigment gives way to countershading.

Run ./build in this directory. Only Blender's own Python libraries and
ffmpeg are required. All distances in metres, +X is forward. For extra
checks set NEWT_CHECK=1, and NEWT_BVH=1 to check the skin for crossings.
"""

import bpy, os, random, time, subprocess, tempfile
from math import sin, cos, pi, sqrt, exp
from mathutils import Vector as V, Matrix as M
import numpy as np

start = time.monotonic()


def report(*args):
    print("%6.2f" % (time.monotonic() - start), *args, flush=True)


def option(name, default=""):
    return os.getenv("NEWT_" + name, default)


folder = os.path.dirname(os.path.abspath(__file__))
os.chdir(folder)
random.seed(19)

tau = 2 * pi


def unit(v):
    return V(v).normalized()


def sat(a):
    return np.clip(a, 0.0, 1.0)


def smooth(a, b, x):
    p = sat((x - a) / (b - a))
    return p * p * (3 - 2 * p)


def mix(a, b, h):
    return a + (b - a) * h


def gauss(a):
    return np.exp(-a * a)


def smin(a, b, k):
    h = sat(0.5 + 0.5 * (b - a) / k)
    return b + (a - b) * h - k * h * (1 - h)


def tint(a, b, t):
    return mix(np.asarray(a), np.asarray(b), np.asarray(t)[..., None])


def spline(x, points):
    # Monotone piecewise cubic splines through multiple cross section measurements
    table = np.asarray(points, float)
    if table[0, 0] > table[-1, 0]:
        table = table[::-1]
    t = table[:, 0].copy()
    h = np.diff(t)
    i = np.searchsorted(t, x, side="right") - 1
    i = np.clip(i, 0, len(t) - 2)
    a = sat((x - t[i]) / h[i])
    for y in table.T[1:]:
        s = np.diff(y) / h
        m = (s[1:] + s[:-1]) / 2
        m = np.where(
            s[1:] * s[:-1] <= 0,
            0,
            np.sign(m) * np.minimum(abs(m), 2 * np.minimum(abs(s[1:]), abs(s[:-1]))),
        )
        tang = np.r_[s[0], m, s[-1]]
        yield y[i] + a * (
            h[i] * tang[i]
            + a
            * (
                3 * (y[i + 1] - y[i])
                - h[i] * (2 * tang[i] + tang[i + 1])
                + a * (2 * (y[i] - y[i + 1]) + h[i] * (tang[i] + tang[i + 1]))
            )
        )


bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.name = "Torchnewt  /  Ebb tide"
sc.render.engine = "CYCLES"
sc.render.threads_mode = "FIXED"
sc.render.threads = 8
sc.cycles.device = "GPU"
pref = bpy.context.preferences.addons["cycles"].preferences
pref.compute_device_type = "CUDA"
for d in pref.get_devices_for_type("CUDA"):
    d.use = d.type == "CUDA"
sc.cycles.samples = 8
sc.cycles.max_bounces = 4
sc.cycles.diffuse_bounces = 1
sc.cycles.glossy_bounces = 2
sc.cycles.use_denoising = True
sc.cycles.denoising_use_gpu = True
sc.render.fps = 30
sc.render.use_persistent_data = True
sc.view_settings.view_transform = "AgX"
sc.view_settings.look = "AgX - Medium High Contrast"


def collection(name):
    c = bpy.data.collections.new(name)
    sc.collection.children.link(c)
    return c


creature = collection("creature")
habitat = collection("Salt pan")
studio = collection("Light and lens")


def obj(name, data, col=creature):
    o = bpy.data.objects.new(name, data)
    col.objects.link(o)
    return o


# Surface nets of a signed field. One vertex per crossed cell, connected
# around sign-changing edges. Evaluate in slices to keep memory bounded.
def surface(field, lo, hi, step):
    axes = [np.arange(l - step, u + step, step, dtype=np.float32) for l, u in zip(lo, hi)]
    f = np.empty(tuple(map(len, axes)), np.float32)
    for i in range(0, len(axes[0]), 24):
        f[i : i + 24] = field(
            axes[0][i : i + 24, None, None], axes[1][None, :, None], axes[2][None, None, :]
        )
    # Resolve ambiguous saddles in grid faces before making dual vertices.
    for _ in range(4):
        fixed = 0
        for i in range(3):
            view = np.moveaxis(f, i, 0)
            q = view < 0
            bad = (
                (q[:, 1:, 1:] == q[:, :-1, :-1])
                & (q[:, 1:, :-1] == q[:, :-1, 1:])
                & (q[:, 1:, 1:] != q[:, 1:, :-1])
            )
            for j, u, v in zip(*np.where(bad)):
                block = view[j, u : u + 2, v : v + 2]
                a, b = np.unravel_index(abs(block).argmin(), (2, 2))
                block[a, b] = np.sign(-block[a, b]) * 0.0004
                fixed += 1
        if not fixed:
            break
    inside = f < 0
    n, m = f.shape[1:]
    stride = np.array([n * m, m, 1])
    idx = []
    loc = []
    for axis in range(3):
        a, b, c = np.roll(stride, -axis)
        grid = np.array(np.where(np.diff(inside, axis=axis))).T
        ii = grid @ stride
        quad = ii[:, None] - [0, b, b + c, c]
        idx.append(np.where(inside.ravel()[ii, None], quad, quad[:, ::-1]))
        aa, bb = f.ravel()[ii], f.ravel()[ii + a]
        pt = grid.astype(float)
        pt[:, axis] += aa / (aa - bb)
        loc.append(pt)
    unique, ids = np.unique(np.vstack(idx).ravel(), return_inverse=True)
    faces = ids.reshape(-1, 4)
    co = np.vstack(loc)
    count = np.bincount(ids)
    pts = np.stack([np.bincount(ids, np.repeat(col, 4)) / count for col in co.T], axis=1) * step + (
        np.array(lo) - step
    )
    return pts, faces


# Axial sections: distance, half breadth, lower & upper contour
sections = [
    (-1.845, 0.003, 0.405, 0.413),
    (-1.805, 0.012, 0.358, 0.428),
    (-1.68, 0.027, 0.273, 0.447),
    (-1.54, 0.038, 0.233, 0.431),
    (-1.35, 0.052, 0.219, 0.427),
    (-1.13, 0.070, 0.256, 0.447),
    (-0.94, 0.084, 0.333, 0.518),
    (-0.79, 0.104, 0.402, 0.633),
    (-0.65, 0.129, 0.414, 0.751),
    (-0.53, 0.159, 0.39, 0.804),
    (-0.408, 0.174, 0.394, 0.82),
    (-0.306, 0.164, 0.387, 0.80),
    (-0.20, 0.154, 0.372, 0.773),
    (-0.067, 0.174, 0.339, 0.776),
    (0.145, 0.201, 0.310, 0.801),
    (0.30, 0.196, 0.304, 0.836),
    (0.418, 0.168, 0.326, 0.851),
    (0.515, 0.156, 0.365, 0.823),
    (0.612, 0.152, 0.461, 0.801),
    (0.69, 0.166, 0.502, 0.811),
    (0.755, 0.197, 0.513, 0.833),
    (0.825, 0.211, 0.526, 0.837),
    (0.9, 0.199, 0.545, 0.819),
    (0.952, 0.18, 0.551, 0.786),
    (1.027, 0.15, 0.565, 0.747),
    (1.08, 0.118, 0.589, 0.738),
    (1.113, 0.071, 0.611, 0.72),
    (1.13, 0.02, 0.639, 0.692),
]
# z, centre of section, half widths (cranial, lateral)
front = [
    (0.025, 0.50, 0.025, 0.024),
    (0.066, 0.473, 0.067, 0.059),
    (0.113, 0.447, 0.05, 0.045),
    (0.154, 0.436, 0.046, 0.042),
    (0.21, 0.415, 0.062, 0.054),
    (0.273, 0.38, 0.08, 0.063),
    (0.323, 0.335, 0.081, 0.065),
    (0.363, 0.32, 0.093, 0.066),
    (0.426, 0.348, 0.114, 0.078),
    (0.521, 0.407, 0.124, 0.097),
    (0.60, 0.449, 0.114, 0.103),
    (0.69, 0.412, 0.107, 0.085),
    (0.773, 0.364, 0.093, 0.058),
    (0.818, 0.341, 0.047, 0.032),
    (0.829, 0.337, 0.009, 0.008),
]
hind = [
    (0.021, -0.472, 0.025, 0.025),
    (0.065, -0.49, 0.071, 0.057),
    (0.12, -0.516, 0.052, 0.044),
    (0.171, -0.545, 0.048, 0.042),
    (0.21, -0.557, 0.059, 0.049),
    (0.245, -0.525, 0.076, 0.051),
    (0.291, -0.454, 0.11, 0.07),
    (0.351, -0.352, 0.138, 0.083),
    (0.408, -0.306, 0.13, 0.091),
    (0.459, -0.324, 0.151, 0.097),
    (0.536, -0.392, 0.168, 0.109),
    (0.623, -0.446, 0.156, 0.117),
    (0.704, -0.459, 0.127, 0.093),
    (0.762, -0.46, 0.094, 0.069),
    (0.797, -0.461, 0.046, 0.037),
    (0.81, -0.46, 0.008, 0.007),
]


def ell(x, y, z, center, r, ang=0, tilt=0, p=2):
    u, v, w = x - center[0], y - center[1], z - center[2]
    if ang:
        u, w = u * cos(ang) + w * sin(ang), w * cos(ang) - u * sin(ang)
    if tilt:
        u, v = u * cos(tilt) + v * sin(tilt), v * cos(tilt) - u * sin(tilt)
    return (
        (np.abs(u / r[0]) ** p + np.abs(v / r[1]) ** p + np.abs(w / r[2]) ** p) ** (1 / p) - 1
    ) * min(r)


def axial(x, y, z):
    r, bot, top = spline(x, sections)
    h = (top - bot) * 0.5
    q = (z - (bot + h)) / h
    # broad skull, flat jaw, tucked keel
    p = 2 + 0.38 * smooth(0.60, 0.87, x)
    width = r * (
        1
        + q.clip(-1, 1) * (0.11 * gauss((x - 0.31) / 0.48))
        + 0.072 * gauss((q + 0.26) / 0.38) * smooth(0.68, 0.85, x)
    )
    d = ((np.abs(y / width) ** p + np.abs(q) ** p) ** (1 / p) - 1) * np.minimum(h, r)
    d = np.maximum(d, np.maximum(-1.846 - x, x - 1.132))
    if x.max() < -0.68:
        return d
    # paraspinal muscle, ribs, haunch, pectoral
    for center, rad, a, b, k in [
        ((-0.414, 0.098, 0.721), (0.213, 0.092, 0.086), 0.02, 0, 0.048),
        ((0.211, 0.092, 0.628), (0.291, 0.116, 0.168), 0.14, -0.08, 0.061),
        ((0.507, 0.066, 0.49), (0.09, 0.091, 0.147), -0.55, 0.06, 0.073),
        ((0.496, 0.104, 0.685), (0.224, 0.082, 0.119), -0.30, -0.12, 0.048),
        ((0.752, 0.135, 0.638), (0.129, 0.092, 0.099), -0.22, 0, 0.037),
        ((0.88, 0.158, 0.770), (0.118, 0.088, 0.101), -0.19, -0.12, 0.037),
        ((0.985, 0.104, 0.731), (0.125, 0.061, 0.041), -0.21, -0.25, 0.03),
        ((1.057, 0.087, 0.714), (0.063, 0.042, 0.04), -0.13, -0.23, 0.018),
    ]:
        d = smin(d, ell(x, y, z, center, rad, a, b), k)
    # sockets
    d = -smin(-d, ell(x, y, z, (0.928, 0.217, 0.772), (0.071, 0.056, 0.051), -0.14, -0.45), 0.011)
    return d


pads = [(0.5, 0.188), (-0.477, 0.185)]


def toe(j):
    return [0.144, 0.181, 0.174, 0.133][j], (j - 1.5) * 0.056


def limb(x, y, z, i):
    rows = [front, hind][i]
    cx, rx, ry = spline(z, rows)
    hy = 0.19 + 0.012 * gauss((z - 0.37) / 0.127) - 0.048 * smooth(0.53, 0.82, z)
    d = (((x - cx) ** 2 / rx**2 + (y - hy) ** 2 / ry**2) ** 0.5 - 1) * np.minimum(rx, ry)
    d = np.maximum(d, np.maximum(rows[0][0] - z, z - rows[-1][0]))
    for center, rad, a, b, k in (
        [
            ((0.353, 0.21, 0.62), (0.089, 0.066, 0.195), 0.27, 0, 0.031),
            ((0.463, 0.206, 0.534), (0.068, 0.078, 0.15), -0.45, 0, 0.026),
            ((0.416, 0.216, 0.265), (0.045, 0.041, 0.123), 0.445, 0, 0.017),
        ]
        if not i
        else [
            ((-0.502, 0.174, 0.608), (0.121, 0.101, 0.178), -0.64, 0, 0.034),
            ((-0.35, 0.217, 0.529), (0.095, 0.089, 0.181), 0.53, 0, 0.038),
            ((-0.432, 0.207, 0.348), (0.142, 0.066, 0.073), 0.66, 0, 0.026),
        ]
    ):
        d = smin(d, ell(x, y, z, center, rad, a, b), k)
    X, Y = pads[i]
    u, v = x - X, y - Y
    d = smin(d, ell(u, v, z, (0.02, 0, 0.046), (0.103, 0.085, 0.048), -0.104, 0, 2.35), 0.023)
    for j in range(4):
        a, b = toe(j)
        d = smin(
            d,
            ell(
                u, v, z, (a * 0.638, b * 0.697, 0.032), (a * 0.415, 0.024, 0.024), -0.185, b * 4.35, 2.3
            ),
            0.014,
        )
        d = smin(d, ell(u, v, z, (a - 0.013, b, 0.022), (0.034, 0.024, 0.023), -0.01, b * 4), 0.009)
    return -smin(-d, z, 0.009)


def animal(x, y, z, mask=False):
    y = abs(y)
    d = axial(x, y, z)
    amounts = []
    for i in range(2):
        if (not i and (x.max() < 0.08 or x.min() > 0.82)) or (
            i and (x.min() > -0.03 or x.max() < -0.78)
        ):
            continue
        dl = limb(x, y, z, i)
        blend = 0.021 + 0.052 * smooth(0.32, 0.65, z)
        amounts.append(sat(0.5 + 0.5 * (d - dl) / 0.182))
        d = smin(d, dl, blend)
    if mask:
        return amounts
    return d


report("Modelling")
verts, quads = surface(animal, (-1.86, -0.344, -0.02), (1.15, 0.344, 0.90), 0.006)


def relax(pts, faces, iters, strength=0.5):
    a = faces.ravel()
    b = np.roll(faces, 1, axis=1).ravel()
    n = np.bincount(a)
    for _ in range(iters):
        pts += strength * (np.stack([np.bincount(a, y[b]) / n for y in pts.T], axis=1) - pts)
    return pts


relax(verts, quads, 5)
verts[:, 2] = np.maximum(0, verts[:, 2] - 0.002 * smooth(0.04, 0.003, verts[:, 2]))
report("Skin", len(verts))


def node(mat, kind, **props):
    n = mat.node_tree.nodes.new("ShaderNode" + kind)
    for k, v in props.items():
        setattr(n, k, v)
    return n


def connect(mat, out, inn):
    mat.node_tree.links.new(out, inn)


def material(name, color, rough=0.4):
    m = bpy.data.materials.new(name)

    m.diffuse_color = (*color, 1)
    bs = m.node_tree.nodes.get("Principled BSDF")
    bs.inputs["Base Color"].default_value = m.diffuse_color
    bs.inputs["Roughness"].default_value = rough
    return m, bs


def mesh(name, pts, faces, mat, col=creature, colors=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata(pts, [], faces)
    me.update()
    me.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
    me.materials.append(mat)
    if colors is not None:
        attr = me.color_attributes.new(name="Pigment", type="FLOAT_COLOR", domain="POINT")
        attr.data.foreach_set("color", np.column_stack([colors, np.ones(len(pts))]).astype("f").ravel())
    return obj(name, me, col)


# Skeleton, with world-space targets baked back to local action curves.
period = 32
distance = 0.89
sc.frame_start = 1
sc.frame_end = period + 1
bones = {}


def bone(name, start, end, parent=None):
    bones[name] = (V(start), V(end), parent)
    return name


bone("Travel", (0, 0, 0), (0.24, 0, 0))
bone("Loin", (-0.11, 0, 0.604), (0.18, 0, 0.604), "Travel")
bone("Croup", (-0.24, 0, 0.625), (-0.51, 0, 0.631), "Loin")
bone("Chest", (0.17, 0, 0.61), (0.455, 0, 0.63), "Loin")
bone("Neck", (0.44, 0, 0.63), (0.714, 0, 0.68), "Chest")
bone("Skull", (0.714, 0, 0.68), (1.112, 0, 0.67), "Neck")
tail = [
    (-0.533, 0.605),
    (-0.678, 0.557),
    (-0.805, 0.491),
    (-0.94, 0.42),
    (-1.08, 0.368),
    (-1.22, 0.33),
    (-1.36, 0.314),
    (-1.50, 0.32),
    (-1.627, 0.342),
    (-1.75, 0.375),
    (-1.839, 0.408),
]
prev = "Croup"
caudals = []
for j, ((x, z), (u, h)) in enumerate(zip(tail, tail[1:])):
    prev = bone("Caudal.%02d" % (j + 1), (x, 0, z), (u, 0, h), prev)
    caudals.append(prev)
sides = [(-1, ".R"), (1, ".L")]
legs = {}
for s, side in sides:
    for i in range(2):
        xs, ys = pads[i]
        chain = [
            [(0.449, 0.173, 0.59), (0.326, 0.20, 0.351), (0.436, 0.19, 0.152)],
            [(-0.43, 0.16, 0.615), (-0.302, 0.195, 0.405), (-0.55, 0.19, 0.206)],
        ][i]
        joints = [V((x, y * s, z)) for x, y, z in chain + [(xs, ys, 0.062), (xs + 0.145, ys, 0.04)]]
        names = [["Humerus", "Radius", "Carpus", "foot.fore"], ["Femur", "Tibia", "Hock", "foot.hind"]][
            i
        ]
        p = ["Chest", "Croup"][i]
        for a, b, n in zip(joints, joints[1:], names):
            p = bone(n + side, a, b, p)
        legs[i, s] = (joints, [n + side for n in names])
# Orbital axes and branchial arches
Z = V((0, 0, 1))


def ocular(s):
    n = unit((0.516, s * 0.86, 0.155))
    v = unit(Z - Z.dot(n) * n)
    u = -s * v.cross(n)
    return V((0.919, s * 0.192, 0.772)), u, v, n


arches = {}
for s, side in sides:
    center, u, v, n = ocular(s)
    bone("Lid" + side, center, center + 0.046 * u, "Skull")
    bone("Gaze" + side, center, center + 0.052 * n, "Skull")
    for j, (base, control, tip) in enumerate(
        [
            ((0.805, 0.143, 0.809), (0.747, 0.211, 1.048), (0.55, 0.273, 1.113)),
            ((0.755, 0.183, 0.749), (0.64, 0.326, 0.923), (0.39, 0.344, 0.91)),
            ((0.737, 0.193, 0.678), (0.65, 0.32, 0.741), (0.448, 0.372, 0.626)),
        ]
    ):
        a, b, c = [V((i, k * s, h)) for i, k, h in (base, control, tip)]
        name = "Branchia.%d" % j + side
        mid = 0.25 * (a + 2 * b + c)
        bone(name, a, mid, "Skull")
        bone(name + ".fan", mid, c, name)
        arches[s, j] = (name, a, b, c)


def rig():
    ar = bpy.data.armatures.new("Torchnewt")
    arm = obj("Eurybranchus", ar)
    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    for n, (a, b, p) in bones.items():
        eb = ar.edit_bones.new(n)
        eb.head = a
        eb.tail = b
        if p:
            eb.parent = ar.edit_bones[p]
    bpy.ops.object.mode_set(mode="OBJECT")
    ar.display_type = "STICK"
    return arm


arm = rig()


def T(v):
    return M.Translation(V(v))


def R(axis, a):
    return M.Rotation(a, 4, axis)


def transform(c, offset, rotation):
    return T(V(c) + V(offset)) @ rotation @ T(-V(c))


def align(a, b, c, d):
    return T(c) @ (b - a).rotation_difference(d - c).to_matrix().to_4x4() @ T(-a)


def swingstep(ph, duty):
    if ph <= duty:
        return 0.0, 0.0, 0.0, 0.0
    u = (ph - duty) / (1 - duty)
    # Brief toe pivot, flexion, then extend and flatten before landing
    ang = (
        -0.414 * exp(-(((u - 0.30) / 0.223) ** 2)) + 0.131 * exp(-(((u - 0.773) / 0.164) ** 2))
    ) * min(1, u * 6, (1 - u) * 6)
    lift = 0.116 * sin(pi * u) ** 1.43 * (1.20 - 0.41 * u)
    lift = max(lift, 0.18 * max(0, -sin(ang)) + 0.015 * sin(pi * u))
    forward = u * u * (3 - 2 * u) + 0.025 * sin(pi * u) ** 2
    return forward, lift, ang, sin(pi * u) ** 2


def pose(t, watch=0, blink=0):
    # Lateral sequence, hind paw leads ipsilateral fore by 0.17 cycles.
    deforms = {"Travel": M.Identity(4)}
    wave = tau * t

    def rib(i):
        a = wave + i * tau * 0.17
        sway = 0.033 if not i else 0.029
        depth = 0.020 if not i else 0.019
        q = -cos(a - 1.97)
        b = -cos(2 * a - 1.07)
        return V((-0.008 * sin(2 * a - 0.87), sway * q, depth * b)), R("X", -0.067 * q) @ R(
            "Z", 0.071 * cos(a - 0.09)
        ) @ R("Y", (0.043 if i else -0.033) * b)

    (front_move, fr), (back_move, br) = rib(0), rib(1)
    deforms["Chest"] = transform((0.392, 0, 0.613), front_move, fr)
    deforms["Croup"] = transform((-0.43, 0, 0.619), back_move, br)
    deforms["Loin"] = transform(
        (0, 0, 0.61),
        (front_move + back_move) * 0.5 + V((0, 0, 0.008 * sin(wave * 2 - 1.2))),
        R("Z", (front_move.y - back_move.y) * 1.52)
        @ R("Y", (back_move.z - front_move.z) * 1.35)
        @ R("X", 0.045 * sin(wave - 0.46)),
    )
    c = V((0.714, 0, 0.68))
    h = V(
        (
            0.013 * cos(2 * wave - 1.5),
            -0.038 * sin(wave + 0.25),
            -0.024 * cos(2 * wave - 2.08) + 0.008 * cos(wave + 0.14) + watch * 0.032,
        )
    )
    deforms["Neck"] = transform(
        (0.586, 0, 0.656),
        0.52 * (h + front_move),
        R("Z", -0.042 * cos(wave - 0.9) - watch * 0.14)
        @ R("Y", 0.054 * cos(wave * 2 - 1.91) - 0.07 * watch),
    )
    skull = transform(
        c,
        h,
        R("Z", 0.049 * cos(wave + 0.48) - watch * 0.37)
        @ R("Y", 0.044 * cos(wave * 2 - 2.33) - 0.045 * watch)
        @ R("X", 0.029 * sin(wave - 1.09) + 0.071 * watch),
    )
    deforms["Skull"] = skull
    tip = deforms["Croup"] @ bones[caudals[0]][0]
    for j, n in enumerate(caudals):
        a, b, p = bones[n]
        f = (j + 0.5) / len(caudals)
        angle = wave - 5.15 * f
        mat = (
            R("Z", 0.37 * sin(angle + 0.87) * (0.49 + f) + 0.115 * sin(2 * angle + 0.6) * f)
            @ R("Y", 0.1 * sin(angle - 1.1) + 0.073 * cos(angle * 2 - 2.1))
            @ R("X", 0.09 * cos(angle))
        )
        deforms[n] = T(tip) @ mat @ T(-a)
        tip = deforms[n] @ b
    for (i, s), ((A, B, C, D, E), names) in legs.items():
        ph = (t + 0.17 * i + 0.5 * (s > 0)) % 1
        w = tau * ph
        duty = [0.612, 0.635][i]
        step, lift, pitch, bend = swingstep(ph, duty)
        target = D + V(((duty * 0.5 - ph + step) * distance + 0.011, s * 0.047 * bend, lift))
        foot = R("Z", s * 0.115 * bend) @ R("Y", -pitch)
        deforms[names[3]] = T(target) @ foot @ T(-D)
        # scapula slides on the rib cage
        base = deforms[["Chest", "Croup"][i]] @ A
        base.x += (0.082 if not i else 0.052) * cos(w - 0.12)
        base.z += 0.023 * bend
        base.y += s * 0.011 * bend
        angle = [0.62, 0.412][i] + 0.68 * (target.x - D.x) - (0.54 if i else 0.887) * bend
        pastern = (C - D).length
        wrist = target + V((-sin(angle) * pastern, 0, cos(angle) * pastern))
        deforms[names[2]] = align(C, D, wrist, target)
        direction = wrist - base
        dist = direction.length
        direction.normalize()
        pole = V((-1 if not i else 1, s * (0.14 + 0.25 * bend), 0))
        pole = (pole - direction * direction.dot(pole)).normalized()
        l1, l2 = (B - A).length, (C - B).length
        mid = (dist**2 + l1 * l1 - l2 * l2) / (2 * dist)
        joint = base + mid * direction + sqrt(max(0.0004, l1 * l1 - mid * mid)) * pole
        deforms[names[0]] = align(A, B, base, joint)
        deforms[names[1]] = align(B, C, joint, wrist)
    # Gaze and flexible gill tips
    for s, side in sides:
        center, u, v, n = ocular(s)
        deforms["Lid" + side] = skull @ transform(center, (0, 0, 0), R(u, -1.45 * s * blink))
        deforms["Gaze" + side] = skull @ transform(
            center, (0, 0, 0), R("Z", -0.066 * watch - 0.021 * cos(wave))
        )
        for j in range(3):
            name, a, b, c = arches[s, j]
            p = wave - 0.59 * j + 0.48 * s
            mat = (
                R("X", 0.092 * sin(p) + s * 0.058 * sin(2 * p + 0.57))
                @ R("Y", 0.067 * cos(2 * p - 0.3) + 0.071 * watch)
                @ R("Z", 0.075 * sin(p - 0.9))
            )
            deforms[name] = skull @ transform(a, (0, 0, 0), mat)
            deforms[name + ".fan"] = deforms[name] @ transform(
                0.25 * (a + 2 * b + c),
                (0, 0, 0),
                R("Y", 0.086 * sin(2 * p - 0.94)) @ R("Z", 0.091 * cos(p - 1.55)),
            )
    return deforms


def animate(movie=False):
    rest = {n: b.matrix_local.copy() for n, b in arm.data.bones.items()}
    last = {}
    for frame in range(-1, 302) if movie else range(period + 1):
        t = frame / period
        deforms = pose(t, *beats(frame)) if movie else pose(t)
        for n, (a, b, p) in bones.items():
            pb = arm.pose.bones[n]
            local = (
                rest[n].inverted()
                @ (deforms[p].inverted() if p else T((distance * t, 0, 0)))
                @ deforms[n]
                @ rest[n]
            )
            quat = local.to_quaternion()
            if n in last and quat.dot(last[n]) < 0:
                quat.negate()
            last[n] = quat
            pb.location = local.to_translation()
            pb.rotation_quaternion = quat
            for attr in ("location", "rotation_quaternion"):
                pb.keyframe_insert(data_path=attr, frame=frame + 1, group=n)
    act = arm.animation_data.action
    act.name = "Wade"
    for fc in act.layers[0].strips[0].channelbags[0].fcurves:
        for key in fc.keyframe_points:
            key.interpolation = "LINEAR"


animate()


def bind(ob, weights):
    ob.parent = arm
    mod = ob.modifiers.new("Muscle", "ARMATURE")
    mod.object = arm
    mod.use_deform_preserve_volume = True
    if type(weights) == str:
        weights = {weights: np.ones(len(ob.data.vertices))}
    for name, values in weights.items():
        group = ob.vertex_groups.new(name=name)
        ids = np.flatnonzero(values > 0.0001)
        rigid = ids[values[ids] > 0.9999]
        if rigid.size:
            group.add(rigid.tolist(), 1.0, "REPLACE")
        for j in ids[values[ids] <= 0.9999]:
            group.add([int(j)], float(values[j]), "REPLACE")


def axial_weights(x):
    w = {}
    prev = 1.0
    for name, a, b in [
        ("Skull", 0.57, 0.747),
        ("Neck", 0.416, 0.592),
        ("Chest", -0.18, 0.322),
        ("Loin", -0.44, -0.145),
        ("Croup", -0.632, -0.446),
    ] + [(n, x - 0.071, x + 0.071) for n, (x, h) in zip(caudals, tail[1:])]:
        p = smooth(a, b, x) if name != caudals[-1] else np.ones(len(x))
        w[name] = prev * p
        prev = prev * (1 - p)
    return w


x, y, z = verts.T
masks = animal(x, y, z, True)


def skin():
    w = axial_weights(x)
    for i, m in enumerate(masks):
        # Move the outer shoulder and hip with the forward reach.
        m = m * smooth(0.827, 0.569, z) * smooth(0.019, 0.142, abs(y))
        m = mix(
            m,
            (x > 0) if i == 0 else (x < 0),
            smooth(0.446, 0.292, z - 0.48 * (abs(y) - 0.152))
            * smooth(-0.787, -0.59, x)
            * smooth(0.060, 0.150, abs(y)),
        )
        m = mix(m, (x > 0) if i == 0 else (x < 0), smooth(0.298, 0.226, z) * smooth(-0.8, -0.69, x))
        m *= smooth(0.025, 0.214, x) if not i else smooth(-0.012, -0.167, x)
        for n in w:
            w[n] *= 1 - m
        for s, side in sides:
            joints, names = legs[i, s]
            u = m * (s * y > 0)
            limb_z = z + (-0.08 if i else 0.106) * (x - joints[1].x)
            for n, t in zip(
                names,
                [
                    smooth(joints[1].z - 0.082, joints[1].z + 0.088, limb_z),
                    smooth(joints[2].z - 0.055, joints[2].z + 0.061, z),
                    smooth(0.076, 0.14, z),
                    1,
                ],
            ):
                w[n] = u * t
                u = u * (1 - t)
    return w


def weights(w):
    # diffuse the seams then retain four normalized influences
    names = list(w)
    mat = np.stack(list(w.values())).astype(np.float32)
    for a in mat:
        ids = (a > 0) & (a < 1)
        if ids.any():
            a[:] = relax(a[:, None].astype(float), quads, 18, 0.68).ravel()
    # rigid contact patch
    for (i, s), (_, names_) in legs.items():
        ids = (s * y > 0) & ((x > 0) == (i == 0)) & (z < 0.074)
        mat[:, ids] = 0
        mat[names.index(names_[-1]), ids] = 1
    mat[mat < np.partition(mat, -4, axis=0)[-4]] = 0
    mat[mat < 0.001] = 0
    mat /= mat.sum(axis=0)
    return dict(zip(names, mat))


skin_weights = weights(skin())


# Low relief follows the same deformation field as the skin.
def relief():
    x, y, z = verts.T
    r, bot, top = spline(x, sections)
    t = (z - bot) / (top - bot)
    dorsal = smooth(0.67, 0.91, t) * smooth(0.814, 0.603, x)
    # dorsal furrow, twin tendons, low bosses
    change = (
        dorsal
        * (0.013 * gauss((abs(y) - 0.045) / 0.025) - 0.003 * gauss(y / 0.017))
        * smooth(-1.44, -0.63, x)
    )
    change += (
        0.012 * dorsal * gauss(y / 0.039) * np.maximum(0, np.cos(49 * x + 0.13 * np.sin(64 * x))) ** 2
    )
    z += change
    ribs = x - 0.164 * (z - 0.51) + 0.58 * (z - 0.51) ** 2
    fold = (0.5 + 0.5 * np.cos(69 * ribs)) ** 1.65
    y += np.sign(y) * (
        0.0047
        * fold
        * gauss((x + 0.026) / 0.208)
        * gauss((z - 0.527) / 0.171)
        * smooth(0.103, 0.172, abs(y))
    )
    # transverse throat folds
    z -= (
        0.0056
        * gauss((x - 0.645) / 0.129)
        * gauss(y / 0.152)
        * smooth(0.636, 0.496, z)
        * smooth(0.29, 0.39, z)
        * np.cos(109 * x - 19 * y * y)
    )


relief()


# Dermis
# Chromatophores. Use pigment values directly on the rest skin so they
# survive conversion to glTF. Shading adds the fine glandular structure.
def multicolor(name, rough, wet=0, bump=0):
    mat, bs = material(name, (0.05, 0.128, 0.115), rough)
    bs.inputs["Base Color"].default_value = (1, 1, 1, 1)
    vc = node(mat, "VertexColor", layer_name="Pigment")
    connect(mat, vc.outputs[0], bs.inputs["Base Color"])
    bs.inputs["Coat Weight"].default_value = wet
    bs.inputs["Coat Roughness"].default_value = 0.23
    if bump:
        uv = node(mat, "TexCoord")
        size = node(mat, "VectorMath", operation="MULTIPLY")
        size.inputs[1].default_value = (2.98, 0.58, 0.882)
        connect(mat, uv.outputs[0], size.inputs[0])
        p = size.outputs[0]
        tex = node(mat, "TexNoise")
        tex.inputs["Scale"].default_value = 81
        tex.inputs["Detail"].default_value = 3.8
        connect(mat, p, tex.inputs[0])
        spots = node(mat, "TexVoronoi")
        spots.inputs["Scale"].default_value = 176
        connect(mat, p, spots.inputs[0])
        soft = node(mat, "MixRGB", blend_type="SUBTRACT")
        soft.inputs[0].default_value = 0.623
        connect(mat, tex.outputs[0], soft.inputs[1])
        connect(mat, spots.outputs[0], soft.inputs[2])
        bn = node(mat, "Bump")
        bn.inputs["Distance"].default_value = 0.00433
        bn.inputs["Strength"].default_value = bump
        connect(mat, soft.outputs[0], bn.inputs["Height"])
        connect(mat, bn.outputs[0], bs.inputs["Normal"])
        mapr = node(mat, "MapRange")
        mapr.inputs["To Min"].default_value = rough - 0.16
        mapr.inputs["To Max"].default_value = rough + 0.16
        connect(mat, tex.outputs[0], mapr.inputs[0])
        connect(mat, mapr.outputs[0], bs.inputs["Roughness"])
        var = node(mat, "MixRGB", blend_type="MULTIPLY")
        var.inputs[0].default_value = 0.41
        connect(mat, vc.outputs[0], var.inputs[1])
        connect(mat, tex.outputs["Fac"], var.inputs[2])
        connect(mat, var.outputs[0], bs.inputs["Base Color"])
    return mat


def hash3(a, b, c):
    u = (a * 43841 + b * 26597 + c * 70223).astype(np.int64)
    u = ((u >> 16) ^ u) * 0x45D9F3B
    u = ((u >> 16) ^ u) * 0x45D9F3B
    return (((u >> 16) ^ u) & 65535) / 65535.0


def noise(x, y, z, f):
    a, b, c = np.floor(x * f).astype(int), np.floor(y * f).astype(int), np.floor(z * f).astype(int)
    X, Y, Z = smooth(0, 1, x * f - a), smooth(0, 1, y * f - b), smooth(0, 1, z * f - c)

    def plane(k):
        return mix(
            mix(hash3(a, b, k), hash3(a + 1, b, k), X),
            mix(hash3(a, b + 1, k), hash3(a + 1, b + 1, k), X),
            Y,
        )

    return mix(plane(c), plane(c + 1), Z)


dark = (0.006, 0.018, 0.033)
jade = (0.011, 0.175, 0.181)
chalk = (0.632, 0.665, 0.411)
saffron = (1.0, 0.451, 0.052)
gold = (1.0, 0.615, 0.104)


def colors(x, y, z):
    r, bot, top = spline(x, sections)
    a, b = abs(y), noise(x, y, z, 16)
    s = noise(x, y, z, 42)
    g = noise(x, y, z, 8)
    w = noise(x, y, z, 29)
    fine = noise(x, y, z, 111)
    P = (z - bot) / (top - bot)
    limb1 = np.maximum.reduce(masks) * smooth(-0.76, -0.563, x) * smooth(0.714, 0.5, x)
    L = smooth(0.045, 0.795, limb1)
    P = mix(P, 0.25 + 1.92 * (abs(y) - 0.092) + 0.29 * z, L)
    d = P + 0.032 * (s - 0.5) + 0.105 * (b - 0.5) + 0.17 * (g - 0.5)
    col = tint((0.019, 0.079, 0.103), jade, smooth(0.44, 0.88, d))
    col = tint(col, (0.021, 0.275, 0.216), smooth(0.2, 1, g) * smooth(0.38, 0.69, d))
    # saddle markings divide into bands on the tail
    phase = 35 * x + 6 * np.sin(7 * x + 1.7) + 11 * a + 2.6 * b + 1.5 * s + 2.1 * g
    bars = np.cos(phase) + 1.75 * (b - 0.5) + 0.55 * (s - 0.5)
    col = tint(
        col, dark, 0.81 * smooth(0.14, 0.89, bars) * smooth(0.31, 0.69, d) * smooth(0.91, 0.56, x)
    )
    ribbon = d - 0.50 - 0.055 * np.sin(15 * x) + 0.05 * (b - 0.5)
    col = tint(col, (0.003, 0.021, 0.037), smooth(0.20, 0.054, abs(ribbon)) * (1 - L * 0.6))
    col = tint(col, (0.003, 0.038, 0.061), 0.89 * smooth(0.40, 0.13, z))
    # eyespots and smaller satellite spots
    flecks = b * 0.83 + 0.26 * s + 0.16 * fine
    orange = smooth(0.83, 0.925, flecks) * smooth(0.295, 0.557, d)
    col = tint(col, (0.002, 0.013, 0.021), smooth(0.735, 0.838, flecks) * smooth(0.3, 0.6, d))
    col = tint(col, tint(saffron, gold, smooth(0.87, 1, flecks)), orange)
    col = tint(
        col, (0.13, 0.591, 0.48), smooth(0.79, 0.91, w * 0.85 + fine * 0.2) * smooth(0.22, 0.6, d)
    )
    # paired chains of yellow ocelli along the lateral line
    oc = np.ones_like(x)
    for i, c in enumerate(np.arange(-1.72, 0.62, 0.127)):
        radius = 0.032 + 0.012 * sin(34 * c)
        ds = ((x - c + 0.02 * np.sin(19 * z) + 0.023 * (w - 0.5)) / radius) ** 2 + (
            (ribbon - 0.015 - 0.035 * cos(i * 3)) / (0.107 + 0.033 * sin(5 * c))
        ) ** 2
        oc = np.minimum(oc, ds)
    col = tint(col, tint(saffron, gold, w), smooth(0.99, 0.49, oc) * (1 - 0.96 * L))
    # cream ventral surface and throat
    throat = mix(
        d, 0.36 + (z - 0.636 - 0.011 * np.cos(28 * x)) * 5.5 + 0.12 * (b - 0.5), smooth(0.53, 0.806, x)
    )
    col = tint(col, (0.224, 0.444, 0.341), smooth(0.43, 0.24, throat))
    col = tint(col, tint((0.58, 0.434, 0.212), chalk, s), smooth(0.323, 0.234, throat))
    col = tint(col, (0.007, 0.034, 0.045), 0.66 * smooth(0.25, 0.107, z))
    col = tint(col, (0.117, 0.057, 0.03), smooth(0.089, 0.025, z) * 0.79)
    col = tint(col, (0.889, 0.302, 0.06), smooth(0.041, 0.011, z) * 0.74)
    return col * (0.66 + 0.34 * fine + 0.5 * g + 0.27 * s)[:, None]


hide = multicolor("Chromatophores", 0.414, 0.18, 0.54)
body = mesh("Mantle", verts.tolist(), quads.tolist(), hide, colors=colors(x, y, z))
bind(body, skin_weights)
report("Rigged")
sc.frame_set(1)


# Details
class Detail:
    def __init__(self):
        self.v = []
        self.c = []
        self.f = []

    def loft(self, rows, colors, caps=True, flip=False):
        rows = np.array(rows)
        n, m = rows.shape[:2]
        a = len(self.v)
        col = np.asarray(colors)
        if col.ndim == 2:
            col = col[:, None, :]
        self.c.extend(np.broadcast_to(col, rows.shape).reshape(-1, 3))
        self.v.extend(rows.reshape(-1, 3).tolist())
        first = len(self.f)
        for i in range(n - 1):
            u = a + i * m
            for j in range(m):
                o = u + j
                p = u + (j + 1) % m
                self.f.append((o, p, p + m, o + m))
        if caps:
            self.f.append(tuple(range(a + m - 1, a - 1, -1)))
            self.f.append(tuple(range(a + (n - 1) * m, a + n * m)))
        if flip:
            self.f[first:] = [k[::-1] for k in self.f[first:]]

    def tube(self, path, radii, col, res=9, up=None, flat=1):
        pts = list(map(V, path))
        circles = []
        for i, p in enumerate(pts):
            t = unit(pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)])
            if i == 0:
                h = t.orthogonal().normalized() if up is None else unit(up)
            k = unit(t.cross(h))
            h = k.cross(t)
            r = radii if np.isscalar(radii) else radii[i]
            circles.append(
                [p + (cos(j * tau / res) * h + flat * sin(j * tau / res) * k) * r for j in range(res)]
            )
        self.loft(circles, col)

    def oval(self, c, u, v, n, col, nx=14, ny=9):
        rings = []
        for t in np.linspace(-1.53, 1.53, ny):
            rings.append(
                [
                    c + n * sin(t) + (u * cos(j * tau / nx) + v * sin(j * tau / nx)) * cos(t)
                    for j in range(nx)
                ]
            )
        self.loft(rings, col, flip=u.cross(v).dot(n) < 0)

    def attach(self, name, mat, weights="Skull"):
        o = mesh(name, self.v, self.f, mat, colors=np.array(self.c))
        bind(o, weights)
        return o


leather = multicolor("Lip and lid", 0.354, 0.31)
glass = multicolor("Iris under cornea", 0.123, 0.4)
jet = (0.001, 0.0013, 0.0026)
line = (0.015, 0.006, 0.008)


def eyes():
    for s, side in sides:
        c, u, v, n = ocular(s)
        shade = Detail()
        globe = Detail()
        globe.oval(c, u * 0.057, v * 0.048, n * 0.048, (0.004, 0.009, 0.009), 56, 30)
        gaze = unit(n + 0.20 * u + 0.01 * v)
        xdir = unit(u - u.dot(gaze) * gaze)
        ydir = unit(gaze.cross(xdir))
        # Amber iris with two layers of radial, split fibres and a slit pupil
        rings = []
        palette = []
        for i, f in enumerate(np.linspace(1, 0.001, 39)):
            f = float(f)
            ring = []
            pal = []
            for j in range(112):
                t = tau * j / 112
                a, b = cos(t), sin(t)
                vec = gaze * sqrt(1 - 0.56 * f * f) + 0.748 * f * (a * xdir + b * ydir)
                ring.append(c + vec * (0.04912 + 0.008 * vec.dot(u) ** 2))
                streak = (
                    0.79
                    + 0.22 * sin(55 * t + 2 * f)
                    + 0.135 * sin(17 * t + 4 * f)
                    + 0.085 * sin(44 * t - 13 * f)
                )
                rgb = np.array((0.9, 0.45, 0.039)) * streak * (1 + 0.43 * s * b * f)
                if f > 0.93:
                    rgb *= 0.044
                elif f > 0.83:
                    rgb *= 0.51
                if 0.58 < f < 0.63:
                    rgb *= 1.39
                p = (f * a / 0.313) ** 2 + (f * b / 0.68) ** 2
                if p < 1:
                    rgb = jet
                elif p < 1.3:
                    rgb *= 0.31
                pal.append(rgb)
            rings.append(ring)
            palette.append(pal)
        globe.loft(rings, palette, False)
        globe.attach("Lantern" + side, glass, "Gaze" + side)
        for top in (True, False):
            lid = Detail()
            # upper & lower lids around the polar axis of the eye
            rings = []
            lip = []
            for u0 in np.linspace(-1.55, 1.55, 41):
                angle = 0.814 - 0.069 * sin(u0) if top else -0.654 - 0.081 * sin(u0)
                arc = []
                for j in range(22):
                    q = j / 22
                    theta = mix(angle, 2.74 if top else -2.74, q)
                    radius = 0.051 + 0.008 * sin(q * pi)
                    arc.append(
                        c + 0.062 * u * sin(u0) + radius * cos(u0) * (n * cos(theta) + v * sin(theta))
                    )
                lip.append(arc[0])
                rings.append(arc)
            shade = np.array(
                [
                    tint(
                        (0.005, 0.037, 0.04),
                        (0.019, 0.162, 0.136) if top else (0.026, 0.096, 0.106),
                        min(1, j / 4),
                    )
                    for j in range(22)
                ]
            )
            lid.loft(rings, shade[None, :, :], False, flip=s * (1 if top else -1) < 0)
            lid.tube(
                lip, 0.002 + 0.0049 * np.sin(np.linspace(0, pi, 41)) ** 0.5, (0.002, 0.011, 0.017), 10
            )
            edge = V((0, 0, 0.005 if top else -0.005))
            lid.tube(
                [p + edge for p in lip],
                0.0001 + 0.0031 * np.sin(np.linspace(0, pi, 41)),
                (0.108, 0.29, 0.19) if top else (0.72, 0.486, 0.125),
                10,
            )
            lid.attach(
                ("Brow" if top else "Lower eyelid") + side, leather, "Lid" + side if top else "Skull"
            )


eyes()


def project(centers, normals):
    cp = np.array(centers)
    axes = np.array(normals)
    l = np.zeros(len(cp))
    r = l + 0.47
    for _ in range(16):
        t = 0.5 * (l + r)
        a, b, c = (cp + axes * t[:, None]).T
        outside = axial(a, abs(b), c) > 0
        l, r = np.where(outside, l, t), np.where(outside, t, r)
    return cp + axes * t[:, None]


def mouth():
    face = Detail()
    t = np.linspace(-1, 1, 101)
    ang = t * 1.774
    dirs = np.stack([np.cos(ang), np.sin(ang), t * 0], 1)

    def contour(f):
        h = 0.648 + 0.005 * t**2 + 0.010 * np.cos(6.53 * t) - 0.005 * np.cos(3.8 * t) + f
        return project(np.stack([t * 0 + 0.846, t * 0, h], 1), dirs)

    strength = 0.05 + 0.95 * (1 - abs(t) ** 10)
    face.tube(contour(-0.010) - dirs * 0.0085, 0.0106 * strength, (0.318, 0.321, 0.186), 12)
    face.tube(contour(0.008) - dirs * 0.0068, 0.009 * strength, (0.013, 0.066, 0.072), 12)
    face.tube(contour(0.0) + dirs * 0.0002, 0.0039 * strength, line, 11)
    for s in (-1, 1):
        # valved nares
        n = unit((0.56, s * 0.45, 0.79))
        u = unit((0.427, -s * 0.51, 0))
        v = n.cross(u)
        c = V(project([V((1.047, s * 0.076, 0.698))], [n])[0])
        face.oval(c + n * 0.001, u * 0.0156, v * 0.010, n * 0.0046, jet, 22, 12)
        pts = [
            c + n * 0.003 + u * 0.0165 * cos(f) + v * 0.0106 * sin(f) for f in np.linspace(0, tau, 33)
        ]
        face.tube(
            pts, [0.004 + 0.0018 * sin(j * tau / 32) for j in range(33)], (0.009, 0.072, 0.066), 10
        )
        pts = [c + u * 0.020 * cos(f) + v * 0.015 * sin(f) for f in np.linspace(0, pi, 16)]
        face.tube(pts, 0.0008 + 0.004 * np.sin(np.linspace(0, pi, 16)), (0.11, 0.302, 0.194), 9)
        for j in range(10):
            k = 50 + s * (j * 3 + 3)
            n = V(dirs[k])
            u = n.cross(Z)
            c = V(contour(0.024 + 0.002 * sin(j))[k])
            r = 0.0039 + 0.0016 * sin(0.71 * j)
            face.oval(c, n * 0.002, u * r, Z * r, (0.002, 0.009, 0.013), 9, 6)
            face.tube(
                [c + u * r * 1.21 * cos(f) + Z * r * 1.27 * sin(f) for f in np.linspace(2.9, 6.42, 14)],
                0.0018,
                (0.055, 0.183, 0.127),
                7,
            )
    face.attach("Gape and nares", leather)


mouth()
# Three muscular arches on either side support a comb of capillary-rich
# filaments. Each filament is a flattened blade bowed in the flow.
scarlet = multicolor("Gill lamellae", 0.409, 0.09)


def gills():
    for (s, j), (name, a, b, c) in arches.items():
        g = Detail()
        weights = []

        def center(t):
            t = float(t)
            return a * (1 - t) ** 2 + b * (2 * t * (1 - t)) + c * t * t

        def frame(t):
            f = unit(center(t + 0.001) - center(t - 0.001))
            h = unit(f.cross(V((0.29, s * 0.94, 0.22)))) * -s
            return f, h, f.cross(h)

        def fan(t):
            return float(smooth(0.24, 0.86, t))

        sections = np.linspace(0, 1, 31)
        gs = []
        for t in sections:
            f, h, w = frame(t)
            val = 0.029 * (1 - t) ** 0.76 + 0.001
            gs.append(
                [center(t) + (cos(i * pi / 8) * h + sin(i * pi / 8) * w * 0.72) * val for i in range(16)]
            )
            weights.extend([fan(t)] * 16)
        stem = tint(
            tint((0.014, 0.081, 0.102), (0.388, 0.020, 0.019), smooth(0.09, 0.37, sections)),
            (1, 0.328, 0.054),
            smooth(0.34, 1, sections),
        )
        g.loft(gs, stem * (0.86 + 0.14 * np.cos(136 * sections))[:, None])
        for edge in (1, -1):
            for i, t in enumerate(np.linspace(0.10, 0.984, 29)):
                t = float(t)
                f, h, w = frame(t)
                rad = 0.029 * (1 - t) ** 0.76
                factor = sin(pi * t) ** 0.7
                length = (
                    (0.048 + factor * 0.076)
                    * random.uniform(0.735, 1.234)
                    * [1.0, 0.914, 0.741][j]
                    * (1 if edge > 0 else 0.80)
                )
                p = center(t) + 0.34 * edge * rad * h
                u0 = random.uniform(0.49, 0.78)
                wobble = random.uniform(-0.22, 0.22)
                path = []
                colors = []
                sizes = []
                for q in range(9):
                    u = q / 8
                    axis = unit(
                        f * (u0 + 0.63 * u)
                        + h * edge * (1.31 - u * 0.573)
                        + w * (wobble + 0.17 * sin(t * 22 + 5 * u))
                    )
                    path.append(p + axis * length * u)
                    sizes.append(
                        (0.0039 + 0.0047 * factor) * (0.06 + (0.64 + 0.52 * sin(pi * u)) * sqrt(1 - u))
                    )
                    col = tint(
                        (0.215, 0.003, 0.019), (0.71, 0.031, 0.009), smooth(0.01, 0.52, u + 0.19 * t)
                    )
                    col = tint(col, (1.0, 0.356, 0.045), smooth(0.57, 1.16, u + 0.16 * t))
                    colors.append(col * random.uniform(0.76, 1.12))
                    weights.extend([fan(t + u * 0.17)] * 7)
                g.tube(path, sizes, colors, 7, up=h, flat=0.45)
        wt = np.array(weights)
        g.attach("Filaments " + name, scarlet, {name: 1 - wt, name + ".fan": wt})


gills()


# Slender scalloped caudal keel with a warm margin.
def keel():
    fin = Detail()

    def point(t, u):
        x = 0.16 - 1.964 * t
        r, bot, top = spline(x, sections)
        wave = (0.5 + 0.5 * np.cos(x * (52 - 4 * x) + 0.63 * sin(19 * x))) ** 0.75
        h = (0.019 + 0.022 * wave) * smooth(0.17, -0.42, x) + (
            0.07 + 0.026 * wave * (1 + 0.39 * sin(31 * x))
        ) * smooth(-0.51, -1.42, x)
        h *= smooth(-1.806, -1.53, x)
        return V((x - u * h * 0.44, 0, top - 0.03 + (0.033 + h) * u))

    rings = []
    palette = []
    for t in np.linspace(0, 1, 388):
        pts = []
        rgb = []
        for j in range(20):
            q = j * tau / 20
            u = (1 + cos(q)) * 0.5
            p = point(float(t), u)
            x = p.x
            vein = sin(536 * x + 34 * u + 0.93 * sin(116 * x))
            p.y = sin(q) * (0.020 - 0.014 * u) * (0.88 + 0.12 * vein) * (0.4 + 0.6 * sin(t * pi) ** 0.45)
            pts.append(p)
            shade = tint((0.012, 0.082, 0.093), (0.026, 0.294, 0.253), u) * (
                0.78 + 0.11 * vein + 0.17 * cos(68 * x)
            )
            shade = tint(shade, (0.006, 0.024, 0.031), smooth(0.65, 0.91, u))
            shade = tint(shade, (1.0, 0.314, 0.038), smooth(0.89, 0.987, u) * smooth(-0.49, -1.46, x))
            rgb.append(shade)
        rings.append(pts)
        palette.append(rgb)
    fin.loft(rings, palette)
    fx = np.array(fin.v)[:, 0]
    fin.attach("Caudal keel", leather, axial_weights(fx))


keel()


# Small gland clusters around the orbital and tympanic ridges
def glands():
    clusters = Detail()
    for s, side in sides:
        spots = []
        for i in range(16):
            t = i / 15
            phi = 2.43 * t - 0.176
            c, u, v, n = ocular(s)
            pt = c - 0.041 * n + 0.081 * cos(phi) * u + 0.063 * sin(phi) * v
            spots.append(
                (
                    pt,
                    n + v * 0.84 * sin(phi),
                    (0.006 + 0.006 * sin(pi * t)) * random.uniform(0.73, 1.1),
                    i % 5 == 0,
                )
            )
        for j in range(2):
            for i in range(10):
                t = i / 9
                X = 0.788 + t * 0.216
                spots.append(
                    (
                        V((X, s * (0.046 + j * 0.036), 0.697)),
                        V((0.25, s * 0.15, 1)),
                        (0.005 + 0.0052 * sin(pi * t)) * random.uniform(0.67, 1),
                        i % 4 == 1,
                    )
                )
        for i in range(13):
            t = i / 12
            spots.append(
                (
                    V((0.805 + 0.172 * t, s * 0.124, 0.695 + 0.034 * t + 0.014 * sin(t * pi))),
                    V((0.42, s, 0.02)),
                    random.uniform(0.004, 0.0084),
                    i % 4 == 0,
                )
            )
        normals = [unit(n) for _, n, r, k in spots]
        pts = project([c for c, n, r, k in spots], normals)
        for (_, _, r, k), n, p in zip(spots, normals, pts):
            c = V(p)
            up = unit(n.cross(V((1, 0, 0))))
            col = tint(
                (0.007, 0.073, 0.077),
                (0.073, 0.36, 0.264) if not k else (0.99, 0.53, 0.079),
                np.linspace(0, 1, 7) ** 1.6,
            )
            clusters.oval(
                c - n * r * 0.246, n.cross(up) * r * 0.95, up * r * 0.815, n * r * 0.49, col, 10, 7
            )
    clusters.attach("Supraorbital glands", leather)


glands()


def spades():
    # Short, worn keratin scoops on the digging pair
    for s, side in sides:
        d = Detail()
        for j in range(4):
            a, b = toe(j)
            root = V((pads[0][0] + a - 0.014, s * (pads[0][1] + b), 0.021))
            t = unit((1, s * b * 3.8, 0))
            u = Z.cross(t)
            rows = []
            cols = []
            for i in range(11):
                q = i / 10
                h = 0.0125 + 0.0063 * sin(pi * q) - 0.026 * q * q
                w = 0.0179 * (1 - 0.711 * q * q)
                r = 0.0119 * (1 - q**2) + 0.0012
                c = root + t * (q * 0.051) + Z * h
                rows.append(
                    [c + u * cos(k * tau / 12) * w + Z * sin(k * tau / 12) * r for k in range(12)]
                )
                cols.append(tint((0.031, 0.016, 0.012), (0.293, 0.173, 0.096), q**2))
            d.loft(rows, cols)
        d.attach("Spades" + side, leather, "foot.fore" + side)


spades()


def diagnostic():
    from mathutils.bvhtree import BVHTree

    dep = bpy.context.evaluated_depsgraph_get()
    edges = np.sort(np.stack([quads.ravel(), np.roll(quads, 1, axis=1).ravel()], axis=-1), 1)
    incidence = np.unique(edges[:, 0] * len(verts) + edges[:, 1], return_counts=True)[1]
    report(
        "Edges",
        np.unique(incidence, return_counts=True),
        "Euler characteristic",
        len(verts) - len(incidence) + len(quads),
    )
    worst = 0
    last = {}

    def area(co):
        e0 = co[quads[:, 2]] - co[quads[:, 0]]
        e1 = co[quads[:, 3]] - co[quads[:, 1]]
        return np.linalg.norm(np.cross(e0, e1), axis=-1)

    ref = area(verts)

    def xyz(ob):
        v = ob.evaluated_get(dep).data.vertices
        co = np.empty((len(v), 3), dtype="f")
        v.foreach_get("co", co.ravel())
        return co

    for f in range(1, period + 2):
        sc.frame_set(f)
        co = xyz(body)
        if f == 1:
            first = co
        if f == period + 1:
            report("Loop error", np.abs(co - first - [distance, 0, 0]).max())
        if option("BVH"):
            tree = BVHTree.FromPolygons(co, quads.tolist())
            bad = [k for k, j in tree.overlap(tree) if j > k and not np.isin(quads[j], quads[k]).any()]
            if bad:
                report("Self intersections", f, len(bad), np.mean(verts[quads[bad, 0]], axis=0))
        tests = []
        for (i, s), (_, names) in legs.items():
            n = names[-1]
            sole = co[(skin_weights[n] > 0.999) & (verts[:, 2] < 0.001)]
            base = sole[:, 2].min()
            if base < 0.0001:
                if n in last:
                    worst = max(worst, np.linalg.norm(sole - last[n], axis=-1).max())
                last[n] = sole
            elif n in last:
                del last[n]
            tests.append("%.4f" % base)
        nails = min(xyz(creature.objects["Spades" + side])[:, 2].min() for s, side in sides)
        ratio = area(co) / ref
        report(
            f,
            "contacts",
            *tests,
            "nails",
            round(nails, 5),
            "area ratios",
            round(ratio.min(), 3),
            round(ratio.max(), 3),
        )
    report("Worst slip on planted skin", worst)


if option("CHECK"):
    diagnostic()
# Light
sc.world = bpy.data.worlds.new("Sky")

sc.world.node_tree.nodes.get("Background").inputs[0].default_value = (0.21, 0.28, 0.36, 1)


def light(name, loc, energy, color, size, target=(0, 0, 0.5), height=None):
    d = bpy.data.lights.new(name, "AREA")
    o = obj(name, d, studio)
    o.location = loc
    o.rotation_euler = (V(target) - V(loc)).to_track_quat("-Z", "Y").to_euler()
    d.energy = energy
    d.color = color
    d.size = size
    if height:
        d.shape = "RECTANGLE"
        d.size_y = height
    return o


lights = [
    light("Last sun", (-1.74, 1.81, 1.81), 428, (1, 0.643, 0.303), 1.62, height=0.43),
    light("Cloud", (2.5, -2.8, 3.2), 189, (1, 0.87, 0.742), 2.36),
    light("Swell", (0.34, 1.8, 2.55), 125, (0.37, 0.74, 1), 3.2, height=0.69),
    light("Sea glitter", (2.1, -1.7, 1.58), 26, (1, 0.92, 0.71), 0.231),
    light("Fill", (-1.35, -1.9, 1.6), 46, (0.4, 0.697, 1), 2.56),
]
for l in lights:
    l.data.cycles.max_bounces = 2
sc.world.node_tree.nodes.get("Background").inputs[0].default_value = (0.065, 0.10, 0.133, 1)


def noise_node(m, vector, scale, detail=3):
    n = node(m, "TexNoise")
    n.inputs["Scale"].default_value = scale
    n.inputs["Detail"].default_value = detail
    connect(m, vector, n.inputs["Vector"])
    return n.outputs["Fac"]


def ramp(m, val, pairs):
    n = node(m, "ValToRGB")
    el = n.color_ramp.elements
    el.remove(el[1])
    for j, (t, rgb) in enumerate(pairs):
        e = el.new(t) if j else el[0]
        e.position = t
        if np.isscalar(rgb):
            rgb = (rgb,) * 3
        e.color = (*rgb, 1)
    connect(m, val, n.inputs[0])
    return n.outputs[0]


def blend(m, kind, a, b, fac):
    n = node(m, "MixRGB", blend_type=kind)
    for j, v in enumerate((fac, a, b)):
        if isinstance(v, bpy.types.NodeSocket):
            connect(m, v, n.inputs[j])
        else:
            n.inputs[j].default_value = v
    return n.outputs[0]


def stretch(m, p, s):
    n = node(m, "VectorMath", operation="MULTIPLY")
    connect(m, p, n.inputs[0])
    n.inputs[1].default_value = s
    return n.outputs[0]


# Break up the areas of open pigment with fine paired flecks.
def freckles():
    m = hide
    bs = m.node_tree.nodes.get("Principled BSDF")
    orig = bs.inputs["Base Color"].links[0].from_socket
    p = m.node_tree.nodes.get("Vector Math").outputs[0]
    glands = noise_node(m, p, 55, 2.1)
    var = noise_node(m, p, 132, 2)
    v = blend(m, "MIX", glands, var, 0.23)
    specks = ramp(m, v, [(0.29, 0.76), (0.365, 0), (0.68, 0), (0.765, 0.88)])
    hue = ramp(m, v, [(0.38, (0.003, 0.012, 0.018)), (0.73, (0.816, 0.597, 0.137))])
    connect(m, blend(m, "MIX", orig, hue, specks), bs.inputs["Base Color"])


freckles()


def sea_air(m):
    # Light scattered by air lifts the shadows on the further bank
    bs = m.node_tree.nodes.get("Principled BSDF")
    pos = node(m, "NewGeometry").outputs[0]
    sep = node(m, "SeparateXYZ")
    connect(m, pos, sep.inputs[0])
    h = node(m, "MapRange")
    h.inputs["From Min"].default_value = 0.8
    h.inputs["From Max"].default_value = 8.0
    connect(m, sep.outputs[1], h.inputs[0])
    connect(m, ramp(m, h.outputs[0], [(0, 0), (0.4, 0.25), (1, 0.91)]), bs.inputs["Emission Strength"])
    bs.inputs["Emission Color"].default_value = (0.073, 0.137, 0.142, 1)


silt, bs = material("Basalt sand  /  tide pools", (0.057, 0.075, 0.076))
p = node(silt, "TexCoord").outputs["Object"]
salt = noise_node(silt, p, 171, 3)
rock = noise_node(silt, p, 33, 4.8)
pool = noise_node(silt, stretch(silt, p, (1, 2.6, 1)), 0.72, 5)
wet = ramp(silt, pool, [(0.39, 0.01), (0.48, 0.23), (0.56, 0.94), (0.60, 0.973)])
tone = ramp(
    silt,
    blend(silt, "MIX", salt, rock, 0.48),
    [
        (0.24, (0.012, 0.012, 0.012)),
        (0.46, (0.034, 0.032, 0.027)),
        (0.57, (0.073, 0.071, 0.061)),
        (0.699, (0.29, 0.263, 0.195)),
        (0.83, (0.7, 0.67, 0.45)),
    ],
)
connect(silt, blend(silt, "MIX", tone, (0.012, 0.016, 0.018, 1), wet), bs.inputs["Base Color"])
connect(
    silt, ramp(silt, wet, [(0, 0.65), (0.60, 0.318), (0.86, 0.19), (1, 0.13)]), bs.inputs["Roughness"]
)
height = blend(silt, "MIX", blend(silt, "MIX", rock, salt, 0.32), pool, wet)
bump = node(silt, "Bump")
bump.inputs["Strength"].default_value = 0.63
bump.inputs["Distance"].default_value = 0.064
connect(silt, height, bump.inputs["Height"])
connect(silt, bump.outputs[0], bs.inputs["Normal"])
sea_air(silt)


def mud():
    # A trace of pore water comes up where each pad compresses the sand.
    # Store pressure and arrival in two vertex fields on the sand bar.
    xx = np.r_[-100, np.arange(-2.8, 10.4, 0.0085), 100]
    yy = np.r_[-100, np.arange(-0.321, 0.328, 0.008), 100]
    a, b = np.meshgrid(xx, yy)
    pressure = np.zeros_like(a)
    arrival = np.zeros_like(a)
    for (i, s), (joints, _) in legs.items():
        duty = [0.612, 0.635][i]
        x, y, _ = joints[3]
        start = -0.17 * i - 0.5 * (s > 0)
        off = x + duty * 0.5 * distance + 0.011
        t = np.round((a - off - 0.058) / distance - start) + start
        u = a - (off + t * distance)
        v = s * (b - y)
        relief = ((u - 0.023) / 0.081) ** 2 + (v / 0.064) ** 2
        for j in range(4):
            p, q = toe(j)
            relief = np.minimum(relief, ((u - p + 0.029) / 0.045) ** 2 + ((v - q * 0.956) / 0.021) ** 2)
        d = smooth(1.7, 0.46, relief)
        arrival = np.where(d > pressure, t * period, arrival)
        pressure = np.maximum(pressure, d)
    c = np.arange(a.size).reshape(a.shape)[:-1, :-1].ravel()
    faces = c[:, None] + [0, 1, len(xx) + 1, len(xx)]
    ground = mesh(
        "Bar", np.stack((a, b, a * 0), -1).reshape(-1, 3).tolist(), faces.tolist(), silt, habitat
    )

    def data(label, x):
        attr = ground.data.attributes.new(name=label, type="FLOAT", domain="POINT")
        attr.data.foreach_set("value", x.astype("f").ravel())
        return node(silt, "Attribute", attribute_name=label).outputs["Fac"]

    def calc(op, x, y):
        n = node(silt, "Math", operation=op)
        connect(silt, x, n.inputs[0])
        if np.isscalar(y):
            n.inputs[1].default_value = y
        else:
            connect(silt, y, n.inputs[1])
        return n.outputs[0]

    timer = node(silt, "Value").outputs[0]
    for frame in (-1, 303):
        timer.default_value = frame
        timer.keyframe_insert(data_path="default_value", frame=frame + 1)
    for fc in silt.node_tree.animation_data.action.layers[0].strips[0].channelbags[0].fcurves:
        for key in fc.keyframe_points:
            key.interpolation = "LINEAR"
    time = calc("SUBTRACT", timer, data("Touchdown", arrival))
    t = node(silt, "MapRange")
    t.inputs["From Max"].default_value = 6
    connect(silt, time, t.inputs[0])
    trace = calc("MULTIPLY", data("Pressure", pressure), t.outputs[0])

    def dampen(socket, value, ratio):
        p = socket.links[0].from_socket
        connect(silt, blend(silt, "MIX", p, value, calc("MULTIPLY", trace, ratio)), socket)

    dampen(bs.inputs["Base Color"], (0.008, 0.013, 0.015, 1), 0.51)
    dampen(bs.inputs["Roughness"], (0.299, 0.299, 0.299, 1), 0.69)
    connect(silt, calc("SUBTRACT", height, calc("MULTIPLY", trace, 0.114)), bump.inputs["Height"])


mud()
# distant reeds seen through sea mist
haze, bs = material("Blue hour", (0.006, 0.014, 0.02))
p = node(haze, "TexCoord").outputs["Object"]
t = noise_node(haze, stretch(haze, p, (0.6, 1, 1.15)), 0.54, 3)
mist = ramp(
    haze, t, [(0.15, (0.033, 0.076, 0.084)), (0.46, (0.099, 0.218, 0.224)), (0.81, (0.55, 0.603, 0.451))]
)
connect(haze, mist, bs.inputs["Emission Color"])
bs.inputs["Emission Strength"].default_value = 0.75
mesh(
    "Distant shore",
    [
        (-26, 0, -0.05),
        (-26, 10, -0.05),
        (26, 10, -0.05),
        (26, 0, -0.05),
        (-26, 0, 12),
        (-26, 10, 12),
        (26, 10, 12),
        (26, 0, 12),
    ],
    [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6)],
    haze,
    habitat,
)


def scatter():
    random.seed(476)
    r = random.uniform
    shells = Detail()
    for i in range(1480):
        x = r(-4, 13)
        y = r(-2.9, 4.6)
        radius = 0.004 + 0.047 * random.random() ** 3
        if abs(y) < 0.38:
            radius *= 0.096
        if abs(y) > 1.7:
            radius *= r(1, 3.04)
        u = V((radius, 0, 0))
        v = V((0, radius * r(0.58, 1.1), 0))
        h = Z * (radius * r(0.23, 0.8))
        c = V((x, y, -h.z * 0.12))
        col = V((0.087, 0.083, 0.068)) * r(0.24, 1)
        if i % 6 == 0:
            col = V((0.42, 0.27, 0.136)) * r(0.54, 1.34)
        shells.oval(c, u, v, h, col, 8, 6)
    for i in range(78):
        x = r(-14, 15)
        y = r(4.82, 9.48)
        d = r(0.2, 1.21)
        col = V((0.038, 0.064, 0.063)) * r(0.33, 1.29)
        shells.oval(
            V((x, y, -0.06)), V((d, 0, 0)), V((0, d * 0.68, 0)), Z * d * r(0.161, 0.54), col, 11, 7
        )
    for j, p in enumerate(shells.v):
        shells.v[j] = [p[0], p[1], p[2] * r(0.74, 1.19)]
    stone = multicolor("Shale", 0.571, 0.042)
    sea_air(stone)
    nt = stone.node_tree.nodes
    stone_b = node(stone, "Bump")
    stone_b.inputs["Strength"].default_value = 0.651
    stone_b.inputs["Distance"].default_value = 0.135
    rocks = noise_node(stone, node(stone, "TexCoord").outputs["Object"], 22)
    connect(stone, rocks, stone_b.inputs["Height"])
    connect(stone, stone_b.outputs["Normal"], nt.get("Principled BSDF").inputs["Normal"])
    mesh("Beach cobble", shells.v, shells.f, stone, habitat, shells.c)
    shore = Detail()
    for i in range(102):
        h = r(0.25, 1.14)
        x = r(-16, 16)
        y = r(5.1, 9.52)
        if i < 16:
            h = r(0.057, 0.23)
            y = r(-3.6, -2.45)
            x = r(-4, 13)
        for j in range(23):
            c = V((x + r(-0.16, 0.16) * h, y + r(-0.161, 0.16) * h, 0))
            stem = h * r(0.56, 1.36)
            lean = V((r(-0.48, 0.7), r(-0.43, 0.43), 0)) * h
            path = [c + Z * (stem * t - 0.03) + lean * t * t for t in (0.0, 0.25, 0.5, 0.76, 1.0)]
            shade = V((0.196, 0.259, 0.086)) * r(0.16, 0.89)
            if j % 7 == 0:
                shade = V((0.51, 0.233, 0.071)) * r(0.37, 1)
            shore.tube(
                path,
                np.array((0.017, 0.028, 0.021, 0.012, 0.0006)) * h,
                [shade * t for t in (0.21, 0.45, 0.61, 0.89, 1)],
                4,
                flat=0.2,
            )
    sedge = multicolor("Sea rush", 0.53)
    sea_air(sedge)
    mesh("Ribbons of eelgrass", shore.v, shore.f, sedge, habitat, shore.c)


scatter()
camera = obj("On the strand", bpy.data.cameras.new("Telephoto"), studio)
sc.camera = camera


def aim(center, angle, elev, width, lens=66):
    p = V(center)
    camera.data.lens = lens
    camera.data.dof.use_dof = True
    camera.data.dof.aperture_fstop = 1.24
    camera.data.dof.focus_distance = (
        width * lens / 36 - 0.89 * sin(angle) - 0.103 if width > 1.7 else width * lens / 36 - 0.215
    )
    camera.location = p + V((sin(angle) * cos(elev), -cos(angle) * cos(elev), sin(elev))) * (
        width * lens / 36
    )
    camera.rotation_euler = (p - camera.location).to_track_quat("-Z", "Y").to_euler()


def render(path, w, h, samples):
    sc.render.image_settings.file_format = "PNG"
    sc.render.resolution_x = w
    sc.render.resolution_y = h
    sc.render.filepath = path
    sc.cycles.samples = samples
    bpy.ops.render.render(write_still=True)


def export():
    sc.frame_set(1)
    arm.select_set(False)
    bpy.context.view_layer.objects.active = body
    for ob in creature.objects:
        ob.select_set(True)
    # glTF carries the rest-space pigment layer. Its small standard material
    # takes the central roughness and coat values of the Cycles skin.
    original = body.data.materials[0]
    simple = multicolor("Skin", 0.414, 0.18)
    body.data.materials[0] = simple
    bpy.ops.export_scene.gltf(
        filepath=os.path.join(folder, "creature.glb"),
        export_format="GLB",
        use_selection=True,
        export_animation_mode="ACTIONS",
        export_skins=True,
        export_vertex_color="ACTIVE",
        export_frame_range=True,
        export_anim_slide_to_zero=True,
        export_force_sampling=True,
        export_optimize_animation_size=False,
        export_image_format="NONE",
        export_rest_position_armature=True,
    )
    body.data.materials[0] = original
    bpy.data.materials.remove(simple)
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = arm
    # The native camera tracks one stride. Film choreography is added only
    # after saving to preserve a single, clean cycle for editing.
    for frame in (1, period + 1):
        advance = (frame - 1) * distance / period
        aim((-0.25 + advance, 0, 0.557), 0.349, 0.099, 3.32, 76)
        camera.keyframe_insert(data_path="location", frame=frame)
    for fc in camera.animation_data.action.layers[0].strips[0].channelbags[0].fcurves:
        for k in fc.keyframe_points:
            k.interpolation = "LINEAR"
    sc.frame_set(1)
    sc.render.resolution_x = 1600
    sc.render.resolution_y = 1200
    sc.cycles.samples = 64
    sc["Field notes"] = (
        "Torchnewt  •  Eurybranchus. This tide pool hunter fans its vascular gills in the shallows. It tracks buried bivalves with vibration sensitive pores, then rakes the silt with broad front feet. The muscular tail sculls it home."
    )
    sc.render.filepath = "//still.png"
    bpy.context.preferences.filepaths.save_version = 0
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == "VIEW_3D":
                sp = area.spaces.active
                sp.overlay.show_overlays = False
                sp.shading.color_type = "VERTEX"
                sp.region_3d.view_perspective = "CAMERA"
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(folder, "creature.blend"), compress=True)
    camera.animation_data_clear()
    report("Native scene and GLB saved")


def beats(frame):
    def envelope(a, b, c, d):
        return float(smooth(a, b, frame) * smooth(d, c, frame))

    # A pause to taste the air, then a longer look at the lens
    watch = (
        0.38 * envelope(61, 85, 92, 121)
        - 0.17 * envelope(133, 148, 160, 187)
        + 0.885 * envelope(208, 232, 254, 283)
    )
    blink = envelope(75, 77.6, 78, 82) + envelope(201, 203.6, 204, 208) + envelope(266, 268.6, 269, 273)
    return watch, blink


def cinema(frame):
    advance = distance * frame / period
    orbit = float(smooth(110, 228, frame))
    approach = float(smooth(172, 301, frame))
    angle = orbit * 0.837
    elevation = 0.080 + 0.031 * cos(0.024 * frame + 0.32) + orbit * 0.018
    width = 3.493 - 0.397 * orbit - 0.033 * approach + 0.034 * sin(0.041 * frame + 0.08)
    center = -0.302 + orbit * 0.238 + 0.018 * sin(0.037 * frame)
    aim((advance + center, 0, 0.575 - 0.054 * orbit), angle, elevation, width, 81)
    camera.data.dof.aperture_fstop = 1.91 + 1.15 * orbit
    for index, l in enumerate(lights):
        l.location.x = lightx[index] + advance


lightx = [l.location.x for l in lights]


def screen_test():
    dep = bpy.context.evaluated_depsgraph_get()
    boxes = []
    for i in range(1, 301):
        sc.frame_set(i)
        m = np.array(camera.matrix_world.inverted(), dtype="f")
        box = []
        for o in creature.objects:
            if o.type != "MESH":
                continue
            v = o.evaluated_get(dep).data.vertices
            co = np.empty((len(v), 3), dtype="f")
            v.foreach_get("co", co.ravel())
            p = co[::6] @ m[:3, :3].T + m[:3, 3]
            uv = (p[:, :2] * [-81 / 36, -81 / 36 * 16 / 9]) / p[:, 2:] + 0.5
            box.append([uv[:, 0].min(), uv[:, 1].min(), 1 - uv[:, 0].max(), 1 - uv[:, 1].max()])
        boxes.append(np.min(box, axis=0))
    b = np.asarray(boxes)
    print("Margins", b.min(0), b.argmin(0))
    for i in range(0, len(b), 20):
        print(i, np.round(b[i : i + 20].min(0), 3))


def film():
    arm.animation_data_clear()
    sc.frame_start = 1
    sc.frame_end = 300
    animate(True)
    for f in range(-1, 302):
        cinema(f)
        camera.keyframe_insert(data_path="location", frame=f + 1)
        camera.keyframe_insert(data_path="rotation_euler", frame=f + 1)
        camera.data.dof.keyframe_insert(data_path="focus_distance", frame=f + 1)
        camera.data.dof.keyframe_insert(data_path="aperture_fstop", frame=f + 1)
        for l in lights:
            l.keyframe_insert(data_path="location", frame=f + 1)
    sc.render.use_motion_blur = True
    sc.render.motion_blur_shutter = 0.232
    sc.cycles.sample_clamp_indirect = 3
    sc.render.image_settings.color_mode = "RGB"
    sc.render.image_settings.compression = 12
    if option("BOX"):
        screen_test()
    with tempfile.TemporaryDirectory(prefix="estuary-") as folder_:
        for f in range(300):
            sc.frame_set(f + 1)
            render(os.path.join(folder_, "%03d.png" % f), 1280, 720, 24)
            if not (f + 1) % 10:
                report("Film", f + 1, "of 300")
        subprocess.run(
            [
                "ffmpeg",
                "-loglevel",
                "error",
                "-nostdin",
                "-y",
                "-threads",
                "4",
                "-framerate",
                "30",
                "-i",
                folder_ + "/%03d.png",
                "-vcodec",
                "libx264",
                "-threads",
                "6",
                "-preset",
                "medium",
                "-crf",
                "16",
                "-pix_fmt",
                "yuv420p",
                "-movflags",
                "+faststart",
                "walk.mp4",
            ],
            check=True,
        )
    report("Finished")


def portrait(f, angle=0.684, width=2.776, elevation=0.106):
    sc.frame_set(f + 1)
    root = f * distance / period
    aim((root - 0.137, 0, 0.531), angle, elevation, width, 69)
    camera.data.dof.aperture_fstop = 2.47
    for i, l in enumerate(lights):
        l.location.x = lightx[i] + root
    render(os.path.join(folder, "still.png"), 1600, 1200, 144)


export()
portrait(13)
film()
