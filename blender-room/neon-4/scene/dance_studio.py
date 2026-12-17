"""Dance Studio Identity Cluster:
- Wall-mounted turned wooden ballet barre with 3 sculpted cast-brass wall brackets
- Tall dark-wood-framed leaning studio mirror (reflecting dawn window, billowing curtain & empty chair!)
- Wooden floor rosin box filled with crushed rosin crystals
- Reusable sculptural satin POINTE SHOE generator (flat pleated toe platform, curved low vamp,
  leather outsole, hollow lining, drawstring bow, and organically draped silk ribbons!)
- Hero pair of freshly untied blush-satin pointe shoes on the sunlit floor beside the chair
- Steam-bent wooden Thonet bentwood chair pushed sharply back & angled askew
- Pale oatmeal chunky-knit wool cardigan draped & half-sliding off the chair back
- Frayed vintage woven kilim floor runner (corner subtly bunched by pushed-back chair leg!)
- Metal/wire wastebasket overflowing with crumpled papers & discarded satin ribbon
"""

import math
import random
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler
from .utils import (
    make_box, make_cylinder, make_lathe, make_curve_tube,
    make_ribbon_mesh, make_mesh_object, add_subsurf, add_solidify,
    assign_material, link_obj,
)
from .architecture import ROOM_X_MIN, ROOM_X_MAX, ROOM_Y_MAX


