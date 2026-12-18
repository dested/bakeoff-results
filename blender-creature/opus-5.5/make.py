"""
make.py -- builds the bankdelver (Orycteronyx riparius), an invented riverbank-digging
mammal about the size of a large dog: its body, skeleton, skin weights, walk cycle,
procedural materials, and all deliverables.

Run:  blender --background --factory-startup --python make.py -- [options]
  --out DIR        where to write creature.blend / .glb / still.png / walk.mp4 (default: this folder)
  --preview        quick low-res checks only (writes PNGs to /tmp/cr)
  --no-video       skip walk.mp4
  --samples N      Cycles samples for the video
"""
import bpy, bmesh, math, os, sys, time, subprocess, shutil
import numpy as np
from mathutils import Vector, Matrix, Quaternion, Euler

T0 = time.time()
def log(*a):
    print("[%6.1fs]" % (time.time() - T0), *a, flush=True)

ARGV = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
def arg(name, default=None, cast=str):
    if name in ARGV:
        i = ARGV.index(name)
        if i + 1 < len(ARGV) and not ARGV[i + 1].startswith("--"):
            return cast(ARGV[i + 1])
        return True
    return default

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.abspath(arg("--out", HERE))
PREVIEW = bool(arg("--preview", False))
TMP = "/tmp/cr"
os.makedirs(TMP, exist_ok=True)

FPS = 30
CYCLE = 30            # frames per stride cycle (1.0 s); 300 frames = exactly 10 cycles
FRAME_START, FRAME_END = 1, 300

# =====================================================================================
#  Signed distance field toolkit (numpy, vectorised).  Units: metres, Z up, +X forward,
#  +Y = the animal's left.
# =====================================================================================
def V3(*a):
    return np.array(a, dtype=np.float64)

def _len(v):
    return np.sqrt(np.einsum("...i,...i->...", v, v))

def frame_from(xdir, up=(0, 0, 1)):
    """Orthonormal frame (rows: x, y, z) with x along xdir and z as close to `up` as possible."""
    x = np.asarray(xdir, float); x = x / np.linalg.norm(x)
    u = np.asarray(up, float)
    z = u - x * np.dot(u, x)
    if np.linalg.norm(z) < 1e-6:
        z = np.array([0, 1.0, 0]) - x * x[1]
    z /= np.linalg.norm(z)
    y = np.cross(z, x)
    return np.stack([x, y, z])

def smin(a, b, k):
    if k <= 0:
        return np.minimum(a, b)
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0.0, 1.0)
    return b * (1 - h) + a * h - k * h * (1 - h)

def smax(a, b, k):
    return -smin(-a, -b, k)

class Prim:
    """One CSG element. kind: ellipsoid | cone (round cone between 2 points) | box."""
    def __init__(self, kind, op="add", k=0.02, part=None, mat=None, **p):
        self.kind, self.op, self.k, self.part, self.p, self.mat = kind, op, k, part, p, mat
        if kind == "ellipsoid":
            c = np.asarray(p["c"], float); r = np.asarray(p["r"], float)
            R = frame_from(p.get("dir", (1, 0, 0)), p.get("up", (0, 0, 1)))
            self.c, self.r, self.R = c, r, R
            ext = np.abs(R.T) @ r
            self.lo, self.hi = c - ext, c + ext
        elif kind == "cone":
            a = np.asarray(p["a"], float); b = np.asarray(p["b"], float)
            ra, rb = float(p["ra"]), float(p["rb"])
            self.a, self.b, self.ra, self.rb = a, b, ra, rb
            # optional cross-section squash: scale along local axes (side, up) relative to segment
            self.sq = p.get("sq", None)
            if self.sq is not None:
                self.R = frame_from(b - a, p.get("up", (0, 0, 1)))
            m = max(ra, rb) * (max(self.sq) if self.sq is not None else 1.0)
            self.lo = np.minimum(a, b) - m
            self.hi = np.maximum(a, b) + m
        else:
            raise ValueError(kind)

    def dist(self, P):
        if self.kind == "ellipsoid":
            q = (P - self.c) @ self.R.T
            k0 = _len(q / self.r)
            k1 = _len(q / (self.r * self.r))
            return k0 * (k0 - 1.0) / np.maximum(k1, 1e-9)
        # round cone (Inigo Quilez), optionally with squashed cross-section
        a, b = self.a, self.b
        if self.sq is not None:
            s = np.array([1.0, self.sq[0], self.sq[1]])
            q = (P - a) @ self.R.T / s
            bl = np.array([np.linalg.norm(b - a), 0, 0])
            pa, ba = q, bl
            scale = min(self.sq)
        else:
            pa, ba = P - a, b - a
            scale = 1.0
        r1, r2 = self.ra, self.rb
        l2 = float(np.dot(ba, ba)); rr = r1 - r2; a2 = l2 - rr * rr; il2 = 1.0 / l2
        y = pa @ ba
        z = y - l2
        x2v = pa * l2 - y[:, None] * ba[None, :]
        x2 = np.einsum("ij,ij->i", x2v, x2v)
        y2 = y * y * l2
        z2 = z * z * l2
        kk = np.sign(rr) * rr * rr * x2
        d3 = (np.sqrt(np.maximum(x2 * a2 * il2, 0)) + y * rr) * il2 - r1
        d1 = np.sqrt(x2 + z2) * il2 - r2
        d2 = np.sqrt(x2 + y2) * il2 - r1
        d = np.where(np.sign(z) * a2 * z2 > kk, d1, np.where(np.sign(y) * a2 * y2 < kk, d2, d3))
        return d * scale

    def mirrored(self):
        p = dict(self.p)
        def m(v):
            v = list(v); v[1] = -v[1]; return tuple(v)
        for key in ("c", "a", "b", "dir", "up"):
            if key in p:
                p[key] = m(p[key])
        part = None
        if self.part is not None:
            part = [(mirror_name(n), w) for n, w in self.part] if isinstance(self.part, list) else mirror_name(self.part)
        return Prim(self.kind, self.op, self.k, part, self.mat, **p)

def mirror_name(n):
    if n.endswith("_l"): return n[:-2] + "_r"
    if n.endswith(".L"): return n[:-2] + ".R"
    return n

class Field:
    def __init__(self):
        self.prims = []
    def add(self, prim, mirror=False):
        self.prims.append(prim)
        if mirror:
            self.prims.append(prim.mirrored())
        return prim

    def eval(self, P, band=0.03):
        """Evaluate the ordered CSG list at points P (N,3)."""
        d = np.full(len(P), 1.0)
        for pr in self.prims:
            m = pr.k + band + 0.005
            sel = np.all((P >= pr.lo - m) & (P <= pr.hi + m), axis=1)
            if not sel.any():
                continue
            idx = np.nonzero(sel)[0]
            di = pr.dist(P[idx])
            if pr.op == "add":
                d[idx] = smin(d[idx], di, pr.k)
            elif pr.op == "sub":
                d[idx] = smax(d[idx], -di, pr.k)
            elif pr.op == "inter":
                d[idx] = smax(d[idx], di, pr.k)
        return d

    def bounds(self):
        lo = np.min([p.lo for p in self.prims if p.op == "add"], axis=0)
        hi = np.max([p.hi for p in self.prims if p.op == "add"], axis=0)
        return lo, hi

# -------------------------------------------------------------------------------------
#  Surface nets mesher (quad mesh from a sampled SDF) with narrow-band sampling.
# -------------------------------------------------------------------------------------
def sample_grid(field, h, pad=0.03):
    lo, hi = field.bounds()
    lo = lo - pad; hi = hi + pad
    n = np.ceil((hi - lo) / h).astype(int) + 1
    B = 6                                  # fine cells per coarse block
    nb = np.ceil((n - 1) / B).astype(int)
    n = nb * B + 1
    H = h * B
    log("grid", n, "cells", int(np.prod(n)), "h", h)
    # coarse samples at block corners
    cg = np.stack(np.meshgrid(*[lo[i] + H * np.arange(nb[i] + 1) for i in range(3)], indexing="ij"), -1).reshape(-1, 3)
    cd = field.eval(cg, band=H * 2).reshape(nb + 1)
    # block is active if any corner is within reach of the surface
    thr = H * 0.9
    near = np.abs(cd) < thr
    act = np.zeros(nb, bool)
    sgn = np.zeros(nb, int)
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                c = cd[dx:dx + nb[0], dy:dy + nb[1], dz:dz + nb[2]]
                act |= np.abs(c) < thr
                sgn += (c < 0).astype(int)
    act |= (sgn > 0) & (sgn < 8)
    F = np.empty(n, np.float32)
    # fill inactive blocks with the sign of their corners (value magnitude irrelevant)
    inside_blk = sgn >= 4
    Fb = np.where(inside_blk, -H, H).astype(np.float32)
    F[:-1, :-1, :-1] = np.repeat(np.repeat(np.repeat(Fb, B, 0), B, 1), B, 2)
    F[-1, :, :] = H; F[:, -1, :] = H; F[:, :, -1] = H
    ab = np.argwhere(act)
    log("active blocks", len(ab), "of", int(np.prod(nb)))
    off = np.stack(np.meshgrid(*[np.arange(B + 1)] * 3, indexing="ij"), -1).reshape(-1, 3)
    chunk = 4000
    for s in range(0, len(ab), chunk):
        bl = ab[s:s + chunk]
        ijk = (bl[:, None, :] * B + off[None, :, :]).reshape(-1, 3)
        P = lo + ijk * h
        d = field.eval(P, band=h * 3).astype(np.float32)
        F[ijk[:, 0], ijk[:, 1], ijk[:, 2]] = d
    return F, lo

def surface_nets(F, lo, h):
    nx, ny, nz = F.shape
    ins = F < 0
    S = np.zeros((nx - 1, ny - 1, nz - 1, 3), np.float32)
    C = np.zeros((nx - 1, ny - 1, nz - 1), np.uint8)
    # x edges
    for axis in range(3):
        sl0 = [slice(None)] * 3; sl1 = [slice(None)] * 3
        sl0[axis] = slice(0, -1); sl1[axis] = slice(1, None)
        E = ins[tuple(sl0)] != ins[tuple(sl1)]
        F0 = F[tuple(sl0)]; F1 = F[tuple(sl1)]
        with np.errstate(divide="ignore", invalid="ignore"):
            t = np.where(E, F0 / (F0 - F1), 0).astype(np.float32)
        others = [a for a in range(3) if a != axis]
        for d1 in (0, 1):
            for d2 in (0, 1):
                sl = [slice(None)] * 3
                sl[axis] = slice(None)
                sl[others[0]] = slice(d1, d1 + (F.shape[others[0]] - 1))
                sl[others[1]] = slice(d2, d2 + (F.shape[others[1]] - 1))
                e = E[tuple(sl)]
                C += e
                S[..., axis] += np.where(e, t[tuple(sl)], 0)
                if d1: S[..., others[0]] += e
                if d2: S[..., others[1]] += e
    act = C > 0
    idx = np.full(C.shape, -1, np.int64)
    cells = np.argwhere(act)
    idx[act] = np.arange(len(cells))
    verts = lo + h * (cells + S[act] / C[act][:, None])
    quads = []
    for axis in range(3):
        o1, o2 = [(1, 2), (2, 0), (0, 1)][axis]
        sl0 = [slice(None)] * 3; sl1 = [slice(None)] * 3
        sl0[axis] = slice(0, -1); sl1[axis] = slice(1, None)
        E = ins[tuple(sl0)] != ins[tuple(sl1)]
        inner = ins[tuple(sl0)]
        e = np.argwhere(E)
        ok = (e[:, o1] >= 1) & (e[:, o1] <= F.shape[o1] - 2) & (e[:, o2] >= 1) & (e[:, o2] <= F.shape[o2] - 2)
        e = e[ok]
        flip = ~inner[e[:, 0], e[:, 1], e[:, 2]]
        def cell(d1, d2):
            c = e.copy()
            c[:, o1] -= d1; c[:, o2] -= d2
            return idx[c[:, 0], c[:, 1], c[:, 2]]
        q = np.stack([cell(1, 1), cell(0, 1), cell(0, 0), cell(1, 0)], 1)
        q[flip] = q[flip][:, ::-1]
        quads.append(q)
    quads = np.concatenate(quads)
    return verts, quads

def project_to_surface(field, V, h, iters=3):
    e = h * 0.25
    for _ in range(iters):
        d = field.eval(V, band=h * 2)
        g = np.stack([(field.eval(V + np.array(o) * e, band=h * 2) - field.eval(V - np.array(o) * e, band=h * 2)) / (2 * e)
                      for o in np.eye(3)], 1)
        gn = np.maximum((g * g).sum(1), 1e-6)
        step = (d / gn)[:, None] * g
        # don't move more than half a cell per iteration
        sl = _len(step)
        step *= np.minimum(1.0, (0.5 * h) / np.maximum(sl, 1e-9))[:, None]
        V = V - step
    return V

