// Wickhollow — procedural low-poly environment props.
// Every prop is ONE merged, non-indexed BufferGeometry (position, normal, color) with its base at y=0,
// centred on the origin, facing +Z. Glowing parts are returned as a separate merged geometry whose
// `color` attribute holds the (possibly >1, HDR) emissive colour.
import * as THREE from 'three';

// ---------------------------------------------------------------------------------------------
// utilities
// ---------------------------------------------------------------------------------------------
const PI = Math.PI, TAU = PI * 2;
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function strHash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
// deterministic hash of a 3D position -> [0,1)  (used so duplicated vertices of a shape displace identically)
function phash(x, y, z, seed = 0) {
  const xi = Math.round(x * 1000), yi = Math.round(y * 1000), zi = Math.round(z * 1000);
  let h = Math.imul(xi, 374761393) ^ Math.imul(yi, 668265263) ^ Math.imul(zi, 2147483647) ^ Math.imul(seed + 1, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const BRIGHT = 1.25; // global albedo lift: the game is dark, props must stay readable
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

const _col = new THREE.Color();
function lin(hex) { _col.setHex(hex); return [_col.r, _col.g, _col.b]; } // sRGB hex -> linear rgb

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
function makeMatrix(o) {
  const m = new THREE.Matrix4();
  const p = o.p || [0, 0, 0];
  const r = o.r || [0, 0, 0];
  const s = o.s === undefined ? [1, 1, 1] : (typeof o.s === 'number' ? [o.s, o.s, o.s] : o.s);
  _e.set(r[0], r[1], r[2], o.ro || 'XYZ');
  _q.setFromEuler(_e);
  m.compose(_p.set(p[0], p[1], p[2]), _q, _s.set(s[0], s[1], s[2]));
  return m;
}

// ---------------------------------------------------------------------------------------------
// geometry builder: accumulates transformed, vertex-coloured triangles
// ---------------------------------------------------------------------------------------------
class Builder {
  constructor(rand, glow = false) {
    this.R = rand; this.glow = glow; this.parts = []; this.stack = [new THREE.Matrix4()];
  }
  get M() { return this.stack[this.stack.length - 1]; }
  group(o, fn) { this.stack.push(this.M.clone().multiply(makeMatrix(o))); fn(); this.stack.pop(); }
  // core: add any geometry. o: p r s ro (transform), jit (per-face colour jitter), grad [bottomMul, topMul],
  // mul (brightness), col2 (top colour for gradient), jag (vertex displacement), flat (keep normals of source)
  add(geo, color, o = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    const pos = g.attributes.position;
    const n = pos.count;
    const m = this.M.clone().multiply(makeMatrix(o));
    const flip = m.determinant() < 0;
    const arr = new Float32Array(n * 3);
    let ymin = Infinity, ymax = -Infinity;
    const jag = o.jag || 0, jseed = o.jseed || 0;
    for (let i = 0; i < n; i++) {
      _v.fromBufferAttribute(pos, i);
      if (jag) {
        const h1 = phash(_v.x, _v.y, _v.z, jseed), h2 = phash(_v.x, _v.y, _v.z, jseed + 7), h3 = phash(_v.x, _v.y, _v.z, jseed + 13);
        _v.x += (h1 - 0.5) * jag; _v.y += (h2 - 0.5) * jag * (o.jagY ?? 1); _v.z += (h3 - 0.5) * jag;
      }
      _v.applyMatrix4(m);
      arr[i * 3] = _v.x; arr[i * 3 + 1] = _v.y; arr[i * 3 + 2] = _v.z;
      if (_v.y < ymin) ymin = _v.y; if (_v.y > ymax) ymax = _v.y;
    }
    if (flip) for (let i = 0; i < n; i += 3) for (let k = 0; k < 3; k++) { const t = arr[(i + 1) * 3 + k]; arr[(i + 1) * 3 + k] = arr[(i + 2) * 3 + k]; arr[(i + 2) * 3 + k] = t; }
    const c0 = lin(color), c1 = o.col2 !== undefined ? lin(o.col2) : c0;
    const mul = o.mul ?? 1, jit = o.jit ?? (this.glow ? 0 : 0.12);
    const grad = o.grad || [1, 1];
    const cols = new Float32Array(n * 3);
    const span = Math.max(1e-4, ymax - ymin);
    for (let i = 0; i < n; i += 3) {
      const j = 1 + (this.R() - 0.5) * 2 * jit;
      for (let k = 0; k < 3; k++) {
        const vi = i + k;
        const t = (arr[vi * 3 + 1] - ymin) / span;
        const gm = lerp(grad[0], grad[1], t) * mul * j;
        cols[vi * 3] = lerp(c0[0], c1[0], t) * gm;
        cols[vi * 3 + 1] = lerp(c0[1], c1[1], t) * gm;
        cols[vi * 3 + 2] = lerp(c0[2], c1[2], t) * gm;
      }
    }
    this.parts.push({ pos: arr, col: cols });
    return this;
  }
  // primitives (base-pivot unless noted)
  box(w, h, d, c, o = {}) { return this.add(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), c, o); }
  cbox(w, h, d, c, o = {}) { return this.add(new THREE.BoxGeometry(w, h, d), c, o); }
  cyl(rt, rb, h, seg, c, o = {}) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg, o.hseg || 1, !!o.open).translate(0, h / 2, 0), c, o); }
  cone(r, h, seg, c, o = {}) { return this.add(new THREE.ConeGeometry(r, h, seg, 1, !!o.open).translate(0, h / 2, 0), c, o); }
  ico(r, det, c, o = {}) { return this.add(new THREE.IcosahedronGeometry(r, det), c, o); }
  dodec(r, c, o = {}) { return this.add(new THREE.DodecahedronGeometry(r, 0), c, o); }
  sphere(r, ws, hs, c, o = {}) { return this.add(new THREE.SphereGeometry(r, ws, hs), c, o); }
  torus(R, r, rs, ts, c, o = {}) { return this.add(new THREE.TorusGeometry(R, r, rs, ts, o.arc ?? TAU), c, o); }
  lathe(pts, seg, c, o = {}) { return this.add(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(Math.max(0, x), y)), seg, o.phi ?? 0, o.arc ?? TAU), c, o); }
  extrude(shape, depth, c, o = {}) {
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: o.cseg || 4 });
    g.translate(0, 0, -depth / 2);
    return this.add(g, c, o);
  }
  disc(r, seg, c, o = {}) { return this.add(new THREE.CircleGeometry(r, seg).rotateX(-PI / 2), c, o); }
  limb(pts, radii, sides, c, o = {}) { return this.add(limbGeometry(pts, radii, sides, o.cap !== false), c, o); }
  ribbon(pts, widths, side, c, o = {}) { return this.add(ribbonGeometry(pts, widths, side), c, o); }
  poly(pts2d, y, c, o = {}) { // flat polygon in XZ at height y (facing up)
    const sh = new THREE.Shape(pts2d.map(([x, z]) => new THREE.Vector2(x, -z)));
    const g = new THREE.ShapeGeometry(sh).rotateX(-PI / 2).translate(0, y, 0);
    return this.add(g, c, o);
  }
  build(opts = {}) {
    let total = 0; for (const p of this.parts) total += p.pos.length;
    const pos = new Float32Array(total), col = new Float32Array(total);
    let off = 0;
    for (const p of this.parts) { pos.set(p.pos, off); col.set(p.col, off); off += p.pos.length; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.computeVertexNormals(); // non-indexed -> flat facets
    const nrm = g.attributes.normal.array;
    if (!this.glow) {
      const ao = opts.ao ?? 0.45, aoH = opts.aoH ?? 1.0, top = opts.top, bright = BRIGHT * (opts.bright ?? 1);
      const tc = top ? lin(top.col) : null;
      for (let i = 0; i < pos.length; i += 3) {
        const y = pos[i + 1];
        let f = lerp(ao, 1, smooth(-0.05, aoH, y));
        // gentle sky/up lighting bias so tops read from the iso camera
        f *= 0.92 + 0.08 * nrm[i + 1];
        if (tc && nrm[i + 1] > top.thr) {
          const a = top.amt * smooth(top.thr, 1, nrm[i + 1]) * (top.minY !== undefined ? smooth(top.minY, top.minY + 0.3, y) : 1);
          col[i] = lerp(col[i], tc[0], a); col[i + 1] = lerp(col[i + 1], tc[1], a); col[i + 2] = lerp(col[i + 2], tc[2], a);
        }
        f *= bright;
        col[i] *= f; col[i + 1] *= f; col[i + 2] *= f;
      }
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
  get empty() { return this.parts.length === 0; }
}

// tapered tube through points (Vector3 or [x,y,z]) with per-point radii; parallel-transport frames
function limbGeometry(points, radii, sides, cap = true) {
  const P = points.map(p => (Array.isArray(p) ? new THREE.Vector3(p[0], p[1], p[2]) : p.clone()));
  const n = P.length;
  const pos = [], idx = [];
  let normal = null;
  const T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    if (i === 0) T.subVectors(P[1], P[0]); else if (i === n - 1) T.subVectors(P[n - 1], P[n - 2]); else T.subVectors(P[i + 1], P[i - 1]);
    T.normalize();
    if (!normal) {
      normal = Math.abs(T.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      normal.sub(T.clone().multiplyScalar(normal.dot(T))).normalize();
    } else {
      normal.sub(T.clone().multiplyScalar(normal.dot(T))).normalize();
    }
    N.copy(normal); B.crossVectors(T, N).normalize();
    const r = radii[i] ?? radii[radii.length - 1];
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU;
      pos.push(P[i].x + (N.x * Math.cos(a) + B.x * Math.sin(a)) * r, P[i].y + (N.y * Math.cos(a) + B.y * Math.sin(a)) * r, P[i].z + (N.z * Math.cos(a) + B.z * Math.sin(a)) * r);
    }
  }
  for (let i = 0; i < n - 1; i++) for (let s = 0; s < sides; s++) {
    const a = i * sides + s, b = i * sides + ((s + 1) % sides), c = (i + 1) * sides + s, d = (i + 1) * sides + ((s + 1) % sides);
    idx.push(a, c, b, b, c, d);
  }
  if (cap) {
    // end caps (fan to centre)
    const c0 = pos.length / 3; pos.push(P[0].x, P[0].y, P[0].z);
    for (let s = 0; s < sides; s++) idx.push(c0, s, (s + 1) % sides);
    const c1 = pos.length / 3; pos.push(P[n - 1].x, P[n - 1].y, P[n - 1].z);
    const base = (n - 1) * sides;
    for (let s = 0; s < sides; s++) idx.push(c1, base + ((s + 1) % sides), base + s);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}
// double-sided ribbon along points; `side` = direction of width (vector [x,y,z])
function ribbonGeometry(points, widths, side) {
  const P = points.map(p => (Array.isArray(p) ? new THREE.Vector3(p[0], p[1], p[2]) : p));
  const S = new THREE.Vector3(side[0], side[1], side[2]).normalize();
  const pos = [], idx = [];
  P.forEach((p, i) => {
    const w = (widths[i] ?? widths[widths.length - 1]) / 2;
    pos.push(p.x - S.x * w, p.y - S.y * w, p.z - S.z * w, p.x + S.x * w, p.y + S.y * w, p.z + S.z * w);
  });
  for (let i = 0; i < P.length - 1; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    idx.push(a, b, c, b, d, c, a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}
function shapeFrom(pts) { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; }

// ---------------------------------------------------------------------------------------------
// palette (sRGB hex; converted to linear when baked)
// ---------------------------------------------------------------------------------------------
const C = {
  stone: 0x7b776f, stoneD: 0x5a5650, stoneL: 0x9a958a, mortar: 0x3e3a36,
  timber: 0x4a3424, timberD: 0x352519, wood: 0x6b4a30, woodL: 0x8a6a48, woodG: 0x5e5850, woodGL: 0x7a7266,
  plaster: 0xb8a888, roof: 0x4a3b36, slate: 0x3e3c44, iron: 0x3a3836, ironL: 0x58554f, rust: 0x5a3a28,
  gold: 0xb08a3a, brass: 0x9a7a40, cloth: 0x6e2a26, straw: 0x9a8455, strawD: 0x6e5e3c,
  bone: 0xc8bea4, ash: 0x8a8782, ashD: 0x5c5a57, deadwood: 0x4e4640, deadwoodL: 0x6a625a,
  moss: 0x4a5a30, mossD: 0x34402a, mud: 0x3a3226, willow: 0x48523a, reed: 0x6a6a40,
  basalt: 0x34302e, basaltL: 0x4a4542, brick: 0x7a3e2c, brickD: 0x55291e, marble: 0xb0aca2, marbleD: 0x8a867e,
  silk: 0xd6d0c0,
  fire: 0xff8a2a, flame: 0xffb347, ember: 0xff6a1a, flameCore: 0xffe2a0,
};

// ---------------------------------------------------------------------------------------------
// shared sub-builders
// ---------------------------------------------------------------------------------------------

// flame: twisted teardrop lathe, base at y=0 (local), height h, radius r
function flameGeometry(r, h, seed = 1, twist = 1.2, seg = 7) {
  const pts = [];
  const N = 7;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const rr = r * Math.pow(Math.sin(Math.min(1, t * 1.25) * PI * 0.5 + 0.0001), 0.6) * Math.pow(1 - t, 0.9) * 1.25;
    pts.push(new THREE.Vector2(i === 0 ? 0 : (i === N ? 0 : rr), t * h));
  }
  const g = new THREE.LatheGeometry(pts, seg).toNonIndexed();
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const t = y / h;
    const j = 1 + (phash(x, y, z, seed) - 0.5) * 0.5 * t;
    x *= j; z *= j;
    const a = twist * t;
    const ca = Math.cos(a), sa = Math.sin(a);
    // lean tip a little
    p.setXYZ(i, x * ca - z * sa + Math.sin(seed) * 0.15 * r * t * t, y, x * sa + z * ca + Math.cos(seed) * 0.15 * r * t * t);
  }
  return g;
}
function addFlame(gb, x, y, z, r, h, seed = 1, layers = 3, scale = 1) {
  const L = [
    [C.ember, 1.6, 1.0, 1.0],
    [C.flame, 2.2, 0.68, 0.8],
    [C.flameCore, 3.0, 0.38, 0.55],
  ];
  for (let i = 0; i < layers; i++) {
    const [c, k, rs, hs] = L[i];
    gb.add(flameGeometry(r * rs * scale, h * hs * scale, seed + i * 3), c, { p: [x, y, z], mul: k, grad: [1.15, 0.7] });
  }
}
// hanging/standing lantern: iron frame (body) + glowing panes (glow), base at local y=0, height ~h
function lantern(b, gb, x, y, z, h = 0.5, o = {}) {
  const w = h * 0.55;
  b.group({ p: [x, y, z], r: o.r || [0, 0, 0] }, () => {
    b.cyl(w * 0.62, w * 0.5, h * 0.12, 6, C.iron);
    b.cone(w * 0.75, h * 0.3, 6, C.iron, { p: [0, h * 0.82, 0] });
    b.cyl(w * 0.12, w * 0.12, h * 0.16, 5, C.iron, { p: [0, h * 1.1, 0] });
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + PI / 4;
      b.box(0.035 * h * 2, h * 0.72, 0.035 * h * 2, C.iron, { p: [Math.cos(a) * w * 0.52, h * 0.1, Math.sin(a) * w * 0.52] });
    }
  });
  gb.group({ p: [x, y, z], r: o.r || [0, 0, 0] }, () => {
    gb.cyl(w * 0.45, w * 0.45, h * 0.7, 6, o.col || C.flame, { p: [0, h * 0.11, 0], mul: o.k || 2.2, grad: [1.2, 0.8] });
  });
}

// ---------------------------------------------------------------------------------------------
// prop definitions. each: (b, gb, v, R) => meta  (b=body builder, gb=glow builder, v=variant 0..3, R=rand)
// meta: { radius, height, light?, glowColor?, ao?, aoH?, top? }
// ---------------------------------------------------------------------------------------------
const DEFS = {};

// =============================================================================================
// TOWN
// =============================================================================================
const WIN = 0xffb347;
// one timber-framed face, local frame: face plane z=0 facing +z, spanning x in [-len/2,len/2], y in [y0,y0+h]
function frameFace(b, gb, R, len, h, y0, o) {
  const T = o.timber;
  b.box(0.2, h, 0.12, T, { p: [-len / 2 + 0.1, y0, 0.02] });
  b.box(0.2, h, 0.12, T, { p: [len / 2 - 0.1, y0, 0.02] });
  b.box(len, 0.16, 0.1, T, { p: [0, y0, 0.03] });
  b.box(len, 0.16, 0.1, T, { p: [0, y0 + h - 0.16, 0.03] });
  const nPan = Math.max(2, Math.round(len / 1.25));
  const pw = len / nPan;
  for (let i = 1; i < nPan; i++) b.box(0.13, h, 0.08, T, { p: [-len / 2 + i * pw, y0, 0.03] });
  for (let i = 0; i < nPan; i++) {
    const cx = -len / 2 + (i + 0.5) * pw;
    const isDoor = o.door !== undefined && Math.abs(cx - o.door) < pw * 0.5;
    if (isDoor) {
      b.box(0.95, 1.65, 0.16, T, { p: [cx, y0, 0.04] });
      b.box(0.8, 1.55, 0.18, 0x3a2616, { p: [cx, y0, 0.05], jit: 0.05 });
      b.box(0.08, 0.08, 0.1, C.iron, { p: [cx + 0.25, y0 + 0.8, 0.14] });
      b.box(1.1, 0.12, 0.5, C.stoneD, { p: [cx, y0 - 0.12, 0.25] });
      continue;
    }
    const r = R();
    if (r < o.winP) {
      const wy = y0 + h * 0.42, ww = Math.min(0.7, pw * 0.55), wh = Math.min(0.8, h * 0.4);
      b.box(ww + 0.16, wh + 0.16, 0.1, T, { p: [cx, wy - 0.08, 0.0] });
      const lit = R() < o.litP;
      if (lit) {
        gb.box(ww, wh, 0.04, WIN, { p: [cx, wy, 0.07], mul: 1.6 + R() * 0.8, grad: [1.2, 0.85] });
        b.box(0.05, wh, 0.05, T, { p: [cx, wy, 0.1] });
        b.box(ww, 0.05, 0.05, T, { p: [cx, wy + wh * 0.5, 0.1] });
      } else {
        b.box(ww, wh, 0.07, 0x1c1814, { p: [cx, wy, 0.05], jit: 0 });
        // shutter
        b.box(ww * 0.5, wh, 0.05, o.shutter, { p: [cx - ww * 0.75, wy, 0.06], r: [0, 0.5, 0] });
      }
      b.box(ww + 0.25, 0.08, 0.16, T, { p: [cx, wy - 0.12, 0.06] });
    } else if (r < o.winP + 0.35) {
      // diagonal brace
      const a = Math.atan2(h, pw) * (R() < 0.5 ? 1 : -1);
      const L = Math.hypot(h, pw) * 0.92;
      b.cbox(0.12, L, 0.07, T, { p: [cx, y0 + h / 2, 0.03], r: [0, 0, PI / 2 - a] });
    } else {
      b.box(pw, 0.12, 0.07, T, { p: [cx, y0 + h * 0.5, 0.03] });
    }
  }
}
// gable roof with ridge along local X. returns nothing. y = eave height, W length, D depth (walls), H rise
function gableRoof(b, W, D, y, H, col, o = {}) {
  const over = o.over ?? 0.35, t = 0.16;
  const hd = D / 2;
  const a = Math.atan2(H, hd);
  const L = Math.hypot(hd, H) + over;
  const rows = o.rows ?? 4;
  for (const sgn of [1, -1]) {
    for (let r = 0; r < rows; r++) {
      const s0 = (r / rows) * L, s1 = ((r + 1) / rows) * L + 0.06;
      const sm = (s0 + s1) / 2, len = s1 - s0;
      const off = (rows - 1 - r) * 0.055 + t / 2;
      const zc = sm * Math.cos(a) + off * Math.sin(a);
      const yc = y + H - sm * Math.sin(a) + off * Math.cos(a);
      b.cbox(W + over * 2, t, len, col, { p: [0, yc, sgn * zc], r: [sgn * a, 0, 0], mul: (r % 2 ? 0.86 : 1.04) - r * 0.03, jit: 0.1 });
    }
  }
  // ridge beam
  b.cbox(W + over * 2 + 0.1, 0.16, 0.22, C.timberD, { p: [0, y + H + 0.17, 0], r: [PI / 4, 0, 0] });
  // gable walls
  const tri = shapeFrom([[-hd, 0], [hd, 0], [0, H]]);
  b.extrude(tri, W, o.gable ?? C.plaster, { p: [0, y, 0], r: [0, PI / 2, 0] });
  // gable end beams
  for (const sx of [1, -1]) {
    b.cbox(0.12, H, 0.1, o.timber ?? C.timber, { p: [sx * (W / 2 + 0.03), y + H / 2, 0], r: [0, 0, 0] });
    b.cbox(0.1, 0.12, D * 0.9, o.timber ?? C.timber, { p: [sx * (W / 2 + 0.03), y + H * 0.35, 0] });
  }
}
function houseBlock(b, gb, R, cfg) {
  const { w, d, floors, roofH, pal } = cfg;
  const jetty = cfg.jetty ?? 0.22;
  b.group({ p: [cfg.x || 0, 0, cfg.z || 0], r: [0, cfg.rot || 0, 0] }, () => {
    const fh = cfg.found ?? 0.45;
    b.box(w + 0.2, fh, d + 0.2, C.stoneD, { jit: 0.2 });
    // a few foundation stones
    for (let i = 0; i < 6; i++) b.cbox(0.5 + R() * 0.4, 0.3, 0.25, C.stone, { p: [(R() - 0.5) * w, fh * 0.5, (R() < 0.5 ? -1 : 1) * (d / 2 + 0.1)], r: [0, (R() - 0.5) * 0.2, 0] });
    let y = fh;
    floors.forEach((h, fi) => {
      const ww = w + (fi ? 0.0 : 0), dd = d + (fi ? jetty * 2 : 0);
      b.box(ww, h, dd, pal.plaster, { p: [0, y, 0], jit: 0.06 });
      if (fi) b.box(ww + 0.1, 0.2, dd + 0.1, pal.timber, { p: [0, y - 0.05, 0] });
      const faceO = { timber: pal.timber, winP: fi ? 0.55 : 0.45, litP: cfg.litP ?? 0.65, shutter: pal.shutter };
      const faces = [
        [0, dd / 2, 0, ww, cfg.doorFace === 0 && fi === 0 ? cfg.doorX ?? 0 : undefined],
        [0, -dd / 2, PI, ww, cfg.doorFace === 2 && fi === 0 ? cfg.doorX ?? 0 : undefined],
        [ww / 2, 0, PI / 2, dd, cfg.doorFace === 1 && fi === 0 ? cfg.doorX ?? 0 : undefined],
        [-ww / 2, 0, -PI / 2, dd, undefined],
      ];
      for (const [fx, fz, fr, len, door] of faces) {
        if (cfg.skipFace && cfg.skipFace(fx, fz, fi)) continue;
        b.group({ p: [fx, 0, fz], r: [0, fr, 0] }, () => frameFace(b, gb, R, len, h, y, { ...faceO, door }));
      }
      y += h;
    });
    const dTop = d + (floors.length > 1 ? jetty * 2 : 0);
    gableRoof(b, w, dTop, y, roofH, pal.roof, { gable: pal.plaster, timber: pal.timber, over: 0.4 });
    if (cfg.chimney) {
      const [cx, cz] = cfg.chimney;
      b.box(0.65, y + roofH + 0.4, 0.65, C.stone, { p: [cx, 0, cz], jit: 0.2 });
      b.box(0.8, 0.18, 0.8, C.stoneD, { p: [cx, y + roofH + 0.4, cz] });
      gb.box(0.3, 0.05, 0.3, C.ember, { p: [cx, y + roofH + 0.56, cz], mul: 0.8 });
    }
  });
}
DEFS.house = (b, gb, v, R) => {
  const pals = [
    { plaster: 0xbcaa8a, timber: 0x46301f, roof: 0x8e6a54, shutter: 0x4a5a46 },
    { plaster: 0xaea08a, timber: 0x4a3322, roof: 0x76748a, shutter: 0x5a3a30 },
    { plaster: 0xc2b08e, timber: 0x3e2b1e, roof: 0x957250, shutter: 0x3e4c58 },
    { plaster: 0xa49a8a, timber: 0x4e3a28, roof: 0x82706a, shutter: 0x5a4c38 },
  ];
  const pal = pals[v];
  if (v === 0) {
    houseBlock(b, gb, R, { w: 5.6, d: 4.0, floors: [2.0, 1.8], roofH: 2.3, pal, doorFace: 0, doorX: -0.9, chimney: [1.9, -0.9] });
  } else if (v === 1) {
    houseBlock(b, gb, R, { w: 4.6, d: 5.6, floors: [2.3], roofH: 3.2, pal, rot: -PI / 2, doorFace: 1, doorX: 0, chimney: [-1.0, 1.3], litP: 0.8 });
    // little porch lantern
    lantern(b, gb, 1.0, 1.85, 2.55, 0.4);
    b.box(0.08, 0.08, 0.4, C.iron, { p: [1.0, 2.35, 2.3] });
  } else if (v === 2) {
    houseBlock(b, gb, R, { w: 5.8, d: 3.2, z: -0.8, floors: [2.0, 1.7], roofH: 2.1, pal, doorFace: 2, chimney: [-2.0, -0.5], skipFace: (fx, fz) => false });
    houseBlock(b, gb, R, { w: 2.4, d: 2.6, x: 1.4, z: 1.2, floors: [2.0], roofH: 1.9, pal, rot: -PI / 2, doorFace: 1, doorX: 0, found: 0.4 });
  } else {
    houseBlock(b, gb, R, { w: 4.4, d: 4.2, x: -0.6, floors: [2.0, 1.9], roofH: 2.6, pal, doorFace: 0, doorX: 0.6, chimney: [-1.4, 0.8] });
    // lean-to shed
    b.group({ p: [2.35, 0, 0] }, () => {
      for (const z of [-1.8, 1.8]) b.box(0.18, 2.0, 0.18, pal.timber, { p: [0.9, 0, z] });
      b.cbox(1.6, 0.12, 4.2, pal.roof, { p: [0.25, 2.15, 0], r: [0, 0, -0.45], ro: 'XYZ' });
      b.box(1.3, 0.6, 1.2, C.wood, { p: [0.3, 0, 1.0] });
      b.cyl(0.35, 0.35, 0.9, 7, C.wood, { p: [0.4, 0, -0.6] });
      b.cyl(0.32, 0.32, 0.9, 7, C.wood, { p: [0.3, 0, -1.4] });
    });
  }
  return { radius: 3.4, height: v === 1 ? 6.4 : 6.6, ao: 0.5, aoH: 1.4, glowColor: WIN };
};

DEFS.town_wall = (b, gb, v, R) => {
  const H = 2.6 + (v === 2 ? 0.3 : 0), T = 1.0;
  b.box(2.0, H, T, C.mortar, { jit: 0.05 });
  // stone courses on both faces
  const rows = 5;
  for (const sz of [1, -1]) {
    for (let r = 0; r < rows; r++) {
      const rh = H / rows;
      let x = -1 + (r % 2 ? 0.0 : -0.35);
      while (x < 1) {
        const len = 0.55 + R() * 0.4;
        const x0 = Math.max(-1, x), x1 = Math.min(1, x + len);
        if (x1 - x0 > 0.12) b.cbox(x1 - x0 - 0.05, rh - 0.06, 0.12, R() < 0.15 ? C.stoneD : C.stone, { p: [(x0 + x1) / 2, r * rh + rh / 2, sz * (T / 2 + 0.03)], mul: 0.85 + R() * 0.3 });
        x += len;
      }
    }
  }
  // walkway cap + crenellations (merlons on outer -z side)
  b.box(2.0, 0.18, T + 0.25, C.stoneL, { p: [0, H, 0] });
  if (v !== 3) {
    b.box(0.8, 0.7, 0.35, C.stone, { p: [-0.5, H + 0.18, -T / 2 + 0.05], jit: 0.2 });
    b.box(0.8, 0.7, 0.35, C.stone, { p: [0.55, H + 0.18, -T / 2 + 0.05], jit: 0.2, s: [1, v === 1 ? 0.6 : 1, 1] });
  } else {
    // broken top
    b.box(0.9, 0.5, 0.35, C.stone, { p: [-0.4, H + 0.18, -T / 2 + 0.05], r: [0, 0, 0.1] });
    b.ico(0.3, 0, C.stone, { p: [0.6, H + 0.25, 0.1], jag: 0.1 });
  }
  // moss/grime streaks & rubble
  if (v === 1 || v === 2) b.ico(0.28, 0, C.stoneD, { p: [0.3 - v * 0.4, 0.12, 0.7], jag: 0.12, s: [1, 0.6, 1] });
  return { radius: 1.0, height: H + 0.9, ao: 0.55, aoH: 1.5, top: { col: 0x8a8680, amt: 0.25, thr: 0.8 } };
};

DEFS.gate = (b, gb, v, R) => {
  const TW = 2.3, TX = 3.0, TH = 6.6;
  for (const sx of [-1, 1]) {
    b.group({ p: [sx * TX, 0, 0] }, () => {
      b.box(TW + 0.4, 0.6, TW + 0.4, C.stoneD, { jit: 0.2 });
      b.box(TW, TH, TW, C.stone, { jit: 0.1, grad: [0.85, 1.05] });
      // stone courses
      for (let r = 1; r < 7; r++) b.box(TW + 0.06, 0.08, TW + 0.06, C.mortar, { p: [0, r * (TH / 7), 0] });
      // corbelled top
      b.box(TW + 0.5, 0.35, TW + 0.5, C.stoneL, { p: [0, TH, 0] });
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU;
        for (const off of [-0.7, 0.7]) {
          const px = Math.cos(a) * (TW / 2 + 0.12) - Math.sin(a) * off, pz = Math.sin(a) * (TW / 2 + 0.12) + Math.cos(a) * off;
          b.box(0.5, 0.6, 0.5, C.stone, { p: [px, TH + 0.35, pz], r: [0, a, 0] });
        }
      }
      // conical slate roof
      b.cone(1.75, 2.6, 8, C.slate, { p: [0, TH + 0.35, 0], r: [0, PI / 8, 0], jit: 0.15 });
      b.cyl(0.05, 0.05, 0.8, 4, C.iron, { p: [0, TH + 2.8, 0] });
      // arrow slits (glow)
      gb.box(0.14, 0.6, 0.05, WIN, { p: [0, 3.6, TW / 2 + 0.01], mul: 1.6 });
      gb.box(0.14, 0.6, 0.05, WIN, { p: [0, 3.6, -TW / 2 - 0.01], mul: 1.2 });
      // banner on front
      b.box(0.9, 0.08, 0.08, C.iron, { p: [0, 5.6, TW / 2 + 0.08] });
      b.ribbon([[0, 5.6, TW / 2 + 0.1], [0, 4.6, TW / 2 + 0.12], [0, 3.8, TW / 2 + 0.1]], [0.8, 0.78, 0.7], [1, 0, 0], v % 2 ? 0x2c3a5a : C.cloth);
      b.ribbon([[0, 4.0, TW / 2 + 0.13], [0, 4.6, TW / 2 + 0.14]], [0.18, 0.28], [1, 0, 0], C.gold);
      // lantern on bracket facing out (+z) toward the road
      b.box(0.08, 0.08, 0.6, C.iron, { p: [-sx * 0.75, 3.3, TW / 2 + 0.3] });
      lantern(b, gb, -sx * 0.75, 2.75, TW / 2 + 0.55, 0.5);
    });
  }
  // arch wall between towers, passage along Z
  const AW = TX * 2 - TW, AH = 5.4, AD = 1.7, OW = 3.1, OS = 2.7;
  // pointed (two-centred) arch: left arc centred at (+ac, OS) with radius OW/2+ac
  const ac = OW * 0.25, ar = OW / 2 + ac, aEnd = Math.acos(-ac / ar);
  const segs = 6, archPts = [];
  for (let i = 0; i <= segs; i++) { const th = PI - (i / segs) * (PI - aEnd); archPts.push([ac + Math.cos(th) * ar, OS + Math.sin(th) * ar]); }
  archPts[segs][0] = 0;
  const outline = [[-AW / 2, 0], [-OW / 2, 0], ...archPts, ...archPts.slice(0, -1).reverse().map(([x, y]) => [-x, y]), [OW / 2, 0], [AW / 2, 0], [AW / 2, AH], [-AW / 2, AH]];
  const sh = shapeFrom(outline);
  b.extrude(sh, AD, C.stone, { jit: 0.1 });
  // voussoir trim around arch (front & back)
  for (const sz of [1, -1]) for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const th = PI - ((i + 0.5) / 5) * (PI - aEnd);
      const x = ac + Math.cos(th) * (ar + 0.14), y = OS + Math.sin(th) * (ar + 0.14);
      b.cbox(0.3, 0.46, 0.12, C.stoneL, { p: [side * x, y, sz * (AD / 2 + 0.04)], r: [0, 0, side * (th - PI)], mul: 0.9 + (i % 2) * 0.15 });
    }
  }
  b.cbox(0.34, 0.5, 0.14, C.stoneL, { p: [0, OS + Math.sqrt(ar * ar - ac * ac) + 0.2, AD / 2 + 0.05] });
  b.cbox(0.34, 0.5, 0.14, C.stoneL, { p: [0, OS + Math.sqrt(ar * ar - ac * ac) + 0.2, -AD / 2 - 0.05] });
  b.box(AW + 0.2, 0.3, AD + 0.3, C.stoneL, { p: [0, AH, 0] });
  for (const x of [-1.2, 0, 1.2]) b.box(0.6, 0.6, 0.4, C.stone, { p: [x, AH + 0.3, -AD / 2 + 0.1] });
  for (const x of [-1.2, 0, 1.2]) b.box(0.6, 0.5, 0.4, C.stone, { p: [x, AH + 0.3, AD / 2 - 0.1] });
  // raised portcullis teeth
  for (let i = 0; i < 7; i++) {
    const x = -OW / 2 + 0.25 + i * ((OW - 0.5) / 6);
    b.box(0.07, 0.9, 0.07, C.iron, { p: [x, OS + 0.65 - Math.abs(x) * 0.3, 0] });
    b.cone(0.06, 0.18, 4, C.iron, { p: [x, OS + 0.47 - Math.abs(x) * 0.3, 0], r: [PI, 0, 0] });
  }
  b.box(OW - 0.2, 0.08, 0.08, C.iron, { p: [0, OS + 1.0, 0] });
  // doors swung open (inside, -z)
  for (const sx of [-1, 1]) {
    b.group({ p: [sx * (OW / 2 - 0.05), 0, -AD / 2], r: [0, -sx * 0.35, 0] }, () => {
      b.box(0.12, OS + 0.3, OW / 2, 0x3e2a1a, { p: [0, 0, -OW / 4] });
      for (const y of [0.6, 1.8]) b.box(0.16, 0.12, OW / 2, C.iron, { p: [0, y, -OW / 4] });
    });
  }
  // road stones under the arch
  b.box(OW + 0.2, 0.05, AD + 0.6, C.stoneD, { p: [0, 0, 0] });
  return { radius: 4.1, height: TH + 3.2, ao: 0.5, aoH: 2.0, glowColor: WIN, light: { color: 0xffa040, intensity: 6, distance: 12, y: 3.0 } };
};

