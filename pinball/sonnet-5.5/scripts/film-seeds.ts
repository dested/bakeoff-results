// Rank seeds by how much happens in the first minute of the machine playing itself:
//   node scripts/film-seeds.ts [from] [to] [table]
// The film page (?film=1) plays one fixed seed; this is how it was chosen.
import fs from 'node:fs';
import { Bot } from '../src/engine/bot.ts';
import { Game } from '../src/engine/game.ts';
import { compileTable } from '../src/engine/table.ts';

const [from = '1', to = '8', id = 'abyss'] = process.argv.slice(2);
const table = compileTable(JSON.parse(fs.readFileSync(new URL(`../tables/${id}.json`, import.meta.url), 'utf8')));
const SECONDS = 57.5; // the film is 60 s including the opening sweep

for (let seed = Number(from); seed <= Number(to); seed++) {
  const g = new Game(table, seed, { balls: 3 });
  const bot = new Bot();
  const first: Record<string, number> = {};
  const n: Record<string, number> = {};
  let quiet = 0;
  let longestQuiet = 0;
  const busy = new Array<number>(58).fill(0); // things happening, second by second
  while (g.phase !== 'over' && g.time < SECONDS) {
    bot.drive(g);
    g.step();
    quiet += 0.001;
    for (const f of g.fx) {
      let k = '';
      if (f.t === 'msg') k = f.text.replace(/[0-9,]+X? ?/g, '').trim();
      else if (f.t === 'ev') k = f.e.k === 'rampExit' ? `ramp${f.e.i}` : f.e.k;
      if (!k) continue;
      n[k] = (n[k] ?? 0) + 1;
      first[k] ??= Math.round(g.time);
      if (/bumper|sling|target|drop|ramp|saucer|spinner|rollover|JACKPOT|MULTIBALL|LOCK/.test(k)) {
        quiet = 0;
        busy[Math.min(57, Math.floor(g.time))] += k === 'spinner' ? 0.2 : 1;
      }
    }
    longestQuiet = Math.max(longestQuiet, quiet);
    g.fx.length = 0;
  }
  const cap = (k: string, c: number) => Math.min(c, n[k] ?? 0);
  let v = cap('bumper', 14) * 2 + cap('drop', 6) * 4 + cap('target', 6) * 2 + cap('ramp0', 5) * 5 + cap('ramp1', 5) * 5 + cap('saucer', 6) * 2 + cap('JACKPOT', 10) * 3 + cap('spinner', 10) + cap('rollover', 4) * 4;
  if (n['MULTIBALL']) v += 60 - Math.abs((first['MULTIBALL'] ?? 0) - 22) * 1.5;
  if (first['BALL LOCKED'] !== undefined) v += 25;
  if (n['SKILL SHOT']) v += 30;
  if (n['THE TRENCH']) v += 60;
  if (n['ORBIT COMPLETE']) v += 15;
  if (n['BALL SAVED']) v += 10;
  v -= longestQuiet * 12;
  // the opening matters most: reward every early second with something in it, cap the pile-ups
  for (let s = 3; s < 58; s++) v += Math.min(2, busy[s]) * (s < 22 ? 5 : 1.5);
  if (first['MULTIBALL'] !== undefined && first['MULTIBALL'] < 30) v += 25;
  const keys = ['SKILL SHOT', 'BALL LOCKED', 'MULTIBALL', 'THE TRENCH', 'ORBIT COMPLETE', 'EXTRA BALL'];
  const early = busy.slice(3, 22).filter((x) => x > 0).length;
  console.log(
    `seed ${seed} value ${v.toFixed(0)} busyEarly ${early}/19 score ${g.score} quiet ${longestQuiet.toFixed(1)} bumper ${n.bumper ?? 0} drop ${n.drop ?? 0} ramps ${(n.ramp0 ?? 0) + (n.ramp1 ?? 0)} jackpot ${n.JACKPOT ?? 0} drain ${n.drain ?? 0} ${keys.filter((k) => first[k] !== undefined).map((k) => `${k}@${first[k]}`).join(' ')}`,
  );
}
