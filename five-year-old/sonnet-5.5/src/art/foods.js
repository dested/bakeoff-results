// Food icons. Each is centred on 0,0 and fits a circle of radius ~50.

import { INK, RAINBOW, ellipse, circle, roundRect, fillStroke, lin, ball, shine, star } from './common.js';

const TAU = Math.PI * 2;
const PI = Math.PI;
const LW = 4.5;
const { sin, cos } = Math;

function shape(ctx, path, fill, lw = LW) {
  path();
  fillStroke(ctx, fill, lw);
}

function leaf(ctx, x, y, len, wide, rot, fill = '#5fd35a') {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.45, -wide, len, 0);
  ctx.quadraticCurveTo(len * 0.45, wide, 0, 0);
  ctx.closePath();
  fillStroke(ctx, fill, 3.5);
  ctx.beginPath();
  ctx.moveTo(len * 0.12, 0);
  ctx.lineTo(len * 0.7, 0);
  ctx.strokeStyle = 'rgba(30,110,50,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function thick(ctx, path, w, color, lw = 3.5) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  path();
  ctx.strokeStyle = INK;
  ctx.lineWidth = w + lw * 2;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
}

function sprinkles(ctx, list, w = 4) {
  ctx.lineCap = 'round';
  ctx.lineWidth = w;
  list.forEach(([x, y, a], i) => {
    ctx.strokeStyle = ['#ffd83d', '#43c6f5', '#ffffff', '#63dd78', '#c271ff'][i % 5];
    ctx.beginPath();
    ctx.moveTo(x - cos(a) * 3.5, y - sin(a) * 3.5);
    ctx.lineTo(x + cos(a) * 3.5, y + sin(a) * 3.5);
    ctx.stroke();
  });
}

function cherry(ctx, x, y, r) {
  thick(ctx, () => { ctx.beginPath(); ctx.moveTo(x, y - r * 0.5); ctx.quadraticCurveTo(x + r * 0.2, y - r * 2, x + r * 1.3, y - r * 2.1); }, 2.5, '#4fae48', 2);
  circle(ctx, x, y, r);
  fillStroke(ctx, ball(ctx, x, y, r, '#ffb3c0', '#ff3b62', '#c4124a'), 3.5);
  shine(ctx, x - r * 0.35, y - r * 0.4, r * 0.3, r * 0.2, -0.6, 0.9);
}

function strawberry(ctx) {
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(0, 47);
    ctx.bezierCurveTo(-24, 40, -48, 6, -41, -16);
    ctx.bezierCurveTo(-34, -36, -12, -30, 0, -24);
    ctx.bezierCurveTo(12, -30, 34, -36, 41, -16);
    ctx.bezierCurveTo(48, 6, 24, 40, 0, 47);
    ctx.closePath();
  };
  shape(ctx, body, ball(ctx, 0, 0, 52, '#ff9aa6', '#ff3455', '#c70f45'));
  for (const [x, y] of [[-24, -10], [-6, -6], [14, -10], [29, -4], [-30, 7], [-15, 12], [4, 10], [21, 13], [-6, 27], [11, 30], [1, -18]]) {
    ellipse(ctx, x, y, 2.6, 3.8, x * 0.012);
    ctx.fillStyle = '#ffe36a';
    ctx.fill();
  }
  shine(ctx, -26, -18, 10, 6, -0.6, 0.7);
  thick(ctx, () => { ctx.beginPath(); ctx.moveTo(0, -30); ctx.quadraticCurveTo(0, -44, 8, -48); }, 6, '#4fae48');
  ctx.save();
  ctx.translate(0, -27);
  for (const [a, l] of [[PI + 0.1, 28], [-0.1, 28], [PI - 0.75, 23], [0.75, 23], [PI / 2, 19]]) leaf(ctx, 0, 0, l, 11, a);
  ctx.restore();
}

