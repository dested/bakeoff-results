// Height of the ceramic (1 = touches the glass, 0 = back plate), plus how much open space the blur kernel sees.
@group(0) @binding(0) var<uniform> V : View;
@group(0) @binding(1) var<storage, read> walls : array<vec4f>;
@group(0) @binding(2) var dst : texture_storage_2d<rgba16float, write>;
fn W(i : i32, j : i32) -> vec4f {
  if (j < 0 && i >= 0 && i < i32(V.M)) { let s = walls[u32(i)].w; return vec4f(0.0, 1.0 - s, s, 0.0); }
  if (i < 0 || j < 0 || i >= i32(V.M) || j >= i32(V.N)) { return vec4f(1.0, 1.0, 0.0, 0.0); }
  return walls[u32(i + j * i32(V.M))];
}
fn seg(p : vec2f, a : vec2f, b : vec2f) -> f32 { let q = p - a; let d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0.0, 1.0)); }
fn box(p : vec2f, c : vec2f, h : vec2f, r : f32) -> f32 { let q = abs(p - c) - h + r; return length(max(q, vec2f(0.0))) + min(max(q.x, q.y), 0.0) - r; }
// distance and height of everything that stands around point u (in maze cells)
fn field(u : vec2f) -> vec2f {          // x: height, y: distance to the nearest standing edge, in maze cells
  let c = floor(u); let i = i32(c.x); let j = i32(c.y);
  let hw = 3.0 / 32.0; let aa = 0.75 / V.pitch;
  var h = 0.0; var dmin = 10.0;
  for (var a = -1; a <= 1; a++) { for (var b = -1; b <= 1; b++) {
    let ii = i + a; let jj = j + b; let w = W(ii, jj); let o = vec2f(f32(ii), f32(jj));
    if (w.z < 1.0) {        // uncarved stone
      let d = box(u, o + 0.5, vec2f(0.5 + hw), hw * 0.55);
      h = max(h, (1.0 - w.z) * (1.0 - smoothstep(-aa, aa, d))); dmin = min(dmin, d + w.z);
    }
    if (w.x > 0.0) { let d = box(u, o + vec2f(1.0, 0.5), vec2f(hw, 0.5 + hw), hw * 0.55); h = max(h, w.x * (1.0 - smoothstep(-aa, aa, d))); dmin = min(dmin, d + (1.0 - w.x)); }
    if (w.y > 0.0) { let d = box(u, o + vec2f(0.5, 1.0), vec2f(0.5 + hw, hw), hw * 0.55); h = max(h, w.y * (1.0 - smoothstep(-aa, aa, d))); dmin = min(dmin, d + (1.0 - w.y)); }
  } }
  return vec2f(h, dmin);
}
@compute @workgroup_size(16, 16) fn walls_(@builtin(global_invocation_id) id : vec3u) {
  if (f32(id.x) >= V.res.x || f32(id.y) >= V.res.y) { return; }
  let p = (vec2f(id.xy) + 0.5 - V.org) / V.pitch;
  let f = field(p);
  // open fraction of a Gaussian of 2.2 px straddling a straight wall edge: an erf of the distance
  let x = f.y * V.pitch / 2.2;
  let open = 0.5 + 0.5 * tanh(x * 0.85);
  textureStore(dst, id.xy, vec4f(f.x, f.y * V.pitch, open, 0.0));
}
