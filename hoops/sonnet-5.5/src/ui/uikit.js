// Shared styles and small widgets for menus / overlay screens.
import { view, humanCol } from './view.js';
import { style, drawText, textWidth, GOLD } from './text.js';
import { nbox, css, rgba } from './gfx.js';
import { portrait, PORTRAIT_W, PORTRAIT_H, crest } from './art.js';

export const ST = {
  h1: style({ px: 10, fill: GOLD, outline: '#7a1a00', ow: 3, outline2: '#000', ow2: 3, shadow: 'rgba(0,0,0,.5)', sx: 4, sy: 5, gloss: 0.25 }),
  h2: style({ px: 6, fill: '#fff', outline: '#000', ow: 2.5, shadow: 'rgba(0,0,0,.5)', sx: 3, sy: 4 }),
  h2gold: style({ px: 6, fill: GOLD, outline: '#5a2a00', ow: 2.5, outline2: '#000', ow2: 2, shadow: 'rgba(0,0,0,.5)', sx: 3, sy: 4 }),
  h3: style({ px: 4, fill: '#fff', outline: '#000', ow: 2 }),
  h3gold: style({ px: 4, fill: '#ffd21a', outline: '#000', ow: 2 }),
  label: style({ px: 4, font: 'std', fill: '#fff', outline: '#000', ow: 1.6, gap: 1 }),
  labelGold: style({ px: 4, font: 'std', fill: '#ffd21a', outline: '#000', ow: 1.6, gap: 1 }),
  labelDim: style({ px: 3, font: 'std', fill: '#aeb8e0', outline: '#000', ow: 1.4, gap: 1 }),
  small: style({ px: 3, font: 'std', fill: '#fff', outline: '#000', ow: 1.4, gap: 1 }),
  smallGold: style({ px: 3, font: 'std', fill: '#ffd21a', outline: '#000', ow: 1.4, gap: 1 }),
  tiny: style({ px: 2, font: 'std', fill: '#c8d0f0', outline: '#000', ow: 1, gap: 1 }),
  dark: style({ px: 4, fill: '#06101a' }),
  darkSmall: style({ px: 3, font: 'std', fill: '#06101a', gap: 1 }),
  press: style({ px: 8, fill: '#fff', outline: '#000', ow: 3, outline2: '#ff8a1f', ow2: 2, shadow: 'rgba(0,0,0,.6)', sx: 4, sy: 5 }),
};

export function dimScreen(ctx, alpha, top = null) {
  ctx.globalAlpha = alpha; ctx.fillStyle = '#05081a'; ctx.fillRect(0, 0, view.W, view.H); ctx.globalAlpha = 1;
}
/** Dark vignette: heavier at top & bottom, light in the middle (keeps the 3D flyover visible). */
let vigG = null, vigKey = '';
export function vignette(ctx, a0 = 0.65, a1 = 0.18) {
  const k = view.W + 'x' + view.H + a0 + a1;
  if (k !== vigKey) {
    vigKey = k;
    vigG = ctx.createLinearGradient(0, 0, 0, view.H);
    vigG.addColorStop(0, `rgba(4,6,20,${a0})`); vigG.addColorStop(0.35, `rgba(4,6,20,${a1})`); vigG.addColorStop(0.65, `rgba(4,6,20,${a1})`); vigG.addColorStop(1, `rgba(4,6,20,${a0})`);
  }
  ctx.fillStyle = vigG; ctx.fillRect(0, 0, view.W, view.H);
}

/** Bottom hint bar: items = [['ENTER','SELECT'], ...] */
export function hintBar(ctx, items, y = null) {
  const H = view.H, W = view.W;
  const yy = y ?? H - 74;
  let total = 0;
  const widths = [];
  for (const [k, l] of items) { const w = textWidth(k, ST.smallGold) + 18 + 12 + textWidth(l, ST.small) + 50; widths.push(w); total += w; }
  total -= 50;
  let x = W / 2 - total / 2;
  nbox(ctx, x - 40, yy - 24, total + 80, 52, 8, 'rgba(4,6,20,0.7)');
  items.forEach(([k, l], i) => {
    const kw = textWidth(k, ST.smallGold) + 18;
    nbox(ctx, x, yy - 17, kw, 34, 4, '#2a3060');
    nbox(ctx, x + 2, yy - 15, kw - 4, 28, 3, '#141a44');
    drawText(ctx, k, ST.smallGold, x + kw / 2, yy, 0.5, 0.5);
    drawText(ctx, l, ST.small, x + kw + 12, yy, 0, 0.5);
    x += widths[i];
  });
}

