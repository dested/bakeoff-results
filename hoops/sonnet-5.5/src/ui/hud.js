// In-game HUD: scoreboard, shot clock, turbo bars, name tags / human arrows, FIRE styling, shot-meter arcs,
// REPLAY styling and the first-seconds control hints. Everything is drawn from cached text sprites.
import { view, humanCol } from './view.js';
import { style, drawText, textWidth, sprite, GOLD, FIREFILL, derive } from './text.js';
import {
  nbox, css, rgba, lum, drawIcon, flameRow, sparkleField, ledBar, clamp, smooth, TAU, scanlines, FLAME_PAL,
  sparkle,
} from './gfx.js';

// ---- styles -----------------------------------------------------------------------------------------------------
const S_ABBR = style({ px: 6, fill: '#fff', outline: '#000', ow: 2, shadow: 'rgba(0,0,0,0.45)', sx: 2, sy: 3 });
const S_TEAMNAME = style({ px: 2, font: 'std', fill: '#fff', outline: '#000', ow: 1, gap: 1 });
const S_SCORE = style({ px: 10, fill: [[0, '#ffffff'], [0.5, '#ffffff'], [0.5, '#e6ecff'], [1, '#c4cdf5']], outline: '#000', ow: 3, shadow: 'rgba(0,0,0,0.5)', sx: 3, sy: 4 });
const S_SCORE_HOT = derive(S_SCORE, { fill: GOLD });
const S_PLUS = style({ px: 6, fill: GOLD, outline: '#5a2a00', ow: 2.5, outline2: '#000', ow2: 2, shadow: 'rgba(0,0,0,.5)', sx: 2, sy: 3 });
const S_QTR = style({ px: 3, font: 'std', fill: '#ffd21a', outline: '#000', ow: 1.2, gap: 1 });
const S_CLOCK = style({ px: 8, fill: [[0, '#ffe9a0'], [0.5, '#ffc82a'], [1, '#ff9a10']], outline: '#1a0a00', ow: 2.5, shadow: 'rgba(0,0,0,0.5)', sx: 2, sy: 3 });
const S_CLOCK_LOW = derive(S_CLOCK, { fill: [[0, '#fff0f0'], [0.5, '#ff6a5a'], [1, '#ff2a20']] });
const S_SHOT = style({ px: 6, fill: [[0, '#ffe9a0'], [0.5, '#ffc82a'], [1, '#ff9a10']], outline: '#1a0a00', ow: 2.2 });
const S_SHOT_RED = derive(S_SHOT, { fill: [[0, '#ffffff'], [0.5, '#ff6a5a'], [1, '#ff2a20']] });
const S_SHOTLBL = style({ px: 2, font: 'std', fill: '#9fb0ff', gap: 1 });
const S_TAG_HUM = style({ px: 4, fill: '#06101a', gap: 0 });
const S_TAG_CPU_L = style({ px: 4, font: 'std', fill: '#fff', outline: '#000', ow: 2, gap: 1 });
const S_TAG_CPU_D = style({ px: 4, font: 'std', fill: '#101018', gap: 1 });
const S_TAG_FIRE1 = style({ px: 4, font: 'std', fill: FIREFILL, outline: '#400800', ow: 1.6, gap: 1 });
const S_TAG_FIRE2 = style({ px: 4, font: 'std', fill: [[0, '#ffffff'], [0.4, '#fff08a'], [0.7, '#ffa000'], [1, '#ff4a00']], outline: '#400800', ow: 1.6, gap: 1 });
const S_TAG_FIREH1 = style({ px: 4, fill: FIREFILL, outline: '#400800', ow: 2 });
const S_TAG_FIREH2 = style({ px: 4, fill: [[0, '#ffffff'], [0.4, '#fff08a'], [0.7, '#ffa000'], [1, '#ff4a00']], outline: '#400800', ow: 2 });
const S_CHIP1 = style({ px: 4, fill: [[0, '#ffffff'], [0.5, '#fff3a0'], [1, '#ffc03a']], outline: '#5a1000', ow: 2 });
const S_CHIP1_G = style({ px: 4, fill: [[0, '#ffffff'], [0.5, '#d8ffd0'], [1, '#6dff5a']], outline: '#033a10', ow: 2 });
const S_CHIP2 = style({ px: 2, font: 'std', fill: '#fff', outline: '#000', ow: 1, gap: 1 });
const S_CHIP2L = style({ px: 3, font: 'std', fill: '#fff', outline: '#000', ow: 1.4, gap: 1 });
const S_ONFIRE = style({ px: 2, font: 'std', fill: '#fff6b0', outline: '#a01000', ow: 1.5, gap: 1 });
const S_BAR_NAME = style({ px: 4, font: 'std', fill: '#fff', outline: '#000', ow: 1.6, gap: 1 });
const S_BAR_LBL = style({ px: 3, font: 'std', fill: '#ffd21a', outline: '#000', ow: 1.4, gap: 1 });
const S_BAR_P1 = style({ px: 4, fill: '#06101a' });
const S_REPLAY = style({ px: 8, fill: '#fff', outline: '#5a0000', ow: 3, shadow: '#000', sx: 3, sy: 3 });
const S_REPLAY_SUB = style({ px: 3, font: 'std', fill: '#ffd0d0', gap: 2 });
const S_Q_GOOD = style({ px: 6, fill: GOLD, outline: '#4a2600', ow: 2.5, outline2: '#000', ow2: 2.5 });
const S_Q_OK = style({ px: 6, fill: [[0, '#eaffea'], [0.5, '#6dff7a'], [1, '#18c040']], outline: '#023a10', ow: 2.2, outline2: '#000', ow2: 2.2 });
const S_Q_BAD = style({ px: 6, fill: [[0, '#fff0e0'], [0.5, '#ff9a4a'], [1, '#ff3a20']], outline: '#400800', ow: 2.2, outline2: '#000', ow2: 2.2 });
const S_HINT = style({ px: 3, font: 'std', fill: '#fff', outline: '#000', ow: 1.4, gap: 1 });

