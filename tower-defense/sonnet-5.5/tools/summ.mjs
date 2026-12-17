import fs from 'node:fs';
import { evalPlan } from './plan.mjs';
const plan = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const e = evalPlan(plan, +process.argv[3] || 1);
const g = e.g;
console.log(JSON.stringify(e.res), 'orders', e.orders.length, 'gold left', Math.floor(g.gold));
for (const t of g.towers.slice().sort((a,b)=>a.type<b.type?-1:1)) console.log(t.type.padEnd(8), 'spot', String(t.spot).padStart(2), t.ups.join(','), 'dmg', Math.round(t.dmgTotal), 'kills', t.kills);
const by={}; for(const l of g.leakLog){const k='w'+l.wave+' '+l.type; by[k]=(by[k]||0)+l.cost}
console.log(by);