function beans(ctx) {
  // a heap of big kidney-shaped beans
  const bean = ([x, y, rot, mid, light]) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(-19, 0);
    ctx.bezierCurveTo(-20, -11, -10, -12, -4, -8);
    ctx.quadraticCurveTo(0, -5.5, 4, -8);
    ctx.bezierCurveTo(10, -12, 20, -11, 19, 0);
    ctx.bezierCurveTo(18, 13, -18, 13, -19, 0);
    ctx.closePath();
    fillStroke(ctx, ball(ctx, 0, 0, 21, light, mid, '#7a2230'), 4);
    shine(ctx, -10, -3, 6, 2.8, -0.35, 0.9);
    ctx.beginPath();
    ctx.moveTo(-5, -3);
    ctx.quadraticCurveTo(0, 0.5, 5, -3);
    ctx.strokeStyle = 'rgba(255,240,225,0.85)';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.restore();
  };
  const red = ['#c23f3c', '#ff9a86'];
  const orange = ['#ee7d32', '#ffcb8c'];
  [
    [-19, -22, -0.75, ...red], [12, -31, 0.3, ...orange], [31, -9, 1.0, ...red],
    [-32, -3, -1.15, ...orange], [0, -11, -0.15, ...red], [-15, 5, 0.3, ...orange], [17, 3, -0.35, ...orange],
  ].forEach(bean);
  const bowl = () => {
    ctx.beginPath();
    ctx.moveTo(-47, 6);
    ctx.quadraticCurveTo(0, 22, 47, 6);
    ctx.bezierCurveTo(45, 32, 28, 42, 18, 43);
    ctx.lineTo(15, 48);
    ctx.quadraticCurveTo(0, 52, -15, 48);
    ctx.lineTo(-18, 43);
    ctx.bezierCurveTo(-28, 42, -45, 32, -47, 6);
    ctx.closePath();
  };
  shape(ctx, bowl, lin(ctx, -40, 5, 40, 45, '#9fe4ff', '#43b3f0', '#2f78d0'));
  thick(ctx, () => { ctx.beginPath(); ctx.moveTo(-46, 7); ctx.quadraticCurveTo(0, 23, 46, 7); }, 5, '#d6f4ff', 3);
  ctx.fillStyle = '#ffffff';
  for (const [x, y, r] of [[-26, 27, 5], [-4, 33, 5.5], [15, 24, 4]]) {
    circle(ctx, x, y, r);
    ctx.fill();
  }
  // one that jumped out, so the bean shape is easy to read
  bean([25, 36, -0.55, ...red]);
}

function cupcake(ctx) {
  ctx.translate(0, 3.5);
  ctx.scale(0.92, 0.92);
  const liner = () => {
    ctx.beginPath();
    ctx.moveTo(-34, 8);
    ctx.lineTo(34, 8);
    ctx.lineTo(25, 46);
    ctx.quadraticCurveTo(0, 51, -25, 46);
    ctx.closePath();
  };
  shape(ctx, liner, lin(ctx, -34, 0, 34, 0, '#8ce8f5', '#4cc3ea', '#2f98cf'));
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const k of [-2, -1, 0, 1, 2]) {
    ctx.beginPath();
    ctx.moveTo(k * 13, 13);
    ctx.lineTo(k * 10, 43);
    ctx.stroke();
  }
  const g = lin(ctx, -20, -40, 20, 14, '#ffd6ea', '#ff86bd', '#f0539c');
  const swirl = (y, rx, ry) => shape(ctx, () => ellipse(ctx, 0, y, rx, ry), g);
  swirl(5, 42, 14);
  swirl(-8, 33, 13);
  swirl(-20, 22, 12);
  shape(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-12, -26);
    ctx.quadraticCurveTo(-6, -40, 8, -39);
    ctx.quadraticCurveTo(16, -30, 11, -26);
    ctx.closePath();
  }, g);
  shine(ctx, -24, 0, 8, 4, -0.4, 0.75);
  shine(ctx, -18, -13, 6, 3.5, -0.4, 0.75);
  sprinkles(ctx, [[-28, 8, 0.6], [-4, 9, -0.5], [20, 6, 0.9], [34, 7, -0.3], [-10, -8, 2], [15, -10, 0.2], [2, -20, -0.9]]);
  cherry(ctx, 2, -40, 9);
}

