"""The fen rootler's body plan. +X is forward, +Y is the animal's left, +Z up, metres."""
import numpy as np

from sdf import Cone, Ellipsoid, axis, eval_points, frame_from_axis

V = lambda *a: np.array(a, dtype=np.float64)


def mirror(p, s):
    return np.array([p[0], p[1] * s, p[2]])


HEAD_PIVOT = V(0.535, 0, 0.545)
HEAD_SCALE = 1.08
_a = np.radians(5.0)
HEAD_ROT = np.array([[np.cos(_a), 0, np.sin(_a)], [0, 1, 0], [-np.sin(_a), 0, np.cos(_a)]])
HEAD_DROP = V(0.0, 0, -0.030)


def H(p):
    """Head-local landmark -> body space (the head is carried low, nose slightly down)."""
    return HEAD_PIVOT + HEAD_ROT @ ((np.asarray(p, float) - HEAD_PIVOT) * HEAD_SCALE) + HEAD_DROP


def HD(d):
    return HEAD_ROT @ np.asarray(d, float)


HS = HEAD_SCALE


# ---------------------------------------------------------------- joints (left side)
FRONT = dict(scap=V(0.19, 0.082, 0.610), shoulder=V(0.305, 0.126, 0.435), elbow=V(0.200, 0.150, 0.292),
             wrist=V(0.262, 0.156, 0.108), toej=V(0.283, 0.160, 0.040), toe=V(0.358, 0.164, 0.016))
HIND = dict(hip=V(-0.280, 0.103, 0.470), knee=V(-0.178, 0.146, 0.302), hock=V(-0.355, 0.144, 0.155),
            toej=V(-0.300, 0.146, 0.040), toe=V(-0.228, 0.149, 0.016))
SPINE = dict(hips=V(-0.26, 0, 0.500), tailbase=V(-0.39, 0, 0.497), s1=V(-0.08, 0, 0.512), s2=V(0.09, 0, 0.520),
             chest=V(0.28, 0, 0.512), n1=V(0.41, 0, 0.512), n2=V(0.535, 0, 0.510), headtip=V(0.69, 0, 0.462))
TAIL = [SPINE['tailbase'], V(-0.490, 0, 0.462), V(-0.592, 0, 0.408), V(-0.692, 0, 0.355), V(-0.785, 0, 0.318),
        V(-0.875, 0, 0.308)]
TAIL_R = [0.082, 0.058, 0.043, 0.031, 0.022, 0.015]

EYE_GUESS = V(0.655, 0.075, 0.556)
EYE_R = 0.0245
EAR_BASE = V(0.565, 0.066, 0.598)
EAR_TIP = V(0.525, 0.128, 0.680)
NOSTRIL = V(0.835, 0.021, 0.434)
LIP = [V(0.636, 0.080, 0.468), V(0.670, 0.070, 0.443), V(0.712, 0.056, 0.424), V(0.750, 0.038, 0.408),
       V(0.780, 0.014, 0.397), V(0.786, 0.0, 0.396)]

# ---------------------------------------------------------------- bone blends along the body axis
_AX_X = np.array([-0.31, -0.17, 0.005, 0.185, 0.345, 0.465, 0.585])
_AX_B = ['hips', 'spine1', 'spine2', 'chest', 'neck1', 'neck2', 'head']
_TL_X = np.array([-0.835, -0.737, -0.640, -0.540, -0.445, -0.350])
_TL_B = ['tail5', 'tail4', 'tail3', 'tail2', 'tail1', 'hips']


def _hats(x, centers, names):
    out = {}
    idx = np.eye(len(centers))
    for i, n in enumerate(names):
        out[n] = np.interp(x, centers, idx[i])
    return out


def axial(P):
    return _hats(P[:, 0], _AX_X, _AX_B)


def tail_axial(P):
    return _hats(P[:, 0], _TL_X, _TL_B)


