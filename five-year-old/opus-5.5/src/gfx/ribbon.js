// Rainbows: a ribbon of seven bands that can trail behind a finger, a flying unicorn,
// or grow across the sky.
import * as THREE from 'three';
import { ENV } from './toy.js';
const N = 90;
export class Ribbon {
  constructor(scene, { width = .5, life = 3, face = null, spacing = .12 } = {}) {
    this.pts = []; this.width = width; this.life = life; this.spacing = spacing; this.alpha = 1; this.hold = false;
    const g = this.geo = new THREE.BufferGeometry(); this.P = new THREE.BufferAttribute(new Float32Array(N * 2 * 3), 3); this.Q = new THREE.BufferAttribute(new Float32Array(N * 2 * 4), 4); this.P.setUsage(THREE.DynamicDrawUsage); this.Q.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.P); g.setAttribute('q', this.Q); const I = []; for (let i = 0; i < N - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(I);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: ENV.uTime, uA: { value: 1 }, uAmbTop: ENV.uAmbTop, uFaceSun: ENV.uFaceSun, uSolid: { value: .88 } },
      vertexShader: `attribute vec4 q; varying vec4 vQ; void main(){ vQ = q; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec4 vQ; uniform float uTime, uA, uSolid; uniform vec3 uAmbTop, uFaceSun;
vec3 band(float i){ return i<.5?vec3(1.,.11,.17): i<1.5?vec3(1.,.33,.05): i<2.5?vec3(1.,.68,.07): i<3.5?vec3(.12,.66,.20): i<4.5?vec3(.05,.53,.86): i<5.5?vec3(.20,.23,.91): vec3(.54,.17,.85); }
void main(){ float v = vQ.x*7., i = floor(v), f = fract(v), aa = fwidth(v); vec3 c = mix(band(i), band(min(i+1.,6.)), smoothstep(1.-aa,1.,f)); c = mix(c, vec3(1.), .14 + .16*smoothstep(.5,.0,abs(f-.35)));
  float sh = sin(vQ.y*2.4 - uTime*5.)*.5+.5; c += vec3(.16)*pow(sh,6.); float sp = fract(sin(dot(floor(vec2(vQ.y*7., v*1.5)), vec2(12.9,78.2)))*43758.5); c += vec3(1.)*step(.965,sp)*(.5+.5*sin(uTime*7.+sp*400.))*.6;
  float e = smoothstep(0.,.03+aa*.1,vQ.x)*smoothstep(1.,.97-aa*.1,vQ.x); c *= clamp(uAmbTop*.8+uFaceSun*.45,.35,1.12);
  float a = e*vQ.z*uA*uSolid; if (a<.004) discard; gl_FragColor = vec4(c, a);
  #include <colorspace_fragment>
}` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh); g.setDrawRange(0, 0); this.len = 0;
  }
  push(p) { const l = this.pts[this.pts.length - 1]; if (l) { const d = l.p.distanceTo(p); if (d < this.spacing) return false; this.len += d; } this.pts.push({ p: p.clone(), t: 0, s: this.len }); if (this.pts.length > N) this.pts.shift(); return true; }
  step(dt) { if (!this.hold) for (const q of this.pts) q.t += dt; while (this.pts.length && this.pts[0].t > this.life) this.pts.shift(); }
  // flat: ribbon lies in the screen plane
  draw(cam) {
    const n = this.pts.length; this.mat.uniforms.uA.value = this.alpha; if (n < 2) { this.geo.setDrawRange(0, 0); return; }
    for (let i = 0; i < n; i++) { const a = this.pts[Math.max(0, i - 1)].p, b = this.pts[Math.min(n - 1, i + 1)].p, q = this.pts[i]; let tx = b.x - a.x, ty = b.y - a.y; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      const fade = this.hold ? 1 : Math.min(1, (this.life - q.t) * 1.6), tip = Math.min(1, (n - 1 - i) / 2.5 + .25), w = this.width * (.35 + .65 * fade) * (this.hold ? 1 : tip), nx = -ty * w * .5, ny = tx * w * .5; const sg = this.flip ? -1 : 1;
      this.P.setXYZ(i * 2, q.p.x + nx * sg, q.p.y + ny * sg, q.p.z); this.P.setXYZ(i * 2 + 1, q.p.x - nx * sg, q.p.y - ny * sg, q.p.z); const al = this.hold ? 1 : fade * Math.min(1, (n - 1 - i) / 2); this.Q.setXYZW(i * 2, 0, q.s, al, 0); this.Q.setXYZW(i * 2 + 1, 1, q.s, al, 0); }
    this.geo.setDrawRange(0, (n - 1) * 6); this.P.needsUpdate = this.Q.needsUpdate = true;
  }
  clear() { this.pts.length = 0; }
  dispose() { this.mesh.removeFromParent(); this.geo.dispose(); this.mat.dispose(); }
}
