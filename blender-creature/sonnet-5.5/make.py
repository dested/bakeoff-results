"""Build the fen rootler from an empty file: creature.blend, creature.glb, still.png, walk.mp4.

    blender --background --factory-startup --python make.py [-- options]

options: --only blend,glb,still,video   --preview (small, few samples)   --frames 1,40,200
"""
import os
import sys
import time

sys.dont_write_bytecode = True
# Cycles sizes its GPU path state for a whole 4090; half is plenty here and leaves the card some room
os.environ.setdefault('CYCLES_CONCURRENT_STATES_FACTOR', '0.5')
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, 'src'))

import bpy  # noqa: E402

import creature  # noqa: E402
import export  # noqa: E402
import fen  # noqa: E402
import film  # noqa: E402
import walk  # noqa: E402

T0 = time.time()


def log(msg):
    print('[make %6.1fs] %s' % (time.time() - T0, msg), flush=True)


def options():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    opt = {'only': ['blend', 'glb', 'still', 'video'], 'preview': False, 'frames': None, 'out': HERE}
    i = 0
    while i < len(argv):
        a = argv[i]
        if a == '--only':
            opt['only'] = argv[i + 1].split(',')
            i += 1
        elif a == '--preview':
            opt['preview'] = True
        elif a == '--frames':
            opt['frames'] = [int(f) for f in argv[i + 1].split(',')]
            i += 1
        elif a == '--out':
            opt['out'] = os.path.abspath(argv[i + 1])
            i += 1
        else:
            raise SystemExit('unknown option ' + a)
        i += 1
    return opt


def empty_file():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def main():
    opt = options()
    out = opt['out']
    os.makedirs(out, exist_ok=True)
    empty_file()
    scene = bpy.context.scene
    scene.name = 'fen'
    scene.render.fps = walk.FPS
    scene.frame_start, scene.frame_end = 1, walk.LAST_FRAME
    scene['stride_frames'] = walk.CYCLE

    animal = creature.build(0.9, log)
    log('animal built')
    walker = walk.Walker(animal.feat)
    walk.bake(animal.arm, walker)
    log('walk baked: max leg extension %.3f' % max(walker.max_reach.values()))
    fen.build()
    film.film_camera(walk.LAST_FRAME)
    film.settings(scene, 1280, 720, 64)
    scene.frame_set(1)
    log('scene dressed')

    blend = os.path.join(out, 'creature.blend')
    if 'blend' in opt['only']:
        bpy.context.preferences.filepaths.save_version = 0  # no creature.blend1 left behind
        bpy.ops.wm.save_as_mainfile(filepath=blend, compress=True)
        log('saved creature.blend')
    if 'glb' in opt['only']:
        export.glb(animal, os.path.join(out, 'creature.glb'))
        log('saved creature.glb')

    # the still and film add looks and blinks on top of the pure walk saved above
    if 'still' in opt['only']:
        export.render_still(animal, walker, os.path.join(out, 'still.png'), opt['preview'])
        log('rendered still.png')
    if 'video' in opt['only']:
        walk.bake(animal.arm, walker, life=film.acting, action_name='walk_film')
        film.clods(walker)
        export.render_video(os.path.join(out, 'walk.mp4'), opt['preview'], opt['frames'], log)
        log('done')


if __name__ == '__main__':
    main()
