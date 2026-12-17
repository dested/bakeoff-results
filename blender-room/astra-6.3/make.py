"""Every last star.  All distances in metres, z up. Run with ./build."""

import bpy, math, random, os
from math import sin, cos, pi, radians as rad, exp, sqrt, tanh
from mathutils import Vector as V, Euler, Matrix

R = random.Random(263)
rand = R.uniform
tau = 2 * pi
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = "CYCLES"
pref = bpy.context.preferences.addons["cycles"].preferences
pref.compute_device_type = "CUDA"
pref.get_devices()
for dev in pref.devices:
    dev.use = dev.type == "CUDA"
sc.cycles.device = "GPU"
sc.cycles.samples = 96
sc.cycles.use_denoising = True
sc.cycles.denoiser = "OPENIMAGEDENOISE"
sc.cycles.max_bounces = 9
sc.cycles.diffuse_bounces = 4
sc.cycles.glossy_bounces = 4
sc.cycles.transmission_bounces = 7
sc.cycles.sample_clamp_indirect = 6
sc.cycles.adaptive_threshold = 0.014
sc.render.resolution_x = 1920
sc.render.resolution_y = 1200
sc.render.resolution_percentage = 100
sc.render.threads_mode = "FIXED"
sc.render.threads = 8
sc.view_settings.view_transform = "AgX"
sc.view_settings.look = "AgX - Medium High Contrast"
sc.view_settings.exposure = 0.16
sc.render.image_settings.file_format = "PNG"
sc.render.image_settings.color_mode = "RGB"


def section(name):
    global coll
    coll = bpy.data.collections.new(name)
    sc.collection.children.link(coll)


section("At two in the morning")


def obj(name, data, loc=(0, 0, 0), mat=None, par=None, rot=None):
    o = bpy.data.objects.new(name, data)
    coll.objects.link(o)
    o.parent = par
    o.location = loc
    if rot is not None:
        o.rotation_euler = rot
    if mat:
        data.materials.append(mat)
    return o


def group(name, loc=(0, 0, 0), rot=None, par=None):
    return obj(name, None, loc, None, par, rot)


def mesh(name, v, f, mat, par=None, loc=(0, 0, 0), rot=None, smooth=True):
    d = bpy.data.meshes.new(name)
    d.from_pydata(v, [], f)
    d.update()
    if smooth:
        d.polygons.foreach_set("use_smooth", [True] * len(f))
    return obj(name, d, loc, mat, par, rot)


def bevel(o, b, seg=3):
    if b:
        m = o.modifiers.new("Rounded edge", "BEVEL")
        m.width = b
        m.segments = seg
        m.harden_normals = True
        m = o.modifiers.new("Face normals", "WEIGHTED_NORMAL")
        m.keep_sharp = True
    return o


def thick(o, t):
    m = o.modifiers.new("Thickness", "SOLIDIFY")
    m.thickness = t
    m.offset = 0
    return o


def sub(o, n=1):
    m = o.modifiers.new("Fairing", "SUBSURF")
    m.levels = m.render_levels = n
    return o


def box(name, loc, dim, mat, b=0, par=None, rot=None):
    x, y, z = [i / 2 for i in dim]
    v = [(X, Y, Z) for Z in [-z, z] for X, Y in [(-x, -y), (x, -y), (x, y), (-x, y)]]
    f = [(3, 2, 1, 0), (4, 5, 6, 7)] + [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)]
    return bevel(mesh(name, v, f, mat, par, loc, rot, False), b)


def grid(name, fn, m, n, mat, par=None, wrap=False):
    w = m if wrap else m + 1
    v = [fn(i / m, j / n) for j in range(n + 1) for i in range(w)]
    f = [
        (j * w + i, j * w + (i + 1) % w, (j + 1) * w + (i + 1) % w, (j + 1) * w + i)
        for j in range(n)
        for i in range(m)
    ]
    return mesh(name, v, f, mat, par)


def lathe(name, loc, prof, mat, par=None, rot=None, n=64, sy=1):
    v = [(r * cos(t * tau / n), sy * r * sin(t * tau / n), z) for r, z in prof for t in range(n)]
    f = [
        (j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i)
        for j in range(len(prof) - 1)
        for i in range(n)
    ]
    return mesh(name, v, f, mat, par, loc, rot)