function apple(ctx) {
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.bezierCurveTo(16, -36, 46, -28, 46, 3);
    ctx.bezierCurveTo(46, 30, 26, 49, 13, 46);
    ctx.quadraticCurveTo(0, 41, -13, 46);
    ctx.bezierCurveTo(-26, 49, -46, 30, -46, 3);
    ctx.bezierCurveTo(-46, -28, -16, -36, 0, -22);
    ctx.closePath();
  };
  shape(ctx, body, ball(ctx, 0, 6, 54, '#ffb0a0', '#ff3f49', '#bd1240'));
  shine(ctx, -27, -9, 9, 14, 0.55, 0.65);
  shine(ctx, -34, 12, 3.5, 4, 0, 0.6);
  thick(ctx, () => { ctx.beginPath(); ctx.moveTo(0, -21); ctx.quadraticCurveTo(-1, -38, -8, -47); }, 6, '#9a5a34');
  leaf(ctx, 2, -32, 36, 17, -0.38);
}

function blueberry(ctx) {
  leaf(ctx, -8, -28, 38, 17, PI + 0.5);
  leaf(ctx, 2, -30, 34, 15, -0.45);
  thick(ctx, () => { ctx.beginPath(); ctx.moveTo(-3, -18); ctx.quadraticCurveTo(-3, -36, 6, -46); }, 4, '#8a5a3a', 3);
  const berry = (x, y, r) => {
    circle(ctx, x, y, r);
    fillStroke(ctx, ball(ctx, x, y, r, '#c4d4ff', '#5a6ee8', '#2e2f8c'), LW);
    star(ctx, x + r * 0.18, y + r * 0.12, r * 0.3, 5, 0.5);
    fillStroke(ctx, '#2c2468', 2);
    shine(ctx, x - r * 0.4, y - r * 0.45, r * 0.28, r * 0.18, -0.6, 0.85);
  };
  berry(-17, -8, 21);
  berry(18, -10, 20);
  berry(-27, 21, 19);
  berry(27, 19, 19);
  berry(1, 23, 23);
}

function chili(ctx) {
  // little flames: it's HOT
  const flame = (x, y, s, rot) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(s, s);
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.bezierCurveTo(4, -8, 14, -6, 11, 5);
    ctx.bezierCurveTo(8, 15, -10, 15, -11, 4);
    ctx.bezierCurveTo(-12, -4, -7, -5, -6, -11);
    ctx.quadraticCurveTo(-1, -8, 0, -18);
    ctx.closePath();
    fillStroke(ctx, '#ff9a2e', 3);
    ellipse(ctx, 0, 5, 5, 7);
    ctx.fillStyle = '#ffe24d';
    ctx.fill();
    ctx.restore();
  };
  flame(-30, -26, 1.1, -0.5);
  flame(-6, -34, 0.85, 0.15);
  flame(34, 27, 0.9, 0.5);
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(13, -28);
    ctx.bezierCurveTo(36, -30, 42, -10, 35, 6);
    ctx.bezierCurveTo(22, 36, -12, 52, -46, 40);
    ctx.bezierCurveTo(-30, 36, -13, 28, -5, 12);
    ctx.bezierCurveTo(3, -4, -6, -22, 13, -28);
    ctx.closePath();
  };
  shape(ctx, body, lin(ctx, -10, -25, 25, 30, '#ff8a6a', '#f4202f', '#b50a3c'));
  thick(ctx, () => { ctx.beginPath(); ctx.moveTo(24, -28); ctx.quadraticCurveTo(24, -44, 38, -46); }, 6, '#4fae48');
  shape(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(6, -23);
    ctx.quadraticCurveTo(14, -38, 28, -33);
    ctx.quadraticCurveTo(38, -30, 39, -18);
    ctx.quadraticCurveTo(30, -23, 27, -17);
    ctx.quadraticCurveTo(22, -26, 16, -19);
    ctx.quadraticCurveTo(14, -24, 6, -23);
    ctx.closePath();
  }, '#5fd35a', 3.5);
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(29, -9);
  ctx.bezierCurveTo(28, 8, 14, 24, -4, 33);
  ctx.stroke();
}

