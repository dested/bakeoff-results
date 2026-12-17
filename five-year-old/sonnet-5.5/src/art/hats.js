// Hats. 0,0 is the top of the wearer's head; hats grow upward (-y).

import { INK, RAINBOW, ellipse, circle, roundRect, fillStroke, lin, ball, shine, star, heart } from './common.js';

const TAU = Math.PI * 2;
const PI = Math.PI;
const LW = 4.5;
const { sin, cos, abs } = Math;

function shape(ctx, path, fill, lw = LW) {
  path();
  fillStroke(ctx, fill, lw);
}

function gem(ctx, x, y, r, light, mid, dark) {
  circle(ctx, x, y, r);
  fillStroke(ctx, ball(ctx, x, y, r, light, mid, dark), 3);
  shine(ctx, x - r * 0.35, y - r * 0.4, r * 0.3, r * 0.2, -0.6, 0.95);
}

function twinkle(ctx, x, y, r) {
  star(ctx, x, y, r, 4, 0.3);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
}

function crown(ctx, t) {
  const gold = lin(ctx, -40, -60, 30, 10, '#fff7a8', '#ffd22e', '#f29a12');
  shape(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-52, -6);
    ctx.lineTo(-60, -58);
    ctx.quadraticCurveTo(-42, -34, -30, -32);
    ctx.quadraticCurveTo(-28, -50, -30, -66);
    ctx.quadraticCurveTo(-12, -42, 0, -40);
    ctx.quadraticCurveTo(-3, -58, 0, -78);
    ctx.quadraticCurveTo(3, -58, 0, -40);
    ctx.quadraticCurveTo(12, -42, 30, -66);
    ctx.quadraticCurveTo(28, -50, 30, -32);
    ctx.quadraticCurveTo(42, -34, 60, -58);
    ctx.lineTo(52, -6);
    ctx.closePath();
  }, gold);
  for (const [x, y] of [[-60, -60], [-30, -68], [0, -78], [30, -68], [60, -60]]) gem(ctx, x, y, 7.5, '#fffbd0', '#ffd83d', '#f0940f');
  shape(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-54, -14);
    ctx.quadraticCurveTo(0, -30, 54, -14);
    ctx.lineTo(53, 6);
    ctx.quadraticCurveTo(0, -10, -53, 6);
    ctx.closePath();
  }, lin(ctx, 0, -22, 0, 6, '#ffd83d', '#f5a51a'));
  gem(ctx, 0, -12, 9, '#ffd0ea', '#ff4f9d', '#c4125f');
  gem(ctx, -30, -10, 6.5, '#d0f4ff', '#43c6f5', '#1f6fc0');
  gem(ctx, 30, -10, 6.5, '#d8ffe0', '#4fd673', '#178a46');
  shine(ctx, -35, -28, 4, 9, 0.4, 0.8);
  twinkle(ctx, 40, -40, 6 + 3 * abs(sin(t * 3)));
}

