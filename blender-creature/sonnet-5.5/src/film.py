"""Cameras, render settings, and the small non-cyclic acting layered on for the film and still."""
import math

import bpy
import numpy as np
from mathutils import Vector

import anatomy
import walk

CUT = 151            # side view up to here, three-quarter view from here
VIDEO_FRAMES = 300   # ten seconds at 30 fps


def ease(f, a, b, c, d):
    """0 -> 1 between frames a..b, hold, 1 -> 0 between c..d."""
    def s(x):
        x = min(max(x, 0.0), 1.0)
        return x * x * (3 - 2 * x)

    return s((f - a) / max(b - a, 1)) - s((f - c) / max(d - c, 1))


def acting(f):
    """Looks, blinks and ear flicks on top of the walk. Only head, neck, ears, eyes and lids move."""
    out = {}
    # side view: nose into the peat, three sideways shoves to turn up a tuber, head up, chew
    down = ease(f, 40, 64, 100, 122)
    shove = ease(f, 64, 70, 96, 102)
    dig = math.sin(2 * math.pi * (f - 67) / 12.0)
    out['neck_pitch'] = 0.585 * down + 0.050 * shove * abs(dig)
    out['head_pitch'] = 0.12 * down - 0.07 * shove * abs(dig)
    out['look_yaw'] = 0.20 * shove * dig
    out['look_roll'] = 0.16 * shove * dig
    out['tail_lift'] = 0.10 * ease(f, 56, 72, 100, 118)
    chewing = ease(f, 108, 114, 138, 148)
    out['jaw'] = 0.13 * chewing * max(0.0, math.sin((f - 108) * 0.95)) + 0.04 * shove
    out['neck_pitch'] += -0.08 * ease(f, 104, 120, 134, 148)
    # three-quarter view: it notices the camera, holds the look, walks on
    look = ease(f, 184, 203, 246, 270)
    out['look_yaw'] += -0.50 * look
    out['look_roll'] += 0.10 * ease(f, 199, 215, 238, 256)
    out['neck_pitch'] += -0.07 * look
    out['eye_yaw'] = -0.22 * ease(f, 178, 186, 250, 262)
    # the eyes never stay put: quick little saccades between fixations
    for start, stop, yaw, pitch in ((8, 30, 0.16, -0.08), (132, 150, -0.18, 0.06), (156, 176, 0.14, 0.05),
                                    (216, 226, -0.08, -0.06), (262, 282, 0.18, -0.05), (288, 298, -0.12, 0.04)):
        e = ease(f, start, start + 2, stop, stop + 2)
        out['eye_yaw'] += yaw * e
        out['eye_pitch'] = out.get('eye_pitch', 0.0) + pitch * e
    out['jaw'] += 0.10 * ease(f, 210, 214, 218, 228)  # the mouth opens on the chuff
    out['ear_back_R'] = -0.28 * ease(f, 180, 188, 240, 260)
    out['ear_back_L'] = -0.22 * ease(f, 184, 192, 236, 256)
    for start, key, amp in ((20, 'ear_back_R', 0.7), (28, 'ear_back_R', 0.5), (139, 'ear_back_L', 0.65),
                            (164, 'ear_out_R', 0.45), (219, 'ear_back_R', 0.55), (276, 'ear_back_L', 0.7),
                            (284, 'ear_back_L', 0.5)):
        out[key] = out.get(key, 0.0) + amp * ease(f, start, start + 3, start + 4, start + 11)
    blink = 0.0
    for b in (16, 56, 118, 160, 190, 228, 235, 268, 290):
        blink = max(blink, ease(f, b - 3, b, b + 1, b + 5))
    out['blink'] = blink
    return out