function icecream(ctx) {
  const cone = () => {
    ctx.beginPath();
    ctx.moveTo(-26, 4);
    ctx.lineTo(26, 4);
    ctx.lineTo(4, 49);
    ctx.quadraticCurveTo(0, 53, -4, 49);
    ctx.closePath();
  };
  cone();
  ctx.fillStyle = lin(ctx, -26, 0, 26, 0, '#ffd88a', '#f7ab45', '#d97e24');
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = '#b86418';
  ctx.lineWidth = 2.8;
  for (let i = -60; i <= 60; i += 13) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 50, 55);
    ctx.moveTo(i, 0);
    ctx.lineTo(i - 50, 55);
    ctx.stroke();
  }
  ctx.restore();
  shape(ctx, cone, null);
  const scoop = (x, y, r, a, b, c) => {
    shape(ctx, () => {
      ctx.beginPath();
      ctx.arc(x, y, r, PI * 0.86, PI * 2.14);
      const px = x + cos(PI * 0.14) * r, py = y + sin(PI * 0.14) * r;
      const qx = x + cos(PI * 0.86) * r;
      const n = 4, step = (px - qx) / n;
      for (let i = 0; i < n; i++) ctx.quadraticCurveTo(px - step * (i + 0.5), py + 11, px - step * (i + 1), py);
      ctx.closePath();
    }, ball(ctx, x, y, r, a, b, c));
    shine(ctx, x - r * 0.45, y - r * 0.45, r * 0.25, r * 0.17, -0.6, 0.8);
  };
  scoop(0, -3, 28, '#e2fff0', '#7fe8c0', '#38bd98');
  scoop(0, -26, 22, '#ffe0ee', '#ff8cc0', '#ee4f98');
  sprinkles(ctx, [[-8, -30, 0.7], [8, -34, -0.6], [3, -20, 2.2], [13, -24, 0.3], [-14, -18, -0.2]], 3.5);
  ctx.fillStyle = '#7a3b3b';
  for (const [x, y] of [[-14, -1], [8, 3], [18, -6], [-3, -5]]) {
    circle(ctx, x, y, 2.6);
    ctx.fill();
  }
}

function broccoli(ctx) {
  shape(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-15, 2);
    ctx.quadraticCurveTo(-11, 26, -16, 42);
    ctx.quadraticCurveTo(0, 53, 16, 42);
    ctx.quadraticCurveTo(11, 26, 15, 2);
    ctx.closePath();
  }, lin(ctx, -16, 0, 16, 0, '#d8f59a', '#a8dc62', '#74b844'));
  thick(ctx, () => { ctx.beginPath(); ctx.moveTo(-9, 20); ctx.quadraticCurveTo(-18, 14, -24, 8); }, 9, '#a8dc62', 4);
  thick(ctx, () => { ctx.beginPath(); ctx.moveTo(9, 22); ctx.quadraticCurveTo(18, 15, 24, 8); }, 9, '#a8dc62', 4);
  const F = [[-30, -2, 17], [30, -2, 17], [-19, -22, 19], [20, -22, 19], [0, -31, 19], [-10, -3, 17], [12, -3, 17]];
  ctx.beginPath();
  for (const [x, y, r] of F) {
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, TAU);
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = LW * 2;
  ctx.stroke();
  for (const [x, y, r] of F) {
    circle(ctx, x, y, r);
    ctx.fillStyle = ball(ctx, x, y, r, '#a5ee6c', '#48bf4c', '#268c48');
    ctx.fill();
  }
  for (const [x, y] of [[-35, -6], [-22, -28], [-8, -36], [6, -28], [22, -30], [31, -8], [-12, -10], [10, -8], [-16, -20], [14, -20], [0, -18]]) {
    circle(ctx, x, y, 2.8);
    ctx.fillStyle = 'rgba(215,255,160,0.85)';
    ctx.fill();
  }
}

