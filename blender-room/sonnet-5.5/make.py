"""Build the room from an empty file, save room.blend, render room.png.

    blender --background --factory-startup --python make.py
    blender --background --factory-startup --python make.py -- --scale 0.4 --samples 64 --out /tmp/x.png
"""
import argparse
import os
import random
import sys
import time

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True

from room import outside, render, shell, table, things  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--scale', type=float, default=1.0)
    ap.add_argument('--samples', type=int, default=1536)
    ap.add_argument('--out', default=os.path.join(HERE, 'room.png'))
    ap.add_argument('--no-blend', action='store_true')
    ap.add_argument('--crop', help='x0,y0,x1,y1 in 1920x1200 pixels')
    args = ap.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])

    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0  # no .blend1 litter
    random.seed(1986)

    # the blanket is dropped first, while the file holds nothing but it and what it lands on
    for step in (things.blanket, shell.build, outside.build, table.build, things.build):
        t = time.time()
        step()
        print('  %s.%s %.1fs' % (step.__module__, step.__name__, time.time() - t), flush=True)
    render.camera()
    render.night_lights()
    render.settings(args.samples, args.scale)

    sc = bpy.context.scene
    if args.crop:
        x0, y0, x1, y1 = [float(v) for v in args.crop.split(',')]
        sc.render.use_border = True
        sc.render.use_crop_to_border = True
        sc.render.border_min_x, sc.render.border_max_x = x0 / 1920, x1 / 1920
        sc.render.border_min_y, sc.render.border_max_y = 1 - y1 / 1200, 1 - y0 / 1200

    raw = os.path.join('/tmp', 'room_raw_%d.png' % os.getpid())
    sc.render.filepath = raw
    if not args.no_blend:
        # the .blend remembers where to render if opened by hand
        sc.render.filepath = '//room_render.png'
        bpy.ops.file.pack_all()  # carry the fonts, so the lettering survives elsewhere
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'room.blend'), compress=True)
        sc.render.filepath = raw
    print('built in %.1fs, %d objects' % (time.time() - t0, len(sc.objects)), flush=True)
    t1 = time.time()
    bpy.ops.render.render(write_still=True)
    print('rendered in %.1fs' % (time.time() - t1), flush=True)
    render.post(raw, args.out)
    os.remove(raw)
    print('wrote', args.out, 'total %.1fs' % (time.time() - t0))


if __name__ == '__main__':
    main()
