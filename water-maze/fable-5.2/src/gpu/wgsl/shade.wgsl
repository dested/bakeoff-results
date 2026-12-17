// The picture: a slab of ceramic with the maze carved into it, behind glass, half full of water.
// Each pixel marches a short ray from the glass to the back plate through the carved relief and the water sheet.
@group(0) @binding(0) var<uniform> V : View;
@group(0) @binding(1) var samp : sampler;
@group(0) @binding(2) var wallT : texture_2d<f32>;
@group(0) @binding(3) var waterT : texture_2d<f32>;
@group(0) @binding(4) var softT : texture_2d<f32>;
struct VO { @builtin(position) pos : vec4f };
@vertex fn vs(@builtin(vertex_index) i : u32) -> VO { var o : VO; o.pos = vec4f(vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2.0 - 1.0, 0.0, 1.0); return o; }

fn h21(p : vec2f) -> f32 { var q = fract(vec3f(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
fn noise(p : vec2f) -> f32 { let i = floor(p); let f = fract(p); let u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2f(1.0, 0.0)), u.x), mix(h21(i + vec2f(0.0, 1.0)), h21(i + 1.0), u.x), u.y); }
fn fbm(p : vec2f) -> f32 { return noise(p) * 0.5 + noise(p * 2.13 + 7.1) * 0.27 + noise(p * 4.31 + 3.7) * 0.15 + noise(p * 8.7) * 0.08; }

fn wall(p : vec2f) -> vec4f { return textureSampleLevel(wallT, samp, p / V.res, 0.0); }
// normalised water field: 1 = full, corrected for the part of the kernel that lies inside a wall
fn water(p : vec2f) -> vec4f { return textureSampleLevel(waterT, samp, p / V.res, 0.0); }
fn soft(p : vec2f) -> vec4f { return textureSampleLevel(softT, samp, p / V.res, 0.0); }
fn body(p : vec2f) -> f32 { let o = max(wall(p).z, 0.25); return (water(p).x * 0.55 + soft(p).x * 0.45) / o; }

// ink 0..1 -> what a full depth of that water lets through
fn ramp(t : f32) -> vec3f {
  let a = vec3f(0.018, 0.085, 0.40); let b = vec3f(0.012, 0.24, 0.66); let c = vec3f(0.02, 0.44, 0.64); let d = vec3f(0.10, 0.62, 0.56);
  let x = clamp(t, 0.0, 1.0) * 3.0;
  return mix(mix(mix(a, b, smoothstep(0.0, 1.0, x)), c, smoothstep(1.0, 2.0, x)), d, smoothstep(2.0, 3.0, x));
}
fn dye(t : f32) -> vec3f {
  let x = clamp(t, 0.0, 1.0) * 2.0;
  return mix(mix(vec3f(0.40, 0.018, 0.235), vec3f(0.80, 0.050, 0.190), smoothstep(0.0, 1.0, x)), vec3f(0.97, 0.235, 0.125), smoothstep(1.0, 2.0, x));
}
fn ceramic(p : vec2f) -> vec3f {
  let q = (p - V.org) / V.pitch;
  let cloud = fbm(q * 0.9 + 3.0);
  var c = mix(vec3f(0.80, 0.765, 0.705), vec3f(0.90, 0.872, 0.822), cloud);
  let s = noise(p * 0.55 + 11.0) * noise(p * 0.21 + 5.0);
  c *= 1.0 - 0.30 * smoothstep(0.60, 0.74, s);                      // iron speckle
  c *= 0.985 + 0.03 * h21(floor(p));
  return c;
}
fn plate(p : vec2f) -> vec3f {
  let q = (p - V.org) / V.pitch;
  var c = mix(vec3f(0.515, 0.505, 0.485), vec3f(0.60, 0.585, 0.56), fbm(q * 1.7 + 40.0));
  let g = abs(fract(q * 4.0 + 0.5) - 0.5) / 4.0 * V.pitch;          // engraved ruling, shows the refraction
  let l = 1.0 - smoothstep(0.35, 1.1, min(g.x, g.y));
  return c * (1.0 - 0.12 * l);
}

@fragment fn fs(@builtin(position) fc : vec4f) -> @location(0) vec4f {
  if (V.samples < 2.0) { return vec4f(shade(fc.xy), 1.0); }
  // rotated grid; weighted so that a single glint does not eat the edge it sits on
  let o = array<vec2f, 4>(vec2f(0.125, 0.375), vec2f(0.375, -0.125), vec2f(-0.125, -0.375), vec2f(-0.375, 0.125));
  var s = vec4f(0.0);
  for (var i = 0; i < 4; i++) { let c = shade(fc.xy + o[i]); s += vec4f(c, 1.0) / (1.0 + max(c.r, max(c.g, c.b))); }
  return vec4f(s.rgb / s.w, 1.0);
}