DEFS.wick_tower = (b, gb, v, R) => {
  // stepped octagonal plinth
  b.cyl(3.3, 3.5, 0.35, 8, C.stoneD, { jit: 0.15 });
  b.cyl(2.9, 3.0, 0.35, 8, C.stone, { p: [0, 0.35, 0], jit: 0.15 });
  b.cyl(2.45, 2.55, 0.3, 8, C.stoneL, { p: [0, 0.7, 0], jit: 0.15 });
  // lower body
  b.cyl(1.85, 2.15, 4.4, 8, 0x8a857b, { p: [0, 1.0, 0], jit: 0.08, grad: [0.85, 1.05] });
  for (const y of [2.4, 3.9]) b.cyl(1.98 - (y - 1) * 0.07, 2.04 - (y - 1) * 0.07, 0.18, 8, C.stoneD, { p: [0, y, 0] });
  // buttresses
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + PI / 8;
    b.group({ p: [Math.cos(a) * 2.0, 0.9, Math.sin(a) * 2.0], r: [0, -a, 0] }, () => {
      b.box(0.9, 2.6, 0.55, C.stone, { jit: 0.12 });
      b.cbox(0.7, 1.2, 0.5, C.stone, { p: [-0.35, 2.75, 0], r: [0, 0, 0.6] });
    });
  }
  // door and lit windows
  b.box(1.0, 1.9, 0.3, 0x2e2016, { p: [0, 1.0, 2.0], r: [0, 0, 0] });
  b.box(1.25, 0.25, 0.4, C.stoneL, { p: [0, 2.9, 2.0] });
  gb.box(0.6, 0.4, 0.05, WIN, { p: [0, 2.35, 2.17], mul: 1.6 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + PI / 4 + PI / 8 * 0;
    const r = 1.96;
    gb.box(0.32, 0.75, 0.08, WIN, { p: [Math.sin(a) * r * 0.97, 4.2, Math.cos(a) * r * 0.97], r: [0, a, 0], mul: 2.0 });
    b.box(0.5, 0.12, 0.2, C.stoneL, { p: [Math.sin(a) * r, 4.95, Math.cos(a) * r], r: [0, a, 0] });
  }
  // upper shaft
  b.cyl(1.35, 1.75, 2.4, 8, 0x7e796f, { p: [0, 5.4, 0], jit: 0.08 });
  // corbel flare and iron gallery
  b.cyl(2.35, 1.45, 0.8, 8, C.stone, { p: [0, 7.8, 0], jit: 0.12 });
  b.cyl(2.5, 2.45, 0.22, 16, C.iron, { p: [0, 8.6, 0] });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    b.box(0.06, 0.6, 0.06, C.iron, { p: [Math.cos(a) * 2.4, 8.82, Math.sin(a) * 2.4] });
  }
  b.torus(2.4, 0.04, 3, 16, C.iron, { p: [0, 9.42, 0], r: [PI / 2, 0, 0] });
  // fire bowl
  b.lathe([[0, 0], [0.9, 0.05], [1.35, 0.4], [1.5, 0.75], [1.35, 0.8]], 10, C.iron, { p: [0, 8.8, 0] });
  // iron ribs of the flame cage (bulb profile)
  const prof = [[1.55, 8.85], [2.0, 9.8], [2.15, 10.9], [1.95, 12.0], [1.35, 12.9], [0.55, 13.5], [0.25, 13.75]];
  const nRib = 8;
  for (let i = 0; i < nRib; i++) {
    const a = (i / nRib) * TAU + PI / 8;
    const pts = prof.map(([r, y], k) => [Math.cos(a + k * 0.05) * r, y, Math.sin(a + k * 0.05) * r]);
    b.limb(pts, [0.11, 0.1, 0.09, 0.09, 0.08, 0.07, 0.06], 4, C.iron, { jit: 0.05 });
    // little spike flame-guards
    b.cone(0.07, 0.4, 4, C.ironL, { p: [Math.cos(a) * 2.1, 10.9, Math.sin(a) * 2.1], r: [0, 0, 0] });
  }
  for (const [r, y] of [[1.6, 8.95], [2.12, 10.3], [1.75, 12.35]]) b.torus(r, 0.07, 3, 16, C.iron, { p: [0, y, 0], r: [PI / 2, 0, 0] });
  // crown & finial
  b.cyl(0.55, 0.7, 0.3, 8, C.iron, { p: [0, 13.6, 0] });
  b.cone(0.45, 1.1, 8, C.ironL, { p: [0, 13.9, 0] });
  b.sphere(0.16, 6, 4, C.brass, { p: [0, 15.05, 0] });
  b.cone(0.07, 0.6, 4, C.brass, { p: [0, 15.15, 0] });
  // hanging chains/hooks below gallery (decor)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    b.box(0.05, 0.5, 0.05, C.iron, { p: [Math.cos(a) * 2.3, 8.1, Math.sin(a) * 2.3] });
  }
  // the Great Flame
  addFlame(gb, 0, 9.3, 0, 1.45, 3.9, 3, 3);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.4;
    gb.add(flameGeometry(0.45, 1.6 + R() * 0.8, 10 + i), C.fire, { p: [Math.cos(a) * 0.8, 9.4, Math.sin(a) * 0.8], r: [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35], mul: 1.8 });
  }
  gb.cyl(1.25, 1.25, 0.12, 10, C.ember, { p: [0, 9.45, 0], mul: 2.0 });
  return { radius: 3.4, height: 15.4, ao: 0.5, aoH: 2.5, glowColor: C.flame, light: { color: 0xffb04a, intensity: 220, distance: 45, y: 11.0 } };
};

