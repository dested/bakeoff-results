// Wickhollow visual effects: particles, skill/monster effects, projectiles, telegraphs, auras, loot beams, ambient.
// Game space (x, y) -> three (x, z); height = three y. Angle a -> three dir (cos a, 0, sin a).
import * as THREE from 'three';
import { makeAtlas, SPR } from './fx/textures.js';
import { QuadPool } from './fx/quads.js';
import { ShapePool } from './fx/shapes.js';
import { SolidPool, makeRockGeo, makeSpikeGeo, makeThornGeo, makeArrowGeo } from './fx/solids.js';
import { RECIPES } from './fx/recipes.js';
import { Ambient } from './fx/ambient.js';
import { col, rr, rand, TAU, COL, RARITY_COL } from './fx/util.js';

export { SPR };
export const FX_NAMES = Object.keys(RECIPES);
export const PROJECTILE_KINDS = ['arrow', 'gloambolt', 'ember', 'firebolt', 'wisporb', 'hex', 'dust', 'poison'];
export const AURA_KINDS = ['leader', 'warcry', 'shield', 'burn', 'poison', 'stun', 'root', 'slow', 'heal', 'lantern'];
export const HIT_KINDS = ['phys', 'fire', 'frost', 'poison', 'gloom', 'light', 'crit', 'block', 'ash', 'straw', 'feather', 'slime', 'stone', 'metal', 'ember', 'ichor', 'dust'];

// per-effect brightness multipliers (big area novas are toned down; they still read via shape/edges)
const EFFECT_GAIN = {
  flare: 0.5, mend: 0.5, levelup: 0.55, pillar: 0.55, pillar_warn: 0.7, warcry: 0.5, leap_land: 0.55, whirl: 0.75, quake: 0.7, rain: 0.8,
  revive: 0.55, waypoint: 0.6, sentinel_summon: 0.7, blink_out: 0.7, blink_in: 0.7, bash: 0.75, strike: 0.85,
  m_explode: 0.6, m_smash: 0.6, m_sweep: 0.8, m_charge: 0.7, m_emerge: 0.7, m_heal: 0.8, m_hex: 0.8, m_shieldslam: 0.75, m_leap_land: 0.7,
  b_buffet: 0.5, b_dust: 0.5, b_dive: 0.5, b_eclipse: 0.6, b_scream: 0.45, b_phase: 0.45, b_death: 0.45,
  brazier_light: 0.7, potion_hp: 0.8, potion_mp: 0.8,
};

const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();

class LightPool {
  constructor(root, n) {
    this.lights = [];
    for (let i = 0; i < n; i++) {
      const L = new THREE.PointLight(0xffffff, 0, 10, 2);
      L.castShadow = false;
      root.add(L);
      this.lights.push(L);
    }
    this.flashes = [];
    this.req = []; this.nreq = 0;
    this.cand = [];
    this.scale = 0.12;
    this.ig = 1;
  }
  flash(x, y, h, c, i, d, dur) {
    if (!this.lights.length) return;
    if (this.flashes.length > 40) this.flashes.shift();
    this.flashes.push({ x, y, h, c: col(c), i: i * (this.fx ? this.fx._ig : 1), d, t: 0, dur });
  }
  hold(x, y, h, c, i, d) {
    if (!this.lights.length) return;
    let r = this.req[this.nreq];
    if (!r) { r = { x: 0, y: 0, h: 0, c: null, i: 0, d: 0 }; this.req.push(r); }
    this.nreq++;
    r.x = x; r.y = y; r.h = h; r.c = col(c); r.i = i * (this.fx ? this.fx._ig : 1); r.d = d;
  }
  update(dt) {
    const cand = this.cand; cand.length = 0;
    for (let k = this.flashes.length - 1; k >= 0; k--) {
      const f = this.flashes[k];
      f.t += dt;
      if (f.t >= f.dur) { this.flashes.splice(k, 1); continue; }
      const u = 1 - f.t / f.dur;
      f.cur = f.i * u * u;
      cand.push(f);
    }
    for (let k = 0; k < this.nreq; k++) { const r = this.req[k]; r.cur = r.i; cand.push(r); }
    cand.sort((a, b) => b.cur - a.cur);
    for (let k = 0; k < this.lights.length; k++) {
      const L = this.lights[k], c = cand[k];
      if (c) {
        L.position.set(c.x, c.h, c.y); L.color.copy(c.c); L.intensity = c.cur * this.scale; L.distance = c.d;
      } else L.intensity = 0;
    }
    this.nreq = 0;
  }
}

