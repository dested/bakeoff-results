// Conjugate gradients, preconditioned by a multigrid V-cycle whose coarsest level IS the maze:
// one unknown per maze cell, solved exactly (coarse.wgsl).  Levels are built by 2x2 aggregation; walls sit
// on aggregate borders, so two corridors that are separated by a wall are never mixed at any level.
struct Level { nx : u32, ny : u32, cnx : u32, cny : u32 };
const KC = 0.65;       // 0.5 would be plain rediscretisation; measured best for CG is a little stiffer
struct Cg { rz : f32, pap : f32, alpha : f32, beta : f32, rr : f32, rz0 : f32, k : u32, pad : u32 };
@group(0) @binding(0) var<uniform> L : Level;
@group(0) @binding(1) var<storage, read_write> x : array<f32>;
@group(0) @binding(2) var<storage, read_write> r : array<f32>;
@group(0) @binding(3) var<storage, read> inv : array<f32>;
@group(0) @binding(4) var<storage, read_write> z : array<f32>;
@group(0) @binding(5) var<storage, read> p0 : array<f32>;
@group(0) @binding(6) var<storage, read_write> p1 : array<f32>;
@group(0) @binding(7) var<storage, read_write> ap : array<f32>;
@group(0) @binding(8) var<storage, read_write> part : array<vec2f>;
@group(0) @binding(9) var<storage, read_write> C : Cg;
@group(0) @binding(10) var<storage, read> ct : array<u32>;
// coarse level (A = right weight, down weight, diagonal, 1/diagonal)
@group(0) @binding(11) var<storage, read_write> cA : array<vec4f>;
@group(0) @binding(12) var<storage, read_write> cr : array<f32>;
@group(0) @binding(13) var<storage, read_write> cz : array<f32>;
// fine level when both are stored levels
@group(0) @binding(14) var<storage, read> fA : array<vec4f>;

var<workgroup> acc : array<vec2f, 256>;
var<workgroup> row : array<vec2f, 16>;
fn wgsum(l : u32) -> vec2f {
  workgroupBarrier();
  if (l < 16u) { var s = vec2f(0.0); for (var k = 0u; k < 16u; k++) { s += acc[l * 16u + k]; } row[l] = s; }
  workgroupBarrier();
  var t = vec2f(0.0);
  if (l == 0u) { for (var k = 0u; k < 16u; k++) { t += row[k]; } }
  return t;
}

