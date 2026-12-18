// Big call banners ("SLAM DUNK!", "BUZZER BEATER!" ...). Every key has its own look and animation.
// Banners live in slots (major / minor / band / centre); a slot shows one banner at a time, with a small
// priority queue so calls never pile up. All animation is a pure function of banner age (no allocation).
import { view } from './view.js';
import { DUNKS } from '../shared/dunks.js';
import { style, drawText, textWidth, charAdvance, GOLD } from './text.js';
import {
  clamp, lerp, easeOutBack, easeOutCubic, easeInCubic, easeOutElastic, easeOutBounce, hash, TAU, fract, css,
  nbox, rayBurst, flameRow, sparkleField, sparkle, pixelRing, debris, drawIcon, FLAME_PAL,
} from './gfx.js';
const FLAME_DARK = ['#6a0a05', '#b81a08', '#ff5a00', '#ff9a18'];

// ---- text styles (module constants; sprites are cached) ----------------------------------------------------------------
const OUT = (c, w = 3) => ({ outline: c, ow: w, outline2: '#000', ow2: 3 });
const S = {
  slam: style({ px: 14, fill: GOLD, ...OUT('#8a1400', 4), shadow: 'rgba(0,0,0,.55)', sx: 6, sy: 8, gloss: 0.28 }),
  slamSub: style({ px: 6, fill: '#fff', outline: '#000', ow: 2.5 }),
  oop: style({ px: 12, fill: [[0, '#ffffff'], [0.45, '#8ff0ff'], [0.5, '#25b6ff'], [1, '#0a7ae0']], ...OUT('#2a0a6a', 3.5), shadow: 'rgba(0,0,0,.5)', sx: 5, sy: 7, gloss: 0.25 }),
  three: style({ px: 10, fill: [[0, '#f4fff0'], [0.45, '#8dff7a'], [0.5, '#2ee04a'], [1, '#0ea03a']], ...OUT('#04401a', 3.2), shadow: 'rgba(0,0,0,.5)', sx: 5, sy: 6, gloss: 0.25 }),
  threeNum: style({ px: 16, fill: GOLD, outline: '#7a2a00', ow: 5, outline2: '#000', ow2: 4, gloss: 0.3 }),
  swish: style({ px: 8, fill: [[0, '#ffffff'], [0.5, '#d2f4ff'], [0.5, '#7ad8ff'], [1, '#3aa8f0']], ...OUT('#073a6a', 3), shadow: 'rgba(0,0,0,.5)', sx: 4, sy: 5 }),
  block: style({ px: 12, fill: [[0, '#ffffff'], [0.45, '#ffd8d0'], [0.5, '#ff4a3a'], [1, '#c01010']], ...OUT('#4a0000', 3.5), shadow: 'rgba(0,0,0,.55)', sx: 5, sy: 7, gloss: 0.25 }),
  steal: style({ px: 10, fill: [[0, '#fff0ff'], [0.45, '#ffa0ff'], [0.5, '#c040ff'], [1, '#7a10d0']], ...OUT('#2a004a', 3.2), shadow: 'rgba(0,0,0,.5)', sx: 5, sy: 6, gloss: 0.25 }),
  shove: style({ px: 11, fill: [[0, '#fffbe0'], [0.45, '#ffd060'], [0.5, '#ff8a00'], [1, '#d04800']], ...OUT('#4a1800', 3.4), shadow: 'rgba(0,0,0,.5)', sx: 5, sy: 7, gloss: 0.25 }),
  fire: style({ px: 12, fill: [[0, '#ffffff'], [0.5, '#fff3a0'], [1, '#ffc03a']], outline: '#8a0a00', ow: 4, outline2: '#000', ow2: 3, shadow: 'rgba(0,0,0,.5)', sx: 5, sy: 7 }),
  fire2: style({ px: 12, fill: [[0, '#ffffff'], [0.4, '#ffe86a'], [0.7, '#ff9a10'], [1, '#ff5a10']], outline: '#8a0a00', ow: 4, outline2: '#000', ow2: 3, shadow: 'rgba(0,0,0,.5)', sx: 5, sy: 7 }),
  fireOut: style({ px: 9, fill: [[0, '#ffffff'], [0.45, '#d8f4ff'], [0.5, '#8ad0ff'], [1, '#4a90e0']], ...OUT('#0a2a5a', 3), shadow: 'rgba(0,0,0,.5)', sx: 4, sy: 5 }),
  goal: style({ px: 8, fill: [[0, '#ffffff'], [0.45, '#ffe0e0'], [0.5, '#ff4a4a'], [1, '#c01818']], ...OUT('#4a0000', 3.2), shadow: 'rgba(0,0,0,.5)', sx: 5, sy: 6, gloss: 0.25 }),
  goalAlt: style({ px: 8, fill: '#ffffff', ...OUT('#c01818', 3.2), shadow: 'rgba(0,0,0,.5)', sx: 5, sy: 6 }),
  shotclock: style({ px: 10, fill: [[0, '#ffffff'], [0.45, '#ffd0c8'], [0.5, '#ff4030'], [1, '#b01008']], ...OUT('#3a0000', 3.4), shadow: 'rgba(0,0,0,.5)', sx: 5, sy: 7, gloss: 0.25 }),
  buzzer: style({ px: 13, fill: GOLD, ...OUT('#b01800', 4), shadow: 'rgba(0,0,0,.55)', sx: 6, sy: 8, gloss: 0.3 }),
  ot: style({ px: 16, fill: [[0, '#fff0ff'], [0.42, '#ff9aff'], [0.5, '#d030ff'], [1, '#6a10c0']], outline: '#ffd21a', ow: 3.5, outline2: '#1a0040', ow2: 4, shadow: 'rgba(0,0,0,.55)', sx: 6, sy: 8, gloss: 0.25 }),
  tip: style({ px: 13, fill: [[0, '#ffffff'], [0.45, '#fff6a0'], [0.5, '#ffd21a'], [1, '#ff9a00']], ...OUT('#5a2a00', 3.6), shadow: 'rgba(0,0,0,.5)', sx: 5, sy: 7, gloss: 0.25 }),
  band: style({ px: 8, fill: '#fff', outline: '#000', ow: 3, shadow: 'rgba(0,0,0,.5)', sx: 4, sy: 5 }),
  bandSub: style({ px: 3.2, font: 'std', fill: '#ffd21a', outline: '#000', ow: 1.4, gap: 2 }),
  final: style({ px: 20, fill: GOLD, ...OUT('#6a1000', 5), shadow: 'rgba(0,0,0,.55)', sx: 8, sy: 10, gloss: 0.3 }),
  streak: style({ px: 8, fill: [[0, '#fff0c0'], [0.45, '#ffc040'], [0.5, '#ff7a10'], [1, '#d03000']], ...OUT('#4a1000', 3), shadow: 'rgba(0,0,0,.5)', sx: 4, sy: 5, gloss: 0.25 }),
  comeback: style({ px: 11, fill: [[0, '#ffffff'], [0.45, '#d8ffc0'], [0.5, '#7aff3a'], [1, '#18b020']], ...OUT('#064a10', 3.4), shadow: 'rgba(0,0,0,.5)', sx: 5, sy: 7, gloss: 0.25 }),
  brick: style({ px: 10, fill: [[0, '#ffe0c8'], [0.45, '#e08050'], [0.5, '#c04a28'], [1, '#802010']], ...OUT('#2a0a00', 3.2), shadow: 'rgba(0,0,0,.5)', sx: 5, sy: 6 }),
  reb: style({ px: 7, fill: [[0, '#ffffff'], [0.5, '#c8e8ff'], [0.5, '#6ab8ff'], [1, '#3a80e0']], ...OUT('#0a2a60', 2.6), shadow: 'rgba(0,0,0,.5)', sx: 3, sy: 4 }),
  perfect: style({ px: 9, fill: GOLD, ...OUT('#6a3a00', 3.2), shadow: 'rgba(0,0,0,.5)', sx: 4, sy: 5, gloss: 0.3 }),
  bigshove: style({ px: 13, fill: [[0, '#fffff0'], [0.45, '#ffe860'], [0.5, '#ff9a10'], [1, '#d03a00']], ...OUT('#4a1000', 3.8), shadow: 'rgba(0,0,0,.55)', sx: 6, sy: 8, gloss: 0.25 }),
  shatter: style({ px: 11, fill: [[0, '#ffffff'], [0.45, '#e8fbff'], [0.5, '#8ae8ff'], [1, '#20a8e0']], ...OUT('#043a5a', 3.4), shadow: 'rgba(0,0,0,.5)', sx: 5, sy: 7, gloss: 0.3 }),
  go: style({ px: 18, fill: [[0, '#f4fff0'], [0.45, '#7aff6a'], [0.5, '#28d83a'], [1, '#0a8a28']], ...OUT('#04401a', 8), shadow: 'rgba(0,0,0,.55)', sx: 12, sy: 14, gloss: 0.25 }),
  num: style({ px: 20, fill: GOLD, ...OUT('#8a1400', 8), shadow: 'rgba(0,0,0,.55)', sx: 12, sy: 14, gloss: 0.3 }),
  tagTxt: style({ px: 3.4, font: 'std', fill: '#fff', outline: '#000', ow: 1.5, gap: 1 }),
  tagTxtD: style({ px: 3.4, font: 'std', fill: '#101018', gap: 1 }),
  tiny: style({ px: 3, font: 'std', fill: '#fff', outline: '#000', ow: 1.4, gap: 1 }),
};

