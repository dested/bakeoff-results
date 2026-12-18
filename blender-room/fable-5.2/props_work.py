"""props_work.py - the painter's gear: ladder, lamp, roller, can, tray, brush, tape,
slippers, chair, radio, thermos, filler, sanding block, rag, screwdriver.

Every function builds around the origin (metres, Z up, base on z=0) and returns ONE
root Empty (kit.group).  All materials are procedural.
"""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix, noise
import kit

PI = math.pi


# --------------------------------------------------------------------------
# local helpers
# --------------------------------------------------------------------------

def _orient(ob, v):
    """Rotate ob so its local Z runs along v (local X stays as close to world X as possible)."""
    z = Vector(v).normalized()
    ref = Vector((1, 0, 0))
    if abs(z.dot(ref)) > 0.95:
        ref = Vector((0, 1, 0))
    y = z.cross(ref).normalized()
    x = y.cross(z).normalized()
    m = Matrix((x, y, z)).transposed()
    ob.rotation_euler = m.to_euler()
    return ob


def beam(name, p0, p1, w, d, mat, bevel=0.0):
    """Rectangular bar from p0 to p1; w = size across (world X-ish), d = the other way."""
    p0 = Vector(p0)
    p1 = Vector(p1)
    v = p1 - p0
    ob = kit.box(name, (w, d, v.length), (p0 + p1) / 2, mat, bevel=bevel)
    return _orient(ob, v)


def rod(name, p0, p1, r, mat, seg=12):
    p0 = Vector(p0)
    p1 = Vector(p1)
    v = p1 - p0
    ob = kit.cyl(name, r, v.length, (p0 + p1) / 2, mat, seg=seg, base=False)
    return _orient(ob, v)


def _blob(name, loc, r, mat, squash=0.25, stretch=(1.0, 1.0), rot=0.0):
    ob = kit.sphere(name, r, loc, mat, seg=10, rings=6, scale=(stretch[0], stretch[1], squash))
    ob.rotation_euler = (0, 0, rot)
    return ob


def _arc_band(name, r, z0, z1, a0, a1, mat, seg=12, r_top=None):
    """Piece of a cylinder wall between angles a0..a1 and heights z0..z1."""
    bm = bmesh.new()
    lo, hi = [], []
    rt = r if r_top is None else r_top
    for i in range(seg + 1):
        a = a0 + (a1 - a0) * i / seg
        lo.append(bm.verts.new((r * math.cos(a), r * math.sin(a), z0)))
        hi.append(bm.verts.new((rt * math.cos(a), rt * math.sin(a), z1)))
    for i in range(seg):
        bm.faces.new((lo[i], lo[i + 1], hi[i + 1], hi[i]))
    return kit.mesh_obj(name, bm, mat, smooth=True)


