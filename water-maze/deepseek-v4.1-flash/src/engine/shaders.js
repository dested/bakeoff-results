export const FULLSCREEN_VS = `#version 300 es
precision highp float;
out vec2 vUv;
void main(){
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const COMMON_SIM = `
precision highp float;
precision highp int;
uniform vec2 uSize;
uniform sampler2D uSolid;
float solidAt(ivec2 c){
  if(c.x < 0 || c.y < 0 || c.x >= int(uSize.x) || c.y >= int(uSize.y)) return 1.0;
  return texelFetch(uSolid, c, 0).r;
}
`;

export const ADVECT_FS = `#version 300 es
${COMMON_SIM}
uniform sampler2D uU;
uniform float uDt;
uniform float uMaxSpeed;
out vec4 outColor;
vec2 cellVelAt(vec2 p){
  vec2 a = vec2((p.x + 0.5) / uSize.x, p.y / uSize.y);
  vec2 b = vec2(p.x / uSize.x, (p.y + 0.5) / uSize.y);
  return vec2(texture(uU, a).x, texture(uU, b).y);
}
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec2 uvC = (vec2(c) + 0.5) / uSize;
  vec2 uvMin = vec2(0.5) / uSize;
  vec2 uvMax = vec2(1.0) - vec2(0.5) / uSize;
  float outX = 0.0;
  float outY = 0.0;
  if(solidAt(c - ivec2(1,0)) < 0.5 && solidAt(c) < 0.5){
    vec2 pFace = vec2(float(c.x), float(c.y) + 0.5);
    vec2 v1 = cellVelAt(pFace);
    vec2 v2 = cellVelAt(pFace - 0.5 * uDt * v1);
    vec2 uvB = clamp(uvC - uDt * v2 / uSize, uvMin, uvMax);
    outX = texture(uU, uvB).x;
  }
  if(solidAt(c - ivec2(0,1)) < 0.5 && solidAt(c) < 0.5){
    vec2 pFace = vec2(float(c.x) + 0.5, float(c.y));
    vec2 v1 = cellVelAt(pFace);
    vec2 v2 = cellVelAt(pFace - 0.5 * uDt * v1);
    vec2 uvB = clamp(uvC - uDt * v2 / uSize, uvMin, uvMax);
    outY = texture(uU, uvB).y;
  }
  outX = clamp(outX, -uMaxSpeed, uMaxSpeed);
  outY = clamp(outY, -uMaxSpeed, uMaxSpeed);
  outColor = vec4(outX, outY, 0.0, 1.0);
}`;

export const FORCES_FS = `#version 300 es
${COMMON_SIM}
uniform sampler2D uU;
uniform sampler2D uH;
uniform float uDt;
uniform float uG;
uniform float uDragQuad;
uniform float uDragLin;
uniform float uMaxSpeed;
uniform float uScale;
out vec4 outColor;
float depthAt(ivec2 c){
  if(c.x < 0 || c.y < 0 || c.x >= int(uSize.x) || c.y >= int(uSize.y)) return 0.0;
  if(texelFetch(uSolid, c, 0).r > 0.5) return 0.0;
  return texelFetch(uH, c, 0).r;
}
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec2 vel = texelFetch(uU, c, 0).xy;
  float solL = solidAt(c - ivec2(1,0));
  float solR = solidAt(c);
  float solT = solidAt(c - ivec2(0,1));
  float solB = solidAt(c);

  float ux = 0.0;
  if(solL < 0.5 && solR < 0.5){
    float hL = depthAt(c - ivec2(1,0));
    float hR = depthAt(c);
    float u = vel.x + uDt * uG * (hL - hR);
    float hf = 0.5 * (hL + hR);
    u /= 1.0 + uDt * (uDragLin + uDragQuad * abs(u) / max(hf, 0.8));
    float donor = u > 0.0 ? hL : hR;
    if(donor < 0.004 * uScale || hf < 0.004 * uScale) u = 0.0;
    ux = clamp(u, -uMaxSpeed, uMaxSpeed);
  }

  float vy = 0.0;
  if(solT < 0.5 && solB < 0.5){
    float hT = depthAt(c - ivec2(0,1));
    float hB = depthAt(c);
    float v = vel.y + uDt * uG * (hT - hB);
    float hf = 0.5 * (hT + hB);
    v /= 1.0 + uDt * (uDragLin + uDragQuad * abs(v) / max(hf, 0.8));
    float donor = v > 0.0 ? hT : hB;
    if(donor < 0.004 * uScale || hf < 0.004 * uScale) v = 0.0;
    vy = clamp(v, -uMaxSpeed, uMaxSpeed);
  }
  outColor = vec4(ux, vy, 0.0, 1.0);
}`;

export const HEIGHT_FS = `#version 300 es
${COMMON_SIM}
uniform sampler2D uH;
uniform sampler2D uU;
uniform float uDt;
uniform float uScale;
uniform vec4 uSource;
uniform float uSourceRate;
uniform float uSourceMax;
uniform float uPour;
uniform float uBoost;
uniform vec4 uDrain;
uniform float uDrainRate;
uniform vec4 uManual;
out vec4 outColor;
float depthAt(ivec2 c){
  if(c.x < 0 || c.y < 0 || c.x >= int(uSize.x) || c.y >= int(uSize.y)) return 0.0;
  if(texelFetch(uSolid, c, 0).r > 0.5) return 0.0;
  return texelFetch(uH, c, 0).r;
}
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy);
  if(texelFetch(uSolid, c, 0).r > 0.5){ outColor = vec4(0.0); return; }
  float hC = texelFetch(uH, c, 0).r;
  float hL = depthAt(c - ivec2(1,0));
  float hR = depthAt(c + ivec2(1,0));
  float hT = depthAt(c - ivec2(0,1));
  float hB = depthAt(c + ivec2(0,1));
  vec2 u = texelFetch(uU, c, 0).xy;
  float uR = (c.x + 1 < int(uSize.x)) ? texelFetch(uU, c + ivec2(1,0), 0).x : 0.0;
  float vB = (c.y + 1 < int(uSize.y)) ? texelFetch(uU, c + ivec2(0,1), 0).y : 0.0;

  float fluxR = uR * (uR > 0.0 ? hC : hR);
  float fluxL = u.x * (u.x > 0.0 ? hL : hC);
  float fluxB = vB * (vB > 0.0 ? hC : hB);
  float fluxT = u.y * (u.y > 0.0 ? hT : hC);

  float outV = uDt * (max(fluxR, 0.0) + max(-fluxL, 0.0) + max(fluxB, 0.0) + max(-fluxT, 0.0));
  float inV = uDt * (max(-fluxR, 0.0) + max(fluxL, 0.0) + max(-fluxB, 0.0) + max(fluxT, 0.0));
  float hN = hC + inV - min(outV, hC);

  vec2 pc = vec2(c) + 0.5;

  if(uPour > 0.0005){
    vec2 s0 = uSource.xy;
    vec2 s1 = uSource.zw;
    if(pc.x > s0.x && pc.x < s1.x && pc.y > s0.y && pc.y < s1.y){
      float sx = smoothstep(s0.x, s0.x + 2.6 * uScale, pc.x) * smoothstep(s1.x, s1.x - 2.6 * uScale, pc.x);
      float sy = smoothstep(s0.y, s0.y + 1.5 * uScale, pc.y) * smoothstep(s1.y, s1.y - 1.5 * uScale, pc.y);
      float add = uDt * uSourceRate * uPour * uBoost * max(sx * sy, 0.0);
      hN += add * clamp(1.0 - hN / max(uSourceMax, 0.1), 0.0, 1.0);
    }
  }

  if(uManual.w > 0.0001){
    float r = length(pc - uManual.xy) / max(uManual.z, 0.5);
    if(r < 1.0){
      float f = 1.0 - smoothstep(0.12, 1.0, r);
      hN += uDt * 135.0 * uScale * uManual.w * f * clamp(1.0 - hN / (24.0 * uScale), 0.0, 1.0);
    }
  }

  if(pc.x > uDrain.x && pc.x < uDrain.z && pc.y > uDrain.y && pc.y < uDrain.w){
    hN *= exp(-uDt * uDrainRate);
  }

  if(hN < 0.0001) hN = 0.0;
  hN = min(hN, 60.0 * uScale);
  outColor = vec4(hN, 0.0, 0.0, 1.0);
}`;

export const CENTERED_FS = `#version 300 es
${COMMON_SIM}
uniform sampler2D uU;
uniform sampler2D uH;
out vec4 outColor;
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy);
  if(texelFetch(uSolid, c, 0).r > 0.5){ outColor = vec4(0.0); return; }
  int W = int(uSize.x);
  int H = int(uSize.y);
  float uL = texelFetch(uU, c, 0).x;
  float uR = (c.x + 1 < W) ? texelFetch(uU, c + ivec2(1,0), 0).x : 0.0;
  float vT = texelFetch(uU, c, 0).y;
  float vB = (c.y + 1 < H) ? texelFetch(uU, c + ivec2(0,1), 0).y : 0.0;
  float h = texelFetch(uH, c, 0).r;
  outColor = vec4(0.5 * (uL + uR), 0.5 * (vT + vB), h, 1.0);
}`;

export const SENSOR_FS = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uH;
uniform sampler2D uU;
uniform sampler2D uSdf;
uniform sampler2D uPath;
uniform vec2 uSize;
uniform float uScale;
out vec4 o;
void main(){
  int idx = int(gl_FragCoord.x);
  vec2 c = texelFetch(uPath, ivec2(idx, 0), 0).rg;
  vec2 uv = c / uSize;
  vec2 ox = vec2(9.0 * uScale, 0.0) / uSize;
  vec2 oy = vec2(0.0, 7.0 * uScale) / uSize;
  float h = texture(uH, uv).r;
  h = max(h, texture(uH, uv + ox).r);
  h = max(h, texture(uH, uv - ox).r);
  h = max(h, texture(uH, uv + oy).r);
  h = max(h, texture(uH, uv - oy).r);
  float hV = h / max(uScale, 1e-4);
  vec2 vel = texture(uU, uv).xy;
  o = vec4(hV, length(vel), texture(uSdf, uv).r, 1.0);
}`;

