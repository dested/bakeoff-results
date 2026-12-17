import { SoundEngine } from '../audio/soundEngine';
import { clamp, dist, lerp, PRNG } from '../prng';
import {
  clearPersistedData,
  createDefaultPersistedData,
  loadPersistedData,
  PersistedData,
  savePersistedData,
} from '../storage';
import type {
  ActivePointer,
  ActiveSpell,
  Bubble,
  CauldronState,
  CloudProp,
  CoatColorId,
  Critter,
  CritterKind,
  FartStyle,
  FlowerProp,
  FlyingTreat,
  IdleHint,
  IngredientId,
  LayoutMetrics,
  ManeColorId,
  MysteryEgg,
  ParentSettings,
  Particle,
  RainbowRibbon,
  SalonCategory,
  SavedFavourite,
  SceneId,
  SpellEffectId,
  ToadstoolProp,
  TouchRipple,
  TreatId,
  UIHitZone,
  Unicorn,
  UnicornOutfit,
} from '../types';
import {
  CAPE_LIST,
  COAT_LIST,
  GLASSES_LIST,
  HAT_LIST,
  HORN_LIST,
  INGREDIENT_COLORS,
  INGREDIENT_LIST,
  MANE_LIST,
  PATTERN_LIST,
  RAINBOW_BANDS,
  TREAT_LIST,
  WING_LIST,
} from './palettes';

const CRITTER_ORDER: CritterKind[] = [
  'dragon',
  'cloudcat',
  'frogprince',
  'duckling',
  'narwhal',
  'bunny',
  'jellycorn',
  'babyPega',
];

const DEFAULT_OUTFITS: Record<Unicorn['archetype'], UnicornOutfit> = {
  buttercup: {
    coat: 'cream',
    mane: 'rainbow',
    pattern: 'stars',
    horn: 'classic',
    hat: 'none',
    glasses: 'none',
    wings: 'none',
    cape: 'none',
  },
  berry: {
    coat: 'cottonpink',
    mane: 'berry',
    pattern: 'hearts',
    horn: 'candycane',
    hat: 'bow',
    glasses: 'none',
    wings: 'none',
    cape: 'none',
  },
  sky: {
    coat: 'sky',
    mane: 'ocean',
    pattern: 'galaxy',
    horn: 'crystal',
    hat: 'tiara',
    glasses: 'none',
    wings: 'pegasus',
    cape: 'starry',
  },
  mochi: {
    coat: 'butter',
    mane: 'cotton',
    pattern: 'dots',
    horn: 'icecream',
    hat: 'ducky',
    glasses: 'none',
    wings: 'fairy',
    cape: 'tutu',
  },
};

export class GameEngine {
  public rng: PRNG;
  public sound: SoundEngine;
  public persisted: PersistedData;
  public persistEnabled: boolean = true;

  public layout: LayoutMetrics;
  public scene: SceneId = 'meadow';
  public sceneTransition: number = 0; // 0..1 visual pop-in

  public simTime: number = 0;
  public dayProgress: number = 0.05; // 0 = bright morning, 0.72 = sunset, 1.0 = bedtime twilight
  public isBedtime: boolean = false;
  public allTuckedIn: boolean = false;
  public bedPillowAlpha: number = 0;

  public sunCoolTimer: number = 0;
  public sunBounce: number = 0;
  public cameraShake: number = 0;
  public crownPickupAvailable: boolean = true;
  public crownBobPhase: number = 0;

  public unicorns: Unicorn[] = [];
  public selectedSalonUnicornId: number = 0;
  public salonCategory: SalonCategory = 'hat';
  public treatPage: number = 0; // 0 or 1 to show 5 huge treats at a time, or all fit nicely!

  public critters: Critter[] = [];
  public eggs: MysteryEgg[] = [];
  public bubbles: Bubble[] = [];
  public rainbows: RainbowRibbon[] = [];
  public flyingTreats: FlyingTreat[] = [];
  public particles: Particle[] = [];
  public clouds: CloudProp[] = [];
  public toadstools: ToadstoolProp[] = [];
  public flowers: FlowerProp[] = [];
  public ripples: TouchRipple[] = [];

  public cauldron: CauldronState;
  public activeSpell: ActiveSpell = { kind: 'none', timer: 0, duration: 1 };

  public pointers: Map<number, ActivePointer> = new Map();
  public uiZones: UIHitZone[] = [];
  public buttonBounce: Map<string, number> = new Map();

  // Parent hold corner state (adult gate)
  public parentHoldProgress: number = 0; // 0..1 over 2.0s continuous hold
  public parentHoldPointerId: number | null = null;
  public onOpenParentGate: (() => void) | null = null;
  public parentModalOpen: boolean = false;

  // Idle helper
  public lastInputTime: number = 0;
  public idleHint: IdleHint = { active: false, x: 400, y: 300, icon: 'crown', pulse: 0 };

  // Genuine reaction telemetry (used by monkey fuzzer & parent stats)
  public reactionCount: number = 0;
  public lastReactionSimTime: number = 0;

  // Concert wave
  public concertFlash: number = 0;
  public concertBeatPhase: number = 0;

  private nextId: number = 1;
  private saveDebounce: number = 0;
  private autoBubbleTimer: number = 2.0;

  constructor(width: number, height: number, sound: SoundEngine, skipStorage: boolean = false) {
    this.rng = new PRNG(20260505);
    this.sound = sound;
    this.persistEnabled = !skipStorage;
    this.persisted = skipStorage ? createDefaultPersistedData() : loadPersistedData();
    this.sound.applySettings(this.persisted.settings);

    this.layout = this.computeLayout(width, height);

    this.cauldron = {
      ingredients: [],
      bubblePhase: 0,
      swirlColor: '#b48cff',
      eruptTimer: 0,
      splashAmount: 0,
    };

    this.initWorld();
  }

  public computeLayout(width: number, height: number): LayoutMetrics {
    const w = Math.max(320, width);
    const h = Math.max(320, height);
    const isPortrait = h > w * 1.05;
    const isCompact = Math.min(w, h) < 560;
    const dockHeight = isCompact ? (isPortrait ? 86 : 74) : 96;
    const groundY = isPortrait ? h * 0.66 : h * 0.72;
    const buttonScale = isCompact ? 0.8 : Math.min(1.18, Math.max(0.85, Math.min(w / 1180, h / 820)));
    return {
      width: w,
      height: h,
      isPortrait,
      isCompact,
      groundY,
      dockHeight,
      safeTop: isCompact ? 16 : 22,
      safeBottom: dockHeight + (isCompact ? 10 : 14),
      buttonScale,
    };
  }

  public resize(width: number, height: number): void {
    const oldW = this.layout.width;
    const oldGround = this.layout.groundY;
    this.layout = this.computeLayout(width, height);
    const sx = this.layout.width / Math.max(1, oldW);

    for (const u of this.unicorns) {
      u.x = clamp(u.x * sx, 70, this.layout.width - 70);
      if (u.action === 'idle' || u.action === 'walk' || u.action === 'tucked') {
        u.y = this.layout.groundY - 12;
      } else {
        u.y = clamp((u.y / Math.max(1, oldGround)) * this.layout.groundY, 80, this.layout.groundY);
      }
      u.targetX = clamp(u.targetX * sx, 70, this.layout.width - 70);
      u.targetY = this.layout.groundY - 12;
    }

    for (const c of this.critters) {
      c.x = clamp(c.x * sx, 50, this.layout.width - 50);
      c.y = clamp(c.y, 90, this.layout.groundY + 12);
    }

    const eggXNorms = this.layout.isPortrait ? [0.22, 0.5, 0.78] : [0.23, 0.43, 0.63];
    const eggYOffsets = [-128, -158, -128];
    this.eggs.forEach((e, idx) => {
      e.x = this.layout.width * eggXNorms[idx % 3];
      e.y = this.layout.groundY + eggYOffsets[idx % 3];
    });

    this.rebuildUIZones();
  }

  private initWorld(): void {
    const { width, groundY } = this.layout;
    const defs: Array<{
      archetype: Unicorn['archetype'];
      xNorm: number;
      scale: number;
      pitch: number;
      fart: FartStyle;
    }> = [
      { archetype: 'buttercup', xNorm: 0.36, scale: 1.0, pitch: 1.08, fart: 'squeaker' },
      { archetype: 'berry', xNorm: 0.64, scale: 0.98, pitch: 0.92, fart: 'raspberry' },
      { archetype: 'sky', xNorm: 0.22, scale: 0.96, pitch: 1.02, fart: 'bubbly' },
      { archetype: 'mochi', xNorm: 0.78, scale: 0.76, pitch: 1.28, fart: 'rapid' },
    ];

    this.unicorns = defs.map((d, idx) => {
      const savedOutfit = this.persisted.outfits[d.archetype];
      const outfit: UnicornOutfit = savedOutfit
        ? { ...DEFAULT_OUTFITS[d.archetype], ...savedOutfit }
        : { ...DEFAULT_OUTFITS[d.archetype] };
      const unlocked =
        idx < 2 || this.persisted.unlockedUnicorns.includes(d.archetype);
      const x = width * d.xNorm;
      return {
        id: idx,
        archetype: d.archetype,
        unlocked,
        x,
        y: groundY - 12,
        vx: 0,
        vy: 0,
        targetX: x,
        targetY: groundY - 12,
        facing: idx % 2 === 0 ? 1 : -1,
        scale: d.scale,
        baseScale: d.scale,
        squashX: 1,
        squashY: 1,
        rotation: 0,
        angularVel: 0,
        outfit,
        emotion: 'happy',
        emotionTimer: 0,
        action: 'idle',
        actionTimer: 0,
        beanCount: 0,
        pendingFartTimer: 0,
        pendingFartStyle: d.fart,
        mudLevel: 0,
        foamLevel: 0,
        sparkleCleanTimer: 0,
        balloonScale: 1,
        bouncyTimer: 0,
        trappedBubbleId: null,
        slideRainbowId: null,
        slideT: 0,
        blinkTimer: 1.4 + idx * 0.7,
        blinkOpen: 1,
        walkPhase: idx * 1.2,
        breathPhase: idx * 1.5,
        maneWave: idx * 0.9,
        lookX: width * 0.5,
        lookY: groundY * 0.6,
        tongueOut: 0,
        cheekPuff: 0,
        earSteam: 0,
        tuckedIn: false,
        snoreTimer: 0,
        pitchVoice: d.pitch,
        favoriteFart: d.fart,
      };
    });

    // If Buttercup already has a hat saved from a previous session, she's already crowned!
    this.crownPickupAvailable = this.unicorns[0].outfit.hat === 'none';

    // Restore hatched critters from previous sessions (better the second time!)
    this.critters = [];
    for (const kind of this.persisted.hatchedCritters.slice(0, 8)) {
      this.spawnCritter(kind, this.rng.range(width * 0.16, width * 0.84), groundY - 6, false);
    }

    // Fluffy sky clouds (6 clouds — double as Concert Xylophone clouds!)
    this.clouds = [];
    for (let i = 0; i < 6; i++) {
      this.clouds.push({
        id: i,
        x: (i + 0.5) / 6,
        y: 0.15 + (i % 2) * 0.085,
        scale: 0.86 + (i % 3) * 0.13,
        speed: 0.004 + (i % 3) * 0.0022,
        puff: 0,
        blush: 0,
        sneezeTimer: 0,
        faceMood: 'happy',
        noteIndex: i,
      });
    }

    // Bouncy Meadow Toadstools (also Concert Drum-Mushrooms — safely outside the pond!)
    this.toadstools = [
      { id: 0, xNorm: 0.12, scale: 1.0, hue: 345, inflate: 0, bounceVel: 0, frogPeek: 0, noteIndex: 0 },
      { id: 1, xNorm: 0.26, scale: 0.84, hue: 280, inflate: 0, bounceVel: 0, frogPeek: 0, noteIndex: 2 },
      { id: 2, xNorm: 0.62, scale: 0.96, hue: 22, inflate: 0, bounceVel: 0, frogPeek: 0, noteIndex: 4 },
    ];

    // Swaying meadow flowers
    this.flowers = [];
    for (let i = 0; i < 16; i++) {
      this.flowers.push({
        xNorm: 0.05 + (i / 15) * 0.9,
        yOffset: this.rng.range(-6, 28),
        scale: this.rng.range(0.75, 1.25),
        hue: (i * 47 + 320) % 360,
        swayPhase: i * 0.8,
        bloom: 1,
        spin: 0,
      });
    }

    // Castle Mystery Eggs (3 eggs waiting on cloud cushions!)
    this.eggs = [0, 1, 2].map((i) => this.createMysteryEgg(i));

    // Start with a few joyful floating soap bubbles in the sky
    for (let i = 0; i < 5; i++) {
      this.spawnBubble(
        this.rng.range(width * 0.15, width * 0.85),
        this.rng.range(this.layout.height * 0.22, this.layout.groundY - 80),
        this.rng.range(28, 48),
        'soap'
      );
    }

    this.rebuildUIZones();
  }

  private createMysteryEgg(slot: number): MysteryEgg {
    const { width, groundY, isPortrait } = this.layout;
    const xNorms = isPortrait ? [0.22, 0.5, 0.78] : [0.23, 0.43, 0.63];
    const yOffsets = [-128, -158, -128];
    const unhatched = CRITTER_ORDER.filter(
      (k) => !this.critters.some((c) => c.kind === k)
    );
    const kind =
      unhatched.length > 0
        ? unhatched[slot % unhatched.length]
        : CRITTER_ORDER[this.rng.int(0, CRITTER_ORDER.length - 1)];
    return {
      id: this.nextId++,
      x: width * xNorms[slot % 3],
      y: groundY + yOffsets[slot % 3],
      taps: 0,
      wobble: 0,
      wobbleVel: 0,
      hue: [332, 196, 46][slot % 3] + this.rng.range(-10, 10),
      pattern: slot % 3,
      critterKind: kind,
      hatched: false,
      respawnTimer: 0,
    };
  }

  private recordReaction(amount: number = 1): void {
    this.reactionCount += amount;
    this.lastReactionSimTime = this.simTime;
  }

  private scheduleSave(): void {
    if (!this.persistEnabled) return;
    this.saveDebounce = 0.6;
  }

  public flushSave(): void {
    if (!this.persistEnabled) return;
    for (const u of this.unicorns) {
      this.persisted.outfits[u.archetype] = { ...u.outfit };
    }
    this.persisted.unlockedUnicorns = this.unicorns
      .filter((u) => u.unlocked)
      .map((u) => u.archetype);
    this.persisted.hatchedCritters = Array.from(
      new Set(this.critters.map((c) => c.kind))
    ).slice(0, 8);
    savePersistedData(this.persisted);
    this.saveDebounce = 0;
  }

  public updateSettings(patch: Partial<ParentSettings>): void {
    this.persisted.settings = { ...this.persisted.settings, ...patch };
    this.sound.applySettings(this.persisted.settings);
    this.flushSave();
  }

  public triggerBedtimeNow(): void {
    this.dayProgress = 0.94;
    this.isBedtime = true;
    this.allTuckedIn = false;
    this.scene = 'meadow';
    this.sceneTransition = 1;
    this.sound.playYawn();
    for (const u of this.getActiveUnicorns()) {
      u.emotion = 'sleepy';
      u.emotionTimer = 99;
      u.tuckedIn = false;
    }
    this.rebuildUIZones();
  }

