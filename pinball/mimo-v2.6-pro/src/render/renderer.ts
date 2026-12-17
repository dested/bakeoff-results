import { flipperTip, type PinballGame, type FlipperRuntime } from '../engine/game';
import type { Bumper } from '../engine/physics';
import type { GameEvent, TableDef, WallDef } from '../engine/types';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  glow: boolean;
}

interface Popup {
  x: number;
  y: number;
  text: string;
  life: number;
  color: string;
  size: number;
}

interface TrailPoint {
  x: number;
  y: number;
}

export interface Layout {
  scale: number;
  ox: number;
  oy: number;
  tableW: number;
  tableH: number;
  cw: number;
  ch: number;
}

export class Renderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private particles: Particle[] = [];
  private popups: Popup[] = [];
  private trail: TrailPoint[] = [];
  private time = 0;
  private lastLayout: Layout | null = null;
  /** film mode draws a wider stage with side panels */
  stage: boolean;

  constructor(canvas: HTMLCanvasElement, stage = false) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.stage = stage;
  }

  resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    const W = Math.max(2, Math.round(w * dpr));
    const H = Math.max(2, Math.round(h * dpr));
    if (this.canvas.width !== W || this.canvas.height !== H) {
      this.canvas.width = W;
      this.canvas.height = H;
    }
  }

  private layout(table: TableDef): Layout {
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    const pad = 0.035;
    let scale = Math.min((ch * (1 - pad * 2)) / table.height, (cw * (1 - pad * 2)) / table.width);
    // on wide screens, prefer a tall table with room for side panels
    const maxScale = (ch * 0.95) / table.height;
    scale = Math.min(scale, maxScale);
    const tableW = table.width * scale;
    const tableH = table.height * scale;
    const ox = (cw - tableW) / 2;
    const oy = (ch - tableH) / 2;
    return { scale, ox, oy, tableW, tableH, cw, ch };
  }

  draw(game: PinballGame, dt: number): void {
    this.resize();
    this.time += dt;
    const ctx = this.ctx;
    const table = game.table;
    const L = this.layout(table);
    this.lastLayout = L;

    // particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 620 * dt;
      p.vx *= 1 - 0.9 * dt;
      p.vy *= 1 - 0.9 * dt;
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.life -= dt;
      p.y -= 34 * dt;
      if (p.life <= 0) this.popups.splice(i, 1);
    }

    // ball trail
    const ball = game.ball;
    if (ball) {
      this.trail.push({ x: ball.x, y: ball.y });
      if (this.trail.length > 16) this.trail.shift();
    } else if (this.trail.length) {
      this.trail.shift();
    }

    this.drawBackground(L, game);
    ctx.save();
    if (game.shake > 0.001) {
      const s = game.shake * game.shake * 9;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }
    this.drawPlayfield(L, table, game);
    ctx.restore();
    this.drawHud(L, game);
  }

  handleEvents(events: GameEvent[], game: PinballGame): void {
    for (const e of events) {
      switch (e.kind) {
        case 'bumper':
          this.burst(e.x, e.y, e.color ?? '#ffd166', 16, 420);
          if (e.points) this.popup(e.x, e.y - 26, `+${e.points}`, e.color ?? '#ffd166', 30);
          break;
        case 'sling':
          this.burst(e.x, e.y, '#ff4d9e', 12, 380);
          if (e.points) this.popup(e.x, e.y - 20, `+${e.points}`, '#ff7ab8', 24);
          break;
        case 'target':
          this.burst(e.x, e.y, e.color ?? '#ffd166', 14, 340);
          if (e.points) this.popup(e.x, e.y - 24, `+${e.points}`, e.color ?? '#ffd166', 30);
          break;
        case 'drain':
          this.burst(e.x, e.y, '#ff5c5c', 26, 520);
          this.popup(game.table.width / 2, game.table.height * 0.55, 'BALL LOST', '#ff8080', 40);
          break;
        case 'launch':
          this.burst(e.x, e.y, '#7cf9ff', 18, 300);
          break;
        case 'wall':
          if (e.power > 300) this.burst(e.x, e.y, '#66f2ff', 5, 180);
          break;
        case 'gameover':
          this.popup(game.table.width / 2, game.table.height * 0.45, 'GAME OVER', '#ffd166', 56);
          break;
        default:
          break;
      }
    }
  }

  private burst(x: number, y: number, color: string, n: number, speed: number): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.25 + Math.random() * 0.85);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: 0.35 + Math.random() * 0.5,
        maxLife: 0.85,
        size: 1.6 + Math.random() * 3.2,
        color,
        glow: Math.random() > 0.35,
      });
    }
    if (this.particles.length > 420) this.particles.splice(0, this.particles.length - 420);
  }

  private popup(x: number, y: number, text: string, color: string, size: number): void {
    this.popups.push({ x, y, text, life: 0.95, color, size });
    if (this.popups.length > 24) this.popups.shift();
  }

  // ------------------------------------------------------------- background
  private drawBackground(L: Layout, game: PinballGame): void {
    const ctx = this.ctx;
    const th = game.table.theme;
    const g = ctx.createLinearGradient(0, 0, 0, L.ch);
    g.addColorStop(0, th.bg[0]);
    g.addColorStop(0.55, th.bg[1]);
    g.addColorStop(1, th.bg[2]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, L.cw, L.ch);

    // slow parallax starfield / grid
    ctx.save();
    ctx.globalAlpha = 0.5;
    const t = this.time * 0.25;
    for (let i = 0; i < 64; i++) {
      const seed = i * 137.508;
      const x = ((seed * 71.3) % L.cw + t * (8 + (i % 5) * 12)) % L.cw;
      const y = ((seed * 37.7) % L.ch);
      const r = 0.6 + (i % 3) * 0.55;
      ctx.fillStyle = i % 5 === 0 ? th.wallGlow : th.accent;
      ctx.globalAlpha = 0.14 + 0.16 * Math.sin(this.time * 1.7 + i);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // vignette
    const v = ctx.createRadialGradient(L.cw / 2, L.ch / 2, L.ch * 0.25, L.cw / 2, L.ch / 2, L.ch * 0.85);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, L.cw, L.ch);

    // floor glow under the table
    const fg = ctx.createRadialGradient(
      L.ox + L.tableW / 2,
      L.oy + L.tableH * 0.98,
      10,
      L.ox + L.tableW / 2,
      L.oy + L.tableH * 0.98,
      L.tableW * 1.15,
    );
    fg.addColorStop(0, hexA(th.wallGlow, 0.16));
    fg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(0, 0, L.cw, L.ch);
  }

  // --------------------------------------------------------------- playfield
  private drawPlayfield(L: Layout, table: TableDef, game: PinballGame): void {
    const ctx = this.ctx;
    const th = table.theme;
    ctx.save();
    ctx.translate(L.ox, L.oy);
    ctx.scale(L.scale, L.scale);

    // playfield slab
    const r = 26;
    roundRect(ctx, 2, 2, table.width - 4, table.height - 4, r);
    const pg = ctx.createLinearGradient(0, 0, 0, table.height);
    pg.addColorStop(0, th.playfield[0]);
    pg.addColorStop(0.5, th.playfield[1]);
    pg.addColorStop(1, th.playfield[2]);
    ctx.fillStyle = pg;
    ctx.fill();

    // subtle radial sheen
    const sg = ctx.createRadialGradient(
      table.width * 0.5,
      table.height * 0.28,
      40,
      table.width * 0.5,
      table.height * 0.28,
      table.width * 0.95,
    );
    sg.addColorStop(0, hexA(th.wallGlow, 0.1));
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg;
    ctx.fill();

    // decorative arcs
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.strokeStyle = th.wall;
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(table.width / 2, table.height * 0.42, 120 + i * 68, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
    }
    ctx.restore();

    // lane arrows in the shooter lane
    this.drawShooterLane(table);

    // walls
    for (const w of table.walls) this.drawWall(w, th);

    // gate
    // bumpers
    for (const b of gameBumpers(table, game)) this.drawBumper(b, th);

    // flippers
    for (const f of game.flippers) this.drawFlipper(f, th);

    // ball trail
    if (this.trail.length > 1) {
      for (let i = 1; i < this.trail.length; i++) {
        const a = i / this.trail.length;
        const p0 = this.trail[i - 1];
        const p1 = this.trail[i];
        ctx.strokeStyle = hexA(th.trail, 0.22 * a);
        ctx.lineWidth = table.ballRadius * 2 * a;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
    }

    // ball
    if (game.ball) this.drawBall(game.ball.x, game.ball.y, game.ball.r, th, game);

    // particles
    for (const p of this.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a * (p.glow ? 1 : 0.75);
      ctx.fillStyle = p.color;
      if (p.glow) {
        ctx.shadowBlur = 12;
        ctx.shadowColor = p.color;
      }
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.5 + a * 0.7), 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1;

    // popups
    for (const p of this.popups) {
      const a = Math.min(1, p.life * 1.6);
      ctx.globalAlpha = a;
      ctx.font = `700 ${p.size}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;

    // plunger
    this.drawPlunger(table, game, th);

    ctx.restore();
  }

  private drawShooterLane(table: TableDef): void {
    const ctx = this.ctx;
    const th = table.theme;
    const x0 = 470;
    const x1 = 528;
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, hexA(th.wallGlow, 0.12));
    g.addColorStop(1, hexA(th.wallGlow, 0.02));
    ctx.fillStyle = g;
    ctx.fillRect(x0, 262, x1 - x0, 668);
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = hexA(th.wall, 0.5);
    for (let y = 320; y < 880; y += 64) {
      ctx.beginPath();
      ctx.moveTo(499, y);
      ctx.lineTo(512, y + 24);
      ctx.lineTo(486, y + 24);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  private drawWall(w: WallDef, th: TableDef['theme']): void {
    if (w.pts.length < 2) return;
    const ctx = this.ctx;
    const color = w.color || th.wall;
    const radius = w.radius ?? 6;
    const isGate = w.kind === 'gate';
    const isSling = w.kind === 'sling';
    const isTarget = w.kind === 'target';
    const glow = isSling ? th.flipper : isGate ? '#7cf9ff' : color;

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // glow pass
    ctx.strokeStyle = hexA(glow, isSling ? 0.32 : 0.2);
    ctx.lineWidth = radius * 2 + (isSling ? 22 : 14);
    ctx.beginPath();
    ctx.moveTo(w.pts[0].x, w.pts[0].y);
    for (let i = 1; i < w.pts.length; i++) ctx.lineTo(w.pts[i].x, w.pts[i].y);
    ctx.stroke();

    // body
    ctx.strokeStyle = isTarget ? hexA(color, 0.95) : isSling ? '#ff9bc8' : '#bfe9ff';
    ctx.lineWidth = radius * 2;
    ctx.beginPath();
    ctx.moveTo(w.pts[0].x, w.pts[0].y);
    for (let i = 1; i < w.pts.length; i++) ctx.lineTo(w.pts[i].x, w.pts[i].y);
    ctx.stroke();

    // inner core
    ctx.strokeStyle = isTarget ? '#fff6d8' : isSling ? '#ffd7ea' : hexA(th.wall, 0.9);
    ctx.lineWidth = Math.max(1.2, radius * 0.7);
    ctx.beginPath();
    ctx.moveTo(w.pts[0].x, w.pts[0].y);
    for (let i = 1; i < w.pts.length; i++) ctx.lineTo(w.pts[i].x, w.pts[i].y);
    ctx.stroke();

    if (isGate) {
      ctx.save();
      ctx.setLineDash([8, 7]);
      ctx.strokeStyle = hexA('#7cf9ff', 0.9);
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(w.pts[0].x, w.pts[0].y);
      for (let i = 1; i < w.pts.length; i++) ctx.lineTo(w.pts[i].x, w.pts[i].y);
      ctx.stroke();
      ctx.restore();
    }
    if (isTarget) {
      for (const p of w.pts) {
        ctx.fillStyle = hexA(color, 0.9);
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawBumper(b: Bumper, th: TableDef['theme']): void {
    const ctx = this.ctx;
    const flash = b.flash;
    const isPost = b.r < 16;
    const col = b.color || th.bumper;
    const ring = b.ring || th.bumperRing;

    if (!isPost) {
      const g = ctx.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.35, b.r * 0.15, b.x, b.y, b.r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.22, mix(col, '#ffffff', 0.35 + flash * 0.4));
      g.addColorStop(0.75, col);
      g.addColorStop(1, mix(col, '#000000', 0.35));
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * (1 + flash * 0.12), 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r + 5, 0, Math.PI * 2);
      ctx.strokeStyle = hexA(ring, 0.85 + flash * 0.15);
      ctx.lineWidth = 3.2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r + 10 + flash * 8, 0, Math.PI * 2);
      ctx.strokeStyle = hexA(ring, 0.22 + flash * 0.45);
      ctx.lineWidth = 6;
      ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(b.x - b.r * 0.32, b.y - b.r * 0.36, b.r * 0.16, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const g = ctx.createRadialGradient(b.x - 3, b.y - 3, 1, b.x, b.y, b.r);
      g.addColorStop(0, mix(col, '#ffffff', 0.6));
      g.addColorStop(1, mix(col, '#000000', 0.25));
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r + 2, 0, Math.PI * 2);
      ctx.strokeStyle = hexA(ring, 0.55 + flash * 0.4);
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  private drawFlipper(f: FlipperRuntime, th: TableDef['theme']): void {
    const ctx = this.ctx;
    const tip = flipperTip(f);
    const col = f.def.color || th.flipper;
    ctx.lineCap = 'round';
    ctx.strokeStyle = hexA(col, 0.3);
    ctx.lineWidth = f.def.radius * 2 + 18;
    ctx.beginPath();
    ctx.moveTo(f.def.x, f.def.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();

    const g = ctx.createLinearGradient(f.def.x, f.def.y - 12, tip.x, tip.y + 12);
    g.addColorStop(0, mix(col, '#ffffff', 0.35));
    g.addColorStop(0.5, col);
    g.addColorStop(1, mix(col, '#000000', 0.3));
    ctx.strokeStyle = g;
    ctx.lineWidth = f.def.radius * 2;
    ctx.beginPath();
    ctx.moveTo(f.def.x, f.def.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(f.def.x + Math.cos(f.angle) * 12, f.def.y + Math.sin(f.angle) * 12 - 3);
    ctx.lineTo(tip.x - Math.cos(f.angle) * 10, tip.y - Math.sin(f.angle) * 10 - 3);
    ctx.stroke();

    ctx.fillStyle = mix(col, '#ffffff', 0.5);
    ctx.beginPath();
    ctx.arc(f.def.x, f.def.y, f.def.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawBall(x: number, y: number, r: number, th: TableDef['theme'], game: PinballGame): void {
    const ctx = this.ctx;
    const glow = ctx.createRadialGradient(x, y, r * 0.3, x, y, r * 2.6);
    glow.addColorStop(0, hexA(th.trail, 0.32));
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.6, 0, Math.PI * 2);
    ctx.fill();

    const g = ctx.createRadialGradient(x - r * 0.38, y - r * 0.42, r * 0.12, x, y, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.28, th.ball);
    g.addColorStop(0.75, mix(th.ball, '#4b6b9a', 0.55));
    g.addColorStop(1, '#22344f');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.35, y - r * 0.4, r * 0.22, r * 0.14, -0.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.99, 0, Math.PI * 2);
    ctx.stroke();
    void game;
  }

  private drawPlunger(table: TableDef, game: PinballGame, th: TableDef['theme']): void {
    const ctx = this.ctx;
    const pl = table.plunger;
    const charge = game.state === 'ready' ? Math.min(1, game.readyTime * 0.55) : 0;
    const y = pl.y + 46 + charge * 26;
    ctx.strokeStyle = hexA(th.wall, 0.55);
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pl.x, y);
    ctx.lineTo(pl.x, y + 42);
    ctx.stroke();
    ctx.fillStyle = mix(th.flipper, '#ffffff', 0.25);
    ctx.beginPath();
    ctx.roundRect(pl.x - 15, y - 8, 30, 14, 6);
    ctx.fill();
    void game;
  }

  // -------------------------------------------------------------------- HUD
  private drawHud(L: Layout, game: PinballGame): void {
    const ctx = this.ctx;
    const th = game.table.theme;
    const sideW = L.ox - 12;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const scoreText = game.score.toLocaleString('en-US');
    const cx = L.ox / 2;
    const rightCx = L.ox + L.tableW + sideW / 2;

    if (sideW > 150) {
      // left panel: score
      ctx.fillStyle = hexA(th.wallGlow, 0.07);
      roundRect(ctx, cx - sideW * 0.46, L.ch * 0.22, sideW * 0.92, L.ch * 0.3, 18);
      ctx.fill();

      ctx.fillStyle = hexA(th.text, 0.6);
      ctx.font = `600 ${Math.min(22, sideW * 0.11)}px ui-sans-serif, system-ui, sans-serif`;
      ctx.fillText('SCORE', cx, L.ch * 0.27);

      const scoreSize = Math.min(58, sideW * 0.19);
      ctx.font = `800 ${scoreSize}px ui-sans-serif, system-ui, sans-serif`;
      ctx.shadowBlur = 26;
      ctx.shadowColor = th.wallGlow;
      ctx.fillStyle = th.text;
      ctx.fillText(scoreText, cx, L.ch * 0.36);
      ctx.shadowBlur = 0;

      ctx.fillStyle = hexA(th.accent, 0.85);
      ctx.font = `700 ${Math.min(20, sideW * 0.1)}px ui-sans-serif, system-ui, sans-serif`;
      ctx.fillText(`${game.table.name.toUpperCase()}`, cx, L.ch * 0.45);

      if (game.combo > 1.05) {
        ctx.fillStyle = '#ffd166';
        ctx.font = `800 ${Math.min(30, sideW * 0.14)}px ui-sans-serif, system-ui, sans-serif`;
        ctx.fillText(`x${game.combo.toFixed(1)}`, cx, L.ch * 0.52);
      }

      // right panel: balls + status
      ctx.fillStyle = hexA(th.wallGlow, 0.07);
      roundRect(ctx, rightCx - sideW * 0.46, L.ch * 0.22, sideW * 0.92, L.ch * 0.3, 18);
      ctx.fill();

      ctx.fillStyle = hexA(th.text, 0.6);
      ctx.font = `600 ${Math.min(22, sideW * 0.11)}px ui-sans-serif, system-ui, sans-serif`;
      ctx.fillText('BALL', rightCx, L.ch * 0.27);
      ctx.fillStyle = th.text;
      ctx.font = `800 ${Math.min(52, sideW * 0.2)}px ui-sans-serif, system-ui, sans-serif`;
      ctx.shadowBlur = 22;
      ctx.shadowColor = th.flipper;
      ctx.fillText(`${game.ballNumber} / ${game.ballsTotal}`, rightCx, L.ch * 0.35);
      ctx.shadowBlur = 0;

      // ball pips
      const pipR = Math.min(9, sideW * 0.035);
      for (let i = 0; i < game.ballsTotal; i++) {
        const px = rightCx - (game.ballsTotal - 1) * pipR * 1.9 + i * pipR * 3.8;
        ctx.beginPath();
        ctx.arc(px, L.ch * 0.44, pipR, 0, Math.PI * 2);
        ctx.fillStyle = i < game.ballNumber ? th.flipper : hexA(th.text, 0.18);
        ctx.fill();
      }

      ctx.fillStyle = hexA(th.text, 0.5);
      ctx.font = `500 ${Math.min(15, sideW * 0.075)}px ui-sans-serif, system-ui, sans-serif`;
      const status =
        game.state === 'ready'
          ? 'SPACE TO LAUNCH'
          : game.state === 'playing'
            ? 'A / \u2190 FLIPPERS'
            : game.state === 'gameover'
              ? 'N NEW GAME'
              : '...';
      ctx.fillText(status, rightCx, L.ch * 0.53);
    } else {
      // compact top bar
      ctx.fillStyle = 'rgba(4,6,14,0.72)';
      roundRect(ctx, L.cw / 2 - Math.min(320, L.cw * 0.42), 8, Math.min(640, L.cw * 0.84), 44, 12);
      ctx.fill();
      ctx.fillStyle = th.text;
      ctx.font = '700 20px ui-sans-serif, system-ui, sans-serif';
      ctx.fillText(scoreText, L.cw / 2 - Math.min(180, L.cw * 0.22), 30);
      ctx.font = '600 15px ui-sans-serif, system-ui, sans-serif';
      ctx.fillStyle = hexA(th.text, 0.7);
      ctx.fillText(`BALL ${game.ballNumber}/${game.ballsTotal}`, L.cw / 2 + Math.min(170, L.cw * 0.22), 30);
    }

    if (game.state === 'ready' && sideW <= 150) {
      ctx.fillStyle = hexA(th.text, 0.85);
      ctx.font = '700 18px ui-sans-serif, system-ui, sans-serif';
      ctx.fillText('HOLD SPACE TO CHARGE \u2014 RELEASE TO LAUNCH', L.cw / 2, L.ch - 28);
    }
    if (game.state === 'gameover') {
      ctx.fillStyle = 'rgba(3,5,12,0.55)';
      ctx.fillRect(0, 0, L.cw, L.ch);
      ctx.fillStyle = '#ffd166';
      ctx.font = `800 ${Math.min(64, L.cw * 0.05)}px ui-sans-serif, system-ui, sans-serif`;
      ctx.shadowBlur = 30;
      ctx.shadowColor = '#ff9b1a';
      ctx.fillText('GAME OVER', L.cw / 2, L.ch * 0.42);
      ctx.shadowBlur = 0;
      ctx.fillStyle = th.text;
      ctx.font = `700 ${Math.min(34, L.cw * 0.028)}px ui-sans-serif, system-ui, sans-serif`;
      ctx.fillText(`FINAL SCORE  ${scoreText}`, L.cw / 2, L.ch * 0.5);
      ctx.fillStyle = hexA(th.text, 0.75);
      ctx.font = '600 18px ui-sans-serif, system-ui, sans-serif';
      ctx.fillText('PRESS N FOR A NEW GAME', L.cw / 2, L.ch * 0.57);
    }
  }

  snapshot(): { layout: Layout | null } {
    return { layout: this.lastLayout };
  }
}

// table bumpers with runtime flash state come from the game instance
function gameBumpers(_table: TableDef, game: PinballGame): Bumper[] {
  return game.bumpers;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function hexA(hex: string, a: number): string {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return `rgba(255,255,255,${a})`;
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${a})`;
}

function mix(a: string, b: string, t: number): string {
  const pa = parseHex(a);
  const pb = parseHex(b);
  const r = Math.round(pa[0] + (pb[0] - pa[0]) * t);
  const g = Math.round(pa[1] + (pb[1] - pa[1]) * t);
  const bl = Math.round(pa[2] + (pb[2] - pa[2]) * t);
  return `rgb(${r},${g},${bl})`;
}

function parseHex(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return [255, 255, 255];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