DEFS.lamp_post = (b, gb, v, R) => {
  const H = 3.0 + (v % 2) * 0.3;
  b.cyl(0.32, 0.4, 0.3, 6, C.stoneD, { jit: 0.15 });
  b.cyl(0.07, 0.11, H, 6, C.iron, { p: [0, 0.3, 0] });
  b.cyl(0.14, 0.14, 0.12, 6, C.iron, { p: [0, 0.6, 0] });
  if (v < 2) {
    // arm with hanging lantern
    b.limb([[0, H + 0.1, 0], [0.4, H + 0.35, 0], [0.75, H + 0.25, 0]], [0.05, 0.045, 0.04], 4, C.iron);
    b.limb([[0, H - 0.4, 0], [0.4, H + 0.1, 0]], [0.03, 0.03], 4, C.iron);
    b.box(0.03, 0.18, 0.03, C.iron, { p: [0.75, H + 0.05, 0] });
    lantern(b, gb, 0.75, H - 0.55, 0, 0.55);
    b.sphere(0.08, 5, 4, C.iron, { p: [0, H + 0.15, 0] });
  } else {
    // top-mounted lantern
    lantern(b, gb, 0, H + 0.3, 0, 0.6);
    b.cyl(0.18, 0.1, 0.3, 6, C.iron, { p: [0, H, 0] });
    if (v === 3) { b.box(0.7, 0.06, 0.06, C.iron, { p: [0, H - 0.6, 0] }); b.ribbon([[0.3, H - 0.6, 0.04], [0.32, H - 1.3, 0.05]], [0.22, 0.18], [1, 0, 0], C.cloth); }
  }
  const ly = v < 2 ? H - 0.2 : H + 0.65;
  return { radius: 0.4, height: H + (v < 2 ? 0.5 : 1.1), ao: 0.6, aoH: 0.5, glowColor: C.flame, light: { color: 0xffa94d, intensity: 5, distance: 11, y: ly, x: v < 2 ? 0.75 : 0 } };
};

DEFS.stall = (b, gb, v, R) => {
  const cloths = [[0x7a2e28, 0xb8a07a], [0x2e4a5a, 0xb0a888], [0x5a6a32, 0xa89868], [0x6a3a6a, 0xb8a888]];
  const [c1, c2] = cloths[v];
  const W = 2.8, D = 1.8;
  for (const [x, z, h] of [[-W / 2, D / 2, 2.0], [W / 2, D / 2, 2.0], [-W / 2, -D / 2, 2.5], [W / 2, -D / 2, 2.5]]) b.box(0.14, h, 0.14, C.wood, { p: [x, 0, z] });
  // counter
  b.box(W, 0.9, 0.9, C.woodL, { p: [0, 0, D / 2 - 0.45] });
  b.box(W + 0.15, 0.08, 1.0, C.wood, { p: [0, 0.9, D / 2 - 0.45] });
  for (let i = 0; i < 5; i++) b.box(0.03, 0.85, 0.02, C.timberD, { p: [-W / 2 + 0.3 + i * 0.55, 0.02, D / 2 + 0.01] });
  // back shelf with crates
  b.box(W - 0.2, 0.5, 0.5, C.wood, { p: [0, 0, -D / 2 + 0.3] });
  // awning: striped sloped cloth (front low, back high)
  const n = 7, sw = (W + 0.5) / n;
  const a = Math.atan2(0.6, D + 0.6);
  for (let i = 0; i < n; i++) {
    b.cbox(sw + 0.01, 0.05, D + 0.8, i % 2 ? c2 : c1, { p: [-(W + 0.5) / 2 + (i + 0.5) * sw, 2.3, 0], r: [a, 0, 0], jit: 0.05 });
    // scalloped front flap
    b.cbox(sw, 0.35, 0.04, i % 2 ? c2 : c1, { p: [-(W + 0.5) / 2 + (i + 0.5) * sw, 1.88, D / 2 + 0.43], r: [0.1, 0, 0], jit: 0.05 });
  }
  // goods
  const goods = [[0x8a3a2a, 0.12], [0x9a8a3a, 0.1], [0x5a6a2a, 0.11], [0x6a4a8a, 0.09]];
  for (let i = 0; i < 9; i++) {
    const [gc, gr] = goods[(i + v) % 4];
    b.ico(gr, 0, gc, { p: [-W / 2 + 0.35 + (i % 5) * 0.5 + R() * 0.1, 1.0 + gr * 0.7, D / 2 - 0.25 - Math.floor(i / 5) * 0.35] });
  }
  b.box(0.5, 0.35, 0.4, C.woodL, { p: [-0.8, 0.98, D / 2 - 0.5] });
  b.cyl(0.18, 0.15, 0.3, 6, C.brass, { p: [0.9, 0.98, D / 2 - 0.55] });
  // sacks & crates beside
  b.ico(0.32, 1, 0xa08a62, { p: [W / 2 + 0.4, 0.28, 0.4], s: [1, 0.9, 1], jag: 0.08 });
  b.box(0.55, 0.55, 0.55, C.woodL, { p: [-W / 2 - 0.4, 0, 0.2], r: [0, 0.3, 0] });
  return { radius: 1.7, height: 2.7, ao: 0.55, aoH: 0.9 };
};

DEFS.well = (b, gb, v, R) => {
  b.lathe([[1.05, 0], [1.1, 0.1], [1.05, 0.85], [1.12, 0.95], [0.85, 0.95], [0.8, 0.85], [0.8, 0.1]], 10, C.stone, { jit: 0.2 });
  b.disc(0.82, 10, 0x0d1418, { p: [0, 0.4, 0], jit: 0 });
  // stone blocks ring texture
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; b.cbox(0.55, 0.22, 0.25, C.stoneL, { p: [Math.cos(a) * 0.98, 0.95, Math.sin(a) * 0.98], r: [0, -a + PI / 2, 0], mul: 0.85 + R() * 0.3 }); }
  if (v !== 3) {
    for (const sx of [-1, 1]) b.box(0.16, 2.2, 0.16, C.wood, { p: [sx * 0.95, 0.3, 0] });
    b.cyl(0.08, 0.08, 2.1, 6, C.woodL, { p: [-1.05, 1.75, 0], r: [0, 0, -PI / 2] });
    b.box(0.08, 0.35, 0.06, C.iron, { p: [1.15, 1.6, 0.0] });
    // rope + bucket
    b.box(0.025, 0.6, 0.025, 0x8a7a5a, { p: [0, 1.15, 0] });
    b.cyl(0.18, 0.14, 0.28, 7, C.wood, { p: [0, 0.95, 0] });
    // roof
    const a = 0.75;
    for (const sz of [1, -1]) b.cbox(2.4, 0.08, 1.1, v === 1 ? C.slate : C.roof, { p: [0, 2.68, sz * 0.38], r: [sz * a, 0, 0] });
    b.cbox(2.5, 0.12, 0.12, C.timber, { p: [0, 3.02, 0] });
  } else {
    // broken: just crank posts stubs
    b.box(0.16, 0.9, 0.16, C.wood, { p: [-0.95, 0.3, 0], r: [0, 0, 0.2] });
  }
  return { radius: 1.15, height: v === 3 ? 1.2 : 3.1, ao: 0.5, aoH: 0.8 };
};

function barrelGeo(b, x, y, z, h = 1.0, r = 0.42, o = {}) {
  const pts = [];
  for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push([r * (0.84 + 0.16 * Math.sin(t * PI)), t * h]); }
  b.group({ p: [x, y, z], r: o.r || [0, 0, 0] }, () => {
    b.lathe([[0, 0], ...pts, [0, h]], 10, o.col || C.wood, { jit: 0.18, phi: 0.3 });
    for (const t of [0.12, 0.5, 0.88]) b.cyl(r * (0.86 + 0.16 * Math.sin(t * PI)) + 0.02, r * (0.86 + 0.16 * Math.sin(t * PI)) + 0.02, 0.07, 10, C.iron, { p: [0, t * h - 0.035, 0] });
    b.cyl(r * 0.8, r * 0.8, 0.02, 10, C.woodL, { p: [0, h - 0.01, 0] });
  });
}
DEFS.barrel = (b, gb, v, R) => {
  if (v === 0) barrelGeo(b, 0, 0, 0);
  else if (v === 1) { barrelGeo(b, -0.3, 0, 0); barrelGeo(b, 0.45, 0, 0.2, 0.9, 0.38, { col: 0x5e4028 }); }
  else if (v === 2) { barrelGeo(b, 0, 0.42, 0, 1.0, 0.42, { r: [0, 0, PI / 2] }); b.box(0.15, 0.15, 0.6, C.wood, { p: [0.3, 0, 0] }); b.box(0.15, 0.15, 0.6, C.wood, { p: [-0.3, 0, 0] }); }
  else { barrelGeo(b, 0, 0, 0, 1.1, 0.45, { col: 0x5a3e2a }); b.ico(0.18, 0, 0x8a7a5a, { p: [0, 1.15, 0], s: [1.4, 0.5, 1.4] }); }
  return { radius: v === 1 ? 0.85 : 0.5, height: v === 3 ? 1.2 : 1.0, ao: 0.6, aoH: 0.5 };
};

