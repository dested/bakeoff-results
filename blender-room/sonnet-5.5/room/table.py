"""The writing table: the lamp, the two drawings, the log that stops mid-word."""
import math
import random

import bpy
from mathutils import Matrix, Vector

from . import geo, hand, mats
from .layout import CAM, TABLE_C, TABLE_D, TABLE_W, TZ
from .render import light

R = math.radians
TAU = math.tau


# ---------------------------------------------------------------- furniture

def table():
    geo.set_collection('Table')
    top = mats.wood('oak_top', '#3a200e', '#6e4220', '#925c2e', 'X', rough=0.33, wear=0.3, coat=0.25)
    leg = mats.wood('oak_leg', '#2c180a', '#573319', '#764a24', 'Z', rough=0.38)
    cx, cy = TABLE_C
    for i in range(5):
        d = TABLE_D / 5
        geo.box('table_plank', (TABLE_W, d - 0.0015, 0.035),
                (cx, cy - TABLE_D / 2 + d * (i + 0.5), TZ - 0.0175), mat=top, bevel=0.003)
    for sy in (-1, 1):
        geo.box('apron', (TABLE_W - 0.16, 0.022, 0.11), (cx, cy + sy * (TABLE_D / 2 - 0.065), TZ - 0.09),
                mat=leg, bevel=0.004)
    for sx in (-1, 1):
        geo.box('apron_side', (0.022, TABLE_D - 0.14, 0.11), (cx + sx * (TABLE_W / 2 - 0.07), cy, TZ - 0.09),
                mat=leg, bevel=0.004)
        for sy in (-1, 1):
            prof = [(0.0, 0.0), (0.019, 0.0), (0.024, 0.05), (0.018, 0.08), (0.03, 0.3), (0.034, 0.52),
                    (0.026, 0.56), (0.036, 0.59), (0.028, 0.6), (0.038, 0.62), (0.038, TZ - 0.036), (0.0, TZ - 0.036)]
            geo.lathe('table_leg', prof, (cx + sx * (TABLE_W / 2 - 0.07), cy + sy * (TABLE_D / 2 - 0.07), 0), mat=leg)
    geo.box('drawer', (0.42, 0.018, 0.075), (cx + 0.2, cy - TABLE_D / 2 + 0.047, TZ - 0.09), mat=leg, bevel=0.005)
    geo.sphere('drawer_knob', 0.017, (cx + 0.2, cy - TABLE_D / 2 + 0.03, TZ - 0.09), mats.brass('brass'))


# ---------------------------------------------------------------- the lamp

def anglepoise():
    geo.set_collection('Lamp')
    enamel = mats.paint('lamp_enamel', '#1f4a3a', rough=0.22, chips=0.12, under='#8a8578', brush=0.15)
    inner = mats.basic('lamp_inner', '#8a7a5c', rough=0.55, emis='#ffb257', emis_strength=0.35)
    br = mats.brass('brass')
    steel = mats.basic('steel', '#8d8f92', rough=0.32, metal=1.0, mottle=0.3)
    base = Vector((-1.02, 0.25, TZ))
    elbow = Vector((-1.01, 0.23, TZ + 0.46))
    neck = Vector((-0.67, 0.12, TZ + 0.59))
    aim_at = Vector((-0.17, -0.04, TZ))

    geo.lathe('lamp_base', [(0.0, 0.0), (0.098, 0.0), (0.104, 0.008), (0.098, 0.022), (0.07, 0.034), (0.03, 0.042),
                            (0.024, 0.075), (0.0, 0.078)], base, mat=enamel)
    side = Vector((0, 1, 0))

    def arm(a, b):
        d = (b - a).normalized()
        n = d.cross(side).normalized()
        for s in (-1, 1):
            geo.tube('lamp_rod', [a + side * s * 0.017, b + side * s * 0.017], 0.0055, enamel)
        # spring, coiled along the lower third
        pts = []
        L = (b - a).length * 0.46
        u = n
        v = d.cross(u)
        for i in range(400):
            t = i / 399
            ang = t * TAU * 30
            pts.append(a + d * (0.03 + L * t) - n * 0.028 + (u * math.cos(ang) + v * math.sin(ang)) * 0.0075)
        geo.tube('lamp_spring', pts, 0.0013, steel, res=1)
        geo.tube('spring_link', [a + d * (0.03 + L) - n * 0.028, b - d * 0.02], 0.0016, steel)

    a0 = base + Vector((0, 0, 0.075))
    arm(a0, elbow)
    arm(elbow, neck)
    for p in (a0, elbow, neck):
        geo.cyl('lamp_joint', 0.017, 0.062, p, (R(90), 0, 0), br, bevel=0.003)
        geo.cyl('lamp_screw', 0.007, 0.078, p, (R(90), 0, 0), steel, bevel=0.001)

    aim = (aim_at - neck).normalized()
    head = geo.empty('lamp_head', neck + aim * 0.02)
    head.rotation_euler = geo.look_rot(aim, '-Z', 'Y')
    geo.lathe('shade_out', [(0.0, 0.03), (0.022, 0.028), (0.03, 0.012), (0.033, -0.025), (0.052, -0.055),
                            (0.078, -0.095), (0.098, -0.14), (0.101, -0.146), (0.097, -0.148)],
              mat=enamel, parent=head)
    geo.lathe('shade_in', [(0.096, -0.146), (0.093, -0.138), (0.074, -0.094), (0.048, -0.054), (0.029, -0.026),
                           (0.0, -0.02)], mat=inner, parent=head)
    geo.cyl('shade_cap', 0.019, 0.03, (0, 0, 0.038), mat=br, parent=head, bevel=0.004)
    geo.sphere('bulb', 0.029, (0, 0, -0.082), mats.emit('bulb', '#ffc877', 14.0), parent=head)
    geo.cyl('bulb_neck', 0.016, 0.045, (0, 0, -0.04), mat=br, parent=head)

    bpy.context.view_layer.update()
    bulb = neck + aim * 0.135
    geo.set_collection('Lights')
    light('lamp_main', 'POINT', 19.0, (1.0, 0.66, 0.34), bulb, size=0.022)
    # glow leaking from the vents and off the enamel
    light('lamp_leak', 'POINT', 11.5, (1.0, 0.62, 0.30), neck + Vector((0.05, -0.12, 0.16)), size=0.1)
    geo.set_collection('Lamp')

    flex = mats.fabric('flex', '#4b2b1a', weave=900, rough=0.7)
    geo.tube('lamp_flex', [base + Vector((-0.07, 0.04, 0.012)), (-1.12, 0.34, TZ + 0.006), (-1.13, 0.40, TZ - 0.05),
                           (-1.16, 0.44, TZ - 0.4), (-1.3, 0.5, 0.02), (-1.6, 0.9, 0.02), (-1.7, 1.5, 0.1)],
             0.0045, flex, smooth=10)
    return bulb, aim


def motes(bulb, aim):
    """Dust turning in the lamplight."""
    geo.set_collection('Lamp')
    m = mats.emit('mote', '#ffdcae', 0.45)
    rng = random.Random(5)
    u = aim.cross(Vector((0, 0, 1))).normalized()
    v = aim.cross(u)
    for _ in range(90):
        d = rng.uniform(0.06, 0.55)
        r = math.sqrt(rng.random()) * d * 0.85
        a = rng.uniform(0, TAU)
        p = bulb + aim * d + (u * math.cos(a) + v * math.sin(a)) * r
        if p.z < TZ + 0.02:
            continue
        geo.sphere('mote', rng.uniform(0.00035, 0.0009), p, m, sub=1)