// per-instance state --------------------------------------------------------------------------------------------
export function createHudState() {
  return {
    t: 0, prevScore: [-1, -1], scoreT: [9, 9], scoreD: [0, 0], replayT: 0, wasReplay: false, hintT: 0,
    mRel: [-1, -1, -1, -1], mQual: [null, null, null, null], mLive: [false, false, false, false], mSeenRel: [false, false, false, false],
    mT: [0, 0, 0, 0], mG0: [0, 0, 0, 0], mG1: [0, 0, 0, 0], mHX: [0, 0, 0, 0], mHY: [0, 0, 0, 0], mSeen: [false, false, false, false],
    order: [0, 1, 2, 3], vignette: null, vigKey: '', paused: false,
    tOn: [false, false, false, false], tHX: [0, 0, 0, 0], tHY: [0, 0, 0, 0], tSC: [1, 1, 1, 1], tW: [0, 0, 0, 0], tH: [0, 0, 0, 0], tPX: [0, 0, 0, 0], tTop: [0, 0, 0, 0], tLift: [0, 0, 0, 0], tArrow: [5, 5, 5, 5], tChipDX: [0, 0, 0, 0],
    rX0: new Float32Array(8), rY0: new Float32Array(8), rX1: new Float32Array(8), rY1: new Float32Array(8),
    lowTurboT: [0, 0, 0, 0],
  };
}

const clockCache = new Map();
function fmtClock(sec) {
  if (sec < 0) sec = 0;
  const key = sec < 10 ? Math.floor(sec * 10) + 100000 : Math.ceil(sec);
  let s = clockCache.get(key);
  if (!s) {
    if (sec < 10) s = (Math.floor(sec * 10) / 10).toFixed(1);
    else { const m = Math.floor(Math.ceil(sec) / 60), r = Math.ceil(sec) % 60; s = m + ':' + (r < 10 ? '0' : '') + r; }
    if (clockCache.size > 800) clockCache.clear();
    clockCache.set(key, s);
  }
  return s;
}
const numCache = new Map();
function numStr(n) { let s = numCache.get(n); if (!s) { s = String(n); numCache.set(n, s); } return s; }

// ---- scoreboard -------------------------------------------------------------------------------------------------
function teamBlock(ctx, x, y, w, h, hex, abbr, name, score, left, flashT, fire, t, possession, delta) {
  const top = css(hex, 0.35), mid = css(hex), bot = css(hex, -0.35);
  nbox(ctx, x - 5, y - 5, w + 10, h + 10, 10, '#000');
  nbox(ctx, x - 2, y - 2, w + 4, h + 4, 9, '#f4f6ff');
  nbox(ctx, x, y, w, h, 8, '#000');
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, top); g.addColorStop(0.5, mid); g.addColorStop(0.5, mid); g.addColorStop(1, bot);
  nbox(ctx, x + 3, y + 3, w - 6, h - 6, 6, g);
  // diagonal sheen stripes
  ctx.save(); ctx.beginPath(); ctx.rect(x + 3, y + 3, w - 6, h - 6); ctx.clip();
  ctx.globalAlpha = 0.14; ctx.fillStyle = '#fff';
  for (let i = 0; i < 4; i++) { const sx = x + (left ? 18 : 60) + i * 34 + (left ? 0 : 0); ctx.beginPath(); ctx.moveTo(sx, y + h); ctx.lineTo(sx + 14, y + h); ctx.lineTo(sx + 14 + 40, y); ctx.lineTo(sx + 40, y); ctx.closePath(); ctx.fill(); }
  ctx.globalAlpha = 1; ctx.restore();
  if (fire) {
    // the block is burning: flames lick up from its bottom edge, border flickers
    ctx.save(); ctx.beginPath(); ctx.rect(x + 3, y + 3, w - 6, h - 6); ctx.clip();
    ctx.globalAlpha = 0.85;
    flameRow(ctx, x + 3, y + h - 3, w - 6, 52, t, left ? 1 : 7, 6, FLAME_PAL, (u) => 0.45 + 0.55 * Math.abs(Math.sin(u * 7 + 1)));
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = ((t * 12) | 0) % 2 ? '#ffb000' : '#ff4a00'; ctx.lineWidth = 4;
    ctx.strokeRect(x - 1, y - 1, w + 2, h + 2);
  }
  // texts
  const ax = left ? x + 20 : x + w - 20;
  const alignA = left ? 0 : 1;
  drawText(ctx, abbr, S_ABBR, ax, y + 16, alignA, 0);
  drawText(ctx, name, S_TEAMNAME, ax, y + h - 14, alignA, 1);
  const sx = left ? x + w - 18 : x + 18;
  const pop = flashT < 0.7 ? 1 + 0.32 * Math.sin(Math.min(1, flashT / 0.35) * Math.PI) * (1 - flashT / 0.7) : 1;
  const hot = flashT < 1.1 && ((flashT * 14) | 0) % 2 === 0;
  drawText(ctx, numStr(score), hot ? S_SCORE_HOT : S_SCORE, sx, y + h / 2 + 2, left ? 1 : 0, 0.5, pop);
  if (delta > 0 && flashT < 1.4) {
    // "+2" / "+3" floats up out of the score
    const k = flashT / 1.4;
    drawText(ctx, '+' + delta, S_PLUS, left ? x + 90 : x + w - 90, y + h + 62 - Math.min(1, k * 2.2) * 30, 0.5, 0.5, 1, k < 0.65 ? 1 : 1 - (k - 0.65) / 0.35);
  }
  if (possession) {
    // gold underline + ball on the team that has the ball
    const pulse = 0.65 + 0.35 * Math.sin(t * 8);
    ctx.globalAlpha = pulse; ctx.fillStyle = '#ffd21a';
    ctx.fillRect(x + 14, y + h + 8, w - 28, 5);
    ctx.globalAlpha = 1;
    drawIcon(ctx, 'ball', left ? x + w - 40 : x + 40, y + h + 14, 1.2);
  }
}