function crateGeo(b, x, y, z, s, ry = 0, col = C.woodL) {
  b.group({ p: [x, y, z], r: [0, ry, 0] }, () => {
    b.box(s, s, s, col, { jit: 0.1 });
    const t = 0.08, e = s / 2;
    for (const [px, pz] of [[e, e], [-e, e], [e, -e], [-e, -e]]) b.box(t * 1.4, s, t * 1.4, C.wood, { p: [px * 0.97, 0, pz * 0.97] });
    for (const yy of [0, s - t]) { b.box(s + 0.04, t, t, C.wood, { p: [0, yy, e] }); b.box(s + 0.04, t, t, C.wood, { p: [0, yy, -e] }); b.box(t, t, s + 0.04, C.wood, { p: [e, yy, 0] }); b.box(t, t, s + 0.04, C.wood, { p: [-e, yy, 0] }); }
    const L = s * 1.3;
    b.cbox(t, L, 0.04, C.wood, { p: [0, s / 2, e + 0.02], r: [0, 0, PI / 4] });
    b.cbox(0.04, L, t, C.wood, { p: [e + 0.02, s / 2, 0], r: [PI / 4, 0, 0] });
  });
}
DEFS.crate = (b, gb, v, R) => {
  if (v === 0) crateGeo(b, 0, 0, 0, 0.9);
  else if (v === 1) { crateGeo(b, -0.25, 0, 0, 0.9, 0.1); crateGeo(b, 0.55, 0, 0.15, 0.7, -0.3, 0x7a6448); crateGeo(b, -0.2, 0.9, 0.05, 0.7, 0.5, 0x86704e); }
  else if (v === 2) { crateGeo(b, 0, 0, 0, 0.7, 0.4, 0x7a6448); }
  else { crateGeo(b, 0, 0, 0, 1.0, 0.2); b.ico(0.3, 1, 0xa08a62, { p: [0.75, 0.28, 0.3], jag: 0.06 }); }
  return { radius: v === 1 ? 0.95 : 0.6, height: v === 1 ? 1.6 : 1.0, ao: 0.55, aoH: 0.5 };
};

DEFS.waypoint = (b, gb, v, R) => {
  const WC = 0x8fd0ff;
  // platform
  b.cyl(2.4, 2.55, 0.18, 12, C.stoneD, { jit: 0.15 });
  b.cyl(2.0, 2.05, 0.1, 12, C.stone, { p: [0, 0.18, 0], jit: 0.12 });
  // flagstone segments
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2; b.cbox(0.06, 0.03, 1.1, C.mortar, { p: [Math.cos(a) * 1.35, 0.29, Math.sin(a) * 1.35], r: [0, -a + PI / 2, 0] }); }
  b.cyl(0.75, 0.8, 0.06, 10, C.stoneL, { p: [0, 0.28, 0] });
  // glowing circle + inner sigil
  gb.torus(1.55, 0.06, 3, 32, WC, { p: [0, 0.3, 0], r: [PI / 2, 0, 0], mul: 2.4 });
  gb.torus(0.6, 0.05, 3, 20, WC, { p: [0, 0.35, 0], r: [PI / 2, 0, 0], mul: 2.0 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; gb.cbox(0.05, 0.03, 0.9, WC, { p: [Math.cos(a) * 1.08, 0.31, Math.sin(a) * 1.08], r: [0, -a, 0], mul: 1.6 }); }
  gb.cyl(0.18, 0.0, 0.6, 6, 0xd8f0ff, { p: [0, 0.35, 0], mul: 1.5, r: [PI, 0, 0], ro: 'XYZ' });
  // rune stones ring
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + PI / n;
    const r = 2.75, h = 1.4 + R() * 0.7 + (i % 2) * 0.3;
    const tilt = (R() - 0.5) * 0.15;
    b.group({ p: [Math.sin(a) * r, 0, Math.cos(a) * r], r: [tilt, a + PI, 0], ro: 'YXZ' }, () => {
      b.add(new THREE.BoxGeometry(0.62, h, 0.38).translate(0, h / 2, 0), 0x6e6a66, { jag: 0.08, jagY: 0.2, jseed: i, jit: 0.15 });
      b.cone(0.36, 0.35, 4, 0x6e6a66, { p: [0, h, 0], r: [0, PI / 4, 0], s: [1, 1, 0.65] });
    });
    gb.group({ p: [Math.sin(a) * r, 0, Math.cos(a) * r], r: [tilt, a + PI, 0], ro: 'YXZ' }, () => {
      // rune glyph on inward face (+z local faces centre after rotation)
      const y = h * 0.55;
      gb.cbox(0.06, 0.42, 0.03, WC, { p: [0, y, 0.2], mul: 2.2 });
      gb.cbox(0.26, 0.05, 0.03, WC, { p: [0, y + 0.1 - (i % 3) * 0.1, 0.2], r: [0, 0, (i % 2 ? 0.6 : -0.6)], mul: 2.2 });
      gb.cbox(0.2, 0.05, 0.03, WC, { p: [0, y - 0.18, 0.2], r: [0, 0, (i % 2 ? -0.5 : 0.5)], mul: 2.2 });
    });
  }
  return { radius: 3.0, height: 2.4, ao: 0.6, aoH: 0.8, glowColor: WC, light: { color: 0x8fd0ff, intensity: 6, distance: 9, y: 1.2 } };
};

DEFS.stash = (b, gb, v, R) => {
  const W = 1.4, D = 0.85, H = 0.6;
  const wc = [0x5a3a22, 0x4a3020, 0x5e4430, 0x3e2a1e][v];
  b.box(W, H, D, wc, { jit: 0.12 });
  // curved lid
  b.add(new THREE.CylinderGeometry(D / 2, D / 2, W, 8, 1, false, 0, PI).rotateZ(PI / 2).rotateX(-PI / 2).rotateX(PI / 2), wc, { p: [0, H, 0], r: [0, 0, 0], s: [1, 0.7, 1], jit: 0.12 });
  // iron bands
  for (const x of [-W / 2 + 0.12, 0, W / 2 - 0.12]) {
    b.box(0.1, H, D + 0.04, C.ironL, { p: [x, 0, 0] });
    b.add(new THREE.CylinderGeometry(D / 2 + 0.03, D / 2 + 0.03, 0.1, 8, 1, true, 0, PI).rotateZ(PI / 2).rotateY(PI / 2), C.ironL, { p: [x, H, 0], s: [1, 0.72, 1] });
  }
  b.box(W + 0.04, 0.08, D + 0.04, C.ironL, { p: [0, 0.02, 0] });
  b.box(W + 0.04, 0.06, D + 0.04, C.ironL, { p: [0, H - 0.06, 0] });
  // lock plate & feet
  b.box(0.26, 0.3, 0.06, C.brass, { p: [0, H - 0.2, D / 2 + 0.03] });
  b.box(0.08, 0.1, 0.06, 0x1a1612, { p: [0, H - 0.12, D / 2 + 0.06] });
  for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) b.box(0.16, 0.06, 0.16, C.iron, { p: [x * (W / 2 - 0.04), -0.0, z * (D / 2 - 0.04)] });
  // faint golden glint
  gb.box(0.1, 0.04, 0.04, 0xffd070, { p: [0, H - 0.04, D / 2 + 0.02], mul: 1.5 });
  return { radius: 0.85, height: H + 0.32, ao: 0.6, aoH: 0.4, glowColor: 0xffd070 };
};

DEFS.anvil = (b, gb, v, R) => {
  // stump block
  b.cyl(0.42, 0.48, 0.55, 8, C.wood, { jit: 0.15 });
  b.cyl(0.4, 0.4, 0.02, 8, C.woodL, { p: [0, 0.55, 0] });
  b.group({ p: [0, 0.55, 0] }, () => {
    b.box(0.55, 0.12, 0.38, C.iron);
    b.box(0.32, 0.22, 0.22, C.iron, { p: [0, 0.12, 0] });
    b.box(0.78, 0.18, 0.3, C.ironL, { p: [-0.05, 0.34, 0] });
    b.cone(0.13, 0.42, 6, C.ironL, { p: [0.33, 0.43, 0], r: [0, 0, -PI / 2], s: [1, 1, 1] });
    b.box(0.12, 0.17, 0.27, C.ironL, { p: [-0.5, 0.34, 0] });
  });
  // hammer & tongs
  b.box(0.5, 0.04, 0.05, C.wood, { p: [-0.05, 1.08, 0.05], r: [0, 0.4, 0] });
  b.box(0.08, 0.1, 0.16, C.iron, { p: [0.17, 1.08, -0.05], r: [0, 0.4, 0] });
  if (v % 2) {
    b.cyl(0.26, 0.22, 0.42, 7, C.iron, { p: [0.8, 0, 0.25] });
    b.torus(0.26, 0.025, 3, 7, C.ironL, { p: [0.8, 0.42, 0.25], r: [PI / 2, 0, 0] });
    for (let i = 0; i < 5; i++) b.ico(0.07, 0, 0x2a2420, { p: [0.8 + (R() - 0.5) * 0.25, 0.42, 0.25 + (R() - 0.5) * 0.25] });
    gb.disc(0.22, 7, C.ember, { p: [0.8, 0.4, 0.25], mul: 1.3 });
  }
  return { radius: 0.55, height: 1.1, ao: 0.6, aoH: 0.4, glowColor: v % 2 ? C.ember : null };
};

DEFS.banner = (b, gb, v, R) => {
  const cols = [[0x7a2a24, C.gold], [0x2a3550, 0xc8b070], [0x5a2a5a, C.gold], [0x3a4a2a, 0xc0a060]];
  const [cc, ec] = cols[v];
  const H = 3.6;
  b.cyl(0.25, 0.32, 0.25, 6, C.stoneD);
  b.cyl(0.05, 0.06, H, 6, C.timber, { p: [0, 0.2, 0] });
  b.cyl(0.03, 0.03, 1.2, 4, C.timber, { p: [-0.6, H, 0], r: [0, 0, -PI / 2] });
  b.cone(0.07, 0.25, 4, C.brass, { p: [0, H + 0.2, 0] });
  // cloth hanging along x, waving in z
  const pts = [], wid = [];
  for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push([Math.sin(t * 2.5) * 0.02, H - t * 1.9, Math.sin(t * 3.2 + v) * 0.12]); wid.push(1.05); }
  b.ribbon(pts, wid, [1, 0, 0], cc, { jit: 0.06 });
  // swallowtail
  b.ribbon([[-0.27, H - 1.9, pts[6][2]], [-0.27, H - 2.25, pts[6][2] + 0.05]], [0.5, 0.1], [1, 0, 0], cc);
  b.ribbon([[0.27, H - 1.9, pts[6][2]], [0.27, H - 2.25, pts[6][2] + 0.05]], [0.5, 0.1], [1, 0, 0], cc);
  // emblem: lantern sigil
  const z = pts[3][2];
  for (const s of [1, -1]) {
    b.ribbon([[0, H - 0.8, z + s * 0.035], [0, H - 1.35, z + s * 0.03]], [0.36, 0.3], [1, 0, 0], ec);
    b.ribbon([[0, H - 0.65, pts[2][2] + s * 0.035], [0, H - 0.8, pts[2][2] + s * 0.035]], [0.12, 0.36], [1, 0, 0], ec);
    b.ribbon([[0, H - 0.95, z + s * 0.045], [0, H - 1.2, z + s * 0.045]], [0.14, 0.02], [1, 0, 0], cc);
  }
  return { radius: 0.35, height: H + 0.45, ao: 0.6, aoH: 0.6 };
};

DEFS.bench = (b, gb, v, R) => {
  const L = 1.8 - (v % 2) * 0.3;
  for (const x of [-L / 2 + 0.2, L / 2 - 0.2]) { b.box(0.1, 0.42, 0.4, C.wood, { p: [x, 0, 0] }); }
  b.box(L, 0.08, 0.45, C.woodL, { p: [0, 0.42, 0] });
  if (v < 2) {
    for (const x of [-L / 2 + 0.2, L / 2 - 0.2]) b.box(0.08, 0.5, 0.08, C.wood, { p: [x, 0.45, -0.2], r: [-0.12, 0, 0] });
    b.box(L, 0.18, 0.06, C.woodL, { p: [0, 0.75, -0.25], r: [-0.12, 0, 0] });
  } else {
    b.box(L * 0.8, 0.06, 0.1, C.wood, { p: [0, 0.12, 0] });
  }
  return { radius: L / 2, height: 0.95, ao: 0.6, aoH: 0.4 };
};

DEFS.cart = (b, gb, v, R) => { b.group({ p: [0, 0, -0.9] }, () => cartBody(b, gb, v, R)); return { radius: 1.6, height: 1.9, ao: 0.55, aoH: 0.6 }; };
function cartBody(b, gb, v, R) {
  const W = 1.5, L = 2.4, y0 = 0.7;
  b.box(W, 0.12, L, C.wood, { p: [0, y0, 0] });
  for (const sx of [-1, 1]) {
    b.box(0.08, 0.5, L, C.woodL, { p: [sx * (W / 2 - 0.04), y0 + 0.1, 0] });
    for (const z of [-L / 2 + 0.1, 0, L / 2 - 0.1]) b.box(0.1, 0.62, 0.1, C.wood, { p: [sx * (W / 2 - 0.02), y0, z] });
    // wheels
    b.group({ p: [sx * (W / 2 + 0.12), 0.62, -0.2], r: [0, 0, PI / 2] }, () => {
      b.torus(0.56, 0.06, 4, 12, C.timber, { r: [PI / 2, 0, 0] });
      b.cyl(0.1, 0.1, 0.14, 6, C.iron, { p: [0, -0.07, 0] });
      for (let i = 0; i < 6; i++) b.cbox(0.05, 0.05, 1.05, C.wood, { r: [0, (i / 6) * PI, 0] });
    });
  }
  b.box(W + 0.4, 0.08, 0.08, C.iron, { p: [0, 0.6, -0.2] });
  b.box(0.12, 0.12, L - 0.6, C.timber, { p: [0, y0 - 0.12, -0.2] });
  b.box(W + 0.08, 0.52, 0.08, C.woodL, { p: [0, y0 + 0.1, -L / 2 + 0.04] });
  // shafts (front +z), resting on ground
  for (const sx of [-0.45, 0.45]) b.cbox(0.08, 0.08, 2.0, C.wood, { p: [sx, 0.42, L / 2 + 0.9], r: [0.3, 0, 0] });
  // load
  if (v === 0) { b.ico(0.75, 1, C.straw, { p: [0, y0 + 0.5, -0.1], s: [0.95, 0.6, 1.4], jag: 0.1 }); }
  else if (v === 1) { for (let i = 0; i < 4; i++) b.ico(0.3, 1, 0xa08a62, { p: [(i % 2 - 0.5) * 0.6, y0 + 0.4, -0.6 + i * 0.4], jag: 0.08, s: [1, 0.85, 1.2] }); crateGeo(b, 0.1, y0 + 0.12, 0.5, 0.5, 0.3); }
  else if (v === 2) { barrelGeo(b, -0.3, y0 + 0.12, -0.5, 0.8, 0.32); barrelGeo(b, 0.35, y0 + 0.12, 0.2, 0.8, 0.32); }
}

// =============================================================================================
// public API
// =============================================================================================
export const PROP_KINDS = [
  // town
  'house', 'town_wall', 'gate', 'wick_tower', 'lamp_post', 'stall', 'well', 'barrel', 'crate', 'waypoint', 'stash', 'anvil', 'banner', 'bench', 'cart',
  // fields
  'dead_tree', 'ash_tree', 'rock', 'boulder', 'fence', 'grave', 'haystack', 'scarepost', 'wheat', 'bones', 'stump',
  // mire
  'willow', 'reed', 'mushroom', 'log', 'lily', 'mire_rock',
  // vaults
  'stalagmite', 'cave_rock', 'crystal', 'kiln', 'chains', 'lava_crack',
  // cathedral
  'pillar', 'broken_pillar', 'brazier', 'altar', 'pew', 'arch', 'cocoon_cluster',
];

const _cache = new Map();
export function buildProp(kind, variant = 0) {
  const v = (((variant | 0) % 4) + 4) % 4;
  const key = kind + ':' + v;
  if (_cache.has(key)) return _cache.get(key);
  const def = DEFS[kind];
  const R = mulberry32((strHash(kind) ^ Math.imul(v + 1, 0x9e3779b1)) >>> 0);
  const b = new Builder(R), gb = new Builder(R, true);
  gb.stack = b.stack; // groups apply to body and glow alike
  let meta;
  if (def) meta = def(b, gb, v, R) || {};
  else {
    console.warn('[props] unknown prop kind', kind);
    b.box(1, 1, 1, 0xff00ff);
    meta = { radius: 0.5, height: 1 };
  }
  const geometry = b.build(meta);
  const glow = gb.empty ? null : gb.build();
  const L = meta.light;
  const res = {
    geometry,
    glow,
    glowColor: glow ? (meta.glowColor ?? C.flame) : null,
    light: L ? { color: L.color, intensity: L.intensity, distance: L.distance, y: L.y, x: L.x || 0, z: L.z || 0 } : null,
    radius: Math.round((meta.radius ?? 0.5) * 100) / 100,
    height: Math.round((meta.height ?? geometry.boundingBox.max.y) * 100) / 100,
  };
  _cache.set(key, res);
  return res;
}