def make_pointe_shoe(name, mat_satin, mat_sole, mat_ribbon, col="Studio",
                     location=(0, 0, 0), rotation=(0, 0, 0), scale=1.0,
                     with_floor_ribbons=False, ribbon_seed=1, mat_lining=None):
    """Build a genuinely HOLLOW, anatomically sculpted satin ballet pointe shoe!

    Local coordinates:
    - Heel at y = -0.105, flat squared toe platform at y = +0.114 (22 cm adult shoe)
    - Sole rests on z = 0.0
    - True hollow U-shaped foot opening with crisp satin-bound collar rim & cotton interior lining!
    """
    root = bpy.data.objects.new(name, None)
    root.location = location
    root.rotation_euler = rotation
    root.scale = (scale, scale, scale)
    link_obj(root, col)

    # 1. CLOSED OUTER SATIN SHELL built as a smooth loft, then hollowed cleanly along the top foot opening!
    # Stations: (y, half_width, bot_z, top_z, sq_factor, is_open_collar, collar_lip_z)
    stations = [
        (-0.106, 0.013, 0.008, 0.042, 0.10, False, 0.0),
        (-0.096, 0.025, 0.002, 0.056, 0.12, True,  0.054),
        (-0.072, 0.029, 0.000, 0.052, 0.12, True,  0.046),
        (-0.040, 0.027, 0.001, 0.044, 0.15, True,  0.037),
        (-0.006, 0.030, 0.001, 0.042, 0.22, True,  0.035),
        ( 0.028, 0.034, 0.000, 0.044, 0.36, True,  0.038),
        ( 0.052, 0.036, 0.000, 0.047, 0.52, False, 0.047),  # vamp throat crest!
        ( 0.084, 0.032, 0.001, 0.046, 0.78, False, 0.046),  # hardened toe box
        ( 0.108, 0.024, 0.003, 0.040, 0.90, False, 0.040),  # toe platform edge
        ( 0.114, 0.019, 0.006, 0.037, 0.92, False, 0.037),  # flat squared pointe platform!
    ]

    bm = bmesh.new()
    n_ang = 28
    rings = []
    # Track which angular indices are open (upper mouth around ang = 0 -> index 0..3 and 25..27)
    open_indices = {0, 1, 2, 3, n_ang - 3, n_ang - 2, n_ang - 1}

    for si, (y, hw, bz, tz, sq, is_open, lip_z) in enumerate(stations):
        ring = []
        zc = (bz + tz) * 0.5
        hz = (tz - bz) * 0.5
        for ai in range(n_ang):
            ang = 2.0 * math.pi * ai / n_ang  # 0 = top center, pi/2 = +X, pi = bottom, 3pi/2 = -X
            sa = math.sin(ang)
            ca = math.cos(ang)
            p_exp = 1.0 - 0.38 * sq
            x_u = math.copysign(abs(sa) ** p_exp, sa)
            z_u = math.copysign(abs(ca) ** p_exp, ca)
            px = x_u * hw
            pz = zc + z_u * hz
            if ca < -0.35:
                pz = max(bz, pz - 0.002)
            # Shape collar lip smoothly on open stations
            if is_open and ca > 0.25:
                pz = min(pz, lip_z)
            ring.append(bm.verts.new((px, y, pz)))
        rings.append(ring)

    # Create faces, SKIPPING the top-mouth faces along the open foot collar (si = 1..5)!
    for si in range(len(stations) - 1):
        r0, r1 = rings[si], rings[si + 1]
        is_open_seg = stations[si][5] and stations[si + 1][5]
        # Also open the transition into the vamp throat gently (si=5->6) for middle 5 angles
        for ai in range(n_ang):
            an = (ai + 1) % n_ang
            if is_open_seg and (ai in open_indices and an in open_indices):
                continue
            if si == 0 and stations[1][5] and (ai in {0, 1, n_ang - 1} and an in {0, 1, n_ang - 1}):
                continue
            if si == 5 and (ai in {0, 1, 2, n_ang - 2, n_ang - 1} and an in {0, 1, 2, n_ang - 2, n_ang - 1}):
                continue
            try:
                bm.faces.new((r0[ai], r0[an], r1[an], r1[ai]))
            except ValueError:
                pass

    # Cap heel back & flat squared pointe tip!
    try:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    except ValueError:
        pass

    shoe_body = make_mesh_object(f"{name}_Upper", bm, mat=mat_satin, col=col, smooth=True)
    # Real leather/canvas wall thickness (~3mm inward) so the collar rim reads crisp and hollow!
    add_solidify(shoe_body, thickness=0.0035, offset=-1.0)
    add_subsurf(shoe_body, levels=1, render_levels=2)
    shoe_body.parent = root

    # Soft pale cotton elliptical insole pad resting snugly INSIDE the hollow foot cavity (zero poke-through!)
    bm_in = bmesh.new()
    bmesh.ops.create_circle(bm_in, cap_ends=True, segments=24, radius=1.0)
    bmesh.ops.scale(bm_in, vec=(0.017, 0.068, 1.0), verts=bm_in.verts)
    bmesh.ops.translate(bm_in, vec=(0.0, -0.018, 0.008), verts=bm_in.verts)
    insole = make_mesh_object(f"{name}_Insole", bm_in, mat=mat_lining or mat_sole, col=col, smooth=True)
    insole.parent = root

    # Stitched suede leather outsole beneath arch & ball of foot
    bm_s = bmesh.new()
    sole_pts = [
        (-0.018, -0.085), (0.018, -0.085),
        (0.022, -0.045), (0.017, -0.010),
        (0.027, 0.045), (0.022, 0.095),
        (-0.022, 0.095), (-0.027, 0.045),
        (-0.017, -0.010), (-0.022, -0.045),
    ]
    bot_v = [bm_s.verts.new((x, y, -0.0025)) for x, y in sole_pts]
    top_v = [bm_s.verts.new((x, y, 0.0015)) for x, y in sole_pts]
    bm_s.faces.new(list(reversed(bot_v)))
    bm_s.faces.new(top_v)
    ns = len(sole_pts)
    for i in range(ns):
        j = (i + 1) % ns
        bm_s.faces.new((bot_v[i], bot_v[j], top_v[j], top_v[i]))
    sole_obj = make_mesh_object(f"{name}_Sole", bm_s, mat=mat_sole, col=col, smooth=True)
    sole_obj.parent = root

    # Delicate cotton drawstring bow right at the top center of the vamp throat!
    for sgn in (-1.0, +1.0):
        bow_pts = [
            (0.0, 0.050, 0.046),
            (sgn * 0.011, 0.056, 0.050),
            (sgn * 0.014, 0.046, 0.048),
            (0.0, 0.050, 0.046),
        ]
        b_obj = make_curve_tube(f"{name}_Bow_{sgn:+.0f}", bow_pts, radius=0.0011, bevel_res=3, mat=mat_ribbon, col=col)
        b_obj.parent = root

    # Optional long limp satin ankle ribbons emerging cleanly from collar side & resting ON TOP of rug/floor!
    if with_floor_ribbons:
        bpy.context.view_layer.update()
        mw = root.matrix_world
        rng = random.Random(ribbon_seed)

        def _floor_surface_z(wx, wy):
            # Transform into kilim runner local frame (center (0.48, 2.15), rot_z = -26 deg, w=0.88, l=2.25)
            dx, dy = wx - 0.48, wy - 2.15
            ca, sa = math.cos(math.radians(26.0)), math.sin(math.radians(26.0))
            lx = dx * ca - dy * sa
            ly = dx * sa + dy * ca
            if abs(lx) < 0.46 and abs(ly) < 1.15:
                return 0.0112  # cleanly above 8mm kilim rug surface!
            return 0.0028

        for side_s, tag in [(-1.0, "L"), (+1.0, "R")]:
            # Start neatly at the outer mid-collar seam so ribbon never cuts straight through shoe side!
            lip_w = mw @ Vector((side_s * 0.029, -0.016, 0.035))
            out_dir = (mw.to_3x3() @ Vector((side_s * 0.88, -0.28, 0.0)))
            out_dir.z = 0.0
            if out_dir.length < 1e-4:
                out_dir = Vector((side_s, 0.0, 0.0))
            else:
                out_dir.normalize()

            drop_x = lip_w.x + out_dir.x * 0.062
            drop_y = lip_w.y + out_dir.y * 0.062
            z_drop = _floor_surface_z(drop_x, drop_y)
            ctrl = [
                lip_w,
                Vector((lip_w.x + out_dir.x * 0.028, lip_w.y + out_dir.y * 0.028, max(z_drop + 0.008, lip_w.z * 0.58))),
                Vector((drop_x, drop_y, z_drop + 0.0015)),
            ]
            cx, cy = drop_x, drop_y
            ang = math.atan2(out_dir.y, out_dir.x) + rng.uniform(-0.35, 0.35)
            turn = rng.uniform(-0.40, 0.40)
            for step in range(9):
                turn = 0.70 * turn + rng.uniform(-0.28, 0.28)
                ang += turn
                dl = rng.uniform(0.036, 0.052)
                cx += math.cos(ang) * dl
                cy += math.sin(ang) * dl
                cz = _floor_surface_z(cx, cy) + 0.0022 * (0.5 + 0.5 * math.sin(step * 1.3))
                ctrl.append(Vector((cx, cy, cz)))

            # Catmull-Rom smooth subdivision clamped strictly above rug/oak floor!
            smooth_pts = []
            for ci in range(len(ctrl) - 1):
                p0 = ctrl[max(0, ci - 1)]
                p1 = ctrl[ci]
                p2 = ctrl[ci + 1]
                p3 = ctrl[min(len(ctrl) - 1, ci + 2)]
                for sub in range(5):
                    t = sub / 5.0
                    t2, t3 = t * t, t * t * t
                    pt = 0.5 * (
                        (2.0 * p1)
                        + (-p0 + p2) * t
                        + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
                        + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3
                    )
                    pt.z = max(_floor_surface_z(pt.x, pt.y), pt.z)
                    smooth_pts.append(pt)
            smooth_pts.append(ctrl[-1])
            make_ribbon_mesh(f"{name}_Ribbon_{tag}", smooth_pts, widths=0.019, thickness=0.0009, mat=mat_ribbon, col=col)

    return root


