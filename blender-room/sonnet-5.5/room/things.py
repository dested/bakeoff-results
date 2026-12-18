"""Wall, shelves and floor: sixty years behind her, and what got left in the rush."""
import math
import random

import bpy
from mathutils import Matrix, Vector

from . import geo, hand, mats
from .layout import BACK, TZ
from .render import light

R = math.radians
TAU = math.tau


def ink():
    return mats.basic('newsink', '#191714', rough=0.8)


def disc(rx, ry, n=28, cx=0.0, cy=0.0):
    return [(cx + rx * math.cos(TAU * i / n), cy + ry * math.sin(TAU * i / n)) for i in range(n)]


# ---------------------------------------------------------------- bookshelf

SHELF_X0, SHELF_X1 = -1.93, -1.13
SHELVES = (0.98, 1.36, 1.73)


def bookshelf():
    geo.set_collection('Bookshelf')
    w = mats.wood('shelf_oak', '#2c1609', '#543016', '#744622', 'X', rough=0.42, dust=0.55)
    wv = mats.wood('shelf_oak_v', '#2c1609', '#543016', '#744622', 'Z', rough=0.42)
    cx = (SHELF_X0 + SHELF_X1) / 2
    wd = SHELF_X1 - SHELF_X0
    yc = BACK - 0.19
    for x in (SHELF_X0, SHELF_X1):
        geo.box('shelf_side', (0.028, 0.30, 2.06), (x, yc, 1.03), mat=wv, bevel=0.004)
    for z in (0.56,) + SHELVES + (2.05,):
        geo.box('shelf_board', (wd + 0.03, 0.31, 0.028), (cx, yc, z - 0.014), mat=w, bevel=0.004)
    geo.box('shelf_back', (wd, 0.012, 2.0), (cx, BACK - 0.045, 1.05), mat=wv)
    logbooks()
    top_shelf()
    lower_shelf()


def book(x, y, z, w, h, d, color, label=None, sub=None, lean=0.0, gilt=True):
    cover = mats.basic('cov_' + color, color, rough=0.55, mottle=0.4, mottle_scale=40, bump=0.6, bump_scale=260)
    e = geo.empty('book', (x, y, z), (0, R(lean), 0))
    geo.box('boards', (w, d, h), (0, 0, h / 2), mat=cover, bevel=0.006, segments=3, parent=e)
    geo.box('pages', (w - 0.01, 0.004, h - 0.012), (0, d / 2 + 0.001, h / 2), mat=mats.paper('page_edge', '#e2d6b8', grain=0.6), parent=e)
    g = mats.brass('spine_gilt', '#e0bd68', rough=0.35, tarnish=0.25)
    if gilt:
        for zz in (0.022, h - 0.022):
            geo.box('band', (w * 0.94, 0.002, 0.005), (0, -d / 2 - 0.0005, zz), mat=g, parent=e)
    if label:
        pm = mats.paper('spine_label', '#e6d8b0', age=0.55)
        geo.box('tag', (w * 0.86, 0.0015, 0.086 if sub else 0.06), (0, -d / 2 - 0.001, h * 0.66), mat=pm, parent=e)
        geo.text('tag_t', label, min(0.031, w * 0.56), ink(), 'serifb', (0, -d / 2 - 0.0024, h * 0.66 + (0.017 if sub else 0)),
                 (R(90), 0, 0), parent=e)
        if sub:
            geo.text('tag_s', sub, min(0.031, w * 0.56), ink(), 'serifb', (0, -d / 2 - 0.0024, h * 0.66 - 0.021),
                     (R(90), 0, 0), parent=e)
    return e


def logbooks():
    """One for every few years since she was fifteen."""
    rng = random.Random(1924)
    years = ['1919', '1924', '1929', '1934', '1939', '1946', '1952', '1958', '1964', '1970', '1976', '1981']
    colors = ['#4a1a14', '#1d3a2c', '#1c2744', '#57361a', '#3d1620', '#222a2c']
    x = SHELF_X0 + 0.045
    z = SHELVES[1]
    for i, yr in enumerate(years):
        w = rng.uniform(0.051, 0.063)
        h = rng.uniform(0.27, 0.315)
        lean = 0.0
        if i == len(years) - 1:
            lean = -9
            x += 0.028
        book(x + w / 2, BACK - 0.2, z, w, h, 0.21, colors[i % len(colors)], yr[:2], yr[2:], lean=lean)
        x += w + 0.002


