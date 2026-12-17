/**
 * Draws the ants: one instanced body, and limbs as instanced tapered rods whose feet stay planted on the
 * floor between steps. Drawing only.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LOAD_HEIGHT } from '../sim/arena.ts';
import { BODY, Mode } from '../sim/ant.ts';
import type { Ant } from '../sim/ant.ts';
import { MAX_ANTS } from '../sim/world.ts';
import { COLORS, LOAD_GAP } from './scene.ts';

const B = BODY;
const LIMBS = 22; // 6 legs of 3 rods, 2 antennae of 2
const HIP_X = [0.17, 0.1, 0.02];
const REST_X = [0.36, 0.05, -0.27];
const REST_Y = [0.27, 0.37, 0.34];
const TOP = LOAD_HEIGHT + LOAD_GAP;

interface Body {
  id: number;
  seen: number;
  // last two simulated poses
  x0: number; y0: number; a0: number; z0: number;
  x1: number; y1: number; a1: number; z1: number;
  // drawn pose
  x: number; y: number; a: number; z: number; pitch: number;
  footX: Float64Array; footY: Float64Array; footZ: Float64Array;
  fromX: Float64Array; fromY: Float64Array;
  swing: Float64Array; // 0 planted, else progress 0..1
  phase: number;
  mark: THREE.Color;
  markAmount: number;
}

function bodyGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const blob = (x: number, z: number, rx: number, ry: number, rz: number, color: number, w = 14, h = 10, tip = 0) => {
    const g = new THREE.SphereGeometry(1, w, h);
    g.rotateZ(-Math.PI / 2); // poles along the body
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i);
      const k = tip ? 1 - tip * Math.max(0, -u) * Math.max(0, -u) : 1;
      p.setXYZ(i, x + u * rx, p.getY(i) * ry * k, z + p.getZ(i) * rz * k);
    }
    g.computeVertexNormals();
    const c = new THREE.Color(color);
    const col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) c.toArray(col, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.deleteAttribute('uv');
    parts.push(g);
  };
  blob(0.33, 0.235, 0.115, 0.088, 0.072, 0x2b1a12, 16, 12); // head
  blob(0.365, 0.248, 0.03, 0.089, 0.028, 0x050404, 10, 8); // eyes, as one bar through the head
  blob(0.452, 0.21, 0.05, 0.034, 0.016, 0x4a2a18, 10, 6); // mandibles
  blob(0.13, 0.235, 0.11, 0.058, 0.062, 0x3a2317, 14, 10); // front of the trunk
  blob(0.0, 0.222, 0.085, 0.046, 0.05, 0x3a2317, 12, 8); // back of the trunk
  blob(-0.09, 0.2, 0.032, 0.026, 0.045, 0x2f1c12, 8, 6); // waist
  blob(-0.285, 0.225, 0.195, 0.125, 0.118, 0x1a100c, 20, 14, 0.35); // abdomen
  const g = mergeGeometries(parts);
  g.scale(B, B, B);
  return g;
}

const ROD_HEAD = /* glsl */ `
attribute vec3 iA; attribute vec3 iB; attribute vec2 iR;
vec3 rodN; vec3 rodP;
void rod(vec3 p, vec3 n){
  vec3 d = iB - iA; float l = max(length(d), 1e-5); d /= l;
  vec3 s = normalize(abs(d.z) > 0.95 ? cross(d, vec3(1.0,0.0,0.0)) : cross(d, vec3(0.0,0.0,1.0)));
  vec3 t = cross(s, d);
  float r = mix(iR.x, iR.y, p.z);
  rodP = iA + d*(p.z*l) + (s*p.x + t*p.y)*r;
  rodN = normalize(s*n.x + t*n.y + d*n.z*0.6);
}`;

