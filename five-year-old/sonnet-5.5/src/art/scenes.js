// The five places. `back` is painted once per resize and cached; `front`
// details sway live; `props` are the things in a place that answer a touch.

import { INK, RAINBOW, ellipse, circle, fillStroke, lin, ball, shine, softShadow, star, heart, roundRect, eye, mouth, blush } from './common.js';
import { TAU, clamp, Rng } from '../util.js';

const LINE = '#5a3a7a';

function hill(ctx, W, H, baseY, amp, phase, freq, top, bottom, rim) {
  ctx.beginPath();
  ctx.moveTo(-20, H + 20);
  for (let x = -20; x <= W + 20; x += 12) {
    const y = baseY + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 2.3 + phase * 1.7) * amp * 0.3;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W + 20, H + 20);
  ctx.closePath();
  ctx.fillStyle = lin(ctx, 0, baseY - amp, 0, baseY + 220, top, bottom);
  ctx.fill();
  if (rim) {
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = rim;
    ctx.lineWidth = 12;
    ctx.stroke();
    ctx.restore();
  }
}

function tuft(ctx, x, y, s, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 3 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let k = -2; k <= 2; k++) {
    ctx.moveTo(x + k * 4 * s, y);
    ctx.quadraticCurveTo(x + k * 6 * s, y - 10 * s, x + k * 9 * s, y - (17 - Math.abs(k) * 3) * s);
  }
  ctx.stroke();
}

export function flower(ctx, x, y, s, color, spin = 0, petals = 6) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.rotate(spin);
  ctx.fillStyle = color;
  ctx.strokeStyle = 'rgba(90,40,110,0.45)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * TAU;
    ellipse(ctx, Math.cos(a) * 11, Math.sin(a) * 11, 10.5, 7.5, a);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = '#ffe14d';
  circle(ctx, 0, 0, 7.5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  circle(ctx, -2, -2.5, 2.4);
  ctx.fill();
  ctx.restore();
}

function lollipop(ctx, x, y, r, colA, colB, spin) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#d9c4e8';
  ctx.lineWidth = r * 0.3;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y + r * 2.6);
  ctx.stroke();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = r * 0.18;
  ctx.stroke();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  circle(ctx, 0, 0, r);
  fillStroke(ctx, colA, 4, LINE);
  ctx.strokeStyle = colB;
  ctx.lineWidth = r * 0.2;
  ctx.beginPath();
  for (let a = 0; a < TAU * 2.6; a += 0.2) {
    const rr = (a / (TAU * 2.6)) * r * 0.86;
    const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
    a === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();
  shine(ctx, x - r * 0.4, y - r * 0.45, r * 0.25, r * 0.13, -0.7, 0.8);
}

// ------------------------------------------------------------------ backs

