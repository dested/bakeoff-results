"""QA for creature.blend: foot slide while planted, and skin distortion over the walk.
Run: blender --background creature.blend --python check.py"""
import bpy, numpy as np
sc = bpy.context.scene
coll = bpy.data.collections["creature"]
arm = [o for o in coll.objects if o.type == "ARMATURE"][0]
body = [o for o in coll.objects if o.type == "MESH"][0]
feet = [b.name for b in arm.pose.bones if b.name.startswith("foot")]
print("collection objects:", [o.name for o in coll.objects], "feet:", feet)
frames = range(sc.frame_start, sc.frame_end + 1)
H = {f: [] for f in feet}; T = {f: [] for f in feet}; root = []
for fr in frames:
    sc.frame_set(fr)
    for f in feet:
        pb = arm.pose.bones[f]
        H[f].append(np.array(arm.matrix_world @ pb.head)); T[f].append(np.array(arm.matrix_world @ pb.tail))
    root.append(np.array(arm.matrix_world @ arm.pose.bones["root"].head))
root = np.array(root)
print("root travel: %.2f m over %d frames" % (root[-1, 0] - root[0, 0], len(frames)))
for f in feet:
    for nm, P in (("head", np.array(H[f])), ("tail", np.array(T[f]))):
        z = P[:, 2]; planted = z < z.min() + 0.004
        runs, cur = [], []
        for i, p in enumerate(planted):
            if p: cur.append(i)
            elif cur: runs.append(cur); cur = []
        if cur: runs.append(cur)
        slides = [np.ptp(P[r][:, :2], axis=0).max() for r in runs if len(r) > 1]
        print("%-8s %s: %2d plants, mean len %.1f fr, max slide %.5f m" % (f, nm, len(runs), np.mean([len(r) for r in runs]), max(slides)))
# skin distortion
me0 = body.data
rest = np.array([v.co for v in me0.vertices])
E = np.array([e.vertices[:] for e in me0.edges])
L0 = np.linalg.norm(rest[E[:, 0]] - rest[E[:, 1]], axis=1)
worst = []
for fr in list(frames)[::3]:
    sc.frame_set(fr)
    dg = bpy.context.evaluated_depsgraph_get()
    ev = body.evaluated_get(dg)
    m = ev.to_mesh()
    P = np.empty(len(m.vertices) * 3); m.vertices.foreach_get("co", P); P = P.reshape(-1, 3)
    ev.to_mesh_clear()
    L = np.linalg.norm(P[E[:, 0]] - P[E[:, 1]], axis=1)
    r = L / np.maximum(L0, 1e-9)
    worst.append((fr, r.min(), np.percentile(r, 0.1), np.percentile(r, 99.9), r.max()))
w = np.array(worst)
print("edge ratio over walk: min %.3f  p0.1 %.3f  p99.9 %.3f  max %.3f" % (w[:, 1].min(), w[:, 2].min(), w[:, 3].max(), w[:, 4].max()))
i = int(np.argmin(w[:, 1])); print("most compressed frame", int(w[i, 0]), "; most stretched frame", int(w[int(np.argmax(w[:, 4])), 0]))
