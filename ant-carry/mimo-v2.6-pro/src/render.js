// Canvas2D renderer.

import { ROOM, WALL_T, WALL1, WALL2, NEST } from './world.js';
import { ANT } from './ants.js';

const COL = {
  bg: '#141110',
  floor: '#1b1714',
  wall: '#2c2621',
  wallEdge: '#4a4136',
  wallDark: '#211c18',
  load: '#c8873c',
  loadDark: '#8a5a24',
  loadLight: '#e2a95c',
  nest: '#2a3a2c',
  antSearch: '#b9ab97',
  antPull: '#f0b445',
  antRest: '#6d6459',
  pull: '#ffd27a',
  stuck: '#e2603c',
};

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.showVectors = true;
    this.showScent = false;
    this.showGlow = true;
    this.dpr = 1;
  }

  resize() {
    const c = this.canvas;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.dpr = dpr;
    c.width = Math.floor(c.clientWidth * dpr);
    c.height = Math.floor(c.clientHeight * dpr);
  }

  view() {
    const cw = this.canvas.width, ch = this.canvas.height;
    const pad = 24 * this.dpr;
    const scale = Math.min((cw - pad * 2) / ROOM.w, (ch - pad * 2) / ROOM.h);
    const ox = (cw - ROOM.w * scale) / 2;
    const oy = (ch - ROOM.h * scale) / 2;
    return { scale, ox, oy, cw, ch };
  }

  toWorld(mx, my) {
    const { scale, ox, oy } = this.view();
    return [(mx * this.dpr - ox) / scale, (my * this.dpr - oy) / scale];
  }

  draw(sim, opts = {}) {
    const ctx = this.ctx;
    const { scale, ox, oy, cw, ch } = this.view();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = COL.bg;
    ctx.fillRect(0, 0, cw, ch);

    ctx.setTransform(scale, 0, 0, scale, ox, oy);

    // floor
    ctx.fillStyle = COL.floor;
    ctx.fillRect(0, 0, ROOM.w, ROOM.h);

    if (this.showScent) this.drawScent(ctx);

    this.drawNest(ctx);
    this.drawWalls(ctx, sim);
    this.drawLoad(ctx, sim);
    this.drawAnts(ctx, sim);
  }

  drawScent(ctx) {
    for (let i = 1; i <= 9; i++) {
      const r = i * 95;
      const alpha = 0.028 + 0.012 * (10 - i);
      ctx.strokeStyle = `rgba(140, 190, 150, ${alpha})`;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(NEST.x, NEST.y, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  drawNest(ctx) {
    const g = ctx.createRadialGradient(NEST.x, NEST.y, 10, NEST.x, NEST.y, 220);
    g.addColorStop(0, 'rgba(78, 120, 82, 0.30)');
    g.addColorStop(1, 'rgba(78, 120, 82, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(NEST.x - 220, NEST.y - 220, 440, 440);
    ctx.fillStyle = 'rgba(96, 140, 98, 0.5)';
    ctx.beginPath();
    ctx.arc(NEST.x, NEST.y, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(140, 190, 140, 0.85)';
    ctx.beginPath();
    ctx.arc(NEST.x, NEST.y, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  drawWalls(ctx, sim) {
    for (const w of sim.walls) {
      ctx.fillStyle = COL.wallDark;
      ctx.fillRect(w.x - 1.5, w.y - 1.5, w.w + 3, w.h + 3);
      ctx.fillStyle = COL.wall;
      ctx.fillRect(w.x, w.y, w.w, w.h);
    }
    // edge highlights on the slit mouths
    ctx.fillStyle = COL.wallEdge;
    for (const w of sim.walls) {
      if (w.w < 60) { // vertical wall segments
        ctx.fillRect(w.x, w.y, 3, w.h);
        ctx.fillRect(w.x + w.w - 3, w.y, 3, w.h);
      } else {
        ctx.fillRect(w.x, w.y, w.w, 3);
        ctx.fillRect(w.x, w.y + w.h - 3, w.w, 3);
      }
    }
  }

  drawLoad(ctx, sim) {
    const poly = sim.poly;
    ctx.save();
    // drop shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.moveTo(poly[0][0] + 5, poly[0][1] + 7);
    for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i][0] + 5, poly[i][1] + 7);
    ctx.closePath();
    ctx.fill();

    // body
    const grad = ctx.createLinearGradient(
      sim.load.x - 90, sim.load.y - 90, sim.load.x + 90, sim.load.y + 90);
    grad.addColorStop(0, COL.loadLight);
    grad.addColorStop(0.5, COL.load);
    grad.addColorStop(1, COL.loadDark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(poly[0][0], poly[0][1]);
    for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i][0], poly[i][1]);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#5e3c18';
    ctx.stroke();

    // wood grain-ish lines along the bar and stem
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(90, 55, 20, 0.25)';
    ctx.lineWidth = 2;
    const a = sim.load.a;
    for (let i = -3; i <= 3; i++) {
      const c = Math.cos(a), s = Math.sin(a);
      const lx = i * 18, ly0 = -200, ly1 = 200;
      const x0 = sim.load.x + lx * c - ly0 * s, y0 = sim.load.y + lx * s + ly0 * c;
      const x1 = sim.load.x + lx * c - ly1 * s, y1 = sim.load.y + lx * s + ly1 * c;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
  }

  drawAnts(ctx, sim) {
    const showV = this.showVectors;
    // vectors first (under bodies)
    if (showV) {
      for (const ant of sim.ants) {
        const [dx, dy] = ant.desired;
        if (ant.state === 'pull') {
          const t = Math.min(1, ant.tension / (ant.Fmax || 26));
          const len = 10 + 26 * t;
          ctx.strokeStyle = t > 0.72 ? COL.stuck : COL.pull;
          ctx.globalAlpha = 0.35 + 0.5 * t;
          ctx.lineWidth = 1.6 + 1.4 * t;
          ctx.beginPath();
          ctx.moveTo(ant.x, ant.y);
          ctx.lineTo(ant.x + dx * len, ant.y + dy * len);
          ctx.stroke();
          ctx.globalAlpha = 1;
        } else if (ant.state === 'search') {
          ctx.strokeStyle = COL.antSearch;
          ctx.globalAlpha = 0.28;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(ant.x, ant.y);
          ctx.lineTo(ant.x + dx * 11, ant.y + dy * 11);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
    }
    for (const ant of sim.ants) {
      let color = COL.antSearch;
      if (ant.state === 'pull') {
        const t = Math.min(1, ant.tension / (ant.Fmax || 26));
        color = t > 0.72 ? COL.stuck : COL.antPull;
      } else if (ant.state === 'rest') color = COL.antRest;
      this.drawAnt(ctx, ant, color);
    }
  }

  drawAnt(ctx, ant, color) {
    const { x, y, a } = ant;
    const c = Math.cos(a), s = Math.sin(a);
    const L = ANT.length * 0.5, W = ANT.radius;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    // legs
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 1.3;
    for (let i = -1; i <= 1; i++) {
      const lx = i * 3.2;
      ctx.beginPath();
      ctx.moveTo(lx, 0);
      ctx.lineTo(lx - 2.2, -W - 2.6);
      ctx.moveTo(lx, 0);
      ctx.lineTo(lx - 2.2, W + 2.6);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // body: gaster, thorax, head
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(-L * 0.55, 0, L * 0.52, W * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(L * 0.12, 0, L * 0.32, W * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(L * 0.72, 0, W * 0.52, 0, Math.PI * 2);
    ctx.fill();
    // antennae
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(L * 0.85, -1.2);
    ctx.lineTo(L * 1.25, -3.4);
    ctx.moveTo(L * 0.85, 1.2);
    ctx.lineTo(L * 1.25, 3.4);
    ctx.stroke();
    ctx.restore();
  }
}
