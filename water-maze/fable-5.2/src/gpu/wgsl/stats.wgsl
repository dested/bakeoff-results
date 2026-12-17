// Water and kinetic energy per maze cell, for the sound, the HUD and for noticing which cells have been reached.
@group(0) @binding(0) var<uniform> P : Params;
@group(0) @binding(1) var<storage, read> dens : array<f32>;
@group(0) @binding(2) var<storage, read> F : array<vec4f>;
@group(0) @binding(3) var<storage, read> ct : array<u32>;
@group(0) @binding(4) var<storage, read_write> stat : array<atomic<u32>>;
var<workgroup> acc : array<vec2f, 256>;
var<workgroup> row : array<vec2f, 16>;
@compute @workgroup_size(1) fn nothing() { }
@compute @workgroup_size(16, 16) fn stats(@builtin(global_invocation_id) id : vec3u, @builtin(local_invocation_index) l : u32) {
  let c = id.x + id.y * P.nx;
  var v = vec2f(0.0);
  if (ct[c] == 1u) { let q = F[c].xz / P.pitch; let d = min(dens[c], 1.5); v = vec2f(d, d * min(dot(q, q), 4000.0)); }
  acc[l] = v;
  workgroupBarrier();
  if (l < 16u) { var s = vec2f(0.0); for (var k = 0u; k < 16u; k++) { s += acc[l * 16u + k]; } row[l] = s; }
  workgroupBarrier();
  if (l == 0u) {
    var t = vec2f(0.0); for (var k = 0u; k < 16u; k++) { t += row[k]; }
    let p = u32(P.pitch); let i = (id.x / p + id.y / p * (P.nx / p)) * 2u;
    atomicAdd(&stat[i], u32(t.x * 16.0)); atomicAdd(&stat[i + 1u], u32(t.y));
  }
}
