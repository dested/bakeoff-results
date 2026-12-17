/** Turning particles into a picture: sunlit plaster, clear water, red ink. */

const VIEW = /* wgsl */ `
struct View {
  size: vec2f, center: vec2f,
  zoom: f32, time: f32, expected: f32, sigma: f32,
  grid: vec2f, count: f32, reveal: f32,
  pointer: vec4f,
};
@group(0) @binding(0) var<uniform> V: View;
fn toCell(px: vec2f) -> vec2f { return (px - V.size * 0.5) / V.zoom + V.center; }
`;

/** Every particle lands in exactly one pixel: count, ink and foam packed in one atomic add. */
export const SPLAT = /* wgsl */ `
${VIEW}
@group(0) @binding(1) var<storage, read> pa: array<vec4u>;
@group(0) @binding(2) var<storage, read> counts: array<u32>;
@group(0) @binding(3) var<storage, read_write> img: array<atomic<u32>>;
@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= counts[0]) { return; }
  let a = pa[id.x];
  let x = bitcast<vec2f>(a.xy);
  if (x.x < 0.0) { return; }
  let p = (x - V.center) * V.zoom + V.size * 0.5;
  if (p.x < 0.0 || p.y < 0.0 || p.x >= V.size.x || p.y >= V.size.y) { return; }
  let dye = ((a.w & 255u) * 7u + 127u) / 255u;
  let foam = (((a.w >> 8u) & 255u) * 7u + 127u) / 255u;
  atomicAdd(&img[u32(p.y) * u32(V.size.x) + u32(p.x)], 1u | (dye << 10u) | (foam << 21u));
}`;

/** Grid state the picture needs: velocity, density, how wet the plaster is. */
export const FIELD = /* wgsl */ `
${VIEW}
@group(0) @binding(1) var<storage, read> vel: array<vec4f>;
@group(0) @binding(2) var<storage, read> rho: array<f32>;
@group(0) @binding(3) var<storage, read_write> wet: array<f32>;
@group(0) @binding(4) var outT: texture_storage_2d<rgba16float, write>;
@compute @workgroup_size(16, 16)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let W = u32(V.grid.x); let H = u32(V.grid.y);
  let i = id.y * W + id.x;
  let r = rho[i];
  var v = vel[i].xy;
  if (id.x + 1u < W && id.y + 1u < H) { v = 0.5 * vec2f(v.x + vel[i + 1u].x, v.y + vel[i + W].y); }
  if (r < 0.2) { v = vec2f(0.0); }
  var w = wet[i];
  // moisture creeps through the plaster, so marks of single drops run together
  if (id.x > 0u && id.y > 0u && id.x + 1u < W && id.y + 1u < H) {
    w = mix(w, 0.25 * (wet[i - 1u] + wet[i + 1u] + wet[i - W] + wet[i + W]), 0.10);
  }
  w = max(w * 0.9994, min(w + r * 0.35, 1.0) * step(0.01, r));
  wet[i] = w;
  textureStore(outT, id.xy, vec4f(v, r, w));
}`;

export const BLUR_H = /* wgsl */ `
${VIEW}
@group(0) @binding(1) var<storage, read> img: array<u32>;
@group(0) @binding(2) var sdfT: texture_2d<f32>;
@group(0) @binding(3) var outT: texture_storage_2d<rgba16float, write>;
@compute @workgroup_size(16, 16)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let size = vec2i(V.size);
  let p = vec2i(id.xy);
  if (p.x >= size.x || p.y >= size.y) { return; }
  let R = i32(ceil(V.sigma * 2.5));
  var s = vec4f(0.0); var n = 0.0;
  let cy = i32(toCell(vec2f(id.xy) + 0.5).y);
  for (var k = -R; k <= R; k++) {
    let w = exp(-0.5 * f32(k * k) / (V.sigma * V.sigma));
    n += w;
    let x = p.x + k;
    if (x < 0 || x >= size.x) { s.w += w; continue; }
    let u = img[p.y * size.x + x];
    let cx = i32(toCell(vec2f(f32(x) + 0.5, 0.0)).x);
    s += w * vec4f(f32(u & 1023u), f32((u >> 10u) & 2047u) / 7.0, f32(u >> 21u) / 7.0, step(0.0, textureLoad(sdfT, vec2i(cx, cy), 0).x));
  }
  textureStore(outT, p, vec4f(s.xyz / (n * V.expected), s.w / n));
}`;