let _mats = null;
// Shared materials suited to the baked geometry (optional convenience).
export function getPropMaterials() {
  if (_mats) return _mats;
  _mats = {
    body: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.05 }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  };
  return _mats;
}
// Convenience: create the InstancedMesh pair for one kind+variant.
export function createPropInstances(kind, variant, count) {
  const p = buildProp(kind, variant);
  const m = getPropMaterials();
  const mesh = new THREE.InstancedMesh(p.geometry, m.body, count);
  const glow = p.glow ? new THREE.InstancedMesh(p.glow, m.glow, count) : null;
  return { mesh, glow, prop: p };
}

// =============================================================================================
// FIELDS
// =============================================================================================
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function randDir(R) { const a = R() * TAU, z = R() * 2 - 1, r = Math.sqrt(1 - z * z); return V3(Math.cos(a) * r, z, Math.sin(a) * r); }
// recursive gnarled branch; returns list of tip points
function gnarl(b, R, start, dir, len, rad, depth, col, o) {
  const segs = o.segs ?? (depth >= 2 ? 4 : 3);
  const pts = [start.clone()], radii = [rad];
  const p = start.clone(), d = dir.clone().normalize();
  for (let i = 1; i <= segs; i++) {
    d.addScaledVector(randDir(R), o.gn ?? 0.45);
    d.y += o.up ?? 0.12; if (o.droop) d.y -= o.droop * (i / segs) * (depth < 2 ? 1 : 0.3);
    d.normalize();
    p.addScaledVector(d, len / segs);
    pts.push(p.clone());
    radii.push(rad * (1 - (i / segs) * (o.taper ?? 0.7)));
  }
  const sides = depth >= 2 ? (o.sides ?? 6) : depth === 1 ? 4 : 3;
  b.limb(pts, radii, sides, col, { jit: 0.1, grad: o.grad });
  const tips = [];
  if (depth > 0) {
    const nk = o.kids ? o.kids(depth, R) : 2 + (R() < 0.5 ? 1 : 0);
    for (let k = 0; k < nk; k++) {
      const at = Math.max(1, segs - Math.floor(R() * 2) - (k === 0 ? 0 : 1));
      const sp = pts[at];
      const nd = d.clone().addScaledVector(randDir(R), o.spread ?? 0.9);
      if (o.outward) { const h = V3(sp.x, 0, sp.z); if (h.lengthSq() > 1e-4) nd.addScaledVector(h.normalize(), o.outward); }
      tips.push(...gnarl(b, R, sp, nd, len * (o.lenK ?? 0.68), radii[at] * (o.radK ?? 0.7), depth - 1, col, o));
    }
  } else tips.push({ p: p.clone(), d: d.clone() });
  return tips;
}

DEFS.dead_tree = (b, gb, v, R) => {
  const col = [0x6e645a, 0x74685c, 0x665e56, 0x7a6e62][v];
  const H = [3.6, 4.2, 3.0, 3.8][v];
  const lean = V3((R() - 0.5) * 0.3, 1, (R() - 0.5) * 0.3);
  // roots
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + R() * 0.5;
    b.limb([[0, 0.6, 0], [Math.cos(a) * 0.5, 0.14, Math.sin(a) * 0.5], [Math.cos(a) * 1.0, -0.05, Math.sin(a) * 1.0]], [0.24, 0.14, 0.03], 4, col, { jit: 0.1 });
  }
  gnarl(b, R, V3(0, -0.05, 0), lean, H, 0.42 + v * 0.03, 3, col, {
    gn: 0.42, up: 0.22, spread: 0.95, lenK: 0.62, radK: 0.68, sides: 6, outward: 0.35, segs: 4, taper: 0.6,
    kids: (d, R) => (d === 3 ? 3 : 2 + (R() < 0.4 ? 1 : 0)),
  });
  if (v === 3) { // hanging noose rope & crow perch
    b.box(0.03, 1.0, 0.03, 0x8a7a5a, { p: [0.9, 2.0, 0.2] });
    b.torus(0.12, 0.03, 3, 6, 0x8a7a5a, { p: [0.9, 1.9, 0.2] });
  }
  return { radius: 0.5, height: H + 2.4, ao: 0.6, aoH: 0.8 };
};

DEFS.ash_tree = (b, gb, v, R) => {
  const bark = 0x6a645c, leaf = [0x928e86, 0x88857e, 0x9c978e, 0x84817a][v];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + R();
    b.limb([[0, 0.4, 0], [Math.cos(a) * 0.5, 0.08, Math.sin(a) * 0.5], [Math.cos(a) * 0.8, -0.05, Math.sin(a) * 0.8]], [0.18, 0.1, 0.03], 4, bark);
  }
  const tips = gnarl(b, R, V3(0, -0.05, 0), V3(0, 1, 0), 3.2, 0.32, 3, bark, { gn: 0.3, up: 0.3, spread: 0.85, lenK: 0.62, radK: 0.65, outward: 0.6, kids: (d) => (d === 3 ? 3 : 2) });
  // sparse ashen canopy: small ragged leaf clumps at the twig tips
  const card = new THREE.PlaneGeometry(0.42, 0.3);
  const cardBack = new THREE.PlaneGeometry(0.42, 0.3).rotateY(PI);
  tips.forEach((t, i) => {
    if (R() < 0.15) return;
    const n = 6 + Math.floor(R() * 4);
    for (let k = 0; k < n; k++) {
      const d = randDir(R).multiplyScalar(0.25 + R() * 0.4);
      const o = { p: [t.p.x + d.x, t.p.y + Math.abs(d.y) * 0.6 - 0.05, t.p.z + d.z], r: [-PI / 2 + (R() - 0.5) * 1.4, R() * TAU, (R() - 0.5) * 0.8], s: 0.7 + R() * 0.6, mul: 0.8 + R() * 0.4, jit: 0 };
      b.add(card, leaf, o); b.add(cardBack, leaf, { ...o, mul: o.mul * 0.8 });
    }
  });
  return { radius: 0.5, height: 5.4, ao: 0.6, aoH: 1.0 };
};

function rockGeo(b, r, col, o = {}) {
  b.add(new THREE.IcosahedronGeometry(r, o.det ?? 1), col, { jag: r * (o.jag ?? 0.45), jseed: o.seed || 0, jit: 0.14, ...o, s: o.s || [1, 0.65, 1] });
}
DEFS.rock = (b, gb, v, R) => {
  const col = [0x6a6660, 0x74706a, 0x625e5a, 0x6e6a62][v];
  if (v === 0) rockGeo(b, 0.6, col, { p: [0, 0.18, 0], seed: 1 });
  else if (v === 1) { rockGeo(b, 0.5, col, { p: [-0.25, 0.15, 0], seed: 2 }); rockGeo(b, 0.32, col, { p: [0.45, 0.08, 0.2], seed: 3 }); }
  else if (v === 2) rockGeo(b, 0.7, col, { p: [0, 0.08, 0], s: [1.2, 0.35, 0.9], seed: 4, det: 0 });
  else { rockGeo(b, 0.45, col, { p: [0, 0.35, 0], s: [0.8, 1.3, 0.8], seed: 5, det: 0, r: [0.2, 0, 0.15] }); rockGeo(b, 0.25, col, { p: [0.4, 0.05, -0.2], seed: 6, det: 0 }); }
  return { radius: v === 1 ? 0.7 : 0.6, height: v === 3 ? 0.9 : 0.5, ao: 0.6, aoH: 0.4, top: { col: 0x9a968e, amt: 0.4, thr: 0.6 } };
};
DEFS.boulder = (b, gb, v, R) => {
  const col = [0x66625c, 0x6e6a64, 0x5e5b56, 0x6a6258][v];
  rockGeo(b, 1.5, col, { p: [0, 0.6, 0], s: [1.1, 0.75, 0.95], seed: 10 + v, jag: 0.4, r: [0, R() * 3, 0] });
  rockGeo(b, 0.5, col, { p: [1.3, 0.15, 0.5], seed: 20 + v, det: 0 });
  if (v % 2) rockGeo(b, 0.7, col, { p: [-1.0, 0.2, -0.8], seed: 30 + v });
  if (v === 2) rockGeo(b, 0.9, col, { p: [0.3, 1.5, -0.2], seed: 40, s: [1, 0.6, 1] });
  return { radius: 1.6, height: v === 2 ? 2.2 : 1.7, ao: 0.55, aoH: 0.9, top: { col: v === 3 ? 0x5e6a3e : 0x9e9a92, amt: 0.45, thr: 0.55 } };
};

DEFS.fence = (b, gb, v, R) => {
  const col = 0x5e554a, colL = 0x6e6458;
  const post = (x, lean, h = 1.25) => b.box(0.14, h, 0.14, col, { p: [x, -0.05, 0], r: [lean * 0.6, 0, lean], jit: 0.15 });
  post(-0.92, v === 1 ? 0.25 : (R() - 0.5) * 0.1);
  if (v !== 3) post(0.12, (R() - 0.5) * 0.12, 1.15);
  const rail = (y, x0, x1, dy = 0, rz = 0) => { const L = x1 - x0; b.cbox(L, 0.1, 0.06, colL, { p: [(x0 + x1) / 2, y + dy, 0.08], r: [0, 0, rz], jit: 0.15 }); };
  if (v === 0) { rail(0.95, -1, 1); rail(0.5, -1, 1); }
  else if (v === 1) { rail(0.95, -1, 0.2, -0.05, -0.06); rail(0.5, -1, 1); b.cbox(0.9, 0.1, 0.06, colL, { p: [0.65, 0.3, 0.12], r: [0, 0.2, -0.55] }); }
  else if (v === 2) { rail(0.95, -1, 1, 0, 0.02); rail(0.5, -1, 0.15); b.cbox(0.85, 0.1, 0.06, colL, { p: [0.6, 0.05, 0.25], r: [PI / 2, 0.4, 0] }); }
  else { rail(0.5, -1, 0.3, 0, 0.05); b.cbox(1.1, 0.1, 0.06, colL, { p: [0.4, 0.06, 0.3], r: [PI / 2, -0.3, 0] }); b.box(0.12, 0.45, 0.12, col, { p: [0.85, 0, 0], r: [0, 0, -0.1] }); }
  return { radius: 1.0, height: 1.25, ao: 0.6, aoH: 0.5 };
};

DEFS.grave = (b, gb, v, R) => {
  const sc = [0x8a8680, 0x7a766e, 0x858078, 0x6e6a64][v];
  // dirt mound in front
  b.stack.push(b.M.clone().multiply(makeMatrix({ p: [0, 0, -0.45] })));
  b.add(new THREE.IcosahedronGeometry(0.55, 1), 0x5a4c40, { p: [0, 0.0, 0.75], s: [0.85, 0.24, 1.5], jag: 0.15, jit: 0.15 });
  const tilt = [[-0.18, 0, 0.1], [0.1, 0, -0.2], [-0.05, 0.3, 0.05], [-0.3, 0, -0.08]][v];
  b.group({ p: [0, -0.1, -0.1], r: tilt }, () => {
    if (v === 0 || v === 3) {
      const s = new THREE.Shape();
      const w = v === 3 ? 0.35 : 0.42, h = v === 3 ? 1.3 : 0.95;
      s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, h - w); s.absarc(0, h - w, w, 0, PI, false); s.lineTo(-w, 0);
      b.extrude(s, 0.16, sc, { cseg: 5, jit: 0.1 });
      b.box(w * 2 + 0.2, 0.15, 0.32, sc, { p: [0, 0, 0], mul: 0.85 });
      // carved line
      b.cbox(w * 1.1, 0.05, 0.02, 0x3a3834, { p: [0, h * 0.62, 0.085] });
      b.cbox(w * 0.8, 0.05, 0.02, 0x3a3834, { p: [0, h * 0.5, 0.085] });
    } else if (v === 1) {
      b.box(0.16, 1.2, 0.14, sc);
      b.box(0.65, 0.14, 0.14, sc, { p: [0, 0.75, 0] });
      b.box(0.4, 0.15, 0.3, sc, { p: [0, 0, 0], mul: 0.85 });
    } else {
      // broken slab with fallen top
      b.add(new THREE.BoxGeometry(0.8, 0.55, 0.16).translate(0, 0.27, 0), sc, { jag: 0.08 });
      b.cbox(0.8, 0.45, 0.16, sc, { p: [0.3, 0.06, 0.5], r: [-PI / 2 + 0.1, 0.5, 0], jag: 0.05 });
    }
  });
  if (v === 3) { for (let i = 0; i < 3; i++) b.limb([[0.25 + i * 0.07, 0.15, 0.4], [0.3 + i * 0.1, 0.35, 0.45 + i * 0.05]], [0.015, 0.01], 3, 0x5a5040); b.ico(0.05, 0, 0x5a3a4a, { p: [0.3, 0.38, 0.5] }); }
  b.stack.pop();
  return { radius: 0.6, height: v === 3 ? 1.3 : 1.1, ao: 0.6, aoH: 0.5, top: { col: 0x9a968c, amt: 0.25, thr: 0.7 } };
};

DEFS.haystack = (b, gb, v, R) => {
  const col = [0x8a7a50, 0x7e7048, 0x948452, 0x7a6c4a][v];
  if (v < 3) {
    const r = [1.1, 1.0, 1.3][v], h = [1.6, 1.3, 1.9][v];
    b.lathe([[0, 0], [r, 0], [r * 1.02, h * 0.3], [r * 0.85, h * 0.65], [r * 0.45, h * 0.92], [0, h]], 9, col, { jag: 0.12, jit: 0.2, col2: 0x9a8a5a });
    b.cyl(r * 0.95, r * 1.0, 0.06, 9, 0x5a4a30, { p: [0, h * 0.45, 0], s: [1.05, 1, 1.05] });
    for (let i = 0; i < 10; i++) {
      const a = R() * TAU, yy = R() * h * 0.6;
      const rr = r * (1 - yy / h * 0.5);
      b.limb([[Math.cos(a) * rr, yy, Math.sin(a) * rr], [Math.cos(a) * (rr + 0.3), yy - 0.15, Math.sin(a) * (rr + 0.3)]], [0.02, 0.005], 3, 0xa8985e);
    }
    if (v === 1) { b.cbox(0.05, 2.0, 0.05, C.wood, { p: [0.4, 1.4, 0.2], r: [0.3, 0, -0.4] }); }
    b.disc(r * 1.35, 9, 0x6e6040, { p: [0, 0.02, 0], jit: 0.3 });
  } else {
    for (const [x, y, z, ry] of [[-0.55, 0, 0, 0.1], [0.55, 0, 0.1, -0.05], [0, 0.7, 0.05, 0.3]]) {
      b.box(1.0, 0.7, 0.65, col, { p: [x, y, z], r: [0, ry, 0], jag: 0.06, jit: 0.2 });
      b.box(0.04, 0.72, 0.68, 0x5a4a30, { p: [x - 0.25, y, z], r: [0, ry, 0] });
      b.box(0.04, 0.72, 0.68, 0x5a4a30, { p: [x + 0.25, y, z], r: [0, ry, 0] });
    }
  }
  return { radius: v === 2 ? 1.35 : 1.15, height: [1.6, 1.3, 1.9, 1.4][v], ao: 0.6, aoH: 0.7 };
};

