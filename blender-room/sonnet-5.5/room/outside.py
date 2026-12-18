"""The garden at 4.37 in the morning: frost, two trails of footprints, the barn, the comet."""
import math
import random

import bpy
from mathutils import Vector, noise

from . import geo, mats
from .layout import BACK, CAM, FWD, WALL_T, at_depth

R = math.radians
Y0 = BACK + WALL_T + 0.02


def ground_z(x, y):
    z = -0.07 - max(0.0, y - 3.0) * 0.058
    return z + 0.025 * noise.noise(Vector((x * 1.3, y * 1.3, 0))) * min(1.0, (y - Y0) * 2)


def world():
    w = bpy.data.worlds.new('night')
    bpy.context.scene.world = w
    nt = w.node_tree
    nt.nodes.clear()
    N = nt.nodes.new
    L = nt.links.new
    tc = N('ShaderNodeTexCoord')
    sep = N('ShaderNodeSeparateXYZ')
    L(tc.outputs['Generated'], sep.inputs[0])
    ramp = N('ShaderNodeValToRGB')
    L(sep.outputs['Z'], ramp.inputs['Fac'])
    cr = ramp.color_ramp
    stops = [(0.0, '#4a6590'), (0.035, '#33518a'), (0.09, '#1c3266'), (0.2, '#0e1b44'), (0.6, '#070d26')]
    while len(cr.elements) < len(stops):
        cr.elements.new(0.5)
    for el, (p, c) in zip(cr.elements, stops):
        el.position = p
        el.color = mats.lin(c)

    def stars(scale, radius, strength, keep):
        v = N('ShaderNodeTexVoronoi')
        v.inputs['Scale'].default_value = scale
        L(tc.outputs['Generated'], v.inputs['Vector'])
        dot = N('ShaderNodeMapRange')
        dot.inputs['From Min'].default_value = radius * 0.55
        dot.inputs['From Max'].default_value = radius
        dot.inputs['To Min'].default_value = 1.0
        dot.inputs['To Max'].default_value = 0.0
        L(v.outputs['Distance'], dot.inputs['Value'])
        col = N('ShaderNodeSeparateColor')
        L(v.outputs['Color'], col.inputs[0])
        sel = N('ShaderNodeMapRange')
        sel.inputs['From Min'].default_value = keep
        sel.inputs['From Max'].default_value = 1.0
        L(col.outputs[0], sel.inputs['Value'])
        pw = N('ShaderNodeMath')
        pw.operation = 'POWER'
        L(sel.outputs[0], pw.inputs[0])
        pw.inputs[1].default_value = 2.2
        m = N('ShaderNodeMath')
        m.operation = 'MULTIPLY'
        L(dot.outputs[0], m.inputs[0])
        L(pw.outputs[0], m.inputs[1])
        m2 = N('ShaderNodeMath')
        m2.operation = 'MULTIPLY'
        L(m.outputs[0], m2.inputs[0])
        m2.inputs[1].default_value = strength
        return m2.outputs[0]

    s1 = stars(210, 0.11, 7.0, 0.55)
    s2 = stars(75, 0.075, 16.0, 0.6)
    add = N('ShaderNodeMath')
    add.operation = 'ADD'
    L(s1, add.inputs[0])
    L(s2, add.inputs[1])
    above = N('ShaderNodeMapRange')
    above.inputs['From Min'].default_value = 0.005
    above.inputs['From Max'].default_value = 0.05
    L(sep.outputs['Z'], above.inputs['Value'])
    st = N('ShaderNodeMath')
    st.operation = 'MULTIPLY'
    L(add.outputs[0], st.inputs[0])
    L(above.outputs[0], st.inputs[1])
    bg = N('ShaderNodeBackground')
    L(ramp.outputs['Color'], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = 0.85
    bgs = N('ShaderNodeBackground')
    bgs.inputs['Color'].default_value = mats.lin('#dde8ff')
    L(st.outputs[0], bgs.inputs['Strength'])
    ad = N('ShaderNodeAddShader')
    L(bg.outputs[0], ad.inputs[0])
    L(bgs.outputs[0], ad.inputs[1])
    out = N('ShaderNodeOutputWorld')
    L(ad.outputs[0], out.inputs['Surface'])


def _prints():
    """Two trails from the step to the gate: hers (big) and Sam's (small)."""
    out = []
    rng = random.Random(8)

    def trail(path, stride, length, width, spread):
        pts = geo.catmull([(x, y, 0) for x, y in path], 24)
        acc, side = stride * 0.8, 1
        last = pts[0]
        for p in pts[1:]:
            acc += (p - last).length
            d = (p - last).normalized() if (p - last).length else Vector((0, 1, 0))
            last = p
            if acc >= stride:
                acc = 0.0
                side = -side
                n = Vector((-d.y, d.x, 0))
                q = p + n * side * spread + Vector((rng.uniform(-.015, .015), rng.uniform(-.015, .015), 0))
                out.append((q.x, q.y, math.atan2(d.y, d.x) + rng.uniform(-.1, .1), length, width, side))

    trail([(0.86, 1.80), (1.05, 2.45), (1.55, 3.3), (2.15, 4.5), (2.62, 6.1), (2.9, 8.2)], 0.50, 0.42, 0.135, 0.13)
    trail([(1.30, 1.84), (1.65, 2.55), (2.10, 3.5), (2.62, 4.7), (2.95, 6.1), (3.2, 8.0)], 0.28, 0.21, 0.072, 0.075)
    return out


def _inside_print(x, y, prints):
    for px, py, a, ln, wd, _ in prints:
        dx, dy = x - px, y - py
        if abs(dx) > 0.2 or abs(dy) > 0.2:
            continue
        u = dx * math.cos(a) + dy * math.sin(a)
        v = -dx * math.sin(a) + dy * math.cos(a)
        if (u / (ln * 0.56)) ** 2 + (v / (wd * 0.6)) ** 2 < 1:
            return True
    return False


def ground():
    geo.set_collection('Outside')
    prints = _prints()
    gm = mats.frost_ground('frost')
    xs = [-14 + i * 0.3 for i in range(0, 45)] + [-0.6 + i * 0.08 for i in range(0, 62)] + \
        [4.4 + i * 0.4 for i in range(0, 50)]
    xs = sorted(set(round(x, 3) for x in xs))
    ys = [Y0 + i * 0.09 for i in range(0, 70)]
    while ys[-1] < 46:
        ys.append(ys[-1] * 1.05)
    verts, faces = [], []
    for y in ys:
        for x in xs:
            verts.append((x, y, ground_z(x, y)))
    n = len(xs)
    for j in range(len(ys) - 1):
        for i in range(n - 1):
            a = j * n + i
            faces.append((a, a + 1, a + n + 1, a + n))
    geo.mesh('garden_ground', verts, faces, gm, smooth=True)

    # pressed-flat prints: a boot sole and heel, with the tread left standing
    pm = mats.basic('print', '#0c141c', rough=0.8, spec=0.2)
    tm = mats.basic('tread', '#3d4c55', rough=0.8, spec=0.3)
    rim = mats.basic('print_rim', '#8295a0', rough=0.8, spec=0.2, mottle=0.6, mottle_scale=60)
    sole = [(0.50, 0.0), (0.47, 0.24), (0.38, 0.42), (0.22, 0.50), (0.06, 0.45), (-0.07, 0.32), (-0.08, 0.0),
            (-0.07, -0.30), (0.06, -0.40), (0.22, -0.48), (0.38, -0.40), (0.47, -0.22)]
    heel = [(-0.19, 0.0), (-0.20, 0.36), (-0.34, 0.41), (-0.46, 0.30), (-0.50, 0.0), (-0.46, -0.30), (-0.34, -0.41), (-0.20, -0.36)]
    rag = random.Random(91)
    for x, y, a, ln, wd, side in prints:
        ca, sa = math.cos(a), math.sin(a)

        def put(outline, lift, mat):
            pts = []
            dense = []
            for (u0, v0), (u1, v1) in zip(outline, outline[1:] + outline[:1]):
                for k_ in range(3):
                    t = k_ / 3
                    dense.append((u0 + (u1 - u0) * t + rag.uniform(-.02, .02), v0 + (v1 - v0) * t + rag.uniform(-.045, .045)))
            for u, v in dense:
                u, v = u * ln, v * wd * (1 if side > 0 else -1)
                px, py = x + u * ca - v * sa, y + u * sa + v * ca
                pts.append((px, py, ground_z(px, py) + lift))
            if side < 0:
                pts.reverse()
            geo.mesh('footprint', pts, [tuple(range(len(pts)))], mat)

        put([(u * 1.07 + 0.02, v * 1.1) for u, v in sole], 0.008, rim)
        put([(-0.31 + (u + 0.34) * 1.08, v * 1.1) for u, v in heel], 0.0085, rim)
        put(sole, 0.012, pm)
        put(heel, 0.012, pm)
        for u0 in (0.05, 0.19, 0.33):
            put([(u0, -0.3), (u0 + 0.045, -0.3), (u0 + 0.045, 0.3), (u0, 0.3)], 0.014, tm)

    # grass blades, stiff with frost, missing where someone trod
    frost = [mats.basic('blade_%d' % i, c, rough=0.6, spec=0.6) for i, c in
             enumerate(('#8fa3a6', '#647a70', '#b9c8d0'))]
    bverts = [[], [], []]
    bfaces = [[], [], []]
    rng = random.Random(21)
    count = 0
    while count < 42000:
        y = Y0 + (rng.random() ** 1.7) * 8.0
        x = rng.uniform(-0.5, 0.5 + (y - Y0) * 0.9 + 1.6)
        if _inside_print(x, y, prints):
            continue
        count += 1
        k = rng.randrange(3)
        h = rng.uniform(0.018, 0.055)
        a = rng.uniform(0, math.tau)
        w = 0.0035
        z = ground_z(x, y) - 0.004
        dx, dy = math.cos(a) * w, math.sin(a) * w
        lx, ly = rng.uniform(-.025, .025), rng.uniform(-.025, .025)
        base = len(bverts[k])
        bverts[k] += [(x - dx, y - dy, z), (x + dx, y + dy, z), (x + lx, y + ly, z + h)]
        bfaces[k].append((base, base + 1, base + 2))
    for k in range(3):
        geo.mesh('grass_%d' % k, bverts[k], bfaces[k], frost[k])

    # stepping stones beside the door
    sm = mats.basic('flag', '#4f5458', rough=0.8, mottle=0.45, mottle_scale=9, bump=0.8, bump_scale=60)
    for i, (x, y) in enumerate([(0.25, 2.3), (-0.1, 3.0), (-0.35, 3.8)]):
        geo.sphere('flagstone', 0.26, (x, y, ground_z(x, y) - 0.02), sm, scale=(1.1, 0.8, 0.14),
                   noise_amp=0.05, noise_scale=6, seed=i)


def tree(base, height, seed, mat):
    rng = random.Random(seed)

    def branch(p, d, ln, r, depth):
        mid = p + d * ln * 0.55 + Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-.4, .6))) * ln * 0.09
        end = p + d * ln
        geo.tube('limb', [p, mid, end], r, mat, radii=[1.0, 0.82, 0.62], res=1, smooth=3)
        if depth <= 0:
            return
        for i in range(3 if depth > 2 else 2):
            nd = d + Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-0.25, 0.75))) * 0.85
            nd.normalize()
            start = p.lerp(end, rng.uniform(0.62, 1.0))
            branch(start, nd, ln * rng.uniform(0.62, 0.8), r * 0.55, depth - 1)

    branch(Vector(base), Vector((0, 0, 1)), height * 0.42, height * 0.028, 5)


