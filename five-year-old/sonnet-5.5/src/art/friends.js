// The friends. Each is drawn facing the viewer with its feet at 0,0 (up is -y).
// The game moves, hops and squashes them; this file does shapes, faces and tricks.

import { INK, RAINBOW, ellipse, circle, roundRect, fillStroke, lin, ball, shine, blush, eye, mouth, star, heart } from './common.js';

const TAU = Math.PI * 2;
const PI = Math.PI;
const LW = 4.5;
const { sin, cos, abs, min, max } = Math;

const clamp = (v, a = 0, b = 1) => max(a, min(b, v));
// Trick envelope: eases in and out so every trick starts and ends at rest.
const env = (p) => (p <= 0 || p >= 1 ? 0 : min(1, sin(PI * p) * 1.8));

// ---------------------------------------------------------------- shape helpers

// Sticker shading: gradient fill, soft shade low-right, rim light top-left, outline.
// `path` must call beginPath itself.
function glossy(ctx, path, fill, { lw = LW, shade = 'rgba(120,30,130,0.17)', rim = 'rgba(255,255,255,0.45)', d = 7 } = {}) {
  path();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.lineJoin = 'round';
  if (shade) {
    ctx.save();
    ctx.translate(-d * 0.6, -d);
    path();
    ctx.lineWidth = d * 2.2;
    ctx.strokeStyle = shade;
    ctx.stroke();
    ctx.restore();
  }
  if (rim) {
    ctx.translate(d * 0.6, d * 0.75);
    path();
    ctx.lineWidth = d * 0.9;
    ctx.strokeStyle = rim;
    ctx.stroke();
  }
  ctx.restore();
  path();
  fillStroke(ctx, null, lw);
}

// An outlined rubbery limb along a path.
function noodle(ctx, path, w, color, lw = LW) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  path();
  ctx.strokeStyle = INK;
  ctx.lineWidth = w + lw * 1.8;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
}

// Several overlapping ellipses with one shared outline. [x, y, rx, ry, rot]
function union(ctx, parts, fill, lw = LW) {
  const path = () => {
    ctx.beginPath();
    for (const [x, y, rx, ry = rx, rot = 0] of parts) {
      ctx.moveTo(x + rx * cos(rot), y + rx * sin(rot));
      ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
    }
  };
  path();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = lw * 2;
  ctx.stroke();
  ctx.fillStyle = fill;
  ctx.fill();
  return path;
}

function bez(P, u) {
  const v = 1 - u;
  const a = v * v * v, b = 3 * v * v * u, c = 3 * v * u * u, d = u * u * u;
  return [a * P[0] + b * P[2] + c * P[4] + d * P[6], a * P[1] + b * P[3] + c * P[5] + d * P[7]];
}

// Fat-to-thin bendy shape (trunks, tentacles, tails) along a cubic curve.
function taper(ctx, P, w0, w1, n = 16) {
  const L = [], R = [];
  let ang = 0;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const [x, y] = bez(P, u);
    const [x1, y1] = bez(P, min(1, u + 0.02));
    const [x0, y0] = bez(P, max(0, u - 0.02));
    ang = Math.atan2(y1 - y0, x1 - x0);
    const w = (w0 + (w1 - w0) * u) / 2;
    L.push([x + sin(ang) * w, y - cos(ang) * w]);
    R.push([x - sin(ang) * w, y + cos(ang) * w]);
  }
  ctx.beginPath();
  ctx.moveTo(L[0][0], L[0][1]);
  for (let i = 1; i <= n; i++) ctx.lineTo(L[i][0], L[i][1]);
  ctx.arc(P[6], P[7], w1 / 2, ang - PI / 2, ang + PI / 2);
  for (let i = n; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
  ctx.closePath();
}

function sparkle(ctx, x, y, r, fill = '#fff6a0', lw = 2.5) {
  star(ctx, x, y, r, 4, 0.34);
  fillStroke(ctx, fill, lw);
}

function note(ctx, x, y, s, fill) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  noodle(ctx, () => { ctx.beginPath(); ctx.moveTo(5, 1); ctx.lineTo(5, -19); ctx.quadraticCurveTo(8, -13, 14, -11); }, 3.5, fill, 2.5);
  ellipse(ctx, 0, 2, 7.5, 5.5, -0.4);
  fillStroke(ctx, fill, 3);
  ctx.restore();
}

// ---------------------------------------------------------------- faces & moods

function peep(ctx, s, x, y, r, side, lash = false) {
  const stinky = s.mood === 'stinky';
  eye(ctx, x, y, r, {
    blink: s.blink, lookX: s.lookX, lookY: s.lookY, mood: s.mood,
    side: stinky ? -side : side, lash: lash && !stinky,
  });
}

function cheeks(ctx, s, x, y, dx, r) {
  const a = s.fart > 0.2 || s.mood === 'love' ? 0.9 : 0.62;
  blush(ctx, x - dx, y, r, a);
  blush(ctx, x + dx, y, r, a);
}

function face(ctx, s, x, y, { dx, r, my, mw, lash = false, bx = dx + r, by = r * 1.25, br = r * 1.2 }) {
  cheeks(ctx, s, x, y + by, bx, br);
  peep(ctx, s, x - dx, y, r, -1, lash);
  peep(ctx, s, x + dx, y, r, 1, lash);
  if (mw) mouth(ctx, x, y + my, mw, { open: s.mouth, mood: s.mood });
}

// Little cartoon effects around a head at x,y with radius r.
function moodFx(ctx, s, x, y, r) {
  const t = s.t;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const m = s.mood;
  if (m === 'dizzy') {
    for (let i = 0; i < 3; i++) {
      const a = t * 4 + (i * TAU) / 3;
      star(ctx, x + cos(a) * r * 0.95, y - r * 0.95 + sin(a) * r * 0.22, 10, 5, 0.5, a);
      fillStroke(ctx, '#ffdf3d', 3);
    }
  } else if (m === 'love') {
    for (let i = 0; i < 3; i++) {
      const p = (t * 0.5 + i / 3) % 1;
      const side = i % 2 ? 1 : -1;
      ctx.globalAlpha = min(1, (1 - p) * 3, p * 6);
      heart(ctx, x + side * (r * 1.05 + sin(p * 7 + i) * 5), y - r * 0.1 - p * r, 8 + p * 6);
      fillStroke(ctx, '#ff4f8b', 3);
    }
  } else if (m === 'sleep') {
    // a snore bubble that swells and shrinks with each breath
    const k = 0.5 + 0.5 * sin(t * 1.9);
    const br = 5 + k * r * 0.2;
    const bx = x + r * 0.34 + br * 0.7, by = y + r * 0.22 + br * 0.3;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, TAU);
    ctx.fillStyle = 'rgba(190,230,255,0.55)';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bx - br * 0.3, by - br * 0.3, br * 0.22, 0, TAU);
    ctx.fillStyle = '#fff';
    ctx.fill();
  } else if (m === 'stinky') {
    for (let i = 0; i < 3; i++) {
      const sx = x + [-1.12, 1.12, 1.3][i] * r, sy = y + [-0.1, -0.35, 0.3][i] * r;
      const w = sin(t * 7 + i * 2) * 3;
      noodle(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.bezierCurveTo(sx - 9 - w, sy - 9, sx + 9 + w, sy - 17, sx, sy - 27);
      }, 4, '#a6e83c', 2.2);
    }
  } else if (m === 'proud') {
    for (let i = 0; i < 3; i++) {
      const k = 0.6 + 0.4 * abs(sin(t * 3 + i * 2.1));
      sparkle(ctx, x + [-1.1, 1.08, 0.8][i] * r, y + [-0.55, -0.7, -1.15][i] * r, 12 * k);
    }
  } else if (m === 'surprised') {
    for (const a of [-2.35, -PI / 2, -0.8]) {
      noodle(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(x + cos(a) * r * 1.18, y + sin(a) * r * 1.18);
        ctx.lineTo(x + cos(a) * r * 1.42, y + sin(a) * r * 1.42);
      }, 4, '#ffd83d', 2.2);
    }
  } else if (m === 'laugh') {
    const k = 1 + 0.08 * abs(sin(t * 12));
    for (const side of [-1, 1]) {
      for (const a of [-0.45, -0.1]) {
        const ang = side < 0 ? PI - a : a;
        noodle(ctx, () => {
          ctx.beginPath();
          ctx.moveTo(x + cos(ang) * r * 1.16 * k, y + sin(ang) * r * 1.16 * k);
          ctx.lineTo(x + cos(ang) * r * 1.34 * k, y + sin(ang) * r * 1.34 * k);
        }, 3.5, '#ff8fc0', 2);
      }
    }
  }
  ctx.restore();
}

// Wraps a character with defaults, idle breathing and the tiny-fart scrunch.
function friend(w, h, fn) {
  return {
    w,
    h,
    draw(ctx, st = {}) {
      const s = {
        t: st.t || 0, blink: st.blink || 0, mood: st.mood || 'happy', mouth: st.mouth || 0,
        trick: st.trick || 0, fart: st.fart || 0, lookX: st.lookX || 0, lookY: st.lookY || 0,
      };
      s.p = clamp(s.trick);
      s.e = env(s.p);
      ctx.save();
      const br = sin(s.t * 2.6) * 0.018;
      let sx = 1 - br * 0.6, sy = 1 + br;
      if (s.fart > 0) {
        ctx.translate(sin(s.t * 55) * 3.5 * s.fart, 0);
        ctx.rotate(sin(s.t * 31) * 0.035 * s.fart);
        sx *= 1 + 0.09 * s.fart;
        sy *= 1 - 0.1 * s.fart;
        if (s.fart > 0.3) s.blink = 1;
      }
      ctx.scale(sx, sy);
      fn(ctx, s);
      ctx.restore();
    },
  };
}

// ---------------------------------------------------------------- frog