def top_shelf():
    z = SHELVES[2]
    br = mats.brass('brass')
    # celestial globe
    c = Vector((SHELF_X1 - 0.15, BACK - 0.2, z + 0.155))
    sky = mats.basic('globe_sky', '#16285a', rough=0.25, coat=0.4, mottle=0.4, mottle_scale=14)
    geo.sphere('globe', 0.095, c, sky, sub=4)
    rng = random.Random(2)
    star = mats.basic('globe_star', '#e8d9a0', rough=0.3, metal=0.6)
    for _ in range(130):
        v = Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 1))).normalized()
        geo.sphere('gstar', rng.uniform(0.0012, 0.0035), c + v * 0.095, star, sub=1)
    ring = [c + Vector((0.106 * math.sin(a), 0, 0.106 * math.cos(a))) for a in [TAU * i / 48 for i in range(48)]]
    geo.tube('meridian', ring, 0.0042, br, closed=True)
    geo.lathe('globe_stand', [(0.0, 0.0), (0.065, 0.0), (0.068, 0.008), (0.02, 0.022), (0.012, 0.045), (0.0, 0.05)],
              (c.x, c.y, z), mat=br)

    # daffodils in a jam jar (it is March)
    p = Vector((SHELF_X0 + 0.45, BACK - 0.22, z))
    geo.lathe('jar', [(0.0, 0.002), (0.044, 0.002), (0.048, 0.012), (0.048, 0.095), (0.038, 0.108), (0.038, 0.128),
                      (0.042, 0.130), (0.035, 0.128), (0.035, 0.11), (0.045, 0.095), (0.045, 0.014), (0.0, 0.01)],
              p, mat=mats.glass('jar_glass', '#e6f2ee', rough=0.02, smudge=0.1))
    geo.cyl('jar_water', 0.044, 0.055, p + Vector((0, 0, 0.042)), mat=mats.glass('water', '#e8f4ea', rough=0.0, ior=1.33, smudge=0))
    stem = mats.basic('stem', '#3f7a2c', rough=0.55, mottle=0.3)
    petal = mats.basic('petal', '#f4c91c', rough=0.55, sss=0.3)
    cup = mats.basic('trumpet', '#e8900c', rough=0.55, sss=0.3)
    rng = random.Random(4)
    for i in range(7):
        a = TAU * i / 7 + rng.uniform(-.3, .3)
        top = p + Vector((math.cos(a) * rng.uniform(.03, .1), math.sin(a) * 0.035 - 0.02, rng.uniform(0.2, 0.285)))
        geo.tube('stem', [p + Vector((-math.cos(a) * 0.02, 0, 0.012)), p + Vector((math.cos(a) * 0.02, 0, 0.13)), top],
                 0.0028, stem, smooth=8, res=1)
        face = Vector((math.cos(a) * 0.5, -1, rng.uniform(-0.2, 0.3))).normalized()
        e = geo.empty('bloom', top, geo.look_rot(face, 'Z', 'Y'))
        for k in range(6):
            t = TAU * k / 6
            geo.sphere('petal', 0.02, (math.cos(t) * 0.022, math.sin(t) * 0.022, 0), petal, scale=(1.25, 0.6, 0.12),
                       rot=(0, 0, t), parent=e, sub=2)
        geo.cyl('trumpet', 0.009, 0.022, (0, 0, 0.012), mat=cup, r2=0.0135, parent=e, caps=False)
    for i in range(4):
        a = rng.uniform(-1, 1)
        geo.tube('leaf', [p + Vector((0, 0, 0.02)), p + Vector((a * 0.04, -0.01, 0.17)), p + Vector((a * 0.11, -0.02, 0.22 + 0.03 * i))],
                 0.006, stem, smooth=8, radii=[1, 0.9, 0.2], res=1)

    # the old reference books, lying flat under dust
    zz = z
    for i, (title, color, w, h) in enumerate((('STAR ATLAS', '#1d3a2c', 0.25, 0.046), ('THE HEAVENS', '#4a1a14', 0.23, 0.038),
                                              ('OF COMETS', '#57361a', 0.19, 0.032))):
        cx = SHELF_X0 + 0.17 + (i % 2) * 0.012
        cover = mats.wood('cloth_' + color, color, color, color, 'X', rough=0.6, dust=0.7, coat=0.0, pore=0.2)
        geo.box('flat_book', (w, 0.19, h), (cx, BACK - 0.2, zz + h / 2), mat=cover, bevel=0.005)
        geo.text('flat_title', title, 0.024, mats.brass('spine_gilt'), 'book', (cx, BACK - 0.2965, zz + h / 2), (R(90), 0, 0))
        zz += h


