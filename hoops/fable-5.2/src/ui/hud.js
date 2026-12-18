// In-game HUD: score bug, player panels, head markers, edge arrows, shot meters.
// hud.update() runs every frame: every value is cached and the DOM is only touched on change;
// moving things use transform: translate3d only.
import { div, T, at, clamp, PLAYER_COLORS, PLAYER_STYLES, INK } from './dom.js';
import { setText, mix, luma } from './font.js';

export const HUD_CSS = `
.rr-hud{position:absolute;left:0;top:0;right:0;bottom:0;pointer-events:none}
.rr-bug{position:absolute;top:14px;left:50%;width:940px;height:150px;margin-left:-470px}
.rr-bt{position:absolute;top:10px;width:352px;height:80px}
.rr-bt0{left:0}.rr-bt1{right:0}
.rr-bt-bg{position:absolute;left:0;top:0;right:0;bottom:0;transform:skewX(-10deg);border:5px solid ${INK};border-radius:6px;box-shadow:6px 7px 0 rgba(0,0,0,.55);overflow:hidden;background:#444}
.rr-bt-bg:before{content:'';position:absolute;left:0;right:0;top:0;height:46%;background:linear-gradient(180deg,rgba(255,255,255,.42),rgba(255,255,255,.08))}
.rr-bt-stripe{position:absolute;top:0;bottom:0;width:26px}
.rr-bt0 .rr-bt-stripe{left:0}.rr-bt1 .rr-bt-stripe{right:0}
.rr-bt-score{position:absolute;top:0;bottom:0;width:136px;background:linear-gradient(180deg,#211e46,#07060f)}
.rr-bt0 .rr-bt-score{right:0;border-left:5px solid ${INK}}.rr-bt1 .rr-bt-score{left:0;border-right:5px solid ${INK}}
.rr-bt-bump{animation:rr-bump .45s cubic-bezier(.2,1.6,.4,1)}
@keyframes rr-bump{0%{transform:scale(1.9)}100%{transform:scale(1)}}
.rr-poss{position:absolute;top:-13px;width:34px;height:34px;border-radius:50%;border:4px solid ${INK};box-sizing:border-box;
  background:radial-gradient(circle at 35% 30%,#ffd08a,#ff8a1a 45%,#c44a00);opacity:0;transform:scale(.3);transition:opacity .15s,transform .2s cubic-bezier(.2,1.8,.4,1)}
.rr-poss:before{content:'';position:absolute;left:11px;top:-2px;bottom:-2px;width:0;border-left:3px solid ${INK};opacity:.8}
.rr-poss:after{content:'';position:absolute;top:11px;left:-2px;right:-2px;height:0;border-top:3px solid ${INK};opacity:.8}
.rr-bt0 .rr-poss{left:-12px}.rr-bt1 .rr-poss{right:-12px}
.rr-poss.rr-on{opacity:1;transform:scale(1)}
.rr-bt-arrow{position:absolute;top:30px;width:0;height:0;border-top:11px solid transparent;border-bottom:11px solid transparent;opacity:0;transition:opacity .15s}
.rr-bt0 .rr-bt-arrow{right:-27px;border-left:16px solid #ffe23a}
.rr-bt1 .rr-bt-arrow{left:-27px;border-right:16px solid #ffe23a}
.rr-bt-arrow.rr-on{opacity:1;animation:rr-blink .7s steps(2,jump-none) infinite}
@keyframes rr-blink{0%{opacity:1}100%{opacity:.25}}
.rr-bc{position:absolute;left:50%;top:0;width:214px;margin-left:-107px;height:100px}
.rr-bc-bg{position:absolute;left:0;top:0;right:0;bottom:0;transform:skewX(-10deg);border:5px solid ${INK};border-radius:6px;background:linear-gradient(180deg,#2a2752,#0d0b1f 70%);box-shadow:6px 7px 0 rgba(0,0,0,.55),inset 0 -6px 0 #ffb400}
.rr-bs{position:absolute;left:50%;top:96px;width:92px;margin-left:-46px;height:50px}
.rr-bs-bg{position:absolute;left:0;top:0;right:0;bottom:0;transform:skewX(-10deg);border:5px solid ${INK};border-radius:0 0 8px 8px;background:linear-gradient(180deg,#3a1d08,#1a0c04);box-shadow:5px 6px 0 rgba(0,0,0,.55)}
.rr-bs.rr-red .rr-bs-bg{background:linear-gradient(180deg,#ff3a2a,#8a0010)}
.rr-bs.rr-red .rr-bs-in{animation:rr-pulse .5s ease-in-out infinite}
.rr-bs-in{position:absolute;left:0;top:0;right:0;bottom:0}
@keyframes rr-pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.28)}}
.rr-abs{position:absolute}

.rr-pp{position:absolute;bottom:24px;width:520px;height:132px}
.rr-pp0{left:28px}.rr-pp1{right:28px}
.rr-pp-bg{position:absolute;left:54px;right:0;top:20px;bottom:0;transform:skewX(-10deg);border:5px solid ${INK};border-radius:8px;background:linear-gradient(180deg,rgba(38,35,78,.94),rgba(10,9,24,.94));box-shadow:6px 7px 0 rgba(0,0,0,.55),inset 0 -7px 0 var(--tc,#888)}
.rr-pp1 .rr-pp-bg{left:0;right:54px}
.rr-pp-chip{position:absolute;left:0;top:0;width:118px;height:74px;transform:skewX(-10deg);border:5px solid ${INK};border-radius:8px;background:linear-gradient(180deg,var(--pc1,#fff),var(--pc,#19e0ff) 55%,var(--pc2,#088));box-shadow:5px 6px 0 rgba(0,0,0,.55)}
.rr-pp1 .rr-pp-chip{left:auto;right:0}
.rr-pp-num{position:absolute;left:136px;top:32px}
.rr-pp1 .rr-pp-num{left:auto;right:136px}
.rr-pp-name{position:absolute;left:214px;top:35px}
.rr-pp1 .rr-pp-name{left:38px}
.rr-pp-lab{position:absolute;left:62px;top:84px;width:64px;font-size:18px;letter-spacing:1px;color:#ffe23a;text-align:center;text-shadow:2px 2px 0 #000}
.rr-pp1 .rr-pp-lab{left:auto;right:62px}
.rr-pp-meter{position:absolute;left:132px;top:78px;width:352px;height:28px;border:4px solid ${INK};border-radius:5px;background:#090818;overflow:hidden;transform:skewX(-10deg);box-shadow:0 0 0 2px rgba(255,255,255,.16)}
.rr-pp1 .rr-pp-meter{left:36px}
.rr-pp-fill{position:absolute;left:0;top:0;width:100%;height:100%;transform-origin:0 50%;background:linear-gradient(180deg,#fff 0,var(--pc,#19e0ff) 30%,var(--pc2,#088) 100%);will-change:transform}
.rr-pp1 .rr-pp-fill{transform-origin:100% 50%}
.rr-pp-seg{position:absolute;left:0;top:0;right:0;bottom:0;background:repeating-linear-gradient(90deg,transparent 0 31px,rgba(9,8,24,.85) 31px 35.6px)}
.rr-pp-flame{position:absolute;left:0;top:0;width:200%;height:100%;display:none;background:repeating-linear-gradient(100deg,#fff6a0 0,#ffd000 8%,#ff7a00 20%,#ff1e00 33%,#ff7a00 42%,#fff6a0 50%);animation:rr-flame .55s linear infinite}
@keyframes rr-flame{0%{transform:translate3d(-50%,0,0)}100%{transform:translate3d(0,0,0)}}
.rr-pp.rr-low .rr-pp-fill{background:linear-gradient(180deg,#ffb0a0,#ff2a1a 40%,#8a0010)}
.rr-pp.rr-low .rr-pp-lab{color:#ff5a4a;animation:rr-blink .35s steps(2,jump-none) infinite}
.rr-pp.rr-fire .rr-pp-flame{display:block}
.rr-pp.rr-fire .rr-pp-fill{display:none}
.rr-pp.rr-fire .rr-pp-bg{background:linear-gradient(180deg,rgba(120,30,0,.95),rgba(40,6,0,.95));box-shadow:6px 7px 0 rgba(0,0,0,.55),0 0 0 4px #ff9a00,0 0 34px 6px rgba(255,90,0,.8)}
.rr-pp.rr-fire .rr-pp-lab{color:#fff;}
.rr-pp-badge{position:absolute;left:150px;top:-30px;opacity:0;transform:scale(.4);transform-origin:20% 100%;transition:opacity .12s,transform .22s cubic-bezier(.2,1.9,.4,1)}
.rr-pp1 .rr-pp-badge{left:auto;right:150px;transform-origin:80% 100%}
.rr-pp-badge.rr-on{opacity:1;transform:scale(1)}
.rr-pp-badge.rr-on .rr-wob{animation:rr-wob .5s ease-in-out infinite}
@keyframes rr-wob{0%,100%{transform:rotate(-2deg) scale(1)}50%{transform:rotate(1deg) scale(1.07)}}

.rr-marks{position:absolute;left:0;top:0;right:0;bottom:0;pointer-events:none;overflow:hidden}
.rr-mk{position:absolute;left:0;top:0;width:0;height:0;will-change:transform}
.rr-mk-bob{position:absolute;left:-60px;width:120px;bottom:12px;display:flex;flex-direction:column;align-items:center}
.rr-mk-h .rr-mk-bob{animation:rr-bob .6s ease-in-out infinite}
@keyframes rr-bob{0%,100%{transform:translate3d(0,0,0)}50%{transform:translate3d(0,-7px,0)}}
.rr-mk-arr{display:block;width:54px;height:42px;margin-top:3px;overflow:visible}
.rr-mk-c .rr-mk-arr{width:20px;height:15px;margin-top:1px}
.rr-mk-tag{font-size:15px;letter-spacing:1px;line-height:1;color:#dfe3f2;background:rgba(20,20,40,.82);border:2px solid ${INK};border-radius:4px;padding:2px 6px 1px}
.rr-mk-halo{position:absolute;left:-40px;top:-13px;width:80px;height:26px;box-sizing:border-box;border-radius:50%;border:5px solid #ffb400;box-shadow:0 0 0 3px ${INK},inset 0 0 0 3px ${INK},0 0 16px 3px rgba(255,160,0,.8);opacity:0}
.rr-mk.rr-ball .rr-mk-halo{opacity:1;animation:rr-halo .5s ease-in-out infinite}
@keyframes rr-halo{0%,100%{transform:scale(1)}50%{transform:scale(1.16)}}
.rr-mk.rr-ball .rr-mk-tag{color:#fff;background:#ff7a00}
.rr-edge{position:absolute;left:0;top:0;width:0;height:0;display:none;will-change:transform}
.rr-edge-disc{position:absolute;left:-44px;top:-44px;width:88px;height:88px;box-sizing:border-box;border-radius:50%;border:5px solid ${INK};background:rgba(16,14,36,.88);box-shadow:0 0 0 4px var(--pc,#fff)}
.rr-edge-rot{position:absolute;left:0;top:0;width:0;height:0}
.rr-edge-rot svg{position:absolute;left:46px;top:-22px;width:36px;height:44px;overflow:visible;animation:rr-nudge .45s ease-in-out infinite}
@keyframes rr-nudge{0%,100%{transform:translate3d(0,0,0)}50%{transform:translate3d(8px,0,0)}}
.rr-edge-lab{position:absolute;left:-44px;top:-18px;width:88px;display:flex;justify-content:center}

.rr-sm{position:absolute;left:0;top:0;width:0;height:0;display:none;will-change:transform}
.rr-sm-box{position:absolute;left:58px;top:-50px;width:32px;height:132px;box-sizing:border-box;border:5px solid ${INK};border-radius:7px;background:#0a0918;box-shadow:0 0 0 3px var(--pc,#fff),4px 5px 0 3px rgba(0,0,0,.5);overflow:hidden;transform:skewX(-4deg)}
.rr-sm-sweet{position:absolute;left:0;right:0;background:#1fe05a;box-shadow:0 0 0 2px #fff;opacity:.95}
.rr-sm-fill{position:absolute;left:0;right:0;top:0;bottom:0;transform-origin:50% 100%;background:linear-gradient(0deg,#ff3a00,#ffd21a);opacity:.82;will-change:transform}
.rr-sm-tick{position:absolute;left:-2px;right:-2px;bottom:-3px;height:6px;background:#fff;box-shadow:0 0 0 2px ${INK};will-change:transform}
.rr-sm.rr-in .rr-sm-fill{background:linear-gradient(0deg,#16c84a,#d8ffe0)}
.rr-sm.rr-in .rr-sm-box{box-shadow:0 0 0 3px #fff,0 0 18px 6px rgba(60,255,120,.9),4px 5px 0 3px rgba(0,0,0,.5)}
`;

