// Particles (fire, sparks, confetti) and the basketball.
import * as THREE from 'three';

const VERT = /* glsl */`
attribute float size;
attribute vec4 color;
varying vec4 vColor;
uniform float uScale;
uniform float uMax;
void main() {
  vColor = color;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = min(size * uScale / -mv.z, uMax);
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */`
varying vec4 vColor;
uniform float uSoft;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c) * 2.0;
  if (d > 1.0) discard;
  float a = uSoft > 0.5 ? pow(1.0 - d, 1.6) : step(d, 0.9);
  gl_FragColor = vec4(vColor.rgb, vColor.a * a);
}`;

export type PKind = 'fire' | 'spark' | 'confetti' | 'smoke' | 'glow';

export class Particles {
  readonly points: THREE.Points;
  private n: number;
  private pos: Float32Array; private col: Float32Array; private size: Float32Array;
  private vel: Float32Array; private life: Float32Array; private maxLife: Float32Array; private kind: Uint8Array; private base: Float32Array;
  private geo: THREE.BufferGeometry;
  private next = 0;
  private mat: THREE.ShaderMaterial;

  constructor(capacity: number, additive: boolean) {
    this.n = capacity;
    this.pos = new Float32Array(capacity * 3);
    this.col = new Float32Array(capacity * 4);
    this.size = new Float32Array(capacity);
    this.vel = new Float32Array(capacity * 3);
    this.life = new Float32Array(capacity);
    this.maxLife = new Float32Array(capacity);
    this.kind = new Uint8Array(capacity);
    this.base = new Float32Array(capacity * 4);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG,
      uniforms: { uScale: { value: 600 }, uMax: { value: 64 }, uSoft: { value: additive ? 1 : 0 } },
      transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 10;
  }
  setViewport(h: number, fovDeg: number) {
    this.mat.uniforms.uScale.value = h / (2 * Math.tan((fovDeg * Math.PI / 180) / 2));
    this.mat.uniforms.uMax.value = Math.max(16, h * 0.06);
  }

  emit(kind: PKind, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, r = 1, g = 1, b = 1, a = 1) {
    const i = this.next; this.next = (this.next + 1) % this.n;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.life[i] = life; this.maxLife[i] = life; this.size[i] = size;
    this.kind[i] = kind === 'fire' ? 0 : kind === 'spark' ? 1 : kind === 'confetti' ? 2 : kind === 'smoke' ? 3 : 4;
    this.base[i * 4] = r; this.base[i * 4 + 1] = g; this.base[i * 4 + 2] = b; this.base[i * 4 + 3] = a;
  }

  update(dt: number) {
    const P = this.pos, V = this.vel, C = this.col, L = this.life, M = this.maxLife, K = this.kind, B = this.base, S = this.size;
    for (let i = 0; i < this.n; i++) {
      if (L[i] <= 0) { C[i * 4 + 3] = 0; continue; }
      L[i] -= dt;
      const k = K[i];
      const u = 1 - Math.max(0, L[i]) / M[i]; // 0 -> 1 over life
      if (k === 0) { // fire: rises, yellow -> orange -> red -> dark
        V[i * 3 + 1] += 2.5 * dt; V[i * 3] *= 0.96; V[i * 3 + 2] *= 0.96;
        const r = 1.0, g = Math.max(0, 0.85 - u * 0.9), b = Math.max(0, 0.35 - u * 1.2);
        C[i * 4] = r * 1.6; C[i * 4 + 1] = g * 1.3; C[i * 4 + 2] = b; C[i * 4 + 3] = (1 - u) * 0.9;
        S[i] *= 1 + dt * 0.6;
      } else if (k === 1) { // spark: gravity, white -> yellow
        V[i * 3 + 1] -= 9.8 * dt;
        C[i * 4] = 2; C[i * 4 + 1] = 1.6 - u; C[i * 4 + 2] = 0.8 - u; C[i * 4 + 3] = 1 - u;
      } else if (k === 2) { // confetti
        V[i * 3 + 1] -= 2.0 * dt; V[i * 3] *= 0.99; V[i * 3 + 2] *= 0.99;
        if (V[i * 3 + 1] < -1.2) V[i * 3 + 1] = -1.2;
        V[i * 3] += Math.sin(L[i] * 7 + i) * 0.05;
        C[i * 4] = B[i * 4]; C[i * 4 + 1] = B[i * 4 + 1]; C[i * 4 + 2] = B[i * 4 + 2]; C[i * 4 + 3] = Math.min(1, L[i] * 2);
      } else if (k === 3) { // smoke / dust
        V[i * 3 + 1] += 0.3 * dt; V[i * 3] *= 0.95; V[i * 3 + 2] *= 0.95;
        C[i * 4] = B[i * 4]; C[i * 4 + 1] = B[i * 4 + 1]; C[i * 4 + 2] = B[i * 4 + 2]; C[i * 4 + 3] = (1 - u) * B[i * 4 + 3];
        S[i] *= 1 + dt * 1.5;
      } else { // glow flash
        C[i * 4] = B[i * 4]; C[i * 4 + 1] = B[i * 4 + 1]; C[i * 4 + 2] = B[i * 4 + 2]; C[i * 4 + 3] = (1 - u) * B[i * 4 + 3];
      }
      P[i * 3] += V[i * 3] * dt; P[i * 3 + 1] += V[i * 3 + 1] * dt; P[i * 3 + 2] += V[i * 3 + 2] * dt;
      if (P[i * 3 + 1] < 0.02 && k !== 0) { P[i * 3 + 1] = 0.02; V[i * 3 + 1] *= -0.3; V[i * 3] *= 0.6; V[i * 3 + 2] *= 0.6; }
    }
    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.size as THREE.BufferAttribute).needsUpdate = true;
  }
}

/** Procedural basketball. */
export function makeBall(): THREE.Mesh {
  const W = 1024, H = 512;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  // leather base with pebble grain
  g.fillStyle = '#c8561c'; g.fillRect(0, 0, W, H);
  const img = g.getImageData(0, 0, W, H);
  let seed = 12345;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rnd() - 0.5) * 34;
    img.data[i] = Math.max(0, Math.min(255, img.data[i] + n));
    img.data[i + 1] = Math.max(0, Math.min(255, img.data[i + 1] + n * 0.55));
    img.data[i + 2] = Math.max(0, Math.min(255, img.data[i + 2] + n * 0.3));
  }
  g.putImageData(img, 0, 0);
  // seams (equirectangular: x = longitude, y = latitude)
  g.strokeStyle = '#1a0d06'; g.lineWidth = 9; g.lineCap = 'round';
  const line = (pts: [number, number][]) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };
  line([[0, H / 2], [W, H / 2]]);                // equator
  line([[W * 0.25, 0], [W * 0.25, H]]);          // meridian
  line([[W * 0.75, 0], [W * 0.75, H]]);          // opposite meridian
  for (const cx of [0, 0.5, 1]) {               // the two curved "ear" seams
    const pts: [number, number][] = [];
    for (let k = 0; k <= 64; k++) {
      const v = k / 64;
      const lat = (v - 0.5) * Math.PI;
      const x = (cx + 0.22 * Math.cos(lat) * (cx === 0.5 ? 1 : (cx === 0 ? 1 : -1))) * W;
      pts.push([x, v * H]);
    }
    line(pts);
    if (cx === 0.5) {
      const pts2: [number, number][] = [];
      for (let k = 0; k <= 64; k++) { const v = k / 64; const lat = (v - 0.5) * Math.PI; pts2.push([(0.5 - 0.22 * Math.cos(lat)) * W, v * H]); }
      line(pts2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62, metalness: 0.0, emissive: new THREE.Color('#ff5a00'), emissiveIntensity: 0 });
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.12, 40, 28), mat);
  m.castShadow = true;
  return m;
}
