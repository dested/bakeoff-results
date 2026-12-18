"""Armature and skin weights. Weights come from which muscle mass each patch of skin grew from."""
import time
from concurrent.futures import ThreadPoolExecutor

import bpy
import numpy as np
from mathutils import Vector

import anatomy
import sdf
from anatomy import FRONT, H, HIND, SPINE, TAIL, V, mirror

SIDES = ((1, 'L'), (-1, 'R'))
FLANK_FRONT = V(0.100, 0.150, 0.325)  # where the upper arm presses into the belly wall
FLANK_HIND = V(-0.070, 0.150, 0.335)  # and where the thigh does


def bone_table(feat):
    b = []

    def add(name, head, tail, parent=None, deform=True):
        b.append((name, np.array(head, float), np.array(tail, float), parent, deform))

    add('root', (0, 0, 0), (0, 0, 0.12), None, False)
    add('hips', SPINE['hips'], SPINE['tailbase'], 'root')
    add('spine1', SPINE['hips'], SPINE['s1'], 'hips')
    add('spine2', SPINE['s1'], SPINE['s2'], 'spine1')
    add('chest', SPINE['s2'], SPINE['chest'], 'spine2')
    add('neck1', SPINE['chest'], SPINE['n1'], 'chest')
    add('neck2', SPINE['n1'], SPINE['n2'], 'neck1')
    add('head', SPINE['n2'], SPINE['headtip'], 'neck2')
    add('jaw', H((0.575, 0, 0.480)), H((0.748, 0, 0.390)), 'head')
    add('snout', H((0.745, 0, 0.462)), H((0.822, 0, 0.424)), 'head')
    for s, sd in SIDES:
        add('ear.' + sd, H(mirror(anatomy.EAR_BASE, s)), H(mirror(anatomy.EAR_TIP, s)), 'head')
        e, n = feat.eye[sd], feat.eye_n[sd]
        add('eye.' + sd, e, e + n * 0.045, 'head')
        add('lid_up.' + sd, e, e + n * 0.035, 'head')
        add('lid_lo.' + sd, e, e + n * 0.030, 'head')
    parent = 'hips'
    for i in range(5):
        add('tail%d' % (i + 1), TAIL[i], TAIL[i + 1], parent)
        parent = 'tail%d' % (i + 1)
    add('belly', (-0.03, 0, 0.43), (-0.03, 0, 0.22), 'spine2')
    add('ribs', (0.10, 0, 0.44), (0.10, 0, 0.58), 'spine2')
    add('dewlap', (0.385, 0, 0.445), (0.405, 0, 0.300), 'neck1')
    for s, sd in SIDES:
        add('flank_front.' + sd, (FLANK_FRONT[0], s * 0.05, FLANK_FRONT[2]), (FLANK_FRONT[0], s * 0.16, FLANK_FRONT[2]),
            'spine2')
        add('flank_hind.' + sd, (FLANK_HIND[0], s * 0.05, FLANK_HIND[2]), (FLANK_HIND[0], s * 0.16, FLANK_HIND[2]),
            'spine1')
    for s, sd in SIDES:
        F = {k: mirror(v, s) for k, v in FRONT.items()}
        add('scapula.' + sd, F['scap'], F['shoulder'], 'chest')
        add('upperarm.' + sd, F['shoulder'], F['elbow'], 'scapula.' + sd)
        add('forearm.' + sd, F['elbow'], F['wrist'], 'upperarm.' + sd)
        add('hand.' + sd, F['wrist'], F['toej'], 'forearm.' + sd)
        add('foot_front.' + sd, F['toej'], F['toe'], 'hand.' + sd)
        K = {k: mirror(v, s) for k, v in HIND.items()}
        add('thigh.' + sd, K['hip'], K['knee'], 'hips')
        add('shin.' + sd, K['knee'], K['hock'], 'thigh.' + sd)
        add('metatarsus.' + sd, K['hock'], K['toej'], 'shin.' + sd)
        add('foot_hind.' + sd, K['toej'], K['toe'], 'metatarsus.' + sd)
    return b


def _smooth01(x):
    x = np.clip(x, 0.0, 1.0)
    return x * x * (3 - 2 * x)


class Skin:
    def __init__(self, names):
        self.names = names
        self.id = {n: i for i, n in enumerate(names)}

    def move(self, W, mask, bone, only=None):
        """Blend weights towards `bone` by mask. `only` restricts which influences give way."""
        j = self.id[bone]
        if only is None:
            W *= (1 - mask)[:, None]
            W[:, j] += mask
        else:
            cols = [self.id[n] for n in only]
            take = W[:, cols] * mask[:, None]
            W[:, cols] -= take
            W[:, j] += take.sum(axis=1)