def landscape():
    geo.set_collection('Outside')
    bark = mats.basic('bark', '#07090c', rough=0.95, spec=0.05)

    # hills: two ridges
    for depth_y, zbase, amp, col, seed in ((42.0, -1.6, 1.5, '#0b1220', 4), (31.0, -2.1, 0.9, '#0a0f17', 9)):
        verts, faces = [], []
        n = 140
        for i in range(n + 1):
            x = -35 + i * 0.55
            h = zbase + amp * (0.6 * noise.noise(Vector((x * 0.09 + seed, seed, 0))) +
                               0.25 * noise.noise(Vector((x * 0.37, seed * 2, 0))) + 0.55) + \
                0.16 * noise.noise(Vector((x * 2.1, seed, 1)))
            verts += [(x, depth_y, -6.0), (x, depth_y, h)]
        for i in range(n):
            a = i * 2
            faces.append((a, a + 2, a + 3, a + 1))
        geo.mesh('ridge', verts, faces, mats.basic('ridge_%d' % seed, col, rough=1.0, spec=0.0))

    # Hendry's barn, under the comet
    c = at_depth(1372, 322, 21.0)
    gz = ground_z(c.x, c.y) - 0.3
    wall = mats.basic('barnwall', '#1d1a1c', rough=0.9, spec=0.1, mottle=0.5, mottle_scale=2.0)
    roof = mats.basic('barnroof', '#4a5872', rough=0.5, spec=0.4, mottle=0.45, mottle_scale=5.0, bump=1.0, bump_scale=9)
    top = at_depth(1372, 222, 21.0).z
    eave = at_depth(1372, 280, 21.0).z
    hw, hd = 1.75, 1.2
    geo.box('barn_body', (hw * 2, hd * 2, eave - gz), (c.x, c.y, (eave + gz) / 2), mat=wall)
    for side in (-1, 1):
        verts = [(c.x - hw - 0.2, c.y + side * (hd + 0.15), eave - 0.05), (c.x + hw + 0.2, c.y + side * (hd + 0.15), eave - 0.05),
                 (c.x + hw + 0.2, c.y, top), (c.x - hw - 0.2, c.y, top)]
        geo.mesh('barn_roof', verts, [(0, 1, 2, 3)], roof)
    for side in (-1, 1):
        x = c.x + side * hw
        geo.mesh('barn_gable', [(x, c.y - hd, eave - 0.05), (x, c.y + hd, eave - 0.05), (x, c.y, top - 0.03)],
                 [(0, 1, 2)], wall)
    rng = random.Random(77)
    boards = [mats.basic('plank_%d' % i, col, rough=0.9, spec=0.1, mottle=0.4, mottle_scale=5) for i, col in
              enumerate(('#322a28', '#27211f', '#3c322e'))]
    x = c.x - hw + 0.02
    while x < c.x + hw - 0.1:
        bw = rng.uniform(0.13, 0.22)
        geo.box('barn_plank', (bw - 0.025, 0.04, eave - gz - 0.08), (x + bw / 2, c.y - hd - 0.012, (eave + gz) / 2), mat=rng.choice(boards))
        x += bw
    for k in range(1, 7):
        t = k / 7
        geo.box('tile_row', (hw * 2 + 0.4, 0.04, 0.025), (c.x, c.y - (hd + 0.15) * (1 - t), eave - 0.05 + (top - eave + 0.05) * t), mat=boards[1])
    geo.box('barn_ridge', (hw * 2 + 0.45, 0.09, 0.07), (c.x, c.y, top + 0.02), mat=wall)
    geo.box('barn_door', (0.9, 0.06, 1.3), (c.x - 0.5, c.y - hd - 0.02, gz + 0.95),
            mat=mats.basic('barndoor', '#030304', rough=1.0, spec=0.0))
    for dx in (-0.47, 0.47):
        geo.box('door_frame', (0.07, 0.07, 1.36), (c.x - 0.5 + dx, c.y - hd - 0.05, gz + 0.97), mat=boards[2])
    geo.box('door_head', (1.02, 0.07, 0.08), (c.x - 0.5, c.y - hd - 0.05, gz + 1.66), mat=boards[2])
    geo.box('cupola', (0.34, 0.34, 0.36), (c.x + 0.6, c.y, top + 0.18), mat=wall)
    geo.cyl('cupola_cap', 0.32, 0.24, (c.x + 0.6, c.y, top + 0.48), mat=wall, segments=4, r2=0.0, rot=(0, 0, R(45)))

    for sx, sy, d, h, seed in ((1232, 385, 15.0, 2.7, 3), (1540, 372, 17.0, 3.3, 11), (1640, 370, 24.0, 3.4, 5),
                               (1120, 370, 25.0, 3.0, 17)):
        p = at_depth(sx, sy, d)
        tree((p.x, p.y, ground_z(p.x, p.y) - 0.1), h, seed, bark)

    # fence and the gate left open
    fm = mats.wood('fence', '#0d0b0a', '#1a1613', '#27211c', 'Z', rough=0.8, coat=0.0)
    y = 7.2

    def post(x, yy, h=0.95):
        geo.box('fence_post', (0.08, 0.08, h), (x, yy, ground_z(x, yy) + h / 2 - 0.05), mat=fm, bevel=0.012)

    def rail(x0, x1, y0, y1, dz):
        a = Vector((x0, y0, ground_z(x0, y0) + dz))
        b = Vector((x1, y1, ground_z(x1, y1) + dz))
        d = b - a
        geo.box('fence_rail', (d.length, 0.035, 0.07), (a + b) / 2, geo.look_rot(d, 'X', 'Z'), fm, bevel=0.005)

    for xa, xb in ((-2.4, 2.45), (3.55, 8.0)):
        n = max(2, int((xb - xa) / 0.95) + 1)
        xs = [xa + (xb - xa) * i / (n - 1) for i in range(n)]
        for x in xs:
            post(x, y)
        for a, b in zip(xs, xs[1:]):
            rail(a, b, y, y, 0.72)
            rail(a, b, y, y, 0.40)
    gx, gy = 3.52, 7.2
    ex, ey = gx + 0.25, gy + 1.02
    for dz in (0.72, 0.52, 0.32):
        rail(gx, ex, gy, ey, dz)
    post(ex, ey, 0.82)
    rail(gx, ex, gy, ey, 0.56)


