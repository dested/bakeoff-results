"""Turn the anatomy into one continuous quad mesh with creases and folds."""
import time

import numpy as np

import anatomy
import sdf
from noise import fbm


def build_body(detail=1.0, log=print):
    t = time.time()
    base = anatomy.body_prims()
    prims, feat = anatomy.carve(base)
    xs, ys, zs = anatomy.build_grid(detail)
    F = sdf.eval_grid(prims, xs, ys, zs, floor=0.0)
    V, Q = sdf.surface_nets(F, xs, ys, zs)
    for attempt in range(8):
        bad = pinched(V, Q)
        if not len(bad):
            break
        soften(F, (xs, ys, zs), V[bad], 1 + attempt // 3)
        V, Q = sdf.surface_nets(F, xs, ys, zs)
    log('pinch repair: %d passes, %d pinched vertices left' % (attempt, len(pinched(V, Q))))
    del F
    V, Q = largest_island(V, Q)
    adj = sdf.Adjacency(len(V), Q)
    # Taubin smoothing removes the grid stair-steps without shrinking
    for _ in range(4):
        V = adj.smooth(V, 1, 0.55)
        V = adj.smooth(V, 1, -0.57)
    V = sdf.project(prims, V, floor=0.0, iters=2)
    V = adj.smooth(V, 1, 0.35)
    V[:, 2] = np.maximum(V[:, 2], 0.0)
    N = sdf.vertex_normals(V, Q)
    disp = folds(V, N, feat)
    V = V + N * disp[:, None]
    V[:, 2] = np.maximum(V[:, 2], 0.0)
    log('body: %d verts %d quads in %.1fs' % (len(V), len(Q), time.time() - t))
    return V, Q, adj, base, feat


def pinched(V, Q):
    """Vertices on edges that do not have exactly two faces."""
    e = np.concatenate([Q[:, [0, 1]], Q[:, [1, 2]], Q[:, [2, 3]], Q[:, [3, 0]]])
    e = np.sort(e, axis=1)
    key, cnt = np.unique(e[:, 0] * len(V) + e[:, 1], return_counts=True)
    key = key[cnt != 2]
    return np.unique(np.concatenate([key // len(V), key % len(V)]))


def soften(F, axes, points, r):
    for p in points:
        i, j, k = (int(np.clip(np.searchsorted(a, c), r + 1, len(a) - r - 2)) for a, c in zip(axes, p))
        block = F[i - r - 1:i + r + 1, j - r - 1:j + r + 1, k - r - 1:k + r + 1]
        inner = block[1:-1, 1:-1, 1:-1]
        mean = 0
        for ax in range(3):
            for d in (0, 2):
                sl = [slice(1, -1)] * 3
                sl[ax] = slice(d, d + inner.shape[ax])
                mean = mean + block[tuple(sl)]
        inner[...] = (mean / 6 + inner) * 0.5 - 0.00015


def largest_island(V, Q):
    """Drop stray blobs so the skin is exactly one connected surface."""
    n = len(V)
    lab = np.arange(n)
    e = np.concatenate([Q[:, [0, 1]], Q[:, [1, 2]], Q[:, [2, 3]], Q[:, [3, 0]]])
    while True:
        m = lab.copy()
        np.minimum.at(m, e[:, 0], lab[e[:, 1]])
        np.minimum.at(m, e[:, 1], lab[e[:, 0]])
        m = m[m]
        if np.array_equal(m, lab):
            break
        lab = m
    roots, counts = np.unique(lab, return_counts=True)
    keep = lab == roots[np.argmax(counts)]
    remap = -np.ones(n, dtype=np.int64)
    remap[keep] = np.arange(keep.sum())
    Q = remap[Q]
    Q = Q[(Q >= 0).all(axis=1)]
    return V[keep], Q


def _ridges(s, sharp=3.0):
    """Periodic crease profile: flat skin with narrow grooves."""
    return -np.maximum(0.0, np.cos(2 * np.pi * s)) ** sharp


def _window(P, centre, radius):
    d = (P - np.asarray(centre)) / np.asarray(radius)
    r = np.sqrt((d * d).sum(axis=1))
    return np.clip(1.6 * (1.0 - r), 0.0, 1.0)


def folds(V, N, feat):
    """Skin wrinkles where skin really folds: neck, throat, joints, muzzle, eyes."""
    disp = np.zeros(len(V))
    x, z = V[:, 0], V[:, 2]
    n1 = fbm(V * 14.0, 3, seed=3)
    n2 = fbm(V * 37.0, 3, seed=11)
    # throat and neck rings
    w = _window(V, (0.39, 0, 0.42), (0.14, 0.20, 0.16))
    disp += 0.0048 * w * _ridges((x * 0.82 + z * 0.36 + 0.035 * n1) / 0.042, 4.0)
    # muzzle bridge rolls (the snout can be drawn back)
    w = _window(V, anatomy.H((0.725, 0, 0.51)), (0.075, 0.085, 0.060))
    disp += 0.0028 * w * _ridges((x * 0.89 - z * 0.45 + 0.012 * n1) / 0.0215, 3.0)
    for s, sd in ((1, 'L'), (-1, 'R')):
        e = feat.eye[sd]
        look = feat.eye_n[sd]
        d = V - e
        along = d @ look
        perp = np.linalg.norm(d - along[:, None] * look, axis=1)
        w = np.clip((0.060 - perp) / 0.022, 0, 1) * np.clip((perp - 0.027) / 0.008, 0, 1) * (np.abs(along) < 0.04)
        disp += 0.0021 * w * _ridges((perp + 0.004 * n2) / 0.0125, 3.0)
        # armpit, elbow, knee-fold and wrist creases
        for c, rad, a, sp, amp in (
                ((0.205, s * 0.145, 0.315), (0.075, 0.075, 0.065), (0.2, 0, 1.0), 0.022, 0.0028),
                ((0.265, s * 0.150, 0.108), (0.055, 0.055, 0.045), (0.3, 0, 1.0), 0.015, 0.0020),
                ((-0.345, s * 0.140, 0.162), (0.065, 0.060, 0.050), (-0.6, 0, 0.8), 0.016, 0.0020),
                ((-0.115, s * 0.135, 0.345), (0.080, 0.090, 0.080), (0.8, 0, 0.6), 0.027, 0.0032),
        ):
            a = np.array(a) / np.linalg.norm(a)
            w = _window(V, c, rad)
            disp += amp * w * _ridges((V @ a + 0.012 * n1) / sp, 3.0)
    # loose irregular hide over the whole animal
    hide = np.clip((z - 0.07) / 0.08, 0, 1)
    disp += hide * (0.0019 * n1 + 0.0007 * n2)
    return disp
