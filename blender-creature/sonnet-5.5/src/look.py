"""Colour and roughness, painted from anatomy and noise onto vertices; the shaders that read them."""
import bpy
import numpy as np

import anatomy
from anatomy import H, V as vec, mirror
from noise import fbm


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def mix(C, colour, m):
    m = np.clip(m, 0, 1)[:, None]
    return C * (1 - m) + np.asarray(colour)[None, :] * m


DORSAL = (0.052, 0.030, 0.014)
FLANK = (0.215, 0.105, 0.034)
BELLY = (0.60, 0.44, 0.23)
STRIPE = (0.038, 0.021, 0.010)
SOCK = (0.030, 0.019, 0.013)
SKIN = (0.066, 0.045, 0.038)
NOSE = (0.165, 0.075, 0.062)
LIPS = (0.17, 0.082, 0.066)
PALE = (0.66, 0.52, 0.31)
MASK = (0.028, 0.017, 0.010)


def bone_amount(c, *prefixes):
    ids = [i for i, n in enumerate(c.names) if n.startswith(prefixes)]
    return (c.vals * np.isin(c.top, ids)).sum(axis=1)


def seg_dist(P, a, b):
    ab = b - a
    t = np.clip((P - a) @ ab / ab.dot(ab), 0, 1)
    return np.linalg.norm(P - a - t[:, None] * ab, axis=1), t