const frog = friend(150, 135, (ctx, s) => {
  const { e, p } = s;
  const lift = e * 20;
  const skin = lin(ctx, 0, -125, 0, -5, '#b9f25c', '#72d444', '#46b247');

  // folded back legs
  for (const k of [-1, 1]) {
    glossy(ctx, () => ellipse(ctx, k * 52, -28, 23, 27, k * 0.45), skin);
    union(ctx, [[k * 56, -7, 17, 8], [k * 71, -6, 7], [k * 59, -3, 6.5], [k * 46, -4, 6.5]], '#8fe04e', 3.5);
  }

  ctx.save();
  ctx.translate(0, -lift);
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(-58, -48);
    ctx.bezierCurveTo(-60, -70, -58, -80, -50, -87);
    ctx.arc(-30, -99, 24, PI * 0.85, PI * 1.85);
    ctx.quadraticCurveTo(0, -99, 8.6, -110);
    ctx.arc(30, -99, 24, PI * 1.15, PI * 2.15);
    ctx.bezierCurveTo(58, -80, 60, -70, 58, -48);
    ctx.bezierCurveTo(60, -16, 36, -12, 0, -12);
    ctx.bezierCurveTo(-36, -12, -60, -16, -58, -48);
    ctx.closePath();
  };
  glossy(ctx, body, skin);
  ellipse(ctx, 0, -36, 34, 23);
  ctx.fillStyle = lin(ctx, 0, -60, 0, -14, '#fffbd0', '#ffe98a');
  ctx.fill();
  shine(ctx, -40, -112, 7, 4.5);
  shine(ctx, 20, -113, 7, 4.5);
  ctx.restore();

  // front legs
  for (const k of [-1, 1]) {
    noodle(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(k * 38, -40 - lift);
      ctx.quadraticCurveTo(k * 40, -20, k * 27, -9);
    }, 15, '#7ed848');
    union(ctx, [[k * 26, -8, 11, 8], [k * 36, -5, 5.5], [k * 26, -3.5, 5.5], [k * 16, -5, 5.5]], '#8fe04e', 3.5);
  }

  ctx.save();
  ctx.translate(0, -lift);
  cheeks(ctx, s, 0, -73, 41, 14);
  const fs = e > 0.35 && s.mood === 'happy' ? { ...s, mood: 'proud' } : s;
  peep(ctx, fs, -30, -100, 15, -1);
  peep(ctx, fs, 30, -100, 15, 1);
  ctx.fillStyle = '#2f7a3a';
  circle(ctx, -6, -86, 2.4); ctx.fill();
  circle(ctx, 6, -86, 2.4); ctx.fill();
  mouth(ctx, 0, -73, 24, { open: e > 0.2 ? 0 : s.mouth, mood: e > 0.2 ? 'happy' : s.mood });

  if (e > 0.02) {
    // the enormous throat balloon
    const r = 8 + 32 * e * (1 + 0.07 * sin(p * 44));
    const cy = -62 + r;
    const g = ball(ctx, 0, cy, r, '#ffffe6', '#ffe06a', '#ffad52');
    ellipse(ctx, 0, cy, r * 1.18, r);
    fillStroke(ctx, g, LW);
    shine(ctx, -r * 0.55, cy - r * 0.4, r * 0.28, r * 0.17);
    shine(ctx, r * 0.55, cy + r * 0.45, r * 0.12, r * 0.08);
  }
  ctx.restore();
  moodFx(ctx, s, 0, -88 - lift, 56);
});

// ---------------------------------------------------------------- duck

const duck = friend(140, 145, (ctx, s) => {
  const { e, p, t } = s;
  const yellow = (y, r) => ball(ctx, 0, y, r, '#fffbc4', '#ffdf42', '#f7ab1f');

  // tail
  ctx.save();
  ctx.translate(38, -42);
  ctx.rotate(sin(p * PI * 14) * 0.45 * e + sin(t * 2.2) * 0.05);
  glossy(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-4, -14);
    ctx.quadraticCurveTo(18, -14, 36, -34);
    ctx.quadraticCurveTo(34, -14, 30, -10);
    ctx.quadraticCurveTo(38, -8, 40, -10);
    ctx.quadraticCurveTo(28, 14, -4, 18);
    ctx.closePath();
  }, '#ffd22e', { d: 4 });
  ctx.restore();

  // feet
  for (const k of [-1, 1]) {
    union(ctx, [[k * 22, -9, 9, 9], [k * 22 - 11, -5, 7], [k * 22, -4, 7.5], [k * 22 + 11, -5, 7]], '#ff9a2e', 4);
  }

  ctx.save();
  ctx.translate(0, -e * 9 * abs(sin(p * PI * 6)));
  glossy(ctx, () => ellipse(ctx, 0, -46, 49, 38), yellow(-52, 55), { d: 8 });

  // wings
  const flap = e * (0.55 + 0.75 * abs(sin(p * PI * 9)));
  for (const k of [-1, 1]) {
    ctx.save();
    ctx.translate(k * 39, -62);
    ctx.scale(k, 1);
    ctx.rotate(-flap * 1.5 + sin(t * 2.6) * 0.03);
    glossy(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(-4, -8);
      ctx.bezierCurveTo(20, -8, 28, 18, 26, 34);
      ctx.quadraticCurveTo(18, 30, 16, 36);
      ctx.quadraticCurveTo(10, 30, 6, 34);
      ctx.bezierCurveTo(-8, 24, -12, 0, -4, -8);
      ctx.closePath();
    }, lin(ctx, 0, -8, 10, 36, '#ffe95e', '#ffc22b'), { d: 4 });
    ctx.restore();
  }

  // head tuft then head
  noodle(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-2, -128);
    ctx.quadraticCurveTo(-6, -146, 9, -144);
    ctx.moveTo(0, -130);
    ctx.quadraticCurveTo(6, -140, 16, -134);
  }, 4.5, '#ffdf42', 3.5);
  glossy(ctx, () => ellipse(ctx, 0, -95, 42, 39), yellow(-100, 46), { d: 7 });
  shine(ctx, -21, -119, 11, 7);

  cheeks(ctx, s, 0, -88, 29, 12);
  peep(ctx, s, -17, -104, 11.5, -1);
  peep(ctx, s, 17, -104, 11.5, 1);

  // beak
  const open = max(s.mouth, s.mood === 'laugh' || s.mood === 'surprised' ? 0.7 : 0, e * abs(sin(p * PI * 8)));
  if (open > 0.05) {
    ctx.beginPath();
    ctx.moveTo(-19, -86);
    ctx.quadraticCurveTo(-14, -74 + open * 20, 0, -73 + open * 21);
    ctx.quadraticCurveTo(14, -74 + open * 20, 19, -86);
    ctx.closePath();
    fillStroke(ctx, '#ff8a1f', 4);
    ctx.beginPath();
    ctx.moveTo(-15, -85);
    ctx.quadraticCurveTo(0, -73 + open * 24, 15, -85);
    ctx.closePath();
    ctx.fillStyle = '#8a2450';
    ctx.fill();
  }
  glossy(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-23, -85);
    ctx.bezierCurveTo(-16, -90, -13, -98, 0, -98);
    ctx.bezierCurveTo(13, -98, 16, -90, 23, -85);
    ctx.bezierCurveTo(16, -76, -16, -76, -23, -85);
    ctx.closePath();
  }, lin(ctx, 0, -98, 0, -77, '#ffc04d', '#ff8d22'), { lw: 4, d: 3 });
  ctx.fillStyle = INK;
  ellipse(ctx, -5, -90, 1.6, 2.4); ctx.fill();
  ellipse(ctx, 5, -90, 1.6, 2.4); ctx.fill();
  ctx.restore();
  moodFx(ctx, s, 0, -96, 50);
});

// ---------------------------------------------------------------- pig

const pig = friend(150, 140, (ctx, s) => {
  const { e, p, t } = s;
  ctx.rotate(sin(p * PI * 4) * 0.2 * e);
  const pink = (x, y, r) => ball(ctx, x, y, r, '#ffe3ee', '#ff9fc6', '#ef66a4');

  // curly tail
  noodle(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(48, -40);
    const w = sin(t * 3) * 2 + sin(p * PI * 16) * 7 * e;
    ctx.bezierCurveTo(66, -38, 76, -58 + w, 64, -62 + w);
    ctx.bezierCurveTo(54, -64 + w, 58, -46 + w, 76, -52 + w);
  }, 5.5, '#ff8fbd', 3.5);

  glossy(ctx, () => ellipse(ctx, 0, -40, 53, 36), pink(0, -48, 56), { d: 8 });
  for (const k of [-1, 1]) {
    const leg = () => roundRect(ctx, k * 24 - 13, -26, 26, 26, [6, 6, 11, 11]);
    glossy(ctx, leg, '#ff9fc6', { d: 4 });
    ctx.save();
    leg();
    ctx.clip();
    ctx.fillStyle = '#c4508c';
    ctx.fillRect(k * 24 - 15, -10, 30, 12);
    ctx.restore();
    noodle(ctx, () => { ctx.beginPath(); ctx.moveTo(k * 24, -8); ctx.lineTo(k * 24, -2); }, 0.1, INK, 1.4);
    leg();
    fillStroke(ctx, null, LW);
  }

  // ears
  for (const k of [-1, 1]) {
    ctx.save();
    ctx.translate(k * 31, -112);
    ctx.scale(k, 1);
    ctx.rotate(sin(p * PI * 12) * 0.3 * e + sin(t * 2.6 + 1) * 0.03);
    glossy(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(-14, 2);
      ctx.quadraticCurveTo(2, -30, 24, -23);
      ctx.quadraticCurveTo(30, -4, 15, 14);
      ctx.closePath();
    }, '#ff8fbd', { d: 4 });
    ctx.beginPath();
    ctx.moveTo(-4, -1);
    ctx.quadraticCurveTo(6, -19, 19, -17);
    ctx.quadraticCurveTo(20, -6, 12, 4);
    ctx.closePath();
    ctx.fillStyle = '#e8609e';
    ctx.fill();
    ctx.restore();
  }

  glossy(ctx, () => ellipse(ctx, 0, -82, 47, 42), pink(0, -90, 50), { d: 7 });
  shine(ctx, -24, -108, 11, 7);
  cheeks(ctx, s, 0, -72, 34, 13);
  peep(ctx, s, -20, -99, 10.5, -1);
  peep(ctx, s, 20, -99, 10.5, 1);
  mouth(ctx, 0, -54, 13, { open: s.mouth, mood: s.mood });

  // snout, honking
  const honk = e * abs(sin(p * PI * 4));
  ctx.save();
  ctx.translate(0, -77);
  ctx.scale(1 + honk * 0.6, 1 + honk * 0.45);
  glossy(ctx, () => ellipse(ctx, 0, 0, 22, 14.5), lin(ctx, 0, -16, 0, 16, '#ffc4dc', '#ff78ae'), { d: 4, lw: 4 });
  ctx.fillStyle = '#a93574';
  ellipse(ctx, -8, 0.5, 4, 6 + honk * 2, -0.12); ctx.fill();
  ellipse(ctx, 8, 0.5, 4, 6 + honk * 2, 0.12); ctx.fill();
  shine(ctx, -9, -9, 6, 3, -0.3, 0.7);
  ctx.restore();

  if (honk > 0.25) {
    for (const k of [-1, 1]) {
      for (const [dy, len] of [[-13, 15], [2, 20], [17, 15]]) {
        noodle(ctx, () => {
          ctx.beginPath();
          ctx.moveTo(k * 56, -73 + dy);
          ctx.lineTo(k * (56 + len * honk), -73 + dy * 1.5);
        }, 4.5, '#ffd83d', 2.4);
      }
    }
  }
  moodFx(ctx, s, 0, -86, 55);
});

// ---------------------------------------------------------------- elephant

