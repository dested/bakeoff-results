"""props_home.py - the personal / story props for the room (fork B).

Everything is procedural: meshes built in Python, node materials, and a
hand-drawn single-stroke alphabet (no font files, no text objects).

"Wall things" are built flat in local XY (X right, Y up, facing +Z).
"""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix
import kit

# ==========================================================================
# 1. hand-lettering
# ==========================================================================
# glyph = (advance width, [(kind, points)]) in a unit-high box.
# kind: 'l' straight strokes, 'c' smooth open curve, 'o' smooth closed curve, 'd' dot
_O = [(0.31, 1), (0.52, 0.9), (0.62, 0.5), (0.52, 0.1), (0.31, 0), (0.1, 0.1), (0, 0.5), (0.1, 0.9), (0.31, 1)]
_P = [(0, 1), (0.34, 1), (0.52, 0.9), (0.54, 0.72), (0.5, 0.56), (0.34, 0.46), (0, 0.46)]
_Ccurve = [(0.56, 0.8), (0.42, 0.97), (0.22, 1), (0.05, 0.82), (0, 0.5), (0.05, 0.18), (0.22, 0), (0.42, 0.03), (0.56, 0.2)]
GLYPHS = {
    'A': (0.6, [('l', [(0, 0), (0.3, 1), (0.6, 0)]), ('l', [(0.12, 0.36), (0.48, 0.36)])]),
    'B': (0.56, [('l', [(0, 0), (0, 1)]),
                 ('c', [(0, 1), (0.34, 1), (0.5, 0.9), (0.5, 0.64), (0.34, 0.53), (0, 0.53)]),
                 ('c', [(0, 0.53), (0.38, 0.53), (0.56, 0.4), (0.56, 0.13), (0.38, 0), (0, 0)])]),
    'C': (0.56, [('c', _Ccurve)]),
    'D': (0.58, [('l', [(0, 0), (0, 1)]),
                 ('c', [(0, 1), (0.3, 0.98), (0.52, 0.8), (0.58, 0.5), (0.52, 0.2), (0.3, 0.02), (0, 0)])]),
    'E': (0.52, [('l', [(0.52, 1), (0, 1), (0, 0), (0.52, 0)]), ('l', [(0, 0.52), (0.4, 0.52)])]),
    'F': (0.5, [('l', [(0.5, 1), (0, 1), (0, 0)]), ('l', [(0, 0.52), (0.38, 0.52)])]),
    'G': (0.6, [('c', _Ccurve[:-1] + [(0.44, 0.03), (0.58, 0.2)]), ('l', [(0.58, 0.2), (0.58, 0.46), (0.32, 0.46)])]),
    'H': (0.58, [('l', [(0, 0), (0, 1)]), ('l', [(0.58, 0), (0.58, 1)]), ('l', [(0, 0.52), (0.58, 0.52)])]),
    'I': (0.1, [('l', [(0.05, 0), (0.05, 1)])]),
    'J': (0.48, [('c', [(0.48, 1), (0.48, 0.6), (0.48, 0.22), (0.38, 0.04), (0.22, 0), (0.07, 0.06), (0, 0.24)])]),
    'K': (0.56, [('l', [(0, 0), (0, 1)]), ('l', [(0.54, 1), (0, 0.42)]), ('l', [(0.2, 0.6), (0.56, 0)])]),
    'L': (0.48, [('l', [(0, 1), (0, 0), (0.48, 0)])]),
    'M': (0.72, [('l', [(0, 0), (0, 1), (0.36, 0.32), (0.72, 1), (0.72, 0)])]),
    'N': (0.58, [('l', [(0, 0), (0, 1), (0.58, 0), (0.58, 1)])]),
    'O': (0.62, [('o', _O)]),
    'P': (0.54, [('l', [(0, 0), (0, 1)]), ('c', _P)]),
    'Q': (0.64, [('o', _O), ('l', [(0.38, 0.24), (0.66, -0.06)])]),
    'R': (0.56, [('l', [(0, 0), (0, 1)]), ('c', _P), ('l', [(0.28, 0.46), (0.56, 0)])]),
    'S': (0.54, [('c', [(0.52, 0.84), (0.4, 0.98), (0.2, 1), (0.04, 0.9), (0, 0.74), (0.08, 0.6), (0.27, 0.51),
                        (0.46, 0.42), (0.54, 0.27), (0.5, 0.1), (0.34, 0), (0.15, 0.02), (0, 0.16)])]),
    'T': (0.6, [('l', [(0, 1), (0.6, 1)]), ('l', [(0.3, 1), (0.3, 0)])]),
    'U': (0.58, [('c', [(0, 1), (0, 0.6), (0, 0.28), (0.1, 0.07), (0.29, 0), (0.48, 0.07), (0.58, 0.28), (0.58, 0.6), (0.58, 1)])]),
    'V': (0.6, [('l', [(0, 1), (0.3, 0), (0.6, 1)])]),
    'W': (0.8, [('l', [(0, 1), (0.2, 0), (0.4, 0.7), (0.6, 0), (0.8, 1)])]),
    'X': (0.56, [('l', [(0, 1), (0.56, 0)]), ('l', [(0.56, 1), (0, 0)])]),
    'Y': (0.58, [('l', [(0, 1), (0.29, 0.5), (0.58, 1)]), ('l', [(0.29, 0.5), (0.29, 0)])]),
    'Z': (0.56, [('l', [(0, 1), (0.56, 1), (0, 0), (0.56, 0)])]),
    '0': (0.5, [('o', [(0.25, 1), (0.43, 0.9), (0.5, 0.5), (0.43, 0.1), (0.25, 0), (0.07, 0.1), (0, 0.5), (0.07, 0.9), (0.25, 1)])]),
    '1': (0.28, [('l', [(0.02, 0.76), (0.22, 1), (0.22, 0)])]),
    '2': (0.52, [('c', [(0.02, 0.78), (0.12, 0.95), (0.28, 1), (0.44, 0.93), (0.5, 0.76), (0.44, 0.56), (0.26, 0.34), (0, 0)]),
                 ('l', [(0, 0), (0.52, 0)])]),
    '3': (0.52, [('c', [(0.02, 0.86), (0.16, 0.98), (0.32, 1), (0.46, 0.9), (0.48, 0.72), (0.38, 0.58), (0.2, 0.53)]),
                 ('c', [(0.2, 0.53), (0.4, 0.48), (0.52, 0.34), (0.5, 0.14), (0.36, 0.02), (0.18, 0), (0, 0.12)])]),
    '4': (0.56, [('l', [(0.4, 0), (0.4, 1), (0, 0.3), (0.56, 0.3)])]),
    '5': (0.52, [('l', [(0.48, 1), (0.08, 1), (0.03, 0.56)]),
                 ('c', [(0.03, 0.56), (0.2, 0.63), (0.38, 0.6), (0.5, 0.46), (0.52, 0.28), (0.44, 0.1), (0.28, 0), (0.12, 0.02), (0, 0.14)])]),
    '6': (0.52, [('c', [(0.46, 0.94), (0.3, 1), (0.14, 0.9), (0.03, 0.68), (0, 0.4), (0.05, 0.14), (0.2, 0), (0.36, 0.02),
                        (0.5, 0.16), (0.5, 0.38), (0.38, 0.54), (0.2, 0.56), (0.04, 0.42)])]),
    '7': (0.52, [('l', [(0, 1), (0.52, 1), (0.18, 0)])]),
    '8': (0.52, [('o', [(0.26, 0.54), (0.09, 0.66), (0.07, 0.86), (0.26, 1), (0.45, 0.86), (0.43, 0.66), (0.26, 0.54),
                        (0.05, 0.38), (0.0, 0.17), (0.26, 0), (0.52, 0.17), (0.47, 0.38), (0.26, 0.54)])]),
    '9': (0.52, [('c', [(0.06, 0.06), (0.22, 0), (0.38, 0.1), (0.49, 0.32), (0.52, 0.6), (0.47, 0.86), (0.32, 1), (0.16, 0.98),
                        (0.02, 0.84), (0.02, 0.62), (0.14, 0.46), (0.32, 0.44), (0.48, 0.58)])]),
    '.': (0.1, [('d', [(0.05, 0.03)])]),
    ',': (0.12, [('l', [(0.07, 0.07), (0.07, -0.02), (0.01, -0.14)])]),
    '-': (0.36, [('l', [(0.02, 0.45), (0.34, 0.45)])]),
    '/': (0.4, [('l', [(0, -0.05), (0.4, 1.05)])]),
    "'": (0.1, [('l', [(0.07, 1.02), (0.03, 0.76)])]),
    '!': (0.1, [('l', [(0.05, 1), (0.05, 0.3)]), ('d', [(0.05, 0.03)])]),
    '?': (0.48, [('c', [(0.02, 0.8), (0.12, 0.96), (0.28, 1), (0.44, 0.9), (0.46, 0.72), (0.34, 0.56), (0.24, 0.44), (0.24, 0.28)]),
                 ('d', [(0.24, 0.03)])]),
    '&': (0.62, [('c', [(0.6, 0), (0.36, 0.3), (0.16, 0.62), (0.12, 0.84), (0.24, 1), (0.38, 0.88), (0.34, 0.7), (0.12, 0.46),
                        (0, 0.24), (0.08, 0.06), (0.26, 0), (0.44, 0.1), (0.6, 0.4)])]),
    ':': (0.1, [('d', [(0.05, 0.1)]), ('d', [(0.05, 0.55)])]),
    '*': (0.7, [('c', [(0.35, 0.06), (0.1, 0.38), (0.0, 0.68), (0.08, 0.9), (0.24, 0.94), (0.35, 0.74)]),
                ('c', [(0.35, 0.06), (0.6, 0.38), (0.7, 0.68), (0.62, 0.9), (0.46, 0.94), (0.35, 0.74)])]),
    ' ': (0.36, []),
}
_GAP = 0.22