def compute_weights(V_, adj, prims, feat, names, log=print):
    t = time.time()
    sk = Skin(names)
    nv = len(V_)
    adds = [p for p in prims if p.op == 'add']
    D = sdf.primitive_distances(adds, V_)
    dmin = D.min(axis=0)
    W = np.zeros((nv, len(names)), np.float32)
    total = np.zeros(nv, np.float32)
    for i, p in enumerate(adds):
        w = np.exp(-(D[i] - dmin) / 0.013).astype(np.float32)
        sel = np.nonzero(w > 1e-4)[0]
        if len(sel) == 0:
            continue
        b = p.bones
        if isinstance(b, str):
            b = {b: 1.0}
        elif callable(b):
            b = b(V_[sel])
        for name, f in b.items():
            W[sel, sk.id[name]] += (w[sel] * f).astype(np.float32)
        total[sel] += w[sel]
    W /= np.maximum(total, 1e-9)[:, None]
    del D

    # padded neighbour table for fast diffusion of all bones at once
    a, b = adj.a, adj.b
    src = np.concatenate([a, b])
    dst = np.concatenate([b, a])
    order = np.argsort(src, kind='stable')
    src, dst = src[order], dst[order]
    start = np.searchsorted(src, np.arange(nv))
    deg = np.bincount(src, minlength=nv)
    K = int(deg.max())
    nbr = np.repeat(np.arange(nv)[:, None], K, axis=1)
    for k in range(K):
        sel = deg > k
        nbr[sel, k] = dst[start[sel] + k]
    used = np.nonzero(W.max(axis=0) > 0)[0]
    Wu = W[:, used].copy()

    # soft paws and head stay crisp, torso and haunches diffuse widely
    crisp_cols = [c for c, j in enumerate(used) if names[j].startswith(('foot', 'ear', 'hand', 'metatarsus'))]
    crisp = np.clip(Wu[:, crisp_cols].sum(axis=1), 0, 1)
    face = _smooth01((V_[:, 0] - 0.60) / 0.06)
    amount = (0.85 * (1 - 0.6 * crisp) * (1 - 0.6 * face)).astype(np.float32)[:, None]

    def diffuse(Wu, iters, amt):
        """Lazy neighbour averaging; columns are split over a few threads (numpy releases the GIL)."""
        def run(cols):
            A = np.ascontiguousarray(Wu[:, cols])
            buf = np.empty_like(A)
            acc = np.empty_like(A)
            for _ in range(iters):
                np.take(A, nbr[:, 0], axis=0, out=acc, mode='clip')
                for k in range(1, K):
                    np.take(A, nbr[:, k], axis=0, out=buf, mode='clip')
                    acc += buf
                acc /= K  # the table is padded with self
                acc -= A
                acc *= amt
                A += acc
            Wu[:, cols] = A

        with ThreadPoolExecutor(6) as pool:
            list(pool.map(run, [c for c in np.array_split(np.arange(Wu.shape[1]), 6) if len(c)]))
        return Wu

    Wu = diffuse(Wu, 70, amount)
    wide = _smooth01((V_[:, 2] - 0.22) / 0.14) * (1 - face) * _smooth01((V_[:, 2] - 0.0) / 0.1)
    Wu = diffuse(Wu, 110, (0.9 * wide).astype(np.float32)[:, None])
    blades = [c for c, j in enumerate(used) if names[j].startswith('scapula')]
    trunk = _smooth01((V_[:, 2] - 0.36) / 0.08) * (1 - face)
    soft = diffuse(Wu.copy(), 110, (0.9 * trunk).astype(np.float32)[:, None])
    mixer = (0.85 * trunk)[:, None]
    near = np.clip((soft[:, blades].sum(axis=1) + Wu[:, blades].sum(axis=1)) * 2.5, 0, 1)[:, None]
    Wu += (soft - Wu) * (mixer * near).astype(np.float32)
    W[:] = 0
    W[:, used] = Wu

    x, y, z = V_[:, 0], V_[:, 1], V_[:, 2]
    torso = ['hips', 'spine1', 'spine2', 'chest']
    # hanging belly, breathing ribs, swinging dewlap
    m = np.exp(-((x + 0.03) / 0.155) ** 2) * _smooth01((0.385 - z) / 0.14)
    sk.move(W, (0.85 * m).astype(np.float32), 'belly', only=torso)
    m = np.exp(-((x - 0.10) / 0.12) ** 2) * _smooth01((z - 0.24) / 0.10) * _smooth01((0.62 - z) / 0.10)
    sk.move(W, (0.75 * m).astype(np.float32), 'ribs', only=torso)
    m = np.exp(-((x - 0.40) / 0.090) ** 2 - (y / 0.085) ** 2) * _smooth01((0.44 - z) / 0.13) * _smooth01((z - 0.2) / 0.05)
    sk.move(W, (0.75 * m).astype(np.float32), 'dewlap', only=['chest', 'neck1', 'neck2'])
    # patches of flank that give way to a passing limb
    yielding = torso + ['belly', 'ribs']
    for s, sd in SIDES:
        for bone, centre, radius in (('flank_front.' + sd, FLANK_FRONT, (0.125, 0.085, 0.130)),
                                     ('flank_hind.' + sd, FLANK_HIND, (0.140, 0.095, 0.145))):
            q = (V_ - mirror(centre, s)) / np.array(radius)
            m = np.exp(-(q * q).sum(axis=1) ** 1.5) * _smooth01((y * s - 0.02) / 0.06)
            sk.move(W, m.astype(np.float32), bone, only=yielding)

    # jaw: split exactly at the lip line
    lip = feat.lip['L']
    lx = np.array([p[0] for p in lip])
    lz = np.array([p[2] for p in lip])
    o = np.argsort(lx)
    lip_z = np.interp(x, lx[o], lz[o])
    headish = W[:, [sk.id['head'], sk.id['jaw'], sk.id['snout']]].sum(axis=1)
    fore = _smooth01((x - (lx.min() - 0.035)) / 0.055)
    below = _smooth01((lip_z - z + 0.003) / 0.006)
    sk.move(W, (below * fore * (headish > 0.5)).astype(np.float32), 'jaw', only=['head', 'snout', 'neck2'])
    sk.move(W, ((1 - below) * fore * (headish > 0.5)).astype(np.float32), 'head', only=['jaw'])

    # soles are bone-rigid so that a planted paw cannot creep
    for s, sd in SIDES:
        for bone, j in (('foot_front.' + sd, mirror(FRONT['toej'], s)), ('foot_hind.' + sd, mirror(HIND['toej'], s))):
            r = np.hypot(x - (j[0] + 0.03), y - j[1])
            m = _smooth01((0.135 - r) / 0.02) * _smooth01((0.062 - z) / 0.026)
            sk.move(W, m.astype(np.float32), bone)

    # four influences per vertex (glTF). Subtracting the fifth weight keeps the limit continuous:
    # where one bone overtakes another both are zero, so neighbours never tear apart.
    top = np.argsort(W, axis=1)[:, -5:]
    vals = np.take_along_axis(W, top, axis=1)
    vals = np.maximum(vals - vals[:, :1], 0)[:, 1:]
    top = top[:, 1:]
    vals /= np.maximum(vals.sum(axis=1, keepdims=True), 1e-9)
    log('weights: %.1fs' % (time.time() - t))
    return top, vals


