// All GLSL ES 3.00 sources.

const HASH = `
float hash11(float p){
  vec3 p3 = fract(vec3(p) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
vec2 hash21(float p){
  vec3 p3 = fract(vec3(p) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}
float vnoise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p);
  f = f*f*(3.0-2.0*f);
  float a = hash11(i.x + i.y*57.0);
  float b = hash11(i.x + 1.0 + i.y*57.0);
  float c = hash11(i.x + (i.y+1.0)*57.0);
  float d = hash11(i.x + 1.0 + (i.y+1.0)*57.0);
  return mix(mix(a,b,f.x), mix(c,d,f.x), f.y);
}
float fbm(vec2 p){
  float s = 0.0, a = 0.5;
  for (int i=0;i<4;i++){ s += a*vnoise(p); p *= 2.03; a *= 0.5; }
  return s;
}
`;

const CAMERA = `
uniform vec2 uDomain;
uniform vec2 uView;
uniform vec2 uCam;
vec2 toWorld(vec2 uv){ return (uv - 0.5) * uView + uCam; }
vec2 toScreen(vec2 p){ return (p - uCam) / uView + 0.5; }
`;

export const VS_QUAD = `#version 300 es
precision highp float;
layout(location=0) in vec2 aPos;
out vec2 vUv;
void main(){
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

/* ------------------------------------------------------------------ */
/* Particle passes                                                     */
/* ------------------------------------------------------------------ */

export const VS_PARTICLE = `#version 300 es
precision highp float;
uniform sampler2D uState;
uniform vec2 uPTex;
uniform float uPointSize;
uniform float uScale;
uniform float uRelease;
uniform float uActive;
uniform float uH;
out vec2 vVel;
out float vSpeed;
out float vSurf;
out float vSeed;
${HASH}
${CAMERA}
void main(){
  int id = gl_VertexID;
  float idx = float(id);
  if (idx >= uActive) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vVel = vec2(0.0); vSpeed = 0.0; vSurf = 0.0; vSeed = 0.0;
    return;
  }
  ivec2 tc = ivec2(id % int(uPTex.x), id / int(uPTex.x));
  vec4 s = texelFetch(uState, tc, 0);
  vec2 p = s.xy;
  vec2 v = s.zw;
  float seed = hash11(idx + 7.13);
  vSeed = seed;
  vVel = v;
  vSpeed = length(v);
  if (seed >= uRelease) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vSurf = 0.0;
    return;
  }
  vec2 sp = toScreen(p);
  gl_Position = vec4(sp * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = clamp(uPointSize * uScale, 1.0, 96.0);
  vSurf = 0.0;
}`;

export const VS_PARTICLE_RENDER = `#version 300 es
precision highp float;
uniform sampler2D uState;
uniform sampler2D uDens;
uniform vec2 uPTex;
uniform float uPointSize;
uniform float uScale;
uniform float uRelease;
uniform float uActive;
uniform float uRho0;
out vec2 vVel;
out float vSpeed;
out float vSurf;
out float vSeed;
${HASH}
${CAMERA}
void main(){
  int id = gl_VertexID;
  float idx = float(id);
  if (idx >= uActive) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vVel = vec2(0.0); vSpeed = 0.0; vSurf = 0.0; vSeed = 0.0;
    return;
  }
  ivec2 tc = ivec2(id % int(uPTex.x), id / int(uPTex.x));
  vec4 s = texelFetch(uState, tc, 0);
  vec2 p = s.xy;
  vec2 v = s.zw;
  float seed = hash11(idx + 7.13);
  vSeed = seed;
  vVel = v;
  vSpeed = length(v);
  if (seed >= uRelease) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vSurf = 0.0;
    return;
  }
  vec2 sp = toScreen(p);
  gl_Position = vec4(sp * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = clamp(uPointSize * uScale, 1.0, 96.0);
  float rho = texture(uDens, p / uDomain).r;
  vSurf = 1.0 - smoothstep(uRho0 * 0.45, uRho0 * 1.15, rho);
}`;

export const FS_SPLAT = `#version 300 es
precision highp float;
in vec2 vVel;
in float vSpeed;
in float vSurf;
in float vSeed;
uniform float uMass;
uniform float uH;
out vec4 frag;
void main(){
  vec2 d = (gl_PointCoord - 0.5) * 2.0 * uH;
  float r2 = dot(d, d);
  if (r2 > uH * uH) discard;
  float w = exp(-2.0 * r2 / (uH * uH));
  float m = w * uMass;
  frag = vec4(m, m * vVel.x, m * vVel.y, m);
}`;

export const FS_PARTICLE = `#version 300 es
precision highp float;
in vec2 vVel;
in float vSpeed;
in float vSurf;
in float vSeed;
uniform float uAlpha;
uniform vec3 uCool;
uniform vec3 uHot;
out vec4 frag;
void main(){
  vec2 d = gl_PointCoord - 0.5;
  float r2 = dot(d, d) * 4.0;
  if (r2 > 1.0) discard;
  float fall = exp(-r2 * 2.6);
  float sp = clamp(vSpeed / 260.0, 0.0, 1.0);
  vec3 col = mix(uCool, uHot, sp * 0.85 + vSurf * 0.35);
  float a = uAlpha * fall * (0.25 + vSurf * 1.5 + sp * 0.7);
  frag = vec4(col * a, a);
}`;

/* ------------------------------------------------------------------ */
/* Simulation: integrate                                               */
/* ------------------------------------------------------------------ */

export const FS_INTEGRATE = `#version 300 es
precision highp float;
uniform vec2 uDomain;
uniform sampler2D uState;
uniform sampler2D uFlow;
uniform vec4 uMaze; // mx, mazeY, mazeW, mazeH
uniform vec2 uPTex;
uniform float uDt;
uniform float uGravity;
uniform float uRelease;
uniform float uActive;
uniform vec2 uEmit;
uniform vec2 uEmitSize;
uniform vec2 uEmitVel;
uniform float uCollectY;
uniform float uFlowSpeed;
uniform float uTime;
out vec4 frag;
${HASH}
void main(){
  ivec2 tc = ivec2(gl_FragCoord.xy);
  float idx = float(tc.y) * uPTex.x + float(tc.x);
  vec4 s = texelFetch(uState, tc, 0);
  if (idx >= uActive) { frag = s; return; }
  float seed = hash11(idx + 7.13);
  if (seed >= uRelease) { frag = s; return; }

  vec2 p = s.xy;
  vec2 v = s.zw;

  // maze-space uv for the flow field
  vec2 muv = vec2((p.x - uMaze.x) / uMaze.z, 1.0 - (p.y - uMaze.y) / uMaze.w);
  vec4 fl = texture(uFlow, clamp(muv, 0.0, 1.0));
  vec2 fdir = fl.gb;

  float inside = step(uMaze.y, p.y);
  vec2 tgt = fdir * uFlowSpeed + vec2(0.0, -uGravity * 0.22);
  // above the maze: free fall toward the inlet
  if (p.y > uMaze.y + uMaze.w) tgt = vec2(0.0, -uGravity);

  v += (tgt - v) * min(1.0, uDt * 9.0);

  // curl-ish noise for a fluid look
  vec2 np0 = p * 0.02 + vec2(uTime * 0.6);
  vec2 cid = floor(np0);
  vec2 n = vec2(
    hash11(cid.x + cid.y * 57.0 + 1.7),
    hash11(cid.x * 1.3 + cid.y * 7.7 + 4.3)
  ) - 0.5;
  v += n * uFlowSpeed * 0.35;

  vec2 np = p + v * uDt;

  // keep inside the domain horizontally
  float m = 4.0;
  if (np.x < m) np.x = m;
  if (np.x > uDomain.x - m) np.x = uDomain.x - m;
  if (np.y > uDomain.y - m) np.y = uDomain.y - m;

  vec2 jit = hash21(idx * 1.7 + floor(uTime * 60.0)) - 0.5;
  if (np.y < uCollectY) { np = uEmit + jit * uEmitSize; v = uEmitVel; }

  if (!(np.x == np.x) || !(np.y == np.y) || !(v.x == v.x) || !(v.y == v.y)) {
    np = uEmit + jit * uEmitSize;
    v = uEmitVel;
  }
  frag = vec4(np, v);
}`;

/* ------------------------------------------------------------------ */
/* Scene passes                                                        */
/* ------------------------------------------------------------------ */

export const FS_BG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 frag;
${HASH}
${CAMERA}
uniform float uTime;
uniform vec3 uBgA;
uniform vec3 uBgB;
void main(){
  vec2 p = toWorld(vUv);
  vec2 c = (vUv - 0.5);
  float r = length(c * vec2(1.0, 1.0)) * 1.35;
  vec3 col = mix(uBgB, uBgA, smoothstep(0.9, 0.05, r));
  float g = fbm(p * 0.0035 + vec2(uTime * 0.01, 0.0));
  col += (g - 0.5) * 0.035;
  vec2 grid = abs(fract(p / 40.0) - 0.5);
  float lines = smoothstep(0.48, 0.5, max(grid.x, grid.y));
  col += lines * 0.012;
  col *= 1.0 - smoothstep(0.55, 1.25, r) * 0.55;
  frag = vec4(col, 1.0);
}`;

