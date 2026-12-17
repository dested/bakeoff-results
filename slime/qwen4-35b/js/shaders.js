const HASH = `
float hash11(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
vec2 hash22(vec2 p) {
  return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453);
}
float speciesOf(vec2 fc) {
  float h = hash12(fc + vec2(0.17, 0.83));
  return h < 0.33333 ? 0.0 : (h < 0.66667 ? 1.0 : 2.0);
}
`;

export const VS_QUAD = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

export const FS_INIT = `#version 300 es
precision highp float;
${HASH}
uniform vec2 uWorld;
uniform vec2 uColonies[3];
layout(location = 0) out vec4 oPos;
layout(location = 1) out vec4 oMeta;
void main() {
  vec2 fc = gl_FragCoord.xy;
  float sp = speciesOf(fc);
  vec2 c = uColonies[0];
  if (sp > 0.5 && sp < 1.5) c = uColonies[1];
  if (sp > 1.5) c = uColonies[2];
  vec2 r = hash22(fc + vec2(11.3, 7.7));
  float a = r.x * 6.2831853;
  float rad = sqrt(r.y) * 70.0;
  vec2 pos = mod(c + vec2(cos(a), sin(a)) * rad, uWorld);
  float ang = hash12(fc + vec2(3.1, 9.4)) * 6.2831853;
  float seedA = hash12(fc * 1.7 + vec2(5.2, 1.3));
  float seedB = hash12(fc * 2.3 + vec2(9.7, 4.1));
  float age = hash12(fc + vec2(6.6, 2.2)) * 18.0;
  oPos = vec4(pos, ang, sp);
  oMeta = vec4(age, 0.0, seedA, seedB);
}`;

export const FS_UPDATE = `#version 300 es
precision highp float;
${HASH}
uniform sampler2D uStatePos;
uniform sampler2D uStateMeta;
uniform sampler2D uTrail;
uniform vec2 uWorld;
uniform float uTime;
uniform float uDt;
uniform float uWarpSpecies;
uniform vec2 uWarpPos;
uniform float uWarpFrac;
uniform float uWarpSalt;
uniform float uWarpSpread;
uniform vec2 uStirPos;
uniform float uStirR;
uniform float uStirS;
uniform float uStirSalt;
layout(location = 0) out vec4 oPos;
layout(location = 1) out vec4 oMeta;

vec2 rot2(vec2 v, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec2(v.x * c - v.y * s, v.x * s + v.y * c);
}

void main() {
  vec2 fc = gl_FragCoord.xy;
  ivec2 tc = ivec2(fc);
  vec4 sP = texelFetch(uStatePos, tc, 0);
  vec4 sM = texelFetch(uStateMeta, tc, 0);
  vec2 pos = sP.xy;
  float ang = sP.z;
  float sp = sP.w;
  float age = sM.x;
  float seedA = sM.z;
  float seedB = sM.w;

  vec3 wS;
  float speed;
  float sensorD;
  float sensorA;
  float turnGain;
  float wanderAmp;
  float lifeBase;
  if (sp < 0.5) {
    wS = vec3(1.00, -0.35, 0.40);
    speed = 52.0; sensorD = 14.0; sensorA = 0.52; turnGain = 11.0; wanderAmp = 0.06; lifeBase = 120.0;
  } else if (sp < 1.5) {
    wS = vec3(1.30, -0.70, 0.50);
    speed = 96.0; sensorD = 19.0; sensorA = 0.42; turnGain = 13.0; wanderAmp = 0.05; lifeBase = 60.0;
  } else {
    wS = vec3(0.25, -0.55, 0.05);
    speed = 30.0; sensorD = 10.0; sensorA = 0.85; turnGain = 5.0; wanderAmp = 0.15; lifeBase = 90.0;
  }

  if (uWarpSpecies >= 0.0 && abs(sp - uWarpSpecies) < 0.5) {
    float sel = hash12(fc + vec2(uWarpSalt * 13.7, uWarpSalt * 7.3));
    if (sel < uWarpFrac) {
      vec2 r = hash22(fc + vec2(uWarpSalt * 3.1, uWarpSalt * 9.7));
      float a2 = r.x * 6.2831853;
      float rr = sqrt(r.y) * uWarpSpread;
      pos = mod(uWarpPos + vec2(cos(a2), sin(a2)) * rr, uWorld);
      ang = a2 + (r.y - 0.5) * 1.4;
      age = 0.0;
    }
  }

  if (uStirS > 0.0) {
    vec2 d = pos - uStirPos;
    d -= uWorld * floor(d / uWorld + 0.5);
    float dist = length(d);
    if (dist < uStirR && dist > 0.0001) {
      float f = 1.0 - dist / uStirR;
      pos = mod(pos + (d / dist) * uStirS * f * f, uWorld);
      ang += (hash12(fc + uStirSalt) - 0.5) * 2.2 * f;
    }
  }

  vec2 dir = vec2(cos(ang), sin(ang));
  vec2 pL = pos + rot2(dir, -sensorA) * sensorD;
  vec2 pR = pos + rot2(dir, sensorA) * sensorD;
  vec4 tC = texture(uTrail, pos / uWorld);
  vec4 tL = texture(uTrail, pL / uWorld);
  vec4 tR = texture(uTrail, pR / uWorld);
  float sC = dot(tC.rgb, wS);
  float sL = dot(tL.rgb, wS);
  float sR = dot(tR.rgb, wS);

  float w1 = sin(uTime * (0.7 + seedA * 1.3) + seedB * 31.0);
  float w2 = sin(uTime * (1.9 + seedB * 2.7) + seedA * 47.0);
  float turn = (sR - sL) * turnGain + (w1 + 0.5 * w2) * wanderAmp;
  ang += turn * uDt;

  dir = vec2(cos(ang), sin(ang));
  float breath = 1.0 + 0.10 * sin(uTime * 0.45 + 1.7);
  float spd = speed * breath * (0.85 + 0.30 * fract(seedA * 7.13));
  pos = mod(pos + dir * spd * uDt, uWorld);

  age += uDt;
  float life = lifeBase * (0.6 + 0.8 * fract(seedA * 3.71));
  if (age > life) {
    float tb = floor(uTime * 3.0);
    pos = hash22(fc + vec2(tb * 0.731, tb * 1.317 + 4.1)) * uWorld;
    ang = hash12(fc + vec2(tb * 1.77, 9.3)) * 6.2831853;
    age = 0.0;
  }

  oPos = vec4(pos, ang, sp);
  oMeta = vec4(age, 0.0, seedA, seedB);
}`;