def relax(V, quads, field, h, iters=2, lam=0.5):
    nV = len(V)
    a = np.concatenate([quads[:, 0], quads[:, 1], quads[:, 2], quads[:, 3]])
    b = np.concatenate([quads[:, 1], quads[:, 2], quads[:, 3], quads[:, 0]])
    for _ in range(iters):
        acc = np.zeros_like(V); cnt = np.zeros(nV)
        np.add.at(acc, a, V[b]); np.add.at(cnt, a, 1)
        np.add.at(acc, b, V[a]); np.add.at(cnt, b, 1)
        avg = acc / np.maximum(cnt, 1)[:, None]
        V = V + lam * (avg - V)
        V = project_to_surface(field, V, h, iters=2)
    return V

# =====================================================================================
#  The animal.  Skeleton first (rest pose, standing), then the flesh hung on it.
# =====================================================================================
#  bone name : (head, tail, parent, deform)
SKEL = {}
def bone(name, head, tail, parent=None, deform=True):
    SKEL[name] = (V3(*head), V3(*tail), parent, deform)

def build_skeleton_table():
    SKEL.clear()
    bone("root", (0, 0, 0), (0, 0, 0.25), None, False)
    bone("hips", (-0.30, 0, 0.555), (-0.46, 0, 0.535), "root")
    bone("spine1", (-0.30, 0, 0.555), (-0.08, 0, 0.58), "hips")
    bone("spine2", (-0.08, 0, 0.58), (0.14, 0, 0.60), "spine1")
    bone("chest", (0.14, 0, 0.60), (0.38, 0, 0.595), "spine2")
    bone("belly", (-0.02, 0, 0.46), (-0.02, 0, 0.30), "spine1")
    bone("neck1", (0.36, 0, 0.525), (0.52, 0, 0.525), "chest")
    bone("neck2", (0.52, 0, 0.525), (0.66, 0, 0.51), "neck1")
    bone("head", (0.66, 0, 0.51), (0.985, 0, 0.36), "neck2")
    bone("jaw", (0.715, 0, 0.445), (0.95, 0, 0.335), "head")
    bone("nose", (0.95, 0, 0.375), (1.005, 0, 0.35), "head")
    bone("tail1", (-0.46, 0, 0.535), (-0.58, 0, 0.50), "hips")
    bone("tail2", (-0.58, 0, 0.50), (-0.69, 0, 0.452), "tail1")
    bone("tail3", (-0.69, 0, 0.452), (-0.79, 0, 0.395), "tail2")
    bone("tail4", (-0.79, 0, 0.395), (-0.88, 0, 0.33), "tail3")
    bone("tail5", (-0.88, 0, 0.33), (-0.96, 0, 0.265), "tail4")
    bone("tail6", (-0.96, 0, 0.265), (-1.03, 0, 0.21), "tail5")
    for s, sy in (("l", 1), ("r", -1)):
        def m(p):
            return (p[0], p[1] * sy, p[2])
        bone("ear_" + s, m((0.695, 0.065, 0.575)), m((0.685, 0.105, 0.625)), "head")
        # foreleg: shoulder blade, humerus, forearm, metacarpus, forefoot (toes)
        bone("scapula_" + s, m((0.265, 0.10, 0.635)), m((0.41, 0.14, 0.40)), "chest")
        bone("upperarm_" + s, m((0.41, 0.14, 0.40)), m((0.31, 0.15, 0.26)), "scapula_" + s)
        bone("forearm_" + s, m((0.31, 0.15, 0.26)), m((0.34, 0.155, 0.085)), "upperarm_" + s)
        bone("hand_" + s, m((0.34, 0.155, 0.085)), m((0.37, 0.16, 0.032)), "forearm_" + s)
        bone("foot_f" + s, m((0.37, 0.16, 0.032)), m((0.505, 0.165, 0.012)), "hand_" + s)
        # hindleg: femur, tibia, metatarsus, hindfoot (toes)
        bone("thigh_" + s, m((-0.39, 0.105, 0.47)), m((-0.29, 0.125, 0.305)), "hips")
        bone("shin_" + s, m((-0.29, 0.125, 0.305)), m((-0.42, 0.125, 0.14)), "thigh_" + s)
        bone("ankle_" + s, m((-0.42, 0.125, 0.14)), m((-0.38, 0.13, 0.032)), "shin_" + s)
        bone("foot_h" + s, m((-0.38, 0.13, 0.032)), m((-0.265, 0.135, 0.012)), "ankle_" + s)

build_skeleton_table()
def J(name, end="head"):
    h, t = SKEL[name][0], SKEL[name][1]
    return h if end == "head" else t
def lerp(a, b, t):
    return a + (b - a) * t

# parts used for skin weights: a part is a set of bones; flesh primitives name the part
CHAINS = {
    "trunk": ["hips", "spine1", "spine2", "chest"],
    "neck": ["chest", "neck1", "neck2", "head"],
    "tail": ["hips", "tail1", "tail2", "tail3", "tail4", "tail5", "tail6"],
    "fore_l": ["scapula_l", "upperarm_l", "forearm_l", "hand_l", "foot_fl"],
    "fore_r": ["scapula_r", "upperarm_r", "forearm_r", "hand_r", "foot_fr"],
    "hind_l": ["hips", "thigh_l", "shin_l", "ankle_l", "foot_hl"],
    "hind_r": ["hips", "thigh_r", "shin_r", "ankle_r", "foot_hr"],
}
for s in "lr":
    CHAINS["hindlow_" + s] = ["thigh_" + s, "shin_" + s, "ankle_" + s, "foot_h" + s]
    CHAINS["forelow_" + s] = ["upperarm_" + s, "forearm_" + s, "hand_" + s, "foot_f" + s]

EYE_R = 0.0165
def eye_center(side=1):
    return V3(0.772, 0.071 * side, 0.508)
def eye_dir(side=1):
    d = V3(0.42, 1.0 * side, 0.12)
    return d / np.linalg.norm(d)

def build_field():
    F = Field()
    E = lambda **p: Prim("ellipsoid", **p)
    C = lambda **p: Prim("cone", **p)
    # ---------------- trunk ----------------
    F.add(E(c=(0.16, 0, 0.45), r=(0.30, 0.165, 0.175), dir=(1, 0, 0.04), k=0.0, part="trunk"))       # ribcage
    F.add(E(c=(-0.05, 0, 0.45), r=(0.25, 0.158, 0.16), dir=(1, 0, 0.06), k=0.09, part="trunk"))      # abdomen
    F.add(E(c=(-0.02, 0, 0.35), r=(0.20, 0.135, 0.10), dir=(1, 0, 0.0), k=0.10,
            part=[("trunk", 0.45), ("belly", 0.55)]))                                                # hanging gut
    F.add(C(a=(-0.33, 0, 0.535), b=(0.12, 0, 0.585), ra=0.075, rb=0.085, k=0.06, part="trunk"))     # loin muscles
    F.add(E(c=(-0.375, 0, 0.495), r=(0.16, 0.135, 0.105), dir=(1, 0, 0.1), k=0.07, part="trunk"))     # croup / pelvis
    F.add(E(c=(0.275, 0, 0.592), r=(0.215, 0.118, 0.088), dir=(1, 0, -0.10), k=0.07, part="trunk"))   # digging hump
    F.add(E(c=(0.39, 0, 0.375), r=(0.11, 0.12, 0.12), k=0.07, part="trunk"))                         # brisket
    F.add(E(c=(0.37, 0.075, 0.33), r=(0.09, 0.065, 0.085), dir=(1, 0, -0.5), k=0.05, part="trunk"), mirror=True)  # pectorals
    # ---------------- neck ----------------
    F.add(C(a=(0.34, 0, 0.51), b=(0.665, 0, 0.495), ra=0.145, rb=0.098, sq=(1.0, 1.12), k=0.06, part="neck"))
    F.add(C(a=(0.30, 0, 0.605), b=(0.63, 0, 0.555), ra=0.075, rb=0.055, k=0.07, part="neck"))      # dorsal neck muscle
    F.add(E(c=(0.56, 0, 0.415), r=(0.11, 0.06, 0.05), dir=(1, 0, -0.2), k=0.06, part="neck"))     # throat / dewlap
    # ---------------- head ----------------
    sn_a, sn_b = V3(0.755, 0, 0.475), V3(0.968, 0, 0.372)
    sdir = tuple(sn_b - sn_a)
    F.add(E(c=(0.705, 0, 0.50), r=(0.105, 0.083, 0.088), dir=(1, 0, -0.25), k=0.05, part="head"))   # cranium
    F.add(C(a=tuple(sn_a), b=tuple(sn_b), ra=0.066, rb=0.037, sq=(1.0, 0.95), k=0.035, part="head"))  # snout
    F.add(E(c=(0.875, 0.026, 0.385), r=(0.085, 0.03, 0.036), dir=sdir, k=0.02, part="head"), mirror=True)  # muzzle flesh
    F.add(E(c=(0.735, 0.058, 0.44), r=(0.06, 0.03, 0.048), dir=(1, 0, -0.5), k=0.03,
            part=[("head", 0.7), ("jaw", 0.3)]), mirror=True)                                         # masseter / cheek
    F.add(E(c=(0.983, 0, 0.358), r=(0.018, 0.043, 0.037), dir=sdir, up=(0, 0, 1), k=0.018, part="nose", mat="nose"))  # rooting disc
    F.add(E(c=(1.0, 0.017, 0.362), r=(0.012, 0.0055, 0.0095), dir=(1, 0.5, 0.3), op="sub", k=0.004, part="nose"), mirror=True)
    F.add(C(a=(0.72, 0, 0.425), b=(0.94, 0, 0.338), ra=0.043, rb=0.024, sq=(1.25, 0.8), k=0.025, part="jaw"))  # lower jaw
    F.add(E(c=(0.895, 0, 0.356), r=(0.09, 0.05, 0.006), dir=sdir, op="sub", k=0.006, part="head"))  # mouth line
    # brow, lids, eye
    F.add(E(c=(0.765, 0.052, 0.532), r=(0.052, 0.03, 0.019), dir=(1, 0.25, -0.15), k=0.025, part="head"), mirror=True)
    for side in (1, -1):
        ec, ed = eye_center(side), eye_dir(side)
        F.add(E(c=tuple(ec + ed * 0.004), r=(0.03, 0.025, 0.026), dir=(1, 0.3 * side, -0.1), k=0.012, part="head"))  # lid mound
        F.add(E(c=tuple(ec + ed * 0.012), r=(0.0148, 0.0088, 0.03), dir=(1.0, 0.32 * side, 0.08), up=tuple(ed), k=0.005, op="sub",
                part="head"))  # almond opening
        F.add(E(c=tuple(ec), r=(EYE_R * 1.07,) * 3, op="sub", k=0.0, part="head"))  # socket, a hair larger than the eyeball
    # ears: small, round, cupped (fold flat when digging)
    for s, side in (("l", 1), ("r", -1)):
        eb = J("ear_" + s); et = J("ear_" + s, "tail")
        F.add(E(c=tuple(lerp(eb, et, 0.55)), r=(0.024, 0.031, 0.012), dir=(-0.35, 0.5 * side, 1), up=(0.9, 0.3 * side, 0.2),
                k=0.014, part="ear_" + s))
        F.add(E(c=tuple(lerp(eb, et, 0.66) + V3(0.010, 0.002 * side, 0)), r=(0.017, 0.022, 0.007), dir=(-0.35, 0.5 * side, 1),
                up=(0.9, 0.3 * side, 0.2), k=0.006, op="sub", part="ear_" + s))
    # ---------------- forelegs (left; mirrored) ----------------
    sc0, sh, el, wr, mc = J("scapula_l"), J("upperarm_l"), J("forearm_l"), J("hand_l"), J("foot_fl")
    F.add(E(c=tuple(lerp(sc0, sh, 0.42) + V3(0, 0.012, 0)), r=(0.15, 0.085, 0.048), dir=tuple(sh - sc0), up=(0, 1, 0),
            k=0.06, part=[("fore_l", 0.6), ("trunk", 0.4)]), mirror=True)                            # scapular muscles
    F.add(E(c=tuple(sh + V3(0.005, 0.004, 0.0)), r=(0.07, 0.058, 0.07), k=0.04, part="fore_l"), mirror=True)  # point of shoulder
    F.add(E(c=tuple(lerp(sh, el, 0.55) + V3(-0.05, -0.005, 0.02)), r=(0.115, 0.085, 0.06), dir=(0.75, 0, -1), up=(0, 1, 0),
            k=0.045, part="fore_l"), mirror=True)                                                     # triceps
    F.add(C(a=tuple(sh), b=tuple(el), ra=0.062, rb=0.05, k=0.04, part="fore_l"), mirror=True)            # upper arm
    F.add(E(c=tuple(el + V3(-0.028, 0, 0.012)), r=(0.03, 0.032, 0.036), k=0.02, part="forelow_l"), mirror=True)  # olecranon
    F.add(C(a=tuple(el), b=tuple(wr), ra=0.056, rb=0.038, sq=(1.0, 1.0), k=0.03, part="forelow_l"), mirror=True)  # forearm
    F.add(E(c=tuple(lerp(el, wr, 0.3) + V3(0.01, 0.004, 0)), r=(0.075, 0.056, 0.05), dir=tuple(wr - el), up=(1, 0, 0),
            k=0.03, part="forelow_l"), mirror=True)                                                    # forearm flexors
    F.add(C(a=tuple(wr), b=tuple(mc), ra=0.039, rb=0.04, sq=(1.0, 1.15), k=0.02, part="forelow_l"), mirror=True)
    F.add(E(c=(0.392, 0.16, 0.033), r=(0.07, 0.058, 0.033), dir=(1, 0.05, -0.1), k=0.025, part="forelow_l"), mirror=True)  # broad forefoot
    for i, dy in enumerate((-0.03, 0.0, 0.03)):
        y0 = 0.16 + dy
        y1 = 0.16 + dy * 1.35
        L = 1.0 if i == 1 else 0.88
        F.add(C(a=(0.40, y0, 0.034), b=(0.40 + 0.065 * L, y1, 0.026), ra=0.021, rb=0.017, k=0.012, part="forelow_l"), mirror=True)
        tip = V3(0.40 + 0.065 * L, y1, 0.026)
        c1 = tip + V3(0.03 * L, dy * 0.15, 0.006)
        c2 = c1 + V3(0.026 * L, dy * 0.1, -0.022)
        F.add(C(a=tuple(tip + V3(-0.004, 0, 0.004)), b=tuple(c1), ra=0.0115, rb=0.0085, sq=(0.8, 1.15), k=0.004, part="forelow_l", mat="claw"), mirror=True)
        F.add(C(a=tuple(c1), b=tuple(c2), ra=0.0085, rb=0.0028, sq=(0.75, 1.1), k=0.003, part="forelow_l", mat="claw"), mirror=True)
    # ---------------- hindlegs ----------------
    hp, kn, hk, mt = J("thigh_l"), J("shin_l"), J("ankle_l"), J("foot_hl")
    F.add(E(c=(-0.40, 0.085, 0.515), r=(0.13, 0.075, 0.075), dir=(1, 0.15, -0.25), k=0.05, part="hind_l"), mirror=True)  # gluteals
    F.add(E(c=tuple(lerp(hp, kn, 0.45) + V3(-0.015, 0.012, 0)), r=(0.165, 0.13, 0.08), dir=tuple(kn - hp), up=(0, 1, 0),
            k=0.05, part="hind_l"), mirror=True)                                                       # quadriceps + thigh
    F.add(C(a=(-0.50, 0.07, 0.47), b=tuple(kn + V3(-0.05, 0, -0.035)), ra=0.07, rb=0.038, k=0.045, part="hind_l"), mirror=True)  # hamstrings
    F.add(E(c=tuple(kn + V3(0.01, 0.008, 0.005)), r=(0.045, 0.042, 0.045), k=0.03, part="hindlow_l"), mirror=True)  # stifle
    F.add(C(a=tuple(kn), b=tuple(hk), ra=0.052, rb=0.032, k=0.03, part="hindlow_l"), mirror=True)          # shank
    F.add(E(c=tuple(lerp(kn, hk, 0.28) + V3(-0.03, 0, -0.01)), r=(0.07, 0.04, 0.042), dir=tuple(hk - kn), up=(0, 1, 0),
            k=0.03, part="hindlow_l"), mirror=True)                                                    # calf
    F.add(C(a=tuple(lerp(kn, hk, 0.45) + V3(-0.04, 0, -0.01)), b=tuple(hk + V3(-0.028, 0, 0.01)), ra=0.02, rb=0.014,
            k=0.02, part="hindlow_l"), mirror=True)                                                    # achilles
    F.add(C(a=tuple(hk), b=tuple(mt), ra=0.034, rb=0.034, sq=(1.0, 1.1), k=0.02, part="hindlow_l"), mirror=True)
    F.add(E(c=(-0.35, 0.13, 0.032), r=(0.065, 0.052, 0.032), dir=(1, 0.05, -0.1), k=0.02, part="hindlow_l"), mirror=True)
    for i, dy in enumerate((-0.027, -0.009, 0.009, 0.027)):
        y0 = 0.13 + dy
        y1 = 0.13 + dy * 1.3
        L = 0.85 if i in (0, 3) else 1.0
        tip = V3(-0.345 + 0.06 * L, y1, 0.022)
        F.add(C(a=(-0.35, y0, 0.03), b=tuple(tip), ra=0.016, rb=0.013, k=0.01, part="hindlow_l"), mirror=True)
        c1 = tip + V3(0.022, 0, -0.008)
        F.add(C(a=tuple(tip + V3(-0.004, 0, 0.004)), b=tuple(c1), ra=0.008, rb=0.003, sq=(0.8, 1.1), k=0.003, part="hindlow_l", mat="claw"), mirror=True)
    # ---------------- tail ----------------
    tb = [J("tail1"), J("tail2"), J("tail3"), J("tail4"), J("tail5"), J("tail6"), J("tail6", "tail")]
    radii = [0.085, 0.07, 0.056, 0.044, 0.033, 0.023, 0.011]
    tb[0] = tb[0] + V3(0.03, 0, -0.01)
    for i in range(6):
        F.add(C(a=tuple(tb[i]), b=tuple(tb[i + 1]), ra=radii[i], rb=radii[i + 1], sq=(1.0, 1.05),
                k=0.05 if i == 0 else 0.0, part="tail"))
    return F

