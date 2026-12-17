// quick look at how a table plays: bun scripts/sim.ts tables/x.json [games]
import { readFileSync } from 'fs';
import { flapGame } from '../src/engine/sim';
import { Table } from '../src/engine/game';
const T = new Table(JSON.parse(readFileSync(process.argv[2], 'utf8')));
const N = +(process.argv[3] ?? 30);
const t0 = performance.now(); let sec = 0, esc = 0, dr = 0, sea = 0, lost = 0, to = 0; const sc: number[] = [], per: number[] = []; const hits: Record<string, number> = {};
for (let i = 1; i <= N; i++) { const r = flapGame(T, i, 3); sec += r.seconds; esc += r.escaped; dr += r.drained; sea += r.searches; lost += r.lost; to += +r.timedOut; sc.push(r.score); per.push(...r.perBall); for (const k in r.hits) hits[k] = (hits[k] ?? 0) + r.hits[k]; }
const ms = performance.now() - t0; sc.sort((a, b) => a - b); per.sort((a, b) => a - b);
console.log(`${N} games  ${sec.toFixed(0)}s of play in ${(ms / 1000).toFixed(2)}s (${(sec * 1000 / ms).toFixed(0)}x)  escaped ${esc}  drained ${dr}/${N * 3}  searches ${sea} lost ${lost} timeouts ${to}`);
console.log(`score median ${sc[N >> 1]} max ${sc[N - 1]}   ball time median ${per[per.length >> 1].toFixed(1)} p10 ${per[Math.floor(per.length * .1)].toFixed(1)} p90 ${per[Math.floor(per.length * .9)].toFixed(1)} max ${per[per.length - 1].toFixed(0)}`);
console.log(Object.entries(hits).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(v / N).toFixed(1)}`).join(', '));
