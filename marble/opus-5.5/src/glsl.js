// Shared shader code: the studio light, the sky, the glaze.
export const COMMON = /* glsl */ `
uniform vec3 uSun, uSunCol, uSkyTop, uSkyHor, uSea, uSea2, uCam, uWinF, uWinR, uWinU;
uniform vec4 uMarble;
uniform float uTime, uFog, uAmb, uNight;
#define PI 3.14159265
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash12(i), hash12(i+vec2(1,0)), f.x), mix(hash12(i+vec2(0,1)), hash12(i+vec2(1,1)), f.x), f.y); }
#ifdef LOW
#define OCT 2
#else
#define OCT 4
#endif
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < OCT; i++){ s += a*vnoise(p); p = p*2.03 + 17.1; a *= .5; } return s; }
vec3 sky(vec3 d){
  float h = d.y;
  vec3 c = mix(uSkyHor, uSkyTop, pow(clamp(h, 0., 1.), .55));
  c = mix(c, mix(uSkyHor, uSea, .55), smoothstep(0.0, -0.12, h));
  float s = max(dot(d, uSun), 0.);
  c += uSunCol * (pow(s, 6.) * .22 + pow(s, 60.) * .35);
  return c;
}
float box(vec2 p, vec2 b, float soft){ vec2 d = abs(p) - b; float k = length(max(d, 0.)) + min(max(d.x, d.y), 0.); return 1. - smoothstep(-soft, soft, k); }
vec3 env(vec3 d, float rough){
  vec3 c = sky(d);
  float soft = .015 + rough * .9;
  float f = dot(d, uWinF);
  if (f > 0.) {
    vec2 p = vec2(dot(d, uWinR), dot(d, uWinU)) / f;
    float w = box(p - vec2(0., .55), vec2(.7, .32), soft);
    float bars = (1. - box(vec2(mod(p.x + .3166, .633) - .3166, p.y), vec2(.02, 9.), soft*.5)) * (1. - box(vec2(p.x, p.y - .1), vec2(9., .02), soft*.5));
    c += mix(vec3(1.), uSunCol, .3) * w * mix(1., bars, 1. - min(rough * 3., 1.)) * 1.3 * (1. - uNight * .6);
  }
  float g = dot(d, -uWinF);
  if (g > 0.) { vec2 p = vec2(dot(d, uWinR), dot(d, uWinU)) / g; c += uSkyHor * box(p - vec2(-1.2, .4), vec2(.25, .6), soft) * .6; }
  return c;
}
vec3 fogged(vec3 col, vec3 P){
  vec3 v = P - uCam; float d = length(v);
  float f = 1. - exp(-d * uFog - max(0., 2.5 - P.y) * d * uFog * .15);
  return mix(col, sky(v / d), clamp(f, 0., 1.));
}
// soft shadow of the marble along the sun, with a little caustic light in its heart
vec3 marbleShade(vec3 P, vec3 N){
  vec3 oc = uMarble.xyz - P; float t = dot(oc, uSun);
  float sh = 1.; float caus = 0.;
  if (t > 0.) { float d = length(oc - uSun * t), pen = .03 + t * .05; sh = mix(.35, 1., smoothstep(uMarble.w - pen, uMarble.w + pen, d)); caus = (1. - smoothstep(0., uMarble.w * .45, d)) * .9; }
  float dist = length(oc); float ao = 1. - clamp(uMarble.w * uMarble.w / (dist * dist) * max(dot(N, oc / dist), 0.) * 1.4, 0., .6);
  return vec3(sh * ao) + caus * vec3(.9, .95, 1.);
}
vec3 aces(vec3 x){ x *= .5; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0., 1.); }
vec3 outColor(vec3 c){ return pow(aces(c), vec3(1./2.2)); }
`;