# =====================================================================================
#  Mesh build
# =====================================================================================
def build_body_mesh(field, h):
    F, lo = sample_grid(field, h)
    log("sampled")
    V, Q = surface_nets(F, lo, h)
    del F
    log("surface nets: %d verts %d quads" % (len(V), len(Q)))
    V = project_to_surface(field, V, h, iters=3)
    V = relax(V, Q, field, h, iters=2, lam=0.45)
    log("projected/relaxed")
    me = bpy.data.meshes.new("bankdelver")
    me.vertices.add(len(V))
    me.vertices.foreach_set("co", V.astype(np.float32).ravel())
    me.loops.add(len(Q) * 4)
    me.loops.foreach_set("vertex_index", Q.astype(np.int32).ravel())
    me.polygons.add(len(Q))
    me.polygons.foreach_set("loop_start", (np.arange(len(Q)) * 4).astype(np.int32))
    me.update(calc_edges=True)
    me.validate(verbose=False)
    me.shade_smooth()
    log("mesh object built")
    return me

def clean_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def setup_cycles(scene, samples=64):
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "CUDA"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == "CUDA"
    scene.cycles.device = "GPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    try:
        scene.cycles.denoiser = "OPENIMAGEDENOISE"
    except Exception:
        pass
    scene.cycles.use_adaptive_sampling = True
    try:
        scene.cycles.denoising_use_gpu = True
        scene.cycles.denoising_quality = "BALANCED"
        scene.cycles.denoising_prefilter = "FAST"
    except Exception:
        pass
    scene.cycles.adaptive_threshold = 0.02
    scene.render.film_transparent = False
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.exposure = 0.0
    try:
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        pass

# =====================================================================================
#  Armature
# =====================================================================================
def build_armature(name="bankdelver_rig"):
    arm = bpy.data.armatures.new(name)
    ob = bpy.data.objects.new(name, arm)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode="EDIT")
    for n, (h, t, par, deform) in SKEL.items():
        eb = arm.edit_bones.new(n)
        eb.head, eb.tail = Vector(h), Vector(t)
        d = (t - h) / np.linalg.norm(t - h)
        # roll: local Z toward the animal's up for horizontal bones, forward for vertical ones
        eb.align_roll(Vector((1, 0, 0)) if abs(d[2]) > 0.7 else Vector((0, 0, 1)))
        eb.use_deform = deform
    for n, (h, t, par, deform) in SKEL.items():
        if par:
            arm.edit_bones[n].parent = arm.edit_bones[par]
            arm.edit_bones[n].use_connect = False
    bpy.ops.object.mode_set(mode="OBJECT")
    for pb in ob.pose.bones:
        pb.rotation_mode = "QUATERNION"
    arm.display_type = "STICK"
    return ob

# =====================================================================================
#  Skin weights from the anatomy: each flesh primitive belongs to a part (a bone or a
#  chain of bones).  Near each skin vertex the closest flesh primitive(s) decide the part,
#  within a chain the closest bone segment(s) decide the bone; then the weights are
#  smoothed over the surface and pruned to four influences.
# =====================================================================================
def seg_dist(P, a, b):
    ab = b - a
    t = np.clip(((P - a) @ ab) / np.dot(ab, ab), 0, 1)
    return _len(P - (a + t[:, None] * ab[None, :]))

CHAIN_TAU = {"trunk": 0.035, "neck": 0.03, "tail": 0.022}
# how far (m) from its own segment a bone may pull skin
BONE_REACH = {"forearm": 0.085, "hand": 0.07, "foot": 0.07, "shin": 0.085, "ankle": 0.07,
              "upperarm": 0.15, "thigh": 0.17, "scapula": 0.17, "belly": 0.22, "ear": 0.05,
              "jaw": 0.09, "nose": 0.06, "tail1": 0.14, "tail2": 0.12, "tail3": 0.10, "tail4": 0.09,
              "tail5": 0.08, "tail6": 0.07}
def chain_weights(P, chain, bone_index):
    out = np.zeros((len(P), len(bone_index)))
    if chain in ("trunk", "neck", "tail"):
        # axial chains: smooth hat functions along the body axis, at most two bones at a time
        names = sorted(CHAINS[chain], key=lambda n: (SKEL[n][0][0] + SKEL[n][1][0]) / 2)
        xs = np.array([(SKEL[n][0][0] + SKEL[n][1][0]) / 2 for n in names])
        x = np.clip(P[:, 0], xs[0], xs[-1])
        k = np.clip(np.searchsorted(xs, x, side="right") - 1, 0, len(xs) - 2)
        t = (x - xs[k]) / (xs[k + 1] - xs[k])
        t = t * t * (3 - 2 * t)
        for j, n in enumerate(names):
            out[:, bone_index[n]] += np.where(k == j, 1 - t, 0) + np.where(k + 1 == j, t, 0)
        return out
    tau = CHAIN_TAU.get(chain, 0.024)
    names = CHAINS[chain]
    D = np.stack([seg_dist(P, SKEL[n][0], SKEL[n][1]) for n in names], 1)
    W = np.exp(-(D - D.min(1, keepdims=True)) / tau)
    W /= W.sum(1, keepdims=True)
    for j, n in enumerate(names):
        out[:, bone_index[n]] += W[:, j]
    return out

def compute_weights(field, V, quads, deform_bones):
    bi = {n: i for i, n in enumerate(deform_bones)}
    N = len(V)
    prims = [p for p in field.prims if p.op == "add"]
    D = np.stack([p.dist(V) for p in prims], 1)
    tau = 0.035
    A = np.exp(-(D - D.min(1, keepdims=True)) / tau)
    A[A < 1e-4] = 0
    A /= A.sum(1, keepdims=True)
    cache = {}
    def target_w(t):
        if t not in cache:
            if t in CHAINS:
                cache[t] = chain_weights(V, t, bi)
            else:
                w = np.zeros((N, len(bi))); w[:, bi[t]] = 1; cache[t] = w
        return cache[t]
    W = np.zeros((N, len(bi)))
    for j, p in enumerate(prims):
        spec = p.part if isinstance(p.part, list) else [(p.part, 1.0)]
        a = A[:, j]
        nz = a > 0
        if not nz.any():
            continue
        for t, f in spec:
            W[nz] += (a[nz] * f)[:, None] * target_w(t)[nz]
    # smooth over the surface, but never let a bone reach skin far from its own flesh
    a = np.concatenate([quads[:, 0], quads[:, 1], quads[:, 2], quads[:, 3]])
    b = np.concatenate([quads[:, 1], quads[:, 2], quads[:, 3], quads[:, 0]])
    cnt = np.bincount(a, minlength=N) + np.bincount(b, minlength=N)
    reach = np.ones((N, len(bi)))
    for n, j in bi.items():
        lim = BONE_REACH.get(n.rstrip("lr").rstrip("_").replace("foot_f", "foot").replace("foot_h", "foot"), None)
        if lim is None:
            continue
        d = seg_dist(V, SKEL[n][0], SKEL[n][1])
        reach[:, j] = (d < lim).astype(float)
    W0 = W.copy()
    W *= reach
    lost = W.sum(1) < 1e-6
    W[lost] = W0[lost]
    W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
    for it in range(20):
        acc = np.zeros_like(W)
        np.add.at(acc, a, W[b]); np.add.at(acc, b, W[a])
        W = 0.5 * W + 0.5 * acc / np.maximum(cnt, 1)[:, None]
        Wm = W * reach
        ok = Wm.sum(1) > 1e-6
        W[ok] = Wm[ok]
        W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
    # drop faint influences before choosing four, so neighbours agree on their bones
    W[W < 0.04] = 0
    W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
    for it in range(3):
        acc = np.zeros_like(W)
        np.add.at(acc, a, W[b]); np.add.at(acc, b, W[a])
        W = 0.5 * W + 0.5 * acc / np.maximum(cnt, 1)[:, None]
    # at most four influences: a dropped bone hands its weight to its nearest kept ancestor
    # (which moves almost like it), so neighbouring vertices stay continuous
    W[W < 0.01] = 0
    par = [None] * len(deform_bones)
    for n, j in bi.items():
        p = SKEL[n][2]
        while p is not None and p not in bi:
            p = SKEL[p][2]
        par[j] = bi[p] if p is not None else None
    over = np.nonzero((W > 0).sum(1) > 4)[0]
    for i in over:
        w = W[i]
        while (w > 0).sum() > 4:
            nz = np.nonzero(w)[0]
            j = nz[np.argmin(w[nz])]
            p = par[j]
            while p is not None and w[p] == 0:
                p = par[p]
            if p is None:
                p = nz[np.argmax(w[nz])]
            w[p] += w[j]; w[j] = 0
    order = np.argsort(-W, 1)
    keep = order[:, :4]
    Wk = np.take_along_axis(W, keep, 1)
    Wk /= np.maximum(Wk.sum(1, keepdims=True), 1e-9)
    log("vertices that needed influence merging:", len(over))
    return keep, Wk, A, prims

