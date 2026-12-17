import { ENEMY_MAP } from './enemies';
import type { GameEngine } from './engine';
import { PATH_LENGTH } from './map';
import {
  ELEVATED_RANGE_MULT,
  getNextUpgrades,
  getTowerStats,
  SELL_REFUND_RATIO,
  TOWER_LIST,
  TOWER_MAP,
} from './towers';
import type { BranchKey, LeakRecord, TargetMode, TowerId, TowerInstance } from './types';
import { TOTAL_WAVES, WAVES } from './waves';

export interface UIActions {
  onSelectBuildTool: (id: TowerId | null) => void;
  onUpgradeTower: (uid: number, branch: BranchKey) => void;
  onSellTower: (uid: number) => void;
  onSetTargetMode: (uid: number, mode: TargetMode) => void;
  onPreviewRange: (range: number | null) => void;
  onSendWave: () => void;
  onTogglePause: () => void;
  onUndo: () => void;
  onSetSpeed: (speed: number) => void;
  onToggleMute: () => void;
  onRestart: () => void;
}

export class ConservatoryUI {
  private actions: UIActions;
  private elWave = document.getElementById('hud-wave')!;
  private elWaveTitle = document.getElementById('hud-wave-title')!;
  private elWaveSub = document.getElementById('hud-wave-sub')!;
  private elThreatPill = document.getElementById('hud-threat-pill')!;
  private elThreatText = document.getElementById('hud-threat-text')!;
  private elLives = document.getElementById('hud-lives')!;
  private elLivesChip = document.getElementById('hud-lives-chip')!;
  private elDew = document.getElementById('hud-dew')!;
  private elBtnWave = document.getElementById('btn-wave') as HTMLButtonElement;
  private elBtnWaveLabel = document.getElementById('btn-wave-label')!;
  private elBtnPause = document.getElementById('btn-pause') as HTMLButtonElement;
  private elBtnPauseLabel = document.getElementById('btn-pause-label')!;
  private elBtnUndo = document.getElementById('btn-undo') as HTMLButtonElement;
  private elUndoCount = document.getElementById('undo-count')!;
  private elBtnMute = document.getElementById('btn-mute') as HTMLButtonElement;
  private elBtnGuide = document.getElementById('btn-guide') as HTMLButtonElement;
  private elPauseBanner = document.getElementById('pause-banner')!;
  private elPalette = document.getElementById('tower-palette')!;
  private elInspector = document.getElementById('inspector-panel')!;
  private elLeakStack = document.getElementById('leak-toast-stack')!;
  private elEndModal = document.getElementById('end-modal')!;
  private elEndEyebrow = document.getElementById('end-eyebrow')!;
  private elEndTitle = document.getElementById('end-title')!;
  private elEndSummary = document.getElementById('end-summary')!;
  private elEndBody = document.getElementById('end-body')!;
  private elGuideModal = document.getElementById('guide-modal')!;

  private speedButtons: HTMLButtonElement[] = [];
  private paletteButtons = new Map<TowerId, HTMLButtonElement>();
  private lastInspectorKey = '';
  private lastLeakCount = 0;
  private endModalShown = false;

  constructor(actions: UIActions) {
    this.actions = actions;
    this.buildPalette();
    this.bindStaticControls();
  }

  private buildPalette(): void {
    this.elPalette.innerHTML = '';
    for (const def of TOWER_LIST) {
      const btn = document.createElement('button');
      btn.className = 'tower-card';
      btn.dataset.tower = def.id;
      btn.innerHTML = `
        <div class="tc-top">
          <div class="tc-title-wrap">
            <span class="tc-swatch" style="background:${def.color};color:${def.color}"></span>
            <span class="tc-name">${def.shortName}</span>
          </div>
          <span class="tc-cost">${def.cost}</span>
        </div>
        <div class="tc-role">${def.role}</div>
        <div class="tc-foot">
          <kbd>${def.hotkey}</kbd>
          <span class="tc-status tc-ready">Ready</span>
        </div>
      `;
      btn.addEventListener('click', () => {
        this.actions.onSelectBuildTool(def.id);
      });
      this.elPalette.appendChild(btn);
      this.paletteButtons.set(def.id, btn);
    }
  }

