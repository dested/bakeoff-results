var k=[293.66,329.63,369.99,440,493.88,554.37,587.33,659.25,739.99,880];class X{ctx=null;masterGain=null;dryBus=null;reverbSend=null;droneFilter=null;pulseGain=null;swirlFilter=null;swirlGain=null;noiseBuffer=null;initialized=!1;muted=!1;nextChimeAt=0;lastFoleyAt=0;lastTool=null;feedStep=0;isMuted(){return this.muted}isRunning(){return this.ctx?.state==="running"}unlock(r=1.2){try{if(!this.ctx){let t=window.AudioContext||window.webkitAudioContext;if(!t)return;this.ctx=new t}if(!this.initialized)this.buildGraph(r),this.initialized=!0;if(this.ctx.state==="suspended")this.ctx.resume().catch(()=>{})}catch{}}setMuted(r){if(this.muted=r,!this.ctx||!this.masterGain)return;let t=this.ctx.currentTime;this.masterGain.gain.cancelScheduledValues(t),this.masterGain.gain.setTargetAtTime(r?0:0.56,t,0.12)}toggleMute(){if(!this.initialized)return this.muted=!1,this.unlock(0.5),!1;return this.setMuted(!this.muted),this.muted}buildGraph(r){let t=this.ctx,s=t.currentTime,i=t.createDynamicsCompressor();i.threshold.value=-14,i.knee.value=18,i.ratio.value=4,i.attack.value=0.015,i.release.value=0.25;let e=t.createGain();if(e.gain.setValueAtTime(0.0001,s),!this.muted)e.gain.exponentialRampToValueAtTime(0.56,s+Math.max(0.15,r));e.connect(i),i.connect(t.destination),this.masterGain=e;let a=t.createGain();a.gain.value=0.72,a.connect(e),this.dryBus=a;let n=t.createConvolver();n.buffer=this.createReverbIR(t,2.7,2.9);let u=t.createBiquadFilter();u.type="lowpass",u.frequency.value=2600;let o=t.createGain();o.gain.value=0.52;let l=t.createGain();l.gain.value=0.85,l.connect(n),n.connect(u),u.connect(o),o.connect(e),this.reverbSend=l,this.noiseBuffer=this.createNoiseBuffer(t,2);let c=t.createBiquadFilter();c.type="lowpass",c.frequency.value=260,c.Q.value=1.6;let d=t.createGain();d.gain.value=0.21,c.connect(d),d.connect(a),d.connect(l),this.droneFilter=c;let f=[[73.42,"sine",0.42,-0.12],[73.68,"triangle",0.14,0.12],[110,"sine",0.25,-0.22],[164.81,"sine",0.14,0.24],[185,"triangle",0.08,-0.06]];for(let[m,y,B,A]of f){let w=t.createOscillator();w.type=y,w.frequency.value=m;let R=t.createGain();R.gain.value=B;let F=t.createStereoPanner();F.pan.value=A,w.connect(R),R.connect(F),F.connect(c),w.start(s)}let v=t.createOscillator();v.type="sine",v.frequency.value=55;let h=t.createOscillator();h.type="triangle",h.frequency.value=110;let T=t.createBiquadFilter();T.type="lowpass",T.frequency.value=150,T.Q.value=2.5;let b=t.createGain();b.gain.value=0,v.connect(T),h.connect(T),T.connect(b),b.connect(a),b.connect(l),v.start(s),h.start(s),this.pulseGain=b;let S=t.createBufferSource();S.buffer=this.noiseBuffer,S.loop=!0;let g=t.createBiquadFilter();g.type="bandpass",g.frequency.value=420,g.Q.value=3.2;let x=t.createGain();x.gain.value=0,S.connect(g),g.connect(x),x.connect(a),x.connect(l),S.start(s),this.swirlFilter=g,this.swirlGain=x,this.nextChimeAt=s+0.8}createReverbIR(r,t,s){let i=r.sampleRate,e=Math.floor(i*t),a=r.createBuffer(2,e,i);for(let n=0;n<2;n++){let u=a.getChannelData(n),o=0;for(let l=0;l<e;l++){let c=l/e,d=Math.pow(1-c,s)*Math.min(1,l/(i*0.025)),f=Math.random()*2-1;o=o*0.58+f*0.42,u[l]=o*d}}return a}createNoiseBuffer(r,t){let s=Math.floor(r.sampleRate*t),i=r.createBuffer(1,s,r.sampleRate),e=i.getChannelData(0),a=0,n=0,u=0;for(let o=0;o<s;o++){let l=Math.random()*2-1;a=0.997*a+l*0.029,n=0.985*n+l*0.032,u=0.95*u+l*0.048,e[o]=(a+n+u+l*0.14)*1.4}return i}update(r,t,s){if(!this.ctx||!this.initialized||this.muted)return;if(this.ctx.state!=="running"){this.ctx.resume().catch(()=>{});return}let i=this.ctx.currentTime,e=0.5+0.5*Math.sin(r*0.23),a=t.active?190:0;this.droneFilter?.frequency.setTargetAtTime(195+e*145+a,i,0.25);let n=Math.pow(0.5+0.5*Math.sin(r*s),2.8);if(this.pulseGain?.gain.setTargetAtTime(0.02+n*0.095,i,0.06),i>=this.nextChimeAt){let o=Math.floor(Math.random()*k.length),l=(Math.random()-0.5)*1.3,c=0.045+Math.random()*0.04;this.playGlassChime(k[o],c,1.8+Math.random()*1.6,l),this.nextChimeAt=i+(t.active?0.65:1.05)+Math.random()*1.4}let u=Math.hypot(t.velX,t.velY);if(t.active&&t.tool==="swirl"){let o=260+Math.min(u*26,1300),l=Math.min(0.24,0.06+u*0.008);this.swirlFilter?.frequency.setTargetAtTime(o,i,0.05),this.swirlGain?.gain.setTargetAtTime(l,i,0.07)}else this.swirlGain?.gain.setTargetAtTime(0,i,0.12);if(t.active){let o=(t.currX-0.5)*1.5,l=this.lastTool!==t.tool,c=t.tool==="feed"?0.09:t.tool==="cut"?0.075:t.tool==="seed"?0.13:t.tool==="pulse"?0.22:0.25;if(l||i-this.lastFoleyAt>=c){if(this.lastFoleyAt=i,t.tool==="feed"){let d=this.feedStep%k.length;this.feedStep++,this.playDroplet(k[d]*(1+(1-t.currY)*0.25),o)}else if(t.tool==="cut")this.playCutSlice(o,Math.min(1,0.35+u*0.03));else if(t.tool==="seed")this.playSeedBloom(t.seedSpecies,o);else if(t.tool==="pulse")this.playSonarPulse(o)}this.lastTool=t.tool}else this.lastTool=null}playGlassChime(r,t,s,i){let e=this.ctx,a=e.currentTime,n=e.createOscillator();n.type="sine",n.frequency.setValueAtTime(r,a);let u=e.createOscillator();u.type="sine",u.frequency.setValueAtTime(r*2.002,a);let o=e.createGain();o.gain.setValueAtTime(0.18,a),o.gain.exponentialRampToValueAtTime(0.001,a+s*0.45);let l=e.createGain();l.gain.setValueAtTime(0.0001,a),l.gain.linearRampToValueAtTime(t,a+0.025),l.gain.exponentialRampToValueAtTime(0.0001,a+s);let c=e.createStereoPanner();c.pan.value=Math.max(-0.9,Math.min(0.9,i)),n.connect(l),u.connect(o),o.connect(l),l.connect(c),c.connect(this.dryBus),c.connect(this.reverbSend),n.start(a),u.start(a),n.stop(a+s+0.05),u.stop(a+s+0.05)}playDroplet(r,t){let s=this.ctx,i=s.currentTime,e=s.createOscillator();e.type="sine",e.frequency.setValueAtTime(r*0.86,i),e.frequency.exponentialRampToValueAtTime(r*1.06,i+0.085);let a=s.createGain();a.gain.setValueAtTime(0.0001,i),a.gain.linearRampToValueAtTime(0.075,i+0.012),a.gain.exponentialRampToValueAtTime(0.0001,i+0.36);let n=s.createStereoPanner();n.pan.value=Math.max(-0.9,Math.min(0.9,t)),e.connect(a),a.connect(n),n.connect(this.dryBus),n.connect(this.reverbSend),e.start(i),e.stop(i+0.4)}playCutSlice(r,t){let s=this.ctx,i=s.currentTime;if(this.noiseBuffer){let n=s.createBufferSource();n.buffer=this.noiseBuffer;let u=s.createBiquadFilter();u.type="bandpass",u.frequency.setValueAtTime(1450+Math.random()*650,i),u.frequency.exponentialRampToValueAtTime(420,i+0.14),u.Q.value=3.5;let o=s.createGain();o.gain.setValueAtTime(0.0001,i),o.gain.linearRampToValueAtTime(0.11*t,i+0.012),o.gain.exponentialRampToValueAtTime(0.0001,i+0.16);let l=s.createStereoPanner();l.pan.value=Math.max(-0.9,Math.min(0.9,r)),n.connect(u),u.connect(o),o.connect(l),l.connect(this.dryBus),l.connect(this.reverbSend),n.start(i,Math.random()*0.8,0.18)}let e=s.createOscillator();e.type="triangle",e.frequency.setValueAtTime(195+Math.random()*45,i),e.frequency.exponentialRampToValueAtTime(92,i+0.12);let a=s.createGain();a.gain.setValueAtTime(0.0001,i),a.gain.linearRampToValueAtTime(0.065*t,i+0.008),a.gain.exponentialRampToValueAtTime(0.0001,i+0.14),e.connect(a),a.connect(this.dryBus),e.start(i),e.stop(i+0.16)}playSeedBloom(r,t){let i=[293.66,440,220,369.99,329.63][Math.min(4,Math.max(0,r))],e=0.98+Math.random()*0.04;this.playGlassChime(i*e,0.065,0.9,t-0.15),this.playGlassChime(i*1.498*e,0.045,1.1,t+0.15)}playSonarPulse(r){let t=this.ctx,s=t.currentTime,i=t.createOscillator();i.type="sine",i.frequency.setValueAtTime(146.83,s),i.frequency.exponentialRampToValueAtTime(62,s+0.42);let e=t.createGain();e.gain.setValueAtTime(0.0001,s),e.gain.linearRampToValueAtTime(0.22,s+0.015),e.gain.exponentialRampToValueAtTime(0.0001,s+0.72);let a=t.createStereoPanner();a.pan.value=Math.max(-0.9,Math.min(0.9,r)),i.connect(e),e.connect(a),a.connect(this.dryBus),a.connect(this.reverbSend),i.start(s),i.stop(s+0.78),this.playGlassChime(587.33,0.06,1.35,r)}}var Y=[{id:0,name:"Aurelia",archetype:"Vascular Weaver",description:"Builds sweeping golden arterial veins with fast cytoplasmic transport.",hex:"#ffaa2b",sensorDist:28,sensorAngleDeg:22,turnAngleDeg:20,moveSpeed:1.52,depositAmt:0.44,chiralBias:0,pulseFreq:0.9,pulseDepth:0.12,affinity:[1.38,0.36,-1.45,-0.32],foodWeight:3.1,crowdThreshold:2.35,wanderJitter:0.08,arterialBoost:0.72,decay:0.985,diffuse:0.42},{id:1,name:"Cyanos",archetype:"Dendritic Scout",description:"Fast lacy tendrils darting through open space around golden arteries.",hex:"#00d4ff",sensorDist:15,sensorAngleDeg:46,turnAngleDeg:38,moveSpeed:2.35,depositAmt:0.38,chiralBias:-0.008,pulseFreq:1.5,pulseDepth:0.16,affinity:[-1.18,0.96,-1.65,0.48],foodWeight:3.6,crowdThreshold:1.55,wanderJitter:0.22,arterialBoost:0.28,decay:0.971,diffuse:0.24},{id:2,name:"Carminia",archetype:"Pulsing Predator",description:"Throbbing crimson ganglia that hunt junctions and force vascular rerouting.",hex:"#ff1f6e",sensorDist:9.5,sensorAngleDeg:66,turnAngleDeg:54,moveSpeed:1.48,depositAmt:0.48,chiralBias:0,pulseFreq:2.65,pulseDepth:0.68,affinity:[0.88,1.18,1.52,-1.05],foodWeight:2.5,crowdThreshold:2.05,wanderJitter:0.16,arterialBoost:0.15,decay:0.976,diffuse:0.32},{id:3,name:"Viridis",archetype:"Chiral Vortex",description:"Asymmetric emerald swarmers that curl into spinning spiral eddies around predators.",hex:"#24ff86",sensorDist:19.5,sensorAngleDeg:36,turnAngleDeg:30,moveSpeed:1.82,depositAmt:0.4,chiralBias:0.044,pulseFreq:1.25,pulseDepth:0.2,affinity:[-0.52,0.42,0.56,1.18],foodWeight:2.8,crowdThreshold:1.8,wanderJitter:0.12,arterialBoost:0.32,decay:0.98,diffuse:0.34}];function O(r){return Y.map((t,s)=>({...t,affinity:[...t.affinity],...r[s]||{}}))}var U={equilibrium:{id:"equilibrium",label:"Symbiosis",species:O([]),envParams:{foodDecay:0.9985,cutHealRate:0.9958,nutrientRegen:0.0024,pulseAmp:1}},predation:{id:"predation",label:"Hunt",species:O([{moveSpeed:1.72,affinity:[1.35,0.4,-1.9,-0.3]},{moveSpeed:2.65,affinity:[-1.1,0.85,-2.1,0.55]},{moveSpeed:1.78,pulseFreq:3.4,pulseDepth:0.78,affinity:[1.25,1.55,1.4,-0.8]},{moveSpeed:2,chiralBias:0.052,affinity:[-0.4,0.5,0.9,1.15]}]),envParams:{foodDecay:0.9982,cutHealRate:0.9955,nutrientRegen:0.0032,pulseAmp:1.25}},vortex:{id:"vortex",label:"Maelstrom",species:O([{chiralBias:0.014,sensorDist:24,moveSpeed:1.65},{chiralBias:-0.028,sensorDist:17,moveSpeed:2.45},{chiralBias:0.022,pulseFreq:3,pulseDepth:0.62},{chiralBias:0.072,sensorDist:22,moveSpeed:2.05,decay:0.984}]),envParams:{foodDecay:0.9986,cutHealRate:0.996,nutrientRegen:0.0026,pulseAmp:1.1}},cathedral:{id:"cathedral",label:"Cathedral",species:O([{sensorDist:35,sensorAngleDeg:18,turnAngleDeg:16,decay:0.989,diffuse:0.36},{sensorDist:20,sensorAngleDeg:38,decay:0.978,diffuse:0.18},{sensorDist:11,sensorAngleDeg:62,pulseFreq:2.1,pulseDepth:0.72,decay:0.982},{sensorDist:24,chiralBias:0.032,decay:0.984,diffuse:0.28}]),envParams:{foodDecay:0.9988,cutHealRate:0.9965,nutrientRegen:0.002,pulseAmp:0.95}}};function Q(r,t){let s=Math.PI/180;for(let i=0;i<4;i++){let e=r[i],a=i*16;t[a+0]=e.sensorDist,t[a+1]=e.sensorAngleDeg*s,t[a+2]=e.turnAngleDeg*s,t[a+3]=e.moveSpeed,t[a+4]=e.depositAmt,t[a+5]=e.chiralBias,t[a+6]=e.pulseFreq,t[a+7]=e.pulseDepth,t[a+8]=e.affinity[0],t[a+9]=e.affinity[1],t[a+10]=e.affinity[2],t[a+11]=e.affinity[3],t[a+12]=e.foodWeight,t[a+13]=e.crowdThreshold,t[a+14]=e.wanderJitter,t[a+15]=e.arterialBoost}}function z(r,t,s,i=1337){let e=new ArrayBuffer(r*32),a=new Float32Array(e),n=new Uint32Array(e),u=i>>>0,o=()=>{u=u+1831565813|0;let m=Math.imul(u^u>>>15,1|u);return m=m+Math.imul(m^m>>>7,61|m)^m,((m^m>>>14)>>>0)/4294967296},l=t*0.5,c=s*0.5,d=Math.min(t,s),f=[{x:t*0.3,y:s*0.48,r:d*0.24},{x:t*0.7,y:s*0.52,r:d*0.24},{x:t*0.5,y:s*0.27,r:d*0.17},{x:t*0.5,y:s*0.74,r:d*0.17},{x:t*0.14,y:s*0.25,r:d*0.13},{x:t*0.86,y:s*0.76,r:d*0.13}],v=[{x:t*0.5,y:s*0.5,r:d*0.38},{x:t*0.18,y:s*0.72,r:d*0.2},{x:t*0.82,y:s*0.26,r:d*0.2}],h=[{x:t*0.38,y:s*0.38,r:d*0.08},{x:t*0.62,y:s*0.62,r:d*0.08},{x:t*0.64,y:s*0.34,r:d*0.07},{x:t*0.36,y:s*0.68,r:d*0.07},{x:t*0.19,y:s*0.48,r:d*0.065},{x:t*0.81,y:s*0.52,r:d*0.065}],T=[{x:t*0.44,y:s*0.54,r:d*0.14},{x:t*0.57,y:s*0.44,r:d*0.14},{x:t*0.24,y:s*0.32,r:d*0.12},{x:t*0.76,y:s*0.68,r:d*0.12},{x:t*0.27,y:s*0.78,r:d*0.1},{x:t*0.73,y:s*0.22,r:d*0.1}],b=Math.PI*2,S=(o()-0.5)*0.45,g=Math.cos(S),x=Math.sin(S);for(let m=0;m<r;m++){let y=m&3,B=m*8,A=l,w=c,R=o()*b;if(o()<0.14)A=24+o()*(t-48),w=24+o()*(s-48),R=Math.atan2(c-w,l-A)+(o()-0.5)*2.2;else if(y===0){let P=f[(m>>2)%f.length],E=o()*b,M=P.r*(0.48+0.52*Math.sqrt(o())),D=P.x-l+Math.cos(E)*M,p=P.y-c+Math.sin(E)*M;A=l+D*g-p*x,w=c+D*x+p*g,R=E+Math.PI*(0.62+(o()-0.5)*0.55)+S}else if(y===1){let P=v[(m>>2)%v.length],E=o()*b,M=P.r*(0.32+0.85*Math.pow(o(),0.65)),D=P.x-l+Math.cos(E)*M,p=P.y-c+Math.sin(E)*M;A=l+D*g-p*x,w=c+D*x+p*g,R=E+(o()-0.5)*1.4+S}else if(y===2){let P=h[(m>>2)%h.length],E=o()*b,M=P.r*(0.25+0.75*Math.sqrt(o())),D=P.x-l+Math.cos(E)*M,p=P.y-c+Math.sin(E)*M;A=l+D*g-p*x,w=c+D*x+p*g,R=E+Math.PI*0.5+(o()-0.5)*1.1+S}else{let P=T[(m>>2)%T.length],E=o()*b,M=P.r*(0.22+0.82*Math.sqrt(o())),D=P.x-l+Math.cos(E)*M,p=P.y-c+Math.sin(E)*M;A=l+D*g-p*x,w=c+D*x+p*g,R=E+Math.PI*0.52+(o()-0.5)*0.45+S}A=Math.max(16,Math.min(t-16,A)),w=Math.max(16,Math.min(s-16,w)),a[B+0]=A,a[B+1]=w,a[B+2]=R,n[B+3]=y,a[B+4]=0.85+o()*0.55,a[B+5]=o()*b,a[B+6]=0.86+o()*0.28,a[B+7]=0.2}return e}var L=`#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 p = vec2((gl_VertexID == 1) ? 3.0 : -1.0, (gl_VertexID == 2) ? 3.0 : -1.0);
  gl_Position = vec4(p, 0.0, 1.0);
  vUv = p * 0.5 + 0.5;
}
`,Z=`#version 300 es
precision highp float;

layout(location = 0) in vec4 aPosAngSp;     // x, y, angle, species (0..3)
layout(location = 1) in vec4 aMeta;         // energy, phase, speedMul, state

out vec4 vPosAngSp;
out vec4 vMeta;
out vec4 vDeposit;

uniform sampler2D uTrail;
uniform sampler2D uEnv;
uniform vec4 uSim;      // simW, simH, time, dt
uniform vec4 uCounts;   // activeAgents, frameIdx, seedStart, densityComp
uniform vec4 uBrush0;   // prevX, prevY, currX, currY (sim coords, Y-down normalized to GL Y-up)
uniform vec4 uBrush1;   // radius, strength, toolId, seedSpecies
uniform vec4 uBrush2;   // velX, velY, activeFlag, pulseAmp
uniform vec4 uKin[4];   // sensorDist, sensorAng, turnAng, speed
uniform vec4 uBeh[4];   // deposit, chiral, pulseFreq, pulseDepth
uniform vec4 uAff[4];   // affinity matrix rows
uniform vec4 uEco[4];   // foodWeight, crowdThresh, wander, arterial


float hash11(uint n) {
  n = (n ^ 61u) ^ (n >> 16u);
  n = n + (n << 3u);
  n = n ^ (n >> 4u);
  n = n * 0x27d4eb2du;
  n = n ^ (n >> 15u);
  return float(n) * (1.0 / 4294967296.0);
}

vec3 distToSegment(vec2 p, vec2 a, vec2 b) {
  vec2 ab = b - a;
  float len2 = dot(ab, ab);
  float t = len2 > 0.0001 ? clamp(dot(p - a, ab) / len2, 0.0, 1.0) : 0.0;
  vec2 closest = a + ab * t;
  return vec3(length(p - closest), closest.x, closest.y);
}

vec3 evaluateSpeciesRadiance(vec4 trail) {
  float d0 = 1.0 - exp(-max(trail.x, 0.0) * 0.72);
  float d1 = 1.0 - exp(-max(trail.y, 0.0) * 0.85);
  float d2 = 1.0 - exp(-max(trail.z, 0.0) * 0.78);
  float d3 = 1.0 - exp(-max(trail.w, 0.0) * 0.80);

  vec3 c0 = mix(
    mix(vec3(0.24, 0.07, 0.01), vec3(1.05, 0.62, 0.10), smoothstep(0.0, 0.58, d0)),
    vec3(1.38, 1.18, 0.78),
    smoothstep(0.55, 0.98, d0)
  );
  vec3 c1 = mix(
    mix(vec3(0.01, 0.14, 0.28), vec3(0.05, 0.82, 1.08), smoothstep(0.0, 0.56, d1)),
    vec3(0.78, 1.24, 1.38),
    smoothstep(0.56, 0.98, d1)
  );
  vec3 c2 = mix(
    mix(vec3(0.22, 0.01, 0.11), vec3(1.08, 0.12, 0.44), smoothstep(0.0, 0.58, d2)),
    vec3(1.36, 0.76, 0.96),
    smoothstep(0.56, 0.98, d2)
  );
  vec3 c3 = mix(
    mix(vec3(0.01, 0.18, 0.09), vec3(0.10, 0.98, 0.52), smoothstep(0.0, 0.56, d3)),
    vec3(0.78, 1.32, 0.98),
    smoothstep(0.58, 0.98, d3)
  );

  float w0 = pow(d0, 1.32);
  float w1 = pow(d1, 1.32);
  float w2 = pow(d2, 1.32);
  float w3 = pow(d3, 1.32);
  float wSum = w0 + w1 + w2 + w3 + 0.0001;

  vec3 domColor = (c0 * w0 + c1 * w1 + c2 * w2 + c3 * w3) / wSum;
  float totalRaw = d0 + d1 + d2 + d3;
  float totalAmp = 1.0 - exp(-totalRaw * 1.15);

  float maxD = max(max(d0, d1), max(d2, d3));
  float overlap = max(totalRaw - maxD, 0.0);
  vec3 junctionSpark = vec3(0.96, 0.98, 1.05) * pow(clamp(overlap * 0.65, 0.0, 1.0), 1.8) * 0.55;

  return domColor * totalAmp * 1.25 + junctionSpark;
}


float getChannel(vec4 v, int idx) {
  if (idx == 0) return v.x;
  if (idx == 1) return v.y;
  if (idx == 2) return v.z;
  return v.w;
}

float senseValue(vec2 pos, vec2 invSize, int sp, vec4 aff, vec4 eco) {
  vec2 uv = clamp(pos * invSize, vec2(0.001), vec2(0.999));
  vec4 tr = texture(uTrail, uv);
  vec4 ev = texture(uEnv, uv);
  float v = dot(tr, aff);
  float selfD = getChannel(tr, sp);
  if (selfD > eco.y) {
    v -= (selfD - eco.y) * 1.65;
  }
  v += ev.r * eco.x;
  v -= ev.g * 10.0;
  v += ev.b * 0.65;

  float edgeMargin = 20.0;
  if (pos.x < edgeMargin) v -= (edgeMargin - pos.x) * 0.14;
  if (pos.x > uSim.x - edgeMargin) v -= (pos.x - (uSim.x - edgeMargin)) * 0.14;
  if (pos.y < edgeMargin) v -= (edgeMargin - pos.y) * 0.14;
  if (pos.y > uSim.y - edgeMargin) v -= (pos.y - (uSim.y - edgeMargin)) * 0.14;
  return v;
}

void main() {
  uint idx = uint(gl_VertexID);
  float simW = uSim.x;
  float simH = uSim.y;
  vec2 invSize = vec2(1.0 / simW, 1.0 / simH);
  float time = uSim.z;
  float dtScale = clamp(uSim.w * 60.0, 0.45, 1.8);

  vec2 pos = aPosAngSp.xy;
  float angle = aPosAngSp.z;
  int sp = clamp(int(aPosAngSp.w + 0.5), 0, 3);
  float energy = aMeta.x;
  float phase = aMeta.y;
  float speedMul = aMeta.z;
  float state = aMeta.w;

  vec4 kin = uKin[sp];
  vec4 beh = uBeh[sp];
  vec4 aff = uAff[sp];
  vec4 eco = uEco[sp];

  uint rngBase = idx * 747796405u + uint(uCounts.y) * 2891336453u + 1234567u;
  float r1 = hash11(rngBase);
  float r2 = hash11(rngBase + 1013904223u);
  float r3 = hash11(rngBase + 1664525u);

  int toolId = int(uBrush1.z + 0.5);
  bool brushActive = uBrush2.z > 0.5;

  if (brushActive && toolId == 3) {
    int seedSpec = int(uBrush1.w + 0.5);
    if (seedSpec == 4 || seedSpec == sp) {
      uint activeN = uint(uCounts.x);
      uint seedStart = uint(uCounts.z);
      uint batchSize = max(activeN / 95u, 4096u);
      uint rel = (idx + activeN - (seedStart % activeN)) % activeN;
      if (rel < batchSize) {
        vec2 segP = mix(uBrush0.xy, uBrush0.zw, r1);
        float rad = uBrush1.x * (0.14 + 0.68 * sqrt(r2));
        float ang = r3 * 6.2831853;
        pos = clamp(segP + vec2(cos(ang), sin(ang)) * rad, vec2(8.0), vec2(simW - 8.0, simH - 8.0));
        angle = (sp == 3) ? (ang + 1.48) : (sp == 2 ? ang + 1.57 + (r1 - 0.5) * 0.8 : ang + (r1 - 0.5) * 0.7);
        energy = 2.15;
        state = 1.0;
      }
    }
  }

  if (brushActive && toolId != 3) {
    vec3 seg = distToSegment(pos, uBrush0.xy, uBrush0.zw);
    float dist = seg.x;
    float bRad = uBrush1.x;
    if (dist < bRad * 1.45) {
      float fall = pow(clamp(1.0 - dist / (bRad * 1.45), 0.0, 1.0), 1.4);
      vec2 away = pos - seg.yz;
      vec2 awayDir = away / max(length(away), 0.001);
      if (toolId == 2) {
        pos += awayDir * fall * 11.0 * uBrush1.y;
        if (fall > 0.15) {
          angle = atan(awayDir.y, awayDir.x) + (r1 - 0.5) * 0.7;
          state = 1.0;
        }
      } else if (toolId == 4) {
        vec2 tang = vec2(-awayDir.y, awayDir.x);
        vec2 flow = uBrush2.xy * 0.65 + tang * (4.2 + length(uBrush2.xy) * 0.25);
        pos += flow * fall * 0.65;
        if (length(flow) > 0.2 && fall > 0.12) {
          float targetAng = atan(flow.y, flow.x);
          float diff = atan(sin(targetAng - angle), cos(targetAng - angle));
          angle += diff * clamp(fall * 0.55, 0.0, 0.75);
          energy = min(energy + 0.18 * fall, 2.2);
          state = max(state, fall * 0.8);
        }
      } else if (toolId == 5) {
        pos += awayDir * fall * 14.0 * uBrush1.y;
        angle = atan(awayDir.y, awayDir.x) + (r2 - 0.5) * 0.55;
        energy = min(energy + 0.85 * fall, 2.5);
        state = 1.0;
      } else if (toolId == 1 && dist > 6.0 && fall > 0.08) {
        vec2 toFood = -awayDir;
        float targetAng = atan(toFood.y, toFood.x);
        float diff = atan(sin(targetAng - angle), cos(targetAng - angle));
        angle += diff * fall * 0.22;
        energy = min(energy + 0.14 * fall, 2.4);
      }
    }
  }

  float resScale = simH / 1080.0;
  float sDist = kin.x * resScale * (0.88 + 0.16 * energy);
  float sAng = kin.y;
  float turnAng = kin.z * dtScale;

  float sC = senseValue(pos + vec2(cos(angle), sin(angle)) * sDist, invSize, sp, aff, eco);
  float sL = senseValue(pos + vec2(cos(angle + sAng), sin(angle + sAng)) * sDist, invSize, sp, aff, eco);
  float sR = senseValue(pos + vec2(cos(angle - sAng), sin(angle - sAng)) * sDist, invSize, sp, aff, eco);

  float randTurn = 0.65 + 0.7 * r1;
  float turnDelta = 0.0;
  if (sC > sL && sC > sR) {
    turnDelta = (r2 - 0.5) * eco.z * 0.45;
  } else if (sC < sL && sC < sR) {
    turnDelta = (((r3 + beh.y * 2.5) > 0.5) ? 1.0 : -1.0) * turnAng * randTurn;
  } else if (sL > sR) {
    turnDelta = turnAng * randTurn;
  } else if (sR > sL) {
    turnDelta = -turnAng * randTurn;
  } else {
    turnDelta = (r2 - 0.5) * turnAng * 0.6;
  }

  float gradCalm = 1.0 / (1.0 + abs(sL - sR) * 1.4 + max(sC, 0.0) * 0.55);
  angle += turnDelta + beh.y * dtScale * (0.55 + 0.85 * gradCalm);

  vec2 curUv = clamp(pos * invSize, vec2(0.001), vec2(0.999));
  vec4 hereTrail = texture(uTrail, curUv);
  vec4 hereEnv = texture(uEnv, curUv);

  if (hereEnv.r > 0.015) {
    energy = min(2.45, energy + hereEnv.r * 0.28 * dtScale);
    state = min(1.0, state + 0.12);
  } else {
    energy = mix(energy, 1.0, 0.018 * dtScale);
    state = max(0.0, state - 0.03 * dtScale);
  }

  float spatialWave = (pos.x * 0.011 + pos.y * 0.0085) / max(resScale, 0.4);
  float waveArg = time * beh.z + phase * 0.35 + spatialWave;
  float pulseWave = pow(0.5 + 0.5 * sin(waveArg), 2.4);
  float pulseFactor = (1.0 - beh.w) + beh.w * (0.28 + 1.38 * pulseWave) * uBrush2.w;

  float selfHere = getChannel(hereTrail, sp);
  float arterial = 1.0 + eco.w * min(selfHere, 2.2) * 0.34;
  float stepDist = kin.w * resScale * speedMul * pulseFactor * arterial * (0.76 + 0.32 * energy) * dtScale;

  vec2 nextPos = pos + vec2(cos(angle), sin(angle)) * stepDist;
  vec4 nextEnv = texture(uEnv, clamp(nextPos * invSize, vec2(0.001), vec2(0.999)));
  if (nextEnv.g > 0.28) {
    angle += 2.35 + (r1 - 0.5) * 1.4;
    nextPos = pos;
    state = 0.85;
  }

  float pad = 3.0;
  if (nextPos.x < pad) {
    nextPos.x = pad + (pad - nextPos.x) * 0.5;
    angle = 3.14159265 - angle + (r1 - 0.5) * 0.4;
  } else if (nextPos.x >= simW - pad) {
    nextPos.x = (simW - pad) - (nextPos.x - (simW - pad)) * 0.5;
    angle = 3.14159265 - angle + (r1 - 0.5) * 0.4;
  }
  if (nextPos.y < pad) {
    nextPos.y = pad + (pad - nextPos.y) * 0.5;
    angle = -angle + (r2 - 0.5) * 0.4;
  } else if (nextPos.y >= simH - pad) {
    nextPos.y = (simH - pad) - (nextPos.y - (simH - pad)) * 0.5;
    angle = -angle + (r2 - 0.5) * 0.4;
  }
  nextPos = clamp(nextPos, vec2(1.0), vec2(simW - 2.0, simH - 2.0));
  if (angle > 6.2831853) angle -= 6.2831853;
  if (angle < -6.2831853) angle += 6.2831853;

  vPosAngSp = vec4(nextPos, angle, float(sp));
  vMeta = vec4(energy, phase, speedMul, state);

  float dep = beh.x * (0.68 + 0.45 * energy + 0.25 * state) * (0.72 + 0.40 * pulseWave) * uCounts.w;
  vDeposit = vec4(
    sp == 0 ? dep : 0.0,
    sp == 1 ? dep : 0.0,
    sp == 2 ? dep : 0.0,
    sp == 3 ? dep : 0.0
  );

  vec2 ndc = (nextPos * invSize) * 2.0 - 1.0;
  gl_Position = vec4(ndc, 0.0, 1.0);
  gl_PointSize = 1.0;
}
`,ee=`#version 300 es
precision highp float;
in vec4 vDeposit;
out vec4 fragColor;
void main() {
  fragColor = vDeposit;
}
`,te=`#version 300 es
precision highp float;
in vec2 vUv;
layout(location = 0) out vec4 outTrail;
layout(location = 1) out vec4 outEnv;

uniform vec4 uSim; // w, h, seed, 0

void main() {
  float aspect = uSim.x / max(uSim.y, 1.0);
  vec2 p = vec2((vUv.x - 0.5) * aspect, vUv.y - 0.5);
  float seedPhase = uSim.z * 0.013;
  float n1 = sin(p.x * 8.5 + seedPhase) * cos(p.y * 9.2 - seedPhase * 0.7);
  float n2 = sin((p.x * 13.0 - p.y * 11.0) + seedPhase * 1.3);
  float food = smoothstep(0.62, 0.96, n1 * 0.65 + n2 * 0.35) * 0.55;
  food += exp(-dot(p, p) * 26.0) * 0.35;
  vec2 dL = p - vec2(-0.44, -0.05);
  vec2 dR = p - vec2(0.44, 0.06);
  food += exp(-dot(dL, dL) * 36.0) * 0.30 + exp(-dot(dR, dR) * 36.0) * 0.30;
  outTrail = vec4(0.0);
  outEnv = vec4(food, 0.0, 0.0, 0.0);
}
`,ie=`#version 300 es
precision highp float;
in vec2 vUv;
layout(location = 0) out vec4 outTrail;
layout(location = 1) out vec4 outEnv;

uniform sampler2D uTrail;
uniform sampler2D uEnv;
uniform sampler2D uDeposit;
uniform vec4 uSim;       // w, h, time, dt
uniform vec4 uDecay;
uniform vec4 uDiffuse;
uniform vec4 uEnvParams; // foodDecay, cutHeal, regen, pulseAmp
uniform vec4 uBrush0;
uniform vec4 uBrush1;
uniform vec4 uBrush2;


float hash11(uint n) {
  n = (n ^ 61u) ^ (n >> 16u);
  n = n + (n << 3u);
  n = n ^ (n >> 4u);
  n = n * 0x27d4eb2du;
  n = n ^ (n >> 15u);
  return float(n) * (1.0 / 4294967296.0);
}

vec3 distToSegment(vec2 p, vec2 a, vec2 b) {
  vec2 ab = b - a;
  float len2 = dot(ab, ab);
  float t = len2 > 0.0001 ? clamp(dot(p - a, ab) / len2, 0.0, 1.0) : 0.0;
  vec2 closest = a + ab * t;
  return vec3(length(p - closest), closest.x, closest.y);
}

vec3 evaluateSpeciesRadiance(vec4 trail) {
  float d0 = 1.0 - exp(-max(trail.x, 0.0) * 0.72);
  float d1 = 1.0 - exp(-max(trail.y, 0.0) * 0.85);
  float d2 = 1.0 - exp(-max(trail.z, 0.0) * 0.78);
  float d3 = 1.0 - exp(-max(trail.w, 0.0) * 0.80);

  vec3 c0 = mix(
    mix(vec3(0.24, 0.07, 0.01), vec3(1.05, 0.62, 0.10), smoothstep(0.0, 0.58, d0)),
    vec3(1.38, 1.18, 0.78),
    smoothstep(0.55, 0.98, d0)
  );
  vec3 c1 = mix(
    mix(vec3(0.01, 0.14, 0.28), vec3(0.05, 0.82, 1.08), smoothstep(0.0, 0.56, d1)),
    vec3(0.78, 1.24, 1.38),
    smoothstep(0.56, 0.98, d1)
  );
  vec3 c2 = mix(
    mix(vec3(0.22, 0.01, 0.11), vec3(1.08, 0.12, 0.44), smoothstep(0.0, 0.58, d2)),
    vec3(1.36, 0.76, 0.96),
    smoothstep(0.56, 0.98, d2)
  );
  vec3 c3 = mix(
    mix(vec3(0.01, 0.18, 0.09), vec3(0.10, 0.98, 0.52), smoothstep(0.0, 0.56, d3)),
    vec3(0.78, 1.32, 0.98),
    smoothstep(0.58, 0.98, d3)
  );

  float w0 = pow(d0, 1.32);
  float w1 = pow(d1, 1.32);
  float w2 = pow(d2, 1.32);
  float w3 = pow(d3, 1.32);
  float wSum = w0 + w1 + w2 + w3 + 0.0001;

  vec3 domColor = (c0 * w0 + c1 * w1 + c2 * w2 + c3 * w3) / wSum;
  float totalRaw = d0 + d1 + d2 + d3;
  float totalAmp = 1.0 - exp(-totalRaw * 1.15);

  float maxD = max(max(d0, d1), max(d2, d3));
  float overlap = max(totalRaw - maxD, 0.0);
  vec3 junctionSpark = vec3(0.96, 0.98, 1.05) * pow(clamp(overlap * 0.65, 0.0, 1.0), 1.8) * 0.55;

  return domColor * totalAmp * 1.25 + junctionSpark;
}


void main() {
  vec2 simSize = uSim.xy;
  vec2 texel = 1.0 / simSize;
  vec2 pos = vUv * simSize;
  float time = uSim.z;

  vec4 fresh = texture(uDeposit, vUv);
  int toolId = int(uBrush1.z + 0.5);
  bool brushActive = uBrush2.z > 0.5;

  vec2 sampleUv = vUv;
  float brushDist = 99999.0;
  float brushFall = 0.0;
  if (brushActive) {
    vec3 seg = distToSegment(pos, uBrush0.xy, uBrush0.zw);
    brushDist = seg.x;
    float bRad = uBrush1.x;
    if (brushDist < bRad * 1.5) {
      brushFall = pow(clamp(1.0 - brushDist / (bRad * 1.5), 0.0, 1.0), 1.6);
      if (toolId == 4) {
        vec2 away = pos - seg.yz;
        vec2 awayDir = away / max(length(away), 0.001);
        vec2 tang = vec2(-awayDir.y, awayDir.x);
        vec2 flow = uBrush2.xy * 0.55 + tang * 4.0;
        sampleUv = clamp((pos - flow * brushFall * 0.55) * texel, vec2(0.0005), vec2(0.9995));
      }
    }
  }

  vec4 origTrail = texture(uTrail, sampleUv);
  vec4 origEnv = texture(uEnv, vUv);

  vec4 sumTrail = vec4(0.0);
  float sumW = 0.0;
  float sumFood = 0.0;
  float sumExcite = 0.0;
  float sumBarrier = 0.0;

  for (int dy = -1; dy <= 1; dy++) {
    for (int dx = -1; dx <= 1; dx++) {
      vec2 nuv = clamp(vUv + vec2(float(dx), float(dy)) * texel, vec2(0.0005), vec2(0.9995));
      float k = (dx == 0 && dy == 0) ? 4.0 : ((dx == 0 || dy == 0) ? 2.0 : 1.0);
      vec4 nEnv = texture(uEnv, nuv);
      vec4 nTrail = texture(uTrail, nuv);
      float passability = 1.0 - clamp(nEnv.g * 1.35, 0.0, 0.96);
      float w = k * passability;
      sumTrail += nTrail * w;
      sumW += w;
      sumFood += nEnv.r * k;
      sumExcite += nEnv.b * k;
      sumBarrier += nEnv.g * k;
    }
  }

  vec4 blurTrail = sumTrail / max(sumW, 0.001);
  vec4 nextTrail = mix(origTrail, blurTrail, uDiffuse) * uDecay + fresh;
  nextTrail = nextTrail / (vec4(1.0) + nextTrail * 0.055);

  float totalFresh = fresh.x + fresh.y + fresh.z + fresh.w;
  float totalTrail = nextTrail.x + nextTrail.y + nextTrail.z + nextTrail.w;

  float nextFood = mix(origEnv.r, sumFood * (1.0 / 16.0), 0.22) * uEnvParams.x;
  nextFood = max(0.0, nextFood - totalFresh * 0.055);

  if (totalTrail < 0.14 && origEnv.g < 0.05) {
    float w1 = sin(vUv.x * 14.0 + time * 0.17) * cos(vUv.y * 11.0 - time * 0.13);
    float w2 = sin((vUv.x * 19.0 - vUv.y * 16.0) - time * 0.11);
    float upwell = smoothstep(0.68, 0.98, w1 * 0.6 + w2 * 0.4);
    nextFood = min(0.75, nextFood + upwell * uEnvParams.z);
  }

  float nextBarrier = mix(origEnv.g, sumBarrier * (1.0 / 16.0), 0.08) * uEnvParams.y;
  if (nextBarrier < 0.003) nextBarrier = 0.0;
  nextTrail *= (1.0 - clamp(nextBarrier * 0.82, 0.0, 0.95));

  float nextExcite = mix(origEnv.b, sumExcite * (1.0 / 16.0), 0.38) * 0.935;
  float nextFlux = mix(origEnv.a * 0.78, min(3.2, totalFresh * 1.65), 0.42);

  if (brushActive && brushDist < uBrush1.x * 1.4) {
    float bRad = uBrush1.x;
    float innerFall = pow(clamp(1.0 - brushDist / bRad, 0.0, 1.0), 1.5);
    float softNoise = 0.78 + 0.22 * sin(pos.x * 0.19 + time * 3.0) * cos(pos.y * 0.17 - time * 2.5);

    if (toolId == 1) {
      nextFood = min(3.2, nextFood + innerFall * softNoise * 0.65 * uBrush1.y);
      nextExcite = min(2.0, nextExcite + innerFall * 0.45);
    } else if (toolId == 2) {
      float cutRad = max(bRad * 0.38, 10.0);
      float cutMask = smoothstep(cutRad, cutRad * 0.25, brushDist);
      nextBarrier = min(1.5, nextBarrier + cutMask * 1.15 * uBrush1.y);
      nextTrail *= (1.0 - cutMask * 0.96);
      nextFood *= (1.0 - cutMask * 0.7);
      float rim = smoothstep(cutRad * 1.45, cutRad * 0.9, brushDist) * (1.0 - cutMask);
      nextExcite = min(2.0, nextExcite + rim * 0.65);
    } else if (toolId == 3) {
      int seedSpec = int(uBrush1.w + 0.5);
      float bloomAmt = innerFall * softNoise * 0.72 * uBrush1.y;
      if (seedSpec == 0) nextTrail.x += bloomAmt;
      else if (seedSpec == 1) nextTrail.y += bloomAmt;
      else if (seedSpec == 2) nextTrail.z += bloomAmt;
      else if (seedSpec == 3) nextTrail.w += bloomAmt;
      else {
        float ang = atan(pos.y - uBrush0.w, pos.x - uBrush0.z) + time * 0.8;
        vec4 q = vec4(
          max(0.0, cos(ang)),
          max(0.0, cos(ang - 1.5708)),
          max(0.0, cos(ang - 3.1416)),
          max(0.0, cos(ang - 4.7124))
        );
        nextTrail += q * bloomAmt * 1.15;
      }
      nextFood = min(2.0, nextFood + innerFall * 0.22);
      nextExcite = min(2.0, nextExcite + innerFall * 0.55);
    } else if (toolId == 4) {
      nextExcite = min(1.8, nextExcite + innerFall * 0.32);
    } else if (toolId == 5) {
      float ringDist = abs(brushDist - bRad * 0.68);
      float ring = exp(-(ringDist * ringDist) / max(bRad * bRad * 0.035, 16.0));
      nextExcite = min(2.5, nextExcite + ring * 0.95);
      nextTrail *= (1.0 - smoothstep(bRad * 0.55, 0.0, brushDist) * 0.45);
    }
  }

  outTrail = nextTrail;
  outEnv = vec4(nextFood, nextBarrier, nextExcite, nextFlux);
}
`,re=`#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uTrail;
uniform sampler2D uEnv;
uniform vec2 uTexel;


float hash11(uint n) {
  n = (n ^ 61u) ^ (n >> 16u);
  n = n + (n << 3u);
  n = n ^ (n >> 4u);
  n = n * 0x27d4eb2du;
  n = n ^ (n >> 15u);
  return float(n) * (1.0 / 4294967296.0);
}

vec3 distToSegment(vec2 p, vec2 a, vec2 b) {
  vec2 ab = b - a;
  float len2 = dot(ab, ab);
  float t = len2 > 0.0001 ? clamp(dot(p - a, ab) / len2, 0.0, 1.0) : 0.0;
  vec2 closest = a + ab * t;
  return vec3(length(p - closest), closest.x, closest.y);
}

vec3 evaluateSpeciesRadiance(vec4 trail) {
  float d0 = 1.0 - exp(-max(trail.x, 0.0) * 0.72);
  float d1 = 1.0 - exp(-max(trail.y, 0.0) * 0.85);
  float d2 = 1.0 - exp(-max(trail.z, 0.0) * 0.78);
  float d3 = 1.0 - exp(-max(trail.w, 0.0) * 0.80);

  vec3 c0 = mix(
    mix(vec3(0.24, 0.07, 0.01), vec3(1.05, 0.62, 0.10), smoothstep(0.0, 0.58, d0)),
    vec3(1.38, 1.18, 0.78),
    smoothstep(0.55, 0.98, d0)
  );
  vec3 c1 = mix(
    mix(vec3(0.01, 0.14, 0.28), vec3(0.05, 0.82, 1.08), smoothstep(0.0, 0.56, d1)),
    vec3(0.78, 1.24, 1.38),
    smoothstep(0.56, 0.98, d1)
  );
  vec3 c2 = mix(
    mix(vec3(0.22, 0.01, 0.11), vec3(1.08, 0.12, 0.44), smoothstep(0.0, 0.58, d2)),
    vec3(1.36, 0.76, 0.96),
    smoothstep(0.56, 0.98, d2)
  );
  vec3 c3 = mix(
    mix(vec3(0.01, 0.18, 0.09), vec3(0.10, 0.98, 0.52), smoothstep(0.0, 0.56, d3)),
    vec3(0.78, 1.32, 0.98),
    smoothstep(0.58, 0.98, d3)
  );

  float w0 = pow(d0, 1.32);
  float w1 = pow(d1, 1.32);
  float w2 = pow(d2, 1.32);
  float w3 = pow(d3, 1.32);
  float wSum = w0 + w1 + w2 + w3 + 0.0001;

  vec3 domColor = (c0 * w0 + c1 * w1 + c2 * w2 + c3 * w3) / wSum;
  float totalRaw = d0 + d1 + d2 + d3;
  float totalAmp = 1.0 - exp(-totalRaw * 1.15);

  float maxD = max(max(d0, d1), max(d2, d3));
  float overlap = max(totalRaw - maxD, 0.0);
  vec3 junctionSpark = vec3(0.96, 0.98, 1.05) * pow(clamp(overlap * 0.65, 0.0, 1.0), 1.8) * 0.55;

  return domColor * totalAmp * 1.25 + junctionSpark;
}


void main() {
  vec4 tr = (
    texture(uTrail, vUv + vec2(-uTexel.x, -uTexel.y)) +
    texture(uTrail, vUv + vec2( uTexel.x, -uTexel.y)) +
    texture(uTrail, vUv + vec2(-uTexel.x,  uTexel.y)) +
    texture(uTrail, vUv + vec2( uTexel.x,  uTexel.y))
  ) * 0.25;
  vec4 ev = texture(uEnv, vUv);
  vec3 col = evaluateSpeciesRadiance(tr);
  col += vec3(0.55, 0.75, 0.95) * min(ev.r, 1.5) * 0.16;
  col += vec3(0.70, 0.88, 1.05) * min(ev.b, 1.5) * 0.24;

  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  float threshold = 0.26;
  float knee = 0.24;
  float soft = clamp(lum - threshold + knee, 0.0, 2.0 * knee);
  float contrib = max(lum - threshold, (soft * soft) / (4.0 * knee + 0.0001)) / max(lum, 0.0001);
  fragColor = vec4(col * contrib, 1.0);
}
`,se=`#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uSrc;
uniform vec2 uStep;

void main() {
  vec3 sum = texture(uSrc, vUv).rgb * 0.204164;
  sum += texture(uSrc, vUv + uStep * 1.407333).rgb * 0.304005;
  sum += texture(uSrc, vUv - uStep * 1.407333).rgb * 0.304005;
  sum += texture(uSrc, vUv + uStep * 3.294215).rgb * 0.093913;
  sum += texture(uSrc, vUv - uStep * 3.294215).rgb * 0.093913;
  fragColor = vec4(sum, 1.0);
}
`,ae=`#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uTrail;
uniform sampler2D uEnv;
uniform sampler2D uBloom;
uniform vec4 uSim;     // w, h, time, filmFlag
uniform vec4 uBrush0;
uniform vec4 uBrush1;
uniform vec4 uBrush2;  // velX, velY, activeFlag, cursorVis


float hash11(uint n) {
  n = (n ^ 61u) ^ (n >> 16u);
  n = n + (n << 3u);
  n = n ^ (n >> 4u);
  n = n * 0x27d4eb2du;
  n = n ^ (n >> 15u);
  return float(n) * (1.0 / 4294967296.0);
}

vec3 distToSegment(vec2 p, vec2 a, vec2 b) {
  vec2 ab = b - a;
  float len2 = dot(ab, ab);
  float t = len2 > 0.0001 ? clamp(dot(p - a, ab) / len2, 0.0, 1.0) : 0.0;
  vec2 closest = a + ab * t;
  return vec3(length(p - closest), closest.x, closest.y);
}

vec3 evaluateSpeciesRadiance(vec4 trail) {
  float d0 = 1.0 - exp(-max(trail.x, 0.0) * 0.72);
  float d1 = 1.0 - exp(-max(trail.y, 0.0) * 0.85);
  float d2 = 1.0 - exp(-max(trail.z, 0.0) * 0.78);
  float d3 = 1.0 - exp(-max(trail.w, 0.0) * 0.80);

  vec3 c0 = mix(
    mix(vec3(0.24, 0.07, 0.01), vec3(1.05, 0.62, 0.10), smoothstep(0.0, 0.58, d0)),
    vec3(1.38, 1.18, 0.78),
    smoothstep(0.55, 0.98, d0)
  );
  vec3 c1 = mix(
    mix(vec3(0.01, 0.14, 0.28), vec3(0.05, 0.82, 1.08), smoothstep(0.0, 0.56, d1)),
    vec3(0.78, 1.24, 1.38),
    smoothstep(0.56, 0.98, d1)
  );
  vec3 c2 = mix(
    mix(vec3(0.22, 0.01, 0.11), vec3(1.08, 0.12, 0.44), smoothstep(0.0, 0.58, d2)),
    vec3(1.36, 0.76, 0.96),
    smoothstep(0.56, 0.98, d2)
  );
  vec3 c3 = mix(
    mix(vec3(0.01, 0.18, 0.09), vec3(0.10, 0.98, 0.52), smoothstep(0.0, 0.56, d3)),
    vec3(0.78, 1.32, 0.98),
    smoothstep(0.58, 0.98, d3)
  );

  float w0 = pow(d0, 1.32);
  float w1 = pow(d1, 1.32);
  float w2 = pow(d2, 1.32);
  float w3 = pow(d3, 1.32);
  float wSum = w0 + w1 + w2 + w3 + 0.0001;

  vec3 domColor = (c0 * w0 + c1 * w1 + c2 * w2 + c3 * w3) / wSum;
  float totalRaw = d0 + d1 + d2 + d3;
  float totalAmp = 1.0 - exp(-totalRaw * 1.15);

  float maxD = max(max(d0, d1), max(d2, d3));
  float overlap = max(totalRaw - maxD, 0.0);
  vec3 junctionSpark = vec3(0.96, 0.98, 1.05) * pow(clamp(overlap * 0.65, 0.0, 1.0), 1.8) * 0.55;

  return domColor * totalAmp * 1.25 + junctionSpark;
}


vec3 acesFilm(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

void main() {
  vec2 uv = vUv;
  vec2 simSize = uSim.xy;
  vec2 texel = 1.0 / simSize;
  float time = uSim.z;

  vec4 tr = texture(uTrail, uv);
  vec4 ev = texture(uEnv, uv);
  vec3 bloom = texture(uBloom, uv).rgb;

  vec2 centered = (uv - 0.5) * vec2(simSize.x / max(simSize.y, 1.0), 1.0);
  float r2 = dot(centered, centered);
  vec3 bgBase = mix(vec3(0.015, 0.024, 0.044), vec3(0.005, 0.008, 0.016), clamp(r2 * 1.15, 0.0, 1.0));
  float agarWave = 0.5 + 0.5 * sin(uv.x * 18.0 + sin(uv.y * 12.0 + time * 0.08));
  vec3 color = bgBase * (0.94 + 0.12 * agarWave);

  float food = clamp(ev.r, 0.0, 2.5);
  if (food > 0.01) {
    float shimmer = 0.88 + 0.12 * sin(uv.x * 90.0 + time * 2.2) * cos(uv.y * 85.0 - time * 1.9);
    float foodGlow = pow(smoothstep(0.02, 1.6, food), 1.15);
    vec3 foodCol = mix(vec3(0.07, 0.14, 0.22), vec3(0.42, 0.56, 0.68), foodGlow) * shimmer;
    color += foodCol * foodGlow * 0.42;
  }

  vec3 slimeCol = evaluateSpeciesRadiance(tr);
  float heightC = dot(tr, vec4(1.0));

  float hR = log2(1.0 + dot(texture(uTrail, uv + vec2(texel.x * 1.5, 0.0)), vec4(1.0)) * 2.5);
  float hL = log2(1.0 + dot(texture(uTrail, uv - vec2(texel.x * 1.5, 0.0)), vec4(1.0)) * 2.5);
  float hD = log2(1.0 + dot(texture(uTrail, uv + vec2(0.0, texel.y * 1.5)), vec4(1.0)) * 2.5);
  float hU = log2(1.0 + dot(texture(uTrail, uv - vec2(0.0, texel.y * 1.5)), vec4(1.0)) * 2.5);

  vec2 grad = vec2(hL - hR, hU - hD);
  vec3 N = normalize(vec3(grad * 2.6, 1.0));
  vec3 halfVec = normalize(normalize(vec3(-0.45, 0.55, 0.70)) + vec3(0.0, 0.0, 1.0));
  float spec = pow(max(dot(N, halfVec), 0.0), 26.0);
  float rim = pow(clamp(length(grad) * 1.35, 0.0, 1.0), 1.6);

  float filmPresence = smoothstep(0.03, 0.45, heightC);
  vec3 wetSheen = (slimeCol * 0.45 + vec3(0.45, 0.52, 0.62)) * (spec * 0.48 + rim * 0.14) * filmPresence;

  float flux = clamp(ev.a, 0.0, 3.0);
  float fluxSpark = pow(clamp(flux * 0.52, 0.0, 1.0), 1.35) * 0.85;
  vec3 fluxCol = (slimeCol * 0.82 + vec3(0.22, 0.24, 0.28)) * fluxSpark * 0.58;

  color += slimeCol + wetSheen + fluxCol;

  float scar = clamp(ev.g, 0.0, 1.5);
  if (scar > 0.01) {
    float trench = smoothstep(0.15, 0.85, scar);
    color *= (1.0 - trench * 0.88);
    float scarEdge = smoothstep(0.02, 0.28, scar) * (1.0 - smoothstep(0.32, 0.85, scar));
    color += vec3(0.42, 0.08, 0.18) * scarEdge * 0.75;
  }

  float exc = clamp(ev.b, 0.0, 2.5);
  color += vec3(0.45, 0.72, 1.0) * pow(exc * 0.45, 1.4) * 0.35;
  color += bloom * 0.56;

  bool showHalo = (uBrush2.w > 0.5) || (uBrush2.z > 0.5);
  if (showHalo) {
    vec2 pixelPos = uv * simSize;
    float dCur = length(pixelPos - uBrush0.zw);
    float rad = uBrush1.x;
    int toolId = int(uBrush1.z + 0.5);
    float ringW = uBrush2.z > 0.5 ? 2.2 : 1.4;
    float ring = exp(-pow((dCur - rad * 0.72) / ringW, 2.0));
    vec3 haloCol = vec3(1.0, 0.85, 0.55);
    if (toolId == 2) haloCol = vec3(1.0, 0.32, 0.44);
    else if (toolId == 3) haloCol = vec3(0.35, 1.0, 0.65);
    else if (toolId == 4) haloCol = vec3(0.25, 0.85, 1.0);
    else if (toolId == 5) haloCol = vec3(0.82, 0.52, 1.0);
    float haloAlpha = uBrush2.z > 0.5 ? 0.42 : 0.18;
    float filmScale = uSim.w > 0.5 ? 0.38 : 1.0;
    color += haloCol * ring * haloAlpha * filmScale;
  }

  color *= 1.12;
  color = acesFilm(color);
  color = pow(max(color, vec3(0.0)), vec3(1.0 / 2.15));
  float dither = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  fragColor = vec4(clamp(color + dither, 0.0, 1.0), 1.0);
}
`;var C={feed:1,cut:2,seed:3,swirl:4,pulse:5};class H{backend="webgl2";maxAgents;activeAgents;simWidth;simHeight;isSoftwareRenderer;canvas;gl;preset=U.equilibrium;ping=0;agentPing=0;frameIndex=0;seedCursor=0;reseedCounter=1337;agentProg;initProg;diffuseProg;bloomExtractProg;bloomBlurProg;renderProg;agentBuffers;agentVaos;tf;emptyVao;trailTex=null;envTex=null;depositTex;bloomTex=null;depositFbo;fieldFbos=null;bloomFbos=null;kinData=new Float32Array(16);behData=new Float32Array(16);affData=new Float32Array(16);ecoData=new Float32Array(16);constructor(r,t,s,i,e,a,n){this.canvas=r,this.gl=t,this.simWidth=s,this.simHeight=i,this.maxAgents=e,this.activeAgents=a,this.isSoftwareRenderer=n,this.agentProg=_(t,Z,ee,["vPosAngSp","vMeta"]),this.initProg=_(t,L,te),this.diffuseProg=_(t,L,ie),this.bloomExtractProg=_(t,L,re),this.bloomBlurProg=_(t,L,se),this.renderProg=_(t,L,ae),this.emptyVao=t.createVertexArray(),this.tf=t.createTransformFeedback();let u=t.createBuffer(),o=t.createBuffer(),l=this.maxAgents*32;t.bindBuffer(t.ARRAY_BUFFER,u),t.bufferData(t.ARRAY_BUFFER,l,t.DYNAMIC_COPY),t.bindBuffer(t.ARRAY_BUFFER,o),t.bufferData(t.ARRAY_BUFFER,l,t.DYNAMIC_COPY),t.bindBuffer(t.ARRAY_BUFFER,null),this.agentBuffers=[u,o];let c=(d)=>{let f=t.createVertexArray();return t.bindVertexArray(f),t.bindBuffer(t.ARRAY_BUFFER,d),t.enableVertexAttribArray(0),t.vertexAttribPointer(0,4,t.FLOAT,!1,32,0),t.enableVertexAttribArray(1),t.vertexAttribPointer(1,4,t.FLOAT,!1,32,16),t.bindVertexArray(null),t.bindBuffer(t.ARRAY_BUFFER,null),f};this.agentVaos=[c(u),c(o)],this.allocateFieldResources(),this.updateSpeciesArrays(),this.reseed(this.reseedCounter)}static create(r,t,s,i){let e=r.getContext("webgl2",{alpha:!1,antialias:!1,depth:!1,stencil:!1,powerPreference:"high-performance",preserveDrawingBuffer:!1});if(!e)return null;let a=e.getExtension("EXT_color_buffer_float"),n=e.getExtension("EXT_color_buffer_half_float");if(!a&&!n)return console.warn("WebGL2 missing float/half-float render targets"),null;e.getExtension("OES_texture_float_linear"),e.getExtension("OES_texture_half_float_linear");let u=e.getExtension("WEBGL_debug_renderer_info"),o=(u?e.getParameter(u.UNMASKED_RENDERER_WEBGL):e.getParameter(e.RENDERER)).toString().toLowerCase(),l=o.includes("swiftshader")||o.includes("llvmpipe"),[c,d]=oe(t,s),f=1400000,h=Math.max(24000,Math.min(f,i??(l?160000:1100000)));return new H(r,e,c,d,f,h,l)}allocateFieldResources(){let r=this.gl,t=(c)=>c&&r.deleteTexture(c),s=(c)=>c&&r.deleteFramebuffer(c);if(this.trailTex)t(this.trailTex[0]),t(this.trailTex[1]);if(this.envTex)t(this.envTex[0]),t(this.envTex[1]);if(this.bloomTex)t(this.bloomTex[0]),t(this.bloomTex[1]);if(t(this.depositTex),s(this.depositFbo),this.fieldFbos)s(this.fieldFbos[0]),s(this.fieldFbos[1]);if(this.bloomFbos)s(this.bloomFbos[0]),s(this.bloomFbos[1]);let i=this.simWidth,e=this.simHeight,a=Math.max(64,Math.floor(i/2)),n=Math.max(64,Math.floor(e/2)),u=(c,d)=>{let f=r.createTexture();return r.bindTexture(r.TEXTURE_2D,f),r.texImage2D(r.TEXTURE_2D,0,r.RGBA16F,c,d,0,r.RGBA,r.HALF_FLOAT,null),r.texParameteri(r.TEXTURE_2D,r.TEXTURE_MIN_FILTER,r.LINEAR),r.texParameteri(r.TEXTURE_2D,r.TEXTURE_MAG_FILTER,r.LINEAR),r.texParameteri(r.TEXTURE_2D,r.TEXTURE_WRAP_S,r.CLAMP_TO_EDGE),r.texParameteri(r.TEXTURE_2D,r.TEXTURE_WRAP_T,r.CLAMP_TO_EDGE),f};this.trailTex=[u(i,e),u(i,e)],this.envTex=[u(i,e),u(i,e)],this.depositTex=u(i,e),this.bloomTex=[u(a,n),u(a,n)],this.depositFbo=r.createFramebuffer(),r.bindFramebuffer(r.FRAMEBUFFER,this.depositFbo),r.framebufferTexture2D(r.FRAMEBUFFER,r.COLOR_ATTACHMENT0,r.TEXTURE_2D,this.depositTex,0);let o=(c,d)=>{let f=r.createFramebuffer();return r.bindFramebuffer(r.FRAMEBUFFER,f),r.framebufferTexture2D(r.FRAMEBUFFER,r.COLOR_ATTACHMENT0,r.TEXTURE_2D,c,0),r.framebufferTexture2D(r.FRAMEBUFFER,r.COLOR_ATTACHMENT1,r.TEXTURE_2D,d,0),r.drawBuffers([r.COLOR_ATTACHMENT0,r.COLOR_ATTACHMENT1]),f};this.fieldFbos=[o(this.trailTex[0],this.envTex[0]),o(this.trailTex[1],this.envTex[1])];let l=(c)=>{let d=r.createFramebuffer();return r.bindFramebuffer(r.FRAMEBUFFER,d),r.framebufferTexture2D(r.FRAMEBUFFER,r.COLOR_ATTACHMENT0,r.TEXTURE_2D,c,0),d};this.bloomFbos=[l(this.bloomTex[0]),l(this.bloomTex[1])],r.bindFramebuffer(r.FRAMEBUFFER,null)}updateSpeciesArrays(){let r=Math.PI/180;for(let t=0;t<4;t++){let s=this.preset.species[t],i=t*4;this.kinData[i+0]=s.sensorDist,this.kinData[i+1]=s.sensorAngleDeg*r,this.kinData[i+2]=s.turnAngleDeg*r,this.kinData[i+3]=s.moveSpeed,this.behData[i+0]=s.depositAmt,this.behData[i+1]=s.chiralBias,this.behData[i+2]=s.pulseFreq,this.behData[i+3]=s.pulseDepth,this.affData[i+0]=s.affinity[0],this.affData[i+1]=s.affinity[1],this.affData[i+2]=s.affinity[2],this.affData[i+3]=s.affinity[3],this.ecoData[i+0]=s.foodWeight,this.ecoData[i+1]=s.crowdThreshold,this.ecoData[i+2]=s.wanderJitter,this.ecoData[i+3]=s.arterialBoost}}resize(r,t,s){let i=Math.max(1,Math.floor(r*Math.min(s,2))),e=Math.max(1,Math.floor(t*Math.min(s,2)));this.canvas.width=i,this.canvas.height=e;let[a,n]=oe(r,t);if(a!==this.simWidth||n!==this.simHeight)this.simWidth=a,this.simHeight=n,this.allocateFieldResources(),this.reseed(this.reseedCounter),this.prewarm(this.isSoftwareRenderer?8:30,180)}setPreset(r){this.preset=r,this.updateSpeciesArrays()}setActiveAgents(r){this.activeAgents=Math.max(24000,Math.min(this.maxAgents,Math.floor(r/4)*4))}getAliveSpeciesCount(){return this.activeAgents>=4?4:this.activeAgents}reseed(r){let t=this.gl;this.reseedCounter=r??this.reseedCounter+7919;let s=z(this.maxAgents,this.simWidth,this.simHeight,this.reseedCounter),i=new Float32Array(s),e=new Uint32Array(s);for(let a=0;a<this.maxAgents;a++){let n=a*8;i[n+1]=this.simHeight-i[n+1],i[n+2]=-i[n+2],i[n+3]=e[n+3]}t.bindBuffer(t.ARRAY_BUFFER,this.agentBuffers[0]),t.bufferSubData(t.ARRAY_BUFFER,0,i),t.bindBuffer(t.ARRAY_BUFFER,this.agentBuffers[1]),t.bufferSubData(t.ARRAY_BUFFER,0,i),t.bindBuffer(t.ARRAY_BUFFER,null),t.disable(t.BLEND),t.viewport(0,0,this.simWidth,this.simHeight),t.useProgram(this.initProg),t.uniform4f(t.getUniformLocation(this.initProg,"uSim"),this.simWidth,this.simHeight,this.reseedCounter,0),t.bindVertexArray(this.emptyVao);for(let a=0;a<2;a++)t.bindFramebuffer(t.FRAMEBUFFER,this.fieldFbos[a]),t.drawArrays(t.TRIANGLES,0,3);t.bindFramebuffer(t.FRAMEBUFFER,null),t.bindVertexArray(null),this.ping=0,this.agentPing=0,this.frameIndex=0}prewarm(r,t){let s={active:!1,tool:"feed",seedSpecies:4,prevX:0.5,prevY:0.5,currX:0.5,currY:0.5,velX:0,velY:0,radius:90,strength:1,cursorVisible:!1},i=performance.now(),e=this.isSoftwareRenderer?Math.min(r,10):r;for(let a=0;a<e;a++)if(this.step(0.016666666666666666,a*0.016666666666666666,s,!1),performance.now()-i>t)break}step(r,t,s,i){let e=this.gl;if(this.frameIndex++,s.active&&s.tool==="seed"){let B=Math.max(Math.floor(this.activeAgents/95),4096);this.seedCursor=(this.seedCursor+B)%this.activeAgents}let a=this.simWidth,n=this.simHeight,u=s.radius*(n/1080),o=s.prevX*a,l=(1-s.prevY)*n,c=s.currX*a,d=(1-s.currY)*n,f=s.velX*(n/1080),v=-s.velY*(n/1080),h=0.7233796296296297,T=this.activeAgents/Math.max(a*n,1),b=Math.min(4,Math.max(0.55,Math.pow(h/Math.max(T,0.01),0.58)));e.bindFramebuffer(e.FRAMEBUFFER,this.depositFbo),e.viewport(0,0,a,n),e.clearColor(0,0,0,0),e.clear(e.COLOR_BUFFER_BIT),e.enable(e.BLEND),e.blendFunc(e.ONE,e.ONE),e.useProgram(this.agentProg),e.activeTexture(e.TEXTURE0),e.bindTexture(e.TEXTURE_2D,this.trailTex[this.ping]),e.uniform1i(e.getUniformLocation(this.agentProg,"uTrail"),0),e.activeTexture(e.TEXTURE1),e.bindTexture(e.TEXTURE_2D,this.envTex[this.ping]),e.uniform1i(e.getUniformLocation(this.agentProg,"uEnv"),1),e.uniform4f(e.getUniformLocation(this.agentProg,"uSim"),a,n,t,r),e.uniform4f(e.getUniformLocation(this.agentProg,"uCounts"),this.activeAgents,this.frameIndex,this.seedCursor,b),e.uniform4f(e.getUniformLocation(this.agentProg,"uBrush0"),o,l,c,d),e.uniform4f(e.getUniformLocation(this.agentProg,"uBrush1"),u,s.strength,C[s.tool],s.seedSpecies),e.uniform4f(e.getUniformLocation(this.agentProg,"uBrush2"),f,v,s.active?1:0,this.preset.envParams.pulseAmp),e.uniform4fv(e.getUniformLocation(this.agentProg,"uKin"),this.kinData),e.uniform4fv(e.getUniformLocation(this.agentProg,"uBeh"),this.behData),e.uniform4fv(e.getUniformLocation(this.agentProg,"uAff"),this.affData),e.uniform4fv(e.getUniformLocation(this.agentProg,"uEco"),this.ecoData);let S=this.agentPing,g=1-S;e.bindVertexArray(this.agentVaos[S]),e.bindTransformFeedback(e.TRANSFORM_FEEDBACK,this.tf),e.bindBufferBase(e.TRANSFORM_FEEDBACK_BUFFER,0,this.agentBuffers[g]),e.beginTransformFeedback(e.POINTS),e.drawArrays(e.POINTS,0,this.activeAgents),e.endTransformFeedback(),e.bindBufferBase(e.TRANSFORM_FEEDBACK_BUFFER,0,null),e.bindTransformFeedback(e.TRANSFORM_FEEDBACK,null),e.bindVertexArray(null),e.disable(e.BLEND),this.agentPing=g;let x=1-this.ping;e.bindFramebuffer(e.FRAMEBUFFER,this.fieldFbos[x]),e.viewport(0,0,a,n),e.useProgram(this.diffuseProg),e.activeTexture(e.TEXTURE0),e.bindTexture(e.TEXTURE_2D,this.trailTex[this.ping]),e.uniform1i(e.getUniformLocation(this.diffuseProg,"uTrail"),0),e.activeTexture(e.TEXTURE1),e.bindTexture(e.TEXTURE_2D,this.envTex[this.ping]),e.uniform1i(e.getUniformLocation(this.diffuseProg,"uEnv"),1),e.activeTexture(e.TEXTURE2),e.bindTexture(e.TEXTURE_2D,this.depositTex),e.uniform1i(e.getUniformLocation(this.diffuseProg,"uDeposit"),2);let m=this.preset.species,y=this.preset.envParams;e.uniform4f(e.getUniformLocation(this.diffuseProg,"uSim"),a,n,t,r),e.uniform4f(e.getUniformLocation(this.diffuseProg,"uDecay"),m[0].decay,m[1].decay,m[2].decay,m[3].decay),e.uniform4f(e.getUniformLocation(this.diffuseProg,"uDiffuse"),m[0].diffuse,m[1].diffuse,m[2].diffuse,m[3].diffuse),e.uniform4f(e.getUniformLocation(this.diffuseProg,"uEnvParams"),y.foodDecay,y.cutHealRate,y.nutrientRegen,y.pulseAmp),e.uniform4f(e.getUniformLocation(this.diffuseProg,"uBrush0"),o,l,c,d),e.uniform4f(e.getUniformLocation(this.diffuseProg,"uBrush1"),u,s.strength,C[s.tool],s.seedSpecies),e.uniform4f(e.getUniformLocation(this.diffuseProg,"uBrush2"),f,v,s.active?1:0,0),e.bindVertexArray(this.emptyVao),e.drawArrays(e.TRIANGLES,0,3),e.bindVertexArray(null),e.bindFramebuffer(e.FRAMEBUFFER,null),this.ping=x}render(r,t,s){let i=this.gl,e=this.simWidth,a=this.simHeight,n=Math.max(64,Math.floor(e/2)),u=Math.max(64,Math.floor(a/2));i.disable(i.BLEND),i.bindVertexArray(this.emptyVao),i.bindFramebuffer(i.FRAMEBUFFER,this.bloomFbos[0]),i.viewport(0,0,n,u),i.useProgram(this.bloomExtractProg),i.activeTexture(i.TEXTURE0),i.bindTexture(i.TEXTURE_2D,this.trailTex[this.ping]),i.uniform1i(i.getUniformLocation(this.bloomExtractProg,"uTrail"),0),i.activeTexture(i.TEXTURE1),i.bindTexture(i.TEXTURE_2D,this.envTex[this.ping]),i.uniform1i(i.getUniformLocation(this.bloomExtractProg,"uEnv"),1),i.uniform2f(i.getUniformLocation(this.bloomExtractProg,"uTexel"),1/e,1/a),i.drawArrays(i.TRIANGLES,0,3),i.useProgram(this.bloomBlurProg),i.uniform1i(i.getUniformLocation(this.bloomBlurProg,"uSrc"),0);let o=i.getUniformLocation(this.bloomBlurProg,"uStep"),l=[[0,1,1.35/n,0],[1,0,0,1.35/u],[0,1,3.1/n,0],[1,0,0,3.1/u]];for(let[d,f,v,h]of l)i.bindFramebuffer(i.FRAMEBUFFER,this.bloomFbos[f]),i.activeTexture(i.TEXTURE0),i.bindTexture(i.TEXTURE_2D,this.bloomTex[d]),i.uniform2f(o,v,h),i.drawArrays(i.TRIANGLES,0,3);i.bindFramebuffer(i.FRAMEBUFFER,null),i.viewport(0,0,this.canvas.width,this.canvas.height),i.useProgram(this.renderProg),i.activeTexture(i.TEXTURE0),i.bindTexture(i.TEXTURE_2D,this.trailTex[this.ping]),i.uniform1i(i.getUniformLocation(this.renderProg,"uTrail"),0),i.activeTexture(i.TEXTURE1),i.bindTexture(i.TEXTURE_2D,this.envTex[this.ping]),i.uniform1i(i.getUniformLocation(this.renderProg,"uEnv"),1),i.activeTexture(i.TEXTURE2),i.bindTexture(i.TEXTURE_2D,this.bloomTex[0]),i.uniform1i(i.getUniformLocation(this.renderProg,"uBloom"),2);let c=t.radius*(a/1080);i.uniform4f(i.getUniformLocation(this.renderProg,"uSim"),e,a,r,s?1:0),i.uniform4f(i.getUniformLocation(this.renderProg,"uBrush0"),t.prevX*e,(1-t.prevY)*a,t.currX*e,(1-t.currY)*a),i.uniform4f(i.getUniformLocation(this.renderProg,"uBrush1"),c,t.strength,C[t.tool],t.seedSpecies),i.uniform4f(i.getUniformLocation(this.renderProg,"uBrush2"),0,0,t.active?1:0,t.cursorVisible?1:0),i.drawArrays(i.TRIANGLES,0,3),i.bindVertexArray(null)}destroy(){let r=this.gl;r.deleteProgram(this.agentProg),r.deleteProgram(this.initProg),r.deleteProgram(this.diffuseProg),r.deleteProgram(this.bloomExtractProg),r.deleteProgram(this.bloomBlurProg),r.deleteProgram(this.renderProg),r.deleteBuffer(this.agentBuffers[0]),r.deleteBuffer(this.agentBuffers[1]),r.deleteTransformFeedback(this.tf)}}function ne(r,t,s){let i=r.createShader(t);if(r.shaderSource(i,s),r.compileShader(i),!r.getShaderParameter(i,r.COMPILE_STATUS)){let e=r.getShaderInfoLog(i);throw r.deleteShader(i),Error(`GLSL compile failed: ${e}`)}return i}function _(r,t,s,i){let e=ne(r,r.VERTEX_SHADER,t),a=ne(r,r.FRAGMENT_SHADER,s),n=r.createProgram();if(r.attachShader(n,e),r.attachShader(n,a),i)r.transformFeedbackVaryings(n,i,r.INTERLEAVED_ATTRIBS);if(r.linkProgram(n),r.deleteShader(e),r.deleteShader(a),!r.getProgramParameter(n,r.LINK_STATUS)){let u=r.getProgramInfoLog(n);throw r.deleteProgram(n),Error(`GLSL link failed: ${u}`)}return n}function oe(r,t){let e=Math.min(window.devicePixelRatio||1,2),a=Math.round(r*e),n=Math.round(t*e);if(a>1920||n>1080){let u=Math.min(1920/a,1080/n);a=Math.round(a*u),n=Math.round(n*u)}return a=Math.max(320,a&-2),n=Math.max(240,n&-2),[a,n]}var le=`

struct SimUniforms {
  // (simW, simH, time, dt)
  u0: vec4<f32>,
  // (activeAgents, frameIndex, seedStart, densityComp)
  u1: vec4<f32>,
  // (prevX, prevY, currX, currY) in sim pixels
  brush0: vec4<f32>,
  // (radius, strength, toolId, seedSpecies)
  brush1: vec4<f32>,
  // (velX, velY, activeFlag, cursorVisibleFlag)
  brush2: vec4<f32>,
  // per-species trail decay
  decay: vec4<f32>,
  // per-species diffusion blend
  diffuse: vec4<f32>,
  // (foodDecay, cutHealRate, nutrientRegen, pulseAmp)
  envParams: vec4<f32>,
  // (exposure, bloomStrength, reliefStrength, fluxStrength)
  renderParams: vec4<f32>,
  // (canvasW, canvasH, dpr, filmFlag)
  viewParams: vec4<f32>,
};

struct SpeciesParam {
  // (sensorDist, sensorAngleRad, turnAngleRad, moveSpeed)
  kinematics: vec4<f32>,
  // (depositAmt, chiralBias, pulseFreq, pulseDepth)
  behavior: vec4<f32>,
  // attraction/repulsion weights to species 0..3
  affinity: vec4<f32>,
  // (foodWeight, crowdThreshold, wanderJitter, arterialBoost)
  ecology: vec4<f32>,
};

struct Agent {
  x: f32,
  y: f32,
  angle: f32,
  species: u32,
  energy: f32,
  phase: f32,
  speedMul: f32,
  state: f32,
};

fn hashU32(n_in: u32) -> u32 {
  var n = n_in;
  n = (n ^ 61u) ^ (n >> 16u);
  n = n + (n << 3u);
  n = n ^ (n >> 4u);
  n = n * 0x27d4eb2du;
  n = n ^ (n >> 15u);
  return n;
}

fn rand01(seed: u32) -> f32 {
  return f32(hashU32(seed)) * (1.0 / 4294967296.0);
}

// Distance and closest point from p to segment a->b
fn distToSegment(p: vec2<f32>, a: vec2<f32>, b: vec2<f32>) -> vec3<f32> {
  let ab = b - a;
  let len2 = dot(ab, ab);
  var t = 0.0;
  if (len2 > 0.0001) {
    t = clamp(dot(p - a, ab) / len2, 0.0, 1.0);
  }
  let closest = a + ab * t;
  return vec3<f32>(length(p - closest), closest.x, closest.y);
}

// Perceptual 4-species bioluminescent color synthesis (non-muddy, jewel-like)
fn evaluateSpeciesRadiance(trail: vec4<f32>) -> vec3<f32> {
  // Soft logarithmic/exponential perceptual compression per species
  let d0 = 1.0 - exp(-max(trail.x, 0.0) * 0.72);
  let d1 = 1.0 - exp(-max(trail.y, 0.0) * 0.85);
  let d2 = 1.0 - exp(-max(trail.z, 0.0) * 0.78);
  let d3 = 1.0 - exp(-max(trail.w, 0.0) * 0.80);

  // Rich 3-stop ramps: deep shadow glow -> vivid signature -> hot incandescent core
  // 0: Aurelia (Molten Amber-Gold)
  let c0 = mix(
    mix(vec3<f32>(0.24, 0.07, 0.01), vec3<f32>(1.05, 0.62, 0.10), smoothstep(0.0, 0.58, d0)),
    vec3<f32>(1.38, 1.18, 0.78),
    smoothstep(0.55, 0.98, d0)
  );
  // 1: Cyanos (Electric Azure-Cyan)
  let c1 = mix(
    mix(vec3<f32>(0.01, 0.14, 0.28), vec3<f32>(0.05, 0.82, 1.08), smoothstep(0.0, 0.56, d1)),
    vec3<f32>(0.78, 1.24, 1.38),
    smoothstep(0.56, 0.98, d1)
  );
  // 2: Carminia (Bioluminescent Crimson-Magenta)
  let c2 = mix(
    mix(vec3<f32>(0.22, 0.01, 0.11), vec3<f32>(1.08, 0.12, 0.44), smoothstep(0.0, 0.58, d2)),
    vec3<f32>(1.36, 0.76, 0.96),
    smoothstep(0.56, 0.98, d2)
  );
  // 3: Viridis (Phosphor Emerald-Jade)
  let c3 = mix(
    mix(vec3<f32>(0.01, 0.18, 0.09), vec3<f32>(0.10, 0.98, 0.52), smoothstep(0.0, 0.56, d3)),
    vec3<f32>(0.78, 1.32, 0.98),
    smoothstep(0.58, 0.98, d3)
  );

  // Competitive dominant-species weighting prevents muddy gray overlap
  let w0 = pow(d0, 1.32);
  let w1 = pow(d1, 1.32);
  let w2 = pow(d2, 1.32);
  let w3 = pow(d3, 1.32);
  let wSum = w0 + w1 + w2 + w3 + 0.0001;

  let domColor = (c0 * w0 + c1 * w1 + c2 * w2 + c3 * w3) / wSum;
  let totalRaw = d0 + d1 + d2 + d3;
  let totalAmp = 1.0 - exp(-totalRaw * 1.15);

  // At lively multi-species intersections, add a crisp pearlescent highlight
  let maxD = max(max(d0, d1), max(d2, d3));
  let overlap = max(totalRaw - maxD, 0.0);
  let junctionSpark = vec3<f32>(0.96, 0.98, 1.05) * pow(clamp(overlap * 0.65, 0.0, 1.0), 1.8) * 0.55;

  return domColor * totalAmp * 1.25 + junctionSpark;
}


@group(0) @binding(0) var<uniform> u: SimUniforms;
@group(0) @binding(1) var trailOut: texture_storage_2d<rgba16float, write>;
@group(0) @binding(2) var envOut: texture_storage_2d<rgba16float, write>;

@compute @workgroup_size(16, 16)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let simW = u32(u.u0.x);
  let simH = u32(u.u0.y);
  if (gid.x >= simW || gid.y >= simH) {
    return;
  }
  let uv = (vec2<f32>(f32(gid.x), f32(gid.y)) + 0.5) / vec2<f32>(u.u0.x, u.u0.y);
  let seedPhase = u.u1.z * 0.013;

  // Organic scattered initial agar nutrient pools so colonies immediately sense gradients
  let aspect = u.u0.x / max(u.u0.y, 1.0);
  let p = vec2<f32>((uv.x - 0.5) * aspect, uv.y - 0.5);
  var food = 0.0;

  let n1 = sin(p.x * 8.5 + seedPhase) * cos(p.y * 9.2 - seedPhase * 0.7);
  let n2 = sin((p.x * 13.0 - p.y * 11.0) + seedPhase * 1.3);
  let spots = smoothstep(0.62, 0.96, n1 * 0.65 + n2 * 0.35);
  food = spots * 0.55;

  // Gentle nutrient pockets near center and golden-ratio points
  let dMid = length(p);
  food += exp(-dMid * dMid * 26.0) * 0.35;
  let dLeft = length(p - vec2<f32>(-0.44, -0.05));
  food += exp(-dLeft * dLeft * 36.0) * 0.30;
  let dRight = length(p - vec2<f32>(0.44, 0.06));
  food += exp(-dRight * dRight * 36.0) * 0.30;

  textureStore(trailOut, vec2<i32>(gid.xy), vec4<f32>(0.0));
  textureStore(envOut, vec2<i32>(gid.xy), vec4<f32>(food, 0.0, 0.0, 0.0));
}
`,ue=`

struct SimUniforms {
  // (simW, simH, time, dt)
  u0: vec4<f32>,
  // (activeAgents, frameIndex, seedStart, densityComp)
  u1: vec4<f32>,
  // (prevX, prevY, currX, currY) in sim pixels
  brush0: vec4<f32>,
  // (radius, strength, toolId, seedSpecies)
  brush1: vec4<f32>,
  // (velX, velY, activeFlag, cursorVisibleFlag)
  brush2: vec4<f32>,
  // per-species trail decay
  decay: vec4<f32>,
  // per-species diffusion blend
  diffuse: vec4<f32>,
  // (foodDecay, cutHealRate, nutrientRegen, pulseAmp)
  envParams: vec4<f32>,
  // (exposure, bloomStrength, reliefStrength, fluxStrength)
  renderParams: vec4<f32>,
  // (canvasW, canvasH, dpr, filmFlag)
  viewParams: vec4<f32>,
};

struct SpeciesParam {
  // (sensorDist, sensorAngleRad, turnAngleRad, moveSpeed)
  kinematics: vec4<f32>,
  // (depositAmt, chiralBias, pulseFreq, pulseDepth)
  behavior: vec4<f32>,
  // attraction/repulsion weights to species 0..3
  affinity: vec4<f32>,
  // (foodWeight, crowdThreshold, wanderJitter, arterialBoost)
  ecology: vec4<f32>,
};

struct Agent {
  x: f32,
  y: f32,
  angle: f32,
  species: u32,
  energy: f32,
  phase: f32,
  speedMul: f32,
  state: f32,
};

fn hashU32(n_in: u32) -> u32 {
  var n = n_in;
  n = (n ^ 61u) ^ (n >> 16u);
  n = n + (n << 3u);
  n = n ^ (n >> 4u);
  n = n * 0x27d4eb2du;
  n = n ^ (n >> 15u);
  return n;
}

fn rand01(seed: u32) -> f32 {
  return f32(hashU32(seed)) * (1.0 / 4294967296.0);
}

// Distance and closest point from p to segment a->b
fn distToSegment(p: vec2<f32>, a: vec2<f32>, b: vec2<f32>) -> vec3<f32> {
  let ab = b - a;
  let len2 = dot(ab, ab);
  var t = 0.0;
  if (len2 > 0.0001) {
    t = clamp(dot(p - a, ab) / len2, 0.0, 1.0);
  }
  let closest = a + ab * t;
  return vec3<f32>(length(p - closest), closest.x, closest.y);
}

// Perceptual 4-species bioluminescent color synthesis (non-muddy, jewel-like)
fn evaluateSpeciesRadiance(trail: vec4<f32>) -> vec3<f32> {
  // Soft logarithmic/exponential perceptual compression per species
  let d0 = 1.0 - exp(-max(trail.x, 0.0) * 0.72);
  let d1 = 1.0 - exp(-max(trail.y, 0.0) * 0.85);
  let d2 = 1.0 - exp(-max(trail.z, 0.0) * 0.78);
  let d3 = 1.0 - exp(-max(trail.w, 0.0) * 0.80);

  // Rich 3-stop ramps: deep shadow glow -> vivid signature -> hot incandescent core
  // 0: Aurelia (Molten Amber-Gold)
  let c0 = mix(
    mix(vec3<f32>(0.24, 0.07, 0.01), vec3<f32>(1.05, 0.62, 0.10), smoothstep(0.0, 0.58, d0)),
    vec3<f32>(1.38, 1.18, 0.78),
    smoothstep(0.55, 0.98, d0)
  );
  // 1: Cyanos (Electric Azure-Cyan)
  let c1 = mix(
    mix(vec3<f32>(0.01, 0.14, 0.28), vec3<f32>(0.05, 0.82, 1.08), smoothstep(0.0, 0.56, d1)),
    vec3<f32>(0.78, 1.24, 1.38),
    smoothstep(0.56, 0.98, d1)
  );
  // 2: Carminia (Bioluminescent Crimson-Magenta)
  let c2 = mix(
    mix(vec3<f32>(0.22, 0.01, 0.11), vec3<f32>(1.08, 0.12, 0.44), smoothstep(0.0, 0.58, d2)),
    vec3<f32>(1.36, 0.76, 0.96),
    smoothstep(0.56, 0.98, d2)
  );
  // 3: Viridis (Phosphor Emerald-Jade)
  let c3 = mix(
    mix(vec3<f32>(0.01, 0.18, 0.09), vec3<f32>(0.10, 0.98, 0.52), smoothstep(0.0, 0.56, d3)),
    vec3<f32>(0.78, 1.32, 0.98),
    smoothstep(0.58, 0.98, d3)
  );

  // Competitive dominant-species weighting prevents muddy gray overlap
  let w0 = pow(d0, 1.32);
  let w1 = pow(d1, 1.32);
  let w2 = pow(d2, 1.32);
  let w3 = pow(d3, 1.32);
  let wSum = w0 + w1 + w2 + w3 + 0.0001;

  let domColor = (c0 * w0 + c1 * w1 + c2 * w2 + c3 * w3) / wSum;
  let totalRaw = d0 + d1 + d2 + d3;
  let totalAmp = 1.0 - exp(-totalRaw * 1.15);

  // At lively multi-species intersections, add a crisp pearlescent highlight
  let maxD = max(max(d0, d1), max(d2, d3));
  let overlap = max(totalRaw - maxD, 0.0);
  let junctionSpark = vec3<f32>(0.96, 0.98, 1.05) * pow(clamp(overlap * 0.65, 0.0, 1.0), 1.8) * 0.55;

  return domColor * totalAmp * 1.25 + junctionSpark;
}


@group(0) @binding(0) var<uniform> u: SimUniforms;
@group(0) @binding(1) var<uniform> speciesParams: array<SpeciesParam, 4>;
@group(0) @binding(2) var<storage, read_write> agents: array<Agent>;
@group(0) @binding(3) var trailTex: texture_2d<f32>;
@group(0) @binding(4) var envTex: texture_2d<f32>;
@group(0) @binding(5) var linearSampler: sampler;
@group(0) @binding(6) var<storage, read_write> depositBuf: array<atomic<u32>>;

fn senseValue(
  pos: vec2<f32>,
  invSize: vec2<f32>,
  sp: u32,
  p: SpeciesParam
) -> f32 {
  let uv = clamp(pos * invSize, vec2<f32>(0.001), vec2<f32>(0.999));
  let tr = textureSampleLevel(trailTex, linearSampler, uv, 0.0);
  let ev = textureSampleLevel(envTex, linearSampler, uv, 0.0);

  var v = dot(tr, p.affinity);

  // Overcrowding dispersal: keeps veins hollow, branching & alive forever
  let selfD = tr[sp];
  if (selfD > p.ecology.y) {
    v -= (selfD - p.ecology.y) * 1.65;
  }

  // Strong nutrient chemotaxis + strict avoidance of cut scars + subtle wake attraction
  v += ev.r * p.ecology.x;
  v -= ev.g * 10.0;
  v += ev.b * 0.65;

  // Soft edge boundary steering so tendrils curve gracefully along full viewport
  let edgeMargin = 20.0;
  if (pos.x < edgeMargin) { v -= (edgeMargin - pos.x) * 0.14; }
  if (pos.x > u.u0.x - edgeMargin) { v -= (pos.x - (u.u0.x - edgeMargin)) * 0.14; }
  if (pos.y < edgeMargin) { v -= (edgeMargin - pos.y) * 0.14; }
  if (pos.y > u.u0.y - edgeMargin) { v -= (pos.y - (u.u0.y - edgeMargin)) * 0.14; }

  return v;
}

@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx = gid.x;
  let activeAgents = u32(u.u1.x);
  if (idx >= activeAgents) {
    return;
  }

  let simW = u.u0.x;
  let simH = u.u0.y;
  let invSize = vec2<f32>(1.0 / simW, 1.0 / simH);
  let time = u.u0.z;
  let dtScale = clamp(u.u0.w * 60.0, 0.45, 1.8);
  let frameIdx = u32(u.u1.y);
  let densityComp = u.u1.w;

  var a = agents[idx];
  let sp = a.species & 3u;
  let p = speciesParams[sp];

  let rngBase = idx * 747796405u + frameIdx * 2891336453u + 1234567u;
  let r1 = rand01(rngBase);
  let r2 = rand01(rngBase + 1013904223u);
  let r3 = rand01(rngBase + 1664525u);

  let toolId = u32(u.brush1.z + 0.5);
  let brushActive = u.brush2.z > 0.5;

  // --- Tool 3: SEED COLONY (recruit a rotating slice of matching agents directly into brush) ---
  if (brushActive && toolId == 3u) {
    let seedSpec = u32(u.brush1.w + 0.5);
    let matchesSpecies = (seedSpec == 4u) || (seedSpec == sp);
    if (matchesSpecies) {
      let seedStart = u32(u.u1.z);
      let batchSize = max(activeAgents / 95u, 4096u);
      let rel = (idx + activeAgents - (seedStart % activeAgents)) % activeAgents;
      if (rel < batchSize) {
        let segP = mix(u.brush0.xy, u.brush0.zw, r1);
        let rad = u.brush1.x * (0.14 + 0.68 * sqrt(r2));
        let ang = r3 * 6.2831853;
        a.x = clamp(segP.x + cos(ang) * rad, 8.0, simW - 8.0);
        a.y = clamp(segP.y + sin(ang) * rad, 8.0, simH - 8.0);
        // Outward/tangential inoculation angle matching species personality
        if (sp == 3u) {
          a.angle = ang + 1.48;
        } else if (sp == 2u) {
          a.angle = ang + 1.57 + (r1 - 0.5) * 0.8;
        } else {
          a.angle = ang + (r1 - 0.5) * 0.7;
        }
        a.energy = 2.15;
        a.state = 1.0;
      }
    }
  }

  // --- Direct physical forces from active brush (Cut, Swirl, Pulse, Feed) ---
  if (brushActive && toolId != 3u) {
    let pos = vec2<f32>(a.x, a.y);
    let seg = distToSegment(pos, u.brush0.xy, u.brush0.zw);
    let dist = seg.x;
    let bRad = u.brush1.x;
    if (dist < bRad * 1.45) {
      let fall = pow(clamp(1.0 - dist / (bRad * 1.45), 0.0, 1.0), 1.4);
      let away = pos - seg.yz;
      let awayDir = away / max(length(away), 0.001);

      if (toolId == 2u) {
        // CUT: sever & violently push agents perpendicular to scalpel stroke
        let push = fall * 11.0 * u.brush1.y;
        a.x += awayDir.x * push;
        a.y += awayDir.y * push;
        if (fall > 0.15) {
          a.angle = atan2(awayDir.y, awayDir.x) + (r1 - 0.5) * 0.7;
          a.state = 1.0;
        }
      } else if (toolId == 4u) {
        // SWIRL: hydrodynamic advection + tangential curl!
        let tang = vec2<f32>(-awayDir.y, awayDir.x);
        let dragV = u.brush2.xy;
        let flow = dragV * 0.65 + tang * (4.2 + length(dragV) * 0.25);
        a.x += flow.x * fall * 0.65;
        a.y += flow.y * fall * 0.65;
        if (length(flow) > 0.2 && fall > 0.12) {
          let targetAng = atan2(flow.y, flow.x);
          let diff = atan2(sin(targetAng - a.angle), cos(targetAng - a.angle));
          a.angle += diff * clamp(fall * 0.55, 0.0, 0.75);
          a.energy = min(a.energy + 0.18 * fall, 2.2);
          a.state = max(a.state, fall * 0.8);
        }
      } else if (toolId == 5u) {
        // PULSE: dramatic radial shockwave ring outward
        let shock = fall * 14.0 * u.brush1.y;
        a.x += awayDir.x * shock;
        a.y += awayDir.y * shock;
        a.angle = atan2(awayDir.y, awayDir.x) + (r2 - 0.5) * 0.55;
        a.energy = min(a.energy + 0.85 * fall, 2.5);
        a.state = 1.0;
      } else if (toolId == 1u) {
        // FEED: immediate tactile excitement & gentle attraction toward fresh nectar
        if (dist > 6.0 && fall > 0.08) {
          let toFood = -awayDir;
          let targetAng = atan2(toFood.y, toFood.x);
          let diff = atan2(sin(targetAng - a.angle), cos(targetAng - a.angle));
          a.angle += diff * fall * 0.22;
          a.energy = min(a.energy + 0.14 * fall, 2.4);
        }
      }
    }
  }

  // --- Scale sensor distance smoothly with viewport scale ---
  let resScale = simH / 1080.0;
  let sDist = p.kinematics.x * resScale * (0.88 + 0.16 * a.energy);
  let sAng = p.kinematics.y;
  let turnAng = p.kinematics.z * dtScale;

  let curPos = vec2<f32>(a.x, a.y);
  let dirC = vec2<f32>(cos(a.angle), sin(a.angle));
  let dirL = vec2<f32>(cos(a.angle + sAng), sin(a.angle + sAng));
  let dirR = vec2<f32>(cos(a.angle - sAng), sin(a.angle - sAng));

  let sC = senseValue(curPos + dirC * sDist, invSize, sp, p);
  let sL = senseValue(curPos + dirL * sDist, invSize, sp, p);
  let sR = senseValue(curPos + dirR * sDist, invSize, sp, p);

  // --- Chemotactic steering ---
  let randTurn = 0.65 + 0.7 * r1;
  var turnDelta = 0.0;

  if (sC > sL && sC > sR) {
    // Stay on track with delicate biological micro-wander
    turnDelta = (r2 - 0.5) * p.ecology.z * 0.45;
  } else if (sC < sL && sC < sR) {
    // Saddle / repulsion ahead: decisive turn
    let bias = select(-1.0, 1.0, (r3 + p.behavior.y * 2.5) > 0.5);
    turnDelta = bias * turnAng * randTurn;
  } else if (sL > sR) {
    turnDelta = turnAng * randTurn;
  } else if (sR > sL) {
    turnDelta = -turnAng * randTurn;
  } else {
    turnDelta = (r2 - 0.5) * turnAng * 0.6;
  }

  // Asymmetric chirality (gives Viridis its signature rotating spiral vortices!)
  let gradCalm = 1.0 / (1.0 + abs(sL - sR) * 1.4 + max(sC, 0.0) * 0.55);
  a.angle += turnDelta + p.behavior.y * dtScale * (0.55 + 0.85 * gradCalm);

  // Sample local environment & own vein density for metabolic speed & feeding
  let curUv = clamp(curPos * invSize, vec2<f32>(0.001), vec2<f32>(0.999));
  let hereTrail = textureSampleLevel(trailTex, linearSampler, curUv, 0.0);
  let hereEnv = textureSampleLevel(envTex, linearSampler, curUv, 0.0);

  // Nutrient feeding boosts metabolic vigor & glow
  if (hereEnv.r > 0.015) {
    a.energy = min(2.45, a.energy + hereEnv.r * 0.28 * dtScale);
    a.state = min(1.0, a.state + 0.12);
  } else {
    a.energy = mix(a.energy, 1.0, 0.018 * dtScale);
    a.state = max(0.0, a.state - 0.03 * dtScale);
  }

  // Rhythmic peristaltic wave (unmistakable living pulse on Carminia!)
  let spatialWave = (a.x * 0.011 + a.y * 0.0085) / max(resScale, 0.4);
  let waveArg = time * p.behavior.z + a.phase * 0.35 + spatialWave;
  let pulseWave = pow(0.5 + 0.5 * sin(waveArg), 2.4);
  let pulseFactor = (1.0 - p.behavior.w) + p.behavior.w * (0.28 + 1.38 * pulseWave) * u.envParams.w;

  // Arterial highway velocity boost along established self-veins
  let selfHere = hereTrail[sp];
  let arterial = 1.0 + p.ecology.w * min(selfHere, 2.2) * 0.34;

  let stepDist = p.kinematics.w * resScale * a.speedMul * pulseFactor * arterial * (0.76 + 0.32 * a.energy) * dtScale;
  var nx = a.x + cos(a.angle) * stepDist;
  var ny = a.y + sin(a.angle) * stepDist;

  // Check if destination hits a fresh user CUT barrier
  let nextUv = clamp(vec2<f32>(nx, ny) * invSize, vec2<f32>(0.001), vec2<f32>(0.999));
  let nextEnv = textureSampleLevel(envTex, linearSampler, nextUv, 0.0);
  if (nextEnv.g > 0.28) {
    // Recoil smoothly off the cauterized cut edge and pool along it!
    a.angle += 2.35 + (r1 - 0.5) * 1.4;
    nx = a.x;
    ny = a.y;
    a.state = 0.85;
  }

  // Smooth reflection at viewport edges (edge-to-edge living frame)
  let pad = 3.0;
  if (nx < pad) {
    nx = pad + (pad - nx) * 0.5;
    a.angle = 3.14159265 - a.angle + (r1 - 0.5) * 0.4;
  } else if (nx >= simW - pad) {
    nx = (simW - pad) - (nx - (simW - pad)) * 0.5;
    a.angle = 3.14159265 - a.angle + (r1 - 0.5) * 0.4;
  }
  if (ny < pad) {
    ny = pad + (pad - ny) * 0.5;
    a.angle = -a.angle + (r2 - 0.5) * 0.4;
  } else if (ny >= simH - pad) {
    ny = (simH - pad) - (ny - (simH - pad)) * 0.5;
    a.angle = -a.angle + (r2 - 0.5) * 0.4;
  }

  a.x = clamp(nx, 1.0, simW - 2.0);
  a.y = clamp(ny, 1.0, simH - 2.0);
  // Keep angle bounded to avoid precision loss over long sessions
  if (a.angle > 6.2831853) { a.angle -= 6.2831853; }
  if (a.angle < -6.2831853) { a.angle += 6.2831853; }

  agents[idx] = a;

  // --- Atomic fixed-point trail deposit ---
  let px = u32(a.x);
  let py = u32(a.y);
  let dep = p.behavior.x * (0.68 + 0.45 * a.energy + 0.25 * a.state) * (0.72 + 0.40 * pulseWave) * densityComp;
  let fixedDep = u32(clamp(dep * 256.0, 1.0, 4096.0));
  let bufIdx = (py * u32(simW) + px) * 4u + sp;
  atomicAdd(&depositBuf[bufIdx], fixedDep);
}
`,ce=`

struct SimUniforms {
  // (simW, simH, time, dt)
  u0: vec4<f32>,
  // (activeAgents, frameIndex, seedStart, densityComp)
  u1: vec4<f32>,
  // (prevX, prevY, currX, currY) in sim pixels
  brush0: vec4<f32>,
  // (radius, strength, toolId, seedSpecies)
  brush1: vec4<f32>,
  // (velX, velY, activeFlag, cursorVisibleFlag)
  brush2: vec4<f32>,
  // per-species trail decay
  decay: vec4<f32>,
  // per-species diffusion blend
  diffuse: vec4<f32>,
  // (foodDecay, cutHealRate, nutrientRegen, pulseAmp)
  envParams: vec4<f32>,
  // (exposure, bloomStrength, reliefStrength, fluxStrength)
  renderParams: vec4<f32>,
  // (canvasW, canvasH, dpr, filmFlag)
  viewParams: vec4<f32>,
};

struct SpeciesParam {
  // (sensorDist, sensorAngleRad, turnAngleRad, moveSpeed)
  kinematics: vec4<f32>,
  // (depositAmt, chiralBias, pulseFreq, pulseDepth)
  behavior: vec4<f32>,
  // attraction/repulsion weights to species 0..3
  affinity: vec4<f32>,
  // (foodWeight, crowdThreshold, wanderJitter, arterialBoost)
  ecology: vec4<f32>,
};

struct Agent {
  x: f32,
  y: f32,
  angle: f32,
  species: u32,
  energy: f32,
  phase: f32,
  speedMul: f32,
  state: f32,
};

fn hashU32(n_in: u32) -> u32 {
  var n = n_in;
  n = (n ^ 61u) ^ (n >> 16u);
  n = n + (n << 3u);
  n = n ^ (n >> 4u);
  n = n * 0x27d4eb2du;
  n = n ^ (n >> 15u);
  return n;
}

fn rand01(seed: u32) -> f32 {
  return f32(hashU32(seed)) * (1.0 / 4294967296.0);
}

// Distance and closest point from p to segment a->b
fn distToSegment(p: vec2<f32>, a: vec2<f32>, b: vec2<f32>) -> vec3<f32> {
  let ab = b - a;
  let len2 = dot(ab, ab);
  var t = 0.0;
  if (len2 > 0.0001) {
    t = clamp(dot(p - a, ab) / len2, 0.0, 1.0);
  }
  let closest = a + ab * t;
  return vec3<f32>(length(p - closest), closest.x, closest.y);
}

// Perceptual 4-species bioluminescent color synthesis (non-muddy, jewel-like)
fn evaluateSpeciesRadiance(trail: vec4<f32>) -> vec3<f32> {
  // Soft logarithmic/exponential perceptual compression per species
  let d0 = 1.0 - exp(-max(trail.x, 0.0) * 0.72);
  let d1 = 1.0 - exp(-max(trail.y, 0.0) * 0.85);
  let d2 = 1.0 - exp(-max(trail.z, 0.0) * 0.78);
  let d3 = 1.0 - exp(-max(trail.w, 0.0) * 0.80);

  // Rich 3-stop ramps: deep shadow glow -> vivid signature -> hot incandescent core
  // 0: Aurelia (Molten Amber-Gold)
  let c0 = mix(
    mix(vec3<f32>(0.24, 0.07, 0.01), vec3<f32>(1.05, 0.62, 0.10), smoothstep(0.0, 0.58, d0)),
    vec3<f32>(1.38, 1.18, 0.78),
    smoothstep(0.55, 0.98, d0)
  );
  // 1: Cyanos (Electric Azure-Cyan)
  let c1 = mix(
    mix(vec3<f32>(0.01, 0.14, 0.28), vec3<f32>(0.05, 0.82, 1.08), smoothstep(0.0, 0.56, d1)),
    vec3<f32>(0.78, 1.24, 1.38),
    smoothstep(0.56, 0.98, d1)
  );
  // 2: Carminia (Bioluminescent Crimson-Magenta)
  let c2 = mix(
    mix(vec3<f32>(0.22, 0.01, 0.11), vec3<f32>(1.08, 0.12, 0.44), smoothstep(0.0, 0.58, d2)),
    vec3<f32>(1.36, 0.76, 0.96),
    smoothstep(0.56, 0.98, d2)
  );
  // 3: Viridis (Phosphor Emerald-Jade)
  let c3 = mix(
    mix(vec3<f32>(0.01, 0.18, 0.09), vec3<f32>(0.10, 0.98, 0.52), smoothstep(0.0, 0.56, d3)),
    vec3<f32>(0.78, 1.32, 0.98),
    smoothstep(0.58, 0.98, d3)
  );

  // Competitive dominant-species weighting prevents muddy gray overlap
  let w0 = pow(d0, 1.32);
  let w1 = pow(d1, 1.32);
  let w2 = pow(d2, 1.32);
  let w3 = pow(d3, 1.32);
  let wSum = w0 + w1 + w2 + w3 + 0.0001;

  let domColor = (c0 * w0 + c1 * w1 + c2 * w2 + c3 * w3) / wSum;
  let totalRaw = d0 + d1 + d2 + d3;
  let totalAmp = 1.0 - exp(-totalRaw * 1.15);

  // At lively multi-species intersections, add a crisp pearlescent highlight
  let maxD = max(max(d0, d1), max(d2, d3));
  let overlap = max(totalRaw - maxD, 0.0);
  let junctionSpark = vec3<f32>(0.96, 0.98, 1.05) * pow(clamp(overlap * 0.65, 0.0, 1.0), 1.8) * 0.55;

  return domColor * totalAmp * 1.25 + junctionSpark;
}


@group(0) @binding(0) var<uniform> u: SimUniforms;
@group(0) @binding(1) var trailIn: texture_2d<f32>;
@group(0) @binding(2) var envIn: texture_2d<f32>;
@group(0) @binding(3) var trailOut: texture_storage_2d<rgba16float, write>;
@group(0) @binding(4) var envOut: texture_storage_2d<rgba16float, write>;
@group(0) @binding(5) var<storage, read_write> depositBuf: array<atomic<u32>>;
@group(0) @binding(6) var linearSampler: sampler;

@compute @workgroup_size(16, 16)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let simW = u32(u.u0.x);
  let simH = u32(u.u0.y);
  if (gid.x >= simW || gid.y >= simH) {
    return;
  }

  let coord = vec2<i32>(i32(gid.x), i32(gid.y));
  let maxC = vec2<i32>(i32(simW) - 1, i32(simH) - 1);
  let pos = vec2<f32>(f32(gid.x) + 0.5, f32(gid.y) + 0.5);
  let invSize = vec2<f32>(1.0 / u.u0.x, 1.0 / u.u0.y);
  let time = u.u0.z;

  // Consume fresh agent deposits atomically
  let baseIdx = (gid.y * simW + gid.x) * 4u;
  let fresh = vec4<f32>(
    f32(atomicExchange(&depositBuf[baseIdx + 0u], 0u)),
    f32(atomicExchange(&depositBuf[baseIdx + 1u], 0u)),
    f32(atomicExchange(&depositBuf[baseIdx + 2u], 0u)),
    f32(atomicExchange(&depositBuf[baseIdx + 3u], 0u))
  ) * (1.0 / 256.0);

  let toolId = u32(u.brush1.z + 0.5);
  let brushActive = u.brush2.z > 0.5;

  // Swirl fluid advection directly on the slime trail field for tactile ribboning!
  var sampleUv = pos * invSize;
  var brushDist = 99999.0;
  var brushFall = 0.0;
  if (brushActive) {
    let seg = distToSegment(pos, u.brush0.xy, u.brush0.zw);
    brushDist = seg.x;
    let bRad = u.brush1.x;
    if (brushDist < bRad * 1.5) {
      brushFall = pow(clamp(1.0 - brushDist / (bRad * 1.5), 0.0, 1.0), 1.6);
      if (toolId == 4u) {
        let away = pos - seg.yz;
        let awayDir = away / max(length(away), 0.001);
        let tang = vec2<f32>(-awayDir.y, awayDir.x);
        let flow = u.brush2.xy * 0.55 + tang * 4.0;
        sampleUv = clamp((pos - flow * brushFall * 0.55) * invSize, vec2<f32>(0.0005), vec2<f32>(0.9995));
      }
    }
  }

  // Barrier-aware 3x3 Gaussian diffusion
  var origTrail = textureLoad(trailIn, coord, 0);
  if (brushActive && toolId == 4u && brushFall > 0.01) {
    origTrail = textureSampleLevel(trailIn, linearSampler, sampleUv, 0.0);
  }
  let origEnv = textureLoad(envIn, coord, 0);

  var sumTrail = vec4<f32>(0.0);
  var sumWeight = 0.0;
  var sumFood = 0.0;
  var sumExcite = 0.0;
  var sumBarrier = 0.0;

  for (var dy = -1; dy <= 1; dy++) {
    for (var dx = -1; dx <= 1; dx++) {
      let nc = clamp(coord + vec2<i32>(dx, dy), vec2<i32>(0), maxC);
      let k = select(select(1.0, 2.0, dx == 0 || dy == 0), 4.0, dx == 0 && dy == 0);
      let nEnv = textureLoad(envIn, nc, 0);
      let nTrail = textureLoad(trailIn, nc, 0);
      // Trails do not diffuse across a cauterized Cut barrier
      let passability = 1.0 - clamp(nEnv.g * 1.35, 0.0, 0.96);
      let w = k * passability;
      sumTrail += nTrail * w;
      sumWeight += w;
      sumFood += nEnv.r * k;
      sumExcite += nEnv.b * k;
      sumBarrier += nEnv.g * k;
    }
  }

  let blurTrail = sumTrail / max(sumWeight, 0.001);
  let blurFood = sumFood * (1.0 / 16.0);
  let blurExcite = sumExcite * (1.0 / 16.0);
  let blurBarrier = sumBarrier * (1.0 / 16.0);

  var nextTrail = mix(origTrail, blurTrail, u.diffuse) * u.decay + fresh;

  // Soft biological saturation so intersections gleam vibrantly without numeric blowup
  nextTrail = nextTrail / (vec4<f32>(1.0) + nextTrail * 0.055);

  // Environment fields: food (r), cut barrier (g), excitation/ripple (b), live flux (a)
  let totalFresh = fresh.x + fresh.y + fresh.z + fresh.w;
  let totalTrail = nextTrail.x + nextTrail.y + nextTrail.z + nextTrail.w;

  // Nutrient diffusion, consumption by living agents, and gentle agar micro-upwelling in empty dark zones
  var nextFood = mix(origEnv.r, blurFood, 0.22) * u.envParams.x;
  nextFood = max(0.0, nextFood - totalFresh * 0.055);

  // Organic slow-drifting agar upwelling in quiet voids keeps ecosystem endlessly alive
  if (totalTrail < 0.14 && origEnv.g < 0.05) {
    let p = pos * invSize;
    let w1 = sin(p.x * 14.0 + time * 0.17) * cos(p.y * 11.0 - time * 0.13);
    let w2 = sin((p.x * 19.0 - p.y * 16.0) - time * 0.11);
    let upwell = smoothstep(0.68, 0.98, w1 * 0.6 + w2 * 0.4);
    nextFood = min(0.75, nextFood + upwell * u.envParams.z);
  }

  // Cut barrier slowly heals over ~18 seconds
  var nextBarrier = mix(origEnv.g, blurBarrier, 0.08) * u.envParams.y;
  if (nextBarrier < 0.003) { nextBarrier = 0.0; }
  // Strong cut barrier suppresses trail directly inside the trench
  nextTrail *= (1.0 - clamp(nextBarrier * 0.82, 0.0, 0.95));

  // Excitation / glow ripple
  var nextExcite = mix(origEnv.b, blurExcite, 0.38) * 0.935;

  // Instantaneous cytoplasmic streaming flux (fast decay shows live flowing currents inside veins!)
  let nextFlux = mix(origEnv.a * 0.78, min(3.2, totalFresh * 1.65), 0.42);

  // --- Apply brush directly to environment & trail fields ---
  if (brushActive && brushDist < u.brush1.x * 1.4) {
    let bRad = u.brush1.x;
    let innerFall = pow(clamp(1.0 - brushDist / bRad, 0.0, 1.0), 1.5);
    let softNoise = 0.78 + 0.22 * sin(pos.x * 0.19 + time * 3.0) * cos(pos.y * 0.17 - time * 2.5);

    if (toolId == 1u) {
      // FEED: rich glowing agar nectar trail
      nextFood = min(3.2, nextFood + innerFall * softNoise * 0.65 * u.brush1.y);
      nextExcite = min(2.0, nextExcite + innerFall * 0.45);
    } else if (toolId == 2u) {
      // CUT: sharp immediate severance & dark cauterized scar
      let cutRad = max(bRad * 0.38, 10.0);
      let cutMask = smoothstep(cutRad, cutRad * 0.25, brushDist);
      nextBarrier = min(1.5, nextBarrier + cutMask * 1.15 * u.brush1.y);
      nextTrail *= (1.0 - cutMask * 0.96);
      nextFood *= (1.0 - cutMask * 0.7);
      // Luminous severed rim along cut edge
      let rim = smoothstep(cutRad * 1.45, cutRad * 0.9, brushDist) * (1.0 - cutMask);
      nextExcite = min(2.0, nextExcite + rim * 0.65);
    } else if (toolId == 3u) {
      // SEED: vibrant starter bloom in chosen species channel
      let seedSpec = u32(u.brush1.w + 0.5);
      let bloomAmt = innerFall * softNoise * 0.72 * u.brush1.y;
      if (seedSpec == 0u) { nextTrail.x += bloomAmt; }
      else if (seedSpec == 1u) { nextTrail.y += bloomAmt; }
      else if (seedSpec == 2u) { nextTrail.z += bloomAmt; }
      else if (seedSpec == 3u) { nextTrail.w += bloomAmt; }
      else {
        // Mixed swirling bloom: angularly separate the 4 species so they start gorgeous, not muddy!
        let ang = atan2(pos.y - u.brush0.w, pos.x - u.brush0.z) + time * 0.8;
        let q = vec4<f32>(
          max(0.0, cos(ang)),
          max(0.0, cos(ang - 1.5708)),
          max(0.0, cos(ang - 3.1416)),
          max(0.0, cos(ang - 4.7124))
        );
        nextTrail += q * bloomAmt * 1.15;
      }
      nextFood = min(2.0, nextFood + innerFall * 0.22);
      nextExcite = min(2.0, nextExcite + innerFall * 0.55);
    } else if (toolId == 4u) {
      // SWIRL: subtle fluid shimmer along vortex
      nextExcite = min(1.8, nextExcite + innerFall * 0.32);
    } else if (toolId == 5u) {
      // PULSE: luminous shockwave ring + crater
      let ringDist = abs(brushDist - bRad * 0.68);
      let ring = exp(-(ringDist * ringDist) / max(bRad * bRad * 0.035, 16.0));
      nextExcite = min(2.5, nextExcite + ring * 0.95);
      nextTrail *= (1.0 - smoothstep(bRad * 0.55, 0.0, brushDist) * 0.45);
    }
  }

  textureStore(trailOut, coord, nextTrail);
  textureStore(envOut, coord, vec4<f32>(nextFood, nextBarrier, nextExcite, nextFlux));
}
`,de=`

struct SimUniforms {
  // (simW, simH, time, dt)
  u0: vec4<f32>,
  // (activeAgents, frameIndex, seedStart, densityComp)
  u1: vec4<f32>,
  // (prevX, prevY, currX, currY) in sim pixels
  brush0: vec4<f32>,
  // (radius, strength, toolId, seedSpecies)
  brush1: vec4<f32>,
  // (velX, velY, activeFlag, cursorVisibleFlag)
  brush2: vec4<f32>,
  // per-species trail decay
  decay: vec4<f32>,
  // per-species diffusion blend
  diffuse: vec4<f32>,
  // (foodDecay, cutHealRate, nutrientRegen, pulseAmp)
  envParams: vec4<f32>,
  // (exposure, bloomStrength, reliefStrength, fluxStrength)
  renderParams: vec4<f32>,
  // (canvasW, canvasH, dpr, filmFlag)
  viewParams: vec4<f32>,
};

struct SpeciesParam {
  // (sensorDist, sensorAngleRad, turnAngleRad, moveSpeed)
  kinematics: vec4<f32>,
  // (depositAmt, chiralBias, pulseFreq, pulseDepth)
  behavior: vec4<f32>,
  // attraction/repulsion weights to species 0..3
  affinity: vec4<f32>,
  // (foodWeight, crowdThreshold, wanderJitter, arterialBoost)
  ecology: vec4<f32>,
};

struct Agent {
  x: f32,
  y: f32,
  angle: f32,
  species: u32,
  energy: f32,
  phase: f32,
  speedMul: f32,
  state: f32,
};

fn hashU32(n_in: u32) -> u32 {
  var n = n_in;
  n = (n ^ 61u) ^ (n >> 16u);
  n = n + (n << 3u);
  n = n ^ (n >> 4u);
  n = n * 0x27d4eb2du;
  n = n ^ (n >> 15u);
  return n;
}

fn rand01(seed: u32) -> f32 {
  return f32(hashU32(seed)) * (1.0 / 4294967296.0);
}

// Distance and closest point from p to segment a->b
fn distToSegment(p: vec2<f32>, a: vec2<f32>, b: vec2<f32>) -> vec3<f32> {
  let ab = b - a;
  let len2 = dot(ab, ab);
  var t = 0.0;
  if (len2 > 0.0001) {
    t = clamp(dot(p - a, ab) / len2, 0.0, 1.0);
  }
  let closest = a + ab * t;
  return vec3<f32>(length(p - closest), closest.x, closest.y);
}

// Perceptual 4-species bioluminescent color synthesis (non-muddy, jewel-like)
fn evaluateSpeciesRadiance(trail: vec4<f32>) -> vec3<f32> {
  // Soft logarithmic/exponential perceptual compression per species
  let d0 = 1.0 - exp(-max(trail.x, 0.0) * 0.72);
  let d1 = 1.0 - exp(-max(trail.y, 0.0) * 0.85);
  let d2 = 1.0 - exp(-max(trail.z, 0.0) * 0.78);
  let d3 = 1.0 - exp(-max(trail.w, 0.0) * 0.80);

  // Rich 3-stop ramps: deep shadow glow -> vivid signature -> hot incandescent core
  // 0: Aurelia (Molten Amber-Gold)
  let c0 = mix(
    mix(vec3<f32>(0.24, 0.07, 0.01), vec3<f32>(1.05, 0.62, 0.10), smoothstep(0.0, 0.58, d0)),
    vec3<f32>(1.38, 1.18, 0.78),
    smoothstep(0.55, 0.98, d0)
  );
  // 1: Cyanos (Electric Azure-Cyan)
  let c1 = mix(
    mix(vec3<f32>(0.01, 0.14, 0.28), vec3<f32>(0.05, 0.82, 1.08), smoothstep(0.0, 0.56, d1)),
    vec3<f32>(0.78, 1.24, 1.38),
    smoothstep(0.56, 0.98, d1)
  );
  // 2: Carminia (Bioluminescent Crimson-Magenta)
  let c2 = mix(
    mix(vec3<f32>(0.22, 0.01, 0.11), vec3<f32>(1.08, 0.12, 0.44), smoothstep(0.0, 0.58, d2)),
    vec3<f32>(1.36, 0.76, 0.96),
    smoothstep(0.56, 0.98, d2)
  );
  // 3: Viridis (Phosphor Emerald-Jade)
  let c3 = mix(
    mix(vec3<f32>(0.01, 0.18, 0.09), vec3<f32>(0.10, 0.98, 0.52), smoothstep(0.0, 0.56, d3)),
    vec3<f32>(0.78, 1.32, 0.98),
    smoothstep(0.58, 0.98, d3)
  );

  // Competitive dominant-species weighting prevents muddy gray overlap
  let w0 = pow(d0, 1.32);
  let w1 = pow(d1, 1.32);
  let w2 = pow(d2, 1.32);
  let w3 = pow(d3, 1.32);
  let wSum = w0 + w1 + w2 + w3 + 0.0001;

  let domColor = (c0 * w0 + c1 * w1 + c2 * w2 + c3 * w3) / wSum;
  let totalRaw = d0 + d1 + d2 + d3;
  let totalAmp = 1.0 - exp(-totalRaw * 1.15);

  // At lively multi-species intersections, add a crisp pearlescent highlight
  let maxD = max(max(d0, d1), max(d2, d3));
  let overlap = max(totalRaw - maxD, 0.0);
  let junctionSpark = vec3<f32>(0.96, 0.98, 1.05) * pow(clamp(overlap * 0.65, 0.0, 1.0), 1.8) * 0.55;

  return domColor * totalAmp * 1.25 + junctionSpark;
}


@group(0) @binding(0) var<uniform> u: SimUniforms;
@group(0) @binding(1) var trailTex: texture_2d<f32>;
@group(0) @binding(2) var envTex: texture_2d<f32>;
@group(0) @binding(3) var linearSampler: sampler;
@group(0) @binding(4) var bloomOut: texture_storage_2d<rgba16float, write>;

@compute @workgroup_size(16, 16)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let outDims = textureDimensions(bloomOut);
  if (gid.x >= outDims.x || gid.y >= outDims.y) {
    return;
  }
  let uv = (vec2<f32>(f32(gid.x), f32(gid.y)) + 0.5) / vec2<f32>(f32(outDims.x), f32(outDims.y));
  let texel = 1.0 / vec2<f32>(u.u0.x, u.u0.y);

  // 4-tap box downsample for silky alias-free bloom extraction
  let tr = (
    textureSampleLevel(trailTex, linearSampler, uv + vec2<f32>(-texel.x, -texel.y), 0.0) +
    textureSampleLevel(trailTex, linearSampler, uv + vec2<f32>( texel.x, -texel.y), 0.0) +
    textureSampleLevel(trailTex, linearSampler, uv + vec2<f32>(-texel.x,  texel.y), 0.0) +
    textureSampleLevel(trailTex, linearSampler, uv + vec2<f32>( texel.x,  texel.y), 0.0)
  ) * 0.25;

  let ev = textureSampleLevel(envTex, linearSampler, uv, 0.0);

  var col = evaluateSpeciesRadiance(tr);
  // Subtle glow from nutrient nectar & interaction ripples
  col += vec3<f32>(0.55, 0.75, 0.95) * min(ev.r, 1.5) * 0.16;
  col += vec3<f32>(0.70, 0.88, 1.05) * min(ev.b, 1.5) * 0.24;

  // Soft-knee threshold so bright veins, nodes & feeding surges get lush optical halation
  let lum = dot(col, vec3<f32>(0.2126, 0.7152, 0.0722));
  let threshold = 0.26;
  let knee = 0.24;
  let soft = clamp(lum - threshold + knee, 0.0, 2.0 * knee);
  let contrib = max(lum - threshold, (soft * soft) / (4.0 * knee + 0.0001)) / max(lum, 0.0001);

  textureStore(bloomOut, vec2<i32>(gid.xy), vec4<f32>(col * contrib, 1.0));
}
`,me=`
struct BlurParams {
  dir: vec2<f32>,
  stride: f32,
  _pad: f32,
};

@group(0) @binding(0) var<uniform> bp: BlurParams;
@group(0) @binding(1) var srcTex: texture_2d<f32>;
@group(0) @binding(2) var linearSampler: sampler;
@group(0) @binding(3) var dstTex: texture_storage_2d<rgba16float, write>;

@compute @workgroup_size(16, 16)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let dims = textureDimensions(dstTex);
  if (gid.x >= dims.x || gid.y >= dims.y) {
    return;
  }
  let inv = 1.0 / vec2<f32>(f32(dims.x), f32(dims.y));
  let uv = (vec2<f32>(f32(gid.x), f32(gid.y)) + 0.5) * inv;
  let stepUv = bp.dir * inv * bp.stride;

  // 9-tap wide Gaussian kernel (linearly filtered taps)
  var sum = textureSampleLevel(srcTex, linearSampler, uv, 0.0).rgb * 0.204164;
  sum += textureSampleLevel(srcTex, linearSampler, uv + stepUv * 1.407333, 0.0).rgb * 0.304005;
  sum += textureSampleLevel(srcTex, linearSampler, uv - stepUv * 1.407333, 0.0).rgb * 0.304005;
  sum += textureSampleLevel(srcTex, linearSampler, uv + stepUv * 3.294215, 0.0).rgb * 0.093913;
  sum += textureSampleLevel(srcTex, linearSampler, uv - stepUv * 3.294215, 0.0).rgb * 0.093913;

  textureStore(dstTex, vec2<i32>(gid.xy), vec4<f32>(sum, 1.0));
}
`,fe=`

struct SimUniforms {
  // (simW, simH, time, dt)
  u0: vec4<f32>,
  // (activeAgents, frameIndex, seedStart, densityComp)
  u1: vec4<f32>,
  // (prevX, prevY, currX, currY) in sim pixels
  brush0: vec4<f32>,
  // (radius, strength, toolId, seedSpecies)
  brush1: vec4<f32>,
  // (velX, velY, activeFlag, cursorVisibleFlag)
  brush2: vec4<f32>,
  // per-species trail decay
  decay: vec4<f32>,
  // per-species diffusion blend
  diffuse: vec4<f32>,
  // (foodDecay, cutHealRate, nutrientRegen, pulseAmp)
  envParams: vec4<f32>,
  // (exposure, bloomStrength, reliefStrength, fluxStrength)
  renderParams: vec4<f32>,
  // (canvasW, canvasH, dpr, filmFlag)
  viewParams: vec4<f32>,
};

struct SpeciesParam {
  // (sensorDist, sensorAngleRad, turnAngleRad, moveSpeed)
  kinematics: vec4<f32>,
  // (depositAmt, chiralBias, pulseFreq, pulseDepth)
  behavior: vec4<f32>,
  // attraction/repulsion weights to species 0..3
  affinity: vec4<f32>,
  // (foodWeight, crowdThreshold, wanderJitter, arterialBoost)
  ecology: vec4<f32>,
};

struct Agent {
  x: f32,
  y: f32,
  angle: f32,
  species: u32,
  energy: f32,
  phase: f32,
  speedMul: f32,
  state: f32,
};

fn hashU32(n_in: u32) -> u32 {
  var n = n_in;
  n = (n ^ 61u) ^ (n >> 16u);
  n = n + (n << 3u);
  n = n ^ (n >> 4u);
  n = n * 0x27d4eb2du;
  n = n ^ (n >> 15u);
  return n;
}

fn rand01(seed: u32) -> f32 {
  return f32(hashU32(seed)) * (1.0 / 4294967296.0);
}

// Distance and closest point from p to segment a->b
fn distToSegment(p: vec2<f32>, a: vec2<f32>, b: vec2<f32>) -> vec3<f32> {
  let ab = b - a;
  let len2 = dot(ab, ab);
  var t = 0.0;
  if (len2 > 0.0001) {
    t = clamp(dot(p - a, ab) / len2, 0.0, 1.0);
  }
  let closest = a + ab * t;
  return vec3<f32>(length(p - closest), closest.x, closest.y);
}

// Perceptual 4-species bioluminescent color synthesis (non-muddy, jewel-like)
fn evaluateSpeciesRadiance(trail: vec4<f32>) -> vec3<f32> {
  // Soft logarithmic/exponential perceptual compression per species
  let d0 = 1.0 - exp(-max(trail.x, 0.0) * 0.72);
  let d1 = 1.0 - exp(-max(trail.y, 0.0) * 0.85);
  let d2 = 1.0 - exp(-max(trail.z, 0.0) * 0.78);
  let d3 = 1.0 - exp(-max(trail.w, 0.0) * 0.80);

  // Rich 3-stop ramps: deep shadow glow -> vivid signature -> hot incandescent core
  // 0: Aurelia (Molten Amber-Gold)
  let c0 = mix(
    mix(vec3<f32>(0.24, 0.07, 0.01), vec3<f32>(1.05, 0.62, 0.10), smoothstep(0.0, 0.58, d0)),
    vec3<f32>(1.38, 1.18, 0.78),
    smoothstep(0.55, 0.98, d0)
  );
  // 1: Cyanos (Electric Azure-Cyan)
  let c1 = mix(
    mix(vec3<f32>(0.01, 0.14, 0.28), vec3<f32>(0.05, 0.82, 1.08), smoothstep(0.0, 0.56, d1)),
    vec3<f32>(0.78, 1.24, 1.38),
    smoothstep(0.56, 0.98, d1)
  );
  // 2: Carminia (Bioluminescent Crimson-Magenta)
  let c2 = mix(
    mix(vec3<f32>(0.22, 0.01, 0.11), vec3<f32>(1.08, 0.12, 0.44), smoothstep(0.0, 0.58, d2)),
    vec3<f32>(1.36, 0.76, 0.96),
    smoothstep(0.56, 0.98, d2)
  );
  // 3: Viridis (Phosphor Emerald-Jade)
  let c3 = mix(
    mix(vec3<f32>(0.01, 0.18, 0.09), vec3<f32>(0.10, 0.98, 0.52), smoothstep(0.0, 0.56, d3)),
    vec3<f32>(0.78, 1.32, 0.98),
    smoothstep(0.58, 0.98, d3)
  );

  // Competitive dominant-species weighting prevents muddy gray overlap
  let w0 = pow(d0, 1.32);
  let w1 = pow(d1, 1.32);
  let w2 = pow(d2, 1.32);
  let w3 = pow(d3, 1.32);
  let wSum = w0 + w1 + w2 + w3 + 0.0001;

  let domColor = (c0 * w0 + c1 * w1 + c2 * w2 + c3 * w3) / wSum;
  let totalRaw = d0 + d1 + d2 + d3;
  let totalAmp = 1.0 - exp(-totalRaw * 1.15);

  // At lively multi-species intersections, add a crisp pearlescent highlight
  let maxD = max(max(d0, d1), max(d2, d3));
  let overlap = max(totalRaw - maxD, 0.0);
  let junctionSpark = vec3<f32>(0.96, 0.98, 1.05) * pow(clamp(overlap * 0.65, 0.0, 1.0), 1.8) * 0.55;

  return domColor * totalAmp * 1.25 + junctionSpark;
}


@group(0) @binding(0) var<uniform> u: SimUniforms;
@group(0) @binding(1) var trailTex: texture_2d<f32>;
@group(0) @binding(2) var envTex: texture_2d<f32>;
@group(0) @binding(3) var bloomTex: texture_2d<f32>;
@group(0) @binding(4) var linearSampler: sampler;

struct VSOut {
  @builtin(position) pos: vec4<f32>,
  @location(0) uv: vec2<f32>,
};

@vertex
fn vsMain(@builtin(vertex_index) vid: u32) -> VSOut {
  var positions = array<vec2<f32>, 3>(
    vec2<f32>(-1.0, -1.0),
    vec2<f32>( 3.0, -1.0),
    vec2<f32>(-1.0,  3.0)
  );
  let p = positions[vid];
  var out: VSOut;
  out.pos = vec4<f32>(p, 0.0, 1.0);
  // Flip Y so UV (0,0) is top-left matching simulation & pointer coordinates!
  out.uv = vec2<f32>(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);
  return out;
}

fn acesFilm(x: vec3<f32>) -> vec3<f32> {
  let a = 2.51;
  let b = 0.03;
  let c = 2.43;
  let d = 0.59;
  let e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), vec3<f32>(0.0), vec3<f32>(1.0));
}

@fragment
fn fsMain(in: VSOut) -> @location(0) vec4<f32> {
  let uv = in.uv;
  let simSize = u.u0.xy;
  let texel = 1.0 / simSize;
  let time = u.u0.z;

  let tr = textureSample(trailTex, linearSampler, uv);
  let ev = textureSample(envTex, linearSampler, uv);
  let bloom = textureSample(bloomTex, linearSampler, uv).rgb;

  // --- 1. Deep Dark-Field Obsidian Petri-Agar Substrate ---
  let centered = (uv - 0.5) * vec2<f32>(simSize.x / max(simSize.y, 1.0), 1.0);
  let r2 = dot(centered, centered);
  // Velvety obsidian-indigo center gently darkening to deep abyss at edges
  let bgBase = mix(vec3<f32>(0.015, 0.024, 0.044), vec3<f32>(0.005, 0.008, 0.016), clamp(r2 * 1.15, 0.0, 1.0));
  // Whisper-subtle organic agar micro-depth (zero noisy static)
  let agarWave = 0.5 + 0.5 * sin(uv.x * 18.0 + sin(uv.y * 12.0 + time * 0.08));
  var color = bgBase * (0.94 + 0.12 * agarWave);

  // --- 2. Subtle Opalescent Nutrient Nectar Pools (env.r) ---
  let food = clamp(ev.r, 0.0, 2.5);
  if (food > 0.01) {
    let shimmer = 0.88 + 0.12 * sin(uv.x * 90.0 + time * 2.2) * cos(uv.y * 85.0 - time * 1.9);
    let foodGlow = pow(smoothstep(0.02, 1.6, food), 1.15);
    // Delicate pale pearlescent-blue-gold agar droplets waiting to be eaten
    let foodCol = mix(vec3<f32>(0.07, 0.14, 0.22), vec3<f32>(0.42, 0.56, 0.68), foodGlow) * shimmer;
    color += foodCol * foodGlow * 0.42;
  }

  // --- 3. 4-Species Bioluminescent Radiance ---
  let slimeCol = evaluateSpeciesRadiance(tr);
  let heightC = dot(tr, vec4<f32>(1.0));

  // --- 4. Wet Biofilm 3D Micro-Relief & Specular Gel Sheen ---
  let trR = textureSample(trailTex, linearSampler, uv + vec2<f32>(texel.x * 1.5, 0.0));
  let trL = textureSample(trailTex, linearSampler, uv - vec2<f32>(texel.x * 1.5, 0.0));
  let trD = textureSample(trailTex, linearSampler, uv + vec2<f32>(0.0, texel.y * 1.5));
  let trU = textureSample(trailTex, linearSampler, uv - vec2<f32>(0.0, texel.y * 1.5));

  let hR = log2(1.0 + dot(trR, vec4<f32>(1.0)) * 2.5);
  let hL = log2(1.0 + dot(trL, vec4<f32>(1.0)) * 2.5);
  let hD = log2(1.0 + dot(trD, vec4<f32>(1.0)) * 2.5);
  let hU = log2(1.0 + dot(trU, vec4<f32>(1.0)) * 2.5);

  let grad = vec2<f32>(hL - hR, hU - hD);
  let reliefAmt = u.renderParams.z;
  let N = normalize(vec3<f32>(grad.x * 2.6 * reliefAmt, grad.y * 2.6 * reliefAmt, 1.0));
  let lightDir = normalize(vec3<f32>(-0.45, -0.55, 0.70));
  let viewDir = vec3<f32>(0.0, 0.0, 1.0);
  let halfVec = normalize(lightDir + viewDir);
  let spec = pow(max(dot(N, halfVec), 0.0), 26.0);
  let rim = pow(clamp(length(grad) * 1.35, 0.0, 1.0), 1.6);

  let filmPresence = smoothstep(0.03, 0.45, heightC);
  // Subtle wet dark-field glistening sheen tinted by underlying species color
  let wetSheen = (slimeCol * 0.45 + vec3<f32>(0.45, 0.52, 0.62)) * (spec * 0.48 + rim * 0.14) * filmPresence;

  // --- 5. Live Cytoplasmic Streaming Shimmer (env.a = instantaneous agent flux!) ---
  let flux = clamp(ev.a, 0.0, 3.0);
  let fluxSpark = pow(clamp(flux * 0.52, 0.0, 1.0), 1.35) * u.renderParams.w;
  // Tinted with the local vein hue + bright spark core so you see millions of tiny currents rushing through veins!
  let fluxCol = (slimeCol * 0.82 + vec3<f32>(0.22, 0.24, 0.28)) * fluxSpark * 0.58;

  color += slimeCol + wetSheen + fluxCol;

  // --- 6. Cauterized Cut Scars (env.g) ---
  let scar = clamp(ev.g, 0.0, 1.5);
  if (scar > 0.01) {
    // Deep etched trench with faint cooling violet-ember rim
    let trench = smoothstep(0.15, 0.85, scar);
    color *= (1.0 - trench * 0.88);
    let scarEdge = smoothstep(0.02, 0.28, scar) * (1.0 - smoothstep(0.32, 0.85, scar));
    color += vec3<f32>(0.42, 0.08, 0.18) * scarEdge * 0.75;
  }

  // --- 7. Excitation / Interaction Ripple Glow (env.b) ---
  let exc = clamp(ev.b, 0.0, 2.5);
  color += vec3<f32>(0.45, 0.72, 1.0) * pow(exc * 0.45, 1.4) * 0.35;

  // --- 8. Multi-Pass Optical Bloom Composite ---
  color += bloom * u.renderParams.y;

  // --- 9. Subtle Tactile Cursor / Touch Halo ---
  let showHalo = (u.brush2.w > 0.5) || (u.brush2.z > 0.5);
  if (showHalo) {
    let pixelPos = uv * simSize;
    let dCur = length(pixelPos - u.brush0.zw);
    let rad = u.brush1.x;
    let toolId = u32(u.brush1.z + 0.5);
    let ringW = select(1.4, 2.2, u.brush2.z > 0.5);
    let ring = exp(-pow((dCur - rad * 0.72) / ringW, 2.0));
    var haloCol = vec3<f32>(1.0, 0.85, 0.55); // feed
    if (toolId == 2u) { haloCol = vec3<f32>(1.0, 0.32, 0.44); }
    else if (toolId == 3u) { haloCol = vec3<f32>(0.35, 1.0, 0.65); }
    else if (toolId == 4u) { haloCol = vec3<f32>(0.25, 0.85, 1.0); }
    else if (toolId == 5u) { haloCol = vec3<f32>(0.82, 0.52, 1.0); }
    let haloAlpha = select(0.18, 0.42, u.brush2.z > 0.5);
    // In film mode, keep interaction feedback ultra-delicate & organic (barely-there fluid ripple)
    let filmScale = select(1.0, 0.38, u.viewParams.w > 0.5);
    color += haloCol * ring * haloAlpha * filmScale;
  }

  // --- 10. ACES Filmic Tone Map + Subtle Gamma Lift + Gentle Micro-Dither ---
  color *= u.renderParams.x;
  color = acesFilm(color);
  // Subtle sRGB perceptual curve
  color = pow(max(color, vec3<f32>(0.0)), vec3<f32>(1.0 / 2.15));

  // Tiny blue-noise-like dither to prevent 8-bit banding in deep dark gradients
  let dither = (fract(sin(dot(in.pos.xy, vec2<f32>(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  color = clamp(color + dither, vec3<f32>(0.0), vec3<f32>(1.0));

  return vec4<f32>(color, 1.0);
}
`;class N{backend="webgpu";maxAgents;activeAgents;simWidth;simHeight;isSoftwareAdapter;canvas;device;context;format;preset=U.equilibrium;frameIndex=0;seedCursor=0;ping=0;reseedCounter=1337;simUniformBuf;simUniformData=new Float32Array(40);speciesBuf;speciesData=new Float32Array(64);blurParamsH1;blurParamsV1;blurParamsH2;blurParamsV2;agentBuf;depositBuf;trailTex=null;envTex=null;bloomTex=null;linearSampler;initPipeline;agentPipeline;diffusePipeline;bloomExtractPipeline;bloomBlurPipeline;renderPipeline;initBindGroups=null;agentBindGroups=null;diffuseBindGroups=null;bloomExtractBindGroups=null;bloomBlurBindGroups;renderBindGroups=null;constructor(r,t,s,i,e,a,n,u,o){this.canvas=r,this.device=t,this.context=s,this.format=i,this.simWidth=e,this.simHeight=a,this.maxAgents=n,this.activeAgents=u,this.isSoftwareAdapter=o,this.linearSampler=t.createSampler({magFilter:"linear",minFilter:"linear",addressModeU:"clamp-to-edge",addressModeV:"clamp-to-edge"}),this.simUniformBuf=t.createBuffer({size:160,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),this.speciesBuf=t.createBuffer({size:256,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});let l=(b,S,g)=>{let x=t.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});return t.queue.writeBuffer(x,0,new Float32Array([b,S,g,0])),x};this.blurParamsH1=l(1,0,1.35),this.blurParamsV1=l(0,1,1.35),this.blurParamsH2=l(1,0,3.1),this.blurParamsV2=l(0,1,3.1),this.agentBuf=t.createBuffer({size:this.maxAgents*32,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});let c=t.createShaderModule({code:le}),d=t.createShaderModule({code:ue}),f=t.createShaderModule({code:ce}),v=t.createShaderModule({code:de}),h=t.createShaderModule({code:me}),T=t.createShaderModule({code:fe});this.initPipeline=t.createComputePipeline({layout:"auto",compute:{module:c,entryPoint:"main"}}),this.agentPipeline=t.createComputePipeline({layout:"auto",compute:{module:d,entryPoint:"main"}}),this.diffusePipeline=t.createComputePipeline({layout:"auto",compute:{module:f,entryPoint:"main"}}),this.bloomExtractPipeline=t.createComputePipeline({layout:"auto",compute:{module:v,entryPoint:"main"}}),this.bloomBlurPipeline=t.createComputePipeline({layout:"auto",compute:{module:h,entryPoint:"main"}}),this.renderPipeline=t.createRenderPipeline({layout:"auto",vertex:{module:T,entryPoint:"vsMain"},fragment:{module:T,entryPoint:"fsMain",targets:[{format:this.format}]},primitive:{topology:"triangle-list"}}),this.allocateFieldResources(),this.uploadSpecies(),this.reseed(this.reseedCounter)}static async create(r,t,s,i){if(!navigator.gpu)return null;try{let e=await navigator.gpu.requestAdapter({powerPreference:"high-performance"});if(!e)return null;let a=e.info,n=`${a?.vendor||""} ${a?.description||""}`.toLowerCase(),u=Boolean(e.isFallbackAdapter)||n.includes("swiftshader")||n.includes("llvmpipe")||n.includes("google")&&!n.includes("nvidia")&&!n.includes("amd")&&!n.includes("intel"),o={},l=Math.min(e.limits.maxStorageBufferBindingSize,268435456);if(l>134217728)o.maxStorageBufferBindingSize=l;let c=Math.min(e.limits.maxBufferSize,268435456);if(c>268435456)o.maxBufferSize=c;let d=await e.requestDevice({requiredLimits:o});d.addEventListener("uncapturederror",(x)=>{console.error("[WebGPU error]",x.error.message)});let f=r.getContext("webgpu");if(!f)return null;let v=navigator.gpu.getPreferredCanvasFormat();f.configure({device:d,format:v,alphaMode:"opaque"});let[h,T]=pe(t,s),b=2000000,g=Math.max(32000,Math.min(b,i??(u?240000:1500000)));return new N(r,d,f,v,h,T,b,g,u)}catch(e){return console.warn("WebGPU initialization failed, falling back to WebGL2:",e),null}}allocateFieldResources(){if(this.depositBuf)this.depositBuf.destroy();if(this.trailTex)this.trailTex[0].destroy(),this.trailTex[1].destroy();if(this.envTex)this.envTex[0].destroy(),this.envTex[1].destroy();if(this.bloomTex)this.bloomTex[0].destroy(),this.bloomTex[1].destroy();let r=this.simWidth,t=this.simHeight,s=Math.max(64,Math.floor(r/2)),i=Math.max(64,Math.floor(t/2));this.depositBuf=this.device.createBuffer({size:r*t*4*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});let e=(l,c)=>this.device.createTexture({size:[l,c,1],format:"rgba16float",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.STORAGE_BINDING|GPUTextureUsage.COPY_DST});this.trailTex=[e(r,t),e(r,t)],this.envTex=[e(r,t),e(r,t)],this.bloomTex=[e(s,i),e(s,i)];let a=[this.trailTex[0].createView(),this.trailTex[1].createView()],n=[this.envTex[0].createView(),this.envTex[1].createView()],u=[this.bloomTex[0].createView(),this.bloomTex[1].createView()];this.initBindGroups=[0,1].map((l)=>this.device.createBindGroup({layout:this.initPipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.simUniformBuf}},{binding:1,resource:a[l]},{binding:2,resource:n[l]}]})),this.agentBindGroups=[0,1].map((l)=>this.device.createBindGroup({layout:this.agentPipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.simUniformBuf}},{binding:1,resource:{buffer:this.speciesBuf}},{binding:2,resource:{buffer:this.agentBuf}},{binding:3,resource:a[l]},{binding:4,resource:n[l]},{binding:5,resource:this.linearSampler},{binding:6,resource:{buffer:this.depositBuf}}]})),this.diffuseBindGroups=[0,1].map((l)=>{let c=1-l;return this.device.createBindGroup({layout:this.diffusePipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.simUniformBuf}},{binding:1,resource:a[l]},{binding:2,resource:n[l]},{binding:3,resource:a[c]},{binding:4,resource:n[c]},{binding:5,resource:{buffer:this.depositBuf}},{binding:6,resource:this.linearSampler}]})}),this.bloomExtractBindGroups=[0,1].map((l)=>this.device.createBindGroup({layout:this.bloomExtractPipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.simUniformBuf}},{binding:1,resource:a[l]},{binding:2,resource:n[l]},{binding:3,resource:this.linearSampler},{binding:4,resource:u[0]}]}));let o=(l,c,d)=>this.device.createBindGroup({layout:this.bloomBlurPipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:l}},{binding:1,resource:c},{binding:2,resource:this.linearSampler},{binding:3,resource:d}]});this.bloomBlurBindGroups={h1:o(this.blurParamsH1,u[0],u[1]),v1:o(this.blurParamsV1,u[1],u[0]),h2:o(this.blurParamsH2,u[0],u[1]),v2:o(this.blurParamsV2,u[1],u[0])},this.renderBindGroups=[0,1].map((l)=>this.device.createBindGroup({layout:this.renderPipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.simUniformBuf}},{binding:1,resource:a[l]},{binding:2,resource:n[l]},{binding:3,resource:u[0]},{binding:4,resource:this.linearSampler}]}))}uploadSpecies(){Q(this.preset.species,this.speciesData),this.device.queue.writeBuffer(this.speciesBuf,0,this.speciesData)}writeUniforms(r,t,s,i){let e=this.simUniformData,a=this.simWidth,n=this.simHeight,u=s.radius*(n/1080),o=0.7233796296296297,l=this.activeAgents/Math.max(a*n,1),c=Math.pow(0.7233796296296297/Math.max(l,0.01),0.58);e[0]=a,e[1]=n,e[2]=t,e[3]=r,e[4]=this.activeAgents,e[5]=this.frameIndex,e[6]=this.seedCursor,e[7]=Math.min(4,Math.max(0.55,c)),e[8]=s.prevX*a,e[9]=s.prevY*n,e[10]=s.currX*a,e[11]=s.currY*n,e[12]=u,e[13]=s.strength,e[14]=C[s.tool],e[15]=s.seedSpecies,e[16]=s.velX*(n/1080),e[17]=s.velY*(n/1080),e[18]=s.active?1:0,e[19]=s.cursorVisible?1:0;let d=this.preset.species;e[20]=d[0].decay,e[21]=d[1].decay,e[22]=d[2].decay,e[23]=d[3].decay,e[24]=d[0].diffuse,e[25]=d[1].diffuse,e[26]=d[2].diffuse,e[27]=d[3].diffuse;let f=this.preset.envParams;e[28]=f.foodDecay,e[29]=f.cutHealRate,e[30]=f.nutrientRegen,e[31]=f.pulseAmp,e[32]=1.12,e[33]=0.56,e[34]=1,e[35]=0.85,e[36]=this.canvas.width,e[37]=this.canvas.height,e[38]=window.devicePixelRatio||1,e[39]=i?1:0,this.device.queue.writeBuffer(this.simUniformBuf,0,e)}resize(r,t,s){let i=Math.max(1,Math.floor(r*Math.min(s,2))),e=Math.max(1,Math.floor(t*Math.min(s,2)));this.canvas.width=i,this.canvas.height=e;let[a,n]=pe(r,t);if(a!==this.simWidth||n!==this.simHeight)this.simWidth=a,this.simHeight=n,this.allocateFieldResources(),this.reseed(this.reseedCounter),this.prewarm(this.isSoftwareAdapter?8:34,180)}setPreset(r){this.preset=r,this.uploadSpecies()}setActiveAgents(r){let t=Math.max(24000,Math.min(this.maxAgents,Math.floor(r/4)*4));this.activeAgents=t}getAliveSpeciesCount(){return this.activeAgents>=4?4:this.activeAgents}reseed(r){this.reseedCounter=r??this.reseedCounter+7919;let t=z(this.maxAgents,this.simWidth,this.simHeight,this.reseedCounter);this.device.queue.writeBuffer(this.agentBuf,0,t);let s=this.device.createCommandEncoder();s.clearBuffer(this.depositBuf),this.simUniformData[0]=this.simWidth,this.simUniformData[1]=this.simHeight,this.simUniformData[6]=this.reseedCounter,this.device.queue.writeBuffer(this.simUniformBuf,0,this.simUniformData);let i=s.beginComputePass();i.setPipeline(this.initPipeline);let e=Math.ceil(this.simWidth/16),a=Math.ceil(this.simHeight/16);i.setBindGroup(0,this.initBindGroups[0]),i.dispatchWorkgroups(e,a),i.setBindGroup(0,this.initBindGroups[1]),i.dispatchWorkgroups(e,a),i.end(),this.device.queue.submit([s.finish()]),this.ping=0,this.frameIndex=0}prewarm(r,t){let s={active:!1,tool:"feed",seedSpecies:4,prevX:0.5,prevY:0.5,currX:0.5,currY:0.5,velX:0,velY:0,radius:90,strength:1,cursorVisible:!1},i=performance.now(),e=this.isSoftwareAdapter?Math.min(r,10):r;for(let a=0;a<e;a++)if(this.step(0.016666666666666666,a*0.016666666666666666,s,!1),performance.now()-i>t)break}step(r,t,s,i){if(this.frameIndex++,s.active&&s.tool==="seed"){let u=Math.max(Math.floor(this.activeAgents/95),4096);this.seedCursor=(this.seedCursor+u)%this.activeAgents}this.writeUniforms(r,t,s,i);let e=this.device.createCommandEncoder(),a=e.beginComputePass();a.setPipeline(this.agentPipeline),a.setBindGroup(0,this.agentBindGroups[this.ping]),a.dispatchWorkgroups(Math.ceil(this.activeAgents/256)),a.end();let n=e.beginComputePass();n.setPipeline(this.diffusePipeline),n.setBindGroup(0,this.diffuseBindGroups[this.ping]),n.dispatchWorkgroups(Math.ceil(this.simWidth/16),Math.ceil(this.simHeight/16)),n.end(),this.device.queue.submit([e.finish()]),this.ping=1-this.ping}render(r,t,s){this.writeUniforms(0.016666666666666666,r,t,s);let i=this.device.createCommandEncoder(),e=Math.max(64,Math.floor(this.simWidth/2)),a=Math.max(64,Math.floor(this.simHeight/2)),n=Math.ceil(e/16),u=Math.ceil(a/16),o=i.beginComputePass();o.setPipeline(this.bloomExtractPipeline),o.setBindGroup(0,this.bloomExtractBindGroups[this.ping]),o.dispatchWorkgroups(n,u),o.setPipeline(this.bloomBlurPipeline),o.setBindGroup(0,this.bloomBlurBindGroups.h1),o.dispatchWorkgroups(n,u),o.setBindGroup(0,this.bloomBlurBindGroups.v1),o.dispatchWorkgroups(n,u),o.setBindGroup(0,this.bloomBlurBindGroups.h2),o.dispatchWorkgroups(n,u),o.setBindGroup(0,this.bloomBlurBindGroups.v2),o.dispatchWorkgroups(n,u),o.end();let l=this.context.getCurrentTexture().createView(),c=i.beginRenderPass({colorAttachments:[{view:l,clearValue:{r:0.01,g:0.015,b:0.028,a:1},loadOp:"clear",storeOp:"store"}]});c.setPipeline(this.renderPipeline),c.setBindGroup(0,this.renderBindGroups[this.ping]),c.draw(3),c.end(),this.device.queue.submit([i.finish()])}destroy(){this.agentBuf.destroy(),this.depositBuf?.destroy(),this.simUniformBuf.destroy(),this.speciesBuf.destroy(),this.blurParamsH1.destroy(),this.blurParamsV1.destroy(),this.blurParamsH2.destroy(),this.blurParamsV2.destroy(),this.trailTex?.[0].destroy(),this.trailTex?.[1].destroy(),this.envTex?.[0].destroy(),this.envTex?.[1].destroy(),this.bloomTex?.[0].destroy(),this.bloomTex?.[1].destroy()}}function pe(r,t){let e=Math.min(window.devicePixelRatio||1,2),a=Math.round(r*e),n=Math.round(t*e);if(a>1920||n>1080){let u=Math.min(1920/a,1080/n);a=Math.round(a*u),n=Math.round(n*u)}return a=Math.max(320,a&-2),n=Math.max(240,n&-2),[a,n]}function W(r){let t=Math.max(0,Math.min(1,r));return t*t*(3-2*t)}class q{prevX=0.5;prevY=0.5;wasActive=!1;update(r,t,s){let i=r%64,e=this.evaluateChoreography(i);if(e.preset)s(e.preset);if(t.tool=e.tool,t.seedSpecies=e.seedSpecies,t.radius=e.radius,t.strength=e.strength,t.active=e.active,t.cursorVisible=e.active,e.active){if(!this.wasActive)t.prevX=e.x,t.prevY=e.y,t.velX=0,t.velY=0;else t.prevX=this.prevX,t.prevY=this.prevY,t.velX=(e.x-this.prevX)*1920,t.velY=(e.y-this.prevY)*1080;t.currX=e.x,t.currY=e.y,this.prevX=e.x,this.prevY=e.y}else t.velX*=0.6,t.velY*=0.6;this.wasActive=e.active}evaluateChoreography(r){let t={active:!1,tool:"feed",seedSpecies:4,x:0.5,y:0.5,radius:86,strength:1};if(r<8)return{...t,preset:r<0.2?"equilibrium":void 0};if(r>=8&&r<13.8){let s=W((r-8)/5.8),i=0.17+s*0.66,e=0.58-Math.sin(s*Math.PI*1.45)*0.21+(s-0.5)*0.08;return{active:!0,tool:"feed",seedSpecies:4,x:i,y:e,radius:92,strength:1.05}}if(r<17.5)return t;if(r>=17.5&&r<19.6){let s=W((r-17.5)/2.1),i=0.43+s*0.14+Math.sin(s*Math.PI)*0.03,e=0.2+s*0.6;return{active:!0,tool:"cut",seedSpecies:4,x:i,y:e,radius:78,strength:1.15}}if(r>=20.1&&r<21.7){let s=W((r-20.1)/1.6),i=0.6+s*0.2,e=0.68-s*0.36;return{active:!0,tool:"cut",seedSpecies:4,x:i,y:e,radius:72,strength:1.15}}if(r<26.2)return t;if(r>=26.2&&r<29){let i=-0.8+W((r-26.2)/2.8)*3.1,e=0.64+Math.cos(i)*0.11,a=0.5+Math.sin(i)*0.16;return{active:!0,tool:"seed",seedSpecies:2,x:e,y:a,radius:82,strength:1.05,preset:r<26.4?"predation":void 0}}if(r>=29.5&&r<32.3){let i=W((r-29.5)/2.8)*Math.PI*2,e=0.34+Math.cos(i)*0.085,a=0.49+Math.sin(i)*0.13;return{active:!0,tool:"seed",seedSpecies:3,x:e,y:a,radius:86,strength:1.05}}if(r<36)return t;if(r>=36&&r<43.2){let s=(r-36)/7.2,i=s*Math.PI*2,e=Math.sin(s*Math.PI),a=0.5+Math.sin(i)*0.25*(0.5+0.5*e),n=0.5+Math.sin(i*2)*0.19*(0.5+0.5*e);return{active:!0,tool:"swirl",seedSpecies:4,x:a,y:n,radius:132,strength:1,preset:r<36.2?"vortex":void 0}}if(r<46.2)return t;if(r>=46.2&&r<46.9)return{active:!0,tool:"pulse",seedSpecies:4,x:0.36,y:0.48,radius:135,strength:1.15,preset:r<46.4?"equilibrium":void 0};if(r>=47.4&&r<48.1)return{active:!0,tool:"pulse",seedSpecies:4,x:0.64,y:0.52,radius:135,strength:1.15};if(r>=48.6&&r<52.2){let i=(r-48.6)/3.6*Math.PI*2.15,e=0.5+Math.cos(i)*0.18,a=0.5+Math.sin(i)*0.25;return{active:!0,tool:"feed",seedSpecies:4,x:e,y:a,radius:84,strength:1}}return t}}class j{brush={active:!1,tool:"feed",seedSpecies:4,prevX:0.5,prevY:0.5,currX:0.5,currY:0.5,velX:0,velY:0,radius:86,strength:1,cursorVisible:!1};canvas;cb;activePointers=new Map;savedTool=null;disabled=!1;constructor(r,t,s){if(this.canvas=r,this.cb=t,this.disabled=s,!s)this.bindEvents()}setTool(r){this.brush.tool=r,this.savedTool=null}setSeedSpecies(r){this.brush.seedSpecies=r}consumeStep(){this.brush.prevX=this.brush.currX,this.brush.prevY=this.brush.currY,this.brush.velX*=0.65,this.brush.velY*=0.65}toNorm(r,t){let s=this.canvas.getBoundingClientRect(),i=Math.max(0,Math.min(1,(r-s.left)/Math.max(s.width,1))),e=Math.max(0,Math.min(1,(t-s.top)/Math.max(s.height,1)));return[i,e]}bindEvents(){let r=this.canvas;r.addEventListener("contextmenu",(s)=>s.preventDefault()),r.addEventListener("pointerdown",(s)=>{if(this.disabled)return;r.setPointerCapture(s.pointerId);let[i,e]=this.toNorm(s.clientX,s.clientY);if(this.activePointers.set(s.pointerId,{x:i,y:e,button:s.button}),this.activePointers.size===2){if(!this.savedTool)this.savedTool=this.brush.tool;this.brush.tool="swirl"}else if(s.button===2){if(!this.savedTool)this.savedTool=this.brush.tool;this.brush.tool="cut"}else if(s.shiftKey&&s.button===0){if(!this.savedTool)this.savedTool=this.brush.tool;this.brush.tool="pulse"}let[a,n]=this.getCentroid();this.brush.prevX=a,this.brush.prevY=n,this.brush.currX=a,this.brush.currY=n,this.brush.velX=0,this.brush.velY=0,this.brush.active=!0,this.brush.cursorVisible=!0,this.cb.onUserActivity()}),r.addEventListener("pointermove",(s)=>{if(this.disabled)return;let[i,e]=this.toNorm(s.clientX,s.clientY);if(this.brush.cursorVisible=s.pointerType!=="touch"||this.activePointers.size>0,this.activePointers.has(s.pointerId)){let a=this.getCentroid();this.activePointers.set(s.pointerId,{x:i,y:e,button:this.activePointers.get(s.pointerId).button});let[n,u]=this.getCentroid();this.brush.velX=(n-a[0])*1920,this.brush.velY=(u-a[1])*1080,this.brush.currX=n,this.brush.currY=u}else this.brush.prevX=i,this.brush.prevY=e,this.brush.currX=i,this.brush.currY=e;this.cb.onUserActivity()});let t=(s)=>{if(!this.activePointers.has(s.pointerId))return;if(this.activePointers.delete(s.pointerId),this.activePointers.size===0){if(this.brush.active=!1,s.pointerType==="touch")this.brush.cursorVisible=!1;if(this.savedTool)this.brush.tool=this.savedTool,this.savedTool=null}};r.addEventListener("pointerup",t),r.addEventListener("pointercancel",t),r.addEventListener("pointerleave",()=>{if(this.activePointers.size===0)this.brush.cursorVisible=!1}),r.addEventListener("wheel",(s)=>{if(this.disabled)return;s.preventDefault();let i=s.deltaY>0?-10:10;this.brush.radius=Math.max(32,Math.min(220,this.brush.radius+i)),this.cb.onUserActivity()},{passive:!1}),window.addEventListener("keydown",(s)=>{if(this.disabled)return;if(s.target instanceof HTMLInputElement||s.target instanceof HTMLTextAreaElement)return;this.cb.onUserActivity();let i=s.key.toLowerCase();if(i==="1")this.cb.onToolChange("feed");else if(i==="2")this.cb.onToolChange("cut");else if(i==="3")this.cb.onToolChange("seed");else if(i==="4")this.cb.onToolChange("swirl");else if(i==="5")this.cb.onToolChange("pulse");else if(i==="r")this.cb.onReseed();else if(i===" ")s.preventDefault(),this.cb.onTogglePause();else if(i==="m")this.cb.onToggleMute();else if(i==="h")this.cb.onToggleHud();else if(i==="e")this.cb.onToggleEcology();else if(i==="[")this.brush.radius=Math.max(32,this.brush.radius-14);else if(i==="]")this.brush.radius=Math.min(220,this.brush.radius+14)})}getCentroid(){let r=0,t=0,s=0;for(let i of this.activePointers.values())r+=i.x,t+=i.y,s++;return s>0?[r/s,t/s]:[this.brush.currX,this.brush.currY]}}class K{root;metaAgents;metaFps;seedBar;drawer;btnEcology;iconSoundOn;iconSoundOff;toolButtons;seedChips;presetButtons;idleTimer=null;drawerOpen=!1;hudHidden=!1;filmMode;constructor(r,t){if(this.filmMode=t,this.root=document.getElementById("hud-root"),this.metaAgents=document.getElementById("meta-agents"),this.metaFps=document.getElementById("meta-fps"),this.seedBar=document.getElementById("seed-bar"),this.drawer=document.getElementById("ecology-drawer"),this.btnEcology=document.getElementById("btn-ecology"),this.iconSoundOn=document.getElementById("icon-sound-on"),this.iconSoundOff=document.getElementById("icon-sound-off"),this.toolButtons=document.querySelectorAll(".tool-btn"),this.seedChips=document.querySelectorAll(".seed-chip"),this.presetButtons=document.querySelectorAll(".preset-btn"),t)return;let s=document.getElementById("species-cards");s.innerHTML="";for(let i of Y){let e=document.createElement("button");e.className="sp-card",e.title=`Click to seed ${i.name}`,e.innerHTML=`
        <span class="sp-dot" style="--c:${i.hex}"></span>
        <div>
          <div class="sp-name">${i.name} <span style="opacity:0.55;font-weight:400">· ${i.archetype}</span></div>
          <div class="sp-desc">${i.description}</div>
        </div>
      `,e.addEventListener("click",()=>{r.onSeedSpeciesSelect(i.id),r.onToolSelect("seed"),this.setDrawerOpen(!1),this.wake()}),s.appendChild(e)}this.toolButtons.forEach((i)=>{i.addEventListener("click",()=>{let e=i.dataset.tool;r.onToolSelect(e),this.wake()})}),this.seedChips.forEach((i)=>{i.addEventListener("click",()=>{let e=parseInt(i.dataset.seed||"4",10);r.onSeedSpeciesSelect(e),this.wake()})}),this.presetButtons.forEach((i)=>{i.addEventListener("click",()=>{let e=i.dataset.preset;r.onPresetSelect(e),this.wake()})}),this.btnEcology.addEventListener("click",()=>{this.toggleDrawer(),this.wake()}),document.getElementById("btn-sound").addEventListener("click",()=>{r.onToggleSound(),this.wake()}),document.getElementById("btn-reseed").addEventListener("click",()=>{r.onReseed(),this.wake()}),this.wake()}setTool(r){if(this.filmMode)return;this.toolButtons.forEach((t)=>t.classList.toggle("active",t.dataset.tool===r)),this.seedBar.classList.toggle("hidden",r!=="seed"||this.drawerOpen)}setSeedSpecies(r){if(this.filmMode)return;this.seedChips.forEach((t)=>t.classList.toggle("active",parseInt(t.dataset.seed||"4",10)===r))}setPreset(r){if(this.filmMode)return;this.presetButtons.forEach((t)=>t.classList.toggle("active",t.dataset.preset===r))}setMuted(r){if(this.filmMode)return;this.iconSoundOn.classList.toggle("hidden",r),this.iconSoundOff.classList.toggle("hidden",!r)}setDrawerOpen(r){if(this.filmMode)return;if(this.drawerOpen=r,this.drawer.classList.toggle("hidden",!r),this.btnEcology.classList.toggle("active",r),r)this.seedBar.classList.add("hidden");else{let t=document.querySelector('.tool-btn[data-tool="seed"]')?.classList.contains("active");this.seedBar.classList.toggle("hidden",!t)}}toggleDrawer(){this.setDrawerOpen(!this.drawerOpen)}toggleHidden(){if(this.filmMode)return;this.hudHidden=!this.hudHidden,document.documentElement.classList.toggle("hud-hidden",this.hudHidden)}wake(){if(this.filmMode)return;if(this.root.classList.remove("idle"),this.idleTimer!==null)window.clearTimeout(this.idleTimer);this.idleTimer=window.setTimeout(()=>{if(!this.drawerOpen)this.root.classList.add("idle")},4500)}updateStats(r){if(this.filmMode)return;let t=r.agents>=1e6?`${(r.agents/1e6).toFixed(2)}M`:`${Math.round(r.agents/1000)}k`;this.metaAgents.textContent=t,this.metaFps.textContent=`${Math.round(r.fps)} fps`}}async function he(){let r=new URLSearchParams(window.location.search),t=r.get("film")==="1",s=r.get("backend"),i=r.get("agents"),e=i?parseInt(i,10):void 0,a=e&&Number.isFinite(e)&&e>=16000?e:void 0;if(t)document.documentElement.classList.add("film-mode");let n=document.getElementById("slime-canvas"),u=Math.min(window.devicePixelRatio||1,2);n.width=Math.max(1,Math.floor(window.innerWidth*u)),n.height=Math.max(1,Math.floor(window.innerHeight*u));let o=null;if(s!=="webgl2")o=await N.create(n,window.innerWidth,window.innerHeight,a);if(!o&&s!=="webgpu")o=H.create(n,window.innerWidth,window.innerHeight,a);if(!o){let p=document.getElementById("fatal-overlay"),G=document.getElementById("fatal-msg");if(p)p.classList.remove("hidden");if(G)G.textContent="Neither WebGPU nor WebGL 2 with float render targets is available in this browser.";return}let l=new X,c=new q,d="equilibrium",f=!1,v=0,h={agents:o.activeAgents,species:o.getAliveSpeciesCount(),fps:60,backend:o.backend,tool:"feed",preset:d,width:o.simWidth,height:o.simHeight,paused:!1,activity:0};window.__slime=h,o.prewarm(38,220);let T=(p)=>{if(d===p)return;d=p,o.setPreset(U[p]),y.setPreset(p),h.preset=p},b=(p)=>{m.setTool(p),y.setTool(p),h.tool=p},S=(p)=>{m.setSeedSpecies(p),y.setSeedSpecies(p)},g=()=>{o.reseed(),o.prewarm(34,180)},x=()=>{let p=l.toggleMute();y.setMuted(p)},m=new j(n,{onToolChange:b,onReseed:g,onTogglePause:()=>{f=!f,h.paused=f},onToggleMute:x,onToggleHud:()=>y.toggleHidden(),onToggleEcology:()=>y.toggleDrawer(),onUserActivity:()=>{if(y.wake(),!l.isMuted())l.unlock(0.8)}},t),y=new K({onToolSelect:b,onSeedSpeciesSelect:S,onPresetSelect:T,onToggleSound:x,onReseed:g},t);l.unlock(t?1.4:1),y.setMuted(l.isMuted());let B=null;window.addEventListener("resize",()=>{if(B!==null)cancelAnimationFrame(B);B=requestAnimationFrame(()=>{B=null;let p=Math.min(window.devicePixelRatio||1,2);o.resize(window.innerWidth,window.innerHeight,p),h.width=o.simWidth,h.height=o.simHeight})});let A=performance.now(),w=0.016666666666666666,R=0,F=performance.now(),P=performance.now(),E=a!==void 0,M=o.backend==="webgpu"?1650000:1150000;o.render(v,m.brush,t);let D=(p)=>{requestAnimationFrame(D);let G=(p-A)/1000;if(A=p,G<=0||G>0.25){o.render(v,m.brush,t);return}w=w*0.9+G*0.1;let I=1/Math.max(w,0.001);if(R++,!E&&R>45&&p-F>650){if(F=p,I<50&&o.activeAgents>64000){let V=I<30?0.72:0.86;o.setActiveAgents(o.activeAgents*V)}else if(I>=57.5&&o.activeAgents<M)o.setActiveAgents(Math.min(M,o.activeAgents*1.08))}let J=Math.min(G,0.03333333333333333);if(!f){if(v+=J,t)c.update(v,m.brush,T);o.step(J,v,m.brush,t);let V=U[d].species[2].pulseFreq;l.update(v,m.brush,V)}if(o.render(v,m.brush,t),!t)m.consumeStep();if(h.agents=o.activeAgents,h.species=o.getAliveSpeciesCount(),h.fps=Math.round(I*10)/10,h.tool=m.brush.tool,h.activity=m.brush.active?1:0,p-P>250)P=p,y.updateStats(h)};requestAnimationFrame(D)}he();
