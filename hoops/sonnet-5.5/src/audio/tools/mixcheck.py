#!/usr/bin/env python3
"""Mix check on stems rendered from the same seeded scene (see mixcheck notes in README): voice vs everything else while a line plays,
   and SFX (rim/swish/...) vs crowd/music in the 150 ms after their onset.  usage: mixcheck.py <stem dir> <events.json>"""
import sys, json, numpy as np
from scipy.io import wavfile
from scipy import signal
sys.path.insert(0, __import__('os').path.dirname(__file__))
from loudness import a_weight

def load(p):
    sr, d = wavfile.read(p); d = d.astype(np.float32) / 32768
    return sr, (d.mean(1) if d.ndim > 1 else d)

def main():
    D, evf = sys.argv[1], sys.argv[2]
    ev = json.load(open(evf))
    st = {k: load(f'{D}/{k}.wav') for k in ['mix', 'music', 'crowd', 'sfx', 'voice', 'others']}
    sr = st['mix'][0]
    b, a = a_weight(sr)
    A = {k: signal.lfilter(b, a, v[1]) for k, v in st.items()}
    db = lambda x: 10 * np.log10(np.mean(x ** 2) + 1e-12)
    print('--- voice vs the rest while a line plays (dBA over the voiced part of the line) ---')
    env = np.convolve(np.abs(st['voice'][1]), np.ones(int(0.02 * sr)) / (0.02 * sr), 'same')
    margins = []
    for t, k in ev['voice']:
        i0 = int(t * sr); seg = env[i0:i0 + int(2.5 * sr)]
        idx = np.where(seg > seg.max() * 0.1)[0]
        if len(idx) == 0: continue
        a0, a1 = i0 + idx[0], i0 + idx[-1]
        w = slice(a0, a1)
        v = db(A['voice'][w]); o = db(A['others'][w]); m = db(A['music'][w]); c = db(A['crowd'][w]); s = db(A['sfx'][w])
        margins.append(v - o)
        print(f"  {t:5.1f}s {k:10s} voice {v:6.1f}  others {o:6.1f}  (music {m:6.1f} crowd {c:6.1f} sfx {s:6.1f})  margin voice-others {v - o:+5.1f} dB   voice-crowd {v - c:+5.1f}")
    print(f"  worst margin {min(margins):+.1f} dB, mean {np.mean(margins):+.1f} dB")
    print('--- SFX onset (150 ms) vs crowd / music, A-weighted; sfx = that sound alone ---')
    rows = {}
    for t, n, v in ev['sfx']:
        if n not in ('rim', 'swish', 'board', 'net', 'steal', 'block'): continue
        i0 = int(t * sr); w = slice(i0, i0 + int(0.15 * sr))
        s = db(A['sfx'][w]); c = db(A['crowd'][w]); m = db(A['music'][w])
        # sfx-only window may contain other sfx; fine for a rough figure
        rows.setdefault(n, []).append((s - c, s - m))
    for n, r in rows.items():
        r = np.array(r); print(f"  {n:6s} n={len(r):2d}  sfx-crowd mean {r[:,0].mean():+5.1f} (min {r[:,0].min():+5.1f})   sfx-music mean {r[:,1].mean():+5.1f} (min {r[:,1].min():+5.1f})")
    print('--- right when a roar/cheer starts (first 0.4 s), swish/rim played 50 ms later ---')
    for t, k in ev['react']:
        if k not in ('roar', 'cheer'): continue
        w = slice(int((t + 0.05) * sr), int((t + 0.45) * sr))
        print(f"  {t:5.1f}s {k:6s} crowd {db(A['crowd'][w]):6.1f} dBA  sfx {db(A['sfx'][w]):6.1f} dBA  -> sfx-crowd {db(A['sfx'][w]) - db(A['crowd'][w]):+5.1f}")
    for k in ['mix', 'music', 'crowd', 'sfx', 'voice']: print(f"  stem {k:6s} overall dBA {db(A[k]):6.1f}  peak {20*np.log10(np.abs(st[k][1]).max()):.1f} dBFS")
if __name__ == "__main__":
    main()
