// Shared helpers for procedural models: math, caches, mesh helpers, and the Rig base class.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const PI = Math.PI;
export const TAU = Math.PI * 2;
export const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };
export const seg = (p, a, b) => clamp01((p - a) / (b - a));
export const sseg = (p, a, b) => smooth((p - a) / (b - a));
export const easeOut = (t) => { t = clamp01(t); return 1 - (1 - t) * (1 - t); };
export const easeOut3 = (t) => { t = clamp01(t); const u = 1 - t; return 1 - u * u * u; };
export const easeIn = (t) => { t = clamp01(t); return t * t; };
export const bump = (p, a, b) => { const t = (p - a) / (b - a); return t <= 0 || t >= 1 ? 0 : Math.sin(t * PI); };
const sin = Math.sin;

export function rng(seed) {
  let s = (seed | 0) ^ 0x5bd1e995;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const RARITY = [0xc8c8c8, 0x6c8cff, 0xffd54a, 0xc070ff, 0xff8a2a];

// ---------------------------------------------------------------- materials
const matCache = new Map();
/**
 * Cached material. o: { em, ei, metal, rough, flat, basic, add, opacity, side, fog }
 */
export function mat(color, o) {
  o = o || {};
  const key = color + '|' + JSON.stringify(o);
  let m = matCache.get(key);
  if (m) return m;
  if (o.basic || o.add) {
    m = new THREE.MeshBasicMaterial({
      color,
      transparent: !!(o.add || o.opacity != null),
      opacity: o.opacity ?? 1,
      blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: !(o.add || o.opacity != null),
      side: o.side ?? THREE.FrontSide,
      fog: o.fog ?? true,
    });
    m.userData.noFlash = true;
  } else {
    m = new THREE.MeshStandardMaterial({
      color,
      roughness: o.rough ?? 0.8,
      metalness: o.metal ?? 0,
      flatShading: o.flat ?? true,
      emissive: o.em ?? 0x000000,
      emissiveIntensity: o.ei ?? 1,
      side: o.side ?? THREE.FrontSide,
      transparent: o.opacity != null,
      opacity: o.opacity ?? 1,
    });
  }
  m.userData.shared = true;
  matCache.set(key, m);
  return m;
}
/** Emissive "glow" material (dark base, coloured emission). */
export const glow = (color, ei = 2.2) => mat(0x0a0a0a, { em: color, ei });
/** Additive transparent material for halos / flames. */
export const addMat = (color, opacity = 0.6) => mat(color, { add: true, opacity });

// metal / cloth palette helpers
export const metal = (color, rough = 0.45, metalv = 0.65) => mat(color, { metal: metalv, rough });

// Globally pulsing materials (shared): registered with base intensity and pulse speed.
const pulsers = [];
let lastPulseTime = -1;
export function pulsing(color, ei, speed = 3, depth = 0.25, phase = 0) {
  const key = 'pulse|' + color + '|' + ei + '|' + speed + '|' + depth + '|' + phase;
  let m = matCache.get(key);
  if (m) return m;
  m = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, emissive: color, emissiveIntensity: ei, flatShading: true, roughness: 0.8 });
  m.userData.shared = true;
  matCache.set(key, m);
  pulsers.push({ m, ei, speed, depth, phase });
  return m;
}
export function updatePulsers(time) {
  if (time === lastPulseTime) return;
  lastPulseTime = time;
  for (let i = 0; i < pulsers.length; i++) {
    const p = pulsers[i];
    p.m.emissiveIntensity = p.ei * (1 - p.depth + p.depth * (0.5 + 0.5 * sin(time * p.speed + p.phase)));
  }
}

