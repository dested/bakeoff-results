// The sample bank: every mechanical pinball noise and drum hit, synthesised at start-up.
import { Wave, makeRand, clamp, type Rand } from './dsp.ts';

export interface Samples {
  // playfield mechanics
  flipUp: AudioBuffer[];
  flipDown: AudioBuffer[];
  flipperHit: AudioBuffer[];
  bumper: AudioBuffer[];
  sling: AudioBuffer[];
  target: AudioBuffer[];
  drop: AudioBuffer[];
  wall: AudioBuffer[];
  rubber: AudioBuffer[];
  spin: AudioBuffer[];
  ballHit: AudioBuffer[];
  plunge: AudioBuffer;
  eject: AudioBuffer;
  gulp: AudioBuffer;
  kickback: AudioBuffer;
  drain: AudioBuffer;
  trough: AudioBuffer;
  reset: AudioBuffer;
  search: AudioBuffer;
  nudge: AudioBuffer;
  tilt: AudioBuffer;
  knocker: AudioBuffer;
  whooshUp: AudioBuffer;
  whooshDown: AudioBuffer;
  swish: AudioBuffer;
  // accents
  sparkle: AudioBuffer;
  riser: AudioBuffer;
  impact: AudioBuffer;
  thunder: AudioBuffer;
  growl: AudioBuffer;
  bell: AudioBuffer; // pitched at BELL_HZ
  sonar: AudioBuffer;
  bubble: AudioBuffer[];
  // drum kit
  kick: AudioBuffer;
  snare: AudioBuffer;
  gated: AudioBuffer;
  clap: AudioBuffer;
  hat: AudioBuffer[];
  openHat: AudioBuffer;
  shaker: AudioBuffer;
  rim: AudioBuffer;
  tom: AudioBuffer;
  crash: AudioBuffer;
  // loops
  roll: AudioBuffer;
}

export const BELL_HZ = 880;