# ---------------------------------------------------------------- paper things

def ink(name='ink_blue', color='#05071a'):
    return mats.basic(name, color, rough=0.7, spec=0.05, mottle=0.25, mottle_scale=260)


def crayon_lines(parent, name, lines, color, radius=0.0021, gaps=0.3, lift=0.0009):
    mat = mats.wax('crayon_%s_%d' % (color.lstrip('#'), int(gaps * 100)), color, gaps=gaps)
    geo.strokes(name, lines, radius, mat, loc=(0, 0, lift), parent=parent, flat=0.12)


def scribble(cx, cy, rx, ry, n, rng):
    """Back-and-forth colouring inside an ellipse."""
    pts = []
    for i in range(n):
        t = -1 + 2 * (i + 0.5) / n
        w = math.sqrt(max(0.0, 1 - t * t)) * rx
        y = cy + t * ry
        s = 1 if i % 2 else -1
        pts.append((cx - s * w + rng.uniform(-.003, .003), y + rng.uniform(-.002, .002), 0))
        pts.append((cx + s * w + rng.uniform(-.003, .003), y + rng.uniform(-.002, .002) + ry / n, 0))
    return [pts]


def comet_drawing(parent, head, tip, spread, rng, colors, n=13, unfinished=False, gaps=0.3):
    hx, hy = head
    tx, ty = tip
    lines = [[], []]
    for i in range(n):
        k = (i / (n - 1) - 0.5)
        ex = tx + rng.uniform(-.012, .012)
        ey = ty + k * spread + rng.uniform(-.005, .005)
        full = 1.0
        if unfinished and i > n * 0.55:
            full = 0.32 + rng.random() * 0.18
        line = []
        for s in range(9):
            t = s / 8 * full
            bend = math.sin(t * math.pi) * 0.012
            line.append((hx + (ex - hx) * t, hy + k * 0.014 + (ey - hy - k * 0.014) * t + bend +
                         rng.uniform(-.0015, .0015), 0))
        lines[i % 2].append(line)
    crayon_lines(parent, 'tail_a', lines[0], colors[0], gaps=gaps)
    crayon_lines(parent, 'tail_b', lines[1], colors[1], gaps=gaps)
    crayon_lines(parent, 'head', scribble(hx, hy, 0.02, 0.02, 9, rng), colors[2], radius=0.003, gaps=gaps * 0.6,
                 lift=0.0012)


def star_marks(parent, spots, color, size=0.008, gaps=0.3):
    lines = []
    for x, y in spots:
        for a in (0, 60, 120):
            dx, dy = math.cos(R(a)) * size, math.sin(R(a)) * size
            lines.append([(x - dx, y - dy, 0), (x + dx, y + dy, 0)])
    crayon_lines(parent, 'stars', lines, color, radius=0.0015, gaps=gaps)


def stick(x, y, h, rng, skirt=False, hat=False, cane=False, arm_up=True):
    """A child's person: feet at (x, y), total height h."""
    def j():
        return rng.uniform(-0.0015, 0.0015)

    lines = []
    head_r = h * 0.14
    neck = y + h - head_r * 2
    hip = y + h * 0.3
    lines.append([(x + head_r * math.cos(TAU * i / 12) + j(), neck + head_r + head_r * math.sin(TAU * i / 12) + j(), 0)
                  for i in range(13)])
    lines.append([(x, neck, 0), (x + j(), hip, 0)])
    lines.append([(x - h * 0.14, y, 0), (x + j(), hip, 0), (x + h * 0.14, y, 0)])
    mid = neck - h * 0.1
    lines.append([(x - h * 0.2, mid - h * 0.12, 0), (x, mid, 0),
                  (x + h * 0.22, mid + (h * 0.22 if arm_up else -h * 0.12), 0)])
    if skirt:
        lines.append([(x, mid - h * 0.03, 0), (x - h * 0.17, hip - h * 0.06, 0), (x + h * 0.17, hip - h * 0.06, 0),
                      (x, mid - h * 0.03, 0)])
    if hat:
        top = y + h
        lines.append([(x - head_r * 1.5, top - 0.001, 0), (x + head_r * 1.5, top, 0)])
        lines.append([(x - head_r * .8, top, 0), (x - head_r * .8, top + head_r * 1.3, 0),
                      (x + head_r * .8, top + head_r * 1.3, 0), (x + head_r * .8, top, 0)])
    if cane:
        hx = x - h * 0.2
        lines.append([(hx - 0.001, y, 0), (hx, mid - h * 0.12, 0), (hx + h * 0.05, mid - h * 0.06, 0)])
    return lines


def child_text(parent, body, height, x, y, color, seed, jitter=0.5, radius=0.0019, gaps=0.15):
    crayon_lines(parent, 'childtext', hand.write(body, height, x, y, 0, jitter=jitter, centre=True, seed=seed),
                 color, radius=radius, gaps=gaps, lift=0.0012)


def lean(name, pos, width, height, tilt, yaw):
    """An empty whose local XY plane stands on its lower edge at pos, leaning back by tilt."""
    base = geo.empty(name + '_foot', pos, (0, 0, yaw))
    pivot = geo.empty(name, (0, 0, 0), (R(90 - tilt), 0, 0), parent=base)
    return geo.empty(name + '_face', (0, height / 2, 0), parent=pivot)