// ---- helpers ---------------------------------------------------------------------------------------------------------
/** Skewed arcade band built from horizontal strips (pixel-stepped diagonals). */
function skewBand(ctx, cx, cy, w, h, skew, top, bot, step = 4) {
  const n = Math.ceil(h / step);
  for (let i = 0; i < n; i++) {
    const yy = -h / 2 + i * step;
    const off = skew * (0.5 - (yy + step / 2 + h / 2) / h);
    ctx.fillStyle = (i + 0.5) / n < 0.5 ? top : bot;
    ctx.fillRect(Math.round(cx - w / 2 + off), Math.round(cy + yy), Math.round(w), step + 0.5);
  }
}
function bandOutlined(ctx, cx, cy, w, h, skew, top, bot, border = '#000') {
  skewBand(ctx, cx, cy, w + 14, h + 14, skew, border, border);
  skewBand(ctx, cx, cy, w, h, skew, top, bot);
}
function T(ctx, text, st, x, y, scale = 1, alpha = 1, rot = 0) { drawText(ctx, text, st, x, y, 0.5, 0.5, scale, alpha, rot); }

/** Per-letter animated text. fn(i, n, t) returns [dx, dy, scale, alpha]. */
const _lt = [0, 0, 1, 1];
function letters(ctx, text, st, x, y, t, fn) {
  const n = text.length;
  let total = 0;
  for (let i = 0; i < n; i++) total += charAdvance(st, text[i]);
  let cx = x - total / 2;
  for (let i = 0; i < n; i++) {
    const ch = text[i], adv = charAdvance(st, ch);
    if (ch !== ' ') {
      fn(i, n, t, _lt);
      drawText(ctx, ch, st, cx + adv / 2 + _lt[0], y + _lt[1], 0.5, 0.5, _lt[2], _lt[3]);
    }
    cx += adv;
  }
}

function tagPill(ctx, b, y) {
  if (!b.pname && !b.abbr) return;
  const txt = (b.abbr ? b.abbr + '  ' : '') + (b.pname || '');
  const light = b.teamLum > 0.62;
  const st = light ? S.tagTxtD : S.tagTxt;
  const w = textWidth(txt, st) + 34, h = 34;
  nbox(ctx, -w / 2 - 4, y - h / 2 - 4, w + 8, h + 8, 6, '#000');
  nbox(ctx, -w / 2, y - h / 2, w, h, 5, '#fff');
  nbox(ctx, -w / 2 + 3, y - h / 2 + 3, w - 6, h - 6, 4, css(b.teamHex));
  T(ctx, txt, st, 0, y + 1);
}

/** live-play factor for background effects (rays etc.): subtler while the 3D action is the focus */
const LK = (b) => (b.live ? 0.4 : 1);

