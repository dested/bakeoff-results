/** All WGSL for the water itself. Units: 1 = one grid cell, 1 = one substep. */

const PARAMS = /* wgsl */ `
struct Params {
  W: u32, H: u32, cw: u32, ch: u32,
  gx: f32, gy: f32, flip: f32, ppc: f32,
  kOver: f32, kUnder: f32, thr: f32, vmax: f32,
  foamDecay: f32, frame: u32, lastSub: u32, maxN: u32,
  stirX: f32, stirY: f32, stirVX: f32, stirVY: f32,
  stirR: f32, dyeFade: f32, pad1: f32, pad2: f32,
};
@group(0) @binding(0) var<uniform> P: Params;
`;

export const FIXED = 65536;

/** New particles, laid out with a low-discrepancy sequence so they are born evenly spaced. */
export const EMIT = /* wgsl */ `
${PARAMS}
struct Emit { x: f32, y: f32, hw: f32, len: f32, vx: f32, vy: f32, dye: f32, n: u32, spread: f32, base: u32, p0: u32, p1: u32 };
@group(0) @binding(1) var<uniform> E: Emit;
@group(0) @binding(2) var<storage, read_write> pa: array<vec4u>;
@group(0) @binding(3) var<storage, read_write> pb: array<vec2u>;
@group(0) @binding(4) var<storage, read> counts: array<u32>;
@group(0) @binding(5) var<storage, read> geo: array<f32>;
@group(0) @binding(6) var<storage, read> rho: array<f32>;
@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= E.n) { return; }
  let dst = counts[0] + E.base + id.x;
  if (dst >= P.maxN) { return; }
  let k = counts[1] + E.base + id.x;
  // R2 sequence in 32 bit integers (exact, never degrades)
  let r = vec2f(vec2u(k * 3242174889u, k * 2447445414u)) / 4294967296.0;
  let dir = normalize(vec2f(E.vx, E.vy) + vec2f(0.0, 1e-5));
  let nrm = vec2f(-dir.y, dir.x);
  let side = r.x * 2.0 - 1.0;
  var x = vec2f(E.x, E.y) + nrm * side * E.hw + dir * r.y * E.len;
  var v = vec2f(E.vx, E.vy) + nrm * side * E.spread;
  let c = vec2i(floor(x));
  var ok = c.x > 1 && c.y > 4 && c.x < i32(P.W) - 2 && c.y < i32(P.H) - 2;
  if (ok) {
    let i = u32(c.y) * P.W + u32(c.x);
    ok = geo[i] > 0.0 && rho[i] < 1.2;
  }
  if (!ok) { x = vec2f(-1.0); }
  pa[dst] = vec4u(bitcast<vec2u>(x), pack2x16float(v), u32(E.dye * 255.0) | ((k * 2654435769u) & 0xff0000u));
  pb[dst] = vec2u(0u);
}`;

/** counts[0] is the live particle count, counts[1] everything ever poured (it seeds the sequence). */
export const COUNT_ADD = /* wgsl */ `
${PARAMS}
@group(0) @binding(1) var<storage, read_write> counts: array<u32>;
struct Add { n: u32 };
@group(0) @binding(2) var<uniform> A: Add;
@compute @workgroup_size(1)
fn main() {
  let n = min(counts[0] + A.n, P.maxN);
  counts[0] = n;
  counts[1] += A.n;
}`;

export const COUNT_SET = /* wgsl */ `
@group(0) @binding(0) var<storage, read_write> counts: array<u32>;
@group(0) @binding(1) var<storage, read> total: array<u32>;
@compute @workgroup_size(1)
fn main() {
  let n = total[arrayLength(&total) - 1u];
  counts[0] = n;
}`;

/** Sort key: 8x8 tiles, then cells inside the tile. Neighbours in space end up neighbours in memory. */
const KEY = /* wgsl */ `
fn keyOf(x: vec2f) -> u32 {
  let c = vec2u(x);
  return ((c.y >> 3u) * (P.W >> 3u) + (c.x >> 3u)) * 64u + (c.y & 7u) * 8u + (c.x & 7u);
}`;

export const SORT_COUNT = /* wgsl */ `
${PARAMS}
@group(0) @binding(1) var<storage, read> pa: array<vec4u>;
@group(0) @binding(2) var<storage, read> counts: array<u32>;
@group(0) @binding(3) var<storage, read_write> keys: array<atomic<u32>>;
${KEY}
@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= counts[0]) { return; }
  let x = bitcast<vec2f>(pa[id.x].xy);
  if (x.x < 0.0) { return; }
  atomicAdd(&keys[keyOf(x)], 1u);
}`;

