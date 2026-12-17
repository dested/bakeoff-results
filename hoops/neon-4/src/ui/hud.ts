import type { GameState } from '../core/types';
import type { ProjectedPoint } from '../render/renderer';
import { getPlayerPortraitDataURL } from '../render/textures';

export interface HudCallbacks {
  onToggleMute: () => boolean;
  onPause: () => void;
}

export class HudController {
  private root: HTMLElement;
  private visible = false;
  private pureBroadcast = false;

  private sbHomeBar!: HTMLElement;
  private sbHomeCity!: HTMLElement;
  private sbHomeName!: HTMLElement;
  private sbHomeScore!: HTMLElement;
  private sbAwayBar!: HTMLElement;
  private sbAwayCity!: HTMLElement;
  private sbAwayName!: HTMLElement;
  private sbAwayScore!: HTMLElement;
  private sbQuarter!: HTMLElement;
  private sbClock!: HTMLElement;
  private sbShotClock!: HTMLElement;

  private shotFeedbackEl!: HTMLElement;
  private calloutEl!: HTMLElement;
  private calloutMainEl!: HTMLElement;
  private calloutSubEl!: HTMLElement;
  private shotMeterEl!: HTMLElement;
  private shotMeterSweetEl!: HTMLElement;
  private shotMeterFillEl!: HTMLElement;
  private shotMeterNeedleEl!: HTMLElement;

  private replayEl!: HTMLElement;
  private replayTitleEl!: HTMLElement;
  private replayHintEl!: HTMLElement;
  private playerHudRowEl!: HTMLElement;
  private controlsStripEl!: HTMLElement;
  private muteBtn!: HTMLButtonElement;
  private hudActionsEl!: HTMLElement;

  private cardEls: HTMLElement[] = [];
  private cardSig = '';

