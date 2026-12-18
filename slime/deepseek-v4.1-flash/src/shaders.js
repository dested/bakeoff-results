// GLSL ES 3.00 sources for LUMEN.
// Everything is computed from local agent rules on the GPU; nothing is pre-drawn.

export const FS_VERT = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const HASH_UTILS = `
uint hashu(uint x) {
  x ^= x >> 16;
  x *= 0x7feb352du;
  x ^= x >> 15;
  x *= 0x846ca68bu;
  x ^= x >> 16;
  return x;
}
float u2f(uint x) {
  return float(x & 0x00ffffffu) / 16777216.0;
}
float rnd(inout uint s) {
  s = hashu(s + 0x9e3779b9u);
  return u2f(s);
}
`;

export const INIT_FRAG = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uFieldRes;
uniform float uWarmSeed;
out vec4 o;
${HASH_UTILS}
void main() {
  uint pid = uint(gl_FragCoord.x) + uint(gl_FragCoord.y) * 1024u;
  uint s = hashu(pid * 747796405u + 2891336453u + uint(uWarmSeed) * 2654435761u);

  float r0 = rnd(s);
  float sp = r0 < 0.36 ? 0.0 : (r0 < 0.67 ? 1.0 : 2.0);
  float r1 = rnd(s);

  vec2 c;
  float sigma;
  float swirl;
  float spread;
  if (sp < 0.5) {
    // Cyan weavers: broad, patient, sweeping arcs.
    if (r1 < 0.52) { c = vec2(0.275, 0.63); sigma = 0.070; swirl = 1.0; spread = 1.25; }
    else if (r1 < 0.76) { c = vec2(0.56, 0.29); sigma = 0.047; swirl = -1.0; spread = 1.55; }
    else { c = vec2(0.80, 0.75); sigma = 0.045; swirl = 1.0; spread = 1.55; }
  } else if (sp < 1.5) {
    // Rose hunters: fast, twitchy, chase cyan trails.
    if (r1 < 0.52) { c = vec2(0.67, 0.56); sigma = 0.066; swirl = -1.0; spread = 2.0; }
    else if (r1 < 0.76) { c = vec2(0.40, 0.80); sigma = 0.046; swirl = 1.0; spread = 2.2; }
    else { c = vec2(0.20, 0.24); sigma = 0.047; swirl = -1.0; spread = 2.2; }
  } else {
    // Amber builders: slow, wide sensing, fan out from their own trails.
    if (r1 < 0.52) { c = vec2(0.46, 0.26); sigma = 0.070; swirl = 1.0; spread = 1.85; }
    else if (r1 < 0.76) { c = vec2(0.84, 0.27); sigma = 0.047; swirl = -1.0; spread = 1.85; }
    else { c = vec2(0.13, 0.47); sigma = 0.049; swirl = 1.0; spread = 1.85; }
  }

  float r2 = rnd(s);
  float r3 = rnd(s);
  float r4 = rnd(s);
  float r5 = rnd(s);
  float r6 = rnd(s);
  float r7 = rnd(s);
  float r8 = rnd(s);
  float r9 = rnd(s);

  vec2 pos;
  float ang;
  if (r2 < 0.085) {
    pos = vec2(r3, r4) * uFieldRes;
    ang = r5 * 6.2831853;
  } else {
    vec2 fc = c * uFieldRes;
    float rad = sigma * uFieldRes.y * sqrt(-2.0 * log(max(r5, 0.00001)));
    float th = 6.2831853 * r6;
    vec2 off = rad * vec2(cos(th), sin(th));
    pos = fc + off;
    ang = atan(off.y, off.x) + 1.5707963 * swirl + (r7 - 0.5) * spread;
  }

  pos = mod(pos, uFieldRes);
  float energy = 0.58 + 0.22 * r9;
  o = vec4(pos, ang, sp + clamp(energy, 0.02, 0.985));
}`;

export const AGENT_FRAG = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D uAgents;
uniform sampler2D uChem;
uniform vec2 uFieldRes;
uniform float uScale;
uniform float uFrame;
uniform vec2 uBrushA;
uniform vec2 uBrushB;
uniform float uBrushR;
uniform float uBrushStrength;
uniform float uBrushSpecies;
uniform int uBrushMode;
out vec4 o;
${HASH_UTILS}
void main() {
  ivec2 id = ivec2(gl_FragCoord.xy);
  vec4 st = texelFetch(uAgents, id, 0);
  vec2 pos = st.xy;
  float ang = st.z;
  float packed = st.w;
  float sp = floor(packed + 0.001);
  float energy = clamp(fract(packed), 0.02, 0.985);

  // Each species is a different little animal.
  float speed;
  float sa;
  float sd;
  float turnAmt;
  float wiggle;
  float foodW;
  vec3 W;
  if (sp < 0.5) {
    // CYAN WEAVERS: steady, medium reach, drawn to their own kind, shy of amber.
    speed = 1.12; sa = 0.56; sd = 17.0; turnAmt = 0.48; wiggle = 0.16;
    W = vec3(1.00, 0.22, -0.42); foodW = 1.15;
  } else if (sp < 1.5) {
    // ROSE HUNTERS: quick, narrow angle, chase cyan trails, recoil from amber.
    speed = 1.72; sa = 0.96; sd = 10.5; turnAmt = 0.94; wiggle = 0.36;
    W = vec3(0.85, 0.38, -0.55); foodW = 1.65;
  } else {
    // AMBER BUILDERS: slow, far-sighted, weave their own fan, repelled by rose.
    speed = 0.70; sa = 0.44; sd = 25.0; turnAmt = 1.02; wiggle = 0.52;
    W = vec3(0.25, -0.62, 0.92); foodW = 0.95;
  }

  vec2 invRes = 1.0 / uFieldRes;
  float sdPx = sd * uScale;
  float aL = ang + sa;
  float aR = ang - sa;
  vec4 cf = texture(uChem, (pos + vec2(cos(ang), sin(ang)) * sdPx) * invRes);
  vec4 cl = texture(uChem, (pos + vec2(cos(aL), sin(aL)) * sdPx) * invRes);
  vec4 cr = texture(uChem, (pos + vec2(cos(aR), sin(aR)) * sdPx) * invRes);
  float F = dot(cf.rgb, W) + cf.a * foodW;
  float L = dot(cl.rgb, W) + cl.a * foodW;
  float R = dot(cr.rgb, W) + cr.a * foodW;

  uint pid = uint(id.x) + uint(id.y) * 1024u;
  uint hs = hashu(pid * 1664525u + uint(uFrame) * 1013904223u + 0x9e3779b9u);
  float rnd1 = u2f(hs);
  float rnd2 = u2f(hashu(hs + 0x85ebca6bu));

  if (F >= L && F >= R) {
    // straight on
  } else if (L > R) {
    ang += turnAmt;
  } else if (R > L) {
    ang -= turnAmt;
  } else {
    ang += (rnd1 - 0.5) * turnAmt * 2.0;
  }
  ang += (rnd1 - 0.5) * wiggle;

  // Energy relaxes back to a resting hum unless the world intervenes.
  energy += (0.62 - energy) * 0.004;

  // Player brush, applied along the segment the pointer just travelled.
  if (uBrushStrength > 0.001 && uBrushMode > 0) {
    vec2 ba = uBrushB - uBrushA;
    vec2 pa = pos - uBrushA;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
    vec2 dv = pa - ba * h;
    float dl = length(dv);
    float R = uBrushR;

    if (uBrushMode == 1) {
      // FEED: nearby agents charge up and glow, food scent does the steering.
      float w = smoothstep(R * 1.35, 0.0, dl) * uBrushStrength;
      energy = min(0.985, energy + w * 0.085);
    } else if (uBrushMode == 2) {
      // CUT: agents are flung out of the wound with startled headings.
      float w = smoothstep(R * 1.12, R * 0.25, dl) * uBrushStrength;
      if (w > 0.001) {
        vec2 outv = dl > 0.001 ? dv / dl : vec2(cos(rnd2 * 6.2831853), sin(rnd2 * 6.2831853));
        pos += outv * w * R * 0.42;
        float targetA = atan(outv.y, outv.x) + (rnd2 - 0.5) * 3.4;
        float da = mod(targetA - ang + 3.14159265, 6.2831853) - 3.14159265;
        ang += da * w * 0.85;
        energy = max(0.05, energy - w * 0.075);
      }
    } else if (uBrushMode == 3) {
      // SEED: matching agents are drawn in, energised, and begin to orbit.
      float w = smoothstep(R * 2.6, 0.0, dl) * uBrushStrength;
      if (abs(sp - uBrushSpecies) < 0.5) {
        energy = min(0.985, energy + w * 0.22);
        ang += w * 0.20;
        vec2 toward = -dv / max(dl, 0.001);
        pos += toward * smoothstep(R * 0.18, R * 0.9, dl) * w * R * 0.09;
      } else {
        energy = max(0.05, energy - w * 0.025);
        ang += (rnd2 - 0.5) * w * 0.7;
      }
    }
  }

  float spd = speed * (0.80 + 0.40 * energy) * uScale;
  pos += vec2(cos(ang), sin(ang)) * spd;
  pos = mod(pos, uFieldRes);
  ang = mod(ang + 3.14159265, 6.2831853) - 3.14159265;

  o = vec4(pos, ang, sp + clamp(energy, 0.02, 0.985));
}`;

