// Procedural painted wood: real rings and fibres in object space, a satin coat of paint on
// top, and paint worn through at the edges. No textures, no downloads.
import * as THREE from 'three';

export const NOISE_GLSL = /* glsl */ `
float kHash(vec3 p) { p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float kNoise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(kHash(i + vec3(0,0,0)), kHash(i + vec3(1,0,0)), f.x), mix(kHash(i + vec3(0,1,0)), kHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(kHash(i + vec3(0,0,1)), kHash(i + vec3(1,0,1)), f.x), mix(kHash(i + vec3(0,1,1)), kHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}`;

// A box with rounded edges. Carries its half size so the shader can find its edges.
const geoCache = new Map();
export function roundedBox(w, h, d, r = 0.08, seg = 3) {
  const key = `${w.toFixed(2)}|${h.toFixed(2)}|${d.toFixed(2)}|${r.toFixed(2)}|${seg}`;
  let g = geoCache.get(key);
  if (g) return g;
  r = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
  const n = seg * 2 + 1;
  g = new THREE.BoxGeometry(2, 2, 2, n, n, n);
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const half = [w / 2, h / 2, d / 2];
  const halves = new Float32Array(pos.count * 3);
  const s = [0, 0, 0];
  const t = [0, 0, 0];
  const v = [0, 0, 0];
  for (let i = 0; i < pos.count; i++) {
    v[0] = pos.getX(i);
    v[1] = pos.getY(i);
    v[2] = pos.getZ(i);
    for (let a = 0; a < 3; a++) {
      const k = Math.round(((v[a] + 1) / 2) * n);
      s[a] = k <= seg ? -1 : 1;
      t[a] = k <= seg ? (seg - k) / seg : (k - seg - 1) / seg;
      t[a] = Math.tan((t[a] * Math.PI) / 4); // even spacing round the bevel
    }
    let dx = s[0] * t[0];
    let dy = s[1] * t[1];
    let dz = s[2] * t[2];
    const len = Math.hypot(dx, dy, dz) || 1;
    dx /= len;
    dy /= len;
    dz /= len;
    pos.setXYZ(i, s[0] * (half[0] - r) + dx * r, s[1] * (half[1] - r) + dy * r, s[2] * (half[2] - r) + dz * r);
    nor.setXYZ(i, dx, dy, dz);
    halves.set(half, i * 3);
  }
  g.setAttribute('aHalf', new THREE.BufferAttribute(halves, 3));
  g.computeBoundingSphere();
  geoCache.set(key, g);
  return g;
}

// mode: 0 painted top with a band down the sides, 1 painted all over, 2 bare wood, 3 rotten
const matCache = new Map();
export function woodMaterial({ paint = '#d8643c', wood = '#d9a86c', mode = 0, seed = 0, rough = 0.42, metal = 0, emissive = 0 } = {}) {
  const key = `${paint}|${wood}|${mode}|${seed}|${rough}|${metal}|${emissive}`;
  let m = matCache.get(key);
  if (m) return m;
  m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: rough, metalness: metal, envMapIntensity: 0.75 });
  if (emissive) {
    m.emissive = new THREE.Color(paint);
    m.emissiveIntensity = emissive;
  }
  const uniforms = {
    uPaint: { value: new THREE.Color(paint) },
    uWood: { value: new THREE.Color(wood) },
    uMode: { value: mode },
    uSeed: { value: seed },
  };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aHalf;\nvarying vec3 vObj;\nvarying vec3 vObjN;\nvarying vec3 vHalf;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position; vObjN = normal; vHalf = aHalf;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec3 uPaint; uniform vec3 uWood; uniform float uMode; uniform float uSeed;
