"""make.py - builds "A room somebody just left" from an empty file.

    blender --background --python make.py

Writes room.blend and room.png (1920 x 1200) next to this file.
Everything is made here in Blender: meshes from code, materials from nodes.
No image files, no imported models, no fonts.

Environment switches (for working on it, not needed for the final picture):
    ROOM_PREVIEW=1   small fast render to ROOM_OUT (default /tmp/room_preview.png)
    ROOM_SCALE=50    resolution percentage     ROOM_SAMPLES=n
"""
import bpy, bmesh, sys, os, math, random, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import kit
from kit import N, L
from mathutils import Vector, Euler, noise

T0 = time.time()
PREVIEW = os.environ.get('ROOM_PREVIEW', '') not in ('', '0')
random.seed(7)

# ---------------------------------------------------------------------------
# the plan of the room (metres)
# ---------------------------------------------------------------------------
W, D, H = 4.0, 4.0, 2.5            # x: 0..W   y: 0..D (back wall, the one being painted)   z: 0..H
BACK = D
DOOR_X0, DOOR_X1, DOOR_H = 2.93, 3.75, 2.03     # doorway in the back wall, to the hall
STRIP = (2.47, 2.71, 0.80, 1.74)                # x0,x1,z0,z1: Emma's height marks, masked off and kept
WIN_Y0, WIN_Y1, WIN_Z0, WIN_Z1 = 2.70, 3.75, 0.95, 2.10   # window in the left wall
FRONTIER = 1.62                                 # where the yellow has got to
HALL_Y = 5.25                                   # far wall of the hall
CAM = (1.05, 0.55, 1.55)

kit.reset_scene()
scn = bpy.context.scene
PI = math.pi
R90 = PI / 2


def M(nt, op, a, b=None, c=None, clamp=False):
    """math node; a/b/c may be sockets or numbers. returns output socket."""
    n = nt.nodes.new('ShaderNodeMath')
    n.operation = op
    n.use_clamp = clamp
    for i, v in enumerate((a, b, c)):
        if v is None:
            continue
        if isinstance(v, (int, float)):
            n.inputs[i].default_value = v
        else:
            nt.links.new(v, n.inputs[i])
    return n.outputs[0]


def mixc(nt, fac, a, b, blend='MIX'):
    n = nt.nodes.new('ShaderNodeMix')
    n.data_type = 'RGBA'
    n.blend_type = blend
    for key, v in (('Factor', fac), ('A', a), ('B', b)):
        if isinstance(v, (int, float)):
            n.inputs[key].default_value = v
        elif isinstance(v, tuple):
            n.inputs[key].default_value = kit.rgba(v)
        else:
            nt.links.new(v, n.inputs[key])
    return n.outputs['Result']


def smooth(nt, v, lo, hi):
    n = nt.nodes.new('ShaderNodeMapRange')
    n.interpolation_type = 'SMOOTHSTEP'
    nt.links.new(v, n.inputs['Value'])
    n.inputs['From Min'].default_value = lo
    n.inputs['From Max'].default_value = hi
    return n.outputs['Result']


def tex_noise(nt, vec, scale, detail=3.0, rough=0.5, distortion=0.0, out='Fac'):
    n = nt.nodes.new('ShaderNodeTexNoise')
    n.inputs['Scale'].default_value = scale
    n.inputs['Detail'].default_value = detail
    n.inputs['Roughness'].default_value = rough
    n.inputs['Distortion'].default_value = distortion
    if vec is not None:
        nt.links.new(vec, n.inputs['Vector'])
    return n.outputs[out]


def mapping(nt, vec, scale=(1, 1, 1), loc=(0, 0, 0), rot=(0, 0, 0)):
    n = nt.nodes.new('ShaderNodeMapping')
    n.inputs['Scale'].default_value = scale
    n.inputs['Location'].default_value = loc
    n.inputs['Rotation'].default_value = rot
    nt.links.new(vec, n.inputs['Vector'])
    return n.outputs['Vector']


def bump(nt, bsdf, height, strength=0.3, dist=0.001):
    n = nt.nodes.new('ShaderNodeBump')
    n.inputs['Strength'].default_value = strength
    n.inputs['Distance'].default_value = dist
    nt.links.new(height, n.inputs['Height'])
    nt.links.new(n.outputs['Normal'], bsdf.inputs['Normal'])
    return n


# ---------------------------------------------------------------------------
# materials
# ---------------------------------------------------------------------------
YELLOW = kit.YELLOW
YELLOW_THIN = kit.hex_rgb('#d2bd72')     # one thin coat over lilac
LILAC = kit.LILAC
LILAC_GHOST = kit.hex_rgb('#8e84b8')     # unfaded paint where posters hung