const elephant = friend(185, 160, (ctx, s) => {
  const { e, p, t } = s;
  const hide = (x, y, r) => ball(ctx, x, y, r, '#e4e8ff', '#a9b2f4', '#7b7ed2');

  // ears
  for (const k of [-1, 1]) {
    ctx.save();
    ctx.translate(k * 36, -100);
    ctx.scale(k, 1);
    ctx.rotate(sin(t * 2) * 0.04 - e * (0.16 + 0.12 * sin(p * PI * 10)));
    glossy(ctx, () => ellipse(ctx, 25, -2, 33, 40, 0.12), hide(22, -12, 46), { d: 6 });
    ellipse(ctx, 29, 0, 20, 27, 0.14);
    ctx.fillStyle = lin(ctx, 0, -28, 0, 28, '#ffc3dd', '#ff93c1');
    ctx.fill();
    ctx.restore();
  }

  glossy(ctx, () => ellipse(ctx, 0, -46, 49, 38), hide(0, -50, 56), { d: 8 });
  for (const k of [-1, 1]) {
    glossy(ctx, () => roundRect(ctx, k * 29 - 17, -34, 34, 34, [10, 10, 12, 12]), '#a9b2f4', { d: 5 });
    for (const j of [-1, 0, 1]) {
      ctx.beginPath();
      ctx.arc(k * 29 + j * 10, -3, 5, PI, TAU);
      fillStroke(ctx, '#fff4fb', 2.5);
    }
  }

  // hair tuft
  noodle(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-4, -140);
    ctx.quadraticCurveTo(-14, -152, -16, -155);
    ctx.moveTo(1, -141);
    ctx.quadraticCurveTo(2, -154, 6, -159);
    ctx.moveTo(6, -139);
    ctx.quadraticCurveTo(13, -148, 19, -149);
  }, 3.5, '#8e8ee0', 2.6);
  glossy(ctx, () => ellipse(ctx, 0, -101, 46, 42), hide(0, -108, 52), { d: 7 });
  shine(ctx, -23, -126, 12, 7.5);
  cheeks(ctx, s, 0, -91, 33, 13);
  peep(ctx, s, -22, -108, 10.5, -1, true);
  peep(ctx, s, 22, -108, 10.5, 1, true);

  const open = max(s.mouth, e * 0.8);
  mouth(ctx, -22 + 3 * e, -75, 9, { open, mood: s.mood });

  // trunk: hangs with a curl, swings up to trumpet
  const sway = sin(t * 1.8) * 3;
  const mix = (a, b) => a + (b - a) * e;
  const shake = sin(p * PI * 18) * 5 * e;
  const P = [
    0, -96,
    mix(-2, 0), mix(-64, -58),
    mix(-4 + sway, 62), mix(-34, -52),
    mix(24 + sway, 50 + shake), mix(-48, -136),
  ];
  const trunk = () => taper(ctx, P, 25, 14);
  glossy(ctx, trunk, lin(ctx, 0, -100, 0, -40, '#b9c1f8', '#989eea'), { d: 4 });
  ctx.strokeStyle = 'rgba(75,42,99,0.45)';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  for (const u of [0.28, 0.42, 0.56]) {
    const [x, y] = bez(P, u);
    const [x1, y1] = bez(P, u + 0.03);
    const a = Math.atan2(y1 - y, x1 - x);
    ctx.beginPath();
    ctx.arc(x - cos(a) * 7, y - sin(a) * 7, 10, a - 0.6, a + 0.6);
    ctx.stroke();
  }
  // nostril end
  const [ex, ey] = bez(P, 1);
  const [bx, by] = bez(P, 0.94);
  const a = Math.atan2(ey - by, ex - bx);
  ellipse(ctx, ex + cos(a) * 5, ey + sin(a) * 5, 4 + e * 3, 8 + e * 3, a);
  fillStroke(ctx, '#d587c4', 3);

  if (e > 0.3) {
    for (let i = 0; i < 3; i++) {
      const q = (p * 3 + i / 3) % 1;
      ctx.save();
      ctx.globalAlpha *= min(1, (1 - q) * 3, q * 5) * e;
      note(ctx, ex + [-44, 22, -6][i] * q + 6, ey - 10 - q * [26, 34, 48][i], 0.9 + q * 0.4, ['#ff6fa5', '#ffd83d', '#43c6f5'][i]);
      ctx.restore();
    }
  }
  moodFx(ctx, s, 0, -101, 58);
});

// ---------------------------------------------------------------- babycorn

const babycorn = friend(130, 165, (ctx, s) => {
  const { e, p, t } = s;
  const white = (x, y, r) => ball(ctx, x, y, r, '#ffffff', '#fff1fa', '#e3c4f2');
  const maneC = ['#ff8fbd', '#ffb45e', '#ffe36a', '#8fe6a0', '#77d0ff', '#c49bff'];
  const hop = e * (14 + 6 * abs(sin(p * PI * 4)));

  // tail
  ctx.save();
  ctx.translate(24, -36 - hop * 0.6);
  ctx.rotate(sin(t * 3) * 0.08 - e * 0.35);
  for (let i = 0; i < 4; i++) {
    noodle(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(0, i * 4);
      ctx.bezierCurveTo(26, -18 + i * 9, 42 - i * 2, -2 + i * 9, 30 - i * 5, 12 + i * 7);
    }, 9, maneC[[0, 2, 4, 5][i]], 2.6);
  }
  ctx.restore();

  // hind hooves
  for (const k of [-1, 1]) {
    glossy(ctx, () => ellipse(ctx, k * 27, -17, 15, 16, k * 0.4), white(k * 27, -20, 20), { d: 4 });
    ellipse(ctx, k * 32, -6, 10, 6.5, k * 0.25);
    fillStroke(ctx, '#ffc94d', 3.5);
  }

  ctx.save();
  ctx.translate(0, -hop);
  ctx.rotate(-e * 0.1);

  glossy(ctx, () => ellipse(ctx, 0, -37, 29, 28), white(0, -40, 36), { d: 6 });

  // front legs (kick when rearing)
  for (const k of [-1, 1]) {
    const kick = e * (1.1 + 0.6 * sin(p * PI * 10 + k));
    ctx.save();
    ctx.translate(k * 14, -33);
    ctx.rotate(-k * kick);
    glossy(ctx, () => roundRect(ctx, -9, -4, 18, 34, 9), '#fff4fc', { d: 3, lw: 4 });
    roundRect(ctx, -10, 22, 20, 11, [3, 3, 8, 8]);
    fillStroke(ctx, lin(ctx, 0, 22, 0, 33, '#ffe27a', '#ffb52e'), 3.5);
    ctx.restore();
  }

  // ears
  for (const k of [-1, 1]) {
    ctx.save();
    ctx.translate(k * 30, -116);
    ctx.scale(k, 1);
    ctx.rotate(sin(t * 2.3 + k) * 0.04);
    glossy(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(-13, 0);
      ctx.quadraticCurveTo(0, -27, 17, -26);
      ctx.quadraticCurveTo(23, -6, 12, 14);
      ctx.closePath();
    }, '#fff1fa', { d: 3, lw: 4 });
    ctx.beginPath();
    ctx.moveTo(-3, -1);
    ctx.quadraticCurveTo(5, -18, 14, -19);
    ctx.quadraticCurveTo(16, -7, 9, 4);
    ctx.closePath();
    ctx.fillStyle = '#ffadd0';
    ctx.fill();
    ctx.restore();
  }

  // back mane curls
  const wave = sin(t * 2.4) * 1.5;
  [[-36, -112, 17, 0], [-45, -93, 16, 1], [-44 + wave, -73, 15, 3], [-36 + wave * 2, -57, 12, 4], [39, -109, 13, 5]].forEach(([x, y, r, c]) => {
    circle(ctx, x, y, r);
    fillStroke(ctx, maneC[c], 4);
    shine(ctx, x - r * 0.35, y - r * 0.4, r * 0.28, r * 0.18);
  });

  glossy(ctx, () => ellipse(ctx, 0, -88, 43, 39), white(0, -94, 48), { d: 6 });

  // muzzle
  ellipse(ctx, 0, -63, 22, 13);
  ctx.fillStyle = lin(ctx, 0, -77, 0, -50, '#ffdbec', '#ffc0dd');
  ctx.fill();
  ctx.fillStyle = '#c4659c';
  ellipse(ctx, -7, -69, 1.8, 2.6, -0.3); ctx.fill();
  ellipse(ctx, 7, -69, 1.8, 2.6, 0.3); ctx.fill();
  mouth(ctx, 0, -60, 8, { open: max(s.mouth, e * 0.7), mood: s.mood });

  cheeks(ctx, s, 0, -73, 31, 13);
  peep(ctx, s, -19, -88, 14, -1, true);
  peep(ctx, s, 19, -88, 14, 1, true);

  // horn (with its magic glow behind it)
  if (e > 0) {
    const g = ctx.createRadialGradient(0, -152, 2, 0, -152, 36);
    g.addColorStop(0, `rgba(255,250,190,${e})`);
    g.addColorStop(0.5, `rgba(255,225,110,${0.65 * e})`);
    g.addColorStop(1, 'rgba(255,200,240,0)');
    ctx.fillStyle = g;
    circle(ctx, 0, -152, 36);
    ctx.fill();
  }
  const horn = () => {
    ctx.beginPath();
    ctx.moveTo(-10, -122);
    ctx.quadraticCurveTo(-5, -144, 0, -160);
    ctx.quadraticCurveTo(5, -144, 10, -122);
    ctx.quadraticCurveTo(0, -117, -10, -122);
    ctx.closePath();
  };
  horn();
  ctx.fillStyle = lin(ctx, -10, -140, 10, -130, '#fff5b0', '#ffd23a', '#f5a524');
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = '#e88a1e';
  ctx.lineWidth = 3;
  for (let y = -124; y > -156; y -= 10) {
    ctx.beginPath();
    ctx.moveTo(-12, y + 1);
    ctx.quadraticCurveTo(0, y, 12, y - 8);
    ctx.stroke();
  }
  ctx.restore();
  horn();
  fillStroke(ctx, null, 4);

  // forelock
  [[-19, -122, 10, 0], [-7, -126, 9, 1], [-27, -113, 8, 5]].forEach(([x, y, r, c]) => {
    circle(ctx, x, y, r);
    fillStroke(ctx, maneC[c], 3.5);
    shine(ctx, x - r * 0.3, y - r * 0.35, r * 0.3, r * 0.2);
  });
  shine(ctx, 23, -112, 8, 5, 0.6);

  if (e > 0) {
    sparkle(ctx, 0, -161, 4 + 9 * e * (0.75 + 0.25 * sin(p * 40)), '#fffbe0', 2);
    for (let i = 0; i < 6; i++) {
      const a = p * 7 + (i * TAU) / 6;
      const r = (26 + p * 26 + (i % 2) * 8);
      sparkle(ctx, cos(a) * r, -156 + sin(a) * r * 0.75, 9 * e, RAINBOW[i], 2);
    }
  }
  ctx.restore();
  moodFx(ctx, s, 0, -90 - hop, 54);
});

// ---------------------------------------------------------------- octopus

