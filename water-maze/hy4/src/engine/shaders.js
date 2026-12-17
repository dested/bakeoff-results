export const FULL_VS = `#version 300 es
precision highp float;
out vec2 vUv;
void main(){
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`

export const SPLAT_VS = (mode) => `#version 300 es
precision highp float;
layout(location=0) in vec4 aState;
uniform vec2 uWorld;
uniform float uTime, uBirth0, uBirthStep, uPointSize, uInletWidth;
out vec2 vVel;
out float vAlive;
void main(){
  float birth = uBirth0 + float(gl_VertexID) * uBirthStep;
  vec2 p = aState.xy;
  float alive = step(birth, uTime) * step(-900.0, p.y);
  vAlive = alive;
  vVel = aState.zw;
  vec2 uv = vec2(p.x / uWorld.x, 1.0 - p.y / uWorld.y);
  gl_Position = alive > 0.5 ? vec4(uv * 2.0 - 1.0, 0.0, 1.0) : vec4(-3.0, -3.0, 0.0, 1.0);
  gl_PointSize = uPointSize;
}`

export const GRID_FS = `#version 300 es
precision highp float;
in vec2 vVel;
in float vAlive;
uniform float uPointSize, uKernel, uVelScale;
out vec4 o;
void main(){
  if(vAlive < 0.5) discard;
  vec2 c = (gl_PointCoord - 0.5) * uPointSize;
  float q = length(c) / uKernel;
  if(q >= 1.0) discard;
  float w = 1.0 - q;
  float d = w * w;
  o = vec4(d, vVel * d * uVelScale, w * w * w);
}`

export const COV_FS = `#version 300 es
precision highp float;
in vec2 vVel;
in float vAlive;
uniform float uPointSize, uKernel, uSpeedScale;
out vec4 o;
void main(){
  if(vAlive < 0.5) discard;
  vec2 c = (gl_PointCoord - 0.5) * uPointSize;
  float q = length(c) / uKernel;
  if(q >= 1.0) discard;
  float w = 1.0 - q;
  float d = w * w;
  o = vec4(d, length(vVel) * d * uSpeedScale, d, w * w * w);
}`

