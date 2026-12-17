import { NX, NY, FIXED_DT } from './constants.js';

// Compact, authentic GPU WebGL2 FLIP + Warm-Started Pressure fallback engine.
// Used only when WebGPU is unavailable; desktop Chrome on RTX 4090 uses WebGPUFluidEngine (2.5M-4M particles).

const GNX = 256;
const GNY = 144;
const FULLSCREEN_VS = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 p = vec2((gl_VertexID == 1) ? 3.0 : -1.0, (gl_VertexID == 2) ? 3.0 : -1.0);
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const ADVECT_FS = `#version 300 es
precision highp float;
uniform sampler2D uPosVel;
uniform sampler2D uMeta;
uniform sampler2D uSdf;
uniform sampler2D uGridVel;
uniform sampler2D uGridPrev;
uniform sampler2D uDensity;
uniform vec4 uSim;      // dt, gx, gy, restDens
uniform vec4 uInlet;    // x0, x1, y, jetSpeed
uniform vec4 uExit;     // x0, x1, faucetOn, inletDye
uniform vec4 uBrush;    // x, y, radius, mode
uniform vec4 uBrushVel; // vx, vy, frameSeed, activeCount
uniform vec2 uTexDim;
in vec2 vUv;
layout(location = 0) out vec4 outPV;
layout(location = 1) out vec4 outMeta;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float sampleSdf(vec2 g) {
  vec2 uv = clamp(g / vec2(${NX}.0, ${NY}.0), vec2(0.001), vec2(0.999));
  return texture(uSdf, uv).r;
}

vec2 sdfNormal(vec2 g) {
  float e = 0.7;
  vec2 n = vec2(
    sampleSdf(g + vec2(e, 0.0)) - sampleSdf(g - vec2(e, 0.0)),
    sampleSdf(g + vec2(0.0, e)) - sampleSdf(g - vec2(0.0, e))
  );
  float l = length(n);
  return l > 1e-4 ? n / l : vec2(0.0, -1.0);
}

void main() {
  ivec2 ij = ivec2(gl_FragCoord.xy);
  float idx = float(ij.y) * uTexDim.x + float(ij.x);
  vec4 pv = texelFetch(uPosVel, ij, 0);
  vec4 mt = texelFetch(uMeta, ij, 0);

  if (idx >= uBrushVel.w) {
    outPV = vec4(-10.0, -10.0, 0.0, 0.0);
    outMeta = vec4(0.0);
    return;
  }

  float r1 = hash(vec2(idx * 0.013, uBrushVel.z * 0.17));
  float r2 = hash(vec2(idx * 0.029, uBrushVel.z * 0.31 + 7.1));
  float r3 = hash(vec2(idx * 0.041, uBrushVel.z * 0.53 + 13.7));

  if (pv.x < 0.0) {
    // Emit from cursor or top inlet
    if ((uBrush.w == 1.0 || uBrush.w == 2.0) && r3 < 0.25) {
      float ang = r1 * 6.283185;
      float rad = sqrt(r2) * max(2.5, uBrush.z * 0.65);
      vec2 sp = clamp(uBrush.xy + vec2(cos(ang), sin(ang)) * rad, vec2(2.0), vec2(${NX - 3}.0, ${NY - 3}.0));
      if (sampleSdf(sp) > 0.4) {
        outPV = vec4(sp, uBrushVel.xy * 0.4 + vec2((r3 - 0.125) * 20.0, 20.0));
        outMeta = vec4(uBrush.w == 2.0 ? 1.0 : 0.08, 0.55, 0.0, 22.0);
        return;
      }
    }
    if (uExit.z > 0.5) {
      float span = max(2.0, (uInlet.y - uInlet.x) - 3.2);
      vec2 sp = vec2(uInlet.x + 1.6 + r1 * span, 2.0 + r2 * max(3.0, uInlet.z - 1.5));
      float d = texture(uDensity, sp / vec2(${NX}.0, ${NY}.0)).r;
      if (d < uSim.w * 1.35) {
        outPV = vec4(sp, (r3 - 0.5) * 10.0, uInlet.w);
        outMeta = vec4(uExit.w, 0.55, 0.0, uInlet.w);
        return;
      }
    }
    outPV = pv;
    outMeta = mt;
    return;
  }

  vec2 pos = pv.xy;
  vec2 vel = pv.zw;
  float dt = uSim.x;

  // G2P (92% FLIP / 8% PIC) from previous pressure-projected grid
  vec2 uv = clamp(pos / vec2(${NX}.0, ${NY}.0), vec2(0.002), vec2(0.998));
  vec2 picV = texture(uGridVel, uv).xy;
  vec2 oldV = texture(uGridPrev, uv).xy;
  vel = mix(picV, vel + (picV - oldV), 0.92);

  // Gravity & drag
  vel += uSim.yz * dt;
  vel *= 0.998;

  if (uBrush.w == 2.0) {
    vec2 df = pos - uBrush.xy;
    float r = uBrush.z * 1.45;
    float d2 = dot(df, df);
    if (d2 < r * r) {
      float f = 1.0 - sqrt(d2) / r;
      mt.x = max(mt.x, f);
      vel += uBrushVel.xy * 0.1 * f;
    }
  }

  float sp = length(vel);
  if (sp > 165.0) vel *= 165.0 / sp;

  // Swept SDF sub-steps
  vec2 disp = vel * dt;
  int steps = clamp(int(ceil(length(disp) / 0.55)), 1, 5);
  vec2 stepD = disp / float(steps);
  for (int s = 0; s < 5; s++) {
    if (s >= steps) break;
    pos += stepD;
    if (pos.y >= ${NY}.0 - 1.8 && pos.x >= uExit.x - 3.0 && pos.x <= uExit.y + 3.0) {
      outPV = vec4(-10.0, -10.0, 0.0, 0.0);
      outMeta = vec4(0.0);
      return;
    }
    pos = clamp(pos, vec2(1.2), vec2(${NX}.0 - 1.2, ${NY}.0 - 1.2));
    float sd = sampleSdf(pos);
    if (sd < 0.4) {
      vec2 n = sdfNormal(pos);
      pos += n * (0.42 - sd);
      float vn = dot(vel, n);
      if (vn < 0.0) {
        vel -= n * (vn * 1.05);
        vel *= 0.985;
        if (-vn > 20.0) mt.y = min(1.0, mt.y + (-vn - 20.0) * 0.008);
      }
    }
  }

  float instSpd = length(vel);
  mt.w = mix(mt.w, instSpd, 0.08);
  mt.y = clamp(mt.y * exp(-dt * 1.25) + smoothstep(42.0, 95.0, instSpd) * dt * 1.2, 0.0, 1.0);
  mt.x *= exp(-dt * 0.022);
  mt.z = min(60.0, mt.z + dt);

  outPV = vec4(pos, vel);
  outMeta = mt;
}`;

