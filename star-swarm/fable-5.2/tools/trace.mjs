// node tools/trace.mjs hard,hard,hard,hard,hard,hard 7000 [every=30] [limit=900]
import { newMatch } from '../web/js/match.js';
import { generateMap } from '../web/js/maps.js';
const sides = (process.argv[2] || 'hard,hard').split(',');
const seed = +(process.argv[3] || 1), every = +(process.argv[4] || 30), limit = +(process.argv[5] || 900);
const map = generateMap(seed, sides.length);
const m = newMatch(map, sides, seed, { record: true });
const sim = m.sim;
console.log('stars', sim.stars.length);
let nextT = 0, cap = 0, fall = 0, lvl = 0, lastKill = 0, lastMade = 0;
while (!sim.over && sim.time < limit) {
  if (sim.time >= nextT) {
    nextT += every;
    let line = `t=${sim.time.toFixed(0).padStart(4)} n=${String(sim.n).padStart(5)} |`;
    let made = 0;
    for (let o = 0; o < sides.length; o++) {
      const p = m.players[o];
      const dbg = p && p.dbg ? Object.entries(p.dbg).filter(([k, v]) => v).map(([k, v]) => k[0] + v).join('') : '';
      line += ` ${sim.nstars[o]}*/${sim.tot[o]}/${sim.supply[o].toFixed(0)} ${dbg} |`;
      if (p && p.dbg) for (const k in p.dbg) p.dbg[k] = 0;
      made += sim.made[o];
    }
    let neu = 0, l = 0; for (const st of sim.stars) { if (st.owner < 0) neu++; l += st.level; }
    line += ` neu ${neu} cap ${cap} fall ${fall} lvl ${lvl} avgL ${(l / sim.stars.length).toFixed(2)} made ${made - lastMade} killed ${2 * (sim.killTotal - lastKill)}`;
    cap = fall = lvl = 0; lastKill = sim.killTotal; lastMade = made;
    console.log(line);
  }
  m.step();
  for (const e of sim.events) { if (e.type === 'capture') cap++; else if (e.type === 'fall') fall++; else if (e.type === 'level') lvl++; }
  sim.events.length = 0; sim.kills.n = 0;
}
console.log('over', sim.over, 'winner', sim.winner, 't', sim.time.toFixed(0));
