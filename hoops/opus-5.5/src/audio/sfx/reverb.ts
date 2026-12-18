// Generated impulse response for a big arena: early reflection cluster, long diffuse tail that
// darkens over time (air absorption), and two faint slap-back echoes from the far stands.

import { Rng, OnePole, Biquad, mk } from './dsp';

export function arenaIR(sr: number, r: Rng, seconds = 2.4, t60 = 2.2): [Float32Array, Float32Array] {
  const n = Math.round(sr * seconds);
  const chans: [Float32Array, Float32Array] = [new Float32Array(n), new Float32Array(n)];
  const pre = 0.022;
  for (let c = 0; c < 2; c++) {
    const b = chans[c];
    // early reflections (floor, glass, scorer's table, lower bowl)
    for (let k = 0; k < 18; k++) {
      const t = pre + Math.pow(r.next(), 1.3) * 0.12;
      const a = (r.chance(0.5) ? 1 : -1) * 0.55 * Math.exp(-(t - pre) / 0.07) * r.range(0.4, 1);
      const i = Math.round(t * sr);
      if (i + 2 < n) { b[i] += a; b[i + 1] += a * 0.5; b[i + 2] += a * 0.2; }
    }
    // diffuse tail
    const lp = new OnePole();
    const k60 = 6.9078 / t60;
    const start = Math.round((pre + 0.008) * sr);
    for (let i = start; i < n; i++) {
      const t = i / sr;
      if (((i - start) & 63) === 0) lp.set(sr, 1500 + 9500 * Math.exp(-(t - pre) / 0.45));
      const env = Math.exp(-k60 * (t - pre)) * Math.min(1, (t - pre) / 0.07);
      b[i] += lp.tick(r.bi()) * env * 0.32;
    }
    // slap-back from the far stands
    for (const [t, a] of [[0.27 + c * 0.021, 0.12], [0.43 + c * 0.034, 0.07]] as const) {
      const at = Math.round(t * sr);
      const e = mk(sr, 0.02);
      for (let i = 0; i < e.length; i++) e[i] = r.bi() * Math.exp(-i / (sr * 0.004));
      new Biquad().lp(sr, 2500).run(e);
      for (let i = 0; i < e.length && at + i < n; i++) b[at + i] += e[i] * a * 2;
    }
    // keep the boom out of the reverb (mix clarity)
    new Biquad().hp(sr, 160, 0.6).run(b);
    // fade the very end
    const fl = Math.round(0.2 * sr);
    for (let i = 0; i < fl; i++) b[n - fl + i] *= 1 - i / fl;
  }
  // energy-normalise (unit energy per channel)
  for (const b of chans) {
    let e = 0;
    for (let i = 0; i < n; i++) e += b[i] * b[i];
    const g = 1 / Math.sqrt(e);
    for (let i = 0; i < n; i++) b[i] *= g;
  }
  return chans;
}
