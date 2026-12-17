// Find a self-playing match that tells a good story in about a minute.
// node tools/filmsearch.mjs <map|gen:N> <sides> <fromSeed> <count>
import { createMatch } from '../web/js/game.js';
import { generateMap } from '../web/js/maps.js';
const [,, mapArg = 'gen:4', sidesArg = 'hard,hard,hard,hard', from = '1', count = '20'] = process.argv;
const sides = sidesArg.split(',');
for (let k = 0; k < +count; k++) {
  const seed = `film-${+from + k}`;
  let map = null;
  if (mapArg.startsWith('gen:')) map = generateMap(seed, +mapArg.slice(4)); else map = mapArg;
  const { sim, controllers } = createMatch({ seed, sides, map });
  let peak = 0, caps = 0, kills = 0, elimT = [], bigFights = 0, domAt = -1, leadChanges = 0, lastLeader = -1;
  sim.recordFx = true;
  while (sim.winner < 0 && sim.time < 330) {
    for (const c of controllers) c && c.update(sim);
    sim.step();
    for (const e of sim.events) { if (e.type === 'capture' || e.type === 'neutral') caps++; if (e.type === 'eliminated') elimT.push(Math.round(sim.time)); }
    sim.events.length = 0;
    kills += sim.fxN;
    if (sim.fxN > 20) bigFights++;
    if (sim.count > peak) peak = sim.count;
    if (sim.tick % 150 === 0) {
      let tot = 0, best = 0, bp = -1;
      for (let p = 1; p <= sim.players; p++) { const v = sim.alive[p] ? sim.strength(p) : 0; tot += v; if (v > best) { best = v; bp = p; } }
      if (bp !== lastLeader && sim.time > 30) { if (lastLeader > 0) leadChanges++; lastLeader = bp; }
      if (domAt < 0 && tot > 0 && best / tot > 0.6) domAt = Math.round(sim.time);
    }
  }
  console.log(JSON.stringify({ map: mapArg, sides: sidesArg, seed, winner: sim.winner, time: Math.round(sim.time), peak, caps, kills, bigFights, domAt, leadChanges, elims: elimT }));
}
