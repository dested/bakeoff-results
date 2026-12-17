// GLSL for the floor and walls, the load, the ants and the overlay marks.

const COMMON = `#version 300 es
precision highp float;
uniform vec2 uView;     // canvas size, device pixels
uniform vec3 uCam;      // world x, world y at the centre, pixels per world unit
vec4 toClip(vec2 w) {
  vec2 px = (w - uCam.xy) * uCam.z;
  return vec4(px.x / uView.x * 2.0, -px.y / uView.y * 2.0, 0.0, 1.0);
}
`;

const NOISE = `
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  return noise(p) * 0.55 + noise(p * 2.13 + 7.1) * 0.3 + noise(p * 4.7 + 3.3) * 0.15;
}
`;

export const FLOOR_VS = COMMON + `
out vec2 vWorld;
void main() {
  vec2 q = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)) * 2.0 - 1.0;
  gl_Position = vec4(q, 0.0, 1.0);
  vWorld = uCam.xy + vec2(q.x, -q.y) * uView * 0.5 / uCam.z;
}`;

export const FLOOR_FS = `#version 300 es
precision highp float;
in vec2 vWorld;
out vec4 frag;
uniform vec3 uCam;
uniform vec4 uRects[12];
uniform int uRectCount;
uniform vec2 uArena;
uniform vec2 uNest;
uniform float uTime;
uniform float uScent;
uniform sampler2D uTrail;
` + NOISE + `
float boxSdf(vec2 p, vec4 r) {
  vec2 c = (r.xy + r.zw) * 0.5, h = (r.zw - r.xy) * 0.5;
  vec2 d = abs(p - c) - h;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
// the walls are whatever is not floor: positive out on the floor, negative inside a wall
float walls(vec2 p) {
  float d = 1e5;
  for (int i = 0; i < uRectCount; i++) d = min(d, boxSdf(p, uRects[i]));
  return -d;
}
void main() {
  vec2 p = vWorld;
  float px = 1.0 / uCam.z;

  // packed sand
  float big = fbm(p * 0.11);
  float mid = fbm(p * 0.9 + 11.0);
  vec3 col = mix(vec3(0.845, 0.775, 0.655), vec3(0.915, 0.858, 0.745), big);
  col *= 0.95 + 0.1 * mid;
  float grain = noise(p * 11.0);
  col += (grain - 0.5) * 0.085 * clamp(uCam.z / 26.0, 0.0, 1.0);
  // pebbles
  vec2 cell = floor(p * 1.1), f = fract(p * 1.1) - 0.5;
  float r = hash(cell);
  if (r > 0.86) {
    vec2 o = (vec2(hash(cell + 3.1), hash(cell + 7.7)) - 0.5) * 0.6;
    float rad = 0.05 + 0.11 * hash(cell + 1.3);
    float d = length(f - o) - rad;
    float dsh = length(f - o - vec2(0.05, 0.06)) - rad;
    col = mix(col, col * 0.78, smoothstep(0.04, -0.03, dsh) * 0.7);
    col = mix(col, mix(vec3(0.62, 0.54, 0.44), vec3(0.93, 0.89, 0.80), hash(cell + 9.0)),
              smoothstep(px, -px, d) * 0.75);
  }

  // where the load has dragged
  vec2 uv = p / uArena;
  if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) {
    float t = texture(uTrail, vec2(uv.x, uv.y)).a;
    col = mix(col, col * vec3(0.80, 0.74, 0.68), min(t, 0.75));
  }

  // nest: a ring of carried-out crumbs round a dark hole
  vec2 n = p - uNest;
  float nd = length(n);
  if (nd < 6.5) {
    float ang = atan(n.y, n.x);
    float ragged = nd + (noise(vec2(ang * 5.0, nd * 2.0)) - 0.5) * 0.7;
    float mound = smoothstep(4.8, 2.6, ragged) * smoothstep(1.0, 1.8, ragged);
    vec2 wp = p * 3.6 + (vec2(noise(p * 2.3), noise(p * 2.3 + 9.0)) - 0.5) * 2.6;
    vec2 gc = floor(wp), gf = fract(wp) - 0.5;
    vec2 go = (vec2(hash(gc + 2.0), hash(gc + 5.0)) - 0.5) * 0.45;
    float grainBall = smoothstep(0.46, 0.30, length(gf - go));
    float shade = 0.8 + 0.5 * hash(gc) + 0.35 * clamp(dot(go - gf, vec2(0.6, 0.8)), -0.5, 0.5);
    col = mix(col, vec3(0.66, 0.53, 0.38), mound * 0.55);
    col = mix(col, vec3(0.67, 0.52, 0.36) * shade, mound * grainBall);
    col *= 1.0 - 0.12 * mound * clamp(dot(normalize(n + 1e-4), vec2(0.6, 0.8)), 0.0, 1.0);
    col = mix(col, vec3(0.13, 0.085, 0.06), smoothstep(1.7, 1.0, ragged));
  }

  // scent of the nest (only drawn when looking inside; it ignores the walls)
  if (uScent > 0.0) {
    float s = exp(-nd / 45.0);
    float ring = abs(fract(s * 22.0 - uTime * 0.25) - 0.5) * 2.0;
    col = mix(col, vec3(0.30, 0.62, 0.45), uScent * (0.10 * s + 0.10 * smoothstep(0.8, 1.0, ring) * s));
  }

  float d = walls(p);
  // soft shadow cast down and to the right
  float ds = walls(p - vec2(0.55, 0.75));
  col *= 1.0 - 0.34 * smoothstep(0.9, -0.3, ds) * step(0.0, d);
  col *= 1.0 - 0.18 * exp(-max(d, 0.0) * 2.5) * step(0.0, d);

  if (d < px) {
    float e = 0.04;
    vec2 g = vec2(walls(p + vec2(e, 0)) - walls(p - vec2(e, 0)), walls(p + vec2(0, e)) - walls(p - vec2(0, e)));
    g = normalize(g + 1e-5);
    float inner = -d;
    vec3 top = vec3(0.245, 0.270, 0.315) * (0.92 + 0.16 * fbm(p * 1.7));
    float bevel = smoothstep(0.34, 0.0, inner);
    float lit = dot(g, normalize(vec2(-0.6, -0.8)));
    top += bevel * lit * 0.22;
    top += smoothstep(0.08, 0.0, inner) * 0.08;
    bool outside = p.x < 0.0 || p.y < 0.0 || p.x > uArena.x || p.y > uArena.y;
    if (outside) top = mix(top, vec3(0.085, 0.092, 0.11), smoothstep(0.35, 1.6, inner));
    col = mix(col, top, smoothstep(px, -px, d));
  }

  // gentle vignette over the room
  vec2 v = (p / uArena - 0.5) * vec2(1.0, 0.9);
  col *= 1.0 - 0.16 * smoothstep(0.35, 0.8, length(v));
  frag = vec4(col, 1.0);
}`;

