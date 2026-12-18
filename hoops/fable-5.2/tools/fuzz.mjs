// Fuzz test: matches where "humans" mash random inputs. Every match must still finish without exceptions.
import { createGame } from '../src/sim/game.js';
import { makeRng } from '../src/sim/rng.js';
const n = +(process.argv[2] || 20);
let bad = 0, tot = 0;
for (let s = 1; s <= n; s++) {
  const r = makeRng(s * 7919);
  const humans = s % 4 === 0 ? [0, 1, 2, 3] : s % 4 === 1 ? [0] : s % 4 === 2 ? [0, 2] : [0, 1];
  const controllers = [0, 1, 2, 3].map((i) => (humans.includes(i) ? 'human' : 'cpu'));
  const g = createGame({ seed: s, teams: [s % 6, (s + 1 + (s % 5)) % 6 === s % 6 ? (s + 2) % 6 : (s + 1 + (s % 5)) % 6], controllers, levels: ['legend', 'mate', 'rookie', 'pro'], breakLen: 0 });
  g.start();
  const inp = [0, 1, 2, 3].map(() => ({ mx: 0, mz: 0, turbo: false, shoot: false, pass: false, shove: false }));
  let guard = 0;
  try {
    while (!g.done && guard++ < 120 * 60 * 60) {
      if (guard % 6 === 0) for (const i of humans) {
        const o = inp[i];
        if (r() < 0.2) { const a = r() * 6.283; const m = r() < 0.15 ? 0 : 1; o.mx = Math.cos(a) * m; o.mz = Math.sin(a) * m; }
        // bias toward the attacking rim so they actually score
        if (r() < 0.1) { o.mx = (g.players[i].team === 0 ? 1 : -1); o.mz = -Math.sign(g.players[i].z) * 0.3; }
        o.turbo = r() < 0.5; o.shoot = r() < 0.12 ? !o.shoot : o.shoot; o.pass = r() < 0.08; o.shove = r() < 0.05;
      }
      g.step(inp);
      for (const p of g.players) if (!isFinite(p.x) || !isFinite(p.y) || !isFinite(p.z)) throw new Error('NaN player ' + p.idx + ' state ' + p.state);
      if (!isFinite(g.ball.x) || !isFinite(g.ball.y)) throw new Error('NaN ball ' + g.ball.state);
      let holders = 0; for (const p of g.players) if (p.hasBall) holders++;
      if (holders > 1) throw new Error('two ball holders');
    }
    if (!g.done) { bad++; console.log('seed', s, 'did not finish', g.phase, g.clock, g.quarter); }
    tot += g.score[0] + g.score[1];
  } catch (e) { bad++; console.log('seed', s, 'threw', e.stack.split('\n').slice(0, 4).join(' | ')); }
}
console.log(`${n} fuzz matches, ${bad} bad, avg total score ${(tot / n).toFixed(0)}`);