  private bindStaticControls(): void {
    this.elBtnWave.addEventListener('click', () => this.actions.onSendWave());
    this.elBtnPause.addEventListener('click', () => this.actions.onTogglePause());
    this.elBtnUndo.addEventListener('click', () => this.actions.onUndo());
    this.elBtnMute.addEventListener('click', () => this.actions.onToggleMute());

    this.speedButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.btn-speed'));
    for (const b of this.speedButtons) {
      b.addEventListener('click', () => {
        const spd = Number(b.dataset.speed ?? '1');
        this.actions.onSetSpeed(spd);
      });
    }

    this.elBtnGuide.addEventListener('click', () => this.toggleGuide(true));
    document.getElementById('btn-close-guide')!.addEventListener('click', () => this.toggleGuide(false));
    document.getElementById('btn-guide-restart')!.addEventListener('click', () => {
      this.toggleGuide(false);
      this.resetModals();
      this.actions.onRestart();
    });
    this.elGuideModal.addEventListener('click', (e) => {
      if (e.target === this.elGuideModal) this.toggleGuide(false);
    });
    document.getElementById('btn-restart')!.addEventListener('click', () => {
      this.resetModals();
      this.actions.onRestart();
    });
  }

  public toggleGuide(open?: boolean): void {
    const show = open ?? this.elGuideModal.classList.contains('hidden');
    this.elGuideModal.classList.toggle('hidden', !show);
  }

  public resetModals(): void {
    this.endModalShown = false;
    this.lastLeakCount = 0;
    this.lastInspectorKey = '';
    this.elEndModal.classList.add('hidden');
    this.elLeakStack.innerHTML = '';
  }

