// HTML overlay: scoreboard, turbo meters, calls, shot feedback, replay frame, intro/break/final cards.
import type { Game } from '../sim/game';
import type { TeamDef } from '../sim/types';
import { GAME_TITLE, LEAGUE_NAME } from '../sim/teams';
import './hud.css';

const el = (tag: string, cls?: string, html?: string) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
};

export function fmtClock(s: number) {
  s = Math.max(0, s);
  if (s < 10) return s.toFixed(1);
  const m = Math.floor(s / 60), r = Math.floor(s % 60);
  return `${m}:${r.toString().padStart(2, '0')}`;
}

export class Hud {
  root: HTMLElement;
  private sb: HTMLElement;
  private sbHome: HTMLElement; private sbAway: HTMLElement;
  private sbHomeScore: HTMLElement; private sbAwayScore: HTMLElement;
  private sbPeriod: HTMLElement; private sbClock: HTMLElement; private sbShot: HTMLElement;
  private panels: HTMLElement[] = [];
  private turboBars: HTMLElement[] = [];
  private heatPips: HTMLElement[][] = [];
  private callBox: HTMLElement;
  private tagLayer: HTMLElement;
  private replayFrame: HTMLElement;
  private card: HTMLElement;
  private meter: HTMLElement; private meterFill: HTMLElement; private meterMark: HTMLElement;
  private last = { hs: -1, as: -1, clock: '', shot: '', period: '' };
  private callQueue: { big: string; sub: string; cls: string; dur: number }[] = [];
  private callUntil = 0;
  private now = 0;
  humans: number[] = [-1, -1];
  private names: string[] = [];
  zoom = 1;

  constructor(parent: HTMLElement) {
    this.root = el('div', 'hud');
    parent.appendChild(this.root);
    // scoreboard
    this.sb = el('div', 'sb');
    this.sbHome = el('div', 'sb-team sb-home');
    this.sbHomeScore = el('div', 'sb-score');
    const mid = el('div', 'sb-mid');
    this.sbPeriod = el('div', 'sb-period');
    this.sbClock = el('div', 'sb-clock');
    this.sbShot = el('div', 'sb-shot');
    mid.append(this.sbPeriod, this.sbClock, this.sbShot);
    this.sbAwayScore = el('div', 'sb-score');
    this.sbAway = el('div', 'sb-team sb-away');
    this.sb.append(this.sbHome, this.sbHomeScore, mid, this.sbAwayScore, this.sbAway);
    this.root.appendChild(this.sb);
    // player panels
    for (let t = 0; t < 2; t++) {
      const pan = el('div', 'panel ' + (t === 0 ? 'panel-l' : 'panel-r'));
      this.root.appendChild(pan);
      this.panels.push(pan);
    }
    this.callBox = el('div', 'calls');
    this.root.appendChild(this.callBox);
    this.tagLayer = el('div', 'tags');
    this.root.appendChild(this.tagLayer);
    this.replayFrame = el('div', 'replay', '<div class="bar top"></div><div class="bar bot"></div><div class="rtag"><span class="dot"></span>INSTANT REPLAY</div><div class="rname"></div>');
    this.root.appendChild(this.replayFrame);
    this.card = el('div', 'card');
    this.root.appendChild(this.card);
    this.meter = el('div', 'meter', '<div class="meter-fill"></div><div class="meter-mark"></div>');
    this.meterFill = this.meter.querySelector('.meter-fill') as HTMLElement;
    this.meterMark = this.meter.querySelector('.meter-mark') as HTMLElement;
    this.root.appendChild(this.meter);
  }

