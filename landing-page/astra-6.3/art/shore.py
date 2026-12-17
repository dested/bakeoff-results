"""Original artwork for Porchlight. Render with Pillow and NumPy."""

from PIL import Image, ImageDraw, ImageFilter
import numpy as np
import random, math, os
from math import pi, sin, cos

day = os.getenv("DAY") == "1"
name = "day" if day else "dusk"
rng = random.Random(1844)
U = rng.uniform
N = np.random.default_rng(1668)
k = 2
W, H = 1440, 600
w, h = W * k, H * k
X, Y = np.meshgrid(np.arange(w, dtype="f") / k, np.arange(h, dtype="f") / k)


def color(c):
    if day and type(c) == str:
        c = {
            "0b162c": "85accc",
            "112342": "99c8ec",
            "203961": "b1d8f6",
            "3d5082": "c5def0",
            "866b91": "ffe3b3",
            "cb8390": "ffce8b",
            "ffb175": "ffdca2",
            "ff7418": "f89928",
            "1c3661": "fff5d7",
            "724875": "f9eee4",
            "955272": "eef2e4",
            "526598": "ffffff",
            "ffb279": "ffffff",
            "685373": "b8a9a2",
            "47466b": "9298a4",
            "273960": "68879a",
            "172449": "477893",
            "775e83": "98b9cf",
            "364773": "8fb8dd",
            "24395c": "5e7e9c",
            "101f40": "529ac6",
            "ffa75c": "e5baa2",
            "11203f": "385e6d",
            "192544": "396070",
            "142342": "547776",
            "111e38": "3f5e66",
            "161e37": "417377",
            "0e1a31": "8e8654",
            "101c34": "315563",
            "10182d": "345051",
            "0c182f": "264c52",
            "0b172a": "223c43",
            "0c142b": "18333f",
            "0e1b35": "426c6f",
            "0d1c32": "41625f",
            "101e38": "465c5b",
            "12192f": "5b704b",
            "10172b": "435955",
            "091226": "38584f",
            "0a1428": "253f4e",
            "111e35": "387283",
            "0a1427": "284b56",
            "191b35": "543d3d",
            "21203b": "69504c",
            "352a43": "f8bd7d",
            "322738": "ebb589",
            "483147": "f7c381",
            "382c41": "edaf73",
            "1a2036": "8e5f52",
            "242842": "61423e",
            "292d49": "674542",
            "ffac4e": "354a58",
            "ffe58e": "567489",
            "7a3922": "d3c7b7",
            "a9582f": "c9af83",
            "19192f": "5f4035",
            "ffae48": "563b35",
            "574053": "996452",
            "6d3d52": "fedfa7",
            "65404f": "f7b975",
            "1d1929": "593224",
        }.get(c, c)
    return tuple(bytes.fromhex(c)) if type(c) == str else c


def blend(a, b, f):
    return tuple(int(x + (y - x) * f) for x, y in zip(color(a), color(b)))


def grad(t, stops):
    return np.stack(
        [
            np.interp(t, [s[0] for s in stops], [color(s[1])[i] for s in stops]).astype("f")
            for i in range(3)
        ],
        axis=-1,
    )


def smooth(x):
    x = np.minimum(1, np.maximum(0, x))
    return x * x * (3 - 2 * x)


def noise(n, m):
    return np.asarray(
        Image.fromarray(N.normal(size=(m, n)).astype("f")).resize((w, h), Image.Resampling.BICUBIC)
    )


def image(data):
    return Image.fromarray(data.clip(0, 255).astype("uint8"))


def interp(points, t):
    return np.interp(t, *zip(*points))


def poly(pts, c):
    d.polygon([(x * k, y * k) for x, y in pts], fill=color(c))


def line(pts, c, wd=1):
    d.line([(x * k, y * k) for x, y in pts], fill=color(c), width=max(1, round(wd * k)))


def rect(x, y, x1, y1, c):
    d.rectangle((x * k, y * k, x1 * k, y1 * k), fill=color(c))


def ellipse(x, y, rx, ry, c):
    d.ellipse(((x - rx) * k, (y - ry) * k, (x + rx) * k, (y + ry) * k), fill=color(c))


def halo(x, y, r, c, intensity=1, stretch=1):
    dist = ((X - x) / r) ** 2 + ((Y - y) / (r * stretch)) ** 2
    return np.exp(-dist)[:, :, None] * np.array(color(c), np.float32) * intensity


