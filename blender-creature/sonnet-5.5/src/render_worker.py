"""Renders every n-th film frame: blender -b film.blend --python render_worker.py -- k n outdir samples budget"""
import os
import sys
import time

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402

import film  # noqa: E402


def main():
    a = sys.argv[sys.argv.index('--') + 1:]
    k, outdir, samples, budget, scale = int(a[0]), a[2], int(a[3]), float(a[4]), int(a[5])
    scene = bpy.context.scene
    scene.camera = bpy.data.objects['film_cam']
    film.settings(scene, 1280, 720, samples)
    scene.cycles.time_limit = 6.0  # sampling seconds per frame at most, however busy the GPU is
    scene.cycles.debug_use_hair_bvh = False
    scene.cycles.debug_use_compact_bvh = False
    scene.render.resolution_percentage = scale
    with open(os.path.join(outdir, 'frames_%d.txt' % k)) as fh:
        frames = [int(x) for x in fh.read().split()]
    start = time.time()
    for i, f in enumerate(frames):
        t = time.time()
        scene.frame_set(f)
        scene.render.filepath = os.path.join(outdir, 'f%04d.png' % f)
        bpy.ops.render.render(write_still=True)
        dt = time.time() - t
        if i >= 2 and i % 12 == 2:
            left = len(frames) - i - 1
            projected = (time.time() - start) + left * dt
            if projected > budget and scene.cycles.samples > 16:
                scene.cycles.samples = max(16, int(scene.cycles.samples * max(0.6, budget / projected)))
            print('WORKER %d: %d/%d, %.1fs/frame, projected %.0fs, samples %d'
                  % (k, i + 1, len(frames), dt, projected, scene.cycles.samples), flush=True)


main()