  constructor(root: HTMLElement, callbacks: HudCallbacks) {
    this.root = root;
    this.root.innerHTML = `
      <div class="scorebug-wrap">
        <div class="scorebug">
          <div class="sb-team home">
            <div class="sb-team-bar" id="sb-home-bar"></div>
            <div class="sb-team-info">
              <div class="sb-city" id="sb-home-city">METRO</div>
              <div class="sb-name" id="sb-home-name">VOLTS</div>
            </div>
            <div class="sb-score" id="sb-home-score">0</div>
          </div>
          <div class="sb-center">
            <div class="sb-quarter-row">
              <span class="sb-quarter" id="sb-quarter">Q1</span>
              <span class="sb-shotclock" id="sb-shotclock">24</span>
            </div>
            <div class="sb-clock" id="sb-clock">2:00</div>
          </div>
          <div class="sb-team away">
            <div class="sb-score" id="sb-away-score">0</div>
            <div class="sb-team-info">
              <div class="sb-city" id="sb-away-city">NEON</div>
              <div class="sb-name" id="sb-away-name">PHANTOMS</div>
            </div>
            <div class="sb-team-bar" id="sb-away-bar"></div>
          </div>
        </div>
        <div class="shot-feedback" id="shot-feedback"></div>
      </div>

      <div class="hud-actions" id="hud-actions">
        <button class="hud-btn" id="hud-mute-btn">SFX ON</button>
        <button class="hud-btn" id="hud-pause-btn">PAUSE</button>
      </div>

      <div class="callout-banner" id="callout-banner">
        <div class="callout-main" id="callout-main"></div>
        <div class="callout-sub" id="callout-sub"></div>
      </div>

      <div class="shot-meter" id="shot-meter">
        <div class="shot-meter-sweet" id="shot-meter-sweet"></div>
        <div class="shot-meter-fill" id="shot-meter-fill"></div>
        <div class="shot-meter-needle" id="shot-meter-needle"></div>
      </div>

      <div class="player-hud-row">
        <div class="team-cards" id="home-cards"></div>
        <div class="team-cards" id="away-cards"></div>
      </div>

      <div class="controls-strip" id="controls-strip"></div>

      <div class="replay-overlay" id="replay-overlay">
        <div class="replay-bar-top">
          <div class="replay-badge"><span class="replay-dot"></span>INSTANT REPLAY</div>
        </div>
        <div class="replay-bar-bot">
          <div class="replay-title" id="replay-title">RIMBREAKER SLAM</div>
          <div class="replay-hint" id="replay-hint">PRESS ANY BUTTON TO SKIP</div>
        </div>
      </div>
    `;

    this.sbHomeBar = root.querySelector('#sb-home-bar')!;
    this.sbHomeCity = root.querySelector('#sb-home-city')!;
    this.sbHomeName = root.querySelector('#sb-home-name')!;
    this.sbHomeScore = root.querySelector('#sb-home-score')!;
    this.sbAwayBar = root.querySelector('#sb-away-bar')!;
    this.sbAwayCity = root.querySelector('#sb-away-city')!;
    this.sbAwayName = root.querySelector('#sb-away-name')!;
    this.sbAwayScore = root.querySelector('#sb-away-score')!;
    this.sbQuarter = root.querySelector('#sb-quarter')!;
    this.sbClock = root.querySelector('#sb-clock')!;
    this.sbShotClock = root.querySelector('#sb-shotclock')!;

    this.shotFeedbackEl = root.querySelector('#shot-feedback')!;
    this.calloutEl = root.querySelector('#callout-banner')!;
    this.calloutMainEl = root.querySelector('#callout-main')!;
    this.calloutSubEl = root.querySelector('#callout-sub')!;
    this.shotMeterEl = root.querySelector('#shot-meter')!;
    this.shotMeterSweetEl = root.querySelector('#shot-meter-sweet')!;
    this.shotMeterFillEl = root.querySelector('#shot-meter-fill')!;
    this.shotMeterNeedleEl = root.querySelector('#shot-meter-needle')!;

    this.replayEl = root.querySelector('#replay-overlay')!;
    this.replayTitleEl = root.querySelector('#replay-title')!;
    this.replayHintEl = root.querySelector('#replay-hint')!;
    this.playerHudRowEl = root.querySelector('.player-hud-row')!;
    this.controlsStripEl = root.querySelector('#controls-strip')!;
    this.muteBtn = root.querySelector('#hud-mute-btn')!;
    this.hudActionsEl = root.querySelector('#hud-actions')!;

    this.muteBtn.addEventListener('click', () => {
      const muted = callbacks.onToggleMute();
      this.setMutedVisual(muted);
    });
    root.querySelector('#hud-pause-btn')!.addEventListener('click', () => {
      callbacks.onPause();
    });

    this.setVisible(false);
  }

  public setMutedVisual(muted: boolean): void {
    this.muteBtn.textContent = muted ? 'MUTED' : 'SFX ON';
  }

  public setVisible(visible: boolean, pureBroadcast = false): void {
    this.visible = visible;
    this.pureBroadcast = pureBroadcast;
    this.root.style.display = visible ? 'block' : 'none';
    this.hudActionsEl.style.display = pureBroadcast ? 'none' : 'flex';
    this.controlsStripEl.style.display = pureBroadcast ? 'none' : 'block';
  }