const octopus = friend(170, 140, (ctx, s) => {
  const { e, p, t } = s;
  const bob = -e * 8 * abs(sin(p * PI * 6));

  const arms = [
    // x0, y0, c1x, c1y, c2x, c2y, x3, y3, width, lift
    [30, -62, 66, -44, 76, -8, 82, -36, 24, 1],
    [24, -52, 40, -20, 46, 6, 68, -10, 24, 0.55],
    [9, -48, 6, -20, 18, 2, 31, -9, 23, 0],
  ];
  for (let i = 0; i < 3; i++) {
    const a = arms[i];
    for (const k of [-1, 1]) {
      const phase = p * PI * 8 + i * 1.7 + (k > 0 ? PI : 0);
      const wig = sin(t * 2.4 + i + k) * 3;
      const up = e * a[9];
      const P = [
        k * a[0], a[1] + bob,
        k * (a[2] + up * 6), a[3] - up * 8,
        k * (a[4] + up * (10 + 8 * sin(phase))), a[5] - up * (48 + 14 * sin(phase)),
        k * (a[6] + wig * (i < 2 ? 1 : 0.3) - up * (10 - 16 * cos(phase)) + (i === 2 ? e * 8 * sin(phase) : 0)),
        a[7] + wig * (i < 2 ? 1 : 0) - up * (58 + 30 * sin(phase)),
      ];
      glossy(ctx, () => taper(ctx, P, a[8], 9), lin(ctx, 0, -70, 0, 0, '#ee83e2', '#c458cf'), { d: 4 });
      ctx.fillStyle = '#ffd6f5';
      for (let j = 0; j < 3; j++) {
        const u = 0.5 + j * 0.17;
        const [x, y] = bez(P, u);
        circle(ctx, x, y + 2, 3.6 - j * 0.7);
        ctx.fill();
      }
    }
  }

  ctx.save();
  ctx.translate(0, bob);
  const head = () => {
    ctx.beginPath();
    ctx.moveTo(0, -137);
    ctx.bezierCurveTo(32, -137, 52, -116, 52, -88);
    ctx.bezierCurveTo(52, -68, 40, -60, 38, -50);
    ctx.bezierCurveTo(24, -36, -24, -36, -38, -50);
    ctx.bezierCurveTo(-40, -60, -52, -68, -52, -88);
    ctx.bezierCurveTo(-52, -116, -32, -137, 0, -137);
    ctx.closePath();
  };
  glossy(ctx, head, ball(ctx, 0, -95, 60, '#ffd0f6', '#ef84e2', '#b34cc6'), { d: 8 });
  ctx.fillStyle = '#ffc4f2';
  ellipse(ctx, 22, -122, 7, 5.5, 0.5); ctx.fill();
  circle(ctx, 36, -108, 4); ctx.fill();
  circle(ctx, 9, -128, 3); ctx.fill();
  shine(ctx, -25, -118, 13, 8);
  face(ctx, s, 0, -84, { dx: 19, r: 13.5, my: 25, mw: 12, by: 17, bx: 34 });
  ctx.restore();
  moodFx(ctx, s, 0, -90 + bob, 56);
});

// ---------------------------------------------------------------- whale

const whale = friend(190, 140, (ctx, s) => {
  const { e, p, t } = s;
  const blue = () => ball(ctx, -5, -76, 100, '#c9f3ff', '#5cc3f4', '#3576d4');

  // tail flukes
  ctx.save();
  ctx.translate(56, -86);
  ctx.rotate(sin(t * 2) * 0.08 + sin(p * PI * 8) * 0.18 * e);
  glossy(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-10, 8);
    ctx.quadraticCurveTo(18, 0, 17, -20);
    ctx.quadraticCurveTo(-6, -22, -5, -43);
    ctx.quadraticCurveTo(16, -48, 27, -33);
    ctx.quadraticCurveTo(36, -52, 56, -44);
    ctx.quadraticCurveTo(54, -22, 34, -20);
    ctx.quadraticCurveTo(36, 12, 8, 30);
    ctx.closePath();
  }, lin(ctx, 0, -45, 0, 20, '#6fcdf7', '#3f86da'), { d: 5 });
  ctx.restore();

  const body = () => {
    ctx.beginPath();
    ctx.moveTo(-80, -50);
    ctx.bezierCurveTo(-82, -96, -46, -117, 0, -117);
    ctx.bezierCurveTo(46, -117, 82, -96, 80, -50);
    ctx.bezierCurveTo(78, -12, 44, -3, 0, -3);
    ctx.bezierCurveTo(-44, -3, -78, -12, -80, -50);
    ctx.closePath();
  };
  body();
  ctx.fillStyle = blue();
  ctx.fill();
  ctx.save();
  ctx.clip();
  ellipse(ctx, 0, -2, 66, 45);
  ctx.fillStyle = lin(ctx, 0, -46, 0, -4, '#ffffff', '#ffe0ef');
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,120,200,0.45)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const x of [-34, -17, 0, 17, 34]) {
    ctx.beginPath();
    ctx.moveTo(x * 0.85, -24);
    ctx.quadraticCurveTo(x * 1.05, -14, x, -4);
    ctx.stroke();
  }
  ctx.restore();
  glossy(ctx, body, 'rgba(0,0,0,0)', { d: 7 });
  shine(ctx, -46, -96, 17, 9);
  shine(ctx, -64, -78, 5, 4);

  // flippers
  for (const k of [-1, 1]) {
    ctx.save();
    ctx.translate(k * 68, -38);
    ctx.scale(k, 1);
    ctx.rotate(sin(t * 2.4) * 0.07 - e * (0.5 + 0.35 * sin(p * PI * 8)));
    glossy(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(-2, -12);
      ctx.bezierCurveTo(22, -12, 34, 6, 30, 22);
      ctx.bezierCurveTo(14, 26, -4, 16, -6, 2);
      ctx.closePath();
    }, lin(ctx, 0, -12, 0, 24, '#6fcdf7', '#3f86da'), { d: 4 });
    ctx.restore();
  }

  // blowhole
  ellipse(ctx, 0, -110, 9, 3.5);
  ctx.fillStyle = '#2f62b0';
  ctx.fill();

  face(ctx, s, 0, -72, { dx: 37, r: 13, my: 21, mw: 23, bx: 54, by: 19, br: 15 });

  if (e > 0) {
    const h = 58 * e;
    const water = '#c4f1ff';
    const top = -112 - h;
    ctx.beginPath();
    ctx.moveTo(-5, -110);
    ctx.quadraticCurveTo(-4, -110 - h * 0.6, -10, top);
    ctx.quadraticCurveTo(-30, top - 16 * e, -46, top + 14);
    ctx.quadraticCurveTo(-50, top + 26, -40, top + 22);
    ctx.quadraticCurveTo(-28, top + 2, -10, top + 14);
    ctx.quadraticCurveTo(0, top + 26, 10, top + 14);
    ctx.quadraticCurveTo(28, top + 2, 40, top + 22);
    ctx.quadraticCurveTo(50, top + 26, 46, top + 14);
    ctx.quadraticCurveTo(30, top - 16 * e, 10, top);
    ctx.quadraticCurveTo(4, -110 - h * 0.6, 5, -110);
    ctx.closePath();
    ctx.save();
    ctx.globalAlpha *= min(1, e * 1.5);
    fillStroke(ctx, lin(ctx, 0, top, 0, -110, '#ffffff', water, '#7fd4fa'), 3.5, '#3576d4');
    for (let i = 0; i < 7; i++) {
      const q = (p * 3 + i * 0.29) % 1;
      const k = i - 3;
      const x = k * (8 + q * 14);
      const y = top - 6 - sin(q * PI) * 22 + q * q * 40 + abs(k) * 3;
      ellipse(ctx, x, y, 4.5, 6, k * 0.25);
      fillStroke(ctx, water, 2.5, '#3576d4');
    }
    ctx.restore();
  }
  moodFx(ctx, s, 0, -72, 76);
});

// ---------------------------------------------------------------- fish

const fish = friend(150, 120, (ctx, s) => {
  const { e, p, t } = s;
  const flip = sin(t * 4) * 0.1 + sin(p * PI * 6) * 0.2 * e;
  const finFill = () => lin(ctx, 0, -100, 0, 0, '#ffd45e', '#ff7a3d');

  // tail
  ctx.save();
  ctx.translate(40, -56);
  ctx.rotate(flip);
  glossy(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-6, -10);
    ctx.quadraticCurveTo(14, -36, 36, -34);
    ctx.quadraticCurveTo(24, 0, 36, 32);
    ctx.quadraticCurveTo(14, 34, -6, 10);
    ctx.closePath();
  }, lin(ctx, 0, -34, 0, 34, '#ffd45e', '#ff7a3d'), { d: 4 });
  ctx.strokeStyle = 'rgba(190,60,40,0.4)';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  for (const y of [-18, 0, 18]) {
    ctx.beginPath();
    ctx.moveTo(10, y * 0.4);
    ctx.lineTo(24, y);
    ctx.stroke();
  }
  ctx.restore();

  // top fin
  glossy(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-26, -96);
    ctx.quadraticCurveTo(-12, -126, 8, -116);
    ctx.quadraticCurveTo(14, -126, 26, -116);
    ctx.quadraticCurveTo(34, -108, 30, -92);
    ctx.closePath();
  }, finFill(), { d: 4 });
  // tummy fins
  for (const k of [-1, 1]) {
    ellipse(ctx, k * 20, -10, 17, 9, k * 0.5);
    fillStroke(ctx, '#ff8a3d', LW);
  }

  const body = () => ellipse(ctx, 0, -57, 52, 48);
  body();
  ctx.fillStyle = ball(ctx, 0, -62, 60, '#ffe2a0', '#ff9a3f', '#f25a3c');
  ctx.fill();
  ctx.save();
  ctx.clip();
  ellipse(ctx, 0, -10, 46, 30);
  ctx.fillStyle = 'rgba(255,238,170,0.85)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,200,0.75)';
  ctx.lineWidth = 3;
  for (const [x, y] of [[-12, -96], [6, -98], [-3, -89], [20, -92], [34, -82], [42, -68], [-30, -90]]) {
    ctx.beginPath();
    ctx.arc(x, y, 7, PI * 0.1, PI * 0.9);
    ctx.stroke();
  }
  ctx.restore();
  glossy(ctx, body, 'rgba(0,0,0,0)', { d: 7 });
  shine(ctx, -30, -87, 12, 7);

  // side fins
  for (const k of [-1, 1]) {
    ctx.save();
    ctx.translate(k * 45, -44);
    ctx.scale(k, 1);
    ctx.rotate(sin(t * 5) * 0.16 - e * 0.3 * abs(sin(p * PI * 8)));
    glossy(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(-4, -6);
      ctx.quadraticCurveTo(22, -16, 27, 0);
      ctx.quadraticCurveTo(21, 1, 24, 8);
      ctx.quadraticCurveTo(16, 8, 17, 15);
      ctx.quadraticCurveTo(2, 16, -4, 6);
      ctx.closePath();
    }, finFill(), { d: 3, lw: 4 });
    ctx.restore();
  }

  cheeks(ctx, s, 0, -52, 33, 13);
  peep(ctx, s, -19, -69, 15, -1, true);
  peep(ctx, s, 19, -69, 15, 1, true);

  const blowing = s.p > 0 && s.p < 0.55;
  if (blowing || (s.mouth < 0.08 && s.mood === 'happy')) {
    // pouty fishy lips
    ellipse(ctx, 0, -38, 11, 9.5);
    fillStroke(ctx, '#ff6f91', 3.5);
    circle(ctx, 0, -38, blowing ? 5 : 3.2);
    ctx.fillStyle = '#7a2350';
    ctx.fill();
    shine(ctx, -5, -43, 3.5, 2);
  } else {
    mouth(ctx, 0, -40, 13, { open: s.mouth, mood: s.mood });
  }

  if (p > 0 && p < 1) {
    const grow = min(1, p / 0.55);
    const rise = max(0, (p - 0.55) / 0.45);
    const r = 5 + 25 * grow;
    const bx = -68 * sin((rise * PI) / 2) + sin(rise * 9) * 4;
    const by = -36 + r * 0.25 - rise * rise * 100;
    if (rise < 0.88) {
      circle(ctx, bx, by, r * (1 + sin(p * 30) * 0.03));
      const g = ctx.createRadialGradient(bx, by, r * 0.2, bx, by, r);
      g.addColorStop(0, 'rgba(255,255,255,0.08)');
      g.addColorStop(0.75, 'rgba(160,230,255,0.3)');
      g.addColorStop(1, 'rgba(255,170,240,0.7)');
      fillStroke(ctx, g, 3, '#ffffff');
      circle(ctx, bx, by, r + 1.8);
      fillStroke(ctx, null, 1.8);
      shine(ctx, bx - r * 0.4, by - r * 0.42, r * 0.26, r * 0.16, -0.7, 0.95);
      shine(ctx, bx + r * 0.45, by + r * 0.45, r * 0.1, r * 0.07, -0.7, 0.9);
    } else {
      const q = (rise - 0.88) / 0.12;
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8;
        circle(ctx, bx + cos(a) * r * (1 + q * 0.6), by + sin(a) * r * (1 + q * 0.6), 4.5 * (1 - q * 0.6));
        fillStroke(ctx, '#bff0ff', 2);
      }
    }
  }
  moodFx(ctx, s, 0, -62, 55);
});

