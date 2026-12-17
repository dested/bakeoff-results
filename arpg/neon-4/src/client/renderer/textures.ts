import * as THREE from 'three';

export interface ProceduralTextureSet {
  cobble: { map: THREE.CanvasTexture; bump: THREE.CanvasTexture };
  barrow: { map: THREE.CanvasTexture; bump: THREE.CanvasTexture };
  ossuary: { map: THREE.CanvasTexture; bump: THREE.CanvasTexture };
  bastion: { map: THREE.CanvasTexture; bump: THREE.CanvasTexture; emissive: THREE.CanvasTexture };
  stoneWall: { map: THREE.CanvasTexture; bump: THREE.CanvasTexture };
  roofSlate: THREE.CanvasTexture;
  timberWall: THREE.CanvasTexture;
  lava: THREE.CanvasTexture;
  glowSoft: THREE.CanvasTexture;
  ringDecal: THREE.CanvasTexture;
  runeCircle: THREE.CanvasTexture;
}

function makeSeededRand(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function configureTex(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1, srgb = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildCobblestone(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = b.height = size;
  const bctx = b.getContext('2d')!;

  const rand = makeSeededRand(101);
  // Damp mortar base
  ctx.fillStyle = '#252320';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#141414';
  bctx.fillRect(0, 0, size, size);

  const rows = 8;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 6 + (r % 2);
    const colW = size / cols;
    const offset = (r % 2) * (colW * 0.45);
    for (let col = -1; col <= cols; col++) {
      const x = col * colW + offset + (rand() - 0.5) * 6;
      const y = r * rowH + (rand() - 0.5) * 4;
      const w = colW - 6 - rand() * 3;
      const h = rowH - 6 - rand() * 3;
      const shade = 68 + Math.floor(rand() * 36);
      const warm = Math.floor(rand() * 14);
      ctx.fillStyle = `rgb(${shade + warm}, ${shade + Math.floor(warm * 0.6)}, ${shade - 4})`;
      bctx.fillStyle = `rgb(${155 + Math.floor(rand() * 70)},${155 + Math.floor(rand() * 70)},${155 + Math.floor(rand() * 70)})`;

      // Rounded stone slab
      const rad = 7;
      for (const targetCtx of [ctx, bctx]) {
        targetCtx.beginPath();
        targetCtx.roundRect(x + 3, y + 3, w, h, rad);
        targetCtx.fill();
      }

      // Highlight top bevel
      ctx.strokeStyle = `rgba(215, 198, 175, ${0.14 + rand() * 0.12})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x + 4, y + 4, w - 2, h - 2, rad);
      ctx.stroke();

      // Subtle moss flecks in cracks
      if (rand() < 0.28) {
        ctx.fillStyle = `rgba(58, 84, 46, ${0.28 + rand() * 0.25})`;
        ctx.beginPath();
        ctx.arc(x + 4 + rand() * w, y + 4 + rand() * h, 4 + rand() * 8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Fine surface speckle grain
  for (let i = 0; i < 2400; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const v = rand() < 0.5 ? 'rgba(0,0,0,0.16)' : 'rgba(255,245,230,0.08)';
    ctx.fillStyle = v;
    ctx.fillRect(px, py, 2, 2);
  }

  return {
    map: configureTex(c, 8, 8, true),
    bump: configureTex(b, 8, 8, false),
  };
}

function buildBarrowGround(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const b = document.createElement('canvas');
  b.width = b.height = size;
  const bctx = b.getContext('2d')!;
  const rand = makeSeededRand(202);

  // Dark mossy moorland peat
  ctx.fillStyle = '#242b23';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#606060';
  bctx.fillRect(0, 0, size, size);

  // Organic damp earth & mossy blotches
  for (let i = 0; i < 260; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 14 + rand() * 48;
    const pick = rand();
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
    if (pick < 0.45) {
      grad.addColorStop(0, 'rgba(42, 58, 36, 0.36)');
      grad.addColorStop(1, 'rgba(42, 58, 36, 0)');
    } else if (pick < 0.78) {
      grad.addColorStop(0, 'rgba(30, 26, 22, 0.42)');
      grad.addColorStop(1, 'rgba(30, 26, 22, 0)');
    } else {
      grad.addColorStop(0, 'rgba(65, 72, 56, 0.25)');
      grad.addColorStop(1, 'rgba(65, 72, 56, 0)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const bv = pick < 0.5 ? 'rgba(200,200,200,0.12)' : 'rgba(25,25,25,0.16)';
    bctx.fillStyle = bv;
    bctx.beginPath();
    bctx.arc(x, y, r * 0.7, 0, Math.PI * 2);
    bctx.fill();
  }

  // Scattered sunken stones & dead blades
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    if (rand() < 0.35) {
      const sr = 2 + rand() * 5;
      ctx.fillStyle = `rgba(92, 98, 92, ${0.35 + rand() * 0.35})`;
      ctx.beginPath();
      ctx.ellipse(x, y, sr * 1.3, sr, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
      bctx.fillStyle = '#c8c8c8';
      bctx.beginPath();
      bctx.arc(x, y, sr, 0, Math.PI * 2);
      bctx.fill();
    } else {
      ctx.strokeStyle = `rgba(74, 92, 52, ${0.22 + rand() * 0.25})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 8, y - 5 - rand() * 7);
      ctx.stroke();
    }
  }

  return {
    map: configureTex(c, 16, 12, true),
    bump: configureTex(b, 16, 12, false),
  };
}