def _smooth(pts, closed=False, sub=4):
    """Catmull-Rom through pts."""
    n = len(pts)
    if n < 3:
        return list(pts)
    P = [Vector(p) for p in pts]
    if closed:
        P = P[:-1]
    m = len(P)
    out = []
    segs = m if closed else n - 1
    for i in range(segs):
        if closed:
            p0, p1, p2, p3 = P[(i - 1) % m], P[i], P[(i + 1) % m], P[(i + 2) % m]
        else:
            p1, p2 = P[i], P[i + 1]
            p0 = P[i - 1] if i > 0 else p1 * 2 - p2
            p3 = P[i + 2] if i + 2 < n else p2 * 2 - p1
        for k in range(sub):
            t = k / sub
            v = 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                       + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3)
            out.append(v)
    out.append(P[0] if closed else P[-1])
    return [(v.x, v.y) for v in out]


def _disc(bm, c, r, z, n=8):
    vs = [bm.verts.new((c[0] + r * math.cos(2 * math.pi * i / n), c[1] + r * math.sin(2 * math.pi * i / n), z))
          for i in range(n)]
    bm.faces.new(vs)


def _strip(bm, run, hw, z):
    P = [Vector(p) for p in run]
    # drop duplicate points
    Q = [P[0]]
    for p in P[1:]:
        if (p - Q[-1]).length > 1e-7:
            Q.append(p)
    P = Q
    n = len(P)
    if n < 2:
        return
    Lv, Rv = [], []
    for i in range(n):
        if i == 0:
            d = P[1] - P[0]
        elif i == n - 1:
            d = P[-1] - P[-2]
        else:
            d = (P[i + 1] - P[i]).normalized() + (P[i] - P[i - 1]).normalized()
        if d.length < 1e-9:
            d = Vector((1, 0))
        d.normalize()
        nrm = Vector((-d.y, d.x))
        Lv.append(bm.verts.new((P[i].x + nrm.x * hw, P[i].y + nrm.y * hw, z)))
        Rv.append(bm.verts.new((P[i].x - nrm.x * hw, P[i].y - nrm.y * hw, z)))
    for i in range(n - 1):
        bm.faces.new((Rv[i], Rv[i + 1], Lv[i + 1], Lv[i]))


_zc = 0


def _add_stroke(bm, pts, hw, z=0.0004):
    """Flat round-capped pen stroke along a 2D polyline (breaks and re-caps at sharp corners)."""
    if len(pts) < 2:
        return
    runs, cur = [], [pts[0]]
    for i in range(1, len(pts)):
        cur.append(pts[i])
        if i < len(pts) - 1:
            a = Vector(pts[i]) - Vector(pts[i - 1])
            b = Vector(pts[i + 1]) - Vector(pts[i])
            if a.length > 1e-9 and b.length > 1e-9 and a.angle(b) > math.radians(48):
                runs.append(cur)
                cur = [pts[i]]
    runs.append(cur)
    global _zc
    for run in runs:
        # every run sits on its own hair-thin layer so crossing strokes are never coplanar
        _zc = (_zc + 1) % 14
        zz = z + _zc * 0.00003
        _strip(bm, run, hw, zz)
        _disc(bm, run[0], hw, zz + 0.000012)
        if (Vector(run[-1]) - Vector(run[0])).length > hw * 0.5:
            _disc(bm, run[-1], hw, zz + 0.000021)


def _seed_of(s, seed):
    return seed * 7919 + sum(ord(c) * (i + 3) for i, c in enumerate(s)) + 17


def layout_text(s, height=0.03, jitter=0.06, seed=0, slant=0.0, spacing=1.0, rng=None, origin=(0.0, 0.0)):
    """-> (polylines, dots, width) in metres; used by stroke_text and by props that batch lettering."""
    rng = rng or random.Random(_seed_of(s, seed))
    s = s.upper().replace('<3', '*')
    polys, dots = [], []
    x = 0.0
    j = jitter
    for ch in s:
        g = GLYPHS.get(ch)
        if g is None:
            x += 0.36
            continue
        w, strokes = g
        sc = 1 + rng.uniform(-j, j)
        scx = sc * (1 + rng.uniform(-j, j) * 0.5)
        dy = rng.uniform(-j, j) * 0.6
        rot = rng.uniform(-j, j) * 1.2
        cr, sr = math.cos(rot), math.sin(rot)

        def tf(p, x=x, w=w, sc=sc, scx=scx, dy=dy, cr=cr, sr=sr):
            px = (p[0] - w / 2) * scx
            py = (p[1] - 0.5) * sc
            px, py = px * cr - py * sr, px * sr + py * cr
            px += w / 2
            py += 0.5 + dy
            px += slant * py
            return ((x + px) * height + origin[0], py * height + origin[1])

        for kind, pts in strokes:
            if kind == 'd':
                dots.append(tf(pts[0]))
                continue
            amp = j * (0.35 if kind == 'l' else 0.22)
            closed = kind == 'o'
            jp = [(p[0] + rng.uniform(-amp, amp), p[1] + rng.uniform(-amp, amp)) for p in pts]
            if closed:
                jp[-1] = jp[0]
            if kind in ('c', 'o'):
                jp = _smooth(jp, closed=closed)
            polys.append([tf(p) for p in jp])
        x += (w + _GAP * spacing) * (1 + rng.uniform(-j, j) * 0.5) if ch != ' ' else w
    width = max(0.0, (x - _GAP * spacing)) * height
    return polys, dots, width


def strokes_obj(name, polys, dots, thickness, mat=None, z=0.0004):
    bm = bmesh.new()
    hw = thickness / 2
    for p in polys:
        _add_stroke(bm, p, hw, z)
    for d in dots:
        _disc(bm, d, hw * 1.6, z)
    ob = kit.mesh_obj(name, bm, mat)
    return ob


def PENCIL(dark=1.0):
    key = 'pencil_%d' % int(dark * 100)
    c = 0.035 + (1 - dark) * 0.16
    return kit.shared(key, lambda: kit.mat_simple(key, (c, c, c * 1.08), rough=0.42, metallic=0.25))


def MARKER(color=(0.02, 0.02, 0.025)):
    key = 'marker_%02x%02x%02x' % tuple(int(min(1, max(0, c)) ** 0.4545 * 255) for c in color)
    return kit.shared(key, lambda: kit.mat_simple(key, color, rough=0.55))


def stroke_text(s, height=0.03, mat=None, thickness=None, jitter=0.06, seed=0, slant=0.0, spacing=1.0):
    """Hand-lettered capitals as one flat mesh in local XY (runs +X, baseline y=0, origin at left end)."""
    thickness = thickness or height * 0.09
    polys, dots, width = layout_text(s, height, jitter, seed, slant, spacing)
    ob = strokes_obj('txt_' + ''.join(c for c in s if c.isalnum())[:10], polys, dots, thickness, mat or PENCIL())
    ob['width'] = width
    return ob


# ==========================================================================
# 2. the growth chart
# ==========================================================================

def height_marks(width=0.20, label_h=0.045, seed=3):
    """Pencilled height marks. Local XY, y = true height above floor, x in 0..width. Origin: floor, left edge."""
    rng = random.Random(seed)
    marks = [(2, 0.86), (3, 0.95), (4, 1.02), (5, 1.09), (6, 1.15), (8, 1.27), (10, 1.38), (12, 1.50), (15, 1.63)]
    mats = {'p1': PENCIL(1.0), 'p2': PENCIL(0.75), 'p3': PENCIL(0.55),
            'biro': kit.shared('biro_blue', lambda: kit.mat_simple('biro_blue', (0.07, 0.12, 0.42), rough=0.4))}
    geo = {k: ([], [], []) for k in mats}   # polys, dots, thickness list (per poly)
    bms = {k: bmesh.new() for k in mats}

    def put(key, polys, dots, th):
        for p in polys:
            _add_stroke(bms[key], p, th / 2)
        for d in dots:
            _disc(bms[key], d, th * 0.8, 0.0004)

    for i, (age, y) in enumerate(marks):
        key = ['p1', 'p2', 'p1', 'p3', 'p2', 'biro', 'p1', 'p2', 'p1'][i]
        th = label_h * rng.uniform(0.125, 0.155)
        ln = rng.uniform(0.07, 0.09)
        tilt = rng.uniform(-0.05, 0.05) * (2.2 if i in (3, 6) else 1.0)
        x0 = rng.uniform(0.0, 0.012)
        tick = [(x0, y - tilt * ln / 2), (x0 + ln * 0.5, y + rng.uniform(-0.0015, 0.0015)), (x0 + ln, y + tilt * ln / 2)]
        put(key, [tick], [], th * 1.15)
        h = label_h * rng.uniform(0.9, 1.04)
        lab = str(age)
        ox = x0 + ln + 0.014
        if ox + 0.55 * h * len(lab) > width:
            ox = width - 0.55 * h * len(lab)
        polys, dots, w = layout_text(lab, h, jitter=0.09, seed=seed + i, slant=rng.uniform(-0.08, 0.15),
                                     origin=(ox, y - h * 0.5 + rng.uniform(-0.004, 0.004)))
        put(key, polys, dots, th)
        if i == 0:
            polys, dots, w = layout_text('EMMA', h * 0.95, jitter=0.08, seed=seed + 40, slant=0.05,
                                         origin=(0.012, y - 0.014 - h * 0.95))
            put(key, polys, dots, th)
        if i == len(marks) - 1:
            polys, dots, w = layout_text('EMMA', h, jitter=0.08, seed=seed + 41, slant=0.1,
                                         origin=(0.006, y + 0.016))
            put(key, polys, dots, th)
    objs = []
    for k, bm in bms.items():
        if len(bm.faces):
            objs.append(kit.mesh_obj('heightmarks_' + k, bm, mats[k]))
        else:
            bm.free()
    root = kit.group('height_marks', objs)
    root['width'] = width
    root['y_min'] = 0.80
    root['y_max'] = 1.63 + 0.02 + label_h * 1.05
    return root


# ==========================================================================
# 3. hall telephone with the handset left dangling
# ==========================================================================

def _plastic(name, color, rough=0.38):
    return kit.shared(name, lambda: kit.mat_noisy(name, color, tuple(c * 0.9 for c in color), scale=9,
                                                  rough=rough, rough_var=0.06, bump=0.03, bump_scale=120))


