import { ENEMY_MAP } from './enemies';
import {
  BUILD_SPOTS,
  findSpotByCoords,
  getSpotById,
  nearestPointOnPath,
  ORCHID_POS,
  PATH_LENGTH,
  samplePath,
} from './map';
import { SeededRNG } from './rng';
import {
  getNextUpgrades,
  getTowerStats,
  resolveUpgradeOption,
  SELL_REFUND_RATIO,
  TOWER_MAP,
} from './towers';
import type {
  BranchKey,
  EnemyId,
  EnemyInstance,
  GroundHazard,
  LeakRecord,
  Order,
  PlayResult,
  Projectile,
  SoundEvent,
  TargetMode,
  TowerId,
  TowerInstance,
  UndoSnapshot,
  VisualEffect,
} from './types';
import { STARTING_DEW, STARTING_LIVES, TOTAL_WAVES, WAVES } from './waves';

export const FIXED_DT = 1 / 60;
const INTER_WAVE_AUTO_DELAY = 14; // seconds before next wave auto-starts if player doesn't call early

interface PendingSpawn {
  time: number;
  enemy: EnemyId;
  hpScale: number;
}

export class GameEngine {
  public seed: number;
  public rng: SeededRNG;
  public headless: boolean;

  public wave = 0; // 0 = pre-wave 1 setup; 1..30 = active/completed wave number
  public waveActive = false;
  public interWaveTimer = 0;
  public waveElapsed = 0;
  public totalTime = 0;

  public dew = STARTING_DEW;
  public lives = STARTING_LIVES;
  public maxLives = STARTING_LIVES;
  public won = false;
  public lost = false;

  public towers: TowerInstance[] = [];
  public enemies: EnemyInstance[] = [];
  public projectiles: Projectile[] = [];
  public hazards: GroundHazard[] = [];
  public effects: VisualEffect[] = [];
  public soundQueue: SoundEvent[] = [];
  public leaks: LeakRecord[] = [];

  public screenShake = 0;
  public dangerPulse = 0; // 0..1 when enemies approach the Orchid
  public totalKills = 0;
  public totalSynergies = 0;
  public reactionCounts: Record<string, number> = {
    ignite: 0,
    surge: 0,
    shatter: 0,
    bloom: 0,
    shred: 0,
    snare: 0,
  };

  private nextUid = 1;
  private spawnQueue: PendingSpawn[] = [];
  private undoStack: UndoSnapshot[] = [];
  private lastBonusPaidWave = 0;

  constructor(seed = 1, headless = false) {
    this.seed = seed;
    this.rng = new SeededRNG(seed);
    this.headless = headless;
  }

  public reset(seed = this.seed): void {
    this.seed = seed;
    this.rng = new SeededRNG(seed);
    this.wave = 0;
    this.waveActive = false;
    this.interWaveTimer = 0;
    this.waveElapsed = 0;
    this.totalTime = 0;
    this.dew = STARTING_DEW;
    this.lives = STARTING_LIVES;
    this.won = false;
    this.lost = false;
    this.towers = [];
    this.enemies = [];
    this.projectiles = [];
    this.hazards = [];
    this.effects = [];
    this.soundQueue = [];
    this.leaks = [];
    this.screenShake = 0;
    this.dangerPulse = 0;
    this.totalKills = 0;
    this.totalSynergies = 0;
    this.reactionCounts = { ignite: 0, surge: 0, shatter: 0, bloom: 0, shred: 0, snare: 0 };
    this.nextUid = 1;
    this.spawnQueue = [];
    this.undoStack = [];
    this.lastBonusPaidWave = 0;
  }

  public emitSound(ev: SoundEvent): void {
    if (!this.headless) {
      this.soundQueue.push(ev);
    }
  }

  public addEffect(fx: VisualEffect): void {
    if (!this.headless) {
      this.effects.push(fx);
      if (this.effects.length > 260) {
        this.effects.splice(0, this.effects.length - 260);
      }
    }
  }

  public drainSounds(): SoundEvent[] {
    if (this.soundQueue.length === 0) return [];
    const out = this.soundQueue;
    this.soundQueue = [];
    return out;
  }

  // ==================== PAUSE UNDO STACK ====================

  public clearUndo(): void {
    this.undoStack = [];
  }

  public get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  public get undoCount(): number {
    return this.undoStack.length;
  }

  private pushUndo(label: string): void {
    if (this.headless) return;
    const clonedTowers: TowerInstance[] = this.towers.map((t) => ({
      ...t,
      buffSources: [...t.buffSources],
    }));
    this.undoStack.push({
      dew: this.dew,
      towers: clonedTowers,
      nextUid: this.nextUid,
      label,
    });
    if (this.undoStack.length > 40) this.undoStack.shift();
  }

  public undo(): boolean {
    const snap = this.undoStack.pop();
    if (!snap) return false;
    this.dew = snap.dew;
    this.towers = snap.towers;
    this.nextUid = snap.nextUid;
    this.recomputeAuras();
    this.emitSound({ type: 'undo' });
    return true;
  }

  // ==================== BUILD / UPGRADE / SELL ====================

  public getTowerAtSpot(spotId: number): TowerInstance | undefined {
    return this.towers.find((t) => t.spotId === spotId);
  }

  public getTowerByUid(uid: number): TowerInstance | undefined {
    return this.towers.find((t) => t.uid === uid);
  }

  public buildTower(
    spotId: number,
    type: TowerId,
    recordUndo = false
  ): { ok: boolean; tower?: TowerInstance; reason?: string } {
    if (this.lost || this.won) return { ok: false, reason: 'Game over' };
    const spot = getSpotById(spotId);
    if (!spot) return { ok: false, reason: 'Invalid spot' };
    if (this.getTowerAtSpot(spotId)) return { ok: false, reason: 'Spot occupied' };
    const def = TOWER_MAP[type];
    if (!def) return { ok: false, reason: 'Unknown tower' };
    if (this.dew < def.cost) return { ok: false, reason: `Need ${def.cost - this.dew} more Dew` };

    if (recordUndo) this.pushUndo(`Build ${def.shortName}`);
    this.dew -= def.cost;

    const tower: TowerInstance = {
      uid: this.nextUid++,
      spotId: spot.id,
      x: spot.x,
      y: spot.y,
      elevated: !!spot.elevated,
      type,
      tier: 1,
      branch: null,
      targetMode: type === 'needle' ? 'strong' : 'first',
      totalSpent: def.cost,
      cooldown: 0,
      angle: 0,
      kills: 0,
      damageDealt: 0,
      charge: 0,
      burstCounter: 0,
      beamTargetId: null,
      beamRamp: 0,
      beamPulseTimer: 0,
      flareAngle: 0,
      flareActive: 0,
      jamTimer: 0,
      recoil: 0,
      fireFlash: 0,
      buffRateMult: 1,
      buffDamageMult: 1,
      buffRangeMult: 1,
      buffHasEmber: false,
      buffSources: [],
    };
    this.towers.push(tower);
    this.recomputeAuras();
    this.emitSound({ type: 'build', x: spot.x });
    this.addEffect({
      kind: 'ring',
      x: spot.x,
      y: spot.y,
      radius: 38,
      color: def.accent,
      timer: 0.32,
      maxTimer: 0.32,
      width: 2.5,
    });
    return { ok: true, tower };
  }

  public upgradeTower(
    uid: number,
    branch?: BranchKey,
    orderTowerStr?: string,
    recordUndo = false
  ): { ok: boolean; reason?: string } {
    if (this.lost || this.won) return { ok: false, reason: 'Game over' };
    const tower = this.getTowerByUid(uid);
    if (!tower) return { ok: false, reason: 'Tower not found' };
    const opt = resolveUpgradeOption(tower, orderTowerStr, branch);
    if (!opt) return { ok: false, reason: 'Already max tier' };
    if (this.dew < opt.cost) return { ok: false, reason: `Need ${opt.cost - this.dew} more Dew` };

    if (recordUndo) this.pushUndo(`Upgrade ${opt.shortName}`);
    this.dew -= opt.cost;
    tower.totalSpent += opt.cost;
    tower.tier = opt.tier;
    tower.branch = opt.branch;
    // Smart default targeting shifts for specialized roles
    if (tower.type === 'voltaic' && tower.branch === 'b') {
      tower.targetMode = 'strong';
    }
    this.recomputeAuras();
    this.emitSound({ type: 'upgrade', tier: tower.tier, x: tower.x });
    this.addEffect({
      kind: 'ring',
      x: tower.x,
      y: tower.y,
      radius: 52,
      color: '#ffd97d',
      timer: 0.42,
      maxTimer: 0.42,
      width: 3,
    });
    return { ok: true };
  }

  public sellTower(uid: number, recordUndo = false): { ok: boolean; refund: number } {
    const idx = this.towers.findIndex((t) => t.uid === uid);
    if (idx === -1) return { ok: false, refund: 0 };
    const tower = this.towers[idx];
    if (recordUndo) this.pushUndo(`Sell ${TOWER_MAP[tower.type].shortName}`);
    const refund = Math.floor(tower.totalSpent * SELL_REFUND_RATIO);
    this.dew += refund;
    this.towers.splice(idx, 1);
    this.recomputeAuras();
    this.emitSound({ type: 'sell', x: tower.x });
    this.addEffect({
      kind: 'floating_text',
      x: tower.x,
      y: tower.y - 12,
      text: `+${refund} Dew`,
      color: '#f4c95d',
      timer: 0.9,
      maxTimer: 0.9,
    });
    return { ok: true, refund };
  }

  public setTargetMode(uid: number, mode: TargetMode, recordUndo = false): boolean {
    const tower = this.getTowerByUid(uid);
    if (!tower) return false;
    if (recordUndo) this.pushUndo('Change Target');
    tower.targetMode = mode;
    return true;
  }

  public recomputeAuras(): void {
    for (const t of this.towers) {
      t.buffRateMult = 1;
      t.buffDamageMult = 1;
      t.buffRangeMult = 1;
      t.buffHasEmber = false;
      t.buffSources = [];
    }

    for (const src of this.towers) {
      if (src.type !== 'kiln') continue;
      const baseStats = getTowerStats(src);
      const auraR = baseStats.auraRadius;
      if (auraR <= 0) continue;
      for (const dst of this.towers) {
        if (dst.uid === src.uid || dst.type === 'kiln') continue;
        const d = Math.hypot(dst.x - src.x, dst.y - src.y);
        if (d <= auraR) {
          dst.buffRateMult = Math.max(dst.buffRateMult, 1 + baseStats.auraRateBonus);
          dst.buffDamageMult = Math.max(dst.buffDamageMult, 1 + baseStats.auraDamageBonus);
          dst.buffRangeMult = Math.max(dst.buffRangeMult, 1 + baseStats.auraRangeBonus);
          if (src.branch === 'a' && src.tier >= 2) {
            dst.buffHasEmber = true;
          }
          dst.buffSources.push(src.uid);
        }
      }
    }
  }

  // ==================== WAVE MANAGEMENT ====================