def clods(walker, seed=11):
    """Crumbs of peat flicked aside by each shove of the snout: thrown, dropped, left behind."""
    import bmesh
    rng = np.random.RandomState(seed)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.0)
    for v in bm.verts:
        v.co *= 0.7 + 0.6 * rng.rand()
    mesh = bpy.data.meshes.new('clod')
    bm.to_mesh(mesh)
    bm.free()
    mat = bpy.data.materials.new('clod')
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.035, 0.022, 0.012, 1)
    bsdf.inputs['Roughness'].default_value = 0.6
    mesh.materials.append(mat)
    nose_rest = anatomy.H((0.825, 0.0, 0.415))
    col = bpy.data.collections['fen']
    for start in (70, 76, 82, 88, 94):
        M = walker.pose((start - 1) / walk.FPS, acting(start))['snout']
        nose = M[:3, :3] @ nose_rest + M[:3, 3]
        side = 1.0 if math.sin(2 * math.pi * (start - 67) / 12.0) > 0 else -1.0
        for _ in range(9):
            r = 0.004 + 0.010 * rng.rand() ** 2
            p = np.array([nose[0] + rng.uniform(-0.04, 0.05), nose[1] + rng.uniform(-0.04, 0.04), r])
            vel = np.array([rng.uniform(0.0, 0.7), side * rng.uniform(0.25, 0.85), rng.uniform(0.6, 1.5)])
            ob = bpy.data.objects.new('clod', mesh)
            ob.scale = (r, r, r * 0.75)
            col.objects.link(ob)
            ob.hide_render = True
            ob.keyframe_insert('hide_render', frame=1)
            ob.hide_render = False
            born = start + rng.randint(0, 3)
            ob.keyframe_insert('hide_render', frame=born)
            for k in range(0, 16):
                t = k / walk.FPS
                z = p[2] + vel[2] * t - 4.9 * t * t
                landed = z <= r * 0.6 and k > 0
                ob.location = (p[0] + vel[0] * t, p[1] + vel[1] * t, r * 0.6 if landed else max(z, r * 0.6))
                ob.rotation_euler = (rng.rand() * 0.4 + k * 0.5, k * 0.3, rng.rand())
                ob.keyframe_insert('location', frame=born + k)
                ob.keyframe_insert('rotation_euler', frame=born + k)
                if landed:
                    break


def camera_at(f):
    """(position, target, focal length, f-stop) for a frame of the film."""
    x = walk.SPEED * (f - 1) / walk.FPS
    if f < CUT:
        u = (f - 1) / (CUT - 1)
        pos = Vector((x + 0.30 - 0.25 * u, -4.1 + 0.20 * u, 0.66))
        tgt = Vector((x + 0.02, 0.0, 0.365))
        return pos, tgt, 72.0, 3.2
    u = (f - CUT) / (VIDEO_FRAMES - CUT)
    ang = math.radians(44 - 9 * u)         # measured from straight ahead
    dist = 3.40 - 0.20 * u
    pos = Vector((x + 0.14 + dist * math.cos(ang), -dist * math.sin(ang), 0.82 - 0.06 * u))
    tgt = Vector((x + 0.10, 0.0, 0.325))
    return pos, tgt, 68.0, 2.8


def place(cam, pos, tgt, lens, fstop):
    cam.location = pos
    cam.rotation_euler = (tgt - pos).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = lens
    cam.data.dof.use_dof = True
    cam.data.dof.focus_distance = (tgt - pos).length - 0.12
    cam.data.dof.aperture_fstop = fstop


def film_camera(last_frame):
    data = bpy.data.cameras.new('film_cam')
    cam = bpy.data.objects.new('film_cam', data)
    bpy.context.scene.collection.objects.link(cam)
    bpy.context.scene.camera = cam
    for f in range(1, last_frame + 1):
        place(cam, *camera_at(min(f, VIDEO_FRAMES)) if f <= VIDEO_FRAMES else _beyond(f))
        for path in ('location', 'rotation_euler'):
            cam.keyframe_insert(path, frame=f)
        data.keyframe_insert('lens', frame=f)
        data.dof.keyframe_insert('focus_distance', frame=f)
        data.dof.keyframe_insert('aperture_fstop', frame=f)
    return cam


def _beyond(f):
    pos, tgt, lens, fstop = camera_at(VIDEO_FRAMES)
    d = Vector((walk.SPEED * (f - VIDEO_FRAMES) / walk.FPS, 0, 0))
    return pos + d, tgt + d, lens, fstop


def use_gpu(scene):
    prefs = bpy.context.preferences.addons['cycles'].preferences
    found = False
    for kind in ('OPTIX', 'CUDA'):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
        except Exception:
            continue
        gpus = [d for d in prefs.devices if d.type == kind]
        if gpus:
            for d in prefs.devices:
                d.use = d.type == kind
            found = True
            break
    scene.cycles.device = 'GPU' if found else 'CPU'
    return found


def settings(scene, width, height, samples):
    scene.render.engine = 'CYCLES'
    gpu = use_gpu(scene)
    cy = scene.cycles
    cy.samples = samples
    cy.use_adaptive_sampling = True
    cy.adaptive_threshold = 0.025
    cy.use_denoising = True
    cy.denoiser = 'OPENIMAGEDENOISE'
    cy.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    cy.denoising_prefilter = 'ACCURATE'
    cy.denoising_use_gpu = gpu
    cy.max_bounces = 6
    cy.diffuse_bounces = 3
    cy.glossy_bounces = 3
    cy.transmission_bounces = 4
    cy.transparent_max_bounces = 16
    cy.sample_clamp_indirect = 4.0
    scene.cycles_curves.shape = 'RIBBONS'
    scene.render.use_persistent_data = True
    scene.render.resolution_x, scene.render.resolution_y = width, height
    scene.render.resolution_percentage = 100
    scene.render.fps = walk.FPS
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.view_settings.exposure = 0.28