function drawScoreboard(ctx, h, st, t, mini = false) {
  const cx = view.W / 2, y = 16, bh = 104;
  const bw = 310, cw = 270;
  const lx = cx - cw / 2 - bw, rx = cx + cw / 2;
  let fire0 = false, fire1 = false;
  for (let i = 0; i < h.players.length; i++) { const p = h.players[i]; if (p.fire) { if (p.team === 0) fire0 = true; else fire1 = true; } }
  teamBlock(ctx, lx, y, bw, bh, h.colors[0], h.teams[0].abbr, h.teams[0].name, h.score[0], true, st.scoreT[0], fire0, t, h.possession === 0, st.scoreD[0]);
  teamBlock(ctx, rx, y, bw, bh, h.colors[1], h.teams[1].abbr, h.teams[1].name, h.score[1], false, st.scoreT[1], fire1, t, h.possession === 1, st.scoreD[1]);
  // centre plate
  nbox(ctx, cx - cw / 2 - 2, y - 5, cw + 4, bh + 10, 10, '#000');
  nbox(ctx, cx - cw / 2, y - 2, cw, bh + 4, 9, '#ffd21a');
  nbox(ctx, cx - cw / 2 + 3, y + 1, cw - 6, bh - 2, 7, '#000');
  const g = ctx.createLinearGradient(0, y, 0, y + bh);
  g.addColorStop(0, '#1b2250'); g.addColorStop(1, '#070a1a');
  nbox(ctx, cx - cw / 2 + 6, y + 4, cw - 12, bh - 8, 5, g);
  drawText(ctx, h.quarterLabel || 'Q' + h.quarter, S_QTR, cx, y + 10, 0.5, 0);
  const low = h.clock < 10.0;
  const blink = low && h.clock > 0 && (t * 4 | 0) % 2 === 0;
  drawText(ctx, fmtClock(h.clock), low ? S_CLOCK_LOW : S_CLOCK, cx, y + 68, 0.5, 0.5, blink ? 1.04 : 1);
  // shot clock tab
  if (h.shotClock != null && !mini) {
    const sc = Math.max(0, Math.ceil(h.shotClock));
    const urgent = h.shotClock <= 5.0 && h.shotClock > 0;
    const pulse = urgent ? 0.5 + 0.5 * Math.sin(t * 14) : 0;
    const tw = 210, th = 64, ty = y + bh + 8, tx = cx - tw / 2;
    nbox(ctx, tx - 4, ty - 4, tw + 8, th + 8, 8, '#000');
    nbox(ctx, tx - 1, ty - 1, tw + 2, th + 2, 7, urgent ? (pulse > 0.5 ? '#ff6a5a' : '#c01810') : '#8896ff');
    const bg = urgent ? (pulse > 0.5 ? '#4a0a08' : '#200404') : '#060916';
    nbox(ctx, tx + 2, ty + 2, tw - 4, th - 4, 6, bg);
    ctx.fillStyle = '#000'; ctx.fillRect(cx - 50, y + bh - 4, 8, 14); ctx.fillRect(cx + 42, y + bh - 4, 8, 14);
    drawIcon(ctx, 'clock', tx + 32, ty + th / 2, 1.5);
    const sc1 = urgent ? 1 + 0.12 * pulse : 1;
    drawText(ctx, numStr(sc), urgent ? S_SHOT_RED : S_SHOT, tx + tw - 20, ty + th / 2 + 1, 1, 0.5, sc1);
    drawText(ctx, 'SHOT', S_SHOTLBL, tx + 60, ty + th / 2, 0, 0.5);
  }
}

// ---- turbo bars -------------------------------------------------------------------------------------------------
function turboBar(ctx, p, hum, h, st, t) {
  const W = view.W, H = view.H;
  const bw = 470, bh = 78;
  const x = hum === 0 ? 34 : W - 34 - bw, y = H - 34 - bh;
  const col = humanCol(hum);
  const teamHex = h.colors[p.team];
  nbox(ctx, x - 4, y - 4, bw + 8, bh + 8, 8, '#000');
  nbox(ctx, x, y, bw, bh, 7, col);
  nbox(ctx, x + 4, y + 4, bw - 8, bh - 8, 5, '#0a0d1e');
  ctx.globalAlpha = 0.9; ctx.fillStyle = css(teamHex, -0.1); ctx.fillRect(x + 4, y + 4, 10, bh - 8); ctx.globalAlpha = 1;
  // P1 tag + name
  nbox(ctx, x + 22, y + 10, 70, 34, 4, col);
  drawText(ctx, hum === 0 ? 'P1' : 'P2', S_BAR_P1, x + 57, y + 28, 0.5, 0.5);
  drawText(ctx, p.short || p.name, S_BAR_NAME, x + 106, y + 28, 0, 0.5);
  drawText(ctx, 'TURBO', S_BAR_LBL, x + bw - 18, y + 28, 1, 0.5);
  const low = p.turbo < 0.22;
  const blink = low && (t * 6 | 0) % 2 === 0;
  const lx = x + 22, ly = y + 48, lw = bw - 44, lh = 18;
  ledBar(ctx, lx, ly, lw, lh, p.turbo, 24, (u) => (u < 0.5 ? '#ffcf2a' : u < 0.8 ? '#ffe45a' : '#fff6a0'), '#2a2f50', blink ? '#ff3b30' : '#ff7a2a', 3);
  if (p.fire) {
    const fl = 0.8 + 0.2 * Math.sin(t * 18);
    drawIcon(ctx, 'flame', hum === 0 ? x + bw + 36 : x - 36, y + bh / 2 + 2, 2.2, 0.5, 0.5, fl);
  }
}

// ---- name tags / arrows --------------------------------------------------------------------------------------------
function pill(ctx, cx, y, w, hh, fill, border) {
  nbox(ctx, cx - w / 2 - 3, y - 3, w + 6, hh + 6, 5, '#000');
  nbox(ctx, cx - w / 2, y, w, hh, 4, border);
  nbox(ctx, cx - w / 2 + 3, y + 3, w - 6, hh - 6, 3, fill);
}
function arrowDown(ctx, cx, y, size, fill, bounce) {
  const c = size, n = 4;
  const yy = y + bounce;
  ctx.fillStyle = '#000';
  for (let r = 0; r < n; r++) ctx.fillRect(Math.round(cx - (n - r) * c - c * 0.6), Math.round(yy + r * c - c * 0.6), Math.round((n - r) * c * 2 + c * 1.2), Math.round(c + c * 0.6));
  ctx.fillRect(Math.round(cx - c * 0.6), Math.round(yy + n * c - c * 0.6), Math.round(c * 1.2), Math.round(c * 1.2));
  ctx.fillStyle = fill;
  for (let r = 0; r < n; r++) ctx.fillRect(Math.round(cx - (n - r) * c), Math.round(yy + r * c), Math.round((n - r) * c * 2), Math.round(c));
}

