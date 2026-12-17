#!/usr/bin/env python3
"""
make.py — Builds Thalassocyon (Intertidal Basalt Stalker) from an empty Blender scene.

Outputs (written to the script's directory, /w/project):
  - creature.blend : Rigged, procedurally shaded, 300-frame forward-walking scene
                     with collection 'creature' containing the animal mesh and its
                     one armature (foot bones: foot_FL, foot_FR, foot_BL, foot_BR).
  - creature.glb   : Self-contained glTF 2.0 binary with baked 300-frame walk animation,
                     4-influence skinning, and procedural vertex colors (zero image files).
  - still.png      : 1600 x 1200 hero 3/4 mid-stride Cycles CUDA render.
  - walk.mp4       : 1280 x 720, 30 fps, 10-second walk film (5s side, 5s 3/4).

Usage:
  blender --background --python make.py
  blender --background --python make.py -- --preview   (fast verification mode)
"""

import os
import sys
import math
import time
import shutil
import tempfile
import subprocess
import numpy as np

import bpy
import bmesh
from mathutils import Vector, Euler

# ==============================================================================
# 0. GLOBAL CONFIGURATION & BIOMECHANICAL PARAMETERS
# ==============================================================================
OUT_DIR = os.path.dirname(os.path.abspath(__file__))
PREVIEW_MODE = "--preview" in sys.argv

FPS = 30
FRAME_START = 1
FRAME_END = 300          # 10.0 seconds @ 30 fps
CYCLE_FRAMES = 30        # 1.00 s per 4-beat lateral-sequence walk cycle -> exactly 10.0 cycles!
STRIDE_LEN = 0.80        # 0.80 m/stride -> 8.0 m total forward walk through world!
DUTY_FACTOR = 0.64       # 64% stance (rock-solid planted paws), 36% swing

VOXEL_SIZE = 0.0048      # 4.8 mm isotropic all-quad Surface Nets mesh (~128k quads)

# Shared anatomical skeleton blueprint (single source of truth for SDF, Skinning & Rig)
# Coordinate frame: +Y forward, +Z up, +X right, -X left, ground plane Z = 0.0
SKEL = {
    # Spine, Neck, Head & Jaw
    "pelvis":      np.array([0.0,  -0.34,  0.505], dtype=np.float32),
    "spine_1":     np.array([0.0,  -0.20,  0.525], dtype=np.float32),
    "spine_2":     np.array([0.0,  -0.05,  0.538], dtype=np.float32),
    "spine_3":     np.array([0.0,   0.11,  0.562], dtype=np.float32),
    "chest":       np.array([0.0,   0.26,  0.580], dtype=np.float32),
    "neck_1":      np.array([0.0,   0.39,  0.625], dtype=np.float32),
    "neck_2":      np.array([0.0,   0.49,  0.688], dtype=np.float32),
    "neck_3":      np.array([0.0,   0.57,  0.736], dtype=np.float32),
    "head":        np.array([0.0,   0.62,  0.742], dtype=np.float32),
    "head_tip":    np.array([0.0,   0.885, 0.652], dtype=np.float32),
    "jaw":         np.array([0.0,   0.655, 0.682], dtype=np.float32),
    "jaw_tip":     np.array([0.0,   0.840, 0.618], dtype=np.float32),

    # Heavy laterally-compressed counterbalance tail (7 points -> 6 bones)
    "tail_0":      np.array([0.0,  -0.44,  0.500], dtype=np.float32),
    "tail_1":      np.array([0.0,  -0.60,  0.452], dtype=np.float32),
    "tail_2":      np.array([0.0,  -0.76,  0.382], dtype=np.float32),
    "tail_3":      np.array([0.0,  -0.92,  0.312], dtype=np.float32),
    "tail_4":      np.array([0.0,  -1.08,  0.262], dtype=np.float32),
    "tail_5":      np.array([0.0,  -1.23,  0.242], dtype=np.float32),
    "tail_6":      np.array([0.0,  -1.36,  0.258], dtype=np.float32),

    # Ears & Eyes (Right side +X; mirrored symmetrically for Left -X)
    "ear_base":    np.array([0.056, 0.612, 0.778], dtype=np.float32),
    "ear_tip":     np.array([0.098, 0.498, 0.832], dtype=np.float32),
    "eye_center":  np.array([0.048, 0.710, 0.734], dtype=np.float32),

    # Forelimb (Right side +X; gliding scapula -> shoulder -> elbow -> wrist -> foot)
    "scapula_top": np.array([0.062, 0.215, 0.668], dtype=np.float32),
    "shoulder":    np.array([0.108, 0.355, 0.502], dtype=np.float32),
    "elbow":       np.array([0.096, 0.195, 0.312], dtype=np.float32),
    "wrist":       np.array([0.086, 0.270, 0.112], dtype=np.float32),
    "paw_F_base":  np.array([0.086, 0.316, 0.032], dtype=np.float32),
    "paw_F_tip":   np.array([0.086, 0.415, 0.032], dtype=np.float32),

    # Hindlimb (Right side +X; hip -> stifle/knee -> hock/calcaneus -> foot)
    "hip":         np.array([0.094, -0.34,  0.505], dtype=np.float32),
    "knee":        np.array([0.110, -0.188, 0.342], dtype=np.float32),
    "hock":        np.array([0.088, -0.388, 0.175], dtype=np.float32),
    "paw_B_base":  np.array([0.088, -0.338, 0.032], dtype=np.float32),
    "paw_B_tip":   np.array([0.088, -0.240, 0.032], dtype=np.float32),
}


# ==============================================================================
# 1. VECTORIZED ANALYTICAL SDF PRIMITIVES & CURVE-ALIGNED SPLINES
# ==============================================================================
def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)

def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0.0) / k
    return np.minimum(a, b) - h * h * k * 0.25

def smax(a, b, k):
    return -smin(-a, -b, k)

def ssub(base, cut, k):
    return smax(base, -cut, k)

def sd_sphere(x, y, z, c, r):
    return np.sqrt((x - c[0])**2 + (y - c[1])**2 + (z - c[2])**2 + 1e-12) - r

def sd_rot_ellipsoid(x, y, z, c, rx, ry, rz, pitch=0.0, yaw=0.0, roll=0.0):
    dx, dy, dz = x - c[0], y - c[1], z - c[2]
    if yaw != 0.0:
        cy, sy = math.cos(-yaw), math.sin(-yaw)
        dx, dy = cy * dx - sy * dy, sy * dx + cy * dy
    if pitch != 0.0:
        cp, sp = math.cos(-pitch), math.sin(-pitch)
        dy, dz = cp * dy - sp * dz, sp * dy + cp * dz
    if roll != 0.0:
        cr, sr = math.cos(-roll), math.sin(-roll)
        dx, dz = cr * dx + sr * dz, -sr * dx + cr * dz
    px, py, pz = dx / rx, dy / ry, dz / rz
    k0 = np.sqrt(px*px + py*py + pz*pz + 1e-12)
    qx, qy, qz = px / rx, py / ry, pz / rz
    k1 = np.sqrt(qx*qx + qy*qy + qz*qz + 1e-12)
    return k0 * (k0 - 1.0) / k1

def sd_tapered_capsule(x, y, z, a, b, ra, rb, sx=1.0, sz=1.0):
    pax, pay, paz = x - a[0], y - a[1], z - a[2]
    bax, bay, baz = b[0] - a[0], b[1] - a[1], b[2] - a[2]
    ba2 = bax*bax + bay*bay + baz*baz + 1e-12
    h = np.clip((pax*bax + pay*bay + paz*baz) / ba2, 0.0, 1.0)
    dx, dy, dz = pax - bax * h, pay - bay * h, paz - baz * h
    r = ra + (rb - ra) * h
    if sx != 1.0 or sz != 1.0:
        rx, rz = r * sx, r * sz
        px, py, pz = dx / rx, dy / rz, dz / rz
        k0 = np.sqrt(px*px + py*py + pz*pz + 1e-12)
        qx, qy, qz = px / rx, py / rz, pz / rz
        k1 = np.sqrt(qx*qx + qy*qy + qz*qz + 1e-12)
        return k0 * (k0 - 1.0) / k1
    return np.sqrt(dx*dx + dy*dy + dz*dz + 1e-12) - r

def catmull_rom_sample(pts, rx_list, rz_list, samples_per_seg=8):
    pts = np.asarray(pts, dtype=np.float64)
    rx = np.asarray(rx_list, dtype=np.float64)
    rz = np.asarray(rz_list, dtype=np.float64)
    n = len(pts)
    P = np.vstack([2*pts[0] - pts[1], pts, 2*pts[-1] - pts[-2]])
    RX = np.concatenate([[2*rx[0] - rx[1]], rx, [2*rx[-1] - rx[-2]]])
    RZ = np.concatenate([[2*rz[0] - rz[1]], rz, [2*rz[-1] - rz[-2]]])
    out_p, out_rx, out_rz = [], [], []
    for i in range(1, n):
        ts = np.linspace(0.0, 1.0, samples_per_seg, endpoint=(i == n - 1))
        for t in ts:
            t2, t3 = t*t, t*t*t
            def cr(arr):
                return 0.5 * ((2*arr[i]) + (-arr[i-1] + arr[i+1])*t +
                              (2*arr[i-1] - 5*arr[i] + 4*arr[i+1] - arr[i+2])*t2 +
                              (-arr[i-1] + 3*arr[i] - 3*arr[i+1] + arr[i+2])*t3)
            out_p.append(cr(P))
            out_rx.append(max(float(cr(RX)), 0.004))
            out_rz.append(max(float(cr(RZ)), 0.004))
    sp = np.array(out_p, dtype=np.float32)
    srx = np.array(out_rx, dtype=np.float32)
    srz = np.array(out_rz, dtype=np.float32)
    tang = np.zeros_like(sp)
    tang[1:-1] = sp[2:] - sp[:-2]
    tang[0] = sp[1] - sp[0]
    tang[-1] = sp[-1] - sp[-2]
    tang /= (np.linalg.norm(tang, axis=1, keepdims=True) + 1e-12)
    norm = np.zeros_like(sp)
    norm[:, 1] = -tang[:, 2]
    norm[:, 2] =  tang[:, 1]
    norm[norm[:, 2] < 0] *= -1.0
    norm /= (np.linalg.norm(norm, axis=1, keepdims=True) + 1e-12)
    return sp, srx, srz, tang, norm

def sd_aligned_spline_tube(x, y, z, sp, srx, srz, tang, norm):
    d_out = np.full_like(x, 1e6)
    for i in range(len(sp) - 1):
        a, b = sp[i], sp[i + 1]
        by, bz = b[1] - a[1], b[2] - a[2]
        ba2 = by*by + bz*bz + 1e-12
        pay, paz = y - a[1], z - a[2]
        h = np.clip((pay * by + paz * bz) / ba2, 0.0, 1.0)
        dy, dz = pay - by * h, paz - bz * h
        ny_v = norm[i, 1] + (norm[i+1, 1] - norm[i, 1]) * h
        nz_v = norm[i, 2] + (norm[i+1, 2] - norm[i, 2]) * h
        ty_v = tang[i, 1] + (tang[i+1, 1] - tang[i, 1]) * h
        tz_v = tang[i, 2] + (tang[i+1, 2] - tang[i, 2]) * h
        dn = dy * ny_v + dz * nz_v
        dt = dy * ty_v + dz * tz_v
        rx = srx[i] + (srx[i+1] - srx[i]) * h
        rz = srz[i] + (srz[i+1] - srz[i]) * h
        px, pn, pt = x / rx, dn / rz, dt / rz
        k0 = np.sqrt(px*px + pn*pn + pt*pt + 1e-12)
        qx, qn, qt = px / rx, pn / rz, pt / rz
        k1 = np.sqrt(qx*qx + qn*qn + qt*qt + 1e-12)
        d_out = np.minimum(d_out, k0 * (k0 - 1.0) / k1)
    return d_out


# Precomputed smooth Catmull-Rom spine, tail & dorsal osteoderm keel splines
_TORSO_PTS = [
    (0.0, -0.45, 0.502), (0.0, -0.32, 0.525), (0.0, -0.14, 0.518),
    (0.0,  0.04, 0.512), (0.0,  0.22, 0.518), (0.0,  0.37, 0.558),
    (0.0,  0.48, 0.638), (0.0,  0.56, 0.704), (0.0,  0.62, 0.734),
]
_TORSO_RX = [0.076, 0.115, 0.102, 0.126, 0.132, 0.108, 0.082, 0.068, 0.062]
_TORSO_RZ = [0.082, 0.122, 0.110, 0.152, 0.165, 0.132, 0.098, 0.082, 0.074]
_TORSO_DATA = catmull_rom_sample(_TORSO_PTS, _TORSO_RX, _TORSO_RZ, samples_per_seg=8)

_TAIL_PTS = [tuple(SKEL[f"tail_{i}"]) for i in range(7)]
_TAIL_RX  = [0.066, 0.052, 0.042, 0.032, 0.024, 0.017, 0.010]
_TAIL_RZ  = [0.078, 0.068, 0.058, 0.046, 0.035, 0.024, 0.013]
_TAIL_DATA = catmull_rom_sample(_TAIL_PTS, _TAIL_RX, _TAIL_RZ, samples_per_seg=8)

_KEEL_PTS = [
    (0.0,  0.57, 0.790), (0.0,  0.47, 0.768), (0.0,  0.35, 0.745),
    (0.0,  0.23, 0.740), (0.0,  0.10, 0.705), (0.0, -0.06, 0.652),
    (0.0, -0.22, 0.648), (0.0, -0.37, 0.622), (0.0, -0.52, 0.558),
    (0.0, -0.70, 0.478), (0.0, -0.92, 0.372), (0.0, -1.14, 0.296),
    (0.0, -1.28, 0.270),
]
_KEEL_RX = [0.013, 0.017, 0.020, 0.021, 0.018, 0.015, 0.015, 0.014, 0.012, 0.010, 0.0085, 0.007, 0.005]
_KEEL_RZ = [0.014, 0.020, 0.024, 0.026, 0.022, 0.017, 0.017, 0.017, 0.019, 0.021, 0.019,  0.015, 0.007]
_KEEL_DATA = catmull_rom_sample(_KEEL_PTS, _KEEL_RX, _KEEL_RZ, samples_per_seg=6)


# ==============================================================================
# 2. FULL ANATOMICAL SDF OF THALASSOCYON (Intertidal Basalt Stalker)
# ==============================================================================
def build_paw_sdf(ax, y, z, p_base, scale=1.0):
    """4-toed coastal gripping paw with fleshy knuckles, interdigital webbing, pads & hooded claws."""
    bx, by = float(p_base[0]), float(p_base[1])
    s = scale
    d_palm = sd_rot_ellipsoid(ax, y, z, (bx, by + 0.022 * s, 0.028 * s), 0.043 * s, 0.048 * s, 0.027 * s, pitch=-0.10)
    d_pad = sd_rot_ellipsoid(ax, y, z, (bx, by + 0.015 * s, 0.014 * s), 0.036 * s, 0.036 * s, 0.015 * s)
    toe_specs = [
        (-0.034 * s, 0.068 * s, 0.0165 * s, 0.0140 * s),
        (-0.012 * s, 0.088 * s, 0.0175 * s, 0.0145 * s),
        ( 0.012 * s, 0.088 * s, 0.0175 * s, 0.0145 * s),
        ( 0.034 * s, 0.066 * s, 0.0165 * s, 0.0135 * s),
    ]
    d_toes = np.full_like(ax, 1e6)
    d_claws = np.full_like(ax, 1e6)
    for (tdx, tlen, rb, rt) in toe_specs:
        p0 = (bx + tdx * 0.52, by + 0.018 * s, 0.030 * s)
        p1 = (bx + tdx * 0.88, by + tlen * 0.60, 0.026 * s)
        p2 = (bx + tdx * 1.00, by + tlen, 0.019 * s)
        dt = smin(sd_tapered_capsule(ax, y, z, p0, p1, rb, rb * 0.94),
                  sd_tapered_capsule(ax, y, z, p1, p2, rb * 0.94, rt), 0.007 * s)
        hood = sd_rot_ellipsoid(ax, y, z, (bx + tdx * 0.96, by + tlen - 0.004 * s, 0.022 * s), 0.014 * s, 0.018 * s, 0.014 * s, pitch=-0.2)
        d_toes = smin(d_toes, smin(dt, hood, 0.006 * s), 0.005 * s)
        tp = sd_rot_ellipsoid(ax, y, z, (bx + tdx, by + tlen - 0.006 * s, 0.012 * s), 0.014 * s, 0.016 * s, 0.012 * s)
        d_pad = np.minimum(d_pad, tp)
        c0 = (bx + tdx, by + tlen + 0.004 * s, 0.019 * s)
        c1 = (bx + tdx * 1.04, by + tlen + 0.024 * s, 0.012 * s)
        c2 = (bx + tdx * 1.06, by + tlen + 0.035 * s, 0.0050 * s)
        dc = smin(sd_tapered_capsule(ax, y, z, c0, c1, 0.0085 * s, 0.0062 * s),
                  sd_tapered_capsule(ax, y, z, c1, c2, 0.0062 * s, 0.0032 * s), 0.004 * s)
        d_claws = np.minimum(d_claws, dc)
    d_web = sd_rot_ellipsoid(ax, y, z, (bx, by + 0.048 * s, 0.015 * s), 0.042 * s, 0.036 * s, 0.009 * s)
    d_paw = smin(smin(smin(smin(d_palm, d_toes, 0.009 * s), d_web, 0.007 * s), d_pad, 0.006 * s), d_claws, 0.003 * s)
    return d_paw, d_claws, d_pad


