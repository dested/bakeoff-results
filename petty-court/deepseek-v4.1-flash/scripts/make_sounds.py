import os, wave, math
import numpy as np

SR = 44100
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets', 'sfx')
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(20261216)


def secs(d):
    return int(round(d * SR))


def mtof(m):
    return 440.0 * 2 ** ((m - 69) / 12.0)


def silence(d):
    return np.zeros(secs(d), dtype=np.float64)


def env_exp(n, attack=0.004, decay=4.0, release=0.02, curve=1.0):
    t = np.arange(n) / SR
    e = (1 - np.exp(-t / max(attack, 1e-4))) * np.exp(-t * decay * curve)
    r = min(n, secs(release))
    if r > 1:
        e[-r:] *= np.linspace(1, 0, r) ** 1.4
    return e


def tone(freq, dur, amp=0.3, wave_type='sine', attack=0.004, decay=4.0, release=0.02,
         vib=0.0, vib_rate=5.5, glide_to=None, detune=0.0, harmonics=None):
    n = secs(dur)
    t = np.arange(n) / SR
    f0 = freq * (1 + detune)
    if glide_to is not None:
        f = f0 * (glide_to / freq) ** (t / max(dur, 1e-4))
    else:
        f = np.full(n, f0)
    if vib:
        f = f * (1 + vib * np.sin(2 * np.pi * vib_rate * t))
    phase = 2 * np.pi * np.cumsum(f) / SR
    if harmonics is not None:
        w = sum(a * np.sin(k * phase) for k, a in harmonics)
    elif wave_type == 'sine':
        w = np.sin(phase)
    elif wave_type == 'saw':
        w = sum(np.sin(k * phase) / k for k in range(1, 16)) * 0.62
    elif wave_type == 'brass':
        w = sum(np.sin(k * phase) / (k ** 1.3) for k in range(1, 14)) * 0.85
    elif wave_type == 'square':
        w = sum(np.sin(k * phase) / k for k in range(1, 16, 2)) * 0.8
    elif wave_type == 'ep':
        w = np.sin(phase) + 0.32 * np.sin(2 * phase) * np.exp(-t * 8) + 0.1 * np.sin(3 * phase) * np.exp(-t * 16)
    elif wave_type == 'bell':
        w = (np.sin(phase) + 0.45 * np.sin(2.76 * phase) * np.exp(-t * 7)
             + 0.2 * np.sin(5.4 * phase) * np.exp(-t * 13))
    else:
        w = np.sin(phase)
    return amp * w * env_exp(n, attack, decay, release)


def noise(dur, amp=0.3, attack=0.002, decay=10.0, lowpass=0, highpass=0, release=0.02):
    n = secs(dur)
    x = rng.standard_normal(n)
    if lowpass:
        win = max(1, int(SR / lowpass))
        kernel = np.ones(win) / win
        x = np.convolve(x, kernel, mode='same')
    if highpass:
        win = max(1, int(SR / highpass))
        kernel = np.ones(win) / win
        x = x - np.convolve(x, kernel, mode='same')
    return amp * x * env_exp(n, attack, decay, release)


def mix(dur, parts):
    buf = np.zeros(secs(dur), dtype=np.float64)
    for sig, start in parts:
        s = secs(start)
        e = min(len(buf), s + len(sig))
        if e > s:
            buf[s:e] += sig[: e - s]
    return buf


def normalize(buf, peak=0.88):
    m = np.max(np.abs(buf))
    if m > 0:
        buf = buf / m * peak
    return buf


