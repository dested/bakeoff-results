// WGSL for drawing: particle sprites are accumulated into a texture, smoothed,
// and shaded as one continuous liquid surface over the SDF-drawn maze.
import { PARTICLE } from './sim.js';

const CAM = /* wgsl */ `
struct Cam {
  center: vec2f, res: vec2f,
  zoom: f32, time: f32, radius: f32, d0: f32,
  vref: f32, glow: f32, fade: f32, particleAlpha: f32,
  W: u32, H: u32, stride: u32, pitch: f32,
  origin: vec2f, mazeSize: vec2f,
  pointer: vec2f, pointerR: f32, basinY: f32,
}
`;

export const splatWGSL = CAM + PARTICLE + /* wgsl */ `
@group(0) @binding(0) var<uniform> C: Cam;
@group(0) @binding(1) var<storage, read> particles: array<Particle>;

struct Out {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
  @location(1) @interpolate(flat) data: vec2f,
}

@vertex
fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> Out {
  var out: Out;
  let p = particles[ii];
  let corner = vec2f(f32(vi & 1u), f32(vi >> 1u)) * 2.0 - 1.0;
  if (p.pos.x < 0.0) {
    out.pos = vec4f(3.0, 3.0, 0.0, 1.0);
    return out;
  }
  let speed = min(length(unpack2x16float(p.vel)) / C.vref, 1.5);
  let world = p.pos + corner * C.radius;
  let s = (world - C.center) * C.zoom / (C.res * 0.5);
  out.pos = vec4f(s.x, -s.y, 0.0, 1.0);
  out.uv = corner;
  out.data = vec2f(speed, exp(-max(C.time - p.birth, 0.0) / 11.0));
  return out;
}

@fragment
fn fs(in: Out) -> @location(0) vec4f {
  var q = max(1.0 - dot(in.uv, in.uv), 0.0);
  q *= q;
  return vec4f(q, q * in.data.x, q * in.data.y, q * in.data.x * in.data.x);
}
`;

const FULL = /* wgsl */ `
struct V { @builtin(position) pos: vec4f, @location(0) uv: vec2f }
@vertex
fn vs(@builtin(vertex_index) i: u32) -> V {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  var o: V;
  o.pos = vec4f(p * 2.0 - 1.0, 0.0, 1.0);
  o.uv = vec2f(p.x, 1.0 - p.y);
  return o;
}
`;

export const downWGSL = FULL + /* wgsl */ `
@group(0) @binding(0) var samp: sampler;
@group(0) @binding(1) var src: texture_2d<f32>;
@fragment
fn fs(v: V) -> @location(0) vec4f {
  let t = 0.5 / vec2f(textureDimensions(src));
  return 0.25 * (textureSample(src, samp, v.uv + vec2f(-t.x, -t.y)) + textureSample(src, samp, v.uv + vec2f(t.x, -t.y))
    + textureSample(src, samp, v.uv + vec2f(-t.x, t.y)) + textureSample(src, samp, v.uv + vec2f(t.x, t.y)));
}
`;

export const blurWGSL = FULL + /* wgsl */ `
override DX: f32 = 1.0;
override DY: f32 = 0.0;
@group(0) @binding(0) var samp: sampler;
@group(0) @binding(1) var src: texture_2d<f32>;
@fragment
fn fs(v: V) -> @location(0) vec4f {
  let t = vec2f(DX, DY) / vec2f(textureDimensions(src));
  var c = textureSample(src, samp, v.uv) * 0.227027;
  c += (textureSample(src, samp, v.uv + t * 1.384615) + textureSample(src, samp, v.uv - t * 1.384615)) * 0.316216;
  c += (textureSample(src, samp, v.uv + t * 3.230769) + textureSample(src, samp, v.uv - t * 3.230769)) * 0.070270;
  return c;
}
`;

const FLUX = /* wgsl */ `
fn fluxAt(p: vec2f) -> vec2f {
  let g = clamp(p - 0.5, vec2f(0.0), vec2f(f32(C.W), f32(C.H)) - 1.001);
  let base = floor(g);
  let f = g - base;
  let n = u32(base.y) * C.stride + u32(base.x);
  return mix(mix(flux[n], flux[n + 1u], f.x), mix(flux[n + C.stride], flux[n + C.stride + 1u], f.x), f.y);
}
`;

// Strength of the long-exposure flow, rendered small so it can be blurred.
export const glowWGSL = CAM + FULL + /* wgsl */ `
@group(0) @binding(0) var<uniform> C: Cam;
@group(0) @binding(1) var<storage, read> flux: array<vec2f>;
${FLUX}
@fragment
fn fs(v: V) -> @location(0) vec4f {
  let world = C.center + (v.uv - 0.5) * C.res / C.zoom;
  if (world.x < 0.0 || world.y < 0.0 || world.x > f32(C.W) || world.y > f32(C.H)) { return vec4f(0.0); }
  let f = fluxAt(world);
  var m = smoothstep(0.06, 0.30, length(f) / C.vref);
  m *= 1.0 - smoothstep(C.basinY - 2.0, C.basinY + 6.0, world.y);
  return vec4f(m, m, m, 1.0);
}
`;