def _slab(name, outline, z0, th, mat, bevel=0.0):
    """Flat plate: 2D outline [(x,y)..] from z0 to z0+th (winding-independent)."""
    bm = bmesh.new()
    bot = [bm.verts.new((x, y, z0)) for (x, y) in outline]
    top = [bm.verts.new((x, y, z0 + th)) for (x, y) in outline]
    bm.faces.new(bot)
    bm.faces.new(top)
    n = len(outline)
    for i in range(n):
        bm.faces.new((bot[i], bot[(i + 1) % n], top[(i + 1) % n], top[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = kit.mesh_obj(name, bm, mat)
    if bevel:
        kit.add_bevel(ob, bevel, 2)
    return ob


_OLD = ['#e8e6df', None, '#9db39a', '#b9cfe0', '#d9b7a5', '#f4f1ea']


def _old_paint(i):
    i = i % len(_OLD)
    c = kit.LILAC if _OLD[i] is None else kit.hex_rgb(_OLD[i])
    return kit.shared('old_paint_%d' % i, lambda: kit.mat_simple('old_paint_%d' % i, c, rough=0.55))


def _spatter(parts, rng, cx, cy, z, sx, sy, n, rmin=0.002, rmax=0.007, yellow=0.0):
    """Little dried paint drops on a horizontal surface at height z."""
    for k in range(n):
        m = kit.yellow_paint(True) if rng.random() < yellow else _old_paint(rng.randrange(6))
        r = rng.uniform(rmin, rmax)
        parts.append(_blob('spatter', (cx + rng.uniform(-sx, sx), cy + rng.uniform(-sy, sy), z), r, m,
                           squash=0.18, stretch=(rng.uniform(0.8, 1.6), rng.uniform(0.7, 1.2)),
                           rot=rng.uniform(0, 3.14)))


def _steel():
    return kit.shared('steel_zinc', lambda: kit.mat_metal('steel_zinc', (0.62, 0.62, 0.64), rough=0.38, scratch=0.12))


def _black():
    return kit.shared('black_plastic', lambda: kit.mat_noisy('black_plastic', (0.018, 0.018, 0.02), (0.03, 0.03, 0.032),
                                                             scale=60, rough=0.42, rough_var=0.08))


def _cream():
    return kit.shared('cream_plastic', lambda: kit.mat_noisy('cream_plastic', kit.hex_rgb('#e4dcc4'), kit.hex_rgb('#d6ccae'),
                                                             scale=25, rough=0.4, rough_var=0.06))


def _yellow_patchy():
    """Thin, streaky yellow (roller tracks) - alpha broken up along X."""
    def mk():
        m, nt, b, out = kit._new_mat('paint_yellow_patchy')
        b.inputs['Base Color'].default_value = kit.rgba(kit.YELLOW)
        b.inputs['Roughness'].default_value = 0.3
        tc = kit.N(nt, 'ShaderNodeTexCoord')
        mp = kit.N(nt, 'ShaderNodeMapping')
        mp.inputs['Scale'].default_value = (4, 26, 4)
        kit.L(nt, tc.outputs['Object'], mp.inputs['Vector'])
        nz = kit.N(nt, 'ShaderNodeTexNoise')
        nz.inputs['Scale'].default_value = 3.0
        nz.inputs['Detail'].default_value = 4.0
        kit.L(nt, mp.outputs['Vector'], nz.inputs['Vector'])
        mr = kit.N(nt, 'ShaderNodeMapRange')
        mr.inputs['From Min'].default_value = 0.30
        mr.inputs['From Max'].default_value = 0.40
        kit.L(nt, nz.outputs['Fac'], mr.inputs['Value'])
        kit.L(nt, mr.outputs['Result'], b.inputs['Alpha'])
        return m
    return kit.shared('paint_yellow_patchy', mk)


def _mat_tartan(name, base, band, line, scale=25.0, cyl_r=None):
    """Checked wool: wide bands of `band` over `base`, thin `line` threads."""
    def mk():
        m, nt, b, out = kit._new_mat(name)
        N, L = kit.N, kit.L
        tc = N(nt, 'ShaderNodeTexCoord')
        sep = N(nt, 'ShaderNodeSeparateXYZ')
        L(nt, tc.outputs['Object'], sep.inputs[0])
        if cyl_r:
            at = N(nt, 'ShaderNodeMath', operation='ARCTAN2')
            L(nt, sep.outputs['Y'], at.inputs[0])
            L(nt, sep.outputs['X'], at.inputs[1])
            mu = N(nt, 'ShaderNodeMath', operation='MULTIPLY')
            L(nt, at.outputs[0], mu.inputs[0])
            mu.inputs[1].default_value = cyl_r
            u, v = mu.outputs[0], sep.outputs['Z']
        else:
            u, v = sep.outputs['X'], sep.outputs['Y']

        def bands(sock):
            mul = N(nt, 'ShaderNodeMath', operation='MULTIPLY')
            L(nt, sock, mul.inputs[0])
            mul.inputs[1].default_value = scale
            fr = N(nt, 'ShaderNodeMath', operation='FRACT')
            L(nt, mul.outputs[0], fr.inputs[0])
            wide = N(nt, 'ShaderNodeMath', operation='LESS_THAN')
            L(nt, fr.outputs[0], wide.inputs[0])
            wide.inputs[1].default_value = 0.38
            sub = N(nt, 'ShaderNodeMath', operation='SUBTRACT')
            L(nt, fr.outputs[0], sub.inputs[0])
            sub.inputs[1].default_value = 0.69
            ab = N(nt, 'ShaderNodeMath', operation='ABSOLUTE')
            L(nt, sub.outputs[0], ab.inputs[0])
            thin = N(nt, 'ShaderNodeMath', operation='LESS_THAN')
            L(nt, ab.outputs[0], thin.inputs[0])
            thin.inputs[1].default_value = 0.04
            return wide.outputs[0], thin.outputs[0]

        wu, tu = bands(u)
        wv, tv = bands(v)
        ad = N(nt, 'ShaderNodeMath', operation='ADD')
        L(nt, wu, ad.inputs[0])
        L(nt, wv, ad.inputs[1])
        hf = N(nt, 'ShaderNodeMath', operation='MULTIPLY')
        L(nt, ad.outputs[0], hf.inputs[0])
        hf.inputs[1].default_value = 0.5
        m1 = N(nt, 'ShaderNodeMix', data_type='RGBA')
        m1.inputs['A'].default_value = kit.rgba(base)
        m1.inputs['B'].default_value = kit.rgba(band)
        L(nt, hf.outputs[0], m1.inputs['Factor'])
        mx = N(nt, 'ShaderNodeMath', operation='MAXIMUM')
        L(nt, tu, mx.inputs[0])
        L(nt, tv, mx.inputs[1])
        m2 = N(nt, 'ShaderNodeMix', data_type='RGBA')
        L(nt, m1.outputs['Result'], m2.inputs['A'])
        m2.inputs['B'].default_value = kit.rgba(line)
        mm = N(nt, 'ShaderNodeMath', operation='MULTIPLY')
        L(nt, mx.outputs[0], mm.inputs[0])
        mm.inputs[1].default_value = 0.8
        L(nt, mm.outputs[0], m2.inputs['Factor'])
        L(nt, m2.outputs['Result'], b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = 0.92
        b.inputs['Sheen Weight'].default_value = 0.5
        nz = N(nt, 'ShaderNodeTexNoise')
        nz.inputs['Scale'].default_value = 900.0
        L(nt, tc.outputs['Object'], nz.inputs['Vector'])
        bp = N(nt, 'ShaderNodeBump')
        bp.inputs['Strength'].default_value = 0.35
        bp.inputs['Distance'].default_value = 0.0008
        L(nt, nz.outputs['Fac'], bp.inputs['Height'])
        L(nt, bp.outputs['Normal'], b.inputs['Normal'])
        return m
    return kit.shared(name, mk)


# --------------------------------------------------------------------------
# 1. stepladder
# --------------------------------------------------------------------------

def stepladder(height=1.55):
    """Aluminium A-frame stepladder, ~0.48 x 0.95 footprint. Front (treads) faces -Y."""
    rng = random.Random(11)
    alu = kit.shared('alu_ladder', lambda: kit.mat_metal('alu_ladder', (0.80, 0.81, 0.82), rough=0.36, scratch=0.14))
    rubber = kit.shared('rubber_black', lambda: kit.mat_simple('rubber_black', (0.02, 0.02, 0.02), rough=0.8))
    capm = kit.shared('ladder_cap', lambda: kit.mat_noisy('ladder_cap', kit.hex_rgb('#a3261c'), kit.hex_rgb('#7a1913'),
                                                          scale=40, rough=0.45))
    parts = []
    H = height
    fy0, fy1 = -0.44, -0.035     # front rail: foot y, top y
    ry0, ry1 = 0.46, 0.055       # rear leg
    wx0, wx1 = 0.225, 0.180      # half widths foot / top
    rx0, rx1 = 0.215, 0.165

    def front(t):
        return Vector((wx0 + (wx1 - wx0) * t, fy0 + (fy1 - fy0) * t, 0.025 + (H - 0.025) * t))

    def rear(t):
        return Vector((rx0 + (rx1 - rx0) * t, ry0 + (ry1 - ry0) * t, 0.025 + (H - 0.045) * t))

    for s in (-1, 1):
        a, b = front(0), front(1)
        parts.append(beam('lad_front_rail', (s * a.x, a.y, a.z), (s * b.x, b.y, b.z), 0.026, 0.072, alu, bevel=0.003))
        a, b = rear(0), rear(1)
        parts.append(beam('lad_rear_leg', (s * a.x, a.y, a.z), (s * b.x, b.y, b.z), 0.022, 0.036, alu, bevel=0.003))
        parts.append(kit.box('lad_foot', (0.040, 0.095, 0.032), (s * wx0, fy0 - 0.004, 0), rubber, base=True, bevel=0.004))
        parts.append(kit.box('lad_foot', (0.034, 0.060, 0.032), (s * rx0, ry0 + 0.004, 0), rubber, base=True, bevel=0.004))
        # spreader bars (locked open) with a centre hinge
        f, r = front(0.50), rear(0.50)
        r.z = f.z
        fa = Vector((s * (f.x - 0.022), f.y + 0.02, f.z))
        ra = Vector((s * (r.x - 0.018), r.y - 0.01, f.z))
        parts.append(beam('lad_spreader', fa, ra, 0.004, 0.02, alu))
        mid = (fa + ra) / 2
        parts.append(kit.cyl('lad_hinge', 0.008, 0.012, (mid.x - 0.006, mid.y, mid.z), _steel(), rot=(0, PI / 2, 0), seg=12))

    # treads
    ntread = 5
    for i in range(1, ntread + 1):
        t = i / (ntread + 1)
        p = front(t)
        w = 2 * p.x + 0.004
        parts.append(kit.box('lad_tread', (w, 0.088, 0.024), (0, p.y + 0.004, p.z), alu, bevel=0.003))
        for dy in (-0.028, -0.009, 0.010, 0.029):
            parts.append(kit.box('lad_tread_rib', (w - 0.05, 0.007, 0.003), (0, p.y + 0.004 + dy, p.z + 0.0125), alu))
        _spatter(parts, rng, 0, p.y + 0.004, p.z + 0.0135, p.x - 0.04, 0.035, rng.randrange(3, 8), yellow=0.25)
    # rear cross braces
    for t in (0.14, 0.42, 0.70):
        p = rear(t)
        parts.append(beam('lad_brace', (-p.x, p.y, p.z), (p.x, p.y, p.z), 0.005, 0.03, alu))
    # one diagonal brace on the rear
    a, b = rear(0.14), rear(0.42)
    parts.append(beam('lad_diag', (-a.x, a.y + 0.004, a.z), (b.x, b.y + 0.004, b.z), 0.004, 0.02, alu))

    # top cap - moulded plastic tray
    cy = (fy1 + ry1) / 2
    parts.append(kit.box('lad_cap', (2 * wx1 + 0.085, 0.19, 0.055), (0, cy, H - 0.03), capm, base=True, bevel=0.008))
    parts.append(kit.box('lad_cap_lip', (2 * wx1 + 0.06, 0.165, 0.006), (0, cy, H + 0.025), capm, base=True, bevel=0.002))
    parts.append(kit.box('lad_cap_well', (2 * wx1 + 0.02, 0.125, 0.002), (0, cy, H + 0.0256),
                         kit.shared('ladder_cap_dark', lambda: kit.mat_simple('ladder_cap_dark', kit.hex_rgb('#5e130f'), rough=0.6)),
                         base=True))
    _spatter(parts, rng, 0, cy, H + 0.0285, wx1, 0.055, 14, rmin=0.003, rmax=0.010, yellow=0.3)
    # a dried ring where a tin stood
    ringm = _old_paint(0)
    parts.append(kit.lathe('lad_tin_ring', [(0.050, H + 0.0278), (0.056, H + 0.0282)], ringm, seg=32, loc=(-0.07, cy, 0)))

    # dried drips down the front rails + one fresh yellow thumb smear
    for k in range(9):
        s = rng.choice((-1, 1))
        t0 = rng.uniform(0.15, 0.92)
        ln = rng.uniform(0.03, 0.14)
        a, b = front(t0), front(max(0.02, t0 - ln))
        off = Vector((0, -0.0375, -0.0105)) + Vector((rng.uniform(-0.008, 0.008), 0, 0))
        wd = rng.uniform(0.003, 0.007)
        m = _old_paint(rng.randrange(6))
        parts.append(beam('lad_drip', Vector((s * a.x, a.y, a.z)) + off, Vector((s * b.x, b.y, b.z)) + off, wd, 0.0012, m))
    a, b = front(0.80), front(0.765)
    off = Vector((0.004, -0.0378, -0.0105))
    parts.append(beam('lad_thumb', Vector((a.x, a.y, a.z)) + off, Vector((b.x, b.y, b.z)) + off, 0.019, 0.0016, kit.yellow_paint(True)))
    a, b = front(0.757), front(0.72)
    parts.append(beam('lad_thumb', Vector((a.x, a.y, a.z)) + off + Vector((0.003, 0, 0)),
                      Vector((b.x, b.y, b.z)) + off + Vector((0.006, 0, 0)), 0.007, 0.0014, kit.yellow_paint(True)))
    # yellow smear on the cap front edge
    parts.append(kit.box('lad_cap_smear', (0.06, 0.002, 0.028), (0.09, cy - 0.0955, H - 0.012), kit.yellow_paint(True), base=True, bevel=0.001))

    root = kit.group('stepladder', parts)
    root['top_z'] = H + 0.028
    root['cap_centre'] = (0.0, cy, H + 0.028)
    return root


# --------------------------------------------------------------------------
# 2. clamp lamp
# --------------------------------------------------------------------------

def clamp_lamp():
    """Clamp work light.  Origin = grip point between the jaws; clamp body runs +Y;
    lamp head axis is parallel to +X (beam direction), offset to y=0.095, z=0.075."""
    alu = kit.shared('alu_reflector', lambda: kit.mat_metal('alu_reflector', (0.86, 0.86, 0.87), rough=0.42, scratch=0.07))
    black = kit.shared('bakelite', lambda: kit.mat_simple('bakelite', (0.015, 0.015, 0.015), rough=0.35))
    vinyl = kit.shared('vinyl_orange', lambda: kit.mat_simple('vinyl_orange', kit.hex_rgb('#c4551a'), rough=0.5))
    bulbm = kit.shared('bulb_emit', lambda: kit.mat_emit('bulb_emit', (1.0, 0.72, 0.42), 40))
    whitem = kit.shared('bulb_base', lambda: kit.mat_simple('bulb_base', (0.85, 0.82, 0.75), rough=0.4))
    steel = _steel()
    parts = []
    hy, hz = 0.095, 0.075
    # reflector bowl (opens toward +X)
    prof = [(0.030, 0.0), (0.034, 0.012), (0.050, 0.030), (0.074, 0.056), (0.094, 0.088),
            (0.107, 0.120), (0.111, 0.133), (0.114, 0.135)]
    refl = kit.lathe('lamp_reflector', prof, alu, seg=48)
    kit.add_solidify(refl, 0.0016)
    refl.rotation_euler = (0, PI / 2, 0)
    refl.location = (0.028, hy, hz)
    parts.append(refl)
    # socket / handle
    parts.append(kit.cyl('lamp_socket', 0.023, 0.105, (-0.075, hy, hz), black, rot=(0, PI / 2, 0), seg=24))
    parts.append(kit.cyl('lamp_collar', 0.034, 0.016, (0.018, hy, hz), black, rot=(0, PI / 2, 0), seg=32))
    parts.append(kit.cyl('lamp_ridge', 0.026, 0.008, (-0.05, hy, hz), black, rot=(0, PI / 2, 0), seg=24))
    parts.append(kit.cyl('lamp_ridge', 0.026, 0.008, (-0.03, hy, hz), black, rot=(0, PI / 2, 0), seg=24))
    parts.append(kit.cyl('lamp_switch', 0.004, 0.02, (-0.01, hy, hz + 0.02), black, seg=10))
    parts.append(kit.cyl('lamp_strain', 0.009, 0.03, (-0.103, hy, hz), black, rot=(0, PI / 2, 0), seg=12, r2=0.014))
    # bulb
    parts.append(kit.cyl('lamp_bulb_neck', 0.014, 0.04, (0.03, hy, hz), whitem, rot=(0, PI / 2, 0), seg=16, r2=0.022))
    bx = 0.092
    parts.append(kit.sphere('lamp_bulb', 0.030, (bx, hy, hz), bulbm, seg=20, rings=12, scale=(1.12, 1, 1)))
    # spring clamp: two crossing arms, jaws at the origin, handles out along +Y
    gap = 0.014
    for s in (-1, 1):
        parts.append(beam('lamp_clamp_arm', (0, -0.012, s * gap), (0, 0.175, -s * 0.046), 0.032, 0.003, steel))
        parts.append(beam('lamp_clamp_tip', (0, -0.016, s * (gap + 0.0012)), (0, 0.018, s * (gap - 0.0094)), 0.036, 0.007, vinyl, bevel=0.002))
        parts.append(beam('lamp_clamp_grip', (0, 0.105, -s * 0.0265), (0, 0.180, -s * 0.0475), 0.036, 0.008, vinyl, bevel=0.002))
    px = 0.175 * gap / (gap + 0.046) + 0.012 * 0  # crossing point y
    cy = -0.012 + (0.187) * gap / (gap + 0.046)
    parts.append(kit.cyl('lamp_clamp_spring', 0.010, 0.040, (-0.020, cy, 0), steel, rot=(0, PI / 2, 0), seg=16))
    # stem + ball joint up to the socket
    parts.append(rod('lamp_stem', (0, cy + 0.005, 0.004), (-0.035, hy, hz - 0.038), 0.005, steel, seg=10))
    parts.append(kit.sphere('lamp_ball', 0.012, (-0.035, hy, hz - 0.034), steel, seg=14, rings=10))
    parts.append(kit.cyl('lamp_ball_cup', 0.012, 0.016, (-0.035, hy, hz - 0.03), black, seg=12))
    # cord stub
    cord = [(-0.103, hy, hz), (-0.135, hy, hz - 0.002), (-0.165, hy + 0.003, hz - 0.035),
            (-0.180, hy + 0.01, hz - 0.12), (-0.184, hy + 0.02, hz - 0.21), (-0.186, hy + 0.025, hz - 0.29)]
    parts.append(kit.tube('lamp_cord', cord, 0.0035, black))
    root = kit.group('clamp_lamp', parts)
    root['bulb'] = (bx, hy, hz)
    root['cord_end'] = cord[-1]
    root['rim_x'] = 0.028 + 0.135
    return root


# --------------------------------------------------------------------------
# 3. roller on its pole
# --------------------------------------------------------------------------

def paint_roller(pole=1.25):
    """23 cm roller lying on the floor: sleeve axis along Y, centred at (0,0,R); pole runs +X."""
    R = 0.030
    rng = random.Random(5)
    yel = kit.yellow_paint(True)
    steel = _steel()
    parts = []
    bm = bmesh.new()
    seg, rings = 40, 30
    Lh = 0.115
    grid = []
    for j in range(rings + 1):
        y = -Lh + 2 * Lh * j / rings
        ring = []
        for i in range(seg):
            a = 2 * PI * i / seg
            n = noise.noise(Vector((math.cos(a) * 2.5, math.sin(a) * 2.5, y * 45)))
            r = R + 0.0020 * n + rng.uniform(-0.0007, 0.0007)
            e = min(j, rings - j)
            if e == 0:
                r -= 0.005
            elif e == 1:
                r -= 0.0015
            ring.append(bm.verts.new((r * math.cos(a), y, R + r * math.sin(a))))
        grid.append(ring)
    for j in range(rings):
        for i in range(seg):
            a, b = grid[j][i], grid[j][(i + 1) % seg]
            c, d = grid[j + 1][(i + 1) % seg], grid[j + 1][i]
            bm.faces.new((a, d, c, b))
    bm.faces.new(grid[0])
    bm.faces.new(list(reversed(grid[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    parts.append(kit.mesh_obj('roller_sleeve', bm, yel, smooth=True))
    parts.append(kit.cyl('roller_endcap', 0.019, 0.006, (0, Lh - 0.001, R), _black(), rot=(-PI / 2, 0, 0), seg=20))
    parts.append(kit.cyl('roller_endcap', 0.019, 0.006, (0, -Lh - 0.005, R), _black(), rot=(-PI / 2, 0, 0), seg=20))
    # wire frame
    fr = [(0, -0.02, R), (0, 0.137, R), (0.010, 0.148, R), (0.070, 0.148, R), (0.081, 0.137, R),
          (0.081, 0.014, R), (0.092, 0.0, R), (0.135, 0.0, R)]
    parts.append(kit.tube('roller_frame', fr, 0.0032, steel, smooth_curve=False))
    # yellow on the frame near the sleeve
    parts.append(kit.tube('roller_frame_paint', [(0, 0.118, R), (0, 0.137, R), (0.010, 0.148, R), (0.03, 0.148, R)],
                          0.0042, yel, smooth_curve=False))
    # handle
    hm = kit.shared('roller_handle', lambda: kit.mat_noisy('roller_handle', kit.hex_rgb('#a8321f'), kit.hex_rgb('#8a2417'),
                                                           scale=50, rough=0.4))
    hprof = [(0.009, 0.0), (0.0135, 0.008), (0.0165, 0.045), (0.0145, 0.085), (0.0170, 0.118), (0.0150, 0.128)]
    h = kit.lathe('roller_handle', hprof, hm, seg=20, cap_bottom=True, cap_top=True)
    h.rotation_euler = (0, PI / 2, 0)
    h.location = (0.125, 0, R)
    parts.append(h)
    parts.append(kit.cyl('roller_handle_smear', 0.0150, 0.024, (0.180, 0.0012, R + 0.0016), yel, rot=(0, PI / 2, 0), seg=16))
    # extension pole
    wood = kit.shared('pole_wood', lambda: kit.mat_wood('pole_wood', light=(0.62, 0.45, 0.25), dark=(0.42, 0.27, 0.12),
                                                        rough=0.5, axis='Z', ring=30))
    p0 = Vector((0.250, 0, R))
    p1 = Vector((0.250 + pole, 0, 0.0125))
    parts.append(rod('roller_pole_ferrule', p0, p0 + (p1 - p0).normalized() * 0.045, 0.0145, _black(), seg=16))
    parts.append(rod('roller_pole', p0 + (p1 - p0).normalized() * 0.04, p1, 0.0120, wood, seg=16))
    parts.append(rod('roller_pole_cap', p1 - (p1 - p0).normalized() * 0.03, p1 + (p1 - p0).normalized() * 0.004, 0.0128, hm, seg=16))
    # yellow hand marks on the pole
    axis = (p1 - p0).normalized()
    for (t, ln, oy) in ((0.17, 0.024, 0.0010), (0.20, 0.012, -0.0009), (0.54, 0.030, 0.0007), (0.585, 0.014, -0.0010)):
        a = p0.lerp(p1, t) + Vector((0, oy, 0.0014))
        parts.append(rod('roller_pole_print', a, a + axis * ln, 0.0120, yel, seg=16))
    root = kit.group('paint_roller', parts)
    root['pole_end'] = tuple(p1)
    root['sleeve_r'] = R
    return root


# --------------------------------------------------------------------------
# 4. paint can, lid, stir stick
# --------------------------------------------------------------------------

def _tin():
    return kit.shared('tin_can', lambda: kit.mat_metal('tin_can', (0.74, 0.75, 0.77), rough=0.28, scratch=0.1))


def _lid_parts(z=0.0, flip=False):
    """Lid resting at height z. flip=True -> upside-down (yellow underside up)."""
    tin = _tin()
    parts = []
    prof = [(0.064, 0.0), (0.076, 0.0), (0.079, 0.003), (0.079, 0.010), (0.073, 0.010), (0.071, 0.005), (0.064, 0.005)]
    lid = kit.lathe('can_lid', prof, tin, seg=40, cap_bottom=True, cap_top=True, loc=(0, 0, z))
    parts.append(lid)
    if flip:
        parts.append(kit.cyl('can_lid_paint', 0.0645, 0.0016, (0, 0, z + 0.005), kit.yellow_paint(True), seg=40))
        parts.append(kit.lathe('can_lid_rim_paint', [(0.0712, z + 0.0064), (0.0735, z + 0.0104), (0.0792, z + 0.0104)],
                               kit.yellow_paint(True), seg=40))
    return parts


def paint_can(open=True):
    """2.5 L tin, r 0.085, h 0.19. Label swatch faces -Y."""
    rng = random.Random(3)
    tin = _tin()
    yel = kit.yellow_paint(True)
    parts = []
    prof = [(0.082, 0.0), (0.085, 0.004), (0.085, 0.184), (0.0865, 0.187), (0.0865, 0.190), (0.079, 0.190),
            (0.077, 0.184), (0.073, 0.184), (0.071, 0.189), (0.0705, 0.186), (0.0705, 0.150)]
    parts.append(kit.lathe('can_body', prof, tin, seg=48, cap_bottom=True))
    # label
    paper = kit.shared('can_label', lambda: kit.mat_simple('can_label', kit.hex_rgb('#efe9d8'), rough=0.45))
    navy = kit.shared('can_label_navy', lambda: kit.mat_simple('can_label_navy', kit.hex_rgb('#1f2d4f'), rough=0.4))
    ink = kit.shared('can_label_ink', lambda: kit.mat_simple('can_label_ink', kit.hex_rgb('#3a3a3a'), rough=0.5))
    parts.append(_arc_band('can_label', 0.0855, 0.028, 0.158, 0, 2 * PI, paper, seg=48))
    parts.append(_arc_band('can_label_band', 0.0858, 0.136, 0.158, 0, 2 * PI, navy, seg=48))
    parts.append(_arc_band('can_label_band2', 0.0858, 0.028, 0.038, 0, 2 * PI, navy, seg=48))
    parts.append(_arc_band('can_label_swatch', 0.0859, 0.058, 0.122, -PI / 2 - 0.5, -PI / 2 + 0.35, kit.yellow_paint(False), seg=10))
    for k, (z, ln) in enumerate(((0.112, 0.5), (0.100, 0.38), (0.088, 0.45), (0.076, 0.3), (0.064, 0.42))):
        parts.append(_arc_band('can_label_text', 0.0859, z, z + 0.005, -PI / 2 + 0.47, -PI / 2 + 0.47 + ln, ink, seg=6))
    if open:
        parts.append(kit.cyl('can_paint', 0.0706, 0.003, (0, 0, 0.155), yel, seg=40))
        parts.append(_arc_band('can_paint_wall', 0.0703, 0.156, 0.187, 0, 2 * PI, yel, seg=40))
        parts.append(kit.lathe('can_rim_paint', [(0.0708, 0.1894), (0.0730, 0.1848), (0.0772, 0.1848), (0.0792, 0.1906), (0.0868, 0.1906)],
                               yel, seg=48))
    else:
        parts += _lid_parts(0.181, flip=False)
    # runs down the outside
    for k in range(7):
        a = rng.uniform(0, 2 * PI) if k > 2 else -PI / 2 + rng.uniform(-0.9, 0.9)
        da = rng.uniform(0.04, 0.10)
        ln = rng.uniform(0.02, 0.13)
        parts.append(_arc_band('can_run', 0.0868, 0.190 - ln, 0.1905, a - da / 2, a + da / 2, yel, seg=3))
        rb = 0.0868 * da * 0.62
        parts.append(kit.sphere('can_run_bead', rb, (0.0866 * math.cos(a), 0.0866 * math.sin(a), 0.190 - ln), yel,
                                seg=8, rings=6, scale=(1, 1, 1.5)))
    # bail handle fallen to one side
    s, phi = 0.0955, math.radians(114.5)
    pts = []
    for i in range(25):
        t = PI * i / 24
        pts.append((s * math.cos(t), -s * math.sin(t) * math.sin(phi), 0.165 + s * math.sin(t) * math.cos(phi)))
    parts.append(kit.tube('can_bail', pts, 0.0021, _steel()))
    for sx in (-1, 1):
        parts.append(kit.cyl('can_ear', 0.009, 0.006, (sx * 0.0845, 0, 0.165), tin, rot=(0, sx * PI / 2, 0), seg=12))
    root = kit.group('paint_can', parts)
    root['top_z'] = 0.19
    return root


def can_lid():
    """Lid lying upside-down, yellow underside up. r 0.079, 0.01 high."""
    return kit.group('can_lid', _lid_parts(0.0, flip=True))


def stir_stick():
    """0.30 m flat wooden stirrer along X, the -X half wet yellow."""
    wood = kit.shared('stick_wood', lambda: kit.mat_wood('stick_wood', light=(0.68, 0.53, 0.33), dark=(0.5, 0.36, 0.2),
                                                         rough=0.6, axis='X', ring=40))
    yel = kit.yellow_paint(True)
    parts = [kit.box('stir_stick', (0.30, 0.028, 0.004), (0, 0, 0), wood, base=True, bevel=0.001)]
    parts.append(kit.box('stir_stick_paint', (0.135, 0.0292, 0.0052), (-0.083, 0, -0.0003), yel, base=True, bevel=0.0015))
    parts.append(kit.box('stir_stick_paint', (0.03, 0.012, 0.0050), (-0.006, 0.004, -0.0002), yel, base=True, bevel=0.0015))
    parts.append(kit.box('stir_stick_paint', (0.018, 0.008, 0.0049), (0.004, -0.007, -0.0002), yel, base=True, bevel=0.0015))
    return kit.group('stir_stick', parts)


# --------------------------------------------------------------------------
# 5. roller tray
# --------------------------------------------------------------------------

def roller_tray():
    """Black plastic tray 0.36 x 0.28, deep (paint) end toward -X."""
    rng = random.Random(8)
    tray = _black()
    yel = kit.yellow_paint(True)
    parts = []
    rim_z = 0.075
    st = [(-0.166, 0.004), (-0.05, 0.004), (0.0, 0.0166), (0.06, 0.0316), (0.12, 0.0467), (0.166, 0.058)]
    bm = bmesh.new()
    fl, fr, rl, rr = [], [], [], []
    n = len(st)
    for i, (x, z) in enumerate(st):
        xr = -0.18 if i == 0 else (0.18 if i == n - 1 else x)
        fl.append(bm.verts.new((x, -0.125, z)))
        fr.append(bm.verts.new((x, 0.125, z)))
        rl.append(bm.verts.new((xr, -0.14, rim_z)))
        rr.append(bm.verts.new((xr, 0.14, rim_z)))
    for i in range(n - 1):
        bm.faces.new((fl[i], fl[i + 1], fr[i + 1], fr[i]))
        bm.faces.new((fl[i], rl[i], rl[i + 1], fl[i + 1]))
        bm.faces.new((fr[i], fr[i + 1], rr[i + 1], rr[i]))
    bm.faces.new((fl[0], fr[0], rr[0], rl[0]))
    bm.faces.new((fl[-1], rl[-1], rr[-1], fr[-1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    shell = kit.mesh_obj('tray_shell', bm, tray)
    kit.add_solidify(shell, 0.003, offset=1.0)
    parts.append(shell)
    # rolled rim
    rimpts = [(-0.182, -0.142, rim_z), (0.182, -0.142, rim_z), (0.182, 0.142, rim_z), (-0.182, 0.142, rim_z)]
    parts.append(kit.tube('tray_rim', rimpts, 0.004, tray, cyclic=True, smooth_curve=False))
    # ramp ribs
    def ramp_z(x):
        return 0.004 + (x + 0.05) * (0.054 / 0.216)
    ang = math.atan2(0.054, 0.216)
    x = -0.03
    while x < 0.16:
        parts.append(kit.box('tray_rib', (0.005, 0.236, 0.004), (x, 0, ramp_z(x) + 0.001), tray, rot=(0, -ang, 0)))
        x += 0.017
    # feet under the shallow end
    for sy in (-1, 1):
        parts.append(kit.box('tray_foot', (0.012, 0.03, 0.058), (0.155, sy * 0.10, 0), tray, base=True))
    # paint pool + tracks on the ramp
    pool_z = 0.021
    xe = -0.05 + (pool_z - 0.004) / (0.054 / 0.216)
    pool = kit.plane('tray_pool', xe + 0.167, 0.254, ((xe - 0.167) / 2, 0, pool_z), yel)
    parts.append(pool)
    track = kit.plane('tray_track', 0.15, 0.225, (xe + 0.068, 0.004, ramp_z(xe + 0.068) + 0.0055), _yellow_patchy(), rot=(0, -ang, 0))
    parts.append(track)
    # yellow on the ribs where the roller ran
    x = -0.03
    while x < 0.10:
        if ramp_z(x) > pool_z - 0.004:
            parts.append(kit.box('tray_rib_paint', (0.0062, 0.21 + rng.uniform(-0.02, 0.01), 0.0046),
                                 (x, 0.004, ramp_z(x) + 0.0012), yel, rot=(0, -ang, 0)))
        x += 0.017
    # drips over the rim and old splashes
    for k in range(5):
        y = rng.uniform(-0.12, 0.12)
        parts.append(_blob('tray_drip', (-0.181 + rng.uniform(-0.002, 0.004), y, rim_z + 0.003), rng.uniform(0.006, 0.012), yel,
                           squash=0.3, stretch=(1.0, rng.uniform(0.6, 1.5))))
    _spatter(parts, rng, 0.13, 0, ramp_z(0.13) + 0.003, 0.03, 0.11, 8)
    return kit.group('roller_tray', parts)


# --------------------------------------------------------------------------
# 6. brush   7. tape roll
# --------------------------------------------------------------------------

def brush(width=0.05):
    """Cut-in brush lying flat along X (bristles toward +X), origin centre, ~0.23 long."""
    wood = kit.shared('brush_wood', lambda: kit.mat_wood('brush_wood', light=(0.60, 0.36, 0.14), dark=(0.38, 0.2, 0.07),
                                                         rough=0.25, axis='X', ring=30, coat=0.6))
    bristle = kit.shared('brush_bristle', lambda: kit.mat_noisy('brush_bristle', (0.05, 0.035, 0.02), (0.015, 0.01, 0.008),
                                                                scale=400, rough=0.5, stretch=(0.02, 1, 1), bump=0.4, bump_scale=900))
    yel = kit.yellow_paint(True)
    steel = _steel()
    parts = []
    T = 0.014
    zc = T / 2
    hw = width / 2
    # handle: outline in XY, extruded in Z
    outline_top = [(-0.115, 0.007), (-0.100, 0.0105), (-0.06, 0.0125), (-0.02, 0.011), (0.0, 0.014), (0.012, hw * 0.92)]
    pts = [(x, y) for (x, y) in outline_top] + [(x, -y) for (x, y) in reversed(outline_top)]
    h = _slab('brush_handle', pts, zc - 0.005, 0.010, wood, bevel=0.003)
    parts.append(h)
    parts.append(kit.cyl('brush_hang_hole', 0.003, 0.0105, (-0.105, 0, zc - 0.00525), kit.shared('hole_dark', lambda: kit.mat_simple('hole_dark', (0.01, 0.01, 0.01), rough=0.9)), seg=10))
    parts.append(kit.box('brush_ferrule', (0.032, width + 0.002, T), (0.027, 0, zc), steel, bevel=0.0015))
    parts.append(kit.box('brush_ferrule_ridge', (0.003, width + 0.003, T + 0.001), (0.018, 0, zc), steel))
    parts.append(kit.box('brush_ferrule_ridge', (0.003, width + 0.003, T + 0.001), (0.036, 0, zc), steel))
    # bristles: tapered wedge
    def wedge(name, x0, x1, t0, t1, w0, w1, mat, zlift=0.0):
        bm = bmesh.new()
        vs = []
        for (x, t, w) in ((x0, t0, w0), (x1, t1, w1)):
            for (sy, sz) in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                vs.append(bm.verts.new((x, sy * w / 2, zc + sz * t / 2 + (zlift if x == x1 else 0))))
        a, b = vs[:4], vs[4:]
        bm.faces.new(list(reversed(a)))
        bm.faces.new(b)
        for i in range(4):
            bm.faces.new((a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return kit.mesh_obj(name, bm, mat)
    parts.append(wedge('brush_bristles', 0.043, 0.108, T - 0.002, 0.004, width - 0.002, width + 0.004, bristle, zlift=-0.004))
    parts.append(wedge('brush_bristles_paint', 0.078, 0.110, 0.0086, 0.0052, width + 0.002, width + 0.007, yel, zlift=-0.0018))
    parts.append(_blob('brush_paint_on_ferrule', (0.04, 0.006, T), 0.006, yel, squash=0.2, stretch=(1.6, 1.0)))
    inner = kit.group('brush_inner', parts, loc=(-0.0, 0, 0))
    for p in parts:
        p.location.x += 0.0025
    return kit.group('brush', [inner])


def tape_roll():
    """Blue painter's tape roll lying flat: r 0.055, core r 0.038, 0.036 high, short torn tail."""
    tape = kit.shared('tape_blue', lambda: kit.mat_noisy('tape_blue', kit.TAPE_BLUE, tuple(c * 0.85 for c in kit.TAPE_BLUE),
                                                         scale=120, rough=0.62, bump=0.2, bump_scale=700))
    card = kit.shared('tape_core', lambda: kit.mat_noisy('tape_core', kit.hex_rgb('#a98a62'), kit.hex_rgb('#8f7350'), scale=60, rough=0.8))
    parts = []
    h = 0.036
    parts.append(kit.lathe('tape_roll', [(0.0384, 0.0), (0.055, 0.0), (0.055, h), (0.0384, h)], tape, seg=48))
    parts.append(kit.lathe('tape_core', [(0.0386, 0.0003), (0.0362, 0.0003), (0.0362, h - 0.0003), (0.0386, h - 0.0003), (0.0386, 0.0003)], card, seg=48))
    # torn tail peeling off tangentially
    bm = bmesh.new()
    lo, hi = [], []
    npt = 9
    for i in range(npt):
        t = i / (npt - 1)
        if t < 0.3:
            a = t / 0.3 * 0.35
            x, y = 0.0552 * math.cos(a), 0.0552 * math.sin(a)
        else:
            a = 0.35
            s = (t - 0.3) * 0.085
            x = 0.0552 * math.cos(a) - math.sin(a) * s + 0.02 * (t - 0.3) ** 2
            y = 0.0552 * math.sin(a) + math.cos(a) * s
        jag = 0.004 * math.sin(i * 12.3) if i == npt - 1 else 0.0
        lo.append(bm.verts.new((x, y, 0.0005)))
        hi.append(bm.verts.new((x + jag, y + jag, h - 0.0005)))
    for i in range(npt - 1):
        bm.faces.new((lo[i], lo[i + 1], hi[i + 1], hi[i]))
    parts.append(kit.mesh_obj('tape_tail', bm, tape, smooth=True))
    return kit.group('tape_roll', parts)


# --------------------------------------------------------------------------
# 8. slipper
# --------------------------------------------------------------------------

def slipper(paint_sole=False):
    """Old tartan slipper ~0.29 long, toe toward +X. paint_sole=True: wet yellow sole + tide line."""
    rng = random.Random(21 if paint_sole else 20)
    tartan = _mat_tartan('tartan_slipper', kit.hex_rgb('#5a1418'), kit.hex_rgb('#1f3a24'), kit.hex_rgb('#c9b98a'), scale=34.0)
    fleece = kit.shared('fleece_cream', lambda: kit.mat_noisy('fleece_cream', kit.hex_rgb('#d9cdb0'), kit.hex_rgb('#b9aa88'),
                                                              scale=160, rough=0.95, bump=0.8, bump_scale=500, sheen=0.6))
    solem = kit.shared('sole_tan', lambda: kit.mat_noisy('sole_tan', kit.hex_rgb('#8a6a45'), kit.hex_rgb('#6e5235'),
                                                         scale=40, rough=0.7, bump=0.3, bump_scale=300))
    yel = kit.yellow_paint(True)
    parts = []
    HL = 0.145
    z0 = 0.012
    n, m = 28, 12

    def wid(t):
        return (0.043 + 0.008 * t) * max(0.0, 1 - abs(t) ** 3.0) ** 0.5

    def hgt(t):
        hm = 0.066 - 0.022 * max(t, 0.0) ** 1.3 - 0.006 * max(-t, 0.0)
        return hm * max(0.0, 1 - abs(t) ** 4.0) ** 0.5

    def surf_z(x, y):
        t = max(-0.999, min(0.999, x / HL))
        w = wid(t)
        if w <= 1e-5:
            return z0
        q = max(0.0, 1 - (y / w) ** 2)
        return z0 + hgt(t) * math.sqrt(q)

    xc, ax, ay = -0.040, 0.066, 0.030
    bm = bmesh.new()
    ts = [-math.cos(PI * i / n) for i in range(n + 1)]
    grid = []
    for i, t in enumerate(ts):
        if i == 0 or i == n:
            grid.append([bm.verts.new((HL * t, 0, z0))])
            continue
        w, h = wid(t), hgt(t)
        ring = []
        for j in range(m + 1):
            th = PI * j / m
            ring.append(bm.verts.new((HL * t, w * math.cos(th), z0 + h * math.sin(th))))
        grid.append(ring)

    def in_hole(vs):
        cx = sum(v.co.x for v in vs) / len(vs)
        cy = sum(v.co.y for v in vs) / len(vs)
        return ((cx - xc) / ax) ** 2 + (cy / ay) ** 2 < 1.0

    for i in range(n):
        A, B = grid[i], grid[i + 1]
        for j in range(m):
            if len(A) == 1:
                vs = (A[0], B[j + 1], B[j])
            elif len(B) == 1:
                vs = (A[j], A[j + 1], B[0])
            else:
                vs = (A[j], A[j + 1], B[j + 1], B[j])
            if not in_hole(vs):
                bm.faces.new(vs)
    upper = kit.mesh_obj('slipper_upper', bm, tartan, smooth=True)
    upper.data.materials.append(fleece)
    sm = upper.modifiers.new('solid', 'SOLIDIFY')
    sm.thickness = 0.005
    sm.offset = -1.0
    sm.material_offset = 1
    sm.material_offset_rim = 1
    parts.append(upper)
    # fleece collar round the opening
    cpts = []
    for k in range(20):
        ph = 2 * PI * k / 20
        x, y = xc + (ax + 0.003) * math.cos(ph), (ay + 0.003) * math.sin(ph)
        cpts.append((x, y, surf_z(x, y) + 0.001))
    parts.append(kit.tube('slipper_collar', cpts, 0.0085, fleece, cyclic=True))
    # insole (so you can't see the floor through the opening)
    ins = [(HL * t * 0.97, wid(t) * 0.93) for t in ts[1:-1]] + [(HL * t * 0.97, -wid(t) * 0.93) for t in reversed(ts[1:-1])]
    parts.append(kit.flat_poly('slipper_insole', ins, fleece, loc=(0, 0, z0 + 0.003)))
    # sole
    bm = bmesh.new()
    out = [(-HL * 1.02, 0.0)] + [(HL * t * 1.02, wid(t) * 1.07 + 0.002) for t in ts[1:-1]] + [(HL * 1.02, 0.0)] + \
          [(HL * t * 1.02, -wid(t) * 1.07 - 0.002) for t in reversed(ts[1:-1])]
    top = [bm.verts.new((x, y, z0 + 0.001)) for (x, y) in out]
    bot = [bm.verts.new((x, y, 0.0)) for (x, y) in out]
    bm.faces.new(top)
    bm.faces.new(list(reversed(bot)))
    k = len(out)
    for i in range(k):
        bm.faces.new((bot[i], bot[(i + 1) % k], top[(i + 1) % k], top[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    parts.append(kit.mesh_obj('slipper_sole', bm, yel if paint_sole else solem))
    if paint_sole:
        # ragged yellow tide line up the edge of the upper + a few drops on the toe
        bm = bmesh.new()
        lo, hi = [], []
        ring = [(HL * t, wid(t), t) for t in ts[1:-1]] + [(HL * t, -wid(t), t) for t in reversed(ts[1:-1])]
        for idx, (x, y, t) in enumerate(ring):
            hh = 0.004 + 0.012 * max(0.0, noise.noise(Vector((x * 30, y * 30, 3.1))) + 0.45) + (0.006 if t > 0.3 else 0.0)
            sgn = 1 if y >= 0 else -1
            lo.append(bm.verts.new((x * 1.012, y + sgn * 0.0016, z0)))
            w = wid(t)
            yy = w * math.sqrt(max(0.0, 1 - (hh / max(hgt(t), 1e-4)) ** 2)) if hgt(t) > hh else 0.0
            hi.append(bm.verts.new((x * 1.012, sgn * yy + sgn * 0.0016, z0 + min(hh, hgt(t)))))
        k = len(ring)
        for i in range(k):
            bm.faces.new((lo[i], lo[(i + 1) % k], hi[(i + 1) % k], hi[i]))
        parts.append(kit.mesh_obj('slipper_tide', bm, yel, smooth=True))
        for q in range(6):
            x = rng.uniform(0.03, 0.12)
            y = rng.uniform(-0.03, 0.03)
            parts.append(_blob('slipper_drop', (x, y, surf_z(x, y) + 0.0005), rng.uniform(0.003, 0.007), yel, squash=0.3,
                               stretch=(rng.uniform(1, 1.8), 1.0), rot=rng.uniform(0, 3)))
    return kit.group('slipper', parts)


# --------------------------------------------------------------------------
# 9. chair
# --------------------------------------------------------------------------

def chair():
    """Plain old kitchen chair. Sitter faces -Y. seat top 0.45, back top 0.88."""
    rng = random.Random(4)
    wood = kit.shared('chair_wood', lambda: kit.mat_wood('chair_wood', light=(0.47, 0.29, 0.13), dark=(0.25, 0.14, 0.055),
                                                         rough=0.5, axis='Z', ring=16))
    seatm = kit.shared('chair_wood_seat', lambda: kit.mat_wood('chair_wood_seat', light=(0.50, 0.32, 0.15), dark=(0.28, 0.16, 0.06),
                                                               rough=0.42, axis='Y', ring=14))
    parts = []
    sw, sd, sz = 0.42, 0.40, 0.45
    lx, ly = 0.178, 0.168
    by_top = ly + 0.062
    for s in (-1, 1):
        parts.append(beam('chair_front_leg', (s * lx, -ly, 0), (s * lx, -ly, sz - 0.02), 0.036, 0.036, wood, bevel=0.004))
        parts.append(beam('chair_back_leg', (s * lx, ly + 0.02, 0), (s * lx, ly, sz), 0.034, 0.036, wood, bevel=0.004))
        parts.append(beam('chair_back_post', (s * lx, ly, sz - 0.01), (s * (lx - 0.006), by_top, 0.872), 0.034, 0.030, wood, bevel=0.004))
        parts.append(beam('chair_side_stretcher', (s * lx, -ly, 0.17), (s * lx, ly + 0.012, 0.17), 0.018, 0.024, wood, bevel=0.002))
        parts.append(beam('chair_side_apron', (s * lx, -ly, sz - 0.052), (s * lx, ly, sz - 0.052), 0.020, 0.055, wood))
    parts.append(beam('chair_front_apron', (-lx, -ly, sz - 0.052), (lx, -ly, sz - 0.052), 0.020, 0.055, wood))
    parts.append(beam('chair_back_apron', (-lx, ly, sz - 0.052), (lx, ly, sz - 0.052), 0.020, 0.055, wood))
    parts.append(beam('chair_front_stretcher', (-lx, -ly, 0.24), (lx, -ly, 0.24), 0.018, 0.024, wood, bevel=0.002))
    parts.append(beam('chair_back_stretcher', (-lx, ly + 0.014, 0.12), (lx, ly + 0.014, 0.12), 0.018, 0.024, wood, bevel=0.002))
    parts.append(kit.box('chair_seat', (sw, sd, 0.026), (0, -0.005, sz - 0.013), seatm, bevel=0.007))
    # back: top rail + lower slat, leaning with the posts
    def post_y(z):
        return ly + (by_top - ly) * (z - sz) / (0.872 - sz)
    lean = math.atan2(by_top - ly, 0.872 - sz)
    parts.append(kit.box('chair_top_rail', (2 * lx + 0.03, 0.020, 0.085), (0, post_y(0.838), 0.838), wood, rot=(-lean, 0, 0), bevel=0.006))
    parts.append(kit.box('chair_mid_slat', (2 * lx - 0.02, 0.014, 0.05), (0, post_y(0.66), 0.66), wood, rot=(-lean, 0, 0), bevel=0.003))
    # old paint spatters on the seat and top rail
    _spatter(parts, rng, 0, -0.005, sz + 0.0002, 0.18, 0.17, 22, rmin=0.002, rmax=0.008, yellow=0.12)
    _spatter(parts, rng, 0, post_y(0.882) - 0.002, 0.8805, 0.17, 0.006, 6, rmin=0.002, rmax=0.005, yellow=0.2)
    # a worn pale ring where tins have stood
    parts.append(kit.lathe('chair_tin_ring', [(0.048, sz + 0.0004), (0.053, sz + 0.0006)], _old_paint(0), seg=28, loc=(0.09, 0.07, 0)))
    root = kit.group('chair', parts)
    root['seat_z'] = sz
    root['back_top'] = (0.0, post_y(0.88), 0.881)
    return root


# --------------------------------------------------------------------------
# 10. radio
# --------------------------------------------------------------------------

def radio():
    """1970s transistor radio 0.24 x 0.07 x 0.15, front faces -Y, dial glows amber."""
    W, D, H = 0.24, 0.07, 0.15
    leather = kit.shared('leatherette', lambda: kit.mat_noisy('leatherette', (0.045, 0.026, 0.016), (0.025, 0.015, 0.01),
                                                              scale=220, rough=0.55, bump=0.5, bump_scale=700))
    trim = kit.shared('radio_trim', lambda: kit.mat_metal('radio_trim', (0.78, 0.76, 0.70), rough=0.32, scratch=0.08))
    dark = kit.shared('radio_dark', lambda: kit.mat_simple('radio_dark', (0.012, 0.012, 0.012), rough=0.7))
    dial = kit.shared('radio_dial', lambda: kit.mat_simple('radio_dial', kit.hex_rgb('#f1d9a0'), rough=0.3,
                                                           emission=(1.0, 0.58, 0.18), emission_strength=0.9))
    red = kit.shared('radio_needle', lambda: kit.mat_simple('radio_needle', (0.6, 0.03, 0.02), rough=0.4))
    knobm = _cream()
    parts = []
    parts.append(kit.box('radio_body', (W, D, H), (0, 0, 0), leather, base=True, bevel=0.008))
    fy = -D / 2
    parts.append(kit.box('radio_face', (W - 0.014, 0.004, H - 0.014), (0, fy - 0.001, 0.007), trim, base=True, bevel=0.0015))
    # speaker grille (left)
    gx0, gx1, gz0, gz1 = -0.108, 0.022, 0.016, 0.134
    parts.append(kit.box('radio_grille_back', (gx1 - gx0, 0.002, gz1 - gz0), ((gx0 + gx1) / 2, fy - 0.0035, gz0), dark, base=True))
    z = gz0 + 0.005
    while z < gz1 - 0.003:
        parts.append(kit.box('radio_slat', (gx1 - gx0 - 0.004, 0.003, 0.0038), ((gx0 + gx1) / 2, fy - 0.0052, z), trim))
        z += 0.0078
    # dial window (right, top)
    dx, dz, dw, dh = 0.066, 0.098, 0.078, 0.05
    parts.append(kit.box('radio_dial_frame', (dw + 0.008, 0.003, dh + 0.008), (dx, fy - 0.0035, dz), dark))
    parts.append(kit.box('radio_dial', (dw, 0.003, dh), (dx, fy - 0.0045, dz), dial))
    for k in range(11):
        x = dx - dw / 2 + 0.006 + k * (dw - 0.012) / 10
        hh = 0.012 if k % 5 == 0 else 0.007
        parts.append(kit.box('radio_tick', (0.0012, 0.001, hh), (x, fy - 0.0062, dz + 0.012 - hh / 2 + 0.004), dark))
    parts.append(kit.box('radio_scale_line', (dw - 0.012, 0.001, 0.0012), (dx, fy - 0.0062, dz - 0.008), dark))
    parts.append(kit.box('radio_needle', (0.0018, 0.0012, dh - 0.006), (dx + 0.013, fy - 0.0066, dz), red))
    # knobs
    for kx in (0.042, 0.090):
        parts.append(kit.cyl('radio_knob', 0.0145, 0.013, (kx, fy - 0.003, 0.040), knobm, rot=(PI / 2, 0, 0), seg=24))
        parts.append(kit.cyl('radio_knob_cap', 0.009, 0.002, (kx, fy - 0.016, 0.040), trim, rot=(PI / 2, 0, 0), seg=20))
    # top trim, handle, antenna
    parts.append(kit.box('radio_top_trim', (W - 0.02, D - 0.02, 0.002), (0, 0, H), trim, base=True))
    hpts = [(-0.095, 0, H + 0.001), (-0.090, 0, H + 0.03), (-0.05, 0, H + 0.042), (0.05, 0, H + 0.042), (0.090, 0, H + 0.03), (0.095, 0, H + 0.001)]
    parts.append(kit.tube('radio_handle', hpts, 0.0055, leather))
    a0 = Vector((0.098, 0.022, H))
    d = Vector((0.22, 0.10, 1.0)).normalized()
    segs = ((0.0, 0.16, 0.0030), (0.16, 0.30, 0.0023), (0.30, 0.42, 0.0016))
    for (s0, s1, r) in segs:
        parts.append(rod('radio_antenna', a0 + d * s0, a0 + d * s1, r, trim, seg=8))
    parts.append(kit.sphere('radio_antenna_tip', 0.0034, tuple(a0 + d * 0.42), trim, seg=8, rings=6))
    parts.append(kit.cyl('radio_antenna_base', 0.006, 0.006, tuple(a0), dark, seg=10))
    # a thumb of yellow on the tuning knob, old drops on top
    parts.append(_blob('radio_smear', (0.094, fy - 0.0165, 0.046), 0.005, kit.yellow_paint(True), squash=1.0, stretch=(1.2, 0.25)))
    _spatter(parts, random.Random(9), 0, 0, H + 0.002, 0.10, 0.02, 7, rmin=0.0015, rmax=0.004)
    return kit.group('radio', parts)


# --------------------------------------------------------------------------
# 11. thermos + cup
# --------------------------------------------------------------------------

def thermos():
    """Tartan-banded flask, cup removed, stopper in. r 0.045, ~0.265 tall."""
    steel = kit.shared('flask_steel', lambda: kit.mat_metal('flask_steel', (0.72, 0.72, 0.74), rough=0.3, scratch=0.1))
    tartan = _mat_tartan('tartan_flask', kit.hex_rgb('#7a1a1c'), kit.hex_rgb('#1b3524'), kit.hex_rgb('#d8c88f'), scale=42.0, cyl_r=0.045)
    cream = _cream()
    parts = []
    parts.append(kit.lathe('flask_body', [(0.040, 0.0), (0.044, 0.005), (0.044, 0.205), (0.041, 0.218), (0.033, 0.236), (0.031, 0.240)],
                           steel, seg=40, cap_bottom=True))
    parts.append(kit.lathe('flask_tartan', [(0.0447, 0.022), (0.0447, 0.192)], tartan, seg=40))
    parts.append(kit.lathe('flask_band', [(0.0452, 0.019), (0.0452, 0.024)], steel, seg=40))
    parts.append(kit.lathe('flask_band', [(0.0452, 0.190), (0.0452, 0.195)], steel, seg=40))
    parts.append(kit.cyl('flask_thread', 0.0325, 0.018, (0, 0, 0.238), cream, seg=32))
    for z in (0.242, 0.247, 0.252):
        parts.append(kit.cyl('flask_thread_rib', 0.0335, 0.002, (0, 0, z), cream, seg=32))
    parts.append(kit.cyl('flask_stopper', 0.027, 0.012, (0, 0, 0.256), cream, seg=32, r2=0.024))
    parts.append(kit.box('flask_stopper_grip', (0.04, 0.008, 0.006), (0, 0, 0.268), cream, base=True, bevel=0.002))
    root = kit.group('thermos', parts)
    root['top_z'] = 0.274
    return root


def thermos_cup():
    """The flask's screw cup standing with milky tea in it. r 0.041, h 0.06."""
    cream = _cream()
    tea = kit.shared('tea', lambda: kit.mat_simple('tea', kit.hex_rgb('#8a5a32'), rough=0.06, spec=0.6))
    parts = []
    parts.append(kit.lathe('cup', [(0.036, 0.0), (0.041, 0.060), (0.0385, 0.060), (0.0345, 0.004)], cream, seg=32, cap_bottom=True))
    parts.append(kit.cyl('cup_floor', 0.0346, 0.001, (0, 0, 0.004), cream, seg=32))
    parts.append(kit.cyl('cup_tea', 0.0375, 0.001, (0, 0, 0.046), tea, seg=32))
    for z in (0.006, 0.011, 0.016):
        parts.append(kit.lathe('cup_rib', [(0.0366 + z * 0.083, z), (0.0372 + z * 0.083, z + 0.002)], cream, seg=32))
    # little moulded handle
    parts.append(kit.tube('cup_handle', [(0.039, 0, 0.05), (0.058, 0, 0.05), (0.060, 0, 0.03), (0.039, 0, 0.022)], 0.004, cream))
    return kit.group('thermos_cup', parts)


# --------------------------------------------------------------------------
# 12. filler tub + putty knife
# --------------------------------------------------------------------------

def _filler_mat():
    return kit.shared('filler_white', lambda: kit.mat_noisy('filler_white', (0.86, 0.85, 0.82), (0.74, 0.73, 0.70), scale=40,
                                                            rough=0.9, bump=0.5, bump_scale=150))


def filler_tub():
    """Small open tub of white filler, r 0.052, h 0.062."""
    white = kit.shared('tub_white', lambda: kit.mat_simple('tub_white', (0.82, 0.82, 0.80), rough=0.35))
    label = kit.shared('tub_label', lambda: kit.mat_simple('tub_label', kit.hex_rgb('#b4432c'), rough=0.45))
    fill = _filler_mat()
    parts = []
    parts.append(kit.lathe('tub', [(0.045, 0.0), (0.050, 0.060), (0.053, 0.062), (0.0495, 0.062), (0.0445, 0.004)], white, seg=36, cap_bottom=True))
    parts.append(_arc_band('tub_label', 0.0466, 0.014, 0.046, 0, 2 * PI, label, seg=36, r_top=0.0492))
    parts.append(_arc_band('tub_label_stripe', 0.0481, 0.030, 0.036, 0, 2 * PI, white, seg=36, r_top=0.0486))
    # scooped filler surface
    bm = bmesh.new()
    rings, seg = 7, 28
    centre = bm.verts.new((0, 0, 0.0))
    prev = None
    allv = [centre]
    for j in range(1, rings + 1):
        r = 0.0482 * j / rings
        ring = []
        for i in range(seg):
            a = 2 * PI * i / seg
            ring.append(bm.verts.new((r * math.cos(a), r * math.sin(a), 0.0)))
        if prev is None:
            for i in range(seg):
                bm.faces.new((centre, ring[i], ring[(i + 1) % seg]))
        else:
            for i in range(seg):
                bm.faces.new((prev[i], ring[i], ring[(i + 1) % seg], prev[(i + 1) % seg]))
        prev = ring
        allv += ring
    for v in allv:
        x, y = v.co.x, v.co.y
        d2 = (x - 0.012) ** 2 + (y + 0.008) ** 2
        v.co.z = 0.047 - 0.020 * math.exp(-d2 / 0.0004) + 0.004 * noise.noise(Vector((x * 60, y * 60, 0.3)))
        rr = math.hypot(x, y)
        if rr > 0.047:
            v.co.z = max(v.co.z, 0.047)
    parts.append(kit.mesh_obj('tub_filler', bm, fill, smooth=True))
    parts.append(_blob('tub_filler_smear', (0.049, -0.012, 0.061), 0.009, fill, squash=0.35, stretch=(0.7, 1.4)))
    return kit.group('filler_tub', parts)


def putty_knife():
    """Filling knife lying flat along X (blade toward +X), ~0.21 long, origin centre."""
    steel = kit.shared('blade_steel', lambda: kit.mat_metal('blade_steel', (0.70, 0.70, 0.72), rough=0.25, scratch=0.12))
    wood = kit.shared('knife_wood', lambda: kit.mat_wood('knife_wood', light=(0.52, 0.29, 0.12), dark=(0.30, 0.15, 0.06),
                                                         rough=0.35, axis='X', ring=30, coat=0.3))
    brass = kit.shared('brass', lambda: kit.mat_metal('brass', (0.78, 0.6, 0.25), rough=0.3))
    fill = _filler_mat()
    parts = []
    blade = _slab('knife_blade', [(-0.02, -0.011), (0.085, -0.038), (0.095, -0.038), (0.095, 0.038), (0.085, 0.038), (-0.02, 0.011)],
                  0.0048, 0.0009, steel)
    parts.append(blade)
    hpts = [(-0.115, 0.010), (-0.10, 0.014), (-0.05, 0.013), (-0.012, 0.0115), (-0.005, 0.014)]
    outline = hpts + [(x, -y) for (x, y) in reversed(hpts)]
    h = _slab('knife_handle', outline, 0.0, 0.012, wood, bevel=0.003)
    parts.append(h)
    for x in (-0.085, -0.035):
        parts.append(kit.cyl('knife_rivet', 0.003, 0.0126, (x, 0, -0.0003), brass, seg=10))
    rng = random.Random(6)
    for k in range(9):
        y = rng.uniform(-0.034, 0.034)
        x = rng.uniform(0.05, 0.093)
        parts.append(_blob('knife_filler', (x, y, 0.0053), rng.uniform(0.004, 0.011), fill, squash=0.12,
                           stretch=(rng.uniform(0.8, 1.6), 1.0), rot=rng.uniform(0, 3)))
    inner = kit.group('putty_knife_inner', parts, loc=(0.01, 0, 0))
    return kit.group('putty_knife', [inner])


# --------------------------------------------------------------------------
# 13. sanding block, rag, screwdriver
# --------------------------------------------------------------------------

def sanding_block():
    """Cork block 0.11 x 0.065 x 0.034 wrapped in dusty sandpaper."""
    cork = kit.shared('cork', lambda: kit.mat_noisy('cork', kit.hex_rgb('#a87c4f'), kit.hex_rgb('#6f4d2c'), scale=260,
                                                    rough=0.85, bump=0.5, bump_scale=400))
    paper = kit.shared('sandpaper', lambda: kit.mat_noisy('sandpaper', kit.hex_rgb('#7a3f28'), kit.hex_rgb('#9c6f5a'), scale=18,
                                                          rough=0.95, bump=0.6, bump_scale=1500))
    parts = []
    parts.append(kit.box('sand_cork', (0.110, 0.065, 0.032), (0, 0, 0.002), cork, base=True, bevel=0.003))
    parts.append(kit.box('sand_paper_bottom', (0.118, 0.068, 0.002), (0, 0, 0), paper, base=True))
    for s in (-1, 1):
        parts.append(kit.box('sand_paper_side', (0.118, 0.0012, 0.024), (0, s * 0.0336, 0.001), paper, base=True))
        parts.append(kit.box('sand_paper_fold', (0.118, 0.016, 0.0012), (0, s * 0.0262, 0.0342), paper, base=True,
                             rot=(s * -0.12, 0, 0)))
    # sanding dust drifted beside it
    dust = kit.shared('sand_dust', lambda: kit.mat_simple('sand_dust', kit.hex_rgb('#cfc8d6'), rough=1.0))
    rng = random.Random(2)
    for k in range(10):
        parts.append(_blob('sand_dust', (rng.uniform(-0.07, 0.07), rng.choice((-1, 1)) * rng.uniform(0.04, 0.06), 0.0), rng.uniform(0.004, 0.012),
                           dust, squash=0.06, stretch=(rng.uniform(1, 2.2), 1.0), rot=rng.uniform(0, 3)))
    return kit.group('sanding_block', parts)


def rag():
    """Crumpled cotton rag ~0.25 m across with yellow smears."""
    def mk():
        m, nt, b, out = kit._new_mat('rag_cotton')
        N, L = kit.N, kit.L
        tc = N(nt, 'ShaderNodeTexCoord')
        nz = N(nt, 'ShaderNodeTexNoise')
        nz.inputs['Scale'].default_value = 9.0
        nz.inputs['Detail'].default_value = 3.0
        L(nt, tc.outputs['UV'], nz.inputs['Vector'])
        ramp = N(nt, 'ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].position = 0.50
        ramp.color_ramp.elements[0].color = kit.rgba(kit.hex_rgb('#cfc9bd'))
        ramp.color_ramp.elements[1].position = 0.60
        ramp.color_ramp.elements[1].color = kit.rgba(kit.YELLOW)
        L(nt, nz.outputs['Fac'], ramp.inputs['Fac'])
        L(nt, ramp.outputs['Color'], b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = 0.9
        b.inputs['Sheen Weight'].default_value = 0.4
        w1 = N(nt, 'ShaderNodeTexWave', wave_type='BANDS', bands_direction='X')
        w1.inputs['Scale'].default_value = 90.0
        L(nt, tc.outputs['UV'], w1.inputs['Vector'])
        bp = N(nt, 'ShaderNodeBump')
        bp.inputs['Strength'].default_value = 0.2
        bp.inputs['Distance'].default_value = 0.0006
        L(nt, w1.outputs['Fac'], bp.inputs['Height'])
        L(nt, bp.outputs['Normal'], b.inputs['Normal'])
        return m
    cotton = kit.shared('rag_cotton', mk)
    bm = bmesh.new()
    n = 44
    uv = bm.loops.layers.uv.new('UVMap')
    vs = [[None] * (n + 1) for _ in range(n + 1)]
    for i in range(n + 1):
        for j in range(n + 1):
            u, v = i / n, j / n
            x, y = (u - 0.5) * 0.30, (v - 0.5) * 0.28
            # gather toward the middle, unevenly
            g = 0.72 + 0.18 * noise.noise(Vector((u * 2.1, v * 2.1, 1.7)))
            px = x * g + 0.02 * noise.noise(Vector((u * 5, v * 5, 4.2)))
            py = y * g + 0.02 * noise.noise(Vector((u * 5, v * 5, 9.1)))
            edge = min(u, 1 - u, v, 1 - v)
            z = 0.016 * (noise.noise(Vector((u * 3.5, v * 3.5, 0.5))) + 1) \
                + 0.012 * abs(noise.noise(Vector((u * 9.0, v * 9.0, 2.5)))) * 2 \
                + 0.005 * abs(noise.noise(Vector((u * 22.0, v * 22.0, 6.5)))) * 2
            z *= min(1.0, 0.15 + edge * 7.0)
            vs[i][j] = bm.verts.new((px, py, z + 0.0015))
    for i in range(n):
        for j in range(n):
            f = bm.faces.new((vs[i][j], vs[i + 1][j], vs[i + 1][j + 1], vs[i][j + 1]))
            for l in f.loops:
                c = l.vert
            for l, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                l[uv].uv = (a / n, b / n)
    ob = kit.mesh_obj('rag', bm, cotton, smooth=True)
    kit.add_solidify(ob, 0.0015)
    return kit.group('rag', [ob])


def screwdriver():
    """Flat-blade screwdriver lying along X (tip toward +X), ~0.22 long."""
    hm = kit.shared('driver_handle', lambda: kit.mat_simple('driver_handle', kit.hex_rgb('#b8791a'), rough=0.2, transmission=0.6, ior=1.49))
    steel = kit.shared('blade_steel', lambda: kit.mat_metal('blade_steel', (0.70, 0.70, 0.72), rough=0.25, scratch=0.12))
    parts = []
    hr = 0.0145
    prof = [(0.008, 0.0), (0.0135, 0.006), (hr, 0.02), (hr, 0.06), (0.011, 0.075), (0.012, 0.088), (0.0075, 0.095)]
    h = kit.lathe('driver_handle', prof, hm, seg=10, cap_bottom=True, cap_top=True)
    h.rotation_euler = (0, PI / 2, 0)
    h.location = (-0.11, 0, hr)
    parts.append(h)
    parts.append(kit.cyl('driver_shaft', 0.003, 0.115, (-0.016, 0, hr), steel, rot=(0, PI / 2, 0), seg=10))
    parts.append(kit.box('driver_tip', (0.014, 0.0065, 0.0016), (0.104, 0, hr), steel))
    inner = kit.group('screwdriver_inner', parts)
    # tilt so the tip rests on the floor, pivoting about the handle's contact point
    ang = math.atan2(hr - 0.001, 0.181)
    inner.rotation_euler = (0, ang, 0)
    inner.location = (0, 0, -0.07 * math.sin(ang))
    return kit.group('screwdriver', [inner])