function party(ctx, t) {
  const cone = () => {
    ctx.beginPath();
    ctx.moveTo(-44, -2);
    ctx.quadraticCurveTo(-20, -55, -3, -104);
    ctx.quadraticCurveTo(0, -109, 3, -104);
    ctx.quadraticCurveTo(20, -55, 44, -2);
    ctx.quadraticCurveTo(0, 14, -44, -2);
    ctx.closePath();
  };
  cone();
  ctx.fillStyle = '#43c6f5';
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = '#ffd83d';
  ctx.lineWidth = 13;
  for (const y of [-72, -40, -8]) {
    ctx.beginPath();
    ctx.moveTo(-60, y + 16);
    ctx.lineTo(60, y - 22);
    ctx.stroke();
  }
  ctx.fillStyle = '#ff5a9e';
  for (const [x, y] of [[-16, -30], [14, -52], [-3, -76], [24, -18], [-25, -6], [6, -6]]) {
    circle(ctx, x, y, 5);
    ctx.fill();
  }
  ctx.fillStyle = lin(ctx, -44, 0, 44, 0, 'rgba(255,255,255,0.35)', 'rgba(255,255,255,0)', 'rgba(70,0,110,0.3)');
  ctx.fillRect(-50, -115, 100, 130);
  ctx.restore();
  shape(ctx, cone, null);
  // frill
  ctx.beginPath();
  for (let i = -3; i <= 3; i++) {
    const x = i * 14.5, y = 5 - i * i * 0.9;
    ctx.moveTo(x + 9.5, y);
    ctx.arc(x, y, 9.5, 0, TAU);
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.fillStyle = '#ff77b4';
  ctx.fill();
  // pompom
  const wob = sin(t * 4) * 2;
  ctx.beginPath();
  for (let i = 0; i < 9; i++) {
    const a = (i * TAU) / 9;
    const x = wob + cos(a) * 11, y = -109 + sin(a) * 11;
    ctx.moveTo(x + 6.5, y);
    ctx.arc(x, y, 6.5, 0, TAU);
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.fillStyle = '#ff5a9e';
  ctx.fill();
  circle(ctx, wob, -109, 12);
  ctx.fill();
  shine(ctx, wob - 5, -115, 5, 3.5, -0.6, 0.8);
}

function pirate(ctx) {
  const hat = () => {
    ctx.beginPath();
    ctx.moveTo(-68, -12);
    ctx.quadraticCurveTo(-52, -18, -44, -34);
    ctx.bezierCurveTo(-40, -90, 40, -90, 44, -34);
    ctx.quadraticCurveTo(52, -18, 68, -12);
    ctx.quadraticCurveTo(46, 10, 30, 6);
    ctx.quadraticCurveTo(0, -4, -30, 6);
    ctx.quadraticCurveTo(-46, 10, -68, -12);
    ctx.closePath();
  };
  shape(ctx, hat, ball(ctx, 0, -40, 72, '#8b7ac0', '#46356e', '#261845'));
  ctx.beginPath();
  ctx.moveTo(-60, -11);
  ctx.quadraticCurveTo(-45, 4, -30, -1);
  ctx.quadraticCurveTo(0, -11, 30, -1);
  ctx.quadraticCurveTo(45, 4, 60, -11);
  ctx.strokeStyle = '#ffd23a';
  ctx.lineWidth = 5;
  ctx.stroke();
  // crossed bones and a smiley skull
  for (const k of [-1, 1]) {
    ctx.save();
    ctx.translate(0, -30);
    ctx.rotate(k * 0.5);
    ctx.beginPath();
    roundRect(ctx, -24, -3.5, 48, 7, 3.5);
    ctx.fillStyle = '#fff';
    ctx.fill();
    for (const x of [-24, 24]) {
      for (const y of [-4, 4]) {
        circle(ctx, x, y, 4.8);
        ctx.fill();
      }
    }
    ctx.restore();
  }
  shape(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-9, -31);
    ctx.bezierCurveTo(-28, -38, -22, -66, 0, -66);
    ctx.bezierCurveTo(22, -66, 28, -38, 9, -31);
    ctx.lineTo(9, -24);
    ctx.quadraticCurveTo(0, -20, -9, -24);
    ctx.closePath();
  }, '#fffaf2', 3);
  ctx.fillStyle = INK;
  for (const x of [-7.5, 7.5]) {
    circle(ctx, x, -47, 5.2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  for (const x of [-9, 6]) {
    circle(ctx, x, -49, 1.9);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,110,160,0.65)';
  for (const x of [-13, 13]) {
    ellipse(ctx, x, -39, 4, 2.6);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, -40, 5, 0.2 * PI, 0.8 * PI);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  shine(ctx, -28, -56, 5, 12, 0.6, 0.4);
}

function bow(ctx, t) {
  const flut = sin(t * 3) * 0.04;
  const pink = lin(ctx, 0, -62, 0, 6, '#ffa8d0', '#ff4f9d', '#dd2378');
  // ribbon tails
  for (const k of [-1, 1]) {
    shape(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(k * 4, -22);
      ctx.quadraticCurveTo(k * 36, -12, k * 45, 14);
      ctx.lineTo(k * 31, 9);
      ctx.lineTo(k * 24, 21);
      ctx.quadraticCurveTo(k * 16, -2, k * -4, -14);
      ctx.closePath();
    }, '#ee3589');
  }
  for (const k of [-1, 1]) {
    ctx.save();
    ctx.translate(0, -24);
    ctx.scale(k, 1);
    ctx.rotate(-0.08 + flut);
    const loop = () => {
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.bezierCurveTo(22, -40, 68, -46, 66, -10);
      ctx.bezierCurveTo(68, 24, 24, 22, 0, 8);
      ctx.closePath();
    };
    loop();
    ctx.fillStyle = pink;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [x, y] of [[26, -22], [48, -28], [58, -6], [40, -8], [52, 11], [28, 10]]) {
      circle(ctx, x, y, 4.5);
      ctx.fill();
    }
    ellipse(ctx, 12, 0, 22, 7);
    ctx.fillStyle = 'rgba(150,0,80,0.3)';
    ctx.fill();
    ctx.restore();
    shape(ctx, loop, null);
    ctx.restore();
  }
  shape(ctx, () => roundRect(ctx, -14, -40, 28, 32, 12), pink);
  shine(ctx, -5, -33, 5, 3.5, -0.6, 0.8);
  shine(ctx, -41, -49, 9, 4.5, -0.4, 0.6);
  shine(ctx, 33, -51, 9, 4.5, 0.2, 0.6);
}