export const BLUR_V = /* wgsl */ `
${VIEW}
@group(0) @binding(1) var inT: texture_2d<f32>;
@group(0) @binding(2) var outT: texture_storage_2d<rgba16float, write>;
@compute @workgroup_size(16, 16)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let size = vec2i(V.size);
  let p = vec2i(id.xy);
  if (p.x >= size.x || p.y >= size.y) { return; }
  let R = i32(ceil(V.sigma * 2.5));
  var s = vec4f(0.0); var n = 0.0;
  for (var k = -R; k <= R; k++) {
    let w = exp(-0.5 * f32(k * k) / (V.sigma * V.sigma));
    n += w;
    s += w * textureLoad(inT, vec2i(p.x, clamp(p.y + k, 0, size.y - 1)), 0);
  }
  textureStore(outT, p, s / n);
}`;

/** Wide blur at quarter resolution: how deep inside the water body a pixel is. */
export const DOWN = /* wgsl */ `
@group(0) @binding(0) var inT: texture_2d<f32>;
@group(0) @binding(1) var outT: texture_storage_2d<rgba16float, write>;
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let o = textureDimensions(outT);
  if (id.x >= o.x || id.y >= o.y) { return; }
  let m = vec2i(textureDimensions(inT)) - 1;
  var s = vec4f(0.0);
  for (var y = 0; y < 4; y++) { for (var x = 0; x < 4; x++) {
    let v = textureLoad(inT, min(vec2i(id.xy) * 4 + vec2i(x, y), m), 0);
    s += vec4f(min(v.x, 1.1 * v.w + 0.001), v.yzw);
  } }
  textureStore(outT, id.xy, s / 16.0);
}`;
export const WIDE = /* wgsl */ `
struct B { dir: vec2i, sigma: f32, pad: f32 };
@group(0) @binding(0) var<uniform> b: B;
@group(0) @binding(1) var inT: texture_2d<f32>;
@group(0) @binding(2) var outT: texture_storage_2d<rgba16float, write>;
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let o = vec2i(textureDimensions(outT));
  let p = vec2i(id.xy);
  if (p.x >= o.x || p.y >= o.y) { return; }
  let R = i32(ceil(b.sigma * 2.2));
  var s = vec4f(0.0); var n = 0.0;
  for (var k = -R; k <= R; k++) {
    let w = exp(-0.5 * f32(k * k) / (b.sigma * b.sigma));
    n += w;
    s += w * textureLoad(inT, clamp(p + b.dir * k, vec2i(0), o - 1), 0);
  }
  textureStore(outT, p, s / n);
}`;

