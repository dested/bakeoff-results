import { play } from '../public/js/match.js';
for (let g = 0; g < 200; g++) {
  const rot = g % 2; const seating = rot ? ['random', 'hard'] : ['hard', 'random'];
  const r = play(5000 + g, seating);
  const hardSeat = rot ? 1 : 0;
  if (r.winner !== hardSeat) console.log('LOSS seed', 5000 + g, 'seating', seating.join(','), JSON.stringify(r));
  else if (r.seconds > 200) console.log('long', 5000 + g, r.seconds.toFixed(0));
}