  public sync(
    engine: GameEngine,
    state: {
      paused: boolean;
      speed: number;
      muted: boolean;
      buildTool: TowerId | null;
      selectedTowerUid: number | null;
      filmMode: boolean;
    },
    forceInspector = false
  ): void {
    // 1. Top bar numbers & wave title
    this.elWave.textContent = `${engine.wave} / ${TOTAL_WAVES}`;
    const displayWaveIdx = engine.wave === 0 ? 0 : Math.min(TOTAL_WAVES - 1, engine.wave - 1);
    const wdef = WAVES[displayWaveIdx];
    if (engine.wave === 0) {
      this.elWaveTitle.textContent = 'Twilight Preparation';
      this.elWaveSub.textContent = `Next: Wave 1 — ${WAVES[0].title} (${WAVES[0].subtitle})`;
    } else if (engine.won) {
      this.elWaveTitle.textContent = 'Conservatory Saved!';
      this.elWaveSub.textContent = 'The Nocturne Orchid blooms through the night.';
    } else if (engine.lost) {
      this.elWaveTitle.textContent = `Breached on Wave ${engine.wave}`;
      this.elWaveSub.textContent = 'Review the Leak Autopsy to adjust your synergies.';
    } else {
      this.elWaveTitle.textContent = wdef.title;
      this.elWaveSub.textContent = wdef.subtitle;
    }

    this.elLives.textContent = String(engine.lives);
    this.elLivesChip.classList.toggle('low', engine.lives <= 6);
    this.elDew.textContent = String(engine.dew);

    // 2. About-to-leak threat alert pill
    const threatening = engine.enemies.filter((e) => e.dist / PATH_LENGTH > 0.78);
    if (threatening.length > 0 && !engine.lost) {
      threatening.sort((a, b) => b.dist - a.dist);
      const lead = threatening[0];
      const def = ENEMY_MAP[lead.type];
      const remSec = Math.max(1, Math.round((PATH_LENGTH - lead.dist) / Math.max(25, lead.baseSpeed)));
      this.elThreatText.textContent =
        threatening.length === 1
          ? `${def.name} nearing Orchid (~${remSec}s)`
          : `${threatening.length} pests nearing Orchid (${def.name} ~${remSec}s)`;
      this.elThreatPill.classList.remove('hidden');
    } else {
      this.elThreatPill.classList.add('hidden');
    }

    // 3. Controls state
    const canSend = engine.canStartNextWave();
    this.elBtnWave.disabled = !canSend;
    if (engine.wave === 0) {
      this.elBtnWaveLabel.textContent = '▶ Send Wave 1';
    } else if (engine.wave >= TOTAL_WAVES) {
      this.elBtnWaveLabel.textContent = engine.won ? '✿ Victory' : 'Final Wave';
    } else if (canSend && engine.waveActive) {
      this.elBtnWaveLabel.textContent = `⚡ Call W${engine.wave + 1} (+12)`;
    } else if (canSend) {
      const cd = Math.ceil(engine.interWaveTimer);
      this.elBtnWaveLabel.textContent = cd > 0 ? `▶ Wave ${engine.wave + 1} (${cd}s)` : `▶ Send Wave ${engine.wave + 1}`;
    } else {
      this.elBtnWaveLabel.textContent = `Wave ${engine.wave} Active`;
    }

    this.elBtnPauseLabel.textContent = state.paused ? '▶ Resume' : '⏸ Pause';
    this.elPauseBanner.classList.toggle('hidden', !state.paused || state.filmMode || engine.lost || engine.won);

    const canUndoNow = state.paused && engine.canUndo;
    this.elBtnUndo.disabled = !canUndoNow;
    this.elUndoCount.textContent = String(engine.undoCount);
    this.elUndoCount.classList.toggle('hidden', !canUndoNow);

    for (const b of this.speedButtons) {
      b.classList.toggle('active', Number(b.dataset.speed) === state.speed);
    }
    this.elBtnMute.innerHTML = state.muted
      ? `<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="#ff8e96" stroke-width="1.8" stroke-linecap="round"><path d="M3 8h3.5L11 4.2v11.6L6.5 12H3z" fill="#ff8e96" fill-opacity="0.25"/><path d="M14 7.5l4 5M18 7.5l-4 5"/></svg>`
      : `<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="#e8d49a" stroke-width="1.8" stroke-linecap="round"><path d="M3 8h3.5L11 4.2v11.6L6.5 12H3z" fill="#e8d49a" fill-opacity="0.3"/><path d="M14 7.2a4.2 4.2 0 0 1 0 5.6"/><path d="M16.4 5a7.2 7.2 0 0 1 0 10"/></svg>`;

    // 4. Tower Palette affordability & active highlight
    for (const def of TOWER_LIST) {
      const btn = this.paletteButtons.get(def.id)!;
      const affordable = engine.dew >= def.cost;
      btn.classList.toggle('active', state.buildTool === def.id);
      btn.classList.toggle('unaffordable', !affordable);
      const statusEl = btn.querySelector('.tc-status')!;
      if (affordable) {
        statusEl.className = 'tc-status tc-ready';
        statusEl.textContent = 'Ready';
      } else {
        statusEl.className = 'tc-status tc-need';
        statusEl.textContent = `Need +${def.cost - engine.dew}`;
      }
    }

    // 5. Leak Autopsy Toasts
    if (engine.leaks.length > this.lastLeakCount) {
      const newCount = engine.leaks.length - this.lastLeakCount;
      for (let i = Math.min(2, newCount) - 1; i >= 0; i--) {
        this.pushLeakToast(engine.leaks[i]);
      }
      this.lastLeakCount = engine.leaks.length;
    }

    // 6. Contextual Inspector (smart keyed diffing so buttons never flicker under cursor!)
    const selTower = state.selectedTowerUid ? engine.getTowerByUid(state.selectedTowerUid) ?? null : null;
    const inspectorKey = selTower
      ? `T:${selTower.uid}:${selTower.tier}:${selTower.branch}:${selTower.targetMode}:${selTower.kills}:${Math.floor(selTower.damageDealt / 50)}:${selTower.buffSources.length}:${selTower.jamTimer > 0}:${Math.floor(engine.dew / 5)}`
      : state.buildTool
      ? `B:${state.buildTool}:${Math.floor(engine.dew / 5)}`
      : `I:${engine.wave}:${engine.waveActive}:${engine.totalSynergies}:${engine.leaks.length}`;

    if (forceInspector || inspectorKey !== this.lastInspectorKey) {
      this.lastInspectorKey = inspectorKey;
      if (selTower) {
        this.renderTowerInspector(selTower, engine);
      } else if (state.buildTool) {
        this.renderBuildInspector(state.buildTool, engine);
      } else {
        this.renderWaveIntelInspector(engine);
      }
    }

    // 7. Endgame Debrief Modal (skip auto-popup only if filmMode hasn't won yet — actually nice on victory too!)
    if ((engine.won || engine.lost) && !this.endModalShown) {
      this.endModalShown = true;
      this.showEndModal(engine);
    }
  }

