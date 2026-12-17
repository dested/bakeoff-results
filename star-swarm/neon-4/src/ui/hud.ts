import { HANDCRAFTED_MAPS } from '../sim/maps';
import { AIKind, FACTIONS } from '../sim/types';
import { SwarmEngine } from '../sim/engine';

export interface MatchConfig {
  mode: 'handcrafted' | 'seeded';
  mapId: string;
  seed: number;
  numSides: number;
  difficulty: AIKind;
  spectate: boolean;
}

export interface HudCallbacks {
  onStartMatch: (cfg: MatchConfig) => void;
  onRestart: () => void;
  onNextMap: () => void;
  onSetFraction: (frac: number) => void;
  onToggleMute: () => boolean;
  onTogglePause: () => boolean;
}

export class HudController {
  private readonly root: HTMLElement;
  private readonly callbacks: HudCallbacks;
  private config: MatchConfig;

  private topBar: HTMLElement;
  private mapChip: HTMLButtonElement;
  private balanceBar: HTMLElement;
  private statsChip: HTMLElement;
  private drawer: HTMLElement;
  private bottomDock: HTMLElement;
  private hintPill: HTMLElement;
  private victoryVeil: HTMLElement;
  private muteBtn: HTMLButtonElement;
  private pauseBtn: HTMLButtonElement;
  private fracBtns: HTMLButtonElement[] = [];

  private drawerOpen = false;
  private hiddenForFilm = false;

  constructor(root: HTMLElement, initialConfig: MatchConfig, callbacks: HudCallbacks) {
    this.root = root;
    this.config = { ...initialConfig };
    this.callbacks = callbacks;

    this.root.innerHTML = '';

    // 1. Top minimal whisper-quiet bar
    this.topBar = document.createElement('header');
    this.topBar.className = 'hud-top';

    this.mapChip = document.createElement('button');
    this.mapChip.className = 'glass-chip map-chip';
    this.mapChip.addEventListener('click', () => this.toggleDrawer());

    const centerWrap = document.createElement('div');
    centerWrap.className = 'balance-wrap';
    this.balanceBar = document.createElement('div');
    this.balanceBar.className = 'balance-bar';
    centerWrap.appendChild(this.balanceBar);

    const rightControls = document.createElement('div');
    rightControls.className = 'top-actions';

    this.statsChip = document.createElement('div');
    this.statsChip.className = 'stats-subtle';

    this.pauseBtn = document.createElement('button');
    this.pauseBtn.className = 'icon-btn';
    this.pauseBtn.title = 'Pause (Space)';
    this.pauseBtn.innerHTML = '❚❚';
    this.pauseBtn.addEventListener('click', () => {
      const paused = this.callbacks.onTogglePause();
      this.setPaused(paused);
    });

    const restartBtn = document.createElement('button');
    restartBtn.className = 'icon-btn';
    restartBtn.title = 'Restart (R)';
    restartBtn.innerHTML = '↻';
    restartBtn.addEventListener('click', () => this.callbacks.onRestart());

    this.muteBtn = document.createElement('button');
    this.muteBtn.className = 'icon-btn';
    this.muteBtn.title = 'Sound (M)';
    this.muteBtn.innerHTML = '♪';
    this.muteBtn.addEventListener('click', () => {
      const muted = this.callbacks.onToggleMute();
      this.setMuted(muted);
    });

    rightControls.append(this.statsChip, this.pauseBtn, restartBtn, this.muteBtn);
    this.topBar.append(this.mapChip, centerWrap, rightControls);

    // 2. Unobtrusive collapsible match setup drawer
    this.drawer = document.createElement('aside');
    this.drawer.className = 'setup-drawer hidden';
    this.buildDrawerContent();

    // 3. Bottom whisper-quiet send-fraction selector + subtle first-turn hint
    this.bottomDock = document.createElement('div');
    this.bottomDock.className = 'hud-bottom';

    this.hintPill = document.createElement('div');
    this.hintPill.className = 'hint-pill';
    this.hintPill.textContent = 'Drag from a golden star · pull past target for more';

    const fracBar = document.createElement('div');
    fracBar.className = 'frac-bar';
    for (const pct of [25, 50, 75, 100]) {
      const b = document.createElement('button');
      b.className = 'frac-btn' + (pct === 50 ? ' active' : '');
      b.dataset.frac = String(pct / 100);
      b.textContent = `${pct}%`;
      b.addEventListener('click', () => {
        this.callbacks.onSetFraction(pct / 100);
      });
      this.fracBtns.push(b);
      fracBar.appendChild(b);
    }
    this.bottomDock.append(this.hintPill, fracBar);

    // 4. Serene Victory / Defeat Veil
    this.victoryVeil = document.createElement('div');
    this.victoryVeil.className = 'victory-veil hidden';

    this.root.append(this.topBar, this.drawer, this.bottomDock, this.victoryVeil);
    this.refreshChipLabel();
  }