  private edgeEls: HTMLElement[] = [];
  /** Arrow at the screen edge pointing at an off-screen human player (x,y in CSS px, may be outside the viewport). */
  edgeMarker(k: number, x: number, y: number, visible: boolean, label: string, color: string) {
    let e = this.edgeEls[k];
    if (!e) { e = el('div', 'edge'); this.root.appendChild(e); this.edgeEls[k] = e; }
    const W = innerWidth / this.zoom, H = innerHeight / this.zoom;
    x /= this.zoom; y /= this.zoom;
    const off = !visible || x < 0 || x > W || y < 0 || y > H;
    if (!off) { e.style.display = 'none'; return; }
    const cx = W / 2, cy = H / 2;
    let dx = x - cx, dy = y - cy;
    if (!visible) { dx = -dx; dy = -dy; }
    const s = Math.min((W / 2 - 40) / Math.max(1e-3, Math.abs(dx)), (H / 2 - 40) / Math.max(1e-3, Math.abs(dy)));
    const ex = cx + dx * s, ey = cy + dy * s;
    const ang = Math.atan2(dy, dx) * 180 / Math.PI;
    e.style.display = 'block';
    e.style.left = `${ex}px`; e.style.top = `${ey}px`;
    e.style.setProperty('--c', color);
    e.innerHTML = `<i style="transform:rotate(${ang.toFixed(0)}deg)"></i><span>${label}</span>`;
  }

  private hintEl: HTMLElement | null = null;
  hint(html: string | null) {
    if (!this.hintEl) { this.hintEl = el('div', 'hint-strip'); this.root.appendChild(this.hintEl); }
    if (html === null) { this.hintEl.classList.remove('on'); return; }
    this.hintEl.innerHTML = html; this.hintEl.classList.add('on');
  }

  show(on: boolean) { this.root.style.display = on ? '' : 'none'; }
  showScoreboard(on: boolean) { this.sb.style.opacity = on ? '1' : '0'; for (const p of this.panels) p.style.opacity = on ? '1' : '0'; }

  setMatch(home: TeamDef, away: TeamDef, humans: number[]) {
    this.humans = humans;
    this.callBox.innerHTML = ''; this.callQueue.length = 0; this.callUntil = 0;
    this.tagLayer.innerHTML = '';
    this.setMeter(0, 0, null);
    const paint = (box: HTMLElement, t: TeamDef) => {
      box.innerHTML = `<span class="abbr">${t.abbr}</span><span class="tname">${t.name.toUpperCase()}</span>`;
      box.style.setProperty('--c1', t.colors.primary);
      box.style.setProperty('--c2', t.colors.secondary);
      box.style.color = t.colors.dark ? '#fff' : '#111';
    };
    paint(this.sbHome, home); paint(this.sbAway, away);
    this.names = [];
    this.turboBars = []; this.heatPips = [];
    [home, away].forEach((t, ti) => {
      const pan = this.panels[ti];
      pan.innerHTML = '';
      pan.style.setProperty('--c1', t.colors.primary);
      t.players.forEach((p, k) => {
        const idx = ti * 2 + k;
        this.names[idx] = p.short;
        const h = humans.indexOf(idx);
        const row = el('div', 'prow' + (h >= 0 ? ' human h' + (h + 1) : ''));
        row.innerHTML = `<div class="pname">${h >= 0 ? `<b class="ptag">${h + 1}P</b>` : ''}<span class="pnum">#${p.look.number}</span> ${p.short}</div>
          <div class="turbo"><div class="tfill"></div></div><div class="heat"><i></i><i></i><i></i></div>`;
        pan.appendChild(row);
        this.turboBars[idx] = row.querySelector('.tfill') as HTMLElement;
        this.heatPips[idx] = Array.from(row.querySelectorAll('.heat i')) as HTMLElement[];
      });
    });
    this.last = { hs: -1, as: -1, clock: '', shot: '', period: '' };
  }