export const SORT_SCATTER = /* wgsl */ `
${PARAMS}
@group(0) @binding(1) var<storage, read> pa: array<vec4u>;
@group(0) @binding(2) var<storage, read> counts: array<u32>;
@group(0) @binding(3) var<storage, read_write> keys: array<atomic<u32>>;
@group(0) @binding(4) var<storage, read> pb: array<vec2u>;
@group(0) @binding(5) var<storage, read_write> oa: array<vec4u>;
@group(0) @binding(6) var<storage, read_write> ob: array<vec2u>;
${KEY}
@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= counts[0]) { return; }
  let a = pa[id.x];
  let x = bitcast<vec2f>(a.xy);
  if (x.x < 0.0) { return; }
  let d = atomicAdd(&keys[keyOf(x)], 1u);
  oa[d] = a;
  ob[d] = pb[id.x];
}`;

const SCAN_HEAD = /* wgsl */ `
struct S { src: u32, n: u32, dst: u32, last: u32 };
@group(0) @binding(0) var<uniform> s: S;
@group(0) @binding(1) var<storage, read_write> k: array<u32>;
`;
export const SCAN_UP = /* wgsl */ `
${SCAN_HEAD}
var<workgroup> sum: atomic<u32>;
@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) id: vec3u, @builtin(local_invocation_index) li: u32, @builtin(workgroup_id) wid: vec3u) {
  if (id.x < s.n) { atomicAdd(&sum, k[s.src + id.x]); }
  workgroupBarrier();
  if (li == 0u) { k[s.dst + wid.x] = atomicLoad(&sum); }
}`;
export const SCAN_DOWN = /* wgsl */ `
${SCAN_HEAD}
var<workgroup> a: array<u32, 256>;
@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) id: vec3u, @builtin(local_invocation_index) li: u32, @builtin(workgroup_id) wid: vec3u) {
  var mine = 0u;
  if (id.x < s.n) { mine = k[s.src + id.x]; }
  a[li] = mine;
  for (var b = 0u; b < 8u; b++) {
    workgroupBarrier();
    if ((li & (1u << b)) != 0u) { a[li] += a[((li >> b) << b) - 1u]; }
  }
  workgroupBarrier();
  var base = 0u;
  if (s.last == 0u) { base = k[s.dst + wid.x]; }
  if (id.x < s.n) { k[s.src + id.x] = base + a[li] - mine; }
}`;

/**
 * Particles to grid: an affine (APIC) transfer onto a staggered grid, in fixed point.
 * The particles are sorted, so the 256 of one workgroup sit in practically the same 8x8
 * tile and would fight over the same few grid cells. They are summed in on-chip memory
 * first and each total is written out once; strays go straight to the grid.
 */
const SPAN = 15;
export const P2G = /* wgsl */ `
${PARAMS}
@group(0) @binding(1) var<storage, read> pa: array<vec4u>;
@group(0) @binding(2) var<storage, read> pb: array<vec2u>;
@group(0) @binding(3) var<storage, read> counts: array<u32>;
@group(0) @binding(4) var<storage, read_write> acc: array<atomic<i32>>;
const S = ${FIXED}.0;
const SPAN = ${SPAN};
var<workgroup> near: array<atomic<i32>, ${SPAN * SPAN * 4}>;

/** c: lower left node, f: position between nodes, m: value there, g: its gradient, ch: 0 for u, 2 for v */
fn spread(c: vec2i, f: vec2f, m: f32, g: vec2f, ch: u32, origin: vec2i) {
  let w = vec4f((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y) * S;
  let wi = vec4i(w);
  let mi = vec4i(w * vec4f(m, m + g.x, m + g.y, m + g.x + g.y));
  let l = c - origin;
  if (l.x >= 0 && l.y >= 0 && l.x < SPAN - 1 && l.y < SPAN - 1) {
    let i = u32(l.y * SPAN + l.x) * 4u + ch;
    let r = u32(SPAN) * 4u;
    atomicAdd(&near[i], mi.x); atomicAdd(&near[i + 1u], wi.x);
    atomicAdd(&near[i + 4u], mi.y); atomicAdd(&near[i + 5u], wi.y);
    atomicAdd(&near[i + r], mi.z); atomicAdd(&near[i + r + 1u], wi.z);
    atomicAdd(&near[i + r + 4u], mi.w); atomicAdd(&near[i + r + 5u], wi.w);
  } else {
    let i = (u32(c.y) * P.W + u32(c.x)) * 4u + ch;
    let r = P.W * 4u;
    atomicAdd(&acc[i], mi.x); atomicAdd(&acc[i + 1u], wi.x);
    atomicAdd(&acc[i + 4u], mi.y); atomicAdd(&acc[i + 5u], wi.y);
    atomicAdd(&acc[i + r], mi.z); atomicAdd(&acc[i + r + 1u], wi.z);
    atomicAdd(&acc[i + r + 4u], mi.w); atomicAdd(&acc[i + r + 5u], wi.w);
  }
}

@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) id: vec3u, @builtin(local_invocation_index) li: u32) {
  let n = counts[0];
  let middle = bitcast<vec2f>(pa[min(id.x - li + 128u, max(n, 1u) - 1u)].xy);
  let origin = vec2i(vec2u(max(middle, vec2f(0.0))) & vec2u(0xfffffff8u)) - 3;
  if (id.x < n) {
    let a = pa[id.x];
    let x = bitcast<vec2f>(a.xy);
    if (x.x >= 0.0) {
      let v = unpack2x16float(a.z);
      let b = pb[id.x];
      let cu = unpack2x16float(b.x);
      let cv = unpack2x16float(b.y);
      let gu = vec2f(x.x, x.y - 0.5);
      let gv = vec2f(x.x - 0.5, x.y);
      let fu = fract(gu);
      let fv = fract(gv);
      spread(vec2i(floor(gu)), fu, v.x - dot(cu, fu), cu, 0u, origin);
      spread(vec2i(floor(gv)), fv, v.y - dot(cv, fv), cv, 2u, origin);
    }
  }
  workgroupBarrier();
  for (var k = li; k < ${SPAN * SPAN * 4}u; k += 256u) {
    let v = atomicLoad(&near[k]);
    if (v != 0) {
      let c = vec2i(i32((k >> 2u) % u32(SPAN)), i32((k >> 2u) / u32(SPAN))) + origin;
      atomicAdd(&acc[(u32(c.y) * P.W + u32(c.x)) * 4u + (k & 3u)], v);
    }
  }
}`;

