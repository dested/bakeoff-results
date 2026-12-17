import math, os, random, struct, wave

SR = 22050
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'sounds')
os.makedirs(OUT, exist_ok=True)
random.seed(1994)


def render(dur):
    return [0.0] * int(SR * dur)


def tone(buf, freq, t, dur, peak, kind='sine', glide=None, attack=0.005):
    n0 = int(t * SR)
    n1 = min(len(buf), n0 + int(dur * SR))
    for n in range(n0, n1):
        k = (n - n0) / SR
        f = freq * (glide / freq) ** (k / dur) if glide else freq
        ph = 2 * math.pi * f * k
        if kind == 'sine': v = math.sin(ph)
        elif kind == 'triangle': v = 2 / math.pi * math.asin(math.sin(ph))
        elif kind == 'square': v = 1 if math.sin(ph) >= 0 else -1
        else: v = 2 * ((f * k) % 1.0) - 1
        e = min(1.0, k / attack) * (1 - k / dur) ** 1.7
        buf[n] += v * peak * e


def noise(buf, t, dur, peak, cutoff=2000, highpass=False, attack=0.004):
    n0 = int(t * SR)
    n1 = min(len(buf), n0 + int(dur * SR))
    a = math.exp(-2 * math.pi * cutoff / SR)
    lp = 0.0
    for n in range(n0, n1):
        k = (n - n0) / SR
        x = random.uniform(-1, 1)
        lp = a * lp + (1 - a) * x
        v = x - lp if highpass else lp
        e = min(1.0, k / attack) * (1 - k / dur) ** 1.5
        buf[n] += v * peak * e


def save(name, buf, peak=0.82):
    m = max(abs(x) for x in buf) or 1
    s = min(1.0, peak / m)
    with wave.open(os.path.join(OUT, name + '.wav'), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(b''.join(struct.pack('<h', int(max(-1, min(1, x * s)) * 32767)) for x in buf))
    print(name, round(len(buf) / SR, 2), 's')


b = render(0.09); tone(b, 760, 0, .055, .16, 'triangle', 480); tone(b, 1500, 0, .03, .05); save('tap', b)
b = render(0.2); tone(b, 320, 0, .13, .22, 'sine', 720); noise(b, 0, .045, .06, 3000); save('pop', b)
b = render(0.45); tone(b, 155, 0, .28, .5, 'sine', 48); tone(b, 320, 0, .09, .08, 'square', 90); noise(b, 0, .16, .28, 900); noise(b, .09, .1, .08, 2400); save('gavel', b)
b = render(0.09); tone(b, 1180, 0, .045, .1, 'square', 900); save('tick', b)
b = render(2.6)
for i in range(44):
    t = (i / 44) * 2.15 * (1 - i * .004)
    noise(b, t, .045, .055 + (i / 44) * .075, 700 + i * 24)
    if i % 4 == 0: tone(b, 90, t, .11, .1 + (i / 44) * .12, 'sine', 55)
noise(b, 2.1, .35, .14, 500); save('drum', b)
b = render(1.9)
for i, f in enumerate([146.8, 174.6, 220, 293.7]): tone(b, f, 0, 1.5, .085, 'sawtooth', f * .985)
for f in [73.4, 87.3, 110]: tone(b, f, 0, 1.7, .12, 'triangle')
tone(b, 880, .02, .16, .09, 'square', 220); noise(b, 0, .4, .16, 1400); tone(b, 110, .02, .45, .4, 'sine', 35)
for i, f in enumerate([440, 554.4, 659.3]): tone(b, f, .42 + i * .09, .7, .07, 'triangle')
save('guilty', b)
b = render(1.3)
for i, f in enumerate([523.3, 659.3, 784, 1046.5]): tone(b, f, i * .11, .5, .14, 'triangle')
tone(b, 261.6, 0, .9, .12, 'sine'); noise(b, .44, .3, .05, 6000, highpass=True); save('notguilty', b)
b = render(1.2)
for i, f in enumerate([659.3, 784, 988, 1318.5, 1568]): tone(b, f, i * .085, .42, .12, 'sine')
tone(b, 329.6, 0, .8, .09, 'triangle'); save('served', b)
b = render(0.6)
for i, f in enumerate([880, 1174.7, 1568]): tone(b, f, i * .06, .38, .09, 'sine')
save('chime', b)
b = render(1.8); tone(b, 233, 0, .55, .1, 'sawtooth', 196); tone(b, 196, .42, .6, .1, 'sawtooth', 155.6); tone(b, 155.6, .88, .75, .1, 'sawtooth', 116.5); save('boo', b)
b = render(0.28); noise(b, 0, .22, .1, 3200); tone(b, 500, 0, .12, .03, 'sine', 300); save('page', b)
b = render(0.95); tone(b, 180, 0, .85, .09, 'sawtooth', 1100); noise(b, 0, .8, .07, 4000); save('reveal', b)