  private pushLeakToast(leak: LeakRecord): void {
    const toast = document.createElement('div');
    toast.className = 'leak-toast';
    toast.innerHTML = `
      <div class="leak-toast-title">⚠ ${leak.enemyName} Breached (-${leak.lifeCost} Petals)</div>
      <div class="leak-toast-reason">${leak.reason}</div>
      <div class="leak-toast-hint">Tip: ${leak.hint}</div>
    `;
    this.elLeakStack.prepend(toast);
    while (this.elLeakStack.children.length > 3) {
      this.elLeakStack.lastElementChild?.remove();
    }
    window.setTimeout(() => {
      toast.remove();
    }, 6200);
  }

  private renderTowerInspector(t: TowerInstance, engine: GameEngine): void {
    const def = TOWER_MAP[t.type];
    const stats = getTowerStats(t);
    const nextUps = getNextUpgrades(t);
    const refund = Math.floor(t.totalSpent * SELL_REFUND_RATIO);

    const badges: string[] = [`<span class="pill-tag">Tier ${t.tier}</span>`];
    if (t.elevated) badges.push(`<span class="pill-tag pill-gold">Sun-Plinth +15% Rng</span>`);
    if (t.buffSources.length > 0) {
      const pct = Math.round((t.buffRateMult - 1) * 100);
      badges.push(`<span class="pill-tag pill-gold">✦ Kiln +${pct}% Rate${t.buffHasEmber ? ' + Ember' : ''}</span>`);
    }
    if (t.jamTimer > 0) badges.push(`<span class="pill-tag pill-warn">Mildew Jammed (-35%)</span>`);

    const modes: { id: TargetMode; label: string }[] = [
      { id: 'first', label: 'First' },
      { id: 'strong', label: 'Strong' },
      { id: 'last', label: 'Last' },
      { id: 'marked', label: 'Marked' },
    ];

    this.elInspector.innerHTML = `
      <div class="insp-head">
        <div>
          <div class="insp-title">${stats.name}</div>
          <div class="insp-sub">${def.role}</div>
          <div class="badge-row">${badges.join('')}</div>
        </div>
        <button id="btn-sell-tower" class="btn btn-danger" title="Sell Tower [X]">
          Sell +${refund} <kbd>X</kbd>
        </button>
      </div>

      <div class="stat-grid">
        <div class="stat-box"><div class="k">DMG</div><div class="v">${Math.round(stats.damage)}</div></div>
        <div class="stat-box"><div class="k">RATE</div><div class="v">${stats.fireRate.toFixed(2)}/s</div></div>
        <div class="stat-box"><div class="k">RANGE</div><div class="v">${Math.round(stats.range)}</div></div>
        <div class="stat-box"><div class="k">KILLS</div><div class="v">${t.kills}</div></div>
      </div>

      <div class="target-row">
        <span class="label-tiny">TARGETING <kbd>T</kbd></span>
        <div class="target-pills">
          ${modes
            .map(
              (m) =>
                `<button class="target-btn ${t.targetMode === m.id ? 'active' : ''}" data-mode="${m.id}">${m.label}</button>`
            )
            .join('')}
        </div>
      </div>

      <div>
        <div class="section-header" style="margin-bottom:6px">
          <span>${nextUps.length === 2 ? 'CHOOSE SPECIALIZATION' : nextUps.length === 1 ? 'APEX EVOLUTION' : 'APEX MASTERED'}</span>
          <span class="hint-micro">Total Dmg: ${Math.round(t.damageDealt).toLocaleString()}</span>
        </div>
        <div class="upgrade-list" id="upgrade-btn-list">
          ${
            nextUps.length === 0
              ? `<div class="intel-card" style="font-size:11px;color:var(--gold)">✦ Peak Tier-3 specialization reached.</div>`
              : nextUps
                  .map((u, idx) => {
                    const affordable = engine.dew >= u.cost;
                    const hk = idx === 0 ? 'Q' : 'E';
                    const newRange = Math.round(u.range * (t.elevated ? ELEVATED_RANGE_MULT : 1) * t.buffRangeMult);
                    return `
                      <button class="upgrade-card" data-branch="${u.branch}" data-preview-range="${newRange}" ${
                        affordable ? '' : 'disabled'
                      }>
                        <div class="up-head">
                          <span class="up-name"><kbd>${hk}</kbd> ${u.name}</span>
                          <span class="up-cost">${affordable ? `${u.cost} Dew` : `Need +${u.cost - engine.dew}`}</span>
                        </div>
                        <div class="up-desc">${u.summary}</div>
                        <div class="up-syn">✦ ${u.synergyNote}</div>
                      </button>
                    `;
                  })
                  .join('')
          }
        </div>
      </div>
    `;

    this.elInspector.querySelector('#btn-sell-tower')?.addEventListener('click', () => {
      this.actions.onSellTower(t.uid);
    });
    this.elInspector.querySelectorAll<HTMLButtonElement>('.target-btn').forEach((b) => {
      b.addEventListener('click', () => {
        this.actions.onSetTargetMode(t.uid, b.dataset.mode as TargetMode);
      });
    });
    this.elInspector.querySelectorAll<HTMLButtonElement>('.upgrade-card').forEach((b) => {
      b.addEventListener('click', () => {
        this.actions.onPreviewRange(null);
        this.actions.onUpgradeTower(t.uid, b.dataset.branch as BranchKey);
      });
      b.addEventListener('mouseenter', () => {
        this.actions.onPreviewRange(Number(b.dataset.previewRange ?? '0'));
      });
      b.addEventListener('mouseleave', () => {
        this.actions.onPreviewRange(null);
      });
    });
  }