def build_ballet_barre_and_mirror(mats, col="Studio"):
    """Wall-mounted turned wooden ballet barre, tall leaning studio mirror, and floor rosin box."""
    # ------------------------------------------------------------------
    # 1. WALL-MOUNTED TURNED ASH BALLET BARRE (runs across back wall!)
    # ------------------------------------------------------------------
    barre_y = ROOM_Y_MAX - 0.165
    barre_z = 1.04
    bx0, bx1 = -1.92, 0.96
    b_len = bx1 - bx0
    b_mid = (bx0 + bx1) * 0.5

    # Main turned honey-ash handrail
    make_cylinder(
        "BalletBarre_Rail",
        radius=0.023,
        depth=b_len,
        segments=32,
        location=(b_mid, barre_y, barre_z),
        rotation=(0, math.radians(90), 0),
        mat=mats["ash_barre"],
        col=col,
        bevel=0.008,
    )
    # 3 classic cast-brass wall brackets with circular wall flanges & curved support arms
    for bi, bx in enumerate((-1.62, -0.46, 0.72)):
        # Wall flange plate
        make_cylinder(
            f"BarreBracket_Flange_{bi}",
            radius=0.044,
            depth=0.012,
            segments=24,
            location=(bx, ROOM_Y_MAX - 0.006, barre_z - 0.115),
            rotation=(math.radians(90), 0, 0),
            mat=mats["aged_brass"],
            col=col,
            bevel=0.003,
        )
        # Sculpted S-curve arm from wall flange up to rail collar
        arm_pts = [
            (bx, ROOM_Y_MAX - 0.008, barre_z - 0.115),
            (bx, ROOM_Y_MAX - 0.075, barre_z - 0.115),
            (bx, ROOM_Y_MAX - 0.145, barre_z - 0.085),
            (bx, barre_y, barre_z - 0.030),
        ]
        make_curve_tube(f"BarreBracket_Arm_{bi}", arm_pts, radius=0.010, bevel_res=6, mat=mats["aged_brass"], col=col)
        # Brass saddle collar hugging rail
        make_cylinder(
            f"BarreBracket_Collar_{bi}",
            radius=0.0265,
            depth=0.036,
            segments=24,
            location=(bx, barre_y, barre_z),
            rotation=(0, math.radians(90), 0),
            mat=mats["aged_brass"],
            col=col,
            bevel=0.002,
        )

    # ------------------------------------------------------------------
    # 2. TALL LEANING STUDIO MIRROR (dark-wood frame, angled back against back wall!)
    #    Positioned behind the barre so the barre runs across its front — classic dance studio!
    # ------------------------------------------------------------------
    mw = 1.06   # wide rehearsal mirror
    mh = 2.08   # tall full-length mirror
    mt = 0.052
    lean_deg = -4.2  # leaned safely back against the wall behind the barre

    m_piv = bpy.data.objects.new("StudioMirror_Pivot", None)
    # Foot sits flush on oak floorboards at y = ROOM_Y_MAX - 0.195; top leans right against wall!
    m_piv.location = (-0.52, ROOM_Y_MAX - 0.21, 0.0)
    m_piv.rotation_euler = (math.radians(lean_deg), 0.0, 0.0)
    link_obj(m_piv, col)

    fw = 0.078  # heavy dark wood frame border width
    parts = []
    parts.append(make_box("StudioMirror_FrameL", (fw, mt, mh), (-mw * 0.5 + fw * 0.5, 0, mh * 0.5), mat=mats["dark_frame_wood"], col=col, bevel=0.006))
    parts.append(make_box("StudioMirror_FrameR", (fw, mt, mh), (mw * 0.5 - fw * 0.5, 0, mh * 0.5), mat=mats["dark_frame_wood"], col=col, bevel=0.006))
    parts.append(make_box("StudioMirror_FrameTop", (mw, mt + 0.012, fw + 0.015), (0, -0.004, mh - (fw + 0.015) * 0.5), mat=mats["dark_frame_wood"], col=col, bevel=0.007))
    parts.append(make_box("StudioMirror_FrameBot", (mw, mt, fw), (0, 0, fw * 0.5), mat=mats["dark_frame_wood"], col=col, bevel=0.006))
    # Inner stepped gilt/brass fillet lining inside mirror frame
    parts.append(make_box("StudioMirror_FilletL", (0.014, 0.018, mh - fw * 2), (-mw * 0.5 + fw + 0.006, -0.016, mh * 0.5), mat=mats["aged_brass"], col=col))
    parts.append(make_box("StudioMirror_FilletR", (0.014, 0.018, mh - fw * 2), (mw * 0.5 - fw - 0.006, -0.016, mh * 0.5), mat=mats["aged_brass"], col=col))

    # Silvered aged mirror glass plane with clean UVs (for procedural edge foxing!)
    bm_m = bmesh.new()
    gx, gz = (mw - fw * 2 + 0.01) * 0.5, (mh - fw * 2 + 0.01) * 0.5
    v0 = bm_m.verts.new((-gx, -0.006, fw))
    v1 = bm_m.verts.new((gx, -0.006, fw))
    v2 = bm_m.verts.new((gx, -0.006, mh - fw))
    v3 = bm_m.verts.new((-gx, -0.006, mh - fw))
    f = bm_m.faces.new((v0, v1, v2, v3))
    uv_l = bm_m.loops.layers.uv.new("UVMap")
    for lp, uv in zip(f.loops, [(0, 0), (1, 0), (1, 1), (0, 1)]):
        lp[uv_l].uv = uv
    glass_obj = make_mesh_object("StudioMirror_Glass", bm_m, mat=mats["aged_mirror"], col=col, smooth=False)
    parts.append(glass_obj)
    # Backing board
    parts.append(make_box("StudioMirror_Back", (mw - 0.04, 0.012, mh - 0.04), (0, mt * 0.5 - 0.006, mh * 0.5), mat=mats["dark_frame_wood"], col=col))

    for p in parts:
        p.parent = m_piv

    # ------------------------------------------------------------------
    # 3. WOODEN FLOOR ROSIN BOX (clearly visible right in front of mirror & beside rosin scuffs!)
    # ------------------------------------------------------------------
    rx, ry = -0.18, ROOM_Y_MAX - 0.58
    bw, bd, bh = 0.34, 0.25, 0.068
    bt = 0.014
    r_piv = bpy.data.objects.new("RosinBox_Root", None)
    r_piv.location = (rx, ry, 0.0)
    r_piv.rotation_euler = (0.0, 0.0, math.radians(8.0))
    link_obj(r_piv, col)

    r_parts = [
        make_box("RosinBox_Bot", (bw, bd, 0.012), (0, 0, 0.006), mat=mats["pine_rosin_box"], col=col),
        make_box("RosinBox_SideF", (bw, bt, bh), (0, -bd * 0.5 + bt * 0.5, bh * 0.5), mat=mats["pine_rosin_box"], col=col, bevel=0.002),
        make_box("RosinBox_SideB", (bw, bt, bh), (0, bd * 0.5 - bt * 0.5, bh * 0.5), mat=mats["pine_rosin_box"], col=col, bevel=0.002),
        make_box("RosinBox_SideL", (bt, bd - bt * 2, bh), (-bw * 0.5 + bt * 0.5, 0, bh * 0.5), mat=mats["pine_rosin_box"], col=col, bevel=0.002),
        make_box("RosinBox_SideR", (bt, bd - bt * 2, bh), (bw * 0.5 - bt * 0.5, 0, bh * 0.5), mat=mats["pine_rosin_box"], col=col, bevel=0.002),
    ]
    # Mound of crushed rosin powder & 22 faceted crystalline amber-white rosin chunks!
    rng = random.Random(505)
    bm_r = bmesh.new()
    bmesh.ops.create_grid(bm_r, x_segments=12, y_segments=10, size=1.0)
    for v in bm_r.verts:
        v.co.x *= (bw - bt * 2.2) * 0.5
        v.co.y *= (bd - bt * 2.2) * 0.5
        v.co.z = 0.022 + 0.014 * math.exp(-((v.co.x * 7) ** 2 + (v.co.y * 9) ** 2)) + rng.uniform(-0.003, 0.004)
    for _ in range(24):
        ret = bmesh.ops.create_icosphere(bm_r, subdivisions=1, radius=rng.uniform(0.006, 0.015))
        bmesh.ops.scale(bm_r, vec=(rng.uniform(0.7, 1.3), rng.uniform(0.7, 1.3), rng.uniform(0.5, 1.0)), verts=ret["verts"])
        bmesh.ops.translate(bm_r, vec=(rng.uniform(-0.11, 0.11), rng.uniform(-0.07, 0.07), rng.uniform(0.024, 0.042)), verts=ret["verts"])
    r_parts.append(make_mesh_object("RosinBox_CrushedRosin", bm_r, mat=mats["rosin"], col=col, smooth=False))
    for p in r_parts:
        p.parent = r_piv