export const GLAZE_V = /* glsl */ `
attribute vec4 shard; attribute vec4 face; attribute vec4 iA; attribute vec4 iB; attribute vec3 iC; attribute vec3 iD;
varying vec3 vW, vN, vL; varying vec4 vF, vA, vB; varying vec3 vC, vD;
uniform float uTime;
mat3 rotAx(vec3 a, float t){ float s = sin(t), c = cos(t), o = 1. - c;
  return mat3(o*a.x*a.x + c, o*a.x*a.y + a.z*s, o*a.z*a.x - a.y*s, o*a.x*a.y - a.z*s, o*a.y*a.y + c, o*a.y*a.z + a.x*s, o*a.z*a.x + a.y*s, o*a.y*a.z - a.x*s, o*a.z*a.z + c); }
void main(){
  vec3 p = position, n = normal;
  float t = iA.y;
  if (t > 0.) {
    vec3 c = shard.xyz; float r = shard.w;
    vec3 dir = normalize(vec3(c.x, 0., c.z) + vec3(1e-4, 0., 0.));
    vec3 ax = normalize(vec3(-dir.z, (r - .5) * .8, dir.x));
    mat3 R = rotAx(ax, t * (2. + r * 4.));
    p = R * (p - c) + c; n = R * n;
    p += dir * (.5 + r * .9) * t + vec3(0., (1. + r * 1.5) * t - 11. * t * t, 0.);
  }
  vF = face; vA = iA; vB = iB; vC = iC; vD = iD; vL = position;
  vec4 w = instanceMatrix * vec4(p, 1.);
  mat3 m = mat3(instanceMatrix);
  vec3 sc = vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2]));
  vN = normalize(m * (n / sc));
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const GLAZE_F = /* glsl */ `
precision highp float;
${COMMON}
uniform sampler2D uAtlas;
varying vec3 vW, vN, vL; varying vec4 vF, vA, vB; varying vec3 vC, vD;
// vA: theme, break age, gold, flash.  vB: kind (0 dish, 1 lathe), roughness, pattern on, pool.  vC glaze colour, vD second colour
void main(){
  vec3 N = normalize(vN), V = normalize(uCam - vW);
  if (!gl_FrontFacing) N = -N;
  float theme = vA.x; float type = vF.z;
  vec3 glaze = vC, body = vD;
  float rough = vB.y; float glazed = 1.;
  vec3 alb = glaze;
  vec2 cell = vec2(mod(theme, 5.), floor(theme / 5.));
  if (type < .5) {             // top face of a dish: the painted side
    vec2 uv = clamp(vL.xz * .5 + .5, .01, .99);
    if (vB.z > .5) { vec3 pat = texture2D(uAtlas, (cell + uv) / vec2(5., 4.)).rgb; alb = pat * pat; }
    float rim = smoothstep(.82, 1., vF.x);
    alb = mix(alb, alb * .78 + body * .12, rim * .5);
    float rings = sin(vF.x * 90.) * .5 + .5;
    alb *= 1. - .035 * rings * (1. - rim);
  } else if (type < 1.5) {     // underside: glaze thins to bare clay at the foot
    float foot = smoothstep(.62, .45, vF.x);
    alb = mix(glaze * .92, body, foot); glazed = 1. - foot; rough = mix(rough, .7, foot);
  } else if (type < 2.5) {     // broken edge: raw body
    alb = body * 1.05; glazed = 0.; rough = .8;
  } else {                     // turned ware
    float y = vF.y;
    if (vF.w > .5 && vB.z > .5) { vec2 uv = vec2(fract(vF.x * 3.), clamp(1. - (y - .18) / .7, .01, .99)); alb = texture2D(uAtlas, (cell + vec2(0., 2.) + uv) / vec2(5., 4.)).rgb; alb *= alb; if (y < .18 || y > .88) alb = glaze; }
    float foot = smoothstep(.06, .0, y) * vB.w;
    alb = mix(alb, body, foot); glazed = 1. - foot;
    alb *= 1. - .04 * (sin(y * 220.) * .5 + .5);
  }
  // kintsugi: gold along the seams the plate will one day break along
  float gold = 0.;
  if (vA.z > 0. && type < .5) {
    float sw = min(vF.y, 1. - vF.y) * vF.w;
    float fw = fwidth(sw) * 1.5 + .006;
    gold = (1. - smoothstep(.012, .012 + fw, sw)) * step(vF.x, vA.z);
    gold += (1. - smoothstep(0., fw, abs(vF.x - vA.z * .55) - .006)) * step(vA.z, 1.2) * .0;
  }
  vec3 L = uSun;
  float ndl = max(dot(N, L), 0.);
  vec3 ms = marbleShade(vW, N);
  float sky = .5 + .5 * N.y;
  vec3 hemi = mix(mix(uSea, uSkyHor, .5) * .55, mix(uSkyTop, uSkyHor, .5), sky) * uAmb;
  float wrap = max(dot(N, L) * .6 + .4, 0.);
  float ao = mix(.75, 1., smoothstep(-.5, .6, vW.y));
  vec3 diff = alb * (uSunCol * mix(ndl, wrap, .25) * ms + hemi * ao * min(ms, vec3(1.)));
  vec3 R = reflect(-V, N);
  float nv = max(dot(N, V), 0.);
  float F = .04 + .96 * pow(1. - nv, 5.);
  vec3 spec = env(R, rough) * F * (glazed * .9 + .1) * ao * min(ms.x + .3, 1.);
  vec3 H = normalize(L + V);
  float a2 = max(rough * rough, .002); float nh = max(dot(N, H), 0.);
  float D = a2 / (PI * pow(nh * nh * (a2 - 1.) + 1., 2.));
  spec += uSunCol * D * F * ndl * min(ms.x, 1.) * .5;
  vec3 col = diff + spec;
  if (gold > 0.) { vec3 gc = vec3(1., .72, .28); col = mix(col, gc * (.6 + 1.6 * pow(max(dot(R, uSun), 0.), 8.)) + env(R, .2) * gc * .7, gold); }
  col += vec3(1., .85, .55) * vA.w * .5;
  col = fogged(col, vW);
  gl_FragColor = vec4(outColor(col), 1.);
}`;

export const SEA_V = /* glsl */ `
varying vec3 vW;
void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const SEA_F = /* glsl */ `
precision highp float;
${COMMON}
uniform vec4 uRip[16];
uniform vec4 uShad[24];
uniform vec2 uOrigin;
varying vec3 vW;
void main(){
  vec2 q = vW.xz + uOrigin;
  vec2 w = q * .03;
  float t = uTime * .04;
  vec2 warp = vec2(fbm(w + vec2(t, -t)), fbm(w * 1.3 + vec2(5.2 - t, 1.3)));
  float m = fbm(w * .8 + warp * 2.2 + t * .5);
  float vein = smoothstep(.47, .5, m) * (1. - smoothstep(.5, .56, m));
  vec3 base = mix(uSea2, uSea, smoothstep(.25, .7, m) * .85 + .1);
  base = mix(base, uSkyHor * .8, vein * .22);
  // gentle swell plus rings where things fell in
  vec2 g = vec2(0.);
  float e = .03;
  for (int i = 0; i < 16; i++) {
    vec4 r = uRip[i]; if (r.w <= 0.) continue;
    float age = uTime - r.z; if (age < 0. || age > 3.5) continue;
    vec2 d = vW.xz - r.xy; float L = length(d) + 1e-3;
    float front = age * 3.2; float x = L - front;
    float amp = r.w * exp(-age * 1.2) * exp(-x * x * 1.5) / (1. + L * .3);
    g += d / L * cos(x * 6.) * amp;
  }
  g += vec2(fbm(q * .3 + t * 4.) - .5, fbm(q * .3 + 9. - t * 4.) - .5) * .25;
  vec3 N = normalize(vec3(-g.x, 1., -g.y));
  vec3 V = normalize(uCam - vW);
  // shadows of the plates above
  float sh = 1.;
  for (int i = 0; i < 24; i++) {
    vec4 s = uShad[i]; if (s.z <= 0.) continue;
    vec2 p = vW.xz + uSun.xz / uSun.y * s.w;
    float d = length(p - s.xy);
    sh *= mix(.55, 1., smoothstep(s.z * .8, s.z * 1.35 + s.w * .06, d));
  }
  vec3 ms = marbleShade(vW, N);
  vec3 diff = base * (uSunCol * (.45 + .55 * max(dot(N, uSun), 0.)) * sh * ms.x + mix(uSkyTop, uSkyHor, .5) * uAmb * .7);
  float nv = max(dot(N, V), 0.);
  float F = .03 + .97 * pow(1. - nv, 5.);
  vec3 Rs = reflect(-V, N); vec3 spec = mix(uSkyHor, uSkyTop, pow(clamp(Rs.y, 0., 1.), .55)) * F * .9;
  vec3 H = normalize(uSun + V);
  spec += uSunCol * pow(max(dot(N, H), 0.), 300.) * 3. * sh;
  vec3 col = diff * (1. - F) + spec;
  col = fogged(col, vW);
  gl_FragColor = vec4(outColor(col), 1.);
}`;

