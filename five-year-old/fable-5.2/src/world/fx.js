// Puffs, sparkles, confetti, ribbons and bubbles. All drawing, no rules:
// when the game is simulated without a screen (game.headless) none of it is spawned.
import * as THREE from 'three';
import { mood, models, toyMaterial } from './toy.js';
import { clamp, lerp, smooth, groundY, RAINBOW, TAU, makeRng, backOut } from '../util.js';

const rc = RAINBOW.map(c => new THREE.Color(c)); const R = makeRng(77); // looks only, never rules
const o = new THREE.Object3D(), col = new THREE.Color();

export class Fx {
  constructor(scene, q) {
    this.scene = scene; this.off = false; this.q = q;
    // cloud puffs
    this.PN = q.low ? 160 : 320; this.puffMat = toyMaterial({ rough: 0.8, env: 0.3, tint: false, rim: 1.2 }); this.puffMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 3), this.puffMat, this.PN); this._inst(this.puffMesh); this.puffs = [];
    // sparkles
    this.SN = q.low ? 260 : 620; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.sA = new THREE.InstancedBufferAttribute(new Float32Array(this.SN * 4), 4); this.sB = new THREE.InstancedBufferAttribute(new Float32Array(this.SN * 4), 4); g.setAttribute('a', this.sA); g.setAttribute('b', this.sB); g.instanceCount = 0; this.sg = g; this.sparks = [];
    const sm = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute vec4 a,b; varying vec2 v; varying vec3 c; void main(){ v=position.xy; c=b.rgb; float s=sin(b.a),k=cos(b.a); vec4 p=viewMatrix*vec4(a.xyz,1.); p.xy+=mat2(k,s,-s,k)*position.xy*a.w; gl_Position=projectionMatrix*p; }',
      fragmentShader: `varying vec2 v; varying vec3 c; void main(){ float d=length(v); vec2 q=abs(v); float st=exp(-(q.x*q.y)*70.)*smoothstep(1.,.1,d); float a=st*.8+exp(-d*d*14.)*1.2; gl_FragColor=vec4(c*a*1.5+vec3(1.)*exp(-d*d*40.)*.9,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); sm.frustumCulled = false; sm.renderOrder = 30; scene.add(sm);
    // solid bits: confetti, hearts, popcorn...
    this.bits = []; this.kinds = {};
    const cg = new THREE.PlaneGeometry(0.11, 0.17, 1, 2); this._kind('confetti', cg, new THREE.MeshStandardMaterial({ side: 2, roughness: 0.5 }), q.low ? 110 : 260);
    for (const [k, n] of [['heart', 50], ['star', 60], ['note', 40], ['popcorn_piece', 70], ['snowflake', 50], ['leaf', 40]]) { const m = models[k]; this._kind(k, m ? m.geo : new THREE.IcosahedronGeometry(0.1, 1), toyMaterial({ rough: 0.4, tint: !!m, rim: 1 }), n); }
    this._snow(); this._ribbons(); this._bubbles();
  }
  _inst(m) { m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, col.set('#fff')); m.castShadow = false; this.scene.add(m); }
  _kind(k, g, mat, max) { const m = new THREE.InstancedMesh(g, mat, max); this._inst(m); m.castShadow = k !== 'confetti' && !this.q.low; this.kinds[k] = { m, max, n: 0 }; }

  puff(x, y, z, c, { r = 0.3, vx = 0, vy = 0.4, vz = 0, life = 1.1, delay = 0 } = {}) {
    if (this.off) return; if (this.puffs.length >= this.PN) this.puffs.shift();
    this.puffs.push({ x, y, z, c: typeof c === 'number' ? rc[((c % 7) + 7) % 7] : new THREE.Color(c), r, vx, vy, vz, life, t: -delay, s: R() * 9 });
  }
  spark(x, y, z, c, { s = 0.2, v = 1.5, vx, vy, vz, g = -1, life = 0.8 } = {}) {
    if (this.off) return; if (this.sparks.length >= this.SN) this.sparks.shift(); const a = R() * TAU, e = R() * 2 - 1, q = Math.sqrt(1 - e * e) * v;
    this.sparks.push({ x, y, z, c: typeof c === 'number' ? rc[((c % 7) + 7) % 7] : new THREE.Color(c), s: s * R.range(0.6, 1.3), vx: vx ?? Math.cos(a) * q, vy: vy ?? Math.sin(a) * q, vz: vz ?? e * v, g, life: life * R.range(0.7, 1.3), t: 0, rot: R() * TAU });
  }
  burst(x, y, z, n = 12, opt = {}) { for (let i = 0; i < n; i++) this.spark(x, y, z, opt.c ?? Math.floor(R() * 7), opt); }
  bit(kind, x, y, z, { vx = 0, vy = 3, vz = 0, g = -7, life = 2.6, s = 1, c = '#ffffff', spin = 6, drag = 0.5, flutter = 0 } = {}) {
    if (this.off) return; const K = this.kinds[kind]; if (!K) return;
    if (this.bits.length > 520) this.bits.shift();
    this.bits.push({ kind, x, y, z, vx, vy, vz, g, life: life * R.range(0.8, 1.2), t: 0, s, c: new THREE.Color(c), rx: R() * TAU, ry: R() * TAU, rz: R() * TAU, wx: R.range(-spin, spin), wy: R.range(-spin, spin), wz: R.range(-spin, spin), drag, flutter, p: R() * 9 });
  }
  confetti(x, y, z, n = 40, pow = 6) { for (let i = 0; i < n; i++) { const a = R() * TAU; this.bit('confetti', x, y, z, { vx: Math.cos(a) * R() * pow * 0.6, vy: R.range(0.5, 1) * pow, vz: Math.sin(a) * R() * pow * 0.35, g: -5, drag: 1.8, life: 3.4, spin: 14, c: RAINBOW[Math.floor(R() * 7)], flutter: 1, s: R.range(0.8, 1.5) }); } }
  fountain(kind, x, y, z, n, pow = 5, opt = {}) { for (let i = 0; i < n; i++) { const a = R() * TAU; this.bit(kind, x, y, z, { vx: Math.cos(a) * R() * pow * 0.5 + (opt.dx ?? 0), vy: R.range(0.5, 1) * pow, vz: Math.sin(a) * R() * pow * 0.3, ...opt }); } }

  _snow() { // falling snow or petals: one cheap points cloud
    const N = 420, p = new Float32Array(N * 3); for (let i = 0; i < N; i++) { p[i * 3] = R.range(-11, 11); p[i * 3 + 1] = R() * 10; p[i * 3 + 2] = R.range(-8, 7); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.snowU = { a: { value: 0 }, uTime: mood.uTime, px: { value: 800 }, tint: { value: new THREE.Color('#ffffff') } };
    this.snow = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: this.snowU, transparent: true, depthWrite: false,
      vertexShader: 'uniform float uTime,a,px; varying float f; void main(){ vec3 p=position; float s=fract(p.x*7.13+p.z*3.7); p.y=mod(p.y-uTime*(.7+s*.9),10.)-.8; p.x+=sin(uTime*(.6+s)+p.z*3.)*.5; vec4 q=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q; gl_PointSize=px*(.05+s*.07)/-q.z*projectionMatrix[1][1]*.5; f=a*smoothstep(-.8,.4,p.y); }',
      fragmentShader: `varying float f; uniform vec3 tint; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(tint,smoothstep(.5,.2,d)*f*.95);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); this.snow.frustumCulled = false; this.snow.visible = false; this.scene.add(this.snow);
  }
  _ribbons() {
    this.ribbons = []; const L = 72; this.RL = L;
    for (let i = 0; i < 7; i++) {
      const g = new THREE.BufferGeometry(), p = new THREE.BufferAttribute(new Float32Array(L * 6), 3), u = new THREE.BufferAttribute(new Float32Array(L * 4), 2); g.setAttribute('position', p); g.setAttribute('uv', u); const ix = []; for (let k = 0; k < L - 1; k++) ix.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2); g.setIndex(ix);
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
        side: 2, transparent: true, depthWrite: false, uniforms: { cols: { value: rc }, uTime: mood.uTime }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
        fragmentShader: `varying vec2 v; uniform vec3 cols[7]; uniform float uTime; void main(){ float f=clamp(v.y,0.,.999)*7.; int i=int(f); float e=smoothstep(.35,.5,fract(f)-.0); vec3 c=mix(cols[i],cols[min(i+1,6)],smoothstep(.8,1.,fract(f))); c=mix(c,vec3(1.),smoothstep(.78,1.,v.x)*.5); c*=1.05+.12*sin(v.x*40.-uTime*9.); float a=smoothstep(0.,.3,v.x)*smoothstep(0.,.06,v.y)*smoothstep(1.,.94,v.y); gl_FragColor=vec4(c,a*.95);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` })); m.frustumCulled = false; m.visible = false; m.renderOrder = 10; this.scene.add(m); this.ribbons.push({ m, pts: [], owner: null, w: 0.3 });
    }
  }
  ribbon(owner, x, y, z, w = 0.35) { // call every frame while something is trailing
    if (this.off) return; let r = this.ribbons.find(q => q.owner === owner) ?? this.ribbons.find(q => !q.owner && q.pts.length === 0); if (!r) return;
    r.owner = owner; r.w = w; r.fresh = 0.12; const l = r.pts[r.pts.length - 1]; if (l && Math.hypot(l.x - x, l.y - y, l.z - z) < 0.06) return; r.pts.push({ x, y, z, t: 0 }); if (r.pts.length > this.RL) r.pts.shift();
  }
  cut(owner) { for (const r of this.ribbons) if (r.owner === owner) r.owner = null; }
  _bubbles() {
    this.BN = 90; const g = new THREE.InstancedBufferGeometry(); const s = new THREE.IcosahedronGeometry(1, this.q.low ? 4 : 7); g.setAttribute('position', s.attributes.position); g.setAttribute('normal', s.attributes.normal);
    this.bA = new THREE.InstancedBufferAttribute(new Float32Array(this.BN * 4), 4); this.bB = new THREE.InstancedBufferAttribute(new Float32Array(this.BN * 4), 4); g.setAttribute('a', this.bA); g.setAttribute('b', this.bB); g.instanceCount = 0; this.bg = g;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uTime: mood.uTime, uSky: mood.uSky, uRim: mood.uRim },
      vertexShader: `attribute vec4 a,b; uniform float uTime; varying vec3 n,vv,wp; varying vec4 vb; void main(){ vec3 p=normalize(position); float w=b.y; float q=sin(p.y*3.+uTime*3.1+b.x)*.5+sin(p.x*4.-uTime*2.3+b.x*2.)*.5; p*=1.+q*(.018+w*.12); p.y*=1.+w*.25*sin(uTime*17.+b.x); p.xz*=1.-w*.2*sin(uTime*17.+b.x);
        vec4 mv=viewMatrix*vec4(a.xyz+p*a.w,1.); n=normalize((viewMatrix*vec4(normalize(position),0.)).xyz); vv=normalize(-mv.xyz); wp=position; vb=b; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 n,vv,wp; varying vec4 vb; uniform float uTime; uniform vec3 uSky,uRim;
      void main(){ vec3 N=normalize(n); float d=clamp(dot(N,normalize(vv)),0.,1.); float f=pow(1.-d,2.2);
        float th=1.2+wp.y*1.1+.5*sin(wp.x*3.+uTime*.9+vb.x)+.35*sin(wp.z*5.-uTime*.7+vb.x*3.)+f*1.6; vec3 film=.5+.5*cos(6.2831*(th*vec3(.9,1.05,1.25)+vec3(0.,.33,.62)+vb.z));
        film=mix(film,vec3(1.),.18); float s1=smoothstep(.36,.2,length((N.xy-vec2(-.42,.5))*vec2(1.,1.35)))*.95; s1*=smoothstep(.0,.04,abs(N.x+.42+N.y*.1-.02)); float s2=smoothstep(.2,.05,length(N.xy-vec2(.5,-.52)))*.4; float s3=smoothstep(.07,.03,length(N.xy-vec2(-.1,.72)))*.8;
        float a=.07+f*.75; vec3 c=film*(.10+f*1.05)+uSky*f*.12+vec3(1.)*(s1+s2+s3); a=max(a*.75,(s1+s2+s3)*.9); a*=vb.w; c*=vb.w;
        gl_FragColor=vec4(c,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); m.frustumCulled = false; m.renderOrder = 20; this.scene.add(m);
  }
  drawBubbles(list) {
    const A = this.bA.array, B = this.bB.array; let n = 0;
    const l = list.slice().sort((a, b) => a.z - b.z);
    for (const b of l) { if (n >= this.BN) break; const g = clamp(backOut(clamp(b.t / 0.35)), 0, 2); A[n * 4] = b.x; A[n * 4 + 1] = b.y; A[n * 4 + 2] = b.z; A[n * 4 + 3] = b.r * g; B[n * 4] = b.seed; B[n * 4 + 1] = clamp(b.wob); B[n * 4 + 2] = b.hue; B[n * 4 + 3] = 1; n++; }
    this.bg.instanceCount = n; this.bA.needsUpdate = this.bB.needsUpdate = true;
  }
  update(dt, cam) {
    // puffs
    let n = 0; this.puffs = this.puffs.filter(p => (p.t += dt) < p.life);
    for (const p of this.puffs) { if (p.t < 0) continue; const f = p.t / p.life; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const dr = Math.exp(-2.4 * dt); p.vx *= dr; p.vz *= dr; p.vy = p.vy * dr + 0.5 * dt; const s = p.r * (f < 0.25 ? backOut(f / 0.25) : 1 - smooth(0.35, 1, f)) * (1 + 0.5 * f); o.position.set(p.x, p.y, p.z); o.rotation.set(p.s, p.s * 2, 0); o.scale.setScalar(Math.max(s, 0.0001)); o.updateMatrix(); this.puffMesh.setMatrixAt(n, o.matrix); this.puffMesh.setColorAt(n, p.c); n++; }
    this.puffMesh.count = n; this.puffMesh.instanceMatrix.needsUpdate = true; this.puffMesh.instanceColor.needsUpdate = true;
    // sparks
    n = 0; this.sparks = this.sparks.filter(p => (p.t += dt) < p.life); const A = this.sA.array, B = this.sB.array;
    for (const p of this.sparks) { const f = p.t / p.life; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const e = Math.sin(Math.min(1, f * 4) * 1.57) * (1 - f) * (0.75 + 0.25 * Math.sin(p.t * 30 + p.rot)); A[n * 4] = p.x; A[n * 4 + 1] = p.y; A[n * 4 + 2] = p.z; A[n * 4 + 3] = p.s * (0.4 + e); B[n * 4] = p.c.r * e; B[n * 4 + 1] = p.c.g * e; B[n * 4 + 2] = p.c.b * e; B[n * 4 + 3] = p.rot * 0.15; n++; }
    this.sg.instanceCount = n; this.sA.needsUpdate = this.sB.needsUpdate = true;
    // bits
    for (const k in this.kinds) this.kinds[k].n = 0; this.bits = this.bits.filter(p => (p.t += dt) < p.life);
    for (const p of this.bits) {
      const K = this.kinds[p.kind]; if (K.n >= K.max) continue; const d = Math.exp(-p.drag * dt); p.vx *= d; p.vz *= d; p.vy = (p.vy + p.g * dt) * (p.g < 0 && p.flutter ? Math.exp(-1.6 * dt) : d); if (p.flutter) p.vx += Math.sin(p.t * 5 + p.p) * 2.2 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const gy = groundY(p.x, p.z) + 0.06; if (p.y < gy && p.g < 0) { p.y = gy; if (p.flutter) { p.vy = 0; p.vx *= 0.8; p.wx = p.wy = p.wz = 0; p.rx = 1.57; } else { p.vy = Math.abs(p.vy) * 0.45; p.vx *= 0.7; p.wx *= 0.6; p.wz *= 0.6; } }
      p.rx += p.wx * dt; p.ry += p.wy * dt; p.rz += p.wz * dt; o.position.set(p.x, p.y, p.z); o.rotation.set(p.rx, p.ry, p.rz); o.scale.setScalar(Math.max(0.0001, p.s * Math.min(1, p.t * 9) * (1 - smooth(0.82, 1, p.t / p.life)))); o.updateMatrix(); K.m.setMatrixAt(K.n, o.matrix); K.m.setColorAt(K.n, p.c); K.n++;
    }
    for (const k in this.kinds) { const K = this.kinds[k]; K.m.count = K.n; if (K.n) { K.m.instanceMatrix.needsUpdate = true; K.m.instanceColor.needsUpdate = true; } }
    // ribbons
    for (const r of this.ribbons) {
      if (r.owner && (r.fresh -= dt) < 0) r.owner = null; for (const p of r.pts) p.t += dt; while (r.pts.length && r.pts[0].t > 1.5) r.pts.shift(); r.m.visible = r.pts.length > 2; if (!r.m.visible) { if (!r.owner) r.pts.length = 0; continue; }
      const P = r.m.geometry.attributes.position, U = r.m.geometry.attributes.uv, L = r.pts.length;
      for (let i = 0; i < this.RL; i++) { const j = Math.min(i, L - 1), p = r.pts[j], a = r.pts[Math.max(0, j - 1)], b = r.pts[Math.min(L - 1, j + 1)]; let tx = b.x - a.x, ty = b.y - a.y; const l = Math.hypot(tx, ty) || 1; const w = r.w * (0.5 + 0.5 * Math.min(1, j / 8)) * (1 + p.t * 0.25), nx = -ty / l * w, ny = tx / l * w; P.setXYZ(i * 2, p.x - nx, p.y - ny, p.z); P.setXYZ(i * 2 + 1, p.x + nx, p.y + ny, p.z); const u = j / (L - 1); U.setXY(i * 2, u * (1 - smooth(1, 1.5, p.t)), 1); U.setXY(i * 2 + 1, u * (1 - smooth(1, 1.5, p.t)), 0); }
      P.needsUpdate = U.needsUpdate = true;
    }
    this.snow.visible = this.snowU.a.value > 0.01;
  }
}
