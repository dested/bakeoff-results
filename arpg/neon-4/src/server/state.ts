import type { ServerWebSocket } from 'bun';
import type {
  ActiveBuff,
  ClassId,
  CombatEvent,
  ComputedStats,
  ElementType,
  EquipSlot,
  GroundLootSnap,
  ItemData,
  MonsterArchetypeId,
  PackAffixId,
  Rarity,
  SkillSlot,
  StatKey,
  VisualGear,
  ZoneId,
} from '../shared/types';
import type { RateLimiter } from './security';

export interface SocketData {
  playerId: string | null;
  limiter: RateLimiter;
  filmClient: boolean;
}

export interface ServerPlayer {
  id: string;
  ws: ServerWebSocket<SocketData> | null; // null for AI showcase companions
  nameKey: string;
  name: string;
  token: string;
  classId: ClassId;
  level: number;
  xp: number;
  gold: number;
  statPoints: number;
  talentPoints: number;
  stats: Record<StatKey, number>;
  talents: Record<string, number>;
  equipment: Partial<Record<EquipSlot, ItemData>>;
  inventory: ItemData[];
  stash: ItemData[];
  hpPotions: number;
  mpPotions: number;
  potionCdUntil: number;
  unlockedWaystones: ZoneId[];
  kills: number;
  bossKills: number;
  deaths: number;

  // Dynamic runtime state
  x: number;
  z: number;
  dir: number;
  hp: number;
  res: number;
  shield: number;
  shieldExpiresAt: number;
  dead: boolean;
  deadAt: number;
  anim: number;
  animUntil: number;
  animT: number;
  zone: ZoneId;
  computed: ComputedStats;
  gear: VisualGear;
  gearVersion: number;

  // Cooldowns & active channels
  cooldowns: Record<SkillSlot, number>; // timestamp when ready
  gcdUntil: number;
  comboCount: number;
  whirlwindUntil: number;
  whirlwindNextTick: number;
  barrageUntil: number;
  barrageNextTick: number;
  barrageDir: number;
  aegisUntil: number;
  aegisNextPulse: number;
  guaranteedCritUntil: number;
  vampiricCdUntil: number;
  stunnedUntil: number;
  buffs: ActiveBuff[];

  // Anti-cheat movement time budget & reconciliation
  lastProcessedSeq: number;
  moveBudgetSec: number;
  lastMoveInputTime: number;
  lastInputDx: number;
  lastInputDz: number;

  // Social
  partyId: string | null;
  activeTradeId: string | null;
  seenPlayerVersions: Map<string, number>;
  dirtySave: boolean;
  privateDirty: boolean;

  // Showcase / Film isolation (never tradable or exploitable by normal players)
  isShowcase: boolean;
  showcaseOwnerId?: string;
  aiRole?: 'town_idle' | 'companion_weaver' | 'companion_stalker';
}

export interface ServerMonster {
  id: string;
  campId: string;
  archetype: MonsterArchetypeId;
  name: string;
  zone: ZoneId;
  level: number;
  isLeader: boolean;
  isBoss: boolean;
  affixes: PackAffixId[];
  homeX: number;
  homeZ: number;
  x: number;
  z: number;
  dir: number;
  hp: number;
  maxHp: number;
  baseMaxHp: number;
  damage: number;
  armor: number;
  moveSpeed: number;
  radius: number;
  anim: number;
  animUntil: number;
  dead: boolean;
  deadAt: number;
  leashUntil: number;
  targetId: string | null;
  nextAttackAt: number;
  specialCdAt: number;
  shieldUpUntil: number;
  immuneUntil: number;

  // Status effects
  frozenUntil: number;
  chilledUntil: number;
  stunnedUntil: number;
  sunderedUntil: number;
  markedUntil: number;
  markedBy: string | null;
  burnUntil: number;
  burnDps: number;
  burnOwner: string | null;
  poisonUntil: number;
  poisonDps: number;
  poisonOwner: string | null;
  nextDotTick: number;

  // Boss specific state
  bossPhase: number; // 1, 2, 3
  bossPhase2Triggered: boolean;
  bossPhase3Triggered: boolean;
  bossPylonIds: string[];
  bossNextBigAt: number;
  bossEnraged: boolean;

  // Damage attribution for fair XP & loot credit
  damageByPlayer: Map<string, number>;
  summonedBy?: string;
}

export interface ServerProjectile {
  id: string;
  kind: string;
  ownerId: string;
  fromPlayer: boolean;
  x: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  damage: number;
  element: ElementType;
  pierce: number;
  hitIds: Set<string>;
  expiresAt: number;
  explodeRadius?: number;
  leavesFirePool?: boolean;
  poisonDps?: number;
  appliesChill?: boolean;
  guaranteedCrit?: boolean;
  lifeOnHit?: number;
  critChance?: number;
  critDamage?: number;
}

export interface ServerHazard {
  id: string;
  kind:
    | 'telegraph_circle'
    | 'telegraph_line'
    | 'telegraph_cone'
    | 'fire_pool'
    | 'poison_cloud'
    | 'singularity'
    | 'war_banner'
    | 'town_portal'
    | 'safe_rune'
    | 'eclipse_beam'
    | 'arcane_orb'
    | 'pylon_tether';
  ownerId: string;
  fromPlayer: boolean;
  x: number;
  z: number;
  tx?: number;
  tz?: number;
  radius: number;
  angle: number;
  createdAt: number;
  expiresAt: number;
  nextTickAt: number;
  tickIntervalMs: number;
  damage: number;
  element: ElementType;
  triggered: boolean;
  partyId?: string | null;
  label?: string;
  extra?: Record<string, number | boolean | string>;
}

export interface ServerLoot extends GroundLootSnap {
  expiresAt: number;
  showcaseOnly?: boolean;
}

export interface ServerParty {
  id: string;
  leaderId: string;
  memberIds: Set<string>;
  pendingInvites: Map<string, number>; // targetPlayerId -> expiresAt
}

export interface ServerTrade {
  id: string;
  aId: string;
  bId: string;
  status: 'pending' | 'active';
  createdAt: number;
  aItems: string[]; // itemIds
  bItems: string[];
  aGold: number;
  bGold: number;
  aLocked: boolean;
  bLocked: boolean;
}

export interface EventBuffer {
  events: Array<{ x: number; z: number; ev: CombatEvent }>;
}