const backs = {
  meadow(ctx, W, H, g) {
    const r = new Rng(11);
    hill(ctx, W, H, g - 190, 34, 0.6, 0.0062, '#b9e8c9', '#8fd6b0', 'rgba(255,255,255,0.35)');
    // far trees
    for (let i = 0; i < 14; i++) {
      const x = r.range(0, W), y = g - 190 + Math.sin(x * 0.0062 + 0.6) * 34 + r.range(2, 20);
      const s = r.range(16, 30);
      circle(ctx, x, y - s, s);
      ctx.fillStyle = ball(ctx, x, y - s, s, '#b4ebb0', '#7ecf9a', '#5fb489');
      ctx.fill();
    }
    hill(ctx, W, H, g - 112, 40, 2.6, 0.0049, '#9be37a', '#5cc264', 'rgba(255,255,200,0.45)');
    hill(ctx, W, H, g - 34, 16, 4.1, 0.0071, '#86dc5c', '#3ea455', 'rgba(240,255,170,0.55)');
    // winding path
    ctx.beginPath();
    ctx.moveTo(W * 0.46, g - 34);
    ctx.bezierCurveTo(W * 0.56, g + 20, W * 0.34, g + 60, W * 0.3, H + 20);
    ctx.lineTo(W * 0.64, H + 20);
    ctx.bezierCurveTo(W * 0.62, g + 60, W * 0.62, g + 10, W * 0.49, g - 34);
    ctx.closePath();
    ctx.fillStyle = lin(ctx, 0, g - 40, 0, H, 'rgba(255,230,190,0.55)', 'rgba(255,214,170,0.9)');
    ctx.fill();
    for (let i = 0; i < 90; i++) {
      const x = r.range(0, W), y = r.range(g - 90, H);
      tuft(ctx, x, y, r.range(0.6, 1.2), r.chance(0.5) ? 'rgba(40,140,70,0.5)' : 'rgba(200,255,150,0.6)');
    }
    const cols = ['#ff8fc7', '#ffffff', '#c9a2ff', '#ffb35c', '#7fd4ff'];
    for (let i = 0; i < 46; i++) {
      const x = r.range(0, W), y = r.range(g - 80, H - 6);
      flower(ctx, x, y, r.range(0.3, 0.62), r.pick(cols), r.range(0, 1));
    }
  },

  sea(ctx, W, H, g) {
    const r = new Rng(23);
    // distant reefs
    for (let k = 0; k < 2; k++) {
      hill(ctx, W, H, g - 160 + k * 74, 46 - k * 14, 1 + k * 2, 0.009 - k * 0.002, k ? 'rgba(80,80,180,0.85)' : 'rgba(70,120,200,0.55)', k ? 'rgba(50,40,130,0.9)' : 'rgba(50,70,160,0.7)');
    }
    hill(ctx, W, H, g - 26, 18, 2.2, 0.0065, '#ffe7ae', '#d99f7d', 'rgba(255,255,230,0.7)');
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = r.chance(0.5) ? 'rgba(160,100,90,0.35)' : 'rgba(255,255,255,0.55)';
      circle(ctx, r.range(0, W), r.range(g - 6, H), r.range(1.2, 3.4));
      ctx.fill();
    }
    // coral
    const coral = (x, y, s, c) => {
      ctx.strokeStyle = c;
      ctx.lineCap = 'round';
      const branch = (px, py, ang, len, w, d) => {
        const nx = px + Math.cos(ang) * len, ny = py + Math.sin(ang) * len;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.quadraticCurveTo(px + Math.cos(ang) * len * 0.3, ny, nx, ny);
        ctx.stroke();
        if (d > 0) {
          branch(nx, ny, ang - r.range(0.3, 0.8), len * 0.74, w * 0.74, d - 1);
          branch(nx, ny, ang + r.range(0.3, 0.8), len * 0.74, w * 0.74, d - 1);
        }
      };
      branch(x, y, -Math.PI / 2, 44 * s, 18 * s, 3);
    };
    coral(W * 0.055, g + 14, 1.15, '#ff6f91');
    coral(W * 0.93, g - 2, 1.3, '#ff9a5a');
    coral(W * 0.36, g - 44, 0.6, '#d479ff');
    coral(W * 0.66, g - 40, 0.7, '#ff6f91');
    for (let i = 0; i < 9; i++) {
      const x = r.range(20, W - 20), y = r.range(g + 30, H - 20), s = r.range(9, 17);
      star(ctx, x, y, s, 5, 0.5, r.range(0, 6));
      fillStroke(ctx, r.pick(['#ff8a65', '#ff6f91', '#ffc93c']), 3, 'rgba(120,50,90,0.6)');
    }
  },

  sky(ctx, W, H, g) {
    const r = new Rng(5);
    // far rainbow castle
    const cx = W * 0.74, cy = g - 150;
    const tower = (x, w, h, roof) => {
      roundRect(ctx, x - w / 2, cy - h, w, h + 40, 8);
      fillStroke(ctx, lin(ctx, x - w / 2, 0, x + w / 2, 0, '#fff4fb', '#e9cdf6'), 3, '#8f6cb8');
      ctx.beginPath();
      ctx.moveTo(x - w / 2 - 8, cy - h);
      ctx.quadraticCurveTo(x, cy - h - w * 0.5, x, cy - h - w * 1.35);
      ctx.quadraticCurveTo(x, cy - h - w * 0.5, x + w / 2 + 8, cy - h);
      ctx.closePath();
      fillStroke(ctx, roof, 3, '#8f6cb8');
      ctx.fillStyle = '#ffd76a';
      roundRect(ctx, x - w * 0.14, cy - h + 18, w * 0.28, w * 0.45, w * 0.14);
      ctx.fill();
    };
    tower(cx - 70, 38, 90, '#ff8fc7');
    tower(cx + 70, 38, 110, '#7fd4ff');
    tower(cx - 30, 46, 128, '#c9a2ff');
    tower(cx + 26, 52, 160, '#ffb35c');
    const cloudRow = (y, rad, col, shade, seed) => {
      const rr = new Rng(seed);
      for (let x = -40; x < W + 80; x += rad * 1.05) {
        const s = rad * rr.range(0.7, 1.35), yy = y + rr.range(-16, 16);
        circle(ctx, x, yy, s);
        ctx.fillStyle = ball(ctx, x, yy, s, '#ffffff', col, shade);
        ctx.fill();
      }
      ctx.fillStyle = col;
      ctx.fillRect(-20, y + rad * 0.3, W + 40, H - y);
    };
    cloudRow(g - 108, 56, '#f6d9f4', '#d3aee8', 3);
    cloudRow(g - 20, 66, '#fbeaff', '#cdb4f2', 9);
    cloudRow(g + 96, 80, '#fff5ff', '#d9c2f7', 17);
    for (let i = 0; i < 26; i++) {
      star(ctx, r.range(0, W), r.range(g + 10, H), r.range(5, 10), 4, 0.35);
      ctx.fillStyle = 'rgba(255,210,90,0.8)';
      ctx.fill();
    }
  },

  moon(ctx, W, H, g) {
    const r = new Rng(31);
    // home planet
    const ex = W * 0.2, ey = g - 300;
    ctx.save();
    const glow = ctx.createRadialGradient(ex, ey, 40, ex, ey, 110);
    glow.addColorStop(0, 'rgba(120,200,255,0.55)');
    glow.addColorStop(1, 'rgba(120,200,255,0)');
    ctx.fillStyle = glow;
    circle(ctx, ex, ey, 110);
    ctx.fill();
    circle(ctx, ex, ey, 62);
    ctx.fillStyle = ball(ctx, ex, ey, 62, '#bdeaff', '#4aa8ee', '#2a56b0');
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = '#6ed392';
    ellipse(ctx, ex - 22, ey - 18, 30, 19, 0.4); ctx.fill();
    ellipse(ctx, ex + 26, ey + 20, 25, 30, -0.3); ctx.fill();
    ellipse(ctx, ex + 28, ey - 34, 18, 9, 0.2); ctx.fill();
    ctx.restore();
    hill(ctx, W, H, g - 120, 30, 3.1, 0.008, '#8b7cc4', '#5b4a96', 'rgba(220,210,255,0.5)');
    hill(ctx, W, H, g - 30, 12, 1.2, 0.006, '#d9d0f2', '#8a7bbd', 'rgba(255,255,255,0.8)');
    for (let i = 0; i < 24; i++) {
      const x = r.range(0, W), y = r.range(g - 5, H), s = r.range(10, 44);
      ellipse(ctx, x, y, s, s * 0.36);
      ctx.fillStyle = 'rgba(110,90,170,0.4)';
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x, y, s, s * 0.36, 0, 0.1, Math.PI - 0.1);
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    // little flag with a star
    const fx = W * 0.7, fy = g - 70;
    ctx.strokeStyle = '#eee8ff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx, fy - 90);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(fx, fy - 90);
    ctx.quadraticCurveTo(fx + 30, fy - 100, fx + 58, fy - 84);
    ctx.quadraticCurveTo(fx + 34, fy - 66, fx, fy - 54);
    fillStroke(ctx, '#ff8fc7', 3, LINE);
    star(ctx, fx + 24, fy - 76, 11);
    ctx.fillStyle = '#ffe14d';
    ctx.fill();
  },

  candy(ctx, W, H, g) {
    const r = new Rng(47);
    // ice cream mountains
    const mountain = (x, w, h, scoop) => {
      ctx.beginPath();
      ctx.moveTo(x - w, g - 60);
      ctx.quadraticCurveTo(x - w * 0.35, g - 60 - h, x, g - 60 - h);
      ctx.quadraticCurveTo(x + w * 0.35, g - 60 - h, x + w, g - 60);
      ctx.fillStyle = lin(ctx, x - w, 0, x + w, 0, '#f6c995', '#d99a6c');
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - w * 0.55, g - 60 - h * 0.66);
      ctx.quadraticCurveTo(x, g - 60 - h * 1.28, x + w * 0.55, g - 60 - h * 0.66);
      for (let i = 4; i >= -4; i--) {
        const px = x + (i / 4) * w * 0.55;
        ctx.quadraticCurveTo(px + w * 0.07, g - 60 - h * (i % 2 ? 0.5 : 0.72), px, g - 60 - h * 0.66);
      }
      ctx.fillStyle = scoop;
      ctx.fill();
    };
    mountain(W * 0.22, 190, 210, '#ffc2e2');
    mountain(W * 0.63, 150, 160, '#c8f4de');
    mountain(W * 0.94, 180, 240, '#fff2c4');
    hill(ctx, W, H, g - 100, 34, 0.4, 0.0085, '#ffb3d9', '#f07fb8', 'rgba(255,255,255,0.7)');
    // chocolate river
    ctx.beginPath();
    ctx.moveTo(-20, g - 62);
    ctx.bezierCurveTo(W * 0.3, g - 100, W * 0.6, g - 20, W + 20, g - 70);
    ctx.lineTo(W + 20, g - 30);
    ctx.bezierCurveTo(W * 0.6, g + 30, W * 0.3, g - 50, -20, g - 20);
    ctx.closePath();
    ctx.fillStyle = lin(ctx, 0, g - 90, 0, g, '#a5643f', '#7a4226');
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,190,0.5)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(W * 0.1, g - 56);
    ctx.quadraticCurveTo(W * 0.2, g - 66, W * 0.3, g - 57);
    ctx.moveTo(W * 0.68, g - 34);
    ctx.quadraticCurveTo(W * 0.76, g - 38, W * 0.84, g - 48);
    ctx.stroke();
    hill(ctx, W, H, g - 22, 12, 2.6, 0.007, '#a9f0d0', '#4ec9a8', 'rgba(255,255,255,0.75)');
    const cols = ['#ff5a7e', '#ffd83d', '#43c6f5', '#c271ff', '#ffffff', '#ff9a3d'];
    for (let i = 0; i < 130; i++) {
      ctx.save();
      ctx.translate(r.range(0, W), r.range(g - 4, H));
      ctx.rotate(r.range(0, 3.14));
      roundRect(ctx, -7, -2.5, 14, 5, 2.5);
      ctx.fillStyle = r.pick(cols);
      ctx.fill();
      ctx.restore();
    }
    for (let i = 0; i < 5; i++) {
      const x = [0.04, 0.33, 0.4, 0.68, 0.97][i] * W;
      lollipop(ctx, x, g - 170 + (i % 2) * 30, 24 + (i % 3) * 6, cols[i], '#fff', i);
    }
  },
};

