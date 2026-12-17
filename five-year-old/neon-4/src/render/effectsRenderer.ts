import type { GameEngine } from '../game/engine';
import { INK_COLOR, RAINBOW_BANDS } from '../game/palettes';
import { clamp } from '../prng';
import type { Bubble, FlyingTreat, Particle, RainbowRibbon, TreatId } from '../types';
import { drawFivePointStar, drawFourPointStar } from './skyAndWorld';
import { drawMiniHeart } from './unicornRenderer';

export function drawRainbows(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
  for (const rb of engine.rainbows) {
    drawRainbowRibbon(ctx, rb);
  }
}

function drawRainbowRibbon(ctx: CanvasRenderingContext2D, rb: RainbowRibbon): void {
  if (rb.points.length < 2) return;
  const fade = rb.isComplete ? clamp(1 - rb.life / rb.maxLife, 0, 1) : 1;
  if (fade <= 0.01) return;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Soft outer luminous bloom
  ctx.globalAlpha = 0.25 * fade;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = rb.width + 18;
  traceSmoothCurve(ctx, rb.points);
  ctx.stroke();

  // 6 silky overlapping watercolor rainbow bands!
  const bandStep = rb.width / RAINBOW_BANDS.length;
  for (let i = 0; i < RAINBOW_BANDS.length; i++) {
    const offset = (i - (RAINBOW_BANDS.length - 1) * 0.5) * bandStep;
    ctx.globalAlpha = 0.78 * fade;
    ctx.strokeStyle = RAINBOW_BANDS[i];
    ctx.lineWidth = bandStep + 2.5;
    ctx.save();
    ctx.translate(0, offset);
    traceSmoothCurve(ctx, rb.points);
    ctx.stroke();
    ctx.restore();
  }

  // Sparkling stardust glints riding along the rainbow!
  ctx.globalAlpha = 0.9 * fade;
  ctx.fillStyle = '#ffffff';
  const step = Math.max(3, Math.floor(rb.points.length / 8));
  for (let i = 1; i < rb.points.length; i += step) {
    const pt = rb.points[i];
    const tw = 0.5 + 0.5 * Math.sin(rb.shimmerPhase + i * 1.1);
    drawFourPointStar(ctx, pt.x, pt.y + Math.sin(i) * 8, 5 + tw * 6, 1.8);
  }

  ctx.restore();
}

function traceSmoothCurve(
  ctx: CanvasRenderingContext2D,
  pts: Array<{ x: number; y: number }>
): void {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) * 0.5;
    const my = (pts[i].y + pts[i + 1].y) * 0.5;
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last.x, last.y);
}

export function drawBubbles(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
  for (const b of engine.bubbles) {
    drawIridescentBubble(ctx, b, engine.simTime);
  }
}

function drawIridescentBubble(
  ctx: CanvasRenderingContext2D,
  b: Bubble,
  t: number
): void {
  ctx.save();
  ctx.translate(b.x, b.y);

  if (b.popping) {
    const p = b.popProgress;
    const r = b.radius * (1 + p * 0.45);
    ctx.globalAlpha = 1 - p;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3 * (1 - p);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.65, Math.sin(a) * r * 0.65);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // Organic soft soap-bubble wobble
  const wX = 1 + Math.sin(b.wobblePhase) * b.wobbleAmp;
  const wY = 1 - Math.sin(b.wobblePhase) * b.wobbleAmp;
  ctx.scale(wX, wY);

  const r = b.radius;
  const hue = (b.hueShift + t * 38) % 360;

  // Translucent pearlescent interior gradient
  const bodyGrad = ctx.createRadialGradient(-r * 0.25, -r * 0.28, r * 0.08, 0, 0, r);
  if (b.kind === 'fart') {
    bodyGrad.addColorStop(0, 'rgba(255, 255, 255, 0.48)');
    bodyGrad.addColorStop(0.55, `hsla(${(hue + 280) % 360}, 95%, 80%, 0.28)`);
    bodyGrad.addColorStop(0.85, `hsla(${(hue + 60) % 360}, 95%, 72%, 0.42)`);
    bodyGrad.addColorStop(1, 'rgba(255, 220, 245, 0.72)');
  } else if (b.kind === 'dream') {
    bodyGrad.addColorStop(0, 'rgba(255, 252, 224, 0.42)');
    bodyGrad.addColorStop(0.7, 'rgba(182, 165, 255, 0.25)');
    bodyGrad.addColorStop(1, 'rgba(255, 242, 185, 0.65)');
  } else {
    bodyGrad.addColorStop(0, 'rgba(255, 255, 255, 0.36)');
    bodyGrad.addColorStop(0.62, `hsla(${hue}, 90%, 82%, 0.16)`);
    bodyGrad.addColorStop(0.86, `hsla(${(hue + 140) % 360}, 95%, 76%, 0.34)`);
    bodyGrad.addColorStop(1, `hsla(${(hue + 240) % 360}, 95%, 86%, 0.68)`);
  }

  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Thin-film iridescent rainbow crescent arc inside lower-right rim!
  ctx.save();
  ctx.rotate(Math.sin(t * 0.9 + b.id) * 0.4);
  ctx.strokeStyle = `hsla(${(hue + 190) % 360}, 100%, 76%, 0.62)`;
  ctx.lineWidth = Math.max(2, r * 0.11);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.82, 0.25 * Math.PI, 0.78 * Math.PI);
  ctx.stroke();

  ctx.strokeStyle = `hsla(${(hue + 45) % 360}, 100%, 80%, 0.55)`;
  ctx.lineWidth = Math.max(1.5, r * 0.08);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.82, 1.15 * Math.PI, 1.55 * Math.PI);
  ctx.stroke();
  ctx.restore();

  // Crisp soap-film rim
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  // Dual glossy window-light specular highlights!
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.34, -r * 0.34, r * 0.22, r * 0.12, -0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-r * 0.12, -r * 0.54, r * 0.065, 0, Math.PI * 2);
  ctx.fill();

  // Inside dream bubbles: cute tiny golden crescent moon or music note (ZERO letters!)
  if (b.kind === 'dream') {
    ctx.fillStyle = '#fff3a8';
    drawFivePointStar(ctx, 0, 2, r * 0.34, r * 0.15);
  }

  ctx.restore();
}