def lower_shelf():
    z = SHELVES[0]
    br = mats.brass('brass')
    # the wireless, left on low for the shipping forecast
    wm = mats.wood('radio_wood', '#2b0f07', '#541f0e', '#773318', 'X', rough=0.2, coat=0.5)
    cx, cy = SHELF_X0 + 0.22, BACK - 0.2
    w, h = 0.30, 0.19
    geo.box('radio', (w, 0.17, h), (cx, cy, z + h / 2 + 0.008), mat=wm, bevel=0.03, segments=4)
    front = cy - 0.087
    cloth = mats.fabric('grille', '#8a744a', weave=700, rough=0.85)
    geo.box('grille', (0.15, 0.004, 0.125), (cx - 0.055, front, z + 0.11), mat=cloth)
    for i in range(6):
        geo.box('slat', (0.155, 0.008, 0.006), (cx - 0.055, front - 0.003, z + 0.06 + i * 0.02), mat=wm, bevel=0.002)
    geo.box('dial_glass', (0.098, 0.003, 0.05), (cx + 0.085, front, z + 0.135), mat=mats.emit('dial_glow', '#ffab3d', 2.6))
    for i in range(9):
        geo.box('dial_mark', (0.0012, 0.001, 0.016 if i % 2 else 0.024), (cx + 0.047 + i * 0.0095, front - 0.002, z + 0.14), mat=ink())
    geo.box('dial_needle', (0.0022, 0.001, 0.044), (cx + 0.072, front - 0.003, z + 0.135), mat=mats.basic('needle', '#8a120c'))
    for dx in (0.062, 0.11):
        geo.cyl('knob', 0.017, 0.022, (cx + dx, front - 0.009, z + 0.066), (R(90), 0, 0), br, bevel=0.004)
    light('radio_spill', 'POINT', 0.5, (1.0, 0.55, 0.18), (cx + 0.085, front - 0.06, z + 0.14), size=0.03)
    geo.set_collection('Bookshelf')

    # orrery
    c = Vector((SHELF_X1 - 0.19, BACK - 0.2, z))
    geo.lathe('orrery_base', [(0.0, 0.0), (0.075, 0.0), (0.08, 0.012), (0.06, 0.024), (0.016, 0.034), (0.008, 0.15), (0.0, 0.152)],
              c, mat=br)
    top = c + Vector((0, 0, 0.175))
    geo.sphere('sun', 0.028, top, mats.brass('sun_gold', '#f0c050', rough=0.2, tarnish=0.1), sub=3)
    for i, (rad, col, size, ang) in enumerate(((0.055, '#9a6a4a', 0.008, 0.6), (0.085, '#c9b27a', 0.011, 2.5),
                                               (0.115, '#2f6ca8', 0.012, 4.2), (0.15, '#a8452a', 0.01, 5.5))):
        zz = c.z + 0.13 - i * 0.022
        end = Vector((c.x + math.cos(ang) * rad, c.y + math.sin(ang) * rad * 0.8, zz))
        geo.tube('orrery_arm', [(c.x, c.y, zz), end, end + Vector((0, 0, top.z - zz))], 0.0022, br)
        geo.sphere('planet', size, end + Vector((0, 0, top.z - zz)), mats.basic('planet_' + col, col, rough=0.35, mottle=0.4, mottle_scale=90))


# ---------------------------------------------------------------- on the wall

def frame(name, cx, cz, w, h, t, mat, tilt=0.0, depth=0.028):
    e = geo.empty(name, (cx, BACK - 0.02, cz), (0, R(tilt), 0))
    for sx in (-1, 1):
        geo.box('f_side', (t, depth, h), (sx * (w - t) / 2, 0, 0), mat=mat, bevel=0.007, parent=e)
    for sz in (-1, 1):
        geo.box('f_rail', (w - t * 1.6, depth * 0.96, t), (0, 0, sz * (h - t) / 2), mat=mat, bevel=0.007, parent=e)
    return e


def papa_picture():
    """A silhouette cut in 1910: a man, a child on his shoulders, pointing."""
    geo.set_collection('Picture')
    wm = mats.wood('frame_wood', '#1e0c05', '#3c190a', '#5a2a12', 'Z', rough=0.22, coat=0.4)
    e = frame('papa_frame', -0.79, 1.56, 0.42, 0.52, 0.042, wm, tilt=-1.4)
    gilt = mats.brass('tin_gold', '#c7a150')
    for sx in (-1, 1):
        geo.box('slip', (0.007, 0.012, 0.436), (sx * 0.166, -0.008, 0), mat=gilt, parent=e)
    for sz in (-1, 1):
        geo.box('slip', (0.34, 0.012, 0.007), (0, -0.008, sz * 0.216), mat=gilt, parent=e)
    art = geo.empty('art', (0, -0.006, 0), (R(90), 0, 0), parent=e)
    geo.sheet('mount', 0.34, 0.44, mats.paper('mount', '#e8d9ae', age=0.55), parent=art, nx=4, ny=4)
    blk = mats.basic('silhouette', '#0d0907', rough=0.7)
    cream = mats.paper('mount', '#e8d9ae', age=0.55)

    def cut(pts, z=0.0012, mat=blk):
        geo.prism('cut', pts, 0.001, mat, (0, 0, z), parent=art)

    def limb(pts, r, z=0.0022, mat=blk):
        geo.tube('limb', [(x, y, z) for x, y in pts], r, mat, parent=art)

    cut([(-0.168, -0.14), (-0.1, -0.125), (-0.02, -0.132), (0.07, -0.12), (0.168, -0.135), (0.168, -0.16), (-0.168, -0.16)])
    # both seen side on, facing the comet. Papa: legs, long coat, head with nose and flat cap
    limb([(-0.034, -0.133), (-0.022, -0.133), (-0.014, -0.085), (-0.008, -0.055)], 0.0085, 0.0014)
    limb([(0.03, -0.131), (0.018, -0.131), (0.008, -0.085), (0.0, -0.055)], 0.0085, 0.0014)
    cut([(-0.03, -0.078), (0.028, -0.078), (0.016, -0.03), (0.02, 0.004), (0.008, 0.022), (-0.012, 0.024), (-0.028, 0.008),
         (-0.022, -0.03)], 0.0016)
    # Winnie astride his far shoulder: dress, round head well above his, one pigtail
    cut([(-0.062, 0.02), (-0.014, 0.022), (-0.024, 0.096), (-0.046, 0.096)], 0.0018)
    cut(disc(0.022, 0.022, cx=-0.032, cy=0.121), 0.0024)
    cut([(-0.013, 0.127), (-0.003, 0.119), (-0.013, 0.113)], 0.0026)
    limb([(-0.05, 0.127), (-0.068, 0.113), (-0.074, 0.09)], 0.0062, 0.0026)
    limb([(-0.032, 0.084), (0.004, 0.096), (0.046, 0.134), (0.064, 0.152)], 0.0056, 0.0028)
    cut(disc(0.008, 0.008, cx=0.067, cy=0.156), 0.003)
    # his head in front of her, parted from her dress by a thread of light
    cut(disc(0.0235, 0.0245, cx=0.0, cy=0.051), 0.0028, cream)
    cut(disc(0.021, 0.022, cx=0.0, cy=0.051), 0.003)
    cut([(0.017, 0.058), (0.032, 0.048), (0.017, 0.042)], 0.0031)
    cut([(-0.023, 0.061), (-0.017, 0.078), (0.005, 0.082), (0.021, 0.072), (0.039, 0.066), (0.017, 0.062)], 0.0032)
    # her leg over his shoulder and down his chest
    leg = [(-0.034, 0.024), (0.0, 0.016), (0.024, 0.004), (0.03, -0.036)]
    limb(leg, 0.0085, 0.0026, cream)
    limb(leg, 0.0074, 0.0038)
    cut([(0.022, -0.042), (0.046, -0.042), (0.044, -0.032), (0.03, -0.028)], 0.0048)
    # his hand holding her ankle
    arm = [(-0.01, -0.002), (0.006, -0.042), (0.03, -0.028)]
    limb(arm, 0.0064, 0.0028, cream)
    limb(arm, 0.0056, 0.0044)
    # the thing they are looking at
    geo.strokes('pic_comet', [[(0.11, 0.185, 0.0016), (0.04 - i * 0.006, 0.19 - i * 0.018, 0.0016)] for i in range(5)], 0.0012,
                blk, parent=art, flat=0.3)
    geo.sphere('pic_head', 0.009, (0.112, 0.186, 0.0014), blk, parent=art, scale=(1, 1, 0.1))
    label, _ = hand.cursive('Papa and me, 1910', 0.0137, 0.0, -0.2, slant=0.3, shake=0.1, seed=12, width=0.29, centre=True)
    geo.strokes('pic_label', label, 0.00128, mats.basic('iron_gall', '#2a1508', rough=0.45), loc=(0, 0, 0.0016), parent=art, flat=0.25)
    geo.cyl('nail', 0.006, 0.02, (0, 0.012, 0.29), (R(90), 0, 0), mats.basic('nailiron', '#171311', rough=0.55, metal=0.8), parent=e)
    geo.tube('wire', [(-0.1, 0.008, 0.255), (0, 0.012, 0.296), (0.1, 0.008, 0.255)], 0.0012,
             mats.basic('nailiron', '#171311'), parent=e)


