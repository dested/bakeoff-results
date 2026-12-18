// Menu flow: title -> mode (+difficulty) -> team/player select -> controls card -> onStart(matchConfig).
// Everything is drawn semi-transparent over the live 3D flyover (never an opaque full-screen fill).
import { view, humanCol } from './view.js';
import { style, drawText, textWidth, GOLD, charAdvance } from './text.js';
import { nbox, css, rgba, clamp, easeOutCubic, easeOutBack, sparkleField, flameRow, drawIcon, FLAME_PAL } from './gfx.js';
import { ST, vignette, hintBar, humanTag, cpuTag, statBar, badge, crestAt, stepPips } from './uikit.js';
import { controlsCard } from './controls.js';
import { LEAGUE } from '../shared/teams.js';

const S_LOGO = style({ px: 24, gap: 1, fill: [[0, '#fffbd0'], [0.38, '#ffd21a'], [0.5, '#ff9a00'], [0.52, '#ff5a00'], [1, '#d01a00']], outline: '#fff', ow: 3, outline2: '#1a0400', ow2: 9, shadow: 'rgba(0,0,0,0.55)', sx: 8, sy: 12, gloss: 0.18 });
const S_TAGLINE = style({ px: 4, gap: 2, fill: '#fff', outline: '#000', ow: 2, shadow: 'rgba(0,0,0,.6)', sx: 3, sy: 4 });
const S_LEAGUE = style({ px: 4, font: 'std', gap: 3, fill: '#ffd21a', outline: '#000', ow: 1.6 });
const S_MODE_T = style({ px: 6, fill: '#fff', outline: '#000', ow: 2.5, shadow: 'rgba(0,0,0,.5)', sx: 3, sy: 4 });
const S_MODE_TS = style({ px: 6, fill: GOLD, outline: '#5a2a00', ow: 2.5, outline2: '#000', ow2: 2, shadow: 'rgba(0,0,0,.5)', sx: 3, sy: 4 });
const S_PLAYER_N = style({ px: 6, fill: '#fff', outline: '#000', ow: 2.5 });
const S_DIFF = style({ px: 6, fill: '#fff', outline: '#000', ow: 2.5 });
const S_DIFF_ON = style({ px: 6, fill: '#1a1000', gap: 0 });
const S_ARROW = style({ px: 6, fill: '#ffd21a', outline: '#000', ow: 2 });

export const MODES = [
  { id: '1p', title: '1 PLAYER', desc: 'YOU AND A CPU TEAMMATE VS TWO CPU PLAYERS', tags: [['P1', 'CPU'], ['CPU', 'CPU']] },
  { id: 'versus', title: '2 PLAYERS VERSUS', desc: 'P1 VS P2, EACH WITH A CPU TEAMMATE', tags: [['P1', 'CPU'], ['P2', 'CPU']] },
  { id: 'coop', title: '2 PLAYERS CO-OP', desc: 'P1 AND P2 TEAM UP AGAINST THE CPU', tags: [['P1', 'P2'], ['CPU', 'CPU']] },
];
const DEMO = { id: 'cpu', title: 'CPU DEMO', desc: 'WATCH TWO CPU TEAMS PLAY', tags: [['CPU', 'CPU'], ['CPU', 'CPU']] };
export const DIFFS = [
  { name: 'ROOKIE', desc: 'RELAXED CPU. A WIDE GREEN ZONE. LEARN THE ROPES.' },
  { name: 'PRO', desc: 'BALANCED. THE WAY THE GAME WAS MEANT TO BE PLAYED.' },
  { name: 'LEGEND', desc: 'RELENTLESS CPU. TIGHT WINDOWS. NO MERCY.' },
];
const STAT_ROWS = [['SPEED', 'speed'], ['DUNK', 'dunk'], ['SHOOT', 'shoot'], ['THREE', 'three'], ['PASS', 'pass'], ['STEAL', 'steal'], ['BLOCK', 'block'], ['POWER', 'strength']];

