// Synthesize the stream, bubbles and pitched glass in the browser. No samples.
const hz=n=>440*2**((n-69)/12);
const chords=[
  [38,57,61,64,66,69,73], // Dmaj9
  [33,57,59,61,64,69,76],
  [35,54,57,61,62,69,73],
  [31,55,59,62,66,69,71],
  [38,54,57,61,64,69,76],
  [42,54,57,61,64,68,73],
  [31,55,59,62,66,69,74],
  [33,55,59,61,64,69,71],
];
const phrase=[3,0,4,6,0,5,0,4,2,0,3,0,5,0,0,1,
              4,0,0,3,5,0,6,0,3,2,0,1,0,0,4,0];

export class Stream {
  enable(on){
    this.on=on;
    if(on&&!this.c)this.create();
    if(!this.c)return;
    if(on)this.resume();
    this.master.gain.setTargetAtTime(on?1:0,this.c.currentTime,.03);
  }
  resume(){
    if(this.c?.state==='suspended')this.c.resume().catch(()=>{});
  }
  visible(on){
    if(!on)this.c?.suspend();
    else if(this.on)this.resume();
  }
  gain(target,level){
    const a=this.c.createGain();a.gain.value=level;a.connect(target);return a;
  }
  create(){
    const c=this.c=new AudioContext({latencyHint:'interactive'});
    const limiter=c.createDynamicsCompressor();
    limiter.threshold.value=-12;limiter.knee.value=8;limiter.ratio.value=6;
    limiter.attack.value=.008;limiter.release.value=.25;
    limiter.connect(c.destination);
    this.master=this.gain(limiter,0);
    this.bus=this.gain(this.master,1.25);
    this.wash=this.gain(this.bus,0);
    this.notes=this.gain(this.bus,.84);
    const impulse=c.createBuffer(2,2.7*c.sampleRate,c.sampleRate);
    const noise=c.createBuffer(2,c.sampleRate*7.5,c.sampleRate);
    for(let channel=0;channel<2;channel++){
      const p=impulse.getChannelData(channel);
      for(let i=0;i<p.length;i++)p[i]=(Math.random()-.5)*2*Math.exp(-6*i/p.length)*Math.min(1,i/900);
      const n=noise.getChannelData(channel);
      for(let i=0;i<n.length;i++)n[i]=Math.random()*2-1;
    }
    const verb=c.createConvolver();verb.buffer=impulse;
    this.notes.connect(verb);verb.connect(this.gain(this.bus,.36));
    const delay=c.createDelay();delay.delayTime.value=.5357;
    delay.connect(this.gain(delay,.24));
    delay.connect(this.gain(this.bus,.24));
    this.notes.connect(delay);
    // Independent banks of resonant filtered noise give the broad, soft
    // sound under the individual gurgles.
    const bands=[[215,1.1,.37],[580,2.2,.22],[1100,2.7,.12],[2750,.72,.049],[6200,1.45,.034]];
    this.filters=bands.map(([f,q,v],i)=>{
      const src=c.createBufferSource();
      src.buffer=noise;src.loop=true;
      const filter=c.createBiquadFilter();
      filter.type='bandpass';filter.frequency.value=f;filter.Q.value=q;
      src.connect(filter);filter.connect(this.gain(this.wash,v));
      src.start(0,i*1.3);
      return filter;
    });
    this.beat=0;
    this.at=.07;
    this.bubble=.04;
    this.last=-1;
  }
  // One oscillator with an exponential tail. A quick upwards pitch
  // envelope turns it into the plink of a small air cavity.
  voice(t,freq,duration,level,pan,attack=.013,bend=1,target=this.notes){
    const c=this.c;
    const out=c.createStereoPanner();
    out.pan.value=pan;
    out.connect(target);
    const env=this.gain(out,0);
    const pitch=c.createOscillator();
    pitch.frequency.setValueAtTime(freq,t);
    if(bend!==1)pitch.frequency.exponentialRampToValueAtTime(freq*bend,t+duration*.62);
    env.gain.setValueAtTime(0,t);
    env.gain.linearRampToValueAtTime(level,t+attack);
    env.gain.exponentialRampToValueAtTime(.00003,t+duration);
    pitch.connect(env);
    pitch.start(t);
    pitch.stop(t+duration+.01);
    pitch.onended=()=>{pitch.disconnect();env.disconnect();out.disconnect()};
  }
  glass(t,n,level,pan){
    const f=hz(n);
    this.voice(t,f,2.55,level,pan);
    this.voice(t+.001,f*2.004,1.15,level*.29,pan,.004);
    this.voice(t+.003,f*3.01,.55,level*.16,pan,.002);
  }
  solve(){
    if(!this.on)return;
    const t=this.c.currentTime+.015;
    [74,78,81,85,88].forEach((n,i)=>this.glass(t+i*.117,n,.103-i*.009,i*.16-.32));
    this.voice(t+.46,hz(62),4,.104,0,.05);
  }
  tick(playing,flow,pouring,fill,solved){
    if(!this.on||!this.c||this.c.state!=='running')return;
    const t=this.c.currentTime;
    if(t-this.last<.035)return;
    this.last=t;
    const rate=Math.min(1.2,flow*.01+(pouring?.42:0));
    const strength=Math.sqrt(rate)*(.94-.22*fill);
    this.bus.gain.setTargetAtTime(playing?1.25:0,t,.07);
    this.wash.gain.setTargetAtTime(strength*(.93+Math.sin(t*4.13)*.06+Math.sin(t*7.5)*.04),t,.08);
    this.filters[1].frequency.setTargetAtTime(490+rate*110+Math.sin(4*t)*84,t,.08);
    this.filters[2].frequency.setTargetAtTime(860+rate*220+Math.sin(t*2.2)*185,t,.1);
    if(!playing)return;
    if(this.bubble<t)this.bubble=t+.008;
    while(this.bubble<t+.135){
      const pitch=240+Math.random()**1.7*1270;
      const volume=(.018+Math.random()**3*.069)*strength;
      if(volume>.001){
        this.voice(this.bubble,pitch,.042+Math.random()*.121,volume,(Math.random()-.5)*1.28,.002,1.11+Math.random()*.6,this.bus);
      }
      this.bubble+=(.009+Math.random()*.079)/(.25+rate);
    }
    if(this.at<t)this.at=t+.014;
    while(this.at<t+.18){
      const n=this.beat, beat=n%16;
      const chord=chords[Math.floor(n/16)%chords.length];
      if(beat===0){
        this.voice(this.at,hz(chord[0]),4.4,.163,0,.085);
        this.voice(this.at,hz(chord[0]+12),3.8,.066,.13,.063);
        for(let i=1;i<=4;i++){
          const f=hz(chord[i]);
          this.voice(this.at+i*.021,f*.998,5,.031,-.55,.86);
          this.voice(this.at+i*.038,f*1.002,5,.029,.6,.94);
        }
      }
      if(beat===8)this.voice(this.at,hz(chord[0]+12),3,.104,0,.035);
      const step=phrase[n%phrase.length];
      if(step)this.glass(this.at,chord[step],(solved?.039:.064)*(1-.29*(beat%2)),Math.sin(n*1.1)*.5);
      this.at+=60/112/2;
      this.beat++;
    }
  }
}