def calendar():
    geo.set_collection('Calendar')
    e = geo.empty('calendar', (-0.30, BACK - 0.012, 1.56), (R(90), R(1.0), 0))
    W_, H_ = 0.40, 0.50
    geo.sheet('cal_paper', W_, H_, mats.paper('cal_white', '#e9e2cc', age=0.1), parent=e, nx=4, ny=4)
    k = ink()
    red = mats.wax('cr_redpen', '#c4150f', gaps=0.0)
    z = 0.0014
    # a little engraved night sky at the head of the month
    geo.box('cal_pic', (0.36, 0.13, 0.001), (0, 0.16, 0.0006), mat=mats.basic('cal_navy', '#1b2a52', rough=0.6), parent=e)
    rng = random.Random(31)
    white = mats.basic('plani_star', '#ecebe0', rough=0.6)
    for _ in range(45):
        geo.sphere('cstar', rng.uniform(0.001, 0.0027), (rng.uniform(-.17, .17), 0.16 + rng.uniform(-.055, .055), 0.0014), white,
                   scale=(1, 1, 0.3), parent=e, sub=1)
    geo.strokes('cal_hill', [[(x * 0.012, 0.108 + 0.012 * math.sin(x * 0.45) + d, 0.0016) for x in range(-14, 15)] for d in
                             (0.0, -0.004, -0.008)], 0.0024, k, parent=e, flat=0.2)
    geo.text('month', 'MARCH', 0.052, mats.basic('card_red', '#b22a20', rough=0.4), 'century', (-0.065, 0.062, z), parent=e)
    geo.text('year', '1986', 0.052, k, 'century', (0.102, 0.062, z), parent=e)
    cw, rh = 0.052, 0.0425
    x0, y0 = -0.156, 0.020
    for i, d in enumerate('SMTWTFS'):
        geo.text('dow', d, 0.023, k, 'sansb', (x0 + i * cw, y0, z), parent=e, bold=0.0002)
    for day in range(1, 32):
        idx = day - 1 + 6  # 1 March 1986 was a Saturday
        col, row = idx % 7, idx // 7
        x, y = x0 + col * cw, y0 - 0.038 - row * rh
        geo.text('day', str(day), 0.028, k, 'sans', (x, y, z), parent=e, bold=0.00022)
        if day < 15:
            geo.strokes('crossed', [[(x - 0.014 + rng.uniform(-.003, .003), y - 0.013, z + 0.001), (x + 0.015, y + 0.013, z + 0.001)],
                                    [(x - 0.013, y + 0.014, z + 0.001), (x + 0.014, y - 0.012 + rng.uniform(-.003, .003), z + 0.001)]],
                        0.0013, mats.basic('pencil_mark', '#3b3b42', rough=0.4, metal=0.4), parent=e, flat=0.3)
        if day == 15:
            for k_, (rx, ry) in enumerate(((0.026, 0.022), (0.029, 0.0235))):
                ring = [(x + rx * math.cos(a) + rng.uniform(-.0015, .0015), y + ry * math.sin(a), z + 0.0012)
                        for a in [TAU * i / 26 + k_ for i in range(29)]]
                geo.strokes('circled', [ring], 0.0022, red, parent=e, flat=0.3)
    geo.sphere('pin', 0.009, (0, H_ / 2 - 0.012, 0.008), mats.basic('pin_red', '#b01a12', rough=0.2, coat=0.5), parent=e)


