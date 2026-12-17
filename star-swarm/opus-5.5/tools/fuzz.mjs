// Plays many matches with random side counts and kinds; checks the result shape and timing.
import { play } from '../web/js/game.js';
import { RNG } from '../web/js/rng.js';
const n = +(process.argv[2] || 20), start = +(process.argv[3] || 1);
const rng = new RNG('fuzz' + start);
const kinds = ['easy', 'medium', 'hard', 'random'];
let bad = 0, maxWall = 0, timeouts = 0;
for (let i = 0; i < n; i++) {
  const k = 2 + rng.int(5);
  const sides = Array.from({ length: k }, () => rng.pick(kinds));
  const seed = rng.next() < 0.5 ? start * 1000 + i : `s${start}-${i}`;
  const t0 = Date.now();
  let r;
  try { r = play(seed, sides); } catch (e) { console.log('THROW', seed, sides.join(','), e.stack); bad++; continue; }
  const wall = Date.now() - t0; maxWall = Math.max(maxWall, wall);
  const ok = r && Number.isInteger(r.winner) && r.winner >= -1 && r.winner < sides.length && typeof r.seconds === 'number' && Number.isInteger(r.orders);
  if (!ok || r.winner < 0) { console.log('BAD', seed, sides.join(','), JSON.stringify(r)); bad++; }
  if (r.seconds >= 1199) timeouts++;
}
console.log(`fuzz ${n}: bad=${bad} timeouts=${timeouts} maxWall=${maxWall}ms`);
