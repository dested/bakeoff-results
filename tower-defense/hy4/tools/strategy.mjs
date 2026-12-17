import { Game, DT, play, SPOTS, cx, cy, SEGMENTS, PATH_LENGTH, TOWERS, UPG, UPG_FOR } from '../src/engine.js';

function distToPath(x, y) {
  let best = 1e9;
  for (const s of SEGMENTS.segs) {
    const dx = s.b.x - s.a.x, dy = s.b.y - s.a.y;
    const t = Math.max(0, Math.min(1, ((x - s.a.x) * dx + (y - s.a.y) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(x - (s.a.x + t * dx), y - (s.a.y + t * dy)));
  }
  return best;
}
const samples = [];
for (let d = 0; d < PATH_LENGTH; d += 12) {
  const segs = SEGMENTS.segs;
  let lo = 0, hi = segs.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (segs[m].start + segs[m].len < d) lo = m + 1; else hi = m; }
  const s = segs[lo], k = d - s.start;
  samples.push({ x: s.a.x + s.ux * k, y: s.a.y + s.uy * k });
}
export function coverage(x, y, range) {
  let n = 0;
  for (const p of samples) if (Math.hypot(p.x - x, p.y - y) <= range) n++;
  return n;
}
export const RANKED = SPOTS.map((s) => {
  const x = cx(s.x), y = cy(s.y);
  return { x: s.x, y: s.y, d: distToPath(x, y), c: coverage(x, y, 150), c215: coverage(x, y, 215) };
}).filter((s) => s.d < 155).sort((a, b) => b.c215 - a.c215 || a.d - b.d);

export const TOP = RANKED.slice(0, 100);

export function sim(policy, seed = 1, opts = {}) {
  const g = new Game(seed, { captureEvents: false, autoAdvance: true });
  if (opts.lives) g.lives = opts.lives;
  const orders = [];
  let steps = 0;
  let lastWave = 0;
  while (!g.over && steps < 60 * 60 * 45) {
    if (g.phase === 'wave' && g.waveTime === 0) { /* wave just started */ }
    if (g.wave !== lastWave && g.phase === 'wave') {
      lastWave = g.wave;
      const list = policy(g, g.wave) || [];
      for (const o of list) {
        const res = g.order({ ...o, wave: g.wave });
        if (res.ok) orders.push({ ...o, wave: g.wave });
      }
    }
    g.step(DT);
    steps++;
  }
  return { result: { wave: g.wave, lives: g.lives, won: g.won }, orders, g };
}

export function verify(seed, orders) {
  return play(seed, orders);
}
