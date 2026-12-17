#!/usr/bin/env python3
# make.py - builds "A room somebody just left" from an empty Blender file,
# writes room.blend and room.png (1920x1200) with Cycles on CUDA.
#
#   blender --background --python make.py
#
# Everything is procedural: no image files, no downloaded models.

import bpy, bmesh, math, random, os, sys
from mathutils import Vector, Euler, Matrix

random.seed(20261217)

# ------------------------------------------------------------------ layout
RX = 2.20          # room half-width  (x in [-RX, RX])
RY = 1.80          # room half-depth  (y in [-RY, RY])
RZ = 2.50          # room height
WALL_T = 0.12      # wall thickness (for openings)

# window on the front wall (y = -RY)
WIN = dict(x0=-2.02, x1=-1.12, z0=0.92, z1=2.04)
# door on the front wall (y = -RY), left of centre so it stays in frame
DOOR = dict(x0=-0.95, x1=-0.13, z0=0.0, z1=2.06)

# desk against the left wall (x = -RX)
DESK = dict(x0=-RX, x1=-RX + 0.62, y0=-1.52, y1=-0.06, top=0.745)

OUT_DIR = os.path.dirname(os.path.abspath(__file__)) if "__file__" in globals() else os.getcwd()

SC = bpy.context.scene


# ------------------------------------------------------------------ scene reset
def reset():
    global SC
    bpy.ops.wm.read_factory_settings(use_empty=True)
    SC = bpy.context.scene
    SC.render.engine = 'CYCLES'
    SC.cycles.device = 'GPU'
    # world
    w = bpy.data.worlds.new("world")
    SC.world = w
    w.use_nodes = True
    return SC


def link(ob):
    SC.collection.objects.link(ob)
    return ob


# ------------------------------------------------------------------ mesh helpers
def _mesh(name, verts, faces, mat=None, loc=(0, 0, 0), rot=(0, 0, 0),
          parent=None, smooth=False, scale=(1, 1, 1)):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.validate()
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    ob.location = loc
    ob.rotation_euler = Euler(rot)
    ob.scale = scale
    link(ob)
    if mat is not None:
        ob.data.materials.append(mat)
    if parent is not None:
        ob.parent = parent
    return ob


def box(name, sx, sy, sz, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, parent=None):
    hx, hy, hz = sx / 2, sy / 2, sz / 2
    v = [(-hx, -hy, -hz), (hx, -hy, -hz), (hx, hy, -hz), (-hx, hy, -hz),
         (-hx, -hy, hz), (hx, -hy, hz), (hx, hy, hz), (-hx, hy, hz)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4),
         (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    return _mesh(name, v, f, mat, loc, rot, parent)


def cyl(name, r, depth, seg=24, loc=(0, 0, 0), rot=(0, 0, 0), mat=None,
        parent=None, caps=True, r2=None, smooth_side=True):
    r2 = r if r2 is None else r2
    h = depth / 2
    v = []; f = []; sm = []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        v.append((r * math.cos(a), r * math.sin(a), -h))
    for i in range(seg):
        a = 2 * math.pi * i / seg
        v.append((r2 * math.cos(a), r2 * math.sin(a), h))
    for i in range(seg):
        j = (i + 1) % seg
        f.append((i, j, seg + j, seg + i)); sm.append(True)
    if caps:
        cb = len(v); v.append((0, 0, -h))
        for i in range(seg):
            j = (i + 1) % seg
            f.append((cb, j, i)); sm.append(False)
        ct = len(v); v.append((0, 0, h))
        for i in range(seg):
            j = (i + 1) % seg
            f.append((ct, seg + i, seg + j)); sm.append(False)
    ob = _mesh(name, v, f, mat, loc, rot, parent)
    if smooth_side:
        for i, p in enumerate(ob.data.polygons):
            p.use_smooth = sm[i] if i < len(sm) else False
    return ob


def sphere(name, r, seg=20, rings=12, loc=(0, 0, 0), rot=(0, 0, 0), mat=None,
           parent=None, scale=(1, 1, 1)):
    v = []; f = []
    for iy in range(rings + 1):
        phi = math.pi * iy / rings
        z = r * math.cos(phi); rr = r * math.sin(phi)
        for ix in range(seg):
            th = 2 * math.pi * ix / seg
            v.append((rr * math.cos(th), rr * math.sin(th), z))
    for iy in range(rings):
        for ix in range(seg):
            a = iy * seg + ix
            b = iy * seg + (ix + 1) % seg
            c = (iy + 1) * seg + (ix + 1) % seg
            d = (iy + 1) * seg + ix
            f.append((a, b, c, d))
    return _mesh(name, v, f, mat, loc, rot, parent, smooth=True, scale=scale)


def torus(name, R, r, segM=28, segN=12, loc=(0, 0, 0), rot=(0, 0, 0),
          mat=None, parent=None):
    v = []; f = []
    for i in range(segM):
        a = 2 * math.pi * i / segM
        for j in range(segN):
            b = 2 * math.pi * j / segN
            rr = R + r * math.cos(b)
            v.append((rr * math.cos(a), rr * math.sin(a), r * math.sin(b)))
    for i in range(segM):
        for j in range(segN):
            a = i * segN + j
            b = i * segN + (j + 1) % segN
            c = ((i + 1) % segM) * segN + (j + 1) % segN
            d = ((i + 1) % segM) * segN + j
            f.append((a, b, c, d))
    return _mesh(name, v, f, mat, loc, rot, parent, smooth=True)


def grid(name, sx, sy, nx=1, ny=1, loc=(0, 0, 0), rot=(0, 0, 0), mat=None,
         parent=None):
    v = []; f = []
    for iy in range(ny + 1):
        for ix in range(nx + 1):
            v.append((-sx / 2 + sx * ix / nx, -sy / 2 + sy * iy / ny, 0))
    for iy in range(ny):
        for ix in range(nx):
            a = iy * (nx + 1) + ix
            f.append((a, a + 1, a + nx + 2, a + nx + 1))
    return _mesh(name, v, f, mat, loc, rot, parent)


def empty(name, loc=(0, 0, 0), rot=(0, 0, 0)):
    ob = bpy.data.objects.new(name, None)
    ob.location = loc
    ob.rotation_euler = Euler(rot)
    link(ob)
    return ob


# ------------------------------------------------------------------ materials
MATS = {}


def _nt(mat):
    mat.use_nodes = True
    return mat.node_tree


def principled(name, base=(0.8, 0.8, 0.8), rough=0.5, metal=0.0, ior=1.45,
               sheen=0.0, transmission=0.0, emit=None, emit_str=0.0):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    nt = _nt(m)
    p = nt.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*base, 1)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    p.inputs["IOR"].default_value = ior
    if sheen:
        p.inputs["Sheen Weight"].default_value = sheen
    if transmission:
        p.inputs["Transmission Weight"].default_value = transmission
    if emit is not None:
        p.inputs["Emission Color"].default_value = (*emit, 1)
        p.inputs["Emission Strength"].default_value = emit_str
    MATS[name] = m
    return m