  public canStartNextWave(): boolean {
    if (this.lost || this.won) return false;
    if (this.wave >= TOTAL_WAVES) return false;
    if (!this.waveActive) return true;
    // Allow calling next wave early once all enemies of current wave have spawned (after 2s)
    return this.spawnQueue.length === 0 && this.waveElapsed >= 2.0;
  }

  public startNextWave(earlyBonus = false): boolean {
    if (!this.canStartNextWave()) return false;
    // If calling while previous wave stragglers are still alive, pay previous wave clear bonus now (once)
    if (this.wave > 0 && this.lastBonusPaidWave < this.wave) {
      this.dew += WAVES[this.wave - 1].clearBonus;
      this.lastBonusPaidWave = this.wave;
    }
    if (earlyBonus && this.wave > 0) {
      const bonus = this.waveActive
        ? 12
        : Math.min(18, Math.max(2, Math.floor(this.interWaveTimer * 1.1)));
      this.dew += bonus;
      this.addEffect({
        kind: 'floating_text',
        x: 92,
        y: 96,
        text: `+${bonus} Early Dew`,
        color: '#f4c95d',
        timer: 1.1,
        maxTimer: 1.1,
      });
    }

    this.wave += 1;
    this.waveActive = true;
    this.waveElapsed = 0;
    this.interWaveTimer = 0;

    const wdef = WAVES[this.wave - 1];
    this.spawnQueue = [];
    for (const g of wdef.groups) {
      for (let i = 0; i < g.count; i++) {
        this.spawnQueue.push({
          time: g.delay + i * g.interval,
          enemy: g.enemy,
          hpScale: g.hpScale ?? 1,
        });
      }
    }
    this.spawnQueue.sort((a, b) => a.time - b.time);

    const hasBoss = wdef.groups.some((g) => g.enemy === 'goliath');
    this.emitSound({ type: 'wave_start', wave: this.wave, boss: hasBoss });
    return true;
  }

  private spawnEnemy(type: EnemyId, hpScale = 1, startDist = 0): EnemyInstance {
    const def = ENEMY_MAP[type];
    const pos = samplePath(startDist);
    const maxHp = Math.round(def.hp * hpScale);
    const maxShield = Math.round(def.shield * hpScale);
    const enemy: EnemyInstance = {
      uid: this.nextUid++,
      type,
      dist: startDist,
      x: pos.x,
      y: pos.y,
      angle: pos.angle,
      maxHp,
      hp: maxHp,
      maxShield,
      shield: maxShield,
      shieldRegenDelay: 0,
      baseSpeed: def.speed,
      baseArmor: def.armor,
      reward: def.reward,
      lifeCost: def.lifeCost,
      radius: def.radius,
      flying: !!def.flying,
      boss: !!def.boss,
      resinStacks: 0,
      resinTimer: 0,
      snareTimer: 0,
      mistTimer: 0,
      nectarBonus: 0,
      sovereignTimer: 0,
      chillBuild: 0,
      crystalTimer: 0,
      shredTimer: 0,
      shredStrength: 0,
      scorchDps: 0,
      scorchTimer: 0,
      venomDps: 0,
      venomTimer: 0,
      venomSpread: false,
      venomSourceUid: 0,
      shockTimer: 0,
      staggerCooldown: 0,
      frostCooldown: 0,
      emberIgniteCooldown: 0,
      cloaked: !!def.cloakCycle,
      cloakTimer: 0,
      burrowed: false,
      burrowTimer: 0,
      burrowUsed: false,
      healTimer: def.healPerSec ? 1.6 : 0,
      matriarchHalfSpawned: false,
      goliathPhase: 0,
      hitFlash: 0,
      wobblePhase: this.rng.range(0, Math.PI * 2),
      damageTakenBySource: {},
    };
    this.enemies.push(enemy);
    return enemy;
  }

  // ==================== MAIN FIXED-TIMESTEP SIMULATION ====================

  public step(dt = FIXED_DT, autoWave = false): void {
    if (this.lost || this.won) return;

    this.totalTime += dt;
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 16);

    // Handle inter-wave auto-countdown
    if (!this.waveActive) {
      if (this.wave > 0 && this.wave < TOTAL_WAVES && autoWave) {
        this.interWaveTimer -= dt;
        if (this.interWaveTimer <= 0) {
          this.startNextWave(false);
        }
      }
    }

    // 1. Spawn scheduled enemies
    if (this.waveActive) {
      this.waveElapsed += dt;
      while (this.spawnQueue.length > 0 && this.spawnQueue[0].time <= this.waveElapsed) {
        const sp = this.spawnQueue.shift()!;
        this.spawnEnemy(sp.enemy, sp.hpScale, 0);
      }
    }

    // 2. Update Ground Hazards (Resin Pools, Bramble Vines, Molten Glass, Mildew Clouds)
    this.updateHazards(dt);

    // 3. Update Enemies (statuses, movement, enemy abilities, leaks)
    this.updateEnemies(dt);

    // 4. Update Towers (cooldowns, beams, targeting, attacks)
    this.updateTowers(dt);

    // 5. Update Projectiles
    this.updateProjectiles(dt);

    // 6. Update Visual Effects
    if (!this.headless) {
      for (let i = this.effects.length - 1; i >= 0; i--) {
        this.effects[i].timer -= dt;
        if (this.effects[i].timer <= 0) {
          this.effects.splice(i, 1);
        }
      }
    }

    // 7. Compute Orchid danger pulse
    let maxRatio = 0;
    for (const e of this.enemies) {
      const r = e.dist / PATH_LENGTH;
      if (r > maxRatio) maxRatio = r;
    }
    this.dangerPulse = maxRatio > 0.78 ? Math.min(1, (maxRatio - 0.78) / 0.2) : 0;

