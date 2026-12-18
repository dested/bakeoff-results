import { newMatch } from '../web/js/match.js';
import { generateMap } from '../web/js/maps.js';
import { MAXS } from '../web/js/sim.js';
// node tools/why.mjs hard,medium,medium 6500 120 0   — at game second 120, what does player 0 see, and what does it choose?
if (process.argv.length < 6) { console.log('usage: node tools/why.mjs <kinds> <seed> <gameSecond> <playerIndex>'); process.exit(0); }
const sides = process.argv[2].split(','), seed = +process.argv[3], T = +process.argv[4], who = +process.argv[5];
const m = newMatch(generateMap(seed, sides.length), sides, seed, { record: false });
const sim = m.sim;
while (sim.time < T) m.step();
const P = m.players[who];
console.log('me', who, 'stars', sim.nstars[who], 'units', sim.tot[who], 'supply', sim.supply[who]);
for (const st of sim.stars) if (st.owner === who) console.log('  mine', st.i, 'L' + st.level, 'orb', sim.orb[st.i * MAXS + who], 'hp', st.hp.toFixed(0), 'x', st.x.toFixed(0), st.y.toFixed(0));
P.dbgAtt = (s, ok, force, need, n) => { const st = sim.stars[s]; console.log('  target', s, 'owner', sides[st.owner], 'L' + st.level, 'g', sim.orb[s * MAXS + st.owner], 'hp', st.hp.toFixed(0), 'cost', st.cost, 'ok', ok, 'force', force, 'need', need.toFixed(0), 'srcs', n); };
P.next = 0; P.op = null;
const o = P.thinkPlan(true);
console.log('chose', o, P.op ? 'op→' + P.op.target : '');