def paint(c, P, N):
    """-> (colour Nx3, roughness N, fur length N) for rest-pose skin points."""
    feat = c.feat
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    n1 = fbm(P * 9.0, 4, seed=21)
    n2 = fbm(P * 26.0, 3, seed=5)
    n3 = fbm(P * 75.0, 2, seed=8)
    legs = bone_amount(c, 'forearm', 'hand', 'foot', 'shin', 'metatarsus')
    tail = bone_amount(c, 'tail')
    ears = bone_amount(c, 'ear')

    # countershading along the trunk
    height = z + 0.07 * N[:, 2] - 0.035 * np.clip((x - 0.45) / 0.2, 0, 1)
    height = height + 0.022 * n1 + 0.008 * n2
    C = np.tile(np.asarray(FLANK), (len(P), 1))
    C = mix(C, BELLY, 1 - smooth(0.300, 0.415, height))
    C = mix(C, DORSAL, smooth(0.545, 0.665, height + 0.02 * n1))
    C = mix(C, DORSAL, np.exp(-(y / 0.035) ** 2) * smooth(0.1, 0.7, N[:, 2]) * 0.85)
    C *= (1.0 + 0.22 * n2 + 0.10 * n3)[:, None]

    # reed-shadow stripes: broken, forked, upright bars down the flanks
    warp = 0.60 * fbm(P * np.array([6.0, 6.0, 4.0]), 3, seed=40) + 0.22 * fbm(P * 17.0, 2, seed=41)
    phase = x / 0.092 + 0.55 * np.sin(z * 9.0) * 0.4 + warp
    bar = smooth(0.30, 0.75, np.cos(2 * np.pi * phase))
    broken = smooth(-0.45, 0.05, fbm(P * np.array([13.0, 13.0, 7.0]), 3, seed=44) + 0.12)
    where = smooth(0.305, 0.40, z + 0.03 * n1) * (1 - smooth(0.50, 0.57, x)) * (1 - 0.9 * legs)
    C = mix(C, STRIPE, bar * broken * where * 0.92 * (1 - tail))
    # ringed tail
    C = mix(C, STRIPE, smooth(0.0, 0.6, np.cos(2 * np.pi * (x / 0.098 + 0.25 * n1))) * tail * smooth(-0.42, -0.50, x))
    C = mix(C, DORSAL, smooth(-0.76, -0.85, x))

    # dark stockings, broken into bands where they meet the body
    sock = 1 - smooth(0.135, 0.320, z + 0.03 * n2 + 0.022 * n1)
    band = smooth(0.2, 0.7, np.cos(2 * np.pi * (z / 0.043 + 0.35 * n1))) * (1 - smooth(0.27, 0.36, z))
    C = mix(C, STRIPE, band * legs * 0.85)
    C = mix(C, SOCK, sock * smooth(0.15, 0.55, legs + (z < 0.12)))
    # pale inner legs
    inner = smooth(0.15, 0.75, -N[:, 1] * np.sign(y)) * smooth(0.17, 0.25, z) * (1 - smooth(0.34, 0.42, z))
    C = mix(C, BELLY, inner * (bone_amount(c, 'upperarm', 'forearm', 'thigh', 'shin') > 0.4) * 0.75)

    rough = np.full(len(P), 0.62) + 0.06 * n2
    fur = np.full(len(P), 0.016)
    fur += 0.006 * smooth(0.46, 0.56, z) * (x < 0.45)
    fur *= 1 - 0.32 * legs
    fur *= 1 - 0.5 * smooth(0.50, 0.62, x)

    # ---- face
    head = bone_amount(c, 'head', 'jaw', 'snout', 'eye', 'lid')
    face = smooth(0.3, 0.7, head)
    for s, sd in ((1, 'L'), (-1, 'R')):
        side = smooth(-0.005, 0.015, y * s)
        e = feat.eye[sd]
        ear = H(mirror(anatomy.EAR_BASE, s))
        nose = H(vec(0.80, 0.040 * s, 0.452))
        d1, _ = seg_dist(P, nose, e)
        d2, _ = seg_dist(P, e, ear)
        stripe = np.maximum(1 - smooth(0.016, 0.030, d1 + 0.006 * n2), 1 - smooth(0.022, 0.040, d2 + 0.006 * n2))
        # pale brow line above the mask, pale cheek below it
        d3, _ = seg_dist(P, H(vec(0.755, 0.030 * s, 0.515)), e + vec(0, 0, 0.038))
        d4, _ = seg_dist(P, e + vec(0, 0, 0.038), ear + vec(0.02, 0, 0.025))
        brow = 1 - smooth(0.010, 0.026, np.minimum(d3, d4) + 0.005 * n2)
        d5, _ = seg_dist(P, H(vec(0.72, 0.058 * s, 0.452)), H(vec(0.55, 0.095 * s, 0.505)))
        cheek = 1 - smooth(0.022, 0.050, d5 + 0.008 * n1)
        C = mix(C, PALE, cheek * side * face * 0.92)
        C = mix(C, PALE, brow * side * face * 0.95)
        C = mix(C, MASK, stripe * side * face * 0.95)
        de = np.linalg.norm(P - e, axis=1)
        ring = smooth(0.027, 0.032, de) * (1 - smooth(0.033, 0.042, de + 0.003 * n3))
        C = mix(C, PALE, ring * face * 0.85)
        C = mix(C, MASK, 1 - smooth(0.0265, 0.031, de))
        fur *= 1 - 0.85 * (1 - smooth(0.030, 0.052, de))
    # chin and throat
    C = mix(C, BELLY, face * smooth(0.02, -0.5, N[:, 2]) * smooth(0.53, 0.62, x) * 0.85)
    # bare rooting disc, nostrils, lips
    tip = H(vec(0.80, 0, 0.435))
    disc = 1 - smooth(0.050, 0.068, np.linalg.norm((P - tip) * vec(1.25, 1.0, 1.0), axis=1) + 0.004 * n2)
    C = mix(C, NOSE, disc)
    C *= (1 - 0.35 * disc * smooth(0.0, 0.5, fbm(P * 190.0, 2, seed=91)))[:, None]
    rough = rough * (1 - disc) + 0.36 * disc
    fur *= 1 - disc
    fur *= 1 - 0.7 * smooth(0.70, 0.77, x)
    for s, sd in ((1, 'L'), (-1, 'R')):
        dn = np.linalg.norm(P - feat.nostril[sd], axis=1)
        C = mix(C, MASK, (1 - smooth(0.009, 0.015, dn)) * 0.9)
        lip = feat.lip[sd]
        dl = np.min([seg_dist(P, lip[i], lip[i + 1])[0] for i in range(len(lip) - 1)], axis=0)
        lm = (1 - smooth(0.006, 0.012, dl)) * (x > 0.62)
        C = mix(C, LIPS, lm)
        rough = rough * (1 - lm) + 0.34 * lm
        fur *= 1 - lm
        # inside of the ears
        a, b = H(mirror(anatomy.EAR_BASE, s)), H(mirror(anatomy.EAR_TIP, s))
        rot = anatomy.frame_from_axis(b - a, hint=(1.0, 0.35 * s, 0.0))
        cup = a + (b - a) * 0.60 + rot[:, 1] * 0.012
        q = (P - cup) @ rot / vec(0.046, 0.022, 0.028)
        inside = (1 - smooth(0.85, 1.25, np.linalg.norm(q, axis=1))) * smooth(0.0, 0.5, N @ rot[:, 1])
        C = mix(C, (0.33, 0.14, 0.10), inside * ears)
        fur *= 1 - 0.9 * inside * ears
    C = mix(C, MASK, ears * smooth(0.40, 0.85, ((P[:, 2] - H(vec(0.55, 0, 0.62))[2]) / 0.06) + 0.1 * n2) * 0.9)

    # paws: bare, leathery, damp
    paw = bone_amount(c, 'foot') * (1 - smooth(0.055, 0.095, z + 0.012 * n2))
    C = mix(C, SKIN, paw)
    C *= (1 + 0.35 * paw * n3)[:, None]
    fur *= 1 - smooth(0.065, 0.115, 0.165 - z) * (legs > 0.3)
    fur *= 1 - paw
    # peat mud splashed up the legs and belly
    mud = smooth(0.15, 0.55, fbm(P * 34.0, 3, seed=60) + 0.55 - smooth(0.03, 0.20, z) * 1.1)
    C = mix(C, (0.045, 0.030, 0.019), mud * (1 - smooth(0.17, 0.27, z)) * 0.75)
    rough = rough * (1 - 0.4 * mud * (z < 0.16)) + 0.45 * 0.4 * mud * (z < 0.16)
    rough = rough * (1 - paw) + 0.68 * paw
    return np.clip(C, 0, 1), np.clip(rough, 0.08, 1), np.clip(fur, 0, 0.1)