export const UPDATE_VS = `#version 300 es
precision highp float;
layout(location=0) in vec4 aState;
uniform sampler2D uGrid;
uniform sampler2D uField;
uniform vec2 uWorld, uCell, uInlet, uGridTexel;
uniform float uTime, uDt, uBirth0, uBirthStep;
uniform float uK, uKnear, uCohesion, uRho0, uVisc, uGravity, uDamp;
uniform float uMaxSpeed, uRadius, uInletSpeed, uInletWidth, uVelScale, uBirthJitter, uRhoScale;
uniform vec4 uPour;
out vec4 vState;
float hash(float n){ return fract(sin(n * 0.01713) * 43758.5453123); }
vec2 spawn(float id, float salt){
  float a = hash(id * 1.371 + salt * 7.13 + 1.0);
  float b = hash(id * 2.713 + salt * 3.71 + 9.0);
  return uInlet + vec2((a - 0.5) * uInletWidth, (b - 0.5) * uBirthJitter);
}
void main(){
  float id = float(gl_VertexID);
  float birth = uBirth0 + id * uBirthStep;
  gl_PointSize = 1.0;
  gl_Position = vec4(0.0);
  if(uTime < birth){ vState = vec4(0.0, -1000.0, 0.0, 0.0); return; }
  vec2 p = aState.xy, v = aState.zw;
  if(p.y < -900.0){
    p = spawn(id, floor(uTime * 3.0));
    v = vec2((hash(id * 3.17 + 4.0) - 0.5) * 14.0, uInletSpeed);
    vState = vec4(p, v);
    return;
  }
  if(uPour.w > 0.0){
    float salt = floor(uTime * 30.0);
    float r = hash(id * 7.137 + salt * 11.31);
    if(r < uPour.w){
      float a = hash(id * 3.91 + salt * 0.73) * 6.2831853;
      float d = sqrt(hash(id * 9.31 + salt * 0.37)) * uPour.z;
      p = uPour.xy + vec2(cos(a), sin(a)) * d;
      v = vec2(0.0, uInletSpeed * 0.5);
      vState = vec4(p, v);
      return;
    }
  }
  vec2 uv = vec2(p.x / uWorld.x, 1.0 - p.y / uWorld.y);
  vec2 e = uGridTexel;
  vec4 c  = texture(uGrid, uv);
  vec4 xp = texture(uGrid, uv + vec2(e.x, 0.0)), xm = texture(uGrid, uv - vec2(e.x, 0.0));
  vec4 yp = texture(uGrid, uv + vec2(0.0, e.y)), ym = texture(uGrid, uv - vec2(0.0, e.y));
  vec2 gRho  = vec2(xp.r - xm.r, -(yp.r - ym.r)) * uRhoScale / (2.0 * uCell.x);
  vec2 gNear = vec2(xp.a - xm.a, -(yp.a - ym.a)) * uRhoScale / (2.0 * uCell.x);
  float rho = c.r * uRhoScale;
  vec2 F = -uK * gRho - uKnear * gNear;
  F += uCohesion * gRho * clamp((uRho0 - rho) / uRho0, 0.0, 1.0);
  vec2 vavg = c.r > 0.05 ? c.gb / (c.r * uVelScale) : v;
  v += (vavg - v) * uVisc;
  F += vec2(0.0, uGravity);
  v += F * uDt;
  v *= uDamp;
  float sp = length(v);
  if(sp > uMaxSpeed) v *= uMaxSpeed / sp;
  p += v * uDt;
  vec4 f = texture(uField, vec2(p.x / uWorld.x, 1.0 - p.y / uWorld.y));
  float sd = (f.r * 2.0 - 1.0) * 64.0;
  if(sd < uRadius){
    vec2 n = normalize((f.gb * 2.0 - 1.0) + vec2(0.0001, 0.0));
    p += n * min(uRadius - sd, 12.0);
    float vn = dot(v, n);
    if(vn < 0.0) v -= n * vn;
    v *= 0.92;
  }
  if(p.y > uWorld.y + 6.0 || p.x < -10.0 || p.x > uWorld.x + 10.0 || p.y < -40.0){
    p = spawn(id, floor(uTime * 5.0));
    v = vec2((hash(id * 5.31 + 2.0) - 0.5) * 12.0, uInletSpeed);
  }
  vState = vec4(p, v);
}`

export const UPDATE_FS = `#version 300 es
precision highp float;
out vec4 o;
void main(){ o = vec4(0.0); }`

