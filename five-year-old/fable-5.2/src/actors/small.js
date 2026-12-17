// The little things: food, flowers, ducklings, butterflies, birds.
import * as THREE from 'three';
import { models, toyMaterial, part } from '../world/toy.js';
import { Face } from './face.js';
import { clamp, damp, dampAngle, lerp, Spring, groundY, TAU, backOut } from '../util.js';

let shared; export const bitMat = () => shared ??= toyMaterial({ rough: 0.35, env: 0.8, rim: 0.9 });

export class Food { // hangs on the tree until somebody is told to eat it
  constructor(g, type, x, y, z) { this.g = g; this.kind = 'food'; this.type = type; this.x = x; this.y = y; this.z = z; this.state = 'hang'; this.grow = 0; this.t = 0; this.rad = 0.48; this.pri = 1.5; this.sq = new Spring(0, 200, 9); this.seed = g.rng() * 9; this.on = true; this.ptr = null; }
  get cx() { return this.x; } get cy() { return this.y; } get cz() { return this.z; } get r() { return this.rad; }
  down(p) { this.g.did('food'); if (this.state === 'hang' || this.state === 'loose') { this.ptr = p; this.state = 'finger'; this.t = 0; this.sq.kick(6); this.g.say('pop', this, { pitch: 5 }); } else this.sq.kick(5); }
  drag() { return this.state === 'finger'; }
  up(p) { if (this.ptr !== p) return; this.ptr = null; if (this.state === 'finger') this.feed(p.moved ? { x: this.x, z: this.z } : null); }
  feed(near) { // fly to whoever is nearest, or to her favourite
    const g = this.g; const c = g.herd.filter(u => u.free); this.state = 'fly'; this.t = 0; this.sx = this.x; this.sy = this.y; this.sz = this.z; this.who = !c.length ? null : near ? c.sort((a, b) => Math.hypot(a.x - near.x) - Math.hypot(b.x - near.x))[0] : c.includes(g.lead) && !g.lead.food ? g.lead : c.sort((a, b) => Math.hypot(a.x - this.x, a.z - this.z) - Math.hypot(b.x - this.x, b.z - this.z))[0];
    if (this.who) { this.who.target = null; this.who.state = 'idle'; this.who.wait = 2; this.who.feel('happy', 0.9); this.who.lookCam = true; } g.say('whoosh', this, { gain: 0.35, pitch: 5 });
  }
  step(dt) {
    const g = this.g; this.t += dt; this.grow = Math.min(1, this.grow + dt * 1.6); this.sq.step(dt);
    if (this.state === 'finger' && this.ptr) { this.x = damp(this.x, this.ptr.wx, 20, dt); this.y = damp(this.y, Math.max(groundY(this.x, 1) + 0.3, this.ptr.wy), 20, dt); this.z = damp(this.z, 1, 8, dt); if (this.t > 6) { const p = this.ptr; this.ptr = null; p.target = null; this.feed(null); } }
    if (this.state === 'fly') { const u = this.who; if (!u || !(u.free)) { this.state = 'loose'; this.t = 0; return; } const f = clamp(this.t / 0.55), s = u.s; const tx = u.x + Math.sin(u.yaw) * 0.75 * s, ty = u.gy + u.m.hy * 0.86 * s, tz = u.z + Math.cos(u.yaw) * 0.75 * s; u.wait = 1; this.x = lerp(this.sx, tx, f); this.z = lerp(this.sz, tz, f); this.y = lerp(this.sy, ty, f) + Math.sin(f * Math.PI) * 1.3; g.fx.spark(this.x, this.y, this.z, Math.floor(this.t * 20), { s: 0.16, v: 0.4 }); if (f >= 1) { this.dead = true; u.eat(this.type); g.met(this.type); } }
    if (this.state === 'loose') { // bob in the air, try again
      this.y = damp(this.y, groundY(this.x, this.z) + 1.1 + Math.sin(this.t * 4) * 0.1, 3, dt); if (this.t > 0.9) { if (g.herd.some(u => u.free)) this.feed({ x: this.x, z: this.z }); else if (this.t > 9) { this.dead = true; g.fx.burst(this.x, this.y, this.z, 10, {}); } } }
  }
  draw(dt, T) { if (!this.mesh) { this.mesh = new THREE.Mesh(models[this.type].geo, bitMat()); this.mesh.castShadow = true; this.g.env.scene.add(this.mesh); } const m = this.mesh, q = clamp(this.sq.x, -0.4, 0.5); m.position.set(this.x, this.y, this.z); m.rotation.set(0.15, Math.sin(T * 0.8 + this.seed) * 0.5 + (this.state === 'fly' ? this.t * 12 : 0), Math.sin(T * 1.8 + this.seed) * 0.12); const s = backOut(this.grow) * (this.state === 'hang' ? 1.0 + Math.sin(T * 2.5 + this.seed) * 0.03 : 1.25) * 1.1; m.scale.set(s * (1 - q * 0.4), s * (1 + q), s * (1 - q * 0.4)); }
  gone() { if (this.mesh) this.g.env.scene.remove(this.mesh); }
}