/** Text/size spec of a hint chip: 'dunk' | 'oop' | 'tip'. */
const CHIPS = {
  dunk: { l1: 'DUNK!', l2: 'TURBO + SHOOT', s1: S_CHIP1, c1: '#ff8a1f', c2: '#ffd21a', icon: 'flame', bg: '#2a0e00' },
  oop: { l1: 'LOB: TURBO + PASS', l2: null, s1: S_CHIP2L, c1: '#19c6ff', c2: '#b8f0ff', icon: 'arrowUp', bg: '#04243a' },
  tip: { l1: 'SHOOT TO JUMP!', l2: null, s1: S_CHIP1_G, c1: '#2ee04a', c2: '#d8ffd0', icon: null, bg: '#052a10' },
};
function chipSize(spec) {
  const iw = spec.icon ? 40 : 0;
  const w = Math.max(textWidth(spec.l1, spec.s1) + iw, spec.l2 ? textWidth(spec.l2, S_CHIP2) : 0) + 34;
  return { w, h: spec.l2 ? 62 : 44, iw };
}

/**
 * Small pulsing hint chip above a human's tag (one at a time). Drawn in head-local coordinates (origin = head point,
 * y up is negative); `bottom` = local y of its lower edge, hx/sc = the tag's screen position / scale (to keep it on screen).
 */
function hintChip(ctx, kind, cx, bottom, t, i, hx, sc) {
  const spec = CHIPS[kind];
  const { w, h: hh, iw } = chipSize(spec);
  const pulse = 0.5 + 0.5 * Math.sin(t * 9 + i);
  const ps = 1 + 0.05 * pulse;
  const lo = (w * sc / 2 + 12 - hx) / sc, hi = (view.W - w * sc / 2 - 12 - hx) / sc;
  const x = clamp(cx, lo, Math.max(lo, hi));
  ctx.save();
  ctx.translate(x, bottom - hh / 2); ctx.scale(ps, ps);
  nbox(ctx, -w / 2 - 3, -hh / 2 - 3, w + 6, hh + 6, 6, '#000');
  nbox(ctx, -w / 2, -hh / 2, w, hh, 5, pulse > 0.5 ? spec.c2 : spec.c1);
  nbox(ctx, -w / 2 + 3, -hh / 2 + 3, w - 6, hh - 6, 4, spec.bg);
  const ty = spec.l2 ? -12 : 1;
  if (spec.icon) drawIcon(ctx, spec.icon, -w / 2 + 28, ty, spec.icon === 'flame' ? 1.1 : 1.5, 0.5, 0.5, 0.75 + 0.25 * pulse);
  drawText(ctx, spec.l1, spec.s1, spec.icon ? (iw / 2) : 0, ty, 0.5, 0.5);
  if (spec.l2) drawText(ctx, spec.l2, S_CHIP2, 0, 17, 0.5, 0.5);
  ctx.restore();
}

const tagKind = (p, h) => (p.human >= 0 ? ((p.tipper && h.phase === 'tipoff') ? 'tip' : p.dunkReady ? 'dunk' : p.oopReady ? 'oop' : null) : null);

/**
 * Tag layout for all players: each tag is drawn in head-local coordinates scaled by the player's apparent size
 * (optional `p.px` = player height in CSS px; 1 when absent). Humans keep their spot; CPU name tags are lifted off any
 * tag/chip they would overlap.
 */
function layoutTags(h, st) {
  const S = view.S, W = view.W, ps = h.players;
  let n = 0;
  const rx0 = st.rX0, ry0 = st.rY0, rx1 = st.rX1, ry1 = st.rY1;
  for (let i = 0; i < 4; i++) {
    const p = ps[i];
    st.tOn[i] = false;
    if (!p.head || p.head.visible === false) continue;
    if (st.mLive[i] || st.mRel[i] >= 0) continue; // the shot meter replaces the tag
    const human = p.human >= 0;
    const sc = p.px > 0 ? clamp(p.px / S / 210, 0.62, 1.15) : 1;
    const hx = clamp(p.head.x / S, 40, W - 40), hy = p.head.y / S;
    const label = human ? (p.human === 0 ? 'P1' : 'P2') : (p.short || p.name || '');
    const w = human ? 84 : Math.max(80, textWidth(label, S_TAG_CPU_L) + 34), hh = human ? 44 : 38;
    const arrowS = p.hasBall ? 6 : 5;
    const localTop = human ? -(22 + arrowS * 5 + hh) : -(2 + hh);
    const px = clamp(hx, w * sc / 2 + 10, W - w * sc / 2 - 10);
    st.tChipDX[i] = 0;
    st.tOn[i] = true; st.tHX[i] = hx; st.tHY[i] = hy; st.tSC[i] = sc; st.tW[i] = w; st.tH[i] = hh; st.tPX[i] = px; st.tTop[i] = localTop; st.tLift[i] = 0; st.tArrow[i] = arrowS;
    if (human) {
      // footprint: arrow + bar + pill (+ flames / chip above)
      const kind = tagKind(p, h);
      let top = localTop - (p.fire ? 56 : 0), cw = w;
      if (kind) { const cs = chipSize(CHIPS[kind]); top = localTop - (p.fire ? 44 : 10) - cs.h - 6; cw = Math.max(w, cs.w); }
      rx0[n] = px - cw * sc / 2; rx1[n] = px + cw * sc / 2; ry0[n] = hy + top * sc; ry1[n] = hy; n++;
    }
  }
  // two hint chips side by side (both humans tip off / dunk together): push them apart so neither hides the other
  for (let a = 0; a < 4; a++) {
    if (!st.tOn[a] || !tagKind(ps[a], h)) continue;
    for (let b = a + 1; b < 4; b++) {
      if (!st.tOn[b] || !tagKind(ps[b], h)) continue;
      const wa = chipSize(CHIPS[tagKind(ps[a], h)]).w * st.tSC[a], wb = chipSize(CHIPS[tagKind(ps[b], h)]).w * st.tSC[b];
      const left = st.tPX[a] <= st.tPX[b] ? a : b, right = left === a ? b : a;
      const wl = left === a ? wa : wb, wr = left === a ? wb : wa;
      const gap = (st.tPX[right] - wr / 2) - (st.tPX[left] + wl / 2);
      if (gap < 10 && Math.abs(st.tHY[a] - st.tHY[b]) < 120) {
        const push = (10 - gap) / 2;
        st.tChipDX[left] -= push / st.tSC[left]; st.tChipDX[right] += push / st.tSC[right];
      }
    }
  }
  // CPU tags: nearest first, lifted above whatever is already placed
  const o = st.order;
  for (let a = 3; a >= 0; a--) {
    const i = o[a], p = ps[i];
    if (!st.tOn[i] || p.human >= 0) continue;
    const sc = st.tSC[i], hy = st.tHY[i], w = st.tW[i] * sc, hh = st.tH[i] * sc;
    const x0 = st.tPX[i] - w / 2, x1 = x0 + w;
    let y0 = hy + st.tTop[i] * sc, lift = 0;
    for (let it = 0; it < 5; it++) {
      let hit = -1;
      for (let k = 0; k < n; k++) if (x0 < rx1[k] + 6 && x1 > rx0[k] - 6 && y0 + hh > ry0[k] - 6 && y0 < ry1[k] + 6) { hit = k; break; }
      if (hit < 0) break;
      const d = (ry0[hit] - 8) - (y0 + hh);
      y0 += d; lift += d;
    }
    st.tLift[i] = lift;
    rx0[n] = x0; rx1[n] = x1; ry0[n] = y0; ry1[n] = y0 + hh; n++;
  }
}

