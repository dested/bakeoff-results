import * as THREE from 'three';
import { ENV } from './gfx/toy.js';
import { Sky } from './gfx/sky.js';
import { Bubbles } from './gfx/bubbles.js';
import { Fx, S, PASTEL } from './gfx/fx.js';
import { Hair } from './gfx/hair.js';
import { Ribbon } from './gfx/ribbon.js';
import { Post } from './gfx/post.js';
import { model } from './gfx/models.js';
import { Scripts, Rng, Spring, clamp, lerp, damp, smooth, TAU } from './core/util.js';
import { Unicorn } from './actors/unicorn.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), A = V3(), B = V3(), D = V3();
const FOV = 30, TAN = Math.tan((FOV / 2) * Math.PI / 180);
const KEY = 'queen-of-toots';

export class Game {
  constructor(canvas, sound) {
    this.canvas = canvas; this.sound = sound; this.time = 0; this.fast = false; this.rng = new Rng((Date.now() ^ 0x5bd1e995) >>> 0);
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.debug.checkShaderErrors = location.search.includes('debug'); // asking for error logs makes shaders compile one by one; without it they compile side by side
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(FOV, 1.4, .5, 220); this.post = new Post(r);
    this.sky = new Sky(this.scene); this.scripts = new Scripts(); this.errors = []; this.scripts.onError = (e, t) => { this.errors.push(String(e?.stack || e).slice(0, 700)); console.error(e); for (const u of this.actors) if (u.act === t) { u.act = null; u.flying = false; u.pitch = u.roll = 0; u.squashZ = 1; u.hidden = false; u.sp.arms.to = 0; } if (t.owner === 'travel') this.rescue(); }; this.fx = new Fx(this, this.scene); this.bubbles = new Bubbles(this, this.scene); this.hair = new Hair(this.scene);
    this.pointers = new Map(); this.ribbons = []; this.free = []; this.emitters = []; this.actors = []; this.places = {}; this.place = null; this.view = { x0: -5, x1: 5, y0: 0, y1: 7 };
    this.cam = { at: V3(0, 2.4, 0), d: 14, pitch: .1, sx: new Spring(0, 220, 9), sy: new Spring(0, 220, 9), px: 0, py: 0, zoom: new Spring(1, 40, 11) };
    this.idle = 0; this.finger = null; this.fingerT = 0; this.travelling = null; this.hintState = null; this.dpr = 1; this.slow = 0; this.ft = 16; this.ready = false; this.dim = 0; this.dimTo = 0;
    this.effects = 0; this.onEffect = null;
    this.loadSave();
  }

  // ---- what she has made is remembered on this device only -------------------------
  loadSave() { let s = null; try { s = JSON.parse(localStorage.getItem(KEY)); } catch { } this.save = { herd: [{ look: 0, hats: [] }], seen: {}, fav: {}, days: 0, set: { volume: .85, music: .6, day: 1 }, ...(s && s.herd?.length ? s : {}) }; }
  store() { if (this.fast || this.film) return; try { localStorage.setItem(KEY, JSON.stringify(this.save)); } catch { } }
  forget() { const set = this.save.set; try { localStorage.removeItem(KEY); } catch { } this.loadSave(); this.save.set = set; this.store(); }

