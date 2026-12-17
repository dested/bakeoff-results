"""Entry point: builds 'A room somebody just left' from an empty Blender scene
and writes room.blend and room.png (1920x1200).

Run headless:
    blender --background --python make.py
Fast preview / diagnostic close-ups:
    blender --background --python make.py -- --preview
    blender --background --python make.py -- --closeup vanity
    blender --background --python make.py -- --closeup shoes
    blender --background --python make.py -- --closeup backwall
"""

import os
import sys
import time
import argparse

# Ensure sibling `scene/` package is importable regardless of current working directory
THIS_DIR = os.path.dirname(os.path.abspath(__file__))
if THIS_DIR not in sys.path:
    sys.path.insert(0, THIS_DIR)

import bpy
from mathutils import Vector

from scene.utils import clear_scene
from scene.materials import build_materials
from scene.architecture import build_architecture
from scene.hero_vanity import build_vanity_cluster
from scene.dance_studio import build_dance_studio
from scene.props_story import build_story_props
from scene.lighting import (
    setup_world_and_lights,
    add_desk_lamp_light,
    setup_camera,
    setup_render_and_compositor,
)


def parse_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1:]
    else:
        argv = []
    parser = argparse.ArgumentParser()
    parser.add_argument("--preview", action="store_true", help="Fast 960x600 64-sample preview into /tmp/preview.png")
    parser.add_argument("--medium", action="store_true", help="Medium 1280x800 128-sample check into /tmp/medium.png")
    parser.add_argument("--closeup", type=str, default=None, choices=["vanity", "shoes", "backwall", "pegrail"],
                        help="Render tight diagnostic close-up into /tmp/closeup_<name>.png")
    parser.add_argument("--samples", type=int, default=None, help="Override render sample count")
    parser.add_argument("--out", type=str, default=None, help="Override output PNG path")
    parser.add_argument("--no-save", action="store_true", help="Skip writing room.blend")
    return parser.parse_args(argv)


def build_room_scene():
    t0 = time.time()
    clear_scene()
    mats = build_materials()
    build_architecture(mats)
    bulb_world = build_vanity_cluster(mats)
    build_dance_studio(mats)
    build_story_props(mats)
    setup_world_and_lights(mats)
    add_desk_lamp_light(bulb_world)
    cam = setup_camera(
        location=(0.14, -1.08, 1.52),
        target=(-0.12, 2.35, 0.94),
        lens=26.5,
        fstop=6.3,
    )
    print(f"[make.py] Built full scene ({len(bpy.data.objects)} objects, {len(bpy.data.materials)} materials) in {time.time() - t0:.2f}s")
    return cam


def aim_closeup(cam, mode):
    presets = {
        "vanity":   ((-0.28, 0.24, 1.18), (-0.84, 1.04, 0.77), 45.0, 5.6),
        "shoes":    ((0.92, 1.04, 0.56), (0.44, 1.78, 0.08), 46.0, 5.6),
        "backwall": ((0.15, 1.55, 1.38), (-0.05, 4.18, 1.32), 34.0, 8.0),
        "pegrail":  ((0.15, 1.70, 1.48), (1.82, 2.55, 1.32), 34.0, 8.0),
    }
    loc, tgt, lens, fstop = presets[mode]
    cam.location = loc
    cam.data.lens = lens
    cam.data.dof.focus_distance = (Vector(tgt) - Vector(loc)).length
    cam.data.dof.aperture_fstop = fstop
    direction = (Vector(tgt) - Vector(loc)).normalized()
    cam.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()


def main():
    args = parse_args()
    t_start = time.time()
    cam = build_room_scene()

    if args.closeup:
        aim_closeup(cam, args.closeup)
        res_x, res_y, samples = 960, 600, args.samples or 64
        out_png = args.out or f"/tmp/closeup_{args.closeup}.png"
        save_blend = False
    elif args.preview:
        res_x, res_y, samples = 960, 600, args.samples or 64
        out_png = args.out or "/tmp/preview.png"
        save_blend = False
    elif args.medium:
        res_x, res_y, samples = 1280, 800, args.samples or 128
        out_png = args.out or "/tmp/medium.png"
        save_blend = False
    else:
        # Final production render: 1920x1200 high-sample Cycles CUDA
        res_x, res_y, samples = 1920, 1200, args.samples or 448
        out_png = args.out or os.path.join(THIS_DIR, "room.png")
        save_blend = not args.no_save

    setup_render_and_compositor(res_x=res_x, res_y=res_y, samples=samples, exposure=0.28)
    bpy.context.scene.render.filepath = out_png

    if save_blend:
        blend_path = os.path.join(THIS_DIR, "room.blend")
        bpy.ops.wm.save_as_mainfile(filepath=blend_path, compress=True)
        sz_mb = os.path.getsize(blend_path) / (1024 * 1024)
        print(f"[make.py] Saved {blend_path} ({sz_mb:.2f} MB)")

    t_r0 = time.time()
    bpy.ops.render.render(write_still=True)
    print(f"[make.py] Rendered {out_png} ({res_x}x{res_y} @ {samples} spp) in {time.time() - t_r0:.1f}s (total {time.time() - t_start:.1f}s)")


if __name__ == "__main__":
    main()