def assign_weights(ob, keep, Wk, deform_bones):
    for n in deform_bones:
        ob.vertex_groups.new(name=n)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    dl = bm.verts.layers.deform.verify()
    bm.verts.ensure_lookup_table()
    keep_l = keep.tolist(); w_l = Wk.tolist()
    for i, v in enumerate(bm.verts):
        dv = v[dl]
        for g, w in zip(keep_l[i], w_l[i]):
            if w > 0:
                dv[g] = w
    bm.to_mesh(ob.data)
    bm.free()

# =====================================================================================
#  The walk.  A lateral-sequence four-beat walk (LH, LF, RH, RF), duty factor ~0.66.
#  Every frame is solved analytically: body and girdle motion first, then each foot's
#  world-space path (planted while in stance), then two-bone IK for the upper limb.
# =====================================================================================
STRIDE = 0.62                     # metres travelled per cycle
BETA = 0.66                       # fraction of the cycle a foot is on the ground
SPEED = STRIDE / (CYCLE / FPS)    # m/s
LEGS = {  # name: (phase offset, kind, side)
    "hl": (0.00, "hind", 1), "fl": (0.25, "fore", 1),
    "hr": (0.50, "hind", -1), "fr": (0.75, "fore", -1),
}
PHASE0 = 0.12                     # cycle phase at the first frame

def catmull(u, keys):
    """Catmull-Rom through (u, value) keys, u in [0,1]."""
    us = [k[0] for k in keys]; vs = [k[1] for k in keys]
    u = min(max(u, us[0]), us[-1])
    i = max(0, min(len(us) - 2, np.searchsorted(us, u, side="right") - 1))
    u0, u1 = us[i], us[i + 1]
    t = (u - u0) / (u1 - u0) if u1 > u0 else 0
    p0 = vs[i - 1] if i > 0 else vs[i] - (vs[i + 1] - vs[i])
    p1, p2 = vs[i], vs[i + 1]
    p3 = vs[i + 2] if i + 2 < len(vs) else vs[i + 1] + (vs[i + 1] - vs[i])
    # scale tangents for uneven spacing
    m1 = (p2 - p0) / 2.0; m2 = (p3 - p1) / 2.0
    t2, t3 = t * t, t * t * t
    return (2 * t3 - 3 * t2 + 1) * p1 + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2 + (t3 - t2) * m2

def smooth01(x):
    x = min(max(x, 0.0), 1.0)
    return x * x * (3 - 2 * x)

def Rx(a): return Matrix.Rotation(a, 4, "X")
def Ry(a): return Matrix.Rotation(a, 4, "Y")
def Rz(a): return Matrix.Rotation(a, 4, "Z")
def rot3(m): return m.to_3x3()
D2R = math.pi / 180

def two_bone_ik(S, W, a, b, pole):
    d = W - S
    L = d.length
    L = min(max(L, abs(a - b) + 1e-4), a + b - 1e-5)
    u = d.normalized()
    cosA = (a * a + L * L - b * b) / (2 * a * L)
    cosA = min(1.0, max(-1.0, cosA))
    sinA = math.sqrt(1 - cosA * cosA)
    n = pole - u * pole.dot(u)
    n.normalize()
    return S + a * (cosA * u + sinA * n)

class Walker:
    def __init__(self, arm_ob):
        self.ob = arm_ob
        self.rest = {b.name: b.matrix_local.copy() for b in arm_ob.data.bones}
        self.parent = {b.name: (b.parent.name if b.parent else None) for b in arm_ob.data.bones}
        self.len = {b.name: b.length for b in arm_ob.data.bones}
        self.order = [b.name for b in arm_ob.data.bones]  # parents come before children
        self.reach_fix = 0
        self.reach_fail = 0
        self.prints = {}
        self.max_ext = {}

    # ---- helpers ----
    def child_pose(self, P, name, D=None, dloc=None):
        par = self.parent[name]
        Rc = self.rest[name]
        Rp = self.rest[par]
        B = Matrix.Identity(4)
        if D is not None:
            r = rot3(Rc)
            B = (r.inverted() @ rot3(D) @ r).to_4x4()
        M = P[par] @ Rp.inverted() @ Rc @ B
        if dloc is not None:
            M = Matrix.Translation(Vector(dloc)) @ M
        P[name] = M

    def skin(self, P, name):
        return P[name] @ self.rest[name].inverted()

    def limb_pose(self, P, name, head, tail, G):
        r0 = rot3(self.rest[name])
        d0 = Vector(r0.col[1])
        dn = (tail - head).normalized()
        dl = rot3(G).inverted() @ dn
        q = d0.rotation_difference(dl).to_matrix()
        R = rot3(G) @ q @ r0
        P[name] = Matrix.Translation(head) @ R.to_4x4()

    # ---- the gait ----
    def pose(self, frame):
        t = (frame - FRAME_START) / FPS
        ph = (t / (CYCLE / FPS) + PHASE0) % 1.0
        xr = SPEED * t
        tau = 2 * math.pi
        P = {}
        P["root"] = Matrix.Translation((xr, 0, 0)) @ self.rest["root"]
        # --- trunk: inverted-pendulum bob over the hind and fore pairs, roll, yaw, sway ---
        hmid, fmid = BETA / 2, 0.25 + BETA / 2           # mid-stance of LH and LF
        bob_h = 0.014 * math.cos(2 * tau * (ph - hmid)) - 0.005
        bob_c = 0.016 * math.cos(2 * tau * (ph - fmid)) - 0.007
        surge = 0.007 * math.sin(2 * tau * (ph - hmid - 0.08))      # body surges after each push-off
        roll_h = 3.2 * D2R * math.cos(tau * (ph - hmid))
        roll_c = -2.6 * D2R * math.cos(tau * (ph - fmid))
        yaw_h = -3.5 * D2R * math.cos(tau * (ph - 0.0))
        yaw_c = -3.0 * D2R * math.cos(tau * (ph - 0.25))
        sway = 0.010 * math.cos(tau * (ph - hmid - 0.05))
        pitch_h = (bob_h - bob_c) / 0.62 + 1.0 * D2R * math.sin(2 * tau * (ph - 0.1))
        Dh = Rz(yaw_h) @ Ry(pitch_h) @ Rx(roll_h)
        hh = Vector(SKEL["hips"][0])
        P["hips"] = Matrix.Translation(hh + Vector((xr + surge, sway, bob_h))) @ (rot3(Dh) @ rot3(self.rest["hips"])).to_4x4()
        dyaw = (yaw_c - yaw_h) / 3; droll = (roll_c - roll_h) / 3
        flex = 1.2 * D2R * math.cos(2 * tau * (ph - 0.2))
        for n in ("spine1", "spine2", "chest"):
            self.child_pose(P, n, Rz(dyaw) @ Ry(-pitch_h / 3 + flex / 3) @ Rx(droll))
        # belly hangs and lags the trunk
        bl = 0.12
        self.child_pose(P, "belly", Ry(2.5 * D2R * math.sin(2 * tau * (ph - hmid - bl))),
                        dloc=(0, 0.006 * math.cos(tau * (ph - hmid - 0.05 - bl)), -0.007 * math.cos(2 * tau * (ph - hmid - bl))))
        # --- neck and head: partly stabilised against the shoulders, nodding with forefoot impacts ---
        Cw = rot3(P["chest"]) @ rot3(self.rest["chest"]).inverted()
        ce = Cw.to_euler("XYZ")
        nod = 4.5 * D2R * math.cos(2 * tau * (ph - fmid - 0.14))
        hyaw = 4.0 * D2R * math.sin(tau * (ph - 0.25 - 0.14))
        stab = 0.55
        low = 4.0 * D2R    # carries the head a little low, nose toward the ground
        for n, f in (("neck1", 0.45), ("neck2", 0.35), ("head", 0.20)):
            self.child_pose(P, n, Rz(f * (hyaw - stab * ce.z)) @ Ry(f * (nod + low - stab * ce.y)) @ Rx(-f * stab * ce.x))
        self.child_pose(P, "jaw", Ry(-1.0 * D2R * (1 + math.sin(tau * 2 * (ph - 0.3)))))
        self.child_pose(P, "nose", Rz(4 * D2R * math.sin(3 * tau * ph)) @ Ry(3 * D2R * math.sin(3 * tau * ph + 1.3)))
        for s, sg in (("l", 1), ("r", -1)):
            self.child_pose(P, "ear_" + s, Rx(sg * 6 * D2R * math.sin(2 * tau * (ph - fmid - 0.22)))
                            @ Ry(-5 * D2R * math.cos(2 * tau * (ph - fmid - 0.2))))
        # --- tail: follow-through wave ---
        for i in range(1, 7):
            w = 0.35 + 0.22 * i
            ty = 4.0 * D2R * w * math.sin(tau * (ph - 0.15 - 0.07 * i))
            tp = -2.2 * D2R * w * math.cos(2 * tau * (ph - hmid - 0.08 - 0.05 * i))
            self.child_pose(P, "tail%d" % i, Rz(ty) @ Ry(tp))
        # --- legs ---
        for leg, (off, kind, side) in LEGS.items():
            self.leg(P, leg, kind, side, (ph - off) % 1.0, t, xr)
        return P

    def foot_target(self, leg, kind, side, lp, t):
        """World-space foot (toe segment) head position and pitch for a leg at local phase lp."""
        s = "l" if side > 0 else "r"
        fname = "foot_" + leg
        fh, ft = Vector(SKEL[fname][0]), Vector(SKEL[fname][1])
        fv = ft - fh
        T = CYCLE / FPS
        half = BETA * STRIDE / 2
        reach = 0.0
        def planted_head(t_td):
            return Vector((SPEED * t_td + fh.x + half + reach, fh.y, fh.z))
        roll_start = 0.80
        th_lift = (38 if kind == "fore" else 32) * D2R
        def rolled(head, th):
            tip = head + fv
            return tip - (Ry(th).to_3x3() @ fv)
        if lp < BETA:
            s_ = lp / BETA
            H = planted_head(t - lp * T)
            key = (leg, int(round((t - lp * T) * FPS)))
            if key not in self.prints:
                self.prints[key] = (FRAME_START + (t - lp * T) * FPS, H.copy(), kind, side)
            th = th_lift * smooth01((s_ - roll_start) / (1 - roll_start)) ** 1.3
            return rolled(H, th), th, True, s_
        u = (lp - BETA) / (1 - BETA)
        H0 = rolled(planted_head(t - lp * T), th_lift)
        H1 = planted_head(t + (1 - lp) * T)
        # lift straight up first and set down straight at the end: no horizontal motion
        # while the toes are still (or already) touching the mud
        w = min(max((u - 0.07) / 0.83, 0.0), 1.0)
        e = w * w * (3 - 2 * w)
        e = 0.7 * e + 0.3 * (1 - (1 - w) ** 2.2)          # leaves briskly, settles gently
        lift = (0.075 if kind == "fore" else 0.06) * math.sin(math.pi * u ** 0.8) ** 1.1
        H = H0.lerp(H1, e) + Vector((0, side * 0.008 * math.sin(math.pi * u), lift))
        if kind == "fore":
            th = catmull(u, [(0, th_lift), (0.25, 58 * D2R), (0.55, 26 * D2R), (0.82, -7 * D2R), (1.0, 0)])
        else:
            th = catmull(u, [(0, th_lift), (0.3, 54 * D2R), (0.62, 13 * D2R), (0.85, -6 * D2R), (1.0, 0)])
        tip = H + (Ry(th).to_3x3() @ fv)
        need = fh.z + fv.z + 0.035 * smooth01(min(u, 1 - u) * 7)   # toes clear the ground in swing
        if tip.z < need:
            H.z += need - tip.z
        return H, th, False, u

    def leg(self, P, leg, kind, side, lp, t, xr):
        s = "l" if side > 0 else "r"
        H, th, stance, prog = self.foot_target(leg, kind, side, lp, t)
        fname = "foot_" + leg
        if kind == "fore":
            # shoulder blade glides on the ribcage: swings with the limb, rises under load
            sc = "scapula_" + s
            fx_rel = H.x - xr - SKEL[fname][0][0]
            ang = -0.42 * math.atan2(fx_rel, 0.45)
            lift = 0.018 * math.cos(math.pi * (prog - 0.5)) if stance else -0.010 * math.sin(math.pi * prog)
            self.child_pose(P, sc, Ry(ang), dloc=(0, 0, lift))
            G = rot3(P["chest"]) @ rot3(self.rest["chest"]).inverted()
            S = self.skin(P, sc) @ Vector(SKEL["upperarm_" + s][0])
            names = ("upperarm_" + s, "forearm_" + s, "hand_" + s)
            a0 = math.atan2(SKEL["hand_" + s][1][0] - SKEL["hand_" + s][0][0], SKEL["hand_" + s][0][2] - SKEL["hand_" + s][1][2])
            if stance:
                alpha = a0 - 14 * D2R + 34 * D2R * prog
            else:
                alpha = catmull(prog, [(0, a0 + 20 * D2R), (0.3, -36 * D2R), (0.62, -4 * D2R), (0.88, a0 - 4 * D2R), (1.0, a0 - 14 * D2R)])
            pole = rot3(P["chest"]) @ rot3(self.rest["chest"]).inverted() @ Vector((-1, 0.3 * side, 0.15))
        else:
            G = rot3(P["hips"]) @ rot3(self.rest["hips"]).inverted()
            S = self.skin(P, "hips") @ Vector(SKEL["thigh_" + s][0])
            names = ("thigh_" + s, "shin_" + s, "ankle_" + s)
            a0 = math.atan2(SKEL["ankle_" + s][1][0] - SKEL["ankle_" + s][0][0], SKEL["ankle_" + s][0][2] - SKEL["ankle_" + s][1][2])
            if stance:
                alpha = a0 - 10 * D2R + 26 * D2R * prog
            else:
                alpha = catmull(prog, [(0, a0 + 18 * D2R), (0.3, -32 * D2R), (0.65, -3 * D2R), (0.88, a0 - 2 * D2R), (1.0, a0 - 10 * D2R)])
            pole = G @ Vector((1, 0.30 * side, 0.1))        # stifle turned a little outward, clear of the belly
        la, lb, lc = self.len[names[0]], self.len[names[1]], self.len[names[2]]
        def wrist(al):
            return H - lc * Vector((math.sin(al), 0, -math.cos(al)))
        W = wrist(alpha)
        lim = 0.985 * (la + lb)
        if (W - S).length > lim:
            self.reach_fix += 1
            best = None
            for k in range(1, 60):
                for sgn in (1, -1):
                    al = alpha + sgn * k * 1.0 * D2R
                    if (wrist(al) - S).length <= lim:
                        best = al; break
                if best is not None:
                    break
            if best is not None:
                alpha = best; W = wrist(alpha)
            else:
                self.reach_fail += 1
        self.max_ext[leg] = max(self.max_ext.get(leg, 0), (W - S).length / (la + lb))
        E = two_bone_ik(S, W, la, lb, pole)
        self.limb_pose(P, names[0], S, E, G)
        self.limb_pose(P, names[1], E, W, G)
        self.limb_pose(P, names[2], W, H, G)
        P[fname] = Matrix.Translation(H) @ (rot3(Ry(th)) @ rot3(self.rest[fname])).to_4x4()

    def basis(self, P):
        out = {}
        for n in self.order:
            par = self.parent[n]
            if par is None:
                B = self.rest[n].inverted() @ P[n]
            else:
                B = self.rest[n].inverted() @ self.rest[par] @ P[par].inverted() @ P[n]
            out[n] = B
        return out