export function paintBack(ctx, place, W, H, g) {
  backs[place](ctx, W, H, g);
}

// ------------------------------------------------------------ live details

export function drawLive(ctx, place, t, W, H, g) {
  if (place === 'meadow') {
    for (let i = 0; i < 26; i++) {
      const x = ((i * 137.5) % 100) / 100 * W;
      const y = H - 8 - ((i * 53) % 40);
      const sway = Math.sin(t * 1.6 + i) * 4;
      ctx.strokeStyle = i % 2 ? '#3f9e50' : '#6cc75a';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y + 20);
      ctx.quadraticCurveTo(x, y, x + sway, y - 18);
      ctx.moveTo(x + 8, y + 20);
      ctx.quadraticCurveTo(x + 12, y + 6, x + 16 + sway, y - 6);
      ctx.stroke();
    }
  } else if (place === 'sea') {
    for (let i = 0; i < 9; i++) {
      const x = [0.02, 0.09, 0.27, 0.31, 0.71, 0.75, 0.88, 0.97, 0.58][i] * W;
      const h = 90 + ((i * 71) % 110);
      const base = g - 10 + (i % 3) * 14;
      ctx.strokeStyle = i % 2 ? '#2fbf8f' : '#7fd85f';
      ctx.lineWidth = 16;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, base);
      for (let k = 1; k <= 6; k++) {
        const f = k / 6;
        ctx.lineTo(x + Math.sin(t * 1.3 + i + f * 4) * 22 * f, base - h * f);
      }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.lineWidth = 4;
      ctx.stroke();
    }
  } else if (place === 'sky') {
    for (let i = 0; i < 6; i++) {
      const x = ((i * 0.19 + t * 0.006 * (1 + (i % 3))) % 1.2 - 0.1) * W;
      const y = 60 + ((i * 97) % 260);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(t + i) * 0.3);
      star(ctx, 0, 0, 9 + (i % 3) * 3);
      ctx.fillStyle = 'rgba(255,230,120,0.9)';
      ctx.fill();
      ctx.restore();
    }
  } else if (place === 'moon') {
    const k = (t % 9) / 9;
    if (k < 0.16) {
      const p = k / 0.16;
      const x = W * (0.9 - p * 0.5), y = 40 + p * 170;
      const gr = ctx.createLinearGradient(x, y, x + 120, y - 42);
      gr.addColorStop(0, 'rgba(255,255,255,0.95)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = gr;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 120, y - 42);
      ctx.stroke();
    }
  }
}

