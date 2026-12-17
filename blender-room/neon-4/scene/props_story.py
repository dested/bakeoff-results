"""Storytelling Secondary Clusters & Late-Discovery Clues:
1. Billowing sheer white linen curtain + wrought-iron rod & brass rings (catching dawn breeze!)
2. Glowing amber & cobalt glass liniment/medicine bottles, water glass, & ceramic bud vase w/ dried stalks on peeling window sill
3. Tall vintage black-iron music stand with open bound musical score + stacked music folios on floorboards
4. Classic mahogany pyramid metronome on low shelf/stool
5. Low wooden rehearsal stool with enamel washbasin, clear water, wrung damp cloth, unrolled beige elastic ankle bandage, roll of white medical tape, & salve tin (visceral toll of decades!)
6. Long painted wooden peg rail along right wall carrying:
   - TIMELINE OF 5 PROGRESSIVELY AGED, YELLOWED, SCUFFED RETIRED POINTE-SHOE PAIRS hanging by knotted ribbons!
   - Pale dusty-ivory tulle rehearsal skirt
   - Chunky-knit plum wool leg warmers
   - Empty crooked wooden coat hanger (she just grabbed her coat!) + limp satin drawstring shoe bag
7. Vintage round brass-and-enamel wall clock reading 5:42 AM (up all night!)
8. LATE DISCOVERY: Bare brass picture nail sticking out of the unfaded rectangular GHOST-MARK on the back wall!
9. LATE DISCOVERY: Single dropped tortoiseshell hairpin catching the cool vertical blade of hallway light at the threshold of the slightly ajar exit door!
"""

import math
import random
import bpy
import bmesh
from mathutils import Vector, Matrix
from .utils import (
    make_box, make_cylinder, make_lathe, make_curve_tube,
    make_ribbon_mesh, make_mesh_object, add_subsurf, add_solidify,
    assign_material, link_obj,
)
from .architecture import ROOM_X_MIN, ROOM_X_MAX, ROOM_Y_MAX, WIN_Y0, WIN_Y1, WIN_Z0, WIN_Z1, DOOR_Y0
from .dance_studio import make_pointe_shoe


