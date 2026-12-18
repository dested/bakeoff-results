#!/usr/bin/env python3
"""Phone-level check: decode each line with PocketSphinx's phone-loop (allphone) and align against the intended ARPAbet
   transcription from voice/lines.js. Prints per-line alignments and an aggregate table of the worst phonemes.
   phones.py [--raw] <wav dir> [keys...]"""
import sys, os, re
import numpy as np
from collections import Counter, defaultdict
from scipy.io import wavfile
from scipy.signal import resample_poly
from pocketsphinx import Decoder, Config, get_model_path

HERE = os.path.dirname(os.path.abspath(__file__))
txt = open(os.path.join(HERE, '..', 'voice', 'lines.js')).read()
LINES = {m.group(1): re.sub(r'[012]', '', m.group(2)).replace('|', '').replace(',', '').split()
         for m in re.finditer(r"^\s+(\w+): \{ text: .*?, ph: '(.*?)'", txt, re.M)}


def pcm(path):
    sr, d = wavfile.read(path); d = d.astype(np.float32) / 32768
    g = np.gcd(16000, sr); d = resample_poly(d, 16000 // g, sr // g)
    d = np.concatenate([np.zeros(3200), d, np.zeros(3200)])
    return (np.clip(d, -1, 1) * 32767).astype(np.int16).tobytes()


def align(ref, hyp):
    n, m = len(ref), len(hyp)
    D = np.zeros((n + 1, m + 1), int); D[:, 0] = range(n + 1); D[0, :] = range(m + 1)
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            D[i, j] = min(D[i - 1, j] + 1, D[i, j - 1] + 1, D[i - 1, j - 1] + (ref[i - 1] != hyp[j - 1]))
    i, j, ops = n, m, []
    while i > 0 or j > 0:
        if i > 0 and j > 0 and D[i, j] == D[i - 1, j - 1] + (ref[i - 1] != hyp[j - 1]):
            ops.append(('ok' if ref[i - 1] == hyp[j - 1] else 'sub', ref[i - 1], hyp[j - 1])); i -= 1; j -= 1
        elif i > 0 and D[i, j] == D[i - 1, j] + 1:
            ops.append(('del', ref[i - 1], '-')); i -= 1
        else:
            ops.append(('ins', '-', hyp[j - 1])); j -= 1
    return D[n, m], ops[::-1]


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    raw = '--raw' in sys.argv
    d = args[0]; keys = args[1:] or list(LINES)
    mp = get_model_path()
    cfg = Config(hmm=os.path.join(mp, 'en-us', 'en-us'), allphone=os.path.join(mp, 'en-us', 'en-us-phone.lm.bin'), lw=2.0, pip=0.3, beam=1e-20, pbeam=1e-20, loglevel='FATAL')
    dec = Decoder(cfg)
    tot_e = tot_n = 0
    stat = defaultdict(Counter)
    for k in keys:
        p = os.path.join(d, ('raw_' if raw else '') + k + '.wav')
        if not os.path.exists(p): continue
        dec.start_utt(); dec.process_raw(pcm(p), False, True); dec.end_utt()
        hyp = [s for s in (dec.hyp().hypstr.split() if dec.hyp() else []) if s != 'SIL' and not s.startswith('+')]
        e, ops = align(LINES[k], hyp)
        tot_e += e; tot_n += len(LINES[k])
        for o, r, h in ops:
            if o != 'ins': stat[r][o if o != 'sub' else 'sub:' + h] += 1
        if len(keys) < 12 or '-v' in sys.argv:
            print(f"{k:12s} ref: {' '.join(LINES[k])}\n{'':12s} hyp: {' '.join(hyp)}   (PER {e}/{len(LINES[k])})")
    print(f"\nphone error rate: {tot_e}/{tot_n} = {tot_e / max(tot_n, 1):.2f}")
    rows = []
    for ph, c in stat.items():
        n = sum(c.values()); ok = c['ok']
        rows.append((1 - ok / n, ph, n, ', '.join(f"{a}x{b}" for a, b in c.most_common(4) if a != 'ok')))
    for acc, ph, n, why in sorted(rows, reverse=True):
        print(f"{ph:3s} n={n:3d} err={acc:.2f}  {why}")


main()
