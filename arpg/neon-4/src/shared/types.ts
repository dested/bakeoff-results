export type ClassId = 'ironbound' | 'weaver' | 'nightstalker';

export type ZoneId = 'town' | 'barrow' | 'ossuary' | 'bastion' | 'sanctum';

export type EquipSlot = 'weapon' | 'offhand' | 'helm' | 'armor' | 'ring' | 'amulet';

export type Rarity = 'common' | 'magic' | 'rare' | 'epic' | 'legendary';

export type ElementType = 'physical' | 'fire' | 'frost' | 'lightning' | 'venom' | 'shadow';

export type WeaponVisual =
  | 'sword'
  | 'greatsword'
  | 'axe'
  | 'mace'
  | 'staff'
  | 'wand'
  | 'crossbow'
  | 'daggers';

export type OffhandVisual =
  | 'none'
  | 'kite_shield'
  | 'tower_shield'
  | 'grimoire'
  | 'orb'
  | 'quiver'
  | 'dirk';

export type HelmVisual =
  | 'none'
  | 'hood'
  | 'iron_helm'
  | 'horned_helm'
  | 'greathelm'
  | 'crown'
  | 'witch_hat'
  | 'skull_mask';

export type ArmorVisual =
  | 'tunic'
  | 'hauberk'
  | 'plate'
  | 'vestments'
  | 'demonhide';

export type StatKey = 'might' | 'vitality' | 'arcana' | 'agility';

export type ItemStatKey =
  | 'attackPower'
  | 'spellPower'
  | 'armor'
  | 'maxHp'
  | 'maxResource'
  | 'attackSpeed'
  | 'moveSpeed'
  | 'critChance'
  | 'critDamage'
  | 'lifeOnHit'
  | 'cdr'
  | 'magicFind'
  | 'might'
  | 'vitality'
  | 'arcana'
  | 'agility';

export interface ItemAffix {
  stat: ItemStatKey;
  value: number;
}

export type LegendaryPowerId =
  | 'cindermaw'
  | 'frostcrown'
  | 'stormweaver_spire'
  | 'nightveil_mantle'
  | 'vampiric_band'
  | 'aegis_dawn'
  | 'venomfang_blades'
  | 'eclipse_signet'
  | 'galestrider_ring'
  | 'fallen_king_crown'
  | 'vesperbrand'
  | 'soulrender_focus';

export interface ItemData {
  id: string;
  name: string;
  baseType: string;
  slot: EquipSlot;
  rarity: Rarity;
  itemLevel: number;
  classReq?: ClassId;
  visual: string;
  element?: ElementType;
  basePower: number; // weapon damage or armor value
  affixes: ItemAffix[];
  temper: number; // 0..5
  sellValue: number;
  legendaryId?: LegendaryPowerId;
  legendaryDesc?: string;
  flavor?: string;
}

export interface VisualGear {
  weapon: WeaponVisual;
  weaponRarity: Rarity;
  weaponElement?: ElementType;
  weaponTemper: number;
  offhand: OffhandVisual;
  offhandRarity: Rarity;
  helm: HelmVisual;
  helmRarity: Rarity;
  armor: ArmorVisual;
  armorRarity: Rarity;
  hasLegendary: boolean;
}

export interface ComputedStats {
  maxHp: number;
  maxResource: number;
  resourceRegen: number;
  hpRegen: number;
  attackPower: number;
  spellPower: number;
  armor: number;
  attackSpeed: number; // multiplier, 1.0 base
  moveSpeed: number; // world units / sec
  critChance: number; // 0..0.75
  critDamage: number; // multiplier e.g. 1.75
  lifeOnHit: number;
  cdr: number; // 0..0.45
  magicFind: number; // 0..2.0
  might: number;
  vitality: number;
  arcana: number;
  agility: number;
  element: ElementType;
  legendaries: LegendaryPowerId[];
}

export type PackAffixId =
  | 'vampiric'
  | 'molten'
  | 'arcane'
  | 'swift'
  | 'frostborn'
  | 'berserker'
  | 'shielding';

export type MonsterArchetypeId =
  | 'thrall'
  | 'bone_archer'
  | 'blight_hound'
  | 'barrow_brute'
  | 'gravewarden'
  | 'hollow_wraith'
  | 'plague_bloater'
  | 'necrolyte'
  | 'cinderblade'
  | 'pyre_acolyte'
  | 'obsidian_colossus'
  | 'eclipse_pylon'
  | 'malakor_boss'
  | 'training_dummy';