def mat_old_wall():
    m, nt, b, out = kit._new_mat('wall_old_lilac')
    tc = N(nt, 'ShaderNodeTexCoord')
    obj = tc.outputs['Object']
    big = tex_noise(nt, obj, 1.3, 4, 0.6)
    fine = tex_noise(nt, obj, 260, 2)
    sep = N(nt, 'ShaderNodeSeparateXYZ')
    L(nt, obj, sep.inputs[0])
    # grime: darker low down, where hands and furniture rubbed
    low = smooth(nt, sep.outputs['Z'], 1.3, 0.1)
    col = mixc(nt, big, tuple(c * 0.86 for c in LILAC), LILAC)
    col = mixc(nt, M(nt, 'MULTIPLY', low, 0.35), col, kit.hex_rgb('#7f7a8c'))
    L(nt, col, b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.78
    bump(nt, b, fine, 0.25, 0.0008)
    return m


def mat_paint_layer(name, wet):
    """The skin of new yellow paint: a thin layer in front of the old wall.
    UVMap = (across, along) in metres, UV2.x = T (0 at a ragged edge, 1 well inside, less if the roller was dry)."""
    m, nt, b, out = kit._new_mat(name)
    uv1 = N(nt, 'ShaderNodeUVMap', uv_map='UVMap').outputs[0]
    uv2 = N(nt, 'ShaderNodeUVMap', uv_map='UV2').outputs[0]
    T = N(nt, 'ShaderNodeSeparateXYZ')
    L(nt, uv2, T.inputs[0])
    streak = tex_noise(nt, mapping(nt, uv1, (85, 2.2, 1)), 1.0, 3, 0.6)
    streak = smooth(nt, streak, 0.25, 0.75)
    patch = tex_noise(nt, mapping(nt, uv1, (7, 0.8, 1)), 1.0, 2, 0.5)
    cover = M(nt, 'SUBTRACT', T.outputs['X'], M(nt, 'MULTIPLY', streak, 0.75))
    alpha = smooth(nt, cover, 0.0, 0.2)
    thick = smooth(nt, M(nt, 'SUBTRACT', cover, M(nt, 'MULTIPLY', patch, 0.28)), 0.05, 0.6)
    col = mixc(nt, thick, YELLOW_THIN, YELLOW)
    L(nt, col, b.inputs['Base Color'])
    L(nt, alpha, b.inputs['Alpha'])
    b.inputs['Roughness'].default_value = 0.2 if wet else 0.46
    b.inputs['Coat Weight'].default_value = 0.35 if wet else 0.0
    b.inputs['Coat Roughness'].default_value = 0.12
    stip = tex_noise(nt, mapping(nt, uv1, (240, 60, 1)), 1.0, 2)
    bump(nt, b, M(nt, 'ADD', M(nt, 'MULTIPLY', streak, 0.6), stip), 0.3 if wet else 0.2, 0.0012)
    return m


def mat_floorboards():
    m, nt, b, out = kit._new_mat('floorboards')
    tc = N(nt, 'ShaderNodeTexCoord')
    sep = N(nt, 'ShaderNodeSeparateXYZ')
    L(nt, tc.outputs['Object'], sep.inputs[0])
    bx = M(nt, 'DIVIDE', sep.outputs['X'], 0.128)
    idx = M(nt, 'FLOOR', bx)
    fr = M(nt, 'FRACT', bx)
    wn = N(nt, 'ShaderNodeTexWhiteNoise', noise_dimensions='1D')
    L(nt, idx, wn.inputs['W'])
    rnd = wn.outputs['Value']
    yy = M(nt, 'ADD', sep.outputs['Y'], M(nt, 'MULTIPLY', rnd, 7.0))
    comb = N(nt, 'ShaderNodeCombineXYZ')
    L(nt, sep.outputs['X'], comb.inputs['X'])
    L(nt, yy, comb.inputs['Y'])
    L(nt, M(nt, 'MULTIPLY', idx, 3.71), comb.inputs['Z'])
    grain = tex_noise(nt, mapping(nt, comb.outputs[0], (34, 1.1, 1)), 1.0, 5, 0.62, 1.4)
    pores = tex_noise(nt, mapping(nt, comb.outputs[0], (420, 9, 1)), 1.0, 2)
    ramp = N(nt, 'ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = 0.3
    ramp.color_ramp.elements[0].color = kit.rgba(kit.hex_rgb('#6d4320'))
    ramp.color_ramp.elements[1].position = 0.72
    ramp.color_ramp.elements[1].color = kit.rgba(kit.hex_rgb('#b98345'))
    L(nt, grain, ramp.inputs['Fac'])
    col = mixc(nt, M(nt, 'MULTIPLY', rnd, 0.45), ramp.outputs['Color'], kit.hex_rgb('#7d4f27'))
    col = mixc(nt, 0.25, col, pores, 'MULTIPLY')
    # gaps between boards and butt joints
    side = M(nt, 'ABSOLUTE', M(nt, 'SUBTRACT', fr, 0.5))
    gap = smooth(nt, side, 0.478, 0.497)
    jf = M(nt, 'FRACT', M(nt, 'DIVIDE', yy, 2.3))
    joint = smooth(nt, M(nt, 'ABSOLUTE', M(nt, 'SUBTRACT', jf, 0.5)), 0.4975, 0.4995)
    gaps = M(nt, 'MAXIMUM', gap, joint)
    col = mixc(nt, gaps, col, (0.012, 0.008, 0.005))
    L(nt, col, b.inputs['Base Color'])
    worn = tex_noise(nt, tc.outputs['Object'], 1.7, 4, 0.7)
    rough = N(nt, 'ShaderNodeMapRange')
    L(nt, worn, rough.inputs['Value'])
    rough.inputs['To Min'].default_value = 0.22
    rough.inputs['To Max'].default_value = 0.62
    L(nt, rough.outputs['Result'], b.inputs['Roughness'])
    h = M(nt, 'SUBTRACT', M(nt, 'MULTIPLY', pores, 0.15), gaps)
    bump(nt, b, h, 0.6, 0.002)
    return m


def mat_dropcloth():
    """Old canvas dust sheet: weave, a history of other rooms' colours, fresh yellow near the wall."""
    m, nt, b, out = kit._new_mat('dropcloth')
    tc = N(nt, 'ShaderNodeTexCoord')
    obj = tc.outputs['Object']
    mott = tex_noise(nt, obj, 5, 5, 0.6)
    col = mixc(nt, mott, tuple(c * 0.72 for c in kit.CANVAS), kit.CANVAS)
    # old spatters: voronoi cells, only some of them, each its own colour
    for i, (scale, thr, pal) in enumerate(((30, 0.20, 0.62), (11, 0.17, 0.80), (75, 0.22, 0.60))):
        vor = N(nt, 'ShaderNodeTexVoronoi')
        vor.inputs['Scale'].default_value = scale
        vor.inputs['Randomness'].default_value = 1.0
        L(nt, mapping(nt, obj, (1, 1, 1), (i * 3.1, i * 1.7, 0)), vor.inputs['Vector'])
        wob = tex_noise(nt, obj, scale * 2.5, 2)
        d = M(nt, 'ADD', vor.outputs['Distance'], M(nt, 'MULTIPLY', wob, 0.08))
        pick = N(nt, 'ShaderNodeSeparateColor')
        L(nt, vor.outputs['Color'], pick.inputs[0])
        on = M(nt, 'MULTIPLY', smooth(nt, d, thr + 0.05, thr), smooth(nt, pick.outputs[0], pal, pal + 0.04))
        hue = N(nt, 'ShaderNodeHueSaturation')
        hue.inputs['Saturation'].default_value = 0.7
        hue.inputs['Value'].default_value = 1.1
        L(nt, vor.outputs['Color'], hue.inputs['Color'])
        spot = mixc(nt, 0.4, hue.outputs['Color'], (0.85, 0.83, 0.78))
        col = mixc(nt, on, col, spot)
    # fresh yellow drips under the wall
    sep = N(nt, 'ShaderNodeSeparateXYZ')
    L(nt, obj, sep.inputs[0])
    near = smooth(nt, sep.outputs['Y'], BACK - 0.75, BACK - 0.1)
    vor = N(nt, 'ShaderNodeTexVoronoi')
    vor.inputs['Scale'].default_value = 34
    L(nt, obj, vor.inputs['Vector'])
    pk = N(nt, 'ShaderNodeSeparateColor')
    L(nt, vor.outputs['Color'], pk.inputs[0])
    ony = M(nt, 'MULTIPLY', smooth(nt, vor.outputs['Distance'], 0.2, 0.12),
            smooth(nt, M(nt, 'MULTIPLY', pk.outputs[1], near), 0.5, 0.55))
    col = mixc(nt, ony, col, YELLOW)
    L(nt, col, b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.92
    b.inputs['Sheen Weight'].default_value = 0.25
    w1 = N(nt, 'ShaderNodeTexWave', wave_type='BANDS', bands_direction='X')
    w1.inputs['Scale'].default_value = 130
    w2 = N(nt, 'ShaderNodeTexWave', wave_type='BANDS', bands_direction='Y')
    w2.inputs['Scale'].default_value = 130
    L(nt, obj, w1.inputs['Vector'])
    L(nt, obj, w2.inputs['Vector'])
    bump(nt, b, M(nt, 'MAXIMUM', w1.outputs['Fac'], w2.outputs['Fac']), 0.35, 0.0008)
    return m


def mat_window_glass():
    m = bpy.data.materials.new('window_glass')
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = N(nt, 'ShaderNodeOutputMaterial')
    tr = N(nt, 'ShaderNodeBsdfTransparent')
    gl = N(nt, 'ShaderNodeBsdfGlossy')
    gl.inputs['Roughness'].default_value = 0.015
    mix = N(nt, 'ShaderNodeMixShader')
    mix.inputs[0].default_value = 0.14
    L(nt, tr.outputs[0], mix.inputs[1])
    L(nt, gl.outputs[0], mix.inputs[2])
    L(nt, mix.outputs[0], out.inputs['Surface'])
    return m


def mat_wallpaper():
    m, nt, b, out = kit._new_mat('hall_wallpaper')
    tc = N(nt, 'ShaderNodeTexCoord')
    wv = N(nt, 'ShaderNodeTexWave', wave_type='BANDS', bands_direction='X')
    wv.inputs['Scale'].default_value = 9.0
    L(nt, tc.outputs['Object'], wv.inputs['Vector'])
    st = smooth(nt, wv.outputs['Fac'], 0.35, 0.65)
    col = mixc(nt, st, kit.hex_rgb('#c9b58a'), kit.hex_rgb('#d8c9a2'))
    L(nt, col, b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.8
    return m


MAT = {}
MAT['wall'] = mat_old_wall()
MAT['paint_dry'] = mat_paint_layer('paint_layer_dry', False)
MAT['paint_wet'] = mat_paint_layer('paint_layer_wet', True)
MAT['floor'] = mat_floorboards()
MAT['cloth'] = mat_dropcloth()
MAT['gloss'] = kit.mat_noisy('woodwork_gloss', kit.WHITE_GLOSS, tuple(c * 0.9 for c in kit.WHITE_GLOSS),
                             scale=6, rough=0.28, rough_var=0.08, bump=0.05, bump_scale=40)
MAT['ceiling'] = kit.mat_noisy('ceiling', kit.hex_rgb('#e6e2d8'), kit.hex_rgb('#dcd7ca'), scale=2, rough=0.9)
MAT['tape'] = kit.mat_noisy('painters_tape', kit.TAPE_BLUE, tuple(c * 0.85 for c in kit.TAPE_BLUE),
                            scale=40, rough=0.6, rough_var=0.05, bump=0.2, bump_scale=600)
MAT['ghost'] = kit.mat_noisy('wall_ghost', LILAC_GHOST, tuple(c * 0.93 for c in LILAC_GHOST), scale=3, rough=0.78)
MAT['filler'] = kit.mat_noisy('filler', kit.hex_rgb('#efece4'), kit.hex_rgb('#dedad0'), scale=60, rough=0.95,
                              rough_var=0.03, bump=0.3, bump_scale=200)
MAT['glass'] = mat_window_glass()
MAT['wallpaper'] = mat_wallpaper()
MAT['carpet'] = kit.mat_noisy('hall_carpet', kit.hex_rgb('#6b2a22'), kit.hex_rgb('#4a1b18'), scale=90, rough=0.95,
                              rough_var=0.03, bump=0.5, bump_scale=900, sheen=0.5)
MAT['brass'] = kit.mat_metal('brass', kit.hex_rgb('#b08a3c'), rough=0.32, scratch=0.12)
MAT['dark'] = kit.mat_simple('dark', (0.01, 0.01, 0.012), rough=0.6)
MAT['cord'] = kit.mat_simple('cord_orange', kit.hex_rgb('#d8571c'), rough=0.45)
MAT['wetpaint'] = kit.yellow_paint(True)

# ---------------------------------------------------------------------------
# architecture
# ---------------------------------------------------------------------------

def bx(name, x0, x1, y0, y1, z0, z1, mat, bevel=0.0):
    return kit.box(name, (x1 - x0, y1 - y0, z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), mat, bevel=bevel)


def object_space_at_world(ob):
    """Shift mesh data so object origin sits at the world origin (textures in Object space then line up)."""
    me = ob.data
    off = ob.location.copy()
    for v in me.vertices:
        v.co += off
    ob.location = (0, 0, 0)
    return ob


def wbx(*a, **k):
    return object_space_at_world(bx(*a, **k))


# floor: boards run toward the painted wall
wbx('floor', -0.3, W + 0.4, -0.2, BACK + 0.12, -0.1, 0.0, MAT['floor'])
wbx('ceiling', -0.3, 5.6, -0.2, HALL_Y + 0.2, H, H + 0.1, MAT['ceiling'])
# back wall, with the doorway
wbx('wall_back_a', 0, DOOR_X0, BACK, BACK + 0.12, 0, H, MAT['wall'])
wbx('wall_back_b', DOOR_X0, DOOR_X1, BACK, BACK + 0.12, DOOR_H, H, MAT['wall'])
wbx('wall_back_c', DOOR_X1, W, BACK, BACK + 0.12, 0, H, MAT['wall'])
# left wall (outside wall, thick) with the window
wbx('wall_left_a', -0.28, 0, -0.2, WIN_Y0, 0, H, MAT['wall'])
wbx('wall_left_b', -0.28, 0, WIN_Y1, BACK + 0.12, 0, H, MAT['wall'])
wbx('wall_left_c', -0.28, 0, WIN_Y0, WIN_Y1, 0, WIN_Z0, MAT['wall'])
wbx('wall_left_d', -0.28, 0, WIN_Y0, WIN_Y1, WIN_Z1, H, MAT['wall'])
wbx('wall_right', W, W + 0.12, -0.2, BACK + 0.12, 0, H, MAT['wall'])
wbx('wall_front', -0.3, W + 0.2, -0.2, 0.0, 0, H, MAT['ceiling'])

# skirting boards
SK = 0.13
wbx('skirt_back_a', 0, DOOR_X0 - 0.07, BACK - 0.018, BACK, 0, SK, MAT['gloss'], bevel=0.004)
wbx('skirt_back_c', DOOR_X1 + 0.07, W, BACK - 0.018, BACK, 0, SK, MAT['gloss'], bevel=0.004)
wbx('skirt_left', 0, 0.018, 0, BACK, 0, SK, MAT['gloss'], bevel=0.004)
wbx('skirt_right', W - 0.018, W, 0, BACK, 0, SK, MAT['gloss'], bevel=0.004)

# doorway: lining, casing, threshold
wbx('door_lining_l', DOOR_X0 - 0.03, DOOR_X0, BACK - 0.005, BACK + 0.125, 0, DOOR_H, MAT['gloss'])
wbx('door_lining_r', DOOR_X1, DOOR_X1 + 0.03, BACK - 0.005, BACK + 0.125, 0, DOOR_H, MAT['gloss'])
wbx('door_lining_t', DOOR_X0 - 0.03, DOOR_X1 + 0.03, BACK - 0.005, BACK + 0.125, DOOR_H, DOOR_H + 0.03, MAT['gloss'])
wbx('door_case_l', DOOR_X0 - 0.09, DOOR_X0 - 0.015, BACK - 0.022, BACK, 0, DOOR_H + 0.09, MAT['gloss'], bevel=0.005)
wbx('door_case_r', DOOR_X1 + 0.015, DOOR_X1 + 0.09, BACK - 0.022, BACK, 0, DOOR_H + 0.09, MAT['gloss'], bevel=0.005)
wbx('door_case_t', DOOR_X0 - 0.09, DOOR_X1 + 0.09, BACK - 0.022, BACK, DOOR_H + 0.015, DOOR_H + 0.09, MAT['gloss'], bevel=0.005)
wbx('threshold', DOOR_X0, DOOR_X1, BACK - 0.01, BACK + 0.13, 0, 0.012, kit.mat_wood('threshold_oak', axis='X', rough=0.35), bevel=0.004)

# the door itself, thrown open against the right wall. Hinged on the right jamb.
OPEN = math.radians(99)


def build_door():
    w, t, h = DOOR_X1 - DOOR_X0 - 0.006, 0.04, DOOR_H - 0.012
    parts = [kit.box('door_slab', (w, t, h), (-w / 2, t / 2, h / 2 + 0.008), MAT['gloss'], bevel=0.003)]
    # four raised panels on each face
    for face_y in (-0.004, t + 0.004):
        for (px0, px1) in ((0.11, w / 2 - 0.045), (w / 2 + 0.045, w - 0.11)):
            for (pz0, pz1) in ((0.24, 0.92), (1.08, 1.86)):
                parts.append(kit.box('door_panel', (px1 - px0, 0.012, pz1 - pz0),
                                     (-(px0 + px1) / 2, face_y, (pz0 + pz1) / 2), MAT['gloss'], bevel=0.006))
    for face_y, s in ((-0.03, -1), (t + 0.03, 1)):
        parts.append(kit.cyl('door_rose', 0.028, 0.008, (-w + 0.07, face_y - s * 0.022, 1.0), MAT['brass'], rot=(R90 * s, 0, 0)))
        parts.append(kit.sphere('door_knob', 0.027, (-w + 0.07, face_y + s * 0.012, 1.0), MAT['brass'], scale=(1, 0.8, 1)))
    return kit.group('door', parts)


door = build_door()
# closed: slab runs from the hinge (x=DOOR_X1) toward -x with its room face at y=BACK. rotate about hinge.
door.location = (DOOR_X1 - 0.003, BACK - 0.0, 0)
door.rotation_euler = (0, 0, OPEN)

# window in the left wall: reveal, sill, frame, glass
REV = 0.28
wbx('win_sill', -0.25, 0.07, WIN_Y0 - 0.04, WIN_Y1 + 0.04, WIN_Z0 - 0.03, WIN_Z0, MAT['gloss'], bevel=0.008)
fx = -0.20   # plane of the sashes
fw = 0.045
wbx('win_frame_b', fx - 0.03, fx + 0.03, WIN_Y0, WIN_Y1, WIN_Z0, WIN_Z0 + fw, MAT['gloss'], bevel=0.004)
wbx('win_frame_t', fx - 0.03, fx + 0.03, WIN_Y0, WIN_Y1, WIN_Z1 - fw, WIN_Z1, MAT['gloss'], bevel=0.004)
wbx('win_frame_l', fx - 0.03, fx + 0.03, WIN_Y0, WIN_Y0 + fw, WIN_Z0, WIN_Z1, MAT['gloss'], bevel=0.004)
wbx('win_frame_r', fx - 0.03, fx + 0.03, WIN_Y1 - fw, WIN_Y1, WIN_Z0, WIN_Z1, MAT['gloss'], bevel=0.004)
ymid = (WIN_Y0 + WIN_Y1) / 2
wbx('win_mullion', fx - 0.025, fx + 0.025, ymid - 0.028, ymid + 0.028, WIN_Z0, WIN_Z1, MAT['gloss'], bevel=0.004)
zbar = WIN_Z0 + (WIN_Z1 - WIN_Z0) * 0.62
wbx('win_bar', fx - 0.018, fx + 0.018, WIN_Y0, WIN_Y1, zbar - 0.016, zbar + 0.016, MAT['gloss'], bevel=0.003)
kit.plane('win_glass', WIN_Z1 - WIN_Z0 - 0.02, WIN_Y1 - WIN_Y0 - 0.02, (fx, ymid, (WIN_Z0 + WIN_Z1) / 2), MAT['glass'], rot=(0, R90, 0))
# reveal faces are the wall boxes themselves; tape on the frame where it meets the wall
# brass latch
kit.box('win_latch', (0.012, 0.07, 0.014), (fx + 0.035, ymid + 0.0, zbar - 0.2), MAT['brass'], bevel=0.003)

# the hall beyond the door
wbx('hall_far', 2.0, 5.6, HALL_Y, HALL_Y + 0.12, 0, H, MAT['wallpaper'])
wbx('hall_l', 1.9, 2.0, BACK + 0.12, HALL_Y, 0, H, MAT['wallpaper'])
wbx('hall_r', 5.5, 5.6, BACK + 0.12, HALL_Y, 0, H, MAT['wallpaper'])
wbx('hall_back', W, 5.6, BACK + 0.0, BACK + 0.12, 0, H, MAT['wallpaper'])
wbx('hall_floor', 2.0, 5.5, BACK + 0.12, HALL_Y, -0.05, 0.004, MAT['floor'])
wbx('hall_runner', 2.0, 5.5, BACK + 0.26, HALL_Y - 0.14, 0.0, 0.012, MAT['carpet'], bevel=0.003)
wbx('hall_skirt', 2.0, 5.5, HALL_Y - 0.018, HALL_Y, 0, SK, MAT['gloss'], bevel=0.004)

# ---------------------------------------------------------------------------
# the wall: old lilac, its ghosts, and the new skin of yellow
# ---------------------------------------------------------------------------

def wall_mesh(name, verts, faces, uv1, uv2, mat):
    """verts: [(x, off, z)] on the back wall; off = distance in front of the plaster."""
    bm = bmesh.new()
    vs = [bm.verts.new((x, BACK - off, z)) for (x, off, z) in verts]
    l1 = bm.loops.layers.uv.new('UVMap')
    l2 = bm.loops.layers.uv.new('UV2')
    for f in faces:
        face = bm.faces.new([vs[i] for i in f])
        for lp, i in zip(face.loops, f):
            lp[l1].uv = uv1[i]
            lp[l2].uv = uv2[i]
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    # make sure the faces look into the room (-y)
    for f in bm.faces:
        if f.normal.y > 0:
            f.normal_flip()
    ob = kit.mesh_obj(name, bm, mat)
    return ob


def wall_rect(name, x0, x1, z0, z1, off, mat, T=1.0):
    v = [(x0, off, z0), (x1, off, z0), (x1, off, z1), (x0, off, z1)]
    return wall_mesh(name, v, [(0, 1, 2, 3)], [(p[0], p[2]) for p in v], [(T, 0)] * 4, mat)


def chaikin(pts, n=2):
    for _ in range(n):
        out = [pts[0]]
        for a, b in zip(pts[:-1], pts[1:]):
            out.append((a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25))
            out.append((a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75))
        out.append(pts[-1])
        pts = out
    return pts


def resample(pts, step):
    P = [Vector(p) for p in pts]
    d = [0.0]
    for a, b in zip(P[:-1], P[1:]):
        d.append(d[-1] + (b - a).length)
    total = d[-1]
    n = max(2, int(total / step) + 1)
    out = []
    j = 0
    for i in range(n):
        s = total * i / (n - 1)
        while j < len(d) - 2 and d[j + 1] < s:
            j += 1
        seg = d[j + 1] - d[j]
        t = 0 if seg == 0 else (s - d[j]) / seg
        out.append((P[j].lerp(P[j + 1], t), s))
    return out, total


def stroke(name, pts, width, off, mat, load=1.0, end_fade=0.07, start_fade=0.05, width_end=None, load_end=None,
           smooth_path=True):
    """A pass of the roller (or brush) along a path on the wall: a ribbon with ragged, streaky ends."""
    if smooth_path and len(pts) > 2:
        pts = chaikin(pts, 3)
    samp, total = resample(pts, 0.015)
    verts, uv1, uv2, faces = [], [], [], []
    n = len(samp)
    for i, (p, s) in enumerate(samp):
        a = samp[max(0, i - 1)][0]
        b = samp[min(n - 1, i + 1)][0]
        t = (b - a)
        t = t.normalized() if t.length > 1e-9 else Vector((0, 1))
        nrm = Vector((t.y, -t.x))
        f = s / total
        w = width if width_end is None else width + (width_end - width) * f
        ld = load if load_end is None else load + (load_end - load) * f
        e = min(0.02, w * 0.3)
        Tin = min(1.0, s / start_fade, (total - s) / end_fade) * ld
        for k, (a_off, T) in enumerate(((-w / 2, 0.0), (-w / 2 + e, Tin), (0.0, Tin * 1.05), (w / 2 - e, Tin), (w / 2, 0.0))):
            q = p + nrm * a_off
            verts.append((q.x, off, q.y))
            uv1.append((a_off + sum(map(ord, name)) % 97 * 0.13, s))
            uv2.append((T, 0.0))
        if i > 0:
            for k in range(4):
                a0 = (i - 1) * 5 + k
                faces.append((a0, a0 + 1, a0 + 6, a0 + 5))
    return wall_mesh(name, verts, faces, uv1, uv2, mat)


random.seed(11)
# ghosts of Emma's posters: paint that never saw the sun, with filler dabbed over the pin holes
GHOSTS = [(0.92, 1.50, 1.18, 2.02), (0.14, 0.50, 1.38, 1.86), (1.70, 2.30, 1.30, 2.10)]
for i, (x0, x1, z0, z1) in enumerate(GHOSTS):
    ob = wall_rect('poster_ghost_%d' % i, x0, x1, z0, z1, 0.0003, MAT['ghost'])


def blob(name, x, z, r, off, mat, wob=0.35, n=18, squash=1.0):
    pts = []
    ph = random.random() * 10
    for i in range(n):
        a = 2 * PI * i / n
        rr = r * (1 + wob * noise.noise(Vector((math.cos(a) * 1.3 + ph, math.sin(a) * 1.3, ph))))
        pts.append((x + rr * math.cos(a), z + rr * math.sin(a) * squash))
    v = [(px, off, pz) for (px, pz) in pts]
    return wall_mesh(name, v, [tuple(range(n))], pts, [(1, 0)] * n, mat)


k = 0
for (x0, x1, z0, z1) in GHOSTS:
    for (cx, cz) in ((x0 + 0.02, z1 - 0.02), (x1 - 0.02, z1 - 0.02), (x0 + 0.02, z0 + 0.02), (x1 - 0.02, z0 + 0.02)):
        if cx < FRONTIER + 0.25:
            blob('filler_%d' % k, cx + random.uniform(-0.01, 0.01), cz + random.uniform(-0.01, 0.01),
                 random.uniform(0.022, 0.04), 0.0005, MAT['filler'])
            k += 1
# a few more repairs: a long crack by the window corner, dents at bed height
for (cx, cz, r, sq) in ((0.62, 0.74, 0.05, 0.6), (1.28, 0.66, 0.035, 1.0), (0.30, 1.08, 0.03, 1.4), (1.40, 0.95, 0.028, 1.0),
                        (0.78, 2.18, 0.03, 2.2), (1.12, 0.42, 0.045, 0.7)):
    blob('filler_%d' % k, cx, cz, r, 0.0005, MAT['filler'], squash=sq)
    k += 1

# --- the yellow -------------------------------------------------------------
sx0, sx1, sz0, sz1 = STRIP
SOLID_X0 = FRONTIER + 0.16
YOFF = 0.0008
for nm, (x0, x1, z0, z1) in {
    'yellow_left_of_strip': (SOLID_X0, sx0, SK, H),
    'yellow_right_of_strip': (sx1, DOOR_X0 - 0.085, SK, H),
    'yellow_below_strip': (sx0, sx1, SK, sz0),
    'yellow_above_strip': (sx0, sx1, sz1, H),
    'yellow_over_door': (DOOR_X0 - 0.085, DOOR_X1 + 0.085, DOOR_H + 0.085, H),
    'yellow_right_of_door': (DOOR_X1 + 0.085, W, SK, H),
}.items():
    wall_rect(nm, x0, x1, z0, z1, YOFF, MAT['paint_dry'])

# one coat does not quite hide where the biggest poster was
MAT['ghost_through'] = kit.mat_simple('yellow_over_ghost', tuple(a * 0.5 + b * 0.5 for a, b in zip(YELLOW_THIN, LILAC_GHOST)),
                                      rough=0.46, alpha=0.11)
gx0, gx1, gz0, gz1 = GHOSTS[2]
wall_rect('ghost_under_paint', gx0, gx1, gz0, gz1, 0.00095, MAT['ghost_through'])
RW = 0.23   # roller width
# earlier passes at the frontier, each a little shorter: the ragged edge of the job
stroke('pass_1', [(SOLID_X0 + 0.02, 0.17), (SOLID_X0 + 0.035, 2.44)], RW, 0.0010, MAT['paint_dry'], end_fade=0.10)
stroke('pass_2', [(SOLID_X0 - 0.08, 2.38), (SOLID_X0 - 0.10, 0.24)], RW, 0.0011, MAT['paint_wet'], end_fade=0.12)
stroke('pass_3', [(FRONTIER + 0.01, 0.34), (FRONTIER - 0.03, 2.26)], RW, 0.0012, MAT['paint_wet'], end_fade=0.14)
stroke('pass_4', [(FRONTIER - 0.10, 2.12), (FRONTIER - 0.15, 0.52)], RW, 0.0013, MAT['paint_wet'], load=0.95, end_fade=0.16)
# the brush had already cut in along the skirting ahead of the roller
stroke('cut_in_skirting', [(FRONTIER + 0.1, SK + 0.035), (0.92, SK + 0.04)], 0.07, 0.0009, MAT['paint_dry'], end_fade=0.12)
# THE LAST STROKE: up the wall, and then the telephone rang.
LX = FRONTIER - 0.30
last = [(LX + 0.03, 0.66), (LX + 0.01, 1.05), (LX, 1.34)]
stroke('last_stroke_up', last, RW, 0.0014, MAT['paint_wet'], end_fade=0.03)
# his arm jumped: the roller skated off up and sideways, drier and narrower as it left the wall
JERK = [(LX + 0.02, 1.30), (LX - 0.02, 1.44), (LX - 0.15, 1.63), (LX - 0.36, 1.80), (LX - 0.60, 1.90)]
stroke('last_stroke_jerk', JERK, RW * 0.9, 0.0015, MAT['paint_wet'], load=1.0, load_end=0.34, width_end=0.07,
       start_fade=0.01, end_fade=0.16)
# and it touched once more on the way down
stroke('roller_touch', [(LX + 0.10, 0.52), (LX + 0.13, 0.40), (LX + 0.15, 0.30)], 0.15, 0.0015, MAT['paint_wet'],
       load=0.55, load_end=0.3, start_fade=0.04, end_fade=0.08, width_end=0.08)
JEND = (LX - 0.03, 1.40)


def drip(name, x, z_top, length, r=0.0035, bead=True):
    pts = []
    n = 8
    for i in range(n + 1):
        f = i / n
        pts.append((x + 0.004 * noise.noise(Vector((x * 9, f * 2.0, z_top))), BACK - 0.0016, z_top - length * f))
    ob = kit.tube(name, pts, r, MAT['wetpaint'], seg=8)
    ob.scale = (1, 0.45, 1)
    ob.location.y = (BACK - 0.0016) * (1 - 0.45)
    if bead:
        kit.sphere(name + '_bead', r * 1.7, (pts[-1][0], BACK - 0.003, pts[-1][2]), MAT['wetpaint'], seg=12, rings=8,
                   scale=(1, 0.6, 1.5))
    return ob


# where the loaded roller stopped dead, the paint ran
blob('jerk_blot', JEND[0], JEND[1], 0.075, 0.0017, MAT['paint_wet'], wob=0.5, squash=0.8)
drip('drip_a', JEND[0] - 0.05, JEND[1] - 0.03, 0.52, 0.0045)
drip('drip_b', JEND[0] + 0.03, JEND[1] - 0.04, 0.27, 0.0035)
drip('drip_c', JEND[0] - 0.10, JEND[1] + 0.02, 0.15, 0.003)
drip('drip_d', LX + 0.16, 0.31, 0.12, 0.003)
drip('drip_e', FRONTIER - 0.20, 0.55, 0.11, 0.0028)
drip('drip_f', LX + 0.10, 0.69, 0.07, 0.0025, bead=True)
# flecks thrown off the end of the slash
random.seed(5)
for i in range(16):
    t = random.random()
    fx_ = LX - 0.62 - 0.30 * t + random.uniform(-0.03, 0.03)
    fz_ = 1.91 + 0.10 * t + random.uniform(-0.09, 0.07)
    blob('fleck_%d' % i, fx_, fz_, random.uniform(0.004, 0.012) * (1.2 - t), 0.0016, MAT['paint_wet'], wob=0.6, n=10,
         squash=random.uniform(0.5, 1.0))


def tape(name, x0, z0, x1, z1, width=0.036, off=0.0022, thick=0.0004, tail=True):
    """A length of blue painter's tape stuck flat on the back wall from (x0,z0) to (x1,z1)."""
    a, b = Vector((x0, z0)), Vector((x1, z1))
    d = b - a
    ln = d.length
    ang = math.atan2(d.y, d.x)
    ob = kit.box(name, (ln, thick, width), ((x0 + x1) / 2, BACK - off, (z0 + z1) / 2), MAT['tape'])
    ob.rotation_euler = (0, -ang, 0)
    return ob


# tape: along the skirting top, round the door casing, and - carefully - round the height marks
tape('tape_skirting', 0.0, SK + 0.004, DOOR_X0 - 0.09, SK + 0.004, 0.03, off=0.019)
kit.box('tape_skirting_top', (DOOR_X0 - 0.09, 0.02, 0.0005), ((DOOR_X0 - 0.09) / 2, BACK - 0.009, SK + 0.0005), MAT['tape'])
tape('tape_case_l', DOOR_X0 - 0.085, 0.0, DOOR_X0 - 0.085, DOOR_H + 0.1, 0.03, off=0.0225)
tape('tape_case_t', DOOR_X0 - 0.1, DOOR_H + 0.085, DOOR_X1 + 0.1, DOOR_H + 0.085, 0.03, off=0.0225)
tape('tape_case_r', DOOR_X1 + 0.085, 0.0, DOOR_X1 + 0.085, DOOR_H + 0.1, 0.03, off=0.0225)
TW = 0.048
tape('tape_strip_l', sx0 - 0.004, sz0 - 0.05, sx0 + 0.003, sz1 + 0.06, TW)
tape('tape_strip_r', sx1 + 0.005, sz0 - 0.06, sx1 - 0.002, sz1 + 0.04, TW, off=0.0026)
tape('tape_strip_t', sx0 - 0.06, sz1 + 0.004, sx1 + 0.05, sz1 - 0.004, TW, off=0.0030)
tape('tape_strip_b', sx0 - 0.04, sz0 - 0.003, sx1 + 0.07, sz0 + 0.005, TW, off=0.0030)

# ---------------------------------------------------------------------------
# the dust sheet
# ---------------------------------------------------------------------------

CLOTH_FLAT = [(2.02, 3.72, 0.30), (2.36, 3.83, 0.16), (2.54, 3.70, 0.13), (1.52, 3.46, 0.24), (1.10, 3.70, 0.40),
              (0.98, 3.30, 0.11), (0.92, 3.08, 0.12), (1.50, 3.05, 0.18), (1.52, 3.84, 0.10), (1.78, 3.80, 0.16),
              (0.56, 3.47, 0.62), (1.10, 3.18, 0.16), (2.60, 3.86, 0.14), (2.70, 3.90, 0.10)]


def build_dropcloth():
    x0, x1, y0, y1 = 0.10, 2.62, 2.72, BACK - 0.02
    nx, ny = 200, 100
    bm = bmesh.new()
    grid = []
    for j in range(ny + 1):
        row = []
        for i in range(nx + 1):
            u, v = i / nx, j / ny
            x = x0 + (x1 - x0) * u
            y = y0 + (y1 - y0) * v
            # wandering edges
            ex = 0.05 * noise.noise(Vector((y * 1.3, 4.0, 0)))
            ey = 0.07 * noise.noise(Vector((x * 1.1, 9.0, 0)))
            x += ex * (1 - 2 * u) * (abs(1 - 2 * u) ** 3)
            y += ey * (1 - v) ** 3 + (-0.10 * max(0.0, u - 0.82) / 0.18) * (1 - v)
            n1 = noise.noise(Vector((x * 1.7 + 3.0, y * 2.6, 1.0)))
            n2 = noise.noise(Vector((x * 4.1, y * 3.3 + 5.0, 2.0)))
            n3 = noise.noise(Vector((x * 2.9 - y * 2.1, x * 1.2 + y * 3.4, 6.0)))
            ridge = (max(0.0, 1.0 - abs(n1) * 5.0) ** 2 * 0.022 + max(0.0, 1.0 - abs(n2) * 6.0) ** 2 * 0.011
                     + max(0.0, 1.0 - abs(n3) * 7.0) ** 2 * 0.013 + 0.004 * noise.noise(Vector((x * 1.3, y * 1.3, 8.0))))
            flat = 1.0
            for (ox, oy, orad) in CLOTH_FLAT:
                flat = min(flat, smoothstep(orad, orad + 0.12, math.hypot(x - ox, y - oy)))
            ridge *= flat
            fine = 0.0015 * noise.noise(Vector((x * 17, y * 17, 3.0)))
            # rucked up along the near edge where feet have pushed it, and against the skirting
            ruck = 0.014 * math.exp(-((v - 0.04) / 0.05) ** 2) * (0.6 + 0.4 * math.sin(x * 9.0 + 1.0))
            up = 0.02 * smoothstep(0.985, 1.0, v)
            # the hems lie flat on the boards
            hem = min(smoothstep(0.0, 0.03, v), smoothstep(0.0, 0.02, u), smoothstep(0.0, 0.02, 1 - u))
            z = 0.003 + (ridge + fine + ruck) * hem + up
            row.append(bm.verts.new((x, y, z)))
        grid.append(row)
    for j in range(ny):
        for i in range(nx):
            bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
    ob = kit.mesh_obj('dust_sheet', bm, MAT['cloth'], smooth=True)
    return ob


def smoothstep(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


cloth = build_dropcloth()


def floor_decal(name, outline, mat, on_cloth=True, z=0.0012, subdiv=True):
    """Flat paint mark on the floor; follows the dust sheet's wrinkles if it lies on it."""
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, 0.06 if on_cloth else z)) for (x, y) in outline]
    f = bm.faces.new(vs)
    l1 = bm.loops.layers.uv.new('UVMap')
    l2 = bm.loops.layers.uv.new('UV2')
    cx = sum(p[0] for p in outline) / len(outline)
    cy = sum(p[1] for p in outline) / len(outline)
    c = bm.verts.new((cx, cy, 0.06 if on_cloth else z))
    bm.faces.remove(f)
    n = len(vs)
    for i in range(n):
        bm.faces.new((vs[i], vs[(i + 1) % n], c))
    for f in bm.faces:
        for lp in f.loops:
            lp[l1].uv = (lp.vert.co.x, lp.vert.co.y)
            lp[l2].uv = (1.0, 0.0) if lp.vert is c else (0.0, 0.0)
    if on_cloth:
        bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=3, use_grid_fill=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        if f.normal.z < 0:
            f.normal_flip()
    ob = kit.mesh_obj(name, bm, mat, smooth=True)
    if on_cloth:
        sw = ob.modifiers.new('wrap', 'SHRINKWRAP')
        sw.target = cloth
        sw.wrap_method = 'PROJECT'
        sw.use_project_z = True
        sw.use_negative_direction = True
        sw.use_positive_direction = False
        sw.offset = z
    return ob


def mat_floor_paint(name, strength):
    """Wet yellow pressed onto cloth or boards: UV2.x is 1 in the middle of the mark and 0 at its rim.
    strength > 1.2 is a puddle; less is a thinner and thinner film off the sole of a slipper."""
    m, nt, b, out = kit._new_mat(name)
    uv1 = N(nt, 'ShaderNodeUVMap', uv_map='UVMap').outputs[0]
    uv2 = N(nt, 'ShaderNodeUVMap', uv_map='UV2').outputs[0]
    T = N(nt, 'ShaderNodeSeparateXYZ')
    L(nt, uv2, T.inputs[0])
    nz = tex_noise(nt, uv1, 90, 3, 0.6)
    nz2 = tex_noise(nt, uv1, 260, 2, 0.5)
    edge = smooth(nt, M(nt, 'SUBTRACT', M(nt, 'MULTIPLY', T.outputs['X'], 7.0), M(nt, 'MULTIPLY', nz2, 0.5)), 0.0, 0.25)
    k = min(0.95, max(0.0, (1.3 - strength) * 1.5))
    film = M(nt, 'SUBTRACT', 1.0, M(nt, 'MULTIPLY', smooth(nt, nz, 0.36, 0.62), k))
    L(nt, M(nt, 'MULTIPLY', edge, film), b.inputs['Alpha'])
    b.inputs['Base Color'].default_value = kit.rgba(YELLOW)
    b.inputs['Roughness'].default_value = 0.22
    b.inputs['Coat Weight'].default_value = 0.3
    return m


def sole_outline(cx, cy, heading, length=0.31, width=0.118, left=True, part='fore'):
    """Outline of the print of a slipper (toe toward `heading`): the forefoot, or the heel."""
    side = 1 if left else -1
    ca, sa = math.cos(heading), math.sin(heading)
    hw = width / 2
    loc = []
    if part == 'fore':
        x0 = 0.10 * length
        for i in range(17):                       # round toe
            t = -PI / 2 + PI * i / 16
            loc.append((x0 + 0.40 * length * math.cos(t) ** 0.8, hw * math.sin(t)))
        loc += [(x0 - 0.10 * length, hw * 0.96), (x0 - 0.19 * length, hw * 0.84),
                (x0 - 0.21 * length, 0.0), (x0 - 0.19 * length, -hw * 0.84), (x0 - 0.10 * length, -hw * 0.96)]
    else:
        xh = -0.33 * length
        r = hw * 0.86
        for i in range(13):                       # round heel
            t = PI / 2 + PI * i / 12
            loc.append((xh + r * 1.05 * math.cos(t), r * math.sin(t)))
        loc += [(xh + 0.09 * length, -r), (xh + 0.10 * length, 0.0), (xh + 0.09 * length, r)]
    pts = []
    for (x, y) in loc:
        y += side * 0.10 * (x / length) ** 2 * length      # the slight banana of a foot
        pts.append((cx + x * ca - y * sa, cy + x * sa + y * ca))
    return pts


def splat_outline(cx, cy, r, n=40, spiky=0.6, seed=0.0):
    pts = []
    for i in range(n):
        a = 2 * PI * i / n
        rr = r * (1 + spiky * abs(noise.noise(Vector((math.cos(a) * 2.2 + seed, math.sin(a) * 2.2, seed)))) ** 1.5 * 2.2
                  + 0.15 * noise.noise(Vector((math.cos(a) * 6 + seed, math.sin(a) * 6, 7.0))))
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    return pts


# where the roller landed, and what he trod through on his way to the telephone
ROLLER_AT = (1.52, 3.46)
MAT['splat'] = mat_floor_paint('paint_splat', 1.15)
floor_decal('roller_splat', splat_outline(ROLLER_AT[0] + 0.02, ROLLER_AT[1] - 0.02, 0.15, seed=2.0), MAT['splat'], z=0.0015)
floor_decal('roller_skid', [(ROLLER_AT[0] - 0.10, ROLLER_AT[1] + 0.16), (ROLLER_AT[0] + 0.13, ROLLER_AT[1] + 0.19),
                            (ROLLER_AT[0] + 0.17, ROLLER_AT[1] + 0.33), (ROLLER_AT[0] - 0.07, ROLLER_AT[1] + 0.31)],
            MAT['splat'], z=0.0015)
STEPS = [  # x, y, heading(deg), left?, strength, on cloth
    (1.96, 3.30, 8, False, 1.30, True),
    (2.40, 3.52, 12, True, 1.20, True),
    (2.86, 3.46, 22, False, 1.02, False),
    (3.12, 3.74, 48, True, 0.86, False),
    (3.33, 3.93, 70, False, 0.70, False),
]
for i, (x, y, hd, left, st, on) in enumerate(STEPS):
    mat = mat_floor_paint('footprint_%d' % i, st)
    for part in ('fore', 'heel'):
        floor_decal('footprint_%d_%s' % (i, part), sole_outline(x, y, math.radians(hd), left=left, part=part),
                    mat, on_cloth=on, z=0.0012)

# ---------------------------------------------------------------------------
# the things
# ---------------------------------------------------------------------------
THINGS = []          # (name, what it says) - the inventory; printed at the end


_NOOB = object()


def thing(name, why, ob=_NOOB):
    """Enter something in the inventory (only if it was really built)."""
    if ob is not None:
        THINGS.append((name, why))
    return None if ob is _NOOB else ob


def safe(fn, *a, **k):
    try:
        return fn(*a, **k)
    except Exception as e:      # a missing prop must never cost the picture
        import traceback
        traceback.print_exc()
        print('PROP FAILED:', getattr(fn, '__name__', fn), e)
        return None


def put(ob, loc, rz=0.0, rx=0.0, ry=0.0, s=None):
    if ob is None:
        return None
    ob.location = loc
    ob.rotation_euler = (rx, ry, rz)
    if s is not None:
        ob.scale = (s, s, s)
    return ob


def on_wall(ob, x, z, off=0.001, s=None):
    """Hang a flat 'wall thing' (built in local XY facing +Z) on the back wall."""
    return put(ob, (x, BACK - off, z), rx=R90, s=s)


try:
    import props_work as PW
except Exception as e:
    print('props_work not available:', e)
    PW = None
try:
    import props_home as PH
except Exception as e:
    print('props_home not available:', e)
    PH = None

def P(mod, fname, *a, **k):
    """Call a prop builder if it exists; never let one prop stop the picture."""
    fn = getattr(mod, fname, None) if mod else None
    if fn is None:
        print('PROP MISSING:', fname)
        return None
    return safe(fn, *a, **k)


def wpos(ob, local):
    """World position of a point given in the local space of an (unparented) root."""
    return Vector(ob.location) + ob.rotation_euler.to_matrix() @ Vector(local)


# --- the ladder, and the one lamp --------------------------------------------------------------
LADDER_AT = (0.56, 3.47)
LADDER_RZ = math.radians(8)
ladder = thing('stepladder', 'he had been up it earlier, cutting in along the ceiling',
               put(P(PW, 'stepladder'), (LADDER_AT[0], LADDER_AT[1], 0), rz=LADDER_RZ))
LAMP_POS = Vector((0.80, 3.40, 1.34))      # clamped to the ladder's right-hand rail
LAMP_AIM = Vector((1.80, BACK, 1.12))      # the frontier of the wet paint
BULB = LAMP_POS + Vector((0.08, 0.05, 0.08))
lamp_prop = P(PW, 'clamp_lamp')
if lamp_prop is not None:
    d = (LAMP_AIM - LAMP_POS).normalized()
    lamp_prop.location = LAMP_POS
    lamp_prop.rotation_euler = d.to_track_quat('X', 'Z').to_euler()
    BULB = wpos(lamp_prop, lamp_prop['bulb'])
    # the glass bulb is only something to look at; the light itself is the lamp object placed inside it
    for ch in lamp_prop.children_recursive:
        ch.visible_volume_scatter = False     # no shells of reflected light in the dusty air
        ch.visible_shadow = False             # the cone is shaped by the lamp object itself: one clean edge
        if ch.type == 'MESH' and any(m_ and m_.name == 'bulb_emit' for m_ in ch.data.materials):
            ch.visible_shadow = False
            ch.visible_diffuse = False
            ch.visible_glossy = True
            ch.visible_volume_scatter = False
    bm_ = bpy.data.materials.get('bulb_emit')
    if bm_ is not None:
        for nd in bm_.node_tree.nodes:
            if nd.type == 'EMISSION':
                nd.inputs['Strength'].default_value = 6.0
    thing('clamp lamp', 'the only light: clipped to the ladder, turned on the wall he was painting')
    # its flex: down the ladder, across the sheet, to the socket under the window
    c0 = wpos(lamp_prop, lamp_prop['cord_end'])
    pts = [tuple(c0), (c0.x - 0.03, c0.y - 0.02, c0.z - 0.25), (c0.x - 0.02, c0.y - 0.04, 0.55), (c0.x + 0.02, c0.y - 0.10, 0.12),
           (c0.x - 0.05, c0.y - 0.22, 0.012), (c0.x - 0.25, c0.y - 0.30, 0.012), (c0.x - 0.45, c0.y - 0.18, 0.014),
           (0.84, 3.02, 0.012), (0.80, 3.10, 0.012), (0.30, 3.06, 0.014), (0.045, 3.12, 0.10), (0.03, 3.14, 0.27)]
    kit.tube('lamp_flex', pts, 0.0035, MAT['dark'])
    kit.box('wall_socket', (0.012, 0.085, 0.085), (0.006, 3.14, 0.30), MAT['gloss'], bevel=0.003)
    kit.box('lamp_plug', (0.03, 0.045, 0.045), (0.026, 3.14, 0.30), MAT['dark'], bevel=0.004)
    thing('flex and socket', 'where the lamp gets its power')

# on the ladder's top: the radio, still on
if ladder is not None:
    cap = wpos(ladder, ladder['cap_centre'])
    thing('transistor radio', 'left playing to an empty room; the dial still glows',
          put(P(PW, 'radio'), (cap.x - 0.02, cap.y + 0.0, cap.z), rz=LADDER_RZ + math.radians(-6)))

# --- the painting, exactly as it stopped ------------------------------------------------------------
roller = thing('paint roller', 'dropped where he stood, not put down',
               put(P(PW, 'paint_roller'), (ROLLER_AT[0], ROLLER_AT[1], 0.006), rz=math.radians(-141)))
thing('roller tray', 'half a tray of yellow, skinning over',
      put(P(PW, 'roller_tray'), (2.02, 3.72, 0.008), rz=math.radians(188)))
thing('paint tin', 'the new colour, chosen for a baby nobody has met',
      put(P(PW, 'paint_can'), (2.36, 3.83, 0.006), rz=math.radians(25)))
thing('tin lid', 'prised off and laid wet side up', put(P(PW, 'can_lid'), (2.54, 3.70, 0.008), rz=0.6))
thing('stirring stick', 'laid across the open tin', put(P(PW, 'stir_stick'), (2.36, 3.83, 0.196), rz=math.radians(70)))
thing('screwdriver', 'what he opened the tin with', put(P(PW, 'screwdriver'), (2.60, 3.86, 0.008), rz=2.9))
thing('cutting-in brush', 'laid down beside the tray, bristles still loaded',
      put(P(PW, 'brush'), (1.78, 3.80, 0.012), rz=math.radians(118)))
thing('tape roll', 'blue tape: he masked everything before he opened the tin',
      put(P(PW, 'tape_roll'), (1.52, 3.84, 0.008), rz=0.5))
thing('second tape roll', 'nearly used up', put(P(PW, 'tape_roll'), (2.70, 3.90, 0.004), rz=2.1, s=0.82))
thing('filler tub', 'for the pin holes her posters left', put(P(PW, 'filler_tub'), (0.98, 3.30, 0.008), rz=1.0))
thing('filling knife', 'white to the hilt', put(P(PW, 'putty_knife'), (1.10, 3.18, 0.010), rz=2.0))
thing('sanding block', 'the wall was rubbed down first', put(P(PW, 'sanding_block'), (0.92, 3.08, 0.010), rz=0.4))
thing('rag', 'for wiping the skirting', put(P(PW, 'rag'), (1.50, 3.05, 0.008), rz=1.3))

# --- the way he went --------------------------------------------------------------------------------
thing('slipper (yellow sole)', 'lost in the doorway; he trod in the spill',
      put(P(PW, 'slipper', paint_sole=True), (3.50, 3.90, 0.050), rz=math.radians(100), rx=math.radians(82)))
thing('other slipper', 'kicked off a stride earlier',
      put(P(PW, 'slipper', paint_sole=False), (2.62, 3.02, 0.0), rz=math.radians(-18)))

# four wet fingers on the architrave as he swung round it into the hall
for i_ in range(4):
    fz = 1.19 - abs(i_ - 1.4) * 0.006
    fb = kit.box('finger_mark_%d' % i_, (0.0105, 0.0009, 0.050 - 0.006 * abs(i_ - 1.5)),
                 (DOOR_X0 - 0.078 + i_ * 0.0155, BACK - 0.0226, fz), MAT['wetpaint'], bevel=0.0003)
    fb.rotation_euler = (0, math.radians(-14 + i_ * 3), 0)
kit.sphere('finger_mark_heel', 0.014, (DOOR_X0 - 0.040, BACK - 0.0224, 1.135), MAT['wetpaint'], seg=12, rings=8, scale=(1.4, 0.05, 0.8))

# --- the room it used to be, and will be ----------------------------------------------------------
hm = P(PH, 'height_marks', width=sx1 - sx0 - 0.03)
if hm is not None:
    put(hm, (sx0 + 0.022, BACK - 0.0006, 0.0), rx=R90)
    thing('height marks', "Emma, two to fifteen, pencilled on the plaster - masked off so the roller can't reach them")
us = P(PH, 'ultrasound_print')
if us is not None:
    on_wall(us, 1.06, 1.10, off=0.0012, s=1.6)
    us.rotation_euler = (R90, math.radians(-3), 0)
    thing('scan photograph', 'taped to the wall beside where he was working')
plq = P(PH, 'door_plaque')
if plq is not None:
    plq.parent = door
    plq.location = (-(DOOR_X1 - DOOR_X0) / 2, 0.046, 1.50)
    plq.rotation_euler = (R90, 0, PI)
    thing('door sign', "EMMA'S ROOM, made by a child, never taken down")
ph = P(PH, 'wall_phone')
if ph is not None:
    put(ph, (3.86, HALL_Y - 0.001, 1.45), rx=R90, s=1.2)
    thing('hall telephone', 'off the hook, the handset hanging on its cord')
cal = P(PH, 'calendar')
if cal is not None:
    put(cal, (4.30, HALL_Y - 0.001, 1.93), rx=R90)
    thing('calendar', 'the days crossed off to the 12th, the 31st ringed with a heart: nineteen days early')
random.seed(3)
if PH is not None and hasattr(PH, 'glow_star'):
    for i, (gx, gz, gs) in enumerate(((0.72, 2.24, 1.0), (1.05, 2.31, 0.7), (1.38, 2.20, 1.2), (0.36, 2.30, 0.8),
                                      (1.58, 2.33, 0.75), (0.20, 2.14, 1.0))):
        st = P(PH, 'glow_star')
        on_wall(st, gx, gz, off=0.0012, s=gs)
        if st is not None:
            st.rotation_euler = (R90, random.uniform(0, 1.2), 0)
    thing('glow stars', 'a child stuck them up; nobody could reach to take them down')

CRIB_AT = (0.40, 2.32)
crib = thing('cot', 'the family cot, down from the attic: the room is for a baby',
             put(P(PH, 'crib'), (CRIB_AT[0], CRIB_AT[1], 0), rz=R90))
if crib is not None:
    mz = crib.get('mattress_z', 0.42)
    thing('teddy bear', "one-eyed, older than the height marks; already sitting up in the cot",
          put(P(PH, 'teddy'), (CRIB_AT[0] + 0.07, CRIB_AT[1] + 0.40, mz), rz=math.radians(28)))
    bo = P(PH, 'booties')
    if bo is not None:      # slung over the cot rail by their yarn, tops to the room
        rx_, ry_ = CRIB_AT[0] + 0.33, CRIB_AT[1] - 0.20
        bo.rotation_mode = 'XYZ'
        put(bo, (rx_ + 0.045, ry_, 0.855), rx=R90, rz=R90, s=1.4)
        yarn = kit.mat_simple('bootee_yarn', (0.8, 0.78, 0.72), rough=0.9)
        for k_, dy in enumerate((-0.034, 0.034)):
            kit.tube('bootee_yarn_%d' % k_, [(rx_ + 0.045, ry_ + dy, 0.90), (rx_ + 0.040, ry_ + dy * 0.6, 0.97),
                                             (rx_ + 0.012, ry_ + dy * 0.2, 1.004), (rx_ - 0.02, ry_, 0.99)], 0.0022, yarn)
        thing('bootees', 'knitted long ago by somebody who would have liked to be here; slung over the cot rail')

CHAIR_AT = (2.99, 2.64)
CHAIR_RZ = math.radians(-72)
chair = thing('kitchen chair', 'his seat for tea breaks, brought up from downstairs',
              put(P(PW, 'chair'), (CHAIR_AT[0], CHAIR_AT[1], 0), rz=CHAIR_RZ))
if chair is not None:
    seat = chair.get('seat_z', 0.45)
    bt = wpos(chair, chair['back_top'])
    thing('cardigan', "an old man's cardigan over the chair back: he got warm working",
          put(P(PH, 'cardigan'), (bt.x, bt.y, bt.z + 0.004), rz=CHAIR_RZ))
    c = Vector((CHAIR_AT[0], CHAIR_AT[1], seat + 0.002))
    thing('newspaper', 'folded to the crossword, a third done',
          put(P(PH, 'newspaper'), (c.x, c.y, c.z), rz=CHAIR_RZ + 0.25))
    thing('reading glasses', 'left on the crossword', put(P(PH, 'glasses'), (c.x + 0.03, c.y + 0.02, c.z + 0.006), rz=CHAIR_RZ + 0.9))
    thing('pencil', 'for the crossword - and for a new mark on the wall one day',
          put(P(PH, 'pencil'), (c.x - 0.07, c.y - 0.06, c.z + 0.008), rz=CHAIR_RZ - 0.5))
thing('flask', 'tartan flask of tea: he meant to be at it all night',
      put(P(PW, 'thermos'), (CHAIR_AT[0] - 0.40, CHAIR_AT[1] - 0.16, 0), rz=0.3))
thing('flask cup', 'poured and not drunk', put(P(PW, 'thermos_cup'), (CHAIR_AT[0] - 0.50, CHAIR_AT[1] + 0.04, 0), rz=2.0))
thing('box of her things', "EMMA - KEEP: her posters rolled up, not thrown out",
      put(P(PH, 'cardboard_box'), (1.10, 3.70, 0.004), rz=math.radians(5)))

# structural things that are part of the story (built above)
for n_, why in (('half-painted wall', 'butter yellow advancing over faded lilac'),
                ('the last stroke', 'a roller pass that leaves the wall sideways'),
                ('runs of paint', 'wet enough to still be moving'),
                ('poster ghosts', 'unfaded rectangles where a teenager pinned things'),
                ('filler patches', 'every pin hole made good'),
                ('tape round the height marks', 'the one piece of wall he will not paint'),
                ('tape on skirting and architrave', 'a careful man'),
                ('dust sheet', 'old canvas, spotted with every room he ever painted'),
                ('paint spill', 'where the roller hit the sheet'),
                ('yellow footprints', 'five steps to the door, fainter each time'),
                ('finger marks', 'four yellow fingers on the white architrave where he swung through the door'),
                ('open door', 'thrown back as far as it goes'),
                ('window', 'night outside; the moon on the cot'),
                ('hall', 'the light on, the runner, the striped paper'),
                ('skirting board', 'old gloss, taped along the top'),
                ('floorboards', 'bare pine, the carpet already lifted')):
    thing(n_, why)

# ---------------------------------------------------------------------------
# light
# ---------------------------------------------------------------------------
# 1. THE lamp: a clamp light on the ladder, aimed at the place he was working.
lamp = bpy.data.objects.new('work_lamp', bpy.data.lights.new('work_lamp', 'SPOT'))
kit.link(lamp)
lamp.data.energy = float(os.environ.get('LAMP_W', 42))
lamp.data.color = (1.0, 0.80, 0.58)
lamp.data.shadow_soft_size = 0.035
lamp.data.spot_size = math.radians(122)
lamp.data.spot_blend = 0.30
lamp.location = BULB
lamp.rotation_euler = (LAMP_AIM - BULB).to_track_quat('-Z', 'Y').to_euler()

# 2. the moon, through the window, onto the floor
moon = bpy.data.objects.new('moon', bpy.data.lights.new('moon', 'SUN'))
kit.link(moon)
moon.data.energy = float(os.environ.get('MOON', 3.3))
moon.data.color = (0.34, 0.54, 1.0)
moon.data.angle = math.radians(0.8)
moon.rotation_euler = Vector((0.60, -0.17, -0.78)).to_track_quat('-Z', 'Y').to_euler()

# 3. the hall light he switched on as he ran
hall = bpy.data.objects.new('hall_light', bpy.data.lights.new('hall_light', 'POINT'))
kit.link(hall)
hall.data.energy = float(os.environ.get('HALL_W', 40))
hall.data.color = (1.0, 0.62, 0.32)
hall.data.shadow_soft_size = 0.08
hall.location = (3.95, 4.72, 2.12)

# 4. night outside
world = bpy.data.worlds.new('night')
world.use_nodes = True
bg = world.node_tree.nodes['Background']
bg.inputs[0].default_value = (0.045, 0.10, 0.26, 1)
bg.inputs[1].default_value = float(os.environ.get('SKY', 0.28))
scn.world = world

# 5. dust: he sanded the filler an hour ago and it is still hanging in the air, so the light has a shape
HAZE = float(os.environ.get('HAZE', 0.022))
if HAZE > 0:
    # the box of air ends inside the walls, never on a surface (coplanar faces make rings)
    air = bx('air', -0.24, W + 0.05, -0.1, BACK + 0.06, -0.05, H + 0.05, None)
    am = bpy.data.materials.new('dusty_air')
    am.use_nodes = True
    ant = am.node_tree
    for n in list(ant.nodes):
        ant.nodes.remove(n)
    ao = ant.nodes.new('ShaderNodeOutputMaterial')
    sc = ant.nodes.new('ShaderNodeVolumeScatter')
    sc.inputs['Color'].default_value = (0.95, 0.93, 0.88, 1)
    sc.inputs['Density'].default_value = HAZE
    sc.inputs['Anisotropy'].default_value = 0.45
    ant.links.new(sc.outputs[0], ao.inputs['Volume'])
    air.data.materials.append(am)
    air.visible_shadow = False

# ---------------------------------------------------------------------------
# camera
# ---------------------------------------------------------------------------
cam = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
kit.link(cam)
cam.data.lens = 25
cam.data.sensor_width = 36
cam.location = CAM
yaw = math.radians(float(os.environ.get('YAW', 13.5)))
cam.rotation_euler = (R90, 0, -yaw)
cam.data.shift_y = float(os.environ.get('SHIFT', -0.15))
cam.data.clip_start = 0.05
cam.data.dof.use_dof = False
scn.camera = cam

# ---------------------------------------------------------------------------
# render
# ---------------------------------------------------------------------------
kit.setup_cycles(scn, samples=int(os.environ.get('ROOM_SAMPLES', 96 if PREVIEW else 2400)),
                 res=(1920, 1200), threads=8)
scn.render.resolution_percentage = int(os.environ.get('ROOM_SCALE', 40 if PREVIEW else 100))
scn.cycles.adaptive_threshold = 0.05 if PREVIEW else 0.005
scn.cycles.max_bounces = 10
scn.cycles.diffuse_bounces = 5
scn.cycles.glossy_bounces = 4
scn.cycles.transmission_bounces = 6
scn.cycles.transparent_max_bounces = 12
scn.cycles.sample_clamp_indirect = 8.0
scn.cycles.caustics_reflective = False
scn.cycles.caustics_refractive = False
scn.view_settings.view_transform = 'AgX'
try:
    scn.view_settings.look = 'AgX - Medium High Contrast'
except Exception as e:
    print('look not set', e)
scn.view_settings.exposure = float(os.environ.get('EXPOSURE', 1.3))

print('THINGS IN THE ROOM: %d' % len(THINGS))
for n_, why in THINGS:
    print('  - %-22s %s' % (n_, why))

out_png = os.environ.get('ROOM_OUT', '/tmp/room_preview.png') if PREVIEW else os.path.join(HERE, 'room.png')
if not PREVIEW:
    bpy.context.preferences.filepaths.save_version = 0      # no room.blend1
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'room.blend'))
print('BUILD_SECONDS %.1f' % (time.time() - T0))
scn.render.filepath = out_png
bpy.ops.render.render(write_still=True)
print('TOTAL_SECONDS %.1f' % (time.time() - T0))
