// Every particle lands on one pixel.  Word 0: count | ink, word 1: foam | dyed.
@group(0) @binding(0) var<uniform> V : View;
@group(0) @binding(1) var<storage, read> S : array<u32>;
@group(0) @binding(2) var<storage, read> pv : array<vec4f>;
@group(0) @binding(3) var<storage, read> ca : array<vec4u>;
@group(0) @binding(4) var<storage, read_write> buf : array<atomic<u32>>;
@compute @workgroup_size(256) fn splat(@builtin(global_invocation_id) id : vec3u) {
  if (id.x >= S[0]) { return; }
  let r = pv[id.x];
  if (r.x < 0.0) { return; }
  // Motion blur: show the particle at a random moment while the shutter was open.
  var h = id.x * 747796405u + u32(V.seed) * 2891336453u; h = ((h >> ((h >> 28u) + 4u)) ^ h) * 277803737u; h = (h >> 22u) ^ h;
  let q = r.xy - r.zw * (V.shutter * f32(h >> 8u) / 16777216.0);
  let p = vec2i(floor(V.org + q * V.scale));
  if (p.x < 0 || p.y < 0 || p.x >= i32(V.res.x) || p.y >= i32(V.res.y)) { return; }
  let a = ca[id.x].z;
  // ink 0..200 is plain water, 201..255 is dyed; both map their own range onto 0..50
  let i = a & 255u; let hot = u32(i > 200u); let ink = select(i >> 2u, i - 201u, i > 200u); let foam = (a >> 10u) & 63u;
  let k = (u32(p.x) + u32(p.y) * V.stride) * 2u;
  atomicAdd(&buf[k], 1u | (ink << 12u));
  atomicAdd(&buf[k + 1u], foam | (hot << 18u));
}