def cyl(name, loc, r, h, mat, b=0, par=None, rot=None, n=48):
    v = [(r * cos(t * tau / n), r * sin(t * tau / n), z) for z in (-h / 2, h / 2) for t in range(n)]
    f = [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    f.extend([tuple(reversed(range(n))), tuple(range(n, n * 2))])
    o = mesh(name, v, f, mat, par, loc, rot)
    for i in range(n, n + 2):
        o.data.polygons[i].use_smooth = False
    return bevel(o, b)


def axis(a, b):
    return (V(b) - V(a)).to_track_quat("Z", "Y").to_euler()


def rod(name, a, b, r, mat, par=None, bev=0, n=24):
    return cyl(name, (V(a) + V(b)) / 2, r, (V(a) - V(b)).length, mat, bev, par, axis(a, b), n)


# Shared sphere meshes for pin heads, beads, etc.
spheres = {}


def ball(name, loc, r, mat, par=None, rot=None, n=32):
    key = (mat, n)
    if key not in spheres:
        prof = [(max(1e-6, sin(pi * i / (n // 2))), -cos(pi * i / (n // 2))) for i in range(n // 2 + 1)]
        o = lathe(name, loc, prof, mat, par, rot, n)
        spheres[key] = o.data
    else:
        o = obj(name, spheres[key], loc, None, par, rot)
    o.scale = (r, r, r) if type(r) in (float, int) else r
    return o


def tor(name, loc, r, t, mat, par=None, rot=None, n=56):
    return lathe(
        name, loc, [(r + t * cos(i * tau / 12), t * sin(i * tau / 12)) for i in range(13)], mat, par, rot, n
    )


def lines(name, arr, r, mat, par=None, loop=False, soft=False, res=2):
    d = bpy.data.curves.new(name, "CURVE")
    d.dimensions = "3D"
    d.bevel_depth = r
    d.bevel_resolution = res
    d.resolution_u = 10
    for pts in arr:
        s = d.splines.new("BEZIER" if soft else "POLY")
        seq = s.bezier_points if soft else s.points
        seq.add(len(pts) - 1)
        for p, q in zip(seq, pts):
            if soft:
                p.co = q[:3]
                p.handle_left_type = p.handle_right_type = "AUTO"
            else:
                p.co = (*q[:3], 1)
            if len(q) == 4:
                p.radius = q[3]
        s.use_cyclic_u = loop
    return obj(name, d, mat=mat, par=par)


def curve(name, pts, r, mat, par=None, loop=False, soft=True, res=2):
    return lines(name, [pts], r, mat, par, loop, soft, res)


def trace(name, fn, r, mat, par=None, n=64, loop=False):
    return curve(name, [fn(i / n) for i in range(n + (not loop))], r, mat, par, loop, False)


def stitch(fn, count, mat, par=None, r=0.001, gap=0.38):
    return lines(
        "Running stitch",
        [[fn((i + u) / count) for u in (0, 0.5 * (1 - gap), 1 - gap)] for i in range(count)],
        r,
        mat,
        par,
        res=1,
    )


def color(s):
    if type(s) != str:
        return s

    def lin(k):
        return k / 12.92 if k <= 0.04045 else ((k + 0.055) / 1.055) ** 2.4

    return tuple(lin(int(s[i : i + 2], 16) / 255) for i in [0, 2, 4]) + (1,)


def node(m, kind):
    return m.node_tree.nodes.new("ShaderNode" + kind)


def setin(m, n, k, v):
    if hasattr(v, "node"):
        m.node_tree.links.new(v, n.inputs[k])
    else:
        n.inputs[k].default_value = color(v)


def pbr(m):
    return m.node_tree.nodes.get("Principled BSDF")


def material(name, c, rough=0.5, metal=0, **kw):
    m = bpy.data.materials.new(name)
    b = pbr(m)
    for k, v in {"Base Color": c, "Roughness": rough, "Metallic": metal, **kw}.items():
        setin(m, b, k, v)
    return m


def noise(m, uv, scale, detail=4, dist=0, rough=0.55):
    n = node(m, "TexNoise")
    for k, v in {"Vector": uv, "Scale": scale, "Detail": detail, "Roughness": rough, "Distortion": dist}.items():
        setin(m, n, k, v)
    return n.outputs[0]


def ramp(m, f, pairs):
    q = node(m, "ValToRGB")
    setin(m, q, 0, f)
    for i, (t, c) in enumerate(pairs):
        el = q.color_ramp.elements[i] if i < 2 else q.color_ramp.elements.new(t)
        el.position = t
        el.color = color(c)
    return q.outputs[0]


def vm(m, uv, how, v):
    n = node(m, "VectorMath")
    n.operation = how
    setin(m, n, 0, uv)
    setin(m, n, 1, v)
    return n.outputs[0]


def mix(m, a, b, t, op="MIX"):
    n = node(m, "MixRGB")
    n.blend_type = op
    for i, v in enumerate([t, a, b]):
        setin(m, n, i, v)
    return n.outputs[0]


def bump(m, f, d, s):
    b = node(m, "Bump")
    setin(m, b, "Height", f)
    setin(m, b, "Distance", d)
    setin(m, b, "Strength", s)
    setin(m, pbr(m), "Normal", b.outputs[0])


def texture(name, a, b, scale=12, rough=0.6, freq=320, h=0.0005, metal=0, sheen=0, stretch=None, dist=0):
    m = material(name, a, rough, metal)
    uv = node(m, "TexCoord").outputs["Object"]
    if stretch:
        uv = vm(m, uv, "MULTIPLY", stretch)
    f = noise(m, uv, scale, 5, dist)
    hue = ramp(m, f, [(0.23, a), (0.77, b)])
    g = noise(m, uv, freq, 2)
    setin(m, pbr(m), "Base Color", mix(m, hue, g, 0.26, "MULTIPLY"))
    bump(m, mix(m, g, f, 0.23), h, 0.54)
    if sheen:
        setin(m, pbr(m), "Sheen Weight", sheen)
    return m


def wool(name, a, b, sh=0.27):
    return texture(name, a, b, 27, 0.75, 620, 0.0011, sheen=sh)


def wood(name, a, b, orient="X", s=4):
    m = material(name, a, 0.38)
    uv = node(m, "TexCoord").outputs["Object"]
    uv = vm(m, uv, "ADD", node(m, "ObjectInfo").outputs["Random"])
    uv = vm(m, uv, "MULTIPLY", {"X": (1, 10, 13), "Y": (10, 1, 12), "Z": (9, 10, 1)}[orient])
    f = noise(m, uv, s, 5, 1.4)
    g = noise(m, uv, s * 8, 3, 0.7)
    hue = ramp(m, f, [(0.22, a), (0.65, b), (0.8, a)])
    setin(m, pbr(m), "Base Color", mix(m, hue, g, 0.59, "MULTIPLY"))
    bump(m, mix(m, g, f, 0.4), 0.00065, 0.45)
    setin(m, pbr(m), "Roughness", ramp(m, g, [(0.15, "838383"), (0.82, "c5c5c5")]))
    return m


def glow(name, c, k):
    return material(name, c, 0.4, **{"Emission Color": c, "Emission Strength": k})


brass = texture("Honeyed brass", "815126", "ffda7b", 24, 0.27, 320, 0.00012, 0.78)
tin = material("Nickel", "cbd5d6", 0.22, 0.87)
gold = material("Metallic braid", "ffcb58", 0.35, 0.5)
black = material("India ink", "120d14", 0.42)
cream = wool("Vanilla felt", "daab70", "fff4cb")
red = wool("Russet velvet", "98120a", "eb4d10", 0.2)
rust = wool("Vermilion wool", "cb300d", "ff7719", 0.21)
night = wool("Blue-black velvet", "0e1420", "322538", 0.17)
walnut = wood("Walnut", "2d1517", "995134")
legwood = wood("Turned walnut", "321919", "a35c34", "Z")
oak = wood("Oiled boards", "572b1a", "d3955b")


def aged(m):
    # patina broken by fine horizontal scratches
    b = pbr(m)
    col = b.inputs["Base Color"].links[0].from_socket
    r = b.inputs["Roughness"].links[0].from_socket
    uv = node(m, "TexCoord").outputs["Object"]
    worn = noise(m, uv, 12, 6, 0.1)
    scratch = noise(m, vm(m, uv, "MULTIPLY", (1, 19, 11)), 34, 3, 0.22)
    streak = ramp(m, scratch, [(0.29, "f9e2b9"), (0.34, "373631"), (0.48, "000000")])
    f = mix(m, worn, streak, 0.43, "ADD")
    setin(m, b, "Base Color", mix(m, mix(m, col, f, 0.46, "MULTIPLY"), streak, 0.21, "ADD"))
    setin(m, b, "Roughness", mix(m, r, f, 0.16, "ADD"))


aged(oak)
aged(walnut)
teal = texture("Painted wainscot", "092832", "246162", 7, 0.47, 240, 0.00035)
wall = texture("Distempered wall", "123741", "32706d", 3, 0.8, 200, 0.0015)
jade = material("Enamel • mallard", "0b5254", 0.235, 0.38, **{"Coat Weight": 0.38})
ivory = material("Warm porcelain", "ffe7c2", 0.24)
glass = material("Glass", "f1fcfa", 0.08, **{"Transmission Weight": 1.0, "IOR": 1.48})
paper = texture("Cream paper", "ceac79", "ffebbd", 10, 0.72, 320, 0.0003)
RX = (pi / 2, 0, 0)
RY = (0, pi / 2, 0)


def light(name, kind, loc, power, col, size, target=None):
    d = bpy.data.lights.new(name, kind)
    o = obj(name, d, loc)
    d.energy = power
    d.color = color(col)[:3]
    if kind == "AREA":
        d.shape = "DISK"
        d.size = size
    else:
        d.shadow_soft_size = size
    if target:
        o.rotation_euler = axis(target, loc)
    return o


def camera():
    c = bpy.data.cameras.new("43 mm")
    o = obj("From the hall", c, (1.0, -3.804, 1.806))
    o.rotation_euler = axis((0, 0, 0.914), o.location)
    c.lens = 43
    c.dof.use_dof = True
    c.dof.focus_distance = 3.92
    c.dof.aperture_fstop = 3.6
    sc.camera = o
    sc.world = bpy.data.worlds.new("Outside")
    sc.world.node_tree.nodes.get("Background").inputs[0].default_value = (0.055, 0.12, 0.24, 1)


camera()


def room():
    section("01  •  Dining nook")
    for j in range(24):
        box("Floorboard", (0, 0.8 - 0.178 * j, -0.023), (7, 0.177, 0.046), walnut, 0.002)
    # window left
    for x, w, z, h in [
        (-2.7, 1.6, 1.6, 3.2),
        (1.47, 3.86, 1.6, 3.2),
        (-1.18, 1.44, 0.39, 0.78),
        (-1.18, 1.44, 2.8, 0.8),
    ]:
        box("Wall", (x, 0.875, z), (w, 0.15, h), wall)
    for s in [-1, 1]:
        box("Side wall", (s * 2.42, -1, 1.5), (0.1, 4, 3), wall)
    box("Ceiling", (0, -1, 2.98), (5, 4, 0.1), wall)
    for i in range(40):
        box("Beadboard", (-2.4 + 0.125 * i, 0.788, 0.368), (0.124, 0.035, 0.736), teal, 0.004)
    for z, w, h in [(0.72, 0.06, 0.05), (0.754, 0.085, 0.026), (0.056, 0.065, 0.112), (0.115, 0.054, 0.02)]:
        box("Rail", (0, 0.79, z), (5, w, h), teal, 0.005)
    for x in [-1.91, -0.45, -1.18]:
        box("Window casing", (x, 0.786, 1.58), (0.082, 0.14, 1.69), teal, 0.006)
    for x in [-1.535, -0.825]:
        box("Window muntin", (x, 0.813, 1.58), (0.028, 0.05, 1.66), teal, 0.004)
    for z in [0.81, 1.4, 1.98]:
        box("Sash", (-1.18, 0.809, z), (1.39, 0.066, 0.046), teal, 0.004)
    box("Sill", (-1.18, 0.748, 0.777), (1.65, 0.29, 0.044), walnut, 0.009)
    blue = glow("Midnight", "265880", 1.05)
    box("Sky", (-7, 18, 2), (23, 0.05, 12), blue)
    light("Blue light • window", "AREA", (-1.15, 0.978, 1.52), 62, "81caff", 1.48, (0, -0.5, 0.85))
    light("Skylight bounce", "AREA", (-1.7, -1.9, 2), 30, "80bdff", 2.5, (0, 0, 0.8))


def table():
    section("02  •  The table")
    # handling scratches and old water rings
    scar = material("Oak under the varnish", "c28d58", 0.65)
    mark = material("Bruise", "603020", 0.69)
    rng = random.Random(92)
    for i in range(115):
        x, y = rng.uniform(-1.39, 0.342), rng.uniform(-0.49, 0.27)
        dy = rng.uniform(-0.011, 0.012)
        w = rng.uniform(0.007, 0.085)
        curve(
            "Scratch",
            [
                (x - w, y, 0.7801, 0.04),
                (x - w * 0.51, y + 0.48 * dy, 0.78016, rng.uniform(0.3, 1)),
                (x, y + dy, 0.7801, 0.09),
            ],
            0.00067,
            rng.choice([scar, mark]),
            soft=False,
            res=0,
        )
    for x, y in [(-0.311, 0.163), (0.083, 0.099)]:
        for i in range(9):
            a = rng.random() * tau
            b = rng.uniform(0.1, 1.2)
            r = rng.uniform(0.042, 0.045)
            trace(
                "Cup ring", lambda t: (x + r * sin(a + t * b), y + r * cos(a + t * b), 0.78011), 0.00038, mark, n=16
            )
    for i in range(4):
        box("Tabletop", (-0.57, -0.39 + 0.225 * i, 0.752), (1.92, 0.2248, 0.056), oak, 0.005)
    for x in [-1.41, 0.27]:
        for y in [-0.38, 0.28]:
            lathe(
                "Turned leg",
                (x, y, 0),
                [
                    (0.036, 0),
                    (0.05, 0.018),
                    (0.05, 0.04),
                    (0.038, 0.056),
                    (0.026, 0.105),
                    (0.044, 0.3),
                    (0.047, 0.39),
                    (0.052, 0.408),
                    (0.052, 0.42),
                    (0.04, 0.43),
                    (0.039, 0.457),
                    (0.061, 0.509),
                    (0.063, 0.535),
                    (0.047, 0.56),
                    (0.045, 0.729),
                ],
                legwood,
            )
            box("Joinery", (x, y, 0.635), (0.114, 0.114, 0.175), legwood, 0.005)
        box("End apron", (x, -0.05, 0.65), (0.07, 0.65, 0.135), walnut, 0.005)
    box("Apron", (-0.57, -0.30, 0.646), (1.68, 0.07, 0.15), walnut, 0.005)
    for x in [-0.985, -0.155]:
        dr = 0.224 if x > -0.5 else 0
        box("Drawer", (x, -0.421 - dr, 0.65), (0.772, 0.03, 0.112), oak, 0.006)
        cyl("Escutcheon", (x, -0.438 - dr, 0.65), 0.03, 0.007, brass, 0.002, None, RX)
        ball("Knob", (x, -0.46 - dr, 0.65), (0.023, 0.028, 0.023), brass)
    # Narrow stack of mending showing through the open drawer
    box("Bottom", (-0.155, -0.373, 0.605), (0.725, 0.529, 0.012), walnut, 0.002)
    for x in [-0.512, 0.202]:
        box("Joinery", (x, -0.38, 0.653), (0.015, 0.503, 0.094), oak, 0.004)
    for i, c in enumerate([night, cream, mint, oxblood, flax]):
        box(
            "Folded",
            (-0.43 + 0.144 * i, -0.451, 0.65),
            (0.131, 0.314, 0.094),
            c,
            0.023,
            rot=(0, 0.08 * (i % 3), 0.062 * sin(i)),
        )
    box("Swing stop", (-0.557, -0.37, 0.65), (0.047, 0.12, 0.13), walnut, 0.002)


def lamp():
    section("03  •  Task light")
    a = (-1.19, 0.234, 0.81)
    b = (-1.373, 0.186, 1.268)
    c = (-0.42, -0.29, 1.633)
    cyl("Base", a, 0.132, 0.057, jade, 0.013)
    cyl("Trim", (-1.19, 0.234, 0.79), 0.134, 0.01, brass, 0.002)
    for p, q in [(a, b), (b, c)]:
        for x in [-0.021, 0.021]:
            rod("Lever", V(p) + V((x, 0, 0)), V(q) + V((x, 0, 0)), 0.013, jade)
    for x, y, z in [a, b, c]:
        cyl("Swivel", (x, y, z), 0.042, 0.061, jade, 0.006, None, RX)
        cyl("Pivot", (x, y - 0.035, z), 0.021, 0.018, brass, 0.004, None, RX)
    tilt = rad(-32)
    center = (-0.264, -0.376, 1.493)
    pivot = group("Bell", center, (rad(-12), tilt, 0))
    rod("Elbow", c, V(center) + Euler(pivot.rotation_euler).to_matrix() @ V((0, 0, 0.147)), 0.021, brass)
    lathe(
        "Shade",
        (0, 0, 0),
        [
            (0.17, -0.056),
            (0.165, -0.043),
            (0.134, 0.02),
            (0.117, 0.04),
            (0.095, 0.055),
            (0.062, 0.07),
            (0.052, 0.08),
            (0.05, 0.135),
            (0.041, 0.151),
            (0, 0.152),
        ],
        jade,
        pivot,
    )
    tor("Rolled rim", (0, 0, -0.056), 0.17, 0.005, brass, pivot)
    lathe(
        "Reflector",
        (0, 0, 0),
        [(0.01, 0.074), (0.062, 0.066), (0.105, 0.044), (0.132, 0.018), (0.167, -0.056)],
        glow("Warm reflection", "ffd089", 0.62),
        pivot,
    )
    ball("Bulb", (0, 0, -0.027), 0.058, glow("Filament", "ffe5a8", 28), pivot)
    L = V(center) + pivot.rotation_euler.to_matrix() @ V((0, 0, -0.074))
    light("Pool of lamplight", "AREA", L, 23, "ffc585", 0.225, (0.544, 0.085, 0.897))
    light("Spill", "POINT", L, 9, "ffbb7c", 0.084)
    light("Paper bounce", "AREA", (0.22, -1.21, 1.59), 7.7, "ffdbad", 0.86, (0.9, 0, 1.2))
    light("Chair • reflected light", "AREA", (-0.432, -0.708, 0.952), 1.25, "ffce9c", 0.52, (-0.706, -1.04, 0.39))
    light("Wall return", "AREA", (1.78, 0.35, 1.815), 7.6, "aecffa", 1.04, (0.5, 0.05, 1.045))


def haste():
    section("22  •  The dropped reel")
    b = group("Readers", (-0.22, -0.031, 0.786), (rad(13), 0, rad(-13)))
    for s in [-1, 1]:
        g = group("Lens", (s * 0.041, 0, 0.012), par=b)
        tor("Spectacles", (0, 0, 0), 0.032, 0.0025, iron, g).scale.y = 0.854
        tor("Wire", (0, 0, 0.001), 0.03, 0.001, brass, g).scale.y = 0.854
        ball("Lens", (0, 0, 0.0002), (0.03, 0.025, 0.0025), glass, g)
        box("Hinge", (s * 0.032, 0, 0), (0.011, 0.004, 0.006), brass, 0.001, g)
        curve(
            "Folded temples",
            [
                (s * 0.034, 0, 0),
                (s * 0.019, 0.013, -0.008),
                (-s * 0.075, 0.025, -0.012 + s * 0.002),
                (-s * 0.113, 0.009, -0.009),
            ],
            0.0025,
            iron,
            g,
        )
    curve("Bridge", [(-0.012, 0.012, 0), (0, 0.019, 0), (0.012, 0.012, 0)], 0.0022, brass, b)
    # spool spinning out under the desk
    spool((-0.321, -0.294, 0.031), silk, size=1.39, rot=(pi / 2, 0, -1.09))
    curve(
        "Unravelled",
        [
            (-0.332, -0.309, 0.049),
            (-0.365, -0.285, 0.018),
            (-0.386, -0.235, 0.001),
            (-0.25, -0.185, 0.001),
            (-0.014, -0.385, 0.001),
            (0.062, -0.351, 0.001),
            (-0.106, -0.34, 0.001),
            (-0.094, -0.256, 0.001),
            (0.127, -0.186, 0.001),
            (0.376, -0.179, 0.001),
            (0.424, -0.084, 0.001),
        ],
        0.00125,
        silk,
    )
    # Bits of felt on the floor and the table
    old = R.getstate()
    for k, x, y, w, a in [
        (0, -0.503, -0.31, 0.12, 33),
        (0, -0.497, -0.237, 0.083, -9),
        (0, -0.341, -0.387, 0.042, 6),
        (0, -0.102, -0.221, 0.058, 54),
        (0.781, -0.183, -0.427, 0.048, -3),
        (0.781, -0.241, -0.38, 0.061, 32),
        (0.781, 0.044, -0.147, 0.044, -27),
    ]:
        c = group("Offcut", (x, y, k + 0.0008), (0, 0, rad(a)))
        mat = R.choice([red, rust, honey])

        def ribbon(u, t):
            v = u * 2 - 1
            return (
                (0.13 * t + 0.27) * w * v * (1 - 0.88 * t**3),
                w * (t - 0.5),
                0.001 + 0.003 * sin(t * 5) ** 2 + 0.008 * (t - 0.72) ** 2 * v + 0.011 * t**3 + 0.005 * v * v,
            )

        thick(grid("Clipping", ribbon, 9, 24, mat, c), 0.0016)
    for x, y in [(-0.203, -0.372), (-0.453, -0.358), (0.119, -0.263)]:
        star(lambda u, v, d: (x + u, y + v, 0.0011 + d), 0.023, honey, None, 5, rand(0, pi))
    R.setstate(old)
    # Thumb-worn corners, bead on the drawer
    for x, y in [(-0.155, -0.661), (-0.985, -0.437)]:
        curve(
            "Ink line",
            [(x + w, y, 0.65 + h) for w, h in [(-0.371, 0.044), (0.371, 0.044), (0.371, -0.044), (-0.371, -0.044)]],
            0.0012,
            walnut,
            loop=True,
            soft=False,
        )
        for s in [-1, 1]:
            cyl("Screw", (x + s * 0.347, y, 0.65), 0.005, 0.002, brass, 0.0004, None, RX)
            box(
                "Slot",
                (x + s * 0.347, y - 0.0014, 0.65),
                (0.008, 0.0008, 0.0012),
                black,
                0.0002,
                rot=(0, s * 0.134, 0),
            )
    # balanced spring and cord
    curve(
        "Lamp wire",
        [
            (-1.19, 0.343, 0.801),
            (-1.14, 0.41, 0.763),
            (-1.4, 0.455, 0.36),
            (-1.61, 0.523, 0.09),
            (-1.64, 0.762, 0.18),
        ],
        0.0055,
        iron,
    )
    a = V((-1.28, 0.209, 1.098))
    b = V((-1.18, 0.029, 1.343))
    spring = group("Tension spring", a, axis(a, b))
    trace(
        "Spring",
        lambda t: (0.013 * cos(34 * t * tau), 0.013 * sin(34 * t * tau), 0.323 * t),
        0.0017,
        tin,
        spring,
        750,
    )
    for src, dst in [(a, (-1.31, 0.207, 1.098)), (b, (-1.18, 0.082, 1.344))]:
        rod("Spring mount", src, dst, 0.004, iron)
    rod("Keeper", (-1.14, 0.052, 1.368), (-1.185, 0.026, 1.348), 0.004, iron)


def nap(name, place, material, p, N, width, length, seed=39):
    # tiny tapered strands, sampled from the surface
    rng = random.Random(seed)
    v = []
    f = []
    for i in range(N):
        q, n = place(rng.random(), rng.random())
        n = V(n).normalized()
        u = n.orthogonal().normalized()
        t = n.cross(u)
        angle = rng.random() * tau
        u = cos(angle) * u + sin(angle) * t
        w = width * rng.uniform(0.38, 1.2)
        h = length * rng.uniform(0.31, 1.38)
        d = n * h + n.cross(u) * rng.uniform(-h, h)
        q = V(q)
        v.extend([q - u * w, q + u * w, q + d])
        f.append((3 * i, 3 * i + 1, 3 * i + 2))
    mesh(name, v, f, material, p, smooth=False)


def bobble(q, p):
    def hair(u, v):
        a = 2 * v - 1
        n = V((sqrt(1 - a * a) * sin(u * tau), sqrt(1 - a * a) * cos(u * tau), a))
        return V(q) + n * 0.0295, n

    nap("Cut loops", hair, cream, p, 4600, 0.00068, 0.0055)


def wrap(p):
    section("21  •  Draft from the window")
    # Old tartan wrap over the back of the chair
    m = wool("Tartan warp", "183944", "407173", 0.34)
    uv = node(m, "TexCoord").outputs["UV"]
    c = node(m, "SeparateXYZ")
    setin(m, c, 0, uv)
    b = pbr(m)
    f = b.inputs["Base Color"].links[0].from_socket
    for axis in range(2):
        rate = node(m, "Math")
        rate.operation = "MULTIPLY"
        setin(m, rate, 0, c.outputs[axis])
        setin(m, rate, 1, [2.5, 10][axis])
        rem = node(m, "Math")
        rem.operation = "FRACT"
        setin(m, rem, 0, rate.outputs[0])
        pattern = ramp(
            m,
            rem.outputs[0],
            [
                (0, "143345"),
                (0.23, "c18e50"),
                (0.255, "123439"),
                (0.45, "143341"),
                (0.46, "3e6565"),
                (0.66, "387575"),
                (0.678, "b8aa88"),
                (0.699, "275154"),
                (0.735, "a9916a"),
                (0.756, "416264"),
                (0.93, "2d555c"),
                (1.0, "143345"),
            ],
        )
        f = mix(m, f, pattern, 0.56)
    setin(m, b, "Base Color", f)

    def fold(u, v):
        x = -0.142 + 0.234 * u + 0.026 * (v - 0.5) + 0.009 * sin(7 * v + u * 2.2)
        s = sqrt(1 - (x / 0.237) ** 2)
        y = -0.109 - 0.161 * s**0.59
        z = 0.466 + 0.508 * s**0.78
        a = min(pi, max(0, (v - 0.27) / 0.176 * pi))
        rad = 0.037 + 0.007 * cos(23 * u + 5 * v) + 0.005 * cos(33 * u - 6 * v)
        h = 0.002 + 0.84 * max(0, 0.27 - v, v - 0.446)
        return V(
            (
                x,
                y + rad * cos(a) + h * (0.27 if v < 0.27 else -0.036) + 0.019 * sin(h * 14 + 3 * u) * h,
                z + rad * sin(a) - h + 0.012 * sin(6 * u + 4 * v) * h,
            )
        )

    o = grid("Throw", fold, 72, 116, m, p)
    layer = o.data.uv_layers.new()
    for k, l in enumerate(o.data.loops):
        layer.data[k].uv = (l.vertex_index % 73 / 72, l.vertex_index // 73 / 116)
    thick(o, 0.005)
    for v in [0.956, 0.974, 0.98, 0.03, 0.052]:
        trace("Woven in", lambda u: fold(u, v) + V((0, -0.003 if v > 0.3 else 0.003, 0)), 0.0021, flax, p)
    for u in [0, 1]:
        trace("Selvedge", lambda v: fold(u, v), 0.003, night, p)
    for i in range(36):
        q = fold((i + 0.5) / 36, 1)
        curve(
            "Fringe",
            [q, q + V((0, -0.004, -0.016)), q + V((0.007 * R.random(), -0.007, -rand(0.036, 0.058)))],
            0.0021,
            flax if i % 6 == 1 else m,
            p,
        )


def shoes():
    section("20  •  For the morning")
    patent = material("Patent leather", "8b1113", 0.29, 0.12, **{"Coat Weight": 0.47, "Coat Roughness": 0.18})
    sole = texture("Sole", "1a0f12", "382228", 80, 0.54, 230, 0.0002)
    for s in [-1, 1]:
        p = group("Sunday shoes", (0.575 + s * 0.073, -0.018 + s * 0.021, 0.001), (0, 0, rad(-23 + 13 * s)))
        p.scale = (1.14,) * 3

        def outline(u):
            c = cos(tau * u)
            return V(((0.045 + 0.007 * c) * sin(tau * u), -0.099 * c, 0))

        def boot(u, v):
            c = cos(u * tau)
            bot = outline(u)
            top = V((0.035 * sin(tau * u), 0.032 - 0.054 * c, 0.068 - 0.011 * c + 0.006 * cos(2 * u * tau)))
            b = sin(pi * 0.5 * v)
            q = bot.lerp(top, 1 - cos(pi * 0.5 * v))
            q.z = 0.013 + (top.z - 0.013) * b**1.2
            return q

        for k, m in enumerate([sole, patent]):
            if k == 0:
                fn = lambda u, v: outline(u) * (1.05 + 0.013 * sin(v * pi)) + V((0, 0, 0.014 * v))
                grid("Sole", fn, 80, 5, m, p, True)
                trace("Welt", lambda u: fn(u, 0.83), 0.002, legwood, p, 80, True)
            else:
                thick(grid("Red leather", boot, 80, 22, m, p, True), 0.002)
                trace("Binding", lambda u: boot(u, 1), 0.0026, patent, p, 80, True)
                stitch(lambda u: boot(u, 0.91) + V((0, 0, 0.0007)), 63, honey, p, 0.00053)
        grid(
            "Lining",
            lambda u, t: boot(u, 1).lerp(V((0.032 * sin(u * tau), 0.032 - 0.052 * cos(u * tau), 0.019)), t),
            80,
            6,
            flax,
            p,
            True,
        )
        ball("Tan footbed", (0, 0.032, 0.017), (0.036, 0.057, 0.004), beech, p)

        def strap(u, v):
            a = (u - 0.5) * pi
            return V((0.039 * sin(a), 0.017 + 0.017 * v, 0.052 + 0.035 * cos(a)))

        thick(grid("Instep", strap, 34, 4, patent, p), 0.003)
        for v in [0.12, 0.88]:
            stitch(lambda t: strap(t, v) + V((0, 0, 0.0014)), 18, thread, p, 0.00055)
        ball("Buckle", (s * 0.038, 0.025, 0.067), (0.004, 0.011, 0.009), brass, p)
        for b in [-1, 1]:
            ball(
                "Bow", (b * 0.014, -0.054, 0.063), (0.016, 0.009, 0.005), patent, p, rot=(0.12, -b * 0.07, b * 0.2)
            )
        ball("Bow knot", (0, -0.055, 0.064), (0.006, 0.006, 0.004), brass, p)
    light("Reflected from the floor", "AREA", (0.38, -1.06, 0.242), 3.3, "ffd6aa", 1.36, (0.69, 0.01, 0.13))
    light("Bounce off the hem", "AREA", (0.76, -0.39, 0.278), 1.23, "ffb477", 0.54, (0.52, 0, 0))


def film():
    t = bpy.data.node_groups.new("Night stock", "CompositorNodeTree")
    sc.compositing_node_group = t
    t.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")

    def new(kind, x, y):
        n = t.nodes.new(kind)
        n.location = (x, y)
        return n

    def link(n, *sources):
        for i, s in enumerate(sources):
            if hasattr(s, "node"):
                t.links.new(s, n.inputs[i])
            else:
                n.inputs[i].default_value = s
        return n.outputs[0] if n.outputs else None

    img = link(new("CompositorNodeRLayers", 0, 0))
    glare = new("CompositorNodeGlare", 280, 0)
    for k, v in [
        ("Type", "Bloom"),
        ("Quality", "High"),
        ("Size", 0.49),
        ("Strength", 0.133),
        ("Threshold", 1.06),
        ("Smoothness", 0.38),
    ]:
        glare.inputs[k].default_value = v
    lit = link(glare, img)
    uv = new("CompositorNodeImageCoordinates", 200, -660)
    link(uv, img)
    d = new("ShaderNodeVectorMath", 430, -560)
    d.operation = "DISTANCE"
    link(d, uv.outputs["Normalized"], (0.527, 0.538, 0))
    r = d.outputs[1]

    def mathnode(op, x, y, *args):
        n = new("ShaderNodeMath", x, y)
        n.operation = op
        return link(n, *args)

    r2 = mathnode("MULTIPLY", 650, -560, r, r)
    noise = new("ShaderNodeTexWhiteNoise", 460, -860)
    grain = link(noise, uv.outputs["Pixel"])
    grain = mathnode("MULTIPLY_ADD", 700, -886, grain, 0.086, 0.09)
    falloff = mathnode("MULTIPLY_ADD", 970, -528, r2, -2.51, grain)
    graded = link(new("CompositorNodeExposure", 1320, 0), lit, falloff)
    link(new("NodeGroupOutput", 1640, 0), graded)


def steam():
    section("18  •  Still hot")
    mist = material("Water vapour", "ffffff")
    out = mist.node_tree.nodes.get("Material Output")
    weight = node(mist, "Attribute")
    weight.attribute_name = "Density"
    trans = node(mist, "BsdfTransparent")
    add = node(mist, "AddShader")
    emit = node(mist, "Emission")
    setin(mist, emit, "Strength", weight.outputs[2])
    setin(mist, emit, "Color", "ffebd6")
    setin(mist, add, 0, trans.outputs[0])
    setin(mist, add, 1, emit.outputs[0])
    setin(mist, out, "Surface", add.outputs[0])
    for k in [0, 1, 2]:

        def wisp(u, v):
            q = (u - 0.5) * 2
            w = 0.009 + 0.023 * v
            x = -0.141 - 0.018 * sin(11 * v + 1.62 * k) + 0.012 * sin(16 * v + 1) * v + 0.022 * v * v
            return (
                x + q * w,
                0.08 + 0.009 * k + 0.012 * sin(v * 16 + k),
                0.885 + v * (0.238 + 0.033 * k) + 0.007 * q * sin(v * 9),
            )

        o = grid("Steam", wisp, 14, 52, mist)
        a = o.data.attributes.new("Density", "FLOAT", "POINT")
        for i, pt in enumerate(a.data):
            u = (i % 15) / 7 - 1
            v = (i // 15) / 52
            pt.value = (1 - u * u) ** 3 * (0.043 + 0.026 * sin(17 * v + k)) * sin(pi * v) ** 0.54 * (1 - v) ** 0.73
    section("19  •  Lint in the lamplight")
    dust = glow("Dust", "ffd394", 0.52)
    for i in range(168):
        x, y, z = rand(-0.76, 0.79), rand(-0.58, 0.38), rand(0.816, 1.54)
        if (x + 0.236) ** 2 + (y + 0.37) ** 2 + (z - 1.42) ** 2 > 1.19:
            continue
        r = 0.00027 + 0.00107 * R.random() ** 3
        ball("Mote", (x, y, z), (r, r, r * 1.14), dust, n=8)


def chair():
    section("15  •  Pulled back")
    # a hoop back dining chair
    p = group("Chair", (-0.634, -0.996, 0), (0, 0, rad(-38)))
    for i in [-1, 1]:
        for j in [-1, 1]:
            a = (i * 0.212, j * 0.216, 0.021)
            b = (i * 0.152, j * 0.153, 0.463)
            lathe(
                "Splayed leg",
                a,
                [(0.018, -0.021), (0.025, -0.008), (0.018, 0.042), (0.022, 0.157), (0.028, 0.41), (0.039, 0.45)],
                legwood,
                p,
                axis(a, b),
            )
        rod("Stretcher", (i * 0.19, 0.185, 0.207), (i * 0.19, -0.185, 0.207), 0.014, legwood, p)
        rod("Rail", (0.19, i * 0.19, 0.18), (-0.19, i * 0.19, 0.18), 0.014, walnut, p)
    sub(
        lathe(
            "Saddle",
            (0, 0, 0.45),
            [
                (0.001, -0.015),
                (0.212, -0.014),
                (0.243, -0.004),
                (0.255, 0.012),
                (0.249, 0.027),
                (0.221, 0.033),
                (0.164, 0.021),
                (0.089, 0.018),
                (0.001, 0.018),
            ],
            walnut,
            p,
            n=72,
            sy=0.96,
        )
    )

    def back(t):
        a = t * pi
        return (0.237 * cos(a), -0.109 - 0.161 * sin(a) ** 0.59, 0.466 + 0.508 * sin(a) ** 0.78)

    trace("Steam bent back", back, 0.024, legwood, p, 124)
    for i in range(7):
        x = (i - 3) * 0.053
        b = back(math.acos(x / 0.237) / pi)
        a = (x * 0.84, -sqrt(0.215**2 - (x * 0.84) ** 2), 0.457)
        h = (V(b) - V(a)).length
        lathe(
            "Spindle",
            a,
            [
                (r, z * h)
                for r, z in [
                    (0.013, 0),
                    (0.014, 0.1),
                    (0.009, 0.23),
                    (0.009, 0.61),
                    (0.013, 0.66),
                    (0.012, 0.7),
                    (0.008, 0.75),
                    (0.012, 1),
                ]
            ],
            legwood,
            p,
            axis(a, b),
            n=24,
        )
    curve(
        "Stay",
        [(x, -0.214 - 0.04 * cos(x * 6), 0.819 - 0.06 * (x / 0.2) ** 2) for x in [-0.186, -0.103, 0, 0.103, 0.186]],
        0.019,
        walnut,
        p,
    )
    return p


def button(x, y, z, r, m, par=None, rot=None):
    p = group("Button", (x, y, z), rot, par)
    h = 0.28 * r
    cyl("Button", (0, 0, h * 0.46), r, h, m, 0.0007, p, n=24)
    tor("Lip", (0, 0, h), r * 0.84, 0.001, m, p, n=24)
    for s in [-1, 1]:
        cyl("Eye", (0.26 * s * r, 0, h), r * 0.112, 0.0004, espresso, 0, p, n=12)


def notions():
    section("16  •  Notions")
    spool((-0.497, -0.324, 0.78), silk, size=1.27)
    spool((-0.421, -0.338, 0.78), honey, size=0.92, rot=(0, 0, 0.57))
    spool((-0.557, -0.282, 0.78), mint, size=0.91)
    spool((0.272, -0.093, 0.78), night, size=1.19)
    spool((0.333, -0.024, 0.78), cream, size=0.85)
    # Cut crimson thread
    curve(
        "Loose end",
        [
            (-0.49, -0.35, 0.839),
            (-0.459, -0.371, 0.79),
            (-0.409, -0.42, 0.782),
            (-0.274, -0.415, 0.782),
            (-0.26, -0.478, 0.781),
            (-0.317, -0.478, 0.781),
            (-0.291, -0.408, 0.782),
            (-0.174, -0.341, 0.785),
        ],
        0.00089,
        silk,
    )
    for i in range(9):
        x = rand(-0.46, -0.363)
        y = rand(-0.436, -0.38)
        button(x, y, 0.781, rand(0.007, 0.012), R.choice([ivory, mint, gold, berry]), rot=(0, 0, i))
    # sewing box with folded remnants
    b = group("Haberdashery", (-1.287, -0.143, 0.78), (0, 0, 0.046))
    for x in [-0.163, 0.163]:
        box("Sides", (x, 0, 0.067), (0.016, 0.228, 0.134), walnut, 0.004, b)
    for y in [-0.117, 0.117]:
        box("Sides", (0, y, 0.067), (0.342, 0.015, 0.134), walnut, 0.004, b)
    for z in [0.018, 0.12]:
        box("Inlay", (0, -0.125, z), (0.338, 0.002, 0.003), brass, 0, b)
    box("Catch", (0, -0.131, 0.109), (0.044, 0.012, 0.043), brass, 0.004, b)
    cyl("Latch", (0, -0.14, 0.105), 0.008, 0.015, iron, 0.001, b, RX)
    for x, y, m, k in [
        (-0.091, -0.056, night, 1.32),
        (-0.023, -0.055, rust, 1.1),
        (0.057, -0.054, gold, 1.35),
        (0.118, -0.05, mint, 0.97),
        (-0.105, 0.03, gold, 1.08),
        (0.01, 0.032, silk, 1.62),
        (0.105, 0.044, cream, 1.5),
    ]:
        spool((x, y, 0.093), m, b, k)
    # tailor's chalk and jar of buttons
    b = group("Button jar", (-1.135, -0.367, 0.781), (0, 0, 0.13))
    lathe(
        "Pressed glass",
        (0, 0, 0),
        [
            (0, 0),
            (0.06, 0),
            (0.064, 0.003),
            (0.065, 0.011),
            (0.065, 0.142),
            (0.062, 0.15),
            (0.051, 0.156),
            (0.051, 0.177),
            (0.047, 0.177),
            (0.047, 0.154),
            (0.061, 0.141),
            (0.061, 0.01),
            (0, 0.01),
        ],
        glass,
        b,
    )
    for k in range(3):
        tor("Lip", (0, 0, 0.157 + 0.006 * k), 0.051, 0.002, glass, b)
    for i in range(88):
        a = R.random() * tau
        r = rand(0.026, 0.05)
        button(
            r * cos(a),
            r * sin(a),
            rand(0.013, 0.111),
            rand(0.009, 0.014),
            R.choice([berry, ivory, mint, cream, brass, peach]),
            b,
            (rand(0, pi), rand(-1, 1), a),
        )
    for i in range(5):
        button(
            -1.329 + 0.084 * cos(i * 2.38),
            -0.393 + 0.038 * sin(i * 2.38),
            0.781,
            0.014,
            R.choice([mint, ivory, berry]),
        )


def tape():
    section("17  •  Inches")
    path = [
        (0.196, -0.204, 0.785),
        (0.239, -0.27, 0.789),
        (0.334, -0.287, 0.79),
        (0.353, -0.355, 0.788),
        (0.28, -0.416, 0.79),
        (0.16, -0.483, 0.786),
        (0.129, -0.569, 0.754),
        (0.099, -0.665, 0.692),
        (0.096, -0.689, 0.532),
        (0.132, -0.694, 0.381),
        (0.139, -0.668, 0.275),
    ]
    pts = [V(a) for a in path]
    from mathutils.geometry import interpolate_bezier

    arr = []
    for i, (a, b) in enumerate(zip(pts, pts[1:])):
        c = a + (b - pts[max(i - 1, 0)]) * 0.167
        d = b + (a - pts[min(i + 2, len(pts) - 1)]) * 0.167
        arr.extend(interpolate_bezier(a, c, d, b, 42)[:-1])
    import bisect

    dist = [0]
    for a, b in zip(arr, arr[1:]):
        dist.append(dist[-1] + (b - a).length)

    def point(t):
        s = max(0, min(0.999999, t)) * dist[-1]
        i = min(len(arr) - 2, max(0, bisect.bisect(dist, s) - 1))
        return arr[i].lerp(arr[i + 1], (s - dist[i]) / (dist[i + 1] - dist[i]))

    def fn(t, w, d=0):
        u = (point(t + 0.001) - point(t - 0.001)).normalized()
        q = 0.5 + 0.5 * tanh((t - 0.538) * 27)
        n = V((0, -q, 1 - q))
        side = n.cross(u).normalized()
        side = Matrix.Rotation(0.37 * sin(19 * t) * q, 3, u) @ side
        return point(t) + side * w * 0.013 + u.cross(side) * d

    thick(grid("Tape", lambda u, v: fn(v, 1 - 2 * u), 3, 280, honey), 0.001)
    markings = []
    for i in range(int(dist[-1] / 0.003175)):
        t = i * 0.003175 / dist[-1]
        h = [0.4, 0.8, 0.63, 0.8, 0.09, 0.8, 0.63, 0.8][i % 8]
        markings.append([fn(t, -1, 0.0008), fn(t, -h, 0.0008)])
        if i % 8 == 0:
            x = (fn(t, 1) - fn(t, -1)).normalized()
            y = (point(t + 0.001) - point(t - 0.001)).normalized()
            a = Matrix((x, y, x.cross(y))).transposed().to_euler()
            label(str(36 - i // 8), fn(t, 0.39, 0.00086), 0.0094, ink, rot=a, font="NimbusSans-Bold")
    lines("Eighths", markings, 0.00058, ink, res=1)
    thick(grid("Ferrule", lambda u, v: fn(0.989 + 0.011 * v, 1 - 2 * u, 0.001), 2, 3, brass), 0.0016)


mint = material("Spearmint enamel", "48918a", 0.29, 0.24, **{"Coat Weight": 0.27})
ink = material("Blue ink", "163141", 0.6)
ocean = material("Hand painted glaze", "16566a", 0.27)


def clock():
    section("10  •  Past two")
    p = group("Alarm", (0.224, 0.251, 0.915), (rad(-6), 0, rad(8)))
    # lacquer case
    p.scale = (0.89,) * 3
    cyl("Casing", (0, 0, 0), 0.119, 0.085, mint, 0.014, p, RX, 96)
    cyl("Dial", (0, -0.046, 0), 0.107, 0.006, paper, 0.003, p, RX, 96)
    for y, r, d, m in [
        (-0.042, 0.112, 0.006, brass),
        (-0.049, 0.103, 0.004, gold),
        (-0.05, 0.069, 0.0006, ink),
        (0.039, 0.107, 0.004, brass),
    ]:
        tor("Bezel", (0, y, 0), r, d, m, p, RX)
    a = group("Dial", (0, -0.05, 0), RX, p)
    for i in range(60):
        t = i * tau / 60
        box(
            "Minute",
            (0.096 * sin(t), 0.096 * cos(t), 0),
            (0.002 if i % 5 else 0.003, 0.004 if i % 5 else 0.008, 0.0008),
            ink,
            0,
            a,
            (0, 0, -t),
        )
        if i % 5 == 0:
            label(
                str(int(i / 5) or 12),
                (0.081 * sin(t), 0.081 * cos(t), 0.0004),
                0.028,
                ink,
                a,
                (0, 0, 0),
                "C059-Bold",
            )
    label("Etoile", (0, 0.036, 0.0004), 0.015, ink, a, (0, 0, 0), "Z003-MediumItalic")
    for i, (h, length, w, m) in enumerate(
        [(2.53, 0.06, 0.005, ink), (6.25, 0.088, 0.003, ink), (9.73, 0.092, 0.0012, berry)]
    ):
        t = h * tau / 12
        hand = group("Hands", (0, 0, 0.002 + 0.001 * i), (0, 0, -t), a)
        curve(
            "Hand",
            [(0, -0.016, 0, 0.5), (0, 0.014, 0, 0.64), (0, length * 0.68, 0, 1), (0, length, 0, 0.09)],
            w,
            m,
            hand,
            soft=False,
        )
    cyl("Pin", (0, 0, 0.008), 0.007, 0.006, brass, 0.001, a)
    for s in [-1, 1]:
        rod("Foot", (s * 0.05, 0.001, -0.085), (s * 0.083, -0.016, -0.144), 0.01, brass, p, 0.003)
        foot = group("Bell", (s * 0.069, 0, 0.118), (0, s * 0.57, 0), p)
        cyl("Rod", (0, 0, 0), 0.004, 0.114, brass, 0, foot)
        lathe(
            "Dome",
            (0, 0, 0),
            [
                (0.058, 0.002),
                (0.06, 0.005),
                (0.059, 0.011),
                (0.05, 0.025),
                (0.037, 0.037),
                (0.021, 0.043),
                (0, 0.045),
            ],
            brass,
            foot,
        )
        tor("Bell rim", (0, 0, 0.005), 0.059, 0.002, gold, foot)
        ball("Cap", (0, 0, 0.05), (0.009, 0.009, 0.006), brass, foot)
    rod("Tapper", (0, 0, 0.103), (0.01, 0, 0.15), 0.003, brass, p)
    cyl("Hammer", (0.01, 0, 0.153), 0.01, 0.026, brass, 0.003, p, RY)
    trace("Handle", lambda t: (0.063 * cos(t * pi), 0.018, 0.154 + 0.062 * sin(t * pi)), 0.0036, brass, p)
    cyl("Alarm off", (0, 0, 0.117), 0.014, 0.016, ivory, 0.002, p)


def tea():
    section("11  •  Strong tea")
    p = group("Blue willow", (-0.135, 0.116, 0.781), (0, 0, rad(-21)))
    lathe(
        "Saucer",
        (0, 0, 0),
        [
            (0, 0),
            (0.059, 0),
            (0.096, 0.012),
            (0.105, 0.019),
            (0.105, 0.022),
            (0.101, 0.023),
            (0.082, 0.018),
            (0.061, 0.009),
            (0.03, 0.007),
            (0, 0.007),
        ],
        ivory,
        p,
        n=80,
    )
    for r, z in [(0.103, 0.023), (0.096, 0.022), (0.087, 0.019)]:
        tor("Rule", (0, 0, z), r, 0.0014, ocean, p)
    sub(
        lathe(
            "Cup",
            (0, 0, 0),
            [
                (0, 0.007),
                (0.044, 0.007),
                (0.045, 0.011),
                (0.044, 0.017),
                (0.047, 0.02),
                (0.064, 0.028),
                (0.072, 0.079),
                (0.075, 0.111),
                (0.076, 0.118),
                (0.074, 0.12),
                (0.072, 0.118),
                (0.069, 0.073),
                (0.059, 0.034),
                (0.041, 0.024),
                (0, 0.024),
            ],
            ivory,
            p,
        )
    )
    tea = material("Assam", "35150a", 0.14)
    cyl("Tea", (0, 0, 0.085), 0.0695, 0.025, tea, 0.001, p)
    tor("Meniscus", (0, 0, 0.097), 0.0694, 0.0009, tea, p)
    for r, z in [(0.075, 0.115), (0.074, 0.107), (0.065, 0.042), (0.067, 0.049), (0.046, 0.016)]:
        tor("Rule", (0, 0, z), r, 0.0018, ocean, p)
    curve(
        "Handle",
        [(0.069, 0, 0.097), (0.093, 0, 0.108), (0.115, 0, 0.098), (0.115, 0, 0.077), (0.064, 0, 0.041)],
        0.0075,
        ivory,
        p,
    )
    for i in range(15):
        q = group("Cornflower", (0, 0, 0), (0, 0, tau * i / 15), p)
        for k in range(6):
            t = k * tau / 6
            ball(
                "Petal",
                (0.008 * sin(t), -0.07 - 0.001 * cos(t), 0.077 + 0.009 * cos(t)),
                (0.0026, 0.0016, 0.0058),
                ocean,
                q,
                (0, t, 0),
                n=12,
            )
        ball("Heart", (0, -0.071, 0.077), 0.003, gold, q, n=12)
    # tag still dangling
    curve(
        "String",
        [(-0.013, -0.05, 0.098), (0.0, -0.074, 0.12), (0.004, -0.08, 0.115), (0.013, -0.081, 0.067)],
        0.00064,
        thread,
        p,
    )
    box("Tea tag", (0.013, -0.081, 0.054), (0.023, 0.002, 0.025), crayon[2], 0.001, p, (0, -0.14, 0))
    label("T", (0.013, -0.083, 0.054), 0.016, paper, p, (pi / 2, -0.14, 0))
    rod("Spoon", (0.009, -0.086, 0.022), (0.146, -0.046, 0.032), 0.003, tin, p)
    ball("Spoon", (0.001, -0.088, 0.021), (0.022, 0.013, 0.003), tin, p, (0, 0, 0.28))


def shears():
    section("12  •  Dressmaking shears")
    g = group("Shears", (-0.028, -0.293, 0.789), (0, 0, rad(-21)))
    for s in [1, -1]:
        p = group("Blade", (0, 0, s * 0.0014), (0, 0, s * 0.18), g)
        blade = [
            (-0.178, 0.002 * s, 0),
            (-0.166, -0.006 * s, 0),
            (-0.018, -0.014 * s, 0),
            (0.028, -0.009 * s, 0),
            (0.027, 0.003 * s, 0),
        ]
        bevel(thick(mesh("Forged steel", blade, [(0, 1, 2, 3, 4)], tin, p), 0.0026), 0.0008)
        curve(
            "Spine",
            [(-0.178, 0.002 * s, 0.0015), (-0.062, 0.002 * s, 0.0015), (0.025, 0.002 * s, 0.0015)],
            0.0009,
            iron,
            p,
            soft=False,
        )
        w = 0.046 if s == 1 else 0.031
        curve("Shank", [(0.022, 0, 0), (0.047, s * 0.006, 0.001), (0.067, s * 0.022, 0.004)], 0.006, brass, p)
        trace(
            "Bow",
            lambda t: (0.066 + w + w * cos(t * tau), s * 0.024 + 0.027 * sin(t * tau), 0.004),
            0.007,
            iron,
            p,
            n=60,
            loop=True,
        )
    cyl("Screw", (0, 0, 0.004), 0.009, 0.006, brass, 0.001, g)
    box("Slot", (0, 0, 0.007), (0.013, 0.002, 0.0006), iron, 0, g, (0, 0, 0.3))


def pins():
    section("13  •  Pins")
    g = group("Tomato", (0.123, -0.077, 0.783), (0, 0, 0.61))

    def tomato(u, v):
        r = 0.067 * (0.87 + 0.13 * (0.5 - 0.5 * cos(8 * tau * u)) ** 0.27) * sin(pi * v) ** 0.72
        return V((r * cos(u * tau), r * sin(u * tau), 0.04 - 0.044 * cos(pi * v) + 0.006 * cos(3 * pi * v)))

    sub(grid("Pincushion", tomato, 112, 32, red, g, True))
    fern = wool("Leaves", "233424", "647838")
    for i in range(8):
        trace("Cords", lambda t: tomato(i / 8, t), 0.0012, fern, g)
        a = (i + 0.44) / 8
        ball("Sepal", tomato(a, 0.91) + V((0, 0, 0.004)), (0.021, 0.008, 0.003), fern, g, (0, 0.16, tau * a))
    cyl("Stalk", (0, 0, 0.081), 0.005, 0.016, fern, 0.002, g)
    for i in range(24):
        v = rand(0.612, 0.94)
        q = tomato(R.random(), v)
        end = q + (q - V((0, 0, 0.032))).normalized() * rand(0.024, 0.059)
        rod("Steel pin", q, end, 0.00068, tin, g, n=8)
        ball("Glass head", end, rand(0.003, 0.0046), R.choice([mint, gold, ivory, berry, peach]), g, n=12)


def work():
    section("14  •  Paper pattern")
    p = group("Instructions", (-0.093, -0.249, 0.781), (0, 0, 0.091))
    for i in [0, 1]:
        box("Tissue", (0, 0, i * 0.0014), (0.44, 0.283, 0.0012), paper, 0.0004, p, (0, 0, i * -0.12))

    def pattern(t, d=0):
        return (-0.035 + 0.143 * cos(t * tau) + d, -0.02 + 0.104 * sin(t * tau) + 0.014 * cos(3 * t * tau), 0.0025)

    trace("Seam line", pattern, 0.00087, ink, p, n=100, loop=True)
    stitch(lambda t: pattern(t, 0.011), 92, ink, p, 0.00055)
    label("B", (-0.136, 0.009, 0.003), 0.037, ink, p, (0, 0, 0))
    label("CUT TWO", (-0.124, -0.016, 0.003), 0.012, ink, p, (0, 0, 0), "NimbusMonoPS-Bold")
    for y in [0.109, 0.099]:
        box("Print", (0, y, 0.0025), (0.402, 0.0009, 0.0003), ink, 0, p)
    for i in range(4):
        x = -0.23 + i * 0.056
        y = -0.106 + rand(-0.022, 0.006)
        star(
            lambda u, v, d: (x + u, y + v, 0.783 + d + i * 0.0004), rand(0.018, 0.036), honey, None, 5, rand(0, pi)
        )
    for x, y, r in [
        (0.119, -0.108, 0.032),
        (0.297, -0.198, 0.024),
        (0.246, -0.255, 0.035),
        (-0.335, -0.32, 0.032),
        (-0.359, -0.399, 0.023),
    ]:
        star(lambda u, v, d: (x + u, y + v, 0.782 + d), r, honey, None, 5, rand(0, pi))
    shears()
    clock()
    tea()
    pins()


def pane():
    section("08  •  Last lights on")
    # Atmospheric perspective via a distinct palette for each row of rooftops
    city = [
        glow("Slates " + str(i), c, 0.94) for i, c in enumerate(["0b192d", "102741", "163554", "1a405f", "275677"])
    ]
    lights = [
        glow("Across the street " + str(i), c, k)
        for i, (c, k) in enumerate(
            [("ee9046", 2.7), ("ffce83", 4.1), ("689ab4", 1.2), ("24547a", 1), ("fb9855", 0.8)]
        )
    ]
    for j in [2, 1, 0]:
        y = 4.9 + j * 4.5
        x = -8.4 - j * 4
        while x < 0:
            w = rand(0.9, 2.2)
            h = rand(0.9, 1.84) + 0.36 * j
            m = city[j + R.randrange(2)]
            box("Terrace", (x, y, h - 2), (w, 0.66, 4), m)
            box("Eave", (x, y - 0.34, h), (w + 0.04, 0.14, 0.066), m)
            box("Pitched roof", (x, y - 0.09, h + 0.13), (w, 0.76, 0.045), m, 0.004, rot=(0.51, 0, 0))
            for k in range(2):
                if rand(0, 1) < 0.64:
                    X = x + rand(-0.39, 0.39) * w
                    z = h + rand(0.36, 0.72)
                    box("Chimney", (X, y + 0.06, z - 0.242), (0.147, 0.2, 0.55), m)
                    box("Flue", (X, y + 0.06, z + 0.032), (0.186, 0.218, 0.036), m)
            for row in range(4):
                for col in range(3):
                    if rand(0, 1) > 0.45:
                        continue
                    mm = R.choice(lights + [city[j], city[j], lights[3], lights[3]])
                    X = x + w * ((col + 0.5) / 3 - 0.5)
                    z = h - 0.304 - row * 0.47
                    box("Distant window", (X, y - 0.336, z), (0.149, 0.012, 0.244), mm)
                    box("Bar", (X, y - 0.348, z), (0.018, 0.01, 0.245), m)
                    box("Bar", (X, y - 0.348, z + 0.035), (0.15, 0.01, 0.024), m)
            x += w + 0.018
    for i in range(26):
        ball(
            "Street lamp",
            (rand(-7, -1.9), rand(3, 6), rand(0.34, 1.14)),
            rand(0.008, 0.038),
            R.choice(lights),
            n=12,
        )
    for k in range(2):
        trace(
            "Telephone line",
            lambda t: (-6 + t * 6, 3.4, 1.88 + 0.065 * k + 0.52 * (t - 0.26) ** 2),
            0.004,
            city[0],
            n=56,
        )

    # Thin-film window, wiping marks and gravity streaks
    def windowmat(name, fac, rough):
        m = material(name, "92b4ce", rough, 0.76)
        out = m.node_tree.nodes.get("Material Output")
        t = node(m, "BsdfTransparent")
        n = node(m, "MixShader")
        setin(m, n, 0, fac)
        setin(m, n, 1, t.outputs[0])
        setin(m, n, 2, pbr(m).outputs[0])
        setin(m, out, "Surface", n.outputs[0])
        return m, n

    win, n = windowmat("Weathered pane", 0.23, 0.24)
    uv = node(win, "TexCoord").outputs["Object"]
    wet = noise(win, vm(win, uv, "MULTIPLY", (7, 1, 0.32)), 12, 4, 0.48)
    bump(win, wet, 0.0005, 0.28)
    setin(win, n, 0, ramp(win, wet, [(0.16, "474747"), (0.77, "999999")]))
    mesh(
        "Single glazing",
        [(-1.9, 0.842, 0.8), (-0.46, 0.842, 0.8), (-0.46, 0.842, 2.4), (-1.9, 0.842, 2.4)],
        [(0, 1, 2, 3)],
        win,
    )
    dew = material("Rain", "a7d4f6", 0.09, 0.18, **{"Transmission Weight": 0.69, "IOR": 1.333})
    streak, _ = windowmat("Rain trail", 0.33, 0.15)
    pts = []
    for i in range(860):
        x = rand(-1.891, -0.46)
        z = rand(0.82, 2.23)
        r = 0.0008 + 0.0058 * R.random() ** 3
        f = rand(1, 1.56)
        ball("Rain", (x, 0.846, z), (r, r * 0.64, r * f), dew, n=10)
        if r > 0.0056:
            pts.append(
                [
                    (x + 0.0015 * sin(j * 1.6 + i), 0.847, z + j * 0.014, rand(0.27, 0.69))
                    for j in range(R.randint(4, 15))
                ]
            )
    lines("Runoff", pts, 0.0017, streak, res=1)
    # soft blue drapery pulled to one side
    drape = wool("Cotton curtain", "153544", "34626b", 0.24)
    for s in [-1, 1]:

        def drop(u, t):
            b = exp(-(((t - 0.64) / 0.186) ** 2))
            w = (0.54 - 0.438 * b) if s == -1 else (0.19 - 0.128 * b)
            return (
                (-1.895 if s == -1 else -0.46) - s * w * u + 0.025 * cos(t * 6),
                0.58
                + 0.073 * b
                + (0.041 - 0.034 * b) * sin(29 * u + 1.41 * t)
                + 0.014 * cos(16 * u - 3 * t)
                - 0.061 * t**4,
                2.28 - 1.609 * t + 0.048 * cos(u * 12 + 0.76) * t**9 + 0.094 * u * t**4,
            )

        sub(thick(grid("Tied curtain", drop, 80, 32, drape), 0.003))
        for u in [0.94, 0.968]:
            trace("Stripe", lambda t: V(drop(u, t)) + V((0, -0.003, 0)), 0.002, flax)
        for t in [0.615, 0.628, 0.64, 0.652]:
            x, y, z = drop(0.5, t)
            tor("Tie back", (x, y, z), 0.076 if s < 0 else 0.055, 0.008, flax)
        curve("Cord", [drop(0.98, 0.63), drop(1, 0.649), (x - s * 0.035, 0.518, 1.251)], 0.005, flax)
        lathe(
            "Tassel",
            (x - s * 0.035, 0.518, 1.251),
            [(0.023, -0.082), (0.014, -0.042), (0.009, -0.034), (0.015, -0.024), (0.013, -0.01), (0.002, 0)],
            flax,
        )


def wallpaper():
    section("09  •  Block print")
    pigment = texture("Faded ink", "254d4b", "46726a", 7, 0.82, 160, 0.0005)
    vv = []
    ff = []

    def leaf(a, b, r, m=1):
        k = V(b) - V(a)
        t = V((k.y, -k.x)).normalized()
        start = len(vv)
        for i in range(9):
            u = i / 8
            for side in [-1, 1]:
                X, Z = V(a) + k * u + t * r * sin(pi * u) ** 0.82 * (side + 0.52 * m)
                vv.append((X, 0.7994, Z))
            if i:
                ff.append((start + 2 * i - 2, start + 2 * i - 1, start + 2 * i + 1, start + 2 * i))

    for i in range(-4, 14):
        for j in range(11):
            x = 0.152 * i + 0.076 * (j % 2)
            z = 0.834 + 0.146 * j
            if x < -0.421:
                continue
            leaf((x, z - 0.037), (x, z + 0.014), 0.00095, 0)
            leaf((x, z), (x, z + 0.043), 0.0073, 0)
            for s in [-1, 1]:
                leaf((x, z - 0.026), (x + s * 0.025, z - 0.004), 0.006, -s)
                leaf((x, z - 0.009), (x + s * 0.021, z + 0.02), 0.005, s)
            leaf((x - 0.002, z + 0.055), (x + 0.002, z + 0.055), 0.002, 0)
    mesh("Sprigs", vv, ff, pigment, smooth=False)


# Nursery drawing. Broken wax marks built of overlapping splines
crayon = [
    material("Wax pencil " + str(i), c, 0.83)
    for i, c in enumerate(["31201e", "ec5713", "c72c17", "13456d", "dd8811", "297c63", "ed827b", "6f4642"])
]
berry = material("Lacquer • berry", "b81619", 0.19)


def art():
    section("07  •  The commission")
    artpaper = texture("Sugar paper", "d6c395", "fff9db", 18, 0.84, 560, 0.0003)
    p = group("Request", (-0.057, 0.753, 1.355), (pi / 2, rad(-4.8), 0))

    def pos(x, y, d=0):
        # sheet 360 x 426 mm
        return V(
            (
                x * 0.001,
                y * 0.001,
                0.004 * (x / 180) ** 2
                + 0.009 * ((213 - y) / 426) ** 3
                + 0.024 * max(0, (x - y - 242) / 151) ** 3
                + d,
            )
        )

    thick(grid("A page", lambda u, t: pos(360 * u - 180, 426 * t - 213), 54, 48, artpaper, p), 0.001)

    def pen(pts, c=0, w=1.7, z=0.0013, closed=False, passes=2):
        path = []
        for rep in range(passes):
            path.append([])
            for a, b in zip(pts, pts[1:] + pts[: int(closed)]):
                n = 1 + int((V(a) - V(b)).length / 7)
                for i in range(n):
                    x, y = V(a).lerp(V(b), i / n)
                    path[-1].append(
                        (*pos(x + rand(-0.6, 0.6), y + rand(-0.65, 0.65), z + rand(0, 0.00015)), rand(0.56, 1.3))
                    )
            if not closed:
                path[-1].append(pos(*pts[-1], z))
        lines("Oil crayon", path, 0.001 * w, c if type(c) != int else crayon[c], p, closed, False, 1)

    def fill(poly, c, slope=0.33, step=3.1):
        # hatching clipped to a hand-drawn outline
        pts = [(x, y - x * slope) for x, y in poly]
        lo = min(x[1] for x in pts)
        hi = max(x[1] for x in pts)
        while lo < hi:
            xs = sorted(
                a + (lo - b) * (x - a) / (y - b)
                for (a, b), (x, y) in zip(pts, pts[1:] + pts[:1])
                if min(b, y) <= lo < max(b, y)
            )
            for a, b in zip(xs[::2], xs[1::2]):
                pen(
                    [(a + rand(-2, 2), lo + a * slope), (b + rand(-3, 3), lo + b * slope + rand(-1, 1))],
                    c,
                    step * 0.49,
                    0.001,
                    passes=1,
                )
            lo += step * rand(0.76, 1.22)
        pen(poly, c, 1.9, 0.0016, True)

    def sparkle(x, y, r, c=4):
        pen(
            [(x + r * sin(i * 4 * pi / 5 + 0.25), y + r * cos(i * 4 * pi / 5 + 0.25)) for i in range(5)],
            c,
            1.6,
            0.004,
            True,
        )

    def heart(x, y, r):
        fill(
            [
                (x + r * u, y + r * v)
                for u, v in [
                    (-1, 0.4),
                    (-0.87, 0.89),
                    (-0.41, 0.97),
                    (0, 0.44),
                    (0.31, 0.98),
                    (0.79, 0.91),
                    (0.92, 0.44),
                    (0.82, 0.12),
                    (0.1, -1),
                ]
            ],
            2,
            -0.23,
        )

    # fox at the end of the woods
    for x, y, h in [(-129, -91, 101), (-93, -99, 58), (118, -107, 120), (145, -94, 55)]:
        pen([(x, y), (x + 2, y + h)], 7, 2)
        for i in range(6):
            q = y + h * (0.22 + i * 0.13)
            w = (7 - i) * h * 0.039
            pen([(x - w, q - 7), (x + 1, q + 9), (x + w, q - 11)], 5, 2)
    pen([(-152, -105), (-80, -109), (18, -107), (100, -114), (158, -107)], 5)
    for i in range(8):
        pen([(rand(-155, 140), -120 - i), (rand(-130, 150), -110 - i)], 5, 0.7)
    for s in [-1, 1]:
        pen([(s * 22, -69), (s * 19, -106), (s * 37, -106)], 0, 3.4)
    fill([(0, 43), (-27, 19), (-51, -39), (-76, -80), (-22, -85), (12, -82), (75, -86), (53, -19), (30, 26)], 2)
    for x, y, r in [(3, 1, 12), (-32, -48, 10), (32, -37, 12), (0, -65, 10)]:
        sparkle(x, y, r, thread)
    pen([(-66, -75), (10, -77), (69, -75)], 4, 2.8, 0.004)
    fox = [(-3, 17), (-67, 58), (-72, 136), (-24, 105), (21, 106), (64, 149), (67, 64), (4, 18)]
    fill(fox, 1, -0.42)
    for s in [-1, 1]:
        pen([(s * 40, 103), (s * 60, 124), (s * 57, 92), (s * 42, 101)], 2, 2.7, 0.003)
        pen([(s * 13, 75), (s * 23, 67), (s * 32, 68), (s * 39, 76)], 0, 2.3, 0.003)
        pen([(s * 14, 51), (s * 79, 67)], 0, 1, 0.003)
        pen([(s * 10, 49), (s * 79, 49)], 0, 1, 0.003)
    pen([(-9, 53), (8, 54), (0, 44), (-9, 53), (4, 52)], 0, 2.6, 0.003)
    pen([(0, 43), (1, 38), (-8, 36), (-13, 40)], 0, 1.2, 0.003)
    sparkle(-4, 91, 11, thread)
    for x, y, r in [
        (-96, 92, 15),
        (-41, 161, 13),
        (94, 139, 13),
        (145, 49, 15),
        (-136, 135, 13),
        (34, 170, 10),
        (-127, 32, 9),
    ]:
        sparkle(x, y, r)
    pen([(145, 121), (103, 98), (84, 86), (112, 88), (86, 86), (96, 106)], 3)
    # unsteady block letters
    abc = {
        "M": [[(0, 0), (1, 26), (11, 10), (20, 25), (21, 1)]],
        "A": [[(0, 0), (10, 26), (20, 0)], [(4, 9), (17, 10)]],
        "E": [[(18, 26), (1, 25), (0, 0), (19, 0)], [(0, 13), (15, 12)]],
        "F": [[(0, 0), (0, 25), (18, 26)], [(0, 12), (15, 13)]],
        "O": [[(10, 27), (1, 22), (0, 5), (9, -1), (19, 3), (20, 19), (15, 26), (9, 27)]],
        "R": [[(0, 0), (1, 27), (17, 25), (19, 19), (16, 14), (3, 13), (19, 0)]],
        "!": [[(4, 26), (3, 8)], [(3, 2), (3, 0)]],
    }

    def write(msg, x, y, size):
        for c in msg:
            h = rand(0.91, 1.15) * size
            if c in abc:
                for path in abc[c]:
                    pen([(x + u * size + v * 0.04, y + v * h) for u, v in path], 3, 1.5 * size)
            x += 26 * size
            y += rand(-2, 2)

    write("ME!", 99, 114, 0.9)
    write("FOR MAMA", -135, -179, 1.1)
    heart(118, -163, 17)
    pin(p, 0, 194)
    # ticket, typed on apricot card
    t = group("First performance", (0.299, 0.772, 1.341), (pi / 2, rad(8), 0))
    box("Admission", (0.0, 0, 0), (0.294, 0.172, 0.002), paper, 0.001, t)
    for dy in [-0.077, 0.077]:
        box("Rule", (0, dy, 0.0015), (0.277, 0.002, 0.0003), crayon[2], 0, t)
    label("THE  SCHOOL  PLAY", (0, 0.054, 0.0013), 0.019, crayon[2], t, (0, 0, 0), "NimbusSans-Bold", spacing=1.13)
    label("Woodland", (0, 0.012, 0.0013), 0.048, crayon[3], t, (0, 0, 0), "P052-BoldItalic")
    label("Revue", (0, -0.025, 0.0013), 0.036, crayon[3], t, (0, 0, 0), "P052-BoldItalic")
    label(
        "FRIDAY    •    9 AM      /      ADMIT ONE",
        (0, -0.06, 0.0013),
        0.011,
        crayon[2],
        t,
        (0, 0, 0),
        "NimbusSans-Bold",
    )
    for s in [-1, 1]:
        for i in range(3):
            a = s * 0.115
            w = 0.019 - i * 0.002
            y = -0.034 + i * 0.02
            mesh("Fir", [(a - w, y, 0.0015), (a + w, y, 0.0015), (a, y + 0.041, 0.0015)], [(0, 1, 2)], crayon[5], t)
    pin(t, 99, 65)


def pin(p, x, y):
    x *= 0.001
    y *= 0.001
    cyl("Shaft", (x, y, 0), 0.0015, 0.055, tin, 0, p)
    ball("Thumbtack", (x, y, 0.011), (0.01, 0.01, 0.007), berry, p)


fonts = {}


def label(string, loc, size, mat, par=None, rot=RX, font="C059-Bold", depth=0.0001, spacing=1):
    if font not in fonts:
        f = bpy.data.fonts.load("/usr/share/fonts/opentype/urw-base35/" + font + ".otf")
        f.pack()
        fonts[font] = f
    d = bpy.data.curves.new("Lettering", "FONT")
    d.font = fonts[font]
    d.body = string
    d.size = size
    d.extrude = depth
    d.align_x = "CENTER"
    d.align_y = "CENTER"
    d.resolution_u = 7
    d.space_character = spacing
    return obj(string, d, loc, mat, par, rot)


iron = material("Japanned iron", "0d1114", 0.205, 0.48, **{"Coat Weight": 0.4})
decal = material("Gilt transfer", "ffc462", 0.31, 0.35)
beech = wood("Boxwood", "905128", "fed88b", "Z", 10)
silk = material("Cranberry silk", "b71716", 0.34, **{"Sheen Weight": 0.27})


def spool(loc, mat, par=None, size=1, rot=None):
    g = group("Thread reel", loc, rot, par)
    g.scale = (size,) * 3
    lathe(
        "Boxwood reel",
        (0, 0, 0),
        [
            (0.004, 0),
            (0.021, 0),
            (0.022, 0.0015),
            (0.022, 0.006),
            (0.021, 0.008),
            (0.012, 0.008),
            (0.012, 0.058),
            (0.021, 0.058),
            (0.022, 0.059),
            (0.022, 0.064),
            (0.021, 0.066),
            (0.004, 0.066),
            (0.004, 0),
        ],
        beech,
        g,
        n=36,
    )
    cyl("Floss", (0, 0, 0.032), 0.019, 0.051, mat, 0.0025, g)
    trace(
        "Winding",
        lambda t: (0.019 * cos(t * tau * 33), 0.019 * sin(t * tau * 33), 0.009 + 0.047 * t + 0.001 * sin(147 * t)),
        0.00052,
        mat,
        g,
        1080,
    )
    for i in range(4):
        trace(
            "End",
            lambda t: (
                0.0196 * cos(t * tau),
                0.0196 * sin(t * tau),
                0.016 + i * 0.007 + 0.01 * cos(t * tau + i * 0.09),
            ),
            0.00026,
            mat,
            g,
            48,
        )
    tor("Label", (0, 0, 0.066), 0.013, 0.0027, paper, g, n=28)
    return g


def wheel(loc, p):
    x, y, z = loc
    tor("Flywheel • outer", (x, y, z), 0.099, 0.013, iron, p, RY)
    for dx in [-0.012, 0.012]:
        tor("Polished rim", (x + dx, y, z), 0.101, 0.0038, tin, p, RY)
        tor("Gold ring", (x + dx, y, z), 0.093, 0.0017, brass, p, RY)
    for i in range(6):
        a = i * tau / 6
        rod("Spoke", (x, y, z), (x, 0.1 * cos(a) + y, z + 0.1 * sin(a)), 0.0075, iron, p)
    cyl("Axle", (x - 0.016, y, z), 0.026, 0.118, iron, 0.004, p, RY)
    cyl("Clutch", (x + 0.038, y, z), 0.036, 0.016, tin, 0.003, p, RY)
    cyl("Washer", (x + 0.049, y, z), 0.017, 0.007, brass, 0.002, p, RY)
    cyl("Bolt", (x + 0.054, y, z), 0.01, 0.007, tin, 0.001, p, RY, n=8)
    rod("Hand crank", (x + 0.008, -0.073, z + 0.055), (x + 0.06, -0.073, z + 0.055), 0.008, tin, p)
    ball("Handle", (x + 0.079, -0.073, z + 0.055), (0.037, 0.015, 0.015), legwood, p)


def machine():
    section("06  •  Lockstitch")
    p = group("Hand crank", (-0.647, -0.086, 0.78))
    for z, w, h, d, m, b in [
        (0.009, 0.613, 0.018, 0.313, walnut, 0.006),
        (0.037, 0.602, 0.055, 0.304, walnut, 0.009),
        (0.066, 0.612, 0.014, 0.312, oak, 0.004),
        (0.076, 0.53, 0.013, 0.252, iron, 0.006),
    ]:
        box("Machine bed", (0, 0, z), (w, d, h), m, b, p)
    for i in range(2):
        box("Inlaid brass", (0, -0.152, 0.022 + i * 0.029), (0.575, 0.0012, 0.0016), brass, 0.0004, p)
        box("Inlaid brass", (0.301, 0, 0.022 + i * 0.029), (0.0012, 0.275, 0.0016), brass, 0.0004, p)
        w = 0.251 - 0.005 * i
        h = 0.113 - 0.005 * i
        curve(
            "Lining", [(x, y, 0.083) for x, y in [(-w, -h), (-w, h), (w, h), (w, -h)]], 0.001, decal, p, True, False
        )
    box("Throat plate", (-0.18, -0.012, 0.083), (0.097, 0.163, 0.0016), tin, 0.0006, p)
    # curved arm, section tangent progressing from upright to horizontal
    prof = [
        (0.158, 0.08, 0.078, 0.081, 0),
        (0.158, 0.094, 0.078, 0.081, 0),
        (0.16, 0.099, 0.067, 0.068, 0),
        (0.161, 0.132, 0.055, 0.053, 0),
        (0.161, 0.232, 0.052, 0.048, 0),
        (0.153, 0.267, 0.055, 0.05, 0.38),
        (0.121, 0.298, 0.05, 0.049, 1.03),
        (0.091, 0.307, 0.045, 0.045, pi / 2),
        (0.06, 0.309, 0.044, 0.044, pi / 2),
        (-0.119, 0.309, 0.043, 0.043, pi / 2),
        (-0.145, 0.309, 0.045, 0.045, pi / 2),
        (-0.17, 0.309, 0.048, 0.048, pi / 2),
        (-0.201, 0.309, 0.048, 0.048, pi / 2),
        (-0.212, 0.309, 0.043, 0.043, pi / 2),
        (-0.213, 0.309, 0.001, 0.001, pi / 2),
    ]
    n = 40
    v = [
        (x + r * cos(a) * cos(t), ry * sin(t), z + r * sin(a) * cos(t))
        for x, z, r, ry, a in prof
        for i in range(n)
        for t in [tau * i / n]
    ]
    sub(
        mesh(
            "Gooseneck",
            v,
            [
                (j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i)
                for j in range(len(prof) - 1)
                for i in range(n)
            ],
            iron,
            p,
        ),
        2,
    )
    label("SINGER", (-0.021, -0.044, 0.309), 0.032, decal, p, spacing=1.15)
    for s in [-1, 1]:
        for h in [0.016, 0.019]:
            curve(
                "Gilt",
                [(x, -sqrt(0.044**2 - h * h), 0.309 + h * s) for x in [-0.122, 0.079]],
                0.0009,
                decal,
                p,
                soft=False,
            )
        for dx in [-0.115, 0.073]:
            for k in range(3):
                trace(
                    "Palmette",
                    lambda t: (dx + 0.0095 * cos(t * tau), -0.044, 0.309 + s * (0.004 * k + 0.003 * sin(t * tau))),
                    0.0007,
                    decal,
                    p,
                    n=24,
                )
    for z, r in [(0.092, 0.077), (0.104, 0.068), (0.119, 0.06), (0.128, 0.056)]:
        tor("Gold rim", (0.16, 0, z), r, 0.0013, decal, p)
    cyl("Maker badge", (0.161, -0.051, 0.206), 0.03, 0.005, brass, 0.002, p, RX)
    tor("Maker badge", (0.161, -0.055, 0.206), 0.023, 0.001, iron, p, RX)
    label("S", (0.161, -0.056, 0.206), 0.042, iron, p, font="P052-BoldItalic")
    for z, f in [(0.247, 1), (0.168, -1)]:
        for i in range(7):
            a = (i - 3) * 0.238
            curve(
                "Fans",
                [
                    (0.16, -0.05, z),
                    (0.16 + sin(a) * 0.024, -0.051, z + 0.021 * f),
                    (0.16 + sin(a) * 0.055, -cos(a) * 0.051, z + 0.031 * f),
                ],
                0.0014,
                decal,
                p,
            )
    # head and bobbin tension
    sub(
        lathe(
            "Face plate",
            (-0.18, 0, 0),
            [
                (0, 0.162),
                (0.036, 0.162),
                (0.04, 0.165),
                (0.039, 0.177),
                (0.033, 0.19),
                (0.04, 0.239),
                (0.048, 0.277),
                (0.049, 0.31),
                (0.037, 0.341),
                (0, 0.341),
            ],
            iron,
            p,
        )
    )
    for z, r in [(0.17, 0.0395), (0.181, 0.038), (0.218, 0.039), (0.25, 0.044)]:
        tor("Gilt", (-0.18, 0, z), r, 0.0015, decal, p)
    box("Face plate", (-0.222, 0, 0.256), (0.012, 0.052, 0.15), tin, 0.006, p)
    for x, r, h in [(-0.183, 0.005, 0.037), (-0.161, 0.004, 0.016)]:
        cyl("Foot pressure", (x, 0, 0.35 + h / 2), r, h, tin, 0.001, p)
        cyl("Adjuster", (x, 0, 0.35 + h), r + 0.005, 0.01, brass, 0.002, p)
    cyl("Tension", (-0.171, -0.051, 0.255), 0.024, 0.022, tin, 0.005, p, RX)
    for y in [-0.056, -0.065, -0.073]:
        cyl("Discs", (-0.171, y, 0.255), 0.015, 0.005, brass, 0.001, p, RX)
    cyl("Nut", (-0.171, -0.079, 0.255), 0.009, 0.014, tin, 0.001, p, RX, 8)
    for x in [-0.19, -0.166]:
        cyl("Shaft", (x, -0.012, 0.143), 0.0055, 0.081, tin, 0.001, p)
        cyl("Needle chuck", (x, -0.012, 0.11), 0.009, 0.017, tin, 0.002, p)
    cyl("Needle", (-0.19, -0.012, 0.095), 0.00096, 0.034, tin, 0, p)
    box("Presser foot", (-0.175, -0.012, 0.091), (0.031, 0.021, 0.008), tin, 0.003, p)
    rod("Take up", (-0.199, -0.025, 0.278), (-0.205, -0.065, 0.332), 0.005, tin, p)
    tor("Eye", (-0.205, -0.065, 0.332), 0.007, 0.0028, tin, p, RX)
    rod("Spool pin", (0.079, 0, 0.33), (0.079, 0, 0.449), 0.003, tin, p)
    cyl("Pad", (0.079, 0, 0.354), 0.025, 0.006, oxblood, 0.001, p)
    spool((0.079, 0, 0.356), silk, p, 1.21)
    curve(
        "Upper thread",
        [
            (0.08, -0.024, 0.408),
            (-0.166, -0.034, 0.354),
            (-0.181, -0.065, 0.25),
            (-0.157, -0.065, 0.244),
            (-0.205, -0.065, 0.332),
            (-0.199, -0.044, 0.174),
            (-0.19, -0.013, 0.092),
        ],
        0.001,
        silk,
        p,
        soft=False,
    )
    wheel((0.241, 0, 0.304), p)
    # winding lever
    rod("Bobbin winder", (0.179, -0.04, 0.186), (0.203, -0.094, 0.246), 0.009, tin, p)
    cyl("Rubber drive", (0.219, -0.094, 0.246), 0.025, 0.016, black, 0.005, p, RY)
    cyl("Bobbin", (0.191, -0.094, 0.246), 0.014, 0.025, brass, 0.002, p, RY)
    fabric(p)


def fabric(p):
    # Piecework. Hem snaking over the edge of the table
    def point(u, t):
        d = t * 1.02 - 0.215
        x = -0.19 + 0.048 * sin(5 * t) - 0.036 + 0.067 * t + (u - 0.5) * (0.162 + 0.34 * t)
        h = (0.021 + 0.015 * sin(x * 48 + 6 * t) + 0.006 * sin(112 * x - 5 * t) + 0.009 * cos(21 * x - 6 * t)) * (
            0.17 + 0.83 * t
        )
        bend = pi / 2 * min(1, max(0, (d - 0.394) / 0.07854))
        y = -min(0.394, d) - (0.05 + h) * sin(bend)
        z = (
            0.003
            + 0.084 * (1 - tanh((d - 0.192) * 42)) / 2
            - 0.05 * (1 - cos(bend))
            - max(d - 0.47254, 0)
            + h * cos(bend)
        )
        if d > 0.472:
            l = (d - 0.472) / 0.355
            y += 0.013 * l * sin(14 * u + 3 * t) - l * l * 0.024
            z += l * l * (0.064 * cos(5 * u + 2.6) - 0.018 * sin(12 * u))
        return V((x, y, z))

    sub(thick(grid("Cloth under needle", point, 70, 120, rust, p), 0.003))
    for u in [0.018, 0.982]:
        stitch(
            lambda t: point(u, t) + V((0, -0.002 if t > 0.588 else 0, 0.002 if t < 0.66 else 0)),
            113,
            thread,
            p,
            0.0011,
        )
    trace("Hem", lambda u: point(u, 0.985) + V((0, -0.002, 0)), 0.0026, honey, p, 120)
    for i in range(3):
        star(
            lambda x, z, d: point(0.2 + i * 0.3 + x / 0.468, 0.92 - z / 1.02) + V((0, -0.003 - d, 0)),
            0.024,
            honey,
            p,
            5,
            0.23 * i,
        )


honey = wool("Golden appliqué", "eda227", "ffda5c", 0.34)
peach = wool("Rose flannel", "c94c38", "ff9772", 0.23)
flax = wool("Linen form", "95714a", "e4bd81")
oxblood = wool("Wine binding", "570d16", "aa1f0b")
thread = material("Buttermilk floss", "ffe0a1", 0.6)
espresso = wool("Embroidery • bittersweet", "140e13", "2b1413", 0.05)


def patch(name, fn, outline, mat, par, layers=5, dome=0.002):
    # appliqué with a slightly padded middle
    v = [fn(0, 0, dome)]
    n = len(outline)
    for i in range(1, layers + 1):
        u = i / layers
        v.extend(fn(x * u, y * u, dome * (1 - 0.91 * u**4)) for x, y in outline)
    f = [(0, 1 + j, 1 + (j + 1) % n) for j in range(n)]
    for i in range(layers - 1):
        a = i * n + 1
        f.extend((a + j, a + n + j, a + n + (j + 1) % n, a + (j + 1) % n) for j in range(n))
    return mesh(name, v, f, mat, par)


def star(fn, r, mat, par, points=5, angle=0, ratio=0.48):
    shape = [
        (sin(i * pi / points + angle) * k * r, cos(i * pi / points + angle) * k * r)
        for i in range(2 * points)
        for k in [1 if i % 2 == 0 else ratio]
    ]
    o = patch("Star", fn, shape, mat, par, 5, r * 0.1)
    thick(o, 0.0015)
    return shape


def cape():
    section("04  •  Small hours")
    form = group("Size six", (0.862, -0.055, 0), (0, 0, rad(-14)))
    lathe(
        "Stand",
        (0, 0, 0),
        [
            (0, 0.008),
            (0.14, 0.008),
            (0.148, 0.02),
            (0.147, 0.034),
            (0.136, 0.04),
            (0.134, 0.048),
            (0.078, 0.061),
            (0.06, 0.083),
            (0.053, 0.105),
            (0.037, 0.112),
            (0.029, 0.148),
            (0.041, 0.168),
            (0.04, 0.181),
            (0.029, 0.191),
            (0.024, 0.33),
            (0.035, 0.376),
            (0.046, 0.386),
            (0.041, 0.405),
            (0.026, 0.424),
            (0.03, 0.7),
        ],
        legwood,
        form,
    )
    for z, r in [(0.044, 0.134), (0.178, 0.04), (0.39, 0.045)]:
        tor("Brass ring", (0, 0, z), r, 0.0035, brass, form)
    sub(
        lathe(
            "Tailor’s dummy",
            (0, 0, 0),
            [
                (0, 0.581),
                (0.143, 0.581),
                (0.153, 0.607),
                (0.128, 0.765),
                (0.147, 0.905),
                (0.19, 1.014),
                (0.174, 1.053),
                (0.092, 1.084),
                (0.074, 1.109),
                (0.074, 1.211),
                (0.067, 1.242),
                (0, 1.243),
            ],
            flax,
            form,
            sy=0.73,
        )
    )
    for z in [1.195, 1.213]:
        tor("Heel of finial", (0, 0, z), 0.069, 0.01, legwood, form).scale.y = 0.78

    def capept(a, t, d=0):
        # angle to the centre front, distance down the skirt
        z = (
            1.103
            - 0.68 * t
            + 0.018 * sin(a * 4 + 0.91) * t * t
            + 0.014 * cos(a * 8 + 1) * t**4
            + 0.015 * sin(a * 3) * t
        )
        z += 0.025 * cos(2 * a) * sin(t * pi) ** 2
        folds = (
            0.037 * cos(13 * a + 0.73 + 1.8 * t)
            + 0.011 * cos(26 * a + 1 + 3 * t)
            + 0.024 * sin(9 * a - 1.3 * t + 1)
            + 0.011 * cos(18 * a - 2 * t)
            + 0.009 * sin(5 * a + 1.1)
        )
        r = (
            0.098
            + 0.105 * (1 - exp(-t * 11))
            + 0.207 * t
            + folds * (0.23 + 0.77 * t)
            + 0.01 * sin(4 * a + 6 * t)
            + d
        )
        return V((r * sin(a), -r * cos(a) * (0.72 + 0.16 * t), z))

    def gap(t):
        return 0.038 + 0.19 * t - 0.045 * sin(t * pi)

    def cp(u, t, d=0):
        return capept(gap(t) + u * (tau - 2 * gap(t)), t, d)

    # second layer of dark lining
    for d, m in [(0, red), (-0.007, night)]:
        thick(grid("Circular cloak", lambda u, v: cp(1 - u, v, d), 296, 56, m, form), 0.004)
    for e in [0, 1]:
        trace("Binding", lambda t: cp(e, t, -0.002), 0.007, oxblood, form)
        stitch(lambda t: cp(0.006 if not e else 0.994, t, 0.005), 68, honey, form, 0.0013)
    trace("Turned edge", lambda u: cp(u, 1, -0.002), 0.006, oxblood, form, 380)
    for h in [0.96, 0.97]:
        trace("Gold soutache", lambda u: cp(u, h, 0.003), 0.0019, gold, form, 420)
    stitch(lambda u: cp(u, 0.983, 0.004), 233, thread, form, 0.0011)
    for i in range(15):
        t = 0.875 + 0.016 * sin(i * 35)
        a = (i + 0.5) / 15 * (tau - 2 * gap(t)) + gap(t)
        pos = lambda x, z, d: capept(a + x / 0.386, t - z / 0.68, d + 0.004)
        star(pos, 0.029, honey, form, 5, rand(-0.48, 0.48))
        ball("French knot", pos(0, 0, 0.004), 0.0036, brass, form, n=12)
        a += 0.193
        if i != 14:
            star(pos, 0.016, gold, form, 4, 0.05, 0.32)
    for i, (a, t, r) in enumerate(
        [
            (0.614, 0.493, 0.046),
            (1.04, 0.585, 0.032),
            (1.55, 0.45, 0.047),
            (2.04, 0.68, 0.03),
            (-0.53, 0.46, 0.039),
            (-1.1, 0.61, 0.022),
            (-1.86, 0.45, 0.043),
            (0.508, 0.691, 0.023),
            (0.83, 0.32, 0.019),
            (1.24, 0.33, 0.015),
            (-0.46, 0.69, 0.016),
            (-0.765, 0.58, 0.015),
            (1.29, 0.709, 0.02),
        ]
    ):
        pos = lambda x, z, d: capept(a + x / (0.19 + 0.226 * t), t - z / 0.68, d + 0.004)
        star(pos, r, honey, form, 5 if r > 0.025 else 4, sin(i * 9) * 0.48, 0.43 if r > 0.025 else 0.32)
        if i == 0:
            for x, z in [(-0.013, 0.016), (0.013, 0.01), (-0.007, -0.012)]:
                q = pos(x, z, 0.016)
                rod("A pin", q, pos(x - 0.006, z - 0.024, 0), 0.00075, tin, form)
                ball("Pin", q, 0.0057, berry if x < 0 else mint, form)
            q = pos(0.015, -0.009, 0.009)
            curve(
                "Uncut floss",
                [
                    q,
                    (q.x + 0.012, q.y - 0.024, q.z - 0.035),
                    (q.x + 0.022, q.y - 0.073, q.z - 0.097),
                    (q.x + 0.016, q.y - 0.089, q.z - 0.162),
                    (q.x + 0.044, q.y - 0.098, q.z - 0.198),
                    (q.x + 0.054, q.y - 0.098, q.z - 0.181),
                    (q.x + 0.027, q.y - 0.108, q.z - 0.18),
                    (q.x + 0.006, q.y - 0.116, q.z - 0.236),
                ],
                0.0012,
                thread,
                form,
            )
        else:
            ball("French knot", pos(0, 0, 0.006), 0.0036, brass, form, n=12)
    for i in range(65):
        a = rand(0.23, 2.42) * R.choice([-1, 1])
        t = rand(0.3, 0.92)
        ball("Seed stitch", capept(a, t, 0.003), (0.0017, 0.0018, 0.0026), gold, form, n=10)

    # Keep the fine fibres within the two cut edges as they diverge.
    def velvet(u, v):
        t = 0.16 + 0.838 * ((2 * v) % 1)
        a = gap(t) + u * 2.1
        if v > 0.5:
            a = -a
        return capept(a, t, 0.0021), (sin(a), -cos(a), 0.32)

    nap("Cut pile", velvet, red, form, 36000, 0.00031, 0.0026, 42)
    # Ecru scalloped collar, made of overlapping petals
    for i in range(13):
        a = (i + 0.5) * tau / 13

        def leaf(u, v, d=0):
            q = 2 * u - 1
            ang = a + 0.349 * q * (1 - v**2 * 0.57) - 0.061 * v
            t = 0.013 + v * (0.253 - 0.072 * q * q + 0.012 * sin(a * 6))
            return capept(ang, t, 0.012 + 0.017 * (1 - q * q) + 0.007 * v + d)

        sub(thick(grid("Scallop", lambda u, v: leaf(1 - u, v), 14, 13, cream, form), 0.006))
        stitch(lambda u: leaf(u, 0.94, 0.004), 14, honey, form, 0.001)
        trace("Fold", lambda v: leaf(0.5, 0.15 + 0.6 * v, 0.003), 0.0013, thread, form)
    # bow at throat, cords & pompoms
    for s in (-1, 1):
        q = (s * 0.051, -0.266 + 0.022 * s, 0.861 + s * 0.041)
        curve(
            "Tie",
            [(0, -0.132, 1.066), (s * 0.028, -0.192, 1.015), (s * 0.047, -0.242 + 0.016 * s, 0.941), q],
            0.0065,
            honey,
            form,
        )
        ball("Pom pom", q, 0.03, cream, form)
        bobble(q, form)
        tor("Cap", V(q) + V((0, 0, 0.022)), 0.015, 0.0045, brass, form)
        curve(
            "Bow",
            [
                (0.002 * s, -0.143, 1.064),
                (0.071 * s, -0.168, 1.095),
                (0.083 * s, -0.167, 1.065),
                (0.04 * s, -0.173, 1.055),
                (0.003 * s, -0.155, 1.067),
            ],
            0.007,
            honey,
            form,
        )
    ball("Knot", (0, -0.163, 1.065), 0.017, gold, form)
    return form


def hood(form):
    section("05  •  Vulpes vulpes")
    p = group("Fox bonnet", (0, 0, 0), (0, 0, rad(-12)), form)

    # Cap cut higher above the brow than at the nape
    def cap(a, t, d=0):
        a = (a + pi) % tau - pi
        phi = 0.01 + t * (1.81 + 0.80 * (1 - exp(-((a / 0.99) ** 2))))
        k = sin(phi)
        w = 0.224 * k + 0.028 * k**8 + 0.026 * t**12
        h = 1.266 + 0.236 * cos(phi)
        sn = 0.121 * exp(-((a / 0.38) ** 2)) * t**4
        return V(((w + d) * sin(a), -(0.207 * k + d) * cos(a) - sn, h + 0.013 * cos(2 * a) * t**5 + d * cos(phi)))

    thick(grid("Bonnet", lambda u, t: cap(-u * tau, t), 192, 52, rust, p, True), 0.006)

    def pile(u, v):
        a = (u - 0.5) * 4.3
        t = 0.09 + v * 0.904
        return cap(a, t, 0.0029), cap(a, t, 0.011) - cap(a, t)

    nap("Felt nap", pile, rust, p, 39000, 0.00036, 0.0028)
    trace("Top seam", lambda u: cap(pi if u < 0.5 else 0, abs(u - 0.5) * 2, 0.001), 0.0021, oxblood, p, 144)
    for s in [-1, 1]:
        stitch(lambda t: cap(s * 0.018, t, 0.0045), 38, thread, p, 0.00085)

        # ear folded like a banked sail
        def ear(u, t, d=0):
            v = 2 * u - 1
            w = 0.106 * (1 - t**1.46) ** 0.8 + 0.0003
            return V(
                (
                    s * (0.11 + 0.092 * t + w * v - 0.031 * (1 - t) ** 2),
                    -0.024 + 0.059 * t - 0.043 * (1 - t) * v * v - 0.032 * cos(3 * t) + 0.014 * s * v * (1 - t) - d,
                    1.327 + 0.331 * t - 0.062 * (1 - t) * v + 0.013 * cos(2 * v) * (1 - t),
                )
            )

        for start, stop, m in [(0, 0.82, rust), (0.82, 1, night)]:
            sub(thick(grid("Ear", lambda u, t: ear(u, start + t * (stop - start)), 24, 16, m, p), 0.032))

        def inset(u, v, d=0):
            t = 0.28 + v * 0.54 + 0.06 * (2 * u - 1) ** 2 * (1 - v)
            return ear(0.5 + (u - 0.5) * 0.737 * (1 - v**3), t, 0.018 + d)

        sub(thick(grid("Ear lining", lambda u, v: inset(u, v), 16, 18, peach, p), 0.005))
        for e in [0, 1]:
            trace("Ear piping", lambda v: inset(e, v, 0.002), 0.0038, cream, p)
            stitch(lambda v: inset(0.064 + 0.872 * e, v, 0.004), 14, thread, p, 0.001)

        # winter white cheek pieces
        def cheek(t, u, d=0):
            a = 0.024 + u * 1.76
            lo = 0.956 - 0.221 * (sin(u * pi * 0.82) ** 0.79) + 0.042 * u
            return cap(s * a, lo + (1 - lo) * t, d + 0.004 + 0.008 * sin(pi * t))

        sub(thick(grid("Ivory cheek piece", lambda u, t: cheek(t, u), 62, 9, cream, p), 0.005))
        stitch(lambda u: cheek(0.11, u, 0.004), 43, rust, p, 0.0012)

        # sleeping embroidered eyes, curved lashes
        def eye(u):
            return cap(s * (0.29 + 0.524 * u), 0.737 + 0.048 * sin(pi * u) - 0.029 * u, 0.006)

        curve(
            "Closed eye",
            [(*eye(i / 16), (0.14 + 0.96 * sin(pi * i / 16) ** 0.51)) for i in range(17)],
            0.0078,
            espresso,
            p,
            False,
            False,
        )
        for u in [0.79, 0.92]:
            q = eye(u)
            curve(
                "Lash",
                [
                    (*q, 0.87),
                    (*(q + V((0.013 * s, 0.004, 0.008))), 0.65),
                    (*(q + V((0.018 * s, 0.008, 0.018))), 0.05),
                ],
                0.003,
                espresso,
                p,
            )
        for i, (u, t) in enumerate([(0.18, 0.45), (0.26, 0.58), (0.27, 0.34), (0.355, 0.43)]):
            q = cheek(t, u, 0.005)
            ball("Freckle", q, 0.0038, espresso, p, n=12)
        # little brass stars at the temples
        for a, t, r in [(0.86, 0.59, 0.019), (1.08, 0.668, 0.011), (0.712, 0.548, 0.007)]:
            star(lambda x, z, d: cap(s * a + x / 0.21, t - z / 0.41, d + 0.005), r, gold, p, 4, 0.18, 0.32)
    trace("Wool edge", lambda u: cap(tau * u, 1, 0), 0.009, cream, p, 264)
    trace("Inner binding", lambda u: cap(tau * u, 1, -0.01) - V((0, 0, 0.007)), 0.006, oxblood, p, 264)
    # rounded triangular nose
    nose = cap(0, 0.997, 0.001)
    sub(
        lathe(
            "Black velvet nose",
            nose,
            [(0.001, -0.021), (0.011, -0.018), (0.041, 0.009), (0.038, 0.026), (0.026, 0.031), (0.001, 0.03)],
            espresso,
            p,
            n=32,
            sy=0.73,
        ),
        2,
    )
    ball("Satin stitch", nose + V((-0.009, -0.024, 0.021)), (0.009, 0.002, 0.003), paper, p)
    star(lambda x, z, d: cap(x / 0.208, 0.553 - z / 0.411, d + 0.006), 0.032, honey, p, 4, 0, 0.34)
    ball("Bead", cap(0, 0.551, 0.012), 0.005, brass, p)


# Assemble the room. The order also fixes the sequence for the seeded details.
room()
table()
lamp()
machine()
hood(cape())
art()
pane()
wallpaper()
work()
notions()
tape()
wrap(chair())
steam()
shoes()
haste()
film()


# Leave node graphs and the camera view ready for inspection.
def layout_nodes(tree):
    edges = {}
    for link in tree.links:
        edges.setdefault(link.to_node, []).append(link.from_node)
    level = {}

    def ranks(n, i):
        if level.get(n, -1) >= i:
            return
        level[n] = i
        for q in edges.get(n, []):
            ranks(q, i + 1)

    for out in tree.nodes:
        if out.type in {"OUTPUT_MATERIAL", "OUTPUT_WORLD"}:
            ranks(out, 0)
    y = {}
    for n in tree.nodes:
        i = level.get(n, 0)
        n.location = (-328 * i, y.get(i, 0))
        y[i] = n.location.y - (710 if n.type == "BSDF_PRINCIPLED" else 405)


for mat in bpy.data.materials:
    if mat.node_tree:
        layout_nodes(mat.node_tree)
        if pbr(mat):
            mat.diffuse_color = pbr(mat).inputs["Base Color"].default_value
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == "VIEW_3D":
            sp = area.spaces.active
            sp.overlay.show_overlays = False
            sp.region_3d.view_perspective = "CAMERA"
            sp.shading.color_type = "MATERIAL"
            sp.shading.show_cavity = True
            sp.shading.cavity_type = "WORLD"
print("Scene contains", len(sc.objects), "objects.", flush=True)
draft = int(os.getenv("DRAFT", "0"))
if draft:
    sc.render.resolution_percentage = draft
    sc.cycles.samples = int(os.getenv("SPP", "8"))
    sc.render.filepath = "/tmp/" + os.getenv("SHOT", "draft") + ".png"
else:
    sc.render.filepath = os.path.abspath("room.png")
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath("room.blend"), compress=True)
bpy.ops.render.render(write_still=True)