def drawing_1910():
    """Winnie's, aged six. Her father wrote on it."""
    geo.set_collection('Drawing1910')
    W_, H_ = 0.43, 0.315
    f = lean('old_drawing', (-0.098, 0.045, TZ + 0.004), W_, H_, 17, R(-3))
    pm = mats.paper('old_paper', '#e6cf98', age=0.95, edge=0.75)
    rng = random.Random(1910)
    geo.sheet('old_sheet', W_, H_, pm, parent=f, thick=0.0008,
              zf=lambda u, v: 0.010 * max(0, abs(u) - 0.82) * max(0, v - 0.6) * 6 - 0.0005 * abs(math.sin(u * 4)))

    child_text(f, 'BY WINNIE AGE 6', 0.026, 0.004, 0.109, '#1f3f7a', 6, jitter=0.55, gaps=0.2)
    comet_drawing(f, (-0.125, 0.038), (0.165, 0.072), 0.075, rng, ('#c8641e', '#d9a21f', '#b8431a'), gaps=0.33)
    star_marks(f, [(-0.17, 0.085), (0.02, 0.008), (0.175, 0.005), (-0.06, 0.082), (0.11, 0.025)], '#24508f')
    crayon_lines(f, 'spire', [[(0.085, -0.052, 0), (0.087, -0.012, 0), (0.105, 0.018, 0), (0.122, -0.012, 0),
                               (0.122, -0.052, 0)], [(0.122, -0.026, 0), (0.175, -0.024, 0), (0.176, -0.052, 0)],
                              [(-0.19, -0.054, 0), (-0.09, -0.049, 0), (0.0, -0.056, 0), (0.09, -0.051, 0),
                               (0.19, -0.054, 0)]], '#4a3018', gaps=0.3)
    crayon_lines(f, 'papa', stick(-0.115, -0.052, 0.074, rng, hat=True), '#2a2320', radius=0.0015, gaps=0.2)
    crayon_lines(f, 'winnie', stick(-0.058, -0.052, 0.05, rng, skirt=True), '#8d241c', radius=0.0015, gaps=0.2)

    child_text(f, 'PAPA', 0.012, -0.135, -0.068, '#2a2320', 40, radius=0.0012)
    child_text(f, 'ME', 0.012, -0.058, -0.068, '#8d241c', 41, radius=0.0012)
    blk = ink('iron_gall', '#2a1508')
    note, _ = hand.cursive('Look for it again in 1986, my Winnie.', 0.0112, 0.0, -0.1045, slant=0.4, shake=0.05,
                           seed=5, width=0.405, centre=True)
    geo.strokes('papa_note', note, 0.00105, blk, loc=(0, 0, 0.0016), parent=f, flat=0.25)
    sign, _ = hand.cursive('Papa \u00b7 19th May 1910', 0.0095, -0.052, -0.138, slant=0.4, shake=0.05, seed=8, width=0.19)
    geo.strokes('papa_sign', sign, 0.0009, blk, loc=(0, 0, 0.0016), parent=f, flat=0.25)
    # a brass rest to hold it up
    br = mats.brass('brass')
    geo.box('rest', (0.30, 0.009, 0.012), (0, -H_ / 2 - 0.001, 0.006), mat=br, bevel=0.003, parent=f)
    for sx in (-1, 1):
        geo.tube('rest_curl', [(sx * 0.15, -H_ / 2 - 0.002, 0.004), (sx * 0.163, -H_ / 2 + 0.002, 0.009),
                               (sx * 0.160, -H_ / 2 + 0.022, 0.012), (sx * 0.150, -H_ / 2 + 0.020, 0.010)], 0.0035, br, smooth=8, parent=f)


def drawing_1986():
    """Sam's, aged six. Not finished: the yellow is lying where it was dropped."""
    geo.set_collection('Drawing1986')
    W_, H_ = 0.335, 0.25
    base = geo.empty('sam_drawing', (0.095, -0.245, TZ + 0.040), (R(15), 0, R(-9)))
    pm = mats.paper('new_paper', '#f4f1e8', age=0.0)
    rng = random.Random(1986)
    geo.sheet('new_sheet', W_, H_, pm, parent=base, thick=0.0006)
    child_text(base, 'BY SAM AGE 6', 0.022, 0.0, 0.089, '#c2261f', 23, jitter=0.6)
    comet_drawing(base, (-0.085, 0.024), (0.14, 0.042), 0.056, rng, ('#f08a12', '#f6c519', '#f2b510'),
                  unfinished=True, gaps=0.14)
    star_marks(base, [(-0.135, 0.07), (-0.02, 0.0), (0.06, -0.008), (0.135, 0.003)], '#2458c0', gaps=0.14)
    crayon_lines(base, 'barn', [[(0.045, -0.085, 0), (0.046, -0.045, 0), (0.092, -0.014, 0), (0.138, -0.045, 0),
                                 (0.139, -0.085, 0), (0.045, -0.085, 0)], [(0.046, -0.045, 0), (0.138, -0.045, 0)],
                                [(0.08, -0.085, 0), (0.081, -0.062, 0), (0.101, -0.062, 0), (0.101, -0.085, 0)]],
                 '#9c3a1c', gaps=0.1)
    crayon_lines(base, 'gran', stick(-0.095, -0.088, 0.082, rng, skirt=True, cane=True), '#5a2a86', gaps=0.1,
                 radius=0.0018)
    crayon_lines(base, 'sam', stick(-0.033, -0.088, 0.055, rng), '#12794a', gaps=0.1, radius=0.0018)
    child_text(base, 'GRAN', 0.015, -0.095, -0.113, '#5a2a86', 4, radius=0.0014)
    child_text(base, 'ME', 0.015, -0.026, -0.113, '#12794a', 9, radius=0.0014)

    # the yellow, dropped where the tail stops
    crayon((0.098, 0.017, 0.0072), -17, '#f2bd12', parent=base)

    # the picture book it is leaning on
    cover = mats.basic('book_navy', '#1c2a52', rough=0.55, mottle=0.3, bump=0.3)
    bk = geo.empty('sam_book', (0.105, -0.155, TZ), (0, 0, R(-9)))
    geo.box('cover_b', (0.27, 0.17, 0.005), (0, 0, 0.0025), mat=cover, bevel=0.0015, parent=bk)
    geo.box('pages', (0.255, 0.158, 0.032), (0, -0.002, 0.021), mat=mats.paper('page_edge', '#e2d6b8', grain=0.6), parent=bk)
    geo.box('cover_t', (0.27, 0.17, 0.005), (0, 0, 0.0395), mat=cover, bevel=0.0015, parent=bk)
    geo.box('spine', (0.27, 0.006, 0.042), (0, -0.084, 0.021), mat=cover, bevel=0.002, parent=bk)
    geo.text('spine_title', 'MY FIRST BOOK OF STARS', 0.017, mats.basic('gilt', '#d8b25a', rough=0.3, metal=0.9),
             'book', (0, -0.0875, 0.021), (R(90), 0, 0), parent=bk, width=0.235)


def crayon(pos, ang, color, ln=0.082, used=True, parent=None):
        e = geo.empty('crayon', pos, (0, 0, R(ang)), parent=parent)
        wax = mats.basic('cr_' + color, color, rough=0.4, sss=0.0, mottle=0.12)
        wrap = mats.paper('wrap_' + color, color, grain=0.3)
        geo.cyl('stick', 0.0062, ln, (0, 0, 0), (0, R(90), 0), wax, segments=20, parent=e, bevel=0.001)
        geo.cyl('wrap', 0.0066, ln * 0.62, (-0.006, 0, 0), (0, R(90), 0), wrap, segments=20, parent=e)
        for k in (-0.031, 0.019):
            geo.cyl('band', 0.00672, 0.003, (k, 0, 0), (0, R(90), 0),
                    mats.basic('black_print', '#14110f', rough=0.6), segments=20, parent=e)
        geo.cyl('point', 0.0058, 0.015, (ln / 2 + 0.0072, 0, 0), (0, R(90), 0), wax, segments=20,
                r2=0.0018 if used else 0.0006, parent=e)


def crayons():
    geo.set_collection('Crayons')
    crayon((0.262, -0.20, TZ + 0.0068), 74, '#e2771a', 0.07)
    crayon((-0.10, -0.355, TZ + 0.0068), 12, '#2458c0', 0.075)
    crayon((-0.04, -0.385, TZ + 0.0068), -22, '#12794a', 0.06)
    crayon((0.05, -0.40, TZ + 0.0068), 5, '#5a2a86', 0.085)

