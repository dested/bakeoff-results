// Musical feedback: little phrases in the key of the current track.
import type { SoundKit } from './spec';

export const CUE_NAMES = ['light', 'complete', 'lock', 'modeStart', 'modeEnd', 'jackpot', 'superJackpot', 'multiball', 'ballSaved', 'skillShot', 'bonusTick', 'bonusTotal', 'gameStart', 'gameOver', 'tiltWarning', 'tilt', 'comboUp', 'chime1', 'chime2', 'chime3', 'chime4', 'uiMove', 'uiSelect'] as const;
export type CueName = (typeof CUE_NAMES)[number];

/** One note: time and length in 16ths, pitch in semitones from the tonic (C4..B4). */
export interface CueNote { i: string; t: number; n: number; d: number; g: number; pan?: number; to?: number }
/** `grid`: wait for this many 16ths (0 = immediately). `duck`: [amount, 16ths]. `mech`: machine sounds on top. */
export interface Cue { grid: number; notes: CueNote[]; duck?: [number, number]; mech?: [name: 'knocker' | 'kickerOut' | 'bumper', t: number, strength: number][] }

interface Voices { bell: string; pluck: string; stab: string; low: string; air: string }
const VOICES: Record<SoundKit, Voices> = {
  modern: { bell: 'bells', pluck: 'pluckIce', stab: 'supersaw', low: 'bassReese', air: 'fall' },
  electromech: { bell: 'chimes', pluck: 'chimes', stab: 'chimes', low: 'chimes', air: 'glock' },
  arcade: { bell: 'chip', pluck: 'chip', stab: 'leadSquare', low: 'bassFm', air: 'fall' },
};