def clipping():
    geo.set_collection('Clipping')
    e = geo.empty('clipping', (0.11, BACK - 0.012, 1.62), (R(90), R(-4.5), 0))
    e.scale = (0.86, 0.86, 0.86)
    pm = mats.paper('cutting', '#ddd0aa', age=0.55, edge=0.4)
    W_, H_ = 0.33, 0.33
    rng = random.Random(44)
    outline = []
    for i in range(12):
        outline.append((-W_ / 2 + W_ * i / 11, H_ / 2 + rng.uniform(-.004, .004)))
    for i in range(1, 12):
        outline.append((W_ / 2 + rng.uniform(-.004, .004), H_ / 2 - H_ * i / 11))
    for i in range(1, 12):
        outline.append((W_ / 2 - W_ * i / 11, -H_ / 2 + rng.uniform(-.004, .004)))
    for i in range(1, 11):
        outline.append((-W_ / 2 + rng.uniform(-.004, .004), -H_ / 2 + H_ * i / 11))
    geo.prism('cutting', outline, 0.001, pm, parent=e)
    k = ink()
    z = 0.0012
    geo.text('h1', 'HALLEY\u2019S', 0.067, k, 'serifb', (0, 0.112, z), parent=e, width=0.29)
    geo.text('h2', 'COMET', 0.074, k, 'serifb', (0, 0.048, z), parent=e, width=0.29)
    geo.text('h3', 'RETURNS', 0.055, k, 'serifb', (0, -0.012, z), parent=e, width=0.29)
    geo.text('h4', 'First visit since 1910', 0.031, k, 'serifb', (0, -0.058, z), parent=e, width=0.29)
    bars = []
    for col in (-1, 1):
        for row in range(8):
            y = -0.083 - row * 0.0095
            x = col * 0.075 - 0.065
            while x < col * 0.075 + 0.06:
                w = rng.uniform(0.006, 0.02)
                bars.append([(x, y, z), (min(x + w, col * 0.075 + 0.068), y, z)])
                x += w + 0.004
    geo.strokes('copy', bars, 0.0017, k, parent=e, flat=0.2)
    geo.sphere('pin', 0.009, (0.002, H_ / 2 - 0.016, 0.008), mats.brass('brass'), parent=e)