  public wakeNewMorning(): void {
    this.dayProgress = 0.04;
    this.isBedtime = false;
    this.allTuckedIn = false;
    this.bedPillowAlpha = 0;
    this.sound.playFanfare();
    for (const u of this.getActiveUnicorns()) {
      u.tuckedIn = false;
      u.action = 'jump';
      u.vy = -420;
      u.emotion = 'happy';
      u.emotionTimer = 2.0;
      this.burstParticles(u.x, u.y - 40, 'sparkle', 10);
    }
    this.rebuildUIZones();
  }

  public resetAllProgress(): void {
    this.persisted = clearPersistedData();
    this.sound.applySettings(this.persisted.settings);
    this.dayProgress = 0.05;
    this.isBedtime = false;
    this.allTuckedIn = false;
    this.initWorld();
  }

  public getActiveUnicorns(): Unicorn[] {
    return this.unicorns.filter((u) => u.unlocked);
  }

  public getSunPos(): { x: number; y: number; r: number } {
    const { width, height } = this.layout;
    // Gentle arc from upper-left to upper-right as day progresses
    const arcT = clamp(this.dayProgress, 0, 1);
    const x = lerp(width * 0.15, width * 0.82, arcT * 0.72);
    const y = height * (0.14 + Math.sin(arcT * Math.PI) * -0.03 + (arcT > 0.75 ? (arcT - 0.75) * 0.14 : 0));
    const r = this.layout.isCompact ? 34 : 46;
    return { x, y, r };
  }

  public getPondBounds(): { x: number; y: number; rx: number; ry: number } {
    const { width, groundY, isPortrait } = this.layout;
    return {
      x: isPortrait ? width * 0.76 : width * 0.81,
      y: groundY + 32,
      rx: isPortrait ? width * 0.2 : width * 0.145,
      ry: isPortrait ? 38 : 44,
    };
  }

  public getCauldronPos(): { x: number; y: number; r: number } {
    const { width, groundY, isPortrait } = this.layout;
    return {
      x: isPortrait ? width * 0.5 : width * 0.8,
      y: isPortrait ? groundY - 4 : groundY - 24,
      r: this.layout.isCompact ? 54 : 68,
    };
  }

  public getBedPos(): { x: number; y: number; rx: number; ry: number } {
    const { width, groundY } = this.layout;
    return {
      x: width * 0.5,
      y: groundY + 12,
      rx: Math.min(260, width * 0.34),
      ry: 56,
    };
  }

  // Build exact, generous UI hitboxes shared between input and renderer
  public rebuildUIZones(): void {
    const zones: UIHitZone[] = [];
    const { width, height, dockHeight, isCompact, isPortrait, buttonScale } = this.layout;
    const dockY = height - dockHeight * 0.52;
    const sceneIds: SceneId[] = ['meadow', 'salon', 'concert', 'castle'];

    // 1) Bottom Scene Switcher Medallions (centered left or center)
    const sceneR = Math.round(31 * buttonScale);
    const sceneGap = sceneR * 2.38;

    // In Meadow, we show scene medallions on left + Treat buttons on right (or 2-row on portrait!)
    if (this.scene === 'meadow') {
      const treatsToShow = isPortrait ? 5 : 6;
      const startIdx = (this.treatPage * treatsToShow) % TREAT_LIST.length;

      if (isPortrait) {
        // Row 1 (above bottom dock): Treats + page flip
        const treatR = Math.round(27 * buttonScale);
        const treatY = height - dockHeight - treatR - 14;
        const totalItems = treatsToShow + 1;
        const span = Math.min(width - 36, totalItems * (treatR * 2.25));
        const step = span / Math.max(1, totalItems - 1);
        const startX = (width - span) * 0.5;
        for (let i = 0; i < treatsToShow; i++) {
          const tId = TREAT_LIST[(startIdx + i) % TREAT_LIST.length];
          zones.push({
            id: `treat_${tId}`,
            kind: 'treat',
            x: startX + i * step,
            y: treatY,
            r: treatR + 6,
            payload: tId,
            bounce: this.buttonBounce.get(`treat_${tId}`) || 0,
          });
        }
        zones.push({
          id: 'treat_more',
          kind: 'treat',
          x: startX + treatsToShow * step,
          y: treatY,
          r: treatR + 6,
          payload: '__next__',
          bounce: this.buttonBounce.get('treat_more') || 0,
        });

        // Bottom row: 4 scenes
        const sSpan = Math.min(width - 70, 3 * sceneGap);
        const sStep = sSpan / 3;
        const sStart = (width - sSpan) * 0.5;
        for (let i = 0; i < 4; i++) {
          zones.push({
            id: `scene_${sceneIds[i]}`,
            kind: 'scene',
            x: sStart + i * sStep,
            y: dockY,
            r: sceneR + 8,
            payload: sceneIds[i],
            bounce: this.buttonBounce.get(`scene_${sceneIds[i]}`) || 0,
          });
        }
      } else {
        // Landscape: 4 scenes on left + Giant Bubble Wand centerpiece + Treats on right!
        const leftPad = Math.max(54, width * 0.052);
        const scenePitch = sceneR * 2.34;
        for (let i = 0; i < 4; i++) {
          zones.push({
            id: `scene_${sceneIds[i]}`,
            kind: 'scene',
            x: leftPad + i * scenePitch,
            y: dockY,
            r: sceneR + 8,
            payload: sceneIds[i],
            bounce: this.buttonBounce.get(`scene_${sceneIds[i]}`) || 0,
          });
        }

        const treatR = Math.round(29 * buttonScale);
        const rightStart = leftPad + 4 * scenePitch + 86;
        const availW = Math.max(220, width - rightStart - 42);
        const count = Math.min(6, Math.max(4, Math.floor(availW / (treatR * 2.25)) - 1));
        const totalBtns = count + 1;
        const step = Math.min(treatR * 2.38, availW / Math.max(1, totalBtns));
        const offsetX = rightStart + (availW - step * (totalBtns - 1)) * 0.5;

        // Place Giant Rainbow Bubble Wand centered harmoniously between scenes and treats!
        const wandX = ((leftPad + 3 * scenePitch) + offsetX) * 0.5;
        zones.push({
          id: 'meadow_wand',
          kind: 'wand',
          x: wandX,
          y: dockY,
          r: sceneR + 9,
          payload: 'bubbleWand',
          bounce: this.buttonBounce.get('meadow_wand') || 0,
        });

        const sIdx = (this.treatPage * count) % TREAT_LIST.length;

        for (let i = 0; i < count; i++) {
          const tId = TREAT_LIST[(sIdx + i) % TREAT_LIST.length];
          zones.push({
            id: `treat_${tId}`,
            kind: 'treat',
            x: offsetX + i * step,
            y: dockY,
            r: treatR + 8,
            payload: tId,
            bounce: this.buttonBounce.get(`treat_${tId}`) || 0,
          });
        }
        zones.push({
          id: 'treat_more',
          kind: 'treat',
          x: offsetX + count * step,
          y: dockY,
          r: treatR + 8,
          payload: '__next__',
          bounce: this.buttonBounce.get('treat_more') || 0,
        });
      }

      // Floating Crown pickup in meadow when Buttercup hasn't worn it yet
      if (this.crownPickupAvailable && !this.isBedtime) {
        zones.push({
          id: 'crown_pickup',
          kind: 'crownPickup',
          x: width * 0.5,
          y: this.layout.groundY - (isPortrait ? 190 : 175),
          r: 46,
          payload: 'crown',
          bounce: 0,
        });
      }

      // Friend Heart summon button if any unicorns still waiting to join
      const lockedNext = this.unicorns.find((u) => !u.unlocked);
      if (lockedNext && !this.isBedtime) {
        zones.push({
          id: 'summon_friend',
          kind: 'summonFriend',
          x: Math.max(58, width * 0.075),
          y: this.layout.groundY - 120,
          r: 42,
          payload: lockedNext.archetype,
          bounce: this.buttonBounce.get('summon_friend') || 0,
        });
      }
    } else {
      // Other scenes: 4 centered scene medallions at bottom
      const sSpan = Math.min(width - 90, 3 * sceneGap);
      const sStep = sSpan / 3;
      const sStart = (width - sSpan) * 0.5;
      for (let i = 0; i < 4; i++) {
        zones.push({
          id: `scene_${sceneIds[i]}`,
          kind: 'scene',
          x: sStart + i * sStep,
          y: dockY,
          r: sceneR + 8,
          payload: sceneIds[i],
          bounce: this.buttonBounce.get(`scene_${sceneIds[i]}`) || 0,
        });
      }
    }

    // 2) Scene-specific interactive toolbars
    if (this.scene === 'salon') {
      this.addSalonUIZones(zones);
    } else if (this.scene === 'concert') {
      this.addConcertUIZones(zones);
    } else if (this.scene === 'castle') {
      this.addCastleUIZones(zones);
    }

    // 3) Bedtime Cozy Controls (Blanket Tuck + Warm Rising Sun Wake button)
    if (this.isBedtime) {
      const sunWakeR = isCompact ? 30 : 36;
      zones.push({
        id: 'sun_wake',
        kind: 'sunWake',
        x: Math.max(54, width * 0.075),
        y: Math.max(66, this.layout.safeTop + 44),
        r: sunWakeR + 10,
        payload: 'wake',
        bounce: this.buttonBounce.get('sun_wake') || 0,
      });

      if (!this.allTuckedIn) {
        const bed = this.getBedPos();
        zones.push({
          id: 'blanket_tuck',
          kind: 'blanketTuck',
          x: bed.x,
          y: bed.y,
          r: Math.max(64, bed.rx * 0.55),
          payload: 'tuck',
          bounce: 0,
        });
      }
    }

    // 4) Subtle Parent Corner Gate (tiny unobtrusive icon in top-right; requires 2.0s continuous hold)
    zones.push({
      id: 'parent_corner',
      kind: 'parentCorner',
      x: width - (isCompact ? 30 : 34),
      y: this.layout.safeTop + (isCompact ? 16 : 18),
      r: 26,
      payload: 'parent',
      bounce: 0,
    });

    this.uiZones = zones;
  }

  private addSalonUIZones(zones: UIHitZone[]): void {
    const { width, height, dockHeight, buttonScale, isPortrait } = this.layout;
    const cats: SalonCategory[] = ['coat', 'mane', 'hat', 'wings', 'glasses', 'cape', 'bath'];
    const catR = Math.round(25 * buttonScale);
    const topY = isPortrait ? 66 : 64;

    // Top row: Unicorn switcher on left, Save-Heart + Saved Favourites on right
    const activeU = this.getActiveUnicorns();
    for (let i = 0; i < activeU.length; i++) {
      const u = activeU[i];
      zones.push({
        id: `salon_uni_${u.id}`,
        kind: 'salonUnicorn',
        x: 54 + i * (catR * 2.25),
        y: topY,
        r: catR + 6,
        payload: String(u.id),
        bounce: this.buttonBounce.get(`salon_uni_${u.id}`) || 0,
      });
    }

    // Glowing Heart Save Favourite button + saved favourite medallions
    const heartX = width - 92;
    zones.push({
      id: 'salon_fav_save',
      kind: 'salonFavSave',
      x: heartX,
      y: topY,
      r: catR + 8,
      payload: 'save',
      bounce: this.buttonBounce.get('salon_fav_save') || 0,
    });

    const maxFavShow = isPortrait ? 3 : 5;
    const favs = this.persisted.favourites.slice(0, maxFavShow);
    for (let i = 0; i < favs.length; i++) {
      zones.push({
        id: `salon_fav_${favs[i].id}`,
        kind: 'salonFavLoad',
        x: heartX - (i + 1) * (catR * 2.15),
        y: topY,
        r: catR + 4,
        payload: favs[i].id,
        bounce: this.buttonBounce.get(`salon_fav_${favs[i].id}`) || 0,
      });
    }

    // Category tabs on left column (landscape) or upper row (portrait)
    if (isPortrait) {
      const catY = topY + catR * 2.4;
      const span = Math.min(width - 44, (cats.length - 1) * (catR * 2.1));
      const step = span / Math.max(1, cats.length - 1);
      const startX = (width - span) * 0.5;
      cats.forEach((c, i) => {
        zones.push({
          id: `salon_cat_${c}`,
          kind: 'salonCat',
          x: startX + i * step,
          y: catY,
          r: catR + 5,
          payload: c,
          bounce: this.buttonBounce.get(`salon_cat_${c}`) || 0,
        });
      });
    } else {
      const startY = 148;
      const availH = height - dockHeight - startY - 30;
      const step = Math.min(catR * 2.25, availH / Math.max(1, cats.length - 1));
      cats.forEach((c, i) => {
        zones.push({
          id: `salon_cat_${c}`,
          kind: 'salonCat',
          x: 58,
          y: startY + i * step,
          r: catR + 6,
          payload: c,
          bounce: this.buttonBounce.get(`salon_cat_${c}`) || 0,
        });
      });
    }

    // Item swatches for selected category
    const items = this.getSalonItemsForCategory(this.salonCategory);
    const itemR = Math.round(27 * buttonScale);
    if (isPortrait) {
      const cols = Math.min(5, items.length);
      const rows = Math.ceil(items.length / cols);
      const baseY = height - dockHeight - rows * (itemR * 2.25) - 6;
      items.forEach((item, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const rowCount = row === rows - 1 ? items.length - row * cols : cols;
        const rowW = (rowCount - 1) * (itemR * 2.25);
        const x = width * 0.5 - rowW * 0.5 + col * (itemR * 2.25);
        const y = baseY + row * (itemR * 2.25);
        zones.push({
          id: `salon_item_${item}`,
          kind: 'salonItem',
          x,
          y,
          r: itemR + 6,
          payload: item,
          bounce: this.buttonBounce.get(`salon_item_${item}`) || 0,
        });
      });
    } else {
      // Right side 2-column glossy tray
      const cols = items.length > 5 ? 2 : 1;
      const rows = Math.ceil(items.length / cols);
      const colGap = itemR * 2.4;
      const rightEdge = width - 58;
      const startY = 152;
      const availH = height - dockHeight - startY - 34;
      const rowStep = Math.min(itemR * 2.35, availH / Math.max(1, rows - 1));
      items.forEach((item, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const x = rightEdge - (cols - 1 - col) * colGap;
        const y = rows === 1 ? startY + availH * 0.4 : startY + row * rowStep;
        zones.push({
          id: `salon_item_${item}`,
          kind: 'salonItem',
          x,
          y,
          r: itemR + 7,
          payload: item,
          bounce: this.buttonBounce.get(`salon_item_${item}`) || 0,
        });
      });
    }
  }

  public getSalonItemsForCategory(cat: SalonCategory): string[] {
    switch (cat) {
      case 'coat':
        return [...COAT_LIST];
      case 'mane':
        return [...MANE_LIST, 'pattern_cycle', 'horn_cycle'];
      case 'hat':
        return [...HAT_LIST];
      case 'wings':
        return [...WING_LIST];
      case 'glasses':
        return [...GLASSES_LIST];
      case 'cape':
        return [...CAPE_LIST];
      case 'bath':
        return ['mud_splat', 'sponge_scrub', 'bubble_shower', 'tub_fart', 'sparkle_dry'];
    }
  }