function popcorn(ctx) {
  const corn = (x, y, r) => {
    const parts = [[-0.5, 0, 0.65], [0.45, -0.15, 0.7], [0, -0.45, 0.65], [0.05, 0.3, 0.7]];
    ctx.beginPath();
    for (const [a, b, c] of parts) {
      ctx.moveTo(x + a * r + c * r, y + b * r);
      ctx.arc(x + a * r, y + b * r, c * r, 0, TAU);
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.fillStyle = ball(ctx, x, y, r * 1.2, '#ffffff', '#fff3c4', '#ffd069');
    ctx.fill();
    circle(ctx, x + r * 0.05, y + r * 0.05, r * 0.2);
    ctx.fillStyle = '#f5b33a';
    ctx.fill();
  };
  [[-18, -26, 12], [3, -35, 13], [22, -25, 12], [-30, -11, 11], [-8, -17, 13], [13, -15, 12], [32, -10, 11]].forEach(([x, y, r]) => corn(x, y, r));
  const tub = () => {
    ctx.beginPath();
    ctx.moveTo(-37, -8);
    ctx.quadraticCurveTo(0, 1, 37, -8);
    ctx.lineTo(27, 45);
    ctx.quadraticCurveTo(0, 52, -27, 45);
    ctx.closePath();
  };
  tub();
  ctx.fillStyle = '#fff8fa';
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#ff3f5e';
  for (const k of [-2, 0, 2]) {
    ctx.beginPath();
    ctx.moveTo(k * 15 - 8, -12);
    ctx.lineTo(k * 15 + 8, -12);
    ctx.lineTo(k * 11 + 6, 55);
    ctx.lineTo(k * 11 - 6, 55);
    ctx.fill();
  }
  ctx.fillStyle = lin(ctx, -37, 0, 37, 0, 'rgba(255,255,255,0.2)', 'rgba(255,255,255,0)', 'rgba(110,0,90,0.28)');
  ctx.fillRect(-40, -12, 80, 66);
  ctx.restore();
  shape(ctx, tub, null);
  thick(ctx, () => { ctx.beginPath(); ctx.moveTo(-37, -8); ctx.quadraticCurveTo(0, 1, 37, -8); }, 5, '#ffd0d8', 2.5);
  corn(-22, -7, 8);
  corn(20, -6, 8.5);
}

function donut(ctx) {
  // ring shapes use the even-odd rule so the hole is really see-through
  const hole = () => {
    ctx.moveTo(13, 0);
    ctx.ellipse(0, 0, 13, 11, 0, 0, TAU);
  };
  ctx.beginPath();
  ctx.ellipse(0, 3, 46, 42, 0, 0, TAU);
  hole();
  ctx.fillStyle = ball(ctx, 0, 0, 52, '#ffdc98', '#eca448', '#b96a26');
  ctx.fill('evenodd');
  fillStroke(ctx, null, LW);
  // wavy icing
  ctx.beginPath();
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * TAU;
    const r = 37 + sin(a * 7) * 3.6 + (sin(a) > 0 ? sin(a * 3) * 1.5 : 0);
    const x = cos(a) * r, y = sin(a) * r * 0.9 - 1;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.closePath();
  ctx.moveTo(18, -1);
  ctx.ellipse(0, -1, 18, 15, 0, 0, TAU);
  ctx.fillStyle = ball(ctx, 0, -5, 48, '#ffc6e4', '#ff73b8', '#e8428f');
  ctx.fill('evenodd');
  fillStroke(ctx, null, 3);
  // dough just inside the hole
  ctx.beginPath();
  ctx.ellipse(0, 0, 13, 11, 0, 0, TAU);
  fillStroke(ctx, null, 3.5);
  shine(ctx, -22, -21, 11, 5.5, -0.6, 0.75);
  sprinkles(ctx, [[-27, -6, 1.2], [-12, -24, 0.2], [8, -26, -0.8], [25, -14, 0.9], [29, 8, -0.3], [15, 23, 0.7], [-7, 26, -1], [-25, 14, 0.3], [-19, -16, 2.4], [20, -2, 2]], 4.5);
}

function banana(ctx) {
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(24, -34);
    ctx.quadraticCurveTo(52, 2, 24, 29);
    ctx.quadraticCurveTo(-5, 54, -42, 31);
    ctx.quadraticCurveTo(-49, 25, -40, 22);
    ctx.quadraticCurveTo(-12, 22, 3, 7);
    ctx.quadraticCurveTo(16, -8, 13, -32);
    ctx.closePath();
  };
  shape(ctx, body, lin(ctx, -10, -10, 22, 40, '#fff48a', '#ffdb2e', '#f2a814'));
  thick(ctx, () => { ctx.beginPath(); ctx.moveTo(19, -34); ctx.lineTo(16, -46); }, 9, '#b9c93a', 4);
  circle(ctx, -42, 27, 5);
  fillStroke(ctx, '#8a5a2a', 3);
  ctx.strokeStyle = 'rgba(200,130,10,0.55)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(24, -27);
  ctx.bezierCurveTo(36, 12, 4, 37, -36, 27);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(32, -16);
  ctx.quadraticCurveTo(39, 0, 31, 13);
  ctx.stroke();
}

