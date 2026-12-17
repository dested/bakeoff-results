/** One ant, modelled in centimetres, head at the origin, facing +x. Legs bend in the vertex shader. */
import * as THREE from 'three';

const ROLE_GLSL = /* glsl */ `
uniform float uInside;
uniform vec3 uRole[3];
`;

/** Shader code shared by the visible material and the shadow material. */
const VERT_HEAD = /* glsl */ `
attribute float aPart;      // 0 body, 1 leg, 2 antenna
attribute vec3 aHip;
attribute vec3 aFoot;
attribute vec3 aLimb;       // knee height, phase offset, radius
attribute vec4 iPlace;      // x, y, z, heading
attribute vec4 iGait;       // phase, step forward, step left, pitch
attribute vec4 iLook;       // role, strength, size, random
uniform float uTime;
varying float vRole;
varying float vStrength;
varying vec3 vBody;
vec3 gAntNormal;

vec3 antShape() {
  vec3 p = position;
  vec3 n = normal;
  float lift = iPlace.z;
  float amp = clamp(length(iGait.yz), 0.0, 1.0);
  if (aPart < 0.5) {
    p.z += 0.004 * amp * sin(iGait.x * 2.0);
    float c = cos(iGait.w), s = sin(iGait.w);
    vec3 q = p - vec3(-0.11, 0.0, 0.045);
    p = vec3(c * q.x - s * q.z, q.y, s * q.x + c * q.z) + vec3(-0.11, 0.0, 0.045);
    n = vec3(c * n.x - s * n.z, n.y, s * n.x + c * n.z);
  } else {
    vec3 hip = aHip, foot = aFoot;
    float knee = aLimb.x;
    if (aPart < 1.5) {
      float u = fract((iGait.x + aLimb.y) / 6.2831853);
      float st, up = 0.0;
      if (u < 0.6) st = mix(0.5, -0.5, u / 0.6);
      else { float k = (u - 0.6) / 0.4; st = mix(-0.5, 0.5, k * k * (3.0 - 2.0 * k)); up = sin(3.14159 * k); }
      foot.xy += iGait.yz * st * 0.13;
      foot.z += up * 0.035 * amp;
    } else {
      float w = uTime * (3.0 + 2.0 * iLook.w) + iLook.w * 40.0 + aLimb.y;
      foot.y += 0.045 * sin(w) + 0.02 * sin(w * 2.7);
      foot.x += 0.02 * cos(w * 1.3);
      foot.z += 0.03 * sin(w * 1.7 + 1.0);
    }
    vec3 k = mix(hip, foot, 0.42); k.z = max(hip.z, foot.z) + knee;
    float t = position.x;
    vec3 a, b; float h;
    if (t < 0.5) { a = hip; b = k; h = t * 2.0; } else { a = k; b = foot; h = t * 2.0 - 1.0; }
    vec3 d = normalize(b - a);
    vec3 side = normalize(cross(d, vec3(0.0, 0.0, 1.0)) + vec3(1e-4, 0.0, 0.0));
    vec3 upv = cross(side, d);
    vec3 o = side * position.y + upv * position.z;
    float r = aLimb.z * (aPart < 1.5 ? mix(1.25, 0.5, t) : mix(1.0, 0.75, t));
    p = mix(a, b, h) + o * r;
    n = o;
  }
  vBody = p;
  p *= iLook.z;
  float c = cos(iPlace.w), s = sin(iPlace.w);
  gAntNormal = vec3(c * n.x - s * n.y, s * n.x + c * n.y, n.z);
  return vec3(c * p.x - s * p.y + iPlace.x, s * p.x + c * p.y + iPlace.y, p.z + lift);
}
`;

interface Builder { pos: number[]; nor: number[]; col: number[]; part: number[]; hip: number[]; foot: number[]; limb: number[]; idx: number[] }

