"""Build the Porchlight stills in Blender. Run with blender --background --factory-startup --threads 5 --python art/porchlight.py."""

import bpy as b, math as m, os, random
from mathutils import Vector
from math import pi, sin, cos, radians

C = b.context
S = C.scene
b.ops.object.select_all(action="SELECT")
b.ops.object.delete(use_global=False)
S.render.engine = "CYCLES"
p = C.preferences.addons["cycles"].preferences
p.compute_device_type = "CUDA"
p.refresh_devices()
for dev in p.devices:
    dev.use = dev.type == "CUDA"
S.cycles.device = "GPU"
S.cycles.max_bounces = 5
S.cycles.diffuse_bounces = 2
S.cycles.glossy_bounces = 3
S.cycles.samples = int(os.getenv("N", "10"))
S.cycles.use_denoising = True
S.cycles.use_adaptive_sampling = False
S.render.film_transparent = True
S.view_settings.view_transform = "AgX"
S.view_settings.look = "AgX - Medium High Contrast"
w = S.render.resolution_x = int(os.getenv("W", "1050"))
h = S.render.resolution_y = int(w * 0.7)
S.render.resolution_percentage = 100
S.render.image_settings.file_format = "PNG"
S.world.use_nodes = True
bg = S.world.node_tree.nodes.get("Background")
bg.inputs[0].default_value = (0.145, 0.18, 0.33, 1)
bg.inputs[1].default_value = 0.36


def mat(name, color, metallic=0, rough=0.4):
    a = b.data.materials.new(name)
    a.use_nodes = True
    pr = a.node_tree.nodes.get("Principled BSDF")
    pr.inputs["Base Color"].default_value = (*color, 1)
    pr.inputs["Metallic"].default_value = metallic
    pr.inputs["Roughness"].default_value = rough
    return a


def prop(a, key, v):
    pr = a.node_tree.nodes.get("Principled BSDF")
    pr.inputs[key].default_value = v


def nodes(a):
    global nd, link, shader
    nd = lambda typ: a.node_tree.nodes.new("ShaderNode" + typ)
    link = a.node_tree.links.new
    shader = a.node_tree.nodes.get("Principled BSDF")


def noise(scale, detail=4, rough=0.58, distort=0.0, src=None):
    if src is None:
        src = nd("TexCoord").outputs["Object"]
    v = nd("VectorMath")
    v.operation = "MULTIPLY"
    link(src, v.inputs[0])
    v.inputs[1].default_value = scale
    n = nd("TexNoise")
    link(v.outputs[0], n.inputs[0])
    n.inputs["Scale"].default_value = 1
    n.inputs["Detail"].default_value = detail
    n.inputs["Roughness"].default_value = rough
    n.inputs["Distortion"].default_value = distort
    return n.outputs[0]


def ramp(t, stops, slot=None):
    r = nd("ValToRGB")
    link(t, r.inputs[0])
    for j, (p, col) in enumerate(stops):
        s = r.color_ramp.elements[j] if j < 2 else r.color_ramp.elements.new(p)
        s.position = p
        s.color = (*(col if type(col) is tuple else (col,) * 3), 1)
    if slot:
        link(r.outputs[0], shader.inputs[slot])
    return r.outputs[0]


def bump(t, strength, distance):
    n = nd("Bump")
    link(t, n.inputs["Height"])
    n.inputs["Strength"].default_value = strength
    n.inputs["Distance"].default_value = distance
    link(n.outputs[0], shader.inputs["Normal"])


black = os.getenv("BLACK") == "1"


def brass(name, face=False, polish=False):
    a = mat(name, (0.84, 0.485, 0.178), 0.96)
    nodes(a)
    n = noise((4, 226, 365) if not face else (28, 246, 53), 2, 0.53)
    if polish:
        ramp(n, [(0.25, 0.11), (0.7, 0.24)], "Roughness")
        return a
    if black and not face:
        prop(a, "Metallic", 0.49)
        n = noise((124, 124, 124))
        ramp(n, [(0.27, (0.009, 0.009, 0.009)), (0.7, (0.033, 0.033, 0.035))], "Base Color")
        ramp(n, [(0.3, 0.29), (0.68, 0.43)], "Roughness")
        bump(n, 0.2, 0.003)
        return a
    ramp(n, [(0.29, (0.64, 0.345, 0.102)), (0.7, (0.936, 0.637, 0.301))], "Base Color")
    ramp(n, [(0.25, 0.217 if face else 0.245), (0.75, 0.344)], "Roughness")
    bump(n, 0.12, 0.0013)
    return a