export const LOAD_VS = COMMON + `
uniform vec3 uPose;   // x, y, angle
uniform float uReach;
uniform vec2 uShift;  // shadow offset in world units
out vec2 vLocal;
void main() {
  vec2 q = (vec2(float(gl_VertexID & 1), float((gl_VertexID >> 1) & 1)) * 2.0 - 1.0) * (uReach + 2.0);
  vec2 w = uPose.xy + q + uShift;
  gl_Position = toClip(w);
  float c = cos(uPose.z), s = sin(uPose.z);
  vec2 r = w - uShift - uPose.xy;
  vLocal = vec2(c * r.x + s * r.y, -s * r.x + c * r.y);
}`;

export const LOAD_FS = `#version 300 es
precision highp float;
in vec2 vLocal;
out vec4 frag;
uniform vec3 uCam;
uniform vec3 uPose;
uniform vec4 uPartA;
uniform vec4 uPartB;
uniform int uMode;      // 0 body, 1 shadow, 2 flat stamp for the drag trail
uniform float uSoft;
uniform float uFlash;
` + NOISE + `
float boxSdf(vec2 p, vec4 r, float rad) {
  vec2 c = (r.xy + r.zw) * 0.5, h = (r.zw - r.xy) * 0.5;
  vec2 d = abs(p - c) - h + rad;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - rad;
}
float shape(vec2 p) {
  return min(boxSdf(p, uPartA, 0.22), boxSdf(p, uPartB, 0.22));
}
void main() {
  float d = shape(vLocal);
  float px = 1.0 / uCam.z;
  if (uMode == 1) {
    float a = 0.34 * smoothstep(uSoft, -uSoft * 0.6, d);
    frag = vec4(0.12, 0.07, 0.03, 1.0) * a;
    return;
  }
  if (uMode == 2) {
    float a = 0.045 * smoothstep(0.2, -0.9, d);
    frag = vec4(a);
    return;
  }
  float a = smoothstep(px, -px, d);
  if (a <= 0.0) discard;
  float e = 0.05;
  vec2 g = vec2(shape(vLocal + vec2(e, 0)) - shape(vLocal - vec2(e, 0)),
                shape(vLocal + vec2(0, e)) - shape(vLocal - vec2(0, e)));
  g = normalize(g + 1e-5);
  float c = cos(uPose.z), s = sin(uPose.z);
  vec2 gw = vec2(c * g.x - s * g.y, s * g.x + c * g.y);
  float bevel = smoothstep(0.62, 0.0, -d);
  float lit = dot(gw, normalize(vec2(-0.6, -0.8)));

  // a baked wafer biscuit
  vec3 col = vec3(0.93, 0.66, 0.27);
  col *= 0.9 + 0.2 * fbm(vLocal * 1.3 + 4.0);
  col = mix(col, vec3(0.74, 0.43, 0.15), smoothstep(0.55, 0.95, fbm(vLocal * 0.55 + 20.0)) * 0.55);
  vec2 lat = abs(fract(vec2(vLocal.x + vLocal.y, vLocal.x - vLocal.y) * 0.78) - 0.5);
  float groove = smoothstep(0.09, 0.02, min(lat.x, lat.y)) * smoothstep(0.35, 0.7, -d);
  col *= 1.0 - 0.14 * groove;
  float speck = noise(vLocal * 7.0);
  col = mix(col, vec3(0.45, 0.24, 0.09), smoothstep(0.78, 0.9, speck) * 0.5);
  col += bevel * bevel * lit * vec3(0.30, 0.26, 0.18);
  col *= 1.0 - 0.22 * smoothstep(0.14, 0.0, -d) * (0.6 - 0.4 * lit);
  col += uFlash * vec3(0.25, 0.22, 0.12);
  frag = vec4(col * a, a);
}`;

