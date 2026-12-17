// Canvas renderer for the ant simulation.
//
// Everything is drawn in world units and mapped to the canvas with a single
// scale factor, so the picture stays sharp at any window size.

import { COL, ST } from '../sim/ants.js';

const FLOOR = '#241d14';
const FLOOR_2 = '#15110b';
const WALL = '#564734';
const WALL_TOP = '#6d5839';
const WALL_EDGE = '#241d13';
const LOAD_FILL = '#d9c69d';
const LOAD_FILL_2 = '#c2ab80';
const LOAD_EDGE = '#7b6743';
const NEST = '#ffb347';
const NEST_DIM = '#c97a1e';

export function createRenderer(canvas, cfg, opts = {}) {
  const ctx = canvas.getContext('2d', { alpha: false });
  let W = 0;
  let H = 0;
  let dpr = 1;
  const fixed = opts.fixed || null;

  const cam = { x: 0, y: 0, zoom: 1, tx: 0, ty: 0, tzoom: 1 };
  let scale = 100;
  let camReady = false;

  function resize() {
    if (fixed) {
      dpr = 1;
      W = fixed.w;
      H = fixed.h;
    } else {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = Math.max(1, Math.round(canvas.clientWidth * dpr));
      H = Math.max(1, Math.round(canvas.clientHeight * dpr));
    }
    canvas.width = W;
    canvas.height = H;
    computeScale();
    if (!camReady) fitRoom();
  }

  // How many pixels one world unit is.
  function computeScale() {
    const r = cfg.room;
    const w = r.maxX - r.minX;
    const h = r.maxY - r.minY;
    scale = Math.min(W / (w + 0.6), H / (h + 0.6));
    if (!Number.isFinite(scale) || scale <= 0) scale = 1;
  }

  // Fit the whole room, leaving a margin.
  function fitRoom() {
    computeScale();
    const r = cfg.room;
    cam.zoom = 1;
    cam.x = (r.minX + r.maxX) / 2;
    cam.y = (r.minY + r.maxY) / 2;
    cam.tx = cam.x;
    cam.ty = cam.y;
    cam.tzoom = 1;
    camReady = true;
  }

  function sx(x) { return (x - cam.x) * scale * cam.zoom + W / 2; }
  function sy(y) { return (y - cam.y) * scale * cam.zoom + H / 2; }
  function sl(v) { return v * scale * cam.zoom; }

  // The world is drawn with +y up, the canvas has +y down.
  function pathPoly(pts) {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (i === 0) ctx.moveTo(sx(p.x), sy(p.y));
      else ctx.lineTo(sx(p.x), sy(p.y));
    }
    ctx.closePath();
  }

  // The floor wash is expensive to paint, so it is painted once into an
  // offscreen canvas and blitted afterwards.
  let bg = null;
  let vig = null;
  function buildBackgrounds() {
    bg = document.createElement('canvas');
    bg.width = W;
    bg.height = H;
    const b = bg.getContext('2d');
    const g = b.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.72);
    g.addColorStop(0, FLOOR);
    g.addColorStop(1, FLOOR_2);
    b.fillStyle = g;
    b.fillRect(0, 0, W, H);

    vig = document.createElement('canvas');
    vig.width = W;
    vig.height = H;
    const v = vig.getContext('2d');
    const vg = v.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.78);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.45)');
    v.fillStyle = vg;
    v.fillRect(0, 0, W, H);
  }

  function drawFloor() {
    if (!bg || bg.width !== W || bg.height !== H) buildBackgrounds();
    ctx.drawImage(bg, 0, 0);

    // faint floor grain
    ctx.save();
    ctx.strokeStyle = 'rgba(255,225,170,0.035)';
    ctx.lineWidth = 1;
    const step = 1;
    const x0 = Math.floor((cam.x - W / 2 / (scale * cam.zoom)) / step) * step;
    const x1 = cam.x + W / 2 / (scale * cam.zoom);
    const y0 = Math.floor((cam.y - H / 2 / (scale * cam.zoom)) / step) * step;
    const y1 = cam.y + H / 2 / (scale * cam.zoom);
    if (Number.isFinite(x0) && Number.isFinite(x1) && Number.isFinite(y0) && Number.isFinite(y1)) {
      ctx.beginPath();
      for (let x = x0; x <= x1; x += step) {
        ctx.moveTo(sx(x), 0); ctx.lineTo(sx(x), H);
      }
      for (let y = y0; y <= y1; y += step) {
        ctx.moveTo(0, sy(y)); ctx.lineTo(W, sy(y));
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawWalls(world) {
    for (const w of world.walls) {
      if (w.kind === 'room') continue;
      const x0 = sx(w.cx - w.hx);
      const x1 = sx(w.cx + w.hx);
      const y0 = sy(w.cy - w.hy);
      const y1 = sy(w.cy + w.hy);
      // shadow the wall casts on the floor
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(x1, y0, sl(0.16), y1 - y0);
      const g = ctx.createLinearGradient(x0, 0, x1, 0);
      g.addColorStop(0, WALL);
      g.addColorStop(0.35, WALL_TOP);
      g.addColorStop(1, '#3b3022');
      ctx.fillStyle = g;
      ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      // stone speckle
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      const h = (w.cy - w.hy) * 2;
      for (let i = 0; i < 26; i++) {
        const yy = sy(w.cy - w.hy + (i * 0.37) % h);
        const ww = sl(0.03 + ((i * 7) % 5) * 0.012);
        ctx.fillRect(x0 + sl(0.04) + ((i * 13) % 3) * sl(0.07), yy, ww, sl(0.05));
      }
      ctx.strokeStyle = WALL_EDGE;
      ctx.lineWidth = Math.max(1, sl(0.025));
      ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
    }
    // Room boundary
    const r = cfg.room;
    ctx.strokeStyle = 'rgba(120,95,60,0.5)';
    ctx.lineWidth = Math.max(1, sl(0.05));
    ctx.strokeRect(sx(r.minX), sy(r.minY), sl(r.maxX - r.minX), sl(r.maxY - r.minY));
  }

  function drawGaps(world) {
    // Mark the slit in each wall so it reads as a way through.
    for (const ws of world.wallState) {
      const w = ws.cfg;
      const g0 = w.gapY - w.gapW / 2;
      const g1 = w.gapY + w.gapW / 2;
      const x = w.x;
      ctx.strokeStyle = 'rgba(255,190,110,0.85)';
      ctx.lineWidth = Math.max(1.5, sl(0.035));
      ctx.beginPath();
      ctx.moveTo(sx(x - w.th / 2), sy(g0));
      ctx.lineTo(sx(x - w.th / 2), sy(g1));
      ctx.moveTo(sx(x + w.th / 2), sy(g0));
      ctx.lineTo(sx(x + w.th / 2), sy(g1));
      ctx.stroke();
      // a faint shaft of light through the opening
      const gg = ctx.createLinearGradient(sx(x - w.th), 0, sx(x + w.th), 0);
      gg.addColorStop(0, 'rgba(255,190,110,0)');
      gg.addColorStop(0.5, 'rgba(255,200,130,0.22)');
      gg.addColorStop(1, 'rgba(255,190,110,0)');
      ctx.fillStyle = gg;
      ctx.fillRect(sx(x - w.th / 2), sy(g1), sl(w.th), sl(g0 - g1));
      // warm light spilling onto the floor on both sides of the slit
      for (const dir of [-1, 1]) {
        const lg = ctx.createRadialGradient(sx(x + dir * w.th * 0.5), sy((g0 + g1) / 2), 0,
          sx(x + dir * w.th * 0.5), sy((g0 + g1) / 2), sl(0.9));
        lg.addColorStop(0, 'rgba(255,180,90,0.13)');
        lg.addColorStop(1, 'rgba(255,170,80,0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(sx(x + dir * w.th * 0.5), sy((g0 + g1) / 2), sl(0.6), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawNest(world) {
    const n = world.nest;
    const x = sx(n.x);
    const y = sy(n.y);
    const r = sl(0.42);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.6);
    g.addColorStop(0, 'rgba(255,179,71,0.55)');
    g.addColorStop(0.45, 'rgba(255,150,60,0.16)');
    g.addColorStop(1, 'rgba(255,140,50,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(20,14,8,0.92)';
    ctx.beginPath();
    ctx.ellipse(x, y, r * 0.72, r * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = NEST;
    ctx.lineWidth = Math.max(1, sl(0.03));
    ctx.stroke();
  }

  function drawLoad(world) {
    const b = world.body;
    ctx.save();
    ctx.translate(sx(b.x), sy(b.y));
    ctx.rotate(-b.a);
    const s = scale * cam.zoom;
    for (const p of b.parts) {
      const hw = sl(p.hx);
      const hh = sl(p.hy);
      const px = -sl(p.cx);
      const py = sl(p.cy);
      const g = ctx.createLinearGradient(0, py - hh, 0, py + hh);
      g.addColorStop(0, LOAD_FILL);
      g.addColorStop(1, LOAD_FILL_2);
      ctx.fillStyle = g;
      ctx.fillRect(px - hw, py - hh, hw * 2, hh * 2);
      ctx.strokeStyle = LOAD_EDGE;
      ctx.lineWidth = Math.max(1, sl(0.018));
      ctx.strokeRect(px - hw, py - hh, hw * 2, hh * 2);
    }
    // grain
    ctx.strokeStyle = 'rgba(110,90,60,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const p of b.parts) {
      const px = -sl(p.cx);
      const py = sl(p.cy);
      ctx.moveTo(px - sl(p.hx) + 1, py);
      ctx.lineTo(px + sl(p.hx) - 1, py);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawAnt(ant, t, intro) {
    const x = sx(ant.x);
    const y = sy(ant.y);
    const col = COL[ant.state] || '#ccc';
    const ang = Math.atan2(-ant.hy, ant.hx);
    const len = Math.max(3.6, sl(0.105));
    const wid = Math.max(1.9, sl(0.042));

    if (intro && ant.grip) {
      // the haul direction: the line this ant is trying to pull along
      const l = Math.max(4, sl(0.28) * (0.4 + ant.pull / 0.055));
      ctx.strokeStyle = 'rgba(255,220,140,0.75)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + ant.dx * l, y - ant.dy * l);
      ctx.stroke();
      // the grip point it is holding
      const g = ant.world.body.toWorld(ant.grip.lx, ant.grip.ly);
      ctx.fillStyle = 'rgba(255,240,200,0.9)';
      ctx.beginPath();
      ctx.arc(sx(g.x), sy(g.y), Math.max(1.4, sl(0.02)), 0, Math.PI * 2);
      ctx.fill();
    }

    // legs
    ctx.strokeStyle = 'rgba(30,22,14,0.75)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const ph = t * 9 + i * 2.1 + ant.id;
      const fx = Math.cos(ang + Math.PI / 2) * wid * 1.5;
      const fy = Math.sin(ang + Math.PI / 2) * wid * 1.5;
      const bx = Math.cos(ang - Math.PI / 2) * wid * 1.5;
      const by = Math.sin(ang - Math.PI / 2) * wid * 1.5;
      const k = Math.sin(ph) * wid * 0.9;
      ctx.moveTo(x + fx * 0.4, y + fy * 0.4);
      ctx.lineTo(x + fx * 1.5 + k, y + fy * 1.5);
      ctx.moveTo(x + bx * 0.4, y + by * 0.4);
      ctx.lineTo(x + bx * 1.5 - k, y + by * 1.5);
    }
    ctx.stroke();

    // a soft halo so a colony of ants reads as a crowd
    ctx.fillStyle = 'rgba(255,190,90,0.13)';
    ctx.beginPath();
    ctx.arc(x, y, len * 1.25, 0, Math.PI * 2);
    ctx.fill();

    // body
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(0, 0, len * 0.62, wid * 0.95, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(20,14,8,0.85)';
    ctx.beginPath();
    ctx.ellipse(len * 0.34, 0, len * 0.26, wid * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawAnts(world, t, intro) {
    for (const a of world.ants) drawAnt(a, t, intro);
  }

  function drawScent(world) {
    // a faint trace of the scent field, so it is obvious the ants are
    // following something that is not the map
    ctx.save();
    ctx.globalAlpha = 0.10;
    for (let i = 1; i <= 16; i++) {
      const r = i * 0.55;
      const d = Math.hypot(world.nest.x, world.nest.y);
      ctx.strokeStyle = '#ffb347';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(sx(world.nest.x), sy(world.nest.y), sl(r), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function updateCamera(world, dt, film) {
    if (!film) return;
    const b = world.body;
    const tx = b.x * 0.72 + world.nest.x * 0.28;
    const ty = b.y * 0.72 + world.nest.y * 0.28;
    const k = 1 - Math.pow(0.001, dt);
    cam.tx += (tx - cam.tx) * k;
    cam.ty += (ty - cam.ty) * k;
    cam.tzoom = 1.5;
    cam.x += (cam.tx - cam.x) * k;
    cam.y += (cam.ty - cam.y) * k;
    cam.zoom += (cam.tzoom - cam.zoom) * k;
  }

  function draw(world, opts) {
    const t = opts.time;
    const intro = opts.introspect;
    const film = opts.film;
    drawFloor();
    if (intro) drawScent(world);
    drawWalls(world);
    drawGaps(world);
    drawNest(world);
    drawLoad(world);
    drawAnts(world, t, intro);
    // vignette
    if (vig) ctx.drawImage(vig, 0, 0);
    if (film) {
      // letterbox bars for the movie
      const bar = Math.round(H * 0.055);
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, bar);
      ctx.fillRect(0, H - bar, W, bar);
    }
  }

  return {
    ctx,
    resize,
    fitRoom,
    draw,
    updateCamera,
    get scale() { return scale; },
    get camera() { return cam; },
    worldToScreen: (x, y) => ({ x: sx(x), y: sy(y) }),
    screenToWorld: (x, y) => ({
      x: (x - W / 2) / (scale * cam.zoom) + cam.x,
      y: -(y - H / 2) / (scale * cam.zoom) + cam.y,
    }),
  };
}