def wood(name, c_light=(0.42, 0.26, 0.14), c_dark=(0.20, 0.11, 0.05),
         grain=6.0, stretch=(1.0, 0.16, 1.0), rough=0.42, distort=7.0):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    nt = _nt(m)
    p = nt.nodes["Principled BSDF"]
    p.inputs["Roughness"].default_value = rough
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = stretch
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    wav = nt.nodes.new("ShaderNodeTexWave")
    wav.wave_type = 'BANDS'
    wav.bands_direction = 'X'
    wav.inputs["Scale"].default_value = grain
    wav.inputs["Distortion"].default_value = distort * 0.5
    wav.inputs["Detail"].default_value = 2.0
    wav.inputs["Detail Scale"].default_value = 1.2
    nt.links.new(mp.outputs["Vector"], wav.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.30
    ramp.color_ramp.elements[0].color = (*c_dark, 1)
    ramp.color_ramp.elements[1].position = 0.78
    ramp.color_ramp.elements[1].color = (*c_light, 1)
    nt.links.new(wav.outputs["Fac"], ramp.inputs["Fac"])
    # large scale colour variation
    nz = nt.nodes.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 2.2
    nz.inputs["Detail"].default_value = 3.0
    nt.links.new(mp.outputs["Vector"], nz.inputs["Vector"])
    mix = nt.nodes.new("ShaderNodeMixRGB")
    mix.blend_type = 'MULTIPLY'
    mix.inputs["Fac"].default_value = 0.16
    nt.links.new(ramp.outputs["Color"], mix.inputs["Color1"])
    nt.links.new(nz.outputs["Color"], mix.inputs["Color2"])
    nt.links.new(mix.outputs["Color"], p.inputs["Base Color"])
    bmp = nt.nodes.new("ShaderNodeBump")
    bmp.inputs["Strength"].default_value = 0.06
    nt.links.new(wav.outputs["Fac"], bmp.inputs["Height"])
    nt.links.new(bmp.outputs["Normal"], p.inputs["Normal"])
    MATS[name] = m
    return m


def cloth(name, base=(0.5, 0.4, 0.35), rough=0.9, sheen=0.5, bump=0.25, scale=140):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    nt = _nt(m)
    p = nt.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*base, 1)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Sheen Weight"].default_value = sheen
    nz = nt.nodes.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = scale
    nz.inputs["Detail"].default_value = 4.0
    bmp = nt.nodes.new("ShaderNodeBump")
    bmp.inputs["Strength"].default_value = bump
    nt.links.new(nz.outputs["Fac"], bmp.inputs["Height"])
    nt.links.new(bmp.outputs["Normal"], p.inputs["Normal"])
    MATS[name] = m
    return m


def plaster(name, base=(0.86, 0.82, 0.74), rough=0.92):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    nt = _nt(m)
    p = nt.nodes["Principled BSDF"]
    p.inputs["Roughness"].default_value = rough
    nz = nt.nodes.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 55
    nz.inputs["Detail"].default_value = 6
    bmp = nt.nodes.new("ShaderNodeBump")
    bmp.inputs["Strength"].default_value = 0.05
    nt.links.new(nz.outputs["Fac"], bmp.inputs["Height"])
    nt.links.new(bmp.outputs["Normal"], p.inputs["Normal"])
    # subtle mottling
    nz2 = nt.nodes.new("ShaderNodeTexNoise")
    nz2.inputs["Scale"].default_value = 3.0
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (base[0] * 0.9, base[1] * 0.9, base[2] * 0.88, 1)
    ramp.color_ramp.elements[1].color = (*base, 1)
    nt.links.new(nz2.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], p.inputs["Base Color"])
    MATS[name] = m
    return m


def paper(name, base=(0.92, 0.90, 0.84), rough=0.7, lines=0):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    nt = _nt(m)
    p = nt.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*base, 1)
    p.inputs["Roughness"].default_value = rough
    if lines:
        tc = nt.nodes.new("ShaderNodeTexCoord")
        wav = nt.nodes.new("ShaderNodeTexWave")
        wav.wave_type = 'BANDS'
        wav.bands_direction = 'Y'
        wav.inputs["Scale"].default_value = lines
        wav.inputs["Distortion"].default_value = 0.0
        nt.links.new(tc.outputs["Object"], wav.inputs["Vector"])
        ramp = nt.nodes.new("ShaderNodeValToRGB")
        ramp.color_ramp.interpolation = 'CONSTANT'
        ramp.color_ramp.elements[0].position = 0.0
        ramp.color_ramp.elements[0].color = (0.25, 0.25, 0.28, 1)
        ramp.color_ramp.elements[1].position = 0.12
        ramp.color_ramp.elements[1].color = (*base, 1)
        nt.links.new(wav.outputs["Fac"], ramp.inputs["Fac"])
        nt.links.new(ramp.outputs["Color"], p.inputs["Base Color"])
    MATS[name] = m
    return m


def metal(name, base=(0.7, 0.6, 0.4), rough=0.3):
    return principled(name, base=base, rough=rough, metal=1.0)


def glass(name, tint=(0.9, 0.95, 1.0), rough=0.03, ior=1.45):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    nt = _nt(m)
    p = nt.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*tint, 1)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Transmission Weight"].default_value = 1.0
    p.inputs["IOR"].default_value = ior
    m.use_transparent_shadow = True
    MATS[name] = m
    return m


def emissive(name, col=(1, 0.8, 0.5), strength=5.0):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    nt = _nt(m)
    e = nt.nodes.new("ShaderNodeEmission")
    e.inputs["Color"].default_value = (*col, 1)
    e.inputs["Strength"].default_value = strength
    out = nt.nodes["Material Output"]
    nt.links.new(e.outputs["Emission"], out.inputs["Surface"])
    MATS[name] = m
    return m


# ------------------------------------------------------------------ lights
def add_light(name, ltype, loc, rot=(0, 0, 0), energy=100, color=(1, 1, 1),
              temperature=None, **props):
    ld = bpy.data.lights.new(name, ltype)
    ld.energy = energy
    if temperature is not None:
        ld.use_temperature = True
        ld.temperature = temperature
    else:
        ld.color = color
    for k, v in props.items():
        if hasattr(ld, k):
            setattr(ld, k, v)
    ob = bpy.data.objects.new(name, ld)
    ob.location = loc
    ob.rotation_euler = Euler(rot)
    link(ob)
    return ob


# ------------------------------------------------------------------ room shell
def build_shell():
    floor_mat = wood("floor", c_light=(0.30, 0.19, 0.10), c_dark=(0.20, 0.12, 0.06),
                     grain=4.0, stretch=(1.0, 0.12, 1.0), rough=0.5)
    wall_mat = plaster("wall", base=(0.80, 0.76, 0.68))
    ceil_mat = plaster("ceiling", base=(0.85, 0.83, 0.78))

    # floor: individual planks along Y
    plank_w = 0.16
    n = int(math.ceil(2 * RX / plank_w))
    floor_empty = empty("floor_root")
    for i in range(n):
        x = -RX + plank_w * (i + 0.5)
        # vary length/offset a little
        box(f"plank_{i}", plank_w - 0.004, 2 * RY, 0.02,
            loc=(x, 0, -0.01), mat=floor_mat, parent=floor_empty)

    # ceiling
    grid("ceiling", 2 * RX, 2 * RY, 1, 1, loc=(0, 0, RZ),
         rot=(math.pi, 0, 0), mat=ceil_mat)

    # ---- walls (built as segments around openings) ----
    # back wall (y = +RY), solid
    box("wall_back", 2 * RX, WALL_T, RZ, loc=(0, RY + WALL_T / 2, RZ / 2), mat=wall_mat)
    # right wall (x = +RX), solid
    box("wall_right", WALL_T, 2 * RY, RZ, loc=(RX + WALL_T / 2, 0, RZ / 2), mat=wall_mat)

    # front wall (y = -RY) with window + door openings
    build_front_wall(wall_mat)
    # left wall (x = -RX), solid (desk goes against it)
    box("wall_left", WALL_T, 2 * RY, RZ, loc=(-RX - WALL_T / 2, 0, RZ / 2), mat=wall_mat)

    # baseboards
    bb_mat = plaster("baseboard", base=(0.72, 0.68, 0.60), rough=0.7)
    box("bb_back", 2 * RX, 0.02, 0.12, loc=(0, RY - 0.01, 0.06), mat=bb_mat)
    box("bb_right", 0.02, 2 * RY, 0.12, loc=(RX - 0.01, 0, 0.06), mat=bb_mat)
    box("bb_left", 0.02, 2 * RY, 0.12, loc=(-RX + 0.01, 0, 0.06), mat=bb_mat)