def wall_phone(drop=0.535, seed=1):
    """Cream wall phone, handset hanging on its coiled cord. Wall thing; origin = body centre on the wall."""
    cream = _plastic('phone_cream', kit.hex_rgb('#ddd0b0'))
    dark = _plastic('phone_grey', kit.hex_rgb('#6b655a'), rough=0.5)
    keys = _plastic('phone_keys', kit.hex_rgb('#f1ead6'), rough=0.3)
    objs = []
    body = kit.box('phone_body', (0.10, 0.21, 0.042), (0, 0, 0.021), cream, bevel=0.007)
    kit.set_smooth(body)
    kit._auto_smooth(body, 35)
    objs.append(body)
    # cradle zone
    objs.append(kit.box('phone_cradle', (0.078, 0.062, 0.006), (0, 0.062, 0.043), dark, bevel=0.002))
    for sx in (-1, 1):
        objs.append(kit.box('phone_prong', (0.012, 0.02, 0.022), (sx * 0.03, 0.086, 0.052), cream, bevel=0.003))
    objs.append(kit.box('phone_hook', (0.016, 0.012, 0.012), (0, 0.086, 0.048), keys, bevel=0.002))
    # keypad
    for r in range(4):
        for c in range(3):
            objs.append(kit.box('phone_key', (0.015, 0.012, 0.007), (-0.022 + c * 0.022, 0.008 - r * 0.021, 0.0445),
                                keys, bevel=0.002))
    objs.append(kit.box('phone_card', (0.062, 0.016, 0.002), (0, -0.084, 0.0425),
                        kit.shared('paper_white', lambda: kit.mat_simple('paper_white', (0.8, 0.78, 0.72), rough=0.7))))
    # coiled cord
    cx0, cy0, cz0 = -0.022, -0.105, 0.02
    pts = []
    turns = 52
    per = 10
    n = turns * per
    R = 0.0068
    hx = 0.018   # where the handset top ends up in x
    for i in range(n + 1):
        t = i / n
        ramp = min(1.0, t / 0.06, (1 - t) / 0.05)
        ramp = max(0.0, ramp)
        # stretched near the top (carrying more weight), tighter at the bottom
        tt = 1 - (1 - t) ** 1.25
        cx = cx0 + (hx - cx0) * (t ** 1.5) + 0.006 * math.sin(t * 7)
        cy = cy0 - 0.012 - drop * tt
        cz = cz0 + 0.012 * math.sin(t * math.pi) + 0.006 * t
        a = 2 * math.pi * turns * t
        pts.append((cx + R * ramp * math.cos(a), cy, cz + R * ramp * math.sin(a)))
    pts.insert(0, (cx0, cy0, cz0))
    cord = kit.tube('phone_cord', pts, 0.0021, cream, seg=4, smooth_curve=False)
    cord.data.bevel_resolution = 1
    objs.append(cord)
    # handset (built along local Y, mic end at +Y where the cord enters)
    hs = []
    grip = kit.box('hs_grip', (0.034, 0.15, 0.024), (0, 0, 0.012), cream, bevel=0.009)
    kit.set_smooth(grip)
    kit._auto_smooth(grip, 35)
    hs.append(grip)
    for sy in (-1, 1):
        cup = kit.cyl('hs_cup', 0.027, 0.034, (0, sy * 0.082, -0.022), cream, seg=24)
        kit.add_bevel(cup, 0.004, 2)
        hs.append(cup)
        hs.append(kit.cyl('hs_grille', 0.019, 0.002, (0, sy * 0.082, -0.0235), dark, seg=20))
        neck = kit.box('hs_neck', (0.036, 0.05, 0.03), (0, sy * 0.082, 0.004), cream, bevel=0.01)
        kit.set_smooth(neck)
        kit._auto_smooth(neck, 35)
        hs.append(neck)
    handset = kit.group('phone_handset', hs)
    top_y = cy0 - 0.012 - drop
    handset.location = (hx, top_y - 0.105, cz0 + 0.012)
    handset.rotation_euler = (0.06, 0.75, 0.07)
    root = kit.group('wall_phone', objs + [handset])
    root['handset_bottom_y'] = top_y - 0.21
    return root


# ==========================================================================
# 4. calendar
# ==========================================================================

def _circle(c, r, n=24, ry=None):
    ry = ry or r
    return [(c[0] + r * math.cos(2 * math.pi * i / n), c[1] + ry * math.sin(2 * math.pi * i / n)) for i in range(n)]


def calendar(today=12, due=31, w=0.40, h=0.58, month='MARCH', start_col=2, seed=5):
    """Wall calendar hanging from a nail. Wall thing; origin = the nail (top centre)."""
    rng = random.Random(seed)
    paper = kit.shared('cal_paper', lambda: kit.mat_noisy('cal_paper', (0.86, 0.84, 0.78), (0.8, 0.78, 0.71),
                                                          scale=6, rough=0.6))
    objs = []
    top = -0.025
    objs.append(kit.box('cal_page', (w, h, 0.003), (0, top - h / 2, 0.0015), paper))
    # nail and hole
    objs.append(kit.cyl('cal_nail', 0.004, 0.012, (0, 0, 0), kit.shared('nail', lambda: kit.mat_metal('nail', (0.5, 0.5, 0.5), 0.4)), seg=10))
    # picture: sky, sun, hills (flat colour, like a cheap printed calendar)
    pw, ph = w - 0.04, h * 0.40
    py1 = top - 0.02
    py0 = py1 - ph

    def flat(name, col, rough=0.45):
        return kit.shared(name, lambda: kit.mat_simple(name, col, rough=rough))
    objs.append(kit.flat_poly('cal_sky', [(-pw / 2, py0), (pw / 2, py0), (pw / 2, py1), (-pw / 2, py1)],
                              flat('cal_sky', kit.hex_rgb('#9fc4d8')), loc=(0, 0, 0.0032)))
    objs.append(kit.flat_poly('cal_sun', _circle((pw * 0.22, py0 + ph * 0.68), ph * 0.17),
                              flat('cal_sun', kit.hex_rgb('#f0b23c')), loc=(0, 0, 0.0034)))
    hill1 = [(-pw / 2, py0)] + [(-pw / 2 + pw * t, py0 + ph * (0.30 + 0.22 * math.sin(t * 3.4 + 0.4)))
                                for t in [i / 16 for i in range(17)]] + [(pw / 2, py0)]
    objs.append(kit.flat_poly('cal_hill1', hill1, flat('cal_hill1', kit.hex_rgb('#6f9a5c')), loc=(0, 0, 0.0036)))
    hill2 = [(-pw / 2, py0)] + [(-pw / 2 + pw * t, py0 + ph * (0.16 + 0.16 * math.sin(t * 2.6 + 2.6)))
                                for t in [i / 16 for i in range(17)]] + [(pw / 2, py0)]
    objs.append(kit.flat_poly('cal_hill2', hill2, flat('cal_hill2', kit.hex_rgb('#47733f')), loc=(0, 0, 0.0038)))
    # wire binding between picture and grid
    by = py0 - 0.014
    bind = kit.shared('cal_wire', lambda: kit.mat_metal('cal_wire', (0.75, 0.75, 0.75), 0.3))
    for i in range(18):
        x = -pw / 2 + 0.01 + i * (pw - 0.02) / 17
        objs.append(kit.box('cal_bind', (0.004, 0.014, 0.004), (x, by, 0.004), bind))
    # month title (printed: no jitter)
    ink = flat('cal_ink', (0.05, 0.05, 0.06))
    red = flat('cal_red', kit.hex_rgb('#c8261c'), 0.4)
    pen = flat('cal_pen', (0.03, 0.05, 0.22), 0.4)
    ty = by - 0.012 - 0.03
    polys, dots, tw = layout_text(month, 0.03, jitter=0.0, seed=1)
    polys = [[(x - tw / 2, y + ty) for (x, y) in p] for p in polys]
    objs.append(strokes_obj('cal_month', polys, dots, 0.0045, red, z=0.0034))
    # grid
    gx0, gx1 = -pw / 2, pw / 2
    gy1 = ty - 0.014
    gy0 = top - h + 0.02
    cw = (gx1 - gx0) / 7
    ch = (gy1 - gy0) / 5
    bm = bmesh.new()
    for i in range(8):
        x = gx0 + i * cw
        _strip(bm, [(x, gy0), (x, gy1)], 0.0006, 0.0033)
    for j in range(6):
        y = gy0 + j * ch
        _strip(bm, [(gx0, y), (gx1, y)], 0.0006, 0.0033)
    objs.append(kit.mesh_obj('cal_grid', bm, flat('cal_gridink', (0.3, 0.3, 0.32))))
    bm_num = bmesh.new()
    bm_x = bmesh.new()
    bm_red = bmesh.new()
    nh = ch * 0.30
    for d in range(1, 32):
        idx = start_col + d - 1
        r, c = idx // 7, idx % 7
        if r > 4:
            r = 4
        x = gx0 + c * cw
        y = gy1 - (r + 1) * ch
        polys, dots, tw = layout_text(str(d), nh, jitter=0.0, seed=d, origin=(x + cw * 0.10, y + ch * 0.58))
        for p in polys:
            _add_stroke(bm_num, p, nh * 0.075, 0.0034)
        cx, cy = x + cw / 2, y + ch / 2
        if d < today:
            s = min(cw, ch) * 0.36
            for sgn in (1, -1):
                a = (cx - s + rng.uniform(-0.004, 0.004), cy - sgn * s + rng.uniform(-0.004, 0.004))
                b = (cx + s + rng.uniform(-0.004, 0.004), cy + sgn * s + rng.uniform(-0.004, 0.004))
                _add_stroke(bm_x, [a, ((a[0] + b[0]) / 2 + rng.uniform(-0.002, 0.002), (a[1] + b[1]) / 2), b],
                            0.0028, 0.0036)
        if d == due:
            rr = min(cw, ch) * 0.56
            ring = []
            for k in range(34):
                a = 2 * math.pi * k / 30 + 1.9
                wob = 1 + 0.06 * math.sin(a * 2 + 1) + 0.02 * k / 34
                ring.append((cx + rr * 1.12 * wob * math.cos(a), cy + rr * 0.95 * wob * math.sin(a)))
            _add_stroke(bm_red, ring, 0.0036, 0.0037)
            # heart in the next cell (or previous if at row end)
            hc = c + 1 if c < 6 else c - 1
            hs = ch * 0.5
            hx = gx0 + hc * cw + cw / 2 - 0.35 * hs
            polys, dots, tw = layout_text('*', hs, jitter=0.05, seed=9, origin=(hx, y + ch * 0.22))
            for p in polys:
                _add_stroke(bm_red, p, 0.003, 0.0037)
    objs.append(kit.mesh_obj('cal_numbers', bm_num, ink))
    objs.append(kit.mesh_obj('cal_crosses', bm_x, pen))
    objs.append(kit.mesh_obj('cal_due', bm_red, red))
    root = kit.group('calendar', objs)
    root['size'] = (w, h)
    return root