/** Momentum to velocity, body forces, and the local density every later pass relies on. */
export const GRID = /* wgsl */ `
${PARAMS}
@group(0) @binding(1) var<storage, read> acc: array<i32>;
@group(0) @binding(2) var<storage, read> geo: array<f32>;
@group(0) @binding(3) var<storage, read_write> vel: array<vec4f>;
@group(0) @binding(4) var<storage, read_write> rho: array<f32>;
@compute @workgroup_size(16, 16)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let i = id.y * P.W + id.x;
  let k = i * 4u;
  let mu = f32(acc[k]); let wu = f32(acc[k + 1u]);
  let mv = f32(acc[k + 2u]); let wv = f32(acc[k + 3u]);
  var o = vec2f(0.0);
  if (wu > 0.0) { o.x = mu / wu; }
  if (wv > 0.0) { o.y = mv / wv; }
  var n = o + vec2f(P.gx, P.gy);
  if (P.stirR > 0.0) {
    let d = (vec2f(id.xy) + 0.5 - vec2f(P.stirX, P.stirY)) / P.stirR;
    let w = exp(-dot(d, d) * 2.0) * 0.5;
    n = mix(n, vec2f(P.stirVX, P.stirVY), w);
  }
  n = clamp(n, vec2f(-P.vmax), vec2f(P.vmax));
  let g = geo[i];
  var r = 0.0;
  if (g > 0.0) {
    r = wu + wv;
    if (id.x + 1u < P.W) { r += f32(acc[k + 5u]); }
    if (id.y + 1u < P.H) { r += f32(acc[k + P.W * 4u + 3u]); }
    r = r / (4.0 * ${FIXED}.0 * P.ppc * g);
  }
  let gl = select(-1.0, geo[max(i, 1u) - 1u], id.x > 0u);
  let gt = select(-1.0, geo[max(i, P.W) - P.W], id.y > 0u);
  if (g < 0.0 || gl < 0.0) { n.x = 0.0; }
  if (g < 0.0 || gt < 0.0) { n.y = 0.0; }
  vel[i] = vec4f(n, o);
  rho[i] = r;
}`;

/**
 * Level 0 of the pressure system: one equation per wet cell. On a regular grid the whole
 * matrix row is a few bits: wet, four links, and how many sides are not wall.
 */
export const MG_SETUP = /* wgsl */ `
${PARAMS}
@group(0) @binding(1) var<storage, read> vel: array<vec4f>;
@group(0) @binding(2) var<storage, read> geo: array<f32>;
@group(0) @binding(3) var<storage, read> rho: array<f32>;
@group(0) @binding(4) var<storage, read_write> M: array<u32>;
@group(0) @binding(5) var<storage, read_write> mB: array<f32>;
@group(0) @binding(6) var<storage, read_write> X: array<f32>;
@group(0) @binding(7) var<storage, read_write> mP: array<f32>;
// 2 wet, 1 air, 0 wall
fn kind(x: i32, y: i32) -> i32 {
  if (x < 0 || y < 0 || x >= i32(P.W) || y >= i32(P.H)) { return 0; }
  let i = u32(y) * P.W + u32(x);
  let g = geo[i];
  if (g < 0.0) { return 0; }
  return select(1, 2, g > 0.0 && rho[i] > P.thr);
}
@compute @workgroup_size(16, 16)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let i = id.y * P.W + id.x;
  let x = i32(id.x); let y = i32(id.y);
  // Always start from zero: the surface moves every step, and an old pressure
  // field that no longer fits it is a worse guess than none.
  X[i] = 0.0; mP[i] = 0.0;
  if (kind(x, y) != 2) {
    M[i] = 0u; mB[i] = 0.0;
    return;
  }
  let l = kind(x - 1, y); let r = kind(x + 1, y);
  let t = kind(x, y - 1); let b = kind(x, y + 1);
  let solids = u32(l == 0) + u32(r == 0) + u32(t == 0) + u32(b == 0);
  let air = u32(l == 1) + u32(r == 1) + u32(t == 1) + u32(b == 1);
  let v = vel[i];
  let div = vel[i + 1u].x - v.x + vel[i + P.W].y - v.y;
  let e = rho[i] - 1.0;
  var want = 0.0;
  if (e > 0.0) { want = min(e * P.kOver, 0.2); }
  else if (air == 0u) { want = max(e * P.kUnder, -0.05); }
  M[i] = 1u | (u32(l == 2) << 1u) | (u32(t == 2) << 2u) | (u32(r == 2) << 3u) | (u32(b == 2) << 4u) | ((4u - solids) << 5u);
  mB[i] = want - div;
}`;

