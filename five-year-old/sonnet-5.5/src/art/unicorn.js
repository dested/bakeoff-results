// The star of the show. Drawn facing left, so the business end points right.
// Local units: origin on the ground between the hooves, y is negative upward.

import { INK, RAINBOW, ellipse, circle, fillStroke, lin, ball, shine, blush, eye, mouth, heart } from './common.js';
import { HATS } from './hats.js';
import { TAU, clamp, lerp } from '../util.js';

export const UNI = {
  head: { x: -84, y: -246, r: 92 },
  horn: { x: -112, y: -360, r: 44 },
  nose: { x: -106, y: -208, r: 46 },
  mouth: { x: -108, y: -188 },
  tummy: { x: 30, y: -120, r: 92 },
  butt: { x: 132, y: -132, r: 58 },
  feet: { x: 30, y: -26, r: 70 },
  centre: { x: 0, y: -160 },
};

const BODY_LIGHT = '#ffffff';
const BODY_MID = '#fbeefd';
const BODY_DARK = '#d9bff2';
const LINE = '#6d4591';

function bez(p, t) {
  const u = 1 - t;
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return [
    a * p[0] + b * p[2] + c * p[4] + d * p[6],
    a * p[1] + b * p[3] + c * p[5] + d * p[7],
  ];
}

// A tapered lock of hair along a cubic bezier.
function lock(ctx, p, w, color, lw = 3.5) {
  const N = 12;
  const L = [], R = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const [x, y] = bez(p, t);
    const [x2, y2] = bez(p, Math.min(1, t + 0.02));
    const [x1, y1] = bez(p, Math.max(0, t - 0.02));
    let nx = -(y2 - y1), ny = x2 - x1;
    const len = Math.hypot(nx, ny) || 1;
    nx /= len; ny /= len;
    const wt = w * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, t * 1.25))) * (1 - t * t * t * 0.92) * 0.5;
    L.push(x + nx * wt, y + ny * wt);
    R.push(x - nx * wt, y - ny * wt);
  }
  ctx.beginPath();
  ctx.moveTo(L[0], L[1]);
  for (let i = 2; i < L.length; i += 2) ctx.lineTo(L[i], L[i + 1]);
  for (let i = R.length - 2; i >= 0; i -= 2) ctx.lineTo(R[i], R[i + 1]);
  ctx.closePath();
  fillStroke(ctx, color, lw, LINE);
  // gloss
  ctx.beginPath();
  for (let i = 2; i <= N - 4; i++) {
    const [x, y] = bez(p, i / N);
    i === 2 ? ctx.moveTo(x - w * 0.12, y - w * 0.12) : ctx.lineTo(x - w * 0.12, y - w * 0.12);
  }
  ctx.lineWidth = Math.max(2, w * 0.13);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineCap = 'round';
  ctx.stroke();
}

// palette swaps used by magic / food side effects
export const MANES = {
  rainbow: RAINBOW,
  candy: ['#ff6fb5', '#ff9ed2', '#ffd1ec', '#c9a7ff', '#9ad8ff', '#ff6fb5', '#ff9ed2'],
  sea: ['#1fd1c1', '#38b6ff', '#6f7bff', '#9fffe0', '#38b6ff', '#1fd1c1', '#6f7bff'],
  sunset: ['#ff4d6d', '#ff7b39', '#ffb020', '#ffe45e', '#ff7b39', '#ff4d6d', '#c9349a'],
  galaxy: ['#7b2ff7', '#c850ff', '#ff6ad5', '#4361ff', '#22d3ee', '#7b2ff7', '#c850ff'],
};

const BODY_TINTS = {
  blue: ['#eaf7ff', '#bfe4ff', '#84b6f2'],
  red: ['#fff0f2', '#ffc2cf', '#f7809d'],
  green: ['#f1ffe9', '#d2f5bb', '#9fd48b'],
  ice: ['#ffffff', '#dff8ff', '#a8dcf5'],
  gold: ['#fffbe0', '#ffe58a', '#f5b942'],
  pink: ['#fff4fa', '#ffd0e8', '#ff9fce'],
};

