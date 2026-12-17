import { TableConfig } from '../engine/table';
import { PinballGame, GameEvent } from '../engine/game';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface Popup {
  x: number;
  y: number;
  text: string;
  life: number;
  maxLife: number;
  color: string;
}

export class Renderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  config: TableConfig;
  private scale = 1;
  private offsetX = 0;
  private offsetY = 0;
  private particles: Particle[] = [];
  private popups: Popup[] = [];
  private flashes = new Map<string, number>();
  private shake = 0;
  private trail: { x: number; y: number }[] = [];
  private time = 0;
  private litTargets = new Set<string>();
  private litLanes = new Set<string>();

  constructor(canvas: HTMLCanvasElement, config: TableConfig) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.config = config;
  }

  setConfig(config: TableConfig) {
    this.config = config;
    this.particles = [];
    this.popups = [];
    this.flashes.clear();
    this.trail = [];
  }

  resize(w: number, h: number, dpr: number) {
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cfg = this.config;
    const margin = 24;
    const availH = h - margin * 2;
    this.scale = availH / cfg.height;
    const tableW = cfg.width * this.scale;
    this.offsetX = (w - tableW) / 2;
    this.offsetY = margin;
    this.cssW = w;
    this.cssH = h;
  }
  private cssW = 0;
  private cssH = 0;

  private toScreen(x: number, y: number): [number, number] {
    return [this.offsetX + x * this.scale, this.offsetY + y * this.scale];
  }

  processEvents(events: GameEvent[]) {
    const th = this.config.theme;
    for (const e of events) {
      switch (e.type) {
        case 'bumper':
        case 'sling':
        case 'target':
        case 'post': {
          const key = e.type + ':' + (e.id ?? e.x + ',' + e.y);
          this.flashes.set(key, 1);
          this.spawnParticles(e.x, e.y, e.type === 'bumper' ? th.accent : th.accent2, e.strength ?? 400);
          if (e.score) this.popups.push({ x: e.x, y: e.y, text: '+' + e.score, life: 0.9, maxLife: 0.9, color: th.accent });
          if (e.type === 'bumper') this.shake = Math.min(this.shake + 5, 14);
          break;
        }
        case 'lane': {
          this.flashes.set('lane:' + e.id, 1);
          if (e.score) this.popups.push({ x: e.x, y: e.y, text: '+' + e.score, life: 0.8, maxLife: 0.8, color: th.accent2 });
          break;
        }
        case 'bonus': {
          this.popups.push({ x: e.x, y: e.y, text: e.text ?? 'BONUS', life: 1.4, maxLife: 1.4, color: '#ffd23d' });
          this.shake = Math.min(this.shake + 8, 16);
          this.spawnParticles(e.x, e.y, '#ffd23d', 900);
          break;
        }
        case 'save': {
          this.popups.push({ x: e.x, y: e.y - 60, text: e.text ?? 'BALL SAVED', life: 1.4, maxLife: 1.4, color: '#3dff8f' });
          break;
        }
        case 'drain': {
          this.shake = Math.min(this.shake + 10, 18);
          break;
        }
        case 'stuck': {
          this.spawnParticles(e.x, e.y, th.accent2, 300);
          break;
        }
        default:
          break;
      }
    }
    this.litTargets = new Set();
    this.litLanes = new Set();
  }

  private spawnParticles(x: number, y: number, color: string, strength: number) {
    const n = Math.min(18, 6 + Math.floor(strength / 120));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * (strength * 0.5);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.5 + Math.random() * 0.4,
        maxLife: 0.9,
        color,
        size: 2 + Math.random() * 3,
      });
    }
    if (this.particles.length > 400) this.particles.splice(0, this.particles.length - 400);
  }

  draw(game: PinballGame, dt: number) {
    this.time += dt;
    const ctx = this.ctx;
    const th = this.config.theme;
    const cfg = this.config;

    // update visual state
    for (const [k, v] of this.flashes) {
      const nv = v - dt * 3;
      if (nv <= 0) this.flashes.delete(k);
      else this.flashes.set(k, nv);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 600 * dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.life -= dt;
      p.y -= 40 * dt;
      if (p.life <= 0) this.popups.splice(i, 1);
    }
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 30);

    // ball trail
    if (game.ball && game.ballState === 'play') {
      this.trail.push({ x: game.ball.p.x, y: game.ball.p.y });
      if (this.trail.length > 14) this.trail.shift();
    } else {
      this.trail = [];
    }
    this.litTargets = game.litTargets;
    this.litLanes = game.litLanes;

    // clear + background
    ctx.save();
    const grad = ctx.createLinearGradient(0, 0, 0, this.cssH);
    grad.addColorStop(0, th.bg0);
    grad.addColorStop(1, th.bg1);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.cssW, this.cssH);

    // screen shake
    if (this.shake > 0) {
      const sx = (Math.random() - 0.5) * this.shake;
      const sy = (Math.random() - 0.5) * this.shake;
      ctx.translate(sx, sy);
    }

    this.drawSideArt(ctx);

    // playfield backdrop
    ctx.save();
    ctx.translate(this.offsetX, this.offsetY);
    ctx.scale(this.scale, this.scale);

    // subtle grid
    ctx.strokeStyle = th.grid;
    ctx.globalAlpha = 0.05;
    ctx.lineWidth = 1;
    for (let x = 0; x <= cfg.width; x += 50) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, cfg.height);
      ctx.stroke();
    }
    for (let y = 0; y <= cfg.height; y += 50) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(cfg.width, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // decor rings
    for (const d of cfg.decor ?? []) {
      ctx.globalAlpha = d.alpha ?? 0.1;
      ctx.strokeStyle = d.color ?? th.accent;
      ctx.lineWidth = 3;
      if (d.type === 'ring' || d.type === 'circle') {
        const pulse = d.type === 'circle' ? 0.06 * Math.sin(this.time * 2.2) : 0;
        ctx.beginPath();
        ctx.arc(d.x, d.y, (d.r ?? 50) * (1 + pulse), 0, Math.PI * 2);
        ctx.stroke();
        if (d.type === 'circle') {
          ctx.globalAlpha = 0.05 + 0.04 * Math.sin(this.time * 2.2);
          ctx.fillStyle = d.color ?? th.accent;
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }

    this.drawWalls(ctx, th);
    this.drawSlings(ctx, th);
    this.drawBumpers(ctx, th);
    this.drawPosts(ctx, th);
    this.drawTargets(ctx, th);
    this.drawLanes(ctx, th);
    this.drawFlippers(ctx, th, game);
    this.drawBall(ctx, th, game);
    this.drawParticles(ctx);
    this.drawPopups(ctx);

    ctx.restore();
    ctx.restore();
  }

  private drawSideArt(ctx: CanvasRenderingContext2D) {
    const th = this.config.theme;
    const marginX = this.offsetX;
    if (marginX < 90) return;
    ctx.save();
    ctx.globalAlpha = 0.5;
    // vertical neon rails framing the table
    for (const x of [this.offsetX - 46, this.offsetX + this.config.width * this.scale + 46]) {
      const g = ctx.createLinearGradient(0, 0, 0, this.cssH);
      g.addColorStop(0, 'rgba(255,45,149,0)');
      g.addColorStop(0.5, th.accent);
      g.addColorStop(1, 'rgba(255,45,149,0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, this.cssH * 0.12);
      ctx.lineTo(x, this.cssH * 0.88);
      ctx.stroke();
    }
    // vertical table name, left rail; brand, right rail
    ctx.font = 'bold 34px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.globalAlpha = 0.75;
    ctx.save();
    ctx.translate(this.offsetX - 78, this.cssH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = th.accent;
    ctx.shadowColor = th.accent;
    ctx.shadowBlur = 14;
    ctx.fillText(this.config.name.toUpperCase(), 0, 0);
    ctx.restore();
    ctx.save();
    ctx.translate(this.offsetX + this.config.width * this.scale + 78, this.cssH / 2);
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = th.accent2;
    ctx.shadowColor = th.accent2;
    ctx.shadowBlur = 14;
    ctx.fillText('PINBALL FORGE', 0, 0);
    ctx.restore();
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  }

  private drawWalls(ctx: CanvasRenderingContext2D, th: any) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const w of this.config.walls) {
      const thick = (w.thickness ?? 5) * 2;
      ctx.shadowColor = th.wallGlow;
      ctx.shadowBlur = 12;
      ctx.strokeStyle = th.wall;
      ctx.lineWidth = thick;
      ctx.beginPath();
      ctx.moveTo(w.points[0][0], w.points[0][1]);
      for (let i = 1; i < w.points.length; i++) ctx.lineTo(w.points[i][0], w.points[i][1]);
      ctx.stroke();
      // inner highlight
      ctx.shadowBlur = 0;
      ctx.strokeStyle = th.wallGlow;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = Math.max(1, thick * 0.3);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.shadowBlur = 0;
  }

  private drawSlings(ctx: CanvasRenderingContext2D, th: any) {
    (this.config.slings ?? []).forEach((s, i) => {
      const flash = this.flashes.get('sling:' + i) ?? 0;
      ctx.shadowColor = th.accent;
      ctx.shadowBlur = 10 + flash * 25;
      ctx.strokeStyle = flash > 0 ? '#ffffff' : th.accent;
      ctx.lineWidth = 12;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s.points[0][0], s.points[0][1]);
      ctx.lineTo(s.points[1][0], s.points[1][1]);
      ctx.stroke();
      ctx.shadowBlur = 0;
    });
  }

  private drawBumpers(ctx: CanvasRenderingContext2D, th: any) {
    this.config.bumpers.forEach((b, i) => {
      const flash = this.flashes.get('bumper:' + i) ?? 0;
      const r = b.r * (1 + flash * 0.15);
      const g = ctx.createRadialGradient(b.x, b.y, r * 0.2, b.x, b.y, r);
      g.addColorStop(0, flash > 0 ? '#ffffff' : th.bumper);
      g.addColorStop(1, th.bg1);
      ctx.shadowColor = th.bumper;
      ctx.shadowBlur = 16 + flash * 30;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = th.bumper;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
      ctx.stroke();
      // ring
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = 0.5 + flash * 0.5;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, r * 0.55, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    });
  }

  private drawPosts(ctx: CanvasRenderingContext2D, th: any) {
    (this.config.posts ?? []).forEach((p, i) => {
      const flash = this.flashes.get('post:' + i) ?? 0;
      ctx.shadowColor = th.accent2;
      ctx.shadowBlur = 8 + flash * 20;
      ctx.fillStyle = flash > 0 ? '#ffffff' : th.accent2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    });
  }

  private drawTargets(ctx: CanvasRenderingContext2D, th: any) {
    (this.config.targets ?? []).forEach((t, i) => {
      const lit = this.litTargets.has(t.id);
      const flash = this.flashes.get('target:' + t.id) ?? 0;
      ctx.shadowColor = t.color ?? '#ffd23d';
      ctx.shadowBlur = lit || flash > 0 ? 18 : 6;
      ctx.fillStyle = lit ? (t.color ?? '#ffd23d') : 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = t.color ?? '#ffd23d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
      ctx.stroke();
    });
  }

  private drawLanes(ctx: CanvasRenderingContext2D, th: any) {
    (this.config.lanes ?? []).forEach((l) => {
      const lit = this.litLanes.has(l.id);
      const flash = this.flashes.get('lane:' + l.id) ?? 0;
      ctx.globalAlpha = lit || flash > 0 ? 0.85 : 0.3;
      ctx.strokeStyle = th.accent2;
      ctx.lineWidth = 3;
      ctx.strokeRect(l.x - l.w / 2, l.y - l.h / 2, l.w, l.h);
      ctx.globalAlpha = 1;
      if (l.label) {
        ctx.fillStyle = lit ? '#ffffff' : th.accent2;
        ctx.font = 'bold 30px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(l.label, l.x, l.y);
      }
    });
  }

  private drawFlippers(ctx: CanvasRenderingContext2D, th: any, game: PinballGame) {
    for (const f of game.flippers) {
      const tip = {
        x: f.pivot.x + Math.cos(f.angle) * f.length,
        y: f.pivot.y + Math.sin(f.angle) * f.length,
      };
      ctx.lineCap = 'round';
      ctx.shadowColor = th.flipper;
      ctx.shadowBlur = 14;
      const g = ctx.createLinearGradient(f.pivot.x, f.pivot.y, tip.x, tip.y);
      g.addColorStop(0, th.flipper);
      g.addColorStop(1, '#ffffff');
      ctx.strokeStyle = g;
      ctx.lineWidth = f.radius * 2;
      ctx.beginPath();
      ctx.moveTo(f.pivot.x, f.pivot.y);
      ctx.lineTo(tip.x, tip.y);
      ctx.stroke();
      ctx.shadowBlur = 0;
      // pivot cap
      ctx.fillStyle = th.flipper;
      ctx.beginPath();
      ctx.arc(f.pivot.x, f.pivot.y, f.radius * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawBall(ctx: CanvasRenderingContext2D, th: any, game: PinballGame) {
    // trail
    for (let i = 0; i < this.trail.length; i++) {
      const t = this.trail[i];
      const a = (i / this.trail.length) * 0.35;
      ctx.globalAlpha = a;
      ctx.fillStyle = th.ball;
      ctx.beginPath();
      ctx.arc(t.x, t.y, game.ball ? game.ball.r * (0.4 + (i / this.trail.length) * 0.6) : 8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (!game.ball || !game.ball.alive) return;
    const b = game.ball;
    const g = ctx.createRadialGradient(b.p.x - b.r * 0.35, b.p.y - b.r * 0.35, b.r * 0.2, b.p.x, b.p.y, b.r);
    g.addColorStop(0, th.ballHi);
    g.addColorStop(0.5, th.ball);
    g.addColorStop(1, '#5a5a72');
    ctx.shadowColor = th.ball;
    ctx.shadowBlur = 12;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.p.x, b.p.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    // highlight
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(b.p.x - b.r * 0.35, b.p.y - b.r * 0.4, b.r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawParticles(ctx: CanvasRenderingContext2D) {
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private drawPopups(ctx: CanvasRenderingContext2D) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const p of this.popups) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.font = 'bold 26px monospace';
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 8;
      ctx.fillText(p.text, p.x, p.y);
      ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1;
  }
}