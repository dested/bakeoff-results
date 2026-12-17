// How well does the autoplayer do? bun scripts/ai.ts tables/x.json [games] [skill] [maxSeconds]
import { readFileSync } from 'fs';
import { Game, Table } from '../src/engine/game';
import { AutoPlayer, SKILL } from '../src/engine/player';
const T = new Table(JSON.parse(readFileSync(process.argv[2], 'utf8'))); const N = +(process.argv[3] ?? 5), sk = SKILL[process.argv[4] ?? 'good'], max = +(process.argv[5] ?? 600);
const hits: Record<string, number> = {}; let sec = 0, dr = 0; const t0 = performance.now(); let worst = 0;
for (let i = 1; i <= N; i++) { const g = new Game(T, i, { balls: 3, quiet: true }); const a = new AutoPlayer(g, i, sk); const h = g.hit.bind(g); g.hit = (k, p, b, v) => { const id = (k === 'enter' ? 'enter ' : '') + T.parts[p].id; hits[id] = (hits[id] ?? 0) + 1; h(k, p, b, v); }; const ev: string[] = []; const ds = g.dispatch.bind(g); g.dispatch = (n) => { if (/multiball|jackpot|mode|complete|lock/i.test(n)) ev.push(`${g.world.time.toFixed(0)}:${n}`); ds(n); };
  g.start(); while (g.phase !== 'over' && g.world.time < max) { const th = a.thinking; a.tick(); worst = Math.max(worst, a.thinking - th); g.step(); } sec += g.world.time; dr += g.drained; console.log(`seed ${i} score ${g.score} time ${g.world.time.toFixed(0)}s drained ${g.drained} esc ${g.escaped} thought ${(a.thinking / g.world.steps).toFixed(1)}x  ${ev.slice(0, 14).join(' ')}`); }
console.log(`per ball ${(sec / Math.max(1, dr)).toFixed(1)}s  wall ${((performance.now() - t0) / 1000).toFixed(1)}s for ${sec.toFixed(0)}s  worst burst ${worst} steps`); console.log(Object.entries(hits).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(v / (sec / 60)).toFixed(1)}`).join(', '), '(per minute)');