export function createMenus({ teams, players, audio, onStart }) {
  const sfx = (n) => { try { audio && audio.sfx && audio.sfx(n); } catch (e) { /* audio is optional */ } };
  const m = {
    active: false, screen: 'title', enterT: 0, dir: 1, t: 0,
    modeIdx: 0, diffIdx: 1, teamCur: 0, playerCur: 0, step: 0, picks: [], opts: {},
    onStart,
  };
  const memory = { modeIdx: 0, diffIdx: 1, teamCur: 1 }; // first-time default: the Scorpions (high-flying STING)

  function go(screen, dir = 1) { m.screen = screen; m.dir = dir; m.enterT = m.t; }

  const modes = () => (m.opts.demo ? MODES.concat([DEMO]) : MODES);
  const curMode = () => modes()[m.modeIdx] || MODES[0];

  function show(screen = 'title', opts = {}, wall = m.t) {
    m.active = true; m.opts = opts; m.t = wall;
    m.modeIdx = memory.modeIdx; m.diffIdx = memory.diffIdx;
    if (opts.mode) { const i = MODES.findIndex((x) => x.id === opts.mode); if (i >= 0) m.modeIdx = i; }
    if (opts.difficulty != null) m.diffIdx = opts.difficulty;
    m.step = 0; m.picks = []; m.playerCur = 0; m.teamCur = memory.teamCur;
    if (screen === 'controls' && !m.picks.length) { m.picks = [{ team: 0, slot: 0 }, { team: 2, slot: 1 }]; }
    go(screen, 1);
  }
  function hide() { m.active = false; }

  function pickersNeeded() { return curMode().id === 'versus' ? 2 : 1; }

  function buildConfig() {
    const mode = curMode().id;
    if (mode === 'cpu') {
      const a = (Math.random() * teams.length) | 0;
      const b = (a + 1 + ((Math.random() * (teams.length - 1)) | 0)) % teams.length;
      return { mode, difficulty: m.diffIdx, teams: [a, b], humans: [], seed: (Math.random() * 0x7fffffff) | 0, quarterSeconds: 120, overtimeSeconds: 60 };
    }
    const p0 = m.picks[0] || { team: 0, slot: 0 };
    let t0 = p0.team, t1;
    const humans = [];
    if (mode === 'versus') {
      const p1 = m.picks[1] || { team: (t0 + 1) % 4, slot: 0 };
      t1 = p1.team;
      humans.push({ team: 0, slot: p0.slot, pad: 0 }, { team: 1, slot: p1.slot, pad: 1 });
    } else {
      const others = [];
      for (let i = 0; i < teams.length; i++) if (i !== t0) others.push(i);
      t1 = others[(Math.random() * others.length) | 0];
      if (mode === '1p') humans.push({ team: 0, slot: p0.slot, pad: 0 });
      else humans.push({ team: 0, slot: p0.slot, pad: 0 }, { team: 0, slot: 1 - p0.slot, pad: 1 });
    }
    return { mode, difficulty: m.diffIdx, teams: [t0, t1], humans, seed: (Math.random() * 0x7fffffff) | 0, quarterSeconds: 120, overtimeSeconds: 60 };
  }

  // ---- input ---------------------------------------------------------------------------------------------------------
  function input(ev) {
    if (!m.active) return false;
    const type = ev.type === 'start' ? 'confirm' : ev.type;
    const dir = ev.dir;
    switch (m.screen) {
      case 'title':
        if (type === 'confirm') { sfx('uiok'); go('mode', 1); }
        break;
      case 'mode':
        if (type === 'nav') {
          if (dir === 'up') { m.modeIdx = (m.modeIdx + modes().length - 1) % modes().length; sfx('ui'); }
          else if (dir === 'down') { m.modeIdx = (m.modeIdx + 1) % modes().length; sfx('ui'); }
          else if (dir === 'left') { m.diffIdx = Math.max(0, m.diffIdx - 1); sfx('ui'); }
          else if (dir === 'right') { m.diffIdx = Math.min(DIFFS.length - 1, m.diffIdx + 1); sfx('ui'); }
        } else if (type === 'confirm') {
          memory.modeIdx = m.modeIdx; memory.diffIdx = m.diffIdx;
          if (curMode().id === 'cpu') { sfx('uiok'); m.active = false; if (m.onStart) m.onStart(buildConfig()); break; }
          m.step = 0; m.picks = []; m.playerCur = 0; m.teamCur = memory.teamCur;
          sfx('uiok'); go('team', 1);
        } else if (type === 'back') { sfx('uiback'); go('title', -1); }
        break;
      case 'team':
        if (type === 'nav') {
          if (dir === 'left') { m.teamCur = (m.teamCur + teams.length - 1) % teams.length; sfx('ui'); }
          else if (dir === 'right') { m.teamCur = (m.teamCur + 1) % teams.length; sfx('ui'); }
          else if (dir === 'up' || dir === 'down') { m.playerCur = 1 - m.playerCur; sfx('ui'); }
        } else if (type === 'confirm') {
          m.picks[m.step] = { team: m.teamCur, slot: m.playerCur };
          memory.teamCur = m.picks[0].team;
          if (m.step + 1 < pickersNeeded()) { m.step++; m.playerCur = 0; m.teamCur = (m.picks[0].team + 1) % teams.length; sfx('uiok'); m.enterT = m.t; }
          else { sfx('uiok'); go('controls', 1); }
        } else if (type === 'back') {
          sfx('uiback');
          if (m.step > 0) { m.step--; m.teamCur = m.picks[m.step].team; m.playerCur = m.picks[m.step].slot; m.enterT = m.t; }
          else go('mode', -1);
        }
        break;
      case 'controls':
        if (type === 'confirm') {
          sfx('uiok');
          const cfg = buildConfig();
          m.active = false;
          if (m.onStart) m.onStart(cfg);
        } else if (type === 'back') { sfx('uiback'); m.step = pickersNeeded() - 1; if (m.picks[m.step]) { m.teamCur = m.picks[m.step].team; m.playerCur = m.picks[m.step].slot; } go('team', -1); }
        break;
      default: break;
    }
    return true;
  }

  // ---- drawing ---------------------------------------------------------------------------------------------------------
  function frameChrome(ctx, stepIdx, hints) {
    vignette(ctx, 0.62, 0.3);
    drawText(ctx, 'RIM RIOT', ST.h2gold, 60, 56, 0, 0.5);
    stepPips(ctx, ['1 MODE', '2 TEAM', '3 READY'], stepIdx, view.W - 60 - 3 * 190 + 40, 56);
    hintBar(ctx, hints);
  }

  function drawTitle(ctx, t) {
    const W = view.W, H = view.H;
    vignette(ctx, 0.72, 0.12);
    const age = t - m.enterT;
    const a = clamp(age / 0.5);
    ctx.globalAlpha = a;
    drawText(ctx, LEAGUE.long, S_LEAGUE, W / 2, 246, 0.5, 0.5);
    // logo
    const txt = 'RIM RIOT';
    const cy = 400;
    let total = 0;
    for (let i = 0; i < txt.length; i++) total += charAdvance(S_LOGO, txt[i]);
    let cx = W / 2 - total / 2;
    const drop = easeOutCubic(clamp(age / 0.7));
    // flames licking up behind the logo
    ctx.save(); ctx.beginPath(); ctx.rect(W / 2 - total / 2 - 40, cy - 190, total + 80, 360); ctx.clip();
    flameRow(ctx, W / 2 - total / 2 + 20, cy + 100, total - 40, 120, t, 3, 12, FLAME_PAL, (u) => 0.35 + 0.65 * Math.abs(Math.sin(u * 9.4 + 1)));
    ctx.restore();
    for (let i = 0; i < txt.length; i++) {
      const ch = txt[i], adv = charAdvance(S_LOGO, ch);
      if (ch !== ' ') {
        const d = clamp((age - i * 0.06) / 0.5);
        const yo = (1 - easeOutBack(d)) * -240 + Math.sin(t * 2.6 + i * 0.7) * 7;
        if (i === 6) {
          // the O of RIOT is a spinning, burning basketball
          const bob = Math.sin(t * 5) * 6;
          flameRow(ctx, cx + adv / 2 - 54, cy + yo + 50 + bob, 108, 70, t * 1.4, 9, 9, FLAME_PAL, (u) => 0.5 + 0.5 * Math.sin(u * 3.1));
          drawIcon(ctx, 'ball', cx + adv / 2, cy + yo + bob, 7.4 + Math.sin(t * 4) * 0.2, 0.5, 0.5, d, Math.sin(t * 2) * 0.4);
        } else drawText(ctx, ch, S_LOGO, cx + adv / 2, cy + yo, 0.5, 0.5, 1, d > 0 ? 1 : 0);
      }
      cx += adv;
    }
    sparkleField(ctx, W / 2, cy, total / 2 + 40, 140, t, 26, 5, ['#fff', '#ffd21a', '#7ad8ff', '#ff8a1f'], 28, 5, 1.3);
    drawText(ctx, LEAGUE.tagline, S_TAGLINE, W / 2, 590, 0.5, 0.5, 1, clamp((age - 0.5) / 0.4));
    // crests row
    for (let i = 0; i < teams.length; i++) {
      const x = W / 2 + (i - (teams.length - 1) / 2) * 260;
      const d = clamp((age - 0.7 - i * 0.12) / 0.4);
      crestAt(ctx, teams[i], teams[i].home, x, 880 - (1 - easeOutBack(d)) * 120, 3, t + i * 0.8, 5);
    }
    // press start
    const blink = 0.75 + 0.25 * Math.sin(t * 5);
    ctx.globalAlpha = a * (age > 0.9 ? 1 : 0) * 0.55;
    nbox(ctx, W / 2 - 330, 640, 660, 160, 12, '#000');
    ctx.globalAlpha = a * (age > 0.9 ? blink : 0);
    drawText(ctx, 'PRESS START', ST.press, W / 2, 690, 0.5, 0.5);
    ctx.globalAlpha = a * 0.9;
    drawText(ctx, 'ENTER  SPACE  OR  A BUTTON', ST.labelDim, W / 2, 764, 0.5, 0.5);
    ctx.globalAlpha = 1;
    drawText(ctx, '1-2 PLAYERS', ST.tiny, W / 2, H - 40, 0.5, 0.5, 1, 0.8);
  }

  function modeCard(ctx, md, x, y, w, h, sel, t) {
    const bob = sel ? Math.sin(t * 6) * 4 : 0;
    nbox(ctx, x - 8, y - 8, w + 16, h + 16, 10, sel ? '#000' : 'rgba(0,0,0,0.6)');
    nbox(ctx, x - 4, y - 4, w + 8, h + 8, 9, sel ? (((t * 6) | 0) % 2 ? '#ffd21a' : '#ffb000') : '#2a3060');
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, sel ? 'rgba(40,60,140,0.92)' : 'rgba(14,18,48,0.82)'); g.addColorStop(1, sel ? 'rgba(14,20,70,0.92)' : 'rgba(8,10,30,0.82)');
    nbox(ctx, x, y, w, h, 8, g);
    drawText(ctx, md.title, sel ? S_MODE_TS : S_MODE_T, x + 60, y + 50, 0, 0.5, 1, sel ? 1 : 0.75);
    drawText(ctx, md.desc, sel ? ST.small : ST.labelDim, x + 60, y + h - 36, 0, 0.5);
    if (sel) drawText(ctx, '\u2192', S_ARROW, x + 30 + bob, y + 50, 0.5, 0.5);
    // pictogram: [tag][tag]  VS  [tag][tag]
    const tagW = 74, tg = 10, rowW = tagW * 4 + tg * 2 + 72;
    const rx = x + w - 36 - rowW, ry = y + h / 2;
    const put = (name, cx) => { if (name === 'CPU') cpuTag(ctx, cx, ry, tagW, 34); else humanTag(ctx, name === 'P1' ? 0 : 1, cx, ry, tagW, 34); };
    for (let k = 0; k < 2; k++) put(md.tags[0][k], rx + tagW / 2 + k * (tagW + tg));
    const leftEnd = rx + 2 * tagW + tg;
    drawText(ctx, 'VS', sel ? ST.h3gold : ST.labelDim, leftEnd + 36, ry, 0.5, 0.5);
    for (let k = 0; k < 2; k++) put(md.tags[1][k], leftEnd + 72 + tagW / 2 + k * (tagW + tg));
  }

  function drawMode(ctx, t, slide) {
    const W = view.W;
    frameChrome(ctx, 0, [['\u2191\u2193', 'MODE'], ['\u2190\u2192', 'DIFFICULTY'], ['ENTER', 'NEXT'], ['ESC', 'BACK']]);
    drawText(ctx, 'SELECT MODE', ST.h1, W / 2, 170, 0.5, 0.5);
    const cw = 1100, ch = 140, x = W / 2 - cw / 2;
    const ml = modes();
    for (let i = 0; i < ml.length; i++) modeCard(ctx, ml[i], x + slide * (1 + i * 0.15), 250 + i * (ml.length > 3 ? 156 : 176), cw, ml.length > 3 ? 128 : ch, i === m.modeIdx, t);
    // difficulty
    const dy = ml.length > 3 ? 830 : 790, dh = ml.length > 3 ? 150 : 172;
    nbox(ctx, x - 4 + slide, dy - 4, cw + 8, dh + 8, 10, '#000');
    nbox(ctx, x + slide, dy, cw, dh, 8, 'rgba(10,14,44,0.86)');
    drawText(ctx, 'DIFFICULTY', ST.labelGold, x + cw / 2 + slide, dy + 26, 0.5, 0.5);
    const bw = 250, bh = 64, bx0 = x + cw / 2 - (bw * 3 + 20 * 2) / 2 + slide;
    for (let i = 0; i < 3; i++) {
      const sel = i === m.diffIdx;
      const bx = bx0 + i * (bw + 20), by = dy + 46;
      nbox(ctx, bx - 3, by - 3, bw + 6, bh + 6, 7, '#000');
      nbox(ctx, bx, by, bw, bh, 6, sel ? '#ffd21a' : '#262c58');
      if (sel) nbox(ctx, bx, by, bw, bh / 2, 6, '#ffe97a');
      drawText(ctx, DIFFS[i].name, sel ? S_DIFF_ON : S_DIFF, bx + bw / 2, by + bh / 2 + 2, 0.5, 0.5);
    }
    drawText(ctx, '\u2190', S_ARROW, bx0 - 40 + Math.sin(t * 6) * 4 * (m.diffIdx > 0 ? 1 : 0), dy + 82, 0.5, 0.5, 1, m.diffIdx > 0 ? 1 : 0.25);
    drawText(ctx, '\u2192', S_ARROW, bx0 + bw * 3 + 40 + 40 - Math.sin(t * 6) * 4 * (m.diffIdx < 2 ? 1 : 0), dy + 82, 0.5, 0.5, 1, m.diffIdx < 2 ? 1 : 0.25);
    drawText(ctx, DIFFS[m.diffIdx].desc, ST.small, x + cw / 2 + slide, dy + dh - 24, 0.5, 0.5);
  }

  function teamCard(ctx, team, idx, x, y, w, h, sel, tags, t) {
    const col = team.home.primary;
    nbox(ctx, x - 8, y - 8, w + 16, h + 16, 10, '#000');
    nbox(ctx, x - 4, y - 4, w + 8, h + 8, 9, sel ? (((t * 6) | 0) % 2 ? '#ffd21a' : '#ffb000') : css(col, -0.4));
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, rgba(col, sel ? 0.95 : 0.5)); g.addColorStop(1, rgba(col, sel ? 0.55 : 0.25));
    nbox(ctx, x, y, w, h, 8, g);
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x + 4, y + h - 78, w - 8, 74);
    ctx.fillStyle = css(team.home.secondary); ctx.fillRect(x + 4, y + h - 82, w - 8, 5);
    const bob = sel ? 7 : 0;
    ctx.globalAlpha = sel ? 1 : 0.7;
    crestAt(ctx, team, team.home, x + w / 2, y + 96, 3, t, bob);
    ctx.globalAlpha = 1;
    drawText(ctx, team.city, ST.labelDim, x + w / 2, y + h - 56, 0.5, 0.5, 1, sel ? 1 : 0.7);
    drawText(ctx, team.name, ST.h3, x + w / 2, y + h - 24, 0.5, 0.5, 1, sel ? 1 : 0.7);
    // tags for picks
    tags.forEach((tg, k) => humanTag(ctx, tg, x + w - 52 - k * 86, y + 36, 70, 36));
  }

  function playerRow(ctx, pl, colors, x, y, w, h, sel, tag, t, humanIdx) {
    const col = tag >= 0 ? humanCol(tag) : '#7a84b0';
    nbox(ctx, x - 8, y - 8, w + 16, h + 16, 10, '#000');
    nbox(ctx, x - 4, y - 4, w + 8, h + 8, 9, sel ? col : '#2a3060');
    nbox(ctx, x, y, w, h, 8, sel ? 'rgba(12,18,56,0.92)' : 'rgba(8,10,30,0.8)');
    ctx.globalAlpha = sel ? 1 : 0.62;
    badge(ctx, pl, colors, x + 26, y + 18, 5, sel ? col : '#fff', t);
    const tx = x + 26 + 32 * 5 + 36;
    drawText(ctx, pl.name, S_PLAYER_N, tx, y + 48, 0, 0.5);
    drawText(ctx, '#' + pl.number + '   ' + posName(pl.pos) + '   ' + heightStr(pl.look.height), ST.labelGold, tx, y + 98, 0, 0.5);
    drawText(ctx, pl.blurb.toUpperCase(), ST.labelDim, tx, y + 140, 0, 0.5);
    ctx.globalAlpha = 1;
    // stats in two columns
    const sx = x + w - 700, colW = 335;
    STAT_ROWS.forEach(([lab, key], i) => {
      const cx = sx + Math.floor(i / 4) * (colW + 30), cy = y + 38 + (i % 4) * 42;
      ctx.globalAlpha = sel ? 1 : 0.62;
      statBar(ctx, cx, cy, colW, lab, pl.stats[key], t);
      ctx.globalAlpha = 1;
    });
    // control tag
    const nameW = textWidth(pl.name, S_PLAYER_N);
    if (tag === 'cpu') cpuTag(ctx, tx + nameW + 70, y + 48, 90, 38);
    else if (tag >= 0) humanTag(ctx, tag, tx + nameW + 70, y + 48, 90, 38);
    if (sel) drawText(ctx, '\u2192', S_ARROW, x - 28 + Math.sin(t * 6) * 4, y + h / 2, 0.5, 0.5);
  }
  const POS = { C: 'CENTER', G: 'GUARD', F: 'FORWARD' };
  const posName = (p) => POS[p] || p;
  const heightStr = (hm) => { const inches = Math.round(hm * 39.37); return Math.floor(inches / 12) + "'" + (inches % 12) + '"'; };

  function drawTeam(ctx, t, slide) {
    const W = view.W;
    const mode = curMode().id;
    const hum = mode === 'versus' ? m.step : 0;
    const stepIdx = 1;
    frameChrome(ctx, stepIdx, [['\u2190\u2192', 'TEAM'], ['\u2191\u2193', 'PLAYER'], ['ENTER', 'CONFIRM'], ['ESC', 'BACK']]);
    // header
    const title = mode === 'versus' ? 'CHOOSE YOUR TEAM' : mode === 'coop' ? 'CHOOSE TEAM AND PLAYER' : 'CHOOSE YOUR TEAM';
    const tw = textWidth(title, ST.h1), shift = mode === 'versus' || mode === 'coop' ? 60 : 0;
    if (shift) humanTag(ctx, mode === 'coop' ? 0 : hum, W / 2 + shift - tw / 2 - 70, 128, 80, 44);
    drawText(ctx, title, ST.h1, W / 2 + shift, 128, 0.5, 0.5);
    const cw = 420, ch = 250, gap = 40, x0 = (W - (4 * cw + 3 * gap)) / 2;
    for (let i = 0; i < teams.length; i++) {
      const tags = [];
      if (mode === 'versus' && m.step === 1 && m.picks[0] && m.picks[0].team === i) tags.push(0);
      teamCard(ctx, teams[i], i, x0 + i * (cw + gap) + slide * (1 + i * 0.12), 190, cw, ch, i === m.teamCur, tags, t);
    }
    // the two players of the highlighted team
    const team = teams[m.teamCur];
    // second human on the same team as the first one wears the away kit
    const sameAsP1 = mode === 'versus' && m.step === 1 && m.picks[0] && m.picks[0].team === m.teamCur;
    const colors = sameAsP1 ? team.away : team.home;
    for (let k = 0; k < 2; k++) {
      const pl = players[team.players[k]];
      const sel = k === m.playerCur;
      let tag;
      if (sel) tag = hum; else tag = mode === 'coop' ? 1 : 'cpu';
      playerRow(ctx, pl, colors, 92 + slide, 488 + k * 246, W - 184, 216, sel, tag, t);
    }
    if (mode === 'coop') drawText(ctx, 'P1 PICKS A PLAYER   P2 GETS THE OTHER', ST.labelDim, W / 2, 976, 0.5, 0.5);
  }

  function drawControls(ctx, t, slide) {
    const W = view.W;
    frameChrome(ctx, 2, [['ENTER', 'PLAY'], ['ESC', 'BACK']]);
    drawText(ctx, 'GET READY', ST.h1, W / 2, 128, 0.5, 0.5);
    const mode = curMode().id;
    const t0 = m.picks[0] ? teams[m.picks[0].team] : teams[0];
    let line;
    if (mode === 'versus') { const t1 = m.picks[1] ? teams[m.picks[1].team] : teams[1]; line = t0.city + ' ' + t0.name + '   VS   ' + t1.city + ' ' + t1.name; }
    else line = t0.city + ' ' + t0.name + '   VS   RANDOM TEAM';
    drawText(ctx, line, ST.label, W / 2, 192, 0.5, 0.5);
    drawText(ctx, curMode().title + '   \u25CF   ' + DIFFS[m.diffIdx].name, ST.labelGold, W / 2, 246, 0.5, 0.5);
    if (mode === '1p') {
      const c = controlsCard(ctx, 0, -9999, 0, ['p1', 'p2']);
      controlsCard(ctx, (W - c.w) / 2 + slide, 300, 0, ['p1', 'p2'], 'PLAYER 1   USE EITHER KEYBOARD LAYOUT OR A GAMEPAD');
    } else {
      const c = controlsCard(ctx, 0, -9999, 0, ['p1']);
      const gap = 60, total = c.w * 2 + gap, sx = (W - total) / 2;
      controlsCard(ctx, sx + slide, 320, 0, ['p1']);
      controlsCard(ctx, sx + c.w + gap + slide * 1.2, 320, 1, ['p2']);
    }
    const blink = 0.5 + 0.5 * Math.sin(t * 5);
    ctx.globalAlpha = 0.45 + 0.55 * blink;
    drawText(ctx, 'PRESS ENTER TO PLAY', ST.press, W / 2, 884, 0.5, 0.5);
    ctx.globalAlpha = 1;
  }

  function draw(ctx, dt, wall) {
    if (!m.active) return;
    m.t = wall;
    const t = m.t;
    const k = clamp((t - m.enterT) / 0.3);
    const slide = (1 - easeOutCubic(k)) * 260 * m.dir;
    const a0 = ctx.globalAlpha;
    ctx.globalAlpha = a0 * clamp(k * 2.5);
    switch (m.screen) {
      case 'title': drawTitle(ctx, t); break;
      case 'mode': drawMode(ctx, t, slide); break;
      case 'team': drawTeam(ctx, t, slide); break;
      case 'controls': drawControls(ctx, t, slide); break;
      default: break;
    }
    ctx.globalAlpha = a0;
  }

  return { m, show, hide, input, draw, get active() { return m.active; }, MODES, DIFFS };
}

