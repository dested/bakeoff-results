// The band. Every instrument is a pure function that renders one note to samples; the worker
// renders the notes a track needs, the sequencer plays them back through filters and sends.
import {
  Rng, Svf, TAU, buf, burst, clamp, contact, db, drive, fadeEnds, filt, hash, loudness, makeLoop, mix, mtof, osc, peak, peakOf, ping, resonate, scale, thump,
  type Mode, type Sample, type Wave,
} from './dsp';

type F32 = Float32Array<ArrayBuffer>;

// ------------------------------------------------------------------ subtractive synth

interface SubP {
  w?: Wave; n?: number; det?: number; width?: number; pw?: number; pwm?: number;
  /** extra sine/square an octave down */
  sub?: number; oct?: number; noise?: number;
  /** filter: cutoff = min(cut + key·f0, …), opened by env octaves */
  cut?: number; key?: number; env?: number; ed?: number; ea?: number; q?: number; poles?: 2 | 4; hp?: number;
  a?: number; d?: number; s?: number; len?: number; hold?: boolean;
  vib?: number; vibHz?: number; vibDelay?: number; scoop?: number; scoopT?: number;
  drive?: number; eq?: [number, number, number][]; formant?: Mode[]; air?: number; airF?: number;
}

function sub(sr: number, midi: number, rng: Rng, p: SubP): Sample {
  const f0 = mtof(midi), n = p.n ?? 1, hold = p.hold ?? true, loopS = hold ? 1.1 : 0, loopE = hold ? 1.1 + (n > 1 ? 2.6 : 1) : 0;
  const len = hold ? loopE + 0.01 : (p.len ?? 1), N = Math.ceil(len * sr), stereo = n > 1 && (p.width ?? 0.8) > 0;
  const L = buf(sr, len), R = stereo ? buf(sr, len) : L;
  const vibHz = p.vibHz ?? 5.3, vib = (p.vib ?? 0) / 1200, vd = p.vibDelay ?? 0.25, sc = (p.scoop ?? 0) / 1200, st = p.scoopT ?? 0.03;
  for (let v = 0; v < n; v++) {
    const x = n > 1 ? (v / (n - 1)) * 2 - 1 : 0, cents = (p.det ?? 12) * (x + (n > 2 ? rng.b() * 0.12 : 0)) + (n > 1 ? 0 : 0);
    const base = f0 * 2 ** (cents / 1200), pan = x * (p.width ?? 0.8) * (v & 1 ? 1 : -1), gl = Math.cos(((pan + 1) * Math.PI) / 4), gr = Math.sin(((pan + 1) * Math.PI) / 4);
    let t = n > 1 ? rng.u() : 0.25, dt = base / sr; const vp = rng.u() * TAU, vr = vibHz * (n > 1 ? rng.range(0.88, 1.12) : 1), w = p.w ?? 'saw', g = 1 / Math.sqrt(n);
    if (w === 'saw') { // the common case, unrolled for speed
      const a = stereo ? g * gl * 1.414 : g, b = g * gr * 1.414, mod = vib || sc;
      for (let i = 0; i < N; ) {
        if (mod) { const s = i / sr; let m = 1; if (vib) m += vib * Math.min(1, s / vd) * Math.sin(TAU * vr * s + (n > 1 ? vp : 0)) * 0.693; if (sc) m += sc * Math.exp(-s / st) * 0.693; dt = (base * m) / sr; }
        const inv = 1 / dt, hi = 1 - dt, e = Math.min(N, i + 32);
        for (; i < e; i++) {
          t += dt; if (t >= 1) t -= 1; let y = 2 * t - 1;
          if (t < dt) { const u = t * inv; y -= u + u - u * u - 1; } else if (t > hi) { const u = (t - 1) * inv; y -= u * u + u + u + 1; }
          L[i] += y * a; if (stereo) R[i] += y * b;
        }
      }
      continue;
    }
    for (let i = 0; i < N; i++) {
      if ((i & 15) === 0) {
        const s = i / sr; let m = 1;
        if (vib) m += vib * Math.min(1, s / vd) * Math.sin(TAU * vr * s + (n > 1 ? vp : 0)) * 0.693;
        if (sc) m += sc * Math.exp(-s / st) * 0.693;
        dt = (base * m) / sr;
      }
      t += dt; if (t >= 1) t -= 1;
      const pw = p.pwm ? 0.5 + p.pwm * Math.sin((TAU * i) / sr * 0.6 + vp) : (p.pw ?? 0.5);
      const y = osc(w, t, dt, pw) * g;
      if (stereo) { L[i] += y * gl * 1.414; R[i] += y * gr * 1.414; } else L[i] += y;
    }
  }
  const chs = stereo ? [L, R] : [L];
  if (p.sub) { let t = 0; const dt = f0 / 2 ** (p.oct ?? 1) / sr; for (let i = 0; i < N; i++) { t += dt; if (t >= 1) t -= 1; const y = Math.sin(TAU * t) * p.sub; for (const c of chs) c[i] += y; } }
  if (p.noise) for (const c of chs) for (let i = 0; i < N; i++) c[i] += rng.b() * p.noise;
  if (p.cut) {
    const base = p.cut + (p.key ?? 0) * f0, env = p.env ?? 0, ed = p.ed ?? 0.2, ea = p.ea ?? 0.002, q = p.q ?? 0.8;
    for (const c of chs) {
      const f1 = new Svf(sr, base, p.poles === 2 ? q : 0.6), f2 = new Svf(sr, base, q);
      for (let i = 0; i < N; i++) {
        if ((i & 15) === 0 && (i === 0 || (env && i < (ea + ed * 8) * sr))) { const s = i / sr, e = s < ea ? s / ea : Math.exp(-(s - ea) / ed), f = Math.min(18000, base * 2 ** (env * e)); f1.set(f, p.poles === 2 ? q : 0.6); f2.set(f, q); }
        c[i] = p.poles === 2 ? f1.run(c[i]) : f2.run(f1.run(c[i]));
      }
    }
  }
  if (p.formant) for (let k = 0; k < chs.length; k++) {
    const src = chs[k], o = new Float32Array(N);
    for (const [f, a, q] of p.formant) { const s = new Svf(sr, f, q); for (let i = 0; i < N; i++) { s.run(src[i]); o[i] += s.bp * a; } }
    chs[k] = o;
  }
  if (p.air) for (const c of chs) { const s = new Svf(sr, p.airF ?? f0 * 2, 1.2); for (let i = 0; i < N; i++) { s.run(rng.b()); c[i] += s.bp * p.air; } }
  if (p.hp) for (const c of chs) filt(c, sr, 'hp', p.hp);
  if (p.eq) for (const c of chs) for (const [f, q, g] of p.eq) peak(c, sr, f, q, g);
  if (p.drive) for (const c of chs) drive(c, p.drive);
  const a = p.a ?? 0.004, d = p.d ?? 0.3, s = hold ? (p.s ?? 0.8) : 0;
  const A = Math.ceil(a * sr), kd = Math.exp(-1 / (d * sr));
  for (const c of chs) { for (let i = 0; i < A && i < N; i++) c[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / A); let e = 1 - s; for (let i = A; i < N; i++) { c[i] *= s + e; e *= kd; } }
  if (hold) return makeLoop(chs, sr, loopS, loopE, f0, n === 1);
  fadeEnds(chs, sr, 30);
  return { ch: chs };
}

// ------------------------------------------------------------------ modal (bars, bells, strings, plates)

interface ModP { m: Mode[]; hit?: number; hitF?: number; len?: number; spread?: number; trem?: [number, number]; keyT?: number; knock?: number; det?: number }
function modal(sr: number, midi: number, rng: Rng, p: ModP): Sample {
  const f0 = mtof(midi), kt = (262 / f0) ** (p.keyT ?? 0.45), len = clamp(Math.max(...p.m.map((m) => m[2])) * kt * 0.9, 0.15, p.len ?? 3.2);
  const L = buf(sr, len), R = buf(sr, len);
  for (const [r, a, t] of p.m) {
    const x = rng.b() * (p.spread ?? 0.35), dt = p.det ? (rng.b() * p.det) / 1200 : 0;
    ping(L, sr, 0, f0 * r * (1 - dt), a * (1 - x), t * kt, 0); ping(R, sr, 0, f0 * r * (1 + dt), a * (1 + x), t * kt, 0);
  }
  if (p.hit) { const h = buf(sr, 0.05); burst(h, sr, 0, rng, { f: p.hitF ?? 3500, q: 0.7, t60: 0.02, amp: p.hit }); mix(L, h); mix(R, h); }
  if (p.knock) { const h = buf(sr, 0.12); ping(h, sr, 0, 240, p.knock, 0.06); ping(h, sr, 0, 530, p.knock * 0.6, 0.04); mix(L, h); mix(R, h); }
  if (p.trem) { const [hz, dep] = p.trem; for (let i = 0; i < L.length; i++) { const s = Math.sin((TAU * hz * i) / sr) * dep; L[i] *= 1 - dep + s; R[i] *= 1 - dep - s; } }
  for (const c of [L, R]) for (let i = 0; i < 24; i++) c[i] *= i / 24;
  fadeEnds([L, R], sr, 60);
  return { ch: [L, R] };
}