// s: { t, mood, blink, mouth, lookX, lookY, fill, squash, tail, mane, tint, legs, legAmp, wind: [vx,vy], headTilt, headDrop, hat, lying, butt }
export function drawUnicorn(ctx, s) {
  const t = s.t;
  const mane = MANES[s.mane] || RAINBOW;
  const [c1, c2, c3] = BODY_TINTS[s.tint] || [BODY_LIGHT, BODY_MID, BODY_DARK];
  const wx = s.wind ? s.wind[0] : 0, wy = s.wind ? s.wind[1] : 0;
  const lying = s.lying || 0;
  const breathe = Math.sin(t * 2.2) * 0.012;
  const fill = s.fill || 0;
  const wob = fill > 0.05 ? Math.sin(t * 17) * 0.018 * Math.min(1.5, fill) : 0;
  const bx = 1 + fill * 0.1 + wob - breathe;
  const by = 1 + fill * 0.15 - wob + breathe;
  const drop = lying * 62;

  ctx.save();
  ctx.translate(0, drop);

  // ---------------- tail ----------------
  const tailBase = [118 + fill * 8, -150 - fill * 6];
  const flick = s.tailFlick || 0;
  for (let i = 0; i < 6; i++) {
    const ph = i * 0.9;
    const sw = Math.sin(t * 2.4 + ph) * (10 + flick * 30);
    const sw2 = Math.sin(t * 1.9 + ph + 1.3) * (16 + flick * 40);
    const spread = (i - 2.5) * 12;
    const lift = flick * 70;
    const p = [
      tailBase[0], tailBase[1] + spread * 0.3,
      tailBase[0] + 70 + wx * 0.3, tailBase[1] - 55 + spread + sw - lift + wy * 0.3,
      tailBase[0] + 118 + wx * 0.7, tailBase[1] + 5 + spread * 1.2 - sw2 - lift * 1.3 + wy * 0.7 - lying * 20,
      tailBase[0] + 100 + i * 7 + wx + sw2 * 0.5, tailBase[1] + (lying ? 55 : 92) + spread * 1.4 + sw - lift * 1.5 + wy,
    ];
    lock(ctx, p, 36 - i * 1.2, mane[i % 7]);
  }

  // ---------------- legs (far) ----------------
  const legPhase = s.legs || 0;
  const amp = s.legAmp || 0;
  const leg = (x, far, phase, front) => {
    ctx.save();
    const sw = Math.sin(legPhase + phase) * amp;
    const lift = Math.max(0, Math.sin(legPhase + phase + 1.2)) * amp * 26;
    ctx.translate(x, -96);
    ctx.rotate(sw * 0.45 + (lying ? (front ? 1.35 : -1.35) : 0));
    const len = 96 - lift - lying * 24;
    ctx.beginPath();
    ctx.moveTo(-24, -8);
    ctx.quadraticCurveTo(-21, len * 0.5, -20, len - 16);
    ctx.quadraticCurveTo(-24, len, -10, len);
    ctx.lineTo(12, len);
    ctx.quadraticCurveTo(25, len, 21, len - 16);
    ctx.quadraticCurveTo(21, len * 0.45, 24, -8);
    ctx.closePath();
    fillStroke(ctx, far ? c3 : lin(ctx, -24, 0, 24, 0, c1, c2, c3), 4.5, LINE);
    // hoof
    ctx.beginPath();
    ctx.moveTo(-21, len - 24);
    ctx.quadraticCurveTo(0, len - 16, 21.5, len - 24);
    ctx.quadraticCurveTo(21, len - 8, 23, len - 6);
    ctx.quadraticCurveTo(25, len + 1, 12, len + 1);
    ctx.lineTo(-11, len + 1);
    ctx.quadraticCurveTo(-25, len + 1, -22, len - 8);
    ctx.closePath();
    fillStroke(ctx, far ? '#e58bc4' : lin(ctx, -22, len - 24, 22, len, '#ffc6e6', '#ff8fcb', '#e76bb2'), 4, LINE);
    if (!far) shine(ctx, -9, len - 13, 5, 3, -0.3, 0.8);
    ctx.restore();
  };
  leg(2, true, Math.PI, true);
  leg(102, true, 0, false);

  // ---------------- body ----------------
  ctx.save();
  ctx.translate(34, -124);
  ctx.scale(bx, by);
  ellipse(ctx, 0, 0, 108, 80);
  fillStroke(ctx, ball(ctx, 0, -6, 112, c1, c2, c3), 5 / Math.max(bx, by), LINE);
  // tummy patch
  ctx.save();
  ellipse(ctx, 0, 0, 105, 77);
  ctx.clip();
  const tg = ctx.createRadialGradient(-12, 48, 5, -12, 52, 80);
  tg.addColorStop(0, 'rgba(255,170,210,0.75)');
  tg.addColorStop(1, 'rgba(255,170,210,0)');
  ctx.fillStyle = tg;
  ctx.fillRect(-110, -20, 220, 110);
  ctx.restore();
  shine(ctx, -18, -52, 40, 13, -0.12, 0.8);
  // a little heart on the rump
  ctx.fillStyle = 'rgba(255,111,170,0.75)';
  heart(ctx, 58, -8, 17);
  ctx.fill();
  if (fill > 0.4) {
    // belly button swirl shows how full she is
    ctx.strokeStyle = 'rgba(150,60,140,0.55)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(-8, 40, 7, 0, Math.PI * 1.6);
    ctx.stroke();
  }
  ctx.restore();

  // ---------------- legs (near) ----------------
  leg(-30, false, 0, true);
  leg(76, false, Math.PI, false);

  // hip over the near back leg so it joins nicely
  ctx.save();
  ellipse(ctx, 86, -112, 38 + fill * 6, 34 + fill * 6, -0.3);
  ctx.fillStyle = ball(ctx, 86, -118, 46, c1, c2, c2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(86, -112, 38 + fill * 6, 34 + fill * 6, -0.3, -0.9, 1.3);
  ctx.strokeStyle = 'rgba(150,100,190,0.55)';
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.restore();

  // ---------------- neck + head ----------------
  const headDrop = (s.headDrop || 0) + lying * 34;
  const tilt = (s.headTilt || 0) + Math.sin(t * 1.3) * 0.018;
  const bobY = Math.sin(t * 2.2 + 0.6) * 2.4;

  // neck
  ctx.beginPath();
  ctx.moveTo(-70, -150);
  ctx.quadraticCurveTo(-92, -190 + headDrop, -84, -225 + headDrop);
  ctx.lineTo(-2, -228 + headDrop);
  ctx.quadraticCurveTo(10, -175 + headDrop * 0.6, 40, -155);
  ctx.quadraticCurveTo(-10, -110, -70, -150);
  ctx.closePath();
  ctx.fillStyle = lin(ctx, -80, 0, 30, 0, c2, c1, c2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-68, -152);
  ctx.quadraticCurveTo(-92, -190 + headDrop, -84, -220 + headDrop);
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 4.5;
  ctx.stroke();

  ctx.save();
  ctx.translate(-70, -196 + headDrop + bobY);
  ctx.rotate(tilt);
  ctx.translate(70, 196);

  // back mane (behind head)
  for (let i = 0; i < 7; i++) {
    const ay = -322 + i * 19;
    const ax = -46 + i * 7 - (i > 4 ? (i - 4) * 8 : 0);
    const ph = i * 0.75;
    const sw = Math.sin(t * 2.1 + ph) * 9;
    const sw2 = Math.sin(t * 1.6 + ph + 2) * 13;
    const p = [
      ax, ay,
      ax + 74 + wx * 0.25, ay - 34 + sw + i * 4 + wy * 0.2,
      ax + 92 - i * 3 + wx * 0.55 + sw2, ay + 34 + i * 5 + wy * 0.5,
      ax + 46 - i * 2 + wx * 0.8 - sw, ay + 92 - i * 2 + sw2 * 0.6 + wy * 0.8,
    ];
    lock(ctx, p, 38 - i * 1.4, mane[i % 7]);
  }

  // far ear
  const earWig = s.earWiggle || 0;
  const ear = (x, y, ang, sc, far) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang + Math.sin(t * 22) * earWig * 0.22 + (s.mood === 'sleep' ? 0.35 * Math.sign(ang) : 0));
    ctx.scale(sc, sc);
    ctx.beginPath();
    ctx.moveTo(-24, 12);
    ctx.quadraticCurveTo(-24, -34, 0, -58);
    ctx.quadraticCurveTo(24, -34, 24, 12);
    ctx.closePath();
    fillStroke(ctx, far ? c3 : lin(ctx, -20, -40, 20, 10, c1, c3), 5, LINE);
    ctx.beginPath();
    ctx.moveTo(-12, 4);
    ctx.quadraticCurveTo(-12, -26, 0, -40);
    ctx.quadraticCurveTo(12, -26, 12, 4);
    ctx.closePath();
    ctx.fillStyle = lin(ctx, 0, -40, 0, 4, '#ff8fc4', '#ffc6e2');
    ctx.fill();
    ctx.restore();
  };
  ear(-134, -310, -0.45, 0.95, true);

  // head
  ctx.beginPath();
  ctx.ellipse(-84, -250, 90, 84, -0.06, 0, TAU);
  fillStroke(ctx, ball(ctx, -84, -256, 100, c1, c2, c3), 5, LINE);
  shine(ctx, -112, -309, 26, 10, -0.35, 0.85);

  ear(-24, -306, 0.5, 1.05, false);

  // muzzle
  ctx.beginPath();
  ctx.ellipse(-108, -203, 62, 41, -0.04, 0, TAU);
  fillStroke(ctx, ball(ctx, -108, -212, 66, '#fff3f9', '#ffd9ec', '#f6b4d8'), 4.5, LINE);
  ctx.fillStyle = '#c4679f';
  ellipse(ctx, -131, -216, 5.5, 8, 0.35);
  ctx.fill();
  ellipse(ctx, -86, -218, 5.5, 8, -0.35);
  ctx.fill();

  // mouth
  const mood = s.mood || 'happy';
  if (s.strain && !(s.mouth > 0.1)) mouth(ctx, -108, -186, 20, { mood: 'stinky', color: '#6d2f63' });
  else mouth(ctx, -108, -188, 20, { open: s.mouth || 0, mood: mood === 'love' || mood === 'proud' || mood === 'dizzy' ? (mood === 'dizzy' ? 'stinky' : 'happy') : mood === 'sleep' ? 'happy' : mood, color: '#6d2f63' });

  // cheeks bulge out when she is holding it in
  const puff = s.cheeks || 0;
  if (puff > 0.05) {
    for (const [cx, cy, r, a0, a1] of [[-12, -214, 27, -1.15, 1.95], [-163, -212, 22, 1.25, 4.3]]) {
      const rr = r * (0.55 + puff * 0.55);
      circle(ctx, cx, cy, rr);
      ctx.fillStyle = ball(ctx, cx, cy - 4, rr * 1.3, c1, '#ffe4f1', '#f3bfe2');
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy, rr, a0, a1);
      ctx.strokeStyle = LINE;
      ctx.lineWidth = 4.5;
      ctx.stroke();
    }
  }
  blush(ctx, -42, -222, 27, 0.6);
  blush(ctx, -166, -224, 19, 0.55);

  // eyes
  const look = { blink: s.blink || 0, lookX: s.lookX || 0, lookY: s.lookY || 0, mood, color: '#3a1c57', lash: true };
  eye(ctx, -138, -256, 19.5, { ...look, side: -1 });
  eye(ctx, -70, -260, 27, { ...look, side: 1 });
  // brows
  if (mood === 'surprised' || mood === 'stinky') {
    ctx.strokeStyle = '#6d2f63';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    const d = mood === 'stinky' ? 8 : -5;
    ctx.beginPath();
    ctx.moveTo(-152, -288 + d); ctx.lineTo(-126, -290 - d * 0.3);
    ctx.moveTo(-86, -296 - d * 0.3); ctx.lineTo(-54, -294 + d);
    ctx.stroke();
  }

  if (s.strain) {
    const d = (t * 0.9) % 1;
    ctx.save();
    ctx.translate(-4, -290 + d * 34);
    ctx.globalAlpha = 1 - d * d;
    ctx.beginPath();
    ctx.moveTo(0, -17);
    ctx.quadraticCurveTo(12, 0, 8, 6);
    ctx.arc(0, 6, 8, 0, Math.PI);
    ctx.quadraticCurveTo(-12, 0, 0, -17);
    fillStroke(ctx, '#aee4ff', 3, '#4a7fb5');
    ctx.restore();
  }

  // horn
  const hornGlow = s.hornGlow || 0;
  ctx.save();
  ctx.translate(-104, -322);
  ctx.rotate(-0.3);
  if (hornGlow > 0.01) {
    const g = ctx.createRadialGradient(0, -45, 4, 0, -45, 85);
    g.addColorStop(0, `rgba(255,250,190,${0.9 * hornGlow})`);
    g.addColorStop(1, 'rgba(255,230,120,0)');
    ctx.fillStyle = g;
    circle(ctx, 0, -45, 85);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(-19, 4);
  ctx.quadraticCurveTo(-10, -48, 0, -96);
  ctx.quadraticCurveTo(10, -48, 19, 4);
  ctx.quadraticCurveTo(0, 13, -19, 4);
  ctx.closePath();
  fillStroke(ctx, lin(ctx, -18, 0, 18, 0, '#fff6b8', '#ffd54a', '#f2a21d'), 4.5, '#a86a2a');
  ctx.strokeStyle = 'rgba(214,126,30,0.9)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const y = -8 - i * 19;
    const hw = 15 - i * 2.9;
    ctx.beginPath();
    ctx.moveTo(-hw, y + 2);
    ctx.quadraticCurveTo(0, y + 2, hw, y - 9);
    ctx.stroke();
  }
  shine(ctx, -6, -40, 3.5, 22, 0.14, 0.9);
  ctx.restore();

  // forelock
  const fl = Math.sin(t * 2.3) * 4;
  lock(ctx, [-78, -334, -112 + fl, -346, -146 + wx * 0.3, -318 + wy * 0.2, -160 + fl + wx * 0.4, -286], 27, mane[1]);
  lock(ctx, [-66, -336, -84, -368 + fl, -130 + wx * 0.2, -350, -140 + wx * 0.4, -316 + fl], 23, mane[0]);
  lock(ctx, [-70, -336, -48, -362, -14 + wx * 0.3, -348 + fl, 2 + wx * 0.5, -310], 30, mane[2]);

  // hat
  if (s.hat && HATS[s.hat]) {
    ctx.save();
    if (s.hat === 'starglasses') {
      ctx.translate(-99, -334);
    } else {
      ctx.translate(-50, -322 - (s.hatHop || 0));
      ctx.rotate(0.17 + Math.sin(t * 2.2) * 0.02);
    }
    HATS[s.hat].draw(ctx, t);
    ctx.restore();
  }

  ctx.restore(); // head
  ctx.restore(); // body drop
}

