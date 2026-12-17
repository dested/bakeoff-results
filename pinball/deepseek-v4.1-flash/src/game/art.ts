import { darken, mix, rgba } from './color';
import type { TableConfig, ThemeColors } from './types';

export const BG_W = 600;
export const BG_H = 1000;
export const BG_SCALE = 2;

export function hullPath(ctx: CanvasRenderingContext2D): void {
  ctx.beginPath();
  ctx.moveTo(20, 800);
  ctx.lineTo(20, 180);
  ctx.arc(160, 180, 140, Math.PI, Math.PI * 1.5, false);
  ctx.lineTo(436, 40);
  ctx.arc(436, 180, 140, Math.PI * 1.5, Math.PI * 2, false);
  ctx.lineTo(576, 968);
  ctx.lineTo(516, 968);
  ctx.lineTo(516, 800);
  ctx.lineTo(372, 878);
  ctx.lineTo(378, 878);
  ctx.lineTo(378, 1000);
  ctx.lineTo(158, 1000);
  ctx.lineTo(158, 878);
  ctx.lineTo(164, 878);
  ctx.lineTo(20, 800);
  ctx.closePath();
}

function rngFactory(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function starField(ctx: CanvasRenderingContext2D, c: ThemeColors, rnd: () => number, count: number, maxY: number) {
  for (let i = 0; i < count; i++) {
    const x = 24 + rnd() * 552;
    const y = 34 + Math.pow(rnd(), 1.4) * (maxY - 34);
    const r = 0.5 + rnd() * 1.7;
    const pick = rnd();
    const col = pick > 0.72 ? c.accent : pick > 0.42 ? c.secondary : '#ffffff';
    ctx.fillStyle = rgba(col, 0.25 + rnd() * 0.65);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (rnd() > 0.88) {
      ctx.strokeStyle = rgba(col, 0.28);
      ctx.lineWidth = 0.8;
      const s = r * 4;
      ctx.beginPath();
      ctx.moveTo(x - s, y);
      ctx.lineTo(x + s, y);
      ctx.moveTo(x, y - s);
      ctx.lineTo(x, y + s);
      ctx.stroke();
    }
  }
}

function arrow(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, size: number, color: string, alpha: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = rgba(color, alpha);
  ctx.lineWidth = Math.max(2, size * 0.22);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-size * 0.5, -size * 0.55);
  ctx.lineTo(size * 0.35, 0);
  ctx.lineTo(-size * 0.5, size * 0.55);
  ctx.stroke();
  ctx.restore();
}

function glowLine(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, color: string, alpha: number, width: number) {
  const g = ctx.createLinearGradient(x1, y1, x2, y2);
  g.addColorStop(0, rgba(color, 0));
  g.addColorStop(0.5, rgba(color, alpha));
  g.addColorStop(1, rgba(color, 0));
  ctx.strokeStyle = g;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawCommonFloor(ctx: CanvasRenderingContext2D, c: ThemeColors, table: TableConfig) {
  // Bottom drain falloff.
  const floor = ctx.createLinearGradient(0, 780, 0, 1000);
  floor.addColorStop(0, 'rgba(0,0,0,0)');
  floor.addColorStop(0.62, 'rgba(0,0,0,0.28)');
  floor.addColorStop(1, 'rgba(0,0,0,0.82)');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 760, 600, 240);

  // Shooter lane treatment.
  const lane = ctx.createLinearGradient(516, 0, 576, 0);
  lane.addColorStop(0, 'rgba(0,0,0,0.5)');
  lane.addColorStop(0.45, 'rgba(0,0,0,0.08)');
  lane.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = lane;
  ctx.fillRect(516, 200, 60, 768);
  for (let i = 0; i < 6; i++) {
    arrow(ctx, 546, 330 + i * 82, -Math.PI / 2, 16, c.accent, 0.28 - i * 0.025);
  }
  ctx.save();
  ctx.translate(557, 828);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = rgba(c.accent, 0.42);
  ctx.font = '700 11px Orbitron, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('LAUNCH LANE', 0, 0);
  ctx.restore();

  // Playfield direction chevrons.
  arrow(ctx, 266, 782, Math.PI / 2, 26, c.accent, 0.25);
  arrow(ctx, 266, 822, Math.PI / 2, 22, c.accent, 0.18);
  for (let i = 0; i < 3; i++) {
    arrow(ctx, 112, 548 + i * 24, Math.PI / 2, 15, c.secondary, 0.26 - i * 0.05);
    arrow(ctx, 424, 548 + i * 24, Math.PI / 2, 15, c.secondary, 0.26 - i * 0.05);
  }

  // Big watermark title.
  ctx.save();
  ctx.translate(268, 812);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = "900 58px Orbitron, sans-serif";
  ctx.fillStyle = rgba(c.text, 0.035);
  ctx.fillText(table.name.toUpperCase().slice(0, 12), 0, 0);
  ctx.restore();

  // Fine tech ticks along the playfield edges.
  ctx.strokeStyle = rgba(c.wall, 0.14);
  ctx.lineWidth = 1;
  for (let y = 210; y < 770; y += 26) {
    ctx.beginPath();
    ctx.moveTo(30, y);
    ctx.lineTo(30 + (y % 4 === 0 ? 10 : 5), y);
    ctx.moveTo(506, y);
    ctx.lineTo(506 - (y % 4 === 0 ? 10 : 5), y);
    ctx.stroke();
  }
}

