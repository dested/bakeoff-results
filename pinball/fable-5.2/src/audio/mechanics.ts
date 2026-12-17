// The machine itself: coils, steel, rubber and plywood. Each hit is modelled as a contact force
// (short = hard = bright) driving the resonances of what it hits, then the cabinet underneath.
import { Rng, Svf, TAU, buf, burst, contact, db, drive, fadeEnds, filt, hash, makeLoop, mix, osc, peakOf, ping, resonate, scale, thump, type Mode, type Sample } from './dsp';
import type { SoundKit } from './spec';

type F32 = Float32Array<ArrayBuffer>;

export const MECH_NAMES = [
  'flipperUp', 'flipperDown', 'bumper', 'sling', 'rubber', 'wood', 'metal', 'plastic', 'target', 'dropDown', 'dropReset', 'spinner', 'rollover', 'gate',
  'kickerIn', 'kickerOut', 'plungerPull', 'plungerRelease', 'autoLaunch', 'drain', 'ballDrop', 'ballBall', 'rampEnter', 'rampMade', 'magnet', 'knocker', 'nudge', 'coin',
] as const;
export type MechName = (typeof MECH_NAMES)[number];

/** Plywood box with a playfield in it, struck hard from inside. */
const CAB: Mode[] = [[61, 0.55, 0.12], [84, 0.95, 0.125], [112, 1, 0.11], [147, 0.85, 0.09], [189, 0.6, 0.075], [243, 0.5, 0.06], [321, 0.42, 0.05], [414, 0.34, 0.042], [547, 0.28, 0.034], [716, 0.22, 0.028], [941, 0.16, 0.022], [1290, 0.1, 0.016]];
/** Lacquered playfield tapped by a ball. */
const PF: Mode[] = [[118, 0.4, 0.07], [196, 0.6, 0.06], [305, 0.8, 0.05], [462, 1, 0.042], [688, 0.9, 0.034], [1010, 0.7, 0.026], [1480, 0.5, 0.019], [2150, 0.3, 0.013]];
const STEEL: Mode[] = [[1180, 0.5, 0.05], [1930, 0.8, 0.07], [2890, 1, 0.075], [4180, 0.8, 0.06], [5870, 0.6, 0.045], [8200, 0.35, 0.03]];
const POLY: Mode[] = [[410, 0.5, 0.035], [820, 1, 0.03], [1340, 0.9, 0.024], [2050, 0.6, 0.018], [3100, 0.35, 0.012]];
const WIRE: Mode[] = [[1640, 0.5, 0.14], [2730, 1, 0.2], [3920, 0.8, 0.17], [5480, 0.6, 0.12], [7350, 0.4, 0.08]];

interface C { sr: number; r: Rng; o: F32; s: number }
/** Detune a mode set a little so no two hits are the same. */
const jit = (c: C, m: Mode[], f = 1, t = 1, amt = 0.04): Mode[] => m.map(([a, b, d]) => [a * f * c.r.j(1, amt), b * c.r.j(1, 0.5), d * t * c.r.j(1, 0.2)]);
function hit(c: C, at: number, ms: number, amp: number, modes: Mode[], f = 1, t = 1) {
  const n = buf(c.sr, Math.min(c.o.length / c.sr - at, 0.02 + ms / 500)); contact(n, c.sr, 0, ms, amp);
  const force = new Float32Array(Math.max(1, Math.min(c.o.length - Math.round(at * c.sr), Math.round(c.sr * 0.45)))); force.set(n.subarray(0, Math.min(n.length, force.length)));
  mix(c.o, resonate(force, c.sr, jit(c, modes, f, t)), 1, Math.round(at * c.sr));
}
/** Hard mechanical click: broadband, over in 2-4 ms. */
const click = (c: C, at: number, amp: number, f = 3200, t = 0.006) => { burst(c.o, c.sr, at, c.r, { f, q: 0.45, t60: t, amp: amp * 1.6, attack: 0.0001 }); contact(c.o, c.sr, at, 0.12, amp * 2.2); };

