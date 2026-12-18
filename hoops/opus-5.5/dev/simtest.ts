declare const process: { argv: string[] };
import { simulate } from '../src/sim/sim';
const N = Number(process.argv[2] || 50);
const t0 = performance.now();
const res = [];
let tot = 0, ot = 0, dunks = 0, minS = 1e9, maxS = 0;
for (let i = 1; i <= N; i++) {
  const r = simulate(i);
  res.push(r);
  tot += r.score[0] + r.score[1]; dunks += r.dunks; if (r.quarters > 4) ot++;
  minS = Math.min(minS, r.score[0], r.score[1]); maxS = Math.max(maxS, r.score[0], r.score[1]);
  if (i <= 12 || process.argv[3]) console.log(i, r.teams.join(' v '), r.score.join('-'), 'Q', r.quarters, 'dunks', r.dunks, 'sec', r.seconds, JSON.stringify(r.periodScores));
}
const ms = performance.now() - t0;
console.log(`avg total ${(tot / N).toFixed(1)}  avg team ${(tot / N / 2).toFixed(1)}  min ${minS} max ${maxS}  OT ${ot}/${N}  dunks/game ${(dunks / N).toFixed(1)}  ms/game ${(ms / N).toFixed(0)}`);
// aggregate player stats
const agg: Record<string, any> = {};
for (const r of res) for (const [k, v] of Object.entries(r.stats)) { const a = agg[k] ??= { g: 0 }; a.g++; for (const [kk, vv] of Object.entries(v as any)) a[kk] = (a[kk] ?? 0) + (vv as number); }
for (const [k, a] of Object.entries(agg)) console.log(k.padEnd(10), Object.entries(a).filter(([kk]) => kk !== 'g').map(([kk, vv]) => `${kk}:${((vv as number) / a.g).toFixed(1)}`).join(' '), `FG%:${(a.fgm / a.fga * 100).toFixed(0)} 3P%:${(a.tpm / Math.max(1, a.tpa) * 100).toFixed(0)}`);