// p <- z + beta p,  Ap,  p.Ap
fn pk(c : u32) -> f32 { return z[c] + C.beta * p0[c]; }
@compute @workgroup_size(16, 16) fn spmv(@builtin(global_invocation_id) id : vec3u, @builtin(local_invocation_index) l : u32, @builtin(workgroup_id) w : vec3u) {
  let c = id.x + id.y * L.nx;
  let iv = inv[c];
  var d = 0.0;
  if (iv > 0.0) {
    let pc = pk(c);
    let a = pc / iv - pk(c - 1u) - pk(c + 1u) - pk(c - L.nx) - pk(c + L.nx);   // z, p are 0 outside water
    p1[c] = pc; ap[c] = a; d = pc * a;
  } else { p1[c] = 0.0; ap[c] = 0.0; }
  acc[l] = vec2f(d, 0.0);
  let s = wgsum(l);
  if (l == 0u) { part[w.x + w.y * (L.nx / 16u)] = s; }
}
// x += a p, r -= a Ap, and the first half-sweep of the smoother (red cells from a zero guess)
@compute @workgroup_size(16, 16) fn update(@builtin(global_invocation_id) id : vec3u) {
  let c = id.x + id.y * L.nx;
  let iv = inv[c];
  if (iv == 0.0) { return; }
  x[c] += C.alpha * p0[c];
  let q = r[c] - C.alpha * ap[c];
  r[c] = q;
  z[c] = select(0.0, q * iv, ((id.x + id.y) & 1u) == 0u);
}
@compute @workgroup_size(16, 16) fn initz(@builtin(global_invocation_id) id : vec3u) {
  let c = id.x + id.y * L.nx;
  z[c] = select(0.0, r[c] * inv[c], ((id.x + id.y) & 1u) == 0u);
}
fn nbz(c : u32) -> f32 { return z[c - 1u] + z[c + 1u] + z[c - L.nx] + z[c + L.nx]; }
@compute @workgroup_size(8, 16) fn black(@builtin(global_invocation_id) id : vec3u) {
  let c = id.x * 2u + ((id.y + 1u) & 1u) + id.y * L.nx;
  let iv = inv[c];
  if (iv > 0.0) { z[c] = (r[c] + nbz(c)) * iv; }
}
// Residual of the red cells, summed 2x2 into the coarse right hand side; red half-sweep there.
@compute @workgroup_size(16, 16) fn restrict0(@builtin(global_invocation_id) id : vec3u) {
  let f = id.xy * 2u; let c = f.x + f.y * L.nx; let cc = id.x + id.y * L.cnx;
  var s = 0.0;
  if (inv[c] > 0.0) { s += r[c] + nbz(c) - z[c] / inv[c]; }
  let e = c + L.nx + 1u;
  if (inv[e] > 0.0) { s += r[e] + nbz(e) - z[e] / inv[e]; }
  cr[cc] = s;
  cz[cc] = select(0.0, s * cA[cc].w, ((id.x + id.y) & 1u) == 0u);
}
// Coarse correction folded into the black half-sweep: the red cells' own correction is never needed.
fn cor(ix : u32, iy : u32) -> f32 { return cz[(ix >> 1u) + (iy >> 1u) * L.cnx]; }
@compute @workgroup_size(8, 16) fn blackUp(@builtin(global_invocation_id) id : vec3u) {
  let ix = id.x * 2u + ((id.y + 1u) & 1u); let c = ix + id.y * L.nx;
  let iv = inv[c];
  if (iv == 0.0) { return; }
  var s = r[c] + nbz(c);
  if (inv[c - 1u] > 0.0) { s += cor(ix - 1u, id.y); }
  if (inv[c + 1u] > 0.0) { s += cor(ix + 1u, id.y); }
  if (inv[c - L.nx] > 0.0) { s += cor(ix, id.y - 1u); }
  if (inv[c + L.nx] > 0.0) { s += cor(ix, id.y + 1u); }
  z[c] = s * iv;
}
// Last red half-sweep + r.z
@compute @workgroup_size(16, 16) fn redDot(@builtin(global_invocation_id) id : vec3u, @builtin(local_invocation_index) l : u32, @builtin(workgroup_id) w : vec3u) {
  let c = id.x + id.y * L.nx;
  let iv = inv[c];
  var d = vec2f(0.0);
  if (iv > 0.0) {
    if (((id.x + id.y) & 1u) == 0u) { z[c] = (r[c] + nbz(c)) * iv; }
    d = vec2f(r[c] * z[c], r[c] * r[c]);
  }
  acc[l] = d;
  let s = wgsum(l);
  if (l == 0u) { part[w.x + w.y * (L.nx / 16u)] = s; }
}
fn reduceAll(l : u32) -> vec2f {
  let n = (L.nx / 16u) * ((L.ny + 15u) / 16u);
  var s = vec2f(0.0);
  for (var i = l; i < n; i += 256u) { s += part[i]; }
  acc[l] = s;
  return wgsum(l);
}
@compute @workgroup_size(256) fn mkAlpha(@builtin(local_invocation_index) l : u32) {
  let s = reduceAll(l);
  if (l == 0u) { C.pap = s.x; C.alpha = select(0.0, C.rz / s.x, s.x > 1e-20 && C.rz > 0.0); }
}
@compute @workgroup_size(256) fn mkBeta(@builtin(local_invocation_index) l : u32) {
  let s = reduceAll(l);
  if (l == 0u) {
    if (C.k == 0u) { C.beta = 0.0; C.rz0 = s.y; }
    else { C.beta = select(0.0, s.x / C.rz, C.rz > 1e-20); }
    C.rz = s.x; C.rr = s.y; C.k += 1u;
  }
}
@compute @workgroup_size(1) fn cgReset() { C.k = 0u; C.rz = 0.0; C.beta = 0.0; }

