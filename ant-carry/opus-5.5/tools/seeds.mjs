// Runs seeds without a browser, with the same simulation files the page uses, and prints one line per seed.
//   node tools/seeds.mjs [first=1] [count=10] [ants=180] [limit in simulated minutes=30]
import { World } from '../src/sim/world.ts';

const [first = 1, count = 10, ants = 180, limit = 30] = process.argv.slice(2).map(Number);
const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
let ok = 0;
console.log('seed  slit 1  slit 2  visits to the dead end  longest jam');
for (let seed = first; seed < first + count; seed++) {
  const w = new World(seed, ants);
  let visits = 0;
  let inside = false;
  let still = 0;
  let jam = 0;
  while (!w.done && w.time < limit * 60) {
    w.step();
    const l = w.load;
    // The dead end: stem through the first slit, crossbar still behind it.
    const tip = l.x + l.cos * 4.9;
    if (w.through === 0 && l.cos > 0.7 && tip > 2) {
      if (!inside) visits++;
      inside = true;
    } else if (tip < 0) inside = false;
    still = Math.hypot(l.vx, l.vy) + Math.abs(l.va) < 0.06 ? still + 1 / 30 : 0;
    jam = Math.max(jam, still);
  }
  if (w.done) ok++;
  const at = (k) => (w.clearedAt[k] === undefined ? '-' : clock(w.clearedAt[k])).padStart(6);
  console.log(`${String(seed).padStart(4)}  ${at(0)}  ${at(1)}  ${String(visits).padStart(22)}  ${jam.toFixed(0).padStart(9)} s${w.done ? '' : '  NOT THROUGH'}`);
}
console.log(`${ok} of ${count} got through both slits within ${limit} simulated minutes, ${ants} ants.`);
