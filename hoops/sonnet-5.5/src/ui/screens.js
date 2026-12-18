// Overlay screens: pre-tip-off intro card, quarter break / halftime panel, final screen with box score, pause.
import { view } from './view.js';
import { style, drawText, textWidth, sprite, GOLD } from './text.js';
import { nbox, css, rgba, clamp, easeOutCubic, easeOutBack, sparkleField, debris, drawIcon, rayBurst, darken } from './gfx.js';
import { ST, vignette, dimScreen, hintBar, humanTag, cpuTag, badge, crestAt } from './uikit.js';
import { controlsCard } from './controls.js';
import { LEAGUE } from '../shared/teams.js';

const S_VS = style({ px: 24, fill: [[0, '#ffffff'], [0.4, '#fff08a'], [0.5, '#ffb000'], [1, '#ff4a00']], outline: '#fff', ow: 2, outline2: '#1a0400', ow2: 8, shadow: 'rgba(0,0,0,.6)', sx: 8, sy: 10, gloss: 0.2 });
const S_TEAMBIG = style({ px: 10, fill: '#fff', outline: '#000', ow: 3.5, shadow: 'rgba(0,0,0,.55)', sx: 4, sy: 5 });
const S_CITY = style({ px: 5, font: 'std', fill: '#fff', outline: '#000', ow: 2, gap: 2 });
const S_WIN = style({ px: 10, fill: GOLD, outline: '#7a1a00', ow: 3.5, outline2: '#000', ow2: 3.5, shadow: 'rgba(0,0,0,.55)', sx: 5, sy: 7, gloss: 0.3 });
const S_SCORE_BIG = style({ px: 18, fill: [[0, '#ffffff'], [0.5, '#ffffff'], [0.5, '#dfe6ff'], [1, '#b0bcf0']], outline: '#000', ow: 4, shadow: 'rgba(0,0,0,.55)', sx: 6, sy: 8 });
const S_SCORE_WIN = style({ px: 18, fill: GOLD, outline: '#5a2a00', ow: 4, outline2: '#000', ow2: 3, shadow: 'rgba(0,0,0,.55)', sx: 6, sy: 8, gloss: 0.3 });
const S_SCORE_BIG_S = style({ px: 10, fill: '#fff', outline: '#000', ow: 3, shadow: 'rgba(0,0,0,.5)', sx: 3, sy: 4 });
const S_SCORE_WIN_S = style({ px: 10, fill: GOLD, outline: '#5a2a00', ow: 3, outline2: '#000', ow2: 2, shadow: 'rgba(0,0,0,.5)', sx: 3, sy: 4, gloss: 0.3 });
const S_BTN = style({ px: 6, fill: '#fff', outline: '#000', ow: 2.5 });
const S_BTN_ON = style({ px: 6, fill: '#1a1000' });
const S_TH = style({ px: 3, font: 'std', fill: '#8fa0e8', gap: 2 });
const S_TD = style({ px: 4, font: 'std', fill: '#fff', outline: '#000', ow: 1.4, gap: 1 });
const S_TDG = style({ px: 4, font: 'std', fill: '#ffd21a', outline: '#000', ow: 1.4, gap: 1 });
const S_NUM = style({ px: 6, fill: '#fff', outline: '#000', ow: 2 });
const S_NUMG = style({ px: 6, fill: GOLD, outline: '#5a2a00', ow: 2.5, outline2: '#000', ow2: 2 });

const nowSec = () => (typeof performance !== 'undefined' ? performance.now() / 1000 : 0);