export const FS_WALL = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 frag;
${HASH}
${CAMERA}
uniform sampler2D uWall;
uniform float uTime;
uniform vec3 uWallCol;
uniform vec3 uEdgeCol;
void main(){
  vec2 p = toWorld(vUv);
  vec4 w = texture(uWall, p / uDomain);
  float sd = w.r;
  vec2 n = w.gb;
  float solid = step(sd, 0.0);
  float a = abs(sd);

  float grain = fbm(p * 0.09) * 0.5 + fbm(p * 0.31) * 0.25;
  float top = clamp(n.y * 0.5 + 0.5, 0.0, 1.0);

  vec3 stone = uWallCol * (0.60 + grain * 0.62) * (0.68 + top * 0.60);
  vec3 open  = vec3(0.006, 0.011, 0.022) + vec3(0.004, 0.007, 0.012) * grain;

  float glow = exp(-a * 0.50);
  float core = exp(-a * 2.6);
  float halo = exp(-max(sd, 0.0) * 0.045) * (1.0 - solid);

  vec3 col = mix(open, stone, solid);
  col += uEdgeCol * halo * 0.14;
  col += uEdgeCol * glow * 0.34;
  col += vec3(0.72, 0.92, 1.0) * core * 0.42;
  col *= mix(0.72, 1.0, smoothstep(0.0, 34.0, max(sd, 0.0)));

  frag = vec4(col, 1.0);
}`;

export const FS_WATER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 frag;
${HASH}
${CAMERA}
uniform sampler2D uDens;
uniform float uRho0;
uniform float uTime;
uniform vec3 uShallow;
uniform vec3 uDeep;
uniform vec3 uFoam;
void main(){
  vec2 p = toWorld(vUv);
  vec2 pw = p / uDomain;
  vec4 dn = texture(uDens, pw);
  float d = dn.r;
  float m = smoothstep(uRho0 * 0.20, uRho0 * 0.52, d);
  if (m <= 0.002) { frag = vec4(0.0); return; }

  vec2 ex = vec2(1.6 / uDomain.x, 0.0);
  vec2 ey = vec2(0.0, 1.6 / uDomain.y);
  float rxp = texture(uDens, pw + ex).r;
  float rxm = texture(uDens, pw - ex).r;
  float ryp = texture(uDens, pw + ey).r;
  float rym = texture(uDens, pw - ey).r;
  vec2 g = vec2(rxp - rxm, ryp - rym) * 0.3125;
  float gl2 = length(g);

  vec3 nrm = normalize(vec3(-g * 2.6, 1.0));
  vec3 L = normalize(vec3(-0.45, 0.72, 0.55));
  float diff = max(dot(nrm, L), 0.0);
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  float spec = pow(max(dot(nrm, H), 0.0), 64.0);
  float fres = pow(1.0 - clamp(nrm.z, 0.0, 1.0), 3.0);

  float depth = clamp(d / uRho0 - 0.85, 0.0, 1.6);
  vec3 col = mix(uShallow, uDeep, clamp(depth * 0.75, 0.0, 1.0));
  col *= 0.72 + diff * 0.5;
  col += uFoam * spec * 0.85;
  col += vec3(0.18, 0.42, 0.62) * fres * 0.55;

  float speed = length(dn.gb) / max(d, 1e-3);
  float turb = clamp(speed / 190.0, 0.0, 1.0);
  float foam = smoothstep(0.30, 0.95, gl2 * 1.5) * m;
  foam += turb * 0.25 * m * smoothstep(0.25, 0.7, m);
  float rip = fbm(p * 0.055 + vec2(uTime * 0.5, -uTime * 0.35));
  foam += rip * 0.10 * turb;
  col = mix(col, uFoam, clamp(foam, 0.0, 0.85));

  float alpha = clamp(m * 1.15, 0.0, 1.0);
  frag = vec4(col * alpha, alpha);
}`;

