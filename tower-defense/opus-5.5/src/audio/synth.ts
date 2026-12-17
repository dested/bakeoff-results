/**
 * Offline sample synthesis: every sound in the game is computed here, as raw Float32 samples.
 *
 * `makeSynth` is deliberately ONE self-contained function with no outside references: its source text is
 * shipped to a Blob worker (see bank.ts) so rendering never touches the main thread. Keep it that way:
 * no imports, no module-level helpers.
 */
export interface Synth {
  /** Render one sample by id, e.g. `kal/62`, `pepper/3`, `ir`. Returns 1 or 2 channels, or null if unknown. */
  render(id: string): Float32Array<ArrayBuffer>[] | null;
}

export function makeSynth(sr: number): Synth {
  type Buf = Float32Array<ArrayBuffer>;
  type Mode = [f: number, a: number, t60: number];
  type Fn = (t: number) => number;
  type FType = 'lp' | 'hp' | 'bp';
  type Filt = [type: FType, f: number | Fn, q: number];
  const { PI, exp, sin, cos, tan, pow, abs, min, max, round, floor, sqrt, tanh } = Math;
  const TAU = PI * 2;

  // ---------- helpers ----------
  let seed = 1;
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const rr = (a: number, b: number) => a + (b - a) * rnd();
  const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h | 0; };
  const mk = (d: number): Buf => new Float32Array(Math.ceil(d * sr));
  const hz = (m: number) => 440 * pow(2, (m - 69) / 12);
  /** percussive envelope: attack a, exponential decay to -60 dB at d */
  const perc = (a: number, d: number): Fn => t => (t < 0 ? 0 : (1 - exp(-t / a)) * exp(-6.9 * t / d));
  /** raised-cosine swell 0..1..0 across d, peak at p (0..1) */
  const swell = (d: number, p = 0.5): Fn => t => {
    const u = t / d; if (u <= 0 || u >= 1) return 0;
    return u < p ? 0.5 - 0.5 * cos(PI * u / p) : 0.5 + 0.5 * cos(PI * (u - p) / (1 - p));
  };
  const line = (a: number, b: number, d: number): Fn => t => a * pow(b / a, min(1, max(0, t / d)));

  /** state-variable filter in place, frequency may move */
  function filt(x: Buf, type: FType, f: number | Fn, q: number) {
    let s1 = 0, s2 = 0, g = 0, a1 = 0, a2 = 0, a3 = 0; const k = 1 / q;
    const fixed = typeof f === 'number';
    const set = (hzv: number) => { g = tan(PI * min(0.45, max(10, hzv) / sr)); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; };
    if (fixed) set(f as number);
    for (let i = 0; i < x.length; i++) {
      if (!fixed && (i & 15) === 0) set((f as Fn)(i / sr));
      const v3 = x[i] - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3;
      s1 = 2 * v1 - s1; s2 = 2 * v2 - s2;
      x[i] = type === 'lp' ? v2 : type === 'bp' ? v1 * k : x[i] - k * v1 - v2;
    }
    return x;
  }
  /** bank of decaying sinusoids: the heart of everything struck or plucked */
  function modal(o: Buf, t0: number, ms: Mode[], g = 1, att = 0.0005) {
    const s0 = round(t0 * sr);
    for (const [f, a, d] of ms) {
      if (f > sr * 0.4 || f < 10 || a === 0) continue;
      const w = TAU * f / sr, r = exp(-6.908 / (d * sr)), c = 2 * r * cos(w), r2 = r * r;
      let y2 = 0, y1 = a * g * r * sin(w), e = 1; const er = exp(-1 / (att * sr));
      const n = min(o.length - s0, floor(d * 1.15 * sr));
      for (let i = 1; i < n; i++) { e = e > 1e-7 ? e * er : 0; if (s0 + i >= 0) o[s0 + i] += y1 * (1 - e); const y = c * y1 - r2 * y2; y2 = y1; y1 = y; }
    }
  }
  /** envelopes and pitch curves are evaluated every 8 samples and interpolated: closures are the expensive part */
  const CR = 8;
  function noise(o: Buf, t0: number, dur: number, env: Fn, fs: Filt[], g = 1) {
    const n = mk(dur); for (let i = 0; i < n.length; i++) n[i] = rnd() * 2 - 1;
    for (const [t, f, q] of fs) filt(n, t, f, q);
    const s0 = round(t0 * sr), m = min(n.length, o.length - s0); let e0 = env(0), e1 = 0, de = 0;
    for (let i = 0; i < m; i++) { if (i % CR === 0) { e0 = i ? e1 : e0; e1 = env((i + CR) / sr); de = (e1 - e0) / CR; } o[s0 + i] += n[i] * e0 * g; e0 += de; }
  }
  const TN = 2048, tables = new Map<string, Float32Array>();
  /** one cycle of a harmonic recipe */
  function table(hs: number[]) {
    const k = hs.join(); let w = tables.get(k);
    if (!w) { w = new Float32Array(TN + 1); for (let h = 0; h < hs.length; h++) if (hs[h]) for (let i = 0; i <= TN; i++) w[i] += hs[h] * sin(TAU * (h + 1) * i / TN); tables.set(k, w); }
    return w;
  }
  /** oscillator with moving pitch; hs = harmonic amplitudes */
  function tone(o: Buf, t0: number, dur: number, f: Fn, env: Fn, hs: number[] = [1], g = 1) {
    const s0 = round(t0 * sr), m = min(round(dur * sr), o.length - s0), w = table(hs); let ph = 0, e1 = env(0), e0 = e1, de = 0, f1 = f(0), f0 = f1, df = 0; const k = TN / sr;
    for (let i = 0; i < m; i++) {
      if (i % CR === 0) { const t = (i + CR) / sr; e0 = e1; e1 = env(t); de = (e1 - e0) / CR; f0 = f1; f1 = f(t); df = (f1 - f0) / CR; }
      const j = ph | 0, x = ph - j; o[s0 + i] += (w[j] + (w[j + 1] - w[j]) * x) * e0 * g;
      ph += f0 * k; if (ph >= TN) ph -= TN; e0 += de; f0 += df;
    }
  }
  /** one bubble (Minnaert): a short ring whose pitch rises as it nears the surface */
  const bubble = (o: Buf, t0: number, f: number, a: number, d: number, rise = 0.6) =>
    tone(o, t0, d, t => f * (1 + rise * (t / d)), perc(min(0.004, 0.9 / f), d), [1, 0.08], a);
  const fizz = (o: Buf, t0: number, dur: number, n: number, f1: number, f2: number, g: number, dens: Fn = t => 1 - t) => {
    for (let i = 0; i < n; i++) { let u = rnd(); for (let k = 0; k < 4 && rnd() > dens(u); k++) u = rnd(); const f = f1 * pow(f2 / f1, rnd()); bubble(o, t0 + u * dur, f, g * rr(0.2, 1), rr(6, 14) / f + 0.004, rr(0.1, 0.8)); }
  };

  // ---------- materials ----------
  const strike = (ratios: number[], rolloff: number) => (o: Buf, t0: number, f: number, g: number, d: number, soft = 0.0006) =>
    modal(o, t0, ratios.map((r, i): Mode => [f * r * rr(0.985, 1.015), pow(rolloff, i) * rr(0.75, 1.2) * (rnd() < 0.5 ? -1 : 1), d / pow(r, 0.75)]), g, soft);
  const wood = strike([1, 1.58, 2.57, 3.9, 5.3], 0.52);
  const glass = strike([1, 2.32, 4.25, 6.63], 0.42);
  const clay = strike([1, 1.47, 2.09, 2.91, 3.8, 5.1], 0.62);
  const metal = strike([1, 2.76, 5.4, 6.2], 0.5);
  const click = (o: Buf, t0: number, f: number, g: number, d = 0.012) => noise(o, t0, d * 1.2, perc(0.0004, d), [['bp', f, 0.9], ['lp', f * 2.2, 0.7]], g);
  /** scatter of tiny resonant contacts: grind, crunch, crackle, shaker */
  function grains(o: Buf, t0: number, dur: number, n: number, f1: number, f2: number, g: number, dens: Fn = () => 1, ring = 5, hit: FType = 'bp') {
    for (let i = 0; i < n; i++) {
      let u = rnd(); for (let k = 0; k < 5 && rnd() > dens(u); k++) u = rnd();
      const f = f1 * pow(f2 / f1, rnd()), a = g * pow(rnd(), 1.6), t = t0 + u * dur;
      if (hit === 'bp' && rnd() < 0.6) noise(o, t, ring * 4 / f + 0.002, perc(0.0003, ring * 3 / f + 0.0015), [['bp', f, 2.2]], a * 2.2);
      else modal(o, t, [[f, 1, ring * 3 / f], [f * 1.83, 0.5, ring * 2 / f]], a, 0.0002);
    }
  }
  /** kalimba tine: clamped-bar partials + thumb + box. Also used for musical ui sounds. */
  function tine(o: Buf, t0: number, m: number, g: number, bright = 1) {
    const f = hz(m), d = min(2.6, 1.9 * pow(440 / f, 0.55));
    modal(o, t0, [
      [f, 1, d], [f * 1.0016, 0.32, d * 0.8], [f * 2.003, 0.13 * bright, d * 0.45], [f * 3.01, 0.07 * bright, d * 0.3],
      [f * 5.43, 0.26 * bright, 0.24], [f * 6.33, 0.1 * bright, 0.13], [f * 11.4, 0.06 * bright, 0.05],
      [196, 0.16, 0.11], [331, 0.1, 0.08], [612, 0.05, 0.05],
    ], g, 0.0011);
    noise(o, t0, 0.03, perc(0.0012, 0.018), [['bp', 1800, 0.7], ['lp', 4200, 0.7]], g * 0.26 * bright);
  }

  // ---------- finishing ----------
  /** perceptual-ish level: max 50 ms RMS after a crude K weighting */
  function level(x: Buf) {
    const y = filt(x.slice() as Buf, 'hp', 70, 0.6), hi = filt(x.slice() as Buf, 'hp', 1600, 0.7);
    const w = round(0.05 * sr); let acc = 0, best = 0;
    const sq = new Float32Array(x.length);
    for (let i = 0; i < x.length; i++) { const v = y[i] + 0.58 * hi[i]; sq[i] = v * v; acc += sq[i]; if (i >= w) acc -= sq[i - w]; if (acc > best) best = acc; }
    return sqrt(best / w);
  }
  let presence = 0, lowCut = 0.6; // sub energy eats headroom and is lost on small speakers: shelve it, set per kind in render()
  function fin(o: Buf, target = 0.16, fadeOut = 0.02, fadeIn = 0.0004, peak = 0.95): Buf {
    filt(o, 'hp', 28, 0.7); if (lowCut) { const l = filt(o.slice() as Buf, 'lp', 130, 0.55); for (let i = 0; i < o.length; i++) o[i] -= l[i] * lowCut; }
    if (presence) { // close-mike the dull ones: the less there is above 1.4 kHz, the more it is lifted
      const h = filt(o.slice() as Buf, 'hp', 1400, 0.6); let eh = 0, e = 1e-12; for (let i = 0; i < o.length; i++) { eh += h[i] * h[i]; e += o[i] * o[i]; }
      const k = presence * max(0, 1 - eh / e / 0.16); for (let i = 0; i < o.length; i++) o[i] += h[i] * k;
    }
    const a = max(1, round(fadeIn * sr)), b = round(fadeOut * sr), n = o.length;
    for (let i = 0; i < a; i++) o[i] *= i / a;
    for (let i = 0; i < b && i < n; i++) o[n - 1 - i] *= i / b;
    let pk = 0; for (let i = 0; i < n; i++) { if (!(abs(o[i]) < 1e6)) o[i] = 0; pk = max(pk, abs(o[i])); }
    const g = min(target / (level(o) + 1e-9), peak / (pk + 1e-9));
    for (let i = 0; i < n; i++) o[i] *= g;
    return o;
  }
  const drive = (o: Buf, k: number) => { for (let i = 0; i < o.length; i++) o[i] = tanh(o[i] * k) / k; return o; };
  /** make a seamless loop of length d out of a buffer of length d + x */
  function loop(o: Buf, d: number, noisy = true): Buf {
    const n = round(d * sr), x = o.length - n, out = o.slice(0, n) as Buf;
    for (let i = 0; i < x; i++) { const u = i / x; out[i] = noisy ? o[i] * sin(u * PI / 2) + o[n + i] * cos(u * PI / 2) : o[i] * u + o[n + i] * (1 - u); }
    return out;
  }
  function scaleTo(o: Buf, target: number) { const g = target / (level(o) + 1e-9); for (let i = 0; i < o.length; i++) o[i] *= g; return o; }

  // ---------- one-shots ----------
  const D = 62; // everything pitched sits in D minor
  const R: Record<string, (v: number) => Buf> = {
    // ui
    hover: () => { const o = mk(0.05); wood(o, 0, rr(1150, 1250), 0.6, 0.03, 0.001); return fin(o, 0.12); },
    select: () => { const o = mk(0.22); wood(o, 0, 640, 1, 0.07, 0.0008); tine(o, 0.004, D + 12, 0.35, 0.5); click(o, 0, 1300, 0.4); return fin(o, 0.14, 0.12); },
    build: () => {
      const o = mk(0.5); modal(o, 0, [[92, 1.2, 0.16], [148, 0.9, 0.14], [233, 0.5, 0.09]], 1, 0.0015);
      wood(o, 0.001, 410, 0.7, 0.09); clay(o, 0.004, 980, 0.28, 0.12); click(o, 0, 900, 0.9, 0.02);
      clay(o, 0.085, 1060, 0.13, 0.08); wood(o, 0.083, 520, 0.16, 0.05); clay(o, 0.135, 1015, 0.06, 0.06); return fin(o, 0.2, 0.1);
    },
    upgrade: () => {
      const o = mk(1.2); wood(o, 0, 300, 0.7, 0.09); click(o, 0, 1000, 0.5);
      [D, D + 7, D + 12, D + 19].forEach((m, i) => tine(o, 0.03 + i * 0.075, m, 0.5 + i * 0.07, 0.8));
      glass(o, 0.33, hz(D + 24), 0.16, 0.7); noise(o, 0.05, 0.5, swell(0.5, 0.6), [['bp', line(700, 2600, 0.5), 1.2]], 0.05); return fin(o, 0.17, 0.4);
    },
    sell: () => {
      const o = mk(0.75); let t = 0; for (let i = 0; i < 5; i++) { const f = rr(1500, 2300); metal(o, t, f, 0.5 * pow(0.8, i), 0.16); glass(o, t + 0.002, rr(880, 930), 0.5 * pow(0.85, i), 0.28); t += rr(0.045, 0.085); }
      wood(o, 0, 360, 0.5, 0.07); filt(o, 'lp', 5200, 0.6); return fin(o, 0.15, 0.25);
    },
    undo: () => { const o = mk(0.34); noise(o, 0, 0.2, swell(0.2, 0.85), [['bp', line(1500, 500, 0.2), 1.1]], 0.35); wood(o, 0.17, 430, 0.8, 0.08); tine(o, 0.172, D - 5 + 12, 0.35, 0.4); return fin(o, 0.14, 0.1); },
    deny: () => { const o = mk(0.32); for (const [t, f] of [[0, 225], [0.115, 178]]) { wood(o, t, f, 1, 0.085, 0.002); modal(o, t, [[f * 0.52, 0.8, 0.1]], 1, 0.002); click(o, t, 520, 0.5, 0.02); } filt(o, 'lp', 1500, 0.7); return fin(o, 0.18, 0.06); },
    pause: () => { const o = mk(0.7); tine(o, 0, D + 7, 0.8, 0.5); tine(o, 0.11, D, 0.9, 0.5); wood(o, 0.11, 290, 0.4, 0.07); return fin(o, 0.13, 0.3); },
    resume: () => { const o = mk(0.7); tine(o, 0, D, 0.8, 0.6); tine(o, 0.1, D + 7, 0.9, 0.7); wood(o, 0, 340, 0.4, 0.07); return fin(o, 0.13, 0.3); },
    speed: () => { const o = mk(0.24); [0, 0.05, 0.088, 0.116].forEach((t, i) => { wood(o, t, 720 + i * 110, 0.6 + i * 0.1, 0.035); click(o, t, 1700, 0.35, 0.006); }); return fin(o, 0.13, 0.05); },

    // flow
    wave_start: () => {
      const o = mk(2.2); // iron latch, heavy door, hinge
      metal(o, 0, 610, 0.8, 0.16); clay(o, 0.004, 840, 0.9, 0.08); click(o, 0, 1200, 1.8, 0.015); wood(o, 0.07, 260, 1.3, 0.08); click(o, 0.07, 800, 1.4, 0.02);
      modal(o, 0.2, [[55, 1.1, 0.6], [73.4, 1.2, 0.7], [110, 1, 0.5], [164, 0.9, 0.34], [246, 0.75, 0.24], [390, 0.5, 0.15], [610, 0.25, 0.08]], 1, 0.003); noise(o, 0.2, 0.25, perc(0.002, 0.2), [['lp', 900, 0.7]], 1.8);
      // hinge: stick-slip pulses through wooden resonances
      const c = mk(1.1); let t = 0.0; while (t < 1.0) { const u = t; const p = 46 + 60 * sin(u * 3.1) + 18 * sin(u * 11); modal(c, t, [[540, 0.5, 0.03], [910, 0.6, 0.028], [1370, 0.32, 0.02]], (0.4 + 0.6 * sin(PI * u)) * rr(0.6, 1), 0.0005); t += 1 / max(24, p * 1.6) * rr(0.94, 1.06); }
      for (let i = 0; i < c.length; i++) o[round(0.34 * sr) + i] += c[i] * 0.42 * swell(1.1, 0.35)(i / sr);
      tine(o, 0.2, D - 12, 0.5, 0.4); tine(o, 0.21, D - 5, 0.35, 0.4); return fin(o, 0.2, 0.5);
    },
    wave_clear: () => { // F6 arpeggio: the warm relative major, always consonant with the score
      const o = mk(2.6); bubble(o, 0, 420, 0.5, 0.05, 1.2); wood(o, 0, 350, 0.4, 0.06);
      [53, 60, 65, 69, 72, 74, 77, 81].forEach((m, i) => tine(o, 0.04 + i * 0.068 + (i > 5 ? 0.02 * (i - 5) : 0), m, 0.42 + 0.05 * i, 0.75));
      for (const m of [77, 81, 84]) tone(o, 0.35, 2.1, () => hz(m), t => swell(2.1, 0.22)(t) * (1 + 0.15 * sin(t * 9 + m)), [1, 0.08], 0.06);
      glass(o, 0.62, hz(89), 0.12, 0.9); return fin(o, 0.18, 0.8);
    },
    win: () => {
      const o = mk(4.0); bubble(o, 0, 340, 1.2, 0.07, 1.4); noise(o, 0, 0.12, perc(0.001, 0.08), [['bp', 900, 0.8]], 0.8); fizz(o, 0.05, 1.2, 70, 900, 3200, 0.07);
      for (const [t, f] of [[0.3, 1174.7], [0.34, 880], [0.78, 1174.7], [0.8, 1760], [0.84, 880]]) glass(o, t, f * rr(0.997, 1.003), 0.42, 1.4);
      [38, 50, 57, 62, 69, 74, 81, 86].forEach((m, i) => tine(o, 0.95 + i * 0.05, m, 0.6, 0.8)); return fin(o, 0.2, 1.2);
    },
    lose: () => {
      const o = mk(3.6); modal(o, 0, [[49, 2, 1.1], [73, 1.4, 0.8], [104, 1, 0.5], [171, 0.6, 0.3]], 1, 0.002); click(o, 0, 600, 2, 0.03);
      clay(o, 0.002, 420, 0.9, 0.35); clay(o, 0.03, 610, 0.6, 0.25); grains(o, 0.02, 0.9, 60, 500, 2200, 0.5, t => pow(1 - t, 2), 9, 'lp');
      let t = 0.5; for (let i = 0; i < 12; i++) { bubble(o, t, rr(130, 260) * (1 - i * 0.03), 0.9 - i * 0.05, 0.14, 0.7); t += 0.1 + i * 0.016; }
      tone(o, 0.15, 3.2, line(146.8, 103.8, 3), t2 => swell(3.2, 0.2)(t2), [1, 0.5, 0.4, 0.2, 0.15], 0.28); tone(o, 0.15, 3.2, line(155.6, 98, 3), t2 => swell(3.2, 0.25)(t2), [1, 0.4, 0.3, 0.12], 0.22);
      filt(o, 'lp', 3800, 0.6); return fin(o, 0.2, 0.9);
    },
    leak: () => { // gulp, cracked crock, sour semitone
      const o = mk(1.15); modal(o, 0, [[78, 1.6, 0.3], [116, 1, 0.22]], 1, 0.002); clay(o, 0, 510, 1, 0.22); clay(o, 0.012, 735, 0.6, 0.16); click(o, 0, 1100, 1.1, 0.02);
      const g = (f: number, a: number) => tone(o, 0.04, 0.95, t => hz(f) * (t < 0.13 ? 1 : pow(2, -(t - 0.13) * 0.36)), perc(0.012, 1.0), [1, 0.3, 0.42, 0.14, 0.18, 0.05, 0.07], a);
      g(68, 0.4); g(69, 0.36); g(62, 0.3); bubble(o, 0.1, 210, 1, 0.16, -0.45); bubble(o, 0.25, 165, 0.9, 0.18, -0.4); return fin(drive(o, 1.3), 0.24, 0.3);
    },
    boss: () => {
      const o = mk(3.0); for (const [t, g] of [[0, 1], [0.48, 0.8], [0.74, 1.25]]) { modal(o, t, [[46, 1.2, 0.7], [61, 1.4, 0.6], [92, 1.3, 0.4], [139, 1, 0.28], [208, 0.8, 0.2], [330, 0.5, 0.13], [520, 0.25, 0.08]], g, 0.002); noise(o, t, 0.12, perc(0.001, 0.09), [['lp', 700, 0.8]], g * 1.6); clay(o, t, 300, 0.25 * g, 0.1); }
      tone(o, 0.74, 2.1, t => 73.4 * (1 - 0.02 * t) * (1 + 0.004 * sin(t * 31)), swell(2.1, 0.25), [1, 0.7, 0.8, 0.35, 0.45, 0.2, 0.25, 0.1, 0.12], 0.4);
      tone(o, 0.74, 2.1, t => 103.8 * (1 + 0.005 * sin(t * 27)), swell(2.1, 0.35), [1, 0.5, 0.6, 0.2, 0.3, 0.1, 0.1], 0.25);
      grains(o, 1.0, 0.5, 26, 900, 2100, 0.3, t => 1 - t, 6); return fin(drive(o, 1.1), 0.22, 0.6);
    },
    new_enemy: () => { const o = mk(1.1); tine(o, 0, 69, 0.8, 0.6); tine(o, 0.14, 68, 0.7, 0.6); tine(o, 0.28, 69, 0.8, 0.7); tine(o, 0.42, 74, 0.9, 0.8); wood(o, 0.42, 300, 0.5, 0.07); grains(o, 0.5, 0.3, 14, 900, 1900, 0.18, () => 1, 5); return fin(o, 0.15, 0.4); },

    // towers
    pepper: v => { const o = mk(0.1); const f = rr(0.88, 1.14); grains(o, 0, 0.045, 11, 900 * f, 2400 * f, 1.1, t => 1 - t * 0.7, 4); wood(o, 0, 520 * f, 0.2, 0.03); if (v % 2) wood(o, 0.028, 640 * f, 0.13, 0.022); filt(o, 'lp', 3400, 0.6); return fin(o, 0.12, 0.03); },
    pepper_coarse: () => { const o = mk(0.17); const f = rr(0.88, 1.12); grains(o, 0, 0.085, 15, 600 * f, 1900 * f, 1.2, t => 1 - t * 0.6, 5); wood(o, 0, 300 * f, 0.55, 0.06); wood(o, 0.05, 390 * f, 0.3, 0.045); filt(o, 'lp', 3000, 0.6); return fin(o, 0.14, 0.05); },
    pepper_long: () => { const o = mk(0.3); const f = rr(0.92, 1.1); grains(o, 0, 0.07, 10, 700 * f, 2000 * f, 0.8, () => 1, 4); wood(o, 0.06, 360 * f, 0.7, 0.06); noise(o, 0.06, 0.22, perc(0.004, 0.2), [['bp', line(1500, 600, 0.2), 1.3]], 0.35); return fin(o, 0.14, 0.08); },
    brine: () => { const o = mk(0.42); const f = rr(0.85, 1.18); noise(o, 0, 0.2, perc(0.006, 0.17), [['bp', line(1100 * f, 420, 0.16), 0.9]], 0.5); bubble(o, 0.012, 310 * f, 0.9, 0.09, 0.9); bubble(o, 0.07, 520 * f, 0.4, 0.06, 0.8); for (let i = 0; i < 5; i++) bubble(o, rr(0.06, 0.26), rr(600, 1500), rr(0.08, 0.22), 0.035, 0.5); return fin(o, 0.15, 0.1); },
    crystal: () => { const o = mk(0.55); const base = [74, 77, 81, 69][floor(rnd() * 4)]; let t = 0; for (let i = 0; i < 6; i++) { glass(o, t, hz(base + [0, 7, 12, 3, 15, 19][i] * 0.5 + rr(-0.2, 0.2)), 0.3 + 0.06 * i, 0.2 + 0.04 * i, 0.0012); t += 0.05 * pow(0.8, i) + 0.008; } grains(o, 0, 0.2, 10, 1200, 2600, 0.12, t2 => t2, 7, 'lp'); filt(o, 'lp', 4800, 0.6); return fin(o, 0.12, 0.2); },
    crystal_break: () => { const o = mk(0.42); click(o, 0, 1500, 0.9, 0.01); glass(o, 0, rr(820, 1000), 0.6, 0.14); for (let i = 0; i < 12; i++) { const t = 0.2 * pow(rnd(), 1.8); glass(o, t, rr(1100, 2700), rr(0.1, 0.4) * (1 - t * 3), 0.07); } grains(o, 0, 0.12, 12, 700, 2200, 0.5, t => 1 - t, 4); filt(o, 'lp', 4600, 0.6); return fin(o, 0.15, 0.15); },
    honey: () => { const o = mk(0.5); const f = rr(0.88, 1.14); tone(o, 0, 0.3, t => 165 * f * (1 + 1.1 * pow(t / 0.3, 1.6)), swell(0.3, 0.3), [1, 0.35, 0.12], 1); bubble(o, 0.2, 330 * f, 0.7, 0.1, 0.5); noise(o, 0, 0.3, swell(0.3, 0.5), [['bp', line(420, 900, 0.3), 2.5]], 0.9); grains(o, 0.16, 0.2, 7, 500, 1200, 0.3, () => 1, 4); return fin(o, 0.15, 0.12); },
    wax: () => { const o = mk(0.3); const f = rr(0.9, 1.12); bubble(o, 0, 560 * f, 0.7, 0.05, -0.25); modal(o, 0.018, [[235 * f, 0.9, 0.09], [410 * f, 0.3, 0.06]], 1, 0.002); noise(o, 0, 0.1, perc(0.004, 0.08), [['lp', 900, 0.7]], 0.3); return fin(o, 0.13, 0.08); },
    chili_throw: () => { const o = mk(0.42); const f = rr(0.94, 1.07); clay(o, 0, 330 * f, 0.9, 0.12, 0.001); modal(o, 0, [[118 * f, 1.1, 0.14], [187 * f, 0.6, 0.1]], 1, 0.0015); click(o, 0, 800, 0.8, 0.014); noise(o, 0.03, 0.34, swell(0.34, 0.35), [['bp', t => 500 + 900 * sin(PI * min(1, t / 0.34)), 1.4]], 0.35); return fin(o, 0.16, 0.1); },
    chili_land: () => { const o = mk(1.0); const f = rr(0.92, 1.1); modal(o, 0, [[95 * f, 1.1, 0.16], [150 * f, 0.6, 0.1]], 1, 0.002); noise(o, 0, 0.14, perc(0.002, 0.11), [['lp', line(1800, 500, 0.1), 0.8]], 0.9); bubble(o, 0.01, 260 * f, 0.6, 0.08, 0.6); noise(o, 0.02, 0.95, t => perc(0.03, 0.95)(t) * (0.7 + 0.3 * sin(t * 70 + 3 * sin(t * 23))), [['bp', 2100, 0.6], ['lp', 3600, 0.6]], 0.6); grains(o, 0.05, 0.75, 34, 900, 2600, 0.8, t => pow(1 - t, 1.3), 3); return fin(o, 0.17, 0.3); },
    fizz_pop: () => { const o = mk(0.5); const f = rr(0.94, 1.08); tone(o, 0, 0.07, line(270 * f, 620 * f, 0.03), perc(0.0012, 0.065), [1, 0.35, 0.12], 1.3); noise(o, 0, 0.05, perc(0.0006, 0.035), [['bp', 1000, 0.7]], 0.7); modal(o, 0.001, [[178 * f, 0.7, 0.07], [445 * f, 0.4, 0.06]], 1, 0.001); fizz(o, 0.03, 0.38, 46, 1000, 3000, 0.12, t => pow(1 - t, 1.6)); noise(o, 0.02, 0.4, perc(0.01, 0.35), [['bp', 2500, 0.8], ['lp', 3800, 0.6]], 0.06); return fin(o, 0.17, 0.15); },
    fizz_bomb: () => { const o = mk(1.3); modal(o, 0, [[58, 1.7, 0.4], [87, 1.3, 0.3], [131, 0.8, 0.2]], 1, 0.002); tone(o, 0, 0.1, line(190, 480, 0.045), perc(0.0015, 0.1), [1, 0.4, 0.15], 1.3); noise(o, 0, 0.25, perc(0.001, 0.2), [['lp', line(2400, 400, 0.2), 0.8]], 1.1); for (let i = 0; i < 6; i++) glass(o, 0.02 + rnd() * 0.18, rr(700, 1900), rr(0.1, 0.22), 0.16); fizz(o, 0.06, 1.0, 120, 700, 2800, 0.17, t => pow(1 - t, 1.4)); noise(o, 0.04, 1.2, perc(0.03, 1.1), [['bp', 2200, 0.6], ['lp', 3400, 0.6]], 0.12); return fin(drive(o, 1.1), 0.2, 0.35); },
    koji: () => { const o = mk(0.6); const m = [69, 74, 65, 72][floor(rnd() * 4)]; noise(o, 0, 0.3, swell(0.3, 0.22), [['bp', line(500, 1100, 0.3), 1]], 0.4); modal(o, 0.02, [[hz(m - 12), 0.8, 0.3], [hz(m) * 1.99, 0.18, 0.12], [hz(m - 12) * 4, 0.1, 0.06]], 0.8, 0.003); for (let i = 0; i < 5; i++) tone(o, 0.08 + i * 0.05, 0.12, () => hz(m + [0, 7, 12, 15, 19][i]), swell(0.12, 0.2), [1], 0.07); return fin(o, 0.12, 0.2); },

    // pests
    tink: () => { const o = mk(0.09); const f = rr(1350, 1950); clay(o, 0, f, 0.6, 0.04, 0.0005); wood(o, 0, f * 0.42, 0.45, 0.03); filt(o, 'lp', 4200, 0.6); return fin(o, 0.11, 0.03); },
    shell: () => { const o = mk(0.14); const f = rr(0.86, 1.16); clay(o, 0, 820 * f, 0.7, 0.06); grains(o, 0, 0.05, 6, 900, 2000, 0.5, t => 1 - t, 4); filt(o, 'lp', 3800, 0.6); return fin(o, 0.13, 0.05); },
    shell_crack: () => { const o = mk(0.42); const f = rr(0.9, 1.1); clay(o, 0, 610 * f, 0.9, 0.12); click(o, 0, 1100, 1, 0.014); modal(o, 0, [[170 * f, 0.8, 0.1]], 1, 0.001); clay(o, 0.045, 880 * f, 0.5, 0.08); grains(o, 0.01, 0.2, 18, 600, 2200, 0.7, t => pow(1 - t, 1.5), 5); clay(o, 0.16, 1180 * f, 0.18, 0.07); clay(o, 0.22, 1010 * f, 0.1, 0.06); filt(o, 'lp', 4200, 0.6); return fin(o, 0.17, 0.12); },
    die: v => { const o = mk(0.15); const f = rr(0.78, 1.28); bubble(o, 0, 430 * f, 0.9, 0.055, v % 3 === 0 ? -0.35 : 0.7); grains(o, 0, 0.035, 5 + v % 3, 800 * f, 1900 * f, 0.9, t => 1 - t, 3); noise(o, 0.002, 0.07, perc(0.002, 0.055), [['bp', 900 * f, 1.1]], 0.35); if (v % 2) bubble(o, 0.045, 620 * f, 0.35, 0.04, 0.6); filt(o, 'lp', 3400, 0.6); return fin(o, 0.12, 0.05); },
    die_big: () => { const o = mk(0.65); const f = rr(0.9, 1.12); modal(o, 0, [[74 * f, 1.5, 0.26], [112 * f, 1, 0.18]], 1, 0.003); bubble(o, 0.005, 185 * f, 1.1, 0.14, 0.5); noise(o, 0, 0.3, perc(0.006, 0.26), [['bp', line(1200, 320, 0.24), 1]], 0.8); grains(o, 0, 0.14, 14, 450, 1500, 0.8, t => 1 - t, 4); for (let i = 0; i < 6; i++) bubble(o, rr(0.1, 0.42), rr(260, 720), rr(0.15, 0.4), 0.06, 0.6); return fin(o, 0.19, 0.2); },
    split: () => { const o = mk(0.34); const f = rr(0.92, 1.1); noise(o, 0, 0.05, perc(0.002, 0.04), [['bp', 800, 1]], 0.4); bubble(o, 0, 360 * f, 0.9, 0.07, 0.3); bubble(o, 0.085, 300 * f, 0.8, 0.08, -0.35); bubble(o, 0.1, 560 * f, 0.7, 0.08, 0.9); return fin(o, 0.15, 0.1); },
    pickle: () => { // lid pops, gulp down, jar rings a falling D-A
      const o = mk(1.0); const e = rr(0.994, 1.006); tone(o, 0, 0.16, line(760, 190, 0.13), perc(0.003, 0.17), [1, 0.3, 0.1], 1.1); bubble(o, 0.13, 240, 0.9, 0.1, 0.9);
      glass(o, 0.02, hz(86) * e, 0.42, 0.6, 0.001); glass(o, 0.14, hz(81) * e, 0.6, 0.9, 0.001); click(o, 0.14, 1200, 0.35, 0.008); modal(o, 0.14, [[hz(57), 0.5, 0.25]], 1, 0.002); for (let i = 0; i < 5; i++) bubble(o, 0.24 + i * 0.05, 520 + i * 130, 0.2, 0.05, 0.5); return fin(o, 0.19, 0.4);
    },
    caramel: () => { // sugar hisses up, then snaps like toffee over a warm low third
      const o = mk(1.1); const p = 0.17 + rr(-0.01, 0.01); noise(o, 0, p + 0.03, swell(p + 0.03, 0.9), [['bp', line(900, 2400, p), 0.8], ['lp', 3800, 0.6]], 1.5); grains(o, 0.02, p, 16, 900, 2200, 1.0, t => t, 3);
      click(o, p, 1400, 2, 0.014); clay(o, p, 560, 1, 0.13); wood(o, p, 270, 1, 0.1); grains(o, p, 0.16, 22, 700, 2300, 1.0, t => pow(1 - t, 1.6), 5); for (const [m, g] of [[50, 1], [57, 0.8], [65, 0.55], [69, 0.35]]) modal(o, p + 0.005, [[hz(m), g, 0.75], [hz(m) * 2, g * 0.25, 0.3]], 0.6, 0.004);
      noise(o, p + 0.03, 0.6, perc(0.01, 0.5), [['bp', 1900, 0.7]], 0.5); return fin(o, 0.2, 0.4);
    },
    froth: () => { // rising rush of bubbles, whoomp, foam
      const o = mk(1.15); for (let i = 0; i < 26; i++) { const u = i / 26; bubble(o, 0.36 * pow(u, 0.8), 260 * pow(7.5, u) * rr(0.9, 1.1), 0.55 + 0.5 * u, 0.075 - 0.04 * u, 0.5); }
      tone(o, 0, 0.36, line(180, 700, 0.36), swell(0.36, 0.8), [1, 0.25], 0.35); modal(o, 0.34, [[82, 1.4, 0.3], [123, 1, 0.2]], 1, 0.004); noise(o, 0.33, 0.7, perc(0.012, 0.6), [['bp', line(2300, 1100, 0.6), 0.7], ['lp', 3600, 0.6]], 0.5); fizz(o, 0.36, 0.6, 60, 900, 2900, 0.2, t => 1 - t); return fin(o, 0.2, 0.3);
    },
    douse: () => { const o = mk(0.85); bubble(o, 0, 240, 0.8, 0.1, 0.5); noise(o, 0, 0.8, t => perc(0.012, 0.75)(t) * (0.75 + 0.25 * sin(t * 90 + 4 * sin(t * 31))), [['bp', line(2600, 900, 0.7), 0.7], ['lp', 4000, 0.6]], 0.8); fizz(o, 0.03, 0.4, 20, 500, 1700, 0.2); return fin(o, 0.16, 0.3); },
    web: () => { const o = mk(0.42); const f = rr(0.94, 1.08); for (let k = 0; k < 2; k++) tone(o, k * 0.05, 0.34, t => (k ? 262 : 196) * f * (1 + 0.5 * pow(t / 0.34, 0.6)) * (1 + 0.012 * sin(t * 160)), perc(0.002, 0.3), [1, 0.6, 0.45, 0.3, 0.2, 0.12, 0.08], 0.5); noise(o, 0, 0.24, swell(0.24, 0.4), [['bp', line(700, 1700, 0.24), 3]], 0.5); grains(o, 0, 0.2, 8, 900, 1900, 0.3, () => 1, 3); return fin(o, 0.14, 0.12); },
    snuff: () => { const o = mk(0.5); noise(o, 0, 0.2, swell(0.2, 0.25), [['bp', line(1300, 400, 0.18), 0.8]], 1); modal(o, 0.07, [[130, 0.8, 0.1]], 1, 0.003); noise(o, 0.12, 0.36, perc(0.02, 0.32), [['bp', 2300, 1], ['lp', 3600, 0.6]], 0.25); tone(o, 0.06, 0.4, line(440, 293.7, 0.25), swell(0.4, 0.2), [1, 0.1], 0.12); return fin(o, 0.15, 0.15); },
    squeal: v => { const o = mk(0.36); const f = rr(0.9, 1.1), d = rr(0.2, 0.3); const a = 1050 * f, b = 1650 * f; tone(o, 0, d, t => { const u = t / d; return (a + (b - a) * sin(PI * pow(u, v % 2 ? 0.6 : 1.2))) * (1 + 0.018 * sin(t * 260)); }, t => swell(d, 0.25)(t) * (0.8 + 0.2 * sin(t * 260)), [1, 0.32, 0.1], 0.8); noise(o, 0, d, swell(d, 0.3), [['bp', 1800 * f, 2]], 0.2); if (v % 2) tone(o, d + 0.02, 0.07, line(1400 * f, 1750 * f, 0.07), swell(0.07, 0.3), [1, 0.2], 0.5); return fin(o, 0.13, 0.05, 0.003); },
    lick: () => { const o = mk(0.24); const f = rr(0.9, 1.15); for (const t of [0, 0.095]) { noise(o, t, 0.07, swell(0.07, 0.6), [['bp', line(650 * f, 1500 * f, 0.07), 2.4]], 0.8); bubble(o, t + 0.05, 740 * f, 0.5, 0.03, 0.8); } return fin(o, 0.12, 0.06); },
    bite: () => { const o = mk(0.26); const f = rr(0.88, 1.12); for (const [t, g] of [[0, 1], [0.1, 0.8]]) { grains(o, t, 0.045, 9, 480 * f, 1800 * f, g, u => 1 - u * 0.6, 4); wood(o, t, 250 * f, 0.5 * g, 0.045); } filt(o, 'lp', 3600, 0.6); return fin(o, 0.15, 0.06); },
  };

  // ---------- loops ----------
  const L: Record<string, () => Buf> = {
    mist: () => { const d = 3, o = mk(d + 0.4); noise(o, 0, d + 0.4, t => 0.8 + 0.12 * sin(t * 5.1) + 0.08 * sin(t * 13.7), [['bp', 1900, 0.5], ['lp', 3600, 0.55], ['hp', 500, 0.6]], 1); fizz(o, 0, d + 0.3, 60, 900, 2300, 0.05, () => 1); return scaleTo(loop(o, d), 0.1); },
    vinegar: () => { const d = 3, o = mk(d + 0.4); noise(o, 0, d + 0.4, t => 0.75 + 0.2 * sin(t * 29 + 2 * sin(t * 7)) + 0.05 * sin(t * 83), [['bp', 1350, 1.1], ['lp', 3200, 0.6]], 1); fizz(o, 0, d + 0.3, 110, 450, 1600, 0.28, () => 1); return scaleTo(loop(o, d), 0.1); },
    flame: () => { const d = 4, o = mk(d + 0.5); noise(o, 0, d + 0.5, t => 0.7 + 0.3 * sin(t * 8.3 + 2.5 * sin(t * 3.1)), [['lp', 420, 0.7], ['lp', 900, 0.6]], 2.4); noise(o, 0, d + 0.5, t => 0.6 + 0.4 * sin(t * 11 + 2 * sin(t * 4.7)), [['bp', 1100, 0.6], ['lp', 2600, 0.6]], 0.4); grains(o, 0, d + 0.4, 60, 700, 2300, 0.9, () => 1, 3); return scaleTo(loop(o, d), 0.11); },
    lens: () => { const d = 4, o = mk(d + 0.5); for (const [m, g, b] of [[69, 0.5, 2], [76, 0.4, 3], [81, 0.5, 1], [88, 0.2, 5]]) { const f = round(hz(m) * d) / d; for (const k of [0, b / d]) tone(o, 0, d + 0.5, () => f + k, () => 1, [1, 0.05], g * 0.5); } const n = mk(d + 0.5); noise(n, 0, d + 0.5, () => 1, [['bp', 2100, 1.2], ['lp', 3400, 0.6]], 0.16); const a = loop(o, d, false), c = loop(n, d); for (let i = 0; i < a.length; i++) a[i] += c[i]; return scaleTo(a, 0.08); },
  };

  // ---------- instruments ----------
  const I: Record<string, (a: string) => Buf[]> = {
    kal: a => { const o = mk(2.4); tine(o, 0.001, +a, 1); return [fin(o, 0.2, 0.5)]; },
    bass: a => { // muted upright: plucked-string partials, finger, body
      const m = +a, f = hz(m), o = mk(1.9), ms: Mode[] = []; const body = (x: number) => 1 + 1.3 * exp(-pow((x - 105) / 38, 2)) + 0.9 * exp(-pow((x - 205) / 60, 2)) + 0.5 * exp(-pow((x - 560) / 200, 2));
      for (let n = 1; n < 18; n++) { const fn = f * n * sqrt(1 + 0.00025 * n * n); if (fn > 2600) break; ms.push([fn, body(fn) * abs(sin(n * PI * 0.21)) / pow(n, 1.15), 1.35 / (1 + 0.2 * pow(n, 1.1)) * pow(73 / f, 0.25)]); }
      modal(o, 0.001, ms, 1, 0.0028); for (const x of [1.012, 1.03]) modal(o, 0.001, [[f * x, 0.25, 0.06], [f * x * 2, 0.2, 0.05]], 1, 0.002);
      noise(o, 0, 0.06, perc(0.0015, 0.045), [['lp', 900, 0.8]], 0.5); modal(o, 0, [[104, 0.3, 0.09], [210, 0.2, 0.06]], 1, 0.002); return [fin(drive(o, 0.7), 0.2, 0.4)];
    },
    reed: a => { // clarinet-ish odd partials with a second, slightly sour harmonium reed
      const m = +a, f = hz(m), d = 2.4, o = mk(d); const hs = [1, 0.07, 0.5, 0.09, 0.25, 0.07, 0.12, 0.04, 0.06, 0.02, 0.03].map((x, i) => x / (1 + pow(f * (i + 1) / 2100, 2)));
      const vib = (t: number) => 1 + 0.0032 * min(1, max(0, (t - 0.3) / 0.5)) * sin(TAU * 4.7 * t + m); const env: Fn = t => min(1, t / 0.07) * (2 - min(1, t / 0.07)) * (1 + 0.05 * sin(TAU * 4.7 * t));
      // partials open up one by one, as a reed does when it speaks
      for (let h = 0; h < hs.length; h++) { const one = hs.map((x, i) => (i === h ? x : 0)).slice(0, h + 1); tone(o, 0, d, t => f * vib(t), t => env(t) * (1 - exp(-t / (0.02 + 0.016 * h))), one, 0.5); }
      tone(o, 0, d, t => f * 1.0026 * vib(t + 0.1), t => env(t) * 0.8, [0.7, 0.2, 0.16, 0.1, 0.05], 0.28);
      noise(o, 0, d, t => env(t) * (0.5 + exp(-t / 0.06)), [['bp', min(2600, f * 4), 0.8]], 0.035); return [fin(o, 0.2, 0.4, 0.004)];
    },
    glass: a => { // bowed wine glass, stereo: each side beats at its own rate
      const m = +a, f = hz(m), d = 3.6; return [0, 1].map(s => { const o = mk(d), b1 = rr(0.35, 0.8), p = rr(0, 6); const e: Fn = t => pow(min(1, t / 0.55), 1.4) * (1 + 0.16 * sin(TAU * b1 * t + p) + 0.06 * sin(TAU * 5.1 * t + s));
        tone(o, 0, d, t => f * (s ? 1.0011 : 0.9992) * (1 + 0.0006 * sin(t * 3 + p)), e, [1, 0.11, 0.07, 0.02, 0.012], 0.6); tone(o, 0.1, d - 0.1, () => f * 2.002, t => e(t) * 0.5 * (1 + 0.5 * sin(t * 2.3 + p)), [1], 0.06); noise(o, 0, d, e, [['bp', f * 2, 9]], 0.09); return fin(o, 0.15, 0.7, 0.02); });
    },
    perc: a => {
      const [k] = a.split('-'); const o = mk(k === 'barrel' ? 0.9 : k === 'brush' ? 0.35 : 0.28);
      switch (k) {
        case 'shaker': { const s = rr(0.9, 1.1); noise(o, 0, 0.07, swell(0.07, 0.35), [['bp', 3000 * s, 0.8], ['lp', 5200, 0.6]], 0.4); grains(o, 0.004, 0.045, 16, 1900, 4200, 0.4, t => 1 - t * 0.5, 3); return [fin(o, 0.1, 0.08)]; }
        case 'brush': noise(o, 0, 0.3, swell(0.3, 0.3), [['bp', t => 1500 + 1100 * sin(PI * min(1, t / 0.3)), 0.7], ['lp', 4200, 0.6]], 0.6); grains(o, 0, 0.22, 24, 1500, 3400, 0.16, () => 1, 3); return [fin(o, 0.1, 0.1, 0.004)];
        case 'spoon': { const f = rr(1700, 1800); metal(o, 0, f, 0.4, 0.07); glass(o, 0, 1174.7, 0.6, 0.16, 0.0008); click(o, 0, 2000, 0.3, 0.006); filt(o, 'lp', 5000, 0.6); return [fin(o, 0.12, 0.1)]; }
        case 'wood': wood(o, 0, rr(570, 600), 1, 0.07, 0.0007); click(o, 0, 1100, 0.5, 0.01); modal(o, 0, [[212, 0.4, 0.06]], 1, 0.001); return [fin(o, 0.15, 0.08)];
        case 'cork': tone(o, 0, 0.05, line(420, 820, 0.022), perc(0.001, 0.05), [1, 0.25], 1); click(o, 0, 1300, 0.25, 0.007); return [fin(o, 0.12, 0.08)];
        case 'thump': modal(o, 0, [[74, 1.5, 0.24], [111, 0.9, 0.16], [176, 0.45, 0.1], [290, 0.25, 0.06]], 1, 0.002); tone(o, 0, 0.08, line(130, 72, 0.05), perc(0.002, 0.08), [1], 0.6); noise(o, 0, 0.04, perc(0.001, 0.03), [['lp', 800, 0.7]], 0.7); return [fin(o, 0.18, 0.1)];
        case 'barrel': modal(o, 0, [[55, 1.6, 0.6], [73, 1.6, 0.5], [109, 1, 0.34], [163, 0.6, 0.22], [247, 0.4, 0.14], [371, 0.2, 0.08]], 1, 0.0025); noise(o, 0, 0.1, perc(0.001, 0.08), [['lp', 1000, 0.8]], 1.1); wood(o, 0, 330, 0.3, 0.07); return [fin(drive(o, 0.8), 0.2, 0.25)];
        case 'iron': metal(o, 0, 415, 0.5, 0.3, 0.001); clay(o, 0, 720, 0.5, 0.12); click(o, 0, 1400, 0.6, 0.012); filt(o, 'lp', 3600, 0.6); return [fin(o, 0.13, 0.12)];
        default: { noise(o, 0, 0.03, perc(0.001, 0.02), [['bp', 1600, 1]], 0.5); return [fin(o, 0.1)]; }
      }
    },
  };

  /** stone cellar: a few early slaps, then a dark diffuse tail of about 1.4 s */
  function ir(): Buf[] {
    return [0, 1].map(s => {
      const o = mk(1.55); const early: [number, number][] = [[0.0071, 0.7], [0.0113, -0.55], [0.0174, 0.5], [0.0229, 0.42], [0.0311, -0.36], [0.0427, 0.3], [0.0563, 0.22]];
      for (const [t, g] of early) noise(o, t * (s ? 1.09 : 0.94), 0.004, perc(0.0002, 0.003), [['lp', 3600, 0.6]], g * 1.6);
      const on: Fn = t => min(1, t / 0.025); noise(o, 0.008, 1.5, t => on(t) * exp(-6.9 * t / 1.5), [['lp', 420, 0.6], ['hp', 90, 0.6]], 0.75); noise(o, 0.008, 1.4, t => on(t) * exp(-6.9 * t / 1.25), [['bp', 900, 0.5]], 0.5); noise(o, 0.008, 0.8, t => on(t) * exp(-6.9 * t / 0.62), [['bp', 2600, 0.6], ['lp', 4200, 0.6]], 0.34);
      for (let i = 0, n = o.length, b = round(0.1 * sr); i < b; i++) o[n - 1 - i] *= i / b; filt(o, 'hp', 110, 0.6); return o;
    });
  }

  return {
    render(id) {
      seed = hash(id);
      if (id === 'ir') return ir();
      const [a, b = '0'] = id.split('/');
      lowCut = R[a] ? 0.62 : a === 'perc' ? 0.35 : 0; presence = R[a] ? 1.5 : a === 'perc' ? 0.8 : 0;
      if (R[a]) return [R[a](+b)];
      if (L[a]) return [L[a]()];
      if (I[a]) return I[a](b);
      return null;
    },
  };
}
