// Perfect-maze generation (recursive backtracker -> spanning tree, unique paths),
// layout into wall rectangles, pretty background rendering, and sim collision mask.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const N = 1, S = 2, E = 4, W = 8;

export function genMaze(cols, rows, seed) {
  const rnd = mulberry32(seed);
  const visited = new Uint8Array(cols * rows);
  const walls = new Uint8Array(cols * rows).fill(N | S | E | W);
  const stack = [[0, 0]];
  visited[0] = 1;
  while (stack.length) {
    const [c, r] = stack[stack.length - 1];
    const opts = [];
    if (r > 0 && !visited[c + (r - 1) * cols]) opts.push([c, r - 1, N, S]);
    if (r < rows - 1 && !visited[c + (r + 1) * cols]) opts.push([c, r + 1, S, N]);
    if (c > 0 && !visited[c - 1 + r * cols]) opts.push([c - 1, r, W, E]);
    if (c < cols - 1 && !visited[c + 1 + r * cols]) opts.push([c + 1, r, E, W]);
    if (!opts.length) { stack.pop(); continue; }
    const [nc, nr, d1, d2] = opts[(rnd() * opts.length) | 0];
    walls[c + r * cols] &= ~d1;
    walls[nc + nr * cols] &= ~d2;
    visited[nc + nr * cols] = 1;
    stack.push([nc, nr]);
  }
  // entrance: gap in the top border above a random-ish column; exit: bottom row.
  const entranceC = Math.max(1, Math.min(cols - 2, (cols >> 1) + ((seed % 5) - 2)));
  let exitC = (seed * 2654435761 >>> 0) % cols;
  if (exitC === entranceC) exitC = (exitC + 3) % cols;
  walls[exitC + (rows - 1) * cols] &= ~S; // open exit in bottom wall of maze
  return { cols, rows, walls, entranceC, exitC, seed };
}

// Layout the maze inside a W x H canvas (world coords, y down).
// Returns wall rects, entrance gap, exit gap, key geometry.
export function computeLayout(maze, W, H) {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const marginX = clamp(W * 0.035, 24, 60);
  const top = clamp(H * 0.105, 44, 130);
  const bottom = clamp(H * 0.085, 36, 110);
  const exitStrip = clamp(H * 0.065, 30, 70);
  const ax = marginX, ay = top, aw = W - marginX * 2, ah = H - top - bottom;
  const cw = aw / maze.cols, ch = ah / maze.rows;
  const t = Math.max(8, Math.min(cw, ch) * 0.18);

  const rects = [];
  const { cols, rows, walls } = maze;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const w = walls[c + r * cols];
      const x = ax + c * cw, y = ay + r * ch;
      if (r === 0 && (w & N)) { /* top border covers this */ }
      else if (w & N) rects.push([x, y - t / 2, cw, t]);
      if (w & S) rects.push([x, y + ch - t / 2, cw, t]);
      if (w & W) rects.push([x - t / 2, y, t, ch]);
      if (w & E) rects.push([x + cw - t / 2, y, t, ch]);
    }
  }
  // Outer border of the whole playfield, with the entrance gap in the top.
  const gx = ax + (maze.entranceC + 0.5) * cw; // entrance gap center x
  const gapW = cw * 0.9;
  const borderT = t;
  const yTop = ay - t / 2;
  const bx = ax - t; // outer border overlaps the maze's outer walls (no side channels)
  rects.push([bx, yTop, Math.max(0, gx - gapW / 2 - bx), borderT]);            // top-left of gap
  rects.push([gx + gapW / 2, yTop, Math.max(0, W - bx - (gx + gapW / 2)), borderT]); // top-right of gap
  rects.push([bx, 0, 2 * borderT, H - exitStrip]);                              // left
  rects.push([W - bx - 2 * borderT, 0, 2 * borderT, H - exitStrip]);            // right

  const ex = ax + (maze.exitC + 0.5) * cw; // exit gap center x
  const mazeBottom = ay + rows * ch;
  return {
    rects, t, cw, ch,
    ax, ay, aw, ah,
    entranceX: gx, entranceGapW: gapW,
    exitX: ex, exitGapW: cw * 0.9,
    mazeBottom, exitStrip,
    drainY: H - exitStrip,
  };
}