/** Struck/hammered string as inharmonic partials: the pianos. */
function piano(sr: number, midi: number, rng: Rng, o: { bright: number; det: number; B: number; t: number; knock: number }): Sample {
  const f0 = mtof(midi), m: Mode[] = [], kt = (262 / f0) ** 0.55;
  const N = Math.min(26, Math.floor(9000 / f0)), hp = 0.12;
  for (let k = 1; k <= N; k++) {
    const r = k * Math.sqrt(1 + o.B * k * k), a = (Math.abs(Math.sin(Math.PI * k * hp)) / k ** 0.75) * Math.exp(-k * f0 / o.bright), t = (o.t * kt) / (1 + 0.16 * k);
    m.push([r, a, t * 0.35], [r * 2 ** (o.det / 1200), a * 0.55, t], [r * 2 ** (-o.det * 0.8 / 1200), a * 0.45, t * 1.2]);
  }
  return modal(sr, midi, rng, { m, hit: 0.12, hitF: 2200, knock: o.knock, keyT: 0, len: 2.6, spread: 0.25 });
}

// ------------------------------------------------------------------ plucked string

interface StrP {
  t: number; bright: number; pick?: number; pos?: number; pickup?: number; body?: Mode[]; bodyMix?: number; dbl?: number; drive?: number; lp?: number; hp?: number;
  spring?: number; trem?: [number, number]; mute?: number; len?: number; eq?: [number, number, number][]; noise?: number; bend?: number;
}
function pluckString(sr: number, f: number, N: number, rng: Rng, p: StrP) {
  const out = new Float32Array(N), w = (TAU * f) / sr;
  // loss filter: one-pole lowpass, darker for lower "bright"
  const a = clamp(Math.exp((-TAU * p.bright) / sr), 0.0, 0.95), dly = Math.atan2(a * Math.sin(w), 1 - a * Math.cos(w)) / w;
  const total = sr / f - dly, M = Math.max(2, Math.floor(total - 0.35)), fr = total - M, ap = (1 - fr) / (1 + fr);
  const magF = (1 - a) / Math.sqrt(1 - 2 * a * Math.cos(w) + a * a), g = Math.min(0.99998, Math.exp(-6.9078 / (p.t * f)) / magF);
  const line = new Float32Array(M), ex = new Float32Array(M);
  let l = 0; const pk = clamp(1 - Math.exp((-TAU * (p.pick ?? 5000)) / sr), 0.02, 1);
  for (let i = 0; i < M; i++) { l += (rng.b() - l) * pk; ex[i] = l; }
  const pp = Math.max(1, Math.round(M * (p.pos ?? 0.13))); // pick position comb
  let dc = 0; for (let i = 0; i < M; i++) { line[i] = ex[i] - ex[(i + M - pp) % M]; dc += line[i]; } dc /= M; for (let i = 0; i < M; i++) line[i] -= dc;
  let lpz = 0, apx = 0, apy = 0, k = 0;
  for (let i = 0; i < N; i++) {
    const x = line[k]; lpz = (1 - a) * x + a * lpz; const y = ap * lpz + apx - ap * apy; apx = lpz; apy = y;
    line[k] = y * Math.min(1, g); out[i] = x; if (++k >= M) k = 0;
  }
  if (p.pickup) { const q = Math.max(1, Math.round(M * p.pickup)); for (let i = N - 1; i >= q; i--) out[i] -= out[i - q] * 0.85; }
  return out;
}
function str(sr: number, midi: number, rng: Rng, p: StrP): Sample {
  const f0 = mtof(midi), len = Math.min(p.len ?? 2.4, p.t * 1.1 + 0.1), N = Math.ceil(len * sr);
  let L: F32 = pluckString(sr, f0, N, rng, p), R: F32 = L;
  if (p.dbl) { const b = pluckString(sr, f0 * 2 ** (p.dbl / 1200), N, rng, p); R = new Float32Array(N); for (let i = 0; i < N; i++) { const a = L[i]; L[i] = a * 0.8 + b[i] * 0.45; R[i] = a * 0.45 + b[i] * 0.8; } }
  const chs = R === L ? [L] : [L, R];
  for (let k = 0; k < chs.length; k++) {
    let c = chs[k];
    const pk = peakOf([c]) || 1; for (let i = 0; i < N; i++) c[i] /= pk;
    if (p.noise) burst(c, sr, 0, rng, { f: 2600, q: 0.8, t60: 0.018, amp: p.noise });
    if (p.body) { const dry = c.slice(); for (let i = 0; i < N; i++) dry[i] *= 0.03; const wet = resonate(dry, sr, p.body); const m = p.bodyMix ?? 0.5; for (let i = 0; i < N; i++) c[i] = c[i] * (1 - m) + wet[i] * m; }
    if (p.mute) for (let i = 0; i < N; i++) c[i] *= Math.exp(-i / (sr * p.mute));
    if (p.eq) for (const [f, q, g] of p.eq) peak(c, sr, f, q, g);
    if (p.drive) drive(c, p.drive);
    if (p.lp) filt(c, sr, 'lp', p.lp);
    if (p.hp) filt(c, sr, 'hp', p.hp);
    chs[k] = c;
  }
  let o = chs;
  if (p.spring) { const s = springs(sr, o[0]); o = [0, 1].map((k) => { const c = (chs[k] ?? chs[0]).slice(); return mix(c, s[k], p.spring); }); }
  if (p.trem) { const [hz, dep] = p.trem; for (const c of o) for (let i = 0; i < N; i++) c[i] *= 1 - dep * (0.5 - 0.5 * Math.cos((TAU * hz * i) / sr)); }
  for (const c of o) for (let i = 0; i < 16; i++) c[i] *= i / 16;
  fadeEnds(o, sr, 60);
  return { ch: o };
}
/** A spring tank: feedback delays through long allpass chains, which turn each echo into a "drip". */
function springs(sr: number, x: Float32Array<ArrayBuffer>) {
  return [[0.033, 0.61, 34], [0.0415, 0.63, 38]].map(([t, a, K]) => {
    const N = x.length, D = Math.round(t * sr), line = new Float32Array(D), zx = new Float32Array(K as number), zy = new Float32Array(K as number), o = new Float32Array(N), lp = new Svf(sr, 3600, 0.8); let k = 0;
    for (let i = 0; i < N; i++) {
      let y = line[k]; o[i] = y;
      let s = x[i] * 0.5 + y * 0.66; for (let j = 0; j < K; j++) { const q = -a * s + zx[j] + a * zy[j]; zx[j] = s; zy[j] = q; s = q; }
      line[k] = lp.run(s); if (++k >= D) k = 0;
    }
    return filt(o, sr, 'hp', 220);
  });
}

// ------------------------------------------------------------------ FM

interface FmP { c?: number; r: number; i: number; id: number; r2?: number; i2?: number; i2d?: number; a?: number; d: number; s?: number; hold?: boolean; len?: number; fb?: number; trem?: [number, number]; det?: number; keyI?: number; drive?: number; click?: number }
function fm(sr: number, midi: number, rng: Rng, p: FmP): Sample {
  const f0 = mtof(midi), hold = !!p.hold, ls = 1, le = 2, len = hold ? le + 0.01 : (p.len ?? Math.min(3.5, p.d * 6)), N = Math.ceil(len * sr);
  const ki = (262 / f0) ** (p.keyI ?? 0.35);
  const chs = (p.det ? [-1, 1] : [0]).map((side) => {
    const o = new Float32Array(N), f = f0 * 2 ** ((side * (p.det ?? 0)) / 1200), wc = (TAU * f * (p.c ?? 1)) / sr, wm = (TAU * f * p.r) / sr, w2 = (TAU * f * (p.r2 ?? 1)) / sr; let y1 = 0;
    for (let i = 0; i < N; i++) {
      const t = i / sr, e = Math.exp(-t / p.id), a = p.a && t < p.a ? t / p.a : 1, env = a * (hold ? (p.s ?? 0.7) + (1 - (p.s ?? 0.7)) * Math.exp(-t / p.d) : Math.exp(-t / p.d));
      const m = Math.sin(wm * i + (p.fb ?? 0) * y1) * p.i * ki * (hold ? 0.25 + 0.75 * e : e) + (p.i2 ? Math.sin(w2 * i) * p.i2 * ki * Math.exp(-t / (p.i2d ?? p.id)) : 0);
      y1 = Math.sin(wc * i + m); o[i] = y1 * env;
    }
    if (p.click) burst(o, sr, 0, rng, { f: 4000, t60: 0.012, amp: p.click });
    if (p.drive) drive(o, p.drive);
    for (let i = 0; i < 24; i++) o[i] *= i / 24;
    return o;
  });
  if (p.trem && chs.length < 2) chs.push(chs[0].slice());
  if (p.trem) { const [hz, dep] = p.trem; for (let i = 0; i < N; i++) { const s = Math.sin((TAU * hz * i) / sr) * dep; chs[0][i] *= 1 - dep + s; chs[1][i] *= 1 - dep - s; } }
  if (hold) return makeLoop(chs, sr, ls, le, f0, true);
  fadeEnds(chs, sr, 50);
  return { ch: chs };
}

