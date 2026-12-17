"""Room architecture: oak floorboards, plaster walls with ghost-mark & peeling sill,
baseboards, crown molding, tall double-casement window (one leaf ajar),
cast-iron steam radiator, and slightly ajar paneled exit door with hallway beyond.
"""

import math
import random
import bpy
import bmesh
from mathutils import Vector
from .utils import make_box, make_cylinder, make_mesh_object, assign_material


# Room constants shared with other modules
ROOM_X_MIN = -2.15
ROOM_X_MAX = 1.85
ROOM_Y_MIN = -1.75
ROOM_Y_MAX = 4.20
ROOM_Z_MAX = 3.15

WIN_Y0 = 0.90
WIN_Y1 = 2.60
WIN_Z0 = 0.72
WIN_Z1 = 2.78

DOOR_Y0 = 3.12
DOOR_Y1 = 3.96
DOOR_Z1 = 2.18


def build_floorboards(mats, col="Architecture"):
    """Individual beveled oak floorboards with staggered plank joints & micro variation."""
    rng = random.Random(101)
    plank_w = 0.145
    plank_thick = 0.022
    gap = 0.0025

    x = ROOM_X_MIN - 0.05
    idx = 0
    while x < ROOM_X_MAX + 0.05:
        y = ROOM_Y_MIN - 0.1 - rng.uniform(0.0, 1.2)
        while y < ROOM_Y_MAX + 0.15:
            plen = rng.uniform(1.45, 2.55)
            y0 = max(ROOM_Y_MIN - 0.15, y)
            y1 = min(ROOM_Y_MAX + 0.15, y + plen - gap)
            if y1 - y0 > 0.12:
                cx = x + plank_w * 0.5
                cy = (y0 + y1) * 0.5
                cz = -plank_thick * 0.5 + rng.uniform(-0.0009, 0.0009)
                rot_x = rng.uniform(-0.0008, 0.0008)
                rot_y = rng.uniform(-0.0012, 0.0012)
                make_box(
                    f"OakPlank_{idx:03d}",
                    size=(plank_w - gap, y1 - y0, plank_thick),
                    location=(cx, cy, cz),
                    rotation=(rot_x, rot_y, 0.0),
                    mat=mats["oak_floor"],
                    col=col,
                    bevel=0.0018,
                    bevel_segs=1,
                    smooth=False,
                )
                idx += 1
            y += plen
        x += plank_w

    # Dark subfloor directly beneath gaps so cracks between planks stay crisp and dark
    make_box(
        "Subfloor",
        size=(ROOM_X_MAX - ROOM_X_MIN + 0.6, ROOM_Y_MAX - ROOM_Y_MIN + 0.6, 0.04),
        location=((ROOM_X_MIN + ROOM_X_MAX) * 0.5, (ROOM_Y_MIN + ROOM_Y_MAX) * 0.5, -0.045),
        mat=mats["dark_frame_wood"],
        col=col,
    )