export const DEPOSIT_VERT = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D uAgents;
uniform vec2 uFieldRes;
uniform float uPointSize;
out vec3 vTint;
void main() {
  int id = gl_VertexID;
  ivec2 tc = ivec2(id & 1023, id >> 10);
  vec4 st = texelFetch(uAgents, tc, 0);
  float sp = floor(st.w + 0.001);
  float energy = clamp(fract(st.w), 0.02, 0.985);
  gl_Position = vec4((st.xy / uFieldRes) * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = uPointSize;
  float em = 0.42 + 0.95 * energy;
  if (sp < 0.5) {
    vTint = vec3(0.028 * em, 0.0, 0.0);
  } else if (sp < 1.5) {
    vTint = vec3(0.0, 0.021 * em, 0.0);
  } else {
    vTint = vec3(0.0, 0.0, 0.025 * em);
  }
}`;

export const DEPOSIT_FRAG = `#version 300 es
precision highp float;
in vec3 vTint;
out vec4 o;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float m = smoothstep(1.28, 0.12, length(q));
  o = vec4(vTint * m * 1.35, 0.0);
}`;

export const FIELD_FRAG = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D uChem;
uniform ivec2 uFieldI;
uniform float uScale;
uniform float uTime;
uniform vec2 uBrushA;
uniform vec2 uBrushB;
uniform float uBrushR;
uniform float uBrushStrength;
uniform float uBrushSpecies;
uniform int uBrushMode;
out vec4 o;

void main() {
  ivec2 m = uFieldI;
  ivec2 p = clamp(ivec2(gl_FragCoord.xy), ivec2(0), m - ivec2(1));

  vec4 c = texelFetch(uChem, p, 0);
  vec4 nb = vec4(0.0);
  nb += texelFetch(uChem, (p + ivec2(1, 0) + m) % m, 0) * 2.0;
  nb += texelFetch(uChem, (p + ivec2(-1, 0) + m) % m, 0) * 2.0;
  nb += texelFetch(uChem, (p + ivec2(0, 1) + m) % m, 0) * 2.0;
  nb += texelFetch(uChem, (p + ivec2(0, -1) + m) % m, 0) * 2.0;
  nb += texelFetch(uChem, (p + ivec2(1, 1) + m) % m, 0);
  nb += texelFetch(uChem, (p + ivec2(-1, 1) + m) % m, 0);
  nb += texelFetch(uChem, (p + ivec2(1, -1) + m) % m, 0);
  nb += texelFetch(uChem, (p + ivec2(-1, -1) + m) % m, 0);
  vec4 avg = (c * 4.0 + nb) / 16.0;

  // Each species has its own diffusion and lifetime; nutrient drifts further and lingers.
  float s2 = uScale * uScale;
  vec4 rate = vec4(
    clamp(0.17 * s2, 0.0, 0.5),
    clamp(0.115 * s2, 0.0, 0.5),
    clamp(0.23 * s2, 0.0, 0.5),
    clamp(0.46 * s2, 0.0, 0.7)
  );
  vec4 v = mix(c, avg, rate) * vec4(0.925, 0.895, 0.945, 0.9935);
  v.rgb = v.rgb / (1.0 + v.rgb * 0.010);
  v.a = min(v.a, 12.0);

  if (uBrushStrength > 0.001 && uBrushMode > 0) {
    vec2 ba = uBrushB - uBrushA;
    vec2 pa = gl_FragCoord.xy - uBrushA;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
    vec2 dv = pa - ba * h;
    float dl = length(dv);
    float R = max(uBrushR, 1.0);
    float ang = atan(dv.y, dv.x);

    if (uBrushMode == 1) {
      float w = smoothstep(R * 1.45, R * 0.22, dl) * uBrushStrength;
      float halo = smoothstep(R * 2.9, 0.0, dl) * uBrushStrength;
      float sw = 0.70 + 0.30 * sin(ang * 3.0 - uTime * 2.4 + dl / R * 2.2);
      v.a += (w * 0.25 + halo * 0.028) * sw;
      v.rgb += vec3(1.0, 0.88, 0.74) * w * sw * 0.014;
    } else if (uBrushMode == 2) {
      float m2 = smoothstep(R * 1.05, R * 0.42, dl) * uBrushStrength;
      float keep = 1.0 - 0.985 * m2;
      v.rgb *= keep;
      v.a *= keep;
    } else if (uBrushMode == 3) {
      float w = smoothstep(R * 1.36, R * 0.10, dl) * uBrushStrength;
      float ring = exp(-pow((dl - R * 0.58) / (R * 0.24), 2.0));
      float spiral = 0.5 + 0.5 * sin(ang * 4.0 + dl / R * 5.2 - uTime * 3.2 + uBrushSpecies * 2.1);
      float val = w * (0.34 + 0.90 * ring) * (0.45 + 0.55 * spiral);
      if (uBrushSpecies < 0.5) v.r += val * 0.40;
      else if (uBrushSpecies < 1.5) v.g += val * 0.40;
      else v.b += val * 0.40;
      v.a += val * 0.055;
    }
  }

  o = clamp(v, vec4(0.0), vec4(16.0, 16.0, 16.0, 12.0));
}`;