/** Drawbars through a rotating speaker. */
function organ(sr: number, midi: number, rng: Rng, bars: number[], o: { hz?: number; dep?: number; perc?: number; click?: number; drive?: number } = {}): Sample {
  const f0 = mtof(midi), hz = o.hz ?? 6.5, ls = 1 / hz * 4, le = ls + (1 / hz) * 8, N = Math.ceil((le + 0.01) * sr), R = [0.5, 1.5, 1, 2, 3, 4, 5, 6, 8], dep = o.dep ?? 0.22;
  const chs = [0, 1].map((side) => {
    const c = new Float32Array(N), ph = side * 1.9;
    for (let b = 0; b < 9; b++) {
      const a = (bars[b] ?? 0) / 8; if (!a || f0 * R[b] > 11000) continue;
      const w = (TAU * f0 * R[b]) / sr, fmI = 0.16 * R[b] ** 0.6, p0 = b * 1.3;
      for (let i = 0; i < N; i++) { const l = (TAU * hz * i) / sr + ph; c[i] += Math.sin(w * i + p0 + fmI * Math.sin(l)) * a * (1 + dep * Math.sin(l + 1.2)); }
    }
    if (o.perc) ping(c, sr, 0, f0 * 3, o.perc, 0.35);
    if (o.click) burst(c, sr, 0, rng, { f: 2500, q: 0.6, t60: 0.01, amp: o.click });
    for (let i = 0; i < sr * 0.004; i++) c[i] *= i / (sr * 0.004);
    if (o.drive) { const s = 0.35; for (let i = 0; i < N; i++) c[i] *= s; drive(c, o.drive); }
    return c;
  });
  return makeLoop(chs, sr, ls, le, f0, true);
}

// ------------------------------------------------------------------ drums

const M808 = [205.3, 304.4, 369.6, 522.7, 540, 800];
function metalNoise(sr: number, secs: number, rng: Rng, mul: number) {
  const o = buf(sr, secs);
  for (const f of M808) { const dt = (f * mul * rng.j(1, 0.01)) / sr; let t = rng.u(); for (let i = 0; i < o.length; i++) { t += dt; if (t >= 1) t -= 1; o[i] += t < 0.5 ? 0.17 : -0.17; } }
  return o;
}
function hat(sr: number, rng: Rng, t60: number, o: { f?: number; metal?: number; mul?: number; attack?: number } = {}): Sample {
  const len = t60 * 1.1 + 0.02, c = metalNoise(sr, len, rng, o.mul ?? 1.35), m = o.metal ?? 0.7;
  for (let i = 0; i < c.length; i++) c[i] = c[i] * m * 2 + rng.b() * (1 - m) * 1.1;
  filt(c, sr, 'hp', o.f ?? 7200, 0.9); filt(c, sr, 'hp', (o.f ?? 7200) * 0.8, 0.7); filt(c, sr, 'lp', 14500, 0.6);
  const a = (o.attack ?? 0.0004) * sr;
  for (let i = 0; i < c.length; i++) { const t = i / sr; c[i] *= (0.75 * Math.exp(-6.9 * t / t60) + 0.25 * Math.exp(-6.9 * t / (t60 * 0.25))) * Math.min(1, i / a); }
  fadeEnds([c], sr, 10); return { ch: [c] };
}
function cymbal(sr: number, rng: Rng, t60: number, o: { ping?: number; noise: number; attack?: number; lp?: number }): Sample {
  const chs = [0, 1].map(() => {
    const c = buf(sr, t60 * 0.95), n = buf(sr, t60 * 0.95);
    for (let k = 0; k < 46; k++) ping(c, sr, 0, 420 * 1.075 ** k * rng.j(1, 0.03), 0.05 * rng.range(0.4, 1), t60 * rng.range(0.4, 1) * (k > 30 ? 0.6 : 1), rng.u() * 6);
    for (let i = 0; i < n.length; i++) n[i] = rng.b() * (0.7 * Math.exp((-6.9 * i) / sr / (t60 * 0.75)) + 0.5 * Math.exp((-6.9 * i) / sr / 0.18));
    filt(n, sr, 'hp', 4200, 0.7); mix(c, n, o.noise);
    if (o.ping) { ping(c, sr, 0, 3150, o.ping, 0.5); ping(c, sr, 0, 4730, o.ping * 0.6, 0.35); burst(c, sr, 0, rng, { f: 6000, t60: 0.02, amp: o.ping * 2 }); }
    filt(c, sr, 'hp', 380); if (o.lp) filt(c, sr, 'lp', o.lp);
    const a = (o.attack ?? 0.001) * sr; for (let i = 0; i < a; i++) c[i] *= i / a;
    return c;
  });
  fadeEnds(chs, sr, 200); return { ch: chs };
}
const one = (sr: number, secs: number, f: (o: F32) => void): Sample => { const o = buf(sr, secs); f(o); fadeEnds([o], sr, 12); return { ch: [o] }; };
/** Short stereo room around an acoustic drum. */
function room(sr: number, rng: Rng, s: Sample, amt: number, t60 = 0.32, lp = 5200): Sample {
  const src = s.ch[0], N = src.length + Math.ceil(t60 * 0.7 * sr);
  const chs = [0, 1].map(() => {
    const o = new Float32Array(N); o.set(src);
    for (let k = 0; k < 42; k++) { const t = 0.004 + 0.13 * (k / 42) ** 1.3 * rng.range(0.8, 1.2), g = amt * (k & 1 ? -1 : 1) * Math.exp((-6.9 * t) / t60) * 0.42, d = Math.round(t * sr); let z = 0; const c = 1 - Math.exp((-TAU * lp * (1 - k / 70)) / sr); for (let i = 0; i < src.length && i + d < N; i++) { z += (src[i] - z) * c; o[i + d] += z * g; } }
    return o;
  });
  fadeEnds(chs, sr, 20); return { ch: chs };
}

type Render = (sr: number, midi: number, rng: Rng) => Sample;
export type Family = 'drum' | 'bass' | 'keys' | 'lead' | 'pad' | 'fx';
export interface Inst {
  fam: Family; r: Render;
  /** default octave for degrees/chords */
  oct: number;
  /** level trim in dB after loudness matching */
  g: number;
  /** default sends and release */
  rev?: number; echo?: number; rel?: number; duck?: number;
  /** ignores note-offs */
  ring?: boolean;
  /** random variations to render */
  vars?: number;
  mono?: boolean;
  about: string;
}

const drum = (g: number, about: string, r: (sr: number, rng: Rng) => Sample, x: Partial<Inst> = {}): Inst => ({ fam: 'drum', r: (sr, _m, rng) => r(sr, rng), oct: 4, g, ring: true, duck: 0, rev: 0.05, about, ...x });
const S = (fam: Family, oct: number, g: number, about: string, p: SubP, x: Partial<Inst> = {}): Inst => ({ fam, oct, g, about, r: (sr, m, rng) => sub(sr, m, rng, p), ...x });
const G = (fam: Family, oct: number, g: number, about: string, p: StrP, x: Partial<Inst> = {}): Inst => ({ fam, oct, g, about, r: (sr, m, rng) => str(sr, m, rng, p), ...x });
const MO = (oct: number, g: number, about: string, p: ModP, x: Partial<Inst> = {}): Inst => ({ fam: 'keys', oct, g, about, ring: true, r: (sr, m, rng) => modal(sr, m, rng, p), ...x });
const FM = (fam: Family, oct: number, g: number, about: string, p: FmP, x: Partial<Inst> = {}): Inst => ({ fam, oct, g, about, r: (sr, m, rng) => fm(sr, m, rng, p), ...x });

const WOOD: Mode[] = [[98, 1, 0.12], [196, 0.8, 0.1], [290, 0.5, 0.07], [430, 0.4, 0.05]];
const AH: Mode[] = [[720, 1, 7], [1120, 0.6, 9], [2700, 0.28, 11], [3500, 0.16, 12]];
const OO: Mode[] = [[330, 1, 6], [820, 0.35, 9], [2300, 0.07, 12]];
const BELL: Mode[] = [[0.5, 0.35, 5], [1, 0.8, 4], [1.183, 0.5, 2.6], [1.506, 0.35, 2.2], [2, 0.75, 2], [2.514, 0.3, 1.3], [2.662, 0.3, 1.2], [3.011, 0.25, 1], [4.166, 0.2, 0.7], [5.433, 0.14, 0.5], [6.8, 0.08, 0.35]];

