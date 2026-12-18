"""Measure the delivered files the way a sceptic would.

    blender --background creature.blend --python check.py

Reports foot slide while planted, loop closure, ground penetration, and the state of the skin
(stretch, collapse, self-intersection, volume) on the most extreme frames of the stride.
"""
import sys

sys.dont_write_bytecode = True

import bmesh  # noqa: E402
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

scene = bpy.context.scene
col = bpy.data.collections['creature']
arm = next(o for o in col.objects if o.type == 'ARMATURE')
skin = bpy.data.objects['rootler_skin']
for o in bpy.data.collections.get('fen', col).objects if 'fen' in bpy.data.collections else []:
    o.hide_viewport = True
if 'coat' in bpy.data.objects:
    bpy.data.objects['coat'].hide_viewport = True

n = len(skin.data.vertices)
faces = np.array([list(p.vertices) for p in skin.data.polygons])
rest = np.empty(n * 3)
skin.data.vertices.foreach_get('co', rest)
rest = rest.reshape(n, 3)
feet = [b.name for b in arm.data.bones if b.name.startswith('foot')]
gid = {g.index: g.name for g in skin.vertex_groups}
sole = {f: [] for f in feet}
for v in skin.data.vertices:
    if rest[v.index, 2] > 0.012:
        continue
    for g in v.groups:
        if gid[g.group] in sole and g.weight > 0.5:
            sole[gid[g.group]].append(v.index)


def evaluated():
    dg = bpy.context.evaluated_depsgraph_get()
    ev = skin.evaluated_get(dg)
    me = ev.to_mesh()
    co = np.empty(n * 3)
    me.vertices.foreach_get('co', co)
    ev.to_mesh_clear()
    return co.reshape(n, 3)


frames = range(scene.frame_start, scene.frame_end + 1)
heads = {f: [] for f in feet}
tails = {f: [] for f in feet}
soles = {f: [] for f in feet}
roots, lowest, spread = [], [], {}
for f in frames:
    scene.frame_set(f)
    for name in feet:
        pb = arm.pose.bones[name]
        heads[name].append(np.array(arm.matrix_world @ pb.head))
        tails[name].append(np.array(arm.matrix_world @ pb.tail))
    co = evaluated()
    for name in feet:
        soles[name].append(co[sole[name]])
    roots.append(np.array(arm.pose.bones['root'].head))
    lowest.append(co[:, 2].min())
    if f <= scene.frame_start + 32:
        spread[f] = co.copy()

print('frames %d..%d, root travels %.2f m' % (scene.frame_start, scene.frame_end,
                                             np.linalg.norm(roots[-1] - roots[0])))
print('lowest skin vertex over the whole walk: %.4f m' % min(lowest))
for name in feet:
    h, t = np.array(heads[name]), np.array(tails[name])
    planted = (np.abs(h[:, 2] - h[:, 2].min()) < 0.0008) & (np.abs(t[:, 2] - t[:, 2].min()) < 0.0008)
    worst_bone = worst_sole = total = 0.0
    steps = 0
    i = 0
    while i < len(planted):
        if not planted[i]:
            i += 1
            continue
        j = i
        while j + 1 < len(planted) and planted[j + 1]:
            j += 1
        if j - i > 3:
            steps += 1
            d = np.linalg.norm(h[i:j + 1, :2] - h[i, :2], axis=1).max()
            worst_bone = max(worst_bone, d)
            total += d
            s = np.array(soles[name][i:j + 1])
            worst_sole = max(worst_sole, np.linalg.norm(s - s[0], axis=2).max())
        i = j + 1
    print('%-13s %2d steps, planted %4.1f%%, bone slide worst %.6f m, sole vertex creep worst %.6f m (%d verts)'
          % (name, steps, 100 * planted.mean(), worst_bone, worst_sole, len(sole[name])))

# loop: one stride later every vertex must be the same, carried forward
T = int(scene.get('stride_frames', 30))
a, b = spread[scene.frame_start], None
scene.frame_set(scene.frame_start + T)
b = evaluated()
shift = (b - a).mean(axis=0)
print('loop: stride %.4f m forward, worst mismatch after removing it %.6f m'
      % (shift[0], np.linalg.norm(b - a - shift, axis=1).max()))


# skin health on the frames where each joint is most bent
def angle(x, y):
    bx, by = arm.pose.bones[x], arm.pose.bones[y]
    u, v = bx.vector.normalized(), by.vector.normalized()
    return np.degrees(np.arccos(np.clip(u.dot(v), -1, 1)))


joints = [(a_ + s, b_ + s) for s in ('.L', '.R') for a_, b_ in
          (('upperarm', 'forearm'), ('forearm', 'hand'), ('thigh', 'shin'), ('shin', 'metatarsus'),
           ('scapula', 'upperarm'))]
