import { runGame, type Order } from '../../src/sim/sim';
import { SPOTS, PATHS, TOWERS, TOWER, rangeOf } from '../../src/sim/data';
export const cover = (x:number,y:number,r:number,p:number)=>{let c=0;const P=PATHS[p];for(let i=0;i<P.n;i++)if((P.x[i]-x)**2+(P.y[i]-y)**2<r*r)c+=.05;return c};
export function spotsBy(kind:string, air=0.5, bw=1){const r=TOWER[kind as any].range;return SPOTS.map(s=>({s,v:cover(s.x,s.y,r,0)+bw*cover(s.x,s.y,r,1)+air*cover(s.x,s.y,r,2)})).sort((a,b)=>b.v-a.v).map(q=>q.s)}
export function rng(seed:number){let s=seed|0;return()=>{let t=s=(s+0x6D2B79F5)|0;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}
export function mono(kind:string, up:'none'|'a'|'b'|'ab'|'late', order='cover', seed=1):Order[]{
  let sp=spotsBy(kind, TOWER[kind as any].air?0.6:0); if(order==='list')sp=[...SPOTS]; if(order==='rand'){const r=rng(seed);sp=[...sp].map(s=>({s,k:r()})).sort((a,b)=>a.k-b.k).map(q=>q.s)}
  const o:Order[]=[];
  sp.forEach((s,i)=>{o.push({wave:1,action:'build',tower:kind,x:s.x,y:s.y});
    if(up!=='none'&&up!=='late'){const p=up==='ab'?(i%2?'a':'b'):up; if(i>=2){const q=sp[i-2];o.push({wave:1,action:'upgrade',tower:kind,x:q.x,y:q.y,path:up==='ab'?((i-2)%2?'a':'b'):p as any});} if(i>=5){const q=sp[i-5];o.push({wave:1,action:'upgrade',tower:kind,x:q.x,y:q.y});}}});
  if(up==='late')for(let l=0;l<2;l++)sp.forEach((s,i)=>o.push({wave:1,action:'upgrade',tower:kind,x:s.x,y:s.y,path:i%2?'a':'b'}));
  return o;
}
export const sum=(s:any)=>`${s.phase==='won'?'WON':'n'+s.night} L${s.lives}`;