const LEVEL = /* wgsl */ `
struct Level { off: u32, w: u32, h: u32, color: u32, offC: u32, wC: u32, hC: u32, omega: f32 };
@group(0) @binding(0) var<uniform> L: Level;
`;

/** Finest level: the matrix comes from the bit mask, which is a quarter of the memory traffic. */
const FINE = /* wgsl */ `
fn sumN(i: u32, m: u32) -> f32 {
  var s = 0.0;
  if ((m & 2u) != 0u) { s += mP[i - 1u]; }
  if ((m & 4u) != 0u) { s += mP[i - L.w]; }
  if ((m & 8u) != 0u) { s += mP[i + 1u]; }
  if ((m & 16u) != 0u) { s += mP[i + L.w]; }
  return s;
}
fn diag(m: u32) -> f32 { return f32(m >> 5u) + 1e-5; }`;
export const MG_SMOOTH0 = /* wgsl */ `
${LEVEL}
@group(0) @binding(1) var<storage, read> M: array<u32>;
@group(0) @binding(2) var<storage, read> mB: array<f32>;
@group(0) @binding(3) var<storage, read_write> mP: array<f32>;
${FINE}
@compute @workgroup_size(8, 16)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let x = id.x * 2u + ((id.y + L.color) & 1u);
  let i = id.y * L.w + x;
  let m = M[i];
  if (m == 0u) { return; }
  mP[i] = (mB[i] + sumN(i, m)) / diag(m);
}`;
export const MG_RESTRICT0 = /* wgsl */ `
${LEVEL}
@group(0) @binding(1) var<storage, read> M: array<u32>;
@group(0) @binding(2) var<storage, read_write> mB: array<f32>;
@group(0) @binding(3) var<storage, read_write> mP: array<f32>;
${FINE}
fn res(i: u32) -> f32 {
  let m = M[i];
  if (m == 0u) { return 0.0; }
  return mB[i] + sumN(i, m) - mP[i] * diag(m);
}
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let i = id.y * 2u * L.w + id.x * 2u;
  let j = L.offC + id.y * L.wC + id.x;
  mB[j] = res(i) + res(i + 1u) + res(i + L.w) + res(i + L.w + 1u);
  mP[j] = 0.0;
}`;
export const MG_PROLONG0 = /* wgsl */ `
${LEVEL}
@group(0) @binding(1) var<storage, read> M: array<u32>;
@group(0) @binding(2) var<storage, read_write> mP: array<f32>;
@compute @workgroup_size(16, 16)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let i = id.y * L.w + id.x;
  if (M[i] == 0u) { return; }
  mP[i] += mP[L.offC + (id.y >> 1u) * L.wC + (id.x >> 1u)];
}`;

/** Coarse equations are summed from fine ones, so walls and surfaces carry over exactly. */
export const mgCoarsen = (fromBits: boolean) => /* wgsl */ `
${LEVEL}
@group(0) @binding(1) var<storage, read_write> mA: array<vec4f>;
${fromBits ? '@group(0) @binding(2) var<storage, read> M: array<u32>;' : ''}
fn f(x: u32, y: u32) -> vec4f {
  if (x >= L.w || y >= L.h) { return vec4f(0.0); }
  ${
    fromBits
      ? `let m = M[y * L.w + x];
  let air = (m >> 5u) - countOneBits(m & 30u);
  return vec4f(f32((m >> 1u) & 1u), f32((m >> 2u) & 1u), f32(air), f32(m & 1u));`
      : 'return mA[L.off + y * L.w + x];'
  }
}
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= L.wC || id.y >= L.hC) { return; }
  let x = id.x * 2u; let y = id.y * 2u;
  let a = f(x, y); let b = f(x + 1u, y); let c = f(x, y + 1u); let d = f(x + 1u, y + 1u);
  let wx = 0.5 * (a.x + c.x);
  let wy = 0.5 * (a.y + b.y);
  let wr = 0.5 * (f(x + 2u, y).x + f(x + 2u, y + 1u).x);
  let wb = 0.5 * (f(x, y + 2u).y + f(x + 1u, y + 2u).y);
  let air = 0.62 * (a.z + b.z + c.z + d.z);
  let wet = a.w + b.w + c.w + d.w;
  var inv = 0.0;
  if (wet > 0.0) { inv = 1.0 / (wx + wy + wr + wb + air + 1e-5); }
  mA[L.offC + id.y * L.wC + id.x] = vec4f(wx, wy, air, inv);
}`;

