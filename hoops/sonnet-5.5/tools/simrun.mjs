// node tools/simrun.mjs [count] [firstSeed] [difficulty]
import { runMatch } from '../src/sim/match.js';
const n = +(process.argv[2] || 10), s0 = +(process.argv[3] || 1), diff = +(process.argv[4] ?? 1);
const t0 = Date.now();
const res = [];
for (let i = 0; i < n; i++) {
  const t = Date.now();
  const r = runMatch(s0 + i, { difficulty: diff });
  r.ms = Date.now() - t; res.push(r);
  console.log(`seed ${s0 + i}: ${r.score.join('-')} q=${r.quarters} dunks=${r.dunks} sec=${r.seconds} ms=${r.ms} done=${r.done}`);
}
const tot = res.map((r) => r.score[0] + r.score[1]);
const avg = tot.reduce((a, b) => a + b, 0) / tot.length;
console.log('avg total', avg.toFixed(1), 'min', Math.min(...tot), 'max', Math.max(...tot), 'time', Date.now() - t0, 'ms');
const ev = {};
for (const r of res) for (const k in r.ev) ev[k] = (ev[k] || 0) + r.ev[k] / n;
console.log(Object.entries(ev).map(([k, v]) => `${k}:${v.toFixed(1)}`).join(' '));