export const PARTICLE_INIT_FS = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uSize;
uniform vec4 uBBox;
uniform float uSeed;
out vec4 o;
uint hashU(uint x){ x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return x; }
float rnd(inout uint s){ s = hashU(s + 0x9e3779b9u); return float(s & 0x00ffffffu) / 16777216.0; }
void main(){
  ivec2 ij = ivec2(gl_FragCoord.xy);
  uint s = uint(ij.x) * 1973u + uint(ij.y) * 9277u + uint(uSeed) * 26699u + 13u;
  float rx = rnd(s);
  float ry = rnd(s);
  float r1 = rnd(s);
  float r2 = rnd(s);
  vec2 p = vec2(mix(uBBox.x, uBBox.z, rx), mix(uBBox.y, uBBox.w, ry));
  o = vec4(p / uSize, r1, r2);
}`;

export const PARTICLE_UPDATE_FS = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uPos;
uniform sampler2D uH;
uniform sampler2D uVel;
uniform sampler2D uSdf;
uniform vec2 uSize;
uniform float uDt;
uniform float uTime;
uniform float uScale;
uniform vec4 uBBox;
out vec4 o;
uint hashU(uint x){ x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return x; }
float rnd(inout uint s){ s = hashU(s + 0x9e3779b9u); return float(s & 0x00ffffffu) / 16777216.0; }
void main(){
  ivec2 ij = ivec2(gl_FragCoord.xy);
  vec4 st = texelFetch(uPos, ij, 0);
  vec2 pos = st.xy;
  vec2 seed = st.zw;
  vec2 invSize = 1.0 / uSize;
  float h0 = texture(uH, pos).r;
  float s0 = texture(uSdf, pos).r;
  float wet = smoothstep(0.08 * uScale, 0.85 * uScale, h0) * smoothstep(0.0, 0.8, s0);
  bool ok = false;
  vec2 npos = pos;
  if(wet > 0.025){
    vec2 vel = texture(uVel, pos).xy;
    float sp = length(vel);
    vec2 q = pos * uSize * 0.047;
    float tt = uTime * 0.75 + seed.x * 6.2831853;
    vec2 sw = vec2(sin(q.y * 1.7 + tt) + cos(q.x * 2.3 - tt * 0.8),
                   cos(q.x * 1.9 - tt * 0.9) + sin(q.y * 2.1 + tt * 0.6));
    vel += sw * (0.05 * sp + 2.2 * uScale) * 0.5;
    vec2 pmid = clamp(pos + 0.5 * uDt * vel * invSize, vec2(0.002), vec2(0.998));
    vec2 vel2 = texture(uVel, pmid).xy;
    vel2 += sw * (0.03 * sp + 1.2 * uScale) * 0.5;
    npos = pos + uDt * vel2 * invSize;
    float sn = texture(uSdf, npos).r;
    float hn = texture(uH, npos).r;
    ok = sn > 0.5 && hn > 0.035 * uScale && npos.x > 0.002 && npos.x < 0.998 && npos.y > 0.002 && npos.y < 0.998;
    if(!ok){
      npos = pos + 0.45 * uDt * vel * invSize;
      sn = texture(uSdf, npos).r;
      hn = texture(uH, npos).r;
      ok = sn > 0.4 && hn > 0.035 * uScale && npos.x > 0.002 && npos.x < 0.998 && npos.y > 0.002 && npos.y < 0.998;
    }
  }
  if(!ok){
    uint base = hashU(uint(ij.x) * 1973u + uint(ij.y) * 9277u + 17u) ^ hashU(uint(uTime * 823.0) * 2654435761u + 5u);
    float bestScore = -1.0;
    vec2 bestP = pos;
    bool found = false;
    for(int k = 0; k < 5; k++){
      uint s = base + uint(k) * 0x9e3779b9u + uint(ij.x * 3 + ij.y * 7 + k * 17);
      float rx = rnd(s);
      float ry = rnd(s);
      vec2 cp = vec2(mix(uBBox.x, uBBox.z, fract(rx + float(k) * 0.371)), mix(uBBox.y, uBBox.w, fract(ry + float(k) * 0.613)));
      vec2 cuv = cp * invSize;
      float ch = texture(uH, cuv).r;
      float cs = texture(uSdf, cuv).r;
      float score = ch * smoothstep(0.3, 2.2, cs);
      if(score > bestScore){ bestScore = score; bestP = cuv; }
      if(ch > 0.42 * uScale && cs > 0.8){ bestP = cuv; found = true; break; }
    }
    uint sj = base + uint(ij.x + ij.y * 3);
    npos = bestP + (vec2(rnd(sj), rnd(sj)) - 0.5) * 0.0022;
    npos = clamp(npos, vec2(0.002), vec2(0.998));
  }
  o = vec4(npos, seed);
}`;

