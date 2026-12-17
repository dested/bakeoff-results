// Shared drawing helpers. Everything in the game is drawn with these, so it
// all looks like it came out of the same picture book.

export const INK = '#4b2a63';
export const RAINBOW = ['#ff5a7e', '#ff9a3d', '#ffd83d', '#63dd78', '#43c6f5', '#6f7bff', '#c271ff'];

export function ellipse(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, Math.PI * 2);
}

export function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.01, r), 0, Math.PI * 2);
}

// Safari before 16 has no roundRect; without this the whole game would stop there.
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r = 0) {
    const k = Math.min(Array.isArray(r) ? r[0] : r, Math.abs(w) / 2, Math.abs(h) / 2);
    this.moveTo(x + k, y);
    this.arcTo(x + w, y, x + w, y + h, k);
    this.arcTo(x + w, y + h, x, y + h, k);
    this.arcTo(x, y + h, x, y, k);
    this.arcTo(x, y, x + w, y, k);
    this.closePath();
    return this;
  };
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function fillStroke(ctx, fill, lw = 4, stroke = INK) {
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (lw > 0) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = stroke;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

// lin(ctx, x0, y0, x1, y1, '#fff', '#ccc', ...) evenly spaced stops
export function lin(ctx, x0, y0, x1, y1, ...colors) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  colors.forEach((c, i) => g.addColorStop(colors.length === 1 ? 0 : i / (colors.length - 1), c));
  return g;
}

// A lit-from-top-left ball gradient.
export function ball(ctx, x, y, r, light, mid, dark) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.05, x, y, r * 1.15);
  g.addColorStop(0, light);
  g.addColorStop(0.55, mid);
  g.addColorStop(1, dark);
  return g;
}

export function shine(ctx, x, y, rx, ry, rot = -0.5, alpha = 0.55) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = '#ffffff';
  ellipse(ctx, x, y, rx, ry, rot);
  ctx.fill();
  ctx.restore();
}

export function softShadow(ctx, x, y, rx, ry, alpha = 0.28) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, `rgba(40,10,70,${alpha})`);
  g.addColorStop(0.65, `rgba(40,10,70,${alpha * 0.6})`);
  g.addColorStop(1, 'rgba(40,10,70,0)');
  ctx.fillStyle = g;
  circle(ctx, 0, 0, 1);
  ctx.fill();
  ctx.restore();
}

export function blush(ctx, x, y, r, alpha = 0.55) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, 0.65);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, `rgba(255,95,150,${alpha})`);
  g.addColorStop(1, 'rgba(255,95,150,0)');
  ctx.fillStyle = g;
  circle(ctx, 0, 0, r);
  ctx.fill();
  ctx.restore();
}