function drawTag(ctx, p, h, t, st, i) {
  if (!st.tOn[i]) return;
  const human = p.human >= 0, hum = p.human, sc = st.tSC[i];
  const teamHex = h.colors[p.team];
  const fire = !!p.fire;
  const label = human ? (hum === 0 ? 'P1' : 'P2') : (p.short || p.name || '');
  const flick = ((t * 12) | 0) % 2 === 0;
  const w = st.tW[i], hh = st.tH[i], y = st.tTop[i], arrowS = st.tArrow[i];
  const hx = st.tHX[i];
  const px = (st.tPX[i] - hx) / sc; // pill centre, head-local x
  ctx.save();
  ctx.translate(hx, st.tHY[i] + st.tLift[i]); ctx.scale(sc, sc);
  if (human) {
    // arrow pointing at the head, then the tiny turbo bar, then the pill
    const bounce = Math.sin(t * 7 + i) * 4;
    arrowDown(ctx, 0, -2 - arrowS * 5 + bounce * 0.5, arrowS, humanCol(hum), 0);
    const tbw = 84, by = -8 - arrowS * 5;
    nbox(ctx, -tbw / 2 - 2, by - 10, tbw + 4, 12, 3, '#000');
    ctx.fillStyle = '#2a2f50'; ctx.fillRect(-tbw / 2, by - 8, tbw, 8);
    ctx.fillStyle = p.turbo < 0.22 ? '#ff5a3a' : '#ffd21a'; ctx.fillRect(-tbw / 2, by - 8, tbw * clamp(p.turbo), 8);
  }
  if (fire) {
    // flaming tag: flames lick up from behind the pill, text cycles fire colours
    ctx.save(); ctx.beginPath(); ctx.rect(px - w / 2 - 14, y - 70, w + 28, 76); ctx.clip();
    flameRow(ctx, px - w / 2 - 8, y + 10, w + 16, 96, t + i * 3, i * 5, 5, FLAME_PAL, (u) => 0.4 + 0.6 * Math.abs(Math.sin(u * 6.5 + i)));
    ctx.restore();
  }
  const fill = human ? humanCol(hum) : css(teamHex, -0.22);
  const border = fire ? (flick ? '#ffb000' : '#ff5a00') : human ? '#fff' : css(teamHex, 0.55);
  pill(ctx, px, y, w, hh, fire ? '#3a0c00' : fill, border);
  if (fire) drawText(ctx, label, human ? (flick ? S_TAG_FIREH1 : S_TAG_FIREH2) : (flick ? S_TAG_FIRE1 : S_TAG_FIRE2), px, y + hh / 2 + 1, 0.5, 0.5);
  else if (human) drawText(ctx, label, S_TAG_HUM, px, y + hh / 2 + 1, 0.5, 0.5);
  else drawText(ctx, label, lum(teamHex) > 0.62 ? S_TAG_CPU_D : S_TAG_CPU_L, px, y + hh / 2 + 1, 0.5, 0.5);
  if (p.hasBall) drawIcon(ctx, 'ball', px + w / 2 + (human ? 16 : 14), y + hh / 2, human ? 1.1 : 1.0);
  if (fire) drawText(ctx, 'ON FIRE', S_ONFIRE, px, y - 12, 0.5, 1, 1, 0.9);
  if (human) {
    const kind = tagKind(p, h);
    if (kind) hintChip(ctx, kind, px + st.tChipDX[i], y - (fire ? 44 : 10), t, i, hx, sc);
  }
  ctx.restore();
}

// ---- shot meter ---------------------------------------------------------------------------------------------------
const MET_N = 34, MET_R = 94;
/** centre y of the arc: hugs the head, but never sits on the scoreboard / off the top edge */
function meterY(hx, hy) {
  const R = MET_R, W = view.W;
  let y = hy - 30;
  const overSb = hx > W / 2 - 445 - R && hx < W / 2 + 445 + R;
  const minY = overSb ? 200 + R + 20 : R + 28;
  return Math.max(y, minY);
}
/** The arc is a chain of square pixel blocks sweeping left -> right over the head; the green window sits at the apex. */
function meterBlocks(ctx, cx, cy, R, t01, g0, g1, tt, mode, flashK, qualCol) {
  const pulse = (tt * 8 | 0) % 2 === 0;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < MET_N; i++) {
      const u = (i + 0.5) / MET_N;
      const a = Math.PI + u * Math.PI;
      const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
      const inWin = u >= g0 && u <= g1;
      const lit = u <= t01;
      const s = inWin ? 24 : 15;
      if (pass === 0) { ctx.fillStyle = '#000'; const o = s + 8; ctx.fillRect(Math.round(x - o / 2), Math.round(y - o / 2), o, o); continue; }
      let col, hi;
      if (mode === 'flash') { col = flashK > 0.5 ? qualCol : '#ffffff'; hi = '#fff'; }
      else if (inWin) { col = lit ? '#e8ffe8' : (pulse ? '#38f058' : '#22c244'); hi = '#b8ffc4'; }
      else { col = lit ? '#fff0a0' : '#46507e'; hi = lit ? '#fff' : '#7a86c0'; }
      const px = Math.round(x - s / 2), py = Math.round(y - s / 2);
      ctx.fillStyle = col; ctx.fillRect(px, py, s, s);
      ctx.fillStyle = hi; ctx.fillRect(px, py, s, 4);
    }
  }
}

