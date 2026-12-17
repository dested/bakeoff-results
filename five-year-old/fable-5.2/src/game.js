// The rules of the place. Nothing in here draws; it can run without a screen.
import * as THREE from 'three';
import { clamp, damp, lerp, smooth, makeRng, groundY, RAINBOW, TAU } from './util.js';
import { planToot, TUNES } from './audio/index.js';
import { Unicorn } from './actors/unicorn.js';
import { Sun, Moon, Cloud, Tree, Snail, Frog, Button, FaceHill, Castle, Whale, Ufo, Egg } from './actors/things.js';
import { Food, Flowers, Duck, Butterfly, Birds } from './actors/small.js';
import { models } from './world/toy.js';

const ALL = ['poppy', 'squeak', 'rocket', 'pickle', 'tuba', 'duchess'];
const FOODS0 = ['strawberry', 'popcorn', 'lemon'], FOODS_MORE = [['lolly'], ['chilli'], ['cake'], ['cheese'], ['mushroom'], ['blueberry']];
const HATS = ['crown', 'partyhat', 'tophat', 'wreath', 'propeller', 'chef', 'pirate'];
const BAND_S = [44, 70, 96, 116, 128, 138, 146]; // seconds each colour takes at least, on a normal-length day

export class Game {
  constructor({ env, fx, audio, quality, save }) {
    this.env = env; this.fx = fx; this.audio = audio; this.q = quality; this.save = save; this.rng = makeRng((Math.random() * 1e9) | 0);
    this.cam = new THREE.PerspectiveCamera(31, 1.4, 0.1, 140); this.time = 0; this.queue = []; this.ptrs = new Map(); this.bubbles = []; this.herd = []; this.things = []; this.foods = []; this.ducks = []; this.flies = []; this.zMin = -2.4; this.zMax = 1.9;
    this.focus = null; this.focusT = 0; this.lead = null; this.shake = 0; this.flashSun = 0; this.snowT = 0; this.phase = 'wake'; this.phaseT = 0; this.idle = 0; this.hintT = 0; this.hand = null; this.pinned = 0; this.stats = { actions: 0, reactions: 0, kinds: {} }; this.menu = []; this.fruitN = 3; this.W = 1180; this.H = 820; this.speed = 1;
    this.flowers = new Flowers(this); this.birdsView = new Birds(this);
    this.sun = new Sun(this); this.moon = new Moon(this); this.tree = new Tree(this); this.snail = new Snail(this); this.frog = new Frog(this); this.button = new Button(this); this.hill = new FaceHill(this); this.castle = new Castle(this); this.clouds = [0, 1, 2].map(i => new Cloud(this, i));
    this.things.push(this.sun, this.moon, this.tree, this.snail, this.frog, this.button, this.hill, this.castle, ...this.clouds);
  }
  // ── place everything for this screen ─────────────────────────────
  layout(w, h) {
    this.W = w; this.H = h; const a = w / h, c = this.cam, P = this.portrait = a < 1; const need = P ? 2.75 : 4.4; const vt = Math.max(Math.tan(15.2 * Math.PI / 180), need / 13 / a); this.tanV = vt; this.tanH = vt * a; c.fov = Math.atan(vt) * 360 / Math.PI; c.aspect = a; c.position.set(0, 3.4, 13); const tall = clamp((vt - 0.28) / 0.3); c.lookAt(0, lerp(2.3, 2.4, tall), 0); c.updateProjectionMatrix(); c.updateMatrixWorld(); this.zMin = P ? -2.8 : -2.2; this.zMax = P ? 3.2 : 1.9;
    const at = (nx, ny, z) => this.onPlane((nx + 1) / 2 * w, (1 - ny) / 2 * h, z); this.skyTop = at(0, 0.9, -3)[1]; const k = clamp(a / 1.4, 0.42, 1.25); const S = this.sun, M = this.moon;
    const sp = at(P ? 0.6 : 0.8, P ? 0.74 : 0.68, -33); S.sky = sp; S.low = at(P ? 0.5 : 0.36, P ? 0.02 : 0.12, -33); S.base = P ? 1.9 : 1.75; S.rad = S.base * 1.15; const mp = at(P ? 0.5 : 0.6, P ? 0.66 : 0.7, -33); M.sky = mp; M.low = [mp[0], mp[1] - 14, mp[2]]; M.base = P ? 2.0 : 2.0; M.rad = M.base;
    const cp = P ? [[-0.5, 0.82], [0.5, 0.36], [0.02, 0.56]] : [[-0.26, 0.8], [0.2, 0.5], [0.56, 0.34]]; this.clouds.forEach((q, i) => { const p = at(cp[i][0], cp[i][1], -8); q.hx = q.x = p[0]; q.y = p[1]; q.z = p[2]; q.base = [1.15, 0.95, 0.85][i] * (P ? 0.9 : 1); q.rad = 1.05 * q.base; q.drift = this.halfW(-8) * 0.07; });
    const T = this.tree; T.base = P ? 0.95 : 1.12; T.x = P ? -1.75 : -this.halfW(-2.6) * 0.7; T.z = P ? -3.4 : -2.9; T.y = groundY(T.x, T.z) - 0.05; T.rad = 0.8 * T.base; this.foods.forEach(f => { if (f.slot !== undefined && f.state === 'hang') [f.x, f.y, f.z] = T.spot(f.slot); });
    const F = this.frog; F.z = P ? 3.8 : 2.15; F.x = this.halfW(F.z) * (P ? 0.6 : 0.74); F.y = groundY(F.x, F.z) + 0.03; F.pr = P ? 0.52 : 0.72; this.env.gndU.uPond.value.set(F.x, F.z, F.pr, 0);
    const B = this.button; B.z = P ? 4.6 : 3.3; B.x = P ? -0.55 : -this.halfW(3.3) * 0.5; B.base = P ? 0.85 : 1.05; B.rad = 0.72 * B.base; B.y = groundY(B.x, B.z); this.snail.z = P ? 5.2 : 3.4; this.snail.x = clamp(this.snail.x, -this.halfW(this.snail.z), this.halfW(this.snail.z));
    const H = this.hill, hb = this.env.faceHill.userData.base; H.hx = hb[0] * (P ? 0.36 : clamp(k, 0.7, 1.2)); H.x = H.hx; H.y = hb[1] + hb[4] * 0.78; H.z = hb[2] + hb[5] * 0.6; const cb = this.env.castleHill.userData.base; const cx = cb[0] * (P ? 0.42 : clamp(k, 0.7, 1.2)); this.env.castleHill.position.x = cx; this.castle.base = P ? 0.85 : 0.95; this.castle.x = cx; this.castle.z = cb[2] + 1; this.castle.y = cb[1] + cb[4] + 1.9 * this.castle.base - 0.35; this.castle.rad = 2.2;
    for (const t of this.things) if (t.name === 'whale') t.y = this.skyTop * 0.78; else if (t.name === 'ufo') t.y = this.skyTop * 0.72;
    const rb = this.env.rainbow, d = 13 + 44; const c0 = at(0, P ? -0.02 : -0.06, -44), top = at(0, 0.9, -44); const R = Math.min(d * this.tanH * 0.93, (top[1] - c0[1])); rb.position.set(0, top[1] - R, -44); rb.scale.setScalar(R); this.rb = { y: top[1] - R, R };
    for (const u of this.herd) if (u.free) { u.x = clamp(u.x, -this.bounds(u.z), this.bounds(u.z)); } this.env.skyU.asp.value = a; this.env.skyU.sunP.value.set(P ? 0.8 : 0.9, P ? 0.87 : 0.84); this.env.skyU.horizon.value = P ? 0.4 : 0.46;
  }
  halfW(z) { return (13 - z) * this.tanH; } bounds(z) { return Math.max(1.2, this.halfW(z) - 0.95); }
  pan(x) { return clamp(x / (this.halfW(0) || 5), -1, 1) * 0.8; }
  project(x, y, z) { const v = this._v ??= new THREE.Vector3(); v.set(x, y, z).project(this.cam); return [(v.x + 1) / 2 * this.W, (1 - v.y) / 2 * this.H, v.z]; }
  px(z) { return this.H / 2 / ((13.2 - z) * this.tanV); }
  ray(sx, sy) { const v = this._r ??= new THREE.Vector3(); v.set(sx / this.W * 2 - 1, 1 - sy / this.H * 2, 0.5).unproject(this.cam).sub(this.cam.position).normalize(); return v; }
  onPlane(sx, sy, z) { const d = this.ray(sx, sy), c = this.cam.position, t = (z - c.z) / d.z; return [c.x + d.x * t, c.y + d.y * t, z]; }
  onGround(sx, sy) { const d = this.ray(sx, sy), c = this.cam.position; if (d.y > -0.02) return null; let y = 0; let x, z; for (let i = 0; i < 5; i++) { const t = (y - c.y) / d.y; x = c.x + d.x * t; z = c.z + d.z * t; y = groundY(x, z); } return z < -9.5 ? null : [x, y, z]; }