/** Red-black Gauss-Seidel, half the cells per dispatch. */
export const MG_SMOOTH = /* wgsl */ `
${LEVEL}
@group(0) @binding(1) var<storage, read> mA: array<vec4f>;
@group(0) @binding(2) var<storage, read> mB: array<f32>;
@group(0) @binding(3) var<storage, read_write> mP: array<f32>;
@compute @workgroup_size(8, 16)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let x = id.x * 2u + ((id.y + L.color) & 1u); let y = id.y;
  if (x >= L.w || y >= L.h) { return; }
  let i = L.off + y * L.w + x;
  let a = mA[i];
  if (a.w == 0.0) { return; }
  var s = mB[i];
  if (a.x != 0.0) { s += a.x * mP[i - 1u]; }
  if (a.y != 0.0) { s += a.y * mP[i - L.w]; }
  if (x + 1u < L.w) { s += mA[i + 1u].x * mP[i + 1u]; }
  if (y + 1u < L.h) { s += mA[i + L.w].y * mP[i + L.w]; }
  mP[i] = mix(mP[i], s * a.w, L.omega);
}`;

export const MG_RESTRICT = /* wgsl */ `
${LEVEL}
@group(0) @binding(1) var<storage, read> mA: array<vec4f>;
@group(0) @binding(2) var<storage, read_write> mB: array<f32>;
@group(0) @binding(3) var<storage, read_write> mP: array<f32>;
fn res(x: u32, y: u32) -> f32 {
  let i = L.off + y * L.w + x;
  let a = mA[i];
  if (a.w == 0.0) { return 0.0; }
  var s = mB[i] - mP[i] / a.w;
  if (a.x != 0.0) { s += a.x * mP[i - 1u]; }
  if (a.y != 0.0) { s += a.y * mP[i - L.w]; }
  if (x + 1u < L.w) { s += mA[i + 1u].x * mP[i + 1u]; }
  if (y + 1u < L.h) { s += mA[i + L.w].y * mP[i + L.w]; }
  return s;
}
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= L.wC || id.y >= L.hC) { return; }
  let x = id.x * 2u; let y = id.y * 2u;
  let j = L.offC + id.y * L.wC + id.x;
  mB[j] = res(x, y) + res(x + 1u, y) + res(x, y + 1u) + res(x + 1u, y + 1u);
  mP[j] = 0.0;
}`;

export const MG_PROLONG = /* wgsl */ `
${LEVEL}
@group(0) @binding(1) var<storage, read> mA: array<vec4f>;
@group(0) @binding(2) var<storage, read_write> mP: array<f32>;
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= L.w || id.y >= L.h) { return; }
  let i = L.off + id.y * L.w + id.x;
  if (mA[i].w == 0.0) { return; }
  mP[i] += mP[L.offC + (id.y >> 1u) * L.wC + (id.x >> 1u)];
}`;

/**
 * Coarsest level: one unknown per maze cell. The maze is a tree, so plain elimination
 * from the leaves to the root has no fill-in and is exact. The elimination itself is a
 * chain, so one thread runs it, but only on workgroup memory: the many threads around it
 * fetch and store. Done straight from storage buffers it cost more than everything else.
 */
