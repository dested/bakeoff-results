// Which sideways positions can be survived? A small dynamic programme over a grid of positions.
// The generator uses it to refuse stretches that could trap somebody; the bot uses it to look ahead.
import { EDGE, R, VMAX, RIM, blocks, flightY } from './rules.js';
export const CELLS = 89, CELL = 0.1, SUB = 12;
export const cellU = (c) => c * CELL - EDGE;
export const uCell = (u) => Math.max(0, Math.min(CELLS - 1, Math.round((u + EDGE) / CELL)));

/** Cells where a marble may land on row `b`. `rim` is how far past the edge counts (negative: keep inside). */
export function landing(b, rim = 0) {
  const ok = new Uint8Array(CELLS);
  for (const s of b.shapes) {
    const lo = s.u - s.half - rim, hi = s.u + s.half + rim;
    for (let c = 0; c < CELLS; c++) {
      const u = cellU(c);
      if (u < lo || u > hi) continue;
      if (s.hole && Math.abs(u - s.u) < s.hole - rim) continue;
      ok[c] = 1;
    }
  }
  for (const o of b.obs) if (o.p < 0.05)
    for (let c = 0; c < CELLS; c++) if (ok[c] && blocks(o, b.s, cellU(c), b.y + R, b.beat, 0.06)) ok[c] = 0;
  return ok;
}

/** Obstacles that matter during the hop a -> b, or null. */
export function inFlight(a, b) {
  let l = null;
  for (const o of a.obs) (l || (l = [])).push(o);
  for (const o of b.obs) if (o.p < 0.2) (l || (l = [])).push(o);
  return l;
}

/** Positions blocked at sub-step k (0..SUB) of the hop a -> b. Returns null when nothing is. */
export function blockedAt(a, b, list, k, pad) {
  const p = k / SUB, s = a.s + (b.s - a.s) * p, y = flightY(a, b, p) + R, beat = a.beat + a.hop * p;
  let bad = null;
  for (const o of list) {
    if (Math.abs(s - o.s) > o.r + 1) continue;
    for (let c = 0; c < CELLS; c++) if (blocks(o, s, cellU(c), y, beat, pad)) (bad || (bad = new Uint8Array(CELLS)))[c] = 1;
  }
  return bad;
}

function dilate(set, n) {
  const out = new Uint8Array(CELLS);
  let last = -1e9;
  for (let c = 0; c < CELLS; c++) { if (set[c]) last = c; if (c - last <= n) out[c] = 1; }
  last = 1e9;
  for (let c = CELLS - 1; c >= 0; c--) { if (set[c]) last = c; if (last - c <= n) out[c] = 1; }
  return out;
}

/** From which landing positions on row a can row b's `good` cells be reached, steering at `speed`? */
export function backOne(a, b, good, speed, pad = 0.05) {
  const list = inFlight(a, b);
  if (!list) return dilate(good, Math.floor(speed * (a.dur - 0.05) / CELL));
  let v = good;
  const step = speed * a.dur / SUB / CELL;
  let acc = 0;
  for (let k = SUB - 1; k >= 0; k--) {
    acc += step; const n = Math.floor(acc + 1e-6); acc -= n;
    v = dilate(v, n);
    const bad = blockedAt(a, b, list, k, pad);
    if (bad) for (let c = 0; c < CELLS; c++) if (bad[c]) v[c] = 0;
  }
  return v;
}

/**
 * Checks a run of rows. Two promises are kept:
 *   every place you can safely land has a way on, at a brisk but human speed;
 *   the intended line can be steered without hurrying.
 */
export function fair(rows) {
  const n = rows.length;
  let hard = landing(rows[n - 1]), easy = hard;
  for (let i = n - 2; i >= 0; i--) {
    const a = rows[i], b = rows[i + 1], land = landing(a);
    const vh = backOne(a, b, hard, VMAX * 0.8), ve = backOne(a, b, easy, VMAX * 0.56, 0.12);
    let any = 0;
    for (let c = 0; c < CELLS; c++) { if (land[c]) { any++; if (!vh[c]) return false; } ve[c] &= land[c]; }
    if (!any || !ve[uCell(a.path)]) return false;
    hard = land; easy = ve;
  }
  return true;
}