// Pretty static background: dark scene, beveled walls, spout, drain, vignette.
export function renderBackground(W, H, maze, layout) {
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const rnd = mulberry32(maze.seed ^ 0x9e3779b9);

  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#101a33');
  g.addColorStop(0.55, '#0a1226');
  g.addColorStop(1, '#060a17');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // soft center light
  const rg = ctx.createRadialGradient(W / 2, H * 0.42, 60, W / 2, H * 0.42, H * 0.9);
  rg.addColorStop(0, 'rgba(70,110,190,0.16)');
  rg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, W, H);

  // drain glow at the bottom
  const dg = ctx.createLinearGradient(0, layout.drainY, 0, H);
  dg.addColorStop(0, 'rgba(40,140,220,0)');
  dg.addColorStop(1, 'rgba(60,170,255,0.20)');
  ctx.fillStyle = dg;
  ctx.fillRect(0, layout.drainY, W, H - layout.drainY);

  // walls: shadowed block + bevels
  const { rects, t } = layout;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 7;
  for (const [x, y, w, h] of rects) {
    const wg = ctx.createLinearGradient(x, y, x, y + h);
    wg.addColorStop(0, '#46587f');
    wg.addColorStop(0.5, '#33415f');
    wg.addColorStop(1, '#222c46');
    ctx.fillStyle = wg;
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();
  for (const [x, y, w, h] of rects) {
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x, y, w, Math.min(2, h));
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.fillRect(x, y + h - Math.min(3, h), w, Math.min(3, h));
    ctx.fillStyle = 'rgba(120,160,255,0.10)';
    ctx.fillRect(x, y + Math.min(2, h), w, Math.max(1, h * 0.16));
  }

  // spout funnel above the entrance gap
  const gx = layout.entranceX, gapW = layout.entranceGapW, top = layout.ay;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  const sg = ctx.createLinearGradient(gx - gapW, 0, gx + gapW, 0);
  sg.addColorStop(0, '#5f7099');
  sg.addColorStop(0.5, '#a9bcd9');
  sg.addColorStop(1, '#54648a');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.moveTo(gx - gapW * 1.9, -10);
  ctx.lineTo(gx + gapW * 1.9, -10);
  ctx.lineTo(gx + gapW * 0.62, top - 2);
  ctx.lineTo(gx - gapW * 0.62, top - 2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(gx - gapW * 1.9, 2);
  ctx.lineTo(gx + gapW * 1.9, 2);
  ctx.stroke();

  // drain grate at the exit gap
  const ex = layout.exitX, ew = layout.exitGapW, mb = layout.mazeBottom;
  const eg = ctx.createLinearGradient(0, mb, 0, H);
  eg.addColorStop(0, 'rgba(120,210,255,0.55)');
  eg.addColorStop(1, 'rgba(40,120,220,0.05)');
  ctx.fillStyle = eg;
  ctx.fillRect(ex - ew / 2, mb - 2, ew, H - mb + 2);
  ctx.fillStyle = 'rgba(10,16,30,0.85)';
  const grateY = H - layout.exitStrip * 0.45;
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(8, grateY + i * ((H - grateY) / 6), W - 16, 3);
  }

  // noise
  ctx.fillStyle = 'rgba(255,255,255,0.028)';
  for (let i = 0; i < 2200; i++) {
    ctx.fillRect(rnd() * W, rnd() * H, 1.5, 1.5);
  }

  // vignette
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);

  return cv;
}

// Collision mask at sim resolution. Returns Uint8Array (SW*SH), 255 = solid.
export function buildMask(rects, SW, SH, W, H) {
  const cv = document.createElement('canvas');
  cv.width = SW; cv.height = SH;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, SW, SH);
  ctx.fillStyle = '#fff';
  const sx = SW / W, sy = SH / H;
  for (const [x, y, w, h] of rects) {
    ctx.fillRect(x * sx - 0.5, y * sy - 0.5, w * sx + 1, h * sy + 1);
  }
  const data = ctx.getImageData(0, 0, SW, SH).data;
  const out = new Uint8Array(SW * SH);
  for (let i = 0; i < SW * SH; i++) out[i] = data[i * 4];
  return out;
}
