// Title screen, mode select, team select, pause and final-screen buttons.
import { TEAMS, GAME_TITLE, LEAGUE_NAME } from '../sim/teams';
import type { TeamDef, Stats } from '../sim/types';
import type { Difficulty } from '../sim/ai';
import type { InputManager } from '../input/input';

export interface StartOpts { home: TeamDef; away: TeamDef; p1: number; p2: number; diff: Difficulty; watch: boolean; }
interface Callbacks {
  onStart: (o: StartOpts) => void;
  onSound: (name: string) => void;
  onResume: () => void;
  onQuit: () => void;
  onRestart: () => void;
}
type Mode = '1p' | 'vs' | 'coop' | 'watch';

const CONTROLS = `<div class="ctrl-grid">
  <span class="h"></span><span class="h">PLAYER 1</span><span class="h">PLAYER 2</span>
  <span>Move</span><span><b>W A S D</b></span><span><b>Arrow keys</b></span>
  <span>Turbo (hold)</span><span><b>C</b> or <b>Left Shift</b></span><span><b>J</b> or <b>Right Shift</b></span>
  <span>Shoot · jump · block</span><span><b>V</b> or <b>Space</b></span><span><b>K</b> or <b>Enter</b></span>
  <span>Pass · steal</span><span><b>B</b></span><span><b>L</b></span>
  <span>Gamepad</span><span colspan="2"><b>Stick</b> move · <b>A</b> shoot · <b>X/B</b> pass · <b>Triggers</b> turbo</span><span></span>
</div>
<div class="hint" style="position:static;margin-top:10px">Hold shoot to jump, <b>release at the top</b> for a perfect shot · <b>Turbo + shoot</b> near the rim to dunk ·
<b>Turbo + pass</b> on defence to shove · Shoot while a team-mate has the ball and you're cutting to the rim: <b>alley-oop</b> · Score 3 in a row to catch fire</div>`;

export class Menus {
  private root: HTMLElement;
  private pause: HTMLElement;
  private screen: 'title' | 'teams' | 'none' = 'none';
  private sel = 0;
  private items: HTMLElement[] = [];
  private mode: Mode = '1p';
  private teamIdx = [0, 1];
  private ctrl = [0, 0]; // which player each human controls on their team
  private diff: Difficulty = 'medium';
  private finalCb: ((a: string) => void) | null = null;
  private padPrev = { x: 0, y: 0, a: false, b: false };
  private pauseSel = 0;

  constructor(parent: HTMLElement, private input: InputManager, private cb: Callbacks) {
    this.root = document.createElement('div');
    this.root.className = 'menu hidden';
    parent.appendChild(this.root);
    this.pause = document.createElement('div');
    this.pause.className = 'pause hidden';
    parent.appendChild(this.pause);
    addEventListener('keydown', e => { if (e.repeat) return; this.key(e.code, e); });
  }

  hideAll() { this.screen = 'none'; this.root.classList.add('hidden'); this.finalCb = null; this.hidePause(); }

  showTitle() {
    this.screen = 'title';
    this.finalCb = null;
    this.root.classList.remove('hidden');
    this.root.innerHTML = `<div class="title">${GAME_TITLE}</div><div class="subtitle">2 ON 2 · ${LEAGUE_NAME.toUpperCase()}</div>
      <button class="mbtn" data-m="1p">1 PLAYER<small>You and a CPU team-mate against the computer</small></button>
      <button class="mbtn" data-m="vs">2 PLAYERS · HEAD TO HEAD<small>Each player with a CPU team-mate, one screen</small></button>
      <button class="mbtn" data-m="coop">2 PLAYERS · TEAM UP<small>Both of you against the computer</small></button>
      <button class="mbtn" data-m="watch">WATCH CPU vs CPU<small>Sit back and enjoy the show</small></button>
      <div class="hint">Keyboard: <b>W/S</b> or <b>arrows</b> to choose · <b>Space</b>/<b>Enter</b> to select · Gamepads work everywhere</div>`;
    this.items = Array.from(this.root.querySelectorAll('.mbtn')) as HTMLElement[];
    this.items.forEach((b, i) => {
      b.addEventListener('mouseenter', () => { this.sel = i; this.paintSel(); });
      b.addEventListener('click', () => { this.sel = i; this.activate(); });
    });
    this.sel = Math.min(this.sel, this.items.length - 1);
    this.paintSel();
  }

