// Procedural sprite atlas for the FX system (4x4 cells, 128px each, white RGB = tintable, alpha = coverage).
import * as THREE from 'three';

export const SPR = {
  glow: 0, core: 1, star4: 2, smoke: 3,
  ring: 4, flame: 5, moth: 6, skull: 7,
  flake: 8, shard: 9, star5: 10, bubble: 11,
  rune: 12, feather: 13, dot: 14, coin: 15,
};

const CELL = 128, N = 4;

function hash(x, y, s) {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = (h ^ (h >>> 13)) * 1274126177 | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, s) {
  let v = 0, amp = 0.5, f = 1;
  for (let i = 0; i < 4; i++) { v += amp * vnoise(x * f, y * f, s + i * 17); f *= 2; amp *= 0.5; }
  return v;
}

// per-pixel generator: fn(u, v) -> [lum(0..1), alpha(0..1)], u,v in [-1,1], v up
function pix(ctx, cx, cy, fn) {
  const img = ctx.createImageData(CELL, CELL);
  const d = img.data;
  for (let j = 0; j < CELL; j++) {
    for (let i = 0; i < CELL; i++) {
      const u = (i + 0.5) / CELL * 2 - 1, v = 1 - (j + 0.5) / CELL * 2;
      const [l, a] = fn(u, v);
      const k = (j * CELL + i) * 4;
      const L = Math.max(0, Math.min(1, l)) * 255;
      d[k] = L; d[k + 1] = L; d[k + 2] = L;
      d[k + 3] = Math.max(0, Math.min(1, a)) * 255;
    }
  }
  ctx.putImageData(img, cx, cy);
}

function cellCtx(ctx, idx, draw) {
  const cx = (idx % N) * CELL, cy = Math.floor(idx / N) * CELL;
  ctx.save();
  ctx.beginPath(); ctx.rect(cx, cy, CELL, CELL); ctx.clip();
  ctx.translate(cx + CELL / 2, cy + CELL / 2);
  ctx.scale(CELL / 2, CELL / 2); // now coordinates in [-1,1], y DOWN
  draw(ctx);
  ctx.restore();
}

