// WGSL for the grid half: face velocities, the multigrid pressure solve (whose
// coarsest level is the maze graph), projection, flow memory and wall dissolve.
import { COMMON } from './sim.js';
import { VSCALE, WSCALE } from './sim.js';

export const gridVelWGSL = COMMON + /* wgsl */ `
@group(0) @binding(0) var<uniform> P: Params;
@group(0) @binding(1) var<storage, read> accum: array<i32>;
@group(0) @binding(2) var<storage, read> solid: array<u32>;
@group(0) @binding(3) var<storage, read_write> grid: array<vec4f>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let x = gid.x;
  let y = gid.y;
  if (x > P.W || y > P.H) { return; }
  let n = y * P.stride + x;
  var u = 0.0;
  var v = 0.0;
  let uw = accum[n * 4u + 1u];
  if (uw > 0) { u = (f32(accum[n * 4u]) / ${VSCALE}.0) / (f32(uw) / ${WSCALE}.0) / P.dt; }
  let vw = accum[n * 4u + 3u];
  if (vw > 0) { v = (f32(accum[n * 4u + 2u]) / ${VSCALE}.0) / (f32(vw) / ${WSCALE}.0) / P.dt; }
  v += P.gravity * P.dt;

  // Stirring with the pointer.
  if (P.mouseRadius > 0.0) {
    let du = vec2f(f32(x), f32(y) + 0.5) - P.mouse.xy;
    let dv = vec2f(f32(x) + 0.5, f32(y)) - P.mouse.xy;
    let ku = 1.0 - smoothstep(0.4, 1.0, length(du) / P.mouseRadius);
    let kv = 1.0 - smoothstep(0.4, 1.0, length(dv) / P.mouseRadius);
    u = mix(u, P.mouse.z, ku * 0.5);
    v = mix(v, P.mouse.w, kv * 0.5);
  }

  if (x == 0u || x >= P.W || y >= P.H || solid[n] != 0u || solid[max(n, 1u) - 1u] != 0u) { u = 0.0; }
  if (y == 0u || y >= P.H || x >= P.W || solid[n] != 0u || solid[max(n, P.stride) - P.stride] != 0u) { v = 0.0; }
  grid[n] = vec4f(u, v, 0.0, 0.0);
}
`;

// Level-0 stencil and right hand side. A cell is fluid if it holds a particle.
export const setupWGSL = COMMON + /* wgsl */ `
@group(0) @binding(0) var<uniform> P: Params;
@group(0) @binding(1) var<storage, read> grid: array<vec4f>;
@group(0) @binding(2) var<storage, read> count: array<i32>;
@group(0) @binding(3) var<storage, read> solid: array<u32>;
@group(0) @binding(4) var<storage, read_write> st: array<vec4f>;
@group(0) @binding(5) var<storage, read_write> b: array<f32>;
@group(0) @binding(6) var<storage, read_write> x: array<f32>;

fn open(n: u32) -> f32 { return f32(solid[n] == 0u); }
fn fluid(n: u32) -> bool { return solid[n] == 0u && count[n] > 0; }
fn dens(n: u32, c: f32) -> f32 {
  if (solid[n] != 0u) { return c; }
  return f32(count[n]);
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  if (gid.x >= P.W || gid.y >= P.H) { return; }
  let n = gid.y * P.stride + gid.x;
  if (!fluid(n)) {
    st[n] = vec4f(0.0);
    b[n] = 0.0;
    x[n] = 0.0;
    return;
  }
  // Solid cells frame the whole domain, so neighbours are always in range.
  let l = n - 1u;
  let r = n + 1u;
  let t = n - P.stride;
  let d = n + P.stride;
  st[n] = vec4f(
    open(l) + open(r) + open(t) + open(d),
    f32(fluid(r)),
    f32(fluid(d)),
    0.0);
  let div = grid[r].x - grid[n].x + grid[d].y - grid[n].y;
  // Volume correction: crowded cells are asked to expand.
  let c = f32(count[n]);
  let density = (4.0 * c + dens(l, c) + dens(r, c) + dens(t, c) + dens(d, c)) / 8.0;
  let excess = clamp(density / P.ppc - 1.05, 0.0, 1.5);
  b[n] = P.stiffness * excess - div;
}
`;

export const LEVEL = /* wgsl */ `
struct Level {
  w: u32, h: u32, stride: u32, factor: u32,
  fw: u32, fh: u32, fstride: u32, scale: f32,
  offx: u32, offy: u32, pad0: u32, pad1: u32,
}
`;

