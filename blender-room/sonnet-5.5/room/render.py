"""Camera, night light, Cycles settings, and a small post pass (bloom, vignette, grain)."""
import math
import struct
import zlib

import bpy
import numpy as np
from mathutils import Vector

from . import geo
from .layout import BACK, CAM, DOOR_X0, DOOR_X1, H, LENS, PITCH, SENSOR, W, WALL_T


def camera(focus=(-0.12, -0.02, 0.95), fstop=2.8):
    cam = bpy.data.cameras.new('cam')
    cam.lens = LENS
    cam.sensor_width = SENSOR
    cam.sensor_fit = 'HORIZONTAL'
    cam.clip_end = 500
    if fstop:
        cam.dof.use_dof = True
        cam.dof.focus_distance = (Vector(focus) - CAM).length
        cam.dof.aperture_fstop = fstop
    ob = bpy.data.objects.new('camera', cam)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = CAM
    ob.rotation_euler = (math.radians(90) + PITCH, 0, 0)
    bpy.context.scene.camera = ob
    return ob


def light(name, kind, energy, color, loc=(0, 0, 0), direction=None, size=None, size_y=None, spread=None):
    lt = bpy.data.lights.new(name, kind)
    lt.energy = energy
    lt.color = color
    if kind == 'AREA':
        lt.size = size or 1.0
        if size_y:
            lt.shape = 'RECTANGLE'
            lt.size_y = size_y
        if spread:
            lt.spread = spread
    elif kind == 'SUN':
        lt.angle = math.radians(size or 1.0)
    else:
        lt.shadow_soft_size = size or 0.05
    ob = bpy.data.objects.new(name, lt)
    geo.link(ob)
    ob.location = loc
    if direction is not None:
        ob.rotation_euler = geo.look_rot(direction)
    ob.visible_camera = False
    return ob


def night_lights():
    geo.set_collection('Lights')
    # moon and pre-dawn sky: cool, from beyond the door
    light('moon', 'SUN', 1.7, (0.42, 0.56, 1.0), direction=(-0.30, -0.72, -0.62), size=0.8)
    light('sky_at_door', 'AREA', 18.0, (0.30, 0.46, 0.95),
          ((DOOR_X0 + DOOR_X1) / 2, BACK + WALL_T + 0.25, 1.45), direction=(-0.25, -1, -0.25),
          size=1.0, size_y=1.5)
    light('sky_on_garden', 'AREA', 55.0, (0.36, 0.52, 1.0), (1.0, 5.0, 3.6), direction=(0, 0.15, -1),
          size=6.0)
    light('barn_moon', 'AREA', 140.0, (0.45, 0.60, 1.0), (-5.0, 11.0, 5.0), direction=(0.62, 0.72, -0.31), size=3.0, spread=math.radians(60))
    # what the lamp throws back off the plaster behind the viewer
    light('room_bounce', 'AREA', 9.0, (1.0, 0.72, 0.46), (-0.9, -2.3, 2.1), direction=(0.2, 1.0, -0.30),
          size=1.8)


def settings(samples, scale):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'CUDA'
    prefs.get_devices()
    gpu = False
    for d in prefs.devices:
        d.use = d.type == 'CUDA'
        gpu = gpu or d.use
    sc.cycles.device = 'GPU' if gpu else 'CPU'
    sc.render.threads_mode = 'FIXED'
    sc.render.threads = 8
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.006
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    sc.cycles.denoising_use_gpu = gpu
    sc.cycles.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    sc.cycles.max_bounces = 10
    sc.cycles.diffuse_bounces = 4
    sc.cycles.glossy_bounces = 6
    sc.cycles.transmission_bounces = 10
    sc.cycles.transparent_max_bounces = 48
    sc.cycles.sample_clamp_indirect = 6.0
    sc.cycles.blur_glossy = 0.8
    sc.cycles.seed = 7
    sc.cycles.time_limit = 1200  # never past the half hour, however busy the machine is
    sc.render.resolution_x = int(W * scale)
    sc.render.resolution_y = int(H * scale)
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGB'
    sc.render.image_settings.color_depth = '16'
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.view_settings.exposure = 0.28


def _write_png(path, rgb):
    h, w, _ = rgb.shape
    raw = np.empty((h, w * 3 + 1), np.uint8)
    raw[:, 0] = 0
    raw[:, 1:] = rgb.reshape(h, w * 3)

    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)

    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n')
        f.write(chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)))
        f.write(chunk(b'sRGB', b'\x00'))
        f.write(chunk(b'IDAT', zlib.compress(raw.tobytes(), 9)))
        f.write(chunk(b'IEND', b''))


def _box_blur(a, r, axis):
    if r < 1:
        return a
    pad = [(0, 0)] * a.ndim
    pad[axis] = (r + 1, r)
    c = np.cumsum(np.pad(a, pad, mode='edge'), axis=axis, dtype=np.float64)
    n = a.shape[axis]
    hi = np.take(c, np.arange(2 * r + 1, 2 * r + 1 + n), axis=axis)
    lo = np.take(c, np.arange(0, n), axis=axis)
    return ((hi - lo) / (2 * r + 1)).astype(np.float32)


def _blur(a, r):
    for _ in range(3):
        a = _box_blur(_box_blur(a, r, 0), r, 1)
    return a


def post(src, dst):
    img = bpy.data.images.load(src)
    img.colorspace_settings.name = 'Non-Color'
    w, h = img.size
    buf = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(buf)
    rgb = buf.reshape(h, w, 4)[::-1, :, :3].copy()
    bpy.data.images.remove(img)

    s = w / W
    lum = rgb @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    bright = rgb * (np.clip((lum - 0.66) / 0.34, 0, 1) ** 2)[..., None]
    bloom = _blur(bright, max(1, int(5 * s))) * 0.22 + _blur(bright, max(1, int(18 * s))) * 0.20 + \
        _blur(bright, max(1, int(60 * s))) * 0.16
    rgb = 1 - (1 - rgb) * (1 - np.clip(bloom, 0, 1))

    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    nx = (xx / w - 0.47) * 2
    ny = (yy / h - 0.55) * 2 * h / w * 1.25
    r2 = nx * nx + ny * ny
    rgb *= (1 - 0.30 * np.clip((r2 - 0.25) / 1.3, 0, 1))[..., None]

    # cool the shadows a touch, warm the lights
    lum = (rgb @ np.array([0.2126, 0.7152, 0.0722], np.float32))[..., None]
    shadow = np.clip(1 - lum * 2.6, 0, 1)
    high = np.clip((lum - 0.35) * 1.6, 0, 1)
    rgb += shadow * np.array([-0.004, 0.002, 0.014], np.float32) + high * np.array([0.012, 0.003, -0.012], np.float32)

    # open the shadows a little so the far shelves can be read
    rgb = np.clip(rgb, 0, 1)
    rgb += 0.11 * rgb * (1 - rgb) ** 4

    rng = np.random.default_rng(12)
    grain = rng.standard_normal((h, w)).astype(np.float32)
    grain = (grain + _box_blur(_box_blur(grain, 1, 0), 1, 1) * 1.5) * 0.0065
    rgb += (grain * (1.0 - 0.5 * lum[..., 0]))[..., None]
    rgb += (rng.random((h, w, 1)).astype(np.float32) - 0.5) / 255
    _write_png(dst, (np.clip(rgb, 0, 1) * 255 + 0.5).astype(np.uint8))