  private paintSel() { this.items.forEach((b, i) => b.classList.toggle('sel', i === this.sel)); }

  private activate() {
    this.cb.onSound('menuSelect');
    if (this.screen === 'title') {
      this.mode = this.items[this.sel].dataset.m as Mode;
      this.showTeams();
    } else if (this.screen === 'teams') {
      this.start();
    }
  }

  private showTeams() {
    this.screen = 'teams';
    this.root.classList.remove('hidden');
    this.renderTeams();
  }

  private renderTeams() {
    const m = this.mode;
    const who = (side: number) => {
      if (m === 'watch') return 'CPU';
      if (m === '1p') return side === 0 ? 'PLAYER 1' : 'CPU';
      if (m === 'vs') return side === 0 ? 'PLAYER 1' : 'PLAYER 2';
      return side === 0 ? 'PLAYER 1 + PLAYER 2' : 'CPU';
    };
    const keys = (side: number) => side === 0 ? (m === 'coop' || m === 'watch' ? '<b>A</b>/<b>D</b> team' : '<b>A</b>/<b>D</b> team · <b>W</b>/<b>S</b> player') : (m === 'vs' ? '<b>←</b>/<b>→</b> team · <b>↑</b>/<b>↓</b> player' : '<b>←</b>/<b>→</b> team');
    const col = (side: number) => {
      const t = TEAMS[this.teamIdx[side]];
      const humanHere = (m === '1p' || m === 'vs' || m === 'coop') && side === 0 || (m === 'vs' && side === 1);
      const players = t.players.map((p, k) => {
        let tag = '';
        if (m === 'coop' && side === 0) tag = `<b class="ptag ${k === 0 ? '' : 'h2'}" style="${k === 1 ? 'background:#2f80ff' : ''}">${k + 1}P</b>`;
        else if (humanHere && this.ctrl[side] === k) tag = `<b class="ptag" style="${side === 1 ? 'background:#2f80ff' : ''}">${side + 1}P</b>`;
        return `<div class="ts-player"><div class="pn">${tag}#${p.look.number} ${p.short}</div>
          <div class="pd">${p.name}${p.nick ? ` “${p.nick}”` : ''} · ${p.pos} · ${p.look.height.toFixed(2)} m</div>${statBars(p.stats)}</div>`;
      }).join('');
      return `<div class="ts-col" style="--c1:${t.colors.primary}"><div class="ts-who">${side === 0 ? 'HOME' : 'AWAY'} · ${who(side)}</div>
        <div class="ts-team"><span class="ts-arrow" data-side="${side}" data-d="-1">◀</span><div class="nm" style="color:${t.colors.primary};text-shadow:0 3px 0 #000"><small>${t.city.toUpperCase()}</small>${t.name.toUpperCase()}</div><span class="ts-arrow" data-side="${side}" data-d="1">▶</span></div>
        <div class="ts-p">${players}</div><div class="hint" style="position:static;margin-top:10px;font-size:13px">${keys(side)}</div></div>`;
    };
    const diffRow = m === 'vs' ? '' : `<div class="ts-diff">CPU SKILL ${(['easy', 'medium', 'hard'] as Difficulty[]).map((d, i) => `<span data-diff="${d}" class="${this.diff === d ? 'on' : ''}">${i + 1} · ${d.toUpperCase()}</span>`).join('')}</div>`;
    this.root.innerHTML = `<div class="ts-wrap">${col(0)}${col(1)}</div>${diffRow}
      <button class="mbtn sel ts-go" style="min-width:300px;text-align:center">TIP OFF!<small>Space / Enter / A</small></button>
      ${CONTROLS}`;
    this.root.querySelectorAll('.ts-arrow').forEach(a => a.addEventListener('click', () => {
      const s = +(a as HTMLElement).dataset.side!, d = +(a as HTMLElement).dataset.d!;
      this.changeTeam(s, d);
    }));
    this.root.querySelectorAll('[data-diff]').forEach(a => a.addEventListener('click', () => { this.diff = (a as HTMLElement).dataset.diff as Difficulty; this.cb.onSound('menuMove'); this.renderTeams(); }));
    this.root.querySelector('.ts-go')!.addEventListener('click', () => this.start());
    this.root.querySelectorAll('.ts-player').forEach((el, i) => el.addEventListener('click', () => {
      const side = i < 2 ? 0 : 1; this.ctrl[side] = i % 2; this.cb.onSound('menuMove'); this.renderTeams();
    }));
  }