// ---------------------------------------------------------------- crab

const crab = friend(180, 125, (ctx, s) => {
  const { e, p, t } = s;
  const sway = sin(p * PI * 6) * 13 * e;
  const by = -e * 6 * abs(sin(p * PI * 12));

  // legs
  for (const k of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const step = e * max(0, sin(p * PI * 12 + i * 2 + k)) * 8;
      noodle(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(sway + k * 36, -34 + i * 7 + by);
        ctx.quadraticCurveTo(k * (68 - i * 7), -40 + i * 13 - step, k * (72 - i * 13), -5 - step);
      }, 9, '#ef4a55', 3.8);
    }
  }

  ctx.save();
  ctx.translate(sway, by);

  // claws
  for (const k of [-1, 1]) {
    const raise = e * (14 + 10 * sin(p * PI * 6 + (k > 0 ? PI : 0)));
    const cx = k * 67, cy = -74 - raise + sin(t * 2.2 + k) * 2;
    noodle(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(k * 42, -42);
      ctx.quadraticCurveTo(k * 72, -40 - raise * 0.4, cx, cy + 12);
    }, 11, '#ff6257', 4);
    const open = 0.08 + e * (0.55 * abs(sin(p * PI * 10)) - 0.08) + sin(t * 1.7) * 0.04;
    // rotate a point about the pincer's hinge
    const jaw = (x, y, a) => [8 + (x - 8) * cos(a) - y * sin(a), (x - 8) * sin(a) + y * cos(a)];
    const top = (x, y) => jaw(x, y, -open);
    const low = (x, y) => jaw(x, y, open);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(k * 1.12, 1.12);
    ctx.rotate(-1.3);
    ctx.translate(-9, 0);
    glossy(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(-14, 2);
      ctx.bezierCurveTo(-17, -21, 8, -35, ...top(27, -23));
      ctx.quadraticCurveTo(...top(40, -15), ...top(38, -4));
      ctx.quadraticCurveTo(...top(27, -13), 8, -1);
      ctx.quadraticCurveTo(...low(22, 0), ...low(36, 3));
      ctx.bezierCurveTo(...low(35, 19), 6, 32, -14, 2);
      ctx.closePath();
    }, ball(ctx, 6, -4, 32, '#ffc2ac', '#ff6257', '#dc3153'), { d: 5 });
    ctx.restore();
  }

  // eye stalks
  for (const k of [-1, 1]) {
    noodle(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(k * 16, -60);
      ctx.lineTo(k * 19, -90);
    }, 9, '#ff6257', 4);
  }

  glossy(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(0, -72);
    ctx.bezierCurveTo(34, -72, 58, -60, 56, -40);
    ctx.bezierCurveTo(54, -16, 30, -9, 0, -9);
    ctx.bezierCurveTo(-30, -9, -54, -16, -56, -40);
    ctx.bezierCurveTo(-58, -60, -34, -72, 0, -72);
    ctx.closePath();
  }, ball(ctx, 0, -46, 62, '#ffc7ae', '#ff6459', '#d92d52'), { d: 7 });
  ctx.fillStyle = '#ff9d86';
  for (const [x, y, r] of [[-33, -58, 4], [-22, -64, 2.6], [34, -57, 3.4], [23, -65, 2.4]]) {
    circle(ctx, x, y, r);
    ctx.fill();
  }
  shine(ctx, -10, -64, 11, 4.5, -0.1);

  for (const k of [-1, 1]) {
    circle(ctx, k * 20, -94, 17);
    fillStroke(ctx, s.mood === 'happy' && s.blink <= 0.75 || s.mood === 'surprised' || s.mood === 'love' ? '#fff' : '#ff8a78', LW);
    peep(ctx, s, k * 20, -94, 12.5, k);
  }
  cheeks(ctx, s, 0, -36, 34, 13);
  mouth(ctx, 0, -40, 15, { open: max(s.mouth, e * 0.6), mood: s.mood });
  ctx.restore();
  moodFx(ctx, s, sway, -66, 68);
});

// ---------------------------------------------------------------- sheep

const WOOL = [
  [-40, -70, 21], [-20, -90, 23], [8, -95, 23], [32, -84, 22], [46, -62, 21], [36, -40, 22],
  [10, -32, 22], [-18, -34, 22], [-40, -46, 21], [0, -63, 42, 34],
];

const sheep = friend(165, 140, (ctx, s) => {
  const { e, p, t } = s;
  const up = e * (20 + 5 * sin(p * PI * 6));
  const puff = 1 + 0.34 * e;

  // legs dangle as it floats
  for (const [x, len] of [[-33, 30], [33, 30], [-15, 36], [15, 36]]) {
    ctx.save();
    ctx.translate(x, -len - up);
    ctx.rotate(sin(p * PI * 8 + x) * 0.25 * e);
    roundRect(ctx, -7.5, 0, 15, len, 7);
    fillStroke(ctx, '#c58fb4', LW);
    roundRect(ctx, -8.5, len - 10, 17, 10, [3, 3, 7, 7]);
    fillStroke(ctx, '#6d4a80', 3.5);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(0, -up);

  ctx.save();
  ctx.translate(0, -64);
  ctx.scale(puff, puff);
  ctx.translate(0, 64);
  const wool = union(ctx, WOOL, lin(ctx, 0, -118, 0, -12, '#ffffff', '#fdf6ff', '#d8ccf2'), LW / puff);
  ctx.save();
  wool();
  ctx.clip();
  ctx.strokeStyle = 'rgba(150,120,200,0.35)';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  for (const [x, y, r] of [[-38, -62, 9], [-28, -40, 8], [38, -68, 9], [30, -38, 8], [-2, -28, 9], [-20, -92, 8], [22, -94, 7]]) {
    ctx.beginPath();
    ctx.arc(x, y, r, PI * 0.15, PI * 0.95);
    ctx.stroke();
  }
  ctx.restore();
  shine(ctx, -28, -98, 11, 6);
  shine(ctx, -50, -74, 5, 4);
  ctx.restore();

  // ears
  for (const k of [-1, 1]) {
    ctx.save();
    ctx.translate(k * 24, -78);
    ctx.scale(k, 1);
    ctx.rotate(0.28 - e * 0.55 + sin(t * 2 + k) * 0.04);
    glossy(ctx, () => ellipse(ctx, 17, 0, 20, 10.5), '#f2b9b4', { d: 3, lw: 4 });
    ellipse(ctx, 19, 1, 12, 5);
    ctx.fillStyle = '#ff94b5';
    ctx.fill();
    ctx.restore();
  }
  glossy(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(0, -100);
    ctx.bezierCurveTo(24, -100, 34, -86, 32, -68);
    ctx.bezierCurveTo(30, -48, 16, -37, 0, -37);
    ctx.bezierCurveTo(-16, -37, -30, -48, -32, -68);
    ctx.bezierCurveTo(-34, -86, -24, -100, 0, -100);
    ctx.closePath();
  }, ball(ctx, 0, -70, 40, '#ffeade', '#ffd0bd', '#e79fa8'), { d: 5 });

  cheeks(ctx, s, 0, -63, 23, 11);
  peep(ctx, s, -13, -75, 9.5, -1, true);
  peep(ctx, s, 13, -75, 9.5, 1, true);
  ctx.beginPath();
  ctx.moveTo(-6, -63);
  ctx.quadraticCurveTo(0, -66, 6, -63);
  ctx.quadraticCurveTo(3, -57, 0, -57);
  ctx.quadraticCurveTo(-3, -57, -6, -63);
  ctx.closePath();
  fillStroke(ctx, '#e0628f', 2);
  mouth(ctx, 0, -50, 8, { open: s.mouth, mood: s.mood });

  // forelock
  union(ctx, [[-15, -98, 12], [0, -105, 15], [15, -98, 12]], '#ffffff', 4);
  shine(ctx, -5, -110, 6, 3.5);
  ctx.restore();

  if (e > 0) {
    for (let i = 0; i < 4; i++) {
      const k = i % 2 ? 1 : -1;
      const x = k * (64 + p * 18 + (i > 1 ? -8 : 0)), y = i > 1 ? -18 : -60 - up;
      union(ctx, [[x - 8 * e, y, 9 * e], [x + 2 * e, y - 4 * e, 12 * e], [x + 11 * e, y, 9 * e]], '#ffffff', 3 * e);
    }
  }
  moodFx(ctx, s, 0, -74 - up, 58);
});

// ---------------------------------------------------------------- dragon

