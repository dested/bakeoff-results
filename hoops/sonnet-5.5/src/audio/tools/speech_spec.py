#!/usr/bin/env python3
"""Wide-band speech spectrogram (+ optional LPC formant dots) for checking the announcer synth.
   speech_spec.py out.png a.wav [b.wav ...]"""
import sys, os
import numpy as np
from scipy.io import wavfile
from scipy import signal
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt


def lpc_formants(x, sr, order=14):
    x = x * np.hamming(len(x))
    x = np.append(x[0], x[1:] - 0.97 * x[:-1])
    r = np.correlate(x, x, 'full')[len(x) - 1:len(x) + order]
    if r[0] < 1e-9: return []
    # Levinson
    a = np.zeros(order + 1); a[0] = 1; e = r[0]
    for i in range(1, order + 1):
        k = -(r[i] + np.dot(a[1:i], r[i - 1:0:-1])) / e
        a[1:i + 1] = a[1:i + 1] + k * np.concatenate((a[1:i][::-1], [1]))[:i]
        e *= (1 - k * k)
        if e <= 0: break
    roots = np.roots(a)
    roots = roots[np.imag(roots) > 0.01]
    ang = np.angle(roots); bw = -np.log(np.abs(roots) + 1e-9) * sr / np.pi
    fr = sorted([(a_ * sr / (2 * np.pi), b) for a_, b in zip(ang, bw) if 150 < a_ * sr / (2 * np.pi) < sr / 2 - 300 and b < 450])
    return [f for f, b in fr][:4]


def main():
    out = sys.argv[1]; files = sys.argv[2:]
    fig, axs = plt.subplots(len(files), 1, figsize=(13, 3.3 * len(files)), squeeze=False)
    for ax, f in zip(axs[:, 0], files):
        sr, d = wavfile.read(f); d = d.astype(np.float32) / 32768
        nper = int(sr * 0.006)
        fr, t, S = signal.spectrogram(d, sr, nperseg=nper, noverlap=nper - int(sr * 0.001), nfft=1024, window='hann')
        S = 10 * np.log10(S + 1e-12)
        ax.pcolormesh(t, fr, S, vmin=S.max() - 70, vmax=S.max(), shading='auto', cmap='gray_r')
        ax.set_ylim(0, 6000)
        # LPC formant dots on voiced-ish frames
        hop = int(sr * 0.01); win = int(sr * 0.03)
        for i in range(0, len(d) - win, hop):
            seg = d[i:i + win]
            if np.sqrt(np.mean(seg ** 2)) < 0.03 * np.max(np.abs(d)): continue
            for j, ff in enumerate(lpc_formants(seg, sr)):
                ax.plot((i + win / 2) / sr, ff, '.', color=['r', 'b', 'g', 'm'][j], ms=3)
        ax.set_title(os.path.basename(f)); ax.set_xlabel('s')
    fig.tight_layout(); fig.savefig(out, dpi=85)


main()
