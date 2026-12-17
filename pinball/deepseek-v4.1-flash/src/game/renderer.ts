import { buildBackground } from './art';
import { darken, lighten, mix, rgba } from './color';
import {
  TABLE_H,
  TABLE_W,
  type BankState,
  type BumperState,
  type DropTargetState,
  type GameEvent,
  type LaneState,
  type PinballEngine,
  type SaucerState,
  type SlingshotState,
  type SpinnerState,
  type StandupState,
  type WallState,
} from './engine';
import { normalizeTable } from './normalize';
import type { TableConfig, ThemeColors } from './types';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  shape: 'dot' | 'spark' | 'shard' | 'confetti';
  gravity: number;
  drag: number;
  rot: number;
  rotV: number;
}

interface Popup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  size: number;
  vy: number;
  weight: number;
}

interface Ring {
  x: number;
  y: number;
  r: number;
  vr: number;
  life: number;
  maxLife: number;
  color: string;
  width: number;
}

interface Mote {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  phase: number;
  color: string;
  alpha: number;
}

interface TrailPoint {
  x: number;
  y: number;
  life: number;
}

interface Banner {
  text: string;
  points: number;
  color: string;
  life: number;
  maxLife: number;
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, points = 5, inner = 0.45): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (i * Math.PI) / points - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * inner;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export class PinballRenderer {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  table: TableConfig;
  colors: ThemeColors;
  bg: HTMLCanvasElement;

  private particles: Particle[] = [];
  private popups: Popup[] = [];
  private rings: Ring[] = [];
  private motes: Mote[] = [];
  private trail: TrailPoint[] = [];
  private banner: Banner | null = null;
  private shake = 0;
  private flash = 0;
  private flashColor = '#ffffff';
  private vw = 0;
  private vh = 0;
  private rndState = 0x1234abcd;
  private staticBgKey = '';
  private lowFxPatched = false;

  constructor(canvas: HTMLCanvasElement, table: TableConfig) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D is not available.');
    this.ctx = ctx;
    this.table = normalizeTable(table, table?.id || 'table');
    this.colors = this.table.theme.colors;
    this.bg = buildBackground(this.table);
    this.initMotes();
  }

  private rand(): number {
    this.rndState = (Math.imul(this.rndState, 1664525) + 1013904223) >>> 0;
    return this.rndState / 4294967296;
  }

  private initMotes(): void {
    const c = this.colors;
    this.motes = [];
    for (let i = 0; i < 44; i++) {
      const pick = i % 4;
      this.motes.push({
        x: 34 + this.rand() * 532,
        y: 60 + this.rand() * 900,
        r: 0.8 + this.rand() * 2.2,
        vy: 4 + this.rand() * 12,
        vx: -4 + this.rand() * 8,
        phase: this.rand() * 6.28,
        color: pick === 0 ? c.primary : pick === 1 ? c.secondary : pick === 2 ? c.accent : '#ffffff',
        alpha: 0.1 + this.rand() * 0.28,
      });
    }
  }

  setTable(table: TableConfig): void {
    this.table = normalizeTable(table, table?.id || 'table');
    this.colors = this.table.theme.colors;
    this.bg = buildBackground(this.table);
    this.reset();
    this.initMotes();
  }

  rebuildBackground(): void {
    this.bg = buildBackground(this.table);
  }

  /**
   * Turns off per-frame canvas shadow blurs. They look great on GPU-accelerated
   * browsers but are very expensive under software rendering, so the game loop
   * calls this once it detects a sustained low frame rate. One-way.
   */
  enableLowFx(): void {
    if (this.lowFxPatched) return;
    this.lowFxPatched = true;
    try {
      Object.defineProperty(this.ctx, 'shadowBlur', {
        configurable: true,
        get: () => 0,
        set: () => undefined,
      });
    } catch {
      // If the override is rejected the game still runs, just with full effects.
    }
  }

  reset(): void {
    this.particles = [];
    this.popups = [];
    this.rings = [];
    this.trail = [];
    this.banner = null;
    this.shake = 0;
    this.flash = 0;
  }

  resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (w !== this.vw || h !== this.vh) {
      this.vw = w;
      this.vh = h;
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  private burst(x: number, y: number, color: string, count: number, speed: number, shapes: Particle['shape'][] = ['spark', 'dot'], life = 0.6, size = 3, gravity = 320): void {
    for (let i = 0; i < count; i++) {
      const a = this.rand() * Math.PI * 2;
      const sp = speed * (0.35 + this.rand() * 0.85);
      const lf = life * (0.6 + this.rand() * 0.6);
      this.particles.push({
        x: x + Math.cos(a) * this.rand() * 8,
        y: y + Math.sin(a) * this.rand() * 8,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - speed * 0.12,
        life: lf,
        maxLife: lf,
        size: size * (0.55 + this.rand() * 0.8),
        color,
        shape: shapes[Math.floor(this.rand() * shapes.length)],
        gravity,
        drag: 1.6 + this.rand() * 1.2,
        rot: this.rand() * Math.PI,
        rotV: (this.rand() - 0.5) * 14,
      });
    }
    if (this.particles.length > 700) this.particles.splice(0, this.particles.length - 700);
  }

  private ring(x: number, y: number, r: number, color: string, vr = 150, life = 0.4, width = 3.5): void {
    this.rings.push({ x, y, r, vr, life, maxLife: life, color, width });
    if (this.rings.length > 48) this.rings.shift();
  }

  private popup(x: number, y: number, text: string, color: string, size = 14, weight = 700, life = 0.95): void {
    this.popups.push({
      x: x + (this.rand() - 0.5) * 14,
      y: y + (this.rand() - 0.5) * 6,
      text,
      color,
      life,
      maxLife: life,
      size,
      vy: -42 - size * 0.8,
      weight,
    });
    if (this.popups.length > 46) {
      const idx = this.popups.findIndex((p) => p.size < 20);
      if (idx >= 0) this.popups.splice(idx, 1);
      else this.popups.shift();
    }
  }

  private scorePopup(ev: GameEvent, colorShift = false, size = 14): void {
    if (!ev.points || ev.points <= 0) return;
    const x = ev.x ?? 268;
    const y = ev.y ?? 480;
    const color = colorShift ? this.colors.accent : ev.color ?? this.colors.text;
    this.popup(x, y - 8, `+${ev.points.toLocaleString('en-US')}`, lighten(color, 0.25), size, 800, 0.95);
  }

  handleEvents(events: GameEvent[]): void {
    const c = this.colors;
    for (const ev of events) {
      const x = ev.x ?? 268;
      const y = ev.y ?? 480;
      const color = ev.color ?? c.primary;
      switch (ev.type) {
        case 'bumper':
          this.burst(x, y, color, 10, 240, ['spark', 'dot'], 0.5, 3.2);
          this.ring(x, y, 30, color, 210, 0.38, 4);
          this.scorePopup(ev, false, 14);
          this.shake = Math.min(14, this.shake + 2.1);
          break;
        case 'slingshot':
          this.burst(x, y, color, 5, 190, ['spark'], 0.38, 2.6, 200);
          this.ring(x, y, 16, color, 150, 0.28, 3);
          this.scorePopup(ev, false, 12);
          this.shake = Math.min(14, this.shake + 1.3);
          break;
        case 'standup':
          this.burst(x, y, color, 7, 210, ['spark', 'dot'], 0.42, 2.8);
          this.ring(x, y, 14, color, 140, 0.3, 3);
          this.scorePopup(ev, false, 13);
          this.shake = Math.min(14, this.shake + 0.9);
          break;
        case 'dropTarget':
          this.burst(x, y, color, 11, 260, ['shard', 'spark'], 0.55, 3.4);
          this.ring(x, y, 15, color, 160, 0.35, 3);
          this.scorePopup(ev, false, 14);
          this.shake = Math.min(14, this.shake + 1.7);
          break;
        case 'bankComplete':
          this.burst(x, y, color, 26, 380, ['confetti', 'spark', 'shard'], 0.95, 4.2, 260);
          this.ring(x, y, 26, color, 260, 0.6, 4.5);
          this.popup(x, y - 20, ev.text ?? 'BANK COMPLETE', lighten(color, 0.35), 17, 900, 1.25);
          this.scorePopup(ev, true, 15);
          this.shake = Math.min(14, this.shake + 4.5);
          this.flash = Math.max(this.flash, 0.16);
          this.flashColor = color;
          break;
        case 'bankReset':
          this.ring(x, y, 8, color, 120, 0.45, 2.5);
          break;
        case 'lane':
          this.burst(x, y, color, 5, 140, ['dot', 'spark'], 0.45, 2.4, 80);
          this.ring(x, y, 15, color, 110, 0.4, 2.5);
          this.scorePopup(ev, false, 12);
          break;
        case 'lanesComplete':
          this.burst(268, 150, c.accent, 28, 360, ['confetti', 'spark'], 1.0, 4.2, 240);
          this.ring(268, 150, 30, c.accent, 280, 0.65, 4.5);
          this.popup(268, 188, ev.text ?? 'ALL LANES LIT', lighten(c.accent, 0.2), 20, 900, 1.3);
          this.scorePopup(ev, true, 15);
          this.shake = Math.min(14, this.shake + 4.2);
          this.flash = Math.max(this.flash, 0.2);
          this.flashColor = c.accent;
          break;
        case 'spinner':
          this.burst(x, y, color, 2, 110, ['spark'], 0.28, 2.2, 80);
          this.ring(x, y, 10, color, 90, 0.22, 2);
          this.scorePopup(ev, false, 11);
          break;
        case 'saucer':
          this.burst(x, y, color, 18, 300, ['spark', 'dot', 'confetti'], 0.75, 3.4, 120);
          this.ring(x, y, 18, color, 210, 0.5, 4);
          this.scorePopup(ev, false, 16);
          this.shake = Math.min(14, this.shake + 2.5);
          break;
        case 'saucerEject':
          this.ring(x, y, 16, color, 150, 0.35, 3);
          this.burst(x, y, color, 8, 200, ['spark'], 0.4, 2.5, 40);
          break;
        case 'jackpot':
          this.burst(x, y, c.accent, 64, 520, ['confetti', 'spark', 'dot'], 1.35, 4.8, 360);
          this.burst(x, y, c.primary, 24, 420, ['confetti', 'spark'], 1.1, 4.2, 260);
          this.ring(x, y, 26, c.accent, 360, 0.85, 6);
          this.ring(x, y, 12, '#ffffff', 240, 0.55, 4);
          this.popup(x, y - 42, 'JACKPOT!', '#fff2a8', 30, 900, 1.45);
          this.scorePopup(ev, true, 20);
          this.banner = { text: 'JACKPOT!', points: ev.points ?? 0, color: c.accent, life: 1.55, maxLife: 1.55 };
          this.shake = 13;
          this.flash = 1;
          this.flashColor = c.accent;
          break;
        case 'combo':
          this.popup(x, Math.max(90, y - 20), ev.text ?? 'COMBO', lighten(c.accent, 0.2), 13, 800, 0.85);
          break;
        case 'launch':
          this.burst(546, 938, c.accent, 12, 240, ['spark', 'dot'], 0.5, 3, 260);
          this.ring(546, 938, 10, c.accent, 150, 0.36, 3);
          this.shake = Math.min(14, this.shake + 3.5);
          this.flash = Math.max(this.flash, 0.1);
          this.flashColor = c.accent;
          break;
        case 'drain':
          this.burst(Math.max(180, Math.min(356, x)), 962, c.danger, 18, 280, ['spark', 'dot'], 0.8, 3.6, 420);
          this.ring(Math.max(180, Math.min(356, x)), 958, 16, c.danger, 180, 0.55, 4);
          this.shake = Math.min(14, this.shake + 6);
          this.flash = Math.max(this.flash, 0.26);
          this.flashColor = c.danger;
          break;
        case 'bonus':
          this.popup(268, 802, ev.text ?? 'BONUS', lighten(c.accent, 0.2), 19, 900, 1.2);
          break;
        case 'ballSearch':
          this.ring(x, y, 18, c.accent, 160, 0.5, 3);
          break;
        case 'escape':
          this.burst(x, y, c.danger, 24, 320, ['spark', 'dot'], 0.9, 4, 200);
          this.popup(268, 520, 'BALL ESCAPED', c.danger, 22, 900, 1.4);
          this.flash = 0.5;
          this.flashColor = c.danger;
          break;
        default:
          break;
      }
    }
  }

  render(engine: PinballEngine, dt: number): void {
    this.resize();
    const ctx = this.ctx;
    const c = this.colors;
    const step = Math.max(0, Math.min(0.05, dt));
    const time = engine.time;

    // Sim FX decay.
    this.shake *= Math.exp(-step * 7.5);
    if (this.shake < 0.05) this.shake = 0;
    this.flash *= Math.exp(-step * 4.2);
    if (this.flash < 0.01) this.flash = 0;
    if (this.banner) {
      this.banner.life -= step;
      if (this.banner.life <= 0) this.banner = null;
    }
    for (const m of this.motes) {
      m.y -= (m.vy + Math.sin(time * 0.8 + m.phase) * 3) * step;
      m.x += (m.vx + Math.cos(time * 0.6 + m.phase) * 4) * step;
      if (m.y < 52) {
        m.y = 960;
        m.x = 34 + this.rand() * 532;
      }
      if (m.x < 26) m.x = 574;
      if (m.x > 574) m.x = 26;
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= step;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * step;
      const d = Math.max(0, 1 - p.drag * step);
      p.vx *= d;
      p.vy *= d;
      p.x += p.vx * step;
      p.y += p.vy * step;
      p.rot += p.rotV * step;
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= step;
      if (r.life <= 0) {
        this.rings.splice(i, 1);
        continue;
      }
      r.r += r.vr * step;
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.life -= step;
      if (p.life <= 0) {
        this.popups.splice(i, 1);
        continue;
      }
      p.y += p.vy * step;
      p.vy *= Math.max(0, 1 - 1.3 * step);
    }

    const sx = this.vw / TABLE_W;
    const sy = this.vh / TABLE_H;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#05040c';
    ctx.fillRect(0, 0, this.vw, this.vh);
    ctx.setTransform(sx, 0, 0, sy, 0, 0);

    // Screen shake happens inside the glass.
    const shx = this.shake > 0 ? Math.sin(time * 93) * this.shake * 0.65 : 0;
    const shy = this.shake > 0 ? Math.cos(time * 117) * this.shake * 0.65 : 0;
    ctx.save();
    ctx.translate(shx, shy);

    ctx.drawImage(this.bg, 0, 0, TABLE_W, TABLE_H);

    this.drawMotes(ctx, time);
    this.drawAmbientGlow(ctx, engine, time);
    this.drawLanes(ctx, engine.lanes, time);
    this.drawSaucers(ctx, engine.saucers, engine, time);
    this.drawSpinners(ctx, engine.spinners, time);
    this.drawDrainPit(ctx);
    this.drawWalls(ctx, engine, time);
    this.drawGate(ctx, time);
    this.drawDropTargets(ctx, engine.dropTargets, engine.banks, time);
    this.drawStandups(ctx, engine.standups, time);
    this.drawPosts(ctx, engine.posts);
    this.drawSlingshots(ctx, engine.slingshots, time);
    this.drawBumpers(ctx, engine.bumpers, time);
    this.drawPlunger(ctx, engine);
    this.drawFlippers(ctx, engine, time);
    this.drawBall(ctx, engine, time);
    this.drawRings(ctx);
    this.drawParticles(ctx);
    this.drawPopups(ctx);
    this.drawBanner(ctx, time);

    ctx.restore();

    this.drawOverlays(ctx, engine, time);
  }

  private drawMotes(ctx: CanvasRenderingContext2D, time: number): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const m of this.motes) {
      const tw = 0.55 + 0.45 * Math.sin(time * 1.3 + m.phase);
      ctx.fillStyle = rgba(m.color, m.alpha * tw);
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawAmbientGlow(ctx: CanvasRenderingContext2D, engine: PinballEngine, time: number): void {
    const c = this.colors;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // Slow sweep across the upper arch.
    const sweepX = 268 + Math.sin(time * 0.35) * 170;
    const rg = ctx.createRadialGradient(sweepX, 110, 4, sweepX, 110, 190);
    rg.addColorStop(0, rgba(c.secondary, 0.1));
    rg.addColorStop(1, rgba(c.secondary, 0));
    ctx.fillStyle = rg;
    ctx.fillRect(40, 40, 520, 320);

    // Pulsing heat behind the saucers.
    for (const s of engine.saucers) {
      const pulse = 0.15 + 0.06 * Math.sin(time * 2.2 + s.x * 0.01) + s.flash * 0.35;
      const g = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, s.r * 3.3);
      g.addColorStop(0, rgba(s.color, pulse));
      g.addColorStop(1, rgba(s.color, 0));
      ctx.fillStyle = g;
      ctx.fillRect(s.x - s.r * 3.4, s.y - s.r * 3.4, s.r * 6.8, s.r * 6.8);
    }
    ctx.restore();
  }

  private drawLanes(ctx: CanvasRenderingContext2D, lanes: LaneState[], time: number): void {
    const c = this.colors;
    for (const l of lanes) {
      const breathe = 0.5 + 0.5 * Math.sin(time * 2 + l.order * 0.9);
      ctx.save();
      if (l.lit) {
        ctx.shadowColor = l.color;
        ctx.shadowBlur = 18 + l.flash * 16;
      }
      const rg = ctx.createRadialGradient(l.x, l.y - l.r * 0.35, 1, l.x, l.y, l.r);
      if (l.lit) {
        rg.addColorStop(0, rgba(lighten(l.color, 0.5), 0.95));
        rg.addColorStop(0.55, rgba(l.color, 0.65));
        rg.addColorStop(1, rgba(darken(l.color, 0.45), 0.72));
      } else {
        rg.addColorStop(0, rgba(c.surfaceAlt, 0.85));
        rg.addColorStop(1, 'rgba(6,5,18,0.85)');
      }
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = l.lit ? rgba('#ffffff', 0.8) : rgba(l.color, 0.45 + breathe * 0.2);
      ctx.lineWidth = l.lit ? 2.4 : 1.8;
      ctx.stroke();
      ctx.strokeStyle = rgba(l.color, 0.28);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(l.x, l.y, l.r + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = l.lit ? '#0b0618' : rgba(l.color, 0.82);
      ctx.font = '900 15px Orbitron, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(l.label.slice(0, 2), l.x, l.y + 1);
      ctx.restore();
    }
  }

  private drawSaucers(ctx: CanvasRenderingContext2D, saucers: SaucerState[], engine: PinballEngine, time: number): void {
    const c = this.colors;
    for (const s of saucers) {
      const R = s.r;
      const spin = time * (1.4 + s.flash * 5) + s.x * 0.02;
      ctx.save();
      // Base dish.
      const halo = ctx.createRadialGradient(s.x, s.y, R * 0.3, s.x, s.y, R * 2.3);
      halo.addColorStop(0, rgba(s.color, 0.25 + s.flash * 0.35));
      halo.addColorStop(0.55, rgba(s.color, 0.1 + s.flash * 0.15));
      halo.addColorStop(1, rgba(s.color, 0));
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(s.x, s.y, R * 2.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(4,3,12,0.94)';
      ctx.beginPath();
      ctx.arc(s.x, s.y, R * 1.14, 0, Math.PI * 2);
      ctx.fill();

      const dish = ctx.createRadialGradient(s.x - R * 0.25, s.y - R * 0.3, 2, s.x, s.y, R * 1.1);
      dish.addColorStop(0, rgba(darken(s.color, 0.25), 0.9));
      dish.addColorStop(0.55, rgba(darken(s.color, 0.58), 0.92));
      dish.addColorStop(1, 'rgba(3,2,10,0.98)');
      ctx.fillStyle = dish;
      ctx.beginPath();
      ctx.arc(s.x, s.y, R, 0, Math.PI * 2);
      ctx.fill();

      // Swirling spiral arms.
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(spin);
      ctx.lineCap = 'round';
      for (let k = 0; k < 4; k++) {
        const a0 = (k / 4) * Math.PI * 2;
        ctx.strokeStyle = rgba(lighten(s.color, 0.25), 0.58 + s.flash * 0.35);
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (let j = 0; j <= 14; j++) {
          const t = j / 14;
          const ang = a0 + t * 1.7;
          const rad = R * (0.18 + t * 0.76);
          const px = Math.cos(ang) * rad;
          const py = Math.sin(ang) * rad;
          if (j === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.restore();

      // Center well.
      const well = ctx.createRadialGradient(s.x, s.y, 1, s.x, s.y, R * 0.45);
      well.addColorStop(0, '#000000');
      well.addColorStop(0.65, rgba(darken(s.color, 0.78), 1));
      well.addColorStop(1, rgba(s.color, 0.55));
      ctx.fillStyle = well;
      ctx.beginPath();
      ctx.arc(s.x, s.y, R * 0.44, 0, Math.PI * 2);
      ctx.fill();

      // Rings.
      ctx.shadowColor = s.color;
      ctx.shadowBlur = 16 + s.flash * 14;
      ctx.strokeStyle = rgba(s.color, 0.95);
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, R * 1.08, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = rgba('#ffffff', 0.55);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, R * 1.04, 0, Math.PI * 2);
      ctx.stroke();

      // Bulb ticks.
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + spin * 0.15;
        const px = s.x + Math.cos(a) * R * 1.24;
        const py = s.y + Math.sin(a) * R * 1.24;
        ctx.fillStyle = rgba(i % 2 ? c.accent : c.text, 0.35 + 0.3 * Math.sin(time * 3 + i) + s.flash * 0.3);
        ctx.beginPath();
        ctx.arc(px, py, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Hold progress arc.
      if (s.held) {
        const p = 1 - Math.max(0, s.holdTimer) / Math.max(0.01, s.hold);
        ctx.strokeStyle = rgba(c.accent, 0.95);
        ctx.lineWidth = 3.4;
        ctx.lineCap = 'round';
        ctx.shadowColor = c.accent;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(s.x, s.y, R * 1.38, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      // Label.
      ctx.font = '800 9px Orbitron, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = rgba(lighten(s.color, 0.35), 0.95);
      ctx.shadowColor = s.color;
      ctx.shadowBlur = 8;
      ctx.fillText(s.label.toUpperCase(), s.x, s.y - R * 1.48);
      ctx.shadowBlur = 0;
      ctx.restore();
    }
    void engine;
  }

  private drawSpinners(ctx: CanvasRenderingContext2D, spinners: SpinnerState[], time: number): void {
    const c = this.colors;
    for (const s of spinners) {
      const R = s.width * 0.34;
      ctx.save();
      const halo = ctx.createRadialGradient(s.x, s.y, 1, s.x, s.y, R * 2.4);
      halo.addColorStop(0, rgba(s.color, 0.18 + s.flash * 0.3));
      halo.addColorStop(1, rgba(s.color, 0));
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(s.x, s.y, R * 2.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(6,4,16,0.82)';
      ctx.beginPath();
      ctx.arc(s.x, s.y, R * 1.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rgba(s.color, 0.75);
      ctx.lineWidth = 2;
      ctx.shadowColor = s.color;
      ctx.shadowBlur = 8;
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      for (let k = 0; k < 3; k++) {
        ctx.rotate((Math.PI * 2) / 3);
        const g = ctx.createLinearGradient(0, 0, R * 1.25, 0);
        g.addColorStop(0, rgba(darken(s.color, 0.2), 0.95));
        g.addColorStop(0.7, rgba(s.color, 0.95));
        g.addColorStop(1, rgba(lighten(s.color, 0.55), 0.95));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, -R * 0.22);
        ctx.quadraticCurveTo(R * 0.8, -R * 0.46, R * 1.28, 0);
        ctx.quadraticCurveTo(R * 0.8, R * 0.46, 0, R * 0.22);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = rgba('#ffffff', 0.36);
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rgba(s.color, 0.9);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 4.8, 0, Math.PI * 2);
      ctx.stroke();

      // Spinner gate indicator (faint laser line).
      const dx = Math.cos(Math.atan2(s.diry, s.dirx));
      const dy = Math.sin(Math.atan2(s.diry, s.dirx));
      ctx.strokeStyle = rgba(s.color, 0.18 + s.flash * 0.4);
      ctx.setLineDash([3, 5]);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(s.x - dx * s.width * 0.5, s.y - dy * s.width * 0.5);
      ctx.lineTo(s.x + dx * s.width * 0.5, s.y + dy * s.width * 0.5);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.font = '800 8px Orbitron, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = rgba(lighten(s.color, 0.3), 0.8);
      ctx.fillText(`${s.label.toUpperCase()} ${s.spins}`, s.x, s.y + R * 1.95);
      ctx.restore();
      void c;
      void time;
    }
  }

  private drawDrainPit(ctx: CanvasRenderingContext2D): void {
    const c = this.colors;
    ctx.save();
    const g = ctx.createLinearGradient(0, 930, 0, 1000);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.8)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(164, 930);
    ctx.lineTo(372, 930);
    ctx.lineTo(378, 1000);
    ctx.lineTo(158, 1000);
    ctx.closePath();
    ctx.fill();
    // Drain teeth / warning chevrons.
    for (let i = 0; i < 5; i++) {
      const x = 212 + i * 27;
      ctx.strokeStyle = rgba(c.danger, 0.3 + 0.14 * Math.sin(i * 1.3));
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - 7, 958);
      ctx.lineTo(x, 967);
      ctx.lineTo(x + 7, 958);
      ctx.stroke();
    }
    ctx.restore();
  }

  private strokeGlowPath(ctx: CanvasRenderingContext2D, pts: { x: number; y: number }[], color: string, glow: string, width: number, blur: number, alpha = 1): void {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.strokeStyle = rgba(glow, 0.38);
    ctx.lineWidth = width + 8;
    ctx.shadowColor = glow;
    ctx.shadowBlur = blur;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = darken(glow, 0.84);
    ctx.lineWidth = width + 2.2;
    ctx.stroke();
    ctx.strokeStyle = rgba(color, 0.98);
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffffff', 0.62);
    ctx.lineWidth = Math.max(1, width * 0.28);
    ctx.stroke();
    ctx.restore();
  }

  private drawWalls(ctx: CanvasRenderingContext2D, engine: PinballEngine, time: number): void {
    const c = this.colors;
    // Aprons below the flipper pivots.
    for (const pts of [engine.leftApron, engine.rightApron]) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.beginPath();
      pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.strokeStyle = 'rgba(4,5,12,0.95)';
      ctx.lineWidth = 13;
      ctx.stroke();
      ctx.strokeStyle = rgba(c.wall, 0.35);
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = rgba('#ffffff', 0.22);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
    // Outer shell.
    this.strokeGlowPath(ctx, engine.shellOuter, c.wall, c.wallGlow, 7.4, 20);
    // Flipper guides.
    const guideColor = c.secondary;
    this.strokeGlowPath(ctx, engine.leftGuide, guideColor, c.wallGlow, 7, 17);
    this.strokeGlowPath(ctx, engine.rightGuide, guideColor, c.wallGlow, 7, 17);
    // Extra walls from JSON.
    for (const w of engine.walls) {
      this.drawWall(ctx, w, time);
    }
    // Small endcaps at guides.
    ctx.save();
    ctx.fillStyle = rgba(c.wall, 0.9);
    for (const p of [engine.leftGuide[1], engine.rightGuide[1]]) {
      ctx.shadowColor = c.wallGlow;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawWall(ctx: CanvasRenderingContext2D, w: WallState, time: number): void {
    const e = engineTimeMod(time, w.id.length);
    if (w.style === 'rubber') {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      w.points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.strokeStyle = rgba(w.color, 0.35);
      ctx.lineWidth = w.thickness + 5;
      ctx.stroke();
      ctx.strokeStyle = w.color;
      ctx.lineWidth = w.thickness;
      ctx.stroke();
      ctx.strokeStyle = rgba('#ffffff', 0.4);
      ctx.lineWidth = Math.max(1.2, w.thickness * 0.25);
      ctx.setLineDash([5, 6]);
      ctx.stroke();
      ctx.restore();
    } else if (w.style === 'metal') {
      this.strokeGlowPath(ctx, w.points, '#cbd6e8', w.color, w.thickness, 8);
    } else {
      this.strokeGlowPath(ctx, w.points, w.color, w.color, w.thickness, 14 + 3 * Math.sin(e));
    }
  }

  private drawGate(ctx: CanvasRenderingContext2D, time: number): void {
    const c = this.colors;
    ctx.save();
    const pulse = 0.45 + 0.2 * Math.sin(time * 3);
    ctx.strokeStyle = rgba(c.accent, pulse);
    ctx.lineWidth = 2.2;
    ctx.setLineDash([7, 5]);
    ctx.shadowColor = c.accent;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(520, 200);
    ctx.lineTo(574, 200);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.shadowBlur = 0;
    ctx.fillStyle = rgba(c.accent, 0.85);
    ctx.beginPath();
    ctx.arc(518, 200, 3.2, 0, Math.PI * 2);
    ctx.fill();
    // little arrow pointing up into the arch
    ctx.strokeStyle = rgba(c.accent, 0.55);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(546, 190);
    ctx.lineTo(542, 196);
    ctx.lineTo(550, 196);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  private drawDropTargets(ctx: CanvasRenderingContext2D, targets: DropTargetState[], banks: BankState[], time: number): void {
    const c = this.colors;
    for (const t of targets) {
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.rotate(Math.atan2(t.dy, t.dx));
      const L = t.halfLen * 2;
      const H = t.thickness;
      if (t.down) {
        ctx.strokeStyle = rgba(c.muted, 0.35);
        ctx.lineWidth = 1.6;
        rr(ctx, -t.halfLen, -1.2, L, 2.4, 1.2);
        ctx.stroke();
        ctx.fillStyle = rgba(t.color, 0.2);
        ctx.beginPath();
        ctx.arc(-t.halfLen + 2, 0, 1.6, 0, Math.PI * 2);
        ctx.arc(t.halfLen - 2, 0, 1.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        continue;
      }
      // Shadow.
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      rr(ctx, -t.halfLen + 2, -H / 2 + 3, L, H, 4);
      ctx.fill();
      // Glow body.
      ctx.shadowColor = t.color;
      ctx.shadowBlur = 10 + t.flash * 18;
      const g = ctx.createLinearGradient(0, -H / 2, 0, H / 2);
      g.addColorStop(0, lighten(t.color, 0.15 + t.flash * 0.4));
      g.addColorStop(0.5, t.color);
      g.addColorStop(1, darken(t.color, 0.45));
      ctx.fillStyle = g;
      rr(ctx, -t.halfLen, -H / 2, L, H, 4);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = rgba('#ffffff', 0.52 + t.flash * 0.3);
      ctx.lineWidth = 1.3;
      ctx.stroke();
      if (t.flash > 0.05) {
        ctx.fillStyle = rgba('#ffffff', t.flash * 0.6);
        rr(ctx, -t.halfLen + 2, -H / 2 + 2, L - 4, H - 4, 2);
        ctx.fill();
      }
      ctx.restore();
    }
    // Reset countdown pips above each bank for the bank nearest the top target.
    for (const bank of banks) {
      if (bank.resetTimer <= 0) continue;
      const first = bank.targets[0];
      if (!first) continue;
      const k = 1 - bank.resetTimer / 1.6;
      ctx.save();
      ctx.translate(first.x, first.y - first.halfLen - 12);
      ctx.strokeStyle = rgba(bank.color, 0.35);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = lighten(bank.color, 0.25);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 5, -Math.PI / 2, -Math.PI / 2 + Math.max(0, Math.min(1, k)) * Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    void c;
    void time;
  }

  private drawStandups(ctx: CanvasRenderingContext2D, standups: StandupState[], time: number): void {
    const c = this.colors;
    for (const t of standups) {
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.rotate(Math.atan2(t.dy, t.dx));
      const L = t.halfLen * 2;
      const H = t.thickness;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      rr(ctx, -t.halfLen + 2, -H / 2 + 3, L, H, H / 2);
      ctx.fill();
      ctx.shadowColor = t.color;
      ctx.shadowBlur = 9 + t.flash * 20;
      const g = ctx.createLinearGradient(0, -H / 2, 0, H / 2);
      g.addColorStop(0, lighten(t.color, 0.35 + t.flash * 0.35));
      g.addColorStop(0.5, t.color);
      g.addColorStop(1, darken(t.color, 0.5));
      ctx.fillStyle = g;
      rr(ctx, -t.halfLen, -H / 2, L, H, H / 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = rgba('#ffffff', 0.55);
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // Inner bright core.
      ctx.fillStyle = rgba('#ffffff', 0.38 + t.flash * 0.5);
      rr(ctx, -t.halfLen + 6, -1.3, L - 12, 2.6, 1.3);
      ctx.fill();
      // Notches.
      ctx.fillStyle = rgba(darken(t.color, 0.65), 0.9);
      ctx.beginPath();
      ctx.arc(-t.halfLen + 6, 0, 1.6, 0, Math.PI * 2);
      ctx.arc(t.halfLen - 6, 0, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // Label under the standup.
      ctx.save();
      ctx.font = '800 8px Orbitron, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = rgba(lighten(t.color, 0.35), 0.85);
      ctx.shadowColor = t.color;
      ctx.shadowBlur = 6 * (0.5 + 0.5 * Math.sin(time * 2 + t.x));
      ctx.fillText(t.label.toUpperCase(), t.x, t.y + 15);
      ctx.restore();
    }
    void c;
  }

  private drawPosts(ctx: CanvasRenderingContext2D, posts: { x: number; y: number; r: number; color: string; flash: number }[]): void {
    for (const p of posts) {
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.beginPath();
      ctx.arc(p.x + 2, p.y + 3, p.r + 2.5, 0, Math.PI * 2);
      ctx.fill();
      const g = ctx.createRadialGradient(p.x - p.r * 0.35, p.y - p.r * 0.35, 1, p.x, p.y, p.r + 2);
      g.addColorStop(0, lighten(p.color, 0.55));
      g.addColorStop(0.55, p.color);
      g.addColorStop(1, darken(p.color, 0.55));
      ctx.fillStyle = g;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 7 + p.flash * 10;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = rgba('#ffffff', 0.5);
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.fillStyle = 'rgba(8,8,18,0.9)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgba('#ffffff', 0.6);
      ctx.beginPath();
      ctx.arc(p.x - p.r * 0.12, p.y - p.r * 0.14, Math.max(0.7, p.r * 0.13), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawSlingshots(ctx: CanvasRenderingContext2D, slings: SlingshotState[], time: number): void {
    const c = this.colors;
    for (const s of slings) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 3 + s.a.x * 0.05);
      ctx.save();
      // Triangle body.
      const g = ctx.createLinearGradient(s.a.x, s.a.y, s.b.x, s.c.y);
      g.addColorStop(0, rgba(c.surfaceAlt, 0.75));
      g.addColorStop(1, 'rgba(6,4,14,0.92)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(s.a.x, s.a.y);
      ctx.lineTo(s.b.x, s.b.y);
      ctx.lineTo(s.c.x, s.c.y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = rgba(s.color, 0.16 + s.flash * 0.2);
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Back rails.
      this.strokeGlowPath(ctx, [s.a, s.c, s.b], lighten(s.color, 0.1), s.color, 5.2, 10 + s.flash * 10);

      // Active rubber face.
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s.a.x, s.a.y);
      ctx.lineTo(s.b.x, s.b.y);
      ctx.strokeStyle = rgba(s.color, 0.45);
      ctx.lineWidth = 13 + s.flash * 4;
      ctx.shadowColor = s.color;
      ctx.shadowBlur = 14 + s.flash * 20;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#0a0714';
      ctx.lineWidth = 8.5;
      ctx.stroke();
      ctx.strokeStyle = lighten(s.color, 0.15 + s.flash * 0.5);
      ctx.lineWidth = 5.2 + pulse * 0.4;
      ctx.stroke();
      ctx.strokeStyle = rgba('#ffffff', 0.5 + s.flash * 0.4);
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Corner bolts.
      for (const p of [s.a, s.b, s.c]) {
        ctx.fillStyle = '#0b0716';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 6.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = rgba(lighten(s.color, 0.25), 0.85);
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = rgba('#ffffff', 0.55);
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Flash burst glow on the face.
      if (s.flash > 0.03) {
        const mx = (s.a.x + s.b.x) / 2;
        const my = (s.a.y + s.b.y) / 2;
        const rg = ctx.createRadialGradient(mx, my, 2, mx, my, 60);
        rg.addColorStop(0, rgba('#ffffff', s.flash * 0.5));
        rg.addColorStop(0.4, rgba(s.color, s.flash * 0.3));
        rg.addColorStop(1, rgba(s.color, 0));
        ctx.fillStyle = rg;
        ctx.fillRect(mx - 62, my - 62, 124, 124);
      }
      ctx.restore();
    }
  }

  private drawBumpers(ctx: CanvasRenderingContext2D, bumpers: BumperState[], time: number): void {
    const c = this.colors;
    for (const b of bumpers) {
      const f = b.flash;
      const idle = 0.5 + 0.5 * Math.sin(time * 2.2 + b.phase);
      ctx.save();
      // Wide halo.
      const haloR = b.r * (2.05 + f * 0.35);
      const halo = ctx.createRadialGradient(b.x, b.y, b.r * 0.4, b.x, b.y, haloR);
      halo.addColorStop(0, rgba(b.color, 0.26 + f * 0.42));
      halo.addColorStop(0.55, rgba(b.color, 0.08 + f * 0.18));
      halo.addColorStop(1, rgba(b.color, 0));
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(b.x, b.y, haloR, 0, Math.PI * 2);
      ctx.fill();

      // Shadow & base plate.
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.beginPath();
      ctx.arc(b.x + 3, b.y + 5, b.r + 6, 0, Math.PI * 2);
      ctx.fill();
      const plate = ctx.createRadialGradient(b.x - b.r * 0.35, b.y - b.r * 0.4, 2, b.x, b.y, b.r + 7);
      plate.addColorStop(0, mix(c.surfaceAlt, b.color, 0.4 + f * 0.2));
      plate.addColorStop(0.7, darken(mix(c.surface, b.color, 0.22), 0.25));
      plate.addColorStop(1, '#07050f');
      ctx.fillStyle = plate;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r + 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rgba(b.color, 0.4 + f * 0.4);
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Outer glowing ring.
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 16 + f * 24;
      ctx.strokeStyle = rgba(b.color, 0.9 + f * 0.1);
      ctx.lineWidth = 6.2 + f * 1.8;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = rgba(lighten(b.color, 0.65), 0.8);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r + 1.2, 0, Math.PI * 2);
      ctx.stroke();

      // Inner skirt.
      const skirt = ctx.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.35, 2, b.x, b.y, b.r - 4);
      skirt.addColorStop(0, rgba(lighten(b.color, 0.35 + f * 0.4), 0.9));
      skirt.addColorStop(0.55, rgba(b.color, 0.72));
      skirt.addColorStop(1, rgba(darken(b.color, 0.55), 0.96));
      ctx.fillStyle = skirt;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r - 5, 0, Math.PI * 2);
      ctx.fill();

      // Cap.
      const capR = b.r * 0.58;
      const cap = ctx.createRadialGradient(b.x - capR * 0.35, b.y - capR * 0.4, 1, b.x, b.y, capR);
      cap.addColorStop(0, lighten(b.color, 0.35 + f * 0.45));
      cap.addColorStop(0.35, mix(b.color, '#151126', 0.45));
      cap.addColorStop(1, '#0a0717');
      ctx.fillStyle = cap;
      ctx.beginPath();
      ctx.arc(b.x, b.y, capR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rgba('#ffffff', 0.45);
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Star emblem + label.
      ctx.fillStyle = rgba('#ffffff', 0.82 + f * 0.18);
      ctx.shadowColor = c.accent;
      ctx.shadowBlur = 5;
      star(ctx, b.x, b.y - capR * 0.16, capR * 0.46);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.font = '800 6.4px Orbitron, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = rgba('#ffffff', 0.85);
      ctx.fillText(b.label.toUpperCase().slice(0, 6), b.x, b.y + capR * 0.6);

      // Bulbs around the ring.
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        const px = b.x + Math.cos(a) * (b.r + 3.4);
        const py = b.y + Math.sin(a) * (b.r + 3.4);
        const glow = 0.35 + idle * 0.25 + f * 0.5;
        ctx.fillStyle = rgba(i % 2 ? '#ffffff' : lighten(b.color, 0.6), glow);
        ctx.beginPath();
        ctx.arc(px, py, 1.8 + f * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }

      // Widget gloss arc.
      ctx.strokeStyle = rgba('#ffffff', 0.34);
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r - 9, Math.PI * 1.08, Math.PI * 1.42);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawPlunger(ctx: CanvasRenderingContext2D, engine: PinballEngine): void {
    const c = this.colors;
    const k = engine.plungerKick;
    const capY = 951 - 8 * Math.sin(Math.min(1, k) * Math.PI);
    ctx.save();
    // Lane back plate.
    ctx.fillStyle = 'rgba(3,3,10,0.9)';
    rr(ctx, 528, 956, 36, 16, 4);
    ctx.fill();
    ctx.strokeStyle = rgba(c.wall, 0.3);
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // Spring.
    ctx.strokeStyle = rgba(c.muted, 0.8);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    const top = capY + 6;
    const bottom = 966;
    const coils = 6;
    for (let i = 0; i <= coils * 2; i++) {
      const t = i / (coils * 2);
      const y = top + (bottom - top) * t;
      const x = 546 + (i === 0 || i === coils * 2 ? 0 : i % 2 === 0 ? -9 : 9);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // Plunger cap.
    const cg = ctx.createLinearGradient(0, capY, 0, capY + 8);
    cg.addColorStop(0, '#ffffff');
    cg.addColorStop(0.4, c.ball);
    cg.addColorStop(1, '#5c6780');
    ctx.fillStyle = cg;
    ctx.shadowColor = c.accent;
    ctx.shadowBlur = 6 + k * 16;
    rr(ctx, 531, capY, 30, 8, 3.5);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = rgba('#ffffff', 0.5);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  private drawFlippers(ctx: CanvasRenderingContext2D, engine: PinballEngine, time: number): void {
    const c = this.colors;
    for (const f of engine.flippers) {
      const color = f.side === 'left' ? c.primary : c.secondary;
      const L = f.length;
      ctx.save();
      ctx.translate(f.px, f.py);
      ctx.rotate(f.angle);
      ctx.shadowColor = color;
      ctx.shadowBlur = (f.engaged ? 22 : 11) + f.flash * 8 + Math.sin(time * 2 + (f.side === 'left' ? 0 : 2)) * 1.5;
      const g = ctx.createLinearGradient(0, -12, 0, 12);
      g.addColorStop(0, lighten(color, 0.42 + f.flash * 0.3));
      g.addColorStop(0.45, color);
      g.addColorStop(1, darken(color, 0.52));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-6, -12.5);
      ctx.bezierCurveTo(L * 0.34, -13, L * 0.72, -9.5, L + 2, -7);
      ctx.quadraticCurveTo(L + 10.5, -4.8, L + 10.5, 0);
      ctx.quadraticCurveTo(L + 10.5, 4.8, L + 2, 7);
      ctx.bezierCurveTo(L * 0.72, 9.5, L * 0.34, 13, -6, 12.5);
      ctx.quadraticCurveTo(-15, 0, -6, -12.5);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = rgba('#ffffff', 0.58);
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Rubber edge.
      ctx.strokeStyle = rgba(lighten(color, 0.65), 0.85);
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(12, -10.2);
      ctx.bezierCurveTo(L * 0.4, -10.6, L * 0.75, -7.6, L + 2, -5.4);
      ctx.stroke();
      ctx.strokeStyle = rgba(darken(color, 0.7), 0.55);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(10, 9.4);
      ctx.bezierCurveTo(L * 0.45, 9.6, L * 0.75, 7.4, L + 1, 5.2);
      ctx.stroke();

      // Pivot hub.
      const hub = ctx.createRadialGradient(-3, -4, 1, 0, 0, 13);
      hub.addColorStop(0, lighten(color, 0.55));
      hub.addColorStop(0.5, darken(color, 0.35));
      hub.addColorStop(1, '#080612');
      ctx.fillStyle = hub;
      ctx.beginPath();
      ctx.arc(0, 0, 13.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rgba('#ffffff', 0.55);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#0a0715';
      ctx.beginPath();
      ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgba('#ffffff', 0.75);
      ctx.beginPath();
      ctx.arc(-1.2, -1.4, 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawBall(ctx: CanvasRenderingContext2D, engine: PinballEngine, time: number): void {
    const b = engine.ball;
    const c = this.colors;
    if (b.state === 'drained') {
      this.trail.length = 0;
      return;
    }
    // Held in a saucer: spiral ball effect.
    if (b.state === 'saucer') {
      const s = engine.saucers.find((x) => x.id === b.heldBy);
      if (!s) return;
      const p = 1 - Math.max(0, s.holdTimer) / Math.max(0.01, s.hold);
      const rad = s.r * (0.82 - p * 0.55);
      const ang = time * 11 + p * 16;
      const bx = s.x + Math.cos(ang) * rad;
      const by = s.y + Math.sin(ang) * rad;
      this.drawBallBody(ctx, bx, by, b.r * (0.86 - p * 0.2), time, 0.6);
      return;
    }

    // Trail.
    const last = this.trail[this.trail.length - 1];
    if (b.state === 'inPlay') {
      if (!last || Math.hypot(last.x - b.x, last.y - b.y) > 1.2) {
        this.trail.push({ x: b.x, y: b.y, life: 1 });
      }
    } else if (this.trail.length) {
      this.trail.shift();
    }
    if (this.trail.length > 20) this.trail.splice(0, this.trail.length - 20);
    for (let i = this.trail.length - 1; i >= 0; i--) {
      this.trail[i].life -= 0.085;
      if (this.trail[i].life <= 0) this.trail.splice(i, 1);
    }
    if (this.trail.length > 1) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.trail.length; i++) {
        const t = this.trail[i];
        const k = i / this.trail.length;
        const fast = Math.min(1, Math.hypot(b.vx, b.vy) / 1400);
        ctx.fillStyle = rgba(i % 2 ? c.secondary : c.primary, t.life * k * 0.2 * (0.4 + fast));
        ctx.beginPath();
        ctx.arc(t.x, t.y, b.r * (0.25 + k * 0.72), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Pulsing ready glow in the shooter lane.
    if (b.state === 'ready') {
      const a = 0.25 + 0.15 * Math.sin(time * 5);
      const rg = ctx.createRadialGradient(b.x, b.y, 4, b.x, b.y, 46);
      rg.addColorStop(0, rgba(c.accent, a));
      rg.addColorStop(1, rgba(c.accent, 0));
      ctx.fillStyle = rg;
      ctx.fillRect(b.x - 48, b.y - 48, 96, 96);
    }
    this.drawBallBody(ctx, b.x, b.y, b.r, time, 1);
  }

  private drawBallBody(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, time: number, glow: number): void {
    const c = this.colors;
    ctx.save();
    // Halo.
    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 3.2);
    halo.addColorStop(0, rgba(c.secondary, 0.24 * glow));
    halo.addColorStop(0.5, rgba(c.primary, 0.08 * glow));
    halo.addColorStop(1, rgba(c.primary, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, r * 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    // Contact shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.ellipse(x + r * 0.3, y + r * 0.5, r * 0.95, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    // Steel sphere.
    const g = ctx.createRadialGradient(x - r * 0.38, y - r * 0.42, r * 0.08, x + r * 0.08, y + r * 0.12, r * 1.12);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.18, lighten(c.ball, 0.3));
    g.addColorStop(0.5, c.ball);
    g.addColorStop(0.78, '#7f8aa6');
    g.addColorStop(1, '#1d2236');
    ctx.fillStyle = g;
    ctx.shadowColor = rgba(c.secondary, 0.7 * glow);
    ctx.shadowBlur = 14 * glow;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Colored rim reflection.
    const rim = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
    rim.addColorStop(0, rgba(c.secondary, 0.0));
    rim.addColorStop(0.55, rgba(c.secondary, 0.35));
    rim.addColorStop(0.8, rgba(c.primary, 0.55));
    rim.addColorStop(1, rgba(c.accent, 0.2));
    ctx.strokeStyle = rim;
    ctx.lineWidth = r * 0.14;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.91, 0, Math.PI * 2);
    ctx.stroke();

    // Rotation marks clipped inside the sphere.
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r * 0.96, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(x, y);
    ctx.rotate(-time * 2.2);
    ctx.strokeStyle = 'rgba(8,10,24,0.28)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.56, 0.2, 1.25);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.56, 3.34, 4.39);
    ctx.stroke();
    ctx.fillStyle = 'rgba(8,10,24,0.24)';
    ctx.beginPath();
    ctx.arc(r * 0.42, -r * 0.2, r * 0.13, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Specular highlights.
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.36, y - r * 0.42, r * 0.25, r * 0.15, -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.arc(x + r * 0.3, y + r * 0.42, r * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawRings(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const r of this.rings) {
      const a = Math.max(0, r.life / r.maxLife);
      ctx.strokeStyle = rgba(r.color, a * 0.75);
      ctx.lineWidth = r.width * (0.4 + a * 0.6);
      ctx.beginPath();
      ctx.arc(r.x, r.y, Math.max(1, r.r), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    for (const p of this.particles) {
      const a = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.globalAlpha = a;
      if (p.shape === 'spark') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = lighten(p.color, 0.3);
        ctx.lineWidth = Math.max(1, p.size * 0.55);
        ctx.lineCap = 'round';
        const len = Math.min(14, Math.hypot(p.vx, p.vy) * 0.035 + p.size);
        const ang = Math.atan2(p.vy, p.vx);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - Math.cos(ang) * len, p.y - Math.sin(ang) * len);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.42, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'dot') {
        ctx.globalCompositeOperation = 'lighter';
        const rg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 2.4);
        rg.addColorStop(0, rgba(lighten(p.color, 0.4), 0.95));
        rg.addColorStop(0.4, rgba(p.color, 0.6));
        rg.addColorStop(1, rgba(p.color, 0));
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 2.4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.shape === 'confetti' ? mix(p.color, '#ffffff', 0.15) : darken(p.color, 0.1);
        ctx.fillRect(-p.size, -p.size * 0.48, p.size * 2, p.size * 0.96);
        ctx.fillStyle = rgba('#ffffff', 0.55);
        ctx.fillRect(-p.size, -p.size * 0.48, p.size * 0.5, p.size * 0.96);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  private drawPopups(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const p of this.popups) {
      const t = 1 - p.life / p.maxLife;
      const alpha = p.life < p.maxLife * 0.3 ? p.life / (p.maxLife * 0.3) : Math.min(1, t * 9);
      const scale = t < 0.14 ? 0.72 + (t / 0.14) * 0.34 : 1.06 - Math.min(0.06, (t - 0.14) * 0.2);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(scale, scale);
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.font = `${p.weight} ${p.size}px Orbitron, sans-serif`;
      ctx.lineWidth = Math.max(2.6, p.size * 0.24);
      ctx.strokeStyle = 'rgba(5,4,14,0.86)';
      ctx.lineJoin = 'round';
      ctx.strokeText(p.text, 0, 0);
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 10;
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  private drawBanner(ctx: CanvasRenderingContext2D, time: number): void {
    const b = this.banner;
    if (!b) return;
    const age = b.maxLife - b.life;
    const inT = Math.min(1, age / 0.22);
    const outT = Math.min(1, Math.max(0, (b.life - 0.2) / 0.3));
    const alpha = Math.min(inT, outT);
    const scale = 0.55 + 0.55 * easeOutBack(inT) - 0.05 * Math.sin(time * 10) * (1 - inT);
    const c = this.colors;
    ctx.save();
    ctx.translate(268, 556);
    // sweeping light bar
    const grad = ctx.createLinearGradient(-260, 0, 260, 0);
    grad.addColorStop(0, rgba(c.accent, 0));
    grad.addColorStop(0.25, rgba(c.accent, 0.30 * alpha));
    grad.addColorStop(0.5, rgba('#ffffff', 0.38 * alpha));
    grad.addColorStop(0.75, rgba(c.primary, 0.30 * alpha));
    grad.addColorStop(1, rgba(c.primary, 0));
    ctx.fillStyle = grad;
    ctx.fillRect(-290, -37, 580, 78);
    ctx.strokeStyle = rgba(c.accent, 0.7 * alpha);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-230, -38);
    ctx.lineTo(230, -38);
    ctx.moveTo(-230, 38);
    ctx.lineTo(230, 38);
    ctx.stroke();

    ctx.globalAlpha = alpha;
    ctx.scale(scale, scale);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 46px Orbitron, sans-serif';
    const tg = ctx.createLinearGradient(0, -24, 0, 24);
    tg.addColorStop(0, '#ffffff');
    tg.addColorStop(0.45, lighten(b.color, 0.35));
    tg.addColorStop(1, b.color);
    ctx.lineWidth = 9;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(8,4,20,0.9)';
    ctx.strokeText(b.text, 0, -6);
    ctx.shadowColor = b.color;
    ctx.shadowBlur = 28;
    ctx.fillStyle = tg;
    ctx.fillText(b.text, 0, -6);
    ctx.shadowBlur = 0;
    ctx.font = '800 22px Orbitron, sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(8,4,20,0.9)';
    ctx.strokeText(`+${b.points.toLocaleString('en-US')}`, 0, 31);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`+${b.points.toLocaleString('en-US')}`, 0, 31);
    ctx.restore();
  }

  private drawOverlays(ctx: CanvasRenderingContext2D, engine: PinballEngine, time: number): void {
    const c = this.colors;
    ctx.save();
    // Event flash.
    if (this.flash > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(268, 480, 40, 268, 480, 620);
      g.addColorStop(0, rgba(this.flashColor, this.flash * 0.3));
      g.addColorStop(0.6, rgba(this.flashColor, this.flash * 0.13));
      g.addColorStop(1, rgba(this.flashColor, 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 600, 1000);
      ctx.restore();
    }
    // Ball light on the glass.
    const b = engine.ball;
    if (b.state !== 'drained') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(b.x, b.y, 4, b.x, b.y, 120);
      g.addColorStop(0, rgba(c.text, 0.08));
      g.addColorStop(0.4, rgba(c.secondary, 0.035));
      g.addColorStop(1, rgba(c.secondary, 0));
      ctx.fillStyle = g;
      ctx.fillRect(Math.max(0, b.x - 130), Math.max(0, b.y - 130), 260, 260);
      ctx.restore();
    }

    // Glass glare bands.
    const glare = ctx.createLinearGradient(0, 0, 560, 520);
    glare.addColorStop(0, 'rgba(255,255,255,0.075)');
    glare.addColorStop(0.42, 'rgba(255,255,255,0.012)');
    glare.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glare;
    ctx.beginPath();
    ctx.moveTo(30, 26);
    ctx.lineTo(270, 26);
    ctx.lineTo(120, 560);
    ctx.lineTo(30, 560);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    ctx.beginPath();
    ctx.moveTo(296, 26);
    ctx.lineTo(350, 26);
    ctx.lineTo(200, 560);
    ctx.lineTo(154, 560);
    ctx.closePath();
    ctx.fill();

    // Edge vignette.
    const vg = ctx.createRadialGradient(300, 500, 250, 300, 500, 650);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(0.75, 'rgba(0,0,0,0.14)');
    vg.addColorStop(1, 'rgba(0,0,0,0.52)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, 600, 1000);
    ctx.restore();
    void time;
  }
}

function engineTimeMod(time: number, salt: number): number {
  return time * 1.4 + salt;
}

function easeOutBack(x: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const t = Math.max(0, Math.min(1, x));
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}