export const ANT_VS = COMMON + `
layout(location = 0) in vec4 aPose;  // x, y, cos, sin
layout(location = 1) in vec4 aAnim;  // gait phase, moving, tint amount, size
layout(location = 2) in vec3 aTint;
out vec2 vLocal;
out vec4 vAnim;
out vec3 vTint;
out vec2 vSun;
void main() {
  vec2 q = vec2(float(gl_VertexID & 1), float((gl_VertexID >> 1) & 1)) * 2.0 - 1.0;
  vec2 l = q * vec2(0.98, 0.78);
  vec2 w = aPose.xy + aAnim.w * vec2(l.x * aPose.z - l.y * aPose.w, l.x * aPose.w + l.y * aPose.z);
  gl_Position = toClip(w);
  vLocal = l;
  vAnim = aAnim;
  vTint = aTint;
  // the sun's direction in the ant's own frame, for highlights and its shadow
  vec2 sun = vec2(-0.6, -0.8);
  vSun = vec2(sun.x * aPose.z + sun.y * aPose.w, -sun.x * aPose.w + sun.y * aPose.z);
}`;

export const ANT_FS = `#version 300 es
precision highp float;
in vec2 vLocal;
in vec4 vAnim;
in vec3 vTint;
in vec2 vSun;
out vec4 frag;
uniform vec3 uCam;

float seg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
}
float ell(vec2 p, vec2 r) {
  float k0 = length(p / r);
  float k1 = length(p / (r * r));
  return k0 * (k0 - 1.0) / max(k1, 1e-5);
}
float bodySdf(vec2 p) {
  float d = ell(p - vec2(-0.34, 0.0), vec2(0.235, 0.165));
  d = min(d, ell(p - vec2(-0.10, 0.0), vec2(0.06, 0.045)));
  d = min(d, ell(p - vec2(0.06, 0.0), vec2(0.165, 0.082)));
  d = min(d, ell(p - vec2(0.31, 0.0), vec2(0.13, 0.122)));
  return d;
}
float limbSdf(vec2 p) {
  float ph = vAnim.x, mv = vAnim.y;
  float d = 1e5;
  for (int side = 0; side < 2; side++) {
    float s = side == 0 ? -1.0 : 1.0;
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float tri = ((i == 1) != (side == 1)) ? 3.14159 : 0.0;
      float swing = sin(ph + tri) * 0.12 * mv;
      float lift = max(0.0, cos(ph + tri)) * mv;
      vec2 hip = vec2(0.14 - 0.085 * fi, 0.045 * s);
      vec2 knee = vec2(hip.x + 0.19 - 0.20 * fi + swing * 0.45, s * (0.30 - 0.04 * lift));
      vec2 foot = vec2(hip.x + 0.36 - 0.42 * fi + swing, s * (0.50 - 0.09 * lift - 0.03 * abs(1.0 - fi)));
      d = min(d, seg(p, hip, knee) - 0.029);
      d = min(d, seg(p, knee, foot) - 0.019);
    }
    float wave = sin(ph * 0.7 + s * 1.7) * 0.05;
    vec2 base = vec2(0.40, 0.055 * s);
    vec2 elbow = vec2(0.62, s * (0.24 + wave));
    vec2 tip = vec2(0.86, s * (0.15 - wave));
    d = min(d, seg(p, base, elbow) - 0.019);
    d = min(d, seg(p, elbow, tip) - 0.015);
    d = min(d, seg(p, vec2(0.42, 0.06 * s), vec2(0.50, 0.018 * s)) - 0.022);
  }
  return d;
}
void main() {
  float px = 1.0 / (uCam.z * vAnim.w);
  vec2 p = vLocal;
  float body = bodySdf(p);
  float limbs = limbSdf(p);
  float d = min(body, limbs);

  // shadow
  vec2 q = p + vSun * 0.11;
  float sd = min(bodySdf(q), limbSdf(q) + 0.012);
  float sha = 0.30 * smoothstep(0.06, -0.03, sd);

  float a = smoothstep(px, -px, d);
  if (a <= 0.0 && sha <= 0.0) discard;

  vec3 col = vec3(0.155, 0.085, 0.055);
  if (body < 0.0) {
    // glossy shell: one highlight per segment
    vec2 lift = vSun * 0.05;
    float h = exp(-dot(p - vec2(-0.34, 0.0) - lift * 1.6, p - vec2(-0.34, 0.0) - lift * 1.6) * 150.0)
            + 0.8 * exp(-dot(p - vec2(0.31, 0.0) - lift, p - vec2(0.31, 0.0) - lift) * 330.0)
            + 0.5 * exp(-dot(p - vec2(0.07, 0.0) - lift * 0.6, p - vec2(0.07, 0.0) - lift * 0.6) * 500.0);
    col += h * vec3(0.55, 0.40, 0.30);
    col += smoothstep(-0.07, 0.0, body) * vec3(0.09, 0.045, 0.025);
    float band = smoothstep(0.012, 0.0, abs(p.x + 0.34 - p.y * p.y * 1.5)) + smoothstep(0.012, 0.0, abs(p.x + 0.43 - p.y * p.y * 1.5));
    col += band * 0.05;
  }
  float eye = min(length(p - vec2(0.33, 0.095)), length(p - vec2(0.33, -0.095))) - 0.032;
  col = mix(col, vec3(0.02), smoothstep(px, -px, eye));
  col = mix(col, vTint, vAnim.z * (body < 0.02 ? 0.92 : 0.55));

  float alpha = a + sha * (1.0 - a);
  frag = vec4(col * a, alpha);
}`;