  private ensureCards(state: GameState): void {
    const sig = `${state.teams[0].key}-${state.teams[1].key}-${state.players.map((p) => p.profile.id).join(',')}-${state.mode}`;
    if (sig === this.cardSig) return;
    this.cardSig = sig;

    const homeWrap = this.root.querySelector('#home-cards')!;
    const awayWrap = this.root.querySelector('#away-cards')!;
    homeWrap.innerHTML = '';
    awayWrap.innerHTML = '';
    this.cardEls = [];

    state.players.forEach((p, idx) => {
      const team = state.teams[p.team];
      const portrait = getPlayerPortraitDataURL(p.profile, team);
      const card = document.createElement('div');
      card.className = 'p-card';
      card.innerHTML = `
        <div class="p-card-top">
          <img class="p-avatar" src="${portrait}" alt="${p.profile.nickname}" />
          <div class="p-meta">
            <div class="p-name-line">
              <span class="p-name">#${p.profile.number} ${p.profile.nickname}</span>
              <span class="p-pts" data-pts>0 PTS</span>
            </div>
            <div class="p-tag-line">
              <span class="p-badge cpu" data-badge>CPU</span>
              <span class="p-fire-tag" data-fire></span>
            </div>
          </div>
        </div>
        <div class="turbo-track"><div class="turbo-fill" data-turbo></div></div>
      `;
      if (p.team === 0) homeWrap.appendChild(card);
      else awayWrap.appendChild(card);
      this.cardEls[idx] = card;
    });

    // Update bottom controls cheat strip for interactive modes
    if (state.mode === '1p') {
      this.controlsStripEl.innerHTML =
        `<b>WASD/ARROWS</b> Move &nbsp;•&nbsp; <b>F / SPACE</b> Shoot / Dunk / Block &nbsp;•&nbsp; <b>G</b> Pass / Steal &nbsp;•&nbsp; <b>H</b> Alley-Oop / Shove &nbsp;•&nbsp; <b>SHIFT</b> Turbo`;
    } else if (state.mode === '2p_vs' || state.mode === '2p_coop') {
      this.controlsStripEl.innerHTML =
        `<b>P1:</b> WASD + F/G/H + LShift &nbsp;|&nbsp; <b>P2:</b> Arrows + , / . / / (or Num1-3) + RShift &nbsp;|&nbsp; <b>Gamepads Ready</b>`;
    } else {
      this.controlsStripEl.style.display = 'none';
    }
  }

