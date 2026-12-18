// node tools/film.mjs <mapId|gen> <sides> <seedFrom> <seedTo> [kinds]
// Finds matches whose last ~50 seconds would make a good film: lots of motes, lots of fighting, stars changing hands, a clear end.
import { newMatch } from '../web/js/match.js';
import { generateMap, designedMap } from '../web/js/maps.js';
const [mapId = 'crossroads', sidesArg = '4', a = '1', b = '20', kindsArg] = process.argv.slice(2);
const WIN = 50; // seconds of real-time film before the end
for (let seed = +a; seed <= +b; seed++) {
  const map = mapId === 'gen' ? generateMap(seed, +sidesArg) : designedMap(mapId);
  const kinds = kindsArg ? kindsArg.split(',') : new Array(map.sides).fill('hard');
  const m = newMatch(map, kinds, seed);
  const sim = m.sim, log = [];
  let caps = 0;
  while (!sim.over && sim.time < 700) {
    m.step();
    for (const e of sim.events) if (e.type === 'capture' || e.type === 'fall') caps++;
    sim.events.length = 0; sim.kills.n = 0;
    if (sim.tick % 30 === 0) { let alive = 0, tot = 0; const sc = []; for (let o = 0; o < map.sides; o++) { alive += sim.alive[o]; sc.push(sim.score(o)); tot += sim.score(o); } log.push([sim.n, sim.killTotal, caps, alive, sc.map(v => v / tot)]); }
  }
  if (!sim.over) { console.log(`${mapId} seed ${seed}: no end by 700s`); continue; }
  const end = Math.floor(sim.time), s0 = Math.max(0, end - WIN);
  const w = log.slice(s0, end);
  const f = w[0] || [0, 0, 0, 0], l = w[w.length - 1];
  const maxU = Math.max(...w.map(x => x[0])), minU = Math.min(...w.map(x => x[0]));
  const half = w[Math.floor(w.length / 2)];
  const sh = x => x[4].map(v => Math.round(v * 100)).join('/');
  console.log(`${mapId} seed ${seed}: end ${end}s skip ${s0} winner ${sim.winner} share@start ${sh(f)} @mid ${sh(half)} | window: units ${f[0]}→max ${maxU}→${l[0]} kills ${l[1] - f[1]} (2nd half ${l[1] - half[1]}) caps ${l[2] - f[2]} alive ${f[3]}→${l[3]} | total kills ${sim.killTotal}`);
}
