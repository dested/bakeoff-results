// Small things shared by the room and the cabinets.
import * as THREE from 'three';

/** Objects on this layer are also drawn into the floor reflection. */
export const REFLECT_LAYER = 1;

export const V3 = THREE.Vector3;

/** Deterministic random numbers, so every load looks the same. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let smudgeTex: THREE.DataTexture | null = null;
/** Roughness map for handled metal and lacquer: centred on 0.5, faint clouds and wiping streaks. */
export function smudgeTexture(): THREE.DataTexture {
  if (smudgeTex) return smudgeTex;
  const n = noiseTexture().image.data as Uint8Array, N = 256, d = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N * 4; i += 4) {
    const v = 128 + (n[i] - 128) * 0.10 + (n[i + 1] - 128) * 0.07 + (n[i + 2] - 128) * 0.10;
    d[i] = 255; d[i + 1] = v; d[i + 2] = 255; d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return (smudgeTex = t);
}

let noiseTex: THREE.DataTexture | null = null;
/** 256² tiling noise. R: soft fbm, G: finer fbm, B: streaks along u, A: white noise. */
export function noiseTexture(): THREE.DataTexture {
  if (noiseTex) return noiseTex;
  const N = 256, r = rng(7), data = new Uint8Array(N * N * 4);
  const layer = (nx: number, ny: number) => {
    const g = new Float32Array(nx * ny).map(() => r());
    return (x: number, y: number) => {
      const fx = (x / N) * nx, fy = (y / N) * ny, ix = fx | 0, iy = fy | 0;
      let tx = fx - ix, ty = fy - iy;
      tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
      const a = g[(iy % ny) * nx + (ix % nx)], b = g[(iy % ny) * nx + ((ix + 1) % nx)];
      const c = g[((iy + 1) % ny) * nx + (ix % nx)], d = g[((iy + 1) % ny) * nx + ((ix + 1) % nx)];
      return (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
    };
  };
  const a = [layer(4, 4), layer(8, 8), layer(16, 16), layer(32, 32)];
  const b = [layer(24, 24), layer(48, 48), layer(128, 128)];
  const s = [layer(4, 128), layer(8, 256)];
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i += 4) {
    data[i] = 255 * (a[0](x, y) * 0.45 + a[1](x, y) * 0.28 + a[2](x, y) * 0.17 + a[3](x, y) * 0.1);
    data[i + 1] = 255 * (b[0](x, y) * 0.5 + b[1](x, y) * 0.3 + b[2](x, y) * 0.2);
    data[i + 2] = 255 * (s[0](x, y) * 0.5 + s[1](x, y) * 0.5);
    data[i + 3] = 255 * r();
  }
  const t = new THREE.DataTexture(data, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return (noiseTex = t);
}