function lemon(ctx) {
  ctx.save();
  ctx.translate(6, -10);
  ctx.rotate(-0.3);
  shape(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-44, 3);
    ctx.quadraticCurveTo(-38, -3, -33, -8);
    ctx.bezierCurveTo(-18, -36, 20, -36, 34, -9);
    ctx.quadraticCurveTo(38, -4, 45, -2);
    ctx.quadraticCurveTo(46, 7, 36, 8);
    ctx.bezierCurveTo(22, 36, -20, 36, -34, 11);
    ctx.quadraticCurveTo(-44, 12, -44, 3);
    ctx.closePath();
  }, ball(ctx, 0, 0, 46, '#fffbb0', '#ffe12e', '#eaa90e'));
  shine(ctx, -14, -16, 12, 6, -0.4, 0.8);
  ctx.fillStyle = 'rgba(210,150,0,0.4)';
  for (const [x, y] of [[14, -12], [22, -3], [8, -2], [18, 8], [-20, -2]]) {
    circle(ctx, x, y, 1.6);
    ctx.fill();
  }
  ctx.restore();
  leaf(ctx, 16, -33, 30, 14, -0.3);
  // a juicy slice in front
  shape(ctx, () => circle(ctx, 16, 22, 26), '#ffd61f');
  circle(ctx, 16, 22, 21);
  ctx.fillStyle = '#fffbe0';
  ctx.fill();
  for (let i = 0; i < 7; i++) {
    const a = (i * TAU) / 7;
    ctx.beginPath();
    ctx.moveTo(16 + cos(a + PI / 7) * 4, 22 + sin(a + PI / 7) * 4);
    ctx.arc(16, 22, 17.5, a + 0.09, a + TAU / 7 - 0.09);
    ctx.closePath();
    ctx.fillStyle = '#ffe550';
    ctx.fill();
  }
  shine(ctx, 8, 13, 6, 3.5, -0.6, 0.9);
}

