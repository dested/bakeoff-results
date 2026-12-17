export const STEP=10, GAP=7, WALL=STEP-GAP, RIM=6;
export const sizes=[[15,8],[21,11],[29,15]];

function random(seed){
  return ()=>{
    let n = seed += 0x6D2B79F5;
    n = Math.imul(n ^ n >>> 15, n | 1);
    n ^= n + Math.imul(n ^ n >>> 7, n | 61);
    return ((n ^ n >>> 14) >>> 0) / 4294967296;
  };
}

// Join components with open passages in random order (Kruskal).
export function makeMaze(size,seed,reflect=false) {
  const [cols,rows]=sizes[size], mid=cols>>1, count=cols*rows;
  const rng=random(seed);
  const edges=[], parent=Array.from({length:count},(_,i)=>i), dirs=new Uint8Array(count);
  function root(i){while(parent[i]!==i)i=parent[i]; return i}
  function join(a,b){
    let i=root(a),j=root(b);
    if(i===j)return;
    parent[j]=i;
    const vertical=b-a===cols;
    dirs[a]|=vertical?2:1;
    dirs[b]|=vertical?8:4;
  }
  join(mid,mid+cols);
  join(mid+cols-1,mid+cols);
  join(mid+cols,mid+cols+1);
  join(count-cols*2+mid,count-cols+mid);
  for(let a=0;a<count;a++){
    if(a%cols<cols-1 && a!==mid-1 && a!==mid)edges.push([a,a+1]);
    if(a<count-cols && a!==mid+cols)edges.push([a,a+cols]);
  }
  for(let i=edges.length;i>0;i--){
    let j=Math.floor(rng()*i), [a,b]=edges[j];
    edges[j]=edges[i-1];
    join(a,b);
  }
  if(reflect){
    const original=dirs.slice();
    for(let i=0;i<count;i++){
      const a=original[i+cols-1-2*(i%cols)];
      dirs[i]=(a&10)|((a&1)<<2)|((a&4)>>2);
    }
  }
  const w=cols*STEP+WALL,h=rows*STEP+2*RIM-WALL;
  const mask=new Uint32Array(w*h);
  function open(x,y,dx,dy) {
    for(let j=0;j<dy;j++)mask.fill(1,(y+j)*w+x,(y+j)*w+x+dx);
  }
  for(let i=0;i<count;i++){
    let x=WALL+(i%cols)*STEP, y=RIM+Math.floor(i/cols)*STEP;
    open(x,y,GAP+(dirs[i]&1?WALL:0),GAP);
    if(dirs[i]&2)open(x,y+GAP,GAP,WALL);
  }
  open(mid*STEP+WALL,2,GAP,RIM);
  open(mid*STEP+WALL,h-RIM,GAP,RIM);
  return {cols,rows,w,h,mask,dirs,seed,size};
}

// Only for displaying the trace once particles actually leave the outlet.
// The perfect maze has exactly one connected route between both ports.
export function trace({dirs,w,h,cols}){
  const start=cols>>1, end=dirs.length-cols+start;
  const prev=[], queue=[start];
  prev[start]=-1;
  for(let i=0;i<queue.length;i++){
    const n=queue[i];
    if(n===end)break;
    [1,cols,-1,-cols].forEach((d,b)=>{
      if((dirs[n]&(1<<b)) && prev[n+d]===undefined){
        prev[n+d]=n;
        queue.push(n+d);
      }
    })
  }
  const points=[[w/2,h-1]];
  for(let i=end;i>=0;i=prev[i])points.push([(i%cols)*STEP+WALL+GAP/2,Math.floor(i/cols)*STEP+RIM+GAP/2]);
  points.push([w/2,1]);
  points.reverse();
  const towards=([x,y],[u,v])=>[x+Math.sign(u-x)*2.65,y+Math.sign(v-y)*2.65];
  let d='M'+points[0];
  for(let i=1;i<points.length-1;i++){
    const a=points[i-1],b=points[i],c=points[i+1];
    if(a[0]!==c[0]&&a[1]!==c[1]){
      d+=' L'+towards(b,a)+' Q'+b+' '+towards(b,c);
    }
  }
  return d+' L'+points.at(-1);
}
