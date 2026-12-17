import { BASE_SPECIES } from './species';
import type { PresetName, SimTelemetry, ToolName } from './types';

export interface UICallbacks {
  onToolSelect: (tool: ToolName) => void;
  onSeedSpeciesSelect: (sp: number) => void;
  onPresetSelect: (preset: PresetName) => void;
  onToggleSound: () => void;
  onReseed: () => void;
}

export class HudUI {
  private root: HTMLElement;
  private metaAgents: HTMLElement;
  private metaFps: HTMLElement;
  private seedBar: HTMLElement;
  private drawer: HTMLElement;
  private btnEcology: HTMLElement;
  private iconSoundOn: HTMLElement;
  private iconSoundOff: HTMLElement;
  private toolButtons: NodeListOf<HTMLButtonElement>;
  private seedChips: NodeListOf<HTMLButtonElement>;
  private presetButtons: NodeListOf<HTMLButtonElement>;

  private idleTimer: number | null = null;
  private drawerOpen = false;
  private hudHidden = false;
  private filmMode: boolean;

  constructor(cb: UICallbacks, filmMode: boolean) {
    this.filmMode = filmMode;
    this.root = document.getElementById('hud-root')!;
    this.metaAgents = document.getElementById('meta-agents')!;
    this.metaFps = document.getElementById('meta-fps')!;
    this.seedBar = document.getElementById('seed-bar')!;
    this.drawer = document.getElementById('ecology-drawer')!;
    this.btnEcology = document.getElementById('btn-ecology')!;
    this.iconSoundOn = document.getElementById('icon-sound-on')!;
    this.iconSoundOff = document.getElementById('icon-sound-off')!;
    this.toolButtons = document.querySelectorAll<HTMLButtonElement>('.tool-btn');
    this.seedChips = document.querySelectorAll<HTMLButtonElement>('.seed-chip');
    this.presetButtons = document.querySelectorAll<HTMLButtonElement>('.preset-btn');

    if (filmMode) return;

    // Populate species cards inside ecology drawer
    const cardsHost = document.getElementById('species-cards')!;
    cardsHost.innerHTML = '';
    for (const sp of BASE_SPECIES) {
      const card = document.createElement('button');
      card.className = 'sp-card';
      card.title = `Click to seed ${sp.name}`;
      card.innerHTML = `
        <span class="sp-dot" style="--c:${sp.hex}"></span>
        <div>
          <div class="sp-name">${sp.name} <span style="opacity:0.55;font-weight:400">· ${sp.archetype}</span></div>
          <div class="sp-desc">${sp.description}</div>
        </div>
      `;
      card.addEventListener('click', () => {
        cb.onSeedSpeciesSelect(sp.id);
        cb.onToolSelect('seed');
        this.setDrawerOpen(false);
        this.wake();
      });
      cardsHost.appendChild(card);
    }

    this.toolButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const tool = btn.dataset.tool as ToolName;
        cb.onToolSelect(tool);
        this.wake();
      });
    });

    this.seedChips.forEach((chip) => {
      chip.addEventListener('click', () => {
        const sp = parseInt(chip.dataset.seed || '4', 10);
        cb.onSeedSpeciesSelect(sp);
        this.wake();
      });
    });

    this.presetButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = btn.dataset.preset as PresetName;
        cb.onPresetSelect(preset);
        this.wake();
      });
    });

    this.btnEcology.addEventListener('click', () => {
      this.toggleDrawer();
      this.wake();
    });

    document.getElementById('btn-sound')!.addEventListener('click', () => {
      cb.onToggleSound();
      this.wake();
    });

    document.getElementById('btn-reseed')!.addEventListener('click', () => {
      cb.onReseed();
      this.wake();
    });

    this.wake();
  }

  setTool(tool: ToolName): void {
    if (this.filmMode) return;
    this.toolButtons.forEach((b) => b.classList.toggle('active', b.dataset.tool === tool));
    this.seedBar.classList.toggle('hidden', tool !== 'seed' || this.drawerOpen);
  }

  setSeedSpecies(sp: number): void {
    if (this.filmMode) return;
    this.seedChips.forEach((c) => c.classList.toggle('active', parseInt(c.dataset.seed || '4', 10) === sp));
  }

  setPreset(preset: PresetName): void {
    if (this.filmMode) return;
    this.presetButtons.forEach((b) => b.classList.toggle('active', b.dataset.preset === preset));
  }

  setMuted(muted: boolean): void {
    if (this.filmMode) return;
    this.iconSoundOn.classList.toggle('hidden', muted);
    this.iconSoundOff.classList.toggle('hidden', !muted);
  }

  setDrawerOpen(open: boolean): void {
    if (this.filmMode) return;
    this.drawerOpen = open;
    this.drawer.classList.toggle('hidden', !open);
    this.btnEcology.classList.toggle('active', open);
    if (open) {
      this.seedBar.classList.add('hidden');
    } else {
      const seedActive = document.querySelector('.tool-btn[data-tool="seed"]')?.classList.contains('active');
      this.seedBar.classList.toggle('hidden', !seedActive);
    }
  }

  toggleDrawer(): void {
    this.setDrawerOpen(!this.drawerOpen);
  }

  toggleHidden(): void {
    if (this.filmMode) return;
    this.hudHidden = !this.hudHidden;
    document.documentElement.classList.toggle('hud-hidden', this.hudHidden);
  }

  wake(): void {
    if (this.filmMode) return;
    this.root.classList.remove('idle');
    if (this.idleTimer !== null) window.clearTimeout(this.idleTimer);
    this.idleTimer = window.setTimeout(() => {
      if (!this.drawerOpen) {
        this.root.classList.add('idle');
      }
    }, 4500);
  }

  updateStats(t: SimTelemetry): void {
    if (this.filmMode) return;
    const m = t.agents >= 1_000_000 ? `${(t.agents / 1_000_000).toFixed(2)}M` : `${Math.round(t.agents / 1000)}k`;
    this.metaAgents.textContent = m;
    this.metaFps.textContent = `${Math.round(t.fps)} fps`;
  }
}
