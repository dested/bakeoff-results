"""Signed distance primitives, smooth blending and a surface-nets mesher (numpy only)."""
import numpy as np


def _norm(v):
    v = np.asarray(v, dtype=np.float64)
    return v / np.linalg.norm(v)


def frame_from_axis(axis, hint=(0.0, 1.0, 0.0)):
    """3x3 rotation whose columns are (long axis, side, up) built around `axis`."""
    a = _norm(axis)
    h = np.asarray(hint, dtype=np.float64)
    s = h - a * np.dot(h, a)
    if np.linalg.norm(s) < 1e-6:
        s = np.array([1.0, 0.0, 0.0]) - a * a[0]
    s = _norm(s)
    u = np.cross(a, s)
    return np.stack([a, s, u], axis=1)


class Prim:
    """One shape in the blend.

    op   : 'add' (smooth union) or 'sub' (smooth subtraction)
    k    : blend radius in metres
    bones: str, {bone: w} or callable(points Nx3) -> {bone: array}
    """

    def __init__(self, name, lo, hi, op="add", k=0.03, bones=None):
        self.name = name
        self.lo = np.asarray(lo, dtype=np.float64)
        self.hi = np.asarray(hi, dtype=np.float64)
        self.op = op
        self.k = max(k, 1e-4)
        self.bones = bones

    def dist(self, x, y, z):
        raise NotImplementedError


class Ellipsoid(Prim):
    def __init__(self, name, c, r, rot=None, **kw):
        c = np.asarray(c, float)
        r = np.asarray(r, float)
        self.c, self.r = c, r
        self.rot = np.eye(3) if rot is None else np.asarray(rot, float)
        ext = np.sqrt(((self.rot * r[None, :]) ** 2).sum(axis=1))
        super().__init__(name, c - ext, c + ext, **kw)

    def dist(self, x, y, z):
        dx, dy, dz = x - self.c[0], y - self.c[1], z - self.c[2]
        R = self.rot
        r = self.r
        k0 = 0.0
        k1 = 0.0
        for i in range(3):
            q = R[0, i] * dx + R[1, i] * dy + R[2, i] * dz
            k0 = k0 + (q / r[i]) ** 2
            k1 = k1 + (q / (r[i] * r[i])) ** 2
        k0 = np.sqrt(k0)
        k1 = np.sqrt(k1)
        return np.where(k1 > 1e-9, k0 * (k0 - 1.0) / np.maximum(k1, 1e-9), -r.min())


class Cone(Prim):
    """Round cone from a (radius ra) to b (radius rb). `squash` narrows it in y."""

    def __init__(self, name, a, b, ra, rb, squash=1.0, **kw):
        a = np.asarray(a, float)
        b = np.asarray(b, float)
        self.a, self.b, self.ra, self.rb, self.squash = a, b, ra, rb, squash
        lo = np.minimum(a - ra, b - rb)
        hi = np.maximum(a + ra, b + rb)
        super().__init__(name, lo, hi, **kw)

    def dist(self, x, y, z):
        a, b, r1, r2, s = self.a, self.b, self.ra, self.rb, self.squash
        if s != 1.0:
            yc = a[1]
            y = yc + (y - yc) / s
        ba = b - a
        l2 = ba.dot(ba)
        rr = r1 - r2
        a2 = l2 - rr * rr
        il2 = 1.0 / l2
        px, py, pz = x - a[0], y - a[1], z - a[2]
        yy = px * ba[0] + py * ba[1] + pz * ba[2]
        zz = yy - l2
        x2 = (px * l2 - ba[0] * yy) ** 2 + (py * l2 - ba[1] * yy) ** 2 + (pz * l2 - ba[2] * yy) ** 2
        y2 = yy * yy * l2
        z2 = zz * zz * l2
        k = np.sign(rr) * rr * rr * x2
        d_b = np.sqrt(np.maximum(x2 + z2, 0)) * il2 - r2
        d_a = np.sqrt(np.maximum(x2 + y2, 0)) * il2 - r1
        d_m = (np.sqrt(np.maximum(x2 * a2 * il2, 0)) + yy * rr) * il2 - r1
        d = np.where(np.sign(zz) * a2 * z2 > k, d_b, np.where(np.sign(yy) * a2 * y2 < k, d_a, d_m))
        return d * min(s, 1.0) if s != 1.0 else d