  // the lens: a crop of the picture, so a touch can always be mapped back exactly
  lensTo(z, x = 0.5, y = 0.5, hold = 3, speed = 1.4) { this.lens ??= { z: 1, x: 0.5, y: 0.5 }; const L = this.lens; L.tz = z; L.tx = x; L.ty = y; L.hold = hold; L.sp = speed; if (speed > 50) { L.z = z; L.x = x; L.y = y; } }
  lensStep(dt) { const L = this.lens; if (!L) return; L.hold -= dt; if (L.hold < 0) { L.tz = 1; L.tx = L.ty = 0.5; } L.z = damp(L.z, L.tz ?? 1, L.sp ?? 1.4, dt); L.x = damp(L.x, L.tx ?? 0.5, L.sp ?? 1.4, dt); L.y = damp(L.y, L.ty ?? 0.5, L.sp ?? 1.4, dt); const h = 0.5 / L.z; L.ox = clamp(L.x - h, 0, 1 - 2 * h) * this.W; L.oy = clamp(L.y - h, 0, 1 - 2 * h) * this.H; }
  fromLens(sx, sy) { const L = this.lens; return L && L.ox !== undefined ? [L.ox + sx / L.z, L.oy + sy / L.z] : [sx, sy]; }

  // ── small helpers everybody uses ─────────────────────────────────
  after(d, fn) { this.queue.push({ t: this.time + d, fn }); }
  say(n, o, opts = {}) { this.audio.play(n, { x: o ? this.pan(o.z < -5 ? o.x * 13 / (13 - o.z) : o.x) : 0, ...opts }); }
  plan(voice, size, opts) { return planToot(voice, clamp(size, 0, 1), { rng: this.rng, ...opts }); }
  playToot(plan, x, gain) { this.audio.toot(plan, { x: this.pan(x), gain }); }
  blast(x, z, p) { this.env.blast(x, z, p); } quake(a) { if (!this.save.calm) this.shake = Math.min(1, this.shake + a); }
  allFeel(e, t) { for (const u of this.herd) if (u.free) u.feel(e, t * (0.7 + this.rng() * 0.6)); }
  birds(x, y, z, n = 3) { this.birdsView.add(x, y, z, n); }
  did(kind) { this.effects = (this.effects || 0) + 1; this.stats.kinds[kind] = (this.stats.kinds[kind] || 0) + 1; }
  met(f) { if (!this.save.foods.includes(f)) { this.save.foods.push(f); this.save.write(); } }
  get headcount() { return this.ptrs.size; }
  firework(x, y, z) { const c = RAINBOW[Math.floor(this.rng() * 7)], c2 = RAINBOW[Math.floor(this.rng() * 7)]; this.say('firework', { x, z: 0 }, { gain: 0.5 }); const n = this.q.low ? 26 : 54; for (let i = 0; i < n; i++) { const a = i / n * TAU * 5.3, e = 1 - 2 * (i + 0.5) / n, q = Math.sqrt(1 - e * e), v = 3.4; this.fx.spark(x, y, z, i % 2 ? c : c2, { vx: Math.cos(a) * q * v, vy: e * v + 0.8, vz: Math.sin(a) * q * v, g: -2, s: 0.34, life: 1.5 }); } }

  // ── bubbles ──────────────────────────────────────────────────────
  bubble(x, y, z, r, { vx = 0, vy = 0.6, vz = 0, gift = false, uni = null, item = null, life } = {}) {
    if (this.bubbles.length >= (this.phase === 'party' ? 16 : this.q.low ? 26 : 32)) { const o = this.bubbles.find(b => !b.dead && !b.uni && !b.ptr); if (o) this.popBubble(o); else return null; }
    if (gift && !item && this.rng.chance(0.3) && this.phase === 'play' && this.bubbles.filter(b => b.item).length < 5) { const q = this.rng(); item = q < 0.34 ? { k: 'hat', n: this.rng.pick(HATS) } : q < 0.5 && !this.film ? { k: 'food', n: this.rng.pick(this.menu) } : q < 0.64 ? { k: 'bit', n: 'heart' } : q < 0.8 ? { k: 'bit', n: 'star' } : q < 0.9 ? { k: 'bit', n: 'note' } : { k: 'duck', n: 'duck' }; if (!models[item.n]) item = null; if (item) r = Math.max(r, 0.4); }
    const b = { x, y, z, r, vx, vy, vz, t: 0, wob: 0.6, seed: this.rng() * 50, hue: this.rng(), uni, item, life: life ?? this.rng.range(13, 22), dead: false }; this.bubbles.push(b); return b;
  }
  popBubble(b, her) {
    if (b.dead) return; b.dead = true; const big = b.r > 0.6; this.say(big ? 'bigpop' : 'pop', b, { gain: her ? 0.9 : 0.4, pitch: big ? undefined : Math.round((0.5 - b.r) * 22) }); this.fx.burst(b.x, b.y, b.z, big ? 22 : 9, { v: 1.2 + b.r * 2.6, s: 0.14 + b.r * 0.2, g: -2, life: 0.6 }); if (b.mesh) { this.env.scene.remove(b.mesh); b.mesh = null; }
    if (b.uni) { b.uni.state = 'air'; b.uni.vy = 1.5; b.uni.spin = 0; b.uni.inBubble = null; b.uni.feel('shock', 1); b.uni.tootSize = 0.3; this.say('whinny', b); const u = b.uni; this.after(1.5, () => { for (const o of this.herd) if (o !== u && o.free) { o.feel('happy', 2); o.vy = 2.4; o.state = 'air'; } if (u.free) { u.bow = 1.6; } this.say('cheer', null, { gain: 0.35 }); }); }
    if (b.item && (her || this.rng.chance(0.5))) { const { k, n } = b.item; if (k === 'hat') this.giveHat(n, b); else if (k === 'food') { const f = this.addFood(n, b.x, b.y, b.z); f.grow = 1; f.feed({ x: b.x, z: b.z }); } else if (k === 'duck') { this.ducks.push(new Duck(this, b.x, b.y, clamp(b.z, -1, 2), this.nearest(b.x, b.z) ?? this.frog, 0)); this.say('quack', b); } else { this.fx.fountain(n, b.x, b.y, b.z, 7, 4, { s: 0.6, g: -5 }); this.say('sparkle', b, { gain: 0.6 }); if (n === 'heart') this.nearest(b.x, b.z)?.feel('love', 2); } }
    if (her) { this.did('pop'); this.energy += 0.012; }
  }
  nearest(x, z, ok = u => !u.asleep) { let best = null, bd = 1e9; for (const u of this.herd) if (ok(u)) { const d = Math.hypot(u.x - x, u.z - z); if (d < bd) { bd = d; best = u; } } return best; }
  giveHat(n, b) { const u = this.nearest(b.x, b.z); if (!u) return; this.fx.burst(u.x, u.cy + 1, u.z, 12, { v: 2, s: 0.2 }); u.setHat(n); u.feel('proud', 2.2); u.sq.kick(-4); this.say('magic', u, { gain: 0.6 }); this.save.hats[u.name] = n; this.save.write(); }
  addFood(type, x, y, z) { const f = new Food(this, type, x, y, z); this.foods.push(f); return f; }