function drawSynthwave(ctx: CanvasRenderingContext2D, c: ThemeColors, rnd: () => number) {
  // Deep sky gradient.
  const g = ctx.createLinearGradient(0, 0, 0, 1000);
  g.addColorStop(0, c.bgTop);
  g.addColorStop(0.36, c.surface);
  g.addColorStop(0.66, mix(c.surfaceAlt, c.bgBottom, 0.25));
  g.addColorStop(1, darken(c.bgBottom, 0.42));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 600, 1000);

  starField(ctx, c, rnd, 105, 520);

  // Sun with classic scanline cutouts.
  const cx = 268;
  const cy = 478;
  const R = 168;
  ctx.save();
  const sunGrad = ctx.createLinearGradient(0, cy - R, 0, cy + R);
  sunGrad.addColorStop(0, rgba(c.accent, 0.5));
  sunGrad.addColorStop(0.48, rgba('#ff7b54', 0.42));
  sunGrad.addColorStop(1, rgba(c.primary, 0.4));
  ctx.fillStyle = sunGrad;
  // Top continuous portion.
  ctx.beginPath();
  ctx.rect(0, 0, 600, cy + 10);
  ctx.clip();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Broken lower bands.
  let bandTop = cy + 12;
  let h = 20;
  for (let i = 0; i < 7; i++) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, bandTop, 600, h);
    ctx.clip();
    const sg = ctx.createLinearGradient(0, cy - R, 0, cy + R);
    sg.addColorStop(0, rgba(c.accent, 0.5));
    sg.addColorStop(0.55, rgba(c.primary, 0.4));
    sg.addColorStop(1, rgba(c.primary, 0.3));
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    bandTop += h + 7 + i * 1.5;
    h = Math.max(8, h - 2.2);
  }

  // Orbit rings.
  ctx.save();
  for (let i = 0; i < 4; i++) {
    ctx.strokeStyle = rgba(i % 2 ? c.secondary : c.primary, 0.15 - i * 0.025);
    ctx.lineWidth = i === 0 ? 2 : 1;
    ctx.setLineDash(i === 2 ? [4, 9] : []);
    ctx.beginPath();
    ctx.ellipse(cx, cy, R + 34 + i * 28, (R + 34 + i * 28) * 0.72, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Horizon glow.
  const hg = ctx.createLinearGradient(0, 0, 600, 0);
  hg.addColorStop(0, rgba(c.primary, 0));
  hg.addColorStop(0.5, rgba(c.secondary, 0.55));
  hg.addColorStop(1, rgba(c.primary, 0));
  ctx.fillStyle = hg;
  ctx.fillRect(0, 592, 600, 2.5);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const hb = ctx.createLinearGradient(0, 560, 0, 650);
  hb.addColorStop(0, 'rgba(0,0,0,0)');
  hb.addColorStop(0.5, rgba(c.secondary, 0.14));
  hb.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = hb;
  ctx.fillRect(0, 540, 600, 120);
  ctx.restore();

  // Perspective grid below horizon.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 594, 600, 406);
  ctx.clip();
  const vx = 268;
  const vy = 500;
  for (let k = -9; k <= 15; k++) {
    const bx = 268 + k * 58;
    const grad = ctx.createLinearGradient(vx, vy, bx, 1000);
    grad.addColorStop(0, rgba(c.primary, 0));
    grad.addColorStop(0.3, rgba(c.primary, 0.18));
    grad.addColorStop(1, rgba(c.primary, 0.34));
    ctx.strokeStyle = grad;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(vx, vy);
    ctx.lineTo(bx, 1000);
    ctx.stroke();
  }
  for (let i = 1; i <= 13; i++) {
    const t = i / 13;
    const y = 594 + Math.pow(t, 2.05) * 420;
    ctx.strokeStyle = rgba(c.secondary, 0.08 + t * 0.2);
    ctx.lineWidth = 0.8 + t * 1.6;
    ctx.beginPath();
    ctx.moveTo(-20, y);
    ctx.lineTo(620, y);
    ctx.stroke();
  }
  ctx.restore();

  // Corner light beams.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [x0, dir] of [
    [30, 1],
    [570, -1],
  ] as const) {
    const beam = ctx.createLinearGradient(x0, 40, x0 + dir * 120, 600);
    beam.addColorStop(0, rgba(c.secondary, 0.16));
    beam.addColorStop(1, rgba(c.secondary, 0));
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(x0, 45);
    ctx.lineTo(x0 + dir * 36, 45);
    ctx.lineTo(x0 + dir * 190, 620);
    ctx.lineTo(x0 + dir * 30, 620);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Glow blobs behind the bumper cluster and slingshots.
  for (const [x, y, col, a] of [
    [188, 356, c.primary, 0.14],
    [348, 356, c.secondary, 0.14],
    [268, 422, c.accent, 0.11],
    [268, 236, c.primary, 0.15],
  ] as const) {
    const rg = ctx.createRadialGradient(x, y, 2, x, y, 105);
    rg.addColorStop(0, rgba(col, a));
    rg.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = rg;
    ctx.fillRect(x - 110, y - 110, 220, 220);
  }

  // Neon horizon ticks/mountains.
  ctx.save();
  ctx.strokeStyle = rgba(c.secondary, 0.22);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let x = 24; x <= 516; x += 8) {
    const y = 590 - Math.abs(Math.sin(x * 0.052) * 22) - Math.abs(Math.sin(x * 0.021 + 1) * 12);
    if (x === 24) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawAbyss(ctx: CanvasRenderingContext2D, c: ThemeColors, rnd: () => number) {
  const g = ctx.createLinearGradient(0, 0, 0, 1000);
  g.addColorStop(0, c.bgTop);
  g.addColorStop(0.28, mix(c.surface, c.secondary, 0.1));
  g.addColorStop(0.64, c.surfaceAlt);
  g.addColorStop(1, '#031019');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 600, 1000);

  // Caustic wave bands.
  ctx.save();
  for (let k = 0; k < 9; k++) {
    ctx.beginPath();
    const baseY = 170 + k * 62;
    for (let x = 0; x <= 600; x += 10) {
      const y = baseY + Math.sin(x * 0.021 + k * 0.9) * 20 + Math.sin(x * 0.047 + k * 1.7) * 7;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = rgba(k % 2 ? c.secondary : c.primary, 0.09 - k * 0.004);
    ctx.lineWidth = 1.4 + (k % 3);
    ctx.stroke();
  }
  ctx.restore();

  // Light shafts from the surface.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const rays = [-0.55, -0.3, -0.08, 0.14, 0.38, 0.6];
  for (let i = 0; i < rays.length; i++) {
    const a = rays[i];
    const x0 = 268 + a * 160;
    const x1 = 268 + a * 680;
    const w = 22 + (i % 3) * 10;
    const rg = ctx.createLinearGradient(0, 40, 0, 720);
    rg.addColorStop(0, rgba(c.secondary, 0.19));
    rg.addColorStop(0.5, rgba(c.primary, 0.06));
    rg.addColorStop(1, rgba(c.primary, 0));
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(x0 - w * 0.35, 40);
    ctx.lineTo(x0 + w * 0.35, 40);
    ctx.lineTo(x1 + w, 760);
    ctx.lineTo(x1 - w, 760);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Sunken seal / trident behind the saucer.
  ctx.save();
  ctx.translate(268, 468);
  ctx.strokeStyle = rgba(c.accent, 0.14);
  ctx.lineWidth = 2;
  for (const r of [96, 126, 170, 230]) {
    ctx.setLineDash(r === 170 ? [6, 12] : []);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.strokeStyle = rgba(c.accent, 0.2);
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -72);
  ctx.lineTo(0, 78);
  ctx.moveTo(-42, -58);
  ctx.quadraticCurveTo(-46, -22, -26, -12);
  ctx.moveTo(42, -58);
  ctx.quadraticCurveTo(46, -22, 26, -12);
  ctx.moveTo(-32, 32);
  ctx.quadraticCurveTo(0, 58, 32, 32);
  ctx.stroke();
  ctx.fillStyle = rgba(c.accent, 0.2);
  ctx.beginPath();
  ctx.moveTo(-12, -76);
  ctx.lineTo(0, -102);
  ctx.lineTo(12, -76);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Bubbles.
  for (let i = 0; i < 52; i++) {
    const x = 28 + rnd() * 544;
    const y = 50 + rnd() * 820;
    const r = 1.5 + Math.pow(rnd(), 2) * 15;
    ctx.strokeStyle = rgba(c.secondary, 0.1 + rnd() * 0.18);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = rgba('#ffffff', 0.14 + rnd() * 0.16);
    ctx.beginPath();
    ctx.arc(x - r * 0.32, y - r * 0.32, Math.max(0.6, r * 0.16), 0, Math.PI * 2);
    ctx.fill();
  }

  // Kelp silhouettes at the sides.
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const left = i % 2 === 0;
    const bx = left ? 32 + (i % 5) * 5 : 500 - (i % 5) * 5;
    const h = 180 + ((i * 37) % 150);
    const sway = (i % 3 - 1) * 28;
    ctx.strokeStyle = rgba(i % 3 === 0 ? c.primary : c.secondary, 0.15 + (i % 4) * 0.025);
    ctx.lineWidth = 3 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(bx, 930);
    ctx.bezierCurveTo(bx - sway, 930 - h * 0.33, bx + sway, 930 - h * 0.66, bx - sway * 0.4, 930 - h);
    ctx.stroke();
  }
  ctx.restore();

  // Sandy floor ripples.
  ctx.save();
  for (let i = 0; i < 6; i++) {
    const y = 900 + i * 16;
    ctx.strokeStyle = rgba(c.accent, 0.07);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(30, y);
    ctx.bezierCurveTo(160, y - 12, 420, y + 12, 570, y);
    ctx.stroke();
  }
  ctx.restore();

  // Bokeh glow.
  for (const [x, y, col, a] of [
    [268, 274, c.secondary, 0.13],
    [158, 342, c.primary, 0.12],
    [378, 342, c.accent, 0.09],
    [268, 468, c.primary, 0.13],
  ] as const) {
    const rg = ctx.createRadialGradient(x, y, 2, x, y, 120);
    rg.addColorStop(0, rgba(col, a));
    rg.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = rg;
    ctx.fillRect(x - 124, y - 124, 248, 248);
  }
}

function drawSolar(ctx: CanvasRenderingContext2D, c: ThemeColors, rnd: () => number) {
  const g = ctx.createLinearGradient(0, 0, 0, 1000);
  g.addColorStop(0, c.bgTop);
  g.addColorStop(0.34, c.surface);
  g.addColorStop(0.7, mix(c.surfaceAlt, c.bgBottom, 0.4));
  g.addColorStop(1, darken(c.bgBottom, 0.48));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 600, 1000);

  starField(ctx, c, rnd, 85, 520);

  const cx = 268;
  const cy = 332;
  // Radiating beams.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + 0.12;
    const len = 300 + (i % 3) * 70;
    const wide = 0.035 + (i % 4) * 0.012;
    const beam = ctx.createRadialGradient(cx, cy, 40, cx, cy, len);
    beam.addColorStop(0, rgba(c.accent, 0.13));
    beam.addColorStop(1, rgba(c.primary, 0));
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, len, a - wide, a + wide);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Solar disc.
  const rg = ctx.createRadialGradient(cx - 30, cy - 34, 8, cx, cy, 178);
  rg.addColorStop(0, rgba('#fff6c9', 0.56));
  rg.addColorStop(0.35, rgba(c.accent, 0.44));
  rg.addColorStop(0.72, rgba(c.primary, 0.35));
  rg.addColorStop(1, rgba(c.danger, 0));
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.arc(cx, cy, 186, 0, Math.PI * 2);
  ctx.fill();

  // Flare loops.
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.3;
    const r1 = 150 + (i % 3) * 12;
    const r2 = r1 + 55 + (i % 2) * 30;
    const x1 = cx + Math.cos(a) * r1;
    const y1 = cy + Math.sin(a) * r1;
    const x2 = cx + Math.cos(a + 0.23) * r2;
    const y2 = cy + Math.sin(a + 0.23) * r2;
    const mx = cx + Math.cos(a + 0.3) * r2;
    const my = cy + Math.sin(a + 0.3) * r2;
    ctx.strokeStyle = rgba(i % 2 ? c.accent : c.primary, 0.2);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(mx, my, x2, y2);
    ctx.stroke();
  }
  ctx.restore();

  // Orbital rings.
  ctx.save();
  for (let i = 0; i < 5; i++) {
    ctx.strokeStyle = rgba(i % 2 ? c.secondary : c.accent, 0.16 - i * 0.022);
    ctx.lineWidth = i === 0 ? 2 : 1.1;
    ctx.setLineDash(i === 1 ? [10, 8] : i === 3 ? [3, 6] : []);
    ctx.beginPath();
    ctx.ellipse(cx, 420, 205 + i * 28, 68 + i * 18, -0.26 + i * 0.09, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Plasma arcs in lower field.
  ctx.save();
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 5; i++) {
    ctx.strokeStyle = rgba(c.primary, 0.13 - i * 0.015);
    ctx.beginPath();
    for (let x = 20; x <= 580; x += 12) {
      const y = 640 + i * 48 + Math.sin(x * 0.016 + i * 1.2) * 24 + Math.sin(x * 0.041 + i) * 8;
      if (x === 20) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Radial tick ring.
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const r0 = 206;
    const r1 = r0 + (i % 4 === 0 ? 16 : 7);
    ctx.strokeStyle = rgba(c.accent, i % 4 === 0 ? 0.22 : 0.1);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.restore();

  // Glow blobs for the bumper diamond and saucer.
  for (const [x, y, col, a] of [
    [268, 278, c.accent, 0.16],
    [186, 356, c.primary, 0.13],
    [350, 356, c.secondary, 0.13],
    [268, 432, c.primary, 0.13],
    [268, 544, c.accent, 0.1],
  ] as const) {
    const b = ctx.createRadialGradient(x, y, 2, x, y, 105);
    b.addColorStop(0, rgba(col, a));
    b.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = b;
    ctx.fillRect(x - 108, y - 108, 216, 216);
  }
}

export function buildBackground(table: TableConfig): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = BG_W * BG_SCALE;
  canvas.height = BG_H * BG_SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.scale(BG_SCALE, BG_SCALE);
  const c = table.theme.colors;
  const rnd = rngFactory(0x51f15e + table.id.split('').reduce((a, ch) => a + ch.charCodeAt(0), 0));

  // Cabinet / metal surround.
  const cab = ctx.createLinearGradient(0, 0, 600, 1000);
  cab.addColorStop(0, darken(c.panel, 0.1));
  cab.addColorStop(0.5, mix(c.panel, '#000000', 0.35));
  cab.addColorStop(1, darken(c.panel, 0.25));
  ctx.fillStyle = cab;
  ctx.fillRect(0, 0, 600, 1000);
  ctx.save();
  ctx.strokeStyle = rgba(c.wall, 0.05);
  ctx.lineWidth = 1;
  for (let i = -1000; i < 1000; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 1000, 1000);
    ctx.stroke();
  }
  ctx.restore();

  // Clip to playfield interior.
  ctx.save();
  hullPath(ctx);
  ctx.clip();

  if (table.theme.art === 'abyss') drawAbyss(ctx, c, rnd);
  else if (table.theme.art === 'solar') drawSolar(ctx, c, rnd);
  else drawSynthwave(ctx, c, rnd);

  drawCommonFloor(ctx, c, table);

  // Inset edge shading so the art feels recessed under glass.
  ctx.save();
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 26;
  ctx.filter = 'blur(10px)';
  hullPath(ctx);
  ctx.stroke();
  ctx.restore();

  // Soft specular sheen from upper-left.
  const sheen = ctx.createLinearGradient(0, 30, 420, 470);
  sheen.addColorStop(0, 'rgba(255,255,255,0.075)');
  sheen.addColorStop(0.45, 'rgba(255,255,255,0.015)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.moveTo(20, 40);
  ctx.lineTo(260, 40);
  ctx.lineTo(110, 470);
  ctx.lineTo(20, 470);
  ctx.closePath();
  ctx.fill();

  ctx.restore();

  // Screws / rivets on the cabinet corners.
  const screw = (x: number, y: number) => {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.arc(x, y, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 2, y);
    ctx.lineTo(x + 2, y);
    ctx.stroke();
  };
  for (const [x, y] of [
    [9, 612],
    [9, 780],
    [9, 930],
    [591, 190],
    [591, 520],
    [591, 900],
  ]) {
    screw(x, y);
  }

  // Thin double border around the cabinet edge.
  ctx.strokeStyle = rgba(c.primary, 0.28);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(5, 5, 590, 990);
  ctx.strokeStyle = rgba(c.secondary, 0.14);
  ctx.lineWidth = 1;
  ctx.strokeRect(9, 9, 582, 982);

  return canvas;
}