export const SENSOR_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uGrid;
uniform vec2 uWorld, uExit;
uniform vec2 uCheck[28];
uniform float uThreshold;
out vec4 o;
void main(){
  float reach = 0.0;
  for(int i = 0; i < 28; i++){
    vec2 uv = vec2(uCheck[i].x / uWorld.x, 1.0 - uCheck[i].y / uWorld.y);
    float d = texture(uGrid, uv).r;
    if(d > uThreshold) reach = float(i + 1) / 28.0;
  }
  vec2 eu = vec2(uExit.x / uWorld.x, 1.0 - uExit.y / uWorld.y);
  float ex = texture(uGrid, eu).r;
  o = vec4(reach, ex > uThreshold * 0.5 ? 1.0 : 0.0, clamp(ex / 800.0, 0.0, 1.0), 1.0);
}`

export const COMPOSITE_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uCov, uField, uPath;
uniform vec2 uCovTexel, uWorld, uInlet, uExit;
uniform float uTime, uProgress, uSolved, uMassScale, uPitch, uIntro;
out vec4 o;

float hash21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.0-2.0*f);
  return mix(mix(hash21(i), hash21(i+vec2(1,0)), f.x), mix(hash21(i+vec2(0,1)), hash21(i+vec2(1,1)), f.x), f.y);
}

vec3 background(vec2 uv){
  vec2 wp = vec2(uv.x * uWorld.x, (1.0 - uv.y) * uWorld.y);
  float sdf = (texture(uField, uv).r * 2.0 - 1.0) * 64.0;
  vec2 n = texture(uField, uv).gb * 2.0 - 1.0;
  float wall = 1.0 - smoothstep(-0.9, 0.9, sdf);
  float ao = texture(uField, uv).a;
  vec2 g = abs(fract(wp / (uPitch * 0.5)) - 0.5);
  float lines = 1.0 - smoothstep(0.0, 0.035, min(g.x, g.y));
  float bigGrid = 1.0 - smoothstep(0.0, 0.02, min(abs(fract(wp.x/uPitch)-0.5), abs(fract(wp.y/uPitch)-0.5)));
  vec3 floorC = vec3(0.014, 0.027, 0.05) + vec3(0.008, 0.018, 0.032) * lines + vec3(0.006,0.012,0.02)*bigGrid;
  floorC += vec3(0.010, 0.028, 0.045) * (1.0 - clamp(length((uv - vec2(0.5)) * vec2(1.2,1.0)) * 1.4, 0.0, 1.0));
  float tex = noise(wp * 0.11) * 0.5 + noise(wp * 0.43) * 0.5;
  float bevel = clamp(dot(normalize(n + vec2(0.0001)), normalize(vec2(-0.65, -0.75))), 0.0, 1.0);
  vec3 wallC = vec3(0.035, 0.065, 0.105) * (0.62 + 0.5 * bevel) + vec3(0.012,0.024,0.04) * tex;
  wallC *= 1.0 - 0.55 * ao;
  wallC += vec3(0.016, 0.042, 0.07) * (1.0 - smoothstep(0.0, 14.0, abs(sdf))) * (0.35 + 0.65*bevel);
  vec3 col = mix(floorC, wallC, wall);
  float rim = exp(-abs(sdf) / 1.6);
  col += vec3(0.10, 0.46, 0.72) * rim * 0.85;
  col += vec3(0.02, 0.10, 0.18) * exp(-abs(sdf) / 7.0) * 0.5;
  return col;
}

void main(){
  vec2 uv = vUv;
  vec2 e = uCovTexel;
  float t  = texture(uCov, uv).r;
  float tr = texture(uCov, uv + vec2(e.x,0)).r;
  float tl = texture(uCov, uv - vec2(e.x,0)).r;
  float tu = texture(uCov, uv + vec2(0,e.y)).r;
  float td = texture(uCov, uv - vec2(0,e.y)).r;
  float cov = texture(uCov, uv).g;
  float mass = t * uMassScale;
  float m = smoothstep(1.4, 5.0, mass);
  vec2 g = vec2(tr - tl, tu - td) * uMassScale;
  float lap = (tr + tl + tu + td - 4.0*t) * uMassScale;
  float speed = cov / max(t, 0.001);
  vec3 N = normalize(vec3(-g.x * 0.24, -g.y * 0.24, 1.0));
  vec3 L = normalize(vec3(-0.45, 0.62, 0.72));
  vec3 V = vec3(0.0, 0.0, 1.0);
  vec3 Hv = normalize(L + V);
  float spec = pow(max(dot(N, Hv), 0.0), 46.0);
  float fres = pow(1.0 - max(N.z, 0.0), 2.6);
  vec2 refr = N.xy * 0.016 * m;
  vec3 bg = background(uv + refr);
  float depth = 1.0 - exp(-mass * 0.085);
  vec3 shallow = vec3(0.06, 0.48, 0.62);
  vec3 deep = vec3(0.012, 0.13, 0.36);
  vec3 water = mix(shallow, deep, depth);
  float caust = clamp(abs(lap) * 0.42, 0.0, 1.0) * m;
  float shimmer = 0.6 + 0.4 * sin(uTime * 2.4 + uv.x * 90.0 + uv.y * 70.0);
  bg += vec3(0.10, 0.42, 0.58) * caust * shimmer * 0.45;
  vec3 col = mix(bg, water * (0.75 + 0.35 * caust), m * 0.88);
  col += vec3(0.55, 0.92, 1.0) * spec * m * 0.9;
  col += vec3(0.10, 0.55, 0.85) * fres * m * 0.6;
  float edge = smoothstep(0.5, 2.6, length(g));
  float foam = edge * m * (0.35 + clamp(speed * 0.55, 0.0, 1.1));
  foam += clamp(abs(lap) * 0.12, 0.0, 0.5) * m;
  col += vec3(0.65, 0.92, 1.0) * foam * 0.32;

  vec4 pa = texture(uPath, uv);
  float prox = pa.r;
  float param = pa.g;
  float revealed = 1.0 - smoothstep(uProgress - 0.012, uProgress + 0.008, param);
  float front = exp(-pow((param - uProgress) * 42.0, 2.0));
  float glow = prox * (revealed * (0.22 + 0.5 * uSolved) + front * 1.5);
  vec3 gold = vec3(1.0, 0.62, 0.20);
  vec3 cyan = vec3(0.22, 0.85, 1.0);
  col += mix(cyan, gold, uSolved) * glow * (0.55 + 0.45 * sin(uTime * 3.0 + param * 40.0) * 0.5);

  vec2 wp = vec2(uv.x * uWorld.x, (1.0 - uv.y) * uWorld.y);
  float din = length(wp - uInlet);
  col += vec3(0.16, 0.62, 0.95) * exp(-din / 26.0) * 0.28 * uIntro;
  float dex = length(wp - uExit);
  col += vec3(1.0, 0.62, 0.24) * exp(-dex / 34.0) * (0.25 + uSolved * 1.4);

  float scan = 0.985 + 0.015 * sin(uv.y * 1400.0 + uTime * 2.0);
  col *= scan;
  float edgeX = uIntro * 1.25;
  float introMask = 1.0 - smoothstep(edgeX - 0.05, edgeX + 0.005, uv.x);
  col *= introMask;
  col += vec3(0.15, 0.7, 1.0) * exp(-pow((uv.x - edgeX) * 90.0, 2.0)) * step(uIntro, 0.995) * 1.4;
  o = vec4(col, 1.0);
}`

