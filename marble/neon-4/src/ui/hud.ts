/**
 * Wordless, tactile ceramic-and-brass minimal HUD.
 * Zero tutorial text, zero menus, zero remote fonts, sub-second instant restart.
 */

const BEST_SCORE_KEY = 'cadence_marble_best_v1';

export class Hud {
  private root: HTMLDivElement;
  private scoreEl: HTMLDivElement;
  private bestEl: HTMLDivElement;
  private streakRow: HTMLDivElement;
  private streakDots: HTMLSpanElement[] = [];
  private muteBtn: HTMLButtonElement;
  private steerCueEl: HTMLDivElement;
  private restartOverlay: HTMLDivElement;
  private finalScoreEl: HTMLDivElement;
  private finalBestEl: HTMLDivElement;
  private bestCrownEl: HTMLSpanElement;

  private lastScore = -1;
  private lastStreak = -1;
  private bestScore = 0;
  private cueHidden = false;
  private filmMode: boolean;

  constructor(
    filmMode: boolean,
    onRestart: () => void,
    onToggleMute: () => boolean,
  ) {
    this.filmMode = filmMode;
    this.bestScore = this.loadBest();

    this.root = document.createElement('div');
    this.root.className = 'hud-root';

    // Top bar: Score + Streak pips + Best crown
    const topCenter = document.createElement('div');
    topCenter.className = 'hud-top';

    this.scoreEl = document.createElement('div');
    this.scoreEl.className = 'hud-score';
    this.scoreEl.textContent = '0';

    this.streakRow = document.createElement('div');
    this.streakRow.className = 'hud-streak';
    for (let i = 0; i < 8; i++) {
      const dot = document.createElement('span');
      dot.className = 'hud-pip';
      this.streakDots.push(dot);
      this.streakRow.appendChild(dot);
    }

    this.bestEl = document.createElement('div');
    this.bestEl.className = 'hud-best';
    this.bestEl.innerHTML = `${CROWN_SVG}<span class="hud-best-num">${this.bestScore}</span>`;
    if (this.bestScore <= 0 || filmMode) {
      this.bestEl.style.opacity = '0';
    }

    topCenter.appendChild(this.scoreEl);
    topCenter.appendChild(this.streakRow);
    topCenter.appendChild(this.bestEl);

    // Top-right audio button (wordless SVG)
    this.muteBtn = document.createElement('button');
    this.muteBtn.className = 'hud-mute';
    this.muteBtn.setAttribute('aria-label', 'Sound');
    this.muteBtn.innerHTML = SOUND_ON_SVG;
    if (filmMode) {
      this.muteBtn.style.display = 'none';
    }
    this.muteBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      const muted = onToggleMute();
      this.updateAudioIcon(muted, true);
    });

    // Subtle wordless lateral slide cue (vanishes on very first mouse/touch/key input; never shown in film mode)
    this.steerCueEl = document.createElement('div');
    this.steerCueEl.className = 'hud-steer-cue';
    this.steerCueEl.innerHTML = STEER_CUE_SVG;
    if (filmMode) {
      this.steerCueEl.style.display = 'none';
      this.cueHidden = true;
    }

    // Minimal wordless Restart Emblem (air-light, zero heavy wall, tap anywhere restarts in <60ms!)
    this.restartOverlay = document.createElement('div');
    this.restartOverlay.className = 'hud-restart hidden';

    const card = document.createElement('div');
    card.className = 'hud-restart-card';

    this.finalScoreEl = document.createElement('div');
    this.finalScoreEl.className = 'hud-final-score';
    this.finalScoreEl.textContent = '0';

    const bestRow = document.createElement('div');
    bestRow.className = 'hud-final-best';
    this.bestCrownEl = document.createElement('span');
    this.bestCrownEl.className = 'hud-crown-wrap';
    this.bestCrownEl.innerHTML = CROWN_SVG;
    this.finalBestEl = document.createElement('span');
    this.finalBestEl.textContent = '0';
    bestRow.appendChild(this.bestCrownEl);
    bestRow.appendChild(this.finalBestEl);

    const replayBtn = document.createElement('button');
    replayBtn.className = 'hud-replay-btn';
    replayBtn.setAttribute('aria-label', 'Play again');
    replayBtn.innerHTML = REPLAY_SVG;
    replayBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      onRestart();
    });

    card.appendChild(this.finalScoreEl);
    card.appendChild(bestRow);
    card.appendChild(replayBtn);
    this.restartOverlay.appendChild(card);

    this.restartOverlay.addEventListener('pointerdown', () => {
      onRestart();
    });

    this.root.appendChild(topCenter);
    this.root.appendChild(this.muteBtn);
    this.root.appendChild(this.steerCueEl);
    this.root.appendChild(this.restartOverlay);
    document.body.appendChild(this.root);
  }

  private loadBest(): number {
    try {
      const raw = localStorage.getItem(BEST_SCORE_KEY);
      const n = raw ? parseInt(raw, 10) : 0;
      return Number.isFinite(n) && n > 0 ? n : 0;
    } catch {
      return 0;
    }
  }

  private saveBest(score: number): void {
    try {
      localStorage.setItem(BEST_SCORE_KEY, String(score));
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }

  getBestScore(): number {
    return this.bestScore;
  }

  hideSteerCue(): void {
    if (this.cueHidden) return;
    this.cueHidden = true;
    this.steerCueEl.classList.add('fade-out');
  }

  updateAudioIcon(muted: boolean, running: boolean): void {
    if (this.filmMode) return;
    const showMuted = muted || !running;
    this.muteBtn.innerHTML = showMuted ? SOUND_OFF_SVG : SOUND_ON_SVG;
    this.muteBtn.classList.toggle('is-muted', showMuted);
  }

  updateLive(score: number, streak: number, isDead: boolean): void {
    if (score !== this.lastScore) {
      this.lastScore = score;
      this.scoreEl.textContent = String(score);
      this.scoreEl.classList.remove('pop');
      // Micro pop on score gain
      void this.scoreEl.offsetWidth;
      this.scoreEl.classList.add('pop');

      if (!this.filmMode && score > this.bestScore) {
        this.bestScore = score;
        this.saveBest(score);
        const bestNum = this.bestEl.querySelector('.hud-best-num');
        if (bestNum) bestNum.textContent = String(this.bestScore);
        this.bestEl.style.opacity = '0.88';
      }
    }

    if (streak !== this.lastStreak) {
      this.lastStreak = streak;
      const lit = Math.min(streak, this.streakDots.length);
      for (let i = 0; i < this.streakDots.length; i++) {
        this.streakDots[i].classList.toggle('lit', i < lit);
      }
      this.streakRow.style.opacity = lit > 0 ? '1' : '0';
    }

    if (isDead && !this.filmMode) {
      if (this.restartOverlay.classList.contains('hidden')) {
        const newRecord = score > 0 && score >= this.bestScore;
        this.finalScoreEl.textContent = String(score);
        this.finalBestEl.textContent = String(this.bestScore);
        this.bestCrownEl.classList.toggle('new-record', newRecord);
        this.restartOverlay.classList.remove('hidden');
      }
    } else {
      if (!this.restartOverlay.classList.contains('hidden')) {
        this.restartOverlay.classList.add('hidden');
      }
    }
  }
}

const CROWN_SVG = `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M3 18h18v2H3v-2zm0-2L5 7l4.5 4L12 5l2.5 6L19 7l2 9H3z"/></svg>`;

const SOUND_ON_SVG = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" stroke="none"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`;

const SOUND_OFF_SVG = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" stroke="none"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`;

const REPLAY_SVG = `<svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><polyline points="3 3 3 8 8 8"/></svg>`;

const STEER_CUE_SVG = `<svg viewBox="0 0 140 34" width="140" height="34" fill="none" aria-hidden="true">
  <path d="M18 17 Q70 27 122 17" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity="0.55" stroke-dasharray="4 5"/>
  <path d="M24 12 L15 17 L24 22" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity="0.65"/>
  <path d="M116 12 L125 17 L116 22" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity="0.65"/>
  <circle class="cue-orb" cx="70" cy="20" r="6" fill="currentColor"/>
</svg>`;