def build_billowing_curtain_and_sill_props(mats, col="Props"):
    """Wrought-iron rod, brass rings, sheer linen curtains (rear panel billowing inward in morning breeze!),
    and sunlit amber/cobalt glass bottles & ceramic bud vase on the peeling painted sill.
    """
    rod_x = ROOM_X_MIN + 0.085
    rod_z = WIN_Z1 + 0.115
    rod_y0 = WIN_Y0 - 0.24
    rod_y1 = WIN_Y1 + 0.24
    rod_mid = (rod_y0 + rod_y1) * 0.5

    # Curtain rod + finial knobs + wall brackets
    make_cylinder("CurtainRod", radius=0.010, depth=rod_y1 - rod_y0, segments=20,
                  location=(rod_x, rod_mid, rod_z), rotation=(math.radians(90), 0, 0), mat=mats["forged_iron"], col=col)
    for ey in (rod_y0 - 0.02, rod_y1 + 0.02):
        make_lathe(f"CurtainFinial_{ey:.2f}", [(0.001, 0), (0.018, 0.015), (0.018, 0.028), (0.008, 0.042), (0.001, 0.045)],
                   segments=20, mat=mats["aged_brass"], col=col,
                   location=(rod_x, ey, rod_z), rotation=(math.radians(90 if ey > rod_mid else -90), 0, 0))
    for by in (WIN_Y0 - 0.12, WIN_Y1 + 0.12):
        make_cylinder(f"CurtainBracket_{by:.2f}", radius=0.008, depth=0.10, segments=14,
                      location=(ROOM_X_MIN + 0.045, by, rod_z), rotation=(0, math.radians(90), 0), mat=mats["forged_iron"], col=col)

    def _build_curtain_panel(name, y_start, y_end, billow_amt=0.0, billow_phase=0.0):
        nu, nv = 34, 44
        bm = bmesh.new()
        grid = []
        top_z = rod_z - 0.032
        bot_z = 0.025
        for iv in range(nv):
            v = iv / (nv - 1)  # 0 = top rod rings -> 1 = bottom hem near floor
            row = []
            for iu in range(nu):
                u = iu / (nu - 1)  # 0..1 across panel width
                # Gathered pleats at top, relaxing gently down length
                pleat_freq = 7.5 * math.pi
                pleat_depth = 0.032 * (1.0 - 0.25 * v)
                ly = y_start + u * (y_end - y_start)
                # Wind pushes the billowing panel slightly deeper (+Y) & far inward (+X) into the room!
                env_z = math.sin(v * math.pi * 0.88) ** 1.15  # anchored at top rod, max billow mid-lower!
                # Inner free edge of panel billows MORE than wall-side edge
                edge_env = (1.0 - u) if billow_phase > 0 else u
                billow_x = billow_amt * env_z * (0.45 + 0.65 * (edge_env ** 0.7))
                ripple = billow_amt * 0.18 * env_z * math.sin(v * 7.5 + u * 5.0 + billow_phase)
                lx = rod_x + pleat_depth * math.sin(u * pleat_freq) + billow_x + ripple
                # Gentle lift of bottom hem when wind billows the cloth!
                lz = top_z - v * (top_z - bot_z) + billow_amt * 0.22 * (v ** 1.6) * (0.4 + 0.6 * edge_env)
                # Slight forward/rear drift in breeze
                ly += billow_amt * 0.28 * env_z * (0.3 + 0.7 * edge_env)
                row.append(bm.verts.new((lx, ly, lz)))
            grid.append(row)

        uv_l = bm.loops.layers.uv.new("UVMap")
        for iv in range(nv - 1):
            for iu in range(nu - 1):
                f = bm.faces.new((grid[iv][iu], grid[iv][iu + 1], grid[iv + 1][iu + 1], grid[iv + 1][iu]))
                f.loops[0][uv_l].uv = (iu / (nu - 1), iv / (nv - 1))
                f.loops[1][uv_l].uv = ((iu + 1) / (nu - 1), iv / (nv - 1))
                f.loops[2][uv_l].uv = ((iu + 1) / (nu - 1), (iv + 1) / (nv - 1))
                f.loops[3][uv_l].uv = (iu / (nu - 1), (iv + 1) / (nv - 1))

        curt = make_mesh_object(name, bm, mat=mats["sheer_linen"], col=col, smooth=True)
        # Brass curtain rings along rod
        n_rings = 7
        for ri in range(n_rings):
            ry = y_start + (ri / (n_rings - 1)) * (y_end - y_start)
            r_pts = [(rod_x + 0.017 * math.cos(2 * math.pi * k / 18), ry, rod_z + 0.017 * math.sin(2 * math.pi * k / 18)) for k in range(18)]
            make_curve_tube(f"{name}_Ring_{ri}", r_pts, radius=0.0026, cyclic=True, mat=mats["aged_brass"], col=col)
        return curt

    # Front panel: gathered neatly on the front jamb (keeps the direct dawn sunbeam crystal clear onto the vanity!)
    _build_curtain_panel("Curtain_FrontPanel", y_start=WIN_Y0 - 0.18, y_end=WIN_Y0 + 0.14, billow_amt=0.05, billow_phase=0.0)
    # Rear panel (by the open inward-swung casement): BILLOWING GRACEFULLY INTO THE GOLDEN MORNING LIGHT!
    _build_curtain_panel("Curtain_RearBillow", y_start=WIN_Y1 - 0.42, y_end=WIN_Y1 + 0.20, billow_amt=0.44, billow_phase=1.2)

    # ------------------------------------------------------------------
    # SUNLIT WINDOW SILL PROPS (ALL FOUR glowing cleanly inside the main camera window frame!)
    # ------------------------------------------------------------------
    sill_z = WIN_Z0 + 0.003
    sill_x = ROOM_X_MIN - 0.05

    # 1. Half-full clear water tumbler catching morning caustics (y = 1.82)
    gl_prof = [
        (0.001, 0.0), (0.029, 0.0), (0.037, 0.102), (0.0375, 0.106),
        (0.0345, 0.106), (0.027, 0.012), (0.001, 0.010),
    ]
    make_lathe("Sill_WaterGlass", gl_prof, segments=32, mat=mats["clear_glass"], col=col, location=(sill_x + 0.035, 1.82, sill_z))
    make_cylinder("Sill_WaterLiquid", radius=0.031, depth=0.046, segments=28, location=(sill_x + 0.035, 1.82, sill_z + 0.035), mat=mats["water_liquid"], col=col)

    # 2. Glowing AMBER glass arnica/liniment apothecary bottle with cork stopper (y = 1.98!)
    amb_prof = [
        (0.001, 0.0), (0.035, 0.0), (0.038, 0.008), (0.038, 0.118),
        (0.032, 0.138), (0.015, 0.156), (0.014, 0.184), (0.017, 0.188),
        (0.017, 0.194), (0.012, 0.194), (0.011, 0.154), (0.033, 0.116), (0.033, 0.010), (0.001, 0.008),
    ]
    make_lathe("Sill_AmberBottle", amb_prof, segments=32, mat=mats["amber_glass"], col=col, location=(sill_x + 0.02, 1.98, sill_z))
    cork_prof = [(0.001, 0.0), (0.011, 0.0), (0.0135, 0.030), (0.001, 0.030)]
    make_lathe("Sill_AmberCork", cork_prof, segments=20, mat=mats["cork"], col=col, location=(sill_x + 0.02, 1.98, sill_z + 0.182))

    # 3. Smaller COBALT-BLUE glass prescription bottle beside amber bottle (y = 2.11!)
    cob_prof = [
        (0.001, 0.0), (0.024, 0.0), (0.026, 0.006), (0.026, 0.082),
        (0.020, 0.098), (0.013, 0.106), (0.013, 0.124), (0.015, 0.128),
        (0.010, 0.128), (0.010, 0.102), (0.022, 0.080), (0.022, 0.008), (0.001, 0.006),
    ]
    make_lathe("Sill_CobaltBottle", cob_prof, segments=28, mat=mats["cobalt_glass"], col=col, location=(sill_x - 0.01, 2.11, sill_z))
    make_cylinder("Sill_CobaltCap", radius=0.0155, depth=0.018, segments=22, location=(sill_x - 0.01, 2.11, sill_z + 0.130), mat=mats["forged_iron"], col=col, bevel=0.002)

    # 4. Small ceramic bud vase with three dried stalks (y = 2.28!)
    vy = 2.28
    vase_prof = [
        (0.001, 0.0), (0.025, 0.0), (0.044, 0.048), (0.039, 0.100),
        (0.019, 0.142), (0.022, 0.162), (0.019, 0.163), (0.016, 0.138), (0.001, 0.015),
    ]
    make_lathe("Sill_BudVase", vase_prof, segments=28, mat=mats["bud_vase"], col=col, location=(sill_x + 0.02, vy, sill_z))
    for si, (dx, dy, h) in enumerate([(0.028, 0.018, 0.32), (-0.018, 0.038, 0.28), (0.012, -0.028, 0.25)]):
        s_pts = [
            (sill_x + 0.02, vy, sill_z + 0.12),
            (sill_x + 0.02 + dx * 0.4, vy + dy * 0.4, sill_z + 0.12 + h * 0.45),
            (sill_x + 0.02 + dx, vy + dy, sill_z + 0.12 + h),
            (sill_x + 0.02 + dx * 1.35, vy + dy * 1.25, sill_z + 0.12 + h - 0.025),
        ]
        make_curve_tube(f"Sill_DriedStalk_{si}", s_pts, radius=0.0019, bevel_res=3, mat=mats["dried_stems"], col=col)


