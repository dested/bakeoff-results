/** Drum kit and percussion, rendered with a few variants each so repeated hits never sound identical. */
import { SR, TAU, buf, burst, drive, fade, filt, modal, noise, peak, rng, scale, sweep, trim, type Mode, type Rng, type Sample } from './dsp';

/** many inharmonic partials: cymbals and other sheet metal */
function metal(r: Rng, n: number, lo: number, hi: number, t0: number, t1: number, tilt: number): Mode[] {
  return Array.from({ length: n }, (_, i) => {
    const u = (i + r()) / n, f = lo * Math.pow(hi / lo, u);
    return { f, a: (0.5 + r() * 0.8) * Math.pow(f / lo, -tilt), t: t1 + (t0 - t1) * Math.pow(1 - u, 1.5) * (0.6 + r() * 0.8), ph: r() * TAU };
  });
}
function tom(r: Rng, f: number, t: number, skin: number) {
  const x = buf(t * 1.1);
  modal(x, [{ f, a: 1, t }, { f: f * 1.52, a: 0.4, t: t * 0.5 }, { f: f * 2.05, a: 0.22, t: t * 0.32 }, { f: f * 2.62, a: 0.1, t: t * 0.2 }], 0, u => 1 + 0.28 * Math.exp(-u / 0.035));
  burst(x, r, { len: 0.05, a: 0.55 * skin, type: 'lp', f: 900 }); burst(x, r, { len: 0.01, a: 0.5 * skin, type: 'bp', f: 2300, q: 0.7 });
  return x;
}
interface DrumInfo { level: number; variants: number; choke?: string; render: (r: Rng, v: number) => Float32Array }
const K = (level: number, variants: number, render: DrumInfo['render'], choke?: string): DrumInfo => ({ level, variants, render, choke });

