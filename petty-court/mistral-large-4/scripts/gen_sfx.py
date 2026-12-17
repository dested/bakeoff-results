#!/usr/bin/env python3
"""Generates all sound effects for Petty Court as WAV files, in code."""
import math, os, random, struct, wave

OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "sfx")
os.makedirs(OUT, exist_ok=True)
random.seed(7)
SR = 22050

def write(name, samples):
    path = os.path.join(OUT, name + ".wav")
    with wave.open(path, "w") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        frames = b"".join(struct.pack("<h", max(-32767, min(32767, int(s * 32767)))) for s in samples)
        w.writeframes(frames)
    print(name, len(samples) / SR, "s")

def env(i, n, a=0.005):
    t = i / n
    if t < a:
        return t / a
    return math.exp(-(t - a) * 6)

def osc(kind, f, i, n, fend=None):
    t = i / SR
    if fend:
        f = f + (fend - f) * (i / n)
    if kind == "sine":
        return math.sin(2 * math.pi * f * t)
    if kind == "square":
        return 1.0 if math.sin(2 * math.pi * f * t) >= 0 else -1.0
    if kind == "saw":
        return 2 * ((f * t) % 1) - 1
    if kind == "tri":
        return 2 * abs(2 * ((f * t) % 1) - 1) - 1
    return math.sin(2 * math.pi * f * t)

def noise_sample():
    return random.uniform(-1, 1)

def gavel():
    n = int(SR * 1.0)
    out = [0.0] * n
    for dt in (0.0, 0.3, 0.62):
        start = int(dt * SR)
        ln = int(0.14 * SR)
        for i in range(ln):
            j = start + i
            if j >= n:
                break
            out[j] += noise_sample() * env(i, ln, 0.002) * 0.9 * math.exp(-i / (SR * 0.02))
            out[j] += osc("sine", 150, i, ln, 60) * env(i, ln, 0.002) * 0.8
    return out

def pop():
    n = int(SR * 0.12)
    return [osc("square", 520, i, n, 220) * env(i, n, 0.002) * 0.5 + noise_sample() * env(i, n, 0.002) * 0.2 for i in range(n)]

def tick():
    n = int(SR * 0.08)
    return [osc("sine", 1150, i, n, 850) * env(i, n, 0.002) * 0.6 for i in range(n)]

def stamp():
    n = int(SR * 0.4)
    out = []
    for i in range(n):
        out.append(osc("sine", 110, i, n, 40) * env(i, n, 0.002) * 1.2 + noise_sample() * env(i, n, 0.002) * 0.7)
    return out

def fanfare():
    n = int(SR * 1.5)
    out = [0.0] * n
    notes = [(523, 0.0), (659, 0.12), (784, 0.24), (1047, 0.38), (784, 0.55), (1047, 0.68), (1319, 0.86)]
    for f, dt in notes:
        start = int(dt * SR)
        ln = int(0.3 * SR)
        for i in range(ln):
            j = start + i
            if j >= n:
                break
            out[j] += osc("tri", f, i, ln) * env(i, ln, 0.01) * 0.5
            out[j] += osc("square", f / 2, i, ln) * env(i, ln, 0.01) * 0.18
    return out

def boo():
    n = int(SR * 1.5)
    out = []
    for i in range(n):
        f = 300 - 160 * (i / n)
        out.append((osc("saw", f, i, n) * 0.5 + osc("saw", f + 3, i, n) * 0.4) * env(i, n, 0.05) * 0.8)
    for _ in range(12):
        start = random.randint(0, n - int(0.15 * SR))
        ln = int(0.12 * SR)
        for i in range(ln):
            if start + i < n:
                out[start + i] += noise_sample() * env(i, ln, 0.01) * 0.08
    return out

def trombone():
    n = int(SR * 1.9)
    out = []
    for i in range(n):
        t = i / n
        f = 233 + (196 - 233) * min(1, t * 2) + (208 - 196) * max(0, (t - 0.5) * 2) * 0.5 - 28 * max(0, (t - 0.8) * 5)
        out.append(osc("saw", f, i, n) * env(i, n, 0.09) * 0.7)
    return out

def applause():
    n = int(SR * 1.6)
    out = [0.0] * n
    for _ in range(46):
        start = random.randint(0, n - int(0.1 * SR))
        ln = int(0.09 * SR)
        for i in range(ln):
            if start + i < n:
                out[start + i] += noise_sample() * env(i, ln, 0.005) * 0.16
    return out

def drumroll():
    n = int(SR * 3.2)
    out = []
    for i in range(n):
        trem = 0.55 + 0.45 * math.sin(2 * math.pi * 28 * i / SR)
        out.append(noise_sample() * trem * 0.5 * min(1, i / (SR * 0.2)))
    return out

write("gavel", gavel())
write("pop", pop())
write("tick", tick())
write("stamp", stamp())
write("fanfare", fanfare())
write("boo", boo())
write("trombone", trombone())
write("applause", applause())
write("drumroll", drumroll())
print("done ->", OUT)