export const BRIGHT_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uScene;
out vec4 o;
void main(){
  vec3 c = texture(uScene, vUv).rgb;
  float l = max(max(c.r,c.g),c.b);
  o = vec4(c * smoothstep(0.42, 1.05, l), 1.0);
}`

export const BLUR_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uDir;
out vec4 o;
void main(){
  vec3 s = texture(uTex, vUv).rgb * 0.227027;
  s += (texture(uTex, vUv + uDir*1.3846).rgb + texture(uTex, vUv - uDir*1.3846).rgb) * 0.316216;
  s += (texture(uTex, vUv + uDir*3.2307).rgb + texture(uTex, vUv - uDir*3.2307).rgb) * 0.070270;
  o = vec4(s, 1.0);
}`

export const PRESENT_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uScene, uBloom;
uniform float uTime, uBloomAmt, uFade;
out vec4 o;
float hash21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
void main(){
  vec2 uv = vUv;
  float r2 = dot(uv-0.5, uv-0.5);
  vec2 ca = (uv-0.5) * r2 * 0.0022;
  vec3 c;
  c.r = texture(uScene, uv + ca).r;
  c.g = texture(uScene, uv).g;
  c.b = texture(uScene, uv - ca).b;
  c += texture(uBloom, uv).rgb * uBloomAmt;
  c = (c * (2.51*c + 0.03)) / (c * (2.43*c + 0.59) + 0.14);
  float vig = 1.0 - smoothstep(0.18, 0.78, r2 * 1.55);
  c *= 0.35 + 0.65 * vig;
  c += (hash21(uv * 913.0 + uTime) - 0.5) * 0.014;
  c *= uFade;
  o = vec4(pow(max(c, 0.0), vec3(0.92)), 1.0);
}`
