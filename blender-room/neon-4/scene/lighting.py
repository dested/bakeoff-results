"""Lighting, atmosphere, camera, Cycles CUDA configuration, and subtle Blender 5.2 compositing.

Light tells the story:
- ONE MAIN SOURCE: Low golden dawn sun slashing diagonally through the tall left casement window.
- ANSWERING LIGHTS:
  1. Cool blue-slate morning sky ambient entering through the same window (Cycles Light Portal).
  2. Intimate warm tungsten brass desk lamp LEFT SWITCHED ON over the vanity (she worked all night!).
  3. Crisp cool vertical blade of morning stairwell light spilling through the slightly ajar right exit door.
  4. Subtle volumetric sunlit dust haze + tiny suspended 3D dust motes catching only the dawn sunbeam.
"""

import math
import random
import bpy
import bmesh
from mathutils import Vector, Euler
from .utils import link_obj, make_mesh_object
from .architecture import ROOM_X_MIN, ROOM_X_MAX, ROOM_Y_MIN, ROOM_Y_MAX, ROOM_Z_MAX, WIN_Y0, WIN_Y1, WIN_Z0, WIN_Z1, DOOR_Y0, DOOR_Y1, DOOR_Z1


def setup_world_and_lights(mats, col="Lighting"):
    scene = bpy.context.scene

    # 1. WORLD: Cool dawn skylight outside the room (so shadows naturally take a tender slate-blue cast!)
    world = scene.world
    if world is None:
        world = bpy.data.worlds.new("DawnWorld")
        scene.world = world
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    sky = nt.nodes.new("ShaderNodeTexSky")
    sky.sky_type = 'MULTIPLE_SCATTERING'
    sky.sun_disc = False  # We use an explicit physical Sun light for exact architectural beam aiming!
    sky.sun_elevation = math.radians(8.0)
    sky.sun_rotation = math.radians(-108.0)
    sky.air_density = 1.4
    sky.aerosol_density = 1.8
    sky.ozone_density = 1.6
    bg.inputs["Strength"].default_value = 0.28
    nt.links.new(sky.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    # 2. MAIN LIGHT SOURCE: Low golden 5:42 AM dawn sun (17.5° elevation) slashing diagonally
    #    from left window -> across walnut vanity tabletop -> hero floor pointe shoes -> hanging shoe timeline!
    sun_data = bpy.data.lights.new("DawnSun", type='SUN')
    sun_data.energy = 15.5
    sun_data.color = (1.0, 0.72, 0.39)  # Rich golden-amber early sunrise!
    sun_data.angle = math.radians(1.35)
    sun_obj = bpy.data.objects.new("DawnSun", sun_data)
    sun_dir = Vector((0.91, 0.21, -0.31)).normalized()
    sun_obj.rotation_euler = sun_dir.to_track_quat('-Z', 'Y').to_euler()
    sun_obj.location = (-6.0, 0.5, 4.0)
    link_obj(sun_obj, col)

    # 3. WINDOW LIGHT PORTAL (guides Cycles sky sampling cleanly through the tall window!)
    portal_data = bpy.data.lights.new("WindowSkyPortal", type='AREA')
    portal_data.shape = 'RECTANGLE'
    portal_data.size = WIN_Y1 - WIN_Y0 - 0.08
    portal_data.size_y = WIN_Z1 - WIN_Z0 - 0.08
    portal_data.cycles.is_portal = True
    portal_obj = bpy.data.objects.new("WindowSkyPortal", portal_data)
    portal_obj.location = (ROOM_X_MIN - 0.28, (WIN_Y0 + WIN_Y1) * 0.5, (WIN_Z0 + WIN_Z1) * 0.5)
    portal_obj.rotation_euler = (0.0, math.radians(-90.0), 0.0)  # +X inward
    link_obj(portal_obj, col)

    # Subtle cool dawn sky bounce fill just outside window (lets golden DawnSun dominate as the ONE main source!)
    sky_fill = bpy.data.lights.new("WindowSkyBounce", type='AREA')
    sky_fill.shape = 'RECTANGLE'
    sky_fill.size = WIN_Y1 - WIN_Y0
    sky_fill.size_y = WIN_Z1 - WIN_Z0
    sky_fill.energy = 28.0
    sky_fill.color = (0.58, 0.74, 1.0)
    sky_fill.spread = math.radians(115.0)
    sf_obj = bpy.data.objects.new("WindowSkyBounce", sky_fill)
    sf_obj.location = (ROOM_X_MIN - 0.45, (WIN_Y0 + WIN_Y1) * 0.5, (WIN_Z0 + WIN_Z1) * 0.5)
    sf_obj.rotation_euler = (0.0, math.radians(-90.0), 0.0)
    link_obj(sf_obj, col)

    # 4. ANSWERING LIGHT A: Crisp cool stairwell morning light slicing through the ajar right door!
    hall_data = bpy.data.lights.new("HallwayMorningLight", type='AREA')
    hall_data.shape = 'RECTANGLE'
    hall_data.size = 0.78
    hall_data.size_y = 2.00
    hall_data.energy = 235.0
    hall_data.color = (0.64, 0.81, 1.0)  # Crisp cool corridor daylight answering golden dawn sun!
    hall_data.spread = math.radians(52.0)
    hall_obj = bpy.data.objects.new("HallwayMorningLight", hall_data)
    hall_obj.location = (ROOM_X_MAX + 1.15, (DOOR_Y0 + DOOR_Y1) * 0.5 - 0.16, 1.30)
    hall_dir = Vector((-1.0, -0.26, -0.32)).normalized()
    hall_obj.rotation_euler = hall_dir.to_track_quat('-Z', 'Y').to_euler()
    link_obj(hall_obj, col)

    # 5. LOCALIZED VOLUMETRIC DUST HAZE (low density + strong forward anisotropy so golden sunbeam glows!)
    vol_mat = bpy.data.materials.new("SunbeamDustVolume")
    vnt = vol_mat.node_tree
    vnt.nodes.clear()
    vout = vnt.nodes.new("ShaderNodeOutputMaterial")
    pvol = vnt.nodes.new("ShaderNodeVolumePrincipled")
    pvol.inputs["Color"].default_value = (1.0, 0.90, 0.72, 1.0)
    pvol.inputs["Density"].default_value = 0.0105
    pvol.inputs["Anisotropy"].default_value = 0.78
    vnt.links.new(pvol.outputs["Volume"], vout.inputs["Volume"])

    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(ROOM_X_MAX - ROOM_X_MIN - 0.12, ROOM_Y_MAX - 0.15, ROOM_Z_MAX - 0.15), verts=bm.verts)
    vol_obj = make_mesh_object(
        "SunbeamVolumeBox",
        bm,
        mat=vol_mat,
        col=col,
        smooth=False,
        location=((ROOM_X_MIN + ROOM_X_MAX) * 0.5, (0.05 + ROOM_Y_MAX) * 0.5, ROOM_Z_MAX * 0.5),
    )
    vol_obj.visible_shadow = False

    # 6. SUSPENDED 3D SUNLIT DUST MOTES (ultra-delicate non-emissive specks high in the sunbeam, away from mirror!)
    rng = random.Random(777)
    bm_motes = bmesh.new()
    sun_ray = Vector((0.91, 0.21, -0.31)).normalized()
    for _ in range(130):
        wy = rng.uniform(WIN_Y0 + 0.14, WIN_Y1 - 0.14)
        wz = rng.uniform(WIN_Z0 + 0.30, WIN_Z1 - 0.18)
        t = rng.uniform(0.35, 2.75)
        pos = Vector((ROOM_X_MIN, wy, wz)) + sun_ray * t
        if ROOM_X_MIN + 0.18 < pos.x < ROOM_X_MAX - 0.35 and 0.55 < pos.y < 3.35 and 0.92 < pos.z < 2.55:
            rad = rng.uniform(0.0005, 0.0011)
            ret = bmesh.ops.create_icosphere(bm_motes, subdivisions=1, radius=rad)
            bmesh.ops.translate(bm_motes, vec=pos, verts=ret["verts"])
    motes_obj = make_mesh_object("SunlitDustMotes", bm_motes, mat=mats["dust_mote"], col=col, smooth=True)
    motes_obj.visible_shadow = False