export const SCENE_FRAG = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D uChem;
uniform vec2 uRes;
uniform float uTime;
in vec2 vUv;
out vec4 o;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash12(i);
  float b = hash12(i + vec2(1.0, 0.0));
  float c = hash12(i + vec2(0.0, 1.0));
  float d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p = rot * p * 2.05 + vec2(13.7, 7.9);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = vUv;
  vec2 texel = 1.0 / uRes;
  vec4 c = texture(uChem, uv);
  vec4 cN = texture(uChem, uv + vec2(0.0, texel.y * 1.6));
  vec4 cS = texture(uChem, uv - vec2(0.0, texel.y * 1.6));
  vec4 cE = texture(uChem, uv + vec2(texel.x * 1.6, 0.0));
  vec4 cW = texture(uChem, uv - vec2(texel.x * 1.6, 0.0));
  vec3 lap = abs(c.rgb * 4.0 - (cN.rgb + cS.rgb + cE.rgb + cW.rgb));
  lap = min(lap, vec3(5.0));

  float t0 = 1.0 - exp(-c.r * 1.22);
  float t1 = 1.0 - exp(-c.g * 1.22);
  float t2 = 1.0 - exp(-c.b * 1.22);
  vec3 A0 = vec3(0.010, 0.80, 1.00);
  vec3 A1 = vec3(1.00, 0.05, 0.35);
  vec3 A2 = vec3(1.00, 0.46, 0.04);
  vec3 F = vec3(t0, t1, t2);
  float total = F.x + F.y + F.z;
  vec3 pw = pow(F, vec3(2.6));
  vec3 dom = pw / max(pw.x + pw.y + pw.z, 1e-5);
  vec3 hue = dom.x * A0 + dom.y * A1 + dom.z * A2;
  float lum = 1.0 - exp(-total * 1.45);
  float peak = max(F.x, max(F.y, F.z));
  float rival = total - peak;
  float core = smoothstep(0.84, 1.0, peak) * (1.0 - smoothstep(0.0, 0.45, rival));
  vec3 emit = hue * lum * 1.50 + vec3(0.92, 0.96, 1.00) * core * 0.34 * (0.55 + 0.45 * hue);
  emit += (dot(lap, vec3(0.3333)) * 0.20) * hue;

  // Nutrient dew glows warm ivory.
  float tn = 1.0 - exp(-c.a * 0.62);
  float nutTw = 0.82 + 0.18 * sin(uv.x * 37.0 + uTime * 1.3 + sin(uv.y * 23.0 - uTime * 0.7) * 2.0);
  emit += vec3(1.0, 0.80, 0.50) * tn * 0.64 * nutTw;

  // Deep, slowly breathing space.
  float aspect = uRes.x / uRes.y;
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);
  float r = length(p);
  vec3 bg = mix(vec3(0.0035, 0.0055, 0.016), vec3(0.0006, 0.0009, 0.003), smoothstep(0.02, 0.95, r));
  float n1 = fbm(p * 1.45 + vec2(uTime * 0.011, uTime * 0.007));
  float n2 = fbm(p * 2.30 + vec2(-uTime * 0.014, uTime * 0.010) + vec2(7.1, 3.7));
  bg += vec3(0.0030, 0.0060, 0.0180) * n1 * n1 * 1.4;
  bg += vec3(0.0110, 0.0032, 0.0140) * n2 * n1 * 1.1;
  bg += vec3(0.0010, 0.0020, 0.0045) * n1;

  // Faint drifting dust motes.
  vec2 gp = uv * vec2(aspect, 1.0) * 38.0;
  vec2 gi = floor(gp);
  vec2 gf = fract(gp) - 0.5;
  float h = hash12(gi);
  float star = smoothstep(0.06, 0.0, length(gf - (vec2(hash12(gi + 3.1), hash12(gi + 9.7)) - 0.5) * 0.6));
  star *= step(0.82, h) * (0.55 + 0.45 * sin(uTime * (0.6 + h * 1.7) + h * 40.0));
  bg += vec3(0.18, 0.24, 0.42) * star * 0.10;

  o = vec4(bg + emit, 1.0);
}`;

export const SPARK_VERT = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D uAgents;
uniform vec2 uFieldRes;
uniform float uPointSize;
out vec3 vCol;
void main() {
  int id = gl_VertexID;
  ivec2 tc = ivec2(id & 1023, id >> 10);
  vec4 st = texelFetch(uAgents, tc, 0);
  float sp = floor(st.w + 0.001);
  float energy = clamp(fract(st.w), 0.02, 0.985);
  gl_Position = vec4((st.xy / uFieldRes) * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = uPointSize;
  vec3 col;
  if (sp < 0.5) col = vec3(0.25, 0.85, 1.00);
  else if (sp < 1.5) col = vec3(1.00, 0.28, 0.56);
  else col = vec3(1.00, 0.70, 0.26);
  vCol = col * (0.045 + 0.105 * energy);
}`;