def build_walls_and_ceiling(mats, col="Architecture"):
    """Build plaster room shell with true window & doorway cutouts, baseboards, and crown."""
    w_thick = 0.26
    cx = (ROOM_X_MIN + ROOM_X_MAX) * 0.5
    cy = (ROOM_Y_MIN + ROOM_Y_MAX) * 0.5
    room_w = ROOM_X_MAX - ROOM_X_MIN
    room_d = ROOM_Y_MAX - ROOM_Y_MIN

    # 1. BACK WALL (y = ROOM_Y_MAX) — has the unfaded rectangular GHOST MARK!
    make_box(
        "Wall_Back",
        size=(room_w + w_thick * 2, w_thick, ROOM_Z_MAX + 0.2),
        location=(cx, ROOM_Y_MAX + w_thick * 0.5, ROOM_Z_MAX * 0.5),
        mat=mats["wall_back_ghost"],
        col=col,
    )

    # 2. BEHIND-CAMERA WALL (y = ROOM_Y_MIN) — essential for realistic mirror reflections & GI bounce!
    make_box(
        "Wall_FrontBehindCam",
        size=(room_w + w_thick * 2, w_thick, ROOM_Z_MAX + 0.2),
        location=(cx, ROOM_Y_MIN - w_thick * 0.5, ROOM_Z_MAX * 0.5),
        mat=mats["wall_plaster"],
        col=col,
    )

    # 3. LEFT WINDOW WALL (x = ROOM_X_MIN) — built as 4 solid sections around tall window cutout
    lx = ROOM_X_MIN - w_thick * 0.5
    # Below window
    make_box(
        "Wall_Left_Bottom",
        size=(w_thick, WIN_Y1 - WIN_Y0, WIN_Z0),
        location=(lx, (WIN_Y0 + WIN_Y1) * 0.5, WIN_Z0 * 0.5),
        mat=mats["wall_window_peel"],
        col=col,
    )
    # Above window
    make_box(
        "Wall_Left_Top",
        size=(w_thick, WIN_Y1 - WIN_Y0, ROOM_Z_MAX - WIN_Z1 + 0.1),
        location=(lx, (WIN_Y0 + WIN_Y1) * 0.5, (WIN_Z1 + ROOM_Z_MAX + 0.1) * 0.5),
        mat=mats["wall_plaster"],
        col=col,
    )
    # Front of window (y_min .. WIN_Y0)
    make_box(
        "Wall_Left_Front",
        size=(w_thick, WIN_Y0 - ROOM_Y_MIN + 0.2, ROOM_Z_MAX + 0.2),
        location=(lx, (ROOM_Y_MIN - 0.2 + WIN_Y0) * 0.5, ROOM_Z_MAX * 0.5),
        mat=mats["wall_window_peel"],
        col=col,
    )
    # Rear of window (WIN_Y1 .. y_max)
    make_box(
        "Wall_Left_Rear",
        size=(w_thick, ROOM_Y_MAX - WIN_Y1 + 0.2, ROOM_Z_MAX + 0.2),
        location=(lx, (WIN_Y1 + ROOM_Y_MAX + 0.2) * 0.5, ROOM_Z_MAX * 0.5),
        mat=mats["wall_window_peel"],
        col=col,
    )

    # 4. RIGHT EXIT WALL (x = ROOM_X_MAX) — built around doorway cutout (DOOR_Y0..DOOR_Y1, 0..DOOR_Z1)
    rx = ROOM_X_MAX + w_thick * 0.5
    # Front of doorway
    make_box(
        "Wall_Right_Front",
        size=(w_thick, DOOR_Y0 - ROOM_Y_MIN + 0.2, ROOM_Z_MAX + 0.2),
        location=(rx, (ROOM_Y_MIN - 0.2 + DOOR_Y0) * 0.5, ROOM_Z_MAX * 0.5),
        mat=mats["wall_plaster"],
        col=col,
    )
    # Rear of doorway (pillar between door and back wall)
    make_box(
        "Wall_Right_Rear",
        size=(w_thick, ROOM_Y_MAX - DOOR_Y1 + 0.2, ROOM_Z_MAX + 0.2),
        location=(rx, (DOOR_Y1 + ROOM_Y_MAX + 0.2) * 0.5, ROOM_Z_MAX * 0.5),
        mat=mats["wall_plaster"],
        col=col,
    )
    # Transom above doorway
    make_box(
        "Wall_Right_AboveDoor",
        size=(w_thick, DOOR_Y1 - DOOR_Y0, ROOM_Z_MAX - DOOR_Z1 + 0.1),
        location=(rx, (DOOR_Y0 + DOOR_Y1) * 0.5, (DOOR_Z1 + ROOM_Z_MAX + 0.1) * 0.5),
        mat=mats["wall_plaster"],
        col=col,
    )

    # 5. CEILING
    make_box(
        "Ceiling",
        size=(room_w + 0.8, room_d + 0.8, 0.18),
        location=(cx, cy, ROOM_Z_MAX + 0.09),
        mat=mats["ceiling"],
        col=col,
    )

    # 6. HALLWAY ENCLOSURE BEYOND RIGHT DOOR (for authentic cool stairwell light bounce!)
    hx0 = ROOM_X_MAX + w_thick
    hx1 = hx0 + 1.65
    # Hallway far wall
    make_box(
        "Hallway_FarWall",
        size=(0.15, 2.8, ROOM_Z_MAX + 0.2),
        location=(hx1, 3.55, ROOM_Z_MAX * 0.5),
        mat=mats["hallway_wall"],
        col=col,
    )
    # Hallway back/front/floor/ceiling
    make_box("Hallway_Floor", size=(1.8, 2.8, 0.06), location=((hx0 + hx1) * 0.5, 3.55, -0.03), mat=mats["oak_floor"], col=col)
    make_box("Hallway_Ceiling", size=(1.8, 2.8, 0.12), location=((hx0 + hx1) * 0.5, 3.55, ROOM_Z_MAX), mat=mats["ceiling"], col=col)
    make_box("Hallway_BackWall", size=(1.8, 0.15, ROOM_Z_MAX), location=((hx0 + hx1) * 0.5, 4.90, ROOM_Z_MAX * 0.5), mat=mats["hallway_wall"], col=col)

    # 7. BASEBOARDS & CROWN MOLDING (layered chipped cream wood profiles)
    def _baseboard_run(name, p0, p1, inward_normal):
        v0 = Vector(p0)
        v1 = Vector(p1)
        length = (v1 - v0).length
        mid = (v0 + v1) * 0.5
        ang = math.atan2(v1.y - v0.y, v1.x - v0.x)
        n = Vector(inward_normal).normalized()
        # Lower tall plinth + upper rounded cap bead
        make_box(
            f"{name}_Lower",
            size=(length, 0.022, 0.145),
            location=(mid.x + n.x * 0.011, mid.y + n.y * 0.011, 0.0725),
            rotation=(0, 0, ang),
            mat=mats["painted_trim"],
            col=col,
            bevel=0.0025,
        )
        make_box(
            f"{name}_Cap",
            size=(length, 0.030, 0.024),
            location=(mid.x + n.x * 0.015, mid.y + n.y * 0.015, 0.152),
            rotation=(0, 0, ang),
            mat=mats["painted_trim"],
            col=col,
            bevel=0.005,
        )

    _baseboard_run("Base_Back", (ROOM_X_MIN, ROOM_Y_MAX, 0), (ROOM_X_MAX, ROOM_Y_MAX, 0), (0, -1, 0))
    _baseboard_run("Base_Left", (ROOM_X_MIN, ROOM_Y_MIN, 0), (ROOM_X_MIN, ROOM_Y_MAX, 0), (1, 0, 0))
    _baseboard_run("Base_RightFront", (ROOM_X_MAX, ROOM_Y_MIN, 0), (ROOM_X_MAX, DOOR_Y0 - 0.04, 0), (-1, 0, 0))
    _baseboard_run("Base_RightRear", (ROOM_X_MAX, DOOR_Y1 + 0.04, 0), (ROOM_X_MAX, ROOM_Y_MAX, 0), (-1, 0, 0))
    _baseboard_run("Base_Front", (ROOM_X_MIN, ROOM_Y_MIN, 0), (ROOM_X_MAX, ROOM_Y_MIN, 0), (0, 1, 0))

    # Crown molding near ceiling
    def _crown_run(name, p0, p1, inward_normal):
        v0, v1 = Vector(p0), Vector(p1)
        length = (v1 - v0).length
        mid = (v0 + v1) * 0.5
        ang = math.atan2(v1.y - v0.y, v1.x - v0.x)
        n = Vector(inward_normal).normalized()
        make_box(
            name,
            size=(length, 0.055, 0.075),
            location=(mid.x + n.x * 0.027, mid.y + n.y * 0.027, ROOM_Z_MAX - 0.038),
            rotation=(0, 0, ang),
            mat=mats["painted_trim"],
            col=col,
            bevel=0.012,
            bevel_segs=2,
        )

    _crown_run("Crown_Back", (ROOM_X_MIN, ROOM_Y_MAX, 0), (ROOM_X_MAX, ROOM_Y_MAX, 0), (0, -1, 0))
    _crown_run("Crown_Left", (ROOM_X_MIN, ROOM_Y_MIN, 0), (ROOM_X_MIN, ROOM_Y_MAX, 0), (1, 0, 0))
    _crown_run("Crown_Right", (ROOM_X_MAX, ROOM_Y_MIN, 0), (ROOM_X_MAX, ROOM_Y_MAX, 0), (-1, 0, 0))

    # Distant sunlit European city buildings with proper pitched gable roofs (flush, zero overhang artifacts!)
    def _make_distant_house(prefix, cx, cy, z_base, w_x, len_y, wall_h, roof_h, roof_mat):
        # Main masonry wall block
        eo = make_box(f"{prefix}_Wall", (w_x, len_y, wall_h), (cx, cy, z_base + wall_h * 0.5),
                      mat=mats["exterior_building"], col=col)
        eo.visible_shadow = False
        # Cornice trim along roofline
        co = make_box(f"{prefix}_Cornice", (w_x + 0.35, len_y + 0.3, 0.28), (cx, cy, z_base + wall_h),
                      mat=mats["painted_trim"], col=col)
        co.visible_shadow = False
        # Clean triangular pitched gable roof prism resting flush on top of wall!
        bm_r = bmesh.new()
        hx, hy = w_x * 0.52, len_y * 0.51
        z0 = z_base + wall_h + 0.12
        z1 = z0 + roof_h
        v0 = bm_r.verts.new((cx - hx, cy - hy, z0))
        v1 = bm_r.verts.new((cx + hx, cy - hy, z0))
        v2 = bm_r.verts.new((cx + hx, cy + hy, z0))
        v3 = bm_r.verts.new((cx - hx, cy + hy, z0))
        vr0 = bm_r.verts.new((cx, cy - hy, z1))
        vr1 = bm_r.verts.new((cx, cy + hy, z1))
        bm_r.faces.new((v1, v2, vr1, vr0))   # room-facing roof slope (+X)!
        bm_r.faces.new((v3, v0, vr0, vr1))   # back slope
        bm_r.faces.new((v0, v1, vr0))        # front gable
        bm_r.faces.new((v2, v3, vr1))        # rear gable
        ro = make_mesh_object(f"{prefix}_Roof", bm_r, mat=mats[roof_mat], col=col, smooth=False)
        ro.visible_shadow = False

    _make_distant_house("ExtHouse_1", -25.5, 16.5, -10.0, 6.4, 11.0, 10.9, 2.5, "roof_slate")
    _make_distant_house("ExtHouse_2", -29.0, 26.5, -10.0, 6.8, 12.0, 11.8, 2.8, "roof_terracotta")
    _make_distant_house("ExtHouse_3", -25.0, 36.5, -10.0, 6.2, 11.0, 10.5, 2.3, "roof_slate")

    # Chimneys & terracotta pots along the distant ridges
    for enm, esz, eloc, emat in [
        ("ExtChimney_1",  (0.75, 0.95, 1.9), (-24.6, 18.2,  3.1), "exterior_building"),
        ("ExtChimPot_1a", (0.24, 0.24, 0.52),(-24.6, 17.95, 4.25),"roof_terracotta"),
        ("ExtChimPot_1b", (0.24, 0.24, 0.52),(-24.6, 18.45, 4.25),"roof_terracotta"),
        ("ExtChimney_2",  (0.80, 0.90, 2.1), (-28.0, 24.8,  4.2), "exterior_building"),
        ("ExtChimPot_2a", (0.24, 0.24, 0.52),(-28.0, 24.8,  5.45),"roof_terracotta"),
    ]:
        eo = make_box(enm, size=esz, location=eloc, mat=mats[emat], col=col)
        eo.visible_shadow = False