case = brass("Brushed")
dial = brass("Button", True)
trim = brass("Brightwork", False, True)
shadow = mat("Shadow gap", (0.009, 0.0055, 0.003), 0.25)
sole = mat("Feet", (0.017, 0.013, 0.013), 0.16, 0.49)
inlay = mat("Dark engraving", (0.029, 0.014, 0.006), 0.36)
bronze = mat("Oil rubbed bronze", (0.146, 0.062, 0.019), 0.82, 0.28)


def assign(o, a):
    o.data.materials.append(a)
    return o


def bevel(o, e):
    if e > 0:
        mod = o.modifiers.new("Soft edge", "BEVEL")
        mod.width = e
        mod.segments = 8
        mod.harden_normals = True
        mod = o.modifiers.new("Face normals", "WEIGHTED_NORMAL")
        mod.keep_sharp = True
    return o


def box(name, xyz, dims, a, e=0):
    b.ops.mesh.primitive_cube_add(size=1, location=xyz)
    o = C.object
    o.name = name
    o.dimensions = dims
    b.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return bevel(assign(o, a), e)


def cylinder(x, y, z, r, d, a, e=0, face=False):
    b.ops.mesh.primitive_cylinder_add(vertices=128, radius=r, depth=d, location=(x, y, z))
    o = C.object
    if face:
        o.rotation_euler.x = pi / 2
    for f in o.data.polygons:
        f.use_smooth = len(f.vertices) == 4
    return bevel(assign(o, a), e)


def ring(x, y, z, r, wire, a, face=False):
    b.ops.mesh.primitive_torus_add(
        major_segments=128, minor_segments=20, major_radius=r, minor_radius=wire, location=(x, y, z)
    )
    o = C.object
    if face:
        o.rotation_euler.x = pi / 2
    for f in o.data.polygons:
        f.use_smooth = True
    return assign(o, a)


def lathe(x, y, z, profile, a, n=144):
    verts = [
        (x + r * cos(i * 2 * pi / n), y + r * sin(i * 2 * pi / n), z + v)
        for r, v in profile
        for i in range(n)
    ]
    quads = [
        (j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i)
        for i in range(n)
        for j in range(len(profile) - 1)
    ]
    mesh = b.data.meshes.new("Glass")
    mesh.from_pydata(verts, [], quads)
    mesh.update()
    o = b.data.objects.new("Glass", mesh)
    C.collection.objects.link(o)
    for f in o.data.polygons:
        f.use_smooth = True
    return assign(o, a)


def light(kind, loc, color, power, size, aim=(0, 0, 0.7), height=None, spread=180):
    b.ops.object.light_add(type=kind, location=loc)
    o = C.object
    o.rotation_euler = (Vector(aim) - o.location).to_track_quat("-Z", "Y").to_euler()
    t = o.data
    t.color = color
    t.energy = power
    if kind == "AREA":
        t.shape = "RECTANGLE"
        t.size = size
        t.size_y = height if height else size
        t.spread = radians(spread)
    else:
        t.shadow_soft_size = size
    return t