    // 8. Check wave clear / victory
    if (this.waveActive && this.spawnQueue.length === 0 && this.enemies.length === 0 && !this.lost) {
      this.waveActive = false;
      if (this.lastBonusPaidWave < this.wave) {
        const wdef = WAVES[this.wave - 1];
        this.dew += wdef.clearBonus;
        this.lastBonusPaidWave = this.wave;
      }
      if (this.wave >= TOTAL_WAVES) {
        this.won = true;
        this.emitSound({ type: 'victory' });
      } else {
        this.interWaveTimer = INTER_WAVE_AUTO_DELAY;
        this.emitSound({ type: 'wave_clear', wave: this.wave });
      }
    }
  }

  private updateHazards(dt: number): void {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.timer -= dt;
      if (h.timer <= 0) {
        this.hazards.splice(i, 1);
        continue;
      }

      if (h.kind === 'mildew_cloud') {
        for (const t of this.towers) {
          if (Math.hypot(t.x - h.x, t.y - h.y) <= h.radius + 18) {
            t.jamTimer = Math.max(t.jamTimer, 0.35);
          }
        }
        continue;
      }

      h.tickTimer -= dt;
      if (h.tickTimer > 0) continue;
      h.tickTimer = 0.45;

      const srcTower = this.getTowerByUid(h.sourceUid);
      for (const e of [...this.enemies]) {
        if (e.hp <= 0) continue;
        if (Math.hypot(e.x - h.x, e.y - h.y) > h.radius + e.radius) continue;

        if (h.kind === 'resin_pool') {
          if (!e.flying) {
            this.applyResin(e, 1, 3.8);
            this.dealDamage(e, h.damage, 'burn', srcTower ?? null, false);
          }
        } else if (h.kind === 'bramble_vines' || h.kind === 'ironwood_vines') {
          if (e.flying) continue;
          if (e.burrowed) {
            e.burrowed = false;
            e.burrowTimer = 0;
            this.addFloatingTag(e.x, e.y - 16, 'UNEARTHED!', '#c7e88b');
            this.emitSound({ type: 'reaction', kind: 'reveal', x: e.x });
          }
          e.shredTimer = Math.max(e.shredTimer, 4.0);
          e.shredStrength = 1.0;
          let dmg = h.damage;
          if (h.kind === 'ironwood_vines') {
            dmg += Math.min(95, e.maxHp * 0.035);
          }
          this.dealDamage(e, dmg, 'pierce', srcTower ?? null, false);
        } else if (h.kind === 'molten_glass') {
          if (e.flying) continue;
          e.shredTimer = Math.max(e.shredTimer, 3.0);
          e.shredStrength = Math.max(e.shredStrength, 0.4);
          this.dealDamage(e, h.damage, 'burn', srcTower ?? null, true);
        }
      }
    }
  }

  private updateEnemies(dt: number): void {
    for (const e of [...this.enemies]) {
      if (e.hp <= 0) continue;
      const def = ENEMY_MAP[e.type];

      e.wobblePhase += dt * (e.flying ? 15 : 8);
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 5);

      // Tick status timers
      if (e.resinTimer > 0) {
        e.resinTimer -= dt;
        if (e.resinTimer <= 0) e.resinStacks = 0;
      }
      if (e.snareTimer > 0) e.snareTimer = Math.max(0, e.snareTimer - dt);
      if (e.mistTimer > 0) {
        e.mistTimer -= dt;
        if (e.mistTimer <= 0) e.nectarBonus = 0;
      }
      if (e.sovereignTimer > 0) e.sovereignTimer = Math.max(0, e.sovereignTimer - dt);
      if (e.crystalTimer > 0) {
        e.crystalTimer = Math.max(0, e.crystalTimer - dt);
        if (e.crystalTimer === 0) {
          e.frostCooldown = Math.max(e.frostCooldown, e.boss ? 3.5 : 2.3);
        }
      }
      if (e.frostCooldown > 0) e.frostCooldown = Math.max(0, e.frostCooldown - dt);
      if (e.emberIgniteCooldown > 0) e.emberIgniteCooldown = Math.max(0, e.emberIgniteCooldown - dt);
      if (e.shredTimer > 0) {
        e.shredTimer -= dt;
        if (e.shredTimer <= 0) e.shredStrength = 0;
      }
      if (e.shockTimer > 0) e.shockTimer = Math.max(0, e.shockTimer - dt);
      if (e.staggerCooldown > 0) e.staggerCooldown = Math.max(0, e.staggerCooldown - dt);

      // Sovereign Mist dissolves Prism Shields
      if (e.sovereignTimer > 0 && e.shield > 0) {
        e.shield = Math.max(0, e.shield - 58 * dt);
        e.shieldRegenDelay = 2.0;
      }

      // Prism Shield regeneration (Mirror Cicada & Goliath)
      if (e.maxShield > 0 && e.shield < e.maxShield) {
        if (e.shieldRegenDelay > 0) {
          e.shieldRegenDelay -= dt;
        } else if (e.shockTimer <= 0 && e.sovereignTimer <= 0 && e.crystalTimer <= 0) {
          const rate = e.boss ? 42 : 28;
          e.shield = Math.min(e.maxShield, e.shield + rate * dt);
        }
      }

      // Scorch DoT
      if (e.scorchTimer > 0) {
        e.scorchTimer -= dt;
        this.dealDamage(e, e.scorchDps * dt, 'burn', null, false);
        if (e.hp <= 0) continue;
      }

      // Venom-Bloom DoT
      if (e.venomTimer > 0) {
        e.venomTimer -= dt;
        const src = this.getTowerByUid(e.venomSourceUid) ?? null;
        this.dealDamage(e, e.venomDps * dt, 'true', src, false);
        if (e.hp <= 0) continue;
      }

      // Veil-Moth Cloaking: stays permanently Cloaked unless Misted or temporarily flushed out (cloakTimer > 0)
      if (def.cloakCycle) {
        if (e.mistTimer > 0) {
          if (e.cloaked) {
            e.cloaked = false;
            this.addFloatingTag(e.x, e.y - 16, 'REVEALED!', '#9cf6f6');
            this.emitSound({ type: 'reaction', kind: 'reveal', x: e.x });
          }
          e.cloakTimer = 0.6;
        } else if (e.cloakTimer > 0) {
          e.cloakTimer -= dt;
          if (e.cloakTimer <= 0) {
            e.cloaked = true;
          }
        } else {
          e.cloaked = true;
        }
      }

      // Mole-Grub Burrowing
      if (e.burrowed) {
        e.burrowTimer -= dt;
        if (e.burrowTimer <= 0 || e.mistTimer > 0) {
          e.burrowed = false;
          e.burrowTimer = 0;
        }
      }

      // Spore-Mender Healing Pulse
      if (def.healPerSec && def.healRadius) {
        e.healTimer -= dt;
        if (e.healTimer <= 0) {
          e.healTimer = 2.15;
          if (e.shockTimer <= 0 && e.crystalTimer <= 0 && e.sovereignTimer <= 0) {
            const healAmt = def.healPerSec * 2.15;
            let healedAny = false;
            for (const ally of this.enemies) {
              if (ally.hp <= 0 || ally.sovereignTimer > 0) continue;
              if (Math.hypot(ally.x - e.x, ally.y - e.y) <= def.healRadius) {
                if (ally.hp < ally.maxHp) {
                  ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
                  healedAny = true;
                }
              }
            }
            if (healedAny) {
              this.addEffect({
                kind: 'heal_ring',
                x: e.x,
                y: e.y,
                radius: def.healRadius,
                color: '#ff7ec4',
                timer: 0.45,
                maxTimer: 0.45,
              });
            }
          }
        }
      }

      // Goliath Boss Phase 2 Regeneration (33% HP roar)
      if (e.boss && e.goliathPhase === 2 && e.shockTimer <= 0 && e.sovereignTimer <= 0 && e.crystalTimer <= 0) {
        // Gentle persistent regeneration during final desperate third unless Sovereign/Shocked
        e.hp = Math.min(e.maxHp * 0.45, e.hp + 48 * dt);
      }

      // Movement calculation
      let speedMult = 1;
      if (e.crystalTimer > 0 || e.snareTimer > 0 || e.shockTimer > 0) {
        speedMult = e.boss ? (e.shockTimer > 0 ? 0.15 : 0.25) : 0;
      } else {
        let slow = 0;
        if (e.resinStacks > 0) slow = Math.max(slow, 0.14 + e.resinStacks * 0.08); // up to 38%
        if (e.mistTimer > 0) slow = Math.max(slow, 0.24);
        if (e.resinStacks > 0 && e.mistTimer > 0) slow = Math.min(0.56, slow + 0.14);
        if (e.boss) slow *= 0.6;
        speedMult = 1 - slow;
      }
      if (e.burrowed) speedMult = 1.35;
      if (e.boss && e.goliathPhase >= 1) speedMult *= 1.15;

      e.dist += e.baseSpeed * speedMult * dt;

      if (e.dist >= PATH_LENGTH) {
        // LEAKED into the Nocturne Orchid!
        this.handleLeak(e);
        const idx = this.enemies.indexOf(e);
        if (idx !== -1) this.enemies.splice(idx, 1);
        continue;
      }

      const pos = samplePath(e.dist);
      e.x = pos.x;
      e.y = pos.y;
      e.angle = pos.angle;
    }
  }

  private handleLeak(e: EnemyInstance): void {
    const def = ENEMY_MAP[e.type];
    this.lives = Math.max(0, this.lives - e.lifeCost);
    this.screenShake = Math.max(this.screenShake, 7);
    this.emitSound({ type: 'leak', lifeCost: e.lifeCost });

    // Petal drop visual from the Orchid
    for (let p = 0; p < Math.min(5, e.lifeCost + 1); p++) {
      this.addEffect({
        kind: 'petal_drop',
        x: ORCHID_POS.x + (p - 1.5) * 14,
        y: ORCHID_POS.y - 10,
        color: '#ff96a8',
        timer: 1.1,
        maxTimer: 1.1,
      });
    }

    // Diagnose WHY it leaked for crystal-clear player feedback
    const hpPct = Math.round((e.hp / e.maxHp) * 100);
    const shieldPct = e.maxShield > 0 ? Math.round((e.shield / e.maxShield) * 100) : 0;
    let reason = `${hpPct}% HP left`;
    if (shieldPct > 15) reason = `Prism Shield ${shieldPct}% intact, ${hpPct}% HP left`;
    else if (e.cloaked) reason = `Phased Cloaked (${hpPct}% HP left)`;
    else if (e.burrowed) reason = `Burrowed underground (${hpPct}% HP left)`;
    else if (e.baseArmor >= 0.45 && e.shredTimer <= 0) reason = `Unshredded ${Math.round(e.baseArmor * 100)}% Armor (${hpPct}% HP left)`;
    else if (e.flying && e.baseSpeed >= 95 && e.mistTimer <= 0 && e.resinStacks === 0) reason = `Unslowed fast flyer (${hpPct}% HP left)`;

    this.leaks.unshift({
      wave: this.wave,
      time: this.totalTime,
      enemyType: e.type,
      enemyName: def.name,
      hpRemainingPct: hpPct,
      shieldRemainingPct: shieldPct,
      lifeCost: e.lifeCost,
      reason,
      hint: def.counterHint,
    });
    if (this.leaks.length > 25) this.leaks.length = 25;

    if (this.lives <= 0) {
      this.lost = true;
      this.emitSound({ type: 'defeat' });
    }
  }

  // ==================== TOWER LOGIC ====================

  private isTargetableByDirectTower(e: EnemyInstance, canSeeCloaked = false): boolean {
    if (e.hp <= 0) return false;
    if (e.burrowed) return false;
    if (e.cloaked && !canSeeCloaked) return false;
    return true;
  }

  private selectTarget(
    tower: TowerInstance,
    range: number,
    canSeeCloaked = false,
    canHitFlying = true
  ): EnemyInstance | null {
    let best: EnemyInstance | null = null;
    let bestScore = -Infinity;

    for (const e of this.enemies) {
      if (!this.isTargetableByDirectTower(e, canSeeCloaked)) continue;
      if (e.flying && !canHitFlying) continue;
      const d = Math.hypot(e.x - tower.x, e.y - tower.y);
      if (d > range + e.radius) continue;

      let score = e.dist;
      if (tower.targetMode === 'strong') {
        score = (e.hp + e.shield) * 10 + e.dist * 0.01;
      } else if (tower.targetMode === 'last') {
        score = -e.dist;
      } else if (tower.targetMode === 'marked') {
        const markBonus =
          (e.crystalTimer > 0 ? 5000 : 0) +
          (e.mistTimer > 0 && tower.type === 'voltaic' ? 4000 : 0) +
          (e.resinStacks > 0 && (tower.type === 'kiln' || tower.type === 'needle' || tower.type === 'bramble') ? 3500 : 0) +
          (e.shield > 0 && tower.type === 'voltaic' ? 3000 : 0) +
          (e.shredTimer > 0 ? 1500 : 0);
        score = markBonus + e.dist;
      }
      if (score > bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return best;
  }

  private updateTowers(dt: number): void {
    for (const t of this.towers) {
      if (t.jamTimer > 0) t.jamTimer = Math.max(0, t.jamTimer - dt);
      if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - dt * 4.5);
      if (t.fireFlash > 0) t.fireFlash = Math.max(0, t.fireFlash - dt * 6);
      if (t.flareActive > 0) t.flareActive = Math.max(0, t.flareActive - dt);

      const stats = getTowerStats(t);

      // Sun-Forge Conservatory periodic Mildew cleanse
      if (t.type === 'kiln' && t.branch === 'a' && t.tier === 3) {
        t.burstCounter += dt;
        if (t.burstCounter >= 5.2) {
          t.burstCounter = 0;
          let cleansed = false;
          for (const ally of this.towers) {
            if (Math.hypot(ally.x - t.x, ally.y - t.y) <= stats.auraRadius && ally.jamTimer > 0) {
              ally.jamTimer = 0;
              cleansed = true;
            }
          }
          if (cleansed) {
            this.addEffect({
              kind: 'ring',
              x: t.x,
              y: t.y,
              radius: stats.auraRadius,
              color: '#ffe399',
              timer: 0.45,
              maxTimer: 0.45,
              width: 2.5,
            });
          }
        }
      }

      // Special continuous beam: Sundew Branch B (Sun-Glass Focus / Helios Beam)
      if (t.type === 'sundew' && t.branch === 'b' && t.tier >= 2) {
        this.updateSundewBeam(t, stats, dt);
        continue;
      }

      // Arc Capacitor visual charge accumulation
      if (t.type === 'voltaic' && t.branch === 'b' && t.tier >= 2) {
        const period = 1 / Math.max(0.05, stats.fireRate);
        t.charge = Math.min(1, 1 - Math.max(0, t.cooldown) / period);
      }

      if (t.cooldown > 0) {
        t.cooldown -= dt;
      }
      if (t.cooldown > 0) continue;

      let fired = false;
      switch (t.type) {
        case 'sundew':
          fired = this.fireSundew(t, stats);
          break;
        case 'mist':
          fired = this.fireMist(t, stats);
          break;
        case 'bramble':
          fired = this.fireBramble(t, stats);
          break;
        case 'voltaic':
          fired = this.fireVoltaic(t, stats);
          break;
        case 'needle':
          fired = this.fireNeedle(t, stats);
          break;
        case 'kiln':
          fired = this.fireKiln(t, stats);
          break;
      }

      if (fired) {
        t.cooldown = 1 / Math.max(0.05, stats.fireRate);
        t.recoil = 1;
        t.fireFlash = 1;
      }
    }
  }

  private updateSundewBeam(
    t: TowerInstance,
    stats: ReturnType<typeof getTowerStats>,
    dt: number
  ): void {
    let target = t.beamTargetId ? this.enemies.find((e) => e.uid === t.beamTargetId) ?? null : null;
    if (
      !target ||
      !this.isTargetableByDirectTower(target) ||
      Math.hypot(target.x - t.x, target.y - t.y) > stats.range + target.radius + 14
    ) {
      target = this.selectTarget(t, stats.range);
      t.beamTargetId = target ? target.uid : null;
      t.beamRamp = 0;
      t.beamPulseTimer = 0;
    }
    if (!target) return;

    t.angle = Math.atan2(target.y - t.y, target.x - t.x);
    t.beamRamp = Math.min(1, t.beamRamp + dt * 0.42);
    const maxMult = t.tier === 3 ? 3.2 : 2.4;
    const rampMult = 1 + t.beamRamp * (maxMult - 1);
    const dps = stats.damage * stats.fireRate * rampMult;

    const wasAlive = target.hp > 0;
    // Sun-Glass deals thermal burn (respects Prism Shield & partial Armor unless Shredded/Resined)
    this.dealDamage(target, dps * dt, 'physical', t, false);

    t.beamPulseTimer += dt;
    if (t.beamPulseTimer >= 0.85) {
      t.beamPulseTimer = 0;
      this.emitSound({ type: 'fire', tower: 'sundew', tier: t.tier, branch: 'b', x: t.x });
      if (target.hp > 0 && target.resinStacks > 0) {
        this.triggerAmberIgnite(target, t, t.tier === 3 ? 1.4 : 1.05);
      } else if (t.tier === 3 && target.hp > 0 && (target.shredTimer > 0 || target.scorchTimer > 0)) {
        this.triggerWildfireBurst(target.x, target.y, stats.damage * 0.9, t);
      }
    }

    if (wasAlive && target.hp <= 0 && t.tier === 3) {
      this.triggerWildfireBurst(target.x, target.y, stats.damage * 1.15, t);
    }
  }

  private triggerWildfireBurst(x: number, y: number, dmg: number, src: TowerInstance): void {
    const rad = 76;
    this.addEffect({
      kind: 'explosion',
      x,
      y,
      radius: rad,
      color: '#ff9638',
      accent: '#fff0a6',
      timer: 0.38,
      maxTimer: 0.38,
    });
    for (const e of [...this.enemies]) {
      if (e.hp <= 0 || e.cloaked) continue;
      if (Math.hypot(e.x - x, e.y - y) <= rad + e.radius) {
        e.scorchDps = Math.max(e.scorchDps, 28);
        e.scorchTimer = Math.max(e.scorchTimer, 3.5);
        this.dealDamage(e, dmg, 'burn', src, false);
      }
    }
  }

  private fireSundew(t: TowerInstance, stats: ReturnType<typeof getTowerStats>): boolean {
    const target = this.selectTarget(t, stats.range);
    if (!target) return false;
    t.angle = Math.atan2(target.y - t.y, target.x - t.x);

    if (t.branch === 'a' && t.tier >= 2) {
      // Pitch Lobber / Amber Mire arcing resin bomb
      const dist = Math.hypot(target.x - t.x, target.y - t.y);
      const flightTime = Math.max(0.24, dist / stats.projectileSpeed);
      // Light lead toward target along canal
      const lead = samplePath(Math.min(PATH_LENGTH - 5, target.dist + target.baseSpeed * flightTime * 0.35));
      this.projectiles.push({
        uid: this.nextUid++,
        kind: 'pitch',
        sourceUid: t.uid,
        sourceType: 'sundew',
        sourceTier: t.tier,
        sourceBranch: 'a',
        x: t.x,
        y: t.y,
        startX: t.x,
        startY: t.y,
        targetX: lead.x,
        targetY: lead.y,
        vx: 0,
        vy: 0,
        speed: stats.projectileSpeed,
        progress: 0,
        flightTime,
        arcHeight: 48,
        targetUid: null,
        damage: stats.damage,
        splashRadius: stats.splashRadius,
        pierceLeft: 1,
        hitIds: new Set(),
        hasEmber: t.buffHasEmber,
        applyResin: 2,
        applyShred: 0,
        applyVenom: false,
        venomSpread: false,
        canRefract: false,
        refractDepth: 0,
        bonusVsStatus: 0,
        color: '#e8962e',
        life: 0,
        maxLife: flightTime + 0.1,
      });
    } else {
      // Tier 1 rapid sap glob
      this.projectiles.push({
        uid: this.nextUid++,
        kind: 'sap',
        sourceUid: t.uid,
        sourceType: 'sundew',
        sourceTier: 1,
        sourceBranch: null,
        x: t.x + Math.cos(t.angle) * 14,
        y: t.y + Math.sin(t.angle) * 14,
        startX: t.x,
        startY: t.y,
        targetX: target.x,
        targetY: target.y,
        vx: Math.cos(t.angle) * stats.projectileSpeed,
        vy: Math.sin(t.angle) * stats.projectileSpeed,
        speed: stats.projectileSpeed,
        progress: 0,
        flightTime: 0,
        arcHeight: 0,
        targetUid: target.uid,
        damage: stats.damage,
        splashRadius: 0,
        pierceLeft: 1,
        hitIds: new Set(),
        hasEmber: t.buffHasEmber,
        applyResin: 1,
        applyShred: 0,
        applyVenom: false,
        venomSpread: false,
        canRefract: false,
        refractDepth: 0,
        bonusVsStatus: 0,
        color: '#f2b134',
        life: 0,
        maxLife: 1.5,
      });
    }
    this.emitSound({ type: 'fire', tower: 'sundew', tier: t.tier, branch: t.branch, x: t.x });
    return true;
  }

  private fireMist(t: TowerInstance, stats: ReturnType<typeof getTowerStats>): boolean {
    let hitAny = false;
    const isFrost = t.branch === 'a' && t.tier >= 2;
    const isLure = t.branch === 'b' && t.tier >= 2;

    for (const e of [...this.enemies]) {
      if (e.hp <= 0) continue;
      if (Math.hypot(e.x - t.x, e.y - t.y) > stats.range + e.radius) continue;
      hitAny = true;

      if (e.cloaked) {
        e.cloaked = false;
        this.addFloatingTag(e.x, e.y - 16, 'REVEALED!', '#9cf6f6');
        this.emitSound({ type: 'reaction', kind: 'reveal', x: e.x });
      }
      if (e.burrowed) {
        e.burrowed = false;
        e.burrowTimer = 0;
        this.addFloatingTag(e.x, e.y - 16, 'SURFACED!', '#9cf6f6');
        this.emitSound({ type: 'reaction', kind: 'reveal', x: e.x });
      }

      e.mistTimer = Math.max(e.mistTimer, 5.5);

      if (isFrost && e.frostCooldown <= 0 && e.crystalTimer <= 0) {
        const chillGain = t.tier === 3 ? (e.boss ? 0.3 : 0.52) : e.boss ? 0.22 : 0.38;
        e.chillBuild += chillGain;
        if (e.chillBuild >= 1) {
          e.chillBuild = 0;
          e.crystalTimer = Math.max(e.crystalTimer, e.boss ? 0.72 : t.tier === 3 ? 1.85 : 1.5);
          this.addEffect({
            kind: 'ring',
            x: e.x,
            y: e.y,
            radius: e.radius + 14,
            color: '#c2fbff',
            timer: 0.35,
            maxTimer: 0.35,
            width: 2.5,
          });
        }
      } else if (isLure) {
        e.nectarBonus = Math.max(e.nectarBonus, t.tier === 3 ? 0.5 : 0.35);
        if (t.tier === 3) {
          e.sovereignTimer = Math.max(e.sovereignTimer, 5.2);
        }
        // Gentle orchid-pollen stagger backward (with per-enemy cooldown to prevent infinite stunlock!)
        if (!e.boss && e.crystalTimer <= 0 && e.staggerCooldown <= 0) {
          e.staggerCooldown = 3.6;
          e.dist = Math.max(0, e.dist - (t.tier === 3 ? 16 : 12));
          const p = samplePath(e.dist);
          e.x = p.x;
          e.y = p.y;
        }
      }

      this.dealDamage(e, stats.damage, 'mist', t, t.buffHasEmber);
    }

    if (!hitAny) return false;
    t.angle += 1.05;
    this.addEffect({
      kind: 'ring',
      x: t.x,
      y: t.y,
      radius: stats.range,
      color: isFrost ? '#b0f7ff' : isLure ? '#ffe49e' : '#5ce1e6',
      timer: 0.45,
      maxTimer: 0.45,
      width: 3,
    });
    this.emitSound({ type: 'fire', tower: 'mist', tier: t.tier, branch: t.branch, x: t.x });
    return true;
  }

  private fireBramble(t: TowerInstance, stats: ReturnType<typeof getTowerStats>): boolean {
    const canHitAir = t.branch === 'b' && t.tier >= 2;
    const target = this.selectTarget(t, stats.range, false, canHitAir);
    if (!target) return false;
    t.angle = Math.atan2(target.y - t.y, target.x - t.x);

    if (t.branch === 'b' && t.tier >= 2) {
      // Briar Cluster / Canopy Barrage: homing thorn burrs!
      const count = t.tier === 3 ? 7 : 4;
      const inRange = this.enemies
        .filter((e) => this.isTargetableByDirectTower(e) && Math.hypot(e.x - t.x, e.y - t.y) <= stats.range + 40)
        .sort((a, b) => b.dist - a.dist);

      for (let i = 0; i < count; i++) {
        const pick = inRange.length > 0 ? inRange[i % inRange.length] : target;
        const spreadAngle = t.angle + (i - (count - 1) / 2) * 0.22;
        this.projectiles.push({
          uid: this.nextUid++,
          kind: 'burr',
          sourceUid: t.uid,
          sourceType: 'bramble',
          sourceTier: t.tier,
          sourceBranch: 'b',
          x: t.x,
          y: t.y,
          startX: t.x,
          startY: t.y,
          targetX: pick.x,
          targetY: pick.y,
          vx: Math.cos(spreadAngle) * stats.projectileSpeed,
          vy: Math.sin(spreadAngle) * stats.projectileSpeed,
          speed: stats.projectileSpeed,
          progress: 0,
          flightTime: 0,
          arcHeight: 0,
          targetUid: pick.uid,
          damage: stats.damage,
          splashRadius: stats.splashRadius,
          pierceLeft: 1,
          hitIds: new Set(),
          hasEmber: t.buffHasEmber,
          applyResin: 0,
          applyShred: 0.5,
          applyVenom: false,
          venomSpread: false,
          canRefract: false,
          refractDepth: 0,
          bonusVsStatus: 0.4,
          color: '#a3db6b',
          life: 0,
          maxLife: 1.8,
        });
      }
    } else {
      // Base Bramble Mortar & Branch A (Burrow-Root / Ironwood):
      // Lobs to target's CURRENT position — fast unslowed Gossamer Wasps literally dodge it!
      const dist = Math.hypot(target.x - t.x, target.y - t.y);
      const flightTime = Math.max(0.38, dist / stats.projectileSpeed);
      this.projectiles.push({
        uid: this.nextUid++,
        kind: 'mortar',
        sourceUid: t.uid,
        sourceType: 'bramble',
        sourceTier: t.tier,
        sourceBranch: t.branch,
        x: t.x,
        y: t.y,
        startX: t.x,
        startY: t.y,
        targetX: target.x,
        targetY: target.y,
        vx: 0,
        vy: 0,
        speed: stats.projectileSpeed,
        progress: 0,
        flightTime,
        arcHeight: 68,
        targetUid: null,
        damage: stats.damage,
        splashRadius: stats.splashRadius,
        pierceLeft: 1,
        hitIds: new Set(),
        hasEmber: t.buffHasEmber,
        applyResin: 0,
        applyShred: t.branch === 'a' ? 1.0 : 0.5,
        applyVenom: false,
        venomSpread: false,
        canRefract: false,
        refractDepth: 0,
        bonusVsStatus: 0.3,
        color: '#7ab858',
        life: 0,
        maxLife: flightTime + 0.1,
      });
    }

    this.emitSound({ type: 'fire', tower: 'bramble', tier: t.tier, branch: t.branch, x: t.x });
    return true;
  }

  private fireVoltaic(t: TowerInstance, stats: ReturnType<typeof getTowerStats>): boolean {
    const primary = this.selectTarget(t, stats.range);
    if (!primary) return false;
    t.angle = Math.atan2(primary.y - t.y, primary.x - t.x);

    // Branch B: Arc Capacitor / Fulminator — single massive armor-piercing lightning lance!
    if (t.branch === 'b' && t.tier >= 2) {
      t.charge = 0;
      const misted = primary.mistTimer > 0;
      let dmg = stats.damage * (misted ? 1.55 : 1.0);
      if (primary.hp / primary.maxHp < 0.4) {
        dmg *= 1.5; // Execute bonus!
      }
      if (misted) {
        this.recordSynergy('surge', primary.x, primary.y, 'SURGE!', '#7ef4ff');
      }
      if (t.tier === 3) {
        // Fulminator vaporizes remaining shield instantly & stuns
        if (primary.shield > 0) {
          primary.shield = 0;
          this.emitSound({ type: 'shield_hit', x: primary.x, broken: true });
          this.addFloatingTag(primary.x, primary.y - 20, 'SHIELD SHATTER!', '#7ef4ff');
        }
        primary.shockTimer = Math.max(primary.shockTimer, 0.75);
      }

      const preHp = primary.hp;
      this.dealDamage(primary, dmg, 'voltaic_pierce', t, t.buffHasEmber);
      this.addEffect({
        kind: 'lightning',
        x: t.x,
        y: t.y,
        x2: primary.x,
        y2: primary.y,
        points: [
          { x: t.x, y: t.y },
          { x: primary.x, y: primary.y },
        ],
        color: '#a8f9ff',
        accent: '#ffffff',
        timer: 0.32,
        maxTimer: 0.32,
        width: t.tier === 3 ? 5 : 3.8,
      });

      // Fulminator overkill arc!
      if (t.tier === 3 && primary.hp <= 0) {
        const overkill = Math.max(0, dmg - preHp);
        if (overkill > 20) {
          let nextStrong: EnemyInstance | null = null;
          let bestHp = -1;
          for (const e of this.enemies) {
            if (e.uid === primary.uid || !this.isTargetableByDirectTower(e)) continue;
            if (Math.hypot(e.x - primary.x, e.y - primary.y) <= 225 && e.hp + e.shield > bestHp) {
              bestHp = e.hp + e.shield;
              nextStrong = e;
            }
          }
          if (nextStrong) {
            this.dealDamage(nextStrong, overkill, 'voltaic_pierce', t, t.buffHasEmber);
            this.addEffect({
              kind: 'lightning',
              x: primary.x,
              y: primary.y,
              x2: nextStrong.x,
              y2: nextStrong.y,
              points: [
                { x: primary.x, y: primary.y },
                { x: nextStrong.x, y: nextStrong.y },
              ],
              color: '#5ce1e6',
              timer: 0.28,
              maxTimer: 0.28,
              width: 3.5,
            });
          }
        }
      }

      this.screenShake = Math.max(this.screenShake, t.tier === 3 ? 3.5 : 2);
      this.emitSound({ type: 'fire', tower: 'voltaic', tier: t.tier, branch: 'b', x: t.x });
      return true;
    }

    // Tier 1 & Branch A (Resonance Spire / Storm Belljar)
    t.burstCounter += 1;
    const isStormBurst = t.branch === 'a' && t.tier === 3 && t.burstCounter % 4 === 0;
    const isSpire = t.branch === 'a' && t.tier >= 2;
    const primaryMisted = primary.mistTimer > 0;

    if (isStormBurst) {
      // Hit EVERY Misted enemy within 255px!
      const mistedTargets = this.enemies.filter(
        (e) => e.hp > 0 && !e.burrowed && e.mistTimer > 0 && Math.hypot(e.x - t.x, e.y - t.y) <= 265
      );
      if (mistedTargets.length >= 2) {
        for (const mt of mistedTargets) {
          mt.shockTimer = Math.max(mt.shockTimer, 0.45);
          this.dealDamage(mt, stats.damage * 1.75, 'voltaic', t, t.buffHasEmber);
          this.addEffect({
            kind: 'lightning',
            x: t.x,
            y: t.y,
            x2: mt.x,
            y2: mt.y,
            points: [
              { x: t.x, y: t.y },
              { x: mt.x, y: mt.y },
            ],
            color: '#7ef4ff',
            timer: 0.3,
            maxTimer: 0.3,
            width: 3,
          });
        }
        this.recordSynergy('surge', t.x, t.y - 22, 'STORM SURGE!', '#7ef4ff');
        this.emitSound({ type: 'fire', tower: 'voltaic', tier: 3, branch: 'a', x: t.x });
        return true;
      }
    }

    const maxChains = stats.chainCount + (primaryMisted ? 3 : 0);
    const hitSet = new Set<number>([primary.uid]);
    const chainPoints = [{ x: t.x, y: t.y }, { x: primary.x, y: primary.y }];
    let current = primary;

    const hitList: EnemyInstance[] = [primary];
    for (let c = 1; c < maxChains; c++) {
      let next: EnemyInstance | null = null;
      let bestDist = 148;
      for (const e of this.enemies) {
        if (hitSet.has(e.uid) || !this.isTargetableByDirectTower(e)) continue;
        const d = Math.hypot(e.x - current.x, e.y - current.y);
        // Prefer Misted targets for conductivity!
        const effectiveD = e.mistTimer > 0 ? d * 0.65 : d;
        if (d <= 150 && effectiveD < bestDist) {
          bestDist = effectiveD;
          next = e;
        }
      }
      if (!next) break;
      hitSet.add(next.uid);
      hitList.push(next);
      chainPoints.push({ x: next.x, y: next.y });
      current = next;
    }

    let surgeTriggered = false;
    for (let idx = 0; idx < hitList.length; idx++) {
      const e = hitList[idx];
      const decay = Math.pow(0.92, idx);
      const conductMult = e.mistTimer > 0 ? 1.55 : 1.0;
      if (e.mistTimer > 0) surgeTriggered = true;
      if (isSpire) {
        e.shockTimer = Math.max(e.shockTimer, e.boss ? 0.14 : 0.35);
        e.shieldRegenDelay = Math.max(e.shieldRegenDelay, 3.0);
      }
      this.dealDamage(e, stats.damage * decay * conductMult, 'voltaic', t, t.buffHasEmber);
    }

    if (surgeTriggered) {
      this.recordSynergy('surge', primary.x, primary.y, 'SURGE!', '#7ef4ff');
    }

    this.addEffect({
      kind: 'lightning',
      x: t.x,
      y: t.y,
      points: chainPoints,
      color: surgeTriggered ? '#88f9ff' : '#4bc8f0',
      timer: 0.22,
      maxTimer: 0.22,
      width: surgeTriggered ? 3.2 : 2.3,
    });

    this.emitSound({ type: 'fire', tower: 'voltaic', tier: t.tier, branch: t.branch, x: t.x });
    return true;
  }

  private fireNeedle(t: TowerInstance, stats: ReturnType<typeof getTowerStats>): boolean {
    const target = this.selectTarget(t, stats.range);
    if (!target) return false;
    t.angle = Math.atan2(target.y - t.y, target.x - t.x);

    const isSyringe = t.branch === 'a' && t.tier >= 2;
    const isPrism = t.branch === 'b' && t.tier >= 2;

    this.projectiles.push({
      uid: this.nextUid++,
      kind: 'needle',
      sourceUid: t.uid,
      sourceType: 'needle',
      sourceTier: t.tier,
      sourceBranch: t.branch,
      x: t.x + Math.cos(t.angle) * 16,
      y: t.y + Math.sin(t.angle) * 16,
      startX: t.x,
      startY: t.y,
      targetX: target.x,
      targetY: target.y,
      vx: Math.cos(t.angle) * stats.projectileSpeed,
      vy: Math.sin(t.angle) * stats.projectileSpeed,
      speed: stats.projectileSpeed,
      progress: 0,
      flightTime: 0,
      arcHeight: 0,
      targetUid: null,
      damage: stats.damage,
      splashRadius: 0,
      pierceLeft: stats.pierceCount,
      hitIds: new Set(),
      hasEmber: t.buffHasEmber,
      applyResin: 0,
      applyShred: 0,
      applyVenom: isSyringe,
      venomSpread: isSyringe && t.tier === 3,
      canRefract: isPrism,
      refractDepth: isPrism ? (t.tier === 3 ? 2 : 1) : 0,
      bonusVsStatus: 0.3,
      color: isSyringe ? '#72f0a8' : isPrism ? '#ff85d8' : '#ff6b8b',
      life: 0,
      maxLife: (stats.range + 95) / stats.projectileSpeed,
    });

    this.emitSound({ type: 'fire', tower: 'needle', tier: t.tier, branch: t.branch, x: t.x });
    return true;
  }

  private fireKiln(t: TowerInstance, stats: ReturnType<typeof getTowerStats>): boolean {
    const isFlare = t.branch === 'b' && t.tier >= 2;

    if (isFlare) {
      // Solar Flare Lens / Zenith Crucible — long-range sweeping thermal beam (needs visible target!)
      const target = this.selectTarget(t, stats.range, false);
      if (!target) return false;
      t.angle = Math.atan2(target.y - t.y, target.x - t.x);
      t.flareAngle = t.angle;
      t.flareActive = 0.45;

      const beamEndX = t.x + Math.cos(t.angle) * stats.range;
      const beamEndY = t.y + Math.sin(t.angle) * stats.range;
      this.addEffect({
        kind: 'beam',
        x: t.x,
        y: t.y,
        x2: beamEndX,
        y2: beamEndY,
        color: t.tier === 3 ? '#fff2b0' : '#ffab40',
        accent: '#ff6a1a',
        timer: 0.38,
        maxTimer: 0.38,
        width: t.tier === 3 ? 13 : 9,
      });

      // Zenith Crucible drops Molten Glass on target path
      if (t.tier === 3) {
        const nearest = nearestPointOnPath(target.x, target.y);
        this.hazards.push({
          uid: this.nextUid++,
          kind: 'molten_glass',
          sourceUid: t.uid,
          x: nearest.x,
          y: nearest.y,
          radius: 48,
          timer: 4.5,
          maxTimer: 4.5,
          tickTimer: 0.1,
          damage: 24,
          distOnPath: nearest.dist,
        });
      }

      // Hit everything along the beam corridor + detonate all Resin in range (Zenith!)
      const dx = beamEndX - t.x;
      const dy = beamEndY - t.y;
      const lenSq = dx * dx + dy * dy;

      for (const e of [...this.enemies]) {
        if (e.hp <= 0 || e.burrowed || e.cloaked) continue;
        const proj = Math.max(0, Math.min(1, ((e.x - t.x) * dx + (e.y - t.y) * dy) / lenSq));
        const px = t.x + dx * proj;
        const py = t.y + dy * proj;
        const distToBeam = Math.hypot(e.x - px, e.y - py);
        const distToTower = Math.hypot(e.x - t.x, e.y - t.y);

        const inBeam = distToBeam <= e.radius + 26;
        const zenithDetonate = t.tier === 3 && distToTower <= stats.range && e.resinStacks > 0;

        if (inBeam || zenithDetonate) {
          e.shredTimer = Math.max(e.shredTimer, 4.0);
          e.shredStrength = Math.max(e.shredStrength, 0.45);
          e.scorchDps = Math.max(e.scorchDps, t.tier === 3 ? 34 : 22);
          e.scorchTimer = Math.max(e.scorchTimer, 4.0);
          if (inBeam) {
            this.dealDamage(e, stats.damage, 'burn', t, true);
          }
          if (e.hp > 0 && e.resinStacks > 0) {
            this.triggerAmberIgnite(e, t, t.tier === 3 ? 1.75 : 1.5);
          }
        }
      }

      this.emitSound({ type: 'fire', tower: 'kiln', tier: t.tier, branch: 'b', x: t.x });
      return true;
    }

    // Base Lantern Kiln & Branch A (Greenhouse Hearth / Sun-Forge): ground radial heat pulse
    let hitAny = false;
    for (const e of [...this.enemies]) {
      if (e.hp <= 0 || e.burrowed || e.flying || e.cloaked) continue;
      if (Math.hypot(e.x - t.x, e.y - t.y) > stats.range + e.radius) continue;
      hitAny = true;

      e.scorchDps = Math.max(e.scorchDps, 12 + t.tier * 7);
      e.scorchTimer = Math.max(e.scorchTimer, 3.5);
      this.dealDamage(e, stats.damage, 'burn', t, true);
      if (e.hp > 0 && e.resinStacks > 0) {
        this.triggerAmberIgnite(e, t, 1.0 + (t.tier - 1) * 0.25);
      }
    }

    if (!hitAny) return false;
    this.addEffect({
      kind: 'ring',
      x: t.x,
      y: t.y,
      radius: stats.range,
      color: '#ffaa44',
      timer: 0.42,
      maxTimer: 0.42,
      width: 3.5,
    });
    this.emitSound({ type: 'fire', tower: 'kiln', tier: t.tier, branch: t.branch, x: t.x });
    return true;
  }

  // ==================== PROJECTILES & REACTIONS ====================

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.projectiles.splice(i, 1);
        continue;
      }

      const srcTower = this.getTowerByUid(p.sourceUid) ?? null;

      // Arcing Lobbed Projectiles (Bramble Mortar & Pitch Lobber)
      if (p.kind === 'mortar' || p.kind === 'pitch') {
        p.progress += dt / p.flightTime;
        p.x = p.startX + (p.targetX - p.startX) * Math.min(1, p.progress);
        p.y = p.startY + (p.targetY - p.startY) * Math.min(1, p.progress);

        if (p.progress >= 1) {
          this.detonateLobbedProjectile(p, srcTower);
          this.projectiles.splice(i, 1);
        }
        continue;
      }

      // Homing Projectiles (Sap, Burr, Prism Shard)
      if (p.kind === 'sap' || p.kind === 'burr' || p.kind === 'prism_shard') {
        const target = p.targetUid ? this.enemies.find((e) => e.uid === p.targetUid && e.hp > 0) : null;
        if (target) {
          const dx = target.x - p.x;
          const dy = target.y - p.y;
          const d = Math.hypot(dx, dy);
          if (d <= target.radius + 9) {
            this.hitSingleProjectile(p, target, srcTower);
            this.projectiles.splice(i, 1);
            continue;
          }
          p.vx = (dx / d) * p.speed;
          p.vy = (dy / d) * p.speed;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        // Fallback collision check if original target died
        if (!target) {
          let hit = false;
          for (const e of this.enemies) {
            if (e.burrowed || p.hitIds.has(e.uid)) continue;
            if (Math.hypot(e.x - p.x, e.y - p.y) <= e.radius + 8) {
              this.hitSingleProjectile(p, e, srcTower);
              hit = true;
              break;
            }
          }
          if (hit) this.projectiles.splice(i, 1);
        }
        continue;
      }

      // Piercing Line Rail Projectile (Glass Needle)
      if (p.kind === 'needle') {
        const prevX = p.x;
        const prevY = p.y;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        // Swept segment hit detection against enemies so fast needles never tunnel
        const segDx = p.x - prevX;
        const segDy = p.y - prevY;
        const segLenSq = segDx * segDx + segDy * segDy;

        for (const e of [...this.enemies]) {
          if (e.hp <= 0 || p.hitIds.has(e.uid) || e.burrowed || e.cloaked) continue;
          const tProj =
            segLenSq > 0 ? Math.max(0, Math.min(1, ((e.x - prevX) * segDx + (e.y - prevY) * segDy) / segLenSq)) : 0;
          const cx = prevX + segDx * tProj;
          const cy = prevY + segDy * tProj;
          if (Math.hypot(e.x - cx, e.y - cy) <= e.radius + 7) {
            p.hitIds.add(e.uid);
            this.hitNeedleOnEnemy(p, e, srcTower);
            p.pierceLeft -= 1;
            if (p.pierceLeft <= 0) break;
          }
        }

        if (p.pierceLeft <= 0 || p.x < -30 || p.x > 1230 || p.y < -30 || p.y > 790) {
          this.addEffect({
            kind: 'needle_trail',
            x: p.startX,
            y: p.startY,
            x2: p.x,
            y2: p.y,
            color: p.color,
            timer: 0.16,
            maxTimer: 0.16,
            width: 2.2,
          });
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private detonateLobbedProjectile(p: Projectile, src: TowerInstance | null): void {
    const isPitch = p.kind === 'pitch';
    this.addEffect({
      kind: 'explosion',
      x: p.targetX,
      y: p.targetY,
      radius: p.splashRadius,
      color: isPitch ? '#e8962e' : '#7ab858',
      accent: isPitch ? '#ffe29c' : '#d6f5a3',
      timer: 0.34,
      maxTimer: 0.34,
    });

    // Drop persistent ground hazards for Tier 3 Pitch (Amber Mire) or Branch A Bramble (Burrow-Root / Ironwood)
    if (isPitch && p.sourceTier === 3) {
      this.spawnLimitedHazard(
        p.sourceUid,
        'resin_pool',
        p.targetX,
        p.targetY,
        52,
        4.6,
        14,
        3
      );
    } else if (!isPitch && p.sourceBranch === 'a' && p.sourceTier >= 2) {
      this.spawnLimitedHazard(
        p.sourceUid,
        p.sourceTier === 3 ? 'ironwood_vines' : 'bramble_vines',
        p.targetX,
        p.targetY,
        p.sourceTier === 3 ? 52 : 46,
        9.5,
        p.sourceTier === 3 ? 22 : 14,
        4
      );
    }

    for (const e of [...this.enemies]) {
      if (e.hp <= 0) continue;
      // Ground-only mortar blasts cannot hit airborne Wasps & Moths!
      if (!isPitch && e.flying) continue;
      if (Math.hypot(e.x - p.targetX, e.y - p.targetY) > p.splashRadius + e.radius) continue;

      if (e.cloaked) {
        e.cloaked = false;
        e.cloakTimer = 2.0;
        this.addFloatingTag(e.x, e.y - 16, 'REVEALED!', '#d6f5a3');
      }
      if (e.burrowed) {
        if (!isPitch && p.sourceBranch === 'a') {
          e.burrowed = false;
          e.burrowTimer = 0;
          this.addFloatingTag(e.x, e.y - 16, 'UNEARTHED!', '#c7e88b');
        } else {
          continue;
        }
      }

      if (p.applyResin > 0) {
        this.applyResin(e, p.applyResin, 5.0, true); // Pitch Lobber can Snare at 3 stacks!
      }
      if (p.applyShred > 0) {
        const wasUnshredded = e.baseArmor >= 0.3 && e.shredTimer <= 0;
        e.shredTimer = Math.max(e.shredTimer, 5.5);
        e.shredStrength = Math.max(e.shredStrength, p.applyShred);
        if (wasUnshredded) {
          this.recordSynergy('shred', e.x, e.y, 'SHRED!', '#ff8a8a');
        }
      }

      let dmg = p.damage;
      if (!isPitch && e.resinStacks > 0) dmg *= 1 + p.bonusVsStatus;
      if (!isPitch && e.crystalTimer > 0) {
        dmg = this.applyFrostShatter(e, dmg, src);
      }

      this.dealDamage(e, dmg, isPitch ? 'physical' : 'mortar', src, p.hasEmber);
    }
  }

  private spawnLimitedHazard(
    sourceUid: number,
    kind: GroundHazard['kind'],
    x: number,
    y: number,
    radius: number,
    duration: number,
    damage: number,
    maxPerTower: number
  ): void {
    const nearest = nearestPointOnPath(x, y);
    if (nearest.distance > 70) return;

    const existing = this.hazards.filter((h) => h.sourceUid === sourceUid && h.kind === kind);
    if (existing.length >= maxPerTower) {
      const oldest = existing[0];
      const idx = this.hazards.indexOf(oldest);
      if (idx !== -1) this.hazards.splice(idx, 1);
    }

    this.hazards.push({
      uid: this.nextUid++,
      kind,
      sourceUid,
      x: nearest.x,
      y: nearest.y,
      radius,
      timer: duration,
      maxTimer: duration,
      tickTimer: 0.1,
      damage,
      distOnPath: nearest.dist,
    });
  }

  private hitSingleProjectile(p: Projectile, e: EnemyInstance, src: TowerInstance | null): void {
    if (p.applyResin > 0) {
      this.applyResin(e, p.applyResin, 4.6, false);
    }
    if (p.applyShred > 0) {
      e.shredTimer = Math.max(e.shredTimer, 4.5);
      e.shredStrength = Math.max(e.shredStrength, p.applyShred);
    }

    let dmg = p.damage;
    if (p.kind === 'burr') {
      if (e.resinStacks > 0 || e.crystalTimer > 0) dmg *= 1 + p.bonusVsStatus;
      if (e.crystalTimer > 0) dmg = this.applyFrostShatter(e, dmg, src);
    }

    const dmgType = p.kind === 'prism_shard' ? 'prism' : 'physical';
    this.dealDamage(e, dmg, dmgType, src, p.hasEmber);

    // Mini splash for burrs
    if (p.splashRadius > 0) {
      for (const other of [...this.enemies]) {
        if (other.hp <= 0 || other.uid === e.uid || other.burrowed) continue;
        if (Math.hypot(other.x - e.x, other.y - e.y) <= p.splashRadius + other.radius) {
          this.dealDamage(other, dmg * 0.5, 'physical', src, p.hasEmber);
        }
      }
    }

    // Crown Spectrum 2nd-generation refraction!
    if (p.kind === 'prism_shard' && p.refractDepth > 0 && (e.resinStacks > 0 || e.crystalTimer > 0 || e.mistTimer > 0)) {
      this.spawnPrismRefraction(p, e, p.refractDepth - 1, 2);
    }
  }

  private hitNeedleOnEnemy(p: Projectile, e: EnemyInstance, src: TowerInstance | null): void {
    let dmg = p.damage;
    if (e.resinStacks > 0) dmg *= 1 + p.bonusVsStatus;
    if (e.crystalTimer > 0) dmg = this.applyFrostShatter(e, dmg, src);

    if (p.applyVenom) {
      e.venomDps = Math.max(e.venomDps, p.sourceTier === 3 ? 38 : 24);
      e.venomTimer = Math.max(e.venomTimer, 5.2);
      e.venomSpread = e.venomSpread || p.venomSpread;
      e.venomSourceUid = p.sourceUid;
    }

    const hitStatus = e.resinStacks > 0 || e.crystalTimer > 0 || e.shield > 0 || e.mistTimer > 0;
    const dmgType = p.canRefract ? 'prism' : 'pierce';
    this.dealDamage(e, dmg, dmgType, src, p.hasEmber);

    if (p.canRefract && p.refractDepth > 0 && hitStatus) {
      this.spawnPrismRefraction(p, e, p.refractDepth - 1, 3);
    }
  }

  private spawnPrismRefraction(
    parent: Projectile,
    origin: EnemyInstance,
    nextDepth: number,
    count: number
  ): void {
    const candidates = this.enemies
      .filter(
        (e) =>
          e.uid !== origin.uid &&
          this.isTargetableByDirectTower(e) &&
          Math.hypot(e.x - origin.x, e.y - origin.y) <= 155
      )
      .sort((a, b) => Math.hypot(a.x - origin.x, a.y - origin.y) - Math.hypot(b.x - origin.x, b.y - origin.y));

    const n = Math.min(count, candidates.length);
    for (let i = 0; i < n; i++) {
      const target = candidates[i];
      const ang = Math.atan2(target.y - origin.y, target.x - origin.x);
      this.projectiles.push({
        uid: this.nextUid++,
        kind: 'prism_shard',
        sourceUid: parent.sourceUid,
        sourceType: 'needle',
        sourceTier: parent.sourceTier,
        sourceBranch: 'b',
        x: origin.x,
        y: origin.y,
        startX: origin.x,
        startY: origin.y,
        targetX: target.x,
        targetY: target.y,
        vx: Math.cos(ang) * 760,
        vy: Math.sin(ang) * 760,
        speed: 760,
        progress: 0,
        flightTime: 0,
        arcHeight: 0,
        targetUid: target.uid,
        damage: parent.damage * 0.56,
        splashRadius: 0,
        pierceLeft: 1,
        hitIds: new Set([origin.uid]),
        hasEmber: parent.hasEmber,
        applyResin: 0,
        applyShred: 0,
        applyVenom: false,
        venomSpread: false,
        canRefract: nextDepth > 0,
        refractDepth: nextDepth,
        bonusVsStatus: 0,
        color: '#ffb3f0',
        life: 0,
        maxLife: 0.65,
      });
      this.addEffect({
        kind: 'needle_trail',
        x: origin.x,
        y: origin.y,
        x2: target.x,
        y2: target.y,
        color: '#ffb3f0',
        timer: 0.18,
        maxTimer: 0.18,
        width: 1.8,
      });
    }
  }

  private applyResin(e: EnemyInstance, stacks: number, duration: number, canSnare = false): void {
    const prev = e.resinStacks;
    e.resinStacks = Math.min(3, e.resinStacks + stacks);
    e.resinTimer = Math.max(e.resinTimer, duration);
    if (canSnare && prev < 3 && e.resinStacks === 3 && !e.boss) {
      e.snareTimer = Math.max(e.snareTimer, 0.92);
      this.recordSynergy('snare', e.x, e.y, 'SNARED!', '#ffcf6e');
    }
  }

  private triggerAmberIgnite(target: EnemyInstance, src: TowerInstance | null, mult = 1.0): void {
    const stacks = target.resinStacks;
    if (stacks <= 0) return;
    target.resinStacks = 0;
    target.resinTimer = 0;

    const radius = (64 + stacks * 12) * Math.min(1.6, mult);
    const blastDmg = (34 + stacks * 24) * mult;

    this.recordSynergy('ignite', target.x, target.y, 'IGNITE!', '#ffaa44');
    this.addEffect({
      kind: 'explosion',
      x: target.x,
      y: target.y,
      radius,
      color: '#ff8c2b',
      accent: '#fff1a8',
      timer: 0.42,
      maxTimer: 0.42,
    });

    for (const e of [...this.enemies]) {
      if (e.hp <= 0 || e.burrowed) continue;
      if (Math.hypot(e.x - target.x, e.y - target.y) <= radius + e.radius) {
        e.scorchDps = Math.max(e.scorchDps, 18 + stacks * 8);
        e.scorchTimer = Math.max(e.scorchTimer, 4.0);
        this.dealDamage(e, blastDmg, 'ignite', src, false);
      }
    }
  }

  private applyFrostShatter(e: EnemyInstance, incomingDmg: number, src: TowerInstance | null): number {
    e.crystalTimer = 0;
    const bonusDmg = incomingDmg * 1.65 + Math.min(180, e.maxHp * 0.08);
    this.recordSynergy('shatter', e.x, e.y, 'SHATTER!', '#b8faff');
    this.addEffect({
      kind: 'shatter',
      x: e.x,
      y: e.y,
      radius: 44,
      color: '#c2fbff',
      timer: 0.36,
      maxTimer: 0.36,
    });

    // Check if any Tier 3 Rime Conservatory is nearby to trigger Ice-Dew Nova!
    const hasRime = this.towers.some(
      (tw) =>
        tw.type === 'mist' &&
        tw.branch === 'a' &&
        tw.tier === 3 &&
        Math.hypot(tw.x - e.x, tw.y - e.y) <= getTowerStats(tw).range + 45
    );
    if (hasRime) {
      for (const other of [...this.enemies]) {
        if (other.hp <= 0 || other.uid === e.uid || other.burrowed) continue;
        if (Math.hypot(other.x - e.x, other.y - e.y) <= 74 + other.radius) {
          other.chillBuild += 0.45;
          this.dealDamage(other, 45, 'mist', src, false);
        }
      }
    }
    return bonusDmg;
  }

  private recordSynergy(
    kind: 'ignite' | 'surge' | 'shatter' | 'bloom' | 'shred' | 'snare',
    x: number,
    y: number,
    label: string,
    color: string
  ): void {
    this.totalSynergies += 1;
    this.reactionCounts[kind] = (this.reactionCounts[kind] ?? 0) + 1;
    this.addFloatingTag(x, y - 16, label, color);
    this.emitSound({ type: 'reaction', kind, x });
  }

  private addFloatingTag(x: number, y: number, text: string, color: string): void {
    this.addEffect({
      kind: 'floating_text',
      x,
      y,
      text,
      color,
      timer: 0.72,
      maxTimer: 0.72,
    });
  }

  // ==================== DAMAGE PIPELINE & ENEMY TRIGGERS ====================

  private dealDamage(
    e: EnemyInstance,
    rawDamage: number,
    dmgType: 'physical' | 'mortar' | 'pierce' | 'prism' | 'voltaic' | 'voltaic_pierce' | 'burn' | 'ignite' | 'mist' | 'true',
    src: TowerInstance | null,
    emberInfused: boolean
  ): void {
    if (e.hp <= 0 || rawDamage <= 0) return;

    // Hearth Ember infusion can detonate Resin from adjacent tower shots (with brief cooldown)!
    if (
      emberInfused &&
      e.resinStacks >= 2 &&
      e.emberIgniteCooldown <= 0 &&
      dmgType !== 'ignite' &&
      dmgType !== 'burn'
    ) {
      e.emberIgniteCooldown = 1.1;
      this.triggerAmberIgnite(e, src, 0.85);
      if (e.hp <= 0) return;
    }

    const effectiveArmor = Math.max(0, e.baseArmor * (1 - e.shredStrength));
    let dmg = rawDamage;

    // Shredded vulnerability (+22% damage taken!)
    if (e.shredTimer > 0 && dmgType !== 'true') {
      dmg *= 1.22;
    }

    // 1. Prism Shield handling
    if (e.shield > 0 && dmgType !== 'prism' && dmgType !== 'true') {
      let shieldMult = 1.0;
      if (dmgType === 'voltaic' || dmgType === 'voltaic_pierce') {
        shieldMult = 2.6;
      } else if (dmgType === 'burn' || dmgType === 'ignite') {
        shieldMult = 0.22; // Mirrored carapace strongly reflects solar/thermal heat!
      } else if (
        dmgType === 'physical' ||
        dmgType === 'mortar' ||
        dmgType === 'pierce'
      ) {
        shieldMult = 0.4; // Prism Shield heavily deflects physical projectiles!
      }
      const shieldHit = dmg * shieldMult;
      e.shieldRegenDelay = 2.7;
      e.hitFlash = 0.8;
      if (shieldHit >= e.shield) {
        const overflowRatio = (shieldHit - e.shield) / shieldHit;
        if (src) src.damageDealt += e.shield;
        e.shield = 0;
        this.emitSound({ type: 'shield_hit', x: e.x, broken: true });
        this.addEffect({
          kind: 'shatter',
          x: e.x,
          y: e.y,
          radius: e.radius + 14,
          color: '#7ef4ff',
          timer: 0.32,
          maxTimer: 0.32,
        });
        dmg = dmg * overflowRatio;
      } else {
        e.shield -= shieldHit;
        if (src) src.damageDealt += shieldHit;
        this.emitSound({ type: 'shield_hit', x: e.x, broken: false });
        return;
      }
    }

    // 2. Armor mitigation
    let armorBlockedHeavy = false;
    if (dmgType === 'physical' || dmgType === 'mortar') {
      const reduced = dmg * (1 - effectiveArmor);
      if (effectiveArmor >= 0.45 && dmg >= 6) armorBlockedHeavy = true;
      dmg = Math.max(1.5, reduced);
    } else if (dmgType === 'pierce' || dmgType === 'prism') {
      dmg = dmg * (1 - effectiveArmor * 0.5); // Piercing ignores 50% of armor!
    } else if (dmgType === 'voltaic') {
      // Grounded Chitin heavily resists un-misted Voltaic arcs!
      if (effectiveArmor >= 0.35 && e.mistTimer <= 0) {
        dmg *= 0.35;
        armorBlockedHeavy = true;
      }
    } else if (dmgType === 'burn' || dmgType === 'ignite') {
      dmg = dmg * (1 - effectiveArmor * 0.25); // Heat mostly melts through armor!
    }
    // 'voltaic_pierce', 'mist', 'true' bypass armor!

    if (armorBlockedHeavy && !this.headless && src && src.type !== 'mist') {
      this.emitSound({ type: 'armor_clink', x: e.x });
      this.addEffect({
        kind: 'spark',
        x: e.x,
        y: e.y - 4,
        color: '#ffe08a',
        timer: 0.2,
        maxTimer: 0.2,
      });
    }

    const applied = Math.min(e.hp, dmg);
    e.hp -= applied;
    e.hitFlash = 1;
    if (src) {
      src.damageDealt += applied;
      e.damageTakenBySource[src.type] = (e.damageTakenBySource[src.type] ?? 0) + applied;
    }

    // 3. Mid-HP Enemy Counter Triggers
    const def = ENEMY_MAP[e.type];
    if (e.hp > 0) {
      // Mole-Grub Burrow trigger
      if (
        def.burrowThreshold &&
        !e.burrowUsed &&
        !e.burrowed &&
        e.hp / e.maxHp <= def.burrowThreshold
      ) {
        if (e.mistTimer <= 0 && e.crystalTimer <= 0 && e.shockTimer <= 0) {
          e.burrowUsed = true;
          e.burrowed = true;
          e.burrowTimer = 3.1;
          this.addFloatingTag(e.x, e.y - 16, 'BURROWED!', '#d1a87e');
        }
      }

      // Brood-Matriarch 50% HP mid-split
      if (
        e.type === 'matriarch' &&
        !e.matriarchHalfSpawned &&
        e.hp / e.maxHp <= 0.5
      ) {
        e.matriarchHalfSpawned = true;
        if (e.shockTimer <= 0 && e.crystalTimer <= 0) {
          this.spawnBroodlings(e, 2);
          this.addFloatingTag(e.x, e.y - 18, 'BROOD SPLIT!', '#e09eff');
        }
      }

      // Gilded Goliath Boss Phase Triggers
      if (e.boss) {
        const hpRatio = e.hp / e.maxHp;
        if (e.goliathPhase === 0 && hpRatio <= 0.66) {
          e.goliathPhase = 1;
          const escorts = this.wave >= 30 ? 3 : 2;
          for (let k = 0; k < escorts; k++) {
            this.spawnEnemy('wasp', this.wave >= 30 ? 2.1 : 1.35, Math.max(0, e.dist - 18 - k * 24));
          }
          if (this.wave >= 30) {
            this.spawnEnemy('scarab', 2.4, Math.max(0, e.dist - 36));
          }
          this.screenShake = Math.max(this.screenShake, 5);
          this.addFloatingTag(e.x, e.y - 26, 'CARAPACE RUSH!', '#ffd97d');
        } else if (e.goliathPhase === 1 && hpRatio <= 0.33) {
          e.goliathPhase = 2;
          // Emit Mildew Roar jamming nearby towers!
          this.hazards.push({
            uid: this.nextUid++,
            kind: 'mildew_cloud',
            sourceUid: 0,
            x: e.x,
            y: e.y,
            radius: 155,
            timer: 4.5,
            maxTimer: 4.5,
            tickTimer: 0,
            damage: 0,
            distOnPath: e.dist,
          });
          this.emitSound({ type: 'mildew', x: e.x });
          this.screenShake = Math.max(this.screenShake, 6);
          this.addFloatingTag(e.x, e.y - 28, 'BLIGHT ROAR!', '#ff7ec4');
        }
      }
      return;
    }

    // 4. ENEMY KILLED!
    this.handleEnemyDeath(e, src, dmgType);
  }

  private handleEnemyDeath(
    e: EnemyInstance,
    src: TowerInstance | null,
    killingType: string
  ): void {
    const idx = this.enemies.indexOf(e);
    if (idx !== -1) this.enemies.splice(idx, 1);

    this.totalKills += 1;
    if (src) src.kills += 1;

    // Dew reward (boosted by Nectar Lure / Sovereign Perfume!)
    const bonusMult = 1 + e.nectarBonus;
    const reward = Math.round(e.reward * bonusMult);
    this.dew += reward;
    if (e.nectarBonus > 0) {
      this.addFloatingTag(e.x, e.y - 10, `+${reward}`, '#ffe28a');
    }

    this.emitSound({ type: 'kill', boss: e.boss, x: e.x });
    this.addEffect({
      kind: 'explosion',
      x: e.x,
      y: e.y,
      radius: e.boss ? 68 : e.radius + 14,
      color: ENEMY_MAP[e.type].primaryColor,
      accent: ENEMY_MAP[e.type].accentColor,
      timer: e.boss ? 0.65 : 0.28,
      maxTimer: e.boss ? 0.65 : 0.28,
    });
    if (e.boss) {
      this.screenShake = Math.max(this.screenShake, 8);
    }

    // Venom-Bloom Death Detonation!
    if (e.venomTimer > 0) {
      const bloomSrc = this.getTowerByUid(e.venomSourceUid) ?? src;
      const pct = e.venomSpread ? 0.18 : 0.14;
      const cap = e.venomSpread ? 250 : 175;
      const blastDmg = Math.min(cap, Math.max(24, e.maxHp * pct));
      const rad = e.venomSpread ? 76 : 66;
      this.recordSynergy('bloom', e.x, e.y, 'BLOOM!', '#72f0a8');
      this.addEffect({
        kind: 'spore_burst',
        x: e.x,
        y: e.y,
        radius: rad,
        color: '#63f5a0',
        timer: 0.42,
        maxTimer: 0.42,
      });

      let spreadLeft = e.venomSpread ? 2 : 0;
      for (const other of [...this.enemies]) {
        if (other.hp <= 0 || other.burrowed || other.cloaked) continue;
        if (Math.hypot(other.x - e.x, other.y - e.y) <= rad + other.radius) {
          if (spreadLeft > 0 && other.venomTimer <= 0) {
            spreadLeft--;
            other.venomDps = Math.max(other.venomDps, 20);
            other.venomTimer = Math.max(other.venomTimer, 3.5);
            other.venomSpread = false; // 1-hop spread prevents infinite wipe chains!
            other.venomSourceUid = e.venomSourceUid;
          }
          this.dealDamage(other, blastDmg, 'true', bloomSrc, false);
        }
      }
    }

    // Spore-Mender Death Mildew Cloud (jams close towers!)
    if (e.type === 'mender' && e.sovereignTimer <= 0) {
      this.hazards.push({
        uid: this.nextUid++,
        kind: 'mildew_cloud',
        sourceUid: 0,
        x: e.x,
        y: e.y,
        radius: 108,
        timer: 3.6,
        maxTimer: 3.6,
        tickTimer: 0,
        damage: 0,
        distOnPath: e.dist,
      });
      this.emitSound({ type: 'mildew', x: e.x });
    }

    // Brood-Matriarch Death Split! (Suppressed to 1 if killed by Ignite/Venom-Bloom!)
    if (e.type === 'matriarch') {
      const suppressed = killingType === 'ignite' || e.venomTimer > 0;
      const spawnCount = suppressed ? 1 : ENEMY_MAP.matriarch.splitCount ?? 4;
      this.spawnBroodlings(e, spawnCount);
    }
  }

  private spawnBroodlings(parent: EnemyInstance, count: number): void {
    const hpScale = Math.max(1, parent.maxHp / ENEMY_MAP.matriarch.hp);
    for (let k = 0; k < count; k++) {
      const offset = (k - (count - 1) / 2) * 18;
      this.spawnEnemy('broodling', hpScale * 0.9, Math.max(0, Math.min(PATH_LENGTH - 25, parent.dist + offset)));
    }
  }

  // ==================== HEADLESS DETERMINISTIC ORDER EXECUTION ====================

  public executeSingleOrder(order: Order, recordUndo = false): 'done' | 'wait' | 'invalid' {
    const spot = findSpotByCoords(order.x, order.y);
    if (!spot) return 'invalid';

    if (order.action === 'sell') {
      const existing = this.getTowerAtSpot(spot.id);
      if (!existing) return 'invalid';
      this.sellTower(existing.uid, recordUndo);
      return 'done';
    }

    if (order.action === 'build') {
      if (this.getTowerAtSpot(spot.id)) return 'invalid';
      const rawId = (order.tower ?? '').split(':')[0].toLowerCase() as TowerId;
      const def = TOWER_MAP[rawId];
      if (!def) return 'invalid';
      if (this.dew < def.cost) return 'wait';
      const res = this.buildTower(spot.id, rawId, recordUndo);
      if (res.ok && res.tower && order.targetMode) {
        res.tower.targetMode = order.targetMode;
      }
      return res.ok ? 'done' : 'invalid';
    }

    if (order.action === 'upgrade') {
      const existing = this.getTowerAtSpot(spot.id);
      if (!existing) return 'invalid';
      const opt = resolveUpgradeOption(existing, order.tower, order.branch);
      if (!opt) return 'invalid';
      if (this.dew < opt.cost) return 'wait';
      const res = this.upgradeTower(existing.uid, order.branch, order.tower, recordUndo);
      return res.ok ? 'done' : 'invalid';
    }

    return 'invalid';
  }
}

/**
 * Headless deterministic full-game runner for `window.__td.play(seed, orders)`.
 * Runs up to 30 waves synchronously at fixed 60 Hz timestep and returns `{ wave, lives, won }`.
 */
export function runHeadlessGame(seed: number, orders: Order[]): PlayResult {
  const engine = new GameEngine(seed, true);
  const queue = (orders ?? []).map((o, idx) => ({ order: o, idx, done: false }));
  // Stable sort by wave ascending, preserving original order within same wave
  queue.sort((a, b) => a.order.wave - b.order.wave || a.idx - b.idx);

  const processOrdersForWave = (currentWave: number) => {
    // Allow repeated passes in case a sell frees up gold or spot for a build on the same wave
    let progress = true;
    while (progress) {
      progress = false;
      let blockedBuildOrUpgrade = false;
      for (const item of queue) {
        if (item.done) continue;
        if (item.order.wave > currentWave) break;

        // If an earlier build/upgrade is waiting for Dew, still allow subsequent sells on this wave
        if (blockedBuildOrUpgrade && item.order.action !== 'sell') continue;

        const res = engine.executeSingleOrder(item.order, false);
        if (res === 'done' || res === 'invalid') {
          item.done = true;
          progress = true;
        } else if (res === 'wait') {
          blockedBuildOrUpgrade = true;
        }
      }
    }
  };

  const MAX_TICKS_PER_WAVE = 60 * 240; // safety guard: 4 simulated minutes per wave

  for (let w = 1; w <= TOTAL_WAVES; w++) {
    // Pre-wave build phase for wave `w`
    processOrdersForWave(w);
    engine.startNextWave(false);

    let ticks = 0;
    let lastDew = engine.dew;
    while (engine.waveActive && !engine.lost && !engine.won && ticks < MAX_TICKS_PER_WAVE) {
      engine.step(FIXED_DT, false);
      ticks++;
      if (engine.dew !== lastDew) {
        lastDew = engine.dew;
        processOrdersForWave(w);
      }
    }

    if (engine.lost) {
      return { wave: engine.wave, lives: 0, won: false };
    }
    if (engine.won) {
      return { wave: TOTAL_WAVES, lives: engine.lives, won: true };
    }
  }

  return { wave: engine.wave, lives: engine.lives, won: engine.won };
}
