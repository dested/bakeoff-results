"""The walk: a lateral-sequence amble computed analytically and baked to plain bone keys.

Every bone gets a rigid transform "rest -> posed" in armature space for every frame. A planted
paw's transform is a pure translation to a fixed spot on the ground, and the leg is solved
backwards from it, so planted feet cannot slide.
"""
import bpy
import numpy as np
from mathutils import Matrix

import anatomy
from anatomy import FRONT, H, HIND, SPINE, TAIL, V, mirror

FPS = 30
CYCLE = 30                      # frames per stride: the ten-second film is exactly ten loops
CYCLES = 10
LAST_FRAME = CYCLE * CYCLES + 1  # frame 301 repeats frame 1, ten stride lengths further on
T = CYCLE / FPS
SPEED = 0.64                    # m/s
DUTY = 0.66                     # share of the stride each paw is on the ground
STRIDE = SPEED * T

# lateral sequence: left hind, left fore, right hind, right fore
LEGS = {
    'foot_hind.L': dict(phase=0.00, side=1, front=False, x=-0.335, y=0.136, lift=0.070, curl=0.80),
    'foot_front.L': dict(phase=0.21, side=1, front=True, x=0.306, y=0.158, lift=0.072, curl=0.90),
    'foot_hind.R': dict(phase=0.50, side=-1, front=False, x=-0.335, y=0.136, lift=0.070, curl=0.80),
    'foot_front.R': dict(phase=0.71, side=-1, front=True, x=0.306, y=0.158, lift=0.072, curl=0.90),
}

TAU = 2 * np.pi


def _cos(phi, at, harmonics=1):
    return np.cos(TAU * harmonics * (phi - at))


def Rx(a):
    c, s = np.cos(a), np.sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def Ry(a):
    c, s = np.cos(a), np.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def Rz(a):
    c, s = np.cos(a), np.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


def euler(roll=0.0, pitch=0.0, yaw=0.0):
    return Rz(yaw) @ Ry(pitch) @ Rx(roll)


def arc(a, b):
    """Shortest rotation taking direction a to direction b."""
    a = a / np.linalg.norm(a)
    b = b / np.linalg.norm(b)
    v = np.cross(a, b)
    c = a.dot(b)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + K + K @ K / (1 + c)


def rigid(R, rest, posed):
    """4x4 taking rest point `rest` to `posed`, turned by R."""
    M = np.eye(4)
    M[:3, :3] = R
    M[:3, 3] = posed - R @ rest
    return M


def apply(M, p):
    return M[:3, :3] @ p + M[:3, 3]


def rot_about(R, c):
    return rigid(R, c, c)


def shift(v):
    M = np.eye(4)
    M[:3, 3] = v
    return M


