import { play } from '../public/js/match.js';
const sides = process.argv[2].split(','); const from = +process.argv[3], to = +process.argv[4];
for (let s = from; s <= to; s++) { const t0=performance.now(); const r = play(s, sides); console.log(s, 'winner', r.winner, 'sec', r.seconds.toFixed(0), 'stars', r.stars.join('/'), 'units', r.units.join('/'), 'timedOut', r.timedOut, 'ms', (performance.now()-t0).toFixed(0)); }
