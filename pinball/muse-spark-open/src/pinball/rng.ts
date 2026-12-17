export function hashSeed(seed:string|number):number{
  if(typeof seed==='number') return seed>>>0;
  let h=2166136261;
  for(let i=0;i<seed.length;i++){ h ^= seed.charCodeAt(i); h = Math.imul(h,16777619); }
  return h>>>0;
}
export class RNG{
  s:number
  constructor(seed:string|number){ this.s = hashSeed(seed)||1 }
  next(){ this.s = Math.imul(1664525,this.s)+1013904223|0; return (this.s>>>0)/4294967296 }
  range(a:number,b:number){ return a + this.next()*(b-a) }
}
