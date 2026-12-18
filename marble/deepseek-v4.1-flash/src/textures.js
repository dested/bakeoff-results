import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function mixHex(a, b, t) {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  const r = Math.round(A[0] + (B[0] - A[0]) * t);
  const g = Math.round(A[1] + (B[1] - A[1]) * t);
  const bl = Math.round(A[2] + (B[2] - A[2]) * t);
  return `#${((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1)}`;
}

export function shade(hex, amt) {
  return amt >= 0 ? mixHex(hex, '#ffffff', amt) : mixHex(hex, '#1a0e08', -amt);
}

export function rgba(hex, a) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

function rngFrom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function starPath(ctx, cx, cy, R, r, points = 8, rot = 0) {
  ctx.beginPath();
  const n = points * 2;
  for (let i = 0; i < n; i++) {
    const a = rot + (i * Math.PI) / points;
    const rad = i % 2 === 0 ? R : r;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function diamondPath(ctx, cx, cy, rx, ry) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - ry);
  ctx.lineTo(cx + rx, cy);
  ctx.lineTo(cx, cy + ry);
  ctx.lineTo(cx - rx, cy);
  ctx.closePath();
}

function fillStroke(ctx, fill, stroke, lw = 4) {
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

function drawTileCell(ctx, ox, oy, W, H, theme, variant, seed) {
  const rnd = rngFrom(seed + variant * 977 + 13);
  const bases = theme.tileBases;
  const acc = theme.tileAccents;
  const ink = theme.tileInk;
  const combos = [
    { bg: bases[0], fg: acc[0], fg2: acc[3], motif: 0 },
    { bg: bases[1], fg: acc[2], fg2: acc[0], motif: 1 },
    { bg: bases[2], fg: acc[3], fg2: acc[1], motif: 2 },
    { bg: bases[3], fg: acc[0], fg2: acc[2], motif: 3 },
    { bg: bases[4], fg: acc[1], fg2: acc[3], motif: 4 },
    { bg: bases[5], fg: acc[0], fg2: acc[1], motif: 5 },
  ];
  const c = combos[variant % combos.length];
  ctx.save();
  ctx.translate(ox, oy);
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.clip();

  // Base glaze with warm, uneven light.
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, W, H);
  let g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, 'rgba(255,255,255,0.22)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.02)');
  g.addColorStop(0.72, 'rgba(0,0,0,0.0)');
  g.addColorStop(1, 'rgba(15,8,5,0.22)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  g = ctx.createRadialGradient(W * 0.32, H * 0.24, 10, W * 0.32, H * 0.24, W * 0.9);
  g.addColorStop(0, 'rgba(255,255,255,0.18)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const cx = W / 2;
  const cy = H / 2;
  const R = W * 0.335;

  ctx.save();
  // Inner painted border, slightly wobbly like brushwork.
  roundRect(ctx, 12, 12, W - 24, H - 24, 15);
  ctx.lineWidth = 4;
  ctx.strokeStyle = rgba(shade(c.bg, 0.45), 0.55);
  ctx.stroke();
  roundRect(ctx, 20, 20, W - 40, H - 40, 11);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = rgba(c.fg, 0.72);
  ctx.stroke();

  // Corner ornaments
  ctx.fillStyle = rgba(c.fg, 0.86);
  for (const [px, py] of [
    [30, 30],
    [W - 30, 30],
    [30, H - 30],
    [W - 30, H - 30],
  ]) {
    ctx.beginPath();
    ctx.arc(px, py, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = rgba(c.fg2, 0.8);
  for (const [px, py] of [
    [30, 30],
    [W - 30, 30],
    [30, H - 30],
    [W - 30, H - 30],
  ]) {
    ctx.beginPath();
    ctx.arc(px, py, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  if (c.motif === 0) {
    // Eight-point star, the signature zellige cut.
    starPath(ctx, cx, cy, R * 1.08, R * 0.6, 8, Math.PI / 8);
    fillStroke(ctx, c.fg, ink, 4.5);
    starPath(ctx, cx, cy, R * 0.68, R * 0.35, 8, 0);
    fillStroke(ctx, c.fg2, ink, 3.5);
    starPath(ctx, cx, cy, R * 0.3, R * 0.16, 8, Math.PI / 8);
    fillStroke(ctx, c.bg, ink, 2.5);
    for (const yy of [cy - R * 1.72, cy + R * 1.72]) {
      diamondPath(ctx, cx, yy, R * 0.3, R * 0.46);
      fillStroke(ctx, c.fg2, ink, 3);
      diamondPath(ctx, cx, yy, R * 0.12, R * 0.2);
      fillStroke(ctx, c.bg, null);
    }
    for (const s of [-1, 1]) {
      starPath(ctx, cx + s * R * 1.16, cy, R * 0.22, R * 0.1, 4, Math.PI / 4);
      fillStroke(ctx, c.fg2, ink, 2.5);
    }
  } else if (c.motif === 1) {
    // Deep lozenge with crown triangles.
    for (const [dx, dy] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * 104, cy + dy * 44);
      ctx.lineTo(cx + dx * 104, cy + dy * 180);
      ctx.lineTo(cx + dx * 46, cy + dy * 180);
      ctx.closePath();
      fillStroke(ctx, rgba(c.fg, 0.92), ink, 4);
      ctx.beginPath();
      ctx.moveTo(cx + dx * 92, cy + dy * 70);
      ctx.lineTo(cx + dx * 92, cy + dy * 160);
      ctx.lineTo(cx + dx * 62, cy + dy * 160);
      ctx.closePath();
      fillStroke(ctx, c.fg2, ink, 2.5);
    }
    diamondPath(ctx, cx, cy, 84, 138);
    fillStroke(ctx, c.fg, ink, 4.5);
    diamondPath(ctx, cx, cy, 58, 98);
    fillStroke(ctx, c.fg2, ink, 3.5);
    diamondPath(ctx, cx, cy, 28, 48);
    fillStroke(ctx, c.bg, ink, 3);
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    fillStroke(ctx, c.fg, ink, 2.5);
    for (const yy of [cy - 192, cy + 192]) {
      ctx.beginPath();
      ctx.arc(cx, yy, 12, 0, Math.PI * 2);
      fillStroke(ctx, c.fg, ink, 3);
    }
  } else if (c.motif === 2) {
    // Quatrefoil flower.
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const px = cx + Math.cos(a) * 44;
      const py = cy + Math.sin(a) * 62;
      ctx.beginPath();
      ctx.ellipse(px, py, 46, 62, a - Math.PI / 2, 0, Math.PI * 2);
      fillStroke(ctx, i % 2 === 0 ? c.fg : c.fg2, ink, 4);
      ctx.beginPath();
      ctx.ellipse(px, py, 21, 32, a - Math.PI / 2, 0, Math.PI * 2);
      fillStroke(ctx, c.bg, ink, 2.5);
    }
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    fillStroke(ctx, c.fg2, ink, 4);
    starPath(ctx, cx, cy, 23, 10, 8, 0);
    fillStroke(ctx, c.bg, ink, 2.5);
    for (const yy of [cy - 176, cy + 176]) {
      ctx.beginPath();
      ctx.moveTo(cx - 34, yy);
      ctx.quadraticCurveTo(cx, yy - 34, cx + 34, yy);
      ctx.quadraticCurveTo(cx, yy + 34, cx - 34, yy);
      ctx.closePath();
      fillStroke(ctx, c.fg, ink, 3);
    }
    // Side leaves
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + s * 92, cy, 18, 48, 0, 0, Math.PI * 2);
      fillStroke(ctx, rgba(c.fg, 0.85), ink, 3);
    }
  } else if (c.motif === 3) {
    // Woven lattice with a medallion.
    ctx.save();
    roundRect(ctx, 28, 28, W - 56, H - 56, 8);
    ctx.clip();
    ctx.fillStyle = rgba(c.fg, 0.9);
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = rgba(c.bg, 0.85);
    ctx.lineWidth = 13;
    for (let i = -H; i < W + H; i += 44) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + H * 0.62, H);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i - H * 0.62, H);
      ctx.stroke();
    }
    ctx.strokeStyle = rgba(c.fg2, 0.72);
    ctx.lineWidth = 3;
    for (let i = -H; i < W + H; i += 44) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + H * 0.62, H);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i - H * 0.62, H);
      ctx.stroke();
    }
    ctx.restore();
    roundRect(ctx, 28, 28, W - 56, H - 56, 8);
    fillStroke(ctx, null, ink, 5);
    // Medallion frame
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.25)';
    ctx.shadowBlur = 10;
    roundRect(ctx, cx - 72, cy - 118, 144, 236, 30);
    fillStroke(ctx, c.bg, ink, 5);
    ctx.restore();
    roundRect(ctx, cx - 58, cy - 102, 116, 204, 22);
    fillStroke(ctx, null, c.fg, 5);
    diamondPath(ctx, cx, cy, 44, 78);
    fillStroke(ctx, c.fg2, ink, 4);
    diamondPath(ctx, cx, cy, 22, 40);
    fillStroke(ctx, c.fg, ink, 2.5);
    ctx.beginPath();
    ctx.arc(cx, cy, 9, 0, Math.PI * 2);
    fillStroke(ctx, c.bg, ink, 2);
    for (const yy of [cy - 144, cy + 144]) {
      ctx.beginPath();
      ctx.arc(cx, yy, 11, 0, Math.PI * 2);
      fillStroke(ctx, c.bg, ink, 3);
    }
  } else if (c.motif === 4) {
    // Sunburst medallion.
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 16; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 8);
      ctx.beginPath();
      ctx.moveTo(-10, -62);
      ctx.lineTo(0, i % 2 === 0 ? -R * 1.28 : -R * 1.08);
      ctx.lineTo(10, -62);
      ctx.closePath();
      fillStroke(ctx, i % 2 === 0 ? c.fg : c.fg2, ink, 3);
      ctx.restore();
    }
    ctx.restore();
    ctx.beginPath();
    ctx.arc(cx, cy, 78, 0, Math.PI * 2);
    fillStroke(ctx, c.fg2, ink, 5);
    ctx.beginPath();
    ctx.arc(cx, cy, 58, 0, Math.PI * 2);
    fillStroke(ctx, c.fg, ink, 3.5);
    starPath(ctx, cx, cy, 42, 19, 8, 0);
    fillStroke(ctx, c.bg, ink, 3);
    ctx.beginPath();
    ctx.arc(cx, cy, 12, 0, Math.PI * 2);
    fillStroke(ctx, c.fg2, ink, 2.5);
    for (const yy of [cy - 186, cy + 186]) {
      diamondPath(ctx, cx, yy, 26, 40);
      fillStroke(ctx, c.fg, ink, 3.5);
      diamondPath(ctx, cx, yy, 11, 18);
      fillStroke(ctx, c.bg, null);
    }
  } else {
    // Zigzag bands with a small jewel at centre.
    ctx.save();
    roundRect(ctx, 28, 28, W - 56, H - 56, 10);
    ctx.clip();
    ctx.fillStyle = c.fg;
    ctx.fillRect(0, 0, W, H);
    const bands = [c.bg, c.fg2, c.bg];
    for (let b = 0; b < 3; b++) {
      ctx.beginPath();
      const y0 = 98 + b * 78;
      ctx.moveTo(0, y0);
      for (let x = 0; x <= W; x += 32) {
        ctx.lineTo(x, y0 + (Math.floor(x / 32) % 2 === 0 ? 0 : 32));
      }
      ctx.lineTo(W, y0 + 64);
      for (let x = W; x >= 0; x -= 32) {
        ctx.lineTo(x, y0 + 64 + (Math.floor(x / 32) % 2 === 0 ? 0 : 32));
      }
      ctx.closePath();
      ctx.fillStyle = bands[b % bands.length];
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.restore();
    roundRect(ctx, 28, 28, W - 56, H - 56, 10);
    fillStroke(ctx, null, ink, 5);
    // central jewel
    starPath(ctx, cx, cy, 62, 32, 8, Math.PI / 8);
    fillStroke(ctx, c.fg2, ink, 5);
    starPath(ctx, cx, cy, 36, 17, 8, 0);
    fillStroke(ctx, c.bg, ink, 3);
    ctx.beginPath();
    ctx.arc(cx, cy, 9, 0, Math.PI * 2);
    fillStroke(ctx, c.fg, ink, 2);
    for (const yy of [52, H - 52]) {
      diamondPath(ctx, cx, yy, 24, 18);
      fillStroke(ctx, c.fg2, ink, 3);
    }
  }
  ctx.restore();

  // Glaze flecks and hand-painted irregularity.
  for (let i = 0; i < 90; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    const r = rnd() * 1.6 + 0.3;
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(20,10,5,0.10)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Soft glaze sheen sweep.
  g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, 'rgba(255,255,255,0.12)');
  g.addColorStop(0.22, 'rgba(255,255,255,0.0)');
  g.addColorStop(0.8, 'rgba(255,255,255,0.0)');
  g.addColorStop(1, 'rgba(20,10,6,0.12)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Dark grout line at the true edge (quarter-round lip).
  ctx.strokeStyle = 'rgba(25,12,6,0.55)';
  ctx.lineWidth = 8;
  ctx.strokeRect(0, 0, W, H);
  ctx.restore();
}

export const TILE_ATLAS_COLS = 3;
export const TILE_ATLAS_ROWS = 2;
export const TILE_VARIANTS = 6;

export function makeTileAtlas(theme) {
  const W = 256;
  const H = 512;
  const c = makeCanvas(W * TILE_ATLAS_COLS, H * TILE_ATLAS_ROWS);
  const ctx = c.getContext('2d');
  ctx.fillStyle = theme.tileBases[0];
  ctx.fillRect(0, 0, c.width, c.height);
  for (let v = 0; v < TILE_VARIANTS; v++) {
    const col = v % TILE_ATLAS_COLS;
    const row = Math.floor(v / TILE_ATLAS_COLS);
    drawTileCell(ctx, col * W, row * H, W, H, theme, v, 91 + v * 311);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function makeMarbleTexture() {
  const W = 1024;
  const H = 512;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f4e8d2';
  ctx.fillRect(0, 0, W, H);
  const rnd = rngFrom(20260617);

  // Soft cloudy base washes
  for (let i = 0; i < 26; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    const rx = 80 + rnd() * 180;
    const ry = 30 + rnd() * 80;
    const g = ctx.createRadialGradient(x, y, 2, x, y, rx);
    const col = ['#fff6e5', '#e9d6b8', '#d8c3a6', '#f7ecd8'][Math.floor(rnd() * 4)];
    g.addColorStop(0, rgba(col, 0.5));
    g.addColorStop(1, rgba(col, 0));
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.translate(-x, -y);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const band = (color, y0, width, amp, freq, phase, alpha) => {
    ctx.beginPath();
    const yAt = (x) => {
      const a = (x / W) * Math.PI * 2;
      return (
        y0 +
        amp * Math.sin(a * freq + phase) +
        amp * 0.42 * Math.sin(a * freq * 2 + phase * 1.7 + 0.6) +
        amp * 0.18 * Math.sin(a * freq * 3 + phase * 0.3)
      );
    };
    for (let x = -8; x <= W + 8; x += 6) {
      const y = yAt(x);
      if (x === -8) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = rgba(color, alpha);
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.stroke();
    // Second pass for a little painterly edge
    ctx.strokeStyle = rgba(color, alpha * 0.6);
    ctx.lineWidth = width * 0.55;
    ctx.stroke();
  };

  // Main carnelian & lapis rivers (all periodic across the seam)
  band('#c65a36', 120, 64, 36, 2, 0.4, 0.82);
  band('#1d7f86', 355, 74, 42, 1, 2.2, 0.8);
  band('#264b86', 232, 34, 46, 2, 1.3, 0.8);
  band('#e2a43c', 432, 32, 28, 3, 0.2, 0.84);
  band('#f8edd7', 300, 34, 38, 2, 0.2, 0.72);
  band('#8e3c2a', 64, 20, 24, 3, 1.9, 0.68);
  band('#e7b56d', 186, 22, 30, 2, 2.5, 0.8);
  band('#2a6a72', 468, 26, 20, 2, 1.1, 0.72);
  band('#b9503a', 282, 14, 32, 3, 2.8, 0.75);
  band('#1d3f74', 96, 12, 22, 4, 0.7, 0.72);
  band('#fff7e8', 228, 12, 36, 3, 1.2, 0.8);
  band('#e8aa3e', 332, 10, 30, 4, 0.9, 0.85);
  band('#7e3324', 408, 10, 26, 3, 2.2, 0.7);

  // Fine gold veins
  for (let i = 0; i < 9; i++) {
    const y0 = rnd() * H;
    const freq = 1 + Math.floor(rnd() * 3);
    const phase = rnd() * 6.28;
    const amp = 18 + rnd() * 36;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 5) {
      const a = (x / W) * Math.PI * 2;
      const y = y0 + amp * Math.sin(a * freq + phase) + 8 * Math.sin(a * 7 + phase * 2);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(255,244,214,0.75)' : 'rgba(110,58,28,0.42)';
    ctx.lineWidth = 1.6 + rnd() * 1.8;
    ctx.stroke();
  }

  // Mineral flecks
  for (let i = 0; i < 520; i++) {
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,250,235,0.35)' : 'rgba(70,40,22,0.22)';
    ctx.beginPath();
    ctx.arc(rnd() * W, rnd() * H, rnd() * 1.8 + 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  return tex;
}

export function makeGlowTexture(size = 128) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.7)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.18)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function makeRingTexture(size = 256) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const m = size / 2;
  ctx.clearRect(0, 0, size, size);
  // Soft outer ring
  const g = ctx.createRadialGradient(m, m, size * 0.27, m, m, size * 0.47);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.62, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(m, m, size * 0.47, 0, Math.PI * 2);
  ctx.fill();
  // Crisp thin inner line
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(m, m, size * 0.34, 0, Math.PI * 2);
  ctx.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function makePuffTexture(size = 64) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

export function makeStarTexture(size = 128) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const m = size / 2;
  ctx.translate(m, m);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, m);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.18, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.1)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, m, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 4);
    ctx.beginPath();
    ctx.moveTo(-m * (i % 2 === 0 ? 0.07 : 0.025), 0);
    ctx.lineTo(0, -m * (i % 2 === 0 ? 0.96 : 0.55));
    ctx.lineTo(m * (i % 2 === 0 ? 0.07 : 0.025), 0);
    ctx.lineTo(0, m * (i % 2 === 0 ? 0.96 : 0.55));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function makeFabricTexture(fabric) {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const n = fabric.length;
  const stripes = 8;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = fabric[i % n];
    ctx.fillRect((i * 256) / stripes, 0, 256 / stripes + 1, 256);
  }
  // Woven texture
  ctx.globalAlpha = 0.12;
  ctx.strokeStyle = '#2a160c';
  ctx.lineWidth = 1;
  for (let y = 0; y < 256; y += 5) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  for (let x = 0; x < 256; x += 7) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Darker hem
  ctx.fillStyle = 'rgba(30,15,8,0.3)';
  ctx.fillRect(0, 0, 256, 10);
  ctx.fillRect(0, 246, 256, 10);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function makeEnvTexture() {
  const W = 512;
  const H = 256;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.52);
  sky.addColorStop(0, '#5e9fd0');
  sky.addColorStop(0.55, '#a9d3e6');
  sky.addColorStop(1, '#ffe9c4');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H * 0.52);
  const sea = ctx.createLinearGradient(0, H * 0.52, 0, H);
  sea.addColorStop(0, '#f4d7ae');
  sea.addColorStop(0.25, '#4fb7b6');
  sea.addColorStop(1, '#0c586b');
  ctx.fillStyle = sea;
  ctx.fillRect(0, H * 0.52, W, H * 0.48);
  // Sun blob
  const sx = W * 0.28;
  const sy = H * 0.26;
  const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, 95);
  g.addColorStop(0, 'rgba(255,250,232,1)');
  g.addColorStop(0.18, 'rgba(255,235,190,0.95)');
  g.addColorStop(0.5, 'rgba(255,205,140,0.36)');
  g.addColorStop(1, 'rgba(255,190,120,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Warm opposite bounce
  const g2 = ctx.createRadialGradient(W * 0.84, H * 0.4, 4, W * 0.84, H * 0.4, 120);
  g2.addColorStop(0, 'rgba(255,180,110,0.55)');
  g2.addColorStop(1, 'rgba(255,160,90,0)');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, W, H);
  // Teal bounce from the water
  const g3 = ctx.createRadialGradient(W * 0.5, H * 0.86, 10, W * 0.5, H * 0.86, 200);
  g3.addColorStop(0, 'rgba(70,210,200,0.65)');
  g3.addColorStop(1, 'rgba(40,160,170,0)');
  ctx.fillStyle = g3;
  ctx.fillRect(0, 0, W, H);
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