def hooks():
    """His little dressing gown, and her stick still hanging beside it: she didn't stop for it."""
    geo.set_collection('Hooks')
    br = mats.brass('brass')
    wm = mats.wood('peg_rail', '#2c180a', '#573319', '#764a24', 'X', rough=0.35)
    geo.box('peg_rail', (0.44, 0.022, 0.07), (0.115, BACK - 0.011, 1.29), mat=wm, bevel=0.008)
    for x in (-0.055, 0.105, 0.235):
        geo.tube('peg', [(x, BACK - 0.02, 1.30), (x, BACK - 0.075, 1.285), (x, BACK - 0.09, 1.315)], 0.0075, br, smooth=8)
        geo.sphere('peg_tip', 0.011, (x, BACK - 0.09, 1.317), br)
    ash = mats.wood('ash', '#8a5826', '#c28e46', '#e6b870', 'Z', rough=0.18, coat=0.6, pore=0.5)
    x, y = -0.055, BACK - 0.068
    geo.tube('walking_stick', [(x + 0.082, y, 1.255), (x + 0.078, y, 1.315), (x + 0.045, y, 1.358), (x, y, 1.352),
                               (x - 0.022, y, 1.30), (x - 0.022, y, 1.15), (x - 0.028, y - 0.004, 0.80),
                               (x - 0.034, y - 0.008, 0.46)], 0.0175, ash, smooth=12,
             radii=[1.1, 1.15, 1.2, 1.2, 1.15, 1.05, 0.95, 0.85])
    geo.tube('stick_collar', [(x - 0.0228, y - 0.001, 1.125), (x - 0.0233, y - 0.0012, 1.09)], 0.019, br)
    geo.cyl('ferrule', 0.017, 0.055, (x - 0.0343, y - 0.0082, 0.445), mat=mats.basic('rubber', '#14110f', rough=0.8), bevel=0.004)
    gown = mats.fabric('gown', '#3b62b4', weave=330, rough=0.95, sheen=1.0)
    pipe = mats.fabric('piping', '#ece4cc', weave=600, rough=0.9, sheen=0.8)
    top = Vector((0.232, BACK - 0.084, 1.28))
    nx, ny = 36, 34
    verts, faces = [], []
    left, right = [], []
    for j in range(ny + 1):
        v = j / ny
        # shoulders, waist pinched by the cord, flared skirt
        w = 0.165 + 0.024 * min(1, v * 6) - 0.055 * math.exp(-((v - 0.45) / 0.12) ** 2) + 0.14 * max(0, v - 0.45)
        for i in range(nx + 1):
            u = i / nx - 0.5
            f = math.sin(u * TAU * 3 + v * 1.3) * 1.9 + math.sin(v * 23 + u * 9) * 0.35
            z = top.z - v * 0.50 - (0.03 * (1 - min(1, abs(u) * 2.6)) if v == 0 else 0) - 0.02 * abs(u) * 2 * (1 - v)
            p = Vector((top.x + u * w, top.y - 0.014 * f * v - (1 - abs(u) * 2) * 0.016, z))
            verts.append(p)
            if i == 0:
                left.append(p)
            if i == nx:
                right.append(p)
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            faces.append((a, a + 1, a + nx + 2, a + nx + 1))
    ob = geo.mesh('gown_body', verts, faces, gown, smooth=True, sharp=180)
    m = ob.modifiers.new('solid', 'SOLIDIFY')
    m.thickness = 0.01
    for s_ in (-1, 1):
        sh = top + Vector((s_ * 0.062, -0.012, -0.022))
        cuff = top + Vector((s_ * 0.158, -0.02, -0.215))
        mid = sh.lerp(cuff, 0.5) + Vector((s_ * 0.014, -0.006, 0.006))
        geo.tube('sleeve', [sh, mid, cuff], 0.033, gown, radii=[1.0, 0.82, 0.74], smooth=8, res=4)
        d_ = (cuff - mid).normalized()
        geo.tube('cuff', [cuff - d_ * 0.018, cuff + d_ * 0.004], 0.0262, pipe, res=4)
        geo.tube('lapel', [top + Vector((s_ * 0.038, -0.035, 0.0)), top + Vector((s_ * 0.024, -0.05, -0.07)),
                           top + Vector((-s_ * 0.004, -0.052, -0.165))], 0.0085, pipe, smooth=8)
    geo.tube('belt', [top + Vector((-0.058, -0.04, -0.2)), top + Vector((0.0, -0.056, -0.205)), top + Vector((0.058, -0.04, -0.2))],
             0.0085, pipe, smooth=8)
    for dx in (-0.012, 0.016):
        geo.tube('belt_end', [top + Vector((0, -0.06, -0.205)), top + Vector((dx, -0.064, -0.27)), top + Vector((dx * 2.2, -0.06, -0.34))],
                 0.0062, pipe, smooth=8)
    geo.tube('hem', [verts[-(nx + 1) + i] for i in range(nx + 1)], 0.0075, pipe)
    geo.tube('loop', [top + Vector((-0.012, -0.012, -0.012)), top + Vector((0, -0.012, 0.035)), top + Vector((0.012, -0.012, -0.012))],
             0.004, pipe, smooth=8)
    rng = random.Random(6)
    for _ in range(14):
        p = verts[rng.randrange(nx * 3, len(verts) - nx * 2)]
        outline = []
        for k_ in range(10):
            r = 0.011 if k_ % 2 == 0 else 0.0045
            outline.append((r * math.sin(TAU * k_ / 10), r * math.cos(TAU * k_ / 10)))
        geo.prism('gown_star', outline, 0.0015, pipe, (p.x, p.y - 0.0075, p.z), (R(90), 0, 0))


# ---------------------------------------------------------------- her chair and the floor

CHAIR = (0.96, 0.10)
CHAIR_ROT = R(-52)
SEAT = 0.455


def chair():
    geo.set_collection('Chair')
    w = mats.wood('chair_wood', '#32180a', '#643417', '#8a4d24', 'Z', rough=0.26, coat=0.35, wear=0.25)
    e = geo.empty('chair', (CHAIR[0], CHAIR[1], 0), (0, 0, CHAIR_ROT))
    seat_outline = [(-0.215, -0.19), (0.215, -0.19), (0.235, 0.05), (0.19, 0.2), (0.0, 0.225), (-0.19, 0.2), (-0.235, 0.05)]
    geo.prism('seat', seat_outline, 0.042, w, (0, 0, SEAT), parent=e, bevel=0.012)
    for sx in (-1, 1):
        for sy in (-1, 1):
            a = Vector((sx * 0.16, sy * 0.14, SEAT - 0.02))
            b = Vector((sx * 0.22, sy * 0.19, 0.012))
            geo.tube('leg', [a, a.lerp(b, 0.25), a.lerp(b, 0.5), a.lerp(b, 0.9), b], 0.019, w,
                     radii=[0.9, 1.15, 0.85, 1.0, 0.65], parent=e, smooth=6)
        geo.tube('stretcher', [(sx * 0.195, -0.165, 0.19), (sx * 0.195, 0.165, 0.19)], 0.012, w, parent=e)
    geo.tube('cross', [(-0.195, 0, 0.19), (0.195, 0, 0.19)], 0.012, w, parent=e)
    # bow back (at +y, leaning back)
    bow = [(-0.2, 0.17, SEAT), (-0.215, 0.22, SEAT + 0.3), (-0.16, 0.255, SEAT + 0.47), (0.0, 0.27, SEAT + 0.54),
           (0.16, 0.255, SEAT + 0.47), (0.215, 0.22, SEAT + 0.3), (0.2, 0.17, SEAT)]
    geo.tube('bow', bow, 0.018, w, smooth=12, parent=e)
    for i in range(5):
        x = -0.12 + i * 0.06
        top = SEAT + 0.535 - 2.2 * x * x
        geo.tube('spindle', [(x, 0.18, SEAT), (x * 1.12, 0.27 - x * x * 0.8, top)], 0.0085, w, parent=e)
    cm = mats.fabric('cushion', '#6e3a2e', weave=300, rough=0.95, sheen=0.6, stripe=11, color2='#a88450', stripe_axis='Y')
    geo.sphere('cushion', 0.2, (0, 0.0, SEAT + 0.042), cm, scale=(1.0, 0.92, 0.19), parent=e, sub=4, noise_amp=0.006, noise_scale=12)

    return e