def logbook():
    """Sixty years of observing. The last line breaks off."""
    geo.set_collection('Logbook')
    slope_wood = mats.wood('slope', '#2b1008', '#4e2110', '#6b311a', 'X', rough=0.28, coat=0.35)
    tilt = R(17)
    W_, D_ = 0.56, 0.36
    foot = geo.empty('writing_slope', (-0.548, -0.34, TZ), (0, 0, R(4)))
    # wedge
    h = D_ * math.sin(tilt)
    d = D_ * math.cos(tilt)
    pr = geo.prism('wedge', [(0, 0), (d, 0), (d, h), (0, 0.022)], W_, slope_wood, bevel=0.004, parent=foot)
    pr.matrix_basis = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    ang = math.atan2(h - 0.022, d)
    face = geo.empty('slope_face', (0, d / 2, (h + 0.022) / 2 + 0.001), (ang, 0, 0), parent=foot)
    geo.box('lip', (W_, 0.016, 0.02), (0, -D_ / 2 + 0.004, 0.006), mat=slope_wood, bevel=0.004, parent=face)

    leather = mats.basic('leather', '#4a1512', rough=0.42, mottle=0.35, mottle_scale=55, bump=0.7, bump_scale=240)
    geo.box('cover', (0.525, 0.33, 0.009), (0, 0.012, 0.0055), mat=leather, bevel=0.003, parent=face)
    pm = mats.paper('log_paper', '#a3936c', age=0.3, edge=0.18)
    PW, PH = 0.245, 0.312

    def page(side):
        def zf(u, v):
            s = (u * side + 1) / 2  # 0 at the spine, 1 at the fore-edge
            return 0.011 * (1 - min(1.0, s / 0.16)) ** 2 * -1 + 0.011 * min(1.0, s / 0.05) * (1 - 0.3 * s) - 0.004
        geo.sheet('page', PW, PH, pm, (side * PW / 2 + side * 0.001, 0.012, 0.0165), parent=face, zf=zf, nx=40, ny=8)
        for k in range(4):
            geo.box('leaf', (PW - 0.004 - k * 0.001, PH - 0.003, 0.0012),
                    (side * (PW / 2 + 0.002 + k * 0.0007), 0.012, 0.0105 + k * 0.0016), mat=pm, parent=face)

    page(-1)
    page(1)

    def zpage(x):
        s = abs(x) / PW
        return 0.0165 - 0.004 + 0.011 * min(1.0, s / 0.05) * (1 - 0.3 * s) - 0.011 * (1 - min(1.0, s / 0.16)) ** 2 + 0.0006

    blue = ink()
    rule = mats.basic('rule', '#8fa4bd', rough=0.8)
    red = mats.basic('rule_red', '#a4453a', rough=0.8)
    rules = []
    for side in (-1, 1):
        for i in range(9):
            y = 0.012 + PH / 2 - 0.048 - i * 0.0296
            rules.append([(side * x, y - 0.0115, zpage(x) - 0.0004) for x in
                          [0.012 + (PW - 0.022) * k / 14 for k in range(15)]])
    geo.strokes('rules', rules, 0.00028, rule, parent=face)
    geo.strokes('margin', [[(x, 0.012 - PH / 2 + 0.012, zpage(x) - 0.0003), (x, 0.012 + PH / 2 - 0.02, zpage(x) - 0.0003)]
                           for x in (-0.214, 0.032)], 0.0004, red, parent=face)

    def line(side, row, body, xh=0.0092, x=None, w=0.212, shake=0.13, weight=0.1):
        y = 0.012 + PH / 2 - 0.048 - row * 0.0296 - 0.0085
        x = x if x is not None else (-0.230 if side < 0 else 0.018)
        lines, wd = hand.cursive(body, xh, x, y, slant=0.24, shake=shake, seed=int(row * 10) + side + 40, width=w)
        lines = [[(px, py, zpage(px) + 0.0005) for px, py, _ in ln] for ln in lines]
        geo.strokes('log_line', lines, xh * weight, blue, parent=face)
        return x, y, wd

    line(-1, 0, 'Thurs. 13th.  Cloud.')
    line(-1, 1, 'Fri. 14th.  Cloud till one,')
    line(-1, 2, "then there, in Papa's glasses,")
    line(-1, 3, 'low over the Downs.  Faint.')
    line(-1, 5, 'Tomorrow, then.')
    line(-1, 6, 'Wake Sam at four.')
    line(1, 0, 'Sat. 15th March, 1986', 0.0098)
    line(1, 1, '3.45   Hard frost.  Clear!')
    line(1, 2, '4.10   Sam up.  Cocoa.')
    line(1, 3, '4.28   Barn in the way.')
    line(1, 4.05, '4.36   THERE.', 0.012, weight=0.11)
    line(1, 5.15, 'Oh Papa,', 0.0152, x=0.030, w=0.19, shake=0.2, weight=0.08)
    x0, y0, wd = line(1, 6.6, 'it came ba', 0.0162, x=0.032, w=0.17, shake=0.27, weight=0.078)
    endx, y = x0 + wd - 0.008, y0 + 0.004
    trail = [(endx - 0.002, y), (endx + 0.006, y - 0.003), (endx + 0.011, y - 0.012), (endx + 0.013, y - 0.026)]
    geo.strokes('pen_skid', [geo.catmull([(x, yy, zpage(x) + 0.0008) for x, yy in trail], 6)], 0.00075, blue,
                parent=face)
    tipx, tipy = endx + 0.013, y - 0.026
    geo.sphere('blot', 0.0068, (tipx, tipy, zpage(tipx) + 0.0004), blue, scale=(1.2, 0.9, 0.08),
               parent=face, noise_amp=0.0024, noise_scale=420)
    geo.tube('ribbon_mark', [(0.001, 0.17, 0.02), (0.003, 0.05, 0.017), (0.006, -0.13, 0.018), (0.02, -0.19, 0.012),
                             (0.025, -0.21, -0.01)], 0.0024, mats.fabric('marker', '#8c1f2a', weave=900), smooth=8,
             parent=face)

    # fountain pen dropped across the page
    pen = geo.empty('pen', (tipx + 0.042, tipy - 0.0225, zpage(min(tipx + 0.04, PW)) + 0.009), (0, 0, R(-28)), parent=face)
    black = mats.basic('pen_black', '#0c0b10', rough=0.12, coat=0.5)
    br = mats.brass('gold', '#d4ac5a', rough=0.18, tarnish=0.2)
    geo.cyl('barrel', 0.0066, 0.075, (0.028, 0, 0), (0, R(90), 0), black, parent=pen, bevel=0.002)
    geo.cyl('grip', 0.0052, 0.022, (-0.02, 0, 0), (0, R(90), 0), black, parent=pen, bevel=0.001)
    geo.cyl('ring', 0.0069, 0.004, (-0.009, 0, 0), (0, R(90), 0), br, parent=pen)
    geo.cyl('nib', 0.0004, 0.017, (-0.0395, 0, 0), (0, R(90), 0), br, parent=pen, r2=0.0046)
    cap = geo.empty('pen_cap', (-0.062, -0.118, zpage(0.06) + 0.008), (0, 0, R(-23)), parent=face)
    geo.cyl('cap_body', 0.0076, 0.058, (0, 0, 0), (0, R(90), 0), black, parent=cap, bevel=0.002)
    geo.tube('clip', [(-0.022, 0, 0.0082), (0.014, 0, 0.0092), (0.022, 0, 0.0075)], 0.0013, br, parent=cap)