// Overlay marks: 0 line, 1 arrow, 2 ring, 3 soft puff.
export const MARK_VS = COMMON + `
layout(location = 0) in vec4 aEnds;   // from xy, to xy
layout(location = 1) in vec2 aShape;  // half width, kind
layout(location = 2) in vec4 aColor;
out vec2 vP;
flat out float vLen;
flat out vec2 vShape;
out vec4 vColor;
void main() {
  vec2 q = vec2(float(gl_VertexID & 1), float((gl_VertexID >> 1) & 1));
  vec2 a = aEnds.xy, b = aEnds.zw;
  float w = aShape.x;
  int kind = int(aShape.y + 0.5);
  vec2 world;
  if (kind >= 2) {
    float r = length(b - a) + w * 2.0;
    vP = (q * 2.0 - 1.0) * r;
    world = a + vP;
    vLen = length(b - a);
  } else {
    vec2 d = b - a;
    float len = max(length(d), 1e-4);
    vec2 t = d / len, n = vec2(-t.y, t.x);
    float pad = w * 5.0;
    vP = vec2(mix(-pad, len + pad, q.x), mix(-pad, pad, q.y));
    world = a + t * vP.x + n * vP.y;
    vLen = len;
  }
  gl_Position = toClip(world);
  vShape = aShape;
  vColor = aColor;
}`;

export const MARK_FS = `#version 300 es
precision highp float;
in vec2 vP;
flat in float vLen;
flat in vec2 vShape;
in vec4 vColor;
out vec4 frag;
uniform vec3 uCam;
void main() {
  float px = 1.0 / uCam.z;
  float w = vShape.x;
  int kind = int(vShape.y + 0.5);
  float d;
  float fade = 1.0;
  if (kind == 0) {
    d = length(vP - vec2(clamp(vP.x, 0.0, vLen), 0.0)) - w;
  } else if (kind == 1) {
    float head = min(w * 6.0, vLen * 0.6);
    float shaft = length(vP - vec2(clamp(vP.x, 0.0, max(vLen - head * 0.7, 0.0)), 0.0)) - w;
    vec2 h = vec2(vLen - vP.x, abs(vP.y));
    float tri = max(dot(h, normalize(vec2(-0.55, 1.0))), h.x - head);
    d = min(shaft, tri);
  } else if (kind == 2) {
    d = abs(length(vP) - vLen) - w;
  } else {
    d = length(vP) - vLen;
    fade = smoothstep(0.0, -max(vLen, 0.001), d);
    float a3 = vColor.a * fade;
    frag = vec4(vColor.rgb * a3, a3);
    return;
  }
  float a = vColor.a * smoothstep(px, -px, d);
  if (a <= 0.0) discard;
  frag = vec4(vColor.rgb * a, a);
}`;