function bloom(ctx, x, y, r, petal, mid, rot) {
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = rot + (i * TAU) / 5;
    const px = x + cos(a) * r * 0.62, py = y + sin(a) * r * 0.62;
    ctx.moveTo(px + r * 0.52, py);
    ctx.arc(px, py, r * 0.52, 0, TAU);
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6.5;
  ctx.stroke();
  ctx.fillStyle = petal;
  ctx.fill();
  circle(ctx, x, y, r * 0.42);
  fillStroke(ctx, mid, 2.5);
  shine(ctx, x - r * 0.12, y - r * 0.15, r * 0.14, r * 0.1, -0.6, 0.9);
}

function flowers(ctx, t) {
  // vine
  for (const [w, c] of [[14, INK], [7, '#4fbf58']]) {
    ctx.beginPath();
    ctx.moveTo(-60, 8);
    ctx.quadraticCurveTo(0, -36, 60, 8);
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.stroke();
  }
  for (const [x, y, a] of [[-48, -8, -2.6], [-20, -24, -1.9], [20, -24, -1.25], [48, -8, -0.5], [-56, 6, 2.5], [56, 6, 0.6]]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(10, -13, 24, 0);
    ctx.quadraticCurveTo(10, 13, 0, 0);
    ctx.closePath();
    fillStroke(ctx, '#72dd66', 3);
    ctx.restore();
  }
  const s = sin(t * 2) * 0.12;
  bloom(ctx, -54, 3, 15, '#c48bff', '#ffe34d', s);
  bloom(ctx, 54, 3, 15, '#ff9a3d', '#ffe34d', -s + 1);
  bloom(ctx, -33, -15, 18, '#ffffff', '#ffc62e', -s + 0.4);
  bloom(ctx, 33, -15, 18, '#6fd0ff', '#ffe34d', s + 2);
  bloom(ctx, 0, -25, 23, '#ff6fae', '#ffe34d', -PI / 2 + s);
}