def sky_plane(name, head, tip, width, mat, bend=0.0):
    """A quad facing the camera, UV x from head to tip."""
    axis = tip - head
    side = axis.cross(head - CAM).normalized() * width
    n = 40
    verts, faces, uvs = [], [], []
    for i in range(n + 1):
        u = i / n
        p = head + axis * u + side.normalized() * (bend * axis.length * u * u)
        for j, v in enumerate((0.0, 1.0)):
            verts.append(p + side * (v - 0.5))
            uvs.append((u, v))
    for i in range(n):
        a = i * 2
        faces.append((a, a + 2, a + 3, a + 1))
    ob = geo.mesh(name, verts, faces, mat, uvs=uvs)
    ob.visible_shadow = False
    return ob


def comet():
    geo.set_collection('Sky')
    D = 29.0
    head = at_depth(1306, 178, D)
    tip = at_depth(1662, 40, D)
    ln = (tip - head).length
    # a broad, curving fan of dust and one thin straight gas tail
    main = sky_plane('comet_tail', head - (tip - head) * 0.015, at_depth(1660, 68, D), ln * 0.62,
                     mats.comet_tail('tail_dust', 1.05, '#dfe8ff', streak=1.0), bend=-0.13)
    sky_plane('comet_core_tail', head - (tip - head) * 0.015, at_depth(1525, 104, D), ln * 0.24,
              mats.comet_tail('tail_inner', 1.45, '#fff6e4', streak=0.6), bend=-0.06)
    sky_plane('comet_ion', head, at_depth(1625, -10, D), ln * 0.13,
              mats.comet_tail('tail_ion', 1.05, '#83b4ff', streak=0.9, width=0.8))

    def halo(name, r, strength, color, falloff, depth_off):
        c = at_depth(1306, 178, D - depth_off)
        rt = Vector((1, 0, 0))
        up = rt.cross(FWD).normalized()
        if up.z < 0:
            up = -up
        verts = [c + rt * a * r + up * b * r for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        ob = geo.mesh(name, verts, [(0, 1, 2, 3)], mats.glow(name, color, strength, falloff),
                      uvs=[(0, 0), (1, 0), (1, 1), (0, 1)])
        ob.visible_shadow = False
        return ob

    px = D * 0.667 / 960  # one pixel at that depth
    halo('coma_wide', 54 * px, 0.45, '#a9c8ff', 3.0, 0.03)
    halo('coma', 18 * px, 2.4, '#e8f2ff', 2.2, 0.06)
    geo.sphere('nucleus', 4.4 * px, head, mats.emit('nucleus', '#fbfdff', 8.0), sub=3)
    return main


def torch():
    """Out past the gate: Sam's torch, red cellophane over the lens, put down in the frost."""
    geo.set_collection('Outside')
    p = at_depth(1470, 396, 11.0)
    g = ground_z(p.x, p.y)
    base = Vector((p.x, p.y, g + 0.11))
    d = Vector((-0.80, -0.55, -0.06)).normalized()
    body = mats.basic('torch_body', '#6f7880', rough=0.25, metal=1.0)
    geo.tube('torch_body', [base - d * 0.2, base], 0.04, body)
    geo.tube('torch_head', [base, base + d * 0.075], 0.062, body)
    geo.sphere('red_lens', 0.058, base + d * 0.085, mats.emit('redtorch', '#ff1d06', 4.5), sub=3)

    def spot(name, energy, loc, aim, angle, blend):
        lt = bpy.data.lights.new(name, 'SPOT')
        lt.energy = energy
        lt.color = (1.0, 0.04, 0.01)
        lt.spot_size = angle
        lt.spot_blend = blend
        lt.shadow_soft_size = 0.02
        ob = bpy.data.objects.new(name, lt)
        geo.link(ob)
        ob.location = loc
        ob.rotation_euler = geo.look_rot(aim)

    spot('torch_beam', 260.0, base + d * 0.16 + Vector((0, 0, 0.2)), d + Vector((0, 0, -0.22)), R(46), 0.5)
    # the beam hanging in the frosty air
    start = base + d * 0.1
    end = base + d * 2.3
    end.z = ground_z(end.x, end.y) + 0.05
    sky_plane('torch_haze', start, end, 0.55, mats.comet_tail('beam_haze', 1.0, '#ff2a12', streak=0.3))


def build():
    world()
    ground()
    landscape()
    comet()
    torch()
