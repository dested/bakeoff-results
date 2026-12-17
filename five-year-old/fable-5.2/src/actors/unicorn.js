// A unicorn: what it does (simulated, no drawing) and how it looks doing it.
import * as THREE from 'three';
import { models, toyMaterial, mood } from '../world/toy.js';
import { Face } from './face.js';
import { UNICORNS, BONES } from '../sculpt/unicorn.js';
import { tootLevel } from '../audio/index.js';
import { clamp, damp, dampAngle, lerp, smooth, Spring, groundY, TAU, easeInOut, backOut } from '../util.js';

const B = Object.fromEntries(BONES.map((n, i) => [n, i]));
const PARENT = { belly: 'spine', neck: 'spine', head: 'neck', earL: 'head', earR: 'head', legFL: 'spine', legFR: 'spine', legBL: 'spine', legBR: 'spine', tail0: 'spine', tail1: 'tail0', tail2: 'tail1', tail3: 'tail2', mane: 'head', lock: 'head' };
export const FOOD_TINT = { strawberry: '#ff7fa8', chilli: '#ff2a1a', lolly: '#7fd4ff', lemon: '#fff04a', cheese: '#a8d84a', cake: '#ffb3e0', blueberry: '#5a6bff', mushroom: '#ff6a5a', popcorn: '#ffd98a' };