def line(x, y, z, points, wd=0.013):
    cu = b.data.curves.new("Etch", type="CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = wd
    cu.bevel_resolution = 4
    cu.use_fill_caps = True
    sp = cu.splines.new("POLY")
    sp.points.add(len(points) - 1)
    for pt, (u, v) in zip(sp.points, points):
        pt.co = (u, 0, v, 1)
    o = b.data.objects.new("Etch", cu)
    o.location = (x, y, z)
    C.collection.objects.link(o)
    assign(o, inlay)
    if points[0] != points[-1]:
        for u, v in (points[0], points[-1]):
            cylinder(x + u, y, z + v, wd, 0.006, inlay, face=True)


def icon(i, x, y, z):
    def stroke(*points, wd=0.012):
        line(x, y, z, points, wd)

    if i == 0:
        stroke(*[(0.061 * cos(pi * j / 24), 0.061 * sin(pi * j / 24)) for j in range(49)])
        for j in range(8):
            t = pi * j / 4
            stroke((0.099 * cos(t), 0.099 * sin(t)), (0.136 * cos(t), 0.136 * sin(t)))
    if i == 1:
        # Crescent
        outer = [
            (0.117 * cos(radians(99 + j * 222 / 50)), 0.117 * sin(radians(99 + j * 222 / 50)))
            for j in range(51)
        ]
        end = outer[-1]
        d = (end[0] - 0.086, end[1] - 0.064)
        r = m.hypot(*d)
        start = m.atan2(d[1], d[0])
        inner = [
            (0.086 + r * cos(start - j * 0.051), 0.064 + r * sin(start - j * 0.051)) for j in range(38)
        ]
        stroke(*outer, *inner, outer[0])
    if i == 2:
        stroke((0, -0.125), (0, -0.075))
        stroke(
            (0, 0.135),
            (-0.07, 0.037),
            (-0.039, 0.037),
            (-0.098, -0.066),
            (0.098, -0.066),
            (0.039, 0.037),
            (0.07, 0.037),
            (0, 0.135),
        )
    if i == 3:
        stroke(
            *[
                (
                    0.133 * (1 if j % 2 == 0 else 0.48) * sin(pi * j / 5),
                    0.133 * (1 if j % 2 == 0 else 0.48) * cos(pi * j / 5),
                )
                for j in range(11)
            ]
        )
    if i == 4:
        for f in range(-1, 2):
            stroke(*[(0.117 * j / 20, f * 0.071 + 0.019 * sin(pi * j / 20)) for j in range(-20, 21)])
    if i == 5:
        stroke(
            *[
                (
                    0.0077 * 16 * sin(t) ** 3,
                    0.0077 * (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t)) + 0.016,
                )
                for t in (j * pi / 48 for j in range(97))
            ]
        )


for x in [-2.65, 2.65]:
    for y in [-0.53, 0.53]:
        cylinder(x, y, 0.064, 0.245, 0.128, sole, 0.028)
        cylinder(x, y, 0.124, 0.246, 0.053, bronze, 0.014)
box("Base", (0, 0, 0.194), (6.46, 1.78, 0.146), case, 0.07)
box("Reveal", (0, 0, 0.271), (6.415, 1.724, 0.059), shadow, 0.026)
box("Housing", (0, 0, 0.851), (6.5, 1.8, 1.155), case, 0.16)
bulbs = []
for i in range(6):
    x = (i - 2.5) * 1.025
    z = 0.836
    cylinder(x, -0.904, z, 0.366, 0.023, bronze, 0.01, True)
    cylinder(x, -0.926, z, 0.352, 0.066, trim, 0.021, True)
    cylinder(x, -0.961, z, 0.315, 0.012, shadow, 0.004, True)
    ring(x, -0.964, z, 0.321, 0.009, bronze, True)
    cylinder(x, -0.978, z, 0.282, 0.119, dial, 0.026, True)
    ring(x, -1.027, z, 0.27, 0.009, trim, True)
    icon(i, x, -1.037, z)
    cylinder(x, 0, 1.437, 0.468, 0.039, bronze, 0.016)
    cylinder(x, 0, 1.475, 0.457, 0.075, trim, 0.014)
    cylinder(x, 0, 1.513, 0.434, 0.022, shadow, 0.009)
    ring(x, 0, 1.53, 0.417, 0.018, trim)
    a = mat("Opal", (0.144, 0.187, 0.25), 0.03, 0.34)
    prop(a, "Coat Weight", 0.32)
    prop(a, "Coat Roughness", 0.165)
    nodes(a)
    n = noise((125, 125, 125))
    bump(n, 0.17, 0.002)
    f = nd("LayerWeight")
    f.inputs[0].default_value = 0.46
    vert = nd("SeparateXYZ")
    link(nd("TexCoord").outputs["Generated"], vert.inputs[0])
    mp = nd("Math")
    mp.operation = "MULTIPLY_ADD"
    mp.inputs[1].default_value = 0.55
    link(vert.outputs[2], mp.inputs[0])
    link(f.outputs["Facing"], mp.inputs[2])
    ramp(
        mp.outputs[0],
        [(0.24, (1, 0.404, 0.045)), (0.72, (0.96, 0.187, 0.007)), (0.998, (0.43, 0.062, 0.001))],
        "Emission Color",
    )
    profile = [(0.394, 0), (0.404, 0.056), (0.406, 0.14), (0.406, 0.285)] + [
        (0.406 * cos(j * pi / 64), 0.30 + 0.411 * sin(j * pi / 64)) for j in range(33)
    ]
    o = lathe(x, 0, 1.52, profile, a)
    bulbs.append(a)