def cloth_drape(name, w, h, loc, rot_z, colliders, mat, frames=64, res=46, tilt=(0.0, 0.0)):
    """Drop a cloth onto the colliders with Blender's cloth solver, then freeze it."""
    sc = bpy.context.scene
    ob = geo.sheet(name, w, h, mat, loc, (tilt[0], tilt[1], rot_z), nx=res, ny=int(res * h / w))
    mod = ob.modifiers.new('cloth', 'CLOTH')
    s = mod.settings
    s.quality = 6
    s.mass = 0.35
    s.tension_stiffness = 12
    s.compression_stiffness = 12
    s.shear_stiffness = 6
    s.bending_stiffness = 3.0
    s.air_damping = 2.0
    cs = mod.collision_settings
    cs.collision_quality = 3
    cs.distance_min = 0.006
    cs.use_self_collision = True
    cs.self_distance_min = 0.005
    mod.point_cache.frame_start = 1
    mod.point_cache.frame_end = frames
    for c in colliders:
        m = c.modifiers.new('collide', 'COLLISION')
        c.collision.thickness_outer = 0.008
        c.collision.cloth_friction = 25.0
        del m
    sc.frame_start = 1
    sc.frame_end = frames
    for f in range(1, frames + 1):
        sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    ob.modifiers.clear()
    ob.data = me
    me.shade_smooth()
    sc.frame_set(1)
    sm = ob.modifiers.new('subd', 'SUBSURF')
    sm.levels = sm.render_levels = 2
    so = ob.modifiers.new('thick', 'SOLIDIFY')
    so.thickness = 0.009
    so.offset = 0
    return ob


def blanket():
    geo.set_collection('Chair')
    base = Vector((CHAIR[0], CHAIR[1], 0))
    rot = Matrix.Rotation(CHAIR_ROT, 3, 'Z')

    def wp(x, y, z):
        return base + rot @ Vector((x, y, z))

    colliders = [geo.box('col_floor', (3.0, 3.0, 0.04), (0.5, 0.2, -0.006)),
                 geo.box('col_seat', (0.45, 0.42, 0.10), wp(0, 0.005, SEAT + 0.015), (0, 0, CHAIR_ROT), bevel=0.04, segments=3),
                 geo.box('col_back', (0.43, 0.13, 0.54), wp(0.01, 0.232, SEAT + 0.28), (R(-11), 0, CHAIR_ROT), bevel=0.06, segments=5)]
    wool = mats.granny('granny', 4, 8)
    ob = cloth_drape('blanket', 0.44, 0.92, wp(0.14, 0.19, SEAT + 0.70), CHAIR_ROT + R(12), colliders, wool,
                     frames=70, tilt=(R(-3), R(3)))
    for c in colliders:
        bpy.data.objects.remove(c, do_unlink=True)
    return ob


def slipper(pos, rot, ln, mat_out, mat_in, fur=None):
    geo.set_collection('Floor')
    e = geo.empty('slipper', pos, rot)
    wd = ln * 0.4
    sole = [(ln * 0.5 * math.cos(t), wd * 0.5 * math.sin(t) * (1.0 + 0.12 * math.cos(t))) for t in
            [TAU * i / 30 for i in range(30)]]
    geo.prism('sole', sole, ln * 0.07, mats.basic('sole', '#2b1d14', rough=0.8, mottle=0.3), (0, 0, ln * 0.035), parent=e, bevel=ln * 0.02)
    geo.prism('insole', [(x * 0.9, y * 0.86) for x, y in sole], ln * 0.02, mat_in, (0, 0, ln * 0.08), parent=e)
    # upper: a domed vamp over the front half
    verts, faces = [], []
    nu, nv = 18, 16
    for i in range(nu + 1):
        u = i / nu
        x = -ln * 0.04 + u * ln * 0.55
        half = wd * 0.52 * math.sqrt(max(0.02, 1 - ((x) / (ln * 0.515)) ** 2))
        hgt = ln * 0.24 * (1 - (u ** 2) * 0.72)
        for j in range(nv + 1):
            a = math.pi * j / nv
            verts.append((x, -math.cos(a) * half, ln * 0.07 + math.sin(a) ** 0.8 * hgt))
    for i in range(nu):
        for j in range(nv):
            a = i * (nv + 1) + j
            faces.append((a, a + nv + 1, a + nv + 2, a + 1))
    ob = geo.mesh('vamp', verts, faces, mat_out, smooth=True, parent=e, sharp=180)
    m = ob.modifiers.new('solid', 'SOLIDIFY')
    m.thickness = ln * 0.028
    m.offset = 0
    if fur is not None:
        x = -ln * 0.04
        half = wd * 0.52
        ring = [(x, -math.cos(math.pi * j / 20) * half, ln * 0.07 + math.sin(math.pi * j / 20) ** 0.8 * ln * 0.24) for j in range(21)]
        geo.tube('trim', ring, ln * 0.035, fur, parent=e)