export class FX {
  constructor(scene, camera, opts = {}) {
    this.scene = scene;
    this.camera = camera;
    this.root = new THREE.Group();
    this.root.name = 'fx';
    scene.add(this.root);
    this.time = 0;
    this.shake = 0;
    this.quality = opts.quality ?? 1;
    this._sc = 1;   // size scale for synchronous bursts (p.scale)
    this._ig = 1;   // intensity gain captured by anims/timers (per-effect brightness)
    this.focus = null;
    // brightness governor: big additive areas share one gain that drops when many overlap
    this.gain = { value: 1 };
    this.maxLoad = opts.maxLoad ?? 160;
    this.minGain = opts.minGain ?? 0.3;
    this.load = 0;

    this.atlas = makeAtlas();
    this.alpha = new QuadPool(opts.alphaCap ?? 6000, this.atlas, false, 9);
    this.add = new QuadPool(opts.addCap ?? 16000, this.atlas, true, 10);
    this.root.add(this.alpha.mesh, this.add.mesh);
    this.add.mat.uniforms.uGain = this.gain;
    this.shapes = new ShapePool(this.root, this.gain);

    const rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0, flatShading: true, emissive: 0x120e0b });
    this.rocks = new SolidPool(makeRockGeo(), rockMat, 400, this.root);
    this.spikes = new SolidPool(makeSpikeGeo(), rockMat, 200, this.root);
    const thornMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, metalness: 0, flatShading: true, emissive: 0x0c0a10 });
    this.thorns = new SolidPool(makeThornGeo(), thornMat, 300, this.root);
    const arrowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0.1, emissive: 0x2a2418 });
    this.arrows = new SolidPool(makeArrowGeo(), arrowMat, 300, this.root);
    this.solids = [this.rocks, this.spikes, this.thorns, this.arrows];

    this.lights = new LightPool(this.root, opts.lights ?? 6);
    this.lights.fx = this;
    this.anims = [];
    this.timers = [];
    this.projs = new Map();
    this.auras = [];
    this.beams = [];
    this.ambientFx = new Ambient(this);
    this._warned = new Set();
  }

  // ---------------------------------------------------------------- frame
  update(dt, time) {
    dt = Math.min(Math.max(dt || 0, 0), 0.1);
    this.time = time ?? (this.time + dt);
    this.alpha.simulate(dt);
    this.add.simulate(dt);
    for (const s of this.solids) s.simulate(dt);

    // timers
    for (let i = this.timers.length - 1; i >= 0; i--) {
      const t = this.timers[i];
      t.t -= dt;
      if (t.t <= 0) { this.timers.splice(i, 1); this._ig = t.ig; this._sc = t.sc; try { t.fn(); } catch (e) { console.error('[fx] timer', e); } this._ig = 1; this._sc = 1; }
    }
    // timeline anims
    for (let i = this.anims.length - 1; i >= 0; i--) {
      const a = this.anims[i];
      a.t += dt;
      const k = Math.min(1, a.t / a.dur);
      let done = a.t >= a.dur || a.dead;
      this._ig = a.ig; this._sc = a.sc;
      if (!a.dead) {
        try { if (a.upd(k, a.t, dt) === false) done = true; } catch (e) { console.error('[fx] anim', e); done = true; }
      }
      if (done) {
        this.anims.splice(i, 1);
        if (a.items) for (const it of a.items) this.shapes.release(it);
        if (a.end) { try { a.end(); } catch (e) { console.error('[fx] anim end', e); } }
      }
    }
    this._ig = 1; this._sc = 1;
    this._updateProjectiles(dt);
    this._updateAuras(dt);
    this._updateBeams(dt);
    const f = this._focus();
    this.ambientFx.update(dt, f.x, f.y);
    this._govern(dt);
    this.lights.update(dt);
    this.shapes.setTime(this.time);

    this.alpha.commit();
    this.add.commit();
    for (const s of this.solids) s.commit();

    this.shake *= Math.exp(-6 * dt);
    if (this.shake < 0.002) this.shake = 0;
  }

  // brightness governor: estimate bright additive area on screen; dim big elements when it exceeds maxLoad
  _govern(dt) {
    let load = this.add.load * 0.35;
    for (const it of this.shapes.live) {
      const u = it.u;
      if (u.uAdd.value < 0.5 || u.uGov.value <= 0 || !it.mesh.visible) continue;
      const sc = it.mesh.scale, c = u.uColor.value;
      const area = it.type === 'decal' ? sc.x * sc.z * (u.uStyle.value === 2 ? 0.5 : 1) : it.type === 'column' ? sc.x * sc.y * 0.8 : sc.x * sc.x * 2.5;
      load += area * u.uAlpha.value * (c.r + c.g + c.b);
    }
    this.load = load;
    const target = Math.max(this.minGain, Math.min(1, Math.pow(this.maxLoad / Math.max(load, 1e-3), 0.75)));
    const g = this.gain.value;
    this.gain.value = target < g ? Math.max(target, g - dt * 6) : Math.min(target, g + dt * 1.5);
    this.lights.scale = 0.12 * this.gain.value;
  }

  setFocus(x, y) { this.focus = { x, y }; }
  _focus() {
    if (this.focus) return this.focus;
    const cam = this.camera;
    if (cam) {
      cam.getWorldPosition(_v); cam.getWorldDirection(_v2);
      if (_v2.y < -0.05) { const t = -_v.y / _v2.y; return { x: _v.x + _v2.x * t, y: _v.z + _v2.z * t }; }
      return { x: _v.x, y: _v.z };
    }
    return { x: 0, y: 0 };
  }

  addShake(v) { this.shake = Math.min(1.5, this.shake + v); }

  // ---------------------------------------------------------------- one-shots
  play(name, p = {}) {
    const fn = typeof name === 'string' && name[0] !== '_' ? RECIPES[name] : null;
    if (!fn) {
      if (!this._warned.has(name)) { this._warned.add(name); console.warn('[fx] unknown effect', name); }
      return;
    }
    p = p || {};
    if (p.x === undefined || p.y === undefined) {
      if (p.src) { p.src.getWorldPosition(_v); p = { ...p, x: p.x ?? _v.x, y: p.y ?? _v.z }; }
      else p = { ...p, x: p.x ?? 0, y: p.y ?? 0 };
    }
    this._sc = p.scale ?? 1;
    this._ig = (EFFECT_GAIN[name] ?? 1) * (p.intensity ?? 1);
    try { fn(this, p); } catch (e) { console.error('[fx] play', name, e); }
    this._sc = 1; this._ig = 1;
  }

  hitSpark(x, y, z = 1, kind = 'phys') {
    this._sc = 0.8; this._ig = 0.8;
    try { RECIPES._hit(this, { x, y, z: z ?? 1, kind }); } catch (e) { console.error('[fx] hitSpark', e); }
    this._sc = 1; this._ig = 1;
  }

  ambient(theme) { this.ambientFx.set(theme); }

  // ---------------------------------------------------------------- helpers used by recipes
  later(t, fn) { if (t <= 0) fn(); else this.timers.push({ t, fn, ig: this._ig, sc: this._sc }); }
  anim(dur, upd, end, items) { const a = { t: 0, dur: Math.max(0.001, dur), upd: upd || (() => {}), end, items, dead: false, ig: this._ig, sc: this._sc }; this.anims.push(a); return a; }

  // particle burst; positions in game coords {x, y, h}
  burst(additive, n, c) {
    const P = additive ? this.add : this.alpha;
    n = Math.round(n * this.quality);
    if (n <= 0) return;
    const x = c.x ?? 0, y = c.y ?? 0, h = c.h ?? 0;
    const R = c.r ?? 0, R0 = c.r0 ?? 0;
    const cc = c.col ?? '#ffffff';
    const ca = col(Array.isArray(cc) ? cc[0] : cc), cb = Array.isArray(cc) ? col(cc[1]) : ca;
    const c2 = c.col2;
    const c2a = c2 ? col(Array.isArray(c2) ? c2[0] : c2) : null, c2b = c2 ? (Array.isArray(c2) ? col(c2[1]) : c2a) : null;
    const I = (c.int ?? 1) * this._ig, I2 = (c.int2 ?? c.int ?? 1) * this._ig;
    const sc = this._sc;
    const shape = c.shape;
    for (let k = 0; k < n; k++) {
      const i = P.alloc(); if (i < 0) return;
      let ox = 0, oy = 0, oh = 0;
      if (shape === 'disc') {
        const an = Math.random() * TAU, rad = R > 0 ? Math.sqrt(rand(R0 * R0 / (R * R), 1)) * R : 0;
        ox = Math.cos(an) * rad; oy = Math.sin(an) * rad;
      } else if (shape === 'ring') {
        const an = c.ringA !== undefined ? c.ringA + (k / n) * TAU : Math.random() * TAU;
        const rad = R + (Math.random() - 0.5) * (c.rj ?? 0);
        ox = Math.cos(an) * rad; oy = Math.sin(an) * rad;
      } else if (shape === 'arc') {
        const an = (c.a ?? 0) + (Math.random() - 0.5) * (c.arc ?? 1);
        const rad = rand(R0, R);
        ox = Math.cos(an) * rad; oy = Math.sin(an) * rad;
      } else if (shape === 'sphere') {
        const u = Math.random() * 2 - 1, an = Math.random() * TAU, s = Math.sqrt(1 - u * u), rad = R * (c.shell ? 1 : Math.cbrt(Math.random()));
        ox = Math.cos(an) * s * rad; oy = Math.sin(an) * s * rad; oh = u * rad;
      } else if (shape === 'line') {
        const t = Math.random();
        ox = ((c.tx ?? x) - x) * t; oy = ((c.ty ?? y) - y) * t; oh = ((c.th ?? h) - h) * t;
      }
      if (c.j) { ox += (Math.random() - 0.5) * c.j; oy += (Math.random() - 0.5) * c.j; }
      if (c.hr) oh += rr(c.hr);
      let dx, dy;
      if (c.out && (ox !== 0 || oy !== 0)) { const L = Math.hypot(ox, oy); dx = ox / L; dy = oy / L; }
      else if (c.dir !== undefined) { const an = c.dir + (Math.random() * 2 - 1) * (c.cone ?? 0); dx = Math.cos(an); dy = Math.sin(an); }
      else { const an = Math.random() * TAU; dx = Math.cos(an); dy = Math.sin(an); }
      const sp = rr(c.spd);
      let vx = dx * sp, vz = dy * sp, vy = rr(c.up);
      if (c.sph) {
        const u = Math.random() * 2 - 1, an = Math.random() * TAU, s = Math.sqrt(1 - u * u), m = rr(c.sph);
        vx += Math.cos(an) * s * m; vz += Math.sin(an) * s * m; vy += u * m;
      }
      if (c.tan) { const L = Math.hypot(ox, oy) || 1; const ts = rr(c.tan); vx += -oy / L * ts; vz += ox / L * ts; }
      if (c.vin) { // inward speed toward centre (implosions)
        const L = Math.hypot(ox, oy, oh) || 1; const m = rr(c.vin); vx -= ox / L * m; vz -= oy / L * m; vy -= oh / L * m;
      }
      P.px[i] = x + ox; P.py[i] = h + oh; P.pz[i] = y + oy;
      P.vx[i] = vx; P.vy[i] = vy; P.vz[i] = vz;
      P.life[i] = Math.max(0.02, rr(c.life ?? 0.6));
      const s0 = rr(c.size ?? 0.3) * sc;
      P.s0[i] = s0; P.s1[i] = s0 * (c.grow ?? 1);
      const f = Math.random();
      P.r0[i] = (ca.r + (cb.r - ca.r) * f) * I; P.g0[i] = (ca.g + (cb.g - ca.g) * f) * I; P.b0[i] = (ca.b + (cb.b - ca.b) * f) * I;
      if (c2a) { P.r1[i] = (c2a.r + (c2b.r - c2a.r) * f) * I2; P.g1[i] = (c2a.g + (c2b.g - c2a.g) * f) * I2; P.b1[i] = (c2a.b + (c2b.b - c2a.b) * f) * I2; }
      else { P.r1[i] = P.r0[i] / I * I2; P.g1[i] = P.g0[i] / I * I2; P.b1[i] = P.b0[i] / I * I2; }
      P.al[i] = rr(c.alpha ?? 1);
      P.dr[i] = c.drag ?? 0; P.gr[i] = c.grav ?? 0;
      P.sp[i] = c.spr ?? SPR.glow;
      P.ro[i] = c.rot === undefined ? Math.random() * TAU : rr(c.rot);
      P.rs[i] = c.spin ? rr(c.spin) * (Math.random() < 0.5 ? -1 : 1) : 0;
      P.st[i] = c.stretch ?? 0; P.stc[i] = c.stmin ?? 0;
      P.fi[i] = c.fin ?? 0.08; P.fo[i] = c.fout ?? 0.35;
      P.ob[i] = c.orbit ? rr(c.orbit) : 0;
      P.pl[i] = c.pull ?? 0;
      P.ax[i] = c.cx ?? x; P.ay[i] = c.ch ?? h; P.az[i] = c.cy ?? y;
      P.fl[i] = c.floor ? (c.floor === true ? 0.04 : c.floor) : 0;
      P.fk[i] = c.flick ?? 0; P.wb[i] = c.wob ?? 0; P.fp[i] = c.flap ?? 0;
    }
  }

  // immediate quad, game coords
  q(additive, x, y, h, size, c, int, a, spr = SPR.glow, rot = 0, asp = 1) {
    const C = col(c); int *= this._ig;
    (additive ? this.add : this.alpha).quad(x, h, y, size * this._sc, C.r * int, C.g * int, C.b * int, a, spr, rot, asp);
  }
  sg(additive, x0, y0, h0, x1, y1, h1, w, c, int, a, spr = SPR.glow) {
    const C = col(c); int *= this._ig;
    (additive ? this.add : this.alpha).seg(x0, h0, y0, x1, h1, y1, w * this._sc, C.r * int, C.g * int, C.b * int, a, spr);
  }
  // jagged lightning between two points (immediate)
  bolt(x0, y0, h0, x1, y1, h1, c, int, w = 0.06, segs = 6, jag = 0.35) {
    let px = x0, py = y0, ph = h0;
    for (let s = 1; s <= segs; s++) {
      const t = s / segs;
      let nx = x0 + (x1 - x0) * t, ny = y0 + (y1 - y0) * t, nh = h0 + (h1 - h0) * t;
      if (s < segs) { nx += (Math.random() - 0.5) * jag; ny += (Math.random() - 0.5) * jag; nh += (Math.random() - 0.5) * jag; }
      this.sg(true, px, py, ph, nx, ny, nh, w * 3.5, c, int * 0.35, 1);
      this.sg(true, px, py, ph, nx, ny, nh, w, '#ffffff', int, 1);
      px = nx; py = ny; ph = nh;
    }
  }

  // pooled ground decal; o: {x, y, h, r | (len, w, a for rect), style, color, int, color2, int2, alpha, inner, arc, ang, add, wrap}
  decal(o) {
    const it = this.shapes.acquire('decal');
    const m = it.mesh, u = it.u;
    const h = o.h ?? 0.035;
    if (o.rect) {
      const a = o.a ?? 0, len = Math.max(0.01, o.len ?? 1), w = Math.max(0.01, o.w ?? 1);
      u.uShape.value = 1; u.uLen.value = len; u.uW.value = w;
      m.scale.set(len / 2, 1, w / 2);
      m.position.set(o.x + Math.cos(a) * len / 2, h, o.y + Math.sin(a) * len / 2);
      m.rotation.y = -a;
    } else {
      const r = Math.max(0.01, o.r ?? 1);
      m.scale.set(r, 1, r); u.uR.value = r;
      m.position.set(o.x, h, o.y);
      u.uAng.value = o.ang ?? 0;
    }
    u.uStyle.value = o.style ?? 0;
    u.uColor.value.copy(col(o.color ?? '#ffffff')).multiplyScalar((o.int ?? 1) * this._ig);
    u.uColor2.value.copy(col(o.color2 ?? o.color ?? '#ffffff')).multiplyScalar((o.int2 ?? o.int ?? 1) * this._ig);
    u.uAlpha.value = o.alpha ?? 1;
    u.uInner.value = o.inner ?? 0;
    u.uArc.value = o.arc ?? Math.PI;
    u.uAdd.value = o.add ?? 1;
    u.uWrap.value = o.wrap ? 1 : 0;
    u.uFill.value = o.fill ?? 0;
    return it;
  }
  column(o) {
    const it = this.shapes.acquire('column');
    const m = it.mesh, u = it.u;
    m.position.set(o.x, o.h ?? 0, o.y);
    m.scale.set(o.r ?? 1, o.height ?? 5, o.r ?? 1);
    u.uStyle.value = o.style ?? 0;
    u.uColor.value.copy(col(o.color ?? '#ffffff')).multiplyScalar((o.int ?? 1) * 0.55 * this._ig);
    u.uColor2.value.copy(col(o.color2 ?? o.color ?? '#ffffff')).multiplyScalar((o.int2 ?? o.int ?? 1) * 0.55 * this._ig);
    u.uAlpha.value = o.alpha ?? 1; u.uAdd.value = o.add ?? 1; u.uTop.value = 1;
    return it;
  }
  sphere(o) {
    const it = this.shapes.acquire('sphere');
    const m = it.mesh, u = it.u;
    m.position.set(o.x, o.h ?? 1, o.y);
    m.scale.setScalar(o.r ?? 1);
    u.uStyle.value = o.style ?? 0;
    const g = (o.style ?? 0) === 1 ? 0.55 : 1;
    u.uColor.value.copy(col(o.color ?? '#ffffff')).multiplyScalar((o.int ?? 1) * g * this._ig);
    u.uColor2.value.copy(col(o.color2 ?? o.color ?? '#ffffff')).multiplyScalar((o.int2 ?? o.int ?? 1) * g * this._ig);
    it.mesh.material.depthTest = o.depthTest ?? ((o.style ?? 0) !== 1);
    u.uAlpha.value = o.alpha ?? 1; u.uAdd.value = o.add ?? 1; u.uPow.value = o.pow ?? 2.5; u.uFill.value = o.fill ?? 0;
    return it;
  }

  // expanding ground shockwave ring
  shock(x, y, R, dur, c, int = 2, opt = {}) {
    int *= 0.55 * Math.min(1, Math.sqrt(5 / Math.max(R, 0.1)));
    const it = this.decal({ x, y, r: R, h: opt.h ?? 0.05, style: 2, color: c, int, color2: opt.color2 ?? c, int2: (opt.int2 ?? int * 0.4) * 0.55, inner: opt.thick ?? 0.18, add: opt.add ?? 1 });
    const delay = opt.delay ?? 0;
    it.mesh.visible = delay <= 0;
    this.anim(dur + delay, (k, t) => {
      const tt = t - delay;
      if (tt < 0) { it.mesh.visible = false; return; }
      it.mesh.visible = true;
      const u = Math.min(1, tt / dur);
      it.u.uFill.value = 0.04 + 0.96 * (1 - Math.pow(1 - u, opt.ease ?? 2.2));
      it.u.uAlpha.value = (opt.alpha ?? 1) * (u < 0.45 ? 1 : 1 - (u - 0.45) / 0.55);
    }, null, [it]);
    return it;
  }
  // ground glow that fades
  glow(x, y, r, c, int, dur, alpha = 1, h = 0.04) {
    const it = this.decal({ x, y, r, h, style: 1, color: c, int: int * 0.45, alpha });
    this.anim(dur, (k) => { it.u.uAlpha.value = alpha * (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85); }, null, [it]);
    return it;
  }
  scorch(x, y, r, dur, glowCol = COL.ember, dark = '#000000', alpha = 0.85, heat = 1) {
    const it = this.decal({ x, y, r, h: 0.025, style: 8, color: glowCol, int: 1, color2: dark, int2: 0.0, add: 0, alpha });
    it.u.uColor2.value.setRGB(0, 0, 0);
    this.anim(dur, (k) => {
      it.u.uFill.value = heat * Math.max(0, 1 - k * 1.6);
      it.u.uAlpha.value = alpha * (k < 0.05 ? k / 0.05 : k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1);
    }, null, [it]);
    return it;
  }
  // short billboard flash (simulated particle, no velocity)
  flash(x, y, h, size, c, int = 3, life = 0.12, spr = SPR.core, grow = 1.3) {
    this.burst(true, 1, { x, y, h, size: size * 0.85, grow, col: c, int: int * 0.55 * Math.min(1, 2.5 / size), life, spr, fin: 0.01, fout: 0.15, rot: 0 });
  }
  sparks(x, y, h, n, c, o = {}) {
    this.burst(true, n, {
      x, y, h, col: c, int: o.int ?? 3, spd: o.spd ?? [4, 10], up: o.up ?? [-1, 4], sph: o.sph, dir: o.dir, cone: o.cone,
      life: o.life ?? [0.18, 0.4], size: o.size ?? 0.07, stretch: o.stretch ?? 0.045, grav: o.grav ?? 9, drag: o.drag ?? 2,
      spr: SPR.glow, col2: o.col2, int2: o.int2, fout: 0.3, shape: o.shape, r: o.r, j: o.j, out: o.out, floor: o.floor,
    });
  }
  smoke(x, y, h, n, c, o = {}) {
    this.burst(false, n, {
      x, y, h, col: c, int: o.int ?? 1, spd: o.spd ?? [0.5, 2], up: o.up ?? [0.2, 1], life: o.life ?? [0.8, 1.4],
      size: o.size ?? [0.6, 1.0], grow: o.grow ?? 2.4, alpha: o.alpha ?? 0.5, drag: o.drag ?? 2.5, spr: SPR.smoke, spin: o.spin ?? [0.2, 1],
      shape: o.shape, r: o.r, r0: o.r0, out: o.out, dir: o.dir, cone: o.cone, hr: o.hr, j: o.j, fin: o.fin ?? 0.12, fout: o.fout ?? 0.3,
      tx: o.tx, ty: o.ty, grav: o.grav, wob: o.wob, col2: o.col2, a: o.a, arc: o.arc,
    });
  }
  debris(x, y, n, o = {}) {
    n = Math.round(n * this.quality);
    for (let k = 0; k < n; k++) {
      const an = o.dir !== undefined ? o.dir + (Math.random() * 2 - 1) * (o.cone ?? 0.5) : Math.random() * TAU;
      const sp = rr(o.spd ?? [2, 6]);
      const rad = Math.random() * (o.r ?? 0.4);
      const ra = Math.random() * TAU;
      this.rocks.spawn(0, x + Math.cos(ra) * rad, (o.h ?? 0.2), y + Math.sin(ra) * rad,
        Math.cos(an) * sp, rr(o.up ?? [4, 9]), Math.sin(an) * sp, rr(o.size ?? [0.12, 0.3]) * this._sc, rr(o.life ?? [1.2, 2.0]),
        Array.isArray(o.col) ? o.col[Math.floor(Math.random() * o.col.length)] : (o.col ?? '#4d4640'));
    }
  }
  spike(pool, x, y, scale, height, life, color, tilt = 0.25, tiltDir, rise = 0.09) {
    const i = pool.spawn(1, x, 0, y, 0, 0, 0, scale, life, color);
    if (i < 0) return;
    const td = tiltDir ?? Math.random() * TAU;
    const tm = tilt * (0.5 + Math.random() * 0.5);
    // tilt about axes so the tip leans toward td
    pool.vx[i] = Math.sin(td) * tm;   // euler x (tilt toward +z)
    pool.vz[i] = -Math.cos(td) * tm;  // euler z (tilt toward +x)
    pool.ry[i] = Math.random() * TAU;
    pool.sy[i] = height;
    pool.k3[i] = rise;
  }

  // ---------------------------------------------------------------- projectiles
  addProjectile(id, kind, x, y, a, speed, maxDist, opts = {}) {
    if (this.projs.has(id)) this._endProj(this.projs.get(id), false);
    opts = opts || {};
    const pr = {
      id, kind, x, y, x0: x, y0: y, a: a || 0, speed: speed || 0, maxDist: maxDist ?? 20, dist: 0,
      z: opts.z ?? (kind === 'poison' ? 1.3 : 1.1), h: 0, t: 0, acc: 0, acc2: 0, glow: null,
      homing: opts.homingTarget, color: opts.color, scale: opts.scale ?? 1, seed: Math.random() * 100,
    };
    pr.h = pr.z;
    const G = RECIPES._projGlow[kind];
    if (G) pr.glow = this.decal({ x, y, r: G.r, style: 1, color: pr.color ?? G.c, int: G.i, alpha: 0.9, h: 0.04 });
    this.projs.set(id, pr);
    try { RECIPES._projStart(this, pr); } catch (e) { console.error('[fx] proj start', e); }
  }

  removeProjectile(id, impact = true) {
    const pr = this.projs.get(id);
    if (!pr) return;
    this._endProj(pr, impact);
  }

  _endProj(pr, impact) {
    this.projs.delete(pr.id);
    if (pr.glow) { this.shapes.release(pr.glow); pr.glow = null; }
    const sc = this._sc, ig = this._ig;
    this._sc = 0.85; this._ig = 0.85;
    try { RECIPES._projEnd(this, pr, impact); } catch (e) { console.error('[fx] proj end', e); }
    this._sc = sc; this._ig = ig;
  }

  _updateProjectiles(dt) {
    for (const pr of this.projs.values()) {
      pr.t += dt;
      if (pr.homing) {
        let tg = null;
        try { tg = pr.homing(); } catch (e) { tg = null; }
        if (tg && Number.isFinite(tg.x)) {
          const want = Math.atan2(tg.y - pr.y, tg.x - pr.x);
          let d = want - pr.a; d = Math.atan2(Math.sin(d), Math.cos(d));
          const turn = 2.6 * dt;
          pr.a += Math.max(-turn, Math.min(turn, d));
        }
      }
      let step = pr.speed * dt;
      let ended = false;
      if (pr.dist + step >= pr.maxDist) { step = Math.max(0, pr.maxDist - pr.dist); ended = true; }
      pr.px = pr.x; pr.py = pr.y; pr.ph = pr.h;
      pr.x += Math.cos(pr.a) * step; pr.y += Math.sin(pr.a) * step; pr.dist += step;
      if (pr.kind === 'poison') {
        const u = pr.maxDist > 0 ? pr.dist / pr.maxDist : 1;
        const H = Math.min(3.5, Math.max(1.2, pr.maxDist * 0.28));
        pr.h = pr.z * (1 - u) + 4 * H * u * (1 - u) + 0.15 * u;
      }
      if (pr.glow) {
        pr.glow.mesh.position.set(pr.x, 0.04, pr.y);
        const s = Math.max(0.3, 1.2 - pr.h * 0.15);
        pr.glow.u.uAlpha.value = 0.9 * s * Math.min(1, pr.t / 0.08);
      }
      this._sc = 0.85; this._ig = 0.85;
      try { RECIPES._projDraw(this, pr, dt); } catch (e) { console.error('[fx] proj draw', e); }
      if (ended) this._endProj(pr, pr.kind === 'poison' ? true : 'fizzle');
      this._sc = 1; this._ig = 1;
    }
  }

  // ---------------------------------------------------------------- telegraphs
  telegraph(t = {}) {
    const color = t.color ?? COL.danger;
    const dur = Math.max(0.05, t.dur ?? 1);
    let it;
    const shape = t.shape ?? 'circle';
    if (shape === 'line') {
      it = this.decal({ x: t.x ?? 0, y: t.y ?? 0, rect: true, a: t.a ?? 0, len: t.len ?? 6, w: t.w ?? 1.5, style: 0, color, int: 1.0, color2: '#ffd2a0', int2: 1.0, add: 0.25, h: 0.04 });
    } else {
      const r = Math.max(0.1, t.r ?? 2);
      let inner = 0, arc = Math.PI;
      if (shape === 'ring') inner = Math.max(0, Math.min(0.95, (t.inner ?? (r - (t.w ?? Math.max(1, r * 0.35)))) / r));
      if (shape === 'cone') arc = Math.min(Math.PI, Math.max(0.05, (t.arc ?? Math.PI / 2) / 2));
      it = this.decal({ x: t.x ?? 0, y: t.y ?? 0, r, style: 0, color, int: 1.0, color2: '#ffd2a0', int2: 1.0, inner, arc, ang: t.a ?? 0, add: 0.25, h: 0.04 });
    }
    it.u.uFill.value = 0;
    it.u.uAlpha.value = 0;
    it.u.uGov.value = 0;
    let removing = -1;
    const a = this.anim(dur + 0.35, (k, tt) => {
      const u = it.u;
      if (removing >= 0) {
        const f = 1 - (tt - removing) / 0.15;
        if (f <= 0) return false;
        u.uAlpha.value = Math.min(u.uAlpha.value, f);
        return;
      }
      if (tt < dur) {
        u.uFill.value = tt / dur;
        u.uAlpha.value = Math.min(1, tt / 0.1);
      } else {
        const e = (tt - dur) / 0.35;
        u.uFill.value = 1;
        u.uAlpha.value = e < 0.15 ? 1.3 : 1.3 * (1 - (e - 0.15) / 0.85);
      }
    }, null, [it]);
    return {
      remove: () => { if (removing < 0 && !a.dead) removing = a.t; },
      get done() { return a.dead || a.t >= a.dur; },
    };
  }

  // ---------------------------------------------------------------- auras
  attachAura(obj, kind, opts = {}) {
    const A = { obj, kind, opts: opts || {}, t: 0, acc: 0, acc2: 0, items: [], fade: 0, removing: false, detached: 0, x: 0, y: 0, h: 0, dead: false, seed: Math.random() * 100 };
    try { RECIPES._auraStart(this, A); } catch (e) { console.error('[fx] aura start', e); }
    this.auras.push(A);
    return { remove: () => { A.removing = true; }, get alive() { return !A.dead; } };
  }

  _updateAuras(dt) {
    for (let i = this.auras.length - 1; i >= 0; i--) {
      const A = this.auras[i];
      A.t += dt;
      const o = A.obj;
      let vis = !!o;
      if (o) {
        if (!o.parent) { A.detached += dt; vis = false; } else A.detached = 0;
        if (vis) { let p = o; while (p) { if (!p.visible) { vis = false; break; } p = p.parent; } }
        if (A.detached > 5) A.removing = true;
        if (o.parent) { o.getWorldPosition(_v); A.x = _v.x; A.y = _v.z; A.h = _v.y; }
      }
      A.fade = A.removing ? Math.max(0, A.fade - dt * 4) : Math.min(1, A.fade + dt * 5);
      if (A.removing && A.fade <= 0) {
        for (const it of A.items) this.shapes.release(it);
        A.items.length = 0; A.dead = true;
        this.auras.splice(i, 1);
        continue;
      }
      A.vis = vis;
      for (const it of A.items) it.mesh.visible = vis;
      try { RECIPES._auraUpdate(this, A, dt, vis); } catch (e) { console.error('[fx] aura', e); }
    }
  }

  // ---------------------------------------------------------------- loot beams
  lootBeam(x, y, rarity = 2) {
    if (!(rarity >= 2)) return { remove() {} };
    const B = { x, y, rarity: Math.min(4, Math.floor(rarity)), t: 0, fade: 0, removing: false, items: [], acc: 0, dead: false };
    try { RECIPES._beamStart(this, B); } catch (e) { console.error('[fx] beam', e); }
    this.beams.push(B);
    return { remove: () => { B.removing = true; } };
  }

  _updateBeams(dt) {
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const B = this.beams[i];
      B.t += dt;
      B.fade = B.removing ? Math.max(0, B.fade - dt * 3.5) : Math.min(1, B.fade + dt * 3);
      if (B.removing && B.fade <= 0) {
        for (const it of B.items) this.shapes.release(it);
        B.items.length = 0; B.dead = true;
        this.beams.splice(i, 1); continue;
      }
      try { RECIPES._beamUpdate(this, B, dt); } catch (e) { console.error('[fx] beam', e); }
    }
  }

  // ---------------------------------------------------------------- misc
  stats() {
    return { add: this.add.n, alpha: this.alpha.n, anims: this.anims.length, projs: this.projs.size, auras: this.auras.length, beams: this.beams.length, shapes: this.shapes.live.size, rocks: this.rocks.n, spikes: this.spikes.n, thorns: this.thorns.n, arrows: this.arrows.n };
  }

  clear() {
    for (const a of this.anims) { if (a.items) for (const it of a.items) this.shapes.release(it); }
    this.anims.length = 0; this.timers.length = 0;
    for (const pr of [...this.projs.values()]) this._endProj(pr, false);
    for (const A of this.auras) { for (const it of A.items) this.shapes.release(it); A.dead = true; }
    this.auras.length = 0;
    for (const B of this.beams) { for (const it of B.items) this.shapes.release(it); B.dead = true; }
    this.beams.length = 0;
    this.add.clear(); this.alpha.clear();
    for (const s of this.solids) s.n = 0;
    this.shake = 0;
  }

  dispose() {
    this.clear();
    this.scene.remove(this.root);
    this.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    this.atlas.dispose();
  }
}

export default FX;