// ------------------------------------------------------------------ props
// Each prop: {id, x, y, r, hit (1 → 0 after a touch), draw(ctx, t, p)}
// Behaviour on touch lives in the world, keyed by `kind`.

function toadstool(col) {
  return (ctx, t, p) => {
    const k = p.hit;
    const sq = 1 - Math.sin(k * Math.PI * 3) * k * 0.3;
    ctx.save();
    ctx.scale(2 - sq, sq);
    softShadow(ctx, 0, 36, 46, 10);
    ctx.beginPath();
    ctx.moveTo(-18, -4);
    ctx.quadraticCurveTo(-26, 36, -14, 36);
    ctx.lineTo(14, 36);
    ctx.quadraticCurveTo(26, 36, 18, -4);
    fillStroke(ctx, '#fff1d8', 4, LINE);
    ctx.beginPath();
    ctx.moveTo(-48, 2);
    ctx.bezierCurveTo(-48, -62, 48, -62, 48, 2);
    ctx.quadraticCurveTo(0, 16, -48, 2);
    fillStroke(ctx, ball(ctx, 0, -20, 56, '#fff', col, col), 4.5, LINE);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ellipse(ctx, -20, -18, 9, 7); ctx.fill();
    ellipse(ctx, 14, -30, 7, 6); ctx.fill();
    ellipse(ctx, 28, -8, 6, 5); ctx.fill();
    if (k > 0.05) mouth(ctx, 0, 18, 9, { open: k });
    else mouth(ctx, 0, 18, 8);
    eye(ctx, -11, 8, 5, { mood: k > 0.1 ? 'laugh' : 'happy' });
    eye(ctx, 11, 8, 5, { mood: k > 0.1 ? 'laugh' : 'happy' });
    ctx.restore();
  };
}

function drawMoon(ctx, t, p) {
  const k = p.hit;
  ctx.save();
  ctx.scale(1 + Math.sin(k * 14) * k * 0.1, 1 + Math.sin(k * 14) * k * 0.1);
  const gr = ctx.createRadialGradient(0, 0, 30, 0, 0, 130);
  gr.addColorStop(0, 'rgba(255,240,180,0.6)');
  gr.addColorStop(1, 'rgba(255,240,180,0)');
  ctx.fillStyle = gr;
  circle(ctx, 0, 0, 130);
  ctx.fill();
  circle(ctx, 0, 0, 56);
  fillStroke(ctx, ball(ctx, 0, 0, 56, '#ffffff', '#fff0b0', '#f2cf70'), 4, '#c9a04f');
  ctx.fillStyle = 'rgba(220,180,90,0.35)';
  circle(ctx, 22, -24, 10); ctx.fill();
  circle(ctx, -28, 24, 7); ctx.fill();
  eye(ctx, -18, -6, 10, { mood: 'sleep', color: '#7a5a20' });
  eye(ctx, 18, -6, 10, { mood: 'sleep', color: '#7a5a20' });
  mouth(ctx, 0, 18, 11, { open: k * 0.6, color: '#7a5a20' });
  blush(ctx, -32, 10, 13, 0.6);
  blush(ctx, 32, 10, 13, 0.6);
  ctx.restore();
}

function drawSun(ctx, t, p) {
  if (p.night) return drawMoon(ctx, t, p);
  const k = p.hit;
  ctx.save();
  ctx.rotate(t * 0.15 + k * 3);
  for (let i = 0; i < 12; i++) {
    ctx.rotate(TAU / 12);
    const len = (i % 2 ? 82 : 96) + Math.sin(t * 2 + i) * 4 + k * 24;
    ctx.beginPath();
    ctx.moveTo(-11, -60);
    ctx.quadraticCurveTo(0, -len - 8, 11, -60);
    ctx.fillStyle = '#ffc233';
    ctx.fill();
  }
  ctx.restore();
  const s = 1 + Math.sin(k * 14) * k * 0.14;
  ctx.scale(s, s);
  circle(ctx, 0, 0, 58);
  fillStroke(ctx, ball(ctx, 0, 0, 58, '#fffbd0', '#ffe04a', '#ffb52e'), 4, '#c9741f');
  const mood = k > 0.45 ? 'laugh' : p.stink > 0 ? 'stinky' : 'happy';
  eye(ctx, -20, -8, 11, { mood, color: '#7a3d12', side: 1 });
  eye(ctx, 20, -8, 11, { mood, color: '#7a3d12', side: -1 });
  mouth(ctx, 0, 16, 16, { open: k, mood: p.stink > 0 ? 'stinky' : 'happy', color: '#7a3d12' });
  blush(ctx, -34, 10, 14, 0.8);
  blush(ctx, 34, 10, 14, 0.8);
}