# ---------------------------------------------------------------- the rest of the table

def binocular_case():
    """Open and empty. They went with them."""
    geo.set_collection('Binoculars')
    leather_books = (('#1d3a2c', 0.25, 0.18, 0.045, 0.0, 5), ('#57361a', 0.23, 0.17, 0.038, 0.045, -4))
    for color, bw, bd, bh, bz, turn in leather_books:
        cov = mats.basic('cov_' + color, color, rough=0.55, mottle=0.4, mottle_scale=40, bump=0.6, bump_scale=260)
        bk = geo.empty('under_book', (-0.74, 0.155, TZ + bz), (0, 0, R(turn + 14)))
        geo.box('cover_b', (bw, bd, 0.005), (0, 0, 0.0025), mat=cov, bevel=0.0015, parent=bk)
        geo.box('pages', (bw - 0.012, bd - 0.01, bh - 0.009), (0.004, -0.001, bh / 2), mat=mats.paper('page_edge', '#e2d6b8', grain=0.6), parent=bk)
        geo.box('cover_t', (bw, bd, 0.005), (0, 0, bh - 0.0025), mat=cov, bevel=0.0015, parent=bk)
        geo.box('spine', (0.007, bd, bh), (-bw / 2 + 0.002, 0, bh / 2), mat=cov, bevel=0.002, parent=bk)
    base = geo.empty('binocular_case', (-0.74, 0.14, TZ + 0.083), (0, 0, R(20)))
    hide = mats.basic('case_leather', '#5a2c10', rough=0.38, mottle=0.35, mottle_scale=60, bump=0.8, bump_scale=260)
    velvet = mats.fabric('velvet', '#8d1426', weave=1500, rough=0.9, sheen=1.0, bump=0.2)
    br = mats.brass('brass')
    w, d, h = 0.215, 0.165, 0.06

    def tray(parent, height, lining_z):
        geo.box('case_floor', (w, d, 0.008), (0, 0, 0.004), mat=hide, bevel=0.003, parent=parent)
        for sy in (-1, 1):
            geo.box('case_side', (w, 0.011, height), (0, sy * (d / 2 - 0.0055), height / 2), mat=hide, bevel=0.004, parent=parent)
        for sx in (-1, 1):
            geo.box('case_end', (0.011, d - 0.004, height), (sx * (w / 2 - 0.0055), 0, height / 2), mat=hide, bevel=0.004, parent=parent)
        geo.box('lining', (w - 0.022, d - 0.022, 0.004), (0, 0, lining_z), mat=velvet, parent=parent)

    tray(base, h, h * 0.45)
    # the two hollows the barrels sit in, and the bridge between
    hollow = mats.basic('hollow', '#240308', rough=0.95, spec=0.05)
    for sx in (-1, 1):
        geo.cyl('hollow', 0.043, 0.003, (sx * 0.048, -0.004, h * 0.45 + 0.003), mat=hollow, parent=base, segments=48)
        ring = [(sx * 0.048 + 0.045 * math.cos(TAU * i / 40), -0.004 + 0.045 * math.sin(TAU * i / 40), h * 0.45 + 0.006) for i in range(40)]
        geo.tube('hollow_lip', ring, 0.0045, velvet, closed=True, parent=base)
    geo.box('hollow_bridge', (0.03, 0.03, 0.003), (0, -0.004, h * 0.45 + 0.003), mat=hollow, parent=base)
    lid = geo.empty('case_lid', (0, d / 2 + 0.004, h), (R(102), 0, 0), parent=base)
    inner = geo.empty('lid_inner', (0, d / 2, 0), parent=lid)
    geo.box('lid_back', (w, d, 0.012), (0, 0, -0.008), mat=hide, bevel=0.004, parent=inner)
    geo.box('lid_lining', (w - 0.02, d - 0.02, 0.003), (0, 0, 0.0), mat=velvet, parent=inner)
    geo.text('maker', 'ROSS  \u00b7  LONDON\n1909', 0.017, br, 'serifb', (0, 0.008, 0.003), parent=inner, line=1.2)
    geo.tube('strap', [(-w / 2, 0.02, 0.04), (-w / 2 - 0.05, 0.0, 0.006), (-w / 2 - 0.06, -0.09, 0.005),
                       (-w / 2 - 0.01, -0.13, 0.005), (0.02, -0.12, 0.005)], 0.0055, hide, smooth=10, parent=base)
    geo.box('clasp', (0.026, 0.006, 0.022), (0, -d / 2 - 0.001, h - 0.012), mat=br, bevel=0.002, parent=base)


def glasses():
    geo.set_collection('Spectacles')
    e = geo.empty('spectacles', (-0.165, -0.265, TZ + 0.006), (0, 0, R(68)))
    fr = mats.brass('gold', '#d4ac5a', rough=0.18, tarnish=0.2)
    lens = mats.glass('lens', '#ffffff', rough=0.01, ior=1.3, smudge=0.06)
    for s in (-1, 1):
        cx = s * 0.033
        ring = [(cx + 0.027 * math.cos(TAU * i / 40), 0.021 * math.sin(TAU * i / 40), 0.019 + 0.012 * math.sin(TAU * i / 40))
                for i in range(40)]
        geo.tube('rim', ring, 0.0014, fr, closed=True, parent=e)
        geo.sphere('lens', 0.0265, (cx, 0, 0.019), lens, scale=(1, 0.79, 0.045), rot=(R(29), 0, 0), parent=e)
        geo.tube('temple', [(s * 0.06, 0.001, 0.02), (s * 0.068, 0.04, 0.012), (s * 0.055, 0.11, 0.001),
                            (s * 0.035, 0.135, -0.002)], 0.0013, fr, smooth=8, parent=e)
    geo.tube('bridge', [(-0.007, 0.008, 0.024), (0, 0.015, 0.03), (0.007, 0.008, 0.024)], 0.0013, fr, smooth=8, parent=e)
    geo.tube('cord', [(-0.035, 0.135, -0.002), (-0.09, 0.1, -0.003), (-0.11, -0.01, -0.003), (-0.04, -0.07, -0.003),
                      (0.05, -0.05, -0.003), (0.09, 0.04, -0.003), (0.035, 0.135, -0.002)], 0.0011,
             mats.basic('cord', '#1a1210', rough=0.6), smooth=12, parent=e)