day = os.getenv("DAY") == "1"
# Woodgrain
wood = mat("Walnut", (0.1, 0.05, 0.025), 0, 0.47)
nodes(wood)
n = noise((0.51, 16, 1), 5, 0.62, 0.57)
ramp(
    n,
    [
        (0.29, (0.015, 0.005, 0.0025)),
        (0.48, (0.04, 0.012, 0.006)),
        (0.605, (0.125, 0.045, 0.012)),
        (0.72, (0.081, 0.026, 0.012)),
    ],
    "Base Color",
)
if day:
    bg.inputs[0].default_value = (0.62, 0.702, 0.895, 1)
    bg.inputs[1].default_value = 0.58
    ramp(
        n,
        [
            (0.27, (0.38, 0.21, 0.112)),
            (0.45, (0.62, 0.41, 0.265)),
            (0.62, (0.78, 0.575, 0.394)),
            (0.72, (0.6, 0.407, 0.21)),
        ],
        "Base Color",
    )
    light("AREA", (-4, -2, 7), (1, 0.875, 0.76), 460, 3, height=4)
    light("AREA", (4, 0, 5), (1, 0.87, 0.6), 310, 3.5, height=3)
streak = noise((3, 102, 3), 3, 0.59, 0.35)
ramp(streak, [(0.29, 0.285), (0.7, 0.55)], "Roughness")
bump(streak, 0.52, 0.013)
board = box("Counter", (0, -6.6, -0.12), (44, 19, 0.24), wood)
board.rotation_euler.z = 0.319
# Studio
light("AREA", (4, -5, 1.7), (1, 0.744, 0.35), 43, 0.65, height=4)
light("AREA", (-6, -1, 2), (0.327, 0.63, 1), 78, 1.45, height=4)
light("AREA", (-4, -4, 6), (1, 0.766, 0.49), 190, 3.55, height=3)
light("AREA", (1, 4, 5), (1, 0.566, 0.234), 168, 6, height=1.35)
light("AREA", (6, 1, 3), (0.33, 0.54, 1), 138, 3, height=4)
light("AREA", (-4, -6, 1), (1, 0.78, 0.41), 36, 1.72, height=3)
light("AREA", (1.5, -5, 1), (0.655, 0.83, 1), 35, 1.8, height=3)
light("AREA", (0, -1, 7), (0.6, 0.73, 1), 56, 6, height=2)
b.ops.object.camera_add()
cam = C.object
S.camera = cam
cam.location = (5.9, -17.8, 5.91)
aim = Vector((0, 0, 1.07))
cam.rotation_euler = (aim - cam.location).to_track_quat("-Z", "Y").to_euler()
cam.data.lens = 75
cam.data.sensor_width = 36
C.view_layer.update()
from bpy_extras.object_utils import world_to_camera_view

for i in range(6):
    v = world_to_camera_view(S, cam, Vector(((i - 2.5) * 1.025, -1.036, 0.836)))
    g = world_to_camera_view(S, cam, Vector(((i - 2.5) * 1.025, 0, 1.87)))
    print("Glass %d: (%.5f,%.5f)" % (i, g.x, 1 - g.y))
    print("Switch %d: (%.5f,%.5f)" % (i, v.x, 1 - v.y))


def render(name, on):
    for i, a in enumerate(bulbs):
        prop(a, "Emission Strength", 12 if str(i) in on else 0)
    S.render.filepath = "/tmp/" + name + ".png"
    b.ops.render.render(write_still=True)