def build_front_wall(wall_mat):
    y = -RY - WALL_T / 2
    x0, x1 = -RX, RX
    # segments around window and door (both on this wall)
    wx0, wx1, wz0, wz1 = WIN['x0'], WIN['x1'], WIN['z0'], WIN['z1']
    dx0, dx1, dz0, dz1 = DOOR['x0'], DOOR['x1'], DOOR['z0'], DOOR['z1']
    # sort openings by x
    ops = sorted([(wx0, wx1, wz0, wz1), (dx0, dx1, dz0, dz1)])
    # full-height pillars between/outside openings
    cursor = x0
    for (ox0, ox1, oz0, oz1) in ops:
        if ox0 > cursor:
            box(f"fw_pillar_{cursor:.2f}", ox0 - cursor, WALL_T, RZ,
                loc=((cursor + ox0) / 2, y, RZ / 2), mat=wall_mat)
        # below opening
        if oz0 > 0.001:
            box(f"fw_below_{ox0:.2f}", ox1 - ox0, WALL_T, oz0,
                loc=((ox0 + ox1) / 2, y, oz0 / 2), mat=wall_mat)
        # above opening
        if oz1 < RZ - 0.001:
            box(f"fw_above_{ox0:.2f}", ox1 - ox0, WALL_T, RZ - oz1,
                loc=((ox0 + ox1) / 2, y, (oz1 + RZ) / 2), mat=wall_mat)
        cursor = ox1
    if cursor < x1:
        box("fw_pillar_end", x1 - cursor, WALL_T, RZ,
            loc=((cursor + x1) / 2, y, RZ / 2), mat=wall_mat)


# ------------------------------------------------------------------ door
def build_door():
    door_mat = plaster("door_paint", base=(0.62, 0.58, 0.50), rough=0.6)
    casing_mat = plaster("casing", base=(0.70, 0.66, 0.58), rough=0.6)
    brass = metal("door_brass", base=(0.7, 0.55, 0.3), rough=0.35)
    dx0, dx1, dz1 = DOOR['x0'], DOOR['x1'], DOOR['z1']
    cx = (dx0 + dx1) / 2
    y = -RY - 0.02
    # slab
    box("door_slab", dx1 - dx0 - 0.02, 0.045, dz1 - 0.02,
        loc=(cx, y, (dz1) / 2), mat=door_mat)
    # two recessed panels
    for i, pz in enumerate((0.62, 1.5)):
        box(f"door_panel_{i}", dx1 - dx0 - 0.22, 0.012, 0.62,
            loc=(cx, y - 0.02, pz), mat=door_mat)
    # casing
    box("door_case_l", 0.06, 0.06, dz1 + 0.06, loc=(dx0 - 0.03, -RY - 0.01, (dz1 + 0.06) / 2), mat=casing_mat)
    box("door_case_r", 0.06, 0.06, dz1 + 0.06, loc=(dx1 + 0.03, -RY - 0.01, (dz1 + 0.06) / 2), mat=casing_mat)
    box("door_case_t", dx1 - dx0 + 0.12, 0.06, 0.06, loc=(cx, -RY - 0.01, dz1 + 0.03), mat=casing_mat)
    # handle
    sphere("door_knob", 0.028, loc=(dx1 - 0.09, -RY + 0.03, 1.02), mat=brass)
    cyl("door_keyhole", 0.012, 0.01, seg=12, rot=(math.radians(90), 0, 0),
        loc=(dx1 - 0.09, -RY + 0.02, 0.94), mat=brass)
    # a note taped to the door
    note_m = paper("door_note", base=(0.93, 0.90, 0.82), rough=0.75)
    box("door_note_paper", 0.11, 0.002, 0.15, loc=(cx + 0.05, -RY + 0.012, 1.52),
        rot=(0, 0, math.radians(-4)), mat=note_m)


# ------------------------------------------------------------------ window
def build_window():
    frame_mat = wood("window_frame", c_light=(0.52, 0.47, 0.40), c_dark=(0.36, 0.32, 0.27),
                     grain=4, stretch=(1, 0.2, 1), rough=0.5)
    glass_mat = glass("window_glass", tint=(0.92, 0.96, 1.0), rough=0.02)
    wx0, wx1, wz0, wz1 = WIN['x0'], WIN['x1'], WIN['z0'], WIN['z1']
    cx = (wx0 + wx1) / 2; cz = (wz0 + wz1) / 2
    w = wx1 - wx0; h = wz1 - wz0
    y = -RY
    ft = 0.05  # frame thickness
    fd = 0.09  # frame depth
    # outer frame (4 bars)
    box("win_frame_l", ft, fd, h + 2 * ft, loc=(wx0 - ft / 2, y, cz), mat=frame_mat)
    box("win_frame_r", ft, fd, h + 2 * ft, loc=(wx1 + ft / 2, y, cz), mat=frame_mat)
    box("win_frame_t", w, fd, ft, loc=(cx, y, wz1 + ft / 2), mat=frame_mat)
    box("win_frame_b", w, fd, ft, loc=(cx, y, wz0 - ft / 2), mat=frame_mat)
    # mullion (vertical + horizontal cross)
    box("win_mull_v", 0.03, fd * 0.7, h, loc=(cx, y, cz), mat=frame_mat)
    box("win_mull_h", w, fd * 0.7, 0.03, loc=(cx, y, cz + h * 0.12), mat=frame_mat)
    # (no glass pane: at night an open view reads darker and avoids
    #  transmission rays picking up the exterior fill light)
    # sill (inside)
    box("win_sill", w + 0.16, 0.16, 0.03, loc=(cx, y + 0.08, wz0 - 0.02), mat=frame_mat)


def build_exterior():
    # night sky world gradient
    w = SC.world
    nt = w.node_tree
    # clear existing
    for n in list(nt.nodes):
        if n.type != 'OUTPUT_WORLD':
            nt.nodes.remove(n)
    out = nt.nodes["World Output"]
    bg = nt.nodes.new("ShaderNodeBackground")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    # map z (-1..1) to gradient
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["From Min"].default_value = -0.2
    mr.inputs["From Max"].default_value = 0.6
    nt.links.new(sep.outputs["Z"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], ramp.inputs["Fac"])
    ramp.color_ramp.elements[0].color = (0.015, 0.02, 0.045, 1)   # horizon-ish
    ramp.color_ramp.elements[1].color = (0.004, 0.006, 0.016, 1)  # zenith
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = 0.35
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    # neighbouring building silhouettes (two depths for parallax)
    bld_mat = principled("building", base=(0.02, 0.025, 0.04), rough=0.9)
    box("bld", 3.0, 0.3, 1.6, loc=(WIN['x0'] + 0.4, -RY - 2.6, 0.7), mat=bld_mat)
    bld2_mat = principled("building2", base=(0.012, 0.015, 0.03), rough=0.9)
    box("bld2", 4.0, 0.3, 3.4, loc=(WIN['x0'] + 0.2, -RY - 4.6, 1.2), mat=bld2_mat)
    lit = emissive("dist_lit", col=(1.0, 0.75, 0.4), strength=6.0)
    rr = random.Random(5)
    for i in range(8):
        x = WIN['x0'] - 0.4 + rr.uniform(-0.8, 2.0)
        z = rr.uniform(0.3, 1.4)
        box(f"distwin_{i}", 0.10, 0.02, 0.14, loc=(x, -RY - 2.44, z), mat=lit)
    for i in range(6):
        x = WIN['x0'] - 0.3 + rr.uniform(-0.6, 1.6)
        z = rr.uniform(1.7, 2.6)
        box(f"distwin2_{i}", 0.08, 0.02, 0.11, loc=(x, -RY - 4.44, z), mat=lit)
    # one warm street glow far away
    glow = emissive("street_glow", col=(1.0, 0.6, 0.25), strength=3.0)
    sphere("streetlamp", 0.06, loc=(WIN['x1'] + 1.4, -RY - 3.4, 1.1), mat=glow)


