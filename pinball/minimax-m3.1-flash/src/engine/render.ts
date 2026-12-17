import type { TableDef } from './table';
import type { BuiltTable } from './tablebuild';
import type { Sim } from './sim';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Layout {
  play: Rect;
  scale: number;
  left: Rect | null;
  right: Rect | null;
  narrow: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
}

export interface FloatText {
  x: number;
  y: number;
  vy: number;
  life: number;
  text: string;
  color: string;
  size: number;
}

const TAU = Math.PI * 2;
/** Resolution of the offscreen glow buffer, relative to table space. */
const GLOW_SCALE = 0.28;

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const v = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(v, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgba(hex: string, a: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const bl = Math.round(b1 + (b2 - b1) * t);
  return `rgb(${r},${g},${bl})`;
}

/** Small deterministic value noise for texture. */
function noise2(x: number, y: number, seed = 0): number {
  const s = Math.sin(x * 12.9898 + y * 78.233 + seed * 37.719) * 43758.5453;
  return s - Math.floor(s);
}

export class Renderer {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  table: TableDef | null = null;
  built: BuiltTable | null = null;
  w = 0;
  h = 0;
  dpr = 1;
  layout: Layout;
  soundBlocked = false;
  staticCanvas: HTMLCanvasElement | null = null;
  staticCtx: CanvasRenderingContext2D | null = null;
  glowCanvas: HTMLCanvasElement | null = null;
  glowCtx: CanvasRenderingContext2D | null = null;
  glowBlur: HTMLCanvasElement | null = null;
  glowBlurCtx: CanvasRenderingContext2D | null = null;
  particles: Particle[] = [];
  floats: FloatText[] = [];
  shake = 0;
  flash = 0;
  private staticKey = '';
  private time = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.layout = { play: { x: 0, y: 0, w: 1, h: 1 }, scale: 1, left: null, right: null, narrow: true };
  }

  setTable(table: TableDef, built: BuiltTable) {
    this.table = table;
    this.built = built;
    this.staticKey = '';
  }

  resize(w: number, h: number, dpr: number) {
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.canvas.width = Math.max(1, Math.round(w * dpr));
    this.canvas.height = Math.max(1, Math.round(h * dpr));
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.layout = this.computeLayout(w, h);
    this.staticKey = '';
  }

  computeLayout(w: number, h: number): Layout {
    const pad = Math.max(10, Math.min(w, h) * 0.018);
    const narrow = w < 900;
    const panelW = narrow ? 0 : Math.min(430, Math.max(250, (w - pad * 2) * 0.24));
    const avail = narrow ? w - pad * 2 : w - pad * 2 - panelW * 2 - pad * 2;
    const availH = h - pad * 2;
    const scale = Math.min(avail / 920, availH / 1120);
    const pw = 920 * scale;
    const ph = 1120 * scale;
    const px = narrow ? pad + (w - pad * 2 - pw) / 2 : pad + panelW + pad + (avail - pw) / 2;
    const py = (h - ph) / 2;
    return {
      play: { x: px, y: py, w: pw, h: ph },
      scale,
      left: narrow ? null : { x: pad, y: py, w: panelW, h: Math.max(200, ph - 56) },
      right: narrow ? null : { x: px + pw + pad, y: py, w: panelW, h: Math.max(200, ph - 56) },
      narrow,
    };
  }

  // ------------------------------------------------------------------ paint

  draw(sim: Sim, dt: number, film = false) {
    const ctx = this.ctx;
    this.time += dt;
    const { w, h, dpr } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    this.drawRoom(ctx, w, h);

    if (!this.table || !this.built) return;

    this.updateFx(dt, sim);

    const L = this.layout;
    ctx.save();
    if (this.shake > 0.01) {
      const a = this.shake * 9;
      ctx.translate(Math.sin(this.time * 61) * a, Math.cos(this.time * 47) * a);
    }

    // Cabinet panels
    if (L.left) this.drawPanel(ctx, L.left, 'left', sim, film);
    if (L.right) this.drawPanel(ctx, L.right, 'right', sim, film);

    // Playfield
    this.ensureStatic();
    ctx.save();
    ctx.beginPath();
    roundRect(ctx, L.play.x - 8, L.play.y - 8, L.play.w + 16, L.play.h + 16, 22);
    ctx.fillStyle = '#07060c';
    ctx.fill();
    ctx.strokeStyle = rgba(this.table.theme.rail, 0.35);
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.translate(L.play.x, L.play.y);
    ctx.scale(L.scale, L.scale);
    ctx.drawImage(this.staticCanvas!, 0, 0, 920, 1120);
    this.drawPlayfieldDynamic(ctx, sim, dt);
    ctx.restore();

    if (L.narrow) this.drawMiniScore(ctx, sim, L);

    // Glow pass
    this.drawGlow(ctx, sim, L);

    ctx.restore();
  }

  /** Small score readout for narrow screens (no room for cabinet panels). */
  private drawMiniScore(ctx: CanvasRenderingContext2D, sim: Sim, L: Layout) {
    const th = this.table!.theme;
    const w = 172;
    const h = 62;
    const x = L.play.x + 10;
    const y = L.play.y + 10;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = rgba(th.accent3, 0.45);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = rgba('#ffffff', 0.5);
    ctx.font = '600 9px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText('SCORE', x + w / 2, y + 17);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '700 17px "Press Start 2P", monospace';
    ctx.fillText(String(sim.score).padStart(9, '0'), x + w / 2, y + 38);
    ctx.fillStyle = rgba('#ffffff', 0.5);
    ctx.font = '500 10px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText(`BALL ${Math.min(sim.ballNumber, sim.ballsTotal)}/${sim.ballsTotal}`, x + w / 2, y + 54);
    ctx.restore();
  }

  private drawRoom(ctx: CanvasRenderingContext2D, w: number, h: number) {
    const t = this.table!;
    const g = ctx.createRadialGradient(w * 0.5, h * 0.42, 0, w * 0.5, h * 0.42, Math.max(w, h) * 0.78);
    g.addColorStop(0, mix(t.theme.bg2, '#000000', 0.35));
    g.addColorStop(0.55, t.theme.bg);
    g.addColorStop(1, '#030207');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  // ------------------------------------------------------------- static art

  private ensureStatic() {
    const t = this.table!;
    const key = `${t.id}:${this.layout.scale.toFixed(3)}`;
    if (this.staticKey === key && this.staticCanvas) return;
    this.staticKey = key;
    const s = Math.min(2, Math.max(1, this.layout.scale * 1.5));
    const cv = document.createElement('canvas');
    cv.width = Math.round(920 * s);
    cv.height = Math.round(1120 * s);
    const c = cv.getContext('2d')!;
    c.scale(s, s);
    this.paintPlayfield(c);
    this.staticCanvas = cv;
    this.staticCtx = c;

    const gv = document.createElement('canvas');
    gv.width = Math.round(920 * GLOW_SCALE);
    gv.height = Math.round(1120 * GLOW_SCALE);
    this.glowCanvas = gv;
    this.glowCtx = gv.getContext('2d')!;
    const bv = document.createElement('canvas');
    bv.width = gv.width;
    bv.height = gv.height;
    this.glowBlur = bv;
    this.glowBlurCtx = bv.getContext('2d')!;
  }

  private paintPlayfield(c: CanvasRenderingContext2D) {
    const t = this.table!;
    const th = t.theme;
    // base
    const g = c.createLinearGradient(0, 0, 0, 1120);
    g.addColorStop(0, mix(th.bg2, '#ffffff', 0.06));
    g.addColorStop(0.45, th.bg2);
    g.addColorStop(1, mix(th.bg, '#000000', 0.2));
    c.fillStyle = g;
    c.fillRect(0, 0, 920, 1120);

    // soft spotlight
    const sp = c.createRadialGradient(460, 470, 40, 460, 470, 620);
    sp.addColorStop(0, rgba(th.glow ?? th.accent, 0.18));
    sp.addColorStop(1, rgba(th.glow ?? th.accent, 0));
    c.fillStyle = sp;
    c.fillRect(0, 0, 920, 1120);

    // painted art: concentric arcs behind the bumper nest
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) {
      const r = 120 + i * 46;
      c.beginPath();
      c.arc(460, 610, r, 0, TAU);
      c.strokeStyle = rgba(i % 2 ? th.accent2 : th.accent, 0.055);
      c.lineWidth = 2 + (i % 3);
      c.stroke();
    }
    // chevrons in the lower field
    for (let i = 0; i < 9; i++) {
      const y = 700 + i * 44;
      c.beginPath();
      c.moveTo(120, y);
      c.lineTo(460, y - 58);
      c.lineTo(800, y);
      c.strokeStyle = rgba(th.accent, 0.05);
      c.lineWidth = 2;
      c.stroke();
    }
    // star field / dust
    for (let i = 0; i < 420; i++) {
      const x = noise2(i, 1.7) * 920;
      const y = noise2(i, 5.3) * 1120;
      const r = noise2(i, 9.1) * 1.6 + 0.2;
      c.fillStyle = rgba('#ffffff', 0.03 + noise2(i, 3.3) * 0.07);
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
    }
    c.restore();

    // table title painted on the playfield
    c.save();
    c.textAlign = 'center';
    c.font = '700 40px "Press Start 2P", monospace';
    c.fillStyle = rgba(th.accent, 0.16);
    c.fillText(t.name, 460, 212);
    c.font = '600 16px "Space Grotesk", system-ui, sans-serif';
    c.fillStyle = rgba('#ffffff', 0.15);
    c.fillText((t.subtitle ?? '').toUpperCase(), 460, 246);
    c.restore();

    // lane inserts (the rollover lamps live in the gutter)
    for (const lane of this.built!.lanes) {
      c.save();
      c.translate(lane.def.x, lane.def.y);
      c.rotate((lane.def.angle * Math.PI) / 180);
      c.fillStyle = rgba(th.accent3, 0.1);
      roundRect(c, -lane.def.len / 2 - 6, -lane.def.width! / 2, lane.def.len + 12, lane.def.width!, 12);
      c.fill();
      c.strokeStyle = rgba(th.metal, 0.22);
      c.lineWidth = 1.5;
      c.stroke();
      c.restore();
    }

    // drop target faces
    for (const tg of this.built!.targets) {
      if (!tg.def.drop) continue;
      c.save();
      c.translate(tg.def.x, tg.def.y);
      c.rotate(((tg.def.angle ?? 0) * Math.PI) / 180);
      c.fillStyle = rgba(th.accent2, 0.12);
      roundRect(c, -tg.def.w / 2, -tg.def.h / 2, tg.def.w, tg.def.h, 4);
      c.fill();
      c.restore();
    }

    // rails
    this.paintRails(c);

    // inner vignette
    const vg = c.createRadialGradient(460, 560, 250, 460, 560, 760);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.55)');
    c.fillStyle = vg;
    c.fillRect(0, 0, 920, 1120);
  }

  private paintRails(c: CanvasRenderingContext2D) {
    const th = this.table!.theme;
    const draw = (pts: { x: number; y: number }[], width: number, bright: number) => {
      if (pts.length < 2) return;
      c.save();
      c.lineCap = 'round';
      c.lineJoin = 'round';
      // shadow
      c.beginPath();
      c.moveTo(pts[0].x, pts[0].y + 3);
      for (const p of pts) c.lineTo(p.x, p.y + 3);
      c.strokeStyle = 'rgba(0,0,0,0.55)';
      c.lineWidth = width + 4;
      c.stroke();
      // metal body
      const path = new Path2D();
      path.moveTo(pts[0].x, pts[0].y);
      for (const p of pts) path.lineTo(p.x, p.y);
      c.strokeStyle = mix(th.rail, '#000000', 0.45);
      c.lineWidth = width + 3;
      c.stroke();
      c.strokeStyle = mix(th.rail, '#ffffff', 0.25);
      c.lineWidth = width;
      c.stroke();
      // highlight
      c.save();
      c.translate(0, -width * 0.28);
      c.beginPath();
      c.moveTo(pts[0].x, pts[0].y);
      for (const p of pts) c.lineTo(p.x, p.y);
      c.strokeStyle = rgba('#ffffff', bright);
      c.lineWidth = Math.max(1, width * 0.22);
      c.stroke();
      c.restore();
      c.restore();
    };

    for (const col of this.built!.world.colliders) {
      if (col.kind !== 'poly') continue;
      if (col.id.startsWith('ramp:')) continue;
      if (col.id.startsWith('sling:') || col.id.startsWith('target:')) continue;
      if (col.id === 'gate:shooter') {
        draw(col.pts, 4, 0.35);
        continue;
      }
      const style = col.tag;
      if (style === 'rubber') draw(col.pts, 6, 0.2);
      else if (style === 'wall') draw(col.pts, 7, 0.3);
      else draw(col.pts, 9, 0.42);
    }
    // ramp rails in their own colour
    for (const r of this.built!.ramps) {
      for (const rail of r.rails) {
        c.save();
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(rail.pts[0].x, rail.pts[0].y);
        for (const p of rail.pts) c.lineTo(p.x, p.y);
        c.strokeStyle = rgba(r.def.color ?? this.table!.theme.accent2, 0.5);
        c.lineWidth = 4;
        c.stroke();
        c.strokeStyle = rgba('#ffffff', 0.45);
        c.lineWidth = 1.4;
        c.stroke();
        c.restore();
      }
    }
  }

  // ------------------------------------------------------------ dynamic art

  private drawPlayfieldDynamic(c: CanvasRenderingContext2D, sim: Sim, dt: number) {
    const th = this.table!.theme;
    const t = this.time;

    // lit lanes
    for (const lane of this.built!.lanes) {
      const lit = lane.lit;
      c.save();
      c.translate(lane.def.x, lane.def.y);
      c.rotate((lane.def.angle * Math.PI) / 180);
      const grd = c.createLinearGradient(0, -lane.def.width! / 2, 0, lane.def.width! / 2);
      grd.addColorStop(0, rgba(th.accent3, lit ? 0.95 : 0.12));
      grd.addColorStop(1, rgba(th.accent3, lit ? 0.55 : 0.05));
      c.fillStyle = grd;
      roundRect(c, -lane.def.len / 2, -lane.def.width! / 2, lane.def.len, lane.def.width!, 8);
      c.fill();
      c.restore();
    }

    // pop bumpers
    for (const b of this.built!.bumpers) {
      const f = b.flash;
      const col = b.def.color ?? th.accent;
      c.save();
      c.translate(b.def.x, b.def.y);
      // base ring
      c.beginPath();
      c.arc(0, 0, b.def.r + 7, 0, TAU);
      c.fillStyle = rgba(col, 0.12);
      c.fill();
      c.beginPath();
      c.arc(0, 0, b.def.r + 7, 0, TAU);
      c.strokeStyle = rgba(col, 0.5 + f * 0.5);
      c.lineWidth = 3;
      c.stroke();
      // skirt
      const gg = c.createRadialGradient(-b.def.r * 0.3, -b.def.r * 0.35, 2, 0, 0, b.def.r);
      gg.addColorStop(0, mix(col, '#ffffff', 0.55));
      gg.addColorStop(0.55, col);
      gg.addColorStop(1, mix(col, '#000000', 0.62));
      c.beginPath();
      c.arc(0, 0, b.def.r, 0, TAU);
      c.fillStyle = gg;
      c.fill();
      // cap
      c.beginPath();
      c.arc(0, 0, b.def.r * 0.52, 0, TAU);
      c.fillStyle = rgba('#ffffff', 0.22 + f * 0.6);
      c.fill();
      if (f > 0.01) {
        c.beginPath();
        c.arc(0, 0, b.def.r * (1 + (1 - f) * 1.5), 0, TAU);
        c.strokeStyle = rgba('#ffffff', f * 0.8);
        c.lineWidth = 3 * f;
        c.stroke();
      }
      c.restore();
    }

    // slingshots
    for (const s of this.built!.slings) {
      const f = s.flash;
      const col = th.accent2;
      c.save();
      c.translate(s.def.x, s.def.y);
      c.rotate(s.def.angle);
      c.beginPath();
      c.moveTo(-s.def.len / 2, 0);
      c.lineTo(s.def.len / 2, 0);
      c.lineTo(0, s.def.thick ?? 26);
      c.closePath();
      c.fillStyle = rgba(col, 0.22 + f * 0.7);
      c.fill();
      c.strokeStyle = rgba('#ffffff', 0.3 + f * 0.6);
      c.lineWidth = 2;
      c.stroke();
      c.restore();
    }

    // targets
    for (const tg of this.built!.targets) {
      const col = tg.def.color ?? th.accent2;
      if (tg.def.drop) {
        c.save();
        c.translate(tg.def.x, tg.def.y);
        c.rotate(((tg.def.angle ?? 0) * Math.PI) / 180);
        const down = tg.down;
        c.fillStyle = down ? rgba(col, 0.08) : rgba(col, 0.75 + tg.flash * 0.25);
        roundRect(c, -tg.def.w / 2, -tg.def.h / 2, tg.def.w, tg.def.h, 3);
        c.fill();
        if (!down) {
          c.fillStyle = rgba('#000000', 0.35);
          c.fillRect(-tg.def.w / 2, -tg.def.h / 2 + tg.def.h * 0.3, tg.def.w, tg.def.h * 0.4);
        }
        c.restore();
      } else {
        c.beginPath();
        c.arc(tg.def.x, tg.def.y, tg.def.w / 2, 0, TAU);
        c.fillStyle = rgba(col, 0.8);
        c.fill();
        c.strokeStyle = rgba('#ffffff', 0.4);
        c.lineWidth = 1.5;
        c.stroke();
      }
    }

    // ramp kickers
    for (const r of this.built!.ramps) {
      const k = r.kicker;
      const pulse = 0.5 + 0.5 * Math.sin(t * 4 + k.x);
      c.save();
      c.translate(k.x, k.y);
      c.beginPath();
      c.arc(0, 0, k.r * 0.8, 0, TAU);
      c.strokeStyle = rgba(r.def.color ?? th.accent2, 0.25 + pulse * 0.25);
      c.lineWidth = 2;
      c.stroke();
      c.restore();
    }

    // spinner
    for (const sp of this.built!.spinners) {
      c.save();
      c.translate(sp.def.x, sp.def.y);
      c.rotate((sp.def.angle * Math.PI) / 180 + sp.spin * 6);
      c.strokeStyle = rgba(th.metal, 0.85);
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(-sp.def.len / 2, 0);
      c.lineTo(sp.def.len / 2, 0);
      c.stroke();
      c.strokeStyle = rgba('#ffffff', 0.5);
      c.lineWidth = 1.5;
      c.stroke();
      c.restore();
    }

    // flippers
    for (const f of this.built!.world.flippers) {
      const tip = { x: f.px + Math.cos(f.angle) * f.len, y: f.py + Math.sin(f.angle) * f.len };
      c.save();
      c.translate(f.px, f.py);
      c.rotate(f.angle);
      const grad = c.createLinearGradient(0, -f.rad, 0, f.rad);
      grad.addColorStop(0, '#f6f9ff');
      grad.addColorStop(0.4, th.accent);
      grad.addColorStop(1, mix(th.accent, '#000000', 0.65));
      c.beginPath();
      c.moveTo(0, -f.rad);
      c.lineTo(f.len - f.rad * 0.6, -f.rad * 0.7);
      c.arc(f.len - f.rad * 0.6, 0, f.rad * 0.7, -Math.PI / 2, Math.PI / 2);
      c.lineTo(0, f.rad);
      c.closePath();
      c.fillStyle = grad;
      c.fill();
      c.strokeStyle = rgba('#ffffff', 0.5);
      c.lineWidth = 1.4;
      c.stroke();
      // pivot
      c.beginPath();
      c.arc(0, 0, f.rad * 1.05, 0, TAU);
      c.fillStyle = mix(th.metal, '#000000', 0.3);
      c.fill();
      c.restore();
      void tip;
    }

    // plunger
    const pl = this.built!.plunger;
    const charge = sim.plungerCharge;
    const ball = sim.ball;
    if (ball && !ball.launched) {
      c.save();
      c.fillStyle = rgba(th.metal, 0.8);
      c.fillRect(pl.x - 26, pl.y - 4, 52, 8);
      c.fillStyle = rgba(th.accent3, 0.5 + charge * 0.5);
      c.fillRect(pl.x - 26, pl.y - 4, 52 * charge, 8);
      c.restore();
    }

    // ball trail + ball
    if (ball && ball.launched) {
      const tr = ball.trail;
      if (tr.length >= 4) {
        c.save();
        c.lineCap = 'round';
        for (let i = 0; i < tr.length - 2; i += 2) {
          const a = i / Math.max(2, tr.length - 2);
          c.beginPath();
          c.moveTo(tr[i], tr[i + 1]);
          c.lineTo(tr[i + 2], tr[i + 3]);
          c.strokeStyle = rgba('#ffffff', 0.28 * a);
          c.lineWidth = 2 + 8 * a;
          c.stroke();
        }
        c.restore();
      }
      c.save();
      const bg = c.createRadialGradient(
        ball.x - ball.r * 0.35,
        ball.y - ball.r * 0.4,
        ball.r * 0.1,
        ball.x,
        ball.y,
        ball.r * 1.1,
      );
      bg.addColorStop(0, '#ffffff');
      bg.addColorStop(0.35, '#d7e2f2');
      bg.addColorStop(1, '#5b6a82');
      c.beginPath();
      c.arc(ball.x, ball.y, ball.r, 0, TAU);
      c.fillStyle = bg;
      c.fill();
      c.beginPath();
      c.arc(ball.x - ball.r * 0.3, ball.y - ball.r * 0.35, ball.r * 0.26, 0, TAU);
      c.fillStyle = 'rgba(255,255,255,0.95)';
      c.fill();
      c.restore();
    }

    // particles
    for (const p of this.particles) {
      const a = p.life / p.max;
      c.globalAlpha = a;
      c.fillStyle = p.color;
      c.beginPath();
      c.arc(p.x, p.y, p.size * a, 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;

    // floating score text
    c.save();
    c.textAlign = 'center';
    for (const f of this.floats) {
      const a = Math.min(1, f.life * 1.6);
      c.globalAlpha = a;
      c.font = `700 ${f.size}px "Press Start 2P", monospace`;
      c.fillStyle = f.color;
      c.fillText(f.text, f.x, f.y);
    }
    c.globalAlpha = 1;
    c.restore();
  }

  // --------------------------------------------------------------- glow pass

  private drawGlow(ctx: CanvasRenderingContext2D, sim: Sim, L: Layout) {
    const g = this.glowCtx;
    if (!g) return;
    const th = this.table!.theme;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.glowCanvas!.width, this.glowCanvas!.height);
    g.save();
    g.scale(GLOW_SCALE, GLOW_SCALE);

    for (const b of this.built!.bumpers) {
      const col = b.def.color ?? th.accent;
      const grd = g.createRadialGradient(b.def.x, b.def.y, 0, b.def.x, b.def.y, b.def.r * 2.4);
      grd.addColorStop(0, rgba(col, 0.55 + b.flash * 0.45));
      grd.addColorStop(1, rgba(col, 0));
      g.fillStyle = grd;
      g.beginPath();
      g.arc(b.def.x, b.def.y, b.def.r * 2.4, 0, TAU);
      g.fill();
    }
    for (const lane of this.built!.lanes) {
      if (!lane.lit) continue;
      g.fillStyle = rgba(th.accent3, 0.45);
      g.beginPath();
      g.arc(lane.def.x, lane.def.y, lane.def.width! * 0.6, 0, TAU);
      g.fill();
    }
    for (const p of this.particles) {
      const a = p.life / p.max;
      g.fillStyle = rgba(p.color, a * 0.8);
      g.beginPath();
      g.arc(p.x, p.y, p.size * 2.2 * a, 0, TAU);
      g.fill();
    }
    const ball = sim.ball;
    if (ball && ball.launched) {
      const grd = g.createRadialGradient(ball.x, ball.y, 0, ball.x, ball.y, ball.r * 3.4);
      grd.addColorStop(0, 'rgba(255,255,255,0.55)');
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd;
      g.beginPath();
      g.arc(ball.x, ball.y, ball.r * 3.4, 0, TAU);
      g.fill();
    }
    if (sim.mode) {
      g.fillStyle = rgba(th.accent, 0.1);
      g.fillRect(0, 0, 920, 1120);
    }
    g.restore();

    // The glow is composited in two passes: a soft wide bloom and a tighter
    // hot core.  Both are drawn from a small buffer, which keeps the cost low
    // even when the browser falls back to software rendering.
    // Blur the small buffer in its own (cheap) resolution, then upscale it
    // without a filter.  Blurring at playfield resolution is far too slow on
    // machines without GPU acceleration.
    const bc = this.glowBlurCtx!;
    bc.setTransform(1, 0, 0, 1, 0, 0);
    bc.clearRect(0, 0, this.glowBlur!.width, this.glowBlur!.height);
    bc.filter = 'blur(2.5px)';
    bc.drawImage(this.glowCanvas!, 0, 0);
    bc.filter = 'none';

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.72;
    ctx.drawImage(this.glowBlur!, L.play.x, L.play.y, L.play.w, L.play.h);
    ctx.globalAlpha = 0.8;
    ctx.drawImage(this.glowCanvas!, L.play.x, L.play.y, L.play.w, L.play.h);
    ctx.restore();
  }

  // ------------------------------------------------------------ side panels

  private drawPanel(ctx: CanvasRenderingContext2D, r: Rect, side: 'left' | 'right', sim: Sim, film: boolean) {
    const t = this.table!;
    const th = t.theme;
    ctx.save();
    const g = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
    g.addColorStop(0, mix(th.bg, '#000000', 0.35));
    g.addColorStop(0.5, mix(th.bg2, '#000000', 0.25));
    g.addColorStop(1, mix(th.bg, '#000000', 0.45));
    ctx.fillStyle = g;
    roundRect(ctx, r.x, r.y, r.w, r.h, 18);
    ctx.fill();
    ctx.strokeStyle = rgba(th.rail, 0.28);
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // header band
    ctx.save();
    roundRect(ctx, r.x, r.y, r.w, r.h, 18);
    ctx.clip();
    ctx.fillStyle = rgba(th.accent, 0.08);
    ctx.fillRect(r.x, r.y, r.w, 70);
    ctx.fillStyle = rgba(th.accent2, 0.5);
    ctx.fillRect(r.x, r.y + 68, r.w, 2);
    ctx.restore();

    const cx = r.x + r.w / 2;
    ctx.textAlign = 'center';

    if (side === 'left') {
      // backglass
      ctx.fillStyle = rgba(th.accent, 0.95);
      ctx.font = '700 20px "Press Start 2P", monospace';
      wrapText(ctx, t.name, cx, r.y + 42, r.w - 30, 24);
      ctx.fillStyle = rgba('#ffffff', 0.55);
      ctx.font = '500 13px "Space Grotesk", system-ui, sans-serif';
      wrapText(ctx, (t.subtitle ?? '').toUpperCase(), cx, r.y + 96, r.w - 30, 18);

      // score panel
      const py = r.y + 150;
      ctx.fillStyle = rgba('#000000', 0.5);
      roundRect(ctx, r.x + 18, py, r.w - 36, 108, 10);
      ctx.fill();
      ctx.strokeStyle = rgba(th.accent3, 0.45);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = rgba(th.accent3, 0.7);
      ctx.font = '600 10px "Space Grotesk", system-ui, sans-serif';
      ctx.fillText('SCORE', cx, py + 22);
      ctx.fillStyle = '#ffe9a8';
      ctx.font = '700 30px "Press Start 2P", monospace';
      ctx.fillText(String(sim.score).padStart(9, '0'), cx, py + 62);
      ctx.fillStyle = rgba('#ffffff', 0.45);
      ctx.font = '500 11px "Space Grotesk", system-ui, sans-serif';
      ctx.fillText(`BALL ${Math.min(sim.ballNumber, sim.ballsTotal)} / ${sim.ballsTotal}   MULT ${sim.mult}X`, cx, py + 88);

      // art motif
      const my = py + 200;
      ctx.save();
      ctx.translate(cx, my);
      ctx.beginPath();
      ctx.arc(0, 0, 74, 0, TAU);
      ctx.strokeStyle = rgba(th.rail, 0.25);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.setLineDash([10, 14]);
      ctx.beginPath();
      ctx.arc(0, 0, 60, this.time * 0.35, this.time * 0.35 + TAU);
      ctx.strokeStyle = rgba(th.accent, 0.5);
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(0, 0, 46, 0, TAU);
      ctx.strokeStyle = rgba(th.accent2, 0.3);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = rgba('#ffffff', 0.82);
      ctx.font = '700 13px "Press Start 2P", monospace';
      ctx.fillText(sim.mode || (sim.phase === 'play' ? 'IN PLAY' : 'READY'), 0, 5);
      ctx.restore();

      // ball pips
      const pipY = my + 116;
      const total = Math.max(1, sim.ballsTotal);
      for (let i = 0; i < total; i++) {
        const px2 = cx + (i - (total - 1) / 2) * 24;
        ctx.beginPath();
        ctx.arc(px2, pipY, 6, 0, TAU);
        ctx.fillStyle = i < sim.ballsTotal - sim.ballNumber + 1 ? rgba(th.accent3, 0.9) : rgba('#ffffff', 0.16);
        ctx.fill();
      }

      // blurb
      ctx.fillStyle = rgba('#ffffff', film ? 0.5 : 0.4);
      ctx.font = '500 12.5px "Space Grotesk", system-ui, sans-serif';
      wrapText(ctx, t.blurb ?? '', cx, pipY + 46, r.w - 44, 18);
      if (film) {
        ctx.fillStyle = rgba(th.accent3, 0.75);
        ctx.font = '600 11px "Space Grotesk", system-ui, sans-serif';
        ctx.fillText('AUTO PLAY', cx, r.y + r.h - 24);
      }
    } else {
      // instruction card
      ctx.fillStyle = rgba(th.accent2, 0.95);
      ctx.font = '700 15px "Press Start 2P", monospace';
      ctx.fillText('HOW TO PLAY', cx, r.y + 40);
      ctx.fillStyle = rgba('#ffffff', 0.6);
      ctx.font = '500 12.5px "Space Grotesk", system-ui, sans-serif';
      const lines = [
        'LEFT / RIGHT SHIFT  flippers',
        'SPACE  charge & release plunger',
        'N  new ball   P  pause',
        '',
        'Light every lane in the top orbit',
        'to start ORBIT mode.',
        'Clear the drop targets for a',
        'big bank bonus.',
        '',
        'Left flipper shoots the LEFT ramp,',
        'right flipper shoots the RIGHT ramp.',
      ];
      let ly = r.y + 74;
      for (const line of lines) {
        ctx.fillStyle = rgba(line.startsWith('Light') || line.startsWith('Clear') ? th.accent3 : '#ffffff', line ? 0.62 : 0);
        ctx.fillText(line, cx, ly);
        ly += 19;
      }

      // table rules card
      const rules = t.rules ?? {};
      const ry = r.y + 300;
      ctx.fillStyle = rgba('#000000', 0.38);
      roundRect(ctx, r.x + 18, ry, r.w - 36, 158, 10);
      ctx.fill();
      ctx.strokeStyle = rgba(th.rail, 0.28);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = rgba(th.accent2, 0.95);
      ctx.font = '600 11px "Space Grotesk", system-ui, sans-serif';
      ctx.fillText('TABLE RULES', cx, ry + 24);
      ctx.fillStyle = rgba('#ffffff', 0.55);
      ctx.font = '500 12px "Space Grotesk", system-ui, sans-serif';
      ctx.fillText('BONUS TIERS', cx, ry + 50);
      ctx.fillStyle = rgba(th.accent3, 0.95);
      const tiers = (rules.bonusTiers ?? []).join(' · ') || '—';
      let tf = 12;
      ctx.font = `700 ${tf}px "Press Start 2P", monospace`;
      while (ctx.measureText(tiers).width > r.w - 60 && tf > 7) {
        tf -= 0.5;
        ctx.font = `700 ${tf}px "Press Start 2P", monospace`;
      }
      ctx.fillText(tiers, cx, ry + 74);
      ctx.fillStyle = rgba('#ffffff', 0.55);
      ctx.font = '500 12px "Space Grotesk", system-ui, sans-serif';
      ctx.fillText(
        `EXTRA BALL  ${(rules.extraBalls ?? []).map((n) => n.toLocaleString('en-US')).join(' · ') || '—'}`,
        cx,
        ry + 102,
      );
      ctx.fillText(
        `BALL SAVER ${rules.ballSaver ?? 0}s   COMBO ${rules.comboWindow ?? 0}s   MAX ${rules.maxMult ?? 1}X`,
        cx,
        ry + 126,
      );
      if (t.art?.caption) {
        ctx.fillStyle = rgba('#ffffff', 0.3);
        ctx.font = '500 11px "Space Grotesk", system-ui, sans-serif';
        ctx.fillText(t.art.caption, cx, ry + 146);
      }

      // status
      const sy = r.y + r.h - (this.soundBlocked ? 168 : 152);
      ctx.fillStyle = rgba('#000000', 0.4);
      roundRect(ctx, r.x + 18, sy, r.w - 36, this.soundBlocked ? 110 : 92, 10);
      ctx.fill();
      ctx.strokeStyle = rgba(th.rail, 0.3);
      ctx.stroke();
      ctx.fillStyle = rgba(th.accent, 0.8);
      ctx.font = '600 11px "Space Grotesk", system-ui, sans-serif';
      ctx.fillText('STATUS', cx, sy + 22);
      ctx.fillStyle = rgba('#ffffff', 0.7);
      ctx.font = '500 12px "Space Grotesk", system-ui, sans-serif';
      ctx.fillText(sim.mode ? `MODE: ${sim.mode}` : 'MODE: —', cx, sy + 46);
      ctx.fillText(`SEED: ${sim.seed}`, cx, sy + 68);
      if (this.soundBlocked) {
        const pulse = 0.72 + 0.28 * (0.5 + 0.5 * Math.sin(this.time * 5));
        ctx.fillStyle = rgba(th.accent3, pulse);
        ctx.font = '700 11px "Press Start 2P", monospace';
        ctx.fillText('CLICK FOR SOUND', cx, sy + 94);
      }
    }
    ctx.restore();
  }

  // ------------------------------------------------------------------- fx

  private updateFx(dt: number, sim: Sim) {
    // particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 900 * dt;
      p.vx *= 0.99;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.life -= dt;
      f.y += f.vy * dt;
      if (f.life <= 0) this.floats.splice(i, 1);
    }
    this.shake = Math.max(0, this.shake - dt * 3.2);
    this.flash = Math.max(0, this.flash - dt * 3);

    // ball trail
    const ball = sim.ball;
    if (ball && ball.launched) {
      const last = ball.trail[ball.trail.length - 2];
      if (last === undefined || Math.hypot(ball.x - last, ball.y - ball.trail[ball.trail.length - 1]) > 4) {
        ball.trail.push(ball.x, ball.y);
        if (ball.trail.length > 34) ball.trail.splice(0, 2);
      }
    }
  }

  spawnScore(x: number, y: number, value: number, color?: string) {
    this.floats.push({
      x,
      y,
      vy: -46,
      life: 1.1,
      text: '+' + value,
      color: color ?? this.table?.theme.accent3 ?? '#fff',
      size: 15,
    });
    if (this.floats.length > 24) this.floats.shift();
  }

  burst(x: number, y: number, color: string, n = 10, speed = 240) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const s = speed * (0.35 + Math.random() * 0.9);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: 0.35 + Math.random() * 0.45,
        max: 0.8,
        size: 1.6 + Math.random() * 2.4,
        color,
      });
    }
    if (this.particles.length > 400) this.particles.splice(0, this.particles.length - 400);
  }

  kick(amount = 1) {
    this.shake = Math.min(1.4, this.shake + amount);
  }
}

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + rr, y);
  c.lineTo(x + w - rr, y);
  c.quadraticCurveTo(x + w, y, x + w, y + rr);
  c.lineTo(x + w, y + h - rr);
  c.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  c.lineTo(x + rr, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - rr);
  c.lineTo(x, y + rr);
  c.quadraticCurveTo(x, y, x + rr, y);
  c.closePath();
}

function wrapText(c: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (c.measureText(test).width > maxW && line) {
      c.fillText(line, x, yy);
      yy += lh;
      line = word;
    } else {
      line = test;
    }
  }
  if (line) c.fillText(line, x, yy);
}