function drawCloudProp(ctx, t, p) {
  const k = p.hit;
  const s = 1 + Math.sin(k * 16) * k * 0.12;
  ctx.scale(s, 2 - s);
  const bumps = [[-56, 8, 30], [-24, -14, 40], [22, -18, 44], [58, 6, 30], [0, 10, 42]];
  ctx.fillStyle = '#8b73b8';
  for (const [x, y, r] of bumps) { circle(ctx, x, y, r + 3.5); ctx.fill(); }
  ctx.fillStyle = p.rain > 0 ? '#cfd6f5' : '#ffffff';
  for (const [x, y, r] of bumps) { circle(ctx, x, y, r); ctx.fill(); }
  ctx.fillStyle = p.rain > 0 ? 'rgba(130,140,210,0.3)' : 'rgba(190,170,240,0.28)';
  ellipse(ctx, 4, 26, 68, 16); ctx.fill();
  const mood = p.rain > 0 ? 'sleep' : k > 0.3 ? 'laugh' : 'happy';
  eye(ctx, -15, -2, 7, { mood });
  eye(ctx, 15, -2, 7, { mood });
  mouth(ctx, 0, 14, 9, { open: p.rain > 0 ? 0.5 : k });
  blush(ctx, -32, 10, 10);
  blush(ctx, 32, 10, 10);
}

function drawTree(ctx, t, p) {
  const k = p.hit;
  ctx.save();
  ctx.translate(0, 0);
  ctx.beginPath();
  ctx.moveTo(-22, 0);
  ctx.quadraticCurveTo(-8, -60, -16, -120);
  ctx.lineTo(18, -120);
  ctx.quadraticCurveTo(10, -60, 24, 0);
  ctx.closePath();
  fillStroke(ctx, lin(ctx, -20, 0, 20, 0, '#c98a5c', '#8e5638'), 4.5, LINE);
  ctx.rotate(Math.sin(k * 25) * k * 0.09 + Math.sin(t * 0.9) * 0.01);
  const b = [[-62, -150, 50], [62, -152, 48], [-28, -205, 55], [34, -200, 56], [0, -148, 60]];
  ctx.fillStyle = '#2f7d4c';
  for (const [x, y, r] of b) { circle(ctx, x, y, r + 4); ctx.fill(); }
  for (const [x, y, r] of b) {
    circle(ctx, x, y, r);
    ctx.fillStyle = ball(ctx, x, y, r, '#a6ec7a', '#58c563', '#3f9f58');
    ctx.fill();
  }
  const apples = [[-55, -165], [20, -225], [55, -140], [-10, -165]];
  for (let i = 0; i < apples.length; i++) {
    const [x, y] = apples[i];
    if (p.picked > 0 && i === p.pickedIdx) continue;
    circle(ctx, x, y, 14);
    fillStroke(ctx, ball(ctx, x, y, 15, '#ffb3a8', '#ff4d5e', '#c4233f'), 3, LINE);
    shine(ctx, x - 5, y - 5, 4, 3, -0.6, 0.9);
  }
  ctx.restore();
}

function drawClam(ctx, t, p) {
  const open = p.hit > 0 ? Math.min(1, Math.sin(Math.min(1, p.hit) * Math.PI) * 1.6) : 0.12 + Math.sin(t * 1.4) * 0.05;
  softShadow(ctx, 0, 8, 80, 18);
  // the lid: a ridged fan that tips back to show the pearl
  ctx.save();
  ctx.translate(0, -12 - open * 36);
  ctx.scale(1, 1 - open * 0.15);
  ctx.beginPath();
  ctx.moveTo(-68, 4);
  ctx.bezierCurveTo(-72, -34, -40, -62, 0, -62);
  ctx.bezierCurveTo(40, -62, 72, -34, 68, 4);
  for (let i = 4; i >= -4; i -= 2) ctx.quadraticCurveTo((i + 1) * 13.6, 18, i * 13.6 - 13.6, 4);
  ctx.closePath();
  fillStroke(ctx, lin(ctx, 0, -62, 0, 8, '#ffe0f3', '#c58be8'), 4.5, LINE);
  ctx.strokeStyle = 'rgba(120,70,170,0.45)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  for (let i = -3; i <= 3; i += 1) {
    ctx.moveTo(i * 8, -54 + Math.abs(i) * 3);
    ctx.quadraticCurveTo(i * 17, -30, i * 19, 2);
  }
  ctx.stroke();
  shine(ctx, -30, -40, 16, 7, -0.6, 0.7);
  ctx.restore();
  if (open > 0.25) {
    circle(ctx, 0, -20, 19);
    fillStroke(ctx, ball(ctx, 0, -20, 20, '#ffffff', '#fdeaff', '#cbb0ee'), 3, LINE);
    shine(ctx, -7, -27, 6, 4, -0.6, 1);
  }
  ctx.save();
  ctx.translate(0, -8);
  ctx.beginPath();
  ctx.moveTo(-68, 0);
  ctx.quadraticCurveTo(0, 50, 68, 0);
  ctx.quadraticCurveTo(0, 14, -68, 0);
  fillStroke(ctx, lin(ctx, 0, 0, 0, 34, '#f6bfe4', '#a86fd6'), 4.5, LINE);
  eye(ctx, -14, 16, 6, { mood: p.hit > 0.2 ? 'laugh' : 'happy' });
  eye(ctx, 14, 16, 6, { mood: p.hit > 0.2 ? 'laugh' : 'happy' });
  ctx.restore();
}