export function createScreens({ teams, players, audio }) {
  const sfx = (n) => { try { audio && audio.sfx && audio.sfx(n); } catch (e) { /* optional */ } };
  const api = { replay: false }; // api.replay is set by the UI every frame: a replay is on screen

  const teamIdx = (t) => (typeof t === 'number' ? t : (t && t.id ? teams.findIndex((x) => x.id === t.id) : 0));
  const kit = (idx, side, other) => (side === 1 && other === idx ? teams[idx].away : teams[idx].home);

  function sideColors(info) {
    if (info.colors) return info.colors.map((c) => ({ primary: c, secondary: 0xffffff }));
    return null;
  }

  // ===================================================================================================================
  // INTRO
  // ===================================================================================================================
  const intro = { active: false, t0: 0, cfg: null, venue: '', modeLabel: '', done: null, t: 0 };
  api.showIntro = (info = {}, wall = 0) => {
    const cfg = info.config || info;
    intro.cfg = cfg;
    intro.t = wall; intro.t0 = wall; intro.r0 = nowSec(); intro.active = true; intro.done = info.onDone || null;
    const t0 = teamIdx(cfg.teams[0]), t1 = teamIdx(cfg.teams[1]);
    intro.idx = [t0, t1];
    intro.kits = [kit(t0, 0, t1), kit(t1, 1, t0)];
    intro.venue = info.venue || teams[t0].court;
    intro.humans = cfg.humans || [];
    const diffs = ['ROOKIE', 'PRO', 'LEGEND'];
    const modeNames = { '1p': '1 PLAYER', versus: '2 PLAYERS VERSUS', coop: '2 PLAYERS CO-OP', cpu: 'CPU DEMO' };
    intro.modeLabel = (modeNames[cfg.mode] || '') + (cfg.difficulty != null ? '   \u25CF   ' + diffs[cfg.difficulty] : '');
  };
  api.intro = intro;

  function drawIntro(ctx, wall) {
    const W = view.W, H = view.H;
    intro.t = wall;
    const age = wall - intro.t0;
    vignette(ctx, 0.55, 0.35);
    const k = easeOutCubic(clamp(age / 0.55));
    const mid = W / 2;
    for (let side = 0; side < 2; side++) {
      const idx = intro.idx[side], team = teams[idx], kt = intro.kits[side];
      const dir = side === 0 ? -1 : 1;
      const off = (1 - k) * W * 0.6 * dir;
      ctx.save(); ctx.translate(off, 0);
      // slanted colour panel
      const slant = 110;
      ctx.beginPath();
      if (side === 0) { ctx.moveTo(0, 0); ctx.lineTo(mid + slant, 0); ctx.lineTo(mid - slant, H); ctx.lineTo(0, H); }
      else { ctx.moveTo(W, 0); ctx.lineTo(mid + slant, 0); ctx.lineTo(mid - slant, H); ctx.lineTo(W, H); }
      ctx.closePath();
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, rgba(kt.primary, 0.92)); g.addColorStop(1, rgba(darken(kt.primary, 0.5), 0.92));
      ctx.fillStyle = g; ctx.fill();
      ctx.lineWidth = 10; ctx.strokeStyle = css(kt.secondary); ctx.stroke();
      // stripes
      ctx.save(); ctx.clip();
      ctx.globalAlpha = 0.12; ctx.fillStyle = css(kt.secondary);
      for (let i = 0; i < 9; i++) { const x = (side === 0 ? 40 : mid + 200) + i * 90; ctx.fillRect(x, 0, 28, H); }
      ctx.restore();
      ctx.restore();
      // content centred in the panel's visible area
      const cx = side === 0 ? mid * 0.5 - 40 : mid * 1.5 + 40;
      const cxo = cx + off;
      const crestD = clamp((age - 0.35) / 0.4);
      crestAt(ctx, team, kt, cxo, 250 - (1 - easeOutBack(crestD)) * 100, 4.4, wall + side, 5);
      drawText(ctx, team.city, S_CITY, cxo, 372, 0.5, 0.5, 1, clamp((age - 0.45) / 0.3));
      drawText(ctx, team.name, S_TEAMBIG, cxo, 428, 0.5, 0.5, 1, clamp((age - 0.5) / 0.3));
      for (let p = 0; p < 2; p++) {
        const pl = players[team.players[p]];
        const px = cxo + (p === 0 ? -1 : 1) * 190, d = clamp((age - 0.65 - p * 0.15 - side * 0.08) / 0.4);
        const pop = easeOutBack(d);
        ctx.save(); ctx.translate(px, 700); ctx.scale(Math.max(0.01, pop), Math.max(0.01, pop)); ctx.translate(-px, -700);
        badge(ctx, pl, kt, px - 80, 530, 5, '#fff', wall + p);
        drawText(ctx, pl.short, ST.label, px, 748, 0.5, 0.5);
        drawText(ctx, '#' + pl.number + '  ' + pl.pos, ST.labelDim, px, 784, 0.5, 0.5);
        const hum = intro.humans.find((h) => h.team === side && h.slot === p);
        if (hum) humanTag(ctx, hum.pad, px, 830, 90, 40); else cpuTag(ctx, px, 830, 90, 40);
        ctx.restore();
      }
    }
    // VS
    const vd = clamp((age - 0.55) / 0.25);
    if (vd > 0) {
      const sc = vd < 1 ? 3 - 2 * easeOutCubic(vd) : 1 + 0.03 * Math.sin(wall * 4);
      rayBurst(ctx, mid, 470, 480, 20, wall * 0.3, 0xffd628, null, 0.5 * vd);
      drawText(ctx, 'VS', S_VS, mid, 470, 0.5, 0.5, sc, vd);
      sparkleField(ctx, mid, 470, 200, 130, wall, 14, 7, ['#fff', '#ffd21a'], 24, 5, 1.5);
    }
    // header / footer
    nbox(ctx, mid - 520, 28, 1040, 100, 10, 'rgba(4,6,20,0.78)');
    drawText(ctx, LEAGUE.long, ST.labelGold, mid, 62, 0.5, 0.5);
    drawText(ctx, intro.venue.toUpperCase(), ST.h2, mid, 104, 0.5, 0.5);
    nbox(ctx, mid - 520, H - 190, 1040, 160, 10, 'rgba(4,6,20,0.78)');
    drawText(ctx, intro.modeLabel, ST.label, mid, H - 150, 0.5, 0.5);
    const blink = age > 0.9 ? 0.5 + 0.5 * Math.sin(wall * 6) : 0;
    ctx.globalAlpha = 0.4 + 0.6 * blink;
    drawText(ctx, 'PRESS ANY BUTTON', ST.press, mid, H - 84, 0.5, 0.5);
    ctx.globalAlpha = 1;
  }

  intro.input = (ev) => {
    if (!intro.active) return false;
    // short anti-skip guard in REAL time (the wall clock is clamped per frame, so it crawls on slow frames)
    if (nowSec() - intro.r0 < 0.35) return true;
    sfx('uiok');
    intro.active = false;
    const cb = intro.done; intro.done = null;
    if (api.onIntroDone) api.onIntroDone();
    if (cb) cb();
    return true;
  };

  // ===================================================================================================================
  // BREAK
  // ===================================================================================================================
  const brk = { active: false, t0: 0, t: 0, info: null, left: 0, cmp: 0 };
  api.showBreak = (info, wall = 0) => {
    brk.active = true; brk.t0 = wall; brk.t = wall; brk.r0 = nowSec(); brk.cmp = api.replay ? 1 : 0; brk.info = normInfo(info);
    brk.left = info.seconds != null ? info.seconds : -1;
    brk.done = info.onDone || null;
  };
  api.brk = brk;

  function normInfo(info) {
    const ti = info.teams ? info.teams.map(teamIdx) : [0, 1];
    const sameTeam = ti[0] === ti[1];
    const cols = [teams[ti[0]].home, sameTeam ? teams[ti[1]].away : teams[ti[1]].home];
    const kitFromColors = info.colors && info.colors.length === 2 ? info.colors.map((c, i) => ({ ...cols[i], primary: c })) : cols;
    const zero = { pts: 0, dunks: 0, reb: 0, stl: 0, blk: 0, shv: 0, threes: 0 };
    const ps = (info.players || []).map((p) => Object.assign({}, p, { stats: Object.assign({}, zero, p.stats) }));
    return Object.assign({}, info, { ti, kits: kitFromColors, byQuarter: info.byQuarter || [[], []], score: info.score || [0, 0], players: ps });
  }

  function qLabels(n) { const out = []; for (let i = 0; i < n; i++) out.push(i < 4 ? 'Q' + (i + 1) : (i === 4 ? 'OT' : (i - 3) + 'OT')); return out; }

  /** Quarter table. Draws header + 2 team rows. Returns total height. */
  function scoreTable(ctx, info, x, y, w, big = false, win = -1) {
    const nq = Math.max(info.byQuarter[0].length, info.byQuarter[1].length, 4);
    const labels = qLabels(nq);
    const nameW = 420, totW = big ? 220 : 130, colW = (w - nameW - totW) / nq, rowH = big ? 84 : 62;
    nbox(ctx, x - 4, y - 4, w + 8, rowH * 3 + 8, 8, '#000');
    nbox(ctx, x, y, w, rowH * 3, 6, 'rgba(10,14,44,0.88)');
    labels.forEach((l, i) => drawText(ctx, l, S_TH, x + nameW + colW * (i + 0.5), y + rowH / 2, 0.5, 0.5));
    drawText(ctx, 'TOTAL', S_TH, x + w - totW / 2, y + rowH / 2, 0.5, 0.5);
    for (let s = 0; s < 2; s++) {
      const ry = y + rowH * (s + 1);
      const team = teams[info.ti[s]], kt = info.kits[s];
      ctx.fillStyle = css(kt.primary); ctx.fillRect(x + 6, ry + 6, 12, rowH - 12);
      drawText(ctx, team.abbr + '  ' + team.name, S_TD, x + 34, ry + rowH / 2, 0, 0.5);
      for (let i = 0; i < nq; i++) {
        const v = info.byQuarter[s][i];
        drawText(ctx, v == null ? '-' : String(v), S_TD, x + nameW + colW * (i + 0.5), ry + rowH / 2, 0.5, 0.5, 1, v == null ? 0.4 : 1);
      }
      const wins = info.score[s] > info.score[1 - s];
      drawText(ctx, String(info.score[s]), big ? (wins ? S_SCORE_WIN_S : S_SCORE_BIG_S) : (wins ? S_NUMG : S_NUM), x + w - totW / 2, ry + rowH / 2, 0.5, 0.5);
    }
    return rowH * 3;
  }

  function topScorer(info, side) {
    let best = null;
    for (const p of info.players) if (p.team === side && (!best || (p.stats ? p.stats.pts : 0) > best.stats.pts)) best = p;
    return best;
  }

  // While a highlight replay plays during the break the panel shrinks to a corner card so the replay stays visible.
  function drawBreakCompact(ctx, wall, a, n) {
    const W = view.W, info = brk.info;
    const H = view.H, pw = 640, ph = 224, px = W / 2 - pw / 2, py = H - Math.round(H * 0.086) - 16 - ph; // bottom centre, just above the letterbox bar
    ctx.globalAlpha = a;
    nbox(ctx, px - 6, py - 6, pw + 12, ph + 12, 12, '#000');
    nbox(ctx, px - 3, py - 3, pw + 6, ph + 6, 10, '#ffd21a');
    nbox(ctx, px, py, pw, ph, 8, 'rgba(8,12,40,0.86)');
    const title = info.title || (info.quarter === 2 ? 'HALFTIME' : 'END OF Q' + (info.quarter || 1));
    drawText(ctx, title, ST.h2gold, px + pw / 2, py + 44, 0.5, 0.5);
    for (let s = 0; s < 2; s++) {
      const team = teams[info.ti[s]], cx = px + pw / 2 + (s === 0 ? -1 : 1) * 215;
      drawText(ctx, team.abbr, ST.h3, cx, py + 104, 0.5, 0.5);
      const win = info.score[s] > info.score[1 - s];
      drawText(ctx, String(info.score[s]), win ? S_NUMG : S_NUM, px + pw / 2 + (s === 0 ? -70 : 70), py + 104, 0.5, 0.5);
    }
    drawText(ctx, '-', S_NUM, px + pw / 2, py + 104, 0.5, 0.5);
    if (n >= 0) drawText(ctx, (info.nextLabel || 'NEXT QUARTER') + ' IN ' + n, ST.labelGold, px + pw / 2, py + 164, 0.5, 0.5);
    ctx.globalAlpha = a * (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(wall * 6)));
    drawText(ctx, 'PRESS ANY BUTTON', ST.labelDim, px + pw / 2, py + 202, 0.5, 0.5);
    ctx.globalAlpha = 1;
  }

  function drawBreak(ctx, wall, dtw) {
    const W = view.W, H = view.H, info = brk.info;
    brk.t = wall;
    const age = wall - brk.t0;
    // countdown (runs whichever layout is showing)
    let n = -1;
    if (brk.left >= 0) {
      brk.left -= dtw;
      n = Math.max(0, Math.ceil(brk.left));
      if (brk.left <= 0) { brk.active = false; const cb = brk.done; brk.done = null; if (api.onBreakDone) api.onBreakDone(); if (cb) cb(); return; }
    }
    // full panel <-> compact corner card, depending on whether a replay is on screen
    brk.cmp += ((api.replay ? 1 : 0) - brk.cmp) * Math.min(1, dtw * 9);
    const full = 1 - brk.cmp;
    if (brk.cmp > 0.02) drawBreakCompact(ctx, wall, clamp(brk.cmp * 1.2) * clamp(age / 0.3), n);
    if (full < 0.02) return;
    dimScreen(ctx, 0.36 * clamp(age / 0.3) * full);
    const k = easeOutCubic(clamp(age / 0.4)) * full;
    const pw = 1300, ph = 820, px = W / 2 - pw / 2, py = H / 2 - ph / 2 + (1 - k) * 160 - 10;
    ctx.globalAlpha = k;
    nbox(ctx, px - 8, py - 8, pw + 16, ph + 16, 14, '#000');
    nbox(ctx, px - 4, py - 4, pw + 8, ph + 8, 12, '#ffd21a');
    nbox(ctx, px, py, pw, ph, 10, 'rgba(8,12,40,0.84)');
    // title ribbon
    const title = info.title || (info.quarter === 2 ? 'HALFTIME' : 'END OF Q' + (info.quarter || 1));
    drawText(ctx, title, ST.h1, W / 2, py + 70, 0.5, 0.5);
    // score row with crests
    for (let s = 0; s < 2; s++) {
      const cx = W / 2 + (s === 0 ? -1 : 1) * 500, team = teams[info.ti[s]];
      crestAt(ctx, team, info.kits[s], cx + (s === 0 ? -130 : 130), py + 205, 2.5, wall + s, 3);
      drawText(ctx, team.abbr, ST.h2, cx, py + 180, 0.5, 0.5);
      drawText(ctx, team.name, ST.labelDim, cx, py + 236, 0.5, 0.5);
      const win = info.score[s] > info.score[1 - s];
      drawText(ctx, String(info.score[s]), win ? S_SCORE_WIN : S_SCORE_BIG, W / 2 + (s === 0 ? -190 : 190), py + 205, 0.5, 0.5);
    }
    drawText(ctx, '-', S_SCORE_BIG, W / 2, py + 205, 0.5, 0.5);
    scoreTable(ctx, info, px + 80, py + 290, pw - 160);
    // leaders
    const ly = py + 524;
    drawText(ctx, 'TOP SCORERS', S_TH, W / 2, ly, 0.5, 0.5);
    for (let s = 0; s < 2; s++) {
      const p = topScorer(info, s);
      if (!p) continue;
      const cx = px + 90 + s * (pw / 2 - 20);
      const pl = players[teams[info.ti[s]].players[p.slot]];
      if (pl) badge(ctx, pl, info.kits[s], cx, ly + 30, 3, '#fff', wall);
      drawText(ctx, p.short || p.name, ST.h3, cx + 130, ly + 66, 0, 0.5);
      drawText(ctx, p.stats.pts + ' PTS  ' + p.stats.dunks + ' DNK  ' + p.stats.reb + ' REB', ST.smallGold, cx + 130, ly + 112, 0, 0.5);
    }
    // footer
    if (n >= 0) drawText(ctx, (info.nextLabel || 'NEXT QUARTER') + ' IN ' + n, ST.h3gold, W / 2, py + ph - 100, 0.5, 0.5);
    const blink = 0.5 + 0.5 * Math.sin(wall * 6);
    ctx.globalAlpha = k * (0.45 + 0.55 * blink);
    drawText(ctx, 'PRESS ANY BUTTON', ST.label, W / 2, py + ph - 46, 0.5, 0.5);
    ctx.globalAlpha = 1;
  }
  brk.input = () => {
    if (!brk.active) return false;
    if (nowSec() - brk.r0 < 0.4) return true;
    sfx('uiok');
    brk.active = false;
    const cb = brk.done; brk.done = null;
    if (api.onBreakDone) api.onBreakDone();
    if (cb) cb();
    return true;
  };

  // ===================================================================================================================
  // FINAL
  // ===================================================================================================================
  const fin = { active: false, t0: 0, t: 0, info: null, sel: 0, done: null };
  api.showFinal = (info, wall = 0) => {
    fin.active = true; fin.t0 = wall; fin.t = wall; fin.r0 = nowSec(); fin.info = normInfo(info); fin.sel = 0; fin.done = info.onDone || null;
    const s = fin.info.score;
    fin.winner = info.winner != null ? info.winner : (s[0] > s[1] ? 0 : s[1] > s[0] ? 1 : -1);
  };
  api.fin = fin;
  const COLS = [['PTS', 'pts'], ['DNK', 'dunks'], ['REB', 'reb'], ['STL', 'stl'], ['BLK', 'blk'], ['SHV', 'shv'], ['3PM', 'threes']];

  function drawFinal(ctx, wall) {
    const W = view.W, H = view.H, info = fin.info;
    fin.t = wall;
    const age = wall - fin.t0;
    dimScreen(ctx, 0.62 * clamp(age / 0.4));
    const win = fin.winner;
    const wTeam = win >= 0 ? teams[info.ti[win]] : null;
    const wKit = win >= 0 ? info.kits[win] : null;
    // confetti in the winner's colours
    if (win >= 0) {
      const cols = [css(wKit.primary), css(wKit.secondary), '#ffd21a', '#fff'];
      for (let r = 0; r < 3; r++) debris(ctx, W * (0.2 + r * 0.3), -40, (wall * 0.9 + r * 0.7) % 3.6, 26, r * 17 + Math.floor((wall * 0.9 + r * 0.7) / 3.6), 260, 520, cols, 12, 3.6);
    }
    const k = easeOutCubic(clamp(age / 0.5));
    // winner banner
    const by = 100;
    ctx.globalAlpha = k;
    if (wTeam) {
      rayBurst(ctx, W / 2, by + 40, 900, 26, wall * 0.25, 0xffc828, null, 0.4 * k);
      crestAt(ctx, wTeam, wKit, W / 2 - 700, by + 36, 2.2, wall, 4);
      crestAt(ctx, wTeam, wKit, W / 2 + 700, by + 36, 2.2, wall + 1, 4);
      drawText(ctx, (wTeam.city + ' ' + wTeam.name + ' WIN!'), S_WIN, W / 2, by + 36, 0.5, 0.5, 1 + 0.02 * Math.sin(wall * 5));
    } else drawText(ctx, 'FINAL', S_WIN, W / 2, by + 36, 0.5, 0.5);
    drawText(ctx, info.overtime ? 'FINAL  \u25CF  OVERTIME' : 'FINAL', ST.labelGold, W / 2, by - 46, 0.5, 0.5);
    ctx.globalAlpha = 1;
    // line score with big totals
    const ty0 = by + 100;
    ctx.globalAlpha = clamp((age - 0.35) / 0.4);
    scoreTable(ctx, info, 150, ty0, W - 300, true, win);
    ctx.globalAlpha = 1;
    // box score
    const tx = 150, tw = W - 300, ty = ty0 + 84 * 3 + 40;
    const rowH = 56;
    nbox(ctx, tx - 4, ty - 4, tw + 8, rowH * 5 + 8, 8, '#000');
    nbox(ctx, tx, ty, tw, rowH * 5, 6, 'rgba(10,14,44,0.9)');
    const nameW = 520, colW = (tw - nameW) / COLS.length;
    COLS.forEach(([l], i) => drawText(ctx, l, S_TH, tx + nameW + colW * (i + 0.5), ty + rowH / 2, 0.5, 0.5));
    drawText(ctx, 'PLAYER', S_TH, tx + 40, ty + rowH / 2, 0, 0.5);
    // order: team 0 players then team 1 players
    let best = -1, bestPts = -1;
    for (let i = 0; i < info.players.length; i++) if ((info.players[i].stats.pts || 0) > bestPts) { bestPts = info.players[i].stats.pts; best = i; }
    const rows = [];
    for (let s = 0; s < 2; s++) for (let i = 0; i < info.players.length; i++) if (info.players[i].team === s) rows.push(i);
    rows.forEach((pi, r) => {
      const p = info.players[pi];
      const d = clamp((age - 0.7 - r * 0.12) / 0.3);
      const ry = ty + rowH * (r + 1);
      ctx.globalAlpha = d;
      const kt = info.kits[p.team];
      ctx.fillStyle = css(kt.primary); ctx.fillRect(tx + 6, ry + 6, 12, rowH - 12);
      if (r % 2 === 0) { ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(tx + 20, ry + 3, tw - 26, rowH - 6); }
      drawText(ctx, teams[info.ti[p.team]].abbr, ST.small, tx + 44, ry + rowH / 2, 0, 0.5);
      drawText(ctx, p.short || p.name, S_TD, tx + 130, ry + rowH / 2, 0, 0.5);
      if (pi === best && bestPts > 0) drawIcon(ctx, 'star', tx + 130 + textWidth(p.short || p.name, S_TD) + 30, ry + rowH / 2, 1.1);
      COLS.forEach(([, key], i) => {
        const v = p.stats[key] || 0;
        drawText(ctx, String(v), key === 'pts' ? S_TDG : S_TD, tx + nameW + colW * (i + 0.5), ry + rowH / 2, 0.5, 0.5, 1, v === 0 && key !== 'pts' ? 0.5 : 1);
      });
      ctx.globalAlpha = 1;
    });
    // buttons
    const bd = clamp((age - 1.3) / 0.3);
    ctx.globalAlpha = bd;
    const labels = ['REMATCH', 'NEW GAME'];
    const bw = 400, bh = 86, by2 = H - 170;
    labels.forEach((l, i) => {
      const x = W / 2 + (i === 0 ? -1 : 1) * (bw / 2 + 30) - bw / 2, sel = fin.sel === i;
      nbox(ctx, x - 5, by2 - 5, bw + 10, bh + 10, 10, '#000');
      nbox(ctx, x, by2, bw, bh, 8, sel ? (((wall * 6) | 0) % 2 ? '#ffd21a' : '#ffb000') : '#2a3060');
      nbox(ctx, x + 5, by2 + 5, bw - 10, bh - 10, 6, sel ? '#ffe97a' : '#12183c');
      if (sel) nbox(ctx, x + 5, by2 + 5, bw - 10, (bh - 10) / 2, 6, '#fff3b0');
      drawText(ctx, l, sel ? S_BTN_ON : S_BTN, x + bw / 2, by2 + bh / 2 + 2, 0.5, 0.5);
    });
    ctx.globalAlpha = 1;
    hintBar(ctx, [['\u2190\u2192', 'CHOOSE'], ['ENTER', 'OK']], H - 56);
  }
  fin.input = (ev) => {
    if (!fin.active) return false;
    if (nowSec() - fin.r0 < 0.7) return true;
    if (ev.type === 'nav') {
      if (ev.dir === 'left' || ev.dir === 'up') { fin.sel = 0; sfx('ui'); } else if (ev.dir === 'right' || ev.dir === 'down') { fin.sel = 1; sfx('ui'); }
    } else if (ev.type === 'confirm' || ev.type === 'start') {
      sfx('uiok');
      fin.active = false;
      const choice = fin.sel === 0 ? 'rematch' : 'newgame';
      const cb = fin.done; fin.done = null;
      if (api.onFinal) api.onFinal(choice);
      if (cb) cb(choice);
    }
    return true;
  };

  // ===================================================================================================================
  // PAUSE
  // ===================================================================================================================
  const pz = { active: false, t0: 0, t: 0, sel: 0, cfg: null, humans: null };
  api.showPause = (opts = {}, wall = 0) => {
    pz.active = true; pz.t0 = wall; pz.t = wall; pz.sel = 0; pz.cfg = opts.config || null;
    pz.humanList = opts.humans || (pz.cfg ? pz.cfg.humans.map((h) => h.pad) : null);
    pz.done = opts.onChoice || null;
  };
  api.pz = pz;
  const PITEMS = ['RESUME', 'RESTART', 'QUIT TO MENU'];
  function drawPause(ctx, wall) {
    const W = view.W, H = view.H;
    pz.t = wall;
    const age = wall - pz.t0;
    dimScreen(ctx, 0.55 * clamp(age / 0.2));
    const k = easeOutCubic(clamp(age / 0.3));
    ctx.globalAlpha = k;
    drawText(ctx, 'PAUSED', ST.h1, W / 2, 262 - (1 - k) * 40, 0.5, 0.5, 1.2);
    const bw = 460, bh = 84, gap = 30, total = bw * 3 + gap * 2, x0 = W / 2 - total / 2, by = 322;
    PITEMS.forEach((l, i) => {
      const x = x0 + i * (bw + gap), sel = pz.sel === i;
      nbox(ctx, x - 5, by - 5, bw + 10, bh + 10, 10, '#000');
      nbox(ctx, x, by, bw, bh, 8, sel ? (((wall * 6) | 0) % 2 ? '#ffd21a' : '#ffb000') : '#2a3060');
      nbox(ctx, x + 5, by + 5, bw - 10, bh - 10, 6, sel ? '#ffe97a' : '#12183c');
      if (sel) nbox(ctx, x + 5, by + 5, bw - 10, (bh - 10) / 2, 6, '#fff3b0');
      drawText(ctx, l, sel ? S_BTN_ON : S_BTN, x + bw / 2, by + bh / 2 + 2, 0.5, 0.5);
    });
    // controls reference
    const hs = pz.humanList;
    const one = hs && hs.length === 1;
    if (one) {
      const c = controlsCard(ctx, 0, -9999, 0, ['p1', 'p2'], null, true);
      controlsCard(ctx, (W - c.w) / 2, 450, hs[0] || 0, ['p1', 'p2'], 'CONTROLS   EITHER KEYBOARD LAYOUT OR GAMEPAD', true);
    } else {
      const c = controlsCard(ctx, 0, -9999, 0, ['p1'], null, true);
      const gap2 = 40, tot = c.w * 2 + gap2, sx = (W - tot) / 2;
      controlsCard(ctx, sx, 450, 0, ['p1'], null, true);
      controlsCard(ctx, sx + c.w + gap2, 450, 1, ['p2'], null, true);
    }
    ctx.globalAlpha = 1;
    hintBar(ctx, [['\u2190\u2192', 'CHOOSE'], ['ENTER', 'OK'], ['ESC', 'RESUME']], H - 56);
  }
  pz.input = (ev) => {
    if (!pz.active) return false;
    if (ev.type === 'nav') {
      if (ev.dir === 'left' || ev.dir === 'up') { pz.sel = (pz.sel + 2) % 3; sfx('ui'); } else { pz.sel = (pz.sel + 1) % 3; sfx('ui'); }
    } else if (ev.type === 'confirm') {
      sfx('uiok'); choose(['resume', 'restart', 'quit'][pz.sel]);
    } else if (ev.type === 'back' || ev.type === 'start') { sfx('uiback'); choose('resume'); }
    return true;
  };
  function choose(c) {
    pz.active = false;
    const cb = pz.done; pz.done = null;
    if (api.onPause) api.onPause(c);
    if (cb) cb(c);
  }

  api.draw = (ctx, wall, dtw) => {
    if (intro.active) drawIntro(ctx, wall);
    if (brk.active) drawBreak(ctx, wall, dtw);
    if (fin.active) drawFinal(ctx, wall);
    if (pz.active) drawPause(ctx, wall);
  };
  api.hideAll = () => { intro.active = brk.active = fin.active = pz.active = false; };
  return api;
}