  private changeTeam(side: number, d: number) {
    let i = this.teamIdx[side];
    do { i = (i + d + TEAMS.length) % TEAMS.length; } while (i === this.teamIdx[1 - side]);
    this.teamIdx[side] = i;
    this.cb.onSound('menuMove');
    this.renderTeams();
  }

  private start() {
    const m = this.mode;
    let p1 = -1, p2 = -1;
    if (m === '1p') p1 = this.ctrl[0];
    else if (m === 'vs') { p1 = this.ctrl[0]; p2 = 2 + this.ctrl[1]; }
    else if (m === 'coop') { p1 = 0; p2 = 1; }
    this.cb.onStart({ home: TEAMS[this.teamIdx[0]], away: TEAMS[this.teamIdx[1]], p1, p2, diff: this.diff, watch: m === 'watch' });
  }

  showPause() {
    this.pause.classList.remove('hidden');
    this.pause.innerHTML = `<div class="title" style="font-size:90px">PAUSED</div><div style="height:20px"></div>
      <button class="mbtn" data-a="resume">RESUME</button><button class="mbtn" data-a="restart">RESTART MATCH</button><button class="mbtn" data-a="quit">QUIT TO MENU</button>${CONTROLS}`;
    const bs = Array.from(this.pause.querySelectorAll('.mbtn')) as HTMLElement[];
    this.pauseSel = 0;
    const paint = () => bs.forEach((b, i) => b.classList.toggle('sel', i === this.pauseSel));
    paint();
    bs.forEach((b, i) => {
      b.addEventListener('mouseenter', () => { this.pauseSel = i; paint(); });
      b.addEventListener('click', () => this.pauseAct(b.dataset.a!));
    });
  }
  hidePause() { this.pause.classList.add('hidden'); }
  private pauseAct(a: string) {
    this.hidePause();
    if (a === 'resume') this.cb.onResume();
    else if (a === 'restart') this.cb.onRestart();
    else this.cb.onQuit();
  }

  finalButtons(cb: (a: string) => void) {
    this.finalCb = cb;
    setTimeout(() => {
      document.querySelectorAll('.card.final .mbtn').forEach(b => b.addEventListener('click', () => { const f = this.finalCb; this.finalCb = null; f?.((b as HTMLElement).dataset.act!); }));
    }, 50);
  }