function jelly(col) {
  return (ctx, t, p) => {
    const k = p.hit;
    const pulse = Math.sin(t * 2.4 + p.x) * 0.08;
    ctx.save();
    ctx.translate(0, Math.sin(t * 1.1 + p.x) * 10);
    const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, 74);
    glow.addColorStop(0, `rgba(255,255,255,${0.2 + k * 0.7})`);
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    circle(ctx, 0, 0, 74);
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 13, 8);
      ctx.bezierCurveTo(i * 15 + Math.sin(t * 3 + i) * 12, 28, i * 13 - Math.sin(t * 3 + i) * 12, 44, i * 16 + Math.sin(t * 2.5 + i) * 8, 60 - Math.abs(i) * 5);
      ctx.stroke();
    }
    ctx.scale(1 + pulse + k * 0.15, 1 - pulse - k * 0.1);
    ctx.beginPath();
    ctx.moveTo(-42, 10);
    ctx.bezierCurveTo(-46, -54, 46, -54, 42, 10);
    ctx.quadraticCurveTo(21, 2, 0, 12);
    ctx.quadraticCurveTo(-21, 2, -42, 10);
    fillStroke(ctx, col, 4, LINE);
    shine(ctx, -18, -22, 11, 7, -0.6, 0.8);
    eye(ctx, -11, -8, 6, { mood: k > 0.2 ? 'laugh' : 'happy' });
    eye(ctx, 11, -8, 6, { mood: k > 0.2 ? 'laugh' : 'happy' });
    mouth(ctx, 0, 1, 7, { open: k });
    ctx.restore();
  };
}

function drawChest(ctx, t, p) {
  const open = p.hit > 0 ? Math.min(1, Math.sin(Math.min(1, p.hit) * Math.PI) * 1.8) : 0;
  softShadow(ctx, 0, 6, 74, 15);
  if (open > 0.1) {
    const gl = ctx.createRadialGradient(0, -52, 4, 0, -52, 110);
    gl.addColorStop(0, `rgba(255,240,150,${open * 0.9})`);
    gl.addColorStop(1, 'rgba(255,240,150,0)');
    ctx.fillStyle = gl;
    circle(ctx, 0, -52, 110);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(-56, -46);
  ctx.rotate(-open * 0.85);
  ctx.translate(56, 46);
  ctx.beginPath();
  ctx.moveTo(-56, -46);
  ctx.bezierCurveTo(-56, -96, 56, -96, 56, -46);
  ctx.closePath();
  fillStroke(ctx, lin(ctx, 0, -90, 0, -46, '#d99a5c', '#a5653a'), 4.5, LINE);
  ctx.restore();
  roundRect(ctx, -56, -46, 112, 50, 8);
  fillStroke(ctx, lin(ctx, 0, -46, 0, 4, '#c2804a', '#8a4f30'), 4.5, LINE);
  ctx.fillStyle = '#ffd34d';
  ctx.fillRect(-38, -46, 9, 50);
  ctx.fillRect(29, -46, 9, 50);
  roundRect(ctx, -11, -40, 22, 24, 6);
  fillStroke(ctx, '#ffd34d', 3, LINE);
  heart(ctx, 0, -28, 6);
  ctx.fillStyle = '#c4233f';
  ctx.fill();
}

function drawBalloon(ctx, t, p) {
  const k = p.hit;
  ctx.save();
  ctx.translate(Math.sin(t * 0.7) * 14, Math.sin(t * 1.1) * 9 - Math.sin(k * Math.PI) * 46);
  ctx.strokeStyle = '#7d5a9e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-28, 26); ctx.lineTo(-17, 66);
  ctx.moveTo(28, 26); ctx.lineTo(17, 66);
  ctx.stroke();
  roundRect(ctx, -22, 62, 44, 32, 8);
  fillStroke(ctx, '#c98a5c', 4, LINE);
  ctx.beginPath();
  ctx.moveTo(-30, 30);
  ctx.bezierCurveTo(-96, -20, -64, -98, 0, -98);
  ctx.bezierCurveTo(64, -98, 96, -20, 30, 30);
  ctx.closePath();
  fillStroke(ctx, '#ff5a7e', 4.5, LINE);
  ctx.save();
  ctx.clip();
  const cols = ['#ff9a3d', '#ffd83d', '#63dd78', '#43c6f5', '#c271ff'];
  for (let i = 0; i < 5; i++) {
    ellipse(ctx, 0, -28, 58 - i * 11, 74);
    ctx.fillStyle = cols[i];
    ctx.fill();
  }
  ctx.restore();
  shine(ctx, -32, -62, 12, 22, 0.6, 0.55);
  eye(ctx, -15, -30, 8, { mood: k > 0.2 ? 'laugh' : 'happy' });
  eye(ctx, 15, -30, 8, { mood: k > 0.2 ? 'laugh' : 'happy' });
  mouth(ctx, 0, -12, 10, { open: k });
  ctx.restore();
}

function planet(col1, col2, ring) {
  return (ctx, t, p) => {
    const k = p.hit;
    ctx.save();
    ctx.translate(0, Math.sin(t * 0.8 + p.x) * 7);
    const s = 1 + Math.sin(k * 15) * k * 0.2;
    ctx.scale(s, s);
    if (ring) {
      ctx.strokeStyle = 'rgba(255,230,160,0.9)';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.ellipse(0, 2, 70, 18, -0.25 + k * 0.5, Math.PI, TAU);
      ctx.stroke();
    }
    circle(ctx, 0, 0, 42);
    fillStroke(ctx, ball(ctx, 0, 0, 44, '#fff', col1, col2), 4, LINE);
    if (ring) {
      ctx.strokeStyle = '#ffe6a0';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.ellipse(0, 2, 70, 18, -0.25 + k * 0.5, 0, Math.PI);
      ctx.stroke();
    }
    const mood = k > 0.3 ? 'laugh' : p.stink > 0 ? 'stinky' : 'happy';
    eye(ctx, -13, -8, 9, { mood, side: 1 });
    eye(ctx, 13, -8, 9, { mood, side: -1 });
    mouth(ctx, 0, 11, 11, { open: k });
    blush(ctx, -24, 8, 10);
    blush(ctx, 24, 8, 10);
    ctx.restore();
  };
}

function drawRocket(ctx, t, p) {
  const k = p.hit;
  const lift = k > 0 ? Math.sin((1 - k) * Math.PI) : 0;
  ctx.save();
  ctx.translate(Math.sin(t * 40) * (k > 0.6 ? 3 : 0), -lift * 330);
  if (k > 0.05) {
    ctx.beginPath();
    ctx.moveTo(-18, -6);
    ctx.quadraticCurveTo(0, 50 + Math.sin(t * 50) * 14, 18, -6);
    ctx.fillStyle = '#ffb02e';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-9, -6);
    ctx.quadraticCurveTo(0, 28 + Math.sin(t * 61) * 8, 9, -6);
    ctx.fillStyle = '#fff3a0';
    ctx.fill();
  }
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 24, -50);
    ctx.quadraticCurveTo(s * 56, -34, s * 48, 8);
    ctx.lineTo(s * 20, -12);
    ctx.closePath();
    fillStroke(ctx, '#ff5a7e', 4, LINE);
  }
  ctx.beginPath();
  ctx.moveTo(-26, -8);
  ctx.bezierCurveTo(-40, -70, -16, -122, 0, -134);
  ctx.bezierCurveTo(16, -122, 40, -70, 26, -8);
  ctx.closePath();
  fillStroke(ctx, lin(ctx, -30, 0, 30, 0, '#ffffff', '#e9e4ff', '#b7abdd'), 4.5, LINE);
  circle(ctx, 0, -70, 18);
  fillStroke(ctx, '#8ee8ff', 4, '#ff9a3d');
  eye(ctx, -6, -71, 4.5, { mood: k > 0.2 ? 'laugh' : 'happy' });
  eye(ctx, 6, -71, 4.5, { mood: k > 0.2 ? 'laugh' : 'happy' });
  ctx.restore();
}