// ---- warm-up ---------------------------------------------------------------------------------------------------------------
/** Tasks (each `(ctx) => void`) that draw every menu screen variant with a throwaway menu so all its sprites get cached. */
export function menuWarmTasks(teams, players) {
  const tasks = [];
  const mk = () => createMenus({ teams, players, audio: null, onStart() {} });
  const T = 9; // wall time: well past every entrance animation
  tasks.push((ctx) => { const mn = mk(); mn.show('title', {}, 0); mn.draw(ctx, 0.016, T); });
  for (const demo of [false, true]) {
    tasks.push((ctx) => {
      const mn = mk(); mn.show('mode', { demo }, 0);
      for (let d = 0; d < 3; d++) for (let i = 0; i < (demo ? 4 : 3); i++) { mn.m.diffIdx = d; mn.m.modeIdx = i; mn.draw(ctx, 0.016, T); }
    });
  }
  for (let tc = 0; tc < teams.length; tc++) {
    tasks.push((ctx) => {
      const mn = mk(); mn.show('team', {}, 0); const m = mn.m;
      for (let mi = 0; mi < 3; mi++) {
        m.modeIdx = mi;
        for (let pc = 0; pc < 2; pc++) {
          m.teamCur = tc; m.playerCur = pc; m.step = 0; m.picks = []; mn.draw(ctx, 0.016, T);
          if (mi === 1) {
            m.step = 1; m.picks = [{ team: tc, slot: 0 }]; mn.draw(ctx, 0.016, T);            // same team as P1 -> away kit
            m.picks = [{ team: (tc + 1) % teams.length, slot: 0 }]; mn.draw(ctx, 0.016, T);
          }
        }
      }
    });
  }
  // controls card: "A VS B" for every versus pairing, "A VS RANDOM TEAM", every mode / difficulty label
  for (let a = 0; a < teams.length; a++) {
    tasks.push((ctx) => {
      const mn = mk(); mn.show('controls', {}, 0); const m = mn.m;
      for (let b = 0; b < teams.length; b++) { m.modeIdx = 1; m.picks = [{ team: a, slot: 0 }, { team: b, slot: 0 }]; mn.draw(ctx, 0.016, T); }
      for (let mi = 0; mi < 3; mi++) for (let d = 0; d < 3; d++) { m.modeIdx = mi; m.diffIdx = d; m.picks = [{ team: a, slot: 0 }]; mn.draw(ctx, 0.016, T); }
    });
  }
  return tasks;
}