function buildOssuaryGround(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const b = document.createElement('canvas');
  b.width = b.height = size;
  const bctx = b.getContext('2d')!;
  const rand = makeSeededRand(303);

  ctx.fillStyle = '#1a1e24';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#181818';
  bctx.fillRect(0, 0, size, size);

  const tiles = 4;
  const step = size / tiles;
  for (let gx = 0; gx < tiles; gx++) {
    for (let gy = 0; gy < tiles; gy++) {
      const x = gx * step;
      const y = gy * step;
      const s = 54 + Math.floor(rand() * 24);
      ctx.fillStyle = `rgb(${s - 4}, ${s + 2}, ${s + 10})`;
      ctx.fillRect(x + 4, y + 4, step - 8, step - 8);
      bctx.fillStyle = `rgb(${155 + Math.floor(rand() * 55)},${155 + Math.floor(rand() * 55)},${155 + Math.floor(rand() * 55)})`;
      bctx.fillRect(x + 4, y + 4, step - 8, step - 8);

      // Inner gothic tile bevel
      ctx.strokeStyle = 'rgba(130, 168, 178, 0.16)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 12, y + 12, step - 24, step - 24);

      // Cracks
      if (rand() < 0.6) {
        ctx.strokeStyle = 'rgba(12, 16, 20, 0.65)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        let cx = x + 15 + rand() * (step - 30);
        let cy = y + 15 + rand() * (step - 30);
        ctx.moveTo(cx, cy);
        for (let k = 0; k < 4; k++) {
          cx += (rand() - 0.5) * 34;
          cy += (rand() - 0.5) * 34;
          ctx.lineTo(cx, cy);
        }
        ctx.stroke();
      }
    }
  }

  // Faint eerie teal dust patches
  for (let i = 0; i < 65; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 10 + rand() * 34;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, 'rgba(65, 165, 155, 0.09)');
    g.addColorStop(1, 'rgba(65, 165, 155, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    map: configureTex(c, 16, 12, true),
    bump: configureTex(b, 16, 12, false),
  };
}

