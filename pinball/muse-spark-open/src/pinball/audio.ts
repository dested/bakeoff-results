export class Sfx{
  ctx?:AudioContext
  enabled=true
  ensure(){
    if(!this.ctx) this.ctx=new (window.AudioContext||(window as any).webkitAudioContext)()
    if(this.ctx.state==='suspended') this.ctx.resume()
  }
  tone(freq:number, dur:number, type:OscillatorType='sine', gain=0.12){
    if(!this.enabled) return
    this.ensure()
    if(!this.ctx) return
    const o=this.ctx.createOscillator()
    const g=this.ctx.createGain()
    o.type=type; o.frequency.value=freq
    g.gain.value=gain
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime+dur)
    o.connect(g).connect(this.ctx.destination)
    o.start(); o.stop(this.ctx.currentTime+dur)
  }
  bumper(){ this.tone(880,0.12,'triangle',0.15); setTimeout(()=>this.tone(1100,0.08,'sine',0.08),40)}
  flipper(){ this.tone(180,0.06,'square',0.06)}
  wall(){ this.tone(120,0.05,'sine',0.04)}
  drain(){ this.tone(80,0.5,'sawtooth',0.08)}
  launch(){ this.tone(600,0.15,'sine',0.14)}
}
export const sfx=new Sfx()
