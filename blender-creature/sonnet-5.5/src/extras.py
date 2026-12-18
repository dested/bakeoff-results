"""Eyes and lids, claws, tusks, whiskers (skinned meshes) and the coat (hair curves on the skin)."""
import bpy
import numpy as np

import anatomy
import look
import sdf
from anatomy import FRONT, H, HIND, V, mirror
from noise import fbm


def _unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def _tube(path, radii, sides=8, verts=None, faces=None):
    """Tapered closed tube along a polyline, appended to verts/faces."""
    verts = [] if verts is None else verts
    faces = [] if faces is None else faces
    base = len(verts)
    n = len(path)
    prev = None
    for i in range(n):
        d = _unit(path[min(i + 1, n - 1)] - path[max(i - 1, 0)])
        ref = prev if prev is not None else (V(0, 0, 1) if abs(d[2]) < 0.9 else V(0, 1, 0))
        a = _unit(ref - d * ref.dot(d))
        b = np.cross(d, a)
        prev = a
        for k in range(sides):
            t = 2 * np.pi * k / sides
            verts.append(path[i] + radii[i] * (np.cos(t) * a + np.sin(t) * b))
    for i in range(n - 1):
        for k in range(sides):
            p = base + i * sides + k
            q = base + i * sides + (k + 1) % sides
            faces.append((p, q, q + sides, p + sides))
    faces.append(tuple(base + k for k in range(sides))[::-1])
    faces.append(tuple(base + (n - 1) * sides + k for k in range(sides)))
    return verts, faces


def _bezier(p, n):
    t = np.linspace(0, 1, n)[:, None]
    p = [np.asarray(q, float) for q in p]
    while len(p) > 1:
        p = [p[i] * (1 - t) + p[i + 1] * t for i in range(len(p) - 1)]
    return p[0]


def _finish(c, name, verts, faces, colour, material, bone=None, weights=None):
    import bmesh
    import creature
    import rig
    ob = creature.mesh_object(name, verts, faces, c.collection)
    bm = bmesh.new()  # consistent outward winding on every accessory
    bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.shade_smooth()
    look.dress(ob, colour, material.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value)
    ob.data.materials.append(material)
    if bone:
        rig.bind_rigid(ob, c.arm, bone)
    else:
        for bname, ids in weights.items():
            ob.vertex_groups.new(name=bname).add(ids, 1.0, 'REPLACE')
        mod = ob.modifiers.new('rig', 'ARMATURE')
        mod.object = c.arm
        ob.parent = c.arm
    return ob


# ---------------------------------------------------------------- eyes
def eye_frame(look_dir):
    f = _unit(look_dir)
    u = _unit(V(0, 0, 1) - f * f[2])
    s = np.cross(u, f)
    return f, u, s


def eyes(c, materials):
    r = anatomy.EYE_R
    for sd in ('L', 'R'):
        e, n = c.feat.eye[sd], c.feat.eye_n[sd]
        f, u, s = eye_frame(n)
        rings, segs = 40, 48

        def paint(th, ph, k):
            # wide horizontal pupil inside an amber iris
            pup = np.hypot(np.sin(th) * np.cos(ph) / 1.35, np.sin(th) * np.sin(ph) / 0.85)
            if th < 1.2 and pup < 0.30:
                return (0.004, 0.003, 0.002)
            if th < 0.66:
                streak = 0.75 + 0.5 * np.random.RandomState(k).rand()
                glow = np.clip(1.25 - th / 0.66 * 0.7, 0, 1)
                return (0.55 * streak * glow + 0.04, 0.27 * streak * glow + 0.015, 0.035 * glow)
            return (0.020, 0.010, 0.004) if th < 0.80 else (0.075, 0.040, 0.025)

        verts, faces, cols = [e + r * 1.05 * f], [], [(0.004, 0.003, 0.002)]
        for i in range(1, rings):
            th = np.pi * (i / rings) ** 1.35  # denser toward the pupil
            for k in range(segs):
                ph = 2 * np.pi * k / segs
                d = np.cos(th) * f + np.sin(th) * (np.cos(ph) * s + np.sin(ph) * u)
                verts.append(e + r * (1.0 + 0.05 * max(0.0, 1 - (th / 0.65) ** 2)) * d)
                cols.append(paint(th, ph, k))
        verts.append(e - r * f)
        cols.append((0.075, 0.040, 0.025))
        last = len(verts) - 1
        for k in range(segs):
            k1 = (k + 1) % segs
            faces.append((0, 1 + k, 1 + k1))
            faces.append((last, 1 + (rings - 2) * segs + k1, 1 + (rings - 2) * segs + k))
            for i in range(rings - 2):
                a, b = 1 + i * segs + k, 1 + i * segs + k1
                faces.append((a, a + segs, b + segs, b))
        _finish(c, 'eye_' + sd, verts, faces, np.array(cols), materials['eye'], bone='eye.' + sd)


