// Controls reference widgets: keycaps, gamepad buttons and the per-player controls card.
import { humanCol } from './view.js';
import { style, drawText, textWidth } from './text.js';
import { nbox, TAU } from './gfx.js';
import { ST, humanTag } from './uikit.js';

const S_KEY = style({ px: 4, font: 'std', fill: '#10162e', gap: 1 });
const S_KEYS = style({ px: 3, font: 'std', fill: '#10162e', gap: 1 });
const S_PADL = style({ px: 3, font: 'std', fill: '#fff', outline: '#000', ow: 1.2, gap: 1 });
const S_ACT = style({ px: 4, font: 'std', fill: '#fff', outline: '#000', ow: 1.6, gap: 1 });
const S_COLH = style({ px: 3, font: 'std', fill: '#8fa0e8', gap: 1 });
const S_SUB = style({ px: 2, font: 'std', fill: '#9fb0f0', gap: 1 });

/** One keycap with its left edge at x, vertically centred on y. Returns its width. */
export function keycap(ctx, label, x, y, minW = 52) {
  const st = label.length > 3 ? S_KEYS : S_KEY;
  const w = Math.max(minW, textWidth(label, st) + 26), h = 52;
  nbox(ctx, x - 2, y - h / 2 - 2, w + 4, h + 10, 6, '#000');
  nbox(ctx, x, y - h / 2 + 6, w, h, 5, '#59629a');           // key side / shadow
  nbox(ctx, x, y - h / 2, w, h, 5, '#f4f6ff');                // key top
  nbox(ctx, x + 3, y - h / 2 + 3, w - 6, h - 12, 3, '#dfe5ff');
  drawText(ctx, label, st, x + w / 2, y - 3, 0.5, 0.5);
  return w;
}

const PAD_COL = { A: '#2fcf4a', B: '#e8392f', X: '#2f7ae8', Y: '#f0c020' };
/** Round gamepad face button / shoulder button / stick glyph centred at cx,cy. */
export function padButton(ctx, name, cx, cy) {
  if (PAD_COL[name]) {
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(cx, cy, 27, 0, TAU); ctx.fill();
    ctx.fillStyle = PAD_COL[name]; ctx.beginPath(); ctx.arc(cx, cy, 23, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(cx - 5, cy - 7, 9, 0, TAU); ctx.fill();
    drawText(ctx, name, S_PADL, cx, cy + 1, 0.5, 0.5);
    return 54;
  }
  if (name === 'STICK') {
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(cx, cy, 27, 0, TAU); ctx.fill();
    ctx.fillStyle = '#3a4270'; ctx.beginPath(); ctx.arc(cx, cy, 23, 0, TAU); ctx.fill();
    ctx.fillStyle = '#8a96d8'; ctx.beginPath(); ctx.arc(cx, cy, 13, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(cx - 3, cy - 22, 6, 6); ctx.fillRect(cx - 3, cy + 16, 6, 6); ctx.fillRect(cx - 22, cy - 3, 6, 6); ctx.fillRect(cx + 16, cy - 3, 6, 6);
    return 54;
  }
  // shoulder / trigger label
  const w = textWidth(name, S_PADL) + 24;
  nbox(ctx, cx - w / 2 - 2, cy - 20, w + 4, 40, 8, '#000');
  nbox(ctx, cx - w / 2, cy - 18, w, 36, 7, '#6a74b0');
  nbox(ctx, cx - w / 2 + 3, cy - 18, w - 6, 16, 5, '#9aa4e0');
  drawText(ctx, name, S_PADL, cx, cy + 2, 0.5, 0.5);
  return w + 4;
}

const ROWS = [
  { act: 'MOVE', sub: '', p1: ['W', 'A', 'S', 'D'], p2: ['\u2191', '\u2190', '\u2193', '\u2192'], pad: 'STICK' },
  { act: 'SHOOT', sub: 'ALSO JUMP / BLOCK', p1: ['SPACE'], p2: ['K'], pad: 'A' },
  { act: 'PASS / STEAL', sub: '', p1: ['E'], p2: ['L'], pad: 'X' },
  { act: 'TURBO', sub: 'HOLD TO SPRINT', p1: ['SHIFT'], p2: ['J'], pad: 'RB' },
  { act: 'SHOVE', sub: 'KNOCK THEM DOWN', p1: ['Q'], p2: [';'], pad: 'B' },
];

/**
 * Controls card for one human. layouts: ['p1'] | ['p2'] | ['p1','p2'] keyboard layouts to show.
 * (x,y) top-left; returns { w, h }.
 */
export function controlsCard(ctx, x, y, hum, layouts, name = null, compact = false) {
  const cols = layouts.length;
  const rowH = compact ? 62 : 70;
  const actW = compact ? 380 : 380;
  const keyW = compact ? 280 : 320;
  const padW = 160;
  const w = 40 + actW + keyW * cols + padW + 24;
  const h = 130 + rowH * ROWS.length;
  const col = humanCol(hum);
  nbox(ctx, x - 6, y - 6, w + 12, h + 12, 12, '#000');
  nbox(ctx, x, y, w, h, 10, col);
  nbox(ctx, x + 5, y + 5, w - 10, h - 10, 8, 'rgba(8,11,32,0.94)');
  humanTag(ctx, hum, x + 62, y + 40, 76, 40);
  drawText(ctx, name ? name : (hum === 0 ? 'PLAYER 1' : 'PLAYER 2'), ST.h3, x + 120, y + 40, 0, 0.5);
  // column headings
  const hy = y + 84;
  let cx = x + 40 + actW;
  for (const l of layouts) {
    drawText(ctx, l === 'p1' ? 'WASD KEYS' : 'ARROW KEYS', S_COLH, cx, hy, 0, 0.5);
    cx += keyW;
  }
  drawText(ctx, 'GAMEPAD', S_COLH, cx, hy, 0, 0.5);
  ROWS.forEach((r, i) => {
    const yy = y + 96 + rowH * (i + 0.5) + 12;
    if (i % 2 === 0) { ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(x + 16, yy - rowH / 2 + 2, w - 32, rowH - 4); }
    drawText(ctx, r.act, S_ACT, x + 40, yy - (r.sub ? 10 : 0), 0, 0.5);
    if (r.sub) drawText(ctx, r.sub, S_SUB, x + 40, yy + 20, 0, 0.5);
    let kx = x + 40 + actW;
    for (const l of layouts) {
      const keys = l === 'p1' ? r.p1 : r.p2;
      let xx = kx;
      for (const k of keys) xx += keycap(ctx, k, xx, yy, k.length > 1 ? 52 : 52) + 8;
      kx += keyW;
    }
    padButton(ctx, r.pad, kx + 27, yy);
  });
  return { w, h };
}