# ------------------------------------------------------------------ desk
def build_desk():
    wood_dark = wood("desk_wood", c_light=(0.245, 0.150, 0.080), c_dark=(0.200, 0.125, 0.065),
                     grain=6, stretch=(1, 0.15, 1), rough=0.46)
    x0, x1, y0, y1, top = DESK['x0'], DESK['x1'], DESK['y0'], DESK['y1'], DESK['top']
    cx = (x0 + x1) / 2; cy = (y0 + y1) / 2
    d = empty("desk_root", loc=(cx, cy, 0))
    # top
    box("desk_top", x1 - x0, y1 - y0, 0.04, loc=(0, 0, top - 0.02), mat=wood_dark, parent=d)
    # legs (4)
    lw = 0.05
    for lx in (x0 + 0.06, x1 - 0.06):
        for ly in (y0 + 0.06, y1 - 0.06):
            box(f"desk_leg_{lx:.1f}_{ly:.1f}", lw, lw, top - 0.04,
                loc=(lx - cx, ly - cy, (top - 0.04) / 2), mat=wood_dark, parent=d)
    # a drawer unit under the right end
    box("desk_drawer", 0.5, 0.42, 0.5, loc=(x1 - 0.3 - cx, y1 - 0.28 - cy, 0.25), mat=wood_dark, parent=d)
    box("desk_drawer_face", 0.46, 0.02, 0.2, loc=(x1 - 0.3 - cx, y1 - 0.06 - cy, 0.36), mat=wood_dark, parent=d)
    knob = metal("knob_brass", base=(0.75, 0.6, 0.3), rough=0.35)
    sphere("desk_knob", 0.014, loc=(x1 - 0.3 - cx, y1 - 0.045 - cy, 0.36), mat=knob, parent=d)
    return d


# ------------------------------------------------------------------ lamp
def build_lamp():
    dx, dy = DESK['x1'] - 0.24, DESK['y1'] - 0.22   # lamp toward the back end of the desk
    dz = DESK['top']
    brass = metal("lamp_brass", base=(0.72, 0.55, 0.28), rough=0.3)
    shade_mat = principled("shade_enamel", base=(0.045, 0.14, 0.09), rough=0.22, metal=0.15)
    shade_in = principled("shade_inner", base=(0.95, 0.9, 0.8), rough=0.4,
                          emit=(1.0, 0.72, 0.42), emit_str=2.0)
    bulb_mat = emissive("bulb", col=(1.0, 0.8, 0.5), strength=60)
    g = empty("lamp_root", loc=(dx, dy, dz))
    # base
    cyl("lamp_base", 0.08, 0.022, seg=28, loc=(0, 0, 0.011), mat=brass, parent=g)
    cyl("lamp_base2", 0.05, 0.03, seg=28, loc=(0, 0, 0.037), mat=brass, parent=g)
    # rod
    cyl("lamp_rod", 0.009, 0.42, seg=16, loc=(0, 0, 0.25), mat=brass, parent=g)
    # shade: cone frustum, tilted toward the middle of the desk (-y)
    shade_g = empty("shade_g", loc=(0.02, -0.10, 0.48), rot=(math.radians(-24), 0, 0))
    shade_g.parent = g
    cyl("shade_outer", 0.06, 0.13, seg=28, loc=(0, 0, 0), mat=shade_mat, parent=shade_g,
        r2=0.03, caps=False)
    cyl("shade_inner", 0.056, 0.126, seg=28, loc=(0, 0, 0), mat=shade_in, parent=shade_g,
        r2=0.027, caps=False)
    sphere("bulb", 0.02, loc=(0, 0, -0.015), mat=bulb_mat, parent=shade_g)
    # the actual light: spot from the shade opening -> pool on the desk
    add_light("lamp_light", 'SPOT', loc=(dx + 0.02, dy - 0.10, dz + 0.42),
              rot=(0, 0, 0),
              energy=95, temperature=2500,
              spot_size=math.radians(85), spot_blend=0.45, shadow_soft_size=0.04)
    # cord
    cord_mat = principled("cord", base=(0.05, 0.05, 0.05), rough=0.6)
    cu = bpy.data.curves.new("cord_curve", 'CURVE')
    cu.dimensions = '3D'; cu.bevel_depth = 0.004; cu.bevel_resolution = 3
    sp = cu.splines.new('BEZIER')
    sp.bezier_points.add(2)
    pts = [(0, 0, 0.02), (-0.12, 0.05, 0.01), (-0.30, 0.25, -0.72)]
    for i, (px, py, pz) in enumerate(pts):
        bp = sp.bezier_points[i]
        bp.co = (px, py, pz)
        bp.handle_left_type = bp.handle_right_type = 'AUTO'
    cord = bpy.data.objects.new("lamp_cord", cu)
    cord.location = (dx, dy, dz)
    cord.data.materials.append(cord_mat)
    link(cord)
    return g


# ------------------------------------------------------------------ chair
def build_chair():
    wood_mid = wood("chair_wood", c_light=(0.36, 0.24, 0.13), c_dark=(0.18, 0.10, 0.05),
                    grain=5, stretch=(1, 0.15, 1), rough=0.45)
    cushion_mat = cloth("cushion", base=(0.34, 0.22, 0.18), rough=0.92, sheen=0.6)
    # pushed back and turned away from the desk
    g = empty("chair_root", loc=(-1.08, -0.92, 0), rot=(0, 0, math.radians(-62)))
    sw = 0.42; sd = 0.40; sh = 0.45
    box("chair_seat", sw, sd, 0.04, loc=(0, 0, sh), mat=wood_mid, parent=g)
    box("chair_cushion", sw - 0.04, sd - 0.04, 0.05, loc=(0, 0, sh + 0.045), mat=cushion_mat, parent=g)
    # legs
    lw = 0.035
    for lx in (-sw / 2 + 0.03, sw / 2 - 0.03):
        for ly in (-sd / 2 + 0.03, sd / 2 - 0.03):
            box(f"chair_leg_{lx:.2f}_{ly:.2f}", lw, lw, sh,
                loc=(lx, ly, sh / 2), mat=wood_mid, parent=g)
    # back: two uprights + 3 slats
    for lx in (-sw / 2 + 0.03, sw / 2 - 0.03):
        box(f"chair_backpost_{lx:.2f}", lw, lw, 0.5,
            loc=(lx, -sd / 2 + 0.02, sh + 0.25), mat=wood_mid, parent=g)
    for i, zz in enumerate((0.62, 0.74, 0.86)):
        box(f"chair_slat_{i}", sw - 0.06, 0.02, 0.05,
            loc=(0, -sd / 2 + 0.02, zz), mat=wood_mid, parent=g)
    # a cardigan thrown over the back (she stood up in a hurry)
    cardm = cloth("cardigan", base=(0.42, 0.27, 0.20), rough=0.95, sheen=0.6)
    cg = empty("cardigan_g", loc=(0, -sd / 2 + 0.02, 0.90))
    cg.parent = g
    t = box("cardigan_top", sw - 0.02, 0.11, 0.05, loc=(0, 0, 0), mat=cardm, parent=cg)
    fr = box("cardigan_front", sw - 0.08, 0.03, 0.28, loc=(0, 0.055, -0.15), mat=cardm, parent=cg)
    bk = box("cardigan_back", sw - 0.08, 0.03, 0.34, loc=(0, -0.055, -0.18), mat=cardm, parent=cg)
    jitter(t, 0.02, seed=71); jitter(fr, 0.02, seed=72); jitter(bk, 0.02, seed=73)
    return g