def lids(c, materials, skin_colour_at):
    """Two shells per eye that rest half open and can close over it."""
    r = anatomy.EYE_R
    for sd in ('L', 'R'):
        e, n = c.feat.eye[sd], c.feat.eye_n[sd]
        f, u, s = eye_frame(n)
        for bone, edge, far, bend, thick in (('lid_up.' + sd, 0.40, 1.90, 0.30, 0.0030),
                                             ('lid_lo.' + sd, -0.66, -1.75, -0.20, 0.0022)):
            na, nb = 10, 28
            verts, faces = [], []
            for layer, rad in enumerate((r * 1.13 + thick, r * 1.075)):
                for i in range(na + 1):
                    for j in range(nb + 1):
                        beta = -1.42 + 2.84 * j / nb
                        a0 = edge - bend * (beta / 1.42) ** 2
                        al = a0 + (far - a0) * (i / na) ** 1.5
                        fat = thick * 0.6 * np.exp(-(i / 1.3) ** 2) if layer == 0 else 0.0
                        d = np.cos(beta) * (np.cos(al) * f + np.sin(al) * u) + np.sin(beta) * s
                        verts.append(e + (rad + fat) * d)
            stride = nb + 1
            off = (na + 1) * stride
            flip = far < edge
            for layer in (0, 1):
                for i in range(na):
                    for j in range(nb):
                        a = layer * off + i * stride + j
                        q = (a, a + 1, a + stride + 1, a + stride)
                        if flip != bool(layer):
                            q = q[::-1]
                        faces.append(q)
            rim = ([j for j in range(stride)] + [i * stride + nb for i in range(1, na + 1)]
                   + [na * stride + j for j in range(nb - 1, -1, -1)] + [i * stride for i in range(na - 1, 0, -1)])
            for a, b in zip(rim, rim[1:] + rim[:1]):  # close the shell all the way round
                q = (a, off + a, off + b, b)
                faces.append(q[::-1] if flip else q)
            verts = np.array(verts)
            cols = skin_colour_at(verts)
            margin = (np.arange(len(verts)) % off) < stride * 2
            cols[margin] = cols[margin] * 0.35
            _finish(c, bone.replace('.', '_'), verts, faces, cols, materials['lid'], bone=bone)


# ---------------------------------------------------------------- keratin
def claws(c, materials):
    for s, sd in ((1, 'L'), (-1, 'R')):
        for prefix, toej, scale in (('foot_front.', FRONT['toej'], 1.0), ('foot_hind.', HIND['toej'], 0.92)):
            j = mirror(toej, s)
            verts, faces = [], []
            for root, tip, rad in anatomy.toe_points(j, s, scale):
                d = _unit((tip - root) * V(1, 1, 0))
                base = tip + d * rad * 0.45 + V(0, 0, rad * 0.22)
                end = base + d * 0.026 * scale
                end[2] = 0.0035
                mid = base + d * 0.019 * scale + V(0, 0, 0.004)
                path = _bezier([base, mid, end], 8)
                radii = np.linspace(1.0, 0.12, 8) ** 0.8 * 0.0082 * scale
                _tube(path, radii, 10, verts, faces)
            verts = np.array(verts)
            t = np.clip((verts[:, 2] - 0.004) / 0.02, 0, 1)[:, None]
            cols = np.array((0.19, 0.13, 0.07)) * (1 - t) + np.array((0.045, 0.030, 0.020)) * t
            _finish(c, 'claws_' + prefix.replace('.', '_') + sd, verts, faces, cols, materials['horn'],
                    bone=prefix + sd)


def tusks(c, materials):
    adds = [p for p in c.prims if p.op == 'add']
    for s, sd in ((1, 'L'), (-1, 'R')):
        ctrl = [H(mirror(V(*p), s)) for p in ((0.722, 0.026, 0.404), (0.748, 0.060, 0.400),
                                               (0.768, 0.072, 0.436), (0.748, 0.068, 0.484))]
        path = _bezier(ctrl, 14)
        rad = 0.0112 * (1 - np.linspace(0, 1, 14) ** 1.7) + 0.0009
        f = sdf.eval_points(adds, path)
        for i in range(3, 14):  # keep the exposed part clear of the lip
            guard = 0
            while f[i] < rad[i] * 0.55 and guard < 30:
                path[i, 1] += 0.0015 * s
                f[i] = sdf.eval_points(adds, path[i:i + 1])[0]
                guard += 1
        verts, faces = _tube(path, rad, 10)
        verts = np.array(verts)
        t = np.clip((verts[:, 2] - path[0, 2]) / 0.055, 0, 1)[:, None]
        cols = np.array((0.30, 0.17, 0.07)) * (1 - t) + np.array((0.78, 0.70, 0.52)) * t
        _finish(c, 'tusk_' + sd, verts, faces, cols, materials['ivory'], bone='jaw')