function wizard(ctx, t) {
  const blue = lin(ctx, -35, -100, 35, 0, '#8f8cf5', '#4f46c8', '#2d2580');
  const cone = () => {
    ctx.beginPath();
    ctx.moveTo(-42, -10);
    ctx.quadraticCurveTo(-20, -55, -8, -96);
    ctx.quadraticCurveTo(2, -128, 30, -122);
    ctx.quadraticCurveTo(46, -118, 49, -100);
    ctx.quadraticCurveTo(34, -110, 22, -99);
    ctx.quadraticCurveTo(22, -55, 42, -10);
    ctx.closePath();
  };
  shape(ctx, () => ellipse(ctx, 0, -6, 66, 15), blue);
  shape(ctx, cone, blue);
  for (const [x, y, r, a] of [[-12, -42, 12, 0], [13, -66, 9, 0.4], [21, -30, 7, 0.9], [2, -94, 6, 0.2]]) {
    star(ctx, x, y, r, 5, 0.48, -PI / 2 + a);
    fillStroke(ctx, '#ffe13d', 2.5);
  }
  // crescent moon
  ctx.beginPath();
  ctx.arc(-13, -68, 9, PI * 0.3, PI * 1.6);
  ctx.quadraticCurveTo(-18, -67, -13 + 9 * cos(PI * 0.3), -68 + 9 * sin(PI * 0.3));
  fillStroke(ctx, '#fff3a0', 2.5);
  ctx.beginPath();
  ctx.moveTo(-42, -12);
  ctx.quadraticCurveTo(0, 4, 42, -12);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 15;
  ctx.stroke();
  ctx.strokeStyle = '#ff6fae';
  ctx.lineWidth = 8;
  ctx.stroke();
  shine(ctx, -23, -38, 3.5, 14, 0.4, 0.45);
  twinkle(ctx, 52, -96, 6 + 5 * abs(sin(t * 3)));
  twinkle(ctx, -36, -78, 4 + 4 * abs(sin(t * 3 + 1.6)));
}

function cowboy(ctx) {
  const tan = lin(ctx, 0, -70, 0, 10, '#e8ac6a', '#bc7438', '#8d4c24');
  shape(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-70, -26);
    ctx.quadraticCurveTo(-66, -36, -56, -28);
    ctx.quadraticCurveTo(-38, -8, 0, -10);
    ctx.quadraticCurveTo(38, -8, 56, -28);
    ctx.quadraticCurveTo(66, -36, 70, -26);
    ctx.quadraticCurveTo(64, 8, 30, 10);
    ctx.quadraticCurveTo(0, 14, -30, 10);
    ctx.quadraticCurveTo(-64, 8, -70, -26);
    ctx.closePath();
  }, tan);
  const top = () => {
    ctx.beginPath();
    ctx.moveTo(-36, -6);
    ctx.bezierCurveTo(-38, -40, -40, -68, -24, -71);
    ctx.quadraticCurveTo(-10, -72, 0, -58);
    ctx.quadraticCurveTo(10, -72, 24, -71);
    ctx.bezierCurveTo(40, -68, 38, -40, 36, -6);
    ctx.quadraticCurveTo(0, 4, -36, -6);
    ctx.closePath();
  };
  shape(ctx, top, tan);
  ctx.beginPath();
  ctx.moveTo(-35, -17);
  ctx.quadraticCurveTo(0, -8, 35, -17);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 17;
  ctx.lineCap = 'butt';
  ctx.stroke();
  ctx.strokeStyle = '#e8405f';
  ctx.lineWidth = 11;
  ctx.stroke();
  ctx.lineCap = 'round';
  star(ctx, 0, -14, 13);
  fillStroke(ctx, lin(ctx, 0, -27, 0, -2, '#fff7a8', '#ffc21f'), 3);
  shine(ctx, -24, -50, 4.5, 13, 0.08, 0.5);
  shine(ctx, -44, -4, 12, 3.5, 0.35, 0.45);
}

