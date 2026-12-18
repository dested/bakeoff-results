// Finds a seed whose opening ~40 s (showtime AI, film teams) is the most eventful. node tools/filmseed.mjs [n] [t0] [t1]
import { createGame } from '../src/sim/game.js';
const n = +(process.argv[2] || 1500), a = +(process.argv[3] || 1), b = +(process.argv[4] || 4);
const res = [];
for (let seed = 1; seed <= n; seed++) {
  const g = createGame({ seed, teams: [a, b], controllers: ['cpu', 'cpu', 'cpu', 'cpu'], levels: ['show', 'show', 'show', 'show'], breakLen: 3 });
  g.start();
  let sc = 0; const log = []; const kinds = new Set(); let fire = 0, big = 0, miss = 0;
  while (g.time < 40) {
    g.step(null);
    for (const e of g.events) {
      const t = g.time;
      if (e.type === 'dunk') { sc += 2 + e.power * 2 + (e.poster >= 0 ? 3 : 0) + (e.oop ? 3 : 0); kinds.add('d' + e.variant); if (e.power >= 2) big++; log.push(`${t.toFixed(1)} ${e.name}${e.poster >= 0 ? '+POSTER' : ''}`); }
      else if (e.type === 'score' && e.pts === 3) { sc += 3; kinds.add('three'); log.push(`${t.toFixed(1)} three`); }
      else if (e.type === 'block') { sc += 3; kinds.add('block'); log.push(`${t.toFixed(1)} block`); }
      else if (e.type === 'steal') { sc += 2; kinds.add('steal'); log.push(`${t.toFixed(1)} steal`); }
      else if (e.type === 'shove' && e.down) { sc += 1.5; kinds.add('shove'); log.push(`${t.toFixed(1)} shove`); }
      else if (e.type === 'fire_on') { sc += 14; fire++; kinds.add('fire'); log.push(`${t.toFixed(1)} FIRE p${e.p}`); }
      else if (e.type === 'miss') { miss++; }
      else if (e.type === 'shotclock') sc -= 6;
    }
  }
  sc += kinds.size * 2.5 - miss * 0.8;
  if (Math.abs(g.score[0] - g.score[1]) <= 4) sc += 3;
  res.push({ seed, sc, score: g.score.join('-'), big, fire, log: log.join(', ') });
}
res.sort((x, y) => y.sc - x.sc);
for (const r of res.slice(0, 6)) console.log(r.seed, r.sc.toFixed(1), r.score, 'big', r.big, 'fire', r.fire, '|', r.log);