const SVGNS = 'http://www.w3.org/2000/svg';
function arrowSvg(color, dir) {
  const s = document.createElementNS(SVGNS, 'svg');
  s.setAttribute('class', dir === 'right' ? 'rr-edge-arr' : 'rr-mk-arr');
  s.setAttribute('viewBox', dir === 'right' ? '0 0 36 44' : '0 0 44 34');
  const p = document.createElementNS(SVGNS, 'path');
  p.setAttribute('d', dir === 'right' ? 'M4 4 L32 22 L4 40 Z' : 'M4 4 H40 L22 30 Z');
  p.setAttribute('fill', color);
  p.setAttribute('stroke', INK);
  p.setAttribute('stroke-width', '6');
  p.setAttribute('stroke-linejoin', 'round');
  p.setAttribute('paint-order', 'stroke');
  s.appendChild(p);
  return s;
}

function teamBg(c) {
  const p = c.primary;
  return `linear-gradient(180deg,${mix(p, '#ffffff', 0.18)} 0%,${p} 48%,${mix(p, '#000000', 0.38)} 100%)`;
}

export function createHud(ctx) {
  const root = div('rr-hud');
  const marksRoot = div('rr-marks');
  root.style.display = 'none';
  marksRoot.style.display = 'none';
  ctx.markLayer.appendChild(marksRoot);
  ctx.hudLayer.appendChild(root);

  // ---- score bug ------------------------------------------------------------------------------
  const bug = div('rr-bug');
  const tb = [0, 1].map((i) => {
    const blk = div('rr-bt rr-bt' + i);
    const bg = div('rr-bt-bg');
    const stripe = div('rr-bt-stripe');
    const scoreBox = div('rr-bt-score');
    bg.append(stripe, scoreBox);
    const abbr = T('---', 52, 'white', { width: 170, align: 'center' });
    const score = T('0', 64, 'white', { width: 124, align: 'center' });
    const scoreWrap = at(score, i === 0 ? 216 : 12, 8);
    const poss = div('rr-poss');
    const arrow = div('rr-bt-arrow');
    blk.append(bg, at(abbr, i === 0 ? 38 : 144, 14), scoreWrap, poss, arrow);
    bug.appendChild(blk);
    return { blk, bg, stripe, abbr, score, scoreWrap, poss, arrow };
  });
  const bc = div('rr-bc');
  const qText = T('Q1', 26, 'cyan', { width: 90, align: 'center' });
  const clockText = T('2:00', 48, 'gold', { width: 180, align: 'center' });
  bc.append(div('rr-bc-bg'), at(qText, 62, 8), at(clockText, 17, 36));
  const bs = div('rr-bs');
  const shotText = T('24', 34, 'gold', { width: 70, align: 'center' });
  const bsIn = div('rr-bs-in', at(shotText, 11, 6));
  bs.append(div('rr-bs-bg'), bsIn);
  bug.append(bs, bc);
  root.appendChild(bug);

  let match = null;
  let panels = []; // per player index or null
  let marks = [];
  const meters = [];
  const prev = { s0: -1, s1: -1, q: '', ck: -1, sk: -99, red: null, cred: null, poss: -9 };

  function buildPanel(pl, slotSide) {
    const colName = pl.label === 'P2' ? 'P2' : 'P1';
    const pc = PLAYER_COLORS[colName];
    const e = div('rr-pp rr-pp' + slotSide);
    e.style.setProperty('--pc', pc);
    e.style.setProperty('--pc1', mix(pc, '#ffffff', 0.7));
    e.style.setProperty('--pc2', mix(pc, '#000000', 0.45));
    e.style.setProperty('--tc', pl.teamDef.colors.primary);
    const chip = div('rr-pp-chip');
    const chipT = T(pl.label, 50, 'white', { width: 104, align: 'center' });
    const tcol = pl.teamDef.colors.primary;
    const num = T(pl.def.number == null ? '' : String(pl.def.number), 40, luma(tcol) < 0.45 ? mix(tcol, '#ffffff', 0.4) : tcol, { width: 70, align: slotSide ? 'right' : 'left' });
    const name = T(pl.def.short || pl.def.name || pl.label, 34, 'white', { width: 270, align: slotSide ? 'right' : 'left' });
    const lab = div('rr-pp-lab', 'TURBO');
    const meter = div('rr-pp-meter');
    const fill = div('rr-pp-fill');
    const flame = div('rr-pp-flame');
    meter.append(fill, flame, div('rr-pp-seg'));
    const badge = div('rr-pp-badge');
    const spark = T('X2 SPARKING', 34, 'gold');
    const fire = T('ON FIRE!', 44, 'fire');
    const wob = div('rr-wob', [spark, fire]);
    fire.style.display = 'none';
    badge.appendChild(wob);
    // the name / number / meter live in an un-skewed overlay on top of the skewed bg
    e.append(div('rr-pp-bg'), chip, at(chipT, slotSide ? 520 - 118 + 7 : 7, 12), div('rr-pp-num', num), div('rr-pp-name', name), meter, lab, badge);
    root.appendChild(e);
    return { e, fill, lab, badge, spark, fire, tq: -1, low: null, fireOn: null, sparkOn: null };
  }

  function buildMark(pl) {
    const e = div('rr-mk ' + (pl.human ? 'rr-mk-h' : 'rr-mk-c'));
    const halo = div('rr-mk-halo');
    const bob = div('rr-mk-bob');
    const colName = pl.label === 'P2' ? 'P2' : pl.label === 'P1' ? 'P1' : 'CPU';
    const pc = PLAYER_COLORS[colName];
    let edge = null, rot = null;
    if (pl.human) {
      bob.append(T(pl.label, 40, PLAYER_STYLES[colName]), arrowSvg(pc, 'down'));
      edge = div('rr-edge');
      edge.style.setProperty('--pc', pc);
      rot = div('rr-edge-rot', arrowSvg(pc, 'right'));
      edge.append(div('rr-edge-disc'), rot, div('rr-edge-lab', T(pl.label, 34, PLAYER_STYLES[colName])));
      marksRoot.appendChild(edge);
    } else {
      bob.append(div('rr-mk-tag', pl.label || 'CPU'), arrowSvg(mix(pl.teamDef.colors.primary, '#ffffff', 0.15), 'down'));
    }
    e.append(halo, bob);
    marksRoot.appendChild(e);
    return { e, edge, rot, x: -1e9, y: -1e9, on: null, ball: null, ex: -1e9, ey: -1e9, ea: -99, human: !!pl.human };
  }

  function setMatch(m) {
    if (!m) return;
    const teams = m.teams || [];
    for (const p of panels) if (p) p.e.remove();
    for (const k of marks) { k.e.remove(); if (k.edge) k.edge.remove(); }
    panels = []; marks = [];
    match = { teams, players: (m.players || []).map((p) => {
      let ti = typeof p.team === 'number' ? p.team : teams.indexOf(p.team);
      if (ti < 0) ti = Math.max(0, teams.findIndex((t) => t && (t.id === p.team || (p.team && t.id === p.team.id))));
      return { def: p.def || {}, team: ti, teamDef: teams[ti] || teams[0], label: p.label || (p.human ? 'P1' : 'CPU'), human: !!p.human };
    }) };
    for (let i = 0; i < 2; i++) {
      const t = teams[i]; if (!t) continue;
      const c = t.colors, b = tb[i];
      b.bg.style.background = teamBg(c);
      b.stripe.style.background = c.secondary;
      b.stripe.style[i === 0 ? 'borderRight' : 'borderLeft'] = '5px solid ' + (c.trim || '#fff');
      setText(b.abbr, t.abbr);
    }
    let usedLeft = false, usedRight = false;
    match.players.forEach((pl, i) => {
      marks[i] = buildMark(pl);
      if (pl.human) {
        let side = pl.label === 'P2' ? 1 : 0;
        if (side === 0 && usedLeft) side = 1;
        if (side === 1 && usedRight) side = 0;
        if (side === 0) usedLeft = true; else usedRight = true;
        panels[i] = buildPanel(pl, side);
      } else panels[i] = null;
    });
    prev.s0 = prev.s1 = -1; prev.q = ''; prev.ck = -1; prev.sk = -99; prev.red = null; prev.cred = null; prev.poss = -9;
  }

  function bump(node) {
    if (node.animate) node.animate([{ transform: 'scale(1.9)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'cubic-bezier(.2,1.6,.4,1)' });
  }

  function update(s) {
    if (!match || !s) return;
    const sc = s.score || [0, 0];
    if (sc[0] !== prev.s0) { if (prev.s0 >= 0 && sc[0] > prev.s0) bump(tb[0].scoreWrap); prev.s0 = sc[0]; setText(tb[0].score, sc[0]); }
    if (sc[1] !== prev.s1) { if (prev.s1 >= 0 && sc[1] > prev.s1) bump(tb[1].scoreWrap); prev.s1 = sc[1]; setText(tb[1].score, sc[1]); }
    const ot = s.overtime | 0;
    const qk = ot > 0 ? 100 + ot : (s.quarter | 0);
    if (qk !== prev.q) { prev.q = qk; setText(qText, ot > 0 ? (ot > 1 ? 'OT' + ot : 'OT') : 'Q' + (s.quarter | 0)); }
    const c = s.clock > 0 ? s.clock : 0;
    const ck = c < 10 ? Math.floor(c * 10 + 1e-6) : 1000 + Math.floor(c + 1e-6);
    if (ck !== prev.ck) {
      prev.ck = ck;
      const cred = c < 10;
      let str;
      if (cred) str = Math.floor(ck / 10) + '.' + (ck % 10);
      else { const t = ck - 1000, sec = t % 60; str = Math.floor(t / 60) + ':' + (sec < 10 ? '0' : '') + sec; }
      setText(clockText, str, cred ? 'red' : 'gold');
      prev.cred = cred;
    }
    const sh = s.shotClock;
    const sk = sh == null || sh < 0 || sh !== sh ? -1 : Math.ceil(sh - 1e-6);
    if (sk !== prev.sk) {
      prev.sk = sk;
      const red = sk >= 0 && sk <= 5;
      if (sk < 0) setText(shotText, '--', 'gold'); else setText(shotText, sk, red ? 'white' : 'gold');
      if (red !== prev.red) { prev.red = red; bs.classList.toggle('rr-red', red); }
    }
    const poss = s.possession == null ? -1 : s.possession;
    if (poss !== prev.poss) {
      prev.poss = poss;
      for (let i = 0; i < 2; i++) { tb[i].poss.classList.toggle('rr-on', poss === i); tb[i].arrow.classList.toggle('rr-on', poss === i); }
    }
    const ps = s.players;
    if (!ps) return;
    const inv = 1 / ctx.scale(), dw = ctx.dw(), dh = ctx.dh();
    for (let i = 0; i < marks.length; i++) {
      const p = ps[i], m = marks[i];
      if (!p || !m) continue;
      const x = Math.round(p.sx * inv * 2) / 2, y = Math.round(p.sy * inv * 2) / 2;
      const on = p.onScreen !== false && x > -40 && x < dw + 40 && y > -20 && y < dh + 60;
      if (on !== m.on) {
        m.on = on;
        m.e.style.display = on ? '' : 'none';
        if (m.edge) m.edge.style.display = on ? 'none' : 'block';
      }
      if (on) {
        if (x !== m.x || y !== m.y) { m.x = x; m.y = y; m.e.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)'; }
      } else if (m.edge) {
        const ex = clamp(x, 104, dw - 104), ey = clamp(y, 200, dh - 230);
        if (ex !== m.ex || ey !== m.ey) { m.ex = ex; m.ey = ey; m.edge.style.transform = 'translate3d(' + ex + 'px,' + ey + 'px,0)'; }
        const a = Math.round(Math.atan2(y - ey, x - ex) * 40) / 40;
        if (a !== m.ea) { m.ea = a; m.rot.style.transform = 'rotate(' + a + 'rad)'; }
      }
      const ball = !!p.hasBall;
      if (ball !== m.ball) { m.ball = ball; m.e.classList.toggle('rr-ball', ball); }
      const pn = panels[i];
      if (pn) {
        const fire = !!p.fire;
        const tq = fire ? 250 : Math.round(clamp(p.turbo == null ? 1 : p.turbo, 0, 1) * 250);
        if (tq !== pn.tq) { pn.tq = tq; pn.fill.style.transform = 'scaleX(' + tq / 250 + ')'; }
        const low = !fire && tq < 45;
        if (low !== pn.low) { pn.low = low; pn.e.classList.toggle('rr-low', low); }
        if (fire !== pn.fireOn) {
          pn.fireOn = fire; pn.e.classList.toggle('rr-fire', fire);
          pn.fire.style.display = fire ? '' : 'none'; pn.spark.style.display = fire ? 'none' : '';
        }
        const badge = fire || p.streak === 2;
        if (badge !== pn.sparkOn) { pn.sparkOn = badge; pn.badge.classList.toggle('rr-on', badge); }
      }
    }
  }

  function shotMeter(slot, v) {
    slot = slot ? 1 : 0;
    let m = meters[slot];
    if (!v) { if (m && m.on) { m.on = false; m.e.style.display = 'none'; } return; }
    if (!m) {
      const e = div('rr-sm');
      e.style.setProperty('--pc', PLAYER_COLORS[slot ? 'P2' : 'P1']);
      const sweet = div('rr-sm-sweet'), fill = div('rr-sm-fill'), tick = div('rr-sm-tick');
      e.appendChild(div('rr-sm-box', [fill, sweet, tick]));
      marksRoot.appendChild(e);
      m = meters[slot] = { e, sweet, fill, tick, on: false, x: -1e9, y: -1e9, f: -1, a: -1, b: -1, inn: null };
    }
    if (!m.on) { m.on = true; m.e.style.display = 'block'; }
    const inv = 1 / ctx.scale();
    const x = Math.round(v.sx * inv * 2) / 2, y = Math.round(v.sy * inv * 2) / 2;
    if (x !== m.x || y !== m.y) { m.x = x; m.y = y; m.e.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)'; }
    const sw = v.sweet || [0.6, 0.75];
    if (sw[0] !== m.a || sw[1] !== m.b) {
      m.a = sw[0]; m.b = sw[1];
      m.sweet.style.bottom = clamp(sw[0], 0, 1) * 100 + '%';
      m.sweet.style.height = Math.max(0.02, clamp(sw[1], 0, 1) - clamp(sw[0], 0, 1)) * 100 + '%';
    }
    const f = Math.round(clamp(v.fill || 0, 0, 1) * 244) / 2; // px in the 122px inner height
    if (f !== m.f) {
      m.f = f;
      m.fill.style.transform = 'scaleY(' + f / 122 + ')';
      m.tick.style.transform = 'translate3d(0,' + -f + 'px,0)';
    }
    const inn = v.fill >= sw[0] && v.fill <= sw[1];
    if (inn !== m.inn) { m.inn = inn; m.e.classList.toggle('rr-in', inn); }
  }

  function show(b) {
    root.style.display = b ? '' : 'none';
    marksRoot.style.display = b ? '' : 'none';
  }

  return { show, setMatch, update, shotMeter, root, marksRoot };
}
