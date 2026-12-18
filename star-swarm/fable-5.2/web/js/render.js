// MURMUR renderer — WebGL2, zero dependencies.
// A living star chart at night: motes drawn as instanced streaks of light, lantern stars with
// hairline instrument rings, glitter where units cancel, soft trails and a restrained bloom.
//
// API:
//   const R = createRenderer(canvas)
//   R.resize(pixelW, pixelH)
//   R.setView(scale, offX, offY, rotated)
//   R.ingest(sim)            after every sim tick (reads sim.kills / sim.events)
//   R.frame(sim, tau, now)   every animation frame
//   R.reset()
//   R.setQuality(0|1)
import { SIDE_RGB, NEUTRAL_RGB, BG_HEX, hexToRgb } from './palette.js';

const SPARK_N = 16384;      // spark pool (ring buffer)
const SPARK_STRIDE = 8;     // x, y, vx, vy, birth, life, colourIndex, seed
const RING_N = 64;          // shockwave pool
const RING_STRIDE = 12;     // x, y, r0, r1, birth, life, gain, widthPx, r, g, b, ease
const STAR_STRIDE = 20;
const MAX_STARS = 128;
const MAX_SPAWN_PER_FRAME = 3200; // sparks accepted between two frames (fast-forward guard)
const TAU = Math.PI * 2;

const VS_FULL = `#version 300 es
precision highp float;
out vec2 vUv;
void main(){
  vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const FS_COPY = `#version 300 es
precision highp float;
uniform sampler2D uTex;
in vec2 vUv; out vec4 o;
void main(){ o = vec4(texture(uTex, vUv).rgb, 1.0); }`;

const FS_FADE = `#version 300 es
precision highp float;
uniform sampler2D uTex; uniform float uFade; uniform float uSub;
in vec2 vUv; out vec4 o;
void main(){ o = vec4(max(texture(uTex, vUv).rgb * uFade - uSub, 0.0), 1.0); }`;

const FS_DOWN = `#version 300 es
precision highp float;
uniform sampler2D uTex; uniform vec2 uTexel;
in vec2 vUv; out vec4 o;
void main(){
  vec3 c = texture(uTex, vUv + uTexel * vec2(-1.0, -1.0)).rgb
         + texture(uTex, vUv + uTexel * vec2( 1.0, -1.0)).rgb
         + texture(uTex, vUv + uTexel * vec2(-1.0,  1.0)).rgb
         + texture(uTex, vUv + uTexel * vec2( 1.0,  1.0)).rgb;
  o = vec4(c * 0.25, 1.0);
}`;

const FS_BLUR = `#version 300 es
precision highp float;
uniform sampler2D uTex; uniform vec2 uDir;
in vec2 vUv; out vec4 o;
void main(){
  vec3 c = texture(uTex, vUv).rgb * 0.2270270270;
  c += (texture(uTex, vUv + uDir * 1.3846153846).rgb + texture(uTex, vUv - uDir * 1.3846153846).rgb) * 0.3162162162;
  c += (texture(uTex, vUv + uDir * 3.2307692308).rgb + texture(uTex, vUv - uDir * 3.2307692308).rgb) * 0.0702702703;
  o = vec4(c, 1.0);
}`;

const GLSL_HASH = `
float hash21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(17.1, 9.7); a *= 0.5; } return s; }
`;

// Static backdrop, baked once per resize: indigo ink, low-contrast nebula, dust, a whisper of a polar graticule.
const FS_BG = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform vec3 uBG;
in vec2 vUv; out vec4 o;
${GLSL_HASH}
void main(){
  vec2 p = gl_FragCoord.xy; vec2 uv = p / uRes; float asp = uRes.x / uRes.y;
  vec2 q = vec2(uv.x * asp, uv.y);
  float n1 = fbm(q * 1.5 + vec2(3.1, 1.7));
  float n2 = fbm(q * 2.9 + vec2(11.3, 5.2) + n1 * 1.4);
  float n3 = fbm(q * 0.9 + vec2(41.0, 23.0));
  vec3 c = uBG;
  c += vec3(0.014, 0.026, 0.062) * smoothstep(0.30, 0.85, n1);
  c += vec3(0.036, 0.014, 0.046) * smoothstep(0.48, 0.90, n2);
  c += vec3(0.000, 0.022, 0.024) * smoothstep(0.45, 0.80, n3);
  // dust: mostly very dim single pixels, a few softer ones
  vec2 ip = floor(p);
  float h = hash21(ip + 0.5);
  float speck = smoothstep(0.9982, 1.0, h);
  vec3 tint = mix(vec3(0.70, 0.80, 1.00), vec3(1.00, 0.90, 0.76), hash21(ip + 7.7));
  c += tint * speck * speck * 0.17;
  vec2 cell = floor(p / 3.0); vec2 cf = fract(p / 3.0) - 0.5;
  float h2 = hash21(cell + 31.7);
  float big = smoothstep(0.9988, 1.0, h2) * exp(-dot(cf, cf) * 9.0);
  c += mix(vec3(0.75, 0.84, 1.0), vec3(1.0, 0.92, 0.8), hash21(cell + 3.3)) * big * 0.16;
  // graticule (polar chart), hairline and nearly invisible
  vec2 cc = p - uRes * 0.5; float rr = length(cc); float unit = min(uRes.x, uRes.y) / 1080.0;
  float sp = 140.0 * unit;
  float circ = 1.0 - smoothstep(0.35, 1.2, abs(mod(rr + sp * 0.5, sp) - sp * 0.5));
  float seg = 0.2617993878; // 15 degrees
  float ang = atan(cc.y, cc.x);
  float sd = abs(mod(ang + seg * 0.5, seg) - seg * 0.5) * rr;
  float spoke = (1.0 - smoothstep(0.35, 1.2, sd)) * smoothstep(sp * 0.95, sp * 1.6, rr);
  float tick = (1.0 - smoothstep(0.35, 1.2, abs(mod(ang + seg * 0.1, seg * 0.2) - seg * 0.1) * rr))
             * (1.0 - smoothstep(2.5 * unit, 4.5 * unit, abs(mod(rr + sp * 0.5, sp) - sp * 0.5)));
  c += vec3(0.46, 0.58, 0.90) * (circ * 0.022 + spoke * 0.015 + tick * 0.024);
  // vignette
  float v = length(uv - 0.5);
  c *= 1.0 - 0.58 * smoothstep(0.30, 0.82, v);
  c += (hash21(p * 1.37 + 3.3) - 0.5) / 255.0;
  o = vec4(max(c, 0.0), 1.0);
}`;