varying vec3 vObj; varying vec3 vObjN; varying vec3 vHalf;
float kPainted;
${NOISE_GLSL}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
{
  vec3 q = vObj + vec3(uSeed * 3.17, uSeed * 1.7, uSeed * 2.3);
  float warp = kNoise(q * vec3(0.9, 2.2, 2.2));
  vec2 c = q.yz + vec2(1.35 + 0.22 * sin(q.x * 0.8 + uSeed), -1.15);
  float r = length(c) * 7.5 + warp * 2.2;
  float ring = smoothstep(0.0, 0.5, fract(r)) * smoothstep(1.0, 0.82, fract(r));
  float fibre = kNoise(q * vec3(4.0, 55.0, 55.0));
  vec3 bare = mix(uWood * vec3(0.74, 0.64, 0.52), uWood, 0.3 + 0.7 * ring) * (0.9 + 0.17 * fibre);

  vec3 an = abs(vObjN);
  vec3 e = vHalf - abs(vObj);
  float edge = an.x > an.y && an.x > an.z ? min(e.y, e.z) : (an.y > an.z ? min(e.x, e.z) : min(e.x, e.y));
  float wearN = kNoise(q * 7.0) * 0.6 + kNoise(q * 23.0) * 0.4;

  float painted = 1.0;
  if (uMode < 0.5) painted = step(vHalf.y - 0.13, vObj.y);
  else if (uMode > 1.5) painted = 0.0;
  painted *= smoothstep(0.0, 0.018, edge + (wearN - 0.62) * 0.16);

  vec3 coat = uPaint * (0.93 + 0.1 * kNoise(q * vec3(2.0, 3.0, 14.0)) + 0.05 * ring);
  // a thin pale line painted just inside the rim of each block
  if (uMode < 0.5 && vObjN.y > 0.9) {
    vec2 inset = vHalf.xz - abs(vObj.xz);
    float d = min(inset.x, inset.y);
    float line = smoothstep(0.012, 0.0, abs(d - 0.14) - 0.018);
    coat = mix(coat, mix(coat, vec3(1.0, 0.95, 0.83), 0.6), line);
  }
  vec3 col = mix(bare, coat, painted);
  if (uMode > 2.5) {
    // rotten and split: dull wood with dark jagged cracks
    float g = dot(bare, vec3(0.33));
    col = mix(bare, vec3(g) * vec3(0.95, 0.9, 0.86), 0.55) * 0.62;
    float zig = vObj.x * 0.9 + (kNoise(vec3(vObj.z * 5.0, uSeed, 1.0)) - 0.5) * 0.55;
    float crack = smoothstep(0.075, 0.02, abs(zig));
    float crack2 = smoothstep(0.035, 0.008, abs(vObj.z + vObj.x * 0.45 + (kNoise(vec3(vObj.x * 6.0, 3.0, uSeed)) - 0.5) * 0.4));
    float crack3 = smoothstep(0.03, 0.006, abs(vObj.z - vObj.x * 0.7 - 0.2 + (kNoise(vec3(vObj.x * 8.0, 9.0, uSeed)) - 0.5) * 0.35));
    col = mix(col, vec3(0.035, 0.022, 0.016), max(crack, max(crack2, crack3)));
  }
  kPainted = painted;
  diffuseColor.rgb *= col;
}`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.68, roughnessFactor, kPainted);');
  };
  m.customProgramCacheKey = () => 'knockwood';
  matCache.set(key, m);
  return m;
}

// Flat colour with a whisper of grain, for props merged into one mesh with vertex colours.
let toyMat = null;
export function toyMaterial() {
  if (toyMat) return toyMat;
  toyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, envMapIntensity: 0.55 });
  toyMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vObj;\n${NOISE_GLSL}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
diffuseColor.rgb *= 0.9 + 0.14 * kNoise(vObj * vec3(3.0, 18.0, 3.0)) + 0.06 * sin(length(vObj.xz) * 38.0 + kNoise(vObj * 2.0) * 6.0);`,
      );
  };
  toyMat.customProgramCacheKey = () => 'knocktoy';
  return toyMat;
}