export const compositeWGSL = CAM + FULL + /* wgsl */ `
@group(0) @binding(0) var<uniform> C: Cam;
@group(0) @binding(1) var samp: sampler;
@group(0) @binding(2) var splat: texture_2d<f32>;
@group(0) @binding(3) var soft: texture_2d<f32>;
@group(0) @binding(4) var wide: texture_2d<f32>;
@group(0) @binding(5) var halo: texture_2d<f32>;
@group(0) @binding(6) var<storage, read> sdf: array<f32>;
@group(0) @binding(7) var<storage, read> flux: array<vec2f>;
${FLUX}
fn sdfAt(p: vec2f) -> f32 {
  let g = clamp(p - 0.5, vec2f(0.0), vec2f(f32(C.W), f32(C.H)) - 1.001);
  let base = floor(g);
  let f = g - base;
  let n = u32(base.y) * C.stride + u32(base.x);
  return mix(mix(sdf[n], sdf[n + 1u], f.x), mix(sdf[n + C.stride], sdf[n + C.stride + 1u], f.x), f.y);
}

fn hash2(p: vec2f) -> f32 {
  var q = fract(p * vec2f(123.34, 456.21));
  q += dot(q, q + 45.32);
  return fract(q.x * q.y);
}
fn noise(p: vec2f) -> f32 {
  let i = floor(p);
  var f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2f(1.0, 0.0)), f.x), mix(hash2(i + vec2f(0.0, 1.0)), hash2(i + vec2f(1.0, 1.0)), f.x), f.y);
}

// The empty maze: tiled back wall behind the water.
fn backdrop(w: vec2f) -> vec3f {
  let h = w.y / f32(C.H);
  var col = mix(vec3f(0.040, 0.052, 0.078), vec3f(0.016, 0.021, 0.036), h);
  let cell = (w - C.origin) / C.pitch;
  let tile = floor(cell * 3.0);
  col *= 0.86 + 0.26 * hash2(tile + 17.0);
  let g = abs(fract(cell * 3.0) - 0.5);
  col *= 1.0 - 0.22 * smoothstep(0.44, 0.5, max(g.x, g.y));
  col *= 0.9 + 0.2 * noise(w * 0.55);
  return col;
}

@fragment
fn fs(v: V) -> @location(0) vec4f {
  let px = v.uv * C.res;
  let world = C.center + (px - C.res * 0.5) / C.zoom;
  let inside = world.x >= 0.0 && world.y >= 0.0 && world.x <= f32(C.W) && world.y <= f32(C.H);
  let s = select(-8.0, sdfAt(world), inside);
  let texel = 1.0 / C.res;

  let sp = textureSampleLevel(splat, samp, v.uv, 0.0);
  let so = textureSampleLevel(soft, samp, v.uv, 0.0);
  let wd = textureSampleLevel(wide, samp, v.uv, 0.0);
  let hl = textureSampleLevel(halo, samp, v.uv, 0.0).x;

  let d = sp.x / C.d0;
  let ds = so.x / C.d0;
  let speed = so.y / max(so.x, 1e-4);
  let young = mix(so.z / max(so.x, 1e-4), wd.z / max(wd.x, 1e-4), 0.75);
  let body = mix(d, ds, 0.55);
  var cover = smoothstep(0.10, 0.36, body);
  // Lone drops stay visible as spray.
  let spray = clamp(d * 1.5, 0.0, 1.0) * (1.0 - cover);

  // Surface normal from the smoothed density.
  let o = texel * 3.0;
  let gx = textureSampleLevel(soft, samp, v.uv + vec2f(o.x, 0.0), 0.0).x - textureSampleLevel(soft, samp, v.uv - vec2f(o.x, 0.0), 0.0).x;
  let gy = textureSampleLevel(soft, samp, v.uv + vec2f(0.0, o.y), 0.0).x - textureSampleLevel(soft, samp, v.uv - vec2f(0.0, o.y), 0.0).x;
  let grad = vec2f(gx, gy) / C.d0;
  let normal = normalize(vec3f(-grad * 1.6, 0.55));
  let lightDir = normalize(vec3f(-0.45, -0.7, 0.55));
  let halfway = normalize(lightDir + vec3f(0.0, 0.0, 1.0));
  let spec = pow(max(dot(normal, halfway), 0.0), 48.0);

  // Backdrop, seen through the water with a little refraction.
  var col = backdrop(world + normal.xy * cover * 5.0);
  let shade = sdfAt(world - vec2f(2.5, 4.0));
  col *= 0.55 + 0.45 * smoothstep(-2.0, 7.0, shade);

  // Water.
  var water = mix(vec3f(0.008, 0.130, 0.320), vec3f(0.000, 0.335, 0.620), smoothstep(0.0, 0.75, young));
  water = mix(water, vec3f(0.050, 0.640, 0.830), smoothstep(0.16, 0.72, speed));
  let ripple = clamp(d - ds, -0.6, 0.6);
  water *= 0.93 + 0.35 * ripple;
  water += vec3f(0.02, 0.07, 0.09) * (noise(world * 0.11 + vec2f(C.time * 0.21, -C.time * 0.13)) - 0.5);
  let surface = smoothstep(0.08, 0.34, body) * (1.0 - smoothstep(0.42, 0.92, ds));
  let foam = clamp(smoothstep(0.42, 1.05, speed) * (1.0 - smoothstep(0.35, 1.05, ds)) + smoothstep(0.75, 1.3, speed) * 0.35, 0.0, 1.0);
  water += vec3f(0.14, 0.42, 0.55) * surface * 0.8;
  water = mix(water, vec3f(0.80, 0.93, 1.0), foam * 0.85);
  water += vec3f(0.75, 0.9, 1.0) * spec * 0.55 * smoothstep(0.02, 0.25, length(grad));
  col = mix(col, water, cover * 0.95);
  col += vec3f(0.55, 0.78, 0.95) * spray * 0.75;

  // The route the water has found.
  if (inside && C.glow > 0.001) {
    let f = fluxAt(world);
    let m = length(f) / C.vref;
    let on = smoothstep(0.06, 0.30, m) * (1.0 - smoothstep(C.basinY - 2.0, C.basinY + 6.0, world.y));
    // Ripples of light carried by the recorded flow (two phases cross-faded).
    let drift = f * min(1.0, C.vref * 0.5 / max(length(f), 1e-4)) * 0.35;
    let freq = 5.0 / C.pitch;
    let ph = fract(C.time / 0.35);
    let ph2 = fract(ph + 0.5);
    let n1 = noise((world - drift * ph) * freq);
    let n2 = noise((world - drift * ph2) * freq + 19.7);
    let pulse = smoothstep(0.42, 0.85, mix(n2, n1, 1.0 - abs(2.0 * ph - 1.0)));
    let gold = vec3f(1.0, 0.62, 0.12);
    // Keep the water's own texture visible under the light.
    let lum = dot(col, vec3f(0.3, 0.55, 0.15));
    let lit = gold * (0.36 + 0.75 * lum + 0.55 * pulse);
    col = mix(col, lit, on * C.glow * (0.66 + 0.2 * pulse) * max(cover, 0.35));
    col += gold * hl * C.glow * 0.2;
  }

  // Walls.
  let aa = 0.75 / C.zoom;
  let wall = 1.0 - smoothstep(-aa, aa, s);
  if (wall > 0.0) {
    let inMaze = world.x > C.origin.x - 6.0 && world.x < C.origin.x + C.mazeSize.x + 6.0 && world.y > C.origin.y - 6.0 && world.y < C.origin.y + C.mazeSize.y + 6.0;
    let n = vec2f(sdfAt(world + vec2f(1.0, 0.0)) - sdfAt(world - vec2f(1.0, 0.0)), sdfAt(world + vec2f(0.0, 1.0)) - sdfAt(world - vec2f(0.0, 1.0)));
    let nl = n / max(length(n), 1e-4);
    let edge = 1.0 - smoothstep(0.0, 3.2, -s);
    var stone = vec3f(0.150, 0.166, 0.205);
    if (!inMaze || s < -7.0) {
      let brick = vec2f(world.x / 46.0 + 0.5 * floor(world.y / 22.0), world.y / 22.0);
      let bf = abs(fract(brick) - 0.5);
      let mortar = smoothstep(0.44, 0.5, max(bf.x * 1.04 - 0.02, bf.y));
      stone = vec3f(0.066, 0.074, 0.096) * (0.8 + 0.35 * hash2(floor(brick))) * (1.0 - 0.35 * mortar);
      if (s > -5.0) { stone = vec3f(0.150, 0.166, 0.205); }
    }
    stone *= 0.88 + 0.24 * noise(world * 0.8) * noise(world * 0.23 + 9.0) * 2.0;
    let lit = dot(nl, normalize(vec2f(-0.5, -0.85)));
    stone += vec3f(0.20, 0.23, 0.29) * edge * max(lit, 0.0);
    stone *= 1.0 - 0.45 * edge * max(-lit, 0.0);
    stone += vec3f(0.05, 0.06, 0.09) * edge;
    // Light from nearby water and from the found route spills onto the stone.
    stone += vec3f(0.00, 0.20, 0.36) * min(wd.x / C.d0, 1.0) * (0.35 + 0.65 * edge);
    stone += vec3f(0.55, 0.33, 0.05) * hl * C.glow * (0.25 + 0.75 * edge);
    col = mix(col, stone, wall);
  }

  // Pointer ring.
  if (C.pointerR > 0.0) {
    let r = abs(length(world - C.pointer) - C.pointerR) * C.zoom;
    col += vec3f(0.5, 0.8, 1.0) * (1.0 - smoothstep(0.5, 2.0, r)) * 0.6;
  }

  // Grade.
  let q = v.uv - 0.5;
  col *= 1.0 - 0.34 * dot(q, q) * 1.6;
  col = col * (1.0 + col * 0.18) / (1.0 + col * 0.14);
  col += (hash2(px + C.time) - 0.5) / 255.0;
  return vec4f(col * C.fade, 1.0);
}
`;
