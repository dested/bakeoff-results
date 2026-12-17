"""Composite the rendered plates into a base and six small additive WebP overlays."""

from PIL import Image
from scipy.ndimage import gaussian_filter, maximum_filter
import numpy as np
import os

dst = "site/images/"


def light_pass(name):
    return np.array(Image.open("/tmp/" + name + ".png"), dtype="f")


def webp(arr, name, q=93):
    Image.fromarray(arr.clip(0, 255).astype("uint8")).save(dst + name + ".webp", quality=q, method=5)


base = light_pass("brassoff")
h, w = base.shape[:2]
X, Y = np.meshgrid(np.arange(w, dtype="f") / w, np.arange(h, dtype="f") / w)


def sat(t):
    return t.clip(0, 1)


def smooth(t):
    a = sat(t)
    return a * a * (3 - 2 * a)


def vec(*t):
    return np.array(t, dtype="f")


def wide(t):
    return t[:, :, None]


table = smooth((Y - 0.39) / 0.11)
fade = smooth(X / 0.165) * smooth((0.786 - Y) / 0.267)


def tone(a):
    rgb = a[:, :, :3]
    rgb = rgb * vec(1.045, 1, 0.922)
    rgb = rgb * (1 - 0.3 * wide(table)) + wide(table) * vec(1, 2, 6)
    return rgb.clip(0, 255)


off = tone(base)


def export(name, a):
    final = np.dstack((tone(a), a[:, :, 3] * fade))
    webp(final, name, 92)


export("brass", base)
if os.path.exists("/tmp/blackoff.png"):
    export("black", light_pass("blackoff"))
for finish in ["brass", "black"]:
    day = light_pass(finish + "dayoff")
    day[:, :, :3] *= vec(1.035, 1.01, 0.96)
    day[:, :, 3] *= fade
    webp(day, finish + "-day", 90)


def glow(x, y, rad, sy=1):
    return np.exp(-(((X - x) / rad) ** 2 + ((Y - y) / rad / sy) ** 2))


def blurred(i, px):
    return gaussian_filter(i, px, truncate=2.5)


def plate(i, x, y):
    # Per-light contribution, including reflections in the neighboring glass
    a = light_pass("brass" + str(i))
    lit = tone(a)
    y *= 0.7
    dx, dy = X - x, Y - y
    center = glow(x, y, 0.13)
    delta = (lit - off).clip(0, 255)
    mirror = smooth((delta[:, :, 0] - 1) / 13)
    clean = wide(mirror * base[:, :, 3] / 255 * smooth(1.49 * center))
    glass = (
        smooth((lit[:, :, 1] - 128) / 27)
        * smooth((delta[:, :, 1] - 24) / 76)
        * smooth((0.053 - np.abs(dx)) / 0.008)
        * smooth((0.064 - np.abs(dy)) / 0.01)
    )
    g = sat((lit[:, :, 1] - 186) / 58)
    # Amber, with a pale hot core
    lit += wide(glass) * (np.stack([g * 0 + 255, 155 + g * 88, 30 + g**2 * 153], axis=2) - lit)
    detail = (lit - off) / np.maximum(1, 255.0 - off)
    layer = sat(detail) * clean
    edge = blurred(glass, 11)
    surround = blurred(glass, 45)
    halo = (
        wide(edge) * vec(0.62, 0.24, 0.009)
        + wide(surround) * vec(0.83, 0.29, 0.002)
        + wide(center) * vec(0.35, 0.115, 0.004)
    )
    halo *= wide(1 - 0.83 * glass)
    halo += wide(glow(x - 0.028, 0.498, 0.089, 1.45) * smooth((Y - 0.397) / 0.105)) * vec(
        0.19, 0.094, 0.006
    )
    total = 1 - (1 - layer) * (1 - sat(halo))
    edge_light = sat(blurred(maximum_filter(glass, size=7), 1.4) * 1.08)
    total = np.maximum(total, wide(edge_light) * vec(1, 0.635, 0.109))
    total *= wide(smooth((0.224 - np.abs(dx)) / 0.06) * smooth((0.684 - Y) / 0.11) * fade)
    # Crop the transparent margins, position expressed as percentage of width
    start = int(round(x * 100)) - 22
    px = int(w * start / 100)
    webp(total[: int(w * 0.62), px : px + int(w * 0.44)] * 255, "light" + str(i), 91)
    return total


comp = off * wide(base[:, :, 3] / 255) + vec(14, 22, 44) * wide(1 - base[:, :, 3] / 255)
for i, (x, y) in enumerate(
    [
        (0.24596, 0.35437),
        (0.34515, 0.36427),
        (0.44755, 0.37448),
        (0.55331, 0.38504),
        (0.66260, 0.39595),
        (0.77561, 0.40723),
    ]
):
    layer = plate(i, x, y)
    if i in (0, 1, 3, 5):
        comp = 255 - (255 - comp) * (1 - layer)
Image.fromarray(comp.clip(0, 255).astype("uint8")).resize((1140, 798), Image.Resampling.LANCZOS).save(
    "/tmp/comp.png"
)