const P2G_VS = `#version 300 es
precision highp float;
uniform sampler2D uPosVel;
uniform vec2 uTexDim;
out vec2 vVel;
void main() {
  int w = int(uTexDim.x);
  ivec2 ij = ivec2(gl_VertexID % w, gl_VertexID / w);
  vec4 pv = texelFetch(uPosVel, ij, 0);
  if (pv.x < 0.0) {
    gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
    gl_PointSize = 0.0;
    vVel = vec2(0.0);
    return;
  }
  vec2 ndc = (pv.xy / vec2(${NX}.0, ${NY}.0)) * 2.0 - 1.0;
  gl_Position = vec4(ndc.x, ndc.y, 0.0, 1.0);
  gl_PointSize = 2.0;
  vVel = pv.zw;
}`;

const P2G_FS = `#version 300 es
precision highp float;
in vec2 vVel;
out vec4 outAccum;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float w = max(0.05, 1.0 - dot(d, d) * 3.0);
  outAccum = vec4(vVel * w, w, 1.0);
}`;

const GRID_NORM_FS = `#version 300 es
precision highp float;
uniform sampler2D uAccum;
uniform sampler2D uSdf;
in vec2 vUv;
out vec4 outVel;
void main() {
  float sd = texture(uSdf, vUv).r;
  if (sd <= 0.0) { outVel = vec4(0.0); return; }
  vec4 a = texture(uAccum, vUv);
  vec2 v = a.z > 1e-4 ? a.xy / a.z : vec2(0.0);
  outVel = vec4(v, a.w, a.z > 1e-4 ? 1.0 : 0.0);
}`;

const RHS_FS = `#version 300 es
precision highp float;
uniform sampler2D uVel;
uniform sampler2D uSdf;
uniform float uRestDens;
uniform vec4 uPressMode; // enabled, inletP, inletX0, inletX1
uniform float uInletRowMax;
in vec2 vUv;
out vec4 outRhs;
void main() {
  vec2 tx = 1.0 / vec2(${GNX}.0, ${GNY}.0);
  float sd = texture(uSdf, vUv).r;
  vec4 c = texture(uVel, vUv);
  if (sd <= 0.0 || c.w < 0.5) { outRhs = vec4(0.0); return; }
  vec2 vL = texture(uSdf, vUv - vec2(tx.x, 0.0)).r <= 0.0 ? vec2(0.0) : texture(uVel, vUv - vec2(tx.x, 0.0)).xy;
  vec2 vR = texture(uSdf, vUv + vec2(tx.x, 0.0)).r <= 0.0 ? vec2(0.0) : texture(uVel, vUv + vec2(tx.x, 0.0)).xy;
  vec2 vT = texture(uSdf, vUv - vec2(0.0, tx.y)).r <= 0.0 ? vec2(0.0) : texture(uVel, vUv - vec2(0.0, tx.y)).xy;
  vec2 vB = texture(uSdf, vUv + vec2(0.0, tx.y)).r <= 0.0 ? vec2(0.0) : texture(uVel, vUv + vec2(0.0, tx.y)).xy;
  float div = 0.5 * ((vR.x - vL.x) + (vB.y - vT.y));
  float drift = clamp((c.z - uRestDens) / max(1.0, uRestDens), 0.0, 1.5);
  div -= 2.2 * drift;
  vec2 g = vUv * vec2(${NX}.0, ${NY}.0);
  if (uPressMode.x > 0.5 && g.y < uInletRowMax && g.x >= uPressMode.z && g.x <= uPressMode.w) {
    div -= uPressMode.y;
  }
  outRhs = vec4(div, 0.0, 0.0, 1.0);
}`;