const FL = ['flower_daisy', 'flower_tulip', 'flower_bell', 'flower_puff', 'flower_star'], NOTES = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84];
export class Flowers { // wherever she touches the ground, one comes up. They are also an instrument.
  constructor(g) { this.g = g; this.list = []; this.max = g.q?.low ? 70 : 110; this.i = 0; }
  sprout(x, z, type) { const g = this.g; const P = g.frog; if (z > 5.6 || z < -5) return null; if (P && Math.hypot((x - P.x) / 1.5, z - P.z) < P.pr * 1.05) { g.say('drip', { x, z: 0 }); g.frog.splash?.(); return null; } if (this.list.length >= this.max) { const o = this.list.shift(); o.t = 0; } const f = { x, z, type: type ?? Math.floor(g.rng() * FL.length), sp: new Spring(0, 150, 8), s: g.rng.range(0.85, 1.35), ry: g.rng() * TAU, t: 0, b: 0, midi: NOTES[clamp(Math.floor((x / (g.halfW(z) || 1) + 1) / 2 * NOTES.length), 0, NOTES.length - 1)] }; f.sp.target = 1; f.sp.kick(4); this.list.push(f); g.fx.burst(x, groundY(x, z) + 0.2, z, 4, { v: 1.2, s: 0.16 }); return f; }
  near(x, z, r = 0.42) { let best = null, bd = r; for (const f of this.list) { const d = Math.hypot(f.x - x, (f.z - z) * 0.7); if (d < bd) { bd = d; best = f; } } return best; }
  ring(f, quiet) { const g = this.g; f.sp.kick(7); f.b = 1; g.playToot(g.plan('flower', 0.15 + g.rng() * 0.2, { midi: f.midi }), f.x, quiet ? 0.4 : 0.8); g.fx.puff(f.x, groundY(f.x, f.z) + 0.15, f.z + 0.1, Math.floor(f.midi), { r: 0.09, life: 0.6, vy: 0.8 }); g.fx.bit('note', f.x, groundY(f.x, f.z) + 0.6, f.z, { vy: 1.6, g: -0.6, life: 1.1, s: 0.45, spin: 1.5, c: ['#ff6f9f', '#ffd23d', '#5fd0ff', '#9be36a'][f.midi % 4] }); }
  step(dt) { for (const f of this.list) { f.t += dt; f.sp.step(dt); f.b = Math.max(0, f.b - dt); } }
  build(sc) { this.im = FL.map(n => { const im = new THREE.InstancedMesh(models[n].geo, toyMaterial({ rough: 0.5, env: 0.5, snow: 0.6 }), this.max); im.frustumCulled = false; im.castShadow = !this.g.q.low; im.receiveShadow = true; im.count = 0; sc.add(im); return im; }); this.o = new THREE.Object3D(); }
  draw(dt, T) { const c = [0, 0, 0, 0, 0], o = this.o; for (const f of this.list) { const q = Math.max(0.001, f.sp.x), st = clamp(f.sp.v * 0.03, -0.4, 0.4); o.position.set(f.x, groundY(f.x, f.z) - 0.02, f.z); o.rotation.set(Math.sin(T * 1.6 + f.x) * 0.07, f.ry, Math.sin(T * 1.9 + f.z * 2) * 0.08 + Math.sin(f.b * 22) * f.b * 0.35); o.scale.set(q * f.s * (1 - st * 0.4), q * f.s * (1 + st), q * f.s * (1 - st * 0.4)); o.updateMatrix(); this.im[f.type].setMatrixAt(c[f.type]++, o.matrix); } this.im.forEach((m, i) => { m.count = c[i]; m.instanceMatrix.needsUpdate = true; }); }
}