  update(g: Game, now: number) {
    this.now = now;
    const hs = g.score[0], as = g.score[1];
    if (hs !== this.last.hs) { this.sbHomeScore.textContent = String(hs); if (this.last.hs >= 0) bump(this.sbHomeScore); this.last.hs = hs; }
    if (as !== this.last.as) { this.sbAwayScore.textContent = String(as); if (this.last.as >= 0) bump(this.sbAwayScore); this.last.as = as; }
    const clk = fmtClock(g.clock);
    if (clk !== this.last.clock) { this.sbClock.textContent = clk; this.last.clock = clk; this.sbClock.classList.toggle('low', g.clock < 10); }
    const per = g.phase === 'final' ? 'FINAL' : g.periodLabel + (g.suddenDeath ? ' · NEXT SCORE WINS' : '');
    if (per !== this.last.period) { this.sbPeriod.textContent = per; this.last.period = per; }
    const sc = (g.phase === 'live' || g.phase === 'inbound') && g.possession >= 0 ? String(Math.ceil(Math.max(0, g.shotClock))) : '';
    if (sc !== this.last.shot) { this.sbShot.textContent = sc; this.last.shot = sc; this.sbShot.classList.toggle('low', sc !== '' && +sc <= 5); }
    for (let i = 0; i < 4; i++) {
      const p = g.players[i];
      const bar = this.turboBars[i];
      if (bar) {
        bar.style.transform = `scaleX(${p.fire ? 1 : p.turboMeter.toFixed(3)})`;
        bar.classList.toggle('fire', p.fire);
      }
      const pips = this.heatPips[i];
      if (pips) for (let k = 0; k < 3; k++) pips[k].className = p.fire ? 'on fire' : k < p.heat ? 'on' : '';
    }
    // call queue
    if (now > this.callUntil && this.callQueue.length) {
      const c = this.callQueue.shift()!;
      this.renderCall(c.big, c.sub, c.cls, c.dur);
    }
  }

  /** Big arcade call in the middle of the screen. */
  call(big: string, sub = '', cls = '', dur = 1.6, priority = false) {
    if (priority) { this.callQueue.length = 0; this.renderCall(big, sub, cls, dur); return; }
    if (this.now > this.callUntil) this.renderCall(big, sub, cls, dur);
    else if (this.callQueue.length < 2) this.callQueue.push({ big, sub, cls, dur });
  }
  private renderCall(big: string, sub: string, cls: string, dur: number) {
    this.callBox.innerHTML = '';
    const c = el('div', 'call ' + cls);
    c.style.animationDuration = `${dur}s`;
    c.innerHTML = `<div class="big" data-t="${esc(big)}">${esc(big)}</div>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}`;
    this.callBox.appendChild(c);
    this.callUntil = this.now + dur * 0.8;
  }

  /** Small floating tag at a screen position (shot feedback etc.) */
  tag(x: number, y: number, html: string, cls = '', dur = 1.4) {
    const t = el('div', 'tag ' + cls, html);
    t.style.left = `${x / this.zoom}px`; t.style.top = `${y / this.zoom}px`;
    t.style.animationDuration = `${dur}s`;
    this.tagLayer.appendChild(t);
    setTimeout(() => t.remove(), dur * 1000);
  }

  /** Release meter next to a human shooter. f = 0..1 position, ideal = 0..1 sweet spot; null hides it. */
  setMeter(x: number, y: number, f: number | null, ideal = 0.5, grade = '') {
    if (f === null) { this.meter.style.display = 'none'; return; }
    this.meter.style.display = 'block';
    this.meter.style.left = `${x / this.zoom}px`; this.meter.style.top = `${y / this.zoom}px`;
    this.meterFill.style.transform = `scaleY(${Math.max(0, Math.min(1, f)).toFixed(3)})`;
    this.meterMark.style.bottom = `${(ideal * 100).toFixed(1)}%`;
    this.meter.dataset.grade = grade;
  }

  replay(on: boolean, name = '') {
    this.replayFrame.classList.toggle('on', on);
    (this.replayFrame.querySelector('.rname') as HTMLElement).textContent = name;
  }