p = (
    noise(6, 4)
    + 0.49 * noise(11, 7)
    + 0.23 * noise(23, 14)
    + 0.115 * noise(48, 26)
    + 0.057 * noise(100, 60)
    + 0.028 * noise(173, 110)
)
t = Y + p * 6
sky = grad(
    t,
    [
        (0, "0b162c"),
        (70, "112342"),
        (160, "203961"),
        (230, "3d5082"),
        (293, "866b91"),
        (335, "cb8390"),
        (373, "ffb175"),
        (430, "ffc857"),
        (482, "76496d"),
        (600, "142448"),
    ],
)
sky += halo(1143, 346, 420, "ff7418", 0.24, 0.25)
clouds = (
    noise(10, 29)
    + 0.6 * noise(16, 52)
    + 0.31 * noise(32, 104)
    + 0.14 * noise(64, 208)
    + 0.066 * noise(128, 416)
    + 0.13 * p
)
mix = smooth((clouds + 0.32) / 1.9) * smooth((Y - 140) / 160) * 0.36
sky = (
    sky * (1 - mix[:, :, None])
    + grad(Y, [(100, "2e4577"), (220, "1c3661"), (328, "724875"), (375, "955272")]) * mix[:, :, None]
)
sky += np.expand_dims(p, -1) * 1.2
if day:
    sky += halo(883, 167, 175, "ff9900", 0.44)
sky += halo(883, 167, 141, "aeaaff", 0.086)
sky += halo(883, 167, 43, "ffd18b", 0.12)
im = image(sky)
d = ImageDraw.Draw(im)


def streak(x, y, width, height, c):
    # broken strokes, wind pulling the edges
    v = U(-0.026, 0.007)
    pts = []
    for j in range(21):
        s = (j - 10) * 0.05
        pts.append((x + s * width, y + v * s * width - height * (1 - 4 * s * s) * U(0.16, 0.96)))
    for j in reversed(range(21)):
        s = (j - 10) * 0.05
        pts.append((x + s * width, y + v * s * width + height * (1 - 4 * s * s) * U(0.02, 0.28)))
    poly(pts, c)


def wind():
    for i in range(41):
        x = U(490, 1480)
        y = U(202, 361)
        height = U(1, 7)
        width = U(40, 188)
        a = im.getpixel((min(w - 1, int(k * x)), int(k * y)))
        tint = blend("526598", "ffb279", min(1, (y - 200) / 136))
        streak(x, y, width, height, blend(a, tint, U(0.12, 0.33)))
        streak(x + U(-1, 1) * width * 0.4, y + height, width * 0.4, 1, blend(a, tint, 0.37))


wind()


def fir(x, y, height, c, spread=0.155):
    # branch tips and hanging boughs
    dx = U(-0.025, 0.025) * height
    poly([(x - 0.011 * height, y), (x + dx, y - height), (x + 0.011 * height, y)], c)
    for side in (-1, 1):
        t = 0.028
        while t < 0.96:
            bw = side * height * spread * (t**0.77) * U(0.64, 1.18)
            bx = x + dx * (1 - t)
            by = y - height * (1 - t)
            down = height * U(0.046, 0.088) + 0.145 * abs(bw)
            shape = [(bx, by - 0.047 * height)]
            for j in range(1, 12):
                v = j / 11
                shape.append((bx + v * bw, by + v * down - U(0.008, 0.046) * height))
            for j in reversed(range(1, 12)):
                v = j / 11
                shape.append((bx + bw * (v + U(-0.12, 0.12)), by + v * down + U(-0.015, 0.03) * height))
            shape.append((bx, by + 0.046 * height))
            poly(shape, c)
            t += U(0.026, 0.063)


