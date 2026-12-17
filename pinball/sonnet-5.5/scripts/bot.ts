// Watch the autoplayer headlessly: node scripts/bot.ts [table] [seed...] 
import fs from 'node:fs';
import { Bot } from '../src/engine/bot.ts';
import { Game } from '../src/engine/game.ts';
import { compileTable } from '../src/engine/table.ts';

const [id = 'abyss', ...seeds] = process.argv.slice(2);
const table = compileTable(JSON.parse(fs.readFileSync(new URL(`../tables/${id}.json`, import.meta.url), 'utf8')));
const LIMIT = Number(process.env.SECONDS ?? 90);
for (const seed of (seeds.length ? seeds : ['1', '2', '3']).map(Number)) {
  const g = new Game(table, seed);
  const bot = new Bot();
  const log: string[] = [];
  let drains = 0;
  const count: Record<string, number> = {};
  const t0 = performance.now();
  while (g.phase !== 'over' && g.time < LIMIT) {
    bot.drive(g);
    g.step();
    for (const f of g.fx) {
      if (f.t === 'msg') log.push(`${g.time.toFixed(1)} ${f.text}`);
      else if (f.t === 'ev') {
        const k = f.e.k === 'rampExit' || f.e.k === 'rampFail' ? f.e.k + f.e.i : f.e.k;
        count[k] = (count[k] ?? 0) + 1;
        if (f.e.k === 'drain') drains++;
      }
    }
    g.fx.length = 0;
  }
  console.log(`seed ${seed}: score ${g.score} t=${g.time.toFixed(0)}s ball ${g.ballNo} drains ${drains} (${((performance.now() - t0) / 1000).toFixed(1)}s cpu)`);
  console.log('  ', log.join(' | '));
  console.log('  ', JSON.stringify(count));
}