/** Coil fires, plunger travels, slams into its stop; bracket rings, cabinet thumps. */
function coil(c: C, at: number, p: { pow: number; travel?: number; body?: number; clang?: number; click?: number; low?: number; t?: number }) {
  const { pow } = p, t1 = at + (p.travel ?? 0.005) * c.r.j(1, 0.15), hard = 0.45 + 0.55 * c.s;
  click(c, at, 0.14 * pow, 2400, 0.004);
  click(c, t1, (p.click ?? 0.6) * pow * hard, 3000 + 1400 * c.s);
  hit(c, t1, (2.3 - 1.1 * c.s) * c.r.j(1, 0.15), 0.95 * pow, CAB, p.body ?? 1, p.t ?? 1);
  hit(c, t1 + 0.0006, 0.55 * c.r.j(1, 0.2), 0.85 * pow * hard, PF, (p.body ?? 1) * 1.08, 1.15);
  burst(c.o, c.sr, t1, c.r, { f: 1150, q: 0.5, t60: 0.028, amp: 0.5 * pow * hard, attack: 0.0004 });
  hit(c, t1, 0.35, (p.clang ?? 0.22) * pow * hard, STEEL, 0.82, 0.8);
  thump(c.o, c.sr, t1, (p.low ?? 120) * c.r.j(1.9, 0.06), (p.low ?? 120) * c.r.j(0.82, 0.04), 0.011, 0.1 * (p.t ?? 1), 0.62 * pow, 0.0012);
}
const buzz = (c: C, at: number, secs: number, amp: number, hz = 120) => { const s = Math.round(at * c.sr), n = Math.round(secs * c.sr); for (let i = 0; i < n && s + i < c.o.length; i++) { const p = (TAU * hz * i) / c.sr, e = Math.min(1, i / 200) * Math.min(1, (n - i) / 400); c.o[s + i] += (Math.sin(p) + 0.6 * Math.sin(2 * p + 1) + 0.45 * Math.sin(3 * p) + 0.3 * Math.sin(5 * p) + 0.18 * Math.sin(9 * p)) * amp * e; } };
const relay = (c: C, at: number, amp: number) => { click(c, at, amp * 0.6, 4200, 0.004); hit(c, at, 0.25, amp * 0.5, POLY, 1.7, 0.6); click(c, at + 0.004 * c.r.j(1, 0.4), amp * 0.35, 5200, 0.003); };
/** Electromechanical score motor: cams and leaf switches chattering past. */
const motor = (c: C, at: number, secs: number, amp: number) => { buzz(c, at, secs, amp * 0.1, 60); for (let t = 0; t < secs; t += 0.021) relay(c, at + t * c.r.j(1, 0.02), amp * c.r.range(0.25, 0.8)); };

type Fn = (c: C) => void;
interface Def { /** lift above 600 Hz */ pres?: number; len: number; /** peak level in dB */ g: number; f: Fn; drv?: number; vars?: number; hp?: number }

