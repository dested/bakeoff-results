// Soap bubbles: the currency of the whole world. Anything she can have arrives in one.
import * as THREE from 'three';
import { ENV } from './toy.js';
import { clamp, TAU } from '../core/util.js';

const CAP = 170;
export class Bubbles {
  constructor(game, scene) {
    this.game = game; this.list = []; this.scene = scene;
    const s = new THREE.SphereGeometry(1, 26, 18), g = this.geo = new THREE.InstancedBufferGeometry(); g.index = s.index; g.attributes.position = s.attributes.position;
    this.ib = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); this.ic = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); this.ib.setUsage(THREE.DynamicDrawUsage); this.ic.setUsage(THREE.DynamicDrawUsage); g.setAttribute('ib', this.ib); g.setAttribute('ic', this.ic);
    const m = new THREE.ShaderMaterial({ uniforms: { uTime: ENV.uTime, uAmbTop: ENV.uAmbTop, uFaceSun: ENV.uFaceSun }, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 ib, ic; varying vec3 vN, vV, vO; varying vec4 vC; uniform float uTime;
void main(){ vec3 p = position; float t = uTime*3. + ic.x*40.; float w = ic.w;
  p *= 1. + w*(.10*sin(t*1.7 + p.y*3.) + .08*sin(t*2.3 + p.x*3. + 1.)) + .012*sin(t*.7+p.y*4.+p.x*2.);
  p.y *= 1. + w*.12*sin(t*2.); vO = position; vC = ic; vec4 mv = viewMatrix*vec4(ib.xyz + p*ib.w, 1.); vN = normalize((viewMatrix*vec4(position,0.)).xyz); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 vN, vV, vO; varying vec4 vC; uniform float uTime; uniform vec3 uAmbTop, uFaceSun;
void main(){ vec3 N = normalize(vN); float c = clamp(dot(N, normalize(vV)), 0., 1.), f = 1.-c; float s = vC.x*9.;
  float sw = sin(vO.y*4.+s+sin(vO.x*3.+uTime*.6+s)*1.3+uTime*.35)*.5 + sin(vO.x*5.-vO.z*3.+uTime*.4)*.25;
  vec3 film = .5+.5*cos(6.2831*(f*1.35 + sw*.30 + vC.y + vec3(0.,.33,.67)));
  vec3 lum = clamp(uAmbTop*.7+uFaceSun*.35, 0., 1.15);
  float rim = pow(f, 2.2); float a = .05 + rim*.80 + .05*sw;
  vec3 col = mix(vec3(1.), film, .62 + .25*f)*(.72+.5*rim)*lum;
  vec3 L1 = normalize(vec3(-.48,.62,.62)); vec3 q = N - L1; float bx = max(abs(dot(q, normalize(vec3(.8,.6,0.)))), abs(dot(q, normalize(vec3(-.5,.65,.5))))*.75);
  float hi = smoothstep(.22,.16,bx)*.92; float hi2 = smoothstep(.955,.985,dot(N, normalize(vec3(.50,-.60,.62))))*.5; float arc = smoothstep(.55,.85,dot(normalize(N.xy+1e-4), vec2(.62,-.78)))*smoothstep(.45,.75,f)*smoothstep(1.,.82,f)*.45;
  vec3 o = col*a + vec3(1.)*(hi+hi2+arc)*(.55+.45*lum.b); float al = clamp(a*.55 + hi*.8 + hi2*.4 + arc*.3, 0., 1.);
  gl_FragColor = vec4(o, al)*vC.z; // no colour conversion here: premultiplied film must add the same light with or without the glow pass
}` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; scene.add(this.mesh);
  }
  // opts: r, vel, hue, content (Object3D), onPop(b), life, anchor()->Vector3, tap:false for pure decoration, prize
  add(pos, o = {}) {
    if (this.list.length >= CAP - 8) { const i = this.list.findIndex((b) => !b.keep); if (i >= 0) this.remove(this.list[i]); else return null; }
    const R = this.game.rng, b = { pos: pos.clone(), vel: o.vel ? o.vel.clone() : new THREE.Vector3(), r: o.r || .2, r0: 0, seed: R.next(), hue: o.hue ?? R.next(), wob: 1, age: 0, life: o.life ?? 9 + R.next() * 5, content: o.content || null, onPop: o.onPop, anchor: o.anchor || null, keep: !!o.keep, tap: o.tap !== false, rise: o.rise ?? .45, sway: R.next() * TAU, alpha: 1, kind: o.kind || '', spin: o.spin ?? .7, tilt: o.tilt || 0, big: o.big, grow: o.grow ?? 7, cs: o.cs || 1, floor: o.floor, gold: o.gold || 0, path: o.path || null, wiggle: 0 };
    if (b.content) { b.content.position.copy(b.pos); b.content.scale.setScalar(.001); this.scene.add(b.content); }
    this.list.push(b); return b;
  }
  remove(b) { const i = this.list.indexOf(b); if (i >= 0) this.list.splice(i, 1); b.dead = true; if (b.content && !b.taken) b.content.removeFromParent(); }
  pop(b, { quiet = false, gain = 1 } = {}) {
    if (b.dead) return; const G = this.game; this.remove(b);
    if (!quiet) G.sound.play(b.r > .9 ? 'bigpop' : 'pop', { pitch: clamp(1.35 - b.r * .55, .7, 1.5), gain: .8 * gain, pan: G.pan(b.pos) });
    G.fx.burst(b.pos, b.r, b.hue);
    if (b.onPop) b.onPop(b);
  }
  clear(all = false) { for (const b of this.list.slice()) if (all || !b.keep) this.remove(b); }
  step(dt) {
    const G = this.game, t = G.time, top = G.view.y1 + 1.2;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i]; b.age += dt; b.r0 += (b.r - b.r0) * Math.min(1, b.grow * dt); b.wob += (.18 - b.wob) * Math.min(1, 2.6 * dt); b.wiggle = Math.max(0, b.wiggle - dt);
      if (b.path) b.path(b, dt);
      else if (b.anchor) { const a = b.anchor(b), k = 1 - Math.exp(-dt * 2.6); b.pos.x += (a.x + Math.sin(t * .7 + b.sway) * .08 - b.pos.x) * k; b.pos.y += (a.y + Math.sin(t * 1.1 + b.sway * 2) * .10 - b.pos.y) * k; b.pos.z += (a.z - b.pos.z) * k; }
      else { const q = Math.exp(-dt * 1.5); b.vel.x = b.vel.x * q + Math.sin(t * .9 + b.sway) * .22 * dt; b.vel.z *= q; b.vel.y = b.vel.y * q + b.rise * dt * 1.5; b.pos.addScaledVector(b.vel, dt); if (b.pos.y < b.r + (b.floor ?? .05)) { b.pos.y = b.r + (b.floor ?? .05); b.vel.y = Math.abs(b.vel.y) * .4; } }
      if (!b.keep && (b.age > b.life || b.pos.y > top + b.r)) { if (b.pos.y > top) this.remove(b); else this.pop(b, { gain: .25 }); continue; }
      if (b.content && !G.fast) { const c = b.content; c.position.copy(b.pos); const k = b.r0 / b.r * b.cs * (1 + Math.max(0, Math.sin(b.wiggle * 22)) * .14 * Math.min(1, b.wiggle * 3)); c.scale.setScalar(Math.max(k, .001)); c.rotation.set(b.tilt, b.spinFixed ?? Math.sin(t * b.spin + b.sway) * .6, Math.sin(t * .9 + b.sway) * .12); }
    }
  }
  draw() {
    const l = this.list, cam = this.game.camera.position, n = Math.min(l.length, CAP); if (n > 1) { for (const b of l) b.zz = b.pos.distanceToSquared(cam); l.sort((a, b) => b.zz - a.zz); }
    for (let i = 0; i < n; i++) { const b = l[i], w = 1 + (b.wiggle > 0 ? Math.sin(b.wiggle * 22) * .06 : 0); this.ib.setXYZW(i, b.pos.x, b.pos.y, b.pos.z, Math.max(b.r0 * w, .0001)); this.ic.setXYZW(i, b.seed, b.hue, b.alpha, b.wob + (b.wiggle > 0 ? .5 : 0)); }
    this.geo.instanceCount = n; this.ib.needsUpdate = this.ic.needsUpdate = true;
  }
}
