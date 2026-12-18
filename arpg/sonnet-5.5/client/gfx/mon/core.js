// Monster actor framework: materials, joints, generic animation state (idle/walk/windup/strike/cast/special/hit/stun/die/rise/burrowed).
// Each monster def supplies build(ctx) -> rig and tick(rig, a, ctx); this file does the rest.
import * as THREE from 'three';
import { GB, mulberry32, sat, smooth, approach, lerp } from './kit.js';

const BASE_LIT = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, metalness: 0.05 });
const BASE_GLOW = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

const GEO = new Map();       // module-level template geometry cache
let ringGeo = null;
const IDLE_ST = { speed: 0, anim: 'idle', animT: 0, animDur: 1, dead: false, time: 0, id: 0 };

function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

// set the position of a joint relative to its rest position
export function P(j, dx, dy, dz) {
  const u = j.userData;
  j.position.set(u.rx + dx, u.ry + dy, u.rz + dz);
  return j;
}

class Ctx {
  constructor(m) {
    this.m = m; this.def = m.def; this.fx = m.fx; this.lit = m.lit; this.glow = m.glow;
    this.variant = m.variant; this.seed = m.seed; this.rnd = m.rnd; this.elite = m.elite;
    this.attach = {};
  }
  // cached template geometry. fn(gb, variant) draws into gb (returns nothing) or returns a BufferGeometry
  G(key, fn) {
    const k = this.def.id + '|' + this.variant + '|' + key;
    let g = GEO.get(k);
    if (!g) {
      const gb = new GB(this.def.height * 1.0, hashStr(k));
      const r = fn(gb, this.variant);
      g = (r && r.isBufferGeometry) ? r : gb.build();
      GEO.set(k, g);
    }
    return g;
  }
  // joint at absolute model-space pivot
  joint(parent, abs) {
    const g = new THREE.Group();
    const pa = parent.userData.abs || [0, 0, 0];
    g.position.set(abs[0] - pa[0], abs[1] - pa[1], abs[2] - pa[2]);
    g.userData.abs = abs;
    g.userData.rx = g.position.x; g.userData.ry = g.position.y; g.userData.rz = g.position.z;
    parent.add(g);
    return g;
  }
  part(joint, geo) {
    const a = joint.userData.abs;
    const mesh = new THREE.Mesh(geo, this.lit);
    mesh.position.set(-a[0], -a[1], -a[2]);
    mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    mesh.castShadow = true;
    joint.add(mesh);
    this.m.meshCount++;
    return mesh;
  }
  gl(joint, geo, which = 0) {
    const a = joint.userData.abs;
    const mat = which === 1 ? this.glow2 : which === 2 ? this.glowA : this.m.glow;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(-a[0], -a[1], -a[2]);
    mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    joint.add(mesh);
    this.m.meshCount++;
    return mesh;
  }
  // second independently-driven glow material
  get glow2() { return this.m.getGlow2(); }
  // additive translucent glow (shells, auras, puffs); brightness driven by m.glowA.color
  get glowA() { return this.m.getGlowA(); }
  anchor(joint, abs, name) {
    const o = new THREE.Object3D();
    const a = joint.userData.abs;
    o.position.set(abs[0] - a[0], abs[1] - a[1], abs[2] - a[2]);
    joint.add(o);
    if (name) this.attach[name] = o;
    return o;
  }
}