DEFS.scarepost = (b, gb, v, R) => {
  const wc = 0x5a5046, rag = [0x6a5e4e, 0x5a4a44, 0x4e5048, 0x6a5040][v];
  const H = 2.5;
  b.limb([[0, -0.1, 0], [0.02, H * 0.5, 0], [-0.02, H, 0.01]], [0.09, 0.08, 0.07], 5, wc);
  const tilt = (R() - 0.5) * 0.3;
  b.group({ p: [0, H - 0.55, 0], r: [0, 0, tilt] }, () => {
    b.cbox(1.8, 0.11, 0.11, wc);
    // rags hanging from arms
    for (const [x, len, w] of [[-0.75, 0.9, 0.3], [-0.4, 0.6, 0.25], [0.45, 0.75, 0.28], [0.8, 1.0, 0.22]]) {
      const pts = [[x, 0, 0.07], [x + 0.03, -len * 0.5, 0.1], [x - 0.02, -len, 0.08]];
      b.ribbon(pts, [w, w * 0.9, w * 0.5], [1, 0, 0], rag, { jit: 0.15 });
    }
    // rope bindings
    b.torus(0.1, 0.025, 3, 6, 0x8a7a5a, { r: [0, PI / 2, 0] });
  });
  // tattered cloak on body
  b.ribbon([[0, H - 0.5, 0.1], [0.02, H - 1.1, 0.16], [0, H - 1.6, 0.12]], [0.6, 0.55, 0.3], [1, 0, 0], rag, { mul: 0.85 });
  if (v % 2 === 0) { // sack tied at top
    b.ico(0.2, 1, 0x8a7a5a, { p: [0, H - 0.1, 0.02], s: [1, 1.15, 0.9], jag: 0.06 });
    b.torus(0.1, 0.03, 3, 6, 0x6a5a40, { p: [0, H - 0.3, 0.02], r: [PI / 2, 0, 0] });
  } else { // crown of twigs
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; b.limb([[0, H - 0.05, 0], [Math.cos(a) * 0.25, H + 0.3, Math.sin(a) * 0.25]], [0.025, 0.01], 3, wc); }
  }
  b.ico(0.25, 0, 0x4a4038, { p: [0, 0, 0], s: [1.4, 0.4, 1.4] });
  return { radius: 0.35, height: H + 0.3, ao: 0.6, aoH: 0.6 };
};

DEFS.wheat = (b, gb, v, R) => {
  const col = [0x8a7c58, 0x7a6e52, 0x948660, 0x6e6450][v];
  const n = 11 + v * 2;
  for (let i = 0; i < n; i++) {
    const a = R() * TAU, r = Math.sqrt(R()) * 0.3;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const h = 0.6 + R() * 0.45;
    const la = R() * TAU, lean = 0.1 + R() * 0.25 + (R() < 0.2 ? 0.4 : 0);
    const tx = x + Math.cos(la) * lean * h, tz = z + Math.sin(la) * lean * h;
    b.ribbon([[x, 0, z], [x + (tx - x) * 0.4, h * 0.55, z + (tz - z) * 0.4], [tx, h, tz]], [0.035, 0.025, 0.015], [-Math.sin(la), 0, Math.cos(la)], col, { jit: 0.2 });
    // drooping head
    if (R() < 0.8) b.add(new THREE.OctahedronGeometry(0.045, 0), 0x9a8c62, { p: [tx + Math.cos(la) * 0.05, h + 0.02, tz + Math.sin(la) * 0.05], s: [1, 2.6, 1], r: [Math.sin(la) * 0.9, 0, -Math.cos(la) * 0.9] });
  }
  // some blades
  for (let i = 0; i < 5; i++) { const a = R() * TAU; b.ribbon([[Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1], [Math.cos(a) * 0.35, 0.25, Math.sin(a) * 0.35], [Math.cos(a) * 0.5, 0.1, Math.sin(a) * 0.5]], [0.05, 0.04, 0.01], [-Math.sin(a), 0, Math.cos(a)], 0x6a6448); }
  return { radius: 0.35, height: 1.05, ao: 0.7, aoH: 0.6 };
};

function skull(b, x, y, z, s, ry = 0, col = C.bone) {
  b.group({ p: [x, y, z], r: [0, ry, 0], s }, () => {
    b.ico(0.16, 1, col, { p: [0, 0.16, 0], s: [0.9, 0.85, 1.1] });
    b.box(0.18, 0.1, 0.16, col, { p: [0, 0.02, 0.1] });
    b.cbox(0.05, 0.05, 0.02, 0x1a1612, { p: [-0.05, 0.17, 0.165], jit: 0 });
    b.cbox(0.05, 0.05, 0.02, 0x1a1612, { p: [0.05, 0.17, 0.165], jit: 0 });
  });
}
function longBone(b, x, z, len, ry, col = C.bone) {
  b.group({ p: [x, 0.04, z], r: [0, ry, 0] }, () => {
    b.limb([[-len / 2, 0, 0], [len / 2, 0, 0]], [0.035, 0.03], 4, col);
    b.ico(0.055, 0, col, { p: [-len / 2, 0, 0] }); b.ico(0.055, 0, col, { p: [len / 2, 0, 0] });
  });
}
DEFS.bones = (b, gb, v, R) => {
  if (v === 0) { skull(b, 0, 0, 0, 1, 0.5); longBone(b, 0.35, 0.2, 0.6, 0.4); longBone(b, -0.3, 0.3, 0.5, 2.0); }
  else if (v === 1) {
    // beast ribcage
    b.limb([[-0.8, 0.12, 0], [0, 0.18, 0], [0.8, 0.12, 0]], [0.06, 0.06, 0.05], 4, C.bone);
    for (let i = 0; i < 6; i++) {
      const x = -0.55 + i * 0.22, s = 1 - Math.abs(i - 2.5) * 0.12;
      for (const sz of [1, -1]) b.limb([[x, 0.18, 0], [x + 0.05, 0.5 * s, sz * 0.3 * s], [x + 0.1, 0.35 * s, sz * 0.55 * s], [x + 0.12, 0.02, sz * 0.6 * s]], [0.03, 0.03, 0.025, 0.015], 3, C.bone, { cap: false });
    }
    skull(b, 1.05, 0, 0.1, 1.3, 1.4);
  } else if (v === 2) { for (let i = 0; i < 5; i++) longBone(b, (R() - 0.5) * 1.0, (R() - 0.5) * 0.8, 0.4 + R() * 0.35, R() * PI); skull(b, 0.1, 0, -0.1, 0.9, -0.4); }
  else { skull(b, 0, 0, 0, 1, 0.2); skull(b, 0.3, 0, 0.15, 0.9, -0.5); skull(b, 0.12, 0.25, 0.05, 0.9, 0.9); skull(b, -0.25, 0, 0.2, 0.85, 1.0); }
  return { radius: v === 1 ? 1.1 : 0.6, height: v === 1 ? 0.55 : 0.5, ao: 0.7, aoH: 0.3 };
};

DEFS.stump = (b, gb, v, R) => {
  const col = [0x5a4a3e, 0x4e4640, 0x5e5044, 0x4a4038][v];
  const r = [0.45, 0.55, 0.35, 0.6][v], h = [0.6, 0.9, 0.45, 0.5][v];
  b.add(new THREE.CylinderGeometry(r * 0.9, r, h, 8, 2).translate(0, h / 2, 0), col, { jag: 0.08, jit: 0.15 });
  b.cyl(r * 0.82, r * 0.82, 0.02, 8, 0x8a7458, { p: [0, h, 0] });
  b.cyl(r * 0.45, r * 0.45, 0.025, 8, 0x6e5a44, { p: [0, h, 0] });
  if (v === 1) b.cone(r * 0.4, 0.5, 4, col, { p: [r * 0.4, h, 0], r: [0, 0, -0.2], jag: 0.05 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + R() * 0.6;
    b.limb([[Math.cos(a) * r * 0.6, h * 0.5, Math.sin(a) * r * 0.6], [Math.cos(a) * r * 1.3, 0.1, Math.sin(a) * r * 1.3], [Math.cos(a) * r * 1.9, -0.05, Math.sin(a) * r * 1.9]], [r * 0.3, r * 0.15, 0.02], 4, col);
  }
  if (v === 3) { b.cbox(0.06, 0.4, 0.06, C.wood, { p: [0, h + 0.15, 0], r: [0.2, 0, 0.3] }); b.cbox(0.25, 0.1, 0.05, C.iron, { p: [-0.05, h + 0.02, 0], r: [0.2, 0, 0.3] }); }
  return { radius: r * 1.3, height: h + 0.1, ao: 0.6, aoH: 0.4 };
};

// =============================================================================================
// MIRE
// =============================================================================================
DEFS.willow = (b, gb, v, R) => {
  const bark = [0x4a4438, 0x423e34, 0x4e4a3e, 0x46403a][v];
  const leaf = [0x55603e, 0x4c573c, 0x5c6442, 0x525a44][v];
  const H = [3.0, 3.4, 2.6, 3.2][v];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + R() * 0.5;
    b.limb([[0, 0.6, 0], [Math.cos(a) * 0.6, 0.2, Math.sin(a) * 0.6], [Math.cos(a) * 1.1, -0.05, Math.sin(a) * 1.1]], [0.25, 0.14, 0.04], 4, bark);
  }
  const lx = (R() - 0.5) * 0.6, lz = (R() - 0.5) * 0.6;
  const trunk = [[0, -0.1, 0], [lx * 0.3, H * 0.35, lz * 0.3], [lx * 0.8, H * 0.7, lz * 0.8], [lx, H, lz]];
  b.limb(trunk, [0.45, 0.36, 0.3, 0.24], 7, bark, { jit: 0.12 });
  const nb = 6 + (v % 2);
  for (let i = 0; i < nb; i++) {
    const a = (i / nb) * TAU + R() * 0.4;
    const L = 1.8 + R() * 1.1;
    const sy = H * (0.75 + R() * 0.25);
    const p0 = V3(lx * (sy / H), sy, lz * (sy / H));
    const out = V3(Math.cos(a), 0, Math.sin(a));
    const pts = [p0, p0.clone().addScaledVector(out, L * 0.35).add(V3(0, 0.9, 0)), p0.clone().addScaledVector(out, L * 0.75).add(V3(0, 0.9, 0)), p0.clone().addScaledVector(out, L).add(V3(0, 0.4, 0))];
    b.limb(pts, [0.16, 0.11, 0.07, 0.03], 4, bark);
    // hanging fronds along the branch
    const nf = 8;
    for (let f = 0; f < nf; f++) {
      const t = 0.3 + (f / nf) * 0.7;
      const k = Math.min(2, Math.floor(t * 3));
      const tt = t * 3 - k;
      const pa = pts[k].clone().lerp(pts[k + 1], tt);
      const len = 1.8 + R() * 1.6;
      const side = V3(-out.z, 0, out.x);
      const sway = (R() - 0.5) * 0.3;
      const bot = Math.max(0.35, pa.y - len);
      const ro = V3(pa.x, 0, pa.z).normalize(); const sd = V3(-ro.z, 0, ro.x);
      const o1 = 0.35 + sway, o2 = 0.55 + sway;
      b.ribbon([[pa.x, pa.y + 0.08, pa.z], [pa.x + ro.x * o1, pa.y - 0.25, pa.z + ro.z * o1], [pa.x + ro.x * o2, (pa.y + bot) / 2, pa.z + ro.z * o2], [pa.x + ro.x * (o2 + 0.05), bot, pa.z + ro.z * (o2 + 0.05)]], [0.5, 0.45, 0.32, 0.05], [sd.x, 0, sd.z], leaf, { jit: 0.2, grad: [0.65, 1.1], col2: 0x6e7a4a });
    }
    // leafy clump on top of the arc
  }
  b.ico(0.6, 0, leaf, { p: [lx, H + 0.6, lz], s: [1.3, 0.5, 1.3], jag: 0.35, jseed: 77 + v });
  return { radius: 0.6, height: H + 1.4, ao: 0.55, aoH: 1.2, top: { col: 0x5a6a40, amt: 0.3, thr: 0.6 } };
};

DEFS.reed = (b, gb, v, R) => {
  const col = [0x6a6a40, 0x5e6040, 0x72704a, 0x5a5a3a][v];
  const n = 12 + v * 2;
  for (let i = 0; i < n; i++) {
    const a = R() * TAU, r = Math.sqrt(R()) * 0.35;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const h = 0.9 + R() * 0.9;
    const la = R() * TAU, lean = 0.05 + R() * 0.25;
    const tx = x + Math.cos(la) * lean * h, tz = z + Math.sin(la) * lean * h;
    b.ribbon([[x, 0, z], [lerp(x, tx, 0.4), h * 0.5, lerp(z, tz, 0.4)], [tx, h, tz]], [0.07, 0.05, 0.005], [-Math.sin(la + 0.6), 0, Math.cos(la + 0.6)], col, { jit: 0.2, grad: [0.7, 1.1], col2: 0x8a8650 });
    if (i % 4 === 0) {
      // cattail
      b.limb([[x, 0, z], [lerp(x, tx, 0.5), h * 0.6, lerp(z, tz, 0.5)], [tx, h + 0.25, tz]], [0.015, 0.012], 3, 0x5a5a38, { cap: false });
      b.cyl(0.045, 0.045, 0.22, 5, 0x4a3424, { p: [lerp(x, tx, 0.95), h - 0.05, lerp(z, tz, 0.95)], r: [Math.sin(la) * lean, 0, -Math.cos(la) * lean] });
    }
  }
  return { radius: 0.4, height: 1.8, ao: 0.55, aoH: 0.8 };
};

DEFS.mushroom = (b, gb, v, R) => {
  const capC = [0x3fe0c0, 0x8ee05a, 0x5fd8e8, 0x6af0a0][v];
  const stem = 0xb8b4a0;
  const n = 3 + (v % 3) + (v === 1 ? 2 : 0);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + R() * 0.8, r = i === 0 ? 0 : 0.2 + R() * 0.3;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const s = i === 0 ? 1 : 0.45 + R() * 0.45;
    const h = (0.55 + R() * 0.25) * s, cr = 0.26 * s;
    const lean = [(R() - 0.5) * 0.4, 0, (R() - 0.5) * 0.4];
    b.group({ p: [x, 0, z], r: lean }, () => {
      b.cyl(cr * 0.28, cr * 0.38, h, 5, stem, { col2: 0xd8d4c0 });
      b.lathe([[cr * 0.35, h - 0.02], [cr * 0.95, h + cr * 0.05]], 7, 0x2a3a34, {}); // gills underside
      // tiny ring
      b.cyl(cr * 0.4, cr * 0.4, 0.03, 5, stem, { p: [0, h * 0.7, 0] });
    });
    gb.group({ p: [x, 0, z], r: lean }, () => {
      gb.lathe([[cr * 0.95, h + cr * 0.05], [cr * 1.0, h + cr * 0.2], [cr * 0.8, h + cr * 0.5], [cr * 0.4, h + cr * 0.68], [0, h + cr * 0.72]], 7, capC, { mul: 1.3, grad: [1.4, 0.9] });
      gb.cyl(cr * 0.2, cr * 0.3, h * 0.8, 5, capC, { mul: 0.35 });
    });
  }
  // glowing spores on the ground
  for (let i = 0; i < 4; i++) gb.ico(0.025, 0, capC, { p: [(R() - 0.5) * 0.8, 0.03, (R() - 0.5) * 0.8], mul: 1.5 });
  return { radius: 0.45, height: 0.9, ao: 0.6, aoH: 0.4, glowColor: capC, light: { color: capC, intensity: 1.2, distance: 4.5, y: 0.8 } };
};

DEFS.log = (b, gb, v, R) => {
  const col = [0x4e4236, 0x4a3e34, 0x544838, 0x463c32][v];
  const L = [3.0, 2.4, 3.4, 2.0][v], r = [0.38, 0.32, 0.42, 0.3][v];
  b.group({ p: [0, r * 0.85, 0], r: [0, (R() - 0.5) * 0.3, PI / 2] }, () => {
    b.add(new THREE.CylinderGeometry(r * 0.92, r, L, 8, 3), col, { jag: 0.06, jit: 0.15 });
    b.cone(r * 0.9, 0.4, 8, col, { p: [0, L / 2, 0], jag: 0.12, jseed: 3 });
    b.cyl(r * 0.8, r * 0.8, 0.02, 8, 0x7a6448, { p: [0, -L / 2 - 0.01, 0] });
    b.cyl(0.08, 0.06, 0.5, 4, col, { p: [0, L * 0.15, 0], r: [0.9, 0, 0] });
  });
  // shelf fungus
  for (let i = 0; i < 3; i++) b.cyl(0.14, 0.12, 0.05, 6, 0x8a7a5a, { p: [(R() - 0.3) * L * 0.6, r * 0.9, r * 0.95], s: [1, 1, 0.6] });
  if (v === 2) b.limb([[-0.5, r * 1.6, 0], [-0.3, r * 2.2 + 0.4, 0.2], [0.0, r * 2.2 + 0.7, 0.1]], [0.05, 0.04, 0.02], 4, col);
  return { radius: L / 2, height: r * 1.8, ao: 0.55, aoH: 0.5, top: { col: 0x46582e, amt: 0.6, thr: 0.55 } };
};

DEFS.lily = (b, gb, v, R) => {
  const n = 3 + v;
  const pad = [0x3e5a2e, 0x46602e, 0x3a522c, 0x4a5a32];
  for (let i = 0; i < n; i++) {
    const a = R() * TAU, r = i === 0 ? 0 : 0.25 + R() * 0.4;
    const pr = 0.16 + R() * 0.2;
    b.add(new THREE.CircleGeometry(pr, 9, 0.4, TAU - 0.4).rotateX(-PI / 2), pad[(i + v) % 4], { p: [Math.cos(a) * r, 0.07 + i * 0.002, Math.sin(a) * r], r: [0, R() * TAU, 0], jit: 0.15 });
  }
  if (v % 2 === 1) {
    const fx = 0.05, fz = 0.05;
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; b.cone(0.045, 0.12, 3, 0xd8c8d0, { p: [fx + Math.cos(a) * 0.04, 0.08, fz + Math.sin(a) * 0.04], r: [Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7] }); }
    b.ico(0.03, 0, 0xd8c060, { p: [fx, 0.12, fz] });
  }
  return { radius: 0.6, height: 0.15, ao: 1, aoH: 0.1 };
};