function ducky(ctx, t) {
  ctx.save();
  ctx.rotate(sin(t * 2.4) * 0.05);
  const yellow = ball(ctx, 0, -35, 62, '#fffbc0', '#ffdb33', '#f5a114');
  // body with perky tail
  shape(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-42, -30);
    ctx.quadraticCurveTo(-58, -34, -62, -52);
    ctx.quadraticCurveTo(-42, -44, -26, -44);
    ctx.quadraticCurveTo(14, -52, 40, -36);
    ctx.bezierCurveTo(60, -12, 32, 8, -4, 7);
    ctx.bezierCurveTo(-36, 7, -54, -10, -42, -30);
    ctx.closePath();
  }, yellow);
  // wing
  shape(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-30, -26);
    ctx.quadraticCurveTo(-4, -38, 14, -22);
    ctx.quadraticCurveTo(2, -4, -18, -8);
    ctx.quadraticCurveTo(-18, -16, -30, -26);
    ctx.closePath();
  }, '#ffc928', 3.5);
  // head
  shape(ctx, () => circle(ctx, 19, -60, 27), ball(ctx, 19, -62, 31, '#fffbc0', '#ffdf3d', '#f7a91c'));
  shine(ctx, 8, -74, 8, 5, -0.6, 0.8);
  shape(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(36, -62);
    ctx.quadraticCurveTo(50, -64, 64, -59);
    ctx.quadraticCurveTo(62, -46, 46, -46);
    ctx.quadraticCurveTo(38, -48, 36, -62);
    ctx.closePath();
  }, lin(ctx, 0, -64, 0, -46, '#ffb03d', '#ff7a1f'), 3.5);
  ctx.beginPath();
  ctx.moveTo(40, -55);
  ctx.quadraticCurveTo(50, -53, 62, -57);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  circle(ctx, 25, -66, 6);
  ctx.fillStyle = INK;
  ctx.fill();
  circle(ctx, 23, -68.5, 2.3);
  ctx.fillStyle = '#fff';
  ctx.fill();
  ellipse(ctx, 22, -52, 6, 4);
  ctx.fillStyle = 'rgba(255,90,150,0.55)';
  ctx.fill();
  shine(ctx, -34, -22, 6, 9, 0.6, 0.6);
  ctx.restore();
}

function propeller(ctx, t) {
  const dome = () => {
    ctx.beginPath();
    ctx.moveTo(-52, 4);
    ctx.bezierCurveTo(-52, -62, 52, -62, 52, 4);
    ctx.quadraticCurveTo(0, -12, -52, 4);
    ctx.closePath();
  };
  dome();
  ctx.fillStyle = '#ff4f6d';
  ctx.fill();
  ctx.save();
  ctx.clip();
  const seg = (x0, x1, c) => {
    ctx.beginPath();
    ctx.moveTo(0, -46);
    ctx.quadraticCurveTo(x0 * 1.15, -40, x0, 12);
    ctx.lineTo(x1, 12);
    ctx.quadraticCurveTo(x1 * 1.15, -40, 0, -46);
    ctx.fillStyle = c;
    ctx.fill();
  };
  seg(-34, -12, '#ffd83d');
  seg(-12, 14, '#43c6f5');
  seg(14, 36, '#63dd78');
  ctx.fillStyle = lin(ctx, -52, 0, 52, 0, 'rgba(255,255,255,0.25)', 'rgba(255,255,255,0)', 'rgba(70,0,110,0.28)');
  ctx.fillRect(-60, -60, 120, 80);
  ctx.restore();
  shape(ctx, dome, null);
  shape(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-54, -1);
    ctx.quadraticCurveTo(0, -18, 54, -1);
    ctx.lineTo(52, 9);
    ctx.quadraticCurveTo(0, -7, -52, 9);
    ctx.closePath();
  }, '#c271ff', 4);
  shine(ctx, -24, -30, 10, 6, -0.7, 0.7);
  shape(ctx, () => roundRect(ctx, -4, -66, 8, 22, 3), '#c9d2ee', 3);
  // spinning blades
  const c = cos(t * 9);
  for (const k of [-1, 1]) {
    ctx.save();
    ctx.translate(0, -67);
    const w = c * k;
    ellipse(ctx, w * 29, 0, 4 + abs(w) * 27, 7 + (1 - abs(w)) * 3);
    fillStroke(ctx, k < 0 ? '#ff5a7e' : '#43c6f5', 3.5);
    shine(ctx, w * 29, -2.5, 2 + abs(w) * 13, 2.2, 0, 0.7);
    ctx.restore();
  }
  gem(ctx, 0, -68, 8, '#fffbd0', '#ffd83d', '#f0940f');
}

