import type { GameEngine } from '../game/engine';

// The Parent Screen is the ONLY place in the entire app with words/numbers,
// gated behind a continuous 2-second hold on the subtle corner lock + an adult math check.
export class ParentOverlay {
  private backdrop: HTMLElement;
  private engine: GameEngine;
  private autoCloseTimer: number | null = null;
  private mode: 'closed' | 'gate' | 'settings' = 'closed';
  private gateA: number = 4;
  private gateB: number = 3;

  constructor(backdrop: HTMLElement, engine: GameEngine) {
    this.backdrop = backdrop;
    this.engine = engine;

    this.backdrop.addEventListener('click', (e) => {
      if (e.target === this.backdrop) {
        this.close();
      }
    });
  }

  public openGate(): void {
    if (this.mode !== 'closed') return;
    this.mode = 'gate';
    this.engine.parentModalOpen = true;
    this.gateA = 3 + Math.floor(Math.random() * 5);
    this.gateB = 2 + Math.floor(Math.random() * 5);
    this.renderGate();
    this.backdrop.classList.add('open');
    this.backdrop.setAttribute('aria-hidden', 'false');
    this.resetAutoClose(10000);
  }

  public close(): void {
    this.mode = 'closed';
    this.engine.parentModalOpen = false;
    this.backdrop.classList.remove('open');
    this.backdrop.setAttribute('aria-hidden', 'true');
    this.backdrop.innerHTML = '';
    if (this.autoCloseTimer !== null) {
      window.clearTimeout(this.autoCloseTimer);
      this.autoCloseTimer = null;
    }
  }

  private resetAutoClose(ms: number): void {
    if (this.autoCloseTimer !== null) {
      window.clearTimeout(this.autoCloseTimer);
    }
    this.autoCloseTimer = window.setTimeout(() => {
      if (this.mode === 'gate') {
        this.close();
      }
    }, ms);
  }

