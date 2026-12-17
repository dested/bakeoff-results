// The film plays a real world with short places. This looks for a seed whose first minute shows the most different things.
import { World } from '../src/world.js'; import { Sim } from '../src/sim.js'; import { Bot } from '../src/bot.js'; import { DT } from '../src/rules.js'; import { readFileSync } from 'node:fs';
const order = eval(readFileSync(new URL('../src/main.js', import.meta.url), 'utf8').match(/FILM_ORDER = (\[[^\]]*\])/)[1]); const R = [];
for (let s = 2; s < 900; s++) {
  const w = new World(s, { tour: true, order }); w.ensure(130); const f = new Map(); let p = 0;
  for (const r of w.rows) { if (r.t > 60) break; if (!r.spec) continue; for (const k of Object.values(r.spec)) if (typeof k === 'string') f.set(k, (f.get(k) || 0) + 1); if (r.look?.carry && !r.floor) f.set('carry', (f.get('carry') || 0) + 1); if (r.obs.some((o) => o.model === 'bull')) f.set('BULL', (f.get('BULL') || 0) + 1); }
  const want = { bull: 3, floor: 3, carry: 3, carousel: 2, swing: 2, bells: 2, steam: 2, gate: 2, vase: 2, fork: 1, half: 1, slide: 2, saucer: 1, decoy: 2, roll: 2, double: 1, helix: 1, zig: 1, center: 2, stampede: 2, holes: 2 }; for (const k in want) if (f.has(k)) p += want[k]; if ((f.get('decoy') || 0) > 14) p -= 2; if (!f.has('BULL')) p -= 5; R.push([p, s, [...f.keys()].join(' ')]);
}
R.sort((a, b) => b[0] - a[0]); for (const r of R.slice(0, 8)) { const w = new World(r[1], { tour: true, order }), sim = new Sim(w), bot = new Bot(sim, { beads: true }); let n = 0; while (sim.alive && sim.t < 75) { if (n++ % 4 === 0) bot.update(DT * 4); sim.step(DT); sim.events.length = 0; } console.log(r[0], 'seed', r[1], sim.alive ? 'plays through' : 'DIES ' + sim.t, r[2]); }
