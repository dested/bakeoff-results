// Geometry kit for procedural monsters: low-poly primitives with per-vertex colours, merged into one geometry.
// All coordinates are MODEL-SPACE (feet at y=0, +Z forward); joints are positioned by absolute pivots (see core.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export function mulberry32(a) {
  a = a >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (x) => { x = sat(x); return x * x * (3 - 2 * x); };
export const easeOut = (x) => { x = sat(x); return 1 - (1 - x) * (1 - x); };
export const easeIn = (x) => { x = sat(x); return x * x; };
export const approach = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
export const TAU = Math.PI * 2;

const _col = new THREE.Color();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _d = new THREE.Vector3();

export function rgb(hex, out = [0, 0, 0]) {
  _col.set(hex);
  out[0] = _col.r; out[1] = _col.g; out[2] = _col.b;
  return out;
}

// Geometry builder. H = model height (for global vertical shading gradient)
export class GB {
  constructor(H = 2, seed = 1) {
    this.H = H;
    this.parts = [];
    this.rnd = mulberry32(seed * 2654435761);
    this.grad = 0.42;   // vertical shading strength (dark feet -> light top)
    this.jit = 0.07;    // per-face brightness jitter (low-poly texture)
    this.tmp = [0, 0, 0];
    this.k = 1;         // uniform scale applied to every primitive (positions + sizes)
    this.base = null;   // optional Matrix4 applied after each primitive's own transform (local frames)
  }

  // generic add. geo is a fresh THREE geometry centred at origin. o: { s:[sx,sy,sz]|n, r:[rx,ry,rz], g, j, flat }
  add(geo, color, x = 0, y = 0, z = 0, o = null) {
    let s = o && o.s;
    if (typeof s === 'number') s = [s, s, s];
    const r = o && o.r;
    const k = this.k;
    _p.set(x * k, y * k, z * k);
    if (r) { _e.set(r[0], r[1], r[2], 'YXZ'); _q.setFromEuler(_e); } else _q.identity();
    if (s) _s.set(s[0] * k, s[1] * k, s[2] * k); else _s.set(k, k, k);
    _m.compose(_p, _q, _s);
    if (this.base) _m.premultiply(this.base);
    geo.applyMatrix4(_m);
    if (geo.index) { const ng = geo.toNonIndexed(); geo.dispose(); geo = ng; }
    geo.deleteAttribute('uv');
    this._color(geo, color, o);
    this.parts.push(geo);
    return this;
  }

  _color(geo, color, o) {
    const pos = geo.attributes.position;
    const n = pos.count;
    const arr = new Float32Array(n * 3);
    const c = rgb(color, this.tmp);
    const g = o && o.g !== undefined ? o.g : this.grad;
    const jt = o && o.j !== undefined ? o.j : this.jit;
    const H = this.H;
    for (let i = 0; i < n; i += 3) {
      const jf = 1 + (this.rnd() * 2 - 1) * jt;
      for (let k = 0; k < 3; k++) {
        const y = pos.getY(i + k);
        const sh = (1 - g * 0.5) + g * sat(y / H);
        const f = sh * jf;
        arr[(i + k) * 3] = c[0] * f;
        arr[(i + k) * 3 + 1] = c[1] * f;
        arr[(i + k) * 3 + 2] = c[2] * f;
      }
    }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  }

