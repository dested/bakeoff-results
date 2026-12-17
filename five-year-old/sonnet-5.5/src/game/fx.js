// Particles, bubbles and finger-painted rainbows.

import { INK, RAINBOW, ellipse, circle, fillStroke, star, heart, roundRect, sprite, eye, mouth, shine } from '../art/common.js';
import { TAU, clamp } from '../util.js';

const MAX = 520;

const cache = new Map();
function cached(key, size, draw) {
  let c = cache.get(key);
  if (!c) {
    c = sprite(size, size, (g) => { g.translate(size / 2, size / 2); draw(g); }, 2);
    cache.set(key, c);
  }
  return c;
}

function puffSprite(color, edge) {
  return cached('puff' + color, 140, (g) => {
    const b = [[0, -18, 34], [28, -8, 28], [30, 20, 24], [4, 26, 32], [-28, 18, 27], [-32, -10, 27], [0, 2, 40]];
    g.fillStyle = edge;
    for (const [x, y, r] of b) { circle(g, x, y, r + 5); g.fill(); }
    g.fillStyle = color;
    for (const [x, y, r] of b) { circle(g, x, y, r); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,0.55)';
    for (const [x, y, r] of [[-10, -22, 16], [22, -10, 9], [-30, -12, 10]]) { circle(g, x, y, r); g.fill(); }
  });
}

export { puffSprite };

export function bubbleSprite() {
  return cached('bubble', 140, (g) => {
    const R = 62;
    const body = g.createRadialGradient(0, 0, R * 0.35, 0, 0, R);
    body.addColorStop(0, 'rgba(255,255,255,0.04)');
    body.addColorStop(0.72, 'rgba(190,235,255,0.14)');
    body.addColorStop(0.92, 'rgba(255,200,250,0.38)');
    body.addColorStop(1, 'rgba(255,255,255,0.75)');
    g.fillStyle = body;
    circle(g, 0, 0, R);
    g.fill();
    // thin-film colours round the rim
    if (g.createConicGradient) {
      const cg = g.createConicGradient(0.6, 0, 0);
      ['#ff9ad5', '#ffe58a', '#9dffb0', '#8fe3ff', '#c3a6ff', '#ff9ad5'].forEach((c, i, a) => cg.addColorStop(i / (a.length - 1), c));
      g.strokeStyle = cg;
      g.lineWidth = 5;
      circle(g, 0, 0, R - 3);
      g.stroke();
      g.globalAlpha = 0.35;
      g.lineWidth = 9;
      g.beginPath();
      g.arc(0, 0, R - 13, 0.4, 2.2);
      g.stroke();
      g.globalAlpha = 1;
    }
    g.strokeStyle = 'rgba(255,255,255,0.95)';
    g.lineWidth = 2;
    circle(g, 0, 0, R);
    g.stroke();
    g.lineCap = 'round';
    g.lineWidth = 8;
    g.beginPath();
    g.arc(0, 0, R - 15, Math.PI * 1.08, Math.PI * 1.42);
    g.stroke();
    g.fillStyle = '#fff';
    circle(g, -R * 0.55, R * 0.05, 4.5);
    g.fill();
    circle(g, R * 0.38, R * 0.5, 7);
    g.globalAlpha = 0.7;
    g.fill();
  });
}

function glowSprite(color) {
  return cached('glow' + color, 100, (g) => {
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 50);
    gr.addColorStop(0, color);
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    circle(g, 0, 0, 50);
    g.fill();
  });
}

export function noteShape(ctx, s) {
  ellipse(ctx, -s * 0.35, s * 0.55, s * 0.36, s * 0.27, -0.4);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-s * 0.02, s * 0.5);
  ctx.lineTo(-s * 0.02, -s * 0.7);
  ctx.quadraticCurveTo(s * 0.55, -s * 0.5, s * 0.5, s * 0.02);
  ctx.lineWidth = s * 0.17;
  ctx.stroke();
}

export class Fx {
  constructor(rng) {
    this.rng = rng;
    this.p = [];
    this.trails = [];
    this.shake = 0;
    this.added = 0; // particles ever made, not counting touch ripples
  }

  add(o) {
    if (o.kind !== 'ripple') this.added++;
    if (this.p.length >= MAX) this.p.splice(0, this.p.length - MAX + 1);
    const q = { kind: 'sparkle', x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, rot: 0, vr: 0, size: 20, grow: 0, life: 1, age: 0, color: '#fff', ...o };
    this.p.push(q);
    return q;
  }

