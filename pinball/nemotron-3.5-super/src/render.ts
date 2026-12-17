import { World, Ball, Bumper, Flipper, Segment } from './physics';
import { Table } from './game';

export interface Particle {
  x: number; y: number; vx: number; vy: number; life: number; maxLife: number; color: string;
}

export class Renderer {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  private pw = 600;
  private ph = 1020;
  cx = 0; cy = 0; scale = 1;
  ox = 0; oy = 0;
  particles: Particle[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    this.canvas.width = Math.max(1, Math.floor(w * dpr));
    this.canvas.height = Math.max(1, Math.floor(h * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.scale(1 / dpr, 1 / dpr);
    const fit = Math.min(w / this.pw, h / this.ph);
    this.scale = fit;
    this.pw = 600; this.ph = 1020;
    this.cx = w / 2;
    this.cy = h / 2;
    this.ox = this.cx - (this.pw * this.scale) / 2;
    this.oy = this.cy - (this.ph * this.scale) / 2;
  }

  tableX(x: number) { return this.ox + x * this.scale; }
  tableY(y: number) { return this.oy + y * this.scale; }
  tableS(v: number) { return v * this.scale; }

  clear() {
    const c = this.ctx;
    c.fillStyle = '#0a0b10';
    c.fillRect(0, 0, this.canvas.clientWidth, this.canvas.clientHeight);
    c.save();
    c.translate(this.ox, this.oy);
    c.scale(this.scale, this.scale);
    this.drawBackdrop();
    c.restore();
  }

  private drawBackdrop() {
    const c = this.ctx;
    const g = c.createLinearGradient(0, 0, 0, this.ph);
    g.addColorStop(0, '#141626');
    g.addColorStop(0.5, '#0e101b');
    g.addColorStop(1, '#090a12');
    c.fillStyle = g;
    c.fillRect(0, 0, this.pw, this.ph);
    c.strokeStyle = '#2a2e42';
    c.lineWidth = 2;
    c.strokeRect(2, 2, this.pw - 4, this.ph - 4);
  }

  drawWorld(world: World, table: Table, alpha: number, film: boolean) {
    const c = this.ctx;
    c.save();
    c.translate(this.ox, this.oy);
    c.scale(this.scale, this.scale);

    for (const seg of world.segments) this.drawSegment(seg, world, film);
    for (const b of world.bumpers) this.drawBumper(b);
    for (const b of world.balls) if (b.active) this.drawBall(b, alpha);
    this.updateParticles();
    this.drawParticles();

    c.restore();
  }

  private drawSegment(seg: Segment, world: World, film: boolean) {
    const c = this.ctx;
    c.beginPath();
    c.moveTo(seg.p1.x, seg.p1.y);
    c.lineTo(seg.p2.x, seg.p2.y);
    c.lineWidth = seg.thickness;
    c.lineCap = 'round';
    if (seg.kind === 'flipper') {
      const flip = world.flippers.find(f => f.id === seg.flipperId);
      c.strokeStyle = flip?.active ? '#ff4d4d' : '#8890c4';
    } else if (seg.kind === 'target') {
      c.strokeStyle = this.targetHitColor(seg.id, world) ? '#22c55e' : '#e57373';
    } else if (seg.kind === 'slingshot') {
      c.strokeStyle = '#f6ad55';
    } else {
      c.strokeStyle = film ? '#4b526b' : '#6b728a';
    }
    c.stroke();
  }

  private targetHitColor(id: string, world: World): boolean { return false; }

  private drawBumper(b: Bumper) {
    const c = this.ctx;
    const lit = b.lit > 0;
    const grad = c.createRadialGradient(b.pos.x, b.pos.y, b.radius * 0.2, b.pos.x, b.pos.y, b.radius * 1.5);
    grad.addColorStop(0, lit ? '#ffd166' : '#5b6080');
    grad.addColorStop(1, lit ? '#f2a104' : '#2a2e42');
    c.fillStyle = grad;
    c.beginPath();
    c.arc(b.pos.x, b.pos.y, b.radius, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = lit ? '#fff' : '#4b526b';
    c.lineWidth = 2;
    c.stroke();
    if (lit) {
      c.fillStyle = 'rgba(255,255,255,0.35)';
      c.beginPath();
      c.arc(b.pos.x, b.pos.y, b.radius * 0.45, 0, Math.PI * 2);
      c.fill();
    }
  }

  drawBall(b: Ball, alpha: number) {
    const c = this.ctx;
    const x = b.prevPos ? b.prevPos.x + (b.pos.x - b.prevPos.x) * alpha : b.pos.x;
    const y = b.prevPos ? b.prevPos.y + (b.pos.y - b.prevPos.y) * alpha : b.pos.y;
    const r = b.radius;
    c.save();
    c.translate(x, y);
    c.shadowColor = 'rgba(0,0,0,0.5)';
    c.shadowBlur = 8;
    c.shadowOffsetY = 3;
    const grad = c.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.15, 0, 0, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.55, '#7aa2ff');
    grad.addColorStop(1, '#1d2b4a');
    c.fillStyle = grad;
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.5)';
    c.lineWidth = 1.5;
    c.stroke();
    c.restore();
  }

  spawnParticles(x: number, y: number, color: string, count = 10) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = Math.random() * 60 + 20;
      this.particles.push({
        x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
        life: 0, maxLife: 0.25 + Math.random() * 0.25, color,
      });
    }
  }

  private updateParticles() {
    const dt = 1 / 60;
    for (const p of this.particles) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 90 * dt; p.vx *= 0.94; p.vy *= 0.94; p.life += dt;
    }
    this.particles = this.particles.filter(p => p.life < p.maxLife);
  }

  private drawParticles() {
    const c = this.ctx;
    for (const p of this.particles) {
      const a = 1 - p.life / p.maxLife;
      c.fillStyle = p.color;
      c.globalAlpha = a;
      c.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
    }
    c.globalAlpha = 1;
  }
}