export class Unicorn {
  constructor(name, game) {
    this.kind = 'unicorn'; this.name = name; this.voice = name; this.g = game; this.spec = UNICORNS[name]; const m = models['uni:' + name].meta; this.m = m; this.size = m.size;
    this.x = 0; this.z = 0; this.y = 0; this.vx = this.vy = this.vz = 0; this.yaw = 0.4; this.tilt = 0; this.spin = 0; this.state = 'idle'; this.t = 0; this.wait = 1; this.speed = 0;
    this.puff = new Spring(0, 160, 15); this.sq = new Spring(0, 260, 13); this.big = new Spring(1, 60, 8); this.jolt = new Spring(0, 300, 16);
    this.ptr = null; this.holdT = 0; this.taps = 0; this.lastTap = -9; this.food = null; this.foodT = 0; this.tint = 0; this.tintC = '#ffffff'; this.emote = null; this.emoteT = 0; this.plan = null; this.planT = 0; this.burstI = 0; this.sinceToot = 9;
    this.hat = null; this.asleep = false; this.tired = 0; this.target = null; this.home = [0, 0]; this.floaty = 0; this.giantT = 0; this.shiver = 0; this.stars = 0; this.lead = false; this.seed = game.rng() * 99; this.dance = 0; this.phase = 0;
  }
  // ── where things are ──────────────────────────────────────────────
  get s() { return this.size * this.big.x; }
  get gy() { return groundY(this.x, this.z); }
  get cx() { return this.x; } get cy() { return this.gy + this.y + (this.m.by + 0.18) * this.s; } get cz() { return this.z; }
  get r() { return (this.state === 'sleep' ? 0.8 : 0.92 + this.puff.x * 0.3) * Math.max(0.8, this.s); }
  bum() { // where it comes out
    const s = this.s, d = 0.62 * Math.sqrt(this.m.fat) * (1 + this.puff.x * 0.5) * s, c = Math.cos(this.tilt), q = Math.sin(this.tilt); const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw); const lx = -fx * d, ly = 0.02;
    return [this.x + lx * c - ly * q, this.gy + this.y + this.m.by * s + lx * q + ly * c, this.z - fz * d];
  }
  go(x, z, speed = 2.2) { if (!this.free) return; const b = this.g.bounds(z); this.target = [clamp(x, -b, b), clamp(z, this.g.zMin, this.g.zMax), speed]; this.state = 'walk'; this.t = 0; }
  get free() { return this.state === 'idle' || this.state === 'walk'; }
  get busy() { return !this.free; }
  feel(e, t = 1.4) { this.emote = e; this.emoteT = t; }

  // ── being touched ────────────────────────────────────────────────
  down(p) {
    const g = this.g; g.lead = this; g.did(this.name); if (this.ptr && this.ptr !== p && this.ptr.target === this) this.ptr.target = null;
    if (this.state === 'bubble') { g.popBubble(this.inBubble, true); return; }
    if (g.phase === 'bed' && !this.asleep && this.free) { this.lieDown(); return; }
    if (this.asleep) { this.ptr = p; this.holdT = 0; this.sq.kick(-2.5); g.audio.inflateStart(this.voice, 'sleepy', g.pan(this.x)); return; }
    if (this.state === 'balloon') { this.deflate(); return; }
    if (this.state === 'faint') { this.state = 'air'; this.vy = 3; this.spin = 0; this.feel('laugh', 1.5); g.say('giggle', this); this.sq.kick(4); return; }
    if (this.state === 'fly' || this.state === 'lift') { this.sq.kick(6); this.spin += 3; g.say('whistleUp', this, { gain: 0.5 }); g.fx.burst(this.x, this.cy, this.z, 14, { v: 3, s: 0.3 }); return; }
    this.ptr = p; this.holdT = 0; this.sq.kick(-4.5); this.state = 'held'; this.t = 0; this.vy = 0; this.target = null; this.plan = null; this.demo = false;
    g.audio.inflateStart(this.voice, this.voice, g.pan(this.x)); g.say('squish', this, { gain: 0.5, pitch: this.size < 0.8 ? 7 : this.size > 1.1 ? -5 : 0 });
    this.cheeky();
  }
  cheeky() { const d = this.x > (this.g.camX ?? 0) + 0.3 ? 1 : this.x < -0.3 ? -1 : Math.sin(this.yaw) >= 0 ? 1 : -1; this.yawT = d * (Math.PI / 2 + 0.42); this.side = d; } // face outwards so the bum is on show... towards the middle
  drag(p) { if (this.asleep) { this.sq.kick(3); return true; } if (this.state === 'held') { this.state = 'carried'; this.t = 0; this.g.say('whistleUp', this, { gain: 0.35 }); return true; } }
  up(p) {
    if (this.ptr !== p) return; this.ptr = null; const g = this.g; g.audio.inflateStop(this.voice); const h = this.holdT;
    if (this.asleep) { this.sleepToot(h); return; }
    if (this.state !== 'held' && this.state !== 'carried') return;
    let size; if (h < 0.28) { if (g.time - this.lastTap > 4) this.taps = 0; this.taps++; this.lastTap = g.time; size = this.taps % 7 === 0 ? 0.95 : clamp(0.16 + this.taps % 7 * 0.075 + g.rng() * 0.14); } else size = clamp(0.3 + h * 0.3 + g.rng() * 0.05);
    if (this.state === 'carried') { const v = Math.hypot(p.wvx, p.wvy); this.vx = clamp(p.wvx * 0.6, -7, 7); this.vy = clamp(p.wvy * 0.6, -2, 8); this.vz = 0; this.spin = clamp(-this.vx * 0.9, -6, 6); this.state = 'air'; this.toot(Math.min(size, 0.7), { keep: true }); if (v > 5) g.say('whoosh', this, { gain: 0.5 }); return; }
    this.toot(size);
  }
  toot(size, { food, keep, midi, quiet } = {}) {
    const g = this.g; food = food ?? (this.food && this.foodT <= 0.3 ? this.food : null); if (this.food && !food && size > 0.2) food = this.food;
    if (food) { this.food = null; this.usedFood = food; size = Math.max(size, { cheese: 0.7, chilli: 1, blueberry: 0.6, mushroom: 0.8, cake: 0.75 }[food] ?? 0.65); } else this.usedFood = null;
    if (this.big.target > 1.5) size = Math.max(size, 0.75);
    this.plan = g.plan(this.voice, size, { food, midi }); this.planT = 0; this.burstI = 0; this.sinceToot = 0; this.puffFrom = this.puff.x; this.tootSize = size; this.emitT = 0; this.bubT = 0.05;
    g.playToot(this.plan, this.x, quiet ? 0.6 : 1); this.yawT ??= this.yaw; if (!keep && !this.side) this.cheeky();
    if (food === 'blueberry') { this.state = 'balloon'; this.t = 0; this.puff.target = 1.15; this.vy = 0; }
    else if (!keep && size > 0.78 && food !== 'cheese' && food !== 'cake' && food !== 'lemon' && food !== 'popcorn' && food !== 'mushroom' && (this.name !== 'tuba' || food === 'chilli')) this.launch(size, food);
    else if (!keep) { this.state = 'toot'; this.t = 0; this.vy = food ? 2.2 : 1.5 + size * 3.2; if (this.name === 'tuba') this.vy *= 0.45; }
    this.sq.kick(5 + size * 5); g.onToot(this, size, food);
  }
  sing(i, dur) { // one note of the tune. the sound itself comes from the tune
    if (this.asleep || this.state === 'bubble' || this.state === 'lift') return; if (this.state === 'balloon') this.puff.target = 0; this.state = 'toot'; this.t = 0; this.side = this.x > 0 ? 1 : -1; this.yawT = this.side * (Math.PI / 2 + 0.35); this.vy = Math.max(this.vy, 0) * 0.4 + 2.6; this.plan = { dur, bursts: [{ t: 0, len: dur, amp: 0.8 }, { t: dur * 0.5, len: dur, amp: 0.4 }] }; this.planT = 0; this.burstI = i % 7 && 0; this.tootSize = 0.45; this.usedFood = null; this.puffFrom = 0.25; this.puff.x = 0.3; this.sinceToot = 0; this.emitT = 0; this.bubT = 0.1; this.sq.kick(6); this.g.fx.bit('note', this.x, this.cy + 0.8 * this.s, this.z, { vy: 2.2, g: -0.8, life: 1.4, s: 0.8, spin: 1.5, c: ['#ff6f9f', '#ffd23d', '#5fd0ff', '#9be36a', '#c47bff'][i % 5] });
  }
  sleepToot(h) { const g = this.g; const size = clamp(0.12 + h * 0.2, 0, 0.5); this.plan = g.plan('sleepy', size, {}); this.planT = 0; this.burstI = 0; this.emitT = 0; this.bubT = 0.1; this.tootSize = size * 0.6; this.usedFood = null; this.puffFrom = this.puff.x; g.playToot(this.plan, this.x, 0.7); this.sq.kick(3); g.onToot(this, size * 0.4, null, true); }
  launch(size, food) { // off into the sky, round the loop and back
    const g = this.g, d = this.side || 1, W = g.halfW(-3) * 0.95, T = g.skyTop; const x = this.x, z = this.z, y0 = this.gy; this.state = 'fly'; this.t = 0; this.flyT = food === 'chilli' ? 4.6 : clamp(this.plan.dur + 1.1, 2.7, 3.8);
    const P = [[x, y0 + this.y, z], [x + d * 1.3, y0 + 1.3, z - 0.3], [d * W * 0.72, T * 0.5, -2]]; const L = (cx, cy, R, n0, n1) => { for (let i = n0; i <= n1; i++) { const a = -Math.PI / 2 + i / 6 * TAU; P.push([cx - d * -Math.cos(a) * R * 1, cy + Math.sin(a) * R, -3 - i * 0.12]); } };
    if (food === 'chilli') { P.push([d * W * 0.3, T * 0.88, -3]); P.push([-d * W * 0.6, T * 0.8, -3]); P.push([-d * W * 0.8, T * 0.45, -2.5]); L(0, T * 0.62, T * 0.2, 0, 6); P.push([d * W * 0.7, T * 0.6, -3]); }
    else { P.push([d * W * 0.55, T * 0.85, -3]); P.push([d * W * 0.1, T * 0.72, -3]); P.push([0, T * 0.5, -3.1], [-d * W * 0.22, T * 0.52, -3.2], [-d * W * 0.26, T * 0.74, -3.3], [-d * W * 0.05, T * 0.86, -3.3]); P.push([-d * W * 0.0, T * 0.8, -2.6]); }
    P.push([x - d * 0.4, Math.max(T * 0.62, y0 + 3), z * 0.6], [x, y0 + 2.2, z]); this.path = new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(...p)), false, 'centripetal'); this.path.arcLengthDivisions = 40; this.vel = new THREE.Vector3(d, 1, 0);
  }
  deflate() { this.toot(0.95, { food: null }); this.puff.target = 0; this.state = 'fly'; this.plan = this.g.plan(this.voice, 0.9, { food: 'blueberry' }); this.g.playToot(this.plan, this.x, 1); this.launch(1); const p = this.path.points, r = this.g.rng; for (let i = 1; i < p.length - 2; i++) { p[i].x += r.range(-1.4, 1.4); p[i].y = Math.max(1.2, p[i].y + r.range(-1.3, 0.8)); } p[0].set(this.x, this.gy + this.y, this.z); this.path.updateArcLengths(); this.wobbly = true; }
  eat(food) {
    const g = this.g; this.food = food; this.foodT = 2.0; this.state = 'eat'; this.t = 0; this.eatN = 0; this.tintC = FOOD_TINT[food]; this.yawT = (this.x > 0 ? -1 : 1) * 0.55; this.vx = this.vy = 0;
  }
  lieDown() { const g = this.g; g.audio.inflateStop(this.voice); if (this.ptr?.target === this) this.ptr.target = null; this.puff.target = 0; this.asleep = true; this.g.after(0.6, () => this.asleep && this.setHat(this.hat)); this.state = 'sleep'; this.t = 0; this.target = null; this.ptr = null; this.food = null; this.giantT = 0; this.big.target = 1; this.yawT = (this.x > 0 ? -1 : 1) * 0.75; g.say('yawn', this); g.say('blanket', this, { delay: 0.75 }); g.onSleep(this); }
  wake(loud = true) { this.asleep = false; this.setHat(this.hat); this.state = 'idle'; this.t = 0; this.wait = 1; this.tired = 0; this.feel('shock', 0.8); this.vy = 3; this.state = 'air'; this.sq.kick(6); if (loud) this.g.say('gasp', this); }
  faint(delay = 0) { if (!this.free && this.state !== 'toot') return; this.later(delay, () => { if (!this.free) return; this.state = 'faint'; this.t = 0; this.side = this.x > 0 ? 1 : -1; this.g.say('faint', this, { gain: 0.7 }); }); }
  later(d, fn) { this.g.after(d, fn); }

  // ── one step of life ─────────────────────────────────────────────
  step(dt) {
    const g = this.g, r = g.rng; this.t += dt; this.sinceToot += dt; this.emoteT -= dt; if (this.emoteT < 0) this.emote = null; this.dance = Math.max(0, this.dance - dt); this.shiver = Math.max(0, this.shiver - dt); this.stars = Math.max(0, this.stars - dt);
    if (this.giantT > 0 && (this.giantT -= dt) <= 0) { this.big.target = 1; g.say('whistleDown', this); }
    let sp = 0;
    switch (this.state) {
      case 'idle': {
        this.vx = this.vz = 0; this.wait -= dt; this.side = 0; if (this.wait <= 0) this.think();
        if (this.lookCam || this.emote || this.dance > 0) this.yawT = dampAngle(this.yawT ?? this.yaw, (this.x > 0 ? -1 : 1) * 0.45, 4, dt); break;
      }
      case 'walk': {
        const [tx, tz, v] = this.target ?? [this.x, this.z, 1]; const dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz); if (d < 0.12 || this.t > 9) { this.state = 'idle'; this.wait = r.range(0.8, 2.6); this.target = null; const a = this.arrive; this.arrive = null; a && a(); break; }
        const k = Math.min(1, d / 0.7 + 0.25); this.yawT = Math.atan2(dx, dz); const q = v * k * (this.name === 'rocket' ? 1.4 : this.name === 'tuba' ? 0.75 : 1); this.x += dx / d * q * dt; this.z += dz / d * q * dt; sp = q; break;
      }
      case 'held': case 'carried': {
        this.holdT += dt; const a = clamp((this.holdT - 0.12) / 2.5); this.puff.target = 0.1 + a * 1.0; g.audio.inflateSet(this.voice, a, g.pan(this.x));
        if (this.state === 'carried' && this.ptr) { const p = this.ptr, gy = this.gy; const tx = clamp(p.wx, -g.halfW(this.z), g.halfW(this.z)), ty = Math.max(0, p.wy - gy - 0.75 * this.s); const ox = this.x; this.x = damp(this.x, tx, 16, dt); this.y = damp(this.y, ty, 16, dt); this.tilt = damp(this.tilt, clamp((ox - this.x) / dt * 0.09, -0.9, 0.9), 8, dt); }
        else this.y = damp(this.y, 0, 12, dt);
        if (this.holdT > 3.3) { const p = this.ptr; this.ptr = null; g.audio.inflateStop(this.voice); this.side ||= 1; this.toot(1); if (p) p.target = null; } break;
      }
      case 'toot': { this.puffDown(); this.vy -= 11 * dt; this.y += this.vy * dt; if (this.y <= 0) { if (this.vy < -2) { this.sq.kick(-this.vy * -1.6); this.sq.kick(-3); } this.y = 0; this.vy = 0; } if (this.planT > this.plan.dur && this.y <= 0) this.afterToot(); break; }
      case 'fly': {
        this.puffDown(); const u = easeInOut(clamp(this.t / this.flyT)) * 0.4 + clamp(this.t / this.flyT) * 0.6; const p = this.path.getPoint(u), q = this.path.getPoint(Math.min(1, u + 0.01)); const d = this.side || 1; this.x = p.x; this.z = p.z; this.y = p.y - this.gy; let a = Math.atan2((q.y - p.y) * d, (q.x - p.x) * d); let da = (a - this.tilt) % TAU; if (da > Math.PI) da -= TAU; if (da < -Math.PI) da += TAU; this.tilt += da * Math.min(1, dt * 14); this.yawT = d * Math.PI / 2;
        if (this.t >= this.flyT) { this.state = 'air'; this.vx = 0; this.vy = -3; this.vz = 0; this.spin = 0; this.big.x *= 1; this.wobbly = false; g.say('whistleDown', this, { gain: 0.4 }); } break;
      }
      case 'air': {
        this.puffDown(); this.vy -= 13 * dt; this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt; this.tilt += this.spin * dt; const w = g.halfW(this.z) - 0.3; if (Math.abs(this.x) > w) { this.x = Math.sign(this.x) * w; this.vx *= -0.7; this.spin *= -1; g.say('boing', this, { gain: 0.5 }); }
        if (this.y <= 0) { this.y = 0; const v = -this.vy; this.sq.kick(-Math.min(12, v * 1.9)); g.blast(this.x, this.z, clamp(v * 0.09 * this.s, 0, 0.9)); if (v > 3.2) { this.vy = v * (this.name === 'tuba' ? 0.18 : 0.42); this.vx *= 0.6; g.say(v > 6 ? 'boing' : 'thud', this, { gain: clamp(v / 9), pitch: this.size < 0.8 ? 6 : this.size > 1.1 ? -6 : 0 }); if (v > 6) { this.stars = 1.2; g.fx.burst(this.x, this.gy + 0.2, this.z, 10, { v: 3 }); if (this.size > 1.1) g.quake(0.5); } } else { this.vy = this.vx = this.spin = 0; this.state = 'idle'; this.wait = 0.9; this.yawT = (this.x > 0 ? -1 : 1) * 0.5; if (this.sinceToot < 8) this.afterToot(); } }
        break;
      }
      case 'eat': {
        const n = Math.floor((this.t - 0.1) / 0.24); if (n > this.eatN && n <= 4) { this.eatN = n; g.say(n < 4 ? 'chomp' : 'gulp', this, { gain: 0.8 }); this.sq.kick(n < 4 ? 1.6 : 3); this.chewing = 0.24; if (n < 4) for (let i = 0; i < 4; i++) g.fx.spark(this.x + Math.sin(this.yaw) * 0.6 * this.s, this.gy + this.m.hy * 0.8 * this.s, this.z + Math.cos(this.yaw) * 0.6 * this.s, this.tintC, { v: 1.2, s: 0.14, g: -4 }); }
        if (n >= 5) { this.foodT -= dt; this.tint = Math.min(1, this.tint + dt * 1.2); this.puff.target = 0.25 + 0.22 * Math.sin(this.t * 13) * (this.t > 1.6 ? 1 : 0.3) + (this.t - 1.2) * 0.22; if (!this.rumbled) { this.rumbled = true; g.say('rumble', this); } if (this.t > 2.7) { this.rumbled = false; this.cheeky(); this.yaw = dampAngle(this.yaw, this.yawT, 20, dt); this.toot(0.6); } } break;
      }
      case 'balloon': { this.puff.target = 1.25; const ty = Math.min(g.skyTop * 0.5, 3.4); this.y = damp(this.y, ty + Math.sin(this.t * 1.6) * 0.25, 0.9, dt); this.tilt = Math.sin(this.t * 1.1) * 0.22; this.x = clamp(this.x + Math.sin(this.t * 0.5 + this.seed) * 0.35 * dt, -g.halfW(this.z) + 1, g.halfW(this.z) - 1); this.yawT = (this.yawT ?? 0) + dt * 0.35; if (this.t > 9) this.deflate(); break; }
      case 'bubble': { const b = this.inBubble; if (!b || b.dead) { this.state = 'air'; this.vy = 0.5; this.inBubble = null; break; } this.x = b.x; this.z = b.z; this.y = b.y - this.gy - 0.75 * this.s; this.tilt = Math.sin(this.t * 1.3) * 0.5; this.yawT = Math.sin(this.t * 0.6) * 1.2; break; }
      case 'lift': break; // the ufo has us
      case 'faint': { this.vx = 0; this.y = damp(this.y, -(this.m.by - 0.36 * this.m.fat) * this.s, 9, dt); this.yawT = -(this.side || 1) * 0.3; if (this.t > 3.6) { this.state = 'air'; this.vy = 2.6; this.sq.kick(3); this.feel('side', 1); } break; }
      case 'sleep': { this.y = damp(this.y, 0, 10, dt); this.puffDown(); if (this.ptr) { this.holdT += dt; this.puff.target = clamp(this.holdT * 0.25, 0, 0.35); g.audio.inflateSet(this.voice, clamp(this.holdT / 4), g.pan(this.x)); if (this.holdT > 3) { const p = this.ptr; this.up(p); } } else if (this.planT > 3) { this.snoreT = (this.snoreT ?? r.range(1, 4)) - dt; if (this.snoreT < 0) { this.snoreT = r.range(4.5, 8); this.snore = 1; g.say('snore', this, { gain: 0.35, pitch: this.size < 0.8 ? 8 : this.size > 1.1 ? -5 : 0 }); if (g.bubbles.length < 24) g.bubble(this.x + (this.x > 0 ? -1 : 1) * 0.5 * this.s, this.gy + 0.75 * this.s, this.z + 0.4, 0.16 + r() * 0.1, { vy: 0.25 }); } this.puff.target = 0.1 + 0.09 * Math.sin(this.t * 1.7 + this.seed); } this.snore = Math.max(0, (this.snore ?? 0) - dt * 0.6); break; }
    }
    if (this.state !== 'eat' && this.state !== 'held') this.tint = Math.max(0, this.tint - dt * (this.usedFood ? 0.35 : 1));
    if (this.free && Math.abs(this.tilt) > 0.001) { const k = Math.round(this.tilt / TAU) * TAU; this.tilt = damp(this.tilt, k, 8, dt); if (Math.abs(this.tilt - k) < 0.01) this.tilt = 0; }
    if (this.state === 'faint') this.tilt = damp(this.tilt, (Math.PI / 2 + 0.06) * (this.side || 1), 7.5, dt); if (this.state === 'held' || this.state === 'toot' || this.state === 'sleep' || this.state === 'eat') { const k = Math.round(this.tilt / TAU) * TAU; this.tilt = damp(this.tilt, k, 10, dt); }
    this.emit(dt); if (this.yawT !== undefined) this.yaw = dampAngle(this.yaw, this.yawT, this.state === 'walk' ? 8 : 9, dt); this.speed = damp(this.speed, sp, 10, dt); this.phase += dt * (3 + this.speed * 4.2) / Math.sqrt(this.size);
    if (sp > 0.4) { const s = Math.floor(this.phase / Math.PI); if (s !== this._st) { this._st = s; g.say('clipclop', this, { gain: 0.25 * Math.min(1, sp / 3), pitch: this.size < 0.8 ? 8 : 0 }); if (this.big.x > 1.5) { g.quake(0.16); g.blast(this.x, this.z, 0.3); } } }
    this.puff.step(dt); this.sq.step(dt); this.big.step(dt); this.jolt.step(dt); if (this.free) this.puff.target = 0;
    if (!Number.isFinite(this.x + this.y + this.z + this.tilt)) { this.x = this.y = this.z = this.tilt = this.vx = this.vy = this.vz = 0; this.state = 'idle'; g.oops = (g.oops || 0) + 1; }
  }
  puffDown() { if (this.state === 'balloon') return; const p = this.plan; const f = p ? clamp(this.planT / p.dur) : 1; this.puff.target = Math.max(0, (this.puffFrom ?? 0) * (1 - f) * 0.9); }
  emit(dt) { // puffs, jolts and bubbles in time with the noise
    const p = this.plan, g = this.g; if (!p) return; const was = this.planT; this.planT += dt; if (was > p.dur + 0.4) { return; } const [bx, by, bz] = this.bum(); const back = -Math.sin(this.yaw) * Math.cos(this.tilt), bk = -Math.cos(this.yaw), up = -Math.sin(this.yaw) * Math.sin(this.tilt); const food = this.usedFood, S = this.tootSize;
    while (this.burstI < p.bursts.length && p.bursts[this.burstI].t <= this.planT) {
      const b = p.bursts[this.burstI++]; const a = clamp(b.amp ?? 1); this.jolt.kick(1.2 + a * (1 + S) * 1.6); this.sq.kick(1 + a * 1.5); if (this.name === 'rocket' && this.state === 'toot') { this.x = clamp(this.x + Math.sin(this.yaw) * 0.14, -g.halfW(this.z) + 0.5, g.halfW(this.z) - 0.5); }
      if (S > 0.35 || food) g.blast(bx, bz, 0.12 + a * S * 0.35);
      g.tootFood(this, food, bx, by, bz, back, a);
    }
    const on = this.planT < p.dur; if (!on) return; const lv = p.voice ? tootLevel(p, this.planT) : 0.7; this.emitT -= dt; this.sq.kick(lv * S * 9 * dt); if (lv > 0.08 && this.emitT <= 0) { // a string of little clouds, one colour after another
      this.emitT = 0.045; this.pk = (this.pk ?? 0) + 1; const pal = FOOD_PUFF[food], c = pal ? pal[this.pk % pal.length] : this.pk >> 1; this.jolt.kick(lv * 0.5); for (let i = 0; i < 1 + (S > 0.5); i++) g.fx.puff(bx + back * 0.12, by + (Math.random() - 0.5) * 0.1, bz + (Math.random() - 0.5) * 0.1, c, { r: (0.075 + 0.13 * S) * Math.max(0.75, this.s) * (0.65 + lv * 0.6) * (0.75 + Math.random() * 0.5), vx: back * (1.8 + S * 3.4) * (0.6 + lv * 0.6) + (Math.random() - 0.5) * 1.5, vy: up * 2 + (Math.random() - 0.3) * 1.5, vz: bk * 1.6 + (Math.random() - 0.5) * 1.6, life: 0.8 + S * 0.8 }); }
    this.bubT -= dt; if (this.bubT < 0) { this.bubT = 0.42 - S * 0.16; if (!food || food === 'lolly' || food === 'blueberry') g.bubble(bx + back * 0.25, by + 0.1, bz + 0.1, 0.2 + g.rng() * 0.16 + S * 0.16, { vx: back * (0.8 + S), vy: 0.5 + g.rng() * 0.5, vz: g.rng.range(-0.2, 0.6), gift: true }); }
    if (this.state === 'fly') { g.fx.ribbon(this, bx, by, bz, 0.34 * this.s); if (food === 'chilli') { g.fx.puff(bx, by, bz, this.burstI % 2 ? '#ff5a1f' : '#ffc23d', { r: 0.26, life: 0.6, vx: back * 3 }); } g.fx.spark(bx, by, bz, undefined ?? Math.floor(Math.random() * 7), { s: 0.2, v: 0.8 }); }
  }
  afterToot() {
    const g = this.g, S = this.tootSize, r = g.rng; this.state = 'idle'; this.wait = 1.4; this.side = 0; this.yawT = (this.x > 0 ? -1 : 1) * 0.5; this.sinceToot = 9; const f = this.usedFood;
    if (f) { this.feel('laugh', 1.6); g.say('giggle', this); }
    else if (this.name === 'duchess') { this.feel('side', 1.8); this.yawT = (this.x > 0 ? 1 : -1) * 0.9; if (S > 0.5) g.say('ooh', this, { gain: 0.5 }); }
    else if (this.name === 'tuba') { this.feel('smug', 2); } else if (this.name === 'pickle') this.feel('proud', 1.8);
    else { this.feel('laugh', 1.3); if (r.chance(0.55)) g.say('giggle', this, { gain: 0.6 }); }
    if (this.name === 'squeak' && S < 0.75) { this.vy = 3.4; this.state = 'air'; this.spin = 0; }
  }
  think() { // nobody is telling me what to do
    const g = this.g, r = g.rng; this.wait = r.range(1.6, 4.2); this.lookCam = false; this.graze = 0;
    if (g.phase === 'bed') { this.feel('yawn', 1.4); if (r.chance(0.4)) g.say('yawn', this, { gain: 0.35 }); this.lookCam = true; return; }
    if (g.phase === 'party') { this.dance = 5; this.lookCam = true; return; }
    const q = r(); if (q < 0.42) { const b = g.bounds(0); this.go(r.range(-b, b), r.range(g.zMin, g.zMax), 1.5); } else if (q < 0.68) { this.lookCam = true; if (r.chance(0.35)) this.feel('happy', 1.2); } else if (q < 0.84) { this.graze = 1; this.wait += 1; } else if (q < 0.93) { this.vy = 2.6; this.state = 'air'; } else if (g.headcount < 1 || r.chance(0.5)) { this.cheeky(); this.yaw = dampAngle(this.yaw, this.yawT, 60, 0.1); this.toot(0.1 + r() * 0.2, { quiet: true }); } }

  // ── drawing ──────────────────────────────────────────────────────
  build(scene) {
    const M = models['uni:' + this.name]; this.mat = toyMaterial({ rough: 0.42, env: 0.65, rim: 0.9 }); const mesh = this.mesh = new THREE.SkinnedMesh(M.geo, this.mat); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
    const bones = this.bones = BONES.map(n => { const b = new THREE.Bone(); b.name = n; return b; }); BONES.forEach((n, i) => { const j = M.joints[n], p = PARENT[n] && M.joints[PARENT[n]]; bones[i].position.set(j[0] - (p ? p[0] : 0), j[1] - (p ? p[1] : 0), j[2] - (p ? p[2] : 0)); bones[i].userData.rest = bones[i].position.clone(); if (PARENT[n]) bones[B[PARENT[n]]].add(bones[i]); });
    this.root = new THREE.Group(); this.tiltG = new THREE.Group(); this.yawG = new THREE.Group(); this.root.add(this.tiltG); this.tiltG.add(this.yawG); this.inner = new THREE.Group(); this.yawG.add(this.inner); this.inner.add(mesh); mesh.add(bones[0]); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones));
    const hj = M.joints.head, head = bones[B.head], local = (a) => ({ p: [a.p[0] - hj[0], a.p[1] - hj[1], a.p[2] - hj[2]], n: a.n }); const R = this.m.R, A = M.anchors;
    this.face = new Face({ eyeL: local(A.eyeL), eyeR: local(A.eyeR), mouth: local(A.mouth) }, { eye: R * 0.2, mouth: R * 0.27, color: this.spec.eye, skin: this.spec.muzzle, brow: this.spec.hoof, lash: this.spec.lash }); head.add(this.face.root);
    this.hornMat = toyMaterial({ color: this.spec.horn, rough: 0.22, metal: 0.35, env: 1.2, tint: false, rim: 0.6 }); const h = this.horn = new THREE.Mesh(models.horn.geo, this.hornMat); const ha = local(A.horn); h.position.set(...ha.p); h.position.y -= 0.03; h.rotation.x = 0.42; h.scale.setScalar(this.m.hornLen / 0.42 * 0.95); h.castShadow = true; head.add(h);
    this.hatG = new THREE.Group(); const t = local(A.hat ?? A.horn); this.hatG.position.set(t.p[0], t.p[1] - 0.045, t.p[2] - 0.02); this.hatG.rotation.x = -0.1; this.hatG.scale.setScalar(R / 0.36 * 0.92); head.add(this.hatG);
    if (models.blanket) { this.blanket = new THREE.Mesh(models.blanket.geo, toyMaterial({ rough: 0.9, env: 0.2 })); this.blanket.castShadow = this.blanket.receiveShadow = true; this.blanket.visible = false; this.yawG.add(this.blanket); }
    this.p = { y: 0, rx: 0, rz: 0, nx: 0, hx: 0, hy: 0, hz: 0, l: [0, 0, 0, 0], lz: 0, tx: 0, tw: 0, ear: 0, up: 0, blank: 0, lie: 0 }; scene.add(this.root); this.setHat(this.hat);
  }
  setHat(h) { this.hat = h; if (!this.hatG) return; this.hatG.clear(); const n = this.asleep && models.nightcap ? 'nightcap' : h; if (n && models[n]) { const m = new THREE.Mesh(models[n].geo, hatMat ??= toyMaterial({ rough: 0.45, env: 0.7 })); m.castShadow = true; this.hatG.add(m); this.hatPop = 0; } this.horn.visible = true; }
  draw(dt, time) {
    const p = this.p, b = this.bones, g = this.g, st = this.state, s = this.s, by = this.m.by, puff = this.puff.x, T = time + this.seed; const k = 13; let y = 0, rx = 0, rz = 0, nx = 0, hx = 0, hy = 0, hz = 0, l = [0, 0, 0, 0], lz = 0, tx = -0.1, ear = 0, lie = 0; let look = this.emote ?? 'calm';
    // look at whatever she is doing
    const fo = g.focus; if (fo && st !== 'sleep' && st !== 'faint') { let a = Math.atan2(fo.x - this.x, (fo.z ?? 1.5) - this.z + 0.8) - this.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); hy = clamp(a, -1.15, 1.15) * 0.8; hx = clamp(-(fo.y - this.cy - 0.5) * 0.12, -0.5, 0.4); } else if (this.lookCam || this.emote) { let a = -this.yaw + Math.atan2(-this.x * 0.5, 9); a = Math.atan2(Math.sin(a), Math.cos(a)); hy = clamp(a, -1, 1) * 0.85; } else if (st === 'idle') { hy = Math.sin(T * 0.7) * 0.4; hx = Math.sin(T * 0.9) * 0.08; }
    const br = Math.sin(T * 2.2) * 0.012; y += br; ear = Math.sin(T * 1.7) * 0.06 + (Math.sin(T * 0.63) > 0.97 ? Math.sin(T * 40) * 0.3 : 0); let tail = Math.sin(T * 2.4) * 0.25;
    if (st === 'walk' || this.speed > 0.15) { const a = clamp(this.speed * 0.3, 0, 0.85), ph = this.phase, run = this.speed > 2.6; l = run ? [Math.sin(ph) * a, Math.sin(ph + 0.5) * a, -Math.sin(ph + 0.2) * a, -Math.sin(ph + 0.7) * a] : [Math.sin(ph) * a, -Math.sin(ph) * a, -Math.sin(ph) * a, Math.sin(ph) * a]; y += Math.abs(Math.sin(ph)) * 0.07 * clamp(this.speed); rx += run ? Math.sin(ph + 1) * 0.09 : 0; hx += Math.sin(ph * 2) * 0.06; tx = 0.5; rz = run ? 0 : Math.sin(ph) * 0.04; if (!this.emote) look = run ? 'happy' : 'calm'; }
    if (this.graze && st === 'idle') { nx = 1.0; hx = 0.55 + Math.sin(T * 5) * 0.06; hy *= 0.15; }
    if (this.dance > 0 && this.free) { const d = T * 7.4; y += Math.abs(Math.sin(d)) * 0.16; rz = Math.sin(d) * 0.16; hz = -Math.sin(d) * 0.28; l = [Math.sin(d) * 0.4, -Math.sin(d) * 0.4, -Math.sin(d) * 0.2, Math.sin(d) * 0.2]; tail = Math.sin(d) * 0.8; if (!this.emote) look = 'happy'; }
    if (this.bow > 0) { this.bow -= dt; const q = Math.sin(clamp(this.bow / 1.6) * Math.PI); rx += q * 0.42; nx += q * 0.7; l[0] -= q * 0.9; l[1] += q * 0.1; hy *= 1 - q; hx += q * 0.3; look = 'sleep'; }
    if (st === 'held' || st === 'carried') { const q = clamp(puff); tx = -0.9 - q * 0.4; let a = -this.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); hy = clamp(a, -1.1, 1.1); hx = -0.15 - q * 0.2; look = q > 0.62 ? 'strain' : 'hold'; lz = q * 0.5; ear = -0.3 - q * 0.4; if (q > 0.5) { const j = (q - 0.5) * 0.14; rz += (Math.random() - 0.5) * j * 2; y += (Math.random() - 0.5) * j; hz += (Math.random() - 0.5) * j * 3; } if (q > 0.75) { y += (q - 0.75) * 0.7; l = [0, 1, 2, 3].map(i => Math.sin(T * 16 + i * 1.7) * 0.4); } if (st === 'carried') { l = [0, 1, 2, 3].map(i => Math.sin(T * 11 + i * 1.6) * 0.75); look = q > 0.62 ? 'strain' : 'shock'; } }
    if (st === 'toot') { const on = this.planT < this.plan.dur; tx = -1.15; tail = Math.sin(T * 26) * 0.5; let a = -this.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); hy = clamp(a, -1.1, 1.1); hx = -0.25; look = on ? (this.tootSize > 0.5 ? 'wail' : 'relief') : 'laugh'; if (this.name === 'duchess' && on) look = 'side'; rx = 0.16 * this.jolt.x * 4; l = this.y > 0.05 ? [-0.7, -0.5, 0.6, 0.7] : [0.1, 0.1, 0.15, 0.15]; }
    if (st === 'fly') { tx = -0.9; tail = Math.sin(T * 30) * 0.6; look = this.t < 0.5 ? 'shock' : this.usedFood === 'chilli' ? 'wail' : 'laugh'; l = [-1.15, -1.0, 1.0, 1.15]; let a = -this.yaw; hy = clamp(Math.atan2(Math.sin(a), Math.cos(a)), -0.8, 0.8); hx = -0.1; ear = -0.7; }
    if (st === 'air') { l = [0, 1, 2, 3].map(i => Math.sin(T * 13 + i * 1.6) * 0.6); if (!this.emote) look = this.vy < -1 ? 'shock' : 'happy'; tx = 0.8; ear = this.vy < 0 ? 0.5 : -0.4; }
    if (st === 'eat') { nx = 0.15; look = this.t < 1.2 ? 'chew' : (this.t > 1.8 ? ({ lemon: 'sour', chilli: 'wail', lolly: 'shock', strawberry: 'love', cheese: 'side' }[this.food] ?? 'hold') : 'smug'); if (this.chewing) { this.face.chew = 0.2; this.chewing = 0; } if (this.food === 'chilli' && this.t > 1.5 && Math.random() < 0.5) g.fx.puff(this.x + (Math.random() - 0.5) * 0.4, this.cy + 0.75 * s, this.z, '#ffffff', { r: 0.12, vy: 1.8, life: 0.7 }); if (this.food === 'lolly' && this.t > 1.5) rz = (Math.random() - 0.5) * 0.14; if (this.t > 1.5) { hx = 0.5 * Math.sin(Math.min(1, this.t - 1.5) * 3); nx = 0.3; } }
    if (st === 'balloon') { lz = 0.7; l = [0, 1, 2, 3].map(i => Math.sin(T * 3 + i * 1.6) * 0.35); look = 'shock'; tail = Math.sin(T * 8) * 0.5; hy = 0; }
    if (st === 'bubble' || st === 'lift') { l = [0, 1, 2, 3].map(i => Math.sin(T * 5 + i * 1.6) * 0.6); look = Math.sin(T) > 0 ? 'happy' : 'shock'; hy = Math.sin(T * 0.8) * 0.6; }
    if (st === 'faint') { l = [-0.12, 0.1, 0.1, -0.12].map((v, i) => v + (this.t > 1 ? Math.sin(this.t * 24 + i) * 0.16 * Math.exp(-(this.t % 1.2) * 4) : 0)); look = 'faint'; nx = 0; hx = -0.25; hy = 0; hz = 0.12 * (this.side || 1); }
    if (st === 'sleep') { lie = smooth(0.25, 0.9, this.t); nx = 0.8 * lie; hx = 0.35 * lie; hz = 0.22 * lie; hy = 0; l = [-1.42 * lie, -1.42 * lie, 1.42 * lie, 1.42 * lie]; lz = 0.25 * lie; y = -(this.m.legH - 0.02) * lie + br; look = this.t < 0.9 ? 'yawn' : this.snore > 0.2 ? 'snore' : 'sleep'; tx = 0.3; tail *= 0.3; ear = -0.25; if (this.ptr) look = 'hold'; else if (this.planT < (this.plan?.dur ?? 0)) look = 'relief'; }
    if (this.shiver > 0) { rz += Math.sin(T * 46) * 0.035; look = this.emote ?? 'shock'; }
    if (this.emote === 'yawn') { hx = -0.45; nx = -0.1; }
    if (this.emote === 'laugh' && this.free) { y += Math.abs(Math.sin(T * 15)) * 0.05; hx = -0.25 + Math.sin(T * 15) * 0.1; }
    if (this.emote === 'shock' && this.free) { hx = -0.2; ear = -0.5; y += 0.02; }
    // ease the pose
    const e = 1 - Math.exp(-k * dt); for (const [n, v] of [['y', y], ['rx', rx], ['rz', rz], ['nx', nx], ['hx', hx], ['hz', hz], ['lz', lz], ['tx', tx], ['ear', ear], ['lie', lie]]) p[n] += (v - p[n]) * e; p.hy += (hy - p.hy) * (1 - Math.exp(-8 * dt)); p.tw += (tail - p.tw) * e; for (let i = 0; i < 4; i++) p.l[i] += (l[i] - p.l[i]) * (1 - Math.exp(-20 * dt));
    // write the bones
    const sq = clamp(this.sq.x, -0.45, 0.6), j = this.jolt.x, gr = Math.max(0, puff);
    this.root.position.set(this.x, this.gy + this.y + by * s, this.z); this.tiltG.rotation.z = this.tilt; this.yawG.rotation.y = this.yaw; this.yawG.scale.set(s * (1 - sq * 0.42), s * (1 + sq), s * (1 - sq * 0.42)); this.inner.position.y = -by;
    const spine = b[0]; spine.position.y = by + p.y + gr * 0.05; spine.position.z = j * 0.2; spine.rotation.set(p.rx, 0, p.rz);
    b[B.belly].scale.set(1 + gr * 0.82, 1 + gr * 0.74, 1 + gr * 0.5); b[B.belly].position.copy(b[B.belly].userData.rest); b[B.belly].position.y += gr * 0.04;
    const N = b[B.neck]; N.position.copy(N.userData.rest); N.position.z += gr * 0.17; N.position.y += gr * 0.16; N.rotation.set(p.nx * 0.7, p.hy * 0.35, 0); const H = b[B.head]; H.rotation.set(p.hx + p.nx * 0.35 * (st === 'sleep' ? -0.6 : 1), p.hy * 0.65, p.hz);
    [B.legFL, B.legFR, B.legBL, B.legBR].forEach((bi, i) => { const sd = i % 2 ? -1 : 1, q = b[bi]; q.position.copy(q.userData.rest); q.position.x += sd * gr * 0.17 * this.m.fat; q.position.z += (i < 2 ? 1 : -1) * gr * 0.1; q.rotation.set(-p.l[i], 0, sd * p.lz); });
    const t0 = b[B.tail0]; t0.position.copy(t0.userData.rest); t0.position.z -= gr * 0.22; t0.position.y += gr * 0.12; t0.rotation.set(p.tx * -1, p.tw * 0.6, 0); for (let i = 1; i < 4; i++) b[B['tail' + i]].rotation.set(-p.tx * 0.22 + Math.sin(T * 3 - i) * 0.05, Math.sin(T * 3.1 - i * 0.8) * 0.12 + p.tw * 0.35, 0);
    b[B.earL].rotation.set(p.ear * 0.6, 0, -p.ear - 0.02); b[B.earR].rotation.set(p.ear * 0.6, 0, p.ear + 0.02); const wob = this.sq.v * 0.012; b[B.mane].rotation.x = clamp(wob + Math.sin(T * 2) * 0.02, -0.25, 0.25); b[B.lock].rotation.x = clamp(-wob * 1.4, -0.35, 0.35); b[B.lock].scale.setScalar(1 + clamp(this.sq.x) * 0.25);
    // face, colour, horn, hat, blanket
    const f = this.face; f.set(look); f.puff = (st === 'held' || st === 'carried') ? clamp(gr * 1.1) : st === 'eat' && this.t < 1.1 ? 0.75 : 0; f.gx = clamp(p.hy * 0.3 + (fo ? hy * 0.3 : 0), -0.6, 0.6); f.gy = -clamp(p.hx, -0.5, 0.5); f.update(dt);
    const u = this.mat.userData.u; const red = (st === 'held' || st === 'carried') ? clamp((gr - 0.45) * 0.75, 0, 0.5) : 0; if (this.tint > 0.01) { u.uTintTo.value.set(this.tintC); u.uTintA.value = this.tint * 0.8; } else { u.uTintTo.value.setRGB(1, 0.25, 0.3); u.uTintA.value = damp(u.uTintA.value, red, 12, dt); }
    const hu = this.hornMat.userData.u; const glow = clamp(gr * 0.9 + (this.sinceToot < 1 ? 0.4 : 0)); hu.uGlow.value.setHSL((T * 0.4) % 1, 0.9, 0.62); hu.uGlowA.value = damp(hu.uGlowA.value, glow, 10, dt);
    if (this.hatG.children.length) { this.hatPop = Math.min(1, (this.hatPop ?? 1) + dt * 3.2); const q = backOut(this.hatPop); this.hatG.children[0].scale.setScalar(Math.max(0.01, q)); this.hatG.children[0].position.y = Math.max(0, this.sq.x * 0.5); }
    if (this.blanket) { p.blank = damp(p.blank, this.asleep && this.t > 0.8 ? 1 : 0, 6, dt); this.blanket.visible = p.blank > 0.02; if (this.blanket.visible) { const q = p.blank; const F = this.m.fat; this.blanket.position.set(0, -by + (1 - q) * 1.5, -0.2); this.blanket.scale.set(q * F ** 0.8 * 1.12 * (1 + gr * 0.5), q * (1.22 + gr * 0.6) * F ** 0.8, q * 0.98 * F ** 0.3); } }
    if (this.stars > 0 && Math.random() < 0.3) g.fx.spark(this.x + Math.sin(T * 8) * 0.45 * s, this.cy + 0.95 * s, this.z + Math.cos(T * 8) * 0.45 * s, '#ffe36a', { v: 0.1, s: 0.22, g: 0, life: 0.35 });
  }
}
let hatMat;
const FOOD_PUFF = { chilli: ['#ff3b1f', '#ff8a1f', '#ffd23d', '#6a5a66'], lolly: ['#e9f8ff', '#9fe0ff', '#ffffff'], cheese: ['#9ccf3a', '#c4dd4a', '#6fae3c'], strawberry: ['#ff6f9f', '#ffb3cd', '#ff3f7a'], lemon: ['#fff05a', '#ffe02e'], cake: ['#ffb3e0', '#fff3c4', '#b3e5ff'], popcorn: ['#fff6da', '#ffe9a8'], mushroom: ['#ff6a5a', '#ffffff'], blueberry: ['#7a86ff', '#b3a6ff'] };
