// Looks a few rows ahead and finds a line through them. Used twice: by the world
// generator, to prove that a stretch can be survived with clumsy hands, and by the bot.
import { MARBLE, plateX, obsX, hopS } from './rules.js';

const LIM = 3.6, STEP = 0.1, N = Math.round((2 * LIM) / STEP) + 1;
const X = new Float32Array(N); for (let i = 0; i < N; i++) X[i] = -LIM + i * STEP;

// All the moments that matter between row i-1 and row i.
export function checkpoints(rows, i, out, margin, obsMargin, useBeads) {
  const a = rows[i - 1], b = rows[i];
  const dt = b.t - a.t, db = b.beat - a.beat, ds = b.s - a.s;
  const from = out.length;
  for (let k = Math.max(0, i - 1); k <= Math.min(rows.length - 1, i + 1); k++) {
    for (const o of rows[k].obs) {
      const reach = o.r + MARBLE * 0.95;
      for (let q = -4; q <= 4; q++) {
        const so = o.s + (q / 4) * reach * 0.94;
        const u = (so - a.s) / ds;
        if (u < 0 || u > 1) continue;
        const half = Math.sqrt(Math.max(0, reach * reach - (so - o.s) ** 2));
        out.push({ t: a.t + u * dt, kind: 1, x: obsX(o, a.beat + u * db), w: half + obsMargin });
      }
    }
  }
  if (useBeads) for (const bd of b.beads) out.push({ t: a.t + bd.f * dt, kind: 2, x: bd.x, w: 0.5 });
  if (out.length - from > 1) { const part = out.splice(from).sort((p, q) => p.t - q.t); for (const p of part) out.push(p); }
  out.push({ t: b.t, kind: 0, row: b, plates: b.plates.filter((p) => !p.cracked).map((p) => ({ x: plateX(p, b.beat), w: Math.max(0.06, p.hw - margin), gold: p.lure ? 1 : 0 })) });
}

// Dynamic programme, backwards in time. Returns null when there is no way through,
// otherwise { cps, xs } with the x to be at for each checkpoint.
export function plan(rows, iNext, iLast, x0, t0, { speed, margin, obsMargin, beads = false, center = 1 }) {
  const cps = [];
  for (let i = iNext; i <= iLast; i++) checkpoints(rows, i, cps, margin, obsMargin, beads);
  while (cps.length && cps[0].t <= t0 + 1e-4) cps.shift();
  if (!cps.length) return { cps, xs: [] };
  const M = cps.length;
  const local = (c, x) => {
    if (c.kind === 0) {
      let best = Infinity;
      for (const p of c.plates) { const d = Math.abs(x - p.x); if (d <= p.w) best = Math.min(best, center * (d / p.w) ** 2 - p.gold * 0.4); }
      return best;
    }
    if (c.kind === 1) { const d = Math.abs(x - c.x); return d < c.w ? Infinity : 0.35 * Math.max(0, 1 - (d - c.w) / 0.5); }
    const d = Math.abs(x - c.x); return d < c.w ? 0.25 * (d / c.w) ** 2 : 0.5;
  };
  const next = new Int16Array(M * N);
  let cost = new Float32Array(N), prev = new Float32Array(N);
  for (let j = 0; j < N; j++) prev[j] = local(cps[M - 1], X[j]);
  for (let m = M - 2; m >= 0; m--) {
    const dt = Math.max(1e-4, cps[m + 1].t - cps[m].t);
    const win = Math.floor((speed * dt) / STEP + 1e-6);
    for (let j = 0; j < N; j++) {
      const l = local(cps[m], X[j]);
      let best = Infinity, arg = -1;
      if (l < Infinity) for (let k = Math.max(0, j - win); k <= Math.min(N - 1, j + win); k++) {
        if (prev[k] === Infinity) continue;
        const v = ((k - j) * STEP) / dt; const c = prev[k] + 0.012 * v * v * dt * 4;
        if (c < best) { best = c; arg = k; }
      }
      cost[j] = l + best; next[m * N + j] = arg;
    }
    [cost, prev] = [prev, cost];
  }
  // the first move, from where we are
  const dt0 = Math.max(1e-4, cps[0].t - t0);
  let best = Infinity, arg = -1;
  for (let k = 0; k < N; k++) {
    if (prev[k] === Infinity) continue;
    const d = Math.abs(X[k] - x0); if (d > speed * dt0 + STEP * 0.5) continue;
    const c = prev[k] + 0.012 * (d / dt0) ** 2 * dt0 * 4; if (c < best) { best = c; arg = k; }
  }
  if (arg < 0) return null;
  const xs = new Float32Array(M); let j = arg;
  for (let m = 0; m < M; m++) { xs[m] = X[j]; if (m < M - 1) j = next[m * N + j]; }
  return { cps, xs };
}
export { hopS };