// Big glossy eye.  mood: 'happy' | 'laugh' | 'sleep' | 'surprised' | 'stinky' | 'love' | 'dizzy' | 'proud'
// blink: 0 open .. 1 closed.  lookX/lookY: -1..1
export function eye(ctx, x, y, r, { blink = 0, lookX = 0, lookY = 0, mood = 'happy', color = INK, lash = false, side = 1 } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2.5, r * 0.28);
  if (mood === 'laugh' || mood === 'proud') {
    ctx.beginPath();
    ctx.arc(0, r * 0.35, r * 0.85, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
  } else if (mood === 'sleep' || blink > 0.75) {
    ctx.beginPath();
    ctx.arc(0, -r * 0.35, r * 0.85, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  } else if (mood === 'stinky') {
    // scrunched  > <
    ctx.beginPath();
    ctx.moveTo(-r * 0.6 * side, -r * 0.55);
    ctx.lineTo(r * 0.45 * side, 0);
    ctx.lineTo(-r * 0.6 * side, r * 0.55);
    ctx.stroke();
  } else if (mood === 'dizzy') {
    ctx.lineWidth = Math.max(2, r * 0.18);
    ctx.beginPath();
    for (let a = 0; a < Math.PI * 4.5; a += 0.3) {
      const rr = (a / (Math.PI * 4.5)) * r;
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
      a === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.stroke();
  } else {
    const big = mood === 'surprised' ? 1.15 : 1;
    const sq = 1 - blink;
    ctx.scale(big, big * Math.max(0.12, sq));
    ctx.fillStyle = '#fff';
    ellipse(ctx, 0, 0, r, r * 1.08);
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, r * 0.12);
    ctx.stroke();
    const px = lookX * r * 0.22, py = lookY * r * 0.22;
    const pr = mood === 'surprised' ? r * 0.52 : r * 0.72;
    if (mood === 'love') {
      ctx.fillStyle = '#ff3d7f';
      heart(ctx, px, py, pr * 1.05);
      ctx.fill();
    } else {
      const g = ctx.createLinearGradient(0, py - pr, 0, py + pr);
      g.addColorStop(0, color);
      g.addColorStop(1, '#8b4fc4');
      ctx.fillStyle = g;
      circle(ctx, px, py, pr);
      ctx.fill();
    }
    ctx.fillStyle = '#fff';
    circle(ctx, px - pr * 0.33, py - pr * 0.38, pr * 0.36);
    ctx.fill();
    circle(ctx, px + pr * 0.36, py + pr * 0.34, pr * 0.16);
    ctx.fill();
  }
  if (lash) {
    ctx.lineWidth = Math.max(2, r * 0.18);
    ctx.strokeStyle = color;
    ctx.beginPath();
    const s = side;
    ctx.moveTo(s * r * 0.75, -r * 0.6);
    ctx.quadraticCurveTo(s * r * 1.15, -r * 0.8, s * r * 1.35, -r * 1.1);
    ctx.moveTo(s * r * 0.92, -r * 0.2);
    ctx.quadraticCurveTo(s * r * 1.3, -r * 0.3, s * r * 1.55, -r * 0.45);
    ctx.stroke();
  }
  ctx.restore();
}

// Mouth centred at x,y, half-width w.  open: 0..1
export function mouth(ctx, x, y, w, { open = 0, mood = 'happy', color = INK } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2.5, w * 0.16);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (mood === 'surprised' && open < 0.2) open = 0.5;
  if (mood === 'laugh' && open < 0.2) open = 0.8;
  if (mood === 'stinky' && open < 0.2) {
    ctx.beginPath();
    ctx.moveTo(-w, 0);
    ctx.quadraticCurveTo(-w * 0.5, -w * 0.45, 0, 0);
    ctx.quadraticCurveTo(w * 0.5, w * 0.45, w, 0);
    ctx.stroke();
  } else if (mood === 'surprised') {
    ellipse(ctx, 0, open * w * 0.25, w * 0.45, w * (0.25 + open * 0.55));
    fillStroke(ctx, '#7a2350', ctx.lineWidth, color);
  } else if (open > 0.06) {
    const h = open * w * 1.25;
    ctx.beginPath();
    ctx.moveTo(-w, -w * 0.05);
    ctx.quadraticCurveTo(0, w * 0.2, w, -w * 0.05);
    ctx.quadraticCurveTo(w * 0.7, h, 0, h);
    ctx.quadraticCurveTo(-w * 0.7, h, -w, -w * 0.05);
    ctx.closePath();
    ctx.fillStyle = '#7a2350';
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#ff7fa8';
    ellipse(ctx, 0, h, w * 0.65, h * 0.42);
    ctx.fill();
    ctx.restore();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(0, -w * 0.55, w, Math.PI * 0.22, Math.PI * 0.78);
    ctx.stroke();
  }
  ctx.restore();
}

export function star(ctx, x, y, r, points = 5, inner = 0.48, rot = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = rot + (i * Math.PI) / points;
    const rr = i % 2 ? r * inner : r;
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.closePath();
}

export function heart(ctx, x, y, r) {
  ctx.beginPath();
  ctx.moveTo(x, y + r * 0.85);
  ctx.bezierCurveTo(x - r * 1.35, y, x - r * 0.85, y - r * 1.05, x, y - r * 0.4);
  ctx.bezierCurveTo(x + r * 0.85, y - r * 1.05, x + r * 1.35, y, x, y + r * 0.85);
  ctx.closePath();
}

// Draw something once to an offscreen canvas and reuse it.
export function sprite(w, h, draw, scale = 2) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * scale);
  c.height = Math.ceil(h * scale);
  const g = c.getContext('2d');
  g.scale(scale, scale);
  draw(g);
  return c;
}
