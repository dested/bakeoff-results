// Geometry helper for procedural characters: a tiny "geometry builder" (GB) that accumulates transformed,
// per-vertex-coloured primitives into one non-indexed BufferGeometry with two draw groups:
//   group 0 = lit parts (MeshStandardMaterial), group 1 = glow parts (MeshBasicMaterial).
// Plus a ref-counted module-level geometry cache.
import * as THREE from 'three';

// ---------------------------------------------------------------- colour helpers
const _col = new THREE.Color();
const _rgbCache = new Map();
export function rgb(hex) {
  let v = _rgbCache.get(hex);
  if (!v) { _col.setHex(hex); v = [_col.r, _col.g, _col.b]; _rgbCache.set(hex, v); }
  return v;
}
export function mixHex(a, b, t) {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t);
}
export function mulHex(a, f) {
  const r = Math.min(255, Math.round(((a >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((a >> 8) & 255) * f));
  const b = Math.min(255, Math.round((a & 255) * f));
  return (r << 16) | (g << 8) | b;
}

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- primitive templates (positions only, non-indexed)
const TPL = new Map();
function tpl(key, make) {
  let a = TPL.get(key);
  if (!a) {
    let g = make();
    if (g.index) g = g.toNonIndexed();
    a = new Float32Array(g.attributes.position.array);
    g.dispose();
    TPL.set(key, a);
  }
  return a;
}
const tBox = () => tpl('box', () => new THREE.BoxGeometry(1, 1, 1));
const tCyl = (rt, rb, seg, open) => tpl('cyl' + rt + '_' + rb + '_' + seg + (open ? 'o' : ''), () => new THREE.CylinderGeometry(rt, rb, 1, seg, 1, !!open));
const tSph = (ws, hs) => tpl('sph' + ws + '_' + hs, () => new THREE.SphereGeometry(1, ws, hs));
const tIco = () => tpl('ico', () => new THREE.IcosahedronGeometry(1, 0));
const tPln = () => tpl('pln', () => new THREE.PlaneGeometry(1, 1));
const tOct = () => tpl('oct', () => new THREE.OctahedronGeometry(1, 0));
const tTor = (tube, rs, ts) => tpl('tor' + tube + '_' + rs + '_' + ts, () => new THREE.TorusGeometry(1, tube, rs, ts));

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(),
  _p = new THREE.Vector3(), _f = new THREE.Matrix4();
const ZERO = [0, 0, 0];

export class GB {
  constructor() {
    this.lit = []; this.glow = [];     // arrays of {pos:Float32Array, col:Float32Array}
    this.frame = new THREE.Matrix4();  // current frame (applied after local transform)
    this.stack = [];
    this.ao = 0.3;
  }
  // ---- frame stack (position p=[x,y,z], rotation r=[rx,ry,rz], optional scale s)
  push(p, r, s) {
    this.stack.push(this.frame.clone());
    _e.set(r ? r[0] : 0, r ? r[1] : 0, r ? r[2] : 0, 'XYZ'); _q.setFromEuler(_e);
    _p.set(p ? p[0] : 0, p ? p[1] : 0, p ? p[2] : 0);
    if (s) { if (typeof s === 'number') _s.set(s, s, s); else _s.set(s[0], s[1], s[2]); } else _s.set(1, 1, 1);
    _m.compose(_p, _q, _s);
    this.frame.multiply(_m);
    return this;
  }
  pop() { this.frame.copy(this.stack.pop()); return this; }
  // transform a point by current frame (for anchors/meta)
  pt(x, y, z) { _v.set(x, y, z).applyMatrix4(this.frame); return [_v.x, _v.y, _v.z]; }

  // ---- emit raw positions
  emit(src, o, mapFn) {
    o = o || {};
    const n = src.length / 3;
    const p = o.p || ZERO, r = o.r || ZERO;
    let sx = 1, sy = 1, sz = 1;
    if (o.s !== undefined) { if (typeof o.s === 'number') sx = sy = sz = o.s; else { sx = o.s[0]; sy = o.s[1]; sz = o.s[2]; } }
    _e.set(r[0], r[1], r[2], 'XYZ'); _q.setFromEuler(_e);
    _p.set(p[0], p[1], p[2]); _s.set(sx, sy, sz);
    _m.compose(_p, _q, _s);
    _f.multiplyMatrices(this.frame, _m);
    const flip = _f.determinant() < 0;
    const pos = new Float32Array(n * 3);
    const e = _f.elements;
    let ymin = 1e9, ymax = -1e9;
    for (let i = 0; i < n; i++) {
      let x = src[i * 3], y = src[i * 3 + 1], z = src[i * 3 + 2];
      if (mapFn) { _v.set(x, y, z); mapFn(_v); x = _v.x; y = _v.y; z = _v.z; }
      const X = e[0] * x + e[4] * y + e[8] * z + e[12];
      const Y = e[1] * x + e[5] * y + e[9] * z + e[13];
      const Z = e[2] * x + e[6] * y + e[10] * z + e[14];
      pos[i * 3] = X; pos[i * 3 + 1] = Y; pos[i * 3 + 2] = Z;
      if (Y < ymin) ymin = Y; if (Y > ymax) ymax = Y;
    }
    if (flip) {
      for (let i = 0; i < n; i += 3) {
        for (let k = 0; k < 3; k++) { const t = pos[(i + 1) * 3 + k]; pos[(i + 1) * 3 + k] = pos[(i + 2) * 3 + k]; pos[(i + 2) * 3 + k] = t; }
      }
    }
    const col = new Float32Array(n * 3);
    const isGlow = !!o.g;
    const c1 = rgb(o.c === undefined ? 0xff00ff : o.c);
    const c2 = o.c2 !== undefined ? rgb(o.c2) : c1;
    const k = o.k !== undefined ? o.k : (isGlow ? 1.5 : 1);
    const ao = isGlow ? 0 : (o.ao !== undefined ? o.ao : this.ao);
    const span = Math.max(1e-5, ymax - ymin);
    for (let i = 0; i < n; i++) {
      const t = (pos[i * 3 + 1] - ymin) / span;     // 0 bottom .. 1 top
      const f = (1 - ao * (1 - t)) * k;
      const tc = o.c2 !== undefined ? 1 - t : 0;    // c2 at bottom
      col[i * 3] = (c1[0] + (c2[0] - c1[0]) * tc) * f;
      col[i * 3 + 1] = (c1[1] + (c2[1] - c1[1]) * tc) * f;
      col[i * 3 + 2] = (c1[2] + (c2[2] - c1[2]) * tc) * f;
    }
    (isGlow ? this.glow : this.lit).push({ pos, col });
    return this;
  }

  box(w, h, d, o) { o = o || {}; return this.emit(tBox(), withScale(o, w, h, d)); }
  cyl(rt, rb, h, seg, o) { o = o || {}; return this.emit(tCyl(rt, rb, seg || 6, o.oe), withScale(o, 1, h, 1)); }
  cone(r, h, seg, o) { return this.cyl(0, r, h, seg || 6, o); }
  sph(rx, ry, rz, o, ws, hs) { o = o || {}; return this.emit(tSph(ws || 6, hs || 3), withScale(o, rx, ry === undefined ? rx : ry, rz === undefined ? rx : rz)); }
  plane(w, h, o) { o = o || {}; return this.emit(tPln(), withScale(o, w, h, 1)); }
  ico(r, o) { o = o || {}; return this.emit(tOct(), withScale(o, r * 0.9, r * 1.15, r * 0.9)); }   // gems: octahedra (8 tris)
  oct(rx, ry, rz, o) { o = o || {}; return this.emit(tOct(), withScale(o, rx, ry, rz)); }
  ring(r, tube, o, rs, ts) {
    o = o || {};
    const rr = o.r;
    if (rr && rr[0] === Math.PI / 2 && !rr[1] && !rr[2]) {   // horizontal band -> open cylinder (cheap)
      const o2 = Object.assign({}, o); delete o2.r;
      return this.emit(tCyl(1, 1, Math.min(ts || 8, 8), true), withScale(o2, r, tube * 2, r));
    }
    return this.emit(tTor(tube / r, 3, Math.min(ts || 10, 8)), withScale(o, r, r, r));
  }
  // tapered box: bottom (w0,d0) at y=-h/2 .. top (w1,d1) at y=+h/2
  tbox(w0, d0, w1, d1, h, o) {
    return this.emit(tBox(), o || {}, (v) => { const t = v.y + 0.5; v.x *= w0 + (w1 - w0) * t; v.z *= d0 + (d1 - d0) * t; v.y *= h; });
  }
  // extruded polygon in the XY plane (pts: [[x,y],...] counter-clockwise), thickness along Z (centred)
  poly(pts, thick, o) {
    const key = 'poly' + pts.join(',') + '_' + thick;
    const arr = tpl(key, () => {
      const sh = new THREE.Shape();
      sh.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
      sh.closePath();
      const g = new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: false, steps: 1 });
      g.translate(0, 0, -thick / 2);
      return g;
    });
    return this.emit(arr, o || {});
  }
  // lathe-ish: profile [[r,y],...] bottom to top, around Y axis
  lathe(prof, seg, o) {
    const key = 'lathe' + prof.join(',') + '_' + seg;
    const arr = tpl(key, () => new THREE.LatheGeometry(prof.map((p) => new THREE.Vector2(p[0], p[1])), seg));
    return this.emit(arr, o || {});
  }

  // ---- finish
  tris() { let n = 0; for (const a of this.lit) n += a.pos.length / 9; for (const a of this.glow) n += a.pos.length / 9; return n; }
  build() {
    let nl = 0, ng = 0;
    for (const a of this.lit) nl += a.pos.length;
    for (const a of this.glow) ng += a.pos.length;
    const pos = new Float32Array(nl + ng), col = new Float32Array(nl + ng);
    let o = 0;
    for (const a of this.lit) { pos.set(a.pos, o); col.set(a.col, o); o += a.pos.length; }
    for (const a of this.glow) { pos.set(a.pos, o); col.set(a.col, o); o += a.pos.length; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (ng > 0) { g.addGroup(0, nl / 3, 0); g.addGroup(nl / 3, ng / 3, 1); }
    g.computeBoundingSphere(); g.computeBoundingBox();
    return { geo: g, hasGlow: ng > 0, tris: (nl + ng) / 9 };
  }
}
function withScale(o, w, h, d) {
  const s = o.s;
  const r = {};
  for (const k in o) r[k] = o[k];
  if (s === undefined) r.s = [w, h, d];
  else if (typeof s === 'number') r.s = [w * s, h * s, d * s];
  else r.s = [w * s[0], h * s[1], d * s[2]];
  return r;
}

// ---------------------------------------------------------------- ref-counted cache of built geometries
const CACHE = new Map();
let cacheLimit = 700;
export function acquire(key, build) {
  let e = CACHE.get(key);
  if (!e) {
    e = build();           // {geo, hasGlow, tris, meta?}
    e.key = key; e.refs = 0;
    CACHE.set(key, e);
    if (CACHE.size > cacheLimit) purge();
  }
  e.refs++;
  return e;
}
export function release(e) {
  if (e) e.refs--;
}
function purge() {
  for (const [k, e] of CACHE) {
    if (e.refs <= 0) { e.geo.dispose(); CACHE.delete(k); }
  }
  cacheLimit = Math.max(700, CACHE.size + 200);
}
export function cacheStats() { return { size: CACHE.size }; }