def alarm_clock(pos=(-0.46, 0.25, TZ)):
    geo.set_collection('Clock')
    e = geo.empty('alarm_clock', pos, (0, 0, R(24)))
    body = mats.paint('clock_red', '#8e1f1a', rough=0.18, chips=0.1, under='#b9b4a6', brush=0.1)
    br = mats.brass('brass')
    face = mats.paper('dial', '#efe8d4', age=0.2)
    k = mats.basic('newsink', '#191714', rough=0.8)
    r, cz = 0.066, 0.085
    geo.cyl('case', r, 0.048, (0, 0, cz), (R(90), 0, 0), body, parent=e, bevel=0.008)
    geo.cyl('dial', r - 0.009, 0.002, (0, -0.025, cz), (R(90), 0, 0), face, parent=e)
    ring = [((r - 0.006) * math.cos(TAU * i / 48), -0.026, cz + (r - 0.006) * math.sin(TAU * i / 48)) for i in range(48)]
    geo.tube('bezel', ring, 0.0042, br, closed=True, parent=e)
    for h in range(1, 13):
        a = R(h * 30)
        geo.text('num', str(h), 0.0135, k, 'book', (math.sin(a) * 0.043, -0.0268, cz + math.cos(a) * 0.043),
                 (R(90), 0, 0), parent=e)

    def hand_(angle, ln, wd, y):
        a = R(angle)
        d = Vector((math.sin(a), 0, math.cos(a)))
        geo.tube('hand', [Vector((0, y, cz)) - d * 0.008, Vector((0, y, cz)) + d * ln], wd, k, parent=e,
                 radii=[1.0, 0.45])

    hand_((4 + 37 / 60) * 30, 0.028, 0.0026, -0.0285)
    hand_(37 * 6, 0.046, 0.0019, -0.0305)
    geo.tube('alarm_hand', [(0, -0.028, cz), (math.sin(R(120)) * 0.02, -0.028, cz + math.cos(R(120)) * 0.02)], 0.0008,
             br, parent=e)
    geo.sphere('pin', 0.004, (0, -0.031, cz), br, parent=e)
    geo.sphere('glass', r - 0.008, (0, -0.0265, cz), mats.pane('clock_glass', tint='#ffffff', gloss=0.02, grime=0.03),
               scale=(1, 0.14, 1), parent=e)
    for s in (-1, 1):
        a = R(s * 34)
        c = Vector((math.sin(a) * (r + 0.02), 0, cz + math.cos(a) * (r + 0.02)))
        geo.lathe('bell', [(0.0, 0.02), (0.016, 0.017), (0.026, 0.008), (0.03, -0.004), (0.027, -0.004), (0.0, 0.012)],
                  c, (0, a, 0), br, parent=e)
        geo.tube('bell_post', [(math.sin(a) * r * 0.95, 0, cz + math.cos(a) * r * 0.95), c], 0.003, br, parent=e)
        geo.tube('foot', [(s * 0.042, 0, cz - 0.048), (s * 0.056, -0.004, 0.004)], 0.005, br, parent=e)
    geo.tube('hammer', [(0, 0, cz + r), (0, 0, cz + r + 0.028)], 0.0022, br, parent=e)
    geo.sphere('hammer_head', 0.006, (0, 0, cz + r + 0.03), br, parent=e)
    geo.tube('handle', [(-0.028, 0.012, cz + r - 0.004), (-0.02, 0.012, cz + r + 0.044), (0.02, 0.012, cz + r + 0.044),
                        (0.028, 0.012, cz + r - 0.004)], 0.003, br, smooth=8, parent=e)


def teacup():
    geo.set_collection('Teacup')
    china = mats.glaze('china', '#e9e4d8', rough=0.08, speckle=0.05)
    band = mats.glaze('china_band', '#2c5570', rough=0.08, speckle=0.0)
    p = Vector((-0.905, -0.235, TZ))
    geo.lathe('saucer', [(0.0, 0.004), (0.036, 0.004), (0.05, 0.008), (0.074, 0.017), (0.077, 0.02), (0.074, 0.021),
                         (0.048, 0.013), (0.0, 0.011)], p, mat=china)
    geo.lathe('cup', [(0.0, 0.015), (0.025, 0.015), (0.028, 0.019), (0.043, 0.042), (0.049, 0.075), (0.0495, 0.079),
                      (0.0465, 0.0795), (0.045, 0.075), (0.039, 0.045), (0.024, 0.024), (0.0, 0.022)], p, mat=china)
    for z, r in ((0.069, 0.04855), (0.0735, 0.0491)):
        geo.tube('cup_band', [p + Vector((r * math.cos(TAU * i / 64), r * math.sin(TAU * i / 64), z)) for i in range(64)],
                 0.0008, band, closed=True)
    geo.tube('cup_handle', [p + Vector(v) for v in ((-0.047, 0, 0.07), (-0.068, 0, 0.068), (-0.071, 0, 0.048),
                                                    (-0.056, 0, 0.033), (-0.038, 0, 0.034))], 0.0046, china, smooth=8)
    geo.cyl('tea', 0.042, 0.002, p + Vector((0, 0, 0.056)), mat=mats.basic('tea', '#4a1e08', rough=0.05, coat=0.5))
    steel = mats.basic('spoon', '#c8c6bf', rough=0.2, metal=1.0, mottle=0.2)
    geo.sphere('spoon_bowl', 0.014, p + Vector((0.035, -0.045, 0.017)), steel, scale=(0.75, 1.2, 0.25), rot=(0, 0, R(48)))
    geo.tube('spoon_stem', [p + Vector(v) for v in ((0.044, -0.037, 0.018), (0.066, -0.015, 0.022), (0.082, 0.012, 0.025))],
             0.0026, steel, radii=[0.8, 1.0, 1.7], smooth=6)


def steam(p, height, width, seeds):
    for k, (dx, dy, s) in enumerate(seeds):
        verts, faces, uvs = [], [], []
        n = 40
        to_cam = (CAM - p)
        side = Vector((-to_cam.y, to_cam.x, 0)).normalized()
        for i in range(n + 1):
            v = i / n
            c = p + Vector((dx + 0.026 * math.sin(v * 8 + s) * v, dy + 0.012 * math.cos(v * 5 + s) * v, v * height))
            w = width * (0.35 + 0.9 * v)
            for j, u in enumerate((0.0, 1.0)):
                verts.append(c + side * (u - 0.5) * w)
                uvs.append((u, v))
        for i in range(n):
            a = i * 2
            faces.append((a, a + 1, a + 3, a + 2))
        ob = geo.mesh('steam', verts, faces, mats.vapour('steam_wisp', 0.6), uvs=uvs)
        ob.visible_shadow = False
        ob.visible_diffuse = False


def cocoa():
    geo.set_collection('Cocoa')
    p = Vector((0.262, -0.075, TZ))
    y = mats.glaze('mug_yellow', '#d4901a', rough=0.14, speckle=0.6)
    inside = mats.glaze('mug_cream', '#e9e0c8', rough=0.1, speckle=0.2)
    geo.lathe('mug', [(0.0, 0.0), (0.038, 0.0), (0.043, 0.005), (0.044, 0.1), (0.0425, 0.103), (0.04, 0.101)], p, mat=y)
    geo.lathe('mug_in', [(0.04, 0.101), (0.039, 0.02), (0.035, 0.012), (0.0, 0.011)], p, mat=inside)
    geo.tube('mug_handle', [p + Vector(v) for v in ((0.042, 0, 0.082), (0.067, 0, 0.078), (0.07, 0, 0.048),
                                                    (0.06, 0, 0.028), (0.042, 0, 0.025))], 0.0065, y, smooth=8)
    geo.cyl('cocoa', 0.0392, 0.002, p + Vector((0, 0, 0.088)), mat=mats.basic('cocoa', '#5a2c14', rough=0.25, mottle=0.5,
                                                                              mottle_scale=80))
    mm = mats.basic('mallow', '#f3e6da', rough=0.7, sss=0.6, bump=0.2)
    for dx, dy, rz, tx in ((-0.012, -0.012, 0.3, 0.3), (0.014, 0.004, 1.2, -0.25), (-0.004, 0.018, 2.1, 0.15)):
        geo.cyl('marshmallow', 0.011, 0.016, p + Vector((dx, dy, 0.0945)), (tx, 0.2, rz), mm, bevel=0.0045)
    a = -1.75
    for i, ch in enumerate('SAM'):
        t = a + i * 0.33
        geo.text('mug_name', ch, 0.025, mats.glaze('mug_blue', '#163a78', speckle=0), 'sansb',
                 p + Vector((0.0448 * math.cos(t), 0.0448 * math.sin(t), 0.073)), (R(90), 0, t + R(90)))
    steam(p + Vector((0, 0, 0.101)), 0.17, 0.017, [(0.002, 0.0, 0.3), (0.016, 0.004, 2.4), (-0.015, -0.003, 4.4)])


