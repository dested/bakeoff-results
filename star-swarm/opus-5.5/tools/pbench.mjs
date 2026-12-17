// node tools/pbench.mjs <nPerProc> <sides> [startSeed] [procs] [map] — runs bench.mjs in parallel and sums the results
import { spawn } from 'node:child_process';
const [n = 10, sides = 'hard,random', start = 1, procs = 4, map = ''] = process.argv.slice(2);
const runs = [];
for (let i = 0; i < +procs; i++) {
  runs.push(new Promise((res) => {
    const args = ['tools/bench.mjs', String(n), sides, String(+start + i * +n)];
    if (map) args.push(map);
    const c = spawn(process.execPath, args, { cwd: new URL('..', import.meta.url).pathname });
    let out = ''; c.stdout.on('data', (d) => (out += d)); c.stderr.on('data', (d) => (out += d)); c.on('close', () => res(out));
  }));
}
const outs = await Promise.all(runs);
const tot = {}; let none = 0, secs = 0, to = 0, wall = 0, games = 0;
for (const o of outs) {
  const line = o.trim().split('\n').pop();
  if (!/none=/.test(line)) { console.log(o); continue; }
  for (const m of line.matchAll(/(\w+#\d+)=(\d+)/g)) tot[m[1]] = (tot[m[1]] || 0) + +m[2];
  none += +line.match(/none=(\d+)/)[1]; secs += +line.match(/avgSec=(\d+)/)[1] * +n; to += +line.match(/timeouts=(\d+)/)[1];
  wall = Math.max(wall, +line.match(/wall=([\d.]+)/)[1]); games += +n;
}
console.log(`${sides}${map ? ' @' + map : ''} games=${games}: ` + Object.entries(tot).map(([k, v]) => `${k}=${v} (${(100 * v / games).toFixed(0)}%)`).join(' ') + ` none=${none} avgSec=${(secs / games).toFixed(0)} timeouts=${to} wall/game=${(wall / +n).toFixed(2)}s`);