const dragon = friend(175, 170, (ctx, s) => {
  const { e, p, t } = s;
  const up = e * (10 + 7 * sin(p * PI * 10));
  const purple = (x, y, r) => ball(ctx, x, y, r, '#ead3ff', '#ad7bf2', '#7848c8');
  const flap = sin(t * 2.4) * 0.07 + e * 0.6 * sin(p * PI * 10);

  ctx.save();
  ctx.translate(0, -up);

  // wings
  for (const k of [-1, 1]) {
    ctx.save();
    ctx.translate(k * 28, -68);
    ctx.scale(k * (1 + e * 0.12), 1 + e * 0.12);
    ctx.rotate(-flap);
    glossy(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.quadraticCurveTo(20, -52, 62, -48);
      ctx.quadraticCurveTo(52, -30, 60, -14);
      ctx.quadraticCurveTo(42, -20, 40, 0);
      ctx.quadraticCurveTo(26, -10, 16, 14);
      ctx.quadraticCurveTo(6, 8, 0, 12);
      ctx.closePath();
    }, lin(ctx, 0, -50, 20, 14, '#ffd0e6', '#ff85bb'), { d: 4 });
    noodle(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(2, -2);
      ctx.quadraticCurveTo(22, -40, 57, -45);
      ctx.moveTo(8, -8);
      ctx.quadraticCurveTo(28, -18, 39, -4);
    }, 3, '#ad7bf2', 1.8);
    ctx.restore();
  }

  // tail with a heart tip
  const tw = sin(t * 2.2) * 4 + sin(p * PI * 8) * 8 * e;
  glossy(ctx, () => taper(ctx, [16, -26, 40, 4, 74, 0, 70, -34 + tw], 27, 9), '#a06ce8', { d: 4 });
  ctx.save();
  ctx.translate(70, -40 + tw);
  ctx.rotate(0.15);
  heart(ctx, 0, 0, 14);
  fillStroke(ctx, '#ff6fa8', LW);
  shine(ctx, -6, -6, 4, 2.5);
  ctx.restore();

  glossy(ctx, () => ellipse(ctx, 0, -45, 38, 39), purple(0, -52, 48), { d: 6 });
  const belly = () => ellipse(ctx, 0, -38, 25, 29);
  belly();
  ctx.fillStyle = lin(ctx, 0, -66, 0, -10, '#fff9c4', '#ffd66b');
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(220,140,40,0.55)';
  ctx.lineWidth = 3;
  for (const y of [-49, -37, -25, -15]) {
    ctx.beginPath();
    ctx.moveTo(-28, y - 3);
    ctx.quadraticCurveTo(0, y + 5, 28, y - 3);
    ctx.stroke();
  }
  ctx.restore();

  // feet and little arms
  for (const k of [-1, 1]) {
    glossy(ctx, () => ellipse(ctx, k * 29, -11, 19, 12, k * 0.12), '#a873ee', { d: 4 });
    ctx.fillStyle = '#fff6d0';
    for (const j of [-1, 0, 1]) {
      ellipse(ctx, k * 30 + j * 9, -4, 3.2, 3.8);
      fillStroke(ctx, '#fff6d0', 2);
    }
    ctx.save();
    ctx.translate(k * 30, -58);
    ctx.scale(k, 1);
    ctx.rotate(0.7 - e * 1.1);
    glossy(ctx, () => ellipse(ctx, 6, 8, 9, 16, -0.35), '#ad7bf2', { d: 3, lw: 4 });
    ctx.restore();
  }

  // horns, crest, cheek frills
  for (const k of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(k * 12, -137);
    ctx.quadraticCurveTo(k * 18, -162, k * 34, -168);
    ctx.quadraticCurveTo(k * 36, -148, k * 30, -130);
    ctx.closePath();
    fillStroke(ctx, lin(ctx, 0, -168, 0, -132, '#fffbe0', '#ffc95e'), LW);
    ctx.beginPath();
    ctx.moveTo(k * 36, -122);
    ctx.quadraticCurveTo(k * 56, -130, k * 62, -122);
    ctx.quadraticCurveTo(k * 52, -115, k * 60, -108);
    ctx.quadraticCurveTo(k * 50, -100, k * 54, -93);
    ctx.quadraticCurveTo(k * 40, -94, k * 34, -100);
    ctx.closePath();
    fillStroke(ctx, '#ff93c2', LW);
  }
  ctx.beginPath();
  ctx.moveTo(-13, -138);
  ctx.quadraticCurveTo(-8, -156, -2, -146);
  ctx.quadraticCurveTo(4, -162, 10, -146);
  ctx.quadraticCurveTo(14, -152, 14, -138);
  ctx.closePath();
  fillStroke(ctx, '#ff6fa8', 4);

  glossy(ctx, () => ellipse(ctx, 0, -108, 43, 37), purple(0, -114, 48), { d: 6 });
  shine(ctx, -22, -131, 10, 6);
  cheeks(ctx, s, 0, -100, 33, 12);
  peep(ctx, s, -18, -117, 12, -1);
  peep(ctx, s, 18, -117, 12, 1);
  glossy(ctx, () => ellipse(ctx, 0, -92, 27, 17), lin(ctx, 0, -110, 0, -75, '#e6ceff', '#c294f7'), { d: 3, lw: 3.5 });
  ctx.fillStyle = '#6b3bb0';
  ellipse(ctx, -9, -99, 2.6, 3.4, -0.4); ctx.fill();
  ellipse(ctx, 9, -99, 2.6, 3.4, 0.4); ctx.fill();
  const open = max(s.mouth, e * 0.75);
  mouth(ctx, 0, -87, 13, { open, mood: s.mood });
  if (open < 0.06 && s.mood !== 'stinky' && s.mood !== 'surprised' && s.mood !== 'laugh') {
    ctx.beginPath();
    ctx.moveTo(4, -85);
    ctx.lineTo(7.5, -79);
    ctx.lineTo(11, -86.5);
    ctx.closePath();
    fillStroke(ctx, '#fff', 2);
  }
  ctx.restore();

  if (p > 0.15 && p < 1) {
    const q = (p - 0.15) / 0.85;
    const heartAt = (u) => [10 + 70 * sin((u * PI) / 2), -84 - up - 78 * u * Math.sqrt(u)];
    const [x, y] = heartAt(q);
    const r = 7 + 22 * min(1, q * 1.5);
    ctx.save();
    ctx.globalAlpha *= min(1, (1 - q) * 3.5);
    for (let i = 0; i < 3; i++) {
      circle(ctx, ...heartAt((q * (i + 1)) / 4.5), 2.5 + i * 1.6);
      fillStroke(ctx, '#ffe3f3', 2.5);
    }
    ctx.translate(x, y);
    ctx.rotate(sin(q * 9) * 0.15);
    heart(ctx, 0, 0, r);
    fillStroke(ctx, lin(ctx, 0, -r, 0, r, '#ffffff', '#ffc2e2'), 3.5);
    shine(ctx, -r * 0.45, -r * 0.35, r * 0.22, r * 0.14, -0.6, 0.95);
    ctx.restore();
  }
  moodFx(ctx, s, 0, -112 - up, 58);
});

// ---------------------------------------------------------------- bird

const bird = friend(125, 130, (ctx, s) => {
  const { e, p, t } = s;
  const up = e * 16 * abs(sin(p * PI * 4));
  const coral = () => ball(ctx, 0, -64, 52, '#ffc9c2', '#ff6482', '#d9366c');

  // legs
  for (const k of [-1, 1]) {
    noodle(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(k * 14, -22 - up);
      ctx.lineTo(k * 15, -5 - up * 0.6);
      ctx.moveTo(k * 15, -5 - up * 0.6);
      ctx.lineTo(k * 26, -3 - up * 0.6);
      ctx.moveTo(k * 15, -5 - up * 0.6);
      ctx.lineTo(k * 16, -1 - up * 0.6);
      ctx.moveTo(k * 15, -5 - up * 0.6);
      ctx.lineTo(k * 5, -3 - up * 0.6);
    }, 4.5, '#ff9a2e', 3);
  }

  ctx.save();
  ctx.translate(0, -up);

  // tail feathers
  [[0.5, '#ffb03d'], [0.82, '#ff5a7e'], [1.14, '#c14fd0']].forEach(([a, c], i) => {
    ctx.save();
    ctx.translate(24, -46);
    ctx.rotate(a - 0.55 + sin(t * 3 + i) * 0.05);
    ellipse(ctx, 28, -4, 23, 8.5);
    fillStroke(ctx, c, 4);
    ctx.restore();
  });

  // crest
  [[-0.55, 18, '#ffb03d'], [0, 25, '#ff5a7e'], [0.55, 18, '#c14fd0']].forEach(([a, len, c], i) => {
    ctx.save();
    ctx.translate(0, -96);
    ctx.rotate(a + sin(t * 3 + i) * 0.07 + sin(p * PI * 10 + i) * 0.2 * e);
    ellipse(ctx, 0, -len * 0.75, 7, len * 0.8);
    fillStroke(ctx, c, 4);
    ctx.restore();
  });

  const body = () => ellipse(ctx, 0, -58, 40, 41);
  glossy(ctx, body, coral(), { d: 7 });
  ellipse(ctx, 0, -37, 26, 17);
  ctx.fillStyle = lin(ctx, 0, -55, 0, -18, '#fff1cc', '#ffd2a0');
  ctx.fill();
  shine(ctx, -21, -84, 10, 6);

  // wings
  const flap = e * (0.6 + 0.8 * abs(sin(p * PI * 10)));
  for (const k of [-1, 1]) {
    ctx.save();
    ctx.translate(k * 34, -58);
    ctx.scale(k, 1);
    ctx.rotate(-flap * 1.35 + sin(t * 2.6) * 0.05);
    glossy(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(-4, -8);
      ctx.bezierCurveTo(18, -12, 28, 10, 24, 30);
      ctx.quadraticCurveTo(17, 24, 14, 31);
      ctx.quadraticCurveTo(9, 24, 4, 28);
      ctx.bezierCurveTo(-8, 18, -10, 2, -4, -8);
      ctx.closePath();
    }, lin(ctx, 0, -10, 8, 30, '#ff7d92', '#d9366c'), { d: 3, lw: 4 });
    ctx.restore();
  }

  cheeks(ctx, s, 0, -58, 27, 11);
  peep(ctx, s, -15, -71, 11.5, -1, true);
  peep(ctx, s, 15, -71, 11.5, 1, true);

  const open = max(s.mouth, s.mood === 'laugh' || s.mood === 'surprised' ? 0.75 : 0, e * (0.35 + 0.65 * abs(sin(p * PI * 7))));
  if (open > 0.05) {
    ctx.beginPath();
    ctx.moveTo(-11, -54);
    ctx.quadraticCurveTo(0, -52, 11, -54);
    ctx.quadraticCurveTo(6, -44 + open * 17, 0, -43 + open * 18);
    ctx.quadraticCurveTo(-6, -44 + open * 17, -11, -54);
    fillStroke(ctx, '#8a2450', 3.5);
    ellipse(ctx, 0, -47 + open * 13, 5.5, 3 + open);
    ctx.fillStyle = '#ff8a2e';
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(-13, -55);
  ctx.quadraticCurveTo(-4, -66, 0, -66);
  ctx.quadraticCurveTo(4, -66, 13, -55);
  ctx.quadraticCurveTo(5, -50, 0, -45);
  ctx.quadraticCurveTo(-5, -50, -13, -55);
  ctx.closePath();
  fillStroke(ctx, lin(ctx, 0, -66, 0, -46, '#ffd45e', '#ff9120'), 3.5);
  shine(ctx, -3, -60, 3.5, 2);
  ctx.restore();

  if (e > 0.2) {
    for (let i = 0; i < 4; i++) {
      const q = (p * 2.5 + i / 4) % 1;
      const k = i % 2 ? 1 : -1;
      ctx.save();
      ctx.globalAlpha *= min(1, (1 - q) * 3, q * 5) * e;
      note(ctx, k * (48 + q * 26), -60 - q * 58 + sin(q * 8) * 5, 0.9 + q * 0.35, ['#ffd83d', '#43c6f5', '#63dd78', '#c271ff'][i]);
      ctx.restore();
    }
  }
  moodFx(ctx, s, 0, -68 - up, 48);
});