export const TREE_BYTES = 14;
export const mgTree = (cap: number) => /* wgsl */ `
${LEVEL}
@group(0) @binding(1) var<storage, read> mA: array<vec4f>;
@group(0) @binding(2) var<storage, read> mB: array<f32>;
@group(0) @binding(3) var<storage, read_write> mP: array<f32>;
@group(0) @binding(4) var<storage, read> nodes: array<vec2u>;
const THREADS = 64u;
const ROOT = 0xffffu;
var<workgroup> d: array<f32, ${cap}>;
var<workgroup> b: array<f32, ${cap}>;
var<workgroup> w: array<f32, ${cap}>;
var<workgroup> up: array<u32, ${cap >> 1}>; // two parents per word
fn link(i: u32, dir: u32) -> f32 {
  switch dir {
    case 0u: { return mA[L.off + i].x; }
    case 1u: { return mA[L.off + i + 1u].x; }
    case 2u: { return mA[L.off + i].y; }
    default: { return mA[L.off + i + L.w].y; }
  }
}
fn parent(k: u32) -> u32 { return (up[k >> 1u] >> ((k & 1u) * 16u)) & 0xffffu; }
@compute @workgroup_size(64)
fn main(@builtin(local_invocation_index) li: u32) {
  let n = min(L.color, ${cap}u);
  for (var k = li; k < n; k += THREADS) {
    let node = nodes[k];
    let inv = mA[L.off + node.x].w;
    d[k] = select(0.0, 1.0 / inv, inv > 0.0);
    b[k] = mB[L.off + node.x];
    if (node.y == 0xffffffffu) { w[k] = 0.0; } else { w[k] = link(node.x, node.y >> 24u); }
  }
  for (var q = li; q * 2u < n; q += THREADS) {
    var v = nodes[q * 2u].y & 0xffffu;
    if (q * 2u + 1u < n) { v |= nodes[q * 2u + 1u].y << 16u; }
    up[q] = v;
  }
  workgroupBarrier();
  if (li == 0u) {
    for (var q = 0u; q < n; q++) {
      let k = n - 1u - q;
      let dk = d[k];
      if (dk <= 0.0) { b[k] = 0.0; w[k] = 0.0; continue; }
      let j = parent(k);
      if (j == ROOT) { b[k] /= dk; continue; }
      let f = w[k] / dk;
      let bk = b[k];
      let dj = d[j];
      d[j] = max(dj - f * w[k], 1e-6 * f32(dj > 0.0));
      b[j] += f * bk;
      b[k] = bk / dk;
      w[k] = f;
    }
    for (var k = 0u; k < n; k++) {
      let j = parent(k);
      if (j != ROOT) { b[k] += w[k] * b[j]; }
    }
  }
  workgroupBarrier();
  for (var k = li; k < n; k += THREADS) { mP[L.off + nodes[k].x] = b[k]; }
}`;

/**
 * Conjugate gradients around the multigrid cycle. Multigrid alone can overshoot where
 * the surface is ragged; as a preconditioner it can only ever reduce the error.
 */
export const CG_DOT = /* wgsl */ `
${PARAMS}
@group(0) @binding(1) var<storage, read> R: array<f32>;
@group(0) @binding(2) var<storage, read> Z: array<f32>;
@group(0) @binding(3) var<storage, read_write> tiles: array<f32>;
var<workgroup> s: array<f32, 16>;
@compute @workgroup_size(16, 16)
fn main(@builtin(workgroup_id) wid: vec3u, @builtin(local_invocation_id) lid: vec3u) {
  let x0 = wid.x * 16u;
  if (lid.y == 0u) {
    var t = 0.0;
    for (var k = 0u; k < 16u; k++) { let i = (wid.y * 16u + k) * P.W + x0 + lid.x; t += R[i] * Z[i]; }
    s[lid.x] = t;
  }
  workgroupBarrier();
  if (lid.x == 0u && lid.y == 0u) {
    var t = 0.0;
    for (var k = 0u; k < 16u; k++) { t += s[k]; }
    tiles[wid.y * (P.W / 16u) + wid.x] = t;
  }
}`;
/** scalars: 0 rz, 1 alpha, 2 beta */
export const CG_REDUCE = /* wgsl */ `
struct M { mode: u32, n: u32, p0: u32, p1: u32 };
@group(0) @binding(0) var<uniform> M0: M;
@group(0) @binding(1) var<storage, read> tiles: array<f32>;
@group(0) @binding(2) var<storage, read_write> S: array<f32>;
var<workgroup> w: array<f32, 256>;
@compute @workgroup_size(256)
fn main(@builtin(local_invocation_index) li: u32) {
  var t = 0.0;
  for (var k = li; k < M0.n; k += 256u) { t += tiles[k]; }
  w[li] = t;
  for (var b = 128u; b > 0u; b >>= 1u) {
    workgroupBarrier();
    if (li < b) { w[li] += w[li + b]; }
  }
  workgroupBarrier();
  if (li == 0u) {
    let sum = w[0];
    if (M0.mode == 2u) {
      S[1] = select(0.0, S[0] / sum, sum > 1e-20);
    } else {
      S[2] = select(0.0, sum / S[0], M0.mode == 1u && S[0] > 1e-20);
      S[0] = sum;
    }
  }
}`;
export const CG_DIR = /* wgsl */ `
${PARAMS}
@group(0) @binding(1) var<storage, read> Z: array<f32>;
@group(0) @binding(2) var<storage, read> S: array<f32>;
@group(0) @binding(3) var<storage, read_write> D: array<f32>;
@compute @workgroup_size(16, 16)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let i = id.y * P.W + id.x;
  if (S[2] == 0.0) { D[i] = Z[i]; } else { D[i] = Z[i] + S[2] * D[i]; }
}`;
export const CG_APPLY = /* wgsl */ `
${PARAMS}
@group(0) @binding(1) var<storage, read> M: array<u32>;
@group(0) @binding(2) var<storage, read> V: array<f32>;
@group(0) @binding(3) var<storage, read_write> Q: array<f32>;
@compute @workgroup_size(16, 16)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let i = id.y * P.W + id.x;
  let m = M[i];
  var q = 0.0;
  if (m != 0u) {
    q = V[i] * (f32(m >> 5u) + 1e-5);
    if ((m & 2u) != 0u) { q -= V[i - 1u]; }
    if ((m & 4u) != 0u) { q -= V[i - P.W]; }
    if ((m & 8u) != 0u) { q -= V[i + 1u]; }
    if ((m & 16u) != 0u) { q -= V[i + P.W]; }
  }
  Q[i] = q;
}`;
export const CG_STEP = /* wgsl */ `
${PARAMS}
@group(0) @binding(1) var<storage, read> S: array<f32>;
@group(0) @binding(2) var<storage, read> D: array<f32>;
@group(0) @binding(3) var<storage, read> Q: array<f32>;
@group(0) @binding(4) var<storage, read_write> X: array<f32>;
@group(0) @binding(5) var<storage, read_write> R: array<f32>;
@group(0) @binding(6) var<storage, read_write> Z: array<f32>;
@compute @workgroup_size(16, 16)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let i = id.y * P.W + id.x;
  let a = S[1];
  X[i] += a * D[i];
  R[i] -= a * Q[i];
  Z[i] = 0.0;
}`;

