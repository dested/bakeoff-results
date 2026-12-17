export type TowerId = 'sundew' | 'mist' | 'bramble' | 'voltaic' | 'needle' | 'kiln';
export type BranchKey = 'a' | 'b';
export type TargetMode = 'first' | 'strong' | 'last' | 'marked';

export type EnemyId =
  | 'mite'
  | 'scarab'
  | 'wasp'
  | 'moth'
  | 'grub'
  | 'cicada'
  | 'mender'
  | 'matriarch'
  | 'broodling'
  | 'goliath';

export interface Vec2 {
  x: number;
  y: number;
}

export interface BuildSpot {
  id: number;
  x: number;
  y: number;
  zone: 'sluice' | 'hairpin' | 'cloister' | 'approach';
  elevated?: boolean; // Sun-Plinth: +15% range
  label: string;
}

export interface Order {
  wave: number;
  action: 'build' | 'upgrade' | 'sell';
  tower?: string;
  x: number;
  y: number;
  branch?: BranchKey;
  targetMode?: TargetMode;
}

export interface PlayResult {
  wave: number;
  lives: number;
  won: boolean;
}

export interface TowerUpgradeTier {
  id: string; // e.g., "sundew:pitch"
  branch: BranchKey;
  tier: 2 | 3;
  name: string;
  shortName: string;
  cost: number;
  summary: string;
  synergyNote: string;
  range: number;
  fireRate: number; // shots/pulses per second
  damage: number;
  splashRadius?: number;
  chainCount?: number;
  pierceCount?: number;
  projectileSpeed?: number;
  auraRadius?: number;
  auraRateBonus?: number;
  auraDamageBonus?: number;
  auraRangeBonus?: number;
}

export interface TowerDef {
  id: TowerId;
  name: string;
  shortName: string;
  hotkey: string;
  cost: number;
  role: string;
  weakness: string;
  description: string;
  synergies: string[];
  color: string;
  accent: string;
  base: {
    range: number;
    fireRate: number;
    damage: number;
    splashRadius?: number;
    chainCount?: number;
    pierceCount?: number;
    projectileSpeed?: number;
    auraRadius?: number;
    auraRateBonus?: number;
  };
  branches: {
    a: [TowerUpgradeTier, TowerUpgradeTier]; // Tier 2A, Tier 3A
    b: [TowerUpgradeTier, TowerUpgradeTier]; // Tier 2B, Tier 3B
  };
}

export interface TowerInstance {
  uid: number;
  spotId: number;
  x: number;
  y: number;
  elevated: boolean;
  type: TowerId;
  tier: 1 | 2 | 3;
  branch: BranchKey | null;
  targetMode: TargetMode;
  totalSpent: number;
  cooldown: number;
  angle: number;
  kills: number;
  damageDealt: number;
  // Special internal states
  charge: number; // Arc Capacitor charge (0..1)
  burstCounter: number; // Storm Belljar / Hearth cleanse counter
  beamTargetId: number | null; // Sun-Glass Focus lock-on
  beamRamp: number; // 0..1 continuous beam ramp
  beamPulseTimer: number;
  flareAngle: number; // Solar Flare Lens sweep
  flareActive: number;
  jamTimer: number; // Mildew Cloud fire-rate debuff
  recoil: number; // visual recoil animation 0..1
  fireFlash: number; // visual muzzle flash 0..1
  // Computed live buffs from nearby Kilns
  buffRateMult: number;
  buffDamageMult: number;
  buffRangeMult: number;
  buffHasEmber: boolean;
  buffSources: number[]; // uids of Kilns buffing this tower
}

export interface EnemyDef {
  id: EnemyId;
  name: string;
  tag: string;
  hp: number;
  speed: number; // px/sec
  armor: number; // 0..0.85 physical damage reduction
  shield: number; // regenerating prism shield pool
  reward: number; // Dew dropped on kill
  lifeCost: number; // Petals lost on leak
  radius: number;
  flying?: boolean;
  cloakCycle?: number; // Veil-Moth cloak interval
  burrowThreshold?: number; // Mole-Grub triggers burrow after losing this fraction of HP
  healRadius?: number;
  healPerSec?: number;
  splitCount?: number; // Brood-Matriarch spawns
  boss?: boolean;
  primaryColor: string;
  accentColor: string;
  counterHint: string;
  description: string;
}

