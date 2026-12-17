import { TEAMS } from '../core/roster';
import type { Difficulty, GameMode, GameState, MatchConfig } from '../core/types';
import { getPlayerPortraitDataURL } from '../render/textures';

export interface MenuCallbacks {
  onStartMatch: (cfg: MatchConfig) => void;
  onResume: () => void;
  onContinueBreak: () => void;
  onRematch: () => void;
  onReturnToMenu: () => void;
  onToggleMute: () => boolean;
  onClickSound: (confirm?: boolean) => void;
  getGamepadCount: () => number;
}

type Screen = 'none' | 'title' | 'select' | 'pause' | 'break' | 'final';

export class MenuController {
  private root: HTMLElement;
  private cb: MenuCallbacks;
  private screen: Screen = 'none';

  // Selections persisted across rematches!
  public selectedMode: GameMode = '1p';
  public selectedDifficulty: Difficulty = 'allstar';
  public selectedTeams: [string, string] = ['volts', 'phantoms'];
  public selectedDuos: [[number, number], [number, number]] = [
    [0, 1],
    [0, 1],
  ];

  constructor(root: HTMLElement, cb: MenuCallbacks) {
    this.root = root;
    this.cb = cb;
  }

  public getScreen(): Screen {
    return this.screen;
  }

  public hide(): void {
    this.screen = 'none';
    this.root.classList.remove('active');
    this.root.innerHTML = '';
  }

  public showTitle(): void {
    this.screen = 'title';
    this.root.classList.add('active');
    const gpCount = this.cb.getGamepadCount();

    this.root.innerHTML = `
      <div class="menu-backdrop">
        <div class="title-hero">
          <div class="title-kicker">RIMSHOCK SUPER LEAGUE • EST. 1996</div>
          <h1 class="title-logo">RIMSHOCK</h1>
          <div class="title-sub">TWO ON TWO • NO FOULS • OVER THE RIM</div>
        </div>

        <div class="menu-card">
          <div class="mode-grid">
            ${this.modeBtn('1p', '1P ARCADE', 'You + CPU vs 2 CPU')}
            ${this.modeBtn('2p_vs', '2P VERSUS', '1v1 + CPU Teammates')}
            ${this.modeBtn('2p_coop', '2P CO-OP', 'Both Humans vs CPU')}
            ${this.modeBtn('demo', 'CPU SHOWDOWN', 'Watch AI vs AI Live')}
          </div>

          <div class="diff-row">
            <span class="diff-label">CPU DIFFICULTY:</span>
            ${this.diffBtn('rookie', 'ROOKIE')}
            ${this.diffBtn('allstar', 'ALL-STAR')}
            ${this.diffBtn('legend', 'LEGEND')}
          </div>

          <div class="cta-row">
            <button class="btn-primary" id="btn-tipoff">TIP-OFF NOW!</button>
            <button class="btn-secondary" id="btn-pick-teams">PICK TEAMS & ROSTERS</button>
          </div>

          <div class="controls-grid">
            <div class="controls-box">
              <h4>PLAYER 1 CONTROLS</h4>
              <div><b>WASD</b> Move &nbsp;|&nbsp; <b>F / Space</b> Shoot, Dunk, Block, Rebound</div>
              <div><b>G</b> Pass / Steal &nbsp;|&nbsp; <b>H</b> Alley-Oop / Shove &nbsp;|&nbsp; <b>L-Shift</b> Turbo</div>
            </div>
            <div class="controls-box">
              <h4>PLAYER 2 & GAMEPADS (${gpCount} CONNECTED)</h4>
              <div><b>Arrows</b> Move &nbsp;|&nbsp; <b>, / Num1 / J</b> Shoot/Block &nbsp;|&nbsp; <b>. / Num2 / K</b> Pass/Steal</div>
              <div><b>/ / Num3 / L</b> Oop/Shove &nbsp;|&nbsp; <b>R-Shift / Num0</b> Turbo &nbsp;|&nbsp; <b>Pads Plug & Play</b></div>
            </div>
          </div>
        </div>
      </div>
    `;

    this.root.querySelectorAll('[data-mode]').forEach((el) => {
      el.addEventListener('click', () => {
        this.cb.onClickSound();
        this.selectedMode = (el as HTMLElement).dataset.mode as GameMode;
        this.showTitle();
      });
    });

    this.root.querySelectorAll('[data-diff]').forEach((el) => {
      el.addEventListener('click', () => {
        this.cb.onClickSound();
        this.selectedDifficulty = (el as HTMLElement).dataset.diff as Difficulty;
        this.showTitle();
      });
    });

    this.root.querySelector('#btn-tipoff')!.addEventListener('click', () => {
      this.cb.onClickSound(true);
      this.launchSelectedMatch();
    });

    this.root.querySelector('#btn-pick-teams')!.addEventListener('click', () => {
      this.cb.onClickSound();
      this.showTeamSelect();
    });
  }

