"""A quiet soundtrack synthesised from the gait itself: wet footfalls on each touchdown,
sniffs while it noses the peat, a low chuff at the camera, wind in the reeds."""
import wave

import numpy as np

import walk

RATE = 48000


def _band(noise, lo, hi):
    spec = np.fft.rfft(noise)
    f = np.fft.rfftfreq(len(noise), 1.0 / RATE)
    gain = 1.0 / (1.0 + (lo / np.maximum(f, 1e-3)) ** 4) / (1.0 + (f / hi) ** 4)
    out = np.fft.irfft(spec * gain, len(noise))
    return out / max(np.abs(out).max(), 1e-9)


def _burst(rng, length, lo, hi, attack, decay):
    n = int(length * RATE)
    t = np.arange(n) / RATE
    env = np.minimum(t / attack, 1.0) * np.exp(-np.maximum(t - attack, 0) / decay)
    env *= np.clip((length - t) / 0.02, 0, 1)
    return _band(rng.standard_normal(n), lo, hi) * env


def _add(track, at, sound, gain, pan=0.0):
    i = int(at * RATE)
    if i < 0:
        sound, i = sound[-i:], 0
    n = min(len(sound), len(track) - i)
    if n <= 0:
        return
    track[i:i + n, 0] += sound[:n] * gain * (1 - max(pan, 0))
    track[i:i + n, 1] += sound[:n] * gain * (1 + min(pan, 0))


def write(path, seconds=10.0, seed=5):
    rng = np.random.RandomState(seed)
    n = int(seconds * RATE)
    track = np.zeros((n, 2))
    t = np.arange(n) / RATE

    for ch in range(2):  # wind low down, reed hiss up high, both slowly breathing
        swell = 0.7 + 0.3 * np.sin(2 * np.pi * (0.13 * t + 0.4 * ch))
        track[:, ch] += 0.030 * _band(rng.standard_normal(n), 60, 380) * swell
        gust = 0.6 + 0.4 * np.sin(2 * np.pi * (0.21 * t + 0.17 + 0.3 * ch)) ** 2
        track[:, ch] += 0.006 * _band(rng.standard_normal(n), 2800, 7500) * gust

    cut = 5.0  # the camera cuts here; the three-quarter view hears left and right differently
    for name, leg in walk.LEGS.items():
        weight = 1.0 if leg['front'] else 0.75
        for k in range(-1, int(seconds / walk.T) + 2):
            down = (k + leg['phase']) * walk.T
            if not 0 <= down < seconds:
                continue
            pan = leg['side'] * (-0.10 if down < cut else -0.30)
            tt = np.arange(int(0.16 * RATE)) / RATE
            pitch = 62 + 10 * rng.rand() + 34 * np.exp(-tt / 0.018)
            thump = np.sin(2 * np.pi * np.cumsum(pitch) / RATE) * np.exp(-tt / 0.038) * np.minimum(tt / 0.004, 1)
            _add(track, down, thump, 0.30 * weight * (0.85 + 0.3 * rng.rand()), pan)
            _add(track, down + 0.006, _burst(rng, 0.14, 250, 1500, 0.006, 0.032), 0.085 * weight, pan)
            lift = down + walk.DUTY * walk.T
            _add(track, lift, _burst(rng, 0.10, 500, 1300, 0.030, 0.020), 0.030 * weight, pan)

    # nose in the peat (film frames as in film.acting): sniffs, then wet shoves, then chewing
    at = 48 / walk.FPS
    while at < 70 / walk.FPS:
        for j in range(2):
            _add(track, at + j * 0.13, _burst(rng, 0.11, 900, 3600, 0.045, 0.028), 0.040 + 0.012 * rng.rand())
        at += 0.34
    for f in (70, 76, 82, 88, 94):
        _add(track, f / walk.FPS, _burst(rng, 0.20, 180, 1100, 0.050, 0.050), 0.13 + 0.03 * rng.rand())
        _add(track, (f + 1.5) / walk.FPS, _burst(rng, 0.09, 1200, 4200, 0.004, 0.014), 0.035)
    for k in range(5):  # crunching what it found
        f = 108 + (k * 2 * np.pi + np.pi / 2) / 0.95
        _add(track, f / walk.FPS, _burst(rng, 0.08, 700, 3000, 0.003, 0.016), 0.085 + 0.03 * rng.rand())
        _add(track, (f + 1.2) / walk.FPS, _burst(rng, 0.06, 1500, 5000, 0.002, 0.008), 0.05)
    # a soft double chuff when it notices the camera
    for at, gain in ((206 / walk.FPS, 0.16), (213 / walk.FPS, 0.12)):
        puff = _burst(rng, 0.22, 110, 620, 0.020, 0.055)
        tt = np.arange(len(puff)) / RATE
        _add(track, at, puff * (0.65 + 0.35 * np.sin(2 * np.pi * 31 * tt)), gain)

    fade = np.minimum(1.0, np.minimum(t / 0.15, (seconds - t) / 0.3))[:, None]
    track *= fade
    peak = np.abs(track).max()
    if peak > 0.7:
        track *= 0.7 / peak
    data = (np.clip(track, -1, 1) * 32767).astype('<i2')
    with wave.open(path, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(data.tobytes())
