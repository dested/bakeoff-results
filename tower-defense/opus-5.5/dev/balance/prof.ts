// per-night profile of a saved order list
import {readFileSync} from 'fs';import {runGame} from '../../src/sim/sim';
const o=JSON.parse(readFileSync(process.argv[2],'utf8'));let last=0;const rows:string[]=[];
const s=runGame(Number(process.argv[3]||1),o,z=>{rows.push(`n${z.night} L${z.lives} s${z.sugar|0} t${z.towers.length} inv${z.towers.reduce((a,t)=>a+t.spent,0)} ${((z.tick-last)/30)|0}s`);last=z.tick});
console.log(rows.join(' | '));console.log(s.phase,s.night,s.lives);
const by:any={};for(const l of s.leaks)by[`n${l.night} ${l.kind} ${l.code}`]=(by[`n${l.night} ${l.kind} ${l.code}`]||0)+1;console.log(by);
for(const t of [...s.towers].sort((a,b)=>(b.dealt+b.assist)-(a.dealt+a.assist)))console.log(t.kind+(t.branch?'.'+t.branch+t.level:''),t.x,t.y,'dealt',t.dealt|0,'assist',t.assist|0,'kills',t.kills,'earned',t.earned|0,'per$',((t.dealt+t.assist)/t.spent).toFixed(0));