  burst(x, y, n, o, speed = 200) {
    const r = this.rng;
    for (let i = 0; i < n; i++) {
      const a = r.range(0, TAU), v = r.range(speed * 0.35, speed);
      this.add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: r.range(0, TAU), vr: r.range(-5, 5), drag: 2, ...o, size: (o.size || 16) * r.range(0.65, 1.25), life: (o.life || 0.9) * r.range(0.7, 1.2) });
    }
  }

  sparkles(x, y, n = 8, speed = 180, color) {
    const r = this.rng;
    for (let i = 0; i < n; i++) this.burst(x, y, 1, { kind: 'sparkle', color: color || r.pick(RAINBOW), size: 16, life: 0.8 }, speed);
  }

  confetti(x, y, n = 30, speed = 520) {
    const r = this.rng;
    for (let i = 0; i < n; i++) {
      const a = r.range(-Math.PI, 0), v = r.range(speed * 0.3, speed);
      this.add({ kind: 'confetti', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 520, drag: 1.3, rot: r.range(0, TAU), vr: r.range(-12, 12), size: r.range(8, 15), color: r.pick(RAINBOW), life: r.range(1.4, 2.4) });
    }
  }

  puff(x, y, vx, vy, color, edge, size = 50, life = 1.6) {
    this.add({ kind: 'puff', x, y, vx, vy, drag: 2.1, g: -16, rot: this.rng.range(-0.5, 0.5), vr: this.rng.range(-0.8, 0.8), size: size * 0.45, grow: size * 1.1, color, edge, life });
  }

  ripple(x, y) {
    this.add({ kind: 'ripple', x, y, size: 18, grow: 190, life: 0.42 });
  }

  trail(id, width = 46, life = 2.6, behind = false) {
    const t = { id, pts: [], width, life, done: false, behind };
    this.trails.push(t);
    if (this.trails.length > 14) this.trails.shift();
    return t;
  }

  update(dt) {
    this.shake = Math.max(0, this.shake - dt * 2.2);
    const p = this.p;
    let j = 0;
    for (let i = 0; i < p.length; i++) {
      const q = p[i];
      q.age += dt;
      if (q.age >= q.life) continue;
      const k = Math.max(0, 1 - q.drag * dt);
      q.vx *= k;
      q.vy = q.vy * k + q.g * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.rot += q.vr * dt;
      if (q.grow) q.size += q.grow * dt * Math.max(0, 1 - q.age / q.life);
      p[j++] = q;
    }
    p.length = j;
    for (const t of this.trails) {
      let n = 0;
      for (const pt of t.pts) { pt.age += dt; if (pt.age < t.life) t.pts[n++] = pt; }
      t.pts.length = n;
    }
    this.trails = this.trails.filter((t) => t.pts.length || !t.done);
  }

  drawTrails(ctx, behind = false) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const t of this.trails) {
      const n = t.pts.length;
      if (n < 2 || !!t.behind !== behind) continue;
      const bands = 6, bw = t.width / bands;
      // draw as a few segments so the tail can fade
      const chunk = Math.max(2, Math.ceil(n / 8));
      for (let s = 0; s < n - 1; s += chunk) {
        const e = Math.min(n - 1, s + chunk);
        const a = clamp(1 - t.pts[s].age / t.life, 0, 1);
        const alpha = Math.min(1, a * 1.8) * 0.92;
        for (let b = 0; b < bands; b++) {
          const off = (b - (bands - 1) / 2) * bw * (0.4 + 0.6 * a);
          ctx.strokeStyle = RAINBOW[[0, 1, 2, 3, 4, 6][b]];
          ctx.globalAlpha = alpha;
          ctx.lineWidth = bw * (0.5 + 0.5 * a) + 1;
          ctx.beginPath();
          for (let i = s; i <= e; i++) {
            const prev = t.pts[Math.max(0, i - 1)], next = t.pts[Math.min(n - 1, i + 1)];
            let nx = -(next.y - prev.y), ny = next.x - prev.x;
            const l = Math.hypot(nx, ny) || 1;
            nx /= l; ny /= l;
            const x = t.pts[i].x + nx * off, y = t.pts[i].y + ny * off;
            i === s ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  draw(ctx, t, layer = 'front') {
    for (const q of this.p) {
      if ((q.layer || 'front') !== layer) continue;
      const k = q.age / q.life;
      const fade = k < 0.7 ? 1 : (1 - k) / 0.3;
      ctx.save();
      ctx.globalAlpha = clamp(fade, 0, 1);
      ctx.translate(q.x, q.y);
      switch (q.kind) {
        case 'puff': {
          const s = q.size * 2;
          ctx.rotate(q.rot);
          ctx.globalAlpha *= 0.92;
          ctx.drawImage(puffSprite(q.color, q.edge || 'rgba(120,60,150,0.55)'), -s / 2, -s / 2, s, s);
          break;
        }
        case 'sparkle': {
          const s = q.size * (1 - k * 0.5) * (0.75 + 0.25 * Math.sin(t * 20 + q.rot * 7));
          ctx.rotate(q.rot);
          star(ctx, 0, 0, s, 4, 0.32);
          ctx.fillStyle = q.color;
          ctx.fill();
          star(ctx, 0, 0, s * 0.5, 4, 0.32);
          ctx.fillStyle = '#fff';
          ctx.fill();
          break;
        }
        case 'star':
          ctx.rotate(q.rot);
          star(ctx, 0, 0, q.size);
          fillStroke(ctx, q.color, 2.5, 'rgba(120,70,20,0.6)');
          break;
        case 'heart': {
          ctx.rotate(Math.sin(q.age * 4 + q.rot) * 0.25);
          heart(ctx, 0, 0, q.size);
          fillStroke(ctx, q.color, 3, 'rgba(140,30,90,0.6)');
          shine(ctx, -q.size * 0.35, -q.size * 0.3, q.size * 0.22, q.size * 0.13, -0.6, 0.9);
          break;
        }
        case 'confetti':
          ctx.rotate(q.rot);
          ctx.scale(1, Math.cos(q.age * 9 + q.vr));
          ctx.fillStyle = q.color;
          ctx.fillRect(-q.size / 2, -q.size / 3, q.size, q.size * 0.66);
          break;
        case 'ripple': {
          ctx.globalAlpha = (1 - k) * 0.9;
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 7 * (1 - k) + 1;
          circle(ctx, 0, 0, q.size);
          ctx.stroke();
          const s = q.size * 0.9;
          ctx.drawImage(glowSprite('rgba(255,255,255,0.8)'), -s / 2, -s / 2, s, s);
          break;
        }
        case 'ring': {
          ctx.strokeStyle = q.color;
          ctx.lineWidth = Math.max(3, q.size * 0.28);
          ellipse(ctx, 0, 0, q.size, q.size * 0.72, q.rot);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,0.8)';
          ctx.lineWidth = Math.max(1.5, q.size * 0.07);
          ctx.beginPath();
          ctx.ellipse(0, 0, q.size, q.size * 0.72, q.rot, 3.4, 4.8);
          ctx.stroke();
          break;
        }
        case 'note':
          ctx.rotate(Math.sin(q.age * 6 + q.rot) * 0.2);
          ctx.fillStyle = q.color;
          ctx.strokeStyle = q.color;
          ctx.lineWidth = 4;
          noteShape(ctx, q.size);
          break;
        case 'drop':
          circle(ctx, 0, 0, q.size * (1 - k));
          ctx.fillStyle = q.color;
          ctx.fill();
          break;
        case 'flame': {
          ctx.globalCompositeOperation = 'lighter';
          const s = q.size * 2 * (1 - k * 0.6);
          ctx.drawImage(glowSprite(k < 0.35 ? 'rgba(255,230,90,0.95)' : 'rgba(255,90,30,0.85)'), -s / 2, -s / 2, s, s);
          break;
        }
        case 'glow': {
          const s = q.size * 2;
          ctx.globalAlpha *= 0.8;
          ctx.drawImage(glowSprite(q.color), -s / 2, -s / 2, s, s);
          break;
        }
        case 'snow':
          ctx.rotate(q.rot);
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          for (let i = 0; i < 3; i++) {
            const a = (i * Math.PI) / 3;
            ctx.moveTo(Math.cos(a) * q.size, Math.sin(a) * q.size);
            ctx.lineTo(-Math.cos(a) * q.size, -Math.sin(a) * q.size);
          }
          ctx.stroke();
          break;
        case 'kernel': {
          ctx.rotate(q.rot);
          ctx.fillStyle = '#fff6d8';
          ctx.strokeStyle = '#c9932f';
          ctx.lineWidth = 2;
          for (const [x, y, s] of [[-0.35, 0.1, 0.55], [0.35, 0.15, 0.5], [0, -0.35, 0.6]]) {
            circle(ctx, x * q.size, y * q.size, s * q.size);
            ctx.stroke();
            ctx.fill();
          }
          break;
        }
        case 'stink': {
          const s = q.size;
          ctx.translate(0, Math.sin(q.age * 4) * 8);
          ctx.globalAlpha *= 0.93;
          ctx.drawImage(puffSprite('#a8d94a', 'rgba(70,110,20,0.8)'), -s, -s, s * 2, s * 2);
          eye(ctx, -s * 0.22, -s * 0.08, s * 0.12, { mood: 'happy', color: '#3f5a12' });
          eye(ctx, s * 0.22, -s * 0.08, s * 0.12, { mood: 'happy', color: '#3f5a12' });
          mouth(ctx, 0, s * 0.2, s * 0.2, { open: 0.7, color: '#3f5a12' });
          ctx.strokeStyle = 'rgba(120,160,30,0.8)';
          ctx.lineWidth = 5;
          ctx.lineCap = 'round';
          for (let i = -1; i <= 1; i++) {
            ctx.beginPath();
            const x = i * s * 0.5;
            ctx.moveTo(x, -s * 0.78);
            ctx.bezierCurveTo(x + 14, -s * 0.95, x - 14, -s * 1.08, x + Math.sin(q.age * 5 + i) * 8, -s * 1.25);
            ctx.stroke();
          }
          break;
        }
        case 'sprite':
          ctx.rotate(q.rot);
          q.draw(ctx, q);
          break;
      }
      ctx.restore();
    }
  }
}
