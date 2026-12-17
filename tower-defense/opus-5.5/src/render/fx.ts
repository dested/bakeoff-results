// Particles, streaks, rings, health bars and floating words. Each is one instanced draw.
import * as THREE from 'three';
import { NOISE } from './noise';

export const enum PT { soft, spark, smoke, drop, shard, bubble, flame, dust, star }
const BILL = `vec3 cr=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),cu=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);`;

export interface PSpec { t?: PT; n?: number; x: number; y: number; z: number; spread?: number; v?: number; up?: number; dir?: [number, number, number]; jit?: number; life?: number; s0?: number; s1?: number; c?: number; c1?: number; a?: number; g?: number; drag?: number; add?: number; glow?: number }
export class Particles {
  mesh: THREE.Mesh; private max: number; private head = 0; private d: Float32Array; private live: Uint8Array; private A: THREE.InstancedBufferAttribute; private B: THREE.InstancedBufferAttribute; private C: THREE.InstancedBufferAttribute; private geo: THREE.InstancedBufferGeometry; private hi = 0; scale = 1;
  // d: x y z vx vy vz life max s0 s1 r g b r1 g1 b1 a g drag add type rot
  static S = 23;
  constructor(max = 6000) {
    this.max = max; this.d = new Float32Array(max * Particles.S); this.live = new Uint8Array(max);
    const g = this.geo = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position);
    this.A = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.B = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.C = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); for (const a of [this.A, this.B, this.C]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', this.A); g.setAttribute('aC', this.B); g.setAttribute('aX', this.C);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 aP,aC,aX;varying vec2 vP;varying vec4 vC;varying vec3 vX;void main(){${BILL}vP=position.xy*2.;vC=aC;vX=aX.xyz;float c=cos(aX.w),s=sin(aX.w);vec2 q=mat2(c,s,-s,c)*position.xy*aP.w;gl_Position=projectionMatrix*viewMatrix*vec4(aP.xyz+cr*q.x+cu*q.y,1.);}`,
      fragmentShader: `varying vec2 vP;varying vec4 vC;varying vec3 vX;${NOISE}void main(){float r=length(vP);if(r>1.)discard;float k=0.;float ty=vX.x;vec3 c=vC.rgb;
        if(ty<.5)k=exp(-r*r*4.)*(1.-r);else if(ty<1.5){k=exp(-r*r*14.)+exp(-r*r*3.)*.25;k*=1.-r;}else if(ty<2.5){float n=fbm3(vP*1.6+vX.y*40.);k=smoothstep(1.,.15,r+n*.75-.2)*.8;c*=.7+.6*n;}
        else if(ty<3.5){k=smoothstep(1.,.75,r);c*=.55+.6*max(0.,dot(normalize(vec3(vP,sqrt(max(0.,1.-r*r)))),normalize(vec3(-.5,.7,.5))));c+=vec3(1.)*smoothstep(.35,.1,length(vP-vec2(-.35,.4)))*.6;}
        else if(ty<4.5){vec2 p=abs(vP);k=smoothstep(.02,-.04,p.x*1.8+p.y-.95);c*=.65+.7*step(0.,vP.x*vP.y);}
        else if(ty<5.5){float ring=smoothstep(.98,.90,r)*smoothstep(.5,.95,r);k=ring*.42+smoothstep(.95,.2,r)*.13+smoothstep(.22,.06,length(vP-vec2(-.42,.44)))*.9;c*=.8+.4*vP.y;}
        else if(ty<6.5){vec2 p=vP;p.y+=.25;float n=fbm3(p*2.2+vec2(vX.y*31.,-vX.z*3.));k=smoothstep(.95,.1,length(p*vec2(1.25,.85))+n*.7-.18);c=mix(c,vec3(3.2,1.9,.6),k*k*(1.-vX.z));}
        else if(ty<7.5){k=smoothstep(1.,.0,r);k*=k;}
        else{vec2 p=abs(vP);k=max(0.,1.-r)*(smoothstep(.10,.0,min(p.x,p.y))+exp(-r*r*20.));}
        float a=k*vC.a;gl_FragColor=vec4(c*a,a*step(vX.y,1.));}` });
    // vX.y in 0..1 = normal blend seed, 1..2 = additive seed
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10;
  }
  clear() { this.live.fill(0); this.hi = 0; this.head = 0; }
  emit(o: PSpec) {
    const n = Math.max(1, Math.round((o.n ?? 1) * ((o.n ?? 1) > 3 ? this.scale : 1))), S = Particles.S, d = this.d; const c0 = col.setHex(o.c ?? 0xffffff), g = o.glow ?? 1, r0 = c0.r * g, g0 = c0.g * g, b0 = c0.b * g; const c1 = o.c1 !== undefined ? col.setHex(o.c1) : null; const r1 = c1 ? c1.r * g : r0, g1 = c1 ? c1.g * g : g0, b1 = c1 ? c1.b * g : b0;
    for (let i = 0; i < n; i++) {
      const k = this.head; this.head = (this.head + 1) % this.max; this.live[k] = 1; if (k >= this.hi) this.hi = k + 1; const p = k * S; const a = Math.random() * 6.2832, u = Math.random() * 2 - 1, q = Math.sqrt(1 - u * u), sp = (o.spread ?? 0) * Math.cbrt(Math.random());
      d[p] = o.x + Math.cos(a) * q * sp; d[p + 1] = Math.max(0.03, o.y + u * sp * 0.6); d[p + 2] = o.z + Math.sin(a) * q * sp; const v = (o.v ?? 0) * (0.35 + 0.65 * Math.random()), j = o.jit ?? 1, D = o.dir; const a2 = Math.random() * 6.2832, u2 = Math.random() * 2 - 1, q2 = Math.sqrt(1 - u2 * u2);
      d[p + 3] = (D ? D[0] : 0) * v + Math.cos(a2) * q2 * v * j; d[p + 4] = (D ? D[1] : 0) * v + Math.abs(u2) * v * j * 0.8 + (o.up ?? 0) * (0.6 + 0.4 * Math.random()); d[p + 5] = (D ? D[2] : 0) * v + Math.sin(a2) * q2 * v * j;
      d[p + 6] = 0; d[p + 7] = (o.life ?? 0.6) * (0.7 + 0.6 * Math.random()); const z = 0.75 + 0.5 * Math.random(); d[p + 8] = (o.s0 ?? 0.1) * z; d[p + 9] = (o.s1 ?? 0) * z; d[p + 10] = r0; d[p + 11] = g0; d[p + 12] = b0; d[p + 13] = r1; d[p + 14] = g1; d[p + 15] = b1; d[p + 16] = o.a ?? 1; d[p + 17] = o.g ?? 0; d[p + 18] = o.drag ?? 1.5; d[p + 19] = o.add ?? 0; d[p + 20] = o.t ?? PT.soft; d[p + 21] = Math.random() * 6.28; d[p + 22] = Math.random() * 0.98;
    }
  }
  update(dt: number) {
    const d = this.d, S = Particles.S, A = this.A.array as Float32Array, B = this.B.array as Float32Array, C = this.C.array as Float32Array; let w = 0, hi = 0;
    for (let k = 0; k < this.hi; k++) if (this.live[k]) {
      const p = k * S; d[p + 6] += dt; const f = d[p + 6] / d[p + 7]; if (f >= 1) { this.live[k] = 0; continue; } hi = k + 1;
      const dr = Math.exp(-d[p + 18] * dt); d[p + 3] *= dr; d[p + 5] *= dr; d[p + 4] = d[p + 4] * dr - d[p + 17] * dt; d[p] += d[p + 3] * dt; d[p + 1] += d[p + 4] * dt; d[p + 2] += d[p + 5] * dt; if (d[p + 1] < 0.04) { d[p + 1] = 0.04; d[p + 4] *= -0.35; d[p + 3] *= 0.6; d[p + 5] *= 0.6; }
      const i = w * 4; A[i] = d[p]; A[i + 1] = d[p + 1]; A[i + 2] = d[p + 2]; A[i + 3] = d[p + 8] + (d[p + 9] - d[p + 8]) * f; B[i] = d[p + 10] + (d[p + 13] - d[p + 10]) * f; B[i + 1] = d[p + 11] + (d[p + 14] - d[p + 11]) * f; B[i + 2] = d[p + 12] + (d[p + 15] - d[p + 12]) * f; const ty = d[p + 20]; B[i + 3] = d[p + 16] * (ty === 2 || ty === 0 || ty === 7 ? Math.min(1, f * 8) * (1 - f) : 1 - f * f * f); C[i] = ty; C[i + 1] = d[p + 22] + (d[p + 19] ? 1.01 : 0); C[i + 2] = f; C[i + 3] = d[p + 21] + (ty === 2 ? f * 0.8 : ty === 4 ? f * 5 : 0); w++;
    }
    this.hi = hi; this.geo.instanceCount = w; for (const a of [this.A, this.B, this.C]) { a.clearUpdateRanges(); a.addUpdateRange(0, w * 4); a.needsUpdate = true; } this.mesh.visible = w > 0;
  }
}
const col = new THREE.Color();

