import { play } from '../public/js/match.js';
const [a,b,from,to] = [process.argv[2], process.argv[3], parseInt(process.argv[4]), parseInt(process.argv[5])];
for (let s = from; s <= to; s++) { const t0=performance.now(); const r = play(s, [a,b]); console.log(s, 'winner', r.winner, 'sec', r.seconds.toFixed(0), 'stars', r.stars.join('/'), 'units', r.units.join('/'), 'timedOut', r.timedOut, 'ms', (performance.now()-t0).toFixed(0)); }