class HalfSpace(Prim):
    """Keeps z >= z0 inside a box (used to flatten soles)."""

    def __init__(self, name, lo, hi, z0, **kw):
        super().__init__(name, lo, hi, **kw)
        self.z0 = z0


def _combine(F, d, prim):
    k = prim.k
    if prim.op == "add":
        h = np.clip(0.5 + 0.5 * (F - d) / k, 0.0, 1.0)
        return F * (1 - h) + d * h - k * h * (1 - h)
    h = np.clip(0.5 - 0.5 * (F + d) / k, 0.0, 1.0)
    return F * (1 - h) - d * h + k * h * (1 - h)


FAR = 0.4


def eval_grid(prims, xs, ys, zs, floor=None):
    F = np.full((len(xs), len(ys), len(zs)), FAR, dtype=np.float32)
    for p in prims:
        m = p.k + 0.03
        i0, i1 = np.searchsorted(xs, [p.lo[0] - m, p.hi[0] + m])
        j0, j1 = np.searchsorted(ys, [p.lo[1] - m, p.hi[1] + m])
        k0, k1 = np.searchsorted(zs, [p.lo[2] - m, p.hi[2] + m])
        if i1 <= i0 or j1 <= j0 or k1 <= k0:
            continue
        x = xs[i0:i1][:, None, None]
        y = ys[j0:j1][None, :, None]
        z = zs[k0:k1][None, None, :]
        d = p.dist(x, y, z)
        d = np.broadcast_to(d, (i1 - i0, j1 - j0, k1 - k0))
        sub = F[i0:i1, j0:j1, k0:k1]
        F[i0:i1, j0:j1, k0:k1] = _combine(sub, d, p)
    if floor is not None:
        F = np.maximum(F, (floor - zs)[None, None, :].astype(np.float32))
    return F


def eval_points(prims, P, floor=None):
    F = np.full(len(P), FAR)
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    for p in prims:
        m = p.k + 0.03
        sel = np.nonzero((x > p.lo[0] - m) & (x < p.hi[0] + m) & (y > p.lo[1] - m) & (y < p.hi[1] + m)
                         & (z > p.lo[2] - m) & (z < p.hi[2] + m))[0]
        if len(sel) == 0:
            continue
        d = p.dist(x[sel], y[sel], z[sel])
        F[sel] = _combine(F[sel], d, p)
    if floor is not None:
        F = np.maximum(F, floor - z)
    return F


def primitive_distances(prims, P, cap=0.2):
    """Distance from each point to each additive primitive -> (nprims, npoints)."""
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    D = np.full((len(prims), len(P)), cap, dtype=np.float32)
    for n, p in enumerate(prims):
        m = 0.09
        sel = np.nonzero((x > p.lo[0] - m) & (x < p.hi[0] + m) & (y > p.lo[1] - m) & (y < p.hi[1] + m)
                         & (z > p.lo[2] - m) & (z < p.hi[2] + m))[0]
        if len(sel):
            D[n, sel] = np.minimum(p.dist(x[sel], y[sel], z[sel]), cap)
    return D


def axis(lo, hi, base, fine=()):
    """Rectilinear sample positions: spacing `base`, finer inside the (a, b, h) intervals."""
    out = [lo]
    while out[-1] < hi:
        x = out[-1]
        h = base
        for a, b, hf in fine:
            if a <= x < b:
                h = min(h, hf)
        out.append(x + h)
    return np.array(out)