fn shade(p : vec2f) -> vec3f {
  let k = (p - V.eye) / V.dist * V.depth;      // sideways drift of the ray over the full depth
  let L = V.light; let lxy = L.xy / L.z * V.depth;   // sideways drift of a light ray over the full depth
  let w0 = wall(p);
  let jit = fract(52.9829189 * fract(dot(p, vec2f(0.06711056, 0.00583715))));

  const N = 18.0;
  var hitT = 1.0; var side = false;
  var tau = vec3f(0.0); var milk = 0.0; var foamA = 0.0; var first = 2.0; var dyed = 0.0; var amt = 0.0;
  var prev = 0.0;
  if (w0.x > 0.985) { hitT = 0.0; }
  else {
    for (var i = 0.0; i < N; i += 1.0) {
      let t = (i + 0.5 + (jit - 0.5) * 0.9) / N;
      let q = p + k * t;
      let w = wall(q);
      if (w.x > 1.0 - t) {                         // refine the hit between the last two samples
        var a = prev; var b = t;
        for (var r = 0; r < 4; r++) { let m = (a + b) * 0.5; if (wall(p + k * m).x > 1.0 - m) { b = m; } else { a = m; } }
        hitT = b; side = true; break;
      }
      prev = t;
      let f = water(q); let o = max(w.z, 0.3);
      let s = soft(q).x;
      let b = (f.x * 0.55 + s * 0.45) / o;
      let full = smoothstep(0.34, 0.60, b);
      let mist = (1.0 - full) * min(f.x / o, 1.0);
      let dens = full * (0.80 + 0.20 * min(b, 1.6)) + mist * 0.55;
      if (dens > 0.02) {
        let inv = 1.0 / max(f.x, 1e-3);
        let h = clamp(f.w * inv, 0.0, 1.0);
        let col = mix(ramp(f.y * inv), dye(f.y * inv), smoothstep(0.04, 0.75, h));
        tau += -log(col) * dens / N;
        dyed += h * dens / N; amt += dens / N;
        let fo = clamp(f.z * inv, 0.0, 1.0);
        foamA += (smoothstep(0.22, 0.95, fo) * 1.5 * full + mist * (0.22 + 1.5 * fo)) / N;
        if (full > 0.5 && first > 1.0) { first = t; }
      }
    }
  }

  // ---- what the ray ends on
  let q = p + k * hitT;
  let e = 1.25;
  let gw = vec2f(wall(q + vec2f(e, 0.0)).x - wall(q - vec2f(e, 0.0)).x, wall(q + vec2f(0.0, e)).x - wall(q - vec2f(0.0, e)).x);
  var n = vec3f(0.0, 0.0, 1.0); var alb : vec3f; var occ = 1.0;
  // refraction: the water surface behind the glass is never quite flat
  let gs = vec2f(soft(q + vec2f(3.0, 0.0)).x - soft(q - vec2f(3.0, 0.0)).x, soft(q + vec2f(0.0, 3.0)).x - soft(q - vec2f(0.0, 3.0)).x);
  let wet = smoothstep(0.05, 0.6, amt);
  let bend = gs * 26.0 * wet;
  if (side) {
    if (hitT < 0.03) { n = normalize(vec3f(-gw * 0.6, 1.0)); } else { n = normalize(vec3f(-gw * 4.0 - k * 0.001, 0.25)); }
    alb = ceramic(q) * 0.97;
  } else if (hitT == 0.0) {
    let b = smoothstep(0.0, 1.0, w0.x);
    n = normalize(vec3f(-gw * 1.4, 1.0)); alb = ceramic(p);
  } else { alb = plate(q + bend); }

  // ---- light: one soft lamp top left, occluded by the relief it is marching through, plus sky
  // The relief is extruded, so a light ray can be traced in plan through the distance field; the closest pass gives
  // the penumbra.
  var sh = 1.0;
  if (hitT > 0.0) {
    let reach = length(lxy) * hitT; let dir = lxy / length(lxy);
    var s = select(1.2, 2.5, side);
    for (var i = 0; i < 14; i++) {
      if (s >= reach) { break; }
      let d = wall(q + dir * s).y;
      sh = min(sh, 0.5 + 0.5 * d / (0.9 + 0.085 * s));
      if (sh <= 0.0) { sh = 0.0; break; }
      s += clamp(d * 0.9, 1.0, 9.0);
    }
    sh = sh * sh * (3.0 - 2.0 * sh);
  }
  let aoD = wall(q).y;
  if (!side && hitT > 0.0) { occ = mix(0.48, 1.0, smoothstep(-1.0, V.pitch * 0.30, aoD)); }
  if (side) { occ = mix(1.0, 0.55, hitT); }
  let nl = max(dot(n, L), 0.0);
  var light = vec3f(1.0, 0.955, 0.88) * 2.05 * nl * sh + vec3f(0.50, 0.58, 0.70) * 0.62 * occ * (0.65 + 0.35 * n.z);

  // ---- caustics on whatever is under water
  if (wet > 0.0 && hitT > 0.0) {
    let sc = 5.0;
    let lap = soft(q + vec2f(sc, 0.0)).x + soft(q - vec2f(sc, 0.0)).x + soft(q + vec2f(0.0, sc)).x + soft(q - vec2f(0.0, sc)).x - 4.0 * soft(q).x;
    light *= 1.0 + wet * clamp(-lap * 2.2, -0.35, 1.6) * (0.25 + 0.75 * sh);
  }
  var col = alb * light * 0.72;
  if (hitT == 0.0) {
    // glaze: a broad soft highlight rolling over the slab
    let d = (p - V.res * vec2f(0.26, 0.12)) / V.res.y;
    col += vec3f(1.0, 0.97, 0.92) * 0.10 * exp(-dot(d, d) * 2.4);
    let rim = dot(normalize(vec3f(-gw * 3.0, 1.0)).xy, L.xy);
    col += vec3f(0.35) * clamp(rim, -0.35, 1.0) * step(0.001, dot(gw, gw));
  }

  // ---- the water in front of it
  let trans = exp(-tau * 1.55);
  let deep = exp(-tau * 0.75);
  col = col * trans;
  // light scattered back by the body of the water itself keeps deep water luminous
  let lit = 0.55 + 0.45 * sh;
  col += (1.0 - exp(-amt * 2.2)) * pow(deep, vec3f(1.0)) * vec3f(0.115, 0.17, 0.215) * 1.25 * lit;
  col += vec3f(0.30, 0.020, 0.045) * smoothstep(0.05, 0.8, dyed) * 0.55;

  // ---- the surface: where the ray enters through a free surface it sees sky or lamp, not glass
  let fo = 1.0 - exp(-foamA * 2.1);
  col = mix(col, vec3f(0.93, 0.97, 1.0) * (0.62 + 0.55 * lit), fo);
  if (hitT > 0.0) {
    let g = vec2f(body(p + vec2f(1.5, 0.0)) - body(p - vec2f(1.5, 0.0)), body(p + vec2f(0.0, 1.5)) - body(p - vec2f(0.0, 1.5)));
    let b0 = body(p); let gl = length(g);
    let nearWall = smoothstep(1.0, 5.0, w0.y);
    let edge = smoothstep(0.08, 0.34, gl) * smoothstep(0.24, 0.46, b0) * (1.0 - smoothstep(0.52, 0.86, b0)) * nearWall;
    let up = clamp(dot(-g / max(gl, 1e-3), normalize(L.xy)), -1.0, 1.0);
    col *= 1.0 - edge * 0.35 * (1.0 - smoothstep(-0.2, 0.5, up));
    col += edge * vec3f(1.35, 1.5, 1.6) * (0.05 + 0.80 * smoothstep(0.0, 0.95, up));
    if (first < 1.5 && first > 0.06) {            // seen through the open side of the sheet
      let gq = p + k * first;
      let g2 = vec2f(body(gq + vec2f(2.0, 0.0)) - body(gq - vec2f(2.0, 0.0)), body(gq + vec2f(0.0, 2.0)) - body(gq - vec2f(0.0, 2.0)));
      let l2 = length(g2);
      let nn = -g2 / max(l2, 1e-3);
      col += smoothstep(0.1, 0.5, l2) * (0.10 + 0.55 * pow(max(dot(nn, normalize(L.xy)), 0.0), 3.0)) * vec3f(0.75, 0.9, 1.0) * nearWall;
    }
  }
  if (V.hover.w > 0.0) {
    let u = (p - V.org) / V.pitch - V.hover.xy;
    let c = select(vec2f(0.5, 1.0), vec2f(1.0, 0.5), V.hover.z < 0.5);
    let d = abs(u - c) - select(vec2f(0.46, 0.06), vec2f(0.06, 0.46), V.hover.z < 0.5);
    let m = length(max(d, vec2f(0.0))) * V.pitch;
    col = mix(col, vec3f(0.012, 0.11, 0.62), (1.0 - smoothstep(0.0, 1.5, m)) * 0.85);
    col = mix(col, vec3f(0.05, 0.25, 0.85), exp(-m * 0.14) * 0.28);
  }
  return max(col, vec3f(0.0)) * V.exposure;
}