  private renderBuildInspector(id: TowerId, engine: GameEngine): void {
    const def = TOWER_MAP[id];
    const affordable = engine.dew >= def.cost;
    const brA = def.branches.a[0];
    const brB = def.branches.b[0];

    this.elInspector.innerHTML = `
      <div class="insp-head">
        <div>
          <div class="insp-title">${def.name}</div>
          <div class="insp-sub">${def.role}</div>
        </div>
        <span class="pill-tag ${affordable ? 'pill-gold' : 'pill-warn'}">${
          affordable ? `${def.cost} Dew` : `Need +${def.cost - engine.dew}`
        }</span>
      </div>

      <div class="intel-card" style="font-size:11px;line-height:1.38">
        <div>${def.description}</div>
        <div style="margin-top:6px;color:#ff9ba3"><strong>Weakness:</strong> ${def.weakness}</div>
        <div style="margin-top:5px;color:var(--cyan)"><strong>Synergies:</strong> ${def.synergies.join(' · ')}</div>
      </div>

      <div>
        <div class="section-header" style="margin-bottom:5px"><span>TIER-2 SPECIALIZATION PATHS</span></div>
        <div class="upgrade-list">
          <div class="intel-card">
            <div class="up-head"><span class="up-name">Path A: ${brA.name}</span><span class="up-cost">${brA.cost}</span></div>
            <div class="up-desc" style="margin-top:3px">${brA.summary}</div>
          </div>
          <div class="intel-card">
            <div class="up-head"><span class="up-name">Path B: ${brB.name}</span><span class="up-cost">${brB.cost}</span></div>
            <div class="up-desc" style="margin-top:3px">${brB.summary}</div>
          </div>
        </div>
      </div>

      <div style="font-size:10.5px;color:var(--text-dim);text-align:center">
        Click any brass pedestal to build · Right-click or <kbd>Esc</kbd> to cancel
      </div>
    `;
  }

