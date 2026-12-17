// Grid kernels around the pressure solve.
@group(0) @binding(0) var<uniform> P : Params;
@group(0) @binding(1) var<storage, read> g : array<i32>;
@group(0) @binding(2) var<storage, read> solid : array<u32>;
@group(0) @binding(3) var<storage, read> rest : array<f32>;
@group(0) @binding(4) var<storage, read_write> F : array<vec4f>;
@group(0) @binding(5) var<storage, read_write> ct : array<u32>;       // 0 air, 1 water, 2 wall
@group(0) @binding(6) var<storage, read_write> dens : array<f32>;
@group(0) @binding(7) var<storage, read_write> x : array<f32>;        // pressure
@group(0) @binding(8) var<storage, read_write> r : array<f32>;        // residual
@group(0) @binding(9) var<storage, read_write> inv : array<f32>;      // 1 / diagonal, 0 outside water
@group(0) @binding(10) var<storage, read> Fi : array<vec4f>;
@group(0) @binding(11) var<storage, read_write> gz : array<vec4u>;

fn sol(i : i32, j : i32) -> bool {
  if (i < 0 || j < 0 || i >= i32(P.nx) || j >= i32(P.ny)) { return true; }
  return solid[u32(i) + u32(j) * P.nx] != 0u;
}

// Momentum -> velocity, gravity, wall faces, and the density that decides what is water.
// o = 0: u faces, o = 2: v faces. Faces no particle touched borrow from their neighbours.
fn mw(i : i32, j : i32, o : u32) -> vec2f {
  if (i < 0 || j < 0 || i >= i32(P.nx) || j >= i32(P.ny)) { return vec2f(0.0); }
  let k = (u32(i) + u32(j) * P.nx) * 4u + o;
  return vec2f(f32(g[k]), f32(g[k + 1u]));
}
fn face(i : i32, j : i32, o : u32) -> vec2f {     // velocity, has one
  var m = mw(i, j, o);
  if (m.y < 64.0) {
    m = mw(i - 1, j, o) + mw(i + 1, j, o) + mw(i, j - 1, o) + mw(i, j + 1, o);
    if (m.y < 64.0) { return vec2f(0.0); }
  }
  return vec2f(m.x / m.y * (FW / FM), 1.0);
}
@compute @workgroup_size(16, 16) fn normalize_(@builtin(global_invocation_id) id : vec3u) {
  let i = i32(id.x); let j = i32(id.y); let c = id.x + id.y * P.nx;
  let s = sol(i, j); let sl = sol(i - 1, j); let su = sol(i, j - 1);
  let wu = f32(g[c * 4u + 1u]); let wv = f32(g[c * 4u + 3u]);
  var f = vec4f(INVALID, 0.0, INVALID, 0.0);
  if (!(s && sl)) {
    let u = face(i, j, 0u);
    if (s != sl) { f.x = 0.0; f.y = u.x; } else if (u.y > 0.0) { f.x = u.x; f.y = u.x; }
  }
  if (!(s && su)) {
    let v = face(i, j, 2u);
    if (s != su) { f.z = 0.0; f.w = v.x; } else if (v.y > 0.0) { f.z = v.x + P.grav * P.dt; f.w = v.x; }
  }
  F[c] = f;      // .y/.w hold the old velocity until the projection turns them into a change
  var d = 0.0; var t = 2u;
  if (!s) {
    d = wu + wv;
    if (id.x + 1u < P.nx) { d += f32(g[c * 4u + 5u]); }
    if (id.y + 1u < P.ny) { d += f32(g[(c + P.nx) * 4u + 3u]); }
    d = d * 0.25 / FW / max(rest[c] * P.ppc, 1e-3);
    t = select(0u, 1u, d > P.thr && id.y > 0u && id.y < P.sinkY   /* open sky above, drain below */);
  }
  dens[c] = d; ct[c] = t;
}

