"""Rich, 100% procedural Blender 5.2 Cycles materials.

Showcases wood, cloth, glass, skin of paint, dust, aged brass, ceramics, hair,
sheet music paper, and rosin — zero image files anywhere.
"""

import bpy


def _new_mat(name):
    if name in bpy.data.materials:
        bpy.data.materials.remove(bpy.data.materials[name])
    mat = bpy.data.materials.new(name)
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (800, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (450, 0)
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat, nt, bsdf, out


def _add_tex_coord(nt, x=-900, y=0):
    tc = nt.nodes.new("ShaderNodeTexCoord")
    tc.location = (x, y)
    return tc


def _mix_color(nt, a_col, b_col, fac, blend_type='MIX', x=100, y=0):
    m = nt.nodes.new("ShaderNodeMix")
    m.data_type = 'RGBA'
    m.blend_type = blend_type
    m.clamp_factor = True
    m.location = (x, y)
    if isinstance(a_col, tuple):
        m.inputs[6].default_value = a_col
    else:
        nt.links.new(a_col, m.inputs[6])
    if isinstance(b_col, tuple):
        m.inputs[7].default_value = b_col
    else:
        nt.links.new(b_col, m.inputs[7])
    if isinstance(fac, (int, float)):
        m.inputs[0].default_value = fac
    else:
        nt.links.new(fac, m.inputs[0])
    return m.outputs[2]


def _mix_float(nt, a_val, b_val, fac, x=100, y=0):
    m = nt.nodes.new("ShaderNodeMix")
    m.data_type = 'FLOAT'
    m.clamp_factor = True
    m.location = (x, y)
    if isinstance(a_val, (int, float)):
        m.inputs[2].default_value = a_val
    else:
        nt.links.new(a_val, m.inputs[2])
    if isinstance(b_val, (int, float)):
        m.inputs[3].default_value = b_val
    else:
        nt.links.new(b_val, m.inputs[3])
    if isinstance(fac, (int, float)):
        m.inputs[0].default_value = fac
    else:
        nt.links.new(fac, m.inputs[0])
    return m.outputs[0]


def _add_dust_layer(nt, base_color_out, rough_out, strength=0.35, dust_col=(0.56, 0.54, 0.50, 1.0)):
    """Overlay subtle upward-facing dust using Normal.Z + noise."""
    geom = nt.nodes.new("ShaderNodeNewGeometry")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(geom.outputs["Normal"], sep.inputs["Vector"])

    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 9.0
    noise.inputs["Detail"].default_value = 6.0
    noise.inputs["Roughness"].default_value = 0.65
    nt.links.new(geom.outputs["Position"], noise.inputs["Vector"])

    # Normal.Z > 0.65 gets dust modulated by noise
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.62
    ramp.color_ramp.elements[0].color = (0, 0, 0, 1)
    ramp.color_ramp.elements[1].position = 0.96
    ramp.color_ramp.elements[1].color = (1, 1, 1, 1)
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])

    mult1 = nt.nodes.new("ShaderNodeMath")
    mult1.operation = 'MULTIPLY'
    nt.links.new(ramp.outputs["Color"], mult1.inputs[0])
    nt.links.new(noise.outputs["Fac"], mult1.inputs[1])

    mult2 = nt.nodes.new("ShaderNodeMath")
    mult2.operation = 'MULTIPLY'
    mult2.inputs[1].default_value = strength
    nt.links.new(mult1.outputs["Value"], mult2.inputs[0])

    col_out = _mix_color(nt, base_color_out, dust_col, mult2.outputs["Value"])
    r_out = _mix_float(nt, rough_out, 0.90, mult2.outputs["Value"])
    return col_out, r_out