function gumdrop(col) {
  return (ctx, t, p) => {
    const k = p.hit;
    const sq = 1 - Math.sin(k * Math.PI * 3) * k * 0.32;
    ctx.scale(2 - sq, sq);
    softShadow(ctx, 0, 34, 46, 10);
    ctx.beginPath();
    ctx.moveTo(-42, 34);
    ctx.bezierCurveTo(-42, -52, 42, -52, 42, 34);
    ctx.quadraticCurveTo(0, 42, -42, 34);
    fillStroke(ctx, ball(ctx, 0, 0, 52, '#fff', col, col), 4.5, LINE);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 12; i++) { circle(ctx, Math.sin(i * 7.3) * 30, Math.cos(i * 4.1) * 20 + 2, 2); ctx.fill(); }
    eye(ctx, -12, 4, 6, { mood: k > 0.1 ? 'laugh' : 'happy' });
    eye(ctx, 12, 4, 6, { mood: k > 0.1 ? 'laugh' : 'happy' });
    mouth(ctx, 0, 18, 8, { open: k });
  };
}

function drawBigLolly(ctx, t, p) {
  lollipop(ctx, 0, -150, 58, '#ff8fc7', '#fff', t * 0.4 + p.spin);
}

export function makeProps(place, W, H, g, portrait) {
  const P = (id, kind, x, y, r, draw, extra = {}) => ({ id, kind, x, y, r, draw, hit: 0, ...extra });
  const list = [];
  const skyY = portrait ? g - 610 : Math.max(150, H * 0.22);
  if (place === 'meadow') {
    list.push(P('sun', 'sun', W * 0.2, skyY, 88, drawSun, { stink: 0 }));
    list.push(P('cloudA', 'cloud', W * 0.34, skyY - 66, 84, drawCloudProp, { rain: 0, drift: 8 }));
    list.push(P('cloudB', 'cloud', W * 0.73, skyY + 20, 84, drawCloudProp, { rain: 0, drift: -6 }));
    list.push(P('tree', 'tree', portrait ? 52 : W * 0.055, g - 70, 110, drawTree, { cy: -160, picked: 0 }));
    const cols = ['#ff5a7e', '#ff9a3d', '#43c6f5', '#c271ff'];
    cols.forEach((c, i) => {
      const x = portrait ? W * [0.09, 0.335, 0.665, 0.91][i] : W - 268 + i * 77;
      const y = portrait ? g + [20, 82, 82, 20][i] : g - 40 - Math.sin((i / 3) * Math.PI) * 16 + (i % 2) * 10;
      list.push(P('shroom' + i, 'note', x, y, 48, toadstool(c), { note: i * 2 }));
    });
  } else if (place === 'sea') {
    list.push(P('clam', 'clam', portrait ? W * 0.78 : W * 0.69, g + 26, 76, drawClam, { cy: -20 }));
    list.push(P('chest', 'chest', portrait ? W * 0.16 : W * 0.245, g - 118, 72, drawChest, { cy: -30 }));
    const cols = ['#ff9fd8', '#b69bff', '#8ef0d8', '#ffd27a'];
    const pos = [[0.16, 0.18], [0.36, 0.1], [0.66, 0.13], [portrait ? 0.7 : 0.9, 0.5]];
    cols.forEach((c, i) => list.push(P('jelly' + i, 'note', W * pos[i][0], portrait ? Math.max(90, skyY + [0, -90, -40, 120][i]) : H * pos[i][1] + 60, 66, jelly(c), { note: [0, 2, 4, 7][i] })));
  } else if (place === 'sky') {
    list.push(P('balloon', 'balloon', W * (portrait ? 0.17 : 0.11), skyY + (portrait ? 110 : 60), 84, drawBalloon, { cy: -20 }));
    list.push(P('cloudA', 'cloud', W * 0.38, skyY - 50, 84, drawCloudProp, { rain: 0, drift: 7 }));
    list.push(P('cloudB', 'cloud', W * 0.66, skyY + 10, 84, drawCloudProp, { rain: 0, drift: -7 }));
  } else if (place === 'moon') {
    list.push(P('planetA', 'planet', W * 0.37, skyY - 40, 66, planet('#ff9a7a', '#d9486b', true), { note: 1, stink: 0 }));
    list.push(P('planetB', 'planet', W * (portrait ? 0.45 : 0.6), Math.max(176, skyY - 30), 60, planet('#8ee8ff', '#3b7fd0', false), { note: 3, stink: 0 }));
    list.push(P('planetC', 'planet', W * (portrait ? 0.68 : 0.94), skyY + (portrait ? 150 : 100), 60, planet('#c9ff8e', '#52b36b', false), { note: 5, stink: 0 }));
    list.push(P('rocket', 'rocket', portrait ? W * 0.9 : W * 0.8, portrait ? g + 30 : g - 6, 84, drawRocket, { cy: -68 }));
  } else if (place === 'candy') {
    list.push(P('lolly', 'lolly', W * 0.1, g - 30, 80, drawBigLolly, { cy: -150, spin: 0 }));
    const cols = ['#ff5a7e', '#63dd78', '#ffd83d', '#c271ff'];
    cols.forEach((c, i) => {
      const x = portrait ? W * [0.09, 0.335, 0.665, 0.91][i] : W - 268 + i * 77;
      const y = portrait ? g + [20, 82, 82, 20][i] : g - 36 - Math.sin((i / 3) * Math.PI) * 16 + (i % 2) * 10;
      list.push(P('gum' + i, 'note', x, y, 52, gumdrop(c), { note: [0, 2, 4, 5][i] }));
    });
  }
  return list;
}