export const SPARK_FRAG = `#version 300 es
precision highp float;
in vec3 vCol;
out vec4 o;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float m = smoothstep(1.15, 0.1, length(q));
  o = vec4(vCol * m, 1.0);
}`;

export const BRIGHT_FRAG = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D uTex;
uniform vec2 uSrcTexel;
in vec2 vUv;
out vec4 o;
void main() {
  vec2 h = uSrcTexel * 0.5;
  vec3 c = texture(uTex, vUv + vec2(-h.x, -h.y)).rgb;
  c += texture(uTex, vUv + vec2(h.x, -h.y)).rgb;
  c += texture(uTex, vUv + vec2(-h.x, h.y)).rgb;
  c += texture(uTex, vUv + vec2(h.x, h.y)).rgb;
  c *= 0.25;
  float l = max(c.r, max(c.g, c.b));
  float k = smoothstep(0.09, 0.72, l);
  o = vec4(c * k, 1.0);
}`;

export const DOWN_FRAG = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D uTex;
uniform vec2 uSrcTexel;
in vec2 vUv;
out vec4 o;
void main() {
  vec2 h = uSrcTexel * 0.5;
  vec3 c = texture(uTex, vUv + vec2(-h.x, -h.y)).rgb;
  c += texture(uTex, vUv + vec2(h.x, -h.y)).rgb;
  c += texture(uTex, vUv + vec2(-h.x, h.y)).rgb;
  c += texture(uTex, vUv + vec2(h.x, h.y)).rgb;
  o = vec4(c * 0.25, 1.0);
}`;

