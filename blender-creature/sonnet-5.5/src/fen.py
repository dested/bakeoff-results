"""The fen: peat underfoot, pools, sedge and reeds, low morning light. All geometry and nodes."""
import bpy
import numpy as np
from mathutils import Vector

import anatomy
import look
import walk
from noise import fbm

PATH_HALF = 0.46  # the strip the animal walks on is dead flat at z = 0


def _link(ob, col):
    col.objects.link(ob)
    return ob


def _mesh(name, verts, faces, col=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata(np.asarray(verts).tolist(), [], faces)
    me.update()
    ob = bpy.data.objects.new(name, me)
    if col:
        col.objects.link(ob)
    return ob


def _colour(me, rgb):
    look.set_point_attr(me, 'col', np.concatenate([rgb, np.ones((len(rgb), 1))], axis=1), 'FLOAT_COLOR')


def ground_height(x, y):
    P = np.stack([x, y, np.zeros_like(x)], axis=1)
    off = look.smooth(PATH_HALF, PATH_HALF + 0.55, np.abs(y - 0.02))
    big = fbm(P * 0.85, 4, seed=101)
    fine = fbm(P * 5.0, 3, seed=102)
    pool = look.smooth(0.10, 0.34, -fbm(P * 0.62, 3, seed=103))
    h = off * (0.055 * big + 0.016 * fine + 0.014 - 0.085 * pool)
    return h


def ground(col):
    xs = np.concatenate([np.linspace(-14, -3, 30)[:-1], np.linspace(-3, 10, 381)[:-1], np.linspace(10, 24, 36)])
    ys = np.concatenate([np.linspace(-9, -3, 20)[:-1], np.linspace(-3, 4, 201)[:-1], np.linspace(4, 30, 70)])
    X, Y = np.meshgrid(xs, ys, indexing='ij')
    Z = ground_height(X.ravel(), Y.ravel())
    V = np.stack([X.ravel(), Y.ravel(), Z], axis=1)
    nx, ny = len(xs), len(ys)
    i = np.arange(nx - 1)[:, None] * ny + np.arange(ny - 1)[None, :]
    F = np.stack([i, i + ny, i + ny + 1, i + 1], axis=-1).reshape(-1, 4)
    ob = _mesh('peat', V, F.tolist(), col)
    ob.data.shade_smooth()
    # A second, out-of-sight user makes Cycles keep the ground in its own acceleration structure
    # instead of rebuilding it along with the moving animal every frame (saves ~40% of that build).
    twin = _link(bpy.data.objects.new('peat_twin', ob.data), col)
    twin.location = (0, 0, -600)

    P = V.copy()
    moss = look.smooth(-0.10, 0.28, fbm(P * np.array([2.3, 2.3, 1]), 4, seed=110))
    moss *= 0.25 + 0.75 * look.smooth(0.2, 0.75, np.abs(P[:, 1]))
    C = np.tile(np.array((0.052, 0.034, 0.021)), (len(P), 1))
    C = look.mix(C, (0.090, 0.060, 0.032), look.smooth(-0.2, 0.4, fbm(P * 7.0, 3, seed=111)))
    C = look.mix(C, (0.080, 0.105, 0.022), moss)
    C = look.mix(C, (0.19, 0.15, 0.045), moss * look.smooth(0.05, 0.45, fbm(P * 9.0, 3, seed=112)))
    trod = 1 - look.smooth(PATH_HALF - 0.1, PATH_HALF + 0.35, np.abs(P[:, 1]) + 0.12 * fbm(P * 3.0, 3, seed=114))
    C *= (1 + 0.45 * trod * (1 - 0.6 * moss))[:, None]
    bank = look.smooth(PATH_HALF, PATH_HALF + 0.12, np.abs(P[:, 1] - 0.02))
    C *= (1 - 0.62 * bank * look.smooth(0.016, -0.008, Z))[:, None]  # damp bank: darker, not shinier
    wet = look.smooth(0.0, -0.022, Z)
    wet = np.maximum(wet, look.smooth(0.05, 0.4, -fbm(P * 1.7, 3, seed=113)) * 0.6 * (1 - moss))
    C *= (1 - 0.45 * wet)[:, None]
    _colour(ob.data, C)
    look.set_point_attr(ob.data, 'wet', wet, 'FLOAT')

    m, nt, bsdf = look._nodes('peat')
    colattr, wetattr = look._attr(nt, 'col'), look._attr(nt, 'wet')
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    pos = geo.outputs['Position']
    crumbs = look._noise(nt, pos, 38.0, 4.0)
    specks = look._noise(nt, pos, 150.0, 2.0)
    k = look._math(nt, 'ADD', look._math(nt, 'MULTIPLY', crumbs, 1.5), look._math(nt, 'MULTIPLY', specks, 1.1))
    k = look._math(nt, 'SUBTRACT', k, 0.30)
    mul = nt.nodes.new('ShaderNodeVectorMath')
    mul.operation = 'SCALE'
    nt.links.new(colattr.outputs['Color'], mul.inputs[0])
    nt.links.new(k, mul.inputs['Scale'])
    nt.links.new(mul.outputs[0], bsdf.inputs['Base Color'])
    rough = look._math(nt, 'SUBTRACT', 0.95, look._math(nt, 'MULTIPLY', wetattr.outputs['Fac'], 0.50))
    nt.links.new(rough, bsdf.inputs['Roughness'])
    bsdf.inputs['Specular IOR Level'].default_value = 0.14
    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.8
    bump.inputs['Distance'].default_value = 0.016
    nt.links.new(look._math(nt, 'ADD', crumbs, look._math(nt, 'MULTIPLY', specks, 0.4)), bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    ob.data.materials.append(m)

    water = _mesh('pool_water', [(-60, -60, -0.014), (70, -60, -0.014), (70, 60, -0.014), (-60, 60, -0.014)],
                  [(0, 1, 2, 3)], col)
    m, nt, bsdf = look._nodes('pool_water')
    bsdf.inputs['Base Color'].default_value = (0.020, 0.016, 0.009, 1)
    bsdf.inputs['Roughness'].default_value = 0.035
    bsdf.inputs['IOR'].default_value = 1.33
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.12
    bump.inputs['Distance'].default_value = 0.01
    nt.links.new(look._noise(nt, geo.outputs['Position'], 9.0), bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    water.data.materials.append(m)


# ---------------------------------------------------------------- plants
def plant_material():
    m, nt, bsdf = look._nodes('sedge')
    col = look._attr(nt, 'col')
    info = nt.nodes.new('ShaderNodeObjectInfo')
    k = look._math(nt, 'ADD', look._math(nt, 'MULTIPLY', info.outputs['Random'], 0.7), 0.65)
    mul = nt.nodes.new('ShaderNodeVectorMath')
    mul.operation = 'SCALE'
    nt.links.new(col.outputs['Color'], mul.inputs[0])
    nt.links.new(k, mul.inputs['Scale'])
    nt.links.new(mul.outputs[0], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.6
    # let the low sun glow through the blades
    trans = nt.nodes.new('ShaderNodeBsdfTranslucent')
    nt.links.new(mul.outputs[0], trans.inputs['Color'])
    mixer = nt.nodes.new('ShaderNodeMixShader')
    mixer.inputs['Fac'].default_value = 0.32
    out = nt.nodes['Material Output']
    nt.links.new(bsdf.outputs[0], mixer.inputs[1])
    nt.links.new(trans.outputs[0], mixer.inputs[2])
    nt.links.new(mixer.outputs[0], out.inputs['Surface'])
    return m


def _blade(verts, faces, cols, base, lean, height, width, droop, c0, c1, segs=5):
    start = len(verts)
    side = np.array([-lean[1], lean[0], 0.0])
    side /= max(np.linalg.norm(side), 1e-6)
    for i in range(segs + 1):
        t = i / segs
        p = base + np.array([lean[0] * t * height + lean[0] * droop * t * t * height,
                             lean[1] * t * height + lean[1] * droop * t * t * height,
                             height * (t - droop * 0.55 * t ** 3)])
        w = width * (1 - t ** 1.6) + 0.0004
        verts.append(p - side * w)
        verts.append(p + side * w)
        c = np.asarray(c0) * (1 - t) + np.asarray(c1) * t
        cols.append(c)
        cols.append(c)
    for i in range(segs):
        a = start + 2 * i
        faces.append((a, a + 1, a + 3, a + 2))


def tussock(name, rng, blades, height, spread, palette, material, width=0.0045):
    verts, faces, cols = [], [], []
    for _ in range(blades):
        ang = rng.rand() * 6.2832
        rad = spread * np.sqrt(rng.rand())
        base = np.array([np.cos(ang) * rad, np.sin(ang) * rad, -0.01])
        out = ang + rng.randn() * 0.5
        lean = np.array([np.cos(out), np.sin(out)]) * (0.08 + 0.45 * rng.rand() ** 1.5)
        c0, c1 = palette[rng.randint(len(palette))]
        _blade(verts, faces, cols, base, lean, height * (0.45 + 0.6 * rng.rand()), width * (0.6 + 0.7 * rng.rand()),
               0.15 + 0.7 * rng.rand(), c0, c1)
    me = bpy.data.meshes.new(name)
    me.from_pydata(np.array(verts).tolist(), [], faces)
    me.update()
    _colour(me, np.array(cols))
    me.materials.append(material)
    return me


def cattail(name, rng, material):
    verts, faces, cols = [], [], []
    for _ in range(16):
        ang = rng.rand() * 6.2832
        base = np.array([np.cos(ang) * 0.06 * rng.rand(), np.sin(ang) * 0.06 * rng.rand(), -0.02])
        lean = np.array([np.cos(ang), np.sin(ang)]) * (0.04 + 0.18 * rng.rand())
        _blade(verts, faces, cols, base, lean, 0.7 + 0.7 * rng.rand(), 0.016, 0.1 + 0.5 * rng.rand(),
               (0.055, 0.075, 0.020), (0.36, 0.27, 0.09), 7)
    for _ in range(3):
        bx, by = rng.randn(2) * 0.05
        h = 0.9 + 0.5 * rng.rand()
        for z0, z1, r, c in ((-0.02, h, 0.0095, (0.24, 0.19, 0.07)), (h, h + 0.12, 0.016, (0.13, 0.062, 0.022)),
                             (h + 0.12, h + 0.20, 0.0042, (0.34, 0.25, 0.10))):
            start = len(verts)
            for z in (z0, z1):
                for k in range(8):
                    t = k / 8 * 6.2832
                    verts.append(np.array([bx + np.cos(t) * r, by + np.sin(t) * r, z]))
                    cols.append(np.array(c))
            for k in range(8):
                a, b = start + k, start + (k + 1) % 8
                faces.append((a, b, b + 8, a + 8))
            faces.append(tuple(start + 8 + k for k in range(8)))
    me = bpy.data.meshes.new(name)
    me.from_pydata(np.array(verts).tolist(), [], faces)
    me.update()
    _colour(me, np.array(cols))
    me.materials.append(material)
    return me


def treeline(col, rng):
    """Hazy willow scrub far off, so the horizon is a place and not a band of grey."""
    import bmesh
    m, nt, bsdf = look._nodes('far_willow')
    bsdf.inputs['Base Color'].default_value = (0.0, 0.0, 0.0, 1)
    bsdf.inputs['Specular IOR Level'].default_value = 0.0
    info = nt.nodes.new('ShaderNodeObjectInfo')
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (0.105, 0.135, 0.115, 1)
    ramp.color_ramp.elements[1].color = (0.285, 0.305, 0.270, 1)
    nt.links.new(info.outputs['Random'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], bsdf.inputs['Emission Color'])
    bsdf.inputs['Emission Strength'].default_value = 1.0
    meshes = []
    for i in range(4):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=5, radius=1.0)
        P = np.array([v.co for v in bm.verts])
        k = 1.0 + 0.55 * fbm(P * 2.3 + i * 7.0, 4, seed=130) + 0.30 * fbm(P * 9.0, 2, seed=131)
        for v, f in zip(bm.verts, k):
            v.co *= f
        me = bpy.data.meshes.new('willow%d' % i)
        bm.to_mesh(me)
        bm.free()
        me.materials.append(m)
        meshes.append(me)
    for n in range(260):
        ang = rng.uniform(0, 6.2832)
        dist = rng.uniform(34, 52)
        ob = bpy.data.objects.new('willow', meshes[rng.randint(4)])
        h = rng.uniform(0.5, 2.0) ** 1.0
        ob.location = (4 + dist * np.cos(ang), dist * np.sin(ang), h * 0.25)
        ob.scale = (h * 1.5, h * 1.5, h * 0.8)
        ob.rotation_euler = (0, 0, rng.uniform(0, 6.2832))
        col.objects.link(ob)


def scatter(col, meshes, rng, count, xr, yr, scale, keep=lambda x, y: True, label='plant', clump=0.0):
    made = 0
    centres = [(rng.uniform(*xr), rng.uniform(*yr)) for _ in range(max(count // 6, 1))]
    while made < count:
        if rng.rand() < clump:
            cx, cy = centres[rng.randint(len(centres))]
            x, y = cx + rng.randn() * 0.35, cy + rng.randn() * 0.3
        else:
            x, y = rng.uniform(*xr), rng.uniform(*yr)
        if not keep(x, y):
            continue
        ob = bpy.data.objects.new(label, meshes[rng.randint(len(meshes))])
        z = float(ground_height(np.array([x]), np.array([y]))[0])
        ob.location = (x, y, z)
        ob.rotation_euler = (0, 0, rng.rand() * 6.2832)
        s = rng.uniform(*scale)
        ob.scale = (s, s, s * rng.uniform(0.85, 1.15))
        col.objects.link(ob)
        made += 1


def plants(col):
    rng = np.random.RandomState(4)
    mat = plant_material()
    green = [((0.030, 0.052, 0.010), (0.22, 0.26, 0.055)), ((0.055, 0.070, 0.015), (0.40, 0.31, 0.085)),
             ((0.085, 0.062, 0.022), (0.55, 0.38, 0.13))]
    straw = [((0.12, 0.080, 0.030), (0.62, 0.45, 0.19)), ((0.09, 0.055, 0.022), (0.42, 0.24, 0.08))]
    mossy = [((0.035, 0.070, 0.008), (0.20, 0.27, 0.035)), ((0.075, 0.080, 0.012), (0.34, 0.30, 0.055))]
    big = [tussock('sedge%d' % i, rng, 190, 0.46, 0.085, green if i < 3 else straw, mat) for i in range(5)]
    small = [tussock('tuft%d' % i, rng, 60, 0.17, 0.045, green + straw, mat, 0.0028) for i in range(4)]
    moss = [tussock('moss%d' % i, rng, 160, 0.030, 0.085, mossy, mat, 0.0030) for i in range(4)]
    reed = [cattail('cattail%d' % i, rng, mat) for i in range(4)]
    x = (-3.0, 10.5)
    far = lambda lim: (lambda px, py: py > lim + 0.25 * np.sin(px * 2.1))
    scatter(col, moss, rng, 700, x, (-2.4, 1.6), (0.5, 1.3), lambda px, py: abs(py) > 0.34 or rng.rand() < 0.10,
            'moss', 0.6)
    scatter(col, small, rng, 260, x, (0.55, 2.0), (0.6, 1.3), far(0.55), 'tuft', 0.7)
    scatter(col, small, rng, 45, x, (-2.6, -0.85), (0.35, 0.6), lambda px, py: True, 'tuft_front', 0.7)
    scatter(col, big, rng, 210, (-4, 13), (1.35, 4.2), (0.55, 1.15), far(1.35), 'sedge', 0.7)
    scatter(col, big, rng, 240, (-7, 17), (4.0, 10.0), (0.8, 1.5), label='sedge', clump=0.6)
    scatter(col, reed, rng, 260, (-7, 17), (2.7, 9.0), (0.55, 1.0), far(2.7), 'cattail', 0.75)
    scatter(col, reed, rng, 260, (-12, 22), (9.0, 20.0), (0.8, 1.4), label='cattail', clump=0.7)
    # far back along the path, as the three-quarter camera sees it; nothing tall in front of the animal
    scatter(col, big, rng, 80, (-7, -2.6), (-1.6, 2.4), (0.7, 1.3), lambda px, py: True, 'sedge', 0.7)
    scatter(col, reed, rng, 120, (-14, -3.5), (-8.0, 8.0), (0.7, 1.2), label='cattail', clump=0.7)

    treeline(col, rng)

    # pebbles and dead stems on the path give the eye something to measure the stride against
    stones = []
    for i in range(3):
        import bmesh
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
        for v in bm.verts:
            v.co *= 1.0 + 0.35 * (rng.rand() - 0.5)
            v.co.z *= 0.5
        me = bpy.data.meshes.new('pebble%d' % i)
        bm.to_mesh(me)
        bm.free()
        _colour(me, np.tile(np.array([(0.16, 0.13, 0.09), (0.09, 0.075, 0.06), (0.24, 0.19, 0.12)][i]),
                            (len(me.vertices), 1)))
        me.materials.append(look.plain_material('pebble%d' % i, 0.55))
        stones.append(me)
    scatter(col, stones, rng, 420, x, (-1.6, 1.4), (0.005, 0.020), label='pebble')
    straws = []
    for i in range(3):
        verts, faces, cols = [], [], []
        _blade(verts, faces, cols, np.array([0, 0, 0.004]), np.array([1.0, 0.05]), 0.0001, 0.0001, 0, (0, 0, 0), (0, 0, 0))
        verts, faces, cols = [], [], []
        ln = 0.12 + 0.1 * rng.rand()
        for k in range(6):
            t = k / 5
            p = np.array([t * ln, 0.012 * np.sin(t * 3 + i), 0.003 + 0.002 * np.sin(t * 7)])
            verts += [p + (0, 0.0022, 0), p - (0, 0.0022, 0)]
            cols += [np.array((0.20, 0.135, 0.055))] * 2
        faces = [(2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2) for k in range(5)]
        me = bpy.data.meshes.new('straw%d' % i)
        me.from_pydata(np.array(verts).tolist(), [], faces)
        _colour(me, np.array(cols))
        me.materials.append(mat)
        straws.append(me)
    scatter(col, straws, rng, 260, x, (-1.5, 1.3), (0.6, 1.3), label='straw')


# ---------------------------------------------------------------- footprints
def footprints(col, last_frame=walk.LAST_FRAME):
    """A wet print appears where each paw has stood, from the moment it lifts."""
    # one soft-edged sheet per paw shape: darker, damper peat with a dished rim in the bump
    m, nt, bsdf = look._nodes('wet_print')
    bsdf.inputs['Base Color'].default_value = (0.017, 0.010, 0.005, 1)
    bsdf.inputs['Roughness'].default_value = 0.78
    bsdf.inputs['Specular IOR Level'].default_value = 0.08
    depth = look._attr(nt, 'depth')
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    grit = look._noise(nt, geo.outputs['Position'], 90.0, 3.0)
    alpha = look._math(nt, 'MULTIPLY', depth.outputs['Fac'], look._math(nt, 'ADD', 0.45, grit))
    nt.links.new(look._math(nt, 'MINIMUM', alpha, 0.88), bsdf.inputs['Alpha'])
    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.9
    bump.inputs['Distance'].default_value = 0.012
    bump.invert = True
    nt.links.new(look._math(nt, 'ADD', depth.outputs['Fac'], look._math(nt, 'MULTIPLY', grit, 0.35)),
                 bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    shapes = {}
    for front in (True, False):
        scale = 1.0 if front else 0.92
        blobs = [(0.008, 0.0, 0.043 * scale, 0.052 * scale)]
        base = anatomy.FRONT['toej'] * 0
        blobs += [(tip[0] - 0.002, tip[1], r * 1.02, r * 0.92) for _, tip, r in anatomy.toe_points(base, 1, scale)]
        nx, ny = 56, 56
        X, Y = np.meshgrid(np.linspace(-0.065, 0.125, nx), np.linspace(-0.095, 0.095, ny), indexing='ij')
        dep = np.zeros_like(X)
        for cx, cy, rx, ry in blobs:
            q = np.sqrt(((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2)
            dep = np.maximum(dep, 1.0 - look.smooth(0.65, 1.25, q))
        V_ = np.stack([X, Y, np.full_like(X, 0.0009)], axis=-1).reshape(-1, 3)
        i = np.arange(nx - 1)[:, None] * ny + np.arange(ny - 1)[None, :]
        F = np.stack([i, i + ny, i + ny + 1, i + 1], axis=-1).reshape(-1, 4)
        F = F[dep.ravel()[F].max(axis=1) > 0]
        ob = _mesh('print_front' if front else 'print_hind', V_, F.tolist())
        look.set_point_attr(ob.data, 'depth', dep.ravel(), 'FLOAT')
        ob.data.materials.append(m)
        shapes[front] = ob.data
        bpy.data.objects.remove(ob)
    for name, L in walk.LEGS.items():
        for k in range(-1, walk.CYCLES + 1):
            touchdown = (k + L['phase']) * walk.T
            lifts = touchdown + walk.DUTY * walk.T
            J, _, _, _ = walk.foot_state(name, touchdown + 0.5 * walk.DUTY * walk.T)
            first_seen = int(np.floor(lifts * walk.FPS)) + 2
            if first_seen > last_frame:
                continue
            ob = bpy.data.objects.new('print', shapes[L['front']])
            ob.location = (J[0], J[1], 0.0)
            if L['side'] < 0:
                ob.scale = (1, -1, 1)
            col.objects.link(ob)
            if first_seen > 1:
                for attr in ('hide_render', 'hide_viewport'):
                    setattr(ob, attr, True)
                    ob.keyframe_insert(attr, frame=1)
                    setattr(ob, attr, False)
                    ob.keyframe_insert(attr, frame=first_seen)


# ---------------------------------------------------------------- light and sky
def sky_and_sun(col):
    world = bpy.data.worlds.new('fen_sky')
    bpy.context.scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    bg = nt.nodes['Background']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    cr = ramp.color_ramp
    cr.elements[0].position = 0.0
    cr.elements[0].color = (0.50, 0.46, 0.36, 1)
    cr.elements[1].position = 1.0
    cr.elements[1].color = (0.17, 0.29, 0.52, 1)
    for pos, colr in ((0.025, (0.86, 0.70, 0.48, 1)), (0.075, (0.62, 0.66, 0.70, 1)), (0.30, (0.33, 0.47, 0.70, 1))):
        e = cr.elements.new(pos)
        e.color = colr
    nt.links.new(sep.outputs['Z'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = 0.85

    def sun(name, toward, energy, colour, angle):
        light = bpy.data.lights.new(name, 'SUN')
        light.energy = energy
        light.color = colour
        light.angle = angle
        ob = bpy.data.objects.new(name, light)
        ob.rotation_euler = Vector(toward).normalized().to_track_quat('Z', 'Y').to_euler()
        col.objects.link(ob)

    sun('low_sun', (0.55, -0.55, 0.52), 4.3, (1.0, 0.84, 0.62), 0.06)
    sun('rim_sun', (-0.60, 0.72, 0.36), 4.0, (1.0, 0.72, 0.42), 0.04)
    sun('fill_sun', (-0.20, -0.92, 0.30), 0.85, (0.74, 0.83, 1.0), 0.8)  # soft, cool, lifts the legs


def build():
    col = bpy.data.collections.new('fen')
    bpy.context.scene.collection.children.link(col)
    ground(col)
    plants(col)
    footprints(col)
    sky_and_sun(col)
    return col