# ==========================================================================
# 5. the sign on Emma's door
# ==========================================================================

def _star_pts(c, r, r2=None, n=5, rot=math.pi / 2):
    r2 = r2 or r * 0.42
    pts = []
    for i in range(n * 2):
        a = rot + math.pi * i / n
        rr = r if i % 2 == 0 else r2
        pts.append((c[0] + rr * math.cos(a), c[1] + rr * math.sin(a)))
    return pts


def door_plaque(w=0.40, h=0.30, seed=2):
    """Child-made wooden door sign, EMMA'S over ROOM + a star. Wall thing; origin = centre of the board."""
    rng = random.Random(seed)
    wood = kit.shared('plaque_wood', lambda: kit.mat_wood('plaque_wood', light=(0.66, 0.5, 0.3), dark=(0.48, 0.32, 0.16),
                                                          scale=1.6, rough=0.5, axis='X', coat=0.25))
    objs = []
    board = kit.box('plaque_board', (w, h, 0.012), (0, 0, 0.006), wood, bevel=0.004)
    objs.append(board)
    cols = [kit.hex_rgb('#c5412f'), kit.hex_rgb('#2f69a8'), kit.hex_rgb('#d8641a'), kit.hex_rgb('#3f8a4c'),
            kit.hex_rgb('#8a4c9c')]
    mats = [kit.shared('plaque_paint%d' % i, (lambda c=c, i=i: kit.mat_noisy('plaque_paint%d' % i, c,
            tuple(v * 0.7 + 0.08 for v in c), scale=40, rough=0.45, bump=0.1))) for i, c in enumerate(cols)]
    gap = 0.27
    thick = 0.14

    def nominal(t):
        return sum(GLYPHS[c][0] + gap for c in t) - gap
    l1, l2 = "EMMA'S", "ROOM"
    lh = min(0.10, (w - 0.045) / nominal(l1), (h - 0.085) / 2.0)
    k = 0
    star_w = lh * 0.8
    for li, text in enumerate((l1, l2)):
        tw = nominal(text) * lh + (star_w + lh * 0.25 if li == 1 else 0)
        x = -tw / 2
        y = (0.018 if li == 0 else -lh - 0.018)
        for i, c in enumerate(text):
            polys, dots, _ = layout_text(c, lh, jitter=0.06, seed=seed * 13 + i + li * 7,
                                         origin=(x, y + rng.uniform(-0.004, 0.004)))
            m = mats[k % len(mats)]
            k += 1
            objs.append(strokes_obj('plaque_' + ('apos' if c == "'" else c), polys, dots, lh * thick, m, z=0.0124))
            x += (GLYPHS[c][0] + gap) * lh
        if li == 1:
            st = kit.flat_poly('plaque_star', _star_pts((x + star_w * 0.45, y + lh * 0.5), star_w * 0.55, rot=math.pi / 2 + 0.2),
                               mats[2], loc=(0, 0, 0.0124))
            objs.append(st)
    # string and pin
    string = kit.shared('string', lambda: kit.mat_simple('string', (0.55, 0.45, 0.3), rough=0.9))
    pin_y = h / 2 + 0.07
    objs.append(kit.tube('plaque_string', [(-w / 2 + 0.03, h / 2 - 0.004, 0.008), (-w * 0.2, h / 2 + 0.035, 0.006),
                                           (0, pin_y, 0.006), (w * 0.2, h / 2 + 0.035, 0.006),
                                           (w / 2 - 0.03, h / 2 - 0.004, 0.008)], 0.0016, string, smooth_curve=False))
    objs.append(kit.cyl('plaque_pin', 0.005, 0.01, (0, pin_y, 0), kit.shared('brass', lambda: kit.mat_metal('brass', (0.8, 0.6, 0.25), 0.3)), seg=12))
    root = kit.group('door_plaque', objs)
    root['size'] = (w, h)
    root['pin_y'] = pin_y
    return root


# ==========================================================================
# shared bits for the furniture / soft things
# ==========================================================================

def _child(parent, ob):
    """Parent ob to an un-rotated parent keeping its place."""
    ob.location = Vector(ob.location) - Vector(parent.location)
    ob.parent = parent
    return ob