function blob(b: Builder, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number,
  paint: (u: number, shade: number) => [number, number, number], taper = 0, nu = 12, nv = 9): void {
  const base = b.pos.length / 3;
  for (let j = 0; j <= nv; j++) {
    const v = (j / nv) * Math.PI, ct = Math.cos(v), st = Math.sin(v);
    for (let i = 0; i < nu; i++) {
      const a = (i / nu) * Math.PI * 2;
      const tp = 1 + taper * ct;
      b.pos.push(cx + rx * ct, cy + ry * st * Math.cos(a) * tp, cz + rz * st * Math.sin(a) * tp);
      const n = new THREE.Vector3(ct / rx, (st * Math.cos(a)) / ry, (st * Math.sin(a)) / rz).normalize();
      b.nor.push(n.x, n.y, n.z);
      b.col.push(...paint(ct, Math.sin(a) * st));
      b.part.push(0); b.hip.push(0, 0, 0); b.foot.push(0, 0, 0); b.limb.push(0, 0, 0);
    }
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = base + j * nu + i, c = base + j * nu + ((i + 1) % nu);
    b.idx.push(a, a + nu, c, c, a + nu, c + nu);
  }
}

function limb(b: Builder, part: 1 | 2, hip: number[], foot: number[], knee: number, phase: number, radius: number, color: [number, number, number]): void {
  const ts = [0, 0.25, 0.499, 0.501, 0.75, 1], sides = 5, base = b.pos.length / 3;
  for (const t of ts) for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    b.pos.push(t, Math.cos(a), Math.sin(a)); b.nor.push(0, Math.cos(a), Math.sin(a));
    const k = t > 0.6 ? 1.35 : 1;
    b.col.push(color[0] * k, color[1] * k, color[2] * k);
    b.part.push(part); b.hip.push(hip[0], hip[1], hip[2]); b.foot.push(foot[0], foot[1], foot[2]); b.limb.push(knee, phase, radius);
  }
  for (let j = 0; j < ts.length - 1; j++) for (let i = 0; i < sides; i++) {
    const a = base + j * sides + i, c = base + j * sides + ((i + 1) % sides);
    b.idx.push(a, c, a + sides, c, c + sides, a + sides);
  }
}

function antGeometry(): THREE.InstancedBufferGeometry {
  const b: Builder = { pos: [], nor: [], col: [], part: [], hip: [], foot: [], limb: [], idx: [] };
  const dark: [number, number, number] = [0.030, 0.016, 0.011], warm: [number, number, number] = [0.085, 0.036, 0.018];
  const z = 0.052;
  // Jaws, head, two-part thorax, waist, gaster.
  blob(b, -0.004, 0.011, z - 0.012, 0.014, 0.006, 0.006, () => warm, 0, 6, 4);
  blob(b, -0.004, -0.011, z - 0.012, 0.014, 0.006, 0.006, () => warm, 0, 6, 4);
  blob(b, -0.040, 0, z + 0.002, 0.036, 0.029, 0.024, (u) => (u > 0.6 ? warm : dark), -0.12);
  blob(b, -0.034, 0.024, z + 0.012, 0.008, 0.005, 0.007, () => [0.004, 0.004, 0.005], 0, 6, 5);
  blob(b, -0.034, -0.024, z + 0.012, 0.008, 0.005, 0.007, () => [0.004, 0.004, 0.005], 0, 6, 5);
  blob(b, -0.102, 0, z + 0.004, 0.036, 0.019, 0.021, () => warm, 0.1);
  blob(b, -0.142, 0, z - 0.002, 0.022, 0.016, 0.017, () => warm);
  blob(b, -0.168, 0, z + 0.004, 0.010, 0.010, 0.014, () => dark, 0, 8, 5);
  blob(b, -0.232, 0, z + 0.006, 0.062, 0.037, 0.035, (u) => {
    const band = Math.abs(((u * 2.6 + 10) % 1) - 0.5) < 0.1 ? 2.6 : 1;
    return [dark[0] * band * 1.1, dark[1] * band, dark[2] * band];
  }, 0.16, 14, 14);
  // Six long legs (alternating tripods) and two very long antennae.
  const hips = [[-0.086, 0.014], [-0.110, 0.015], [-0.136, 0.014]], feet = [[0.030, 0.135], [-0.120, 0.185], [-0.285, 0.155]];
  for (let i = 0; i < 3; i++) for (const side of [1, -1]) {
    const tripod = (i + (side > 0 ? 0 : 1)) % 2;
    limb(b, 1, [hips[i][0], side * hips[i][1], z - 0.012], [feet[i][0], side * feet[i][1], 0.003], 0.055, tripod * Math.PI + i * 0.15, 0.0062, warm);
  }
  for (const side of [1, -1]) limb(b, 2, [-0.014, side * 0.012, z + 0.016], [0.165, side * 0.105, 0.03], 0.035, side * 1.3, 0.0045, warm);

  const g = new THREE.InstancedBufferGeometry();
  const f = (n: string, a: number[], s: number): void => { g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); };
  f('position', b.pos, 3); f('normal', b.nor, 3); f('color', b.col, 3); f('aPart', b.part, 1);
  f('aHip', b.hip, 3); f('aFoot', b.foot, 3); f('aLimb', b.limb, 3);
  g.setIndex(b.idx);
  return g;
}

