// node tools/mkwin.mjs <plan.json> [out=win.json]  -> writes orders and prints result
import fs from 'node:fs';
import { evalPlan } from './plan.mjs';
import { play } from '../web/sim.js';
const plan = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const e = evalPlan(plan, 1);
const r = play(1, e.orders);
console.log('plan result', JSON.stringify(e.res), 'replay', JSON.stringify(r), e.orders.length, 'orders');
if (JSON.stringify(r) !== JSON.stringify(e.res)) console.log('MISMATCH');
fs.writeFileSync(process.argv[3] || new URL('../win.json', import.meta.url).pathname, JSON.stringify(e.orders));
