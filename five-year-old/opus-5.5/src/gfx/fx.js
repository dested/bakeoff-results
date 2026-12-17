// Confetti, sparkles, hearts, drops, fart clouds: one instanced swarm, one draw call.
import * as THREE from 'three';
import { ENV } from './toy.js';
import { TAU, clamp } from '../core/util.js';

const CAP = 1500;
export const S = { dot: 0, sparkle: 1, heart: 2, confetti: 3, puff: 4, ring: 5, star: 6, drop: 7, note: 8, snow: 9, petal: 10, foam: 11, zed: 12, leaf: 10, corn: 13 };
export const PASTEL = ['#ff9ecb', '#ffb38a', '#ffe27a', '#9fe6b0', '#8fd8ff', '#b4b2ff', '#dcb0ff'].map((c) => new THREE.Color(c));
export const VIVID = ['#ff5d73', '#ff9a3d', '#ffd64a', '#5fd47a', '#42c0ee', '#7c83f5', '#c274ee'].map((c) => new THREE.Color(c));
const R = Math.random, T = new THREE.Color();

export class Fx {
  constructor(game, scene) {
    this.game = game; this.n = 0; this.max = CAP;
    this.D = new Float32Array(CAP * 20); // x y z size | vx vy vz spin | r g b a | life age shape grav | rot drag grow alpha0
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    const mk = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.a = mk('ia'); this.b = mk('ibb'); this.c = mk('icc');
    const m = this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: ENV.uTime, uAmbTop: ENV.uAmbTop, uFaceSun: ENV.uFaceSun },
      vertexShader: `attribute vec4 ia, ibb, icc; varying vec2 vP; varying vec4 vC; varying float vS, vA; 
void main(){ vP = position.xy; vC = ibb; vS = icc.x; vA = icc.z; float c = cos(icc.y), s = sin(icc.y); vec2 q = position.xy; if (icc.x > 2.5 && icc.x < 3.5) { q.y *= .62*cos(icc.y*1.7+icc.w*6.); q.x *= .9; } if (icc.x > 9.5 && icc.x < 10.5) q.y *= .45 + .5*abs(cos(icc.y*1.3));
  q = mat2(c,s,-s,c)*q*ia.w; vec4 mv = viewMatrix*vec4(ia.xyz,1.); mv.xy += q; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying vec2 vP; varying vec4 vC; varying float vS, vA; uniform vec3 uAmbTop, uFaceSun; uniform float uTime;
float heart(vec2 p){ p.x=abs(p.x); p.y+=.55; if(p.y+p.x>1.) return length(p-vec2(.25,.75))-.35355; return sqrt(min(dot(p-vec2(0.,1.),p-vec2(0.,1.)), dot(p-.5*max(p.x+p.y,0.),p-.5*max(p.x+p.y,0.))))*sign(p.x-p.y); }
float star(vec2 p){ float a = atan(p.x,p.y), n = 6.2831/5.; a = mod(a+n*.5,n)-n*.5; p = length(p)*vec2(cos(a),abs(sin(a))); vec2 A = vec2(.86,0.), B = vec2(.44,.0)*1.; B = .46*vec2(cos(n*.5),sin(n*.5)); vec2 e = B-A, w = p-A; vec2 d = w-e*clamp(dot(w,e)/dot(e,e),0.,1.); return length(d)*sign(e.y*w.x-e.x*w.y)*1.; }
void main(){ vec2 p = vP; float l = length(p), aa = fwidth(p.x)*1.2, a = 0.; vec3 c = vC.rgb; vec3 lum = clamp(uAmbTop*.75+uFaceSun*.42, 0., 1.2); float s = vS;
  if (s < .5) { a = smoothstep(1.,1.-aa*1.5,l); c = mix(c, vec3(1.), smoothstep(.45,.2,length(p-vec2(-.3,.35)))*.7); c *= lum; }
  else if (s < 1.5) { float q = pow(abs(p.x),.55)+pow(abs(p.y),.55); a = smoothstep(1.,.72,q) + exp(-l*5.)*.5; c = mix(c, vec3(1.), smoothstep(.75,.3,q)*.85); }
  else if (s < 2.5) { float h = heart(p*1.05+vec2(0.,-.02)); a = smoothstep(aa,-aa,h); c *= (1.05-.28*smoothstep(-.3,.0,h)); c = mix(c, vec3(1.), smoothstep(.22,.12,length((p-vec2(-.36,.34))*vec2(1.,1.3)))*.75); c*=lum; }
  else if (s < 3.5) { a = smoothstep(1.,1.-aa,max(abs(p.x),abs(p.y))); c *= lum*(.85+.15*p.y); }
  else if (s < 4.5) { // a soft round cloud, lit like a ball
    float an = atan(p.y,p.x), w = l + .055*sin(an*5.+vC.r*30.)*l+.03*sin(an*8.+vC.g*50.)*l; a = smoothstep(.96,.42,w); float li = clamp(.62+.55*dot(p,vec2(-.45,.65)),0.,1.); c = mix(c*c*.85, mix(c,vec3(1.),.45), li)*lum; a *= .92; }
  else if (s < 5.5) { float w = .10*vA+.015; a = smoothstep(aa,-aa,abs(l-.88)-w*.5); c = mix(c,vec3(1.),.5); }
  else if (s < 6.5) { float d = star(p); a = smoothstep(aa,-aa,d-.05); c *= 1.-.25*smoothstep(-.3,.05,d); c = mix(c,vec3(1.),smoothstep(.2,.1,length(p-vec2(-.18,.22)))*.6); c*=lum; }
  else if (s < 7.5) { vec2 q = p; q.y += .25; float d = length(q*vec2(1.,q.y>0.?.62+.5*q.y:1.))-.62; a = smoothstep(aa,-aa,d)*.85; c = mix(c, vec3(1.), smoothstep(.22,.1,length(q-vec2(-.2,.15)))*.9); c*=lum; }
  else if (s < 8.5) { float d = length((p-vec2(-.28,-.55))*vec2(.8,1.)*mat2(.95,.3,-.3,.95))-.30; vec2 q = p-vec2(.02,.1); d = min(d, max(abs(q.x)-.075, abs(q.y)-.62)); vec2 f = p-vec2(.28,.50); d = min(d, max(abs(f.x)-.30, abs(f.y+f.x*.5)-.12)); a = smoothstep(aa,-aa,d-.02); c*=lum; }
  else if (s < 9.5) { float an = atan(p.y,p.x); an = mod(an+.5236,1.0472)-.5236; vec2 q = l*vec2(cos(an),abs(sin(an))); float d = min(max(q.y-.07,q.x-.9), max(abs(q.x-.6-q.y)-.06, q.y-.28)); a = smoothstep(aa,-aa,d); c = mix(c,vec3(1.),.6); }
  else if (s < 10.5) { a = smoothstep(1.,1.-aa,l); c *= lum*(.8+.3*p.y); }
  else if (s < 11.5) { a = smoothstep(1.,1.-aa*2.,l); float f = l*l; float li = clamp(.75+.4*dot(p,vec2(-.4,.7)),0.,1.); c = mix(vec3(.78,.84,.98), vec3(1.), li); c *= lum; c = mix(c, vec3(1.), smoothstep(.2,.1,length(p-vec2(-.35,.4)))); }
  else if (s > 12.5) { float d = 9.; float sh = 0.; for (int i=0;i<5;i++) { float an = float(i)*1.2566+.3; vec2 o = vec2(cos(an),sin(an))*.46; float e = length(p-o)-.42; if (e < d) { d = e; sh = dot(p-o, vec2(-.6,.9)); } } d = min(d, l-.5); a = smoothstep(aa,-aa,d); c = mix(vec3(.93,.72,.36), vec3(1.,.97,.86), clamp(.62+sh*.9,0.,1.)); c = mix(c, vec3(.95,.66,.2), smoothstep(.26,.05,l)*.75); c *= lum; }
  else { float d = max(l-.82, .70-length(p-vec2(.42,.22))); a = smoothstep(aa,-aa,d); c = mix(c, vec3(1.,.95,.75), .6)*(1.-.15*smoothstep(0.,-.8,p.x)); } // small moons float up from sleepers
  a *= vC.a; if (a < .004) discard; gl_FragColor = vec4(c, a);
  #include <colorspace_fragment>
}` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 12; scene.add(this.mesh);
  }
  add(shape, x, y, z, o) {
    if (this.game.fast) return; let i = this.n < CAP ? this.n++ : Math.floor(R() * CAP); i *= 20; const D = this.D, c = o.c || T.set(1, 1, 1);
    D[i] = x; D[i + 1] = y; D[i + 2] = z; D[i + 3] = o.s || .1; D[i + 4] = o.vx || 0; D[i + 5] = o.vy || 0; D[i + 6] = o.vz || 0; D[i + 7] = o.spin || 0; D[i + 8] = c.r; D[i + 9] = c.g; D[i + 10] = c.b; D[i + 11] = o.a ?? 1; D[i + 12] = o.life || 1; D[i + 13] = -(o.delay || 0); D[i + 14] = shape; D[i + 15] = o.g ?? 0; D[i + 16] = o.rot ?? R() * TAU; D[i + 17] = o.drag ?? 1.5; D[i + 18] = o.grow || 0; D[i + 19] = o.floor ?? -99;
  }
  step(dt) {
    const D = this.D; let n = this.n;
    for (let k = 0; k < n; k++) { const i = k * 20; D[i + 13] += dt; if (D[i + 13] >= D[i + 12]) { n--; D.copyWithin(i, n * 20, n * 20 + 20); k--; continue; } if (D[i + 13] < 0) continue;
      const q = Math.exp(-D[i + 17] * dt); D[i + 4] *= q; D[i + 6] *= q; D[i + 5] = D[i + 5] * q - D[i + 15] * dt; D[i] += D[i + 4] * dt; D[i + 1] += D[i + 5] * dt; D[i + 2] += D[i + 6] * dt; D[i + 16] += D[i + 7] * dt; D[i + 3] += D[i + 18] * dt;
      if (D[i + 1] < D[i + 19]) { D[i + 1] = D[i + 19]; D[i + 5] *= -.25; D[i + 4] *= .6; D[i + 7] *= .5; } }
    this.n = n;
  }
  draw() {
    const D = this.D, A = this.a.array, B = this.b.array, Q = this.c.array; let j = 0;
    for (let k = 0; k < this.n; k++) { const i = k * 20, age = D[i + 13]; if (age < 0) continue; const u = age / D[i + 12], sh = D[i + 14]; const inn = Math.min(1, age * 14), out = sh === 5 ? 1 - u : Math.min(1, (1 - u) * 3.2);
      A[j] = D[i]; A[j + 1] = D[i + 1]; A[j + 2] = D[i + 2]; A[j + 3] = Math.max(D[i + 3] * (sh === 4 ? 1 : (.4 + .6 * inn) * (sh === 5 ? 1 : out)), 0); B[j] = D[i + 8]; B[j + 1] = D[i + 9]; B[j + 2] = D[i + 10]; B[j + 3] = D[i + 11] * (sh === 4 ? Math.min(1, age * 18) * (1 - u) * (1.3 - .3 * u) : out); Q[j] = sh; Q[j + 1] = D[i + 16]; Q[j + 2] = 1 - u; Q[j + 3] = u; j += 4; }
    this.geo.instanceCount = j / 4; this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true;
  }
  // ---- ready-made flourishes ----
  hue(h) { return T.setHSL(h % 1, .85, .72); }
  burst(p, r = .3, hue = R()) { if (this.game.fast) return; const n = clamp(Math.round(8 + r * 16), 8, 34); this.add(S.ring, p.x, p.y, p.z, { s: r, grow: r * 3.2, life: .28, c: this.hue(hue) }); for (let i = 0; i < n; i++) { const a = R() * TAU, b = Math.acos(2 * R() - 1), x = Math.sin(b) * Math.cos(a), y = Math.cos(b), z = Math.sin(b) * Math.sin(a), v = 1 + R() * 2.4; this.add(i % 4 ? S.dot : S.sparkle, p.x + x * r, p.y + y * r, p.z + z * r, { s: (i % 4 ? .028 : .10) * (.8 + r), vx: x * v, vy: y * v + .6, vz: z * v, g: 4, life: .35 + R() * .4, c: this.hue(hue + R() * .5) }); } }
  sparkle(p, n = 8, r = .4, c = null, s = .13) { for (let i = 0; i < n; i++) { const a = R() * TAU, q = R() * r; this.add(S.sparkle, p.x + Math.cos(a) * q, p.y + Math.sin(a) * q, p.z + (R() - .3) * r, { s: s * (.5 + R()), vx: Math.cos(a) * .8, vy: Math.sin(a) * .8 + .5, life: .4 + R() * .7, delay: R() * .15, c: c || PASTEL[(R() * 7) | 0], spin: (R() - .5) * 3 }); } }
  confetti(p, n = 60, v = 6) { for (let i = 0; i < n; i++) { const a = R() * TAU, u = R(); this.add(i % 6 ? S.confetti : S.star, p.x, p.y, p.z, { s: .06 + R() * .07, vx: Math.cos(a) * v * u * .7, vy: v * (.5 + R() * .8), vz: Math.sin(a) * v * u * .5, g: 4.2, drag: 1.1, life: 2.4 + R() * 1.8, spin: (R() - .5) * 14, c: VIVID[(R() * 7) | 0], floor: .03 }); } }
  hearts(p, n = 8, r = .5) { for (let i = 0; i < n; i++) this.add(S.heart, p.x + (R() - .5) * r, p.y + (R() - .5) * r, p.z + R() * .3, { s: .09 + R() * .12, vx: (R() - .5) * 1.6, vy: .9 + R() * 1.4, life: 1.1 + R() * .9, drag: 1, rot: (R() - .5) * .6, spin: (R() - .5), delay: R() * .3, c: T.set(R() < .5 ? '#ff5d73' : '#ff8fc0') }); }
  puff(p, n, c, s = .25, v = 1.4, dir = null) { for (let i = 0; i < n; i++) this.add(S.puff, p.x + (R() - .5) * s * .6, p.y + (R() - .5) * s * .6, p.z + (R() - .5) * s * .6, { s: s * (.5 + R() * .6), grow: s * (.9 + R()), vx: (dir ? dir.x * v : 0) + (R() - .5) * v, vy: (dir ? dir.y * v : 0) + (R() - .2) * v * .8, vz: (dir ? dir.z * v : 0) + (R() - .5) * v * .6, life: .7 + R() * .8, drag: 2.4, c: c || PASTEL[(R() * 7) | 0], a: .85, spin: (R() - .5) }); }
  dust(p, s = 1) { for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; this.add(S.puff, p.x + Math.cos(a) * .35 * s, p.y + .06, p.z + Math.sin(a) * .25 * s, { s: .07 * s, grow: .25 * s, vx: Math.cos(a) * 1.6, vz: Math.sin(a), vy: .3, life: .45, c: T.set('#fff6e4'), a: .6 }); } }
  splash(p, n = 18, v = 4, c = null, floor = -99) { for (let i = 0; i < n; i++) { const a = R() * TAU, u = .3 + R() * .7; this.add(S.drop, p.x, p.y, p.z, { s: .05 + R() * .08, vx: Math.cos(a) * v * .45 * u, vy: v * (.5 + R() * .6), vz: Math.sin(a) * v * .4 * u, g: 11, drag: .5, life: .7 + R() * .5, rot: 0, c: c || T.set('#9be6f7'), floor }); } }
  notes(p, n = 1, c = null) { for (let i = 0; i < n; i++) this.add(S.note, p.x + (R() - .5) * .2, p.y, p.z, { s: .17 + R() * .05, vx: (R() - .5) * .9, vy: 1.3 + R() * .6, life: 1.3, drag: .8, rot: (R() - .5) * .4, spin: (R() - .5), c: c || VIVID[(R() * 7) | 0] }); }
  zzz(p) { for (let i = 0; i < 3; i++) this.add(S.zed, p.x + .1 + i * .06, p.y + .1, p.z, { s: .07 + i * .035, vx: .22, vy: .42, life: 2, drag: .2, delay: i * .4, rot: -.2, spin: .1, c: T.set('#fff2b8') }); }
}