  thin(keep) { // let most of the bubbles go, one pop after another
    this.bubbles.filter(b => !b.uni && !b.ptr).slice(keep).forEach((b, i) => this.after(0.06 * i, () => this.popBubble(b))); }

  // ── what a toot does to the world ────────────────────────────────
  onToot(who, size, food, soft) {
    this.did('toot'); this.energy += (0.03 + size * 0.1 + (food ? 0.12 : 0)) * (who.kind === 'unicorn' ? 1 : 0.7);
    if (who.kind === 'unicorn' || who === this.button) this.lastBum = who; const [bx, by, bz] = who.bum ? who.bum() : [who.cx, who.cy, who.cz]; if (this.phase === 'play' && !this.fx.off) this.toRainbow(bx, by, bz, 3 + Math.round(size * 8));
    if (who.kind !== 'unicorn' || soft) return; const S = size * who.s; if (S > 0.3) this.blast(bx, bz, S * 0.9); if (S > 0.85) this.quake(S * 0.35); if (S > 0.5 && !food) { const n = Math.round(S * (this.herd.length > 3 ? 3 : 5)); for (let i = 0; i < n; i++) this.after(0.1 + i * 0.16, () => { const [x, y, z] = who.bum(); this.bubble(x, y, z, 0.18 + this.rng() * 0.26, { vx: this.rng.range(-1, 1), vy: 0.6 + this.rng() * 0.6, vz: this.rng.range(-0.3, 0.8), gift: true }); }); }
    for (const u of this.herd) { if (u === who || !u.free) continue; const d = Math.hypot(u.x - who.x, u.z - who.z); this.after(0.12 + d * 0.07, () => { if (!u.free) return; if (who.name === 'pickle' && size > 0.45 && this.rng.chance(0.6)) u.faint(0.25 + this.rng() * 0.4); else if (size > 0.45) { u.feel('shock', 0.7); u.sq.kick(2.5); u.lookCam = false; this.after(0.8, () => { if (u.free && this.rng.chance(0.75)) { u.feel('laugh', 1.2); if (this.rng.chance(0.5)) this.say('giggle', u, { gain: 0.4, pitch: u.size < 0.8 ? 5 : 0 }); } }); } else if (this.rng.chance(0.3)) u.feel('happy', 0.8); }); }
    for (const f of this.flowers.list) if (Math.hypot(f.x - bx, f.z - bz) < 1 + S * 2) f.sp.kick(-3 - S * 4);
  }
  toRainbow(x, y, z, n) { const i = Math.min(6, Math.floor(this.colour)), f = this.colour - i, a = Math.PI * (1 - f), r = this.rb.R * lerp(1, 0.74, (i + 0.5) / 7); const k = (13 + 12) / (13 + 44); const tx = Math.cos(a) * r * k, ty = 3.4 + (this.rb.y + Math.sin(a) * r - 3.4) * k, tz = -12; for (let j = 0; j < n; j++) { const L = 1.1 + Math.random() * 0.6; this.fx.spark(x, y, z, i, { vx: (tx - x) / L + (Math.random() - 0.5), vy: (ty - y) / L + 0.5 * L + (Math.random() - 0.5), vz: (tz - z) / L, g: -1, s: 0.34, life: L }); } }
  tootFood(u, food, x, y, z, back, amp) { // called for every burst of a toot that had food in it
    if (!food) return; const g = this, fx = this.fx, r = this.rng, first = u.burstI === 1;
    if (food === 'strawberry') { fx.fountain('heart', x, y, z, 2 + Math.round(amp * 3), 4.5, { dx: back * 2, g: -2.5, s: 0.8, life: 3 }); if (first) { this.allFeel('love', 4); for (const o of this.herd) if (o !== u && o.free) o.dance = 4; this.after(0.8, () => this.say('kiss', u)); } }
    else if (food === 'chilli') { fx.burst(x, y, z, 5, { c: '#ff7a1f', v: 3, s: 0.3 }); if (first) { this.quake(0.5); this.allFeel('shock', 2); } }
    else if (food === 'lolly') { fx.fountain('snowflake', x, y, z, 2, 5, { dx: back * 2, g: -1.6, flutter: 1, s: 0.8, life: 4 }); if (first) { this.snowT = 22; this.say('snow', u); for (const o of this.herd) { o.shiver = o === u ? 1.5 : 2.6; } } }
    else if (food === 'lemon') { if (first) for (let i = 0; i < 5; i++) this.after(0.35 + i * 0.3, () => { const [bx, by, bz] = u.bum(); this.ducks.push(new Duck(this, bx, by, clamp(bz, this.zMin, this.zMax), u, i)); this.say('quack', u, { pitch: i * 2, gain: 0.8 }); this.say('pop', u, { pitch: i * 2 }); u.sq.kick(3); u.jolt.kick(3); }); }
    else if (food === 'cheese') { for (let i = 0; i < 3; i++) fx.puff(x + back * (0.4 + Math.random()), y + Math.random() * 0.5, z + 0.3 + Math.random(), ['#9ccf3a', '#c4dd4a', '#6fae3c'][i], { r: 0.3 + Math.random() * 0.25, vx: back * 1.4, vy: 0.15, life: 3.6 }); if (first) { for (const o of this.herd) if (o !== u) { this.after(0.5 + r() * 1.1, () => o.faint(0)); } for (const f of this.flowers.list) f.sp.target = 0.55; this.after(5, () => { for (const f of this.flowers.list) { f.sp.target = 1; f.sp.kick(3); } }); this.snail.dash = Math.max(this.snail.dash, 1.2); } }
    else if (food === 'cake') { fx.confetti(x, y, z, 14, 7); if (first) { this.after(0.5, () => { this.say('cheer', null, { gain: 0.5 }); for (const o of this.herd) { if (models.partyhat && !o.asleep) { o.setHat('partyhat'); o.sq.kick(-3); } o.dance = 7; } }); this.after(16, () => { for (const o of this.herd) if (o.hat === 'partyhat') o.setHat(this.save.hats[o.name] ?? null); }); } }
    else if (food === 'mushroom') { if (first) { u.big.target = u.size > 1.1 ? 1.55 : u.size < 0.8 ? 2.6 : 2.0; u.giantT = 16; u.big.kick(3); this.say('magic', u, { pitch: -7 }); this.quake(0.5); for (const o of this.herd) if (o !== u && o.free) o.feel('shock', 2.5); } }
    else if (food === 'popcorn') { fx.fountain('popcorn_piece', x, y, z, 3 + Math.round(amp * 4), 6, { dx: back * 2.5, g: -8, life: 4, s: 1.15 }); if (first) this.after(1.2, () => { for (const o of this.herd) if (o !== u && o.free) { const t = { x: u.x + back * 2 + r.range(-1, 1), z: u.z + r.range(-0.6, 1) }; o.go(t.x, t.z, 3.4); o.arrive = () => { o.graze = 1; o.wait = 2.5; for (let i = 0; i < 3; i++) this.after(i * 0.3, () => this.say('chomp', o, { gain: 0.5 })); }; } }); }
  }