// ---- banner draw functions ------------------------------------------------------------------------------------------------
// ctx is translated to the banner's anchor. k = { t, u, o, a, W, H }.
const DRAW = {
  slam(ctx, b, k) {
    const t = b.t, W = 900;
    rayBurst(ctx, 0, 0, 520 * LK(b), 18, t * 0.5, 0xff7a00, null, 0.5 * k.a * LK(b));
    flameRow(ctx, -W / 2, 62, W, 96, t, b.seed, 10, FLAME_DARK);
    T(ctx, 'SLAM DUNK!', S.slam, 0, 0, 1);
    if (b.text) {
      bandOutlined(ctx, 0, 86, Math.max(300, textWidth(b.text, S.slamSub) + 90), 52, 14, '#e8142a', '#a00818');
      T(ctx, b.text, S.slamSub, 0, 87);
    }
    tagPill(ctx, b, b.text ? 150 : 100);
    sparkleField(ctx, 0, 0, 430, 70, t, 16, b.seed, ['#fff', '#ffd21a', '#ff8a1f'], 22, 4, 1.6);
    if (t < 0.7) debris(ctx, 0, 10, t, 22, b.seed, 520, 900, ['#ffd21a', '#ff8a1f', '#fff'], 10, 0.7);
  },
  oop(ctx, b, k) {
    const t = b.t;
    // lob arc: a ball flies over the text along a parabola and "dunks" into the first letter pile
    ctx.save(); ctx.beginPath(); ctx.rect(-640, -230, 1280, 420); ctx.clip();
    const at = clamp(t / 0.45);
    if (at < 1) { const bx = lerp(-600, 0, at), by = -90 - Math.sin(at * Math.PI) * 120 + at * 90; drawIcon(ctx, 'ball', bx, by, 3.2, 0.5, 0.5, 1, at * 9); }
    ctx.restore();
    letters(ctx, 'ALLEY-OOP!', S.oop, 0, 0, t, (i, n, tt, o) => {
      const d = clamp((tt - 0.12 - i * 0.03) / 0.35);
      o[0] = 0; o[1] = -(1 - easeOutBounce(d)) * 260; o[2] = 1; o[3] = d > 0 ? 1 : 0;
      if (d >= 1) o[1] = Math.sin(tt * 6 + i * 0.7) * 5;
    });
    sparkleField(ctx, 0, 0, 440, 60, t, 14, b.seed, ['#fff', '#8ff0ff', '#ff9aff'], 20, 4, 1.4);
    tagPill(ctx, b, 96);
  },
  three(ctx, b, k) {
    const t = b.t;
    const txt = b.text || 'FROM DOWNTOWN!';
    const tw = textWidth(txt, S.three);
    rayBurst(ctx, -tw / 2 - 20, 0, 560 * LK(b), 14, -t * 0.7, 0x3cff5a, null, 0.55 * k.a * LK(b));
    // number badge
    const bx = -tw / 2 - 90;
    const pop = 1 + 0.12 * Math.sin(t * 8);
    ctx.save(); ctx.translate(bx, 0); ctx.scale(pop, pop);
    nbox(ctx, -100, -100, 200, 200, 40, '#000'); nbox(ctx, -94, -94, 188, 188, 38, '#fff'); nbox(ctx, -88, -88, 176, 176, 36, '#0a8a30'); nbox(ctx, -88, -88, 176, 88, 36, '#27c845');
    T(ctx, '3', S.threeNum, 0, 6);
    ctx.restore();
    T(ctx, txt, S.three, 30, 0, 1);
    // net swish lines under the text
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 9; i++) { const nx = -tw / 2 + 120 + i * (tw / 9); ctx.globalAlpha = 0.5 * k.a; ctx.fillRect(Math.round(nx), 58 + ((i % 2) * 6), 6, 14 + Math.sin(t * 12 + i) * 4); }
    ctx.globalAlpha = k.a;
    sparkleField(ctx, 0, 0, 440, 70, t, 14, b.seed, ['#fff', '#8dff7a', '#ffd21a'], 22, 4, 1.4);
    tagPill(ctx, b, 112);
  },
  swish(ctx, b, k) {
    const t = b.t;
    const txt = b.text || 'NOTHING BUT NET!';
    const w = textWidth(txt, S.swish) + 120;
    bandOutlined(ctx, 0, 0, w, 92, 16, '#1050d0', '#0a2a90');
    T(ctx, txt, S.swish, 0, 2);
    // net hanging under the band, swaying (two sets of diagonals inside a tapering trapezoid)
    const sway = Math.sin(t * 7) * 6 * Math.max(0, 1 - t * 0.5);
    ctx.strokeStyle = '#eaf8ff'; ctx.lineWidth = 4; ctx.beginPath();
    for (let i = -4; i <= 4; i++) {
      ctx.moveTo(i * 30, 52); ctx.lineTo(i * 18 + sway, 118);
      ctx.moveTo(i * 30, 52); ctx.lineTo((i + 1) * 18 + sway - 18, 118);
    }
    for (let r = 0; r < 3; r++) { const yy = 66 + r * 20, hw = 120 - r * 14; ctx.moveTo(-hw + sway * (r / 3), yy); ctx.lineTo(hw + sway * (r / 3), yy); }
    ctx.stroke();
    sparkleField(ctx, 0, 0, w / 2, 40, t, 8, b.seed, ['#fff', '#7ad8ff'], 16, 4, 1.6);
  },
  block(ctx, b, k) {
    const t = b.t;
    rayBurst(ctx, 0, 0, 640 * LK(b), 12, 0.3, 0xff3c28, null, 0.6 * k.a * LK(b));
    // giant stop-hand slams in from the right and stays
    const hk = easeOutBack(clamp((t - 0.05) / 0.25));
    drawIcon(ctx, 'hand', 400 + (1 - hk) * 260, 0, 9, 0.5, 0.5, 1, -0.12);
    T(ctx, 'REJECTED!', S.block, -80, 0, 1);
    tagPill(ctx, b, 108);
    debris(ctx, 400, 0, Math.max(0, t - 0.2), 14, b.seed, 380, 600, ['#fff', '#ff4a3a', '#ffd21a'], 9, 0.6);
  },
  steal(ctx, b, k) {
    const t = b.t;
    const txt = b.text || 'PICKED CLEAN!';
    // speed lines streaking behind the text
    ctx.fillStyle = '#ffd0ff';
    for (let i = 0; i < 12; i++) {
      const y = -70 + i * 13 + hash(i + b.seed) * 6, len = 160 + hash(i * 3 + b.seed) * 280;
      const x = -((t * 1400 + hash(i + 4) * 800) % 1500) + 760;
      ctx.globalAlpha = 0.55 * k.a * (1 - Math.abs(y) / 110); ctx.fillRect(Math.round(x), Math.round(y), len, 4);
    }
    ctx.globalAlpha = k.a;
    T(ctx, txt, S.steal, 0, 0, 1, 1, -0.025);
    const sx = lerp(-480, 480, clamp(t / 0.5));
    if (t < 0.55) sparkle(ctx, Math.round(sx), -10, 40, 5, '#fff');
    tagPill(ctx, b, 92);
  },
  shove(ctx, b, k) {
    const t = b.t;
    for (let i = 0; i < 3; i++) pixelRing(ctx, -250, 0, 20, 360, clamp((t - i * 0.12) / 0.6), i % 2 ? '#ffd21a' : '#ff8a1f', 8);
    const j = t < 0.8 ? 5 : 0;
    T(ctx, b.text || 'SHOVED!', S.shove, (hash(Math.floor(t * 40)) - 0.5) * j, (hash(Math.floor(t * 40) + 9) - 0.5) * j, 1, 1, Math.sin(t * 30) * 0.015 * (t < 0.6 ? 1 : 0));
    tagPill(ctx, b, 88);
    debris(ctx, 0, 0, t, 12, b.seed, 460, 700, ['#fff', '#ffd21a', '#ff8a1f'], 8, 0.55);
  },
  fire(ctx, b, k) {
    const t = b.t;
    const txt = b.text || 'HEATING UP!';
    const w = textWidth(txt, S.fire);
    ctx.save(); ctx.beginPath(); ctx.rect(-w / 2 - 80, -230, w + 160, 400); ctx.clip();
    flameRow(ctx, -w / 2 - 50, 70, w + 100, 150, t, b.seed, 10, FLAME_DARK);
    flameRow(ctx, -w / 2 - 20, 76, w + 40, 100, t * 1.3 + 2, b.seed + 5, 8, FLAME_PAL);
    ctx.restore();
    const flick = ((t * 14) | 0) % 2 === 0;
    T(ctx, txt, flick ? S.fire : S.fire2, 0, 0, 1 + (flick ? 0.015 : 0));
    drawIcon(ctx, 'flame', -w / 2 - 54, -10, 4 + Math.sin(t * 12), 0.5, 0.5);
    drawIcon(ctx, 'flame', w / 2 + 54, -10, 4 + Math.cos(t * 12), 0.5, 0.5);
    tagPill(ctx, b, 118);
    sparkleField(ctx, 0, -20, w / 2, 60, t, 14, b.seed, ['#ffd21a', '#ff8a1f', '#fff'], 16, 4, 2);
  },
  fireOut(ctx, b, k) {
    const t = b.t;
    const txt = b.text || 'COOLED OFF';
    // drips + steam
    for (let i = 0; i < 9; i++) {
      const dx = (i - 4) * 70 + hash(i + b.seed) * 30, ph = fract(t * 0.9 + hash(i * 2 + 1));
      drawIcon(ctx, 'drop', dx, 30 + ph * 90, 2.2, 0.5, 0.5, (1 - ph) * k.a);
    }
    ctx.globalAlpha = 0.5 * k.a; ctx.fillStyle = '#b8d8f0';
    for (let i = 0; i < 8; i++) { const ph = fract(t * 0.6 + hash(i + 3)); ctx.fillRect(Math.round((i - 4) * 80 + hash(i) * 40), Math.round(-30 - ph * 90), 14 + ph * 20, 14 + ph * 20); }
    ctx.globalAlpha = k.a;
    T(ctx, txt, S.fireOut, 0, 0, 1);
    tagPill(ctx, b, 80);
  },
  goaltend(ctx, b, k) {
    const t = b.t;
    const w = 900;
    const sx = (t * 160) % 56;
    ctx.save(); ctx.beginPath(); ctx.rect(-w / 2, -84, w, 168); ctx.clip();
    ctx.fillStyle = '#101018'; ctx.fillRect(-w / 2, -84, w, 168);
    ctx.fillStyle = '#f4f4f4';
    for (let x = -w / 2 - 60 + sx; x < w / 2 + 60; x += 56) { ctx.beginPath(); ctx.moveTo(x, -84); ctx.lineTo(x + 28, -84); ctx.lineTo(x + 28 - 40, 84); ctx.lineTo(x - 40, 84); ctx.fill(); }
    ctx.restore();
    bandOutlined(ctx, 0, 0, 800, 100, 0, '#c01818', '#901010');
    const alt = ((t * 10) | 0) % 2 === 0;
    T(ctx, 'GOALTENDING!', alt ? S.goal : S.goalAlt, 50, 2);
    drawIcon(ctx, 'whistle', -330, 0, 3.4, 0.5, 0.5, 1, Math.sin(t * 24) * 0.12);
  },
  shotclock(ctx, b, k) {
    const t = b.t;
    const on = ((t * 12) | 0) % 2 === 0;
    bandOutlined(ctx, 0, 0, 900, 118, 14, on ? '#ff3a2a' : '#c01810', on ? '#c01810' : '#8a0c08');
    T(ctx, 'SHOT CLOCK!', S.shotclock, 60, 2, 1);
    drawIcon(ctx, 'clock', -340, 0, 4.2, 0.5, 0.5, 1, Math.sin(t * 40) * 0.18);
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 4; i++) { const a = -2.2 + i * 0.5; ctx.fillRect(Math.round(-340 + Math.cos(a) * 66), Math.round(Math.sin(a) * 66), 8, 8 + (on ? 6 : 0)); }
  },
  buzzerBeater(ctx, b, k) {
    const t = b.t, W = 1000;
    rayBurst(ctx, 0, 0, 820, 22, t * 1.1, 0xff3214, 0xffe63c, 0.65 * k.a);
    flameRow(ctx, -420, 74, 840, 90, t, b.seed, 10, FLAME_DARK);
    // clock icons + bolts
    drawIcon(ctx, 'bolt', -470, -10, 6, 0.5, 0.5, 1, -0.2 + Math.sin(t * 20) * 0.05);
    drawIcon(ctx, 'bolt', 470, -10, 6, 0.5, 0.5, 1, 0.2 - Math.sin(t * 20) * 0.05);
    const j = t < 1.0 ? 3 : 0;
    T(ctx, 'BUZZER BEATER!', S.buzzer, (hash(Math.floor(t * 40)) - 0.5) * j, (hash(Math.floor(t * 40) + 7) - 0.5) * j, 1);
    bandOutlined(ctx, 0, 92, 300, 52, 14, '#101018', '#000', '#ffd21a');
    drawIcon(ctx, 'clock', -100, 92, 1.7);
    T(ctx, '0.0', S.slamSub, 30, 93);
    tagPill(ctx, b, 158);
    sparkleField(ctx, 0, 0, 480, 80, t, 24, b.seed, ['#fff', '#ffd21a', '#ff5a2a'], 26, 4, 2);
    debris(ctx, 0, 0, t, 40, b.seed, 700, 700, ['#ffd21a', '#ff3a2a', '#fff', '#7ad8ff'], 10, 1.3);
  },
  overtime(ctx, b, k) {
    const t = b.t;
    for (let i = 0; i < 4; i++) pixelRing(ctx, 0, 0, 30, 640, fract(t * 0.7 + i * 0.25), i % 2 ? '#ff9aff' : '#ffd21a', 8);
    rayBurst(ctx, 0, 0, 820, 24, -t * 0.4, 0xd23cff, 0xffd21e, 0.55 * k.a);
    letters(ctx, b.text || 'OVERTIME!', S.ot, 0, 0, t, (i, n, tt, o) => { o[0] = 0; o[1] = Math.sin(tt * 7 - i * 0.55) * 11; o[2] = 1 + 0.04 * Math.sin(tt * 9 + i); o[3] = 1; });
    sparkleField(ctx, 0, 0, 480, 90, t, 22, b.seed, ['#fff', '#ffd21a', '#ff9aff'], 26, 4, 1.8);
    debris(ctx, 0, 0, t, 30, b.seed, 650, 500, ['#ffd21a', '#ff9aff', '#fff', '#8ff0ff'], 10, 1.4);
  },
  tipoff(ctx, b, k) {
    const t = b.t;
    rayBurst(ctx, 0, 0, 820 * LK(b), 20, t * 0.5, 0xffd628, null, 0.5 * k.a * LK(b));
    const bounce = Math.abs(Math.sin(t * 5)) * 70;
    drawIcon(ctx, 'ball', 0, -130 - bounce * 0.4 + 40, 3.6, 0.5, 1, 1, t * 5);
    T(ctx, b.text || 'TIP OFF!', S.tip, 0, 36, 1);
    sparkleField(ctx, 0, 20, 360, 70, t, 12, b.seed, ['#fff', '#ffd21a'], 20, 4, 1.4);
  },
  quarterStart(ctx, b, k) { bandBanner(ctx, b, k, '#103a9a', '#0a2060', b.text || 'QUARTER', '#4a8aff'); },
  quarterEnd(ctx, b, k) { bandBanner(ctx, b, k, '#a01020', '#600810', b.text || 'END OF QUARTER', '#ff5a4a'); },
  lastMinute(ctx, b, k) { bandBanner(ctx, b, k, '#a86400', '#603400', b.text || '1 MINUTE LEFT', '#ffc040', 'clock'); },
  final(ctx, b, k) {
    const t = b.t;
    rayBurst(ctx, 0, 0, 1000, 28, t * 0.3, 0xffc828, null, 0.6 * k.a);
    drawIcon(ctx, 'trophy', -480, 0, 7, 0.5, 0.5, 1, -0.08);
    drawIcon(ctx, 'trophy', 480, 0, 7, 0.5, 0.5, 1, 0.08);
    letters(ctx, b.text || 'FINAL', S.final, 0, 0, t, (i, n, tt, o) => { const d = clamp((tt - i * 0.08) / 0.4); o[0] = 0; o[1] = -(1 - easeOutBounce(d)) * 200 + Math.sin(tt * 4 + i) * 3 * d; o[2] = 1; o[3] = d > 0 ? 1 : 0; });
    sparkleField(ctx, 0, 0, 520, 100, t, 30, b.seed, ['#fff', '#ffd21a', '#ff8a1f'], 28, 5, 1.5);
    debris(ctx, 0, -60, t % 1.4, 36, b.seed + Math.floor(t / 1.4), 760, 700, ['#ffd21a', '#ff3a2a', '#fff', '#7ad8ff', '#7aff6a'], 12, 1.3);
  },
  streak(ctx, b, k) {
    const t = b.t;
    const txt = b.text || '3 IN A ROW';
    const w = textWidth(txt, S.streak) + 150;
    bandOutlined(ctx, 0, 0, w, 78, 12, '#6a1a00', '#401000');
    T(ctx, txt, S.streak, 0, 2);
    drawIcon(ctx, 'flame', -w / 2 + 34, -4, 2.6 + Math.sin(t * 12) * 0.2);
    drawIcon(ctx, 'flame', w / 2 - 34, -4, 2.6 + Math.cos(t * 12) * 0.2);
    sparkleField(ctx, 0, 0, w / 2, 32, t, 6, b.seed, ['#ffd21a', '#fff'], 14, 3, 1.6);
  },
  comeback(ctx, b, k) {
    const t = b.t;
    ctx.save(); ctx.beginPath(); ctx.rect(-640, -150, 1280, 300); ctx.clip();
    for (let i = 0; i < 12; i++) { const ph = fract(t * 0.8 + i / 12), x = (i - 5.5) * 100 + hash(i) * 30; drawIcon(ctx, 'arrowUp', x, 100 - ph * 240, 2.4, 0.5, 0.5, Math.sin(ph * Math.PI) * 0.8 * k.a); }
    ctx.restore();
    T(ctx, 'COMEBACK!', S.comeback, 0, 0, 1);
    tagPill(ctx, b, 100);
    sparkleField(ctx, 0, 0, 420, 60, t, 14, b.seed, ['#fff', '#7aff3a', '#ffd21a'], 20, 4, 1.5);
  },
  brick(ctx, b, k) {
    const t = b.t;
    T(ctx, 'BRICK!', S.brick, 0, 0, 1, 1, Math.sin(t * 22) * 0.02 * (t < 0.5 ? 1 : 0));
    // falling bricks
    for (let i = 0; i < 9; i++) {
      const bx = (i - 4) * 56 + hash(i + b.seed) * 20, tt = Math.max(0, t - 0.1 - hash(i * 2) * 0.2), by = 50 + tt * tt * 700;
      if (by > 260) continue;
      ctx.fillStyle = '#000'; ctx.fillRect(Math.round(bx) - 3, Math.round(by) - 3, 38, 22);
      ctx.fillStyle = '#c04a28'; ctx.fillRect(Math.round(bx), Math.round(by), 32, 16); ctx.fillStyle = '#e08050'; ctx.fillRect(Math.round(bx), Math.round(by), 32, 4);
    }
  },
  reb(ctx, b, k) { T(ctx, b.text || 'REBOUND!', S.reb, 0, 0, 1); },
  perfect(ctx, b, k) {
    const t = b.t;
    T(ctx, b.text || 'PERFECT!', S.perfect, 0, 0, 1);
    sparkleField(ctx, 0, 0, 220, 36, t, 10, b.seed, ['#fff', '#ffd21a'], 18, 4, 2.2);
  },
  bigshove(ctx, b, k) {
    const t = b.t;
    // starburst "POW" behind
    const pk = easeOutBack(clamp(t / 0.25));
    ctx.save(); ctx.scale(pk, pk);
    ctx.globalAlpha = 0.9 * k.a;
    const pts = 16;
    ctx.beginPath();
    for (let i = 0; i < pts * 2; i++) { const a = (i / (pts * 2)) * TAU + t * 0.3, r = i % 2 ? 150 : 230; const px = Math.cos(a) * r * 1.9, py = Math.sin(a) * r * 0.75; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
    ctx.closePath(); ctx.fillStyle = '#ffd21a'; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = '#000'; ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = k.a;
    // squash & stretch: smashed flat, springs back
    const sq = t < 0.12 ? 0.2 : t < 0.5 ? lerp(0.2, 1, easeOutElastic((t - 0.12) / 0.38)) : 1;
    ctx.save(); ctx.scale(1 + (1 - sq) * 0.6, sq);
    T(ctx, b.text || 'FLATTENED!', S.bigshove, 0, 0, 1);
    ctx.restore();
    // dust puffs
    ctx.fillStyle = '#d8d0c0';
    for (let i = 0; i < 10; i++) {
      const dir = i < 5 ? -1 : 1, ph = clamp((t - 0.1) / 0.8), x = dir * (160 + (i % 5) * 60 + ph * 220), y = 70 - Math.sin(ph * Math.PI) * 20 - (i % 3) * 8;
      ctx.globalAlpha = (1 - ph) * 0.8 * k.a; const s = 16 + ph * 26;
      ctx.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s);
    }
    ctx.globalAlpha = k.a;
    tagPill(ctx, b, 118);
  },
  shatter(ctx, b, k) {
    const t = b.t;
    // glass shards fly outward
    for (let i = 0; i < 22; i++) {
      const a = hash(i * 3.7 + b.seed) * TAU, v = 240 + hash(i * 9.1) * 520, tt = Math.min(t, 1.0);
      const x = Math.cos(a) * v * tt * 1.2, y = Math.sin(a) * v * tt * 0.7 + 380 * tt * tt;
      const s = 14 + hash(i + 12) * 26;
      ctx.save(); ctx.translate(x, y); ctx.rotate(tt * (hash(i) - 0.5) * 12);
      ctx.globalAlpha = k.a * (1 - tt * 0.6);
      ctx.fillStyle = i % 3 ? '#bff4ff' : '#ffffff';
      ctx.beginPath(); ctx.moveTo(-s / 2, s / 2); ctx.lineTo(s / 2, s / 3); ctx.lineTo(0, -s / 2); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#046a9a'; ctx.lineWidth = 3; ctx.stroke();
      ctx.restore();
    }
    ctx.globalAlpha = k.a;
    const cr = clamp((t - 0.05) / 0.2);
    T(ctx, b.text || 'BACKBOARD DOWN!', S.shatter, 0, 0, 1);
    // crack lines through the text
    ctx.strokeStyle = '#000'; ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-60, -80 * cr); ctx.lineTo(-30, -20 * cr); ctx.lineTo(-90, 20 * cr); ctx.lineTo(-40, 80 * cr);
    ctx.moveTo(120, -80 * cr); ctx.lineTo(90, -10 * cr); ctx.lineTo(150, 30 * cr); ctx.lineTo(110, 80 * cr);
    ctx.stroke();
    sparkleField(ctx, 0, 0, 460, 70, t, 14, b.seed, ['#fff', '#8ae8ff'], 22, 4, 1.8);
    tagPill(ctx, b, 108);
  },
  readygo(ctx, b, k) {
    const t = b.t;
    const txt = b.text || 'GO!';
    const go = /GO/i.test(txt);
    const st = go ? S.go : S.num;
    const pk = easeOutBack(clamp(t / 0.22), 2.2);
    const sc = (go ? 1 : 1) * (t < 0.22 ? lerp(2.6, 1, easeOutCubic(t / 0.22)) : 1 + 0.05 * Math.sin(t * 6));
    for (let i = 0; i < 2; i++) pixelRing(ctx, 0, 0, 60, go ? 700 : 480, clamp((t - i * 0.12) / 0.55), go ? '#7aff6a' : '#ffd21a', 10);
    if (go) rayBurst(ctx, 0, 0, 700 * LK(b), 20, t * 1.2, 0x3cff5a, null, 0.5 * k.a * LK(b));
    T(ctx, txt, st, 0, 0, sc * (pk < 1 ? 1 : 1));
    if (go) sparkleField(ctx, 0, 0, 380, 160, t, 20, b.seed, ['#fff', '#7aff6a', '#ffd21a'], 26, 5, 2);
  },
};