// ---- building the hierarchy ---------------------------------------------------------------------
fn fl(c : u32) -> f32 { return f32(ct[c] == 1u); }
@compute @workgroup_size(16, 16) fn build0(@builtin(global_invocation_id) id : vec3u) {
  let f = id.xy * 2u; let c = f.x + f.y * L.nx;
  let a = fl(c); let b = fl(c + 1u); let d = fl(c + L.nx); let e = fl(c + L.nx + 1u);
  var A = vec4f(0.0);
  if (a + b + d + e > 0.0) {
    if (id.x + 1u < L.cnx) { A.x = KC * (b * fl(c + 2u) + e * fl(c + L.nx + 2u)); }
    if (id.y + 1u < L.cny) { A.y = KC * (d * fl(c + 2u * L.nx) + e * fl(c + 2u * L.nx + 1u)); }
    var s = 0.0;
    if (a > 0.0) { s += 1.0 / inv[c]; } if (b > 0.0) { s += 1.0 / inv[c + 1u]; }
    if (d > 0.0) { s += 1.0 / inv[c + L.nx]; } if (e > 0.0) { s += 1.0 / inv[c + L.nx + 1u]; }
    A.z = KC * (s - 2.0 * (a * b + d * e + a * d + b * e));
    if (A.z > 1e-5) { A.w = 1.0 / A.z; }
  }
  cA[id.x + id.y * L.cnx] = A;
}
// Stored level -> next, aggregating q x q cells (q = 2, or 3 for the last step of some corridor widths).
// Dividing the summed face weights by q turns the Galerkin product into the properly scaled coarse operator.
@compute @workgroup_size(8, 8) fn build1(@builtin(global_invocation_id) id : vec3u) {
  let q = L.nx / L.cnx;
  let f = id.xy * q;
  var A = vec4f(0.0);
  for (var j = 0u; j < q; j++) { for (var i = 0u; i < q; i++) {
    let a = fA[f.x + i + (f.y + j) * L.nx];
    A.z += a.z;
    if (i + 1u < q) { A.z -= 2.0 * a.x; } else { A.x += a.x; }
    if (j + 1u < q) { A.z -= 2.0 * a.y; } else { A.y += a.y; }
  } }
  A = A * select(1.0 / f32(q), KC, q == 2u);
  if (A.z > 1e-5) { A.w = 1.0 / A.z; }
  cA[id.x + id.y * L.cnx] = A;
}

// ---- stored levels --------------------------------------------------------------------------------
fn nbA(ix : u32, iy : u32) -> f32 {   // sum of weight * neighbour z
  let c = ix + iy * L.nx;
  var s = 0.0; let a = fA[c];
  if (a.x > 0.0) { s += a.x * z[c + 1u]; }
  if (a.y > 0.0) { s += a.y * z[c + L.nx]; }
  if (ix > 0u) { s += fA[c - 1u].x * z[c - 1u]; }
  if (iy > 0u) { s += fA[c - L.nx].y * z[c - L.nx]; }
  return s;
}
@compute @workgroup_size(4, 8) fn lblack(@builtin(global_invocation_id) id : vec3u) {
  let ix = id.x * 2u + ((id.y + 1u) & 1u); if (ix >= L.nx) { return; }
  let c = ix + id.y * L.nx;
  z[c] = (r[c] + nbA(ix, id.y)) * fA[c].w;
}
@compute @workgroup_size(4, 8) fn lred(@builtin(global_invocation_id) id : vec3u) {
  let ix = id.x * 2u + (id.y & 1u); if (ix >= L.nx) { return; }
  let c = ix + id.y * L.nx;
  z[c] = (r[c] + nbA(ix, id.y)) * fA[c].w;
}
@compute @workgroup_size(8, 8) fn restrict1(@builtin(global_invocation_id) id : vec3u) {
  let q = L.nx / L.cnx;
  let f = id.xy * q; let cc = id.x + id.y * L.cnx;
  var s = 0.0;
  for (var k = 0u; k < q * q; k++) {
    let ix = f.x + k % q; let iy = f.y + k / q; let c = ix + iy * L.nx;
    if (fA[c].w > 0.0) { s += r[c] + nbA(ix, iy) - fA[c].z * z[c]; }
  }
  cr[cc] = s;
  cz[cc] = select(0.0, s * cA[cc].w, ((id.x + id.y) & 1u) == 0u);
}
@compute @workgroup_size(8, 8) fn prolong1(@builtin(global_invocation_id) id : vec3u) {
  let c = id.x + id.y * L.nx;
  if (fA[c].w > 0.0) { let q = L.nx / L.cnx; z[c] += cz[id.x / q + id.y / q * L.cnx]; }
}