def build_music_stand_scores_and_metronome(mats, col="Props"):
    """Vintage wrought-iron folding music stand with curved open musical score,
    floor stack of worn bound piano/ballet folios, and classic mahogany pyramid metronome.
    """
    ms_x, ms_y = 0.54, 3.28
    ms_rot = math.radians(-142.0)  # Angled toward center rehearsal area!

    ms_root = bpy.data.objects.new("MusicStand_Root", None)
    ms_root.location = (ms_x, ms_y, 0.0)
    ms_root.rotation_euler = (0.0, 0.0, ms_rot)
    link_obj(ms_root, col)

    def m_att(o):
        o.parent = ms_root
        return o

    # Tripod scrolled iron feet
    for i in range(3):
        a = 2.0 * math.pi * i / 3.0 + 0.2
        ca, sa = math.cos(a), math.sin(a)
        leg_pts = [
            (0.0, 0.0, 0.18),
            (ca * 0.11, sa * 0.11, 0.12),
            (ca * 0.21, sa * 0.21, 0.025),
            (ca * 0.23, sa * 0.23, 0.008),
        ]
        m_att(make_curve_tube(f"MusicStand_Leg_{i}", leg_pts, radius=0.0075, bevel_res=5, mat=mats["forged_iron"], col=col))

    # Telescoping center column + brass tightening collar (stops cleanly BEHIND desk plate!)
    m_att(make_cylinder("MusicStand_LowerPost", radius=0.011, depth=0.68, location=(0, 0, 0.44), mat=mats["forged_iron"], col=col))
    m_att(make_cylinder("MusicStand_BrassCollar", radius=0.0155, depth=0.035, location=(0, 0, 0.77), mat=mats["aged_brass"], col=col, bevel=0.003))
    m_att(make_cylinder("MusicStand_UpperPost", radius=0.0075, depth=0.35, location=(0, 0, 0.945), mat=mats["forged_iron"], col=col))

    # Tilted lyre-slotted music desk + lip ledge
    desk_piv = bpy.data.objects.new("MusicStand_DeskPivot", None)
    desk_piv.location = (0, 0, 1.15)
    desk_piv.rotation_euler = (math.radians(-58.0), 0.0, 0.0)
    link_obj(desk_piv, col)
    desk_piv.parent = ms_root

    dw, dh = 0.46, 0.30
    make_box("MusicStand_DeskPlate", (dw, dh, 0.006), (0, 0, 0), mat=mats["forged_iron"], col=col, bevel=0.002).parent = desk_piv
    make_box("MusicStand_DeskLip", (dw, 0.008, 0.042), (0, -dh * 0.5 + 0.004, 0.022), mat=mats["forged_iron"], col=col, bevel=0.002).parent = desk_piv

    # Open bound musical score resting gracefully on the desk (two arched pages!)
    bm_sc = bmesh.new()
    nx, ny = 24, 14
    pw, ph = 0.42, 0.285
    grid = []
    for iy in range(ny):
        v = iy / (ny - 1)
        row = []
        for ix in range(nx):
            u = ix / (nx - 1)
            lx = (u - 0.5) * pw
            ly = (v - 0.5) * ph
            # Arched open-book page profile: spine dip at u=0.5, graceful curve on both pages!
            s_dist = abs(u - 0.5) * 2.0  # 0 at spine -> 1 at outer page edges
            arch = 0.018 * math.sin(s_dist * math.pi) + 0.005 * (s_dist ** 2)
            # Slight page corner curl on top right
            curl = 0.012 * max(0.0, (u - 0.72) / 0.28) ** 2 * max(0.0, (v - 0.55) / 0.45) ** 2
            lz = 0.008 + arch + curl
            row.append(bm_sc.verts.new((lx, ly, lz)))
        grid.append(row)
    uv_l = bm_sc.loops.layers.uv.new("UVMap")
    for iy in range(ny - 1):
        for ix in range(nx - 1):
            f = bm_sc.faces.new((grid[iy][ix], grid[iy][ix + 1], grid[iy + 1][ix + 1], grid[iy + 1][ix]))
            f.loops[0][uv_l].uv = (ix / (nx - 1), iy / (ny - 1))
            f.loops[1][uv_l].uv = ((ix + 1) / (nx - 1), iy / (ny - 1))
            f.loops[2][uv_l].uv = ((ix + 1) / (nx - 1), (iy + 1) / (ny - 1))
            f.loops[3][uv_l].uv = (ix / (nx - 1), (iy + 1) / (ny - 1))
    score = make_mesh_object("MusicStand_OpenScore", bm_sc, mat=mats["sheet_music"], col=col, smooth=True)
    add_solidify(score, thickness=0.002, offset=-1.0)
    score.parent = desk_piv
    # Cover boards tucked underneath open pages
    make_box("MusicStand_ScoreCover", (pw + 0.014, ph + 0.014, 0.005), (0, 0, 0.005), mat=mats["book_burgundy"], col=col, bevel=0.001).parent = desk_piv

    # ------------------------------------------------------------------
    # STACK OF WORN BOUND MUSIC FOLIOS ON FLOORBOARDS BESIDE THE STAND!
    # ------------------------------------------------------------------
    fx, fy = 0.24, 3.60
    z_cur = 0.0
    book_specs = [
        (0.32, 0.25, 0.030, 6.0, "book_navy"),
        (0.31, 0.24, 0.026, -4.0, "book_burgundy"),
        (0.30, 0.23, 0.032, 12.0, "book_olive"),
        (0.29, 0.23, 0.024, -11.0, "book_ochre"),
        (0.30, 0.24, 0.026, 8.0, "book_navy"),
        (0.28, 0.22, 0.024, 16.0, "book_burgundy"),
    ]
    for bi, (bw, bd, bh, deg, mkey) in enumerate(book_specs):
        make_box(f"MusicFolio_{bi}_Cover", (bw, bd, bh), (fx, fy, z_cur + bh * 0.5),
                 rotation=(0, 0, math.radians(deg)), mat=mats[mkey], col=col, bevel=0.0025)
        make_box(f"MusicFolio_{bi}_Pages", (bw - 0.010, bd - 0.014, bh - 0.007),
                 (fx + 0.004 * math.cos(math.radians(deg)), fy + 0.004 * math.sin(math.radians(deg)), z_cur + bh * 0.5),
                 rotation=(0, 0, math.radians(deg)), mat=mats["letter_paper"], col=col)
        z_cur += bh + 0.0005

    # ------------------------------------------------------------------
    # CLASSIC MAHOGANY PYRAMID METRONOME (facing camera so brass scale & pendulum gleam!)
    # ------------------------------------------------------------------
    met_root = bpy.data.objects.new("Metronome_Root", None)
    met_root.location = (fx + 0.01, fy - 0.01, z_cur)
    met_root.rotation_euler = (0.0, 0.0, math.radians(-16.0))
    link_obj(met_root, col)

    # Truncated mahogany pyramid housing
    bm_m = bmesh.new()
    b_hw, t_hw, mh = 0.056, 0.021, 0.215
    v_bot = [bm_m.verts.new((-b_hw, -b_hw, 0.006)), bm_m.verts.new((b_hw, -b_hw, 0.006)),
             bm_m.verts.new((b_hw, b_hw, 0.006)), bm_m.verts.new((-b_hw, b_hw, 0.006))]
    v_top = [bm_m.verts.new((-t_hw, -t_hw, mh)), bm_m.verts.new((t_hw, -t_hw, mh)),
             bm_m.verts.new((t_hw, t_hw, mh)), bm_m.verts.new((-t_hw, t_hw, mh))]
    bm_m.faces.new(list(reversed(v_bot)))
    bm_m.faces.new(v_top)
    for i in range(4):
        j = (i + 1) % 4
        bm_m.faces.new((v_bot[i], v_bot[j], v_top[j], v_top[i]))
    bmesh.ops.bevel(bm_m, geom=list(bm_m.edges), offset=0.004, segments=2, affect='EDGES', clamp_overlap=True)
    met_body = make_mesh_object("Metronome_Body", bm_m, mat=mats["mahogany"], col=col, smooth=True)
    met_body.parent = met_root

    # Brass stepped feet & tempo scale plate recessed along front slope (-Y)
    make_box("Metronome_BasePlinth", (b_hw * 2.08, b_hw * 2.08, 0.012), (0, 0, 0.006), mat=mats["mahogany"], col=col, bevel=0.003).parent = met_root
    # Front tempo face plate tilted parallel to front pyramid slope (~9.2°)
    slope_ang = math.atan2(b_hw - t_hw, mh)
    make_box("Metronome_BrassScale", (0.032, 0.004, 0.145), (0, -0.041, 0.108),
             rotation=(slope_ang, 0, 0), mat=mats["aged_brass"], col=col, bevel=0.001).parent = met_root
    # Steel pendulum rod & sliding brass trapezoid weight (resting slightly off-center!)
    pend = bpy.data.objects.new("Metronome_PendulumPivot", None)
    pend.location = (0, -0.050, 0.036)
    pend.rotation_euler = (slope_ang, math.radians(14.0), 0.0)
    link_obj(pend, col)
    pend.parent = met_root
    make_cylinder("Metronome_Rod", radius=0.0015, depth=0.145, location=(0, 0, 0.072), mat=mats["shear_steel"], col=col).parent = pend
    make_box("Metronome_Weight", (0.016, 0.008, 0.018), (0, -0.002, 0.095), mat=mats["polished_brass"], col=col, bevel=0.002).parent = pend
    # Brass winding key protruding from right side
    make_cylinder("Metronome_WindStem", radius=0.003, depth=0.022, location=(0.055, 0, 0.045), rotation=(0, math.radians(90), 0), mat=mats["aged_brass"], col=col).parent = met_root
    make_box("Metronome_WindTab", (0.004, 0.018, 0.012), (0.067, 0, 0.045), mat=mats["aged_brass"], col=col, bevel=0.001).parent = met_root