export class Duck { // follows somebody about, quacking
  constructor(g, x, y, z, leader, i) { this.g = g; this.kind = 'duck'; this.x = x; this.h = Math.max(0, y - groundY(x, z)); this.z = z; this.vx = 0; this.vy = 3; this.leader = leader; this.i = i; this.rad = 0.4; this.pri = 1.3; this.on = true; this.life = 38 + i * 2; this.sq = new Spring(0, 220, 10); this.t = 0; this.yaw = 0; this.trail = []; this.plan = null; }
  get cx() { return this.x; } get cy() { return groundY(this.x, this.z) + this.h + 0.25; } get cz() { return this.z; } get r() { return this.rad; }
  down() { const g = this.g; g.did('duck'); this.sq.kick(7); this.vy = 4.2; this.h = Math.max(this.h, 0.01); g.playToot(g.plan('duck', 0.2 + g.rng() * 0.3, {}), this.x, 0.9); g.say('quack', this, { gain: 0.5 }); for (let i = 0; i < 4; i++) g.fx.puff(this.x, this.cy - 0.1, this.z - 0.2, '#fff05a', { r: 0.1, life: 0.7 }); g.onToot(this, 0.15, null); }
  up() {} drag() {}
  step(dt) { const g = this.g; this.t += dt; this.life -= dt; this.sq.step(dt); this.vy -= 14 * dt; this.h += this.vy * dt; if (this.h < 0) { if (this.vy < -3) this.sq.kick(-4); this.h = 0; this.vy = 0; }
    const L = this.leader; let tx, tz; if (this.life < 0) { tx = this.x > 0 ? 30 : -30; tz = this.z; if (Math.abs(this.x) > g.halfW(this.z) + 1) this.dead = true; } else { const a = L.yaw ?? 0; tx = L.x - Math.sin(a) * (0.9 + this.i * 0.42) * (L.s ?? 1); tz = L.z - Math.cos(a) * (0.5 + this.i * 0.25) + 0.15 * this.i; tz = clamp(tz, g.zMin, g.zMax + 1); }
    const dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz); if (d > 0.18) { const v = Math.min(2.6, d * 2); this.x += dx / d * v * dt; this.z += dz / d * v * dt; this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 8, dt); this.walk = 1; } else { this.walk = 0; this.yaw = dampAngle(this.yaw, 0.3, 3, dt); }
    if ((this.q = (this.q ?? g.rng.range(1, 6)) - dt) < 0) { this.q = g.rng.range(5, 12); if (g.phase !== 'night') g.say('quack', this, { gain: 0.18, pitch: this.i * 2 }); this.sq.kick(2); } }
  draw(dt, T) { if (!this.o) { this.o = new THREE.Group(); this.o.add(new THREE.Mesh(models.duck.geo, bitMat())); this.o.children[0].castShadow = true; this.face = new Face(models.duck.anchors, { eye: 0.035, mouth: 0.001, color: '#2a1538', cheeks: false }); this.face.mouthG && (this.face.mouthG.visible = false); this.o.add(this.face.root); this.g.env.scene.add(this.o); } const q = clamp(this.sq.x, -0.4, 0.5), s = 1.15 * Math.min(1, this.t * 5); this.o.position.set(this.x, groundY(this.x, this.z) + this.h, this.z); this.o.rotation.set(0, this.yaw, this.walk ? Math.sin(T * 14 + this.i) * 0.2 : 0); this.o.scale.set(s * (1 - q * 0.4), s * (1 + q), s * (1 - q * 0.4)); this.face.update(dt); }
  gone() { if (this.o) this.g.env.scene.remove(this.o); }
}