  // ── fingers ──────────────────────────────────────────────────────
  pick(sx, sy) {
    let best = null, bs = 1; const min = Math.max(36, Math.min(this.W, this.H) * 0.05);
    const test = (o, pri) => { const [x, y] = this.project(o.cx, o.cy, o.cz), r = Math.max(min, o.r * this.px(o.cz)); const s = Math.hypot(x - sx, y - sy) / r; if (s < 1 && s / pri < bs) { bs = s / pri; best = o; } };
    for (const t of this.things) if (t.on && !(t.up01 !== undefined && t.up01 < 0.2) && !(t.drop > 6)) test(t, t.pri);
    for (const u of this.herd) test(u, 1.15); for (const f of this.foods) if (f.state !== 'fly' && f.grow > 0.4) test(f, 1.6); for (const d of this.ducks) test(d, 1.3); for (const f of this.flies) test(f, 1.2);
    let bb = null, bbs = 1; for (const b of this.bubbles) { const [x, y] = this.project(b.x, b.y, b.z), r = Math.max(min * 0.95, b.r * this.px(b.z) * 1.15); const s = Math.hypot(x - sx, y - sy) / r; if (s < bbs) { bbs = s; bb = b; } } if (bb && bbs / 1.7 < bs) return { bubble: bb };
    return best ? { it: best } : null;
  }
  touch(id, sx, sy) { // finger down: something always happens
    const before = this.effects || 0; this.stats.actions++; this.idle = 0; this.hintT = 0; this.hideHand(); if (this.ptrs.has(id)) this.lift(id); const p = { id, sx, sy, x0: sx, y0: sy, t: this.time, wx: 0, wy: 0, wvx: 0, wvy: 0, moved: false, travel: 0, target: null }; this.ptrs.set(id, p); this.look(p, 1);
    this.say('touch', { x: p.wx, z: 0 }, { gain: 0.5 }); this.fx.burst(p.wx, p.wy, 2.5, 5, { v: 1.4, s: 0.13, life: 0.45, g: 0 }); if (this.phase === 'wake') { this.began = true; if (!this.film) this.lensTo(1, 0.5, 0.5, 9, 1.1); }
    if (this.phase === 'party') { this.partyNote(sx, sy); return this.tally(before, p); }
    const hit = this.pick(sx, sy);
    if (hit?.bubble) { this.popBubble(hit.bubble, true); p.sweep = true; return this.tally(before, p); }
    const it = hit?.it;
    if (it === this.sun && this.phase === 'night') { // asleep too. it takes three goes to get it up, so nobody starts a day by accident
      this.did('sun'); this.nudge = (this.nudge || 0) + 1; this.sun.sq.kick(5); if (this.nudge >= 3) this.morning(); else { this.sun.toot(0.15, { voice: 'sleepy', gain: 0.7 }); this.sun.feel('yawn', 1.4); } return this.tally(before, p); }
    if (it === this.fresh) this.fresh = null; if (it) { p.target = it; p.z = it.cz > -5 ? it.cz : 1; it.down(p); if (it.ptr !== p) p.target = null; if (this.phase === 'wake' && it.kind === 'unicorn' && it.asleep) { p.target = null; it.ptr = null; this.audio.inflateStop(it.voice); it.wake(); this.after(0.35, () => it.state === 'air' && it.toot(0.3, { keep: true })); } return this.tally(before, p); }
    const g = this.onGround(sx, sy);
    if (g) { p.ground = g; const f = this.flowers.near(g[0], g[2]); if (f) { this.flowers.ring(f); this.did('flower'); } else { const n = this.flowers.sprout(g[0], g[2]); if (n) this.flowers.ring(n, true); else { this.blast(g[0], g[2], 0.6); this.say('rustle', { x: g[0], z: 0 }); } this.did('sprout'); } this.blast(g[0], g[2], 0.35); const u = this.nearest(g[0], g[2], q => q.free); if (u && this.phase !== 'bed' && this.rng.chance(0.6)) { u.go(g[0] + (u.x > g[0] ? 0.7 : -0.7), g[2] - 0.3, 2.6); } }
    else this.sky(p);
    if (this.phase === 'night') this.lullaby(p); if (this.phase === 'wake') { const u = this.nearest(p.wx, 0, q => q.asleep); if (u) u.wake(); }
    return this.tally(before, p);
  }
  // an action is a finger going down, or that finger starting to drag; a reaction is an action that changed something
  tally(b, p) { if ((this.effects || 0) <= b) return false; this.lastReact = this.time; const k = p.moved ? 'rd' : 'rt'; if (!p[k]) { p[k] = true; this.stats.reactions++; } return true; }
  sky(p) { // the sky: blow a bubble with your finger, or play the rainbow like a harp
    const i = this.bandAt(p.sx, p.sy); if (i >= 0) { this.env.flash[i] = 1; this.env.rbU.wob.value = 1; this.say('chime', { x: p.wx, z: 0 }, { pitch: [0, 2, 4, 7, 9, 12, 14][6 - i] }); this.did('rainbow'); }
    const [x, y] = this.onPlane(p.sx, p.sy, 0.5); const b = this.bubble(x, y, 0.5, 0.16, { vy: 0.1, gift: this.rng.chance(0.5) }); if (b) { p.blow = b; b.ptr = p; } if (this.phase === 'night' || this.phase === 'bed') this.fx.bit('star', x, y, 0.5, { vy: 1, g: -0.8, life: 2.5, s: 0.8 }); this.did('bubble');
  }
  bandAt(sx, sy) { const [x, y] = this.onPlane(sx, sy, -44), r = Math.hypot(x, y - this.rb.y) / this.rb.R; if (y < this.rb.y || r > 1.02 || r < 0.72) return -1; const i = clamp(Math.floor((1 - (r - 0.74) / 0.26) * 7), 0, 6); return i <= this.colour ? i : -1; }
  look(p, dt) { const z = p.z ?? 1; const [x, y] = this.onPlane(p.sx, p.sy, z); if (p.wx || p.wy) { const k = 0.4; p.wvx = lerp(p.wvx, (x - p.wx) / dt, k); p.wvy = lerp(p.wvy, (y - p.wy) / dt, k); } p.wx = x; p.wy = y; this.focus = { x, y, z }; this.focusT = 1.6; }
  move(id, sx, sy) {
    const p = this.ptrs.get(id); if (!p) return; const d = Math.hypot(sx - p.sx, sy - p.sy); if (d < 0.5) return; const ox = p.sx, oy = p.sy; p.travel += d; p.sx = sx; p.sy = sy; if (p.moved) this.idle = 0; this.look(p, Math.max(1 / 120, this.time - (p.mt ?? p.t))); p.mt = this.time; const lim = Math.max(26, Math.min(this.W, this.H) * 0.04);
    if (!p.moved && Math.hypot(sx - p.x0, sy - p.y0) > lim) { p.moved = true; this.stats.actions++; if (p.target) { const b = this.effects || 0; if (p.target.drag(p)) this.did('drag'); this.tally(b, p); } }
    if (p.target) { // slide well off something and that is letting go
      const o = p.target; if (o.kind === 'thing') { const [x, y] = this.project(o.cx, o.cy, o.cz); if (Math.hypot(x - sx, y - sy) > Math.max(70, o.r * this.px(o.cz) * 1.5)) { const b = this.effects || 0; p.target = null; o.up(p); this.tally(b, p); } } return; } if (p.blow && p.moved) { p.blow.ptr = null; p.blow = null; }
    // sweeping: pop, ring and tickle whatever is in the way
    p.acc = (p.acc ?? 0) + d; if (p.acc < 16) return; const before = this.effects || 0; p.acc = 0; this.fx.spark(p.wx, p.wy, 1.5, Math.floor(p.travel / 40), { s: 0.24, v: 0.5, life: 0.7, g: -0.5 });
    const min = Math.max(34, Math.min(this.W, this.H) * 0.045); for (const b of this.bubbles) { if (b.dead) continue; const [x, y] = this.project(b.x, b.y, b.z), r = Math.max(min, b.r * this.px(b.z) * 1.1); const t = clamp(((x - ox) * (sx - ox) + (y - oy) * (sy - oy)) / (d * d)); if (Math.hypot(x - ox - (sx - ox) * t, y - oy - (sy - oy) * t) < r) this.popBubble(b, true); }
    if (this.phase === 'party') return this.tally(before, p);
    const g = this.onGround(sx, sy); if (g) { const f = this.flowers.near(g[0], g[2], 0.5); if (f && f !== p.lastF) { p.lastF = f; this.flowers.ring(f); this.did('flower'); } else if (!f && p.travel - (p.lastS ?? 0) > 130) { p.lastS = p.travel; const n = this.flowers.sprout(g[0], g[2]); if (n) { this.flowers.ring(n, true); p.lastF = n; this.did('sprout'); } } }
    else { const i = this.bandAt(sx, sy); if (i >= 0 && i !== p.band) { this.env.flash[i] = 1; this.env.rbU.wob.value = 1; this.say('chime', { x: p.wx, z: 0 }, { pitch: [0, 2, 4, 7, 9, 12, 14][6 - i] }); this.did('rainbow'); } p.band = i; }
    for (const u of this.herd) if (u.free && u !== p.tick) { const [x, y] = this.project(u.cx, u.cy, u.cz); if (Math.hypot(x - sx, y - sy) < u.r * this.px(u.z) * 0.7) { p.tick = u; u.sq.kick(4); u.feel('laugh', 0.8); this.say('giggle', u, { gain: 0.4, pitch: u.size < 0.8 ? 6 : 0 }); this.did('tickle'); } }
    this.tally(before, p);
  }
  lift(id) { const p = this.ptrs.get(id); if (!p) return; this.ptrs.delete(id); const before = this.effects || 0; if (p.target) { const t = p.target; p.target = null; t.up(p); } if (p.blow) { p.blow.ptr = null; p.blow.vy = 0.7; p.blow.wob = 1; } if (this.time - (p.mt ?? 0) > 0.12) p.wvx = p.wvy = 0; this.tally(before, p); }
  liftAll() { for (const id of [...this.ptrs.keys()]) this.lift(id); }

