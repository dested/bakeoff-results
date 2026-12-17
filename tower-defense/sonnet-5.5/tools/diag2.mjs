import { runPolicy } from './lib.mjs';
import { thoughtful } from './bots.mjs';
import { CFG } from '../web/data.js';
const seed = +process.argv[2] || 1;
const r = runPolicy(seed, thoughtful());
console.log(JSON.stringify(r.result));
const g = r.g;
const by = {};
for (const l of g.leakLog) { const k = 'w' + l.wave + ' ' + l.type; by[k] = by[k] || { n: 0, cost: 0, why: l.reasons[0] }; by[k].n++; by[k].cost += l.cost; }
for (const [k, v] of Object.entries(by)) console.log(k.padEnd(14), 'x' + v.n, '-' + v.cost, v.why);
const bt = {}; for (const t of g.towers) bt[t.type] = (bt[t.type] || 0) + 1; console.log(bt, 'gold', Math.floor(g.gold));
