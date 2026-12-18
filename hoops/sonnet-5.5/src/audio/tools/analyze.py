#!/usr/bin/env python3
"""Offline analysis helpers for rendered WAVs (needs numpy/scipy/matplotlib; we use a venv in /tmp/audio/venv).

  analyze.py stats  <dir|files...>              table: peak, active length, RMS, centroid, band split
  analyze.py spec   <wav> <out.png> [maxHz]     waveform + spectrogram
  analyze.py sheet  <out.png> <wav> <wav> ...   contact sheet of spectrograms (for comparing sounds)
"""
import sys, os, glob
import numpy as np
from scipy.io import wavfile
from scipy import signal


def load(path):
    sr, d = wavfile.read(path)
    d = d.astype(np.float32) / (32768.0 if d.dtype == np.int16 else 1.0)
    if d.ndim > 1:
        d = d.mean(axis=1)
    return sr, d


def stats(path):
    sr, d = load(path)
    peak = np.max(np.abs(d)) + 1e-9
    env = np.convolve(np.abs(d), np.ones(int(sr * 0.01)) / int(sr * 0.01), mode='same')
    act = np.where(env > peak * 10 ** (-30 / 20))[0]
    a0, a1 = (act[0], act[-1]) if len(act) else (0, 1)
    seg = d[a0:a1 + 1]
    rms = np.sqrt(np.mean(seg ** 2) + 1e-12)
    f, t, S = signal.spectrogram(d[a0:a1 + 1] if len(seg) > 256 else d, sr, nperseg=1024, noverlap=512)
    P = S.sum(axis=1)
    cent = (f * P).sum() / (P.sum() + 1e-12)
    lo = P[f < 250].sum(); mid = P[(f >= 250) & (f < 2000)].sum(); hi = P[f >= 2000].sum(); tot = lo + mid + hi + 1e-12
    return dict(peak=20 * np.log10(peak), dur=(a1 - a0) / sr, start=a0 / sr, rms=20 * np.log10(rms), cent=cent, lo=lo / tot, mid=mid / tot, hi=hi / tot)


def cmd_stats(paths):
    files = []
    for p in paths:
        files += sorted(glob.glob(os.path.join(p, '*.wav'))) if os.path.isdir(p) else [p]
    print(f"{'name':22s} {'peak':>6s} {'rms':>6s} {'dur':>5s} {'cent':>6s}  lo   mid  hi")
    for f in files:
        s = stats(f)
        print(f"{os.path.basename(f)[:-4]:22s} {s['peak']:6.1f} {s['rms']:6.1f} {s['dur']:5.2f} {s['cent']:6.0f}  {s['lo']:.2f} {s['mid']:.2f} {s['hi']:.2f}")


def draw_spec(ax, sr, d, maxhz=12000, nper=1024):
    f, t, S = signal.spectrogram(d, sr, nperseg=nper, noverlap=nper * 3 // 4, window='hann')
    S = 10 * np.log10(S + 1e-12)
    ax.pcolormesh(t, f, S, vmin=S.max() - 80, vmax=S.max(), shading='auto', cmap='magma')
    ax.set_ylim(0, maxhz)


def cmd_spec(path, out, maxhz=12000):
    import matplotlib; matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    sr, d = load(path)
    fig, (a, b) = plt.subplots(2, 1, figsize=(12, 6), gridspec_kw={'height_ratios': [1, 3]}, sharex=True)
    tt = np.arange(len(d)) / sr
    a.plot(tt, d, lw=0.4); a.set_ylim(-1, 1)
    draw_spec(b, sr, d, float(maxhz))
    b.set_xlabel('s'); b.set_ylabel('Hz'); fig.suptitle(os.path.basename(path))
    fig.tight_layout(); fig.savefig(out, dpi=90); plt.close(fig)


def cmd_sheet(out, paths, maxhz=10000):
    import matplotlib; matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    n = len(paths); cols = 4; rows = (n + cols - 1) // cols
    fig, axs = plt.subplots(rows, cols, figsize=(cols * 4.2, rows * 2.4))
    axs = np.atleast_1d(axs).ravel()
    for ax, p in zip(axs, paths):
        sr, d = load(p)
        s = stats(p)
        a0 = max(0, int((s['start'] - 0.02) * sr)); a1 = min(len(d), a0 + int((s['dur'] + 0.1) * sr))
        draw_spec(ax, sr, d[a0:a1], maxhz, 512)
        ax.set_title(f"{os.path.basename(p)[:-4]} {s['peak']:.0f}dB {s['dur']:.2f}s", fontsize=8)
        ax.tick_params(labelsize=6)
    for ax in axs[n:]:
        ax.axis('off')
    fig.tight_layout(); fig.savefig(out, dpi=80); plt.close(fig)


if __name__ == '__main__':
    c = sys.argv[1]
    if c == 'stats': cmd_stats(sys.argv[2:])
    elif c == 'spec': cmd_spec(*sys.argv[2:])
    elif c == 'sheet': cmd_sheet(sys.argv[2], sys.argv[3:])