# ------------------------------------------------------------------ bed
def drape(name, sx, sy, z, drop, margin, amp, seed, mat, parent=None, loc=(0, 0, 0),
          rot=(0, 0, 0), nx=24, ny=32):
    v = []; f = []
    rr = random.Random(seed)
    for iy in range(ny + 1):
        for ix in range(nx + 1):
            x = -sx / 2 + sx * ix / nx
            y = -sy / 2 + sy * iy / ny
            zz = amp * math.sin(x * 8 + y * 3) + amp * 0.6 * math.sin(y * 12 - x * 5)
            zz += amp * 0.5 * (rr.random() - 0.5)
            edge = min(sx / 2 - abs(x), sy / 2 - abs(y))
            if edge < margin:
                zz -= (margin - edge) * (drop / margin)
            v.append((x, y, zz))
    for iy in range(ny):
        for ix in range(nx):
            a = iy * (nx + 1) + ix
            f.append((a, a + 1, a + nx + 2, a + nx + 1))
    return _mesh(name, v, f, mat, (loc[0], loc[1], loc[2] + z), rot, parent, smooth=True)


def build_bed():
    wood_mid = wood("bed_wood", c_light=(0.33, 0.21, 0.11), c_dark=(0.16, 0.09, 0.04),
                    grain=4, stretch=(1, 0.15, 1), rough=0.5)
    sheet_mat = cloth("sheet", base=(0.80, 0.78, 0.73), rough=0.95, sheen=0.7, bump=0.3)
    duvet_mat = cloth("duvet", base=(0.24, 0.28, 0.34), rough=0.95, sheen=0.5)
    pillow_mat = cloth("pillow", base=(0.82, 0.80, 0.76), rough=0.95, sheen=0.8)
    bx0, bx1 = -RX, -RX + 0.92
    by0, by1 = -0.02, RY - 0.06
    g = empty("bed_root", loc=((bx0 + bx1) / 2, (by0 + by1) / 2, 0))
    bw = bx1 - bx0; bl = by1 - by0
    box("bed_frame", bw, bl, 0.24, loc=(0, 0, 0.12), mat=wood_mid, parent=g)
    box("bed_head", bw, 0.05, 0.62, loc=(0, bl / 2 - 0.02, 0.24 + 0.31), mat=wood_mid, parent=g)
    box("mattress", bw - 0.06, bl - 0.06, 0.14, loc=(0, 0, 0.24 + 0.07),
        mat=cloth("mattress_m", base=(0.34, 0.31, 0.27), rough=0.9), parent=g)
    # rumpled duvet over the whole mattress (the slept-in read)
    drape("duvet_rumpled", bw - 0.02, bl - 0.02, 0.43, 0.30, 0.26, 0.05, 11, duvet_mat, parent=g)
    # a turned-down white sheet at the head
    drape("sheet_fold", bw - 0.10, 0.34, 0.48, 0.10, 0.10, 0.02, 14, sheet_mat, parent=g,
          loc=(0, bl / 2 - 0.42, 0))
    # pillow, askew
    pw = sphere("pillow", 0.20, loc=(0.03, bl / 2 - 0.22, 0.52), mat=pillow_mat,
                scale=(1.25, 0.8, 0.42), rot=(0, 0, math.radians(8)), parent=g)
    jitter(pw, 0.01, seed=13)
    return g


# ------------------------------------------------------------------ rug
def build_rug():
    rug_mat = cloth("rug", base=(0.30, 0.14, 0.10), rough=0.98, sheen=0.3, bump=0.5, scale=220)
    rug_border = cloth("rug_border", base=(0.20, 0.09, 0.07), rough=0.98, sheen=0.3, bump=0.5, scale=220)
    # layered: border + field, slightly raised, with a worn look
    grid("rug_border", 1.70, 1.32, 2, 2, loc=(-0.30, -0.55, 0.010), mat=rug_border)
    grid("rug_field", 1.46, 1.08, 2, 2, loc=(-0.30, -0.55, 0.016), mat=rug_mat)


# ------------------------------------------------------------------ small helpers
def jitter(ob, amt, seed=1):
    rr = random.Random(seed)
    me = ob.data
    for v in me.vertices:
        v.co.x += (rr.random() - 0.5) * amt
        v.co.y += (rr.random() - 0.5) * amt
        v.co.z += (rr.random() - 0.5) * amt
    me.update()
    return ob


def make_book(name, th, h, d, loc, rot=(0, 0, 0), cover=None, pages=None, parent=None):
    # stands with spine facing +x; thickness along y, height z, depth x
    g = empty(name, loc=loc, rot=rot)
    if parent: g.parent = parent
    box(name + "_cover", d, th, h, loc=(0, 0, h / 2), mat=cover, parent=g)
    box(name + "_pages", d * 0.90, th * 0.8, h * 0.96, loc=(-d * 0.05, 0, h / 2), mat=pages, parent=g)
    return g


def make_leaf(name, length, width, bend, loc, rot=(0, 0, 0), mat=None, parent=None, segs=8):
    v = []; f = []
    for i in range(segs + 1):
        t = i / segs
        # arc along +y, drooping by bend
        y = length * t
        z = length * 0.25 * t - bend * (t * t)
        w = width * (0.35 + 0.65 * math.sin(math.pi * min(t * 1.15, 1.0)))
        v.append((0, y, z - w * 0.0))
        # two edge verts for a ribbon
    # build ribbon: center spine then width in x
    vv = []; ff = []
    for i in range(segs + 1):
        t = i / segs
        y = length * t
        z = length * 0.62 * t - bend * (t * t)
        w = width * 0.5 * (0.3 + 0.7 * math.sin(math.pi * min(t * 1.1, 1.0)))
        vv.append((-w, y, z)); vv.append((w, y, z))
    for i in range(segs):
        a = i * 2
        ff.append((a, a + 1, a + 3, a + 2))
    return _mesh(name, vv, ff, mat, loc, rot, parent, smooth=True)