// Final composite: backdrop + trails + light + bloom, hue-preserving tone map, grain.
const FS_COMP = `#version 300 es
precision highp float;
uniform sampler2D uBg, uLight, uTrail, uB1, uB2;
uniform vec2 uRes; uniform float uNow; uniform vec4 uMix; // trail, bloom1, bloom2, exposure
in vec2 vUv; out vec4 o;
${GLSL_HASH}
void main(){
  vec3 bg = texture(uBg, vUv).rgb;
  vec3 c = texture(uLight, vUv).rgb + texture(uTrail, vUv).rgb * uMix.x
         + texture(uB1, vUv).rgb * uMix.y + texture(uB2, vUv).rgb * uMix.z;
  float m = max(c.r, max(c.g, c.b));
  float t = 1.0 - exp(-m * uMix.w);
  c *= m > 1e-5 ? t / m : 0.0;              // compress brightness, keep hue
  c += vec3(smoothstep(1.6, 5.0, m) * 0.30); // only the very hottest cores drift to white
  c = bg + c;
  float g = hash21(gl_FragCoord.xy + fract(uNow * 7.31) * vec2(91.7, 57.3));
  c += (g - 0.5) * (0.010 + 0.016 * min(1.0, max(c.r, max(c.g, c.b))));
  o = vec4(max(c, 0.0), 1.0);
}`;

const GLSL_VIEW = `
uniform vec4 uM; uniform vec2 uT; uniform vec2 uRes; uniform float uScale;
vec2 toPx(vec2 w){ return vec2(dot(uM.xy, w), dot(uM.zw, w)) + uT; }
vec2 dirPx(vec2 v){ return vec2(dot(uM.xy, v), dot(uM.zw, v)); }
vec4 toClip(vec2 px){ return vec4(px.x / uRes.x * 2.0 - 1.0, 1.0 - px.y / uRes.y * 2.0, 0.0, 1.0); }
`;

const VS_MOTE = `#version 300 es
precision highp float;
layout(location=0) in vec2 aCorner;
layout(location=1) in vec4 aPV;   // x, y, vx, vy (world)
layout(location=2) in float aOS;  // owner + seed
${GLSL_VIEW}
uniform float uTau, uNow, uSize, uGain, uStretch;
uniform vec3 uCols[8];
out vec2 vL; out vec3 vCol;
void main(){
  float owner = floor(aOS); float seed = fract(aOS);
  vec2 px = toPx(aPV.xy + aPV.zw * uTau);
  vec2 vpx = dirPx(aPV.zw);
  float sp = length(vpx);
  vec2 dir = sp > 1e-3 ? vpx / sp : vec2(1.0, 0.0);
  float s2 = fract(seed * 7.31);
  float big = step(0.94, seed);
  float rad = max(2.8, 2.8 * uScale) * (0.80 + 0.40 * s2 + 0.45 * big) * uSize;
  float stretch = 1.0 + min(sp * 0.009, 1.15) * uStretch;
  vec2 off = dir * aCorner.x * rad * stretch + vec2(-dir.y, dir.x) * aCorner.y * rad;
  px += off - dir * rad * (stretch - 1.0) * 0.55;   // tail hangs behind the head
  vL = aCorner;
  float tw = 0.84 + 0.16 * sin(uNow * (1.1 + seed * 2.3) + seed * 61.0);
  vCol = uCols[int(owner)] * tw * uGain * (0.82 + 0.36 * fract(seed * 3.7) + 0.25 * big);
  gl_Position = toClip(px);
}`;

const FS_MOTE = `#version 300 es
precision highp float;
in vec2 vL; in vec3 vCol; out vec4 o;
void main(){
  float d2 = dot(vL, vL);
  float core = exp(-d2 * 9.5);
  float halo = exp(-d2 * 2.8) * 0.20;
  float edge = 1.0 - smoothstep(0.80, 1.0, sqrt(d2));
  o = vec4((vCol * (core + halo) + vec3(core * core * 0.22) * dot(vCol, vec3(0.34))) * edge, 1.0);
}`;

const VS_STAR = `#version 300 es
precision highp float;
layout(location=0) in vec2 aCorner;
layout(location=1) in vec4 a1; // x, y, r, seed
layout(location=2) in vec4 a2; // rgb, hollow
layout(location=3) in vec4 a3; // hp, claim, up, level
layout(location=4) in vec4 a4; // claim rgb, flash
layout(location=5) in vec4 a5; // heat, upMax, -, -
${GLSL_VIEW}
out vec2 vP; flat out float vR; flat out vec4 vC; flat out vec4 vG; flat out vec4 vK; flat out vec4 vF;
void main(){
  vec2 px = toPx(a1.xy);
  float rpx = a1.z * uScale;
  float g = max(3.0, 3.3 * uScale);
  float ext = max(rpx * 3.6, rpx + g * 4.0 + 10.0) + 2.0;
  vP = aCorner * ext;
  vR = rpx; vC = a2; vG = a3; vK = a4; vF = vec4(a5.x, a1.w, a5.y, 0.0);
  gl_Position = toClip(px + vP);
}`;