/** straight glowing segments: shots, beams, streams */
export class Streaks {
  mesh: THREE.Mesh; private max = 900; private A: THREE.InstancedBufferAttribute; private B: THREE.InstancedBufferAttribute; private C: THREE.InstancedBufferAttribute; private geo: THREE.InstancedBufferGeometry; private L: { a: number[]; b: number[]; c: number[]; w: number; t: number; life: number; add: number; travel: number }[] = []; private F = 0;
  constructor() {
    const g = this.geo = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); this.A = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4); this.B = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4); this.C = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4); g.setAttribute('aA', this.A); g.setAttribute('aB', this.B); g.setAttribute('aC', this.C);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'attribute vec4 aA,aB,aC;varying vec2 vP;varying vec4 vC;varying float vAdd;void main(){vP=vec2(position.x+.5,position.y*2.);vC=vec4(aC.rgb,abs(aC.a));vAdd=step(0.,aC.a);vec3 p=mix(aA.xyz,aB.xyz,position.x+.5);vec3 d=normalize(aB.xyz-aA.xyz+1e-5);vec3 v=normalize(cameraPosition-p);vec3 s=normalize(cross(d,v));p+=s*position.y*aA.w;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
      fragmentShader: 'varying vec2 vP;varying vec4 vC;varying float vAdd;void main(){float y=abs(vP.y);float k=exp(-y*y*5.)*(1.-y);k*=smoothstep(0.,.12,vP.x)*smoothstep(1.,.96,vP.x);vec3 c=vC.rgb*(1.+exp(-y*y*30.)*1.2);float a=k*vC.a;gl_FragColor=vec4(c*a,a*(1.-vAdd));}' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 11;
  }
  /** travel>0: the streak flies from a to b over its life */
  add(a: THREE.Vector3 | number[], b: THREE.Vector3 | number[], color: number, w: number, life: number, glow = 1, additive = true, travel = 0) {
    if (this.L.length >= this.max - 120) return; const A = Array.isArray(a) ? a : [a.x, a.y, a.z], B = Array.isArray(b) ? b : [b.x, b.y, b.z]; col.setHex(color); this.L.push({ a: A, b: B, c: [col.r * glow, col.g * glow, col.b * glow], w, t: 0, life, add: additive ? 1 : 0, travel });
  }
  /** for this frame only */
  now(a: THREE.Vector3, b: THREE.Vector3, color: number, w: number, alpha: number, glow = 1, additive = true) { if (this.F >= 118) return; const i = (this.max - 1 - this.F++); const A = this.A.array as Float32Array, B = this.B.array as Float32Array, C = this.C.array as Float32Array; col.setHex(color); A[i * 4] = a.x; A[i * 4 + 1] = a.y; A[i * 4 + 2] = a.z; A[i * 4 + 3] = w; B[i * 4] = b.x; B[i * 4 + 1] = b.y; B[i * 4 + 2] = b.z; C[i * 4] = col.r * glow; C[i * 4 + 1] = col.g * glow; C[i * 4 + 2] = col.b * glow; C[i * 4 + 3] = additive ? alpha : -alpha; }
  update(dt: number) {
    const A = this.A.array as Float32Array, B = this.B.array as Float32Array, C = this.C.array as Float32Array; let w = 0;
    for (let i = 0; i < this.L.length; i++) { const s = this.L[i]; s.t += dt; const f = s.t / s.life; if (f >= 1) { this.L.splice(i--, 1); continue; } let a = 1 - f, h0 = 0, h1 = 1; if (s.travel) { h1 = Math.min(1, f * 1.5); h0 = Math.max(0, h1 - s.travel); if (h1 >= 1) h0 = Math.min(0.98, (f * 1.5 - s.travel)); if (h0 >= 1) continue; a = 1; } const j = w * 4; for (let k = 0; k < 3; k++) { A[j + k] = s.a[k] + (s.b[k] - s.a[k]) * h0; B[j + k] = s.a[k] + (s.b[k] - s.a[k]) * h1; C[j + k] = s.c[k]; } A[j + 3] = s.w; C[j + 3] = s.add ? a : -a; w++; }
    for (let k = 0; k < this.F; k++) { const i = (this.max - 1 - k) * 4, j = w * 4; for (let q = 0; q < 4; q++) { A[j + q] = A[i + q]; B[j + q] = B[i + q]; C[j + q] = C[i + q]; } w++; } this.F = 0;
    this.geo.instanceCount = w; this.mesh.visible = w > 0; this.A.needsUpdate = this.B.needsUpdate = this.C.needsUpdate = true;
  }
}

