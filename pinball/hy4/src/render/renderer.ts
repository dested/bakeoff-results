import { RNG } from '../engine/rng';
import type { Sim } from '../engine/sim';
import type { SimEvent, TableCfg } from '../engine/types';

interface Particle {
  x: number; y: number; vx: number; vy: number;
  life: number; max: number; size: number; color: string; kind: 'spark' | 'ring' | 'dot';
}
interface Floater {
  x: number; y: number; text: string; life: number; max: number; color: string; size: number;
}

const TAU = Math.PI * 2;
const rnd = new RNG(0x5eed);

export class Renderer {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  dpr = 1;
  w = 600;
  h = 1000;
  scale = 1;
  ox = 0;
  oy = 0;
  particles: Particle[] = [];
  floaters: Floater[] = [];
  rings: { x: number; y: number; r: number; life: number; max: number; color: string }[] = [];
  shake = 0;
  flash = 0;
  time = 0;
  private bgStars: { x: number; y: number; r: number; a: number }[] = [];
  private motes: { x: number; y: number; v: number; r: number; a: number }[] = [];
  private lastCfg = '';

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('canvas 2d unavailable');
    this.ctx = ctx;
    for (let i = 0; i < 130; i++) {
      this.bgStars.push({ x: rnd.range(0, 600), y: rnd.range(0, 1000), r: rnd.range(0.4, 1.8), a: rnd.range(0.05, 0.5) });
    }
    for (let i = 0; i < 70; i++) {
      this.motes.push({ x: rnd.next(), y: rnd.next(), v: rnd.range(0.004, 0.02), r: rnd.range(0.6, 2.1), a: rnd.range(0.08, 0.35) });
    }
  }

  resize(cw: number, ch: number, dpr: number) {
    this.dpr = Math.min(dpr, 2);
    this.w = cw; this.h = ch;
    this.canvas.width = Math.max(1, Math.round(cw * this.dpr));
    this.canvas.height = Math.max(1, Math.round(ch * this.dpr));
    this.canvas.style.width = `${cw}px`;
    this.canvas.style.height = `${ch}px`;
  }

  private layout(cfg: TableCfg) {
    this.scale = Math.min(this.w / cfg.width, this.h / cfg.height);
    this.ox = (this.w - cfg.width * this.scale) / 2;
    this.oy = (this.h - cfg.height * this.scale) / 2;
  }

  private burst(x: number, y: number, color: string, n: number, power: number) {
    for (let i = 0; i < n; i++) {
      const a = rnd.range(0, TAU);
      const sp = rnd.range(power * 0.25, power);
      const life = rnd.range(0.24, 0.7);
      this.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life, max: life, size: rnd.range(1.2, 3.4), color, kind: 'spark',
      });
    }
    if (this.particles.length > 900) this.particles.splice(0, this.particles.length - 900);
  }

  consume(events: SimEvent[], cfg: TableCfg) {
    for (const e of events) {
      const col = e.color || cfg.theme.accent;
      switch (e.kind) {
        case 'hit':
          this.burst(e.x, e.y, col, 4 + Math.round((e.strength || 0.3) * 8), 150 + (e.strength || 0) * 320);
          break;
        case 'bumper':
        case 'sling':
        case 'target':
          this.burst(e.x, e.y, col, 14, 420);
          this.rings.push({ x: e.x, y: e.y, r: 4, life: 0.38, max: 0.38, color: col });
          this.shake = Math.max(this.shake, e.kind === 'bumper' ? 5 : 3);
          break;
        case 'score':
          if (e.value) this.floaters.push({
            x: e.x, y: e.y - 12, text: `+${e.value.toLocaleString('en-US')}`,
            life: 0.95, max: 0.95, color: col, size: e.value >= 1000 ? 17 : 13,
          });
          break;
        case 'zone':
        case 'teleport':
        case 'kicker':
          this.burst(e.x, e.y, col, 12, 350);
          this.rings.push({ x: e.x, y: e.y, r: 6, life: 0.45, max: 0.45, color: col });
          break;
        case 'launch':
          this.burst(e.x, e.y, cfg.theme.accent, 16, 380);
          break;
        case 'flipper':
          this.burst(e.x, e.y, col, 3, 120);
          break;
        case 'drain':
        case 'timeout':
          this.burst(e.x, cfg.height - 8, '#ff5566', 26, 560);
          this.shake = 9;
          this.flash = 0.24;
          break;
        case 'gameover':
          this.flash = 0.5;
          break;
        case 'nudge':
          this.shake = 6;
          break;
        case 'clack':
          this.burst(e.x, e.y, '#ffffff', 5, 180);
          break;
      }
    }
    if (this.floaters.length > 80) this.floaters.splice(0, this.floaters.length - 80);
    if (this.rings.length > 80) this.rings.splice(0, this.rings.length - 80);
  }

  update(dt: number) {
    this.time += dt;
    this.shake = Math.max(0, this.shake - dt * 26);
    this.flash = Math.max(0, this.flash - dt * 1.7);
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 1 - 2.2 * dt; p.vy *= 1 - 2.2 * dt;
      p.vy += 260 * dt;
    }
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.life -= dt;
      if (f.life <= 0) { this.floaters.splice(i, 1); continue; }
      f.y -= 34 * dt;
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) { this.rings.splice(i, 1); continue; }
      r.r += 260 * dt;
    }
  }

  draw(sim: Sim) {
    const ctx = this.ctx;
    const cfg = sim.cfg;
    const th = cfg.theme;
    if (this.lastCfg !== cfg.id) { this.lastCfg = cfg.id; this.particles.length = 0; this.floaters.length = 0; }
    this.layout(cfg);

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = th.bg;
    ctx.fillRect(0, 0, this.w, this.h);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const m of this.motes) {
      m.y -= m.v * 0.016;
      if (m.y < -0.02) { m.y = 1.02; m.x = (m.x + 0.37) % 1; }
      ctx.globalAlpha = m.a * (0.6 + 0.4 * Math.sin(this.time * 2 + m.x * 20));
      ctx.fillStyle = th.accent;
      ctx.beginPath(); ctx.arc(m.x * this.w, m.y * this.h, m.r, 0, TAU); ctx.fill();
    }
    ctx.restore();

    const sx = this.shake ? rnd.range(-this.shake, this.shake) : 0;
    const sy = this.shake ? rnd.range(-this.shake, this.shake) : 0;
    ctx.setTransform(
      this.dpr * this.scale, 0, 0, this.dpr * this.scale,
      this.dpr * (this.ox + sx * this.scale), this.dpr * (this.oy + sy * this.scale),
    );

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, cfg.width, cfg.height);
    ctx.clip();

    const bg = ctx.createLinearGradient(0, 0, cfg.width, cfg.height);
    bg.addColorStop(0, th.bg);
    bg.addColorStop(0.55, th.bg2);
    bg.addColorStop(1, th.bg);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, cfg.width, cfg.height);

    this.drawPattern(cfg);
    this.drawLane(cfg);
    this.drawDecor(cfg, sim);
    this.drawZones(cfg, sim);
    this.drawWells(cfg, sim);
    this.drawWalls(cfg, sim);
    this.drawBumpers(cfg, sim);
    this.drawTrails(cfg, sim);
    this.drawFlippers(cfg, sim);
    this.drawBalls(cfg, sim);
    this.drawEffects();
    this.drawPlayfieldText(cfg, sim);

    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${this.flash * 0.16})`;
      ctx.fillRect(0, 0, cfg.width, cfg.height);
    }
    ctx.restore();
  }

  private drawPattern(cfg: TableCfg) {
    const ctx = this.ctx, th = cfg.theme;
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.strokeStyle = th.wall;
    ctx.lineWidth = 1;
    if (th.pattern === 'grid' || th.pattern === 'hex') {
      const step = 46;
      ctx.beginPath();
      for (let x = 0; x <= cfg.width; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, cfg.height); }
      for (let y = 0; y <= cfg.height; y += step) { ctx.moveTo(0, y); ctx.lineTo(cfg.width, y); }
      ctx.stroke();
      if (th.pattern === 'hex') {
        ctx.globalAlpha = 0.12;
        ctx.beginPath();
        for (let y = 0; y < cfg.height; y += 80) for (let x = 0; x < cfg.width; x += 92) {
          const cx = x + (y % 160 ? 46 : 0), cy = y;
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * TAU;
            const px = cx + Math.cos(a) * 26, py = cy + Math.sin(a) * 26;
            if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath();
        }
        ctx.stroke();
      }
    } else if (th.pattern === 'stars') {
      for (const s of this.bgStars) {
        ctx.globalAlpha = s.a * (0.5 + 0.5 * Math.sin(this.time * 2 + s.x));
        ctx.fillStyle = th.accent;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill();
      }
    } else {
      ctx.globalAlpha = 0.13;
      for (let i = 1; i < 9; i++) {
        ctx.beginPath(); ctx.arc(300, 430, i * 62, 0, TAU); ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawLane(cfg: TableCfg) {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = 0.13;
    ctx.fillStyle = cfg.theme.accent;
    ctx.fillRect(548, 300, cfg.width - 548, cfg.height - 300);
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = cfg.theme.accent;
    ctx.lineWidth = 1;
    ctx.setLineDash([7, 12]);
    ctx.beginPath(); ctx.moveTo(565, 320); ctx.lineTo(565, cfg.height); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  private drawDecor(cfg: TableCfg, sim: Sim) {
    const ctx = this.ctx, th = cfg.theme;
    ctx.save();
    ctx.globalAlpha = 0.07;
    ctx.fillStyle = th.accent;
    ctx.font = '900 74px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(cfg.name.split(' ')[0], cfg.width / 2, 560);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = 0.12;
    ctx.strokeStyle = th.accent;
    ctx.lineWidth = 2;
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 1.4);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(cfg.width / 2, 500, 120 + i * 70 + pulse * 8, -0.4, 1.1);
      ctx.stroke();
    }
    ctx.restore();

    if (sim.multiplier > 1) {
      ctx.save();
      ctx.globalAlpha = 0.1 * Math.min(1, sim.multiplier / 3);
      ctx.fillStyle = th.hot;
      ctx.fillRect(0, 0, cfg.width, cfg.height);
      ctx.restore();
    }
  }

  private drawZones(cfg: TableCfg, sim: Sim) {
    const ctx = this.ctx, th = cfg.theme;
    for (const z of sim.zones) {
      const col = z.color || th.accent;
      const pulse = 0.55 + 0.45 * Math.sin(this.time * 3 + z.x * 0.02);
      ctx.save();
      ctx.lineWidth = z.kind === 'spinner' ? 3 : 2;
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.35 + 0.4 * pulse + z.spin * 0.25;
      ctx.shadowColor = col; ctx.shadowBlur = 18 * th.glow;
      ctx.beginPath();
      if (z.kind === 'spinner') {
        for (let k = 0; k < 3; k++) {
          ctx.moveTo(z.x - z.r, z.y - z.r / 2 + k * z.r / 2);
          ctx.lineTo(z.x + z.r, z.y + z.r / 2 - k * z.r / 2);
        }
      } else {
        ctx.arc(z.x, z.y, z.r, 0, TAU);
      }
      ctx.stroke();
      ctx.globalAlpha = 0.14 + z.spin * 0.3;
      ctx.fillStyle = col;
      if (z.kind !== 'spinner') { ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, TAU); ctx.fill(); }
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = col;
      ctx.font = '700 11px ui-monospace, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(z.label || z.id || '', z.x, z.y - z.r - 8);
      ctx.restore();
    }
  }

  private drawWells(cfg: TableCfg, sim: Sim) {
    const ctx = this.ctx;
    for (const w of sim.wells) {
      const col = w.color || cfg.theme.accent2;
      ctx.save();
      ctx.globalAlpha = 0.16;
      for (let i = 0; i < 5; i++) {
        const rr = w.radius * (0.24 + i * 0.17) + Math.sin(this.time * 1.7 + i) * 5;
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(w.x, w.y, rr, this.time * (0.3 + i * 0.1), this.time * (0.3 + i * 0.1) + Math.PI * 1.35);
        ctx.stroke();
      }
      if (w.core) {
        const g = ctx.createRadialGradient(w.x, w.y, 0, w.x, w.y, w.core * 2.4);
        g.addColorStop(0, '#000000');
        g.addColorStop(0.45, col);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(w.x, w.y, w.core * 2.4, 0, TAU); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#000';
        ctx.shadowColor = col; ctx.shadowBlur = 24;
        ctx.beginPath(); ctx.arc(w.x, w.y, w.core, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawWalls(cfg: TableCfg, sim: Sim) {
    const ctx = this.ctx, th = cfg.theme;
    const grouped = new Map<string, typeof sim.segs>();
    for (const s of sim.segs) {
      const key = `${s.id}|${s.color || ''}|${s.glow}|${s.kind}`;
      const arr = grouped.get(key) || [];
      arr.push(s);
      grouped.set(key, arr);
    }
    for (const [key, segs] of grouped) {
      const s0 = segs[0];
      const col = s0.color || (s0.kind === 'sling' ? th.accent2 : th.wall);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = col;
      ctx.lineWidth = s0.radius * 2;
      ctx.globalAlpha = s0.kind === 'oneway' ? 0.35 : 0.85;
      if (s0.glow) { ctx.shadowColor = col; ctx.shadowBlur = 16 * th.glow; }
      ctx.beginPath();
      for (const s of segs) { ctx.moveTo(s.ax, s.ay); ctx.lineTo(s.bx, s.by); }
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 0.9;
      ctx.lineWidth = Math.max(1.4, s0.radius * 0.55);
      ctx.strokeStyle = s0.flash > 0 ? '#ffffff' : (s0.glow ? col : th.text);
      ctx.globalAlpha = s0.glow ? 0.9 : 0.25;
      ctx.beginPath();
      for (const s of segs) { ctx.moveTo(s.ax, s.ay); ctx.lineTo(s.bx, s.by); }
      ctx.stroke();
      if (s0.kind === 'sling') {
        ctx.globalAlpha = 0.12 + s0.flash * 0.6;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(segs[0].ax, segs[0].ay);
        for (const s of segs) ctx.lineTo(s.bx, s.by);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      void key;
    }
  }

  private drawBumpers(cfg: TableCfg, sim: Sim) {
    const ctx = this.ctx, th = cfg.theme;
    for (const b of sim.bumpers) {
      const col = b.color || (b.kind === 'post' ? th.wall : b.kind === 'target' ? th.hot : th.accent);
      const isPop = b.kind !== 'post' && !!b.score;
      ctx.save();
      if (isPop) {
        const glow = 12 + b.flash * 30;
        ctx.shadowColor = col; ctx.shadowBlur = glow * th.glow;
        const g = ctx.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.35, 1, b.x, b.y, b.r);
        g.addColorStop(0, b.flash > 0.3 ? '#ffffff' : col);
        g.addColorStop(0.45, col);
        g.addColorStop(1, b.flash > 0.3 ? col : '#08101c');
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = b.flash > 0.3 ? '#fff' : col;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 0.35;
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.68, 0, TAU); ctx.stroke();
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = '#04101a';
        ctx.font = `800 ${Math.max(9, b.r * 0.36)}px ui-monospace, Menlo, monospace`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText((b.label || '').slice(0, 7), b.x, b.y);
      } else {
        ctx.fillStyle = col;
        ctx.globalAlpha = b.kind === 'target' ? 0.8 : 0.6;
        ctx.shadowColor = col; ctx.shadowBlur = b.kind === 'target' ? 12 : 4;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill();
        ctx.globalAlpha = 0.9;
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = b.kind === 'target' ? '#fff' : th.text;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 2, 0, TAU); ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawTrails(cfg: TableCfg, sim: Sim) {
    const ctx = this.ctx;
    for (const b of sim.balls) {
      const t = b.trail;
      if (t.length < 6) continue;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = cfg.theme.accent;
      ctx.globalCompositeOperation = 'lighter';
      for (let pass = 0; pass < 3; pass++) {
        ctx.globalAlpha = 0.045 + pass * 0.055;
        ctx.lineWidth = (pass + 1) * b.r * 0.36;
        ctx.beginPath();
        ctx.moveTo(t[0], t[1]);
        for (let i = 3; i < t.length; i += 3) ctx.lineTo(t[i], t[i + 1]);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawFlippers(cfg: TableCfg, sim: Sim) {
    const ctx = this.ctx;
    for (const f of sim.flippers) {
      const col = f.cfg.color || cfg.theme.accent;
      const R = f.cfg.radius ?? 8;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.shadowColor = col;
      ctx.shadowBlur = (f.active ? 26 : 12) * cfg.theme.glow;
      ctx.strokeStyle = col;
      ctx.lineWidth = R * 2;
      ctx.beginPath(); ctx.moveTo(f.ax, f.ay); ctx.lineTo(f.bx, f.by); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = R * 0.6;
      ctx.beginPath(); ctx.moveTo(f.ax, f.ay); ctx.lineTo(f.bx, f.by); ctx.stroke();
      ctx.fillStyle = '#07101e';
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(f.ax, f.ay, R * 0.7, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }

  private drawBalls(cfg: TableCfg, sim: Sim) {
    const ctx = this.ctx;
    for (const b of sim.balls) {
      ctx.save();
      ctx.shadowColor = cfg.theme.accent;
      ctx.shadowBlur = 22 * cfg.theme.glow;
      const g = ctx.createRadialGradient(b.x - b.r * 0.35, b.y - b.r * 0.4, 1, b.x, b.y, b.r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, '#cfe9ff');
      g.addColorStop(0.75, '#7c93b8');
      g.addColorStop(1, '#1d2a44');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.stroke();
      ctx.restore();
    }
  }

  private drawEffects() {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.particles) {
      const a = p.life / p.max;
      ctx.globalAlpha = a * 0.9;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * a * 1.8, 0, TAU); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    for (const r of this.rings) {
      const a = r.life / r.max;
      ctx.globalAlpha = a * 0.7;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 3 * a;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, TAU); ctx.stroke();
    }
    for (const f of this.floaters) {
      const a = Math.min(1, f.life / f.max * 2.2);
      ctx.globalAlpha = a;
      ctx.fillStyle = f.color;
      ctx.font = `800 ${f.size}px ui-monospace, Menlo, monospace`;
      ctx.textAlign = 'center';
      ctx.shadowColor = f.color; ctx.shadowBlur = 10;
      ctx.fillText(f.text, f.x, f.y);
      ctx.shadowBlur = 0;
    }
    ctx.restore();
  }

  private drawPlayfieldText(cfg: TableCfg, sim: Sim) {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = cfg.theme.text;
    ctx.font = '700 10px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`${cfg.name} // ${cfg.subtitle}`, 30, 980);
    ctx.textAlign = 'right';
    ctx.fillText(`BALL ${Math.min(sim.served, sim.totalBalls)}/${sim.totalBalls}`, 538, 980);
    ctx.restore();
    if (sim.over) {
      ctx.save();
      ctx.fillStyle = 'rgba(2,4,10,0.82)';
      ctx.strokeStyle = cfg.theme.accent;
      ctx.lineWidth = 1.5;
      ctx.shadowColor = cfg.theme.accent;
      ctx.shadowBlur = 24;
      ctx.beginPath(); ctx.roundRect(90, 385, 420, 190, 6); ctx.fill(); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.textAlign = 'center';
      ctx.fillStyle = cfg.theme.accent;
      ctx.font = '900 44px ui-monospace, Menlo, monospace';
      ctx.fillText('GAME OVER', cfg.width / 2, 455);
      ctx.font = '700 26px ui-monospace, Menlo, monospace';
      ctx.fillStyle = cfg.theme.text;
      ctx.fillText(sim.score.toLocaleString('en-US'), cfg.width / 2, 505);
      ctx.font = '700 11px ui-monospace, Menlo, monospace';
      ctx.globalAlpha = 0.7;
      ctx.fillStyle = cfg.theme.accent;
      ctx.fillText('LOADING NEXT TABLE', cfg.width / 2, 545);
      ctx.restore();
    }
  }
}