def eval_creature_sdf(x, y, z, return_parts=False):
    ax = np.abs(x)

    # A. Torso, Ribcage, Pectorals, Hanging Brisket & Belly, Withers, Neck & Dewlap
    d_torso   = sd_aligned_spline_tube(ax, y, z, *_TORSO_DATA)
    d_brisket = sd_rot_ellipsoid(ax, y, z, (0.0, 0.24, 0.398), 0.096, 0.195, 0.106, pitch=0.20)
    d_pecs    = sd_rot_ellipsoid(ax, y, z, (0.052, 0.355, 0.455), 0.068, 0.082, 0.088, pitch=0.28, yaw=-0.18)
    d_belly   = sd_rot_ellipsoid(ax, y, z, (0.0, -0.02, 0.395), 0.090, 0.195, 0.072, pitch=-0.16)
    d_withers = sd_rot_ellipsoid(ax, y, z, (0.0, 0.24, 0.655), 0.074, 0.175, 0.076, pitch=-0.18)
    d_ilium   = sd_rot_ellipsoid(ax, y, z, (0.072, -0.31, 0.562), 0.058, 0.108, 0.070, pitch=0.22, yaw=-0.14)
    d_scm     = sd_tapered_capsule(ax, y, z, (0.048, 0.35, 0.480), (0.052, 0.575, 0.708), 0.042, 0.030)
    d_nuchal  = sd_tapered_capsule(ax, y, z, (0.0, 0.26, 0.684), (0.0, 0.585, 0.772), 0.048, 0.032)
    d_dewlap  = sd_rot_ellipsoid(ax, y, z, (0.0, 0.455, 0.562), 0.034, 0.135, 0.050, pitch=0.58)

    d_torso = smin(d_torso, d_brisket, 0.055)
    d_torso = smin(d_torso, d_pecs, 0.048)
    d_torso = smin(d_torso, d_belly, 0.055)
    d_flank_cut = sd_rot_ellipsoid(ax, y, z, (0.142, -0.175, 0.392), 0.050, 0.120, 0.065, pitch=-0.20)
    d_torso = ssub(d_torso, d_flank_cut, 0.045)
    d_torso = smin(d_torso, d_withers, 0.052)
    rib_mask = np.exp(-((y - 0.03) / 0.12)**2 - ((z - 0.475) / 0.072)**2 - ((ax - 0.120) / 0.045)**2)
    d_torso = d_torso - 0.0008 * np.sin((y - 0.24 * (z - 0.475)) * 88.0) * rib_mask
    d_torso = smin(d_torso, d_ilium, 0.045)
    d_torso = smin(d_torso, d_scm, 0.038)
    d_torso = smin(d_torso, d_nuchal, 0.040)
    d_torso = smin(d_torso, d_dewlap, 0.034)
    d_body = d_torso

    # B. Expressive Predator Head
    d_skull = sd_rot_ellipsoid(ax, y, z, (0.0, 0.652, 0.752), 0.066, 0.092, 0.066, pitch=-0.26)
    d_sag   = sd_tapered_capsule(ax, y, z, (0.0, 0.592, 0.790), (0.0, 0.695, 0.796), 0.020, 0.015)
    d_cheek = sd_rot_ellipsoid(ax, y, z, (0.056, 0.652, 0.706), 0.040, 0.062, 0.045, pitch=-0.22, yaw=0.20)
    d_ruff  = sd_rot_ellipsoid(ax, y, z, (0.064, 0.618, 0.688), 0.022, 0.050, 0.026, pitch=-0.20, yaw=0.30, roll=-0.20)
    d_zygo  = sd_tapered_capsule(ax, y, z, (0.066, 0.648, 0.708), (0.046, 0.738, 0.702), 0.020, 0.016)
    d_skull = smin(smin(smin(smin(d_skull, d_sag, 0.022), d_cheek, 0.026), d_ruff, 0.022), d_zygo, 0.020)

    d_snout   = sd_tapered_capsule(ax, y, z, (0.0, 0.702, 0.714), (0.0, 0.875, 0.662), 0.050, 0.029, sx=1.00, sz=0.84)
    d_bridge  = sd_tapered_capsule(ax, y, z, (0.0, 0.715, 0.752), (0.0, 0.865, 0.682), 0.026, 0.017)
    d_wpad    = sd_rot_ellipsoid(ax, y, z, (0.027, 0.836, 0.658), 0.023, 0.046, 0.022, pitch=-0.28, yaw=-0.18)
    d_maxilla = sd_tapered_capsule(ax, y, z, (0.024, 0.848, 0.648), (0.044, 0.685, 0.676), 0.015, 0.025)
    d_snout   = smin(smin(smin(d_snout, d_bridge, 0.020), d_wpad, 0.016), d_maxilla, 0.022)

    d_jaw  = sd_tapered_capsule(ax, y, z, (0.0, 0.640, 0.680), (0.0, 0.848, 0.629), 0.046, 0.022, sx=1.02, sz=0.74)
    d_chin = sd_rot_ellipsoid(ax, y, z, (0.0, 0.840, 0.625), 0.021, 0.032, 0.017, pitch=-0.25)
    d_jaw  = smin(d_jaw, d_chin, 0.014)
    d_head = smin(smin(d_skull, d_snout, 0.026), d_jaw, 0.020)

    # Swept supraorbital brow arch
    d_brow1 = sd_tapered_capsule(ax, y, z, (0.022, 0.742, 0.758), (0.054, 0.712, 0.764), 0.015, 0.016)
    d_brow2 = sd_tapered_capsule(ax, y, z, (0.054, 0.712, 0.764), (0.066, 0.658, 0.768), 0.016, 0.013)
    d_brow  = smin(d_brow1, d_brow2, 0.012)
    d_head  = smin(d_head, d_brow, 0.018)

    # Recessed eye socket + concentric almond eyelids
    ec = SKEL["eye_center"]
    r_eye = 0.0188
    ex, ey, ez = ax - ec[0], y - ec[1], z - ec[2]
    gaze_x, gaze_y, gaze_z = 0.66, 0.75, -0.03
    lat_x, lat_y = -0.75, 0.66
    u_fwd = ex * gaze_x + ey * gaze_y + ez * gaze_z
    u_lat = ex * lat_x  + ey * lat_y
    u_up  = ez + 0.24 * u_lat

    d_orbit_cup = sd_sphere(ax, y, z, (ec[0] + 0.005, ec[1] + 0.005, ec[2]), 0.0200)
    d_head = ssub(d_head, d_orbit_cup, 0.009)

    r_dist = np.sqrt(ex*ex + ey*ey + ez*ez + 1e-12)
    d_lid_shell = np.abs(r_dist - (r_eye + 0.0038)) - 0.0068
    w_ap, h_ap = 0.0175, 0.0102
    almond_curve = h_ap * np.maximum(1.0 - (u_lat / w_ap)**2, -0.5)
    d_aperture_opening = np.minimum(almond_curve - np.abs(u_up), u_fwd - 0.001)
    d_lids = ssub(d_lid_shell, -d_aperture_opening, 0.0040)
    d_lids = smax(d_lids, -(u_fwd + 0.008), 0.006)
    d_head = smin(d_head, d_lids, 0.008)

    # Wet fleshy rhinarium + sculpted nostrils + philtrum + soft carnivore lip crease
    d_nose = sd_rot_ellipsoid(ax, y, z, (0.0, 0.888, 0.660), 0.026, 0.020, 0.019, pitch=-0.28)
    d_head = smin(d_head, d_nose, 0.008)
    d_nostril  = sd_rot_ellipsoid(ax, y, z, (0.014, 0.900, 0.662), 0.0054, 0.0082, 0.0050, yaw=-0.35, pitch=-0.20)
    d_philtrum = sd_tapered_capsule(ax, y, z, (0.0, 0.904, 0.654), (0.0, 0.888, 0.635), 0.0036, 0.0032)
    d_head = ssub(d_head, d_nostril, 0.0048)
    d_head = ssub(d_head, d_philtrum, 0.0044)

    d_mouth1 = sd_tapered_capsule(ax, y, z, (0.0, 0.878, 0.638), (0.036, 0.816, 0.641), 0.0040, 0.0040)
    d_mouth2 = sd_tapered_capsule(ax, y, z, (0.036, 0.816, 0.641), (0.055, 0.734, 0.660), 0.0040, 0.0036)
    d_mouth  = np.minimum(d_mouth1, d_mouth2)
    d_head   = ssub(d_head, d_mouth, 0.0055)

    # Swept-back coastal-predator ears
    eb, et = SKEL["ear_base"], SKEL["ear_tip"]
    e_mid = (0.080, 0.558, 0.810)
    d_ear1 = sd_tapered_capsule(ax, y, z, tuple(eb), e_mid, 0.028, 0.020, sx=0.72, sz=1.22)
    d_ear2 = sd_tapered_capsule(ax, y, z, e_mid, tuple(et), 0.020, 0.0090, sx=0.68, sz=1.12)
    d_ear  = smin(d_ear1, d_ear2, 0.012)
    d_ear_hollow = sd_rot_ellipsoid(ax, y, z, (0.094, 0.580, 0.798), 0.012, 0.030, 0.018, pitch=0.38, yaw=-0.45, roll=-0.18)
    d_ear  = ssub(d_ear, d_ear_hollow, 0.009)
    d_head = smin(d_head, d_ear, 0.016)
    d_body = smin(d_body, d_head, 0.026)

    # C. Tail & Scalloped Dorsal Osteoderm Keel
    d_tail = sd_aligned_spline_tube(ax, y, z, *_TAIL_DATA)
    d_body = smin(d_body, d_tail, 0.045)

    d_keel_base = sd_aligned_spline_tube(ax, y, z, *_KEEL_DATA)
    keel_phase  = y * 86.0
    scallop     = 0.0034 * (np.sin(keel_phase) + 0.30 * np.sin(2.0 * keel_phase - 0.6))
    scallop_env = np.clip((y + 1.25) / 0.18, 0.0, 1.0) * np.clip((0.57 - y) / 0.10, 0.0, 1.0)
    d_scutes    = d_keel_base - scallop * scallop_env
    d_body      = smin(d_body, d_scutes, 0.013)

    # D. Forelimbs
    sh, el, wr, pf = SKEL["shoulder"], SKEL["elbow"], SKEL["wrist"], SKEL["paw_F_base"]
    d_scap       = sd_tapered_capsule(ax, y, z, tuple(SKEL["scapula_top"]), tuple(sh), 0.046, 0.054)
    d_scap_ridge = sd_tapered_capsule(ax, y, z, (0.082, 0.24, 0.64), (sh[0] + 0.008, sh[1] - 0.01, sh[2] + 0.02), 0.026, 0.032)
    d_delt       = sd_rot_ellipsoid(ax, y, z, (sh[0] + 0.005, sh[1] - 0.005, sh[2] + 0.008), 0.045, 0.070, 0.076, pitch=-0.38)
    d_tri        = sd_tapered_capsule(ax, y, z, (sh[0] - 0.006, sh[1] - 0.048, sh[2] - 0.018),
                                      (el[0] - 0.002, el[1] - 0.018, el[2] + 0.025), 0.052, 0.039)
    d_uarm       = sd_tapered_capsule(ax, y, z, tuple(sh), tuple(el), 0.048, 0.039)
    d_elbow      = sd_rot_ellipsoid(ax, y, z, (el[0], el[1] - 0.024, el[2] + 0.010), 0.030, 0.044, 0.034, pitch=0.30)
    d_farm       = sd_tapered_capsule(ax, y, z, tuple(el), tuple(wr), 0.042, 0.025)
    d_fmuscle    = sd_rot_ellipsoid(ax, y, z, (el[0] + 0.003, el[1] + 0.018, el[2] - 0.060), 0.036, 0.044, 0.076, pitch=0.22)
    d_wrist_bone = sd_sphere(ax, y, z, wr, 0.027)
    d_carpal_pad = sd_sphere(ax, y, z, (wr[0], wr[1] - 0.022, wr[2] - 0.004), 0.014)
    d_meta_F     = sd_tapered_capsule(ax, y, z, tuple(wr), tuple(pf), 0.026, 0.028)

    d_flimb = smin(d_scap, d_scap_ridge, 0.024)
    for part, k in ((d_delt, 0.032), (d_tri, 0.028), (d_uarm, 0.022), (d_elbow, 0.016),
                    (d_farm, 0.018), (d_fmuscle, 0.022), (d_wrist_bone, 0.012), (d_carpal_pad, 0.008), (d_meta_F, 0.014)):
        d_flimb = smin(d_flimb, part, k)
    d_paw_F, d_claw_F, d_pad_F = build_paw_sdf(ax, y, z, pf, scale=1.08)
    d_flimb = smin(d_flimb, d_paw_F, 0.014)
    d_body  = smin(d_body, d_flimb, 0.042)

    # E. Hindlimbs
    hp, kn, hk, pb = SKEL["hip"], SKEL["knee"], SKEL["hock"], SKEL["paw_B_base"]
    d_glute     = sd_rot_ellipsoid(ax, y, z, (hp[0] + 0.012, hp[1] - 0.025, hp[2] + 0.020), 0.064, 0.106, 0.095, pitch=0.25)
    d_quad      = sd_tapered_capsule(ax, y, z, (hp[0] + 0.008, hp[1] + 0.015, hp[2] - 0.010),
                                     (kn[0] + 0.004, kn[1] + 0.010, kn[2] + 0.010), 0.061, 0.046)
    d_ham       = sd_tapered_capsule(ax, y, z, (hp[0] - 0.002, hp[1] - 0.065, hp[2] - 0.025),
                                     (kn[0] - 0.005, kn[1] - 0.045, kn[2] - 0.010), 0.063, 0.044)
    d_knee      = sd_sphere(ax, y, z, kn, 0.042)
    d_shin      = sd_tapered_capsule(ax, y, z, tuple(kn), (hk[0], hk[1] + 0.022, hk[2] + 0.015), 0.042, 0.022)
    d_calf      = sd_rot_ellipsoid(ax, y, z, (kn[0] - 0.005, kn[1] - 0.055, kn[2] - 0.055), 0.035, 0.046, 0.062, pitch=-0.55)
    d_achilles  = sd_tapered_capsule(ax, y, z, (kn[0] - 0.006, kn[1] - 0.075, kn[2] - 0.065),
                                     (hk[0], hk[1] - 0.018, hk[2] + 0.012), 0.019, 0.0135)
    d_hock_spur = sd_rot_ellipsoid(ax, y, z, (hk[0], hk[1] - 0.008, hk[2] + 0.006), 0.024, 0.036, 0.028, pitch=0.30)
    d_meta_B    = sd_tapered_capsule(ax, y, z, (hk[0], hk[1] + 0.005, hk[2] - 0.005), tuple(pb), 0.025, 0.027)

    d_hlimb = smin(d_glute, d_quad, 0.035)
    for part, k in ((d_ham, 0.035), (d_knee, 0.022), (d_shin, 0.022), (d_calf, 0.020),
                    (d_achilles, 0.010), (d_hock_spur, 0.012), (d_meta_B, 0.014)):
        d_hlimb = smin(d_hlimb, part, k)
    d_paw_B, d_claw_B, d_pad_B = build_paw_sdf(ax, y, z, pb, scale=1.00)
    d_hlimb = smin(d_hlimb, d_paw_B, 0.014)
    d_body  = smin(d_body, d_hlimb, 0.044)

    # Ground contact flattening so paw soles sit flush at Z = 0.000
    d_body = smax(d_body, -z, 0.008)

    if not return_parts:
        return d_body

    return d_body, {
        "nose": d_nose,
        "scutes": d_scutes,
        "claws": np.minimum(d_claw_F, d_claw_B),
        "pads": np.minimum(d_pad_F, d_pad_B),
        "ear_hollow": d_ear_hollow,
        "mouth": d_mouth,
    }


