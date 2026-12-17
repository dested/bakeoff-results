// Replays the film director's pacing at 60 fps without drawing, to see when the match is decided.
import { createMatch } from '../web/js/game.js';
import { generateMap } from '../web/js/maps.js';
import { DT, ST_ENGAGED } from '../web/js/sim.js';
const f = { seed: 'film-10', gen: 5, sides: ['hard', 'hard', 'hard', 'hard', 'hard'], endAt: 236, finishAt: 49, preroll: 30 };
const fps = +(process.argv[2] || 60);
const { sim, controllers } = createMatch({ seed: f.seed, sides: f.sides, map: generateMap(f.seed, f.gen) });
let speed = 2.5, acc = 0, tension = 0, real = 0, decidedAt = -1;
for (let t = 0; t < f.preroll / DT; t++) { for (const c of controllers) c.update(sim); sim.step(); }
const log = [];
for (let frame = 0; frame < fps * 62; frame++) {
  const dt = 1 / fps; real += dt;
  let target;
  if (sim.winner >= 0) target = 1.0;
  else if (sim.time >= f.endAt - 1) target = 1.6;
  else { const base = (f.endAt - sim.time) / Math.max(4, f.finishAt - real); target = Math.max(1.2, Math.min(6, base * (1.3 - 0.7 * Math.min(1, tension * 3)))); if (real < 3.5) target = Math.min(target, 1.6); }
  speed += (target - speed) * Math.min(1, dt * 1.5);
  acc += dt * speed; let steps = 0;
  while (acc >= DT && steps < 12) { if (sim.winner < 0) for (const c of controllers) c.update(sim); sim.step(); sim.events.length = 0; acc -= DT; steps++; }
  if (steps >= 12) acc = 0;
  let eng = 0; for (let i = 0; i < sim.hi; i += 3) if (sim.u.st[i] === ST_ENGAGED) eng++;
  tension += (Math.min(1, eng * 3 / 120) - tension) * Math.min(1, dt * 1.5);
  if (sim.winner >= 0 && decidedAt < 0) { decidedAt = real; console.log('decided game time', sim.time.toFixed(1)); }
  if (frame % (fps * 4) === 0) log.push(`${real.toFixed(0)}s game=${sim.time.toFixed(0)} speed=${speed.toFixed(2)} tension=${tension.toFixed(2)} units=${sim.count} alive=${Array.from(sim.alive).slice(1, 6).join('')}`);
}
console.log(log.join('\n'));
console.log('decided at real', decidedAt.toFixed(1), 's, winner', sim.winner, 'game time', sim.time.toFixed(1));
