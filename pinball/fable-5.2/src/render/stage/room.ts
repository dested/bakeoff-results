// The arcade at night: light rig (environment map + one shadowed key), polished floor with a
// blurred planar reflection, brick wall lit by the machines, practical lamps, haze and dust.
// All room surfaces are unlit RawShaderMaterials that compute their light analytically, so they
// cost no scene lights and never recompile when the number of lights changes.
import * as THREE from 'three';
import { REFLECT_LAYER, noiseTexture, rng } from './shared.ts';

const WALL_Z = -12;
const MAX = 6;

// ---------------------------------------------------------------- environment

function buildEnvironment(renderer: THREE.WebGLRenderer): { texture: THREE.Texture; dispose(): void } {
  const s = new THREE.Scene();
  const col = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
  const warm = col(1, 0.83, 0.62), white = col(1, 0.95, 0.88), cool = col(0.5, 0.74, 1), amber = col(1, 0.5, 0.16);
  const teal = col(0.25, 0.85, 0.8), red = col(1, 0.22, 0.12);

  // Dome: black ceiling, a lifted horizon, light bounced back up by the floor and the playfield.
  const dome = new THREE.SphereGeometry(60, 48, 32);
  const p = dome.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 60, z = p.getZ(i) / 60;
    const hz = Math.exp(-Math.pow((y - 0.03) * 5.5, 2)) * 0.085;
    const up = y > 0 ? 0.014 + 0.02 * y : 0.016 + 0.085 * Math.exp(-Math.pow((y + 0.62) * 3.2, 2));
    const back = 1 + 0.45 * z;
    c[i * 3] = (up + hz * 1.1) * back; c[i * 3 + 1] = (up * 0.92 + hz * 0.85) * back; c[i * 3 + 2] = (up * 0.86 + hz * 0.72) * back;
  }
  dome.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const dm = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide });
  s.add(new THREE.Mesh(dome, dm));

  // Every lamp is a soft-edged card: hard HDR edges would show the texels of the cube map.
  const geo = new THREE.PlaneGeometry(2, 2);
  const base = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    uniforms: { c: { value: new THREE.Color() }, e: { value: new THREE.Vector3() } },
    vertexShader: 'in vec3 position; uniform mat4 modelViewMatrix, projectionMatrix; out vec2 q; void main() { q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'precision highp float; in vec2 q; uniform vec3 c, e; out vec4 o; void main() { vec2 a = e.z > 0.5 ? vec2(length(q), 0.0) : abs(q); vec2 k = smoothstep(vec2(1.0), vec2(1.0) - e.xy, a); o = vec4(c * k.x * k.y, 1.0); }',
  });
  const mats = [base];
  const card = (colr: THREE.Color, k: number, w: number, h: number, pos: [number, number, number], ex = 0.4, ey = 0.1, round = false) => {
    const m = base.clone(); mats.push(m);
    m.uniforms.c.value = colr.clone().multiplyScalar(k); m.uniforms.e.value = new THREE.Vector3(ex, ey, round ? 1 : 0);
    const q = new THREE.Mesh(geo, m); q.position.set(...pos); q.scale.set(w / 2, h / 2, 1); s.add(q);
    return q;
  };
  const down = (q: THREE.Mesh) => { q.rotation.x = Math.PI / 2; };
  const face = (q: THREE.Mesh) => q.lookAt(0, 0, 0);
  // ceiling: faint wash, then two long strip softboxes along the machine
  down(card(warm, 0.085, 34, 40, [0, 15, 0], 1, 1));
  for (const x of [-4.2, 4.2]) {
    down(card(white, 0.55, 3.0, 28, [x, 13.6, -1], 1, 0.15));
    down(card(white, 12, 0.95, 25, [x, 13.5, -1], 0.35, 0.02));
  }
  down(card(warm, 8, 15, 0.9, [0, 12.5, 16.5], 0.04, 0.4));
  // bounce card behind the player, cool window on the left, tungsten on the right
  face(card(warm, 0.75, 22, 9, [0, 6, 24], 0.8, 0.8));
  face(card(cool, 4.4, 1.6, 11, [-20, 5.5, 3], 0.3, 0.06));
  face(card(cool, 2.4, 0.5, 11, [-19.4, 5.5, 6], 0.4, 0.06));
  face(card(amber, 4, 2.4, 5, [20, 4.2, -5], 0.3, 0.15));
  face(card(warm, 3.2, 0.7, 8, [19, 5.2, 8], 0.4, 0.08));
  // bulbs along the back wall, then the far lights of the arcade around the horizon
  for (let i = 0; i < 9; i++) face(card(warm, 22, 0.75, 0.75, [-15 + i * 3.75, 6.6 + Math.sin(i * 1.7) * 0.25, -16], 0.9, 1, true));
  const r = rng(31), tints = [amber, warm, teal, red, cool, warm];
  for (let i = 0; i < 26; i++) {
    const a = (i + r() * 0.7) / 26 * Math.PI * 2, w = 0.7 + r() * 2.1;
    face(card(tints[i % 6], 0.5 + r() * 2.6, w, w * (r() > 0.6 ? 2.2 : 1), [Math.sin(a) * 22, -0.5 + r() * 4.2, Math.cos(a) * 22], 0.45, 0.4, r() > 0.5));
  }

  const gen = new THREE.PMREMGenerator(renderer);
  const rt = gen.fromScene(s, 0, 0.1, 120, { size: 512 });
  gen.dispose(); dome.dispose(); dm.dispose(); geo.dispose();
  for (const m of mats) m.dispose();
  return { texture: rt.texture, dispose: () => rt.dispose() };
}