function buildBastionGround(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture; emissive: THREE.CanvasTexture } {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const b = document.createElement('canvas');
  b.width = b.height = size;
  const bctx = b.getContext('2d')!;
  const e = document.createElement('canvas');
  e.width = e.height = size;
  const ectx = e.getContext('2d')!;
  const rand = makeSeededRand(404);

  // Rich volcanic charred slate & fractured ash slabs (seamless edge-wrapped!)
  ctx.fillStyle = '#231c20';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, size, size);

  // Tileable volcanic basalt plates & ash drifts
  for (let i = 0; i < 240; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 18 + rand() * 52;
    const v = 34 + Math.floor(rand() * 28);
    const col = `rgba(${v + 8}, ${v + 1}, ${v + 4}, 0.52)`;
    const bcol = `rgba(${115 + Math.floor(rand() * 90)},${115 + Math.floor(rand() * 90)},${115 + Math.floor(rand() * 90)},0.45)`;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
        ctx.fill();
        bctx.fillStyle = bcol;
        bctx.beginPath();
        bctx.arc(x + ox, y + oy, r * 0.85, 0, Math.PI * 2);
        bctx.fill();
      }
    }
  }

  // Subtle fractured stone joints + warm deep-smoldering magma seams (subtle, realistic, not loud squiggles!)
  const drawSeam = (x1: number, y1: number, x2: number, y2: number, glow: boolean) => {
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        ctx.strokeStyle = '#120d10';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x1 + ox, y1 + oy);
        ctx.lineTo(x2 + ox, y2 + oy);
        ctx.stroke();

        bctx.strokeStyle = '#181818';
        bctx.lineWidth = 5;
        bctx.beginPath();
        bctx.moveTo(x1 + ox, y1 + oy);
        bctx.lineTo(x2 + ox, y2 + oy);
        bctx.stroke();

        if (glow) {
          ectx.strokeStyle = 'rgba(205, 58, 12, 0.45)';
          ectx.lineWidth = 6;
          ectx.beginPath();
          ectx.moveTo(x1 + ox, y1 + oy);
          ectx.lineTo(x2 + ox, y2 + oy);
          ectx.stroke();

          ectx.strokeStyle = 'rgba(255, 138, 36, 0.72)';
          ectx.lineWidth = 2;
          ectx.beginPath();
          ectx.moveTo(x1 + ox, y1 + oy);
          ectx.lineTo(x2 + ox, y2 + oy);
          ectx.stroke();
        }
      }
    }
  };

  // Seamless jagged fracture grid
  const pts: Array<[number, number]> = [];
  const n = 5;
  for (let gx = 0; gx < n; gx++) {
    for (let gy = 0; gy < n; gy++) {
      pts.push([
        ((gx + 0.2 + rand() * 0.6) / n) * size,
        ((gy + 0.2 + rand() * 0.6) / n) * size,
      ]);
    }
  }
  for (let gx = 0; gx < n; gx++) {
    for (let gy = 0; gy < n; gy++) {
      const a = pts[gx * n + gy];
      const b1 = pts[((gx + 1) % n) * n + gy];
      const b2 = pts[gx * n + ((gy + 1) % n)];
      const bx1 = gx + 1 === n ? b1[0] + size : b1[0];
      const by2 = gy + 1 === n ? b2[1] + size : b2[1];
      drawSeam(a[0], a[1], bx1, b1[1], rand() < 0.36);
      drawSeam(a[0], a[1], b2[0], by2, rand() < 0.36);
    }
  }

  return {
    map: configureTex(c, 9, 7, true),
    bump: configureTex(b, 9, 7, false),
    emissive: configureTex(e, 9, 7, true),
  };
}

function buildStoneWall(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const b = document.createElement('canvas');
  b.width = b.height = size;
  const bctx = b.getContext('2d')!;
  const rand = makeSeededRand(505);

  ctx.fillStyle = '#242322';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#181818';
  bctx.fillRect(0, 0, size, size);

  const rows = 6;
  const rh = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const cw = size / cols;
    const off = (r % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * cw + off;
      const y = r * rh;
      const shade = 74 + Math.floor(rand() * 32);
      ctx.fillStyle = `rgb(${shade + 4}, ${shade + 2}, ${shade - 2})`;
      ctx.fillRect(x + 2, y + 2, cw - 4, rh - 4);
      bctx.fillStyle = `rgb(${165 + Math.floor(rand() * 60)},${165 + Math.floor(rand() * 60)},${165 + Math.floor(rand() * 60)})`;
      bctx.fillRect(x + 2, y + 2, cw - 4, rh - 4);
      ctx.strokeStyle = 'rgba(220,210,195,0.12)';
      ctx.strokeRect(x + 3, y + 3, cw - 6, rh - 6);
    }
  }
  return {
    map: configureTex(c, 2, 1, true),
    bump: configureTex(b, 2, 1, false),
  };
}