/** expanding rings and flashes lying on the table */
export class Rings {
  mesh: THREE.Mesh; private max = 160; private A: THREE.InstancedBufferAttribute; private B: THREE.InstancedBufferAttribute; private geo: THREE.InstancedBufferGeometry; private L: { x: number; z: number; r: number; c: number[]; t: number; life: number; kind: number }[] = [];
  constructor() { const g = this.geo = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); g.index = q.index; g.setAttribute('position', q.attributes.position); this.A = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4); this.B = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4); g.setAttribute('aA', this.A); g.setAttribute('aB', this.B);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec4 aA,aB;varying vec2 vP;varying vec4 vA,vB;void main(){vP=position.xz;vA=aA;vB=aB;gl_Position=projectionMatrix*viewMatrix*vec4(aA.x+position.x*aA.z,.1,aA.y+position.z*aA.z,1.);}',
      fragmentShader: `varying vec2 vP;varying vec4 vA,vB;${NOISE}void main(){float f=vA.w,r=length(vP);float e=1.-pow(1.-f,3.);float k;if(vB.a<.5){float w=.16*(1.-f)+.02;k=smoothstep(w,0.,abs(r-e*.92))*(1.-f)+smoothstep(e,0.,r)*.22*(1.-f)*(1.-f);}else if(vB.a<1.5){k=smoothstep(1.,0.,r)*(1.-f)*(1.-f);}else{float n=fbm3(vP*4.+f);float w=.2*(1.-f);k=smoothstep(w,0.,abs(r+(n-.5)*.25-e*.85))*(1.-f)+step(.6,vn(vP*13.))*smoothstep(e,.0,r)*.5*(1.-f);}gl_FragColor=vec4(vB.rgb*k,1.);}` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; }
  add(x: number, z: number, r: number, color: number, life = 0.45, glow = 1, kind = 0) { if (this.L.length >= this.max) this.L.shift(); col.setHex(color); this.L.push({ x, z, r, c: [col.r * glow, col.g * glow, col.b * glow], t: 0, life, kind }); }
  update(dt: number) { const A = this.A.array as Float32Array, B = this.B.array as Float32Array; let w = 0; for (let i = 0; i < this.L.length; i++) { const s = this.L[i]; s.t += dt; const f = s.t / s.life; if (f >= 1) { this.L.splice(i--, 1); continue; } const j = w * 4; A[j] = s.x; A[j + 1] = s.z; A[j + 2] = s.r * 1.08; A[j + 3] = f; B[j] = s.c[0]; B[j + 1] = s.c[1]; B[j + 2] = s.c[2]; B[j + 3] = s.kind; w++; } this.geo.instanceCount = w; this.mesh.visible = w > 0; this.A.needsUpdate = this.B.needsUpdate = true; }
}