export class Butterfly { // tickle it
  constructor(g, i) { this.g = g; this.kind = 'butterfly'; this.i = i; this.x = g.rng.range(-3, 3); this.y = 2; this.z = 1; this.rad = 0.38; this.pri = 1.15; this.on = true; this.tx = 0; this.ty = 2; this.tz = 1; this.t = 0; this.w = 0; this.v = 1; this.tint = i; }
  get cx() { return this.x; } get cy() { return this.y; } get cz() { return this.z; } get r() { return this.rad; }
  down() { const g = this.g; g.did('butterfly'); this.v = 5; this.w = 0; g.playToot(g.plan('butterfly', 0.1, {}), this.x, 1); g.fx.burst(this.x, this.y, this.z, 8, { v: 1.8, s: 0.18 }); g.fx.puff(this.x, this.y - 0.1, this.z, this.i * 2, { r: 0.08, life: 0.6 }); if (g.rng.chance(0.4)) g.say('giggle', this, { gain: 0.35, pitch: 9 }); g.onToot(this, 0.05, null); }
  up() {} drag() {}
  step(dt) { const g = this.g; this.t += dt; this.w -= dt; this.v = damp(this.v, 1, 1, dt); if (this.w < 0) { this.w = g.rng.range(2, 5); const f = g.flowers.list, u = g.herd; if (g.phase === 'night') { this.ty = -3; } else if (f.length && g.rng.chance(0.6)) { const q = g.rng.pick(f); this.tx = q.x; this.tz = q.z; this.ty = groundY(q.x, q.z) + 0.7 * q.s; } else { this.tx = g.rng.range(-1, 1) * g.halfW(0) * 0.8; this.ty = g.rng.range(1.2, 3.2); this.tz = g.rng.range(-1, 2.5); } } const k = 0.9 * this.v; this.x = damp(this.x, this.tx, k, dt); this.y = damp(this.y, this.ty + Math.sin(this.t * 3) * 0.14, k, dt); this.z = damp(this.z, this.tz, k, dt); }
  draw(dt, T) { if (!this.o) { this.o = new THREE.Group(); this.o.add(new THREE.Mesh(models.butterfly_body.geo, bitMat())); const c = ['#ffffff', '#ffd9a0', '#c9f0ff'][this.i % 3]; const m = toyMaterial({ rough: 0.4, side: 2, color: c, glow: 0 }); this.wg = [1, -1].map(s => { const w = new THREE.Mesh(models.butterfly_wing.geo, m); w.scale.x = s; const at = models.butterfly_body.extra.at ?? [0.012, 0.042, 0.012]; w.position.set(s * at[0], at[1], at[2]); this.o.add(w); return w; }); this.g.env.scene.add(this.o); } this.o.position.set(this.x, this.y, this.z); this.o.rotation.set(-0.9, Math.sin(this.t * 0.7) * 1, 0); this.o.scale.setScalar(1.15); const f = 0.25 + Math.sin(this.t * 15 * Math.min(2, this.v)) * 0.95; this.wg[0].rotation.z = f; this.wg[1].rotation.z = -f; }
}

export class Birds { // scenery that panics
  constructor(g) { this.g = g; this.list = []; }
  add(x, y, z, n) { if (this.g.fx.off) return; for (let i = 0; i < n && this.list.length < 14; i++) this.list.push({ x, y, z, vx: (Math.random() < 0.5 ? -1 : 1) * (2 + Math.random() * 3), vy: 2 + Math.random() * 2, vz: 1 + Math.random(), t: 0, p: Math.random() * 9 }); this.g.say('tweet', { x }, { gain: 0.5 }); }
  draw(dt, T) { if (!this.im && models.bird) { this.im = new THREE.InstancedMesh(models.bird.geo, bitMat(), 14); this.im.frustumCulled = false; this.g.env.scene.add(this.im); this.o = new THREE.Object3D(); } if (!this.im) return; let n = 0; this.list = this.list.filter(b => (b.t += dt) < 5); for (const b of this.list) { b.x += b.vx * dt; b.y += (b.vy + Math.sin(b.t * 9 + b.p) * 1.2) * dt; b.vy *= Math.exp(-dt * 0.4); b.z += b.vz * dt * 0.5; this.o.position.set(b.x, b.y, b.z); this.o.rotation.set(0, b.vx > 0 ? 1.4 : -1.4, Math.sin(b.t * 18 + b.p) * 0.3); const f = Math.sin(b.t * 24 + b.p); this.o.scale.set(1.4 * (1 + f * 0.2), 1.4 * (1 - f * 0.2), 1.4); this.o.updateMatrix(); this.im.setMatrixAt(n++, this.o.matrix); } this.im.count = n; this.im.instanceMatrix.needsUpdate = true; }
}