export const INSTRUMENTS: Record<string, Inst> = {
  // ---------------- drums
  kick: drum(-2.5, 'tight punchy club kick', (sr, rng) => one(sr, 0.42, (o) => {
    thump(o, sr, 0, 235, 49, 0.021, 0.52, 1, 0.0006); thump(o, sr, 0, 900, 120, 0.004, 0.05, 0.5, 0.0002);
    burst(o, sr, 0, rng, { f: 3800, q: 0.6, t60: 0.012, amp: 0.5 }); drive(o, 1.9); filt(o, sr, 'lp', 9000);
  }), { rev: 0 }),
  kickDeep: drum(-4, '808-style boom, long sub tail', (sr, rng) => one(sr, 1.1, (o) => {
    thump(o, sr, 0, 150, 41, 0.03, 1.5, 1, 0.001); burst(o, sr, 0, rng, { f: 2400, t60: 0.01, amp: 0.25 }); drive(o, 1.5);
  }), { rev: 0 }),
  kickRock: drum(-1.5, 'acoustic bass drum in a room', (sr, rng) => {
    const s = one(sr, 0.34, (o) => {
      thump(o, sr, 0, 125, 58, 0.018, 0.36, 1, 0.0008); ping(o, sr, 0, 92, 0.35, 0.2); ping(o, sr, 0, 178, 0.2, 0.09);
      burst(o, sr, 0, rng, { f: 3100, q: 0.9, t60: 0.02, amp: 0.8 }); burst(o, sr, 0.001, rng, { f: 900, q: 0.7, t60: 0.03, amp: 0.4 }); drive(o, 1.7);
    });
    return room(sr, rng, s, 0.5, 0.22, 2500);
  }, { vars: 2, rev: 0.03 }),
  snare: drum(-1, 'crisp electronic snare', (sr, rng) => one(sr, 0.3, (o) => {
    thump(o, sr, 0, 330, 188, 0.012, 0.16, 0.8); ping(o, sr, 0, 331, 0.35, 0.09);
    burst(o, sr, 0, rng, { f: 1800, mode: 'hp', q: 0.6, t60: 0.21, amp: 0.55, attack: 0.0005 }); burst(o, sr, 0, rng, { f: 5200, q: 0.7, t60: 0.06, amp: 0.6 }); drive(o, 1.8);
  }), { vars: 2, rev: 0.16 }),
  snareRock: drum(-2, 'fat acoustic backbeat snare', (sr, rng) => {
    const s = one(sr, 0.3, (o) => {
      thump(o, sr, 0, 250, 184, 0.01, 0.2, 0.9); for (const [f, a, t] of [[278, 0.3, 0.14], [412, 0.28, 0.11], [563, 0.2, 0.08], [890, 0.16, 0.05]]) ping(o, sr, 0, f * rng.j(1, 0.01), a, t);
      const w = buf(sr, 0.3); burst(w, sr, 0.0015, rng, { f: 3600, q: 0.45, t60: 0.26, amp: 0.95, attack: 0.002 }); filt(w, sr, 'hp', 900); mix(o, w);
      burst(o, sr, 0, rng, { f: 4800, q: 0.6, t60: 0.012, amp: 1.1 }); drive(o, 1.6);
    });
    return room(sr, rng, s, 0.75, 0.38, 6000);
  }, { vars: 3, rev: 0.1 }),
  rim: drum(-5, 'rimshot click', (sr, rng) => one(sr, 0.1, (o) => { ping(o, sr, 0, 1720, 0.8, 0.05); ping(o, sr, 0, 480, 0.6, 0.04); ping(o, sr, 0, 2650, 0.3, 0.03); burst(o, sr, 0, rng, { f: 4500, t60: 0.008, amp: 0.8 }); drive(o, 1.5); }), { vars: 2, rev: 0.15 }),
  clap: drum(-2, 'layered hand clap', (sr, rng) => {
    const chs = [0, 1].map(() => { const o = buf(sr, 0.36); for (const t of [0, 0.0105, 0.0205, 0.0285]) burst(o, sr, t * rng.j(1, 0.12), rng, { f: 1250, q: 1.1, t60: t > 0.028 ? 0.24 : 0.02, amp: 1 }); const h = buf(sr, 0.36); burst(h, sr, 0.028, rng, { f: 3200, mode: 'hp', t60: 0.13, amp: 0.22 }); mix(o, h); filt(o, sr, 'hp', 520); drive(o, 1.7); return o; });
    fadeEnds(chs, sr, 20); return { ch: chs };
  }, { vars: 2, rev: 0.2 }),
  snap: drum(-6, 'finger snap', (sr, rng) => room(sr, rng, one(sr, 0.12, (o) => { burst(o, sr, 0, rng, { f: 2300, q: 2.5, t60: 0.05, amp: 1.4 }); ping(o, sr, 0, 1650, 0.4, 0.03); }), 0.8, 0.3), { vars: 2, rev: 0.2 }),
  hat: drum(-5, 'closed hi-hat', (sr, rng) => hat(sr, rng, 0.07), { vars: 3, rev: 0.02 }),
  hatOpen: drum(-5.5, 'open hi-hat', (sr, rng) => hat(sr, rng, 0.42), { vars: 2, rev: 0.04 }),
  hatRock: drum(-6, 'acoustic closed hi-hat', (sr, rng) => hat(sr, rng, 0.1, { f: 5200, metal: 0.45, mul: 2.1, attack: 0.001 }), { vars: 3 }),
  ride: drum(-5.5, 'ride cymbal', (sr, rng) => cymbal(sr, rng, 1.7, { ping: 0.35, noise: 0.12 }), { vars: 2 }),
  crash: drum(-4, 'crash cymbal', (sr, rng) => cymbal(sr, rng, 2.6, { noise: 0.75, attack: 0.002 }), { rev: 0.15 }),
  china: drum(-6, 'trashy dark crash', (sr, rng) => cymbal(sr, rng, 1.5, { noise: 0.5, lp: 6500 }), { rev: 0.15 }),
  tomLow: drum(-2, 'low tom', (sr, rng) => room(sr, rng, one(sr, 0.5, (o) => { thump(o, sr, 0, 150, 84, 0.04, 0.55, 1); ping(o, sr, 0, 138, 0.25, 0.2); burst(o, sr, 0, rng, { f: 1800, t60: 0.02, amp: 0.5 }); drive(o, 1.5); }), 0.4), { rev: 0.12 }),
  tomMid: drum(-2, 'mid tom', (sr, rng) => room(sr, rng, one(sr, 0.45, (o) => { thump(o, sr, 0, 210, 122, 0.035, 0.45, 1); ping(o, sr, 0, 198, 0.25, 0.18); burst(o, sr, 0, rng, { f: 2100, t60: 0.02, amp: 0.5 }); drive(o, 1.5); }), 0.4), { rev: 0.12 }),
  tomHigh: drum(-2.5, 'high tom', (sr, rng) => room(sr, rng, one(sr, 0.4, (o) => { thump(o, sr, 0, 280, 172, 0.03, 0.38, 1); ping(o, sr, 0, 279, 0.25, 0.15); burst(o, sr, 0, rng, { f: 2500, t60: 0.02, amp: 0.5 }); drive(o, 1.5); }), 0.4), { rev: 0.12 }),
  taiko: drum(0, 'huge ceremonial drum', (sr, rng) => room(sr, rng, one(sr, 1.1, (o) => { thump(o, sr, 0, 112, 62, 0.05, 1.1, 1); for (const [f, a, t] of [[99, 0.4, 0.5], [141, 0.3, 0.35], [186, 0.2, 0.25]]) ping(o, sr, 0, f, a, t); burst(o, sr, 0, rng, { f: 900, q: 0.6, t60: 0.05, amp: 1 }); burst(o, sr, 0.004, rng, { f: 2800, t60: 0.02, amp: 0.5 }); drive(o, 1.6); }), 0.7, 0.7, 3000), { vars: 2, rev: 0.25 }),
  timpani: { fam: 'drum', oct: 2, g: -1, ring: true, rev: 0.25, duck: 0, about: 'tuned kettledrum (takes notes)', r: (sr, m, rng) => modal(sr, m, rng, { m: [[1, 1, 1.6], [1.504, 0.55, 1.3], [1.742, 0.2, 0.7], [2, 0.35, 1], [2.245, 0.15, 0.6], [2.494, 0.2, 0.8]], hit: 0.35, hitF: 700, keyT: 0.2, len: 2 }) },
  shaker: drum(-8, 'shaker', (sr, rng) => one(sr, 0.12, (o) => { burst(o, sr, 0, rng, { f: 6800, q: 0.9, t60: 0.09, amp: 1, attack: 0.018 }); }), { vars: 3 }),
  tambourine: drum(-7, 'tambourine', (sr, rng) => one(sr, 0.28, (o) => { for (let k = 0; k < 12; k++) ping(o, sr, rng.u() * 0.014, rng.range(5200, 12500), 0.16, rng.range(0.08, 0.26)); burst(o, sr, 0, rng, { f: 8200, q: 0.7, t60: 0.11, amp: 0.7, attack: 0.002 }); filt(o, sr, 'hp', 3500); }), { vars: 3, rev: 0.1 }),
  cowbell: drum(-7, 'cowbell', (sr, rng) => one(sr, 0.35, (o) => { for (const f of [562, 845]) { let t = 0; const dt = f / sr; for (let i = 0; i < o.length; i++) { t += dt; if (t >= 1) t -= 1; const s = i / sr; o[i] += osc('square', t, dt) * 0.4 * (0.7 * Math.exp(-s / 0.02) + 0.4 * Math.exp(-s / 0.09)); } } filt(o, sr, 'bp', 1500, 0.5); drive(o, 1.6); }), { rev: 0.1 }),
  clave: drum(-7, 'claves', (sr, rng) => one(sr, 0.1, (o) => { ping(o, sr, 0, 2480, 1, 0.06); ping(o, sr, 0, 5100, 0.2, 0.03); }), { rev: 0.2 }),
  woodblock: drum(-6, 'woodblock', (sr, rng) => one(sr, 0.12, (o) => { ping(o, sr, 0, rng.j(845, 0.01), 1, 0.07); ping(o, sr, 0, 1370, 0.5, 0.05); ping(o, sr, 0, 2210, 0.25, 0.03); burst(o, sr, 0, rng, { f: 3000, t60: 0.008, amp: 0.5 }); }), { vars: 2, rev: 0.18 }),
  clipClop: drum(-5, 'coconut-shell horse hooves (alternates)', (sr, rng) => one(sr, 0.14, (o) => { const f = rng.u() > 0.5 ? 1 : 0.8; ping(o, sr, 0, 720 * f, 1, 0.07); ping(o, sr, 0, 1180 * f, 0.5, 0.05); ping(o, sr, 0, 330 * f, 0.5, 0.06); burst(o, sr, 0, rng, { f: 1500, t60: 0.015, amp: 0.8 }); }), { vars: 4, rev: 0.12 }),
  congaHigh: drum(-4, 'open conga, high', (sr, rng) => one(sr, 0.35, (o) => { thump(o, sr, 0, 352, 318, 0.02, 0.3, 1); ping(o, sr, 0, 655, 0.25, 0.1); burst(o, sr, 0, rng, { f: 1900, t60: 0.015, amp: 0.6 }); }), { vars: 2, rev: 0.1 }),
  congaLow: drum(-4, 'open conga, low', (sr, rng) => one(sr, 0.45, (o) => { thump(o, sr, 0, 232, 205, 0.02, 0.4, 1); ping(o, sr, 0, 420, 0.25, 0.12); burst(o, sr, 0, rng, { f: 1500, t60: 0.015, amp: 0.6 }); }), { vars: 2, rev: 0.1 }),
  bongo: drum(-5, 'bongo', (sr, rng) => one(sr, 0.22, (o) => { thump(o, sr, 0, 480, 432, 0.01, 0.16, 1); ping(o, sr, 0, 910, 0.3, 0.06); burst(o, sr, 0, rng, { f: 2800, t60: 0.012, amp: 0.7 }); }), { vars: 2, rev: 0.1 }),
  brush: drum(-9, 'brush swish on a snare', (sr, rng) => one(sr, 0.26, (o) => { burst(o, sr, 0, rng, { f: 3300, q: 0.5, t60: 0.22, amp: 1, attack: 0.05, f2: 4800 }); filt(o, sr, 'hp', 900); }), { vars: 3, rev: 0.06 }),
  brushTap: drum(-6, 'brush tap on a snare', (sr, rng) => room(sr, rng, one(sr, 0.2, (o) => { thump(o, sr, 0, 230, 190, 0.01, 0.09, 0.5); burst(o, sr, 0, rng, { f: 2800, q: 0.5, t60: 0.15, amp: 0.9, attack: 0.003 }); filt(o, sr, 'hp', 160); }), 0.5, 0.25), { vars: 3, rev: 0.06 }),
  anvil: drum(-6, 'struck steel', (sr, rng) => one(sr, 0.9, (o) => { for (const [f, a, t] of [[1060, 0.5, 0.5], [2210, 0.6, 0.8], [3370, 0.5, 0.6], [4890, 0.4, 0.45], [6900, 0.3, 0.3]]) ping(o, sr, 0, f, a, t); burst(o, sr, 0, rng, { f: 5000, t60: 0.01, amp: 1 }); }), { rev: 0.25 }),

  // ---------------- basses
  bass: S('bass', 2, -2, 'round analogue synth bass', { w: 'saw', cut: 180, key: 1.5, env: 2.2, ed: 0.14, q: 1.1, sub: 0.6, oct: 0, a: 0.003, d: 0.4, s: 0.7, drive: 1.6 }, { rel: 0.06, mono: true }),
  bassSub: S('bass', 1, -5, 'pure sub with a little edge', { w: 'sine', cut: 900, drive: 1.7, a: 0.006, d: 0.5, s: 0.85 }, { rel: 0.09, mono: true, duck: 1 }),
  bassAcid: S('bass', 2, -2, 'squelchy resonant 303', { w: 'saw', cut: 170, key: 1, env: 3.4, ed: 0.12, q: 7, a: 0.002, d: 0.25, s: 0.5, drive: 2.4 }, { rel: 0.04, mono: true, echo: 0.05 }),
  bassReese: S('bass', 1, -3, 'detuned, growling, dark', { w: 'saw', n: 4, det: 17, width: 0.45, cut: 420, key: 2, q: 0.9, sub: 0.75, oct: 0, a: 0.01, d: 1, s: 0.95, drive: 1.5 }, { rel: 0.08, mono: true }),
  bassPluck: S('bass', 2, -2, 'short rubbery house bass', { w: 'square', hold: false, len: 0.6, cut: 140, key: 1, env: 3, ed: 0.07, q: 1.8, sub: 0.6, oct: 0, a: 0.002, d: 0.13, drive: 1.6 }, { rel: 0.05, mono: true }),
  bassFm: FM('bass', 2, -2, 'hard digital slap bass', { r: 1, i: 3.2, id: 0.09, r2: 3, i2: 1.2, i2d: 0.03, d: 0.5, len: 1.6, drive: 1.4, keyI: 0.2, click: 0.2 }, { rel: 0.05, mono: true }),
  bassFinger: G('bass', 2, -1.5, 'fingered electric bass', { t: 2.4, bright: 2600, pick: 1100, pos: 0.2, pickup: 0.16, eq: [[90, 0.8, 4], [800, 1, 2]], drive: 1.8, lp: 3200, len: 1.8 }, { rel: 0.05, mono: true }),
  bassPick: G('bass', 2, -1, 'picked electric bass, bright', { t: 2.2, bright: 5000, pick: 4200, pos: 0.12, pickup: 0.1, eq: [[95, 0.8, 4], [1400, 0.9, 4]], drive: 2.2, lp: 4600, len: 1.6, noise: 0.15 }, { rel: 0.04, mono: true }),
  bassSlap: G('bass', 2, 0, 'popped funk bass', { t: 1.8, bright: 7000, pick: 9000, pos: 0.08, pickup: 0.08, eq: [[100, 0.8, 5], [2600, 0.9, 6]], drive: 2, lp: 6500, len: 1.2, noise: 0.5 }, { rel: 0.03, mono: true }),
  bassUpright: G('bass', 2, -2.5, 'plucked double bass', { t: 1.1, bright: 1500, pick: 800, pos: 0.24, body: WOOD, bodyMix: 0.4, eq: [[110, 0.8, 3], [900, 1.2, 3]], lp: 2600, len: 1.2, noise: 0.12 }, { rel: 0.07, mono: true, rev: 0.06 }),

  // ---------------- keys and mallets
  piano: { fam: 'keys', oct: 4, g: -1, rel: 0.2, rev: 0.12, about: 'upright piano', r: (sr, m, rng) => piano(sr, m, rng, { bright: 3400, det: 1.6, B: 0.0004, t: 3.2, knock: 0.05 }) },
  honkytonk: { fam: 'keys', oct: 4, g: -1, rel: 0.12, rev: 0.12, about: 'detuned saloon piano', r: (sr, m, rng) => piano(sr, m, rng, { bright: 5200, det: 15, B: 0.0006, t: 2, knock: 0.09 }) },
  epiano: FM('keys', 4, -1, 'electric tine piano', { r: 1, i: 1.1, id: 0.5, r2: 14, i2: 0.35, i2d: 0.05, d: 0.9, len: 3, trem: [4.2, 0.18], keyI: 0.5 }, { rel: 0.15, rev: 0.15 }),
  clav: G('keys', 4, -2, 'funky clavinet', { t: 1, bright: 8500, pick: 12000, pos: 0.07, pickup: 0.21, eq: [[1800, 0.8, 6]], drive: 1.8, lp: 6000, hp: 160, len: 1 }, { rel: 0.03 }),
  harpsichord: G('keys', 4, -2, 'harpsichord', { t: 1.8, bright: 11000, pick: 16000, pos: 0.1, dbl: 4, hp: 200, len: 1.8, noise: 0.2 }, { rel: 0.08, rev: 0.2 }),
  organ: { fam: 'keys', oct: 4, g: -2, rel: 0.05, rev: 0.12, about: 'drawbar organ with rotary speaker', r: (sr, m, rng) => organ(sr, m, rng, [8, 8, 8, 5, 3, 3, 1, 1, 4], { click: 0.5, perc: 0.5, drive: 1.6 }) },
  organSoft: { fam: 'keys', oct: 4, g: -3, rel: 0.12, rev: 0.25, about: 'mellow flute-stop organ', r: (sr, m, rng) => organ(sr, m, rng, [4, 0, 8, 4, 0, 1], { hz: 1.1, dep: 0.1 }) },
  calliope: { fam: 'keys', oct: 5, g: -3, rel: 0.05, rev: 0.2, about: 'fairground steam organ', r: (sr, m, rng) => organ(sr, m, rng, [0, 0, 8, 5, 4, 3, 0, 2], { hz: 5.6, dep: 0.1, click: 0.8 }) },
  accordion: S('keys', 4, -2, 'musette accordion', { w: 'square', pw: 0.2, n: 3, det: 13, width: 0.5, cut: 3200, poles: 2, hp: 180, a: 0.03, s: 1, eq: [[1200, 1, 4]] }, { rel: 0.06, rev: 0.15 }),
  marimba: MO(4, -1, 'wooden marimba', { m: [[1, 1, 0.9], [3.93, 0.28, 0.25], [9.2, 0.1, 0.1]], hit: 0.15, hitF: 1500, len: 1.4 }, { rev: 0.2 }),
  vibes: MO(4, -2, 'vibraphone with motor', { m: [[1, 1, 3.2], [3.99, 0.22, 1.1], [10.6, 0.06, 0.3]], hit: 0.05, trem: [5.2, 0.22] }, { rev: 0.25 }),
  glock: MO(6, -3, 'glockenspiel', { m: [[1, 1, 1.8], [2.756, 0.35, 0.8], [5.404, 0.18, 0.35], [8.93, 0.07, 0.15]], hit: 0.15, hitF: 7000, len: 2 }, { rev: 0.25 }),
  musicbox: MO(6, -3, 'music box', { m: [[1, 1, 1.4], [2.01, 0.15, 0.9], [5.95, 0.3, 0.3], [9.8, 0.1, 0.12]], hit: 0.1, hitF: 6000, knock: 0.04, len: 1.8 }, { rev: 0.25 }),
  chimes: MO(5, -2, 'pinball chime bars', { m: [[1, 1, 2.5], [2.756, 0.5, 1.3], [5.404, 0.28, 0.6], [8.933, 0.12, 0.3]], hit: 0.35, hitF: 2600, knock: 0.14, len: 2.2 }, { rev: 0.15 }),
  bells: FM('keys', 5, -1, 'glassy digital bells', { r: 3.5, i: 1.9, id: 0.5, r2: 7.03, i2: 0.5, i2d: 0.12, d: 0.75, len: 2.6, det: 5 }, { ring: true, rev: 0.35, echo: 0.15 }),
  churchBell: MO(3, -2, 'big bronze bell', { m: BELL, hit: 0.2, hitF: 1800, len: 4.5, det: 3 }, { rev: 0.35 }),
  steelpan: MO(4, -2, 'steel drum', { m: [[1, 1, 0.9], [2, 0.7, 0.8], [3.01, 0.3, 0.4], [4.1, 0.2, 0.3], [5.3, 0.1, 0.2]], hit: 0.12, hitF: 2400, det: 6, len: 1.5 }, { rev: 0.2 }),

  // ---------------- plucks, guitars
  pluck: S('lead', 4, 0, 'short filtered synth pluck', { w: 'saw', n: 3, det: 9, width: 0.7, hold: false, len: 0.9, cut: 260, key: 1.2, env: 3.6, ed: 0.07, q: 1.2, a: 0.002, d: 0.2 }, { rel: 0.12, rev: 0.2, echo: 0.2 }),
  pluckIce: FM('lead', 5, -0.5, 'cold glass pluck', { r: 2, i: 1.4, id: 0.07, r2: 5.01, i2: 0.9, i2d: 0.03, d: 0.32, len: 1.8, det: 7, click: 0.12 }, { ring: true, rev: 0.4, echo: 0.35 }),
  pluckSoft: S('lead', 4, -1, 'mellow triangle pluck', { w: 'tri', hold: false, len: 1.1, cut: 900, key: 3, a: 0.003, d: 0.26, n: 2, det: 5, width: 0.6 }, { rel: 0.15, rev: 0.25, echo: 0.15 }),
  guitarTwang: G('lead', 4, -1, 'surf guitar, bridge pickup, dripping spring reverb', { t: 2.6, bright: 8200, pick: 12000, pos: 0.07, pickup: 0.075, eq: [[220, 0.9, 3], [2400, 0.8, 5]], drive: 1.9, lp: 5600, hp: 120, spring: 0.75, len: 2.2, noise: 0.25 }, { rel: 0.12, rev: 0.06 }),
  guitarBari: G('lead', 2, -1, 'low tremolo western/spy guitar', { t: 3, bright: 5200, pick: 7000, pos: 0.1, pickup: 0.1, eq: [[180, 0.9, 3], [1900, 0.8, 4]], drive: 1.7, lp: 4600, hp: 70, spring: 0.55, trem: [5.6, 0.45], len: 2.6, noise: 0.2 }, { rel: 0.15, rev: 0.1 }),
  guitarMute: G('lead', 3, -2, 'palm-muted chug / scratch', { t: 0.5, bright: 3800, pick: 8000, pos: 0.1, pickup: 0.11, mute: 0.05, eq: [[1300, 0.8, 4]], drive: 2, lp: 4800, hp: 110, len: 0.4, noise: 0.35 }, { rel: 0.03, rev: 0.06 }),
  guitarFuzz: G('lead', 3, -2, 'overdriven garage guitar', { t: 3.4, bright: 6500, pick: 9000, pos: 0.12, pickup: 0.13, eq: [[700, 0.7, 6]], drive: 9, lp: 3900, hp: 130, len: 2.2 }, { rel: 0.07, rev: 0.1 }),
  guitarNylon: G('lead', 4, -1, 'Spanish nylon guitar', { t: 1.5, bright: 3600, pick: 2600, pos: 0.2, body: WOOD, bodyMix: 0.35, len: 1.8 }, { rel: 0.12, rev: 0.2 }),
  guitarSteel: G('lead', 4, -1, 'strummed steel-string acoustic', { t: 2.2, bright: 8200, pick: 9000, pos: 0.16, body: WOOD, bodyMix: 0.3, dbl: 3, hp: 110, len: 1.9, noise: 0.12 }, { rel: 0.1, rev: 0.12 }),
  banjo: G('lead', 4, -2, 'five-string banjo', { t: 0.75, bright: 8000, pick: 14000, pos: 0.06, body: [[310, 1, 0.05], [640, 1, 0.04], [1100, 0.7, 0.03]], bodyMix: 0.45, hp: 200, len: 0.9, noise: 0.25 }, { rel: 0.08, rev: 0.1 }),
  sitar: G('lead', 4, -2, 'buzzing sitar', { t: 2.4, bright: 12000, pick: 15000, pos: 0.04, pickup: 0.33, drive: 3.5, eq: [[2900, 1, 5]], hp: 180, len: 2.2 }, { rel: 0.2, rev: 0.2 }),

  // ---------------- leads and winds
  lead: S('lead', 4, -1, 'fat analogue lead with late vibrato', { w: 'saw', n: 3, det: 8, width: 0.3, cut: 900, key: 3, env: 1.6, ed: 0.3, q: 1.2, a: 0.006, d: 0.5, s: 0.8, vib: 14, vibDelay: 0.5, scoop: -60 }, { rel: 0.1, rev: 0.2, echo: 0.2, mono: true }),
  leadSquare: S('lead', 4, -2, 'hollow square lead', { w: 'square', pwm: 0.12, cut: 1500, key: 3, q: 0.9, a: 0.005, s: 0.85, vib: 16, vibDelay: 0.5 }, { rel: 0.08, rev: 0.2, echo: 0.2, mono: true }),
  chip: S('lead', 5, -4, '8-bit pulse wave', { w: 'square', pw: 0.25, a: 0.001, d: 0.12, s: 0.55 }, { rel: 0.02, rev: 0.05 }),
  supersaw: S('lead', 4, 0, 'huge trance/festival saw stack', { w: 'saw', n: 7, det: 22, width: 1, cut: 5200, key: 3, poles: 2, env: 0.8, ed: 0.3, sub: 0.2, a: 0.005, d: 0.5, s: 0.85, hp: 130 }, { rel: 0.18, rev: 0.25, echo: 0.1 }),
  stab: S('lead', 4, 0, 'rave chord stab', { w: 'saw', n: 5, det: 16, width: 0.9, hold: false, len: 0.8, cut: 500, key: 1.5, env: 3, ed: 0.1, q: 1.4, a: 0.002, d: 0.17, hp: 150, drive: 1.2 }, { rel: 0.12, rev: 0.25, echo: 0.2 }),
  theremin: S('lead', 5, -2, 'wobbling sci-fi theremin', { w: 'tri', cut: 1800, key: 1, vib: 45, vibHz: 6, vibDelay: 0.2, a: 0.07, s: 1, scoop: -120, scoopT: 0.07 }, { rel: 0.18, rev: 0.35, echo: 0.1, mono: true }),
  whistle: S('lead', 5, -2, 'human whistling', { w: 'sine', vib: 26, vibHz: 5.6, vibDelay: 0.35, a: 0.035, s: 1, scoop: -110, scoopT: 0.035, air: 0.12 }, { rel: 0.09, rev: 0.3, echo: 0.08, mono: true }),
  flute: S('lead', 5, -2, 'breathy flute', { w: 'tri', cut: 1400, key: 2, poles: 2, vib: 14, vibHz: 5, vibDelay: 0.4, a: 0.05, s: 0.95, air: 0.16 }, { rel: 0.1, rev: 0.25, mono: true }),
  harmonica: S('lead', 5, -2, 'wailing harmonica', { w: 'square', pw: 0.3, n: 2, det: 5, width: 0.1, cut: 2600, poles: 2, eq: [[1900, 1.4, 8], [700, 1, 3]], hp: 300, vib: 12, vibHz: 5.8, a: 0.04, s: 0.95, scoop: -90, scoopT: 0.05, air: 0.04 }, { rel: 0.08, rev: 0.2, mono: true }),
  brass: S('lead', 4, -0.5, 'brass section stab', { w: 'saw', n: 5, det: 9, width: 0.6, cut: 320, key: 2, env: 2.6, ea: 0.035, ed: 0.22, q: 0.9, a: 0.012, d: 0.25, s: 0.75, scoop: -70, scoopT: 0.025, eq: [[1150, 1.1, 4]], drive: 1.3, vib: 5 }, { rel: 0.07, rev: 0.16 }),
  trumpet: S('lead', 5, -1.5, 'solo trumpet', { w: 'saw', cut: 700, key: 2.5, env: 1.5, ea: 0.03, ed: 0.4, q: 1, a: 0.018, d: 0.3, s: 0.85, vib: 13, vibDelay: 0.4, scoop: -50, eq: [[1500, 1.3, 6]] }, { rel: 0.07, rev: 0.2, mono: true }),
  horns: S('pad', 3, -1, 'low, dark, sustained French horns / tubas', { w: 'saw', n: 4, det: 7, width: 0.6, cut: 260, key: 1.6, env: 1.2, ea: 0.12, ed: 0.6, a: 0.06, s: 0.9, eq: [[480, 1, 4]] }, { rel: 0.16, rev: 0.3 }),

  // ---------------- pads
  pad: S('pad', 4, -2, 'warm analogue pad', { w: 'saw', n: 6, det: 11, width: 1, cut: 650, key: 1, env: 0.8, ea: 0.6, ed: 0.8, a: 0.35, s: 1 }, { rel: 0.7, rev: 0.35 }),
  padDark: S('pad', 3, -2, 'deep, slow, dark pad', { w: 'saw', n: 6, det: 15, width: 1, cut: 240, key: 0.8, q: 1.1, sub: 0.4, oct: 0, a: 0.7, s: 1 }, { rel: 1.2, rev: 0.45 }),
  padIce: S('pad', 5, -2.5, 'frozen, airy shimmer', { w: 'tri', n: 6, det: 14, width: 1, cut: 4200, key: 1, hp: 320, a: 0.9, s: 1, air: 0.1, airF: 5200 }, { rel: 1.4, rev: 0.6, echo: 0.15 }),
  padBright: S('pad', 4, -3, 'glossy 80s poly synth', { w: 'square', pwm: 0.3, n: 4, det: 9, width: 1, cut: 2100, key: 1, env: 1, ed: 0.5, poles: 2, a: 0.06, d: 1, s: 0.8, hp: 140 }, { rel: 0.5, rev: 0.3 }),
  strings: S('pad', 4, -2, 'string section', { w: 'saw', n: 8, det: 10, width: 1, cut: 2600, key: 1, poles: 2, vib: 11, vibHz: 5.4, a: 0.16, s: 1, hp: 150, eq: [[420, 1, 3], [2600, 1, 2]] }, { rel: 0.3, rev: 0.35 }),
  stringsShort: S('pad', 4, -1, 'staccato strings', { w: 'saw', n: 7, det: 9, width: 0.9, hold: false, len: 0.6, cut: 3000, key: 1, poles: 2, a: 0.014, d: 0.11, hp: 150, eq: [[420, 1, 3]] }, { rel: 0.12, rev: 0.3 }),
  choir: S('pad', 4, -2, 'choir, "aah"', { w: 'saw', n: 7, det: 14, width: 1, vib: 17, vibHz: 5, vibDelay: 0.3, formant: AH, air: 0.02, a: 0.22, s: 1 }, { rel: 0.4, rev: 0.45 }),
  choirLow: S('pad', 3, -2, 'monks, "ooh"', { w: 'saw', n: 6, det: 12, width: 1, vib: 12, vibHz: 4.6, formant: OO, air: 0.02, a: 0.3, s: 1 }, { rel: 0.5, rev: 0.5 }),

  // ---------------- effects (pitch is ignored unless noted)
  riser: { fam: 'fx', oct: 4, g: -5, rev: 0.3, rel: 0.05, about: '4-second noise riser: place it so it ends on the drop', r: (sr, _m, rng) => { const chs = [0, 1].map(() => { const o = buf(sr, 4), s = new Svf(sr, 300, 2.5); for (let i = 0; i < o.length; i++) { const t = i / o.length; if ((i & 31) === 0) s.set(250 * 2 ** (t * 5), 2.2); s.run(rng.b()); o[i] = s.bp * t * t * t; } return o; }); fadeEnds(chs, sr, 25); return { ch: chs }; } },
  fall: { fam: 'fx', oct: 4, g: -5, rev: 0.4, rel: 0.3, ring: true, about: 'noise downlifter after a drop', r: (sr, _m, rng) => { const chs = [0, 1].map(() => { const o = buf(sr, 3), s = new Svf(sr, 300, 2); for (let i = 0; i < o.length; i++) { const t = i / o.length; if ((i & 31) === 0) s.set(6500 * 2 ** (-t * 5.5), 1.4); s.run(rng.b()); o[i] = s.bp * (1 - t) ** 2.5; } return o; }); return { ch: chs }; } },
  impact: { fam: 'fx', oct: 4, g: 0, rev: 0.5, ring: true, duck: 0, about: 'cinematic boom', r: (sr, _m, rng) => room(sr, rng, one(sr, 2.2, (o) => { thump(o, sr, 0, 130, 34, 0.07, 2.4, 1); burst(o, sr, 0, rng, { f: 500, q: 0.5, t60: 0.5, amp: 0.8, f2: 120 }); burst(o, sr, 0, rng, { f: 3000, t60: 0.08, amp: 0.5 }); drive(o, 1.9); }), 0.8, 0.9, 1800) },
  sonar: { fam: 'fx', oct: 5, g: -3, rev: 0.6, echo: 0.5, ring: true, about: 'submarine ping (takes notes)', r: (sr, m, rng) => { const f = mtof(m); return { ch: [0, 1].map((k) => { const o = buf(sr, 2.4); ping(o, sr, 0, f * (k ? 1.0015 : 0.9985), 1, 1.9); ping(o, sr, 0, f * 2.003, 0.12, 0.7); ping(o, sr, 0.0, f * 1.5, 0.05, 1.1); for (let i = 0; i < sr * 0.006; i++) o[i] *= i / (sr * 0.006); fadeEnds([o], sr, 60); return o; }) }; } },
  bubbles: { fam: 'fx', oct: 4, g: -6, rev: 0.4, echo: 0.2, ring: true, vars: 3, about: 'a cluster of rising bubbles', r: (sr, _m, rng) => { const chs = [buf(sr, 1.4), buf(sr, 1.4)]; for (let k = 0; k < 11; k++) { const t0 = rng.u() * 1.1, f = rng.range(380, 1500), x = rng.u(), n = Math.round(rng.range(0.04, 0.09) * sr), s = Math.round(t0 * sr); let ph = 0; for (let i = 0; i < n; i++) { const u = i / n; ph += (TAU * f * (1 + u * 0.9)) / sr; const y = Math.sin(ph) * Math.sin(Math.PI * Math.min(1, u * 6) / 2) * (1 - u) * 0.5; chs[0][s + i] += y * x; chs[1][s + i] += y * (1 - x); } } return { ch: chs }; } },
  whip: { fam: 'fx', oct: 4, g: -2, rev: 0.4, ring: true, duck: 0, about: 'whip crack', r: (sr, _m, rng) => room(sr, rng, one(sr, 0.5, (o) => { burst(o, sr, 0, rng, { f: 700, f2: 5200, q: 2.2, t60: 0.5, amp: 0.3, attack: 0.14 }); for (let i = Math.round(0.16 * sr); i < o.length; i++) o[i] *= 0.1; burst(o, sr, 0.16, rng, { f: 3400, q: 0.4, t60: 0.09, amp: 2.2 }); contact(o, sr, 0.16, 0.4, 14); }), 0.9, 0.6) },
  roar: { fam: 'fx', oct: 2, g: 0, rev: 0.5, ring: true, duck: 0, vars: 2, about: 'giant monster roar', r: (sr, _m, rng) => { const chs = [0, 1].map((k) => { const N = Math.ceil(2 * sr), o = new Float32Array(N); for (let v = 0; v < 5; v++) { let t = rng.u(); const b = 62 * 1.21 ** v * rng.j(1, 0.04); let jit = 0; for (let i = 0; i < N; i++) { const u = i / N; if ((i & 63) === 0) jit = jit * 0.93 + rng.b() * 0.07; const f = b * (0.75 + 1.1 * Math.sin(Math.PI * u ** 0.6) ** 1.3) * (1 + jit * 1.2), dt = f / sr; t += dt; if (t >= 1) t -= 1; o[i] += osc('saw', t, dt) * 0.3 * (0.7 + 0.3 * Math.sin(TAU * 27 * i / sr + v)); } } const a = new Svf(sr, 500, 2.2), c = new Svf(sr, 1100, 2.5); for (let i = 0; i < N; i++) { const u = i / N, m = Math.sin(Math.PI * u ** 0.7); if ((i & 31) === 0) { a.set(330 + 560 * m, 2); c.set(900 + 1100 * m, 2.6); } const x = o[i] + rng.b() * 0.5 * m; a.run(x); c.run(x); o[i] = (a.bp + c.bp * 0.6 + a.lp * 0.4) * Math.min(1, u * 14) * (1 - u) ** 0.8; } drive(o, 2.4); return o; }); fadeEnds(chs, sr, 80); return { ch: chs }; } },
  wind: { fam: 'fx', oct: 4, g: -8, rev: 0.4, rel: 1.5, about: 'howling air, sustained', r: (sr, _m, rng) => { const chs = [0, 1].map((k) => { const o = buf(sr, 7), s = new Svf(sr, 500, 4), h = new Svf(sr, 300, 0.7); for (let i = 0; i < o.length; i++) { if ((i & 63) === 0) s.set(520 * 2 ** (0.9 * Math.sin(TAU * i / sr / 6 + k) + 0.3 * Math.sin(TAU * i / sr / 2 + k * 2)), 4.5); const x = rng.b(); s.run(x); h.run(x); o[i] = (s.bp + h.lp * 0.12) * Math.min(1, i / sr / 0.8); } return o; }); return makeLoop(chs, sr, 1, 7, 100, false); } },
  vinyl: { fam: 'fx', oct: 4, g: -14, rev: 0, rel: 0.2, duck: 0, about: 'record crackle, sustained', r: (sr, _m, rng) => { const chs = [0, 1].map(() => { const o = buf(sr, 5); for (let i = 0; i < o.length; i++) o[i] = rng.b() * 0.012; for (let k = 0; k < 90; k++) burst(o, sr, rng.u() * 4.95, rng, { f: rng.range(1500, 6000), q: 1.5, t60: 0.004, amp: rng.u() ** 3 * 1.6 }); return o; }); return makeLoop(chs, sr, 1, 5, 100, false); } },
};