def whiskers(c, materials):
    adds = [p for p in c.prims if p.op == 'add']
    rng = np.random.RandomState(7)
    verts, faces = [], []
    groups = {'snout': [], 'head': [], 'jaw': []}

    def strand(root, direction, length, droop, bone, r0=0.0008):
        d = _unit(direction)
        path = _bezier([root - d * 0.003, root + d * length * 0.6, root + d * length * 0.85 + V(-0.6, 0, -1) * droop], 7)
        first = len(verts)
        _tube(path, np.linspace(r0, 0.00012, 7), 3, verts, faces)
        groups[bone].extend(range(first, len(verts)))

    for s in (1, -1):
        for i in range(22):
            u, w = rng.rand(), rng.rand()
            guess = H(mirror(V(0.748 + 0.052 * u, 0.050, 0.405 + 0.045 * w), s))
            out = anatomy.HD((0.45 + 0.6 * u, s * 0.9, -0.55))
            root = anatomy.snap(adds, guess, out)
            strand(root, out + V(0.05, 0, -0.30) + rng.randn(3) * 0.16, 0.025 + 0.038 * rng.rand(),
                   0.012 + 0.018 * rng.rand(), 'snout', 0.00072)
        for i in range(9):  # chin bristles
            guess = H(mirror(V(0.690 + 0.055 * rng.rand(), 0.016 + 0.014 * rng.rand(), 0.385), s))
            out = anatomy.HD((0.2, s * 0.35, -1.0))
            root = anatomy.snap(adds, guess, out)
            strand(root, out + rng.randn(3) * 0.15, 0.02 + 0.025 * rng.rand(), 0.008, 'jaw', 0.0006)
        for i in range(5):  # feelers over the eyes
            e = c.feat.eye['L' if s > 0 else 'R']
            guess = e + V(0.014 - 0.009 * i, 0.0, 0.040)
            out = V(0.3, 0.6 * s, 0.75)
            root = anatomy.snap(adds, guess, out)
            strand(root, out + V(-0.45, 0, 0) + rng.randn(3) * 0.12, 0.022 + 0.015 * rng.rand(), 0.009, 'head', 0.00048)
    _finish(c, 'whiskers', verts, faces, (0.55, 0.46, 0.32), materials['whisker'], weights=groups)