def build_rehearsal_stool_and_care_props(mats, col="Props"):
    """Low wooden rehearsal stool by the right-back wall holding:
    - Enamel washbasin with clear water & wrung-out damp linen cloth draped over its rim
    - Unrolled beige elastic ankle bandage coiled loosely beside the basin
    - Roll of white cloth medical/athletic foot tape & small brass salve tin
    (Tells the visceral story of aching feet & aging joints!)
    """
    sx, sy = 1.16, 3.46
    sh = 0.44
    sw, sd = 0.56, 0.34

    st_root = bpy.data.objects.new("RehearsalStool_Root", None)
    st_root.location = (sx, sy, 0.0)
    st_root.rotation_euler = (0.0, 0.0, math.radians(-22.0))
    link_obj(st_root, col)

    def s_att(o):
        o.parent = st_root
        return o

    # Bench top + 4 splayed turned wooden legs + stretchers
    s_att(make_box("Stool_Top", (sw, sd, 0.028), (0, 0, sh - 0.014), mat=mats["stool_wood"], col=col, bevel=0.005, smooth=True))
    for lx_s in (-1.0, 1.0):
        for ly_s in (-1.0, 1.0):
            pts = [
                (lx_s * (sw * 0.38), ly_s * (sd * 0.36), sh - 0.022),
                (lx_s * (sw * 0.45), ly_s * (sd * 0.44), 0.005),
            ]
            s_att(make_curve_tube(f"Stool_Leg_{lx_s:+.0f}_{ly_s:+.0f}", pts, radius=0.016, radii=[1.1, 0.78], mat=mats["stool_wood"], col=col))
    # Horizontal stretchers
    s_att(make_cylinder("Stool_StretcherL", radius=0.010, depth=sd * 0.78, location=(-sw * 0.41, 0, 0.14), rotation=(math.radians(90), 0, 0), mat=mats["stool_wood"], col=col))
    s_att(make_cylinder("Stool_StretcherR", radius=0.010, depth=sd * 0.78, location=(sw * 0.41, 0, 0.14), rotation=(math.radians(90), 0, 0), mat=mats["stool_wood"], col=col))
    s_att(make_cylinder("Stool_StretcherMid", radius=0.011, depth=sw * 0.82, location=(0, 0, 0.14), rotation=(0, math.radians(90), 0), mat=mats["stool_wood"], col=col))

    # 1. White enamel washbasin with blue/dark rim + clear water inside!
    bx, by = -0.10, 0.01
    basin_prof = [
        (0.001, 0.0), (0.085, 0.0), (0.115, 0.032), (0.132, 0.072),
        (0.142, 0.082), (0.144, 0.088), (0.136, 0.089), (0.125, 0.070),
        (0.108, 0.032), (0.082, 0.006), (0.001, 0.005),
    ]
    s_att(make_lathe("Stool_EnamelBasin", basin_prof, segments=36, mat=mats["enamel_basin"], col=col, location=(bx, by, sh)))
    s_att(make_cylinder("Stool_BasinWater", radius=0.116, depth=0.004, segments=32, location=(bx, by, sh + 0.048), mat=mats["water_liquid"], col=col))

    # 2. Wrung-out damp linen compress cloth draped over the front lip of the basin!
    cl_pts = [
        (bx - 0.02, by - 0.03, sh + 0.035),
        (bx - 0.01, by - 0.095, sh + 0.085),
        (bx + 0.01, by - 0.135, sh + 0.093),
        (bx + 0.02, by - 0.152, sh + 0.068),
        (bx + 0.025, by - 0.165, sh + 0.020),
        (bx + 0.035, by - 0.180, sh - 0.035),
    ]
    s_att(make_ribbon_mesh("Stool_DampCloth", cl_pts, widths=[0.07, 0.09, 0.095, 0.085, 0.08, 0.09], thickness=0.0045, mat=mats["damp_cloth"], col=col))

    # 3. Partially unrolled beige elastic ankle wrap (spiral roll + loose tail draping off stool corner!)
    ex, ey = 0.13, -0.02
    roll_prof = [(0.014, 0.0), (0.034, 0.0), (0.034, 0.062), (0.014, 0.062), (0.014, 0.0)]
    s_att(make_lathe("Stool_ElasticRoll", roll_prof, segments=28, mat=mats["elastic_bandage"], col=col,
                     location=(ex, ey, sh + 0.034), rotation=(math.radians(90), 0, math.radians(22))))
    # Unrolled strip draping across bench and down over front edge!
    band_pts = [
        (ex - 0.01, ey - 0.02, sh + 0.006),
        (ex + 0.04, ey - 0.07, sh + 0.004),
        (ex + 0.07, ey - 0.135, sh + 0.004),
        (ex + 0.085, ey - 0.175, sh - 0.018),
        (ex + 0.095, ey - 0.188, sh - 0.095),
        (ex + 0.088, ey - 0.182, sh - 0.185),
    ]
    s_att(make_ribbon_mesh("Stool_ElasticStrip", band_pts, widths=0.056, thickness=0.0022, mat=mats["elastic_bandage"], col=col))

    # 4. Roll of white athletic/medical toe tape + small round salve tin!
    tape_prof = [(0.016, 0.0), (0.032, 0.0), (0.032, 0.028), (0.016, 0.028), (0.016, 0.0)]
    s_att(make_lathe("Stool_MedicalTape", tape_prof, segments=28, mat=mats["medical_tape"], col=col, location=(0.18, 0.085, sh)))
    s_att(make_cylinder("Stool_SalveTin", radius=0.026, depth=0.016, segments=24, location=(0.08, 0.105, sh + 0.008), mat=mats["aged_brass"], col=col, bevel=0.002))