export type SkillSlot = 'lmb' | 'rmb' | 'q' | 'w' | 'e' | 'r';

export interface ActiveBuff {
  id: string;
  name: string;
  icon: string;
  expiresAt: number;
  positive: boolean;
}

export interface GroundLootSnap {
  id: string;
  x: number;
  z: number;
  kind: 'item' | 'gold' | 'potion';
  gold?: number;
  potionKind?: 'hp' | 'mp';
  item?: ItemData;
  ownerId?: string;
  ownerUntil?: number;
  createdAt: number;
}

export interface PlayerPublicMeta {
  id: string;
  name: string;
  classId: ClassId;
  level: number;
  gear: VisualGear;
  partyId: string | null;
  isShowcase?: boolean;
}

export interface PlayerDynamicSnap {
  id: string;
  x: number;
  z: number;
  dir: number;
  hp: number;
  maxHp: number;
  res: number;
  maxRes: number;
  shield: number;
  level: number;
  anim: number; // 0 idle, 1 run, 2 attack, 3 cast, 4 spin, 5 leap, 6 dead, 7 channel
  animT: number;
  flags: number; // bitmask: 1=cloaked, 2=aegis, 4=bannerBuff, 8=inTown, 16=stunned, 32=elixirFury, 64=elixirIron
  zone: ZoneId;
}

export interface MonsterSnap {
  id: string;
  archetype: MonsterArchetypeId;
  name: string;
  x: number;
  z: number;
  dir: number;
  hp: number;
  maxHp: number;
  level: number;
  isLeader: boolean;
  isBoss: boolean;
  bossPhase?: number;
  affixes?: PackAffixId[];
  anim: number; // 0 idle, 1 walk, 2 attack, 3 windup, 4 dead, 5 shieldUp
  status: number; // bitmask: 1=frozen, 2=chilled, 4=burning, 8=poisoned, 16=marked, 32=sundered, 64=stunned, 128=immune
}

export interface ProjectileSnap {
  id: string;
  kind: string;
  x: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  element: ElementType;
  fromPlayer: boolean;
}

export interface HazardSnap {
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
  x: number;
  z: number;
  tx?: number;
  tz?: number;
  radius: number;
  angle?: number;
  progress: number; // 0..1
  fromPlayer: boolean;
  label?: string;
}

export interface CombatEvent {
  type:
    | 'damage'
    | 'heal'
    | 'skill_fx'
    | 'level_up'
    | 'death'
    | 'boss_phase'
    | 'loot_drop'
    | 'emote'
    | 'ward_flash';
  x: number;
  z: number;
  tx?: number;
  tz?: number;
  value?: number;
  crit?: boolean;
  element?: ElementType;
  skill?: string;
  entityId?: string;
  targetId?: string;
  text?: string;
  rarity?: Rarity;
  phase?: number;
}

export interface SelfPrivateState {
  id: string;
  name: string;
  classId: ClassId;
  level: number;
  xp: number;
  xpNext: number;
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
  cooldowns: Record<SkillSlot, number>; // ms remaining
  buffs: ActiveBuff[];
  unlockedWaystones: ZoneId[];
  kills: number;
  bossKills: number;
  deaths: number;
  computed: ComputedStats;
}

export interface PartyInfo {
  id: string;
  leaderId: string;
  members: Array<{
    id: string;
    name: string;
    classId: ClassId;
    level: number;
    hp: number;
    maxHp: number;
    x: number;
    z: number;
    zone: ZoneId;
  }>;
}

export interface TradeState {
  tradeId: string;
  partnerId: string;
  partnerName: string;
  myItems: ItemData[];
  myGold: number;
  myLocked: boolean;
  partnerItems: ItemData[];
  partnerGold: number;
  partnerLocked: boolean;
}

export interface ChatMessage {
  id: string;
  channel: 'global' | 'zone' | 'party' | 'trade' | 'system';
  senderId?: string;
  senderName?: string;
  text: string;
  linkedItem?: ItemData;
  timestamp: number;
}

export interface OnlinePlayerSummary {
  id: string;
  name: string;
  classId: ClassId;
  level: number;
  zone: ZoneId;
  partyId: string | null;
}