def make_armature(table, collection):
    arm = bpy.data.armatures.new('rootler_rig')
    ob = bpy.data.objects.new('rootler_rig', arm)
    collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT')
    for name, head, tail, parent, deform in table:
        eb = arm.edit_bones.new(name)
        eb.head = Vector(head)
        eb.tail = Vector(tail)
        eb.use_deform = deform
        if parent:
            eb.parent = arm.edit_bones[parent]
            eb.use_connect = False
    bpy.ops.object.mode_set(mode='OBJECT')
    ob.show_in_front = False
    return ob


def bind(obj, arm, names, top, vals):
    """Vertex groups from (indices, weights) plus an armature modifier."""
    used = np.unique(top[vals > 0])
    for j in used:
        g = obj.vertex_groups.new(name=names[j])
        vi, slot = np.nonzero((top == j) & (vals > 0))
        w = np.round(vals[vi, slot], 4)
        for val in np.unique(w):
            g.add(vi[w == val].tolist(), float(val), 'REPLACE')
    mod = obj.modifiers.new('rig', 'ARMATURE')
    mod.object = arm
    obj.parent = arm


def bind_rigid(obj, arm, bone):
    g = obj.vertex_groups.new(name=bone)
    g.add(list(range(len(obj.data.vertices))), 1.0, 'REPLACE')
    mod = obj.modifiers.new('rig', 'ARMATURE')
    mod.object = arm
    obj.parent = arm