def build_tall_casement_window(mats, col="Architecture"):
    """Tall European double-casement wooden window; right leaf cracked open ~26 deg inward!"""
    wy_mid = (WIN_Y0 + WIN_Y1) * 0.5
    win_w = WIN_Y1 - WIN_Y0
    win_h = WIN_Z1 - WIN_Z0
    frame_x = ROOM_X_MIN - 0.14  # recessed inside 0.26m wall

    # Deep peeling painted wooden window sill projecting into room!
    make_box(
        "WindowSill",
        size=(0.35, win_w + 0.18, 0.042),
        location=(ROOM_X_MIN - 0.08, wy_mid, WIN_Z0 - 0.018),
        mat=mats["painted_sill"],
        col=col,
        bevel=0.005,
        bevel_segs=2,
    )
    # Apron molding directly beneath sill
    make_box(
        "WindowSillApron",
        size=(0.03, win_w + 0.12, 0.065),
        location=(ROOM_X_MIN + 0.015, wy_mid, WIN_Z0 - 0.072),
        mat=mats["painted_trim"],
        col=col,
        bevel=0.004,
    )

    # Exterior interior casing trim around window reveal
    trim_w = 0.085
    make_box("WinTrim_Front", size=(0.028, trim_w, win_h + 0.14), location=(ROOM_X_MIN + 0.014, WIN_Y0 - trim_w * 0.5, (WIN_Z0 + WIN_Z1) * 0.5 + 0.04), mat=mats["painted_trim"], col=col, bevel=0.004)
    make_box("WinTrim_Rear", size=(0.028, trim_w, win_h + 0.14), location=(ROOM_X_MIN + 0.014, WIN_Y1 + trim_w * 0.5, (WIN_Z0 + WIN_Z1) * 0.5 + 0.04), mat=mats["painted_trim"], col=col, bevel=0.004)
    make_box("WinTrim_Top", size=(0.034, win_w + trim_w * 2 + 0.04, 0.10), location=(ROOM_X_MIN + 0.017, wy_mid, WIN_Z1 + 0.05), mat=mats["painted_trim"], col=col, bevel=0.005)

    # Outer jambs & upper transom bar
    transom_z = WIN_Z1 - 0.44
    make_box("WinFrame_FrontJamb", size=(0.09, 0.055, win_h), location=(frame_x, WIN_Y0 + 0.027, (WIN_Z0 + WIN_Z1) * 0.5), mat=mats["painted_sill"], col=col, bevel=0.003)
    make_box("WinFrame_RearJamb", size=(0.09, 0.055, win_h), location=(frame_x, WIN_Y1 - 0.027, (WIN_Z0 + WIN_Z1) * 0.5), mat=mats["painted_sill"], col=col, bevel=0.003)
    make_box("WinFrame_Head", size=(0.09, win_w, 0.055), location=(frame_x, wy_mid, WIN_Z1 - 0.027), mat=mats["painted_sill"], col=col, bevel=0.003)
    make_box("WinFrame_Transom", size=(0.085, win_w - 0.08, 0.055), location=(frame_x, wy_mid, transom_z), mat=mats["painted_sill"], col=col, bevel=0.003)

    # Upper fixed transom panes (2 panes separated by center muntin)
    make_box("WinTransom_Muntin", size=(0.045, 0.032, WIN_Z1 - transom_z - 0.04), location=(frame_x, wy_mid, (transom_z + WIN_Z1) * 0.5), mat=mats["painted_sill"], col=col, bevel=0.002)
    make_box("WinTransom_Glass", size=(0.006, win_w - 0.11, WIN_Z1 - transom_z - 0.06), location=(frame_x, wy_mid, (transom_z + WIN_Z1) * 0.5), mat=mats["window_glass"], col=col)

    # Helper to build one casement leaf pivoted about its hinge edge
    leaf_h = transom_z - WIN_Z0 - 0.045
    leaf_w = (win_w - 0.11) * 0.5
    leaf_z_mid = WIN_Z0 + 0.025 + leaf_h * 0.5

    def _build_casement_leaf(prefix, hinge_y, direction_y, open_deg=0.0):
        pivot = bpy.data.objects.new(f"{prefix}_Pivot", None)
        pivot.location = (frame_x + 0.02, hinge_y, leaf_z_mid)
        pivot.rotation_euler = (0.0, 0.0, math.radians(open_deg))
        bpy.data.collections[col].objects.link(pivot)

        stile = 0.048
        sash_t = 0.044
        cy_loc = direction_y * leaf_w * 0.5

        parts = []
        # Outer stiles & rails
        parts.append(make_box(f"{prefix}_HingeStile", (sash_t, stile, leaf_h), (0, direction_y * stile * 0.5, 0), mat=mats["painted_sill"], col=col, bevel=0.002))
        parts.append(make_box(f"{prefix}_MeetStile", (sash_t, stile, leaf_h), (0, direction_y * (leaf_w - stile * 0.5), 0), mat=mats["painted_sill"], col=col, bevel=0.002))
        parts.append(make_box(f"{prefix}_TopRail", (sash_t, leaf_w - stile * 1.5, stile), (0, cy_loc, leaf_h * 0.5 - stile * 0.5), mat=mats["painted_sill"], col=col, bevel=0.002))
        parts.append(make_box(f"{prefix}_BotRail", (sash_t, leaf_w - stile * 1.5, stile * 1.3), (0, cy_loc, -leaf_h * 0.5 + stile * 0.65), mat=mats["painted_sill"], col=col, bevel=0.002))

        # Horizontal muntins (3 vertical panes per casement leaf — iconic window shadow grid!)
        for fz in (-0.17, 0.17):
            parts.append(make_box(f"{prefix}_Muntin_{fz:+.2f}", (0.026, leaf_w - stile * 1.8, 0.024), (0, cy_loc, leaf_h * fz), mat=mats["painted_sill"], col=col, bevel=0.0015))

        # Glass pane
        parts.append(make_box(f"{prefix}_Glass", (0.006, leaf_w - stile * 1.8, leaf_h - stile * 2.2), (0, cy_loc, 0), mat=mats["window_glass"], col=col))

        # Brass casement handle / latch on meeting stile
        parts.append(make_box(f"{prefix}_LatchPlate", (0.012, 0.022, 0.085), (sash_t * 0.5 + 0.006, direction_y * (leaf_w - stile * 0.45), -0.08), mat=mats["aged_brass"], col=col, bevel=0.002))
        parts.append(make_cylinder(f"{prefix}_LatchHandle", radius=0.006, depth=0.085, location=(sash_t * 0.5 + 0.032, direction_y * (leaf_w - stile * 0.45), -0.10), rotation=(0, math.radians(15), 0), mat=mats["aged_brass"], col=col))

        for p in parts:
            p.parent = pivot

    # Front leaf: closed (casts gorgeous muntin bars directly onto vanity table!)
    _build_casement_leaf("WinLeaf_Front", hinge_y=WIN_Y0 + 0.055, direction_y=+1.0, open_deg=0.0)
    # Rear leaf: swung inward ~28° into the room (breeze billowing the linen curtain!)
    _build_casement_leaf("WinLeaf_RearOpen", hinge_y=WIN_Y1 - 0.055, direction_y=-1.0, open_deg=+28.0)


