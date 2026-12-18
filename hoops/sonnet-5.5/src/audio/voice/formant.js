// Klatt-style formant synthesiser core (pure JS, no WebAudio): glottal pulse source -> cascade of formant resonators (+ nasal
// anti-resonance) for voiced sound, plus a parallel noise-resonator branch for frication and plosive bursts.
// Parameters arrive as piecewise-linear tracks sampled every HOP samples. Deterministic (seeded noise).

export const SR = 22050;
const HOP = 24;
const TWO_PI = Math.PI * 2;

// ---- parameter tracks ---------------------------------------------------------------------------------------------------
export const CHANNELS = ['F1', 'F2', 'F3', 'B1', 'B2', 'B3', 'AV', 'AH', 'AF', 'FC', 'FBW', 'NAS', 'NZ', 'LP', 'F0'];
export const DEFAULTS = { F1: 500, F2: 1500, F3: 2500, B1: 70, B2: 110, B3: 170, AV: 0, AH: 0, AF: 0, FC: 5000, FBW: 3000, NAS: 0, NZ: 1000, LP: 0.95, F0: 110 };

export class Track {
  constructor() {
    this.ch = {};
    for (const c of CHANNELS) this.ch[c] = [{ t: 0, v: DEFAULTS[c] }];
  }
  valueAt(c, t) {
    const a = this.ch[c];
    if (t <= a[0].t) return a[0].v;
    for (let i = a.length - 1; i >= 0; i--) {
      if (a[i].t <= t) {
        if (i === a.length - 1) return a[i].v;
        const k = (t - a[i].t) / (a[i + 1].t - a[i].t || 1e-9);
        return a[i].v + (a[i + 1].v - a[i].v) * Math.min(1, Math.max(0, k));
      }
    }
    return a[0].v;
  }
  /** From time ts, ramp channel c to `target` over `ramp` seconds (holding its value until ts). Later keys are discarded. */
  go(c, ts, ramp, target) {
    const a = this.ch[c];
    const v = this.valueAt(c, ts);
    while (a.length > 1 && a[a.length - 1].t >= ts) a.pop();
    if (a[a.length - 1].t < ts) a.push({ t: ts, v });
    else a[a.length - 1] = { t: ts, v };
    a.push({ t: ts + Math.max(ramp, 0.0005), v: target });
  }
  /** Direct key (used by the pitch track). */
  key(c, t, v) { this.ch[c].push({ t, v }); }
}

// ---- glottal pulse table: derivative of a Rosenberg flow pulse (sharp closing spike) ------------------------------------------
const GT = 2048;
const glot = new Float32Array(GT + 1);
(function buildGlottis() {
  const TP = 0.42, TN = 0.13;
  let peak = 0;
  for (let i = 0; i <= GT; i++) {
    const p = i / GT;
    let d = 0;
    if (p < TP) d = ((0.5 * Math.PI) / TP) * Math.sin((Math.PI * p) / TP);
    else if (p < TP + TN) d = -((0.5 * Math.PI) / TN) * Math.sin((0.5 * Math.PI * (p - TP)) / TN);
    glot[i] = d;
    peak = Math.max(peak, Math.abs(d));
  }
  for (let i = 0; i <= GT; i++) glot[i] /= peak;
})();

// Resonator coefficients (Klatt): y[n] = A x[n] + B y[n-1] + C y[n-2]
function resCoef(f, bw, out) {
  const C = -Math.exp((-TWO_PI * bw) / SR);
  const B = 2 * Math.exp((-Math.PI * bw) / SR) * Math.cos((TWO_PI * f) / SR);
  out[0] = 1 - B - C; out[1] = B; out[2] = C;
}

/**
 * Render a track to samples.
 * @param {Track} track
 * @param {number} dur seconds
 * @param {{seed?:number, vt?:number, gv?:number}} o  vt = vocal tract length factor applied to F4/F5, gv = voiced gain
 */