function bandBanner(ctx, b, k, c1, c2, txt, accent, iconName) {
  const t = b.t, W = view.W;
  const grow = easeOutCubic(clamp(t / 0.3));
  const w = W * 0.62 * grow;
  bandOutlined(ctx, 0, 0, w, 130, 36, c1, c2);
  ctx.fillStyle = accent; ctx.fillRect(Math.round(-w / 2 + 50), 60, Math.round(w - 100), 5);
  ctx.fillRect(Math.round(-w / 2 + 50), -65, Math.round(w - 100), 5);
  if (grow > 0.7) {
    T(ctx, txt, S.band, 0, -12, 1);
    if (iconName) { drawIcon(ctx, iconName, -textWidth(txt, S.band) / 2 - 56, -12, 3.2); }
    drawText(ctx, b.sub || 'RIM RIOT STREET LEAGUE', S.bandSub, 0, 40, 0.5, 0.5, 1, 0.9);
  }
  // sweeping highlight
  ctx.save(); ctx.beginPath(); ctx.rect(-w / 2, -65, w, 130); ctx.clip();
  const sx = lerp(-w / 2 - 100, w / 2 + 100, fract(t * 0.9));
  ctx.globalAlpha = 0.18 * k.a; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(sx, -65); ctx.lineTo(sx + 50, -65); ctx.lineTo(sx + 10, 65); ctx.lineTo(sx - 40, 65); ctx.fill();
  ctx.restore();
}

