import { SwarmEngine } from '../sim/engine';
import { getPalette, UNIT_SPEED } from '../sim/types';
import { ViewTransform, worldToScreen } from './webgl';

export interface DragVisualState {
  active: boolean;
  sourceIds: number[]; // one or more chained friendly source stars
  targetId: number; // -1 if none snapped yet
  cursorWorldX: number;
  cursorWorldY: number;
  fraction: number; // 0.15 .. 1.0 dynamically controlled by pull-through drag or default
  isPullAdjusted: boolean; // true when player pulled past or eased back on target
  selectedIds: number[]; // tap/click, double-tap all, or marquee selected stars
  hoveredId: number; // desktop hover highlight (-1 if none)
  humanSide: number; // 0 in human matches, -1 in film/spectator mode
  marquee: { x0: number; y0: number; x1: number; y1: number } | null;
}

export class OverlayRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private cssW = 0;
  private cssH = 0;
  private dpr = 1;
  private elapsed = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable');
    this.ctx = ctx;
  }

  resize(cssW: number, cssH: number, dpr: number): void {
    const pw = Math.max(2, Math.round(cssW * dpr));
    const ph = Math.max(2, Math.round(cssH * dpr));
    if (this.canvas.width !== pw || this.canvas.height !== ph || this.dpr !== dpr) {
      this.canvas.width = pw;
      this.canvas.height = ph;
      this.cssW = cssW;
      this.cssH = cssH;
      this.dpr = dpr;
    }
  }

  render(engine: SwarmEngine, vt: ViewTransform, drag: DragVisualState, dt: number): void {
    this.elapsed += dt;
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.cssW, this.cssH);

    const stars = engine.stars;
    const scale = vt.scale;

    // 1. Subtle interactive rings (hover, click-selection, multi-star drag sources, target snap)
    if (drag.humanSide >= 0) {
      const humanPal = getPalette(drag.humanSide);

      // Hover halo
      if (!drag.active && drag.hoveredId >= 0 && drag.hoveredId < stars.length) {
        const hs = stars[drag.hoveredId];
        const [sx, sy] = worldToScreen(vt, hs.x, hs.y);
        const r = (hs.radius + 9) * scale;
        ctx.save();
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.strokeStyle =
          hs.owner === drag.humanSide
            ? 'rgba(255, 240, 198, 0.42)'
            : 'rgba(210, 224, 248, 0.24)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      }

      // Marquee / lasso gather box when dragging from empty space
      if (drag.marquee) {
        const [x0, y0] = worldToScreen(vt, drag.marquee.x0, drag.marquee.y0);
        const [x1, y1] = worldToScreen(vt, drag.marquee.x1, drag.marquee.y1);
        const rx = Math.min(x0, x1);
        const ry = Math.min(y0, y1);
        const rw = Math.abs(x1 - x0);
        const rh = Math.abs(y1 - y0);
        ctx.save();
        ctx.fillStyle = 'rgba(245, 199, 103, 0.06)';
        ctx.strokeStyle = 'rgba(245, 199, 103, 0.42)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([5, 5]);
        roundRect(ctx, rx, ry, rw, rh, 10);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Selected star(s) gentle breathing rings + subtle aim preview to hovered star
      if (!drag.active && drag.selectedIds.length > 0) {
        const pulse = 1 + 0.05 * Math.sin(this.elapsed * 4.5);
        for (const sid of drag.selectedIds) {
          const ss = stars[sid];
          if (!ss || ss.owner !== drag.humanSide) continue;
          const [sx, sy] = worldToScreen(vt, ss.x, ss.y);
          const r = (ss.radius + 11) * scale * pulse;
          ctx.save();
          ctx.beginPath();
          ctx.arc(sx, sy, r, 0, Math.PI * 2);
          ctx.strokeStyle = humanPal.coreHex;
          ctx.globalAlpha = 0.72;
          ctx.lineWidth = 1.8;
          ctx.stroke();

          if (drag.hoveredId >= 0 && drag.hoveredId !== sid) {
            const ts = stars[drag.hoveredId];
            const [tx, ty] = worldToScreen(vt, ts.x, ts.y);
            ctx.beginPath();
            ctx.setLineDash([4, 6]);
            ctx.moveTo(sx, sy);
            ctx.lineTo(tx, ty);
            ctx.strokeStyle = 'rgba(255, 238, 190, 0.28)';
            ctx.lineWidth = 1.2;
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // Active drag: curved starlight trajectory arcs, source % radial gauges, & pull-through gauge!
      if (drag.active && drag.sourceIds.length > 0) {
        const hasTarget = drag.targetId >= 0 && drag.targetId < stars.length;
        const dstStar = hasTarget ? stars[drag.targetId] : null;
        const [endX, endY] = dstStar
          ? worldToScreen(vt, dstStar.x, dstStar.y)
          : worldToScreen(vt, drag.cursorWorldX, drag.cursorWorldY);
        const [curX, curY] = worldToScreen(vt, drag.cursorWorldX, drag.cursorWorldY);

        let totalSend = 0;
        let maxEta = 0;

        for (let idx = 0; idx < drag.sourceIds.length; idx++) {
          const sid = drag.sourceIds[idx];
          const src = stars[sid];
          if (!src || src.owner !== drag.humanSide) continue;
          const [sx, sy] = worldToScreen(vt, src.x, src.y);

          const sendAmt =
            drag.fraction >= 0.995
              ? src.orbitCount
              : Math.min(src.orbitCount, Math.max(1, Math.round(src.orbitCount * drag.fraction)));
          totalSend += sendAmt;

          if (dstStar) {
            const eta = engine.getDistance(sid, dstStar.id) / UNIT_SPEED;
            if (eta > maxEta) maxEta = eta;
          }

          // Source circular % gauge around star rim
          const gaugeR = (src.radius + 11) * scale;
          ctx.save();
          // Subtle base track
          ctx.beginPath();
          ctx.arc(sx, sy, gaugeR, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(255, 240, 200, 0.16)';
          ctx.lineWidth = 2.6;
          ctx.stroke();

          // Luminous filled percentage arc starting at 12 o'clock
          const startAng = -Math.PI * 0.5;
          const endAng = startAng + Math.PI * 2 * drag.fraction;
          ctx.beginPath();
          ctx.arc(sx, sy, gaugeR, startAng, endAng);
          ctx.strokeStyle = drag.fraction >= 0.98 ? '#fff6d6' : humanPal.hex;
          ctx.lineWidth = 3.0;
          ctx.lineCap = 'round';
          ctx.shadowColor = humanPal.hex;
          ctx.shadowBlur = 10;
          ctx.stroke();
          ctx.restore();

          // Graceful curved trajectory beam from source rim to target/cursor
          if (!dstStar || dstStar.id !== sid) {
            const dx = endX - sx;
            const dy = endY - sy;
            const len = Math.hypot(dx, dy);
            if (len > 18) {
              const nx = dx / len;
              const ny = dy / len;
              const startOff = (src.radius + 14) * scale;
              const endOff = dstStar ? (dstStar.radius + 14) * scale : 0;
              if (len > startOff + endOff + 4) {
                const p0x = sx + nx * startOff;
                const p0y = sy + ny * startOff;
                const p2x = endX - nx * endOff;
                const p2y = endY - ny * endOff;
                // Subtle gentle curve perpendicular to flight vector
                const bend = Math.min(26, len * 0.08) * (src.chirality || 1);
                const cx = (p0x + p2x) * 0.5 - ny * bend;
                const cy = (p0y + p2y) * 0.5 + nx * bend;

                ctx.save();
                const grad = ctx.createLinearGradient(p0x, p0y, p2x, p2y);
                grad.addColorStop(0, 'rgba(245, 199, 103, 0.72)');
                grad.addColorStop(
                  1,
                  hasTarget ? 'rgba(255, 246, 214, 0.88)' : 'rgba(245, 199, 103, 0.28)'
                );
                ctx.beginPath();
                ctx.moveTo(p0x, p0y);
                ctx.quadraticCurveTo(cx, cy, p2x, p2y);
                ctx.strokeStyle = grad;
                ctx.lineWidth = hasTarget ? 1.8 + drag.fraction * 1.4 : 1.4;
                ctx.stroke();

                // Animated flowing light beads along the curve!
                const beadCount = Math.max(2, Math.min(7, Math.floor(len / 55)));
                const phase = (this.elapsed * 1.45) % 1;
                ctx.fillStyle = '#fff9e6';
                for (let b = 0; b < beadCount; b++) {
                  const t = (b / beadCount + phase) % 1;
                  const it = 1 - t;
                  const bx = it * it * p0x + 2 * it * t * cx + t * t * p2x;
                  const by = it * it * p0y + 2 * it * t * cy + t * t * p2y;
                  const r = (1.4 + drag.fraction * 1.1) * Math.sin(t * Math.PI);
                  ctx.globalAlpha = 0.85 * Math.sin(t * Math.PI);
                  ctx.beginPath();
                  ctx.arc(bx, by, r, 0, Math.PI * 2);
                  ctx.fill();
                }
                ctx.restore();
              }
            }
          }
        }

        // Target magnetic lock halo + pull-through tether & crisp readout!
        if (dstStar) {
          const [tx, ty] = worldToScreen(vt, dstStar.x, dstStar.y);
          const tr = (dstStar.radius + 13) * scale;
          const isFriendly = dstStar.owner === drag.humanSide;
          const lockColor = isFriendly ? 'rgba(255, 232, 168, 0.85)' : 'rgba(255, 248, 230, 0.9)';

          ctx.save();
          // Crisp magnetic target halo
          ctx.beginPath();
          ctx.arc(tx, ty, tr, 0, Math.PI * 2);
          ctx.strokeStyle = lockColor;
          ctx.lineWidth = 2.0;
          ctx.shadowColor = humanPal.hex;
          ctx.shadowBlur = 12;
          ctx.stroke();

          // Pull-through visual tether when dragging past/short of target center
          const pullDist = Math.hypot(curX - tx, curY - ty);
          if (drag.isPullAdjusted && pullDist > 10) {
            ctx.shadowBlur = 0;
            ctx.beginPath();
            ctx.moveTo(tx, ty);
            ctx.lineTo(curX, curY);
            ctx.strokeStyle = 'rgba(255, 238, 195, 0.45)';
            ctx.lineWidth = 1.6;
            ctx.setLineDash([3, 4]);
            ctx.stroke();
            ctx.setLineDash([]);

            ctx.beginPath();
            ctx.arc(curX, curY, 4.5, 0, Math.PI * 2);
            ctx.fillStyle = '#fff5d6';
            ctx.fill();
          }

          // Floating minimal readout badge right above the target star
          const pct = Math.round(drag.fraction * 100);
          const label = `${totalSend} · ${pct}%`;
          const sub = maxEta > 0 ? `${maxEta.toFixed(1)}s` : '';

          ctx.shadowBlur = 0;
          ctx.font = '500 13px "Outfit", sans-serif';
          const tw = ctx.measureText(label).width;
          const subW = sub ? ctx.measureText(sub).width + 10 : 0;
          const bw = tw + subW + 20;
          const bh = 26;
          const bx = tx - bw * 0.5;
          const by = ty - tr - bh - 10;

          ctx.fillStyle = 'rgba(9, 14, 28, 0.80)';
          ctx.strokeStyle = 'rgba(245, 199, 103, 0.42)';
          ctx.lineWidth = 1;
          roundRect(ctx, bx, by, bw, bh, 13);
          ctx.fill();
          ctx.stroke();

          ctx.textBaseline = 'middle';
          ctx.textAlign = 'left';
          ctx.fillStyle = '#fff6dc';
          ctx.fillText(label, bx + 10, by + bh * 0.5 + 0.5);
          if (sub) {
            ctx.fillStyle = 'rgba(180, 198, 226, 0.72)';
            ctx.font = '400 11.5px "Outfit", sans-serif';
            ctx.fillText(sub, bx + 10 + tw + 8, by + bh * 0.5 + 0.5);
          }
          ctx.restore();
        }
      }
    }

    // 2. Crisp Tabular Garrison Numerals Floating Inside Each Star
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const [sx, sy] = worldToScreen(vt, s.x, s.y);
      const fontSize = Math.max(11, Math.round((10.5 + s.tier * 2.2) * scale));
      ctx.font = `${s.owner >= 0 ? 600 : 500} ${fontSize}px "Outfit", sans-serif`;

      const text = String(Math.max(0, s.orbitCount));
      // Soft dark halo behind digits for effortless legibility on blazing cores
      ctx.shadowColor = 'rgba(4, 7, 16, 0.92)';
      ctx.shadowBlur = 7 * scale;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
      ctx.fillStyle = s.owner >= 0 ? 'rgba(255, 252, 245, 0.96)' : 'rgba(218, 228, 244, 0.86)';
      ctx.fillText(text, sx, sy + 0.5);
    }
    ctx.restore();
  }
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