def eval_anatomical_zone_sdfs(x, y, z):
    """Zone SDFs mirroring the sculpt for clean, zero-tear region skinning."""
    ax = np.abs(x)
    d_torso = sd_aligned_spline_tube(ax, y, z, *_TORSO_DATA)
    d_torso = smin(d_torso, sd_rot_ellipsoid(ax, y, z, (0.0, 0.24, 0.398), 0.096, 0.195, 0.106, pitch=0.20), 0.055)
    d_torso = smin(d_torso, sd_rot_ellipsoid(ax, y, z, (0.052, 0.355, 0.455), 0.068, 0.082, 0.088, pitch=0.28, yaw=-0.18), 0.048)
    d_torso = smin(d_torso, sd_rot_ellipsoid(ax, y, z, (0.0, -0.02, 0.395), 0.090, 0.195, 0.072, pitch=-0.16), 0.055)
    d_torso = smin(d_torso, sd_rot_ellipsoid(ax, y, z, (0.0, 0.24, 0.655), 0.074, 0.175, 0.076, pitch=-0.18), 0.052)
    d_torso = smin(d_torso, sd_rot_ellipsoid(ax, y, z, (0.072, -0.31, 0.562), 0.058, 0.108, 0.070, pitch=0.22, yaw=-0.14), 0.045)
    d_torso = smin(d_torso, sd_rot_ellipsoid(ax, y, z, (0.0, 0.455, 0.562), 0.034, 0.135, 0.050, pitch=0.58), 0.034)
    d_head  = sd_rot_ellipsoid(ax, y, z, (0.0, 0.68, 0.72), 0.085, 0.14, 0.085)
    d_head  = smin(d_head, sd_tapered_capsule(ax, y, z, (0.0, 0.68, 0.71), (0.0, 0.89, 0.65), 0.055, 0.032), 0.02)
    d_core  = smin(d_torso, d_head, 0.03)
    d_tail  = sd_aligned_spline_tube(ax, y, z, *_TAIL_DATA)

    def limb_fore(side):
        sx = side * x
        sh, el, wr, pf = SKEL["shoulder"], SKEL["elbow"], SKEL["wrist"], SKEL["paw_F_base"]
        d = sd_tapered_capsule(sx, y, z, tuple(SKEL["scapula_top"]), tuple(sh), 0.048, 0.056)
        d = smin(d, sd_rot_ellipsoid(sx, y, z, (sh[0] + 0.005, sh[1] - 0.005, sh[2] + 0.008), 0.046, 0.072, 0.078, pitch=-0.38), 0.032)
        d = smin(d, sd_tapered_capsule(sx, y, z, tuple(sh), tuple(el), 0.052, 0.042), 0.024)
        d = smin(d, sd_tapered_capsule(sx, y, z, tuple(el), tuple(wr), 0.044, 0.028), 0.020)
        d = smin(d, sd_tapered_capsule(sx, y, z, tuple(wr), tuple(pf), 0.028, 0.032), 0.014)
        d = smin(d, sd_rot_ellipsoid(sx, y, z, (pf[0], pf[1] + 0.045, 0.025), 0.055, 0.078, 0.032), 0.014)
        return d

    def limb_hind(side):
        sx = side * x
        hp, kn, hk, pb = SKEL["hip"], SKEL["knee"], SKEL["hock"], SKEL["paw_B_base"]
        d = sd_rot_ellipsoid(sx, y, z, (hp[0] + 0.012, hp[1] - 0.025, hp[2] + 0.020), 0.064, 0.106, 0.095, pitch=0.25)
        d = smin(d, sd_tapered_capsule(sx, y, z, tuple(hp), tuple(kn), 0.064, 0.048), 0.032)
        d = smin(d, sd_tapered_capsule(sx, y, z, tuple(kn), tuple(hk), 0.046, 0.028), 0.022)
        d = smin(d, sd_tapered_capsule(sx, y, z, tuple(hk), tuple(pb), 0.028, 0.030), 0.014)
        d = smin(d, sd_rot_ellipsoid(sx, y, z, (pb[0], pb[1] + 0.042, 0.025), 0.052, 0.075, 0.030), 0.014)
        return d

    return {
        "core": d_core, "tail": d_tail,
        "flimb_L": limb_fore(-1.0), "flimb_R": limb_fore(1.0),
        "hlimb_L": limb_hind(-1.0), "hlimb_R": limb_hind(1.0),
    }