export const BLUR_FRAG = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D uTex;
uniform vec2 uDir;
in vec2 vUv;
out vec4 o;
void main() {
  vec3 c = texture(uTex, vUv).rgb * 0.227027;
  c += (texture(uTex, vUv + uDir).rgb + texture(uTex, vUv - uDir).rgb) * 0.1945946;
  c += (texture(uTex, vUv + uDir * 2.0).rgb + texture(uTex, vUv - uDir * 2.0).rgb) * 0.1216216;
  c += (texture(uTex, vUv + uDir * 3.0).rgb + texture(uTex, vUv - uDir * 3.0).rgb) * 0.054054;
  c += (texture(uTex, vUv + uDir * 4.0).rgb + texture(uTex, vUv - uDir * 4.0).rgb) * 0.016216;
  o = vec4(c, 1.0);
}`;

export const COMPOSITE_FRAG = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D uScene;
uniform sampler2D uBloom1;
uniform sampler2D uBloom2;
uniform sampler2D uBloom3;
uniform vec2 uRes;
uniform float uTime;
uniform float uExposure;
in vec2 vUv;
out vec4 o;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
vec3 aces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
void main() {
  vec3 scene = texture(uScene, vUv).rgb;
  vec3 b1 = texture(uBloom1, vUv).rgb;
  vec3 b2 = texture(uBloom2, vUv).rgb;
  vec3 b3 = texture(uBloom3, vUv).rgb;
  vec3 hdr = scene + b1 * 0.24 + b2 * 0.28 + b3 * 0.34;
  hdr *= uExposure;

  vec2 p = vUv * 2.0 - 1.0;
  float vig = smoothstep(1.78, 0.32, length(p * vec2(1.0, 1.04)));
  hdr *= mix(0.78, 1.0, vig);

  vec3 col = aces(hdr);
  float l = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(l), col, 1.10);
  col = pow(max(col, 0.0), vec3(1.0 / 2.2));
  col = mix(col, col * vec3(0.985, 0.995, 1.02), 0.35);

  vec2 gp = vUv * uRes;
  float g = hash12(gp + fract(uTime) * 61.7) - 0.5;
  col += g * 0.016;
  col += (hash12(gp * 1.37 + 3.1) - 0.5) / 255.0;
  o = vec4(col, 1.0);
}`;
