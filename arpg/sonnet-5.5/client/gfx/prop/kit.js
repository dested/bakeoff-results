// Procedural prop kit: a tiny triangle-soup builder with transform stack, per-face colour jitter,
// ground-AO vertex shading, and the prop registry/build engine used by props.js.
import * as THREE from 'three';

export const TAU = Math.PI * 2;
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function hash4(a, b, c, d) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483647) + Math.imul(d | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

// colour helpers (hex ints, sRGB space)
export function shade(hex, f) {
  const r = Math.min(255, ((hex >> 16) & 255) * f), g = Math.min(255, ((hex >> 8) & 255) * f), b = Math.min(255, (hex & 255) * f);
  return ((r & 255) << 16) | ((g & 255) << 8) | (b & 255);
}
export function mix(a, b, t) {
  const r = ((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t, g = ((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t, bl = (a & 255) * (1 - t) + (b & 255) * t;
  return ((r & 255) << 16) | ((g & 255) << 8) | (bl & 255);
}

const _c = new THREE.Color();
const _icoCache = new Map();
function ico(d) {
  let a = _icoCache.get(d);
  if (!a) { a = new THREE.IcosahedronGeometry(1, d).attributes.position.array; _icoCache.set(d, a); }
  return a;
}
const _T = new THREE.Matrix4(), _R = new THREE.Matrix4(), _E = new THREE.Euler(), _Q = new THREE.Quaternion();
const _Y = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3(), _p0 = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1);

export class Builder {
  constructor(seed, o = {}) {
    this.rand = mulberry32(seed);
    this.pos = []; this.col = [];
    this.stack = []; this.m = new THREE.Matrix4();
    this.ao = o.ao !== false;
    this.j = o.j ?? 0.07;
    this.aoLow = o.aoLow ?? 0.62;
    this.aoH = o.aoH ?? 1.0;
  }
  get empty() { return this.pos.length === 0; }
  push() { this.stack.push(this.m.clone()); return this; }
  pop() { this.m = this.stack.pop(); return this; }
  move(x, y = 0, z = 0) { this.m.multiply(_T.makeTranslation(x, y, z)); return this; }
  rot(rx, ry = 0, rz = 0) { _E.set(rx, ry, rz, 'YXZ'); this.m.multiply(_R.makeRotationFromEuler(_E)); return this; }
  rotY(a) { this.m.multiply(_R.makeRotationY(a)); return this; }
  scale(x, y = x, z = x) { this.m.multiply(_T.makeScale(x, y, z)); return this; }
  // at(x,y,z, [rotY | [rx,ry,rz]], fn)
  at(x, y, z, a, fn) {
    if (typeof a === 'function') { fn = a; a = 0; }
    this.push(); this.move(x, y, z);
    if (Array.isArray(a)) this.rot(a[0], a[1], a[2]); else if (a) this.rotY(a);
    fn(); this.pop(); return this;
  }

  // ---- core emit: P = flat local xyz triples (9 floats / triangle)
  _emit(P, color, o = {}, gh = 0, gy0 = 0) {
    const pr = this.rand() * 977;
    const e = this.m.elements, flip = this.m.determinant() < 0;
    _c.setHex(color); const br = _c.r, bg = _c.g, bb = _c.b;
    let tr = br, tg = bg, tb = bb, hasTop = false;
    if (o.top !== undefined) { _c.setHex(o.top); tr = _c.r; tg = _c.g; tb = _c.b; hasTop = true; }
    const topT = o.topT ?? 0.45;
    let gr = br, gg = bg, gb = bb, hasGrad = false;
    if (o.grad !== undefined && gh > 0) { _c.setHex(o.grad); gr = _c.r; gg = _c.g; gb = _c.b; hasGrad = true; }
    const j = o.j ?? this.j;
    const nTri = P.length / 9;
    const w = [0, 0, 0, 0, 0, 0, 0, 0, 0], ly = [0, 0, 0];
    for (let t = 0; t < nTri; t++) {
      const k = t * 9;
      for (let v = 0; v < 3; v++) {
        const x = P[k + v * 3], y = P[k + v * 3 + 1], z = P[k + v * 3 + 2];
        w[v * 3] = e[0] * x + e[4] * y + e[8] * z + e[12];
        w[v * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
        w[v * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        ly[v] = y;
      }
      if (flip) {
        for (let q = 0; q < 3; q++) { const s = w[3 + q]; w[3 + q] = w[6 + q]; w[6 + q] = s; }
        const s = ly[1]; ly[1] = ly[2]; ly[2] = s;
      }
      const ux = w[3] - w[0], uy = w[4] - w[1], uz = w[5] - w[2], vx = w[6] - w[0], vy = w[7] - w[1], vz = w[8] - w[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const nl = Math.hypot(nx, ny, nz);
      if (nl < 1e-9) continue;
      nx /= nl; ny /= nl; nz /= nl;
      const hh = hash4(Math.round(nx * 20), Math.round(ny * 20), Math.round(nz * 20), pr);
      const f = 1 + j * (hh * 2 - 1);
      const useTop = hasTop && ny > topT;
      const r0 = useTop ? tr : br, g0 = useTop ? tg : bg, b0 = useTop ? tb : bb;
      for (let v = 0; v < 3; v++) {
        let r = r0, g = g0, b = b0;
        if (hasGrad && !useTop) { const tt = clamp01((ly[v] - gy0) / gh); r += (gr - r) * tt; g += (gg - g) * tt; b += (gb - b) * tt; }
        let ff = f;
        if (this.ao) { const s = clamp01(w[v * 3 + 1] / this.aoH); ff *= this.aoLow + (1 - this.aoLow) * s * (2 - s); }
        this.pos.push(w[v * 3], w[v * 3 + 1], w[v * 3 + 2]);
        this.col.push(r * ff, g * ff, b * ff);
      }
    }
    if (o.dbl) {
      const R = [];
      for (let t = 0; t < nTri; t++) { const k = t * 9; R.push(P[k], P[k + 1], P[k + 2], P[k + 6], P[k + 7], P[k + 8], P[k + 3], P[k + 4], P[k + 5]); }
      this._emit(R, color, { ...o, dbl: false }, gh, gy0);
    }
    return this;
  }

  // ---- primitives (local frame; base at y=0 unless noted)
  box(w, h, d, color, o) {
    const x = w / 2, z = d / 2;
    const P = [
      -x, h, -z, -x, h, z, x, h, z, -x, h, -z, x, h, z, x, h, -z,       // top
      -x, 0, z, x, 0, z, x, h, z, -x, 0, z, x, h, z, -x, h, z,          // front +z
      x, 0, -z, -x, 0, -z, -x, h, -z, x, 0, -z, -x, h, -z, x, h, -z,    // back
      x, 0, z, x, 0, -z, x, h, -z, x, 0, z, x, h, -z, x, h, z,          // right
      -x, 0, -z, -x, 0, z, -x, h, z, -x, 0, -z, -x, h, z, -x, h, -z,    // left
    ];
    if (o && o.noBack) P.splice(36, 18);          // drop the -z face (attached to a wall)
    if (o && o.bottom) P.push(-x, 0, -z, x, 0, -z, x, 0, z, -x, 0, -z, x, 0, z, -x, 0, z);
    return this._emit(P, color, o, h, 0);
  }
  // tapered box: bottom wb x db, top wt x dt, top centre offset (ox,oz)
  frustum(wb, db, wt, dt, h, color, o = {}) {
    const ox = o.ox || 0, oz = o.oz || 0;
    const bx = wb / 2, bz = db / 2, tx = wt / 2, tz = dt / 2;
    const b0 = [-bx, 0, -bz], b1 = [bx, 0, -bz], b2 = [bx, 0, bz], b3 = [-bx, 0, bz];
    const t0 = [ox - tx, h, oz - tz], t1 = [ox + tx, h, oz - tz], t2 = [ox + tx, h, oz + tz], t3 = [ox - tx, h, oz + tz];
    const P = [];
    const tri = (a, b, c) => P.push(...a, ...b, ...c);
    tri(t0, t3, t2); tri(t0, t2, t1);
    tri(b3, b2, t2); tri(b3, t2, t3);
    tri(b1, b0, t0); tri(b1, t0, t1);
    tri(b2, b1, t1); tri(b2, t1, t2);
    tri(b0, b3, t3); tri(b0, t3, t0);
    if (o.bottom) { tri(b0, b1, b2); tri(b0, b2, b3); }
    return this._emit(P, color, o, h, 0);
  }
  // general surface of revolution; profile = [[r,y],...] traversed so the outside is on the correct side (up the outer wall)
  lathe(profile, seg, color, o = {}) {
    const P = [], rot = o.rot || 0;
    let y0m = Infinity, y1m = -Infinity;
    for (const p of profile) { y0m = Math.min(y0m, p[1]); y1m = Math.max(y1m, p[1]); }
    for (let k = 0; k < profile.length - 1; k++) {
      const r0 = profile[k][0], yy0 = profile[k][1], r1 = profile[k + 1][0], yy1 = profile[k + 1][1];
      for (let i = 0; i < seg; i++) {
        const t0 = rot + (i / seg) * TAU, t1 = rot + ((i + 1) / seg) * TAU;
        const s0 = Math.sin(t0), c0 = Math.cos(t0), s1 = Math.sin(t1), c1 = Math.cos(t1);
        const A = [r0 * s0, yy0, r0 * c0], B = [r0 * s1, yy0, r0 * c1], C = [r1 * s1, yy1, r1 * c1], D = [r1 * s0, yy1, r1 * c0];
        P.push(...A, ...B, ...C, ...A, ...C, ...D);
      }
    }
    return this._emit(P, color, o, y1m - y0m, y0m);
  }
  cyl(rb, rt, h, seg, color, o = {}) {
    const pr = [];
    if (o.bottom) pr.push([0, 0]);
    pr.push([rb, 0], [rt, h]);
    if (rt > 0 && !o.open) pr.push([0, h]);
    return this.lathe(pr, seg, color, o);
  }
  // octahedron-ish gem centred at origin
  gem(r, color, o = {}) { return this.lathe([[0, -r * (o.sy ?? 1)], [r, 0], [0, r * (o.sy ?? 1)]], o.seg ?? 4, color, o); }
  cone(r, h, seg, color, o = {}) { return this.lathe(o.bottom ? [[0, 0], [r, 0], [0, h]] : [[r, 0], [0, h]], seg, color, o); }
  // lumpy sphere centred at origin
  blob(r, color, o = {}) {
    const a = ico(o.detail ?? 1), lump = o.lump ?? 0.2, sx = o.sx ?? 1, sy = o.sy ?? 1, sz = o.sz ?? 1;
    const seed = Math.floor(this.rand() * 1e6);
    const P = new Array(a.length);
    const dv = new Map();
    for (let i = 0; i < a.length; i += 3) {
      const x = a[i], y = a[i + 1], z = a[i + 2];
      const key = Math.round(x * 500) * 73856093 ^ Math.round(y * 500) * 19349663 ^ Math.round(z * 500) * 83492791;
      let d = dv.get(key);
      if (d === undefined) { d = 1 + lump * (hash4(Math.round(x * 500), Math.round(y * 500), Math.round(z * 500), seed) * 2 - 1); dv.set(key, d); }
      P[i] = x * d * r * sx; P[i + 1] = y * d * r * sy; P[i + 2] = z * d * r * sz;
    }
    return this._emit(P, color, o, 2 * r * sy, -r * sy);
  }
  // polygon in the XY plane extruded along Z (centred), pts = [[x,y],...]
  extrude(pts, depth, color, o = {}) {
    const sh = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])));
    const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 1, steps: 1 });
    const a = g.attributes.position.array, P = new Array(a.length);
    let ymax = 0, ymin = 0;
    for (let i = 0; i < a.length; i += 3) { P[i] = a[i]; P[i + 1] = a[i + 1]; P[i + 2] = a[i + 2] - depth / 2; ymax = Math.max(ymax, a[i + 1]); ymin = Math.min(ymin, a[i + 1]); }
    g.dispose();
    return this._emit(P, color, o, ymax - ymin, ymin);
  }
  tri(a, b, c, color, o = {}) { return this._emit([...a, ...b, ...c], color, o, 0, 0); }
  quad(a, b, c, d, color, o = {}) { return this._emit([...a, ...b, ...c, ...a, ...c, ...d], color, o, o.gh ?? 0, o.gy0 ?? 0); }
  // thin prism: quad a,b,c,d (CCW seen from outside) pushed inward by thick along its normal
  slab(a, b, c, d, thick, color, o = {}) {
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]];
    const l = Math.hypot(...n) || 1; n = n.map((v) => (-v / l) * thick);
    const a2 = [a[0] + n[0], a[1] + n[1], a[2] + n[2]], b2 = [b[0] + n[0], b[1] + n[1], b[2] + n[2]], c2 = [c[0] + n[0], c[1] + n[1], c[2] + n[2]], d2 = [d[0] + n[0], d[1] + n[1], d[2] + n[2]];
    const P = [];
    const T = (p, q, r) => P.push(...p, ...q, ...r);
    T(a, b, c); T(a, c, d);
    T(b, a, a2); T(b, a2, b2);
    T(c, b, b2); T(c, b2, c2);
    T(d, c, c2); T(d, c2, d2);
    T(a, d, d2); T(a, d2, a2);
    return this._emit(P, color, o, 0, 0);
  }
  // run fn in a frame at (x,y,z) whose local +Y points along (nx,ny,nz)
  orient(x, y, z, nx, ny, nz, fn) {
    this.push(); this.move(x, y, z);
    _d.set(nx, ny, nz).normalize(); _Q.setFromUnitVectors(_Y, _d);
    this.m.multiply(_R.makeRotationFromQuaternion(_Q));
    fn(); this.pop(); return this;
  }
  // prism with per-vertex top heights (hs.length = seg) - jagged/angled tops for basalt, broken columns
  prism(r, hs, color, o = {}) {
    const seg = hs.length, P = [], rot = o.rot || 0;
    let hm = 0; for (const h of hs) hm += h; hm /= seg;
    const pt = (i) => { const a = rot + (i / seg) * TAU; return [r * Math.sin(a), r * Math.cos(a)]; };
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg, a = pt(i), b = pt(j);
      P.push(a[0], 0, a[1], b[0], 0, b[1], b[0], hs[j], b[1], a[0], 0, a[1], b[0], hs[j], b[1], a[0], hs[i], a[1]);
      P.push(a[0], hs[i], a[1], b[0], hs[j], b[1], 0, hm + (o.dome || 0), 0);
    }
    return this._emit(P, color, o, Math.max(...hs), 0);
  }
  // tapered limb between two points (in current local frame)
  limb(a, b, r0, r1, seg, color, o = {}) {
    _p0.set(a[0], a[1], a[2]); _d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = _d.length(); if (len < 1e-6) return this;
    _d.multiplyScalar(1 / len); _Q.setFromUnitVectors(_Y, _d);
    this.push(); this.m.multiply(new THREE.Matrix4().compose(_p0, _Q, _one));
    this.cyl(r0, r1, len, seg, color, o);
    this.pop(); return this;
  }
  // build the result
  finish() {
    const n = this.pos.length / 9;
    if (!n) return null;
    const pos = new Float32Array(this.pos), col = new Float32Array(this.col), nor = new Float32Array(pos.length);
    for (let i = 0; i < pos.length; i += 9) {
      const ux = pos[i + 3] - pos[i], uy = pos[i + 4] - pos[i + 1], uz = pos[i + 5] - pos[i + 2];
      const vx = pos[i + 6] - pos[i], vy = pos[i + 7] - pos[i + 1], vz = pos[i + 8] - pos[i + 2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      for (let v = 0; v < 3; v++) { nor[i + v * 3] = nx; nor[i + v * 3 + 1] = ny; nor[i + v * 3 + 2] = nz; }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
}

// ---------------------------------------------------------------- prop registry / engine
export const registry = {};
export function def(type, meta, fn) {
  registry[type] = { meta: { name: type, footprint: [1, 1], height: 1, variants: 1, biome: 'any', solid: true, hasGlow: false, hasLights: false, ...meta }, fn };
}
const cache = new Map();

export function buildProp(type, variant) {
  const d = registry[type];
  if (!d) throw new Error('unknown prop type ' + type);
  const seed = (hashStr(type) + Math.imul(variant + 1, 7919)) >>> 0;
  const lights = [];
  const L = new Builder(seed ^ 0x1111), G = new Builder(seed ^ 0x2222, { ao: false, j: 0.03 });
  const rnd = mulberry32(seed);
  const c = {
    L, G, v: variant, type, lights,
    r: rnd, rr: (a, b) => a + (b - a) * rnd(), ri: (n) => Math.floor(rnd() * n), pick: (arr) => arr[Math.floor(rnd() * arr.length)],
    sgn: () => (rnd() < 0.5 ? -1 : 1),
    light(x, y, z, color, intensity = 1, distance = 8) { if (lights.length < 2) lights.push({ x, y, z, color, intensity, distance }); },
    orient(x, y, z, nx, ny, nz, fn) {
      L.push(); G.push(); L.move(x, y, z); G.move(x, y, z);
      _d.set(nx, ny, nz).normalize(); _Q.setFromUnitVectors(_Y, _d); _R.makeRotationFromQuaternion(_Q);
      L.m.multiply(_R); G.m.multiply(_R); fn(); L.pop(); G.pop();
    },
    // run fn with the same transform on both builders
    at(x, y, z, a, fn) {
      if (typeof a === 'function') { fn = a; a = 0; }
      L.push(); G.push();
      L.move(x, y, z); G.move(x, y, z);
      if (Array.isArray(a)) { L.rot(a[0], a[1], a[2]); G.rot(a[0], a[1], a[2]); } else if (a) { L.rotY(a); G.rotY(a); }
      fn(); L.pop(); G.pop();
    },
    // light position helper in current space is not tracked; give absolute coordinates.
  };
  d.fn(c);
  const lit = L.finish() || new THREE.BufferGeometry();
  const glow = G.finish();
  let h = 0, rad = 0;
  const pa = lit.attributes.position;
  if (pa) for (let i = 0; i < pa.count; i++) { h = Math.max(h, pa.getY(i)); rad = Math.max(rad, Math.hypot(pa.getX(i), pa.getZ(i))); }
  if (glow) { const ga = glow.attributes.position; for (let i = 0; i < ga.count; i++) { h = Math.max(h, ga.getY(i)); rad = Math.max(rad, Math.hypot(ga.getX(i), ga.getZ(i))); } }
  return { lit, glow, lights, height: h, radius: rad };
}
export function getCached(type, variant) {
  const k = type + '#' + variant;
  let r = cache.get(k);
  if (!r) { r = buildProp(type, variant); cache.set(k, r); }
  return r;
}

// ---------------------------------------------------------------- shared glow helpers
// layered flame: orange body with bright yellow-white base gradient
export function flame(G, x, y, z, r, h, o = {}) {
  const outer = o.outer ?? 0xff7a1a, core = o.core ?? 0xffe9a0;
  G.at(x, y, z, () => {
    G.cone(r, h, o.seg ?? 5, core, { grad: outer, j: 0.02 });
    // inverted nub below for a teardrop base
    G.lathe([[0, -r * 0.55], [r * 0.7, r * 0.2], [r, 0]], o.seg ?? 5, core, { j: 0.02 });
  });
}