const MODERN: Record<MechName, Def> = {
  flipperUp: { len: 0.24, g: -5.5, f: (c) => { coil(c, 0, { pow: 1, travel: 0.0035, body: 1.05, low: 128, clang: 0.3, click: 0.85 }); hit(c, 0.013, 1.4, 0.2, PF, 0.9); buzz(c, 0.005, 0.05, 0.02); } },
  flipperDown: { len: 0.2, g: -13, f: (c) => { hit(c, 0, 2.2, 0.8, CAB, 1.35, 0.7); hit(c, 0.001, 0.7, 0.5, PF, 1.1); click(c, 0, 0.3, 2100, 0.005); hit(c, 0.021 * c.r.j(1, 0.2), 1.2, 0.24, PF, 1.3); click(c, 0.021, 0.07, 2600); } },
  bumper: { len: 0.36, g: -2.5, drv: 1.9, f: (c) => {
    coil(c, 0, { pow: 1.25, travel: 0.003, body: 0.8, low: 82, clang: 0.42, click: 0.95, t: 1.35 });
    hit(c, 0.003, 0.3, 0.35, STEEL, 0.62, 1.8); // the ring
    const t = 0.044 * c.r.j(1, 0.12); click(c, t, 0.26, 2200); hit(c, t, 1.6, 0.34, CAB, 1.5, 0.6); hit(c, t, 0.4, 0.16, STEEL, 0.7, 1); hit(c, t + 0.019, 0.8, 0.12, POLY, 0.9);
  } },
  sling: { len: 0.26, g: -4, f: (c) => { coil(c, 0, { pow: 1.05, travel: 0.0025, body: 1.22, low: 150, clang: 0.34, click: 1.05, t: 0.9 }); hit(c, 0.002, 3, 0.8, [[285, 1, 0.05], [430, 0.5, 0.035], [655, 0.3, 0.025]]); const t = 0.034 * c.r.j(1, 0.15); click(c, t, 0.14, 2500); hit(c, t, 1.2, 0.2, PF); } },
  rubber: { len: 0.2, g: -12, f: (c) => { const ms = 5.2 - 2.6 * c.s; hit(c, 0, ms, 1.1, [[148, 0.7, 0.06], [236, 1, 0.055], [372, 0.65, 0.04], [590, 0.35, 0.028], [870, 0.18, 0.02]]); burst(c.o, c.sr, 0, c.r, { f: 800 + 700 * c.s, q: 0.5, t60: 0.022, amp: 0.35 + 0.4 * c.s, attack: 0.001 }); hit(c, 0.0005, 1, 0.3 + 0.2 * c.s, PF, 1.0, 0.9); } },
  wood: { len: 0.2, g: -11, f: (c) => { hit(c, 0, 1.1 - 0.6 * c.s, 1, PF, 1.06, 1.2); hit(c, 0, 1.8, 0.4, CAB, 1.2, 0.7); click(c, 0, 0.14 + 0.2 * c.s, 2200, 0.004); } },
  metal: { pres: 0, len: 0.3, g: -12, f: (c) => { hit(c, 0, 0.32 - 0.16 * c.s, 1, STEEL, c.r.range(0.92, 1.08), 1.6); hit(c, 0, 1.2, 0.25, PF, 1.1); click(c, 0, 0.3 + 0.3 * c.s, 4800, 0.004); if (c.r.u() > 0.4) hit(c, 0.011 * c.r.j(1, 0.4), 0.2, 0.2, STEEL, 1.05, 1.2); } },
  plastic: { pres: 0, len: 0.16, g: -13, f: (c) => { hit(c, 0, 0.6 - 0.25 * c.s, 1, POLY, 1, 1.3); hit(c, 0, 1.5, 0.22, PF, 0.9); click(c, 0, 0.25, 3000, 0.004); } },
  target: { len: 0.24, g: -8.5, f: (c) => { click(c, 0, 0.55, 2900, 0.005); hit(c, 0, 0.5, 0.95, POLY, 0.95, 1.1); hit(c, 0.0005, 1.6, 0.6, CAB, 1.5, 0.7); hit(c, 0.001, 0.3, 0.3, STEEL, 0.7, 1.2); let t = 0.013, a = 0.34; for (let k = 0; k < 4; k++) { hit(c, t, 0.35, a, k & 1 ? STEEL : POLY, 1.15, 0.7); click(c, t, a * 0.25, 3600, 0.003); t += 0.011 * c.r.j(1, 0.3); a *= 0.62; } } },
  dropDown: { len: 0.3, g: -6.5, f: (c) => { click(c, 0, 0.7, 2700, 0.006); hit(c, 0, 0.5, 1.05, POLY, 0.82, 1.3); hit(c, 0, 1.5, 0.6, CAB, 1.35, 0.7); const t = 0.041 * c.r.j(1, 0.1); burst(c.o, c.sr, 0.01, c.r, { f: 2600, q: 0.9, t60: 0.05, amp: 0.07, attack: 0.01 }); click(c, t, 0.6, 2300, 0.006); hit(c, t, 0.6, 0.95, POLY, 0.66, 1.4); hit(c, t, 0.35, 0.35, STEEL, 0.7, 1.4); hit(c, t, 1.8, 0.5, CAB, 1.2, 0.8); hit(c, t + 0.017, 0.5, 0.2, POLY, 0.8); } },
  dropReset: { len: 0.45, g: -4, drv: 1.7, f: (c) => { coil(c, 0, { pow: 1.25, travel: 0.009, body: 0.85, low: 92, clang: 0.4, click: 0.9, t: 1.3 }); for (let k = 0; k < 5; k++) { const t = 0.018 + k * 0.0075 * c.r.j(1, 0.5); click(c, t, 0.35, 3000, 0.005); hit(c, t, 0.45, 0.5, POLY, c.r.range(0.75, 1.15), 1.1); } const t = 0.11 * c.r.j(1, 0.1); hit(c, t, 2, 0.45, CAB, 1.1, 0.9); click(c, t, 0.2, 2000); } },
  spinner: { pres: 0, len: 0.12, g: -13.5, f: (c) => { click(c, 0, 0.4, 4600, 0.004); hit(c, 0, 0.22, 0.6, STEEL, c.r.range(0.98, 1.16), 0.55); hit(c, 0, 0.8, 0.35, PF, 1.4, 0.7); click(c, 0.0085 * c.r.j(1, 0.2), 0.16, 5200, 0.003); } },
  rollover: { len: 0.12, g: -17, f: (c) => { click(c, 0, 0.4, 3400, 0.004); hit(c, 0, 0.4, 0.6, POLY, 1.5, 0.7); hit(c, 0.001, 0.8, 0.3, PF, 1.2, 0.7); const t = 0.034 * c.r.j(1, 0.2); click(c, t, 0.18, 4100, 0.003); hit(c, t, 0.35, 0.25, POLY, 1.8, 0.6); } },
  gate: { pres: 0, len: 0.42, g: -14, f: (c) => { let t = 0, a = 0.8; for (let k = 0; k < 5; k++) { hit(c, t, 0.18, a, WIRE, c.r.range(1, 1.1), 0.75); click(c, t, a * 0.2, 5200, 0.003); t += (0.052 - k * 0.007) * c.r.j(1, 0.2); a *= 0.5; } } },
  kickerIn: { len: 0.5, g: -8, f: (c) => { hit(c, 0, 1.2, 1, CAB, 1.15, 1); hit(c, 0, 0.4, 0.6, STEEL, 0.55, 1.5); click(c, 0, 0.5, 2300, 0.006); let t = 0.05, a = 0.42, d = 0.052; for (let k = 0; k < 7; k++) { hit(c, t, 0.4, a, STEEL, 0.62 + 0.03 * k, 1); hit(c, t, 1, a * 0.7, PF, 0.85); t += d; d *= 0.76; a *= 0.72; } } },
  kickerOut: { len: 0.34, g: -3.5, drv: 1.8, f: (c) => { coil(c, 0, { pow: 1.25, travel: 0.004, body: 0.92, low: 98, clang: 0.5, click: 1, t: 1.15 }); hit(c, 0.004, 0.25, 0.5, STEEL, 0.75, 1.4); burst(c.o, c.sr, 0.006, c.r, { f: 900, f2: 2200, q: 0.8, t60: 0.14, amp: 0.1, attack: 0.02 }); const t = 0.06; hit(c, t, 1.4, 0.25, PF, 0.8); click(c, t, 0.1); } },
  plungerPull: { pres: 0, len: 0.62, g: -17, vars: 2, f: (c) => { let t = 0.01, d = 0.034; while (t < 0.55) { const u = t / 0.55; hit(c, t, 0.35, 0.32 + 0.2 * u, [[900 + 700 * u, 1, 0.03], [1850 + 900 * u, 0.7, 0.03], [3300 + 900 * u, 0.4, 0.02]]); click(c, t, 0.07, 3400, 0.003); t += d * c.r.j(1, 0.25); d *= 0.955; } const n = buf(c.sr, 0.6); burst(n, c.sr, 0, c.r, { f: 1300, f2: 2900, q: 2.2, t60: 1.6, amp: 0.2, attack: 0.1 }); for (let i = 0; i < n.length; i++) n[i] *= 0.6 + 0.4 * Math.sin((TAU * 41 * i) / c.sr); mix(c.o, n); } },
  plungerRelease: { len: 0.7, g: -5, drv: 1.5, f: (c) => { const t = 0.012; burst(c.o, c.sr, 0, c.r, { f: 2000, f2: 900, q: 1.2, t60: 0.03, amp: 0.2 }); click(c, t, 0.9, 2600, 0.007); hit(c, t, 1, 1.15, CAB, 1.05, 1.2); hit(c, t, 0.3, 0.6, STEEL, 0.66, 1.8); thump(c.o, c.sr, t, 210, 95, 0.012, 0.13, 0.8);
    for (let k = 0; k < 13; k++) ping(c.o, c.sr, t + 0.0009 * k, 148 * (k + 1) ** 1.22 * c.r.j(1, 0.012), 0.085 / (1 + k * 0.12), 0.55 - k * 0.028, k); // coil spring, dispersive
    let b = 0.07, a = 0.22; for (let k = 0; k < 4; k++) { hit(c, t + b, 0.6, a, STEEL, 0.6); hit(c, t + b, 1.4, a, CAB, 1.4, 0.6); b += 0.045 - k * 0.008; a *= 0.55; } } },
  autoLaunch: { len: 0.5, g: -2.5, drv: 2, f: (c) => { coil(c, 0, { pow: 1.4, travel: 0.0055, body: 0.82, low: 86, clang: 0.5, click: 1.1, t: 1.4 }); burst(c.o, c.sr, 0.008, c.r, { f: 700, f2: 2400, q: 0.8, t60: 0.36, amp: 0.15, attack: 0.03 }); const t = 0.078; hit(c, t, 1.6, 0.4, CAB, 1.3, 0.7); click(c, t, 0.2, 2200); hit(c, t, 0.4, 0.22, STEEL, 0.7); } },
  drain: { len: 1.05, g: -6.5, vars: 2, f: (c) => { hit(c, 0, 1.6, 1, CAB, 0.95, 1.4); hit(c, 0, 0.8, 0.7, PF, 0.75, 1.2); click(c, 0, 0.3, 1700, 0.007);
    const n = buf(c.sr, 0.62); burst(n, c.sr, 0, c.r, { f: 330, q: 0.8, t60: 0.85, amp: 0.36, attack: 0.05 }); burst(n, c.sr, 0, c.r, { f: 1400, q: 0.9, t60: 0.8, amp: 0.09, attack: 0.05 }); for (let i = 0; i < n.length; i++) n[i] *= 0.65 + 0.35 * Math.sin(TAU * 23 * i / c.sr); mix(c.o, n, 1, Math.round(0.045 * c.sr));
    for (const [t, a] of [[0.085, 0.4], [0.42, 0.65], [0.468, 0.3], [0.497, 0.16]]) { hit(c, t * c.r.j(1, 0.03), 0.5, a, STEEL, 0.6, 1.2); hit(c, t, 1.3, a, CAB, 1.2); click(c, t, a * 0.35, 2600, 0.004); } } },
  ballDrop: { len: 0.6, g: -7.5, f: (c) => { let t = 0, a = 1, d = 0.135 * c.r.j(1, 0.12); for (let k = 0; k < 6; k++) { hit(c, t, 0.75 + k * 0.12, a, PF, 0.97 + k * 0.012, 1.25); hit(c, t, 1.6, a * 0.75, CAB, 1.05, 0.9); click(c, t, a * 0.28, 2300, 0.004); t += d; d *= 0.6; a *= 0.46; } } },
  ballBall: { pres: 0, len: 0.12, g: -8, f: (c) => { contact(c.o, c.sr, 0, 0.1, 5); for (const [f, a, t] of [[3900, 0.5, 0.012], [6300, 0.7, 0.014], [9100, 0.5, 0.01], [12400, 0.3, 0.008]]) ping(c.o, c.sr, 0, f * c.r.j(1, 0.03), a, t); burst(c.o, c.sr, 0, c.r, { f: 5200, q: 0.5, t60: 0.007, amp: 0.9 }); hit(c, 0, 0.5, 0.22, PF, 1.2, 0.6); } },
  rampEnter: { len: 0.34, g: -10, f: (c) => { click(c, 0, 0.45, 3100, 0.005); hit(c, 0, 0.35, 0.6, STEEL, 0.72, 1.6); hit(c, 0.001, 0.9, 0.9, POLY, 0.55, 2.2); hit(c, 0.015, 0.4, 0.28, STEEL, 0.8, 1); hit(c, 0.027, 0.9, 0.4, POLY, 0.6, 1.6); burst(c.o, c.sr, 0.01, c.r, { f: 620, f2: 1100, q: 0.8, t60: 0.3, amp: 0.12, attack: 0.03 }); } },
  rampMade: { pres: 0, len: 0.4, g: -12.5, f: (c) => { let t = 0, a = 0.8; for (let k = 0; k < 4; k++) { hit(c, t, 0.2, a, WIRE, 0.9, 0.7); click(c, t, a * 0.3, 4400, 0.003); t += 0.041 * c.r.j(1, 0.2); a *= 0.45; } hit(c, 0.004, 0.6, 0.45, POLY, 0.8, 1.2); } },
  magnet: { len: 0.95, g: -9, vars: 2, f: (c) => { coil(c, 0, { pow: 0.6, body: 0.9, low: 90, clang: 0.2 }); buzz(c, 0.01, 0.85, 0.16, 120); const n = buf(c.sr, 0.85); burst(n, c.sr, 0, c.r, { f: 240, q: 6, t60: 2, amp: 0.3, attack: 0.08 }); for (let i = 0; i < n.length; i++) n[i] *= Math.min(1, (n.length - i) / (0.12 * c.sr)); mix(c.o, n, 1, 400); } },
  knocker: { len: 0.6, g: -0.8, drv: 2.4, f: (c) => { click(c, 0.004, 1.5, 2700, 0.01); hit(c, 0.004, 0.55, 2, CAB, 1.35, 1.5); hit(c, 0.004, 0.4, 1.5, PF, 0.95, 1.5); hit(c, 0.004, 0.25, 0.6, STEEL, 0.9, 1); thump(c.o, c.sr, 0.004, 340, 135, 0.01, 0.16, 1.4); for (let k = 0; k < 10; k++) burst(c.o, c.sr, 0.012 + k * 0.011 * c.r.j(1, 0.3), c.r, { f: 1300 - k * 70, q: 0.5, t60: 0.1, amp: 0.4 * 0.78 ** k, attack: 0.002 }); } },
  nudge: { len: 0.6, g: -7, vars: 2, f: (c) => { thump(c.o, c.sr, 0, 88, 47, 0.04, 0.34, 1, 0.006); hit(c, 0, 8, 0.9, CAB, 0.85, 1.8); burst(c.o, c.sr, 0, c.r, { f: 480, q: 0.6, t60: 0.08, amp: 0.3, attack: 0.006 }); for (let k = 0; k < 11; k++) { const t = 0.02 + c.r.u() * 0.26, a = 0.16 * (1 - t * 2.4); hit(c, t, 0.3, a, k % 3 ? STEEL : POLY, c.r.range(0.7, 1.3), 1); } } },
  coin: { pres: 0, len: 1.15, g: -9, vars: 2, f: (c) => { let t = 0; const R: Mode[] = [[2940, 0.8, 0.3], [4870, 1, 0.34], [7420, 0.7, 0.22], [10300, 0.4, 0.14]]; for (const [d, a] of [[0.055, 0.5], [0.07, 0.7], [0.045, 0.4], [0.085, 0.6], [0.11, 0.45], [0.14, 0.35]]) { hit(c, t, 0.12, a, R, c.r.range(0.97, 1.03), 0.8); click(c, t, a * 0.3, 4800, 0.003); hit(c, t, 0.7, a * 0.35, POLY, 0.9); t += d * c.r.j(1, 0.15); } hit(c, t, 1, 0.6, CAB, 1.4); hit(c, t, 0.25, 0.4, R, 0.9, 0.6); coil(c, t + 0.09, { pow: 0.55, body: 1.2, low: 120, clang: 0.3 }); } },
};