export const SKY_V = /* glsl */ `
varying vec3 vD;
uniform mat4 uInvVP;
void main(){ vec4 p = vec4(position.xy, 1., 1.); vec4 w = uInvVP * p; vD = w.xyz / w.w - cameraPosition; gl_Position = vec4(position.xy, .99999, 1.); }`;
export const SKY_F = /* glsl */ `
precision highp float;
${COMMON}
varying vec3 vD;
void main(){
  vec3 d = normalize(vD);
  vec3 c = sky(d);
  float cl = fbm(vec2(atan(d.x, d.z) * 3., d.y * 9.) + uTime * .005);
  c = mix(c, uSkyHor * 1.05, smoothstep(.5, .9, cl) * smoothstep(.45, .05, d.y) * .5);
  gl_FragColor = vec4(outColor(c), 1.);
}`;

export const MARBLE_V = /* glsl */ `
varying vec3 vW, vO;
void main(){ vO = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const MARBLE_F = /* glsl */ `
precision highp float;
${COMMON}
uniform mat3 uSpin;
uniform vec3 uCore1, uCore2;
uniform float uGlow;
varying vec3 vW, vO;
float vane(vec3 p){
  // a cat's eye: four curled ribbons of colour inside clear glass
  float a = atan(p.z, p.x) + p.y * 2.2;
  float r = length(p.xz);
  float v = abs(sin(a * 2.));
  return smoothstep(.18, .0, v) * smoothstep(.85, .25, r) * smoothstep(1.0, .55, length(p));
}
void main(){
  vec3 c0 = uMarble.xyz; float rad = uMarble.w;
  vec3 V = normalize(vW - uCam);
  vec3 N = normalize(vW - c0);
  float nv = max(dot(-V, N), 0.);
  float F = .04 + .96 * pow(1. - nv, 5.);
  vec3 refl = env(reflect(V, N), .02);
  vec3 T = refract(V, N, 1. / 1.5);
  // march through the inside
  vec3 p = (vW - c0) / rad; vec3 d = T;
  float tEnd = -2. * dot(p, d);
  vec3 acc = vec3(0.); float tr = 1.;
  const int S = 28;
  for (int i = 0; i < S; i++) {
    float t = (float(i) + .5) / float(S) * tEnd;
    vec3 q = uSpin * (p + d * t);
    float v = vane(q);
    vec3 col = mix(uCore1, uCore2, smoothstep(-.6, .6, q.y));
    float a = v * tEnd / float(S) * 7.;
    acc += tr * a * col * (.55 + .7 * max(dot(normalize(q + vec3(0., 1.5, 0.)), uSun), 0.));
    tr *= exp(-a);
  }
  vec3 pe = p + d * tEnd; vec3 ne = -normalize(pe);
  vec3 T2 = refract(d, ne, 1.5); if (dot(T2, T2) < .01) T2 = reflect(d, ne);
  vec3 through = env(T2, .1) * vec3(.9, .97, .95);
  vec3 col = acc * uSunCol * .9 + tr * through * .85;
  col += acc * uGlow;
  col = mix(col, refl, F);
  vec3 H = normalize(uSun - V);
  col += uSunCol * pow(max(dot(N, H), 0.), 900.) * 14.;
  col += vec3(1.) * pow(max(dot(N, -V), 0.), 2.) * .0;
  gl_FragColor = vec4(outColor(fogged(col, vW)), 1.);
}`;

export const FLAT_V = /* glsl */ `
attribute vec4 iA; attribute vec3 iC; varying vec4 vA; varying vec3 vN, vW, vC;
void main(){ vA = iA; vC = iC; vec4 w = instanceMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
export const FLAT_F = /* glsl */ `
precision highp float;
${COMMON}
varying vec4 vA; varying vec3 vN, vW, vC;
uniform float uMetal;
void main(){
  vec3 N = normalize(vN), V = normalize(uCam - vW);
  vec3 alb = vC;
  vec3 R = reflect(-V, N);
  float nv = max(dot(N, V), 0.);
  vec3 col;
  if (uMetal > .5) { col = alb * (env(R, .25) * 1.1 + uSunCol * pow(max(dot(R, uSun), 0.), 30.) * 2.) + alb * .15; }
  else { float F = .04 + .96 * pow(1. - nv, 5.); col = alb * (uSunCol * max(dot(N, uSun), 0.) + mix(uSkyHor, uSkyTop, .5) * uAmb * .8) + env(R, .1) * F; }
  col += alb * vA.w;
  gl_FragColor = vec4(outColor(fogged(col, vW)), vA.z > 0. ? vA.z : 1.);
}`;

export const TRAIL_V = /* glsl */ `
attribute float side; attribute float age;
varying float vAge; varying float vSide;
void main(){ vAge = age; vSide = side; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
export const TRAIL_F = /* glsl */ `
precision highp float;
uniform vec3 uCol; uniform float uAlpha;
varying float vAge; varying float vSide;
void main(){
  float a = (1. - vAge) * (1. - vSide * vSide) * uAlpha;
  gl_FragColor = vec4(uCol * a, a);
}`;