def bake_walk(arm_ob, frames):
    wk = Walker(arm_ob)
    names = wk.order
    locs = {n: [] for n in names}
    quats = {n: [] for n in names}
    for f in frames:
        P = wk.pose(f)
        B = wk.basis(P)
        for n in names:
            loc, q, sc = B[n].decompose()
            if quats[n] and q.dot(Quaternion(quats[n][-1])) < 0:
                q.negate()
            locs[n].append(tuple(loc)); quats[n].append(tuple(q))
    log("walk solved; reach fixes:", wk.reach_fix, "fails:", wk.reach_fail, "max extension:", {k: round(v, 3) for k, v in wk.max_ext.items()})
    # write keys (fast path through the channelbag)
    ob = arm_ob
    for n in names:
        pb = ob.pose.bones[n]
        pb.keyframe_insert("location", frame=frames[0])
        pb.keyframe_insert("rotation_quaternion", frame=frames[0])
    act = ob.animation_data.action
    act.name = "walk"
    cb = act.layers[0].strips[0].channelbags[0]
    lin = bpy.types.Keyframe.bl_rna.properties["interpolation"].enum_items["LINEAR"].value
    fr = np.array(frames, float)
    for fc in cb.fcurves:
        n = fc.data_path.split('"')[1]
        arr = np.array(locs[n] if fc.data_path.endswith("location") else quats[n])[:, fc.array_index]
        kp = fc.keyframe_points
        kp.add(len(frames) - len(kp))
        co = np.empty(2 * len(frames)); co[0::2] = fr; co[1::2] = arr
        kp.foreach_set("co", co)
        kp.foreach_set("interpolation", [lin] * len(frames))
        fc.update()
    return act, wk

# =====================================================================================
#  Eyes (joined into the body mesh, rigid to the head) and painted regions
# =====================================================================================
def add_eyes():
    """Two eyeballs (UV spheres with single-vertex poles).  UV = position across the visible
    hemisphere (u, v in [-1,1]) for the iris shader.  Returns verts, faces (list), uvs."""
    allV, allF, allUV = [], [], []
    base = 0
    nu, nv = 40, 24
    for side in (1, -1):
        c, d = eye_center(side), eye_dir(side)
        R = frame_from(d, (0, 0, 1))         # x = gaze, y = horizontal, z = up
        locs = [np.array([1.0, 0, 0])]
        for i in range(1, nv):
            th = math.pi * i / nv
            for j in range(nu):
                ph = 2 * math.pi * j / nu
                locs.append(np.array([math.cos(th), math.sin(th) * math.cos(ph), math.sin(th) * math.sin(ph)]))
        locs.append(np.array([-1.0, 0, 0]))
        locs = np.array(locs)
        verts = c + EYE_R * (locs @ R)
        uvs = np.stack([locs[:, 1] * side, locs[:, 2]], 1)
        ring = lambda i, j: 1 + (i - 1) * nu + (j % nu)
        faces = []
        for j in range(nu):
            faces.append((0, ring(1, j), ring(1, j + 1))[::-1] if False else (0, ring(1, j + 1), ring(1, j)))
        for i in range(1, nv - 1):
            for j in range(nu):
                faces.append((ring(i, j), ring(i, j + 1), ring(i + 1, j + 1), ring(i + 1, j)))
        last = len(locs) - 1
        for j in range(nu):
            faces.append((last, ring(nv - 1, j), ring(nv - 1, j + 1)))
        allV.append(verts); allUV.append(uvs)
        allF += [tuple(np.array(f) + base) for f in faces]
        base += len(verts)
    return np.concatenate(allV), allF, np.concatenate(allUV)

def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)

def paint(me, V, N, A, prims, keepW, deform, n_body):
    """Per-vertex pattern masks, stored as attributes the shader reads."""
    nV = len(V)
    keep, Wk = keepW
    bw = {}
    for i, n in enumerate(deform):
        m = (keep == i)
        bw[n] = (Wk * m).sum(1)
    def wsum(names):
        return sum(bw.get(n, 0) for n in names)
    x, y, z = V[:, 0], V[:, 1], V[:, 2]
    nz = N[:, 2]
    mats = {}
    for j, p in enumerate(prims):
        if p.mat:
            mats.setdefault(p.mat, np.zeros(nV))
            mats[p.mat][:n_body] += A[:, j]
    claw = np.clip(mats.get("claw", np.zeros(nV)) * 1.6, 0, 1)
    nose = np.clip(mats.get("nose", np.zeros(nV)) * 1.4, 0, 1)
    # countershading: dark saddle, paler flanks, pale belly and throat
    dors = smoothstep(-0.25, 0.75, nz) * smoothstep(0.30, 0.52, z)
    belly = smoothstep(0.0, -0.7, nz) * smoothstep(0.48, 0.30, z)
    # dark dorsal stripe running from crown to tail
    stripe = np.exp(-(y / 0.035) ** 2) * smoothstep(0.2, 0.8, nz) * (x > -0.75)
    # disruptive pale bars on the rump and thighs (dappled riverine forest light)
    xb = x + 0.018 * np.sin(z * 31.0) + 0.012 * np.sin(y * 40)
    rng = np.random.default_rng(3)
    ph = rng.uniform(0, 6.28, 3)
    brk = 0.5 + 0.5 * np.sin(z * 47 + ph[0]) * np.sin(y * 23 + x * 11 + ph[1])          # broken, not painted-on
    bars = smoothstep(0.55, 0.85, np.sin((xb + 0.2) * 2 * math.pi / 0.075)) * smoothstep(-0.14, -0.26, x) * smoothstep(-0.70, -0.58, x)
    bars *= smoothstep(0.15, 0.55, brk)
    bars *= smoothstep(0.18, 0.34, z) * smoothstep(0.9, 0.5, nz)
    # stockings: dark lower legs; mud on the feet
    lowleg = wsum(["forearm_l", "forearm_r", "hand_l", "hand_r", "foot_fl", "foot_fr", "shin_l", "shin_r",
                   "ankle_l", "ankle_r", "foot_hl", "foot_hr"])
    stock = np.clip(lowleg, 0, 1) * smoothstep(0.30, 0.16, z)
    mud = smoothstep(0.085, 0.02, z) * (1 - claw * 0.3)
    # face: dark mask through the eyes, pale band on the muzzle, pale chin
    mask = np.zeros(nV); browm = np.zeros(nV)
    for side in (1, -1):
        ec = eye_center(side)
        dd = np.sqrt(((V - ec) / np.array([0.055, 0.05, 0.03])) ** 2).sum(1) if False else \
            np.sqrt(((V - (ec + np.array([-0.012, 0, -0.003]))) ** 2 / np.array([0.048, 0.035, 0.026]) ** 2).sum(1))
        mask = np.maximum(mask, smoothstep(1.25, 0.6, dd))
        # pale brow band above the mask (gives the face its expression)
        db = np.sqrt(((V - (ec + np.array([-0.004, -0.012 * side, 0.03]))) ** 2 / np.array([0.05, 0.03, 0.011]) ** 2).sum(1))
        brow_m = smoothstep(1.2, 0.5, db) * (np.abs(y) > 0.03)
        browm = brow_m if side == 1 else np.maximum(browm, brow_m)
    headw = wsum(["head", "jaw", "nose"])
    muzzle = headw * smoothstep(0.84, 0.88, x) * smoothstep(0.94, 0.91, x) * (1 - nose)
    chin = wsum(["jaw"]) * smoothstep(0.2, -0.5, nz)
    ear = wsum(["ear_l", "ear_r"])
    mouth = np.zeros(nV)
    # lips: darker along the mouth line
    sa, sb = V3(0.755, 0, 0.475), V3(0.968, 0, 0.372)
    mouth = headw * np.exp(-((z - (0.352 + (0.905 - x) * 0.47)) / 0.008) ** 2) * smoothstep(0.80, 0.83, x)
    eye = np.zeros(nV); eye[n_body:] = 1
    claw[n_body:] = 0; nose[n_body:] = 0
    muzzle = np.maximum(muzzle, browm)
    attrs = dict(dors=dors, belly=belly, stripe=stripe, bars=bars, stock=stock, mud=mud, mask=mask,
                 muzzle=muzzle, chin=chin, ear=ear, claw=claw, nose=nose, mouth=mouth, eye=eye)
    for k, v in attrs.items():
        a = me.attributes.new("p_" + k, "FLOAT", "POINT")
        a.data.foreach_set("value", np.clip(v, 0, 1).astype(np.float32))
    r = me.attributes.new("rest", "FLOAT_VECTOR", "POINT")
    r.data.foreach_set("vector", V.astype(np.float32).ravel())

# =====================================================================================
#  Materials (all procedural)
# =====================================================================================
class NB:
    """tiny node-building helper"""
    def __init__(self, mat):
        mat.use_nodes = True
        self.nt = mat.node_tree
        self.nt.nodes.clear()
        self.x = 0
    def n(self, typ, **inputs):
        node = self.nt.nodes.new(typ)
        for k, v in inputs.items():
            if k.startswith("_"):
                setattr(node, k[1:], v)
            else:
                self.set(node.inputs[k], v)
        return node
    def set(self, sock, v):
        if hasattr(v, "bl_idname") or isinstance(v, bpy.types.NodeSocket):
            self.nt.links.new(v if isinstance(v, bpy.types.NodeSocket) else v.outputs[0], sock)
        else:
            sock.default_value = v
    def attr(self, name):
        a = self.n("ShaderNodeAttribute", _attribute_name=name)
        return a
    def math(self, op, a, b=0.0, clamp=False):
        m = self.n("ShaderNodeMath", _operation=op, _use_clamp=clamp)
        self.set(m.inputs[0], a); self.set(m.inputs[1], b)
        return m.outputs[0]
    def mix(self, fac, a, b):
        m = self.n("ShaderNodeMix", _data_type="RGBA")
        self.set(m.inputs["Factor"], fac); self.set(m.inputs[6], a); self.set(m.inputs[7], b)
        return m.outputs[2]
    def mixf(self, fac, a, b):
        m = self.n("ShaderNodeMix", _data_type="FLOAT")
        self.set(m.inputs["Factor"], fac); self.set(m.inputs[2], a); self.set(m.inputs[3], b)
        return m.outputs[0]