const FS_STAR = `#version 300 es
precision highp float;
in vec2 vP; flat in float vR; flat in vec4 vC; flat in vec4 vG; flat in vec4 vK; flat in vec4 vF;
uniform float uScale, uNow;
out vec4 o;
const float TAU = 6.28318530718;
float ring(float d, float rad, float w){ return 1.0 - smoothstep(w * 0.5 - 0.45, w * 0.5 + 0.65, abs(d - rad)); }
float arc(float a01, float f, float d){
  float aa = 0.75 / (TAU * max(d, 1.0));
  return f >= 0.999 ? 1.0 : (f <= 0.001 ? 0.0 : 1.0 - smoothstep(f - aa, f + aa, a01));
}
void main(){
  float d = length(vP);
  float R = vR;
  float q = d / R;
  float a01 = fract(atan(vP.x, -vP.y) / TAU + 1.0);   // 0 at the top, clockwise
  vec3 col = vC.rgb; float hollow = vC.a; float owned = 1.0 - hollow;
  float hp = vG.x, claim = vG.y, up = vG.z, level = vG.w;
  float flash = vK.a, heat = vF.x, seed = vF.y;
  float breathe = 1.0 + 0.05 * sin(uNow * 0.7 + seed * 40.0);
  float g = max(3.0, 3.3 * uScale);
  vec3 c = vec3(0.0);

  // lantern core: soft body, hot heart, wide faint halo
  float core = exp(-q * q * 2.7);
  float hot = exp(-q * q * 12.0);
  float halo = exp(-q * 1.3);
  c += col * owned * breathe * (core * (0.86 + flash * 1.1 + heat * 0.30) + halo * (0.15 + flash * 0.30 + heat * 0.05));
  c += mix(col, vec3(1.0), 0.55) * owned * hot * (0.58 + heat * 0.30 + flash * 0.50);

  // neutral: hollow slate ring, a breath of fill
  c += col * hollow * (ring(d, R * 0.82, 1.25) * 0.95 + ring(d, R * 0.82 - g, 1.0) * 0.22 + core * 0.10 + halo * 0.05);
  c += mix(col, vK.rgb, 0.5) * hollow * flash * (core * 0.8 + halo * 0.25);

  // level rings: lit rings for levels reached, ghost slots for those to come
  float a72 = fract(a01 * 72.0);
  float dots = smoothstep(0.30, 0.42, a72) * (1.0 - smoothstep(0.70, 0.82, a72));
  for (int k = 0; k < 3; k++) {
    float on = clamp(level - float(k), 0.0, 1.0);
    float rr = R + g * float(k + 1);
    c += col * owned * ring(d, rr, 1.15) * (on * 0.90 + (1.0 - on) * 0.10 * dots);
  }

  // hit points: a dashed arc gauge, clockwise from the top
  float Rh = R + g * 4.0 + 2.5;
  float N = 40.0; float ph = fract(a01 * N); float aw = N / (TAU * max(d, 1.0));
  float dash = smoothstep(0.20 - aw, 0.20 + aw, ph) * (1.0 - smoothstep(1.0 - aw * 1.5, 1.0, ph));
  float hpA = arc(a01, hp, d);
  float low = 1.0 + 0.35 * (1.0 - smoothstep(0.0, 0.45, hp)) * sin(uNow * 6.0);
  c += mix(col, vec3(1.0), 0.22) * owned * ring(d, Rh, 1.6) * dash * (0.09 + 0.80 * hpA * low);

  // neutral: claim progress in the claimer's colour
  float Rc = R + g * 1.7;
  float clA = arc(a01, claim, d);
  c += hollow * ring(d, Rc, 2.4) * (vK.rgb * clA * 1.05 + col * 0.14 * dots);

  // upgrade progress: faint inner arc inside the lantern
  float upA = arc(a01, up, d) * step(0.004, up);
  c += owned * ring(d, R * 0.60, 1.4) * (upA * mix(col, vec3(1.0), 0.75) * 0.60);

  o = vec4(c, 1.0);
}`;

const VS_RING = `#version 300 es
precision highp float;
layout(location=0) in vec2 aCorner;
layout(location=1) in vec4 b1; // x, y, r0, r1 (world)
layout(location=2) in vec4 b2; // birth, life, gain, width px
layout(location=3) in vec4 b3; // rgb, ease (0 = ease-out expand, 1 = ease-in contract)
${GLSL_VIEW}
uniform float uNow;
out vec2 vP; flat out float vRad; flat out vec4 vCol; flat out float vW;
void main(){
  float age = uNow - b2.x; float k = age / max(b2.y, 1e-3);
  if (k < 0.0 || k > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float e = b3.a < 0.5 ? 1.0 - pow(1.0 - k, 3.0) : k * k * (3.0 - 2.0 * k);
  float rad = mix(b1.z, b1.w, e) * uScale;
  float fade = b3.a < 0.5 ? pow(1.0 - k, 1.6) : (1.0 - k * k * k);
  float al = b2.z * fade * smoothstep(0.0, 0.07, k);
  float ext = rad + 18.0;
  vP = aCorner * ext; vRad = rad; vCol = vec4(b3.rgb, al); vW = b2.w;
  gl_Position = toClip(toPx(b1.xy) + vP);
}`;

const FS_RING = `#version 300 es
precision highp float;
in vec2 vP; flat in float vRad; flat in vec4 vCol; flat in float vW;
out vec4 o;
void main(){
  float d = abs(length(vP) - vRad);
  float line = 1.0 - smoothstep(vW * 0.5 - 0.45, vW * 0.5 + 0.65, d);
  float glow = exp(-d * 0.28) * 0.16;
  o = vec4(vCol.rgb * vCol.a * (line + glow), 1.0);
}`;