def body_prims():
    pr = []

    def add(p):
        pr.append(p)
        return p

    def ell(name, c, r, k=0.04, bones=axial, rot=None):
        return add(Ellipsoid(name, c, r, rot=rot, k=k, bones=bones))

    def cone(name, a, b, ra, rb, k=0.03, bones=axial, squash=1.0):
        return add(Cone(name, a, b, ra, rb, squash=squash, k=k, bones=bones))

    # -- torso
    ell('ribcage', V(0.115, 0, 0.435), (0.235, 0.153, 0.185), k=0.06)
    ell('belly', V(-0.055, 0, 0.374), (0.255, 0.164, 0.172), k=0.07)
    ell('pelvis', V(-0.275, 0, 0.470), (0.160, 0.135, 0.130), k=0.07)
    cone('loin', V(-0.24, 0, 0.495), V(0.04, 0, 0.500), 0.105, 0.130, k=0.07)
    ell('hump', V(0.170, 0, 0.577), (0.170, 0.088, 0.105), k=0.065,
        rot=frame_from_axis((1, 0, -0.08)))
    ell('brisket', V(0.285, 0, 0.415), (0.105, 0.108, 0.120), k=0.05)
    # -- neck and throat
    cone('neck', V(0.265, 0, 0.495), H((0.545, 0, 0.528)), 0.132, 0.090, k=0.055)
    cone('nuchal', V(0.19, 0, 0.622), H((0.52, 0, 0.590)), 0.056, 0.035, k=0.055)
    ell('dewlap', V(0.405, 0, 0.385), (0.132, 0.040, 0.096), k=0.05, rot=frame_from_axis((1, 0, 0.24)))
    # -- tail (laterally flattened: it is a paddle when swimming)
    for i in range(len(TAIL) - 1):
        sq = [1.0, 0.86, 0.74, 0.68, 0.70][i]
        cone('tail%d' % (i + 1), TAIL[i], TAIL[i + 1], TAIL_R[i], TAIL_R[i + 1], k=0.03 if i == 0 else 0.004, bones=tail_axial, squash=sq)

    # -- head
    ell('cranium', H((0.600, 0, 0.540)), V(0.098, 0.088, 0.082) * HS, k=0.035, bones='head', rot=HEAD_ROT)
    cone('muzzle', H((0.625, 0, 0.522)), H((0.778, 0, 0.446)), 0.071 * HS, 0.047 * HS, k=0.03, bones='head')
    d = HD((0.89, 0, -0.45))
    ell('disc', H((0.803, 0, 0.432)), V(0.025, 0.056, 0.047) * HS, k=0.012, bones='snout', rot=frame_from_axis(d))
    cone('jaw', H((0.585, 0, 0.462)), H((0.748, 0, 0.392)), 0.052 * HS, 0.025 * HS, k=0.018, bones='jaw')
    ell('chin', H((0.735, 0, 0.392)), V(0.034, 0.028, 0.019) * HS, k=0.015, bones='jaw', rot=HEAD_ROT)
    for s, sd in ((1, 'L'), (-1, 'R')):
        m = lambda *a: H(mirror(V(*a), s))
        ell('cheek.' + sd, m(0.600, 0.058, 0.492), V(0.070, 0.040, 0.062) * HS, k=0.025,
            bones={'head': 0.7, 'jaw': 0.3}, rot=HEAD_ROT)
        ell('lip.' + sd, m(0.752, 0.030, 0.425), V(0.042, 0.027, 0.029) * HS, k=0.014, bones='head', rot=HEAD_ROT)
        cone('brow.' + sd, m(0.622, 0.050, 0.597), m(0.680, 0.057, 0.578), 0.019, 0.011, k=0.028, bones='head')
        cone('lidlow.' + sd, m(0.634, 0.072, 0.530), m(0.680, 0.064, 0.542), 0.012, 0.009, k=0.016, bones='head')
        cone('nasal.' + sd, m(0.69, 0.022, 0.530), m(0.795, 0.022, 0.462), 0.017, 0.016, k=0.028, bones='head')
        # ears: a thick rounded leaf, hollowed below
        a, b = H(mirror(EAR_BASE, s)), H(mirror(EAR_TIP, s))
        ax = b - a
        rot = frame_from_axis(ax, hint=(1.0, 0.35 * s, 0.0))
        ell('ear.' + sd, a + ax * 0.55, (0.064, 0.019, 0.041), k=0.014, bones='ear.' + sd, rot=rot)

        # -- foreleg
        F = {k: mirror(v, s) for k, v in FRONT.items()}
        sh_dir = F['shoulder'] - F['scap']
        ell('scapm.' + sd, mirror(V(0.242, 0.108, 0.505), s), (0.138, 0.052, 0.085), k=0.038,
            bones='scapula.' + sd, rot=frame_from_axis(sh_dir, hint=(0, 1, 0)))
        ell('delt.' + sd, mirror(V(0.298, 0.128, 0.428), s), (0.068, 0.047, 0.066), k=0.025,
            bones={'scapula.' + sd: 0.35, 'upperarm.' + sd: 0.65})
        cone('triceps.' + sd, mirror(V(0.215, 0.116, 0.440), s), mirror(V(0.205, 0.140, 0.300), s), 0.068, 0.042, k=0.022,
             bones={'upperarm.' + sd: 0.65, 'scapula.' + sd: 0.35})
        cone('humerus.' + sd, F['shoulder'], F['elbow'], 0.070, 0.047, k=0.025, bones='upperarm.' + sd)
        cone('radius.' + sd, F['elbow'], F['wrist'], 0.053, 0.030, k=0.022, bones='forearm.' + sd)
        ell('flexor.' + sd, mirror(V(0.224, 0.148, 0.228), s), (0.046, 0.047, 0.076), k=0.022,
            bones='forearm.' + sd, rot=frame_from_axis((0.25, 0, 1.0), hint=(0, 1, 0)))
        ell('carpus.' + sd, F['wrist'] + V(-0.004, 0, 0), (0.037, 0.040, 0.034), k=0.015,
            bones={'forearm.' + sd: 0.3, 'hand.' + sd: 0.7})
        cone('mc.' + sd, F['wrist'], F['toej'] + V(0, 0, 0.006), 0.031, 0.037, k=0.016, bones='hand.' + sd)
        _paw(add, sd, s, F['toej'], 1.0, 'foot_front.' + sd)

        # -- hindleg
        HJ = {k: mirror(v, s) for k, v in HIND.items()}
        ell('haunch.' + sd, mirror(V(-0.250, 0.098, 0.420), s), (0.140, 0.072, 0.112), k=0.042,
            bones={'thigh.' + sd: 0.72, 'hips': 0.28}, rot=frame_from_axis((0.45, 0, -1.0), hint=(0, 1, 0)))
        ell('glute.' + sd, mirror(V(-0.312, 0.078, 0.500), s), (0.100, 0.072, 0.082), k=0.04,
            bones={'hips': 0.75, 'thigh.' + sd: 0.25})
        cone('femur.' + sd, HJ['hip'], HJ['knee'], 0.078, 0.049, k=0.028, bones='thigh.' + sd)
        cone('hamstr.' + sd, mirror(V(-0.368, 0.072, 0.455), s), mirror(V(-0.288, 0.128, 0.272), s), 0.052, 0.033,
             k=0.035, bones={'thigh.' + sd: 0.8, 'hips': 0.2})
        cone('tibia.' + sd, HJ['knee'], HJ['hock'], 0.048, 0.025, k=0.022, bones='shin.' + sd)
        ell('gastroc.' + sd, mirror(V(-0.272, 0.138, 0.262), s), (0.064, 0.040, 0.040), k=0.022, bones='shin.' + sd,
            rot=frame_from_axis((1.0, 0, 0.75), hint=(0, 1, 0)))
        cone('achilles.' + sd, mirror(V(-0.312, 0.138, 0.262), s), HJ['hock'] + V(-0.024, 0, 0.012), 0.020, 0.015,
             k=0.018, bones='shin.' + sd)
        ell('heel.' + sd, HJ['hock'] + V(-0.014, 0, 0.004), (0.028, 0.028, 0.030), k=0.014,
            bones={'shin.' + sd: 0.35, 'metatarsus.' + sd: 0.65})
        cone('mt.' + sd, HJ['hock'], HJ['toej'] + V(0, 0, 0.006), 0.028, 0.034, k=0.016, bones='metatarsus.' + sd)
        _paw(add, sd, s, HJ['toej'], 0.92, 'foot_hind.' + sd)
    return pr