function sock(ctx) {
  for (const [x, y, k] of [[-33, -4, 1], [24, -20, -1], [39, 0, 1]]) {
    thick(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x - 10 * k, y - 9, x + 10 * k, y - 18, x, y - 28);
    }, 4.5, '#a6e83c', 2.5);
  }
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(-19, -40);
    ctx.lineTo(15, -40);
    ctx.lineTo(16, -2);
    ctx.bezierCurveTo(18, 6, 34, 10, 40, 18);
    ctx.bezierCurveTo(50, 32, 36, 46, 20, 42);
    ctx.bezierCurveTo(4, 37, -12, 30, -18, 18);
    ctx.bezierCurveTo(-22, 8, -18, 0, -19, -8);
    ctx.closePath();
  };
  body();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.save();
  ctx.clip();
  ['#ff5a7e', '#43c6f5', '#ffd83d', '#c271ff'].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(-35, -29 + i * 19, 90, 10);
  });
  ctx.fillStyle = '#63dd78';
  circle(ctx, 45, 33, 18);
  ctx.fill();
  circle(ctx, -23, 15, 14);
  ctx.fill();
  ctx.fillStyle = lin(ctx, -20, 0, 45, 30, 'rgba(255,255,255,0.15)', 'rgba(255,255,255,0)', 'rgba(90,20,110,0.25)');
  ctx.fillRect(-30, -45, 90, 100);
  ctx.restore();
  shape(ctx, body, null);
  // ribbed cuff
  shape(ctx, () => roundRect(ctx, -23, -48, 42, 14, 6), '#ff8fb4', 4);
  ctx.strokeStyle = '#d94f83';
  ctx.lineWidth = 2.5;
  for (let x = -14; x <= 12; x += 8.5) {
    ctx.beginPath();
    ctx.moveTo(x, -45);
    ctx.lineTo(x, -37);
    ctx.stroke();
  }
  // toe poking through a hole
  circle(ctx, 30, 28, 8.5);
  fillStroke(ctx, '#ffc9a8', 3);
  ellipse(ctx, 32, 26, 3.5, 4, 0.6);
  fillStroke(ctx, '#ffe4d4', 1.8);
}

function rainbowcake(ctx) {
  // side of the slice
  const side = () => {
    ctx.beginPath();
    ctx.moveTo(-42, -12);
    ctx.lineTo(16, -5);
    ctx.lineTo(16, 45);
    ctx.lineTo(-42, 34);
    ctx.closePath();
  };
  side();
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.save();
  ctx.clip();
  const cols = [0, 1, 2, 3, 4, 6];
  cols.forEach((c, i) => {
    const y0 = -12 + i * 7.8, y1 = -5 + i * 8.5;
    ctx.beginPath();
    ctx.moveTo(-44, y0);
    ctx.lineTo(18, y1);
    ctx.lineTo(18, y1 + 8.9);
    ctx.lineTo(-44, y0 + 8.2);
    ctx.fillStyle = RAINBOW[c];
    ctx.fill();
  });
  ctx.restore();
  shape(ctx, side, null);
  // frosted back
  shape(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(16, -5);
    ctx.lineTo(43, -27);
    ctx.lineTo(43, 20);
    ctx.lineTo(16, 45);
    ctx.closePath();
  }, lin(ctx, 16, 0, 43, 0, '#ffd8ee', '#ff9dcc'));
  const top = () => {
    ctx.beginPath();
    ctx.moveTo(-42, -12);
    ctx.lineTo(16, -34);
    ctx.lineTo(43, -27);
    ctx.lineTo(43, -18);
    ctx.quadraticCurveTo(38, -10, 33, -15);
    ctx.quadraticCurveTo(28, -2, 22, -5);
    ctx.quadraticCurveTo(18, 6, 12, 0);
    ctx.quadraticCurveTo(6, -1, 6, -6);
    ctx.quadraticCurveTo(-1, 2, -7, -8);
    ctx.quadraticCurveTo(-18, -4, -21, -10);
    ctx.quadraticCurveTo(-32, -4, -42, -12);
    ctx.closePath();
  };
  shape(ctx, top, lin(ctx, 0, -34, 0, 0, '#ffffff', '#ffe6f4'), 4);
  sprinkles(ctx, [[-22, -15, 0.3], [-4, -22, -0.7], [32, -24, 0.8], [2, -11, 1.4], [24, -13, 2.3]], 3.5);
  cherry(ctx, 16, -32, 10);
}

