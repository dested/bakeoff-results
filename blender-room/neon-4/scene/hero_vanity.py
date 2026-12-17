"""Hero Foreground Cluster: Antique Walnut Vanity Table in the Dawn Sunbeam.

Contains:
- Walnut vanity table (turned legs, beveled top with teacup ring stain, half-open drawer w/ tucked ribbon & velvet pouch)
- Tilting oval brass-and-wood vanity mirror (aged silver glass reflecting the room)
- HERO CENTERPIECE: Thick severed silver-streaked dancer's braid (true 3-strand geometric helix + 750 fine dark & silver hair strands + frayed blush satin tie + blunt shear-cut end!)
- Freshly cut stray dark & silver hair wisps across tabletop & fallen onto sunlit floorboards
- Heavy forged steel tailor's shears lying wide open beside the braid
- Antique heavy brass studio key laid deliberately on the bare sunlit wood
- Folded thin brass reading spectacles with refractive glass lenses
- Overturned hairpin tin & 22 scattered tortoiseshell / dark-steel ballet chignon pins
- Articulated vintage brass & green-enamel desk lamp — STILL SWITCHED ON!
- Fresh bone-china teacup & saucer with dark tea, silver teaspoon, & delicate backlit wisp of steam
- Second cold stoneware night-mug pushed back on the corner (tea bag string draped over rim)
- Small porcelain ash dish with curled charred letter fragments
- Small ceramic teapot on back corner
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


def _create_turned_leg(name, height=0.73, r_max=0.024, mat=None, col="Vanity", loc=(0, 0, 0)):
    profile = [
        (0.008, 0.000),
        (0.013, 0.015),
        (0.011, 0.040),
        (0.015, 0.060),
        (0.012, 0.075),
        (0.018, 0.450),
        (0.023, 0.560),
        (0.016, 0.585),
        (0.024, 0.610),
        (0.022, 0.640),
        (0.024, height),
    ]
    return make_lathe(name, profile, segments=28, mat=mat, col=col, location=loc, close_caps=True)


def build_vanity_cluster(mats, col="Vanity"):
    """Build the sunlit vanity table and every intimate hero storytelling object upon it.

    Returns world position of the desk lamp bulb so lighting.py can place its warm tungsten spotlight.
    """
    # Place vanity cleanly inside the golden dawn sunbeam on the left golden third!
    table_loc = Vector((-0.82, 1.06, 0.0))
    table_rot_z = math.radians(-10.0)  # Angled organically toward the room & window light!

    root = bpy.data.objects.new("VanityTable_Root", None)
    root.location = table_loc
    root.rotation_euler = (0.0, 0.0, table_rot_z)
    link_obj(root, col)

    tw = 0.96   # X width
    td = 0.52   # Y depth
    th = 0.74   # Z tabletop top surface
    top_t = 0.028

    def attach(obj):
        obj.parent = root
        return obj

    # ------------------------------------------------------------------
    # 1. ANTIQUE WALNUT VANITY TABLE
    # ------------------------------------------------------------------
    attach(make_box(
        "Vanity_Top",
        size=(tw, td, top_t),
        location=(0, 0, th - top_t * 0.5),
        mat=mats["walnut_vanity"],
        col=col,
        bevel=0.005,
        bevel_segs=2,
        smooth=True,
    ))

    # Apron frame under tabletop
    ap_h = 0.095
    ap_z = th - top_t - ap_h * 0.5
    attach(make_box("Vanity_ApronBack", (tw - 0.10, 0.022, ap_h), (0, td * 0.5 - 0.055, ap_z), mat=mats["walnut_vanity"], col=col, bevel=0.002))
    attach(make_box("Vanity_ApronLeft", (0.022, td - 0.11, ap_h), (-tw * 0.5 + 0.055, 0, ap_z), mat=mats["walnut_vanity"], col=col, bevel=0.002))
    attach(make_box("Vanity_ApronRight", (0.022, td - 0.11, ap_h), (tw * 0.5 - 0.055, 0, ap_z), mat=mats["walnut_vanity"], col=col, bevel=0.002))
    # Front apron flanks around center drawer
    attach(make_box("Vanity_ApronFrontL", (0.20, 0.022, ap_h), (-tw * 0.5 + 0.15, -td * 0.5 + 0.055, ap_z), mat=mats["walnut_vanity"], col=col, bevel=0.002))
    attach(make_box("Vanity_ApronFrontR", (0.20, 0.022, ap_h), (tw * 0.5 - 0.15, -td * 0.5 + 0.055, ap_z), mat=mats["walnut_vanity"], col=col, bevel=0.002))

    # 4 lathe-turned walnut legs
    for lx in (-tw * 0.5 + 0.065, tw * 0.5 - 0.065):
        for ly in (-td * 0.5 + 0.065, td * 0.5 - 0.065):
            attach(_create_turned_leg(f"VanityLeg_{lx:+.2f}_{ly:+.2f}", height=th - top_t, mat=mats["walnut_vanity"], col=col, loc=(lx, ly, 0)))

    # Half-open center drawer (pulled out ~11 cm toward viewer, with blush ribbon trailing out!)
    dr_w = 0.42
    dr_y = -td * 0.5 - 0.055
    attach(make_box("Vanity_DrawerFront", (dr_w, 0.020, ap_h - 0.012), (0, dr_y, ap_z), mat=mats["walnut_vanity"], col=col, bevel=0.003))
    attach(make_box("Vanity_DrawerBot", (dr_w - 0.02, 0.28, 0.010), (0, dr_y + 0.14, ap_z - ap_h * 0.5 + 0.012), mat=mats["walnut_vanity"], col=col))
    attach(make_box("Vanity_DrawerSideL", (0.014, 0.28, ap_h - 0.022), (-dr_w * 0.5 + 0.014, dr_y + 0.14, ap_z), mat=mats["walnut_vanity"], col=col))
    attach(make_box("Vanity_DrawerSideR", (0.014, 0.28, ap_h - 0.022), (dr_w * 0.5 - 0.014, dr_y + 0.14, ap_z), mat=mats["walnut_vanity"], col=col))
    # Brass drawer knob
    knob_prof = [(0.006, 0.0), (0.006, 0.012), (0.014, 0.018), (0.015, 0.024), (0.008, 0.028), (0.001, 0.029)]
    attach(make_lathe("Vanity_DrawerKnob", knob_prof, segments=20, mat=mats["aged_brass"], col=col, location=(0, dr_y - 0.010, ap_z), rotation=(math.radians(90), 0, 0)))

    # Frayed blush satin ribbon spilling gently out over the open drawer front
    dr_rib_pts = [
        (0.08, dr_y + 0.10, ap_z - 0.02),
        (0.11, dr_y + 0.01, ap_z + 0.036),
        (0.125, dr_y - 0.018, ap_z + 0.022),
        (0.135, dr_y - 0.028, ap_z - 0.045),
        (0.128, dr_y - 0.022, ap_z - 0.125),
        (0.142, dr_y - 0.030, ap_z - 0.195),
    ]
    attach(make_ribbon_mesh("DrawerSpillRibbon", dr_rib_pts, widths=0.018, thickness=0.0012, mat=mats["pointe_ribbon"], col=col))

    # Small folded velvet/satin pouch inside the open drawer
    attach(make_box("DrawerVelvetPouch", (0.11, 0.09, 0.026), (-0.07, dr_y + 0.08, ap_z - 0.022), rotation=(0, 0, 0.25), mat=mats["knit_legwarmers"], col=col, bevel=0.010, bevel_segs=2, smooth=True))

    # ------------------------------------------------------------------
    # 2. TILTING OVAL TABLETOP VANITY MIRROR (back-center of vanity)
    # ------------------------------------------------------------------
    m_base_y = 0.145
    m_base_x = -0.02
    # Curved base plinth & two turned upright posts
    attach(make_box("VanityMirror_Base", (0.34, 0.11, 0.022), (m_base_x, m_base_y, th + 0.011), mat=mats["walnut_vanity"], col=col, bevel=0.005, smooth=True))
    post_prof = [(0.014, 0.0), (0.010, 0.03), (0.013, 0.06), (0.009, 0.24), (0.014, 0.265), (0.008, 0.285), (0.011, 0.30)]
    for sx in (-0.155, +0.155):
        attach(make_lathe(f"VanityMirror_Post_{sx:+.2f}", post_prof, segments=20, mat=mats["walnut_vanity"], col=col, location=(m_base_x + sx, m_base_y, th + 0.020), close_caps=True))
        attach(make_cylinder(f"VanityMirror_Pin_{sx:+.2f}", radius=0.008, depth=0.024, location=(m_base_x + sx * 0.90, m_base_y, th + 0.245), rotation=(0, math.radians(90), 0), mat=mats["aged_brass"], col=col))

    # Tilted oval mirror frame & silvered glass (tilted slightly upward ~11° as if she just stood up!)
    m_pivot = bpy.data.objects.new("VanityMirror_Pivot", None)
    m_pivot.location = (m_base_x, m_base_y, th + 0.245)
    m_pivot.rotation_euler = (math.radians(-11.0), 0.0, math.radians(5.0))
    link_obj(m_pivot, col)
    m_pivot.parent = root

    # Build smooth oval bezel ring using curve tube
    oval_pts = []
    rx_m, rz_m = 0.132, 0.178
    for i in range(48):
        ang = 2.0 * math.pi * i / 48
        oval_pts.append((rx_m * math.cos(ang), 0.0, rz_m * math.sin(ang)))
    m_frame = make_curve_tube("VanityMirror_OvalFrame", oval_pts, radius=0.012, bevel_res=8, cyclic=True, mat=mats["walnut_vanity"], col=col)
    m_frame.parent = m_pivot

    # Oval glass disc + walnut backing
    bm_g = bmesh.new()
    bmesh.ops.create_circle(bm_g, cap_ends=True, segments=48, radius=1.0)
    bmesh.ops.scale(bm_g, vec=(rx_m - 0.005, rz_m - 0.005, 1.0), verts=bm_g.verts)
    uv_l = bm_g.loops.layers.uv.new("UVMap")
    for f in bm_g.faces:
        for lp in f.loops:
            lp[uv_l].uv = (lp.vert.co.x / (2 * rx_m) + 0.5, lp.vert.co.y / (2 * rz_m) + 0.5)
    # Rotate from XY plane into XZ plane facing -Y
    bmesh.ops.rotate(bm_g, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(90), 3, 'X'), verts=bm_g.verts)
    m_glass = make_mesh_object("VanityMirror_Glass", bm_g, mat=mats["aged_mirror"], col=col, smooth=True, location=(0, -0.003, 0))
    m_glass.parent = m_pivot

    bm_b = bmesh.new()
    bmesh.ops.create_circle(bm_b, cap_ends=True, segments=48, radius=1.0)
    bmesh.ops.scale(bm_b, vec=(rx_m, rz_m, 1.0), verts=bm_b.verts)
    bmesh.ops.rotate(bm_b, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(90), 3, 'X'), verts=bm_b.verts)
    m_back = make_mesh_object("VanityMirror_Back", bm_b, mat=mats["walnut_vanity"], col=col, smooth=True, location=(0, 0.005, 0))
    add_solidify(m_back, thickness=0.006, offset=1.0)
    m_back.parent = m_pivot

    # ------------------------------------------------------------------
    # 3. HERO CENTERPIECE: THICK SEVERED SILVER-STREAKED BRAID!!
    #    Graceful 3-strand overlapping plait + 950 silk-smooth dark, grey & gleaming silver hair strands!
    # ------------------------------------------------------------------
    rng = random.Random(303)
    n_seg = 96

    def braid_spine(t):
        # Smooth organic S-curve from blunt shear-cut end (t=0) near left-center to ribbon-tied tail (t=1)
        x = -0.17 + t * 0.27 + 0.028 * math.sin(t * math.pi * 1.35)
        y = -0.055 - 0.048 * math.sin(t * math.pi * 1.10) - t * 0.030
        # Flatter resting profile so braid lies naturally heavy on walnut wood!
        r_local = 0.0155 * (1.0 - 0.48 * t)
        z = th + r_local * 0.56
        return Vector((x, y, z)), r_local

    # Slower, lush, authentic woven dancer's plait (4.2 full cycles across 35 cm!)
    plait_freq = 2.0 * math.pi * 4.2
    core_mats = [mats["hair_dark"], mats["hair_grey"], mats["hair_dark"]]
    for k in range(3):
        phase = 2.0 * math.pi * k / 3.0
        pts = []
        rads = []
        for i in range(n_seg):
            t = i / (n_seg - 1)
            c, r_loc = braid_spine(t)
            c_next, _ = braid_spine(min(1.0, t + 0.01))
            tang = (c_next - c).normalized()
            side = Vector((-tang.y, tang.x, 0.0)).normalized()
            up = Vector((0, 0, 1))

            if t < 0.06:
                amp = 0.45 + 0.55 * (t / 0.06)
            elif t > 0.85:
                amp = max(0.15, 1.0 - (t - 0.85) * 5.8)
            else:
                amp = 1.0

            lat = r_loc * 0.78 * amp * math.sin(plait_freq * t + phase)
            vert = r_loc * 0.24 * amp * math.sin(2.0 * plait_freq * t + 2.0 * phase)
            p = c + side * lat + up * vert
            p.z = max(th + 0.0035, p.z)
            pts.append(p)
            if t > 0.86:
                r_fac = 0.35 + 0.22 * math.sin((t - 0.86) / 0.14 * math.pi)
            else:
                r_fac = 1.02 - 0.52 * t
            rads.append(max(0.22, r_fac))

        attach(make_curve_tube(
            f"SeveredBraid_Core_{k}",
            pts,
            radius=0.0068,
            bevel_res=6,
            res_u=14,
            radii=rads,
            mat=core_mats[k],
            col=col,
        ))

    # 950 ultra-fine smooth hair strands wrapping tightly along the 3 plait locks + splayed cut end & loose tassel!
    hair_groups = {
        "dark": bpy.data.curves.new("BraidStrands_Dark", type='CURVE'),
        "grey": bpy.data.curves.new("BraidStrands_Grey", type='CURVE'),
        "silver": bpy.data.curves.new("BraidStrands_Silver", type='CURVE'),
    }
    for key, cd in hair_groups.items():
        cd.dimensions = '3D'
        cd.resolution_u = 8
        cd.bevel_depth = 0.00038 if key != "silver" else 0.00044
        cd.bevel_resolution = 2
        cd.use_fill_caps = False

    for s_idx in range(950):
        # 46% dark espresso, 22% steel grey, 32% gleaming silver-white streaks (unmistakably aging hair!)
        u_col = rng.random()
        if u_col < 0.46:
            gkey = "dark"
        elif u_col < 0.68:
            gkey = "grey"
        else:
            gkey = "silver"
        cd = hair_groups[gkey]

        k = s_idx % 3
        # Tight cohesive sub-lock offsets so strands flow together like real combed hair!
        phase = 2.0 * math.pi * k / 3.0 + rng.uniform(-0.18, 0.18)
        off_lat = rng.gauss(0.0, 0.0042)
        off_z = rng.gauss(0.0012, 0.0022)
        is_flyaway = (rng.random() < 0.06)
        fly = rng.uniform(1.4, 2.0) if is_flyaway else 1.0
        t0 = rng.uniform(-0.02, 0.025)
        t1 = rng.uniform(0.92, 1.08)

        sp = cd.splines.new('POLY')
        n_pts = 34
        sp.points.add(n_pts - 1)
        for i in range(n_pts):
            u = i / (n_pts - 1)
            t = t0 + u * (t1 - t0)
            tc = min(1.0, max(0.0, t))
            c, r_loc = braid_spine(tc)
            c_n, _ = braid_spine(min(1.0, tc + 0.01))
            tang = (c_n - c).normalized()
            side = Vector((-tang.y, tang.x, 0.0)).normalized()
            up = Vector((0, 0, 1))

            # Clean blunt splayed fan right at the shear-cut start (t < 0.06) & feathered brush tip (t > 0.86)
            if t < 0.06:
                splay = 1.0 + (0.06 - t) * 18.0
                amp = 0.45 + 0.55 * (max(0.0, t) / 0.06)
            elif t > 0.85:
                splay = 1.0 + (t - 0.85) * 14.0
                amp = max(0.12, 1.0 - (t - 0.85) * 5.8)
            else:
                splay = 1.0
                amp = 1.0

            lat = r_loc * 0.82 * amp * math.sin(plait_freq * tc + phase) + off_lat * splay * fly
            vert = r_loc * 0.28 * amp * math.sin(2.0 * plait_freq * tc + 2.0 * phase) + off_z * fly
            p = c + side * lat + up * vert
            if t < 0.0:
                p += tang * (t * 0.22)
            elif t > 1.0:
                p += tang * ((t - 1.0) * 0.28) + side * (off_lat * 4.5)
            p.z = max(th + 0.0010, p.z)
            sp.points[i].co = (p.x, p.y, p.z, 1.0)
            sp.points[i].radius = 0.65 if u > 0.90 else 1.0

    for gkey, cd in hair_groups.items():
        obj = bpy.data.objects.new(f"SeveredBraid_Strands_{gkey}", cd)
        link_obj(obj, col)
        assign_material(obj, mats[f"hair_{gkey}"])
        attach(obj)

    # Frayed pale blush-satin tie ribbon knotted near the lower end of the braid (t = 0.85)!
    tie_c, tie_r = braid_spine(0.85)
    tie_n, _ = braid_spine(0.87)
    tie_tang = (tie_n - tie_c).normalized()
    tie_side = Vector((-tie_tang.y, tie_tang.x, 0)).normalized()
    # Wrap band around braid
    band_pts = []
    for i in range(20):
        ang = 2.0 * math.pi * i / 20
        p = tie_c + tie_side * (0.0115 * math.cos(ang)) + Vector((0, 0, 0.0095 * math.sin(ang)))
        p.z = max(th + 0.0015, p.z)
        band_pts.append(p)
    attach(make_curve_tube("BraidTie_Band", band_pts, radius=0.0032, cyclic=True, mat=mats["pointe_ribbon"], col=col))
    # Two soft loose ribbon tails trailing from the tie onto the walnut tabletop
    for side_s, bend in [(-1.0, 0.045), (+1.0, -0.035)]:
        tail_pts = [
            tie_c + Vector((0, 0, 0.008)),
            tie_c + tie_side * (side_s * 0.025) + tie_tang * 0.020 + Vector((0, 0, 0.005)),
            tie_c + tie_side * (side_s * 0.055) + tie_tang * (0.045 + bend * 0.3) + Vector((0, 0, 0.0018)),
            tie_c + tie_side * (side_s * 0.088) + tie_tang * (0.065 + bend) + Vector((0, 0, 0.0015)),
        ]
        attach(make_ribbon_mesh(f"BraidTie_Tail_{side_s:+.0f}", tail_pts, widths=0.011, thickness=0.0008, mat=mats["pointe_ribbon"], col=col))

    # Loose cut stray hair wisps scattered on the tabletop right around the scissor-cut top end!
    stray_dark = bpy.data.curves.new("StrayHair_Table_Dark", type='CURVE')
    stray_silver = bpy.data.curves.new("StrayHair_Table_Silver", type='CURVE')
    for cd in (stray_dark, stray_silver):
        cd.dimensions = '3D'
        cd.resolution_u = 6
        cd.bevel_depth = 0.00048
        cd.bevel_resolution = 2
    for i in range(65):
        cd = stray_silver if rng.random() < 0.34 else stray_dark
        sp = cd.splines.new('POLY')
        sx = rng.uniform(-0.32, 0.08)
        sy = rng.uniform(-0.22, 0.04)
        ang = rng.uniform(0, 2 * math.pi)
        wlen = rng.uniform(0.035, 0.11)
        curv = rng.uniform(-0.6, 0.6)
        sp.points.add(7)
        for j in range(8):
            u = j / 7.0
            a = ang + curv * u
            px = sx + math.cos(a) * wlen * u
            py = sy + math.sin(a) * wlen * u
            pz = th + 0.001 + 0.002 * math.sin(u * math.pi) * rng.uniform(0.2, 1.0)
            sp.points[j].co = (px, py, pz, 1.0)
    for nm, cd, mkey in [("StrayHair_Table_Dark", stray_dark, "hair_dark"), ("StrayHair_Table_Silver", stray_silver, "hair_silver")]:
        o = bpy.data.objects.new(nm, cd)
        link_obj(o, col)
        assign_material(o, mats[mkey])
        attach(o)

    # ------------------------------------------------------------------
    # 4. HEAVY FORGED STEEL TAILOR'S SHEARS — LYING WIDE OPEN BESIDE THE CUT END!!
    # ------------------------------------------------------------------
    sh_root = bpy.data.objects.new("TailorShears_Root", None)
    sh_root.location = (-0.21, -0.145, th + 0.005)
    sh_root.rotation_euler = (0.0, 0.0, math.radians(32.0))
    link_obj(sh_root, col)
    sh_root.parent = root

    def _build_shear_half(side_tag, angle_deg, z_off, is_finger_loop):
        h_piv = bpy.data.objects.new(f"Shears_{side_tag}", None)
        h_piv.location = (0, 0, z_off)
        h_piv.rotation_euler = (0, 0, math.radians(angle_deg))
        link_obj(h_piv, col)
        h_piv.parent = sh_root

        # Tapered beveled steel blade extending along +X from pivot (0..0.125 m)
        bm = bmesh.new()
        w0, w1, bl = 0.015, 0.0022, 0.128
        thk = 0.0032
        s = 1.0 if side_tag == "A" else -1.0
        v = [
            bm.verts.new((-0.014, 0.0, 0.0)),
            bm.verts.new((bl, 0.0, 0.0)),
            bm.verts.new((bl * 0.72, s * w0 * 0.75, 0.0)),
            bm.verts.new((-0.014, s * w0, 0.0)),
            bm.verts.new((-0.014, 0.0, thk)),
            bm.verts.new((bl, 0.0, thk * 0.35)),
            bm.verts.new((bl * 0.72, s * w0 * 0.75, thk * 0.85)),
            bm.verts.new((-0.014, s * w0, thk)),
        ]
        bm.faces.new((v[0], v[3], v[2], v[1]))
        bm.faces.new((v[4], v[5], v[6], v[7]))
        bm.faces.new((v[0], v[1], v[5], v[4]))
        bm.faces.new((v[1], v[2], v[6], v[5]))
        bm.faces.new((v[2], v[3], v[7], v[6]))
        bm.faces.new((v[3], v[0], v[4], v[7]))
        blade = make_mesh_object(f"ShearsBlade_{side_tag}", bm, mat=mats["shear_steel"], col=col, smooth=False)
        blade.parent = h_piv

        # Forged dark-iron shank & ergonomic finger/thumb ring extending toward -X
        shank_pts = [
            (-0.010, s * 0.006, 0.002),
            (-0.042, s * 0.011, 0.003),
            (-0.068, s * 0.016, 0.004),
        ]
        shk = make_curve_tube(f"ShearsShank_{side_tag}", shank_pts, radius=0.0042, bevel_res=5, mat=mats["forged_iron"], col=col)
        shk.parent = h_piv

        # Ergonomic oval ring
        rx = 0.028 if is_finger_loop else 0.018
        ry = 0.015 if is_finger_loop else 0.014
        cx_r = -0.068 - rx * 0.88
        cy_r = s * (0.016 + ry * 0.55)
        ring_pts = []
        for i in range(28):
            a = 2.0 * math.pi * i / 28
            ring_pts.append((cx_r + rx * math.cos(a), cy_r + ry * math.sin(a), 0.004))
        rng_obj = make_curve_tube(f"ShearsLoop_{side_tag}", ring_pts, radius=0.0038, bevel_res=5, cyclic=True, mat=mats["forged_iron"], col=col)
        rng_obj.parent = h_piv

    _build_shear_half("A", +17.0, 0.0035, is_finger_loop=False)
    _build_shear_half("B", -19.0, 0.0, is_finger_loop=True)
    # Brass pivot rivet
    piv_riv = make_cylinder("ShearsPivot", radius=0.0045, depth=0.009, location=(0, 0, 0.0045), mat=mats["polished_brass"], col=col)
    piv_riv.parent = sh_root

    # ------------------------------------------------------------------
    # 5. HEAVY ANTIQUE BRASS STUDIO KEY — LAID DELIBERATELY BESIDE THE BRAID!
    # ------------------------------------------------------------------
    k_root = bpy.data.objects.new("StudioKey_Root", None)
    k_root.location = (0.04, -0.185, th + 0.0045)
    k_root.rotation_euler = (0.0, 0.0, math.radians(-18.0))
    link_obj(k_root, col)
    k_root.parent = root

    # Ornate European studio key bow (ring)
    bow_pts = [(0.021 * math.cos(2 * math.pi * i / 28), 0.016 * math.sin(2 * math.pi * i / 28), 0) for i in range(28)]
    o = make_curve_tube("Key_Bow", bow_pts, radius=0.0032, cyclic=True, mat=mats["polished_brass"], col=col)
    o.parent = k_root
    # Key shaft & bit teeth
    o = make_cylinder("Key_Shaft", radius=0.0030, depth=0.078, location=(0.058, 0, 0), rotation=(0, math.radians(90), 0), mat=mats["polished_brass"], col=col)
    o.parent = k_root
    o = make_cylinder("Key_Collar", radius=0.0052, depth=0.007, location=(0.025, 0, 0), rotation=(0, math.radians(90), 0), mat=mats["polished_brass"], col=col)
    o.parent = k_root
    o = make_box("Key_BitMain", (0.018, 0.019, 0.0036), (0.084, -0.010, 0), mat=mats["polished_brass"], col=col, bevel=0.0007)
    o.parent = k_root
    o = make_box("Key_BitNotch", (0.007, 0.008, 0.0038), (0.078, -0.016, 0), mat=mats["polished_brass"], col=col, bevel=0.0005)
    o.parent = k_root

    # ------------------------------------------------------------------
    # 6. THIN BRASS READING SPECTACLES (lying naturally flat & half-folded on the walnut!)
    # ------------------------------------------------------------------
    sp_root = bpy.data.objects.new("ReadingSpectacles_Root", None)
    sp_root.location = (0.145, -0.165, th + 0.016)
    sp_root.rotation_euler = (0.0, 0.0, math.radians(-145.0))
    link_obj(sp_root, col)
    sp_root.parent = root

    # Front frames tilted slightly upward (standing naturally on folded temples!)
    front_piv = bpy.data.objects.new("SpecFront_Pivot", None)
    front_piv.location = (0, 0, 0)
    front_piv.rotation_euler = (math.radians(74.0), 0.0, 0.0)
    link_obj(front_piv, col)
    front_piv.parent = sp_root

    for sx in (-0.027, +0.027):
        rim_pts = [(sx + 0.020 * math.cos(2 * math.pi * i / 32), 0.017 * math.sin(2 * math.pi * i / 32), 0) for i in range(32)]
        make_curve_tube(f"SpecRim_{sx:+.2f}", rim_pts, radius=0.0014, cyclic=True, mat=mats["polished_brass"], col=col).parent = front_piv
        bm_l = bmesh.new()
        bmesh.ops.create_circle(bm_l, cap_ends=True, segments=32, radius=1.0)
        bmesh.ops.scale(bm_l, vec=(0.0195, 0.0165, 1.0), verts=bm_l.verts)
        lens = make_mesh_object(f"SpecLens_{sx:+.2f}", bm_l, mat=mats["clear_glass"], col=col, smooth=True, location=(sx, 0, 0))
        add_solidify(lens, thickness=0.0016, offset=0.0)
        lens.parent = front_piv
    br_pts = [(-0.008, 0.002, 0), (0, 0.008, 0.002), (0.008, 0.002, 0)]
    make_curve_tube("SpecBridge", br_pts, radius=0.0013, mat=mats["polished_brass"], col=col).parent = front_piv
    # Two folded temple arms resting cleanly flat on the tabletop (local z = -0.013 -> world th + 0.003)
    arm_l = [(-0.047, 0.002, 0.002), (-0.045, 0.055, -0.005), (-0.036, 0.110, -0.012), (-0.022, 0.125, -0.014)]
    arm_r = [(0.047, 0.002, 0.002), (0.044, 0.048, -0.004), (0.020, 0.095, -0.011), (-0.004, 0.105, -0.014)]
    make_curve_tube("SpecArmL", arm_l, radius=0.0012, mat=mats["polished_brass"], col=col).parent = sp_root
    make_curve_tube("SpecArmR", arm_r, radius=0.0012, mat=mats["polished_brass"], col=col).parent = sp_root

    # ------------------------------------------------------------------
    # 7. OVERTURNED HAIRPIN TIN + 22 SCATTERED TORTOISESHELL CHIGNON PINS
    # ------------------------------------------------------------------
    # Small round brass/lacquered hairpin tin tipped slightly on its side
    tin_prof = [(0.001, 0.0), (0.028, 0.0), (0.030, 0.003), (0.030, 0.024), (0.028, 0.024), (0.028, 0.003), (0.001, 0.003)]
    attach(make_lathe("HairpinTin", tin_prof, segments=28, mat=mats["aged_brass"], col=col,
                      location=(-0.31, 0.02, th + 0.029), rotation=(math.radians(90), 0, math.radians(-38))))
    lid_prof = [(0.001, 0.0), (0.031, 0.0), (0.031, 0.007), (0.029, 0.007), (0.029, 0.002), (0.001, 0.002)]
    attach(make_lathe("HairpinTin_Lid", lid_prof, segments=28, mat=mats["aged_brass"], col=col,
                      location=(-0.365, -0.045, th + 0.001)))

    # 22 spilled U-shaped ballet chignon hairpins scattered around tin & braid!
    pin_curve_tort = bpy.data.curves.new("Hairpins_Tortoiseshell", type='CURVE')
    pin_curve_dark = bpy.data.curves.new("Hairpins_DarkMetal", type='CURVE')
    for cd in (pin_curve_tort, pin_curve_dark):
        cd.dimensions = '3D'
        cd.resolution_u = 6
        cd.bevel_depth = 0.00095
        cd.bevel_resolution = 3
        cd.use_fill_caps = True

    for i in range(22):
        cd = pin_curve_tort if i % 3 == 0 else pin_curve_dark
        sp = cd.splines.new('POLY')
        px = rng.uniform(-0.34, 0.08)
        py = rng.uniform(-0.21, 0.08)
        ang = rng.uniform(0, 2 * math.pi)
        plen = rng.uniform(0.046, 0.062)
        gap = rng.uniform(0.006, 0.010)
        ca, sa = math.cos(ang), math.sin(ang)
        local_pts = [
            (0.0, -gap * 0.5, 0.0012),
            (plen * 0.45, -gap * 0.55, 0.0018),
            (plen * 0.92, -gap * 0.40, 0.0015),
            (plen, 0.0, 0.0018),
            (plen * 0.92, gap * 0.40, 0.0015),
            (plen * 0.45, gap * 0.55, 0.0018),
            (0.0, gap * 0.5, 0.0012),
        ]
        sp.points.add(len(local_pts) - 1)
        for j, (lx, ly, lz) in enumerate(local_pts):
            wx = px + lx * ca - ly * sa
            wy = py + lx * sa + ly * ca
            sp.points[j].co = (wx, wy, th + lz, 1.0)

    for nm, cd, mkey in [("SpilledHairpins_Tort", pin_curve_tort, "tortoiseshell"),
                         ("SpilledHairpins_Metal", pin_curve_dark, "forged_iron")]:
        o = bpy.data.objects.new(nm, cd)
        link_obj(o, col)
        assign_material(o, mats[mkey])
        attach(o)

    # ------------------------------------------------------------------
    # 8. FRESH STEAMING BONE-CHINA TEACUP & SAUCER + SILVER SPOON!
    # ------------------------------------------------------------------
    cup_x, cup_y = 0.25, -0.09
    saucer_prof = [(0.001, 0.0), (0.036, 0.0), (0.040, 0.003), (0.068, 0.015), (0.070, 0.018),
                   (0.066, 0.019), (0.038, 0.007), (0.001, 0.006)]
    attach(make_lathe("Teacup_Saucer", saucer_prof, segments=36, mat=mats["bone_china"], col=col, location=(cup_x, cup_y, th)))

    cup_prof = [(0.001, 0.007), (0.022, 0.007), (0.025, 0.015), (0.036, 0.038), (0.043, 0.064),
                (0.044, 0.068), (0.041, 0.068), (0.034, 0.038), (0.022, 0.016), (0.001, 0.013)]
    attach(make_lathe("Teacup_Body", cup_prof, segments=36, mat=mats["bone_china"], col=col, location=(cup_x, cup_y, th)))
    # Delicate teacup handle
    h_pts = [
        (cup_x + 0.040, cup_y, th + 0.058),
        (cup_x + 0.060, cup_y, th + 0.060),
        (cup_x + 0.062, cup_y, th + 0.036),
        (cup_x + 0.044, cup_y, th + 0.022),
        (cup_x + 0.030, cup_y, th + 0.020),
    ]
    attach(make_curve_tube("Teacup_Handle", h_pts, radius=0.0032, bevel_res=5, mat=mats["bone_china"], col=col))
    # Glossy half-drunk dark tea meniscus
    attach(make_cylinder("Teacup_TeaLiquid", radius=0.036, depth=0.004, segments=32, location=(cup_x, cup_y, th + 0.048), mat=mats["tea_liquid"], col=col))
    # Tiny silver teaspoon resting across saucer rim
    spoon_pts = [
        (cup_x - 0.045, cup_y - 0.035, th + 0.017),
        (cup_x - 0.010, cup_y - 0.052, th + 0.013),
        (cup_x + 0.038, cup_y - 0.062, th + 0.020),
    ]
    attach(make_curve_tube("Teaspoon_Handle", spoon_pts, radius=0.0018, bevel_res=4, mat=mats["silver_spoon"], col=col))
    attach(make_cylinder("Teaspoon_Bowl", radius=0.009, depth=0.0025, segments=18, location=(cup_x - 0.048, cup_y - 0.033, th + 0.016), rotation=(0.15, 0, 0.5), mat=mats["silver_spoon"], col=col))

    # DELICATE BACKLIT WISP OF STEAM RISING FROM THE HOT TEA (2 intersecting twisted translucent ribbons!)
    for w_i, (yaw_d, amp_x, h_st) in enumerate([(15.0, 0.016, 0.24), (105.0, -0.014, 0.21)]):
        s_pts = []
        s_widths = []
        for j in range(18):
            u = j / 17.0
            sx = cup_x + amp_x * math.sin(u * math.pi * 2.1 + w_i * 1.4) * (0.4 + u)
            sy = cup_y + 0.012 * math.cos(u * math.pi * 1.7 + w_i) * u
            sz = th + 0.055 + u * h_st
            s_pts.append((sx, sy, sz))
            s_widths.append(0.022 + 0.038 * u)
        st_obj = make_ribbon_mesh(f"TeaSteam_Wisp_{w_i}", s_pts, widths=s_widths,
                                  normals=[(math.cos(math.radians(yaw_d)), math.sin(math.radians(yaw_d)), 0)] * len(s_pts),
                                  thickness=0.0, mat=mats["tea_steam"], col=col)
        st_obj.visible_shadow = False
        attach(st_obj)

    # ------------------------------------------------------------------
    # 9. SECOND COLD NIGHT-MUG + SMALL CERAMIC TEAPOT (up all night!)
    # ------------------------------------------------------------------
    mug_x, mug_y = 0.355, 0.085
    mug_prof = [(0.001, 0.0), (0.034, 0.0), (0.038, 0.010), (0.040, 0.085), (0.038, 0.088),
                (0.035, 0.088), (0.034, 0.010), (0.001, 0.008)]
    attach(make_lathe("ColdNightMug", mug_prof, segments=32, mat=mats["stoneware_mug"], col=col, location=(mug_x, mug_y, th)))
    mh_pts = [
        (mug_x - 0.036, mug_y, th + 0.072),
        (mug_x - 0.058, mug_y, th + 0.068),
        (mug_x - 0.058, mug_y, th + 0.026),
        (mug_x - 0.036, mug_y, th + 0.020),
    ]
    attach(make_curve_tube("ColdMug_Handle", mh_pts, radius=0.0048, bevel_res=5, mat=mats["stoneware_mug"], col=col))
    attach(make_cylinder("ColdMug_Dregs", radius=0.033, depth=0.003, segments=24, location=(mug_x, mug_y, th + 0.022), mat=mats["tea_liquid"], col=col))
    # Tea bag string draped over mug rim with tiny paper tag
    tb_pts = [(mug_x + 0.010, mug_y - 0.010, th + 0.024), (mug_x + 0.037, mug_y - 0.016, th + 0.090), (mug_x + 0.045, mug_y - 0.020, th + 0.052)]
    attach(make_curve_tube("TeaBagString", tb_pts, radius=0.0007, bevel_res=3, mat=mats["letter_paper"], col=col))
    attach(make_box("TeaBagTag", (0.016, 0.0015, 0.018), (mug_x + 0.046, mug_y - 0.020, th + 0.044), rotation=(0, 0, 0.3), mat=mats["letter_paper"], col=col))

    # Small ceramic teapot near rear-right corner of vanity
    tp_x, tp_y = 0.34, 0.195
    tp_prof = [(0.001, 0.0), (0.044, 0.0), (0.068, 0.035), (0.072, 0.065), (0.056, 0.098),
               (0.038, 0.112), (0.042, 0.116), (0.032, 0.122), (0.012, 0.132), (0.014, 0.144), (0.001, 0.146)]
    attach(make_lathe("Teapot_Body", tp_prof, segments=36, mat=mats["teapot_ceramic"], col=col, location=(tp_x, tp_y, th)))
    spout_pts = [
        (tp_x - 0.058, tp_y - 0.020, th + 0.040),
        (tp_x - 0.095, tp_y - 0.032, th + 0.062),
        (tp_x - 0.108, tp_y - 0.036, th + 0.104),
    ]
    attach(make_curve_tube("Teapot_Spout", spout_pts, radius=0.011, radii=[1.3, 0.9, 0.65], mat=mats["teapot_ceramic"], col=col))
    tp_h_pts = [
        (tp_x + 0.052, tp_y + 0.018, th + 0.095),
        (tp_x + 0.092, tp_y + 0.030, th + 0.090),
        (tp_x + 0.090, tp_y + 0.028, th + 0.042),
        (tp_x + 0.060, tp_y + 0.020, th + 0.032),
    ]
    attach(make_curve_tube("Teapot_Handle", tp_h_pts, radius=0.0065, mat=mats["teapot_ceramic"], col=col))

    # ------------------------------------------------------------------
    # 10. SMALL PORCELAIN DISH WITH CURLED CHARRED PAPER ASHES (burned letter!)
    # ------------------------------------------------------------------
    ash_x, ash_y = 0.18, 0.125
    dish_prof = [(0.001, 0.0), (0.038, 0.0), (0.055, 0.012), (0.058, 0.016), (0.054, 0.017), (0.036, 0.006), (0.001, 0.005)]
    attach(make_lathe("BurntAshDish", dish_prof, segments=32, mat=mats["bone_china"], col=col, location=(ash_x, ash_y, th)))
    # 5 curled blackened/charred paper scraps inside the dish
    for ci in range(5):
        ang = ci * 1.25 + 0.3
        bm_c = bmesh.new()
        bmesh.ops.create_grid(bm_c, x_segments=6, y_segments=4, size=0.024)
        for v in bm_c.verts:
            u = v.co.x / 0.024
            w = v.co.y / 0.024
            v.co.z = 0.007 * (u * u) + 0.004 * math.sin(w * 2.5 + ci) + 0.002 * rng.uniform(-1, 1)
        ash_obj = make_mesh_object(
            f"CharredScrap_{ci}",
            bm_c,
            mat=mats["charred_paper"],
            col=col,
            smooth=True,
            location=(ash_x + 0.012 * math.cos(ang), ash_y + 0.012 * math.sin(ang), th + 0.009 + ci * 0.0025),
            rotation=(rng.uniform(-0.25, 0.25), rng.uniform(-0.25, 0.25), ang),
        )
        attach(ash_obj)

    # ------------------------------------------------------------------
    # 11. ARTICULATED VINTAGE BRASS & GREEN-ENAMEL DESK LAMP — LEFT SWITCHED ON!
    # ------------------------------------------------------------------
    lx, ly = -0.355, 0.145
    base_prof = [(0.001, 0.0), (0.072, 0.0), (0.074, 0.012), (0.062, 0.020), (0.048, 0.032), (0.022, 0.044), (0.012, 0.052)]
    attach(make_lathe("DeskLamp_Base", base_prof, segments=36, mat=mats["aged_brass"], col=col, location=(lx, ly, th)))

    # Two articulated slender brass arms reaching gracefully over the left side of the tabletop
    p0 = Vector((lx, ly, th + 0.048))
    p1 = Vector((lx - 0.035, ly + 0.035, th + 0.26))
    p2 = Vector((lx + 0.095, ly - 0.045, th + 0.40))
    attach(make_curve_tube("DeskLamp_Arm", [p0, p1, p2], radius=0.0065, bevel_res=6, mat=mats["aged_brass"], col=col))
    # Brass wing-nut elbow joint
    attach(make_cylinder("DeskLamp_Elbow", radius=0.013, depth=0.026, location=p1, rotation=(math.radians(90), 0, 0.5), mat=mats["polished_brass"], col=col))

    # Spun green-enamel bell shade tilted down toward the severed braid!
    shade_piv = bpy.data.objects.new("DeskLamp_ShadePivot", None)
    shade_piv.location = p2
    shade_piv.rotation_euler = (math.radians(-14.0), math.radians(-20.0), math.radians(-18.0))
    link_obj(shade_piv, col)
    shade_piv.parent = root

    shade_prof = [
        (0.016, 0.035), (0.028, 0.028), (0.048, 0.010), (0.076, -0.025),
        (0.094, -0.068), (0.098, -0.074), (0.093, -0.076), (0.072, -0.028), (0.025, 0.024),
    ]
    sh_obj = make_lathe("DeskLamp_Shade", shade_prof, segments=40, mat=mats["green_lamp_enamel"], col=col)
    sh_obj.parent = shade_piv
    # Brass socket cap on top of shade
    cap = make_cylinder("DeskLamp_Cap", radius=0.018, depth=0.032, location=(0, 0, 0.042), mat=mats["aged_brass"], col=col, bevel=0.003)
    cap.parent = shade_piv
    # Glowing warm glass light bulb tucked inside shade!
    bulb_prof = [(0.001, -0.056), (0.016, -0.050), (0.022, -0.035), (0.018, -0.016), (0.011, 0.0)]
    bulb = make_lathe("DeskLamp_Bulb", bulb_prof, segments=24, mat=mats["lamp_bulb"], col=col)
    bulb.parent = shade_piv

    # Compute exact world position of bulb for the warm spotlight
    bpy.context.view_layer.update()
    bulb_world = shade_piv.matrix_world @ Vector((0.0, 0.0, -0.045))

    # ------------------------------------------------------------------
    # 12. FALLEN CUT HAIR WISPS & SEVERAL CURVED DARK-SILVER LOCKS ON SUNLIT FLOORBOARDS!
    # ------------------------------------------------------------------
    fl_dark = bpy.data.curves.new("FloorHair_Dark", type='CURVE')
    fl_silver = bpy.data.curves.new("FloorHair_Silver", type='CURVE')
    for cd in (fl_dark, fl_silver):
        cd.dimensions = '3D'
        cd.resolution_u = 8
        cd.bevel_depth = 0.00055
        cd.bevel_resolution = 2
    # Stray fine wisps near vanity & chair
    for i in range(95):
        cd = fl_silver if rng.random() < 0.34 else fl_dark
        sp = cd.splines.new('POLY')
        fx = rng.uniform(-0.85, 0.15)
        fy = rng.uniform(0.65, 1.55)
        ang = rng.uniform(0, 2 * math.pi)
        wlen = rng.uniform(0.05, 0.15)
        curv = rng.uniform(-0.8, 0.8)
        sp.points.add(7)
        for j in range(8):
            u = j / 7.0
            a = ang + curv * u
            sp.points[j].co = (fx + math.cos(a) * wlen * u, fy + math.sin(a) * wlen * u, 0.0015 + 0.002 * math.sin(u * math.pi), 1.0)
    # 4 thicker curved freshly-cut ribbon-locks lying right in the sunlit patch between vanity & pointe shoes!
    lock_centers = [(-0.42, 0.96, 0.3), (-0.28, 1.14, 1.4), (-0.54, 1.24, -0.7), (-0.18, 0.86, 2.2)]
    for lx, ly, lang in lock_centers:
        for s_i in range(22):
            cd = fl_silver if (s_i % 3 == 0) else fl_dark
            sp = cd.splines.new('POLY')
            off = rng.gauss(0.0, 0.0055)
            ang = lang + rng.uniform(-0.18, 0.18)
            wlen = rng.uniform(0.09, 0.16)
            curv = rng.uniform(0.4, 1.1)
            sp.points.add(9)
            for j in range(10):
                u = j / 9.0
                a = ang + curv * u
                px = lx + off * math.cos(lang + 1.57) + math.cos(a) * wlen * u
                py = ly + off * math.sin(lang + 1.57) + math.sin(a) * wlen * u
                pz = 0.0018 + 0.003 * math.sin(u * math.pi)
                sp.points[j].co = (px, py, pz, 1.0)
    for nm, cd, mkey in [("FloorHair_Dark", fl_dark, "hair_dark"), ("FloorHair_Silver", fl_silver, "hair_silver")]:
        o = bpy.data.objects.new(nm, cd)
        link_obj(o, col)
        assign_material(o, mats[mkey])

    return bulb_world