def add_desk_lamp_light(lamp_bulb_world_pos, col="Lighting"):
    """Intimate warm tungsten light inside the vintage brass desk lamp left switched ON."""
    light_data = bpy.data.lights.new("DeskLampWarmBulb", type='SPOT')
    light_data.energy = 26.0
    light_data.color = (1.0, 0.56, 0.20)  # Deep cozy 2300K tungsten answering the cleaner sunrise!
    light_data.shadow_soft_size = 0.025
    light_data.spot_size = math.radians(108.0)
    light_data.spot_blend = 0.55
    light_obj = bpy.data.objects.new("DeskLampWarmBulb", light_data)
    light_obj.location = lamp_bulb_world_pos
    # Aim softly downward & slightly toward the severed braid and shears
    aim_dir = Vector((0.28, -0.10, -0.95)).normalized()
    light_obj.rotation_euler = aim_dir.to_track_quat('-Z', 'Y').to_euler()
    link_obj(light_obj, col)

    # Small point bounce inside the green enamel shade so the lamp rim & inner brass glow warmly
    pt_data = bpy.data.lights.new("DeskLampShadeFill", type='POINT')
    pt_data.energy = 3.5
    pt_data.color = (1.0, 0.62, 0.25)
    pt_data.shadow_soft_size = 0.018
    pt_obj = bpy.data.objects.new("DeskLampShadeFill", pt_data)
    pt_obj.location = Vector(lamp_bulb_world_pos) + Vector((0, 0, -0.015))
    link_obj(pt_obj, col)