  setFilmMode(enabled: boolean): void {
    this.hiddenForFilm = enabled;
    this.root.style.display = enabled ? 'none' : '';
  }

  setPaused(paused: boolean): void {
    this.pauseBtn.innerHTML = paused ? '▶' : '❚❚';
    this.pauseBtn.classList.toggle('active', paused);
  }

  setMuted(muted: boolean): void {
    this.muteBtn.classList.toggle('muted', muted);
    this.muteBtn.innerHTML = muted ? '✕' : '♪';
  }

  setFractionHighlight(frac: number): void {
    for (const b of this.fracBtns) {
      const v = Number(b.dataset.frac);
      b.classList.toggle('active', Math.abs(v - frac) < 0.04);
    }
  }

  hideHint(): void {
    this.hintPill.classList.add('fade-out');
  }

  showHint(text: string): void {
    this.hintPill.textContent = text;
    this.hintPill.classList.remove('fade-out');
  }

  setConfig(cfg: MatchConfig): void {
    this.config = { ...cfg };
    this.refreshChipLabel();
    this.buildDrawerContent();
    this.hideVictory();
  }

  private refreshChipLabel(): void {
    const mapName =
      this.config.mode === 'handcrafted'
        ? HANDCRAFTED_MAPS.find((m) => m.id === this.config.mapId)?.name || 'Map'
        : `Seed ${this.config.seed}`;
    const diffLabel =
      this.config.difficulty.charAt(0).toUpperCase() + this.config.difficulty.slice(1);
    const modeTag = this.config.spectate ? `Watch ${this.config.numSides}×${diffLabel}` : `${this.config.numSides}P · ${diffLabel}`;
    this.mapChip.innerHTML = `<span class="brand">LYRA</span><span class="sep">·</span><span class="meta">${mapName}</span><span class="sep">·</span><span class="meta-dim">${modeTag}</span><span class="chev">▾</span>`;
  }

  toggleDrawer(force?: boolean): void {
    this.drawerOpen = force !== undefined ? force : !this.drawerOpen;
    this.drawer.classList.toggle('hidden', !this.drawerOpen);
  }