  start() {
    this.glove = model('glove', { cast: false, receive: false }); this.glove.visible = false; this.glove.renderOrder = 50; this.glove.material = this.glove.material.clone ? this.gloveMat() : this.glove.material; this.scene.add(this.glove);
    this.ready = true;
  }
  gloveMat() { const m = model('glove').material; return m; }

  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; this.w = w; this.h = h;
    this.maxDpr = Math.min(window.devicePixelRatio || 1, matchMedia('(pointer: coarse)').matches ? 1.6 : 2); const d = this.maxDpr * this.scaleQ(); this.r.setPixelRatio(d); this.r.setSize(w, h, false); this.post.size(Math.round(w * d), Math.round(h * d));
    this.camera.aspect = w / h; this.frame(true); this.place?.layout?.();
  }
  scaleQ() { return [1, .8, .65, .5][this.slow] ?? .5; }
  // watch the clock; if the device is struggling, quietly draw a little less
  tune(ms) { this.ft = lerp(this.ft, Math.min(ms, 100), .04); this.tuneT = (this.tuneT || 0) + ms; if (this.tuneT < 2500 || this.film) return; const set = (n) => { this.slow = n; this.post.on = n < 2; this.tuneT = 0; this.resize(); };
    if (this.was && this.ft > this.was * .85) { const n = this.slow - 1; this.was = 0; this.steady = true; set(n); return; } this.was = 0; // it did not help (a 30-frame power saver, say): give the sharpness back
    if (this.ft > 23 && this.slow < 3 && !this.steady) { this.was = this.ft; set(this.slow + 1); this.ft = 16; } }

  // ---- camera ---------------------------------------------------------------------
  frame(now, dt = 0) {
    const c = this.cam, f = this.place?.frame || { at: [0, 2.4, 0], size: [10.5, 7.4], narrow: [5.6, 8.5], pitch: .1 }, asp = this.w / this.h; const t = smooth(.62, 1.15, asp), W = lerp(f.narrow[0], f.size[0], t), H = lerp(f.narrow[1], f.size[1], t);
    const d = Math.max(H / 2 / TAN, W / 2 / (TAN * asp)) * c.zoom.v; const ty = f.at[1] + (asp < 1 ? (f.lift || 0) * (1 - t) : 0);
    if (now) { c.d = d; c.at.set(f.at[0], ty, f.at[2]); c.pitch = f.pitch; } else { const k = 1 - Math.exp(-dt * 3); c.d += (d - c.d) * k; c.at.x += (f.at[0] - c.at.x) * k; c.at.y += (ty - c.at.y) * k; c.at.z += (f.at[2] - c.at.z) * k; c.pitch += (f.pitch - c.pitch) * k; }
    const px = c.px * .35, py = c.py * .18; const cam = this.camera;
    cam.position.set(c.at.x + px + Math.sin(this.time * .21) * .10, c.at.y + Math.sin(c.pitch) * c.d + py, c.at.z + Math.cos(c.pitch) * c.d); A.copy(c.at); A.x += px * .25; cam.lookAt(A); cam.position.x += c.sx.v; cam.position.y += c.sy.v;
    cam.aspect = asp; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    this.unproject(-1, -1, 0, A); this.unproject(1, 1, 0, B); Object.assign(this.view, { x0: A.x, y0: A.y, x1: B.x, y1: B.y }); this.ppu = this.h / (this.view.y1 - this.view.y0);
  }
  shake(p = .3) { this.cam.sy.kick(-p * 6); this.cam.sx.kick((this.rng.next() - .5) * p * 7); }
  unproject(nx, ny, z, out = V3()) { const c = this.camera; D.set(nx, ny, .5).unproject(c).sub(c.position); const k = (z - c.position.z) / D.z; return out.copy(c.position).addScaledVector(D, k); }
  // where a screen point meets a horizontal plane
  onGround(nx, ny, y = 0, out = V3()) { const c = this.camera; D.set(nx, ny, .5).unproject(c).sub(c.position); if (D.y > -1e-3) return null; return out.copy(c.position).addScaledVector(D, (y - c.position.y) / D.y); }
  project(p, out = A) { out.copy(p).project(this.camera); out.x = (out.x * .5 + .5) * this.w; out.y = (.5 - out.y * .5) * this.h; return out; }
  pxPer(p) { const d = D.copy(p).sub(this.camera.position); const z = -d.applyQuaternion(Q.copy(this.camera.quaternion).invert()).z; return this.h / (2 * TAN * Math.max(z, .1)); }
  // at least px pixels in radius, whatever the screen
  big(r, px) { return Math.max(r, px / this.ppu); }
  pan(p) { return clamp((p.x - this.cam.at.x) / Math.max(3, this.view.x1 - this.view.x0) * 1.2, -.8, .8); }

  // ---- fingers ---------------------------------------------------------------------
  things() { return this.place ? this.place.things : []; }
  // the nearest thing to a finger, generously
  pick(x, y, brush = false) {
    let best = null, bs = 1; const G = this;
    const test = (pos, r, min, pri, thing, zone) => { const ppu = G.pxPer(pos); G.project(pos, A); const R = Math.max(r * ppu * 1.12, min), s = Math.hypot(A.x - x, A.y - y) / R; if (s < 1 && s - pri < bs) { bs = s - pri; best = { thing, zone, pos }; } };
    const tiny = Math.min(this.w, this.h) < 520 ? 34 : 46;
    for (const b of this.bubbles.list) if (b.tap && b.age > .12) test(b.pos, b.r, b.r < .25 ? tiny * .62 : tiny, b.big ? .55 : b.r < .3 ? .1 : .35, b, 'bubble');
    for (const t of this.things()) { if (t.on && !t.on()) continue; if (brush && !t.brush) continue; if (t.zones) { for (const z of t.zones()) test(z.p, z.r, z.min || tiny, (t.pri || 0) + (z.pri || 0), t, z.name); } else test(typeof t.pos === 'function' ? t.pos() : t.pos, t.r, t.min || tiny, t.pri || 0, t, null); }
    return best;
  }
  down(id, x, y) {
    if (!this.fast) this.sound.unlock?.(); if (!this.ready) return; if (this.pointers.has(id)) this.up(id); if (this.pointers.size > 11) this.up(this.pointers.keys().next().value); this.idle = 0; this.hideHint();
    const p = { id, x, y, x0: x, y0: y, t: 0, dist: 0, over: null, rib: null, thing: null }; this.pointers.set(id, p); this.setFinger(p);
    if (this.travelling) { this.unproject(p.x / this.w * 2 - 1, 1 - p.y / this.h * 2, 3, A); this.fx.sparkle(A, 8, .5); this.sound.play('pop', { gain: .5, pitch: 1 + this.rng.next() * .5 }); return p; }
    if (this.place?.intercept?.(p)) { return p; }
    const hit = this.pick(x, y); this.fx.add(S.ring, ...this.unproject(x / this.w * 2 - 1, 1 - y / this.h * 2, 4, A).toArray(), { s: .12, grow: 1.6, life: .3, a: .8, c: WHITE });
    if (hit) { p.over = hit.thing; if (hit.zone === 'bubble') { this.tapBubble(hit.thing); } else { p.thing = hit.thing; p.zone = hit.zone; hit.thing.down?.(p, hit.zone); } }
    else { p.bg = true; this.place?.empty?.(p); }
    return p;
  }
  tapBubble(b) { if (b.tapped) b.tapped(b); else this.bubbles.pop(b); }
  move(id, x, y) {
    const p = this.pointers.get(id); if (!p) return; const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy); p.dx = dx; p.dy = dy; p.x = x; p.y = y; p.dist += d; this.idle = 0; this.setFinger(p); if (this.travelling) return;
    if (p.dist > 14) {
      if (!p.rib && this.ribbons.length < 8 && !(p.thing?.name === 'unicorn' || this.place?.ribW === 0)) { p.rib = this.ribbon({ width: this.place?.ribW ?? .62, life: this.place?.trailLife || 1.6 }); p.rib.push(this.fingerAt(p, A)); } if (p.rib && p.rib.push(this.fingerAt(p, A)) && this.place?.drawing) this.place.drawing(p);
      const h = this.pick(x, y, true); const t = h ? h.thing : null; if (t !== p.over) { p.over = t; if (h) { if (h.zone === 'bubble') { if (!h.thing.big || p.dist > 60) this.tapBubble(h.thing); } else if (t !== p.thing) { t.brush(p, h.zone); } } }
    }
    p.thing?.drag?.(p);
  }
  up(id) { const p = this.pointers.get(id); if (!p) return; this.pointers.delete(id); p.thing?.up?.(p); if (p.rib) p.rib.done = true; p.gone = true; this.place?.lifted?.(p); }
  upAll() { for (const id of [...this.pointers.keys()]) this.up(id); }
  fingerAt(p, out) { return this.unproject(p.x / this.w * 2 - 1, 1 - p.y / this.h * 2, this.place?.fingerZ ?? 2.2, out); }
  setFinger(p) { this.finger = this.fingerAt(p, this.finger || V3()); this.fingerT = 2.2; }
  ribbon(o) { const r = this.free.pop() || new Ribbon(this.scene, o); r.width = o.width; r.life = o.life; r.alpha = 1; r.done = false; r.hold = false; r.flip = !!o.flip; r.drift = false; r.spacing = o.spacing || .12; r.len = 0; r.clear(); r.mesh.visible = true; this.ribbons.push(r); return r; }

  // a model centred on its own middle and sized to fit, for putting inside bubbles
  prop(name, fit = .3, mat) { const g = new THREE.Group(), m = model(name, { mat, cast: false, receive: false }), b = m.geometry.boundingSphere; if (b) { const s = fit / b.radius; m.scale.setScalar(s); m.position.copy(b.center).multiplyScalar(-s); } g.add(m); g.userData.name = name; return g; }

  // ---- toots -----------------------------------------------------------------------
  emitToot(u, size, dur, rate = 1) { this.emitters.push({ u, t: 0, dur: Math.min(dur, 3), size, rate, a: 1, b: 1 }); this.place?.heard?.(u, size); if (size > .75) this.shake(size * .35); }
  stepEmitters(dt) {
    const R = this.rng; for (let i = this.emitters.length - 1; i >= 0; i--) { const e = this.emitters[i], u = e.u; e.t += dt; if (e.t > e.dur || !u.root.parent) { this.emitters.splice(i, 1); continue; }
      u.bum(A); B.set(0, .12, -1).applyQuaternion(u.q); const s = u.size / 1.45, fall = 1 - e.t / e.dur * .5;
      e.b += dt * 26 * fall; while (e.b > 1) { e.b--; if (!this.fast) this.fx.puff(A, 1, u.tootColor || TOOT[(Math.random() * 7) | 0], (.15 + e.size * .30) * s, 1.2 + e.size * 2.8, B); }
      e.a += dt * e.rate * (2.5 + e.size * 7) * fall; while (e.a > 1) { e.a--; const r = (.07 + R.next() * (.06 + e.size * .20)) * s; this.bubbles.add(A, { r, vel: D.copy(B).multiplyScalar((1.6 + R.next() * 2.6) * (.6 + e.size)).add(C3.set((R.next() - .5) * 1.4, R.next() * 1.5, (R.next() - .2) * 1.2)), rise: .5 + R.next() * .4 }); } }
  }

  // ---- travelling between places inside a giant bubble ------------------------------
  travel(name, from, opts) {
    if (this.travelling) return; this.hideHint(); const W = this.post.W, c = from ? this.project(from, A).clone() : V3(this.w / 2, this.h / 2); W.uW.value.set(c.x / this.w * 2 - 1, 1 - c.y / this.h * 2, .001, .35); W.uPopT.value = 0; this.travelling = name; const G = this; this.sound.play('bubbleup', { gain: .9 }); this.sound.play('whoosh', { gain: .5, delay: .25 });
    this.scripts.run(function* () {
      const asp = G.w / G.h, full = Math.hypot(asp, 1) * 2.15; let t = 0; while (t < 1) { t += G.dt / .85; const k = Math.min(t, 1); W.uW.value.z = full * (k * k * k * .9 + .1 * k); W.uW.value.w = lerp(.25, 1, smooth(.35, .85, k)); yield 0.0001; }
      G.enter(name, opts); yield .22; G.sound.play('bigpop', { gain: .9 }); t = 0; while (t < 1) { t += G.dt / .55; W.uPopT.value = Math.max(.001, t * t * full * 1.1); yield 0.0001; } W.uW.value.z = 0; W.uPopT.value = 0; G.travelling = null; G.idle = 0; G.place.arrived?.();
    }(), 'travel');
  }
  enter(name, opts) {
    const old = this.place; if (old) { try { old.leave?.(); } catch (e) { console.error(e); } // a place that never finished opening may not close neatly
      this.scripts.stopAll(old); old.group.visible = false; old.group.removeFromParent(); }
    for (const u of this.actors.slice()) this.removeActor(u); this.bubbles.clear(true); this.emitters.length = 0; this.fx.n = 0; for (const r of this.ribbons) r.done = true, r.clear(); for (const p of this.pointers.values()) { p.thing = null; p.over = null; p.rib = null; p.blow = null; p.snd = null; p.bg = true; p.t = 0; }
    this.dimTo = 0; this.hintWait = 4; this.hintState = null; this.sound.hush?.(false); const p = this.place = this.places[name]; p.time = 0; this.cam.zoom.set(1); this.scene.add(p.group); p.group.visible = true; this.frame(true); p.enter(opts || {}); this.frame(true); p.layout?.(); this.store();
  }
  // if a place ever fails to open, go home to the meadow rather than leave her looking at nothing
  rescue() { const W = this.post.W; W.uW.value.z = 0; W.uPopT.value = 0; this.travelling = null; if (this.rescuing) return; this.rescuing = true; try { this.scripts.list.length = 0; this.enter('meadow', { from: 'rescue' }); } catch (e) { console.error(e); } this.rescuing = false; }
  addActor(u) { if (!this.actors.includes(u)) { this.actors.push(u); u.attach(this.scene); } return u; }
  removeActor(u) { const i = this.actors.indexOf(u); if (i >= 0) this.actors.splice(i, 1); u.detach(); if (u.act) this.scripts.stop(u.act); u.act = null; u.flying = false; u.lookPt = null; u.mute = false; u.calm(); u.mood('content'); u.moodNow = null; u.moodT = 0; u.sp.puff.set(0); u.sp.belly.set(0); u.ignoreFinger = false; u.tootT = 0; u.U.uTum.value.setRGB(0, 0, 0); u.ground = null; u.goal = null; u.then = null; u.hyAdd = u.hpAdd = 0; u.hidden = false; u.squashZ = 1; u.pitch = u.roll = 0; u.paddle = 1; u.lift = 0; u.vy = 0; u.tucking = false; u.eating = null; u.tummy = []; u.hurry = false; u.rumble = false; u.tootColor = null; u.chewT = 0; u.size = u.full; u.spin = 0; u.inTub = false; u.noPump = false; u.danceAmt = 0; u.pump = null; for (const k in u.sp) { u.sp[k].set(0); } u.sp.puff.k = 160; }

  // ---- showing her something she could do --------------------------------------------
  // A hint is a tap ({pos, show}), a press ({pos, press, done}) or a stroke ({path(t), along, done}).
  // The glove really does a little of it, so she can see what would happen.
  hideHint() { const h = this.hintState; if (h && !h.gone) { h.gone = true; this.endHint(h); h.t = Math.max(h.t, 2.9); } }
  endHint(h) { if (h.on) { h.on = false; h.done?.(); } }
  stepHint(dt) {
    const g = this.glove, h = this.hintState; if (!this.film) this.idle += dt; if (!g || this.film) return;
    if (!h) { g.visible = false; const wait = this.hintWait ?? 4, watching = this.idle < 14 && this.place?.star?.busy; if (this.idle > wait && !this.travelling && !watching) { const k = this.place?.hint?.(); if (k) this.hintState = { ...k, t: 0 }; else this.idle = wait - .7; } return; }
    h.t += dt; const T = h.t, u = clamp((T - .7) / 1.9), pos = h.path ? h.path(u) : typeof h.pos === 'function' ? h.pos() : h.pos; if (!pos || (h.alive && !h.alive())) { this.endHint(h); this.hintState = null; this.idle = 2.5; return; }
    const inn = smooth(0, .45, T), out = smooth(3.4, 2.95, T); let dip;
    if (h.press || h.path) { const down = T > .7 && T < 2.6 && !h.gone; dip = smooth(.5, .7, T) * smooth(2.75, 2.6, T); if (down && !h.on) { h.on = true; h.press?.(); if (!this.fast) this.sound.play('tap', { gain: .35 }); } if (down) h.along?.(u, pos, dt); if (!down) this.endHint(h); }
    else { dip = Math.sin(clamp((T - .5) / .75) * Math.PI) + Math.sin(clamp((T - 1.6) / .75) * Math.PI); if (!h.gone) for (const [q, w] of [[.875, 'a'], [1.975, 'b']]) if (T > q && !h[w]) { h[w] = true; this.fx.add(S.ring, pos.x, pos.y, pos.z + .8, { s: .2, grow: 1.4, life: .5, c: WHITE }); h.show?.(); this.sound.play('tap', { gain: .35 }); } }
    g.visible = true; A.copy(pos); B.copy(this.camera.position).sub(A).normalize(); A.addScaledVector(B, h.path ? .5 : 1.6); const s = 1.05 * Math.max(1, 62 / (this.ppu * .75)) * inn * out, off = (1 - dip * .9) * .40; g.position.set(A.x + off * .55 + (1 - inn) * 1.2, A.y - off * .75 - (1 - inn) * 1.5, A.z); g.rotation.set(-.25 - dip * .25, -.35, .42); g.scale.setScalar(Math.max(s, .001));
    if (T > 3.4) { this.hintState = null; this.idle = h.gone ? 0 : 1.2; }
  }

  // ---- one tick of the world, and one picture of it -----------------------------------
  step(dt) {
    this.dt = dt; this.time += dt; ENV.uTime.value = this.time % 1000; this.post.W.uTime.value = this.time % 1000; const c = this.cam; c.sx.step(dt); c.sy.step(dt); c.zoom.step(dt);
    const f = this.finger; c.px = damp(c.px, f && !this.fast ? clamp((f.x - c.at.x) * .12, -1, 1) : 0, 1.5, dt); c.py = damp(c.py, 0, 1, dt); this.fingerT -= dt; if (this.fingerT <= 0 && !this.pointers.size) this.finger = null;
    this.frame(false, dt); this.sky.step(dt);
    if (this.place) this.place.time += dt;
    { const m = this.places.meadow, d = m?.day; if (d && this.place !== m && this.place !== this.places.bed && this.place) { d.t += dt; if (d.t > m.dayLen() * 1.3 && !this.travelling && this.place.time > 45 && !this.film) { for (const u of this.actors) u.mood('yawn', 1.5); this.sound.play('yawn', { gain: .6 }); this.travel('bed', this.actors[0]?.belly()); } } }
    if (!this.travelling) for (const p of this.pointers.values()) { const e = this.effects; p.t += dt; p.thing?.hold?.(p, dt); if (p.bg) this.place?.holding?.(p, dt); if (p.rib) p.rib.push(this.fingerAt(p, A)); if (this.effects > e) this.onEffect?.(p.id); }
    for (const p of this.pointers.values()) if (this.onHold) this.onHold(p);
    this.scripts.step(dt); this.place?.step?.(dt);
    for (let i = 0; i < this.actors.length; i++) this.actors[i].step(dt);
    this.stepEmitters(dt); this.bubbles.step(dt); if (!this.fast) this.fx.step(dt);
    for (let i = this.ribbons.length - 1; i >= 0; i--) { const r = this.ribbons[i]; r.step(dt); if (r.done && !r.pts.length) { this.ribbons.splice(i, 1); r.mesh.visible = false; this.free.push(r); } }
    this.stepHint(dt); this.dim = damp(this.dim, this.dimTo, .8, dt); this.post.W.uDim.value = this.dim < .004 ? 0 : this.dim; this.sound.update(dt);
  }
  draw() { this.bubbles.draw(); this.fx.draw(); for (const r of this.ribbons) r.draw(this.camera); this.place?.draw?.(); this.post.render(this.scene, this.camera); }
  beginHair() { this.hair.begin(); } endHair() { this.hair.end(); }

  // the family, made once and carried from place to place
  herd() { if (!this.family) this.family = this.save.herd.map((h, i) => this.born(h, i)); return this.family; }
  born(h, i) { const u = new Unicorn(this, { look: h.look, dye: h.dye, size: i === 0 ? 1.45 : .78 + (i % 3) * .07, voice: i === 0 ? 1 : 1.45 + (i % 4) * .09 }); u.rec = h; for (const n of h.hats || []) u.wear(n); u.hats.forEach((k) => k.sp.set(0)); return u; }
  newBaby() { const used = this.save.herd.map((h) => h.look), look = [6, 4, 2, 3, 5, 1].find((l) => !used.includes(l)) ?? 1; const rec = { look, hats: [] }; this.save.herd.push(rec); this.herd(); const u = this.born(rec, this.family.length); this.family.push(u); this.store(); return u; }
  saveHats(u) { if (u.rec) { u.rec.hats = u.hats.map((h) => h.name); this.store(); } }
}
const TOOT = ['#ff86bb', '#ffa066', '#ffd84f', '#86df98', '#6fcbff', '#9d9aff', '#d297ff'].map((c) => new THREE.Color(c));
const Q = new THREE.Quaternion(), C3 = V3(), WHITE = new THREE.Color('#ffffff');