  private addConcertUIZones(zones: UIHitZone[]): void {
    const { width, height, dockHeight, buttonScale } = this.layout;
    // 5 Big Boss Command Medallions (Jump, Spin, Fart Symphony, Bubble Cannon, Peek-a-Boo!)
    const cmds = ['jump', 'spin', 'fartBand', 'bubbleCannon', 'peekaboo'];
    const r = Math.round(33 * buttonScale);
    const y = height - dockHeight - r - 20;
    const span = Math.min(width - 96, (cmds.length - 1) * (r * 2.65));
    const step = span / Math.max(1, cmds.length - 1);
    const startX = (width - span) * 0.5;
    cmds.forEach((cmd, i) => {
      zones.push({
        id: `concert_${cmd}`,
        kind: 'concertCmd',
        x: startX + i * step,
        y,
        r: r + 8,
        payload: cmd,
        bounce: this.buttonBounce.get(`concert_${cmd}`) || 0,
      });
    });
  }

  private addCastleUIZones(zones: UIHitZone[]): void {
    const { width, height, dockHeight, buttonScale, isPortrait } = this.layout;
    const r = Math.round(27 * buttonScale);
    // 8 Magic Cauldron Ingredient Orbs arranged cleanly above the dock
    const count = INGREDIENT_LIST.length;
    if (isPortrait) {
      const cols = 4;
      const baseY = height - dockHeight - r * 3.4 - 16;
      INGREDIENT_LIST.forEach((ing, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const span = Math.min(width - 70, (cols - 1) * (r * 2.4));
        const step = span / (cols - 1);
        const x = (width - span) * 0.5 + col * step;
        const y = baseY + row * (r * 2.35);
        zones.push({
          id: `ing_${ing}`,
          kind: 'ingredient',
          x,
          y,
          r: r + 7,
          payload: ing,
          bounce: this.buttonBounce.get(`ing_${ing}`) || 0,
        });
      });
    } else {
      const y = height - dockHeight - r - 18;
      const span = Math.min(width - 120, (count - 1) * (r * 2.45));
      const step = span / Math.max(1, count - 1);
      const startX = (width - span) * 0.5;
      INGREDIENT_LIST.forEach((ing, i) => {
        zones.push({
          id: `ing_${ing}`,
          kind: 'ingredient',
          x: startX + i * step,
          y,
          r: r + 7,
          payload: ing,
          bounce: this.buttonBounce.get(`ing_${ing}`) || 0,
        });
      });
    }
  }

  // --- SCENE SWITCHING ---

  public switchScene(target: SceneId): void {
    if (this.scene === target) {
      // Even tapping current scene button gives a joyful sparkle & chime!
      this.sound.playUiPop(6);
      this.triggerButtonBounce(`scene_${target}`);
      this.burstParticles(this.layout.width * 0.5, this.layout.height * 0.45, 'sparkle', 10);
      this.recordReaction();
      return;
    }

    this.scene = target;
    this.sceneTransition = 1.0;
    this.triggerButtonBounce(`scene_${target}`);
    this.sound.playSparkleGlissando(true, 4, 0.14);

    // Unlock Sky & Mochi naturally when visiting Concert or Castle so she gets the whole herd!
    if (target === 'concert' || target === 'castle') {
      for (const u of this.unicorns) {
        if (!u.unlocked) {
          u.unlocked = true;
          this.scheduleSave();
        }
      }
    }

    // Position unicorns nicely for the destination scene
    const active = this.getActiveUnicorns();
    const { width, groundY } = this.layout;
    if (target === 'salon') {
      const sel = this.getSalonUnicorn();
      sel.x = width * 0.47;
      sel.y = groundY - 22;
      sel.vx = 0;
      sel.vy = 0;
      sel.action = 'idle';
      sel.facing = 1;
      sel.squashX = 1.15;
      sel.squashY = 0.86;
    } else if (target === 'concert') {
      active.forEach((u, i) => {
        const frac = active.length === 1 ? 0.5 : 0.2 + (i / (active.length - 1)) * 0.6;
        u.x = width * frac;
        u.targetX = u.x;
        u.y = groundY - 26;
        u.vx = 0;
        u.vy = -220;
        u.action = 'jump';
        u.emotion = 'happy';
        u.emotionTimer = 1.8;
      });
    } else if (target === 'castle') {
      // Position eggs prominently on floating pastel cloud pedestals above the unicorns!
      const xNorms = this.layout.isPortrait ? [0.22, 0.5, 0.78] : [0.23, 0.43, 0.63];
      const yOffsets = [-128, -158, -128];
      this.eggs.forEach((e, idx) => {
        e.x = width * xNorms[idx % 3];
        e.y = groundY + yOffsets[idx % 3];
      });
      active.forEach((u, i) => {
        u.targetX = width * (0.14 + (i % 4) * 0.18);
        u.action = 'walk';
      });
    } else {
      // Meadow
      active.forEach((u, i) => {
        u.targetX = width * (0.24 + (i / Math.max(1, active.length)) * 0.52);
        u.action = 'walk';
      });
    }

    this.rebuildUIZones();
    this.recordReaction();
  }

  public getSalonUnicorn(): Unicorn {
    const active = this.getActiveUnicorns();
    const found = active.find((u) => u.id === this.selectedSalonUnicornId);
    if (found) return found;
    this.selectedSalonUnicornId = active[0].id;
    return active[0];
  }

  private triggerButtonBounce(id: string): void {
    this.buttonBounce.set(id, 1.0);
  }

  // --- MULTI-TOUCH INPUT HANDLING ---

  public handlePointerDown(pointerId: number, x: number, y: number): void {
    if (this.parentModalOpen) return;
    this.sound.unlock();
    this.lastInputTime = this.simTime;
    this.idleHint.active = false;

    const hue = (pointerId * 77 + this.simTime * 60) % 360;
    this.spawnRipple(x, y, `hsl(${hue}, 90%, 72%)`, 48);

    // 1) Check subtle parent corner hold FIRST (never interrupts with text on tap!)
    const parentZone = this.uiZones.find((z) => z.kind === 'parentCorner');
    if (parentZone && dist(x, y, parentZone.x, parentZone.y) <= parentZone.r) {
      this.pointers.set(pointerId, {
        id: pointerId,
        x,
        y,
        startX: x,
        startY: y,
        lastX: x,
        lastY: y,
        downTime: this.simTime,
        mode: 'parentHold',
        rainbowId: null,
        dragTreatId: null,
        petUnicornId: null,
        hue,
        trailTimer: 0,
      });
      this.parentHoldPointerId = pointerId;
      this.parentHoldProgress = 0.01;
      // Still gives a gentle quiet sparkle so even random corner taps feel alive
      this.burstParticles(x, y, 'sparkle', 3);
      this.recordReaction();
      return;
    }

    // 2) Check big tactile UI zones
    for (const z of this.uiZones) {
      if (z.kind === 'parentCorner') continue;
      if (dist(x, y, z.x, z.y) <= z.r) {
        this.pointers.set(pointerId, {
          id: pointerId,
          x,
          y,
          startX: x,
          startY: y,
          lastX: x,
          lastY: y,
          downTime: this.simTime,
          mode: 'ui',
          rainbowId: null,
          dragTreatId: null,
          petUnicornId: null,
          hue,
          trailTimer: 0,
        });
        this.activateUIZone(z, pointerId, x, y);
        return;
      }
    }

    // 3) Check poppable Bubbles (super forgiving +28px padding!)
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      if (!b.popping && dist(x, y, b.x, b.y) <= b.radius + 28) {
        this.popBubble(b);
        this.pointers.set(pointerId, {
          id: pointerId,
          x,
          y,
          startX: x,
          startY: y,
          lastX: x,
          lastY: y,
          downTime: this.simTime,
          mode: 'sky',
          rainbowId: null,
          dragTreatId: null,
          petUnicornId: null,
          hue,
          trailTimer: 0,
        });
        return;
      }
    }

    // 4) Check Unicorns!
    const visibleUnicorns =
      this.scene === 'salon' ? [this.getSalonUnicorn()] : this.getActiveUnicorns();
    for (let i = visibleUnicorns.length - 1; i >= 0; i--) {
      const u = visibleUnicorns[i];
      const hitR = 82 * u.scale * u.balloonScale;
      if (dist(x, y, u.x, u.y - 38 * u.scale) <= hitR) {
        this.interactWithUnicorn(u, x, y);
        this.pointers.set(pointerId, {
          id: pointerId,
          x,
          y,
          startX: x,
          startY: y,
          lastX: x,
          lastY: y,
          downTime: this.simTime,
          mode: this.scene === 'salon' && this.salonCategory === 'bath' ? 'scrub' : 'pet',
          rainbowId: null,
          dragTreatId: null,
          petUnicornId: u.id,
          hue,
          trailTimer: 0,
        });
        return;
      }
    }

    // 5) Check Castle Eggs & Magic Cauldron
    if (this.scene === 'castle') {
      for (const egg of this.eggs) {
        if (!egg.hatched && dist(x, y, egg.x, egg.y - 24) <= 62) {
          this.tapEgg(egg);
          this.registerSimplePointer(pointerId, x, y, hue, 'ui');
          return;
        }
      }
      const caul = this.getCauldronPos();
      if (dist(x, y, caul.x, caul.y) <= caul.r + 22) {
        this.tapCauldron();
        this.registerSimplePointer(pointerId, x, y, hue, 'ui');
        return;
      }
      // Tapping the big pastel Castle towers/archway shoots royal confetti & rainbow bubbles!
      if (
        Math.abs(x - this.layout.width * 0.5) < 130 &&
        y > this.layout.groundY - 240 &&
        y < this.layout.groundY - 16
      ) {
        this.sound.playFanfare();
        this.burstParticles(x, y, 'confetti', 16);
        this.burstParticles(x, y, 'star', 10);
        for (let i = 0; i < 4; i++) {
          this.spawnBubble(x + this.rng.range(-45, 45), y - 20, this.rng.range(24, 44), 'rainbow');
        }
        this.recordReaction();
        this.registerSimplePointer(pointerId, x, y, hue, 'sky');
        return;
      }
    }

    // 6) Check Hatched Critters (present in Meadow, Castle, Concert)
    if (this.scene !== 'salon') {
      for (const c of this.critters) {
        if (dist(x, y, c.x, c.y - 16) <= 52) {
          this.tapCritter(c);
          this.registerSimplePointer(pointerId, x, y, hue, 'ui');
          return;
        }
      }
    }

    // 7) Check Sun / Moon
    const sun = this.getSunPos();
    if (dist(x, y, sun.x, sun.y) <= sun.r + 24) {
      this.tapSunOrMoon();
      this.registerSimplePointer(pointerId, x, y, hue, 'ui');
      return;
    }

    // 8) Check Sky Clouds (Concert Xylophone Clouds OR Sneezy Meadow Clouds!)
    for (const cl of this.clouds) {
      const cx = cl.x * this.layout.width;
      const cy = cl.y * this.layout.height;
      if (dist(x, y, cx, cy) <= 72 * cl.scale) {
        this.tapCloud(cl, cx, cy);
        this.registerSimplePointer(pointerId, x, y, hue, 'sky');
        return;
      }
    }

    // 9) Check Meadow Pond (or Salon Tub!)
    if (this.scene === 'meadow') {
      const pond = this.getPondBounds();
      const dx = (x - pond.x) / (pond.rx + 18);
      const dy = (y - pond.y) / (pond.ry + 22);
      if (dx * dx + dy * dy <= 1) {
        this.splashPond(x, y);
        this.registerSimplePointer(pointerId, x, y, hue, 'sky');
        return;
      }
    }

    // 10) Check Toadstools (Meadow & Concert Drum-Mushrooms)
    if (this.scene === 'meadow' || this.scene === 'concert') {
      for (const t of this.toadstools) {
        const tx = t.xNorm * this.layout.width;
        const ty = this.layout.groundY + 4;
        if (dist(x, y, tx, ty - 18) <= 56 * t.scale) {
          this.tapToadstool(t, tx, ty);
          this.registerSimplePointer(pointerId, x, y, hue, 'ui');
          return;
        }
      }
    }