DEFS.mire_rock = (b, gb, v, R) => {
  const col = [0x4a463e, 0x42403a, 0x4e483e, 0x3e3c36][v];
  rockGeo(b, [0.8, 1.1, 0.6, 1.3][v], col, { p: [0, 0.2, 0], seed: 50 + v, s: [1.1, 0.6, 0.9] });
  if (v > 0) rockGeo(b, 0.4, col, { p: [0.9, 0.05, 0.3], seed: 60 + v, det: 0 });
  return { radius: [0.8, 1.1, 0.7, 1.3][v], height: [0.6, 0.8, 0.5, 0.9][v], ao: 0.5, aoH: 0.4, top: { col: 0x46552e, amt: 0.6, thr: 0.55 } };
};

// =============================================================================================
// VAULTS
// =============================================================================================
DEFS.stalagmite = (b, gb, v, R) => {
  const col = [0x4a4240, 0x524840, 0x463e3c, 0x4e4442][v];
  const one = (x, z, h, r, seed) => {
    const pts = [];
    for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push([r * Math.pow(1 - t, 1.3) * (1 + (i === 0 ? 0.2 : 0)), t * h]); }
    pts[6][0] = 0;
    b.lathe(pts, 7, col, { p: [x, -0.05, z], jag: r * 0.35, jseed: seed, col2: 0x6a6058, r: [(R() - 0.5) * 0.15, 0, (R() - 0.5) * 0.15] });
  };
  const H = [3.0, 2.2, 3.8, 1.6][v];
  one(0, 0, H, 0.55 + H * 0.06, v);
  one(0.55, 0.3, H * 0.45, 0.3, v + 10);
  if (v !== 3) one(-0.4, 0.45, H * 0.3, 0.22, v + 20);
  if (v === 2) one(-0.3, -0.55, H * 0.55, 0.35, v + 30);
  return { radius: 0.7, height: H, ao: 0.5, aoH: 0.8 };
};

DEFS.cave_rock = (b, gb, v, R) => {
  // jagged basalt mass with columnar jointing; tiles into convincing cave walls when placed densely
  const col = [0x45403e, 0x484240, 0x3e3a3a, 0x4a4442][v];
  const Hc = [3.6, 4.4, 3.0, 5.0][v];
  // core mass
  b.add(new THREE.IcosahedronGeometry(1.0, 1), col, { p: [0, Hc * 0.32, 0], s: [1.9, Hc * 0.42, 1.9], jag: 0.55, jseed: v * 11, jit: 0.2, grad: [0.75, 1.05] });
  const sp = 0.72;
  for (let q = -3; q <= 3; q++) for (let r = -3; r <= 3; r++) {
    const x = (q + r * 0.5) * sp, z = r * sp * 0.866;
    const d = Math.hypot(x, z);
    if (d > 1.75 || R() < 0.12) continue;
    const h = Math.max(0.8, Hc * (1 - Math.pow(d / 2.2, 2) * 0.75) * (0.75 + R() * 0.35));
    const rr = sp * 0.6;
    const g = new THREE.CylinderGeometry(rr * 0.9, rr, h, 6, 1).toNonIndexed();
    const p = g.attributes.position, tilt = 0.25 + R() * 0.45, ta = R() * TAU;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, p.getY(i) + (Math.cos(ta) * p.getX(i) + Math.sin(ta) * p.getZ(i)) * tilt);
    b.add(g.translate(0, h / 2, 0), col, { p: [x, -0.1, z], r: [(R() - 0.5) * 0.1 - z * 0.04, R(), (R() - 0.5) * 0.1 + x * 0.04], jit: 0.2, grad: [0.7, 1.05], mul: 0.85 + R() * 0.3 });
  }
  // skirt of fallen blocks
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + R() * 0.5; rockGeo(b, 0.45 + R() * 0.3, col, { p: [Math.cos(a) * 1.75, 0.1, Math.sin(a) * 1.75], seed: i + v * 7, det: 0, s: [1, 0.75, 1] }); }
  return { radius: 1.9, height: Hc + 0.5, ao: 0.4, aoH: 1.8, top: { col: 0x5e5854, amt: 0.4, thr: 0.8 } };
};

DEFS.crystal = (b, gb, v, R) => {
  const gc = [0xff7a2a, 0xff9a3a, 0xff5a1a, 0xffb040][v];
  rockGeo(b, 0.7, 0x3a3230, { p: [0, 0.05, 0], seed: 70 + v, s: [1.2, 0.45, 1.0] });
  const n = 5 + v;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + R() * 0.5, r = i === 0 ? 0 : 0.25 + R() * 0.3;
    const h = (i === 0 ? 1.8 : 0.6 + R() * 1.0) * (v === 2 ? 1.2 : 1), cr = i === 0 ? 0.2 : 0.08 + R() * 0.08;
    const tilt = i === 0 ? 0.05 : 0.35 + R() * 0.3;
    const pts = [[0, 0], [cr, 0], [cr * 1.1, h * 0.75], [0, h]];
    gb.lathe(pts, 6, gc, { p: [Math.cos(a) * r, 0.1, Math.sin(a) * r], r: [Math.sin(a) * tilt, 0, -Math.cos(a) * tilt], mul: 0.9 + R() * 0.3, grad: [1.3, 0.55], col2: 0xffb060, jit: 0.25 });
  }
  return { radius: 0.8, height: 2.0, ao: 0.6, aoH: 0.4, glowColor: gc, light: { color: gc, intensity: 3, distance: 7, y: 1.2 } };
};

DEFS.kiln = (b, gb, v, R) => {
  const bc = [C.brick, 0x6e3a2a, 0x7e4632, 0x6a4030][v];
  const rows = 7, R0 = 1.3, H = 2.2;
  b.cyl(R0 + 0.2, R0 + 0.3, 0.3, 10, C.stoneD, { jit: 0.2 });
  for (let i = 0; i < rows; i++) {
    const t0 = i / rows, t1 = (i + 1) / rows;
    const r0 = R0 * Math.cos(t0 * PI * 0.42), r1 = R0 * Math.cos(t1 * PI * 0.42);
    b.cyl(r1, r0, H / rows, 10, bc, { p: [0, 0.3 + t0 * H, 0], r: [0, i * 0.31, 0], jit: 0.3 });
  }
  // mouth (front +z): arched stone frame + glowing interior
  b.box(1.15, 1.1, 0.5, C.stoneD, { p: [0, 0.3, R0 - 0.1] });
  b.cyl(0.58, 0.58, 0.5, 8, C.stoneD, { p: [0, 1.4, R0 - 0.35], r: [PI / 2, 0, 0], arc: PI });
  b.box(0.75, 0.75, 0.2, 0x1a0e0a, { p: [0, 0.45, R0 + 0.06], jit: 0 });
  gb.box(0.66, 0.6, 0.06, C.ember, { p: [0, 0.48, R0 + 0.14], mul: 2.4, grad: [1.3, 0.6] });
  gb.add(flameGeometry(0.22, 0.45, 3), C.flame, { p: [-0.12, 0.5, R0 + 0.12], mul: 2.5 });
  gb.add(flameGeometry(0.18, 0.35, 5), C.flame, { p: [0.15, 0.5, R0 + 0.12], mul: 2.5 });
  // chimney
  b.cyl(0.3, 0.38, 1.4, 6, bc, { p: [0, 0.3 + H - 0.3, -0.1], jit: 0.3 });
  b.cyl(0.38, 0.38, 0.12, 6, C.iron, { p: [0, 0.3 + H + 1.1, -0.1] });
  gb.disc(0.25, 6, C.ember, { p: [0, 0.3 + H + 1.23, -0.1], mul: 1.6 });
  // iron bands & tools
  b.torus(R0 * 0.98, 0.04, 3, 14, C.iron, { p: [0, 0.75, 0], r: [PI / 2, 0, 0] });
  if (v % 2) { b.cbox(0.05, 1.6, 0.05, C.iron, { p: [0.9, 0.75, R0], r: [0.3, 0, 0.2] }); b.box(0.5, 0.6, 0.5, C.iron, { p: [-1.3, 0, 0.9] }); }
  return { radius: 1.5, height: H + 1.9, ao: 0.55, aoH: 0.8, glowColor: C.ember, light: { color: 0xff6a1a, intensity: 6, distance: 9, y: 0.8, z: 1.6 } };
};

function chainGeo(b, x, yTop, z, n, ry = 0, col = C.iron) {
  const lk = 0.16;
  for (let i = 0; i < n; i++) b.torus(0.075, 0.024, 3, 4, col, { p: [x, yTop - i * lk - 0.08, z], r: [0, ry + (i % 2) * PI / 2, PI / 2], s: [1, 1.45, 1] });
  return yTop - n * lk;
}
DEFS.chains = (b, gb, v, R) => {
  const wc = 0x3e3028;
  if (v === 0 || v === 2) {
    const H = 3.0;
    b.box(0.25, H, 0.25, wc, { p: [-0.9, 0, 0] });
    b.box(1.6, 0.22, 0.22, wc, { p: [-0.25, H - 0.22, 0] });
    b.cbox(0.12, 0.9, 0.12, wc, { p: [-0.6, H - 0.55, 0], r: [0, 0, -PI / 4] });
    const e1 = chainGeo(b, 0.0, H - 0.22, 0, v === 2 ? 10 : 8);
    b.limb([[0, e1, 0], [0.02, e1 - 0.15, 0.08], [0, e1 - 0.2, 0.02]], [0.025, 0.025, 0.02], 3, C.ironL);
    const e2 = chainGeo(b, 0.4, H - 0.22, 0, 6, 0.5);
    b.torus(0.15, 0.04, 3, 8, C.ironL, { p: [0.4, e2 - 0.05, 0], r: [0.2, 0, 0] });
    b.cyl(0.35, 0.4, 0.15, 6, C.stoneD, { p: [-0.9, 0, 0] });
  } else {
    // iron frame with three chains and a shackle on the ground
    const H = 2.6;
    for (const x of [-0.9, 0.9]) b.box(0.18, H, 0.18, C.iron, { p: [x, 0, 0] });
    b.box(2.0, 0.16, 0.16, C.iron, { p: [0, H, 0] });
    for (const [x, n] of [[-0.45, 7], [0.05, 10], [0.5, 5]]) { const e = chainGeo(b, x, H, 0, n, x); if (n > 8) { b.torus(0.12, 0.035, 3, 8, C.ironL, { p: [x, 0.12, 0.15], r: [PI / 2, 0, 0] }); } else b.torus(0.12, 0.035, 3, 8, C.ironL, { p: [x, e - 0.05, 0] }); }
    if (v === 3) skull(b, 0.3, 0, 0.35, 0.9, 0.3);
  }
  return { radius: 1.0, height: 3.0, ao: 0.6, aoH: 0.6 };
};

// flat (upward-facing) tapered strip in XZ at height y
function flatStrip(pts, widths, y) {
  const pos = [];
  const L = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], c = pts[Math.min(pts.length - 1, i + 1)];
    let dx = c[0] - a[0], dz = c[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const w = widths[i] / 2;
    L.push([pts[i][0] - dz * w, pts[i][1] + dx * w, pts[i][0] + dz * w, pts[i][1] - dx * w]);
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az, bx, bz] = L[i], [cx, cz, dx, dz] = L[i + 1];
    // ensure upward winding (counter-clockwise seen from above => normal +y)
    const tri = (p, q, r) => { const cr = (q[0] - p[0]) * (r[2] - p[2]) - (q[2] - p[2]) * (r[0] - p[0]); if (cr > 0) pos.push(...p, ...r, ...q); else pos.push(...p, ...q, ...r); };
    tri([ax, y, az], [bx, y, bz], [cx, y, cz]);
    tri([bx, y, bz], [dx, y, dz], [cx, y, cz]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}
DEFS.lava_crack = (b, gb, v, R) => {
  const paths = [];
  const walk = (x, z, a, len, w, depth) => {
    const pts = [[x, z]], ws = [w];
    const n = Math.max(3, Math.round(len / 0.3));
    for (let i = 1; i <= n; i++) { a += (R() - 0.5) * 0.9; x += Math.cos(a) * len / n; z += Math.sin(a) * len / n; pts.push([x, z]); ws.push(w * (1 - (i / n) * 0.85)); }
    paths.push([pts, ws]);
    if (depth > 0) for (let k = 0; k < 2; k++) { const i = 1 + Math.floor(R() * (n - 1)); walk(pts[i][0], pts[i][1], a + (R() < 0.5 ? 1 : -1) * (0.6 + R() * 0.6), len * 0.5, ws[i] * 0.7, depth - 1); }
  };
  const L = [3.2, 2.4, 4.0, 2.0][v];
  const a0 = R() * TAU;
  walk(-Math.cos(a0) * L / 2, -Math.sin(a0) * L / 2, a0, L, 0.32, 2);
  if (v === 2) walk(0.3, 0.2, a0 + 2.2, L * 0.6, 0.22, 1);
  for (const [pts, ws] of paths) {
    b.add(flatStrip(pts, ws.map(w => w * 2.6 + 0.12), 0.008), 0x1a1210, { jit: 0.2 }); // scorched rim
    gb.add(flatStrip(pts, ws.map(w => w * 1.8), 0.015), 0xc8300a, { mul: 1.2 });       // dim halo
    gb.add(flatStrip(pts, ws, 0.02), C.ember, { mul: 2.4 });                            // hot core
    gb.add(flatStrip(pts, ws.map(w => w * 0.4), 0.025), 0xffc060, { mul: 2.6 });
  }
  return { radius: L / 2, height: 0.05, ao: 1, aoH: 0.1, glowColor: C.ember, light: { color: 0xff5a10, intensity: 2.5, distance: 6, y: 0.6 } };
};

// =============================================================================================
// CATHEDRAL
// =============================================================================================
function clusterShaft(b, h, r, col, y0 = 0) {
  b.cyl(r, r, h, 8, col, { p: [0, y0, 0], jit: 0.06 });
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + PI / 4; b.cyl(r * 0.38, r * 0.38, h, 6, col, { p: [Math.cos(a) * r * 0.95, y0, Math.sin(a) * r * 0.95], jit: 0.06, mul: 1.05 }); }
}
function pillarBase(b, col) {
  b.box(1.5, 0.45, 1.5, C.marbleD, { jit: 0.1 });
  b.cyl(0.72, 0.8, 0.25, 8, col, { p: [0, 0.45, 0], r: [0, PI / 8, 0] });
  b.cyl(0.62, 0.72, 0.2, 8, col, { p: [0, 0.7, 0], r: [0, PI / 8, 0] });
}
DEFS.pillar = (b, gb, v, R) => {
  const col = [C.marble, 0xa8a49a, 0xb4b0a6, 0xa09c94][v];
  const H = [8.0, 7.5, 8.5, 7.8][v];
  pillarBase(b, col);
  const sh = H - 0.9 - 1.3;
  clusterShaft(b, sh, 0.45, col, 0.9);
  // rings
  b.cyl(0.6, 0.6, 0.12, 8, C.marbleD, { p: [0, 0.9 + sh * 0.45, 0] });
  // capital
  const yc = 0.9 + sh;
  b.lathe([[0.5, 0], [0.55, 0.15], [0.8, 0.6], [0.95, 0.8], [0, 0.8]], 8, col, { p: [0, yc, 0], r: [0, PI / 8, 0] });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.cone(0.12, 0.35, 3, C.marbleD, { p: [Math.cos(a) * 0.62, yc + 0.55, Math.sin(a) * 0.62], r: [PI, 0, 0], ro: 'XYZ' }); }
  b.box(1.4, 0.3, 1.4, C.marbleD, { p: [0, yc + 0.8, 0] });
  // springing ribs (stubs of vaulting)
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; b.cbox(0.3, 0.9, 0.3, col, { p: [Math.cos(a) * 0.65, yc + 1.25, Math.sin(a) * 0.65], r: [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5], jit: 0.1 }); }
  // damage & dust
  if (v === 1) b.ico(0.3, 0, col, { p: [0.7, 0.15, 0.6], jag: 0.15 });
  if (v === 3) { for (let i = 0; i < 3; i++) b.ribbon([[0.2 * i - 0.2, yc + 0.1, 0.62], [0.2 * i - 0.15, yc - 0.6 - i * 0.3, 0.6]], [0.25, 0.02], [1, 0, 0], C.silk, { mul: 0.9 }); }
  return { radius: 0.8, height: H, ao: 0.5, aoH: 1.5, top: { col: 0xd0ccc0, amt: 0.3, thr: 0.8 } };
};