def col(r, g, b):
    return (r, g, b, 1.0)

def make_skin_material():
    mat = bpy.data.materials.new("hide")
    b = NB(mat)
    out = b.n("ShaderNodeOutputMaterial")
    bsdf = b.n("ShaderNodeBsdfPrincipled")
    b.nt.links.new(bsdf.outputs[0], out.inputs[0])
    rest = b.attr("rest").outputs["Vector"]
    A = {k: b.attr("p_" + k).outputs["Fac"] for k in ("dors", "belly", "stripe", "bars", "stock", "mud", "mask", "muzzle",
                                                "chin", "ear", "claw", "nose", "mouth", "eye")}
    # mottling at two scales, in rest-space so it sticks to the skin
    n1 = b.n("ShaderNodeTexNoise", Vector=rest, Scale=9.0, Detail=6.0, Roughness=0.55)
    n2 = b.n("ShaderNodeTexNoise", Vector=rest, Scale=55.0, Detail=4.0, Roughness=0.6)
    vor = b.n("ShaderNodeTexVoronoi", Vector=rest, Scale=420.0)
    streak_v = b.n("ShaderNodeVectorMath", _operation="MULTIPLY")
    b.set(streak_v.inputs[0], rest); b.set(streak_v.inputs[1], (12.0, 160.0, 160.0))
    streak = b.n("ShaderNodeTexNoise", Vector=streak_v.outputs[0], Scale=1.0, Detail=3.0, Roughness=0.5)
    blot = b.n("ShaderNodeTexNoise", Vector=rest, Scale=3.2, Detail=3.0, Roughness=0.5)
    base = col(0.165, 0.105, 0.062)                     # warm earth brown
    c = b.mix(b.math("MULTIPLY", A["dors"], 1.0), base, col(0.06, 0.038, 0.026))
    c = b.mix(b.math("MULTIPLY", A["belly"], 0.9), c, col(0.36, 0.28, 0.19))
    c = b.mix(b.math("MULTIPLY", A["bars"], b.math("MULTIPLY", 0.45, b.math("ADD", 0.5, n1.outputs["Fac"]))), c, col(0.27, 0.22, 0.165))
    c = b.mix(b.math("MULTIPLY", A["stripe"], 0.8), c, col(0.04, 0.03, 0.025))
    c = b.mix(b.math("MULTIPLY", A["stock"], 0.85), c, col(0.05, 0.04, 0.032))
    c = b.mix(b.math("MULTIPLY", A["muzzle"], 0.7), c, col(0.36, 0.30, 0.24))
    c = b.mix(b.math("MULTIPLY", A["chin"], 0.6), c, col(0.34, 0.28, 0.22))
    c = b.mix(b.math("MULTIPLY", A["mask"], 0.9), c, col(0.03, 0.024, 0.02))
    c = b.mix(b.math("MULTIPLY", A["ear"], 0.7), c, col(0.06, 0.045, 0.038))
    c = b.mix(A["mouth"], c, col(0.05, 0.035, 0.03))
    # fine mottling and hair-tip variation
    vary = b.n("ShaderNodeMix", _data_type="RGBA", _blend_type="MULTIPLY")
    b.set(vary.inputs["Factor"], 1.0); b.set(vary.inputs[6], c)
    ramp = b.n("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (0.78, 0.76, 0.74, 1); ramp.color_ramp.elements[1].color = (1.18, 1.12, 1.05, 1)
    b.set(ramp.inputs[0], n1.outputs["Fac"])
    b.set(vary.inputs[7], ramp.outputs[0])
    c = vary.outputs[2]
    hair = b.n("ShaderNodeMix", _data_type="RGBA", _blend_type="MULTIPLY")
    b.set(hair.inputs["Factor"], 1.0); b.set(hair.inputs[6], c)
    hr = b.n("ShaderNodeValToRGB")
    hr.color_ramp.elements[0].position = 0.3; hr.color_ramp.elements[1].position = 0.7
    hr.color_ramp.elements[0].color = (0.72, 0.70, 0.68, 1); hr.color_ramp.elements[1].color = (1.15, 1.1, 1.04, 1)
    b.set(hr.inputs[0], b.math("ADD", b.math("MULTIPLY", streak.outputs["Fac"], 0.6), b.math("MULTIPLY", blot.outputs["Fac"], 0.4)))
    b.set(hair.inputs[7], hr.outputs[0])
    c = hair.outputs[2]
    # dried mud on the feet, wet mud at the very bottom
    mudn = b.n("ShaderNodeTexNoise", Vector=rest, Scale=30.0, Detail=5.0)
    mudmask = b.math("MULTIPLY", A["mud"], b.math("GREATER_THAN", b.math("ADD", mudn.outputs["Fac"], b.math("MULTIPLY", A["mud"], 0.35)), 0.62))
    c = b.mix(mudmask, c, col(0.20, 0.155, 0.11))
    c = b.mix(A["claw"], c, col(0.035, 0.03, 0.028))
    c = b.mix(A["nose"], c, col(0.16, 0.10, 0.095))
    b.set(bsdf.inputs["Base Color"], c)
    rough = b.mixf(A["claw"], b.math("ADD", 0.62, b.math("MULTIPLY", n2.outputs["Fac"], 0.15)), 0.28)
    rough = b.mixf(A["nose"], rough, 0.33)
    rough = b.mixf(mudmask, rough, 0.85)
    b.set(bsdf.inputs["Roughness"], rough)
    sss = b.n("ShaderNodeValue", _name="sss_amount", _label="sss_amount")
    sss.outputs[0].default_value = 0.12
    b.set(bsdf.inputs["Subsurface Weight"], b.math("MULTIPLY", b.math("SUBTRACT", 1.0, A["claw"]), sss.outputs[0]))
    b.set(bsdf.inputs["Subsurface Radius"], (1.0, 0.45, 0.25))
    b.set(bsdf.inputs["Subsurface Scale"], 0.006)
    # a short, sparse coat: sheen gives the soft rim of fine hair
    b.set(bsdf.inputs["Sheen Weight"], b.math("MULTIPLY", b.math("SUBTRACT", 1.0, b.math("MAXIMUM", A["claw"], A["nose"])), 0.22))
    b.set(bsdf.inputs["Sheen Roughness"], 0.45)
    b.set(bsdf.inputs["Sheen Tint"], col(0.55, 0.45, 0.36))
    # skin relief: pebbly hide, coarse wrinkles, nostril-disc pores
    wr = b.n("ShaderNodeTexNoise", Vector=rest, Scale=140.0, Detail=3.0, Distortion=0.6)
    h = b.math("ADD", b.math("MULTIPLY", vor.outputs["Distance"], 0.6), b.math("MULTIPLY", wr.outputs["Fac"], 0.8))
    h = b.math("ADD", h, b.math("MULTIPLY", n2.outputs["Fac"], 0.6))
    h = b.math("ADD", h, b.math("MULTIPLY", streak.outputs["Fac"], 0.9))
    bump = b.n("ShaderNodeBump", Strength=0.22, Distance=0.0012)
    b.set(bump.inputs["Height"], h)
    b.set(bsdf.inputs["Normal"], bump.outputs["Normal"])
    return mat

def make_eye_material():
    mat = bpy.data.materials.new("eye")
    b = NB(mat)
    out = b.n("ShaderNodeOutputMaterial")
    bsdf = b.n("ShaderNodeBsdfPrincipled")
    b.nt.links.new(bsdf.outputs[0], out.inputs[0])
    uv = b.n("ShaderNodeUVMap", _uv_map="eyeuv")
    sep = b.n("ShaderNodeSeparateXYZ")
    b.set(sep.inputs[0], uv.outputs[0])
    u, v = sep.outputs[0], sep.outputs[1]
    r = b.math("SQRT", b.math("ADD", b.math("POWER", u, 2.0), b.math("POWER", v, 2.0)))
    # horizontally oval pupil (a vigilant prey animal scanning the bank)
    rp = b.math("SQRT", b.math("ADD", b.math("POWER", b.math("MULTIPLY", u, 0.62), 2.0), b.math("POWER", v, 2.0)))
    ang = b.n("ShaderNodeTexNoise", Scale=7.0, Detail=2.0)
    grad = b.n("ShaderNodeCombineXYZ")
    b.set(grad.inputs[0], b.math("MULTIPLY", b.math("ARCTAN2", v, u), 4.0))
    b.set(grad.inputs[1], b.math("MULTIPLY", r, 6.0))
    b.set(ang.inputs["Vector"], grad.outputs[0])
    iris = b.mix(r.node.outputs[0] if False else b.math("MULTIPLY", r, 1.4), col(0.36, 0.20, 0.06), col(0.11, 0.055, 0.02))
    iris = b.mix(b.math("MULTIPLY", ang.outputs["Fac"], 0.8), iris, col(0.45, 0.28, 0.09))
    c = b.mix(b.math("GREATER_THAN", r, 0.66), iris, col(0.035, 0.022, 0.015))   # dark rim / sclera
    c = b.mix(b.math("LESS_THAN", rp, 0.24), c, col(0.004, 0.003, 0.003))      # pupil
    b.set(bsdf.inputs["Base Color"], c)
    b.set(bsdf.inputs["Roughness"], 0.35)
    b.set(bsdf.inputs["Coat Weight"], 1.0)
    b.set(bsdf.inputs["Coat Roughness"], 0.03)
    b.set(bsdf.inputs["Coat IOR"], 1.38)
    return mat

def make_ground_material():
    mat = bpy.data.materials.new("riverbank")
    b = NB(mat)
    out = b.n("ShaderNodeOutputMaterial")
    bsdf = b.n("ShaderNodeBsdfPrincipled")
    b.nt.links.new(bsdf.outputs[0], out.inputs[0])
    tc = b.n("ShaderNodeTexCoord")
    p = tc.outputs["Object"]
    big = b.n("ShaderNodeTexNoise", Vector=p, Scale=0.35, Detail=4.0)
    mid = b.n("ShaderNodeTexNoise", Vector=p, Scale=3.0, Detail=8.0, Roughness=0.6)
    fine = b.n("ShaderNodeTexNoise", Vector=p, Scale=40.0, Detail=6.0)
    pebv = b.n("ShaderNodeTexVoronoi", Vector=p, Scale=22.0)
    wet = b.math("GREATER_THAN", b.math("ADD", big.outputs["Fac"], b.math("MULTIPLY", mid.outputs["Fac"], 0.25)), 0.62)
    silt = b.mix(mid.outputs["Fac"], col(0.13, 0.10, 0.072), col(0.21, 0.17, 0.125))
    c = b.mix(b.math("MULTIPLY", wet, 0.8), silt, col(0.075, 0.058, 0.045))
    peb = b.math("LESS_THAN", pebv.outputs["Distance"], 0.16)
    pebc = b.mix(fine.outputs["Fac"], col(0.12, 0.11, 0.10), col(0.22, 0.20, 0.18))
    c = b.mix(b.math("MULTIPLY", peb, b.math("GREATER_THAN", mid.outputs["Fac"], 0.55)), c, pebc)
    # fallen leaves: sparse warm patches
    lv = b.n("ShaderNodeTexVoronoi", Vector=p, Scale=9.0)
    leaf = b.math("MULTIPLY", b.math("LESS_THAN", lv.outputs["Distance"], 0.09), b.math("GREATER_THAN", big.outputs["Fac"], 0.47))
    c = b.mix(b.math("MULTIPLY", leaf, b.math("SUBTRACT", 1.0, wet)), c, col(0.30, 0.15, 0.05))
    b.set(bsdf.inputs["Base Color"], c)
    b.set(bsdf.inputs["Roughness"], b.mixf(wet, 0.92, 0.32))
    hgt = b.math("ADD", b.math("MULTIPLY", fine.outputs["Fac"], 0.5), b.math("MULTIPLY", mid.outputs["Fac"], 1.0))
    hgt = b.math("ADD", hgt, b.math("MULTIPLY", peb, b.math("GREATER_THAN", mid.outputs["Fac"], 0.55)))
    bump = b.n("ShaderNodeBump", Strength=0.5, Distance=0.01)
    b.set(bump.inputs["Height"], hgt)
    b.set(bsdf.inputs["Normal"], bump.outputs["Normal"])
    return mat

# =====================================================================================
#  Scene: riverbank set, light, cameras
# =====================================================================================
def make_mesh(name, V, Q, uv=None, uv_name="UVMap"):
    """Q: (n,4) int array or list of index tuples of any size."""
    if isinstance(Q, np.ndarray):
        loops = Q.ravel(); sizes = np.full(len(Q), Q.shape[1])
    else:
        loops = np.concatenate([np.asarray(f) for f in Q]); sizes = np.array([len(f) for f in Q])
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(V))
    me.vertices.foreach_set("co", np.asarray(V, np.float32).ravel())
    me.loops.add(len(loops))
    me.loops.foreach_set("vertex_index", loops.astype(np.int32))
    me.polygons.add(len(sizes))
    starts = np.concatenate([[0], np.cumsum(sizes)[:-1]])
    me.polygons.foreach_set("loop_start", starts.astype(np.int32))
    me.update(calc_edges=True)
    if uv is not None:
        lay = me.uv_layers.new(name=uv_name)
        lay.data.foreach_set("uv", np.asarray(uv, np.float32)[loops].ravel())
    return me