export class Monster {
  constructor(def, kind, opts = {}) {
    this.def = def; this.kind = kind;
    this.radius = def.radius; this.height = def.height;
    this.seed = (opts.seed | 0) >>> 0;
    this.elite = !!opts.elite;
    this.rnd = mulberry32(this.seed * 977 + 31);
    this.variant = def.variants ? this.seed % def.variants : 0;
    this.meshCount = 0;
    const r = this.rnd;
    this.jitterScale = 1 + (r() - 0.5) * 0.12;
    this.userScale = 1;
    this.flashAmt = 0;

    this.lit = BASE_LIT.clone();
    this.lit.color.setRGB(1 + (r() - 0.5) * 0.2, 1 + (r() - 0.5) * 0.2, 1 + (r() - 0.5) * 0.2);
    if (def.ghost) { this.lit.transparent = true; this.lit.opacity = 1; this.lit.depthWrite = true; }
    this.glow = BASE_GLOW.clone();
    this.glow2 = null;
    this.glowA = null;

    this.root = new THREE.Group();
    this.root.name = 'monster:' + kind;
    this.root.userData.model = this;
    this.fx = new THREE.Group();
    this.fx.userData.abs = [0, 0, 0];
    this.root.add(this.fx);
    this.root.scale.setScalar(this.jitterScale);

    const ctx = this.ctx = new Ctx(this);
    this.rig = def.build(ctx) || {};
    // attach anchors
    const H = def.height, R = def.radius;
    const att = ctx.attach;
    const mk = (name, x, y, z) => { if (!att[name]) { const o = new THREE.Object3D(); o.position.set(x, y, z); this.fx.add(o); att[name] = o; } };
    mk('head', 0, H * 0.9, 0); mk('chest', 0, H * 0.65, 0); mk('hand_r', R * 0.8, H * 0.45, R * 0.3); mk('hand_l', -R * 0.8, H * 0.45, R * 0.3);
    mk('weapon_tip', 0, H * 0.5, R * 1.3); mk('feet', 0, 0, 0);
    att.root = this.root;
    this.attach = att;

    if (this.elite) {
      if (!ringGeo) ringGeo = makeRingGeo();
      this.ring = new THREE.Mesh(ringGeo, this.glow);
      const rs = Math.min(0.85, Math.max(0.32, R * 0.85));
      this.ring.scale.setScalar(rs / 0.5);
      this.ring.position.y = H + 0.28;
      this.root.add(this.ring);
    }
    this.eliteMul = this.elite ? 1.35 : 1;

    this.a = {
      t: this.seed * 1.7, id: 0, dt: 0, st: IDLE_ST, anim: 'idle', animT: 0, animDur: 1, p: 0, speed: 0, walk: 0, ph: 0, sw: 0, cw: 0,
      u: 0, uPre: 0, wd: 0, sk: 0, wind: 0, wi: 0, cast: 0, kick: 0, sp: 0, hit: 0, stun: 0, die: 0, dieE: 0, rise: 1, bur: 0, hide: 0,
      free: 1, idp: (this.seed % 97) * 0.37, dead: false, first: true,
    };
    this._prevAnim = 'idle'; this._lastT = 0;
    if (def.extend) def.extend(this, ctx, this.rig);
    this.update(0, IDLE_ST);
  }

  getGlow2() {
    if (!this.glow2) this.glow2 = BASE_GLOW.clone();
    return this.glow2;
  }
  getGlowA() {
    if (!this.glowA) {
      this.glowA = BASE_GLOW.clone();
      this.glowA.transparent = true; this.glowA.blending = THREE.AdditiveBlending; this.glowA.depthWrite = false;
    }
    return this.glowA;
  }

  setScale(s) { this.userScale = s; this.root.scale.setScalar(s * this.jitterScale); }

  flash(a) {
    this.flashAmt = a > 0 ? a : 0;
    if (a > 0) this.lit.emissive.setHex(0xff5533).multiplyScalar(a); else this.lit.emissive.setRGB(0, 0, 0);
    if (!(a > 0)) { this.glow.color.setScalar(1); }
  }

