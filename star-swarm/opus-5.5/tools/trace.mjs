import { createMatch } from '../web/js/game.js';
const seed = +(process.argv[2] || 1);
const sides = (process.argv[3] || 'hard,random').split(',');
const map = process.argv[4] || null;
const every = +(process.env.EVERY || 20);
const { sim, controllers } = createMatch({ seed, sides, map });
controllers.forEach((c) => c && (c.debug = true));
let lastLog = 0;
while (sim.winner < 0 && sim.time < (+process.env.MAXT || 400)) {
  for (const c of controllers) c && c.update(sim);
  sim.step();
  if (sim.time - lastLog >= every) {
    lastLog = sim.time;
    const parts = [];
    for (let p = 1; p <= sim.players; p++) parts.push(`P${p}(${sides[p-1]}) stars=${sim.starsOf[p]} prod=${sim.prodOf[p].toFixed(1)} units=${sim.unitsOf[p]} orders=${sim.orders[p]}`);
    console.log(sim.time.toFixed(0) + 's', parts.join(' | '), 'total', sim.count);
    if (process.env.LOG) for (const c of controllers) if (c && c.log) { console.log('  ', c.p, c.log.slice(-8).join(' ; ')); c.log.length = 0; }
  }
}
console.log('winner', sim.winner, 'time', sim.time.toFixed(1));
console.log(sim.stars.map(s => `${s.id}:o${s.owner} L${s.level}/${s.maxLevel} cnt[${Array.from(s.cnt).join(',')}] hp${s.hp}`).join('\n'));
