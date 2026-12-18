// node tools/film2.mjs <mapId> <seed,seed,...>  — for each match: the best 30 s of balanced war (three sides still strong), and the end
import { newMatch } from '../web/js/match.js';
import { designedMap } from '../web/js/maps.js';
const mapId = process.argv[2] || 'crossroads';
for (const seed of (process.argv[3] || '37').split(',').map(Number)) {
  const map = designedMap(mapId), m = newMatch(map, new Array(map.sides).fill('hard'), seed), sim = m.sim, log = [];
  let caps = 0;
  while (!sim.over && sim.time < 700) {
    m.step();
    for (const e of sim.events) if (e.type === 'capture' || e.type === 'fall') caps++;
    sim.events.length = 0; sim.kills.n = 0;
    if (sim.tick % 30 === 0) { let tot = 0; const sc = []; for (let o = 0; o < map.sides; o++) { sc.push(sim.score(o)); tot += sim.score(o); } log.push({ n: sim.n, k: sim.killTotal, c: caps, sh: sc.map(v => v / tot) }); }
  }
  if (!sim.over) continue;
  const end = log.length, W = 30;
  let best = null;
  for (let t = 60; t + W < end - 20; t++) {
    const a = log[t], b = log[t + W];
    const strongA = a.sh.filter(v => v >= 0.17).length, strongB = b.sh.filter(v => v >= 0.14).length;
    if (strongA < 3 || strongB < 3 || Math.max(...a.sh) > 0.42 || Math.max(...b.sh) > 0.55) continue;
    const score = (b.k - a.k) + 40 * (b.c - a.c) + a.n * 0.2;
    if (!best || score > best.score) best = { t, score, kills: b.k - a.k, caps: b.c - a.c, n: a.n, n2: b.n, shA: a.sh, shB: b.sh };
  }
  const pc = x => x.map(v => Math.round(v * 100)).join('/');
  const fin = log[Math.max(0, end - 16)];
  console.log(`${mapId} seed ${seed} winner ${sim.winner} end ${end}s | ` + (best ? `war T1=${best.t}s kills ${best.kills} caps ${best.caps} motes ${best.n}→${best.n2} shares ${pc(best.shA)} → ${pc(best.shB)}` : 'no balanced 30 s') + ` | finale from ${end - 16}s shares ${pc(fin.sh)} motes ${fin.n}`);
}
