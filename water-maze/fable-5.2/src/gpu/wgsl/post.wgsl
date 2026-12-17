@group(0) @binding(0) var samp : sampler;
@group(0) @binding(1) var src : texture_2d<f32>;
@group(0) @binding(2) var bloomT : texture_2d<f32>;
@group(0) @binding(3) var<uniform> V : View;
struct VO { @builtin(position) pos : vec4f, @location(0) uv : vec2f };
@vertex fn vs(@builtin(vertex_index) i : u32) -> VO { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); var o : VO; o.pos = vec4f(q * 2.0 - 1.0, 0.0, 1.0); o.uv = vec2f(q.x, 1.0 - q.y); return o; }
fn s4(uv : vec2f, o : f32) -> vec3f {
  let t = o / vec2f(textureDimensions(src));
  return (textureSampleLevel(src, samp, uv + t * vec2f(1.0, 1.0), 0.0).rgb + textureSampleLevel(src, samp, uv + t * vec2f(-1.0, 1.0), 0.0).rgb
        + textureSampleLevel(src, samp, uv + t * vec2f(1.0, -1.0), 0.0).rgb + textureSampleLevel(src, samp, uv - t, 0.0).rgb) * 0.25;
}
@fragment fn bright(v : VO) -> @location(0) vec4f { let c = s4(v.uv, 1.0); let l = max(c.r, max(c.g, c.b)); return vec4f(c * smoothstep(0.95, 2.2, l), 1.0); }
@fragment fn down(v : VO) -> @location(0) vec4f { return vec4f(s4(v.uv, 1.0), 1.0); }
@fragment fn up(v : VO) -> @location(0) vec4f { return vec4f(s4(v.uv, 1.0) * 0.8, 1.0); }
fn tone(c : vec3f) -> vec3f {            // AgX-like shoulder without the desaturation getting in the way of the blues
  let x = max(c, vec3f(0.0)); return (x * (2.35 * x + 0.06)) / (x * (2.25 * x + 0.56) + 0.14);
}
fn h(p : vec2f) -> f32 { var q = fract(vec3f(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
@fragment fn final_(v : VO) -> @location(0) vec4f {
  var c = textureSampleLevel(src, samp, v.uv, 0.0).rgb + textureSampleLevel(bloomT, samp, v.uv, 0.0).rgb * 0.22;
  let d = (v.uv - vec2f(0.42, 0.40)) * vec2f(1.0, 0.9);
  c *= 1.0 - 0.42 * smoothstep(0.1, 1.0, dot(d, d) * 2.2);
  c = pow(tone(c), vec3f(1.0 / 2.2));
  c += (h(v.pos.xy + V.seed) - 0.5) / 160.0;
  return vec4f(c, 1.0);
}