const VS_SPARK = `#version 300 es
precision highp float;
layout(location=0) in vec4 aPV;  // x, y, vx, vy (world)
layout(location=1) in vec4 aBL;  // birth, life, colour index, seed
${GLSL_VIEW}
uniform float uNow;
uniform vec3 uCols[8];
out vec3 vCol;
void main(){
  float age = uNow - aBL.x; float life = aBL.y;
  if (age < 0.0 || age > life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
  float k = age / life; float seed = aBL.w;
  vec2 w = aPV.xy + aPV.zw * (1.0 - exp(-age * 4.5)) / 4.5;
  float glint = step(6.5, aBL.z);
  float tw = mix(0.64 + 0.36 * sin(uNow * (24.0 + seed * 28.0) + seed * 50.0), 1.0, glint);
  float fade = pow(1.0 - k, 1.5);
  vCol = mix(uCols[int(aBL.z)], vec3(1.0), 0.18) * fade * tw * (1.05 + 0.6 * fract(seed * 5.3)) * mix(1.0, 0.7, glint);
  gl_PointSize = max(2.8, 2.8 * uScale) * (0.75 + 0.75 * fract(seed * 9.1)) * mix(1.0 - 0.35 * k, 1.8, glint);
  gl_Position = toClip(toPx(w));
}`;

const FS_SPARK = `#version 300 es
precision highp float;
in vec3 vCol; out vec4 o;
void main(){
  vec2 p = gl_PointCoord * 2.0 - 1.0; float d2 = dot(p, p);
  o = vec4(vCol * exp(-d2 * 4.0) * (1.0 - smoothstep(0.75, 1.0, d2)), 1.0);
}`;