export const COMPOSITE = /* wgsl */ `
${VIEW}
@group(0) @binding(1) var lin: sampler;
@group(0) @binding(2) var sdfT: texture_2d<f32>;
@group(0) @binding(3) var fineT: texture_2d<f32>;
@group(0) @binding(4) var wideT: texture_2d<f32>;
@group(0) @binding(5) var fieldT: texture_2d<f32>;
@group(0) @binding(6) var<storage, read> img: array<u32>;

struct VO { @builtin(position) p: vec4f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> VO {
  var o: VO;
  o.p = vec4f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0, 0.0, 1.0);
  return o;
}

const SUN = vec3f(-0.46, -0.62, 0.64);

fn sdf(c: vec2f) -> f32 { return textureSampleLevel(sdfT, lin, c / V.grid, 0.0).x; }
fn hash(p: vec2f) -> f32 {
  let q = vec2u(vec2i(p) + 32768);
  var h = q.x * 374761393u + q.y * 668265263u;
  h = (h ^ (h >> 13u)) * 1274126177u;
  return f32((h ^ (h >> 16u)) & 0xffffffu) / 16777216.0;
}
fn noise(p: vec2f) -> f32 {
  let i = floor(p); var f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2f(1, 0)), f.x), mix(hash(i + vec2f(0, 1)), hash(i + vec2f(1, 1)), f.x), f.y);
}
fn plaster(c: vec2f) -> f32 {
  return noise(c * 0.07) * 0.45 + noise(c * 0.31 + 17.0) * 0.25 + noise(c * 1.3 + 5.0) * 0.18 + noise(c * 3.1) * 0.12;
}

struct Water { d: f32, dye: f32, foam: f32, body: f32, inner: f32, air: f32 };
fn water(px: vec2f) -> Water {
  let uv = px / V.size;
  let a = textureSampleLevel(fineT, lin, uv, 0.0);
  let w = textureSampleLevel(wideT, lin, uv, 0.0);
  var o: Water;
  let open = max(a.w, 0.15);
  o.d = a.x / open;
  o.dye = a.y / max(a.x, 1e-3);
  o.foam = a.z / max(a.x, 1e-3);
  o.body = smoothstep(0.28, 0.62, o.d);
  o.air = w.z / max(w.x, 0.05);
  o.inner = clamp(w.x / max(w.w, 0.12), 0.0, 1.1);
  return o;
}
fn height(px: vec2f) -> f32 {
  let uv = px / V.size;
  let a = textureSampleLevel(fineT, lin, uv, 0.0);
  let w = textureSampleLevel(wideT, lin, uv, 0.0);
  let f = clamp(a.x / max(a.w, 0.15), 0.0, 1.0);
  let g = clamp(w.x / max(w.w, 0.12), 0.0, 1.0);
  return smoothstep(0.2, 0.95, f) * 0.35 + g * g * (3.0 - 2.0 * g);
}
fn flow(c: vec2f) -> vec4f { return textureSampleLevel(fieldT, lin, c / V.grid, 0.0); }
fn swell(c: vec2f) -> f32 { let v = flow(c).xy; return sqrt(dot(v, v) + 0.0004); }

/** Sunlight focused by ripples: a slow drifting net of bright lines. */
fn caustics(c: vec2f, t: f32) -> f32 {
  // ridged, domain-warped noise: bright where two wavefronts cross
  let w = vec2f(noise(c * 0.08 + vec2f(t * 0.23, 3.0)), noise(c * 0.08 + vec2f(9.0, -t * 0.19))) * 2.2;
  let a = 1.0 - abs(noise(c * 0.125 + w + vec2f(t * 0.16, 0.0)) * 2.0 - 1.0);
  let b = 1.0 - abs(noise(c * 0.15 - w.yx + vec2f(0.0, t * 0.21)) * 2.0 - 1.0);
  return pow(a, 4.0) * 0.5 + pow(b, 5.0) * 0.45 + pow(a * b, 4.0) * 1.3;
}

/** Back panel with the shadows the plaster walls throw on it. */
fn floorLight(c: vec2f) -> vec2f {
  var lit = 1.0;
  let dir = normalize(SUN.xy);
  for (var k = 1; k <= 8; k++) {
    let t = f32(k) * 0.85;
    lit = min(lit, smoothstep(-0.8 - 0.06 * t, 0.2 + 0.22 * t, sdf(c + dir * t)));
  }
  let ao = 1.0 - 0.30 * exp(-max(sdf(c), 0.0) / 3.2);
  return vec2f(lit, ao);
}

@fragment fn fs(@builtin(position) fp: vec4f) -> @location(0) vec4f {
  let px = fp.xy;
  let c = toCell(px);
  let d = sdf(c);
  let e = 0.35;
  let grad = vec2f(sdf(c + vec2f(e, 0)) - sdf(c - vec2f(e, 0)), sdf(c + vec2f(0, e)) - sdf(c - vec2f(0, e))) / (2.0 * e);

  let sunC = vec3f(0.885, 0.815, 0.695);
  let skyC = vec3f(0.335, 0.365, 0.43);

  // --- water surface
  let w = water(px);
  let hs = 1.25;
  let hx = height(px + vec2f(hs, 0)) - height(px - vec2f(hs, 0));
  let hy = height(px + vec2f(0, hs)) - height(px - vec2f(0, hs));
  let fl = flow(c);
  let q = 1.3;
  let sx0 = swell(c - vec2f(q, 0)); let sx1 = swell(c + vec2f(q, 0));
  let sy0 = swell(c - vec2f(0, q)); let sy1 = swell(c + vec2f(0, q));
  let s0 = swell(c);
  let moving = vec2f(sx1 - sx0, sy1 - sy0);
  let focus = (sx0 + sx1 + sy0 + sy1 - 4.0 * s0);
  let edgeN = vec2f(hx, hy) * (0.9 * V.zoom);
  let N = normalize(vec3f(-edgeN * 0.9 + moving * 0.55, 1.0));

  // --- back panel, seen through the water
  let fc = c + N.xy * 2.2 * w.body;
  let fl2 = floorLight(fc);
  let tex = plaster(fc);
  let wetness = flow(fc).w;
  var base = mix(vec3f(0.80, 0.775, 0.735), vec3f(0.88, 0.86, 0.825), tex);
  base *= mix(vec3f(1.0), vec3f(0.80, 0.82, 0.84), smoothstep(0.1, 0.9, wetness) * (1.0 - w.body));
  // shadow and caustic edge of the water itself on the panel behind it
  let sh = water(px - SUN.xy * -7.0 * V.zoom * 0.5);
  let shade = sh.body * (1.0 - w.body);
  let lightThrough = mix(vec3f(1.0), vec3f(0.55, 0.80, 0.86), shade * 0.75);
  let caustic = clamp(1.0 + (focus * 1.5 + caustics(fc, V.time) * 0.62 - 0.22) * w.body, 0.5, 2.6);
  var col = base * (sunC * fl2.x * caustic * lightThrough + skyC) * fl2.y;

  // --- water body: light is lost to red first, then green
  let depth = 0.30 + 1.45 * w.inner * w.inner;
  let aer = smoothstep(0.015, 0.22, w.air);
  let clear = exp(-depth * mix(vec3f(2.1, 0.50, 0.30), vec3f(1.5, 0.34, 0.30), aer));
  let scatter = mix(vec3f(0.0, 0.205, 0.300), vec3f(0.06, 0.36, 0.42), aer) * (0.60 + 0.45 * fl2.x);
  var wcol = col * clear + scatter * (1.0 - exp(-depth * 1.0));
  // ink
  let ink = smoothstep(0.02, 0.85, w.dye);
  let inkT = exp(-ink * 2.6 * vec3f(0.10, 2.3, 1.9));
  let inkCol = mix(col, vec3f(0.9), 0.25) * inkT * vec3f(1.0, 0.9, 0.8) + vec3f(0.16, 0.0, 0.015) * ink;
  wcol = mix(wcol, inkCol, smoothstep(0.0, 0.42, w.dye));
  // whitewater
  let grain = f32(img[min(u32(px.y), u32(V.size.y) - 1u) * u32(V.size.x) + min(u32(px.x), u32(V.size.x) - 1u)] & 1023u) / V.expected;
  let fleck = clamp((grain - w.d) * 0.5, -0.6, 1.0);
  let fm = smoothstep(0.14, 0.95, w.foam + 0.10 * fleck);
  let white = mix(vec3f(0.955, 0.99, 1.0), vec3f(1.0, 0.62, 0.56), ink * 0.8) * (0.80 + 0.25 * fl2.x);
  wcol = mix(wcol, white, clamp(fm * (0.82 + 0.16 * fleck), 0.0, 0.94));
  // a trace of the individual particles everywhere
  wcol *= 1.0 + fleck * 0.05;
  // surface light
  let Hv = normalize(normalize(SUN) + vec3f(0, 0, 1));
  let spec = pow(max(dot(N, Hv), 0.0), 70.0);
  let rim = clamp(dot(-edgeN, normalize(SUN.xy)), -1.0, 1.0);
  wcol += vec3f(1.0, 0.98, 0.94) * (spec * 0.55 + max(rim, 0.0) * 0.34) * w.body;
  wcol *= 1.0 - max(-rim, 0.0) * 0.30;
  col = mix(col, wcol, w.body);
  // loose droplets
  let drop = (1.0 - w.body) * clamp(1.0 - exp(-w.d * 3.2), 0.0, 1.0);
  col = mix(col, mix(vec3f(0.30, 0.58, 0.68), vec3f(0.97), 0.35 + 0.4 * clamp(fleck, 0.0, 1.0)) * mix(vec3f(1.0), vec3f(1.0, 0.35, 0.3), ink), drop * 0.75);

  // --- plaster walls, standing proud of the panel
  let bev = clamp(1.0 + d / 1.15, 0.0, 1.0);
  let g3 = plaster(c * 1.7 + 91.0);
  let bump = vec2f(plaster(c + vec2f(0.5, 0)) - plaster(c - vec2f(0.5, 0)), plaster(c + vec2f(0, 0.5)) - plaster(c - vec2f(0, 0.5)));
  let wn = normalize(vec3f(grad * bev * bev * 1.5 - bump * 0.2, 1.0));
  let lam = max(dot(wn, normalize(SUN)), 0.0);
  var wall = mix(vec3f(0.925, 0.91, 0.885), vec3f(0.965, 0.955, 0.935), g3) * (sunC * lam * 1.36 + skyC * 0.72);
  // light bounced out of the water onto the edge of the plaster
  let near = water(px + grad * 5.0 * V.zoom * 0.5);
  wall = mix(wall, wall * mix(vec3f(0.72, 0.95, 1.0), vec3f(1.0, 0.72, 0.68), smoothstep(0.1, 0.5, near.dye)), near.body * bev * 0.8);
  let wallA = smoothstep(0.5, -0.5, d * V.zoom);
  col = mix(col, wall, wallA);

  // --- pointer ring
  if (V.pointer.z > 0.0) {
    let r = abs(length(px - V.pointer.xy) - V.pointer.z);
    col = mix(col, vec3f(0.12, 0.2, 0.24), smoothstep(1.6, 0.4, r) * 0.55 * V.pointer.w);
  }
  // falloff of the sunlight across the room
  let uv = px / V.size - vec2f(0.36, 0.28);
  col *= 1.05 - 0.26 * dot(uv, uv);
  col = col * (1.0 + col * 0.12) / (1.0 + col * 0.18);
  col = pow(max(col, vec3f(0.0)), vec3f(1.06));
  col += (hash(px) - 0.5) / 255.0;
  return vec4f(col, 1.0);
}`;
