import { getLoadWorldPoly } from './geometry';
import type { AntMazeSimulation } from './simulation';
import { ANT_LENGTH, SENSOR_RANGE_WALL, type AntState } from './types';

export interface RenderOptions {
  /** 0..1 crossfade for Inside View (roles, force vectors, stall halos, torque, trail) */
  insideAlpha: number;
  /** Whether to show faint COM trail even outside Inside View */
  showTrail: boolean;
  /** Interactive cursor state in world coordinates (null when outside canvas) */
  cursorWorld: { x: number; y: number } | null;
  cursorMode: 'add' | 'remove';
  /** Optional camera framing */
  camFocusX?: number;
  camFocusY?: number;
  camZoom?: number;
  /** Real elapsed seconds for subtle ambient animations */
  realTime: number;
}

export interface VisualRipple {
  x: number;
  y: number;
  kind: 'add' | 'remove' | 'knock' | 'slit';
  age: number;
  maxAge: number;
}

export class ArenaRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  // Pre-baked procedural textures & static background cache (for locked 60fps even on software CPU!)
  private floorPatternCanvas: HTMLCanvasElement | null = null;
  private woodPatternCanvas: HTMLCanvasElement | null = null;
  private woodPattern: CanvasPattern | null = null;
  private staticLayer: HTMLCanvasElement | null = null;
  private staticKey = '';

  // Cached screen transform for pointer hit-testing
  private originX = 0;
  private originY = 0;
  private scale = 1;
  private viewW = 1;
  private viewH = 1;
  private dpr = 1;

  // Ephemeral visual ripples (drop/remove feedback, wall knock flashes, slit clear pulses)
  private ripples: VisualRipple[] = [];
  private lastThrough = 0;
  private lastKnockAge = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('2D canvas context unavailable');
    this.ctx = ctx;
    this.buildProceduralTextures();
  }

  private buildProceduralTextures(): void {
    // 1. Travertine / laboratory plaster micro-grain tile (256x256)
    const fc = document.createElement('canvas');
    fc.width = 256;
    fc.height = 256;
    const fctx = fc.getContext('2d')!;
    fctx.fillStyle = '#f3ede0';
    fctx.fillRect(0, 0, 256, 256);

    let s = 1337;
    const rnd = () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
    for (let i = 0; i < 4200; i++) {
      const x = rnd() * 256;
      const y = rnd() * 256;
      const r = 0.5 + rnd() * 1.3;
      const dark = rnd() < 0.55;
      fctx.fillStyle = dark
        ? `rgba(118, 104, 82, ${(0.018 + rnd() * 0.032).toFixed(3)})`
        : `rgba(255, 252, 244, ${(0.05 + rnd() * 0.06).toFixed(3)})`;
      fctx.fillRect(x, y, r, r);
    }
    this.floorPatternCanvas = fc;

    // 2. Warm machined birch/phenolic wood grain tile (256x128)
    const wc = document.createElement('canvas');
    wc.width = 256;
    wc.height = 128;
    const wctx = wc.getContext('2d')!;
    wctx.fillStyle = '#d8a66a';
    wctx.fillRect(0, 0, 256, 128);
    for (let y = 0; y < 128; y += 2) {
      const wave = Math.sin(y * 0.21) * 0.5 + Math.sin(y * 0.07) * 0.5;
      const alpha = 0.04 + Math.abs(wave) * 0.055;
      wctx.fillStyle =
        wave > 0
          ? `rgba(112, 68, 28, ${alpha.toFixed(3)})`
          : `rgba(255, 232, 194, ${alpha.toFixed(3)})`;
      wctx.fillRect(0, y, 256, 1.5);
    }
    this.woodPatternCanvas = wc;
    this.woodPattern = this.ctx.createPattern(wc, 'repeat');
  }

  addRipple(x: number, y: number, kind: VisualRipple['kind']): void {
    this.ripples.push({
      x,
      y,
      kind,
      age: 0,
      maxAge: kind === 'slit' ? 1.4 : kind === 'knock' ? 0.45 : 0.55,
    });
  }

  resetEffects(through = 0): void {
    this.ripples = [];
    this.lastThrough = through;
  }

  screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: (sx - this.originX) / this.scale,
      y: -(sy - this.originY) / this.scale,
    };
  }

  worldToScreen(wx: number, wy: number): { x: number; y: number } {
    return {
      x: this.originX + wx * this.scale,
      y: this.originY - wy * this.scale,
    };
  }

  resizeIfNeeded(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    const tw = Math.round(w * dpr);
    const th = Math.round(h * dpr);
    if (this.canvas.width !== tw || this.canvas.height !== th) {
      this.canvas.width = tw;
      this.canvas.height = th;
    }
    this.viewW = w;
    this.viewH = h;
    this.dpr = dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /** Pre-bake the entire static studio tabletop, arena frame, plaster grain, grid, and markings. */
  private ensureStaticLayer(sim: AntMazeSimulation): void {
    const key = `${this.viewW}x${this.viewH}@${this.dpr}:${this.originX.toFixed(1)},${this.originY.toFixed(1)},${this.scale.toFixed(2)}`;
    if (this.staticLayer && this.staticKey === key) return;

    const c = this.staticLayer ?? document.createElement('canvas');
    c.width = Math.round(this.viewW * this.dpr);
    c.height = Math.round(this.viewH * this.dpr);
    const ctx = c.getContext('2d', { alpha: false })!;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const W = this.viewW;
    const H = this.viewH;
    const hw = sim.cfg.width * 0.5;
    const hh = sim.cfg.height * 0.5;
    const tl = this.worldToScreen(-hw, hh);
    const br = this.worldToScreen(hw, -hh);
    const arenaW = br.x - tl.x;
    const arenaH = br.y - tl.y;

    // 1. Studio desk backdrop
    const bgGrad = ctx.createRadialGradient(
      W * 0.5,
      H * 0.45,
      Math.min(W, H) * 0.15,
      W * 0.5,
      H * 0.5,
      Math.max(W, H) * 0.78,
    );
    bgGrad.addColorStop(0, '#23282e');
    bgGrad.addColorStop(1, '#14171b');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // 2. Outer apparatus dark aluminum frame with soft drop shadow (baked ONCE, never per-frame!)
    const framePad = Math.max(10, this.scale * 0.34);
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.52)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 10;
    ctx.fillStyle = '#2a3138';
    this.roundRect(ctx, tl.x - framePad, tl.y - framePad, arenaW + framePad * 2, arenaH + framePad * 2, 10);
    ctx.fill();
    ctx.restore();

    // Subtle metallic frame bevel
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1;
    this.roundRect(
      ctx,
      tl.x - framePad + 0.5,
      tl.y - framePad + 0.5,
      arenaW + framePad * 2 - 1,
      arenaH + framePad * 2 - 1,
      10,
    );
    ctx.stroke();

    // 3. Clipped arena interior floor
    ctx.save();
    ctx.beginPath();
    ctx.rect(tl.x, tl.y, arenaW, arenaH);
    ctx.clip();

    if (this.floorPatternCanvas) {
      const pat = ctx.createPattern(this.floorPatternCanvas, 'repeat');
      if (pat) {
        ctx.fillStyle = pat;
        ctx.fillRect(tl.x, tl.y, arenaW, arenaH);
      }
    } else {
      ctx.fillStyle = '#f3ede0';
      ctx.fillRect(tl.x, tl.y, arenaW, arenaH);
    }

    // Studio overhead studio lighting + gentle vignette
    const floorLight = ctx.createRadialGradient(
      tl.x + arenaW * 0.46,
      tl.y + arenaH * 0.45,
      arenaH * 0.08,
      tl.x + arenaW * 0.5,
      tl.y + arenaH * 0.5,
      arenaW * 0.72,
    );
    floorLight.addColorStop(0, 'rgba(255, 252, 245, 0.24)');
    floorLight.addColorStop(0.68, 'rgba(240, 232, 214, 0.0)');
    floorLight.addColorStop(1, 'rgba(130, 114, 88, 0.16)');
    ctx.fillStyle = floorLight;
    ctx.fillRect(tl.x, tl.y, arenaW, arenaH);

    // Nest honey radiance from right wall
    const nestGlow = ctx.createLinearGradient(tl.x, 0, br.x, 0);
    nestGlow.addColorStop(0, 'rgba(217, 152, 54, 0.0)');
    nestGlow.addColorStop(0.55, 'rgba(217, 152, 54, 0.03)');
    nestGlow.addColorStop(0.84, 'rgba(224, 158, 52, 0.11)');
    nestGlow.addColorStop(1, 'rgba(232, 162, 46, 0.24)');
    ctx.fillStyle = nestGlow;
    ctx.fillRect(tl.x, tl.y, arenaW, arenaH);

    // 1 cm measurement grid
    ctx.strokeStyle = 'rgba(104, 92, 74, 0.075)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = -Math.floor(hw); x <= Math.floor(hw); x += 1) {
      const sx = Math.round(this.originX + x * this.scale) + 0.5;
      ctx.moveTo(sx, tl.y);
      ctx.lineTo(sx, br.y);
    }
    for (let y = -Math.floor(hh); y <= Math.floor(hh); y += 1) {
      const sy = Math.round(this.originY - y * this.scale) + 0.5;
      ctx.moveTo(tl.x, sy);
      ctx.lineTo(br.x, sy);
    }
    ctx.stroke();

    // Subtle horizontal midline hair-rule
    const midY = Math.round(this.originY) + 0.5;
    ctx.strokeStyle = 'rgba(104, 92, 74, 0.11)';
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(tl.x, midY);
    ctx.lineTo(br.x, midY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Chamber engravings
    const fontSize = Math.max(10, Math.round(this.scale * 0.23));
    ctx.font = `600 ${fontSize}px ui-monospace, 'SF Mono', 'JetBrains Mono', monospace`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(106, 94, 76, 0.36)';
    const labelY = br.y - Math.max(14, this.scale * 0.34);
    const c0x = this.worldToScreen((-hw + sim.cfg.wall1X) * 0.5, 0).x;
    const c1x = this.worldToScreen((sim.cfg.wall1X + sim.cfg.wall2X) * 0.5, 0).x;
    const c2x = this.worldToScreen((sim.cfg.wall2X + hw) * 0.5, 0).x;
    ctx.fillText('CHAMBER I  ·  START', c0x, labelY);
    ctx.fillText('CHAMBER II', c1x, labelY);
    ctx.fillStyle = 'rgba(164, 108, 28, 0.54)';
    ctx.fillText('CHAMBER III  ·  NEST →', c2x, labelY);

    // 2.0 cm scale bar
    const barP0 = this.worldToScreen(-hw + 0.7, hh - 0.65);
    const barLen = this.scale * 2.0;
    ctx.strokeStyle = 'rgba(104, 92, 74, 0.38)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(barP0.x, barP0.y - 4);
    ctx.lineTo(barP0.x, barP0.y);
    ctx.lineTo(barP0.x + barLen, barP0.y);
    ctx.lineTo(barP0.x + barLen, barP0.y - 4);
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.font = `500 ${Math.max(9, Math.round(this.scale * 0.19))}px ui-monospace, monospace`;
    ctx.fillStyle = 'rgba(104, 92, 74, 0.44)';
    ctx.fillText('2.0 cm', barP0.x, barP0.y + Math.max(11, this.scale * 0.24));

    // Cast shadows of partition walls onto floor
    ctx.fillStyle = 'rgba(42, 34, 24, 0.16)';
    const offX = this.scale * 0.17;
    const offY = this.scale * 0.19;
    for (let i = 4; i < sim.walls.length; i++) {
      const w = sim.walls[i];
      const wtl = this.worldToScreen(w.minX, w.maxY);
      const wbr = this.worldToScreen(w.maxX, w.minY);
      ctx.fillRect(wtl.x + offX, wtl.y + offY, wbr.x - wtl.x, wbr.y - wtl.y);
    }

    // Subtle interior rim shadow
    const rim = 14;
    const topG = ctx.createLinearGradient(0, tl.y, 0, tl.y + rim);
    topG.addColorStop(0, 'rgba(28, 24, 18, 0.22)');
    topG.addColorStop(1, 'rgba(28, 24, 18, 0)');
    ctx.fillStyle = topG;
    ctx.fillRect(tl.x, tl.y, arenaW, rim);

    const leftG = ctx.createLinearGradient(tl.x, 0, tl.x + rim, 0);
    leftG.addColorStop(0, 'rgba(28, 24, 18, 0.18)');
    leftG.addColorStop(1, 'rgba(28, 24, 18, 0)');
    ctx.fillStyle = leftG;
    ctx.fillRect(tl.x, tl.y, rim, arenaH);

    ctx.restore();

    this.staticLayer = c;
    this.staticKey = key;
  }

  render(sim: AntMazeSimulation, opts: RenderOptions, realDt: number): void {
    this.resizeIfNeeded();
    const ctx = this.ctx;
    const W = this.viewW;
    const H = this.viewH;

    // Update milestone ripples
    if (sim.through > this.lastThrough) {
      if (sim.through >= 1 && this.lastThrough < 1) {
        this.addRipple(sim.cfg.wall1X, sim.cfg.slit1Y, 'slit');
      }
      if (sim.through >= 2 && this.lastThrough < 2) {
        this.addRipple(sim.cfg.wall2X, sim.cfg.slit2Y, 'slit');
      }
      this.lastThrough = sim.through;
    }
    this.lastKnockAge += realDt;
    if (sim.load.wallContactImpulse > 0.14 && this.lastKnockAge > 0.14) {
      this.addRipple(sim.load.wallContactX, sim.load.wallContactY, 'knock');
      this.lastKnockAge = 0;
    }
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      this.ripples[i].age += realDt;
      if (this.ripples[i].age >= this.ripples[i].maxAge) {
        this.ripples.splice(i, 1);
      }
    }

    // Reserve crisp vertical space for top bar (66px) and bottom legend + control dock (106px)
    const padX = Math.max(24, W * 0.032);
    const padTop = Math.max(66, H * 0.068);
    const padBot = Math.max(106, H * 0.105);
    const availW = Math.max(100, W - padX * 2);
    const availH = Math.max(100, H - padTop - padBot);
    const baseScale = Math.min(availW / (sim.cfg.width + 1.0), availH / (sim.cfg.height + 0.9));
    const zoom = opts.camZoom ?? 1.0;
    const focusX = opts.camFocusX ?? 0;
    const focusY = opts.camFocusY ?? 0;

    this.scale = baseScale * zoom;
    const centerScreenX = W * 0.5;
    const centerScreenY = padTop + availH * 0.5;
    this.originX = centerScreenX - focusX * this.scale;
    this.originY = centerScreenY + focusY * this.scale;

    // 1. Blit pre-baked studio tabletop, arena floor, grid, and shadows in <0.5ms!
    this.ensureStaticLayer(sim);
    ctx.drawImage(this.staticLayer!, 0, 0, W, H);

    const hw = sim.cfg.width * 0.5;
    const hh = sim.cfg.height * 0.5;
    const tl = this.worldToScreen(-hw, hh);
    const br = this.worldToScreen(hw, -hh);
    const arenaW = br.x - tl.x;
    const arenaH = br.y - tl.y;

    ctx.save();
    ctx.beginPath();
    ctx.rect(tl.x, tl.y, arenaW, arenaH);
    ctx.clip();

    // 2. Animated straight-through nest scent ripples (Rule 3)
    this.drawNestScentField(ctx, sim, opts);

    // 3. Slit thresholds & optional Inside View slit clearance readout
    this.drawSlitThresholds(ctx, sim, opts.realTime, opts.insideAlpha);

    // 4. Visual motion trace of T-load COM
    if (opts.showTrail || opts.insideAlpha > 0.02) {
      this.drawLoadTrail(ctx, sim, opts.showTrail ? Math.max(0.5, opts.insideAlpha) : opts.insideAlpha);
    }

    // 5. Floor ripples (drops, removals, knocks, slit clearance)
    this.drawRipples(ctx);

    // 6. T-load floor drop shadow
    this.drawLoad(ctx, sim, true);

    // 7. All articulated macro ants + Inside View vectors
    this.drawAnts(ctx, sim, opts.insideAlpha, opts.realTime);

    // 8. Solid CNC birchwood T-shaped rigid body
    this.drawLoad(ctx, sim, false);

    // 9. Inside View resultant crowd force & torque telemetry on T-load
    if (opts.insideAlpha > 0.02) {
      this.drawLoadTelemetry(ctx, sim, opts.insideAlpha);
    }

    // 10. Machined partition walls with precision brass slit lips
    this.drawPartitionWalls(ctx, sim);

    // 11. Glowing recessed Nest Portal on right wall
    this.drawNestPortal(ctx, sim, opts.realTime);

    // 12. Interactive cursor reticle
    if (opts.cursorWorld) {
      this.drawCursorReticle(ctx, opts.cursorWorld.x, opts.cursorWorld.y, opts.cursorMode);
    }

    ctx.restore();

    // Crisp inner frame edge
    ctx.strokeStyle = '#1e242a';
    ctx.lineWidth = 2;
    ctx.strokeRect(tl.x, tl.y, arenaW, arenaH);
  }

  /** Visualize Rule 3: weak horizontal nest scent passing straight through both walls. */
  private drawNestScentField(ctx: CanvasRenderingContext2D, sim: AntMazeSimulation, opts: RenderOptions): void {
    const hw = sim.cfg.width * 0.5;
    const hh = sim.cfg.height * 0.5;
    const baseAlpha = 0.09 + opts.insideAlpha * 0.18;

    ctx.save();
    const waveSpeed = 0.65;
    const spacing = 3.2;
    const phase = (opts.realTime * waveSpeed) % spacing;

    ctx.lineWidth = 1.2;
    const topY = this.originY - hh * this.scale;
    const botY = this.originY + hh * this.scale;
    for (let wx = -hw - spacing + phase; wx <= hw + spacing; wx += spacing) {
      const progress = (wx + hw) / sim.cfg.width;
      const sx = this.originX + wx * this.scale;
      const alpha = baseAlpha * (0.25 + 0.75 * Math.max(0, Math.min(1, progress)));
      ctx.strokeStyle = `rgba(202, 134, 38, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(sx - this.scale * 0.25, topY);
      ctx.quadraticCurveTo(sx + this.scale * 0.18, this.originY, sx - this.scale * 0.25, botY);
      ctx.stroke();
    }

    // In Inside View, crisp straight-through scent gradient chevrons
    if (opts.insideAlpha > 0.05) {
      ctx.strokeStyle = `rgba(198, 126, 28, ${(opts.insideAlpha * 0.26).toFixed(3)})`;
      ctx.fillStyle = `rgba(198, 126, 28, ${(opts.insideAlpha * 0.26).toFixed(3)})`;
      ctx.lineWidth = 1.1;
      const arrowLen = this.scale * 0.40;
      ctx.beginPath();
      for (let x = -10; x <= 10; x += 2.5) {
        for (let y = -4.5; y <= 4.5; y += 3.0) {
          const p = this.worldToScreen(x, y);
          ctx.moveTo(p.x - arrowLen * 0.5, p.y);
          ctx.lineTo(p.x + arrowLen * 0.5, p.y);
        }
      }
      ctx.stroke();

      ctx.beginPath();
      for (let x = -10; x <= 10; x += 2.5) {
        for (let y = -4.5; y <= 4.5; y += 3.0) {
          const p = this.worldToScreen(x, y);
          ctx.moveTo(p.x + arrowLen * 0.5 + 3, p.y);
          ctx.lineTo(p.x + arrowLen * 0.5 - 2, p.y - 2.4);
          ctx.lineTo(p.x + arrowLen * 0.5 - 2, p.y + 2.4);
          ctx.closePath();
        }
      }
      ctx.fill();
    }
    ctx.restore();
  }

  private drawSlitThresholds(
    ctx: CanvasRenderingContext2D,
    sim: AntMazeSimulation,
    realTime: number,
    insideAlpha: number,
  ): void {
    const slits = [
      { x: sim.cfg.wall1X, y: sim.cfg.slit1Y, cleared: sim.through >= 1 },
      { x: sim.cfg.wall2X, y: sim.cfg.slit2Y, cleared: sim.through >= 2 },
    ];
    for (let idx = 0; idx < slits.length; idx++) {
      const sl = slits[idx];
      const top = this.worldToScreen(sl.x, sl.y + sim.cfg.slitWidth * 0.5);
      const bot = this.worldToScreen(sl.x, sl.y - sim.cfg.slitWidth * 0.5);
      const wPx = sim.cfg.wallThickness * this.scale;

      ctx.save();
      if (sl.cleared) {
        const pulse = 0.22 + 0.06 * Math.sin(realTime * 2.5);
        ctx.fillStyle = `rgba(16, 185, 129, ${pulse.toFixed(3)})`;
        ctx.fillRect(top.x - wPx * 0.5, top.y, wPx, bot.y - top.y);
      } else {
        ctx.fillStyle = 'rgba(130, 114, 90, 0.08)';
        ctx.fillRect(top.x - wPx * 0.45, top.y, wPx * 0.9, bot.y - top.y);
      }

      // Subtle clearance dimension tucked cleanly beside Wall 1 upper lip in Inside View
      if (idx === 0 && insideAlpha > 0.05) {
        ctx.globalAlpha = insideAlpha * 0.52;
        ctx.strokeStyle = '#6b5e4c';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(top.x, top.y + 4);
        ctx.lineTo(bot.x, bot.y - 4);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = `600 ${Math.max(9, Math.round(this.scale * 0.17))}px ui-monospace, monospace`;
        ctx.fillStyle = '#5a4e3d';
        ctx.textAlign = 'left';
        ctx.fillText(`${sim.cfg.slitWidth.toFixed(2)} cm`, top.x + wPx * 0.72, top.y - 6);
      }
      ctx.restore();
    }
  }

  private drawLoadTrail(ctx: CanvasRenderingContext2D, sim: AntMazeSimulation, alpha: number): void {
    const trail = sim.trail;
    if (trail.length < 2) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const n = trail.length;
    for (let i = 1; i < n; i++) {
      const a = trail[i - 1];
      const b = trail[i];
      const pa = this.worldToScreen(a.x, a.y);
      const pb = this.worldToScreen(b.x, b.y);
      const frac = i / n;
      const isBack = b.x < a.x - 0.008;
      ctx.strokeStyle = isBack
        ? `rgba(217, 78, 52, ${(alpha * (0.24 + 0.62 * frac)).toFixed(3)})`
        : `rgba(82, 72, 58, ${(alpha * (0.12 + 0.38 * frac)).toFixed(3)})`;
      ctx.lineWidth = isBack ? 2.5 : 1.7;
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawPartitionWalls(ctx: CanvasRenderingContext2D, sim: AntMazeSimulation): void {
    ctx.save();
    for (let i = 4; i < sim.walls.length; i++) {
      const w = sim.walls[i];
      const tl = this.worldToScreen(w.minX, w.maxY);
      const br = this.worldToScreen(w.maxX, w.minY);
      const rw = br.x - tl.x;
      const rh = br.y - tl.y;

      const grad = ctx.createLinearGradient(tl.x, 0, br.x, 0);
      grad.addColorStop(0, '#46525f');
      grad.addColorStop(0.25, '#343e48');
      grad.addColorStop(0.8, '#283038');
      grad.addColorStop(1, '#1d232a');
      ctx.fillStyle = grad;
      ctx.fillRect(tl.x, tl.y, rw, rh);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.fillRect(tl.x + 1, tl.y + 1, Math.max(1.5, rw * 0.16), rh - 2);

      ctx.strokeStyle = '#181e24';
      ctx.lineWidth = 1.25;
      ctx.strokeRect(tl.x + 0.5, tl.y + 0.5, rw - 1, rh - 1);

      // Precision brass slit-lip end caps
      const isUpper = w.minY > -sim.cfg.height * 0.45;
      const isLower = w.maxY < sim.cfg.height * 0.45;
      const capH = Math.max(3, this.scale * 0.08);
      ctx.fillStyle = '#c89b54';
      if (isUpper) ctx.fillRect(tl.x + 1, br.y - capH, rw - 2, capH);
      if (isLower) ctx.fillRect(tl.x + 1, tl.y, rw - 2, capH);
    }
    ctx.restore();
  }

  private drawNestPortal(ctx: CanvasRenderingContext2D, sim: AntMazeSimulation, realTime: number): void {
    const hw = sim.cfg.width * 0.5;
    const pTop = this.worldToScreen(hw, 1.6);
    const pBot = this.worldToScreen(hw, -1.6);
    const portalW = Math.max(9, this.scale * 0.30);

    ctx.save();
    const g = ctx.createLinearGradient(pTop.x - portalW * 1.6, 0, pTop.x, 0);
    g.addColorStop(0, 'rgba(180, 110, 26, 0)');
    g.addColorStop(1, 'rgba(84, 48, 16, 0.55)');
    ctx.fillStyle = g;
    ctx.fillRect(pTop.x - portalW * 1.6, pTop.y, portalW * 1.6, pBot.y - pTop.y);

    const pulse = 0.65 + 0.25 * Math.sin(realTime * 2.2);
    ctx.fillStyle = `rgba(235, 168, 56, ${pulse.toFixed(3)})`;
    ctx.fillRect(pTop.x - 4.5, pTop.y + 4, 4.5, pBot.y - pTop.y - 8);
    ctx.restore();
  }

  private drawLoad(ctx: CanvasRenderingContext2D, sim: AntMazeSimulation, shadowOnly: boolean): void {
    const poly = getLoadWorldPoly(sim.spec, sim.load.x, sim.load.y, sim.load.angle);
    const pts = poly.map((p) => this.worldToScreen(p.x, p.y));

    ctx.save();
    if (shadowOnly) {
      const offX = this.scale * 0.11;
      const offY = this.scale * 0.13;
      ctx.fillStyle = 'rgba(42, 32, 20, 0.22)';
      ctx.beginPath();
      ctx.moveTo(pts[0].x + offX, pts[0].y + offY);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x + offX, pts[i].y + offY);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();

    // Fill with wood grain + seamless unified CNC inner chamfer bevel (no crossbar/stem seam!)
    ctx.save();
    ctx.clip();
    const comScr = this.worldToScreen(sim.load.x, sim.load.y);
    ctx.translate(comScr.x, comScr.y);
    ctx.rotate(-sim.load.angle);

    const pad = this.scale * 7.5;
    ctx.fillStyle = this.woodPattern ?? '#d8a66a';
    ctx.fillRect(-pad, -pad, pad * 2, pad * 2);

    const sheen = ctx.createLinearGradient(-this.scale * 2.5, -this.scale * 3, this.scale * 3.5, this.scale * 3);
    sheen.addColorStop(0, 'rgba(255, 245, 224, 0.28)');
    sheen.addColorStop(0.5, 'rgba(255, 245, 224, 0.0)');
    sheen.addColorStop(1, 'rgba(84, 48, 18, 0.22)');
    ctx.fillStyle = sheen;
    ctx.fillRect(-pad, -pad, pad * 2, pad * 2);

    // Unified inset T-contour bevel (single seamless milled wooden piece)
    const inset = 0.085;
    const xBack = (-sim.spec.thickness * 0.5 - sim.spec.comOffset + inset) * this.scale;
    const xFront = (sim.spec.thickness * 0.5 - sim.spec.comOffset - inset) * this.scale;
    const xTip = (sim.spec.thickness * 0.5 + sim.spec.stemLen - sim.spec.comOffset - inset) * this.scale;
    const yCross = (sim.spec.crossbarLen * 0.5 - inset) * this.scale;
    const yStem = (sim.spec.thickness * 0.5 - inset) * this.scale;

    ctx.strokeStyle = 'rgba(255, 242, 214, 0.42)';
    ctx.lineWidth = Math.max(1.4, this.scale * 0.036);
    ctx.lineJoin = 'miter';
    ctx.beginPath();
    ctx.moveTo(xBack, -yCross);
    ctx.lineTo(xFront, -yCross);
    ctx.lineTo(xFront, -yStem);
    ctx.lineTo(xTip, -yStem);
    ctx.lineTo(xTip, yStem);
    ctx.lineTo(xFront, yStem);
    ctx.lineTo(xFront, yCross);
    ctx.lineTo(xBack, yCross);
    ctx.closePath();
    ctx.stroke();

    // Brass COM crosshair pin
    ctx.fillStyle = 'rgba(92, 56, 22, 0.55)';
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(2.5, this.scale * 0.062), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(92, 56, 22, 0.40)';
    ctx.lineWidth = 1.2;
    const crossR = Math.max(5.5, this.scale * 0.13);
    ctx.beginPath();
    ctx.moveTo(-crossR, 0);
    ctx.lineTo(crossR, 0);
    ctx.moveTo(0, -crossR);
    ctx.lineTo(0, crossR);
    ctx.stroke();

    // Subtle directional chevron etched onto stem tip
    const tipX = (sim.spec.stemLocalX + sim.spec.stemHalfX - 0.55) * this.scale;
    const chSz = Math.max(4, this.scale * 0.125);
    ctx.strokeStyle = 'rgba(96, 58, 24, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(tipX - chSz, -chSz * 0.72);
    ctx.lineTo(tipX + chSz * 0.4, 0);
    ctx.lineTo(tipX - chSz, chSz * 0.72);
    ctx.stroke();

    ctx.restore();

    // Crisp outer silhouette edge
    ctx.strokeStyle = '#6c421d';
    ctx.lineWidth = Math.max(1.5, this.scale * 0.032);
    ctx.lineJoin = 'miter';
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  private drawAnts(
    ctx: CanvasRenderingContext2D,
    sim: AntMazeSimulation,
    insideAlpha: number,
    realTime: number,
  ): void {
    const antPx = ANT_LENGTH * this.scale;

    if (insideAlpha > 0.02) {
      ctx.save();
      for (let i = 0; i < sim.ants.length; i++) {
        const ant = sim.ants[i];
        const p = this.worldToScreen(ant.x, ant.y);
        const haloR = antPx * 0.56;

        if (ant.role === 'searching') {
          ctx.fillStyle = `rgba(2, 132, 199, ${(insideAlpha * 0.14).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, haloR, 0, Math.PI * 2);
          ctx.fill();
        } else if (ant.role === 'leader') {
          ctx.fillStyle = `rgba(217, 119, 6, ${(insideAlpha * 0.24).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, haloR * 1.15, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(13, 148, 136, ${(insideAlpha * 0.18).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, haloR, 0, Math.PI * 2);
          ctx.fill();
        }

        if (ant.attached && ant.stall > 0.18) {
          const stFrac = Math.min(1, ant.stall / ant.stallThreshold);
          ctx.strokeStyle = `rgba(220, 38, 38, ${(insideAlpha * (0.35 + 0.6 * stFrac)).toFixed(3)})`;
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.arc(p.x, p.y, haloR * 1.05, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * stFrac);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    for (let i = 0; i < sim.ants.length; i++) {
      this.drawSingleAnt(ctx, sim.ants[i], antPx, insideAlpha, realTime);
    }

    if (insideAlpha > 0.02) {
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < sim.ants.length; i++) {
        const ant = sim.ants[i];
        const p = this.worldToScreen(ant.x, ant.y);
        const dirX = Math.cos(ant.pullAngle);
        const dirY = -Math.sin(ant.pullAngle);

        if (ant.attached) {
          const isLeader = ant.role === 'leader';
          const len = antPx * (0.72 + ant.pullEffort * 0.92) * (isLeader ? 1.16 : 1.0);
          const ex = p.x + dirX * len;
          const ey = p.y + dirY * len;

          const color = isLeader
            ? `rgba(217, 119, 6, ${(insideAlpha * 0.94).toFixed(3)})`
            : `rgba(13, 148, 136, ${(insideAlpha * 0.86).toFixed(3)})`;

          ctx.strokeStyle = color;
          ctx.fillStyle = color;
          ctx.lineWidth = isLeader ? 2.1 : 1.55;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(ex, ey);
          ctx.stroke();

          const headLen = isLeader ? 5.2 : 4.2;
          const perpX = -dirY;
          const perpY = dirX;
          ctx.beginPath();
          ctx.moveTo(ex + dirX * 1.5, ey + dirY * 1.5);
          ctx.lineTo(ex - dirX * headLen + perpX * (headLen * 0.48), ey - dirY * headLen + perpY * (headLen * 0.48));
          ctx.lineTo(ex - dirX * headLen - perpX * (headLen * 0.48), ey - dirY * headLen - perpY * (headLen * 0.48));
          ctx.closePath();
          ctx.fill();
        } else {
          const len = antPx * 0.80;
          const ex = p.x + dirX * len;
          const ey = p.y + dirY * len;
          const color = `rgba(2, 132, 199, ${(insideAlpha * 0.72).toFixed(3)})`;
          ctx.strokeStyle = color;
          ctx.fillStyle = color;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(ex, ey);
          ctx.stroke();

          const headLen = 3.5;
          const perpX = -dirY;
          const perpY = dirX;
          ctx.beginPath();
          ctx.moveTo(ex + dirX, ey + dirY);
          ctx.lineTo(ex - dirX * headLen + perpX * 1.8, ey - dirY * headLen + perpY * 1.8);
          ctx.lineTo(ex - dirX * headLen - perpX * 1.8, ey - dirY * headLen - perpY * 1.8);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  private drawSingleAnt(
    ctx: CanvasRenderingContext2D,
    ant: AntState,
    antPx: number,
    insideAlpha: number,
    realTime: number,
  ): void {
    const p = this.worldToScreen(ant.x, ant.y);
    const screenHeading = -ant.heading;
    const s = antPx * 0.5;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(screenHeading);

    // Subtle soft floor shadow
    ctx.fillStyle = 'rgba(35, 25, 16, 0.18)';
    ctx.beginPath();
    ctx.ellipse(0.9, 1.4, s * 0.76, s * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();

    // 6 articulated legs in alternating tripod gait
    const stride = Math.sin(ant.gaitPhase) * s * 0.24;
    ctx.strokeStyle = ant.role === 'searching' ? 'rgba(66, 42, 24, 0.78)' : 'rgba(42, 26, 16, 0.88)';
    ctx.lineWidth = Math.max(0.85, s * 0.085);
    ctx.lineCap = 'round';
    ctx.beginPath();

    const legSpecs: [number, number, number, number, number][] = [
      [0.20, 1, 0.52, 0.62, 1],
      [0.20, -1, 0.52, 0.62, -1],
      [-0.02, 1, 0.04, 0.74, -1],
      [-0.02, -1, 0.04, 0.74, 1],
      [-0.22, 1, -0.58, 0.66, 1],
      [-0.22, -1, -0.58, 0.66, -1],
    ];
    for (let k = 0; k < 6; k++) {
      const [bx, side, fx, fy, phaseSign] = legSpecs[k];
      const swing = stride * phaseSign;
      const kneeX = (bx + fx) * 0.5 * s + swing * 0.45;
      const kneeY = side * fy * 0.62 * s;
      const footX = fx * s + swing;
      const footY = side * fy * s;
      ctx.moveTo(bx * s, side * s * 0.10);
      ctx.lineTo(kneeX, kneeY);
      ctx.lineTo(footX, footY);
    }
    ctx.stroke();

    // 2 sweeping antennae
    const antTwitch = Math.sin(realTime * 9.0 + ant.id * 1.7) * 0.12;
    ctx.strokeStyle = 'rgba(54, 34, 20, 0.76)';
    ctx.lineWidth = Math.max(0.75, s * 0.072);
    ctx.beginPath();
    ctx.moveTo(s * 0.44, s * 0.08);
    ctx.quadraticCurveTo(s * 0.74, s * (0.28 + antTwitch), s * 0.98, s * (0.36 + antTwitch * 1.4));
    ctx.moveTo(s * 0.44, -s * 0.08);
    ctx.quadraticCurveTo(s * 0.74, -s * (0.28 - antTwitch), s * 0.98, -s * (0.36 - antTwitch * 1.4));
    ctx.stroke();

    let bodyDark = '#24150c';
    let bodyMid = '#3d2415';
    let gasterHighlight = 'rgba(255, 224, 185, 0.28)';

    if (ant.role === 'leader') {
      bodyDark = insideAlpha > 0.3 ? '#92400e' : '#3a1e0c';
      bodyMid = insideAlpha > 0.3 ? '#d97706' : '#6e3a16';
      gasterHighlight = 'rgba(255, 214, 120, 0.48)';
    } else if (ant.role === 'searching') {
      bodyDark = insideAlpha > 0.3 ? '#0c4a6e' : '#3d2617';
      bodyMid = insideAlpha > 0.3 ? '#0284c7' : '#5e3c24';
    } else if (insideAlpha > 0.3) {
      bodyDark = '#134e4a';
      bodyMid = '#0f766e';
    }

    // Gaster
    ctx.fillStyle = bodyDark;
    ctx.beginPath();
    ctx.ellipse(-s * 0.46, 0, s * 0.34, s * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = gasterHighlight;
    ctx.beginPath();
    ctx.ellipse(-s * 0.50, -s * 0.07, s * 0.16, s * 0.08, -0.25, 0, Math.PI * 2);
    ctx.fill();

    // Thorax
    ctx.fillStyle = bodyMid;
    ctx.beginPath();
    ctx.ellipse(s * 0.02, 0, s * 0.24, s * 0.145, 0, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = bodyDark;
    ctx.beginPath();
    ctx.ellipse(s * 0.36, 0, s * 0.19, s * 0.165, 0, 0, Math.PI * 2);
    ctx.fill();

    // Mandibles gripping edge
    if (ant.attached) {
      ctx.strokeStyle = '#1a0e07';
      ctx.lineWidth = Math.max(1.0, s * 0.11);
      ctx.beginPath();
      ctx.moveTo(s * 0.50, s * 0.07);
      ctx.lineTo(s * 0.64, s * 0.03);
      ctx.moveTo(s * 0.50, -s * 0.07);
      ctx.lineTo(s * 0.64, -s * 0.03);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawLoadTelemetry(ctx: CanvasRenderingContext2D, sim: AntMazeSimulation, alpha: number): void {
    const p = this.worldToScreen(sim.load.x, sim.load.y);
    const fx = sim.load.lastForceX;
    const fy = sim.load.lastForceY;
    const fMag = Math.hypot(fx, fy);

    ctx.save();
    if (fMag > 0.35) {
      const vecLen = Math.min(this.scale * 2.6, fMag * this.scale * 0.075);
      const ux = fx / fMag;
      const uy = -fy / fMag;
      const ex = p.x + ux * vecLen;
      const ey = p.y + uy * vecLen;

      ctx.strokeStyle = `rgba(15, 23, 42, ${(alpha * 0.85).toFixed(3)})`;
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      ctx.strokeStyle = `rgba(248, 250, 252, ${(alpha * 0.92).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      const hl = 9;
      const px = -uy;
      const py = ux;
      ctx.fillStyle = `rgba(15, 23, 42, ${(alpha * 0.92).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(ex + ux * 3, ey + uy * 3);
      ctx.lineTo(ex - ux * hl + px * 5, ey - uy * hl + py * 5);
      ctx.lineTo(ex - ux * hl - px * 5, ey - uy * hl - py * 5);
      ctx.closePath();
      ctx.fill();
    }

    const tau = sim.load.lastTorque;
    if (Math.abs(tau) > 0.8) {
      const r = this.scale * 0.62;
      const sweep = Math.min(Math.PI * 1.15, Math.abs(tau) * 0.042);
      const dir = tau > 0 ? -1 : 1;
      const startA = -Math.PI * 0.5;
      const endA = startA + dir * sweep;

      ctx.strokeStyle = `rgba(217, 119, 6, ${(alpha * 0.88).toFixed(3)})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, startA, endA, dir < 0);
      ctx.stroke();

      const ax = p.x + Math.cos(endA) * r;
      const ay = p.y + Math.sin(endA) * r;
      const tx = -Math.sin(endA) * dir;
      const ty = Math.cos(endA) * dir;
      ctx.fillStyle = `rgba(217, 119, 6, ${(alpha * 0.92).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(ax + tx * 3, ay + ty * 3);
      ctx.lineTo(ax - tx * 6 - ty * 3.8, ay - ty * 6 + tx * 3.8);
      ctx.lineTo(ax - tx * 6 + ty * 3.8, ay - ty * 6 - tx * 3.8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  private drawRipples(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    for (let i = 0; i < this.ripples.length; i++) {
      const r = this.ripples[i];
      const t = r.age / r.maxAge;
      const ease = 1 - Math.pow(1 - t, 3);
      const p = this.worldToScreen(r.x, r.y);
      const alpha = (1 - t) * (r.kind === 'slit' ? 0.55 : 0.65);

      if (r.kind === 'add') {
        ctx.strokeStyle = `rgba(16, 185, 129, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, this.scale * (0.15 + ease * 0.65), 0, Math.PI * 2);
        ctx.stroke();
      } else if (r.kind === 'remove') {
        ctx.strokeStyle = `rgba(239, 68, 68, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, this.scale * (0.75 - ease * 0.55), 0, Math.PI * 2);
        ctx.stroke();
      } else if (r.kind === 'knock') {
        ctx.strokeStyle = `rgba(217, 119, 6, ${(alpha * 0.85).toFixed(3)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, this.scale * (0.08 + ease * 0.45), 0, Math.PI * 2);
        ctx.stroke();
      } else if (r.kind === 'slit') {
        ctx.strokeStyle = `rgba(16, 185, 129, ${(alpha * 0.75).toFixed(3)})`;
        ctx.lineWidth = 3 * (1 - t * 0.5);
        ctx.beginPath();
        ctx.arc(p.x, p.y, this.scale * (0.4 + ease * 2.8), 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawCursorReticle(ctx: CanvasRenderingContext2D, wx: number, wy: number, mode: 'add' | 'remove'): void {
    const p = this.worldToScreen(wx, wy);
    const r = mode === 'add' ? this.scale * 0.42 : this.scale * 0.90;
    ctx.save();
    ctx.strokeStyle = mode === 'add' ? 'rgba(13, 148, 136, 0.78)' : 'rgba(220, 38, 38, 0.78)';
    ctx.fillStyle = mode === 'add' ? 'rgba(13, 148, 136, 0.10)' : 'rgba(220, 38, 38, 0.10)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(p.x - 4.5, p.y);
    ctx.lineTo(p.x + 4.5, p.y);
    if (mode === 'add') {
      ctx.moveTo(p.x, p.y - 4.5);
      ctx.lineTo(p.x, p.y + 4.5);
    }
    ctx.stroke();
    ctx.restore();
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
  ): void {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}

export { SENSOR_RANGE_WALL };