  private buildDrawerContent(): void {
    const d = this.drawer;
    d.innerHTML = '';

    // Section 1: Handcrafted Signature Maps
    const secMaps = document.createElement('div');
    secMaps.className = 'drawer-sec';
    secMaps.innerHTML = '<div class="sec-title">Constellations</div>';
    const mapGrid = document.createElement('div');
    mapGrid.className = 'map-grid';

    for (const m of HANDCRAFTED_MAPS) {
      const btn = document.createElement('button');
      const selected = this.config.mode === 'handcrafted' && this.config.mapId === m.id;
      btn.className = 'map-card' + (selected ? ' active' : '');
      const sidesTag = m.minSides === m.maxSides ? `${m.minSides}P` : `${m.minSides}–${m.maxSides}P`;
      btn.innerHTML = `<div class="mc-head"><span>${m.name}</span><span class="mc-sides">${sidesTag}</span></div><div class="mc-sub">${m.subtitle}</div>`;
      btn.addEventListener('click', () => {
        const sides = Math.max(m.minSides, Math.min(m.maxSides, this.config.numSides));
        this.config = { ...this.config, mode: 'handcrafted', mapId: m.id, numSides: sides };
        this.toggleDrawer(false);
        this.callbacks.onStartMatch(this.config);
      });
      mapGrid.appendChild(btn);
    }
    secMaps.appendChild(mapGrid);

    // Section 2: Seeded Fair Generator (2-6 Sides)
    const secSeed = document.createElement('div');
    secSeed.className = 'drawer-sec';
    secSeed.innerHTML = '<div class="sec-title">Procedural Seeded Map</div>';
    const seedRow = document.createElement('div');
    seedRow.className = 'seed-row';

    const seedInput = document.createElement('input');
    seedInput.type = 'number';
    seedInput.className = 'seed-input';
    seedInput.value = String(this.config.seed);

    const randBtn = document.createElement('button');
    randBtn.className = 'pill-btn';
    randBtn.textContent = 'New Seed';
    randBtn.addEventListener('click', () => {
      const nextSeed = Math.floor(1000 + Math.random() * 89999);
      seedInput.value = String(nextSeed);
      this.config = { ...this.config, mode: 'seeded', seed: nextSeed };
      this.toggleDrawer(false);
      this.callbacks.onStartMatch(this.config);
    });

    const playSeedBtn = document.createElement('button');
    playSeedBtn.className = 'pill-btn primary';
    playSeedBtn.textContent = 'Launch';
    playSeedBtn.addEventListener('click', () => {
      const val = Number(seedInput.value) || 42;
      this.config = { ...this.config, mode: 'seeded', seed: val };
      this.toggleDrawer(false);
      this.callbacks.onStartMatch(this.config);
    });
    seedRow.append(seedInput, randBtn, playSeedBtn);
    secSeed.appendChild(seedRow);

    // Section 3: Sides (2..6) + AI Level (Easy / Medium / Hard) + Watch Mode
    const secOpts = document.createElement('div');
    secOpts.className = 'drawer-sec two-col';

    const sidesWrap = document.createElement('div');
    sidesWrap.innerHTML = '<div class="sec-title">Sides</div>';
    const sidesRow = document.createElement('div');
    sidesRow.className = 'seg-row';
    for (const n of [2, 3, 4, 5, 6]) {
      const b = document.createElement('button');
      b.className = 'seg-btn' + (this.config.numSides === n ? ' active' : '');
      b.textContent = String(n);
      b.addEventListener('click', () => {
        let mode = this.config.mode;
        let mapId = this.config.mapId;
        if (mode === 'handcrafted') {
          const meta = HANDCRAFTED_MAPS.find((m) => m.id === mapId);
          if (!meta || n < meta.minSides || n > meta.maxSides) {
            mode = 'seeded';
          }
        }
        this.config = { ...this.config, mode, mapId, numSides: n };
        this.toggleDrawer(false);
        this.callbacks.onStartMatch(this.config);
      });
      sidesRow.appendChild(b);
    }
    sidesWrap.appendChild(sidesRow);

    const diffWrap = document.createElement('div');
    diffWrap.innerHTML = '<div class="sec-title">Opponent</div>';
    const diffRow = document.createElement('div');
    diffRow.className = 'seg-row';
    for (const lvl of ['easy', 'medium', 'hard'] as AIKind[]) {
      const b = document.createElement('button');
      b.className = 'seg-btn' + (this.config.difficulty === lvl ? ' active' : '');
      b.textContent = lvl.charAt(0).toUpperCase() + lvl.slice(1);
      b.addEventListener('click', () => {
        this.config = { ...this.config, difficulty: lvl };
        this.toggleDrawer(false);
        this.callbacks.onStartMatch(this.config);
      });
      diffRow.appendChild(b);
    }
    diffWrap.appendChild(diffRow);
    secOpts.append(sidesWrap, diffWrap);

    // Subtle footer toggle: Play as Sol vs Watch AI Match
    const foot = document.createElement('div');
    foot.className = 'drawer-foot';
    const modeBtn = document.createElement('button');
    modeBtn.className = 'text-btn';
    modeBtn.textContent = this.config.spectate ? 'Switch to Play (Sol)' : 'Watch AI Skirmish';
    modeBtn.addEventListener('click', () => {
      this.config = { ...this.config, spectate: !this.config.spectate };
      this.toggleDrawer(false);
      this.callbacks.onStartMatch(this.config);
    });
    const closeBtn = document.createElement('button');
    closeBtn.className = 'text-btn';
    closeBtn.textContent = 'Close';
    closeBtn.addEventListener('click', () => this.toggleDrawer(false));
    foot.append(modeBtn, closeBtn);

    d.append(secMaps, secSeed, secOpts, foot);
  }

