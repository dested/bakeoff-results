const LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pc = (letter, acc) => (LETTER[letter] + (acc === '#' ? 1 : acc === 'b' ? -1 : 0) + 12) % 12;

export function note(name) {
  const m = /^([A-G])([#b]?)(\d)$/.exec(name);
  if (!m) throw new Error('bad note ' + name);
  return 12 * (Number(m[3]) + 1) + LETTER[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

const QUALITY = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], dim: [0, 3, 6] };

export function chord(symbol) {
  const m = /^([A-G])([#b]?)(maj7|m7|dim|m|7)?(?:\/([A-G])([#b]?))?$/.exec(symbol);
  if (!m) throw new Error('bad chord ' + symbol);
  const root = pc(m[1], m[2]);
  const pcs = QUALITY[m[3] || ''].map((i) => (root + i) % 12);
  return { symbol, root, pcs, bass: m[4] ? pc(m[4], m[5]) : root };
}

const has = (pcs, midi) => pcs.includes(((midi % 12) + 12) % 12);

// Lowest note at or above `lo` with this pitch class.
export const above = (p, lo) => lo + ((((p - lo) % 12) + 12) % 12);

// `count` chord tones ascending from `lo`.
export function stack(pcs, lo, count) {
  const out = [];
  for (let m = lo; out.length < count && m < lo + 60; m++) if (has(pcs, m)) out.push(m);
  return out;
}

// Highest chord tone at least `gap` semitones under `midi` (used for harmony).
export function below(pcs, midi, gap = 3) {
  for (let m = midi - gap; m > midi - gap - 12; m--) if (has(pcs, m)) return m;
  return midi - 12;
}

// A passing note between two melody notes, taken from the scale.
export function between(scale, a, b) {
  const mid = (a + b) / 2;
  let best = null;
  for (let m = Math.floor(mid) - 4; m <= mid + 5; m++) {
    if (!has(scale, m)) continue;
    const score = Math.abs(m - mid) + (m === a || m === b ? 2.5 : 0);
    if (!best || score < best[0]) best = [score, m];
  }
  return best ? best[1] : a;
}
