const clamp=(x,upper)=>Math.max(0,Math.min(upper,x));

// x and y are the top left of the inspection window in normalized tank coordinates.
export class Camera{
  constructor(){this.reset()}
  reset(){
    this.x=this.y=this.toX=this.toY=0;
    this.z=this.toZ=1;
  }
  move(z,x,y,instant=false){
    const edge=1-1/z;
    this.toZ=z;
    this.toX=clamp(x,edge);
    this.toY=clamp(y,edge);
    if(instant)this.tick(1000);
  }
  zoom(s,u=.5,v=.15){
    const z=1+clamp(this.toZ*s-1,2);
    const d=1/this.toZ-1/z;
    this.move(z,this.toX+u*d,this.toY+v*d);
  }
  toggle(){
    if(this.toZ>1)this.move(1,0,0);
    else this.move(2.15,(1-1/2.15)/2,0);
  }
  tick(dt){
    if(this.x===this.toX&&this.y===this.toY&&this.z===this.toZ)return false;
    const k=1-Math.exp(-.017*dt);
    const blend=(a,b)=>Math.abs(a-b)*(1-k)<.00001?b:a*(1-k)+b*k;
    this.z=blend(this.z,this.toZ);
    this.x=blend(this.x,this.toX);
    this.y=blend(this.y,this.toY);
    return true;
  }
  view(){
    return {x:this.x,y:this.y,z:this.z};
  }
}