// ---- definitions ---------------------------------------------------------------------------------------------------------
// slot: major | minor | band | centre.  inT: stamp | pop | slideL | slideR | drop | rise | band.  outT: whoosh | shrink | up | fade
const DEFS = {
  slam: { slot: 'major', prio: 60, hold: 1.25, tin: 0.34, tout: 0.3, inT: 'stamp', outT: 'whoosh', shake: 12, flash: '#fff' },
  oop: { slot: 'major', prio: 62, hold: 1.35, tin: 0.3, tout: 0.3, inT: 'rise', outT: 'up', shake: 4 },
  three: { slot: 'major', prio: 50, hold: 1.1, tin: 0.3, tout: 0.28, inT: 'slideL', outT: 'whoosh', shake: 5 },
  swish: { slot: 'minor', prio: 30, hold: 0.9, tin: 0.26, tout: 0.24, inT: 'pop', outT: 'shrink', shake: 0 },
  block: { slot: 'major', prio: 55, hold: 1.1, tin: 0.26, tout: 0.28, inT: 'stamp', outT: 'whoosh', shake: 10 },
  steal: { slot: 'major', prio: 45, hold: 1.0, tin: 0.26, tout: 0.26, inT: 'slideR', outT: 'whoosh', shake: 3 },
  shove: { slot: 'minor', prio: 35, hold: 0.9, tin: 0.22, tout: 0.24, inT: 'stamp', outT: 'shrink', shake: 8 },
  fire: { slot: 'major', prio: 70, hold: 1.5, tin: 0.34, tout: 0.3, inT: 'pop', outT: 'up', shake: 6 },
  fireOut: { slot: 'minor', prio: 30, hold: 1.0, tin: 0.3, tout: 0.3, inT: 'rise', outT: 'fade', shake: 0 },
  goaltend: { slot: 'major', prio: 56, hold: 1.2, tin: 0.24, tout: 0.26, inT: 'slideL', outT: 'whoosh', shake: 5 },
  shotclock: { slot: 'major', prio: 58, hold: 1.1, tin: 0.2, tout: 0.24, inT: 'stamp', outT: 'shrink', shake: 8, flash: '#ff3a2a', edge: '#ff1a10' },
  buzzerBeater: { slot: 'major', prio: 95, hold: 1.9, tin: 0.34, tout: 0.34, inT: 'stamp', outT: 'whoosh', shake: 16, flash: '#fff' },
  overtime: { slot: 'major', prio: 90, hold: 1.9, tin: 0.38, tout: 0.34, inT: 'pop', outT: 'shrink', shake: 8, flash: '#fff' },
  tipoff: { slot: 'major', prio: 80, hold: 1.3, tin: 0.3, tout: 0.3, inT: 'pop', outT: 'up', shake: 0 },
  quarterStart: { slot: 'band', prio: 40, hold: 1.3, tin: 0.34, tout: 0.3, inT: 'band', outT: 'fade', shake: 0 },
  quarterEnd: { slot: 'band', prio: 40, hold: 1.5, tin: 0.34, tout: 0.3, inT: 'band', outT: 'fade', shake: 0 },
  lastMinute: { slot: 'band', prio: 35, hold: 1.4, tin: 0.34, tout: 0.3, inT: 'band', outT: 'fade', shake: 0 },
  final: { slot: 'major', prio: 100, hold: 2.8, tin: 0.4, tout: 0.4, inT: 'pop', outT: 'shrink', shake: 10, flash: '#fff' },
  streak: { slot: 'minor', prio: 32, hold: 1.0, tin: 0.26, tout: 0.24, inT: 'slideR', outT: 'whoosh', shake: 0 },
  comeback: { slot: 'major', prio: 54, hold: 1.4, tin: 0.3, tout: 0.3, inT: 'pop', outT: 'up', shake: 4 },
  brick: { slot: 'minor', prio: 22, hold: 0.8, tin: 0.2, tout: 0.24, inT: 'drop', outT: 'fade', shake: 0 },
  reb: { slot: 'minor', prio: 10, hold: 0.55, tin: 0.16, tout: 0.2, inT: 'pop', outT: 'fade', shake: 0 },
  perfect: { slot: 'minor', prio: 20, hold: 0.7, tin: 0.2, tout: 0.22, inT: 'pop', outT: 'up', shake: 0 },
  bigshove: { slot: 'major', prio: 58, hold: 1.2, tin: 0.2, tout: 0.28, inT: 'stamp', outT: 'shrink', shake: 14, flash: '#fff' },
  shatter: { slot: 'major', prio: 75, hold: 1.4, tin: 0.26, tout: 0.3, inT: 'stamp', outT: 'whoosh', shake: 16, flash: '#bff4ff' },
  readygo: { slot: 'centre', prio: 50, hold: 0.6, tin: 0.18, tout: 0.2, inT: 'none', outT: 'fade', shake: 0 },
};
const FALLBACK = { slot: 'minor', prio: 20, hold: 0.9, tin: 0.24, tout: 0.24, inT: 'pop', outT: 'fade', shake: 0 };
DRAW.fallback = (ctx, b) => { T(ctx, b.text || b.key.toUpperCase(), S.swish, 0, 0); };