def vertex_normals(V, Q):
    N = np.zeros_like(V)
    for i in range(4):
        a, b, c = Q[:, i], Q[:, (i + 1) % 4], Q[:, (i + 3) % 4]
        n = np.cross(V[b] - V[a], V[c] - V[a])
        np.add.at(N, a, n)
    return N / np.maximum(_len(N), 1e-12)[:, None]

def make_world(scene):
    w = bpy.data.worlds.new("overcast_bank")
    scene.world = w
    b = NB(w)
    out = b.n("ShaderNodeOutputWorld")
    bg = b.n("ShaderNodeBackground")
    tc = b.n("ShaderNodeTexCoord")
    sep = b.n("ShaderNodeSeparateXYZ")
    b.set(sep.inputs[0], tc.outputs["Generated"])
    c = b.mix(b.math("POWER", b.math("MAXIMUM", sep.outputs[2], 0.0), 0.6), col(0.62, 0.64, 0.62), col(0.30, 0.42, 0.62))
    b.set(bg.inputs["Color"], c)
    b.set(bg.inputs["Strength"], 0.8)
    b.nt.links.new(bg.outputs[0], out.inputs[0])

def make_footprints(wk, coll):
    """Wet prints pressed into the mud wherever a foot was planted; each appears at its
    touchdown frame (a frame-driven shader compares against a per-face attribute)."""
    V, F, td = [], [], []
    def blob(cx, cy, rx, ry, ang, frame, n=14):
        base = len(V)
        V.append((cx, cy, 0.0012)); td.append(frame)
        for i in range(n):
            a = 2 * math.pi * i / n
            x, y = rx * math.cos(a), ry * math.sin(a)
            V.append((cx + x * math.cos(ang) - y * math.sin(ang), cy + x * math.sin(ang) + y * math.cos(ang), 0.0012))
            td.append(frame)
        for i in range(n):
            F.append((base, base + 1 + i, base + 1 + (i + 1) % n))
    for (leg, _), (frame, H, kind, side) in wk.prints.items():
        if kind == "fore":
            cx = H.x + 0.03
            blob(cx, H.y, 0.055, 0.05, 0, frame)
            for dy in (-0.03, 0.0, 0.03):
                blob(cx + 0.085, H.y + dy * 1.3, 0.028, 0.008, 0.25 * dy / 0.03, frame)
        else:
            cx = H.x + 0.025
            blob(cx, H.y, 0.048, 0.04, 0, frame)
            for dy in (-0.027, -0.009, 0.009, 0.027):
                blob(cx + 0.06 - abs(dy) * 0.5, H.y + dy * 1.3, 0.012, 0.011, 0, frame)
    if not V:
        return None
    me = make_mesh("prints", np.array(V), [tuple(f) for f in F])
    a = me.attributes.new("touchdown", "FLOAT", "POINT")
    a.data.foreach_set("value", np.array(td, np.float32))
    mat = bpy.data.materials.new("wet_print")
    b = NB(mat)
    out = b.n("ShaderNodeOutputMaterial"); bs = b.n("ShaderNodeBsdfPrincipled"); tr = b.n("ShaderNodeBsdfTransparent")
    mix = b.n("ShaderNodeMixShader")
    now = b.n("ShaderNodeValue", _name="frame_now")
    d = now.outputs[0].driver_add("default_value")
    d.driver.type = "SCRIPTED"; d.driver.expression = "frame"
    shown = b.math("GREATER_THAN", b.math("SUBTRACT", now.outputs[0], b.attr("touchdown").outputs["Fac"]), -0.5)
    b.set(mix.inputs[0], shown)
    b.nt.links.new(tr.outputs[0], mix.inputs[1]); b.nt.links.new(bs.outputs[0], mix.inputs[2])
    b.nt.links.new(mix.outputs[0], out.inputs[0])
    b.set(bs.inputs["Base Color"], col(0.045, 0.034, 0.026))
    b.set(bs.inputs["Roughness"], 0.22)
    me.materials.append(mat)
    ob = bpy.data.objects.new("prints", me)
    coll.objects.link(ob)
    ob.visible_shadow = False
    log("footprints:", len(wk.prints))
    return ob

def make_set(scene, coll):
    gm = make_ground_material()
    # flat floodplain mud where it walks
    n = 2
    V = np.array([[-15, -15, 0], [25, -15, 0], [25, 15, 0], [-15, 15, 0]], float)
    me = make_mesh("floodplain", V, np.array([[0, 1, 2, 3]]))
    me.materials.append(gm)
    g = bpy.data.objects.new("floodplain", me); coll.objects.link(g)
    # the bank behind, riddled with burrow mouths
    xs = np.linspace(-15, 25, 161); ys = np.linspace(2.0, 14.0, 49)
    X, Y = np.meshgrid(xs, ys, indexing="ij")
    rise = smoothstep(2.6, 6.0, Y) * 1.5 + smoothstep(6.0, 12.0, Y) * 1.2
    Z = rise * (1 + 0.25 * np.sin(X * 0.45) + 0.12 * np.sin(X * 1.3 + 2)) - 0.02
    for bx in (1.3, 4.9, 8.2):                               # burrow entrances
        d = np.sqrt(((X - bx) / 0.32) ** 2 + ((Y - 4.4) / 0.25) ** 2)
        Z -= 0.28 * np.exp(-d ** 2 * 1.5)
    Vb = np.stack([X, Y, Z], -1).reshape(-1, 3)
    nx, ny = len(xs), len(ys)
    ii, jj = np.meshgrid(np.arange(nx - 1), np.arange(ny - 1), indexing="ij")
    a = (ii * ny + jj).ravel()
    Qb = np.stack([a, a + ny, a + ny + 1, a + 1], 1)
    meb = make_mesh("bank", Vb, Qb)
    meb.shade_smooth()
    meb.materials.append(gm)
    bank = bpy.data.objects.new("bank", meb); coll.objects.link(bank)
    # grass and sedge on the bank (hair particles)
    vg = bank.vertex_groups.new(name="grass")
    dens = smoothstep(2.4, 3.4, Vb[:, 1]) * (0.55 + 0.45 * np.sin(Vb[:, 0] * 0.9) ** 2)
    for i, dv in enumerate(dens):
        if dv > 0.01:
            vg.add([i], float(dv), "REPLACE")
    gmat = bpy.data.materials.new("sedge")
    nb = NB(gmat)
    out = nb.n("ShaderNodeOutputMaterial"); bs = nb.n("ShaderNodeBsdfPrincipled")
    hi = nb.n("ShaderNodeHairInfo")
    cc = nb.mix(hi.outputs["Intercept"], col(0.05, 0.06, 0.02), col(0.32, 0.30, 0.12))
    cc = nb.mix(nb.math("MULTIPLY", hi.outputs["Random"], 0.6), cc, col(0.30, 0.22, 0.10))
    nb.set(bs.inputs["Base Color"], cc); nb.set(bs.inputs["Roughness"], 0.6)
    nb.nt.links.new(bs.outputs[0], out.inputs[0])
    meb.materials.append(gmat)
    ps = bank.modifiers.new("sedge", "PARTICLE_SYSTEM").particle_system
    pset = ps.settings
    pset.type = "HAIR"; pset.count = 6000; pset.hair_length = 0.42
    pset.use_advanced_hair = True
    pset.material_slot = "sedge"
    pset.child_type = "INTERPOLATED"; pset.child_percent = 7; pset.rendered_child_count = 7
    pset.child_length = 0.85; pset.child_length_threshold = 0.4
    pset.roughness_endpoint = 0.12; pset.roughness_2 = 0.05
    pset.clump_factor = 0.5
    pset.root_radius = 1.0; pset.tip_radius = 0.0; pset.radius_scale = 0.006
    pset.normal_factor = 1.0; pset.factor_random = 0.25
    ps.vertex_group_density = "grass"
    ps.vertex_group_length = "grass"
    # freeze the sedge into a static curves object (a live particle system re-syncs every frame)
    try:
        with bpy.context.temp_override(object=bank, active_object=bank, selected_objects=[bank], selected_editable_objects=[bank]):
            bpy.ops.curves.convert_from_particle_system()
        for o in bpy.data.objects:
            if o.type == "CURVES" and o.name.startswith("sedge"):
                for c in o.users_collection:
                    c.objects.unlink(o)
                coll.objects.link(o)
                o.data.materials.clear()
                o.data.materials.append(gmat)
        bank.modifiers.remove(bank.modifiers["sedge"])
    except Exception as e:
        log("sedge left as particles:", e)
    # a few river stones in the mud
    rng = np.random.default_rng(7)
    sm = bpy.data.materials.new("stone")
    nb = NB(sm); out = nb.n("ShaderNodeOutputMaterial"); bs = nb.n("ShaderNodeBsdfPrincipled")
    nz = nb.n("ShaderNodeTexNoise", Scale=12.0, Detail=6.0)
    nb.set(bs.inputs["Base Color"], nb.mix(nz.outputs["Fac"], col(0.07, 0.065, 0.06), col(0.17, 0.16, 0.145)))
    nb.set(bs.inputs["Roughness"], 0.7); nb.nt.links.new(bs.outputs[0], out.inputs[0])
    for i in range(22):
        x = rng.uniform(-3, 10); y = rng.choice([-1, 1]) * rng.uniform(0.9, 2.4)
        if y > 0 and y > 2.2:
            continue
        r = rng.uniform(0.04, 0.16)
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=3, radius=r)
        for v in bm.verts:
            v.co.x *= rng.uniform(1.0, 1.6); v.co.z *= rng.uniform(0.45, 0.7)
            v.co += v.co.normalized() * r * 0.12 * math.sin(v.co.x * 40 + v.co.y * 30)
        smesh = bpy.data.meshes.new("stone"); bm.to_mesh(smesh); bm.free()
        smesh.shade_smooth(); smesh.materials.append(sm)
        so = bpy.data.objects.new("stone", smesh); so.location = (x, y, -r * 0.15)
        so.rotation_euler = (0, 0, rng.uniform(0, 6.28)); coll.objects.link(so)
    # light: high-latitude afternoon sun and a soft sky
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy = 3.4; sun.data.color = (1.0, 0.93, 0.82); sun.data.angle = math.radians(2.5)
    sun.rotation_euler = (math.radians(52), 0, math.radians(-38))
    coll.objects.link(sun)
    make_world(scene)

def look(cam, loc, target):
    cam.location = Vector(loc)
    cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()

def make_cameras(scene, coll):
    """Two tracking cameras for the film (side, then three-quarter) and one for the still."""
    cams = {}
    def new_cam(name, lens):
        c = bpy.data.objects.new(name, bpy.data.cameras.new(name))
        c.data.lens = lens; c.data.sensor_width = 36
        c.data.clip_start = 0.05; c.data.clip_end = 200
        coll.objects.link(c)
        cams[name] = c
        return c
    side = new_cam("cam_side", 42)
    tq = new_cam("cam_threequarter", 45)
    still = new_cam("cam_still", 70)
    # cameras glide along with the animal, a little slower than it, so it moves through frame
    mid = (FRAME_START + FRAME_END) / 2
    for f in range(FRAME_START, FRAME_END + 1):
        t = (f - FRAME_START) / FPS
        xa = SPEED * t
        if f <= mid + 1:
            ts = (f - FRAME_START) / FPS
            xc = 0.2 + SPEED * 0.9 * ts
            look(side, (xc, -3.25, 0.6), (xc, 0.0, 0.36))
            side.keyframe_insert("location", frame=f); side.keyframe_insert("rotation_euler", frame=f)
        if f >= mid - 1:
            ts = (f - mid) / FPS
            x0 = SPEED * (mid - FRAME_START) / FPS
            xc = x0 + 0.22 + SPEED * 0.92 * ts
            look(tq, (xc + 2.15, -2.35, 0.95), (xc - 0.05, 0.0, 0.34))
            tq.keyframe_insert("location", frame=f); tq.keyframe_insert("rotation_euler", frame=f)
    m1 = scene.timeline_markers.new("side", frame=FRAME_START); m1.camera = side
    m2 = scene.timeline_markers.new("threequarter", frame=int(mid) + 1); m2.camera = tq
    scene.camera = side
    return cams

