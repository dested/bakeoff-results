(() => {
  // src/shaders.js
  var FS_VERT = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;
  var HASH_UTILS = `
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
  var INIT_FRAG = `#version 300 es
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
  var AGENT_FRAG = `#version 300 es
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
  var DEPOSIT_VERT = `#version 300 es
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
  var DEPOSIT_FRAG = `#version 300 es
precision highp float;
in vec3 vTint;
out vec4 o;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float m = smoothstep(1.28, 0.12, length(q));
  o = vec4(vTint * m * 1.35, 0.0);
}`;
  var FIELD_FRAG = `#version 300 es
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
  var SCENE_FRAG = `#version 300 es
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
  var SPARK_VERT = `#version 300 es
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
  var SPARK_FRAG = `#version 300 es
precision highp float;
in vec3 vCol;
out vec4 o;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float m = smoothstep(1.15, 0.1, length(q));
  o = vec4(vCol * m, 1.0);
}`;
  var BRIGHT_FRAG = `#version 300 es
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
  var DOWN_FRAG = `#version 300 es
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
  var BLUR_FRAG = `#version 300 es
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
  var COMPOSITE_FRAG = `#version 300 es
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

  // src/audio.js
  var D4 = 293.66;
  var SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  var SPECIES_NOTES = [
    [5, 7, 9, 10, 8, 11],
    [3, 4, 5, 7, 6, 8],
    [0, 2, 1, 3, 2, 4]
  ];
  var clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  var lerp = (a, b, t) => a + (b - a) * t;
  var smooth = (t) => t * t * (3 - 2 * t);
  function hashf(n) {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return s - Math.floor(s);
  }
  function freqOf(degree) {
    const semi = SCALE[(degree % SCALE.length + SCALE.length) % SCALE.length];
    return D4 * Math.pow(2, semi / 12);
  }

  class Sonic {
    constructor(opts = {}) {
      this.film = !!opts.film;
      this.muted = false;
      this.ctx = null;
      this.started = false;
      this.nodes = {};
      this.beatCount = 0;
      this.nextBeat = 0;
      this.nextHeart = 0;
      this.nextSweep = 0;
      this.intensity = 0.15;
      this.targetIntensity = 0.15;
      this.rms = 0;
      this._rmsBuf = null;
      this._noise = null;
    }
    buildNoise(seconds = 2.5) {
      const ctx = this.ctx;
      const len = Math.floor(ctx.sampleRate * seconds);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      let s = 1234567;
      for (let i = 0;i < len; i++) {
        s = s * 1664525 + 1013904223 >>> 0;
        d[i] = s / 4294967296 * 2 - 1;
      }
      return buf;
    }
    buildIR(seconds = 3.4) {
      const ctx = this.ctx;
      const len = Math.floor(ctx.sampleRate * seconds);
      const buf = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let ch = 0;ch < 2; ch++) {
        const d = buf.getChannelData(ch);
        let s = 987654321 + ch * 7777;
        let lp = 0;
        for (let i = 0;i < len; i++) {
          s = s * 1664525 + 1013904223 >>> 0;
          const n = s / 4294967296 * 2 - 1;
          lp = lp * 0.72 + n * 0.28;
          const t = i / len;
          const env = Math.pow(1 - t, 2.6) * (1 - Math.exp(-i / (ctx.sampleRate * 0.012)));
          d[i] = lp * env * 0.9;
        }
      }
      return buf;
    }
    build() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC)
        return false;
      const ctx = new AC({ latencyHint: "playback" });
      this.ctx = ctx;
      const N = this.nodes;
      N.master = ctx.createGain();
      N.master.gain.value = 0;
      N.comp = ctx.createDynamicsCompressor();
      N.comp.threshold.value = -18;
      N.comp.knee.value = 18;
      N.comp.ratio.value = 3.5;
      N.comp.attack.value = 0.008;
      N.comp.release.value = 0.28;
      N.analyser = ctx.createAnalyser();
      N.analyser.fftSize = 1024;
      N.smooth = ctx.createBiquadFilter();
      N.smooth.type = "lowpass";
      N.smooth.frequency.value = 5200;
      N.smooth.Q.value = 0.4;
      N.master.connect(N.comp);
      N.comp.connect(N.smooth);
      N.smooth.connect(N.analyser);
      N.analyser.connect(ctx.destination);
      N.reverb = ctx.createConvolver();
      N.reverb.buffer = this.buildIR(3.4);
      N.revIn = ctx.createGain();
      N.revIn.gain.value = 0.8;
      N.revOut = ctx.createGain();
      N.revOut.gain.value = 0.85;
      N.revIn.connect(N.reverb);
      N.reverb.connect(N.revOut);
      N.revOut.connect(N.master);
      N.delay = ctx.createDelay(1.5);
      N.delay.delayTime.value = 0.43;
      N.delayFb = ctx.createGain();
      N.delayFb.gain.value = 0.3;
      N.delayLp = ctx.createBiquadFilter();
      N.delayLp.type = "lowpass";
      N.delayLp.frequency.value = 2300;
      N.delIn = ctx.createGain();
      N.delIn.gain.value = 0.55;
      N.delOut = ctx.createGain();
      N.delOut.gain.value = 0.5;
      N.delIn.connect(N.delay);
      N.delay.connect(N.delayLp);
      N.delayLp.connect(N.delayFb);
      N.delayFb.connect(N.delay);
      N.delayLp.connect(N.delOut);
      N.delOut.connect(N.master);
      N.noiseBuf = this.buildNoise(2.5);
      N.padFilter = ctx.createBiquadFilter();
      N.padFilter.type = "lowpass";
      N.padFilter.frequency.value = 480;
      N.padFilter.Q.value = 0.8;
      N.padGain = ctx.createGain();
      N.padGain.gain.value = 0.55;
      N.padFilter.connect(N.padGain);
      N.padGain.connect(N.master);
      N.padRev = ctx.createGain();
      N.padRev.gain.value = 0.55;
      N.padGain.connect(N.padRev);
      N.padRev.connect(N.revIn);
      const padNotes = [
        { f: 73.416, g: 0.034, type: "triangle", lfo: 0.061 },
        { f: 110, g: 0.03, type: "sawtooth", lfo: 0.083 },
        { f: 146.83, g: 0.03, type: "sawtooth", lfo: 0.047 },
        { f: 185, g: 0.024, type: "sawtooth", lfo: 0.071 },
        { f: 220, g: 0.022, type: "triangle", lfo: 0.053 },
        { f: 329.63, g: 0.014, type: "sine", lfo: 0.091 }
      ];
      for (const note of padNotes) {
        const vg = ctx.createGain();
        vg.gain.value = note.g;
        vg.connect(N.padFilter);
        const o1 = ctx.createOscillator();
        o1.type = note.type;
        o1.frequency.value = note.f * 0.997;
        const o2 = ctx.createOscillator();
        o2.type = note.type;
        o2.frequency.value = note.f * 1.004;
        const g1 = ctx.createGain();
        g1.gain.value = 0.5;
        const g2 = ctx.createGain();
        g2.gain.value = 0.5;
        o1.connect(g1);
        o2.connect(g2);
        g1.connect(vg);
        g2.connect(vg);
        const lfo = ctx.createOscillator();
        lfo.type = "sine";
        lfo.frequency.value = note.lfo;
        const lfoG = ctx.createGain();
        lfoG.gain.value = note.g * 0.42;
        lfo.connect(lfoG);
        lfoG.connect(vg.gain);
        const t = ctx.currentTime;
        o1.start(t);
        o2.start(t);
        lfo.start(t);
      }
      for (const [f, g] of [[36.71, 0.06], [73.42, 0.055]]) {
        const o = ctx.createOscillator();
        o.type = "sine";
        o.frequency.value = f;
        const og = ctx.createGain();
        og.gain.value = g;
        o.connect(og);
        og.connect(N.master);
        o.start();
      }
      const air = ctx.createBufferSource();
      air.buffer = N.noiseBuf;
      air.loop = true;
      const airLp = ctx.createBiquadFilter();
      airLp.type = "bandpass";
      airLp.frequency.value = 420;
      airLp.Q.value = 0.35;
      const airG = ctx.createGain();
      airG.gain.value = 0.05;
      air.connect(airLp);
      airLp.connect(airG);
      airG.connect(N.master);
      air.start();
      return true;
    }
    async ensure() {
      try {
        if (!this.ctx && !this.build())
          return false;
        if (this.muted)
          return false;
        const ctx = this.ctx;
        if (ctx.state === "suspended") {
          await ctx.resume();
        }
        if (!this.started)
          this.startPadFader();
        return ctx.state === "running";
      } catch {
        return false;
      }
    }
    startPadFader() {
      const ctx = this.ctx;
      if (!ctx)
        return;
      this.started = true;
      const now = ctx.currentTime;
      const g = this.nodes.master.gain;
      g.cancelScheduledValues(now);
      g.setValueAtTime(Math.max(0.0001, g.value), now);
      g.linearRampToValueAtTime(0.82, now + (this.film ? 2.6 : 1.6));
      this.nextBeat = now + (this.film ? 0.3 : 0.8);
      this.nextHeart = now + (this.film ? 0.6 : 1);
      this.nextSweep = now + 0.2;
      this.beatCount = 0;
      this.intensity = 0.12;
    }
    setMuted(m) {
      this.muted = !!m;
      const ctx = this.ctx;
      if (!ctx)
        return;
      const now = ctx.currentTime;
      const g = this.nodes.master.gain;
      g.cancelScheduledValues(now);
      if (this.muted) {
        g.setTargetAtTime(0.0001, now, 0.06);
      } else {
        g.setTargetAtTime(0.82, now, 0.2);
      }
    }
    route(dest, pan = 0) {
      const ctx = this.ctx;
      const N = this.nodes;
      let tail = dest;
      if (typeof ctx.createStereoPanner === "function") {
        const p = ctx.createStereoPanner();
        p.pan.value = clamp(pan, -1, 1);
        dest.connect(p);
        tail = p;
      }
      tail.connect(N.master);
      tail.connect(N.revIn);
      tail.connect(N.delIn);
      return tail;
    }
    pluck(freq, t, dur = 1.3, gain = 0.08, pan = 0, bright = 0.45) {
      const ctx = this.ctx;
      if (!ctx)
        return;
      const N = this.nodes;
      const t0 = Math.max(t, ctx.currentTime + 0.004);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + 0.012);
      env.gain.exponentialRampToValueAtTime(Math.max(0.0001, gain * 0.3), t0 + dur * 0.32);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      const o1 = ctx.createOscillator();
      o1.type = "sine";
      o1.frequency.setValueAtTime(freq, t0);
      const o2 = ctx.createOscillator();
      o2.type = "triangle";
      o2.frequency.setValueAtTime(freq * 2, t0);
      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.1 + 0.16 * bright, t0);
      g2.gain.exponentialRampToValueAtTime(0.008, t0 + dur * 0.45);
      const mod = ctx.createOscillator();
      mod.type = "sine";
      mod.frequency.setValueAtTime(freq * 3.01, t0);
      const modG = ctx.createGain();
      modG.gain.setValueAtTime(freq * 0.95 * bright, t0);
      modG.gain.exponentialRampToValueAtTime(Math.max(0.01, freq * 0.02), t0 + dur * 0.45);
      mod.connect(modG);
      modG.connect(o1.frequency);
      o1.connect(env);
      o2.connect(g2);
      g2.connect(env);
      const tail = this.route(env, pan);
      const stopAt = t0 + dur + 0.08;
      for (const o of [o1, o2, mod]) {
        o.start(t0);
        o.stop(stopAt);
      }
      o1.onended = () => {
        try {
          env.disconnect();
          tail.disconnect();
        } catch {}
      };
    }
    swell(freqs, t, dur = 2, gain = 0.045, pan = 0) {
      const ctx = this.ctx;
      if (!ctx)
        return;
      const t0 = Math.max(t, ctx.currentTime + 0.004);
      const per = gain / Math.max(1, freqs.length);
      for (const f of freqs) {
        const env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, t0);
        env.gain.linearRampToValueAtTime(per, t0 + dur * 0.3);
        env.gain.linearRampToValueAtTime(per * 0.72, t0 + dur * 0.65);
        env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        const o1 = ctx.createOscillator();
        o1.type = "sine";
        o1.frequency.value = f;
        const o2 = ctx.createOscillator();
        o2.type = "triangle";
        o2.frequency.value = f * 1.004;
        const g2 = ctx.createGain();
        g2.gain.value = 0.35;
        o1.connect(env);
        o2.connect(g2);
        g2.connect(env);
        const tail = this.route(env, pan);
        const stopAt = t0 + dur + 0.05;
        o1.start(t0);
        o2.start(t0);
        o1.stop(stopAt);
        o2.stop(stopAt);
        o1.onended = () => {
          try {
            env.disconnect();
            tail.disconnect();
          } catch {}
        };
      }
    }
    feed(t, pan = 0) {
      if (!this.ready())
        return;
      const base = Math.floor(hashf(this.beatCount + 3) * 3);
      const degs = [0, 2, 4, 7, 9];
      for (let i = 0;i < 5; i++) {
        const d = degs[(base + i) % degs.length] + (i > 2 ? 12 : 0);
        this.pluck(freqOf(d), t + 0.02 + i * 0.072, 1.6 + i * 0.1, 0.07 - i * 0.004, pan * 0.6 + (i - 2) * 0.07, 0.38);
      }
      this.swell([146.83, 220, 293.66, 369.99], t, 2.6, 0.06, pan * 0.5);
    }
    seed(t, sp = 0, pan = 0) {
      if (!this.ready())
        return;
      const set = SPECIES_NOTES[clamp(sp | 0, 0, 2)];
      const start = (this.beatCount + sp * 2) % set.length;
      const n = sp === 0 ? 5 : 4;
      for (let i = 0;i < n; i++) {
        const deg = set[(start + i) % set.length];
        const octave = sp === 0 ? 12 : sp === 2 ? -12 : 0;
        const bright = sp === 0 ? 0.72 : sp === 1 ? 0.45 : 0.26;
        const gain = sp === 1 ? 0.078 : 0.082;
        this.pluck(freqOf(deg) * Math.pow(2, octave / 12), t + 0.02 + i * 0.105, 1.35 + i * 0.12, gain, pan * 0.7 + (i - n / 2) * 0.09, bright);
      }
      if (sp === 2) {
        this.swell([110, 146.83, 185], t, 2, 0.04, pan * 0.5);
      }
    }
    cut(t, pan = 0) {
      if (!this.ready())
        return;
      const ctx = this.ctx;
      const N = this.nodes;
      const t0 = Math.max(t, ctx.currentTime + 0.004);
      const sweep = (f0, f1, dur, gain, q, type) => {
        const src = ctx.createBufferSource();
        src.buffer = N.noiseBuf;
        src.loop = true;
        const f = ctx.createBiquadFilter();
        f.type = type;
        f.Q.value = q;
        f.frequency.setValueAtTime(f0, t0);
        f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + dur * 0.85);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(gain, t0 + 0.025);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        src.connect(f);
        f.connect(g);
        const tail = this.route(g, pan);
        src.start(t0);
        src.stop(t0 + dur + 0.05);
        src.onended = () => {
          try {
            g.disconnect();
            tail.disconnect();
          } catch {}
        };
      };
      sweep(1900, 170, 0.62, 0.15, 1.1, "bandpass");
      sweep(5200, 900, 0.22, 0.07, 0.8, "bandpass");
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.setValueAtTime(88, t0);
      o.frequency.exponentialRampToValueAtTime(40, t0 + 0.3);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.2, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.55);
      o.connect(g);
      g.connect(N.master);
      g.connect(N.revIn);
      o.start(t0);
      o.stop(t0 + 0.6);
    }
    ready() {
      return !!(this.ctx && this.ctx.state === "running");
    }
    now() {
      return this.ctx ? this.ctx.currentTime : 0;
    }
    update(dt, film, filmT, intensityTarget) {
      const ctx = this.ctx;
      if (!ctx || !this.started || ctx.state !== "running")
        return;
      const now = ctx.currentTime;
      const k = 1 - Math.exp(-dt * 1.6);
      this.targetIntensity = intensityTarget;
      this.intensity += (intensityTarget - this.intensity) * k;
      const I = clamp(this.intensity, 0, 1);
      if (now >= this.nextSweep) {
        const cutoff = 380 + 1050 * smooth(I) + 55 * Math.sin(filmT * 0.31);
        this.nodes.padFilter.frequency.setTargetAtTime(cutoff, now, 0.7);
        this.nextSweep = now + 0.28;
      }
      if (this.nextBeat < now - 0.35) {
        this.nextBeat = now + 0.06;
        this.beatCount += 1;
      }
      let guard = 0;
      while (this.nextBeat < now + 0.14 && guard++ < 8) {
        const t = Math.max(this.nextBeat, now + 0.02);
        const step = this.beatCount++;
        let interval;
        if (film) {
          interval = lerp(1.12, 0.31, smooth(I));
        } else {
          interval = 1.5 + hashf(step * 2.31 + 7.7) * 1.25;
        }
        const r1 = hashf(step * 3.17 + 1.3);
        const r2 = hashf(step * 5.71 + 4.9);
        const r3 = hashf(step * 7.13 + 2.2);
        let deg;
        if (film) {
          const idx = Math.floor(r1 * SCALE.length);
          deg = idx + (I > 0.6 && r2 > 0.62 ? 12 : 0);
        } else {
          deg = Math.floor(r1 * 8) + (r2 > 0.72 ? 12 : 0);
        }
        const gain = (film ? 0.028 + 0.058 * I : 0.04) * (0.75 + 0.5 * r2);
        this.pluck(freqOf(deg), t, 1.7 + r3 * 1.2, gain, Math.sin(step * 2.17) * 0.55, 0.35 + 0.3 * r3);
        if (film && I > 0.55 && r3 > 0.56) {
          this.pluck(freqOf(deg + 2), t + 0.11, 1.5, gain * 0.6, -Math.sin(step * 2.17) * 0.5, 0.5);
        }
        this.nextBeat += interval;
      }
      if (this.nextHeart < now - 0.35)
        this.nextHeart = now + 0.1;
      let hguard = 0;
      while (this.nextHeart < now + 0.12 && hguard++ < 4) {
        const t = Math.max(this.nextHeart, now + 0.02);
        const hg = this.film ? 0.085 + 0.05 * I : 0.07;
        this.heartbeat(t, hg);
        this.nextHeart += film ? lerp(1.55, 0.78, smooth(I)) : 1.75;
      }
    }
    heartbeat(t, gain) {
      const ctx = this.ctx;
      const N = this.nodes;
      const t0 = Math.max(t, ctx.currentTime + 0.004);
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.setValueAtTime(62, t0);
      o.frequency.exponentialRampToValueAtTime(43, t0 + 0.16);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);
      o.connect(g);
      g.connect(N.master);
      g.connect(N.revIn);
      o.start(t0);
      o.stop(t0 + 0.48);
    }
    measure() {
      if (!this.ctx || !this.nodes.analyser)
        return 0;
      try {
        const an = this.nodes.analyser;
        const buf = this._rmsBuf || (this._rmsBuf = new Float32Array(an.fftSize));
        an.getFloatTimeDomainData(buf);
        let s = 0;
        for (let i = 0;i < buf.length; i++)
          s += buf[i] * buf[i];
        this.rms = Math.sqrt(s / buf.length);
      } catch {
        this.rms = 0;
      }
      return this.rms;
    }
  }

  // src/film.js
  var clamp2 = (v, a, b) => Math.max(a, Math.min(b, v));
  var lerp2 = (a, b, t) => a + (b - a) * t;
  var ease = (u) => u * u * (3 - 2 * u);
  var W = 1920;
  function catmull(points) {
    return (u) => {
      const e = ease(clamp2(u, 0, 1));
      const n = points.length - 1;
      const s = Math.min(n - 0.0001, e * n);
      const i = Math.floor(s);
      const t = s - i;
      const p0 = points[Math.max(0, i - 1)];
      const p1 = points[i];
      const p2 = points[Math.min(n, i + 1)];
      const p3 = points[Math.min(n, i + 2)];
      const t2 = t * t;
      const t3 = t2 * t;
      const x = 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y = 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      return [x, y];
    };
  }
  function spiral(cx, cy, r0, r1, a0, turns) {
    return (u) => {
      const e = ease(clamp2(u, 0, 1));
      const a = a0 + turns * Math.PI * 2 * e;
      const r = lerp2(r0, r1, e);
      return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    };
  }
  function arc(cx, cy, rx, ry, a0, a1) {
    return (u) => {
      const e = ease(clamp2(u, 0, 1));
      const a = lerp2(a0, a1, e);
      return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
    };
  }
  var R_FEED = 66;
  var R_CUT = 54;
  var R_SEED = 60;
  function buildStrokes() {
    const S = [];
    const add = (t0, t1, mode, fn, opts = {}) => {
      S.push({
        id: S.length,
        t0,
        t1,
        mode,
        species: opts.species ?? 0,
        radius: opts.r ?? (mode === 1 ? R_FEED : mode === 2 ? R_CUT : R_SEED),
        fn,
        accent: opts.accent || null,
        accented: false
      });
    };
    add(2.2, 5.7, 1, catmull([[370, 640], [560, 350], [770, 760], [1010, 470]]));
    add(6.1, 8.9, 1, catmull([[1240, 350], [1600, 380], [1670, 700], [1210, 710]]));
    add(9.4, 12, 3, spiral(1425, 300, 165, 42, -1.25, 0.92), { species: 0 });
    add(12.4, 14.8, 3, spiral(505, 815, 155, 42, 2, -0.9), { species: 1 });
    add(15.2, 17.5, 3, spiral(975, 300, 140, 38, 0.35, 0.9), { species: 2 });
    add(17.9, 20.3, 1, catmull([[1060, 640], [1230, 510], [1420, 610], [1310, 770]]));
    add(20.8, 24.2, 2, catmull([[540, 240], [880, 470], [1120, 650], [1400, 860]]), { r: 56 });
    add(24.8, 27.1, 2, arc(1465, 465, 205, 168, -2.65, -0.35), { r: 50 });
    add(27.5, 29.6, 2, catmull([[265, 640], [455, 690], [645, 590], [840, 665]]), { r: 52 });
    add(30.2, 32.5, 3, spiral(1660, 785, 140, 40, 2.05, 0.9), { species: 1 });
    add(32.9, 35.1, 3, spiral(330, 255, 130, 38, 0.55, -0.88), { species: 0 });
    add(35.6, 38.8, 1, catmull([[620, 545], [900, 710], [1180, 410], [1500, 560]]), {
      accent: { u: 0.55, type: "feed" }
    });
    add(39.2, 41.3, 3, spiral(1010, 860, 115, 36, -0.7, 0.9), { species: 2 });
    add(41.7, 43.25, 2, catmull([[1560, 205], [1390, 330], [1250, 260], [1120, 355]]), { r: 48 });
    add(43.6, 45.7, 3, spiral(250, 650, 125, 38, 0.9, 0.92), { species: 1 });
    add(46.1, 48.3, 2, arc(540, 410, 168, 140, 0.35, 5.95), { r: 46 });
    add(48.8, 51.4, 1, catmull([[300, 270], [620, 430], [980, 210], [1340, 420], [1620, 265]]), {
      accent: { u: 0.5, type: "feed" }
    });
    add(51.8, 53.6, 3, spiral(1505, 530, 105, 32, -0.45, -0.92), { species: 2 });
    add(54, 56.2, 3, spiral(880, 610, 140, 42, 1.2, 1), { species: 0 });
    add(56.6, 59.3, 1, catmull([[380, 590], [700, 790], [1120, 310], [1560, 555]]), {
      accent: { u: 0.45, type: "feed" }
    });
    return S;
  }
  var INTENSITY_KEYS = [
    [0, 0.12],
    [2, 0.2],
    [5.5, 0.4],
    [9.2, 0.52],
    [12.5, 0.6],
    [17.5, 0.62],
    [20.6, 0.54],
    [23.5, 0.66],
    [27.5, 0.6],
    [30.2, 0.68],
    [35, 0.78],
    [40, 0.84],
    [44, 0.9],
    [48.5, 0.97],
    [53, 1],
    [56.5, 0.94],
    [59.2, 0.7],
    [61, 0.45]
  ];
  function filmIntensity(t) {
    if (t <= INTENSITY_KEYS[0][0])
      return INTENSITY_KEYS[0][1];
    for (let i = 1;i < INTENSITY_KEYS.length; i++) {
      const a = INTENSITY_KEYS[i - 1];
      const b = INTENSITY_KEYS[i];
      if (t <= b[0]) {
        const u = (t - a[0]) / (b[0] - a[0]);
        return lerp2(a[1], b[1], ease(clamp2(u, 0, 1)));
      }
    }
    return INTENSITY_KEYS[INTENSITY_KEYS.length - 1][1];
  }

  class Film {
    constructor(ctx) {
      this.ctx = ctx;
      this.strokes = buildStrokes();
      this.t = 0;
      this.prevId = -1;
      this.lastPos = null;
      this.timeScale = 1;
    }
    update(dt) {
      this.t += dt * this.timeScale;
      const t = this.t;
      const { audio } = this.ctx;
      let found = null;
      for (const s of this.strokes) {
        if (t >= s.t0 && t <= s.t1) {
          found = s;
          break;
        }
      }
      let out = { t, active: false, intensity: filmIntensity(t) };
      if (found) {
        const s = found;
        const dur = s.t1 - s.t0;
        const u = clamp2((t - s.t0) / dur, 0, 1);
        const dtS = clamp2(dt, 0.004, 0.09);
        const uPrev = clamp2((t - dtS - s.t0) / dur, 0, 1);
        const pos = s.fn(u);
        const prev = s.fn(uPrev);
        out.active = true;
        out.pos = pos;
        out.prev = prev;
        out.mode = s.mode;
        out.species = s.species;
        out.radius = s.radius;
        out.strokeId = s.id;
        out.u = u;
        const pan = clamp2((pos[0] / W - 0.5) * 1.1, -0.8, 0.8);
        if (this.prevId !== s.id) {
          this.prevId = s.id;
          if (audio) {
            if (s.mode === 1)
              audio.feed(audio.now(), pan);
            else if (s.mode === 2)
              audio.cut(audio.now(), pan);
            else if (s.mode === 3)
              audio.seed(audio.now(), s.species, pan);
          }
          if (this.ctx.onStroke)
            this.ctx.onStroke(s, pos);
        }
        if (s.accent && !s.accented && u >= s.accent.u) {
          s.accented = true;
          if (audio) {
            if (s.accent.type === "feed")
              audio.feed(audio.now(), -pan * 0.5);
            else if (s.accent.type === "cut")
              audio.cut(audio.now(), -pan * 0.5);
            else if (s.accent.type === "seed")
              audio.seed(audio.now(), s.species, -pan * 0.5);
          }
        }
      } else {
        if (this.prevId !== -1) {
          const stillAny = this.strokes.some((s) => Math.abs(t - s.t1) < 0.05 && s.id === this.prevId);
          if (!stillAny)
            this.prevId = -1;
        }
      }
      return out;
    }
  }

  // src/main.js
  var AGENT_W = 1024;
  var AGENT_H = 1024;
  var MAX_AGENTS = AGENT_W * AGENT_H;
  var STEP = 1 / 60;
  var clamp3 = (v, a, b) => Math.max(a, Math.min(b, v));
  var params = new URLSearchParams(location.search);
  var FILM = params.get("film") === "1" || params.get("film") === "true";
  var DBG_AGENTS = params.has("agents") ? parseInt(params.get("agents"), 10) : 0;
  var DBG_WARM = params.has("warm") ? parseInt(params.get("warm"), 10) : null;
  var DBG_SPEED = params.has("speed") ? parseFloat(params.get("speed")) : 1;
  var CAPTURE = params.get("capture") === "1";
  var body = document.body;
  if (FILM)
    body.classList.add("film");
  if (params.get("ui") === "0")
    body.classList.add("ui-hidden");
  var canvas = document.getElementById("gl");
  var brushEl = document.getElementById("brush");
  var dockEl = document.getElementById("dock");
  var hintEl = document.getElementById("hint");
  var soundBtn = document.getElementById("sound");
  var fatalEl = document.getElementById("fatal");
  var fatalMsg = document.getElementById("fatal-msg");
  var slime = {
    agents: 0,
    species: 3,
    fps: 0,
    frameMs: 0,
    mode: "feed",
    seedSpecies: 0,
    paused: false,
    film: FILM,
    ready: false,
    audio: "off",
    rms: 0,
    activeRows: 0,
    warmSteps: 0,
    field: [0, 0],
    render: [0, 0],
    adaptiveDrops: 0,
    filmT: 0,
    error: null
  };
  window.__slime = slime;
  function fatal(msg) {
    slime.error = msg;
    if (fatalEl) {
      fatalEl.hidden = false;
      if (fatalMsg)
        fatalMsg.textContent = msg;
    }
    console.error("[LUMEN]", msg);
  }
  var gl = null;
  try {
    gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: CAPTURE,
      powerPreference: "high-performance",
      desynchronized: true
    });
  } catch (e) {
    gl = null;
  }
  if (!gl) {
    fatal("This browser or device could not create a WebGL2 context. LUMEN simulates over a million agents on the GPU and needs WebGL2 with float render targets.");
    throw new Error("no webgl2");
  }
  var extCBF = gl.getExtension("EXT_color_buffer_float");
  if (!extCBF) {
    fatal("WebGL2 float render targets (EXT_color_buffer_float) are not available on this device.");
    throw new Error("no float render targets");
  }
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    slime.ready = false;
    slime.error = "context lost";
    running = false;
  });
  canvas.addEventListener("webglcontextrestored", () => {
    slime.error = null;
    try {
      boot();
    } catch (err) {
      fatal(String(err && err.message ? err.message : err));
    }
  });
  function compileShader(type, src, name) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const info = gl.getShaderInfoLog(sh) || "unknown compile error";
      gl.deleteShader(sh);
      throw new Error(`Shader ${name} failed: ${info}`);
    }
    return sh;
  }
  function makeProgram(vsSrc, fsSrc, name) {
    const vs = compileShader(gl.VERTEX_SHADER, vsSrc, name + ".vert");
    const fs = compileShader(gl.FRAGMENT_SHADER, fsSrc, name + ".frag");
    const p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const info = gl.getProgramInfoLog(p) || "unknown link error";
      gl.deleteProgram(p);
      throw new Error(`Program ${name} failed: ${info}`);
    }
    const locs = new Map;
    return {
      p,
      u(n) {
        if (!locs.has(n))
          locs.set(n, gl.getUniformLocation(p, n));
        return locs.get(n);
      }
    };
  }
  function makeTex(w, h, internalFormat, format, type, filter, wrap) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, w, h, 0, format, type, null);
    return t;
  }
  function makeFBO(tex) {
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (st !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error(`Framebuffer incomplete (0x${st.toString(16)})`);
    }
    return f;
  }
  var P = null;
  var vaoEmpty = null;
  function initGL() {
    vaoEmpty = gl.createVertexArray();
    gl.bindVertexArray(vaoEmpty);
    P = {
      init: makeProgram(FS_VERT, INIT_FRAG, "init"),
      agent: makeProgram(FS_VERT, AGENT_FRAG, "agent"),
      deposit: makeProgram(DEPOSIT_VERT, DEPOSIT_FRAG, "deposit"),
      field: makeProgram(FS_VERT, FIELD_FRAG, "field"),
      scene: makeProgram(FS_VERT, SCENE_FRAG, "scene"),
      spark: makeProgram(SPARK_VERT, SPARK_FRAG, "spark"),
      bright: makeProgram(FS_VERT, BRIGHT_FRAG, "bright"),
      down: makeProgram(FS_VERT, DOWN_FRAG, "down"),
      blur: makeProgram(FS_VERT, BLUR_FRAG, "blur"),
      composite: makeProgram(FS_VERT, COMPOSITE_FRAG, "composite")
    };
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  }
  function bindTex(unit, tex, loc) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (loc)
      gl.uniform1i(loc, unit);
  }
  function drawTri() {
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function computeSizes() {
    const cssW = Math.max(1, window.innerWidth);
    const cssH = Math.max(1, window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const aspect = cssW / cssH;
    let fh = Math.round(cssH * Math.min(dpr, 1.5));
    fh = clamp3(fh, 360, 1080);
    let fw = Math.round(fh * aspect);
    if (fw > 1920) {
      fw = 1920;
      fh = Math.round(fw / aspect);
    }
    fw = Math.max(320, fw);
    if (fw * fh > 1920 * 1080) {
      const s = Math.sqrt(1920 * 1080 / (fw * fh));
      fw = Math.round(fw * s);
      fh = Math.round(fh * s);
    }
    fw -= fw % 2;
    fh -= fh % 2;
    fw = Math.max(64, fw);
    fh = Math.max(64, fh);
    let rw = Math.round(cssW * dpr);
    let rh = Math.round(cssH * dpr);
    const maxPix = 2560 * 1440;
    if (rw * rh > maxPix) {
      const s = Math.sqrt(maxPix / (rw * rh));
      rw = Math.round(rw * s);
      rh = Math.round(rh * s);
    }
    rw = Math.max(2, rw);
    rh = Math.max(2, rh);
    return { cssW, cssH, aspect, fieldW: fw, fieldH: fh, renderW: rw, renderH: rh };
  }
  var S = computeSizes();
  var uScale = 1;
  var simRes = null;
  var renderRes = null;
  function destroyRenderResources() {
    if (!renderRes)
      return;
    const r = renderRes;
    for (const t of [r.sceneTex, ...r.levels.flatMap((l) => [l.texA, l.texB])])
      gl.deleteTexture(t);
    for (const f of [r.sceneFBO, ...r.levels.flatMap((l) => [l.fboA, l.fboB])])
      gl.deleteFramebuffer(f);
    renderRes = null;
  }
  function makeLevel(w, h) {
    const texA = makeTex(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR, gl.CLAMP_TO_EDGE);
    const texB = makeTex(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR, gl.CLAMP_TO_EDGE);
    return { w, h, texA, texB, fboA: makeFBO(texA), fboB: makeFBO(texB) };
  }
  function buildRenderResources() {
    destroyRenderResources();
    const rw = S.renderW, rh = S.renderH;
    const sceneTex = makeTex(rw, rh, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR, gl.CLAMP_TO_EDGE);
    const sceneFBO = makeFBO(sceneTex);
    const halfW = Math.max(1, Math.floor(rw / 2));
    const halfH = Math.max(1, Math.floor(rh / 2));
    const quartW = Math.max(1, Math.floor(halfW / 2));
    const quartH = Math.max(1, Math.floor(halfH / 2));
    const eighthW = Math.max(1, Math.floor(quartW / 2));
    const eighthH = Math.max(1, Math.floor(quartH / 2));
    const levels = [makeLevel(halfW, halfH), makeLevel(quartW, quartH), makeLevel(eighthW, eighthH)];
    renderRes = { sceneTex, sceneFBO, levels };
    canvas.width = rw;
    canvas.height = rh;
  }
  function destroySimResources() {
    if (!simRes)
      return;
    for (const t of [...simRes.chemTex, ...simRes.agentTex])
      gl.deleteTexture(t);
    for (const f of [...simRes.chemFBO, ...simRes.agentFBO])
      gl.deleteFramebuffer(f);
    simRes = null;
  }
  var worldSeed = Math.random() * 1e7 | 0;
  var simTime = 0;
  var uFrame = 0;
  function simCounts() {
    let rows;
    if (DBG_AGENTS > 0)
      rows = Math.floor(DBG_AGENTS / AGENT_W);
    else
      rows = AGENT_H;
    rows = clamp3(rows, 1, AGENT_H);
    return rows;
  }
  function buildSimResources() {
    destroySimResources();
    const fw = S.fieldW, fh = S.fieldH;
    const chemTex = [];
    const chemFBO = [];
    const agentTex = [];
    const agentFBO = [];
    for (let i = 0;i < 2; i++) {
      const ct = makeTex(fw, fh, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR, gl.REPEAT);
      chemTex.push(ct);
      chemFBO.push(makeFBO(ct));
      const at = makeTex(AGENT_W, AGENT_H, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST, gl.CLAMP_TO_EDGE);
      agentTex.push(at);
      agentFBO.push(makeFBO(at));
    }
    simRes = { chemTex, chemFBO, agentTex, agentFBO };
    uScale = fh / 1080;
    gl.bindVertexArray(vaoEmpty);
    gl.disable(gl.BLEND);
    gl.useProgram(P.init.p);
    gl.uniform2f(P.init.u("uFieldRes"), fw, fh);
    gl.uniform1f(P.init.u("uWarmSeed"), worldSeed % 997 + 1);
    for (let i = 0;i < 2; i++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, agentFBO[i]);
      gl.viewport(0, 0, AGENT_W, AGENT_H);
      drawTri();
    }
    gl.clearColor(0, 0, 0, 0);
    for (let i = 0;i < 2; i++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, chemFBO[i]);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  var chemCur = 0;
  var agentCur = 0;
  var activeRows = AGENT_H;
  var activeCount = MAX_AGENTS;
  var ZERO_BRUSH = {
    mode: 0,
    species: 0,
    strength: 0,
    ax: 0,
    ay: 0,
    bx: 0,
    by: 0,
    r: 1
  };
  function simStep(bs) {
    const fw = S.fieldW, fh = S.fieldH;
    const nAgent = 1 - agentCur;
    const nChem = 1 - chemCur;
    uFrame += 1;
    simTime += STEP;
    gl.bindFramebuffer(gl.FRAMEBUFFER, simRes.agentFBO[nAgent]);
    gl.viewport(0, 0, AGENT_W, activeRows);
    gl.disable(gl.BLEND);
    gl.useProgram(P.agent.p);
    bindTex(0, simRes.agentTex[agentCur], P.agent.u("uAgents"));
    bindTex(1, simRes.chemTex[chemCur], P.agent.u("uChem"));
    gl.uniform2f(P.agent.u("uFieldRes"), fw, fh);
    gl.uniform1f(P.agent.u("uScale"), uScale);
    gl.uniform1f(P.agent.u("uFrame"), uFrame);
    gl.uniform2f(P.agent.u("uBrushA"), bs.ax, bs.ay);
    gl.uniform2f(P.agent.u("uBrushB"), bs.bx, bs.by);
    gl.uniform1f(P.agent.u("uBrushR"), bs.r);
    gl.uniform1f(P.agent.u("uBrushStrength"), bs.strength);
    gl.uniform1f(P.agent.u("uBrushSpecies"), bs.species);
    gl.uniform1i(P.agent.u("uBrushMode"), bs.mode);
    drawTri();
    gl.bindFramebuffer(gl.FRAMEBUFFER, simRes.chemFBO[nChem]);
    gl.viewport(0, 0, fw, fh);
    gl.useProgram(P.field.p);
    bindTex(0, simRes.chemTex[chemCur], P.field.u("uChem"));
    gl.uniform2i(P.field.u("uFieldI"), fw, fh);
    gl.uniform1f(P.field.u("uScale"), uScale);
    gl.uniform1f(P.field.u("uTime"), simTime);
    gl.uniform2f(P.field.u("uBrushA"), bs.ax, bs.ay);
    gl.uniform2f(P.field.u("uBrushB"), bs.bx, bs.by);
    gl.uniform1f(P.field.u("uBrushR"), bs.r);
    gl.uniform1f(P.field.u("uBrushStrength"), bs.strength);
    gl.uniform1f(P.field.u("uBrushSpecies"), bs.species);
    gl.uniform1i(P.field.u("uBrushMode"), bs.mode);
    drawTri();
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(P.deposit.p);
    bindTex(0, simRes.agentTex[nAgent], P.deposit.u("uAgents"));
    gl.uniform2f(P.deposit.u("uFieldRes"), fw, fh);
    gl.uniform1f(P.deposit.u("uPointSize"), 2);
    gl.drawArrays(gl.POINTS, 0, activeCount);
    gl.disable(gl.BLEND);
    agentCur = nAgent;
    chemCur = nChem;
  }
  function prewarm(steps) {
    const prevTime = simTime;
    for (let i = 0;i < steps; i++)
      simStep(ZERO_BRUSH);
    simTime = prevTime + steps * STEP;
  }
  function setupWorld() {
    S = computeSizes();
    buildRenderResources();
    buildSimResources();
    activeRows = simCounts();
    activeCount = activeRows * AGENT_W;
    slime.activeRows = activeRows;
    slime.agents = activeCount;
    slime.field = [S.fieldW, S.fieldH];
    slime.render = [S.renderW, S.renderH];
    const warm = DBG_WARM !== null && Number.isFinite(DBG_WARM) ? clamp3(DBG_WARM, 0, 2000) : 420;
    slime.warmSteps = warm;
    simTime = 0;
    uFrame = 0;
    chemCur = 0;
    agentCur = 0;
    prewarm(warm);
    resetRenderPassState();
    updateBrushAccent();
    if (P) {}
  }
  function resetRenderPassState() {}
  function renderPass(targetFbo, w, h, prog) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, targetFbo);
    gl.viewport(0, 0, w, h);
    gl.useProgram(prog.p);
  }
  function blurLevel(lv, srcTex) {
    renderPass(lv.fboB, lv.w, lv.h, P.blur);
    bindTex(0, srcTex, P.blur.u("uTex"));
    gl.uniform2f(P.blur.u("uDir"), 1 / lv.w, 0);
    drawTri();
    renderPass(lv.fboA, lv.w, lv.h, P.blur);
    bindTex(0, lv.texB, P.blur.u("uTex"));
    gl.uniform2f(P.blur.u("uDir"), 0, 1 / lv.h);
    drawTri();
    renderPass(lv.fboB, lv.w, lv.h, P.blur);
    bindTex(0, lv.texA, P.blur.u("uTex"));
    gl.uniform2f(P.blur.u("uDir"), 1.7 / lv.w, 0);
    drawTri();
    renderPass(lv.fboA, lv.w, lv.h, P.blur);
    bindTex(0, lv.texB, P.blur.u("uTex"));
    gl.uniform2f(P.blur.u("uDir"), 0, 1.7 / lv.h);
    drawTri();
  }
  function render(nowSec) {
    const rw = S.renderW, rh = S.renderH;
    const rr = renderRes;
    const fw = S.fieldW, fh = S.fieldH;
    gl.bindVertexArray(vaoEmpty);
    gl.disable(gl.BLEND);
    renderPass(rr.sceneFBO, rw, rh, P.scene);
    bindTex(0, simRes.chemTex[chemCur], P.scene.u("uChem"));
    gl.uniform2f(P.scene.u("uRes"), rw, rh);
    gl.uniform1f(P.scene.u("uTime"), nowSec);
    drawTri();
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(P.spark.p);
    bindTex(0, simRes.agentTex[agentCur], P.spark.u("uAgents"));
    gl.uniform2f(P.spark.u("uFieldRes"), fw, fh);
    const sparkScale = clamp3(rh / 1080, 0.55, 1.7);
    gl.uniform1f(P.spark.u("uPointSize"), 1.65 * sparkScale);
    gl.drawArrays(gl.POINTS, 0, activeCount);
    gl.disable(gl.BLEND);
    const l0 = rr.levels[0];
    const l1 = rr.levels[1];
    const l2 = rr.levels[2];
    renderPass(l0.fboA, l0.w, l0.h, P.bright);
    bindTex(0, rr.sceneTex, P.bright.u("uTex"));
    gl.uniform2f(P.bright.u("uSrcTexel"), 1 / rw, 1 / rh);
    drawTri();
    blurLevel(l0, l0.texA);
    renderPass(l1.fboA, l1.w, l1.h, P.down);
    bindTex(0, l0.texA, P.down.u("uTex"));
    gl.uniform2f(P.down.u("uSrcTexel"), 1 / l0.w, 1 / l0.h);
    drawTri();
    blurLevel(l1, l1.texA);
    renderPass(l2.fboA, l2.w, l2.h, P.down);
    bindTex(0, l1.texA, P.down.u("uTex"));
    gl.uniform2f(P.down.u("uSrcTexel"), 1 / l1.w, 1 / l1.h);
    drawTri();
    blurLevel(l2, l2.texA);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, rw, rh);
    gl.useProgram(P.composite.p);
    bindTex(0, rr.sceneTex, P.composite.u("uScene"));
    bindTex(1, l0.texA, P.composite.u("uBloom1"));
    bindTex(2, l1.texA, P.composite.u("uBloom2"));
    bindTex(3, l2.texA, P.composite.u("uBloom3"));
    gl.uniform2f(P.composite.u("uRes"), rw, rh);
    gl.uniform1f(P.composite.u("uTime"), nowSec);
    gl.uniform1f(P.composite.u("uExposure"), 1.08);
    drawTri();
  }
  var MODE_NUM = { feed: 1, cut: 2, seed: 3 };
  var BRUSH_CSS = { feed: 64, cut: 52, seed: 58 };
  var ACCENT = {
    feed: "255, 214, 150",
    cut: "158, 224, 255",
    seed: ["60, 230, 255", "255, 82, 142", "255, 186, 72"]
  };
  var brush = {
    mode: "feed",
    species: 0,
    pointerDown: false,
    activeId: null,
    holdUntil: 0,
    hovering: false,
    cssX: window.innerWidth * 0.5,
    cssY: window.innerHeight * 0.5,
    fx: 0,
    fy: 0,
    fax: 0,
    fay: 0
  };
  function cssToField(x, y) {
    return {
      x: x / S.cssW * S.fieldW,
      y: (1 - y / S.cssH) * S.fieldH
    };
  }
  function viewRadiusScale() {
    return clamp3(Math.min(S.cssH / 1080, S.cssW / 1600), 0.68, 1);
  }
  function currentBrushCssRadius(mode) {
    return BRUSH_CSS[mode] * viewRadiusScale();
  }
  function currentBrushFieldRadius(mode) {
    return currentBrushCssRadius(mode) * (S.fieldH / S.cssH);
  }
  function setMode(mode, species) {
    if (FILM)
      return;
    if (mode === "seed" && species !== undefined) {
      brush.species = (species % 3 + 3) % 3;
      brush.mode = "seed";
    } else if (mode === "feed" || mode === "cut") {
      brush.mode = mode;
    } else if (mode === "seed") {
      brush.mode = "seed";
    }
    updateBrushAccent();
    body.classList.add("touched");
    const sound = ensureAudio();
    if (sound === false)
      return;
    if (brush.mode === "seed")
      audio.seed(audio.now(), brush.species, 0);
    else if (brush.mode === "feed")
      audio.feed(audio.now(), 0);
    else
      audio.cut(audio.now(), 0);
  }
  function updateBrushAccent() {
    body.classList.remove("mode-feed", "mode-cut", "mode-seed");
    body.classList.add("mode-" + brush.mode);
    let accent = ACCENT.feed;
    if (brush.mode === "cut")
      accent = ACCENT.cut;
    else if (brush.mode === "seed")
      accent = ACCENT.seed[brush.species];
    document.documentElement.style.setProperty("--accent", accent);
    slime.mode = brush.mode;
    slime.seedSpecies = brush.species;
    if (dockEl) {
      dockEl.querySelectorAll("button.mode").forEach((b) => {
        b.classList.toggle("active", b.dataset.mode === brush.mode);
      });
      dockEl.querySelectorAll("button.seed").forEach((b) => {
        b.classList.toggle("active", brush.mode === "seed" && parseInt(b.dataset.species, 10) === brush.species);
      });
    }
  }
  function pulseRing() {
    if (!brushEl)
      return;
    brushEl.classList.remove("pulse");
    brushEl.offsetWidth;
    brushEl.classList.add("pulse");
  }
  var audio = new Sonic({ film: FILM });
  var musicStarted = false;
  var muted = false;
  function ensureAudio() {
    if (muted)
      return false;
    audio.film = FILM;
    audio.ensure().then((ok) => {
      slime.audio = audio.ctx ? audio.ctx.state : "off";
      if (ok)
        musicStarted = true;
    }).catch(() => {});
    return slime.audio === "muted" ? false : true;
  }
  function toggleMute() {
    muted = !muted;
    audio.setMuted(muted);
    body.classList.toggle("muted", muted);
    slime.audio = muted ? "muted" : audio.ctx ? audio.ctx.state : "off";
    if (!muted)
      ensureAudio();
  }
  function resetWorld() {
    worldSeed = Math.random() * 1e7 | 0;
    setupWorld();
    render(performance.now() / 1000);
  }
  function togglePause() {
    if (FILM)
      return;
    slime.paused = !slime.paused;
    body.classList.toggle("is-paused", slime.paused);
  }
  var nextBrushSound = 0;
  function triggerBrushSound(force = false) {
    if (FILM || !audio.ready() || audio.muted)
      return;
    const t = performance.now();
    if (!force && t < nextBrushSound)
      return;
    const pan = clamp3((brush.cssX / S.cssW - 0.5) * 1.1, -0.8, 0.8);
    if (brush.mode === "feed")
      audio.feed(audio.now(), pan);
    else if (brush.mode === "cut")
      audio.cut(audio.now(), pan);
    else
      audio.seed(audio.now(), brush.species, pan);
    nextBrushSound = t + (brush.mode === "feed" ? 620 : brush.mode === "cut" ? 1150 : 600);
  }
  function markTouched() {
    body.classList.add("touched");
    if (dockEl)
      dockEl.classList.add("active");
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (FILM || slime.error)
      return;
    ensureAudio();
    if (e.pointerType === "mouse" && e.button !== 0)
      return;
    if (brush.activeId !== null)
      return;
    brush.activeId = e.pointerId;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {}
    markTouched();
    brush.hovering = true;
    brush.cssX = e.clientX;
    brush.cssY = e.clientY;
    const p = cssToField(e.clientX, e.clientY);
    brush.fx = p.x;
    brush.fy = p.y;
    brush.fax = p.x;
    brush.fay = p.y;
    brush.pointerDown = true;
    brush.holdUntil = performance.now() + 170;
    pulseRing();
    triggerBrushSound(true);
    e.preventDefault();
  });
  canvas.addEventListener("pointermove", (e) => {
    if (FILM || slime.error)
      return;
    if (e.pointerType === "mouse") {
      body.classList.add("cursor-active");
      brush.hovering = true;
    }
    if (brush.activeId !== null && e.pointerId === brush.activeId) {
      brush.cssX = e.clientX;
      brush.cssY = e.clientY;
      const p = cssToField(e.clientX, e.clientY);
      brush.fx = p.x;
      brush.fy = p.y;
      if (e.cancelable)
        e.preventDefault();
    } else if (brush.activeId === null) {
      brush.cssX = e.clientX;
      brush.cssY = e.clientY;
    }
  });
  function endPointer(e) {
    if (FILM)
      return;
    if (brush.activeId !== null && e.pointerId === brush.activeId) {
      brush.pointerDown = false;
      brush.activeId = null;
      brush.holdUntil = Math.max(brush.holdUntil, performance.now() + 110);
      brush.fax = brush.fx;
      brush.fay = brush.fy;
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {}
      if (e.pointerType !== "mouse") {
        brush.hovering = false;
        body.classList.remove("cursor-active");
      }
    }
  }
  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);
  canvas.addEventListener("lostpointercapture", (e) => {
    if (brush.activeId === e.pointerId) {
      brush.pointerDown = false;
      brush.activeId = null;
      brush.holdUntil = Math.max(brush.holdUntil, performance.now() + 90);
    }
  });
  canvas.addEventListener("pointerleave", () => {
    if (brush.activeId === null) {
      brush.hovering = false;
      body.classList.remove("cursor-active");
    }
  });
  canvas.addEventListener("pointerenter", (e) => {
    if (FILM)
      return;
    if (e.pointerType === "mouse") {
      brush.hovering = true;
      body.classList.add("cursor-active");
    }
  });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  if (dockEl) {
    dockEl.querySelectorAll("button.mode").forEach((b) => {
      b.addEventListener("click", () => {
        setMode(b.dataset.mode);
        markTouched();
      });
    });
    dockEl.querySelectorAll("button.seed").forEach((b) => {
      b.addEventListener("click", () => {
        setMode("seed", parseInt(b.dataset.species, 10));
        markTouched();
      });
    });
    dockEl.addEventListener("pointerenter", () => markTouched());
  }
  if (soundBtn) {
    soundBtn.addEventListener("click", () => {
      toggleMute();
      markTouched();
    });
  }
  window.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey)
      return;
    ensureAudio();
    if (FILM)
      return;
    const k = e.key;
    if (k === "1") {
      setMode("feed");
      markTouched();
    } else if (k === "2") {
      setMode("cut");
      markTouched();
    } else if (k === "3") {
      setMode("seed", 0);
      markTouched();
    } else if (k === "4") {
      setMode("seed", 1);
      markTouched();
    } else if (k === "5") {
      setMode("seed", 2);
      markTouched();
    } else if (k === "q" || k === "Q") {
      setMode("seed", (brush.species + 1) % 3);
      markTouched();
    } else if (k === " ") {
      e.preventDefault();
      togglePause();
    } else if (k === "r" || k === "R") {
      markTouched();
      resetWorld();
    } else if (k === "m" || k === "M") {
      toggleMute();
      markTouched();
    } else if (k === "h" || k === "H") {
      body.classList.toggle("ui-hidden");
    } else if (k === "f" || k === "F") {
      if (document.fullscreenElement)
        document.exitFullscreen().catch(() => {});
      else if (document.documentElement.requestFullscreen)
        document.documentElement.requestFullscreen().catch(() => {});
    }
  });
  if (FILM) {
    const nudge = () => {
      slime.audio = audio.ctx ? audio.ctx.state : "off";
      if (!muted && audio.ctx && audio.ctx.state === "suspended") {
        audio.ensure();
      } else if (!audio.ctx) {
        audio.ensure();
      }
    };
    audio.ensure().then(() => {
      slime.audio = audio.ctx ? audio.ctx.state : "off";
    }).catch(() => {});
    window.addEventListener("pointerdown", nudge, true);
    window.addEventListener("keydown", nudge, true);
    window.addEventListener("touchstart", nudge, true);
    setInterval(nudge, 450);
  } else {
    const firstGesture = () => {
      ensureAudio();
    };
    window.addEventListener("pointerdown", firstGesture, true);
    window.addEventListener("keydown", firstGesture, true);
    window.addEventListener("touchstart", firstGesture, true);
  }
  var resizeTimer = 0;
  function handleResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const oldS = S;
      const newS = computeSizes();
      const sameField = Math.abs(newS.fieldW - oldS.fieldW) < 2 && Math.abs(newS.fieldH - oldS.fieldH) < 2;
      S = newS;
      if (sameField) {
        buildRenderResources();
        slime.render = [S.renderW, S.renderH];
      } else {
        setupWorld();
      }
      render(performance.now() / 1000);
    }, 160);
  }
  window.addEventListener("resize", handleResize);
  window.addEventListener("orientationchange", handleResize);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && FILM) {
      slime.audio = audio.ctx ? audio.ctx.state : "off";
      audio.ensure().catch(() => {});
    }
  });
  var film = null;
  var filmCtx = {
    audio,
    onStroke: (s, pos) => {
      pulseRing();
      updateBrushAccent();
    }
  };
  if (FILM) {
    film = new Film(filmCtx);
    film.timeScale = Number.isFinite(DBG_SPEED) && DBG_SPEED > 0 ? DBG_SPEED : 1;
  }
  var running = true;
  var lastFrame = 0;
  var acc = 0;
  var emaDt = 1 / 60;
  var fpsFrames = 0;
  var fpsTime = 0;
  var adaptStart = 0;
  var slowTime = 0;
  var highlightTimer = 0;
  var currentSeed = 0;
  var pausedFrames = 0;
  var lastTick = 0;
  function frame(now) {
    if (!running)
      return;
    requestAnimationFrame(frame);
    if (slime.error)
      return;
    if (now - lastTick < 13)
      return;
    lastTick = now;
    if (!lastFrame)
      lastFrame = now;
    let dt = (now - lastFrame) / 1000;
    lastFrame = now;
    if (!(dt > 0))
      dt = STEP;
    dt = Math.min(dt, 0.1);
    emaDt = emaDt * 0.93 + dt * 0.07;
    fpsFrames++;
    fpsTime += dt;
    if (fpsTime >= 0.5) {
      slime.fps = Math.round(fpsFrames / fpsTime);
      slime.frameMs = Math.round(emaDt * 1000 * 100) / 100;
      fpsFrames = 0;
      fpsTime = 0;
    }
    let bs = { mode: 0, species: 0, strength: 0, ax: 0, ay: 0, bx: 0, by: 0, r: 1 };
    let ringActive = false;
    let ringHover = false;
    let ringX = brush.cssX;
    let ringY = brush.cssY;
    let ringR = currentBrushCssRadius(brush.mode);
    let filmOut = null;
    let filmT = 0;
    if (FILM && film && !slime.paused) {
      filmOut = film.update(dt);
      filmT = filmOut.t;
      slime.filmT = Math.round(filmT * 100) / 100;
      if (filmOut.active) {
        const [px, py] = filmOut.pos;
        const [pvx, pvy] = filmOut.prev;
        const fw = S.fieldW, fh = S.fieldH;
        bs.mode = filmOut.mode;
        bs.species = filmOut.species;
        bs.strength = 1;
        bs.ax = pvx / 1920 * fw;
        bs.ay = (1 - pvy / 1080) * fh;
        bs.bx = px / 1920 * fw;
        bs.by = (1 - py / 1080) * fh;
        bs.r = filmOut.radius * (fh / 1080);
        ringActive = true;
        ringX = px / 1920 * S.cssW;
        ringY = py / 1080 * S.cssH;
        ringR = filmOut.radius * (S.cssH / 1080);
        brush.mode = filmOut.mode === 1 ? "feed" : filmOut.mode === 2 ? "cut" : "seed";
        if (filmOut.mode === 3)
          brush.species = filmOut.species;
        slime.mode = brush.mode;
        currentSeed = filmOut.species;
        if (filmOut.strokeId !== undefined)
          updateFilmAccent(brush.mode, filmOut.species);
      }
    } else {
      const active = brush.pointerDown || now < brush.holdUntil;
      if (active) {
        bs.mode = MODE_NUM[brush.mode];
        bs.species = brush.species;
        bs.strength = 1;
        bs.ax = brush.fax;
        bs.ay = brush.fay;
        bs.bx = brush.fx;
        bs.by = brush.fy;
        bs.r = currentBrushFieldRadius(brush.mode);
        ringActive = true;
      }
      ringHover = brush.hovering && !active && !FILM;
      if (FILM)
        ringActive = false;
    }
    if (!slime.paused) {
      acc += dt;
      let steps = 0;
      while (acc >= STEP && steps < 2) {
        simStep(bs);
        acc -= STEP;
        steps++;
      }
      if (steps > 0) {
        if (!FILM && (brush.pointerDown || now < brush.holdUntil)) {
          brush.fax = brush.fx;
          brush.fay = brush.fy;
        }
        if (acc > STEP * 2.5)
          acc = 0;
      }
      if (!FILM && (brush.pointerDown || now < brush.holdUntil)) {
        triggerBrushSound(false);
      }
    }
    if (!slime.paused || pausedFrames < 2)
      render(now / 1000);
    pausedFrames = slime.paused ? pausedFrames + 1 : 0;
    if (brushEl) {
      const idle = !(ringActive || ringHover);
      brushEl.classList.toggle("idle", idle);
      brushEl.classList.toggle("hover", ringHover);
      const d = Math.round(ringR * 2 * 10) / 10;
      if (highlightTimer !== d) {
        highlightTimer = d;
        brushEl.style.width = d + "px";
        brushEl.style.height = d + "px";
        brushEl.style.marginLeft = -ringR + "px";
        brushEl.style.marginTop = -ringR + "px";
      }
      brushEl.style.transform = `translate3d(${ringX.toFixed(1)}px, ${ringY.toFixed(1)}px, 0)`;
    }
    if (FILM) {
      const target = filmOut ? filmOut.intensity : 0.3;
      audio.update(dt, true, filmT, target);
    } else {
      audio.update(dt, false, now / 1000, 0.26);
    }
    if (musicStarted || FILM) {
      slime.rms = Math.round(audio.measure() * 1e4) / 1e4;
      slime.audio = audio.ctx ? audio.ctx.state : "off";
    }
    if (!DBG_AGENTS && slime.ready && !FILM) {
      if (now > adaptStart + 2600) {
        if (emaDt > 1 / 47)
          slowTime += dt;
        else
          slowTime = Math.max(0, slowTime - dt * 1.5);
        if (slowTime > 2.2 && activeRows > 160) {
          const nextRows = Math.max(160, Math.floor(activeRows * 0.75));
          if (nextRows < activeRows) {
            activeRows = nextRows;
            activeCount = activeRows * AGENT_W;
            slime.agents = activeCount;
            slime.activeRows = activeRows;
            slime.adaptiveDrops++;
            slowTime = 0;
            adaptStart = now;
          }
        }
      }
    }
  }
  function updateFilmAccent(mode, species) {
    let accent = ACCENT.feed;
    if (mode === "cut")
      accent = ACCENT.cut;
    else if (mode === "seed")
      accent = ACCENT.seed[species];
    document.documentElement.style.setProperty("--accent", accent);
  }
  function boot() {
    running = true;
    try {
      S = computeSizes();
      initGL();
      worldSeed = Math.random() * 1e7 | 0;
      setupWorld();
      slime.ready = true;
      slime.error = null;
      lastFrame = 0;
      acc = 0;
      adaptStart = performance.now();
      slowTime = 0;
      slime.agents = activeCount;
      slime.species = 3;
      updateBrushAccent();
      render(performance.now() / 1000);
    } catch (err) {
      running = false;
      fatal(String(err && err.message ? err.message : err));
      return;
    }
    if (FILM) {
      audio.ensure().then(() => {
        slime.audio = audio.ctx ? audio.ctx.state : "off";
      }).catch(() => {});
    }
    requestAnimationFrame(frame);
  }
  boot();
  setTimeout(() => {
    if (!body.classList.contains("touched"))
      body.classList.add("hint-hidden");
  }, 16000);
})();