// 1960s: lighter coils, more wood, relays and the score motor behind everything.
const EM: Partial<Record<MechName, Def>> = {
  flipperUp: { len: 0.24, g: -8.5, f: (c) => { coil(c, 0, { pow: 0.8, travel: 0.005, body: 1.18, low: 135, clang: 0.18, click: 0.45 }); hit(c, 0.007, 1.6, 0.5, PF, 0.85); buzz(c, 0.004, 0.11, 0.045, 120); } },
  bumper: { len: 0.4, g: -4.5, drv: 1.6, f: (c) => { relay(c, 0, 0.3); coil(c, 0.006, { pow: 1, travel: 0.005, body: 0.95, low: 98, clang: 0.28, click: 0.6, t: 1.25 }); hit(c, 0.011, 1.5, 0.5, PF, 0.8, 1.2); relay(c, 0.058, 0.35); hit(c, 0.063, 1.6, 0.3, CAB, 1.5, 0.6); relay(c, 0.098, 0.2); } },
  sling: { len: 0.28, g: -6.5, f: (c) => { coil(c, 0, { pow: 0.85, travel: 0.004, body: 1.25, low: 150, clang: 0.2, click: 0.6 }); hit(c, 0.003, 3.2, 0.8, [[260, 1, 0.06], [395, 0.5, 0.04]]); relay(c, 0.045, 0.35); } },
  target: { len: 0.24, g: -9.5, f: (c) => { hit(c, 0, 0.9, 1, PF, 0.95, 1.2); click(c, 0, 0.35, 2300, 0.005); hit(c, 0, 0.5, 0.5, POLY, 0.8); relay(c, 0.018, 0.45); relay(c, 0.05, 0.25); } },
  dropReset: { len: 0.6, g: -6, drv: 1.5, f: (c) => { relay(c, 0, 0.4); coil(c, 0.014, { pow: 1.1, travel: 0.01, body: 0.9, low: 98, clang: 0.3, click: 0.7, t: 1.2 }); motor(c, 0.1, 0.4, 0.4); } },
  kickerOut: { len: 0.4, g: -5, drv: 1.5, f: (c) => { relay(c, 0, 0.4); coil(c, 0.016, { pow: 1.1, travel: 0.006, body: 1, low: 105, clang: 0.3, click: 0.75, t: 1.1 }); relay(c, 0.1, 0.4); relay(c, 0.14, 0.25); } },
  kickerIn: { len: 0.6, g: -9, f: (c) => { MODERN.kickerIn.f(c); relay(c, 0.12, 0.5); relay(c, 0.31, 0.35); } },
  rollover: { len: 0.16, g: -15.5, f: (c) => { hit(c, 0, 0.8, 0.5, PF, 1.2); relay(c, 0.001, 0.7); relay(c, 0.04, 0.4); } },
  spinner: { len: 0.12, g: -13, f: (c) => { relay(c, 0, 0.8); hit(c, 0, 0.25, 0.4, STEEL, 0.85, 0.5); } },
  autoLaunch: { len: 0.5, g: -4, drv: 1.6, f: (c) => { relay(c, 0, 0.4); coil(c, 0.018, { pow: 1.2, travel: 0.008, body: 0.92, low: 95, clang: 0.35, click: 0.8, t: 1.2 }); relay(c, 0.12, 0.4); } },
  drain: { len: 1.4, g: -7.5, vars: 2, f: (c) => { MODERN.drain.f(c); motor(c, 0.62, 0.7, 0.35); } },
  coin: { len: 1.9, g: -9, vars: 2, f: (c) => { MODERN.coin.f(c); motor(c, 0.85, 0.95, 0.5); } },
};