export const coarsenWGSL = LEVEL + /* wgsl */ `
@group(0) @binding(0) var<uniform> L: Level;
@group(0) @binding(1) var<storage, read> fine: array<vec4f>;
@group(0) @binding(2) var<storage, read_write> st: array<vec4f>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  if (gid.x >= L.w || gid.y >= L.h) { return; }
  let f = i32(L.factor);
  let x0 = i32(gid.x) * f - i32(L.offx);
  let y0 = i32(gid.y) * f - i32(L.offy);
  var diag = 0.0;
  var e = 0.0;
  var s = 0.0;
  for (var j = 0; j < f; j++) {
    let y = y0 + j;
    if (y < 0 || y >= i32(L.fh)) { continue; }
    for (var i = 0; i < f; i++) {
      let x = x0 + i;
      if (x < 0 || x >= i32(L.fw)) { continue; }
      let a = fine[u32(y) * L.fstride + u32(x)];
      if (a.x <= 0.0) { continue; }
      diag += a.x;
      if (i + 1 < f) { diag -= 2.0 * a.y; } else { e += a.y; }
      if (j + 1 < f) { diag -= 2.0 * a.z; } else { s += a.z; }
    }
  }
  st[gid.y * L.stride + gid.x] = vec4f(diag, e, s, 0.0) * L.scale;
}
`;

// Red-black Gauss-Seidel.
export const smoothWGSL = LEVEL + /* wgsl */ `
override COLOR: u32 = 0u;
@group(0) @binding(0) var<uniform> L: Level;
@group(0) @binding(1) var<storage, read> st: array<vec4f>;
@group(0) @binding(2) var<storage, read> b: array<f32>;
@group(0) @binding(3) var<storage, read_write> x: array<f32>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let j = gid.y;
  let i = gid.x * 2u + ((j + COLOR) & 1u);
  if (i >= L.w || j >= L.h) { return; }
  let n = j * L.stride + i;
  let a = st[n];
  if (a.x <= 1e-4) { return; }
  var sum = b[n];
  if (i > 0u) { sum += st[n - 1u].y * x[n - 1u]; }
  if (i + 1u < L.w) { sum += a.y * x[n + 1u]; }
  if (j > 0u) { sum += st[n - L.stride].z * x[n - L.stride]; }
  if (j + 1u < L.h) { sum += a.z * x[n + L.stride]; }
  x[n] = sum / a.x;
}
`;

// Residual of the fine level, summed into the coarse right hand side.
export const restrictWGSL = LEVEL + /* wgsl */ `
@group(0) @binding(0) var<uniform> L: Level;
@group(0) @binding(1) var<storage, read> fst: array<vec4f>;
@group(0) @binding(2) var<storage, read> fb: array<f32>;
@group(0) @binding(3) var<storage, read> fx: array<f32>;
@group(0) @binding(4) var<storage, read_write> cb: array<f32>;
@group(0) @binding(5) var<storage, read_write> cx: array<f32>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  if (gid.x >= L.w || gid.y >= L.h) { return; }
  let f = i32(L.factor);
  let x0 = i32(gid.x) * f - i32(L.offx);
  let y0 = i32(gid.y) * f - i32(L.offy);
  var sum = 0.0;
  for (var j = 0; j < f; j++) {
    let y = y0 + j;
    if (y < 0 || y >= i32(L.fh)) { continue; }
    for (var i = 0; i < f; i++) {
      let x = x0 + i;
      if (x < 0 || x >= i32(L.fw)) { continue; }
      let n = u32(y) * L.fstride + u32(x);
      let a = fst[n];
      if (a.x <= 1e-4) { continue; }
      var r = fb[n] - a.x * fx[n];
      if (x > 0) { r += fst[n - 1u].y * fx[n - 1u]; }
      if (x + 1 < i32(L.fw)) { r += a.y * fx[n + 1u]; }
      if (y > 0) { r += fst[n - L.fstride].z * fx[n - L.fstride]; }
      if (y + 1 < i32(L.fh)) { r += a.z * fx[n + L.fstride]; }
      sum += r;
    }
  }
  let c = gid.y * L.stride + gid.x;
  cb[c] = sum;
  cx[c] = 0.0;
}
`;

export const prolongWGSL = LEVEL + /* wgsl */ `
@group(0) @binding(0) var<uniform> L: Level;
@group(0) @binding(1) var<storage, read> fst: array<vec4f>;
@group(0) @binding(2) var<storage, read> cx: array<f32>;
@group(0) @binding(3) var<storage, read_write> fx: array<f32>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  if (gid.x >= L.fw || gid.y >= L.fh) { return; }
  let n = gid.y * L.fstride + gid.x;
  if (fst[n].x <= 1e-4) { return; }
  let c = ((gid.y + L.offy) / L.factor) * L.stride + (gid.x + L.offx) / L.factor;
  fx[n] += cx[c];
}
`;