  private renderWaveIntelInspector(engine: GameEngine): void {
    const nextWaveNum = engine.waveActive ? engine.wave : Math.min(TOTAL_WAVES, engine.wave + 1);
    const wdef = WAVES[Math.max(0, nextWaveNum - 1)];

    // Aggregate enemy counts in wave
    const counts = new Map<string, number>();
    for (const g of wdef.groups) {
      counts.set(g.enemy, (counts.get(g.enemy) ?? 0) + g.count);
    }

    const enemyRows = Array.from(counts.entries())
      .map(([eid, cnt]) => {
        const def = ENEMY_MAP[eid as keyof typeof ENEMY_MAP];
        return `
          <div class="enemy-row">
            <span class="enemy-dot" style="background:${def.primaryColor}"></span>
            <div class="enemy-info">
              <div class="enemy-line">
                <span>${cnt}× ${def.name}</span>
                <span class="pill-tag ${def.boss ? 'pill-gold' : ''}">${def.tag}</span>
              </div>
              <div class="enemy-hint">${def.counterHint}</div>
            </div>
          </div>
        `;
      })
      .join('');

    const rc = engine.reactionCounts;
    const recentLeaks = engine.leaks.slice(0, 3);

    this.elInspector.innerHTML = `
      <div>
        <div class="section-header" style="margin-bottom:5px">
          <span>${engine.waveActive ? `ACTIVE WAVE ${wdef.wave}` : `UPCOMING WAVE ${wdef.wave}`}</span>
          <span class="hint-micro">+${wdef.clearBonus} Dew Clear</span>
        </div>
        <div class="intel-card">${enemyRows}</div>
      </div>

      <div>
        <div class="section-header" style="margin-bottom:5px">
          <span>SYNERGY REACTIONS</span>
          <span class="hint-micro">Total: ${engine.totalSynergies}</span>
        </div>
        <div class="synergy-grid">
          <div class="syn-pill"><span class="c-amber">Ignite</span><strong>${rc.ignite ?? 0}</strong></div>
          <div class="syn-pill"><span class="c-cyan">Surge</span><strong>${rc.surge ?? 0}</strong></div>
          <div class="syn-pill"><span class="c-ice">Shatter</span><strong>${rc.shatter ?? 0}</strong></div>
          <div class="syn-pill"><span class="c-green">Bloom</span><strong>${rc.bloom ?? 0}</strong></div>
          <div class="syn-pill"><span class="c-coral">Shred</span><strong>${rc.shred ?? 0}</strong></div>
          <div class="syn-pill"><span class="c-gold">Snare</span><strong>${rc.snare ?? 0}</strong></div>
        </div>
      </div>

      ${
        recentLeaks.length > 0
          ? `
        <div>
          <div class="section-header" style="margin-bottom:4px">
            <span style="color:#ff9ba3">RECENT LEAK AUTOPSY</span>
          </div>
          ${recentLeaks
            .map(
              (l) => `
            <div class="leak-log-item">
              <strong>W${l.wave} ${l.enemyName}</strong> — ${l.reason}
              <div style="color:#f3d69b;margin-top:2px">${l.hint}</div>
            </div>
          `
            )
            .join('')}
        </div>
      `
          : `
        <div class="intel-card" style="font-size:10.5px;color:var(--text-muted);line-height:1.38">
          <strong style="color:var(--gold)">Conservatory Tip:</strong> Place Glass Needle on the East Overlook Plinth to skewer the North Sluice, and combine Mist + Voltaic or Sundew + Kiln at bends. Click any tower to inspect or upgrade.
        </div>
      `
      }
    `;
  }