  updateLive(engine: SwarmEngine): void {
    if (this.hiddenForFilm) return;

    // Update thin glowing galaxy balance bar
    let total = 0;
    for (let s = 0; s < engine.numSides; s++) total += engine.sideUnits[s];
    if (total <= 0) total = 1;

    if (this.balanceBar.children.length !== engine.numSides) {
      this.balanceBar.innerHTML = '';
      for (let s = 0; s < engine.numSides; s++) {
        const seg = document.createElement('div');
        seg.className = 'bal-seg';
        seg.style.background = FACTIONS[s].hex;
        seg.style.boxShadow = `0 0 8px ${FACTIONS[s].glowHex}`;
        this.balanceBar.appendChild(seg);
      }
    }
    for (let s = 0; s < engine.numSides; s++) {
      const seg = this.balanceBar.children[s] as HTMLElement;
      seg.style.width = `${(engine.sideUnits[s] / total) * 100}%`;
    }

    // Whisper-subtle live swarm count + clock
    const mins = Math.floor(engine.time / 60);
    const secs = Math.floor(engine.time % 60);
    const clock = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
    this.statsChip.textContent = `${engine.activeCount.toLocaleString()} motes · ${clock}`;
  }

  showVictory(engine: SwarmEngine, humanSide: number): void {
    if (this.hiddenForFilm) return;
    const winPal = FACTIONS[engine.winner] || FACTIONS[0];
    const isHumanWin = humanSide >= 0 && engine.winner === humanSide;
    const title =
      humanSide < 0
        ? `${winPal.name} Ascendant`
        : isHumanWin
          ? `${winPal.name} Ascendant`
          : `${winPal.name} Prevailed`;

    const mins = Math.floor(engine.time / 60);
    const secs = Math.floor(engine.time % 60);
    const dur = `${mins}:${secs < 10 ? '0' : ''}${secs}`;

    this.victoryVeil.innerHTML = `
      <div class="victory-card" style="--accent: ${winPal.hex}">
        <div class="vc-eyebrow">${engine.map.name}</div>
        <h2 class="vc-title">${title}</h2>
        <div class="vc-meta">${dur} · ${engine.totalOrders} orders</div>
        <div class="vc-actions">
          <button class="pill-btn primary" id="vc-again">Play Again</button>
          <button class="pill-btn" id="vc-next">Next Constellation</button>
        </div>
      </div>
    `;
    this.victoryVeil.classList.remove('hidden');

    this.victoryVeil.querySelector('#vc-again')?.addEventListener('click', () => {
      this.hideVictory();
      this.callbacks.onRestart();
    });
    this.victoryVeil.querySelector('#vc-next')?.addEventListener('click', () => {
      this.hideVictory();
      this.callbacks.onNextMap();
    });
  }

  hideVictory(): void {
    this.victoryVeil.classList.add('hidden');
  }
}
