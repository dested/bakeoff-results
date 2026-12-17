import fs from 'node:fs';
import { evalPlan } from './plan.mjs';
import { Game, play } from '../web/sim.js';
import { CFG } from '../web/data.js';
const plan = JSON.parse(fs.readFileSync(process.argv[2] || '/tmp/best_plan.json', 'utf8'));
const seed = +process.argv[3] || 1;
const e = evalPlan(plan, seed);
console.log(JSON.stringify(e.res), 'orders', e.orders.length);
// replay with per-wave diagnostics
const g = new Game(seed);
const list = e.orders.map((o,i)=>({o,i,w:Math.max(1,o.wave)})).sort((a,b)=>a.w-b.w||a.i-b.i);
let oi=0; const due=(w)=>{while(oi<list.length&&list[oi].w<=w)g.applyOrder(list[oi++].o)};
due(1);
let lastLives=g.lives, lastWave=0;
const rows=[];
while(g.phase==='play'){
  if(g.wave<CFG.totalWaves&&g.nextWaveT-CFG.dt<=0){ if(g.wave>=1) rows.push({w:g.wave,lives:g.lives,gold:Math.floor(g.gold),towers:g.towers.length,enemies:g.enemies.length}); due(g.wave+1); }
  g.step();
}
rows.push({w:g.wave,lives:g.lives,gold:Math.floor(g.gold),towers:g.towers.length,enemies:g.enemies.length});
let prev=CFG.lives;
for(const r of rows){ console.log(`end of w${String(r.w).padStart(2)} lives ${String(r.lives).padStart(2)} (${r.lives-prev}) gold ${String(r.gold).padStart(5)} towers ${r.towers} enemiesOnField ${r.enemies}`); prev=r.lives; }
const byType={}; for(const t of g.towers){byType[t.type]=(byType[t.type]||0)+1}
console.log(byType);
console.log(g.leakLog.slice(-8).map(l=>`w${l.wave} ${l.type} -${l.cost}: ${l.reasons.join(' | ')}`).join('\n'));