DEFS.broken_pillar = (b, gb, v, R) => {
  const col = [C.marble, 0xa8a49a, 0xb4b0a6, 0xa09c94][v];
  pillarBase(b, col);
  const h = [2.6, 1.6, 3.6, 0.6][v];
  clusterShaft(b, h, 0.45, col, 0.9);
  // jagged break
  b.add(new THREE.ConeGeometry(0.55, 0.8, 7, 2), col, { p: [0, 0.9 + h + 0.15, 0], jag: 0.35, jagY: 1.5, jseed: v, s: [1, 0.8, 1] });
  // fallen drums
  const n = v === 3 ? 3 : 2;
  for (let i = 0; i < n; i++) {
    const a = 0.6 + i * 0.5 + R() * 0.3, d = 1.4 + i * 1.1;
    b.group({ p: [Math.cos(a) * d, 0.45, Math.sin(a) * d], r: [0, a + PI / 2 + (R() - 0.5) * 0.4, PI / 2] }, () => clusterShaft(b, 0.9 + R() * 0.4, 0.45, col, -0.5));
  }
  for (let i = 0; i < 5; i++) b.ico(0.12 + R() * 0.15, 0, col, { p: [(R() - 0.5) * 2.6, 0.05, (R() - 0.5) * 2.6], jag: 0.08, jseed: i });
  return { radius: 0.85, height: 0.9 + h + 0.6, ao: 0.5, aoH: 0.8, top: { col: 0xd0ccc0, amt: 0.35, thr: 0.75 } };
};

const BRAZIER_Y = 1.15;
DEFS.brazier = (b, gb, v, R) => {
  // iron tripod with a fire bowl; fire itself comes from buildBrazierFlame()
  if (v % 2 === 0) {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + PI / 6;
      b.limb([[Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62], [Math.cos(a) * 0.45, 0.45, Math.sin(a) * 0.45], [Math.cos(a) * 0.32, 0.9, Math.sin(a) * 0.32], [Math.cos(a) * 0.42, BRAZIER_Y - 0.1, Math.sin(a) * 0.42]], [0.05, 0.045, 0.04, 0.04], 4, C.iron);
      b.cone(0.09, 0.12, 4, C.iron, { p: [Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62] });
    }
    b.torus(0.33, 0.03, 3, 9, C.iron, { p: [0, 0.5, 0], r: [PI / 2, 0, 0] });
  } else {
    // stone pedestal
    b.cyl(0.45, 0.55, 0.25, 8, C.marbleD);
    b.cyl(0.2, 0.3, 0.7, 8, C.marble, { p: [0, 0.25, 0] });
    b.cyl(0.35, 0.22, 0.15, 8, C.marbleD, { p: [0, 0.9, 0] });
  }
  b.lathe([[0.15, BRAZIER_Y - 0.25], [0.45, BRAZIER_Y - 0.15], [0.62, BRAZIER_Y + 0.05], [0.66, BRAZIER_Y + 0.12], [0.58, BRAZIER_Y + 0.1], [0.0, BRAZIER_Y - 0.05]], 9, C.iron, { jit: 0.1 });
  b.torus(0.64, 0.035, 3, 9, C.ironL, { p: [0, BRAZIER_Y + 0.1, 0], r: [PI / 2, 0, 0] });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.cone(0.05, 0.22, 4, C.iron, { p: [Math.cos(a) * 0.62, BRAZIER_Y + 0.1, Math.sin(a) * 0.62], r: [-Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3] }); }
  // coals: dark body lumps + dim glowing embers (stay visible when the flame is snuffed)
  for (let i = 0; i < 7; i++) { const a = R() * TAU, r = R() * 0.35; b.ico(0.1, 0, 0x2a2420, { p: [Math.cos(a) * r, BRAZIER_Y + 0.02, Math.sin(a) * r], jag: 0.05 }); }
  gb.disc(0.5, 9, 0xff4a10, { p: [0, BRAZIER_Y + 0.0, 0], mul: 1.1 });
  return { radius: 0.65, height: BRAZIER_Y + 0.25, ao: 0.6, aoH: 0.5, glowColor: 0xff4a10, light: { color: 0xff9a40, intensity: 8, distance: 11, y: BRAZIER_Y + 0.8 } };
};

DEFS.altar = (b, gb, v, R) => {
  const sc = [0xa8a49a, 0x9a968e, 0xb0aaa0, 0x8e8a84][v];
  b.box(3.4, 0.25, 2.4, C.marbleD, { jit: 0.1 });
  b.box(3.0, 0.25, 2.0, sc, { p: [0, 0.25, 0], jit: 0.1 });
  b.box(2.2, 0.85, 1.0, sc, { p: [0, 0.5, -0.2], jit: 0.08 });
  b.box(2.45, 0.15, 1.2, C.marbleD, { p: [0, 1.35, -0.2] });
  // carved panels
  for (const x of [-0.7, 0, 0.7]) b.box(0.45, 0.5, 0.05, C.marbleD, { p: [x, 0.65, 0.31] });
  // cloth runner
  const cc = [0x4a2a4a, 0x5a2420, 0x3a2a4a, 0x4a3a2a][v];
  b.box(0.7, 0.02, 1.25, cc, { p: [0, 1.5, -0.2] });
  b.ribbon([[0, 1.5, 0.43], [0, 1.1, 0.44], [0, 0.8, 0.42]], [0.7, 0.68, 0.6], [1, 0, 0], cc);
  b.ribbon([[0, 0.8, 0.42], [0, 0.65, 0.42]], [0.6, 0.02], [1, 0, 0], cc);
  // moth sigil (gold)
  b.ribbon([[0, 1.25, 0.46], [0, 1.0, 0.46]], [0.35, 0.1], [1, 0, 0], C.gold);
  // candles & bowl
  const cands = [[-0.95, -0.4], [-0.75, -0.1], [-0.85, 0.1], [0.9, -0.35], [0.8, 0.05], [1.0, -0.1]];
  cands.forEach(([x, z], i) => {
    const h = 0.15 + ((i * 37) % 10) / 30;
    b.cyl(0.045, 0.05, h, 5, 0xd8ceb0, { p: [x, 1.5, z - 0.2] });
    gb.add(flameGeometry(0.04, 0.13, i, 0.5, 4), C.flame, { p: [x, 1.5 + h, z - 0.2], mul: 1.6 });
  });
  b.lathe([[0, 0], [0.2, 0.02], [0.3, 0.15], [0.26, 0.16]], 8, C.brass, { p: [0, 1.52, -0.45] });
  if (v === 2) skull(b, 0.35, 1.5, -0.5, 1.0, -0.3);
  if (v === 3) b.ico(0.5, 0, sc, { p: [1.4, 0.4, 0.9], jag: 0.25 });
  return { radius: 1.6, height: 1.9, ao: 0.5, aoH: 0.8, glowColor: C.flame, light: { color: 0xffb060, intensity: 2.5, distance: 6, y: 2.0 } };
};

DEFS.pew = (b, gb, v, R) => {
  const wc = [0x6a4a32, 0x5e432e, 0x70503a, 0x5a4230][v];
  const L = 2.6;
  const leg = (x, rz = 0) => { b.box(0.08, 0.95, 0.55, wc, { p: [x, 0, -0.05], r: [0, 0, rz] }); };
  if (v === 0) {
    leg(-L / 2 + 0.1); leg(L / 2 - 0.1); leg(0);
    b.box(L, 0.07, 0.45, wc, { p: [0, 0.42, 0] });
    b.box(L, 0.45, 0.06, wc, { p: [0, 0.5, -0.27], r: [-0.12, 0, 0] });
  } else if (v === 1) {
    // broken in the middle, one half collapsed
    leg(-L / 2 + 0.1); leg(-0.2);
    b.box(L * 0.55, 0.07, 0.45, wc, { p: [-L * 0.22, 0.42, 0] });
    b.box(L * 0.55, 0.45, 0.06, wc, { p: [-L * 0.22, 0.5, -0.27], r: [-0.12, 0, 0] });
    b.cbox(L * 0.45, 0.07, 0.45, wc, { p: [L * 0.27, 0.22, 0.05], r: [0, 0.1, -0.35] });
    b.cbox(L * 0.45, 0.4, 0.06, wc, { p: [L * 0.28, 0.3, -0.3], r: [-0.6, 0.15, -0.3] });
    for (let i = 0; i < 4; i++) b.cbox(0.3 + R() * 0.3, 0.04, 0.08, wc, { p: [0.3 + R() * 0.8, 0.03, 0.4 + R() * 0.3], r: [0, R() * 3, 0] });
  } else if (v === 2) {
    // toppled backwards
    b.group({ p: [0, 0, 0], r: [-PI / 2 + 0.1, 0, 0] }, () => {
      leg(-L / 2 + 0.1); leg(L / 2 - 0.1);
      b.box(L, 0.07, 0.45, wc, { p: [0, 0.42, 0.0] });
      b.box(L, 0.45, 0.06, wc, { p: [0, 0.5, -0.27] });
    });
  } else {
    leg(-L / 2 + 0.1, 0.05); leg(L / 2 - 0.1);
    b.box(L, 0.07, 0.45, wc, { p: [0, 0.42, 0], r: [0, 0, 0.03] });
    b.cbox(L * 0.6, 0.4, 0.06, wc, { p: [-0.4, 0.75, -0.3], r: [-0.12, 0, 0.12] });
    b.ribbon([[0.8, 0.5, -0.1], [0.8, 0.1, 0.3]], [0.5, 0.4], [1, 0, 0], C.silk, { mul: 0.8 });
  }
  return { radius: 1.35, height: 1.0, ao: 0.55, aoH: 0.5 };
};

DEFS.arch = (b, gb, v, R) => {
  const col = [C.marble, 0xa8a49a, 0xb4b0a6, 0xa09c94][v];
  const span = [4.0, 3.4, 4.6, 3.6][v], ph = [4.0, 3.5, 4.6, 3.2][v];
  const x0 = -span / 2;
  // full pillar on the left
  b.box(1.0, 0.4, 1.0, C.marbleD, { p: [x0, 0, 0] });
  b.box(0.75, ph, 0.75, col, { p: [x0, 0.4, 0], jit: 0.08 });
  b.box(0.95, 0.25, 0.95, C.marbleD, { p: [x0, 0.4 + ph, 0] });
  // pointed arch voussoirs from left springer, broken partway
  const R0 = span * 0.75, cx = x0 + R0; // pointed arch: left arc centre
  const yS = 0.65 + ph;
  const aApex = Math.acos(-(cx) / R0), full = PI - aApex;
  const nSeg = 8, stop = [6, 5, 7, 4][v];
  for (let i = 0; i < stop; i++) {
    const a0 = PI - (i / nSeg) * full, a1 = PI - ((i + 1) / nSeg) * full, am = (a0 + a1) / 2;
    const px = cx + Math.cos(am) * R0, py = yS + Math.sin(am) * R0;
    const segL = R0 * (a0 - a1) + 0.04;
    b.cbox(0.7, segL, 0.75, col, { p: [px, py, 0], r: [0, 0, am], jit: 0.12, mul: 0.92 + R() * 0.16 });
    b.cbox(0.2, segL, 0.85, C.marbleD, { p: [cx + Math.cos(am) * (R0 - 0.38), yS + Math.sin(am) * (R0 - 0.38), 0], r: [0, 0, am] });
  }
  // right side stump (if any)
  if (v !== 3) {
    b.box(1.0, 0.4, 1.0, C.marbleD, { p: [-x0, 0, 0] });
    b.add(new THREE.BoxGeometry(0.75, ph * 0.45, 0.75).translate(0, ph * 0.225, 0), col, { p: [-x0, 0.4, 0], jag: 0.15, jseed: 3 });
  }
  // fallen voussoirs & rubble
  for (let i = 0; i < 4; i++) b.cbox(0.55, 0.38, 0.6, col, { p: [(R() - 0.3) * span * 0.6, 0.18, (R() - 0.5) * 1.6 + 0.6], r: [R() * 0.6, R() * 3, R() * 0.6], jit: 0.12 });
  for (let i = 0; i < 4; i++) b.ico(0.15 + R() * 0.12, 0, col, { p: [(R() - 0.5) * span, 0.05, (R() - 0.5) * 2], jag: 0.08, jseed: i });
  return { radius: span / 2 + 0.5, height: yS + Math.sin(aApex) * R0, ao: 0.5, aoH: 1.2, top: { col: 0xd0ccc0, amt: 0.3, thr: 0.75 } };
};

DEFS.cocoon_cluster = (b, gb, v, R) => {
  const n = [3, 4, 2, 5][v];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + R(), r = i === 0 ? 0 : 0.45 + R() * 0.35;
    const h = (i === 0 ? 1.6 : 0.8 + R() * 0.7), w = h * 0.24;
    const lying = i > 0 && R() < 0.35;
    const pts = [];
    for (let k = 0; k <= 6; k++) { const t = k / 6; pts.push([w * Math.pow(Math.sin(t * PI), 0.8) * (1 - t * 0.25), t * h]); }
    b.group({ p: [Math.cos(a) * r, lying ? w * 0.8 : -0.05, Math.sin(a) * r], r: lying ? [PI / 2 - 0.1, a, 0] : [(R() - 0.5) * 0.25, 0, (R() - 0.5) * 0.25], ro: lying ? 'YXZ' : 'XYZ' }, () => {
      b.lathe(pts, 7, C.silk, { jag: w * 0.12, jseed: i * 5 + v, jit: 0.1, col2: 0xe8e2d4, grad: [0.8, 1.0] });
      // wrapping silk bands
      for (let k = 1; k < 3; k++) { const t = k / 3; const rr = w * Math.pow(Math.sin(t * PI), 0.8) * (1 - t * 0.25); b.torus(rr * 1.02, 0.02, 3, 6, 0xc8c0ae, { p: [0, t * h, 0], r: [PI / 2 + (R() - 0.5) * 0.4, 0, (R() - 0.5) * 0.4] }); }
    });
  }
  // web strands and silk mat
  b.add(new THREE.CircleGeometry(0.75, 7).rotateX(-PI / 2), 0x77726a, { p: [0, 0.015, 0], jit: 0.25, jag: 0.35, jagY: 0 });
  for (let i = 0; i < 6; i++) { const a = R() * TAU; b.limb([[0, 0.6 + R() * 0.6, 0], [Math.cos(a) * 1.2, 0.02, Math.sin(a) * 1.2]], [0.012, 0.008], 3, C.silk); }
  return { radius: 1.0, height: 1.6, ao: 0.6, aoH: 0.7 };
};

// ---------------------------------------------------------------------------------------------
// brazier flame (separate, show/hide-able). Place the group at the brazier's position (it already
// sits at the bowl height). group.userData.update(timeSeconds) animates flicker; .userData.light is
// the suggested light; `group.visible = false` snuffs it.
// ---------------------------------------------------------------------------------------------
let _flameMats = null;
export function buildBrazierFlame() {
  if (!_flameMats) {
    const R = mulberry32(4242);
    const parts = [
      [flameGeometry(0.46, 1.25, 1, 1.6, 8), 0xff5a10, 0.75],
      [flameGeometry(0.32, 0.95, 4, 1.4, 7), 0xff9a30, 0.65],
      [flameGeometry(0.16, 0.6, 7, 1.0, 6), 0xffd890, 0.6],
    ];
    _flameMats = parts.map(([g, c, k]) => ({ g, m: new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), transparent: true, opacity: 0.92, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: true }) }));
    const tb = new Builder(R, true);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.3; tb.add(flameGeometry(0.16, 0.55 + R() * 0.3, 20 + i), 0xff6a1a, { p: [Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3], r: [Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3], mul: 0.7 }); }
    _flameMats.push({ g: tb.build(), m: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }) });
  }
  const grp = new THREE.Group();
  grp.name = 'brazierFlame';
  const meshes = _flameMats.map(({ g, m }) => { const me = new THREE.Mesh(g, m); me.position.y = BRAZIER_Y - 0.02; grp.add(me); return me; });
  const seed = Math.random() * 100;
  grp.userData.light = { color: 0xff9a40, intensity: 8, distance: 11, y: BRAZIER_Y + 0.8 };
  grp.userData.update = (t) => {
    meshes.forEach((me, i) => {
      const f = 1 + Math.sin(t * (7 + i * 2.3) + seed + i) * 0.07 + Math.sin(t * 13.1 + seed * 2 + i) * 0.04;
      me.scale.set(1 + (f - 1) * 0.5, f, 1 + (f - 1) * 0.5);
      me.rotation.y = t * (0.6 + i * 0.35) + seed;
    });
  };
  return grp;
}