def floor_things():
    plaid = mats.fabric('slipper_plaid', '#6b4a78', weave=260, rough=0.96, sheen=0.8, stripe=16, color2='#b9a7c6')
    lining = mats.fabric('lining', '#d8c4a0', weave=500, rough=0.98, sheen=1.0)
    fleece = mats.fabric('fleece', '#e8dcc2', weave=180, rough=1.0, sheen=1.0, bump=1.0)
    slipper((0.83, 1.24, 0.012), (0, 0, R(74)), 0.25, plaid, lining, fleece)
    slipper((0.98, 1.17, 0.012), (0, 0, R(52)), 0.26, plaid, lining, fleece)
    red = mats.fabric('slipper_red', '#c02a20', weave=300, rough=0.95, sheen=0.6)
    slipper((1.14, 1.40, 0.012), (0, 0, R(92)), 0.18, red, lining, fleece)
    slipper((1.25, 1.35, 0.012), (0, 0, R(74)), 0.18, red, lining, fleece)


def mitten():
    geo.set_collection('Floor')
    wool = mats.fabric('mitten_wool', '#c8231c', weave=210, rough=1.0, sheen=0.7, bump=1.0)
    stripe = mats.fabric('mitten_stripe', '#e9ddc0', weave=210, rough=1.0, sheen=0.7, bump=1.0)
    e = geo.empty('mitten', (0.84, 1.45, 0.033), (0, 0, R(-58)))
    geo.sphere('hand', 0.05, (0.028, 0, 0), wool, scale=(1.25, 0.92, 0.3), parent=e, noise_amp=0.003, noise_scale=80)
    geo.sphere('thumb', 0.022, (0.018, 0.05, 0.0), wool, scale=(1.5, 0.85, 0.55), rot=(0, 0, R(38)), parent=e)
    for i in range(6):
        x = -0.034 - i * 0.0095
        ring = [(x, 0.038 * math.cos(t), 0.012 * math.sin(t)) for t in [TAU * k / 24 for k in range(24)]]
        geo.tube('cuff', ring, 0.0055, stripe if i in (1, 3) else wool, closed=True, parent=e)


def teddy():
    """Put down on the way out. Still looking the way they went."""
    geo.set_collection('Floor')
    fur = mats.fabric('teddy', '#a9712f', weave=420, rough=1.0, sheen=1.0, bump=1.0)
    pale = mats.fabric('teddy_pale', '#d8b477', weave=420, rough=1.0, sheen=1.0, bump=1.0)
    dark = mats.basic('bead', '#0b0807', rough=0.12, coat=0.5)
    e = geo.empty('teddy', (0.645, 0.86, 0.005), (0, 0, R(-38)))
    e.scale = (1.2, 1.2, 1.2)

    def ball(name, r, loc, mat, scale=(1, 1, 1), rot=(0, 0, 0)):
        geo.sphere(name, r, loc, mat, scale=scale, rot=rot, parent=e, sub=4, noise_amp=r * 0.035, noise_scale=260)

    # sitting, facing +y (the door)
    ball('body', 0.085, (0, 0, 0.105), fur, (1.0, 0.9, 1.18))
    ball('head', 0.074, (0, 0.012, 0.255), fur, (1.05, 0.96, 0.95))
    ball('muzzle', 0.033, (0, 0.074, 0.236), pale, (1.05, 0.95, 0.8))
    geo.sphere('nose', 0.011, (0, 0.104, 0.245), dark, parent=e, scale=(1.2, 0.8, 0.9))
    for s in (-1, 1):
        geo.sphere('eye', 0.0085, (s * 0.028, 0.078, 0.276), dark, parent=e)
        ball('ear', 0.031, (s * 0.058, 0.005, 0.318), fur, (1, 0.6, 1))
        ball('ear_in', 0.018, (s * 0.058, 0.022, 0.317), pale, (1, 0.35, 1))
        ball('arm', 0.032, (s * 0.092, 0.025, 0.125), fur, (0.95, 1.0, 2.0), (R(22), R(-s * 24), 0))
        ball('leg', 0.04, (s * 0.062, 0.09, 0.04), fur, (1.0, 2.0, 0.95), (0, 0, R(-s * 18)))
        ball('pad', 0.027, (s * 0.089, 0.167, 0.043), pale, (1, 0.35, 1), (0, 0, R(-s * 18)))
    bow = mats.fabric('bow', '#2f5fa8', weave=900, rough=0.5)
    ring = [(0.07 * math.cos(t), 0.012 + 0.062 * math.sin(t), 0.193) for t in [TAU * k / 30 for k in range(30)]]
    geo.tube('neck_ribbon', ring, 0.007, bow, closed=True, parent=e)
    for s in (-1, 1):
        geo.sphere('bow_loop', 0.018, (s * 0.02, 0.079, 0.19), bow, scale=(1.3, 0.4, 0.75), rot=(0, R(s * 18), 0), parent=e)


def build():
    bookshelf()
    papa_picture()
    calendar()
    clipping()
    hooks()
    chair()
    floor_things()
    mitten()
    teddy()