function drawMeter(ctx, i, st, h, t, live) {
  const S = view.S;
  let hx = st.mHX[i], hy = st.mHY[i];
  const pl = h.players[i];
  if (pl && pl.head && pl.head.visible !== false) { hx = pl.head.x / S; hy = pl.head.y / S; }
  const R = MET_R, cx = hx, ccy = meterY(hx, hy);
  if (!live) return;
  const g0 = st.mG0[i], g1 = st.mG1[i], tv = clamp(st.mT[i]);
  const inWin = tv >= g0 && tv <= g1;
  // faint dark half-disc so the arc reads over busy backgrounds
  ctx.globalAlpha = 0.32; ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.arc(cx, ccy, R + 14, Math.PI, TAU); ctx.fill(); ctx.globalAlpha = 1;
  meterBlocks(ctx, cx, ccy, R, tv, g0, g1, t, 'live', 0, null);
  // "release here" arrow above the green window
  const ga = Math.PI + ((g0 + g1) / 2) * Math.PI;
  const ax = cx + Math.cos(ga) * (R + 34), ay = ccy + Math.sin(ga) * (R + 34) + Math.sin(t * 12) * 3;
  ctx.fillStyle = '#000'; ctx.fillRect(Math.round(ax - 16), Math.round(ay - 12), 32, 12); ctx.fillRect(Math.round(ax - 10), Math.round(ay), 20, 8); ctx.fillRect(Math.round(ax - 4), Math.round(ay + 8), 8, 6);
  ctx.fillStyle = '#3dff5a'; ctx.fillRect(Math.round(ax - 12), Math.round(ay - 8), 24, 8); ctx.fillRect(Math.round(ax - 6), Math.round(ay), 12, 4); ctx.fillRect(Math.round(ax - 2), Math.round(ay + 4), 4, 4);
  // cursor: a chunky diamond riding the arc
  const a = Math.PI + tv * Math.PI;
  const kx = cx + Math.cos(a) * R, ky = ccy + Math.sin(a) * R;
  const kr = inWin ? 24 : 20;
  ctx.fillStyle = '#000'; ctx.beginPath(); ctx.moveTo(kx, ky - kr - 6); ctx.lineTo(kx + kr + 6, ky); ctx.lineTo(kx, ky + kr + 6); ctx.lineTo(kx - kr - 6, ky); ctx.closePath(); ctx.fill();
  ctx.fillStyle = inWin ? '#3dff5a' : '#ffffff'; ctx.beginPath(); ctx.moveTo(kx, ky - kr); ctx.lineTo(kx + kr, ky); ctx.lineTo(kx, ky + kr); ctx.lineTo(kx - kr, ky); ctx.closePath(); ctx.fill();
  ctx.fillStyle = inWin ? '#d8ffd8' : '#ffd21a'; ctx.beginPath(); ctx.moveTo(kx, ky - kr * 0.5); ctx.lineTo(kx + kr * 0.5, ky); ctx.lineTo(kx, ky + kr * 0.5); ctx.lineTo(kx - kr * 0.5, ky); ctx.closePath(); ctx.fill();
  if (inWin) sparkle(ctx, Math.round(kx), Math.round(ky), 26 + 8 * Math.sin(t * 30), 4, '#fff');
}

function drawMeterFlash(ctx, i, st, h, t, k) {
  // k = seconds since release
  const S = view.S;
  let hx = st.mHX[i], hy = st.mHY[i];
  const pl = h.players[i];
  if (pl && pl.head && pl.head.visible !== false) { hx = pl.head.x / S; hy = pl.head.y / S; }
  const R = MET_R, ccy = meterY(hx, hy);
  const q = st.mQual[i];
  const good = q === 'PERFECT', ok = q === 'GOOD';
  const col = good ? '#ffd21a' : ok ? '#3dff5a' : '#ff5a2a';
  const fade = 1 - smooth((k - 0.45) / 0.45);
  ctx.globalAlpha = fade;
  meterBlocks(ctx, hx, ccy, R, st.mT[i], st.mG0[i], st.mG1[i], t, 'flash', ((k * 16) | 0) % 2, col);
  const rk = clamp(k / 0.5);
  ctx.globalAlpha = (1 - rk) * fade; ctx.strokeStyle = col; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(hx, ccy, R + 16 + rk * 70, Math.PI, TAU); ctx.stroke();
  ctx.globalAlpha = 1;
  if (q) {
    const pop = 1 + 0.35 * Math.sin(clamp(k / 0.25) * Math.PI) * (1 - clamp(k / 0.5));
    const text = q === 'PERFECT' ? 'PERFECT!' : q;
    const overSb = hx > view.W / 2 - 445 - 120 && hx < view.W / 2 + 445 + 120;
    const qy = Math.max(ccy - R - 56 - k * 26, overSb ? 250 : 50); // never under the scoreboard / shot clock
    drawText(ctx, text, good ? S_Q_GOOD : ok ? S_Q_OK : S_Q_BAD, hx, qy, 0.5, 0.5, pop, fade);
    if (good) sparkleField(ctx, hx, qy + 4, 140, 36, k, 10, i * 9 + 3, ['#fff', '#ffd21a', '#fff7c0'], 16, 4, 2.4);
  }
}

function updateAndDrawMeters(ctx, h, dt, st, t) {
  const seen = st.mSeen;
  seen[0] = seen[1] = seen[2] = seen[3] = false;
  const list = h.shotMeters;
  if (list) {
    for (let k = 0; k < list.length; k++) {
      const m = list[k]; const i = m.idx;
      if (i < 0 || i > 3) continue;
      seen[i] = true;
      st.mT[i] = m.t; st.mG0[i] = m.good0; st.mG1[i] = m.good1;
      if (m.head) { st.mHX[i] = m.head.x / view.S; st.mHY[i] = m.head.y / view.S; }
      if (!m.released) { st.mLive[i] = true; st.mSeenRel[i] = false; st.mRel[i] = -1; }
      else {
        if (!st.mSeenRel[i]) { st.mSeenRel[i] = true; st.mRel[i] = 0; st.mQual[i] = m.quality; }
        st.mLive[i] = false;
      }
    }
  }
  for (let i = 0; i < 4; i++) {
    if (!seen[i]) { st.mLive[i] = false; st.mSeenRel[i] = false; }
    if (st.mLive[i]) drawMeter(ctx, i, st, h, t, true);
    if (st.mRel[i] >= 0) {
      drawMeterFlash(ctx, i, st, h, t, st.mRel[i]);
      st.mRel[i] += dt;
      if (st.mRel[i] > 0.95) st.mRel[i] = -1;
    }
  }
}