  private renderGate(): void {
    const answer = this.gateA + this.gateB;
    const opts = new Set<number>([answer]);
    while (opts.size < 4) {
      const candidate = Math.max(2, answer + Math.floor(Math.random() * 7) - 3);
      opts.add(candidate);
    }
    const shuffled = Array.from(opts).sort((a, b) => a - b);

    this.backdrop.innerHTML = `
      <div class="parent-card" role="dialog" aria-label="Grown-ups gate">
        <h2>For Grown-Ups</h2>
        <p>Tap the right answer to open parent settings, or tap outside to go back to play.</p>
        <p style="font-size:22px;font-weight:700;color:#4b2d68;text-align:center;margin:14px 0;">
          ${this.gateA} + ${this.gateB} = ?
        </p>
        <div class="gate-options">
          ${shuffled
            .map(
              (n) =>
                `<button class="parent-btn" data-ans="${n}" type="button">${n}</button>`
            )
            .join('')}
        </div>
        <div class="parent-footer">
          <button class="parent-btn" id="parent-cancel" type="button">Back to Game</button>
        </div>
      </div>
    `;

    this.backdrop.querySelector('#parent-cancel')?.addEventListener('click', () => this.close());
    this.backdrop.querySelectorAll('[data-ans]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = parseInt((btn as HTMLElement).dataset.ans || '0', 10);
        if (val === answer) {
          this.mode = 'settings';
          if (this.autoCloseTimer !== null) {
            window.clearTimeout(this.autoCloseTimer);
            this.autoCloseTimer = null;
          }
          this.renderSettings();
        } else {
          this.close();
        }
      });
    });
  }

  private renderSettings(): void {
    const s = this.engine.persisted.settings;
    const st = this.engine.persisted.stats;

    const minOpts = [
      { v: 5, label: '5 min' },
      { v: 10, label: '10 min' },
      { v: 15, label: '15 min' },
      { v: 20, label: '20 min' },
      { v: 0, label: 'Stay Sunny' },
    ];

    this.backdrop.innerHTML = `
      <div class="parent-card" role="dialog" aria-label="Parent settings">
        <h2>Parent Corner</h2>
        <p>Gentle controls for bedtime wind-down and volume. Everything here stays hidden from little hands.</p>

        <div class="parent-row">
          <span class="parent-label">Dinner / Bedtime Wind-Down</span>
          <div class="parent-pills">
            ${minOpts
              .map(
                (o) =>
                  `<button class="parent-btn ${s.sessionMinutes === o.v ? 'active' : ''}" data-mins="${o.v}" type="button">${o.label}</button>`
              )
              .join('')}
          </div>
        </div>

        <div class="parent-row">
          <span class="parent-label">Right Now</span>
          <div class="parent-pills">
            <button class="parent-btn calm" id="btn-bedtime-now" type="button">Start Bedtime Lullaby Now</button>
            <button class="parent-btn" id="btn-morning-now" type="button">Wake Up to Morning</button>
          </div>
        </div>

        <div class="parent-row">
          <span class="parent-label">Sound Volume</span>
          <div class="parent-pills">
            ${(['quiet', 'normal', 'loud'] as const)
              .map(
                (v) =>
                  `<button class="parent-btn ${s.volume === v ? 'active' : ''}" data-vol="${v}" type="button">${v[0].toUpperCase() + v.slice(1)}</button>`
              )
              .join('')}
          </div>
        </div>

        <div class="parent-row">
          <span class="parent-label">Silly Fart Noises</span>
          <div class="parent-pills">
            <button class="parent-btn ${s.fartLevel === 'full' ? 'active' : ''}" data-fart="full" type="button">Full Silliness</button>
            <button class="parent-btn ${s.fartLevel === 'gentle' ? 'active' : ''}" data-fart="gentle" type="button">Softer Toots</button>
          </div>
        </div>

        <div class="parent-row">
          <span class="parent-label">Play Journal</span>
          <div class="parent-stats">
            <div class="parent-stat"><strong>${st.bubblesPopped}</strong><span>Bubbles Popped</span></div>
            <div class="parent-stat"><strong>${st.tootsGiggled}</strong><span>Silly Toots</span></div>
            <div class="parent-stat"><strong>${st.rainbowsPainted}</strong><span>Rainbows Drawn</span></div>
            <div class="parent-stat"><strong>${st.treatsFed}</strong><span>Treats Fed</span></div>
            <div class="parent-stat"><strong>${st.crittersHatched}</strong><span>Eggs Hatched</span></div>
            <div class="parent-stat"><strong>${this.engine.persisted.favourites.length}</strong><span>Saved Looks</span></div>
          </div>
        </div>

        <div class="parent-footer">
          <button class="parent-btn danger" id="btn-reset" type="button">Reset Saved Looks</button>
          <button class="parent-btn primary" id="btn-close" type="button">Back to Game</button>
        </div>
      </div>
    `;

    this.backdrop.querySelectorAll('[data-mins]').forEach((el) => {
      el.addEventListener('click', () => {
        const mins = parseInt((el as HTMLElement).dataset.mins || '15', 10);
        this.engine.updateSettings({ sessionMinutes: mins });
        this.renderSettings();
      });
    });

    this.backdrop.querySelectorAll('[data-vol]').forEach((el) => {
      el.addEventListener('click', () => {
        const vol = (el as HTMLElement).dataset.vol as 'quiet' | 'normal' | 'loud';
        this.engine.updateSettings({ volume: vol });
        this.renderSettings();
      });
    });

    this.backdrop.querySelectorAll('[data-fart]').forEach((el) => {
      el.addEventListener('click', () => {
        const fart = (el as HTMLElement).dataset.fart as 'full' | 'gentle';
        this.engine.updateSettings({ fartLevel: fart });
        this.renderSettings();
      });
    });

    this.backdrop.querySelector('#btn-bedtime-now')?.addEventListener('click', () => {
      this.engine.triggerBedtimeNow();
      this.close();
    });

    this.backdrop.querySelector('#btn-morning-now')?.addEventListener('click', () => {
      this.engine.wakeNewMorning();
      this.close();
    });

    let confirmReset = false;
    this.backdrop.querySelector('#btn-reset')?.addEventListener('click', (e) => {
      const btn = e.currentTarget as HTMLButtonElement;
      if (!confirmReset) {
        confirmReset = true;
        btn.textContent = 'Tap Again to Reset';
      } else {
        this.engine.resetAllProgress();
        this.renderSettings();
      }
    });

    this.backdrop.querySelector('#btn-close')?.addEventListener('click', () => this.close());
  }
}