/** health bars: health, shell, armour and which flavours are on it */
export class Bars {
  mesh: THREE.Mesh; private max = 500; private A: THREE.InstancedBufferAttribute; private B: THREE.InstancedBufferAttribute; private geo: THREE.InstancedBufferGeometry; n = 0;
  constructor() { const g = this.geo = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); this.A = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4); this.B = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4); g.setAttribute('aA', this.A); g.setAttribute('aB', this.B);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { uK: this.k }, vertexShader: `attribute vec4 aA,aB;varying vec2 vP;varying vec4 vB;varying float vW;uniform float uK;void main(){${BILL}vP=position.xy+.5;vB=aB;vW=aA.w/uK;vec3 p=aA.xyz+cr*position.x*aA.w+cu*position.y*.26*uK;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      // B: hp 0..1, shell 0..1, armour 0..1, status bits
      fragmentShader: `varying vec2 vP;varying vec4 vB;varying float vW;void main(){vec2 p=vP;vec4 c=vec4(0.);
        if(p.y>.42&&p.y<.92){float y=(p.y-.42)/.5;vec2 q=vec2(p.x*vW,y*.13);float b=min(min(q.x,vW-q.x),min(q.y,.13-q.y));c=vec4(.02,.01,.006,.92);if(b>.02){float f=(q.x-.02)/(vW-.04);vec3 hp=mix(vec3(1.5,.16,.06),vec3(.62,1.15,.18),smoothstep(.2,.65,vB.x));if(f<vB.x)c=vec4(hp*(.75+.5*y),1.);if(vB.y>0.){c=f<vB.y?vec4(vec3(.62,.70,.80)*(.7+.5*y),1.):vec4(.10,.10,.12,.9);float s=fract(f*7.);if(s<.12)c.rgb*=.4;}else if(vB.z>0.&&y>.62&&f<vB.z)c=vec4(.72,.80,.95,1.);}}
        if(p.y<.36){float bits=vB.w;float n=0.;for(int i=0;i<6;i++){float b=mod(floor(bits/pow(2.,float(i))),2.);if(b>.5){vec2 o=vec2((p.x*vW-.035-n*.072)/.03,(p.y-.17)*.26/.03);float d=length(o);vec3 k=i==0?vec3(.95,.97,1.):i==1?vec3(1.,.66,.12):i==2?vec3(.72,.82,.16):i==3?vec3(1.,.30,.06):i==4?vec3(.30,.95,.30):vec3(.98,.82,.35);if(d<1.35)c=vec4(.02,.01,.01,.85);if(d<1.)c=vec4(k,1.);n+=1.;}}}
        gl_FragColor=c;if(c.a<.01)discard;}` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; }
  private k = { value: 1 }; begin(k = 1) { this.n = 0; this.k.value = k; }
  put(x: number, y: number, z: number, w: number, hp: number, shell: number, armour: number, bits: number) { if (this.n >= this.max) return; const j = this.n++ * 4, A = this.A.array as Float32Array, B = this.B.array as Float32Array; A[j] = x; A[j + 1] = y; A[j + 2] = z; A[j + 3] = w; B[j] = hp; B[j + 1] = shell; B[j + 2] = armour; B[j + 3] = bits; }
  end() { this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0; this.A.needsUpdate = this.B.needsUpdate = true; }
}

/** arcs round each coaster: how close this jar is to its next shot */
export class Gauges {
  mesh: THREE.Mesh; private A: THREE.InstancedBufferAttribute; private B: THREE.InstancedBufferAttribute; private geo: THREE.InstancedBufferGeometry; n = 0;
  constructor() { const g = this.geo = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); g.index = q.index; g.setAttribute('position', q.attributes.position); this.A = new THREE.InstancedBufferAttribute(new Float32Array(64 * 4), 4); this.B = new THREE.InstancedBufferAttribute(new Float32Array(64 * 4), 4); g.setAttribute('aA', this.A); g.setAttribute('aB', this.B);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'attribute vec4 aA,aB;varying vec2 vP;varying vec4 vA,vB;void main(){vP=position.xz;vA=aA;vB=aB;gl_Position=projectionMatrix*viewMatrix*vec4(aA.x+position.x*.66,.1,aA.y+position.z*.66,1.);}',
      fragmentShader: 'varying vec2 vP;varying vec4 vA,vB;void main(){float r=length(vP);float aa=fwidth(r);float ring=smoothstep(.80-aa,.80,r)*smoothstep(.90+aa,.90,r);float a=abs(atan(vP.x,vP.y))/2.3;if(a>1.)discard;float f=step(a,vA.z);float k=ring*mix(.16,.95,f);vec3 c=mix(vec3(.02),vB.rgb*(1.+vA.w*1.6),f);gl_FragColor=vec4(c,k*.9);}' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; }
  begin() { this.n = 0; }
  put(x: number, z: number, f: number, hot: number, color: number) { if (this.n >= 64) return; const j = this.n++ * 4; (this.A.array as Float32Array).set([x, z, f, hot], j); col.setHex(color); (this.B.array as Float32Array).set([col.r, col.g, col.b, 1], j); }
  end() { this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0; this.A.needsUpdate = this.B.needsUpdate = true; }
}

/** short words that pop off a pest when two flavours meet */
const WORDS: [string, string][] = [['Pickled!', '#c9ec4a'], ['Caramel!', '#ffb638'], ['Froth!', '#fff0c8'], ['Doused', '#a8dcff'], ['Clink', '#c6d4ea'], ['Cracked!', '#dfe8ff'], ['Hush!', '#c9ec4a'], ['Vintage +1', '#ffd76a'], ['Webbed!', '#f4f4ff'], ['Snuffed', '#c8b8a8'], ['Yum', '#ffcf60'], ['Burst!', '#8fe0b8']];
export const WORD = { pickle: 0, caramel: 1, froth: 2, douse: 3, tink: 4, crack: 5, hush: 6, vintage: 7, web: 8, snuff: 9, lick: 10, split: 11 } as const;
export class Words {
  k = { value: 1 }; mesh: THREE.Mesh; private max = 80; private A: THREE.InstancedBufferAttribute; private B: THREE.InstancedBufferAttribute; private geo: THREE.InstancedBufferGeometry; private L: { x: number; y: number; z: number; w: number; t: number; life: number; s: number }[] = [];
  constructor() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 1536; const x = c.getContext('2d')!; WORDS.forEach(([w, k], i) => { x.font = 'italic 700 92px Fraunces, Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.strokeStyle = 'rgba(24,10,4,.95)'; x.lineWidth = 22; const cx = 512, cy = i * 128 + 64; x.strokeText(w, cx, cy); x.fillStyle = k; x.fillText(w, cx, cy); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const g = this.geo = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); this.A = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4); this.B = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4); g.setAttribute('aA', this.A); g.setAttribute('aB', this.B);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { t: { value: t }, uK: this.k }, vertexShader: `attribute vec4 aA,aB;varying vec2 vUv2;varying float vA;uniform float uK;void main(){${BILL}vUv2=vec2(position.x+.5,1.-(aB.x+.5-position.y)/${WORDS.length}.);vA=aB.y;vec3 p=aA.xyz+(cr*position.x*8.+cu*position.y)*aA.w*uK;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, fragmentShader: 'uniform sampler2D t;varying vec2 vUv2;varying float vA;void main(){vec4 c=texture2D(t,vUv2);gl_FragColor=vec4(c.rgb*1.25,c.a*vA);}' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 22;
  }
  add(w: number, x: number, y: number, z: number, s = 0.42, life = 0.9) { for (const o of this.L) if (o.w === w && Math.abs(o.x - x) < 1.1 && Math.abs(o.z - z) < 0.9 && o.t < 0.45) return; let up = 0; for (const o of this.L) if (Math.abs(o.x - x) < 1.4 && Math.abs(o.z - z) < 0.7 && o.t < 0.6) up++; if (this.L.length >= this.max) this.L.shift(); this.L.push({ x, y: y + Math.min(3, up) * 0.42 * this.k.value, z, w, t: 0, life, s }); }
  update(dt: number) { const A = this.A.array as Float32Array, B = this.B.array as Float32Array; let w = 0; for (let i = 0; i < this.L.length; i++) { const o = this.L[i]; o.t += dt; const f = o.t / o.life; if (f >= 1) { this.L.splice(i--, 1); continue; } const j = w * 4; const pop = f < 0.15 ? 0.5 + f / 0.15 * 0.65 : 1.15 - Math.min(0.15, (f - 0.15) * 1.2); A[j] = o.x; A[j + 1] = o.y + 0.55 * (1 - (1 - f) * (1 - f)); A[j + 2] = o.z; A[j + 3] = o.s * pop; B[j] = o.w; B[j + 1] = Math.min(1, (1 - f) * 3); w++; } this.geo.instanceCount = w; this.mesh.visible = w > 0; this.A.needsUpdate = this.B.needsUpdate = true; }
}
