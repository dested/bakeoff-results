// Particle kernels: spawn, particles -> grid (APIC), grid -> particles (APIC/FLIP blend + RK2), counting sort.
@group(0) @binding(0) var<uniform> P : Params;
@group(0) @binding(1) var<storage, read_write> S : State;
@group(0) @binding(2) var<storage, read_write> pv : array<vec4f>;   // position.xy, velocity.xy
@group(0) @binding(3) var<storage, read_write> ca : array<vec4u>;   // affine velocity (4 halves), ink|foam|tint, spare
@group(0) @binding(4) var<storage, read_write> g : array<atomic<i32>>; // per cell: u momentum, u weight, v momentum, v weight
@group(0) @binding(5) var<storage, read> solid : array<u32>;
@group(0) @binding(6) var<storage, read> F : array<vec4f>;          // per cell: u, du, v, dv
@group(0) @binding(7) var<storage, read> dens : array<f32>;
@group(0) @binding(8) var<storage, read_write> cnt : array<atomic<u32>>;
@group(0) @binding(9) var<storage, read_write> pv2 : array<vec4f>;
@group(0) @binding(10) var<storage, read_write> ca2 : array<vec4u>;

@compute @workgroup_size(1) fn clampCount() {
  let c = min(atomicLoad(&S.count), P.cap);
  atomicStore(&S.count, c);
}

// ---- spawn ------------------------------------------------------------------------------------
@compute @workgroup_size(64) fn emit(@builtin(global_invocation_id) id : vec3u) {
  if (id.x >= P.nEmit) { return; }
  let s = hash(id.x ^ hash(P.seed));
  // Stratified along the nozzle, uniform along the strip of water that left it during this step.
  let a = (f32(id.x) + rnd(s)) / f32(P.nEmit) * 2.0 - 1.0;
  let b = rnd(s + 1u);
  let d = P.emitDir; let n = vec2f(-d.y, d.x);
  let x = P.emit.xy + n * a * P.emit.z + d * b * P.emit.w * P.dt;
  if (x.x < 1.0 || x.y < 1.0 || x.x > f32(P.nx) - 1.0 || x.y > f32(P.ny) - 1.0) { return; }
  let c = u32(x.x) + u32(x.y) * P.nx;
  if (solid[c] != 0u) { return; }
  // Flooded nozzle: only as much water gets in as the water already there makes room for.
  if (dens[c] > 0.9) {
    let room = dot(vec2f(F[c].x, F[c].z), d) / P.emit.w;
    if (rnd(s + 7u) > room) { return; }
  }
  let k = atomicAdd(&S.count, 1u);
  if (k >= P.cap) { return; }
  let edge = 1.0 - 0.25 * a * a;
  pv[k] = vec4f(x, d * P.emit.w * edge + (vec2f(rnd(s + 2u), rnd(s + 3u)) - 0.5) * P.emit.w * 0.05);
  let ink = u32(clamp(P.ink + (rnd(s + 4u) - 0.5) * 0.03, 0.0, 1.0) * 255.0);
  ca[k] = vec4u(0u, 0u, ink | (u32(rnd(s + 5u) * 255.0) << 16u), 0u);
  atomicAdd(&S.emitted, 1u);
}

// ---- particles to grid ------------------------------------------------------------------------
fn put(c : u32, o : u32, w : f32, v : f32) {
  atomicAdd(&g[c * 4u + o], i32(round(w * v * FM)));
  atomicAdd(&g[c * 4u + o + 1u], i32(round(w * FW)));
}
@compute @workgroup_size(256) fn p2g(@builtin(global_invocation_id) id : vec3u) {
  if (id.x >= atomicLoad(&S.count)) { return; }
  let q = pv[id.x];
  if (q.x < 0.0) { return; }
  let c = ca[id.x].xy;
  let cu = unpack2x16float(c.x); let cv = unpack2x16float(c.y);
  {
    let x = vec2f(q.x, q.y - 0.5); let b = floor(x); let f = x - b;
    let k = u32(b.x) + u32(b.y) * P.nx;
    let v0 = q.z - dot(cu, f);
    put(k, 0u, (1.0 - f.x) * (1.0 - f.y), v0);
    put(k + 1u, 0u, f.x * (1.0 - f.y), v0 + cu.x);
    put(k + P.nx, 0u, (1.0 - f.x) * f.y, v0 + cu.y);
    put(k + P.nx + 1u, 0u, f.x * f.y, v0 + cu.x + cu.y);
  }
  {
    let x = vec2f(q.x - 0.5, q.y); let b = floor(x); let f = x - b;
    let k = u32(b.x) + u32(b.y) * P.nx;
    let v0 = q.w - dot(cv, f);
    put(k, 2u, (1.0 - f.x) * (1.0 - f.y), v0);
    put(k + 1u, 2u, f.x * (1.0 - f.y), v0 + cv.x);
    put(k + P.nx, 2u, (1.0 - f.x) * f.y, v0 + cv.y);
    put(k + P.nx + 1u, 2u, f.x * f.y, v0 + cv.x + cv.y);
  }
}