fn val(v : f32) -> f32 { return select(v, 0.0, v > 1e8); }
// Right hand side with a warm start:  r = -div(u) + drift - A x
@compute @workgroup_size(16, 16) fn rhs(@builtin(global_invocation_id) id : vec3u) {
  let c = id.x + id.y * P.nx;
  if (ct[c] != 1u) { x[c] = 0.0; r[c] = 0.0; inv[c] = 0.0; return; }
  // Water cells are never on the outer border, so the neighbours exist.
  let tl = ct[c - 1u]; let tr = ct[c + 1u]; let tu = ct[c - P.nx]; let td = ct[c + P.nx];
  let ul = F[c].x; let ur = F[c + 1u].x; let vt = F[c].z; let vb = F[c + P.nx].z;
  let div = val(ur) - val(ul) + val(vb) - val(vt);
  // Push apart where particles have crowded together, and close voids deep inside the water.
  let d = dens[c];
  var s = clamp(d - 1.0, 0.0, 1.0);
  if (tl != 0u && tr != 0u && tu != 0u && td != 0u) { s += clamp(d - 1.0, -0.35, 0.0); }
  let dg = f32(u32(tl != 2u) + u32(tr != 2u) + u32(tu != 2u) + u32(td != 2u));
  let x0 = x[c];
  var ax = dg * x0;
  if (tl == 1u) { ax -= x[c - 1u]; }
  if (tr == 1u) { ax -= x[c + 1u]; }
  if (tu == 1u) { ax -= x[c - P.nx]; }
  if (td == 1u) { ax -= x[c + P.nx]; }
  r[c] = -div + s * P.drift / P.dt - ax;
  inv[c] = select(0.0, 1.0 / dg, dg > 0.0);
}

@compute @workgroup_size(16, 16) fn project(@builtin(global_invocation_id) id : vec3u) {
  let c = id.x + id.y * P.nx;
  gz[c] = vec4u(0u);          // leaves the transfer grid clean for the next substep
  var f = F[c];
  let t = ct[c];
  let pc = x[c];
  if (f.x < 1e8) {
    if (id.x > 0u && t != 2u) { let tl = ct[c - 1u]; if (tl != 2u && (t == 1u || tl == 1u)) { f.x -= pc - x[c - 1u]; } }
    f.y = f.x - f.y;
  }
  if (f.z < 1e8) {
    if (id.y > 0u && t != 2u) { let tu = ct[c - P.nx]; if (tu != 2u && (t == 1u || tu == 1u)) { f.z -= pc - x[c - P.nx]; } }
    f.w = f.z - f.w;
  }
  F[c] = f;
}

// Grow velocities one cell outwards into air and along walls (free slip).
fn at(i : i32, j : i32) -> vec4f {
  if (i < 0 || j < 0 || i >= i32(P.nx) || j >= i32(P.ny)) { return vec4f(INVALID, 0.0, INVALID, 0.0); }
  return Fi[u32(i) + u32(j) * P.nx];
}
fn grow(id : vec3u, final_ : bool) {
  let i = i32(id.x); let j = i32(id.y); let c = id.x + id.y * P.nx;
  var f = Fi[c];
  let bu = f.x > 1e8; let bv = f.z > 1e8;
  if (bu || bv) {
    var a = vec3f(0.0); var b = vec3f(0.0);
    for (var k = 0; k < 4; k++) {
      let n = at(i + (k & 1) * (1 - (k & 2)), j + (1 - (k & 1)) * (1 - (k & 2)));
      if (n.x < 1e8) { a += vec3f(n.xy, 1.0); }
      if (n.z < 1e8) { b += vec3f(n.zw, 1.0); }
    }
    if (bu) { if (a.z > 0.0) { f.x = a.x / a.z; f.y = a.y / a.z; } else if (final_) { f.x = 0.0; f.y = 0.0; } }
    if (bv) { if (b.z > 0.0) { f.z = b.x / b.z; f.w = b.y / b.z; } else if (final_) { f.z = 0.0; f.w = 0.0; } }
  }
  F[c] = f;
}
@compute @workgroup_size(16, 16) fn grow1(@builtin(global_invocation_id) id : vec3u) { grow(id, false); }
@compute @workgroup_size(16, 16) fn grow2(@builtin(global_invocation_id) id : vec3u) { grow(id, true); }
