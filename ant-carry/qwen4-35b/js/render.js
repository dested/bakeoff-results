import { ROOM, NEST, LOAD_SHAPE } from './world.js';
import { HAUL } from './ants.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.scale = 1;
    this.offX = 0;
    this.offY = 0;
    this.cssW = 1;
    this.cssH = 1;
    this.showInternals = false;
    this.showScent = true;
    this.dpr = window.devicePixelRatio || 1;
  }

  resize(cssW, cssH) {
    const dpr = this.dpr;
    this.canvas.width = Math.round(cssW * dpr);
    this.canvas.height = Math.round(cssH * dpr);
    this.canvas.style.width = cssW + 'px';
    this.canvas.style.height = cssH + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const scale = Math.min(cssW / ROOM.w, cssH / ROOM.h);
    this.scale = scale;
    this.offX = (cssW - ROOM.w * scale) / 2;
    this.offY = (cssH - ROOM.h * scale) / 2;
    this.cssW = cssW;
    this.cssH = cssH;
  }

  sx(x) { return this.offX + x * this.scale; }
  sy(y) { return this.offY + y * this.scale; }
  toWorld(px, py) { return { x: (px - this.offX) / this.scale, y: (py - this.offY) / this.scale }; }

  render(sim) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.cssW, this.cssH);
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 0, this.cssW, this.cssH);
    if (this.showScent) this.drawScent();
    this.drawWalls(sim);
    this.drawNest(sim);
    this.drawLoad(sim);
    this.drawAnts(sim);
    if (this.showInternals) this.drawInternals(sim);
  }

  drawScent() {
    const ctx = this.ctx;
    const nx = this.sx(NEST.x), ny = this.sy(NEST.y);
    const g = ctx.createRadialGradient(nx, ny, 0, nx, ny, 640 * this.scale);
    g.addColorStop(0, 'rgba(52,211,153,0.10)');
    g.addColorStop(0.55, 'rgba(52,211,153,0.035)');
    g.addColorStop(1, 'rgba(52,211,153,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.cssW, this.cssH);
  }

  drawWalls(sim) {
    const ctx = this.ctx;
    for (const w of sim.walls) {
      const x = this.sx(w.x0), y = this.sy(w.y0);
      const ww = (w.x1 - w.x0) * this.scale, hh = (w.y1 - w.y0) * this.scale;
      ctx.fillStyle = w.bnd ? '#111827' : '#374151';
      ctx.fillRect(x, y, ww, hh);
      if (!w.bnd) {
        ctx.strokeStyle = 'rgba(148,163,184,0.30)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, ww - 1, hh - 1);
      }
    }
  }

  drawNest(sim) {
    const ctx = this.ctx;
    const nx = this.sx(NEST.x), ny = this.sy(NEST.y);
    const pulse = sim.delivered ? 0.30 : 0.12 + 0.05 * Math.sin(sim.time * 2.2);
    ctx.beginPath();
    ctx.arc(nx, ny, NEST.r * this.scale, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(52,211,153,${pulse.toFixed(3)})`;
    ctx.fill();
    ctx.strokeStyle = 'rgba(52,211,153,0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  drawLoad(sim) {
    const ctx = this.ctx;
    const { x, y, a } = sim.load;
    const c = Math.cos(a), s = Math.sin(a);
    ctx.lineWidth = 2;
    for (const rect of [LOAD_SHAPE.crossbar, LOAD_SHAPE.stem]) {
      const pts = [
        [rect.cx - rect.hw, rect.cy - rect.hh],
        [rect.cx + rect.hw, rect.cy - rect.hh],
        [rect.cx + rect.hw, rect.cy + rect.hh],
        [rect.cx - rect.hw, rect.cy + rect.hh],
      ];
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const wx = x + c * pts[i][0] - s * pts[i][1];
        const wy = y + s * pts[i][0] + c * pts[i][1];
        const px = this.sx(wx), py = this.sy(wy);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = '#b45309';
      ctx.fill();
      ctx.strokeStyle = '#fbbf24';
      ctx.stroke();
    }
  }

  drawAnts(sim) {
    const ctx = this.ctx;
    const r = Math.max(1.3, 2.4 * this.scale);
    for (const ant of sim.ants) {
      const px = this.sx(ant.x), py = this.sy(ant.y);
      let col = '#64748b';
      if (ant.state === HAUL) col = ant.stuck ? '#f43f5e' : '#f59e0b';
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
    }
  }

  drawInternals(sim) {
    const ctx = this.ctx;
    const { x, y } = sim.load;
    const cx = this.sx(x), cy = this.sy(y);
    const fx = sim.load.Fx, fy = sim.load.Fy;
    const fmag = Math.hypot(fx, fy);
    if (fmag > 1) {
      const len = Math.min(90, fmag * 0.35) * this.scale;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + (fx / fmag) * len, cy + (fy / fmag) * len);
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    const vx = sim.load.vx, vy = sim.load.vy;
    const vmag = Math.hypot(vx, vy);
    if (vmag > 0.4) {
      const len = Math.min(70, vmag * 5) * this.scale;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + (vx / vmag) * len, cy + (vy / vmag) * len);
      ctx.strokeStyle = '#a3e635';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    if (Math.abs(sim.load.wa) > 0.02) {
      ctx.beginPath();
      ctx.arc(cx, cy, 26 * this.scale, 0, Math.PI * 2 * Math.min(1, Math.abs(sim.load.wa) / 2));
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}