/** Subtract the pressure gradient. After this the water is incompressible. */
export const PROJECT = /* wgsl */ `
${PARAMS}
@group(0) @binding(1) var<storage, read> X: array<f32>;
@group(0) @binding(2) var<storage, read> geo: array<f32>;
@group(0) @binding(3) var<storage, read_write> vel: array<vec4f>;
@compute @workgroup_size(16, 16)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let i = id.y * P.W + id.x;
  if (geo[i] < 0.0) { return; }
  var v = vel[i];
  let p = X[i];
  if (id.x > 0u && geo[i - 1u] >= 0.0) { v.x -= p - X[i - 1u]; }
  if (id.y > 0u && geo[i - P.W] >= 0.0) { v.y -= p - X[i - P.W]; }
  vel[i] = vec4f(clamp(v.xy, vec2f(-P.vmax), vec2f(P.vmax)), v.zw);
}`;

/** Grid to particles, then move them. */
export const G2P = /* wgsl */ `
${PARAMS}
@group(0) @binding(1) var<storage, read_write> pa: array<vec4u>;
@group(0) @binding(2) var<storage, read_write> pb: array<vec2u>;
@group(0) @binding(3) var<storage, read> counts: array<u32>;
@group(0) @binding(4) var<storage, read> vel: array<vec4f>;
@group(0) @binding(5) var<storage, read> geo: array<f32>;
@group(0) @binding(6) var<storage, read> rho: array<f32>;
@group(0) @binding(7) var<storage, read_write> tally: array<atomic<u32>>;
fn at(x: vec2f) -> f32 {
  let c = vec2i(floor(x));
  if (c.x < 0 || c.y < 0 || c.x >= i32(P.W) || c.y >= i32(P.H)) { return 0.0; }
  return geo[u32(c.y) * P.W + u32(c.x)];
}
@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= counts[0]) { return; }
  let a = pa[id.x];
  let x = bitcast<vec2f>(a.xy);
  if (x.x < 0.0) { return; }
  let vp = unpack2x16float(a.z);
  var pic: vec2f; var old: vec2f; var cu: vec2f; var cv: vec2f;
  {
    let g = vec2f(x.x, x.y - 0.5);
    let f0 = floor(g); let f = g - f0;
    let i = u32(i32(f0.y)) * P.W + u32(i32(f0.x));
    let a0 = vel[i].xz; let a1 = vel[i + 1u].xz; let a2 = vel[i + P.W].xz; let a3 = vel[i + P.W + 1u].xz;
    let r = mix(mix(a0, a1, f.x), mix(a2, a3, f.x), f.y);
    pic.x = r.x; old.x = r.y;
    cu = vec2f(mix(a1.x - a0.x, a3.x - a2.x, f.y), mix(a2.x - a0.x, a3.x - a1.x, f.x));
  }
  {
    let g = vec2f(x.x - 0.5, x.y);
    let f0 = floor(g); let f = g - f0;
    let i = u32(i32(f0.y)) * P.W + u32(i32(f0.x));
    let a0 = vel[i].yw; let a1 = vel[i + 1u].yw; let a2 = vel[i + P.W].yw; let a3 = vel[i + P.W + 1u].yw;
    let r = mix(mix(a0, a1, f.x), mix(a2, a3, f.x), f.y);
    pic.y = r.x; old.y = r.y;
    cv = vec2f(mix(a1.x - a0.x, a3.x - a2.x, f.y), mix(a2.x - a0.x, a3.x - a1.x, f.x));
  }
  var v = pic + P.flip * (vp - old);
  // second-order path: use the velocity half a step ahead, known from the gradient
  var step = pic + 0.5 * vec2f(dot(cu, pic), dot(cv, pic));
  let lim = P.vmax;
  step = clamp(step, vec2f(-lim), vec2f(lim));
  var q = x + step;
  // walls
  if (at(q) < 0.0) {
    let eps = 0.02;
    if (at(vec2f(q.x, x.y)) < 0.0) {
      if (step.x > 0.0) { q.x = floor(q.x) - eps; } else { q.x = floor(q.x) + 1.0 + eps; }
      if (at(vec2f(q.x, x.y)) < 0.0) { q.x = x.x; }
      v.x = 0.0;
    }
    if (at(q) < 0.0) {
      if (step.y > 0.0) { q.y = floor(q.y) - eps; } else { q.y = floor(q.y) + 1.0 + eps; }
      if (at(q) < 0.0) { q.y = x.y; }
      v.y = 0.0;
    }
    if (at(q) < 0.0) { q = x; }
  }
  if (at(q) == 0.0 || q.y < 1.0 || q.y >= f32(P.H) - 1.0) { q = vec2f(-1.0); }
  // air entrainment: hard knocks and thin fast water turn white, then clear
  let hit = length(v - vp - vec2f(P.gx, P.gy));
  let c = vec2u(x);
  let here = rho[c.y * P.W + c.x];
  let sp = length(v);
  var dye = f32(a.w & 255u) / 255.0;
  var foam = f32((a.w >> 8u) & 255u) / 255.0;
  let born = smoothstep(0.25, 1.2, hit) * 0.42 + smoothstep(0.7, 0.3, here) * smoothstep(1.0, 2.8, sp) * 0.045;
  foam = max(min(foam + born, 1.0) * P.foamDecay - 0.0004, 0.0);
  dye *= P.dyeFade;
  // dithered 8 bit storage so slow decay does not stall
  let h = f32((id.x * 747796405u + P.frame * 2891336453u) >> 24u) / 256.0;
  let packed = u32(min(dye * 255.0 + select(h, 0.999, P.dyeFade == 1.0), 255.0)) | (u32(min(foam * 255.0 + h, 255.0)) << 8u) | (a.w & 0xffff0000u);
  pa[id.x] = vec4u(bitcast<vec2u>(q), pack2x16float(v), packed);
  pb[id.x] = vec2u(pack2x16float(cu), pack2x16float(cv));
  if (P.lastSub == 1u && q.x >= 0.0 && (packed & 0xffffu) != 0u) {
    let t = (u32(q.y) / 32u * P.cw + u32(q.x) / 32u) * 2u;
    let d8 = packed & 255u; let f8 = (packed >> 8u) & 255u;
    if (d8 > 0u) { atomicAdd(&tally[t], d8); }
    if (f8 > 24u) { atomicAdd(&tally[t + 1u], f8); }
  }
}`;