def build_materials():
    """Create and return a dictionary of all procedural room materials."""
    mats = {}

    # ------------------------------------------------------------------
    # 1. WORN OAK FLOORBOARDS (per-plank variation + rosin dust near barre!)
    # ------------------------------------------------------------------
    mat, nt, bsdf, _ = _new_mat("OakFloorboards")
    tc = _add_tex_coord(nt)
    obj_info = nt.nodes.new("ShaderNodeObjectInfo")
    geom = nt.nodes.new("ShaderNodeNewGeometry")

    # Stretch grain along Y (plank length) with per-object random shift
    vec_add = nt.nodes.new("ShaderNodeVectorMath")
    vec_add.operation = 'ADD'
    nt.links.new(tc.outputs["Object"], vec_add.inputs[0])

    comb_rnd = nt.nodes.new("ShaderNodeCombineXYZ")
    mult_rnd = nt.nodes.new("ShaderNodeMath")
    mult_rnd.operation = 'MULTIPLY'
    mult_rnd.inputs[1].default_value = 17.3
    nt.links.new(obj_info.outputs["Random"], mult_rnd.inputs[0])
    nt.links.new(mult_rnd.outputs["Value"], comb_rnd.inputs["X"])
    nt.links.new(mult_rnd.outputs["Value"], comb_rnd.inputs["Y"])
    nt.links.new(comb_rnd.outputs["Vector"], vec_add.inputs[1])

    mapping = nt.nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (12.0, 1.4, 8.0)
    nt.links.new(vec_add.outputs["Vector"], mapping.inputs["Vector"])

    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = 'BANDS'
    wave.bands_direction = 'X'
    wave.wave_profile = 'SAW'
    wave.inputs["Scale"].default_value = 3.2
    wave.inputs["Distortion"].default_value = 6.5
    wave.inputs["Detail"].default_value = 6.0
    wave.inputs["Detail Scale"].default_value = 2.2
    wave.inputs["Detail Roughness"].default_value = 0.65
    nt.links.new(mapping.outputs["Vector"], wave.inputs["Vector"])

    fine = nt.nodes.new("ShaderNodeTexNoise")
    fine.inputs["Scale"].default_value = 48.0
    fine.inputs["Detail"].default_value = 8.0
    fine.inputs["Roughness"].default_value = 0.7
    nt.links.new(mapping.outputs["Vector"], fine.inputs["Vector"])

    grain_mix = _mix_float(nt, wave.outputs["Fac"], fine.outputs["Fac"], 0.25)

    # Honey-chestnut worn oak palette
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.15
    ramp.color_ramp.elements[0].color = (0.085, 0.045, 0.022, 1.0)
    e1 = ramp.color_ramp.elements.new(0.55)
    e1.color = (0.175, 0.098, 0.048, 1.0)
    ramp.color_ramp.elements[2].position = 0.90
    ramp.color_ramp.elements[2].color = (0.245, 0.145, 0.072, 1.0)
    nt.links.new(grain_mix, ramp.inputs["Fac"])

    # Per-plank tint variance
    plank_ramp = nt.nodes.new("ShaderNodeValToRGB")
    plank_ramp.color_ramp.elements[0].position = 0.0
    plank_ramp.color_ramp.elements[0].color = (0.76, 0.73, 0.70, 1.0)
    plank_ramp.color_ramp.elements[1].position = 1.0
    plank_ramp.color_ramp.elements[1].color = (1.18, 1.12, 1.05, 1.0)
    nt.links.new(obj_info.outputs["Random"], plank_ramp.inputs["Fac"])
    wood_col = _mix_color(nt, ramp.outputs["Color"], plank_ramp.outputs["Color"], 1.0, 'MULTIPLY')

    # Rosin dust patch on the floorboards in front of the ballet barre (center x=-0.55, y=3.45)
    dist_rosin = nt.nodes.new("ShaderNodeVectorMath")
    dist_rosin.operation = 'DISTANCE'
    dist_rosin.inputs[1].default_value = (-0.55, 3.45, 0.0)
    nt.links.new(geom.outputs["Position"], dist_rosin.inputs[0])

    rosin_falloff = nt.nodes.new("ShaderNodeMapRange")
    rosin_falloff.inputs["From Min"].default_value = 0.15
    rosin_falloff.inputs["From Max"].default_value = 1.35
    rosin_falloff.inputs["To Min"].default_value = 1.0
    rosin_falloff.inputs["To Max"].default_value = 0.0
    rosin_falloff.clamp = True
    nt.links.new(dist_rosin.outputs["Value"], rosin_falloff.inputs["Value"])

    rosin_noise = nt.nodes.new("ShaderNodeTexNoise")
    rosin_noise.inputs["Scale"].default_value = 3.6
    rosin_noise.inputs["Detail"].default_value = 8.0
    rosin_noise.inputs["Roughness"].default_value = 0.72
    nt.links.new(geom.outputs["Position"], rosin_noise.inputs["Vector"])

    # Swirl/scuff arcs in rosin dust
    scuff_wave = nt.nodes.new("ShaderNodeTexWave")
    scuff_wave.wave_type = 'RINGS'
    scuff_wave.rings_direction = 'Z'
    scuff_wave.inputs["Scale"].default_value = 3.5
    scuff_wave.inputs["Distortion"].default_value = 4.5
    nt.links.new(geom.outputs["Position"], scuff_wave.inputs["Vector"])

    rosin_tex = _mix_float(nt, rosin_noise.outputs["Fac"], scuff_wave.outputs["Fac"], 0.35)
    rosin_mask = nt.nodes.new("ShaderNodeMath")
    rosin_mask.operation = 'MULTIPLY'
    nt.links.new(rosin_falloff.outputs["Result"], rosin_mask.inputs[0])
    nt.links.new(rosin_tex, rosin_mask.inputs[1])

    rosin_amt = nt.nodes.new("ShaderNodeMath")
    rosin_amt.operation = 'MULTIPLY'
    rosin_amt.inputs[1].default_value = 0.72
    nt.links.new(rosin_mask.outputs["Value"], rosin_amt.inputs[0])

    # Crevice AO
    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 8
    ao.inputs["Distance"].default_value = 0.25
    nt.links.new(wood_col, ao.inputs["Color"])
    wood_ao = _mix_color(nt, wood_col, ao.outputs["Color"], 0.55)

    final_floor_col = _mix_color(nt, wood_ao, (0.76, 0.72, 0.64, 1.0), rosin_amt.outputs["Value"])
    nt.links.new(final_floor_col, bsdf.inputs["Base Color"])

    # Varnish roughness: glossy-satin worn wood (0.28..0.46) turning chalky matte (0.88) in rosin zone
    r_map = nt.nodes.new("ShaderNodeMapRange")
    r_map.inputs["From Min"].default_value = 0.0
    r_map.inputs["From Max"].default_value = 1.0
    r_map.inputs["To Min"].default_value = 0.26
    r_map.inputs["To Max"].default_value = 0.48
    nt.links.new(fine.outputs["Fac"], r_map.inputs["Value"])

    final_r = _mix_float(nt, r_map.outputs["Result"], 0.90, rosin_amt.outputs["Value"])
    nt.links.new(final_r, bsdf.inputs["Roughness"])
    bsdf.inputs["Coat Weight"].default_value = 0.18
    bsdf.inputs["Coat Roughness"].default_value = 0.32

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.08
    bump.inputs["Distance"].default_value = 0.002
    nt.links.new(grain_mix, bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    mats["oak_floor"] = mat

    # ------------------------------------------------------------------
    # 2. AGED PAINTED PLASTER WALL (SKIN OF PAINT + GHOST MARK!)
    # ------------------------------------------------------------------
    def _make_plaster_wall(name, with_ghost=False, ghost_center=(0.68, 4.20, 1.72),
                           ghost_half=(0.21, 0.27), peeling_zone=None):
        mat, nt, bsdf, _ = _new_mat(name)
        geom = nt.nodes.new("ShaderNodeNewGeometry")

        # Macro faded variation (sun-fade & damp)
        macro = nt.nodes.new("ShaderNodeTexNoise")
        macro.inputs["Scale"].default_value = 0.9
        macro.inputs["Detail"].default_value = 5.0
        macro.inputs["Roughness"].default_value = 0.65
        nt.links.new(geom.outputs["Position"], macro.inputs["Vector"])

        # Medium plaster trowel undulation
        med = nt.nodes.new("ShaderNodeTexNoise")
        med.inputs["Scale"].default_value = 5.5
        med.inputs["Detail"].default_value = 8.0
        med.inputs["Roughness"].default_value = 0.72
        nt.links.new(geom.outputs["Position"], med.inputs["Vector"])

        # Fine paint roller / chalky skin stipple
        fine = nt.nodes.new("ShaderNodeTexNoise")
        fine.inputs["Scale"].default_value = 65.0
        fine.inputs["Detail"].default_value = 4.0
        fine.inputs["Roughness"].default_value = 0.6
        nt.links.new(geom.outputs["Position"], fine.inputs["Vector"])

        # Subtle organic hairline plaster cracks (heavily distorted, localized to aged patches — never geometric tiles!)
        crack_dist = nt.nodes.new("ShaderNodeTexNoise")
        crack_dist.inputs["Scale"].default_value = 3.2
        crack_dist.inputs["Detail"].default_value = 7.0
        crack_dist.inputs["Roughness"].default_value = 0.68
        nt.links.new(geom.outputs["Position"], crack_dist.inputs["Vector"])

        crack_vec = nt.nodes.new("ShaderNodeMix")
        crack_vec.data_type = 'VECTOR'
        crack_vec.inputs[0].default_value = 0.42
        nt.links.new(geom.outputs["Position"], crack_vec.inputs[4])
        nt.links.new(crack_dist.outputs["Color"], crack_vec.inputs[5])

        vor = nt.nodes.new("ShaderNodeTexVoronoi")
        vor.feature = 'DISTANCE_TO_EDGE'
        vor.inputs["Scale"].default_value = 1.35
        nt.links.new(crack_vec.outputs[1], vor.inputs["Vector"])
        crack_ramp = nt.nodes.new("ShaderNodeValToRGB")
        crack_ramp.color_ramp.elements[0].position = 0.0
        crack_ramp.color_ramp.elements[0].color = (1, 1, 1, 1)
        crack_ramp.color_ramp.elements[1].position = 0.0045
        crack_ramp.color_ramp.elements[1].color = (0, 0, 0, 1)
        nt.links.new(vor.outputs["Distance"], crack_ramp.inputs["Fac"])

        # Mask cracks so they appear only delicately in scattered aged plaster zones
        crack_zone = nt.nodes.new("ShaderNodeValToRGB")
        crack_zone.color_ramp.elements[0].position = 0.54
        crack_zone.color_ramp.elements[0].color = (0, 0, 0, 1)
        crack_zone.color_ramp.elements[1].position = 0.72
        crack_zone.color_ramp.elements[1].color = (0.38, 0.38, 0.38, 1)
        nt.links.new(macro.outputs["Fac"], crack_zone.inputs["Fac"])

        crack_subtle = nt.nodes.new("ShaderNodeMath")
        crack_subtle.operation = 'MULTIPLY'
        nt.links.new(crack_ramp.outputs["Color"], crack_subtle.inputs[0])
        nt.links.new(crack_zone.outputs["Color"], crack_subtle.inputs[1])

        # Dusty European garret plaster: muted slate-sage washed with warm chalky plaster depth
        wall_ramp = nt.nodes.new("ShaderNodeValToRGB")
        wall_ramp.color_ramp.elements[0].position = 0.18
        wall_ramp.color_ramp.elements[0].color = (0.17, 0.215, 0.21, 1.0)
        e_mid = wall_ramp.color_ramp.elements.new(0.52)
        e_mid.color = (0.25, 0.295, 0.28, 1.0)
        wall_ramp.color_ramp.elements[2].position = 0.86
        wall_ramp.color_ramp.elements[2].color = (0.34, 0.37, 0.345, 1.0)
        nt.links.new(macro.outputs["Fac"], wall_ramp.inputs["Fac"])

        # Delicate trowel mottling mixed into paint skin
        wall_mottle = _mix_color(nt, wall_ramp.outputs["Color"], (0.21, 0.24, 0.225, 1.0),
                                 _mix_float(nt, 0.0, 0.28, med.outputs["Fac"]))
        col_out = _mix_color(nt, wall_mottle, (0.11, 0.125, 0.12, 1.0), crack_subtle.outputs["Value"])
        rough_out = _mix_float(nt, 0.72, 0.90, med.outputs["Fac"])
        bump_h = _mix_float(nt, med.outputs["Fac"], fine.outputs["Fac"], 0.32)

        # Optional peeling paint near damp window sill
        if peeling_zone is not None:
            px, py, pz, prad = peeling_zone
            d_peel = nt.nodes.new("ShaderNodeVectorMath")
            d_peel.operation = 'DISTANCE'
            d_peel.inputs[1].default_value = (px, py, pz)
            nt.links.new(geom.outputs["Position"], d_peel.inputs[0])

            peel_fall = nt.nodes.new("ShaderNodeMapRange")
            peel_fall.inputs["From Min"].default_value = prad * 0.2
            peel_fall.inputs["From Max"].default_value = prad
            peel_fall.inputs["To Min"].default_value = 1.0
            peel_fall.inputs["To Max"].default_value = 0.0
            peel_fall.clamp = True
            nt.links.new(d_peel.outputs["Value"], peel_fall.inputs["Value"])

            peel_n = nt.nodes.new("ShaderNodeTexNoise")
            peel_n.inputs["Scale"].default_value = 8.5
            peel_n.inputs["Detail"].default_value = 8.0
            peel_n.inputs["Roughness"].default_value = 0.75
            nt.links.new(geom.outputs["Position"], peel_n.inputs["Vector"])

            pmul = nt.nodes.new("ShaderNodeMath")
            pmul.operation = 'MULTIPLY'
            nt.links.new(peel_fall.outputs["Result"], pmul.inputs[0])
            nt.links.new(peel_n.outputs["Fac"], pmul.inputs[1])

            peel_mask = nt.nodes.new("ShaderNodeValToRGB")
            peel_mask.color_ramp.elements[0].position = 0.36
            peel_mask.color_ramp.elements[0].color = (0, 0, 0, 1)
            peel_mask.color_ramp.elements[1].position = 0.41
            peel_mask.color_ramp.elements[1].color = (1, 1, 1, 1)
            nt.links.new(pmul.outputs["Value"], peel_mask.inputs["Fac"])

            # Exposed pale lime plaster where paint flaked away
            col_out = _mix_color(nt, col_out, (0.52, 0.49, 0.43, 1.0), peel_mask.outputs["Color"])
            rough_out = _mix_float(nt, rough_out, 0.95, peel_mask.outputs["Color"])
            # Recessed step at peeling paint edge
            step_sub = nt.nodes.new("ShaderNodeMath")
            step_sub.operation = 'SUBTRACT'
            nt.links.new(bump_h, step_sub.inputs[0])
            step_scale = nt.nodes.new("ShaderNodeMath")
            step_scale.operation = 'MULTIPLY'
            step_scale.inputs[1].default_value = 0.55
            nt.links.new(peel_mask.outputs["Color"], step_scale.inputs[0])
            nt.links.new(step_scale.outputs["Value"], step_sub.inputs[1])
            bump_h = step_sub.outputs["Value"]

        # Optional unfaded rectangular "GHOST MARK" where a framed picture was just taken down!
        if with_ghost:
            gx, gy, gz = ghost_center
            hw, hh = ghost_half
            sep = nt.nodes.new("ShaderNodeSeparateXYZ")
            nt.links.new(geom.outputs["Position"], sep.inputs["Vector"])

            # |x - gx| < hw and |z - gz| < hh
            dx = nt.nodes.new("ShaderNodeMath")
            dx.operation = 'SUBTRACT'
            dx.inputs[1].default_value = gx
            nt.links.new(sep.outputs["X"], dx.inputs[0])
            adx = nt.nodes.new("ShaderNodeMath")
            adx.operation = 'ABSOLUTE'
            nt.links.new(dx.outputs["Value"], adx.inputs[0])
            mx = nt.nodes.new("ShaderNodeMapRange")
            mx.inputs["From Min"].default_value = hw - 0.008
            mx.inputs["From Max"].default_value = hw + 0.008
            mx.inputs["To Min"].default_value = 1.0
            mx.inputs["To Max"].default_value = 0.0
            mx.clamp = True
            nt.links.new(adx.outputs["Value"], mx.inputs["Value"])

            dz = nt.nodes.new("ShaderNodeMath")
            dz.operation = 'SUBTRACT'
            dz.inputs[1].default_value = gz
            nt.links.new(sep.outputs["Z"], dz.inputs[0])
            adz = nt.nodes.new("ShaderNodeMath")
            adz.operation = 'ABSOLUTE'
            nt.links.new(dz.outputs["Value"], adz.inputs[0])
            mz = nt.nodes.new("ShaderNodeMapRange")
            mz.inputs["From Min"].default_value = hh - 0.008
            mz.inputs["From Max"].default_value = hh + 0.008
            mz.inputs["To Min"].default_value = 1.0
            mz.inputs["To Max"].default_value = 0.0
            mz.clamp = True
            nt.links.new(adz.outputs["Value"], mz.inputs["Value"])

            rect_mask = nt.nodes.new("ShaderNodeMath")
            rect_mask.operation = 'MULTIPLY'
            nt.links.new(mx.outputs["Result"], rect_mask.inputs[0])
            nt.links.new(mz.outputs["Result"], rect_mask.inputs[1])

            # Subtle, believable unfaded sage-teal ghost-mark where a framed picture hung for decades!
            # Mixes partially with underlying plaster mottle so it reads as real paint fade, NOT a flat sticker!
            ghost_fac = nt.nodes.new("ShaderNodeMath")
            ghost_fac.operation = 'MULTIPLY'
            ghost_fac.inputs[1].default_value = 0.62
            nt.links.new(rect_mask.outputs["Value"], ghost_fac.inputs[0])
            unfaded_col = (0.33, 0.39, 0.365, 1.0)
            col_out = _mix_color(nt, col_out, unfaded_col, ghost_fac.outputs["Value"])
            rough_out = _mix_float(nt, rough_out, 0.66, ghost_fac.outputs["Value"])

            # Subtle dark dust outline rim just outside the rectangle
            mx_out = nt.nodes.new("ShaderNodeMapRange")
            mx_out.inputs["From Min"].default_value = hw + 0.004
            mx_out.inputs["From Max"].default_value = hw + 0.025
            mx_out.inputs["To Min"].default_value = 1.0
            mx_out.inputs["To Max"].default_value = 0.0
            mx_out.clamp = True
            nt.links.new(adx.outputs["Value"], mx_out.inputs["Value"])

            mz_out = nt.nodes.new("ShaderNodeMapRange")
            mz_out.inputs["From Min"].default_value = hh + 0.004
            mz_out.inputs["From Max"].default_value = hh + 0.025
            mz_out.inputs["To Min"].default_value = 1.0
            mz_out.inputs["To Max"].default_value = 0.0
            mz_out.clamp = True
            nt.links.new(adz.outputs["Value"], mz_out.inputs["Value"])

            outer_rect = nt.nodes.new("ShaderNodeMath")
            outer_rect.operation = 'MULTIPLY'
            nt.links.new(mx_out.outputs["Result"], outer_rect.inputs[0])
            nt.links.new(mz_out.outputs["Result"], outer_rect.inputs[1])

            rim = nt.nodes.new("ShaderNodeMath")
            rim.operation = 'SUBTRACT'
            rim.use_clamp = True
            nt.links.new(outer_rect.outputs["Value"], rim.inputs[0])
            nt.links.new(rect_mask.outputs["Value"], rim.inputs[1])

            rim_soft = nt.nodes.new("ShaderNodeMath")
            rim_soft.operation = 'MULTIPLY'
            rim_soft.inputs[1].default_value = 0.40
            nt.links.new(rim.outputs["Value"], rim_soft.inputs[0])
            col_out = _mix_color(nt, col_out, (0.14, 0.16, 0.15, 1.0), rim_soft.outputs["Value"])

        # AO corner grime
        ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
        ao.samples = 8
        ao.inputs["Distance"].default_value = 0.45
        nt.links.new(col_out, ao.inputs["Color"])
        col_ao = _mix_color(nt, col_out, ao.outputs["Color"], 0.45)

        nt.links.new(col_ao, bsdf.inputs["Base Color"])
        nt.links.new(rough_out, bsdf.inputs["Roughness"])

        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.14
        bump.inputs["Distance"].default_value = 0.004
        nt.links.new(bump_h, bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
        return mat

    mats["wall_plaster"] = _make_plaster_wall("WallPlaster", with_ghost=False)
    mats["wall_back_ghost"] = _make_plaster_wall(
        "WallBackGhost",
        with_ghost=True,
        ghost_center=(0.66, 4.20, 1.78),
        ghost_half=(0.19, 0.24),
    )
    mats["wall_window_peel"] = _make_plaster_wall(
        "WallWindowPeel",
        with_ghost=False,
        peeling_zone=(-2.15, 1.55, 0.72, 0.95),
    )

    # ------------------------------------------------------------------
    # 3. AGED PLASTER CEILING
    # ------------------------------------------------------------------
    mat, nt, bsdf, _ = _new_mat("CeilingPlaster")
    geom = nt.nodes.new("ShaderNodeNewGeometry")
    n1 = nt.nodes.new("ShaderNodeTexNoise")
    n1.inputs["Scale"].default_value = 2.0
    n1.inputs["Detail"].default_value = 6.0
    nt.links.new(geom.outputs["Position"], n1.inputs["Vector"])
    col = _mix_color(nt, (0.56, 0.54, 0.50, 1.0), (0.68, 0.65, 0.60, 1.0), n1.outputs["Fac"])
    nt.links.new(col, bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.88
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.08
    bump.inputs["Distance"].default_value = 0.003
    nt.links.new(n1.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    mats["ceiling"] = mat

    # ------------------------------------------------------------------
    # 4. CHIPPED CREAM PAINTED WOODWORK (baseboards, window frame, sill, peg rail)
    # ------------------------------------------------------------------
    def _make_painted_wood(name, paint_a, paint_b, chip_amt=0.22, rough=0.44, dust=0.35):
        mat, nt, bsdf, _ = _new_mat(name)
        geom = nt.nodes.new("ShaderNodeNewGeometry")
        n_brush = nt.nodes.new("ShaderNodeTexNoise")
        n_brush.inputs["Scale"].default_value = 28.0
        n_brush.inputs["Detail"].default_value = 6.0
        nt.links.new(geom.outputs["Position"], n_brush.inputs["Vector"])

        n_chip = nt.nodes.new("ShaderNodeTexNoise")
        n_chip.inputs["Scale"].default_value = 11.0
        n_chip.inputs["Detail"].default_value = 8.0
        n_chip.inputs["Roughness"].default_value = 0.72
        nt.links.new(geom.outputs["Position"], n_chip.inputs["Vector"])

        ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
        ao.samples = 8
        ao.inputs["Distance"].default_value = 0.12

        base = _mix_color(nt, paint_a, paint_b, n_brush.outputs["Fac"])

        # Chip mask along worn patches
        chip_ramp = nt.nodes.new("ShaderNodeValToRGB")
        chip_ramp.color_ramp.elements[0].position = 1.0 - chip_amt
        chip_ramp.color_ramp.elements[0].color = (0, 0, 0, 1)
        chip_ramp.color_ramp.elements[1].position = min(0.99, 1.0 - chip_amt + 0.04)
        chip_ramp.color_ramp.elements[1].color = (1, 1, 1, 1)
        nt.links.new(n_chip.outputs["Fac"], chip_ramp.inputs["Fac"])

        chipped_col = _mix_color(nt, base, (0.14, 0.09, 0.055, 1.0), chip_ramp.outputs["Color"])
        nt.links.new(chipped_col, ao.inputs["Color"])
        col_ao = _mix_color(nt, chipped_col, ao.outputs["Color"], 0.45)

        r_out = _mix_float(nt, rough, 0.78, chip_ramp.outputs["Color"])
        if dust > 0:
            col_ao, r_out = _add_dust_layer(nt, col_ao, r_out, strength=dust)

        nt.links.new(col_ao, bsdf.inputs["Base Color"])
        nt.links.new(r_out, bsdf.inputs["Roughness"])
        bsdf.inputs["Coat Weight"].default_value = 0.15
        bsdf.inputs["Coat Roughness"].default_value = 0.35

        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.10
        bump.inputs["Distance"].default_value = 0.002
        h = _mix_float(nt, n_brush.outputs["Fac"], 0.0, chip_ramp.outputs["Color"])
        nt.links.new(h, bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
        return mat

    mats["painted_trim"] = _make_painted_wood(
        "PaintedTrimCream", (0.58, 0.55, 0.48, 1.0), (0.67, 0.63, 0.55, 1.0),
        chip_amt=0.14, rough=0.42, dust=0.35
    )
    mats["painted_sill"] = _make_painted_wood(
        "PaintedWindowSill", (0.54, 0.51, 0.45, 1.0), (0.64, 0.60, 0.52, 1.0),
        chip_amt=0.32, rough=0.48, dust=0.45
    )
    mats["painted_door"] = _make_painted_wood(
        "PaintedHallDoor", (0.10, 0.12, 0.125, 1.0), (0.15, 0.175, 0.18, 1.0),
        chip_amt=0.12, rough=0.46, dust=0.20
    )
    mats["radiator_enamel"] = _make_painted_wood(
        "RadiatorEnamel", (0.48, 0.46, 0.42, 1.0), (0.55, 0.52, 0.47, 1.0),
        chip_amt=0.18, rough=0.36, dust=0.55
    )

    # ------------------------------------------------------------------
    # 5. FINE HARDWOODS (walnut vanity, bentwood beech, ash barre, mahogany metronome, dark mirror frame)
    # ------------------------------------------------------------------
    def _make_wood(name, col_dark, col_light, scale=(6, 1.2, 6), rough=0.34, coat=0.25, dust=0.15, water_ring=False):
        mat, nt, bsdf, _ = _new_mat(name)
        tc = _add_tex_coord(nt)
        mp = nt.nodes.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = scale
        nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])

        wave = nt.nodes.new("ShaderNodeTexWave")
        wave.wave_type = 'BANDS'
        wave.bands_direction = 'X'
        wave.inputs["Scale"].default_value = 3.5
        wave.inputs["Distortion"].default_value = 7.5
        wave.inputs["Detail"].default_value = 6.0
        nt.links.new(mp.outputs["Vector"], wave.inputs["Vector"])

        fine = nt.nodes.new("ShaderNodeTexNoise")
        fine.inputs["Scale"].default_value = 35.0
        fine.inputs["Detail"].default_value = 6.0
        nt.links.new(mp.outputs["Vector"], fine.inputs["Vector"])

        g = _mix_float(nt, wave.outputs["Fac"], fine.outputs["Fac"], 0.25)
        col = _mix_color(nt, col_dark, col_light, g)
        r_out = _mix_float(nt, rough - 0.08, rough + 0.10, fine.outputs["Fac"])

        if water_ring:
            # Subtle pale teacup ring stain on vanity tabletop around local (+0.16, -0.05)
            sep = nt.nodes.new("ShaderNodeSeparateXYZ")
            nt.links.new(tc.outputs["Object"], sep.inputs["Vector"])
            dx = nt.nodes.new("ShaderNodeMath")
            dx.operation = 'SUBTRACT'
            dx.inputs[1].default_value = 0.22
            nt.links.new(sep.outputs["X"], dx.inputs[0])
            dy = nt.nodes.new("ShaderNodeMath")
            dy.operation = 'SUBTRACT'
            dy.inputs[1].default_value = -0.06
            nt.links.new(sep.outputs["Y"], dy.inputs[0])
            dx2 = nt.nodes.new("ShaderNodeMath")
            dx2.operation = 'MULTIPLY'
            nt.links.new(dx.outputs["Value"], dx2.inputs[0])
            nt.links.new(dx.outputs["Value"], dx2.inputs[1])
            dy2 = nt.nodes.new("ShaderNodeMath")
            dy2.operation = 'MULTIPLY'
            nt.links.new(dy.outputs["Value"], dy2.inputs[0])
            nt.links.new(dy.outputs["Value"], dy2.inputs[1])
            s = nt.nodes.new("ShaderNodeMath")
            s.operation = 'ADD'
            nt.links.new(dx2.outputs["Value"], s.inputs[0])
            nt.links.new(dy2.outputs["Value"], s.inputs[1])
            rad = nt.nodes.new("ShaderNodeMath")
            rad.operation = 'SQRT'
            nt.links.new(s.outputs["Value"], rad.inputs[0])
            ring_d = nt.nodes.new("ShaderNodeMath")
            ring_d.operation = 'SUBTRACT'
            ring_d.inputs[1].default_value = 0.045
            nt.links.new(rad.outputs["Value"], ring_d.inputs[0])
            aring = nt.nodes.new("ShaderNodeMath")
            aring.operation = 'ABSOLUTE'
            nt.links.new(ring_d.outputs["Value"], aring.inputs[0])
            rm = nt.nodes.new("ShaderNodeMapRange")
            rm.inputs["From Min"].default_value = 0.0
            rm.inputs["From Max"].default_value = 0.008
            rm.inputs["To Min"].default_value = 0.32
            rm.inputs["To Max"].default_value = 0.0
            rm.clamp = True
            nt.links.new(aring.outputs["Value"], rm.inputs["Value"])
            col = _mix_color(nt, col, (0.34, 0.28, 0.22, 1.0), rm.outputs["Result"])
            r_out = _mix_float(nt, r_out, 0.72, rm.outputs["Result"])

        if dust > 0:
            col, r_out = _add_dust_layer(nt, col, r_out, strength=dust)

        nt.links.new(col, bsdf.inputs["Base Color"])
        nt.links.new(r_out, bsdf.inputs["Roughness"])
        bsdf.inputs["Coat Weight"].default_value = coat
        bsdf.inputs["Coat Roughness"].default_value = 0.25

        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.06
        bump.inputs["Distance"].default_value = 0.0015
        nt.links.new(g, bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
        return mat

    mats["walnut_vanity"] = _make_wood(
        "WalnutVanity", (0.065, 0.034, 0.018, 1.0), (0.145, 0.082, 0.042, 1.0),
        scale=(2.0, 9.0, 5.0), rough=0.30, coat=0.28, dust=0.14, water_ring=True
    )
    mats["bentwood_beech"] = _make_wood(
        "BentwoodBeech", (0.055, 0.025, 0.014, 1.0), (0.125, 0.058, 0.030, 1.0),
        scale=(6.0, 6.0, 6.0), rough=0.26, coat=0.35, dust=0.10
    )
    mats["ash_barre"] = _make_wood(
        "AshBalletBarre", (0.26, 0.17, 0.09, 1.0), (0.44, 0.31, 0.17, 1.0),
        scale=(1.2, 8.0, 8.0), rough=0.24, coat=0.40, dust=0.08
    )
    mats["dark_frame_wood"] = _make_wood(
        "DarkMirrorFrameWood", (0.04, 0.024, 0.014, 1.0), (0.09, 0.052, 0.028, 1.0),
        scale=(5.0, 5.0, 5.0), rough=0.36, coat=0.22, dust=0.45
    )
    mats["mahogany"] = _make_wood(
        "MahoganyMetronome", (0.09, 0.022, 0.012, 1.0), (0.19, 0.052, 0.026, 1.0),
        scale=(7.0, 7.0, 3.0), rough=0.22, coat=0.45, dust=0.12
    )
    mats["pine_rosin_box"] = _make_wood(
        "PineRosinBox", (0.28, 0.20, 0.11, 1.0), (0.42, 0.31, 0.19, 1.0),
        scale=(5.0, 2.0, 5.0), rough=0.68, coat=0.0, dust=0.60
    )
    mats["stool_wood"] = _make_wood(
        "RehearsalStoolWood", (0.14, 0.085, 0.045, 1.0), (0.25, 0.16, 0.09, 1.0),
        scale=(4.0, 4.0, 4.0), rough=0.46, coat=0.10, dust=0.22
    )

    # ------------------------------------------------------------------
    # 6. GLASS & MIRRORS (window glass, foxed studio mirror, amber/cobalt bottles, clear glass)
    # ------------------------------------------------------------------
    # Architectural window glass (fast clean transmission + wavy antique normal + dusty corners)
    mat, nt, bsdf, out = _new_mat("WindowGlass")
    geom = nt.nodes.new("ShaderNodeNewGeometry")
    lp = nt.nodes.new("ShaderNodeLightPath")

    # Subtle antique glass waviness
    w_noise = nt.nodes.new("ShaderNodeTexNoise")
    w_noise.inputs["Scale"].default_value = 3.5
    w_noise.inputs["Detail"].default_value = 2.0
    nt.links.new(geom.outputs["Position"], w_noise.inputs["Vector"])

    # Fine dust film on glass
    d_noise = nt.nodes.new("ShaderNodeTexNoise")
    d_noise.inputs["Scale"].default_value = 14.0
    d_noise.inputs["Detail"].default_value = 6.0
    nt.links.new(geom.outputs["Position"], d_noise.inputs["Vector"])

    bsdf.inputs["Base Color"].default_value = (0.94, 0.97, 0.96, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.06
    bsdf.inputs["IOR"].default_value = 1.51
    bsdf.inputs["Transmission Weight"].default_value = 0.96
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.015
    bump.inputs["Distance"].default_value = 0.002
    nt.links.new(w_noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    # Architectural glass trick: let shadow rays pass cleanly through window panes so dawn sun casts razor-crisp muntin shadows without caustics noise!
    transp = nt.nodes.new("ShaderNodeBsdfTransparent")
    transp.inputs["Color"].default_value = (0.95, 0.96, 0.95, 1.0)
    mix_sh = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(lp.outputs["Is Shadow Ray"], mix_sh.inputs["Fac"])
    nt.links.new(bsdf.outputs["BSDF"], mix_sh.inputs[1])
    nt.links.new(transp.outputs["BSDF"], mix_sh.inputs[2])
    nt.links.new(mix_sh.outputs["Shader"], out.inputs["Surface"])
    mats["window_glass"] = mat

    # Aged silvered mirror (true reflection + subtle dust & edge foxing!)
    mat, nt, bsdf, _ = _new_mat("AgedMirror")
    tc = _add_tex_coord(nt)
    geom = nt.nodes.new("ShaderNodeNewGeometry")
    n_fox = nt.nodes.new("ShaderNodeTexNoise")
    n_fox.inputs["Scale"].default_value = 8.5
    n_fox.inputs["Detail"].default_value = 8.0
    n_fox.inputs["Roughness"].default_value = 0.7
    nt.links.new(geom.outputs["Position"], n_fox.inputs["Vector"])

    # Edge distance in UV (0..1)
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["UV"], sep.inputs["Vector"])
    # Distance to center (0.5, 0.5)
    dx = nt.nodes.new("ShaderNodeMath")
    dx.operation = 'SUBTRACT'
    dx.inputs[1].default_value = 0.5
    nt.links.new(sep.outputs["X"], dx.inputs[0])
    adx = nt.nodes.new("ShaderNodeMath")
    adx.operation = 'ABSOLUTE'
    nt.links.new(dx.outputs["Value"], adx.inputs[0])
    dy = nt.nodes.new("ShaderNodeMath")
    dy.operation = 'SUBTRACT'
    dy.inputs[1].default_value = 0.5
    nt.links.new(sep.outputs["Y"], dy.inputs[0])
    ady = nt.nodes.new("ShaderNodeMath")
    ady.operation = 'ABSOLUTE'
    nt.links.new(dy.outputs["Value"], ady.inputs[0])
    mx = nt.nodes.new("ShaderNodeMath")
    mx.operation = 'MAXIMUM'
    nt.links.new(adx.outputs["Value"], mx.inputs[0])
    nt.links.new(ady.outputs["Value"], mx.inputs[1])

    edge_ramp = nt.nodes.new("ShaderNodeMapRange")
    edge_ramp.inputs["From Min"].default_value = 0.41
    edge_ramp.inputs["From Max"].default_value = 0.50
    edge_ramp.inputs["To Min"].default_value = 0.0
    edge_ramp.inputs["To Max"].default_value = 1.0
    edge_ramp.clamp = True
    nt.links.new(mx.outputs["Value"], edge_ramp.inputs["Value"])

    fox_mask = nt.nodes.new("ShaderNodeMath")
    fox_mask.operation = 'MULTIPLY'
    nt.links.new(edge_ramp.outputs["Result"], fox_mask.inputs[0])
    nt.links.new(n_fox.outputs["Fac"], fox_mask.inputs[1])

    col = _mix_color(nt, (0.86, 0.87, 0.85, 1.0), (0.16, 0.14, 0.11, 1.0), fox_mask.outputs["Value"])
    r_m = _mix_float(nt, 0.025, 0.52, fox_mask.outputs["Value"])
    met_m = _mix_float(nt, 0.98, 0.25, fox_mask.outputs["Value"])

    nt.links.new(col, bsdf.inputs["Base Color"])
    nt.links.new(met_m, bsdf.inputs["Metallic"])
    nt.links.new(r_m, bsdf.inputs["Roughness"])
    mats["aged_mirror"] = mat

    # Amber glass bottle (glows warm golden-amber in dawn sun!)
    def _make_colored_glass(name, color, rough=0.05, ior=1.52):
        mat, nt, bsdf, out = _new_mat(name)
        lp = nt.nodes.new("ShaderNodeLightPath")
        bsdf.inputs["Base Color"].default_value = color
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["IOR"].default_value = ior
        bsdf.inputs["Transmission Weight"].default_value = 0.97
        # Colored transparent shadow so glowing amber & cobalt cast tinted light on the peeling sill!
        transp = nt.nodes.new("ShaderNodeBsdfTransparent")
        transp.inputs["Color"].default_value = color
        mix_sh = nt.nodes.new("ShaderNodeMixShader")
        nt.links.new(lp.outputs["Is Shadow Ray"], mix_sh.inputs["Fac"])
        nt.links.new(bsdf.outputs["BSDF"], mix_sh.inputs[1])
        nt.links.new(transp.outputs["BSDF"], mix_sh.inputs[2])
        nt.links.new(mix_sh.outputs["Shader"], out.inputs["Surface"])
        return mat

    mats["amber_glass"] = _make_colored_glass("AmberGlass", (0.82, 0.34, 0.04, 1.0), rough=0.04)
    mats["cobalt_glass"] = _make_colored_glass("CobaltGlass", (0.12, 0.26, 0.78, 1.0), rough=0.05)
    mats["clear_glass"] = _make_colored_glass("ClearGlass", (0.95, 0.98, 0.97, 1.0), rough=0.02)
    mats["water_liquid"] = _make_colored_glass("WaterLiquid", (0.92, 0.97, 0.96, 1.0), rough=0.01, ior=1.333)
    mats["tea_liquid"] = _make_colored_glass("DarkTeaLiquid", (0.28, 0.08, 0.015, 1.0), rough=0.02, ior=1.34)

    # ------------------------------------------------------------------
    # 7. CLOTH MATERIALS (billowing sheer linen curtain, blush satin pointe shoes,
    #    aged yellowed pointe shoes, knit cardigan, tulle skirt, frayed runner, bandage)
    # ------------------------------------------------------------------
    # Sheer woven linen curtain (translucent backlit glow in morning sun!)
    mat, nt, bsdf, out = _new_mat("SheerLinenCurtain")
    tc = _add_tex_coord(nt)
    wave_u = nt.nodes.new("ShaderNodeTexWave")
    wave_u.bands_direction = 'X'
    wave_u.inputs["Scale"].default_value = 180.0
    wave_u.inputs["Distortion"].default_value = 1.2
    nt.links.new(tc.outputs["UV"], wave_u.inputs["Vector"])

    wave_v = nt.nodes.new("ShaderNodeTexWave")
    wave_v.bands_direction = 'Y'
    wave_v.inputs["Scale"].default_value = 180.0
    wave_v.inputs["Distortion"].default_value = 1.2
    nt.links.new(tc.outputs["UV"], wave_v.inputs["Vector"])

    weave = _mix_float(nt, wave_u.outputs["Fac"], wave_v.outputs["Fac"], 0.5)
    col = _mix_color(nt, (0.80, 0.77, 0.70, 1.0), (0.93, 0.90, 0.84, 1.0), weave)
    nt.links.new(col, bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.82
    bsdf.inputs["Sheen Weight"].default_value = 0.55
    bsdf.inputs["Sheen Roughness"].default_value = 0.5
    bsdf.inputs["Subsurface Weight"].default_value = 0.25

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.08
    bump.inputs["Distance"].default_value = 0.0008
    nt.links.new(weave, bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    # Mix Principled + Translucent + Transparent for believable sunlit sheer linen!
    transl = nt.nodes.new("ShaderNodeBsdfTranslucent")
    transl.inputs["Color"].default_value = (0.96, 0.92, 0.84, 1.0)
    nt.links.new(bump.outputs["Normal"], transl.inputs["Normal"])

    mix1 = nt.nodes.new("ShaderNodeMixShader")
    mix1.inputs["Fac"].default_value = 0.48
    nt.links.new(bsdf.outputs["BSDF"], mix1.inputs[1])
    nt.links.new(transl.outputs["BSDF"], mix1.inputs[2])

    transp = nt.nodes.new("ShaderNodeBsdfTransparent")
    transp.inputs["Color"].default_value = (0.94, 0.92, 0.88, 1.0)
    mix2 = nt.nodes.new("ShaderNodeMixShader")
    mix2.inputs["Fac"].default_value = 0.34
    nt.links.new(mix1.outputs["Shader"], mix2.inputs[1])
    nt.links.new(transp.outputs["BSDF"], mix2.inputs[2])
    nt.links.new(mix2.outputs["Shader"], out.inputs["Surface"])
    mats["sheer_linen"] = mat

    # Blush-pink satin pointe shoes (freshly worn & scuffed vs decades-aged yellowed timeline!)
    def _make_pointe_satin(name, col_main, col_scuff, scuff_amt=0.35, rough=0.32):
        mat, nt, bsdf, _ = _new_mat(name)
        geom = nt.nodes.new("ShaderNodeNewGeometry")
        tc = _add_tex_coord(nt)

        n_scuff = nt.nodes.new("ShaderNodeTexNoise")
        n_scuff.inputs["Scale"].default_value = 18.0
        n_scuff.inputs["Detail"].default_value = 8.0
        n_scuff.inputs["Roughness"].default_value = 0.72
        nt.links.new(tc.outputs["Object"], n_scuff.inputs["Vector"])

        n_weave = nt.nodes.new("ShaderNodeTexWave")
        n_weave.inputs["Scale"].default_value = 90.0
        n_weave.inputs["Distortion"].default_value = 0.8
        nt.links.new(tc.outputs["Object"], n_weave.inputs["Vector"])

        # Extra scuffing toward the front toe platform (local +Y > 0.06)
        sep = nt.nodes.new("ShaderNodeSeparateXYZ")
        nt.links.new(tc.outputs["Object"], sep.inputs["Vector"])
        toe_m = nt.nodes.new("ShaderNodeMapRange")
        toe_m.inputs["From Min"].default_value = 0.04
        toe_m.inputs["From Max"].default_value = 0.12
        toe_m.inputs["To Min"].default_value = scuff_amt * 0.35
        toe_m.inputs["To Max"].default_value = min(0.95, scuff_amt * 1.4)
        toe_m.clamp = True
        nt.links.new(sep.outputs["Y"], toe_m.inputs["Value"])

        s_fac = nt.nodes.new("ShaderNodeMath")
        s_fac.operation = 'MULTIPLY'
        nt.links.new(toe_m.outputs["Result"], s_fac.inputs[0])
        nt.links.new(n_scuff.outputs["Fac"], s_fac.inputs[1])

        col = _mix_color(nt, col_main, col_scuff, s_fac.outputs["Value"])
        r_out = _mix_float(nt, rough, 0.82, s_fac.outputs["Value"])

        nt.links.new(col, bsdf.inputs["Base Color"])
        nt.links.new(r_out, bsdf.inputs["Roughness"])
        bsdf.inputs["Sheen Weight"].default_value = 0.85
        bsdf.inputs["Sheen Roughness"].default_value = 0.25
        bsdf.inputs["Sheen Tint"].default_value = (1.0, 0.92, 0.90, 1.0)
        bsdf.inputs["Specular IOR Level"].default_value = 0.65

        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.05
        bump.inputs["Distance"].default_value = 0.001
        h = _mix_float(nt, n_weave.outputs["Fac"], n_scuff.outputs["Fac"], 0.4)
        nt.links.new(h, bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
        return mat

    mats["pointe_satin_hero"] = _make_pointe_satin(
        "PointeSatinHero", (0.76, 0.56, 0.52, 1.0), (0.48, 0.38, 0.34, 1.0), scuff_amt=0.55, rough=0.28
    )
    mats["pointe_ribbon"] = _make_pointe_satin(
        "PointeRibbon", (0.80, 0.60, 0.56, 1.0), (0.64, 0.49, 0.45, 1.0), scuff_amt=0.22, rough=0.24
    )
    # 5 progressively older/yellowed retired pairs for the peg-rail timeline!
    timeline_specs = [
        ("PointeAge0", (0.74, 0.55, 0.51, 1.0), (0.50, 0.40, 0.36, 1.0), 0.45, 0.30),
        ("PointeAge1", (0.68, 0.52, 0.46, 1.0), (0.44, 0.35, 0.30, 1.0), 0.58, 0.38),
        ("PointeAge2", (0.62, 0.49, 0.41, 1.0), (0.39, 0.31, 0.26, 1.0), 0.68, 0.46),
        ("PointeAge3", (0.55, 0.44, 0.35, 1.0), (0.34, 0.28, 0.22, 1.0), 0.78, 0.55),
        ("PointeAge4", (0.47, 0.39, 0.30, 1.0), (0.28, 0.23, 0.18, 1.0), 0.88, 0.66),
    ]
    for i, (nm, c1, c2, sa, rg) in enumerate(timeline_specs):
        mats[f"pointe_age_{i}"] = _make_pointe_satin(nm, c1, c2, scuff_amt=sa, rough=rg)

    # Leather pointe shoe sole
    mat, nt, bsdf, _ = _new_mat("SuedeLeather")
    geom = nt.nodes.new("ShaderNodeNewGeometry")
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 35.0
    n.inputs["Detail"].default_value = 6.0
    nt.links.new(geom.outputs["Position"], n.inputs["Vector"])
    col = _mix_color(nt, (0.24, 0.16, 0.10, 1.0), (0.38, 0.27, 0.18, 1.0), n.outputs["Fac"])
    nt.links.new(col, bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.86
    mats["suede_sole"] = mat

    # Chunky knit wool (cardigan & leg warmers)
    def _make_wool_knit(name, col_a, col_b, rib_scale=55.0):
        mat, nt, bsdf, _ = _new_mat(name)
        tc = _add_tex_coord(nt)
        w1 = nt.nodes.new("ShaderNodeTexWave")
        w1.bands_direction = 'X'
        w1.inputs["Scale"].default_value = rib_scale
        w1.inputs["Distortion"].default_value = 2.5
        nt.links.new(tc.outputs["Object"], w1.inputs["Vector"])

        w2 = nt.nodes.new("ShaderNodeTexWave")
        w2.bands_direction = 'Y'
        w2.inputs["Scale"].default_value = rib_scale * 1.4
        w2.inputs["Distortion"].default_value = 1.8
        nt.links.new(tc.outputs["Object"], w2.inputs["Vector"])

        knit = _mix_float(nt, w1.outputs["Fac"], w2.outputs["Fac"], 0.45)
        col = _mix_color(nt, col_a, col_b, knit)
        nt.links.new(col, bsdf.inputs["Base Color"])
        bsdf.inputs["Roughness"].default_value = 0.92
        bsdf.inputs["Sheen Weight"].default_value = 1.0
        bsdf.inputs["Sheen Roughness"].default_value = 0.72
        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.32
        bump.inputs["Distance"].default_value = 0.003
        nt.links.new(knit, bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
        return mat

    # Warm dusty-rose oatmeal knit cardigan (contrasts crisply with dark wood & slate walls!)
    mats["knit_cardigan"] = _make_wool_knit(
        "KnitCardiganOatmeal", (0.58, 0.48, 0.42, 1.0), (0.74, 0.65, 0.58, 1.0), rib_scale=46.0
    )
    mats["knit_legwarmers"] = _make_wool_knit(
        "KnitLegWarmersPlum", (0.28, 0.14, 0.17, 1.0), (0.39, 0.21, 0.24, 1.0), rib_scale=52.0
    )

    # Sheer dusty-ivory tulle rehearsal skirt
    mat, nt, bsdf, out = _new_mat("TulleSkirt")
    bsdf.inputs["Base Color"].default_value = (0.76, 0.71, 0.65, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.75
    bsdf.inputs["Sheen Weight"].default_value = 0.7
    transp = nt.nodes.new("ShaderNodeBsdfTransparent")
    transp.inputs["Color"].default_value = (0.85, 0.80, 0.75, 1.0)
    mix_s = nt.nodes.new("ShaderNodeMixShader")
    mix_s.inputs["Fac"].default_value = 0.42
    nt.links.new(bsdf.outputs["BSDF"], mix_s.inputs[1])
    nt.links.new(transp.outputs["BSDF"], mix_s.inputs[2])
    nt.links.new(mix_s.outputs["Shader"], out.inputs["Surface"])
    mats["tulle_skirt"] = mat

    # Frayed vintage woven kilim/wool floor runner (rich aged madder crimson, indigo, & ochre!)
    mat, nt, bsdf, _ = _new_mat("WovenRunnerRug")
    tc = _add_tex_coord(nt)
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["UV"], sep.inputs["Vector"])

    # Border bands along X (0..1)
    dx = nt.nodes.new("ShaderNodeMath")
    dx.operation = 'SUBTRACT'
    dx.inputs[1].default_value = 0.5
    nt.links.new(sep.outputs["X"], dx.inputs[0])
    adx = nt.nodes.new("ShaderNodeMath")
    adx.operation = 'ABSOLUTE'
    nt.links.new(dx.outputs["Value"], adx.inputs[0])

    border = nt.nodes.new("ShaderNodeValToRGB")
    border.color_ramp.interpolation = 'CONSTANT'
    border.color_ramp.elements[0].position = 0.0
    border.color_ramp.elements[0].color = (0.24, 0.065, 0.055, 1.0)   # deep faded madder red field
    b1 = border.color_ramp.elements.new(0.32)
    b1.color = (0.38, 0.27, 0.14, 1.0)                                # warm antique ochre band
    b2 = border.color_ramp.elements.new(0.37)
    b2.color = (0.075, 0.10, 0.14, 1.0)                               # deep indigo border
    b3 = border.color_ramp.elements.new(0.455)
    b3.color = (0.20, 0.11, 0.07, 1.0)                                # dark walnut selvedge
    nt.links.new(adx.outputs["Value"], border.inputs["Fac"])

    # Authentic kilim transverse geometric stripes + subtle diamond weave inside inner field
    stripe_y = nt.nodes.new("ShaderNodeTexWave")
    stripe_y.bands_direction = 'Y'
    stripe_y.wave_profile = 'SAW'
    stripe_y.inputs["Scale"].default_value = 4.5
    stripe_y.inputs["Distortion"].default_value = 0.35
    nt.links.new(tc.outputs["UV"], stripe_y.inputs["Vector"])

    kilim_ramp = nt.nodes.new("ShaderNodeValToRGB")
    kilim_ramp.color_ramp.interpolation = 'CONSTANT'
    kilim_ramp.color_ramp.elements[0].position = 0.0
    kilim_ramp.color_ramp.elements[0].color = (0.26, 0.07, 0.058, 1.0)
    k1 = kilim_ramp.color_ramp.elements.new(0.42)
    k1.color = (0.11, 0.13, 0.16, 1.0)
    k2 = kilim_ramp.color_ramp.elements.new(0.56)
    k2.color = (0.40, 0.29, 0.16, 1.0)
    k3 = kilim_ramp.color_ramp.elements.new(0.68)
    k3.color = (0.22, 0.06, 0.05, 1.0)
    nt.links.new(stripe_y.outputs["Fac"], kilim_ramp.inputs["Fac"])

    inner_mask = nt.nodes.new("ShaderNodeMapRange")
    inner_mask.inputs["From Min"].default_value = 0.29
    inner_mask.inputs["From Max"].default_value = 0.32
    inner_mask.inputs["To Min"].default_value = 0.85
    inner_mask.inputs["To Max"].default_value = 0.0
    inner_mask.clamp = True
    nt.links.new(adx.outputs["Value"], inner_mask.inputs["Value"])

    rug_col = _mix_color(nt, border.outputs["Color"], kilim_ramp.outputs["Color"], inner_mask.outputs["Result"])

    # Fine warp/weft texture + aged sun-wear fading
    weave = nt.nodes.new("ShaderNodeTexWave")
    weave.inputs["Scale"].default_value = 180.0
    weave.inputs["Distortion"].default_value = 1.2
    nt.links.new(tc.outputs["UV"], weave.inputs["Vector"])
    fade = nt.nodes.new("ShaderNodeTexNoise")
    fade.inputs["Scale"].default_value = 3.5
    fade.inputs["Detail"].default_value = 6.0
    nt.links.new(tc.outputs["UV"], fade.inputs["Vector"])

    rug_col = _mix_color(nt, rug_col, (0.32, 0.26, 0.20, 1.0), _mix_float(nt, 0.04, 0.26, fade.outputs["Fac"]))
    nt.links.new(rug_col, bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.94
    bsdf.inputs["Sheen Weight"].default_value = 0.65

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.30
    bump.inputs["Distance"].default_value = 0.003
    nt.links.new(weave.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    mats["woven_rug"] = mat

    # Elastic ankle bandage & white medical tape & damp linen cloth
    mats["elastic_bandage"] = _make_wool_knit(
        "ElasticBandage", (0.64, 0.54, 0.44, 1.0), (0.72, 0.62, 0.51, 1.0), rib_scale=85.0
    )
    mats["medical_tape"] = _make_wool_knit(
        "MedicalTape", (0.78, 0.76, 0.72, 1.0), (0.86, 0.84, 0.80, 1.0), rib_scale=120.0
    )
    mats["damp_cloth"] = _make_wool_knit(
        "DampLinenCloth", (0.48, 0.47, 0.43, 1.0), (0.60, 0.58, 0.54, 1.0), rib_scale=95.0
    )
    mats["satin_bag"] = _make_pointe_satin(
        "SatinShoeBag", (0.62, 0.46, 0.45, 1.0), (0.48, 0.36, 0.35, 1.0), scuff_amt=0.35, rough=0.38
    )

    # ------------------------------------------------------------------
    # 8. METALS (aged brass, dark forged steel, brushed shear blades, dark iron)
    # ------------------------------------------------------------------
    def _make_metal(name, col_a, col_b, rough_a=0.22, rough_b=0.42, metallic=0.95, dust=0.12):
        mat, nt, bsdf, _ = _new_mat(name)
        geom = nt.nodes.new("ShaderNodeNewGeometry")
        n = nt.nodes.new("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value = 24.0
        n.inputs["Detail"].default_value = 8.0
        n.inputs["Roughness"].default_value = 0.65
        nt.links.new(geom.outputs["Position"], n.inputs["Vector"])

        col = _mix_color(nt, col_a, col_b, n.outputs["Fac"])
        r = _mix_float(nt, rough_a, rough_b, n.outputs["Fac"])
        if dust > 0:
            col, r = _add_dust_layer(nt, col, r, strength=dust)
        nt.links.new(col, bsdf.inputs["Base Color"])
        nt.links.new(r, bsdf.inputs["Roughness"])
        bsdf.inputs["Metallic"].default_value = metallic
        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.04
        bump.inputs["Distance"].default_value = 0.0008
        nt.links.new(n.outputs["Fac"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
        return mat

    mats["aged_brass"] = _make_metal(
        "AgedBrass", (0.58, 0.42, 0.16, 1.0), (0.78, 0.60, 0.26, 1.0), 0.20, 0.40, 0.96, dust=0.10
    )
    mats["polished_brass"] = _make_metal(
        "PolishedBrass", (0.72, 0.54, 0.20, 1.0), (0.88, 0.70, 0.30, 1.0), 0.14, 0.26, 0.98, dust=0.04
    )
    mats["shear_steel"] = _make_metal(
        "ShearBrushedSteel", (0.64, 0.65, 0.67, 1.0), (0.82, 0.83, 0.85, 1.0), 0.14, 0.28, 0.98, dust=0.02
    )
    mats["forged_iron"] = _make_metal(
        "ForgedDarkIron", (0.06, 0.06, 0.065, 1.0), (0.14, 0.14, 0.15, 1.0), 0.36, 0.58, 0.88, dust=0.14
    )
    mats["silver_spoon"] = _make_metal(
        "SilverSpoon", (0.84, 0.83, 0.80, 1.0), (0.94, 0.93, 0.90, 1.0), 0.10, 0.22, 0.98, dust=0.0
    )
    mats["green_lamp_enamel"] = _make_metal(
        "GreenLampEnamel", (0.04, 0.18, 0.10, 1.0), (0.07, 0.26, 0.14, 1.0), 0.12, 0.22, 0.15, dust=0.18
    )

    # ------------------------------------------------------------------
    # 9. HAIR MATERIALS (SALT-AND-PEPPER SEVERED BRAID — DARK ESPRESSO + SILVER!)
    # ------------------------------------------------------------------
    def _make_hair_mat(name, col_a, col_b, rough=0.34):
        mat, nt, bsdf, _ = _new_mat(name)
        geom = nt.nodes.new("ShaderNodeNewGeometry")
        n = nt.nodes.new("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value = 85.0
        n.inputs["Detail"].default_value = 6.0
        nt.links.new(geom.outputs["Position"], n.inputs["Vector"])
        col = _mix_color(nt, col_a, col_b, n.outputs["Fac"])
        nt.links.new(col, bsdf.inputs["Base Color"])
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Anisotropic"].default_value = 0.72
        bsdf.inputs["Specular IOR Level"].default_value = 0.65
        bsdf.inputs["Coat Weight"].default_value = 0.25
        bsdf.inputs["Coat Roughness"].default_value = 0.28
        return mat

    # Dark iron-chestnut hair (hero contrast on walnut & oak)
    mats["hair_dark"] = _make_hair_mat(
        "HairDarkIron", (0.032, 0.026, 0.024, 1.0), (0.09, 0.078, 0.072, 1.0), rough=0.32
    )
    # Gleaming silver-white hair strands braided right through the dark hair!
    mats["hair_silver"] = _make_hair_mat(
        "HairSilverStreak", (0.58, 0.57, 0.56, 1.0), (0.86, 0.85, 0.83, 1.0), rough=0.26
    )
    # Medium steel-grey transitional strands
    mats["hair_grey"] = _make_hair_mat(
        "HairSteelGrey", (0.20, 0.19, 0.185, 1.0), (0.38, 0.37, 0.36, 1.0), rough=0.30
    )

    # Tortoiseshell hairpins
    mat, nt, bsdf, _ = _new_mat("Tortoiseshell")
    tc = _add_tex_coord(nt)
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 45.0
    n.inputs["Detail"].default_value = 4.0
    nt.links.new(tc.outputs["Object"], n.inputs["Vector"])
    col = _mix_color(nt, (0.05, 0.02, 0.008, 1.0), (0.42, 0.17, 0.03, 1.0), n.outputs["Fac"])
    nt.links.new(col, bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.18
    bsdf.inputs["Coat Weight"].default_value = 0.6
    mats["tortoiseshell"] = mat

    # ------------------------------------------------------------------
    # 10. CERAMICS, PAPER, SHEET MUSIC, CHARRED ASH, ROSIN, LAMP BULB, STEAM
    # ------------------------------------------------------------------
    def _make_ceramic(name, col_a, col_b, rough=0.14):
        mat, nt, bsdf, _ = _new_mat(name)
        geom = nt.nodes.new("ShaderNodeNewGeometry")
        n = nt.nodes.new("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value = 18.0
        n.inputs["Detail"].default_value = 4.0
        nt.links.new(geom.outputs["Position"], n.inputs["Vector"])
        col = _mix_color(nt, col_a, col_b, n.outputs["Fac"])
        nt.links.new(col, bsdf.inputs["Base Color"])
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Coat Weight"].default_value = 0.75
        bsdf.inputs["Coat Roughness"].default_value = 0.08
        bsdf.inputs["Subsurface Weight"].default_value = 0.12
        return mat

    mats["bone_china"] = _make_ceramic("BoneChina", (0.82, 0.79, 0.73, 1.0), (0.88, 0.86, 0.81, 1.0), 0.10)
    mats["stoneware_mug"] = _make_ceramic("StonewareMug", (0.28, 0.34, 0.36, 1.0), (0.36, 0.42, 0.44, 1.0), 0.18)
    mats["teapot_ceramic"] = _make_ceramic("TeapotCeramic", (0.16, 0.22, 0.24, 1.0), (0.22, 0.28, 0.30, 1.0), 0.15)
    mats["enamel_basin"] = _make_ceramic("EnamelBasin", (0.76, 0.75, 0.71, 1.0), (0.84, 0.83, 0.79, 1.0), 0.18)
    mats["bud_vase"] = _make_ceramic("CeramicBudVase", (0.52, 0.47, 0.41, 1.0), (0.62, 0.57, 0.50, 1.0), 0.36)

    # Sheet music paper (100% procedural staff lines & note clusters!)
    mat, nt, bsdf, _ = _new_mat("SheetMusicPaper")
    tc = _add_tex_coord(nt)
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["UV"], sep.inputs["Vector"])

    # Horizontal staff lines via high-frequency Wave along Y masked into 5-line stave groups!
    stave_group = nt.nodes.new("ShaderNodeTexWave")
    stave_group.bands_direction = 'Y'
    stave_group.inputs["Scale"].default_value = 10.0
    nt.links.new(tc.outputs["UV"], stave_group.inputs["Vector"])
    group_mask = nt.nodes.new("ShaderNodeValToRGB")
    group_mask.color_ramp.interpolation = 'CONSTANT'
    group_mask.color_ramp.elements[0].position = 0.0
    group_mask.color_ramp.elements[0].color = (0, 0, 0, 1)
    group_mask.color_ramp.elements[1].position = 0.48
    group_mask.color_ramp.elements[1].color = (1, 1, 1, 1)
    nt.links.new(stave_group.outputs["Fac"], group_mask.inputs["Fac"])

    fine_lines = nt.nodes.new("ShaderNodeTexWave")
    fine_lines.bands_direction = 'Y'
    fine_lines.inputs["Scale"].default_value = 95.0
    nt.links.new(tc.outputs["UV"], fine_lines.inputs["Vector"])
    line_mask = nt.nodes.new("ShaderNodeValToRGB")
    line_mask.color_ramp.interpolation = 'CONSTANT'
    line_mask.color_ramp.elements[0].position = 0.0
    line_mask.color_ramp.elements[0].color = (0, 0, 0, 1)
    line_mask.color_ramp.elements[1].position = 0.80
    line_mask.color_ramp.elements[1].color = (1, 1, 1, 1)
    nt.links.new(fine_lines.outputs["Fac"], line_mask.inputs["Fac"])

    # Notehead blobs along staves
    notes = nt.nodes.new("ShaderNodeTexNoise")
    notes.inputs["Scale"].default_value = 42.0
    notes.inputs["Detail"].default_value = 3.0
    nt.links.new(tc.outputs["UV"], notes.inputs["Vector"])
    note_mask = nt.nodes.new("ShaderNodeValToRGB")
    note_mask.color_ramp.elements[0].position = 0.62
    note_mask.color_ramp.elements[0].color = (0, 0, 0, 1)
    note_mask.color_ramp.elements[1].position = 0.70
    note_mask.color_ramp.elements[1].color = (1, 1, 1, 1)
    nt.links.new(notes.outputs["Fac"], note_mask.inputs["Fac"])

    # Combine lines & notes inside margins (0.1 < u < 0.9, 0.1 < v < 0.88)
    ink_raw = nt.nodes.new("ShaderNodeMath")
    ink_raw.operation = 'MAXIMUM'
    nt.links.new(line_mask.outputs["Color"], ink_raw.inputs[0])
    nt.links.new(note_mask.outputs["Color"], ink_raw.inputs[1])

    ink_stave = nt.nodes.new("ShaderNodeMath")
    ink_stave.operation = 'MULTIPLY'
    nt.links.new(ink_raw.outputs["Value"], ink_stave.inputs[0])
    nt.links.new(group_mask.outputs["Color"], ink_stave.inputs[1])

    # Margins
    dx = nt.nodes.new("ShaderNodeMath")
    dx.operation = 'SUBTRACT'
    dx.inputs[1].default_value = 0.5
    nt.links.new(sep.outputs["X"], dx.inputs[0])
    adx = nt.nodes.new("ShaderNodeMath")
    adx.operation = 'ABSOLUTE'
    nt.links.new(dx.outputs["Value"], adx.inputs[0])
    marg_x = nt.nodes.new("ShaderNodeMapRange")
    marg_x.inputs["From Min"].default_value = 0.39
    marg_x.inputs["From Max"].default_value = 0.41
    marg_x.inputs["To Min"].default_value = 1.0
    marg_x.inputs["To Max"].default_value = 0.0
    marg_x.clamp = True
    nt.links.new(adx.outputs["Value"], marg_x.inputs["Value"])

    ink_final = nt.nodes.new("ShaderNodeMath")
    ink_final.operation = 'MULTIPLY'
    nt.links.new(ink_stave.outputs["Value"], ink_final.inputs[0])
    nt.links.new(marg_x.outputs["Result"], ink_final.inputs[1])

    aged_paper = _mix_color(nt, (0.76, 0.71, 0.60, 1.0), (0.86, 0.82, 0.73, 1.0), notes.outputs["Fac"])
    paper_col = _mix_color(nt, aged_paper, (0.09, 0.08, 0.075, 1.0), ink_final.outputs["Value"])
    nt.links.new(paper_col, bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.86
    mats["sheet_music"] = mat

    # Crumpled cream letter paper
    mat, nt, bsdf, _ = _new_mat("LetterPaper")
    geom = nt.nodes.new("ShaderNodeNewGeometry")
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 25.0
    nt.links.new(geom.outputs["Position"], n.inputs["Vector"])
    col = _mix_color(nt, (0.78, 0.74, 0.66, 1.0), (0.88, 0.85, 0.78, 1.0), n.outputs["Fac"])
    nt.links.new(col, bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.88
    mats["letter_paper"] = mat

    # Charred burnt paper ash
    mat, nt, bsdf, _ = _new_mat("CharredPaper")
    tc = _add_tex_coord(nt)
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 22.0
    n.inputs["Detail"].default_value = 8.0
    nt.links.new(tc.outputs["Object"], n.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.25
    ramp.color_ramp.elements[0].color = (0.025, 0.023, 0.022, 1.0)
    e1 = ramp.color_ramp.elements.new(0.55)
    e1.color = (0.14, 0.09, 0.05, 1.0)
    ramp.color_ramp.elements[2].position = 0.82
    ramp.color_ramp.elements[2].color = (0.55, 0.48, 0.38, 1.0)
    nt.links.new(n.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.96
    mats["charred_paper"] = mat

    # Crushed amber-white rosin crystals
    mat, nt, bsdf, _ = _new_mat("CrushedRosin")
    geom = nt.nodes.new("ShaderNodeNewGeometry")
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 40.0
    n.inputs["Detail"].default_value = 8.0
    nt.links.new(geom.outputs["Position"], n.inputs["Vector"])
    col = _mix_color(nt, (0.72, 0.62, 0.42, 1.0), (0.90, 0.86, 0.78, 1.0), n.outputs["Fac"])
    nt.links.new(col, bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.74
    bsdf.inputs["Subsurface Weight"].default_value = 0.35
    mats["rosin"] = mat

    # Book cloth bindings (varied muted tones)
    for key, c1, c2 in [
        ("book_burgundy", (0.22, 0.06, 0.07, 1.0), (0.30, 0.09, 0.10, 1.0)),
        ("book_navy", (0.07, 0.10, 0.18, 1.0), (0.11, 0.15, 0.25, 1.0)),
        ("book_olive", (0.14, 0.18, 0.11, 1.0), (0.21, 0.26, 0.16, 1.0)),
        ("book_ochre", (0.42, 0.30, 0.14, 1.0), (0.54, 0.40, 0.20, 1.0)),
    ]:
        mats[key] = _make_wool_knit(f"Book_{key}", c1, c2, rib_scale=110.0)

    # Cork stopper & dried lavender stems
    mats["cork"] = _make_wool_knit("CorkStopper", (0.38, 0.25, 0.14, 1.0), (0.54, 0.38, 0.22, 1.0), rib_scale=65.0)
    mats["dried_stems"] = _make_wool_knit("DriedStems", (0.24, 0.22, 0.15, 1.0), (0.38, 0.33, 0.24, 1.0), rib_scale=80.0)

    # Clock enamel face
    mats["clock_face"] = _make_ceramic("ClockEnamelFace", (0.82, 0.79, 0.72, 1.0), (0.87, 0.84, 0.77, 1.0), 0.20)

    # Warm glowing desk lamp bulb (left switched ON from working all night!)
    mat, nt, bsdf, _ = _new_mat("WarmLampBulb")
    bsdf.inputs["Base Color"].default_value = (1.0, 0.85, 0.60, 1.0)
    bsdf.inputs["Emission Color"].default_value = (1.0, 0.62, 0.24, 1.0)
    bsdf.inputs["Emission Strength"].default_value = 38.0
    mats["lamp_bulb"] = mat

    # Delicate backlit wisp of tea steam (soft transparent volumetric/alpha gradient!)
    mat, nt, bsdf, out = _new_mat("TeaSteamWisp")
    tc = _add_tex_coord(nt)
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["UV"], sep.inputs["Vector"])

    # Fade cleanly at bottom (v=0), top (v=1), and left/right edges (u=0, u=1)
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 5.5
    noise.inputs["Detail"].default_value = 5.0
    noise.inputs["Distortion"].default_value = 1.2
    nt.links.new(tc.outputs["UV"], noise.inputs["Vector"])

    # Soft horizontal Gaussian-ish falloff: 1 - |2u - 1|
    u2 = nt.nodes.new("ShaderNodeMath")
    u2.operation = 'MULTIPLY_ADD'
    u2.inputs[1].default_value = 2.0
    u2.inputs[2].default_value = -1.0
    nt.links.new(sep.outputs["X"], u2.inputs[0])
    au = nt.nodes.new("ShaderNodeMath")
    au.operation = 'ABSOLUTE'
    nt.links.new(u2.outputs["Value"], au.inputs[0])
    edge_u = nt.nodes.new("ShaderNodeMapRange")
    edge_u.inputs["From Min"].default_value = 0.0
    edge_u.inputs["From Max"].default_value = 0.88
    edge_u.inputs["To Min"].default_value = 1.0
    edge_u.inputs["To Max"].default_value = 0.0
    edge_u.clamp = True
    nt.links.new(au.outputs["Value"], edge_u.inputs["Value"])

    # Vertical envelope: fade in near rim, fade out smoothly near top
    v_in = nt.nodes.new("ShaderNodeMapRange")
    v_in.inputs["From Min"].default_value = 0.0
    v_in.inputs["From Max"].default_value = 0.18
    v_in.inputs["To Min"].default_value = 0.0
    v_in.inputs["To Max"].default_value = 1.0
    v_in.clamp = True
    nt.links.new(sep.outputs["Y"], v_in.inputs["Value"])

    v_out = nt.nodes.new("ShaderNodeMapRange")
    v_out.inputs["From Min"].default_value = 0.45
    v_out.inputs["From Max"].default_value = 1.0
    v_out.inputs["To Min"].default_value = 1.0
    v_out.inputs["To Max"].default_value = 0.0
    v_out.clamp = True
    nt.links.new(sep.outputs["Y"], v_out.inputs["Value"])

    m1 = nt.nodes.new("ShaderNodeMath")
    m1.operation = 'MULTIPLY'
    nt.links.new(v_in.outputs["Result"], m1.inputs[0])
    nt.links.new(v_out.outputs["Result"], m1.inputs[1])

    m2 = nt.nodes.new("ShaderNodeMath")
    m2.operation = 'MULTIPLY'
    nt.links.new(m1.outputs["Value"], m2.inputs[0])
    nt.links.new(edge_u.outputs["Result"], m2.inputs[1])

    m3 = nt.nodes.new("ShaderNodeMath")
    m3.operation = 'MULTIPLY'
    nt.links.new(m2.outputs["Value"], m3.inputs[0])
    nt.links.new(noise.outputs["Fac"], m3.inputs[1])

    # Delicate visibility (0.48 max opacity) — catches dawn sunlight cleanly & vanishes on shadow rays!
    m4 = nt.nodes.new("ShaderNodeMath")
    m4.operation = 'MULTIPLY'
    m4.inputs[1].default_value = 0.48
    nt.links.new(m3.outputs["Value"], m4.inputs[0])

    lp = nt.nodes.new("ShaderNodeLightPath")
    not_shadow = nt.nodes.new("ShaderNodeMath")
    not_shadow.operation = 'SUBTRACT'
    not_shadow.inputs[0].default_value = 1.0
    nt.links.new(lp.outputs["Is Shadow Ray"], not_shadow.inputs[1])

    alpha_fin = nt.nodes.new("ShaderNodeMath")
    alpha_fin.operation = 'MULTIPLY'
    nt.links.new(m4.outputs["Value"], alpha_fin.inputs[0])
    nt.links.new(not_shadow.outputs["Value"], alpha_fin.inputs[1])

    bsdf.inputs["Base Color"].default_value = (0.98, 0.95, 0.90, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.95
    bsdf.inputs["Emission Color"].default_value = (1.0, 0.94, 0.84, 1.0)
    bsdf.inputs["Emission Strength"].default_value = 0.65
    nt.links.new(alpha_fin.outputs["Value"], bsdf.inputs["Alpha"])
    mats["tea_steam"] = mat

    # Sunlit 3D dust mote speck (NO emission! Only sparkles gently when hit by the direct golden dawn sunbeam!)
    mat, nt, bsdf, _ = _new_mat("SunlitDustMote")
    bsdf.inputs["Base Color"].default_value = (1.0, 0.94, 0.82, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.85
    bsdf.inputs["Subsurface Weight"].default_value = 0.8
    mats["dust_mote"] = mat

    # Anti-glare thin clock glass (keeps clock hands razor-legible!)
    mat, nt, bsdf, out = _new_mat("ClockCrystalGlass")
    transp = nt.nodes.new("ShaderNodeBsdfTransparent")
    transp.inputs["Color"].default_value = (0.98, 0.98, 0.97, 1.0)
    bsdf.inputs["Base Color"].default_value = (0.98, 0.98, 0.97, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.06
    bsdf.inputs["IOR"].default_value = 1.25
    bsdf.inputs["Transmission Weight"].default_value = 0.98
    mix_c = nt.nodes.new("ShaderNodeMixShader")
    mix_c.inputs["Fac"].default_value = 0.82
    nt.links.new(bsdf.outputs["BSDF"], mix_c.inputs[1])
    nt.links.new(transp.outputs["BSDF"], mix_c.inputs[2])
    nt.links.new(mix_c.outputs["Shader"], out.inputs["Surface"])
    mats["clock_glass"] = mat

    # Exterior sunlit facade wall (warm brick/limestone building across the street outside window)
    mat, nt, bsdf, _ = _new_mat("ExteriorBuilding")
    geom = nt.nodes.new("ShaderNodeNewGeometry")
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 1.5
    nt.links.new(geom.outputs["Position"], n.inputs["Vector"])
    col = _mix_color(nt, (0.58, 0.44, 0.34, 1.0), (0.72, 0.58, 0.46, 1.0), n.outputs["Fac"])
    nt.links.new(col, bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.85
    mats["exterior_building"] = mat

    # Soft dusty-peach cotton canvas interior lining for hollow pointe shoes
    mats["pointe_lining"] = _make_wool_knit(
        "PointeCanvasLining", (0.52, 0.41, 0.37, 1.0), (0.64, 0.52, 0.47, 1.0), rib_scale=130.0
    )

    # Warm sunlit European terracotta & zinc rooftops seen outside the garret window
    mats["roof_terracotta"] = _make_wool_knit(
        "RoofTerracotta", (0.38, 0.16, 0.09, 1.0), (0.50, 0.23, 0.13, 1.0), rib_scale=8.0
    )
    mats["roof_slate"] = _make_wool_knit(
        "RoofSlateZinc", (0.16, 0.19, 0.23, 1.0), (0.24, 0.27, 0.31, 1.0), rib_scale=10.0
    )

    # Hallway cool plaster wall visible through the ajar right door
    mat, nt, bsdf, _ = _new_mat("HallwayWall")
    bsdf.inputs["Base Color"].default_value = (0.64, 0.69, 0.74, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.82
    mats["hallway_wall"] = mat

    return mats
