// The crowd: thousands of instanced low-poly spectators animated entirely in the vertex shader (stand up, wave, jump, cheer,
// gasp, boo), camera-flash sparkles, GPU-driven confetti. JS only updates a handful of uniforms per frame.
import * as THREE from 'three';
import { TIERS, rowInfo, aisleDist, AISLE_HALF } from './layout.js';
import { PORTALS, PORTAL_W, PORTAL_ROWS } from './shell.js';
import { lightUniforms, ARENA_LIGHT_GLSL } from './stdlight.js';

// ---- person geometry ------------------------------------------------------------------------------------------------------
function personGeometry(detail) {
  const pos = [], nor = [], part = [];
  const box = (cx, cy, cz, w, h, d, p, skipBottom = true) => {
    const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    const f = (a, b, c, e, n) => { for (const v of [a, b, c, a, c, e]) { pos.push(...v); nor.push(...n); part.push(p); } };
    f([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0]);
    f([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]);
    f([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0]);
    if (!skipBottom) f([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]);
    f([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
    f([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]);
  };
  const sphere = (cx, cy, cz, r, ws, hs, p) => {
    const g = new THREE.SphereGeometry(r, ws, hs).toNonIndexed();
    const pa = g.attributes.position, na = g.attributes.normal;
    for (let i = 0; i < pa.count; i++) { pos.push(pa.getX(i) + cx, pa.getY(i) + cy, pa.getZ(i) + cz); nor.push(na.getX(i), na.getY(i), na.getZ(i)); part.push(p); }
    g.dispose();
  };
  if (detail) {
    box(0, 0.40, 0.06, 0.44, 0.07, 0.40, 0);          // seat
    box(0, 0.68, -0.17, 0.44, 0.5, 0.06, 0);          // backrest
    box(0, 0.225, 0.12, 0.34, 0.45, 0.30, 1);         // legs / lower body
    box(0, 0.7, 0.0, 0.4, 0.5, 0.24, 2);              // torso
    sphere(0, 1.06, 0.01, 0.115, 6, 4, 3);            // head
    box(0.255, 0.69, 0.0, 0.1, 0.42, 0.1, 4);         // left arm (+x)
    box(-0.255, 0.69, 0.0, 0.1, 0.42, 0.1, 5);        // right arm
  } else {
    box(0, 0.7, 0.0, 0.42, 0.5, 0.26, 2);
    sphere(0, 1.06, 0.01, 0.12, 4, 3, 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
  return g;
}

// ---- crowd vertex shader --------------------------------------------------------------------------------------------------
const CROWD_VS = /* glsl */`
${ARENA_LIGHT_GLSL}
attribute float aPart; attribute vec3 aPos; attribute vec4 aInfo; attribute vec4 aInfo2;
uniform float uStand, uCheer, uJump, uGasp, uBoo, uWaveT, uWaveAmp, uSeated;
varying vec3 vCol;
#include <fog_pars_vertex>
float h11(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
vec3 skin(float r) {
  if (r < 0.16) return lin(vec3(0.945, 0.79, 0.65)); if (r < 0.34) return lin(vec3(0.88, 0.68, 0.52));
  if (r < 0.52) return lin(vec3(0.78, 0.54, 0.37)); if (r < 0.7) return lin(vec3(0.66, 0.44, 0.29));
  if (r < 0.86) return lin(vec3(0.5, 0.33, 0.22)); return lin(vec3(0.33, 0.21, 0.14));
}
vec3 hairc(float r) {
  if (r < 0.34) return lin(vec3(0.07, 0.06, 0.06)); if (r < 0.6) return lin(vec3(0.2, 0.12, 0.07));
  if (r < 0.76) return lin(vec3(0.38, 0.25, 0.13)); if (r < 0.86) return lin(vec3(0.8, 0.65, 0.3));
  if (r < 0.94) return lin(vec3(0.55, 0.55, 0.58)); return lin(vec3(0.6, 0.2, 0.1));
}
vec3 neutral(float r) {
  float i = floor(r * 12.0);
  if (i < 1.0) return lin(vec3(0.85, 0.85, 0.88)); if (i < 2.0) return lin(vec3(0.12, 0.13, 0.17)); if (i < 3.0) return lin(vec3(0.3, 0.35, 0.44));
  if (i < 4.0) return lin(vec3(0.55, 0.12, 0.18)); if (i < 5.0) return lin(vec3(0.16, 0.38, 0.65)); if (i < 6.0) return lin(vec3(0.17, 0.5, 0.35));
  if (i < 7.0) return lin(vec3(0.75, 0.38, 0.15)); if (i < 8.0) return lin(vec3(0.45, 0.17, 0.4)); if (i < 9.0) return lin(vec3(0.88, 0.89, 0.92));
  if (i < 10.0) return lin(vec3(0.26, 0.2, 0.5)); if (i < 11.0) return lin(vec3(0.7, 0.55, 0.2)); return lin(vec3(0.45, 0.46, 0.5));
}
vec3 pants(float r) {
  if (r < 0.45) return lin(vec3(0.14, 0.2, 0.36)); if (r < 0.7) return lin(vec3(0.08, 0.08, 0.1));
  if (r < 0.85) return lin(vec3(0.5, 0.42, 0.3)); return lin(vec3(0.3, 0.3, 0.33));
}
void main() {
  float seed = aInfo.y;
  float r1 = h11(seed + 1.0), r2 = h11(seed * 2.3 + 5.0), r3 = h11(seed * 3.7 + 9.0), r4 = h11(seed * 5.9 + 13.0);
  float present = aInfo2.x;
  vec3 p = position; vec3 n = normal;
  vec3 albedo = vec3(0.1);
  vec3 emit = vec3(0.0);

  // standing: individual threshold, plus a travelling wave around the bowl
  float stand = clamp((uStand - r1 * 0.9) * 5.0, 0.0, 1.0);
  float wv = fract(aInfo.z - uWaveT);
  float wave = uWaveAmp * smoothstep(0.0, 0.035, wv) * (1.0 - smoothstep(0.05, 0.12, wv));
  float act = max(stand, wave);
  float excite = uExc * (0.35 + 0.65 * r2);
  float t = uTime;
  float hop = abs(sin(t * (6.5 + r3 * 2.0) + r4 * 6.28)) * 0.2 * uJump * act * (0.4 + 0.6 * r2);
  float sway = sin(t * (2.0 + r3 * 2.0) + seed) * 0.02 * (0.4 + excite);
  float lift = act * 0.46 + hop + (1.0 - act) * (0.5 + 0.5 * sin(t * (3.0 + r3 * 3.0) + seed * 4.0)) * 0.022 * excite;
  float armsUp = clamp(uCheer * act + wave * 0.95 + uJump * act * 0.8 + excite * 0.32 * step(0.45, r4) * act, 0.0, 1.0);
  float gasp = uGasp * step(0.12, r2);
  float flap = sin(t * (7.0 + r3 * 5.0) + seed * 3.0);
  float ang = armsUp * (2.55 + 0.45 * flap) * (1.0 - gasp);
  ang += gasp * 2.85;
  ang += uBoo * step(0.1, r3) * (0.5 + 0.35 * sin(t * 9.0 + seed)) * (1.0 - armsUp);

  if (aPart < 0.5) {
    albedo = (mix(uTeamA, uTeamB, step(0.0, aPos.x)) * 0.3 + vec3(0.015, 0.016, 0.03));
  } else if (aPart < 1.5) {
    p.y *= 1.0 + act * 1.0;
    albedo = pants(r3);
  } else if (aPart < 2.5) {
    p.y += lift; p.x += sway * act; p.z += uBoo * 0.05;
  } else if (aPart < 3.5) {
    p.y += lift; p.x += sway * (0.5 + act); p.z += uBoo * 0.06 + sin(t * 2.0 + seed) * 0.01 * excite;
  } else {
    float side = aPart < 4.5 ? 1.0 : -1.0;
    vec3 piv = vec3(side * 0.255, 0.9 + lift, 0.0);
    p.y += lift; p.x += sway * act;
    vec3 q = p - piv;
    float a = side * ang;
    float c = cos(a), s = sin(a);
    p = piv + vec3(q.x * c - q.y * s, q.x * s + q.y * c, q.z);
    n = vec3(n.x * c - n.y * s, n.x * s + n.y * c, n.z);
  }

  // colours
  float rf = h11(seed * 1.7 + 2.0);
  vec3 shirt;
  if (rf < 0.5) {
    float fanA = clamp(0.5 - aPos.x / 26.0, 0.08, 0.92);
    bool isA = h11(seed * 5.3 + 1.0) < fanA;
    bool sec = h11(seed * 8.1 + 3.0) > 0.72;
    shirt = isA ? (sec ? uTeamA2 : uTeamA) : (sec ? uTeamB2 : uTeamB);
    shirt = mix(vec3(dot(shirt, vec3(0.33))), shirt, 0.82);
  } else shirt = neutral(h11(seed * 4.4 + 6.0));
  if (aPart > 1.5 && aPart < 2.5) albedo = shirt;
  else if (aPart > 2.5 && aPart < 3.5) {
    bool hairy = position.y > 1.075 || position.z < -0.03;
    float hat = step(0.84, r4);
    vec3 hatc = h11(seed * 9.1) > 0.5 ? uTeamA2 : uTeamB2;
    albedo = hairy ? mix(hairc(r2), hatc, hat) : skin(r1);
  } else if (aPart > 3.5) {
    bool hand = position.y < 0.62;
    albedo = hand || r4 < 0.35 ? skin(r1) : shirt;
    if (hand && armsUp > 0.55 && step(0.9, r2) > 0.5) emit = vec3(1.0, 1.1, 1.4) * 1.8; // phone / light stick
  }

  // yaw + place
  float yaw = aInfo.x; float cy = cos(yaw), sy = sin(yaw);
  vec3 pr = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);
  vec3 nr = vec3(n.x * cy + n.z * sy, n.y, -n.x * sy + n.z * cy);
  // absent spectators sink into the seat
  if (aPart > 0.5 && present < 0.5) pr.y = -2.0;
  vec3 wp = aPos + pr;
  vCol = albedo * arenaLight(wp, normalize(nr)) + emit;
  vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const CROWD_FS = /* glsl */`
varying vec3 vCol;
#include <fog_pars_fragment>
void main() {
  gl_FragColor = vec4(vCol, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

const SPARK_VS = /* glsl */`
uniform float uTime, uRate, uBurst, uScale; attribute float aSeed; varying float vI;
float h11(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
void main() {
  float ph = fract(uTime * (0.07 + uRate * 0.55) * (0.6 + 0.8 * h11(aSeed)) + h11(aSeed * 3.1));
  float i = ph < 0.035 ? 1.0 - ph / 0.035 : 0.0;
  float b = uBurst * step(h11(aSeed * 7.7 + floor(uTime * 12.0)), 0.55) * (0.5 + 0.5 * sin(uTime * 40.0 + aSeed * 50.0));
  vI = max(i, b);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = vI > 0.01 ? clamp(uScale * (0.35 + 0.65 * vI) / -mv.z, 3.0, 56.0) : 0.0;
}`;
const SPARK_FS = /* glsl */`
varying float vI;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float core = exp(-d * d * 90.0);
  float star = exp(-abs(c.x) * 55.0) * exp(-abs(c.y) * 5.0) + exp(-abs(c.y) * 55.0) * exp(-abs(c.x) * 5.0);
  float a = (core * 1.4 + star * 0.9) * vI;
  gl_FragColor = vec4(vec3(1.0, 0.97, 0.9) * a * 3.0, a);
}`;

const CONF_VS = /* glsl */`
uniform float uTime, uScale; attribute vec4 aStart; attribute vec4 aVel; varying vec3 vC; varying float vA;
vec3 hue(float h) { return clamp(abs(fract(h + vec3(0.0, 0.6667, 0.3333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
void main() {
  float t = uTime - aStart.w;
  float life = 6.0;
  float seed = aVel.w;
  if (t < 0.0 || t > life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vA = 0.0; vC = vec3(0.0); return; }
  // drag towards terminal fall speed, flutter
  float k = 1.6;
  vec3 v0 = aVel.xyz; float term = -1.1;
  float e = (1.0 - exp(-k * t)) / k;
  vec3 p = aStart.xyz + vec3(v0.x * e, (v0.y - term) * e + term * t, v0.z * e);
  p.x += sin(t * 3.0 + seed * 40.0) * 0.35 * min(t, 1.5);
  p.z += cos(t * 2.6 + seed * 25.0) * 0.35 * min(t, 1.5);
  p.y = max(p.y, 0.02);
  vC = hue(fract(seed * 7.0)) * 1.15 + 0.06;
  vA = (1.0 - smoothstep(life - 1.2, life, t)) * (0.55 + 0.45 * sin(t * 12.0 + seed * 90.0));
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(uScale / -mv.z, 3.0, 20.0);
}`;
const CONF_FS = /* glsl */`
varying vec3 vC; varying float vA;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  if (abs(c.y) > 0.3) discard;
  gl_FragColor = vec4(vC * (0.7 + 0.8 * vA), 1.0);
  #include <colorspace_fragment>
}`;

export function createCrowd({ q, group, hideInReflection }) {
  // ---- seat layout -> instances --------------------------------------------------------------------------------------------
  let seed = 98765;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const tiers = [];
  const sparkSeats = [];
  for (const t of TIERS) {
    if (t.name === 'upper' && !q.upper) continue;
    const pos = [], info = [], info2 = [];
    const push = (x, y, z, yaw, r, row) => {
      if (rnd() > q.crowd) return;
      const s = rnd() * 1000 + 1;
      const ringS = Math.atan2(z / 21, x / 28) / (Math.PI * 2) + 0.5;
      pos.push(x, y, z);
      info.push(yaw, s, ringS, row / t.rows);
      info2.push(rnd() < 0.93 ? 1 : 0, 0, 0, 0);
      if (t.detail && r < 9 && rnd() < 0.09) sparkSeats.push(x, y + 1.25, z);
    };
    for (let r = 0; r < t.rows; r++) {
      const { h, zf, xf, XE, ZE } = rowInfo(t, r);
      const sit = 0.45 * t.depth;
      // side stands (+-z)
      for (const sgn of [-1, 1]) {
        for (let x = -XE + 0.35; x <= XE - 0.3; x += t.gap) {
          if (aisleDist(x) < AISLE_HALF) continue;
          if (t.detail && r < PORTAL_ROWS && PORTALS.some((p) => p.axis === 'z' && p.sgn === sgn && Math.abs(x - p.c) < PORTAL_W / 2 + 0.3)) continue;
          push(x, h, sgn * (zf + sit), sgn > 0 ? Math.PI : 0, r, r);
        }
        for (let z = -ZE + 0.35; z <= ZE - 0.3; z += t.gap) {
          if (aisleDist(z) < AISLE_HALF) continue;
          if (t.detail && r < PORTAL_ROWS && PORTALS.some((p) => p.axis === 'x' && p.sgn === sgn && Math.abs(z - p.c) < PORTAL_W / 2 + 0.3)) continue;
          push(sgn * (xf + sit), h, z, sgn > 0 ? -Math.PI / 2 : Math.PI / 2, r, r);
        }
      }
    }
    tiers.push({ t, pos, info, info2, count: pos.length / 3 });
  }

  const uni = {
    uStand: { value: 0 }, uCheer: { value: 0 }, uJump: { value: 0 }, uGasp: { value: 0 }, uBoo: { value: 0 },
    uWaveT: { value: 0 }, uWaveAmp: { value: 0 }, uSeated: { value: 1 },
  };
  const meshes = [];
  let total = 0;
  for (const tier of tiers) {
    const proto = personGeometry(tier.t.detail);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = proto.index;
    geo.setAttribute('position', proto.attributes.position);
    geo.setAttribute('normal', proto.attributes.normal);
    geo.setAttribute('aPart', proto.attributes.aPart);
    geo.setAttribute('aPos', new THREE.InstancedBufferAttribute(new Float32Array(tier.pos), 3));
    geo.setAttribute('aInfo', new THREE.InstancedBufferAttribute(new Float32Array(tier.info), 4));
    geo.setAttribute('aInfo2', new THREE.InstancedBufferAttribute(new Float32Array(tier.info2), 4));
    geo.instanceCount = tier.count;
    total += tier.count;
    const mat = new THREE.ShaderMaterial({
      uniforms: Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog), lightUniforms, uni),
      vertexShader: CROWD_VS, fragmentShader: CROWD_FS, fog: true,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.name = 'crowd-' + tier.t.name;
    group.add(mesh);
    meshes.push(mesh);
    hideInReflection.push(mesh);
  }

  // ---- camera-flash sparkles ---------------------------------------------------------------------------------------------------
  const nSpark = Math.min(q.sparkles, sparkSeats.length / 3);
  const sp = new Float32Array(nSpark * 3), ss = new Float32Array(nSpark);
  for (let i = 0; i < nSpark; i++) {
    const k = Math.floor(rnd() * (sparkSeats.length / 3)) * 3;
    sp[i * 3] = sparkSeats[k] + (rnd() - 0.5) * 0.2; sp[i * 3 + 1] = sparkSeats[k + 1]; sp[i * 3 + 2] = sparkSeats[k + 2];
    ss[i] = rnd() * 100 + 1;
  }
  const sgeo = new THREE.BufferGeometry();
  sgeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  sgeo.setAttribute('aSeed', new THREE.BufferAttribute(ss, 1));
  const suni = { uTime: lightUniforms.uTime, uRate: { value: 0.3 }, uBurst: { value: 0 }, uScale: { value: 24 } };
  const smat = new THREE.ShaderMaterial({ uniforms: suni, vertexShader: SPARK_VS, fragmentShader: SPARK_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const sparks = new THREE.Points(sgeo, smat);
  sparks.frustumCulled = false;
  group.add(sparks);
  hideInReflection.push(sparks);

  // ---- confetti ------------------------------------------------------------------------------------------------------------------
  const NC = q.confetti;
  const cStart = new Float32Array(NC * 4).fill(0), cVel = new Float32Array(NC * 4);
  cStart.fill(0);
  for (let i = 0; i < NC; i++) { cStart[i * 4 + 3] = -100; cVel[i * 4 + 3] = rnd(); }
  const cgeo = new THREE.BufferGeometry();
  const aStart = new THREE.BufferAttribute(cStart, 4), aVel = new THREE.BufferAttribute(cVel, 4);
  aStart.setUsage(THREE.DynamicDrawUsage); aVel.setUsage(THREE.DynamicDrawUsage);
  cgeo.setAttribute('aStart', aStart); cgeo.setAttribute('aVel', aVel);
  cgeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NC * 3), 3));
  const cuni = { uTime: { value: 0 }, uScale: { value: 190 } };
  const cmat = new THREE.ShaderMaterial({ uniforms: cuni, vertexShader: CONF_VS, fragmentShader: CONF_FS, depthWrite: false });
  const confetti = new THREE.Points(cgeo, cmat);
  confetti.frustumCulled = false;
  group.add(confetti);
  hideInReflection.push(confetti);
  let cHead = 0, cDirty = false;
  let clock = 0;

  function emit(x, y, z, n, spread, up, horiz = 0, hx = 0, hz = 0) {
    for (let i = 0; i < n; i++) {
      const k = cHead; cHead = (cHead + 1) % NC;
      cStart[k * 4] = x + (rnd() - 0.5) * spread * 0.3; cStart[k * 4 + 1] = y + rnd() * 0.5; cStart[k * 4 + 2] = z + (rnd() - 0.5) * spread * 0.3;
      cStart[k * 4 + 3] = clock + rnd() * 0.25;
      cVel[k * 4] = (rnd() - 0.5) * spread + hx * horiz; cVel[k * 4 + 1] = up * (0.55 + 0.6 * rnd()); cVel[k * 4 + 2] = (rnd() - 0.5) * spread + hz * horiz;
    }
    cDirty = true;
  }

  // ---- reactions --------------------------------------------------------------------------------------------------------------------
  const S = { stand: 0, cheer: 0, jump: 0, gasp: 0, boo: 0, waveLeft: 0, waveT: 0, waveAmp: 0 };
  const fx = {
    /** Confetti burst from a point (cannon). */
    confetti(x, y, z, n = 120, up = 9, spread = 7) { emit(x, y, z, n, spread, up); },
    /** Ceiling rain over the court. */
    rain(n = 220) { for (let i = 0; i < n; i += 20) emit((rnd() - 0.5) * 26, 6.5 + rnd() * 3, (rnd() - 0.5) * 14, Math.min(20, n - i), 2.5, -0.5); },
  };
  function react(kind, intensity = 1) {
    const i = Math.max(0, Math.min(1, intensity));
    switch (kind) {
      case 'cheer':
        S.cheer = Math.max(S.cheer, 0.4 + 0.6 * i); S.stand = Math.max(S.stand, 0.35 + 0.75 * i); S.jump = Math.max(S.jump, i * 0.5);
        if (i > 0.8) {
          fx.rain(180);
          for (const sx of [-1, 1]) for (const sz of [-1, 1]) emit(sx * 17, 3.5, sz * 10.5, 50, 3.5, 8.5, 6.5, -sx, -sz * 0.7);
        }
        break;
      case 'jump': S.jump = Math.max(S.jump, 0.4 + 0.6 * i); S.stand = Math.max(S.stand, 0.5 + 0.5 * i); S.cheer = Math.max(S.cheer, 0.6 * i); break;
      case 'gasp': S.gasp = Math.max(S.gasp, i); break;
      case 'boo': S.boo = Math.max(S.boo, i); break;
      case 'wave': S.waveLeft = 1 + Math.round(i * 2); S.waveAmp = 1; S.waveT = 0; break;
      case 'sit': S.stand = 0; S.cheer *= 0.2; S.jump = 0; S.waveLeft = 0; break;
      default: break;
    }
  }

  function update(dt, env) {
    clock += dt;
    cuni.uTime.value = clock;
    const exc = Math.max(0, Math.min(1, env.excitement ?? 0.3));
    const baseStand = Math.max(0, (exc - 0.55) / 0.45) * 0.5;
    S.stand = Math.max(0, S.stand - dt * 0.12);
    S.cheer = Math.max(0, S.cheer - dt * 0.4);
    S.jump = Math.max(0, S.jump - dt * 0.45);
    S.gasp = Math.max(0, S.gasp - dt * 0.9);
    S.boo = Math.max(0, S.boo - dt * 0.35);
    if (S.waveLeft > 0) {
      S.waveT += dt * 0.27;
      if (S.waveT >= 1) { S.waveT -= 1; S.waveLeft -= 1; }
    } else S.waveAmp = Math.max(0, S.waveAmp - dt * 2);
    uni.uStand.value = Math.max(baseStand, S.stand);
    uni.uCheer.value = Math.min(1, S.cheer + exc * 0.15);
    uni.uJump.value = S.jump;
    uni.uGasp.value = S.gasp;
    uni.uBoo.value = S.boo;
    uni.uWaveT.value = S.waveT;
    uni.uWaveAmp.value = S.waveAmp;
    const flash = Math.max(0, Math.min(1, env.flash ?? 0));
    suni.uRate.value = 0.1 + 0.9 * exc;
    suni.uBurst.value = flash;
    lightUniforms.uBurst.value = flash * 0.6;
    lightUniforms.uExc.value = exc;
    if (cDirty) { aStart.needsUpdate = true; aVel.needsUpdate = true; cDirty = false; }
  }

  return {
    react, update, fx, meshes, count: total, confetti, sparks,
    dispose() { meshes.forEach((m) => { m.geometry.dispose(); m.material.dispose(); group.remove(m); }); sgeo.dispose(); smat.dispose(); cgeo.dispose(); cmat.dispose(); group.remove(sparks, confetti); },
  };
}
