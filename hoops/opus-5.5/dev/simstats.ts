declare const process: { argv: string[] };
import { Game } from '../src/sim/game';
import { demoConfig } from '../src/sim/sim';
const N = Number(process.argv[2] || 10);
const tally: Record<string, number> = {};
const add = (k: string, n = 1) => tally[k] = (tally[k] ?? 0) + n;
for (let s = 1; s <= N; s++) {
  const g = new Game(demoConfig(s));
  let lastDunkStartDist = 0;
  while (!g.done) {
    g.step();
    for (const e of g.events) {
      if (e.t === 'score') { add('score_' + e.kind + (e.oop ? '_oop' : '')); add('pts', e.pts); if (e.lucky) add('lucky'); if (e.swish) add('swish'); if (e.goaltend) add('goaltend'); if (e.buzzer) add('buzzerBeater'); }
      else if (e.t === 'shot') { add('shot_' + e.kind); add('pctsum_' + e.kind, e.pct); add('contest_' + e.kind, e.contested); add('dist_' + e.kind, e.dist); if (e.grade) add('grade_' + e.grade); }
      else if (e.t === 'dunkStart') add('dunkStart_' + e.dunk);
      else if (e.t === 'miss') add('miss_' + e.kind + (e.airball ? '_air' : ''));
      else if (['steal', 'intercept', 'block', 'shove', 'shotClock', 'fireOn', 'warm', 'rebound', 'leadChange', 'swipe', 'pass'].includes(e.t)) add(e.t + ((e as any).dunk ? '_dunk' : '') + ((e as any).knockdown ? '_kd' : '') + ((e as any).hadBall ? '_ball' : '') + ((e as any).oop ? '_oop' : ''));
    }
    g.events.length = 0;
  }
}
for (const k of Object.keys(tally).sort()) console.log(k.padEnd(22), (tally[k] / N).toFixed(1));