def build_chair_cardigan_and_floor_shoes(mats, col="Studio"):
    """Pushed-back Thonet bentwood chair with sliding knit cardigan, hero floor pointe shoes,
    bunched frayed woven kilim runner, and overflowing wire wastebasket!
    """
    # ------------------------------------------------------------------
    # 1. STEAM-BENT THONET BENTWOOD CHAIR (pushed sharply back & rotated askew!)
    #    Positioned cleanly with a breath of space so vanity tabletop AND floor pointe shoes shine!
    # ------------------------------------------------------------------
    ch_loc = Vector((0.02, 1.56, 0.0))
    ch_rot_z = math.radians(-110.0)  # Pushed back & angled away from vanity as she stood up!

    ch_root = bpy.data.objects.new("BentwoodChair_Root", None)
    ch_root.location = ch_loc
    ch_root.rotation_euler = (0.0, 0.0, ch_rot_z)
    link_obj(ch_root, col)

    seat_z = 0.455
    seat_r = 0.205

    def c_att(o):
        o.parent = ch_root
        return o

    # Molded dished circular wood seat + bent outer seat hoop
    seat_prof = [
        (0.001, seat_z - 0.014), (seat_r - 0.012, seat_z - 0.014),
        (seat_r, seat_z - 0.008), (seat_r, seat_z + 0.008),
        (seat_r - 0.018, seat_z + 0.012), (seat_r * 0.55, seat_z + 0.005),
        (0.001, seat_z + 0.004),
    ]
    c_att(make_lathe("Chair_Seat", seat_prof, segments=40, mat=mats["bentwood_beech"], col=col))

    # Continuous outer bentwood hoop forming rear legs & tall arched backrest!
    back_loop = [
        (-0.165, -0.175, 0.008),
        (-0.145, -0.155, 0.22),
        (-0.140, -0.150, seat_z),
        (-0.155, -0.185, 0.68),
        (-0.125, -0.215, 0.84),
        (0.0,    -0.228, 0.895),
        (0.125,  -0.215, 0.84),
        (0.155,  -0.185, 0.68),
        (0.140,  -0.150, seat_z),
        (0.145,  -0.155, 0.22),
        (0.165,  -0.175, 0.008),
    ]
    c_att(make_curve_tube("Chair_OuterBackLoop", back_loop, radius=0.0135, bevel_res=7, res_u=20, mat=mats["bentwood_beech"], col=col))

    # Classic inner Thonet U-arch nested inside backrest
    inner_loop = [
        (-0.088, -0.158, seat_z + 0.005),
        (-0.102, -0.192, 0.69),
        (-0.072, -0.212, 0.805),
        (0.0,    -0.220, 0.835),
        (0.072,  -0.212, 0.805),
        (0.102,  -0.192, 0.69),
        (0.088,  -0.158, seat_z + 0.005),
    ]
    c_att(make_curve_tube("Chair_InnerBackArch", inner_loop, radius=0.011, bevel_res=6, res_u=18, mat=mats["bentwood_beech"], col=col))

    # Front splayed bentwood legs + curved leg stretcher ring
    for sgn, tag in [(-1.0, "L"), (+1.0, "R")]:
        leg_pts = [
            (sgn * 0.145, 0.145, seat_z - 0.008),
            (sgn * 0.158, 0.162, 0.24),
            (sgn * 0.175, 0.185, 0.008),
        ]
        c_att(make_curve_tube(f"Chair_FrontLeg_{tag}", leg_pts, radius=0.013, bevel_res=6, mat=mats["bentwood_beech"], col=col))

    # Circular bentwood stretcher ring stabilizing the 4 legs
    ring_pts = [(0.172 * math.cos(2 * math.pi * i / 36), 0.172 * math.sin(2 * math.pi * i / 36), 0.175) for i in range(36)]
    c_att(make_curve_tube("Chair_StretcherRing", ring_pts, radius=0.0095, cyclic=True, mat=mats["bentwood_beech"], col=col))

    # ------------------------------------------------------------------
    # 2. SOFT WARM OATMEAL KNIT WOOL CARDIGAN (draped organically over chair hoop!)
    #    Rounded tapered hems + soft front button placket + limp sleeve resting on seat!
    # ------------------------------------------------------------------
    bm_c = bmesh.new()
    nu, nv = 28, 38
    verts_grid = []
    for iv in range(nv):
        v = iv / (nv - 1)
        row = []
        if v < 0.36:
            t = v / 0.36
            by = -0.055 - 0.135 * t
            bz = seat_z + 0.032 + (0.855 - (seat_z + 0.032)) * (t ** 0.90)
        elif v < 0.56:
            th_a = (v - 0.36) / 0.20 * math.pi
            by = -0.222 + 0.032 * math.cos(th_a)
            bz = 0.855 + 0.050 * math.sin(th_a)
        else:
            t = (v - 0.56) / 0.44
            by = -0.254 - 0.036 * math.sin(t * math.pi * 0.72) - 0.014 * t
            bz = 0.855 - 0.38 * t

        # Organic gathered waist narrowing near bottom hems so it reads as a soft knit sweater, not a blanket!
        taper = 0.74 + 0.26 * math.sin(v * math.pi)
        for iu in range(nu):
            u = iu / (nu - 1)
            half_w = 0.125 * taper
            lx = 0.075 + (u - 0.5) * 2.0 * half_w + 0.022 * v

            top_damp = 1.0 - 0.80 * math.exp(-((v - 0.46) * 6.5) ** 2)
            fold = 0.015 * top_damp * (math.sin(u * math.pi * 5.0 + v * 2.5) + 0.45 * math.cos(u * math.pi * 9.0 - v * 2.2))
            ly = by + fold
            side_drop = 0.045 * max(0.0, (u - 0.42) / 0.58) ** 2 * (1.0 - 0.35 * abs(v - 0.46))
            # Soft rounded hem corners
            edge_round = 0.024 * ((2.0 * u - 1.0) ** 2) * (1.0 if v < 0.15 or v > 0.85 else 0.0)
            lz = bz - side_drop + (edge_round if v > 0.85 else -edge_round * 0.4)
            row.append(bm_c.verts.new((lx, ly, lz)))
        verts_grid.append(row)

    uv_l = bm_c.loops.layers.uv.new("UVMap")
    for iv in range(nv - 1):
        for iu in range(nu - 1):
            f = bm_c.faces.new((
                verts_grid[iv][iu],
                verts_grid[iv][iu + 1],
                verts_grid[iv + 1][iu + 1],
                verts_grid[iv + 1][iu],
            ))
            f.loops[0][uv_l].uv = (iu / (nu - 1), iv / (nv - 1))
            f.loops[1][uv_l].uv = ((iu + 1) / (nu - 1), iv / (nv - 1))
            f.loops[2][uv_l].uv = ((iu + 1) / (nu - 1), (iv + 1) / (nv - 1))
            f.loops[3][uv_l].uv = (iu / (nu - 1), (iv + 1) / (nv - 1))

    cardigan = make_mesh_object("ChairCardigan_Body", bm_c, mat=mats["knit_cardigan"], col=col, smooth=True)
    add_solidify(cardigan, thickness=0.007, offset=0.0)
    add_subsurf(cardigan, levels=1, render_levels=2)
    c_att(cardigan)

    # 3 tiny pearl/wood cardigan buttons tucked along the draped front placket edge!
    for bi, (by_b, bz_b) in enumerate([(-0.145, 0.72), (-0.112, 0.62), (-0.080, 0.52)]):
        c_att(make_cylinder(f"CardiganButton_{bi}", radius=0.0065, depth=0.003, segments=14,
                            location=(-0.015, by_b + 0.012, bz_b), rotation=(math.radians(78), 0, 0),
                            mat=mats["bone_china"], col=col))

    # Limp draped sleeve of cardigan curving down over the chair side onto the edge of the seat!
    sleeve_pts = [
        (0.165, -0.215, 0.845),
        (0.205, -0.175, 0.70),
        (0.212, -0.110, 0.54),
        (0.185, -0.035, 0.465),
        (0.140,  0.030, 0.468),
    ]
    c_att(make_curve_tube(
        "ChairCardigan_Sleeve",
        sleeve_pts,
        radius=0.034,
        radii=[1.05, 0.96, 0.86, 0.78, 0.68],
        bevel_res=8,
        mat=mats["knit_cardigan"],
        col=col,
    ))

    # ------------------------------------------------------------------
    # 3. HERO PAIR OF FRESHLY UNTIED BLUSH-SATIN POINTE SHOES RIGHT IN THE GOLDEN SUN POOL!!
    #    Resting cleanly ON TOP of the sunlit kilim runner right beside the pushed-back chair!
    # ------------------------------------------------------------------
    make_pointe_shoe(
        "HeroPointeShoe_Left",
        mat_satin=mats["pointe_satin_hero"],
        mat_sole=mats["suede_sole"],
        mat_ribbon=mats["pointe_ribbon"],
        mat_lining=mats["pointe_lining"],
        col=col,
        location=(0.40, 1.72, 0.0105),
        rotation=(0.0, 0.0, math.radians(-46.0)),
        scale=1.12,
        with_floor_ribbons=True,
        ribbon_seed=19,
    )
    make_pointe_shoe(
        "HeroPointeShoe_Right",
        mat_satin=mats["pointe_satin_hero"],
        mat_sole=mats["suede_sole"],
        mat_ribbon=mats["pointe_ribbon"],
        mat_lining=mats["pointe_lining"],
        col=col,
        location=(0.63, 1.88, 0.042),
        rotation=(math.radians(4.0), math.radians(74.0), math.radians(28.0)),
        scale=1.12,
        with_floor_ribbons=True,
        ribbon_seed=41,
    )

    # ------------------------------------------------------------------
    # 4. FRAYED VINTAGE WOVEN KILIM FLOOR RUNNER (leading the eye toward the exit door!)
    #    With a subtle realistic crease/rumple where the pushed-back chair leg caught its edge!
    # ------------------------------------------------------------------
    rug_w, rug_l = 0.88, 2.25
    bm_rug = bmesh.new()
    nx, ny = 24, 48
    grid_v = []
    for iy in range(ny):
        v = iy / (ny - 1)
        row = []
        for ix in range(nx):
            u = ix / (nx - 1)
            lx = (u - 0.5) * rug_w
            ly = (v - 0.5) * rug_l
            # Subtle bunched ripple near front-left edge (where chair leg pushed back!)
            d_rumple = math.hypot(lx - (-0.34), ly - (-0.75))
            rumple = 0.022 * math.exp(-(d_rumple * 4.8) ** 2) * (0.5 + 0.5 * math.cos(d_rumple * 24.0))
            lz = 0.003 + rumple + 0.0012 * math.sin(u * 14.0) * math.cos(v * 18.0)
            row.append(bm_rug.verts.new((lx, ly, lz)))
        grid_v.append(row)

    uv_l = bm_rug.loops.layers.uv.new("UVMap")
    for iy in range(ny - 1):
        for ix in range(nx - 1):
            f = bm_rug.faces.new((
                grid_v[iy][ix], grid_v[iy][ix + 1],
                grid_v[iy + 1][ix + 1], grid_v[iy + 1][ix],
            ))
            f.loops[0][uv_l].uv = (ix / (nx - 1), iy / (ny - 1))
            f.loops[1][uv_l].uv = ((ix + 1) / (nx - 1), iy / (ny - 1))
            f.loops[2][uv_l].uv = ((ix + 1) / (nx - 1), (iy + 1) / (ny - 1))
            f.loops[3][uv_l].uv = (ix / (nx - 1), (iy + 1) / (ny - 1))

    rug_obj = make_mesh_object(
        "WovenKilimRunner",
        bm_rug,
        mat=mats["woven_rug"],
        col=col,
        smooth=True,
        location=(0.48, 2.15, 0.0),
        rotation=(0.0, 0.0, math.radians(-26.0)),  # Diagonally bridges vanity/chair -> ajar exit door!
    )
    add_solidify(rug_obj, thickness=0.005, offset=1.0)

    # Fine cotton fringe tassels along both ends of the kilim runner
    rng = random.Random(612)
    fr_cd = bpy.data.curves.new("RugFringe_Curve", type='CURVE')
    fr_cd.dimensions = '3D'
    fr_cd.bevel_depth = 0.0016
    fr_cd.bevel_resolution = 2
    for end_s in (-1.0, +1.0):
        for fi in range(36):
            lx = -rug_w * 0.48 + (fi / 35.0) * rug_w * 0.96
            ly0 = end_s * rug_l * 0.50
            ly1 = end_s * (rug_l * 0.50 + rng.uniform(0.042, 0.068))
            sp = fr_cd.splines.new('POLY')
            sp.points.add(2)
            sp.points[0].co = (lx, ly0, 0.003, 1.0)
            sp.points[1].co = (lx + rng.uniform(-0.008, 0.008), (ly0 + ly1) * 0.5, 0.0025, 1.0)
            sp.points[2].co = (lx + rng.uniform(-0.016, 0.016), ly1, 0.002, 1.0)
    fr_obj = bpy.data.objects.new("KilimRunner_Fringe", fr_cd)
    link_obj(fr_obj, col)
    assign_material(fr_obj, mats["letter_paper"])
    fr_obj.parent = rug_obj

    # ------------------------------------------------------------------
    # 5. WIRE/TIN WASTEBASKET OVERFLOWING WITH CRUMPLED PAPERS & TORN RIBBON!
    # ------------------------------------------------------------------
    wb_x, wb_y = -0.38, 1.98
    wb_h = 0.28
    wb_r0, wb_r1 = 0.105, 0.145
    # Solid base + top & mid brass/iron hoops + 18 vertical wire ribs
    make_cylinder("Wastebasket_Base", radius=wb_r0, depth=0.008, segments=28, location=(wb_x, wb_y, 0.004), mat=mats["forged_iron"], col=col)
    for hz, hr in [(0.015, wb_r0), (wb_h * 0.5, (wb_r0 + wb_r1) * 0.5), (wb_h, wb_r1)]:
        hpts = [(wb_x + hr * math.cos(2 * math.pi * i / 32), wb_y + hr * math.sin(2 * math.pi * i / 32), hz) for i in range(32)]
        make_curve_tube(f"Wastebasket_Ring_{hz:.2f}", hpts, radius=0.0032, cyclic=True, mat=mats["forged_iron"], col=col)
    rib_cd = bpy.data.curves.new("Wastebasket_Ribs", type='CURVE')
    rib_cd.dimensions = '3D'
    rib_cd.bevel_depth = 0.0020
    rib_cd.bevel_resolution = 3
    for i in range(18):
        a = 2.0 * math.pi * i / 18
        sp = rib_cd.splines.new('POLY')
        sp.points.add(1)
        sp.points[0].co = (wb_x + wb_r0 * math.cos(a), wb_y + wb_r0 * math.sin(a), 0.008, 1.0)
        sp.points[1].co = (wb_x + wb_r1 * math.cos(a), wb_y + wb_r1 * math.sin(a), wb_h, 1.0)
    rib_obj = bpy.data.objects.new("Wastebasket_WireRibs", rib_cd)
    link_obj(rib_obj, col)
    assign_material(rib_obj, mats["forged_iron"])

    # 8 finely crumpled paper balls (6 inside overflowing basket + 2 missed balls on oak floorboards!)
    def _make_crumpled_paper(nm, loc, rad, seed, mat):
        rr = random.Random(seed)
        bm_p = bmesh.new()
        bmesh.ops.create_icosphere(bm_p, subdivisions=3, radius=rad)
        for v in bm_p.verts:
            d = v.co.normalized()
            jag = 0.68 + 0.52 * abs(math.sin(d.x * 6.8 + seed) * math.cos(d.y * 5.9 - seed) + 0.35 * math.sin(d.z * 8.4 + d.x * 4.0))
            v.co *= jag * rr.uniform(0.90, 1.10)
        return make_mesh_object(nm, bm_p, mat=mat, col=col, smooth=False, location=loc,
                                rotation=(rr.uniform(0, 6), rr.uniform(0, 6), rr.uniform(0, 6)))

    crumple_spots = [
        (wb_x - 0.03, wb_y + 0.02, 0.09, 0.055, mats["letter_paper"]),
        (wb_x + 0.04, wb_y - 0.02, 0.13, 0.058, mats["sheet_music"]),
        (wb_x - 0.02, wb_y - 0.03, 0.18, 0.062, mats["letter_paper"]),
        (wb_x + 0.05, wb_y + 0.04, 0.22, 0.056, mats["letter_paper"]),
        (wb_x - 0.04, wb_y + 0.01, 0.25, 0.060, mats["sheet_music"]),
        (wb_x + 0.02, wb_y - 0.02, 0.29, 0.052, mats["letter_paper"]),
        # Two missed crumpled notes lying on the sunlit floorboards beside the bin!
        (wb_x + 0.21, wb_y - 0.14, 0.034, 0.044, mats["letter_paper"]),
        (wb_x + 0.14, wb_y + 0.22, 0.030, 0.040, mats["sheet_music"]),
    ]
    for ci, (cx, cy, cz, cr, cm) in enumerate(crumple_spots):
        _make_crumpled_paper(f"CrumpledPaper_{ci}", (cx, cy, cz), cr, 800 + ci * 17, cm)

    # Discarded pink satin ribbon draped over the wastebasket rim onto the floorboards!
    wb_rib_pts = [
        (wb_x + 0.02, wb_y, 0.22),
        (wb_x + 0.11, wb_y - 0.07, 0.285),
        (wb_x + 0.155, wb_y - 0.10, 0.22),
        (wb_x + 0.18, wb_y - 0.13, 0.11),
        (wb_x + 0.22, wb_y - 0.16, 0.005),
        (wb_x + 0.30, wb_y - 0.13, 0.003),
    ]
    make_ribbon_mesh("DiscardedBinRibbon", wb_rib_pts, widths=0.020, thickness=0.0009, mat=mats["pointe_ribbon"], col=col)


def build_dance_studio(mats):
    build_ballet_barre_and_mirror(mats)
    build_chair_cardigan_and_floor_shoes(mats)