def save(name, buf, peak=0.88, stereo=False):
    buf = normalize(buf, peak)
    path = os.path.join(OUT, name + '.wav')
    data = np.clip(buf, -1, 1)
    if stereo:
        data = np.stack([data, data], axis=1)
    pcm = (data * 32767).astype('<i2')
    with wave.open(path, 'wb') as w:
        w.setnchannels(2 if stereo else 1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    print(name, round(len(buf) / SR, 2), 's')


def snap_track(dur, times, amp=0.4):
    parts = []
    for t in times:
        n = secs(0.05)
        tt = np.arange(n) / SR
        pop = np.sin(2 * np.pi * 2300 * tt) * np.exp(-tt * 150) * 0.35
        nz = rng.standard_normal(n) * np.exp(-tt * 190) * 0.55
        parts.append(((pop + nz) * amp, t))
    return mix(dur, parts)


def hat(dur, times, amp=0.1, decay=85):
    parts = []
    for t in times:
        parts.append((noise(0.045, amp, 0.001, decay, highpass=5000), t))
    return mix(dur, parts)


# ---------------------------------------------------------------- UI sounds
tap = mix(0.12, [
    (tone(760, 0.08, 0.34, 'sine', 0.001, 55), 0),
    (tone(1520, 0.05, 0.1, 'sine', 0.001, 80), 0),
    (noise(0.03, 0.14, 0.001, 130, highpass=1800), 0),
])
save('tap', tap, 0.55)

gavel = mix(0.55, [
    (tone(155, 0.4, 0.95, 'sine', 0.002, 11, glide_to=62), 0),
    (tone(310, 0.12, 0.36, 'sine', 0.001, 52, glide_to=180), 0),
    (noise(0.085, 0.62, 0.001, 52, lowpass=1400, highpass=180), 0),
    (noise(0.04, 0.32, 0.001, 95, highpass=1800), 0),
    (tone(150, 0.35, 0.45, 'sine', 0.002, 13, glide_to=68), 0.155),
    (noise(0.07, 0.3, 0.001, 58, lowpass=1300, highpass=180), 0.155),
])
save('gavel', gavel)

stamp = mix(0.45, [
    (tone(98, 0.32, 0.9, 'sine', 0.002, 17, glide_to=55), 0),
    (tone(230, 0.1, 0.3, 'sine', 0.001, 45, glide_to=140), 0),
    (noise(0.09, 0.5, 0.001, 42, lowpass=1600, highpass=200), 0),
    (noise(0.04, 0.18, 0.008, 70, highpass=2200), 0.01),
])
save('stamp', stamp)

tick = mix(0.16, [
    (tone(988, 0.13, 0.34, 'sine', 0.001, 32), 0),
    (tone(1976, 0.06, 0.1, 'sine', 0.001, 60), 0),
    (noise(0.02, 0.12, 0.0005, 150, highpass=2500), 0),
])
save('tick', tick, 0.7)

whoosh = mix(0.55, [
    (noise(0.5, 0.8, 0.09, 6.5, highpass=500, release=0.2), 0),
    (noise(0.45, 0.5, 0.12, 7.5, lowpass=2000, highpass=150, release=0.2), 0.02),
])
# swell envelope
w_env = np.sin(np.linspace(0, np.pi, len(whoosh))) ** 1.6
save('whoosh', whoosh[: len(whoosh)] * w_env, 0.5)

page = mix(0.4, [
    (noise(0.2, 0.7, 0.05, 16, highpass=1600, release=0.1), 0),
    (noise(0.2, 0.6, 0.04, 14, highpass=2200, release=0.12), 0.13),
    (noise(0.08, 0.35, 0.01, 40, lowpass=900, highpass=200), 0.2),
])
save('page', page, 0.42)

message = mix(0.42, [
    (tone(640, 0.12, 0.32, 'sine', 0.004, 20, glide_to=980), 0),
    (tone(880, 0.16, 0.28, 'sine', 0.004, 18, glide_to=1320), 0.105),
])
save('message', message, 0.5)

# ---------------------------------------------------------------- Verdict stings
drum_parts = []
t = 0.0
interval = 1 / 17.0
i = 0
while t < 2.08:
    prog = t / 2.08
    amp = 0.14 + 0.5 * (prog ** 1.5)
    hit = mix(0.09, [
        (noise(0.07, amp, 0.001, 48, lowpass=3800, highpass=500), 0),
        (tone(185, 0.07, amp * 0.42, 'sine', 0.001, 46, glide_to=120), 0),
    ])
    drum_parts.append((hit, t))
    t += interval * (1.0 - 0.36 * prog)
    interval *= 0.997
    i += 1
drumroll = mix(2.4, drum_parts)
# rising noise bed
drumroll[: secs(2.1)] += noise(2.1, 0.22, 0.8, 0.3, highpass=700, release=0.05) * np.linspace(0.05, 1, secs(2.1)) ** 2
save('drumroll', drumroll, 0.82)

guilty = mix(3.0, [
    (tone(mtof(50), 0.3, 0.62, 'brass', 0.012, 6, vib=0.004), 0.0),
    (tone(mtof(57), 0.3, 0.42, 'brass', 0.012, 6), 0.0),
    (tone(mtof(50), 0.3, 0.64, 'brass', 0.012, 6, vib=0.004), 0.42),
    (tone(mtof(57), 0.3, 0.44, 'brass', 0.012, 6), 0.42),
    (tone(mtof(38), 1.7, 0.72, 'brass', 0.02, 1.7, vib=0.006), 0.86),
    (tone(mtof(45), 1.7, 0.42, 'brass', 0.02, 1.9, vib=0.006), 0.86),
    (tone(mtof(50), 1.7, 0.52, 'brass', 0.02, 1.8, vib=0.007), 0.86),
    (tone(mtof(53), 1.7, 0.44, 'brass', 0.02, 2.0, vib=0.007), 0.86),
    (tone(mtof(57), 1.5, 0.34, 'brass', 0.03, 2.4, vib=0.006), 0.86),
    (tone(78, 1.3, 0.85, 'sine', 0.003, 3.5, glide_to=42), 0.86),
    (noise(1.6, 0.42, 0.005, 2.7, highpass=3000, release=0.4), 0.86),
    (noise(0.4, 0.4, 0.002, 14, lowpass=2200, highpass=300), 0.86),
    # ominous crowd murmur
    (noise(1.5, 0.2, 0.18, 2.2, lowpass=750, highpass=110, release=0.4), 0.9),
    (tone(130, 1.2, 0.12, 'sine', 0.2, 2.4, vib=0.02, vib_rate=4.2), 0.9),
])
save('guilty', guilty[: secs(2.85)], 0.9)

ng_parts = []
for idx, m in enumerate([72, 76, 79, 84]):
    ng_parts.append((tone(mtof(m), 0.9, 0.36 - idx * 0.03, 'bell', 0.004, 4.2 + idx * 0.3), idx * 0.11))
for idx, m in enumerate([60, 64, 67, 72]):
    ng_parts.append((tone(mtof(m), 1.6, 0.14, 'ep', 0.08, 1.6, vib=0.003), 0.42 + idx * 0.01))
for m in [88, 91, 96]:
    ng_parts.append((tone(mtof(m), 0.7, 0.08, 'bell', 0.002, 6), 0.48 + (m - 88) * 0.035))
ng_parts += [
    (noise(0.5, 0.14, 0.02, 6, highpass=5000, release=0.2), 0.42),
    (tone(mtof(72), 0.5, 0.2, 'sine', 0.03, 4), 0.42),
]
save('notguilty', mix(2.3, ng_parts), 0.84)

fan_parts = []
seq = [(72, 0.0, 0.24), (76, 0.13, 0.24), (79, 0.26, 0.24), (84, 0.39, 0.55), (79, 0.6, 0.2), (84, 0.72, 0.2)]
for m, st, du in seq:
    fan_parts.append((tone(mtof(m), du + 0.35, 0.36, 'brass', 0.008, 4.2), st))
    fan_parts.append((tone(mtof(m + 12), du + 0.3, 0.14, 'bell', 0.004, 6), st))
for m in [60, 67, 72, 76, 79]:
    fan_parts.append((tone(mtof(m), 1.2, 0.22, 'brass', 0.02, 1.8, vib=0.004), 0.92))
fan_parts += [
    (tone(mtof(48), 1.2, 0.4, 'sine', 0.01, 2.0), 0.92),
    (noise(0.9, 0.18, 0.005, 3.5, highpass=5500), 0.95),
]
save('fanfare', mix(2.5, fan_parts), 0.86)

sad_parts = []
sad_notes = [(60, 55, 0.0, 0.42), (57, 53, 0.44, 0.44), (55, 51, 0.9, 0.46), (51, 49, 1.38, 0.78)]
for frm, to, st, du in sad_notes:
    sad_parts.append((tone(mtof(frm), du, 0.36, 'brass', 0.035, 1.6, vib=0.012, vib_rate=5.8, glide_to=mtof(to)), st))
    sad_parts.append((tone(mtof(frm - 12), du, 0.14, 'saw', 0.04, 2.2), st))
sad_parts.append((tone(mtof(37), 0.9, 0.3, 'sine', 0.02, 2.2), 1.38))
save('sad', mix(2.4, sad_parts), 0.8)

conf_parts = [
    (noise(0.2, 0.5, 0.002, 28, lowpass=3200, highpass=250), 0.0),
]
for i, m in enumerate([84, 88, 91, 96, 100, 103]):
    conf_parts.append((tone(mtof(m), 0.55, 0.2, 'bell', 0.002, 7), 0.06 + i * 0.055))
conf_parts.append((noise(0.9, 0.12, 0.08, 3.4, highpass=5200, release=0.3), 0.12))
save('confetti', mix(1.25, conf_parts), 0.7)

served_parts = [
    (tone(98, 0.3, 0.7, 'sine', 0.002, 17, glide_to=55), 0.0),
    (noise(0.085, 0.4, 0.001, 42, lowpass=1600, highpass=200), 0.0),
]
for i, m in enumerate([79, 84, 88, 91]):
    served_parts.append((tone(mtof(m), 0.7, 0.24, 'bell', 0.003, 4.8), 0.12 + i * 0.085))
served_parts.append((noise(0.5, 0.1, 0.05, 4, highpass=5000, release=0.2), 0.2))
save('served', mix(1.5, served_parts), 0.82)

unlock = mix(0.9, [
    (tone(1046.5, 0.5, 0.22, 'bell', 0.002, 5.5), 0.0),
    (tone(1318.5, 0.5, 0.2, 'bell', 0.002, 5.5), 0.07),
    (tone(1568, 0.55, 0.2, 'bell', 0.002, 5.2), 0.14),
    (tone(2093, 0.6, 0.16, 'bell', 0.002, 5.8), 0.21),
    (noise(0.4, 0.16, 0.04, 5, highpass=4200, release=0.2), 0.03),
])
save('unlock', unlock, 0.65)

# ---------------------------------------------------------------- Courtroom groove (16s loop, 120 BPM)
BPM = 120.0
BEAT = 60.0 / BPM
BAR = 4 * BEAT
DUR = 8 * BAR
music = np.zeros(secs(DUR), dtype=np.float64)


def add(buf, sig, t, amp=1.0):
    s = secs(t)
    if s >= len(buf):
        return
    e = min(len(buf), s + len(sig))
    buf[s:e] += sig[: e - s] * amp


def bass(m, dur, amp=0.32):
    return mix(dur, [
        (tone(mtof(m), dur, amp, 'sine', 0.012, 2.6, release=0.08), 0),
        (tone(mtof(m), dur, amp * 0.32, 'saw', 0.012, 5.5, release=0.06), 0),
        (tone(mtof(m + 12), 0.16, amp * 0.18, 'sine', 0.004, 14), 0),
        (noise(0.03, amp * 0.1, 0.001, 80, lowpass=1400), 0),
    ])


def pluck(m, dur=0.28, amp=0.18, bright=1.0):
    return mix(dur, [
        (tone(mtof(m), dur, amp, 'ep', 0.004, 7.5, release=0.05), 0),
        (tone(mtof(m), dur, amp * 0.34 * bright, 'saw', 0.004, 14, release=0.04), 0),
    ])


def stab(notes, dur=0.23, amp=0.1):
    parts = []
    for m in notes:
        parts.append((tone(mtof(m), dur, amp, 'saw', 0.005, 12, release=0.04), 0))
        parts.append((tone(mtof(m), dur, amp * 0.5, 'ep', 0.004, 9, release=0.04), 0))
    return mix(dur, parts)


def marimba(m, amp=0.2, dur=0.35):
    return mix(dur, [
        (tone(mtof(m), dur, amp, 'sine', 0.002, 9, release=0.04), 0),
        (tone(mtof(m) * 4, dur * 0.5, amp * 0.28, 'sine', 0.001, 20, release=0.02), 0),
        (tone(mtof(m) * 10, dur * 0.3, amp * 0.08, 'sine', 0.001, 30, release=0.01), 0),
    ])


chords = [
    [50, 53, 57, 60],  # Dm7
    [50, 53, 57, 60],
    [43, 46, 50, 53],  # Gm7
    [45, 49, 52, 55],  # A7
    [50, 53, 57, 60],
    [46, 50, 53, 57],  # Bb7
    [43, 46, 50, 53],  # Gm7
    [45, 49, 52, 55],  # A7
]
bass_lines = [
    [(38, 0.0), (38, 1.5), (41, 2.0), (45, 3.0), (43, 3.5)],
    [(38, 0.0), (45, 1.5), (43, 2.0), (41, 3.0), (40, 3.5)],
    [(43, 0.0), (43, 1.5), (46, 2.0), (50, 3.0), (48, 3.5)],
    [(45, 0.0), (45, 1.5), (49, 2.0), (52, 3.0), (55, 3.5)],
    [(38, 0.0), (50, 1.5), (48, 2.0), (45, 3.0), (43, 3.5)],
    [(46, 0.0), (46, 1.5), (50, 2.0), (53, 3.0), (57, 3.5)],
    [(43, 0.0), (43, 1.5), (46, 2.0), (50, 3.0), (53, 3.5)],
    [(45, 0.0), (49, 1.5), (52, 2.0), (55, 3.0), (57, 3.5)],
]
lead_bars = {
    1: [(69, 0.5, 0.3), (72, 1.0, 0.3), (74, 1.5, 0.45), (72, 2.25, 0.25), (69, 2.75, 0.25), (67, 3.25, 0.4)],
    3: [(64, 0.5, 0.3), (65, 1.0, 0.25), (69, 1.5, 0.45), (67, 2.25, 0.3), (64, 2.75, 0.25), (61, 3.25, 0.25), (64, 3.6, 0.3)],
    4: [(67, 0.5, 0.3), (69, 1.0, 0.3), (72, 1.5, 0.45), (74, 2.25, 0.3), (72, 2.75, 0.3), (69, 3.25, 0.4)],
    5: [(74, 0.5, 0.3), (72, 1.0, 0.3), (69, 1.5, 0.45), (67, 2.25, 0.25), (65, 2.75, 0.25), (64, 3.25, 0.45)],
    6: [(70, 0.5, 0.3), (74, 1.0, 0.3), (77, 1.5, 0.45), (74, 2.25, 0.25), (72, 2.75, 0.25), (70, 3.25, 0.3), (67, 3.6, 0.25)],
    7: [(67, 0.5, 0.3), (70, 1.0, 0.3), (74, 1.5, 0.45), (72, 2.25, 0.3), (70, 2.75, 0.25), (67, 3.25, 0.4)],
    0: [(69, 0.5, 0.3), (72, 1.0, 0.25), (74, 1.5, 0.35)],
    2: [(67, 0.5, 0.28), (70, 1.0, 0.25), (72, 1.5, 0.35)],
}
for bar in range(8):
    base = bar * BAR
    for m, b in bass_lines[bar]:
        add(music, bass(m, 0.46), base + b * BEAT, 0.34)
    ch = chords[bar]
    for b, dyn in [(0.0, 0.95), (1.5, 0.62), (2.5, 0.5), (3.25, 0.62)]:
        add(music, stab(ch, 0.22, 0.075), base + b * BEAT, dyn)
    # sustained soft pad
    for m in ch:
        add(music, tone(mtof(m + 12), BAR * 0.95, 0.035, 'sine', 0.15, 0.6, vib=0.004, release=0.3), base, 0.8)
    # snaps on 2 and 4
    for b in [1, 3]:
        tt = base + b * BEAT
        add(music, snap_track(0.08, [0.0], 1.0), tt, 0.16)
    # woodblock offbeats
    for b in [0.5, 1.5, 2.5, 3.5, 2.75]:
        blk = mix(0.07, [
            (tone(1100 if b != 2.75 else 1450, 0.055, 0.22, 'sine', 0.001, 70), 0),
            (noise(0.03, 0.1, 0.001, 110, highpass=1500), 0),
        ])
        add(music, blk, base + b * BEAT, 0.3 if b in (0.5, 2.5) else 0.18)
    # hats 8ths with 16th ghost
    for k in range(8):
        add(music, noise(0.04, 0.1 if k % 2 == 0 else 0.06, 0.001, 80 if k % 2 == 0 else 120, highpass=5200), base + k * BEAT * 0.5, 0.5)
    for k in range(16):
        if k % 4 in (1, 3):
            add(music, noise(0.025, 0.035, 0.001, 160, highpass=6500), base + k * BEAT * 0.25, 0.5)
    # lead
    for m, b, du in lead_bars.get(bar, []):
        add(music, marimba(m, 0.2, 0.38), base + b * BEAT, 0.8)
    # soft kick/bass drum on 1 and 3&
    for b in [0.0, 2.5]:
        kick = mix(0.28, [
            (tone(90, 0.24, 0.55, 'sine', 0.003, 14, glide_to=46), 0),
            (noise(0.03, 0.1, 0.001, 80, lowpass=900), 0),
        ])
        add(music, kick, base + b * BEAT, 0.5)

# gentle glue: soft clip and overall level
music = np.tanh(music * 1.25) / 1.25
save('music', music, 0.72)

print('done')