# ------------------------------------------------------------------ desk props
def build_desk_props():
    T = DESK['top']
    paper_w = paper("paper", base=(0.93, 0.91, 0.85), rough=0.75)
    paper_line = paper("paper_line", base=(0.93, 0.91, 0.85), rough=0.75, lines=90)
    paper_old = paper("paper_old", base=(0.88, 0.84, 0.72), rough=0.8)
    ink = principled("ink", base=(0.1, 0.1, 0.14), rough=0.4)
    ceramic = principled("ceramic", base=(0.85, 0.82, 0.76), rough=0.25)
    tea = principled("tea", base=(0.35, 0.2, 0.08), rough=0.1)
    steel = metal("steel", base=(0.7, 0.7, 0.72), rough=0.3)
    leather = cloth("leather", base=(0.30, 0.16, 0.10), rough=0.6, sheen=0.3)
    glassm = glass("drink_glass", tint=(0.95, 0.97, 1.0), rough=0.02)
    wine = principled("wine", base=(0.35, 0.05, 0.08), rough=0.1, transmission=0.6)

    # open book (lying, pages spread) with a ribbon
    g = empty("openbook_g", loc=(-1.86, -0.92, T), rot=(0, 0, math.radians(12)))
    box("openbook_cover", 0.30, 0.22, 0.012, loc=(0, 0, 0.006), mat=leather, parent=g)
    b1 = box("openbook_pgL", 0.14, 0.20, 0.010, loc=(-0.075, 0, 0.016), mat=paper_line, parent=g)
    b1.rotation_euler = Euler((0, math.radians(-6), 0))
    b2 = box("openbook_pgR", 0.14, 0.20, 0.010, loc=(0.075, 0, 0.016), mat=paper_line, parent=g)
    b2.rotation_euler = Euler((0, math.radians(6), 0))
    box("openbook_ribbon", 0.012, 0.20, 0.004, loc=(0.02, -0.02, 0.024),
        mat=principled("ribbon", base=(0.5, 0.1, 0.12), rough=0.5), parent=g)

    # stack of loose printed pages, slightly fanned
    for i in range(5):
        p = box(f"loosepage_{i}", 0.21, 0.297, 0.0016,
                loc=(-1.99 + i * 0.004, -0.66 - i * 0.006, T + 0.002 + i * 0.0016),
                rot=(0, 0, math.radians(random.uniform(-4, 4))), mat=paper_w)

    # notebook with ruled lines + pen
    nb = empty("notebook_g", loc=(-1.80, -1.30, T), rot=(0, 0, math.radians(-18)))
    box("notebook_cover", 0.16, 0.21, 0.010, loc=(0, 0, 0.005), mat=leather, parent=nb)
    box("notebook_pages", 0.15, 0.20, 0.008, loc=(0.005, 0, 0.012), mat=paper_line, parent=nb)
    pen = cyl("pen", 0.004, 0.14, seg=10, loc=(0.02, 0.02, 0.022), mat=ink, parent=nb)
    pen.rotation_euler = Euler((0, math.radians(90), math.radians(30)))

    # mug with tea + spoon
    mug = empty("mug_g", loc=(-1.70, -0.48, T))
    cyl("mug_body", 0.040, 0.095, seg=24, loc=(0, 0, 0.0475), mat=ceramic, parent=mug)
    cyl("mug_tea", 0.036, 0.004, seg=24, loc=(0, 0, 0.088), mat=tea, parent=mug)
    torus("mug_handle", 0.028, 0.006, segM=16, segN=8, loc=(0.045, 0, 0.05),
          rot=(math.radians(90), 0, 0), mat=ceramic, parent=mug)
    spoon = cyl("spoon", 0.008, 0.09, seg=10, loc=(-0.02, 0.05, 0.09), mat=steel, parent=mug)
    spoon.rotation_euler = Euler((math.radians(80), 0, math.radians(20)))

    # reading glasses folded on the desk
    gg = empty("glasses_g", loc=(-1.98, -0.42, T + 0.006), rot=(0, 0, math.radians(40)))
    for s in (-1, 1):
        torus(f"glasses_rim_{s}", 0.020, 0.0022, segM=16, segN=8, loc=(s * 0.024, 0, 0),
              rot=(math.radians(90), 0, 0), mat=steel, parent=gg)
    box("glasses_bridge", 0.012, 0.004, 0.004, loc=(0, 0, 0), mat=steel, parent=gg)
    for s in (-1, 1):
        arm = box(f"glasses_arm_{s}", 0.003, 0.07, 0.003, loc=(s * 0.04, -0.03, 0.004),
                  rot=(0, 0, s * math.radians(12)), mat=steel, parent=gg)

    # manuscript tied with string (the finished work)
    ms = empty("manuscript_g", loc=(-1.92, -1.26, T), rot=(0, 0, math.radians(6)))
    box("manuscript_stack", 0.21, 0.29, 0.05, loc=(0, 0, 0.025), mat=paper_old, parent=ms)
    torus("manuscript_string", 0.10, 0.003, segM=20, segN=6, loc=(0, 0, 0.052),
          rot=(math.radians(90), 0, 0), mat=principled("string", base=(0.7, 0.6, 0.4), rough=0.8), parent=ms)
    # the note she left on top of the finished work
    box("note", 0.10, 0.14, 0.0015, loc=(-1.92, -1.26, T + 0.052),
        rot=(0, 0, math.radians(-9)), mat=paper_line)

    # closed laptop at the far end
    lp = empty("laptop_g", loc=(-1.90, -0.13, T), rot=(0, 0, math.radians(-8)))
    box("laptop_base", 0.30, 0.21, 0.012, loc=(0, 0, 0.006), mat=principled("alu", base=(0.5, 0.5, 0.52), rough=0.35, metal=0.8), parent=lp)
    box("laptop_lid", 0.30, 0.21, 0.008, loc=(0, 0, 0.016), mat=principled("alu", base=(0.5, 0.5, 0.52), rough=0.35, metal=0.8), parent=lp)

    # a glass + bottle (she opened something to celebrate / cope)
    bt = empty("bottle_g", loc=(-2.06, -0.86, T))
    cyl("bottle_body", 0.035, 0.20, seg=20, loc=(0, 0, 0.10), mat=glassm, parent=bt)
    cyl("bottle_neck", 0.012, 0.08, seg=16, loc=(0, 0, 0.24), mat=glassm, parent=bt)
    cyl("bottle_liquid", 0.032, 0.13, seg=20, loc=(0, 0, 0.065), mat=wine, parent=bt)
    gl = empty("glass_g", loc=(-1.98, -0.78, T))
    cyl("glass_body", 0.030, 0.09, seg=20, loc=(0, 0, 0.045), mat=glassm, parent=gl)
    cyl("glass_liquid", 0.026, 0.03, seg=20, loc=(0, 0, 0.02), mat=wine, parent=gl)

    # keys + phone face-down
    kg = empty("keys_g", loc=(-1.70, -0.86, T + 0.004), rot=(0, 0, math.radians(70)))
    torus("keys_ring", 0.016, 0.002, segM=14, segN=6, loc=(0, 0, 0), mat=steel, parent=kg)
    for i in range(3):
        box(f"key_{i}", 0.03, 0.008, 0.002, loc=(0.03, i * 0.006 - 0.006, 0), mat=steel, parent=kg)
    ph = box("phone", 0.075, 0.15, 0.008, loc=(-1.78, -1.44, T + 0.004),
             rot=(0, 0, math.radians(24)), mat=principled("phone", base=(0.03, 0.03, 0.035), rough=0.3))

    # sticky notes
    sticky = principled("sticky", base=(0.95, 0.85, 0.3), rough=0.7)
    for i, (sx, sy, rz) in enumerate([(-1.86, -0.60, 10), (-1.75, -1.05, -14), (-2.02, -1.15, 5)]):
        box(f"sticky_{i}", 0.075, 0.075, 0.001, loc=(sx, sy, T + 0.002),
            rot=(0, 0, math.radians(rz)), mat=sticky)
    # one stuck to the lamp shade area / wall near lamp
    box("sticky_lamp", 0.07, 0.07, 0.001, loc=(-2.14, -0.30, 1.05),
        rot=(math.radians(90), 0, 0), mat=sticky)