series = {j: [] for j in joints}
for f in range(scene.frame_start, scene.frame_start + T):
    scene.frame_set(f)
    for j in joints:
        series[j].append(angle(*j))
extreme = set()
for j, s in series.items():
    extreme.add(scene.frame_start + int(np.argmin(s)))
    extreme.add(scene.frame_start + int(np.argmax(s)))
extreme = sorted(extreme)
print('joint ranges (deg):', ', '.join('%s %.0f..%.0f' % (j[0], min(series[j]), max(series[j]))
                                       for j in joints if j[0].endswith('.L')))


def volume(co):
    t = np.concatenate([co[faces[:, [0, 1, 2]]], co[faces[:, [0, 2, 3]]]])
    return np.einsum('ij,ij->i', t[:, 0], np.cross(t[:, 1], t[:, 2])).sum() / 6


edges = np.array([e.vertices[:] for e in skin.data.edges])
len0 = np.linalg.norm(rest[edges[:, 0]] - rest[edges[:, 1]], axis=1)


# fold-overs: neighbouring faces that lay flat at rest and are creased back on each other when posed
_edge = {}
for fi, f in enumerate(faces):
    for k in range(4):
        a_, b_ = f[k], f[(k + 1) % 4]
        _edge.setdefault((min(a_, b_), max(a_, b_)), []).append(fi)
pairs_adj = np.array([v for v in _edge.values() if len(v) == 2])


def dihedral(co):
    nrm = np.cross(co[faces[:, 2]] - co[faces[:, 0]], co[faces[:, 3]] - co[faces[:, 1]])
    nrm /= np.maximum(np.linalg.norm(nrm, axis=1), 1e-12)[:, None]
    return np.einsum('ij,ij->i', nrm[pairs_adj[:, 0]], nrm[pairs_adj[:, 1]])


flat_at_rest = dihedral(rest) > 0.5


def self_hits(co):
    tree = BVHTree.FromPolygons(co.tolist(), faces.tolist())
    pairs = tree.overlap(tree)
    if not pairs:
        return 0, co[:0]
    p = np.array(pairs)
    p = p[p[:, 0] < p[:, 1]]
    fa, fb = faces[p[:, 0]], faces[p[:, 1]]
    share = (fa[:, :, None] == fb[:, None, :]).any(axis=(1, 2))
    p = p[~share]
    # ignore contacts between faces that are neighbours at rest (creases, lips)
    ca, cb = rest[faces[p[:, 0]]].mean(axis=1), rest[faces[p[:, 1]]].mean(axis=1)
    p = p[np.linalg.norm(ca - cb, axis=1) > 0.015]
    return len(p), co[faces[p[:, 0]]].mean(axis=1) if len(p) else co[:0]


open_meshes = {}
for o in col.objects:
    if o.type == 'MESH' and o is not skin:
        b_ = bmesh.new()
        b_.from_mesh(o.data)
        bad = sum(not e.is_manifold for e in b_.edges)
        b_.free()
        if bad:
            open_meshes[o.name] = bad
print('accessory meshes with open or non-manifold edges:', open_meshes or 'none')
bm = bmesh.new()
bm.from_mesh(skin.data)
print('skin: %d verts, %d faces, non-manifold edges %d, boundary edges %d'
      % (n, len(faces), sum(not e.is_manifold for e in bm.edges), sum(e.is_boundary for e in bm.edges)))
bm.free()
v0 = volume(rest)
h0, _ = self_hits(rest)
print('rest: volume %.4f m3, self-intersecting face pairs %d' % (v0, h0))
for f in extreme:
    scene.frame_set(f)
    co = evaluated()
    ratio = np.linalg.norm(co[edges[:, 0]] - co[edges[:, 1]], axis=1) / np.maximum(len0, 1e-6)
    hits, where = self_hits(co)
    fwd = np.array(arm.pose.bones['root'].head)
    msg = 'frame %3d: volume %+.1f%%, edges stretched >1.6x %.3f%%, squashed <0.5x %.3f%%, self-hit pairs %d' % (
        f, 100 * (volume(co) / v0 - 1), 100 * (ratio > 1.6).mean(), 100 * (ratio < 0.5).mean(), hits)
    msg += ', folded-back edges %d' % int(((dihedral(co) < -0.5) & flat_at_rest).sum())
    if hits:
        w = where - fwd
        cells = np.round(w / 0.1).astype(int)
        u, c = np.unique(cells, axis=0, return_counts=True)
        top = np.argsort(-c)[:3]
        msg += '  mostly near ' + ' '.join('(%.1f,%.1f,%.1f)x%d' % (*(u[i] * 0.1), c[i]) for i in top)
    print(msg)