// ---------- Client -> Server Messages ----------
export type ClientMsg =
  | { type: 'join'; name: string; classId: ClassId; token?: string; film?: boolean }
  | { type: 'ping'; t: number }
  | { type: 'input'; seq: number; dx: number; dz: number; dir?: number; dt: number }
  | { type: 'cast'; slot: SkillSlot; tx: number; tz: number; targetId?: string }
  | { type: 'pickup'; lootId: string }
  | { type: 'equip'; itemId: string }
  | { type: 'unequip'; slot: EquipSlot }
  | { type: 'use_potion'; kind: 'hp' | 'mp' }
  | { type: 'spend_stat'; stat: StatKey }
  | { type: 'spend_talent'; talentId: string }
  | { type: 'vendor_buy'; offerId: string }
  | { type: 'vendor_sell'; itemId: string }
  | { type: 'vendor_sell_junk' }
  | { type: 'vendor_gamble'; slot: EquipSlot }
  | { type: 'vendor_temper'; itemId: string; equippedSlot?: EquipSlot }
  | { type: 'stash_deposit'; itemId: string }
  | { type: 'stash_withdraw'; itemId: string }
  | { type: 'waystone_travel'; zone: ZoneId }
  | { type: 'town_portal' }
  | { type: 'respawn' }
  | { type: 'party_invite'; targetId: string }
  | { type: 'party_respond'; partyId: string; accept: boolean }
  | { type: 'party_leave' }
  | { type: 'party_warp' }
  | { type: 'trade_request'; targetId: string }
  | { type: 'trade_respond'; tradeId: string; accept: boolean }
  | { type: 'trade_add_item'; itemId: string }
  | { type: 'trade_remove_item'; itemId: string }
  | { type: 'trade_set_gold'; gold: number }
  | { type: 'trade_lock'; locked: boolean }
  | { type: 'trade_cancel' }
  | { type: 'inspect'; targetId: string }
  | { type: 'chat'; channel: 'global' | 'zone' | 'party' | 'trade'; text: string; linkItemId?: string }
  | { type: 'emote'; kind: 'wave' | 'cheer' | 'taunt' | 'boss' }
  | { type: 'film_command'; action: 'start_showcase' | 'sync_party' };

// ---------- Server -> Client Messages ----------
export type ServerMsg =
  | {
      type: 'welcome';
      id: string;
      token: string;
      serverTime: number;
      self: SelfPrivateState;
      x: number;
      z: number;
      bossRespawnSec: number;
    }
  | { type: 'error'; message: string; code?: string }
  | { type: 'pong'; t: number; serverTime: number }
  | {
      type: 'snapshot';
      serverTime: number;
      ackSeq: number;
      selfX: number;
      selfZ: number;
      selfMoveSpeed: number;
      players: PlayerDynamicSnap[];
      playerMetas?: PlayerPublicMeta[]; // only sent for newly visible or changed players
      monsters: MonsterSnap[];
      projectiles: ProjectileSnap[];
      hazards: HazardSnap[];
      loot: GroundLootSnap[];
      events: CombatEvent[];
      bossRespawnSec: number;
    }
  | { type: 'self_state'; self: SelfPrivateState }
  | { type: 'online_list'; players: OnlinePlayerSummary[] }
  | { type: 'party_update'; party: PartyInfo | null }
  | { type: 'party_invite_received'; partyId: string; fromId: string; fromName: string }
  | { type: 'trade_request_received'; tradeId: string; fromId: string; fromName: string }
  | { type: 'trade_update'; trade: TradeState | null; reason?: string }
  | {
      type: 'inspect_result';
      id: string;
      name: string;
      classId: ClassId;
      level: number;
      equipment: Partial<Record<EquipSlot, ItemData>>;
      computed: ComputedStats;
      kills: number;
      bossKills: number;
    }
  | { type: 'chat_msg'; msg: ChatMessage }
  | { type: 'loot_acquired'; kind: 'item' | 'gold' | 'potion'; name: string; rarity?: Rarity; gold?: number }
  | { type: 'kill_credit'; monsterName: string; archetype: MonsterArchetypeId; isLeader: boolean; isBoss: boolean; xp: number }
  | { type: 'announcement'; text: string; tone: 'gold' | 'crimson' | 'info' };