TOE_SPREAD = [(-0.052, 0.055, 0.0185), (-0.019, 0.080, 0.0215), (0.019, 0.083, 0.0215), (0.051, 0.062, 0.0185)]


def toe_points(toej, s, scale):
    """(root, tip, radius) of the four toes of one paw; index 0 is the inner toe."""
    out = []
    for dy, dx, r in TOE_SPREAD:
        root = toej + V(0.004, s * dy * 0.45 * scale, -0.012)
        tip = toej + V(dx * scale, s * dy * 1.12 * scale, 0)
        tip[2] = r * scale * 0.95 - 0.001
        out.append((root, tip, r * scale))
    return out


def _paw(add, sd, s, toej, scale, bone):
    c = toej + V(0.008, 0.001 * s, -0.008)
    add(Ellipsoid('pad.' + bone, c, V(0.047, 0.058, 0.033) * scale, k=0.018, bones=bone))
    for i, (root, tip, r) in enumerate(toe_points(toej, s, scale)):
        add(Cone('toe%d.%s' % (i, bone), root, tip, r * 1.12, r * 0.92, k=0.0065, bones=bone))
    add(Ellipsoid('web.' + bone, toej + V(0.038 * scale, 0, -0.031), V(0.036, 0.062, 0.0085) * scale,
                  k=0.009, bones=bone))


# ---------------------------------------------------------------- surface snapping and carving
def gradient(prims, p, h=0.002):
    g = np.zeros(3)
    for c in range(3):
        d = np.zeros(3)
        d[c] = h
        g[c] = eval_points(prims, (p + d)[None])[0] - eval_points(prims, (p - d)[None])[0]
    return g / max(np.linalg.norm(g), 1e-9)