  update(dt, st) {
    st = st || IDLE_ST;
    if (!(dt > 0)) dt = 0; else if (dt > 0.1) dt = 0.1;
    const a = this.a, def = this.def;
    const anim = st.anim || 'idle';
    const animT = st.animT > 0 ? st.animT : 0;
    const dur = st.animDur > 0 ? st.animDur : 1;
    const changed = anim !== this._prevAnim || animT < this._lastT - 1e-4;
    this._prevAnim = anim; this._lastT = animT;
    a.dt = dt; a.t += dt; a.st = st; a.anim = anim; a.animT = animT; a.animDur = dur;
    a.p = sat(animT / dur);
    a.dead = !!st.dead;
    const speed = st.speed > 0 ? st.speed : 0;
    a.speed = speed;
    const moving = speed > 0.2 ? 1 : 0;
    a.walk = approach(a.walk, moving, 10, dt);
    if (speed > 0.01) a.ph = (a.ph + dt * speed * def.stride) % (Math.PI * 200);
    a.sw = Math.sin(a.ph); a.cw = Math.cos(a.ph);

    // windup / strike axis u : -1 = fully wound-back pose, 0 = rest, +1 = strike peak
    const isW = anim === 'windup';
    a.wind = approach(a.wind, isW ? 1 : 0, isW ? 14 : 9, dt);
    a.wi = isW ? sat(animT / dur) : approach(a.wi, 0, 6, dt);
    if (anim === 'strike') {
      if (changed) a.uPre = a.u;
      const p = a.p, K = 0.6;
      let cu;
      if (p < K) { const x = p / K; cu = -1 + 2 * x * x; } else { const y = (p - K) / (1 - K); cu = 1 - y * y * (3 - 2 * y); }
      a.u = lerp(a.uPre, cu, smooth(p / 0.15));
    } else {
      a.u = approach(a.u, isW ? -(0.7 + 0.3 * a.wi) : 0, isW ? 12 : 10, dt);
    }
    a.sk = a.u > 0 ? a.u : 0;
    a.wd = a.u < 0 ? -a.u : 0;

    const isC = anim === 'cast', isS = anim === 'special';
    if (isC || isS) {
      const e = Math.min(smooth(animT / (isS ? 0.25 : 0.3)), smooth((dur - animT) / 0.3));
      if (isC) { a.cast = e; a.sp = approach(a.sp, 0, 10, dt); } else { a.sp = e; a.cast = approach(a.cast, 0, 10, dt); }
      const k = 1 - Math.abs(a.p - 0.6) / 0.2; a.kick = k > 0 ? k : 0;
    } else {
      a.cast = approach(a.cast, 0, 10, dt); a.sp = approach(a.sp, 0, 10, dt); a.kick = approach(a.kick, 0, 10, dt);
    }
    if (anim === 'hit') {
      const hd = Math.min(Math.max(dur, 0.15), 0.4);
      const x = sat(animT / hd);
      a.hit = smooth(animT / 0.04) * (1 - x) * (1 - x);
    } else a.hit = approach(a.hit, 0, 16, dt);
    a.stun = approach(a.stun, anim === 'stun' ? 1 : 0, 8, dt);

    if (anim === 'die') a.die = sat(animT / (def.dieDur || 0.9));
    else if (a.dead) a.die = 1;
    else a.die = approach(a.die, 0, 10, dt);
    a.dieE = a.die * a.die * (3 - 2 * a.die);

    if (anim === 'rise') { a.rise = sat(animT / (def.riseDur || 1.0)); a.bur = 0; }
    else {
      a.rise = 1;
      if (a.first && anim === 'burrowed') a.bur = 1; else a.bur = approach(a.bur, anim === 'burrowed' ? 1 : 0, 9, dt);
    }
    a.first = false;
    a.hide = Math.max(a.bur, anim === 'rise' ? 1 - smooth(a.rise) : 0);
    a.free = 1 - Math.max(a.wind, a.cast, a.sp, a.sk, a.stun * 0.5);

    // generic fx layer
    const fx = this.fx;
    fx.position.set(0, 0, 0); fx.rotation.set(0, 0, 0); fx.scale.set(1, 1, 1);
    const fl = def.flinch === undefined ? 1 : def.flinch;
    if (a.hit > 0.001) { fx.rotation.x -= 0.2 * a.hit * fl; fx.position.z -= 0.1 * a.hit * fl; }
    const d = a.dieE;
    let gone = false;
    if (d > 0.0001) {
      switch (def.die) {
        case 'sink': fx.scale.set(1 + 0.25 * d, 1 - 0.8 * d, 1 + 0.25 * d); break;
        case 'drop': fx.position.y -= (def.hover || 0) * d * d; fx.rotation.z = 1.35 * d * (this.seed & 1 ? 1 : -1); fx.position.y += this.radius * 0.5 * d; break;
        case 'shrink': { const s = Math.max(0.0005, 1 - d * d); fx.scale.set(s, s, s); fx.position.y += d * 0.3; gone = d > 0.995; break; }
        case 'none': break;
        default: // 'fall'
          fx.rotation.z = 1.5 * d * (this.seed & 2 ? 1 : -1);
          fx.position.y += this.radius * (def.fallLift === undefined ? 0.6 : def.fallLift) * d;
          fx.rotation.x += 0.1 * d;
      }
    }
    fx.position.y -= a.hide * (def.sinkDepth === undefined ? def.height + 0.4 : def.sinkDepth);
    fx.visible = a.hide < 0.995 && !gone;

    // glow material defaults (ticks may override), then tick
    this.glow.color.setScalar(1);
    if (this.glow2) this.glow2.color.setScalar(1);
    if (this.glowA) this.glowA.color.setScalar(0);
    if (fx.visible) def.tick(this.rig, a, this.ctx);
    if (this.flashAmt > 0) {
      const fa = this.flashAmt * 0.7;
      this.glow.color.addScalar(fa); if (this.glow2) this.glow2.color.addScalar(fa); if (this.glowA) this.glowA.color.addScalar(fa * 0.5);
    }
    if (this.elite) {
      this.glow.color.multiplyScalar(this.eliteMul);
      if (this.glow2) this.glow2.color.multiplyScalar(this.eliteMul);
      const ring = this.ring;
      ring.visible = a.die < 0.2 && a.hide < 0.5;
      ring.rotation.y += dt * 1.6;
      ring.position.y = this.height + 0.28 + Math.sin(a.t * 2.3) * 0.04;
    }
  }

  dispose() {
    if (this.root.parent) this.root.parent.remove(this.root);
    this.lit.dispose(); this.glow.dispose(); if (this.glow2) this.glow2.dispose(); if (this.glowA) this.glowA.dispose();
  }
}

function makeRingGeo() {
  const gb = new GB(1, 7);
  gb.grad = 0; gb.jit = 0;
  gb.tor(0.5, 0.025, 0, 0, 0, 0xffb040, { r: [Math.PI / 2, 0, 0], seg: [4, 18] });
  for (let i = 0; i < 6; i++) {
    const an = (i / 6) * Math.PI * 2;
    gb.cone(0.07, 0.3, 4, Math.cos(an) * 0.5, 0.15, Math.sin(an) * 0.5, 0xffd070);
  }
  return gb.build();
}