// ---- grid to particles ------------------------------------------------------------------------
fn velAt(p : vec2f) -> vec2f {
  let xu = vec2f(p.x, p.y - 0.5); let bu = floor(xu); let fu = xu - bu; let ku = u32(bu.x) + u32(bu.y) * P.nx;
  let xv = vec2f(p.x - 0.5, p.y); let bv = floor(xv); let fv = xv - bv; let kv = u32(bv.x) + u32(bv.y) * P.nx;
  return vec2f(
    mix(mix(F[ku].x, F[ku + 1u].x, fu.x), mix(F[ku + P.nx].x, F[ku + P.nx + 1u].x, fu.x), fu.y),
    mix(mix(F[kv].z, F[kv + 1u].z, fv.x), mix(F[kv + P.nx].z, F[kv + P.nx + 1u].z, fv.x), fv.y));
}
fn isSolid(p : vec2f) -> bool { return solid[u32(p.x) + u32(p.y) * P.nx] != 0u; }

// Position-only relaxation.  The pressure solve keeps the volume right globally; this un-clumps particles locally
// (a fast sheet slamming into a wall lands many cells' worth of water in one) without adding any momentum.
fn dn(i : u32, own : f32) -> f32 { return select(max(dens[i], 1.0), own, solid[i] != 0u); }
fn spread(p : vec2f, dc : f32, i : u32) -> vec2f {
  if (dc < 1.04) { return vec2f(0.0); }
  let c = u32(p.x) + u32(p.y) * P.nx;
  var g = vec2f(dn(c + 1u, dc) - dn(c - 1u, dc), dn(c + P.nx, dc) - dn(c - P.nx, dc));
  let l = length(g);
  let o = min(dc - 1.0, 1.0);
  g = -g * (min(l * 0.35, 0.45) / max(l, 1e-4));
  let a = rnd(i * 7u + P.frame * 13u) * 6.2831853;
  return g + vec2f(cos(a), sin(a)) * 0.42 * o * o;
}