  private key(code: string, e?: KeyboardEvent) {
    if (!this.pause.classList.contains('hidden')) {
      const bs = Array.from(this.pause.querySelectorAll('.mbtn')) as HTMLElement[];
      if (code === 'ArrowDown' || code === 'KeyS') { this.pauseSel = (this.pauseSel + 1) % bs.length; bs.forEach((b, i) => b.classList.toggle('sel', i === this.pauseSel)); }
      else if (code === 'ArrowUp' || code === 'KeyW') { this.pauseSel = (this.pauseSel + bs.length - 1) % bs.length; bs.forEach((b, i) => b.classList.toggle('sel', i === this.pauseSel)); }
      else if (code === 'Enter' || code === 'Space' || code === 'KeyV' || code === 'KeyK' || code === 'PadA') { e?.preventDefault(); this.pauseAct(bs[this.pauseSel].dataset.a!); }
      else if (code === 'PadB') this.pauseAct('resume');
      return;
    }
    if (this.finalCb) {
      if (code === 'Space' || code === 'Enter' || code === 'KeyV' || code === 'KeyK' || code === 'PadA') { const f = this.finalCb; this.finalCb = null; f('rematch'); }
      else if (code === 'Escape' || code === 'PadB') { const f = this.finalCb; this.finalCb = null; f('menu'); }
      return;
    }
    if (this.screen === 'title') {
      if (code === 'ArrowDown' || code === 'KeyS') { this.sel = (this.sel + 1) % this.items.length; this.paintSel(); this.cb.onSound('menuMove'); }
      else if (code === 'ArrowUp' || code === 'KeyW') { this.sel = (this.sel + this.items.length - 1) % this.items.length; this.paintSel(); this.cb.onSound('menuMove'); }
      else if (code === 'Enter' || code === 'Space' || code === 'KeyV' || code === 'KeyK' || code === 'PadA') this.activate();
    } else if (this.screen === 'teams') {
      if (code === 'KeyA') this.changeTeam(0, -1);
      else if (code === 'KeyD') this.changeTeam(0, 1);
      else if (code === 'ArrowLeft') this.changeTeam(this.mode === 'vs' || this.mode === 'watch' || this.mode === '1p' || this.mode === 'coop' ? 1 : 0, -1);
      else if (code === 'ArrowRight') this.changeTeam(1, 1);
      else if (code === 'KeyW' || code === 'KeyS') { if (this.mode !== 'coop') { this.ctrl[0] ^= 1; this.cb.onSound('menuMove'); this.renderTeams(); } }
      else if (code === 'ArrowUp' || code === 'ArrowDown') { if (this.mode === 'vs') { this.ctrl[1] ^= 1; this.cb.onSound('menuMove'); this.renderTeams(); } }
      else if (code === 'Digit1' || code === 'Digit2' || code === 'Digit3') { this.diff = (['easy', 'medium', 'hard'] as Difficulty[])[+code.slice(5) - 1]; this.cb.onSound('menuMove'); this.renderTeams(); }
      else if (code === 'Enter' || code === 'Space' || code === 'KeyV' || code === 'KeyK' || code === 'PadA') this.start();
      else if (code === 'Escape' || code === 'PadB') { this.cb.onSound('menuBack'); this.showTitle(); }
    }
  }

  /** Gamepad navigation (keyboard is handled by events). */
  update(_dt: number) {
    const gps = navigator.getGamepads ? navigator.getGamepads() : [];
    let gp: Gamepad | null = null;
    for (const g of gps) if (g && g.connected) { gp = g; break; }
    if (!gp) return;
    const ax = this.input.padAxes();
    const a = !!gp.buttons[0]?.pressed, b = !!gp.buttons[1]?.pressed;
    if (ax.y !== this.padPrev.y && ax.y !== 0) this.key(ax.y > 0 ? 'ArrowDown' : 'ArrowUp');
    if (ax.x !== this.padPrev.x && ax.x !== 0) this.key(ax.x > 0 ? 'KeyD' : 'KeyA');
    if (a && !this.padPrev.a) this.key('PadA');
    if (b && !this.padPrev.b) this.key('PadB');
    this.padPrev = { x: ax.x, y: ax.y, a, b };
  }
}

function statBars(s: Stats) {
  const rows: [string, number][] = [['SPEED', s.speed], ['3 PTS', s.shoot], ['DUNKS', s.dunk], ['PASS', s.pass], ['POWER', s.power], ['STEAL', s.steal], ['BLOCK', s.block]];
  return rows.map(([n, v]) => `<div class="stat"><span>${n}</span><div class="b"><i style="width:${v * 10}%"></i></div></div>`).join('');
}