// 1980s solid state: the same coils with a sound board shouting over them.
type Zap = { w: 'square' | 'saw' | 'tri' | 'sine'; f0: number; f1: number; t: number; a: number; at?: number; pw?: number; fm?: number; noise?: number; crush?: number; step?: number };
function zap(c: C, z: Zap) {
  const s = Math.round((z.at ?? 0) * c.sr), n = Math.min(c.o.length - s, Math.round(z.t * c.sr)), v = c.r.j(1, 0.02); let t = 0, h = 0, hold = 0, nz = 0;
  for (let i = 0; i < n; i++) {
    const u = i / n, uu = z.step ? Math.floor(u * z.step) / z.step : u, f = z.f0 * (z.f1 / z.f0) ** uu * v * (1 + (z.fm ? 0.5 * Math.sin((TAU * z.fm * i) / c.sr) : 0)), dt = f / c.sr;
    t += dt; if (t >= 1) { t -= 1; nz = c.r.b(); }
    let y = osc(z.w, t, dt, z.pw ?? 0.5) * (1 - (z.noise ?? 0)) + nz * (z.noise ?? 0);
    if (z.crush) { if (h-- <= 0) { hold = Math.round(y * 8) / 8; h = z.crush; } y = hold; }
    c.o[s + i] += y * z.a * Math.min(1, i / 40) * Math.min(1, ((1 - u) * 1.6) ** 1.4);
  }
}
const over = (n: MechName, g: number, z: (c: C) => Zap[], base = 0.62, len = 0): Def => ({ len: Math.max(MODERN[n].len, len), g, drv: MODERN[n].drv, f: (c) => { const full = c.o, t = new Float32Array(full.length); c.o = t; MODERN[n].f(c); const p = peakOf([t]) || 1; c.o = full; mix(full, t, base / p); for (const q of z(c)) zap(c, q); } });
const ARCADE: Partial<Record<MechName, Def>> = {
  bumper: over('bumper', -3, () => [{ w: 'square', f0: 880, f1: 95, t: 0.15, a: 0.3, crush: 3, step: 14 }, { w: 'saw', f0: 190, f1: 48, t: 0.2, a: 0.3 }]),
  sling: over('sling', -4, () => [{ w: 'square', f0: 1500, f1: 260, t: 0.1, a: 0.26, noise: 0.45, crush: 2 }]),
  target: over('target', -7, (c) => [{ w: 'square', f0: 620, f1: 1240, t: 0.11, a: 0.24, pw: 0.25, step: 3, crush: 2 }], 0.6),
  dropDown: over('dropDown', -6, () => [{ w: 'square', f0: 1400, f1: 180, t: 0.2, a: 0.24, pw: 0.3, step: 9, crush: 2 }]),
  spinner: over('spinner', -11, () => [{ w: 'square', f0: 980, f1: 1180, t: 0.055, a: 0.4, pw: 0.25, crush: 2 }]),
  rollover: over('rollover', -13, () => [{ w: 'square', f0: 784, f1: 1568, t: 0.09, a: 0.4, pw: 0.25, step: 2 }]),
  kickerIn: over('kickerIn', -7, () => [{ w: 'saw', f0: 90, f1: 720, t: 0.42, a: 0.2, fm: 24, crush: 4, at: 0.05 }], 0.65, 0.55),
  kickerOut: over('kickerOut', -3.5, () => [{ w: 'square', f0: 220, f1: 2400, t: 0.26, a: 0.24, crush: 3, step: 18 }]),
  autoLaunch: over('autoLaunch', -2.5, () => [{ w: 'saw', f0: 110, f1: 1900, t: 0.45, a: 0.22, crush: 3 }]),
  rampMade: over('rampMade', -9, () => [{ w: 'square', f0: 523, f1: 2093, t: 0.24, a: 0.3, pw: 0.25, step: 6, crush: 2 }], 0.5),
  drain: over('drain', -6.5, () => [{ w: 'square', f0: 520, f1: 55, t: 0.75, a: 0.22, step: 12, crush: 4, at: 0.06 }], 0.7, 1.05),
  coin: over('coin', -8, () => [{ w: 'square', f0: 988, f1: 988, t: 0.08, a: 0.3, pw: 0.25, at: 0.6 }, { w: 'square', f0: 1319, f1: 1319, t: 0.4, a: 0.3, pw: 0.25, at: 0.68 }], 0.6),
};
const KITS: Record<SoundKit, Partial<Record<MechName, Def>>> = { modern: MODERN, electromech: EM, arcade: ARCADE };
export const mechDef = (kit: SoundKit, n: MechName) => KITS[kit]?.[n] ?? MODERN[n];
export const mechVars = (kit: SoundKit, n: MechName) => mechDef(kit, n).vars ?? 4;