@compute @workgroup_size(256) fn g2p(@builtin(global_invocation_id) id : vec3u) {
  if (id.x >= atomicLoad(&S.count)) { return; }
  let q = pv[id.x];
  if (q.x < 0.0) { return; }
  var p = q.xy;
  // Sample the projected grid: PIC velocity, FLIP change, and the velocity gradient (APIC).
  let xu = vec2f(p.x, p.y - 0.5); let bu = floor(xu); let fu = xu - bu; let ku = u32(bu.x) + u32(bu.y) * P.nx;
  let a0 = F[ku].xy; let a1 = F[ku + 1u].xy; let a2 = F[ku + P.nx].xy; let a3 = F[ku + P.nx + 1u].xy;
  let xv = vec2f(p.x - 0.5, p.y); let bv = floor(xv); let fv = xv - bv; let kv = u32(bv.x) + u32(bv.y) * P.nx;
  let b0 = F[kv].zw; let b1 = F[kv + 1u].zw; let b2 = F[kv + P.nx].zw; let b3 = F[kv + P.nx + 1u].zw;
  let su = mix(mix(a0, a1, fu.x), mix(a2, a3, fu.x), fu.y);
  let sv = mix(mix(b0, b1, fv.x), mix(b2, b3, fv.x), fv.y);
  let cu = vec2f(mix(a1.x - a0.x, a3.x - a2.x, fu.y), mix(a2.x - a0.x, a3.x - a1.x, fu.x));
  let cv = vec2f(mix(b1.x - b0.x, b3.x - b2.x, fv.y), mix(b2.x - b0.x, b3.x - b1.x, fv.x));
  let pic = vec2f(su.x, sv.x);
  let dc = dens[u32(p.x) + u32(p.y) * P.nx];
  // Spray (nearly empty cells) is ballistic; bulk water blends FLIP with APIC.
  var v = mix(pic, q.zw + vec2f(su.y, sv.y), P.flip);

  if (P.stirR > 0.0) {
    let r = (p - P.stir.xy) / P.stirR; let w = exp(-dot(r, r) * 2.0);
    v = mix(v, P.stir.zw, w * min(1.0, P.dt * 30.0));
  }

  // RK2 through the divergence-free field, then walk the path so nothing tunnels through a wall.
  let mid = clamp(p + pic * P.dt * 0.5, vec2f(1.0), vec2f(f32(P.nx), f32(P.ny)) - 2.0);
  var d = select(velAt(mid), pic, isSolid(mid)) * P.dt;
  d += spread(p, dc, id.x);
  let n = clamp(ceil(max(abs(d.x), abs(d.y)) * 1.25), 1.0, 24.0);
  let st = d / n;
  var go = vec2f(1.0);
  let e = 0.02;
  for (var i = 0.0; i < n; i += 1.0) {
    let nx = p.x + st.x * go.x;
    if (isSolid(vec2f(nx, p.y))) {
      p.x = select(floor(p.x) + 1.0 - e, floor(p.x) + e, st.x < 0.0); v.x = 0.0; go.x = 0.0;
    } else { p.x = nx; }
    let ny = p.y + st.y * go.y;
    if (isSolid(vec2f(p.x, ny))) {
      p.y = select(floor(p.y) + 1.0 - e, floor(p.y) + e, st.y < 0.0); v.y = 0.0; go.y = 0.0;
    } else { p.y = ny; }
    if (u32(p.y) >= P.sinkY) { break; }
  }
  if (p.y < 1.0) { pv[id.x].x = -1.0; atomicAdd(&S.lost, 1u); return; }     // spray that leaves through the open top
  // A wall grew over this particle: step out of it.
  if (isSolid(p)) {
    var best = 1e9; var to = p;
    for (var k = 1; k <= 6; k++) { for (var dir = 0; dir < 4; dir++) {
      let o = vec2f(f32((dir & 1) * (1 - (dir & 2))), f32((1 - (dir & 1)) * (1 - (dir & 2)))) * f32(k);
      let t = clamp(p + o, vec2f(1.0), vec2f(f32(P.nx), f32(P.ny)) - 1.1);
      if (f32(k) < best && !isSolid(t)) { best = f32(k); to = t; }
    } }
    if (best > 100.0) { pv[id.x].x = -1.0; atomicAdd(&S.lost, 1u); return; }
    p = to; v = vec2f(0.0);
  }
  var attr = ca[id.x].z;
  if (u32(p.y) >= P.sinkY) {
    pv[id.x].x = -1.0; atomicAdd(&S.drained, 1u);
    if ((attr & 255u) > 200u) { atomicAdd(&S.hot, 1u); }
    return;
  }
  let vl = f32(P.ny) * 6.0;
  v = clamp(v, vec2f(-vl), vec2f(vl));
  // Foam: air gets whipped in where water is fast, torn and thin.
  let sp = length(v) / P.pitch;
  let shear = length(cu) + length(cv);
  let thin = 1.0 - smoothstep(0.35, 0.95, dc);
  var foam = f32((attr >> 8u) & 255u) / 255.0;
  let long = smoothstep(0.006, 0.011, P.dt);     // long substeps tear the velocity field more than real water would
  let src = smoothstep(5.0, 16.0, sp) * (thin * 5.0 + smoothstep(90.0, 320.0, shear) * 1.6) * (1.0 - 0.65 * long);
  foam = clamp(foam + (src * (1.0 - foam) - foam * 1.15) * P.dt, 0.0, 1.0);
  let dith = rnd(id.x * 31u + P.frame) ;
  attr = (attr & 0xffff00ffu) | (u32(clamp(foam * 255.0 + dith, 0.0, 255.0)) << 8u);
  pv[id.x] = vec4f(p, v);
  let m = 30000.0;
  ca[id.x] = vec4u(pack2x16float(clamp(cu, vec2f(-m), vec2f(m))), pack2x16float(clamp(cv, vec2f(-m), vec2f(m))), attr, ca[id.x].w);
}

const TILE = 4u;
fn tile(p : vec2f) -> u32 { return u32(p.x) / TILE + u32(p.y) / TILE * ((P.nx + TILE - 1u) / TILE); }
// ---- counting sort (also compacts drained particles away) -----------------------------------------
@compute @workgroup_size(256) fn scount(@builtin(global_invocation_id) id : vec3u) {
  if (id.x >= atomicLoad(&S.count)) { return; }
  let p = pv[id.x].xy;
  if (p.x < 0.0) { return; }
  atomicAdd(&cnt[tile(p)], 1u);
}
@compute @workgroup_size(256) fn sscatter(@builtin(global_invocation_id) id : vec3u) {
  if (id.x >= atomicLoad(&S.count)) { return; }
  let q = pv[id.x];
  if (q.x < 0.0) { return; }
  let k = atomicAdd(&cnt[tile(q.xy)], 1u);
  pv2[k] = q;
  ca2[k] = ca[id.x];
}