# ------------------------------------------------------------------ wall shelf above desk
def build_shelf():
    wood_shelf = wood("shelf_wood", c_light=(0.34, 0.22, 0.12), c_dark=(0.17, 0.09, 0.04),
                      grain=4, stretch=(1, 0.15, 1), rough=0.45)
    z = 1.42
    box("shelf_board", 0.20, 1.15, 0.03, loc=(-2.10, -0.80, z), mat=wood_shelf)
    box("shelf_brace1", 0.16, 0.02, 0.10, loc=(-2.12, -1.30, z - 0.06), mat=wood_shelf)
    box("shelf_brace2", 0.16, 0.02, 0.10, loc=(-2.12, -0.30, z - 0.06), mat=wood_shelf)
    # books standing on the shelf, spines facing +x
    rr = random.Random(21)
    cols = [(0.45, 0.15, 0.12), (0.15, 0.22, 0.30), (0.30, 0.28, 0.15),
            (0.20, 0.30, 0.22), (0.40, 0.30, 0.25), (0.25, 0.18, 0.28), (0.5, 0.4, 0.3)]
    y = -1.34
    i = 0
    while y < -0.42:
        th = rr.uniform(0.02, 0.045)
        h = rr.uniform(0.16, 0.24)
        d = rr.uniform(0.12, 0.16)
        c = cols[i % len(cols)]
        cov = principled(f"bookcov_{i}", base=c, rough=0.55)
        make_book(f"shelfbook_{i}", th, h, d, (-2.14, y + th / 2, z + 0.015),
                  cover=cov, pages=paper("bookpages", base=(0.9, 0.87, 0.78), rough=0.8))
        y += th + 0.004
        i += 1
    # a couple laid flat on top of the row
    make_book("flatbook_0", 0.03, 0.15, 0.12, (-2.12, -0.55, z + 0.015), rot=(0, 0, math.radians(90)),
              cover=principled("bookcov_f0", base=(0.35, 0.2, 0.15), rough=0.55),
              pages=paper("bookpages", base=(0.9, 0.87, 0.78), rough=0.8))
    # radio with a glowing dial
    rad = empty("radio_g", loc=(-2.10, -0.36, z + 0.015))
    box("radio_body", 0.10, 0.16, 0.10, loc=(0, 0, 0.05), mat=principled("radio_wood", base=(0.3, 0.18, 0.1), rough=0.5), parent=rad)
    box("radio_dial", 0.005, 0.10, 0.03, loc=(0.052, 0, 0.06), mat=emissive("dial", col=(1.0, 0.55, 0.18), strength=2.0), parent=rad)
    cyl("radio_knob", 0.012, 0.01, seg=12, rot=(0, math.radians(90), 0), loc=(0.052, -0.05, 0.03), mat=metal("radio_knobm", base=(0.6, 0.5, 0.3), rough=0.4), parent=rad)
    # small clock
    clk = empty("clock_g", loc=(-2.10, -1.20, z + 0.015))
    cyl("clock_face", 0.05, 0.02, seg=24, rot=(0, math.radians(90), 0), loc=(0, 0, 0.05), mat=principled("clock_face", base=(0.9, 0.88, 0.8), rough=0.4), parent=clk)
    box("clock_hand1", 0.004, 0.004, 0.035, loc=(0.012, 0, 0.06), rot=(math.radians(30), 0, 0), mat=principled("clock_hand", base=(0.1, 0.1, 0.1), rough=0.5), parent=clk)
    box("clock_hand2", 0.004, 0.03, 0.004, loc=(0.012, 0, 0.05), mat=principled("clock_hand", base=(0.1, 0.1, 0.1), rough=0.5), parent=clk)
    # a small framed photo standing on the shelf
    fr = empty("photo_g", loc=(-2.13, -0.62, z + 0.015), rot=(0, 0, math.radians(-12)))
    box("photo_frame", 0.014, 0.09, 0.12, loc=(0, 0, 0.06), mat=principled("photo_frame_m", base=(0.28, 0.18, 0.10), rough=0.5), parent=fr)
    box("photo_img", 0.004, 0.07, 0.10, loc=(0.008, 0, 0.06), mat=principled("photo_img_m", base=(0.55, 0.5, 0.45), rough=0.4), parent=fr)


# ------------------------------------------------------------------ floor props
def build_floor_props():
    # boots by the door (she kicked them off)
    boot_mat = leather = cloth("boot_leather", base=(0.16, 0.10, 0.07), rough=0.5, sheen=0.2)
    for i, (bx, by, rz) in enumerate([(-0.52, -1.52, 15), (-0.40, -1.46, -25)]):
        bg = empty(f"boot_g_{i}", loc=(bx, by, 0), rot=(0, 0, math.radians(rz)))
        box(f"boot_foot_{i}", 0.10, 0.24, 0.07, loc=(0, 0.05, 0.035), mat=boot_mat, parent=bg)
        cyl(f"boot_shaft_{i}", 0.055, 0.16, seg=16, loc=(0, -0.06, 0.14), mat=boot_mat, parent=bg)
        # one boot on its side
        if i == 1:
            bg.rotation_euler = Euler((0, math.radians(80), math.radians(-25)))
            bg.location = (-0.34, -1.42, 0.06)

    # slippers by the desk/chair
    slip = cloth("slipper", base=(0.5, 0.35, 0.3), rough=0.95, sheen=0.5)
    for i, (sx, sy, rz) in enumerate([(-1.30, -1.20, 30), (-1.22, -1.30, 10)]):
        sg = empty(f"slipper_g_{i}", loc=(sx, sy, 0.01), rot=(0, 0, math.radians(rz)))
        box(f"slipper_{i}", 0.09, 0.24, 0.03, loc=(0, 0, 0.015), mat=slip, parent=sg)

    # wastebasket with crumpled paper
    basket = empty("basket_g", loc=(-1.35, -0.10, 0))
    cyl("basket", 0.13, 0.26, seg=20, loc=(0, 0, 0.13), r2=0.16,
        mat=principled("basket_m", base=(0.3, 0.25, 0.2), rough=0.7), parent=basket, caps=False)
    paper_w = MATS.get("paper") or paper("paper")
    rr = random.Random(31)
    for i in range(5):
        s = sphere(f"crumple_{i}", rr.uniform(0.03, 0.05), seg=8, rings=6,
                   loc=(rr.uniform(-0.06, 0.06), rr.uniform(-0.06, 0.06), rr.uniform(0.1, 0.3)),
                   mat=paper_w, parent=basket)
        jitter(s, 0.02, seed=40 + i)
    # one crumpled on the floor
    s = sphere("crumple_floor", 0.045, seg=8, rings=6, loc=(-1.15, -0.35, 0.045), mat=paper_w)
    jitter(s, 0.02, seed=55)

    # stack of books on the floor by the bed
    cols = [(0.4, 0.16, 0.12), (0.16, 0.24, 0.3), (0.32, 0.3, 0.16), (0.22, 0.3, 0.24)]
    z = 0.0
    for i, c in enumerate(cols):
        b = box(f"floorbook_{i}", 0.16, 0.23, 0.035,
                loc=(-1.55 + rr.uniform(-0.01, 0.01), 0.10 + rr.uniform(-0.01, 0.01), z + 0.0175),
                rot=(0, 0, math.radians(rr.uniform(-8, 8))),
                mat=principled(f"floorbookc_{i}", base=c, rough=0.55))
        z += 0.035

    # potted plant (drooping, she forgot to water it) + watering can
    pot = principled("terracotta", base=(0.5, 0.26, 0.16), rough=0.7)
    leafm = cloth("leaf", base=(0.12, 0.25, 0.10), rough=0.6, sheen=0.3)
    leafm_dry = cloth("leaf_dry", base=(0.3, 0.28, 0.12), rough=0.7)
    pg = empty("plant_g", loc=(-1.38, -1.60, 0))
    cyl("plant_pot", 0.11, 0.16, seg=20, loc=(0, 0, 0.08), r2=0.14, mat=pot, parent=pg)
    cyl("plant_soil", 0.12, 0.02, seg=20, loc=(0, 0, 0.16), mat=principled("soil", base=(0.12, 0.08, 0.05), rough=0.9), parent=pg)
    rr2 = random.Random(9)
    for i in range(11):
        a = rr2.uniform(0, 2 * math.pi)
        L = rr2.uniform(0.30, 0.50)
        bend = rr2.uniform(0.30, 0.55)
        m = leafm if i % 3 else leafm_dry
        lf = make_leaf(f"leaf_{i}", L, 0.055, bend, (0, 0, 0.18), rot=(0, 0, a), mat=m, parent=pg)
    # watering can left out (she meant to)
    can = empty("can_g", loc=(-1.02, -1.52, 0), rot=(0, 0, math.radians(-40)))
    cyl("can_body", 0.09, 0.16, seg=20, loc=(0, 0, 0.08), mat=metal("can_metal", base=(0.5, 0.55, 0.55), rough=0.4), parent=can)
    spout = cyl("can_spout", 0.015, 0.16, seg=12, loc=(0.10, 0, 0.12), mat=metal("can_metal", base=(0.5, 0.55, 0.55), rough=0.4), parent=can)
    spout.rotation_euler = Euler((0, math.radians(50), 0))
    torus("can_handle", 0.05, 0.008, segM=16, segN=8, loc=(-0.06, 0, 0.14), rot=(math.radians(90), 0, 0), mat=metal("can_metal", base=(0.5, 0.55, 0.55), rough=0.4), parent=can)

    # coat on a hook + scarf (she was about to go out / went out)
    hookm = metal("hook", base=(0.4, 0.35, 0.3), rough=0.4)
    cyl("hook", 0.012, 0.06, seg=10, rot=(math.radians(90), 0, 0), loc=(0.05, -RY + 0.03, 1.62), mat=hookm)
    # a scarf tossed by the door (she was out in a minute)
    scarfm = cloth("scarf", base=(0.5, 0.2, 0.15), rough=0.95, sheen=0.5)
    sc = sphere("scarf_bundle", 0.09, seg=10, rings=8, loc=(-0.02, -1.48, 0.06),
                mat=scarfm, scale=(1.3, 1.0, 0.7))
    jitter(sc, 0.03, seed=62)

    # cardboard box (she was clearing up / moving something)
    card = principled("cardboard", base=(0.5, 0.38, 0.24), rough=0.85)
    bx = empty("box_g", loc=(0.85, -0.75, 0), rot=(0, 0, math.radians(12)))
    box("card_box", 0.4, 0.3, 0.3, loc=(0, 0, 0.15), mat=card, parent=bx)
    box("card_lid", 0.42, 0.32, 0.02, loc=(0.05, 0.05, 0.31), rot=(0, math.radians(-20), 0), mat=card, parent=bx)