export interface EnemyInstance {
  uid: number;
  type: EnemyId;
  dist: number; // distance along path
  x: number;
  y: number;
  angle: number;
  maxHp: number;
  hp: number;
  maxShield: number;
  shield: number;
  shieldRegenDelay: number;
  baseSpeed: number;
  baseArmor: number;
  reward: number;
  lifeCost: number;
  radius: number;
  flying: boolean;
  boss: boolean;
  // Status effects
  resinStacks: number; // 0..3
  resinTimer: number;
  snareTimer: number; // rooted by Pitch Lobber
  mistTimer: number; // Drenched/Conductive + reveals cloak
  nectarBonus: number; // 0, 0.35, or 0.50 extra Dew
  sovereignTimer: number; // anti-heal + shield dissolve
  chillBuild: number; // 0..1 -> triggers Crystallize
  crystalTimer: number; // frozen solid + shatter vulnerable
  shredTimer: number; // armor stripped
  shredStrength: number; // 0.5 to 1.0
  scorchDps: number;
  scorchTimer: number;
  venomDps: number;
  venomTimer: number;
  venomSpread: boolean; // Tier 3 Plague Orchid
  venomSourceUid: number;
  shockTimer: number; // micro-stun + ability interrupt
  staggerCooldown: number; // prevents Nectar Lure infinite knockback
  frostCooldown: number; // brief thaw immunity prevents infinite Frost-Still lock
  emberIgniteCooldown: number; // prevents infinite per-frame Hearth ignite spam
  // Enemy-specific behavior timers
  cloaked: boolean;
  cloakTimer: number;
  burrowed: boolean;
  burrowTimer: number;
  burrowUsed: boolean;
  healTimer: number;
  matriarchHalfSpawned: boolean;
  goliathPhase: 0 | 1 | 2;
  hitFlash: number;
  wobblePhase: number;
  // For leak diagnostics
  damageTakenBySource: Partial<Record<TowerId, number>>;
}

export interface Projectile {
  uid: number;
  kind: 'sap' | 'pitch' | 'mortar' | 'burr' | 'needle' | 'prism_shard';
  sourceUid: number;
  sourceType: TowerId;
  sourceTier: 1 | 2 | 3;
  sourceBranch: BranchKey | null;
  x: number;
  y: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  vx: number;
  vy: number;
  speed: number;
  progress: number; // for arcing mortars/pitch (0..1)
  flightTime: number;
  arcHeight: number;
  targetUid: number | null;
  damage: number;
  splashRadius: number;
  pierceLeft: number;
  hitIds: Set<number>;
  hasEmber: boolean;
  applyResin: number;
  applyShred: number;
  applyVenom: boolean;
  venomSpread: boolean;
  canRefract: boolean;
  refractDepth: number;
  bonusVsStatus: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface GroundHazard {
  uid: number;
  kind: 'resin_pool' | 'bramble_vines' | 'ironwood_vines' | 'molten_glass' | 'mildew_cloud';
  sourceUid: number;
  x: number;
  y: number;
  radius: number;
  timer: number;
  maxTimer: number;
  tickTimer: number;
  damage: number;
  distOnPath: number;
}

export interface VisualEffect {
  kind:
    | 'lightning'
    | 'beam'
    | 'ring'
    | 'explosion'
    | 'needle_trail'
    | 'floating_text'
    | 'heal_ring'
    | 'shatter'
    | 'spore_burst'
    | 'petal_drop'
    | 'spark';
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  points?: Vec2[];
  radius?: number;
  color: string;
  accent?: string;
  text?: string;
  timer: number;
  maxTimer: number;
  width?: number;
}

export interface LeakRecord {
  wave: number;
  time: number;
  enemyType: EnemyId;
  enemyName: string;
  hpRemainingPct: number;
  shieldRemainingPct: number;
  lifeCost: number;
  reason: string;
  hint: string;
}

export interface WaveGroup {
  enemy: EnemyId;
  count: number;
  interval: number;
  delay: number; // seconds from wave start
  hpScale?: number;
}

export interface WaveDef {
  wave: number;
  title: string;
  subtitle: string;
  clearBonus: number;
  groups: WaveGroup[];
}

export type SoundEvent =
  | { type: 'fire'; tower: TowerId; tier: number; branch: BranchKey | null; x: number }
  | { type: 'reaction'; kind: 'ignite' | 'surge' | 'shatter' | 'bloom' | 'shred' | 'snare' | 'reveal'; x: number }
  | { type: 'armor_clink'; x: number }
  | { type: 'shield_hit'; x: number; broken: boolean }
  | { type: 'kill'; boss: boolean; x: number }
  | { type: 'leak'; lifeCost: number }
  | { type: 'build'; x: number }
  | { type: 'upgrade'; tier: number; x: number }
  | { type: 'sell'; x: number }
  | { type: 'undo' }
  | { type: 'wave_start'; wave: number; boss: boolean }
  | { type: 'wave_clear'; wave: number }
  | { type: 'victory' }
  | { type: 'defeat' }
  | { type: 'mildew'; x: number };

export interface UndoSnapshot {
  dew: number;
  towers: TowerInstance[];
  nextUid: number;
  label: string;
}
