"""Small vectorised value noise so painting and folds need no image files."""
import numpy as np


def _hash(ix, iy, iz, seed):
    h = (ix * 374761393 + iy * 668265263 + iz * 1440662683 + seed * 1013904223) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    h = h ^ (h >> 16)
    return h / 4294967295.0


def value(P, seed=0):
    """Value noise in [-1, 1] at points (N, 3)."""
    F = np.floor(P)
    t = P - F
    t = t * t * (3 - 2 * t)
    I = F.astype(np.int64)
    out = 0.0
    for dx in (0, 1):
        wx = t[:, 0] if dx else 1 - t[:, 0]
        for dy in (0, 1):
            wy = t[:, 1] if dy else 1 - t[:, 1]
            for dz in (0, 1):
                wz = t[:, 2] if dz else 1 - t[:, 2]
                out = out + wx * wy * wz * _hash(I[:, 0] + dx, I[:, 1] + dy, I[:, 2] + dz, seed)
    return out * 2 - 1


def fbm(P, octaves=4, seed=0, gain=0.55):
    out = 0.0
    amp, total, f = 1.0, 0.0, 1.0
    for o in range(octaves):
        out = out + amp * value(P * f + o * 17.31, seed + o)
        total += amp
        amp *= gain
        f *= 2.03
    return out / total