export function createRenderer(canvas) {
  const gl = canvas.getContext('webgl2', {
    antialias: false, alpha: false, depth: false, stencil: false,
    premultipliedAlpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: false,
  });
  if (!gl) throw new Error('MURMUR renderer: WebGL2 is not available in this browser.');

  let quality = 1;
  let lost = false;
  let hdr = false;
  let pw = Math.max(1, canvas.width | 0), ph = Math.max(1, canvas.height | 0);
  const view = { s: 1, ox: 0, oy: 0, rot: false };
  let trailsDirty = true;       // clear trails on next frame (view changed / reset)
  let t0 = -1;                  // time origin so shader floats stay precise
  let lastT = 0;                // last frame time (relative to t0)
  let lastSim = null, uploadedTick = -1, unitsDirty = true, nUnits = 0, nStars = 0;
  let unitBuf = new Float32Array(0), unitGpuCap = 0;
  const G = {};                 // GL objects
  const T = {};                 // render targets

  const cols = new Float32Array(8 * 3);
  for (let i = 0; i < 6; i++) cols.set(SIDE_RGB[i], i * 3);
  for (let j = 15; j < 18; j++) cols[j] *= 0.84; // pearl is the brightest hue; tame it a little
  cols.set(NEUTRAL_RGB, 18); cols.set([1.0, 0.96, 0.9], 21);
  const BG = hexToRgb(BG_HEX);

  // spark pool
  const sparks = new Float32Array(SPARK_N * SPARK_STRIDE);
  let sparkHead = 0, sparkDirtyStart = 0, sparkDirtyCount = SPARK_N, spawnedSinceFrame = 0, ingestsSinceFrame = 0;
  // shockwave pool
  const rings = new Float32Array(RING_N * RING_STRIDE);
  let ringHead = 0, ringsDirty = true;
  // per-star smoothed display state
  const starBuf = new Float32Array(MAX_STARS * STAR_STRIDE);
  const sCol = new Float32Array(MAX_STARS * 3), sClaimCol = new Float32Array(MAX_STARS * 3);
  const sHollow = new Float32Array(MAX_STARS), sHp = new Float32Array(MAX_STARS), sClaim = new Float32Array(MAX_STARS);
  const sUp = new Float32Array(MAX_STARS), sLevel = new Float32Array(MAX_STARS), sFlash = new Float32Array(MAX_STARS);
  const sHeat = new Float32Array(MAX_STARS), sInit = new Uint8Array(MAX_STARS);

  function clearPools() {
    for (let i = 0; i < SPARK_N; i++) { sparks[i * SPARK_STRIDE + 4] = -1e6; sparks[i * SPARK_STRIDE + 5] = 0; }
    sparkDirtyStart = 0; sparkDirtyCount = SPARK_N; sparkHead = 0;
    for (let i = 0; i < RING_N; i++) { rings[i * RING_STRIDE + 4] = -1e6; rings[i * RING_STRIDE + 5] = 0; }
    ringsDirty = true; ringHead = 0;
    sInit.fill(0); sFlash.fill(0); sHeat.fill(0);
  }
  clearPools();

  // ---------- GL helpers ----------
  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      const log = gl.getShaderInfoLog(s);
      throw new Error('MURMUR renderer: shader compile failed: ' + log + '\n' + src.split('\n').map((l, i) => (i + 1) + ': ' + l).join('\n'));
    }
    return s;
  }
  function program(vs, fs) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('MURMUR renderer: link failed: ' + gl.getProgramInfoLog(p));
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) | 0;
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(p, i);
      if (!info) continue;
      const name = info.name.replace(/\[0\]$/, '');
      u[name] = gl.getUniformLocation(p, info.name);
    }
    return { p, u };
  }
  function makeTarget(w, h, wantHdr, linear) {
    w = Math.max(1, w | 0); h = Math.max(1, h | 0);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (wantHdr) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const f = linear ? gl.LINEAR : gl.NEAREST;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { tex, fbo, w, h, ok };
  }
  function freeTarget(t) { if (t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo); } }

  function initGL() {
    hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    if (hdr) { const probe = makeTarget(4, 4, true, true); hdr = probe.ok; freeTarget(probe); }

    G.copy = program(VS_FULL, FS_COPY);
    G.fade = program(VS_FULL, FS_FADE);
    G.down = program(VS_FULL, FS_DOWN);
    G.blur = program(VS_FULL, FS_BLUR);
    G.bg = program(VS_FULL, FS_BG);
    G.comp = program(VS_FULL, FS_COMP);
    G.mote = program(VS_MOTE, FS_MOTE);
    G.star = program(VS_STAR, FS_STAR);
    G.ring = program(VS_RING, FS_RING);
    G.spark = program(VS_SPARK, FS_SPARK);

    G.fsVao = gl.createVertexArray();

    G.quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, G.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    // motes
    G.unitVbo = gl.createBuffer(); unitGpuCap = 0;
    G.moteVao = gl.createVertexArray();
    gl.bindVertexArray(G.moteVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, G.quad);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, G.unitVbo);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 20, 0); gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 20, 16); gl.vertexAttribDivisor(2, 1);

    // stars
    G.starVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, G.starVbo);
    gl.bufferData(gl.ARRAY_BUFFER, starBuf.byteLength, gl.DYNAMIC_DRAW);
    G.starVao = gl.createVertexArray();
    gl.bindVertexArray(G.starVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, G.quad);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, G.starVbo);
    for (let i = 0; i < 5; i++) {
      gl.enableVertexAttribArray(1 + i);
      gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, STAR_STRIDE * 4, i * 16);
      gl.vertexAttribDivisor(1 + i, 1);
    }

    // shockwave rings
    G.ringVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, G.ringVbo);
    gl.bufferData(gl.ARRAY_BUFFER, rings.byteLength, gl.DYNAMIC_DRAW);
    G.ringVao = gl.createVertexArray();
    gl.bindVertexArray(G.ringVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, G.quad);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, G.ringVbo);
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(1 + i);
      gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, RING_STRIDE * 4, i * 16);
      gl.vertexAttribDivisor(1 + i, 1);
    }

    // sparks
    G.sparkVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, G.sparkVbo);
    gl.bufferData(gl.ARRAY_BUFFER, sparks.byteLength, gl.DYNAMIC_DRAW);
    G.sparkVao = gl.createVertexArray();
    gl.bindVertexArray(G.sparkVao);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, SPARK_STRIDE * 4, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, SPARK_STRIDE * 4, 16);

    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.DITHER);
    sparkDirtyStart = 0; sparkDirtyCount = SPARK_N; ringsDirty = true; unitsDirty = true;
  }

  function allocTargets() {
    for (const k in T) { freeTarget(T[k]); delete T[k]; }
    const hw = pw, hh = ph; // trails at full resolution: fine tails, not smears
    const qw = Math.max(1, pw >> 2), qh = Math.max(1, ph >> 2);
    const sw = Math.max(1, pw >> 4), sh = Math.max(1, ph >> 4);
    T.bg = makeTarget(pw, ph, hdr, false);
    T.light = makeTarget(pw, ph, hdr, true);
    T.trailA = makeTarget(hw, hh, hdr, true);
    T.trailB = makeTarget(hw, hh, hdr, true);
    T.b1a = makeTarget(qw, qh, hdr, true);
    T.b1b = makeTarget(qw, qh, hdr, true);
    T.b2a = makeTarget(sw, sh, hdr, true);
    T.b2b = makeTarget(sw, sh, hdr, true);
    // bake the backdrop
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.bg.fbo);
    gl.viewport(0, 0, pw, ph);
    gl.disable(gl.BLEND);
    gl.useProgram(G.bg.p);
    gl.uniform2f(G.bg.u.uRes, pw, ph);
    gl.uniform3f(G.bg.u.uBG, BG[0], BG[1], BG[2]);
    gl.bindVertexArray(G.fsVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    trailsDirty = true;
  }

  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; }, false);
  canvas.addEventListener('webglcontextrestored', () => {
    try { initGL(); allocTargets(); lost = false; } catch (err) { console.error(err); }
  }, false);

  initGL();
  allocTargets();

  // ---------- particles ----------
  function spawnSpark(x, y, vx, vy, birth, life, col) {
    if (spawnedSinceFrame >= MAX_SPAWN_PER_FRAME) return;
    spawnedSinceFrame++;
    const o = sparkHead * SPARK_STRIDE;
    sparks[o] = x; sparks[o + 1] = y; sparks[o + 2] = vx; sparks[o + 3] = vy;
    sparks[o + 4] = birth; sparks[o + 5] = life; sparks[o + 6] = col; sparks[o + 7] = Math.random();
    sparkHead = (sparkHead + 1) % SPARK_N;
    if (sparkDirtyCount < SPARK_N) sparkDirtyCount++;
  }
  function spawnRing(x, y, r0, r1, birth, life, gain, width, rgb, ease) {
    const o = ringHead * RING_STRIDE;
    rings[o] = x; rings[o + 1] = y; rings[o + 2] = r0; rings[o + 3] = r1;
    rings[o + 4] = birth; rings[o + 5] = life; rings[o + 6] = gain; rings[o + 7] = width;
    rings[o + 8] = rgb[0]; rings[o + 9] = rgb[1]; rings[o + 10] = rgb[2]; rings[o + 11] = ease;
    ringHead = (ringHead + 1) % RING_N;
    ringsDirty = true;
  }
  const sideRgb = (o) => (o >= 0 && o < 6 ? SIDE_RGB[o] : NEUTRAL_RGB);

  function ingest(sim) {
    if (sim !== lastSim) { lastSim = sim; }
    unitsDirty = true;
    if (++ingestsSinceFrame > 6) return;   // fast-forwarding: these events will never be seen, skip the effects
    const now = lastT;
    const DT = 1 / 30;
    // unit-vs-unit cancellations -> glitter
    const k = sim.kills;
    if (k && k.n > 0) {
      const n = k.n, kx = k.x, ky = k.y, ka = k.a, kb = k.b;
      const dense = n > 140;
      for (let i = 0; i < n; i++) {
        const x = kx[i], y = ky[i];
        const birth = now + Math.random() * DT;
        const ang = Math.random() * TAU, sp = 10 + Math.random() * 44;
        const cx = Math.cos(ang) * sp, cy = Math.sin(ang) * sp;
        if (dense) {
          spawnSpark(x, y, cx, cy, birth, 0.30 + Math.random() * 0.5, (i & 1) ? ka[i] : kb[i]);
        } else {
          spawnSpark(x, y, cx, cy, birth, 0.32 + Math.random() * 0.55, ka[i]);
          spawnSpark(x, y, -cx * 0.8 + cy * 0.4, -cy * 0.8 - cx * 0.4, birth, 0.32 + Math.random() * 0.55, kb[i]);
          if ((i & 1) === 0) spawnSpark(x, y, 0, 0, birth, 0.13 + Math.random() * 0.08, 7);
        }
      }
    }
    const ev = sim.events;
    if (ev && ev.length) {
      const stars = sim.stars;
      for (let i = 0; i < ev.length; i++) {
        const e = ev[i];
        const si = e.type === 'launch' ? e.from : e.star;
        const s = stars[si];
        if (!s) continue;
        if (e.type === 'absorb') {
          if (si < MAX_STARS) sHeat[si] = Math.min(1.6, sHeat[si] + 0.14);
          const dx = s.x - e.x, dy = s.y - e.y, d = Math.hypot(dx, dy) || 1;
          spawnSpark(e.x, e.y, dx / d * 46, dy / d * 46, now + Math.random() * DT, 0.22 + Math.random() * 0.12, e.owner >= 0 ? e.owner : 6);
        } else if (e.type === 'capture') {
          const c = sideRgb(e.owner);
          if (si < MAX_STARS) sFlash[si] = 1.0;
          spawnRing(s.x, s.y, s.r, s.r + 115, now, 1.15, 0.62, 1.2, c, 0);
          spawnRing(s.x, s.y, s.r, s.r + 62, now + 0.14, 0.9, 0.32, 1.0, c, 0);
          for (let j = 0; j < 22; j++) {
            const a = Math.random() * TAU, sp = 30 + Math.random() * 70, rr = s.r * (0.6 + Math.random() * 0.5);
            spawnSpark(s.x + Math.cos(a) * rr, s.y + Math.sin(a) * rr, Math.cos(a) * sp, Math.sin(a) * sp, now + Math.random() * 0.08, 0.5 + Math.random() * 0.6, e.owner);
          }
        } else if (e.type === 'fall') {
          spawnRing(s.x, s.y, s.r + 2, s.r + 64, now, 1.5, 0.40, 1.0, e.prev >= 0 ? mix3(sideRgb(e.prev), NEUTRAL_RGB, 0.55) : NEUTRAL_RGB, 0);
          if (si < MAX_STARS) sFlash[si] = Math.max(sFlash[si], 0.35);
        } else if (e.type === 'level') {
          const c = sideRgb(s.owner);
          if (si < MAX_STARS) sFlash[si] = Math.max(sFlash[si], 0.7);
          spawnRing(s.x, s.y, s.r + 86, s.r + 5, now, 0.75, 0.85, 1.2, c, 1);
          spawnRing(s.x, s.y, s.r + 50, s.r + 5, now + 0.18, 0.6, 0.5, 1.0, c, 1);
        } else if (e.type === 'launch') {
          const g = Math.min(0.45, 0.08 + (e.n || 0) * 0.0012);
          spawnRing(s.x, s.y, s.r + 4, s.r + 26, now, 0.5, g, 1.0, sideRgb(e.owner), 0);
        }
      }
    }
  }
  const _mix = [0, 0, 0];
  function mix3(a, b, t) { _mix[0] = a[0] + (b[0] - a[0]) * t; _mix[1] = a[1] + (b[1] - a[1]) * t; _mix[2] = a[2] + (b[2] - a[2]) * t; return _mix; }

  // ---------- per-frame uploads ----------
  function uploadUnits(sim) {
    const n = Math.min(sim.n | 0, sim.ux.length);
    if (unitBuf.length < sim.ux.length * 5) unitBuf = new Float32Array(sim.ux.length * 5);
    const ux = sim.ux, uy = sim.uy, vx = sim.uvx, vy = sim.uvy, uo = sim.uo, us = sim.useed, b = unitBuf;
    for (let i = 0, o = 0; i < n; i++, o += 5) {
      b[o] = ux[i]; b[o + 1] = uy[i]; b[o + 2] = vx[i]; b[o + 3] = vy[i];
      const sd = us[i];
      b[o + 4] = uo[i] + (sd > 0.998 ? 0.998 : (sd < 0.001 ? 0.001 : sd));
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, G.unitVbo);
    if (unitGpuCap < unitBuf.byteLength) { gl.bufferData(gl.ARRAY_BUFFER, unitBuf.byteLength, gl.DYNAMIC_DRAW); unitGpuCap = unitBuf.byteLength; }
    if (n > 0) gl.bufferSubData(gl.ARRAY_BUFFER, 0, unitBuf, 0, n * 5);
    nUnits = n; uploadedTick = sim.tick; unitsDirty = false;
  }

  function uploadSparks() {
    if (sparkDirtyCount <= 0) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, G.sparkVbo);
    if (sparkDirtyCount >= SPARK_N) {
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, sparks);
    } else {
      const start = sparkDirtyStart, end = start + sparkDirtyCount;
      if (end <= SPARK_N) {
        gl.bufferSubData(gl.ARRAY_BUFFER, start * SPARK_STRIDE * 4, sparks, start * SPARK_STRIDE, sparkDirtyCount * SPARK_STRIDE);
      } else {
        gl.bufferSubData(gl.ARRAY_BUFFER, start * SPARK_STRIDE * 4, sparks, start * SPARK_STRIDE, (SPARK_N - start) * SPARK_STRIDE);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, sparks, 0, (end - SPARK_N) * SPARK_STRIDE);
      }
    }
    sparkDirtyStart = sparkHead; sparkDirtyCount = 0;
  }

  function updateStars(sim, dt) {
    const stars = sim.stars, ns = Math.min(stars.length, MAX_STARS);
    const k = 1 - Math.exp(-dt * 6.5), kc = 1 - Math.exp(-dt * 4.0);
    const fFlash = Math.exp(-dt * 2.4), fHeat = Math.exp(-dt * 5.0);
    for (let i = 0; i < ns; i++) {
      const s = stars[i];
      const owned = s.owner >= 0;
      const c = owned ? SIDE_RGB[s.owner] || NEUTRAL_RGB : NEUTRAL_RGB;
      const hpT = owned && s.maxHp > 0 ? Math.max(0, Math.min(1, s.hp / s.maxHp)) : 0;
      const clT = !owned && s.cost > 0 ? Math.max(0, Math.min(1, s.claim / s.cost)) : 0;
      const upT = owned && s.upCost > 0 ? Math.max(0, Math.min(1, s.up / s.upCost)) : 0;
      const lvT = owned ? (s.level || 1) : 0;
      const i3 = i * 3;
      if (s.claimBy >= 0 && SIDE_RGB[s.claimBy]) { const cc = SIDE_RGB[s.claimBy]; sClaimCol[i3] = cc[0]; sClaimCol[i3 + 1] = cc[1]; sClaimCol[i3 + 2] = cc[2]; }
      if (!sInit[i]) {
        sInit[i] = 1;
        sCol[i3] = c[0]; sCol[i3 + 1] = c[1]; sCol[i3 + 2] = c[2];
        sHollow[i] = owned ? 0 : 1; sHp[i] = hpT; sClaim[i] = clT; sUp[i] = upT; sLevel[i] = lvT;
      } else {
        sCol[i3] += (c[0] - sCol[i3]) * kc; sCol[i3 + 1] += (c[1] - sCol[i3 + 1]) * kc; sCol[i3 + 2] += (c[2] - sCol[i3 + 2]) * kc;
        sHollow[i] += ((owned ? 0 : 1) - sHollow[i]) * kc;
        sHp[i] += (hpT - sHp[i]) * k; sClaim[i] += (clT - sClaim[i]) * k;
        sUp[i] = upT < sUp[i] - 0.5 ? upT : sUp[i] + (upT - sUp[i]) * k;
        sLevel[i] += (lvT - sLevel[i]) * kc;
      }
      sFlash[i] *= fFlash; sHeat[i] *= fHeat;
      const o = i * STAR_STRIDE;
      starBuf[o] = s.x; starBuf[o + 1] = s.y; starBuf[o + 2] = s.r; starBuf[o + 3] = (i * 0.6180339887) % 1;
      starBuf[o + 4] = sCol[i3]; starBuf[o + 5] = sCol[i3 + 1]; starBuf[o + 6] = sCol[i3 + 2]; starBuf[o + 7] = sHollow[i];
      starBuf[o + 8] = sHp[i]; starBuf[o + 9] = sClaim[i]; starBuf[o + 10] = sUp[i]; starBuf[o + 11] = sLevel[i];
      starBuf[o + 12] = sClaimCol[i3]; starBuf[o + 13] = sClaimCol[i3 + 1]; starBuf[o + 14] = sClaimCol[i3 + 2]; starBuf[o + 15] = sFlash[i];
      starBuf[o + 16] = sHeat[i]; starBuf[o + 17] = 0; starBuf[o + 18] = 0; starBuf[o + 19] = 0;
    }
    nStars = ns;
    gl.bindBuffer(gl.ARRAY_BUFFER, G.starVbo);
    if (ns > 0) gl.bufferSubData(gl.ARRAY_BUFFER, 0, starBuf, 0, ns * STAR_STRIDE);
  }

  // ---------- drawing ----------
  const M = new Float32Array(4), Tr = new Float32Array(2);
  function setViewUniforms(prog) {
    gl.uniform4fv(prog.u.uM, M); gl.uniform2fv(prog.u.uT, Tr);
    gl.uniform2f(prog.u.uRes, pw, ph); gl.uniform1f(prog.u.uScale, view.s);
  }
  function drawMotes(tau, t, size, gain, stretch) {
    if (nUnits <= 0) return;
    const P = G.mote;
    gl.useProgram(P.p); setViewUniforms(P);
    gl.uniform1f(P.u.uTau, tau); gl.uniform1f(P.u.uNow, t);
    gl.uniform1f(P.u.uSize, size); gl.uniform1f(P.u.uGain, gain); gl.uniform1f(P.u.uStretch, stretch);
    gl.uniform3fv(P.u.uCols, cols);
    gl.bindVertexArray(G.moteVao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nUnits);
  }
  function drawStars(t) {
    if (nStars <= 0) return;
    const P = G.star;
    gl.useProgram(P.p); setViewUniforms(P);
    gl.uniform1f(P.u.uNow, t);
    gl.bindVertexArray(G.starVao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nStars);
  }
  function drawRings(t) {
    const P = G.ring;
    gl.useProgram(P.p); setViewUniforms(P);
    gl.uniform1f(P.u.uNow, t);
    gl.bindVertexArray(G.ringVao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, RING_N);
  }
  function drawSparks(t) {
    const P = G.spark;
    gl.useProgram(P.p); setViewUniforms(P);
    gl.uniform1f(P.u.uNow, t);
    gl.uniform3fv(P.u.uCols, cols);
    gl.bindVertexArray(G.sparkVao);
    gl.drawArrays(gl.POINTS, 0, SPARK_N);
  }
  function fsPass(prog, target, tex) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fbo : null);
    gl.viewport(0, 0, target ? target.w : pw, target ? target.h : ph);
    gl.useProgram(prog.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(prog.u.uTex, 0);
    gl.bindVertexArray(G.fsVao);
  }

  function frame(sim, tau, now) {
    if (lost || gl.isContextLost()) return;
    if (t0 < 0) { t0 = now; lastT = 0; }
    const t = now - t0;
    let dt = t - lastT; if (!(dt > 0)) dt = 0; if (dt > 0.1) dt = 0.1;
    lastT = t;
    spawnedSinceFrame = 0; ingestsSinceFrame = 0;
    if (!(tau > 0)) tau = 0; if (tau > 0.1) tau = 0.1;

    // view matrix (world -> pixels)
    const s = view.s;
    if (view.rot) { M[0] = 0; M[1] = -s; M[2] = s; M[3] = 0; Tr[0] = (sim.H || 0) * s + view.ox; Tr[1] = view.oy; }
    else { M[0] = s; M[1] = 0; M[2] = 0; M[3] = s; Tr[0] = view.ox; Tr[1] = view.oy; }

    if (unitsDirty || sim !== lastSim || sim.tick !== uploadedTick) { lastSim = sim; uploadUnits(sim); }
    updateStars(sim, dt);
    uploadSparks();
    if (ringsDirty) { gl.bindBuffer(gl.ARRAY_BUFFER, G.ringVbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, rings); ringsDirty = false; }

    if (quality < 1) {
      // low: backdrop + light straight to the screen
      gl.disable(gl.BLEND);
      fsPass(G.copy, null, T.bg.tex);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      drawStars(t); drawRings(t); drawMotes(tau, t, 1.0, 0.9, 1.0); drawSparks(t);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(null);
      return;
    }

    // 1) trails: fade the previous buffer, deposit this frame's motes
    if (trailsDirty) {
      gl.clearColor(0, 0, 0, 1);
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.trailA.fbo); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.trailB.fbo); gl.clear(gl.COLOR_BUFFER_BIT);
      trailsDirty = false;
    }
    gl.disable(gl.BLEND);
    fsPass(G.fade, T.trailB, T.trailA.tex);
    gl.uniform1f(G.fade.u.uFade, Math.exp(-dt / 0.19));
    gl.uniform1f(G.fade.u.uSub, hdr ? 0.0004 * dt * 60 : 0.004);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    drawMotes(tau, t, 0.78, 0.060 * dt * 60, 0.4);
    { const tmp = T.trailA; T.trailA = T.trailB; T.trailB = tmp; }

    // 2) light buffer: stars, shockwaves, motes, sparks
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.light.fbo);
    gl.viewport(0, 0, pw, ph);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    const gain = hdr ? 1.0 : 0.8;
    drawStars(t); drawRings(t); drawMotes(tau, t, 1.0, gain, 1.0); drawSparks(t);

    // 3) bloom: quarter res + sixteenth res
    gl.disable(gl.BLEND);
    fsPass(G.down, T.b1a, T.light.tex); gl.uniform2f(G.down.u.uTexel, 1 / pw, 1 / ph); gl.drawArrays(gl.TRIANGLES, 0, 3);
    fsPass(G.blur, T.b1b, T.b1a.tex); gl.uniform2f(G.blur.u.uDir, 1 / T.b1a.w, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    fsPass(G.blur, T.b1a, T.b1b.tex); gl.uniform2f(G.blur.u.uDir, 0, 1 / T.b1a.h); gl.drawArrays(gl.TRIANGLES, 0, 3);
    fsPass(G.down, T.b2a, T.b1a.tex); gl.uniform2f(G.down.u.uTexel, 1 / T.b1a.w, 1 / T.b1a.h); gl.drawArrays(gl.TRIANGLES, 0, 3);
    fsPass(G.blur, T.b2b, T.b2a.tex); gl.uniform2f(G.blur.u.uDir, 1 / T.b2a.w, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    fsPass(G.blur, T.b2a, T.b2b.tex); gl.uniform2f(G.blur.u.uDir, 0, 1 / T.b2a.h); gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 4) composite to the canvas
    const C = G.comp;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, pw, ph);
    gl.useProgram(C.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.bg.tex); gl.uniform1i(C.u.uBg, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.light.tex); gl.uniform1i(C.u.uLight, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, T.trailA.tex); gl.uniform1i(C.u.uTrail, 2);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, T.b1a.tex); gl.uniform1i(C.u.uB1, 3);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, T.b2a.tex); gl.uniform1i(C.u.uB2, 4);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform2f(C.u.uRes, pw, ph);
    gl.uniform1f(C.u.uNow, t);
    gl.uniform4f(C.u.uMix, 1.0, 0.34, 0.30, 1.15);
    gl.bindVertexArray(G.fsVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }

  return {
    resize(w, h) {
      w = Math.max(1, w | 0); h = Math.max(1, h | 0);
      if (w === pw && h === ph && T.light) return;
      pw = w; ph = h;
      if (!lost) allocTargets();
    },
    setView(scale, offX, offY, rotated, keepTrails) {
      rotated = !!rotated;
      if (!keepTrails && (scale !== view.s || offX !== view.ox || offY !== view.oy || rotated !== view.rot)) trailsDirty = true;
      view.s = scale; view.ox = offX; view.oy = offY; view.rot = rotated;
    },
    ingest,
    frame,
    reset() {
      clearPools();
      trailsDirty = true; unitsDirty = true; uploadedTick = -1; nUnits = 0;
    },
    setQuality(q) { quality = q >= 1 ? 1 : 0; trailsDirty = true; },
    get hdr() { return hdr; },
    gl,
  };
}
