"""The room itself: floor, walls, the open back door, curtain and rug."""
import math
import random

from mathutils import Vector

from . import geo, mats
from .layout import BACK, CEIL, DOOR_H, DOOR_X0, DOOR_X1, FRONT, LEFT, RIGHT, WALL_T

R = math.radians


def floor():
    geo.set_collection('Shell')
    woods = [mats.wood('floor_a', '#2a170c', '#54331b', '#6d4626', 'Y', rough=0.42, wear=0.35, coat=0.1),
             mats.wood('floor_b', '#25140a', '#472a16', '#5f3b20', 'Y', rough=0.45, wear=0.35, coat=0.1),
             mats.wood('floor_c', '#33200f', '#5e3b20', '#7a5030', 'Y', rough=0.4, wear=0.35, coat=0.1)]
    gap = mats.basic('gap', '#070403', rough=0.9)
    geo.box('underfloor', (RIGHT - LEFT, BACK - FRONT, 0.02),
            ((LEFT + RIGHT) / 2, (FRONT + BACK) / 2, -0.035), mat=gap)
    x = LEFT
    while x < RIGHT:
        w = random.uniform(0.12, 0.19)
        w = min(w, RIGHT - x)
        y = FRONT - random.uniform(0, 1.0)
        while y < BACK:
            ln = random.uniform(0.9, 2.2)
            y1 = min(y + ln, BACK)
            geo.box('board', (w - 0.004, y1 - y - 0.003, 0.028),
                    (x + w / 2, (y + y1) / 2, -0.014 + random.uniform(-0.0012, 0.0012)),
                    mat=random.choice(woods), bevel=0.0025, segments=1)
            for ny in (y + 0.04, y1 - 0.04):
                for nx in (x + 0.025, x + w - 0.025):
                    geo.cyl('nail', 0.0045, 0.003, (nx, ny, 0.0004), mat=mats.basic(
                        'nailiron', '#171311', rough=0.55, metal=0.8), segments=8)
            y = y1
        x += w


def walls():
    geo.set_collection('Shell')
    wall = mats.paint('wall_blue', '#375457', rough=0.72, chips=0.0, brush=0.8)
    ceil = mats.paint('ceiling', '#b3aa96', rough=0.8)
    zc = CEIL / 2
    by = BACK + WALL_T / 2
    geo.box('wall_back_l', (DOOR_X0 - LEFT, WALL_T, CEIL), ((LEFT + DOOR_X0) / 2, by, zc), mat=wall)
    geo.box('wall_back_r', (RIGHT - DOOR_X1, WALL_T, CEIL), ((DOOR_X1 + RIGHT) / 2, by, zc), mat=wall)
    geo.box('wall_back_top', (DOOR_X1 - DOOR_X0, WALL_T, CEIL - DOOR_H),
            ((DOOR_X0 + DOOR_X1) / 2, by, (DOOR_H + CEIL) / 2), mat=wall)
    geo.box('wall_left', (WALL_T, BACK - FRONT, CEIL), (LEFT - WALL_T / 2, (FRONT + BACK) / 2, zc), mat=wall)
    geo.box('wall_right', (WALL_T, BACK - FRONT, CEIL), (RIGHT + WALL_T / 2, (FRONT + BACK) / 2, zc), mat=wall)
    geo.box('wall_front', (RIGHT - LEFT, WALL_T, CEIL), ((LEFT + RIGHT) / 2, FRONT - WALL_T / 2, zc), mat=wall)
    geo.box('ceiling', (RIGHT - LEFT, BACK - FRONT + 0.4, 0.1),
            ((LEFT + RIGHT) / 2, (FRONT + BACK) / 2, CEIL + 0.05), mat=ceil)

    # tongue-and-groove dado
    board = mats.paint('dado', '#8a9078', rough=0.55, chips=0.35, grime=0.6)
    for a, b in ((LEFT, DOOR_X0 - 0.07), (DOOR_X1 + 0.07, RIGHT)):
        x = a
        while x < b - 0.01:
            w = min(0.092, b - x)
            geo.box('dado_board', (w - 0.004, 0.022, 0.86), (x + w / 2, BACK - 0.011, 0.49),
                    mat=board, bevel=0.006, segments=2)
            x += w
        geo.box('dado_rail', (b - a, 0.045, 0.045), ((a + b) / 2, BACK - 0.022, 0.945), mat=board,
                bevel=0.014, segments=3)
        geo.box('skirting', (b - a, 0.036, 0.12), ((a + b) / 2, BACK - 0.018, 0.06), mat=board,
                bevel=0.008)

    trim = mats.paint('trim', '#c9bc99', rough=0.5, chips=0.55, grime=0.5)
    for x in (DOOR_X0 - 0.035, DOOR_X1 + 0.035):
        geo.box('jamb_arch', (0.075, 0.03, DOOR_H + 0.02), (x, BACK - 0.015, (DOOR_H + 0.02) / 2),
                mat=trim, bevel=0.008)
    geo.box('lintel', (DOOR_X1 - DOOR_X0 + 0.17, 0.038, 0.085),
            ((DOOR_X0 + DOOR_X1) / 2, BACK - 0.019, DOOR_H + 0.04), mat=trim, bevel=0.008)
    for x in (DOOR_X0 + 0.012, DOOR_X1 - 0.012):
        geo.box('reveal', (0.024, WALL_T, DOOR_H), (x, by, DOOR_H / 2), mat=trim, bevel=0.003)
    geo.box('threshold', (DOOR_X1 - DOOR_X0, WALL_T + 0.04, 0.045),
            ((DOOR_X0 + DOOR_X1) / 2, by, 0.0), mat=mats.basic('stone', '#77736a', rough=0.85,
                                                              mottle=0.35, bump=0.6, bump_scale=120),
            bevel=0.012)