/** layer 0 = soft touch, 1 = full hit. */
export function renderMech(sr: number, kit: SoundKit, n: MechName, v: number, layer: number): Sample {
  const d = mechDef(kit, n), o = buf(sr, d.len), c: C = { sr, r: new Rng(hash(kit + n) + v * 131 + layer * 17), o, s: layer ? 1 : 0.25 };
  d.f(c);
  filt(o, sr, 'hp', d.hp ?? 45, 0.7);
  const pres = d.pres ?? (kit === 'electromech' ? 1 : 1.7), sh = new Svf(sr, 620, 0.6);
  if (pres) for (let i = 0; i < o.length; i++) { sh.run(o[i]); o[i] += sh.hp * pres; }
  if (!layer) filt(o, sr, 'lp', 3600, 0.6);
  scale([o], 1 / (peakOf([o]) || 1)); drive(o, d.drv ?? 1.35);
  scale([o], db(d.g) / (peakOf([o]) || 1)); fadeEnds([o], sr, Math.min(60, d.len * 200));
  return { ch: [o] };
}

// ------------------------------------------------------------------ rolling

export const ROLL_NAMES = ['rumble', 'wood', 'wire', 'plastic', 'metal'] as const;
export type RollName = (typeof ROLL_NAMES)[number];
/** Seamless textures of a steel ball rolling at about 1 m/s. The engine bends pitch and level with speed. */
export function renderRoll(sr: number, n: RollName): Sample {
  const secs = 5, o = buf(sr, secs + 1), r = new Rng(hash('roll' + n)), N = o.length;
  const grains = (rate: number, ms: number, amp: number, modes: Mode[], f: number) => { const x = buf(sr, secs + 1); for (let t = 0; t < secs + 0.9; t += (-Math.log(r.u() + 1e-6)) / rate) contact(x, sr, t, r.j(ms, 0.4), amp * r.u() ** 2); mix(o, resonate(x, sr, modes.map(([a, b, d]) => [a * f, b, d])), 1); };
  const noise = (f: number, q: number, a: number, mod = 0.3, hz = 7) => { const s = new Svf(sr, f, q); let m = 0, tgt = 0; for (let i = 0; i < N; i++) { if (i % Math.round(sr / hz / 4) === 0) tgt = r.b(); m += (tgt - m) * (hz * 4 / sr) * 3; s.run(r.b()); o[i] += s.bp * a * (1 + m * mod * 2); } };
  if (n === 'rumble') { noise(72, 1.4, 1, 0.45, 9); noise(128, 1.2, 0.6, 0.4, 12); noise(210, 1, 0.22, 0.3, 14); }
  if (n === 'wood') { noise(330, 0.8, 0.55, 0.3, 16); noise(760, 0.9, 0.36, 0.3, 22); noise(1650, 0.8, 0.15, 0.35, 26); noise(3600, 0.7, 0.05, 0.3, 20); grains(210, 0.7, 0.5, PF, 1); grains(38, 0.5, 0.9, PF, 1.15); }
  if (n === 'plastic') { noise(480, 1.5, 0.6, 0.35, 14); noise(930, 1.8, 0.42, 0.3, 18); noise(2100, 1, 0.12, 0.3, 20); grains(130, 0.6, 0.6, POLY, 0.7); }
  if (n === 'metal') { noise(900, 0.9, 0.28, 0.3, 18); noise(2500, 0.9, 0.26, 0.3, 24); noise(5200, 0.8, 0.14, 0.3, 30); grains(260, 0.22, 0.5, STEEL, 0.85); }
  if (n === 'wire') {
    // two rails singing, and the ball clicking over the cross ties
    const x = buf(sr, secs + 1); for (let i = 0; i < N; i++) x[i] = r.b() * 0.02 * (1 + 0.5 * Math.sin((TAU * 31 * i) / sr));
    for (let t = 0; t < secs + 0.9; t += 0.0385 * r.j(1, 0.06)) contact(x, sr, t, 0.16, 0.5 * r.range(0.5, 1));
    mix(o, resonate(x, sr, [[1180, 0.35, 0.09], [1640, 0.7, 0.16], [2210, 0.8, 0.2], [2735, 1, 0.24], [3340, 0.7, 0.2], [4120, 0.6, 0.16], [5480, 0.45, 0.11], [7350, 0.25, 0.07]])); noise(1900, 1.1, 0.22, 0.35, 26); noise(520, 1, 0.16, 0.3, 18);
  }
  filt(o, sr, 'hp', 35); const s = makeLoop([o], sr, 1, secs, 100, false);
  let e = 0; for (const v of s.ch[0]) e += v * v; scale(s.ch, 0.16 / Math.sqrt(e / s.ch[0].length)); return s;
}