const JACOBI_FS = `#version 300 es
precision highp float;
uniform sampler2D uP;
uniform sampler2D uRhs;
uniform sampler2D uVel;
uniform sampler2D uSdf;
in vec2 vUv;
out vec4 outP;
void main() {
  vec2 tx = 1.0 / vec2(${GNX}.0, ${GNY}.0);
  if (texture(uSdf, vUv).r <= 0.0 || texture(uVel, vUv).w < 0.5) { outP = vec4(0.0); return; }
  float rhs = texture(uRhs, vUv).r;
  float sum = 0.0; float diag = 0.0;
  vec2 offs[4] = vec2[4](vec2(-tx.x,0.0), vec2(tx.x,0.0), vec2(0.0,-tx.y), vec2(0.0,tx.y));
  for (int k = 0; k < 4; k++) {
    vec2 nuv = vUv + offs[k];
    if (texture(uSdf, nuv).r > 0.0) {
      diag += 1.0;
      if (texture(uVel, nuv).w > 0.5) sum += texture(uP, nuv).r;
    }
  }
  float p = diag > 0.0 ? (sum - rhs) / diag : 0.0;
  outP = vec4(clamp(p, -2000.0, 4000.0), 0.0, 0.0, 1.0);
}`;

const APPLY_P_FS = `#version 300 es
precision highp float;
uniform sampler2D uVel;
uniform sampler2D uP;
uniform sampler2D uSdf;
in vec2 vUv;
out vec4 outVel;
void main() {
  vec2 tx = 1.0 / vec2(${GNX}.0, ${GNY}.0);
  if (texture(uSdf, vUv).r <= 0.0) { outVel = vec4(0.0); return; }
  vec4 c = texture(uVel, vUv);
  float pC = texture(uP, vUv).r;
  float pL = texture(uSdf, vUv - vec2(tx.x, 0.0)).r <= 0.0 ? pC : texture(uP, vUv - vec2(tx.x, 0.0)).r;
  float pR = texture(uSdf, vUv + vec2(tx.x, 0.0)).r <= 0.0 ? pC : texture(uP, vUv + vec2(tx.x, 0.0)).r;
  float pT = texture(uSdf, vUv - vec2(0.0, tx.y)).r <= 0.0 ? pC : texture(uP, vUv - vec2(0.0, tx.y)).r;
  float pB = texture(uSdf, vUv + vec2(0.0, tx.y)).r <= 0.0 ? pC : texture(uP, vUv + vec2(0.0, tx.y)).r;
  vec2 v = c.xy - 0.5 * vec2(pR - pL, pB - pT);
  outVel = vec4(v, pC, c.w);
}`;

const SPLAT_VS = `#version 300 es
precision highp float;
uniform sampler2D uPosVel;
uniform sampler2D uMeta;
uniform vec2 uTexDim;
uniform float uPointSize;
uniform float uMassScale;
out vec4 vAttrs;
void main() {
  int w = int(uTexDim.x);
  ivec2 ij = ivec2(gl_VertexID % w, gl_VertexID / w);
  vec4 pv = texelFetch(uPosVel, ij, 0);
  if (pv.x < 0.0) {
    gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
    gl_PointSize = 0.0;
    vAttrs = vec4(0.0);
    return;
  }
  vec4 mt = texelFetch(uMeta, ij, 0);
  vec2 ndc = (pv.xy / vec2(${NX}.0, ${NY}.0)) * 2.0 - 1.0;
  gl_Position = vec4(ndc.x, -ndc.y, 0.0, 1.0);
  gl_PointSize = uPointSize;
  float spd = clamp(mix(mt.w, length(pv.zw), 0.35) / 68.0, 0.0, 1.4);
  vAttrs = vec4(uMassScale, spd, mt.x, mt.y);
}`;

const SPLAT_FS = `#version 300 es
precision highp float;
in vec4 vAttrs;
out vec4 outCol;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(p, p);
  if (r2 >= 1.0) discard;
  float t = 1.0 - r2;
  float w = t * t * vAttrs.x;
  outCol = vec4(w, w * vAttrs.y, w * vAttrs.z, w * vAttrs.w);
}`;