export const VS_PATH = `#version 300 es
precision highp float;
layout(location=0) in vec2 aPos;
layout(location=1) in float aT;
uniform vec2 uView;
uniform vec2 uCam;
uniform float uScale;
uniform float uSize;
out float vT;
void main(){
  vec2 sp = (aPos - uCam) / uView + 0.5;
  gl_Position = vec4(sp * 2.0 - 1.0, 0.0, 1.0);
  vT = aT;
  gl_PointSize = clamp(uSize * uScale, 1.0, 128.0);
}`;

export const FS_PATHGLOW = `#version 300 es
precision highp float;
in float vT;
uniform float uTime;
uniform float uAmount;
uniform vec3 uCol;
out vec4 frag;
void main(){
  vec2 d = gl_PointCoord - 0.5;
  float r2 = dot(d, d) * 4.0;
  if (r2 > 1.0) discard;
  float fall = exp(-r2 * 2.2);
  float pulse = 0.5 + 0.5 * sin(uTime * 5.0 - vT * 26.0);
  float a = uAmount * fall * (0.30 + pulse * 0.85);
  if (a <= 0.002) discard;
  frag = vec4(uCol * a, a);
}`;

export const FS_EMITTER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 frag;
${CAMERA}
uniform vec2 uEmit;
uniform vec2 uEmitSize;
uniform float uTime;
uniform float uRate;
uniform vec3 uCol;
void main(){
  vec2 p = toWorld(vUv);
  vec2 d = abs(p - uEmit) - uEmitSize * 0.5;
  float box = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
  float ring = exp(-abs(box) * 0.10);
  float glow = exp(-max(box, 0.0) * 0.035);
  float pulse = 0.6 + 0.4 * sin(uTime * 6.0);
  float a = (ring * 0.5 + glow * 0.22) * uRate * pulse;
  if (a <= 0.002) { frag = vec4(0.0); return; }
  frag = vec4(uCol * a, a);
}`;

/* ------------------------------------------------------------------ */
/* Flow sensor (exit metering)                                         */
/* ------------------------------------------------------------------ */

export const FS_FLOW = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 frag;
uniform sampler2D uDens;
uniform sampler2D uPrev;
uniform vec4 uRegion;
uniform float uDt;
uniform float uDecay;
void main(){
  vec4 prev = texture(uPrev, vUv);
  float s = 0.0;
  for (int i = 0; i < 4; i++) {
    for (int j = 0; j < 4; j++) {
      vec2 uv = uRegion.xy + (uRegion.zw - uRegion.xy) * vec2(float(i) / 3.0, float(j) / 3.0);
      s += texture(uDens, uv).r;
    }
  }
  s /= 16.0;
  float inst = s;
  float cum = prev.g + s * uDt;
  frag = vec4(inst, cum, prev.b * uDecay + inst * (1.0 - uDecay), prev.a);
}`;