  showCard(html: string, cls = '') {
    this.card.className = 'card on ' + cls;
    this.card.innerHTML = html;
  }
  hideCard() { this.card.className = 'card'; }

  introCard(home: TeamDef, away: TeamDef) {
    const side = (t: TeamDef, cls: string) => `<div class="ic-team ${cls}" style="--c1:${t.colors.primary};--c2:${t.colors.secondary};--fg:${t.colors.dark ? '#fff' : '#111'}">
      <div class="ic-city">${t.city.toUpperCase()}</div><div class="ic-name">${t.name.toUpperCase()}</div>
      <div class="ic-players">${t.players.map(p => `<span>#${p.look.number} ${p.name.toUpperCase()}</span>`).join('')}</div></div>`;
    this.showCard(`<div class="ic-league">${LEAGUE_NAME.toUpperCase()}</div><div class="ic-row">${side(home, 'l')}<div class="ic-vs">VS</div>${side(away, 'r')}</div>`, 'intro');
  }

  breakCard(g: Game) {
    const t = g.teams;
    const label = g.quarter === 2 ? 'HALFTIME' : g.quarter >= 4 ? 'END OF REGULATION' : `END OF ${g.periodLabel} QUARTER`;
    const cols = g.quarterScores.map((_, i) => `<th>${i < 4 ? i + 1 : i === 4 ? 'OT' : (i - 3) + 'OT'}</th>`).join('');
    const row = (k: number) => `<tr><td class="tn" style="--c1:${t[k].colors.primary}">${t[k].abbr}</td>${g.quarterScores.map(q => `<td>${q[k]}</td>`).join('')}<td class="tot">${g.score[k]}</td></tr>`;
    let best = g.players[0];
    for (const p of g.players) if (p.stats.pts > best.stats.pts) best = p;
    const tied = g.score[0] === g.score[1] && g.quarter >= 4;
    this.showCard(`<div class="bk-title">${tied ? 'TIED! OVERTIME' : label}</div>
      <table class="bk-table"><tr><th></th>${cols}<th>T</th></tr>${row(0)}${row(1)}</table>
      <div class="bk-star">HOT HAND: <b>${best.def.name.toUpperCase()}</b> · ${best.stats.pts} PTS · ${best.stats.dunks} DUNKS</div>`, 'break');
  }

  finalCard(g: Game, buttons: string) {
    const w = g.winner, t = g.teams;
    const line = (i: number) => {
      const p = g.players[i]; const s = p.stats;
      return `<tr><td class="pn">${p.def.name}</td><td>${s.pts}</td><td>${s.fgm}/${s.fga}</td><td>${s.tpm}</td><td>${s.dunks}</td><td>${s.reb}</td><td>${s.ast}</td><td>${s.steals}</td><td>${s.blocks}</td><td>${s.shoves}</td></tr>`;
    };
    const tbl = (k: number) => `<div class="fn-box" style="--c1:${t[k].colors.primary}"><div class="fn-tn">${t[k].city.toUpperCase()} ${t[k].name.toUpperCase()} <b>${g.score[k]}</b></div>
      <table><tr><th></th><th>PTS</th><th>FG</th><th>3PT</th><th>DNK</th><th>REB</th><th>AST</th><th>STL</th><th>BLK</th><th>SHV</th></tr>${line(k * 2)}${line(k * 2 + 1)}</table></div>`;
    this.showCard(`<div class="fn-title">FINAL</div><div class="fn-win" style="--c1:${t[w].colors.primary}">${t[w].city.toUpperCase()} ${t[w].name.toUpperCase()} WIN</div>
      <div class="fn-score">${g.score[0]} — ${g.score[1]}</div>${tbl(0)}${tbl(1)}<div class="fn-btns">${buttons}</div>`, 'final');
  }

  playerName(i: number) { return this.names[i] ?? ''; }
}

function bump(e: HTMLElement) { e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); }
function esc(s: string) { return s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!)); }

export { GAME_TITLE };