def birthday_card():
    geo.set_collection('Card')
    e = geo.empty('birthday_card', (0.245, 0.185, TZ), (0, 0, R(-19)))
    pm = mats.paper('card_white', '#f1ead8', grain=0.4)
    w, h = 0.13, 0.18
    front = geo.empty('card_front', (0, 0, 0), (R(90 - 9), 0, R(-13)), parent=e)
    geo.sheet('front', w, h, pm, (0, h / 2, 0), parent=front, thick=0.0008, nx=4, ny=4)
    back = geo.empty('card_back', (0.012, 0.062, 0), (R(90 + 8), 0, R(-13)), parent=e)
    geo.sheet('back', w, h, pm, (0, h / 2, 0), parent=back, thick=0.0008, nx=4, ny=4)
    red = mats.basic('card_red', '#b22a20', rough=0.4)
    blue = mats.basic('card_blue', '#1f3f86', rough=0.4)
    geo.text('card_age', '82', 0.098, red, 'century', (0, 0.106, 0.0012), parent=front)
    geo.text('card_top', 'HAPPY BIRTHDAY', 0.0145, blue, 'sansb', (0, 0.164, 0.0012), parent=front, width=0.116)
    geo.text('card_gran', 'GRAN!', 0.031, blue, 'sansb', (0, 0.040, 0.0012), parent=front)
    child = mats.wax('cr_card', '#12794a', gaps=0.1)
    geo.strokes('card_love', hand.write('LOVE SAM XX', 0.0105, 0, 0.008, 0, centre=True, seed=31), 0.001, child,
                loc=(0, 0, 0.0012), parent=front, flat=0.2)


def biscuit_tin():
    """Where the 1910 drawing has lived for seventy-six years."""
    geo.set_collection('Keepsakes')
    tin = mats.paint('tin_blue', '#1d3566', rough=0.25, chips=0.4, under='#8d8578', brush=0.05)
    gold = mats.brass('tin_gold', '#c7a150', rough=0.3, tarnish=0.5)
    inside = mats.basic('tin_inside', '#9a9488', rough=0.35, metal=1.0, mottle=0.5, mottle_scale=20)
    e = geo.empty('biscuit_tin', (-0.245, 0.21, TZ), (0, 0, R(9)))
    w, d, h = 0.23, 0.15, 0.085
    geo.box('tin_floor', (w, d, 0.004), (0, 0, 0.002), mat=inside, parent=e)
    for sy in (-1, 1):
        geo.box('tin_wall', (w, 0.004, h), (0, sy * d / 2, h / 2), mat=tin, bevel=0.0015, parent=e)
        geo.box('tin_trim', (w + 0.004, 0.006, 0.008), (0, sy * d / 2, h - 0.01), mat=gold, bevel=0.002, parent=e)
    for sx in (-1, 1):
        geo.box('tin_end', (0.004, d, h), (sx * w / 2, 0, h / 2), mat=tin, bevel=0.0015, parent=e)
    # papers still inside: letters tied for decades
    lp = mats.paper('letter', '#d9c393', age=0.8, edge=0.6)
    for i in range(4):
        geo.box('letter', (0.17 - i * 0.008, 0.11, 0.004), (random.uniform(-.008, .008), 0.0, 0.03 + i * 0.006),
                (random.uniform(-.06, .06), 0.02, random.uniform(-.12, .12)), lp, parent=e)
    lid = geo.empty('tin_lid', (-0.40, 0.165, TZ + 0.008), (R(2), 0, R(36)))
    geo.box('lid_top', (w + 0.012, d + 0.012, 0.012), (0, 0, 0), mat=tin, bevel=0.004, parent=lid)
    ring = [(0.08 * math.cos(TAU * i / 48), 0.05 * math.sin(TAU * i / 48), 0.0068) for i in range(48)]
    geo.tube('lid_oval', ring, 0.0022, gold, closed=True, parent=lid)
    geo.text('lid_text', 'Assorted\nBiscuits', 0.027, gold, 'script', (0, 0, 0.0068), parent=lid, line=0.9)
    satin = mats.fabric('satin', '#a42a32', weave=1400, rough=0.35, sheen=0.3, bump=0.25)

    def ribbon(pts):
        line = geo.catmull(pts, 12)
        verts, faces = [], []
        for i, p in enumerate(line):
            d_ = (line[min(i + 1, len(line) - 1)] - line[max(i - 1, 0)]).normalized()
            s = d_.cross(Vector((0, 0, 1))).normalized() * 0.0065
            tw = math.sin(i * 0.11) * 0.8
            s = s * math.cos(tw) + Vector((0, 0, 0.0065 * abs(math.sin(tw))))
            verts += [p - s + Vector((0, 0, 0.0015)), p + s + Vector((0, 0, 0.0015))]
        for i in range(len(line) - 1):
            a = i * 2
            faces.append((a, a + 1, a + 3, a + 2))
        geo.mesh('ribbon', verts, faces, satin, smooth=True)

    ribbon([(-0.39, 0.02, TZ + 0.004), (-0.33, 0.07, TZ + 0.004), (-0.39, 0.11, TZ + 0.004), (-0.33, 0.12, TZ + 0.006),
            (-0.35, 0.045, TZ + 0.007), (-0.29, 0.08, TZ + 0.004)])


def planisphere():
    geo.set_collection('Planisphere')
    e = geo.empty('planisphere', (-1.085, 0.085, TZ + 0.006), (R(0), 0, R(-10)))
    card = mats.paper('plani_card', '#cdbb8e', age=0.35)
    navy = mats.basic('plani_sky', '#101c44', rough=0.5)
    white = mats.basic('plani_star', '#ecebe0', rough=0.6)
    k = mats.basic('newsink', '#191714', rough=0.8)
    geo.cyl('plani_disc', 0.112, 0.004, (0, 0, 0), mat=card, parent=e, segments=72)
    geo.cyl('plani_window', 0.087, 0.001, (0, -0.006, 0.0027), mat=navy, parent=e, segments=72)
    rng = random.Random(17)
    pts = []
    for _ in range(120):
        r = math.sqrt(rng.random()) * 0.082
        a = rng.uniform(0, TAU)
        p = (r * math.cos(a), r * math.sin(a) - 0.006, 0.0036)
        pts.append(p)
        geo.sphere('pstar', rng.uniform(0.0007, 0.002), p, white, scale=(1, 1, 0.3), parent=e, sub=1)
    lines = []
    for s in range(6):
        a = rng.choice(pts)
        chain = [a]
        for _ in range(3):
            near = sorted(pts, key=lambda q: math.dist(q, chain[-1]))[1:5]
            chain.append(rng.choice(near))
        lines.append(chain)
    geo.strokes('constellations', lines, 0.00035, white, parent=e)
    for i in range(72):
        a = TAU * i / 72
        r0 = 0.096 if i % 6 else 0.092
        geo.strokes('tick', [[(r0 * math.cos(a), r0 * math.sin(a), 0.0025), (0.108 * math.cos(a), 0.108 * math.sin(a), 0.0025)]],
                    0.00038, k, parent=e)
    geo.sphere('rivet', 0.006, (0, 0, 0.004), mats.brass('brass'), scale=(1, 1, 0.5), parent=e)