def build_cast_iron_radiator(mats, col="Architecture"):
    """Authentic 11-section fluted cast-iron steam radiator under the tall window."""
    rad_x = ROOM_X_MIN + 0.13
    y_start = WIN_Y0 + 0.18
    n_sections = 11
    pitch = 0.078
    rad_h = 0.58
    rad_d = 0.15

    for i in range(n_sections):
        yi = y_start + i * pitch
        # Twin vertical cast columns per section
        for dx in (-0.042, +0.042):
            make_cylinder(
                f"RadCol_{i}_{dx:+.2f}",
                radius=0.022,
                depth=rad_h - 0.08,
                segments=18,
                location=(rad_x + dx, yi, 0.08 + (rad_h - 0.08) * 0.5),
                mat=mats["radiator_enamel"],
                col=col,
                bevel=0.006,
            )
        # Top & bottom sculpted horizontal yoke connecting twin columns
        make_box(
            f"RadTop_{i}",
            size=(rad_d * 0.85, 0.046, 0.058),
            location=(rad_x, yi, rad_h),
            mat=mats["radiator_enamel"],
            col=col,
            bevel=0.016,
            bevel_segs=2,
            smooth=True,
        )
        make_box(
            f"RadBot_{i}",
            size=(rad_d * 0.85, 0.046, 0.058),
            location=(rad_x, yi, 0.09),
            mat=mats["radiator_enamel"],
            col=col,
            bevel=0.014,
            bevel_segs=2,
            smooth=True,
        )
        # Foot legs on end sections
        if i in (0, n_sections - 1):
            for dx in (-0.045, +0.045):
                make_cylinder(
                    f"RadFoot_{i}_{dx:+.2f}",
                    radius=0.018,
                    depth=0.075,
                    segments=14,
                    location=(rad_x + dx, yi, 0.0375),
                    mat=mats["radiator_enamel"],
                    col=col,
                    bevel=0.004,
                )

    # Tie-rod hubs connecting all sections along top & bottom
    y_mid = y_start + (n_sections - 1) * pitch * 0.5
    tot_len = (n_sections - 1) * pitch + 0.04
    for z_hub in (0.09, rad_h):
        make_cylinder(
            f"RadHub_{z_hub:.2f}",
            radius=0.022,
            depth=tot_len,
            segments=18,
            location=(rad_x, y_mid, z_hub),
            rotation=(math.radians(90), 0, 0),
            mat=mats["radiator_enamel"],
            col=col,
        )

    # Brass inlet steam valve & floor riser pipe at front end
    vy = y_start - 0.09
    make_cylinder("RadPipe_Vertical", radius=0.015, depth=0.12, segments=16, location=(rad_x, vy, 0.06), mat=mats["aged_brass"], col=col)
    make_cylinder("RadPipe_Horiz", radius=0.016, depth=0.09, segments=16, location=(rad_x, vy + 0.045, 0.095), rotation=(math.radians(90), 0, 0), mat=mats["aged_brass"], col=col)
    make_cylinder("RadValve_Stem", radius=0.009, depth=0.065, segments=14, location=(rad_x, vy, 0.135), mat=mats["aged_brass"], col=col)
    make_cylinder("RadValve_Wheel", radius=0.032, depth=0.012, segments=20, location=(rad_x, vy, 0.172), mat=mats["forged_iron"], col=col, bevel=0.003)


