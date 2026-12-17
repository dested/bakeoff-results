// Bedtime. For once, she is the one who says goodnight.
import * as THREE from 'three';
import { Place, V3, PENTA } from './base.js';
import { toy, plain, ENV } from '../gfx/toy.js';
import { model } from '../gfx/models.js';
import { S, PASTEL, VIVID } from '../gfx/fx.js';
import { Spring, clamp, lerp, smooth, TAU, damp } from '../core/util.js';

const A = V3(), B = V3(), C = (h) => new THREE.Color(h);
const QUILT = [['#7f8df0', '#ffd95a', '#ff9ecb'], ['#ff8a70', '#fff4e0', '#ffc93c'], ['#35c4c8', '#fff4e0', '#8fe3c0'], ['#a66be0', '#ff9ecb', '#ffd95a'], ['#6cc5f5', '#fff4e0', '#7f8df0']];

export default class Bed extends Place {
  constructor(game) {
    super(game); const g = this.group; this.frame = { at: [0, 2.35, 0], size: [10.4, 7.2], narrow: [5.6, 9.6], pitch: .16, lift: .7 };
    const cm = this.cm = toy({ gloss: 0, fog: .5, rim: 1.2 }); cm.uniforms.uGlow.value.setRGB(.05, .05, .09); this.clouds = [];
    const put = (n, x, y, z, s) => { const m = model(n, { mat: cm, cast: false }); m.position.set(x, y, z); m.scale.setScalar(s); g.add(m); this.clouds.push({ m, y, y0: y, front: z > 2, p: x * 1.3 + z }); };
    for (let i = 0; i < 9; i++) put(['cloud_a', 'cloud_b', 'cloud_c'][i % 3], (i - 4) * 3.0, -1.35 - (i % 2) * .3, -1 - (i % 3) * 1.2, 2.9); for (let i = 0; i < 8; i++) put(['cloud_b', 'cloud_c', 'cloud_a'][i % 3], (i - 3.5) * 3.2, -1.5 - (i % 2) * .25, 2.9, 2.5); for (let i = 0; i < 8; i++) put(['cloud_c', 'cloud_a', 'cloud_b'][i % 3], (i - 3.5) * 5, -2.2, -9 - (i % 2) * 3, 4);
    this.moon = { m: model('moon', { mat: toy({ gloss: .3, fog: 0 }), cast: false, receive: false }), sp: new Spring(0, 120, 7), n: 0 }; this.moon.m.material.uniforms.uGlow.value.setRGB(.42, .38, .22); g.add(this.moon.m);
    this.sun = { m: model('sun', { mat: toy({ gloss: .2, fog: 0 }), cast: false, receive: false }), sp: new Spring(0, 120, 7), n: 0, up: 0 }; this.sun.m.material.uniforms.uGlow.value.setRGB(.2, .10, .02); g.add(this.sun.m);
    this.castle = model('castle', { cast: false, receive: false, scale: .9 }); this.castle.position.set(8.5, -1.4, -26); g.add(this.castle);
    this.beds = []; for (let i = 0; i < 5; i++) { const b = new THREE.Group(), m = model('bed'), p = model('pillow'); p.position.set(-.82, .66, .08); p.rotation.y = .1; b.add(m, p); const q = this.quilt(i); b.add(q.m); g.add(b); this.beds.push({ b, m, p, q }); }
    this.lamps = [0, 1].map((i) => { const m = model('lantern', { mat: toy({ gloss: .3 }) }); g.add(m); return { m, on: true, k: 1, sp: new Spring(0, 60, 2.2), i }; });
    this.teddy = { m: model('teddy', { scale: 1 }), sp: new Spring(0, 180, 8) }; g.add(this.teddy.m);
    this.stars = []; for (let i = 0; i < 40; i++) { const m = model('star', { mat: this.sm || (this.sm = (() => { const q = toy({ gloss: .2, fog: 0 }); q.uniforms.uGlow.value.setRGB(.55, .42, .12); return q; })()), cast: false, receive: false }); m.visible = false; g.add(m); this.stars.push({ m, s: 0, v: 0, to: 0 }); }
  }
  // a blanket is a soft height field that can be pulled up and can be billowed from below
  quilt(i) {
    const X = 34, Z = 30, P = [], I = [], UV = []; for (let z = 0; z <= Z; z++) for (let x = 0; x <= X; x++) { P.push(x / X, 0, z / Z); } for (let z = 0; z < Z; z++) for (let x = 0; x < X; x++) { const a = z * (X + 1) + x; I.push(a, a + X + 1, a + 1, a + 1, a + X + 1, a + X + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, k) => k % 3 === 1 ? 1 : 0), 3)); g.setIndex(I); plain(g); const c = QUILT[i % 5].map(C);
    const U = { uUp: { value: 0 }, uBump: { value: new THREE.Vector3(0, 0, 0) }, uBr: { value: 0 }, qa: { value: c[0] }, qb: { value: c[1] }, qc: { value: c[2] } };
    const pars = `uniform float uUp, uBr; uniform vec3 uBump; varying vec2 vQ;
float qh(float x, float z){ float body = exp(-pow((x-.40)*2.7,2.))*.60 + exp(-pow((x-.06)*5.,2.))*.12; float h = .06 + body*(1.+uBr)*(1.-pow(abs(z),2.6)*.92); vec2 d = vec2((x-uBump.x)*5.,(z-uBump.y)*1.8); h += uBump.z*exp(-dot(d,d)); return h + sin(x*26.+z*3.)*.010; }
vec3 qp(vec2 u){ float k = uUp, x = mix(1., u.x, k), s = u.y*2.-1., a = abs(s), z = min(a/.62, 1.), o = max(a-.62, 0.)/.38; float lift = (1.-k)*.10*sin(u.x*20.); float drop = o*.50; return vec3(-.28 + x*1.52, .66 + qh(x, z*sign(s)) + lift - drop, sign(s)*(z*.86 + smoothstep(0.,.35,o)*.05 + sin(x*22.)*.025*o)); }`;
    const m = new THREE.Mesh(g, toy({ gloss: .15, pars, uniforms: U, side: THREE.DoubleSide, deform: `{ vec2 u = position.xz; vQ = u; vec3 p = qp(u); vec3 dx = qp(u+vec2(.012,0.))-qp(u-vec2(.012,0.)), dz = qp(u+vec2(0.,.02))-qp(u-vec2(0.,.02)); transformed = p; objectNormal = normalize(cross(dz,dx)+vec3(0.,1e-4,0.)); }`, fpars: 'uniform vec3 qa,qb,qc; varying vec2 vQ;', base: `{ vec2 p = vQ*vec2(8.,9.); vec2 c = floor(p), f = fract(p)-.5; float k = mod(c.x+c.y,2.); base = mix(qa, qb, k); float a = atan(f.x,f.y), n = 6.2831/5.; float s = length(f)*(.75+.35*cos(a*5.)); base = mix(base, mix(qc, qa, 1.-k), smoothstep(.20,.185,s)); float ed = min(min(f.x+.5,.5-f.x),min(f.y+.5,.5-f.y)); base *= .86+.14*smoothstep(.0,.09,ed); base = mix(base, vec3(1.,.97,.92), smoothstep(.10,.085,vQ.x)); ao *= .72+.28*smoothstep(0.,.12,ed); }` }));
    m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.customDepthMaterial = m.material.userData.depth; return { m, U, up: new Spring(0, 60, 12), bump: 0, bt: 9 };
  }
  enter() {
    const G = this.game, me = this; this.things.length = 0; G.sky.set('bed', 0); G.sound.music('night'); G.dimTo = 0; G.dim = 0; this.done = false; this.calmT = 0; this.hintN = 0; this.sun.n = 0; this.sun.up = 0; this.starN = 0; this.crick = G.sound.loop?.('crickets', { gain: .08, fade: 3 }); this.auto = 0; this.snores = true; for (const s of this.stars) { s.to = 0; s.s = 0; s.m.visible = false; } for (const l of this.lamps) { l.on = true; l.k = 1; }
    const fam = G.herd().slice(0, 5); this.kids = fam.map((u, i) => { const b = this.beds[i]; G.addActor(u); u.stage = 0; u.bed = b; b.q.up.set(0); b.q.bt = 9; u.sp.lie.set(0); u.wanderT = .4 + i * .5; this.uniThing(u, { down: (v, z, p) => { this.tuck(v); return true; }, hold: () => true, brush: () => { } }); return u; }); this.beds.forEach((b, i) => { b.b.visible = i < fam.length; });
    this.thing({ name: 'moon', r: 1.2, pos: () => this.moon.m.position.clone(), down: () => { this.moon.sp.kick(5); this.moon.n++; G.sound.play(this.moon.n % 3 ? 'chime' : 'yawn', { gain: .5, pitch: .7 }); G.fx.sparkle(A.copy(this.moon.m.position), 14, 2, C('#fff0b8'), .4); } });
    for (const l of this.lamps) this.thing({ name: 'lamp', r: .62, pri: .2, pos: () => l.m.position.clone().setY(l.m.position.y - .35), down: () => { l.on = !l.on; l.sp.kick(3); G.sound.play('click', { gain: .6 }); G.fx.sparkle(A.copy(l.m.position), 4, .3); } });
    this.thing({ name: 'teddy', r: .5, pri: .25, pos: () => this.teddy.m.position.clone().setY(this.teddy.m.position.y + .3), down: () => { this.teddy.sp.kick(-7); G.sound.toot('squeak', { size: .05, pitch: 1.3, gain: .5 }); G.fx.hearts(this.teddy.m.position, 2, .3); } });
    this.thing({ name: 'sun', r: 1.3, pri: .1, on: () => this.done, pos: () => this.sun.m.position.clone(), down: () => this.pokeSun() });
    this.layout();
  }
  leave() { super.leave(); this.crick?.stop?.(1); this.crick = null; for (const u of this.kids || []) { u.sp.lie.set(0); u.ground = null; u.mute = false; } ENV.uLamp.value[0].w = ENV.uLamp.value[1].w = 0; }
  layout() {
    const G = this.game, tall = G.w < G.h, n = this.kids?.length || 1; for (const c of this.clouds) c.y = c.y0 - (tall && c.front ? 1.0 : 0); const L = tall ? [[.1, -1.6, 1.2, 1.55], [-1.32, 1.0, .74, .55], [1.5, 1.1, .74, .45], [-1.35, 2.8, .70, -.50], [1.38, 2.8, .70, -.42]] : [[n === 1 ? 0 : -.2, -.6, 1.34], [-3.6, 1.1, .78], [3.5, 1.2, .78], [-1.5, 2.6, .70], [1.6, 2.7, .70]];
    this.kids?.forEach((u, i) => { const [x, z, s, y = 0] = L[i], b = u.bed; b.b.position.set(x, y, z); b.y = y; b.b.scale.setScalar(s * 1.16); b.s = s * 1.16; u.home = V3(x, 0, z); u.ground = () => y + .60 * b.s; const [dx, dz] = this.lieAt(u); u.place(u.stage > 0 ? x + dx : x, u.stage > 0 ? z + dz : z, u.stage > 0 ? -.80 : .3); });
    this.lamps.forEach((l, i) => { const p = G.unproject((i ? 1 : -1) * (tall ? .72 : .62), tall ? .50 : .72, -.6, A); l.p = p.clone(); l.m.position.copy(p); }); this.teddy.m.position.set(tall ? -2.1 : 2.35, tall ? 1.5 : -.05, tall ? -1.2 : .55); this.teddy.m.rotation.y = tall ? .4 : -.4; }
  lieAt(u) { const s = u.bed.s; return [.12 * s, .06 * s]; }
  awake() { return this.kids.filter((u) => u.stage < 3); }
  // three kind taps: lie down, blanket, kiss
  tuck(u) {
    const G = this.game, me = this, b = u.bed; this.auto = 0; if (u.tucking) { u.sp.sq.kick(-1.5); G.fx.sparkle(u.headAt(A), 3, .4); G.sound.play('blanket', { gain: .35, pitch: 1.2 }); return; }
    if (u.stage === 0) { u.stage = 1; u.tucking = true; u.perform((function* () { u.mood('yawn', 1.3); u.say('yawn', { gain: .6 }); u.jump(2.5); yield .35; const [dx, dz] = me.lieAt(u), x = u.home.x + dx, z = u.home.z + dz; u.yawTo = -.80; u.sp.lie.to = 1; let t = 0; const p = u.pos.clone(); while (t < 1) { t = Math.min(1, t + G.dt / .5); u.pos.x = lerp(p.x, x, t); u.pos.z = lerp(p.z, z, t); yield 0.0001; } u.sp.sq.kick(-4); G.sound.play('blanket', { gain: .4 }); u.mood('sleepy'); u.tucking = false; })()); }
    else if (u.stage === 1) { u.stage = 2; u.tucking = true; b.q.up.to = 1; G.sound.play('blanket', { gain: .7 }); u.mood('love', .8); this.run(function* () { yield .7; u.tucking = false; if ((me.kids.indexOf(u) + (G.save.days % 2)) % 2 === 0 || me.kids.length === 1) { yield .3; me.under(u); } }()); }
    else if (u.stage === 2) { u.stage = 3; G.sound.play('heart', { gain: .8 }); G.fx.hearts(u.headAt(A), 9, .5); u.mood('love', .7); u.tucking = true; this.run(function* () { yield .7; u.mood('asleep'); u.hpAdd = .42; u.hyAdd = .30; u.tucking = false; u.snoreT = .7; G.sound.note('musicbox', PENTA[4 + me.kids.indexOf(u) % 5], { gain: .5 }); }()); }
    else { // asleep: a little squeeze, a little snuffle, sometimes a little something else
      u.pokes = (u.pokes || 0) + 1; u.sp.sq.kick(-1.6); if (u.pokes % 3 === 0) this.under(u); else { u.say('hum', { gain: .35 }); G.fx.zzz(u.headAt(A)); } }
  }
  under(u) { // the blanket rises
    const G = this.game, q = u.bed.q; if (q.bt < 2) return; q.bt = 0; const h = G.sound.toot('sleepy', { size: .35, pitch: u.voice, gain: .7, delay: .12 }); u.tootT = .5; u.tootPow = .2; if (u.stage === 3) u.mood('oops', .01); else u.mood('oops', .9); this.run(function* () { yield .75; u.bed.b.localToWorld(A.set(1.32, .7, .3)); const s = u.bed.s; A.set(u.home.x + 1.35 * s, (u.bed.y || 0) + .95 * s, u.home.z + .5 * s); G.bubbles.add(A, { r: .20 * s, vel: V3(.5, .6, .4), rise: .2, life: 7, hue: .6 }); G.sound.play('bubbleup', { gain: .3, pitch: 1.4 }); if (u.stage < 3) { u.say('giggle', { gain: .5 }); u.mood('happy', 1); } }()); }
  pokeSun() { const G = this.game, s = this.sun, me = this; s.n++; s.sp.kick(5); if (s.n < 3) { G.sound.play(s.n === 1 ? 'yawn' : 'sungiggle', { gain: .6, pitch: .8 }); s.up = s.n * .5; G.fx.sparkle(s.m.position, 8, 2, C('#ffd86a'), .5); return; } s.n = -99; G.dimTo = 0; G.sound.play('magic', { gain: .5 }); s.up = 2.4; G.sky.set('morning', 2.2); G.sound.music(null, { fade: 1 }); this.run(function* () { for (const u of me.kids) { u.mood('wow', .8); } yield 1.9; G.travel('meadow', s.m.position, { newDay: true }); }()); }
  empty(p) { // every tap in the dark lights a star
    const G = this.game, nx = p.x / G.w * 2 - 1, ny = 1 - p.y / G.h * 2; if (ny > -.15) { const s = this.stars[this.starN++ % 40], w = G.unproject(nx, ny, -7, A); s.m.position.copy(w); s.s = 0; s.v = 0; s.to = .40 + G.rng.next() * .30; s.m.visible = true; s.r = (G.rng.next() - .5) * .6; G.sound.note('musicbox', PENTA[clamp(Math.floor((ny + .2) * 7) + 3, 0, 10)], { gain: .45, pan: nx * .6 }); G.fx.sparkle(w, 6, .6, C('#fff0b8'), .2); }
    else { const w = G.unproject(nx, ny, 2.2, V3()); G.fx.puff(w, 5, C('#cfcaff'), .3, 1); G.sound.play('foam', { gain: .3 }); G.bubbles.add(w, { r: .10 + G.rng.next() * .10, rise: .25, hue: .6 }); } this.auto = Math.min(this.auto, 6); }
  drawing(p) { if ((p.st = (p.st || 0) + 1) % 5 === 0) { const q = { x: p.x, y: p.y }; if (1 - p.y / this.game.h * 2 > -.1) this.empty(q); } }
  hints() { const a = this.awake(); if (a.length) { const u = a[this.hintN % a.length]; return [{ pos: () => u.stage === 2 ? u.headAt(V3()) : u.belly(V3()), show: () => u.sp.sq.kick(-2) }]; } const l = this.lamps.find((q) => q.on); if (l) return [{ pos: () => l.m.position.clone().setY(l.m.position.y - .35), show: () => l.sp.kick(2), alive: () => l.on }]; return []; }
  step(dt) {
    const G = this.game, t = G.time, R = G.rng; this.auto += dt; for (const b of this.beds) { b.q.up.step(dt); b.q.bt += dt; } for (const l of this.lamps) { l.sp.step(dt); l.k = damp(l.k, l.on ? 1 : 0, 6, dt); } this.moon.sp.step(dt); this.sun.sp.step(dt); this.teddy.sp.step(dt); for (const s of this.stars) if (s.to) { s.v += ((s.to - s.s) * 90 - s.v * 8) * dt; s.s += s.v * dt; }
    // too excited to sleep
    for (const u of this.kids) { if (u.stage === 0 && !u.busy) { u.wanderT -= dt; if (u.wanderT < 0) { u.wanderT = .75 + R.next() * .9; u.jump(4.2); u.yawTo = R.range(-.8, .8); if (R.chance(.28)) u.toot('squeak', { size: .2, gain: .5 }); else G.sound.play('boing', { gain: .12, pitch: 1.1 + R.next() * .4 }); u.mood('happy', .9); } } else if (u.stage === 1) { u.mood('sleepy'); } if (u.stage === 3 && R.chance(dt * .16)) G.fx.zzz(u.headAt(A)); if (u.stage === 3 && R.chance(dt * .018)) this.under(u); }
    // left alone, they drift off one by one
    if (this.auto > 14) { const a = this.awake(); if (a.length) { if (!a[0].tucking) { this.tuck(a[0]); this.auto = 11.5; } } else { const l = this.lamps.find((q) => q.on); if (l) { l.on = false; G.sound.play('click', { gain: .4 }); this.auto = 12; } } }
    const all = !this.awake().length; if (all && !this.done) { this.done = true; this.calmT = 0; G.sky.set('dark', 10); this.snores = true; }
    if (this.done && this.sun.n >= 0) { this.calmT += dt; const off = this.lamps.every((l) => !l.on); G.dimTo = this.calmT > 150 ? .78 : this.calmT > 45 ? .45 : off ? .18 : 0; G.hintWait = 9; if (G.pointers.size) G.dimTo *= .4; if (this.calmT > 60 && !this.quiet) { this.quiet = true; G.sound.music(null, { fade: 12 }); } } else { G.hintWait = 4; this.quiet = false; }
    const L = ENV.uLamp.value, c = ENV.uLampCol.value; this.lamps.forEach((l, i) => { L[i].set(l.m.position.x, l.m.position.y - .5, l.m.position.z + .6, l.k > .02 ? 6.5 : 0); c[i].set('#ffb35c').multiplyScalar(1.9 * l.k * (1 + Math.sin(t * 9 + i * 3) * .02)); l.m.material.uniforms.uGlow.value.setRGB(1.0 * l.k, .62 * l.k, .24 * l.k); });
    if (R.chance(dt * .5) && !this.done) { A.set((R.next() - .5) * 9, .6 + R.next() * 3, 1 + R.next()); G.fx.add(S.sparkle, A.x, A.y, A.z, { s: .08, vx: (R.next() - .5) * .5, vy: .2, life: 2.5, drag: 0, c: C('#ffe9a0') }); }
  }
  draw() {
    const G = this.game, t = G.time, tall = G.w < G.h; for (const c of this.clouds) c.m.position.y = c.y + Math.sin(t * .5 + c.p) * .06; { const p = G.unproject(tall ? -.45 : -.80, tall ? .80 : .74, -16, A); this.moon.m.position.copy(p); const s = (tall ? 1.5 : 1.75) * (1 + this.moon.sp.v * .03); this.moon.m.scale.setScalar(s); this.moon.m.rotation.z = Math.sin(t * .5) * .06; }
    { const s = this.sun, k = this.done ? 1 : 0; s.y = damp(s.y ?? -1, k ? -1 + .55 + s.up * .28 : -1.3, 2, 1 / 60); const p = G.unproject(tall ? .6 : .72, -.02 + (s.y + .62) * .5, -20, A); s.m.position.copy(p); s.m.scale.setScalar(1.9 * (1 + s.sp.v * .03)); s.m.rotation.z = Math.sin(t * .4) * .08; s.m.visible = s.y > -1.2; }
    for (const s of this.stars) if (s.m.visible) { s.m.scale.setScalar(Math.max(s.s, .001) * (1 + Math.sin(t * 2 + s.m.position.x) * .08)); s.m.rotation.z = s.r + Math.sin(t * .8 + s.m.position.x) * .15; }
    this.lamps.forEach((l) => { l.m.position.copy(l.p); l.m.rotation.z = Math.sin(t * .8 + l.i) * .05 + l.sp.v * .12; l.m.scale.setScalar(1.25); }); const q = clamp(this.teddy.sp.v * .06, -.4, .4); this.teddy.m.scale.set(1.25 * (1 - q * .5), 1.25 * (1 + q), 1.25 * (1 - q * .5));
    for (const u of this.kids || []) { const b = u.bed.q, U = b.U; U.uUp.value = clamp(b.up.v, 0, 1.06); b.m.visible = b.up.v > .02; U.uBr.value = Math.sin(t * 1.5 + u.dancePh) * .06; const k = b.bt; U.uBump.value.set(lerp(.45, .98, smooth(.1, .8, k)), .2, Math.sin(clamp(k / .85) * Math.PI) * .5); }
  }
}