view = os.getenv("VIEW")
if view == "pair":
    # Two finishes on a warm studio sweep
    from mathutils import Matrix

    board.hide_render = True
    black = True
    blackCase = brass("Black enamel")
    units = list(o for o in C.scene.objects if o.type in ("MESH", "CURVE") and o != board)
    for o in units:
        second = o.copy()
        C.collection.objects.link(second)
        if len(o.data.materials) and o.data.materials[0] == case:
            second.data = o.data.copy()
            second.data.materials[0] = blackCase
        second.matrix_world = (
            Matrix.Translation(Vector((-0.98, 2.07, 0)))
            @ Matrix.Rotation(radians(-10), 4, "Z")
            @ o.matrix_world
        )
        o.matrix_world = (
            Matrix.Translation(Vector((1, -2.03, 0)))
            @ Matrix.Rotation(radians(-12), 4, "Z")
            @ o.matrix_world
        )
    sweep = mat("Sand", (0.86, 0.684, 0.436), 0, 0.835)
    prop(sweep, "Specular IOR Level", 0.08)
    box("Studio sweep", (0, 0, -0.25), (60, 60, 0.5), sweep)
    S.render.resolution_y = round(w * 0.9444)
    cam.location = (5, -17.9, 16.9)
    cam.rotation_euler = (Vector((0.12, 0.042, 0.78)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = 82
    for lamp in list(b.data.lights):
        lamp.energy *= 0.58
    light("AREA", (-6, -4, 7), (1, 0.884, 0.72), 846, 2.7, height=3)
    light("AREA", (2, 6, 6), (1, 0.94, 0.85), 238, 4, height=6)
    bg.inputs[0].default_value = (0.56, 0.614, 0.755, 1)
    bg.inputs[1].default_value = 0.45
    S.view_settings.exposure = 0.21
    S.render.image_settings.color_mode = "RGB"
    render("pair", "024")
elif view == "hall":
    # Set for the night-shift story.
    random.seed(98)
    U = random.uniform
    for lamp in list(b.data.lights):
        lamp.energy = 0
    bg.inputs[1].default_value = 0.08
    board.hide_render = True
    S.cycles.diffuse_bounces = 3
    S.render.resolution_y = int(w * 0.86)
    cam.location = (-7, -34, 7.44)
    cam.rotation_euler = (Vector((-0.7, 1, 3.27)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = 63
    cam.data.dof.use_dof = True
    cam.data.dof.focus_distance = (Vector((0, 0, 1)) - cam.location).length
    cam.data.dof.aperture_fstop = 0.18
    plaster = mat("Plaster", (0.362, 0.354, 0.302), 0, 0.83)
    nodes(plaster)
    n = noise((9, 9, 9))
    bump(n, 0.29, 0.038)
    oak = mat("Cherry", (0.215, 0.096, 0.042), 0, 0.37)
    nodes(oak)
    n = noise((0.44, 6, 8), 5, 0.57, 0.8)
    ramp(
        n,
        [
            (0.32, (0.089, 0.032, 0.013)),
            (0.488, (0.226, 0.095, 0.047)),
            (0.56, (0.27, 0.126, 0.052)),
            (0.75, (0.21, 0.07, 0.022)),
        ],
        "Base Color",
    )
    bump(n, 0.46, 0.014)
    teal = mat("Paint", (0.09, 0.158, 0.151), 0, 0.41)
    navy = mat("Navy", (0.025, 0.055, 0.078), 0, 0.37)
    porcelain = mat("Ceramic", (0.52, 0.455, 0.332), 0, 0.295)
    nodes(porcelain)
    n = noise((12, 12, 12))
    ramp(
        n,
        [
            (0.23, (0.24, 0.17, 0.07)),
            (0.34, (0.38, 0.304, 0.228)),
            (0.47, (0.61, 0.519, 0.389)),
            (0.78, (0.56, 0.43, 0.32)),
        ],
        "Base Color",
    )
    bump(n, 0.27, 0.03)
    paper = mat("Mat", (0.708, 0.638, 0.508), 0, 0.7)
    box("Plaster", (9.62, 3.62, 3), (30, 0.23, 40), plaster)
    box("Half wall", (9.62, 3.45, -4.67), (30, 0.22, 12.5), teal)
    for i in range(13):
        box("Batten", (-5.3 + i * 1.5, 3.3, -4.66), (0.085, 0.12, 12.5), teal, 0.039)
    box("Trim", (9.62, 3.24, 1.6), (30, 0.37, 0.5), teal, 0.085)
    box("Trim", (9.62, 3.16, 1.86), (30, 0.62, 0.143), teal, 0.031)
    # Door
    box("Trim", (-6.1, 3.12, 3), (1.44, 0.52, 34), teal, 0.075)
    for x in [-5.38, -5.6, -6.63]:
        box("Moulding", (x, 2.87, 3), (0.18, 0.18, 32), teal, 0.052)
    box("Door", (-13.85, 3.56, 2), (13.97, 0.58, 37), navy, 0.059)
    for z in [-6, 3.2]:
        box("Inset panel", (-12.67, 3.19, z), (7.16, 0.24, 8.05), navy, 0.065)
        for x in [-16.3, -9.13]:
            box("Trim", (x, 3.12, z), (0.22, 0.194, 8.1), navy, 0.085)
        for v in [-4.03, 4.03]:
            box("Trim", (-12.67, 3.12, z + v), (7.24, 0.194, 0.22), navy, 0.08)
    window = mat("Blue", (0.01, 0.033, 0.084))
    prop(window, "Emission Color", (0.073, 0.19, 0.54, 1))
    prop(window, "Emission Strength", 1.14)
    nodes(window)
    ramp(
        noise((0.21, 1, 0.17), 3),
        [(0.13, (0.002, 0.033, 0.11)), (0.56, (0.047, 0.164, 0.475)), (0.78, (0.232, 0.391, 0.7))],
        "Emission Color",
    )
    box("Glass", (-12.66, 3.12, 10.04), (6.99, 0.15, 5.5), window, 0.012)
    for x in [-16.3, -12.65, -9.14]:
        box("Mullion", (x, 3.037, 10.06), (0.24, 0.22, 5.76), navy, 0.024)
    box("Trim", (-12.67, 3.02, 7.3), (7.24, 0.247, 0.27), navy, 0.06)
    box("Trim", (-12.67, 3.02, 10.74), (7.24, 0.247, 0.27), navy, 0.06)

    def oval(x, y, z, sca, a):
        b.ops.mesh.primitive_uv_sphere_add(segments=44, ring_count=24, location=(x, y, z))
        o = C.object
        o.scale = sca
        for p in o.data.polygons:
            p.use_smooth = True
        assign(o, a)
        return o

    for z, r in [(2.13, 0.56), (4.3, 0.51)]:
        cylinder(-7.976, 3.23, z, r, 0.18, bronze, 0.056, True)
        cylinder(-7.976, 3.132, z, r * 0.92, 0.13, dial, 0.045, True)
        ring(-7.976, 3.064, z, r * 0.81, 0.03, trim, True)
    cylinder(-7.976, 2.839, 2.13, 0.21, 0.54, bronze, 0.05, True)
    oval(-7.976, 2.486, 2.13, (0.469, 0.433, 0.472), dial)
    box("Lock", (-7.976, 2.993, 4.3), (0.175, 0.227, 0.648), dial, 0.067)
    # Table
    box("Walnut top", (3.5, 0, -0.221), (16.2, 6.28, 0.442), oak, 0.081)
    box("Table", (3.5, 0, -1.665), (15.526, 5.59, 2.62), oak, 0.06)
    for x in [-3.817, 10.817]:
        for y in [-2.388, 2.388]:
            box("Leg", (x, y, -5.462), (0.893, 0.903, 10.829), oak, 0.033)
    for x in [0, 6.99]:
        box("Drawer", (x, -2.83, -1.604), (6.66, 0.33, 2.04), oak, 0.088)
        cylinder(x, -3.079, -1.606, 0.126, 0.275, bronze, 0.039, True)
        oval(x, -3.258, -1.606, (0.258, 0.16, 0.258), dial)
    # Small tray, brass keys
    lathe(
        5.52,
        -1.17,
        0,
        [
            (0.3, 0),
            (1.33, 0.01),
            (1.68, 0.099),
            (1.83, 0.265),
            (1.884, 0.408),
            (1.847, 0.47),
            (1.762, 0.449),
            (1.674, 0.308),
            (1.62, 0.257),
            (1.2, 0.163),
            (0, 0.13),
        ],
        bronze,
    )
    ring(5.52, -1.17, 0.451, 1.814, 0.036, trim)
    ring(5.24, -1.188, 0.211, 0.401, 0.032, dial)
    for a in [-0.74, 0.17]:
        ring(5.487, -1.198, 0.236, 0.219, 0.067, dial)
        o = box("Key", (6.08, -1.198 + sin(a) * 0.59, 0.254), (0.87, 0.14, 0.086), dial, 0.028)
        o.rotation_euler.z = a
        for t in [0.814, 0.987]:
            o = box(
                "Teeth", (5.487 + t * cos(a), -1.198 + sin(a) * t, 0.254), (0.11, 0.27, 0.086), dial, 0.028
            )
            o.rotation_euler.z = a
    # A drawing on the wall, crayons on cream paper
    fx = -0.15
    fz = 7.59
    box("Frame", (fx, 3.248, fz), (6.37, 0.43, 6.06), oak, 0.064)
    box("Mat", (fx, 3.004, fz), (5.894, 0.08, 5.57), paper, 0.02)
    sheet = mat("Sheet", (0.622, 0.525, 0.386), 0, 0.71)
    box("Sheet", (fx, 2.944, fz), (5.218, 0.065, 4.68), sheet, 0.017)
    crayons = [
        mat("Crayon", c, 0, 0.76)
        for c in [
            (0.396, 0.058, 0.028),
            (0.031, 0.11, 0.212),
            (0.893, 0.424, 0.043),
            (0.069, 0.213, 0.045),
            (0.161, 0.066, 0.021),
        ]
    ]

    def spline(pts, r, a, scale=1, jitter=0):
        cu = b.data.curves.new("Stroke", type="CURVE")
        cu.dimensions = "3D"
        cu.bevel_depth = r
        cu.bevel_resolution = 3
        cu.use_fill_caps = True
        sp = cu.splines.new("POLY")
        sp.points.add(len(pts) - 1)
        for j, (pt, xyz) in enumerate(zip(sp.points, pts)):
            pt.co = (*xyz, 1)
            pt.radius = (1 + (scale - 1) * j / (len(pts) - 1)) * U(1 - jitter, 1 + jitter)
        o = b.data.objects.new("Stroke", cu)
        C.collection.objects.link(o)
        assign(o, a)

    def draw(c, *pts, r=0.037, repeat=2):
        for j in range(repeat):
            arr = []
            for (x1, z1), (x2, z2) in zip(pts, pts[1:]):
                n = max(3, int(8 * m.hypot(x2 - x1, z2 - z1)))
                for t in range(n):
                    arr.append(
                        (
                            x1 + fx + (x2 - x1) * t / n + U(-0.026, 0.026),
                            2.928,
                            z1 + fz + (z2 - z1) * t / n + U(-0.029, 0.029),
                        )
                    )
            spline(arr, r * 0.74, crayons[c], jitter=0.36)

    draw(1, (-1, -1.37), (-1, 0.081), (1, 0.081), (1, -1.37), (-1, -1.37))
    draw(0, (-1.3, 0.03), (0.017, 1.067), (1.27, 0.074), (-1.3, 0.03))
    for j in range(8):
        draw(
            0,
            (-1.07 + 0.13 * j, 0.12 + 0.102 * j),
            (1.061 - 0.132 * j, 0.103 + 0.102 * j),
            r=0.033,
            repeat=1,
        )
    draw(4, (-0.2, -1.327), (-0.2, -0.58), (0.22, -0.596), (0.23, -1.324))
    for x in [-0.66, 0.633]:
        draw(
            2,
            (x - 0.17, -0.633),
            (x - 0.17, -0.232),
            (x + 0.157, -0.222),
            (x + 0.13, -0.609),
            (x - 0.175, -0.639),
            r=0.067,
        )
        draw(2, (x, -0.6), (x, -0.277), r=0.07)
    draw(3, (-2.211, -1.535), (-1.068, -1.413), (1.36, -1.431), (2.236, -1.277))
    draw(4, (1.645, -1.3), (1.67, -0.57))
    draw(3, *[(1.67 + 0.471 * cos(i * 0.27), -0.225 + 0.65 * sin(i * 0.27)) for i in range(26)])
    draw(2, *[(-1.65 + 0.355 * cos(i * 0.27), 1.374 + 0.347 * sin(i * 0.27)) for i in range(26)])
    for j in range(8):
        a = j * pi / 4
        draw(
            2,
            (-1.65 + 0.481 * cos(a), 1.374 + 0.47 * sin(a)),
            (-1.65 + 0.731 * cos(a), 1.374 + 0.676 * sin(a)),
        )
    # Ceramic vase and sprigs
    leaf = mat("Leaf", (0.097, 0.155, 0.044), 0, 0.565)
    branch = mat("Twig", (0.136, 0.084, 0.017), 0, 0.7)
    lathe(
        6.46,
        1.73,
        0,
        [
            (0.011, 0),
            (0.95, 0),
            (1.19, 0.064),
            (1.318, 0.477),
            (1.404, 1.23),
            (1.381, 1.878),
            (1.272, 2.338),
            (0.911, 2.928),
            (0.61, 3.387),
            (0.54, 3.575),
            (0.522, 4.095),
            (0.57, 4.182),
            (0.551, 4.213),
            (0.49, 4.235),
            (0.454, 4.167),
            (0.43, 3.22),
            (0.03, 2.08),
        ],
        porcelain,
    )
    ring(6.46, 1.73, 4.205, 0.52, 0.045, porcelain)
    for j in range(23):
        t = j / 22
        ring(6.46, 1.73, 0.85 + t * 0.96, 1.392 - 0.045 * (t - 0.6) ** 2, 0.012, porcelain)
    for j, (u, v) in enumerate(
        [
            (2.39, 8.23),
            (4.56, 10.45),
            (5.824, 9.46),
            (7.8, 11.32),
            (8.72, 7.14),
            (9.87, 9.76),
            (10.4, 6.83),
        ]
    ):
        y = U(0.45, 2.16)
        path = []
        for i in range(19):
            t = i / 18
            q = (
                6.46 + (u - 6.46) * t**1.55 + sin(t * 8) * 0.138,
                1.73 + (y - 1.73) * t,
                3.85 + (v - 3.85) * t,
            )
            path.append(q)
            if i >= 6:
                angle = (u - 6.36) * 0.239 + U(0.553, 1.21) * (-1 if i % 2 else 1)
                length = U(0.38, 0.746)
                l = oval(
                    q[0] + sin(angle) * length,
                    q[1],
                    q[2] + cos(angle) * length,
                    (length * 0.367, 0.043, length),
                    leaf,
                )
                l.rotation_euler = (U(-0.64, 0.57), angle, U(-0.9, 0.785))
        spline(path, 0.036, branch, 0.34)
    # Bounce and spill
    light("AREA", (-8, -3, 8), (0.271, 0.469, 1), 193, 7, height=8)
    light("AREA", (-4, -8, 4), (0.72, 0.82, 1), 56, 5, height=7)
    light("POINT", (-1.83, 0.16, 2.27), (1, 0.339, 0.066), 92, 0.613)
    light("POINT", (0.94, 0.06, 2.02), (1, 0.351, 0.068), 63, 0.547)
    light("AREA", (0, -2, 2.71), (1, 0.51, 0.184), 38, 6, height=1.2, aim=(0, -1, 0.5))
    light("AREA", (-10, 2.8, 9), (0.16, 0.34, 1), 164, 3.7, height=4, aim=(0.21, -1, 0.8))
    light("AREA", (7, -3.5, 12), (0.25, 0.431, 1), 185, 4, height=7, aim=(4, 0, 4))
    light("AREA", (-2, -5, 1.6), (1, 0.666, 0.274), 36, 2.34, height=2.86)
    light("AREA", (9, -5, 4), (0.41, 0.51, 0.83), 87, 3, height=4)
    S.view_settings.exposure = 0.24
    S.render.image_settings.color_mode = "RGB"
    render("hall", "013")
elif view == "front":
    board.visible_camera = False
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 7.2
    cam.location = (0, -18, 2.8)
    cam.rotation_euler = (Vector((0, 0, 1.118)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    S.render.resolution_y = round(0.4 * w)
    render("front" + ("black" if black else "brass"), "")
    render("front" + ("black" if black else "brass") + "lit", "012345")
elif os.getenv("PASSES"):
    prefix = "black" if black else "brass"
    if day:
        prefix += "day"
    for n in os.getenv("PASSES").split(","):
        render(prefix + n, n)
else:
    render("lamp", "0235")