// Exact solve of the coarsest level on the maze graph: eliminate leaves toward
// the root, then substitute back. One invocation, O(nodes).
export const treeWGSL = /* wgsl */ `
@group(0) @binding(0) var<storage, read_write> st: array<vec4f>;
@group(0) @binding(1) var<storage, read_write> b: array<f32>;
@group(0) @binding(2) var<storage, read_write> x: array<f32>;
@group(0) @binding(3) var<storage, read> order: array<vec4i>;

@compute @workgroup_size(1)
fn main() {
  let n = i32(arrayLength(&order));
  for (var i = 0; i < n; i++) { st[i].w = st[i].x * 1.002; x[i] = 0.0; }
  for (var k = n - 1; k >= 0; k--) {
    let o = order[k];
    if (o.y < 0) { continue; }
    let d = st[o.x].w;
    if (d <= 1e-3 || st[o.y].w <= 1e-3) { continue; }
    let w = select(st[o.z].z, st[o.z].y, o.w == 1);
    st[o.y].w -= w * w / d;
    b[o.y] += w * b[o.x] / d;
  }
  for (var k = 0; k < n; k++) {
    let o = order[k];
    let d = st[o.x].w;
    if (d <= 1e-3 || st[o.x].x <= 1e-3) { continue; }
    var v = b[o.x];
    if (o.y >= 0) { v += select(st[o.z].z, st[o.z].y, o.w == 1) * x[o.y]; }
    x[o.x] = v / d;
  }
}
`;

export const projectWGSL = COMMON + /* wgsl */ `
@group(0) @binding(0) var<uniform> P: Params;
@group(0) @binding(1) var<storage, read> x: array<f32>;
@group(0) @binding(2) var<storage, read> count: array<i32>;
@group(0) @binding(3) var<storage, read> solid: array<u32>;
@group(0) @binding(4) var<storage, read_write> grid: array<vec4f>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let i = gid.x;
  let j = gid.y;
  if (i > P.W || j > P.H) { return; }
  let n = j * P.stride + i;
  var g = grid[n];
  let here = i < P.W && j < P.H;
  let sc = !here || solid[n] != 0u;
  let fc = !sc && count[n] > 0;
  let pc = select(0.0, x[n], fc);
  if (i > 0u && j < P.H) {
    let l = n - 1u;
    let sl = solid[l] != 0u;
    let fl = !sl && count[l] > 0;
    if (sl || sc) { g.x = 0.0; }
    else if (fl || fc) { g.x -= pc - select(0.0, x[l], fl); }
    g.z = f32((fl || fc) && !(sl && sc));
  }
  if (j > 0u && i < P.W) {
    let t = n - P.stride;
    let st = solid[t] != 0u;
    let ft = !st && count[t] > 0;
    if (st || sc) { g.y = 0.0; }
    else if (ft || fc) { g.y -= pc - select(0.0, x[t], ft); }
    g.w = f32((ft || fc) && !(st && sc));
  }
  grid[n] = g;
}
`;

// Long exposure of the flow. Sloshing averages away; steady through-flow (the
// route from inlet to outlet) stays.
export const fluxWGSL = COMMON + /* wgsl */ `
@group(0) @binding(0) var<uniform> P: Params;
@group(0) @binding(1) var<storage, read> grid: array<vec4f>;
@group(0) @binding(2) var<storage, read> count: array<i32>;
@group(0) @binding(3) var<storage, read_write> flux: array<vec2f>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  if (gid.x >= P.W || gid.y >= P.H) { return; }
  let n = gid.y * P.stride + gid.x;
  var v = vec2f(0.0);
  if (count[n] > 0) {
    v = 0.5 * vec2f(grid[n].x + grid[n + 1u].x, grid[n].y + grid[n + P.stride].y);
    v *= min(1.0, f32(count[n]) / (P.ppc * 0.6));
  }
  flux[n] = mix(flux[n], v, P.fluxAlpha);
}
`;

// Melt the maze walls outward from a point.
export const dissolveWGSL = COMMON + /* wgsl */ `
@group(0) @binding(0) var<uniform> P: Params;
@group(0) @binding(1) var<storage, read> mazeSdf: array<f32>;
@group(0) @binding(2) var<storage, read> openSdf: array<f32>;
@group(0) @binding(3) var<storage, read_write> sdf: array<f32>;
@group(0) @binding(4) var<storage, read_write> solid: array<u32>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  if (gid.x >= P.W || gid.y >= P.H) { return; }
  let n = gid.y * P.stride + gid.x;
  let dist = length(vec2f(gid.xy) - vec2f(P.dissolveX, P.dissolveY));
  let melt = P.dissolveR - dist;
  let d = max(mazeSdf[n], min(openSdf[n], melt * 0.2 - 6.0));
  sdf[n] = d;
  solid[n] = select(0u, 1u, d < 0.0);
}
`;