  // ── a day ────────────────────────────────────────────────────────
  start() { // dawn. somebody is asleep in the meadow
    const s = this.save, day = s.day; this.phase = 'wake'; this.phaseT = 0; this.began = false; this.nudge = 0; this.colour = 0; this.energy = 0; this.allow = 0; this.env.band.fill(0); this.env.flash.fill(0); this.tod = 0; this.todT = 0; this.todV = 0.2; this.env.dim = 0; this.dimT = 0; this.snowT = 0; this.noteI = 0; this.sun.up01 = 1; this.sunT = 1; this.moonT = 0; this.sun.shades = 0;
    const who = ['poppy', ...s.friends.filter(n => ALL.includes(n) && n !== 'poppy')]; for (const u of this.herd) if (!who.includes(u.name)) this.env.scene.remove(u.root); this.herd = this.herd.filter(u => who.includes(u.name)); who.forEach((n) => { if (!this.herd.find(u => u.name === n)) this.addUnicorn(n, true); });
    this.beds().forEach(([u, x, z]) => { u.x = x; u.z = z; if (!u.asleep) { u.y = 0; u.asleep = true; u.state = 'sleep'; u.t = 5; u.yaw = u.yawT = (x > 0 ? -1 : 1) * 0.75; } u.setHat(s.hats[u.name] ?? null); });
    this.menu = [...FOODS0]; const n = day > 1 ? 6 : s.friends.length; FOODS_MORE.slice(0, n).forEach(f => this.menu.push(...f)); this.menu = this.menu.filter(f => models[f]); this.fruitN = this.portrait ? 4 : 5;
    const left = ALL.slice(1).filter(n => !s.friends.includes(n)); this.plan_ = left.slice(); if (!s.button) this.plan_.splice(Math.min(1, left.length), 0, 'button'); const v = ['egg', 'whale', 'ufo', 'hats', 'storm', 'ducks'], un = v.filter(q => !s.seen.includes(q)); this.plan_ = [...this.plan_, ...this.rng.shuffle(un), ...this.rng.shuffle(v.filter(q => !un.includes(q)))].slice(0, 6);
    if (s.button && !this.button.on) { this.button.on = true; this.button.show.x = this.button.show.target = 1; }
    while (this.flies.length < 3) { const b = new Butterfly(this, this.flies.length); this.flies.push(b); } for (let i = this.flowers.list.length; i < 16; i++) this.flowers.sprout(this.rng.range(-1, 1) * this.halfW(0), this.rng.range(-3, 4)); this.audio.setMood('dawn'); if (!this.film) { const P = this.portrait; this.lensTo(this.herd.length > 1 ? 1.05 : P ? 1.2 : 1.45, 0.5, P ? 0.6 : 0.66, 1e9, 99); }
  }
  addUnicorn(n) { const u = new Unicorn(n, this); u.hat = this.save.hats[n] ?? null; this.herd.push(u); u.build(this.env.scene); return u; }
  beds() { const n = this.herd.length, W = this.bounds(0) * 0.84, per = this.portrait ? 2 : Math.min(n, 6), rows = Math.ceil(n / per); return this.herd.slice().sort((a, b) => ALL.indexOf(a.name) - ALL.indexOf(b.name)).map((u, i) => { const r = Math.floor(i / per), c = i % per, m = Math.min(per, n - r * per); const x = m === 1 ? 0.2 : lerp(-W, W, c / (m - 1)), z = this.portrait ? lerp(2.4, -1.8, rows < 2 ? 0.5 : r / (rows - 1)) : (c % 2 ? -0.7 : 1.1); return [u, x, z]; }); }
  arriveNext(i) {
    const ev = this.plan_[i]; if (FOODS_MORE[i]) for (const f of FOODS_MORE[i]) if (models[f] && !this.menu.includes(f)) { this.menu.push(f); this.tree.next.push(f); } if (!ev) return; const s = this.save;
    if (ALL.includes(ev)) { const u = this.addUnicorn(ev); u.state = 'bubble'; const x = this.rng.range(-0.3, 0.3) * this.halfW(0); const b = this.bubble(x, this.skyTop + 1.6, 0.8, 1.2 * Math.max(0.75, u.size) + 0.12, { vy: -0.9, uni: u, life: 26 }); if (b) { u.inBubble = b; b.hover = 2.3; } else { u.x = x; u.z = 0.8; u.y = 6; u.state = 'air'; } if (!s.friends.includes(ev)) { s.friends.push(ev); s.write(); } this.say('arrive', null); this.focus = { x, y: 4, z: 0.8 }; this.focusT = 4; if (!this.film) this.lensTo(1.07, 0.5 + x / this.halfW(0) * 0.4, 0.45, 3, 1.2); this.allFeel('happy', 3); }
    else if (ev === 'button') { this.button.arrive(); this.fresh = this.button; s.button = true; s.write(); }
    else { if (!s.seen.includes(ev)) { s.seen.push(ev); s.write(); } this.say('fanfare', null); if (ev === 'whale' && models.whale) this.addThing(new Whale(this), t => { t.z = -5; t.y = this.skyTop * 0.78; t.x = -this.halfW(-5) - 2.5; }); else if (ev === 'ufo' && models.ufo) this.addThing(new Ufo(this), t => { t.z = -1; t.y = this.skyTop * 0.72; t.x = this.halfW(0) + 2; }); else if (ev === 'egg' && models.egg) this.addThing(new Egg(this), t => { t.x = this.portrait ? 0.9 : 0.8; t.z = this.portrait ? 4 : 2.6; t.y = groundY(t.x, t.z); }); else if (ev === 'hats') { HATS.forEach((h, i) => this.after(i * 0.35, () => this.bubble(lerp(-1, 1, i / 6) * this.halfW(0) * 0.8, this.skyTop + 0.8, 0.8, 0.5, { vy: -1.0, item: { k: 'hat', n: h }, life: 24 }).hover = 2.6 + (i % 2))); } else if (ev === 'storm') this.clouds.forEach((c, i) => this.after(i * 0.9, () => c.toot(0.9))); else for (let i = 0; i < 9; i++) this.after(i * 0.25, () => { this.ducks.push(new Duck(this, this.rng.range(-1, 1) * this.halfW(0) * 0.7, 6, this.rng.range(-1, 1.8), this.rng.pick(this.herd), i % 4)); this.say('quack', null, { pitch: i }); }); }
  }
  addThing(t, place) { place(t); this.fresh = t; this.things.push(t); t.build(this.env.scene); }
  onSleep(u) { this.did('tuck'); }
  partyNote(sx, sy, auto) {
    if (this.time - (this.lastNote ?? -1) < 0.12 || this.partyDone) { const [x, y] = this.onPlane(sx, sy, 0); this.fx.burst(x, y, 0, 10, { v: 3, s: 0.26 }); this.fx.confetti(x, y, 0, 8, 4); this.say('sparkle', { x, z: 0 }, { gain: 0.3 }); if (!auto) this.did('spark'); return; }
    this.lastNote = this.time; const hit = auto ? null : this.pick(sx, sy); let u = hit?.it?.kind === 'unicorn' ? hit.it : this.herd[this.noteI % this.herd.length]; this.audio.melodyNote('ode', this.noteI, { voice: u.name, x: this.pan(u.x) }); this.did('note'); u.sing(this.noteI, 0.3 + 0.25 * (TUNES.ode[this.noteI]?.[1] ?? 1)); if (!auto) { const [x, y] = this.onPlane(sx, sy, 1); this.fx.burst(x, y, 1, 8, { v: 2.5, s: 0.25 }); } this.env.flash[this.noteI % 7] = 1; this.noteI++;
    if (this.noteI % 15 === 0) for (let i = 0; i < 3; i++) this.after(i * 0.2, () => this.firework(this.rng.range(-0.8, 0.8) * this.halfW(-4), this.skyTop * this.rng.range(0.65, 0.95), -4)); if (this.noteI >= TUNES.ode.length) { this.partyDone = true; this.after(0.7, () => { this.say('cheer', null); this.quake(0.4); for (const u of this.herd) if (!u.asleep) { u.side = u.x > 0 ? 1 : -1; u.state = 'idle'; u.toot(this.herd.length > 3 ? 0.7 : 0.9, { quiet: true }); } this.env.rbU.all.value = 1.2; for (let i = 0; i < 9; i++) this.after(i * 0.3, () => this.firework(this.rng.range(-0.85, 0.85) * this.halfW(-4), this.skyTop * this.rng.range(0.6, 0.98), -4)); }); this.after(5.5, () => this.phase === 'party' && this.bedtime()); }
  }
  party() { if (this.phase !== 'play') return; this.liftAll(); this.phase = 'party'; this.phaseT = 0; this.noteI = 0; this.partyDone = false; this.todT = 2; this.todV = 0.07; this.env.rbU.all.value = 1.2; this.say('rainbowUp', null); this.say('cheer', null, { delay: 0.6 }); this.audio.setMood('party'); const n = this.herd.length; this.beds().forEach(([u, x, z], i) => { if (u.state === 'balloon') u.deflate(); u.graze = 0; if (u.free) u.go(x, z * 0.6 + 0.4, 3.2); }); for (const b of this.bubbles) if (b.uni) this.popBubble(b); this.thin(5); }
  bedtimeNow() { if (this.phase === 'wake') for (const u of this.herd) u.asleep && u.wake(false); this.bedtime(); }
  bedtime() { if (this.phase === 'bed' || this.phase === 'night') return; this.liftAll(); this.phase = 'bed'; this.phaseT = 0; this.todT = 3; this.todV = 0.085; this.audio.setMood('sunset'); this.sun.feel('yawn', 3); this.say('yawn', null, { pitch: -5, gain: 0.6 }); this.after(1.4, () => { this.sun.toot(0.3, { voice: 'sleepy' }); this.sunT = 0; this.moonT = 1; }); for (const b of this.bubbles) if (b.uni) this.popBubble(b); this.thin(4); this.beds().forEach(([u, x, z]) => { u.dance = 0; if (u.state === 'balloon') u.deflate(); u.bed = [x, z]; if (u.free) u.go(x, z, 1.6); }); for (const f of this.foods) if (f.state === 'hang') f.dead = true; for (const t of this.things) if (t.life !== undefined) t.life = Math.min(t.life, 0); for (const d of this.ducks) d.life = Math.min(d.life, 0); this.autoBed = 15; if (!this.film) this.lensTo(1.06, 0.5, 0.6, 1e9, 0.3); }
  lullaby(p) { this.audio.melodyNote('twinkle', this.noteI, { x: this.pan(p.wx) }); this.noteI++; this.env.skyU.twk.value = 1; const [x, y] = this.onPlane(p.sx, p.sy, -4); this.fx.burst(x, y, -4, 8, { c: '#fff2c0', v: 1.2, s: 0.34, g: -0.2, life: 1.6 }); this.did('twinkle'); if (this.noteI === TUNES.twinkle.length) { this.after(1, () => { this.moon.feel('yawn', 1.6); this.say('yawn', null, { gain: 0.35, pitch: -4 }); }); this.after(3, () => { this.moon.toot(0.2); this.moon.shut = 1; }); } }
  morning() { if (this.phase !== 'night') return; this.liftAll(); this.say('yawn', null, { pitch: 2 }); this.after(0.8, () => { this.sun.toot(0.7); this.say('arrive', null); }); this.save.day++; this.save.write(); for (const u of this.herd) { u.setHat(u.hat); } this.start(); this.sun.up01 = 0.3; this.tod = 2.9; this.todT = 0; this.todV = 0.45; this.moonT = 0; for (const u of this.herd) u.t = 5; }
  get asleepAll() { return this.herd.every(u => u.asleep); }