function starglasses(ctx, t) {
  ctx.save();
  ctx.translate(-5, 75);
  // bridge and arms
  for (const [w, c] of [[11, INK], [5, '#ff4f9d']]) {
    ctx.beginPath();
    ctx.moveTo(-13, -1);
    ctx.quadraticCurveTo(0, -12, 13, -1);
    ctx.moveTo(-54, -4);
    ctx.lineTo(-67, -11);
    ctx.moveTo(54, -4);
    ctx.lineTo(67, -11);
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.stroke();
  }
  for (const k of [-1, 1]) {
    const cx = k * 32;
    star(ctx, cx, 1, 35, 5, 0.58);
    fillStroke(ctx, lin(ctx, 0, -34, 0, 30, '#ff9cc8', '#ff3d8f'), LW);
    star(ctx, cx, 2, 22, 5, 0.62);
    ctx.fillStyle = lin(ctx, cx - 18, -18, cx + 18, 20, 'rgba(120,230,255,0.9)', 'rgba(110,90,235,0.85)', 'rgba(70,30,140,0.92)');
    ctx.fill();
    fillStroke(ctx, null, 2.5);
    ctx.save();
    star(ctx, cx, 2, 22, 5, 0.62);
    ctx.clip();
    ctx.translate(cx, 2);
    ctx.rotate(-0.75);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(-30, -10, 60, 5);
    ctx.fillRect(-30, -2, 60, 2.5);
    ctx.restore();
    shine(ctx, cx - 4, -22, 3, 7, 0.4, 0.8);
  }
  twinkle(ctx, 62, -24, 5 + 4 * abs(sin(t * 3.4)));
  ctx.restore();
}

function chef(ctx) {
  const puffs = [[-34, -58, 25], [34, -58, 25], [-12, -76, 27], [17, -76, 26], [0, -52, 32]];
  ctx.beginPath();
  for (const [x, y, r] of puffs) {
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, TAU);
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = LW * 2;
  ctx.stroke();
  ctx.fillStyle = lin(ctx, -20, -100, 20, -30, '#ffffff', '#fdf8ff', '#d9cff0');
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,110,190,0.45)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(-24, -56, 18, PI * 0.2, PI * 0.8);
  ctx.moveTo(36, -46);
  ctx.arc(24, -56, 16, PI * 0.2, PI * 0.8);
  ctx.stroke();
  const band = () => {
    ctx.beginPath();
    ctx.moveTo(-38, -36);
    ctx.quadraticCurveTo(0, -46, 38, -36);
    ctx.lineTo(41, 2);
    ctx.quadraticCurveTo(0, -10, -41, 2);
    ctx.closePath();
  };
  shape(ctx, band, lin(ctx, -40, 0, 40, 0, '#ffffff', '#fbf6ff', '#d3c8ec'));
  ctx.strokeStyle = 'rgba(140,110,190,0.4)';
  ctx.lineWidth = 3;
  for (const x of [-19, 0, 19]) {
    ctx.beginPath();
    ctx.moveTo(x, -34);
    ctx.lineTo(x * 1.06, -13);
    ctx.stroke();
  }
  shine(ctx, -24, -88, 9, 5, -0.5, 0.9);
  heart(ctx, 0, -22, 10);
  fillStroke(ctx, '#ff6fa8', 3);
}