// ---- replay styling ---------------------------------------------------------------------------------------------
function drawReplay(ctx, h, st, t, wall) {
  const W = view.W, H = view.H;
  const k = smooth(st.replayT / 0.35);
  const bar = Math.round(H * 0.086 * k);
  // vignette
  const key = W + 'x' + H;
  if (st.vigKey !== key) {
    st.vigKey = key;
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.5)');
    st.vignette = g;
  }
  ctx.fillStyle = st.vignette; ctx.fillRect(0, 0, W, H);
  scanlines(ctx, 0, 0, W, H, 4, 0.10);
  // tracking band
  const by = ((wall * 0.28) % 1.4 - 0.2) * H;
  ctx.globalAlpha = 0.05; ctx.fillStyle = '#fff'; ctx.fillRect(0, by, W, 60); ctx.globalAlpha = 1;
  // letterbox
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, bar); ctx.fillRect(0, H - bar, W, bar);
  ctx.fillStyle = '#ff3b30'; ctx.fillRect(0, bar - 4, W, 4); ctx.fillRect(0, H - bar, W, 4);
  if (k > 0.9) {
    // badge in the bottom bar
    const bw = 400, bh = 66, bx = 60, byy = H - bar + (bar - bh) / 2 + 1;
    nbox(ctx, bx - 4, byy - 4, bw + 8, bh + 8, 8, '#000');
    nbox(ctx, bx, byy, bw, bh, 7, '#ff3b30');
    nbox(ctx, bx + 4, byy + 4, bw - 8, bh - 8, 5, '#8a0e0e');
    const on = ((wall * 2) | 0) % 2 === 0;
    ctx.fillStyle = on ? '#ffffff' : '#ff8a8a'; ctx.fillRect(bx + 22, byy + bh / 2 - 9, 18, 18);
    drawText(ctx, 'REPLAY', S_REPLAY, bx + 62, byy + bh / 2 + 2, 0, 0.5);
    drawText(ctx, 'RIM RIOT TV  \u25CF  ACTION REPLAY', S_REPLAY_SUB, W - 60, H - bar / 2, 1, 0.5);
  }
}

// ---- hints -------------------------------------------------------------------------------------------------------
function drawHints(ctx, h, st) {
  const k = st.hintT;
  if (k > 14) return;
  const alpha = clamp((14 - k) / 1.5) * clamp(k / 0.5);
  let hum0 = false, hum1 = false, humans = 0;
  for (let i = 0; i < h.players.length; i++) { const hm = h.players[i].human; if (hm === 0) hum0 = true; else if (hm === 1) hum1 = true; }
  humans = (hum0 ? 1 : 0) + (hum1 ? 1 : 0);
  if (!humans) return;
  ctx.globalAlpha = alpha;
  const W = view.W, H = view.H;
  const lines = [];
  if (hum0) lines.push(humans === 1 ? 'P1  WASD OR ARROWS MOVE   SPACE SHOOT   E PASS   SHIFT TURBO   Q SHOVE' : 'P1  WASD MOVE   SPACE SHOOT   E PASS   SHIFT TURBO   Q SHOVE');
  if (hum1) lines.push('P2  ARROWS MOVE   K SHOOT   L PASS   J TURBO   ; SHOVE');
  let mw = 0;
  for (let i = 0; i < lines.length; i++) mw = Math.max(mw, textWidth(lines[i], S_HINT));
  const lh = 34, bw = mw + 60, bh = lines.length * lh + 22;
  const x = W / 2 - bw / 2, y = H - bh - 130 + 0;
  nbox(ctx, x, y, bw, bh, 8, 'rgba(0,0,0,0.62)');
  for (let i = 0; i < lines.length; i++) drawText(ctx, lines[i], S_HINT, W / 2, y + 11 + lh * i + lh / 2, 0.5, 0.5);
  ctx.globalAlpha = 1;
}

// ---- main ------------------------------------------------------------------------------------------------------------
export function drawHUDLayer(ctx, h, dt, st, wall) {
  st.t += dt;
  const t = wall; // wall-clock for blink/pulse animation so the HUD never freezes mid-pulse
  // score flash tracking
  for (let s = 0; s < 2; s++) {
    if (h.score[s] !== st.prevScore[s]) { if (st.prevScore[s] >= 0) { st.scoreT[s] = 0; st.scoreD[s] = h.score[s] - st.prevScore[s]; } st.prevScore[s] = h.score[s]; }
    st.scoreT[s] += dt;
  }
  if (h.replay) { st.replayT += dt || 0.016; } else st.replayT = 0;
  st.hintT += dt;

  const ps = h.players;
  // turbo bars + tags
  if (!h.replay) {
    // order tags far -> near so near tags overlap far ones
    const o = st.order;
    for (let i = 0; i < 4; i++) o[i] = i;
    for (let a = 1; a < 4; a++) { const v = o[a]; let b = a - 1; const vy = ps[v].head ? ps[v].head.y : 0; while (b >= 0 && (ps[o[b]].head ? ps[o[b]].head.y : 0) > vy) { o[b + 1] = o[b]; b--; } o[b + 1] = v; }
    updateAndDrawMeters(ctx, h, dt, st, t);
    layoutTags(h, st);
    for (let a = 0; a < 4; a++) drawTag(ctx, ps[o[a]], h, t, st, o[a]);
    for (let i = 0; i < 4; i++) { const p = ps[i]; if (p.human === 0 || p.human === 1) turboBar(ctx, p, p.human, h, st, t); }
    if (!h.film && !st.paused) drawHints(ctx, h, st);
  }
  if (h.replay) {
    drawReplay(ctx, h, st, t, wall);
    ctx.save();
    const sc = 0.62, cx = view.W / 2;
    ctx.translate(cx, 10); ctx.scale(sc, sc); ctx.translate(-cx, -16);
    drawScoreboard(ctx, h, st, t, true);
    ctx.restore();
  } else drawScoreboard(ctx, h, st, t);
}