// ---------------------------------------------------------------- alien

const alien = friend(135, 170, (ctx, s) => {
  const { e, p, t } = s;
  const lime = (x, y, r) => ball(ctx, x, y, r, '#f2ffbe', '#9fea4a', '#48b95c');

  // boots
  for (const k of [-1, 1]) {
    glossy(ctx, () => ellipse(ctx, k * 18, -8, 17, 10), '#ff6fae', { d: 4, lw: 4 });
  }
  // noodle arms with blob hands
  for (const k of [-1, 1]) {
    const hy = -30 - e * (32 + 12 * sin(p * PI * 8 + (k > 0 ? PI : 0))) + sin(t * 2.4 + k) * 2;
    const hx = k * (49 + e * 7);
    noodle(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(k * 20, -45);
      ctx.quadraticCurveTo(k * 40, -46, hx, hy);
    }, 8, '#8fe04a', 3.5);
    union(ctx, [[hx, hy, 8.5], [hx + k * 7, hy - 5, 4.5], [hx + k * 8, hy + 4, 4.5], [hx, hy + 9, 4.5]], '#a6ec52', 3);
  }
  // suit
  glossy(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-19, -58);
    ctx.quadraticCurveTo(-34, -34, -32, -15);
    ctx.quadraticCurveTo(0, -5, 32, -15);
    ctx.quadraticCurveTo(34, -34, 19, -58);
    ctx.closePath();
  }, lin(ctx, 0, -58, 0, -10, '#d7b8ff', '#8f62e8'), { d: 5 });
  star(ctx, 0, -28, 11);
  fillStroke(ctx, '#ffe24d', 3);

  // antennae
  const boing = sin(p * PI * 11) * e;
  for (const k of [-1, 1]) {
    const bx = k * (30 + boing * k * 16 + e * 6) + sin(t * 2.5 + k) * 2.5;
    const byy = -156 - boing * k * 8 - e * 20 * abs(sin(p * PI * 7 + k));
    noodle(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(k * 17, -118);
      ctx.bezierCurveTo(k * 10, -142, k * 36 - boing * 22, -134, bx, byy);
    }, 5, '#8fe04a', 3);
    circle(ctx, bx, byy, 10 + e * 2);
    fillStroke(ctx, ball(ctx, bx, byy, 11, '#fff3c0', k < 0 ? '#ff7fbf' : '#ffc13d', k < 0 ? '#e0408a' : '#f08a1f'), 4);
    shine(ctx, bx - 3, byy - 4, 3.5, 2.5, -0.5, 0.85);
  }

  glossy(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(0, -131);
    ctx.bezierCurveTo(34, -131, 58, -114, 56, -92);
    ctx.bezierCurveTo(54, -68, 26, -52, 0, -52);
    ctx.bezierCurveTo(-26, -52, -54, -68, -56, -92);
    ctx.bezierCurveTo(-58, -114, -34, -131, 0, -131);
    ctx.closePath();
  }, lime(0, -100, 62), { d: 8 });
  ctx.fillStyle = 'rgba(70,170,80,0.35)';
  circle(ctx, 39, -110, 4.5); ctx.fill();
  circle(ctx, 45, -99, 2.8); ctx.fill();
  circle(ctx, -43, -108, 3.2); ctx.fill();
  shine(ctx, -30, -118, 12, 6.5);

  cheeks(ctx, s, 0, -73, 34, 12);
  // three eyes that pop out on stalks
  [[-25, -92, -1, 12], [0, -106, 1, 13], [25, -92, 1, 12]].forEach(([x, y, side, r], i) => {
    const pop = e * (0.6 + 0.4 * abs(sin(p * PI * 6 + i * 1.1)));
    const ex = x * (1 + pop * 0.85), ey = y - pop * (i === 1 ? 32 : 6);
    if (pop > 0.02) {
      noodle(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + sin(p * 30 + i) * 8, (y + ey) / 2, ex, ey);
      }, 8, '#8fe04a', 3);
      circle(ctx, ex, ey, r * (1.25 + pop * 0.4));
      fillStroke(ctx, '#d9ff9a', 3.5);
    }
    peep(ctx, s, ex, ey, r * (1 + pop * 0.3), side);
  });
  mouth(ctx, 0, -72, 14, { open: max(s.mouth, e * 0.8), mood: s.mood });
  moodFx(ctx, s, 0, -94, 64);
});

// ---------------------------------------------------------------- moon cat

const mooncat = friend(150, 165, (ctx, s) => {
  const { e, p, t } = s;
  const up = e * (24 + 5 * sin(p * PI * 6));
  const ginger = (x, y, r) => ball(ctx, x, y, r, '#ffe4b8', '#ffa64a', '#ee742c');

  ctx.save();
  ctx.translate(0, -up);
  ctx.translate(0, -70);
  ctx.rotate(sin(p * PI * 4) * 0.2 * e);
  ctx.translate(0, 70);

  // tail (swings underneath and whirls like a propeller during the trick)
  if (e > 0.3) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      const a0 = p * 26 + i * PI;
      ctx.beginPath();
      ctx.ellipse(0, -6, 62, 20, 0, a0, a0 + 1.1);
      ctx.stroke();
    }
  }
  ctx.save();
  const spin = min(1, e * 1.5);
  ctx.translate(24 * (1 - spin), -34 + 22 * spin);
  ctx.rotate(sin(t * 2.2) * 0.12 + (p < 1 ? p * TAU * 5 : 0));
  ctx.scale(1 + 0.2 * spin, 1 + 0.2 * spin);
  const tail = [0, 0, 34, 8, 52, -4, 40, -36];
  glossy(ctx, () => taper(ctx, tail, 17, 14), ginger(20, -10, 50), { d: 4 });
  ctx.strokeStyle = '#d9611f';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const u of [0.5, 0.68, 0.86]) {
    const [x, y] = bez(tail, u);
    const [x1, y1] = bez(tail, u + 0.04);
    const a = Math.atan2(y1 - y, x1 - x) + PI / 2;
    ctx.beginPath();
    ctx.moveTo(x - cos(a) * 5.5, y - sin(a) * 5.5);
    ctx.lineTo(x + cos(a) * 5.5, y + sin(a) * 5.5);
    ctx.stroke();
  }
  ctx.restore();

  // boots
  for (const k of [-1, 1]) {
    glossy(ctx, () => roundRect(ctx, k * 18 - 15, -18, 30, 18, [8, 8, 9, 9]), '#8f9bff', { d: 4, lw: 4 });
  }
  // suit
  const suit = ball(ctx, 0, -42, 48, '#ffffff', '#eeeaff', '#b7ade6');
  glossy(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-24, -58);
    ctx.quadraticCurveTo(-37, -36, -33, -13);
    ctx.quadraticCurveTo(0, -5, 33, -13);
    ctx.quadraticCurveTo(37, -36, 24, -58);
    ctx.closePath();
  }, suit, { d: 6 });
  heart(ctx, 0, -28, 10);
  fillStroke(ctx, '#ff6fa8', 3);
  // cat head
  for (const k of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(k * 8, -126);
    ctx.quadraticCurveTo(k * 24, -144, k * 33, -143);
    ctx.quadraticCurveTo(k * 39, -128, k * 36, -108);
    ctx.closePath();
    fillStroke(ctx, '#ffa64a', 4);
    ctx.beginPath();
    ctx.moveTo(k * 18, -126);
    ctx.quadraticCurveTo(k * 27, -137, k * 31, -137);
    ctx.quadraticCurveTo(k * 34, -128, k * 32, -117);
    ctx.closePath();
    ctx.fillStyle = '#ff9fc0';
    ctx.fill();
  }
  glossy(ctx, () => ellipse(ctx, 0, -101, 39, 33), ginger(0, -108, 46), { d: 5, lw: 4 });
  ctx.strokeStyle = '#e06a22';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const [x, len] of [[-8, 8], [0, 12], [8, 8]]) {
    ctx.beginPath();
    ctx.moveTo(x, -131);
    ctx.lineTo(x * 0.85, -131 + len);
    ctx.stroke();
  }
  union(ctx, [[-7, -88, 11, 8.5], [7, -88, 11, 8.5]], '#fff6ea', 0);
  cheeks(ctx, s, 0, -90, 28, 11);
  peep(ctx, s, -16, -103, 11.5, -1);
  peep(ctx, s, 16, -103, 11.5, 1);
  ctx.beginPath();
  ctx.moveTo(-5, -93);
  ctx.quadraticCurveTo(0, -96, 5, -93);
  ctx.quadraticCurveTo(2, -88, 0, -88);
  ctx.quadraticCurveTo(-2, -88, -5, -93);
  ctx.closePath();
  fillStroke(ctx, '#e8558a', 2);
  mouth(ctx, 0, -82, 8, { open: max(s.mouth, e * 0.6), mood: s.mood });
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  for (const k of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(k * 28, -90);
    ctx.lineTo(k * 46, -94);
    ctx.moveTo(k * 28, -84);
    ctx.lineTo(k * 45, -81);
    ctx.stroke();
  }

  // bubble helmet
  noodle(ctx, () => { ctx.beginPath(); ctx.moveTo(0, -154); ctx.lineTo(0, -166); }, 4, '#c9c3f0', 2.5);
  circle(ctx, 0, -169, 6.5);
  fillStroke(ctx, sin(t * 4) > 0 ? '#ff5a7e' : '#ffd83d', 3.5);
  const glass = ctx.createRadialGradient(-8, -112, 18, 0, -102, 56);
  glass.addColorStop(0, 'rgba(210,245,255,0.02)');
  glass.addColorStop(0.7, 'rgba(160,225,255,0.14)');
  glass.addColorStop(1, 'rgba(150,200,255,0.55)');
  circle(ctx, 0, -102, 54);
  fillStroke(ctx, glass, 7, '#ffffff');
  circle(ctx, 0, -102, 57.5);
  fillStroke(ctx, null, 3);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, -102, 44, PI * 1.1, PI * 1.36);
  ctx.stroke();
  shine(ctx, 36, -74, 4.5, 3.5, -0.6, 0.8);
  // collar ring
  glossy(ctx, () => roundRect(ctx, -34, -60, 68, 14, 7), lin(ctx, 0, -60, 0, -46, '#ffe27a', '#ffac33'), { d: 3, lw: 4 });
  // arms and paws
  for (const k of [-1, 1]) {
    ctx.save();
    ctx.translate(k * 25, -49);
    ctx.scale(k, 1);
    ctx.rotate(-0.05 - e * (0.85 + 0.45 * sin(p * PI * 8 + k)) + sin(t * 2.4) * 0.04);
    glossy(ctx, () => roundRect(ctx, -3, -9, 29, 18, 9), suit, { d: 3, lw: 4 });
    circle(ctx, 28, 0, 9.5);
    fillStroke(ctx, '#ffa64a', 4);
    ctx.restore();
  }
  ctx.restore();

  if (e > 0.1) {
    for (let i = 0; i < 4; i++) {
      const k = i % 2 ? 1 : -1;
      const q = (p * 3 + i * 0.27) % 1;
      ctx.save();
      ctx.globalAlpha *= e * min(1, (1 - q) * 3);
      sparkle(ctx, k * (28 + i * 8), -up + 2 + q * 16, 8, RAINBOW[i * 2 % 7], 2);
      ctx.restore();
    }
  }
  moodFx(ctx, s, 0, -104 - up, 62);
});