// Map a point in unicorn space into stage space using the same transform as draw.
export function uniToStage(u, lx, ly) {
  const cx = UNI.centre.x, cy = UNI.centre.y;
  let x = lx - cx, y = ly - cy;
  const cos = Math.cos(u.rot), sin = Math.sin(u.rot);
  const rx = x * cos - y * sin, ry = x * sin + y * cos;
  x = rx + cx; y = ry + cy;
  return [u.x + x * u.scale * u.face * u.sx, u.y + y * u.scale * u.sy];
}

export function stageToUni(u, px, py) {
  const cx = UNI.centre.x, cy = UNI.centre.y;
  let x = (px - u.x) / (u.scale * u.face * u.sx) - cx;
  let y = (py - u.y) / (u.scale * u.sy) - cy;
  const cos = Math.cos(-u.rot), sin = Math.sin(-u.rot);
  return [x * cos - y * sin + cx, x * sin + y * cos + cy];
}

export function applyUniTransform(ctx, u) {
  ctx.translate(u.x, u.y);
  ctx.scale(u.scale * u.face * u.sx, u.scale * u.sy);
  ctx.translate(UNI.centre.x, UNI.centre.y);
  ctx.rotate(u.rot);
  ctx.translate(-UNI.centre.x, -UNI.centre.y);
}