  // ── one tick ─────────────────────────────────────────────────────
  step(dt) {
    this.time += dt; this.phaseT += dt; this.idle += dt; this.focusT -= dt; if (this.focusT < 0) this.focus = null;
    if (this.queue.length) { const due = this.queue.filter(q => q.t <= this.time); if (due.length) { this.queue = this.queue.filter(q => q.t > this.time); for (const q of due) q.fn(); } }
    for (const p of this.ptrs.values()) { const held = this.time - p.t; if (p.ground && !p.moved && held > 0.55 && !p.called && this.phase === 'play') { p.called = true; this.callAll(p); } if (p.called && this.phase === 'play') { p.ct = (p.ct ?? 0) - dt; if (p.ct < 0) { p.ct = 0.5; const g = this.onGround(p.sx, p.sy); if (g) this.gather(g[0], g[2]); } } if (p.blow) { const b = p.blow; if (b.dead || b.r > 1.15) { if (!b.dead && b.r > 1.15) { b.ptr = null; b.wob = 1; b.vy = 0.5; } p.blow = null; } else { b.r += dt * 0.42; b.wob = Math.max(b.wob, 0.15); } } if (this.time - (p.mt ?? p.t) > 25) this.lift(p.id); /* a lift that was never reported */ }
    this.day(dt); for (const t of this.things) t.step(dt); for (const u of this.herd) u.step(dt); this.apart(dt); for (const f of this.foods) f.step(dt); for (const d of this.ducks) d.step(dt); for (const f of this.flies) f.step(dt); this.flowers.step(dt);
    for (const b of this.bubbles) { b.t += dt; b.wob *= Math.exp(-dt * 1.8); if (!b.ptr) { b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const d = Math.exp(-0.9 * dt); b.vx *= d; b.vz *= d; if (b.hover) b.vy = damp(b.vy, (b.hover - b.y) * 0.8 + Math.sin(b.t * 1.3) * 0.2, 1.5, dt); else { b.vy = damp(b.vy, b.y > this.skyTop * 0.8 ? -0.02 : 0.34, 0.8, dt); b.vx += Math.sin(b.t * 0.7 + b.seed) * 0.14 * dt; } const w = this.halfW(b.z) - b.r; if (Math.abs(b.x) > w && b.t > 2) b.vx -= Math.sign(b.x) * 1.2 * dt; } if (b.t > b.life && !b.ptr) this.popBubble(b); }
    for (let i = 0; i < this.bubbles.length; i++) for (let j = i + 1; j < this.bubbles.length; j++) { const a = this.bubbles[i], b = this.bubbles[j]; const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, m = (a.r + b.r) * 1.02; if (d2 < m * m && d2 > 1e-6) { const d = Math.sqrt(d2), k = (m - d) * 1.6 * dt / d; if (!a.ptr && !a.uni) { a.x -= dx * k; a.y -= dy * k; } if (!b.ptr && !b.uni) { b.x += dx * k; b.y += dy * k; } } } // they nudge each other apart
    const alive = (l) => { let any = false; for (const o of l) if (o.dead) { any = true; o.gone?.(); if (o.kind === 'thing') { this.audio.inflateStop(o.name); if (o.ptr?.target === o) o.ptr.target = null; if (o.o) this.env.scene.remove(o.o); } } return any ? l.filter(o => !o.dead) : l; }; this.bubbles = alive(this.bubbles); this.foods = alive(this.foods); this.ducks = alive(this.ducks); this.things = alive(this.things); if (this.ducks.length > 14) this.ducks[0].life = Math.min(this.ducks[0].life, 0);
    this.lensStep(dt); this.snowT = Math.max(0, this.snowT - dt); this.shake *= Math.exp(-dt * 3.2); this.hints(dt);
  }
  callAll(p) { const g = this.onGround(p.sx, p.sy); if (!g) return; this.did('call'); this.say('whinny', null); this.gather(g[0], g[2], true); for (const u of this.herd) if (u.free) { u.vy = 2; } }
  gather(x, z, first) { // they come running, and the first time they bow. she is in charge
    const l = this.herd.filter(u => u.free), n = l.length; l.forEach((u, i) => { const a = Math.PI * (0.12 + 0.76 * (n < 2 ? 0.2 : i / (n - 1))) + Math.PI, R = 0.95 + n * 0.13; const tx = x + Math.cos(a) * R * 1.25, tz = clamp(z + Math.sin(a) * R * 0.8 + 0.2, this.zMin, this.zMax); if (first) u.arrive = () => { u.bow = 1.5; u.lookCam = true; u.wait = 2; }; if (Math.hypot(u.x - tx, u.z - tz) > 0.35) u.go(tx, tz, 4.2); else { u.lookCam = false; u.wait = 1.2; } }); }
  apart(dt) { const h = this.herd; for (let i = 0; i < h.length; i++) for (let j = i + 1; j < h.length; j++) { const a = h[i], b = h[j]; if (a.y > 1.2 || b.y > 1.2 || a.asleep || b.asleep || a.state === 'bubble' || b.state === 'bubble') continue; const dx = b.x - a.x, dz = (b.z - a.z) * 1.25, d = Math.hypot(dx, dz) || 0.01, m = 0.62 * (a.s + b.s); if (d < m) { const k = (m - d) * 2.4 * dt, nx = dx / d || 1, nz = dz / d; if (a.state !== 'held' && a.state !== 'carried') { a.x -= nx * k; a.z -= nz * k; } if (b.state !== 'held' && b.state !== 'carried') { b.x += nx * k; b.z += nz * k; } } } for (const u of h) if (u.state !== 'fly' && u.state !== 'bubble') { const w = this.bounds(u.z) + 0.3; u.x = clamp(u.x, -w, w); u.z = clamp(u.z, this.zMin - 0.5, this.zMax + 0.4); } }
  day(dt) {
    const L = this.save.len; this.tod += clamp(this.todT - this.tod, -this.todV * dt, this.todV * dt); this.sun.up01 = damp(this.sun.up01, this.sunT, 0.55, dt); this.moon.up01 = damp(this.moon.up01, this.moonT, 0.45, dt); this.env.dim = damp(this.env.dim, this.dimT, 0.15, dt);
    for (const [o, k] of [[this.sun, this.sun.up01], [this.moon, this.moon.up01]]) { o.x = lerp(o.low[0], o.sky[0], k); o.y = lerp(o.low[1] - 5 + 5 * Math.min(1, k * 3.2), o.sky[1], smooth(0, 1, k)); o.z = -33; }
    if (this.phase === 'wake') { if (this.began && (this.asleepAll === false) && !this.herd.some(u => u.asleep)) { this.phase = 'play'; this.phaseT = 0; this.audio.setMood('day'); this.todT = 1; this.todV = 0.03; this.after(1.2, () => { for (const u of this.herd) if (u.free) { u.bow = 1.6; u.yawT = 0; u.lookCam = true; u.wait = 2; } this.say('fanfare', null, { gain: 0.6 }); }); } else if (this.began && this.phaseT > 6) { this.phaseT = 4.4; const u = this.herd.find(u => u.asleep); if (u) u.wake(); } }
    if (this.phase === 'play') {
      const i = Math.min(6, Math.floor(this.colour)), bt = BAND_S[i] * L / this.speed; this.allow = Math.min(7, this.allow + dt / bt); this.energy += dt / (bt * 2.3); const want = Math.min(this.allow, this.colour + Math.max(0, this.energy)); const add = Math.min(want - this.colour, dt * 0.25); if (add > 0) { const was = Math.floor(this.colour); this.colour += add; this.energy = Math.max(0, this.energy - add); this.energy = Math.min(this.energy, 0.5); if (Math.floor(this.colour + 1e-6) > was) { this.colour = Math.floor(this.colour + 1e-6); this.bandDone(was); } }
      for (let k = 0; k < 7; k++) this.env.band[k] = clamp(this.colour - k);
      this.gag = (this.gag ?? 30) - dt; if (this.gag < 0) { this.gag = this.rng.range(24, 48); this.surprise(); }
    }
    if (this.phase === 'party') { if (this.idle > 2.6 && !this.partyDone && this.time - (this.lastNote ?? 0) > 0.55) this.partyNote(this.W / 2, this.H * 0.6, true); if (this.phaseT > 1) for (const u of this.herd) if (u.free) u.dance = Math.max(u.dance, 0.3); }
    if (this.phase === 'bed') { this.autoBed -= dt; for (const u of this.herd) if (!u.asleep && u.free && u.state !== 'walk' && u.bed && Math.hypot(u.x - u.bed[0], u.z - u.bed[1]) > 0.8) u.go(u.bed[0], u.bed[1], 1.6); if (this.autoBed < 0) { this.autoBed = 9; const u = this.herd.find(u => !u.asleep && u.free); if (u) u.lieDown(); } if (this.phaseT > 120) for (const u of this.herd) if (!u.asleep) u.lieDown(); if (this.asleepAll && this.phaseT > 6) { this.phase = 'night'; this.phaseT = 0; this.noteI = 0; this.audio.setMood('night'); this.say('owl', null, { gain: 0.4, delay: 2 }); } }
    if (this.phase === 'night') { this.dimT = smooth(45, 120, this.phaseT) * 0.9; if (this.phaseT > 60 && !this.quiet) { this.quiet = true; this.audio.setMood('sleep'); } this.moon.shut = Math.max(this.moon.shut, this.phaseT > 75 ? 1 : 0); this.sunT = this.phaseT > 120 ? 0.3 : 0; } else this.quiet = false;
  }
  bandDone(i) { this.env.flash[i] = 1.6; this.env.rbU.wob.value = 1.5; this.say('rainbowUp', null); for (let k = 0; k < 26; k++) { const a = Math.PI * (k / 26), r = this.rb.R * 0.42; this.fx.spark(Math.cos(a) * r, this.rb.y * 0.45 + 1.9 + Math.sin(a) * r, -11, i, { s: 0.5, v: 0.8, life: 1.6, g: -0.6 }); } if (i >= 6) this.after(2.2, () => this.party()); else this.after(1.4, () => this.phase === 'play' && this.arriveNext(i)); }
  surprise() { // the place has a sense of humour of its own
    const r = this.rng, h = this.herd.filter(u => u.free); const q = r.pick(['sun', 'snail', 'sneeze', 'chain', 'cloud', 'hill', 'hiccup', 'birds']);
    if (q === 'sun' && !this.sun.ptr) { this.sun.toot(0.3); this.sun.feel('side', 1.6); } else if (q === 'snail' && !this.snail.ptr) this.snail.toot(0.1); else if (q === 'cloud') { const c = r.pick(this.clouds); if (!c.ptr) c.toot(0.35); } else if (q === 'hill' && !this.hill.ptr) { this.hill.awake = 7; this.hill.feel('calm', 3); this.say('snore', null, { pitch: -8, gain: 0.5 }); } else if (q === 'birds') this.birds(-this.halfW(-6), 3, -4, 5); else if (h.length) { const u = r.pick(h); if (q === 'chain') h.forEach((o, i) => this.after(i * 0.28, () => { if (o.free) { o.cheeky(); o.toot(0.16 + 0.05 * i); } })); else if (q === 'hiccup') [0, 0.8, 1.6].forEach(t => this.after(t, () => { if (u.free) { u.sq.kick(5); u.feel('shock', 0.5); this.say('hic', u); this.bubble(u.x, u.cy + 0.4, u.z + 0.5, 0.2, { vy: 0.8 }); } })); else { u.feel('yawn', 0.8); this.after(0.8, () => { this.say('sneeze', u); u.sq.kick(8); this.blast(u.x, u.z, 0.8); if (u.free) { u.cheeky(); u.toot(0.2); } }); } }
  }