/** Names people (and models) are likely to try. */
export const ALIASES: Record<string, string> = {
  bassdrum: 'kick', bd: 'kick', kick808: 'kickDeep', '808': 'kickDeep', subkick: 'kickDeep', kickfunk: 'kickRock', kickacoustic: 'kickRock', sd: 'snare', snarefunk: 'snareRock', snareacoustic: 'snareRock', rimshot: 'rim',
  hihat: 'hat', hats: 'hat', hh: 'hat', closedhat: 'hat', hatclosed: 'hat', openhat: 'hatOpen', hihatopen: 'hatOpen', ohat: 'hatOpen', hatacoustic: 'hatRock', tom: 'tomMid', toms: 'tomMid', tomlo: 'tomLow', tomhi: 'tomHigh', floortom: 'tomLow',
  tamb: 'tambourine', conga: 'congaLow', congas: 'congaLow', bongos: 'bongo', brushes: 'brush', claves: 'clave', hooves: 'clipClop', clipclop: 'clipClop', block: 'woodblock',
  sub: 'bassSub', subbass: 'bassSub', synthbass: 'bass', basssynth: 'bass', acid: 'bassAcid', '303': 'bassAcid', reese: 'bassReese', upright: 'bassUpright', doublebass: 'bassUpright', walkingbass: 'bassUpright', electricbass: 'bassFinger', slapbass: 'bassSlap', fingerbass: 'bassFinger', pickbass: 'bassPick', fmbass: 'bassFm',
  uprightpiano: 'piano', honkytonkpiano: 'honkytonk', saloonpiano: 'honkytonk', rhodes: 'epiano', electricpiano: 'epiano', clavinet: 'clav', hammond: 'organ', churchorgan: 'organSoft', carousel: 'calliope', xylophone: 'marimba', vibraphone: 'vibes', glockenspiel: 'glock', chime: 'chimes', bell: 'bells', tubularbells: 'churchBell', celesta: 'musicbox',
  guitar: 'guitarTwang', twang: 'guitarTwang', surfguitar: 'guitarTwang', baritoneguitar: 'guitarBari', spyguitar: 'guitarBari', acousticguitar: 'guitarSteel', distguitar: 'guitarFuzz', powerchord: 'guitarFuzz', mutedguitar: 'guitarMute', ice: 'pluckIce', icypluck: 'pluckIce', glass: 'pluckIce',
  sawlead: 'lead', synthlead: 'lead', squarelead: 'leadSquare', square: 'chip', pulse: 'chip', brassstab: 'brass', saxes: 'brass', horn: 'horns', tuba: 'horns', stringsection: 'strings', violins: 'strings', pizzicato: 'stringsShort', staccato: 'stringsShort', voices: 'choir', vox: 'choir', monks: 'choirLow',
  warmpad: 'pad', darkpad: 'padDark', icepad: 'padIce', shimmer: 'padIce', noise: 'riser', sweep: 'riser', uplifter: 'riser', downlifter: 'fall', boom: 'impact', hit: 'impact', ping: 'sonar', bubble: 'bubbles', growl: 'roar', crackle: 'vinyl',
};
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const BY_NORM = new Map(Object.keys(INSTRUMENTS).map((k) => [norm(k), k]));
/** Resolve a name, forgiving case, spacing and synonyms. null if nothing is even close. */
export function findInst(name: unknown): string | null {
  const n = norm(String(name ?? '')); if (!n) return null;
  const hitName = BY_NORM.get(n) ?? ALIASES[n]; if (hitName) return hitName;
  for (const [k, v] of BY_NORM) if (n.startsWith(k) || k.startsWith(n)) return v;
  for (const w of ['kick', 'snare', 'clap', 'hat', 'tom', 'bass', 'piano', 'organ', 'guitar', 'brass', 'string', 'choir', 'bell', 'pad', 'pluck', 'lead', 'drum']) if (n.includes(w)) return w === 'drum' ? 'tomMid' : BY_NORM.get(w) ?? ALIASES[w] ?? BY_NORM.get(w + 's') ?? null;
  return null;
}

/** Render one note, levelled so that every instrument at gain 1 is about equally loud. */
export function renderNote(sr: number, name: string, midi: number, v: number): Sample {
  const ins = INSTRUMENTS[name]; const rng = new Rng(hash(name) + midi * 977 + v * 7919);
  const s = ins.r(sr, midi, rng);
  for (const c of s.ch) for (let i = 0; i < c.length; i++) if (!Number.isFinite(c[i])) c[i] = 0;
  const pk = peakOf(s.ch) || 1, l = loudness(s.ch.map((c) => c.subarray(0, Math.round(sr * 1.5))), sr, 0.15) || 1;
  const k = ins.fam === 'drum' ? (0.8 * db(ins.g)) / pk : Math.min((0.2 * db(ins.g)) / l, 0.95 / pk); scale(s.ch, k);
  // mean weighted energy per second of sound, used to level whole tracks
  s.energy = (l * k) ** 2 * Math.min(1, s.ch[0].length / (0.15 * sr));
  return s;
}