# ---------------------------------------------------------------- mesh attributes
def set_point_attr(me, name, data, kind):
    att = me.attributes.get(name) or me.attributes.new(name, kind, 'POINT')
    field = {'FLOAT_COLOR': 'color', 'FLOAT': 'value', 'FLOAT_VECTOR': 'vector'}[kind]
    att.data.foreach_set(field, np.ascontiguousarray(data, dtype=np.float32).ravel())


def dress(ob, colour, rough):
    """Attach colour (rgb), roughness and rest position to a mesh object."""
    me = ob.data
    n = len(me.vertices)
    co = np.empty(n * 3, np.float32)
    me.vertices.foreach_get('co', co)
    colour = np.broadcast_to(np.asarray(colour, float), (n, 3))
    rgba = np.ones((n, 4))
    rgba[:, :3] = colour
    set_point_attr(me, 'col', rgba, 'FLOAT_COLOR')
    set_point_attr(me, 'rough', np.broadcast_to(rough, (n,)), 'FLOAT')
    set_point_attr(me, 'rest', co.reshape(n, 3), 'FLOAT_VECTOR')
    me.color_attributes.active_color_name = 'col'
    me.color_attributes.render_color_index = me.color_attributes.find('col')


def _nodes(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    return m, nt, nt.nodes['Principled BSDF']


def _attr(nt, name):
    a = nt.nodes.new('ShaderNodeAttribute')
    a.attribute_name = name
    return a


def _math(nt, op, a, b=None):
    n = nt.nodes.new('ShaderNodeMath')
    n.operation = op
    for i, v in enumerate((a, b)):
        if v is None:
            continue
        if isinstance(v, (int, float)):
            n.inputs[i].default_value = v
        else:
            nt.links.new(v, n.inputs[i])
    return n.outputs[0]


def _noise(nt, vector, scale, detail=2.0):
    n = nt.nodes.new('ShaderNodeTexNoise')
    n.inputs['Scale'].default_value = scale
    n.inputs['Detail'].default_value = detail
    nt.links.new(vector, n.inputs['Vector'])
    return n.outputs['Fac']


def skin_material():
    """Hide: painted colour mottled by noise, leathery pores and creases in the bump."""
    m, nt, bsdf = _nodes('rootler_hide')
    col, rough, rest = _attr(nt, 'col'), _attr(nt, 'rough'), _attr(nt, 'rest')
    v = rest.outputs['Vector']
    grain = _noise(nt, v, 240.0, 3.0)
    mottle = _noise(nt, v, 55.0, 2.0)
    k = _math(nt, 'ADD', _math(nt, 'MULTIPLY', mottle, 0.7), _math(nt, 'MULTIPLY', grain, 0.5))
    k = _math(nt, 'ADD', k, 0.40)
    mul = nt.nodes.new('ShaderNodeVectorMath')
    mul.operation = 'SCALE'
    nt.links.new(col.outputs['Color'], mul.inputs[0])
    nt.links.new(k, mul.inputs['Scale'])
    nt.links.new(mul.outputs[0], bsdf.inputs['Base Color'])
    r = _math(nt, 'ADD', rough.outputs['Fac'], _math(nt, 'MULTIPLY', _math(nt, 'SUBTRACT', mottle, 0.5), 0.35))
    nt.links.new(r, bsdf.inputs['Roughness'])
    cells = nt.nodes.new('ShaderNodeTexVoronoi')
    cells.feature = 'DISTANCE_TO_EDGE'
    cells.inputs['Scale'].default_value = 175.0
    nt.links.new(v, cells.inputs['Vector'])
    crease = _math(nt, 'MINIMUM', _math(nt, 'MULTIPLY', cells.outputs['Distance'], 5.0), 1.0)
    height = _math(nt, 'ADD', _math(nt, 'MULTIPLY', crease, 0.55), _math(nt, 'MULTIPLY', grain, 0.9))
    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.55
    bump.inputs['Distance'].default_value = 0.0019
    nt.links.new(height, bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return m


def plain_material(name, roughness, coat=0.0):
    """Colour straight from the vertex attribute with a fixed roughness."""
    m, nt, bsdf = _nodes(name)
    col = _attr(nt, 'col')
    nt.links.new(col.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = roughness
    if coat:
        bsdf.inputs['Coat Weight'].default_value = coat
        bsdf.inputs['Coat Roughness'].default_value = 0.02
    return m


def export_material(name, roughness):
    """What goes into the GLB: the same painted colour, one roughness, nothing procedural."""
    m, nt, bsdf = _nodes(name)
    a = nt.nodes.new('ShaderNodeVertexColor')
    a.layer_name = 'col'
    nt.links.new(a.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = roughness
    return m
