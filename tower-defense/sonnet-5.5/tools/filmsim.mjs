// Emulate the film director at 60fps in Node to see which waves the 60 s film covers.
import fs from 'node:fs';
import { Game } from '../web/sim.js';
import { Director } from '../web/film.js';
import { CFG } from '../web/data.js';
const orders = JSON.parse(fs.readFileSync(new URL('../win.json', import.meta.url).pathname, 'utf8'));
const startWave = +process.argv[2] || 13;
const g = new Game(1, { events: false });
const d = new Director(orders, { startWave });
const ui = { state: { paused: false, speed: 1, selected: null } };
d.reset(g);
let acc = 0, wall = 0; const dtReal = 1 / 60, DT = CFG.dt;
const marks = [];
while (wall < 60 && g.phase === 'play') {
  d.update(g, ui, dtReal);
  acc += dtReal * ui.state.speed;
  let n = 0;
  while (acc >= DT && n < 40) { d.beforeStep(g); g.step(); acc -= DT; n++; }
  if (n >= 40) acc = 0;
  wall += dtReal;
  if (Math.round(wall * 60) % 600 === 0) marks.push(`${Math.round(wall)}s: wave ${g.wave} lives ${g.lives} enemies ${g.enemies.length} speed ${ui.state.speed.toFixed(1)}`);
}
console.log(marks.join('\n'));
console.log('end', g.wave, g.phase, 'lives', g.lives);