export class AntMesh {
  readonly mesh: THREE.Mesh;
  readonly uniforms = {
    uTime: { value: 0 }, uInside: { value: 0 },
    uRole: { value: [new THREE.Color(), new THREE.Color(), new THREE.Color()] },
  };
  private geo = antGeometry();
  private place: THREE.InstancedBufferAttribute;
  private gait: THREE.InstancedBufferAttribute;
  private look: THREE.InstancedBufferAttribute;

  constructor(readonly max: number) {
    const inst = (n: string): THREE.InstancedBufferAttribute => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage); this.geo.setAttribute(n, a); return a;
    };
    this.place = inst('iPlace'); this.gait = inst('iGait'); this.look = inst('iLook');
    const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.34, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.3 });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.uniforms);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\n' + VERT_HEAD)
        .replace('#include <beginnormal_vertex>', 'vec3 antP = antShape();\nvec3 objectNormal = gAntNormal;\nvRole = iLook.x; vStrength = iLook.y;')
        .replace('#include <begin_vertex>', 'vec3 transformed = antP;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vRole; varying float vStrength; varying vec3 vBody;\n' + ROLE_GLSL)
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 role = vRole < 0.5 ? uRole[0] : vRole < 1.5 ? uRole[1] : uRole[2];
          diffuseColor.rgb = mix(diffuseColor.rgb, role * 0.85, uInside * vStrength);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          totalEmissiveRadiance += role * 0.25 * uInside * vStrength;`);
    };
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.receiveShadow = true;
    const depth = new THREE.MeshDepthMaterial();
    depth.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.uniforms);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\n' + VERT_HEAD)
        .replace('#include <begin_vertex>', 'vec3 transformed = antShape();');
    };
    this.mesh.customDepthMaterial = depth;
  }

  set(i: number, x: number, y: number, z: number, h: number, phase: number, mf: number, ml: number, pitch: number,
    role: number, strength: number, size: number, rnd: number): void {
    const p = this.place.array as Float32Array, g = this.gait.array as Float32Array, l = this.look.array as Float32Array, k = i * 4;
    p[k] = x; p[k + 1] = y; p[k + 2] = z; p[k + 3] = h;
    g[k] = phase; g[k + 1] = mf; g[k + 2] = ml; g[k + 3] = pitch;
    l[k] = role; l[k + 1] = strength; l[k + 2] = size; l[k + 3] = rnd;
  }

  commit(n: number): void {
    this.geo.instanceCount = n;
    for (const a of [this.place, this.gait, this.look]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
  }
}
