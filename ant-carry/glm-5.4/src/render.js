// render.js — Canvas 2D drawing of the room, the load, the ants and the intent overlay.
import { M_WALK, M_SCENT, M_CONFORM, M_RANDOM, M_HOLD, DEG } from './sim.js';

export const MODE_COLOR = { [M_SCENT]: '#ffb347', [M_CONFORM]: '#4fd8ff', [M_RANDOM]: '#ff6ad5', [M_HOLD]: '#bdbdbd' };
export const MODE_NAME = { [M_SCENT]: 'pulling toward the scent', [M_CONFORM]: 'following the motion', [M_RANDOM]: 'trying a direction', [M_HOLD]: 'holding on' };

function rng(seed) { let t = seed >>> 0 || 1; return () => { t += 0x6D2B79F5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d');
    this.zoom = 1; this.vcx = 24 + 2.5; this.vcy = 13.5; this.follow = false;
    this.mouse = null; this.tool = 'add';
    this.grain = null;
    this.resize();
  }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = window.innerWidth, h = window.innerHeight;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
    this.dpr = dpr; this.w = w; this.h = h;
    // world -> screen: fit the 48x27 room into the window with a small margin
    const margin = 0.5, extra = 4.6 + 0.45; // the nest pocket sticks out on the right
    this.fit = Math.min(w / (48 + extra + margin * 2), h / (27 + margin * 2));
    this.buildFloor();
  }
  // view transform in css pixels
  viewTransform() {
    const s = this.fit * this.zoom;
    let cx = this.vcx, cy = this.vcy;
    const hw = this.w / 2 / s, hh = this.h / 2 / s;
    if (hw * 2 >= 49 + 5) cx = 24 + 2.5; else cx = Math.max(hw - 0.5, Math.min(48.5 + 5 - hw, cx));
    if (hh * 2 >= 28) cy = 13.5; else cy = Math.max(hh - 0.5, Math.min(27.5 - hh, cy));
    return { s, ox: this.w / 2 - cx * s, oy: this.h / 2 - cy * s };
  }
  toWorld(px, py) { const v = this.viewTransform(); return { x: (px - v.ox) / v.s, y: (py - v.oy) / v.s }; }

  buildFloor() {
    const w = this.canvas.width, h = this.canvas.height;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    const r = rng(77);
    const img = g.createImageData(w, h), d = img.data;
    for (let i = 0; i < d.length; i += 4) { const n = (r() + r() + r() - 1.5) * 14; d[i] = 214 + n; d[i + 1] = 196 + n; d[i + 2] = 160 + n; d[i + 3] = 255; }
    g.putImageData(img, 0, 0);
    // soft blotches
    for (let i = 0; i < 260; i++) {
      const x = r() * w, y = r() * h, rad = (0.4 + r() * 2.2) * this.fit, dark = r() < 0.5;
      const grd = g.createRadialGradient(x, y, 0, x, y, rad);
      grd.addColorStop(0, dark ? 'rgba(120,95,60,0.07)' : 'rgba(255,245,225,0.08)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // faint speckles like sand grains
    g.fillStyle = 'rgba(90,70,40,0.18)';
    for (let i = 0; i < 9000; i++) { g.fillRect(r() * w, r() * h, 1, 1); }
    // vignette
    const vg = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
    vg.addColorStop(0, 'rgba(60,40,20,0)'); vg.addColorStop(1, 'rgba(60,40,20,0.22)');
    g.fillStyle = vg; g.fillRect(0, 0, w, h);
    this.grain = c;
    // the load's grain texture (in load cm, drawn at 40px/cm then scaled)
    const t = document.createElement('canvas'); t.width = 240; t.height = 240;
    const tg = t.getContext('2d');
    const r2 = rng(5);
    tg.strokeStyle = 'rgba(255,205,150,0.13)'; tg.lineWidth = 1;
    for (let i = 0; i < 40; i++) { tg.beginPath(); const y = r2() * 240; tg.moveTo(0, y); tg.bezierCurveTo(80, y + (r2() - 0.5) * 10, 160, y + (r2() - 0.5) * 10, 240, y + (r2() - 0.5) * 6); tg.stroke(); }
    tg.strokeStyle = 'rgba(30,12,0,0.12)';
    for (let i = 0; i < 30; i++) { tg.beginPath(); const y = r2() * 240; tg.moveTo(0, y); tg.bezierCurveTo(80, y + (r2() - 0.5) * 12, 160, y + (r2() - 0.5) * 12, 240, y + (r2() - 0.5) * 6); tg.stroke(); }
    this.grainTex = t;
  }

  draw(col, opts, now) {
    const ctx = this.ctx, dpr = this.dpr;
    const { s, ox, oy } = this.viewTransform();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#2a2622'; ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(s * dpr, 0, 0, s * dpr, ox * dpr, oy * dpr);
    // floor with scent glow toward the nest
    ctx.drawImage(this.grain, -ox / s * 1, -oy / s * 1, this.w / s, this.h / s);
    ctx.save();
    ctx.beginPath(); ctx.rect(-0.6, -0.6, 49.2 + col.cfg.nestD, 28.2); ctx.clip();
    const nest = col.nest;
    const sg = ctx.createRadialGradient(nest.x + 1, nest.y, 0, nest.x + 1, nest.y, 60);
    sg.addColorStop(0, opts.scent ? 'rgba(255,170,60,0.34)' : 'rgba(255,170,60,0.12)'); sg.addColorStop(0.35, opts.scent ? 'rgba(255,170,60,0.12)' : 'rgba(255,170,60,0.04)'); sg.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = sg; ctx.fillRect(-1, -1, 50, 29);
    // trail
    if (opts.trail && col.trail.length > 4) {
      const n = col.trail.length / 2;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (let i = 1; i < n; i++) {
        const a = i / n; ctx.strokeStyle = `rgba(70,40,25,${0.05 + 0.3 * a * a})`; ctx.lineWidth = 0.05 + 0.06 * a;
        ctx.beginPath(); ctx.moveTo(col.trail[(i - 1) * 2], col.trail[(i - 1) * 2 + 1]); ctx.lineTo(col.trail[i * 2], col.trail[i * 2 + 1]); ctx.stroke();
      }
    }
    this.drawWalls(ctx, col, s);
    this.drawNest(ctx, col);
    this.drawLoad(ctx, col, s);
    this.drawAnts(ctx, col, opts, now, s);
    // contact flashes
    for (const h of col.hits) {
      const age = col.time - h.t; if (age < 0 || age > 0.5) continue;
      const a = (1 - age / 0.5) * Math.min(1, h.v / 2) * 0.7;
      const g = ctx.createRadialGradient(h.x, h.y, 0, h.x, h.y, 0.5);
      g.addColorStop(0, `rgba(255,90,40,${a})`); g.addColorStop(1, 'rgba(255,90,40,0)');
      ctx.fillStyle = g; ctx.fillRect(h.x - 0.5, h.y - 0.5, 1, 1);
    }
    ctx.restore();
    // mouse tool ring
    if (this.mouse && !opts.film) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.beginPath(); ctx.arc(this.mouse.x, this.mouse.y, 14, 0, Math.PI * 2);
      ctx.strokeStyle = this.tool === 'add' ? 'rgba(255,255,255,0.75)' : 'rgba(255,110,110,0.85)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.beginPath();
      if (this.tool === 'add') { ctx.moveTo(this.mouse.x - 6, this.mouse.y); ctx.lineTo(this.mouse.x + 6, this.mouse.y); ctx.moveTo(this.mouse.x, this.mouse.y - 6); ctx.lineTo(this.mouse.x, this.mouse.y + 6); }
      else { ctx.moveTo(this.mouse.x - 6, this.mouse.y); ctx.lineTo(this.mouse.x + 6, this.mouse.y); }
      ctx.stroke();
    }
  }

  drawWalls(ctx, col, s) {
    const c = col.cfg;
    const wall = (x, y, ww, hh) => {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 0.35 * s; ctx.shadowOffsetX = 0.12 * s; ctx.shadowOffsetY = 0.14 * s;
      ctx.fillStyle = '#3d3833'; ctx.fillRect(x, y, ww, hh);
      ctx.restore();
      const g = ctx.createLinearGradient(x, y, x + Math.min(ww, 1), y);
      g.addColorStop(0, 'rgba(255,235,210,0.16)'); g.addColorStop(1, 'rgba(255,235,210,0)');
      ctx.fillStyle = g; ctx.fillRect(x, y, ww, hh);
      ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 0.06; ctx.strokeRect(x, y, ww, hh);
    };
    // the two inner walls (index 4..7 in the sim) and the nest tunnel sides (8, 9)
    for (let k = 4; k < 8; k++) { const w = col.walls[k]; wall(w.cx - w.hx, w.cy - w.hy, w.hx * 2, w.hy * 2); }
    for (let k = 0; k < 2; k++) {
      const x0 = c.wallX[k] - c.wallT / 2, hw = c.slitW[k] / 2, y0 = c.slitY;
      ctx.strokeStyle = 'rgba(255,225,170,0.6)'; ctx.lineWidth = 0.08;
      ctx.beginPath(); ctx.moveTo(x0, y0 - hw); ctx.lineTo(x0 + c.wallT, y0 - hw); ctx.moveTo(x0, y0 + hw); ctx.lineTo(x0 + c.wallT, y0 + hw); ctx.stroke();
    }
    // room rim. The right side is a thick block with the nest pocket cut into it.
    const R = 0.45, nh = c.nestW / 2, nd = c.nestD;
    wall(-R, -R, 48 + 2 * R, R); wall(-R, 27, 48 + 2 * R, R); wall(-R, 0, R, 27);
    wall(48, -R, nd + R, 27 + 2 * R);
  }
  drawNest(ctx, col) {
    const n = col.nest;
    ctx.fillStyle = '#15100c';
    ctx.fillRect(n.x, n.y - n.hw, n.depth, n.hw * 2);
    const g = ctx.createRadialGradient(n.x + 2.2, n.y, 0, n.x + 2.2, n.y, 2.8);
    g.addColorStop(0, 'rgba(255,190,90,0.45)'); g.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = g; ctx.fillRect(n.x, n.y - n.hw, n.depth, n.hw * 2);
    ctx.strokeStyle = 'rgba(255,225,170,0.6)'; ctx.lineWidth = 0.08;
    ctx.beginPath(); ctx.moveTo(n.x, n.y - n.hw); ctx.lineTo(n.x + n.depth, n.y - n.hw); ctx.lineTo(n.x + n.depth, n.y + n.hw); ctx.lineTo(n.x, n.y + n.hw); ctx.stroke();
  }
  loadPath(ctx, col) {
    const c = col.cfg, t = c.thick, b = c.bar, st = c.stem, r = 0.07;
    const P = [[-t / 2, -b / 2], [t / 2, -b / 2], [t / 2, -t / 2], [t / 2 + st, -t / 2], [t / 2 + st, t / 2], [t / 2, t / 2], [t / 2, b / 2], [-t / 2, b / 2]];
    ctx.beginPath();
    for (let i = 0; i < P.length; i++) {
      const p = P[i], q = P[(i + 1) % P.length], o = P[(i + P.length - 1) % P.length];
      const v1 = [p[0] - o[0], p[1] - o[1]], v2 = [q[0] - p[0], q[1] - p[1]];
      const l1 = Math.hypot(...v1), l2 = Math.hypot(...v2);
      const a = [p[0] - v1[0] / l1 * r, p[1] - v1[1] / l1 * r], bb = [p[0] + v2[0] / l2 * r, p[1] + v2[1] / l2 * r];
      if (i === 0) ctx.moveTo(a[0], a[1]); else ctx.lineTo(a[0], a[1]);
      ctx.quadraticCurveTo(p[0], p[1], bb[0], bb[1]);
    }
    ctx.closePath();
  }
  drawLoad(ctx, col, s) {
    let alpha = 1;
    if (col.arrived) alpha = Math.max(0, 1 - (col.time - col.tArrived) / 2.5);
    if (alpha <= 0) return;
    ctx.save();
    ctx.translate(col.x, col.y); ctx.rotate(col.a);
    ctx.globalAlpha = alpha;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 0.3 * s; ctx.shadowOffsetX = 0.1 * s; ctx.shadowOffsetY = 0.14 * s;
    this.loadPath(ctx, col);
    ctx.fillStyle = '#4a2a14'; ctx.fill();
    ctx.restore();
    ctx.save();
    this.loadPath(ctx, col); ctx.clip();
    ctx.drawImage(this.grainTex, -0.4, -2.1, 2.0, 4.2);
    const g = ctx.createLinearGradient(-0.3, -2, 0.3, 2);
    g.addColorStop(0, 'rgba(255,190,120,0.22)'); g.addColorStop(0.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.25)');
    ctx.fillStyle = g; ctx.fillRect(-1, -3, 3, 6);
    ctx.restore();
    this.loadPath(ctx, col);
    ctx.strokeStyle = '#1e0f05'; ctx.lineWidth = 0.06; ctx.stroke();
    ctx.restore();
  }
  drawAnts(ctx, col, opts, now, s) {
    const grip = [], walk = [];
    for (const a of col.ants) (a.slot >= 0 ? grip : walk).push(a);
    const ant = (a, ang, alpha) => {
      ctx.save(); ctx.translate(a.slot >= 0 ? a.bx : a.px, a.slot >= 0 ? a.by : a.py); ctx.rotate(ang); ctx.globalAlpha = alpha;
      const u = 0.045; // unit: cm per body segment
      ctx.strokeStyle = 'rgba(35,22,12,0.9)'; ctx.lineWidth = 0.035; ctx.lineCap = 'round';
      for (let side = -1; side <= 1; side += 2) for (let i = 0; i < 3; i++) {
        const bx = (i - 1) * 0.06 + 0.02, sw = Math.sin(a.phase + i * 2.1 + (side > 0 ? Math.PI : 0)) * (a.slot >= 0 && a.f > 0 ? 0.02 : 0.035) * (0.4 + 0.6 * Math.min(1, a.spd / 2 + 0.3));
        ctx.beginPath(); ctx.moveTo(bx, 0); ctx.lineTo(bx * 0.6 + sw * 0.5, side * 0.09); ctx.lineTo(bx + sw * 1.4 + (i - 1) * 0.03, side * 0.19); ctx.stroke();
      }
      // antennae
      ctx.beginPath(); ctx.moveTo(0.12, 0.03); ctx.lineTo(0.22, 0.1 + Math.sin(a.phase * 0.7) * 0.02); ctx.moveTo(0.12, -0.03); ctx.lineTo(0.22, -0.1 - Math.cos(a.phase * 0.6) * 0.02); ctx.stroke();
      ctx.fillStyle = '#23160d';
      ctx.beginPath(); ctx.ellipse(-0.1, 0, 0.13, 0.085, 0, 0, Math.PI * 2); ctx.fill();   // abdomen
      ctx.beginPath(); ctx.ellipse(0.02, 0, 0.07, 0.055, 0, 0, Math.PI * 2); ctx.fill();    // thorax
      ctx.beginPath(); ctx.ellipse(0.13, 0, 0.06, 0.07, 0, 0, Math.PI * 2); ctx.fill();     // head
      ctx.fillStyle = 'rgba(150,105,60,0.35)';
      ctx.beginPath(); ctx.ellipse(-0.1, -0.02, 0.08, 0.04, 0, 0, Math.PI * 2); ctx.fill();
      if (a.slot >= 0 && opts.intent) {
        const col_ = MODE_COLOR[a.mode]; const f = a.f;
        ctx.fillStyle = col_; ctx.beginPath(); ctx.arc(0.02, 0, 0.055, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 0.015; ctx.stroke();
      }
      ctx.restore();
    };
    // walkers are drawn fainter when the intent overlay is on, so the pullers stand out
    for (const a of walk) { a.px = a.x; a.py = a.y; ant(a, a.h, opts.intent ? 0.42 : 0.9); }
    for (const a of grip) {
      const ang = Math.atan2(a.ny, a.nx) + Math.PI; // head toward the load
      let draw = ang;
      if (a.f > 0) { let d = Math.atan2(a.dy, a.dx); let diff = d - Math.atan2(a.ny, a.nx); while (diff > Math.PI) diff -= 2 * Math.PI; while (diff < -Math.PI) diff += 2 * Math.PI; draw = Math.atan2(a.ny, a.nx) + Math.PI + diff * 0.35; }
      ant(a, draw, 1);
      if (opts.intent && a.f > 0) {
        ctx.save(); ctx.translate(a.bx, a.by); ctx.rotate(Math.atan2(a.dy, a.dx));
        ctx.strokeStyle = MODE_COLOR[a.mode]; ctx.lineWidth = 0.065; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0.14, 0); ctx.lineTo(0.5, 0); ctx.stroke();
        ctx.fillStyle = MODE_COLOR[a.mode]; ctx.beginPath(); ctx.moveTo(0.66, 0); ctx.lineTo(0.47, 0.11); ctx.lineTo(0.47, -0.11); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }
  }
}