function buildRoofSlate(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const rand = makeSeededRand(606);
  ctx.fillStyle = '#232833';
  ctx.fillRect(0, 0, size, size);
  for (let r = 0; r < 10; r++) {
    const y = (r * size) / 10;
    for (let col = 0; col < 8; col++) {
      const x = (col * size) / 8 + (r % 2) * 16;
      const v = 38 + Math.floor(rand() * 24);
      ctx.fillStyle = `rgb(${v}, ${v + 6}, ${v + 16})`;
      ctx.fillRect(x + 1, y + 1, size / 8 - 2, size / 10 - 2);
    }
  }
  return configureTex(c, 2, 2, true);
}

function buildTimberWall(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  // Warm aged plaster
  ctx.fillStyle = '#8b7b63';
  ctx.fillRect(0, 0, size, size);
  // Grime gradient at base
  const g = ctx.createLinearGradient(0, 0, 0, size);
  g.addColorStop(0, 'rgba(30,22,16,0.18)');
  g.addColorStop(0.7, 'rgba(30,22,16,0.05)');
  g.addColorStop(1, 'rgba(20,16,12,0.52)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  // Dark gothic oak beams
  ctx.fillStyle = '#332419';
  ctx.fillRect(0, 0, size, 18);
  ctx.fillRect(0, size - 22, size, 22);
  ctx.fillRect(0, size * 0.48, size, 14);
  ctx.fillRect(0, 0, 18, size);
  ctx.fillRect(size - 18, 0, 18, size);
  ctx.fillRect(size * 0.48, 0, 14, size);
  // Diagonal braces
  ctx.strokeStyle = '#332419';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(14, size * 0.5);
  ctx.lineTo(size * 0.5, 14);
  ctx.moveTo(size - 14, size * 0.5);
  ctx.lineTo(size * 0.5, 14);
  ctx.stroke();
  return configureTex(c, 1, 1, true);
}

function buildLavaTex(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const rand = makeSeededRand(707);
  ctx.fillStyle = '#751506';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 95; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 12 + rand() * 36;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    const hot = rand() < 0.45;
    g.addColorStop(0, hot ? 'rgba(255, 210, 75, 0.85)' : 'rgba(235, 78, 16, 0.72)');
    g.addColorStop(0.55, hot ? 'rgba(255, 108, 18, 0.55)' : 'rgba(130, 22, 8, 0.35)');
    g.addColorStop(1, 'rgba(60, 10, 5, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return configureTex(c, 4, 1, true);
}

function buildGlowSoft(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.65)');
  g.addColorStop(0.75, 'rgba(255,255,255,0.16)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildRingDecal(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cx, cx - 14, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cx, cx - 28, 0, Math.PI * 2);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildRuneCircle(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cx, 232, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cx, 198, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cx, 120, 0, Math.PI * 2);
  ctx.stroke();

  // Star & radial runes
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 198, cx + Math.sin(a) * 198);
    ctx.lineTo(cx + Math.cos(a) * 232, cx + Math.sin(a) * 232);
    ctx.stroke();

    // Small geometric rune glyphs between rings
    const ma = a + Math.PI / 12;
    const rx = cx + Math.cos(ma) * 215;
    const ry = cx + Math.sin(ma) * 215;
    ctx.beginPath();
    ctx.moveTo(rx - 5, ry - 6);
    ctx.lineTo(rx + 5, ry + 6);
    ctx.moveTo(rx + 5, ry - 5);
    ctx.lineTo(rx - 4, ry + 2);
    ctx.stroke();
  }

  // Hexagram lines
  ctx.lineWidth = 3;
  for (let tri = 0; tri < 2; tri++) {
    ctx.beginPath();
    for (let k = 0; k < 4; k++) {
      const a = (k / 3) * Math.PI * 2 + (tri * Math.PI) / 3;
      const px = cx + Math.cos(a) * 194;
      const py = cx + Math.sin(a) * 194;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function generateProceduralTextures(): ProceduralTextureSet {
  return {
    cobble: buildCobblestone(),
    barrow: buildBarrowGround(),
    ossuary: buildOssuaryGround(),
    bastion: buildBastionGround(),
    stoneWall: buildStoneWall(),
    roofSlate: buildRoofSlate(),
    timberWall: buildTimberWall(),
    lava: buildLavaTex(),
    glowSoft: buildGlowSoft(),
    ringDecal: buildRingDecal(),
    runeCircle: buildRuneCircle(),
  };
}