def door():
    """Glazed back door, flung open into the room."""
    geo.set_collection('Door')
    pm = mats.paint('doorpaint', '#5c251e', rough=0.42, chips=0.45, under='#c2b08a', grime=0.4)
    br = mats.brass('brass')
    W_ = DOOR_X1 - DOOR_X0 - 0.03
    H_ = DOOR_H - 0.035
    hinge = geo.empty('door_hinge', (DOOR_X1 - 0.02, BACK - 0.035, 0.025), (0, 0, R(97)))
    T = 0.042

    def part(name, x0, x1, z0, z1, mat=pm, t=T, bev=0.004):
        geo.box(name, (x1 - x0, t, z1 - z0), (-(x0 + x1) / 2, 0, (z0 + z1) / 2), mat=mat,
                bevel=bev, parent=hinge)

    part('stile_h', 0.0, 0.11, 0, H_)
    part('stile_l', W_ - 0.11, W_, 0, H_)
    part('rail_bot', 0.11, W_ - 0.11, 0, 0.2)
    part('rail_mid', 0.11, W_ - 0.11, 0.86, 1.02)
    part('rail_top', 0.11, W_ - 0.11, H_ - 0.12, H_)
    part('low_panel', 0.11, W_ - 0.11, 0.2, 0.86, t=0.018)
    part('low_mull', W_ / 2 - 0.035, W_ / 2 + 0.035, 0.2, 0.86)
    gx0, gx1, gz0, gz1 = 0.11, W_ - 0.11, 1.02, H_ - 0.12
    part('glass', gx0, gx1, gz0, gz1, mat=mats.pane('door_pane', tint='#c3d0d8', gloss=0.015, grime=0.3, fres=0.07), t=0.004, bev=0)
    part('bar_v', W_ / 2 - 0.013, W_ / 2 + 0.013, gz0, gz1, t=0.03)
    for k in (1, 2):
        z = gz0 + (gz1 - gz0) * k / 3
        part('bar_h', gx0, gx1, z - 0.013, z + 0.013, t=0.03)
    for side in (-1, 1):
        geo.cyl('rose', 0.028, 0.012, (-(W_ - 0.06), side * (T / 2 + 0.004), 0.98), (R(90), 0, 0),
                br, parent=hinge, bevel=0.003)
        geo.sphere('knob', 0.03, (-(W_ - 0.06), side * (T / 2 + 0.045), 0.98), br, parent=hinge,
                   scale=(1, 0.8, 1))
    for z in (0.22, 1.05, 1.82):
        geo.cyl('hinge_barrel', 0.011, 0.11, (0.004, -T / 2, z), mat=br, parent=hinge, segments=12)

    curtain()


