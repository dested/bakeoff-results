// node tools/narrate.mjs <kinds> <seed> <from> <to> [map]   — prints every order with context, to read how the players think
import { newMatch } from '../web/js/match.js';
import { generateMap, designedMap } from '../web/js/maps.js';
const kinds = (process.argv[2] || 'hard,hard').split(','), seed = +(process.argv[3] || 1), t0 = +(process.argv[4] || 0), t1 = +(process.argv[5] || 60);
const map = process.argv[6] ? designedMap(process.argv[6]) : generateMap(seed, kinds.length);
const m = newMatch(map, kinds, seed, { record: false }), sim = m.sim, S = 'SML';
const name = i => { const s = sim.stars[i]; return `#${i}${S[s.size]}${s.level}(${s.owner < 0 ? '·' : s.owner})`; };
const orig = sim.order.bind(sim);
sim.order = (o, f, t, frac) => {
  const have = sim.orb[f * 6 + o], st = sim.stars[t];
  const n = orig(o, f, t, frac);
  if (n > 0 && sim.time >= t0 && sim.time <= t1) {
    const d = Math.hypot(st.x - sim.stars[f].x, st.y - sim.stars[f].y);
    const what = f === t ? 'FEED' : st.owner === o ? 'move' : st.owner < 0 ? `claim(cost ${st.cost - (st.claimBy === o ? st.claim : -st.claim)})` : `ATTACK(def ${sim.orb[t * 6 + st.owner]} hp ${st.hp | 0} cost ${st.cost})`;
    console.log(`${sim.time.toFixed(1).padStart(6)} side${o} ${name(f)} → ${name(t)} ${String(n).padStart(4)}/${have} ${what} ${f === t ? '' : (d / 72).toFixed(1) + 's'}`);
  }
  return n;
};
while (!sim.over && sim.time < t1) { m.step(); if (sim.tick % 300 === 0 && sim.time >= t0) console.log(`  --- t=${sim.time.toFixed(0)} stars ${Array.from(sim.nstars).slice(0, map.sides)} motes ${Array.from(sim.tot).slice(0, map.sides)} supply ${Array.from(sim.supply).slice(0, map.sides).map(Math.round)}`); }
console.log('over', sim.over, 'winner', sim.winner, 't', sim.time.toFixed(0));