function cake(ctx, t) {
  // plate
  shape(ctx, () => ellipse(ctx, 0, -2, 62, 11), lin(ctx, 0, -12, 0, 9, '#e6f8ff', '#8fd4f5'));
  const side = () => {
    ctx.beginPath();
    ctx.moveTo(-46, -48);
    ctx.lineTo(46, -48);
    ctx.lineTo(46, -8);
    ctx.quadraticCurveTo(0, 8, -46, -8);
    ctx.closePath();
  };
  shape(ctx, side, lin(ctx, -46, 0, 46, 0, '#ffe3ae', '#ffca70', '#e59a44'));
  ctx.beginPath();
  ctx.moveTo(-45, -21);
  ctx.quadraticCurveTo(0, -8, 45, -21);
  ctx.strokeStyle = '#ff5a8a';
  ctx.lineWidth = 7;
  ctx.stroke();
  // drippy icing
  shape(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-48, -50);
    ctx.bezierCurveTo(-48, -68, 48, -68, 48, -50);
    ctx.lineTo(48, -40);
    const drops = [[37, -30], [23, -41], [9, -24], [-6, -39], [-21, -28], [-35, -40], [-48, -32]];
    let px = 48, py = -40;
    for (const [x, y] of drops) {
      ctx.quadraticCurveTo((px + x) / 2 + 4, (py + y) / 2 + 8, x, y);
      px = x;
      py = y;
    }
    ctx.closePath();
  }, lin(ctx, 0, -64, 0, -26, '#ffc9e6', '#ff72b5'));
  shine(ctx, -26, -56, 11, 4, -0.2, 0.8);
  ctx.lineWidth = 4;
  [[-28, -50, 0.5], [-12, -57, -0.4], [16, -56, 0.9], [30, -48, -0.8], [2, -46, 1.9]].forEach(([x, y, a], i) => {
    ctx.strokeStyle = ['#ffd83d', '#43c6f5', '#63dd78', '#ffffff', '#c271ff'][i];
    ctx.beginPath();
    ctx.moveTo(x - cos(a) * 3.5, y - sin(a) * 3.5);
    ctx.lineTo(x + cos(a) * 3.5, y + sin(a) * 3.5);
    ctx.stroke();
  });
  // candle
  const candle = () => roundRect(ctx, -6, -90, 12, 36, 3);
  candle();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = '#43c6f5';
  ctx.lineWidth = 5;
  for (let y = -88; y < -46; y += 12) {
    ctx.beginPath();
    ctx.moveTo(-9, y + 7);
    ctx.lineTo(9, y - 3);
    ctx.stroke();
  }
  ctx.restore();
  shape(ctx, candle, null, 3);
  const f = 1 + sin(t * 17) * 0.1 + sin(t * 29) * 0.06;
  const lean = sin(t * 11) * 2.5;
  const glow = ctx.createRadialGradient(0, -102, 2, 0, -102, 26);
  glow.addColorStop(0, 'rgba(255,230,120,0.75)');
  glow.addColorStop(1, 'rgba(255,200,80,0)');
  ctx.fillStyle = glow;
  circle(ctx, 0, -102, 26);
  ctx.fill();
  shape(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(lean, -93 - 24 * f);
    ctx.bezierCurveTo(4 + lean, -106, 13, -101, 8, -95);
    ctx.quadraticCurveTo(0, -88, -8, -95);
    ctx.bezierCurveTo(-13, -101, -4, -106, lean, -93 - 24 * f);
    ctx.closePath();
  }, '#ffa21f', 3);
  ellipse(ctx, lean * 0.3, -99, 4, 6.5 * f);
  ctx.fillStyle = '#fff38a';
  ctx.fill();
}

// Each draw is wrapped so it never leaks canvas state.
const hat = (fn) => ({
  draw(ctx, t = 0) {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    fn(ctx, t);
    ctx.restore();
  },
});

export const HATS = {
  crown: hat(crown),
  party: hat(party),
  pirate: hat(pirate),
  bow: hat(bow),
  flowers: hat(flowers),
  wizard: hat(wizard),
  cowboy: hat(cowboy),
  ducky: hat(ducky),
  propeller: hat(propeller),
  starglasses: hat(starglasses),
  chef: hat(chef),
  cake: hat(cake),
};
