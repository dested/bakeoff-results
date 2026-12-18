// node tools/simbatch.mjs [n] [firstSeed] : plays n headless matches and prints a summary
import { simulateMatch } from '../src/sim/game.js';
const n = +(process.argv[2] || 50), first = +(process.argv[3] || 1);
const verbose = process.argv.includes('-v');
let tot = 0, dunks = 0, ots = 0, min = 999, max = 0, maxT = 0;
const tally = {};
const t0 = performance.now();
const box = { fga: 0, fgm: 0, tpa: 0, tpm: 0, stl: 0, blk: 0, reb: 0, ast: 0, shoves: 0, dunks: 0 };
for (let i = 0; i < n; i++) {
  const t1 = performance.now();
  const r = simulateMatch(first + i, { tally: true });
  const ms = performance.now() - t1; maxT = Math.max(maxT, ms);
  if (!r.finished) console.log('NOT FINISHED seed', first + i);
  tot += r.score[0] + r.score[1]; dunks += r.dunks; if (r.quarters > 4) ots++;
  min = Math.min(min, r.score[0], r.score[1]); max = Math.max(max, r.score[0], r.score[1]);
  for (const k in r.tally) tally[k] = (tally[k] || 0) + r.tally[k];
  for (const b of r.box) for (const k in box) box[k] += b[k];
  if (verbose || n <= 12) console.log(String(first + i).padStart(4), r.teams.join(' v '), r.score.join('-'), 'q' + r.quarters, 'dunks', r.dunks, 'sec', r.seconds, 'sim', r.simSeconds, ms.toFixed(0) + 'ms', r.quarterScores.map((q) => q.join(',')).join(' | '));
}
const per = (v) => (v / n).toFixed(1);
console.log(`\n${n} matches in ${((performance.now() - t0) / 1000).toFixed(1)}s (slowest ${maxT.toFixed(0)}ms)  avg team score ${(tot / n / 2).toFixed(1)}  min ${min} max ${max}  OT games ${ots}  dunks/game ${per(dunks)}`);
console.log('per game:', Object.keys(tally).sort().map((k) => `${k} ${per(tally[k])}`).join('  '));
console.log('box/game:', Object.keys(box).map((k) => `${k} ${per(box[k])}`).join('  '), ` FG% ${(100 * box.fgm / box.fga).toFixed(1)}  3P% ${(100 * box.tpm / Math.max(1, box.tpa)).toFixed(1)}`);