// ---- warm-up ----------------------------------------------------------------------------------------------------------
/** Tasks (each `(ctx) => void`) that cache every sprite the HUD needs: digits, clocks, abbreviations, names, chips, flashes. */
export function hudWarmTasks(teams, players) {
  const tasks = [];
  const range = (a, b) => { const out = []; for (let i = a; i <= b; i++) out.push(i); return out; };
  // plain digit / clock strings (direct sprite builds, no drawing)
  for (let a = 0; a < 100; a += 10) tasks.push(() => { for (let n = a; n < a + 10; n++) { sprite(String(n), S_SCORE); sprite(String(n), S_SCORE_HOT); } });
  tasks.push(() => { for (const n of range(100, 140)) sprite(String(n), S_SCORE); for (const n of [1, 2, 3]) sprite('+' + n, S_PLUS); });
  for (let a = 10; a <= 120; a += 37) {
    tasks.push(() => { for (let s = a; s < a + 37 && s <= 120; s++) sprite(fmtClock(s - 0.5), S_CLOCK); });
  }
  tasks.push(() => { for (let k = 99; k >= 0; k--) sprite((k / 10).toFixed(1), S_CLOCK_LOW); });
  tasks.push(() => { for (let n = 0; n <= 24; n++) { sprite(String(n), S_SHOT); sprite(String(n), S_SHOT_RED); } for (const q of ['Q1', 'Q2', 'Q3', 'Q4', 'OT', '2OT', '3OT']) sprite(q, S_QTR); });
  // full HUD frames with every team and player in every tag flavour (CPU / human / on fire, both flicker phases)
  const frame = (ti0, ti1, humans, fire, extra) => (ctx) => {
    const st = createHudState();
    const cols = [teams[ti0].home.primary, teams[ti1].home.primary];
    const ps = [];
    for (let s = 0; s < 2; s++) {
      const ti = s ? ti1 : ti0;
      for (let k = 0; k < 2; k++) {
        const i = s * 2 + k, pd = players[teams[ti].players[k]];
        ps.push({
          idx: i, team: s, slot: k, name: pd.name, short: pd.short, number: pd.number, turbo: 0.6, fire: !!fire, hasBall: i === 0,
          human: humans[i], head: { x: 360 + i * 280, y: 560, visible: true }, stats: null, dunkReady: false, oopReady: false, tipper: false,
        });
      }
    }
    const h = {
      phase: 'play', quarter: 1, quarterLabel: 'Q1', clock: 90, shotClock: 14, score: [0, 0], teams: [teams[ti0], teams[ti1]], colors: cols,
      possession: 0, players: ps, shotMeters: [], replay: false, film: false,
    };
    if (extra) extra(h);
    drawHUDLayer(ctx, h, 0.02, st, 0);
    drawHUDLayer(ctx, h, 0.02, st, 0.1);
    return h;
  };
  for (const [a, b] of [[0, 1], [2, 3]]) {
    tasks.push(frame(a, b, [-1, -1, -1, -1], false));
    tasks.push(frame(a, b, [0, -1, 1, -1], false));
    tasks.push(frame(a, b, [-1, 0, -1, 1], false));
    tasks.push(frame(a, b, [-1, -1, -1, -1], true));
    tasks.push(frame(a, b, [0, 1, 0, 1], true));
    tasks.push(frame(a, b, [0, -1, -1, -1], false));               // single-human hint line
    tasks.push(frame(a, b, [0, -1, 1, -1], false, (h) => { h.score = [8, 7]; h.players[0].dunkReady = true; h.players[2].oopReady = true; }));
    tasks.push(frame(a, b, [0, -1, 1, -1], false, (h) => { h.phase = 'tipoff'; h.players[0].tipper = true; h.players[2].tipper = true; }));
    tasks.push(frame(a, b, [-1, -1, -1, -1], false, (h) => { h.shotClock = 3.2; h.clock = 4.2; h.score = [12, 9]; }));
  }
  // shot meter: live frame then a release flash for every quality
  tasks.push((ctx) => {
    for (const q of ['PERFECT', 'GOOD', 'EARLY', 'LATE']) {
      const st = createHudState();
      const mk = (released) => ({ idx: 0, head: { x: 600, y: 560 }, t: 0.5, good0: 0.44, good1: 0.56, released, quality: released ? q : null });
      const h = {
        phase: 'play', quarter: 1, quarterLabel: 'Q1', clock: 60, shotClock: 10, score: [0, 0], teams: [teams[0], teams[1]], colors: [teams[0].home.primary, teams[1].home.primary],
        possession: 0, replay: false, film: true, shotMeters: [mk(false)],
        players: [0, 1, 2, 3].map((i) => ({ idx: i, team: i >> 1, slot: i & 1, name: 'A', short: 'A', number: 1, turbo: 0.5, fire: false, hasBall: false, human: i === 0 ? 0 : -1, head: { x: 600 + i * 100, y: 560, visible: true }, stats: null })),
      };
      drawHUDLayer(ctx, h, 0.02, st, 0);
      h.shotMeters = [mk(true)];
      drawHUDLayer(ctx, h, 0.02, st, 0.05);
    }
  });
  // replay badge (needs > 0.35 s of replay time to show)
  tasks.push((ctx) => frame(0, 1, [-1, -1, -1, -1], false, (h) => { h.replay = true; })(ctx));
  tasks.push((ctx) => {
    const st = createHudState();
    const h = { phase: 'replay', quarter: 1, quarterLabel: 'Q1', clock: 60, shotClock: null, score: [0, 0], teams: [teams[0], teams[1]], colors: [teams[0].home.primary, teams[1].home.primary], possession: 0, replay: true, film: false, shotMeters: [], players: [0, 1, 2, 3].map((i) => ({ idx: i, team: i >> 1, slot: i & 1, name: 'A', short: 'A', number: 1, turbo: 0.5, fire: false, hasBall: false, human: -1, head: { x: 0, y: 0, visible: false }, stats: null })) };
    drawHUDLayer(ctx, h, 0.5, st, 0);
    drawHUDLayer(ctx, h, 0.1, st, 0.1);
  });
  return tasks;
}