export const PLACE_INDEX = { meadow: 0, sea: 1, sky: 2, moon: 3, candy: 4 };

// Little round picture used on the travel buttons.
export function paintPlaceIcon(ctx, place, r) {
  ctx.save();
  circle(ctx, 0, 0, r);
  ctx.clip();
  const skies = { meadow: ['#6db8ff', '#e8f6ff'], sea: ['#5fe6e6', '#1a3f9a'], sky: ['#8f9cff', '#ffd9a0'], moon: ['#140a40', '#6a3f9a'], candy: ['#ff9ed8', '#fff0c8'] };
  ctx.fillStyle = lin(ctx, 0, -r, 0, r, ...skies[place]);
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.scale(r / 50, r / 50);
  if (place === 'meadow') {
    circle(ctx, 18, -20, 12); ctx.fillStyle = '#ffdf4a'; ctx.fill();
    ellipse(ctx, -20, 40, 55, 34); ctx.fillStyle = '#7fd86a'; ctx.fill();
    ellipse(ctx, 30, 48, 48, 30); ctx.fillStyle = '#4fbb5c'; ctx.fill();
    flower(ctx, -12, 20, 0.9, '#ff8fc7');
  } else if (place === 'sea') {
    ellipse(ctx, 0, 50, 70, 24); ctx.fillStyle = '#ffdf9e'; ctx.fill();
    ellipse(ctx, -4, 0, 20, 14); fillStroke(ctx, '#ff9a3d', 3, LINE);
    ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(30, -13); ctx.lineTo(30, 13); ctx.closePath(); fillStroke(ctx, '#ff9a3d', 3, LINE);
    eye(ctx, -12, -3, 4.5);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2.5;
    for (const [x, y, s] of [[-30, -14, 5], [-24, -28, 3.5], [22, 22, 6]]) { circle(ctx, x, y, s); ctx.stroke(); }
  } else if (place === 'sky') {
    for (const [i, c] of RAINBOW.slice(0, 6).entries()) {
      ctx.beginPath(); ctx.arc(0, 22, 40 - i * 4.4, Math.PI, TAU); ctx.lineWidth = 4.8; ctx.strokeStyle = c; ctx.stroke();
    }
    ctx.fillStyle = '#fff';
    for (const [x, y, s] of [[-34, 26, 16], [-18, 30, 13], [22, 30, 14], [38, 25, 16], [2, 42, 22]]) { circle(ctx, x, y, s); ctx.fill(); }
  } else if (place === 'moon') {
    circle(ctx, 0, 6, 26); fillStroke(ctx, '#e4dcff', 3, LINE);
    ctx.fillStyle = '#b6a8e0';
    circle(ctx, -10, -2, 6); ctx.fill(); circle(ctx, 10, 14, 8); ctx.fill(); circle(ctx, 9, -8, 3.5); ctx.fill();
    for (const [x, y] of [[-30, -24], [28, -28], [32, 16], [-34, 24]]) { star(ctx, x, y, 7, 4, 0.35); ctx.fillStyle = '#fff3a0'; ctx.fill(); }
  } else {
    ellipse(ctx, 0, 52, 70, 26); ctx.fillStyle = '#8ee8c0'; ctx.fill();
    lollipop(ctx, -4, -8, 22, '#ff5a7e', '#fff', 0);
    circle(ctx, 27, 24, 12); fillStroke(ctx, '#c271ff', 3, LINE);
  }
  ctx.restore();
}