// ------------------------------------------------------------------ rooms

export const SPACES: Record<string, [t60: number, pre: number, damp: number, lowT: number, er: number]> = {
  machine: [0.42, 0.004, 4200, 0.9, 0.9], room: [0.6, 0.006, 6000, 1, 0.8], club: [1.1, 0.012, 6000, 1.1, 0.6], plate: [1.8, 0.002, 9000, 0.9, 0.1], hall: [2.4, 0.022, 5600, 1.2, 0.4], cave: [3.4, 0.04, 2800, 1.3, 0.7], abyss: [4.2, 0.05, 1900, 1.5, 0.3], spring: [1.5, 0.028, 3600, 0.6, 0],
};
export function renderSpace(sr: number, name: string): Sample {
  const [t60, pre, damp, lowT, er] = SPACES[name] ?? SPACES.hall, N = Math.ceil(sr * Math.min(2.8, t60 * 0.95 + pre)), p = Math.round(pre * sr);
  const ch = [0, 1].map((k) => {
    const r = new Rng(hash(name) + k * 31), o = new Float32Array(N), hi = new Svf(sr, damp, 0.6); let lz = 0;
    const kl = 1 - Math.exp((-TAU * 250) / sr);
    if (name === 'spring') { // chirped echoes
      for (let e = 1; e < 26; e++) { const s = Math.round((0.031 + k * 0.005) * e * sr), L = Math.round(0.028 * sr * (1 + e * 0.12)); let ph = 0; for (let i = 0; i < L && s + i < N; i++) { const u = i / L; ph += (TAU * (3400 * (1 - u) ** 1.6 + 160)) / sr; o[s + i] += Math.sin(ph) * 0.5 * 0.8 ** e * Math.sin(Math.PI * u) * r.j(1, 0.2); } }
      for (let i = 0; i < N; i++) o[i] += r.b() * 0.03 * Math.exp((-6.9 * i) / sr / t60);
      return filt(o, sr, 'hp', 180);
    }
    for (let i = p; i < N; i++) {
      const t = (i - p) / sr; if ((i & 127) === 0) hi.set(Math.max(500, damp * 2 ** (-2.2 * t / t60)), 0.6);
      const x = hi.run(r.b()); lz += (x - lz) * kl;
      const build = Math.min(1, t / (0.02 + pre * 0.6)); o[i] = build * ((x - lz) * Math.exp((-6.9078 * t) / t60) + lz * Math.exp((-6.9078 * t) / (t60 * lowT)));
    }
    for (let e = 0; e < 14; e++) { const t = pre + 0.003 + (0.018 + pre * 1.6) * (e / 14) ** 1.2 * r.range(0.8, 1.25), i = Math.round(t * sr); if (i < N) o[i] += er * 2.2 * (r.u() > 0.5 ? 1 : -1) * 0.86 ** e; }
    return o;
  });
  for (const c of ch) filt(c, sr, 'hp', name === 'machine' ? 140 : 110, 0.6);
  fadeEnds(ch, sr, 120); return { ch };
}