// ---------------------------------------------------------------- shaders

const RAW = /* glsl */ `
precision highp float;
precision highp sampler2D;
`;
const WORLD_VERT = RAW + /* glsl */ `
in vec3 position;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
out vec3 vP;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

const MACHINES = /* glsl */ `
uniform float uMx[${MAX}]; uniform vec3 uGlow[${MAX}]; uniform int uN; uniform float uFocus;
uniform sampler2D tNoise; uniform vec3 cameraPosition;
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
`;

const FLOOR_FRAG = RAW + MACHINES + /* glsl */ `
uniform sampler2D tRefl; uniform mat4 uReflMat; uniform float uRefl; uniform vec3 uKey;
in vec3 vP; out vec4 o;
float box(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
void main() {
  vec2 p = vP.xz;
  vec3 V = cameraPosition - vP; float dist = length(V); V /= dist;
  // 60 cm tiles, two near-blacks, thin bevelled joints
  vec2 g = p / 6.0 + vec2(0.5, 0.18); vec2 id = floor(g), f = fract(g) - 0.5;
  vec2 fw = fwidth(g);
  vec2 ed = 0.5 - abs(f);
  vec2 jt = smoothstep(vec2(0.004) + fw, vec2(0.0), ed);
  float joint = max(jt.x, jt.y) * clamp(0.02 / max(fw.x + fw.y, 0.004), 0.0, 1.0);
  float chk = mod(id.x + id.y, 2.0);
  vec4 n1 = texture(tNoise, p * 0.021 + id * 0.37), n2 = texture(tNoise, p * 0.11 + id * 0.13);
  float tone = fract(sin(dot(id, vec2(12.98, 78.2))) * 437.5);
  vec3 alb = mix(vec3(0.018, 0.017, 0.0165), vec3(0.052, 0.048, 0.044), chk) * (0.72 + 0.4 * n1.r + 0.25 * n2.g + 0.14 * tone);
  alb *= 1.0 - 0.75 * joint;

  vec3 E = vec3(0.0); float ao = 1.0;
  for (int i = 0; i < uN; i++) {
    vec2 q = p - vec2(uMx[i], 0.0);
    float d = box(q, vec2(2.4, 5.6)) - 0.4;
    ao *= mix(0.10, 1.0, smoothstep(-2.0, 3.6, d));
    float front = exp(-dot((q - vec2(0.0, 9.0)) / vec2(5.2, 6.5), (q - vec2(0.0, 9.0)) / vec2(5.2, 6.5)));
    float under = exp(-max(d, 0.0) * 0.55) * (1.0 - 0.6 * smoothstep(0.0, -2.5, d));
    E += uGlow[i] * (front * 1.2 + under * 3.2 + 0.7 / (1.0 + dot(q, q) * 0.025));
  }
  vec2 k = (p - vec2(uFocus, 3.0)) / vec2(7.5, 11.0);
  E += uKey * exp(-dot(k, k) * 1.6);
  vec3 c = alb * E * ao;

  // Reflection: mip + rotated disc, taller than wide like any not quite polished floor
  float rough = clamp(0.22 + 0.75 * (n1.g - 0.35) + 0.35 * (n2.r - 0.5) + chk * 0.12, 0.06, 1.0);
  float fr = 0.13 + 0.70 * pow(1.0 - clamp(V.y, 0.0, 1.0), 2.6);
  fr *= (1.0 - 0.45 * rough) * (1.0 - joint * 0.8);
  if (uRefl > 0.0) {
    vec4 h = uReflMat * vec4(vP, 1.0);
    vec2 uv = h.xy / h.w;
    vec2 bump = (texture(tNoise, p * 0.05).rg + texture(tNoise, p * 0.17).gr - 1.0) * vec2(0.010, 0.016);
    bump += (vec2(tone, fract(tone * 7.3)) - 0.5) * vec2(0.004, 0.012); // tiles never sit perfectly level
    uv += bump * 30.0 / (dist + 12.0);
    float a = ign(gl_FragCoord.xy) * 6.2832;
    vec2 dir = vec2(cos(a), sin(a));
    const mat2 R = mat2(-0.73736888, 0.67549029, -0.67549029, -0.73736888);
    vec2 rad = vec2(0.0045, 0.0125) * (0.35 + 1.5 * rough);
    float lod = 1.2 + 1.8 * rough;
    vec3 s = vec3(0.0); float ws = 0.0;
    for (int i = 0; i < 12; i++) {
      float r = (float(i) + 0.5) / 12.0;
      dir = R * dir;
      vec3 t = min(textureLod(tRefl, uv + dir * sqrt(r) * rad, lod).rgb, vec3(6.0));
      float w = 1.0 - 0.6 * r;
      s += t * w; ws += w;
    }
    c += s / ws * fr * uRefl;
  } else {
    vec3 s = vec3(0.0);
    for (int i = 0; i < uN; i++) {
      vec2 q = p - vec2(uMx[i], 0.0);
      s += uGlow[i] * exp(-q.x * q.x * 0.12) * exp(-max(q.y - 6.0, 0.0) * 0.09) * smoothstep(2.0, 8.0, q.y);
    }
    c += s * fr * 0.8;
  }
  float far = smoothstep(62.0, 22.0, length(p * vec2(0.8, 1.0)));
  o = vec4(c * far, 1.0);
}`;

const WALL_FRAG = RAW + MACHINES + /* glsl */ `
uniform vec3 uWarm; uniform float uSpacing;
in vec3 vP; out vec4 o;
float h1(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
// height: 1 on the brick, 0 in the joint
float brick(vec2 p, out vec2 id) {
  vec2 b = vec2(2.25, 0.75); float row = floor(p.y / b.y);
  p.x += mod(row, 2.0) * 1.125 + h1(vec2(row, 3.0)) * 0.12;
  id = vec2(floor(p.x / b.x), row);
  vec2 f = abs(fract(p / b) - 0.5) * b, e = b * 0.5 - f;
  e += (texture(tNoise, p * 0.11).rg - 0.5) * 0.045;
  float d = min(e.x, e.y);
  return smoothstep(0.02, 0.10, d);
}
void main() {
  vec2 p = vP.xy; vec2 id, j;
  float px = max(fwidth(p.x), fwidth(p.y));
  float e = max(0.035, px * 0.75);
  float soft = clamp(0.16 / max(px, 0.02), 0.0, 1.0);
  float h = brick(p, id), hx = brick(p + vec2(e, 0.0), j), hy = brick(p + vec2(0.0, e), j);
  vec4 n = texture(tNoise, p * 0.09), m = texture(tNoise, p * 0.013 + 0.3);
  float r = h1(id);
  vec3 N = normalize(vec3((h - hx) * 0.8, (h - hy) * 0.8, 1.0) + vec3((h1(id + 5.0) - 0.5) * 0.12, (h1(id + 9.0) - 0.5) * 0.16, 0.0) + vec3(n.rg - 0.5, 0.0) * 0.35);
  N = normalize(mix(vec3(0.0, 0.0, 1.0), N, soft));
  // Old painted brick: dark green-black paint worn through to clay here and there
  vec3 clay = mix(vec3(0.16, 0.070, 0.045), vec3(0.085, 0.045, 0.036), r);
  vec3 paint = vec3(0.050, 0.047, 0.046) * (0.8 + 0.5 * r);
  vec3 alb = mix(paint, clay, smoothstep(0.50, 0.72, m.r * 0.65 + n.g * 0.35 + r * 0.12));
  alb = mix(vec3(0.030, 0.028, 0.026), alb, h) * (0.65 + 0.7 * n.r);
  vec3 V = normalize(cameraPosition - vP);
  vec3 c = vec3(0.0);
  for (int i = 0; i < uN; i++) {
    vec3 L = vec3(uMx[i], clamp(vP.y, 12.5, 17.0), ${(WALL_Z + 2.3).toFixed(1)}) - vP; float d2 = dot(L, L); L /= sqrt(d2);
    float nl = max(dot(N, L), 0.0);
    vec3 H = normalize(L + V);
    float sp = pow(max(dot(N, H), 0.0), 22.0) * 0.035 * h;
    // the machine itself hides most of the light it throws at the wall low down
    c += uGlow[i] * (alb * nl + sp) * 60.0 / (5.0 + d2) * smoothstep(-8.0, 13.0, vP.y);
  }
  // Warm wall washers between the machines
  float cell = floor(vP.x / uSpacing), x0 = (cell + 0.5) * uSpacing;
  for (int k = -1; k <= 1; k++) {
    vec3 S = vec3(x0 + float(k) * uSpacing, 26.5, ${(WALL_Z + 1.5).toFixed(1)});
    vec3 L = S - vP; float d2 = dot(L, L); L /= sqrt(d2);
    float cone = smoothstep(0.62, 0.97, abs(L.y));
    float lim = smoothstep(40.0, 24.0, abs(S.x));
    c += uWarm * lim * alb * max(dot(N, L), 0.0) * cone * 34.0 / (1.0 + d2);
  }
  c *= smoothstep(52.0, 16.0, abs(vP.x)) * (0.35 + 0.65 * smoothstep(0.0, 5.0, vP.y));
  o = vec4(c, 1.0);
}`;

// Everything that glows in the air is one instanced draw call.
const GLOW_VERT = RAW + /* glsl */ `
in vec3 position; in vec3 iPos; in vec3 iSize; in vec3 iCol; in vec2 iUv;
uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition;
out vec2 vQ; out vec3 vC; out vec3 vW; flat out float vK; flat out vec2 vCell;
void main() {
  vQ = position.xy; vC = iCol; vK = iSize.z; vCell = iUv;
  vec3 w = iPos;
  if (vK > 3.5) w += vec3(position.x * iSize.x, 0.0, position.y * iSize.y);
  else {
    vec3 f = cameraPosition - iPos;
    vec3 r = normalize(vec3(f.z, 0.0, -f.x));
    vec3 up = vK > 0.5 && vK < 1.5 ? normalize(cross(f, r)) : vec3(0.0, 1.0, 0.0);
    w += r * position.x * iSize.x + up * position.y * iSize.y;
  }
  vW = w;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;
const GLOW_FRAG = RAW + /* glsl */ `
uniform sampler2D tNoise, tAtlas; uniform float uTime;
in vec2 vQ; in vec3 vC; in vec3 vW; flat in float vK; flat in vec2 vCell; out vec4 o;
void main() {
  float r = length(vQ), a = 0.0, occ = 0.0; vec3 c = vC;
  float drift = texture(tNoise, vW.xy * 0.018 + vec2(uTime * 0.0035, -uTime * 0.0021)).r * 0.65 + texture(tNoise, vW.xy * 0.05 - vec2(uTime * 0.006, uTime * 0.002)).r * 0.5;
  if (vK < 0.5) { float f = max(1.0 - r, 0.0); a = f * f * (3.0 - 2.0 * f) * (0.5 + 0.9 * drift); }                 // halo
  else if (vK < 1.5) { float w = fwidth(r) * 1.5 + 0.05; a = smoothstep(1.0, 1.0 - w, r) * (0.72 + 0.4 * r * r); }  // bokeh disc
  else if (vK < 2.5) { // light cone, narrow at the top
    float y = vQ.y * 0.5 + 0.5, half_w = mix(1.0, 0.12, y);
    float s = 1.0 - smoothstep(0.0, half_w, abs(vQ.x));
    a = s * s * smoothstep(0.0, 0.5, y) * (0.35 + 0.65 * y) * (0.45 + 1.0 * drift);
  } else if (vK < 3.5) { // blurred cabinet from the atlas, premultiplied
    vec4 t = textureLod(tAtlas, (vCell + vQ * 0.5 + 0.5) * vec2(0.25, 1.0), 1.0);
    c = t.rgb * t.rgb * vC; a = 1.0; occ = t.a;
  } else { vec2 e = smoothstep(vec2(1.0), vec2(0.96), abs(vQ)); a = e.x * e.y; occ = a; }                              // tube
  if (vK < 2.5) a *= smoothstep(${WALL_Z.toFixed(1)}, ${(WALL_Z + 2.6).toFixed(1)}, vW.z) * smoothstep(0.0, 3.0, vW.y); // never cut a hard line into a surface
  o = vec4(c * a, occ);
}`;

const DUST_VERT = RAW + /* glsl */ `
in vec3 position; in vec3 iSeed;
uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition; uniform float uTime, uPx;
uniform float uMx[${MAX}]; uniform vec3 uGlow[${MAX}]; uniform int uN; uniform float uFocus; uniform vec3 uKey;
out vec3 vC;
void main() {
  vec3 p = position;
  p += vec3(sin(uTime * 0.11 * iSeed.x + iSeed.y * 40.0), sin(uTime * 0.07 * iSeed.y + iSeed.z * 40.0), cos(uTime * 0.09 * iSeed.z + iSeed.x * 40.0)) * 1.4;
  p.y = 6.0 + mod(p.y - uTime * 0.06 * iSeed.x - 6.0, 22.0);
  vec2 k = (p.xz - vec2(uFocus, 1.0)) / (3.0 + (27.0 - p.y) * 0.22);
  vec3 c = uKey * exp(-dot(k, k)) * 0.9;
  for (int i = 0; i < uN; i++) { vec3 d = p - vec3(uMx[i], 14.0, -4.0); c += uGlow[i] * 2.4 / (3.0 + dot(d, d) * 0.5); }
  vec4 v = viewMatrix * vec4(p, 1.0);
  float z = -v.z;
  float size = (0.012 + 0.016 * iSeed.y) * uPx / max(z, 0.1);
  float near = smoothstep(3.0, 7.0, z);
  vC = c * near * min(1.0, size * size * 0.5) * (0.4 + iSeed.z) * (0.75 + 0.25 * sin(uTime * 0.7 + iSeed.x * 60.0));
  gl_PointSize = clamp(size, 1.6, 7.0);
  gl_Position = projectionMatrix * v;
}`;
const DUST_FRAG = RAW + /* glsl */ `
in vec3 vC; out vec4 o;
void main() { float r = length(gl_PointCoord - 0.5) * 2.0; o = vec4(vC * smoothstep(1.0, 0.2, r), 0.0); }`;

/** Four upright video cabinets, drawn blurred: background that never needs to be in focus. */
function videoCabinets(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  const looks = [['#e9a23b', '#2f6f8f', '#f3ead2'], ['#c9412e', '#d9c27a', '#7fc4b8'], ['#3f8f86', '#c46a2c', '#e8d9a8'], ['#d8d0b8', '#a33a2a', '#5f9fc0']];
  x.filter = 'blur(8px)';
  looks.forEach(([marq, scr, hi], i) => {
    x.save(); x.translate(i * 256 + 48, 24);
    x.fillStyle = '#070605';
    x.beginPath(); x.moveTo(6, 0); x.lineTo(154, 0); x.lineTo(160, 70); x.lineTo(148, 205); x.lineTo(166, 235); x.lineTo(160, 470); x.lineTo(0, 470); x.lineTo(-6, 235); x.lineTo(12, 205); x.lineTo(0, 70); x.closePath(); x.fill();
    const g = x.createLinearGradient(0, 8, 0, 56); g.addColorStop(0, marq); g.addColorStop(0.5, hi); g.addColorStop(1, marq);
    x.fillStyle = g; x.fillRect(12, 10, 136, 44);
    const s = x.createRadialGradient(80, 140, 8, 80, 140, 86); s.addColorStop(0, hi); s.addColorStop(0.35, scr); s.addColorStop(1, '#0a0a0c');
    x.fillStyle = s; x.fillRect(26, 88, 108, 100);
    x.globalAlpha = 0.5; x.fillStyle = scr; x.fillRect(10, 222, 140, 9);
    x.globalAlpha = 0.35; x.fillStyle = marq; x.fillRect(58, 330, 14, 18); x.fillRect(88, 330, 14, 18);
    x.restore();
  });
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}

// ---------------------------------------------------------------- room

export class Room {
  group = new THREE.Group();
  envMap: THREE.Texture;
  key: THREE.SpotLight;
  private env: { dispose(): void };
  private floor: THREE.Mesh<THREE.PlaneGeometry, THREE.RawShaderMaterial>;
  private wall: THREE.Mesh<THREE.PlaneGeometry, THREE.RawShaderMaterial>;
  private glow: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.RawShaderMaterial>;
  private dust: THREE.Points<THREE.BufferGeometry, THREE.RawShaderMaterial>;
  private atlas = videoCabinets();
  private mirror: THREE.WebGLRenderTarget | null = null;
  private mirrorCam = new THREE.PerspectiveCamera();
  private q: 0 | 1 | 2 = 2;
  private frame = 0;
  private n: number;
  private xs: number[] = [];
  private glows: THREE.Color[] = [];
  private focus = 0; private focusGoal = 0; private focusSet = false;
  private shared: Record<string, THREE.IUniform>;
  private haloStart = 0;
  private wantMirror = true;

  constructor(private renderer: THREE.WebGLRenderer, opts: { machines: number; spacing: number }) {
    const env = buildEnvironment(renderer);
    this.env = env; this.envMap = env.texture;
    this.n = Math.min(MAX, opts.machines);
    const mx = new Float32Array(MAX);
    for (let i = 0; i < MAX; i++) {
      const x = (i - (this.n - 1) / 2) * opts.spacing;
      mx[i] = x;
      if (i < this.n) this.xs.push(x);
      this.glows.push(new THREE.Color(0.35, 0.22, 0.12));
    }
    const shared = this.shared = {
      uMx: { value: mx }, uGlow: { value: this.glows }, uN: { value: this.n }, uFocus: { value: 0 },
      tNoise: { value: noiseTexture() }, uKey: { value: new THREE.Color(1.0, 0.86, 0.70).multiplyScalar(0.55) }, uTime: { value: 0 },
    };
    const raw = (vertexShader: string, fragmentShader: string, uniforms: Record<string, THREE.IUniform>, more: THREE.ShaderMaterialParameters = {}) =>
      new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader, fragmentShader, uniforms: { ...shared, ...uniforms }, ...more });

    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(150, 90), raw(WORLD_VERT, FLOOR_FRAG, {
      tRefl: { value: null }, uReflMat: { value: new THREE.Matrix4() }, uRefl: { value: 0 },
    }));
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.position.z = WALL_Z + 45;
    this.floor.onBeforeRender = (r, scene, camera) => this.renderMirror(r, scene, camera as THREE.PerspectiveCamera);
    this.floor.name = 'room-floor';

    this.wall = new THREE.Mesh(new THREE.PlaneGeometry(130, 52), raw(WORLD_VERT, WALL_FRAG, {
      uWarm: { value: new THREE.Color(1, 0.56, 0.24) }, uSpacing: { value: opts.spacing },
    }));
    this.wall.position.set(0, 26, WALL_Z);
    this.wall.layers.enable(REFLECT_LAYER);

    this.glow = this.buildGlow(raw, opts.spacing);
    this.dust = this.buildDust(raw);

    const key = this.key = new THREE.SpotLight(new THREE.Color(1, 0.91, 0.79), 340, 60, 0.40, 0.55, 2);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.near = 8; key.shadow.camera.far = 34;
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.012; key.shadow.radius = 2.2;
    this.placeKey(0);
    this.group.add(this.wall, this.floor, this.glow, this.dust, key, key.target);
  }

  private buildGlow(raw: (v: string, f: string, u: Record<string, THREE.IUniform>, m?: THREE.ShaderMaterialParameters) => THREE.RawShaderMaterial, spacing: number) {
    const pos: number[] = [], size: number[] = [], col: number[] = [], cell: number[] = [];
    const add = (p: [number, number, number], w: number, h: number, kind: number, c: [number, number, number], i = 0) => {
      pos.push(...p); size.push(w, h, kind); col.push(...c); cell.push(i, 0);
    };
    const r = rng(11);
    // other machines at the far ends of the room (first: they occlude)
    const edge = (this.n - 1) / 2 * spacing;
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      add([s * (edge + 13 + i * 6.8), 8.4, -9.2 + i * 0.5], 4.6, 8.4, 3, [0.24, 0.22, 0.19], (i + (s > 0 ? 2 : 0)) % 4);
    }
    const tints: [number, number, number][] = [[1.5, 0.66, 0.2], [0.35, 0.95, 0.85], [1.35, 0.25, 0.14], [1.3, 1.0, 0.66], [0.4, 0.62, 1.1]];
    for (let i = 0; i < 26; i++) {
      const s = i % 2 ? 1 : -1, c = tints[(r() * 5) | 0], k = 0.06 + r() * r() * 0.5, d = 0.22 + r() * 0.34;
      add([s * (edge + 9.5 + r() * 24), 10.5 + r() * 9, -9 + r() * 2], d, d, 1, [c[0] * k, c[1] * k, c[2] * k]);
    }
    // pendant bulbs on cables, already out of focus
    for (let i = -6; i <= 6; i++) {
      const b = 0.75 + r() * 0.5;
      add([i * spacing / 2 + (r() - 0.5) * 0.8, 24.4 + Math.sin(i * 1.3) * 0.5, WALL_Z + 3.4], 0.36, 0.42, 1, [3.4 * b, 1.75 * b, 0.62 * b]);
      add([i * spacing / 2 + (r() - 0.5) * 0.8, 24.4 + Math.sin(i * 1.3) * 0.5, WALL_Z + 3.0], 3.4, 3.0, 0, [0.15 * b, 0.072 * b, 0.022 * b]);
    }
    // long tubes over the aisle: mostly seen mirrored in the floor
    for (const s of [-1, 0, 1]) add([s * 17, 30, 15], 6.5, 0.18, 4, [3.2, 2.9, 2.5]);
    // per machine: wall halo, air glow, overhead cone. Their colours follow setMachineGlow.
    this.haloStart = pos.length / 3;
    for (let i = 0; i < this.n; i++) {
      add([this.xs[i], 14.6, -9.6], 10.5, 9.5, 0, [0, 0, 0]);
      add([this.xs[i], 13, 1.5], 6.5, 6.5, 0, [0, 0, 0]);
      add([this.xs[i], 19, -1.0], 5.2, 10.5, 2, [0, 0, 0]);
    }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const inst = (a: number[], k: number) => new THREE.InstancedBufferAttribute(new Float32Array(a), k);
    g.setAttribute('iPos', inst(pos, 3)); g.setAttribute('iSize', inst(size, 3)); g.setAttribute('iCol', inst(col, 3)); g.setAttribute('iUv', inst(cell, 2));
    g.instanceCount = pos.length / 3;
    const m = new THREE.Mesh(g, raw(GLOW_VERT, GLOW_FRAG, { tAtlas: { value: this.atlas } }, {
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    }));
    m.frustumCulled = false;
    m.renderOrder = 5;
    m.layers.enable(REFLECT_LAYER);
    return m;
  }

  private buildDust(raw: (v: string, f: string, u: Record<string, THREE.IUniform>, m?: THREE.ShaderMaterialParameters) => THREE.RawShaderMaterial) {
    const N = 700, r = rng(5), p = new Float32Array(N * 3), s = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      p.set([(r() - 0.5) * 44, 6 + r() * 22, -10 + r() * 24], i * 3);
      s.set([0.3 + r(), r(), r()], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('iSeed', new THREE.BufferAttribute(s, 3));
    const m = new THREE.Points(g, raw(DUST_VERT, DUST_FRAG, { uPx: { value: 1500 } }, {
      transparent: true, depthWrite: false, blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    }));
    m.frustumCulled = false;
    m.renderOrder = 20;
    return m;
  }

  private renderMirror(r: THREE.WebGLRenderer, scene: THREE.Object3D, camera: THREE.PerspectiveCamera) {
    const u = this.floor.material.uniforms;
    if (this.q === 0 || !this.wantMirror || camera === this.mirrorCam) { if (camera !== this.mirrorCam) u.uRefl.value = 0; return; }
    const target = r.getRenderTarget();
    const size = r.getDrawingBufferSize(new THREE.Vector2());
    const div = this.q === 2 ? 2 : 3;
    const W = Math.max(16, Math.round((target?.width ?? size.x) / div)), H = Math.max(16, Math.round((target?.height ?? size.y) / div));
    if (!this.mirror) {
      this.mirror = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
      u.tRefl.value = this.mirror.texture;
    } else if (this.mirror.width !== W || this.mirror.height !== H) this.mirror.setSize(W, H);
    // Lights have to be on the mirror layer too: the same light count means the same programs.
    if (this.frame % 40 === 0) scene.traverse((o) => { if ((o as THREE.Light).isLight) o.layers.enable(REFLECT_LAYER); });
    this.frame++;

    const c = this.mirrorCam;
    const eye = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
    if (eye.y <= 0.05) return;
    const dir = new THREE.Vector3(0, 0, -1).transformDirection(camera.matrixWorld);
    const up = new THREE.Vector3(0, 1, 0).transformDirection(camera.matrixWorld);
    c.position.set(eye.x, -eye.y, eye.z);
    c.up.set(up.x, -up.y, up.z);
    c.lookAt(eye.x + dir.x, -eye.y - dir.y, eye.z + dir.z);
    c.near = camera.near; c.far = camera.far;
    c.projectionMatrix.copy(camera.projectionMatrix);
    c.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    c.layers.set(REFLECT_LAYER);
    c.updateMatrixWorld();
    (u.uReflMat.value as THREE.Matrix4).set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);

    const auto = r.shadowMap.autoUpdate, ac = r.autoClear;
    r.shadowMap.autoUpdate = false; r.autoClear = true;
    this.floor.visible = false;
    r.setRenderTarget(this.mirror);
    r.render(scene as THREE.Scene, c);
    r.setRenderTarget(target);
    this.floor.visible = true;
    r.shadowMap.autoUpdate = auto; r.autoClear = ac;
    u.uRefl.value = 1;
  }

  private placeKey(x: number) {
    this.key.position.set(x + 2.6, 28.5, 6.5);
    this.key.target.position.set(x, 9.6, -0.2);
    this.key.target.updateMatrixWorld();
  }

  setMachineGlow(index: number, color: THREE.ColorRepresentation, level: number) {
    if (index < 0 || index >= this.n) return;
    const c = this.glows[index].set(color);
    // equal visual weight for dark and light theme colours
    const l = Math.max(c.r, c.g, c.b, 1e-3);
    c.multiplyScalar(level / l * 0.75);
    const a = this.glow.geometry.attributes.iCol as THREE.InstancedBufferAttribute;
    const k = this.haloStart + index * 3;
    a.setXYZ(k, c.r * 0.16, c.g * 0.16, c.b * 0.16);
    a.setXYZ(k + 1, c.r * 0.018, c.g * 0.018, c.b * 0.018);
    a.setXYZ(k + 2, 0.030 + c.r * 0.02, 0.026 + c.g * 0.02, 0.021 + c.b * 0.02);
    a.needsUpdate = true;
  }

  /** The machine the key light belongs to. The first call jumps, later calls glide. */
  setFocus(x: number) {
    this.focusGoal = x;
    if (!this.focusSet) { this.focus = x; this.focusSet = true; this.placeKey(x); this.shared.uFocus.value = x; }
  }

  update(dt: number, t: number, camera: THREE.Camera) {
    if (Math.abs(this.focusGoal - this.focus) > 1e-4) {
      this.focus += (this.focusGoal - this.focus) * (1 - Math.exp(-dt * 5));
      this.placeKey(this.focus);
      this.shared.uFocus.value = this.focus;
    }
    this.shared.uTime.value = t % 3600;
    const cam = camera as THREE.PerspectiveCamera;
    if (cam.isPerspectiveCamera) {
      const h = this.renderer.getDrawingBufferSize(new THREE.Vector2()).y;
      this.dust.material.uniforms.uPx.value = h / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2));
      // Under the glass the floor cannot be seen: skip its reflection.
      const p = cam.getWorldPosition(new THREE.Vector3());
      const near = this.xs.some((x) => Math.abs(p.x - x) < 2.6);
      this.wantMirror = !(near && Math.abs(p.z) < 5.6 && p.y < 12.5 && p.y > 8);
    }
  }

  setQuality(q: 0 | 1 | 2) {
    if (q === this.q) return;
    this.q = q;
    this.dust.visible = q > 0;
    const s = q === 2 ? 2048 : 1024;
    if (this.key.shadow.mapSize.x !== s) {
      this.key.shadow.mapSize.set(s, s);
      this.key.shadow.map?.dispose();
      this.key.shadow.map = null;
    }
    if (q === 0) { this.mirror?.dispose(); this.mirror = null; this.floor.material.uniforms.tRefl.value = null; }
  }

  dispose() {
    for (const m of [this.floor, this.wall, this.glow, this.dust]) { m.geometry.dispose(); m.material.dispose(); }
    this.atlas.dispose();
    this.mirror?.dispose();
    this.key.shadow.map?.dispose();
    this.key.dispose();
    this.env.dispose();
    this.group.removeFromParent();
  }
}