def magnifier():
    geo.set_collection('Magnifier')
    e = geo.empty('magnifier', (-0.91, -0.085, TZ + 0.008), (0, 0, R(-108)))
    br = mats.brass('brass')
    ring = [(0.042 * math.cos(TAU * i / 48), 0.042 * math.sin(TAU * i / 48), 0) for i in range(48)]
    geo.tube('mag_ring', ring, 0.0055, br, closed=True, parent=e)
    geo.sphere('mag_lens', 0.041, (0, 0, 0), mats.glass('mag_glass', ior=1.4), scale=(1, 1, 0.13), parent=e)
    geo.cyl('mag_ferrule', 0.008, 0.022, (0.056, 0, 0), (0, R(90), 0), br, parent=e)
    geo.lathe('mag_handle', [(0.0, 0), (0.007, 0), (0.0095, 0.02), (0.0085, 0.06), (0.011, 0.078), (0.0, 0.084)],
              (0.065, 0, 0), (0, R(90), 0), mats.wood('handle', '#1c0b05', '#3a170a', '#52240f', 'Z', rough=0.2), parent=e)


def odds():
    geo.set_collection('Odds')
    br = mats.brass('brass')
    # ink bottle, stopper off
    p = Vector((-0.405, 0.115, TZ))
    geo.box('ink_bottle', (0.056, 0.056, 0.05), p + Vector((0, 0, 0.025)), (0, 0, R(20)),
            mats.glass('ink_glass', '#c8d6e4', rough=0.03, smudge=0.15), bevel=0.012, segments=3)
    geo.box('ink_fill', (0.047, 0.047, 0.03), p + Vector((0, 0, 0.018)), (0, 0, R(20)), ink('ink_deep', '#070a20'),
            bevel=0.008)
    geo.cyl('ink_neck', 0.018, 0.016, p + Vector((0, 0, 0.057)), mat=mats.glass('ink_glass', '#c8d6e4'), caps=False)
    geo.box('ink_label', (0.036, 0.001, 0.026), p + Vector((0.0098, -0.0268, 0.026)), (0, 0, R(20)),
            mats.paper('label', '#d9cba6', age=0.5))
    geo.text('ink_word', 'INK', 0.013, mats.basic('newsink', '#191714', rough=0.8), 'serifb',
             p + Vector((0.0101, -0.0277, 0.026)), (R(90), 0, R(20)))
    geo.cyl('ink_cap', 0.02, 0.018, (-0.34, 0.085, TZ + 0.009), mat=mats.basic('bakelite', '#0d0a09', rough=0.25), bevel=0.003)

    # weekly pill box: Saturday not yet taken
    e = geo.empty('pillbox', (-0.175, -0.335, TZ), (0, 0, R(12)))
    pl = mats.basic('pill_plastic', '#c9d3d0', rough=0.3, coat=0.3, mottle=0.1)
    lid = mats.basic('pill_lid', '#5d83a0', rough=0.25, coat=0.3)
    k = mats.basic('newsink', '#191714', rough=0.8)
    for i, ch in enumerate('SMTWTFS'):
        x = (i - 3) * 0.028
        geo.box('pill_cell', (0.026, 0.034, 0.016), (x, 0, 0.008), mat=pl, bevel=0.002, parent=e)
        geo.box('pill_cap', (0.025, 0.032, 0.004), (x, 0, 0.018), mat=lid, bevel=0.0012, parent=e)
        geo.text('day', ch, 0.015, k, 'sansb', (x, 0, 0.0206), parent=e)

    # biscuits, one with a bite out of it
    plate = mats.glaze('plate_green', '#5d7d68', rough=0.1, speckle=0.5)
    pc = Vector((-0.02, 0.265, TZ))
    geo.lathe('plate', [(0.0, 0.004), (0.05, 0.004), (0.075, 0.015), (0.078, 0.018), (0.074, 0.019), (0.05, 0.01),
                        (0.0, 0.009)], pc, mat=plate)
    bis = mats.basic('biscuit', '#b7782f', rough=0.85, mottle=0.35, mottle_scale=90, bump=1.0, bump_scale=300)
    for i, (dx, dy, bite) in enumerate(((-0.022, 0.0, False), (0.024, -0.008, True))):
        outline = []
        for k_ in range(40):
            a = TAU * k_ / 40
            r = 0.031 + 0.0016 * math.cos(a * 14)
            x, y = r * math.cos(a), r * math.sin(a)
            if bite and (x - 0.03) ** 2 + (y + 0.012) ** 2 < 0.018 ** 2:
                v = Vector((x - 0.03, y + 0.012))
                v = v.normalized() * (0.018 + 0.0022 * math.sin(k_ * 3.1))
                x, y = 0.03 + v.x, -0.012 + v.y
            outline.append((x, y))
        geo.prism('biscuit', outline, 0.008, bis, pc + Vector((dx, dy, 0.017 + i * 0.004)), (0.04, 0.07 * i, i), bevel=0.0018)
    for _ in range(60):
        x, y = random.uniform(0.02, 0.2), random.uniform(-0.12, -0.02)
        geo.sphere('crumb', random.uniform(0.0008, 0.0022), (x, y, TZ + 0.001), bis, sub=1, noise_amp=0.0006, noise_scale=900)

    # pencil and its shavings
    e = geo.empty('pencil', (-0.30, -0.405, TZ + 0.0042), (0, 0, R(7)))
    yw = mats.basic('pencil_green', '#1f5a46', rough=0.3, coat=0.3)
    woodm = mats.basic('pencil_wood', '#c89358', rough=0.7, mottle=0.2, mottle_scale=300)
    geo.cyl('pencil_body', 0.0042, 0.125, (0, 0, 0), (0, R(90), 0), yw, segments=6, parent=e)
    geo.cyl('pencil_cone', 0.0042, 0.014, (0.0695, 0, 0), (0, R(90), 0), woodm, segments=6, r2=0.0012, parent=e)
    geo.cyl('pencil_lead', 0.0012, 0.005, (0.0785, 0, 0), (0, R(90), 0), mats.basic('lead', '#2a2a2e', rough=0.35, metal=0.7),
            segments=8, r2=0.0001, parent=e)


def build():
    table()
    bulb, aim = anglepoise()
    motes(bulb, aim)
    drawing_1910()
    drawing_1986()
    crayons()
    logbook()
    binocular_case()
    glasses()
    alarm_clock()
    teacup()
    cocoa()
    birthday_card()
    biscuit_tin()
    planisphere()
    magnifier()
    odds()