function rodMaterial(m: THREE.Material) {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${ROD_HEAD}`)
      .replace('#include <beginnormal_vertex>', 'rod(position, normal); vec3 objectNormal = rodN;')
      .replace('#include <begin_vertex>', `${m.type === 'MeshDepthMaterial' ? 'rod(position, vec3(0.0,0.0,1.0));' : ''} vec3 transformed = rodP;`);
  };
  return m;
}

export class AntView {
  readonly group = new THREE.Group();
  private readonly bodies = new Map<number, Body>();
  private readonly mesh: THREE.InstancedMesh;
  private readonly mark: THREE.InstancedBufferAttribute;
  private readonly rods: THREE.Mesh;
  private readonly rodGeo = new THREE.InstancedBufferGeometry();
  private readonly a = new Float32Array(MAX_ANTS * LIMBS * 3);
  private readonly b = new Float32Array(MAX_ANTS * LIMBS * 3);
  private readonly r = new Float32Array(MAX_ANTS * LIMBS * 2);
  private readonly blobs: THREE.InstancedMesh;
  private readonly m4 = new THREE.Matrix4();
  private tick = 0;
  /** Paint dots on the abdomen that tell what an ant is doing. */
  marks = true;
  private readonly roleColor: THREE.Color[] = [];

  constructor() {
    this.roleColor[Mode.Search] = new THREE.Color(0xd9d2c4);
    this.roleColor[Mode.Pull] = new THREE.Color(COLORS.pull);
    this.roleColor[Mode.Lift] = new THREE.Color(COLORS.lift);
    this.roleColor[Mode.Climb] = new THREE.Color(COLORS.climb);

    const geo = bodyGeometry();
    this.mark = new THREE.InstancedBufferAttribute(new Float32Array(MAX_ANTS * 4), 4);
    this.mark.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aMark', this.mark);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.0, envMapIntensity: 1.9 });
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aMark; varying vec4 vMark; varying vec3 vB;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvMark = aMark; vB = position/${B.toFixed(4)};`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec4 vMark; varying vec3 vB;')
        .replace(
          '#include <color_fragment>',
          /* glsl */ `#include <color_fragment>
          float gaster = smoothstep(-0.10, -0.13, vB.x);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*(1.0 + 1.6*smoothstep(0.75, 1.0, sin(vB.x*58.0))), gaster);
          float dab = 1.0 - smoothstep(0.098, 0.112, length((vB.xy - vec2(-0.275, 0.0))*vec2(0.72, 1.0)));
          dab *= step(0.23, vB.z);
          diffuseColor.rgb = mix(diffuseColor.rgb, vMark.rgb, dab*vMark.a);`,
        );
    };
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX_ANTS);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;

    const rod = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
    rod.rotateX(Math.PI / 2);
    rod.translate(0, 0, 0.5);
    this.rodGeo.index = rod.index;
    this.rodGeo.setAttribute('position', rod.getAttribute('position'));
    this.rodGeo.setAttribute('normal', rod.getAttribute('normal'));
    for (const [name, arr, n] of [['iA', this.a, 3], ['iB', this.b, 3], ['iR', this.r, 2]] as const) {
      const at = new THREE.InstancedBufferAttribute(arr, n);
      at.setUsage(THREE.DynamicDrawUsage);
      this.rodGeo.setAttribute(name, at);
    }
    this.rods = new THREE.Mesh(this.rodGeo, rodMaterial(new THREE.MeshStandardMaterial({ color: 0x3b2417, roughness: 0.45, envMapIntensity: 1.2 })));
    this.rods.customDepthMaterial = rodMaterial(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
    this.rods.castShadow = true;
    this.rods.frustumCulled = false;

    this.blobs = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader: 'varying vec2 vP; void main(){ vP = uv*2.0-1.0; gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0); }',
        fragmentShader: 'varying vec2 vP; void main(){ float d = max(0.0, 1.0-length(vP)); gl_FragColor = vec4(0.07,0.045,0.03, 0.5*d*d); }',
      }),
      MAX_ANTS,
    );
    this.blobs.frustumCulled = false;
    this.blobs.renderOrder = 1;
    this.group.add(this.blobs, this.mesh, this.rods);
  }

  reset() {
    this.bodies.clear();
  }

  private make(ant: Ant): Body {
    const z = ant.mode === Mode.Climb ? TOP : 0;
    const b: Body = {
      id: ant.id, seen: 0,
      x0: ant.x, y0: ant.y, a0: ant.heading, z0: z,
      x1: ant.x, y1: ant.y, a1: ant.heading, z1: z,
      x: ant.x, y: ant.y, a: ant.heading, z, pitch: 0,
      footX: new Float64Array(6), footY: new Float64Array(6), footZ: new Float64Array(6),
      fromX: new Float64Array(6), fromY: new Float64Array(6), swing: new Float64Array(6),
      phase: (ant.id * 0.37) % 1,
      mark: new THREE.Color(0xd9d2c4), markAmount: 0,
    };
    const c = Math.cos(b.a);
    const s = Math.sin(b.a);
    for (let k = 0; k < 6; k++) {
      const lx = REST_X[k % 3] * B;
      const ly = REST_Y[k % 3] * B * (k < 3 ? 1 : -1);
      b.footX[k] = b.x + c * lx - s * ly;
      b.footY[k] = b.y + s * lx + c * ly;
    }
    this.bodies.set(ant.id, b);
    return b;
  }

  /** Remember the pose before and after the last simulated step, to draw smoothly between them. */
  before(ants: Ant[]) {
    for (const ant of ants) {
      const b = this.bodies.get(ant.id) ?? this.make(ant);
      b.x0 = ant.x;
      b.y0 = ant.y;
      b.a0 = ant.heading;
      b.z0 = ant.mode === Mode.Climb ? TOP : 0;
    }
  }

  after(ants: Ant[]) {
    for (const ant of ants) {
      const b = this.bodies.get(ant.id) ?? this.make(ant);
      b.x1 = ant.x;
      b.y1 = ant.y;
      b.a1 = ant.heading;
      b.z1 = ant.mode === Mode.Climb ? TOP : 0;
    }
  }

  drawn(id: number): { x: number; y: number; z: number; a: number } | undefined {
    return this.bodies.get(id);
  }

  /** @param simDt simulated seconds since the last picture. */
  update(ants: Ant[], alpha: number, simDt: number, clock: number) {
    this.tick++;
    const blink = Math.min(1, simDt * 8);
    let rod = 0;
    let n = 0;
    const { a: A, b: E, r: R } = this;
    const put = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, r0: number, r1: number) => {
      const i = rod * 3;
      A[i] = ax; A[i + 1] = ay; A[i + 2] = az;
      E[i] = bx; E[i + 1] = by; E[i + 2] = bz;
      R[rod * 2] = r0;
      R[rod * 2 + 1] = r1;
      rod++;
    };
    const m = this.mesh.instanceMatrix.array;
    const g = this.blobs.instanceMatrix.array;
    const q = this.mark.array;
    for (const ant of ants) {
      if (n >= MAX_ANTS) break;
      const b = this.bodies.get(ant.id) ?? this.make(ant);
      b.seen = this.tick;
      const px = b.x;
      const py = b.y;
      b.x = b.x0 + (b.x1 - b.x0) * alpha;
      b.y = b.y0 + (b.y1 - b.y0) * alpha;
      let da = (b.a1 - b.a0) % (2 * Math.PI);
      if (da > Math.PI) da -= 2 * Math.PI;
      if (da < -Math.PI) da += 2 * Math.PI;
      b.a = b.a0 + da * alpha;
      b.z += (b.z1 - b.z) * Math.min(1, simDt * 12);
      const holding = ant.mode === Mode.Pull || ant.mode === Mode.Lift;
      const pitch = ant.mode === Mode.Pull ? 0.1 : ant.mode === Mode.Lift ? -0.16 : 0;
      b.pitch += (pitch - b.pitch) * Math.min(1, simDt * 6);

      const ca = Math.cos(b.a);
      const sa = Math.sin(b.a);
      const moved = Math.hypot(b.x - px, b.y - py);
      b.phase += moved / (0.55 * B);

      // body: rotate about z, pitch about the side axis
      const cp = Math.cos(b.pitch);
      const sp = Math.sin(b.pitch);
      const bob = 0.006 * B * Math.sin(b.phase * Math.PI * 2);
      const o = n * 16;
      m[o] = ca * cp; m[o + 1] = sa * cp; m[o + 2] = -sp; m[o + 3] = 0;
      m[o + 4] = -sa; m[o + 5] = ca; m[o + 6] = 0; m[o + 7] = 0;
      m[o + 8] = ca * sp; m[o + 9] = sa * sp; m[o + 10] = cp; m[o + 11] = 0;
      m[o + 12] = b.x; m[o + 13] = b.y; m[o + 14] = b.z + bob; m[o + 15] = 1;

      const want = this.roleColor[ant.mode];
      b.mark.lerp(want, blink);
      const amount = this.marks ? (ant.mode === Mode.Search ? 0 : 1) : 0;
      b.markAmount += (amount - b.markAmount) * blink;
      q[n * 4] = b.mark.r; q[n * 4 + 1] = b.mark.g; q[n * 4 + 2] = b.mark.b; q[n * 4 + 3] = b.markAmount;

      const bs = B * 1.5;
      g[o] = ca * bs; g[o + 1] = sa * bs; g[o + 2] = 0; g[o + 3] = 0;
      g[o + 4] = -sa * bs * 0.72; g[o + 5] = ca * bs * 0.72; g[o + 6] = 0; g[o + 7] = 0;
      g[o + 8] = 0; g[o + 9] = 0; g[o + 10] = 1; g[o + 11] = 0;
      g[o + 12] = b.x; g[o + 13] = b.y; g[o + 14] = b.z + 0.008; g[o + 15] = 1;

      // legs
      const fast = moved > 0.3 * B;
      const vx = simDt > 0 ? (b.x - px) / simDt : 0;
      const vy = simDt > 0 ? (b.y - py) / simDt : 0;
      let swinging0 = false;
      let swinging1 = false;
      for (let k = 0; k < 6; k++) if (b.swing[k] > 0) ((k % 3) + (k < 3 ? 0 : 1)) % 2 ? (swinging1 = true) : (swinging0 = true);
      for (let k = 0; k < 6; k++) {
        const side = k < 3 ? 1 : -1;
        const row = k % 3;
        const group = (row + (k < 3 ? 0 : 1)) % 2;
        const lift = ant.mode === Mode.Lift && row === 0;
        const rx = REST_X[row] * B;
        const ry = REST_Y[row] * B * side;
        const wx = b.x + ca * rx - sa * ry;
        const wy = b.y + sa * rx + ca * ry;
        if (fast) {
          const t = (b.phase + group * 0.5) % 1;
          const stride = (t < 0.5 ? 0.5 - t * 2 : t * 2 - 1.5) * 0.34 * B;
          const l = moved || 1;
          b.footX[k] = wx + ((b.x - px) / l) * stride;
          b.footY[k] = wy + ((b.y - py) / l) * stride;
          b.footZ[k] = t > 0.5 ? Math.sin((t - 0.5) * 2 * Math.PI) * 0.07 * B : 0;
          b.swing[k] = 0;
        } else if (b.swing[k] > 0) {
          b.swing[k] += simDt / 0.085;
          const t = Math.min(1, b.swing[k]);
          const ex = wx + vx * 0.05;
          const ey = wy + vy * 0.05;
          const u = t * t * (3 - 2 * t);
          b.footX[k] = b.fromX[k] + (ex - b.fromX[k]) * u;
          b.footY[k] = b.fromY[k] + (ey - b.fromY[k]) * u;
          b.footZ[k] = Math.sin(t * Math.PI) * 0.09 * B;
          if (t >= 1) b.swing[k] = 0;
        } else {
          const ex = b.footX[k] - wx;
          const ey = b.footY[k] - wy;
          const err = Math.sqrt(ex * ex + ey * ey);
          const other = group ? swinging0 : swinging1;
          if (err > 0.34 * B || (err > 0.15 * B && !other)) {
            b.fromX[k] = b.footX[k];
            b.fromY[k] = b.footY[k];
            b.swing[k] = 0.001;
            if (group) swinging1 = true;
            else swinging0 = true;
          }
          b.footZ[k] = 0;
        }
        const hx0 = HIP_X[row] * B;
        const hy0 = 0.045 * B * side;
        const hx = b.x + ca * hx0 - sa * hy0;
        const hy = b.y + sa * hx0 + ca * hy0;
        const hz = b.z + 0.2 * B - b.pitch * hx0;
        const fx = b.footX[k];
        const fy = b.footY[k];
        const fz = b.z + b.footZ[k] + (lift ? 0.1 * B : 0) + 0.008 * B;
        // knee up and out, heel close to the floor
        const kx = hx + (fx - hx) * 0.4;
        const ky = hy + (fy - hy) * 0.4;
        const kz = Math.max(hz, fz) + 0.15 * B;
        const ex = hx + (fx - hx) * 0.84;
        const ey = hy + (fy - hy) * 0.84;
        const ez = fz + 0.045 * B;
        put(hx, hy, hz, kx, ky, kz, 0.017 * B, 0.015 * B);
        put(kx, ky, kz, ex, ey, ez, 0.014 * B, 0.009 * B);
        put(ex, ey, ez, fx, fy, fz, 0.008 * B, 0.006 * B);
      }

      // antennae: sweep while searching, rest on the load while holding
      for (let k = 0; k < 2; k++) {
        const side = k ? -1 : 1;
        const t = clock * (holding ? 3 : 7) + ant.id * 2.1 + k * 1.7;
        const sweep = (holding ? 0.1 : 0.28) * Math.sin(t) + 0.07 * Math.sin(t * 2.7);
        const a1 = b.a + side * (0.75 + sweep * 0.4);
        const a2 = b.a + side * (0.28 + sweep);
        const x0 = b.x + ca * 0.4 * B - sa * side * 0.04 * B;
        const y0 = b.y + sa * 0.4 * B + ca * side * 0.04 * B;
        const z0 = b.z + 0.265 * B - b.pitch * 0.4 * B;
        const x1 = x0 + Math.cos(a1) * 0.17 * B;
        const y1 = y0 + Math.sin(a1) * 0.17 * B;
        const z1 = z0 + 0.09 * B;
        const len = holding ? 0.14 : 0.27;
        put(x0, y0, z0, x1, y1, z1, 0.011 * B, 0.009 * B);
        put(x1, y1, z1, x1 + Math.cos(a2) * len * B, y1 + Math.sin(a2) * len * B, z1 - (holding ? 0.02 : 0.2 + 0.08 * Math.sin(t * 1.3)) * B, 0.009 * B, 0.01 * B);
      }
      n++;
    }
    this.mesh.count = n;
    this.blobs.count = n;
    this.rodGeo.instanceCount = rod;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.blobs.instanceMatrix.needsUpdate = true;
    this.mark.needsUpdate = true;
    for (const k of ['iA', 'iB', 'iR']) this.rodGeo.getAttribute(k).needsUpdate = true;
    if (this.tick % 120 === 0) for (const [id, b] of this.bodies) if (b.seen < this.tick - 60) this.bodies.delete(id);
  }
}