  private showEndModal(engine: GameEngine): void {
    this.elEndModal.classList.remove('hidden');
    if (engine.won) {
      this.elEndEyebrow.textContent = 'GLASSHOUSE VICTORY · WAVE 30 CLEARED';
      this.elEndTitle.textContent = 'The Nocturne Orchid Endures';
      this.elEndSummary.textContent = `You weathered all 30 waves with ${engine.lives} / ${engine.maxLives} Petals remaining, ${engine.totalKills.toLocaleString()} pests repelled, and ${engine.totalSynergies.toLocaleString()} cross-tower synergy reactions.`;
    } else {
      this.elEndEyebrow.textContent = `CONSERVATORY BREACHED · WAVE ${engine.wave} OF 30`;
      this.elEndTitle.textContent = 'The Orchid Has Wilted';
      this.elEndSummary.textContent = `Your defenses fell on Wave ${engine.wave} (${WAVES[engine.wave - 1]?.title ?? ''}). Inspect the Leak Autopsy below to see exactly what broke through and how to counter it.`;
    }

    // Aggregate tower damage by tower type + top individual towers
    const topTowers = [...engine.towers]
      .sort((a, b) => b.damageDealt - a.damageDealt)
      .slice(0, 6);

    const leakMap = new Map<string, { count: number; sample: LeakRecord }>();
    for (const l of engine.leaks) {
      const prev = leakMap.get(l.enemyName);
      if (prev) prev.count++;
      else leakMap.set(l.enemyName, { count: 1, sample: l });
    }
    const topLeaks = Array.from(leakMap.values()).sort((a, b) => b.count - a.count).slice(0, 4);

    this.elEndBody.innerHTML = `
      <div class="debrief-grid">
        <div class="guide-box">
          <h3>Top Performing Towers</h3>
          <table class="debrief-table">
            <thead><tr><th>Tower</th><th>Kills</th><th>Damage</th></tr></thead>
            <tbody>
              ${
                topTowers.length === 0
                  ? '<tr><td colspan="3">No towers built</td></tr>'
                  : topTowers
                      .map((t) => {
                        const st = getTowerStats(t);
                        return `<tr><td>${st.name} (T${t.tier})</td><td>${t.kills}</td><td>${Math.round(t.damageDealt).toLocaleString()}</td></tr>`;
                      })
                      .join('')
              }
            </tbody>
          </table>
        </div>

        <div class="guide-box">
          <h3>${topLeaks.length > 0 ? 'Leak Autopsy (Why They Leaked)' : 'Flawless Defense!'}</h3>
          ${
            topLeaks.length === 0
              ? '<div style="font-size:12px;color:var(--emerald)">Zero petals lost across all 30 waves!</div>'
              : topLeaks
                  .map(
                    ({ count, sample }) => `
              <div class="leak-log-item" style="margin-top:6px">
                <strong>${count}× ${sample.enemyName}</strong> (W${sample.wave}: ${sample.reason})
                <div style="color:#f3d69b;margin-top:2px">${sample.hint}</div>
              </div>
            `
                  )
                  .join('')
          }
        </div>
      </div>
    `;
  }
}