  public update(
    state: GameState,
    projectWorld: (x: number, y: number, z: number) => ProjectedPoint
  ): void {
    if (!this.visible) return;
    this.ensureCards(state);

    // 1. Scorebug
    const t0 = state.teams[0];
    const t1 = state.teams[1];
    this.sbHomeBar.style.background = t0.primaryColor;
    this.sbHomeCity.textContent = t0.city;
    this.sbHomeName.textContent = t0.name;
    this.sbHomeName.style.color = t0.primaryColor;
    this.sbHomeScore.textContent = String(state.score[0]);

    this.sbAwayBar.style.background = t1.primaryColor;
    this.sbAwayCity.textContent = t1.city;
    this.sbAwayName.textContent = t1.name;
    this.sbAwayName.style.color = t1.primaryColor;
    this.sbAwayScore.textContent = String(state.score[1]);

    this.sbQuarter.textContent = state.quarter <= 4 ? `Q${state.quarter}` : `OT${state.quarter - 4}`;
    const mins = Math.floor(state.clock / 60);
    const secs = state.clock % 60;
    this.sbClock.textContent =
      state.clock < 10 && state.clock > 0
        ? state.clock.toFixed(1)
        : `${mins}:${String(Math.floor(secs)).padStart(2, '0')}`;

    const sc = state.shotClock;
    this.sbShotClock.textContent = sc < 5 ? sc.toFixed(1) : String(Math.ceil(sc)).padStart(2, '0');
    this.sbShotClock.classList.toggle('urgent', sc <= 5.0);

    // 2. Transparent Shot Feedback Pill!
    const fb = state.lastShotFeedback;
    if (fb && fb.timer > 0) {
      const icon = fb.made === true ? '✓' : fb.made === false ? '✕' : '●';
      const cls = fb.made === true ? 'good' : fb.made === false ? 'miss' : 'flight';
      this.shotFeedbackEl.className = `shot-feedback visible ${cls}`;
      this.shotFeedbackEl.textContent = `${icon} ${fb.reason} (${fb.chancePct}%)`;
    } else {
      this.shotFeedbackEl.className = 'shot-feedback';
    }

    // 3. Kinetic Center Callout Banner
    if (state.calloutTimer > 0 && state.calloutText && !state.replayActive) {
      this.calloutEl.className = 'callout-banner visible';
      this.calloutMainEl.textContent = state.calloutText;
      this.calloutMainEl.style.color = state.calloutColor || '#FFD800';
      this.calloutSubEl.textContent = state.calloutSub;
      this.calloutSubEl.style.display = state.calloutSub ? 'inline-block' : 'none';
    } else {
      this.calloutEl.className = 'callout-banner';
    }

    // 4. Floating Screen-Space Jump Shot Release Meter
    const shooter = state.players.find((p) => p.action === 'shoot_charge');
    if (shooter && !state.replayActive) {
      const pt = projectWorld(shooter.x, shooter.y + shooter.profile.appearance.height + 0.55, shooter.z);
      if (pt.visible) {
        this.shotMeterEl.classList.add('visible');
        this.shotMeterEl.style.left = `${pt.x + 42}px`;
        this.shotMeterEl.style.top = `${pt.y}px`;
        this.shotMeterSweetEl.style.bottom = `${shooter.shotSweetMin * 100}%`;
        this.shotMeterSweetEl.style.height = `${(shooter.shotSweetMax - shooter.shotSweetMin) * 100}%`;
        this.shotMeterFillEl.style.height = `${shooter.shotCharge * 100}%`;
        this.shotMeterNeedleEl.style.bottom = `calc(${shooter.shotCharge * 100}% - 2px)`;
      } else {
        this.shotMeterEl.classList.remove('visible');
      }
    } else {
      this.shotMeterEl.classList.remove('visible');
    }

    // 5. Player Cards (Turbo, Fire, Score, P1/P2 active indicator)
    for (let i = 0; i < 4; i++) {
      const p = state.players[i];
      const card = this.cardEls[i];
      if (!card) continue;

      card.classList.toggle('human-p1', p.isHuman && p.humanSlot === 0);
      card.classList.toggle('human-p2', p.isHuman && p.humanSlot === 1);
      card.classList.toggle('on-fire', p.onFire);

      const ptsEl = card.querySelector('[data-pts]')!;
      ptsEl.textContent = `${p.box.points} PTS`;

      const badgeEl = card.querySelector('[data-badge]')!;
      if (p.isHuman && p.humanSlot === 0) {
        badgeEl.className = 'p-badge p1';
        badgeEl.textContent = 'P1';
      } else if (p.isHuman && p.humanSlot === 1) {
        badgeEl.className = 'p-badge p2';
        badgeEl.textContent = 'P2';
      } else {
        badgeEl.className = 'p-badge cpu';
        badgeEl.textContent = 'CPU';
      }

      const fireEl = card.querySelector('[data-fire]')!;
      fireEl.textContent = p.onFire ? '🔥 ON FIRE!' : p.heatingUp ? '⚡ HEATING UP' : '';

      const turboEl = card.querySelector('[data-turbo]') as HTMLElement;
      turboEl.style.width = `${p.onFire ? 100 : Math.round(p.turbo)}%`;
    }

    // 6. Instant Replay Broadcast Overlay (hide bottom player cards cleanly so cinema bars shine!)
    if (state.phase === 'replay' && state.replayActive) {
      this.replayEl.classList.add('visible');
      this.replayTitleEl.textContent = state.replayDunkName || 'HIGHLIGHT DUNK';
      this.replayHintEl.style.display = this.pureBroadcast ? 'none' : 'block';
      this.playerHudRowEl.style.display = 'none';
      this.controlsStripEl.style.display = 'none';
    } else {
      this.replayEl.classList.remove('visible');
      this.playerHudRowEl.style.display = 'flex';
      this.controlsStripEl.style.display =
        this.pureBroadcast || state.mode === 'demo' || state.mode === 'film' ? 'none' : 'block';
    }
  }
}
