// Photographs each jar once for the shelf cards.
import * as THREE from 'three';
import { makeJar } from './jars';
import { TOWERS } from '../sim/data';
import type { TowerKind } from '../sim/kinds';
export function jarThumbs(r: THREE.WebGLRenderer, env: THREE.Texture | null, size = 256): Record<TowerKind, string> {
  const rt = new THREE.WebGLRenderTarget(size * 2, size * 2, { type: THREE.UnsignedByteType, colorSpace: THREE.SRGBColorSpace, samples: 4 }); const out: any = {}; const cv = document.createElement('canvas'); cv.width = cv.height = size; const cx = cv.getContext('2d')!; const big = document.createElement('canvas'); big.width = big.height = size * 2; const bx = big.getContext('2d')!; const buf = new Uint8Array(size * size * 16);
  const old = r.getRenderTarget(), bg = new THREE.Color(), ba = r.getClearAlpha(); r.getClearColor(bg); const tm = r.toneMapping;
  for (const t of TOWERS) {
    const s = new THREE.Scene(); s.environment = env; s.environmentIntensity = 0.75; const j = makeJar(t.id, '', 1); j.group.rotation.y = t.id === 'pepper' ? 0.3 : 0.1; s.add(j.group); const k = new THREE.DirectionalLight(0xffe2b8, 3.4); k.position.set(-3, 5, 3); const m = new THREE.DirectionalLight(0xa8c4ff, 1.6); m.position.set(4, 3, -3); s.add(k, m, new THREE.HemisphereLight(0xfff0d8, 0x5a3a20, 1.3));
    const h = ({ koji: 0.5, candle: 1.05, fizz: 1.32, pepper: 1.2, honey: 1.12, vinegar: 1.25, chili: 1.12, brine: 0.9 } as any)[t.id]; const c = new THREE.PerspectiveCamera(24, 1, 0.1, 20); const d = Math.max(1.0, h) / 2 / Math.tan(0.21) * 1.1; c.position.set(0, h * 0.5 + d * 0.5, d * 0.88); c.lookAt(0, h * 0.5 + 0.02, 0);
    r.toneMapping = THREE.ACESFilmicToneMapping; r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); r.render(s, c); r.readRenderTargetPixels(rt, 0, 0, size * 2, size * 2, buf); const im = bx.createImageData(size * 2, size * 2); const W = size * 8; for (let y = 0; y < size * 2; y++) im.data.set(buf.subarray((size * 2 - 1 - y) * W, (size * 2 - y) * W), y * W);
    for (let i = 0; i < im.data.length; i += 4) { const a = im.data[i + 3] / 255; const l = Math.max(im.data[i], im.data[i + 1], im.data[i + 2]) / 255; if (a < l) im.data[i + 3] = Math.max(im.data[i + 3], l * 255); const q = im.data[i + 3] / 255 || 1; if (q < 1) for (let k2 = 0; k2 < 3; k2++) im.data[i + k2] = Math.min(255, im.data[i + k2] / q); }
    bx.putImageData(im, 0, 0); cx.clearRect(0, 0, size, size); cx.imageSmoothingQuality = 'high'; cx.drawImage(big, 0, 0, size, size); out[t.id] = cv.toDataURL();
  }
  r.setRenderTarget(old); r.setClearColor(bg, ba); r.toneMapping = tm; rt.dispose(); return out;
}