export const FS_TRAIL = `#version 300 es
precision highp float;
uniform sampler2D uTrail;
uniform vec2 uTexel;
uniform vec2 uWorld;
uniform float uDt;
uniform int uFoodN;
uniform vec4 uFood[8];
uniform int uCutN;
uniform vec4 uCut[8];
out vec4 o;

float torusDist(vec2 a, vec2 b, vec2 size) {
  vec2 d = abs(a - b);
  d = min(d, size - d);
  return length(d);
}

vec4 blur3(vec2 uv) {
  vec4 c = texture(uTrail, uv) * 0.40;
  c += (texture(uTrail, uv + vec2(uTexel.x, 0.0)) + texture(uTrail, uv - vec2(uTexel.x, 0.0))
      + texture(uTrail, uv + vec2(0.0, uTexel.y)) + texture(uTrail, uv - vec2(0.0, uTexel.y))) * 0.105;
  c += (texture(uTrail, uv + uTexel) + texture(uTrail, uv - uTexel)
      + texture(uTrail, uv + vec2(uTexel.x, -uTexel.y)) + texture(uTrail, uv + vec2(-uTexel.x, uTexel.y))) * 0.045;
  return c;
}

void main() {
  vec2 uv = gl_FragCoord.xy * uTexel;
  vec4 c = blur3(uv);
  vec2 wp = uv * uWorld;
  c *= vec4(exp(-uDt / 6.0), exp(-uDt / 3.5), exp(-uDt / 8.0), exp(-uDt / 0.45));
  float er = clamp(c.a * 2.0, 0.0, 0.80);
  c.rgb *= vec3(1.0 - er, 1.0, 1.0 - er * 0.45);
  for (int i = 0; i < 8; i++) {
    if (i >= uFoodN) break;
    vec4 f = uFood[i];
    float d = torusDist(wp, f.xy, uWorld);
    float q = d / max(f.z, 0.001);
    c.b += f.w * exp(-q * q * 3.0);
  }
  for (int i = 0; i < 8; i++) {
    if (i >= uCutN) break;
    vec4 k = uCut[i];
    float d = torusDist(wp, k.xy, uWorld);
    float q = d / max(k.z, 0.001);
    c *= 1.0 - 0.95 * exp(-q * q * 3.0);
  }
  c.rgb = c.rgb / (1.0 + c.rgb * 0.08);
  c.b = c.b / (1.0 + c.b * 0.08);
  o = c;
}`;

export const FS_TRAILDRAW = `#version 300 es
precision highp float;
uniform sampler2D uTrail;
in vec2 vUv;
out vec4 o;
void main() {
  vec4 t = texture(uTrail, vUv);
  vec3 c = vec3(0.0);
  c += t.r * vec3(1.00, 0.70, 0.22) * 1.55;
  c += t.g * vec3(0.40, 0.85, 1.00) * 1.40;
  c += t.b * vec3(1.00, 0.42, 0.72) * 1.25;
  c = c / (1.0 + c * 0.22);
  c = pow(c, vec3(1.28));
  o = vec4(c, 1.0);
}`;