// hit-flash variants
const flashVariants = new WeakMap();
function flashVariant(m, color) {
  if (m.userData.noFlash || !m.isMeshStandardMaterial) return m;
  let mm = flashVariants.get(m);
  if (!mm) { mm = new Map(); flashVariants.set(m, mm); }
  let v = mm.get(color);
  if (!v) {
    v = m.clone();
    v.emissive = new THREE.Color(color);
    v.emissiveIntensity = 0.5;
    v.emissiveMap = null;
    v.color = v.color.clone().lerp(new THREE.Color(color), 0.25);
    mm.set(color, v);
  }
  return v;
}
function disposeFlashVariants(m) {
  const mm = flashVariants.get(m);
  if (mm) { for (const v of mm.values()) v.dispose(); flashVariants.delete(m); }
}

// ---------------------------------------------------------------- geometry
const geoCache = new Map();
export function cg(key, fn) {
  let g = geoCache.get(key);
  if (!g) { g = fn(); g.userData.shared = true; geoCache.set(key, g); }
  return g;
}
/** Box whose top face can be scaled (taper) and shifted. Centered at origin. */
function taperBox(wt, wb, h, dt, db, zt = 0) {
  const g = new THREE.BoxGeometry(1, h, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const top = p.getY(i) > 0;
    p.setX(i, p.getX(i) * (top ? wt : wb));
    p.setZ(i, p.getZ(i) * (top ? dt : db) + (top ? zt : 0));
  }
  g.computeVertexNormals();
  return g;
}
export const G = {
  box: (w, h, d) => cg(`box${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)),
  tbox: (wt, wb, h, dt, db, zt = 0) => cg(`tbox${wt},${wb},${h},${dt},${db},${zt}`, () => taperBox(wt, wb, h, dt, db, zt)),
  cyl: (rt, rb, h, s = 8, open = false) => cg(`cyl${rt},${rb},${h},${s},${open}`, () => new THREE.CylinderGeometry(rt, rb, h, s, 1, open)),
  sph: (r, w = 8, h = 6) => cg(`sph${r},${w},${h}`, () => new THREE.SphereGeometry(r, w, h)),
  hemi: (r, w = 8, h = 4) => cg(`hemi${r},${w},${h}`, () => new THREE.SphereGeometry(r, w, h, 0, TAU, 0, PI / 2)),
  ico: (r, d = 0) => cg(`ico${r},${d}`, () => new THREE.IcosahedronGeometry(r, d)),
  oct: (r) => cg(`oct${r}`, () => new THREE.OctahedronGeometry(r, 0)),
  dod: (r) => cg(`dod${r}`, () => new THREE.DodecahedronGeometry(r, 0)),
  tet: (r) => cg(`tet${r}`, () => new THREE.TetrahedronGeometry(r, 0)),
  cone: (r, h, s = 8) => cg(`cone${r},${h},${s}`, () => new THREE.ConeGeometry(r, h, s)),
  tor: (R, r, rs = 4, ts = 12, arc = TAU) => cg(`tor${R},${r},${rs},${ts},${arc}`, () => new THREE.TorusGeometry(R, r, rs, ts, arc)),
  circle: (r, s = 16) => cg(`circ${r},${s}`, () => new THREE.CircleGeometry(r, s).rotateX(-PI / 2)),
  ring: (r0, r1, s = 24) => cg(`ring${r0},${r1},${s}`, () => new THREE.RingGeometry(r0, r1, s).rotateX(-PI / 2)),
  lathe: (key, pts, s = 8) => cg(`lathe${key}`, () => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), s)),
};

// ---------------------------------------------------------------- scene helpers
export function grp(parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  if (parent) parent.add(g);
  return g;
}
/** Create mesh, add to parent. rot in radians, scale (sx, sy, sz). */
export function M(parent, geo, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  if (rx || ry || rz) m.rotation.set(rx, ry, rz);
  if (sx !== 1 || sy !== 1 || sz !== 1) m.scale.set(sx, sy, sz);
  if (!material.userData.noFlash) m.castShadow = true;
  if (parent) parent.add(m);
  return m;
}
/** A thin box spanning from point a to point b (in parent's space). */
const _va = new THREE.Vector3(), _vb = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
export function strut(parent, material, ax, ay, az, bx, by, bz, thick = 0.03, mesh = null) {
  _va.set(ax, ay, az); _vb.set(bx, by, bz);
  const len = _va.distanceTo(_vb);
  const m = mesh || M(parent, G.box(1, 1, 1), material);
  m.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
  m.scale.set(thick, Math.max(1e-4, len), thick);
  _vb.sub(_va).normalize();
  m.quaternion.setFromUnitVectors(_up, _vb);
  return m;
}

let shadowTex = null;
export function softTex() {
  if (shadowTex || typeof document === 'undefined') return shadowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.5, 'rgba(255,255,255,0.45)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr;
  x.fillRect(0, 0, 64, 64);
  shadowTex = new THREE.CanvasTexture(c);
  return shadowTex;
}
const shadowMats = new Map();
/** Soft dark blob on the ground (for hovering things). */
export function blobShadow(parent, r, opacity = 0.5) {
  let sm = shadowMats.get(opacity);
  if (!sm) {
    sm = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity, map: softTex(), depthWrite: false });
    sm.userData.noFlash = true;
    sm.userData.shared = true;
    shadowMats.set(opacity, sm);
  }
  const m = new THREE.Mesh(G.circle(1, 16), sm);
  m.scale.set(r, 1, r);
  m.position.y = 0.03;
  m.renderOrder = -1;
  parent.add(m);
  return m;
}
const groundMats = new Map();
/** Soft additive glow pool on the ground. */
export function groundGlow(parent, color, r, opacity = 0.35) {
  const key = color + '|' + opacity;
  let m = groundMats.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color, map: softTex(), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
    m.userData.noFlash = true; m.userData.shared = true;
    groundMats.set(key, m);
  }
  const g = new THREE.Mesh(G.circle(1, 16), m);
  g.scale.set(r, 1, r);
  g.position.y = 0.04;
  parent.add(g);
  return g;
}
let glowSpriteMats = new Map();
/** Additive soft sprite (camera facing) for halos. */
export function haloSprite(parent, color, size, opacity = 0.6) {
  const key = color + '|' + opacity;
  let m = glowSpriteMats.get(key);
  if (!m) {
    m = new THREE.SpriteMaterial({ color, map: softTex(), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
    m.userData.noFlash = true; m.userData.shared = true;
    glowSpriteMats.set(key, m);
  }
  const s = new THREE.Sprite(m);
  s.scale.set(size, size, size);
  parent.add(s);
  return s;
}

// ---------------------------------------------------------------- Rig base
const EMPTY = Object.freeze({});
export const DEFAULT_DUR = {
  attack: 0.5, attack2: 0.55, shoot: 0.6, cast: 0.6, channel: 1.5, slam: 0.8, spin: 1.2, roll: 0.5,
  leap: 0.7, hit: 0.3, die: 1.0, special: 1.0, spawn: 1.0, emote: 1.4,
};

export class Rig {
  constructor(kind) {
    this.kind = kind;
    this.root = new THREE.Group();
    this.root.name = kind;
    this.root.userData.character = this;
    this.body = grp(this.root);
    this.height = 1.8;
    this.radius = 0.4;
    this.time = 0;
    this.moveW = 0;
    this.spd = 0;
    this.phase = 0;
    this.ph0 = 0;
    this.act = null;
    this.actT = 0;
    this.actDur = 1;
    this.hitT = 99;
    this.hitDur = 0.3;
    this.dead = false;
    this.deathT = 0;
    this.deathDur = 1;
    this.hidden = false;
    this.flashT = 0;
    this._flashed = null;
    this.ownedMats = [];
    this.ownedGeos = [];
    this.bakedGeos = [];
    this.strideLen = 1.6;
  }
  own(material) {
    const c = material.clone();
    c.userData = { owned: true, noFlash: material.userData.noFlash };
    this.ownedMats.push(c);
    return c;
  }
  play(action, duration) {
    if (action === 'hit') {
      if (!this.dead) { this.hitT = 0; this.hitDur = duration || DEFAULT_DUR.hit; }
      return;
    }
    if (action === 'die') {
      if (this.dead && this.deathT > 0) return;
      this.dead = true; this.deathT = 0; this.deathDur = duration || this.dieDur || DEFAULT_DUR.die; this.act = null;
      this.onDie && this.onDie();
      return;
    }
    if (this.dead && action !== 'spawn') return;
    if (action === 'spawn') { this.dead = false; this.deathT = 0; }
    this.act = action;
    this.actT = 0;
    this.actDur = duration || DEFAULT_DUR[action] || 0.6;
    this.onPlay && this.onPlay(action);
  }
  setDead(b) {
    this.dead = !!b;
    this.deathT = b ? 1e6 : 0;
    this.act = null;
    this.hitT = 99;
  }
  setHidden(b) {
    this.hidden = !!b;
    this.body.visible = !b;
  }
  setAppearance() {}
  /** progress of current action 0..1 */
  get actP() { return this.act ? clamp01(this.actT / this.actDur) : 0; }
  /** blend weight of current action, eases in/out */
  actW(inT = 0.1, outT = 0.16) {
    if (!this.act) return 0;
    const d = this.actDur;
    const i = Math.min(inT, d * 0.25), o = Math.min(outT, d * 0.3);
    return smooth(Math.min(this.actT / i, (d - this.actT) / o, 1));
  }
  get hitW() {
    const t = this.hitT / this.hitDur;
    if (t >= 1) return 0;
    return t < 0.25 ? smooth(t / 0.25) : smooth((1 - t) / 0.75);
  }
  get deathP() { return this.dead ? clamp01(this.deathT / this.deathDur) : 0; }

  update(dt, state) {
    if (!(dt > 0)) dt = 0;
    if (dt > 0.1) dt = 0.1;
    this.time += dt;
    const moving = !!(state && state.moving) && !this.dead;
    const speed = state && state.speed ? state.speed : 0;
    const k = Math.min(1, dt * 9);
    this.moveW += ((moving ? 1 : 0) - this.moveW) * k;
    if (moving) this.spd += (speed - this.spd) * Math.min(1, dt * 6);
    if (this.moveW > 0.01) this.phase += (dt * (moving ? speed : this.spd) / this.strideLen) * TAU;
    if (this.act) {
      this.actT += dt;
      if (this.actT >= this.actDur) { const a = this.act; this.act = null; this.onEnd && this.onEnd(a); }
    }
    this.hitT += dt;
    if (this.dead) this.deathT += dt;
    if (state && state.time != null) updatePulsers(state.time); else updatePulsers(this.time);
    this.pose(dt, state || EMPTY);
    if (this.flashT > 0) {
      this.flashT -= dt;
      if (this.flashT <= 0) this._unflash();
    }
  }
  pose() {}

  _meshList() {
    if (!this._meshes) {
      this._meshes = [];
      this.root.traverse((o) => { if (o.isMesh && !o.material.userData.noFlash) this._meshes.push(o); });
    }
    return this._meshes;
  }
  invalidateMeshes() { this._unflash(); this._meshes = null; }
  flash(color = 0xffffff) {
    if (typeof color !== 'number') color = new THREE.Color(color).getHex();
    this._unflash();
    const list = this._meshList();
    this._flashed = [];
    for (let i = 0; i < list.length; i++) {
      const m = list[i];
      this._flashed.push(m.material);
      m.material = flashVariant(m.material, color);
    }
    this.flashT = 0.12;
  }
  _unflash() {
    if (!this._flashed) return;
    const list = this._meshes;
    for (let i = 0; i < this._flashed.length; i++) list[i].material = this._flashed[i];
    this._flashed = null;
    this.flashT = 0;
  }
  dispose() {
    this._unflash();
    if (this.root.parent) this.root.parent.remove(this.root);
    for (const m of this.ownedMats) { disposeFlashVariants(m); m.dispose(); }
    for (const g of this.ownedGeos) g.dispose();
    for (const g of this.bakedGeos) g.dispose();
    this.bakedGeos.length = 0;
    this.ownedMats.length = 0;
    this.ownedGeos.length = 0;
  }
}

// ---------------------------------------------------------------- static merging
/**
 * Merge static meshes that share a parent group and a material into one mesh (fewer draw calls).
 * Meshes with userData.dynamic are left alone. Merged geometries are owned by the rig.
 */
export function bake(rig, root) {
  // 1) flatten static helper groups into their nearest rigid ancestor (bone / animated group)
  const isRigid = (o) => o === root || o.userData.bone || o.userData.anim || o.isMesh || o.isSprite || o.isPoints;
  let changed = true;
  while (changed) {
    changed = false;
    const flat = [];
    root.traverse((o) => { if (!isRigid(o) && o.parent) flat.push(o); });
    for (const g of flat) {
      if (!g.parent) continue;
      g.updateMatrix();
      const p = g.parent;
      for (const c of g.children.slice()) {
        c.updateMatrix();
        c.matrix.premultiply(g.matrix);
        c.matrix.decompose(c.position, c.quaternion, c.scale);
        if (!g.visible) c.visible = false;
        p.add(c);
      }
      p.remove(g);
      changed = true;
    }
  }
  // 2) merge meshes sharing a parent and a material "family" (plain opaque materials -> vertex colours)
  const groups = [];
  root.traverse((o) => { if (!o.isMesh && !o.isSprite && !o.isPoints) groups.push(o); });
  for (const g of groups) {
    const byKey = new Map();
    for (const c of g.children) {
      if (!c.isMesh || c.userData.dynamic || !c.visible) continue;
      const key = familyKey(c.material) || c.material;
      let arr = byKey.get(key);
      if (!arr) byKey.set(key, (arr = []));
      arr.push(c);
    }
    for (const [key, arr] of byKey) {
      const fam = typeof key === 'string';
      if (arr.length < 2 && !fam) continue;
      if (arr.length < 2 && fam && arr[0].material.userData.vc) continue;
      const geos = arr.map((c) => {
        c.updateMatrix();
        const geo = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
        for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal') geo.deleteAttribute(k);
        geo.applyMatrix4(c.matrix);
        if (fam) {
          const n = geo.attributes.position.count, col = c.material.color, a = new Float32Array(n * 3);
          for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
          geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
        }
        return geo;
      });
      const merged = geos.length > 1 ? mergeGeometries(geos, false) : geos[0];
      if (geos.length > 1) for (const gg of geos) gg.dispose();
      if (!merged) continue;
      const m = fam ? familyMat(arr[0].material, key) : arr[0].material;
      const mesh = new THREE.Mesh(merged, m);
      mesh.castShadow = !m.userData.noFlash;
      mesh.renderOrder = arr[0].renderOrder;
      g.add(mesh);
      rig.bakedGeos.push(merged);
      for (const c of arr) g.remove(c);
    }
  }
  rig.invalidateMeshes();
}
function familyKey(m) {
  if (!m.isMeshStandardMaterial || m.transparent || m.map || m.userData.owned) return null;
  if (m.emissive.r + m.emissive.g + m.emissive.b > 0 && m.emissiveIntensity > 0) return null;
  return 'fam|' + m.metalness + '|' + m.roughness + '|' + m.flatShading + '|' + m.side;
}
function familyMat(src, key) {
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, metalness: src.metalness, roughness: src.roughness, flatShading: src.flatShading, side: src.side });
    m.userData.shared = true;
    m.userData.vc = true;
    matCache.set(key, m);
  }
  return m;
}
/** Remove all non-bone children below the given root (bones are groups with userData.bone). */
export function clearVisuals(rig, root) {
  const rm = [];
  root.traverse((o) => { if (o !== root && !o.userData.bone && o.parent && (o.parent.userData.bone || o.parent === root)) rm.push(o); });
  for (const o of rm) o.removeFromParent();
  for (const g of rig.bakedGeos) g.dispose();
  rig.bakedGeos.length = 0;
  rig.invalidateMeshes();
}