def spline(keys, s):
    """Periodic Catmull-Rom through (s, value) keys on [0, 1)."""
    k = np.array([p[0] for p in keys])
    v = np.array([p[1] for p in keys], float)
    n = len(k)
    s = s % 1.0
    i = int(np.searchsorted(k, s, side='right') - 1) % n

    def at(j):
        return k[j % n] + (j // n), v[j % n]

    if s < k[0]:
        s += 1.0
    (k0, v0), (k1, v1), (k2, v2), (k3, v3) = at(i - 1), at(i), at(i + 1), at(i + 2)
    h = k2 - k1
    u = (s - k1) / h
    m1 = (v2 - v0) / (k2 - k0) * h
    m2 = (v3 - v1) / (k3 - k1) * h
    u2, u3 = u * u, u * u * u
    return (2 * u3 - 3 * u2 + 1) * v1 + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * v2 + (u3 - u2) * m2


def _sw(u):
    return DUTY + u * (1 - DUTY)


# angle of the pastern (toe joint -> wrist/hock) from vertical, + = wrist ahead of the toes
PASTERN_FRONT = [(0.0, -14), (0.12, -25), (0.35, -17), (0.52, -5), (DUTY, 24), (_sw(0.28), 46),
                 (_sw(0.60), 22), (_sw(0.84), -9)]
PASTERN_HIND = [(0.0, -28), (0.12, -37), (0.35, -28), (0.52, -16), (DUTY, 7), (_sw(0.28), -6),
                (_sw(0.60), -40), (_sw(0.84), -42)]


def _bump(u, a, b):
    if u <= a or u >= b:
        return 0.0
    return np.sin(np.pi * (u - a) / (b - a)) ** 2


def foot_state(name, t):
    """World position of the toe joint, paw pitch, pastern angle, local phase."""
    L = LEGS[name]
    s = (t / T - L['phase']) % 1.0
    rest_z = 0.040
    touchdown_x = SPEED * (t - s * T) + L['x'] + STRIDE * DUTY / 2
    y = L['side'] * L['y']
    if s < DUTY:
        J = V(touchdown_x, y, rest_z)
        theta = 0.0
    else:
        u = (s - DUTY) / (1 - DUTY)
        q = u ** 4 * (35 - 84 * u + 70 * u * u - 20 * u ** 3)  # off and down near-vertically
        lift = max(0.0, np.sin(np.pi * u ** 0.8)) ** 1.25
        J = V(touchdown_x + STRIDE * q, y - L['side'] * 0.012 * np.sin(np.pi * u) ** 2,
              rest_z + L['lift'] * lift)
        theta = L['curl'] * _bump(u, 0.0, 0.74) - 0.17 * _bump(u, 0.60, 1.0)
    psi = np.radians(spline(PASTERN_FRONT if L['front'] else PASTERN_HIND, s))
    return J, theta, psi, s


class Followers:
    """Cycle-sampled, smoothed driver signals for the shoulder blades."""

    def __init__(self, n=256):
        self.n = n
        self.sig = {}
        for name, L in LEGS.items():
            if not L['front']:
                continue
            x, load = np.zeros(n), np.zeros(n)
            for i in range(n):
                t = i / n * T
                J, _, _, s = foot_state(name, t)
                x[i] = J[0] - SPEED * t - L['x']
                load[i] = np.sin(np.pi * s / DUTY) if s < DUTY else -0.25 * np.sin(np.pi * (s - DUTY) / (1 - DUTY))
            self.sig[name] = (self._blur(x, 0.030), self._blur(load, 0.040))

    def _blur(self, a, sigma):
        n = len(a)
        d = np.minimum(np.arange(n), n - np.arange(n)) / n
        k = np.exp(-0.5 * (d / sigma) ** 2)
        k /= k.sum()
        return np.real(np.fft.ifft(np.fft.fft(a) * np.fft.fft(k)))

    def get(self, name, phi):
        x, load = self.sig[name]
        i = phi * self.n
        i0 = int(np.floor(i)) % self.n
        f = i - np.floor(i)
        i1 = (i0 + 1) % self.n
        return x[i0] * (1 - f) + x[i1] * f, load[i0] * (1 - f) + load[i1] * f


def solve_two_bone(S, W, l1, l2, pole):
    d = np.linalg.norm(W - S)
    ratio = d / (l1 + l2)
    d = min(max(d, abs(l1 - l2) * 1.02), (l1 + l2) * 0.9985)
    n = (W - S) / np.linalg.norm(W - S)
    a = (l1 * l1 - l2 * l2 + d * d) / (2 * d)
    h = np.sqrt(max(l1 * l1 - a * a, 0.0))
    p = pole - n * pole.dot(n)
    p /= np.linalg.norm(p)
    return S + n * a + p * h, S + n * d, ratio


class Walker:
    def __init__(self, feat):
        self.feat = feat
        self.follow = Followers()
        self.max_reach = {}

    def pose(self, t, life=None):
        """{bone: 4x4 rest->posed} at time t seconds. `life` adds non-cyclic acting."""
        life = life or {}
        g = lambda k: life.get(k, 0.0)
        phi = (t / T) % 1.0
        M = {}
        fwd = SPEED * t
        base = V(fwd, 0, 0)
        M['root'] = shift(base)

        lh_mid = DUTY / 2
        lf_mid = LEGS['foot_front.L']['phase'] + DUTY / 2
        # pelvis and ribcage: vault over each pair of legs, sway onto the support, roll, yaw
        off_h = V(0.007 * _cos(phi, 0.10, 2), 0.024 * _cos(phi, lh_mid), -0.014 + 0.010 * _cos(phi, lh_mid, 2))
        off_c = V(0.006 * _cos(phi, 0.34, 2), 0.017 * _cos(phi, lf_mid), -0.021 + 0.008 * _cos(phi, lf_mid, 2))
        rot_h = V(0.062 * _cos(phi, lh_mid), 0.010 * _cos(phi, 0.12, 2), -0.078 * _cos(phi, 0.0))
        rot_c = V(0.048 * _cos(phi, lf_mid), 0.009 * _cos(phi, 0.36, 2), -0.052 * _cos(phi, LEGS['foot_front.L']['phase']))
        spine = {}
        for name, a, cx, cz in (('hips', 0.0, -0.28, 0.49), ('spine1', 0.23, -0.17, 0.505),
                                ('spine2', 0.62, 0.005, 0.515), ('chest', 1.0, 0.185, 0.516)):
            off = off_h * (1 - a) + off_c * a
            r = rot_h * (1 - a) + rot_c * a
            c = V(cx, 0, cz)
            M[name] = rigid(euler(*r), c, c + base + off)
            spine[name] = M[name]

        # neck and head: partly steadied against the body, nodding after each forefoot lands
        nod1 = 0.034 * _cos(phi, 0.43, 2)
        nod2 = 0.020 * _cos(phi, 0.54, 2)
        sniff = 0.012 * np.sin(TAU * 4 * phi)
        R1 = euler(rot_c[0] * 0.55, rot_c[1] * 0.4 + nod1 + g('neck_pitch') * 0.5,
                   rot_c[2] * 0.45 + 0.022 * _cos(phi, 0.62) + g('look_yaw') * 0.34)
        R2 = euler(rot_c[0] * 0.3 + g('look_roll') * 0.3, nod1 * 0.45 + nod2 + g('neck_pitch'),
                   rot_c[2] * 0.2 + 0.022 * _cos(phi, 0.70) + g('look_yaw') * 0.72)
        R3 = euler(rot_c[0] * 0.15 + g('look_roll'), -nod1 * 0.65 + nod2 * 0.8 + sniff + g('neck_pitch') + g('head_pitch'),
                   -0.012 * _cos(phi, 0.3) + g('look_yaw'))
        p1 = apply(M['chest'], SPINE['chest'])
        M['neck1'] = rigid(R1, SPINE['chest'], p1)
        M['neck2'] = rigid(R2, SPINE['n1'], apply(M['neck1'], SPINE['n1']))
        M['head'] = rigid(R3, SPINE['n2'], apply(M['neck2'], SPINE['n2']))

        chew = max(0.0, np.sin(TAU * 2 * phi)) ** 2
        M['jaw'] = M['head'] @ rot_about(Ry(0.075 * chew + g('jaw')), H((0.575, 0, 0.480)))
        twitch = np.sin(TAU * 4 * phi + 0.6) * (0.5 + 0.5 * _cos(phi, 0.2))
        M['snout'] = M['head'] @ rot_about(euler(0, 0.14 * twitch, 0.065 * np.sin(TAU * 2 * phi)),
                                           H((0.745, 0, 0.462)))
        for s, sd in ((1, 'L'), (-1, 'R')):
            base_ear = H(mirror(anatomy.EAR_BASE, s))
            flap = 0.17 * _cos(phi, 0.52 + 0.03 * s, 2) + 0.07 * _cos(phi, 0.2)
            M['ear.' + sd] = M['head'] @ rot_about(euler(s * (0.04 * _cos(phi, 0.6, 2) + g('ear_out_' + sd)),
                                                         flap * 0.8 + g('ear_back_' + sd),
                                                         s * g('ear_back_' + sd) * 0.6), base_ear)
            e, n = self.feat.eye[sd], self.feat.eye_n[sd]
            M['eye.' + sd] = M['head'] @ rot_about(euler(0, g('eye_pitch'), g('eye_yaw')), e)
            axis = np.cross(V(0, 0, 1), n)
            axis /= np.linalg.norm(axis)
            blink = g('blink')
            for lid, ang in (('lid_up.' + sd, 0.78 * blink), ('lid_lo.' + sd, -0.36 * blink)):
                K = np.array([[0, -axis[2], axis[1]], [axis[2], 0, -axis[0]], [-axis[1], axis[0], 0]])
                R = np.eye(3) + np.sin(ang) * K + (1 - np.cos(ang)) * K @ K
                M[lid] = M['head'] @ rot_about(R, e)

        # soft, trailing parts
        M['belly'] = M['spine2'] @ shift(V(0.004 * _cos(phi, lh_mid + 0.3, 2), 0.022 * _cos(phi, lh_mid + 0.17),
                                           -0.025 * _cos(phi, lh_mid + 0.19, 2)))
        M['dewlap'] = M['neck1'] @ rot_about(euler(0.085 * _cos(phi, lf_mid + 0.2), 0.065 * _cos(phi, 0.52, 2), 0),
                                             V(0.385, 0, 0.445))
        breath = 0.5 - 0.5 * np.cos(TAU * (phi - 0.2))
        c = V(0.10, 0, 0.44)
        S = np.eye(4)
        S[0, 0] = 1 + 0.012 * breath
        S[1, 1] = 1 + 0.045 * breath
        S[2, 2] = 1 + 0.015 * breath
        M['ribs'] = M['spine2'] @ shift(c) @ S @ shift(-c)

        # tail: a travelling wave that lags the pelvis
        parent = M['hips']
        R = M['hips'][:3, :3]
        lift = [0.26, 0.09, -0.07, -0.19, -0.26]
        for i in range(5):
            yaw = (0.070 + 0.034 * i) * _cos(phi, 0.16 + 0.095 * i)
            pit = (0.040 + 0.024 * i) * _cos(phi, 0.44 + 0.115 * i, 2) - lift[i] * 0.6 + g('tail_lift') * (1 if i < 2 else 0.3)
            R = R @ euler(0, pit, yaw)
            name = 'tail%d' % (i + 1)
            M[name] = rigid(R, TAIL[i], apply(parent, TAIL[i]))
            parent = M[name]

        for s, sd in ((1, 'L'), (-1, 'R')):
            self._foreleg(M, t, phi, s, sd)
            self._hindleg(M, t, s, sd)
            self._flanks(M, t, s, sd)
        return M

    def _flanks(self, M, t, s, sd):
        """The belly wall tucks in ahead of a thigh swinging forward or behind an elbow swinging back."""
        for bone, leg, sign, parent in (('flank_front.' + sd, 'foot_front.' + sd, -1.0, 'spine2'),
                                        ('flank_hind.' + sd, 'foot_hind.' + sd, 1.0, 'spine1')):
            acc = 0.0
            # the elbow is furthest back a little after the paw is, early in its swing
            lags = ((-0.17, 0.25), (-0.10, 0.5), (-0.02, 0.25)) if sign < 0 else ((-0.05, 0.25), (0.0, 0.5), (0.05, 0.25))
            for lag, wt in lags:
                J = foot_state(leg, t + lag * T)[0]
                acc += wt * (J[0] - SPEED * (t + lag * T) - LEGS[leg]['x'])
            press = np.clip((sign * acc + 0.04) / 0.24, 0.0, 1.0)
            press = press * press * (3 - 2 * press)
            drag = np.clip((-acc - 0.04) / 0.17, 0.0, 1.0) if sign > 0 else 0.0  # skin follows a trailing thigh
            deep = 0.061 if sign < 0 else 0.070
            M[bone] = M[parent] @ shift(V(sign * 0.012 * press - 0.028 * drag, -s * deep * press, 0.004 * press))

    def _paw(self, M, name, J, theta, rest_j):
        M[name] = rigid(Ry(theta), rest_j, J)

    def _foreleg(self, M, t, phi, s, sd):
        name = 'foot_front.' + sd
        F = {k: mirror(v, s) for k, v in FRONT.items()}
        x_rel, load = self.follow.get(name, phi)
        pivot = F['scap'] + (F['shoulder'] - F['scap']) * 0.38
        # the blade swings with the leg and rides up through the hump as the limb takes weight
        local = rot_about(Ry(-0.92 * x_rel), pivot)
        local = shift(V(0.17 * x_rel, s * 0.008 * load, 0.021 * load - 0.004)) @ local
        M['scapula.' + sd] = M['chest'] @ local
        S = apply(M['scapula.' + sd], F['shoulder'])
        J, theta, psi, _ = foot_state(name, t)
        mc = F['wrist'] - F['toej']
        lc = np.hypot(mc[0], mc[2])
        W = J + V(lc * np.sin(psi), mc[1], lc * np.cos(psi))
        l1 = np.linalg.norm(F['elbow'] - F['shoulder'])
        l2 = np.linalg.norm(F['wrist'] - F['elbow'])
        E, W2, ratio = solve_two_bone(S, W, l1, l2, V(-1.0, s * 0.12, -0.1))
        self.max_reach[name] = max(self.max_reach.get(name, 0), ratio)
        M['upperarm.' + sd] = rigid(arc(F['elbow'] - F['shoulder'], E - S), F['shoulder'], S)
        M['forearm.' + sd] = rigid(arc(F['wrist'] - F['elbow'], W2 - E), F['elbow'], E)
        M['hand.' + sd] = rigid(arc(F['toej'] - F['wrist'], J - W), F['wrist'], W2)
        self._paw(M, name, J, theta, F['toej'])

    def _hindleg(self, M, t, s, sd):
        name = 'foot_hind.' + sd
        K = {k: mirror(v, s) for k, v in HIND.items()}
        S = apply(M['hips'], K['hip'])
        J, theta, psi, _ = foot_state(name, t)
        mt = K['hock'] - K['toej']
        lc = np.hypot(mt[0], mt[2])
        W = J + V(lc * np.sin(psi), mt[1], lc * np.cos(psi))
        l1 = np.linalg.norm(K['knee'] - K['hip'])
        l2 = np.linalg.norm(K['hock'] - K['knee'])
        E, W2, ratio = solve_two_bone(S, W, l1, l2, V(1.0, s * 0.16, 0.15))
        self.max_reach[name] = max(self.max_reach.get(name, 0), ratio)
        M['thigh.' + sd] = rigid(arc(K['knee'] - K['hip'], E - S), K['hip'], S)
        M['shin.' + sd] = rigid(arc(K['hock'] - K['knee'], W2 - E), K['knee'], E)
        M['metatarsus.' + sd] = rigid(arc(K['toej'] - K['hock'], J - W), K['hock'], W2)
        self._paw(M, name, J, theta, K['toej'])


def bake(arm, walker, first=1, last=LAST_FRAME, life=None, action_name='walk'):
    """Key every pose bone on every frame. `life(frame)` returns extra acting for that frame."""
    bones = arm.data.bones
    rest = {b.name: np.array(b.matrix_local) for b in bones}
    inv = {n: np.linalg.inv(m) for n, m in rest.items()}
    parents = {b.name: (b.parent.name if b.parent else None) for b in bones}
    frames = np.arange(first, last + 1)
    n = len(frames)
    loc = {b: np.zeros((n, 3)) for b in rest}
    quat = {b: np.zeros((n, 4)) for b in rest}
    scale = {'ribs': np.ones((n, 3))}
    prev = {}
    for i, f in enumerate(frames):
        M = walker.pose((f - 1) / FPS, life(int(f)) if life else None)
        Minv = {}
        for name in rest:
            p = parents[name]
            X = M[name]
            if p:
                if p not in Minv:
                    Minv[p] = np.linalg.inv(M[p])
                X = Minv[p] @ X
            B = inv[name] @ X @ rest[name]
            mm = Matrix(B.tolist())
            lo, q, sc = mm.decompose()
            if name in prev:
                q.make_compatible(prev[name])
            prev[name] = q
            loc[name][i] = lo
            quat[name][i] = q
            if name in scale:
                scale[name][i] = sc

    if arm.animation_data and arm.animation_data.action:
        old = arm.animation_data.action
        arm.animation_data.action = None
        bpy.data.actions.remove(old)
    arm.animation_data_create()
    action = bpy.data.actions.new(action_name)
    arm.animation_data.action = action
    for name in rest:
        pb = arm.pose.bones[name]
        pb.rotation_mode = 'QUATERNION'
        chans = [('location', loc[name], 3), ('rotation_quaternion', quat[name], 4)]
        if name in scale:
            chans.append(('scale', scale[name], 3))
        for prop, data, dim in chans:
            path = 'pose.bones["%s"].%s' % (name, prop)
            for c in range(dim):
                fc = action.fcurve_ensure_for_datablock(arm, path, index=c, group_name=name)
                fc.keyframe_points.add(n)
                co = np.empty(n * 2)
                co[0::2] = frames
                co[1::2] = data[:, c]
                fc.keyframe_points.foreach_set('co', co)
                fc.keyframe_points.foreach_set('interpolation', np.ones(n, dtype=np.int32))  # LINEAR
                fc.update()
    return action