/* ------------------------------------------------------------------ */
/* Post                                                                */
/* ------------------------------------------------------------------ */

export const FS_BRIGHT = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 frag;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uThreshold;
void main(){
  vec3 c = texture(uTex, vUv).rgb;
  c += texture(uTex, vUv + vec2(uTexel.x, 0.0)).rgb;
  c += texture(uTex, vUv + vec2(0.0, uTexel.y)).rgb;
  c += texture(uTex, vUv - vec2(uTexel.x, uTexel.y)).rgb;
  c *= 0.25;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float k = smoothstep(uThreshold, uThreshold + 0.55, l);
  frag = vec4(c * k, 1.0);
}`;

export const FS_BLUR = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 frag;
uniform sampler2D uTex;
uniform vec2 uDir;
void main(){
  vec3 c = texture(uTex, vUv).rgb * 0.227027;
  vec2 o1 = uDir * 1.3846153846;
  vec2 o2 = uDir * 3.2307692308;
  c += (texture(uTex, vUv + o1).rgb + texture(uTex, vUv - o1).rgb) * 0.3162162162;
  c += (texture(uTex, vUv + o2).rgb + texture(uTex, vUv - o2).rgb) * 0.0702702703;
  frag = vec4(c, 1.0);
}`;

export const FS_COMPOSITE = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 frag;
uniform sampler2D uScene;
uniform sampler2D uBloomA;
uniform sampler2D uBloomB;
uniform float uBloom;
uniform float uTime;
uniform float uExposure;
uniform vec2 uRes;
${HASH}
vec3 aces(vec3 x){
  const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}
void main(){
  vec3 col = texture(uScene, vUv).rgb;
  vec3 bl = texture(uBloomA, vUv).rgb * 0.62 + texture(uBloomB, vUv).rgb * 0.9;
  col += bl * uBloom;
  col *= uExposure;
  col = aces(col);
  vec2 c = vUv - 0.5;
  float vig = 1.0 - dot(c, c) * 0.72;
  col *= vig;
  float gr = hash11(vUv.x * 913.0 + vUv.y * 577.0 + floor(uTime * 24.0)) - 0.5;
  col += gr * 0.012;
  col = pow(max(col, 0.0), vec3(1.0 / 2.2));
  frag = vec4(col, 1.0);
}`;