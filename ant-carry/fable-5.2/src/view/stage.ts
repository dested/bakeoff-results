/** Everything you see except the ants: floor, walls, load, light, overlays. Sim coordinates, z up. */
import * as THREE from 'three';
import { NEST, ROOM, SLIT, T_OUTLINE, WALL1, WALL2 } from '../sim/room.ts';

export const LOAD_BOTTOM = 0.05, LOAD_TOP = 0.30, WALL_H = 0.62;
export const PALETTE = {
  pull: '#ff4433', lift: '#3d95ff', search: '#1ec795',
  load: '#e8890c', wall: '#2f4a66', floor: '#cdd3d4', bench: '#2a3238',
};

const NOISE_GLSL = /* glsl */ `
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.0-15.0)+10.0);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for(int i=0;i<5;i++){ s += a*vn(p); p = mat2(0.80, 0.60, -0.60, 0.80) * p * 2.03 + 17.1; a *= 0.5; } return s; }
`;

function slab(x0: number, y0: number, x1: number, y1: number, h: number, bevel: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(x0 + bevel, y0 + bevel); s.lineTo(x1 - bevel, y0 + bevel); s.lineTo(x1 - bevel, y1 - bevel); s.lineTo(x0 + bevel, y1 - bevel); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: h - 2 * bevel, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 1 }).translate(0, 0, bevel);
}

export function outlineRibbon(width: number): THREE.ShapeGeometry {
  const inset = (d: number): THREE.Vector2[] => {
    const n = T_OUTLINE.length, out: THREE.Vector2[] = [];
    for (let i = 0; i < n; i++) {
      const p = T_OUTLINE[(i + n - 1) % n], q = T_OUTLINE[i], r = T_OUTLINE[(i + 1) % n];
      const e1 = new THREE.Vector2(q[0] - p[0], q[1] - p[1]).normalize(), e2 = new THREE.Vector2(r[0] - q[0], r[1] - q[1]).normalize();
      const nx = -e1.y - e2.y, ny = e1.x + e2.x;       // inward normals of a ccw outline, summed (right angles)
      out.push(new THREE.Vector2(q[0] + nx * d, q[1] + ny * d));
    }
    return out;
  };
  const s = new THREE.Shape(inset(0)); s.holes.push(new THREE.Path(inset(width)));
  return new THREE.ShapeGeometry(s);
}

export class Stage {
  readonly scene = new THREE.Scene();
  /** Sim space: x right, y away, z up. */
  readonly root = new THREE.Group();
  readonly load = new THREE.Group();
  readonly sun: THREE.DirectionalLight;
  readonly floorU = { uTime: { value: 0 }, uInside: { value: 0 } };
  private arrows: THREE.Mesh;
  private arrowGeo = new THREE.InstancedBufferGeometry();
  private arrowPlace: THREE.InstancedBufferAttribute;
  private arrowColor: THREE.InstancedBufferAttribute;
  private arrowU = { uInside: this.floorU.uInside };
  private trail: THREE.InstancedMesh;
  private trailMat: THREE.MeshBasicMaterial;
  trailCount = 0;
  private sparks: THREE.InstancedMesh;
  private hemi: THREE.HemisphereLight;

  constructor(renderer: THREE.WebGLRenderer, readonly maxArrows: number) {
    const sc = this.scene;
    sc.background = new THREE.Color('#161b1f');
    sc.add(this.root);
    this.root.rotation.x = -Math.PI / 2;

    // Soft studio surroundings for reflections, drawn here rather than loaded.
    const env = new THREE.Scene();
    env.background = new THREE.Color('#5d6a72');
    const panel = (w: number, h: number, x: number, y: number, z: number, i: number, c: string): void => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
    };
    panel(9, 5, -5, 7, -4, 9, '#fff1dc'); panel(6, 8, 8, 5, 4, 2.5, '#cfe3ff'); panel(30, 30, 0, -8, 0, 0.4, '#8a8478');
    const pm = new THREE.PMREMGenerator(renderer);
    sc.environment = pm.fromScene(env, 0.03).texture; sc.environmentIntensity = 0.5;

