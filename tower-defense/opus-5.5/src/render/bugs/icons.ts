// UI portraits: each creature alone, 3/4 from above, lit by a small studio, on transparency.
import * as THREE from 'three';
import type { EnemyKind } from '../../sim/kinds';
import { BugField, BUG_INFO } from './index';

const POSE: Partial<Record<EnemyKind, { walk?: number; head?: number; elev?: number; cut?: number; pad?: number }>> = {
  mouse: { walk: 0.12, cut: 0.48 }, rat: { walk: 0.2, cut: 0.5 }, moth: { elev: 1.05, pad: 0.58 }, fly: { elev: 0.75, pad: 0.64 }, spore: { pad: 0.74 }, puffball: { pad: 0.56 }, spider: { elev: 0.9 }, slug: { walk: 0.4 },
};

export function studioEnvironment(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const sc = new THREE.Scene(), geo = new THREE.BoxGeometry(), mats: THREE.Material[] = [];
  const box = (c: number, k: number, p: [number, number, number], s: [number, number, number]) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }); mats.push(m); const b = new THREE.Mesh(geo, m); b.position.set(...p); b.scale.set(...s); sc.add(b); };
  box(0x3a2c24, 0.55, [0, 0, 0], [20, 20, 20]);
  box(0xffc98a, 9, [-5, 7, 4], [5, 0.2, 4]); box(0x9db8ff, 6, [6, 5, -6], [5, 4, 0.2]); box(0xffe2bd, 3, [0, 9, 0], [3, 0.2, 7]); box(0x8fa8d8, 2, [8, 1, 4], [0.2, 4, 5]);
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(sc, 0.02, 0.1, 50); pm.dispose(); geo.dispose(); mats.forEach(m => m.dispose());
  return rt;
}

