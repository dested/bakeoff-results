// Shared materials, textures and geometry helpers for the 3D table.
import * as THREE from 'three';

export function radialTexture(stops: [number, string][], size = 128): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) gr.addColorStop(o, col);
  g.fillStyle = gr;
  g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

let glowTex: THREE.Texture | null = null;
let shadowTex: THREE.Texture | null = null;
export const glowTexture = () =>
  (glowTex ??= radialTexture([
    [0, 'rgba(255,255,255,1)'],
    [0.25, 'rgba(255,255,255,0.55)'],
    [0.6, 'rgba(255,255,255,0.12)'],
    [1, 'rgba(255,255,255,0)'],
  ]));
export const shadowTexture = () =>
  (shadowTex ??= radialTexture([
    [0, 'rgba(0,0,0,0.85)'],
    [0.5, 'rgba(0,0,0,0.5)'],
    [1, 'rgba(0,0,0,0)'],
  ]));

/** an additive pool of light lying on the board */
export function glowDecal(color: THREE.ColorRepresentation, size: number, y = 0.5): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshBasicMaterial({
      map: glowTexture(),
      color,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0,
    }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  m.renderOrder = 2;
  return m;
}

export const chrome = (rough = 0.16, color = 0xd5dbe6) =>
  new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: rough });
export const rubber = (color: THREE.ColorRepresentation = 0x15151b) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05 });

export function plastic(color: THREE.ColorRepresentation, opacity = 0.55, glow = 0.35) {
  return new THREE.MeshPhysicalMaterial({
    color,
    emissive: new THREE.Color(color),
    emissiveIntensity: glow,
    roughness: 0.12,
    metalness: 0,
    clearcoat: 1,
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity >= 0.9,
    side: THREE.DoubleSide,
  });
}

/** flat colour pushed past 1 so bloom picks it up */
export function neon(color: THREE.ColorRepresentation, k = 2) {
  const m = new THREE.MeshBasicMaterial({ color });
  m.color.multiplyScalar(k);
  return m;
}

/** a vertical strip following a polyline: walls, rails, ramp sides */
export function ribbon(
  pts: THREE.Vector3[],
  half: number,
  height: number,
  closed = false,
): THREE.BufferGeometry {
  const n = pts.length;
  const left: THREE.Vector3[] = [];
  const right: THREE.Vector3[] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
    const b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    let tx = b.x - a.x;
    let tz = b.z - a.z;
    const l = Math.hypot(tx, tz) || 1;
    tx /= l;
    tz /= l;
    left.push(new THREE.Vector3(pts[i].x - tz * half, pts[i].y, pts[i].z + tx * half));
    right.push(new THREE.Vector3(pts[i].x + tz * half, pts[i].y, pts[i].z - tx * half));
  }
  const pos: number[] = [];
  const idx: number[] = [];
  const count = closed ? n + 1 : n;
  const strip = (lo: (i: number) => [number, number, number], hi: (i: number) => [number, number, number], flip: boolean) => {
    const base = pos.length / 3;
    for (let i = 0; i < count; i++) {
      pos.push(...lo(i % n), ...hi(i % n));
    }
    for (let i = 0; i + 1 < count; i++) {
      const a = base + i * 2;
      if (flip) idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      else idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  };
  const lift = (v: THREE.Vector3, h: number): [number, number, number] => [v.x, v.y + h, v.z];
  strip((i) => lift(left[i], 0), (i) => lift(left[i], height), true);
  strip((i) => lift(right[i], 0), (i) => lift(right[i], height), false);
  strip((i) => lift(left[i], height), (i) => lift(right[i], height), true);
  if (!closed) {
    for (const i of [0, n - 1]) {
      const base = pos.length / 3;
      pos.push(...lift(left[i], 0), ...lift(left[i], height), ...lift(right[i], 0), ...lift(right[i], height));
      idx.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** a wire bent through the points */
export function wire(pts: THREE.Vector3[], radius: number, closed = false): THREE.BufferGeometry {
  const path = new THREE.CurvePath<THREE.Vector3>();
  for (let i = 0; i + 1 < pts.length; i++) path.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
  if (closed) path.add(new THREE.LineCurve3(pts[pts.length - 1], pts[0]));
  const segs = Math.max(2, Math.min(400, Math.round(path.getLength() / 5)));
  return new THREE.TubeGeometry(path, segs, radius, 8, false);
}

export function mesh(g: THREE.BufferGeometry, m: THREE.Material, cast = true, receive = true): THREE.Mesh {
  const x = new THREE.Mesh(g, m);
  x.castShadow = cast;
  x.receiveShadow = receive;
  return x;
}

export const cyl = (rTop: number, rBot: number, h: number, seg = 32) =>
  new THREE.CylinderGeometry(rTop, rBot, h, seg).translate(0, h / 2, 0);