function cheese(ctx) {
  const front = () => {
    ctx.beginPath();
    ctx.moveTo(-45, -2);
    ctx.lineTo(27, -2);
    ctx.lineTo(27, 37);
    ctx.quadraticCurveTo(27, 41, 22, 41);
    ctx.lineTo(-41, 36);
    ctx.quadraticCurveTo(-45, 35, -45, 31);
    ctx.closePath();
  };
  const side = () => {
    ctx.beginPath();
    ctx.moveTo(27, -2);
    ctx.lineTo(46, -20);
    ctx.lineTo(46, 17);
    ctx.lineTo(27, 41);
    ctx.closePath();
  };
  const top = () => {
    ctx.beginPath();
    ctx.moveTo(-45, -2);
    ctx.quadraticCurveTo(-10, -36, 14, -38);
    ctx.quadraticCurveTo(34, -35, 46, -20);
    ctx.lineTo(27, -2);
    ctx.closePath();
  };
  shape(ctx, top, lin(ctx, -30, -38, 20, 0, '#fff6a8', '#ffe45a'));
  shape(ctx, side, lin(ctx, 27, 0, 46, 0, '#f5ae20', '#e8951a'));
  shape(ctx, front, lin(ctx, 0, -2, 0, 42, '#ffdf4a', '#ffbf2a'));
  const hole = (x, y, rx, ry, rot = 0) => {
    ellipse(ctx, x, y, rx, ry, rot);
    fillStroke(ctx, '#d88610', 3);
    ellipse(ctx, x + rx * 0.12, y + ry * 0.22, rx * 0.72, ry * 0.66, rot);
    ctx.fillStyle = '#f0a51e';
    ctx.fill();
  };
  hole(-28, 14, 8, 8);
  hole(-4, 27, 6, 5.5);
  hole(12, 10, 9, 9.5);
  hole(36, 9, 4.5, 8, 0.2);
  hole(-6, -16, 9, 5, -0.25);
  hole(20, -20, 6, 3.5, 0.2);
  shine(ctx, -35, 3, 6, 2.5, 0, 0.8);
}

function watermelon(ctx) {
  const cy = -16;
  const half = (r, fill, lw) => {
    ctx.beginPath();
    ctx.arc(0, cy, r, 0, PI);
    ctx.closePath();
    fillStroke(ctx, fill, lw);
  };
  ctx.save();
  ctx.rotate(-0.12);
  half(49, lin(ctx, 0, cy, 0, cy + 49, '#5fd35a', '#1f8f4a'), LW);
  half(41, '#eaffc8', 0);
  half(36, ball(ctx, 0, cy, 44, '#ff9a96', '#ff4363', '#e3194f'), 0);
  thick(ctx, () => { ctx.beginPath(); ctx.moveTo(-47, cy); ctx.lineTo(47, cy); }, 1, '#ff6a80', 1.8);
  for (const [x, y, a] of [[-20, -5, 0.5], [0, -2, 0], [20, -5, -0.5], [-11, 10, 0.25], [11, 10, -0.25]]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.bezierCurveTo(6, 2, 4, 6, 0, 6);
    ctx.bezierCurveTo(-4, 6, -6, 2, 0, -6);
    ctx.fillStyle = INK;
    ctx.fill();
    circle(ctx, -1.3, 1, 1.2);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.restore();
  }
  shine(ctx, -27, -8, 8, 3.5, 0.5, 0.7);
  ctx.restore();
}

// Each draw is wrapped so it never leaks canvas state.
const icon = (fn) => ({
  draw(ctx) {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    fn(ctx);
    ctx.restore();
  },
});

export const FOODS = {
  strawberry: icon(strawberry),
  beans: icon(beans),
  cupcake: icon(cupcake),
  apple: icon(apple),
  blueberry: icon(blueberry),
  chili: icon(chili),
  icecream: icon(icecream),
  broccoli: icon(broccoli),
  popcorn: icon(popcorn),
  donut: icon(donut),
  banana: icon(banana),
  lemon: icon(lemon),
  sock: icon(sock),
  rainbowcake: icon(rainbowcake),
  cheese: icon(cheese),
  watermelon: icon(watermelon),
};