def snap(prims, p, direction=None):
    """Move p onto the surface; along `direction` (outwards) if given."""
    p = np.array(p, dtype=np.float64)
    if direction is None:
        for _ in range(12):
            f = eval_points(prims, p[None])[0]
            p = p - gradient(prims, p) * f * 0.8
        return p
    d = np.asarray(direction, float)
    d = d / np.linalg.norm(d)
    ts = np.linspace(-0.09, 0.09, 721)
    f = eval_points(prims, p[None] + ts[:, None] * d[None])
    cross = np.nonzero((f[:-1] < 0) & (f[1:] >= 0))[0]
    if len(cross) == 0:
        return p
    i = cross[np.argmin(np.abs(ts[cross]))]
    return p + d * ts[i]


class Features:
    """Positions found on the finished surface, shared by the rig and accessories."""


def carve(prims):
    """Append subtractive shapes (eyes, mouth, nostrils, creases) snapped to the surface."""
    add = list(prims)
    feat = Features()
    feat.eye, feat.eye_n, feat.lip, feat.nostril = {}, {}, {}, {}
    subs = []

    def scone(a, b, r, k):
        subs.append(Cone('cut', a, b, r, r, op='sub', k=k))

    for s, sd in ((1, 'L'), (-1, 'R')):
        look = HD((0.50, 0.84 * s, 0.10))
        look /= np.linalg.norm(look)
        surf = snap(add, H(mirror(EYE_GUESS, s)), look)
        centre = surf - look * (EYE_R * 0.62)
        feat.eye[sd] = centre
        feat.eye_n[sd] = look
        subs.append(Ellipsoid('socket', centre + look * 0.006, (EYE_R * 1.02,) * 3, op='sub', k=0.006))
        # ear hollow faces forward-outward
        a, b = H(mirror(EAR_BASE, s)), H(mirror(EAR_TIP, s))
        rot = frame_from_axis(b - a, hint=(1.0, 0.35 * s, 0.0))
        c = a + (b - a) * 0.60 + rot[:, 1] * 0.022
        subs.append(Ellipsoid('earcup', c, (0.050, 0.018, 0.028), rot=rot, op='sub', k=0.006))
        # nostril: a comma-shaped slit on the rooting disc
        n0 = snap(add, H(mirror(NOSTRIL, s)), HD((0.9, 0.12 * s, -0.42)))
        n1 = snap(add, H(mirror(NOSTRIL, s) + V(-0.006, 0.010 * s, -0.008)), HD((0.9, 0.3 * s, -0.42)))
        feat.nostril[sd] = n0
        scone(n0, n1 - V(0.004, 0, 0), 0.0085, 0.005)
        # mouth line
        pts = []
        for i, p in enumerate(LIP):
            p = H(mirror(p, s))
            front = max(0.0, (i - 2) / 3.0)
            direc = HD((0.15 + front * 0.85, s * (1.0 - front), -0.30))
            pts.append(snap(add, p, direc))
        feat.lip[sd] = pts
        for i in range(len(pts) - 1):
            r = 0.0052 if i < len(pts) - 2 else 0.0042
            scone(pts[i], pts[i + 1], r, 0.0045)
        # soft muscle furrows behind the shoulder blade and ahead of the thigh
        for path, r in (
                ([(0.13, 0.20, 0.585), (0.145, 0.22, 0.47), (0.130, 0.22, 0.350)], 0.0105),
                ([(-0.125, 0.22, 0.535), (-0.140, 0.23, 0.43), (-0.105, 0.22, 0.310)], 0.016),
                ([(0.335, 0.17, 0.560), (0.375, 0.16, 0.475), (0.350, 0.18, 0.395)], 0.011),
        ):
            q = [snap(add, mirror(V(*p), s), V(0.0, s, 0.1)) for p in path]
            q = [p + V(0, s * r * 0.55, 0) for p in q]
            for i in range(len(q) - 1):
                scone(q[i], q[i + 1], r, 0.03)
    return prims + subs, feat


def build_grid(detail=1.0):
    h = 0.0054 / detail
    xs = axis(-0.91, 0.89, h, fine=((0.55, 0.88, 0.0031 / detail), (0.18, 0.40, 0.0046 / detail)))
    ys = axis(-0.245, 0.245, 0.0046 / detail)
    zs = axis(-0.012, 0.735, h * 0.9, fine=((-0.012, 0.075, 0.0037 / detail), (0.34, 0.60, 0.0040 / detail)))
    return xs, ys, zs