export const DRUMS: Record<string, DrumInfo> = {
  kick: K(0.85, 2, r => {
    const x = buf(0.5);
    modal(x, [{ f: 53, a: 1, t: 0.42 }, { f: 92, a: 0.4, t: 0.2 }, { f: 168, a: 0.14, t: 0.09 }], 0, t => 1 + 1.5 * Math.exp(-t / 0.018));
    burst(x, r, { len: 0.016, a: 0.7, type: 'bp', f: 2600, q: 0.6 }); burst(x, r, { len: 0.05, a: 0.5, type: 'lp', f: 420 });
    return drive(filt(x, 'peak', 330, 1, -5), 1.25);
  }),
  kick808: K(0.9, 1, r => {
    const x = buf(0.9); modal(x, [{ f: 48, a: 1, t: 0.85 }], 0, t => 1 + 2.2 * Math.exp(-t / 0.02)); burst(x, r, { len: 0.006, a: 0.4, type: 'lp', f: 3000 }); return drive(x, 1.4);
  }),
  snare: K(0.72, 4, (r, v) => {
    const x = buf(0.36), k = 1 + (v - 1.5) * 0.012;
    modal(x, [{ f: 186 * k, a: 0.85, t: 0.17 }, { f: 331 * k, a: 0.5, t: 0.11 }, { f: 515 * k, a: 0.18, t: 0.07 }], 0, t => 1 + 0.2 * Math.exp(-t / 0.012));
    burst(x, r, { len: 0.2, a: 0.62, type: 'bp', f: 3300, q: 0.45, hp: 900, lp: 8500 }); burst(x, r, { len: 0.02, a: 0.8, type: 'bp', f: 1800, q: 0.6 });
    return drive(x, 1.1);
  }),
  snareMachine: K(0.65, 2, r => { const x = buf(0.3); modal(x, [{ f: 190, a: 0.7, t: 0.12 }, { f: 290, a: 0.5, t: 0.09 }]); burst(x, r, { len: 0.2, a: 0.6, type: 'hp', f: 1500, lp: 9000 }); return x; }),
  rim: K(0.45, 3, (r, v) => { const x = buf(0.12), k = 1 + v * 0.015; modal(x, [{ f: 470 * k, a: 0.5, t: 0.06 }, { f: 1180 * k, a: 0.8, t: 0.045 }, { f: 1920 * k, a: 0.45, t: 0.03 }, { f: 3100 * k, a: 0.15, t: 0.02 }]); burst(x, r, { len: 0.006, a: 0.5, type: 'bp', f: 2500 }); return x; }),
  brush: K(0.34, 3, r => { const x = buf(0.32); burst(x, r, { len: 0.22, a: 0.6, attack: 0.018, type: 'bp', f: 3600, q: 0.4, lp: 8000 }); burst(x, r, { len: 0.04, a: 0.25, type: 'lp', f: 500 }); return x; }),
  clap: K(0.5, 3, r => { const x = buf(0.28); for (const t of [0, 0.011, 0.021, 0.03]) burst(x, r, { at: t + r() * 0.002, len: t < 0.03 ? 0.012 : 0.15, a: 0.8, type: 'bp', f: 1250, q: 1.1, hp: 500 }); return x; }),
  hat: K(0.3, 4, r => { const x = buf(0.11); modal(x, metal(r, 26, 3600, 13500, 0.05, 0.09, 0.15), 0); scale(x, 0.12); burst(x, r, { len: 0.06, a: 0.5, type: 'hp', f: 6500, lp: 12500 }); return filt(filt(x, 'hp', 4200), 'lp', 12000); }, 'hat'),
  pedalHat: K(0.18, 2, r => { const x = buf(0.1); modal(x, metal(r, 20, 2800, 10000, 0.04, 0.06, 0.2), 0); scale(x, 0.12); burst(x, r, { len: 0.035, a: 0.5, type: 'bp', f: 5000, q: 0.5 }); return x; }, 'hat'),
  openHat: K(0.3, 2, r => { const x = buf(0.6); modal(x, metal(r, 34, 3200, 13000, 0.5, 0.35, 0.15), 0); scale(x, 0.1); burst(x, r, { len: 0.45, a: 0.4, type: 'hp', f: 6000, lp: 12000 }); return filt(filt(x, 'hp', 3600), 'lp', 12000); }, 'hat'),
  ride: K(0.34, 3, r => { const x = buf(1.3); modal(x, metal(r, 40, 420, 10500, 0.9, 0.7, 0.05), 0); scale(x, 0.05); modal(x, [{ f: 3150, a: 0.3, t: 0.3 }, { f: 4480, a: 0.22, t: 0.24 }, { f: 5900, a: 0.16, t: 0.2 }]); burst(x, r, { len: 0.012, a: 0.5, type: 'bp', f: 5200, q: 0.7 }); return filt(filt(x, 'hp', 600), 'lp', 10500); }),
  rideBell: K(0.3, 2, r => { const x = buf(1.2); modal(x, [{ f: 830, a: 0.6, t: 1 }, { f: 1490, a: 0.6, t: 0.9 }, { f: 2310, a: 0.4, t: 0.7 }, { f: 3620, a: 0.25, t: 0.5 }]); modal(x, metal(r, 20, 1200, 9000, 0.7, 0.4, 0.1).map(m => ({ ...m, a: m.a * 0.04 }))); burst(x, r, { len: 0.006, a: 0.3, type: 'bp', f: 4000 }); return x; }),
  crash: K(0.5, 2, r => {
    const x = buf(2.4); modal(x, metal(r, 70, 330, 12000, 1.6, 1.5, 0.05), 0); scale(x, 0.06);
    const n = noise(x.length, r); filt(n, 'hp', 2600); sweep(n, t => 3500 + 8500 * Math.exp(-t / 0.5), 0.6); for (let i = 0; i < n.length; i++) x[i] += n[i] * 0.3 * Math.exp((-i / SR) * 3.2);
    return fade(filt(x, 'lp', 11000), 0.002, 0.1);
  }),
  swell: K(0.4, 1, r => { const x = buf(1.9), n = noise(x.length, r); modal(x, metal(r, 50, 400, 9000, 9, 9, 0.1), 0); scale(x, 0.05); filt(n, 'bp', 4500, 0.4); for (let i = 0; i < n.length; i++) { const u = i / SR / 1.75; x[i] = (x[i] + n[i] * 0.4) * (u < 1 ? Math.pow(u, 2.6) : Math.exp((1 - u) * 30)); } return filt(x, 'lp', 9500); }),
  tomLow: K(0.85, 2, r => tom(r, 84, 0.62, 0.5)),
  tomMid: K(0.8, 2, r => tom(r, 122, 0.5, 0.55)),
  tomHigh: K(0.75, 2, r => tom(r, 172, 0.4, 0.6)),
  taiko: K(0.95, 3, (r, v) => {
    const x = buf(1.3), f = 63 * (1 + (v - 1) * 0.02);
    modal(x, [{ f, a: 1, t: 1.05 }, { f: f * 1.59, a: 0.55, t: 0.6 }, { f: f * 2.14, a: 0.35, t: 0.42 }, { f: f * 2.65, a: 0.25, t: 0.3 }, { f: f * 3.5, a: 0.13, t: 0.2 }, { f: f * 4.6, a: 0.08, t: 0.12 }], 0, t => 1 + 0.35 * Math.exp(-t / 0.03));
    burst(x, r, { len: 0.06, a: 0.8, type: 'lp', f: 700 }); burst(x, r, { len: 0.016, a: 0.5, type: 'bp', f: 1500, q: 0.7 });
    return drive(x, 1.1);
  }),
  taikoRim: K(0.5, 2, r => { const x = buf(0.2); modal(x, [{ f: 620, a: 0.6, t: 0.09 }, { f: 1050, a: 0.6, t: 0.07 }, { f: 1730, a: 0.3, t: 0.05 }]); burst(x, r, { len: 0.01, a: 0.5, type: 'bp', f: 1900 }); return x; }),
  tambourine: K(0.3, 3, r => { const x = buf(0.3); for (let k = 0; k < 5; k++) burst(x, r, { at: r() * 0.028, len: 0.05 + r() * 0.1, a: 0.35, type: 'bp', f: 6500 + r() * 3500, q: 1.6 }); modal(x, metal(r, 14, 4200, 11000, 0.2, 0.12, 0).map(m => ({ ...m, a: m.a * 0.05 }))); return filt(x, 'hp', 3000); }),
  shaker: K(0.2, 4, r => { const x = buf(0.14); burst(x, r, { len: 0.07, a: 0.7, attack: 0.02, type: 'bp', f: 6200, q: 0.7, lp: 10000 }); return x; }),
  cowbell: K(0.35, 2, r => { const x = buf(0.4); modal(x, [{ f: 562, a: 0.7, t: 0.28 }, { f: 845, a: 0.7, t: 0.22 }, { f: 1620, a: 0.2, t: 0.1 }, { f: 2480, a: 0.1, t: 0.07 }]); burst(x, r, { len: 0.006, a: 0.3, type: 'bp', f: 2200 }); return x; }),
  woodblock: K(0.45, 3, (r, v) => { const x = buf(0.14), k = v === 1 ? 0.8 : 1; modal(x, [{ f: 880 * k, a: 1, t: 0.07 }, { f: 1490 * k, a: 0.35, t: 0.04 }, { f: 2600 * k, a: 0.12, t: 0.025 }]); burst(x, r, { len: 0.005, a: 0.3, type: 'bp', f: 2000 }); return x; }),
  conga: K(0.6, 3, r => tom(r, 205, 0.3, 0.45)),
  bongo: K(0.55, 3, r => tom(r, 345, 0.2, 0.4)),
  triangle: K(0.18, 1, r => { const x = buf(1.6); modal(x, [{ f: 1850, a: 0.2, t: 1.4 }, { f: 4380, a: 0.6, t: 1.6 }, { f: 6100, a: 0.35, t: 1.2 }, { f: 9300, a: 0.2, t: 0.8 }]); burst(x, r, { len: 0.003, a: 0.2 }); return x; }),
  sleigh: K(0.2, 3, r => { const x = buf(0.35); for (let k = 0; k < 7; k++) modal(x, metal(r, 4, 3800, 9500, 0.16, 0.08, 0.1).map(m => ({ ...m, a: m.a * 0.2 })), r() * 0.05); return x; }),
  anvil: K(0.35, 2, r => { const x = buf(1.3); modal(x, [{ f: 590, a: 0.35, t: 0.7 }, { f: 1420, a: 0.7, t: 1 }, { f: 2350, a: 0.45, t: 0.8 }, { f: 3710, a: 0.25, t: 0.5 }, { f: 5480, a: 0.1, t: 0.25 }]); burst(x, r, { len: 0.005, a: 0.5, type: 'bp', f: 3000 }); return x; }),
  gong: K(0.6, 1, r => { const x = buf(4); modal(x, metal(r, 60, 78, 3600, 4.5, 1.4, 0.5), 0); fade(x, 0.02, 0.4); burst(x, r, { len: 0.08, a: 0.8, type: 'lp', f: 250 }); return x; }),
  /** one slow wave rolling in and out, 7 s */
  sea: K(0.34, 2, r => { const x = noise(Math.round(7 * SR), r); let b = 0; for (let i = 0; i < x.length; i++) { b = b * 0.985 + x[i] * 0.12; x[i] = b * 0.8 + x[i] * 0.2; } sweep(x, t => 260 + 2300 * Math.pow(Math.sin((Math.PI * Math.min(t, 7)) / 7), 3), 0.6); for (let i = 0; i < x.length; i++) x[i] *= Math.pow(Math.sin((Math.PI * i) / x.length), 1.6); return x; }),
  thunder: K(0.7, 2, r => {
    const x = noise(Math.round(4 * SR), r); sweep(x, t => 70 + 900 * Math.exp(-t / 0.35) + 90 * Math.sin(t * 5), 0.7); let g = 0, tgt = 1;
    for (let i = 0; i < x.length; i++) { if (i % 2400 === 0) tgt = 0.35 + r() * 0.9; g += (tgt - g) * 0.0006; x[i] *= g * Math.exp((-i / SR) * 1.25) * Math.min(1, i / 400); }
    return fade(x, 0, 0.5);
  }),
};

export function renderDrum(name: string, v: number): Sample {
  const d = DRUMS[name] ?? DRUMS.rim, x = d.render(rng(v * 101 + name.length * 37 + name.charCodeAt(0)), v);
  scale(x, d.level / Math.max(1e-6, peak(x)));
  return { ch: [trim(x)] };
}