def setup_camera(location=(0.30, -1.35, 1.34), target=(-0.18, 2.35, 0.96), lens=29.0, fstop=4.5, col="Lighting"):
    scene = bpy.context.scene
    cam_data = bpy.data.cameras.new("RoomCamera")
    cam_data.lens = lens
    cam_data.sensor_width = 36.0
    cam_data.clip_start = 0.05
    cam_data.clip_end = 100.0
    # Subtle natural photographic depth of field focused right on the hero vanity & chair!
    cam_data.dof.use_dof = True
    cam_data.dof.focus_distance = (Vector((-0.65, 1.05, 0.76)) - Vector(location)).length
    cam_data.dof.aperture_fstop = fstop

    cam_obj = bpy.data.objects.new("RoomCamera", cam_data)
    cam_obj.location = location
    direction = (Vector(target) - Vector(location)).normalized()
    cam_obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    link_obj(cam_obj, col)
    scene.camera = cam_obj
    return cam_obj


def setup_render_and_compositor(res_x=1920, res_y=1200, samples=256, exposure=0.25):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'

    # Configure RTX 4090 CUDA explicitly (OptiX is unavailable here)
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'CUDA'
    prefs.get_devices()
    gpu_found = False
    for dev in prefs.devices:
        if dev.type == 'CUDA':
            dev.use = True
            gpu_found = True
        else:
            dev.use = False
    scene.cycles.device = 'GPU' if gpu_found else 'CPU'

    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.008 if samples >= 256 else 0.015
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = 'OPENIMAGEDENOISE'
    scene.cycles.denoising_input_passes = 'RGB_ALBEDO_NORMAL'

    # Light path bounces (rich interior GI, glass + mirror reflections, restrained firefly clamp)
    scene.cycles.max_bounces = 10
    scene.cycles.diffuse_bounces = 5
    scene.cycles.glossy_bounces = 5
    scene.cycles.transmission_bounces = 8
    scene.cycles.transparent_max_bounces = 10
    scene.cycles.volume_bounces = 1
    scene.cycles.sample_clamp_direct = 14.0
    scene.cycles.sample_clamp_indirect = 5.0
    scene.cycles.caustics_reflective = False
    scene.cycles.caustics_refractive = False

    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.image_settings.color_depth = '8'
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = 8

    # AgX Cinematic Color Management
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.view_settings.exposure = exposure
    scene.view_settings.gamma = 1.0

    # Subtle Blender 5.2 Compositor: gentle sunlit Fog Glow bloom on window & lamp highlights
    scene.render.use_compositing = True
    ng = bpy.data.node_groups.new("RoomCompositor", "CompositorNodeTree")
    ng.interface.new_socket(name="Image", in_out='OUTPUT', socket_type='NodeSocketColor')
    scene.compositing_node_group = ng

    rl = ng.nodes.new("CompositorNodeRLayers")
    rl.location = (-300, 0)

    glare = ng.nodes.new("CompositorNodeGlare")
    glare.location = (0, 0)
    glare.inputs["Type"].default_value = 'Fog Glow'
    glare.inputs["Quality"].default_value = 'High'
    glare.inputs["Threshold"].default_value = 2.4
    glare.inputs["Strength"].default_value = 0.22
    glare.inputs["Size"].default_value = 0.65

    out = ng.nodes.new("NodeGroupOutput")
    out.location = (300, 0)

    ng.links.new(rl.outputs["Image"], glare.inputs["Image"])
    ng.links.new(glare.outputs["Image"], out.inputs["Image"])