# =====================================================================================
#  Simple per-vertex colour (for the glTF export, which cannot carry node textures)
# =====================================================================================
def baked_vertex_colors(me):
    g = lambda k: np.array([d.value for d in me.attributes["p_" + k].data])
    A = {k: g(k) for k in ("dors", "belly", "stripe", "bars", "stock", "mud", "mask", "muzzle", "chin", "ear", "claw", "nose", "mouth", "eye")}
    def mix(f, a, b):
        return a + (np.asarray(b) - a) * f[:, None]
    c = np.tile(np.array([0.165, 0.105, 0.062]), (len(A["dors"]), 1))
    c = mix(A["dors"], c, (0.075, 0.048, 0.032))
    c = mix(A["belly"] * 0.9, c, (0.36, 0.28, 0.19))
    c = mix(A["bars"] * 0.55, c, (0.30, 0.25, 0.185))
    c = mix(A["stripe"] * 0.8, c, (0.04, 0.03, 0.025))
    c = mix(A["stock"] * 0.85, c, (0.05, 0.04, 0.032))
    c = mix(A["muzzle"] * 0.7, c, (0.36, 0.30, 0.24))
    c = mix(A["chin"] * 0.6, c, (0.34, 0.28, 0.22))
    c = mix(A["mask"] * 0.9, c, (0.03, 0.024, 0.02))
    c = mix(A["ear"] * 0.7, c, (0.06, 0.045, 0.038))
    c = mix(A["mouth"], c, (0.05, 0.035, 0.03))
    c = mix(A["mud"] * 0.6, c, (0.20, 0.155, 0.11))
    c = mix(A["claw"], c, (0.035, 0.03, 0.028))
    c = mix(A["nose"], c, (0.16, 0.10, 0.095))
    c = mix(A["eye"], c, (0.25, 0.13, 0.04))
    ca = me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    rgba = np.concatenate([c, np.ones((len(c), 1))], 1).astype(np.float32)
    ca.data.foreach_set("color", rgba.ravel())
    return ca

# =====================================================================================
#  Build
# =====================================================================================
def build_creature(scene, h):
    coll = bpy.data.collections.new("creature")
    scene.collection.children.link(coll)
    field = build_field()
    cache = os.environ.get("CR_MESH_CACHE")          # development shortcut only
    if cache and os.path.exists(cache):
        z = np.load(cache); V, Q = z["V"], z["Q"]
    else:
        Fg, lo = sample_grid(field, h)
        V, Q = surface_nets(Fg, lo, h)
        del Fg
        log("surface nets: %d verts %d quads" % (len(V), len(Q)))
        V = project_to_surface(field, V, h, iters=3)
        V = relax(V, Q, field, h, iters=2, lam=0.45)
        if cache:
            np.savez(cache, V=V, Q=Q)
    log("skin surface ready")
    deform = [n for n, (a, b, p, d) in SKEL.items() if d]
    keep, W, A, prims = compute_weights(field, V, Q, deform)
    log("weights computed")
    n_body = len(V)
    Ve, Fe, UVe = add_eyes()
    Vall = np.concatenate([V, Ve])
    Qall = [tuple(q) for q in Q.tolist()] + [tuple(np.asarray(f) + n_body) for f in Fe]
    uv = np.concatenate([np.zeros((n_body, 2)), UVe])
    hi = deform.index("head")
    keep = np.concatenate([keep, np.tile([hi, 0, 0, 0], (len(Ve), 1))])
    W = np.concatenate([W, np.tile([1.0, 0, 0, 0], (len(Ve), 1))])
    me = make_mesh("bankdelver", Vall, Qall, uv=uv, uv_name="eyeuv")
    me.shade_smooth()
    N = np.concatenate([vertex_normals(V, Q), np.zeros((len(Ve), 3)) + (0, 0, 1)])
    paint(me, Vall, N, A, prims, (keep, W), deform, n_body)
    skin = make_skin_material(); eye = make_eye_material()
    me.materials.append(skin); me.materials.append(eye)
    mi = np.zeros(len(Qall), np.int32); mi[len(Q):] = 1
    me.polygons.foreach_set("material_index", mi)
    body = bpy.data.objects.new("bankdelver", me)
    coll.objects.link(body)
    arm = build_armature()
    for c in arm.users_collection:
        c.objects.unlink(arm)
    coll.objects.link(arm)
    assign_weights(body, keep, W, deform)
    body.parent = arm
    md = body.modifiers.new("armature", "ARMATURE"); md.object = arm
    log("rig bound")
    act, wk = bake_walk(arm, list(range(FRAME_START, FRAME_END + 1)))
    return coll, body, arm, wk

GPU_SETUP = ("import bpy;p=bpy.context.preferences.addons['cycles'].preferences;p.compute_device_type='CUDA';"
             "p.get_devices();[setattr(d,'use',d.type=='CUDA') for d in p.devices];bpy.context.scene.cycles.device='GPU'")

def render_film(scene, frames_dir, samples, workers=2, last=None, budget=None):
    """Render the film with `workers` Blender processes on interleaved frames, so one
    process's CPU work (scene sync, BVH, PNG) overlaps another's GPU work.  Each worker
    watches a deadline and trades samples / motion blur for time if the GPU is slow."""
    os.makedirs(frames_dir, exist_ok=True)
    for f in os.listdir(frames_dir):
        os.remove(os.path.join(frames_dir, f))
    scene.render.resolution_x, scene.render.resolution_y = 1280, 720
    scene.render.resolution_percentage = 100
    scene.cycles.samples = samples
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.compression = 15
    scene.render.use_persistent_data = True
    mat = bpy.data.materials.get("hide")
    if mat and "sss_amount" in mat.node_tree.nodes:
        mat.node_tree.nodes["sss_amount"].outputs[0].default_value = 0.0   # not visible at 720p; saves time
    path = os.path.join(TMP, "film.blend")
    bpy.ops.wm.save_as_mainfile(filepath=path, copy=True)
    end = last or FRAME_END
    t0 = time.time()
    deadline = t0 + (budget if budget else 1e9)
    procs = []
    for w in range(workers):
        cmd = [bpy.app.binary_path, "--background", "--factory-startup", path, "--python", os.path.abspath(__file__), "--",
               "--worker", str(w), "--workers", str(workers), "--first", str(FRAME_START), "--last", str(end),
               "--frames-dir", frames_dir, "--deadline", str(deadline), "--samples", str(samples)]
        procs.append(subprocess.Popen(cmd, stdout=open(os.path.join(TMP, "worker%d.log" % w), "w"), stderr=subprocess.STDOUT))
    for p in procs:
        p.wait()
    n = len([f for f in os.listdir(frames_dir) if f.endswith(".png")])
    log("film rendered: %d frames in %.0fs" % (n, time.time() - t0))
    if n < end - FRAME_START + 1:
        # anything a worker could not finish is rendered here, quickly
        scene.cycles.samples = 8
        scene.render.use_motion_blur = False
        for f in range(FRAME_START, end + 1):
            p = os.path.join(frames_dir, "f_%04d.png" % f)
            if not os.path.exists(p):
                scene.frame_set(f)
                scene.render.filepath = p
                bpy.ops.render.render(write_still=True)

def film_worker():
    w, nw = int(arg("--worker", 0, int)), int(arg("--workers", 1, int))
    first, last = int(arg("--first", 1, int)), int(arg("--last", FRAME_END, int))
    fd, deadline = arg("--frames-dir"), float(arg("--deadline", 1e12, float))
    samples = int(arg("--samples", 32, int))
    scene = bpy.context.scene
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "CUDA"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == "CUDA"
    scene.cycles.device = "GPU"
    frames = list(range(first + w, last + 1, nw))
    last_dt = None
    for i, f in enumerate(frames):
        t = time.time()
        left = len(frames) - i
        # sampling time per frame is capped by what is left of the budget
        scene.cycles.time_limit = max(1.0, 0.7 * (deadline - t) / max(left, 1))
        if last_dt is not None and i >= 2 and t + last_dt * left > deadline and scene.cycles.samples > 8:
            scene.cycles.samples = max(8, scene.cycles.samples // 2)        # behind schedule: cheaper frames
            if scene.cycles.samples <= 16:
                scene.render.use_motion_blur = False
        scene.frame_set(f)
        scene.render.filepath = os.path.join(fd, "f_%04d.png" % f)
        bpy.ops.render.render(write_still=True)
        last_dt = time.time() - t
        print("worker %d frame %d %.1fs samples %d" % (w, f, last_dt, scene.cycles.samples), flush=True)

def encode(frames_dir, out):
    ff = shutil.which("ffmpeg")
    cmd = [ff, "-y", "-loglevel", "error", "-framerate", str(FPS), "-start_number", str(FRAME_START),
           "-i", os.path.join(frames_dir, "f_%04d.png"), "-c:v", "libx264", "-preset", "slow", "-crf", "18",
           "-pix_fmt", "yuv420p", "-r", str(FPS), "-movflags", "+faststart", out]
    subprocess.run(cmd, check=True)

def export_glb(coll, body, arm, path):
    bpy.ops.object.select_all(action="DESELECT")
    for o in coll.objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = arm
    # glTF cannot carry the procedural node textures: swap in a vertex-colour material for export
    ca = baked_vertex_colors(body.data)
    gm = bpy.data.materials.new("hide_gltf")
    b = NB(gm)
    out = b.n("ShaderNodeOutputMaterial"); bs = b.n("ShaderNodeBsdfPrincipled")
    va = b.n("ShaderNodeVertexColor", _layer_name="Col")
    b.set(bs.inputs["Base Color"], va.outputs["Color"]); b.set(bs.inputs["Roughness"], 0.6)
    b.nt.links.new(bs.outputs[0], out.inputs[0])
    old = [s.material for s in body.material_slots]
    for s in body.material_slots:
        s.material = gm
    kw = dict(filepath=path, export_format="GLB", use_selection=True, export_animations=True,
              export_skins=True, export_morph=False, export_apply=False, export_yup=True,
              export_frame_range=True, export_force_sampling=True, export_anim_single_armature=True,
              export_vertex_color="ACTIVE", export_all_vertex_colors=False)
    for _ in range(6):
        try:
            bpy.ops.export_scene.gltf(**kw)
            break
        except TypeError as e:
            msg = str(e)
            bad = [k for k in kw if '"%s"' % k in msg]
            if not bad:
                raise
            for k in bad:
                kw.pop(k)
            log("glTF: dropped option", bad)
    for s, m in zip(body.material_slots, old):
        s.material = m
    body.data.color_attributes.remove(body.data.color_attributes["Col"])
    log("glb written", os.path.getsize(path) // 1024, "KB")

def main():
    h = float(arg("--h", 0.005, float))
    samples = int(arg("--samples", 32, int))
    clean_scene()
    bpy.context.preferences.filepaths.save_version = 0      # no .blend1 backups
    scene = bpy.context.scene
    scene.render.fps = FPS
    scene.frame_start, scene.frame_end = FRAME_START, FRAME_END
    scene.unit_settings.system = "METRIC"
    coll, body, arm, wk = build_creature(scene, h)
    setc = bpy.data.collections.new("riverbank"); scene.collection.children.link(setc)
    make_set(scene, setc)
    cams = make_cameras(scene, setc)
    make_footprints(wk, setc)
    setup_cycles(scene, samples)
    scene.render.use_motion_blur = True
    scene.render.motion_blur_shutter = 0.4
    scene.frame_set(FRAME_START)
    os.makedirs(OUT, exist_ok=True)
    if PREVIEW:
        scene.render.resolution_x, scene.render.resolution_y = 640, 360
        scene.cycles.samples = 24
        for f in [int(v) for v in str(arg("--frames", "1,40,120,160,220,290")).split(",")]:
            scene.frame_set(f)
            scene.camera = cams["cam_side"] if f <= 150 else cams["cam_threequarter"]
            scene.render.filepath = os.path.join(TMP, "pv_%03d.png" % f)
            bpy.ops.render.render(write_still=True)
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(TMP, "preview.blend"))
        return
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "creature.blend"))
    log("blend saved")
    export_glb(coll, body, arm, os.path.join(OUT, "creature.glb"))
    # still
    sf = int(arg("--still-frame", 112, int))
    scene.frame_set(sf)
    stc = cams["cam_still"]
    x = SPEED * (sf - FRAME_START) / FPS
    stc.data.lens = 58
    look(stc, (x + 2.55, -2.75, 0.78), (x + 0.02, 0.0, 0.36))
    stc.data.dof.use_dof = True
    stc.data.dof.focus_distance = (Vector((x + 0.80, -0.07, 0.46)) - stc.location).length
    stc.data.dof.aperture_fstop = 5.6
    scene.render.use_motion_blur = False
    for m in scene.timeline_markers:           # markers would switch the camera back
        m.camera = None
    scene.camera = stc
    scene.render.resolution_x, scene.render.resolution_y = 1600, 1200
    scene.cycles.samples = int(arg("--still-samples", 160, int))
    scene.cycles.time_limit = float(arg("--still-time", 100, float))   # bounded even on a busy GPU
    scene.render.filepath = os.path.join(OUT, "still.png")
    bpy.ops.render.render(write_still=True)
    log("still rendered")
    scene.timeline_markers["side"].camera = cams["cam_side"]
    scene.timeline_markers["threequarter"].camera = cams["cam_threequarter"]
    scene.camera = cams["cam_side"]
    scene.render.use_motion_blur = True
    scene.cycles.time_limit = 0
    stc.data.dof.use_dof = False
    scene.frame_set(FRAME_START)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "creature.blend"))
    if not arg("--no-video", False):
        fd = os.path.join(TMP, "frames")
        # the whole build must stay under 30 minutes: the film gets what is left of 25
        budget = max(240.0, float(arg("--total-budget", 1500, float)) - (time.time() - T0))
        render_film(scene, fd, samples, workers=int(arg("--workers", 2, int)), last=arg("--film-last", None, int),
                    budget=budget)
        encode(fd, os.path.join(OUT, "walk.mp4"))
        log("walk.mp4 written")
    log("done")

if __name__ == "__main__":
    if arg("--worker") is not None:
        film_worker()
    else:
        main()