export const VS_POINTS = `#version 300 es
precision highp float;
uniform sampler2D uStatePos;
uniform float uActive;
uniform vec2 uWorld;
uniform float uPointScale;
uniform float uPointSize;
out float vSpecies;
out float vSeed;
void main() {
  int i = gl_VertexID;
  int a = int(uActive);
  int x = i % a;
  int y = i / a;
  vec4 s = texelFetch(uStatePos, ivec2(x, y), 0);
  gl_Position = vec4(s.xy / uWorld * 2.0 - 1.0, 0.0, 1.0);
  float sz = uPointSize;
  if (s.w > 0.5 && s.w < 1.5) sz *= 0.85;
  else if (s.w > 1.5) sz *= 1.5;
  gl_PointSize = max(1.0, sz * uPointScale);
  vSpecies = s.w;
  vSeed = fract(sin(float(i) * 12.9898) * 43758.5453);
}`;

export const FS_DEPOSIT = `#version 300 es
precision highp float;
in float vSpecies;
uniform vec3 uDep;
uniform float uEro;
out vec4 o;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(p, p);
  if (r2 > 1.0) discard;
  float fall = exp(-r2 * 2.2);
  vec4 c = vec4(0.0);
  if (vSpecies < 0.5) c = vec4(uDep.x * fall, 0.0, 0.0, 0.0);
  else if (vSpecies < 1.5) c = vec4(0.0, uDep.y * fall, 0.0, uEro * fall);
  else c = vec4(0.0, 0.0, uDep.z * fall, 0.0);
  o = c;
}`;

export const FS_AGENT = `#version 300 es
precision highp float;
in float vSpecies;
in float vSeed;
uniform float uTime;
uniform float uIntensity;
uniform vec3 uColA;
uniform vec3 uColB;
uniform vec3 uColC;
out vec4 o;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(p, p);
  if (r2 > 1.0) discard;
  float fall = exp(-r2 * 2.4);
  vec3 col = uColA;
  if (vSpecies > 0.5 && vSpecies < 1.5) col = uColB;
  else if (vSpecies > 1.5) col = uColC;
  float shimmer = 0.78 + 0.30 * sin(uTime * (2.0 + vSeed * 6.0) + vSeed * 43.0);
  o = vec4(col * (uIntensity * fall * shimmer), 1.0);
}`;

export const FS_DOWN = `#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform vec2 uSrcTexel;
uniform vec2 uStride;
in vec2 vUv;
out vec4 o;
void main() {
  vec2 e = uSrcTexel * uStride;
  vec3 c = texture(uSrc, vUv).rgb * 0.25;
  c += (texture(uSrc, vUv + vec2(e.x, 0.0)).rgb + texture(uSrc, vUv - vec2(e.x, 0.0)).rgb
      + texture(uSrc, vUv + vec2(0.0, e.y)).rgb + texture(uSrc, vUv - vec2(0.0, e.y)).rgb) * 0.125;
  c += (texture(uSrc, vUv + e).rgb + texture(uSrc, vUv - e).rgb
      + texture(uSrc, vUv + vec2(e.x, -e.y)).rgb + texture(uSrc, vUv + vec2(-e.x, e.y)).rgb) * 0.0625;
  o = vec4(c, 1.0);
}`;

export const FS_COMP = `#version 300 es
precision highp float;
${HASH}
uniform sampler2D uScene;
uniform sampler2D uB1;
uniform sampler2D uB2;
uniform vec2 uRes;
uniform float uTime;
uniform float uFade;
in vec2 vUv;
out vec4 o;
void main() {
  vec3 sc = texture(uScene, vUv).rgb;
  vec3 b1 = texture(uB1, vUv).rgb;
  vec3 b2 = texture(uB2, vUv).rgb;
  vec3 col = sc + b1 * 0.55 + b2 * 0.50;
  vec2 q = vUv - 0.5;
  float r = length(q * vec2(1.0, 0.92));
  vec3 bg = mix(vec3(0.014, 0.018, 0.034), vec3(0.002, 0.003, 0.008), smoothstep(0.05, 0.72, r));
  col += bg;
  col *= 1.0 - 0.38 * smoothstep(0.42, 0.95, r);
  col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.56) + 0.14);
  col = clamp(col, 0.0, 1.0);
  float l = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(l), col, 1.12);
  col += (hash12(vUv * uRes + fract(uTime) * 137.0) - 0.5) * 0.014;
  col *= uFade;
  o = vec4(col, 1.0);
}`;