export function humanTag(ctx, hum, cx, cy, w = 70, h = 34) {
  nbox(ctx, cx - w / 2 - 3, cy - h / 2 - 3, w + 6, h + 6, 5, '#000');
  nbox(ctx, cx - w / 2, cy - h / 2, w, h, 4, humanCol(hum));
  drawText(ctx, hum === 0 ? 'P1' : 'P2', ST.dark, cx, cy + 1, 0.5, 0.5);
}
export function cpuTag(ctx, cx, cy, w = 80, h = 34) {
  nbox(ctx, cx - w / 2 - 3, cy - h / 2 - 3, w + 6, h + 6, 5, '#000');
  nbox(ctx, cx - w / 2, cy - h / 2, w, h, 4, '#7a84b0');
  drawText(ctx, 'CPU', ST.darkSmall, cx, cy + 1, 0.5, 0.5);
}

/** Labelled 10-segment stat bar. */
export function statBar(ctx, x, y, w, label, v, t, colour = '#ffd21a') {
  drawText(ctx, label, ST.labelDim, x, y, 0, 0.5);
  const bx = x + 160, bw = w - 160;
  const segs = 10, lit = Math.round(v);
  const sw = (bw - 4 * (segs - 1)) / segs;
  for (let i = 0; i < segs; i++) {
    const on = i < lit;
    ctx.fillStyle = '#000'; ctx.fillRect(Math.round(bx + i * (sw + 4)) - 2, y - 11, Math.round(sw) + 4, 22);
    ctx.fillStyle = on ? (v >= 9 ? '#ff7a2a' : v >= 7 ? colour : '#9fd0ff') : '#262c50';
    ctx.fillRect(Math.round(bx + i * (sw + 4)), y - 9, Math.round(sw), 18);
    if (on) { ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(Math.round(bx + i * (sw + 4)), y - 9, Math.round(sw), 4); }
  }
}

/** Framed player portrait badge in team colours. (x,y) = top-left; scale = ref units per portrait cell. */
export function badge(ctx, pl, colors, x, y, scale, frameCol = '#fff', t = 0) {
  const w = PORTRAIT_W * scale, h = PORTRAIT_H * scale;
  nbox(ctx, x - 8, y - 8, w + 16, h + 16, 8, '#000');
  nbox(ctx, x - 4, y - 4, w + 8, h + 8, 6, frameCol);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, css(colors.primary, 0.25)); g.addColorStop(1, css(colors.primary, -0.45));
  nbox(ctx, x, y, w, h, 4, g);
  // pinstripes
  ctx.globalAlpha = 0.18; ctx.fillStyle = css(colors.secondary);
  for (let i = -2; i < 8; i++) { ctx.beginPath(); ctx.moveTo(x + i * 36, y + h); ctx.lineTo(x + i * 36 + 18, y + h); ctx.lineTo(x + i * 36 + 18 + h, y); ctx.lineTo(x + i * 36 + h, y); ctx.fill(); }
  ctx.globalAlpha = 1;
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  const p = portrait(pl.look, colors, pl.number, pl.id);
  ctx.imageSmoothingEnabled = false;
  const bob = Math.round(Math.sin(t * 3) * scale * 0.5);
  ctx.drawImage(p, x, y + bob, w, h);
  ctx.restore();
}

export function crestAt(ctx, team, colors, cx, cy, scale, t = 0, bob = 0) {
  const c = crest(team, colors);
  const w = c.width * scale, h = c.height * scale;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(c, Math.round(cx - w / 2), Math.round(cy - h / 2 + Math.sin(t * 2.4) * bob), w, h);
}

export function stepPips(ctx, labels, cur, x, y) {
  let xx = x;
  labels.forEach((l, i) => {
    const on = i === cur, done = i < cur;
    const w = textWidth(l, ST.small) + 40;
    nbox(ctx, xx, y - 18, w, 36, 5, on ? '#ffd21a' : done ? '#3a7a4a' : '#1a2048');
    nbox(ctx, xx + 3, y - 15, w - 6, 30, 4, on ? '#2a1a00' : '#0a0d1e');
    drawText(ctx, l, on ? ST.smallGold : ST.labelDim, xx + w / 2, y + 1, 0.5, 0.5);
    xx += w + 14;
  });
}
