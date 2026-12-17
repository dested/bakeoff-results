"""Generate PETTY COURT's original audio and raster art with the standard library."""

import math
import random
import wave
import struct
import zlib


SAMPLE_RATE = 44100
TAU = 2.0 * math.pi
ROOT = __file__.replace("\\", "/").rsplit("/", 2)[0]
ASSET_DIR = ROOT + "/assets/"

NAVY = (0x11, 0x1C, 0x2E)
CREAM = (0xF7, 0xF1, 0xE5)
CORAL = (0xFF, 0x6B, 0x4A)
CHARTREUSE = (0xD8, 0xF0, 0x6A)


def sample_count(seconds):
    return int(round(seconds * SAMPLE_RATE))


def midi_frequency(note):
    return 440.0 * (2.0 ** ((note - 69) / 12.0))


def smoothstep(value):
    value = max(0.0, min(1.0, value))
    return value * value * (3.0 - 2.0 * value)


def save_wav(name, samples, peak):
    """Apply safety fades, normalize to a conservative peak, and write mono PCM."""
    count = len(samples)
    fade_in = min(sample_count(0.002), count // 2)
    fade_out = min(sample_count(0.018), count // 3)
    for i in range(fade_in):
        samples[i] *= i / float(fade_in)
    for i in range(fade_out):
        samples[count - 1 - i] *= i / float(fade_out)

    highest = max(abs(value) for value in samples)
    gain = peak / highest if highest else 1.0
    frames = bytearray()
    for value in samples:
        pcm = int(round(max(-1.0, min(1.0, value * gain)) * 32767.0))
        frames.extend(struct.pack("<h", pcm))

    path = ASSET_DIR + name
    with wave.open(path, "wb") as output:
        output.setnchannels(1)
        output.setsampwidth(2)
        output.setframerate(SAMPLE_RATE)
        output.writeframes(bytes(frames))
    return 44 + len(frames)


def make_tap():
    """A quiet, dry wooden tick with a tiny contact transient."""
    rng = random.Random(101)
    samples = []
    filtered = 0.0
    for i in range(sample_count(0.070)):
        t = i / SAMPLE_RATE
        noise = rng.uniform(-1.0, 1.0)
        filtered += 0.24 * (noise - filtered)
        attack = 1.0 - math.exp(-t / 0.00045)
        wood = (
            math.sin(TAU * 690.0 * t)
            + 0.48 * math.sin(TAU * 1135.0 * t + 0.2)
            + 0.22 * math.sin(TAU * 1870.0 * t + 0.4)
        ) * math.exp(-t / 0.014)
        contact = 0.65 * filtered * math.exp(-t / 0.0045)
        contact += 0.08 * noise * math.exp(-t / 0.0012)
        samples.append(attack * (0.72 * wood + contact))
    return samples


def make_stamp():
    """A compact paper crunch over a low, padded stamp thump."""
    rng = random.Random(102)
    samples = []
    slow_noise = 0.0
    fast_noise = 0.0
    for i in range(sample_count(0.230)):
        t = i / SAMPLE_RATE
        noise = rng.uniform(-1.0, 1.0)
        slow_noise += 0.075 * (noise - slow_noise)
        fast_noise += 0.32 * (noise - fast_noise)
        phase = TAU * (76.0 * t + 70.0 * (1.0 - math.exp(-35.0 * t)) / 35.0)
        attack = 1.0 - math.exp(-t / 0.0012)
        body = (math.sin(phase) + 0.24 * math.sin(TAU * 218.0 * t))
        body *= math.exp(-t / 0.060)
        paper = (0.85 * fast_noise + 1.5 * slow_noise) * math.exp(-t / 0.022)
        paper += 0.12 * noise * math.exp(-t / 0.003)
        samples.append(attack * (0.82 * body + 0.58 * paper))
    return samples


def make_tick():
    """A precise game-show clock tick, bright but rounded."""
    rng = random.Random(103)
    samples = []
    filtered = 0.0
    for i in range(sample_count(0.095)):
        t = i / SAMPLE_RATE
        noise = rng.uniform(-1.0, 1.0)
        filtered += 0.38 * (noise - filtered)
        attack = 1.0 - math.exp(-t / 0.00035)
        mechanism = math.sin(TAU * 1320.0 * t) * math.exp(-t / 0.015)
        mechanism += 0.42 * math.sin(TAU * 2110.0 * t + 0.3) * math.exp(-t / 0.007)
        mechanism += 0.16 * math.sin(TAU * 710.0 * t) * math.exp(-t / 0.022)
        click = 0.22 * filtered * math.exp(-t / 0.0025)
        samples.append(attack * (mechanism + click))
    return samples


def make_gavel():
    """A weighty wooden strike with low body and a faint secondary contact."""
    rng = random.Random(104)
    samples = []
    slow_noise = 0.0
    fast_noise = 0.0
    resonances = (
        (98.0, 0.92, 0.105, 0.0),
        (187.0, 0.56, 0.075, 0.2),
        (355.0, 0.34, 0.045, 0.5),
        (690.0, 0.19, 0.025, 0.1),
        (1180.0, 0.09, 0.014, 0.4),
    )
    for i in range(sample_count(0.450)):
        t = i / SAMPLE_RATE
        noise = rng.uniform(-1.0, 1.0)
        slow_noise += 0.09 * (noise - slow_noise)
        fast_noise += 0.36 * (noise - fast_noise)
        attack = 1.0 - math.exp(-t / 0.00065)
        wood = 0.0
        for frequency, amplitude, decay, phase in resonances:
            wood += amplitude * math.sin(TAU * frequency * t + phase) * math.exp(-t / decay)
        strike = (0.75 * slow_noise + 0.24 * fast_noise) * math.exp(-t / 0.009)
        value = attack * (wood + strike)
        if t >= 0.047:
            u = t - 0.047
            echo = math.sin(TAU * 151.0 * u) + 0.35 * math.sin(TAU * 307.0 * u)
            value += 0.14 * echo * (1.0 - math.exp(-u / 0.0008)) * math.exp(-u / 0.028)
        samples.append(value)
    return samples


def make_fanfare():
    """Four brassy synth entries rise into a playful, sustained major chord."""
    samples = [0.0] * sample_count(1.500)
    entries = ((0.025, 60), (0.185, 64), (0.345, 67), (0.505, 72))
    for start, note in entries:
        frequency = midi_frequency(note)
        first = sample_count(start)
        for i in range(first, len(samples)):
            t = i / SAMPLE_RATE
            u = t - start
            attack = 1.0 - math.exp(-u / 0.024)
            release = 1.0 - smoothstep((t - 1.045) / 0.385)
            envelope = attack * release * (0.84 + 0.16 * math.exp(-u / 0.16))
            vibrato = min(1.0, u / 0.28)
            phase = TAU * frequency * u + 0.12 * vibrato * math.sin(TAU * 5.3 * u)
            brass = math.sin(phase)
            brass += 0.38 * math.sin(2.0 * phase)
            brass += 0.19 * math.sin(3.0 * phase)
            brass += 0.085 * math.sin(4.0 * phase)
            brass += 0.035 * math.sin(5.0 * phase)
            brass += 0.10 * math.sin(TAU * frequency * 1.0025 * u)
            samples[i] += 0.23 * envelope * brass

    bass_start = sample_count(0.505)
    bass_frequency = midi_frequency(48)
    for i in range(bass_start, len(samples)):
        t = i / SAMPLE_RATE
        u = t - 0.505
        envelope = (1.0 - math.exp(-u / 0.035))
        envelope *= 1.0 - smoothstep((t - 1.045) / 0.385)
        bass = math.sin(TAU * bass_frequency * u)
        bass += 0.22 * math.sin(TAU * bass_frequency * 2.0 * u)
        samples[i] += 0.17 * envelope * bass
    return samples


def add_sparkle(samples, start, duration, note, amplitude, rng):
    frequency = midi_frequency(note)
    first = sample_count(start)
    last = min(len(samples), sample_count(start + duration))
    phase_offset = rng.uniform(0.0, TAU)
    for i in range(first, last):
        u = (i - first) / SAMPLE_RATE
        attack = 1.0 - math.exp(-u / 0.007)
        release = smoothstep((start + duration - i / SAMPLE_RATE) / 0.10)
        envelope = attack * release * math.exp(-u / (duration * 0.34))
        phase = TAU * frequency * u + phase_offset
        bell = math.sin(phase) + 0.20 * math.sin(2.002 * phase)
        bell += 0.055 * math.sin(3.0 * phase + 0.2)
        samples[i] += amplitude * envelope * bell


def make_cheer():
    """Soft rising whistles and a shower of rounded major-pentatonic sparkles."""
    rng = random.Random(106)
    duration = 1.400
    samples = [0.0] * sample_count(duration)

    for start, length, low, high, amplitude in (
        (0.060, 0.66, 510.0, 920.0, 0.12),
        (0.440, 0.62, 650.0, 1190.0, 0.09),
    ):
        first = sample_count(start)
        last = min(len(samples), sample_count(start + length))
        for i in range(first, last):
            u = (i - first) / SAMPLE_RATE
            phase = TAU * (low * u + 0.5 * (high - low) * u * u / length)
            envelope = math.sin(math.pi * u / length) ** 2
            whistle = math.sin(phase) + 0.11 * math.sin(2.0 * phase)
            samples[i] += amplitude * envelope * whistle

    for i in range(len(samples)):
        t = i / SAMPLE_RATE
        envelope = (1.0 - math.exp(-t / 0.045)) * math.exp(-t / 0.82)
        envelope *= smoothstep((duration - t) / 0.18)
        pad = math.sin(TAU * midi_frequency(60) * t)
        pad += 0.55 * math.sin(TAU * midi_frequency(64) * t + 0.1)
        pad += 0.40 * math.sin(TAU * midi_frequency(67) * t + 0.2)
        samples[i] += 0.055 * envelope * pad

    notes = (79, 81, 84, 86, 88, 91)
    for _ in range(34):
        start = rng.uniform(0.020, 1.040)
        length = min(rng.uniform(0.28, 0.62), duration - start - 0.008)
        add_sparkle(samples, start, length, rng.choice(notes), rng.uniform(0.040, 0.075), rng)
    return samples


def make_swoosh():
    """A band-limited paper whoosh with a smooth rise and fall."""
    rng = random.Random(107)
    duration = 0.350
    samples = []
    fast = 0.0
    slow = 0.0
    low = 0.0
    for i in range(sample_count(duration)):
        t = i / SAMPLE_RATE
        u = t / duration
        noise = rng.uniform(-1.0, 1.0)
        cutoff = 0.08 + 0.34 * math.sin(math.pi * u)
        fast += cutoff * (noise - fast)
        slow += 0.018 * (noise - slow)
        low += 0.035 * (noise - low)
        envelope = math.sin(math.pi * u) ** 1.7
        paper_texture = 0.78 + 0.22 * math.sin(TAU * 17.0 * t)
        value = paper_texture * (1.9 * (fast - slow) + 0.20 * low)
        samples.append(envelope * value)
    return samples


def make_success():
    """A warm dominant-to-tonic chime with a soft, resolved major chord."""
    duration = 0.800
    samples = [0.0] * sample_count(duration)
    entries = (
        (0.000, 0.53, 67, 0.23),
        (0.105, 0.65, 60, 0.18),
        (0.145, 0.61, 72, 0.22),
        (0.215, 0.54, 76, 0.15),
        (0.275, 0.47, 79, 0.12),
    )
    for start, length, note, amplitude in entries:
        frequency = midi_frequency(note)
        first = sample_count(start)
        last = min(len(samples), sample_count(start + length))
        for i in range(first, last):
            t = i / SAMPLE_RATE
            u = t - start
            attack = 1.0 - math.exp(-u / 0.009)
            release = smoothstep((start + length - t) / 0.13)
            envelope = attack * release * math.exp(-u / 0.30)
            phase = TAU * frequency * u
            chime = math.sin(phase) + 0.24 * math.sin(2.0 * phase)
            chime += 0.065 * math.sin(3.0 * phase + 0.1)
            samples[i] += amplitude * envelope * chime
    return samples


def clamp(value, low=0.0, high=1.0):
    return max(low, min(high, value))


class Canvas:
    """Small RGB raster canvas with antialiased geometric primitives."""

    def __init__(self, width, height, background=NAVY):
        self.width = width
        self.height = height
        self.pixels = bytearray(bytes(background) * (width * height))

    def paint(self, x, y, color, alpha=1.0):
        if x < 0 or y < 0 or x >= self.width or y >= self.height or alpha <= 0.0:
            return
        offset = (y * self.width + x) * 3
        if alpha >= 0.999:
            self.pixels[offset:offset + 3] = bytes(color)
            return
        inverse = 1.0 - alpha
        for channel in range(3):
            index = offset + channel
            value = self.pixels[index] * inverse + color[channel] * alpha
            self.pixels[index] = int(round(value))

    def ellipse(self, cx, cy, rx, ry, color, opacity=1.0):
        left = max(0, int(math.floor(cx - rx - 1.0)))
        right = min(self.width, int(math.ceil(cx + rx + 1.0)))
        top = max(0, int(math.floor(cy - ry - 1.0)))
        bottom = min(self.height, int(math.ceil(cy + ry + 1.0)))
        edge_scale = min(rx, ry)
        for y in range(top, bottom):
            dy = y + 0.5 - cy
            for x in range(left, right):
                dx = x + 0.5 - cx
                q = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry)
                distance = (1.0 - math.sqrt(q)) * edge_scale
                alpha = clamp(distance + 0.5) * opacity
                self.paint(x, y, color, alpha)

    def rounded_rect(self, cx, cy, width, height, radius, color, angle=0.0, opacity=1.0):
        theta = math.radians(angle)
        cosine = math.cos(theta)
        sine = math.sin(theta)
        extent_x = abs(cosine) * width / 2.0 + abs(sine) * height / 2.0
        extent_y = abs(sine) * width / 2.0 + abs(cosine) * height / 2.0
        left = max(0, int(math.floor(cx - extent_x - 1.0)))
        right = min(self.width, int(math.ceil(cx + extent_x + 1.0)))
        top = max(0, int(math.floor(cy - extent_y - 1.0)))
        bottom = min(self.height, int(math.ceil(cy + extent_y + 1.0)))
        radius = min(radius, width / 2.0, height / 2.0)
        inner_x = width / 2.0 - radius
        inner_y = height / 2.0 - radius
        for y in range(top, bottom):
            dy = y + 0.5 - cy
            for x in range(left, right):
                dx = x + 0.5 - cx
                local_x = dx * cosine + dy * sine
                local_y = -dx * sine + dy * cosine
                qx = abs(local_x) - inner_x
                qy = abs(local_y) - inner_y
                outside = math.hypot(max(qx, 0.0), max(qy, 0.0))
                distance = outside + min(max(qx, qy), 0.0) - radius
                self.paint(x, y, color, clamp(0.5 - distance) * opacity)

    def line(self, x1, y1, x2, y2, width, color, opacity=1.0):
        radius = width / 2.0
        left = max(0, int(math.floor(min(x1, x2) - radius - 1.0)))
        right = min(self.width, int(math.ceil(max(x1, x2) + radius + 1.0)))
        top = max(0, int(math.floor(min(y1, y2) - radius - 1.0)))
        bottom = min(self.height, int(math.ceil(max(y1, y2) + radius + 1.0)))
        vx = x2 - x1
        vy = y2 - y1
        length_squared = vx * vx + vy * vy
        for y in range(top, bottom):
            py = y + 0.5
            for x in range(left, right):
                px = x + 0.5
                if length_squared:
                    projection = ((px - x1) * vx + (py - y1) * vy) / length_squared
                    projection = clamp(projection)
                else:
                    projection = 0.0
                nearest_x = x1 + projection * vx
                nearest_y = y1 + projection * vy
                distance = math.hypot(px - nearest_x, py - nearest_y) - radius
                self.paint(x, y, color, clamp(0.5 - distance) * opacity)

    def polyline(self, points, width, color, opacity=1.0):
        for first, second in zip(points, points[1:]):
            self.line(first[0], first[1], second[0], second[1], width, color, opacity)

    def arc(self, cx, cy, rx, ry, start, end, width, color, opacity=1.0):
        segments = max(12, int(abs(end - start) * max(rx, ry) / 10.0))
        points = []
        for i in range(segments + 1):
            angle = start + (end - start) * i / segments
            points.append((cx + rx * math.cos(angle), cy + ry * math.sin(angle)))
        self.polyline(points, width, color, opacity)

    def downsample(self, factor):
        """Box-filter an integer-scaled canvas for a crisp tiny favicon."""
        output = Canvas(self.width // factor, self.height // factor)
        samples = factor * factor
        for y in range(output.height):
            for x in range(output.width):
                totals = [0, 0, 0]
                for dy in range(factor):
                    for dx in range(factor):
                        offset = ((y * factor + dy) * self.width + x * factor + dx) * 3
                        for channel in range(3):
                            totals[channel] += self.pixels[offset + channel]
                target = (y * output.width + x) * 3
                output.pixels[target:target + 3] = bytes(
                    int(round(value / samples)) for value in totals
                )
        return output


class IconScene:
    """Draw in a 1024-unit design space, optionally inside adaptive safe bounds."""

    def __init__(self, canvas, zoom=1.0):
        self.canvas = canvas
        self.scale = canvas.width / 1024.0 * zoom
        self.offset_x = canvas.width / 2.0 - 512.0 * self.scale
        self.offset_y = canvas.height / 2.0 - 512.0 * self.scale

    def point(self, x, y):
        return self.offset_x + x * self.scale, self.offset_y + y * self.scale

    def ellipse(self, cx, cy, rx, ry, color, opacity=1.0):
        x, y = self.point(cx, cy)
        self.canvas.ellipse(x, y, rx * self.scale, ry * self.scale, color, opacity)

    def rounded_rect(self, cx, cy, width, height, radius, color, angle=0.0, opacity=1.0):
        x, y = self.point(cx, cy)
        self.canvas.rounded_rect(
            x, y, width * self.scale, height * self.scale,
            radius * self.scale, color, angle, opacity,
        )

    def line(self, x1, y1, x2, y2, width, color, opacity=1.0):
        first = self.point(x1, y1)
        second = self.point(x2, y2)
        self.canvas.line(first[0], first[1], second[0], second[1], width * self.scale, color, opacity)

    def arc(self, cx, cy, rx, ry, start, end, width, color, opacity=1.0):
        center = self.point(cx, cy)
        self.canvas.arc(
            center[0], center[1], rx * self.scale, ry * self.scale,
            start, end, width * self.scale, color, opacity,
        )


def draw_icon_scales(scene):
    """Simple, bold scales on the summons sheet."""
    scene.ellipse(500, 270, 24, 24, NAVY)
    scene.line(500, 292, 500, 532, 24, NAVY)
    scene.line(342, 350, 658, 350, 21, NAVY)
    scene.ellipse(500, 350, 20, 20, CORAL)
    scene.ellipse(500, 350, 8, 8, CHARTREUSE)

    for center, anchor in ((360, 360), (640, 640)):
        scene.line(anchor, 358, center - 68, 452, 10, NAVY)
        scene.line(anchor, 358, center + 68, 452, 10, NAVY)
        scene.arc(center, 449, 70, 49, 0.0, math.pi, 14, NAVY)
        scene.ellipse(center - 70, 449, 8, 8, NAVY)
        scene.ellipse(center + 70, 449, 8, 8, NAVY)

    scene.line(416, 544, 584, 544, 25, NAVY)
    scene.line(452, 515, 548, 515, 18, NAVY)


def draw_guilty_stamp(scene):
    """A coral rubber-stamp frame containing an unmistakable gavel silhouette."""
    scene.rounded_rect(512, 694, 452, 202, 30, CORAL, -12.0)
    scene.rounded_rect(512, 694, 414, 164, 15, CREAM, -12.0)

    scene.line(443, 735, 577, 641, 29, CORAL)
    scene.rounded_rect(584, 638, 148, 64, 13, CORAL, 45.0)
    scene.rounded_rect(535, 587, 25, 79, 9, CORAL, 45.0)
    scene.rounded_rect(633, 689, 25, 79, 9, CORAL, 45.0)
    scene.ellipse(441, 737, 18, 18, CORAL)
    scene.line(452, 769, 571, 769, 12, CORAL)


def make_icon(adaptive=False, size=1024):
    canvas = Canvas(size, size)
    decorations = IconScene(canvas)
    decorations.ellipse(155, 224, 15, 15, CHARTREUSE)
    decorations.ellipse(856, 212, 10, 10, CORAL)
    decorations.ellipse(886, 786, 17, 17, CHARTREUSE)
    decorations.ellipse(132, 790, 9, 9, CREAM, 0.65)
    decorations.line(118, 280, 118, 326, 8, CORAL)
    decorations.line(95, 303, 141, 303, 8, CORAL)

    scene = IconScene(canvas, 0.82 if adaptive else 1.0)
    scene.rounded_rect(520, 507, 620, 716, 56, CORAL, -6.0)
    scene.rounded_rect(500, 486, 620, 716, 56, CREAM, -6.0)
    scene.rounded_rect(500, 180, 172, 20, 10, CORAL, -6.0)
    scene.ellipse(720, 210, 13, 13, CHARTREUSE)
    draw_icon_scales(scene)
    draw_guilty_stamp(scene)
    return canvas


def make_splash():
    width, height = 1242, 2436
    canvas = Canvas(width, height)
    cx, cy = width / 2.0, height / 2.0

    canvas.ellipse(cx, cy, 432, 432, CREAM, 0.075)
    canvas.ellipse(cx, cy, 425, 425, NAVY)
    canvas.arc(cx, cy, 400, 400, 0.18, 1.08, 5, CORAL, 0.28)
    canvas.arc(cx, cy, 400, 400, 3.35, 4.03, 5, CHARTREUSE, 0.20)

    rng = random.Random(208)
    for i in range(150):
        x = rng.uniform(52.0, width - 52.0)
        y = rng.uniform(58.0, height - 58.0)
        if math.hypot(x - cx, y - cy) < 500.0:
            continue
        radius = rng.uniform(2.0, 5.0)
        choice = i % 11
        color = CORAL if choice == 0 else CHARTREUSE if choice == 4 else CREAM
        opacity = rng.uniform(0.07, 0.17)
        canvas.ellipse(x, y, radius, radius, color, opacity)

    canvas.ellipse(cx, cy - 335, 33, 33, CREAM)
    canvas.line(cx, cy - 302, cx, cy + 242, 31, CREAM)
    canvas.line(cx - 302, cy - 210, cx + 302, cy - 210, 27, CREAM)
    canvas.ellipse(cx, cy - 210, 27, 27, CORAL)
    canvas.ellipse(cx, cy - 210, 9, 9, CHARTREUSE)

    for center, anchor in ((cx - 225, cx - 225), (cx + 225, cx + 225)):
        canvas.line(anchor, cy - 199, center - 135, cy + 5, 12, CREAM)
        canvas.line(anchor, cy - 199, center + 135, cy + 5, 12, CREAM)
        canvas.arc(center, cy + 5, 135, 80, 0.0, math.pi, 24, CORAL)
        canvas.ellipse(center - 135, cy + 5, 10, 10, CREAM)
        canvas.ellipse(center + 135, cy + 5, 10, 10, CREAM)

    canvas.line(cx - 150, cy + 270, cx + 150, cy + 270, 35, CREAM)
    canvas.line(cx - 195, cy + 307, cx + 195, cy + 307, 12, CORAL)
    canvas.ellipse(cx - 45, cy + 390, 8, 8, CREAM, 0.8)
    canvas.ellipse(cx, cy + 390, 9, 9, CORAL)
    canvas.ellipse(cx + 45, cy + 390, 8, 8, CHARTREUSE)
    return canvas


def png_chunk(kind, payload):
    checksum = zlib.crc32(kind + payload) & 0xFFFFFFFF
    return struct.pack(">I", len(payload)) + kind + payload + struct.pack(">I", checksum)


def save_png(name, canvas, maximum_size):
    stride = canvas.width * 3
    scanlines = bytearray()
    for y in range(canvas.height):
        scanlines.append(0)
        start = y * stride
        scanlines.extend(canvas.pixels[start:start + stride])
    header = struct.pack(">IIBBBBB", canvas.width, canvas.height, 8, 2, 0, 0, 0)
    encoded = b"\x89PNG\r\n\x1a\n"
    encoded += png_chunk(b"IHDR", header)
    encoded += png_chunk(b"IDAT", zlib.compress(bytes(scanlines), 9))
    encoded += png_chunk(b"IEND", b"")
    if len(encoded) >= maximum_size:
        raise RuntimeError("%s exceeds its size budget (%d bytes)" % (name, len(encoded)))
    with open(ASSET_DIR + name, "wb") as output:
        output.write(encoded)
    return len(encoded)


def main():
    sounds = (
        ("tap.wav", make_tap, 0.24),
        ("stamp.wav", make_stamp, 0.54),
        ("tick.wav", make_tick, 0.30),
        ("gavel.wav", make_gavel, 0.86),
        ("fanfare.wav", make_fanfare, 0.80),
        ("cheer.wav", make_cheer, 0.60),
        ("swoosh.wav", make_swoosh, 0.44),
        ("success.wav", make_success, 0.64),
    )
    for name, generator, peak in sounds:
        size = save_wav(name, generator(), peak)
        if size >= 300 * 1024:
            raise RuntimeError("%s exceeds its size budget" % name)
        print("%-16s %7d bytes" % (name, size))

    images = (
        ("icon.png", make_icon(), 300 * 1024),
        ("adaptive-icon.png", make_icon(adaptive=True), 300 * 1024),
        ("splash.png", make_splash(), 1024 * 1024),
        ("favicon.png", make_icon(size=192).downsample(4), 300 * 1024),
    )
    for name, canvas, maximum_size in images:
        size = save_png(name, canvas, maximum_size)
        print("%-16s %7d bytes" % (name, size))


if __name__ == "__main__":
    main()