export function buildSamples(ctx: BaseAudioContext): Samples {
  const sr = ctx.sampleRate;
  const rand = makeRand(0x50b411);
  const W = (s: number) => new Wave(sr, s);
  const B = (w: Wave) => w.toBuffer(ctx);
  const many = (n: number, fn: (k: number, j: () => number) => Wave) =>
    Array.from({ length: n }, (_, k) => B(fn(k, () => 1 + (rand() - 0.5) * 0.09)));

  // --- flippers: coil thump, armature click, then the end stop 13 ms later ---
  const flipUp = many(3, (_, j) =>
    W(0.16)
      .noise(rand, { amp: 0.8, tau: 0.0018, kind: 'hp', f: 2200 })
      .sweep(165 * j(), 62, 0.018, 0.95, 0.028)
      .tone(540 * j(), 0.32, 0.012)
      .tone(1380 * j(), 0.2, 0.007)
      .noise(rand, { at: 0.013, amp: 1.1, tau: 0.0035, kind: 'bp', f: 1900 * j(), q: 0.9 })
      .tone(390 * j(), 0.45, 0.018, 0.013)
      .tone(2850 * j(), 0.16, 0.014, 0.013)
      .tone(4350 * j(), 0.08, 0.007, 0.013)
      .drive(1.8)
      .done(0.95),
  );
  const flipDown = many(2, (_, j) =>
    W(0.12)
      .noise(rand, { amp: 0.5, tau: 0.003, kind: 'lp', f: 3200 })
      .sweep(120 * j(), 58, 0.02, 0.7, 0.025)
      .tone(310 * j(), 0.4, 0.012, 0.008)
      .noise(rand, { at: 0.008, amp: 0.6, tau: 0.005, kind: 'bp', f: 950 * j(), q: 1 })
      .tone(1900 * j(), 0.08, 0.01, 0.008)
      .done(0.8),
  );
  const flipperHit = many(3, (_, j) =>
    W(0.14)
      .sweep(300 * j(), 140, 0.012, 1, 0.022)
      .noise(rand, { amp: 0.7, tau: 0.005, kind: 'bp', f: 1100 * j(), q: 0.8 })
      .tone(680 * j(), 0.3, 0.012)
      .tone(2300 * j(), 0.07, 0.008)
      .done(0.9),
  );

  // --- pop bumper: skirt switch click, ring slamming down, body boom, metal ring ---
  const bumper = many(3, (_, j) =>
    W(0.42)
      .noise(rand, { amp: 0.7, tau: 0.0016, kind: 'hp', f: 3000 })
      .sweep(230 * j(), 68, 0.022, 1.2, 0.075)
      .tone(430 * j(), 0.35, 0.03)
      .noise(rand, { amp: 0.55, tau: 0.012, kind: 'bp', f: 2400 * j(), q: 0.7 })
      .noise(rand, { at: 0.009, amp: 0.4, tau: 0.004, kind: 'bp', f: 1400, q: 1.2 })
      .tone(1190 * j(), 0.12, 0.055, 0.004)
      .tone(2230 * j(), 0.08, 0.04, 0.004)
      .drive(2)
      .done(0.95),
  );

  // --- slingshot: a hard rubber snap with a coil buzz ---
  const sling = many(2, (_, j) =>
    W(0.24)
      .noise(rand, { amp: 0.9, tau: 0.014, kind: 'bp', f: 2300 * j(), q: 0.8 })
      .noise(rand, { amp: 0.5, tau: 0.0015, kind: 'hp', f: 4000 })
      .sweep(370 * j(), 105, 0.016, 1, 0.04)
      .gen((t) => (Math.sin(2 * Math.PI * 97 * t) > 0.2 ? 0.28 : -0.28) * Math.exp(-t / 0.02))
      .tone(760 * j(), 0.25, 0.018, 0.006)
      .drive(1.7)
      .done(0.95),
  );

  // --- standup target: bright switch blade ping ---
  const target = many(2, (_, j) =>
    W(0.34)
      .noise(rand, { amp: 0.8, tau: 0.002, kind: 'hp', f: 2500 })
      .noise(rand, { amp: 0.5, tau: 0.006, kind: 'bp', f: 3400 * j(), q: 1.5 })
      .sweep(210 * j(), 120, 0.02, 0.55, 0.028)
      .tone(640 * j(), 0.35, 0.02)
      .tone(1870 * j(), 0.34, 0.06)
      .tone(3130 * j(), 0.2, 0.042)
      .tone(4730 * j(), 0.1, 0.022)
      .done(0.9),
  );

  // --- drop target: the clunk of a plastic blade falling onto the stop, with a rattle ---
  const drop = many(2, (_, j) => {
    const w = W(0.3)
      .noise(rand, { amp: 0.8, tau: 0.008, kind: 'lp', f: 3600 })
      .sweep(180 * j(), 72, 0.025, 1.1, 0.05)
      .tone(390 * j(), 0.55, 0.035)
      .tone(735 * j(), 0.35, 0.024)
      .tone(1540 * j(), 0.18, 0.016);
    for (const [at, a] of [
      [0.031, 0.45],
      [0.052, 0.22],
    ])
      w.noise(rand, { at, amp: a, tau: 0.005, kind: 'bp', f: 1200 * j(), q: 1 }).tone(330 * j(), a * 0.6, 0.014, at);
    return w.drive(1.6).done(0.95);
  });

  // --- ball against rail, ball against rubber, ball against ball ---
  const wall = many(4, (k, j) =>
    W(0.07)
      .noise(rand, { amp: 0.8, tau: 0.0026, kind: 'bp', f: (2500 + k * 420) * j(), q: 1.8 })
      .tone((1750 + k * 230) * j(), 0.25, 0.009)
      .tone(5200 * j(), 0.08, 0.005)
      .sweep(190, 110, 0.01, 0.2, 0.01)
      .done(0.85, 0.006),
  );
  const rubber = many(3, (_, j) =>
    W(0.13)
      .sweep(230 * j(), 115, 0.015, 1, 0.022)
      .noise(rand, { amp: 0.5, tau: 0.006, kind: 'lp', f: 1100 })
      .tone(520 * j(), 0.18, 0.012)
      .done(0.85),
  );
  const ballHit = many(3, (_, j) =>
    W(0.09)
      .noise(rand, { amp: 0.8, tau: 0.0009, kind: 'hp', f: 5000 })
      .tone(2350 * j(), 0.3, 0.009)
      .tone(4180 * j(), 0.55, 0.013)
      .tone(6870 * j(), 0.3, 0.008)
      .done(0.85, 0.005),
  );

  // --- spinner: one tick per half turn of the vane ---
  const spin = many(3, (_, j) => {
    const w = W(0.06);
    for (const [at, a] of [
      [0, 1],
      [0.019, 0.55],
    ])
      w.noise(rand, { at, amp: a * 0.8, tau: 0.0014, kind: 'hp', f: 3800 })
        .tone(3350 * j(), a * 0.45, 0.0055, at)
        .tone(5600 * j(), a * 0.2, 0.0035, at)
        .tone(940 * j(), a * 0.25, 0.004, at);
    return w.done(0.85, 0.005);
  });

  // --- plunger: spring let go, rod hits the ball, spring keeps singing ---
  const plunge = B(
    W(0.85)
      .noise(rand, { amp: 0.8, tau: 0.01, kind: 'lp', f: 3000 })
      .sweep(150, 52, 0.03, 1.1, 0.075)
      .tone(470, 0.35, 0.04)
      .gen((t) => {
        const wob = Math.sin(2 * Math.PI * 31 * t) * Math.exp(-t / 0.18);
        return (
          (Math.sin(2 * Math.PI * 196 * t + wob * 3.2) * 0.32 +
            Math.sin(2 * Math.PI * 587 * t + wob * 5) * 0.16 +
            Math.sin(2 * Math.PI * 1123 * t + wob * 7) * 0.09) *
          Math.exp(-t / 0.17) *
          Math.min(1, t / 0.006)
        );
      })
      .noise(rand, { at: 0.04, amp: 0.45, attack: 0.09, tau: 0.16, kind: 'bp', f: (t) => 500 + t * 4200, q: 1.3 })
      .done(0.92, 0.04),
  );

  // --- saucer eject: the big solenoid bang ---
  const eject = B(
    W(0.6)
      .noise(rand, { amp: 1, tau: 0.0025, kind: 'hp', f: 1800 })
      .sweep(260, 46, 0.03, 1.4, 0.11)
      .noise(rand, { amp: 0.9, tau: 0.04, kind: 'bp', f: 1500, q: 0.6 })
      .noise(rand, { amp: 0.35, tau: 0.03, kind: 'hp', f: 5500 })
      .tone(340, 0.45, 0.05)
      .tone(885, 0.25, 0.04)
      .tone(2650, 0.12, 0.09, 0.006)
      .drive(2.6)
      .done(0.97, 0.03),
  );

  // --- saucer: swallowed whole, water closing over ---
  const gulp = (() => {
    const w = W(1.15);
    w.sweep(150, 55, 0.03, 0.9, 0.09); // the ball landing in the hole
    w.noise(rand, { amp: 0.5, tau: 0.006, kind: 'lp', f: 2500 });
    let ph = 0;
    w.gen((t) => {
      const f = 62 + 430 * Math.exp(-t / 0.13) + 34 * Math.sin(2 * Math.PI * 13 * t);
      ph += (2 * Math.PI * f) / sr;
      return (Math.sin(ph) + 0.35 * Math.sin(2 * ph)) * Math.min(1, t / 0.015) * Math.exp(-t / 0.24) * 0.85;
    });
    w.noise(rand, { at: 0.02, amp: 0.8, attack: 0.08, tau: 0.17, kind: 'lp', f: (t) => 180 + 1500 * Math.exp(-t / 0.16), q: 2.5 });
    for (const [at, f, a] of [
      [0.2, 260, 0.42],
      [0.29, 340, 0.36],
      [0.37, 300, 0.3],
      [0.5, 470, 0.24],
      [0.63, 420, 0.16],
      [0.78, 580, 0.11],
    ])
      w.sweep(f, f * 2.6, 0.045, a, 0.035, at, 0.006);
    return B(w.done(0.93, 0.08));
  })();

  // --- kickback: charging zap into a bang ---
  const kickback = (() => {
    const w = W(0.7);
    let ph = 0;
    w.gen(
      (t) => {
        ph += (2 * Math.PI * (130 + 1500 * Math.pow(t / 0.11, 2))) / sr;
        let s = 0;
        for (let h = 1; h <= 6; h++) s += Math.sin(ph * h) / h;
        return s * 0.34 * Math.min(1, t / 0.004);
      },
      0,
      0.11,
    );
    w.noise(rand, { at: 0.1, amp: 0.9, tau: 0.02, kind: 'bp', f: 2000, q: 0.6 })
      .sweep(280, 50, 0.028, 1.3, 0.11, 0.1)
      .tone(1320, 0.2, 0.12, 0.1)
      .tone(1985, 0.13, 0.09, 0.1);
    return B(w.drive(2).done(0.95, 0.03));
  })();

  // --- drain: the ball goes under ---
  const drain = (() => {
    const w = W(1.2);
    let ph = 0;
    w.gen((t) => {
      const f = 44 + 270 * Math.exp(-t / 0.27);
      ph += (2 * Math.PI * f * (1 + 0.018 * Math.sin(2 * Math.PI * 8 * t))) / sr;
      return (Math.sin(ph) + 0.4 * Math.sin(2 * ph) + 0.18 * Math.sin(3 * ph)) * Math.min(1, t / 0.02) * Math.exp(-t / 0.42) * 0.7;
    });
    w.noise(rand, { amp: 0.55, attack: 0.03, tau: 0.24, kind: 'lp', f: (t) => 120 + 1900 * Math.exp(-t / 0.2), q: 1.4 });
    return B(w.done(0.9, 0.12));
  })();

  const clunk = (w: Wave, at: number, amp: number, pitch: number) =>
    w
      .sweep(170 * pitch, 66 * pitch, 0.02, amp, 0.04, at)
      .noise(rand, { at, amp: amp * 0.7, tau: 0.006, kind: 'lp', f: 3400 })
      .tone(420 * pitch, amp * 0.4, 0.025, at)
      .tone(1350 * pitch, amp * 0.15, 0.014, at);
  const trough = B(clunk(clunk(W(0.4), 0, 0.8, 0.9), 0.14, 0.5, 1.15).done(0.8));
  const reset = B(clunk(clunk(clunk(W(0.3), 0, 0.9, 1.25), 0.028, 0.8, 1.45), 0.056, 0.7, 1.65).done(0.9));
  const search = B(clunk(clunk(W(0.45), 0, 1, 0.85), 0.19, 0.9, 1).done(0.9));
  const knocker = B(
    W(0.3)
      .noise(rand, { amp: 1, tau: 0.004, kind: 'lp', f: 5200 })
      .tone(188, 0.9, 0.05)
      .tone(412, 0.8, 0.038)
      .tone(968, 0.5, 0.024)
      .tone(2140, 0.2, 0.012)
      .drive(3)
      .done(0.98),
  );
  const nudge = (() => {
    const w = W(0.45).sweep(95, 42, 0.05, 1.2, 0.09).noise(rand, { amp: 0.5, tau: 0.03, kind: 'lp', f: 600 });
    for (let i = 0; i < 6; i++) {
      const at = 0.03 + rand() * 0.2;
      w.noise(rand, { at, amp: 0.3 * Math.exp(-at / 0.12), tau: 0.004, kind: 'bp', f: 1200 + rand() * 2600, q: 3 });
    }
    return B(w.done(0.9));
  })();
  const tilt = (() => {
    const w = W(1.25);
    w.gen((t) => {
      const on = t < 0.34 ? 1 : t < 0.42 ? 0 : t < 1.1 ? 1 : 0;
      const sq = (f: number) => (Math.sin(2 * Math.PI * f * t) >= 0 ? 1 : -1);
      return (sq(92.5) + sq(98) + 0.5 * sq(185.7)) * 0.3 * on * Math.min(1, t / 0.01);
    });
    return B(w.filter('lp', 2100, 1.2).drive(1.5).done(0.85, 0.05));
  })();

  // --- whooshes ---
  const whooshUp = B(
    W(0.75)
      .noise(rand, { amp: 0.9, attack: 0.2, tau: 0.13, kind: 'bp', f: (t) => 320 * Math.pow(12, clamp(t / 0.5, 0, 1)), q: 2.2 })
      .noise(rand, { amp: 0.25, attack: 0.26, tau: 0.1, kind: 'hp', f: 4500 })
      .gen((t) => Math.sin(2 * Math.PI * (210 * t + 520 * t * t)) * 0.12 * Math.sin(Math.PI * clamp(t / 0.6, 0, 1)))
      .done(0.85, 0.08),
  );
  const whooshDown = B(
    W(0.6)
      .noise(rand, { amp: 0.9, attack: 0.05, tau: 0.14, kind: 'bp', f: (t) => 2200 * Math.pow(0.12, clamp(t / 0.45, 0, 1)), q: 2.2 })
      .gen((t) => Math.sin(2 * Math.PI * (520 * t - 320 * t * t)) * 0.17 * Math.sin(Math.PI * clamp(t / 0.5, 0, 1)))
      .done(0.8, 0.08),
  );
  const swish = B(
    W(0.35)
      .noise(rand, { amp: 0.8, attack: 0.09, tau: 0.055, kind: 'bp', f: (t) => 900 + t * 7000, q: 1.6 })
      .done(0.7, 0.04),
  );

  // --- accents ---
  const sparkle = (() => {
    const w = W(1.1);
    const hz = [2349, 2794, 3520, 4186, 4699, 5588, 7040];
    for (let i = 0; i < 26; i++) {
      const at = Math.pow(rand(), 1.2) * 0.7;
      w.tone(hz[Math.floor(rand() * hz.length)], 0.35 * (1 - at), 0.05 + rand() * 0.05, at, 0.002);
    }
    return B(w.done(0.7, 0.1));
  })();
  const riser = (() => {
    const len = 1.5;
    const w = W(len);
    const n = W(len).noise(rand, { amp: 1, attack: 0.001, hold: len, tau: 0.01 });
    n.filter('bp', (t) => 250 * Math.pow(28, t / len), 2.5);
    let ph = 0;
    w.gen((t) => {
      const p = t / len;
      ph += (2 * Math.PI * 110 * Math.pow(8, p * p)) / sr;
      const trem = 0.75 + 0.25 * Math.sin(2 * Math.PI * (4 + 22 * p) * t);
      let s = 0;
      for (let h = 1; h <= 5; h++) s += Math.sin(ph * h) / h;
      return (n.d[Math.floor(t * sr)] * 0.9 + s * 0.16) * p * p * trem;
    });
    return B(w.done(0.8, 0.012));
  })();
  const impact = B(
    W(1.8)
      .sweep(120, 33, 0.09, 1.2, 0.45)
      .noise(rand, { amp: 0.9, tau: 0.22, kind: 'lp', f: (t) => 200 + 5000 * Math.exp(-t / 0.08) })
      .noise(rand, { amp: 0.25, tau: 0.3, kind: 'hp', f: 5000 })
      .drive(1.8)
      .done(0.95, 0.2),
  );
  const thunder = (() => {
    const w = W(2.2);
    for (const [at, a] of [
      [0, 0.8],
      [0.23, 1],
      [0.61, 0.55],
      [1.05, 0.35],
    ])
      w.noise(rand, { at, amp: a, attack: 0.02, tau: 0.2, kind: 'lp', f: (t) => 90 + 700 * Math.exp(-t / 0.12) });
    w.noise(rand, { amp: 0.25, tau: 0.02, kind: 'bp', f: 2600, q: 0.7 });
    return B(w.done(0.85, 0.3));
  })();
  const growl = (() => {
    const w = W(1.5);
    let ph = 0;
    w.gen((t) => {
      const f = 52 + 30 * Math.sin(Math.PI * clamp(t / 1.3, 0, 1)) + 4 * Math.sin(2 * Math.PI * 7 * t);
      ph += (2 * Math.PI * f) / sr;
      let s = 0;
      for (let h = 1; h <= 14; h++) s += Math.sin(ph * h + h * 0.4 * Math.sin(2 * Math.PI * 23 * t)) / h;
      return s * Math.sin(Math.PI * clamp(t / 1.45, 0, 1));
    });
    return B(w.filter('lp', (t) => 180 + 800 * Math.sin(Math.PI * clamp(t / 1.3, 0, 1)), 3.5).done(0.85, 0.1));
  })();
  const bell = (() => {
    const w = W(1.3);
    const partials = [
      [1, 1, 0.42],
      [1.0035, 0.35, 0.5],
      [2.0, 0.34, 0.22],
      [2.997, 0.2, 0.14],
      [4.21, 0.13, 0.08],
      [5.43, 0.08, 0.05],
    ];
    for (const [r, a, tau] of partials) w.tone(BELL_HZ * r, a, tau, 0, 0.0015);
    w.noise(rand, { amp: 0.35, tau: 0.0012, kind: 'hp', f: 5000 });
    return B(w.done(0.8, 0.15));
  })();
  const sonar = B(W(1.4).tone(1174.66, 1, 0.22, 0, 0.008).tone(2349.3, 0.12, 0.1, 0, 0.008).done(0.7, 0.1));
  const bubble = many(5, (k) => W(0.14).sweep(280 + k * 95, 900 + k * 260, 0.05, 1, 0.028, 0, 0.008).done(0.6));

  // --- drum kit ---
  const kick = B(
    W(0.5)
      .sweep(185, 47, 0.026, 1, 0.14, 0, 0.0008)
      .noise(rand, { amp: 0.3, tau: 0.0022, kind: 'hp', f: 2500 })
      .drive(1.7)
      .done(0.95, 0.04),
  );
  const snareBody = () =>
    W(0.45)
      .sweep(260, 182, 0.012, 0.6, 0.05)
      .tone(331, 0.25, 0.035)
      .noise(rand, { amp: 0.7, tau: 0.075, kind: 'bp', f: 2100, q: 0.6 })
      .noise(rand, { amp: 0.4, tau: 0.06, kind: 'hp', f: 6000 });
  const snare = B(snareBody().drive(1.4).done(0.9, 0.04));
  const gated = B(
    snareBody()
      .noise(rand, { amp: 0.5, attack: 0.004, hold: 0.2, tau: 0.018, kind: 'bp', f: 2600, q: 0.45 })
      .drive(1.6)
      .done(0.9, 0.02),
  );
  const clap = (() => {
    const w = W(0.45);
    for (const at of [0, 0.011, 0.022]) w.noise(rand, { at, amp: 0.9, tau: 0.005, kind: 'bp', f: 1350, q: 1.1 });
    w.noise(rand, { at: 0.031, amp: 0.75, tau: 0.075, kind: 'bp', f: 1500, q: 0.8 });
    return B(w.done(0.85, 0.05));
  })();
  const metal = (w: Wave, tau: number) => {
    const fs = [205.3, 304.4, 369.6, 522.7, 540, 800];
    const m = new Wave(sr, w.d.length / sr).gen((t) => {
      let s = 0;
      for (const f of fs) s += Math.sin(2 * Math.PI * f * 1.83 * t) >= 0 ? 1 : -1;
      return (s / 6) * Math.exp(-t / tau);
    });
    return w.mix(m.filter('hp', 7200, 0.9).filter('hp', 7200, 0.7), 1.4);
  };
  const hat = many(3, (_, j) =>
    metal(W(0.11), 0.019 * j()).noise(rand, { amp: 0.55, tau: 0.016 * j(), kind: 'hp', f: 8500 }).done(0.8, 0.01),
  );
  const openHat = B(metal(W(0.42), 0.12).noise(rand, { amp: 0.45, tau: 0.11, kind: 'hp', f: 8000 }).done(0.75, 0.08));
  const shaker = B(W(0.14).noise(rand, { amp: 1, attack: 0.014, tau: 0.022, kind: 'bp', f: 6200, q: 1.6 }).done(0.7));
  const rim = B(
    W(0.09).tone(1720, 0.6, 0.011).tone(540, 0.4, 0.008).noise(rand, { amp: 0.5, tau: 0.003, kind: 'bp', f: 3100, q: 1 }).done(0.8, 0.005),
  );
  const tom = B(
    W(0.45).sweep(215, 108, 0.05, 1, 0.12).noise(rand, { amp: 0.3, tau: 0.012, kind: 'lp', f: 2200 }).done(0.9, 0.04),
  );
  const crash = B(
    metal(W(1.9), 0.55)
      .noise(rand, { amp: 0.7, tau: 0.45, kind: 'hp', f: 4200 })
      .noise(rand, { amp: 0.4, tau: 0.08, kind: 'bp', f: 3000, q: 0.5 })
      .done(0.75, 0.3),
  );

  return {
    flipUp,
    flipDown,
    flipperHit,
    bumper,
    sling,
    target,
    drop,
    wall,
    rubber,
    spin,
    ballHit,
    plunge,
    eject,
    gulp,
    kickback,
    drain,
    trough,
    reset,
    search,
    nudge,
    tilt,
    knocker,
    whooshUp,
    whooshDown,
    swish,
    sparkle,
    riser,
    impact,
    thunder,
    growl,
    bell,
    sonar,
    bubble,
    kick,
    snare,
    gated,
    clap,
    hat,
    openHat,
    shaker,
    rim,
    tom,
    crash,
    roll: rollLoop(ctx, rand),
  };
}