/** One workgroup per maze cell: how wet, how fast. Read back for the HUD and the sound. */
export const STATS = /* wgsl */ `
${PARAMS}
@group(0) @binding(1) var<storage, read> vel: array<vec4f>;
@group(0) @binding(2) var<storage, read> rho: array<f32>;
@group(0) @binding(3) var<storage, read> tally: array<u32>;
@group(0) @binding(4) var<storage, read> counts: array<u32>;
@group(0) @binding(5) var<storage, read_write> outp: array<vec4u>;
var<workgroup> occ: atomic<u32>;
var<workgroup> ke: atomic<u32>;
@compute @workgroup_size(8, 8)
fn main(@builtin(workgroup_id) wid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(local_invocation_index) li: u32) {
  var o = 0u; var e = 0.0;
  for (var k = 0u; k < 16u; k++) {
    let x = wid.x * 32u + lid.x * 4u + (k & 3u);
    let y = wid.y * 32u + lid.y * 4u + (k >> 2u);
    let i = y * P.W + x;
    let r = rho[i];
    // low half: wet cells; high half: cells with any water at all, even one drop
    if (r > 0.0) { o += 65536u; }
    if (r > 0.3) { o += 1u; let v = vel[i].xy; e += min(r, 2.0) * dot(v, v); }
  }
  atomicAdd(&occ, o); atomicAdd(&ke, u32(e * 64.0));
  workgroupBarrier();
  if (li == 0u) {
    let i = wid.y * P.cw + wid.x;
    outp[i + 1u] = vec4u(atomicLoad(&occ), atomicLoad(&ke), tally[i * 2u], tally[i * 2u + 1u]);
    if (i == 0u) { outp[0] = vec4u(counts[0], 0u, 0u, 0u); }
  }
}`;