# ==============================================================================
# 3. SPARSE NARROW-BAND ALL-QUAD SURFACE NETS + NEWTON SDF PROJECTION
# ==============================================================================
def extract_surface_nets(sdf_fn, bbox_min, bbox_max, voxel_size=VOXEL_SIZE):
    t0 = time.time()
    h = float(voxel_size)
    half_nx = int(math.ceil(max(abs(bbox_min[0]), abs(bbox_max[0])) / h)) + 2
    xs = np.linspace(-half_nx * h, half_nx * h, 2 * half_nx + 1, dtype=np.float32)
    ny = int(math.ceil((bbox_max[1] - bbox_min[1]) / h)) + 4
    nz = int(math.ceil((bbox_max[2] - bbox_min[2]) / h)) + 4
    ys = (bbox_min[1] - 2 * h + np.arange(ny, dtype=np.float32) * h)
    zs = (bbox_min[2] - 2 * h + np.arange(nz, dtype=np.float32) * h)
    nx = len(xs)

    stride = 4
    xs_pos = xs[half_nx:]
    nx_p = len(xs_pos)
    cx, cy, cz = xs_pos[::stride], ys[::stride], zs[::stride]
    CX, CY, CZ = np.meshgrid(cx, cy, cz, indexing='ij')
    cd = sdf_fn(CX.ravel(), CY.ravel(), CZ.ravel()).reshape(CX.shape)

    ix_map = np.minimum(np.arange(nx_p) // stride, len(cx) - 1)
    iy_map = np.minimum(np.arange(ny)   // stride, len(cy) - 1)
    iz_map = np.minimum(np.arange(nz)   // stride, len(cz) - 1)
    vals_pos = np.where(cd[ix_map[:, None, None], iy_map[None, :, None], iz_map[None, None, :]] < 0.0, -1.0, 1.0).astype(np.float32)

    band_c = 2.4 * stride * h
    c_active = np.abs(cd) < band_c
    c_dil = c_active.copy()
    for axis in range(3):
        sl_a, sl_b = [slice(None)] * 3, [slice(None)] * 3
        sl_a[axis] = slice(1, None); sl_b[axis] = slice(None, -1)
        c_dil[tuple(sl_a)] |= c_active[tuple(sl_b)]
        c_dil[tuple(sl_b)] |= c_active[tuple(sl_a)]

    fine_mask = np.zeros((nx_p, ny, nz), dtype=bool)
    ci, cj, ck = np.nonzero(c_dil)
    for ox in range(stride + 1):
        ii = np.minimum(ci * stride + ox, nx_p - 1)
        for oy in range(stride + 1):
            jj = np.minimum(cj * stride + oy, ny - 1)
            for oz in range(stride + 1):
                kk = np.minimum(ck * stride + oz, nz - 1)
                fine_mask[ii, jj, kk] = True

    fi, fj, fk = np.nonzero(fine_mask)
    chunk = 140000
    fvals = np.empty(len(fi), dtype=np.float32)
    for start in range(0, len(fi), chunk):
        end = min(start + chunk, len(fi))
        fvals[start:end] = sdf_fn(xs_pos[fi[start:end]], ys[fj[start:end]], zs[fk[start:end]])
    vals_pos[fi, fj, fk] = fvals

    vals = np.empty((nx, ny, nz), dtype=np.float32)
    vals[half_nx:, :, :] = vals_pos
    vals[:half_nx, :, :] = vals_pos[half_nx:0:-1, :, :]
    del vals_pos, fine_mask

    neg = vals < 0.0
    cnt = (neg[:-1, :-1, :-1].astype(np.uint8) + neg[1:, :-1, :-1] +
           neg[:-1, 1:, :-1] + neg[1:, 1:, :-1] +
           neg[:-1, :-1, 1:] + neg[1:, :-1, 1:] +
           neg[:-1, 1:, 1:]  + neg[1:, 1:, 1:])
    active_cells = (cnt > 0) & (cnt < 8)
    ai, aj, ak = np.nonzero(active_cells)
    n_verts = len(ai)

    cell_vid = np.full((nx - 1, ny - 1, nz - 1), -1, dtype=np.int32)
    cell_vid[ai, aj, ak] = np.arange(n_verts, dtype=np.int32)

    v_sum = np.zeros((n_verts, 3), dtype=np.float64)
    v_cnt = np.zeros(n_verts, dtype=np.float64)
    cv = np.empty((8, n_verts), dtype=np.float32)
    corner_offs = [(0,0,0),(1,0,0),(0,1,0),(1,1,0),(0,0,1),(1,0,1),(0,1,1),(1,1,1)]
    for idx, (ox, oy, oz) in enumerate(corner_offs):
        cv[idx] = vals[ai + ox, aj + oy, ak + oz]
    cell_edges = [(0,1),(2,3),(4,5),(6,7),(0,2),(1,3),(4,6),(5,7),(0,4),(1,5),(2,6),(3,7)]
    base_x, base_y, base_z = xs[ai].astype(np.float64), ys[aj].astype(np.float64), zs[ak].astype(np.float64)
    for e0, e1 in cell_edges:
        d0, d1 = cv[e0], cv[e1]
        cross = (d0 < 0.0) != (d1 < 0.0)
        if not np.any(cross): continue
        t = (-d0[cross] / (d1[cross] - d0[cross] + 1e-12)).astype(np.float64)
        o0, o1 = corner_offs[e0], corner_offs[e1]
        v_sum[cross, 0] += base_x[cross] + (o0[0] + t * (o1[0] - o0[0])) * h
        v_sum[cross, 1] += base_y[cross] + (o0[1] + t * (o1[1] - o0[1])) * h
        v_sum[cross, 2] += base_z[cross] + (o0[2] + t * (o1[2] - o0[2])) * h
        v_cnt[cross] += 1.0
    verts = (v_sum / np.maximum(v_cnt[:, None], 1.0)).astype(np.float32)

    quads_list = []
    v0, v1 = vals[:-1, 1:-1, 1:-1], vals[1:, 1:-1, 1:-1]
    for mask, flip in (((v0 < 0.0) & (v1 >= 0.0), False), ((v0 >= 0.0) & (v1 < 0.0), True)):
        ei, ej, ek = np.nonzero(mask)
        if len(ei) == 0: continue
        ej += 1; ek += 1
        q = [cell_vid[ei, ej-1, ek-1], cell_vid[ei, ej, ek-1], cell_vid[ei, ej, ek], cell_vid[ei, ej-1, ek]]
        quads_list.append(np.stack([q[0], q[3], q[2], q[1]] if flip else q, axis=1))
    v0, v1 = vals[1:-1, :-1, 1:-1], vals[1:-1, 1:, 1:-1]
    for mask, flip in (((v0 < 0.0) & (v1 >= 0.0), False), ((v0 >= 0.0) & (v1 < 0.0), True)):
        ei, ej, ek = np.nonzero(mask)
        if len(ei) == 0: continue
        ei += 1; ek += 1
        q = [cell_vid[ei-1, ej, ek-1], cell_vid[ei-1, ej, ek], cell_vid[ei, ej, ek], cell_vid[ei, ej, ek-1]]
        quads_list.append(np.stack([q[0], q[3], q[2], q[1]] if flip else q, axis=1))
    v0, v1 = vals[1:-1, 1:-1, :-1], vals[1:-1, 1:-1, 1:]
    for mask, flip in (((v0 < 0.0) & (v1 >= 0.0), False), ((v0 >= 0.0) & (v1 < 0.0), True)):
        ei, ej, ek = np.nonzero(mask)
        if len(ei) == 0: continue
        ei += 1; ej += 1
        q = [cell_vid[ei-1, ej-1, ek], cell_vid[ei, ej-1, ek], cell_vid[ei, ej, ek], cell_vid[ei-1, ej, ek]]
        quads_list.append(np.stack([q[0], q[3], q[2], q[1]] if flip else q, axis=1))

    quads = np.concatenate(quads_list, axis=0)
    quads = quads[np.all(quads >= 0, axis=1)]

    e_a = np.concatenate([quads[:, 0], quads[:, 1], quads[:, 2], quads[:, 3]])
    e_b = np.concatenate([quads[:, 1], quads[:, 2], quads[:, 3], quads[:, 0]])
    deg = np.maximum(np.bincount(e_a, minlength=n_verts).astype(np.float32), 1.0)[:, None]

    def laplacian_step(v, factor):
        nbr_sum = np.zeros_like(v)
        np.add.at(nbr_sum, e_a, v[e_b])
        return v + factor * (nbr_sum / deg - v)

    def project_to_sdf(v, iters=3, eps=0.0005):
        vp = v.copy()
        for _ in range(iters):
            vx, vy, vz = vp[:, 0], vp[:, 1], vp[:, 2]
            d = sdf_fn(vx, vy, vz)
            gx = (sdf_fn(vx + eps, vy, vz) - sdf_fn(vx - eps, vy, vz)) / (2.0 * eps)
            gy = (sdf_fn(vx, vy + eps, vz) - sdf_fn(vx, vy - eps, vz)) / (2.0 * eps)
            gz = (sdf_fn(vx, vy, vz + eps) - sdf_fn(vx, vy, vz - eps)) / (2.0 * eps)
            gnorm2 = gx*gx + gy*gy + gz*gz + 1e-10
            step = np.clip(d / gnorm2, -0.45 * h, 0.45 * h)
            vp[:, 0] -= step * gx
            vp[:, 1] -= step * gy
            vp[:, 2] -= step * gz
        return vp

    for _ in range(3):
        verts = laplacian_step(verts, 0.42)
        verts = laplacian_step(verts, -0.43)
    verts = project_to_sdf(verts, iters=3)
    verts = laplacian_step(verts, 0.22)
    verts = project_to_sdf(verts, iters=2)
    print(f"[Mesh] Extracted {len(verts):,} verts, {len(quads):,} quads in {time.time()-t0:.2f}s")
    return verts, quads


def build_creature_mesh(col):
    verts, quads = extract_surface_nets(
        eval_creature_sdf,
        bbox_min=(-0.22, -1.42, -0.02),
        bbox_max=( 0.22,  0.94,  0.88),
        voxel_size=VOXEL_SIZE,
    )
    mesh = bpy.data.meshes.new("ThalassocyonMesh")
    mesh.from_pydata(verts.tolist(), [], quads.tolist())
    mesh.update()

    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.normal_update()
    # Keep strictly single continuous body component
    visited = set()
    islands = []
    for v in bm.verts:
        if v.index in visited: continue
        comp, stack = [], [v]
        visited.add(v.index)
        while stack:
            cur = stack.pop()
            comp.append(cur)
            for e in cur.link_edges:
                ov = e.other_vert(cur)
                if ov.index not in visited:
                    visited.add(ov.index)
                    stack.append(ov)
        islands.append(comp)
    if len(islands) > 1:
        islands.sort(key=len, reverse=True)
        for comp in islands[1:]:
            bmesh.ops.delete(bm, geom=comp, context='VERTS')

    for f in bm.faces:
        f.material_index = 0
        f.smooth = True
    n_body_verts = len(bm.verts)

    # Add smooth predator eyeballs seated seamlessly inside recessed watertight eye sockets
    ec_r = SKEL["eye_center"]
    for side in (1.0, -1.0):
        center = Vector((side * float(ec_r[0]), float(ec_r[1]), float(ec_r[2])))
        gaze = Vector((side * 0.56, 0.83, -0.03)).normalized()
        rot_mat = gaze.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        rot_mat.translation = center
        ret = bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=18, radius=0.0188, matrix=rot_mat)
        verts_set = set(ret["verts"])
        for f in bm.faces:
            if all(v in verts_set for v in f.verts):
                f.material_index = 1
                f.smooth = True

    bm.to_mesh(mesh)
    bm.free()
    mesh.update()

    compute_biological_attributes(mesh, n_body_verts)

    mesh_obj = bpy.data.objects.new("Thalassocyon", mesh)
    col.objects.link(mesh_obj)
    mesh_obj.data.materials.append(build_body_material())
    mesh_obj.data.materials.append(build_eye_material())
    return mesh_obj, n_body_verts


# ==============================================================================
# 4. BIOLOGICAL COLORATION, REST-POSE ATTRIBUTES & 100% PROCEDURAL SHADERS
# ==============================================================================
def compute_biological_attributes(mesh, n_body_verts):
    n_verts = len(mesh.vertices)
    vco = np.empty(n_verts * 3, dtype=np.float32)
    mesh.vertices.foreach_get("co", vco)
    vco = vco.reshape(-1, 3)

    # Rest-pose coordinates keep 3D procedural textures locked to skin during animation
    rest_attr = mesh.attributes.new("rest_pos", 'FLOAT_VECTOR', 'POINT')
    rest_attr.data.foreach_set("vector", vco.ravel())

    x, y, z = vco[:, 0], vco[:, 1], vco[:, 2]
    ax = np.abs(x)
    _, parts = eval_creature_sdf(x, y, z, return_parts=True)

    cy_kn = np.array([-1.36, -1.08, -0.76, -0.44, -0.20,  0.05,  0.26,  0.48,  0.65,  0.89], dtype=np.float32)
    cz_kn = np.array([ 0.258, 0.262, 0.382, 0.500, 0.525, 0.520, 0.530, 0.638, 0.725, 0.655], dtype=np.float32)
    z_center = np.interp(y, cy_kn, cz_kn)
    rel_z = z - z_center

    m_nose   = (1.0 - smoothstep(0.002, 0.013, parts["nose"])) * smoothstep(0.862, 0.876, y)
    m_claw   = (1.0 - smoothstep(0.001, 0.0085, parts["claws"])) * (1.0 - smoothstep(0.022, 0.032, z))
    m_scute  = (1.0 - smoothstep(0.001, 0.011, parts["scutes"])) * (1.0 - smoothstep(0.014, 0.028, ax))
    m_pad    = (1.0 - smoothstep(0.001, 0.009, parts["pads"])) * (1.0 - smoothstep(0.008, 0.020, z))
    m_ear_in = (1.0 - smoothstep(0.001, 0.014, parts["ear_hollow"])) * smoothstep(0.75, 0.79, z)
    m_mouth  = (1.0 - smoothstep(0.001, 0.012, parts["mouth"])) * smoothstep(0.71, 0.75, y)

    warp = (0.020 * np.sin(y * 11.5 + ax * 14.0) +
            0.012 * np.cos(y * 23.0 - z * 19.0) +
            0.008 * np.sin(x * 31.0 + y * 17.0))

    m_dorsal = smoothstep(-0.025, 0.075, rel_z + warp)
    m_dorsal *= smoothstep(0.22, 0.40, z + np.where(y < -0.45, 0.35, 0.0))

    m_belly = (1.0 - smoothstep(-0.088, -0.008, rel_z + warp * 0.7)) * (1.0 - smoothstep(0.055, 0.118, ax))
    m_belly *= smoothstep(0.20, 0.34, z + np.where(y < -0.45, 0.30, 0.0))

    m_legs_dark   = (1.0 - smoothstep(0.06, 0.32, z + warp * 1.5)) * smoothstep(-0.52, -0.38, y)
    m_tail_tip    = 1.0 - smoothstep(-1.36, -0.96, y + warp * 1.6)
    m_ear_tip     = smoothstep(0.795, 0.832, z) * smoothstep(0.055, 0.082, ax)
    m_muzzle_dark = smoothstep(0.78, 0.87, y) * smoothstep(0.642, 0.678, z)
    m_points      = np.clip(np.maximum.reduce([m_legs_dark, m_tail_tip, m_ear_tip, m_muzzle_dark * 0.80]), 0.0, 1.0)

    ec = SKEL["eye_center"]
    d_eye_dist = np.sqrt((ax - ec[0])**2 + (y - ec[1])**2 + (z - ec[2])**2)
    m_eyeliner = (1.0 - smoothstep(0.020, 0.038, d_eye_dist)) * smoothstep(0.66, 0.70, y)
    d_brow_pip = np.sqrt(((ax - 0.033)/0.017)**2 + ((y - 0.734)/0.020)**2 + ((z - 0.766)/0.014)**2)
    m_brow_pip = 1.0 - smoothstep(0.50, 1.25, d_brow_pip)

    s1 = np.sin(y * 30.0 + 1.9 * np.sin(z * 24.0 + ax * 16.0)) * np.cos(z * 34.0 + 1.6 * np.cos(y * 21.0))
    s2 = np.sin((y - 0.38 * z) * 48.0 + 1.4 * np.sin(ax * 25.0)) * np.cos((z + 0.25 * y) * 36.0)
    m_dapple   = smoothstep(0.14, 0.54, 0.58 * s1 + 0.42 * s2)
    flank_zone = (1.0 - m_belly * 0.9) * smoothstep(0.16, 0.36, z + np.where(y < -0.45, 0.35, 0.0)) * (1.0 - smoothstep(0.54, 0.70, y))
    tail_rings = smoothstep(0.10, 0.62, np.sin(y * 44.0 + 0.8 * np.sin(z * 20.0))) * (1.0 - smoothstep(-0.50, -0.38, y)) * (1.0 - m_belly * 0.85)
    m_spots    = np.clip(np.maximum(m_dapple * flank_zone * 0.92, tail_rings * 0.85), 0.0, 1.0)

    for name, arr in (
        ("m_nose", m_nose), ("m_claw", m_claw), ("m_scute", m_scute), ("m_pad", m_pad),
        ("m_dorsal", m_dorsal), ("m_belly", m_belly), ("m_points", m_points),
        ("m_spots", m_spots), ("m_eyeliner", m_eyeliner), ("m_brow_pip", m_brow_pip),
        ("m_ear_in", m_ear_in), ("m_mouth", m_mouth),
    ):
        a = mesh.attributes.new(name, 'FLOAT', 'POINT')
        a.data.foreach_set("value", arr.astype(np.float32))

    # Rich wildlife PBR linear albedos (calibrated for AgX + glTF)
    c_flank  = np.array([0.145, 0.090, 0.048], dtype=np.float32)  # warm coastal sandstone-ochre
    c_dorsal = np.array([0.017, 0.025, 0.032], dtype=np.float32)  # deep wet-basalt charcoal slate
    c_spot   = np.array([0.012, 0.014, 0.016], dtype=np.float32)  # dark umber-slate dapples
    c_belly  = np.array([0.315, 0.270, 0.210], dtype=np.float32)  # pale sea-foam bone cream
    c_points = np.array([0.018, 0.016, 0.015], dtype=np.float32)  # tidepool-darkened distal legs & tail tip
    c_scute  = np.array([0.014, 0.017, 0.020], dtype=np.float32)  # dark basalt osteoderm horn
    c_claw   = np.array([0.022, 0.017, 0.012], dtype=np.float32)  # dark keratin claw
    c_nose   = np.array([0.007, 0.007, 0.009], dtype=np.float32)  # wet obsidian rhinarium
    c_ear_in = np.array([0.145, 0.082, 0.068], dtype=np.float32)  # warm fleshy inner ear concha
    c_brow   = np.array([0.295, 0.200, 0.102], dtype=np.float32)  # expressive golden-ochre brow pips

    def lerp3(a, b, f):
        return a * (1.0 - f[:, None]) + b * f[:, None]

    col = np.broadcast_to(c_flank, (n_verts, 3)).copy()
    col = lerp3(col, c_dorsal, m_dorsal * 0.96)
    col = lerp3(col, c_spot,   m_spots * 0.88)
    col = lerp3(col, c_belly,  m_belly * 0.95)
    col = lerp3(col, c_points, m_points * 0.94)
    col = lerp3(col, c_ear_in, m_ear_in * 0.85)
    col = lerp3(col, c_brow,   m_brow_pip * 0.82)
    col = lerp3(col, c_nose,   m_eyeliner * 0.90)
    col = lerp3(col, c_nose,   m_mouth * 0.88)
    col = lerp3(col, c_scute,  m_scute * 0.95)
    col = lerp3(col, c_claw,   m_claw * 0.95)
    col = lerp3(col, c_nose,   m_pad * 0.92)
    col = lerp3(col, c_nose,   m_nose * 0.99)

    if n_verts > n_body_verts:
        ev = vco[n_body_verts:]
        edx = np.abs(ev[:, 0]) - ec[0]
        edy = ev[:, 1] - ec[1]
        edz = ev[:, 2] - ec[2]
        elen = np.sqrt(edx*edx + edy*edy + edz*edz + 1e-12)
        gaze = np.array([0.56, 0.83, -0.03], dtype=np.float32)
        gaze /= np.linalg.norm(gaze)
        dotg = (edx * gaze[0] + edy * gaze[1] + edz * gaze[2]) / elen
        ecol = np.zeros((len(ev), 3), dtype=np.float32)
        ecol[:] = [0.020, 0.012, 0.008]
        iris_m  = smoothstep(0.74, 0.82, dotg)
        pupil_m = smoothstep(0.928, 0.946, dotg)
        ecol = ecol * (1.0 - iris_m[:, None]) + np.array([0.65, 0.30, 0.02], dtype=np.float32) * iris_m[:, None]
        ecol = ecol * (1.0 - pupil_m[:, None]) + np.array([0.004, 0.004, 0.005], dtype=np.float32) * pupil_m[:, None]
        col[n_body_verts:] = ecol

    rgba = np.ones((n_verts, 4), dtype=np.float32)
    rgba[:, :3] = np.clip(col, 0.0, 1.0)
    vc = mesh.color_attributes.new("Color", 'FLOAT_COLOR', 'POINT')
    vc.data.foreach_set("color", rgba.ravel())


def build_body_material():
    """100% procedural Cycles skin/pelt/keratin/nose shader (zero image files, clean glTF fallback)."""
    mat = bpy.data.materials.new("ThalassocyonSkin")
    nt = mat.node_tree
    nt.nodes.clear()
    out  = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    # Clean glTF scalar fallback values (no sheen halo in glTF viewers!)
    bsdf.inputs["Roughness"].default_value = 0.62
    bsdf.inputs["Metallic"].default_value = 0.0
    bsdf.inputs["Sheen Weight"].default_value = 0.0
    bsdf.inputs["Specular IOR Level"].default_value = 0.36
    bsdf.inputs["Subsurface Weight"].default_value = 0.05
    bsdf.inputs["Subsurface Radius"].default_value = (0.85, 0.35, 0.18)
    bsdf.inputs["Subsurface Scale"].default_value = 0.005
    bsdf.inputs["Coat Roughness"].default_value = 0.10

    rest = nt.nodes.new("ShaderNodeAttribute"); rest.attribute_name = "rest_pos"
    vcol = nt.nodes.new("ShaderNodeAttribute"); vcol.attribute_name = "Color"

    def attr_fac(name):
        n = nt.nodes.new("ShaderNodeAttribute"); n.attribute_name = name
        return n.outputs["Fac"]

    f_nose   = attr_fac("m_nose")
    f_claw   = attr_fac("m_claw")
    f_scute  = attr_fac("m_scute")
    f_dorsal = attr_fac("m_dorsal")
    f_points = attr_fac("m_points")

    # Macro organic tonal breakup + domain-warped Voronoi coastal dapples
    n_macro = nt.nodes.new("ShaderNodeTexNoise")
    n_macro.inputs["Scale"].default_value = 7.5
    n_macro.inputs["Detail"].default_value = 8.0
    n_macro.inputs["Roughness"].default_value = 0.65
    n_macro.inputs["Distortion"].default_value = 0.6
    nt.links.new(rest.outputs["Vector"], n_macro.inputs["Vector"])

    mix_warp = nt.nodes.new("ShaderNodeMix"); mix_warp.data_type = 'VECTOR'
    mix_warp.inputs["Factor"].default_value = 0.11
    nt.links.new(rest.outputs["Vector"], mix_warp.inputs[4])
    nt.links.new(n_macro.outputs["Color"], mix_warp.inputs[5])

    vor_spot = nt.nodes.new("ShaderNodeTexVoronoi")
    vor_spot.feature = 'F1'
    vor_spot.inputs["Scale"].default_value = 22.0
    vor_spot.inputs["Randomness"].default_value = 0.92
    nt.links.new(mix_warp.outputs[1], vor_spot.inputs["Vector"])

    spot_ramp = nt.nodes.new("ShaderNodeValToRGB")
    spot_ramp.color_ramp.elements[0].position = 0.14; spot_ramp.color_ramp.elements[0].color = (0.42, 0.43, 0.45, 1.0)
    spot_ramp.color_ramp.elements[1].position = 0.45; spot_ramp.color_ramp.elements[1].color = (1.16, 1.10, 1.04, 1.0)
    nt.links.new(vor_spot.outputs["Distance"], spot_ramp.inputs["Fac"])

    # Directional combed short-pelt hair strands & coarser tuft clumping
    map_fur = nt.nodes.new("ShaderNodeMapping")
    map_fur.inputs["Scale"].default_value = (180.0, 26.0, 180.0)
    nt.links.new(rest.outputs["Vector"], map_fur.inputs["Vector"])
    n_fur = nt.nodes.new("ShaderNodeTexNoise")
    n_fur.inputs["Scale"].default_value = 1.9; n_fur.inputs["Detail"].default_value = 10.0; n_fur.inputs["Roughness"].default_value = 0.72
    nt.links.new(map_fur.outputs["Vector"], n_fur.inputs["Vector"])

    map_tuft = nt.nodes.new("ShaderNodeMapping")
    map_tuft.inputs["Scale"].default_value = (45.0, 12.0, 45.0)
    nt.links.new(rest.outputs["Vector"], map_tuft.inputs["Vector"])
    n_tuft = nt.nodes.new("ShaderNodeTexNoise")
    n_tuft.inputs["Scale"].default_value = 1.5; n_tuft.inputs["Detail"].default_value = 6.0
    nt.links.new(map_tuft.outputs["Vector"], n_tuft.inputs["Vector"])

    # Guard-hair ticking
    fur_tick = nt.nodes.new("ShaderNodeValToRGB")
    fur_tick.color_ramp.elements[0].position = 0.28; fur_tick.color_ramp.elements[0].color = (0.62, 0.60, 0.58, 1.0)
    fur_tick.color_ramp.elements[1].position = 0.74; fur_tick.color_ramp.elements[1].color = (1.30, 1.26, 1.20, 1.0)
    nt.links.new(n_fur.outputs["Fac"], fur_tick.inputs["Fac"])

    mul1 = nt.nodes.new("ShaderNodeMix"); mul1.data_type = 'RGBA'; mul1.blend_type = 'MULTIPLY'
    mul1.inputs["Factor"].default_value = 0.50
    nt.links.new(vcol.outputs["Color"], mul1.inputs[6])
    nt.links.new(spot_ramp.outputs["Color"], mul1.inputs[7])

    mul2 = nt.nodes.new("ShaderNodeMix"); mul2.data_type = 'RGBA'; mul2.blend_type = 'MULTIPLY'
    mul2.inputs["Factor"].default_value = 0.62
    nt.links.new(mul1.outputs[2], mul2.inputs[6])
    nt.links.new(fur_tick.outputs["Color"], mul2.inputs[7])

    # Subtle Cycles-only grazing pelt softness via LayerWeight (avoids glTF sheen bug!)
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.18
    lw_mul = nt.nodes.new("ShaderNodeMath"); lw_mul.operation = 'MULTIPLY'
    nt.links.new(lw.outputs["Facing"], lw_mul.inputs[0]); lw_mul.inputs[1].default_value = 0.16
    rim_mix = nt.nodes.new("ShaderNodeMix"); rim_mix.data_type = 'RGBA'; rim_mix.blend_type = 'SCREEN'
    rim_mix.inputs[7].default_value = (0.14, 0.13, 0.11, 1.0)
    nt.links.new(lw_mul.outputs["Value"], rim_mix.inputs["Factor"])
    nt.links.new(mul2.outputs[2], rim_mix.inputs[6])

    # Ambient Occlusion cavity depth
    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.inputs["Distance"].default_value = 0.11; ao.samples = 8
    ao_ramp = nt.nodes.new("ShaderNodeValToRGB")
    ao_ramp.color_ramp.elements[0].position = 0.22; ao_ramp.color_ramp.elements[0].color = (0.28, 0.25, 0.22, 1.0)
    ao_ramp.color_ramp.elements[1].position = 0.90; ao_ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    nt.links.new(ao.outputs["AO"], ao_ramp.inputs["Fac"])

    mul_ao = nt.nodes.new("ShaderNodeMix"); mul_ao.data_type = 'RGBA'; mul_ao.blend_type = 'MULTIPLY'
    mul_ao.inputs["Factor"].default_value = 0.88
    nt.links.new(rim_mix.outputs[2], mul_ao.inputs[6])
    nt.links.new(ao_ramp.outputs["Color"], mul_ao.inputs[7])

    # Salt-weathered ridge tint on dorsal keratin scutes + pure obsidian wet nose
    scute_wear = nt.nodes.new("ShaderNodeMix"); scute_wear.data_type = 'RGBA'
    scute_wear.inputs[7].default_value = (0.095, 0.092, 0.085, 1.0)
    scute_f = nt.nodes.new("ShaderNodeMath"); scute_f.operation = 'MULTIPLY'
    nt.links.new(f_scute, scute_f.inputs[0]); nt.links.new(n_macro.outputs["Fac"], scute_f.inputs[1])
    nt.links.new(scute_f.outputs["Value"], scute_wear.inputs["Factor"])
    nt.links.new(mul_ao.outputs[2], scute_wear.inputs[6])

    nose_col = nt.nodes.new("ShaderNodeMix"); nose_col.data_type = 'RGBA'
    nose_col.inputs[7].default_value = (0.007, 0.007, 0.010, 1.0)
    nt.links.new(f_nose, nose_col.inputs["Factor"])
    nt.links.new(scute_wear.outputs[2], nose_col.inputs[6])
    nt.links.new(nose_col.outputs[2], bsdf.inputs["Base Color"])

    # Biologically varied Roughness map
    r_val = nt.nodes.new("ShaderNodeMapRange")
    r_val.inputs["From Min"].default_value = 0.2; r_val.inputs["From Max"].default_value = 0.8
    r_val.inputs["To Min"].default_value = 0.62; r_val.inputs["To Max"].default_value = 0.78
    nt.links.new(n_tuft.outputs["Fac"], r_val.inputs["Value"])

    r_dors = nt.nodes.new("ShaderNodeMix"); r_dors.data_type = 'FLOAT'; r_dors.inputs[3].default_value = 0.48
    nt.links.new(f_dorsal, r_dors.inputs["Factor"]); nt.links.new(r_val.outputs["Result"], r_dors.inputs[2])

    r_pts = nt.nodes.new("ShaderNodeMix"); r_pts.data_type = 'FLOAT'; r_pts.inputs[3].default_value = 0.80
    nt.links.new(f_points, r_pts.inputs["Factor"]); nt.links.new(r_dors.outputs[0], r_pts.inputs[2])

    k_mask = nt.nodes.new("ShaderNodeMath"); k_mask.operation = 'MAXIMUM'
    nt.links.new(f_scute, k_mask.inputs[0]); nt.links.new(f_claw, k_mask.inputs[1])

    r_ker = nt.nodes.new("ShaderNodeMix"); r_ker.data_type = 'FLOAT'; r_ker.inputs[3].default_value = 0.34
    nt.links.new(k_mask.outputs["Value"], r_ker.inputs["Factor"]); nt.links.new(r_pts.outputs[0], r_ker.inputs[2])

    r_nose = nt.nodes.new("ShaderNodeMix"); r_nose.data_type = 'FLOAT'; r_nose.inputs[3].default_value = 0.14
    nt.links.new(f_nose, r_nose.inputs["Factor"]); nt.links.new(r_ker.outputs[0], r_nose.inputs[2])
    nt.links.new(r_nose.outputs[0], bsdf.inputs["Roughness"])

    # Clearcoat ONLY on wet nose (0.85) & keratin horn (0.18)
    c_ker  = nt.nodes.new("ShaderNodeMath"); c_ker.operation = 'MULTIPLY'
    nt.links.new(k_mask.outputs["Value"], c_ker.inputs[0]); c_ker.inputs[1].default_value = 0.18
    c_nose = nt.nodes.new("ShaderNodeMath"); c_nose.operation = 'MULTIPLY'
    nt.links.new(f_nose, c_nose.inputs[0]); c_nose.inputs[1].default_value = 0.85
    c_max  = nt.nodes.new("ShaderNodeMath"); c_max.operation = 'MAXIMUM'
    nt.links.new(c_ker.outputs["Value"], c_max.inputs[0]); nt.links.new(c_nose.outputs["Value"], c_max.inputs[1])
    nt.links.new(c_max.outputs["Value"], bsdf.inputs["Coat Weight"])

    # Multi-scale procedural bump: combed pelt + keratin striations + pebbled wet nose leather
    h_pelt = nt.nodes.new("ShaderNodeMix"); h_pelt.data_type = 'FLOAT'; h_pelt.inputs["Factor"].default_value = 0.35
    nt.links.new(n_fur.outputs["Fac"], h_pelt.inputs[2]); nt.links.new(n_tuft.outputs["Fac"], h_pelt.inputs[3])

    vor_nose = nt.nodes.new("ShaderNodeTexVoronoi"); vor_nose.inputs["Scale"].default_value = 520.0
    nt.links.new(rest.outputs["Vector"], vor_nose.inputs["Vector"])

    wave_ker = nt.nodes.new("ShaderNodeTexWave")
    wave_ker.wave_type = 'BANDS'; wave_ker.bands_direction = 'Y'
    wave_ker.inputs["Scale"].default_value = 32.0; wave_ker.inputs["Distortion"].default_value = 4.0; wave_ker.inputs["Detail"].default_value = 5.0
    nt.links.new(rest.outputs["Vector"], wave_ker.inputs["Vector"])

    h_ker = nt.nodes.new("ShaderNodeMix"); h_ker.data_type = 'FLOAT'
    nt.links.new(k_mask.outputs["Value"], h_ker.inputs["Factor"])
    nt.links.new(h_pelt.outputs[0], h_ker.inputs[2]); nt.links.new(wave_ker.outputs["Fac"], h_ker.inputs[3])

    h_all = nt.nodes.new("ShaderNodeMix"); h_all.data_type = 'FLOAT'
    nt.links.new(f_nose, h_all.inputs["Factor"])
    nt.links.new(h_ker.outputs[0], h_all.inputs[2]); nt.links.new(vor_nose.outputs["Distance"], h_all.inputs[3])

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.30; bump.inputs["Distance"].default_value = 0.0032
    nt.links.new(h_all.outputs[0], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def build_eye_material():
    """Procedural fibrous amber-gold predator eye with crisp black pupil & glossy wet cornea."""
    mat = bpy.data.materials.new("PredatorEye")
    nt = mat.node_tree
    nt.nodes.clear()
    out  = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    bsdf.inputs["Roughness"].default_value = 0.02
    bsdf.inputs["Coat Weight"].default_value = 1.0
    bsdf.inputs["Coat Roughness"].default_value = 0.01
    bsdf.inputs["IOR"].default_value = 1.44
    bsdf.inputs["Specular IOR Level"].default_value = 0.65

    ec = SKEL["eye_center"]
    rest  = nt.nodes.new("ShaderNodeAttribute"); rest.attribute_name = "rest_pos"
    sep   = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(rest.outputs["Vector"], sep.inputs["Vector"])
    abs_x = nt.nodes.new("ShaderNodeMath"); abs_x.operation = 'ABSOLUTE'
    nt.links.new(sep.outputs["X"], abs_x.inputs[0])
    comb  = nt.nodes.new("ShaderNodeCombineXYZ")
    nt.links.new(abs_x.outputs["Value"], comb.inputs["X"])
    nt.links.new(sep.outputs["Y"], comb.inputs["Y"])
    nt.links.new(sep.outputs["Z"], comb.inputs["Z"])

    sub_ec = nt.nodes.new("ShaderNodeVectorMath"); sub_ec.operation = 'SUBTRACT'
    sub_ec.inputs[1].default_value = (float(ec[0]), float(ec[1]), float(ec[2]))
    nt.links.new(comb.outputs["Vector"], sub_ec.inputs[0])
    norm_v = nt.nodes.new("ShaderNodeVectorMath"); norm_v.operation = 'NORMALIZE'
    nt.links.new(sub_ec.outputs["Vector"], norm_v.inputs[0])

    gaze_v = Vector((0.56, 0.83, -0.03)).normalized()
    dot_g  = nt.nodes.new("ShaderNodeVectorMath"); dot_g.operation = 'DOT_PRODUCT'
    dot_g.inputs[1].default_value = tuple(gaze_v)
    nt.links.new(norm_v.outputs["Vector"], dot_g.inputs[0])

    n_iris = nt.nodes.new("ShaderNodeTexNoise")
    n_iris.inputs["Scale"].default_value = 16.0; n_iris.inputs["Detail"].default_value = 6.0; n_iris.inputs["Distortion"].default_value = 0.6
    nt.links.new(norm_v.outputs["Vector"], n_iris.inputs["Vector"])

    iris_mod = nt.nodes.new("ShaderNodeMath"); iris_mod.operation = 'MULTIPLY_ADD'
    iris_mod.inputs[1].default_value = 0.035; iris_mod.inputs[2].default_value = -0.017
    nt.links.new(n_iris.outputs["Fac"], iris_mod.inputs[0])

    dot_mod = nt.nodes.new("ShaderNodeMath"); dot_mod.operation = 'ADD'
    nt.links.new(dot_g.outputs["Value"], dot_mod.inputs[0]); nt.links.new(iris_mod.outputs["Value"], dot_mod.inputs[1])

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    cr = ramp.color_ramp
    cr.elements[0].position = 0.66; cr.elements[0].color = (0.025, 0.016, 0.012, 1.0)
    cr.elements[1].position = 0.74; cr.elements[1].color = (0.04, 0.02, 0.008, 1.0)
    e2 = cr.elements.new(0.80); e2.color = (0.48, 0.19, 0.015, 1.0)
    e3 = cr.elements.new(0.88); e3.color = (0.88, 0.50, 0.04, 1.0)
    e4 = cr.elements.new(0.925); e4.color = (0.98, 0.70, 0.10, 1.0)
    e5 = cr.elements.new(0.942); e5.color = (0.005, 0.005, 0.007, 1.0)
    nt.links.new(dot_mod.outputs["Value"], ramp.inputs["Fac"])

    pupil_gt = nt.nodes.new("ShaderNodeMapRange")
    pupil_gt.inputs["From Min"].default_value = 0.935; pupil_gt.inputs["From Max"].default_value = 0.948
    nt.links.new(dot_g.outputs["Value"], pupil_gt.inputs["Value"])

    mix_p = nt.nodes.new("ShaderNodeMix"); mix_p.data_type = 'RGBA'
    mix_p.inputs[7].default_value = (0.004, 0.004, 0.006, 1.0)
    nt.links.new(pupil_gt.outputs["Result"], mix_p.inputs["Factor"])
    nt.links.new(ramp.outputs["Color"], mix_p.inputs[6])
    nt.links.new(mix_p.outputs[2], bsdf.inputs["Base Color"])
    return mat


# ==============================================================================
# 5. QUADRUPED ARMATURE (ONE ARMATURE IN 'creature', FOOT BONES START WITH 'foot')
# ==============================================================================
def build_armature(col):
    arm_data = bpy.data.armatures.new("ThalassocyonRigData")
    arm_obj  = bpy.data.objects.new("ThalassocyonRig", arm_data)
    col.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm_data.edit_bones

    def add_bone(name, head, tail, parent=None, connect=False, deform=True):
        b = eb.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        b.use_deform = deform
        if parent is not None:
            b.parent = eb[parent]
            b.use_connect = connect
        return b

    def mirror_x(pt, side):
        return (side * float(pt[0]), float(pt[1]), float(pt[2]))

    add_bone("root", (0.0, 0.0, 0.0), (0.0, 0.25, 0.0), parent=None, deform=False)

    # Core spine, neck, head, jaw, ears
    add_bone("pelvis",  SKEL["pelvis"],  SKEL["spine_1"],  parent="root",    connect=False, deform=True)
    add_bone("spine_1", SKEL["spine_1"], SKEL["spine_2"],  parent="pelvis",  connect=True,  deform=True)
    add_bone("spine_2", SKEL["spine_2"], SKEL["spine_3"],  parent="spine_1", connect=True,  deform=True)
    add_bone("spine_3", SKEL["spine_3"], SKEL["chest"],    parent="spine_2", connect=True,  deform=True)
    add_bone("chest",   SKEL["chest"],   SKEL["neck_1"],   parent="spine_3", connect=True,  deform=True)
    add_bone("neck_1",  SKEL["neck_1"],  SKEL["neck_2"],   parent="chest",   connect=True,  deform=True)
    add_bone("neck_2",  SKEL["neck_2"],  SKEL["neck_3"],   parent="neck_1",  connect=True,  deform=True)
    add_bone("neck_3",  SKEL["neck_3"],  SKEL["head"],     parent="neck_2",  connect=True,  deform=True)
    add_bone("head",    SKEL["head"],    SKEL["head_tip"], parent="neck_3",  connect=True,  deform=True)
    add_bone("jaw",     SKEL["jaw"],     SKEL["jaw_tip"],  parent="head",    connect=False, deform=True)

    for side, sfx in ((-1.0, "L"), (1.0, "R")):
        add_bone(f"ear_{sfx}", mirror_x(SKEL["ear_base"], side), mirror_x(SKEL["ear_tip"], side),
                 parent="head", connect=False, deform=True)

    # 6-segment counterbalance tail
    add_bone("tail_1", SKEL["tail_0"], SKEL["tail_1"], parent="pelvis", connect=False, deform=True)
    for i in range(2, 7):
        add_bone(f"tail_{i}", SKEL[f"tail_{i-1}"], SKEL[f"tail_{i}"], parent=f"tail_{i-1}", connect=True, deform=True)

    # Limbs (deform bones + non-deform zero-slide IK controllers)
    for side, sfx in ((-1.0, "L"), (1.0, "R")):
        sc, sh, el, wr = (mirror_x(SKEL[k], side) for k in ("scapula_top", "shoulder", "elbow", "wrist"))
        pf_b, pf_t     = mirror_x(SKEL["paw_F_base"], side), mirror_x(SKEL["paw_F_tip"], side)

        add_bone(f"scapula_{sfx}",   sc,   sh,   parent="chest",            connect=False, deform=True)
        add_bone(f"upper_arm_{sfx}", sh,   el,   parent=f"scapula_{sfx}",   connect=True,  deform=True)
        add_bone(f"forearm_{sfx}",   el,   wr,   parent=f"upper_arm_{sfx}", connect=True,  deform=True)
        add_bone(f"wrist_{sfx}",     wr,   pf_b, parent=f"forearm_{sfx}",   connect=True,  deform=True)
        add_bone(f"foot_F{sfx}",     pf_b, pf_t, parent=f"wrist_{sfx}",     connect=True,  deform=True)
        for bname in (f"upper_arm_{sfx}", f"forearm_{sfx}", f"wrist_{sfx}"):
            eb[bname].align_roll(Vector((1.0, 0.0, 0.0)))
        eb[f"foot_F{sfx}"].align_roll(Vector((0.0, 0.0, 1.0)))

        add_bone(f"ik_F{sfx}",  pf_b, pf_t, parent="root",         connect=False, deform=False)
        eb[f"ik_F{sfx}"].align_roll(Vector((0.0, 0.0, 1.0)))
        add_bone(f"piv_F{sfx}", pf_b, wr,   parent=f"ik_F{sfx}",   connect=False, deform=False)
        eb[f"piv_F{sfx}"].align_roll(Vector((1.0, 0.0, 0.0)))
        add_bone(f"tgt_F{sfx}", wr, (wr[0], wr[1], wr[2] + 0.04), parent=f"piv_F{sfx}", connect=True, deform=False)
        pole_f = (el[0], el[1] - 0.60, el[2] + 0.02)
        add_bone(f"pole_F{sfx}", pole_f, (pole_f[0], pole_f[1] - 0.08, pole_f[2]), parent="root", connect=False, deform=False)

        hp, kn, hk = (mirror_x(SKEL[k], side) for k in ("hip", "knee", "hock"))
        pb_b, pb_t = mirror_x(SKEL["paw_B_base"], side), mirror_x(SKEL["paw_B_tip"], side)

        add_bone(f"thigh_{sfx}", hp,   kn,   parent="pelvis",       connect=False, deform=True)
        add_bone(f"shin_{sfx}",  kn,   hk,   parent=f"thigh_{sfx}", connect=True,  deform=True)
        add_bone(f"hock_{sfx}",  hk,   pb_b, parent=f"shin_{sfx}",  connect=True,  deform=True)
        add_bone(f"foot_B{sfx}", pb_b, pb_t, parent=f"hock_{sfx}",  connect=True,  deform=True)
        for bname in (f"thigh_{sfx}", f"shin_{sfx}", f"hock_{sfx}"):
            eb[bname].align_roll(Vector((1.0, 0.0, 0.0)))
        eb[f"foot_B{sfx}"].align_roll(Vector((0.0, 0.0, 1.0)))

        add_bone(f"ik_B{sfx}",  pb_b, pb_t, parent="root",       connect=False, deform=False)
        eb[f"ik_B{sfx}"].align_roll(Vector((0.0, 0.0, 1.0)))
        add_bone(f"piv_B{sfx}", pb_b, hk,   parent=f"ik_B{sfx}", connect=False, deform=False)
        eb[f"piv_B{sfx}"].align_roll(Vector((1.0, 0.0, 0.0)))
        add_bone(f"tgt_B{sfx}", hk, (hk[0], hk[1], hk[2] + 0.04), parent=f"piv_B{sfx}", connect=True, deform=False)
        pole_b = (kn[0], kn[1] + 0.60, kn[2] + 0.02)
        add_bone(f"pole_B{sfx}", pole_b, (pole_b[0], pole_b[1] + 0.08, pole_b[2]), parent="root", connect=False, deform=False)

    bpy.ops.object.mode_set(mode='POSE')
    pb = arm_obj.pose.bones
    for b in pb:
        b.rotation_mode = 'XYZ'

    def setup_leg_ik(lower_name, meta_name, foot_name, ik_name, tgt_name, pole_name):
        ik_con = pb[lower_name].constraints.new('IK')
        ik_con.target = arm_obj; ik_con.subtarget = tgt_name
        ik_con.pole_target = arm_obj; ik_con.pole_subtarget = pole_name
        ik_con.chain_count = 2; ik_con.iterations = 500; ik_con.use_stretch = False

        # Exact wrapped 360-deg pole calibration so rest pose has < 0.08 mm error
        rest_mid = arm_data.bones[lower_name].head_local.copy()
        best_ang, best_err = 0.0, 1e9
        for deg in range(-180, 180, 5):
            ik_con.pole_angle = math.radians(deg)
            bpy.context.view_layer.update()
            err = (pb[lower_name].head - rest_mid).length
            if err < best_err: best_err, best_ang = err, deg
        fine_best = best_ang
        for tenths in range(-50, 51):
            ang = ((best_ang + tenths * 0.1 + 180.0) % 360.0) - 180.0
            ik_con.pole_angle = math.radians(ang)
            bpy.context.view_layer.update()
            err = (pb[lower_name].head - rest_mid).length
            if err < best_err: best_err, fine_best = err, ang
        ik_con.pole_angle = math.radians(fine_best)

        dt_con = pb[meta_name].constraints.new('DAMPED_TRACK')
        dt_con.target = arm_obj; dt_con.subtarget = ik_name
        dt_con.head_tail = 0.0; dt_con.track_axis = 'TRACK_Y'

        cr_con = pb[foot_name].constraints.new('COPY_ROTATION')
        cr_con.target = arm_obj; cr_con.subtarget = ik_name
        cr_con.target_space = 'WORLD'; cr_con.owner_space = 'WORLD'

    for sfx in ("L", "R"):
        setup_leg_ik(f"forearm_{sfx}", f"wrist_{sfx}", f"foot_F{sfx}", f"ik_F{sfx}", f"tgt_F{sfx}", f"pole_F{sfx}")
        setup_leg_ik(f"shin_{sfx}",    f"hock_{sfx}",  f"foot_B{sfx}", f"ik_B{sfx}", f"tgt_B{sfx}", f"pole_B{sfx}")

    bpy.ops.object.mode_set(mode='OBJECT')
    print("[Rig] Built ThalassocyonRig with calibrated zero-slide 3-segment limb IK")
    return arm_obj


# ==============================================================================
# 6. SDF-ZONE + GRAPH-LAPLACIAN DIFFUSED SKINNING WEIGHTS (4 WEIGHTS/VERT)
# ==============================================================================
def bind_smooth_skinning(mesh_obj, arm_obj, n_body_verts):
    t0 = time.time()
    mesh = mesh_obj.data
    n_verts = len(mesh.vertices)
    vco = np.empty(n_verts * 3, dtype=np.float32)
    mesh.vertices.foreach_get("co", vco)
    vco = vco.reshape(-1, 3)

    deform_bones = [b for b in arm_obj.data.bones if b.use_deform]
    bone_names = [b.name for b in deform_bones]
    b_idx = {name: i for i, name in enumerate(bone_names)}
    n_bones = len(bone_names)
    heads = np.array([list(b.head_local) for b in deform_bones], dtype=np.float32)
    tails = np.array([list(b.tail_local) for b in deform_bones], dtype=np.float32)

    bx, by, bz = vco[:n_body_verts, 0], vco[:n_body_verts, 1], vco[:n_body_verts, 2]
    abs_x = np.abs(bx)

    zones = eval_anatomical_zone_sdfs(bx, by, bz)
    z_keys = ["core", "tail", "flimb_L", "flimb_R", "hlimb_L", "hlimb_R"]
    D_z = np.stack([zones[k] for k in z_keys], axis=1)
    D_z[:, 0] -= 0.006
    tau = 0.022
    logits = -(D_z - D_z.min(axis=1, keepdims=True)) / tau
    probs = np.exp(np.clip(logits, -40.0, 0.0))
    probs /= probs.sum(axis=1, keepdims=True)
    p_zone = {k: probs[:, idx] for idx, k in enumerate(z_keys)}

    is_ear_L = (bz > 0.766) & (by < 0.648) & (by > 0.475) & (bx < -0.048)
    is_ear_R = (bz > 0.766) & (by < 0.648) & (by > 0.475) & (bx >  0.048)
    is_jaw   = (by > 0.650) & (bz < 0.648) & (bz > 0.590) & (abs_x < 0.056)

    def bone_zone_key(name):
        if name.startswith("tail_"): return "tail"
        if name in ("scapula_L", "upper_arm_L", "forearm_L", "wrist_L", "foot_FL"): return "flimb_L"
        if name in ("scapula_R", "upper_arm_R", "forearm_R", "wrist_R", "foot_FR"): return "flimb_R"
        if name in ("thigh_L", "shin_L", "hock_L", "foot_BL"): return "hlimb_L"
        if name in ("thigh_R", "shin_R", "hock_R", "foot_BR"): return "hlimb_R"
        return "core"

    W = np.zeros((n_body_verts, n_bones), dtype=np.float32)
    for zk in z_keys:
        z_bones = [i for i, name in enumerate(bone_names) if bone_zone_key(name) == zk]
        W_sub = np.zeros((n_body_verts, len(z_bones)), dtype=np.float32)
        for loc_i, bi in enumerate(z_bones):
            name = bone_names[bi]
            a, b = heads[bi], tails[bi]
            ab = b - a
            ab2 = float(np.dot(ab, ab)) + 1e-12
            pa = vco[:n_body_verts] - a
            t = np.clip((pa[:, 0]*ab[0] + pa[:, 1]*ab[1] + pa[:, 2]*ab[2]) / ab2, 0.0, 1.0)
            closest = a + t[:, None] * ab[None, :]
            diff = vco[:n_body_verts] - closest
            if zk == "core" and name not in ("ear_L", "ear_R", "jaw"):
                dist = np.sqrt(0.35 * diff[:, 0]**2 + diff[:, 1]**2 + 0.55 * diff[:, 2]**2 + 1e-12)
                sig = 0.088
            elif zk == "tail":
                dist = np.sqrt(diff[:, 0]**2 + diff[:, 1]**2 + diff[:, 2]**2 + 1e-12)
                sig = 0.058
            else:
                dist = np.sqrt(diff[:, 0]**2 + diff[:, 1]**2 + diff[:, 2]**2 + 1e-12)
                sig = 0.048 if name.startswith(("scapula_", "upper_arm_", "thigh_")) else 0.034
            aff = np.exp(-(dist / sig) ** 2.0)
            if name == "ear_L":   aff *= is_ear_L.astype(np.float32) * 8.0
            elif name == "ear_R": aff *= is_ear_R.astype(np.float32) * 8.0
            elif name == "jaw":   aff *= is_jaw.astype(np.float32) * 5.0
            elif name in ("head", "neck_3", "neck_2"):
                aff *= (~((is_ear_L | is_ear_R) & (abs_x > 0.068))).astype(np.float32)
                if name == "head":
                    aff *= (~(is_jaw & (bz < 0.635))).astype(np.float32)
            W_sub[:, loc_i] = aff

        s_sub = W_sub.sum(axis=1)
        zero_sub = s_sub < 1e-10
        if np.any(zero_sub):
            mids = np.array([0.5 * (heads[bi] + tails[bi]) for bi in z_bones], dtype=np.float32)
            pts_z = vco[:n_body_verts][zero_sub]
            best_loc = np.argmin(np.linalg.norm(pts_z[:, None, :] - mids[None, :, :], axis=2), axis=1)
            W_sub[zero_sub, best_loc] = 1.0
            s_sub = W_sub.sum(axis=1)
        W_sub /= s_sub[:, None]
        pz = p_zone[zk]
        for loc_i, bi in enumerate(z_bones):
            W[:, bi] += W_sub[:, loc_i] * pz

    W /= np.maximum(W.sum(axis=1, keepdims=True), 1e-8)

    pin_mask = np.zeros(n_body_verts, dtype=bool)
    is_paw_F_sole = (bz < 0.036) & (by > 0.26)
    is_paw_B_sole = (bz < 0.036) & (by < -0.16)
    for side_mask, sfx in ((bx < 0.0, "L"), (bx >= 0.0, "R")):
        mF = is_paw_F_sole & side_mask
        W[mF] = 0.0; W[mF, b_idx[f"foot_F{sfx}"]] = 1.0; pin_mask |= mF
        mB = is_paw_B_sole & side_mask
        W[mB] = 0.0; W[mB, b_idx[f"foot_B{sfx}"]] = 1.0; pin_mask |= mB
    face_rigid = (by > 0.695) & (bz > 0.665)
    W[face_rigid] = 0.0; W[face_rigid, b_idx["head"]] = 1.0; pin_mask |= face_rigid

    # 85-iteration surface Graph-Laplacian diffusion along connected mesh edges
    n_edges = len(mesh.edges)
    edge_v = np.empty(n_edges * 2, dtype=np.int32)
    mesh.edges.foreach_get("vertices", edge_v)
    edge_v = edge_v.reshape(-1, 2)
    body_e = edge_v[(edge_v[:, 0] < n_body_verts) & (edge_v[:, 1] < n_body_verts)]
    ea = np.concatenate([body_e[:, 0], body_e[:, 1]])
    eb = np.concatenate([body_e[:, 1], body_e[:, 0]])
    deg = np.maximum(np.bincount(ea, minlength=n_body_verts).astype(np.float32), 1.0)[:, None]

    W_pinned = W[pin_mask].copy()
    free_mask = ~pin_mask
    for _ in range(85):
        W_nbr = np.zeros_like(W)
        np.add.at(W_nbr, ea, W[eb])
        W[free_mask] = 0.40 * W[free_mask] + 0.60 * (W_nbr[free_mask] / deg[free_mask])
        W[pin_mask] = W_pinned

    top4 = np.argpartition(W, -4, axis=1)[:, -4:]
    top4_w = np.take_along_axis(W, top4, axis=1)
    top4_w[top4_w < 0.004] = 0.0
    top4_w /= np.maximum(top4_w.sum(axis=1, keepdims=True), 1e-8)

    vgroups = [mesh_obj.vertex_groups.new(name=name) for name in bone_names]
    for k in range(4):
        b_col, w_col = top4[:, k], top4_w[:, k]
        for vi in np.nonzero(w_col > 0.0)[0]:
            vgroups[b_col[vi]].add([int(vi)], float(w_col[vi]), 'REPLACE')
    if n_verts > n_body_verts:
        vgroups[b_idx["head"]].add(list(range(n_body_verts, n_verts)), 1.0, 'REPLACE')

    mesh_obj.parent = arm_obj
    arm_mod = mesh_obj.modifiers.new("Armature", 'ARMATURE')
    arm_mod.object = arm_obj
    arm_mod.use_deform_preserve_volume = True

    cs_mod = mesh_obj.modifiers.new("CorrectiveSmooth", 'CORRECTIVE_SMOOTH')
    cs_mod.factor = 0.48
    cs_mod.iterations = 5
    cs_mod.smooth_type = 'LENGTH_WEIGHTED'
    cs_mod.rest_source = 'ORCO'
    print(f"[Skin] Built & diffused 4-influence weights ({n_bones} deform bones) in {time.time()-t0:.2f}s")


# ==============================================================================
# 7. ZERO-SLIDE LOOPING FORWARD WALK CYCLE (300 FRAMES, 10 EXACT CYCLES)
# ==============================================================================
def animate_walk(arm_obj):
    t0 = time.time()
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode='POSE')
    pb = arm_obj.pose.bones

    # Lateral-sequence predator walk: BL (0.00) -> FL (0.22) -> BR (0.50) -> FR (0.72)
    LEGS = [
        ("ik_BL", "piv_BL", "pole_BL", None,        0.00, False, -1.0),
        ("ik_FL", "piv_FL", "pole_FL", "scapula_L", 0.22, True,  -1.0),
        ("ik_BR", "piv_BR", "pole_BR", None,        0.50, False,  1.0),
        ("ik_FR", "piv_FR", "pole_FR", "scapula_R", 0.72, True,   1.0),
    ]
    DF = DUTY_FACTOR
    SWING = 1.0 - DF
    TWO_PI = 2.0 * math.pi

    bone_rest_mat     = {b.name: arm_obj.data.bones[b.name].matrix_local.to_3x3() for b in pb}
    bone_rest_mat_inv = {k: m.inverted() for k, m in bone_rest_mat.items()}

    def set_world_delta_loc(bname, world_delta):
        pb[bname].location = bone_rest_mat_inv[bname] @ Vector(world_delta)

    def set_local_euler_from_world_xyz(bname, pitch_x, roll_y, yaw_z):
        R_w = Euler((pitch_x, roll_y, yaw_z), 'XYZ').to_matrix()
        R_rest = bone_rest_mat[bname]
        pb[bname].rotation_euler = (R_rest.transposed() @ R_w @ R_rest).to_euler('XYZ')

    def quintic(s):
        s = max(0.0, min(1.0, s))
        return s * s * s * (10.0 + s * (-15.0 + 6.0 * s))

    animated_bones = [
        "pelvis", "spine_1", "spine_2", "spine_3", "chest",
        "neck_1", "neck_2", "neck_3", "head", "jaw", "ear_L", "ear_R",
        "tail_1", "tail_2", "tail_3", "tail_4", "tail_5", "tail_6",
        "scapula_L", "scapula_R",
        "ik_FL", "ik_FR", "ik_BL", "ik_BR",
        "piv_FL", "piv_FR", "piv_BL", "piv_BR",
        "pole_FL", "pole_FR", "pole_BL", "pole_BR",
    ]

    for f in range(FRAME_START, FRAME_END + 1):
        t_cyc = (f - FRAME_START) / float(CYCLE_FRAMES)
        phi = t_cyc % 1.0
        world_y_body = t_cyc * STRIDE_LEN

        # 1. Pelvis / Center-of-Mass weight transfer & inverted-pendulum vault
        lat_shift_x = -0.025 * math.sin(TWO_PI * (phi - 0.06))
        vert_bob_z  = -0.014 * math.cos(2.0 * TWO_PI * (phi - 0.06))
        surge_y     =  0.008 * math.sin(2.0 * TWO_PI * (phi - 0.12))
        set_world_delta_loc("pelvis", (lat_shift_x, world_y_body + surge_y, vert_bob_z))

        pelv_pitch = math.radians( 2.2 * math.sin(2.0 * TWO_PI * (phi - 0.10)))
        pelv_roll  = math.radians(-4.6 * math.sin(TWO_PI * (phi - 0.25)))
        pelv_yaw   = math.radians(-5.4 * math.cos(TWO_PI * (phi - 0.02)))
        set_local_euler_from_world_xyz("pelvis", pelv_pitch, pelv_roll, pelv_yaw)

        # 2. Sinuous lateral S-wave spine + double-frequency flexion + chest roll
        sp_yaw_1 = math.radians( 3.2 * math.cos(TWO_PI * (phi - 0.05)))
        sp_yaw_2 = math.radians( 4.0 * math.cos(TWO_PI * (phi - 0.12)))
        sp_yaw_3 = math.radians( 3.4 * math.cos(TWO_PI * (phi - 0.20)))
        ch_yaw   = math.radians( 2.2 * math.cos(TWO_PI * (phi - 0.28)))

        sp_pit_1 = math.radians(-1.6 * math.sin(2.0 * TWO_PI * (phi - 0.14)))
        sp_pit_2 = math.radians(-2.0 * math.sin(2.0 * TWO_PI * (phi - 0.22)))
        sp_pit_3 = math.radians(-1.6 * math.sin(2.0 * TWO_PI * (phi - 0.30)))
        ch_pit   = math.radians( 2.4 * math.sin(2.0 * TWO_PI * (phi - 0.26)))
        ch_roll  = math.radians( 4.2 * math.sin(TWO_PI * (phi - 0.45)))

        set_local_euler_from_world_xyz("spine_1", sp_pit_1, math.radians(1.1 * math.sin(TWO_PI * (phi - 0.28))), sp_yaw_1)
        set_local_euler_from_world_xyz("spine_2", sp_pit_2, math.radians(1.4 * math.sin(TWO_PI * (phi - 0.34))), sp_yaw_2)
        set_local_euler_from_world_xyz("spine_3", sp_pit_3, math.radians(1.6 * math.sin(TWO_PI * (phi - 0.40))), sp_yaw_3)
        set_local_euler_from_world_xyz("chest",   ch_pit,   ch_roll, ch_yaw)

        # 3. Neck stride absorption, predator gaze stabilization, jaw & reactive ear bounce
        nk_pit_1 = math.radians( 3.0 * math.cos(2.0 * TWO_PI * (phi - 0.28)))
        nk_pit_2 = math.radians( 2.6 * math.cos(2.0 * TWO_PI * (phi - 0.34)))
        nk_pit_3 = math.radians( 1.5 * math.cos(2.0 * TWO_PI * (phi - 0.40)))
        nk_yaw_1 = math.radians(-2.2 * math.cos(TWO_PI * (phi - 0.30)))
        nk_yaw_2 = math.radians(-2.0 * math.cos(TWO_PI * (phi - 0.36)))
        nk_yaw_3 = math.radians(-1.4 * math.cos(TWO_PI * (phi - 0.42)))

        set_local_euler_from_world_xyz("neck_1", nk_pit_1, math.radians(-1.2 * math.sin(TWO_PI * (phi - 0.46))), nk_yaw_1)
        set_local_euler_from_world_xyz("neck_2", nk_pit_2, math.radians(-1.0 * math.sin(TWO_PI * (phi - 0.50))), nk_yaw_2)
        set_local_euler_from_world_xyz("neck_3", nk_pit_3, math.radians(-0.8 * math.sin(TWO_PI * (phi - 0.54))), nk_yaw_3)

        hd_pit = math.radians(-3.8 * math.cos(2.0 * TWO_PI * (phi - 0.38)))
        hd_yaw = math.radians( 2.0 * math.cos(TWO_PI * (phi - 0.44)))
        hd_rol = math.radians(-1.2 * math.sin(TWO_PI * (phi - 0.50)))
        set_local_euler_from_world_xyz("head", hd_pit, hd_rol, hd_yaw)

        jaw_pit = math.radians(-1.0 * (0.5 + 0.5 * math.sin(2.0 * TWO_PI * (phi - 0.35))))
        set_local_euler_from_world_xyz("jaw", jaw_pit, 0.0, 0.0)
        ear_bob = math.radians(4.0 * math.cos(2.0 * TWO_PI * (phi - 0.46)))
        set_local_euler_from_world_xyz("ear_L", ear_bob, math.radians( 1.8 * math.sin(TWO_PI * (phi - 0.45))), 0.0)
        set_local_euler_from_world_xyz("ear_R", ear_bob, math.radians(-1.8 * math.sin(TWO_PI * (phi - 0.45))), 0.0)

        # 4. Heavy muscular counterbalance tail travelling wave
        for ti in range(1, 7):
            lag = 0.095 * ti
            amp_yaw = 3.6 + 1.45 * ti
            amp_pit = 2.0 + 0.90 * ti
            t_yaw = math.radians(amp_yaw * math.sin(TWO_PI * (phi - 0.04 - lag)))
            t_pit = math.radians(amp_pit * math.cos(2.0 * TWO_PI * (phi - 0.08 - lag * 0.85)))
            t_rol = math.radians(1.3 * math.sin(TWO_PI * (phi - 0.15 - lag)))
            set_local_euler_from_world_xyz(f"tail_{ti}", t_pit, t_rol, t_yaw)

        # 5. Four Limbs: EXACT 0.000 mm planted stance + < 95% IK reach everywhere!
        for (ik_name, piv_name, pole_name, scap_name, ph_off, is_fore, side_s) in LEGS:
            leg_t  = t_cyc - ph_off
            step_k = math.floor(leg_t)
            u      = leg_t - step_k

            # Tuned center bias + push-off metacarpus flex keeps ALL 4 limbs < 94% reach!
            center_bias = 0.020 if is_fore else -0.010
            y_step_curr = (step_k + ph_off + 0.5 * DF) * STRIDE_LEN + center_bias

            if u <= DF:
                s = u / DF
                world_dx, world_dy, world_dz = 0.0, y_step_curr, 0.0
                foot_pitch = 0.0
                if is_fore:
                    # Smooth metacarpus roll over planted paw: +5 deg touchdown -> -38 deg push-off!
                    piv_pitch = math.radians(5.0 + 4.5 * math.sin(math.pi * min(s / 0.40, 1.0)) - 43.0 * (s ** 1.35))
                else:
                    piv_pitch = math.radians(12.0 + 4.5 * math.sin(math.pi * min(s / 0.35, 1.0)) - 42.0 * (s ** 1.35))
            else:
                sw = (u - DF) / SWING
                sw_y = quintic(max(0.0, min(1.0, (sw - 0.06) / 0.88)))
                world_dy = y_step_curr + sw_y * STRIDE_LEN
                world_dx = side_s * 0.014 * math.sin(math.pi * sw)
                lift_h   = 0.115 if is_fore else 0.100
                world_dz = lift_h * (math.sin(math.pi * (sw ** 0.82)) ** 1.45)

                if is_fore:
                    foot_pitch = math.radians(-26.0 * math.sin(math.pi * sw) * (1.0 - 0.62 * sw)
                                              + 7.0 * math.sin(math.pi * max(0.0, (sw - 0.62) / 0.38)))
                    base_lin  = -38.0 + (5.0 - (-38.0)) * quintic(sw)
                    fold      = -22.0 * (math.sin(math.pi * sw) ** 1.3)
                    piv_pitch = math.radians(base_lin + fold)
                else:
                    foot_pitch = math.radians(-22.0 * math.sin(math.pi * sw) * (1.0 - 0.60 * sw)
                                              + 5.0 * math.sin(math.pi * max(0.0, (sw - 0.65) / 0.35)))
                    base_lin  = -30.0 + (12.0 - (-30.0)) * quintic(sw)
                    fold      = -18.0 * (math.sin(math.pi * sw) ** 1.3)
                    piv_pitch = math.radians(base_lin + fold)

            set_world_delta_loc(ik_name, (world_dx, world_dy, world_dz))
            set_local_euler_from_world_xyz(ik_name, foot_pitch, 0.0, 0.0)
            set_local_euler_from_world_xyz(piv_name, piv_pitch - foot_pitch, 0.0, 0.0)
            set_world_delta_loc(pole_name, (lat_shift_x * 0.5, world_y_body, vert_bob_z))

            if scap_name is not None:
                sc_pitch  = math.radians(8.5 * math.cos(TWO_PI * (u - 0.04)))
                sc_rise_z = -0.011 * math.cos(TWO_PI * (u - 0.02)) + 0.004 * math.sin(TWO_PI * (u - 0.15))
                set_world_delta_loc(scap_name, (0.0, 0.0, sc_rise_z))
                set_local_euler_from_world_xyz(scap_name, sc_pitch, 0.0, 0.0)

        for bname in animated_bones:
            pb[bname].keyframe_insert("location", frame=f)
            pb[bname].keyframe_insert("rotation_euler", frame=f)

    if arm_obj.animation_data and arm_obj.animation_data.action:
        act  = arm_obj.animation_data.action
        slot = arm_obj.animation_data.action_slot
        bag  = act.layers[0].strips[0].channelbag(slot)
        for fc in bag.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = 'LINEAR'

    bpy.ops.object.mode_set(mode='OBJECT')
    print(f"[Walk] Keyframed {FRAME_END - FRAME_START + 1} frames ({STRIDE_LEN*10:.1f} m forward walk) in {time.time()-t0:.2f}s")


# ==============================================================================
# 8. PROCEDURAL COASTAL BASALT ENVIRONMENT, LIGHTING & TRACKING CAMERAS
# ==============================================================================
def build_environment_and_cameras(scene):
    env_col = bpy.data.collections.new("environment")
    scene.collection.children.link(env_col)

    # 1) Expansive flat weathered coastal basalt/shale tidal flat
    #    Naturalistic domain-warped rock grain, subtle organic fissures & damp sheen patches
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=4, y_segments=4, size=48.0)
    g_mesh = bpy.data.meshes.new("CoastalGroundMesh")
    bm.to_mesh(g_mesh); bm.free()
    ground = bpy.data.objects.new("CoastalBasaltFlat", g_mesh)
    ground.location = (0.0, 4.5, 0.0)
    env_col.objects.link(ground)

    gmat = bpy.data.materials.new("CoastalBasaltGround")
    gnt  = gmat.node_tree
    gnt.nodes.clear()
    gout  = gnt.nodes.new("ShaderNodeOutputMaterial")
    gbsdf = gnt.nodes.new("ShaderNodeBsdfPrincipled")
    gnt.links.new(gbsdf.outputs["BSDF"], gout.inputs["Surface"])

    gcoord = gnt.nodes.new("ShaderNodeTexCoord")

    # Macro damp-vs-dry coastal slate rock variation (locked to world Object coords!)
    gn_macro = gnt.nodes.new("ShaderNodeTexNoise")
    gn_macro.inputs["Scale"].default_value = 0.75; gn_macro.inputs["Detail"].default_value = 9.0
    gn_macro.inputs["Roughness"].default_value = 0.68; gn_macro.inputs["Distortion"].default_value = 0.45
    gnt.links.new(gcoord.outputs["Object"], gn_macro.inputs["Vector"])

    # Medium mottled coastal stone & weathered mineral streaks
    gn_med = gnt.nodes.new("ShaderNodeTexNoise")
    gn_med.inputs["Scale"].default_value = 4.2; gn_med.inputs["Detail"].default_value = 10.0; gn_med.inputs["Roughness"].default_value = 0.72
    gnt.links.new(gcoord.outputs["Object"], gn_med.inputs["Vector"])

    # Fine gritty sand & coastal stone grain (makes zero foot slide visually unmistakable!)
    gn_fine = gnt.nodes.new("ShaderNodeTexNoise")
    gn_fine.inputs["Scale"].default_value = 26.0; gn_fine.inputs["Detail"].default_value = 8.0; gn_fine.inputs["Roughness"].default_value = 0.75
    gnt.links.new(gcoord.outputs["Object"], gn_fine.inputs["Vector"])

    # Domain-warped organic subtle stone fissures (NOT geometric bathroom tiles!)
    gwarp = gnt.nodes.new("ShaderNodeMix"); gwarp.data_type = 'VECTOR'
    gwarp.inputs["Factor"].default_value = 0.28
    gnt.links.new(gcoord.outputs["Object"], gwarp.inputs[4])
    gnt.links.new(gn_macro.outputs["Color"], gwarp.inputs[5])

    gvor = gnt.nodes.new("ShaderNodeTexVoronoi")
    gvor.feature = 'DISTANCE_TO_EDGE'
    gvor.inputs["Scale"].default_value = 1.35
    gvor.inputs["Randomness"].default_value = 0.95
    gnt.links.new(gwarp.outputs[1], gvor.inputs["Vector"])

    seam_ramp = gnt.nodes.new("ShaderNodeValToRGB")
    seam_ramp.color_ramp.elements[0].position = 0.0;   seam_ramp.color_ramp.elements[0].color = (0.48, 0.50, 0.52, 1.0)
    seam_ramp.color_ramp.elements[1].position = 0.035; seam_ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    gnt.links.new(gvor.outputs["Distance"], seam_ramp.inputs["Fac"])

    base_ramp = gnt.nodes.new("ShaderNodeValToRGB")
    base_ramp.color_ramp.elements[0].position = 0.25; base_ramp.color_ramp.elements[0].color = (0.048, 0.050, 0.054, 1.0)
    base_ramp.color_ramp.elements[1].position = 0.78; base_ramp.color_ramp.elements[1].color = (0.142, 0.132, 0.118, 1.0)
    gnt.links.new(gn_macro.outputs["Fac"], base_ramp.inputs["Fac"])

    med_ramp = gnt.nodes.new("ShaderNodeValToRGB")
    med_ramp.color_ramp.elements[0].position = 0.25; med_ramp.color_ramp.elements[0].color = (0.68, 0.67, 0.65, 1.0)
    med_ramp.color_ramp.elements[1].position = 0.75; med_ramp.color_ramp.elements[1].color = (1.24, 1.20, 1.14, 1.0)
    gnt.links.new(gn_med.outputs["Fac"], med_ramp.inputs["Fac"])

    gmul0 = gnt.nodes.new("ShaderNodeMix"); gmul0.data_type = 'RGBA'; gmul0.blend_type = 'MULTIPLY'
    gmul0.inputs["Factor"].default_value = 0.72
    gnt.links.new(base_ramp.outputs["Color"], gmul0.inputs[6])
    gnt.links.new(med_ramp.outputs["Color"], gmul0.inputs[7])

    gmul1 = gnt.nodes.new("ShaderNodeMix"); gmul1.data_type = 'RGBA'; gmul1.blend_type = 'MULTIPLY'
    gmul1.inputs["Factor"].default_value = 0.35
    gnt.links.new(gmul0.outputs[2], gmul1.inputs[6])
    gnt.links.new(seam_ramp.outputs["Color"], gmul1.inputs[7])

    fine_ramp = gnt.nodes.new("ShaderNodeValToRGB")
    fine_ramp.color_ramp.elements[0].position = 0.28; fine_ramp.color_ramp.elements[0].color = (0.74, 0.72, 0.70, 1.0)
    fine_ramp.color_ramp.elements[1].position = 0.76; fine_ramp.color_ramp.elements[1].color = (1.20, 1.18, 1.14, 1.0)
    gnt.links.new(gn_fine.outputs["Fac"], fine_ramp.inputs["Fac"])

    gmul2 = gnt.nodes.new("ShaderNodeMix"); gmul2.data_type = 'RGBA'; gmul2.blend_type = 'MULTIPLY'
    gmul2.inputs["Factor"].default_value = 0.55
    gnt.links.new(gmul1.outputs[2], gmul2.inputs[6])
    gnt.links.new(fine_ramp.outputs["Color"], gmul2.inputs[7])
    gnt.links.new(gmul2.outputs[2], gbsdf.inputs["Base Color"])

    # Damp basalt sheen patches vs dry gritty stone roughness
    gr = gnt.nodes.new("ShaderNodeMapRange")
    gr.inputs["From Min"].default_value = 0.34; gr.inputs["From Max"].default_value = 0.72
    gr.inputs["To Min"].default_value = 0.36;   gr.inputs["To Max"].default_value = 0.88
    gnt.links.new(gn_macro.outputs["Fac"], gr.inputs["Value"])
    gnt.links.new(gr.outputs["Result"], gbsdf.inputs["Roughness"])

    # Multi-scale stone + grit + subtle fissure bump
    hb1 = gnt.nodes.new("ShaderNodeMix"); hb1.data_type = 'FLOAT'; hb1.inputs["Factor"].default_value = 0.45
    gnt.links.new(gn_med.outputs["Fac"], hb1.inputs[2]); gnt.links.new(gn_fine.outputs["Fac"], hb1.inputs[3])
    hb2 = gnt.nodes.new("ShaderNodeMix"); hb2.data_type = 'FLOAT'; hb2.inputs["Factor"].default_value = 0.25
    gnt.links.new(hb1.outputs[0], hb2.inputs[2]); gnt.links.new(seam_ramp.outputs["Color"], hb2.inputs[3])
    gb = gnt.nodes.new("ShaderNodeBump"); gb.inputs["Strength"].default_value = 0.28; gb.inputs["Distance"].default_value = 0.008
    gnt.links.new(hb2.outputs[0], gb.inputs["Height"])
    gnt.links.new(gb.outputs["Normal"], gbsdf.inputs["Normal"])
    ground.data.materials.append(gmat)

    # 3) Physical Golden-Hour Coastal Sky (Blender 5.2 Multiple-Scattering Nishita)
    world = bpy.data.worlds.new("CoastalWorld")
    scene.world = world
    wnt = world.node_tree; wbg = wnt.nodes["Background"]
    sky = wnt.nodes.new("ShaderNodeTexSky")
    sky.sky_type = 'MULTIPLE_SCATTERING'
    sky.sun_disc = True
    sky.sun_size = math.radians(2.6)
    sky.sun_elevation = math.radians(19.5)
    sky.sun_rotation  = math.radians(126.0)
    sky.air_density   = 1.5
    if hasattr(sky, "aerosol_density"):
        sky.aerosol_density = 1.8
    wnt.links.new(sky.outputs["Color"], wbg.inputs["Color"])
    wbg.inputs["Strength"].default_value = 0.11

    # Tracking subtle warm eye-catchlight & cool sea-rim fill lights moving smoothly with the creature!
    def add_tracking_area(name, offset_loc, offset_tgt, energy, size, color):
        ld = bpy.data.lights.new(name, 'AREA')
        ld.energy = energy; ld.size = size; ld.color = color
        lo = bpy.data.objects.new(name, ld)
        env_col.objects.link(lo)
        # Smooth constant-velocity linear track from frame 1 to frame 300!
        y0 = 0.0
        y1 = ((FRAME_END - FRAME_START) / float(CYCLE_FRAMES)) * STRIDE_LEN
        rot = (Vector(offset_tgt) - Vector(offset_loc)).to_track_quat('-Z', 'Y').to_euler()
        lo.rotation_euler = rot
        lo.location = (offset_loc[0], offset_loc[1] + y0, offset_loc[2])
        lo.keyframe_insert("location", frame=FRAME_START)
        lo.location = (offset_loc[0], offset_loc[1] + y1, offset_loc[2])
        lo.keyframe_insert("location", frame=FRAME_END)
        act = lo.animation_data.action
        bag = act.layers[0].strips[0].channelbag(lo.animation_data.action_slot)
        for fc in bag.fcurves:
            for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'
        return lo

    add_tracking_area("CoastalKeyFill", ( 2.8,  2.2, 2.2), (0.0,  0.05, 0.44), 48, 2.6, (1.0, 0.93, 0.82))
    add_tracking_area("OceanRim",       (-2.0, -2.4, 1.5), (0.0, -0.05, 0.46), 72, 1.9, (0.76, 0.88, 1.0))

    # 4) Cameras:
    #    - CamSide (frames 1..150, steady side tracking dolly)
    #    - Cam34   (frames 151..300, steady 3/4 front-side tracking dolly)
    #    - CamStill (hero 1600x1200 telephoto portrait at dynamic frame 23!)
    def make_tracking_cam(name, offset_loc, offset_tgt, lens, dof_dist=None, fstop=5.6):
        cd = bpy.data.cameras.new(name)
        cd.lens = lens
        cd.clip_start = 0.1
        cd.clip_end = 250.0
        if dof_dist is not None:
            cd.dof.use_dof = True
            cd.dof.focus_distance = dof_dist
            cd.dof.aperture_fstop = fstop
        co = bpy.data.objects.new(name, cd)
        env_col.objects.link(co)
        rot = (Vector(offset_tgt) - Vector(offset_loc)).to_track_quat('-Z', 'Y').to_euler()
        co.rotation_euler = rot
        y0 = 0.0
        y1 = ((FRAME_END - FRAME_START) / float(CYCLE_FRAMES)) * STRIDE_LEN
        co.location = (offset_loc[0], offset_loc[1] + y0, offset_loc[2])
        co.keyframe_insert("location", frame=FRAME_START)
        co.location = (offset_loc[0], offset_loc[1] + y1, offset_loc[2])
        co.keyframe_insert("location", frame=FRAME_END)
        act = co.animation_data.action
        bag = act.layers[0].strips[0].channelbag(co.animation_data.action_slot)
        for fc in bag.fcurves:
            for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'
        return co

    cam_side = make_tracking_cam("CamSide", (3.55, -0.18, 0.44), (0.0, -0.18, 0.41), lens=50.0)
    cam_34   = make_tracking_cam("Cam34",   (2.35,  2.05, 0.82), (0.0, -0.05, 0.40), lens=50.0)

    # Hero Still Camera (frame 23: dynamic heroic 3/4 mid-stride wildlife portrait!)
    still_frame = 23
    cy_still = ((still_frame - FRAME_START) / float(CYCLE_FRAMES)) * STRIDE_LEN
    cd_still = bpy.data.cameras.new("CamStill")
    cd_still.lens = 58.0
    cd_still.dof.use_dof = True
    cd_still.dof.focus_distance = 2.65
    cd_still.dof.aperture_fstop = 5.6
    cam_still = bpy.data.objects.new("CamStill", cd_still)
    env_col.objects.link(cam_still)
    still_loc = Vector((2.22, cy_still + 2.02, 0.72))
    still_tgt = Vector((0.0,  cy_still - 0.10, 0.42))
    cam_still.location = still_loc
    cam_still.rotation_euler = (still_tgt - still_loc).to_track_quat('-Z', 'Y').to_euler()

    # Bind timeline markers so creature.blend automatically switches Side (1..150) -> 3/4 (151..300)!
    m1 = scene.timeline_markers.new("SideView", frame=1)
    m1.camera = cam_side
    m2 = scene.timeline_markers.new("ThreeQuarterView", frame=151)
    m2.camera = cam_34
    scene.camera = cam_side

    return cam_side, cam_34, cam_still, still_frame, (m1, m2)


# ==============================================================================
# 9. VERIFICATION AUDIT (FOOT SLIDE, IK REACH, LOOPING, COLLECTION INTEGRITY)
# ==============================================================================
def run_audit(scene, arm_obj, mesh_obj, creature_col):
    print("\n" + "="*72)
    print("THALASSOCYON BUILD AUDIT")
    print("="*72)
    print(f"Collection 'creature' objects: {[o.name for o in creature_col.objects]}")
    foot_bones = [b.name for b in arm_obj.pose.bones if b.name.startswith("foot")]
    print(f"Foot bones ({len(foot_bones)}): {foot_bones}")

    head_traj = {fn: [] for fn in foot_bones}
    tail_traj = {fn: [] for fn in foot_bones}
    leg_chains = [
        ("upper_arm_L", "forearm_L", "tgt_FL"),
        ("upper_arm_R", "forearm_R", "tgt_FR"),
        ("thigh_L",     "shin_L",    "tgt_BL"),
        ("thigh_R",     "shin_R",    "tgt_BR"),
    ]
    chain_len = {l: arm_obj.data.bones[u].length + arm_obj.data.bones[l].length for u, l, _ in leg_chains}
    max_reach = {l: 0.0 for _, l, _ in leg_chains}

    for f in range(FRAME_START, FRAME_START + 2 * CYCLE_FRAMES + 1):
        scene.frame_set(f); bpy.context.view_layer.update()
        mw = arm_obj.matrix_world
        for fn in foot_bones:
            pb = arm_obj.pose.bones[fn]
            head_traj[fn].append(mw @ pb.head)
            tail_traj[fn].append(mw @ pb.tail)
        for u, l, tgt in leg_chains:
            r = ((mw @ arm_obj.pose.bones[tgt].head) - (mw @ arm_obj.pose.bones[u].head)).length / chain_len[l]
            if r > max_reach[l]: max_reach[l] = r

    for fn in foot_bones:
        pts_h = np.array([[p.x, p.y, p.z] for p in head_traj[fn]])
        pts_t = np.array([[p.x, p.y, p.z] for p in tail_traj[fn]])
        min_z = pts_h[:, 2].min()
        planted = (pts_h[:-1, 2] < min_z + 0.004) & (pts_h[1:, 2] < min_z + 0.004)
        sh = np.linalg.norm(pts_h[1:, :2] - pts_h[:-1, :2], axis=1)[planted]
        st = np.linalg.norm(pts_t[1:, :2] - pts_t[:-1, :2], axis=1)[planted]
        max_tot = 0.0; in_seg = False; s0 = 0
        for idx in range(len(pts_h)):
            low = pts_h[idx, 2] < min_z + 0.004
            if low and not in_seg: in_seg, s0 = True, idx
            elif (not low or idx == len(pts_h) - 1) and in_seg:
                s1 = idx - 1 if not low else idx
                if s1 > s0:
                    max_tot = max(max_tot, float(np.linalg.norm(pts_h[s1, :2] - pts_h[s0, :2])))
                in_seg = False
        print(f"  {fn}: min_z={min_z:.4f}m | step_head={sh.max()*1000:.5f}mm | step_tail={st.max()*1000:.5f}mm | total_stance_drift={max_tot*1000:.5f}mm")

    print("  IK max reach:", {k: f"{v*100:.2f}%" for k, v in max_reach.items()})

    scene.frame_set(FRAME_START); bpy.context.view_layer.update()
    p1 = {b.name: (arm_obj.matrix_world @ b.head).copy() for b in arm_obj.pose.bones if b.bone.use_deform}
    scene.frame_set(FRAME_START + CYCLE_FRAMES); bpy.context.view_layer.update()
    lerr = max(((arm_obj.matrix_world @ b.head) - Vector((0, STRIDE_LEN, 0)) - p1[b.name]).length
               for b in arm_obj.pose.bones if b.bone.use_deform)
    scene.frame_set(FRAME_END); bpy.context.view_layer.update()
    y_end = (arm_obj.matrix_world @ arm_obj.pose.bones["pelvis"].head).y
    print(f"  Periodic loop error (f1 vs f31): {lerr*1000:.5f} mm | Pelvis Y at f300: {y_end:.3f} m")
    print("="*72 + "\n")


# ==============================================================================
# 10. CYCLES CUDA CONFIG, EXPORTS & RENDERS
# ==============================================================================
def configure_cycles_cuda(scene):
    scene.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'CUDA'
    prefs.get_devices()
    for d in prefs.devices:
        d.use = (d.type == 'CUDA')
    scene.cycles.device = 'GPU'
    scene.render.use_persistent_data = True
    scene.cycles.use_denoising = True
    scene.cycles.denoising_use_gpu = True
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.022
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 2
    scene.cycles.transmission_bounces = 2
    scene.cycles.transparent_max_bounces = 4
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = 8
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.view_settings.exposure = -0.28
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.cycles.samples = 40
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.image_settings.compression = 15


def main():
    t_start = time.time()
    print(f"=== Building Thalassocyon (preview={PREVIEW_MODE}, out={OUT_DIR}) ===")

    # Start from a completely empty Blender scene
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = FPS
    scene.frame_start = FRAME_START
    scene.frame_end = FRAME_END

    # Collection 'creature' contains ONLY the animal mesh and its ONE armature
    creature_col = bpy.data.collections.new("creature")
    scene.collection.children.link(creature_col)

    mesh_obj, n_body_verts = build_creature_mesh(creature_col)
    arm_obj = build_armature(creature_col)
    bind_smooth_skinning(mesh_obj, arm_obj, n_body_verts)
    animate_walk(arm_obj)

    cam_side, cam_34, cam_still, still_frame, (m1, m2) = build_environment_and_cameras(scene)
    configure_cycles_cuda(scene)
    run_audit(scene, arm_obj, mesh_obj, creature_col)

    # Reset scene to frame 1 before saving creature.blend
    scene.frame_set(FRAME_START)
    scene.camera = cam_side
    bpy.context.view_layer.update()

    # 1) Write creature.blend (save_version=0 avoids creating stray .blend1 backups)
    bpy.context.preferences.filepaths.save_version = 0
    blend_path = os.path.join(OUT_DIR, "creature.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path, compress=True)
    print(f"[Export] Saved {blend_path} ({os.path.getsize(blend_path)/(1024*1024):.2f} MB)")

    # 2) Write creature.glb (ONLY 'creature' collection, baked walk, exact per-frame keys, zero images!)
    t_glb = time.time()
    glb_path = os.path.join(OUT_DIR, "creature.glb")
    bpy.ops.object.select_all(action='DESELECT')
    for o in creature_col.objects:
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format='GLB',
        use_selection=True,
        export_materials='EXPORT',
        export_vertex_color='ACTIVE',
        export_skins=True,
        export_def_bones=True,
        export_animations=True,
        export_frame_range=True,
        export_frame_step=1,
        export_force_sampling=True,
        export_bake_animation=True,
        export_optimize_animation_size=False,
        export_draco_mesh_compression_enable=False,
    )
    print(f"[Export] Saved {glb_path} ({os.path.getsize(glb_path)/(1024*1024):.2f} MB) in {time.time()-t_glb:.2f}s")

    # 3) Render still.png (1600 x 1200 hero mid-stride 3/4 portrait!)
    #    Temporarily unbind timeline markers so Blender doesn't override cam_still on frame_set!
    t_still = time.time()
    still_path = os.path.join(OUT_DIR, "still.png")
    m1.camera = None
    m2.camera = None
    scene.frame_set(still_frame)
    scene.camera = cam_still
    bpy.context.view_layer.update()
    scene.render.resolution_x = 1600
    scene.render.resolution_y = 1200
    scene.cycles.samples = 32 if PREVIEW_MODE else 128
    scene.render.filepath = still_path
    bpy.ops.render.render(write_still=True)
    m1.camera = cam_side
    m2.camera = cam_34
    print(f"[Render] Saved {still_path} (1600x1200) in {time.time()-t_still:.2f}s")

    # 4) Render walk.mp4 (1280 x 720, 30 fps, 10s = 300 frames: 1..150 Side, 151..300 Three-Quarter)
    tmp_frames_dir = tempfile.mkdtemp(prefix="thalasso_walk_", dir="/tmp")
    try:
        t_walk = time.time()
        scene.render.resolution_x = 1280
        scene.render.resolution_y = 720
        scene.cycles.samples = 16 if PREVIEW_MODE else 40

        if PREVIEW_MODE:
            preview_frames = [1, 15, 151, 165]
            for f in preview_frames:
                scene.camera = cam_side if f <= 150 else cam_34
                scene.frame_set(f)
                bpy.context.view_layer.update()
                scene.render.filepath = f"/tmp/preview_cam_f{f:03d}.png"
                bpy.ops.render.render(write_still=True)
            print(f"[Preview] Rendered camera check frames in {time.time()-t_walk:.2f}s")
        else:
            # Fast persistent-data GPU animation rendering (1..150 Side, 151..300 Three-Quarter)
            scene.render.filepath = os.path.join(tmp_frames_dir, "frame_")
            m1.camera = None
            m2.camera = None

            scene.camera = cam_side
            scene.frame_start = FRAME_START
            scene.frame_end = 150
            bpy.ops.render.render(animation=True)
            print(f"  [Walk] Completed Side View frames 1..150 in {time.time()-t_walk:.1f}s", flush=True)

            scene.camera = cam_34
            scene.frame_start = 151
            scene.frame_end = FRAME_END
            bpy.ops.render.render(animation=True)
            print(f"  [Walk] Completed 3/4 View frames 151..300 in {time.time()-t_walk:.1f}s", flush=True)

            # Restore full frame range & markers cleanly
            scene.frame_start = FRAME_START
            scene.frame_end = FRAME_END
            m1.camera = cam_side
            m2.camera = cam_34

            walk_path = os.path.join(OUT_DIR, "walk.mp4")
            ffmpeg_cmd = [
                "ffmpeg", "-y",
                "-threads", "8",
                "-framerate", str(FPS),
                "-i", os.path.join(tmp_frames_dir, "frame_%04d.png"),
                "-c:v", "libx264",
                "-threads", "8",
                "-preset", "slow",
                "-crf", "17",
                "-pix_fmt", "yuv420p",
                "-movflags", "+faststart",
                walk_path,
            ]
            subprocess.run(ffmpeg_cmd, check=True)
            print(f"[Video] Encoded {walk_path} ({os.path.getsize(walk_path)/(1024*1024):.2f} MB) in {time.time()-t_walk:.1f}s")
    finally:
        shutil.rmtree(tmp_frames_dir, ignore_errors=True)

    print(f"=== COMPLETE in {(time.time()-t_start)/60.0:.2f} minutes ===")


if __name__ == "__main__":
    main()