def build_peg_rail_timeline_and_late_clues(mats, col="Props"):
    """Right-wall wooden peg rail carrying Vera's 40-year timeline of retired pointe shoes,
    tulle skirt, knit leg warmers, empty crooked coat hanger, & satin shoe bag;
    plus brass wall clock at 5:42 AM, bare brass picture nail in the back-wall ghost-mark,
    and single dropped tortoiseshell hairpin at the ajar exit door threshold!
    """
    # ------------------------------------------------------------------
    # 1. PAINTED WOODEN PEG RAIL ON RIGHT WALL (x = ROOM_X_MAX, y = 1.45..2.98, z = 1.56)
    # ------------------------------------------------------------------
    rail_y0, rail_y1 = 1.48, 2.98
    rail_z = 1.56
    rail_x = ROOM_X_MAX - 0.014
    make_box("PegRail_Board", (0.024, rail_y1 - rail_y0, 0.092), (rail_x, (rail_y0 + rail_y1) * 0.5, rail_z),
             mat=mats["painted_trim"], col=col, bevel=0.004)

    peg_ys = [1.62, 1.84, 2.06, 2.28, 2.50, 2.72, 2.88]
    peg_prof = [(0.009, 0.0), (0.009, 0.012), (0.007, 0.055), (0.012, 0.068), (0.011, 0.076), (0.001, 0.078)]
    for pi, py in enumerate(peg_ys):
        make_lathe(f"PegRail_Peg_{pi}", peg_prof, segments=18, mat=mats["painted_trim"], col=col,
                   location=(rail_x - 0.010, py, rail_z), rotation=(0, math.radians(-90), 0))

    # TIMELINE OF 4 PROGRESSIVELY OLDER, SCUFFED, YELLOWED POINTE-SHOE PAIRS!
    # Organic variation in hang heights, tilts, & twists so they look genuinely retired over decades!
    hang_presets = [
        [(0.28, -0.028, 28.0, -72.0), (0.39, +0.036, -22.0, -84.0)],
        [(0.36, -0.034, 15.0, -82.0), (0.31, +0.030, -30.0, -70.0)],
        [(0.26, -0.025, 34.0, -68.0), (0.43, +0.038, -12.0, -86.0)],
        [(0.34, -0.030, 18.0, -78.0), (0.45, +0.034, -26.0, -74.0)],
    ]
    for idx in range(4):
        py = peg_ys[idx]
        age_idx = idx + 1
        m_sat = mats[f"pointe_age_{age_idx}"]
        for sub_i, (dz, dy_off, yaw_d, pitch_d) in enumerate(hang_presets[idx]):
            peg_tip = Vector((rail_x - 0.056, py, rail_z + 0.005))
            shoe_pos = Vector((rail_x - 0.056 - sub_i * 0.026, py + dy_off, rail_z - dz))
            r_pts = [
                peg_tip + Vector((0, -0.005, 0.004)),
                (peg_tip + shoe_pos) * 0.5 + Vector((-0.012, dy_off * 0.35, 0.015)),
                shoe_pos + Vector((0, 0, 0.038)),
            ]
            make_ribbon_mesh(f"TimelineRibbon_{idx}_{sub_i}", r_pts, widths=0.014, thickness=0.0008, mat=m_sat, col=col)
            make_pointe_shoe(
                f"TimelinePointe_{idx}_{sub_i}",
                mat_satin=m_sat,
                mat_sole=mats["suede_sole"],
                mat_ribbon=m_sat,
                mat_lining=mats["pointe_lining"],
                col=col,
                location=shoe_pos,
                rotation=(math.radians(pitch_d), math.radians(16.0 if sub_i == 0 else -18.0), math.radians(90.0 + yaw_d)),
                scale=1.00 - idx * 0.035,
                with_floor_ribbons=False,
            )

    # Peg 4 (y = 2.50): Hanging pale dusty-ivory TULLE REHEARSAL SKIRT & CHUNKY-KNIT PLUM LEG WARMERS!
    ty = peg_ys[4]
    bm_t = bmesh.new()
    nu, nv = 26, 20
    t_grid = []
    for iv in range(nv):
        v = iv / (nv - 1)
        row = []
        for iu in range(nu):
            u = iu / (nu - 1)
            ang = -math.pi * 0.7 + u * math.pi * 1.4
            rad = 0.018 + 0.145 * (v ** 0.85) + 0.022 * v * math.sin(u * math.pi * 9.0)
            lx = rail_x - 0.055 - abs(math.cos(ang)) * rad * 0.55 - 0.02 * v
            ly = ty + math.sin(ang) * rad * 0.85
            lz = rail_z - 0.01 - v * 0.56
            row.append(bm_t.verts.new((lx, ly, lz)))
        t_grid.append(row)
    for iv in range(nv - 1):
        for iu in range(nu - 1):
            bm_t.faces.new((t_grid[iv][iu], t_grid[iv][iu + 1], t_grid[iv + 1][iu + 1], t_grid[iv + 1][iu]))
    tulle_obj = make_mesh_object("HangingTulleSkirt", bm_t, mat=mats["tulle_skirt"], col=col, smooth=True)
    add_subsurf(tulle_obj, levels=1, render_levels=2)

    # Chunky-knit plum wool leg warmers draped organically over the left stretch of the wooden ballet barre!
    # (Eliminates crowding on peg 5 AND adds a rich textile note beside the studio mirror!)
    barre_y = ROOM_Y_MAX - 0.165
    barre_z = 1.04
    for sgn, x_lw in [(-1.0, -1.26), (+1.0, -1.16)]:
        lw_pts = [
            (x_lw, barre_y + 0.040, barre_z - 0.19),
            (x_lw, barre_y + 0.036, barre_z - 0.06),
            (x_lw, barre_y + 0.025, barre_z + 0.032),
            (x_lw, barre_y - 0.025, barre_z + 0.032),
            (x_lw + sgn * 0.010, barre_y - 0.038, barre_z - 0.09),
            (x_lw + sgn * 0.018, barre_y - 0.042, barre_z - 0.25),
        ]
        make_curve_tube(f"BarreLegWarmer_{sgn:+.0f}", lw_pts, radius=0.030, radii=[0.9, 1.0, 0.78, 0.78, 1.02, 0.94], bevel_res=7, mat=mats["knit_legwarmers"], col=col)

    # Soft pleated drawstring cloth shoe pouch hanging cleanly UNOBSTRUCTED on peg 5!
    lwy = peg_ys[5]
    bm_bag = bmesh.new()
    nb_u, nb_v = 28, 18
    b_grid = []
    bag_top = rail_z - 0.075
    bag_h = 0.27
    for iv in range(nb_v):
        v = iv / (nb_v - 1)  # 0 = ruffled open drawstring top -> 1 = flat rounded bottom
        row = []
        # Pinched tightly at drawstring neck (v=0.14), softly slumped flat bag belly below!
        if v < 0.14:
            r_y = 0.036 - 0.014 * (v / 0.14)
            r_x = 0.018 - 0.006 * (v / 0.14)
        else:
            t = (v - 0.14) / 0.86
            r_y = 0.022 + 0.068 * math.sin(t * math.pi * 0.72) ** 0.75
            r_x = 0.012 + 0.020 * math.sin(t * math.pi * 0.85)
        for iu in range(nb_u):
            ang = 2.0 * math.pi * iu / nb_u
            pleat = 0.0065 * math.sin(ang * 7.0 + v * 1.5) * (1.0 - 0.4 * v)
            lx = rail_x - 0.056 + (r_x + pleat * 0.6) * math.cos(ang)
            ly = lwy - 0.012 + (r_y + pleat) * math.sin(ang)
            lz = bag_top - v * bag_h
            row.append(bm_bag.verts.new((lx, ly, lz)))
        b_grid.append(row)
    for iv in range(nb_v - 1):
        for iu in range(nb_u):
            iun = (iu + 1) % nb_u
            bm_bag.faces.new((b_grid[iv][iu], b_grid[iv][iun], b_grid[iv + 1][iun], b_grid[iv + 1][iu]))
    # Close bottom seam
    bm_bag.faces.new(list(reversed(b_grid[-1])))
    bag_obj = make_mesh_object("HangingSatinShoeBag", bm_bag, mat=mats["satin_bag"], col=col, smooth=True)
    add_subsurf(bag_obj, levels=1, render_levels=2)
    # Cotton drawstring cord loop suspending pouch from peg 5!
    cord_pts = [
        (rail_x - 0.056, lwy - 0.016, bag_top - 0.035),
        (rail_x - 0.058, lwy - 0.008, rail_z + 0.006),
        (rail_x - 0.056, lwy + 0.008, rail_z + 0.006),
        (rail_x - 0.056, lwy - 0.006, bag_top - 0.035),
    ]
    make_curve_tube("ShoeBag_Drawstring", cord_pts, radius=0.0022, bevel_res=4, mat=mats["pointe_ribbon"], col=col)

    # Peg 6 (y = 2.88 — right beside the slightly ajar exit door!!):
    # EMPTY WOODEN COAT HANGER left crookedly swinging in the cool doorway rim-light!
    hy = peg_ys[6]
    h_piv = bpy.data.objects.new("EmptyCoatHanger_Root", None)
    h_piv.location = (rail_x - 0.068, hy, rail_z + 0.005)
    h_piv.rotation_euler = (math.radians(12.0), math.radians(-8.0), math.radians(52.0))  # angled cleanly toward camera & hallway light!
    link_obj(h_piv, col)

    # Wire hook
    hook_pts = [(0, 0, 0.012), (0, 0.012, 0.002), (0, 0.0, -0.022), (0, 0.0, -0.065)]
    make_curve_tube("CoatHanger_Hook", hook_pts, radius=0.0022, mat=mats["aged_brass"], col=col).parent = h_piv
    # Sculpted curved wooden shoulder bar
    bar_pts = [
        (0.0, -0.205, -0.155),
        (-0.008, -0.115, -0.105),
        (0.0, 0.0, -0.065),
        (0.008, 0.115, -0.105),
        (0.0, 0.205, -0.155),
    ]
    make_curve_tube("CoatHanger_Bar", bar_pts, radius=0.0095, radii=[0.85, 1.0, 1.1, 1.0, 0.85], mat=mats["stool_wood"], col=col).parent = h_piv
    # Lower horizontal trouser bar
    make_cylinder("CoatHanger_BottomBar", radius=0.0045, depth=0.36, location=(0, 0, -0.158), rotation=(math.radians(90), 0, 0), mat=mats["stool_wood"], col=col).parent = h_piv

    # ------------------------------------------------------------------
    # 2. VINTAGE ROUND BRASS-AND-ENAMEL WALL CLOCK READING 5:42 AM!!
    # ------------------------------------------------------------------
    clk_root = bpy.data.objects.new("WallClock_Root", None)
    clk_root.location = (1.24, ROOM_Y_MAX - 0.028, 2.24)
    link_obj(clk_root, col)

    cr = 0.165
    # Deep brass drum casing & bezel
    make_cylinder("WallClock_Case", radius=cr, depth=0.056, segments=48, location=(0, 0, 0),
                  rotation=(math.radians(90), 0, 0), mat=mats["aged_brass"], col=col, bevel=0.006).parent = clk_root
    # Cream enamel dial
    make_cylinder("WallClock_Dial", radius=cr - 0.015, depth=0.006, segments=48, location=(0, -0.028, 0),
                  rotation=(math.radians(90), 0, 0), mat=mats["clock_face"], col=col).parent = clk_root
    # 12 crisp raised dark hour indices
    for hi in range(12):
        ang = math.radians(90.0 - hi * 30.0)
        is_card = (hi % 3 == 0)
        ilen = 0.026 if is_card else 0.015
        iw = 0.0075 if is_card else 0.0042
        ir = cr - 0.030 - ilen * 0.5
        make_box(f"WallClock_Tick_{hi}", (ilen, 0.004, iw),
                 (ir * math.cos(ang), -0.032, ir * math.sin(ang)),
                 rotation=(0, -ang, 0), mat=mats["forged_iron"], col=col).parent = clk_root

    # Bold dark hands clearly pointing to 5:42 AM!
    h_ang = math.radians(90.0 - 5.7 * 30.0)
    m_ang = math.radians(90.0 - 42.0 * 6.0)
    hlen, mlen = 0.084, 0.122
    make_box("WallClock_HourHand", (hlen, 0.004, 0.011),
             (hlen * 0.42 * math.cos(h_ang), -0.036, hlen * 0.42 * math.sin(h_ang)),
             rotation=(0, -h_ang, 0), mat=mats["forged_iron"], col=col).parent = clk_root
    make_box("WallClock_MinuteHand", (mlen, 0.004, 0.007),
             (mlen * 0.45 * math.cos(m_ang), -0.040, mlen * 0.45 * math.sin(m_ang)),
             rotation=(0, -m_ang, 0), mat=mats["forged_iron"], col=col).parent = clk_root
    make_cylinder("WallClock_CenterPin", radius=0.009, depth=0.012, location=(0, -0.040, 0),
                  rotation=(math.radians(90), 0, 0), mat=mats["polished_brass"], col=col).parent = clk_root
    # Anti-glare crystal over clock dial so 5:42 is crystal clear!
    make_cylinder("WallClock_Glass", radius=cr - 0.014, depth=0.002, segments=48, location=(0, -0.045, 0),
                  rotation=(math.radians(90), 0, 0), mat=mats["clock_glass"], col=col).parent = clk_root

    # ------------------------------------------------------------------
    # 3. LATE DISCOVERY A: BARE BRASS PICTURE NAIL IN THE BACK-WALL GHOST-MARK!
    #    Centered near top of the unfaded sage-teal rectangle at (0.66, 4.20, 1.78 + 0.16 = 1.94)!
    # ------------------------------------------------------------------
    nail_x, nail_z = 0.66, 1.94
    make_cylinder("GhostMark_PictureNailShaft", radius=0.0026, depth=0.036, segments=12,
                  location=(nail_x, ROOM_Y_MAX - 0.016, nail_z), rotation=(math.radians(102.0), 0, 0),
                  mat=mats["aged_brass"], col=col)
    make_cylinder("GhostMark_PictureNailHead", radius=0.0068, depth=0.004, segments=16,
                  location=(nail_x, ROOM_Y_MAX - 0.034, nail_z + 0.004), rotation=(math.radians(102.0), 0, 0),
                  mat=mats["polished_brass"], col=col)
    # Small brass wall hanger hook under nail
    make_box("GhostMark_WallHook", (0.012, 0.004, 0.028), (nail_x, ROOM_Y_MAX - 0.004, nail_z - 0.008),
             mat=mats["aged_brass"], col=col)

    # ------------------------------------------------------------------
    # 4. LATE DISCOVERY B: SINGLE DROPPED TORTOISESHELL HAIRPIN AT THE AJAR DOOR THRESHOLD!
    #    Catches the crisp vertical blade of cool morning hallway light as she stepped out!
    # ------------------------------------------------------------------
    dp_x, dp_y = ROOM_X_MAX - 0.30, DOOR_Y0 + 0.16
    ang = math.radians(38.0)
    ca, sa = math.cos(ang), math.sin(ang)
    dp_local = [
        (0.0, -0.005, 0.002), (0.032, -0.0055, 0.003), (0.062, -0.0035, 0.0025),
        (0.068, 0.0, 0.003),
        (0.062, 0.0035, 0.0025), (0.032, 0.0055, 0.003), (0.0, 0.005, 0.002),
    ]
    dp_pts = [(dp_x + lx * ca - ly * sa, dp_y + lx * sa + ly * ca, lz) for lx, ly, lz in dp_local]
    make_curve_tube("DoorThreshold_DroppedHairpin", dp_pts, radius=0.0015, bevel_res=4, mat=mats["tortoiseshell"], col=col)


def build_story_props(mats):
    build_billowing_curtain_and_sill_props(mats)
    build_music_stand_scores_and_metronome(mats)
    build_rehearsal_stool_and_care_props(mats)
    build_peg_rail_timeline_and_late_clues(mats)
