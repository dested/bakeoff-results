// Counts -> smooth fields, separable Gaussian.  Output is premultiplied: (amount, ink, foam, dyed) x amount.
@group(0) @binding(0) var<uniform> V : View;
@group(0) @binding(1) var<storage, read> buf : array<u32>;
@group(0) @binding(5) var<storage, read_write> wipe : array<vec2u>;
@group(0) @binding(2) var src : texture_2d<f32>;
@group(0) @binding(3) var dst : texture_storage_2d<rgba16float, write>;
override R : i32 = 4;
override SIGMA : f32 = 1.8;
fn raw(x : i32, y : i32) -> vec4f {
  if (x < 0 || x >= i32(V.res.x)) { return vec4f(0.0); }
  let k = (u32(x) + u32(y) * V.stride) * 2u;
  let a = buf[k]; let b = buf[k + 1u];
  return vec4f(f32(a & 4095u), f32(a >> 12u) / 50.0, f32(b & 0x3ffffu) / 63.0, f32(b >> 18u));
}
fn w(i : i32) -> f32 { return exp(-0.5 * f32(i * i) / (SIGMA * SIGMA)); }
@compute @workgroup_size(16, 16) fn blurH(@builtin(global_invocation_id) id : vec3u) {
  if (f32(id.x) >= V.res.x || f32(id.y) >= V.res.y) { return; }
  var s = vec4f(0.0); var n = 0.0;
  for (var i = -R; i <= R; i++) { let k = w(i); s += k * raw(i32(id.x) + i, i32(id.y)); n += k; }
  textureStore(dst, id.xy, s / (n * V.full));
}
@compute @workgroup_size(16, 16) fn blurV(@builtin(global_invocation_id) id : vec3u) {
  if (f32(id.x) >= V.res.x || f32(id.y) >= V.res.y) { return; }
  var s = vec4f(0.0); var n = 0.0;
  for (var i = -R; i <= R; i++) {
    let k = w(i); n += k;
    let y = i32(id.y) + i;
    if (y >= 0 && y < i32(V.res.y)) { s += k * textureLoad(src, vec2i(i32(id.x), y), 0); }
  }
  textureStore(dst, id.xy, s / n);
  wipe[id.x + id.y * V.stride] = vec2u(0u);     // counts are spent, leave the buffer clean for the next frame
}
// half resolution, wider: the soft body of the water, for shape, shadow and glow
@group(0) @binding(4) var samp : sampler;
@compute @workgroup_size(16, 16) fn down(@builtin(global_invocation_id) id : vec3u) {
  let d = vec2f(textureDimensions(dst)); let uv = (vec2f(id.xy) + 0.5) / d;
  if (uv.x >= 1.0 || uv.y >= 1.0) { return; }
  let t = 1.0 / vec2f(textureDimensions(src));
  var s = textureSampleLevel(src, samp, uv, 0.0) * 0.25;
  for (var k = 0; k < 8; k++) { let a = f32(k) * 0.785398; s += textureSampleLevel(src, samp, uv + vec2f(cos(a), sin(a)) * t * 3.0, 0.0) * (0.75 / 8.0); }
  textureStore(dst, id.xy, s);
}