// ---------------------------------------------------------------- penguin

const penguin = friend(135, 150, (ctx, s) => {
  const { e, p, t } = s;
  const wob = sin(p * PI * 8) * e;

  // feet tap
  for (const k of [-1, 1]) {
    const tap = max(0, k * wob) * 12;
    union(ctx, [[k * 23, -8 - tap, 13, 8], [k * 23 - 10, -5 - tap, 6], [k * 23, -4 - tap, 6.5], [k * 23 + 10, -5 - tap, 6]], '#ff9a2e', 4);
  }

  ctx.save();
  ctx.translate(wob * 8, -6);
  ctx.rotate(wob * 0.2);
  ctx.translate(0, 6);

  // flippers
  for (const k of [-1, 1]) {
    ctx.save();
    ctx.translate(k * 43, -80);
    ctx.scale(k, 1);
    ctx.rotate(-0.12 - e * (1.15 + 0.5 * sin(p * PI * 8 + (k > 0 ? PI : 0))) + sin(t * 2.6) * 0.05);
    glossy(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(-6, -10);
      ctx.bezierCurveTo(18, -4, 27, 26, 20, 44);
      ctx.bezierCurveTo(10, 46, -4, 24, -8, 6);
      ctx.closePath();
    }, lin(ctx, 0, -10, 10, 44, '#5f58ad', '#352c70'), { d: 4, rim: 'rgba(190,190,255,0.5)' });
    ctx.restore();
  }

  const body = () => {
    ctx.beginPath();
    ctx.moveTo(0, -141);
    ctx.bezierCurveTo(36, -141, 48, -112, 49, -86);
    ctx.bezierCurveTo(60, -52, 56, -10, 0, -10);
    ctx.bezierCurveTo(-56, -10, -60, -52, -49, -86);
    ctx.bezierCurveTo(-48, -112, -36, -141, 0, -141);
    ctx.closePath();
  };
  glossy(ctx, body, ball(ctx, -5, -88, 80, '#8f8ae0', '#473f94', '#2d255f'), { d: 7, rim: 'rgba(200,200,255,0.5)' });
  noodle(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-1, -138);
    ctx.quadraticCurveTo(-4, -153, 9, -151);
  }, 4, '#473f94', 2.6);

  // white face and jiggly belly
  union(ctx, [[-15, -105, 23, 23], [15, -105, 23, 23], [0, -91, 30, 22]], '#ffffff', 0);
  const jig = e * sin(p * PI * 16) * 0.12;
  const belly = () => ellipse(ctx, wob * 5, -46, 38 * (1 + jig), 35 * (1 - jig));
  belly();
  ctx.fillStyle = ball(ctx, 0, -52, 48, '#ffffff', '#fdfaff', '#cfc6ee');
  ctx.fill();
  if (e > 0.1) {
    // belly button!
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(wob * 12, -36, 4, 0.1 * PI, 0.9 * PI);
    ctx.stroke();
  }
  shine(ctx, -26, -128, 11, 6, -0.6, 0.45);

  // scarf
  const scarf = () => {
    ctx.beginPath();
    ctx.moveTo(-46, -83);
    ctx.quadraticCurveTo(0, -65, 46, -83);
    ctx.lineTo(50, -70);
    ctx.quadraticCurveTo(0, -46, -50, -70);
    ctx.closePath();
  };
  const tailPiece = () => roundRect(ctx, 16, -66, 19, 34, [3, 3, 8, 8]);
  for (const shape of [tailPiece, scarf]) {
    shape();
    ctx.fillStyle = '#ff5f93';
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#8ff0e0';
    if (shape === scarf) {
      for (let x = -46; x < 50; x += 22) {
        ctx.beginPath();
        ctx.moveTo(x, -90);
        ctx.lineTo(x + 10, -90);
        ctx.lineTo(x + 6, -40);
        ctx.lineTo(x - 4, -40);
        ctx.fill();
      }
    } else {
      ctx.fillRect(10, -52, 30, 8);
    }
    ctx.restore();
    shape();
    fillStroke(ctx, null, 4);
  }

  cheeks(ctx, s, 0, -94, 30, 12);
  peep(ctx, s, -15, -108, 10.5, -1, true);
  peep(ctx, s, 15, -108, 10.5, 1, true);
  // beak
  const open = max(s.mouth, s.mood === 'laugh' || s.mood === 'surprised' ? 0.7 : 0, e * 0.5);
  if (open > 0.05) {
    ctx.beginPath();
    ctx.moveTo(-11, -94);
    ctx.quadraticCurveTo(0, -77 + open * 14, 11, -94);
    ctx.closePath();
    fillStroke(ctx, '#8a2450', 3.5);
  }
  ctx.beginPath();
  ctx.moveTo(-13, -95);
  ctx.quadraticCurveTo(0, -105, 13, -95);
  ctx.quadraticCurveTo(4, -85 - open * 3, 0, -85 - open * 3);
  ctx.quadraticCurveTo(-4, -85 - open * 3, -13, -95);
  ctx.closePath();
  fillStroke(ctx, lin(ctx, 0, -104, 0, -84, '#ffd45e', '#ff8d22'), 3.5);
  ctx.restore();
  moodFx(ctx, s, wob * 26, -100, 56);
});

// ---------------------------------------------------------------- gummy bear

const BEAR = [
  [-33, -140, 17], [33, -140, 17], [0, -111, 43, 37], [0, -56, 39, 40],
  [-40, -65, 15, 24, 0.75], [40, -65, 15, 24, -0.75], [-25, -19, 20, 19], [25, -19, 20, 19],
];

const bear = friend(135, 160, (ctx, s) => {
  const { e, p, t } = s;
  // jelly jiggle
  const jig = sin(p * PI * 11) * e;
  const jig2 = sin(p * PI * 15 + 1) * e;
  ctx.transform(1 + jig2 * 0.11, 0, -jig * 0.24 + sin(t * 2.1) * 0.012, 1 - jig2 * 0.1, 0, 0);

  const gum = ctx.createRadialGradient(0, -68, 6, 0, -80, 92);
  gum.addColorStop(0, '#ffb26e');
  gum.addColorStop(0.45, '#ff5a78');
  gum.addColorStop(1, '#d61f6e');
  const path = union(ctx, BEAR, gum, LW);

  ctx.save();
  path();
  ctx.clip();
  // light glowing through the candy
  const glow = (x, y, r, c) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, c);
    g.addColorStop(1, 'rgba(255,220,160,0)');
    ctx.fillStyle = g;
    circle(ctx, x, y, r);
    ctx.fill();
  };
  glow(8 + jig * 10, -38, 34, 'rgba(255,224,140,0.8)');
  glow(0, -92, 24, 'rgba(255,210,170,0.45)');
  // molded ridges
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(160,0,80,0.35)';
  ctx.lineWidth = 4;
  for (const k of [-1, 1]) {
    ellipse(ctx, k * 40, -65, 15, 24, -k * 0.75);
    ctx.stroke();
    ellipse(ctx, k * 25, -19, 20, 19);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, -111, 40, PI * 0.18, PI * 0.82);
  ctx.stroke();
  // pale rim of light along the bottom
  ctx.strokeStyle = 'rgba(255,190,210,0.6)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(0, -60, 33, 34, 0, PI * 0.15, PI * 0.42);
  ctx.stroke();
  for (const [x, y, r] of [[-14, -46, 2.6], [17, -58, 1.8], [-4, -26, 1.6], [28, -106, 1.8]]) {
    circle(ctx, x + jig * 3, y - jig2 * 3, r);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fill();
  }
  ctx.restore();

  // glossy highlights
  for (const k of [-1, 1]) {
    ellipse(ctx, k * 33, -140, 8, 8);
    ctx.fillStyle = 'rgba(170,0,90,0.35)';
    ctx.fill();
    shine(ctx, k * 33 - 7, -148, 5, 3, -0.6, 0.85);
    shine(ctx, k * 25 - 8, -27, 6, 3.5, -0.6, 0.6);
  }
  shine(ctx, -24, -133, 12, 6.5, -0.55, 0.85);
  shine(ctx, -37, -117, 3.5, 4.5, 0.2, 0.75);
  shine(ctx, -45, -73, 5, 9, 0.75, 0.6);
  shine(ctx, -24, -73, 5, 11, 0.35, 0.45);

  // face
  ellipse(ctx, 0, -95, 21, 15);
  ctx.fillStyle = 'rgba(255,205,190,0.75)';
  ctx.fill();
  cheeks(ctx, s, 0, -100, 30, 12);
  peep(ctx, s, -17, -116, 11, -1);
  peep(ctx, s, 17, -116, 11, 1);
  ellipse(ctx, 0, -101, 7, 5);
  ctx.fillStyle = '#8c1d5c';
  ctx.fill();
  shine(ctx, -2, -103, 2.5, 1.5, 0, 0.8);
  mouth(ctx, 0, -89, 10, { open: max(s.mouth, e * 0.7), mood: s.mood });

  if (e > 0.3) {
    for (const k of [-1, 1]) {
      for (const [y, r] of [[-105, 15], [-45, 13]]) {
        noodle(ctx, () => {
          ctx.beginPath();
          ctx.arc(k * (56 + abs(jig) * 6), y, r, k > 0 ? -0.6 : PI - 0.6, k > 0 ? 0.6 : PI + 0.6);
        }, 3.5, '#ff8fc0', 2);
      }
    }
  }
  moodFx(ctx, s, 0, -112, 58);
});

export const FRIENDS = {
  frog, duck, pig, elephant, babycorn, octopus, whale, fish,
  crab, sheep, dragon, bird, alien, mooncat, penguin, bear,
};

// Anchor points in local coordinates: hatY is where a hat rests (top of the
// head), eyeY is the eye line (for glasses).
const ANCHORS = {
  frog: [-124, -100], duck: [-130, -104], pig: [-123, -99], elephant: [-140, -108],
  babycorn: [-124, -88], octopus: [-133, -84], whale: [-113, -72], fish: [-102, -69],
  crab: [-112, -94], sheep: [-114, -75], dragon: [-142, -117], bird: [-97, -71],
  alien: [-128, -96], mooncat: [-156, -103], penguin: [-138, -108], bear: [-146, -116],
};
for (const id in ANCHORS) [FRIENDS[id].hatY, FRIENDS[id].eyeY] = ANCHORS[id];