    this.hemi = new THREE.HemisphereLight('#dfeaf2', '#8c8577', 0.75); sc.add(this.hemi);
    this.sun = new THREE.DirectionalLight('#ffe9cc', 3.0);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.006; this.sun.shadow.radius = 2.2;
    sc.add(this.sun, this.sun.target);

    this.buildFloor(); this.buildWalls(); this.buildLoad();

    // Arrows: which way each ant wants to go.
    const q = new Float32Array([0, -0.5, 0, 1, -0.5, 0, 1, 0.5, 0, 0, 0.5, 0]);
    this.arrowGeo.setAttribute('position', new THREE.BufferAttribute(q, 3)); this.arrowGeo.setIndex([0, 1, 2, 0, 2, 3]);
    this.arrowPlace = new THREE.InstancedBufferAttribute(new Float32Array(maxArrows * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    this.arrowColor = new THREE.InstancedBufferAttribute(new Float32Array(maxArrows * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    this.arrowGeo.setAttribute('aPlace', this.arrowPlace); this.arrowGeo.setAttribute('aColor', this.arrowColor);
    this.arrows = new THREE.Mesh(this.arrowGeo, new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, uniforms: this.arrowU,
      vertexShader: /* glsl */ `attribute vec4 aPlace, aColor; varying vec2 vP; varying vec4 vC; varying float vL;
        void main(){ float len = aPlace.w, wid = aColor.a > 1.5 ? 0.72 : 0.22; vL = len / wid; vP = vec2(position.x * vL, position.y); vC = aColor;
          vec2 q = vec2(position.x * len, position.y * wid); float c = cos(aPlace.z), s = sin(aPlace.z);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(aPlace.x + c*q.x - s*q.y, aPlace.y + s*q.x + c*q.y, 0.42, 1.0); }`,
      fragmentShader: /* glsl */ `uniform float uInside; varying vec2 vP; varying vec4 vC; varying float vL;
        void main(){ float hd = 1.15; float x = vP.x, y = abs(vP.y);
          float shaft = max(y - 0.10, max(0.05 - x, x - (vL - hd + 0.1)));
          float tip = max((y - 0.44 * (vL - x) / hd), (vL - hd) - x);
          float d = min(shaft, tip); float w = fwidth(d) * 0.8; float a = 1.0 - smoothstep(-w, w, d);
          float big = step(1.5, vC.a); float al = vC.a - big * 1.0;
          gl_FragColor = vec4(vC.rgb, a * min(al, 1.0) * uInside); if (gl_FragColor.a < 0.01) discard;
          #include <colorspace_fragment>
        }`,
    }));
    this.arrows.frustumCulled = false; this.arrows.renderOrder = 20; this.root.add(this.arrows);

    // Where the load has been.
    this.trailMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.35, depthWrite: false, color: '#ffffff' });
    this.trail = new THREE.InstancedMesh(outlineRibbon(0.045), this.trailMat, 900);
    this.trail.frustumCulled = false; this.trail.count = 0; this.trail.renderOrder = 2;
    this.trail.setColorAt(0, new THREE.Color()); this.root.add(this.trail);