# ------------------------------------------------------------------ window sill + wall notes
def build_sill_and_notes():
    # small candle / jar on the sill
    sill_z = WIN['z0'] - 0.02 + 0.015
    cx = (WIN['x0'] + WIN['x1']) / 2
    jar = glass("sill_jar", tint=(0.9, 0.95, 0.9), rough=0.05)
    cyl("sill_jar", 0.035, 0.09, seg=16, loc=(cx - 0.3, -RY + 0.08, sill_z + 0.045), mat=jar)
    # a little plant cutting in the jar
    leafm = MATS.get("leaf") or cloth("leaf", base=(0.12, 0.25, 0.10), rough=0.6)
    make_leaf("cutting", 0.12, 0.04, 0.02, (cx - 0.3, -RY + 0.08, sill_z + 0.09), rot=(math.radians(-20), 0, 0.4), mat=leafm)

    # index cards + a picture pinned on the left wall above the bed (her working wall)
    cardm = paper("index_card", base=(0.95, 0.93, 0.86), rough=0.7)
    rr = random.Random(77)
    for i in range(6):
        y = 0.80 + rr.uniform(-0.30, 0.40)
        z = 1.55 + rr.uniform(-0.22, 0.26)
        box(f"pinned_{i}", 0.001, 0.10, 0.06, loc=(-RX + 0.012, y, z),
            rot=(math.radians(rr.uniform(-6, 6)), 0, 0), mat=cardm)
    pfr = empty("wallpic_g", loc=(-RX + 0.02, 1.35, 1.60))
    box("wallpic_frame", 0.02, 0.30, 0.40, loc=(0, 0, 0), mat=principled("wallpic_m", base=(0.25, 0.16, 0.10), rough=0.5), parent=pfr)
    box("wallpic_img", 0.006, 0.26, 0.36, loc=(0.012, 0, 0), mat=principled("wallpic_img", base=(0.42, 0.40, 0.36), rough=0.5), parent=pfr)


# ------------------------------------------------------------------ lighting (ambient)
def build_lighting():
    # cool fill from the window (street/moon light outside) - the "answer" light
    add_light("window_fill", 'AREA',
              loc=((WIN['x0'] + WIN['x1']) / 2, -RY - 0.5, (WIN['z0'] + WIN['z1']) / 2),
              rot=(math.radians(90), 0, 0),
              energy=16, temperature=8000, shape='RECTANGLE',
              size=(WIN['x1'] - WIN['x0']), size_y=(WIN['z1'] - WIN['z0']))
    # very dim overall bounce so the room isn't pitch black away from the lamp
    add_light("ambient", 'AREA', loc=(0, 0, RZ - 0.05), rot=(math.pi, 0, 0),
              energy=1.5, temperature=6500, shape='RECTANGLE', size=3, size_y=2.5)


# ------------------------------------------------------------------ camera & render
def setup_camera():
    cam_data = bpy.data.cameras.new("cam")
    cam_data.lens = 28
    cam = bpy.data.objects.new("cam", cam_data)
    cam.location = (1.40, 0.62, 1.56)
    link(cam)
    SC.camera = cam
    # aim at the desk (the place the eye lands)
    target = Vector((-1.80, -0.78, 0.80))
    direction = target - Vector(cam.location)
    rot = direction.to_track_quat('-Z', 'Y').to_euler()
    cam.rotation_euler = rot
    cam_data.dof.use_dof = True
    cam_data.dof.focus_distance = direction.length
    cam_data.dof.aperture_fstop = 4.0
    return cam


def setup_render(samples=200, res=(1920, 1200)):
    sc = SC
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'GPU'
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.02
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    sc.cycles.denoising_use_gpu = True
    sc.cycles.max_bounces = 6
    sc.cycles.transmission_bounces = 6
    sc.cycles.volume_bounces = 1
    sc.cycles.volume_step_rate = 3.0
    sc.cycles.volume_max_steps = 192
    sc.cycles.sample_clamp_indirect = 8.0
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGB'
    sc.view_settings.view_transform = 'AgX'
    try:
        sc.view_settings.look = 'AgX - Medium High Contrast'
    except Exception:
        pass
    sc.view_settings.exposure = 0.55


def add_volume():
    # subtle dust/haze in the air so the lamp light has a body
    w = SC.world
    nt = w.node_tree
    out = nt.nodes["World Output"]
    vs = nt.nodes.new("ShaderNodeVolumeScatter")
    vs.inputs["Density"].default_value = 0.020
    vs.inputs["Anisotropy"].default_value = 0.45
    vs.inputs["Color"].default_value = (0.85, 0.78, 0.70, 1)
    nt.links.new(vs.outputs["Volume"], out.inputs["Volume"])


# ------------------------------------------------------------------ main
def main():
    # optional: blender --background --python make.py -- [resx resy samples]
    res = (1920, 1200); samples = 200
    argv = sys.argv
    if '--' in argv:
        a = argv[argv.index('--') + 1:]
        try:
            if len(a) >= 2: res = (int(a[0]), int(a[1]))
            if len(a) >= 3: samples = int(a[2])
        except Exception:
            pass
    reset()
    build_shell()
    build_window()
    build_door()
    build_exterior()
    build_desk()
    build_lamp()
    build_desk_props()
    build_shelf()
    build_chair()
    build_bed()
    build_rug()
    build_floor_props()
    build_sill_and_notes()
    build_lighting()
    add_volume()
    setup_camera()
    setup_render(samples=samples, res=res)

    blend_path = os.path.join(OUT_DIR, "room.blend")
    png_path = os.path.join(OUT_DIR, "room.png")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    # render to a temp then move, to control the exact filename
    tmp = os.path.join("/tmp", "room_render.png")
    SC.render.filepath = tmp
    bpy.ops.render.render(write_still=True)
    import shutil
    shutil.move(tmp, png_path)
    print("WROTE", blend_path, "and", png_path)


if __name__ == "__main__":
    main()