// Slot layout (reference units, scoreboard + shot clock end at y~190): minor strips hug the top edge, major banners sit
// just below them, bands/countdown at the top third. In live play banners are drawn smaller and placed beside the action.
const SLOT_Y = { major: 332, minor: 252, band: 332, centre: 242 };
// rough unscaled footprint (w, h) per call, used to dodge the action
const BOX = {
  slam: [900, 220], oop: [820, 180], three: [960, 230], swish: [680, 190], block: [920, 190], steal: [720, 170], shove: [420, 150],
  fire: [950, 240], fireOut: [440, 170], goaltend: [900, 120], shotclock: [980, 130], buzzerBeater: [1000, 260], overtime: [800, 190],
  tipoff: [640, 240], final: [1100, 260], streak: [520, 90], comeback: [760, 220], brick: [380, 170], reb: [320, 70], perfect: [340, 80],
  bigshove: [1050, 270], shatter: [960, 220], readygo: [260, 200],
};
const LIVE_SCALE = { major: 0.8, minor: 0.88, band: 0.85, centre: 0.66 };
// calls that stay full-size and centred even in live play (big moments)
const BIG = new Set(['buzzerBeater', 'overtime', 'final']);

// ---- engine -------------------------------------------------------------------------------------------------------------------
const POOL = 12;
function blank() {
  return { state: 0, key: '', def: null, draw: null, slot: 'minor', prio: 0, t: 0, qAge: 0, hold: 1, holdK: 1, scale: 1, xOff: 0, live: false, focus: -1, seed: 1, text: null, sub: null, pname: null, abbr: null, teamHex: 0xffd21a, teamLum: 0.5 };
}
export function createCalls() {
  const pool = [];
  for (let i = 0; i < POOL; i++) pool.push(blank());
  const slots = { major: null, minor: null, band: null, centre: null };
  let seedCounter = 1;
  let screenFlash = 0, flashCol = '#fff', edge = 0, edgeCol = '#f00';
  let probe = null; // { live(): bool, avoid(out): n }  set by the UI: what is on screen right now
  const av = new Float32Array(8 * 5);
  const k = { t: 0, u: 1, o: 0, a: 1, W: 1920, H: 1080 };

  function alloc() { for (let i = 0; i < POOL; i++) if (pool[i].state === 0) return pool[i]; return null; }
  function queued(slot) { let n = 0; for (let i = 0; i < POOL; i++) if (pool[i].state === 1 && pool[i].slot === slot) n++; return n; }
  function bestQueued(slot) {
    let best = null;
    for (let i = 0; i < POOL; i++) {
      const b = pool[i];
      if (b.state !== 1 || b.slot !== slot) continue;
      if (!best || b.prio > best.prio || (b.prio === best.prio && b.qAge > best.qAge)) best = b;
    }
    return best;
  }
  /** Pick the horizontal offset whose footprint overlaps the least action (heads of players, weighted for the named one). */
  function placeX(b, W) {
    const box = BOX[b.key];
    if (!probe || !box) return 0;
    const n = probe.avoid(av, b.focus);
    if (!n) return 0;
    const bw = box[0] * b.scale, bh = box[1] * b.scale;
    const y0 = SLOT_Y[b.slot] - bh / 2, y1 = y0 + bh;
    let best = 0, bestS = 1e18;
    const cands = [0, -0.2, 0.2, -0.32, 0.32];
    for (let c = 0; c < cands.length; c++) {
      let off = cands[c] * W;
      const cx = W / 2 + off;
      if (cx - bw / 2 < 24) off += 24 - (cx - bw / 2);
      if (cx + bw / 2 > W - 24) off -= cx + bw / 2 - (W - 24);
      const x0 = W / 2 + off - bw / 2, x1 = x0 + bw;
      let s = Math.abs(cands[c]) * 4000; // prefer the centre when nothing is in the way
      for (let i = 0; i < n; i++) {
        const o = i * 5;
        const ox = Math.min(x1, av[o + 2]) - Math.max(x0, av[o]), oy = Math.min(y1, av[o + 3]) - Math.max(y0, av[o + 1]);
        if (ox > 0 && oy > 0) s += ox * oy * av[o + 4];
      }
      if (s < bestS) { bestS = s; best = off; }
    }
    return best;
  }
  function activate(b) {
    b.state = 2; b.t = 0;
    slots[b.slot] = b;
    // live play (not break/final): smaller banners, shorter holds, dodge the action
    b.live = !!(probe && probe.live()) && !BIG.has(b.key);
    b.scale = b.live ? (LIVE_SCALE[b.slot] || 1) : 1;
    b.holdK = b.live && b.slot !== 'centre' ? 0.78 : 1;
    b.xOff = b.live && b.slot !== 'centre' ? placeX(b, view.W) : 0;
    if (b.def.flash) { screenFlash = b.live ? 0.4 : 1; flashCol = b.def.flash; }
    if (b.def.edge) { edge = b.live ? 1.0 : 1.6; edgeCol = b.def.edge; }
  }
  function release(b) { b.state = 0; if (slots[b.slot] === b) slots[b.slot] = null; }

  function push(key, info) {
    const def = DEFS[key] || FALLBACK;
    // drop duplicates fired within a short time
    for (let i = 0; i < POOL; i++) {
      const o = pool[i];
      if (o.state && o.key === key && o.text === info.text && o.pname === info.pname && (o.state === 1 || o.t < 0.4)) return;
    }
    const slot = def.slot;
    let b = alloc();
    if (!b) { // pool exhausted: drop the lowest priority queued entry
      let low = null;
      for (let i = 0; i < POOL; i++) if (pool[i].state === 1 && (!low || pool[i].prio < low.prio)) low = pool[i];
      if (!low || low.prio > def.prio) return;
      low.state = 0; b = low;
    }
    b.key = key; b.def = def; b.draw = DRAW[key] || DRAW.fallback; b.slot = slot; b.prio = def.prio;
    b.hold = def.hold; b.seed = (seedCounter++ * 7.31) % 97; b.qAge = 0; b.t = 0;
    b.focus = info.focus != null ? info.focus : -1;
    b.text = info.text || null; b.sub = info.sub || null; b.pname = info.pname || null; b.abbr = info.abbr || null;
    b.teamHex = info.teamHex; b.teamLum = info.teamLum;
    b.state = 1;
    const cur = slots[slot];
    if (!cur) { activate(b); return; }
    // preempt only for clearly more important calls: the current banner jumps straight to its exit
    if (def.prio >= cur.prio + 20 && cur.t > 0.15) cur.hold = Math.max(0, (cur.t - cur.def.tin) / cur.holdK);
    // keep the queue short: at most 3 per slot, evict the weakest
    if (queued(slot) > 3) {
      let low = null;
      for (let i = 0; i < POOL; i++) { const o = pool[i]; if (o.state === 1 && o.slot === slot && (!low || o.prio < low.prio || (o.prio === low.prio && o.qAge > low.qAge))) low = o; }
      if (low) low.state = 0;
    }
  }

  function update(dt) {
    if (screenFlash > 0) screenFlash = Math.max(0, screenFlash - dt * 4.5);
    if (edge > 0) edge = Math.max(0, edge - dt);
    for (let i = 0; i < POOL; i++) {
      const b = pool[i];
      if (b.state === 1) {
        b.qAge += dt;
        if (b.qAge > 2.2 && b.prio < 80) b.state = 0; // stale, drop it
      } else if (b.state === 2) {
        b.t += dt;
        const tot = b.def.tin + b.hold * b.holdK * (queued(b.slot) > 0 ? 0.62 : 1) + b.def.tout;
        if (b.t >= tot) { release(b); const nx = bestQueued(b.slot); if (nx) activate(nx); }
      }
    }
    // a promoted entry may be waiting for a free slot
    for (const s of ['major', 'minor', 'band', 'centre']) if (!slots[s]) { const nx = bestQueued(s); if (nx) activate(nx); }
  }

  function clear() { for (let i = 0; i < POOL; i++) pool[i].state = 0; slots.major = slots.minor = slots.band = slots.centre = null; screenFlash = 0; edge = 0; }
  function busy() { return !!(slots.major || slots.minor || slots.band || slots.centre); }

  function drawBanner(ctx, b, W, H) {
    const d = b.def;
    const hold = b.hold * b.holdK * (queued(b.slot) > 0 ? 0.62 : 1);
    const t = b.t;
    const u = clamp(t / d.tin);
    const o = clamp((t - d.tin - hold) / d.tout);
    let sx = 1, sy = 1, ox = 0, oy = 0, a = 1;
    switch (d.inT) {
      case 'stamp': { const e = easeOutCubic(u); sx = sy = lerp(b.live ? 1.7 : 2.8, 1, e); a = clamp(u * 3); break; }
      case 'pop': { const e = easeOutBack(u, 2.2); sx = sy = Math.max(0.01, e); a = clamp(u * 3); break; }
      case 'slideL': { const e = easeOutBack(u, 1.2); ox = (1 - e) * -W * 0.7; a = clamp(u * 4); break; }
      case 'slideR': { const e = easeOutBack(u, 1.2); ox = (1 - e) * W * 0.7; a = clamp(u * 4); break; }
      case 'drop': { const e = easeOutBounce(u); oy = (1 - e) * -260; a = clamp(u * 4); break; }
      case 'rise': { const e = easeOutCubic(u); oy = (1 - e) * 140; a = clamp(u * 3); break; }
      case 'band': { a = clamp(u * 4); break; }
      default: break;
    }
    if (o > 0) {
      switch (d.outT) {
        case 'whoosh': { const e = easeInCubic(o); ox += e * W * 0.9; sx *= 1 + e * 0.8; a *= 1 - clamp(o * 1.4); break; }
        case 'shrink': { const e = easeInCubic(o); sx *= 1 - e; sy *= 1 - e * 0.9; a *= 1 - clamp(o * 1.2 - 0.2); break; }
        case 'up': { const e = easeInCubic(o); oy -= e * 160; a *= 1 - e; break; }
        default: a *= 1 - o; break;
      }
    }
    // shake right after impact
    let shx = 0, shy = 0;
    if (d.shake && t < 0.6) { const amp = d.shake * (1 - t / 0.6) * (t > d.tin * 0.5 ? 1 : 0.2); const f = Math.floor(t * 50); shx = (hash(f) - 0.5) * 2 * amp; shy = (hash(f + 31) - 0.5) * 2 * amp; }
    const y = SLOT_Y[b.slot];
    const x = W / 2 + b.xOff;
    ctx.save();
    ctx.translate(Math.round(x + ox * b.scale + shx), Math.round(y + oy * b.scale + shy));
    sx *= b.scale; sy *= b.scale;
    if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
    ctx.globalAlpha = a;
    k.t = t; k.u = u; k.o = o; k.a = a; k.W = W; k.H = H;
    b.draw(ctx, b, k);
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function draw(ctx, W, H) {
    if (screenFlash > 0) { ctx.globalAlpha = screenFlash * 0.55; ctx.fillStyle = flashCol; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    if (edge > 0) {
      const pulse = (Math.sin(edge * 30) * 0.5 + 0.5) * Math.min(1, edge);
      ctx.globalAlpha = pulse * 0.45; ctx.fillStyle = edgeCol;
      ctx.fillRect(0, 0, W, 26); ctx.fillRect(0, H - 26, W, 26); ctx.fillRect(0, 0, 26, H); ctx.fillRect(W - 26, 0, 26, H);
      ctx.globalAlpha = 1;
    }
    if (slots.band) drawBanner(ctx, slots.band, W, H);
    if (slots.minor) drawBanner(ctx, slots.minor, W, H);
    if (slots.major) drawBanner(ctx, slots.major, W, H);
    if (slots.centre) drawBanner(ctx, slots.centre, W, H);
  }
  return { push, update, draw, clear, busy, DEFS, setProbe(p) { probe = p; } };
}

// ---- warm-up ---------------------------------------------------------------------------------------------------------------
/**
 * Tasks (each `(ctx) => void`) that draw every banner once into a scratch context so all its sprites are cached:
 * every key, every text variant the game sends, and the player/team tag pills.
 */
export function callWarmTasks(teams, players) {
  const tasks = [];
  const base = { focus: -1, text: null, sub: null, pname: 'ANVIL', abbr: 'HAM', teamHex: 0x1d4ed8, teamLum: 0.2 };
  // draw at two ages so flickering styles (fire, goaltend) render both variants
  const drawKey = (key, over) => (ctx) => {
    const cs = createCalls();
    cs.push(key, Object.assign({}, base, over));
    cs.update(0.5); cs.draw(ctx, view.W, view.H);
    cs.update(0.14); cs.draw(ctx, view.W, view.H);
  };
  const variants = {
    slam: Object.values(DUNKS).map((d) => d.call).concat(['SLAM']),
    streak: ['2 IN A ROW', '3 IN A ROW', '4 IN A ROW'],
    quarterStart: ['QUARTER 2', 'QUARTER 3', 'QUARTER 4', 'OVERTIME', 'OVERTIME 2'],
    quarterEnd: ['Q1', 'Q2', 'Q3', 'Q4', 'OT', '2OT', '3OT'],
    readygo: ['3', '2', '1', 'GO!'],
    fire: ['HEATING UP', 'ON FIRE'],
    bigshove: ['FLATTENED!'],
    tipoff: ["LET'S RIOT!"],
    lastMinute: ['1 MINUTE LEFT'],
  };
  for (const key of Object.keys(DEFS)) {
    const vs = variants[key];
    if (vs) for (const text of vs) tasks.push(drawKey(key, { text })); else tasks.push(drawKey(key, {}));
    if (vs && key !== 'slam' && key !== 'readygo') tasks.push(drawKey(key, {}));
  }
  // team abbr + player short name pills (light / dark text depending on the team colour)
  for (let ti = 0; ti < teams.length; ti++) {
    for (const id of teams[ti].players) {
      const pl = players[id];
      if (!pl) continue;
      const hex = teams[ti].home.primary;
      const r = (hex >> 16) & 255, g = (hex >> 8) & 255, b = hex & 255;
      tasks.push(drawKey('steal', { pname: pl.short, abbr: teams[ti].abbr, teamHex: hex, teamLum: (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 }));
    }
  }
  return tasks;
}
