// Finds good film seeds: PINBALL_SCRIPT=reel.ts node scripts/check.mjs tables/x.json <from> <to> <seconds>
import { readFileSync } from 'node:fs';
import { Game, Table } from '../src/engine/game';
import { AutoPlayer, SKILL } from '../src/engine/player';
const [file, a, b, sec, skill = 'sharp'] = process.argv.slice(2); const T = new Table(JSON.parse(readFileSync(file, 'utf8')));
for (let i = +a; i < +b; i++) { const g = new Game(T, String(i), { quiet: true }), p = new AutoPlayer(g, String(i), SKILL[skill]); const ev: string[] = []; const d = g.dispatch.bind(g); g.dispatch = (n) => { if (!/^(lit|timer|ball start|ball launched|game start|bumper|sling|target|lane|spinner|ramp|hole|flipper|enter|zone)/.test(n) && !/^hit (bump|neon|sling|lane|in|out|flip|spin|mph|vane|fly)/i.test(n)) ev.push(`${g.world.time.toFixed(1)}:${n.replace('complete ', '*').replace('hit ', '')}`); d(n); }; g.start(); while (g.world.time < +sec && g.phase !== 'over') { p.tick(); g.step(); }
  const mb = ev.filter((e) => /release the|they are here|multiball$|uprising|feast|pudding/.test(e))[0]; console.log(`${i}\t${g.score}\tdrained ${g.drained}\tmb ${mb ? parseFloat(mb) : '-'}\tjp ${ev.filter((e) => /:jackpot|super/.test(e)).length}\tramps ${ev.filter((e) => /:ramp/i.test(e)).length}\t${ev.join(' ')}`); }