const BLUR_FS = `#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform vec2 uDir;
in vec2 vUv;
out vec4 outCol;
void main() {
  vec2 st = uDir / vec2(textureSize(uSrc, 0));
  vec4 c = texture(uSrc, vUv) * 0.265;
  c += (texture(uSrc, vUv + st) + texture(uSrc, vUv - st)) * 0.215;
  c += (texture(uSrc, vUv + st * 2.0) + texture(uSrc, vUv - st * 2.0)) * 0.112;
  c += (texture(uSrc, vUv + st * 3.0) + texture(uSrc, vUv - st * 3.0)) * 0.0405;
  outCol = c;
}`;

const COMPOSITE_FS = `#version 300 es
precision highp float;
uniform sampler2D uRaw;
uniform sampler2D uSmooth;
uniform sampler2D uSdf;
uniform sampler2D uGrid;
uniform int uViewMode;
uniform float uTime;
uniform float uExitGlow;
uniform float uFaucetGlow;
uniform vec4 uPorts; // inletX0, inletX1, exitX0, exitX1
uniform vec4 uBounds; // mazeY0, mazeY1, curX, curY
uniform vec2 uCursor; // radius, tool
in vec2 vUv;
out vec4 outColor;

float hash21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f*f*(3.0-2.0*f);
  return mix(mix(hash21(i), hash21(i+vec2(1,0)), u.x), mix(hash21(i+vec2(0,1)), hash21(i+vec2(1,1)), u.x), u.y);
}
float sdfAt(vec2 g) { return texture(uSdf, clamp(g / vec2(${NX}.0, ${NY}.0), vec2(0.001), vec2(0.999))).r; }

vec3 floorColor(vec2 g, bool dark) {
  vec2 uv = g / vec2(${NX}.0, ${NY}.0);
  float cd = length((uv - vec2(0.5, 0.48)) * vec2(1.25, 1.0));
  float sp = exp(-cd * cd * 1.45);
  vec3 b = dark ? mix(vec3(0.012,0.018,0.03), vec3(0.025,0.038,0.058), sp)
                : mix(vec3(0.032,0.048,0.072), vec3(0.068,0.098,0.138), sp);
  vec2 mn = abs(fract(g * 0.25) - 0.5);
  vec2 mj = abs(fract(g * 0.0625) - 0.5);
  float ga = dark ? 0.45 : 1.0;
  b += vec3(0.02,0.032,0.048) * smoothstep(0.45,0.495,max(mn.x,mn.y)) * 0.35 * ga;
  b += vec3(0.038,0.062,0.09) * smoothstep(0.465,0.498,max(mj.x,mj.y)) * 0.65 * ga;
  return b;
}

vec3 pressurePal(float t) {
  t = clamp(t, 0.0, 1.0);
  vec3 c0=vec3(0.04,0.09,0.24), c1=vec3(0.05,0.44,0.68), c2=vec3(0.12,0.80,0.66), c3=vec3(0.96,0.78,0.18), c4=vec3(0.98,0.28,0.18);
  if (t < 0.25) return mix(c0, c1, t*4.0);
  if (t < 0.50) return mix(c1, c2, (t-0.25)*4.0);
  if (t < 0.75) return mix(c2, c3, (t-0.50)*4.0);
  return mix(c3, c4, (t-0.75)*4.0);
}

void main() {
  vec2 uvTop = vec2(vUv.x, 1.0 - vUv.y);
  vec2 g = uvTop * vec2(${NX}.0, ${NY}.0);
  float sdf = sdfAt(g);
  float sh = mix(0.56, 1.0, smoothstep(-0.6, 2.4, sdfAt(g + vec2(-2.2, -2.6))));

  vec2 texel = 1.0 / vec2(textureSize(uSmooth, 0));
  vec4 sm = texture(uSmooth, vUv);
  vec4 raw = texture(uRaw, vUv);
  float smL = texture(uSmooth, vUv - vec2(texel.x * 1.4, 0.0)).r;
  float smR = texture(uSmooth, vUv + vec2(texel.x * 1.4, 0.0)).r;
  float smB = texture(uSmooth, vUv - vec2(0.0, texel.y * 1.4)).r;
  float smT = texture(uSmooth, vUv + vec2(0.0, texel.y * 1.4)).r;

  vec4 gf = texture(uGrid, uvTop);
  bool dark = (uViewMode == 1 || uViewMode == 3);
  vec3 floorC = floorColor(g, dark) * sh;
  vec3 col = floorC;

  float tau = sm.r;
  float rawTau = raw.r;
  float safeT = max(tau, 0.001);
  float safeR = max(rawTau, 0.001);
  float avgSpd = clamp(mix(sm.g / safeT, raw.g / safeR, 0.35), 0.0, 1.4);
  float avgDye = clamp(mix(sm.b / safeT, raw.b / safeR, 0.45), 0.0, 1.0);
  float avgFoam = clamp(mix(sm.a / safeT, raw.a / safeR, 0.60), 0.0, 1.2);
  float flowE = clamp(max(avgSpd, length(gf.xy) / 52.0 * 0.85), 0.0, 1.35);
  float alpha = clamp(max(smoothstep(0.14, 0.48, tau), smoothstep(0.08, 0.28, rawTau) * 0.92), 0.0, 1.0);

  if (uViewMode == 0 && alpha > 0.002) {
    vec3 N = normalize(vec3(-(smR - smL) * 2.1, -(smB - smT) * 2.1, 0.34));
    vec3 refF = floorColor(g - N.xy * 5.0, false) * sh;
    float curv = max(0.0, 4.0 * tau - (smL + smR + smT + smB));
    vec3 absorb = exp(-clamp(tau * 1.35, 0.0, 3.0) * vec3(1.45, 0.58, 0.24));
    float fm = smoothstep(0.08, 0.58, flowE);
    vec3 body = mix(vec3(0.015,0.115,0.275), vec3(0.035,0.52,0.78), fm);
    body = mix(body, vec3(0.24,0.86,0.98), smoothstep(0.45, 1.05, flowE) * 0.72);
    if (avgDye > 0.01) body = mix(body, mix(vec3(0.06,0.94,0.76), vec3(0.85,1.0,0.48), smoothstep(0.45,0.95,avgDye)), clamp(avgDye*1.15,0.0,0.92));
    vec3 liq = mix(body, refF * vec3(0.78,0.95,1.04) + body * 0.42, absorb * 0.55);
    liq += vec3(0.22,0.72,0.92) * curv * 0.65;
    float foamM = clamp(avgFoam * 0.85 - 0.12, 0.0, 1.0);
    liq = mix(liq, vec3(0.91,0.97,1.0), foamM * 0.82);
    float spec = pow(max(dot(N, normalize(vec3(-0.46,-0.68,1.57))), 0.0), 84.0) * 1.25;
    liq += vec3(0.88,0.97,1.0) * spec + vec3(0.42,0.78,0.98) * pow(1.0 - clamp(N.z,0.0,1.0), 3.0) * 0.42;
    liq *= mix(0.76, 1.0, smoothstep(0.0, 2.2, sdf));
    col = mix(floorC, liq, alpha);
  } else if (uViewMode == 1 && alpha > 0.002) {
    float fm = smoothstep(0.07, 0.50, flowE);
    vec3 bio = mix(vec3(0.025,0.032,0.13), vec3(0.04,0.78,0.96), fm);
    bio = mix(bio, mix(vec3(0.10,1.0,0.62), vec3(1.0,0.92,0.28), smoothstep(0.45,0.95,avgDye)), clamp(avgDye*1.25,0.0,0.96));
    col = mix(floorC, bio + vec3(0.6,0.95,1.0) * avgFoam * 0.4, alpha);
  } else if (uViewMode == 2 && alpha > 0.002) {
    float pn = log2(1.0 + max(0.0, gf.z) * 0.025) / 5.0;
    col = mix(floorC, pressurePal(pn), alpha * 0.95);
  } else if (uViewMode == 3) {
    float pa = clamp(rawTau * 1.65, 0.0, 1.0);
    float spd = clamp(raw.g / safeR, 0.0, 1.3);
    vec3 dc = mix(vec3(0.08,0.3,0.78), vec3(0.1,0.9,1.0), smoothstep(0.05,0.5,spd));
    dc = mix(dc, vec3(1.0,0.78,0.25), smoothstep(0.55,1.15,spd));
    col = floorC + dc * pa * 0.95;
  }

  float wm = smoothstep(0.22, -0.22, sdf);
  if (wm > 0.001) {
    float e = 0.55;
    vec2 wg = normalize(vec2(sdfAt(g+vec2(e,0))-sdfAt(g-vec2(e,0)), sdfAt(g+vec2(0,e))-sdfAt(g-vec2(0,e))) + 1e-4);
    float depth = max(0.0, -sdf);
    float onB = 1.0 - smoothstep(0.9, 1.65, depth);
    vec3 wN = normalize(vec3(wg * onB * 0.85, 0.75 + (1.0 - onB) * 0.45));
    vec3 kL = normalize(vec3(-0.55,-0.72,0.42));
    float diff = max(dot(wN, kL), 0.0);
    float sp = pow(max(dot(wN, normalize(kL + vec3(0,0,1))), 0.0), 32.0);
    vec3 wc = vec3(0.115,0.145,0.19) * (0.58 + 0.72 * diff) + vec3(0.24,0.31,0.40) * sp * 0.65;
    wc += vec3(0.05,0.24,0.36) * smoothstep(0.05, 0.45, tau) * onB;
    col = mix(col, wc, wm);
  }

  if (uCursor.y > 0.5) {
    float dc = length(g - uBounds.zw);
    float ring = exp(-abs(dc - uCursor.x) * 2.2);
    col = mix(col, vec3(0.35, 0.88, 1.0), clamp(ring * 0.85, 0.0, 0.9));
  }

  col = max(col, vec3(0.0));
  col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(s));
  }
  return s;
}

function link(gl, vsSrc, fsSrc) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fsSrc));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(p));
  }
  return p;
}

function makeTex(gl, w, h, internalFmt, fmt, type, filter = gl.LINEAR, data = null) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, internalFmt, w, h, 0, fmt, type, data);
  return t;
}

function makeFbo(gl, textures) {
  const f = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  const bufs = [];
  textures.forEach((t, i) => {
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0);
    bufs.push(gl.COLOR_ATTACHMENT0 + i);
  });
  gl.drawBuffers(bufs);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return f;
}

export class WebGL2FluidEngine {
  constructor(gl, canvas, initialMaze, options) {
    this.backend = 'webgl2';
    this.gl = gl;
    this.canvas = canvas;
    this.maze = initialMaze;

    this.texW = 512;
    this.texH = 512; // 262,144 particles on WebGL2 fallback
    this.maxParticles = this.texW * this.texH;
    this.restDens = 10.0;
    this.activeCount = 0;
    this.simTime = 0;
    this.frameIndex = 0;

    this.faucetOn = true;
    this.faucetRate = 1.0;
    this.gravityMag = 240.0;
    this.gravityAngle = Math.PI * 0.5;
    this.pressurizedMode = false;
    this.viewMode = 0;
    this.dyePulseRemaining = 0;
    this.brush = { active: false, x: 0, y: 0, vx: 0, vy: 0, radius: 14, mode: 0, hoverTool: 0 };

    this.stats = {
      liveParticles: 0,
      maxParticles: this.maxParticles,
      exitedPerSec: 0,
      totalExited: 0,
      avgSpeed: 18,
      splashEnergy: 0.25,
      progressPct: 0,
      solved: false,
      solveTimeSec: null,
      exitGlow: 0,
      faucetGlow: 1,
    };

    this._initGL();
    this.uploadMaze(initialMaze, true);
  }

  static async create(canvas, initialMaze, options = {}) {
    const gl = canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    if (!gl.getExtension('EXT_color_buffer_float')) return null;
    gl.getExtension('OES_texture_float_linear');
    return new WebGL2FluidEngine(gl, canvas, initialMaze, options);
  }

  _initGL() {
    const gl = this.gl;
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);

    this.progAdvect = link(gl, FULLSCREEN_VS, ADVECT_FS);
    this.progP2G = link(gl, P2G_VS, P2G_FS);
    this.progNorm = link(gl, FULLSCREEN_VS, GRID_NORM_FS);
    this.progRhs = link(gl, FULLSCREEN_VS, RHS_FS);
    this.progJacobi = link(gl, FULLSCREEN_VS, JACOBI_FS);
    this.progApplyP = link(gl, FULLSCREEN_VS, APPLY_P_FS);
    this.progSplat = link(gl, SPLAT_VS, SPLAT_FS);
    this.progBlur = link(gl, FULLSCREEN_VS, BLUR_FS);
    this.progComp = link(gl, FULLSCREEN_VS, COMPOSITE_FS);

    this.pvTex = [
      makeTex(gl, this.texW, this.texH, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST),
      makeTex(gl, this.texW, this.texH, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST),
    ];
    this.metaTex = [
      makeTex(gl, this.texW, this.texH, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.NEAREST),
      makeTex(gl, this.texW, this.texH, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.NEAREST),
    ];
    this.partFbo = [
      makeFbo(gl, [this.pvTex[0], this.metaTex[0]]),
      makeFbo(gl, [this.pvTex[1], this.metaTex[1]]),
    ];
    this.ping = 0;

    this.sdfTex = makeTex(gl, NX, NY, gl.R32F, gl.RED, gl.FLOAT, gl.LINEAR);
    this.accumTex = makeTex(gl, GNX, GNY, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.LINEAR);
    this.accumFbo = makeFbo(gl, [this.accumTex]);

    this.velPrevTex = makeTex(gl, GNX, GNY, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.LINEAR);
    this.velPrevFbo = makeFbo(gl, [this.velPrevTex]);
    this.velCurTex = makeTex(gl, GNX, GNY, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.LINEAR);
    this.velCurFbo = makeFbo(gl, [this.velCurTex]);

    this.rhsTex = makeTex(gl, GNX, GNY, gl.R32F, gl.RED, gl.FLOAT, gl.NEAREST);
    this.rhsFbo = makeFbo(gl, [this.rhsTex]);
    this.pTex = [
      makeTex(gl, GNX, GNY, gl.R32F, gl.RED, gl.FLOAT, gl.NEAREST),
      makeTex(gl, GNX, GNY, gl.R32F, gl.RED, gl.FLOAT, gl.NEAREST),
    ];
    this.pFbo = [makeFbo(gl, [this.pTex[0]]), makeFbo(gl, [this.pTex[1]])];
    this.pPing = 0;

    this.splatW = 960;
    this.splatH = 540;
    this.splatTex = makeTex(gl, this.splatW, this.splatH, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR);
    this.blurTempTex = makeTex(gl, this.splatW, this.splatH, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR);
    this.smoothTex = makeTex(gl, this.splatW, this.splatH, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR);
    this.splatFbo = makeFbo(gl, [this.splatTex]);
    this.blurTempFbo = makeFbo(gl, [this.blurTempTex]);
    this.smoothFbo = makeFbo(gl, [this.smoothTex]);
  }

  uploadWallData(maze) {
    this.maze = maze;
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.sdfTex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NX, NY, gl.RED, gl.FLOAT, maze.sdf);
  }

  uploadMaze(maze, resetFluid = true) {
    this.uploadWallData(maze);
    if (resetFluid) this.resetFluid();
  }

  resetFluid() {
    const gl = this.gl;
    this.activeCount = 0;
    this.simTime = 0;
    this.frameIndex = 0;
    this.stats.liveParticles = 0;
    this.stats.solved = false;
    this.stats.solveTimeSec = null;
    this.stats.exitGlow = 0;
    this.stats.progressPct = 0;

    const initData = new Float32Array(this.maxParticles * 4);
    for (let i = 0; i < this.maxParticles; i++) {
      initData[i * 4] = -10.0;
      initData[i * 4 + 1] = -10.0;
    }
    for (let k = 0; k < 2; k++) {
      gl.bindTexture(gl.TEXTURE_2D, this.pvTex[k]);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.texW, this.texH, gl.RGBA, gl.FLOAT, initData);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.pFbo[k]);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  setParticleTier() { /* WebGL2 fallback stays fixed at 262K for speed */ }
  triggerDyePulse(sec = 2.6) { this.dyePulseRemaining = Math.max(this.dyePulseRemaining, sec); }
  setBrush(s) { Object.assign(this.brush, s); }

  _bindTex(unit, tex, prog, name) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(gl.getUniformLocation(prog, name), unit);
  }

  step(paused = false) {
    const gl = this.gl;
    const m = this.maze;
    gl.bindVertexArray(this.vao);
    this.frameIndex++;

    if (!paused) {
      this.simTime += FIXED_DT;
      if (this.dyePulseRemaining > 0) this.dyePulseRemaining = Math.max(0, this.dyePulseRemaining - FIXED_DT);
      const emit = this.faucetOn ? Math.round(420 * this.faucetRate) : 0;
      const bEmit = this.brush.active && (this.brush.mode === 1 || this.brush.mode === 2) ? 300 : 0;
      this.activeCount = Math.min(this.maxParticles, this.activeCount + emit + bEmit);
      this.stats.liveParticles = this.activeCount;
      this.stats.faucetGlow += ((this.faucetOn ? 1 : 0) - this.stats.faucetGlow) * 0.12;

      const src = this.ping;
      const dst = 1 - this.ping;

      // 1. Advect + G2P + Emit
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.partFbo[dst]);
      gl.viewport(0, 0, this.texW, this.texH);
      gl.disable(gl.BLEND);
      gl.useProgram(this.progAdvect);
      this._bindTex(0, this.pvTex[src], this.progAdvect, 'uPosVel');
      this._bindTex(1, this.metaTex[src], this.progAdvect, 'uMeta');
      this._bindTex(2, this.sdfTex, this.progAdvect, 'uSdf');
      this._bindTex(3, this.velCurTex, this.progAdvect, 'uGridVel');
      this._bindTex(4, this.velPrevTex, this.progAdvect, 'uGridPrev');
      this._bindTex(5, this.accumTex, this.progAdvect, 'uDensity');
      const gx = this.pressurizedMode ? 0 : Math.cos(this.gravityAngle) * this.gravityMag;
      const gy = this.pressurizedMode ? 0 : Math.sin(this.gravityAngle) * this.gravityMag;
      gl.uniform4f(gl.getUniformLocation(this.progAdvect, 'uSim'), FIXED_DT, gx, gy, this.restDens);
      gl.uniform4f(gl.getUniformLocation(this.progAdvect, 'uInlet'), m.inlet.x0, m.inlet.x1, m.inlet.y, 46.0);
      gl.uniform4f(gl.getUniformLocation(this.progAdvect, 'uExit'), m.exit.x0, m.exit.x1, this.faucetOn ? 1 : 0, this.dyePulseRemaining > 0 ? 1 : 0);
      gl.uniform4f(gl.getUniformLocation(this.progAdvect, 'uBrush'), this.brush.x, this.brush.y, this.brush.radius, this.brush.active ? this.brush.mode : 0);
      gl.uniform4f(gl.getUniformLocation(this.progAdvect, 'uBrushVel'), this.brush.vx, this.brush.vy, this.frameIndex % 997, this.activeCount);
      gl.uniform2f(gl.getUniformLocation(this.progAdvect, 'uTexDim'), this.texW, this.texH);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      this.ping = dst;

      // 2. P2G additive point scatter
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.accumFbo);
      gl.viewport(0, 0, GNX, GNY);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (this.activeCount > 0) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.useProgram(this.progP2G);
        this._bindTex(0, this.pvTex[this.ping], this.progP2G, 'uPosVel');
        gl.uniform2f(gl.getUniformLocation(this.progP2G, 'uTexDim'), this.texW, this.texH);
        gl.drawArrays(gl.POINTS, 0, this.activeCount);
        gl.disable(gl.BLEND);
      }

      // 3. Grid normalize -> velPrev
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.velPrevFbo);
      gl.viewport(0, 0, GNX, GNY);
      gl.useProgram(this.progNorm);
      this._bindTex(0, this.accumTex, this.progNorm, 'uAccum');
      this._bindTex(1, this.sdfTex, this.progNorm, 'uSdf');
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // 4. Build RHS
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.rhsFbo);
      gl.useProgram(this.progRhs);
      this._bindTex(0, this.velPrevTex, this.progRhs, 'uVel');
      this._bindTex(1, this.sdfTex, this.progRhs, 'uSdf');
      gl.uniform1f(gl.getUniformLocation(this.progRhs, 'uRestDens'), this.restDens);
      gl.uniform4f(gl.getUniformLocation(this.progRhs, 'uPressMode'), this.pressurizedMode ? 1 : 0, 22.0, m.inlet.x0, m.inlet.x1);
      gl.uniform1f(gl.getUniformLocation(this.progRhs, 'uInletRowMax'), m.y0 + m.wall + 8.0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // 5. Warm-started Jacobi pressure iterations
      gl.useProgram(this.progJacobi);
      this._bindTex(1, this.rhsTex, this.progJacobi, 'uRhs');
      this._bindTex(2, this.velPrevTex, this.progJacobi, 'uVel');
      this._bindTex(3, this.sdfTex, this.progJacobi, 'uSdf');
      for (let it = 0; it < 28; it++) {
        const ps = this.pPing;
        const pd = 1 - ps;
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.pFbo[pd]);
        this._bindTex(0, this.pTex[ps], this.progJacobi, 'uP');
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        this.pPing = pd;
      }

      // 6. Apply pressure gradient -> velCur
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.velCurFbo);
      gl.useProgram(this.progApplyP);
      this._bindTex(0, this.velPrevTex, this.progApplyP, 'uVel');
      this._bindTex(1, this.pTex[this.pPing], this.progApplyP, 'uP');
      this._bindTex(2, this.sdfTex, this.progApplyP, 'uSdf');
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // Render Pass 1: Splat particles
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.splatFbo);
    gl.viewport(0, 0, this.splatW, this.splatH);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (this.activeCount > 0) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(this.progSplat);
      this._bindTex(0, this.pvTex[this.ping], this.progSplat, 'uPosVel');
      this._bindTex(1, this.metaTex[this.ping], this.progSplat, 'uMeta');
      gl.uniform2f(gl.getUniformLocation(this.progSplat, 'uTexDim'), this.texW, this.texH);
      gl.uniform1f(gl.getUniformLocation(this.progSplat, 'uPointSize'), 7.5);
      gl.uniform1f(gl.getUniformLocation(this.progSplat, 'uMassScale'), 0.16);
      gl.drawArrays(gl.POINTS, 0, this.activeCount);
      gl.disable(gl.BLEND);
    }

    // Blur H + V
    gl.useProgram(this.progBlur);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.blurTempFbo);
    this._bindTex(0, this.splatTex, this.progBlur, 'uSrc');
    gl.uniform2f(gl.getUniformLocation(this.progBlur, 'uDir'), 1.2, 0.0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.smoothFbo);
    this._bindTex(0, this.blurTempTex, this.progBlur, 'uSrc');
    gl.uniform2f(gl.getUniformLocation(this.progBlur, 'uDir'), 0.0, 1.2);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Final optical composite to screen
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(this.progComp);
    this._bindTex(0, this.splatTex, this.progComp, 'uRaw');
    this._bindTex(1, this.smoothTex, this.progComp, 'uSmooth');
    this._bindTex(2, this.sdfTex, this.progComp, 'uSdf');
    this._bindTex(3, this.velCurTex, this.progComp, 'uGrid');
    gl.uniform1i(gl.getUniformLocation(this.progComp, 'uViewMode'), this.viewMode);
    gl.uniform1f(gl.getUniformLocation(this.progComp, 'uTime'), this.simTime);
    gl.uniform1f(gl.getUniformLocation(this.progComp, 'uExitGlow'), this.stats.exitGlow);
    gl.uniform1f(gl.getUniformLocation(this.progComp, 'uFaucetGlow'), this.stats.faucetGlow);
    gl.uniform4f(gl.getUniformLocation(this.progComp, 'uPorts'), m.inlet.x0, m.inlet.x1, m.exit.x0, m.exit.x1);
    gl.uniform4f(gl.getUniformLocation(this.progComp, 'uBounds'), m.y0, m.y0 + m.mazeH, this.brush.x, this.brush.y);
    gl.uniform2f(gl.getUniformLocation(this.progComp, 'uCursor'), this.brush.radius, this.brush.hoverTool);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  resize(w, h) {
    this.canvas.width = Math.max(2, w | 0);
    this.canvas.height = Math.max(2, h | 0);
  }

  destroy() {
    // WebGL context cleanup handled by GC on unmount
  }
}