    // 11) Sky or Ground Free Play! (ALWAYS rewarding — zero dead zones!)
    if (y < this.layout.groundY - 12) {
      // Start painting a living rainbow ribbon + immediate sparkle & chime!
      const ribbon: RainbowRibbon = {
        id: this.nextId++,
        points: [{ x, y }],
        life: 0,
        maxLife: 11.0,
        width: this.layout.isCompact ? 26 : 36,
        shimmerPhase: 0,
        isComplete: false,
      };
      this.rainbows.push(ribbon);
      if (this.rainbows.length > 6) this.rainbows.shift();

      const noteIdx = Math.floor(clamp(1 - y / this.layout.groundY, 0, 1) * 10);
      this.sound.playPentatonicNote(noteIdx, {
        volume: this.isBedtime ? 0.14 : 0.2,
        timber: this.isBedtime ? 'lullaby' : 'harp',
      });
      this.burstParticles(x, y, this.isBedtime ? 'star' : 'sparkle', 7);
      if (!this.isBedtime && this.bubbles.length < 34) {
        this.spawnBubble(x, y, this.rng.range(22, 36), 'soap');
      }

      this.pointers.set(pointerId, {
        id: pointerId,
        x,
        y,
        startX: x,
        startY: y,
        lastX: x,
        lastY: y,
        downTime: this.simTime,
        mode: 'sky',
        rainbowId: ribbon.id,
        dragTreatId: null,
        petUnicornId: null,
        hue,
        trailTimer: 0,
      });
      this.recordReaction();
    } else {
      // Ground / Grass tap -> sprout blooming spinning flower + call nearest unicorn over!
      this.tapMeadowGround(x, y);
      this.registerSimplePointer(pointerId, x, y, hue, 'sky');
    }
  }

  public handlePointerMove(pointerId: number, x: number, y: number): void {
    const p = this.pointers.get(pointerId);
    if (!p) return;
    this.lastInputTime = this.simTime;

    const moved = dist(x, y, p.lastX, p.lastY);
    p.x = x;
    p.y = y;

    // Make unicorns glance curiously toward her finger!
    for (const u of this.getActiveUnicorns()) {
      u.lookX = x;
      u.lookY = y;
    }

    if (p.mode === 'parentHold') {
      if (dist(x, y, p.startX, p.startY) > 36) {
        // Moved away -> cancel parent hold
        this.parentHoldPointerId = null;
        this.parentHoldProgress = 0;
        p.mode = 'sky';
      }
      return;
    }

    // Pop any bubbles her finger sweeps across!
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      if (!b.popping && dist(x, y, b.x, b.y) <= b.radius + 22) {
        this.popBubble(b);
      }
    }

    // Dragging a treat directly into a unicorn's mouth!
    if (p.mode === 'dragTreat' && p.dragTreatId !== null) {
      const ft = this.flyingTreats.find((t) => t.id === p.dragTreatId);
      if (ft) {
        ft.x = x;
        ft.y = y;
        ft.vx = 0;
        ft.vy = 0;
        // Giant forgiving magnetic slurp zone!
        for (const u of this.getActiveUnicorns()) {
          if (dist(x, y, u.x, u.y - 45 * u.scale) <= 105 * u.scale) {
            this.feedUnicorn(u, ft.treat);
            this.flyingTreats = this.flyingTreats.filter((t) => t.id !== ft.id);
            p.dragTreatId = null;
            p.mode = 'sky';
            break;
          }
        }
      }
      p.lastX = x;
      p.lastY = y;
      return;
    }

    // Scrubbing soapy bubbles in Salon Bath mode!
    if (p.mode === 'scrub' && moved > 10) {
      const u = this.getSalonUnicorn();
      if (dist(x, y, u.x, u.y - 36 * u.scale) <= 110 * u.scale) {
        u.foamLevel = clamp(u.foamLevel + 0.06, 0, 1);
        u.mudLevel = clamp(u.mudLevel - 0.09, 0, 1);
        u.emotion = 'giggle';
        u.emotionTimer = 1.0;
        if (p.trailTimer <= 0) {
          p.trailTimer = 0.14;
          this.sound.playScrubSqueak();
          this.burstParticles(x, y, 'foam', 4);
          if (this.rng.chance(0.45)) {
            this.spawnBubble(x, y - 10, this.rng.range(18, 34), 'soap');
          }
          this.recordReaction();
        }
      }
    }

    // Petting a unicorn -> sparkles + purrs/giggles!
    if (p.mode === 'pet' && p.petUnicornId !== null && moved > 12) {
      const u = this.unicorns[p.petUnicornId];
      if (u && dist(x, y, u.x, u.y - 40 * u.scale) <= 115 * u.scale) {
        if (p.trailTimer <= 0) {
          p.trailTimer = 0.18;
          this.burstParticles(x, y, 'heart', 2);
          u.emotion = this.isBedtime ? 'sleepy' : 'happy';
          u.emotionTimer = 1.4;
          u.squashX = 1.08;
          u.squashY = 0.93;
          if (this.isBedtime) {
            this.sound.playSoftPurr();
          } else {
            this.sound.playPentatonicNote(this.rng.int(3, 9), { volume: 0.12, timber: 'bell' });
          }
          this.recordReaction();
        }
      }
    }

    // Sweeping across Concert Xylophone clouds!
    if (this.scene === 'concert' && moved > 14) {
      for (const cl of this.clouds) {
        const cx = cl.x * this.layout.width;
        const cy = cl.y * this.layout.height;
        if (cl.puff < 0.25 && dist(x, y, cx, cy) <= 68 * cl.scale) {
          this.tapCloud(cl, cx, cy);
        }
      }
    }

    // Painting a living rainbow across the sky!
    if (p.mode === 'sky' && moved > 11) {
      if (p.rainbowId !== null) {
        const rb = this.rainbows.find((r) => r.id === p.rainbowId);
        if (rb && rb.points.length < 70) {
          rb.points.push({ x, y });
          this.sound.playRainbowStrokeNote(y / Math.max(1, this.layout.groundY));
          if (p.trailTimer <= 0) {
            p.trailTimer = 0.06;
            this.burstParticles(x, y, 'sparkle', 2);
            this.recordReaction();
          }
        }
      } else if (y < this.layout.groundY && moved > 16) {
        // Started dragging after popping a bubble -> sparkle trail!
        if (p.trailTimer <= 0) {
          p.trailTimer = 0.08;
          this.burstParticles(x, y, 'sparkle', 2);
          this.sound.playRainbowStrokeNote(y / Math.max(1, this.layout.groundY));
          this.recordReaction();
        }
      }
      // Sweeping through the Bubble Pond launches extra bubbles!
      if (this.scene === 'meadow' && p.trailTimer <= 0) {
        const pond = this.getPondBounds();
        const dx = (x - pond.x) / (pond.rx + 12);
        const dy = (y - pond.y) / (pond.ry + 16);
        if (dx * dx + dy * dy <= 1) {
          p.trailTimer = 0.16;
          this.spawnBubble(x, y - 14, this.rng.range(26, 52), 'soap');
          this.sound.playBubbleBlow();
          this.recordReaction();
        }
      }
    }

    p.lastX = x;
    p.lastY = y;
  }

  public handlePointerUp(pointerId: number): void {
    const p = this.pointers.get(pointerId);
    if (!p) return;

    if (p.mode === 'parentHold' && this.parentHoldPointerId === pointerId) {
      this.parentHoldPointerId = null;
      this.parentHoldProgress = 0;
    }

    // If she dropped a dragged treat, make it arc merrily to the nearest unicorn!
    if (p.mode === 'dragTreat' && p.dragTreatId !== null) {
      const ft = this.flyingTreats.find((t) => t.id === p.dragTreatId);
      if (ft) {
        ft.pointerId = null;
        const nearest = this.findNearestUnicorn(ft.x, ft.y);
        if (nearest) {
          ft.targetUnicornId = nearest.id;
        }
      }
    }

    // If she finished painting a rainbow with >= 5 points, invite a unicorn to SLIDE down it!
    if (p.rainbowId !== null) {
      const rb = this.rainbows.find((r) => r.id === p.rainbowId);
      if (rb) {
        rb.isComplete = true;
        if (rb.points.length >= 6 && !this.isBedtime && this.scene !== 'salon') {
          this.persisted.stats.rainbowsPainted++;
          this.scheduleSave();
          this.inviteUnicornToSlideRainbow(rb);
        }
      }
    }

    this.pointers.delete(pointerId);
  }

  private registerSimplePointer(
    id: number,
    x: number,
    y: number,
    hue: number,
    mode: ActivePointer['mode']
  ): void {
    this.pointers.set(id, {
      id,
      x,
      y,
      startX: x,
      startY: y,
      lastX: x,
      lastY: y,
      downTime: this.simTime,
      mode,
      rainbowId: null,
      dragTreatId: null,
      petUnicornId: null,
      hue,
      trailTimer: 0,
    });
  }

  // --- UI ZONE ACTIVATIONS ---

  private activateUIZone(z: UIHitZone, pointerId: number, x: number, y: number): void {
    this.triggerButtonBounce(z.id);

    if (z.kind === 'scene') {
      this.switchScene(z.payload as SceneId);
      return;
    }

    if (z.kind === 'treat') {
      if (z.payload === '__next__') {
        this.treatPage = (this.treatPage + 1) % 3;
        this.sound.playUiPop(7);
        this.burstParticles(z.x, z.y, 'sparkle', 6);
        this.rebuildUIZones();
        this.recordReaction();
        return;
      }
      const treat = z.payload as TreatId;
      // If she taps Rainbow Beans in a row, feed the unicorn building up a Mega Toot so comedy escalates reliably!
      const beanLeader =
        treat === 'bean'
          ? this.getActiveUnicorns()
              .filter((u) => u.beanCount > 0 && u.action !== 'bubbleTrapped' && u.action !== 'rocket')
              .sort((a, b) => b.beanCount - a.beanCount)[0] || null
          : null;
      const target = beanLeader || this.findNearestUnicorn(z.x, z.y - 160);
      const ft: FlyingTreat = {
        id: this.nextId++,
        treat,
        x,
        y: y - 16,
        vx: 0,
        vy: -120,
        rotation: 0,
        scale: 1,
        targetUnicornId: target ? target.id : null,
        pointerId,
        life: 0,
      };
      this.flyingTreats.push(ft);
      if (this.flyingTreats.length > 10) this.flyingTreats.shift();
      const ptr = this.pointers.get(pointerId);
      if (ptr) {
        ptr.mode = 'dragTreat';
        ptr.dragTreatId = ft.id;
      }
      this.sound.playUiPop(5);
      this.burstParticles(z.x, z.y, 'sparkle', 5);
      this.recordReaction();
      return;
    }

    if (z.kind === 'wand') {
      // GIANT BUBBLE WAND BURST! Fill the sky with 10 giant iridescent rainbow bubbles!
      this.sound.playBubbleBlow();
      this.sound.playSparkleGlissando(true, 5, 0.15);
      this.burstParticles(z.x, z.y - 24, 'sparkle', 14);
      for (let i = 0; i < 10; i++) {
        const b = this.spawnBubble(
          z.x + this.rng.range(-180, 180),
          z.y - this.rng.range(45, 110),
          this.rng.range(26, 60),
          i % 2 === 0 ? 'rainbow' : 'soap'
        );
        b.vy = this.rng.range(-125, -55);
      }
      this.recordReaction();
      return;
    }

    if (z.kind === 'crownPickup') {
      this.crownPickupAvailable = false;
      const u = this.unicorns[0];
      u.outfit.hat = 'crown';
      u.outfit.cape = u.outfit.cape === 'none' ? 'royal' : u.outfit.cape;
      u.emotion = 'proud';
      u.emotionTimer = 3.2;
      u.action = 'jump';
      u.vy = -440;
      u.squashX = 0.82;
      u.squashY = 1.24;
      this.sound.playFanfare();
      this.burstParticles(u.x, u.y - 72, 'star', 18);
      this.burstParticles(u.x, u.y - 50, 'confetti', 14);
      this.scheduleSave();
      this.rebuildUIZones();
      this.recordReaction();
      return;
    }

    if (z.kind === 'summonFriend') {
      const nextU = this.unicorns.find((u) => !u.unlocked);
      if (nextU) {
        nextU.unlocked = true;
        nextU.x = z.x + 60;
        nextU.y = this.layout.groundY - 120;
        nextU.vy = -260;
        nextU.vx = 140;
        nextU.action = 'jump';
        nextU.emotion = 'giggle';
        nextU.emotionTimer = 3.0;
        this.sound.playFanfare();
        this.sound.playHappyNeigh(nextU.pitchVoice);
        this.burstParticles(nextU.x, nextU.y, 'heart', 14);
        this.burstParticles(nextU.x, nextU.y, 'sparkle', 16);
        this.scheduleSave();
        this.rebuildUIZones();
        this.recordReaction();
      }
      return;
    }

    if (z.kind === 'salonUnicorn') {
      this.selectedSalonUnicornId = parseInt(z.payload, 10);
      const u = this.getSalonUnicorn();
      u.x = this.layout.width * 0.47;
      u.y = this.layout.groundY - 22;
      u.squashX = 1.2;
      u.squashY = 0.82;
      u.emotion = 'happy';
      u.emotionTimer = 1.6;
      this.sound.playHappyNeigh(u.pitchVoice);
      this.burstParticles(u.x, u.y - 50, 'sparkle', 10);
      this.recordReaction();
      return;
    }

    if (z.kind === 'salonCat') {
      this.salonCategory = z.payload as SalonCategory;
      this.sound.playUiPop(4);
      this.rebuildUIZones();
      this.recordReaction();
      return;
    }

    if (z.kind === 'salonItem') {
      this.applySalonItem(z.payload);
      return;
    }

    if (z.kind === 'salonFavSave') {
      const u = this.getSalonUnicorn();
      const fav: SavedFavourite = {
        id: `${u.archetype}_${Math.floor(this.simTime * 100)}_${this.nextId++}`,
        archetype: u.archetype,
        outfit: { ...u.outfit },
      };
      this.persisted.favourites.unshift(fav);
      if (this.persisted.favourites.length > 6) {
        this.persisted.favourites.pop();
      }
      u.emotion = 'proud';
      u.emotionTimer = 2.5;
      u.vy = -340;
      u.action = 'jump';
      this.sound.playFanfare();
      this.burstParticles(z.x, z.y, 'heart', 12);
      this.burstParticles(u.x, u.y - 50, 'star', 14);
      this.scheduleSave();
      this.rebuildUIZones();
      this.recordReaction();
      return;
    }

    if (z.kind === 'salonFavLoad') {
      const fav = this.persisted.favourites.find((f) => f.id === z.payload);
      if (fav) {
        const u = this.getSalonUnicorn();
        u.outfit = { ...fav.outfit };
        u.squashX = 0.82;
        u.squashY = 1.22;
        u.emotion = 'proud';
        u.emotionTimer = 2.2;
        this.sound.playSparkleGlissando(true, 6, 0.16);
        this.burstParticles(u.x, u.y - 45, 'heart', 12);
        this.burstParticles(u.x, u.y - 45, 'sparkle', 14);
        this.scheduleSave();
        this.recordReaction();
      }
      return;
    }

    if (z.kind === 'concertCmd') {
      this.executeConcertCommand(z.payload);
      return;
    }

    if (z.kind === 'ingredient') {
      this.tossCauldronIngredient(z.payload as IngredientId, z.x, z.y);
      return;
    }

    if (z.kind === 'sunWake') {
      this.wakeNewMorning();
      this.recordReaction();
      return;
    }

    if (z.kind === 'blanketTuck') {
      this.tuckNextUnicorn();
      return;
    }
  }

  private applySalonItem(item: string): void {
    const u = this.getSalonUnicorn();
    u.squashX = 1.18;
    u.squashY = 0.84;

    if (this.salonCategory === 'coat') {
      u.outfit.coat = item as CoatColorId;
      this.sound.playSplash();
      this.burstParticles(u.x, u.y - 40, 'drop', 14);
    } else if (this.salonCategory === 'mane') {
      if (item === 'pattern_cycle') {
        const idx = (PATTERN_LIST.indexOf(u.outfit.pattern) + 1) % PATTERN_LIST.length;
        u.outfit.pattern = PATTERN_LIST[idx];
        this.sound.playSparkleGlissando(true, 4, 0.15);
      } else if (item === 'horn_cycle') {
        const idx = (HORN_LIST.indexOf(u.outfit.horn) + 1) % HORN_LIST.length;
        u.outfit.horn = HORN_LIST[idx];
        this.sound.playUiPop(8);
      } else {
        u.outfit.mane = item as ManeColorId;
        this.sound.playSparkleGlissando(true, 5, 0.15);
      }
      this.burstParticles(u.x, u.y - 60, 'star', 12);
    } else if (this.salonCategory === 'hat') {
      u.outfit.hat = item as UnicornOutfit['hat'];
      this.sound.playBoing(1.15);
      if (item === 'poopcrown' || item === 'frog') {
        this.triggerUnicornFart(u, 'squeaker');
      } else {
        this.burstParticles(u.x, u.y - 90, 'star', 12);
      }
    } else if (this.salonCategory === 'wings') {
      u.outfit.wings = item as UnicornOutfit['wings'];
      u.vy = -260;
      u.action = 'jump';
      this.sound.playSparkleGlissando(true, 5, 0.15);
      this.burstParticles(u.x, u.y - 50, 'sparkle', 14);
    } else if (this.salonCategory === 'glasses') {
      u.outfit.glasses = item as UnicornOutfit['glasses'];
      u.emotion = 'proud';
      u.emotionTimer = 2.0;
      this.sound.playUiPop(7);
      this.burstParticles(u.x + u.facing * 24, u.y - 62, 'star', 8);
    } else if (this.salonCategory === 'cape') {
      u.outfit.cape = item as UnicornOutfit['cape'];
      u.action = 'spin';
      u.actionTimer = 0.85;
      this.sound.playFanfare();
      this.burstParticles(u.x, u.y - 40, 'confetti', 12);
    } else if (this.salonCategory === 'bath') {
      if (item === 'mud_splat') {
        u.mudLevel = clamp(u.mudLevel + 0.45, 0, 1);
        u.foamLevel = Math.max(0, u.foamLevel - 0.3);
        u.emotion = 'surprised';
        u.emotionTimer = 2.2;
        this.sound.playFart('bubbly', 0.9);
        this.burstParticles(u.x, u.y - 40, 'mud', 16);
      } else if (item === 'sponge_scrub') {
        u.foamLevel = clamp(u.foamLevel + 0.4, 0, 1);
        u.mudLevel = Math.max(0, u.mudLevel - 0.5);
        u.emotion = 'giggle';
        u.emotionTimer = 1.8;
        this.sound.playScrubSqueak();
        this.sound.playGiggle(u.pitchVoice);
        this.burstParticles(u.x, u.y - 45, 'foam', 16);
        for (let i = 0; i < 4; i++) {
          this.spawnBubble(u.x + this.rng.range(-55, 55), u.y - 60, this.rng.range(20, 40), 'soap');
        }
      } else if (item === 'bubble_shower') {
        u.mudLevel = 0;
        u.foamLevel = 0.25;
        u.sparkleCleanTimer = 4.0;
        u.emotion = 'happy';
        u.emotionTimer = 2.5;
        this.sound.playSplash();
        this.sound.playSparkleGlissando(true, 6, 0.14);
        this.burstParticles(u.x, u.y - 80, 'drop', 18);
        for (let i = 0; i < 6; i++) {
          this.spawnBubble(u.x + this.rng.range(-70, 70), u.y - 70, this.rng.range(24, 46), 'rainbow');
        }
      } else if (item === 'tub_fart') {
        u.foamLevel = clamp(u.foamLevel + 0.25, 0, 1);
        this.triggerUnicornFart(u, 'bubbly');
        for (let i = 0; i < 8; i++) {
          this.spawnBubble(
            u.x - u.facing * 45 + this.rng.range(-25, 25),
            u.y - 24,
            this.rng.range(24, 52),
            'fart'
          );
        }
      } else if (item === 'sparkle_dry') {
        u.mudLevel = 0;
        u.foamLevel = 0;
        u.sparkleCleanTimer = 6.0;
        u.emotion = 'proud';
        u.emotionTimer = 2.5;
        this.sound.playFanfare();
        this.burstParticles(u.x, u.y - 45, 'sparkle', 20);
      }
    }

    this.scheduleSave();
    this.recordReaction();
  }

  // --- UNICORN INTERACTIONS & COMEDY ---

  private interactWithUnicorn(u: Unicorn, x: number, y: number): void {
    // Bedtime cozy tuck-in!
    if (this.isBedtime) {
      if (!u.tuckedIn) {
        this.tuckUnicorn(u);
      } else {
        u.squashX = 1.07;
        u.squashY = 0.94;
        this.sound.playSoftPurr();
        this.spawnBubble(u.x, u.y - 52, 26, 'dream');
        this.burstParticles(u.x, u.y - 40, 'heart', 4);
        this.recordReaction();
      }
      return;
    }

    // Concert individual musical toot-note!
    if (this.scene === 'concert') {
      const styles: FartStyle[] = ['squeaker', 'raspberry', 'bubbly', 'tuba'];
      const st = styles[u.id % styles.length];
      this.triggerUnicornFart(u, st);
      this.sound.playPentatonicNote(u.id * 2 + 2, { volume: 0.2, timber: 'marimba' });
      u.vy = -360;
      u.action = 'jump';
      this.concertFlash = 0.7;
      return;
    }

    // Salon bath scrub on tap
    if (this.scene === 'salon' && this.salonCategory === 'bath') {
      u.foamLevel = clamp(u.foamLevel + 0.22, 0, 1);
      u.mudLevel = Math.max(0, u.mudLevel - 0.3);
      u.emotion = 'giggle';
      u.emotionTimer = 1.6;
      u.squashX = 1.15;
      u.squashY = 0.86;
      this.sound.playScrubSqueak();
      this.burstParticles(x, y, 'foam', 10);
      this.spawnBubble(x, y - 24, this.rng.range(24, 42), 'soap');
      this.recordReaction();
      return;
    }

    // Check which part of the unicorn she poked: Horn/Head, Tummy, or Rump!
    const localX = (x - u.x) * u.facing;
    const localY = y - (u.y - 40 * u.scale);

    if (localX < -16 * u.scale) {
      // Poked her rump/tail -> INSTANT CHEEKY TOOT + GIGGLE!
      u.beanCount++;
      const style: FartStyle =
        u.beanCount >= 3 ? 'mega' : this.rng.pick(['squeaker', 'raspberry', 'bubbly', 'rapid', 'tuba']);
      if (u.beanCount >= 3) u.beanCount = 0;
      this.triggerUnicornFart(u, style);
    } else if (localY < -18 * u.scale) {
      // Poked her head/horn -> MAGIC HORN SPARKLES + HAPPY NEIGH!
      u.squashX = 0.86;
      u.squashY = 1.18;
      u.vy = -340;
      u.action = 'jump';
      u.emotion = 'proud';
      u.emotionTimer = 2.0;
      this.sound.playHappyNeigh(u.pitchVoice);
      this.sound.playSparkleGlissando(true, 5, 0.14);
      const hornX = u.x + u.facing * 36 * u.scale;
      const hornY = u.y - 84 * u.scale;
      this.burstParticles(hornX, hornY, 'star', 14);
      for (let i = 0; i < 3; i++) {
        this.spawnBubble(hornX + this.rng.range(-20, 20), hornY, this.rng.range(22, 40), 'rainbow');
      }
      this.recordReaction();
    } else {
      // Poked her tummy -> BIG BOUNCY GIGGLE (and cheeky surprise toot every 2nd poke!)
      u.squashX = 1.24;
      u.squashY = 0.78;
      u.vy = -380;
      u.action = 'jump';
      u.emotion = 'giggle';
      u.emotionTimer = 2.0;
      this.sound.playGiggle(u.pitchVoice);
      this.burstParticles(u.x, u.y - 36, 'heart', 8);
      u.beanCount++;
      if (u.beanCount >= 2) {
        u.pendingFartTimer = 0.24;
        u.pendingFartStyle = u.beanCount >= 4 ? 'mega' : u.favoriteFart;
        if (u.beanCount >= 4) u.beanCount = 0;
      }
      this.recordReaction();
    }
  }

  public triggerUnicornFart(u: Unicorn, style: FartStyle): void {
    const isMega = style === 'mega';
    this.sound.playFart(style, u.pitchVoice);
    this.persisted.stats.tootsGiggled++;
    this.scheduleSave();

    u.emotion = isMega ? 'blush' : 'cheeky';
    u.emotionTimer = isMega ? 3.2 : 2.1;
    u.squashX = isMega ? 0.72 : 0.84;
    u.squashY = isMega ? 1.32 : 1.2;
    u.vy = isMega ? -560 : -340;
    u.vx = u.facing * (isMega ? 240 : 110);
    u.action = isMega ? 'spin' : 'jump';
    u.actionTimer = isMega ? 1.2 : 0;

    const tailX = u.x - u.facing * 42 * u.scale;
    const tailY = u.y - 30 * u.scale;

    // Colorful rainbow fart-cloud puffs!
    const puffCount = isMega ? 26 : 10;
    for (let i = 0; i < puffCount; i++) {
      const col = RAINBOW_BANDS[i % RAINBOW_BANDS.length];
      this.particles.push({
        x: tailX + this.rng.range(-12, 12),
        y: tailY + this.rng.range(-10, 10),
        vx: -u.facing * this.rng.range(90, isMega ? 340 : 210) + this.rng.range(-40, 40),
        vy: this.rng.range(-120, 40),
        size: this.rng.range(isMega ? 18 : 12, isMega ? 44 : 26),
        color: col,
        alpha: 0.88,
        life: 0,
        maxLife: this.rng.range(0.8, isMega ? 1.7 : 1.1),
        kind: 'puff',
        rotation: this.rng.range(0, Math.PI * 2),
        vRot: this.rng.range(-3, 3),
        gravity: -40,
      });
    }

    // Poppable Fart-Bubbles!
    const bubCount = isMega ? 10 : style === 'bubbly' ? 6 : 3;
    for (let i = 0; i < bubCount; i++) {
      this.spawnBubble(
        tailX - u.facing * this.rng.range(10, 45),
        tailY + this.rng.range(-20, 10),
        this.rng.range(20, isMega ? 54 : 38),
        'fart'
      );
    }

    if (isMega) {
      this.cameraShake = 0.55;
      this.burstParticles(u.x, u.y - 40, 'confetti', 22);
      // Every other unicorn & critter bursts out giggling!
      for (const other of this.getActiveUnicorns()) {
        if (other.id !== u.id) {
          other.emotion = 'giggle';
          other.emotionTimer = 2.6;
          other.vy = -260;
          other.action = 'jump';
        }
      }
      this.sound.playGiggle(u.pitchVoice * 1.1);
    } else {
      // Cute delayed giggle right after a cheeky fart
      if (this.rng.chance(0.55)) {
        this.sound.playGiggle(u.pitchVoice);
      }
    }

    this.recordReaction();
  }

  public feedUnicorn(u: Unicorn, treat: TreatId): void {
    this.sound.playChomp();
    this.persisted.stats.treatsFed++;
    this.scheduleSave();

    u.emotion = 'eating';
    u.emotionTimer = 0.7;
    u.squashX = 1.22;
    u.squashY = 0.82;
    u.tuckedIn = false;
    this.burstParticles(u.x + u.facing * 32, u.y - 52, 'sparkle', 8);

    switch (treat) {
      case 'bean':
        // Hilarious bean stacking escalation: 1 -> raspberry, 2 -> rapid, 3+ -> MEGA RAINBOW SUPER-TOOT!
        u.beanCount++;
        u.cheekPuff = 1.0;
        u.emotion = 'cheeky';
        u.emotionTimer = 1.2;
        u.pendingFartTimer = 0.34;
        if (u.beanCount >= 3) {
          u.pendingFartStyle = 'mega';
          u.beanCount = 0;
        } else if (u.beanCount === 2) {
          u.pendingFartStyle = 'rapid';
        } else {
          u.pendingFartStyle = 'raspberry';
        }
        break;

      case 'soapberry':
        u.emotion = 'surprised';
        u.emotionTimer = 2.0;
        this.sound.playFart('bubbly', u.pitchVoice * 1.1);
        for (let i = 0; i < 11; i++) {
          this.spawnBubble(
            u.x + this.rng.range(-48, 48),
            u.y - 50 + this.rng.range(-25, 25),
            this.rng.range(24, 56),
            i % 2 === 0 ? 'rainbow' : 'soap'
          );
        }
        break;

      case 'chili':
        // Spicy loop-de-loop rocket flight with rainbow-fart exhaust!
        u.emotion = 'spicy';
        u.emotionTimer = 2.6;
        u.earSteam = 2.2;
        u.action = 'rocket';
        u.actionTimer = 2.1;
        this.sound.playFart('tuba', u.pitchVoice * 1.05);
        this.cameraShake = 0.32;
        break;

      case 'soda':
        // Inflates into a giant round giggling balloon, floats up, then zooms deflating!
        u.emotion = 'giggle';
        u.emotionTimer = 3.0;
        u.action = 'balloon';
        u.actionTimer = 2.8;
        u.balloonScale = 1.58;
        u.vy = -190;
        this.sound.playBoing(0.85);
        this.sound.playGiggle(u.pitchVoice);
        break;

      case 'cupcake':
        u.tongueOut = 2.4;
        u.emotion = 'happy';
        u.emotionTimer = 2.5;
        u.vy = -340;
        u.action = 'jump';
        this.sound.playGiggle(u.pitchVoice);
        this.burstParticles(u.x, u.y - 54, 'confetti', 20);
        this.burstParticles(u.x, u.y - 54, 'heart', 8);
        break;

      case 'giggleberry':
        u.emotion = 'giggle';
        u.emotionTimer = 3.0;
        u.action = 'dance';
        u.actionTimer = 2.6;
        this.sound.playGiggle(u.pitchVoice);
        // Makes ALL friends giggle too!
        for (const other of this.getActiveUnicorns()) {
          other.emotion = 'giggle';
          other.emotionTimer = 2.4;
          other.vy = -250;
          other.action = 'jump';
        }
        this.burstParticles(u.x, u.y - 50, 'note', 12);
        break;

      case 'icecream':
        u.emotion = 'frosty';
        u.emotionTimer = 2.4;
        this.sound.playSneeze();
        this.burstParticles(u.x + u.facing * 26, u.y - 56, 'star', 22);
        for (let i = 0; i < 4; i++) {
          this.spawnBubble(u.x + u.facing * 40, u.y - 55, this.rng.range(20, 34), 'soap');
        }
        break;

      case 'crownapple':
        u.outfit.hat = 'crown';
        u.outfit.cape = 'royal';
        this.crownPickupAvailable = false;
        u.emotion = 'proud';
        u.emotionTimer = 3.0;
        u.action = 'spin';
        u.actionTimer = 1.1;
        this.sound.playFanfare();
        this.burstParticles(u.x, u.y - 60, 'star', 22);
        for (const other of this.getActiveUnicorns()) {
          if (other.id !== u.id) {
            other.action = 'bow';
            other.actionTimer = 1.6;
          }
        }
        this.rebuildUIZones();
        break;

      case 'marshmallow':
        u.bouncyTimer = 7.0;
        u.vy = -490;
        u.action = 'jump';
        u.emotion = 'giggle';
        u.emotionTimer = 2.5;
        this.sound.playBoing(1.1);
        this.burstParticles(u.x, u.y - 20, 'foam', 14);
        break;

      case 'mooncookie':
        u.emotion = 'sleepy';
        u.emotionTimer = 3.5;
        this.sound.playYawn();
        this.sound.playPentatonicNote(4, { volume: 0.16, timber: 'lullaby' });
        for (let i = 0; i < 4; i++) {
          this.spawnBubble(u.x + this.rng.range(-30, 30), u.y - 60, this.rng.range(22, 34), 'dream');
        }
        this.burstParticles(u.x, u.y - 60, 'moon', 8);
        break;
    }

    this.recordReaction();
  }

  // --- CONCERT BOSS COMMANDS ---

  private executeConcertCommand(cmd: string): void {
    const active = this.getActiveUnicorns();
    this.concertFlash = 1.0;

    if (cmd === 'jump') {
      this.sound.playBoing(1.0);
      this.sound.playSparkleGlissando(true, 5, 0.15);
      active.forEach((u, i) => {
        u.action = 'jump';
        u.vy = -520 - (i % 2) * 80;
        u.squashX = 0.78;
        u.squashY = 1.28;
        u.emotion = 'giggle';
        u.emotionTimer = 2.0;
        this.burstParticles(u.x, u.y, 'star', 8);
      });
    } else if (cmd === 'spin') {
      this.sound.playFanfare();
      active.forEach((u) => {
        u.action = 'spin';
        u.actionTimer = 1.25;
        u.vy = -320;
        u.emotion = 'proud';
        u.emotionTimer = 2.2;
        this.burstParticles(u.x, u.y - 40, 'confetti', 10);
      });
    } else if (cmd === 'fartBand') {
      // SYNCHRONIZED MUSICAL RAINBOW FART SYMPHONY!
      const bandStyles: FartStyle[] = ['squeaker', 'raspberry', 'bubbly', 'tuba'];
      active.forEach((u, i) => {
        u.pendingFartTimer = 0.06 + i * 0.22;
        u.pendingFartStyle = i === active.length - 1 ? 'mega' : bandStyles[i % bandStyles.length];
        u.emotion = 'cheeky';
        u.emotionTimer = 2.6;
        u.cheekPuff = 1.0;
      });
      this.cameraShake = 0.45;
    } else if (cmd === 'bubbleCannon') {
      this.sound.playBubbleBlow();
      this.sound.playSparkleGlissando(true, 6, 0.15);
      for (let i = 0; i < 18; i++) {
        this.spawnBubble(
          this.rng.range(this.layout.width * 0.12, this.layout.width * 0.88),
          this.layout.groundY - 40,
          this.rng.range(24, 58),
          i % 3 === 0 ? 'rainbow' : 'soap'
        );
      }
      active.forEach((u) => {
        u.emotion = 'giggle';
        u.emotionTimer = 2.2;
        u.vy = -260;
        u.action = 'jump';
      });
    } else if (cmd === 'peekaboo') {
      this.sound.playGiggle(1.1);
      active.forEach((u) => {
        u.action = 'hide';
        u.actionTimer = 1.6;
        u.emotion = 'cheeky';
        u.emotionTimer = 2.2;
        this.burstParticles(u.x, u.y - 40, 'puff', 8);
      });
    }

    this.recordReaction();
  }

  // --- CASTLE EGGS & MAGIC CAULDRON ---

  private tapEgg(egg: MysteryEgg): void {
    egg.taps++;
    egg.wobbleVel = (egg.taps % 2 === 0 ? 1 : -1) * (10 + egg.taps * 4);
    this.sound.playEggTap(egg.taps);
    this.burstParticles(egg.x, egg.y - 26, 'sparkle', 7);

    if (egg.taps >= 3) {
      egg.hatched = true;
      egg.respawnTimer = 6.5;
      this.sound.playFanfare();
      this.sound.playGiggle(1.22);
      this.burstParticles(egg.x, egg.y - 24, 'confetti', 22);
      this.burstParticles(egg.x, egg.y - 24, 'star', 14);
      this.spawnCritter(egg.critterKind, egg.x, egg.y - 10, true);
      this.persisted.stats.crittersHatched++;
      this.scheduleSave();
    }
    this.recordReaction();
  }

  private spawnCritter(kind: CritterKind, x: number, y: number, announce: boolean): void {
    // Keep at most 8 companions (replace oldest if she hatches even more!)
    if (this.critters.length >= 8) {
      const existing = this.critters.find((c) => c.kind === kind);
      if (existing) {
        existing.x = x;
        existing.y = y;
        existing.vy = -300;
        existing.squash = 1.35;
        return;
      }
      this.critters.shift();
    }
    const hues: Record<CritterKind, number> = {
      dragon: 155,
      cloudcat: 215,
      frogprince: 115,
      duckling: 48,
      narwhal: 195,
      bunny: 335,
      jellycorn: 285,
      babyPega: 310,
    };
    this.critters.push({
      id: this.nextId++,
      kind,
      x,
      y,
      vx: this.rng.range(-80, 80),
      vy: announce ? -340 : 0,
      facing: this.rng.chance(0.5) ? 1 : -1,
      bouncePhase: this.rng.range(0, Math.PI * 2),
      squash: announce ? 1.35 : 1,
      actionTimer: announce ? 1.8 : 0,
      sneezeTimer: this.rng.range(4, 10),
      hue: hues[kind],
    });
  }

  private tapCritter(c: Critter): void {
    c.vy = -320;
    c.squash = 1.38;
    c.actionTimer = 1.4;
    if (c.kind === 'dragon') {
      this.sound.playSneeze();
      for (let i = 0; i < 4; i++) {
        this.spawnBubble(c.x + c.facing * 24, c.y - 24, this.rng.range(18, 36), 'rainbow');
      }
    } else if (c.kind === 'frogprince') {
      this.sound.playFart('bubbly', 1.25);
      this.spawnBubble(c.x, c.y - 30, 38, 'fart');
    } else if (c.kind === 'duckling') {
      this.sound.playFart('squeaker', 1.35);
      this.burstParticles(c.x, c.y - 20, 'drop', 10);
    } else if (c.kind === 'narwhal') {
      this.sound.playSparkleGlissando(true, 5, 0.14);
      this.burstParticles(c.x, c.y - 28, 'star', 12);
    } else {
      this.sound.playGiggle(1.3);
      this.burstParticles(c.x, c.y - 22, 'heart', 8);
    }
    this.recordReaction();
  }

  private tossCauldronIngredient(ing: IngredientId, fromX: number, fromY: number): void {
    const caul = this.getCauldronPos();
    this.cauldron.ingredients.push(ing);
    this.cauldron.swirlColor = INGREDIENT_COLORS[ing];
    this.cauldron.splashAmount = 1.0;
    this.sound.playSplash();
    this.burstParticles(fromX, fromY, 'sparkle', 6);
    this.burstParticles(caul.x, caul.y - 24, 'drop', 12);

    if (this.cauldron.ingredients.length >= 2) {
      this.castCauldronSpell();
    }
    this.recordReaction();
  }

  private tapCauldron(): void {
    if (this.cauldron.ingredients.length === 0) {
      // Even tapping an empty cauldron adds a surprise sparkle ingredient & bubbles!
      this.cauldron.ingredients.push(this.rng.pick(INGREDIENT_LIST));
    }
    this.castCauldronSpell();
    this.recordReaction();
  }

  private castCauldronSpell(): void {
    const ings = this.cauldron.ingredients;
    let spell: SpellEffectId = 'bubbleStorm';

    if (ings.includes('chiliBean')) {
      spell = ings.includes('cloudFluff') ? 'zeroGravity' : 'fartTornado';
    } else if (ings.includes('cloudFluff')) {
      spell = 'zeroGravity';
    } else if (ings.includes('crownJewel')) {
      spell = 'crownRain';
    } else if (ings.includes('giggleBerry')) {
      spell = 'giantHeads';
    } else if (ings.includes('musicNote')) {
      spell = 'rainbowDisco';
    } else if (ings.includes('glitterStar')) {
      spell = 'tinyTeacup';
    } else if (ings.includes('soapBubble')) {
      spell = 'bubbleStorm';
    } else {
      spell = 'jellyBounce';
    }

    this.cauldron.ingredients = [];
    this.cauldron.eruptTimer = 1.8;
    this.activeSpell = { kind: spell, timer: 9.5, duration: 9.5 };
    this.persisted.stats.spellsCast++;
    this.scheduleSave();

    const caul = this.getCauldronPos();
    this.sound.playMagicSpell();
    this.cameraShake = 0.4;
    this.burstParticles(caul.x, caul.y - 34, 'star', 24);
    this.burstParticles(caul.x, caul.y - 34, 'confetti', 20);

    // Immediate spell spectacle!
    if (spell === 'fartTornado') {
      for (const u of this.getActiveUnicorns()) {
        this.triggerUnicornFart(u, 'rapid');
      }
    } else if (spell === 'bubbleStorm' || spell === 'zeroGravity') {
      for (let i = 0; i < 16; i++) {
        this.spawnBubble(
          caul.x + this.rng.range(-260, 260),
          caul.y - this.rng.range(20, 140),
          this.rng.range(26, 56),
          'rainbow'
        );
      }
      for (const u of this.getActiveUnicorns()) {
        u.vy = -380;
        u.action = 'jump';
        u.emotion = 'giggle';
        u.emotionTimer = 3.0;
      }
    } else if (spell === 'crownRain') {
      for (const u of this.getActiveUnicorns()) {
        u.outfit.hat = 'crown';
        u.emotion = 'proud';
        u.emotionTimer = 3.5;
        u.vy = -320;
        u.action = 'jump';
      }
    } else {
      for (const u of this.getActiveUnicorns()) {
        u.vy = -420;
        u.action = 'spin';
        u.actionTimer = 1.2;
        u.emotion = 'giggle';
        u.emotionTimer = 3.2;
      }
    }
  }

  // --- WORLD PROPS: BUBBLES, CLOUDS, SUN, POND, TOADSTOOLS, GROUND ---

  public spawnBubble(
    x: number,
    y: number,
    radius: number,
    kind: Bubble['kind']
  ): Bubble {
    const b: Bubble = {
      id: this.nextId++,
      x,
      y,
      vx: this.rng.range(-24, 24),
      vy: this.rng.range(-56, -24),
      radius: Math.max(10, radius * 0.4),
      maxRadius: radius,
      wobblePhase: this.rng.range(0, Math.PI * 2),
      wobbleAmp: this.rng.range(0.06, 0.14),
      hueShift: this.rng.range(0, 360),
      kind,
      trappedUnicornId: null,
      life: 0,
      maxLife: kind === 'dream' ? 11 : this.rng.range(12, 18),
      popping: false,
      popProgress: 0,
    };
    this.bubbles.push(b);
    if (this.bubbles.length > 42) {
      const oldest = this.bubbles.find((ob) => ob.trappedUnicornId === null);
      if (oldest) {
        this.bubbles = this.bubbles.filter((ob) => ob.id !== oldest.id);
      }
    }
    return b;
  }

  public popBubble(b: Bubble): void {
    if (b.popping) return;
    b.popping = true;
    b.popProgress = 0.01;
    this.persisted.stats.bubblesPopped++;
    this.scheduleSave();

    const sizeNorm = clamp((b.radius - 18) / 48, 0, 1);
    this.sound.playBubblePop(sizeNorm);
    if (b.kind === 'fart') {
      this.sound.playFart('squeaker', 1.2 + this.rng.range(-0.15, 0.25));
    }

    this.burstParticles(b.x, b.y, b.kind === 'dream' ? 'star' : 'sparkle', 10);
    this.particles.push({
      x: b.x,
      y: b.y,
      vx: 0,
      vy: 0,
      size: b.radius,
      color: b.kind === 'fart' ? '#ffb3e6' : '#ffffff',
      alpha: 0.9,
      life: 0,
      maxLife: 0.28,
      kind: 'ring',
      rotation: 0,
      vRot: 0,
      gravity: 0,
    });

    // Release trapped giggling unicorn!
    if (b.trappedUnicornId !== null) {
      const u = this.unicorns[b.trappedUnicornId];
      if (u) {
        u.trappedBubbleId = null;
        u.action = 'jump';
        u.vy = -140;
        u.emotion = 'giggle';
        u.emotionTimer = 2.2;
        this.sound.playGiggle(u.pitchVoice);
        this.sound.playFart('squeaker', u.pitchVoice * 1.15);
      }
      b.trappedUnicornId = null;
    }

    this.recordReaction();
  }

  private tapSunOrMoon(): void {
    this.sunBounce = 1.0;
    const sun = this.getSunPos();

    if (this.dayProgress > 0.78) {
      // Twinkling Crescent Moon lullaby!
      this.sound.playSparkleGlissando(false, 5, 0.14);
      this.burstParticles(sun.x, sun.y, 'star', 16);
      for (let i = 0; i < 4; i++) {
        this.spawnBubble(sun.x + this.rng.range(-45, 45), sun.y + 30, 26, 'dream');
      }
    } else {
      // Cool Sunglass Sun!
      this.sunCoolTimer = 4.5;
      this.sound.playFanfare();
      this.burstParticles(sun.x, sun.y, 'star', 16);
      for (const u of this.getActiveUnicorns()) {
        u.action = 'dance';
        u.actionTimer = 2.2;
        u.emotion = 'happy';
        u.emotionTimer = 2.5;
      }
    }
    this.recordReaction();
  }

  private tapCloud(cl: CloudProp, cx: number, cy: number): void {
    cl.puff = 1.0;
    cl.blush = 1.0;

    if (this.scene === 'concert') {
      // Playable Xylophone Cloud!
      this.sound.playPentatonicNote(cl.noteIndex + 2, { volume: 0.24, timber: 'marimba' });
      this.burstParticles(cx, cy + 12, 'note', 6);
      this.burstParticles(cx, cy + 12, 'sparkle', 8);
      for (const u of this.getActiveUnicorns()) {
        u.squashX = 1.14;
        u.squashY = 0.88;
        u.vy = Math.min(u.vy, -190);
      }
      this.concertFlash = 0.55;
      this.recordReaction();
      return;
    }

    // Meadow/Castle cheeky cloud sneeze or cloud-fart!
    if (this.rng.chance(0.45)) {
      cl.faceMood = 'silly';
      this.sound.playFart(this.rng.pick(['squeaker', 'raspberry', 'bubbly']), 0.95);
      for (let i = 0; i < 4; i++) {
        this.spawnBubble(cx + this.rng.range(-35, 35), cy + 24, this.rng.range(24, 44), 'fart');
      }
      this.burstParticles(cx, cy + 20, 'puff', 10);
    } else {
      cl.sneezeTimer = 1.2;
      cl.faceMood = 'happy';
      this.sound.playSneeze();
      this.burstParticles(cx, cy + 26, 'confetti', 16);
      for (let i = 0; i < 4; i++) {
        this.spawnBubble(cx + this.rng.range(-40, 40), cy + 28, this.rng.range(22, 42), 'rainbow');
      }
    }
    this.recordReaction();
  }

  private splashPond(x: number, y: number): void {
    this.sound.playSplash();
    this.sound.playBubbleBlow();
    this.burstParticles(x, y - 8, 'drop', 14);

    // Launch a cluster of giant shimmering bubbles (occasionally trapping a giggling unicorn!)
    for (let i = 0; i < 5; i++) {
      const b = this.spawnBubble(
        x + this.rng.range(-40, 40),
        y - 18,
        i === 0 ? this.rng.range(52, 66) : this.rng.range(24, 44),
        i === 0 ? 'rainbow' : 'soap'
      );
      b.vy = this.rng.range(-90, -45);
    }

    // If a unicorn is nearby and free, scoop her up in a giant floating bubble!
    if (!this.isBedtime) {
      const freeU = this.getActiveUnicorns().find(
        (u) => u.trappedBubbleId === null && u.action !== 'rocket' && u.action !== 'balloon'
      );
      if (freeU && this.rng.chance(0.42)) {
        const bigB = this.spawnBubble(freeU.x, freeU.y - 44, 72 * freeU.scale, 'rainbow');
        bigB.trappedUnicornId = freeU.id;
        bigB.vy = -52;
        freeU.trappedBubbleId = bigB.id;
        freeU.action = 'bubbleTrapped';
        freeU.emotion = 'giggle';
        freeU.emotionTimer = 5.0;
        this.sound.playGiggle(freeU.pitchVoice);
      }
    }

    this.recordReaction();
  }

  private tapToadstool(t: ToadstoolProp, tx: number, ty: number): void {
    t.inflate = 1.0;
    t.bounceVel = 8;
    t.frogPeek = 2.6;
    if (this.scene === 'concert') {
      this.sound.playPentatonicNote(t.noteIndex, { volume: 0.26, timber: 'marimba' });
      this.sound.playBoing(0.85 + t.id * 0.16);
      this.burstParticles(tx, ty - 28, 'note', 8);
    } else {
      this.sound.playBoing(0.9 + t.id * 0.14);
      this.sound.playFart(t.id === 1 ? 'squeaker' : 'tuba', 1.0 + t.id * 0.12);
      this.burstParticles(tx, ty - 28, 'puff', 8);
      this.spawnBubble(tx, ty - 42, 34, 'fart');
    }
    this.recordReaction();
  }

  private tapMeadowGround(x: number, y: number): void {
    // Sprout/spin a happy flower & call the nearest unicorn to trot over!
    const noteIdx = Math.floor(clamp(x / this.layout.width, 0, 1) * 7);
    this.sound.playPentatonicNote(noteIdx, {
      volume: this.isBedtime ? 0.11 : 0.18,
      timber: this.isBedtime ? 'lullaby' : 'marimba',
    });
    this.burstParticles(x, y - 6, this.isBedtime ? 'star' : 'sparkle', 8);

    // Find nearest flower and make it bloom-spin, or spawn a new one
    let nearestF: FlowerProp | null = null;
    let bestD = 70;
    for (const f of this.flowers) {
      const fx = f.xNorm * this.layout.width;
      const d = Math.abs(fx - x);
      if (d < bestD) {
        bestD = d;
        nearestF = f;
      }
    }
    if (nearestF) {
      nearestF.spin = 1.0;
      nearestF.bloom = 1.45;
    } else if (this.flowers.length < 24) {
      this.flowers.push({
        xNorm: clamp(x / this.layout.width, 0.04, 0.96),
        yOffset: clamp(y - this.layout.groundY, -10, 34),
        scale: 1.0,
        hue: this.rng.range(0, 360),
        swayPhase: 0,
        bloom: 1.5,
        spin: 1.0,
      });
    }

    if (!this.isBedtime && this.scene !== 'salon') {
      const u = this.findNearestUnicorn(x, y);
      if (u && (u.action === 'idle' || u.action === 'walk')) {
        u.targetX = clamp(x, 76, this.layout.width - 76);
        u.action = 'walk';
        u.facing = u.targetX >= u.x ? 1 : -1;
      }
    }
    this.recordReaction();
  }

  private inviteUnicornToSlideRainbow(rb: RainbowRibbon): void {
    const candidate = this.getActiveUnicorns().find(
      (u) => u.action === 'idle' || u.action === 'walk'
    );
    if (!candidate) return;
    candidate.action = 'slide';
    candidate.slideRainbowId = rb.id;
    candidate.slideT = 0;
    candidate.emotion = 'giggle';
    candidate.emotionTimer = 2.6;
    this.sound.playHappyNeigh(candidate.pitchVoice);
  }

  private tuckNextUnicorn(): void {
    const next = this.getActiveUnicorns().find((u) => !u.tuckedIn);
    if (next) {
      this.tuckUnicorn(next);
    } else {
      // Everyone already tucked -> gentle lullaby ripple!
      const bed = this.getBedPos();
      this.sound.playSoftPurr();
      this.sound.playPentatonicNote(4, { volume: 0.13, timber: 'lullaby' });
      this.spawnBubble(bed.x + this.rng.range(-70, 70), bed.y - 30, 26, 'dream');
      this.burstParticles(bed.x, bed.y - 24, 'star', 8);
      this.recordReaction();
    }
  }

  private tuckUnicorn(u: Unicorn): void {
    const bed = this.getBedPos();
    const active = this.getActiveUnicorns();
    const idx = active.indexOf(u);
    const offset =
      active.length <= 1 ? 0 : (idx / (active.length - 1) - 0.5) * bed.rx * 1.15;

    u.tuckedIn = true;
    u.action = 'tucked';
    u.x = bed.x + offset;
    u.y = bed.y - 10;
    u.vx = 0;
    u.vy = 0;
    u.rotation = 0;
    u.emotion = 'sleeping';
    u.emotionTimer = 999;

    this.sound.playYawn();
    this.sound.playPentatonicNote(5, { volume: 0.13, timber: 'lullaby' });
    this.burstParticles(u.x, u.y - 34, 'star', 10);
    this.spawnBubble(u.x, u.y - 45, 28, 'dream');

    if (active.every((au) => au.tuckedIn)) {
      this.allTuckedIn = true;
      this.sound.playSparkleGlissando(false, 6, 0.11);
      this.rebuildUIZones();
    }
    this.recordReaction();
  }

  private findNearestUnicorn(x: number, y: number): Unicorn | null {
    const active = this.getActiveUnicorns();
    let best: Unicorn | null = null;
    let bestD = Infinity;
    for (const u of active) {
      const d = dist(x, y, u.x, u.y - 40);
      if (d < bestD) {
        bestD = d;
        best = u;
      }
    }
    return best;
  }

  public burstParticles(
    x: number,
    y: number,
    kind: Particle['kind'],
    count: number
  ): void {
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 260) this.particles.shift();
      const angle = this.rng.range(0, Math.PI * 2);
      const speed = this.rng.range(50, kind === 'confetti' ? 260 : 190);
      let color = this.rng.pick(RAINBOW_BANDS);
      if (kind === 'mud') color = this.rng.pick(['#8f6046', '#a87556', '#d689b8']);
      if (kind === 'foam') color = '#ffffff';
      if (kind === 'heart') color = this.rng.pick(['#ff7eb3', '#ff5e9c', '#ffa3cc']);
      if (kind === 'moon') color = '#fff0a6';

      this.particles.push({
        x: x + this.rng.range(-8, 8),
        y: y + this.rng.range(-8, 8),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (kind === 'confetti' ? 90 : 40),
        size: this.rng.range(kind === 'foam' ? 10 : 7, kind === 'foam' ? 24 : 16),
        color,
        alpha: 1,
        life: 0,
        maxLife: this.rng.range(0.55, 1.25),
        kind,
        rotation: this.rng.range(0, Math.PI * 2),
        vRot: this.rng.range(-5, 5),
        gravity:
          kind === 'sparkle' || kind === 'star' || kind === 'heart' || kind === 'moon' || kind === 'note'
            ? -35
            : kind === 'foam'
            ? -20
            : 260,
      });
    }
  }

  public spawnRipple(x: number, y: number, color: string, maxRadius: number): void {
    this.ripples.push({ x, y, radius: 6, maxRadius, alpha: 0.85, color });
    if (this.ripples.length > 24) this.ripples.shift();
  }

  // --- MAIN DETERMINISTIC SIMULATION STEP ---

  public step(rawDt: number): void {
    const dt = clamp(rawDt, 0.001, 0.05);
    this.simTime += dt;
    this.crownBobPhase += dt * 2.6;
    this.concertBeatPhase += dt * 3.8;
    if (this.sceneTransition > 0) this.sceneTransition = Math.max(0, this.sceneTransition - dt * 3.2);
    if (this.cameraShake > 0) this.cameraShake = Math.max(0, this.cameraShake - dt * 2.0);
    if (this.sunCoolTimer > 0) this.sunCoolTimer = Math.max(0, this.sunCoolTimer - dt);
    if (this.sunBounce > 0) this.sunBounce = Math.max(0, this.sunBounce - dt * 3.0);
    if (this.concertFlash > 0) this.concertFlash = Math.max(0, this.concertFlash - dt * 2.2);

    // Debounced localStorage save
    if (this.saveDebounce > 0) {
      this.saveDebounce -= dt;
      if (this.saveDebounce <= 0) {
        this.flushSave();
      }
    }

    // Parent corner continuous 2.0-second adult hold
    if (this.parentHoldPointerId !== null && !this.parentModalOpen) {
      this.parentHoldProgress = clamp(this.parentHoldProgress + dt / 2.0, 0, 1);
      if (this.parentHoldProgress >= 1) {
        this.parentHoldPointerId = null;
        this.parentHoldProgress = 0;
        if (this.onOpenParentGate) {
          this.onOpenParentGate();
        }
      }
    }

    // Day -> Golden Hour -> Sunset -> Starlight Bedtime Progression
    const sessionMins = this.persisted.settings.sessionMinutes;
    if (sessionMins > 0) {
      const rate = 1 / (sessionMins * 60);
      this.dayProgress = clamp(this.dayProgress + dt * rate, 0, 1);
      if (this.dayProgress >= 0.92 && !this.isBedtime) {
        this.isBedtime = true;
        this.sound.playYawn();
        for (const u of this.getActiveUnicorns()) {
          u.emotion = 'sleepy';
          u.emotionTimer = 12;
        }
        this.rebuildUIZones();
      }
    }

    if (this.isBedtime) {
      this.bedPillowAlpha = clamp(this.bedPillowAlpha + dt * 0.9, 0, 1);
    } else {
      this.bedPillowAlpha = clamp(this.bedPillowAlpha - dt * 1.6, 0, 1);
    }

    // Gentle music-box / twilight lullaby ticker
    this.sound.tickAmbience(dt, clamp((this.dayProgress - 0.65) / 0.35, 0, 1), this.allTuckedIn);

    // Active Cauldron Spell timer
    if (this.activeSpell.kind !== 'none') {
      this.activeSpell.timer -= dt;
      if (this.activeSpell.kind === 'bubbleStorm' && this.rng.chance(dt * 5)) {
        this.spawnBubble(
          this.rng.range(60, this.layout.width - 60),
          this.layout.groundY,
          this.rng.range(24, 52),
          'rainbow'
        );
      }
      if (this.activeSpell.kind === 'crownRain' && this.rng.chance(dt * 8)) {
        this.burstParticles(this.rng.range(60, this.layout.width - 60), 20, 'star', 2);
      }
      if (this.activeSpell.timer <= 0) {
        this.activeSpell.kind = 'none';
      }
    }

    // Cauldron visual animation
    this.cauldron.bubblePhase += dt * 4.5;
    if (this.cauldron.splashAmount > 0) {
      this.cauldron.splashAmount = Math.max(0, this.cauldron.splashAmount - dt * 2.5);
    }
    if (this.cauldron.eruptTimer > 0) {
      this.cauldron.eruptTimer = Math.max(0, this.cauldron.eruptTimer - dt);
    }

    // Button bounce decay
    for (const [k, v] of this.buttonBounce.entries()) {
      const nv = Math.max(0, v - dt * 4.2);
      if (nv <= 0.001) this.buttonBounce.delete(k);
      else this.buttonBounce.set(k, nv);
    }
    for (const z of this.uiZones) {
      z.bounce = this.buttonBounce.get(z.id) || 0;
    }

    // Active pointer cooldowns
    for (const p of this.pointers.values()) {
      if (p.trailTimer > 0) p.trailTimer -= dt;
    }

    // Gentle ambient soap bubbles drifting occasionally in Meadow
    this.autoBubbleTimer -= dt;
    if (this.autoBubbleTimer <= 0) {
      this.autoBubbleTimer = this.isBedtime ? 4.5 : 3.4;
      if (this.scene === 'meadow' && this.bubbles.length < 14) {
        const pond = this.getPondBounds();
        this.spawnBubble(
          pond.x + this.rng.range(-pond.rx * 0.5, pond.rx * 0.5),
          pond.y - 16,
          this.rng.range(26, 48),
          this.isBedtime ? 'dream' : 'soap'
        );
      }
    }

    this.stepUnicorns(dt);
    this.stepCritters(dt);
    this.stepEggs(dt);
    this.stepBubbles(dt);
    this.stepRainbows(dt);
    this.stepFlyingTreats(dt);
    this.stepWorldProps(dt);
    this.stepParticlesAndRipples(dt);
    this.stepIdleHint(dt);
  }

  private stepUnicorns(dt: number): void {
    const { width, groundY } = this.layout;
    const isZeroG = this.activeSpell.kind === 'zeroGravity';
    const grav = isZeroG ? 140 : 1080;

    for (const u of this.getActiveUnicorns()) {
      u.breathPhase += dt * (u.tuckedIn ? 1.5 : 2.8);
      u.maneWave += dt * 4.2;

      // Target scale (Tiny Teacup spell vs normal)
      const spellScale = this.activeSpell.kind === 'tinyTeacup' ? 0.62 : 1.0;
      u.scale = lerp(u.scale, u.baseScale * spellScale, clamp(dt * 5, 0, 1));

      // Elastic squash-and-stretch spring back to 1
      u.squashX = lerp(u.squashX, 1, clamp(dt * 11, 0, 1));
      u.squashY = lerp(u.squashY, 1, clamp(dt * 11, 0, 1));

      if (u.tongueOut > 0) u.tongueOut = Math.max(0, u.tongueOut - dt);
      if (u.cheekPuff > 0) u.cheekPuff = Math.max(0, u.cheekPuff - dt * 1.4);
      if (u.earSteam > 0) {
        u.earSteam = Math.max(0, u.earSteam - dt);
        if (this.rng.chance(dt * 14)) {
          this.burstParticles(u.x, u.y - 72 * u.scale, 'puff', 1);
        }
      }
      if (u.sparkleCleanTimer > 0) {
        u.sparkleCleanTimer = Math.max(0, u.sparkleCleanTimer - dt);
        if (this.rng.chance(dt * 6)) {
          this.burstParticles(
            u.x + this.rng.range(-40, 40),
            u.y - this.rng.range(16, 75),
            'sparkle',
            1
          );
        }
      }
      if (u.bouncyTimer > 0) u.bouncyTimer = Math.max(0, u.bouncyTimer - dt);

      // Blink animation
      if (u.emotion === 'sleeping') {
        u.blinkOpen = lerp(u.blinkOpen, 0, dt * 6);
        u.snoreTimer -= dt;
        if (u.snoreTimer <= 0) {
          u.snoreTimer = this.rng.range(3.2, 5.4);
          this.spawnBubble(u.x + u.facing * 26, u.y - 54, 19, 'dream');
        }
      } else {
        u.blinkTimer -= dt;
        if (u.blinkTimer <= 0) {
          u.blinkOpen = 0;
          if (u.blinkTimer <= -0.14) {
            u.blinkOpen = 1;
            u.blinkTimer = this.rng.range(2.2, 5.2);
          }
        } else {
          u.blinkOpen = lerp(u.blinkOpen, u.emotion === 'sleepy' ? 0.55 : 1, dt * 14);
        }
      }

      // Emotion timer decay
      if (u.emotionTimer > 0 && u.emotion !== 'sleeping') {
        u.emotionTimer -= dt;
        if (u.emotionTimer <= 0) {
          u.emotion = this.isBedtime ? 'sleepy' : 'happy';
        }
      }

      // Pending comedic fart timer!
      if (u.pendingFartTimer > 0) {
        u.pendingFartTimer -= dt;
        if (u.pendingFartTimer <= 0) {
          this.triggerUnicornFart(u, u.pendingFartStyle);
        }
      }

      // Skip motion physics for tucked or salon unicorn (except gentle bounce)
      if (u.action === 'tucked') {
        u.rotation = lerp(u.rotation, 0, dt * 6);
        continue;
      }

      // Action state machine
      if (u.action === 'bubbleTrapped') {
        const b = this.bubbles.find((ob) => ob.id === u.trappedBubbleId && !ob.popping);
        if (b) {
          u.x = lerp(u.x, b.x, dt * 10);
          u.y = lerp(u.y, b.y + 28 * u.scale, dt * 10);
          u.rotation = Math.sin(this.simTime * 3.5 + u.id) * 0.22;
        } else {
          u.trappedBubbleId = null;
          u.action = 'jump';
          u.vy = -120;
        }
        continue;
      }

      if (u.action === 'slide') {
        const rb = this.rainbows.find((r) => r.id === u.slideRainbowId);
        if (rb && rb.points.length >= 2) {
          u.slideT += dt * 0.55;
          if (u.slideT >= 1) {
            u.action = 'jump';
            u.slideRainbowId = null;
            u.vy = -260;
            u.rotation = 0;
            this.triggerUnicornFart(u, 'squeaker');
          } else {
            const idxF = u.slideT * (rb.points.length - 1);
            const i0 = Math.floor(idxF);
            const i1 = Math.min(rb.points.length - 1, i0 + 1);
            const frac = idxF - i0;
            const ptX = lerp(rb.points[i0].x, rb.points[i1].x, frac);
            const ptY = lerp(rb.points[i0].y, rb.points[i1].y, frac);
            const dx = rb.points[i1].x - rb.points[i0].x;
            const dy = rb.points[i1].y - rb.points[i0].y;
            if (Math.abs(dx) > 1) u.facing = dx >= 0 ? 1 : -1;
            u.x = ptX;
            u.y = ptY + 14;
            u.rotation = clamp(Math.atan2(dy, Math.abs(dx) + 20) * u.facing * 0.45, -0.5, 0.5);
            if (this.rng.chance(dt * 18)) {
              this.burstParticles(u.x, u.y - 12, 'sparkle', 1);
            }
          }
          continue;
        } else {
          u.action = 'jump';
          u.slideRainbowId = null;
        }
      }

      if (u.action === 'rocket') {
        // Hilarious spicy rainbow-fart loop-de-loop around the whole screen!
        u.actionTimer -= dt;
        const t = 1 - clamp(u.actionTimer / 2.1, 0, 1);
        const angle = t * Math.PI * 2;
        const cx = width * 0.5;
        const cy = groundY * 0.52;
        const rx = Math.min(width * 0.34, 340);
        const ry = Math.min(groundY * 0.36, 200);
        const nx = cx + Math.cos(angle) * rx;
        const ny = cy - Math.sin(angle) * ry;
        u.facing = nx >= u.x ? 1 : -1;
        u.x = nx;
        u.y = ny;
        u.rotation = Math.sin(angle * 2) * 0.35;
        if (this.rng.chance(dt * 30)) {
          this.particles.push({
            x: u.x - u.facing * 32,
            y: u.y - 20,
            vx: -u.facing * 80 + this.rng.range(-30, 30),
            vy: this.rng.range(-30, 30),
            size: this.rng.range(14, 28),
            color: this.rng.pick(RAINBOW_BANDS),
            alpha: 0.85,
            life: 0,
            maxLife: 0.7,
            kind: 'puff',
            rotation: 0,
            vRot: 2,
            gravity: -20,
          });
        }
        if (u.actionTimer <= 0) {
          u.action = 'jump';
          u.vy = -120;
          u.rotation = 0;
          this.sound.playGiggle(u.pitchVoice);
        }
        continue;
      }

      if (u.action === 'balloon') {
        u.actionTimer -= dt;
        if (u.actionTimer > 1.1) {
          // Inflated & floating up gently!
          u.y = Math.max(120, u.y - 95 * dt);
          u.x += Math.sin(this.simTime * 4 + u.id) * 45 * dt;
          u.rotation = Math.sin(this.simTime * 3) * 0.15;
          if (u.actionTimer <= 1.15 && u.actionTimer + dt > 1.15) {
            this.sound.playFart('balloon', u.pitchVoice);
          }
        } else {
          // Deflating whizzing back down!
          u.balloonScale = lerp(u.balloonScale, 1.0, dt * 4.5);
          u.x = clamp(u.x + Math.cos(this.simTime * 19) * 320 * dt, 70, width - 70);
          u.y = lerp(u.y, groundY - 12, dt * 2.8);
          u.rotation += dt * 10;
          if (this.rng.chance(dt * 22)) {
            this.burstParticles(u.x, u.y - 20, 'puff', 1);
          }
        }
        if (u.actionTimer <= 0) {
          u.balloonScale = 1.0;
          u.rotation = 0;
          u.action = 'idle';
          u.y = groundY - 12;
          u.squashX = 1.25;
          u.squashY = 0.78;
        }
        continue;
      }

      if (u.action === 'spin') {
        u.actionTimer -= dt;
        u.rotation += dt * 11 * u.facing;
        u.vy += grav * dt;
        u.y += u.vy * dt;
        const minSkyY = this.layout.isCompact ? 95 : 138;
        if (u.y < minSkyY) {
          u.y = minSkyY;
          if (u.vy < 0) u.vy = Math.abs(u.vy) * 0.25;
        }
        u.x = clamp(u.x + u.vx * dt, 70, width - 70);
        if (u.y >= groundY - 12) {
          u.y = groundY - 12;
          u.vy = 0;
          u.vx *= 0.7;
        }
        if (u.actionTimer <= 0) {
          u.rotation = 0;
          u.action = 'idle';
        }
        continue;
      }

      if (u.action === 'dance' || u.action === 'bow' || u.action === 'hide') {
        u.actionTimer -= dt;
        u.walkPhase += dt * 10;
        if (u.action === 'dance') {
          u.rotation = Math.sin(this.simTime * 10 + u.id) * 0.16;
          if (u.y >= groundY - 12 && Math.sin(this.simTime * 9 + u.id) > 0.85) {
            u.vy = -210;
          }
        }
        u.vy += grav * dt;
        u.y = Math.min(groundY - 12, u.y + u.vy * dt);
        if (u.y >= groundY - 12) u.vy = 0;
        if (u.actionTimer <= 0) {
          u.action = 'idle';
          u.rotation = 0;
        }
        continue;
      }

      // Standard physics (idle / walk / jump)
      if (this.scene !== 'salon') {
        if (u.action === 'walk') {
          const dx = u.targetX - u.x;
          if (Math.abs(dx) < 12) {
            u.action = 'idle';
            u.vx = 0;
          } else {
            u.facing = dx >= 0 ? 1 : -1;
            const speed = this.isBedtime ? 72 : 165;
            u.vx = u.facing * speed;
            u.x = clamp(u.x + u.vx * dt, 66, width - 66);
            u.walkPhase += dt * (this.isBedtime ? 5 : 10);
          }
        } else if (u.action === 'idle') {
          // Gentle autonomous meadow wandering occasionally so the world feels alive
          if (!this.isBedtime && this.scene === 'meadow' && this.rng.chance(dt * 0.22)) {
            u.targetX = this.rng.range(width * 0.15, width * 0.75);
            u.action = 'walk';
          }
        }
      }

      u.vy += grav * dt;
      u.y += u.vy * dt;
      // Soft upper sky ceiling so zero-gravity & mega-fart leaps stay gloriously framed!
      const minSkyY = this.layout.isCompact ? 95 : 138;
      if (u.y < minSkyY) {
        u.y = minSkyY;
        if (u.vy < 0) u.vy = Math.abs(u.vy) * 0.25;
      }
      if (u.action === 'jump') {
        u.x = clamp(u.x + u.vx * dt, 66, width - 66);
        u.vx *= Math.pow(0.25, dt);
      }

      const portraitRowOffset =
        this.layout.isPortrait && this.scene === 'meadow' ? (u.id % 2 === 0 ? -18 : 24) : 0;
      const floorY =
        this.scene === 'salon'
          ? groundY - 22
          : this.scene === 'concert'
          ? groundY - 26
          : groundY - 12 + portraitRowOffset;
      if (u.y >= floorY) {
        if (u.vy > 140) {
          u.squashX = 1.22;
          u.squashY = 0.8;
          if (u.bouncyTimer > 0 || this.activeSpell.kind === 'jellyBounce') {
            u.vy = -Math.min(480, u.vy * 0.78);
            this.sound.playBoing(1.0 + this.rng.range(-0.1, 0.15));
            continue;
          }
        }
        u.y = floorY;
        u.vy = 0;
        if (u.action === 'jump') u.action = 'idle';
      }
      u.rotation = lerp(u.rotation, 0, clamp(dt * 10, 0, 1));
    }
  }

  private stepCritters(dt: number): void {
    const { width, groundY } = this.layout;
    for (const c of this.critters) {
      c.bouncePhase += dt * 5.2;
      c.squash = lerp(c.squash, 1, clamp(dt * 10, 0, 1));
      if (c.actionTimer > 0) c.actionTimer -= dt;

      const isFlyer = c.kind === 'cloudcat' || c.kind === 'jellycorn' || c.kind === 'babyPega';
      if (isFlyer) {
        c.x += c.vx * dt;
        if (c.x < 60 || c.x > width - 60) {
          c.vx = -c.vx;
          c.facing = c.vx >= 0 ? 1 : -1;
        }
        const hoverY = groundY - 125 + Math.sin(c.bouncePhase * 0.7) * 26;
        c.y = lerp(c.y, hoverY, dt * 3);
      } else {
        c.vy += 860 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        if (c.x < 56 || c.x > width - 56) {
          c.vx = -c.vx;
          c.facing = c.vx >= 0 ? 1 : -1;
        }
        if (c.y >= groundY + 6) {
          c.y = groundY + 6;
          c.vy = this.rng.chance(0.06) ? -180 : 0;
        }
      }

      // Adorable occasional ambient dragon bubble-sneeze!
      if (c.kind === 'dragon' && !this.isBedtime) {
        c.sneezeTimer -= dt;
        if (c.sneezeTimer <= 0) {
          c.sneezeTimer = this.rng.range(9, 15);
          if (this.scene === 'meadow' || this.scene === 'castle') {
            this.spawnBubble(c.x + c.facing * 20, c.y - 22, 26, 'rainbow');
          }
        }
      }
    }
  }

  private stepEggs(dt: number): void {
    for (let i = 0; i < this.eggs.length; i++) {
      const e = this.eggs[i];
      if (e.hatched) {
        e.respawnTimer -= dt;
        if (e.respawnTimer <= 0) {
          this.eggs[i] = this.createMysteryEgg(i);
        }
      } else {
        // Spring-damped wobble + occasional playful wiggle!
        const force = -42 * e.wobble - 5.2 * e.wobbleVel;
        e.wobbleVel += force * dt;
        e.wobble += e.wobbleVel * dt;
        if (Math.abs(e.wobble) < 0.02 && this.rng.chance(dt * 0.45)) {
          e.wobbleVel = this.rng.range(-4.5, 4.5);
        }
      }
    }
  }

  private stepBubbles(dt: number): void {
    const { width } = this.layout;
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      if (b.popping) {
        b.popProgress += dt * 7.5;
        if (b.popProgress >= 1) {
          this.bubbles.splice(i, 1);
        }
        continue;
      }

      b.life += dt;
      b.wobblePhase += dt * 3.8;
      b.radius = lerp(b.radius, b.maxRadius, clamp(dt * 6, 0, 1));
      b.x += (b.vx + Math.sin(b.wobblePhase) * 18) * dt;
      b.y += b.vy * dt;

      if (b.x < b.radius + 10) {
        b.x = b.radius + 10;
        b.vx = Math.abs(b.vx);
      } else if (b.x > width - b.radius - 10) {
        b.x = width - b.radius - 10;
        b.vx = -Math.abs(b.vx);
      }

      // Gently float near top instead of flying off-screen immediately so she can pop them!
      if (b.y < 85 + b.radius) {
        b.vy = lerp(b.vy, 10, dt * 2.5);
      }

      if (b.life >= b.maxLife) {
        if (b.trappedUnicornId !== null) {
          this.popBubble(b);
        } else {
          this.bubbles.splice(i, 1);
        }
      }
    }
  }

  private stepRainbows(dt: number): void {
    for (let i = this.rainbows.length - 1; i >= 0; i--) {
      const rb = this.rainbows[i];
      rb.shimmerPhase += dt * 4;
      if (rb.isComplete) {
        rb.life += dt;
        if (rb.life >= rb.maxLife) {
          this.rainbows.splice(i, 1);
        }
      }
    }
  }

  private stepFlyingTreats(dt: number): void {
    for (let i = this.flyingTreats.length - 1; i >= 0; i--) {
      const ft = this.flyingTreats[i];
      ft.life += dt;
      ft.rotation += dt * 3.2;

      if (ft.pointerId !== null) {
        // Being dragged by finger — already updated in handlePointerMove
        if (!this.pointers.has(ft.pointerId)) {
          ft.pointerId = null;
        }
        continue;
      }

      // Arc cheerfully straight to target unicorn's mouth!
      const u =
        (ft.targetUnicornId !== null ? this.unicorns[ft.targetUnicornId] : null) ||
        this.findNearestUnicorn(ft.x, ft.y);
      if (u) {
        const tx = u.x + u.facing * 24 * u.scale;
        const ty = u.y - 52 * u.scale;
        const dx = tx - ft.x;
        const dy = ty - ft.y;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < 46 * u.scale || ft.life > 1.35) {
          this.feedUnicorn(u, ft.treat);
          this.flyingTreats.splice(i, 1);
          continue;
        }
        const speed = 560;
        ft.x += (dx / d) * speed * dt;
        ft.y += (dy / d) * speed * dt - Math.sin(clamp(ft.life * 3.2, 0, Math.PI)) * 120 * dt;
      } else {
        this.flyingTreats.splice(i, 1);
      }
    }
  }

  private stepWorldProps(dt: number): void {
    for (const cl of this.clouds) {
      if (this.scene !== 'concert') {
        cl.x += cl.speed * dt;
        if (cl.x > 1.12) cl.x = -0.12;
      }
      if (cl.puff > 0) cl.puff = Math.max(0, cl.puff - dt * 2.8);
      if (cl.blush > 0) cl.blush = Math.max(0, cl.blush - dt * 0.7);
      if (cl.sneezeTimer > 0) cl.sneezeTimer = Math.max(0, cl.sneezeTimer - dt);
    }

    for (const t of this.toadstools) {
      if (t.inflate > 0) t.inflate = Math.max(0, t.inflate - dt * 2.8);
      if (t.frogPeek > 0) t.frogPeek = Math.max(0, t.frogPeek - dt);
    }

    for (const f of this.flowers) {
      f.swayPhase += dt * 2.1;
      if (f.bloom > 1) f.bloom = lerp(f.bloom, 1, dt * 4);
      if (f.spin > 0) f.spin = Math.max(0, f.spin - dt * 1.8);
    }
  }

  private stepParticlesAndRipples(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.vRot * dt;
      p.alpha = 1 - p.life / p.maxLife;
      if (p.kind === 'ring') {
        p.size += dt * 120;
      }
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.radius += dt * 165;
      r.alpha = clamp(1 - r.radius / r.maxRadius, 0, 1);
      if (r.radius >= r.maxRadius) {
        this.ripples.splice(i, 1);
      }
    }
  }

  private stepIdleHint(dt: number): void {
    const idleFor = this.simTime - this.lastInputTime;
    if (idleFor > 4.6 && !this.allTuckedIn && !this.parentModalOpen) {
      this.idleHint.active = true;
      this.idleHint.pulse += dt * 3.4;

      // Pick the most delightful contextual visual cue (ZERO words!)
      if (this.isBedtime && !this.allTuckedIn) {
        const bed = this.getBedPos();
        this.idleHint.x = bed.x;
        this.idleHint.y = bed.y - 24;
        this.idleHint.icon = 'blanket';
      } else if (this.scene === 'meadow') {
        const crownZ = this.uiZones.find((z) => z.kind === 'crownPickup');
        if (crownZ) {
          this.idleHint.x = crownZ.x;
          this.idleHint.y = crownZ.y;
          this.idleHint.icon = 'crown';
        } else if (this.bubbles.length > 0) {
          const b = this.bubbles[0];
          this.idleHint.x = b.x;
          this.idleHint.y = b.y;
          this.idleHint.icon = 'bubble';
        } else {
          const beanZ = this.uiZones.find((z) => z.kind === 'treat');
          if (beanZ) {
            this.idleHint.x = beanZ.x;
            this.idleHint.y = beanZ.y;
            this.idleHint.icon = 'bean';
          }
        }
      } else if (this.scene === 'salon') {
        const itemZ = this.uiZones.find((z) => z.kind === 'salonItem');
        if (itemZ) {
          this.idleHint.x = itemZ.x;
          this.idleHint.y = itemZ.y;
          this.idleHint.icon = this.salonCategory === 'bath' ? 'sponge' : 'crown';
        }
      } else if (this.scene === 'concert') {
        const fartZ = this.uiZones.find((z) => z.payload === 'fartBand');
        if (fartZ) {
          this.idleHint.x = fartZ.x;
          this.idleHint.y = fartZ.y;
          this.idleHint.icon = 'horn';
        }
      } else if (this.scene === 'castle') {
        const egg = this.eggs.find((e) => !e.hatched);
        if (egg) {
          this.idleHint.x = egg.x;
          this.idleHint.y = egg.y - 34;
          this.idleHint.icon = 'egg';
        } else {
          const caul = this.getCauldronPos();
          this.idleHint.x = caul.x;
          this.idleHint.y = caul.y - 16;
          this.idleHint.icon = 'cauldron';
        }
      }
    } else {
      this.idleHint.active = false;
    }
  }
}