def surface_nets(F, xs, ys, zs):
    """Dual mesher. Returns (verts Nx3, quads Mx4) with outward winding."""
    nx, ny, nz = F.shape
    inside = F < 0
    cn = (nx - 1, ny - 1, nz - 1)
    ncell = cn[0] * cn[1] * cn[2]
    cells_all, pts_all = [], []
    quads = []
    axes = (xs, ys, zs)

    def lin(i, j, k):
        return (i * cn[1] + j) * cn[2] + k

    for ax in range(3):
        a = [slice(None)] * 3
        b = [slice(None)] * 3
        a[ax] = slice(0, -1)
        b[ax] = slice(1, None)
        idx = np.nonzero(inside[tuple(a)] != inside[tuple(b)])
        i, j, k = idx
        step = [0, 0, 0]
        step[ax] = 1
        f0 = F[i, j, k].astype(np.float64)
        f1 = F[i + step[0], j + step[1], k + step[2]].astype(np.float64)
        t = f0 / (f0 - f1)
        p = np.stack([axes[0][i], axes[1][j], axes[2][k]], axis=1)
        coord = axes[ax][idx[ax]] + t * (axes[ax][idx[ax] + 1] - axes[ax][idx[ax]])
        p[:, ax] = coord
        o1, o2 = (ax + 1) % 3, (ax + 2) % 3
        ok = (idx[o1] >= 1) & (idx[o1] <= (nx, ny, nz)[o1] - 2) & (idx[o2] >= 1) & (idx[o2] <= (nx, ny, nz)[o2] - 2)
        idx = [v[ok] for v in idx]
        p = p[ok]
        flip = ~inside[idx[0], idx[1], idx[2]]
        four = []
        for d1, d2 in ((-1, -1), (0, -1), (0, 0), (-1, 0)):
            c = [idx[0].copy(), idx[1].copy(), idx[2].copy()]
            c[o1] = c[o1] + d1
            c[o2] = c[o2] + d2
            L = lin(*c)
            four.append(L)
            cells_all.append(L)
            pts_all.append(p)
        q = np.stack(four, axis=1)
        q[flip] = q[flip][:, ::-1]
        quads.append(q)
    cells = np.concatenate(cells_all)
    pts = np.concatenate(pts_all)
    uniq, inv = np.unique(cells, return_inverse=True)
    cnt = np.bincount(inv, minlength=len(uniq))
    verts = np.stack([np.bincount(inv, weights=pts[:, c], minlength=len(uniq)) / cnt for c in range(3)], axis=1)
    quads = np.searchsorted(uniq, np.concatenate(quads))
    del ncell
    return verts, quads


class Adjacency:
    def __init__(self, nverts, quads):
        e = np.concatenate([quads[:, [0, 1]], quads[:, [1, 2]], quads[:, [2, 3]], quads[:, [3, 0]]])
        e = np.sort(e, axis=1)
        e = np.unique(e[:, 0] * nverts + e[:, 1])
        self.a = e // nverts
        self.b = e % nverts
        self.n = nverts
        self.deg = np.bincount(self.a, minlength=nverts) + np.bincount(self.b, minlength=nverts)
        self.deg = np.maximum(self.deg, 1)

    def mean(self, v):
        """Neighbour average of a (N,) or (N,C) array."""
        if v.ndim == 1:
            s = np.bincount(self.a, weights=v[self.b], minlength=self.n)
            s += np.bincount(self.b, weights=v[self.a], minlength=self.n)
            return s / self.deg
        return np.stack([self.mean(v[:, c]) for c in range(v.shape[1])], axis=1)

    def smooth(self, v, iters, amount=0.5):
        for _ in range(iters):
            m = self.mean(v)
            amt = amount if np.isscalar(amount) else (amount if v.ndim == 1 else amount[:, None])
            v = v + (m - v) * amt
        return v


def project(prims, V, floor=None, iters=2, h=0.0012, limit=0.004):
    """Newton steps back onto the isosurface."""
    for _ in range(iters):
        f = eval_points(prims, V, floor)
        g = np.zeros_like(V)
        for c in range(3):
            d = np.zeros(3)
            d[c] = h
            g[:, c] = (eval_points(prims, V + d, floor) - eval_points(prims, V - d, floor)) / (2 * h)
        g2 = np.maximum((g * g).sum(axis=1), 0.2)
        step = -g * (f / g2)[:, None]
        ln = np.linalg.norm(step, axis=1)
        step *= np.minimum(1.0, limit / np.maximum(ln, 1e-9))[:, None]
        V = V + step
    return V


def vertex_normals(V, quads):
    d1 = V[quads[:, 2]] - V[quads[:, 0]]
    d2 = V[quads[:, 3]] - V[quads[:, 1]]
    fn = np.cross(d1, d2)
    N = np.zeros_like(V)
    for c in range(4):
        for a in range(3):
            N[:, a] += np.bincount(quads[:, c], weights=fn[:, a], minlength=len(V))
    return N / np.maximum(np.linalg.norm(N, axis=1), 1e-12)[:, None]
