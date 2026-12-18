"""GLB export and the two renders."""
import os
import shutil
import subprocess
import tempfile
import time

import bpy
from mathutils import Vector

import film
import look
import sound
import walk


def glb(animal, path):
    """Skin, accessories, rig and the walk. Hair curves do not exist in glTF, so they stay behind."""
    scene = bpy.context.scene
    meshes = [o for o in animal.collection.objects if o.type == 'MESH']
    made, original = {}, {}
    for ob in meshes:
        mat = ob.data.materials[0]
        rough = 0.6 if mat.name.startswith(('rootler_hide', 'rootler_lid')) else \
            mat.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value
        key = mat.name
        if key not in made:
            made[key] = look.export_material(key + '_glb', rough)
        original[ob.name] = mat
        ob.data.materials[0] = made[key]
    hidden = []
    fen_col = bpy.data.collections.get('fen')
    for ob in (list(fen_col.objects) if fen_col else []) + ([animal.hair] if animal.hair else []):
        if not ob.hide_viewport:
            ob.hide_viewport = True
            hidden.append(ob)
    bpy.ops.object.select_all(action='DESELECT')
    for ob in meshes + [animal.arm]:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = animal.arm
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', use_selection=True, export_apply=False,
        export_animations=True, export_animation_mode='ACTIVE_ACTIONS', export_nla_strips_merged_animation_name='walk',
        export_frame_range=True,
        export_force_sampling=True, export_optimize_animation_size=False, export_skins=True,
        export_all_influences=False, export_yup=True, export_cameras=False, export_lights=False,
        export_vertex_color='MATERIAL', export_morph=False, export_def_bones=False, export_texcoords=False,
    )
    for ob in hidden:
        ob.hide_viewport = False
    for ob in meshes:
        ob.data.materials[0] = original[ob.name]
    for m in made.values():
        bpy.data.materials.remove(m)
    scene.frame_set(1)


STILL_FRAME = 17  # near forepaw raised mid-swing


def render_still(animal, walker, path, preview=False):
    """1600x1200 portrait: a three-quarter pose with its eyes on the viewer."""
    scene = bpy.context.scene
    x = walk.SPEED * (STILL_FRAME - 1) / walk.FPS

    def acting(f):
        return {'look_yaw': -0.42, 'look_roll': 0.07, 'eye_yaw': -0.20, 'neck_pitch': -0.05,
                'ear_back_R': -0.22, 'ear_back_L': -0.18, 'blink': 0.06}

    walk.bake(animal.arm, walker, STILL_FRAME, STILL_FRAME, life=acting, action_name='portrait')
    cam_data = bpy.data.cameras.new('still_cam')
    cam = bpy.data.objects.new('still_cam', cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam
    pos = Vector((x + 2.33, -2.05, 0.72))
    tgt = Vector((x + 0.13, 0.0, 0.372))
    film.place(cam, pos, tgt, 75.0, 2.8)
    film.settings(scene, 1600, 1200, 48 if preview else 128)
    scene.cycles.adaptive_threshold = 0.012
    scene.cycles.time_limit = 150.0  # bounded even on a busy GPU; the denoiser covers the difference
    if preview:
        scene.render.resolution_percentage = 50
    scene.frame_set(STILL_FRAME)
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam)


def free_gpu_mb():
    try:
        out = subprocess.run(['nvidia-smi', '--query-gpu=memory.free', '--format=csv,noheader,nounits'],
                             capture_output=True, text=True, timeout=20, check=True).stdout
        return int(out.split()[0])
    except Exception:
        return None


def render_video(path, preview=False, only=None, log=print, budget=15 * 60, workers=None):
    """Film frames are rendered by several Blender processes at once (rebuilding the BVH for the
    moving coat is CPU work, so they overlap well), then encoded with ffmpeg."""
    tmp = tempfile.mkdtemp(prefix='rootler_frames_')
    film_blend = os.path.join(tmp, 'film.blend')
    bpy.ops.wm.save_as_mainfile(filepath=film_blend, copy=True, compress=False)
    bpy.ops.wm.read_factory_settings(use_empty=True)  # give the memory back before starting workers
    frames = only or list(range(1, film.VIDEO_FRAMES + 1))
    if workers is None:  # each worker wants about 2.3 GB of GPU memory; keep a margin, or Cycles spills and crawls
        free = free_gpu_mb()
        workers = 3 if free is None else max(1, min(3, (free - 1500) // 2500))
        log('%d render workers (free GPU memory: %s MB)' % (workers, free))
    workers = min(workers, len(frames))
    blender = bpy.app.binary_path
    script = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'render_worker.py')
    threads = str(max(2, 8 // workers))
    # Cycles sizes its GPU path state for a whole 4090 by default; a quarter is plenty for 720p
    env = dict(os.environ, CYCLES_CONCURRENT_STATES_FACTOR='0.25')
    procs = []
    start = time.time()
    for k in range(workers):
        with open(os.path.join(tmp, 'frames_%d.txt' % k), 'w') as fh:
            fh.write(' '.join(map(str, frames[k::workers])))
        out = open(os.path.join(tmp, 'worker_%d.log' % k), 'w')
        procs.append(subprocess.Popen(
            [blender, '-t', threads, '--background', '--factory-startup', film_blend, '--python-exit-code', '1',
             '--python', script, '--', str(k), str(workers), tmp, '24' if preview else '36', str(budget),
             '50' if preview else '100'], stdout=out, stderr=subprocess.STDOUT, env=env))
        time.sleep(2)
    seen = set()
    while any(p.poll() is None for p in procs):
        time.sleep(5)
        for k in range(workers):
            with open(os.path.join(tmp, 'worker_%d.log' % k), errors='replace') as fh:
                for line in fh:
                    if line.startswith('WORKER') and line not in seen:
                        seen.add(line)
                        log(line.strip())
    # anything a failed worker left behind is rendered again by a single process
    missing = [f for f in frames if not os.path.exists(os.path.join(tmp, 'f%04d.png' % f))]
    if missing:
        log('re-rendering %d missing frames' % len(missing))
        with open(os.path.join(tmp, 'frames_0.txt'), 'w') as fh:
            fh.write(' '.join(map(str, missing)))
        subprocess.run([blender, '--background', '--factory-startup', film_blend, '--python-exit-code', '1',
                        '--python', script, '--', '0', '1', tmp, '32', str(budget), '100'], check=True,
                       stdout=subprocess.DEVNULL, env=env)
    log('%d frames in %.0fs' % (len(frames), time.time() - start))
    if only:
        for f in frames:
            shutil.copy(os.path.join(tmp, 'f%04d.png' % f), os.path.join(os.path.dirname(path), 'frame_%03d.png' % f))
    else:
        audio = os.path.join(tmp, 'sound.wav')
        sound.write(audio, film.VIDEO_FRAMES / walk.FPS)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(walk.FPS), '-start_number', '1', '-i',
                        os.path.join(tmp, 'f%04d.png'), '-i', audio, '-c:v', 'libx264', '-preset', 'slow', '-crf', '18',
                        '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart',
                        path], check=True)
    shutil.rmtree(tmp)