# ---------------------------------------------------------------- coat
def face_uv(me):
    """Non-overlapping UVs: one tiny square per quad (hair roots only need uniqueness)."""
    nf = len(me.polygons)
    side = int(np.ceil(np.sqrt(nf)))
    f = np.arange(nf)
    base = np.stack([f % side, f // side], axis=1) / side
    corner = np.array([[0.1, 0.1], [0.9, 0.1], [0.9, 0.9], [0.1, 0.9]]) / side
    uv = (base[:, None, :] + corner[None, :, :]).astype(np.float32)
    layer = me.uv_layers.new(name='UVMap')
    layer.uv.foreach_set('vector', uv.ravel())
    return uv


def coat(c, material, colour, fur, N, count=170000, seed=2):
    rng = np.random.RandomState(seed)
    ob = c.body
    me = ob.data
    uv = face_uv(me)
    V_, Q = c.V, c.Q
    # sample roots over triangles, weighted by area and by where the hair is long enough
    tris = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]])
    corner = np.concatenate([np.tile([0, 1, 2], (len(Q), 1)), np.tile([0, 2, 3], (len(Q), 1))])
    face = np.concatenate([np.arange(len(Q))] * 2)
    a, b, d = V_[tris[:, 0]], V_[tris[:, 1]], V_[tris[:, 2]]
    area = np.linalg.norm(np.cross(b - a, d - a), axis=1)
    fl = fur[tris].mean(axis=1)
    w = area * np.clip((fl - 0.002) / 0.008, 0, 1) * (0.6 + 1.1 * np.clip((0.02 - fl) / 0.012, 0, 1))
    pick = rng.choice(len(tris), count, p=w / w.sum())
    r1 = np.sqrt(rng.rand(count))
    r2 = rng.rand(count)
    bary = np.stack([1 - r1, r1 * (1 - r2), r1 * r2], axis=1)
    t = tris[pick]
    interp = lambda A: (A[t] * bary.reshape((count, 3) + (1,) * (A.ndim - 1))).sum(axis=1)
    root = interp(V_)
    nrm = _unit(interp(N))
    col = interp(colour)
    length = interp(fur)
    ruv = (uv[face[pick][:, None], corner[pick]] * bary[:, :, None]).sum(axis=1)

    x, y, z = root[:, 0], root[:, 1], root[:, 2]
    top = np.clip(nrm[:, 2] * 1.6 - 0.5, 0, 1)
    crest = np.exp(-(y / 0.030) ** 2) * top * look.smooth(-0.14, 0.12, x) * (1 - look.smooth(0.545, 0.60, x))
    crest = np.maximum(crest, 0.35 * np.exp(-(y / 0.022) ** 2) * top * look.smooth(-0.45, -0.25, x) * (x < 0.1))
    tuft = look.smooth(-0.76, -0.84, x)
    ruff = np.exp(-((x - 0.545) / 0.045) ** 2 - ((z - 0.45) / 0.055) ** 2)
    length = length * (1 + 2.6 * crest + 2.8 * tuft + 1.0 * ruff)
    length *= 0.75 + 0.5 * rng.rand(count)

    flow = np.tile(V(-1.0, 0, -0.42), (count, 1))
    flow += np.stack([fbm(root * 11.0, 2, 70), fbm(root * 11.0, 2, 71), fbm(root * 11.0, 2, 72)], axis=1) * 0.55
    down = look.smooth(0.20, 0.34, 0.34 - z + 0.14)[:, None] * (np.abs(y) > 0.085)[:, None]
    flow = flow * (1 - down) + V(-0.35, 0, -1.0) * down
    flow = flow * (1 - crest[:, None] * 0.6) + V(-0.55, 0, 0.35) * crest[:, None] * 0.6
    tang = _unit(flow - nrm * (flow * nrm).sum(axis=1)[:, None])
    lift = np.radians(20 + 42 * crest + 10 * ruff + 12 * tuft) + rng.randn(count) * 0.10
    d0 = _unit(tang * np.cos(lift)[:, None] + nrm * np.sin(lift)[:, None])
    d1 = _unit(d0 * 0.75 + tang * 0.45 + V(0, 0, -0.22) * (1 - crest[:, None]))
    mid = root + d0 * (length * 0.55)[:, None]
    tip = mid + d1 * (length * 0.45)[:, None]
    # oily wader's coat: strands stick together in locks
    cell = np.floor(root / 0.0135).astype(np.int64) + 1000
    key = (cell[:, 0] * 4000 + cell[:, 1]) * 4000 + cell[:, 2]
    uniq, inv = np.unique(key, return_inverse=True)
    cnt = np.bincount(inv)
    for arr, amount in ((tip, 0.55), (mid, 0.20)):
        centre = np.stack([np.bincount(inv, weights=arr[:, i]) / cnt for i in range(3)], axis=1)
        arr += (centre[inv] - arr) * amount
    lock = rng.rand(len(uniq))[inv]
    col = col * (0.78 + 0.42 * lock + 0.20 * rng.rand(count))[:, None] + 0.004
    col = look.mix(col, (0.30, 0.20, 0.10), crest * (lock > 0.82) * 0.5)

    pts = np.stack([root - nrm * 0.0008, mid, tip], axis=1).astype(np.float32)
    curves = bpy.data.hair_curves.new('coat')
    curves.add_curves([3] * count)
    curves.attributes['position'].data.foreach_set('vector', pts.ravel())
    radius = curves.attributes.get('radius') or curves.attributes.new('radius', 'FLOAT', 'POINT')
    rr = np.empty((count, 3), np.float32)
    rr[:] = (0.00065, 0.00045, 0.00007)
    radius.data.foreach_set('value', rr.ravel())
    rgba = np.ones((count, 4), np.float32)
    rgba[:, :3] = np.clip(col, 0, 1)
    curves.attributes.new('col', 'FLOAT_COLOR', 'CURVE').data.foreach_set('color', rgba.ravel())
    curves.attributes.new('surface_uv_coordinate', 'FLOAT2', 'CURVE').data.foreach_set('vector',
                                                                                     ruv.astype(np.float32).ravel())
    curves.surface = ob
    curves.surface_uv_map = 'UVMap'
    curves.materials.append(material)

    hair = bpy.data.objects.new('coat', curves)
    c.collection.objects.link(hair)
    hair.parent = c.arm
    ob.add_rest_position_attribute = True
    tree = bpy.data.node_groups.new('follow_skin', 'GeometryNodeTree')
    tree.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
    tree.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    gi = tree.nodes.new('NodeGroupInput')
    go = tree.nodes.new('NodeGroupOutput')
    deform = tree.nodes.new('GeometryNodeDeformCurvesOnSurface')
    tree.links.new(gi.outputs[0], deform.inputs['Curves'])
    tree.links.new(deform.outputs['Curves'], go.inputs[0])
    mod = hair.modifiers.new('follow_skin', 'NODES')
    mod.node_group = tree
    return hair


def hair_material():
    m, nt, bsdf = look._nodes('rootler_coat')
    col = look._attr(nt, 'col')
    nt.links.new(col.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.42
    bsdf.inputs['Specular IOR Level'].default_value = 0.3
    return m