def ridge(points, c, jitter=4, trees=0, treebase=0, ground=600):
    xs = np.arange(-1, W + 3, 1)
    yy = interp(points, xs)
    for q, amp in [(74, 1.4), (38, 0.97), (16, 0.46), (7, 0.34), (3, 0.19), (1, 0.12)]:
        xp = np.arange(-1, W + q + 3, q)
        yy += jitter * interp(zip(xp, N.normal(size=len(xp))), xs) * amp
    poly([*zip(xs, yy), (1442, ground), (-2, ground)], c)
    if trees:
        for i in range(0, W + 1, max(1, trees // 18)):
            ht = trees * U(0.14, 1)
            if ht < 6:
                poly([(i - 1, yy[i] + 2), (i, yy[i] - ht), (i + 1, yy[i] + 2)], c)
            else:
                fir(i, yy[i] + 2, ht, c)


ridge(
    [(0, 319), (567, 293), (675, 300), (798, 334), (960, 359), (1038, 347), (1258, 330), (1440, 300)],
    "685373",
    4.5,
)
ridge(
    [
        (0, 400),
        (540, 350),
        (644, 359),
        (793, 376),
        (913, 359),
        (960, 377),
        (1034, 369),
        (1110, 335),
        (1440, 331),
    ],
    "47466b",
    3.25,
    6,
)
ridge(
    [(0, 326), (515, 335), (632, 355), (750, 392), (838, 398), (937, 411), (1111, 366), (1440, 364)],
    "273960",
    2.7,
    11,
)
ridge(
    [(0, 395), (505, 390), (634, 422), (830, 434), (910, 418), (1027, 416), (1440, 424)], "172449", 1.7, 15
)
im = im.filter(ImageFilter.GaussianBlur(0.47 * k))
water = grad(Y + noise(15, 295) * 7, [(423, "775e83"), (472, "364773"), (510, "24395c"), (600, "101f40")])
water += halo(942, 429, 132, "ffa75c", 0.34, 1.9)
im = image(np.where((Y > 429)[:, :, None], water, np.asarray(im)))
d = ImageDraw.Draw(im)
for i in range(900):
    x, y = U(360, 1300), U(429, 591)
    line(
        [(x, y), (x + U(2, 53), y)],
        blend(
            im.getpixel((int(x * k), int(y * k))),
            rng.choice(["ffd5a7", "131e30", "111729"]),
            U(0.04, 0.22),
        ),
        U(0.35, 1.2),
    )
far = []
for j in range(0 if day else 27):
    xc = U(510, 978)
    yc = U(417, 427)
    for l in range(rng.choice([1, 2, 5])):
        x = xc + U(-10, 8)
        y = yc + U(-2, 2)
        far.append((x, y))
        ellipse(x, y, U(0.56, 1.45), 0.9, rng.choice(["ffbd79", "ffd399", "ff9858"]))
        for m in range(7):
            u = U(-2, 2) + x
            v = U(430, 471)
            line(
                [(u, v), (u + U(0.9, 4), v)],
                blend(im.getpixel((int(u * k), int(v * k))), "ff9048", U(0.14, 0.53)),
                0.52,
            )
# Shoreline
ridge(
    [
        (0, 385),
        (357, 436),
        (524, 485),
        (737, 505),
        (855, 503),
        (996, 430),
        (1083, 382),
        (1158, 366),
        (1440, 340),
    ],
    "11203f",
    1.6,
    11,
)
for x, y, ht in [
    (1036, 436, 74),
    (1065, 427, 92),
    (1087, 428, 69),
    (1104, 399, 43),
    (1254, 398, 127),
    (1289, 390, 124),
    (1313, 375, 161),
    (1340, 380, 112),
    (1386, 396, 181),
    (1421, 402, 261),
]:
    fir(x, y, ht, "192544", U(0.14, 0.23))
fir(1117, 392, 78, "142342")
fir(1291, 390, 171, "111e38")
fir(1322, 378, 111, "161e37", 0.22)
ridge(
    [
        (0, 386),
        (408, 478),
        (588, 573),
        (823, 508),
        (992, 451),
        (1095, 400),
        (1147, 382),
        (1193, 379),
        (1236, 377),
        (1450, 306),
    ],
    "0e1a31",
    1.54,
)
glows = []


def cottage(x, y, z=1):
    def p(a, b):
        return (x + a * z, y + b * z)

    def patch(pts, c):
        poly([p(*t) for t in pts], c)

    def path(pts, c, wd=1):
        line([p(*t) for t in pts], c, z * wd)

    def r(xa, ya, xb, yb, c):
        rect(*p(xa, ya), *p(xb, yb), c)

    def window(a, b, w=9, h=16, lit=True):
        r(a - 1.5, b - 2, a + w + 1, b + h + 2, "1d1929")
        if lit:
            r(a, b, a + w, b + h, "ffac4e")
            r(a + 1, b + 1, a + w - 1, b + h - 1, "ffe58e")
            glows.append((*p(a + w * 0.5, b + h * 0.5), z * w))
            path([(a + w * 0.52, b), (a + w * 0.52, b + h)], "7a3922", 1)
            path([(a, b + h * 0.39), (a + w, b + h * 0.39)], "a9582f", 0.9)
        else:
            r(a, b, a + w, b + h, "403c56")
        r(a - 2, b + h + 1, a + w + 2, b + h + 2, "684354")

    dark = "10182e"
    roof = "191b35"
    r(-30, -40, 66, 6, "21203b")
    r(29, -39, 62, 4, "352a43")
    patch([(24, -39), (46, -62), (65, -39)], "322738")
    patch([(-22, -38), (-8, -62), (46, -62), (27, -38)], roof)
    path([(66, -36), (46, -62), (25, -35)], dark, 4)
    window(43, -46, 6, 9)
    window(44, -26, 8, 17)
    # Chimney
    r(6, -95, 17, -49, "24203a")
    r(6, -95, 10, -57, "5f3844")
    r(4, -96, 19, -93, "241d31")
    # main gable and side
    patch([(-53, -54), (-24, -95), (28, -85), (34, -49), (34, 2), (-53, 2)], "1a2036")
    patch([(-53, -54), (-24, -95), (5, -54), (5, 4), (-53, 4)], "483147")
    for b in range(-69, -1, 3):
        path([(-51 if b > -54 else -40, b), (3 if b > -54 else -8, b)], "382c41", 0.6)
    patch([(-24, -95), (21, -85), (42, -49), (4, -54)], "242842")
    for i in range(7):
        v = i / 7
        path([(-23 + v * 44, -94 + v * 10), (5 + v * 36, -53 + v * 4)], "292d49", 1)
    path([(-24, -95), (21, -85), (42, -49)], "11192f", 2)
    path([(-59, -49), (-24, -96), (9, -49)], dark, 5)
    path([(-60, -50), (-24, -99), (21, -87)], "6d3d52", 1.3)
    path([(7, -51), (43, -47)], dark, 3)
    window(-30, -72, 11, 16)
    window(15, -40, 6, 12, False)
    window(-44, -34, 10, 17)
    window(-15, -34, 9, 17)
    r(-30, -32, -19, 1, "241f32")
    r(-28, -30, -21, -13, "ffae48")
    # Extended porch
    patch([(-63, -29), (-55, -44), (3, -44), (14, -29)], "19192f")
    path([(-63, -29), (14, -29)], "0e182e", 3)
    path([(-63, -29), (-55, -44), (2, -44)], "65404f", 1.4)
    r(-55, -27, 6, -26, "a05639")
    for a in [-57, -34, -16, 6]:
        r(a, -28, a + 2, 0, dark)
    for a, b in [(-58, -32), (-16, 8)]:
        for j in range(a, b, 4):
            r(j, -10, j + 1, 0, dark)
        r(a, -11, b, -10, dark)
    r(-60, -3, 11, 3, dark)
    r(-35, 2, -14, 4, "574053")
    r(-38, 5, -11, 7, "322d42")
    glows.append((*p(-24, -22), 12 * z))


cottage(1193, 375, 1.09)
fir(1131, 386, 88, "101c34", 0.2)
fir(1284, 394, 103, "10182d", 0.21)
fir(1347, 419, 231, "0c182f", 0.202)
fir(1412, 412, 292, "0b172a", 0.2)
fir(1442, 433, 235, "0c142b", 0.181)
fir(1020, 442, 92, "0e1b35", 0.19)
fir(978, 458, 67, "0d1c32", 0.15)
fir(889, 507, 99, "101e38", 0.15)
for i in range(1165):
    x = U(895, 1443)
    y = interp([(890, 516), (1108, 383), (1200, 388), (1320, 366), (1440, 307)], x)
    y += U(-2, 33)
    c = rng.choice(["12192f", "10172b", "091226"])
    ellipse(x, y, U(1, 11), U(1, 10), c)
ridge([(0, 384), (565, 590), (900, 585), (1155, 423), (1440, 361)], "0a1428", 4, 10)
for x, y, ht in [
    (3, 513, 328),
    (54, 510, 223),
    (88, 509, 134),
    (482, 540, 86),
    (510, 535, 123),
    (540, 550, 74),
    (588, 540, 93),
    (615, 578, 114),
    (642, 577, 72),
    (666, 561, 60),
    (732, 551, 121),
]:
    fir(x, y, ht, "111e35", U(0.15, 0.22))
ridge(
    [(0, 413), (375, 472), (577, 504), (709, 530), (853, 568), (1138, 565), (1309, 488), (1440, 409)],
    "0a1427",
    3.3,
    8,
)
im = im.filter(ImageFilter.GaussianBlur(0.36 * k))
data = np.asarray(im, dtype="f")


def spot(x, y, r, c):
    cx, cy = int(k * x), int(k * y)
    a = int(3 * k * r)
    m, n = slice(max(0, cy - a), cy + a), slice(max(0, cx - a), cx + a)
    data[m, n] += np.exp(-(((X[m, n] - x) / r) ** 2 + ((Y[m, n] - y) / r) ** 2))[:, :, None] * np.array(c)


for x, y, s in [] if day else glows:
    spot(x, y, s * 1.22, (99, 38, 4))
    spot(x, y, s * 2.72, (37, 14, 3))
for x, y in far:
    spot(x, y, 3.4, (48, 22, 3))
# Keep the full view for the portrait layout
full = data.copy()
# fade into midnight on the left
depth = smooth((X + p * 12 - 140) / 754)
f = 0.05 + 0.93 * depth
f = np.maximum(f, 0.46 * smooth((385 - Y) / 355))
near = (
    grad(Y, [(0, "0b1529"), (185, "0e1b34"), (358, "112344"), (498, "0c182f"), (600, "091325")])
    + p[:, :, None] * 1.5
)
if day:
    near = grad(Y, [(0, "f1eadd"), (200, "fff1da"), (600, "ffefd9")]) + p[:, :, None] * 1.2
    f = smooth((X - 380) / 485)
data = near + (data - near) * np.expand_dims(f, axis=-1)
if not day:
    data *= 1 - 0.23 * smooth((Y - 477) / 124)[:, :, None]
im = image(data)
d = ImageDraw.Draw(im)


def stars():
    for j in range(470):
        x = U(1, 1440)
        y = U(1, 402)
        if y > U(223, 430) or (x > 1040 and y > 249):
            continue
        a = im.getpixel((int(x * k), int(y * k)))
        r = U(0.08, 0.72)
        if j % 24 == 0:
            r = 1.05
        tint = blend(a, rng.choice(["fce2b1", "faf3dc", "bad8ec"]), U(0.17, 0.84))
        # Keep stars softer behind the headline and navigation.
        if (x < 657 and y > 139) or y < 111:
            tint = blend(a, tint, 0.39 if y > 139 else 0.47)
        ellipse(x, y, r, r, tint)


def birds(offset=0):
    for x, y, size in [
        (1007, 210, 1),
        (1078, 170, 0.8),
        (1042, 189, 0.7),
        (1033, 222, 0.44),
        (1111, 197, 0.46),
        (1135, 188, 0.62),
    ]:
        points = [(-14, -4), (-5, -3), (0, 1), (4, -3), (14, -4), (7, -4), (2, -3), (0, -1), (-8, -5)]
        poly(
            [(x + (u - v * 0.26) * size, y + offset + (v + 0.22 * u) * size) for u, v in points], "384d5b"
        )


def finish(img, path, q=90, amount=2.65):
    scene = np.asarray(img, dtype="f")
    scene += N.normal(0, amount, (*scene.shape[:2], 1)).astype("f")
    img = image(scene)
    img.save("site/images/" + path + ".webp", quality=q, method=5)
    img.resize((img.width // 2, img.height // 2), Image.Resampling.LANCZOS).save("/tmp/" + path + ".png")


if day:
    birds()
else:
    stars()
finish(im, name)
# Extend the sky and draw a fresh scattering of stars on mobile.
l, r = 674, 1400
M = 344
fg = image(full[:, l * k : r * k]).resize(((r - l) * k, (600 + M) * k))
fg.paste(image(full[0 : 623 * k, l * k : r * k]), (0, M * k))
x, y = np.meshgrid(np.arange((r - l) * k, dtype="f") / k, np.arange((600 + M) * k, dtype="f") / k)
if day:
    sky = grad(y, [(0, "ffefd7"), (368, "fbeada"), (515, "b7d6f0"), (623, "a7d8ed")])
else:
    sky = grad(y, [(0, "0b1529"), (198, "101f3b"), (380, "162d50"), (525, "233966"), (660, "6e648a")])
sky += (
    np.array(Image.fromarray(N.normal(size=(13, 9)).astype("f")).resize(((r - l) * k, (600 + M) * k)))[
        :, :, None
    ]
    * 1.24
)
data = sky + (np.asarray(fg, dtype="f") - sky) * smooth((y - 466) / 147)[:, :, None]
im = image(data)
d = ImageDraw.Draw(im)
if not day:
    for j in range(238):
        x, y = U(0, r - l), U(0, 612)
        a = im.getpixel((int(x * k), int(y * k)))
        rad = U(0.25, 1.14)
        tint = blend(a, rng.choice(["fce2b1", "faf3dc", "bad8ec"]), U(0.22, 0.85))
        if (62 < x < 669 and 132 < y < 588) or y < 123:
            tint = blend(a, tint, 0.39)
        ellipse(x, y, rad, rad, tint)
finish(im, name + "-small", 87, 2.3)
