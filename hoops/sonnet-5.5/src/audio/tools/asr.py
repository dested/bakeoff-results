#!/usr/bin/env python3
"""Intelligibility check with PocketSphinx (pip package incl. its bundled en-us model; no downloads).
   asr.py [--raw] <wav dir> [keys...]
 Two decodes per line: (1) free decode with the generic en-us language model; (2) closed-set decode against a grammar of all
 announcer lines (confusion check: does the recogniser pick the right line out of the full set?)."""
import sys, os, re, glob, tempfile, json, subprocess
import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly
from pocketsphinx import Decoder, Config, get_model_path

HERE = os.path.dirname(os.path.abspath(__file__))
LINES_JS = os.path.join(HERE, '..', 'voice', 'lines.js')


EXTRA_WORDS = {'goaltending': 'G OW L T EH N D IH NG', 'yetis': 'Y EH T IY Z'}


def load_lines():
    txt = open(LINES_JS).read()
    out = {}
    for m in re.finditer(r"^\s+(\w+): \{ text: (['\"])(.*?)\2, ph:", txt, re.M):
        out[m.group(1)] = m.group(3)
    return out


def to_pcm16k(path):
    sr, d = wavfile.read(path)
    d = d.astype(np.float32) / 32768
    g = np.gcd(16000, sr)
    d = resample_poly(d, 16000 // g, sr // g)
    d = np.concatenate([np.zeros(3200), d, np.zeros(3200)])
    return (np.clip(d, -1, 1) * 32767).astype(np.int16).tobytes()


def decode(dec, pcm):
    dec.start_utt(); dec.process_raw(pcm, False, True); dec.end_utt()
    return dec.hyp().hypstr if dec.hyp() else ''


def norm(s):
    return re.sub(r"[^A-Z' ]", '', s.upper()).replace("'", "").split()


def wer(ref, hyp):
    r, h = norm(ref), norm(hyp)
    d = np.zeros((len(r) + 1, len(h) + 1), int)
    d[:, 0] = range(len(r) + 1); d[0, :] = range(len(h) + 1)
    for i in range(1, len(r) + 1):
        for j in range(1, len(h) + 1):
            d[i, j] = min(d[i - 1, j] + 1, d[i, j - 1] + 1, d[i - 1, j - 1] + (r[i - 1] != h[j - 1]))
    return d[-1, -1], len(r)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    raw = '--raw' in sys.argv
    fast = '--fast' in sys.argv     # closed-set only (about 4x quicker)
    d = args[0]
    lines = load_lines()
    keys = args[1:] or list(lines)
    mp = get_model_path()
    cfg = Config(hmm=os.path.join(mp, 'en-us', 'en-us'), lm=os.path.join(mp, 'en-us', 'en-us.lm.bin'), dict=os.path.join(mp, 'en-us', 'cmudict-en-us.dict'), loglevel='FATAL')
    free = None if fast else Decoder(cfg)
    # closed grammar: every line as an alternative
    vocab = sorted({w.lower() for t in lines.values() for w in norm(t)})
    jsgf = tempfile.NamedTemporaryFile('w', suffix='.jsgf', delete=False)
    gtok = lambda t: re.sub(r"[^A-Za-z' ]", '', t).lower().split()
    dictwords = {l.split()[0] for l in open(os.path.join(mp, 'en-us', 'cmudict-en-us.dict'))} | set(EXTRA_WORDS)
    missing = sorted({w for t in lines.values() for w in gtok(t)} - dictwords)
    if missing: print('words missing from dict:', missing)
    alts = ' | '.join('(' + ' '.join(gtok(t)) + ')' for t in lines.values())
    jsgf.write('#JSGF V1.0;\ngrammar lines;\npublic <line> = ' + alts + ';\n'); jsgf.close()
    # the closed-set decoder shares the free decoder's models; words missing from cmudict are added by hand
    closed = Decoder(Config(hmm=os.path.join(mp, 'en-us', 'en-us'), lm=os.path.join(mp, 'en-us', 'en-us.lm.bin'), dict=os.path.join(mp, 'en-us', 'cmudict-en-us.dict'), loglevel='FATAL'))
    for w, ph in EXTRA_WORDS.items():
        closed.add_word(w, ph, False)
    closed.add_jsgf_file('lines', jsgf.name)
    closed.activate_search('lines')
    tot_e = tot_n = 0; ok_closed = 0; n = 0
    variants = '--variants' in sys.argv
    for k in keys:
        if variants:   # <key>__v0..N.wav: report the hit-rate over all perturbed renders of the line
            hits = 0; tot = 0; wrong = []
            for pth in sorted(glob.glob(os.path.join(d, ('raw_' if raw else '') + k + '__v*.wav'))):
                h2 = decode(closed, to_pcm16k(pth)); tot += 1
                if norm(h2) == norm(lines[k]): hits += 1
                else: wrong.append(h2 or '-')
            if tot:
                ok_closed += hits; n += tot
                print(f"{k:13s} {lines[k]:20s} {hits}/{tot}  " + ('wrong: ' + ' | '.join(wrong) if wrong else ''))
            continue
        p = os.path.join(d, ('raw_' if raw else '') + k + '.wav')
        if not os.path.exists(p): continue
        pcm = to_pcm16k(p)
        h1 = '' if fast else decode(free, pcm)
        h2 = decode(closed, pcm) if closed else ''
        e, nw = (0, 1) if fast else wer(lines[k], h1)
        tot_e += e; tot_n += nw; n += 1
        good2 = norm(h2) == norm(lines[k]); ok_closed += good2
        print(f"{k:13s} {lines[k]:20s} | free: {h1:28s} ({e}/{nw}) | closed: {h2:22s} {'OK' if good2 else 'x'}")
    print(f"\nfree-decode word error rate {tot_e}/{tot_n} = {tot_e / max(tot_n, 1):.2f};  closed-set correct {ok_closed}/{n}")


main()