export const PARTICLE_VS = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uPos;
uniform sampler2D uH;
uniform sampler2D uSdf;
uniform sampler2D uVel;
uniform ivec2 uPCount;
uniform vec2 uViewScale;
uniform vec2 uRes;
uniform float uScale;
uniform float uTime;
uniform vec3 uAccent;
uniform vec3 uAccentDeep;
out vec3 vColor;
out float vAlpha;
uint hashU(uint x){ x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return x; }
void main(){
  int id = gl_VertexID;
  ivec2 ij = ivec2(id % uPCount.x, id / uPCount.x);
  vec4 st = texelFetch(uPos, ij, 0);
  vec2 pos = st.xy;
  float h = texture(uH, pos).r;
  float sdf = texture(uSdf, pos).r;
  float wet = smoothstep(0.07 * uScale, 0.75 * uScale, h) * smoothstep(-0.2, 0.9, sdf);
  if(wet <= 0.004 || pos.x < 0.001 || pos.x > 0.999 || pos.y < 0.001 || pos.y > 0.999){
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vAlpha = 0.0;
    vColor = vec3(0.0);
    return;
  }
  vec2 vel = texture(uVel, pos).xy;
  float sp = length(vel) / max(uScale, 1e-4);
  float speedN = clamp(sp / 165.0, 0.0, 1.0);
  vec2 cuv = (pos - 0.5) * uViewScale + 0.5;
  gl_Position = vec4(cuv.x * 2.0 - 1.0, cuv.y * 2.0 - 1.0, 0.0, 1.0);
  uint hid = hashU(uint(id) * 747796405u + 2891336453u);
  float r3 = float(hid & 0xffffu) / 65536.0;
  float r4 = float(hid >> 16) / 65536.0;
  float big = pow(r3, 3.2);
  float basePx = mix(1.0, 3.8, big) * (uRes.y / 1080.0);
  basePx *= 1.0 + speedN * 0.75;
  float nearFront = 1.0 - smoothstep(0.15, 0.9, smoothstep(0.1 * uScale, 1.1 * uScale, h));
  basePx *= 1.0 + nearFront * 0.35;
  gl_PointSize = max(basePx, 0.0);
  vec3 col = mix(uAccentDeep * 2.2, uAccent, smoothstep(0.0, 0.6, r4));
  col = mix(col, vec3(0.82, 1.0, 0.98), smoothstep(0.58, 1.0, r4) * 0.65 + speedN * 0.4);
  float inten = mix(0.20, 0.80, st.z) * (0.55 + 0.65 * speedN);
  vColor = col * inten;
  vAlpha = wet * mix(0.050, 0.12, big);
}`;

export const PARTICLE_FS = `#version 300 es
precision highp float;
in vec3 vColor;
in float vAlpha;
out vec4 o;
void main(){
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(p, p);
  if(r2 > 1.0) discard;
  float fall = exp(-r2 * 3.0) * (1.0 - r2);
  float core = exp(-r2 * 12.0);
  vec3 c = vColor * (fall * 0.72 + core * 0.85) * vAlpha;
  o = vec4(c, 1.0);
}`;

export const SCENE_FS = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uH;
uniform sampler2D uSdf;
uniform sampler2D uVel;
uniform vec2 uSimSize;
uniform vec2 uViewScale;
uniform float uScale;
uniform float uTime;
uniform float uPour;
uniform float uWinAge;
uniform vec3 uAccent;
uniform vec3 uAccentMid;
uniform vec3 uAccentDeep;
uniform vec3 uWarm;
uniform vec2 uExitPx;
uniform vec2 uBasinPx;
uniform vec2 uSourcePx;
uniform vec4 uMazePx;
in vec2 vUv;
out vec4 o;

float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i), b = hash21(i + vec2(1.0,0.0)), c = hash21(i + vec2(0.0,1.0)), d = hash21(i + vec2(1.0,1.0));
  return mix(mix(a,b,f.x), mix(c,d,f.x), f.y);
}
float fbm(vec2 p){
  float s = 0.0; float a = 0.5;
  for(int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.03 + vec2(13.1, 7.7); a *= 0.5; }
  return s;
}
float sdRoundBox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }

void main(){
  vec2 cuv = vUv;
  vec2 simUv = (cuv - 0.5) / uViewScale + 0.5;
  vec2 p = simUv * vec2(800.0, 450.0);
  vec2 center = vec2(400.0, 225.0);

  // ---------- background / atmosphere ----------
  vec3 col = mix(vec3(0.0009, 0.0016, 0.0028), vec3(0.0022, 0.0042, 0.0072), smoothstep(0.0, 1.0, 1.0 - length(cuv - 0.5)));
  vec2 cg = (cuv - 0.5) * vec2(1.0, 0.72);
  col += uAccentDeep * 0.15 * exp(-dot(cg, cg) * 5.2);
  col += uWarm * 0.010 * exp(-dot((p - uBasinPx) / vec2(800.0, 450.0), (p - uBasinPx) / vec2(800.0, 450.0)) * 12.0);
  col += uAccentDeep * 0.09 * exp(-dot((p - uSourcePx) / vec2(800.0, 450.0), (p - uSourcePx) / vec2(800.0, 450.0)) * 16.0);

  // fine dot lattice + soft fog
  vec2 gf = p / 8.0;
  vec2 gd = fract(gf) - 0.5;
  float dots = 1.0 - smoothstep(0.055, 0.13, length(gd));
  col += vec3(0.035, 0.08, 0.095) * dots * 0.045;
  vec2 gm = fract(p / 56.0 + 0.5) - 0.5;
  float major = max(smoothstep(0.494, 0.5, abs(gm.x)) * 0.6 + smoothstep(0.494, 0.5, abs(gm.y)) * 0.6, 0.0);
  col += uAccentDeep * major * 0.035;
  float fog = fbm(p * 0.012 + vec2(uTime * 0.012, -uTime * 0.008));
  col += uAccentDeep * smoothstep(0.45, 0.9, fog) * 0.045;

  // drifting luminous dust
  float dust = 0.0;
  for(int i = 0; i < 2; i++){
    float sc = (i == 0) ? 29.0 : 51.0;
    vec2 dgp = p / sc + vec2(uTime * (i == 0 ? 0.011 : -0.015), -uTime * (i == 0 ? 0.015 : 0.009));
    vec2 did = floor(dgp);
    vec2 df = fract(dgp) - 0.5;
    float rn = hash21(did + float(i) * 17.3);
    vec2 off = (vec2(hash21(did + 3.1), hash21(did + 9.4)) - 0.5) * 0.62;
    float dd = length(df - off);
    float tw = 0.5 + 0.5 * sin(uTime * (0.5 + rn * 1.7) + rn * 40.0);
    dust += (1.0 - smoothstep(0.0, 0.032, dd)) * tw * (0.25 + 0.75 * rn) * step(0.52, rn);
  }
  col += mix(uAccent, vec3(0.55, 0.8, 0.9), 0.4) * dust * 0.22;

  bool insideWorld = simUv.x >= 0.0 && simUv.x <= 1.0 && simUv.y >= 0.0 && simUv.y <= 1.0;
  if(insideWorld){
    // maze slab ambient lift
    vec2 sc = (uMazePx.xy + uMazePx.zw) * 0.5;
    vec2 sh2 = (uMazePx.zw - uMazePx.xy) * 0.5;
    float slabD = sdRoundBox(p - sc, sh2 + vec2(15.0, 15.0), 18.0);
    float slab = 1.0 - smoothstep(-2.5, 2.5, slabD);
    vec3 slabCol = col * 0.86 + uAccentDeep * 0.020 + vec3(0.0012, 0.0021, 0.0032);
    // engraved flow lines inside the slab
    vec2 gp = fract(p / 13.0) - 0.5;
    slabCol += uAccentDeep * 0.030 * (1.0 - smoothstep(0.0, 0.08, length(gp) - 0.03));
    col = mix(col, slabCol, slab);

    float sdf = texture(uSdf, simUv).r;
    vec2 vt = vec2(1.0 / uSimSize.x, 1.0 / uSimSize.y);
    vec2 gradS = vec2(texture(uSdf, simUv + vec2(vt.x, 0.0)).r - texture(uSdf, simUv - vec2(vt.x, 0.0)).r,
                      texture(uSdf, simUv + vec2(0.0, vt.y)).r - texture(uSdf, simUv - vec2(0.0, vt.y)).r);
    vec2 gn = gradS / max(length(gradS), 1e-5);

    // floor shadows from top-left light
    vec2 toLight = normalize(vec2(-0.52, -0.85));
    float sh1 = smoothstep(-1.2, 3.8, texture(uSdf, simUv + toLight * 4.0 / vec2(800.0, 450.0)).r);
    float sh2b = smoothstep(-1.2, 5.5, texture(uSdf, simUv + toLight * 9.5 / vec2(800.0, 450.0)).r);
    float sh3 = smoothstep(-1.2, 8.0, texture(uSdf, simUv + toLight * 16.0 / vec2(800.0, 450.0)).r);
    float sh = sh1 * 0.42 + sh2b * 0.34 + sh3 * 0.24;
    float ao = mix(0.50, 1.0, smoothstep(0.0, 9.0, max(sdf, 0.0)));
    float lightF = ao * mix(0.50, 1.0, sh);
    col *= lightF;

    // ---------- water ----------
    float hC = texture(uH, simUv).r / uScale;
    vec2 vpx = vec2(1.7 / 800.0, 1.7 / 450.0);
    float hL = texture(uH, simUv - vec2(vpx.x, 0.0)).r / uScale;
    float hR = texture(uH, simUv + vec2(vpx.x, 0.0)).r / uScale;
    float hT = texture(uH, simUv - vec2(0.0, vpx.y)).r / uScale;
    float hB = texture(uH, simUv + vec2(0.0, vpx.y)).r / uScale;
    vec2 gradH = vec2(hR - hL, hB - hT) / 3.4;
    vec2 velV = texture(uVel, simUv).xy / uScale;
    float speed = length(velV);
    float wet = smoothstep(0.025, 0.42, hC) * smoothstep(-0.35, 0.7, sdf);
    float dn = clamp(hC / 13.0, 0.0, 1.0);

    vec3 bodyShallow = mix(uAccentMid * 0.62, uAccent * 0.42, 0.35);
    vec3 bodyDeep = mix(uAccentMid * 0.34, uAccentDeep * 0.72, 0.62);
    vec3 body = mix(bodyShallow, bodyDeep, smoothstep(0.08, 0.92, dn));

    vec3 Nw = normalize(vec3(-gradH * 2.2, 1.0));
    vec3 Lw = normalize(vec3(-0.36, -0.55, 0.75));
    vec3 Hv = normalize(Lw + vec3(0.0, 0.0, 1.0));
    float diffW = max(dot(Nw, Lw), 0.0);
    float ndh = max(dot(Nw, Hv), 0.0);
    float spec = pow(ndh, 90.0);
    float sheen = pow(ndh, 12.0);

    // caustic filaments
    float tt = uTime;
    vec2 cq = p * 0.050 + velV * 0.0075 + gradH * 0.9;
    float s1 = sin(cq.x * 2.4 + sin(cq.y * 1.9 + tt * 0.62) * 1.4 + tt * 0.31);
    float s2 = cos(cq.y * 2.7 + sin(cq.x * 1.7 - tt * 0.45) * 1.3 - tt * 0.27);
    float web1 = 1.0 - smoothstep(0.015, 0.24, abs(s1 + s2));
    vec2 cq2 = cq * 1.87 + vec2(4.1, 1.7) + gradH * 1.1;
    float s3 = sin(cq2.x * 2.15 + sin(cq2.y * 2.35 - tt * 0.5) * 1.2);
    float s4 = cos(cq2.y * 2.05 + sin(cq2.x * 1.8 + tt * 0.42) * 1.25);
    float web2 = 1.0 - smoothstep(0.0, 0.22, abs(s3 + s4));
    float caustF = (web1 * 0.60 + web2 * 0.50) * smoothstep(0.04, 0.40, dn);

    // foam / flow lace
    float fn1 = fbm(p * 0.16 + vec2(-velV.x, -velV.y) * 0.012 + vec2(tt * 0.06, -tt * 0.04));
    float fn2 = fbm(p * 0.38 + vec2(-velV.x, -velV.y) * 0.02 + vec2(-tt * 0.11, tt * 0.08));
    float fast = smoothstep(55.0, 220.0, speed);
    float curv = clamp((abs(hL + hR - 2.0 * hC) + abs(hT + hB - 2.0 * hC)) * 0.22, 0.0, 1.0);
    float lace = smoothstep(0.50, 0.74, fn1 * 0.62 + fn2 * 0.38);
    float foam = clamp(lace * (fast * 0.85 + curv * 0.55), 0.0, 1.0) * wet;
    float thinEdge = smoothstep(0.015, 0.16, hC) * (1.0 - smoothstep(0.16, 1.1, hC));
    float meniscus = exp(-pow(sdf / 0.9, 2.0)) * wet;

    float alpha = wet * mix(0.36, 0.88, smoothstep(0.02, 0.62, dn));
    vec3 waterComp = mix(col * (0.82 + 0.18 * dn), body, alpha);
    waterComp *= 0.88 + 0.22 * diffW;
    waterComp += (uAccent * 0.85 + uAccentMid * 0.35) * caustF * (0.42 + 0.22 * dn) * wet;
    waterComp += vec3(0.78, 0.96, 1.0) * spec * 0.95 * wet;
    waterComp += uAccent * sheen * 0.055 * wet;
    waterComp += mix(uAccent, vec3(0.82, 0.98, 1.0), 0.55) * thinEdge * 0.55 * wet;
    waterComp += mix(uAccent * 0.9, vec3(0.85, 0.98, 1.0), 0.4) * meniscus * 0.42;
    waterComp += mix(uAccent * 1.05, vec3(0.88, 0.98, 1.0), 0.5) * foam * 0.38;

    // warm exit melt
    float dEx = length(p - uExitPx);
    float warmF = exp(-(dEx * dEx) / (115.0 * 115.0));
    waterComp = mix(waterComp, waterComp * 0.80 + uWarm * (0.16 + 0.22 * dn) * alpha, warmF * 0.45);
    col = mix(col, waterComp, wet);

    // ---------- walls ----------
    float wmask = 1.0 - smoothstep(-1.05, 1.05, sdf);
    if(wmask > 0.001){
      float dIn = -sdf;
      float bevelW = 1.35;
      float hgt = smoothstep(0.0, bevelW, dIn);
      vec3 Lwall = normalize(vec3(-0.46, -0.64, 0.61));
      vec3 Nwall = normalize(vec3(gn.x * (1.0 - hgt) * 2.1, gn.y * (1.0 - hgt) * 2.1, 0.40 + 0.60 * hgt));
      float diffWall = max(dot(Nwall, Lwall), 0.0);
      float specWall = pow(max(dot(Nwall, normalize(Lwall + vec3(0.0, 0.0, 1.0))), 0.0), 28.0);
      vec3 topCol = vec3(0.021, 0.039, 0.054);
      vec3 sideCol = vec3(0.050, 0.115, 0.135);
      vec3 wall = mix(sideCol * (0.30 + 0.78 * diffWall), topCol, hgt);
      float grain = vnoise(p * 0.72) * 0.14 + fbm(p * 0.21 + 3.7) * 0.24 + fbm(p * 0.06 + 1.3) * 0.10;
      wall *= 0.76 + grain;
      // soft top-face sheen gradient
      wall += vec3(0.012, 0.022, 0.028) * hgt * smoothstep(120.0, -40.0, p.x + p.y * 0.6);
      wall += vec3(0.10, 0.19, 0.23) * specWall * (0.25 + 0.75 * hgt) * 0.65;

      float warmW = exp(-pow(length(p - uBasinPx) / 128.0, 2.0));
      float coolW = exp(-pow(length(p - uSourcePx) / 112.0, 2.0));
      vec3 rimCol = mix(uAccent, uWarm, smoothstep(0.14, 0.72, warmW));
      rimCol = mix(rimCol, uAccent * 1.25, coolW * 0.45);
      float rim = (1.0 - hgt);
      rim *= rim;
      float rimPulse = 1.0 + 0.10 * sin(uTime * 1.4 + p.x * 0.045 + p.y * 0.038);
      wall += rimCol * rim * (0.42 + 0.22 * diffWall) * rimPulse;
      wall += rimCol * exp(-pow((dIn - 0.40) * 3.8, 2.0)) * 0.16;
      // wet wall darkening right at water contact
      col = mix(col, wall, wmask);
    }

    // heat glow at basin, cool glow at inlet
    float dBas = length(p - uBasinPx);
    float basPulse = 0.5 + 0.5 * sin(uTime * 2.2);
    col += uWarm * exp(-(dBas * dBas) / (80.0 * 80.0)) * (0.045 + 0.022 * basPulse);
    float dSrc = length(p - uSourcePx);
    col += uAccent * exp(-(dSrc * dSrc) / (60.0 * 60.0)) * (0.018 + 0.045 * uPour);

    // win shock rings
    if(uWinAge >= 0.0){
      float age = uWinAge;
      float dOut = length(p - uExitPx);
      float r1 = age * 235.0;
      float ring1 = exp(-pow((dOut - r1) / 7.5, 2.0)) * (1.0 - smoothstep(0.0, 2.15, age));
      col += mix(uAccent, uWarm, 0.55) * ring1 * 1.15;
      float a2 = age - 0.32;
      if(a2 > 0.0){
        float r2 = a2 * 188.0;
        float ring2 = exp(-pow((dOut - r2) / 11.0, 2.0)) * (1.0 - smoothstep(0.0, 2.0, a2));
        col += uWarm * ring2 * 0.72;
      }
      vec2 dEx2 = (p - uExitPx) / vec2(520.0, 400.0);
      col += mix(uWarm, uAccent, 0.35) * exp(-dot(dEx2, dEx2)) * 0.16 * exp(-age * 1.25);
      col += uWarm * 0.026 * exp(-age * 1.6);
    }
  }

  // faint atmospheric bloom around the world's hot spots in letterboxed mode
  o = vec4(max(col, 0.0), 1.0);
}`;