export function cue(kit: SoundKit, name: CueName, minor: boolean): Cue {
  const V = VOICES[kit] ?? VOICES.modern, em = kit === 'electromech', ar = kit === 'arcade', th = minor ? 3 : 4, P = minor ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9], T = [0, th, 7];
  const p = (k: number) => P[((k % 5) + 5) % 5] + 12 * Math.floor(k / 5), a = (k: number) => T[((k % 3) + 3) % 3] + 12 * Math.floor(k / 3);
  const n = (i: string, t: number, s: number, d: number, g: number, pan = 0, to?: number): CueNote => ({ i, t, n: s, d, g, pan, to });
  const chord = (i: string, t: number, root: number, d: number, g: number, iv = [0, 7, 12, 12 + th]) => iv.map((x, k) => n(i, t, root + x, d, g / Math.sqrt(iv.length), (k / Math.max(1, iv.length - 1) - 0.5) * 0.8));
  const run = (i: string, t: number, from: number, count: number, step: number, g: number, f: (k: number) => number = a) => Array.from({ length: count }, (_, k) => n(i, t + k * step, f(from + k), 3, g * (0.75 + (0.25 * k) / count), Math.sin(k * 1.7) * 0.45));
  const boom = (t: number, g: number): CueNote[] => (em ? [] : [n('impact', t, 0, 16, g)]);
  const ring = (t: number, k: number, g: number) => run('chimes', t, 0, k, 1, g, () => 12 + T[2]); // the bell of an old machine
  switch (name) {
    case 'light': return { grid: 0.5, notes: em ? [n(V.bell, 0, 12, 4, 0.5)] : [n(V.pluck, 0, 12 + p(2), 2, 0.5), n(V.pluck, 0.5, 12 + p(4), 3, 0.4, 0.3)] };
    case 'complete': return { grid: 1, duck: [0.3, 6], notes: em ? run('chimes', 0, 3, 4, 1, 0.9) : [...run(V.bell, 0, 3, 4, 1, 0.7), ...chord(V.stab, 3, 0, 4, 0.75), n(V.bell, 3, 24, 8, 0.6)] };
    case 'lock': return { grid: 1, duck: [0.4, 8], mech: em ? [['knocker', 0, 0.4]] : [], notes: em ? [n('chimes', 0, 0, 4, 1), n('chimes', 2, 7, 4, 0.9), n('chimes', 4, 12, 8, 1)] : [...boom(0, 0.8), n(V.low, 0, -24, 3, 0.9), n(V.low, 3, -17, 3, 0.8), n(V.low, 6, -12, 8, 0.9), ...chord(V.stab, 6, 0, 6, 0.8, [0, 7, 12]), n(V.bell, 6, 19, 8, 0.5)] };
    case 'modeStart': return { grid: 1, duck: [0.45, 12], notes: em ? [...run('chimes', 0, 0, 3, 1, 0.9), ...run('chimes', 4, 2, 4, 1, 0.95)] : [...boom(0, 1), ...chord(V.stab, 0, 0, 2, 0.9), ...chord(V.stab, 3, 0, 2, 0.85), ...chord(V.stab, 6, minor ? 3 : 5, 2, 0.9, [0, 7, 12, 16]), ...chord(V.stab, 8, minor ? 10 - 12 + 12 : 7, 8, 1, [0, 7, 12, 16]), n('crash', 8, 0, 16, 0.5), ...run(V.bell, 8, 6, 4, 0.5, 0.4)] };
    case 'modeEnd': return { grid: 1, duck: [0.3, 8], notes: [n(V.bell, 0, 12 + p(3), 3, 0.8), n(V.bell, 2, 12 + p(2), 3, 0.75), n(V.bell, 4, p(4), 3, 0.7), n(V.bell, 6, 0, 8, 0.8), ...(em ? [] : chord('padBright', 6, 0, 6, 0.5))] };
    case 'jackpot': return { grid: 1, duck: [0.55, 14], mech: [['knocker', 0, em ? 1 : 0.7]], notes: em ? [...ring(0, 5, 1), ...run('chimes', 0, 0, 5, 1, 0.8), n('chimes', 6, 12, 8, 1), n('chimes', 6, 0, 8, 1)] : [...boom(0, 1), n('crash', 0, 0, 16, 0.6), ...chord(V.stab, 0, 0, 2, 1), ...chord(V.stab, 3, 0, 1.5, 0.9), ...chord(V.stab, 6, 0, 1.5, 0.95), ...chord(V.stab, 8, 0, 8, 1.1, [0, 7, 12, 12 + th, 24]), n(V.low, 0, -24, 14, 0.8), ...run(V.bell, 0, 3, 12, 0.5, 0.55), n(V.bell, 8, 24, 12, 0.7), n(V.bell, 8, 31, 12, 0.5)] };
    case 'superJackpot': return { grid: 1, duck: [0.7, 30], mech: [['knocker', 0, 1], ['knocker', 8, 1], ['knocker', 16, 1]], notes: em ? [...ring(0, 12, 1), ...run('chimes', 0, 0, 8, 1, 0.9), ...run('chimes', 8, 0, 8, 1, 1), n('chimes', 17, 12, 8, 1), n('chimes', 17, 7, 8, 1), n('chimes', 17, 0, 8, 1)] : [...boom(0, 1.1), ...boom(16, 1.2), n('crash', 0, 0, 16, 0.7), n('crash', 16, 0, 16, 0.8), ...[0, 3, 6].flatMap((t) => chord(V.stab, t, 0, 2, 1)), ...[8, 11, 14].flatMap((t) => chord(V.stab, t, minor ? 3 : 5, 2, 1.05, [0, 7, 12, 16])), ...chord(V.stab, 16, minor ? 12 : 12, 14, 1.3, [-12, 0, 7, 12, 12 + th]), n(V.low, 0, -24, 8, 0.9), n(V.low, 8, minor ? -21 : -19, 8, 0.9), n(V.low, 16, -24, 14, 1), ...run(V.bell, 0, 0, 16, 0.5, 0.5), ...run(V.bell, 8, 3, 16, 0.5, 0.6), n(V.bell, 16, 24, 14, 0.8), n(V.bell, 16, 31, 14, 0.7), n(V.bell, 16, 36, 14, 0.5)] };
    case 'multiball': return { grid: 1, duck: [0.6, 18], mech: [['knocker', 0, em ? 0.9 : 0.6]], notes: em ? [...run('chimes', 0, 0, 12, 1, 0.95, (k) => a(k % 4)), n('chimes', 12, 12, 8, 1)] : [...boom(0, 1.1), n('crash', 0, 0, 16, 0.6), n(V.low, 0, -24, 15, 1), ...Array.from({ length: 8 }, (_, k) => n(V.stab, k * 2, [0, 12, 7, 12][k % 4] + (k > 3 ? th : 0), 1.7, 0.7 + k * 0.04, k & 1 ? 0.4 : -0.4)), ...run(V.bell, 8, 3, 16, 0.5, 0.45), ...chord(V.stab, 16, 0, 6, 1.1, [0, 7, 12, 12 + th, 24]), n('crash', 16, 0, 16, 0.7), ...boom(16, 1)] };
    case 'ballSaved': return { grid: 1, duck: [0.3, 6], notes: em ? [n('chimes', 0, 7, 3, 0.9), n('chimes', 2, 12, 3, 0.9), n('chimes', 4, 12 + th, 6, 1)] : [n(V.stab, 0, 7, 1.5, 0.6, -0.3), n(V.stab, 2, 12, 1.5, 0.65, 0.3), ...chord(V.stab, 4, 0, 5, 0.75, [0, 12, 12 + th, 19]), n(V.bell, 0, 19, 3, 0.5), n(V.bell, 2, 24, 3, 0.55), n(V.bell, 4, 24 + th, 8, 0.6)] };
    case 'skillShot': return { grid: 1, duck: [0.45, 10], mech: em ? [['knocker', 7, 0.8]] : [], notes: em ? run('chimes', 0, 0, 8, 1, 0.95) : [...run(V.pluck, 0, 0, 12, 0.5, 0.6, p), ...chord(V.stab, 6, 0, 8, 1, [0, 7, 12, 12 + th]), n(V.bell, 6, 24, 10, 0.75), n(V.bell, 6, 31, 10, 0.5), n('crash', 6, 0, 10, 0.45), ...boom(6, 0.7)] };
    case 'bonusTick': return { grid: 0, notes: [n(V.pluck, 0, 12, 1, 0.34)] };
    case 'bonusTotal': return { grid: 1, duck: [0.4, 10], notes: em ? [...[0, 1, 2].map((k) => n('chimes', k * 0.5, a(k), 6, 1)), n('chimes', 3, 12, 8, 1)] : [...boom(0, 0.8), ...chord(V.stab, 0, 0, 8, 1, [0, 7, 12, 12 + th, 24]), ...run(V.bell, 0, 3, 6, 0.5, 0.6), n(V.low, 0, -24, 8, 0.8)] };
    case 'gameStart': return { grid: 1, duck: [0.4, 16], notes: em ? [...run('chimes', 0, 0, 4, 2, 0.9), n('chimes', 10, 12, 8, 1), n('chimes', 10, 7, 8, 0.8)] : [...boom(0, 0.9), ...chord(V.stab, 0, 0, 3, 0.8, [0, 7, 12]), ...chord(V.stab, 4, minor ? -2 : 5, 3, 0.8, [0, 7, 12]), ...chord(V.stab, 8, minor ? 3 : 7, 3, 0.9, [0, 7, 12]), ...chord(V.stab, 12, 0, 10, 1.1, [0, 7, 12, 12 + th, 24]), ...run(V.bell, 0, 0, 12, 1, 0.5), n(V.bell, 12, 24, 10, 0.7), n('crash', 12, 0, 16, 0.6), n(V.low, 12, -24, 10, 0.9)] };
    case 'gameOver': return { grid: 0, duck: [0.6, 20], notes: [...[12 + T[2], 12 + th, 12, 7, th, 0].map((s, k) => n(V.bell, k * 2.4, s, 5, 0.85 - k * 0.04, (k % 2) * 0.5 - 0.25)), ...(em ? [] : [...chord('padDark', 0, -12, 18, 0.8), n(V.low, 14.4, -24, 10, 0.8), ...boom(14.4, 0.8)])] };
    case 'tiltWarning': return { grid: 0, duck: [0.5, 5], mech: em ? [['bumper', 0, 0.4]] : [], notes: em ? [n('churchBell', 0, -11, 4, 0.9), n('churchBell', 2, -11, 4, 0.9)] : [0, 2.2].flatMap((t) => [n('leadSquare', t, -12, 1.3, 0.8), n('leadSquare', t, -11, 1.3, 0.8), n('bassFm', t, -30, 1.4, 0.7)]) };
    case 'tilt': return { grid: 0, duck: [1, 26], mech: [['kickerOut', 0, 0.8]], notes: [n(em ? 'horns' : 'leadSquare', 0, 0, 14, 0.9, 0, -26), n(em ? 'horns' : 'supersaw', 0, -5, 16, 0.9, 0, -33), n('bassReese', 1, -24, 16, 0.9, 0, -31), n('impact', 0, 0, 16, 1)] };
    case 'comboUp': return { grid: 0.5, duck: [0.15, 2], notes: em ? [n('chimes', 0, 7, 3, 0.8), n('chimes', 1, 12, 4, 0.9)] : [n(V.pluck, 0, p(5), 1, 0.7, -0.3), n(V.pluck, 0.5, p(7), 1, 0.75, 0.3), n(V.bell, 1, p(8), 5, 0.75), ...(ar ? [] : [n('pluck', 1, p(3), 2, 0.6)])] };
    case 'chime1': return { grid: 0, notes: [n('chimes', 0, 0, 8, 1, -0.3)] };
    case 'chime2': return { grid: 0, notes: [n('chimes', 0, th, 8, 1, -0.1)] };
    case 'chime3': return { grid: 0, notes: [n('chimes', 0, 7, 8, 1, 0.1)] };
    case 'chime4': return { grid: 0, notes: [n('chimes', 0, 12, 8, 1, 0.3)] };
    case 'uiMove': return { grid: 0, notes: [n(em ? 'woodblock' : V.pluck, 0, 12 + p(0), 1, 0.4)] };
    case 'uiSelect': return { grid: 0, notes: em ? [n('chimes', 0, 7, 4, 0.7), n('chimes', 0.8, 12, 4, 0.7)] : [n(V.pluck, 0, 12, 1, 0.55), n(V.bell, 0.8, 19, 6, 0.55)] };
  }
}