export function* synthesizeIter(track, dur, o = {}) {
  const N = Math.ceil(dur * SR);
  const out = new Float32Array(N);
  const vt = o.vt ?? 1;
  const gv = o.gv ?? 1;
  const fg = o.fg ?? 1;
  const pre = o.pre ?? 0;           // output pre-emphasis (brightness)
  let yprev = 0;
  let rs = (o.seed ?? 12345) >>> 0 || 1;
  const rnd = () => { rs ^= rs << 13; rs >>>= 0; rs ^= rs >>> 17; rs ^= rs << 5; rs >>>= 0; return rs / 2147483648 - 1; };
  const c1 = new Float64Array(3), c2 = new Float64Array(3), c3 = new Float64Array(3), c4 = new Float64Array(3), c5 = new Float64Array(3);
  const cn = new Float64Array(3), cf = new Float64Array(3), zz = new Float64Array(3);
  let a1 = 0, a2 = 0, b1 = 0, b2 = 0, d1 = 0, d2 = 0, e1 = 0, e2 = 0, g1 = 0, g2 = 0; // cascade states F1..F5
  let n1 = 0, n2 = 0;     // nasal pole
  let z1 = 0, z2 = 0;     // nasal zero input history
  let f1s = 0, f2s = 0, f3s = 0, f4s = 0, nprev = 0;   // frication: two cascaded resonators after a first difference
  let lpS = 0;
  let ph = 0, jit = 1;
  const t = track;
  let frames = 0;
  for (let s = 0; s < N; s += HOP) {
    if ((++frames & 127) === 0) yield;           // time slicing: ~3000 samples (about 0.4 ms) per slice
    const tt = s / SR;
    const F1 = t.valueAt('F1', tt) , F2 = t.valueAt('F2', tt), F3 = t.valueAt('F3', tt);
    const B1 = t.valueAt('B1', tt), B2 = t.valueAt('B2', tt), B3 = t.valueAt('B3', tt);
    const AV = t.valueAt('AV', tt), AH = t.valueAt('AH', tt), AF = t.valueAt('AF', tt);
    const FC = t.valueAt('FC', tt), FBW = t.valueAt('FBW', tt);
    const NAS = t.valueAt('NAS', tt), NZ = t.valueAt('NZ', tt), LP = t.valueAt('LP', tt);
    const F0 = t.valueAt('F0', tt);
    resCoef(F1, B1, c1); resCoef(F2, B2, c2); resCoef(F3, B3, c3);
    resCoef(Math.max(F3 + 700, 3400 * vt), 260, c4); resCoef(4500 * vt, 380, c5);
    resCoef(270, 110, cn);
    resCoef(FC, FBW, cf);
    // anti-resonator (nasal zero): y = A' x + B' x1 + C' x2 with A' = 1/A, B' = -B/A, C' = -C/A
    let za = 1, zb = 0, zc = 0;
    if (NAS > 0.01) {
      resCoef(NZ, 120, zz);
      za = 1 / zz[0]; zb = -zz[1] / zz[0]; zc = -zz[2] / zz[0];
      // normalise to unity DC gain
      const dc = za + zb + zc; za /= dc; zb /= dc; zc /= dc;
    }
    // noise gain compensation so AF is roughly an RMS level regardless of bandwidth
    const fricGain = AF * Math.sqrt((SR / 2) / Math.max(FBW, 300)) * 0.4 * fg;
    const end = Math.min(N, s + HOP);
    const df = F0 / SR;
    for (let i = s; i < end; i++) {
      ph += df * jit;
      if (ph >= 1) { ph -= 1; jit = 1 + rnd() * 0.004; }
      const gi = ph * GT, gj = gi | 0;
      const gl = glot[gj] + (glot[gj + 1] - glot[gj]) * (gi - gj);
      lpS += LP * (gl - lpS);
      const noise = rnd();
      let x = lpS * AV * 1.6 + noise * AH * 0.5;
      if (NAS > 0.01) {
        const y = za * x + zb * z1 + zc * z2; z2 = z1; z1 = x;
        x = x + NAS * (y - x);
        const pn = cn[0] * x + cn[1] * n1 + cn[2] * n2; n2 = n1; n1 = pn;
        x = x + NAS * 0.9 * pn;
      }
      const r1 = c1[0] * x + c1[1] * a1 + c1[2] * a2; a2 = a1; a1 = r1;
      const r2 = c2[0] * r1 + c2[1] * b1 + c2[2] * b2; b2 = b1; b1 = r2;
      const r3 = c3[0] * r2 + c3[1] * d1 + c3[2] * d2; d2 = d1; d1 = r3;
      const r4 = c4[0] * r3 + c4[1] * e1 + c4[2] * e2; e2 = e1; e1 = r4;
      const r5 = c5[0] * r4 + c5[1] * g1 + c5[2] * g2; g2 = g1; g1 = r5;
      let y = r5 * 0.7 * gv;
      if (AF > 0.0005) {
        // voiced fricatives: noise amplitude follows the glottal cycle
        const mod = AV > 0.05 ? 0.55 + 0.45 * Math.cos(TWO_PI * ph) : 1;
        const fx = (noise - nprev) * fricGain * mod; nprev = noise;      // first difference: +6 dB/oct, no low-frequency hiss
        const fa = cf[0] * fx + cf[1] * f1s + cf[2] * f2s; f2s = f1s; f1s = fa;
        const fr = cf[0] * fa + cf[1] * f3s + cf[2] * f4s; f4s = f3s; f3s = fr;
        y += fr * 0.9;
      }
      out[i] = y - pre * yprev; yprev = y;
    }
  }
  return out;
}

/** Synchronous convenience wrapper around synthesizeIter. */
export function synthesize(track, dur, o = {}) {
  const g = synthesizeIter(track, dur, o);
  let r;
  do r = g.next(); while (!r.done);
  return r.value;
}