def build_ajar_exit_door(mats, col="Architecture"):
    """Slightly ajar dark-painted paneled exit door on right-rear wall, admitting a blade of cool corridor light."""
    door_w = DOOR_Y1 - DOOR_Y0
    door_h = DOOR_Z1
    dy_mid = (DOOR_Y0 + DOOR_Y1) * 0.5

    # Cream painted door casing & jambs
    casing_w = 0.09
    make_box("DoorCasing_Front", (0.03, casing_w, door_h + 0.08), (ROOM_X_MAX - 0.015, DOOR_Y0 - casing_w * 0.5, (door_h + 0.08) * 0.5), mat=mats["painted_trim"], col=col, bevel=0.004)
    make_box("DoorCasing_Rear", (0.03, casing_w, door_h + 0.08), (ROOM_X_MAX - 0.015, DOOR_Y1 + casing_w * 0.5, (door_h + 0.08) * 0.5), mat=mats["painted_trim"], col=col, bevel=0.004)
    make_box("DoorCasing_Top", (0.034, door_w + casing_w * 2, 0.095), (ROOM_X_MAX - 0.017, dy_mid, door_h + 0.045), mat=mats["painted_trim"], col=col, bevel=0.005)
    # Jamb liner inside doorway reveal
    make_box("DoorJamb_Front", (0.26, 0.03, door_h), (ROOM_X_MAX + 0.13, DOOR_Y0 + 0.015, door_h * 0.5), mat=mats["painted_trim"], col=col)
    make_box("DoorJamb_Rear", (0.26, 0.03, door_h), (ROOM_X_MAX + 0.13, DOOR_Y1 - 0.015, door_h * 0.5), mat=mats["painted_trim"], col=col)
    make_box("DoorJamb_Top", (0.26, door_w, 0.03), (ROOM_X_MAX + 0.13, dy_mid, door_h - 0.015), mat=mats["painted_trim"], col=col)

    # Wooden threshold saddle strip across the exit doorway
    make_box("DoorThreshold", (0.28, door_w, 0.012), (ROOM_X_MAX + 0.12, dy_mid, 0.006), mat=mats["dark_frame_wood"], col=col, bevel=0.003)

    # Door leaf pivoted on REAR jamb (y = DOOR_Y1 - 0.03), swung slightly OUTWARD (+X) by 23 deg
    # leaving a crisp ~30 cm vertical gap at the front (latch) edge spilling cool hallway light into the studio!
    pivot = bpy.data.objects.new("ExitDoor_Pivot", None)
    pivot.location = (ROOM_X_MAX + 0.04, DOOR_Y1 - 0.03, 0.0)
    pivot.rotation_euler = (0.0, 0.0, math.radians(+23.0))
    bpy.data.collections[col].objects.link(pivot)

    leaf_w = door_w - 0.065
    leaf_h = door_h - 0.035
    leaf_t = 0.044
    cy_loc = -leaf_w * 0.5

    parts = []
    # Main door slab
    parts.append(make_box("ExitDoor_Slab", (leaf_t, leaf_w, leaf_h), (0, cy_loc, leaf_h * 0.5 + 0.005), mat=mats["painted_door"], col=col, bevel=0.003))

    # Recessed molded classic 4-panel relief rails/stiles on interior face (-X)
    rail_x = -leaf_t * 0.5 - 0.006
    for pz, ph in [(0.48, 0.62), (1.42, 0.88)]:
        for py_off in (-leaf_w * 0.27, -leaf_w * 0.73):
            parts.append(make_box(f"DoorPanel_{pz:.1f}_{py_off:.2f}", (0.014, leaf_w * 0.34, ph), (rail_x, py_off, pz), mat=mats["painted_door"], col=col, bevel=0.005))

    # Brass escutcheon plate, keyhole, and lever handle on latch edge (near y_loc = -leaf_w + 0.07)
    ly = -leaf_w + 0.075
    parts.append(make_box("DoorPlate_In", (0.008, 0.042, 0.18), (-leaf_t * 0.5 - 0.004, ly, 0.98), mat=mats["aged_brass"], col=col, bevel=0.002))
    parts.append(make_cylinder("DoorSpindle", radius=0.010, depth=0.11, location=(0, ly, 1.01), rotation=(0, math.radians(90), 0), mat=mats["aged_brass"], col=col))
    parts.append(make_cylinder("DoorHandle_In", radius=0.009, depth=0.11, location=(-leaf_t * 0.5 - 0.052, ly + 0.048, 1.01), rotation=(math.radians(90), 0, 0), mat=mats["aged_brass"], col=col, bevel=0.003))

    for p in parts:
        p.parent = pivot


def build_architecture(mats):
    build_floorboards(mats)
    build_walls_and_ceiling(mats)
    build_tall_casement_window(mats)
    build_cast_iron_radiator(mats)
    build_ajar_exit_door(mats)