  box(w, h, d, x, y, z, c, o) { return this.add(new THREE.BoxGeometry(w, h, d), c, x, y, z, o); }
  cyl(rt, rb, h, seg, x, y, z, c, o) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg, 1), c, x, y, z, o); }
  cone(r, h, seg, x, y, z, c, o) { return this.add(new THREE.ConeGeometry(r, h, seg, 1), c, x, y, z, o); }
  // pyramid with square base (corner-aligned to axes)
  pyr(w, h, d, x, y, z, c, o) {
    const oo = Object.assign({}, o); const s = oo.s ? (typeof oo.s === 'number' ? [oo.s, oo.s, oo.s] : oo.s) : [1, 1, 1];
    // cone with 4 segments rotated 45deg so faces align to axes; radius so that base width = w
    const geo = new THREE.ConeGeometry(0.7071, h, 4, 1); geo.rotateY(Math.PI / 4);
    oo.s = [s[0] * w, s[1], s[2] * d];
    return this.add(geo, c, x, y, z, oo);
  }
  // ellipsoid
  sph(rx, ry, rz, x, y, z, c, o) {
    const seg = (o && o.seg) || [6, 4];
    const geo = new THREE.SphereGeometry(1, seg[0], seg[1]);
    const oo = Object.assign({}, o);
    const s = oo.s ? (typeof oo.s === 'number' ? [oo.s, oo.s, oo.s] : oo.s) : [1, 1, 1];
    oo.s = [rx * s[0], ry * s[1], rz * s[2]];
    return this.add(geo, c, x, y, z, oo);
  }
  ico(r, x, y, z, c, o) {
    const geo = new THREE.IcosahedronGeometry(r, (o && o.d) || 0);
    return this.add(geo, c, x, y, z, o);
  }
  tor(R, r, x, y, z, c, o) {
    const seg = (o && o.seg) || [5, 10];
    return this.add(new THREE.TorusGeometry(R, r, seg[0], seg[1], (o && o.arc) || Math.PI * 2), c, x, y, z, o);
  }
  // tapered limb segment between points a and b; r1 at a, r2 at b
  bone(a, b, r1, r2, c, o) {
    const k = this.k;
    _d.set((b[0] - a[0]) * k, (b[1] - a[1]) * k, (b[2] - a[2]) * k);
    const len = _d.length() || 1e-4;
    _d.multiplyScalar(1 / len);
    const seg = (o && o.seg) || 5;
    const open = o && o.open !== undefined ? o.open : Math.max(r1, r2) * k < 0.05;
    const geo = new THREE.CylinderGeometry(r2 * k, r1 * k, len, seg, 1, open);
    _q.setFromUnitVectors(_up, _d);
    _p.set((a[0] + b[0]) / 2 * k, (a[1] + b[1]) / 2 * k, (a[2] + b[2]) / 2 * k);
    _s.set(1, 1, 1);
    _m.compose(_p, _q, _s);
    if (this.base) _m.premultiply(this.base);
    geo.applyMatrix4(_m);
    const ng = geo.toNonIndexed(); geo.dispose();
    ng.deleteAttribute('uv');
    this._color(ng, c, o);
    this.parts.push(ng);
    return this;
  }
  // lathe: pts = [[radius, y], ...] (y relative to centre y)
  lathe(pts, seg, x, y, z, c, o) {
    const v = pts.map((p) => new THREE.Vector2(p[0], p[1]));
    return this.add(new THREE.LatheGeometry(v, seg), c, x, y, z, o);
  }
  // extruded flat polygon in XY plane (pts [[x,y],...]), thickness along z (centred)
  poly(pts, depth, x, y, z, c, o) {
    const sh = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])));
    const geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, steps: 1 });
    geo.translate(0, 0, -depth / 2);
    return this.add(geo, c, x, y, z, o);
  }
  // flat triangle-ish quad strip helper: tapered flat plank between two points with width w1->w2 and thickness t (faces +Z-ish)
  build() {
    const m = mergeGeometries(this.parts, false);
    for (const p of this.parts) p.dispose();
    this.parts = [];
    m.computeBoundingSphere();
    m.computeBoundingBox();
    return m;
  }
}

// colour helpers
export function shade(hex, f) { _col.set(hex); _col.multiplyScalar(f); return _col.getHex(); }
export function mix(a, b, t) { const c1 = new THREE.Color(a), c2 = new THREE.Color(b); c1.lerp(c2, t); return c1.getHex(); }

// local frame: origin o, local Y -> dir y, local X -> hint x (orthonormalised). returns Matrix4
export function frame(o, y, x = [1, 0, 0]) {
  const Y = new THREE.Vector3(y[0], y[1], y[2]).normalize();
  const X0 = new THREE.Vector3(x[0], x[1], x[2]);
  const Z = new THREE.Vector3().crossVectors(X0, Y).normalize();
  const X = new THREE.Vector3().crossVectors(Y, Z).normalize();
  return new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(o[0], o[1], o[2]);
}