    // Where walls push back.
    this.sparks = new THREE.InstancedMesh(new THREE.RingGeometry(0.72, 1, 40), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthTest: false }), 16);
    this.sparks.frustumCulled = false; this.sparks.renderOrder = 21; this.sparks.count = 0; this.root.add(this.sparks);
  }

  private buildFloor(): void {
    const w = ROOM.x1 - ROOM.x0, h = ROOM.y1 - ROOM.y0;
    const floorMat = new THREE.MeshStandardMaterial({ color: PALETTE.floor, roughness: 0.93 });
    floorMat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.floorU, { uNest: { value: new THREE.Vector2(NEST.x, NEST.y) } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vF;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF = position.xy;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec2 vF; uniform float uTime, uInside; uniform vec2 uNest;\n${NOISE_GLSL}`)
        .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
          float big = fbm(vF * 0.22), mid = fbm(vF * 1.7 + 9.0), fine = vn(vF * 46.0) * 0.6 + vn(vF * 95.0) * 0.4;
          float far = clamp(fwidth(vF.x) * 60.0, 0.0, 1.0);
          diffuseColor.rgb *= 0.86 + 0.16 * big + 0.10 * mid + (fine - 0.5) * 0.16 * (1.0 - far);
          diffuseColor.rgb *= mix(vec3(1.0), vec3(0.93, 0.86, 0.76), smoothstep(0.56, 0.74, fbm(vF * 0.5 + 31.0)) * 0.55);
          float pit = smoothstep(0.80, 0.9, vn(vF * 8.0 + 3.0)) * vn(vF * 31.0); diffuseColor.rgb *= 1.0 - 0.22 * pit * (1.0 - far);
          // A centimetre rule printed very faintly on the floor.
          vec2 g = abs(fract(vF - 0.5) - 0.5) / fwidth(vF); float ln = 1.0 - min(min(g.x, g.y), 1.0);
          diffuseColor.rgb *= 1.0 - 0.07 * ln;
          // Inside view: the scent, as rings that climb toward the nest straight through the walls.
          float r = length(vF - uNest); float c = exp(-r / 12.0);
          float ring = 0.5 + 0.5 * sin(6.2831853 * (r * 0.62 + uTime * 0.22));
          vec3 dim = diffuseColor.rgb * vec3(0.20, 0.23, 0.27);
          dim += vec3(0.20, 0.42, 0.36) * c * (0.10 + 0.34 * ring * ring * ring);
          diffuseColor.rgb = mix(diffuseColor.rgb, dim, uInside);`)
        .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
          { vec2 e = vec2(0.012, 0.0); float a0 = fbm(vF * 9.0), ax = fbm((vF + e.xy) * 9.0), ay = fbm((vF + e.yx) * 9.0);
            float k = 0.030 * (1.0 - clamp(fwidth(vF.x) * 30.0, 0.0, 1.0)) / e.x;
            vec3 gx = normalize((viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz), gy = normalize((viewMatrix * vec4(0.0, 0.0, -1.0, 0.0)).xyz);
            normal = normalize(normal - gx * (ax - a0) * k - gy * (ay - a0) * k); }`);
    };
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate((ROOM.x0 + ROOM.x1) / 2, 0, 0), floorMat);
    floor.receiveShadow = true; this.root.add(floor);

    const bench = new THREE.MeshStandardMaterial({ color: PALETTE.bench, roughness: 0.62 });
    bench.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vF;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF = position.xy;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vF;\n${NOISE_GLSL}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          float gr = fbm(vec2(vF.x * 0.35, vF.y * 5.0)); diffuseColor.rgb *= 0.72 + 0.5 * gr;
          diffuseColor.rgb *= mix(1.0, 0.25, smoothstep(12.0, 42.0, length(vF - vec2(2.0, 0.0))));`);
    };
    const table = new THREE.Mesh(new THREE.PlaneGeometry(160, 120).translate(2, 0, -0.35), bench);
    table.receiveShadow = true; this.root.add(table);
  }

  private buildWalls(): void {
    const mat = new THREE.MeshPhysicalMaterial({ color: PALETTE.wall, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.45 });
    const add = (g: THREE.BufferGeometry, m: THREE.Material = mat): THREE.Mesh => {
      const k = new THREE.Mesh(g, m); k.castShadow = k.receiveShadow = true; this.root.add(k); return k;
    };
    const S = SLIT / 2, B = 0.05, F = 0.55;
    for (const w of [WALL1, WALL2]) {
      add(slab(w.x0, S, w.x1, ROOM.y1 + 0.1, WALL_H, B));
      add(slab(w.x0, ROOM.y0 - 0.1, w.x1, -S, WALL_H, B));
    }
    const { x0, x1, y0, y1 } = ROOM, D = 1.25;
    const frame = (a: number, b: number, c: number, d: number): void => { add(slab(a, b, c, d, WALL_H + 0.35, B)).position.z = -0.35; };
    frame(x0 - F, y1, x1 + F, y1 + F); frame(x0 - F, y0 - F, x1 + F, y0); frame(x0 - F, y0, x0, y1);
    frame(x1, D, x1 + F, y1); frame(x1, y0, x1 + F, -D);
    // The way into the nest: an open door in the frame leading to a dark box.
    const inner = new THREE.MeshStandardMaterial({ color: '#0a0c0e', roughness: 1 });
    const sill = new THREE.Mesh(new THREE.PlaneGeometry(F + 3, 2 * D).translate(x1 + (F + 3) / 2, 0, 0.001), new THREE.MeshStandardMaterial({ color: '#4d4034', roughness: 1 }));
    sill.receiveShadow = true; this.root.add(sill);
    add(slab(x1 + F, -D - 1.3, x1 + F + 3.4, D + 1.3, 0.25, B)).position.z = WALL_H - 0.02;
    add(slab(x1 + F, D, x1 + F + 3.4, D + 1.3, WALL_H + 0.3, B)).position.z = -0.35;
    add(slab(x1 + F, -D - 1.3, x1 + F + 3.4, -D, WALL_H + 0.3, B)).position.z = -0.35;
    add(slab(x1 + F + 2.9, -D, x1 + F + 3.4, D, WALL_H + 0.3, B), inner).position.z = -0.35;
    const glow = new THREE.PointLight('#ff9a4a', 5, 5, 2); glow.position.set(x1 + 1.6, 0, 0.35); this.root.add(glow);
  }

  private buildLoad(): void {
    const B = 0.035, s = new THREE.Shape();
    const n = T_OUTLINE.length;
    T_OUTLINE.forEach((q, i) => {
      const p = T_OUTLINE[(i + n - 1) % n], r = T_OUTLINE[(i + 1) % n];
      const a = new THREE.Vector2(q[0] - p[0], q[1] - p[1]).normalize(), b = new THREE.Vector2(r[0] - q[0], r[1] - q[1]).normalize();
      const x = q[0] + (-a.y - b.y) * B, y = q[1] + (a.x + b.x) * B;
      if (i) s.lineTo(x, y); else s.moveTo(x, y);
    });
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: LOAD_TOP - LOAD_BOTTOM - 2 * B, bevelEnabled: true, bevelSize: B, bevelThickness: B, bevelSegments: 4 }).translate(0, 0, LOAD_BOTTOM + B);
    const m = new THREE.MeshPhysicalMaterial({ color: PALETTE.load, roughness: 0.55, sheen: 0.3, sheenColor: new THREE.Color('#fff0c0') });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uInside = this.floorU.uInside;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vF;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vF; uniform float uInside;\n${NOISE_GLSL}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          // Pressed card: long fibres, flecks and a few darker strands.
          vec2 w = vF.xy + 0.25 * vec2(vn(vF.xy * 1.3), vn(vF.xy * 1.3 + 7.0));
          float fib = fbm(vec2(w.x * 2.2, w.y * 24.0)), cross = fbm(vec2(w.x * 30.0, w.y * 3.0)), sp = vn(vF.xy * 70.0);
          float strand = smoothstep(0.70, 0.78, fbm(vec2(w.x * 3.0, w.y * 40.0) + 5.0)) * 0.22;
          float fleck = smoothstep(0.86, 0.95, vn(vF.xy * 17.0 + 3.0)) * 0.28;
          diffuseColor.rgb *= 0.66 + 0.42 * fib + 0.16 * cross + 0.10 * (sp - 0.5);
          diffuseColor.rgb *= (1.0 - strand) * (1.0 - fleck);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.42, uInside);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor += 0.25 * (fbm(vF.xy * 7.0) - 0.5);');
    };
    const mesh = new THREE.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true;
    this.load.add(mesh); this.root.add(this.load);
  }

  /** Aim the sun's shadow window at what the camera looks at, so shadows stay crisp up close. */
  aimSun(cx: number, cy: number, span: number): void {
    const cam = this.sun.shadow.camera;
    const half = Math.min(17.5, Math.max(4, span));
    const grid = half / 64; cx = Math.round(cx / grid) * grid; cy = Math.round(cy / grid) * grid;
    if (half > 15) { cx = 2.1; cy = 0; }
    this.sun.target.position.set(cx, 0, -cy);
    this.sun.position.set(cx - 15, 19, -cy - 13);
    if (cam.right !== half) { cam.left = -half; cam.right = half; cam.top = half; cam.bottom = -half; cam.near = 4; cam.far = 60; cam.updateProjectionMatrix(); }
  }

  arrow(i: number, x: number, y: number, a: number, len: number, c: THREE.Color, alpha: number): void {
    const p = this.arrowPlace.array as Float32Array, q = this.arrowColor.array as Float32Array, k = i * 4;
    p[k] = x; p[k + 1] = y; p[k + 2] = a; p[k + 3] = len; q[k] = c.r; q[k + 1] = c.g; q[k + 2] = c.b; q[k + 3] = alpha;
  }
  commitArrows(n: number): void {
    this.arrowGeo.instanceCount = n; this.arrows.visible = n > 0 && this.floorU.uInside.value > 0.01;
    this.arrowPlace.needsUpdate = this.arrowColor.needsUpdate = true;
  }

  private m4 = new THREE.Matrix4(); private q4 = new THREE.Quaternion(); private up = new THREE.Vector3(0, 0, 1);
  addTrail(x: number, y: number, a: number, k: number): void {
    const i = this.trailCount % 900;
    this.m4.compose(new THREE.Vector3(x, y, 0.012 + (i % 900) * 0.00001), this.q4.setFromAxisAngle(this.up, a), new THREE.Vector3(1, 1, 1));
    this.trail.setMatrixAt(i, this.m4);
    this.trail.setColorAt(i, new THREE.Color().setHSL(0.11 - 0.13 * k + (k > 0.85 ? 0 : 0), 0.95, 0.42 + 0.12 * k));
    this.trailCount++; this.trail.count = Math.min(900, this.trailCount);
    this.trail.instanceMatrix.needsUpdate = true; this.trail.instanceColor!.needsUpdate = true;
  }
  clearTrail(): void { this.trailCount = 0; this.trail.count = 0; }
  setTrail(opacity: number): void { this.trailMat.opacity = opacity; this.trail.visible = opacity > 0.01; }

  setSparks(t: number[], on: number): void {
    const n = on > 0.02 ? Math.min(16, t.length / 3) : 0;
    (this.sparks.material as THREE.MeshBasicMaterial).opacity = 0.9 * on;
    for (let i = 0; i < n; i++) {
      const r = 0.12 + 0.16 * Math.min(1, t[i * 3 + 2] / 25);
      this.m4.makeScale(r, r, 1).setPosition(t[i * 3], t[i * 3 + 1], 0.66); this.sparks.setMatrixAt(i, this.m4);
    }
    this.sparks.count = n; this.sparks.instanceMatrix.needsUpdate = true;
  }

  setInside(k: number): void {
    this.floorU.uInside.value = k;
    this.sun.intensity = 3.0 - 1.3 * k; this.hemi.intensity = 0.75 - 0.2 * k;
  }
}