// ---- warm-up ---------------------------------------------------------------------------------------------------------------
/** Tasks (each `(ctx) => void`) that draw the intro / break / final / pause screens with throwaway state so their sprites get cached. */
export function screensWarmTasks(teams, players) {
  const tasks = [];
  const mk = () => createScreens({ teams, players, audio: null });
  const pairs = [[0, 1], [2, 3]];
  const humansFor = { '1p': [{ team: 0, slot: 0, pad: 0 }], versus: [{ team: 0, slot: 0, pad: 0 }, { team: 1, slot: 1, pad: 1 }], coop: [{ team: 0, slot: 0, pad: 0 }, { team: 0, slot: 1, pad: 1 }], cpu: [] };
  const matchInfo = (a, b, topSlot, extra) => {
    const ps = [];
    for (let s = 0; s < 2; s++) {
      const ti = s ? b : a;
      for (let k = 0; k < 2; k++) {
        const pd = players[teams[ti].players[k]];
        ps.push({ idx: s * 2 + k, team: s, slot: k, name: pd.name, short: pd.short, number: pd.number, human: -1, stats: { pts: k === topSlot ? 14 : 6, dunks: 3, reb: 5, stl: 2, blk: 1, shv: 1, threes: 2 } });
      }
    }
    return Object.assign({ teams: [a, b], score: [88, 79], winner: 0, byQuarter: [[22, 20, 24, 22], [18, 21, 19, 21]], players: ps, quarter: 2, overtime: false }, extra);
  };
  // intro: every mode / difficulty label + both team pairs
  const modes = ['1p', 'versus', 'coop', 'cpu'];
  for (const mode of modes) {
    tasks.push((ctx) => {
      const sc = mk();
      for (let d = 0; d < 3; d++) { sc.showIntro({ config: { mode, difficulty: d, teams: [0, 1], humans: humansFor[mode] } }, 0); sc.draw(ctx, 3, 0.016); }
    });
  }
  tasks.push((ctx) => { const sc = mk(); sc.showIntro({ config: { mode: 'versus', difficulty: 1, teams: [2, 3], humans: humansFor.versus } }, 0); sc.draw(ctx, 3, 0.016); });
  // break: countdown strings for every next-label, titles, top-scorer variants, compact (replay) card
  for (const next of ['NEXT QUARTER', 'OVERTIME', 'NEXT']) {
    tasks.push((ctx) => {
      const sc = mk();
      sc.showBreak(matchInfo(0, 1, 0, { title: 'HALFTIME', seconds: 16, nextLabel: next }), 0);
      for (let i = 0; i < 17; i++) sc.draw(ctx, 3 + i, 1.0);
    });
  }
  for (const title of [null, 'END OF Q3', 'END OF Q4', 'END OF OT', 'END OF 2OT', 'END OF 3OT']) {
    tasks.push((ctx) => { const sc = mk(); sc.showBreak(matchInfo(0, 1, 0, { title, quarter: 1 }), 0); sc.draw(ctx, 3, 0.016); });
  }
  for (const [a, b] of pairs) for (const top of [0, 1]) tasks.push((ctx) => { const sc = mk(); sc.showBreak(matchInfo(a, b, top, { title: 'HALFTIME' }), 0); sc.draw(ctx, 3, 0.016); });
  tasks.push((ctx) => { const sc = mk(); sc.replay = true; sc.showBreak(matchInfo(0, 1, 0, { title: 'HALFTIME', seconds: 12 }), 0); sc.draw(ctx, 3, 0.016); sc.draw(ctx, 3.1, 0.016); });
  // final: each team as the winner, overtime, tie
  for (const [a, b] of pairs) for (const win of [0, 1]) {
    tasks.push((ctx) => { const sc = mk(); sc.showFinal(matchInfo(a, b, win, { winner: win, score: win ? [79, 88] : [88, 79] }), 0); sc.draw(ctx, 4, 0.016); });
  }
  tasks.push((ctx) => { const sc = mk(); sc.showFinal(matchInfo(0, 1, 1, { overtime: true, byQuarter: [[22, 20, 24, 22, 6], [18, 21, 19, 21, 4]] }), 0); sc.draw(ctx, 4, 0.016); });
  tasks.push((ctx) => { const sc = mk(); sc.showFinal(matchInfo(2, 3, 0, { winner: -1, score: [80, 80] }), 0); sc.draw(ctx, 4, 0.016); });
  // pause
  for (const hs of [[0], [0, 1]]) tasks.push((ctx) => { const sc = mk(); sc.showPause({ humans: hs }, 0); sc.draw(ctx, 3, 0.016); });
  // big score numerals, per-quarter numbers and box-score values
  for (let a = 0; a < 100; a += 4) {
    tasks.push(() => {
      for (let n = a; n < a + 4; n++) {
        const t = String(n);
        sprite(t, S_SCORE_BIG); sprite(t, S_SCORE_WIN); sprite(t, S_SCORE_BIG_S); sprite(t, S_SCORE_WIN_S);
        sprite(t, S_NUM); sprite(t, S_NUMG); sprite(t, S_TD); sprite(t, S_TDG);
      }
    });
  }
  return tasks;
}