export function drawFlyingTreats(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
  for (const ft of engine.flyingTreats) {
    ctx.save();
    ctx.translate(ft.x, ft.y);
    ctx.rotate(Math.sin(ft.rotation) * 0.25);
    drawTreatIcon(ctx, ft.treat, 0, 0, 28 * ft.scale);
    ctx.restore();
  }
}

export function drawTreatIcon(
  ctx: CanvasRenderingContext2D,
  treat: TreatId,
  x: number,
  y: number,
  size: number
): void {
  ctx.save();
  ctx.translate(x, y);
  const s = size / 24;
  ctx.scale(s, s);
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 2.2;

  if (treat === 'bean') {
    // Rainbow Magic Baked Bean!
    const g = ctx.createLinearGradient(-14, -10, 14, 10);
    g.addColorStop(0, '#ff75a8');
    g.addColorStop(0.5, '#ffe06b');
    g.addColorStop(1, '#75d9ff');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-12, 2);
    ctx.bezierCurveTo(-16, -14, 14, -18, 14, -2);
    ctx.bezierCurveTo(14, 14, -4, 16, -8, 6);
    ctx.bezierCurveTo(-10, 1, -4, -1, -2, -3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Glossy shine
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(2, -7, 5, 2.5, -0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (treat === 'soapberry') {
    // Cluster of glossy iridescent soapberries
    const pts = [
      [-7, 2, '#99e6ff'],
      [7, 2, '#ffb3e6'],
      [0, -7, '#c4a8ff'],
      [0, 9, '#99ffda'],
    ] as const;
    for (const [bx, by, col] of pts) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(bx, by, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(bx - 2.5, by - 2.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (treat === 'chili') {
    // Sparkle Chili Pepper!
    ctx.fillStyle = '#ff5757';
    ctx.beginPath();
    ctx.moveTo(-10, -8);
    ctx.quadraticCurveTo(14, -12, 13, 12);
    ctx.quadraticCurveTo(-2, 12, -10, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#6ad97b';
    ctx.beginPath();
    ctx.arc(-9, -8, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (treat === 'soda') {
    // Fizzy Pastel Soda Cup with straw!
    ctx.fillStyle = '#80e5ff';
    ctx.beginPath();
    ctx.moveTo(-10, -6);
    ctx.lineTo(-7, 13);
    ctx.lineTo(7, 13);
    ctx.lineTo(10, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Foamy cloud top
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-5, -8, 6, 0, Math.PI * 2);
    ctx.arc(4, -9, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Pink striped straw
    ctx.strokeStyle = '#ff6ba8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(2, -12);
    ctx.lineTo(8, -20);
    ctx.stroke();
  } else if (treat === 'cupcake') {
    ctx.fillStyle = '#ffd699';
    ctx.beginPath();
    ctx.moveTo(-10, 2);
    ctx.lineTo(-7, 13);
    ctx.lineTo(7, 13);
    ctx.lineTo(10, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff85c0';
    ctx.beginPath();
    ctx.arc(-6, -1, 7, 0, Math.PI * 2);
    ctx.arc(6, -1, 7, 0, Math.PI * 2);
    ctx.arc(0, -7, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff426b';
    ctx.beginPath();
    ctx.arc(0, -16, 3.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (treat === 'giggleberry') {
    ctx.fillStyle = '#c87aff';
    ctx.beginPath();
    ctx.arc(0, 2, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Tiny giggling face on the berry!
    ctx.fillStyle = INK_COLOR;
    ctx.beginPath();
    ctx.arc(-4, 0, 2, 0, Math.PI * 2);
    ctx.arc(4, 0, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 4, 4, 0, Math.PI);
    ctx.stroke();
    ctx.fillStyle = '#7be695';
    ctx.beginPath();
    ctx.ellipse(0, -11, 7, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (treat === 'icecream') {
    ctx.fillStyle = '#f2c17d';
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(0, 16);
    ctx.lineTo(8, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#9ee8ff';
    ctx.beginPath();
    ctx.arc(0, -4, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffe56b';
    drawFivePointStar(ctx, 0, -6, 5, 2.3);
  } else if (treat === 'crownapple') {
    ctx.fillStyle = '#ffd95e';
    ctx.beginPath();
    ctx.arc(0, 3, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Little golden crown on top of apple
    ctx.fillStyle = '#ff72b6';
    ctx.beginPath();
    ctx.moveTo(-8, -8);
    ctx.lineTo(-9, -17);
    ctx.lineTo(-3, -12);
    ctx.lineTo(0, -19);
    ctx.lineTo(3, -12);
    ctx.lineTo(9, -17);
    ctx.lineTo(8, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (treat === 'marshmallow') {
    ctx.fillStyle = '#fff5fa';
    ctx.beginPath();
    ctx.roundRect(-12, -10, 24, 20, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffb3d9';
    ctx.beginPath();
    ctx.ellipse(0, -8, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK_COLOR;
    ctx.beginPath();
    ctx.arc(-4, 1, 1.8, 0, Math.PI * 2);
    ctx.arc(4, 1, 1.8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // mooncookie
    ctx.fillStyle = '#ffe685';
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0.5, Math.PI * 2 - 0.5);
    ctx.quadraticCurveTo(-2, 0, Math.cos(0.5) * 13, Math.sin(0.5) * 13);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    drawFourPointStar(ctx, 6, -4, 5, 1.5);
  }

  ctx.restore();
}

export function drawParticlesAndRipples(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
  // Touch ripples
  for (const r of engine.ripples) {
    ctx.save();
    ctx.globalAlpha = r.alpha * 0.72;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Particles
  for (const p of engine.particles) {
    drawParticle(ctx, p);
  }
}

function drawParticle(ctx: CanvasRenderingContext2D, p: Particle): void {
  ctx.save();
  ctx.globalAlpha = clamp(p.alpha, 0, 1);
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rotation);

  if (p.kind === 'ring') {
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 3 * p.alpha;
    ctx.beginPath();
    ctx.arc(0, 0, p.size, 0, Math.PI * 2);
    ctx.stroke();
  } else if (p.kind === 'star') {
    ctx.fillStyle = p.color;
    drawFivePointStar(ctx, 0, 0, p.size, p.size * 0.45);
  } else if (p.kind === 'sparkle') {
    ctx.fillStyle = p.color;
    drawFourPointStar(ctx, 0, 0, p.size, p.size * 0.28);
  } else if (p.kind === 'heart') {
    ctx.fillStyle = p.color;
    drawMiniHeart(ctx, 0, 0, p.size);
  } else if (p.kind === 'puff' || p.kind === 'foam') {
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(0, 0, p.size, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.kind === 'note') {
    // Musical eighth note icon (no text!)
    ctx.fillStyle = p.color;
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(-3, 4, 5.5, 4, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(2, 3);
    ctx.lineTo(2, -12);
    ctx.quadraticCurveTo(10, -10, 9, -3);
    ctx.stroke();
  } else if (p.kind === 'moon') {
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(0, 0, p.size * 0.7, 0.5, Math.PI * 2 - 0.5);
    ctx.quadraticCurveTo(-2, 0, Math.cos(0.5) * p.size * 0.7, Math.sin(0.5) * p.size * 0.7);
    ctx.fill();
  } else if (p.kind === 'confetti') {
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.roundRect(-p.size * 0.5, -p.size * 0.3, p.size, p.size * 0.6, 2);
    ctx.fill();
  } else {
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function drawIdleHint(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
  if (!engine.idleHint.active) return;
  const h = engine.idleHint;
  const pulse = 0.5 + 0.5 * Math.sin(h.pulse);
  const r = 34 + pulse * 18;

  ctx.save();
  ctx.translate(h.x, h.y);

  // Soft pulsing golden sparkle halo inviting a tap (ZERO words!)
  ctx.strokeStyle = `rgba(255, 240, 145, ${(0.85 - pulse * 0.45).toFixed(2)})`;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  // Orbiting gentle fairy sparkles
  ctx.fillStyle = '#fff9c4';
  for (let i = 0; i < 3; i++) {
    const a = h.pulse * 0.9 + (i * Math.PI * 2) / 3;
    drawFourPointStar(ctx, Math.cos(a) * (r + 4), Math.sin(a) * (r + 4), 9, 2.8);
  }

  ctx.restore();
}