/** seamless loop of a steel ball rumbling over lacquered wood */
function rollLoop(ctx: BaseAudioContext, rand: Rand): AudioBuffer {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * 2.4);
  const tail = Math.floor(sr * 0.2);
  const raw = new Float32Array(len + tail);
  let brown = 0;
  let grain = 0;
  for (let i = 0; i < raw.length; i++) {
    const white = rand() * 2 - 1;
    brown = brown * 0.985 + white * 0.12;
    if (rand() < 110 / sr) grain = 0.5 + rand();
    grain *= 0.992;
    // a slow periodic flutter, like a ball turning over its own scratches
    const flutter = 1 + 0.22 * Math.sin((2 * Math.PI * 17 * i) / sr) + 0.1 * Math.sin((2 * Math.PI * 29 * i) / sr);
    raw[i] = (brown * 0.8 + white * grain * 0.3 + white * 0.04) * flutter;
  }
  const out = ctx.createBuffer(1, len, sr);
  const d = out.getChannelData(0);
  d.set(raw.subarray(0, len));
  for (let i = 0; i < tail; i++) {
    const x = i / tail;
    d[i] = raw[i] * Math.sqrt(x) + raw[len + i] * Math.sqrt(1 - x);
  }
  let m = 0;
  for (let i = 0; i < len; i++) m = Math.max(m, Math.abs(d[i]));
  for (let i = 0; i < len; i++) d[i] *= 0.9 / m;
  return out;
}