  public showTeamSelect(): void {
    this.screen = 'select';
    this.root.classList.add('active');

    this.root.innerHTML = `
      <div class="menu-backdrop">
        <div class="menu-card" style="width:min(1120px,96vw)">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
            <div>
              <div style="font-family:var(--font-display);font-size:28px;color:var(--gold);letter-spacing:2px">TEAM & DUO SELECT</div>
              <div style="font-size:13px;opacity:0.78">Choose each franchise and click players to swap your 2-on-2 duo!</div>
            </div>
            <button class="btn-secondary" id="btn-back">← BACK</button>
          </div>

          <div class="select-cols">
            ${this.renderTeamColumn(0)}
            ${this.renderTeamColumn(1)}
          </div>

          <div class="cta-row">
            <button class="btn-primary" id="btn-start-match">LOCK IN & TIP-OFF!</button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-back')!.addEventListener('click', () => {
      this.cb.onClickSound();
      this.showTitle();
    });

    this.root.querySelector('#btn-start-match')!.addEventListener('click', () => {
      this.cb.onClickSound(true);
      this.launchSelectedMatch();
    });

    this.root.querySelectorAll('[data-pick-team]').forEach((el) => {
      el.addEventListener('click', () => {
        this.cb.onClickSound();
        const side = Number((el as HTMLElement).dataset.side) as 0 | 1;
        const key = (el as HTMLElement).dataset.pickTeam!;
        this.selectedTeams[side] = key;
        const team = TEAMS.find((t) => t.key === key)!;
        this.selectedDuos[side] = [...team.defaultDuo] as [number, number];
        this.showTeamSelect();
      });
    });

    this.root.querySelectorAll('[data-toggle-player]').forEach((el) => {
      el.addEventListener('click', () => {
        this.cb.onClickSound();
        const side = Number((el as HTMLElement).dataset.side) as 0 | 1;
        const idx = Number((el as HTMLElement).dataset.togglePlayer);
        const duo = this.selectedDuos[side];
        if (!duo.includes(idx)) {
          // Swap out the second slot for the clicked player
          this.selectedDuos[side] = [duo[1], idx];
          this.showTeamSelect();
        }
      });
    });
  }

  private renderTeamColumn(side: 0 | 1): string {
    const teamKey = this.selectedTeams[side];
    const team = TEAMS.find((t) => t.key === teamKey) ?? TEAMS[0];
    const duo = this.selectedDuos[side];
    const sideLabel =
      side === 0
        ? this.selectedMode === '2p_coop'
          ? 'HOME • P1 & P2'
          : this.selectedMode === 'demo'
            ? 'HOME • CPU'
            : 'HOME • PLAYER 1'
        : this.selectedMode === '2p_vs'
          ? 'AWAY • PLAYER 2'
          : 'AWAY • CPU';

    return `
      <div class="team-col" style="border-color:${team.primaryColor}66">
        <div class="col-header">
          <span class="col-tag" style="color:${team.primaryColor}">${sideLabel}</span>
          <span style="font-family:var(--font-title);font-size:16px">${team.city} ${team.name}</span>
        </div>

        <div class="team-tabs">
          ${TEAMS.map(
            (t) => `
            <button class="team-tab ${t.key === teamKey ? 'selected' : ''}"
                    data-side="${side}" data-pick-team="${t.key}"
                    style="border-bottom:4px solid ${t.primaryColor}">
              ${t.shortName}
            </button>
          `
          ).join('')}
        </div>

        <div style="font-size:11px;letter-spacing:1.2px;opacity:0.75;margin-bottom:8px">${team.tagline}</div>

        <div class="roster-list">
          ${team.players
            .map((p, idx) => {
              const active = duo.includes(idx);
              const portrait = getPlayerPortraitDataURL(p, team);
              const ft = Math.floor(p.appearance.height * 3.28084);
              const inch = Math.round((p.appearance.height * 3.28084 - ft) * 12);
              return `
              <div class="roster-card ${active ? 'active' : ''}" data-side="${side}" data-toggle-player="${idx}">
                <img class="roster-portrait" src="${portrait}" alt="${p.nickname}" />
                <div class="roster-info">
                  <div class="roster-name">
                    <span>#${p.number} ${p.firstName} "${p.nickname}" ${p.lastName}</span>
                    <span style="color:${active ? 'var(--gold)' : '#8899bb'}">${active ? '★ STARTER' : 'BENCH'}</span>
                  </div>
                  <div class="roster-arch">${p.archetype} • ${ft}'${inch}"</div>
                  <div class="stat-bars">
                    ${this.statBar('SPD', p.stats.speed)}
                    ${this.statBar('DNK', p.stats.dunk)}
                    ${this.statBar('3PT', p.stats.threePt)}
                    ${this.statBar('PWR', p.stats.power)}
                    ${this.statBar('BLK', p.stats.block)}
                    ${this.statBar('STL', p.stats.steal)}
                  </div>
                </div>
              </div>
            `;
            })
            .join('')}
        </div>
      </div>
    `;
  }

  private statBar(label: string, val: number): string {
    return `
      <div class="stat-item">
        <span style="width:24px;opacity:0.8">${label}</span>
        <div class="stat-track"><div class="stat-fill" style="width:${val * 10}%"></div></div>
      </div>
    `;
  }

  public showPause(isMuted: boolean): void {
    this.screen = 'pause';
    this.root.classList.add('active');
    this.root.innerHTML = `
      <div class="menu-backdrop">
        <div class="menu-card" style="width:min(540px,92vw);text-align:center">
          <div style="font-family:var(--font-display);font-size:36px;color:var(--gold);margin-bottom:14px">PAUSED</div>
          <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:16px">
            <button class="btn-primary" id="p-resume">RESUME MATCH</button>
            <button class="btn-secondary" id="p-mute">${isMuted ? 'UNMUTE SOUND' : 'MUTE SOUND'}</button>
            <button class="btn-secondary" id="p-rematch">RESTART MATCH</button>
            <button class="btn-secondary" id="p-menu">MAIN MENU</button>
          </div>
          <div style="font-size:12px;opacity:0.8;line-height:1.6">
            <div><b>P1:</b> WASD Move • F/Space Shoot/Block • G Pass/Steal • H Alley-Oop/Shove • L-Shift Turbo</div>
            <div><b>P2:</b> Arrows Move • ,/Num1 Shoot/Block • ./Num2 Pass/Steal • //Num3 Oop/Shove • R-Shift Turbo</div>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#p-resume')!.addEventListener('click', () => {
      this.cb.onClickSound();
      this.cb.onResume();
    });
    this.root.querySelector('#p-mute')!.addEventListener('click', () => {
      const m = this.cb.onToggleMute();
      this.showPause(m);
    });
    this.root.querySelector('#p-rematch')!.addEventListener('click', () => {
      this.cb.onClickSound(true);
      this.cb.onRematch();
    });
    this.root.querySelector('#p-menu')!.addEventListener('click', () => {
      this.cb.onClickSound();
      this.cb.onReturnToMenu();
    });
  }

  public showQuarterBreak(state: GameState): void {
    if (this.screen === 'break') return;
    this.screen = 'break';
    this.root.classList.add('active');

    const title =
      state.phase === 'overtime_break'
        ? `OVERTIME ${state.quarter - 3} COMING UP!!`
        : state.quarter === 2
          ? 'HALFTIME REPORT'
          : `END OF QUARTER ${state.quarter}`;

    this.root.innerHTML = `
      <div class="menu-backdrop">
        <div class="menu-card" style="width:min(760px,94vw);text-align:center">
          <div style="font-family:var(--font-display);font-size:34px;color:var(--gold);letter-spacing:2px">${title}</div>
          <div style="font-family:var(--font-display);font-size:48px;margin:10px 0">
            <span style="color:${state.teams[0].primaryColor}">${state.teams[0].shortName} ${state.score[0]}</span>
            <span style="opacity:0.45;margin:0 16px">—</span>
            <span style="color:${state.teams[1].primaryColor}">${state.score[1]} ${state.teams[1].shortName}</span>
          </div>
          ${this.renderQuarterTable(state)}
          ${this.renderBoxScoreTable(state)}
          <div class="cta-row">
            <button class="btn-primary" id="btn-next-q">${state.phase === 'overtime_break' ? 'START OVERTIME!' : `START QUARTER ${state.quarter + 1}`}</button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-next-q')!.addEventListener('click', () => {
      this.cb.onClickSound(true);
      this.cb.onContinueBreak();
    });
  }

  public showFinalScreen(state: GameState): void {
    if (this.screen === 'final') return;
    this.screen = 'final';
    this.root.classList.add('active');

    const winTeam = state.winner !== -1 ? state.teams[state.winner] : state.teams[0];
    // Pick MVP (highest game score from winning team!)
    const winners = state.players.filter((p) => p.team === (state.winner !== -1 ? state.winner : 0));
    const mvp = winners.reduce((best, cur) => {
      const sBest = best.box.points + best.box.dunks * 2 + best.box.rebounds + best.box.assists * 1.5 + best.box.steals * 2 + best.box.blocks * 2;
      const sCur = cur.box.points + cur.box.dunks * 2 + cur.box.rebounds + cur.box.assists * 1.5 + cur.box.steals * 2 + cur.box.blocks * 2;
      return sCur > sBest ? cur : best;
    }, winners[0]);

    const mvpPortrait = getPlayerPortraitDataURL(mvp.profile, winTeam);

    this.root.innerHTML = `
      <div class="menu-backdrop">
        <div class="menu-card" style="width:min(860px,95vw);text-align:center">
          <div style="font-size:13px;letter-spacing:3px;color:var(--gold);font-family:var(--font-title)">FINAL BUZZER • ${state.quarter > 4 ? `FINAL (${state.quarter - 4}OT)` : 'FINAL'}</div>
          <div style="font-family:var(--font-display);font-size:38px;color:${winTeam.primaryColor};margin:4px 0">
            ${winTeam.city} ${winTeam.name} WIN!!
          </div>
          <div style="font-family:var(--font-display);font-size:52px;margin:4px 0 10px">
            <span style="color:${state.teams[0].primaryColor}">${state.teams[0].shortName} ${state.score[0]}</span>
            <span style="opacity:0.4;margin:0 16px">—</span>
            <span style="color:${state.teams[1].primaryColor}">${state.score[1]} ${state.teams[1].shortName}</span>
          </div>

          <div class="mvp-banner">
            <img src="${mvpPortrait}" style="width:66px;height:66px;border-radius:10px;border:2px solid var(--gold)" />
            <div style="text-align:left;flex:1">
              <div style="font-size:11px;letter-spacing:2px;color:var(--gold);font-family:var(--font-title)">★ RIMSHOCK GAME MVP</div>
              <div style="font-family:var(--font-title);font-size:20px">#${mvp.profile.number} ${mvp.profile.firstName} "${mvp.profile.nickname}" ${mvp.profile.lastName}</div>
              <div style="font-size:13px;opacity:0.88">${mvp.box.points} PTS • ${mvp.box.dunks} DUNKS • ${mvp.box.rebounds} REB • ${mvp.box.assists} AST • ${mvp.box.steals} STL • ${mvp.box.blocks} BLK</div>
            </div>
          </div>

          ${this.renderQuarterTable(state)}
          ${this.renderBoxScoreTable(state)}

          <div class="cta-row">
            <button class="btn-primary" id="btn-rematch">🔥 INSTANT REMATCH!</button>
            <button class="btn-secondary" id="btn-change-teams">CHANGE TEAMS</button>
            <button class="btn-secondary" id="btn-main-menu">MAIN MENU</button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-rematch')!.addEventListener('click', () => {
      this.cb.onClickSound(true);
      this.cb.onRematch();
    });
    this.root.querySelector('#btn-change-teams')!.addEventListener('click', () => {
      this.cb.onClickSound();
      this.showTeamSelect();
    });
    this.root.querySelector('#btn-main-menu')!.addEventListener('click', () => {
      this.cb.onClickSound();
      this.cb.onReturnToMenu();
    });
  }

  private renderQuarterTable(state: GameState): string {
    const qs = state.quarterScores;
    return `
      <table class="box-table">
        <thead>
          <tr>
            <th>TEAM</th>
            ${qs.map((_, i) => `<th>${i < 4 ? `Q${i + 1}` : `OT${i - 3}`}</th>`).join('')}
            <th>TOTAL</th>
          </tr>
        </thead>
        <tbody>
          ${[0, 1]
            .map(
              (ti) => `
            <tr>
              <td style="font-family:var(--font-title);color:${state.teams[ti].primaryColor}">${state.teams[ti].city} ${state.teams[ti].name}</td>
              ${qs.map((q) => `<td>${q[ti]}</td>`).join('')}
              <td style="font-family:var(--font-title);color:var(--gold)">${state.score[ti]}</td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    `;
  }

  private renderBoxScoreTable(state: GameState): string {
    return `
      <table class="box-table">
        <thead>
          <tr>
            <th>PLAYER</th>
            <th>PTS</th>
            <th>FG</th>
            <th>3PT</th>
            <th>DNK</th>
            <th>REB</th>
            <th>AST</th>
            <th>STL</th>
            <th>BLK</th>
            <th>SHV</th>
          </tr>
        </thead>
        <tbody>
          ${state.players
            .map((p) => {
              const t = state.teams[p.team];
              const b = p.box;
              return `
              <tr>
                <td><span style="color:${t.primaryColor};font-weight:700">${t.shortName}</span> #${p.profile.number} ${p.profile.nickname}</td>
                <td style="font-weight:800;color:var(--gold)">${b.points}</td>
                <td>${b.fgm}-${b.fga}</td>
                <td>${b.tpm}-${b.tpa}</td>
                <td>${b.dunks}</td>
                <td>${b.rebounds}</td>
                <td>${b.assists}</td>
                <td>${b.steals}</td>
                <td>${b.blocks}</td>
                <td>${b.shoves}</td>
              </tr>
            `;
            })
            .join('')}
        </tbody>
      </table>
    `;
  }

  private modeBtn(mode: GameMode, title: string, desc: string): string {
    return `
      <button class="mode-btn ${this.selectedMode === mode ? 'selected' : ''}" data-mode="${mode}">
        <div class="mode-btn-title">${title}</div>
        <div class="mode-btn-desc">${desc}</div>
      </button>
    `;
  }

  private diffBtn(diff: Difficulty, label: string): string {
    return `
      <button class="pill-btn ${this.selectedDifficulty === diff ? 'selected' : ''}" data-diff="${diff}">
        ${label}
      </button>
    `;
  }

  public launchSelectedMatch(): void {
    this.cb.onStartMatch({
      seed: Math.floor(Math.random() * 1e9) + 1,
      mode: this.selectedMode,
      difficulty: this.selectedDifficulty,
      teamKeys: [...this.selectedTeams] as [string, string],
      duos: [
        [...this.selectedDuos[0]] as [number, number],
        [...this.selectedDuos[1]] as [number, number],
      ],
      enableReplays: true,
      autoAdvanceBreaks: this.selectedMode === 'demo',
    });
  }
}