export function makeAtlas() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = CELL * N;
  const ctx = cv.getContext('2d');
  const at = (idx) => [(idx % N) * CELL, Math.floor(idx / N) * CELL];
  const edge = (r) => Math.max(0, 1 - Math.pow(Math.max(0, r - 0.82) / 0.16, 2)) * (r < 0.98 ? 1 : 0);

  // 0 glow: gaussian
  pix(ctx, ...at(SPR.glow), (u, v) => { const r2 = u * u + v * v; return [1, Math.exp(-r2 * 5.5) * edge(Math.sqrt(r2))]; });
  // 1 core: hot centre + halo
  pix(ctx, ...at(SPR.core), (u, v) => {
    const r2 = u * u + v * v;
    return [1, Math.min(1, Math.exp(-r2 * 40) + 0.45 * Math.exp(-r2 * 7)) * edge(Math.sqrt(r2))];
  });
  // 2 star4: cross flare
  pix(ctx, ...at(SPR.star4), (u, v) => {
    const r2 = u * u + v * v;
    const a = Math.exp(-u * u * 260) * Math.exp(-v * v * 2.2) + Math.exp(-v * v * 260) * Math.exp(-u * u * 2.2);
    const d1 = (u + v) * 0.7071, d2 = (u - v) * 0.7071;
    const b = 0.35 * (Math.exp(-d1 * d1 * 300) * Math.exp(-d2 * d2 * 9) + Math.exp(-d2 * d2 * 300) * Math.exp(-d1 * d1 * 9));
    return [1, Math.min(1, a + b + Math.exp(-r2 * 30)) * edge(Math.sqrt(r2))];
  });
  // 3 smoke: noisy puff
  pix(ctx, ...at(SPR.smoke), (u, v) => {
    const r = Math.sqrt(u * u + v * v);
    const n = fbm(u * 2.6 + 5, v * 2.6 + 3, 7);
    const a = Math.max(0, 1 - r * (1.05 + 0.6 * (0.5 - n))) ;
    const sh = 0.75 + 0.35 * (fbm(u * 4 + 1, v * 4 + 9, 3) - 0.5) + 0.15 * v;
    return [sh, Math.pow(a, 1.4) * 0.95 * edge(r)];
  });
  // 4 ring
  pix(ctx, ...at(SPR.ring), (u, v) => {
    const r = Math.sqrt(u * u + v * v);
    return [1, Math.exp(-Math.pow((r - 0.78) / 0.07, 2)) + 0.25 * Math.exp(-Math.pow((r - 0.78) / 0.2, 2))];
  });
  // 5 flame tongue (points up)
  pix(ctx, ...at(SPR.flame), (u, v) => {
    const vv = v + 0.35;
    const w = 0.55 * Math.max(0, 1 - Math.max(0, vv) / 1.15) * (vv < 0 ? Math.sqrt(Math.max(0, 1 - (vv * vv) / 0.36)) : 1);
    const d = w > 0 ? Math.abs(u) / w : 9;
    const a = Math.max(0, 1 - d * d) * (vv > -0.6 ? 1 : 0);
    const l = 0.7 + 0.3 * (1 - d);
    return [l, Math.pow(a, 0.9) * edge(Math.sqrt(u * u + v * v))];
  });
  // 6 moth (canvas paths)
  cellCtx(ctx, SPR.moth, (c) => {
    c.fillStyle = '#fff';
    c.shadowColor = 'rgba(255,255,255,0.6)'; c.shadowBlur = 4;
    for (const s of [-1, 1]) {
      c.save(); c.scale(s, 1);
      c.beginPath(); c.ellipse(0.38, -0.22, 0.5, 0.33, -0.45, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.ellipse(0.28, 0.3, 0.34, 0.26, 0.5, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#9a9a9a';
      c.beginPath(); c.arc(0.45, -0.22, 0.1, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#fff';
      c.restore();
    }
    c.fillStyle = '#cfcfcf';
    c.beginPath(); c.ellipse(0, 0.05, 0.09, 0.45, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#ddd'; c.lineWidth = 0.03;
    c.beginPath(); c.moveTo(-0.03, -0.38); c.quadraticCurveTo(-0.15, -0.7, -0.3, -0.75); c.stroke();
    c.beginPath(); c.moveTo(0.03, -0.38); c.quadraticCurveTo(0.15, -0.7, 0.3, -0.75); c.stroke();
  });
  // 7 skull
  cellCtx(ctx, SPR.skull, (c) => {
    c.shadowColor = 'rgba(255,255,255,0.8)'; c.shadowBlur = 6;
    c.fillStyle = '#fff';
    c.beginPath(); c.arc(0, -0.12, 0.62, Math.PI * 0.85, Math.PI * 2.15); c.fill();
    c.beginPath(); c.roundRect(-0.36, 0.1, 0.72, 0.5, 0.12); c.fill();
    c.shadowBlur = 0;
    c.fillStyle = '#000';
    c.beginPath(); c.ellipse(-0.25, -0.02, 0.17, 0.15, 0.2, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(0.25, -0.02, 0.17, 0.15, -0.2, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.moveTo(0, 0.14); c.lineTo(-0.08, 0.3); c.lineTo(0.08, 0.3); c.fill();
    c.fillRect(-0.2, 0.44, 0.06, 0.16); c.fillRect(-0.03, 0.44, 0.06, 0.16); c.fillRect(0.14, 0.44, 0.06, 0.16);
  });
  // 8 flake (irregular ash flake)
  cellCtx(ctx, SPR.flake, (c) => {
    c.fillStyle = '#fff'; c.shadowColor = '#fff'; c.shadowBlur = 3;
    c.beginPath();
    const pts = [[-0.6, -0.3], [-0.1, -0.65], [0.55, -0.45], [0.7, 0.15], [0.2, 0.6], [-0.45, 0.5]];
    c.moveTo(...pts[0]); for (const p of pts) c.lineTo(...p); c.closePath(); c.fill();
  });
  // 9 shard (sharp chip)
  cellCtx(ctx, SPR.shard, (c) => {
    c.fillStyle = '#fff'; c.shadowColor = '#fff'; c.shadowBlur = 3;
    c.beginPath(); c.moveTo(0, -0.85); c.lineTo(0.35, 0.1); c.lineTo(0.1, 0.75); c.lineTo(-0.3, 0.3); c.closePath(); c.fill();
  });
  // 10 five-point star
  cellCtx(ctx, SPR.star5, (c) => {
    c.fillStyle = '#fff'; c.shadowColor = '#fff'; c.shadowBlur = 10;
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.32 : 0.78, a = -Math.PI / 2 + i * Math.PI / 5;
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath(); c.fill();
  });
  // 11 bubble
  pix(ctx, ...at(SPR.bubble), (u, v) => {
    const r = Math.sqrt(u * u + v * v);
    const rim = Math.exp(-Math.pow((r - 0.75) / 0.09, 2));
    const hx = u + 0.3, hy = v - 0.3;
    const hl = Math.exp(-(hx * hx + hy * hy) * 60);
    const fill = r < 0.75 ? 0.15 : 0;
    return [1, Math.min(1, rim + hl + fill)];
  });
  // 12 rune circle
  cellCtx(ctx, SPR.rune, (c) => {
    c.strokeStyle = '#fff'; c.shadowColor = '#fff'; c.shadowBlur = 5; c.lineWidth = 0.06;
    c.beginPath(); c.arc(0, 0, 0.8, 0, Math.PI * 2); c.stroke();
    c.lineWidth = 0.04;
    c.beginPath(); c.arc(0, 0, 0.55, 0, Math.PI * 2); c.stroke();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      c.save(); c.rotate(a);
      c.beginPath(); c.moveTo(0.6, -0.05); c.lineTo(0.75, 0); c.lineTo(0.6, 0.06); c.stroke();
      c.restore();
    }
    c.beginPath();
    for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / 3; c.lineTo(Math.cos(a) * 0.55, Math.sin(a) * 0.55); }
    c.closePath(); c.stroke();
  });
  // 13 feather
  cellCtx(ctx, SPR.feather, (c) => {
    c.fillStyle = '#fff'; c.shadowColor = '#fff'; c.shadowBlur = 2;
    c.beginPath(); c.ellipse(0, -0.05, 0.22, 0.75, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#777'; c.lineWidth = 0.04;
    c.beginPath(); c.moveTo(0, -0.8); c.lineTo(0, 0.85); c.stroke();
  });
  // 14 dot: tight pinpoint with small halo
  pix(ctx, ...at(SPR.dot), (u, v) => {
    const r2 = u * u + v * v;
    return [1, Math.min(1, Math.exp(-r2 * 90) * 1.2 + 0.25 * Math.exp(-r2 * 12)) * edge(Math.sqrt(r2))];
  });
  // 15 coin
  pix(ctx, ...at(SPR.coin), (u, v) => {
    const r = Math.sqrt(u * u + v * v);
    const a = r < 0.7 ? 1 : Math.max(0, 1 - (r - 0.7) / 0.05);
    const rim = r > 0.55 ? 1 : 0.75;
    const hl = Math.exp(-((u + 0.25) ** 2 + (v - 0.25) ** 2) * 18) * 0.5;
    return [Math.min(1, rim * 0.8 + hl), a];
  });

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 1;
  tex.needsUpdate = true;
  return tex;
}
