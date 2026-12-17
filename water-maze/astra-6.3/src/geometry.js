import {STEP, WALL, RIM} from "./maze";

// Bake signed distances to the ceramic at quarter-cell intervals. Keep the
// pressure grid rectilinear, round off the ends and fillet inside corners
// just for the relief shader.
export function relief({w,h,cols,rows,mask}){
  const scale=4;
  const W=w*scale,H=h*scale;
  const field=new Float32Array(W*H).fill(8);
  function box(x0,y0,x1,y1,r){
    const x=(x0+x1)/2,y=(y0+y1)/2;
    const a=(x1-x0)/2-r,b=(y1-y0)/2-r;
    const l=Math.max(0,(x0-6)*scale),t=Math.max(0,(y0-6)*scale);
    const endX=Math.min(W,(x1+6)*scale),endY=Math.min(H,(y1+6)*scale);
    for(let j=t;j<endY;j++){
      const dy=Math.abs((j+.5)/scale-y)-b;
      for(let i=l;i<endX;i++){
        const dx=Math.abs((i+.5)/scale-x)-a;
        const d=dx>0&&dy>0?Math.sqrt(dx*dx+dy*dy)-r:Math.max(dx,dy)-r;
        const k=i+j*W;
        if(d<field[k])field[k]=d;
      }
    }
  }
  const extra=RIM-WALL;
  box(-8,-8,WALL,h+8,1);
  box(w-WALL,-8,w+8,h+8,1);
  for(let j=0;j<=rows;j++){
    for(let i=0;i<=cols;i++){
      const x=i*STEP,y=extra+j*STEP;
      const cap=j===0||j===rows;
      if(i<cols&&!mask[x+5+(y+1)*w])
        box(x,j===0?-8:y,x+STEP+WALL,j===rows?h+8:y+WALL,cap?1:1.28);
      if(j<rows&&!mask[x+1+(y+5)*w])box(x,y,x+WALL,y+STEP+WALL,1.28);
    }
  }
  const bytes=new Uint8Array(W*H);
  // A small closing filter rounds the joints of the overlapping primitives.
  for(let y=0,k=0;y<H;y++)for(let x=0;x<W;x++,k++){
    let d=field[k];
    if(d>-.9&&d<1.4&&x>2&&x<W-3&&y>2&&y<H-3){
      let s=0;
      for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++)s+=field[k+i+j*W];
      d=d*.1+s*(.9/49);
    }
    bytes[k]=Math.max(0,Math.min(255,Math.round(64+32*d)));
  }
  return {bytes,W,H};
}
