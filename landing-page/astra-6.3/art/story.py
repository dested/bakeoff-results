from PIL import Image
import numpy as np

im = Image.open("/tmp/hall.png")
rgb = np.asarray(im, dtype="f")[:, :, :3]
w, h = im.size
x, y = np.meshgrid(np.arange(w, dtype="f") / w * 850, np.arange(h, dtype="f") / w * 850)
a = np.zeros_like(rgb)
for ix, iy in [(353, 434), (396, 433), (482, 431)]:
    r = (x - ix) ** 2 + (y - iy) ** 2
    t = np.exp(-r / 893)
    p = np.exp(-r / 4255)
    rim = np.exp(-r / 421) * (rgb[:, :, 0] > 240)
    rgb[:, :, 2] *= 1 - rim * 0.49
    rgb[:, :, 1] *= 1 - rim * 0.035
    a += (t[:, :, None] * np.array([0.78, 0.305, 0])) + (p[:, :, None] * np.array([0.224, 0.051, 0.008]))
rgb += a * (255 - rgb)
rgb += np.random.default_rng(4).normal(0, 2, (h, w, 1))
Image.fromarray(rgb.clip(0, 255).astype("uint8")).save("site/images/hall.webp", quality=91, method=5)
rgb = np.asarray(Image.open("/tmp/pair.png"), dtype="f")
x, y = np.meshgrid(np.arange(1440) / 2, np.arange(1360) / 2)
# Roll the sweep off to cream
t = np.clip((y - 587) / 57, 0, 1)
rgb += (
    (rgb[1180:1181] - rgb)
    * t[:, :, None]
    * np.clip(np.minimum((x - 247) / 30, (481 - x) / 30), 0, 1)[:, :, None]
)
for px, py in [(182, 161), (297, 190), (416, 225), (221, 334), (349, 380), (485, 429)]:
    r = (x - px) ** 2 + (y - py) ** 2
    spot = (
        np.clip((rgb[:, :, 0] - 236) / 16, 0, 1)
        * np.clip((2434 - r) / 1122, 0, 1)
        * np.clip((rgb[:, :, 1] - 166) / 34, 0, 1)
    )
    rgb[:, :, 1] -= spot * 10
    rgb[:, :, 2] -= spot * 69
    glow = np.exp(-r / 2581)
    rgb += (255 - rgb) * glow[:, :, None] * np.array([0.36, 0.13, 0.029])
rgb = rgb * np.array([1.054, 1.032, 1.005])
Image.fromarray(rgb.clip(0, 255).astype("uint8")).save("site/images/finishes.webp", quality=90, method=5)
