import { SPOTS, cx, cy, SEGMENTS, PATH_PTS, PATH_LENGTH, TOWERS, UPG_FOR } from '../src/engine.js';

function distToPath(x, y) {
  let best = 1e9;
  for (const s of SEGMENTS.segs) {
    const dx = s.b.x - s.a.x, dy = s.b.y - s.a.y;
    const t = Math.max(0, Math.min(1, ((x - s.a.x) * dx + (y - s.a.y) * dy) / (dx * dx + dy * dy)));
    const px = s.a.x + t * dx, py = s.a.y + t * dy;
    best = Math.min(best, Math.hypot(x - px, y - py));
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
const rows = SPOTS.map((s) => {
  const x = cx(s.x), y = cy(s.y);
  return { ...s, d: distToPath(x, y), c112: coverage(x, y, 112), c215: coverage(x, y, 215) };
});
console.log('path length', PATH_LENGTH.toFixed(0), 'samples', samples.length);
console.log('TOTAL SPOTS', rows.length);
const best = rows.filter((r) => r.d < 130).sort((a, b) => b.c215 - a.c215);
console.log('good spots (d<130) count', best.length);
console.log(best.slice(0, 60).map((r) => `${r.x},${r.y} d${r.d.toFixed(0)} c112=${r.c112} c215=${r.c215}`).join('\n'));
if (process.argv[2] === 'grid') {
  for (let y = 0; y < 15; y++) {
    let line = '';
    for (let x = 0; x < 25; x++) {
      const r = rows.find((z) => z.x === x && z.y === y);
      if (!r) line += ' . ';
      else line += String(Math.min(99, Math.round(r.c215 / 5))).padStart(3, ' ');
    }
    console.log(line);
  }
}