def _chipped_paint(name='crib_paint', paint=None, wood=(0.3, 0.18, 0.08), chips=0.652):
    paint = paint or kit.hex_rgb('#ddd0b2')

    def make():
        m, nt, b, out = kit._new_mat(name)
        tc = kit.N(nt, 'ShaderNodeTexCoord')
        nz = kit.N(nt, 'ShaderNodeTexNoise')
        nz.inputs['Scale'].default_value = 13
        nz.inputs['Detail'].default_value = 9
        nz.inputs['Roughness'].default_value = 0.72
        kit.L(nt, tc.outputs['Object'], nz.inputs['Vector'])
        ramp = kit.N(nt, 'ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].position = chips
        ramp.color_ramp.elements[0].color = (0, 0, 0, 1)
        ramp.color_ramp.elements[1].position = chips + 0.012
        ramp.color_ramp.elements[1].color = (1, 1, 1, 1)
        kit.L(nt, nz.outputs['Fac'], ramp.inputs['Fac'])
        nz2 = kit.N(nt, 'ShaderNodeTexNoise')
        nz2.inputs['Scale'].default_value = 5
        nz2.inputs['Detail'].default_value = 4
        kit.L(nt, tc.outputs['Object'], nz2.inputs['Vector'])
        cream = kit.N(nt, 'ShaderNodeMix', data_type='RGBA')
        cream.inputs['A'].default_value = kit.rgba(paint)
        cream.inputs['B'].default_value = kit.rgba(tuple(c * 0.78 for c in paint))
        kit.L(nt, nz2.outputs['Fac'], cream.inputs['Factor'])
        mix = kit.N(nt, 'ShaderNodeMix', data_type='RGBA')
        mix.inputs['B'].default_value = kit.rgba(wood)
        kit.L(nt, cream.outputs['Result'], mix.inputs['A'])
        kit.L(nt, ramp.outputs['Color'], mix.inputs['Factor'])
        kit.L(nt, mix.outputs['Result'], b.inputs['Base Color'])
        mr = kit.N(nt, 'ShaderNodeMapRange')
        mr.inputs['To Min'].default_value = 0.32
        mr.inputs['To Max'].default_value = 0.75
        kit.L(nt, ramp.outputs['Color'], mr.inputs['Value'])
        kit.L(nt, mr.outputs['Result'], b.inputs['Roughness'])
        bp = kit.N(nt, 'ShaderNodeBump')
        bp.inputs['Strength'].default_value = 0.4
        bp.inputs['Distance'].default_value = 0.0006
        bp.invert = True
        kit.L(nt, ramp.outputs['Color'], bp.inputs['Height'])
        kit.L(nt, bp.outputs['Normal'], b.inputs['Normal'])
        return m
    return kit.shared(name, make)


def _knit(name, col_a, col_b=None, stripe=0.0, rib=420.0):
    """Knitted wool: vertical ribs (bump), soft sheen, optional horizontal stripes of col_b every `stripe` m."""
    col_b = col_b or tuple(c * 0.75 for c in col_a)

    def make():
        m, nt, b, out = kit._new_mat(name)
        tc = kit.N(nt, 'ShaderNodeTexCoord')
        w1 = kit.N(nt, 'ShaderNodeTexWave', wave_type='BANDS', bands_direction='X')
        w1.inputs['Scale'].default_value = rib / 6.28
        w1.inputs['Distortion'].default_value = 0.6
        w1.inputs['Detail'].default_value = 1.0
        kit.L(nt, tc.outputs['Object'], w1.inputs['Vector'])
        w2 = kit.N(nt, 'ShaderNodeTexWave', wave_type='BANDS', bands_direction='Z')
        w2.inputs['Scale'].default_value = rib * 1.6 / 6.28
        kit.L(nt, tc.outputs['Object'], w2.inputs['Vector'])
        mul = kit.N(nt, 'ShaderNodeMath', operation='MULTIPLY')
        kit.L(nt, w1.outputs['Fac'], mul.inputs[0])
        kit.L(nt, w2.outputs['Fac'], mul.inputs[1])
        nz = kit.N(nt, 'ShaderNodeTexNoise')
        nz.inputs['Scale'].default_value = 18
        nz.inputs['Detail'].default_value = 4
        kit.L(nt, tc.outputs['Object'], nz.inputs['Vector'])
        mix = kit.N(nt, 'ShaderNodeMix', data_type='RGBA')
        mix.inputs['A'].default_value = kit.rgba(tuple(c * 0.8 for c in col_a))
        mix.inputs['B'].default_value = kit.rgba(col_a)
        kit.L(nt, nz.outputs['Fac'], mix.inputs['Factor'])
        col = mix.outputs['Result']
        if stripe > 0:
            w3 = kit.N(nt, 'ShaderNodeTexWave', wave_type='BANDS', bands_direction='Z', wave_profile='SIN')
            w3.inputs['Scale'].default_value = 1.0 / (stripe * 6.28) * 3.14
            kit.L(nt, tc.outputs['Object'], w3.inputs['Vector'])
            st = kit.N(nt, 'ShaderNodeMath', operation='GREATER_THAN')
            st.inputs[1].default_value = 0.55
            kit.L(nt, w3.outputs['Fac'], st.inputs[0])
            mix2 = kit.N(nt, 'ShaderNodeMix', data_type='RGBA')
            mix2.inputs['B'].default_value = kit.rgba(col_b)
            kit.L(nt, col, mix2.inputs['A'])
            kit.L(nt, st.outputs['Value'], mix2.inputs['Factor'])
            col = mix2.outputs['Result']
        kit.L(nt, col, b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = 0.95
        b.inputs['Sheen Weight'].default_value = 0.3
        b.inputs['Sheen Roughness'].default_value = 0.6
        b.inputs['Sheen Tint'].default_value = kit.rgba(tuple(min(1.0, c * 1.6 + 0.1) for c in col_a))
        bp = kit.N(nt, 'ShaderNodeBump')
        bp.inputs['Strength'].default_value = 0.8
        bp.inputs['Distance'].default_value = 0.0015
        kit.L(nt, mul.outputs['Value'], bp.inputs['Height'])
        kit.L(nt, bp.outputs['Normal'], b.inputs['Normal'])
        return m
    return kit.shared(name, make)


def _drape_fn(width, front, back, r=0.02, seed=0, fold_amp=0.014, folds=2.5):
    """Cloth hung over a bar along X at z=0: returns f(fx, u, lift) -> (x,y,z) and total length.
    u runs from the front hem (-Y side), over the bar, to the back hem (+Y side)."""
    rng = random.Random(seed)
    ph1, ph2 = rng.uniform(0, 6.28), rng.uniform(0, 6.28)
    total = front + math.pi * r + back

    def f(fx, u, lift=0.0):
        x = (fx - 0.5) * width
        if u < front:
            d, side = front - u, -1
            y, z = -r, -d
        elif u < front + math.pi * r:
            a = (u - front) / r
            d, side = 0.0, 0
            y, z = -(r + lift) * math.cos(a), (r + lift) * math.sin(a)
        else:
            d, side = u - front - math.pi * r, 1
            y, z = r, -d
        if side != 0:
            drop = front if side < 0 else back
            k = d / max(drop, 1e-6)
            amp = fold_amp * (0.2 + 0.8 * k)
            ph = ph1 if side < 0 else ph2
            off = amp * (math.sin(folds * 2 * math.pi * fx + ph) + 0.4 * math.sin(folds * 4.3 * math.pi * fx + ph * 1.7))
            y += side * (abs(off) * 0.55 + off * 0.45 + 0.003 + 0.012 * k * k + lift)
            x *= 1 - 0.06 * k
            z -= 0.012 * k * math.sin(fx * 5.0 + ph)
        return (x, y, z)
    return f, total


def _drape_mesh(name, f, u0, u1, fx0=0.0, fx1=1.0, nx=24, mat=None, thick=0.006, lift=0.0, subsurf=1):
    nu = max(6, int((u1 - u0) / 0.018))
    bm = bmesh.new()
    grid = []
    for iu in range(nu + 1):
        u = u0 + (u1 - u0) * iu / nu
        grid.append([bm.verts.new(f(fx0 + (fx1 - fx0) * ix / nx, u, lift)) for ix in range(nx + 1)])
    for iu in range(nu):
        for ix in range(nx):
            bm.faces.new((grid[iu][ix], grid[iu][ix + 1], grid[iu + 1][ix + 1], grid[iu + 1][ix]))
    ob = kit.mesh_obj(name, bm, mat, smooth=True)
    if thick > 0:
        kit.add_solidify(ob, thick, offset=1.0)
    if subsurf:
        kit.add_subsurf(ob, subsurf)
    return ob


# ==========================================================================
# 6. the old family cot
# ==========================================================================

def crib(length=1.24, depth=0.66, height=1.0, blanket=True, blanket_x=0.27):
    """Old cream-painted cot, long axis X. Origin floor centre. root['mattress_z'] = top of mattress."""
    paint = _chipped_paint()
    objs = []
    L, D = length, depth
    post = 0.045
    px, py = L / 2 - post / 2, D / 2 - post / 2
    post_h = height - 0.08
    for sx in (-1, 1):
        for sy in (-1, 1):
            objs.append(kit.box('crib_post', (post, post, post_h), (sx * px, sy * py, 0), paint, bevel=0.005, base=True))
            objs.append(kit.sphere('crib_knob', 0.027, (sx * px, sy * py, post_h + 0.018), paint, seg=16, rings=10))
    # end boards with a gentle arch
    wd = D - 2 * post + 0.01
    for sx in (-1, 1):
        outline = [(-wd / 2, 0.30), (wd / 2, 0.30), (wd / 2, post_h - 0.06)]
        n = 14
        for i in range(1, n):
            t = 1 - i / n
            outline.append((-wd / 2 + wd * t, post_h - 0.06 + (height - post_h + 0.06) * (1 - (2 * t - 1) ** 2)))
        outline.append((-wd / 2, post_h - 0.06))
        b = kit.prism('crib_end', outline, 0.022, paint, loc=(sx * px + 0.011, 0, 0), rot=(0, 0, math.pi / 2))
        kit.add_bevel(b, 0.004, 2)
        objs.append(b)
    # side rails + spindles
    rail_len = L - 2 * post + 0.01
    spindle_prof = [(0.0075, 0.0), (0.0075, 0.09), (0.0115, 0.115), (0.0075, 0.14), (0.009, 0.27), (0.0075, 0.40),
                    (0.0115, 0.425), (0.0075, 0.45), (0.0075, 0.54)]
    nsp = 13
    for sy in (-1, 1):
        objs.append(kit.box('crib_rail_top', (rail_len, 0.03, 0.04), (0, sy * py, 0.885), paint, bevel=0.006))
        objs.append(kit.box('crib_rail_bot', (rail_len, 0.03, 0.045), (0, sy * py, 0.305), paint, bevel=0.005))
        for i in range(nsp):
            x = -rail_len / 2 + rail_len * (i + 1) / (nsp + 1)
            objs.append(kit.lathe('crib_spindle', spindle_prof, paint, seg=8, loc=(x, sy * py, 0.327)))
    # base + mattress
    objs.append(kit.box('crib_base', (rail_len, D - 2 * post, 0.02), (0, 0, 0.33), paint))
    tick = kit.shared('mattress_tick', lambda: kit.mat_cloth('mattress_tick', (0.82, 0.82, 0.8), (0.7, 0.72, 0.76),
                                                              weave=700, rough=0.85, sheen=0.3))
    mat_top = 0.44
    m = kit.box('crib_mattress', (rail_len - 0.02, D - 2 * post - 0.02, 0.10), (0, 0, mat_top - 0.05), tick, bevel=0.022)
    kit.set_smooth(m)
    kit._auto_smooth(m, 50)
    objs.append(m)
    # folded hand-knitted blanket over the front (-Y) top rail
    wool = _knit('blanket_knit', kit.hex_rgb('#efd98a'), kit.hex_rgb('#efe9da'), stripe=0.045, rib=300)
    f, total = _drape_fn(0.34, 0.27, 0.21, r=0.03, seed=4, fold_amp=0.013, folds=1.3)
    if blanket:
        bl = _drape_mesh('crib_blanket', f, 0.0, total, nx=18, mat=wool, thick=0.016)
        bl.location = (blanket_x, -py, 0.885)
        objs.append(bl)
    root = kit.group('crib', objs)
    root['mattress_z'] = mat_top
    root['size'] = (L, D, height)
    return root


# ==========================================================================
# 7. the old bear
# ==========================================================================

def teddy():
    """Much-loved teddy, sitting, facing -Y, ~0.33 tall. Origin: where it sits."""
    def _fur():
        m = kit.mat_noisy('teddy_fur', (0.2, 0.1, 0.03), (0.44, 0.27, 0.09), scale=9,
                          rough=0.88, rough_var=0.06, bump=1.0, bump_scale=260, sheen=1.0)
        for n in m.node_tree.nodes:
            if n.type == 'BUMP':
                n.inputs['Distance'].default_value = 0.006
            if n.type == 'BSDF_PRINCIPLED':
                n.inputs['Sheen Weight'].default_value = 0.35
                n.inputs['Sheen Tint'].default_value = (0.9, 0.6, 0.3, 1)
        return m
    fur = kit.shared('teddy_fur', _fur)
    pad = kit.shared('teddy_pad', lambda: kit.mat_noisy('teddy_pad', (0.62, 0.48, 0.3), (0.5, 0.37, 0.22), scale=30,
                                                        rough=0.92, bump=0.3, bump_scale=600, sheen=0.4))
    dark = kit.shared('teddy_dark', lambda: kit.mat_simple('teddy_dark', (0.015, 0.012, 0.01), rough=0.25))
    thread = kit.shared('teddy_thread', lambda: kit.mat_simple('teddy_thread', (0.03, 0.02, 0.015), rough=0.8))
    ribbon = kit.shared('teddy_ribbon', lambda: kit.mat_cloth('teddy_ribbon', kit.hex_rgb('#8f3f3a'), weave=1200, sheen=0.6, rough=0.6))
    objs = []
    body = kit.sphere('teddy_body', 0.1, (0, 0, 0.105), fur, scale=(0.9, 0.82, 1.08))
    objs.append(body)
    head = kit.sphere('teddy_head', 0.075, (0, -0.008, 0.262), fur, scale=(1.0, 0.92, 0.92))
    parts = [
        kit.sphere('teddy_muzzle', 0.036, (0, -0.064, 0.248), pad, seg=16, rings=10, scale=(1.0, 0.8, 0.8)),
        kit.sphere('teddy_nose', 0.011, (0, -0.092, 0.257), dark, seg=12, rings=8, scale=(1.25, 0.8, 0.8)),
        kit.sphere('teddy_ear', 0.03, (0.058, -0.002, 0.322), fur, seg=16, rings=10, scale=(1, 0.45, 1)),
        kit.sphere('teddy_ear', 0.03, (-0.058, -0.002, 0.322), fur, seg=16, rings=10, scale=(1, 0.45, 1)),
        kit.sphere('teddy_ear_in', 0.019, (0.058, -0.013, 0.322), pad, seg=12, rings=8, scale=(1, 0.3, 1)),
        kit.sphere('teddy_ear_in', 0.019, (-0.058, -0.013, 0.322), pad, seg=12, rings=8, scale=(1, 0.3, 1)),
        kit.cyl('teddy_eye', 0.0095, 0.005, (0.03, -0.066, 0.284), dark, rot=(math.pi / 2, 0, 0.35), seg=14),
        # the other eye is long gone: a darned X
        kit.tube('teddy_x1', [(-0.04, -0.064, 0.292), (-0.03, -0.069, 0.284), (-0.021, -0.07, 0.275)], 0.0016, thread),
        kit.tube('teddy_x2', [(-0.04, -0.064, 0.276), (-0.03, -0.069, 0.284), (-0.021, -0.07, 0.293)], 0.0016, thread),
        kit.tube('teddy_mouth', [(-0.014, -0.088, 0.233), (0, -0.094, 0.24), (0, -0.094, 0.249)], 0.0013, thread),
        kit.tube('teddy_mouth2', [(0.014, -0.088, 0.233), (0, -0.094, 0.24)], 0.0013, thread, smooth_curve=False),
    ]
    for p in parts:
        _child(head, p)
    head.rotation_euler = (0.1, 0.16, -0.12)
    objs.append(head)
    for sx in (-1, 1):
        arm = kit.sphere('teddy_arm', 0.034, (sx * 0.096, -0.03, 0.142), fur, seg=16, rings=12, scale=(0.9, 0.9, 2.1))
        arm.rotation_euler = (-0.45, sx * -0.42, 0)
        objs.append(arm)
        leg = kit.sphere('teddy_leg', 0.042, (sx * 0.062, -0.095, 0.042), fur, seg=16, rings=12, scale=(0.95, 2.0, 0.95))
        padd = kit.sphere('teddy_paw', 0.031, (sx * 0.062, -0.172, 0.046), pad, seg=14, rings=8, scale=(1, 0.3, 1))
        _child(leg, padd)
        leg.rotation_euler = (0.08, 0, sx * 0.32)
        objs.append(leg)
    # faded ribbon
    objs.append(kit.cyl('teddy_band', 0.056, 0.018, (0, -0.004, 0.198), ribbon, seg=24, r2=0.05))
    for sx in (-1, 1):
        bow = kit.sphere('teddy_bow', 0.024, (sx * 0.026, -0.058, 0.208), ribbon, seg=12, rings=8, scale=(1.0, 0.35, 0.62))
        bow.rotation_euler = (0, sx * 0.35, 0)
        objs.append(bow)
        tail = kit.box('teddy_bowtail', (0.014, 0.003, 0.05), (sx * 0.012, -0.068, 0.178), ribbon, rot=(0.25, sx * -0.25, 0))
        objs.append(tail)
    objs.append(kit.sphere('teddy_knot', 0.009, (0, -0.062, 0.208), ribbon, seg=10, rings=6))
    root = kit.group('teddy', objs)
    root['height'] = 0.35
    return root


# ==========================================================================
# 10. the scan
# ==========================================================================

def _ultrasound_mat():
    def make():
        m, nt, b, out = kit._new_mat('ultrasound')
        N, L = kit.N, kit.L
        tc = N(nt, 'ShaderNodeTexCoord')
        sub = N(nt, 'ShaderNodeVectorMath', operation='SUBTRACT')
        sub.inputs[1].default_value = (0.5, 1.12, 0)
        L(nt, tc.outputs['UV'], sub.inputs[0])
        sep = N(nt, 'ShaderNodeSeparateXYZ')
        L(nt, sub.outputs['Vector'], sep.inputs[0])
        ln = N(nt, 'ShaderNodeVectorMath', operation='LENGTH')
        L(nt, sub.outputs['Vector'], ln.inputs[0])
        neg = N(nt, 'ShaderNodeMath', operation='MULTIPLY')
        neg.inputs[1].default_value = -1.0
        L(nt, sep.outputs['Y'], neg.inputs[0])
        ang = N(nt, 'ShaderNodeMath', operation='ARCTAN2')
        L(nt, sep.outputs['X'], ang.inputs[0])
        L(nt, neg.outputs['Value'], ang.inputs[1])
        ab = N(nt, 'ShaderNodeMath', operation='ABSOLUTE')
        L(nt, ang.outputs['Value'], ab.inputs[0])
        m1 = N(nt, 'ShaderNodeMath', operation='LESS_THAN')
        m1.inputs[1].default_value = 0.5
        L(nt, ab.outputs['Value'], m1.inputs[0])
        m2 = N(nt, 'ShaderNodeMath', operation='LESS_THAN')
        m2.inputs[1].default_value = 1.03
        L(nt, ln.outputs['Value'], m2.inputs[0])
        m3 = N(nt, 'ShaderNodeMath', operation='GREATER_THAN')
        m3.inputs[1].default_value = 0.24
        L(nt, ln.outputs['Value'], m3.inputs[0])
        mm = N(nt, 'ShaderNodeMath', operation='MULTIPLY')
        L(nt, m1.outputs['Value'], mm.inputs[0])
        L(nt, m2.outputs['Value'], mm.inputs[1])
        mask = N(nt, 'ShaderNodeMath', operation='MULTIPLY')
        L(nt, mm.outputs['Value'], mask.inputs[0])
        L(nt, m3.outputs['Value'], mask.inputs[1])
        # speckle
        nz = N(nt, 'ShaderNodeTexNoise')
        nz.inputs['Scale'].default_value = 46
        nz.inputs['Detail'].default_value = 8
        nz.inputs['Roughness'].default_value = 0.8
        L(nt, tc.outputs['UV'], nz.inputs['Vector'])
        pw = N(nt, 'ShaderNodeMath', operation='POWER')
        pw.inputs[1].default_value = 2.0
        L(nt, nz.outputs['Fac'], pw.inputs[0])
        # the sac (dark) and the small bright bean inside it
        d = N(nt, 'ShaderNodeVectorMath', operation='DISTANCE')
        d.inputs[1].default_value = (0.5, 0.46, 0)
        L(nt, tc.outputs['UV'], d.inputs[0])
        sac = N(nt, 'ShaderNodeMapRange', interpolation_type='SMOOTHSTEP')
        sac.inputs['From Min'].default_value = 0.17
        sac.inputs['From Max'].default_value = 0.23
        sac.inputs['To Min'].default_value = 0.03
        sac.inputs['To Max'].default_value = 0.9
        L(nt, d.outputs['Value'], sac.inputs['Value'])
        d2 = N(nt, 'ShaderNodeVectorMath', operation='DISTANCE')
        d2.inputs[1].default_value = (0.53, 0.44, 0)
        L(nt, tc.outputs['UV'], d2.inputs[0])
        bean = N(nt, 'ShaderNodeMapRange', interpolation_type='SMOOTHSTEP')
        bean.inputs['From Min'].default_value = 0.055
        bean.inputs['From Max'].default_value = 0.10
        bean.inputs['To Min'].default_value = 2.6
        bean.inputs['To Max'].default_value = 0.0
        L(nt, d2.outputs['Value'], bean.inputs['Value'])
        add = N(nt, 'ShaderNodeMath', operation='ADD')
        L(nt, sac.outputs['Result'], add.inputs[0])
        L(nt, bean.outputs['Result'], add.inputs[1])
        v1 = N(nt, 'ShaderNodeMath', operation='MULTIPLY')
        L(nt, pw.outputs['Value'], v1.inputs[0])
        L(nt, add.outputs['Value'], v1.inputs[1])
        v2 = N(nt, 'ShaderNodeMath', operation='MULTIPLY', use_clamp=True)
        L(nt, v1.outputs['Value'], v2.inputs[0])
        L(nt, mask.outputs['Value'], v2.inputs[1])
        mix = N(nt, 'ShaderNodeMix', data_type='RGBA')
        mix.inputs['A'].default_value = (0.004, 0.004, 0.006, 1)
        mix.inputs['B'].default_value = (0.85, 0.88, 0.9, 1)
        L(nt, v2.outputs['Value'], mix.inputs['Factor'])
        L(nt, mix.outputs['Result'], b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = 0.16
        b.inputs['Coat Weight'].default_value = 0.4
        return m
    return kit.shared('ultrasound', make)


def tape_blue():
    return kit.shared('tape_blue', lambda: kit.mat_noisy('tape_blue', kit.TAPE_BLUE, tuple(c * 0.85 for c in kit.TAPE_BLUE),
                                                         scale=60, rough=0.6, bump=0.15, bump_scale=500))


def ultrasound_print(w=0.11, h=0.085):
    """The scan photo, taped up. Wall thing; origin centre."""
    white = kit.shared('print_white', lambda: kit.mat_simple('print_white', (0.86, 0.86, 0.84), rough=0.25, coat=0.3))
    objs = [kit.box('scan_paper', (w, h, 0.0006), (0, 0, 0.0003), white),
            kit.plane('scan_image', w - 0.008, h - 0.008, (0, 0, 0.0008), _ultrasound_mat())]
    t = kit.box('scan_tape', (0.05, 0.022, 0.0003), (0.004, h / 2 - 0.002, 0.0011), tape_blue(), rot=(0, 0, 0.09))
    objs.append(t)
    root = kit.group('ultrasound_print', objs)
    root['size'] = (w, h)
    return root


# ==========================================================================
# 8. what was on the chair: newspaper, pencil, reading glasses
# ==========================================================================

def _news_text_mat():
    def make():
        m, nt, b, out = kit._new_mat('news_text')
        tc = kit.N(nt, 'ShaderNodeTexCoord')
        br = kit.N(nt, 'ShaderNodeTexBrick')
        br.offset = 0.37
        br.inputs['Color1'].default_value = (0.1, 0.1, 0.1, 1)
        br.inputs['Color2'].default_value = (0.2, 0.2, 0.2, 1)
        br.inputs['Mortar'].default_value = (0.62, 0.6, 0.52, 1)
        br.inputs['Scale'].default_value = 1.0
        br.inputs['Mortar Size'].default_value = 0.0011
        br.inputs['Mortar Smooth'].default_value = 0.0
        br.inputs['Brick Width'].default_value = 0.0095
        br.inputs['Row Height'].default_value = 0.0042
        kit.L(nt, tc.outputs['Object'], br.inputs['Vector'])
        kit.L(nt, br.outputs['Color'], b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = 0.8
        return m
    return kit.shared('news_text', make)


def newspaper(w=0.30, d=0.21, seed=6):
    """Folded newspaper, crossword up, lying flat. Origin centre, z=0 underneath."""
    rng = random.Random(seed)
    paper = kit.shared('newsprint', lambda: kit.mat_noisy('newsprint', (0.62, 0.6, 0.52), (0.55, 0.53, 0.45), scale=8, rough=0.85))
    white = kit.shared('news_white', lambda: kit.mat_simple('news_white', (0.7, 0.68, 0.6), rough=0.85))
    ink = kit.shared('news_ink', lambda: kit.mat_simple('news_ink', (0.03, 0.03, 0.03), rough=0.7))
    grey = kit.shared('news_photo', lambda: kit.mat_noisy('news_photo', (0.12, 0.12, 0.12), (0.4, 0.4, 0.38), scale=30, rough=0.8))
    objs = []
    th = 0.009
    blk = kit.box('news_block', (w, d, th), (0, 0, th / 2), paper, bevel=0.002)
    objs.append(blk)
    z = th + 0.0003
    # masthead + rule
    polys, dots, tw = layout_text('THE COURIER', 0.017, jitter=0.0, seed=1, spacing=0.8, origin=(-w / 2 + 0.012, d / 2 - 0.028))
    objs.append(strokes_obj('news_masthead', polys, dots, 0.0032, ink, z=z))
    bm = bmesh.new()
    _strip(bm, [(-w / 2 + 0.01, d / 2 - 0.034), (w / 2 - 0.01, d / 2 - 0.034)], 0.0008, z)
    objs.append(kit.mesh_obj('news_rule', bm, ink))
    # columns of "text" on the left, a photo
    tm = _news_text_mat()
    col_w = 0.062
    y1 = d / 2 - 0.04
    y0 = -d / 2 + 0.01
    for i in range(2):
        cx = -w / 2 + 0.012 + col_w / 2 + i * (col_w + 0.006)
        if i == 0:
            objs.append(kit.plane('news_photo', col_w, 0.05, (cx, y1 - 0.025, z), grey))
            objs.append(kit.plane('news_col', col_w, (y1 - 0.056) - y0, (cx, (y1 - 0.056 + y0) / 2, z), tm))
        else:
            objs.append(kit.plane('news_col', col_w, y1 - y0, (cx, (y1 + y0) / 2, z), tm))
    # crossword on the right
    n = 9
    gs = min(d - 0.06, 0.145)
    gx0 = w / 2 - 0.012 - gs
    gy0 = -d / 2 + 0.012
    cs = gs / n
    objs.append(kit.plane('news_grid_bg', gs, gs, (gx0 + gs / 2, gy0 + gs / 2, z), white))
    blacks = set()
    pat = [(0, 3), (1, 3), (1, 7), (2, 5), (3, 0), (3, 1), (3, 6), (4, 4), (2, 2), (0, 8)]
    for (r, c) in pat:
        blacks.add((r, c))
        blacks.add((n - 1 - r, n - 1 - c))
    bm = bmesh.new()
    for (r, c) in blacks:
        x, y = gx0 + c * cs, gy0 + r * cs
        vs = [bm.verts.new(p) for p in ((x, y, z + 0.0002), (x + cs, y, z + 0.0002), (x + cs, y + cs, z + 0.0002), (x, y + cs, z + 0.0002))]
        bm.faces.new(vs)
    for i in range(n + 1):
        _strip(bm, [(gx0 + i * cs, gy0), (gx0 + i * cs, gy0 + gs)], 0.0005, z + 0.0003)
        _strip(bm, [(gx0, gy0 + i * cs), (gx0 + gs, gy0 + i * cs)], 0.0005, z + 0.0003)
    objs.append(kit.mesh_obj('news_grid', bm, ink))
    # pencilled answers: about a third done
    bm = bmesh.new()
    words = [(8, 0, 'GLADNESS'[:8], 'h'), (5, 2, 'CRADLE', 'h'), (6, 1, 'WAIT', 'v')]
    letters = 'EAROTSNLIDCG'
    for r in range(n):
        for c in range(n):
            if (r, c) in blacks or rng.random() > 0.38:
                continue
            ch = rng.choice(letters)
            polys, dots, tw = layout_text(ch, cs * 0.62, jitter=0.08, seed=r * 31 + c,
                                          origin=(gx0 + c * cs + cs * 0.22, gy0 + r * cs + cs * 0.18))
            for p in polys:
                _add_stroke(bm, p, cs * 0.05, z + 0.0005)
    objs.append(kit.mesh_obj('news_answers', bm, PENCIL(0.9)))
    # clue blocks above the grid
    objs.append(kit.plane('news_clues', gs, max(0.01, (y1) - (gy0 + gs + 0.008)), (gx0 + gs / 2, (y1 + gy0 + gs + 0.008) / 2, z), tm))
    root = kit.group('newspaper', objs)
    root['size'] = (w, d, th)
    root['top_z'] = th
    return root


def pencil(length=0.16):
    """Yellow hex pencil lying along X (point toward +X). Origin centre, resting on z=0."""
    r = 0.0037
    yel = kit.shared('pencil_yellow', lambda: kit.mat_simple('pencil_yellow', kit.hex_rgb('#e0a21a'), rough=0.3, coat=0.4))
    wood = kit.shared('pencil_wood', lambda: kit.mat_simple('pencil_wood', (0.72, 0.5, 0.3), rough=0.7))
    lead = kit.shared('pencil_lead', lambda: kit.mat_simple('pencil_lead', (0.03, 0.03, 0.035), rough=0.35, metallic=0.4))
    metal = kit.shared('pencil_ferrule', lambda: kit.mat_metal('pencil_ferrule', (0.75, 0.72, 0.6), 0.3))
    pink = kit.shared('pencil_eraser', lambda: kit.mat_simple('pencil_eraser', kit.hex_rgb('#c9756f'), rough=0.8))
    L0 = length
    parts = [
        kit.cyl('pencil_body', r, L0 - 0.04, (0, 0, 0.02), yel, seg=6, smooth=False),
        kit.cyl('pencil_cone', r, 0.014, (0, 0, L0 - 0.02), wood, seg=6, r2=0.0012, smooth=False),
        kit.cyl('pencil_tip', 0.0012, 0.006, (0, 0, L0 - 0.006), lead, seg=6, r2=0.0002, smooth=False),
        kit.cyl('pencil_ferrule', r * 1.05, 0.012, (0, 0, 0.008), metal, seg=12),
        kit.cyl('pencil_eraser', r * 0.95, 0.008, (0, 0, 0.0), pink, seg=12),
    ]
    inner = kit.group('pencil_inner', parts, loc=(-L0 / 2, 0, r), rot=(0, math.pi / 2, 0))
    return kit.group('pencil', [inner])


def glasses():
    """Reading glasses, open, standing on lens rims and arm tips; lenses in the XZ plane facing -Y, arms toward +Y."""
    wire = kit.shared('glasses_wire', lambda: kit.mat_metal('glasses_wire', (0.75, 0.6, 0.32), 0.25, 0.08))
    glass = kit.shared('glasses_lens', lambda: kit.mat_glass('glasses_lens', (0.97, 0.99, 1.0), rough=0.0, ior=1.5))
    tipm = kit.shared('glasses_tip', lambda: kit.mat_simple('glasses_tip', (0.12, 0.07, 0.04), rough=0.4))
    objs = []
    rx, rz, cz = 0.024, 0.019, 0.0205
    for sx in (-1, 1):
        cx = sx * 0.034
        pts = [(cx + rx * math.cos(2 * math.pi * i / 14), 0, cz + rz * math.sin(2 * math.pi * i / 14)) for i in range(14)]
        objs.append(kit.tube('glasses_rim', pts, 0.0013, wire, cyclic=True))
        lens = kit.cyl('glasses_lens', 1.0, 0.0018, (cx, 0.0009, cz), glass, rot=(math.pi / 2, 0, 0), seg=28, base=False)
        lens.scale = (rx, rz, 1.0)
        objs.append(lens)
        hx = sx * (0.034 + rx)
        objs.append(kit.tube('glasses_arm', [(hx, 0, cz + 0.006), (hx + sx * 0.004, 0.012, cz + 0.007), (hx + sx * 0.006, 0.07, cz + 0.006),
                                              (hx + sx * 0.005, 0.105, cz + 0.002)], 0.0011, wire))
        objs.append(kit.tube('glasses_eartip', [(hx + sx * 0.005, 0.105, cz + 0.002), (hx + sx * 0.004, 0.125, cz - 0.008),
                                                 (hx + sx * 0.003, 0.138, 0.0025)], 0.0022, tipm))
    objs.append(kit.tube('glasses_bridge', [(-0.034 + rx * 0.9, 0, cz + 0.008), (0, 0, cz + 0.014), (0.034 - rx * 0.9, 0, cz + 0.008)], 0.0013, wire))
    return kit.group('glasses', objs)


# ==========================================================================
# 11. Emma's box
# ==========================================================================

def _oriented(ob, origin, xdir, ydir):
    x = Vector(xdir).normalized()
    y = Vector(ydir).normalized()
    z = x.cross(y).normalized()
    M = Matrix((x, y, z)).transposed().to_4x4()
    M.translation = Vector(origin)
    ob.matrix_world = M
    return ob


def cardboard_box(w=0.45, d=0.35, h=0.32, label="EMMA - KEEP", posters=True, seed=7):
    """Open moving box, label on the -Y face, rolled posters standing in it. Origin floor centre."""
    rng = random.Random(seed)

    def _card():
        m = kit.mat_noisy('cardboard', (0.42, 0.29, 0.15), (0.5, 0.36, 0.2), scale=7, rough=0.85, rough_var=0.05,
                          bump=0.25, bump_scale=90, stretch=(1, 1, 40))
        return m
    card = kit.shared('cardboard', _card)
    tape = kit.shared('box_tape', lambda: kit.mat_simple('box_tape', (0.36, 0.22, 0.09), rough=0.2, coat=0.5))
    t = 0.005
    objs = []
    objs.append(kit.box('box_bottom', (w, d, t), (0, 0, t / 2 + 0.001), card))
    objs.append(kit.box('box_front', (w, t, h), (0, -d / 2 + t / 2, 0), card, base=True))
    objs.append(kit.box('box_back', (w, t, h), (0, d / 2 - t / 2, 0), card, base=True))
    objs.append(kit.box('box_left', (t, d - 2 * t, h), (-w / 2 + t / 2, 0, 0), card, base=True))
    objs.append(kit.box('box_right', (t, d - 2 * t, h), (w / 2 - t / 2, 0, 0), card, base=True))
    # flaps: (hinge origin, edge dir, outward dir, width, length, elevation)
    up = Vector((0, 0, 1))
    flaps = [((0, -d / 2, h), (1, 0, 0), (0, -1, 0), w, d / 2, math.radians(-62)),     # front flap hangs down outside? no: tipped out & down a little
             ((0, d / 2, h), (-1, 0, 0), (0, 1, 0), w, d / 2, math.radians(72)),
             ((-w / 2, 0, h), (0, -1, 0), (-1, 0, 0), d, d / 2, math.radians(28)),
             ((w / 2, 0, h), (0, 1, 0), (1, 0, 0), d, d / 2, math.radians(50))]
    for i, (org, edir, odir, fw, fl, el) in enumerate(flaps):
        if i == 0:
            el = math.radians(38)
        e = Vector(odir) * math.cos(el) + up * math.sin(el)
        fb = kit.box('box_flap', (fw - 0.004, fl, t), (0, 0, 0), card)
        for v in fb.data.vertices:
            v.co.y += fl / 2
        _oriented(fb, org, edir, e)
        objs.append(fb)
    # tape up the front from the bottom seam and across the bottom edge
    objs.append(kit.box('box_tape_v', (0.048, 0.0008, 0.075), (0, -d / 2 - 0.0004, 0.0375), tape))
    objs.append(kit.box('box_tape_side', (0.0008, 0.048, 0.075), (w / 2 + 0.0004, 0, 0.0375), tape))
    # the label, in marker
    if label:
        hgt = 0.058
        ob = stroke_text(label, hgt, MARKER(), thickness=hgt * 0.14, jitter=0.07, seed=seed)
        if ob['width'] > w * 0.86:
            sc = w * 0.86 / ob['width']
            bpy.data.objects.remove(ob, do_unlink=True)
            hgt *= sc
            ob = stroke_text(label, hgt, MARKER(), thickness=hgt * 0.14, jitter=0.07, seed=seed)
        ob.rotation_euler = (math.pi / 2, 0, 0)
        ob.location = (-ob['width'] / 2, -d / 2 - 0.0012, h * 0.5 - hgt / 2 + 0.02)
        objs.append(ob)
    if posters:
        specs = [((-0.11, 0.06), 0.028, 0.70, (0.72, 0.7, 0.64), kit.hex_rgb('#b33a2e'), (0.20, -0.16)),
                 ((0.02, 0.09), 0.024, 0.62, kit.hex_rgb('#7d6aa3'), kit.hex_rgb('#3c2f5c'), (0.12, 0.10)),
                 ((0.12, 0.03), 0.031, 0.66, (0.74, 0.73, 0.68), kit.hex_rgb('#2b6a8c'), (0.26, 0.20))]
        band = kit.shared('rubber_band', lambda: kit.mat_simple('rubber_band', kit.hex_rgb('#b0824a'), rough=0.6))
        for i, ((bx, by), r, ln, cout, cin, (tx, ty)) in enumerate(specs):
            mo = kit.shared('poster_out%d' % i, (lambda c=cout, i=i: kit.mat_noisy('poster_out%d' % i, c, tuple(v * 0.88 for v in c), scale=12, rough=0.55)))
            mi = kit.shared('poster_in%d' % i, (lambda c=cin, i=i: kit.mat_noisy('poster_in%d' % i, c, tuple(v * 0.6 for v in c), scale=25, rough=0.4)))
            parts = [kit.cyl('poster_roll', r, ln, (0, 0, 0), mo, seg=20, cap=False),
                     kit.cyl('poster_inner', r * 0.93, ln - 0.002, (0, 0, 0.001), mi, seg=20, cap=False),
                     kit.cyl('poster_core', r * 0.62, ln - 0.004, (0, 0, 0.002), mi, seg=16, cap=False),
                     kit.cyl('poster_plug', r * 0.93, 0.002, (0, 0, ln * 0.55), kit.shared('poster_dark', lambda: kit.mat_simple('poster_dark', (0.01, 0.01, 0.01), rough=1.0)), seg=16),
                     kit.cyl('poster_band', r * 1.03, 0.006, (0, 0, ln * 0.30), band, seg=20),
                     kit.cyl('poster_band', r * 1.03, 0.006, (0, 0, ln * 0.74), band, seg=20)]
            g = kit.group('poster', parts, loc=(bx, by, 0.012), rot=(tx, ty, 0))
            objs.append(g)
    root = kit.group('cardboard_box', objs)
    root['size'] = (w, d, h)
    return root


# ==========================================================================
# 9. his cardigan, left over the chair back
# ==========================================================================

def cardigan(width=0.42, seed=11):
    """Moss-green knitted cardigan folded over a chair's top rail. Fold line along X at z=0; long side hangs
    down +Y (0.45), short side down -Y (0.25). Origin: centre of the rail top."""
    knit = _knit('cardigan_knit', kit.hex_rgb('#8a8f4e'), rib=360)
    rib = _knit('cardigan_rib', kit.hex_rgb('#6f7440'), rib=200)
    leather = kit.shared('leather_button', lambda: kit.mat_noisy('leather_button', (0.2, 0.1, 0.04), (0.32, 0.18, 0.08), scale=60, rough=0.45, bump=0.3))
    front, back, r = 0.25, 0.45, 0.02
    f, total = _drape_fn(width, front, back, r=r, seed=seed, fold_amp=0.017, folds=2.2)
    objs = [_drape_mesh('cardigan_body', f, 0.0, total, nx=28, mat=knit, thick=0.007)]
    ub = front + math.pi * r      # u where the back side starts
    # button band down the back side, a little off centre, and the ribbed hem
    objs.append(_drape_mesh('cardigan_band', f, ub + 0.01, total + 0.004, fx0=0.52, fx1=0.61, nx=4, mat=rib, thick=0.004, lift=0.0075))
    objs.append(_drape_mesh('cardigan_hem', f, total - 0.05, total + 0.006, fx0=-0.005, fx1=1.005, nx=28, mat=rib, thick=0.004, lift=0.0072))
    objs.append(_drape_mesh('cardigan_hem_f', f, -0.004, 0.04, fx0=-0.005, fx1=1.005, nx=28, mat=rib, thick=0.004, lift=0.0072))
    for k in range(3):
        u = ub + 0.07 + k * 0.13
        p = f(0.565, u, 0.0125)
        objs.append(kit.cyl('cardigan_button', 0.0095, 0.004, (p[0], p[1], p[2]), leather, rot=(math.pi / 2, 0, 0), seg=14, base=False))
    # sleeves: hanging off both shoulders on the long side, one lower
    for sx, ln in ((-1, 0.56), (1, 0.40)):
        bm = bmesh.new()
        nv, nw = 22, 6
        grid = []
        for iv in range(nv + 1):
            v = iv / nv
            wdt = 0.105 - 0.02 * v
            cx = sx * (width / 2 - 0.035 + 0.05 * v + 0.012 * math.sin(v * 4))
            cy = r + 0.016 + 0.03 * math.sin(v * 2.6) * (0.4 + v)
            cz = -0.01 - ln * v
            row = []
            for iw in range(nw + 1):
                a = iw / nw - 0.5
                row.append(bm.verts.new((cx + a * wdt, cy + 0.012 * math.cos(a * math.pi) + 0.006 * math.sin(v * 9 + iw), cz)))
            grid.append(row)
        for iv in range(nv):
            for iw in range(nw):
                bm.faces.new((grid[iv][iw], grid[iv][iw + 1], grid[iv + 1][iw + 1], grid[iv + 1][iw]))
        sl = kit.mesh_obj('cardigan_sleeve', bm, knit, smooth=True)
        kit.add_solidify(sl, 0.014, offset=1.0)
        kit.add_subsurf(sl, 1)
        objs.append(sl)
        # cuff
        v = 1.0
        cx = sx * (width / 2 - 0.035 + 0.05 * v + 0.012 * math.sin(v * 4))
        cy = r + 0.016 + 0.03 * math.sin(v * 2.6) * (0.4 + v)
        cuff = kit.box('cardigan_cuff', (0.08, 0.02, 0.05), (cx, cy + 0.012, -0.01 - ln - 0.02), rib, bevel=0.006)
        objs.append(cuff)
    root = kit.group('cardigan', objs)
    root['back_drop'] = back
    root['front_drop'] = front
    return root


# ==========================================================================
# 12. small things
# ==========================================================================

def glow_star(r=0.022):
    """Glow-in-the-dark plastic star. Wall thing (flat in XY, facing +Z); origin centre."""
    def make():
        m = kit.mat_simple('glow_star', (0.72, 0.86, 0.5), rough=0.35, emission=(0.45, 1.0, 0.35), emission_strength=0.6)
        return m
    ob = kit.flat_poly('glow_star', _star_pts((0, 0), r, r * 0.45), kit.shared('glow_star', make), loc=(0, 0, 0.002))
    kit.add_solidify(ob, 0.002, offset=-1.0)
    return kit.group('glow_star_root', [ob])


def booties():
    """A pair of tiny knitted baby booties, ~7 cm. Origin floor centre; toes toward -Y."""
    wool = _knit('bootie_knit', (0.8, 0.78, 0.72), rib=900)
    trim = _knit('bootie_trim', kit.hex_rgb('#e8c85a'), rib=900)
    objs = []
    for i, (px, rz) in enumerate(((-0.026, 0.12), (0.03, -0.35))):
        parts = [kit.sphere('bootie_foot', 0.02, (0, -0.006, 0.0165), wool, seg=16, rings=10, scale=(1.0, 1.75, 0.82)),
                 kit.cyl('bootie_cuff', 0.0185, 0.03, (0, 0.012, 0.018), wool, seg=16, r2=0.02, cap=False),
                 kit.cyl('bootie_in', 0.0185, 0.002, (0, 0.012, 0.034), kit.shared('bootie_dark', lambda: kit.mat_simple('bootie_dark', (0.25, 0.24, 0.22), rough=1.0)), seg=16),
                 kit.cyl('bootie_trim', 0.0212, 0.009, (0, 0.012, 0.041), trim, seg=16, cap=False),
                 kit.cyl('bootie_trim_in', 0.0186, 0.009, (0, 0.012, 0.041), trim, seg=16, cap=False),
                 kit.sphere('bootie_pom', 0.006, (-0.005, -0.009, 0.04), trim, seg=8, rings=6),
                 kit.sphere('bootie_pom', 0.006, (0.006, -0.008, 0.037), trim, seg=8, rings=6)]
        g = kit.group('bootie', parts, loc=(px, 0.004 * i, 0), rot=(0, 0, rz))
        objs.append(g)
    return kit.group('booties', objs)