export const BRIGHT_FS = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uThreshold;
in vec2 vUv;
out vec4 o;
vec3 samp(vec2 uv){ return min(texture(uTex, uv).rgb, vec3(14.0)); }
void main(){
  vec2 uv = vUv;
  vec3 c = (samp(uv + vec2(-1.0,-1.0) * uTexel) + samp(uv + vec2(1.0,-1.0) * uTexel) + samp(uv + vec2(-1.0,1.0) * uTexel) + samp(uv + vec2(1.0,1.0) * uTexel)) * 0.25;
  float br = max(c.r, max(c.g, c.b));
  float k = max(br - uThreshold, 0.0) / max(br, 1e-4);
  float soft = smoothstep(uThreshold, uThreshold + 0.65, br);
  o = vec4(c * k * soft, 1.0);
}`;

export const BLUR_FS = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uDir;
in vec2 vUv;
out vec4 o;
void main(){
  vec2 uv = vUv;
  vec3 c = texture(uTex, uv).rgb * 0.227027;
  c += (texture(uTex, uv + uDir * 1.384615).rgb + texture(uTex, uv - uDir * 1.384615).rgb) * 0.316216;
  c += (texture(uTex, uv + uDir * 3.230769).rgb + texture(uTex, uv - uDir * 3.230769).rgb) * 0.070270;
  o = vec4(c, 1.0);
}`;

