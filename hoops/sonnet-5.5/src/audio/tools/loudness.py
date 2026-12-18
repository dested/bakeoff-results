#!/usr/bin/env python3
"""A-weighted loudness of each wav: max 'momentary' level over 300 ms (dBA re full scale), plus peak. For balancing sounds against each other.
   loudness.py <dir|files...>"""
import sys, os, glob
import numpy as np
from scipy.io import wavfile
from scipy import signal


def a_weight(sr):
    f1, f2, f3, f4 = 20.598997, 107.65265, 737.86223, 12194.217
    A1000 = 1.9997
    nums = [(2 * np.pi * f4) ** 2 * (10 ** (A1000 / 20)), 0, 0, 0, 0]
    dens = np.polymul([1, 4 * np.pi * f4, (2 * np.pi * f4) ** 2], [1, 4 * np.pi * f1, (2 * np.pi * f1) ** 2])
    dens = np.polymul(np.polymul(dens, [1, 2 * np.pi * f3]), [1, 2 * np.pi * f2])
    b, a = signal.bilinear(nums, dens, sr)
    return b, a


def main():
    files = []
    for p in sys.argv[1:]:
        files += sorted(glob.glob(os.path.join(p, '*.wav'))) if os.path.isdir(p) else [p]
    rows = []
    for f in files:
        sr, d = wavfile.read(f); d = d.astype(np.float32) / 32768
        if d.ndim > 1: d = d.mean(1)
        b, a = a_weight(sr)
        y = signal.lfilter(b, a, d)
        w = int(0.3 * sr)
        if len(y) < w: continue
        c = np.cumsum(np.concatenate([[0], y ** 2]))
        e = (c[w:] - c[:-w]) / w
        rows.append((os.path.basename(f)[:-4], 10 * np.log10(e.max() + 1e-12), 20 * np.log10(np.abs(d).max() + 1e-9)))
    for n, l, p in sorted(rows, key=lambda r: r[1]):
        print(f"{n:22s} dBA(300ms) {l:6.1f}   peak {p:6.1f}")


if __name__ == "__main__":
    main()