  // ── showing her something she could do ───────────────────────────
  hints(dt) {
    const H = this.hand; if (H) { H.t += dt; const o = H.o; if (o.dead || (o.kind === 'food' && o.state !== 'hang')) return this.hideHand(); H.x = o.cx; H.y = o.cy; H.z = o.cz; if (H.t > 0.9 && !H.p) { H.p = 1; if (o.sq) o.sq.kick(-3); if (o.puff) o.puff.kick(3); this.say('touch', o); } if (H.t > 1.9 && H.p === 1) { H.p = 2; if (o.kind === 'unicorn' && o.free) { o.cheeky(); o.toot(0.22, { quiet: true }); } else if (o.sq) o.sq.kick(5); } if (H.t > 3) this.hideHand(); return; }
    if ([...this.ptrs.values()].some(p => this.time - (p.moved ? p.mt : p.t) < 4) || this.idle < (this.phase === 'night' ? 7 : this.phase === 'wake' ? 2.2 : 4.5)) return; this.hintT -= dt; if (this.hintT > 0) return; this.hintT = this.phase === 'night' ? 9 : 3.2; const c = [];
    const un = this.herd.filter(u => this.phase === 'wake' ? u.asleep : this.phase === 'bed' ? !u.asleep && u.free : u.free); const b = this.bubbles.find(b => b.uni); if (b) c.push({ get cx() { return b.x; }, get cy() { return b.y; }, get cz() { return b.z; }, get dead() { return b.dead; } });
    else if (this.phase === 'night') { c.push(this.moon, this.rng.pick(this.herd)); } else if (un.length) { const u = un.includes(this.lead) && this.rng.chance(0.3) ? this.lead : this.rng.pick(un); c.push(u, u); if (this.phase === 'play') { const f = this.foods.filter(f => f.state === 'hang' && f.grow > 0.9); if (f.length) c.push(this.rng.pick(f), this.rng.pick(f)); if (this.button.on) c.push(this.button); if (this.phaseT > 60) c.push(this.snail, this.frog, this.sun, this.hill, this.castle, this.rng.pick(this.clouds), this.tree); } }
    if (!c.length) c.push(this.frog); if (this.fresh && this.phase === 'play' && !b) { if (!this.fresh.dead && Math.abs(this.fresh.cx) < this.halfW(this.fresh.cz)) { c.length = 0; c.push(this.fresh); } } let o = this.rng.pick(c); if (o === this.fresh) this.fresh = null; if (o === this.lastHint) o = this.rng.pick(c); this.lastHint = o; this.hand = { o, t: 0, p: 0, x: o.cx, y: o.cy, z: o.cz }; this.hintsShown = (this.hintsShown || 0) + 1;
  }
  hideHand() { this.hand = null; }
}