export const COMPOSITE_FS = `#version 300 es
precision highp float;
uniform sampler2D uScene;
uniform sampler2D uBloom1;
uniform sampler2D uBloom2;
uniform vec2 uRes;
uniform float uTime;
uniform float uExposure;
uniform float uBloomStrength;
uniform float uFade;
in vec2 vUv;
out vec4 o;
float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main(){
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  vec2 c = uv - 0.5;
  vec2 ca = c * dot(c, c) * 0.0032;
  vec3 sc;
  sc.r = texture(uScene, uv + ca).r;
  sc.g = texture(uScene, uv).g;
  sc.b = texture(uScene, uv - ca).b;
  vec3 b1 = texture(uBloom1, uv).rgb;
  vec3 b2 = texture(uBloom2, uv).rgb;
  vec3 col = sc + b1 * uBloomStrength + b2 * uBloomStrength * 0.85;
  col *= uExposure;
  col = aces(col);
  // gentle grade: teal shadows, creamy highlights
  col = pow(col, vec3(0.96, 0.98, 0.985));
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(col, col * vec3(0.94, 1.0, 1.035), (1.0 - smoothstep(0.0, 0.5, lum)) * 0.45);
  col = mix(col, col * vec3(1.035, 1.0, 0.955), smoothstep(0.55, 1.0, lum) * 0.40);
  col = pow(max(col, 0.0), vec3(1.0 / 2.2));
  float vig = 1.0 - smoothstep(0.28, 1.12, length(c * vec2(1.22, 1.0)) * 1.15);
  col *= mix(0.56, 1.0, vig);
  float g = hash21(uv * uRes + fract(uTime) * 137.0) - 0.5;
  col += g * 0.022;
  col *= uFade;
  o = vec4(col, 1.0);
}`;