def curtain():
    """Linen curtain beside the door, lifted into the room by the night air."""
    geo.set_collection('Door')
    mat = mats.fabric('curtain', '#c99a48', weave=520, rough=0.92, sheen=0.5, translucent=0.35, bump=0.4)
    nx, ny = 70, 60
    verts, faces = [], []
    top = DOOR_H + 0.015
    for j in range(ny + 1):
        v = j / ny  # 0 at the rod
        for i in range(nx + 1):
            u = i / nx
            gather = 1.0 - 0.45 * math.exp(-((v - 0.55) / 0.2) ** 2)
            width = 0.30 * (0.75 + 0.45 * v) * gather
            x = DOOR_X0 - 0.14 + u * width
            fold = math.sin(u * math.tau * 4.5 + math.sin(v * 3.1) * 0.8)
            y = BACK - 0.085 + fold * (0.018 + 0.022 * v)
            lift = max(v - 0.55, 0) / 0.45
            x += 0.13 * lift ** 2 * (0.4 + u)
            y -= 0.30 * lift ** 2 * (0.5 + 0.7 * u) + 0.02 * math.sin(u * 7 + v * 9) * lift
            z = top - v * (top - 0.14) + 0.10 * lift ** 3 * u
            verts.append((x, y, z))
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            faces.append((a, a + 1, a + nx + 2, a + nx + 1))
    ob = geo.mesh('curtain', verts, faces, mat, smooth=True, sharp=180)
    m = ob.modifiers.new('solid', 'SOLIDIFY')
    m.thickness = 0.002
    br = mats.brass('brass')
    geo.tube('curtain_rod', [(DOOR_X0 - 0.2, BACK - 0.085, top + 0.02), (DOOR_X1 + 0.1, BACK - 0.085, top + 0.02)],
             0.009, br)
    for i in range(7):
        x = DOOR_X0 - 0.13 + i * 0.045
        ring = [(x, BACK - 0.085 + 0.016 * math.cos(a), top + 0.02 + 0.016 * math.sin(a))
                for a in [math.tau * k / 16 for k in range(16)]]
        geo.tube('curtain_ring', ring, 0.0028, br, closed=True)


def rug():
    geo.set_collection('Shell')
    mat = mats.rug('rug')

    def zf(u, v):
        return 0.004 * math.sin(u * 9 + v * 4) * math.sin(v * 7) + 0.004

    cx, cy = -0.05, 0.28
    ob = geo.sheet('rug', 2.2, 1.55, mat, (cx, cy, 0.006), (0, 0, R(-4)), nx=80, ny=60, zf=zf, thick=0.008)
    fr = mats.basic('fringe', '#b9a582', rough=0.95)
    lines = []
    for side in (-1, 1):
        for i in range(95):
            y = -0.76 + i * 0.016
            x0 = side * 1.1
            lines.append([(x0, y, 0.004), (x0 + side * 0.03, y + random.uniform(-0.008, 0.008), 0.002),
                          (x0 + side * 0.065, y + random.uniform(-0.016, 0.016), 0.002)])
    geo.strokes('rug_fringe', lines, 0.0018, fr, loc=(cx, cy, 0.006), rot=(0, 0, R(-4)))
    return ob


def build():
    floor()
    walls()
    door()
    rug()