export function renderBugIcons(renderer: THREE.WebGLRenderer, size = 128): Record<EnemyKind, string> {
  const out = {} as Record<EnemyKind, string>;
  const ss = size <= 160 ? 3 : 2, N = size * ss;
  const keep = {
    rt: renderer.getRenderTarget(), face: renderer.getActiveCubeFace(), mip: renderer.getActiveMipmapLevel(), cc: renderer.getClearColor(new THREE.Color()), ca: renderer.getClearAlpha(),
    ac: renderer.autoClear, acC: renderer.autoClearColor, acD: renderer.autoClearDepth, acS: renderer.autoClearStencil, tm: renderer.toneMapping, ex: renderer.toneMappingExposure, cs: renderer.outputColorSpace, sh: renderer.shadowMap.enabled, shA: renderer.shadowMap.autoUpdate, shN: renderer.shadowMap.needsUpdate, xr: renderer.xr.enabled,
    vp: renderer.getViewport(new THREE.Vector4()), sc: renderer.getScissor(new THREE.Vector4()), st: renderer.getScissorTest(), ir: renderer.info.autoReset,
  };
  const rt = new THREE.WebGLRenderTarget(N, N, { type: THREE.HalfFloatType, samples: 4 });
  const env = studioEnvironment(renderer);
  const field = new BugField({ maxPer: Object.fromEntries(Object.keys(BUG_INFO).map(k => [k, 1])) });
  const scene = new THREE.Scene(); scene.environment = env.texture; scene.environmentIntensity = 0.6; scene.add(field.group);
  const light = (c: number, k: number, x: number, y: number, z: number) => { const l = new THREE.DirectionalLight(c, k); l.position.set(x, y, z); scene.add(l); };
  light(0xffd9a8, 3.1, -1.5, 3, 3.2); light(0x9fbcff, 2.4, 1.2, 1.8, -3); light(0xffffff, 0.6, 3, 2, 2);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 50);
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const ctx = cv.getContext('2d')!;
  const px = new Uint16Array(N * N * 4), half = THREE.DataUtils.fromHalfFloat;
  const dec = new Float32Array(65536); for (let i = 0; i < 65536; i++) dec[i] = half(i);
  const aces = (x: number) => { x *= 1.05; const v = Math.min(1, Math.max(0, (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14))); return v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; };
  try {
    renderer.xr.enabled = false; renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = false; renderer.setClearColor(0x000000, 0); renderer.autoClear = true;
    renderer.autoClearColor = renderer.autoClearDepth = renderer.autoClearStencil = true;
    for (const kind of Object.keys(BUG_INFO) as EnemyKind[]) {
      const p = POSE[kind] ?? {}, head = p.head ?? 0.62;
      field.begin(0.6); field.put(kind, 0, 0, 0, head, 1, p.walk ?? 0.06, { seed: 0.2 }); field.end();
      const el = p.elev ?? 0.8, dir = new THREE.Vector3(0, Math.sin(el), Math.cos(el));
      cam.position.copy(dir).multiplyScalar(12); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
      // frame from the rest-pose vertices; wings and tails are within a margin of that
      const r = new THREE.Vector3(Math.cos(head), 0, Math.sin(head)), f = new THREE.Vector3(-Math.sin(head), 0, Math.cos(head)), v = new THREE.Vector3();
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9; const cut = -BUG_INFO[kind].length * (p.cut ?? 9);
      for (const me of field.group.children as THREE.InstancedMesh[]) if (me.count > 0) {
        const q = me.geometry.attributes.position as THREE.BufferAttribute, rg = me.geometry.attributes.aRig as THREE.BufferAttribute;
        for (let i = 0; i < q.count; i++) { const X = q.getX(i); if (X < cut || (rg.getX(i) === 2 && rg.getZ(i) > 0.62 && kind !== 'puffball' && kind !== 'moth')) continue; v.set(r.x * X + f.x * q.getZ(i), q.getY(i), r.z * X + f.z * q.getZ(i)).applyMatrix4(cam.matrixWorldInverse); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
      }
      const h = Math.max(x1 - x0, y1 - y0) * (p.pad ?? 0.53), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      cam.left = cx - h; cam.right = cx + h; cam.bottom = cy - h; cam.top = cy + h; cam.updateProjectionMatrix();
      renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam);
      renderer.readRenderTargetPixels(rt, 0, 0, N, N, px);
      const img = ctx.createImageData(size, size), D = img.data;
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        let R = 0, G = 0, B = 0, A = 0;
        for (let j = 0; j < ss; j++) for (let i = 0; i < ss; i++) { const o = (((size - 1 - y) * ss + j) * N + x * ss + i) * 4, a = Math.min(1, dec[px[o + 3]]); R += Math.min(8, dec[px[o]]); G += Math.min(8, dec[px[o + 1]]); B += Math.min(8, dec[px[o + 2]]); A += a; }
        const o = (y * size + x) * 4; if (A <= 0) continue; const a = A; // colour is already weighted by coverage
        D[o] = aces(R / a) * 255; D[o + 1] = aces(G / a) * 255; D[o + 2] = aces(B / a) * 255; D[o + 3] = (A / (ss * ss)) * 255;
      }
      ctx.putImageData(img, 0, 0); out[kind] = cv.toDataURL('image/png');
    }
  } finally {
    renderer.setRenderTarget(keep.rt, keep.face, keep.mip); renderer.setClearColor(keep.cc, keep.ca); renderer.autoClear = keep.ac; renderer.autoClearColor = keep.acC; renderer.autoClearDepth = keep.acD; renderer.autoClearStencil = keep.acS;
    renderer.toneMapping = keep.tm; renderer.toneMappingExposure = keep.ex; renderer.outputColorSpace = keep.cs; renderer.shadowMap.enabled = keep.sh; renderer.shadowMap.autoUpdate = keep.shA; renderer.shadowMap.needsUpdate = keep.shN; renderer.xr.enabled = keep.xr;
    renderer.setViewport(keep.vp); renderer.setScissor(keep.sc); renderer.setScissorTest(keep.st);
    field.dispose(); rt.dispose(); env.dispose();
  }
  return out;
}
