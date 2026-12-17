import type { MonsterArchetypeId, ZoneId } from './types';

export interface BoxObstacle {
  id: string;
  x: number; // center x
  z: number; // center z
  hw: number; // half-width (x)
  hd: number; // half-depth (z)
  height: number;
  kind:
    | 'town_wall'
    | 'house'
    | 'forge'
    | 'apothecary'
    | 'ruin_wall'
    | 'crypt'
    | 'cliff'
    | 'pillar'
    | 'gate_tower'
    | 'basalt_wall'
    | 'lava_chasm';
  zone: ZoneId;
}

export interface CircleObstacle {
  id: string;
  x: number;
  z: number;
  r: number;
  height: number;
  kind: 'tree' | 'brazier' | 'waystone' | 'fountain' | 'statue' | 'obelisk' | 'gravestone' | 'rock' | 'barrel';
  zone: ZoneId;
}

export interface NpcDef {
  id: string;
  name: string;
  title: string;
  role: 'blacksmith' | 'apothecary' | 'stash' | 'waystone';
  x: number;
  z: number;
  dir: number;
  zone: ZoneId;
}

export interface WaystoneDef {
  zone: ZoneId;
  name: string;
  x: number;
  z: number;
}

export interface MonsterCampDef {
  id: string;
  zone: ZoneId;
  x: number;
  z: number;
  radius: number;
  mobs: MonsterArchetypeId[];
  leaderArchetype?: MonsterArchetypeId;
  leaderChance: number;
  levelMin: number;
  levelMax: number;
  respawnSec: number;
}

export interface ZoneMeta {
  id: ZoneId;
  name: string;
  subtitle: string;
  levelRange: string;
  minZ: number;
  maxZ: number;
  safe: boolean;
}

export const WORLD_BOUNDS = {
  minX: -96,
  maxX: 96,
  minZ: -172,
  maxZ: 96,
};

export const TOWN_BOUNDS = {
  minX: -30,
  maxX: 30,
  minZ: 46,
  maxZ: 92,
};

export const TOWN_SPAWN = { x: 0, z: 68 };
export const TOWN_GATE = { x: 0, z: 45 };
export const BOSS_CENTER = { x: 0, z: -151 };
export const BOSS_ARENA_RADIUS = 21;

export const BOSS_PYLONS = [
  { x: -13, z: -158 },
  { x: 13, z: -158 },
  { x: 0, z: -138 },
];

export const ZONES: Record<ZoneId, ZoneMeta> = {
  town: {
    id: 'town',
    name: 'Lanternhold Sanctuary',
    subtitle: 'Safe Haven · Hearth of the Last Vigil',
    levelRange: 'Safe Zone',
    minZ: 46,
    maxZ: 96,
    safe: true,
  },
  barrow: {
    id: 'barrow',
    name: 'The Weeping Barrow',
    subtitle: 'Mist-drenched moors and sunken graves',
    levelRange: 'Lv 1 – 4',
    minZ: -14,
    maxZ: 46,
    safe: false,
  },
  ossuary: {
    id: 'ossuary',
    name: 'The Sunken Ossuary',
    subtitle: 'Crumbling cathedrals of silent bone',
    levelRange: 'Lv 4 – 7',
    minZ: -76,
    maxZ: -14,
    safe: false,
  },
  bastion: {
    id: 'bastion',
    name: 'The Cinder Bastion',
    subtitle: 'Scorched obsidian ramparts above magma rifts',
    levelRange: 'Lv 7 – 10',
    minZ: -130,
    maxZ: -76,
    safe: false,
  },
  sanctum: {
    id: 'sanctum',
    name: 'The Obsidian Sanctum',
    subtitle: 'Seat of Malakor, the Eclipse Sovereign',
    levelRange: 'Boss · Lv 8–10',
    minZ: -172,
    maxZ: -130,
    safe: false,
  },
};

export const WAYSTONES: WaystoneDef[] = [
  { zone: 'town', name: 'Lanternhold Square', x: 0, z: 64 },
  { zone: 'barrow', name: 'Barrow Crossroads', x: -8, z: 16 },
  { zone: 'ossuary', name: 'Ossuary Cloister', x: 8, z: -42 },
  { zone: 'bastion', name: 'Cinder Gate', x: -8, z: -120 },
];

export const NPCS: NpcDef[] = [
  {
    id: 'npc_garrick',
    name: 'Garrick',
    title: 'Forgemaster · Sell, Gamble & Temper',
    role: 'blacksmith',
    x: -14.5,
    z: 66,
    dir: Math.PI * 0.35,
    zone: 'town',
  },
  {
    id: 'npc_mirella',
    name: 'Mirella',
    title: 'Apothecary · Flasks & Elixirs',
    role: 'apothecary',
    x: 14.5,
    z: 66,
    dir: -Math.PI * 0.35,
    zone: 'town',
  },
  {
    id: 'npc_stash',
    name: 'Sanctuary Vault',
    title: 'Personal Stash Chest',
    role: 'stash',
    x: -7.5,
    z: 75.5,
    dir: 0,
    zone: 'town',
  },
];

// Road ribbons for rendering cobblestone/dirt paths & bot navigation guidance
export interface RoadSegment {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  width: number;
  zone: ZoneId;
}

export const ROADS: RoadSegment[] = [
  // Main spine north from Lanternhold through all zones
  { x1: 0, z1: 78, x2: 0, z2: 46, width: 7.5, zone: 'town' },
  { x1: -16, z1: 66, x2: 16, z2: 66, width: 5.5, zone: 'town' },
  { x1: 0, z1: 46, x2: 0, z2: 16, width: 5.5, zone: 'barrow' },
  { x1: 0, z1: 16, x2: -38, z2: 12, width: 4.0, zone: 'barrow' },
  { x1: 0, z1: 16, x2: 38, z2: 18, width: 4.0, zone: 'barrow' },
  { x1: 0, z1: 16, x2: 0, z2: -14, width: 5.5, zone: 'barrow' },
  { x1: 0, z1: -14, x2: 0, z2: -76, width: 6.0, zone: 'ossuary' },
  { x1: 0, z1: -42, x2: -38, z2: -45, width: 4.2, zone: 'ossuary' },
  { x1: 0, z1: -42, x2: 38, z2: -46, width: 4.2, zone: 'ossuary' },
  { x1: 0, z1: -76, x2: 0, z2: -130, width: 6.0, zone: 'bastion' },
  { x1: 0, z1: -104, x2: -36, z2: -102, width: 4.0, zone: 'bastion' },
  { x1: 0, z1: -104, x2: 36, z2: -102, width: 4.0, zone: 'bastion' },
  { x1: 0, z1: -130, x2: 0, z2: -142, width: 6.5, zone: 'sanctum' },
];

export const BOX_OBSTACLES: BoxObstacle[] = [
  // ---------- LANTERNHOLD TOWN WALLS (wide 12-unit Northern Gate at x in [-6, 6], z = 46) ----------
  { id: 'tw_n_l', x: -19, z: 46, hw: 12.5, hd: 1.6, height: 4.6, kind: 'town_wall', zone: 'town' },
  { id: 'tw_n_r', x: 19, z: 46, hw: 12.5, hd: 1.6, height: 4.6, kind: 'town_wall', zone: 'town' },
  { id: 'tw_gt_l', x: -7.5, z: 46, hw: 1.9, hd: 2.2, height: 7.2, kind: 'gate_tower', zone: 'town' },
  { id: 'tw_gt_r', x: 7.5, z: 46, hw: 1.9, hd: 2.2, height: 7.2, kind: 'gate_tower', zone: 'town' },
  { id: 'tw_s', x: 0, z: 91, hw: 31, hd: 1.6, height: 4.6, kind: 'town_wall', zone: 'town' },
  { id: 'tw_w', x: -30.5, z: 68.5, hw: 1.6, hd: 23.5, height: 4.6, kind: 'town_wall', zone: 'town' },
  { id: 'tw_e', x: 30.5, z: 68.5, hw: 1.6, hd: 23.5, height: 4.6, kind: 'town_wall', zone: 'town' },

  // Town buildings (spacious courtyard around center!)
  { id: 'tb_forge', x: -21, z: 64, hw: 4.2, hd: 3.6, height: 4.4, kind: 'forge', zone: 'town' },
  { id: 'tb_apoth', x: 21, z: 64, hw: 4.2, hd: 3.6, height: 4.6, kind: 'apothecary', zone: 'town' },
  { id: 'tb_house1', x: -20, z: 81, hw: 4.6, hd: 3.5, height: 5.0, kind: 'house', zone: 'town' },
  { id: 'tb_house2', x: 20, z: 81, hw: 4.6, hd: 3.5, height: 5.0, kind: 'house', zone: 'town' },
  { id: 'tb_house3', x: 0, z: 84, hw: 5.2, hd: 3.2, height: 5.4, kind: 'house', zone: 'town' },

  // ---------- ZONE 1: WEEPING BARROW RUINS & CRYPTS ----------
  { id: 'br_crypt_w', x: -36, z: 26, hw: 4.0, hd: 3.2, height: 3.8, kind: 'crypt', zone: 'barrow' },
  { id: 'br_crypt_e', x: 38, z: 29, hw: 4.0, hd: 3.2, height: 3.8, kind: 'crypt', zone: 'barrow' },
  { id: 'br_ruin1', x: -22, z: 2, hw: 5.5, hd: 1.3, height: 3.0, kind: 'ruin_wall', zone: 'barrow' },
  { id: 'br_ruin2', x: 24, z: -2, hw: 5.5, hd: 1.3, height: 3.0, kind: 'ruin_wall', zone: 'barrow' },
  { id: 'br_crypt_sw', x: -54, z: 6, hw: 4.2, hd: 3.4, height: 4.0, kind: 'crypt', zone: 'barrow' },
  { id: 'br_crypt_se', x: 54, z: 8, hw: 4.2, hd: 3.4, height: 4.0, kind: 'crypt', zone: 'barrow' },

  // Bridge/Gate boundary between Zone 1 and Zone 2 (wide 16-unit central opening + side gaps)
  { id: 'z12_w', x: -32, z: -14, hw: 20, hd: 2.0, height: 4.2, kind: 'ruin_wall', zone: 'ossuary' },
  { id: 'z12_e', x: 32, z: -14, hw: 20, hd: 2.0, height: 4.2, kind: 'ruin_wall', zone: 'ossuary' },
  { id: 'z12_p1', x: -10, z: -14, hw: 1.8, hd: 2.2, height: 6.4, kind: 'pillar', zone: 'ossuary' },
  { id: 'z12_p2', x: 10, z: -14, hw: 1.8, hd: 2.2, height: 6.4, kind: 'pillar', zone: 'ossuary' },

  // ---------- ZONE 2: SUNKEN OSSUARY CATHEDRAL RUINS ----------
  { id: 'os_p1', x: -15, z: -30, hw: 1.6, hd: 1.6, height: 6.2, kind: 'pillar', zone: 'ossuary' },
  { id: 'os_p2', x: 15, z: -30, hw: 1.6, hd: 1.6, height: 6.2, kind: 'pillar', zone: 'ossuary' },
  { id: 'os_p3', x: -15, z: -56, hw: 1.6, hd: 1.6, height: 6.2, kind: 'pillar', zone: 'ossuary' },
  { id: 'os_p4', x: 15, z: -56, hw: 1.6, hd: 1.6, height: 6.2, kind: 'pillar', zone: 'ossuary' },
  { id: 'os_crypt_w', x: -46, z: -36, hw: 4.8, hd: 3.6, height: 4.5, kind: 'crypt', zone: 'ossuary' },
  { id: 'os_crypt_e', x: 46, z: -36, hw: 4.8, hd: 3.6, height: 4.5, kind: 'crypt', zone: 'ossuary' },
  { id: 'os_wall_w', x: -30, z: -60, hw: 1.5, hd: 6.0, height: 4.0, kind: 'ruin_wall', zone: 'ossuary' },
  { id: 'os_wall_e', x: 30, z: -60, hw: 1.5, hd: 6.0, height: 4.0, kind: 'ruin_wall', zone: 'ossuary' },

  // ---------- ZONE 2 -> ZONE 3 VOLCANIC RIFT CHASM (wide central bridge + outer bridges) ----------
  { id: 'lava_l', x: -24, z: -76, hw: 14, hd: 3.2, height: 0.2, kind: 'lava_chasm', zone: 'bastion' },
  { id: 'lava_r', x: 24, z: -76, hw: 14, hd: 3.2, height: 0.2, kind: 'lava_chasm', zone: 'bastion' },
  { id: 'lava_fl', x: -68, z: -76, hw: 20, hd: 3.2, height: 0.2, kind: 'lava_chasm', zone: 'bastion' },
  { id: 'lava_fr', x: 68, z: -76, hw: 20, hd: 3.2, height: 0.2, kind: 'lava_chasm', zone: 'bastion' },

  // ---------- ZONE 3: CINDER BASTION RAMPARTS ----------
  { id: 'cb_w1', x: -20, z: -94, hw: 2.0, hd: 5.5, height: 5.2, kind: 'basalt_wall', zone: 'bastion' },
  { id: 'cb_e1', x: 20, z: -94, hw: 2.0, hd: 5.5, height: 5.2, kind: 'basalt_wall', zone: 'bastion' },
  { id: 'cb_w2', x: -48, z: -112, hw: 6.0, hd: 2.2, height: 5.5, kind: 'basalt_wall', zone: 'bastion' },
  { id: 'cb_e2', x: 48, z: -112, hw: 6.0, hd: 2.2, height: 5.5, kind: 'basalt_wall', zone: 'bastion' },
  { id: 'cb_p1', x: -12, z: -118, hw: 1.8, hd: 1.8, height: 7.0, kind: 'pillar', zone: 'bastion' },
  { id: 'cb_p2', x: 12, z: -118, hw: 1.8, hd: 1.8, height: 7.0, kind: 'pillar', zone: 'bastion' },

  // ---------- BOSS SANCTUM ENTRANCE WALLS (Wide 14-unit entrance at x in [-7, 7], z = -129) ----------
  { id: 'bs_s_l', x: -26, z: -129, hw: 18, hd: 2.4, height: 6.5, kind: 'basalt_wall', zone: 'sanctum' },
  { id: 'bs_s_r', x: 26, z: -129, hw: 18, hd: 2.4, height: 6.5, kind: 'basalt_wall', zone: 'sanctum' },
  { id: 'bs_w', x: -25, z: -151, hw: 2.5, hd: 22, height: 7.5, kind: 'cliff', zone: 'sanctum' },
  { id: 'bs_e', x: 25, z: -151, hw: 2.5, hd: 22, height: 7.5, kind: 'cliff', zone: 'sanctum' },
  { id: 'bs_n', x: 0, z: -171, hw: 27, hd: 2.5, height: 8.5, kind: 'cliff', zone: 'sanctum' },
];

export const CIRCLE_OBSTACLES: CircleObstacle[] = [
  // Town waystone + glowing braziers + decor
  { id: 'ws_town', x: 0, z: 64, r: 1.35, height: 4.5, kind: 'waystone', zone: 'town' },
  { id: 'brz_t1', x: -6.5, z: 54, r: 0.75, height: 2.2, kind: 'brazier', zone: 'town' },
  { id: 'brz_t2', x: 6.5, z: 54, r: 0.75, height: 2.2, kind: 'brazier', zone: 'town' },
  { id: 'brz_t3', x: -8.5, z: 64, r: 0.75, height: 2.2, kind: 'brazier', zone: 'town' },
  { id: 'brz_t4', x: 8.5, z: 64, r: 0.75, height: 2.2, kind: 'brazier', zone: 'town' },
  { id: 'brz_t5', x: -11, z: 73, r: 0.75, height: 2.2, kind: 'brazier', zone: 'town' },
  { id: 'brz_t6', x: 11, z: 73, r: 0.75, height: 2.2, kind: 'brazier', zone: 'town' },
  { id: 'brz_gate1', x: -5.5, z: 43.2, r: 0.75, height: 2.4, kind: 'brazier', zone: 'barrow' },
  { id: 'brz_gate2', x: 5.5, z: 43.2, r: 0.75, height: 2.4, kind: 'brazier', zone: 'barrow' },

  // Waystones in wilds
  { id: 'ws_barrow', x: -8, z: 16, r: 1.25, height: 4.0, kind: 'waystone', zone: 'barrow' },
  { id: 'ws_ossuary', x: 8, z: -42, r: 1.25, height: 4.0, kind: 'waystone', zone: 'ossuary' },
  { id: 'ws_bastion', x: -8, z: -120, r: 1.25, height: 4.0, kind: 'waystone', zone: 'bastion' },

  // Weeping Barrow gnarled trees, standing stones, gravestones
  { id: 'tr_1', x: -15, z: 36, r: 1.3, height: 6.5, kind: 'tree', zone: 'barrow' },
  { id: 'tr_2', x: 16, z: 34, r: 1.3, height: 6.8, kind: 'tree', zone: 'barrow' },
  { id: 'tr_3', x: -28, z: 38, r: 1.5, height: 7.2, kind: 'tree', zone: 'barrow' },
  { id: 'tr_4', x: 30, z: 38, r: 1.4, height: 6.6, kind: 'tree', zone: 'barrow' },
  { id: 'tr_5', x: -18, z: 22, r: 1.2, height: 6.0, kind: 'tree', zone: 'barrow' },
  { id: 'tr_6', x: 19, z: 22, r: 1.3, height: 6.4, kind: 'tree', zone: 'barrow' },
  { id: 'tr_7', x: -44, z: 18, r: 1.5, height: 7.0, kind: 'tree', zone: 'barrow' },
  { id: 'tr_8', x: 46, z: 16, r: 1.4, height: 6.8, kind: 'tree', zone: 'barrow' },
  { id: 'tr_9', x: -14, z: -4, r: 1.3, height: 6.2, kind: 'tree', zone: 'barrow' },
  { id: 'tr_10', x: 14, z: -6, r: 1.3, height: 6.5, kind: 'tree', zone: 'barrow' },
  { id: 'tr_11', x: -42, z: -4, r: 1.4, height: 6.9, kind: 'tree', zone: 'barrow' },
  { id: 'tr_12', x: 42, z: -2, r: 1.4, height: 6.7, kind: 'tree', zone: 'barrow' },
  { id: 'tr_13', x: -64, z: 26, r: 1.5, height: 7.4, kind: 'tree', zone: 'barrow' },
  { id: 'tr_14', x: 64, z: 24, r: 1.5, height: 7.2, kind: 'tree', zone: 'barrow' },
  { id: 'ob_b1', x: -27, z: 14, r: 1.1, height: 4.4, kind: 'obelisk', zone: 'barrow' },
  { id: 'ob_b2', x: 27, z: 14, r: 1.1, height: 4.4, kind: 'obelisk', zone: 'barrow' },

  // Sunken Ossuary spectral braziers & statues
  { id: 'brz_o1', x: -8, z: -24, r: 0.75, height: 2.3, kind: 'brazier', zone: 'ossuary' },
  { id: 'brz_o2', x: 8, z: -24, r: 0.75, height: 2.3, kind: 'brazier', zone: 'ossuary' },
  { id: 'brz_o3', x: -8, z: -50, r: 0.75, height: 2.3, kind: 'brazier', zone: 'ossuary' },
  { id: 'brz_o4', x: 8, z: -50, r: 0.75, height: 2.3, kind: 'brazier', zone: 'ossuary' },
  { id: 'st_o1', x: -24, z: -42, r: 1.3, height: 4.8, kind: 'statue', zone: 'ossuary' },
  { id: 'st_o2', x: 24, z: -42, r: 1.3, height: 4.8, kind: 'statue', zone: 'ossuary' },
  { id: 'rk_o1', x: -58, z: -54, r: 1.8, height: 3.4, kind: 'rock', zone: 'ossuary' },
  { id: 'rk_o2', x: 58, z: -54, r: 1.8, height: 3.4, kind: 'rock', zone: 'ossuary' },

  // Cinder Bastion obsidian obelisks & volcanic rocks
  { id: 'brz_c1', x: -7, z: -84, r: 0.8, height: 2.5, kind: 'brazier', zone: 'bastion' },
  { id: 'brz_c2', x: 7, z: -84, r: 0.8, height: 2.5, kind: 'brazier', zone: 'bastion' },
  { id: 'brz_c3', x: -7, z: -124, r: 0.8, height: 2.5, kind: 'brazier', zone: 'bastion' },
  { id: 'brz_c4', x: 7, z: -124, r: 0.8, height: 2.5, kind: 'brazier', zone: 'bastion' },
  { id: 'ob_c1', x: -32, z: -96, r: 1.4, height: 5.5, kind: 'obelisk', zone: 'bastion' },
  { id: 'ob_c2', x: 32, z: -96, r: 1.4, height: 5.5, kind: 'obelisk', zone: 'bastion' },
  { id: 'rk_c1', x: -34, z: -116, r: 2.0, height: 3.8, kind: 'rock', zone: 'bastion' },
  { id: 'rk_c2', x: 34, z: -116, r: 2.0, height: 3.8, kind: 'rock', zone: 'bastion' },

  // Boss Sanctum perimeter obelisks (non-blocking inside arena)
  { id: 'ob_s1', x: -19, z: -140, r: 1.2, height: 6.2, kind: 'obelisk', zone: 'sanctum' },
  { id: 'ob_s2', x: 19, z: -140, r: 1.2, height: 6.2, kind: 'obelisk', zone: 'sanctum' },
  { id: 'ob_s3', x: -19, z: -162, r: 1.2, height: 6.2, kind: 'obelisk', zone: 'sanctum' },
  { id: 'ob_s4', x: 19, z: -162, r: 1.2, height: 6.2, kind: 'obelisk', zone: 'sanctum' },
];

// Rich spread of monster camps across all 3 zones so 40+ players & bots always have great encounters!
export const MONSTER_CAMPS: MonsterCampDef[] = [
  // ---------- ZONE 1: WEEPING BARROW (Lv 1-4) ----------
  {
    id: 'barrow_gate_n',
    zone: 'barrow',
    x: 0,
    z: 30,
    radius: 7,
    mobs: ['thrall', 'thrall', 'thrall', 'bone_archer'],
    leaderArchetype: 'thrall',
    leaderChance: 0.45,
    levelMin: 1,
    levelMax: 2,
    respawnSec: 12,
  },
  {
    id: 'barrow_west_1',
    zone: 'barrow',
    x: -18,
    z: 31,
    radius: 7,
    mobs: ['thrall', 'thrall', 'blight_hound', 'bone_archer'],
    leaderArchetype: 'blight_hound',
    leaderChance: 0.4,
    levelMin: 1,
    levelMax: 2,
    respawnSec: 12,
  },
  {
    id: 'barrow_east_1',
    zone: 'barrow',
    x: 20,
    z: 30,
    radius: 7,
    mobs: ['thrall', 'thrall', 'bone_archer', 'bone_archer'],
    leaderArchetype: 'bone_archer',
    leaderChance: 0.4,
    levelMin: 1,
    levelMax: 2,
    respawnSec: 12,
  },
  {
    id: 'barrow_cross_e',
    zone: 'barrow',
    x: 15,
    z: 14,
    radius: 8,
    mobs: ['thrall', 'blight_hound', 'blight_hound', 'barrow_brute'],
    leaderArchetype: 'barrow_brute',
    leaderChance: 0.85,
    levelMin: 2,
    levelMax: 3,
    respawnSec: 16,
  },
  {
    id: 'barrow_cross_w',
    zone: 'barrow',
    x: -26,
    z: 18,
    radius: 8,
    mobs: ['thrall', 'bone_archer', 'blight_hound', 'barrow_brute'],
    leaderArchetype: 'barrow_brute',
    leaderChance: 0.65,
    levelMin: 2,
    levelMax: 3,
    respawnSec: 15,
  },
  {
    id: 'barrow_far_w',
    zone: 'barrow',
    x: -46,
    z: 24,
    radius: 9,
    mobs: ['thrall', 'thrall', 'blight_hound', 'bone_archer', 'barrow_brute'],
    leaderArchetype: 'blight_hound',
    leaderChance: 0.75,
    levelMin: 2,
    levelMax: 4,
    respawnSec: 16,
  },
  {
    id: 'barrow_far_e',
    zone: 'barrow',
    x: 46,
    z: 22,
    radius: 9,
    mobs: ['thrall', 'bone_archer', 'bone_archer', 'barrow_brute'],
    leaderArchetype: 'barrow_brute',
    leaderChance: 0.75,
    levelMin: 2,
    levelMax: 4,
    respawnSec: 16,
  },
  {
    id: 'barrow_north_mid',
    zone: 'barrow',
    x: 0,
    z: 2,
    radius: 8,
    mobs: ['thrall', 'blight_hound', 'bone_archer', 'barrow_brute'],
    leaderArchetype: 'barrow_brute',
    leaderChance: 0.65,
    levelMin: 3,
    levelMax: 4,
    respawnSec: 15,
  },
  {
    id: 'barrow_nw',
    zone: 'barrow',
    x: -36,
    z: -4,
    radius: 8,
    mobs: ['blight_hound', 'blight_hound', 'bone_archer', 'barrow_brute'],
    leaderArchetype: 'barrow_brute',
    leaderChance: 0.7,
    levelMin: 3,
    levelMax: 4,
    respawnSec: 16,
  },
  {
    id: 'barrow_ne',
    zone: 'barrow',
    x: 36,
    z: -4,
    radius: 8,
    mobs: ['thrall', 'blight_hound', 'bone_archer', 'barrow_brute'],
    leaderArchetype: 'bone_archer',
    leaderChance: 0.7,
    levelMin: 3,
    levelMax: 4,
    respawnSec: 16,
  },

  // ---------- ZONE 2: SUNKEN OSSUARY (Lv 4-7) ----------
  {
    id: 'ossuary_entry',
    zone: 'ossuary',
    x: 0,
    z: -26,
    radius: 8,
    mobs: ['gravewarden', 'gravewarden', 'hollow_wraith', 'plague_bloater'],
    leaderArchetype: 'gravewarden',
    leaderChance: 0.65,
    levelMin: 4,
    levelMax: 5,
    respawnSec: 16,
  },
  {
    id: 'ossuary_west_1',
    zone: 'ossuary',
    x: -28,
    z: -28,
    radius: 8,
    mobs: ['gravewarden', 'hollow_wraith', 'hollow_wraith', 'necrolyte'],
    leaderArchetype: 'hollow_wraith',
    leaderChance: 0.75,
    levelMin: 4,
    levelMax: 6,
    respawnSec: 18,
  },
  {
    id: 'ossuary_east_1',
    zone: 'ossuary',
    x: 28,
    z: -28,
    radius: 8,
    mobs: ['gravewarden', 'plague_bloater', 'plague_bloater', 'necrolyte'],
    leaderArchetype: 'necrolyte',
    leaderChance: 0.75,
    levelMin: 4,
    levelMax: 6,
    respawnSec: 18,
  },
  {
    id: 'ossuary_center',
    zone: 'ossuary',
    x: -10,
    z: -46,
    radius: 8,
    mobs: ['gravewarden', 'hollow_wraith', 'plague_bloater', 'necrolyte'],
    leaderArchetype: 'gravewarden',
    leaderChance: 0.8,
    levelMin: 5,
    levelMax: 6,
    respawnSec: 18,
  },
  {
    id: 'ossuary_far_w',
    zone: 'ossuary',
    x: -48,
    z: -52,
    radius: 9,
    mobs: ['gravewarden', 'gravewarden', 'hollow_wraith', 'plague_bloater', 'necrolyte'],
    leaderArchetype: 'necrolyte',
    leaderChance: 0.85,
    levelMin: 5,
    levelMax: 7,
    respawnSec: 18,
  },
  {
    id: 'ossuary_far_e',
    zone: 'ossuary',
    x: 48,
    z: -52,
    radius: 9,
    mobs: ['gravewarden', 'hollow_wraith', 'hollow_wraith', 'plague_bloater', 'necrolyte'],
    leaderArchetype: 'hollow_wraith',
    leaderChance: 0.85,
    levelMin: 5,
    levelMax: 7,
    respawnSec: 18,
  },
  {
    id: 'ossuary_north',
    zone: 'ossuary',
    x: 0,
    z: -64,
    radius: 8,
    mobs: ['gravewarden', 'plague_bloater', 'hollow_wraith', 'necrolyte'],
    leaderArchetype: 'gravewarden',
    leaderChance: 0.8,
    levelMin: 6,
    levelMax: 7,
    respawnSec: 18,
  },

  // ---------- ZONE 3: CINDER BASTION (Lv 7-10) ----------
  {
    id: 'bastion_bridge',
    zone: 'bastion',
    x: 0,
    z: -90,
    radius: 8,
    mobs: ['cinderblade', 'cinderblade', 'pyre_acolyte', 'obsidian_colossus'],
    leaderArchetype: 'cinderblade',
    leaderChance: 0.8,
    levelMin: 7,
    levelMax: 8,
    respawnSec: 20,
  },
  {
    id: 'bastion_west',
    zone: 'bastion',
    x: -36,
    z: -96,
    radius: 9,
    mobs: ['cinderblade', 'pyre_acolyte', 'pyre_acolyte', 'obsidian_colossus'],
    leaderArchetype: 'obsidian_colossus',
    leaderChance: 0.85,
    levelMin: 7,
    levelMax: 9,
    respawnSec: 22,
  },
  {
    id: 'bastion_east',
    zone: 'bastion',
    x: 36,
    z: -96,
    radius: 9,
    mobs: ['cinderblade', 'cinderblade', 'pyre_acolyte', 'obsidian_colossus'],
    leaderArchetype: 'pyre_acolyte',
    leaderChance: 0.85,
    levelMin: 7,
    levelMax: 9,
    respawnSec: 22,
  },
  {
    id: 'bastion_gate',
    zone: 'bastion',
    x: 0,
    z: -116,
    radius: 8,
    mobs: ['cinderblade', 'pyre_acolyte', 'obsidian_colossus'],
    leaderArchetype: 'obsidian_colossus',
    leaderChance: 0.85,
    levelMin: 8,
    levelMax: 10,
    respawnSec: 22,
  },
  {
    id: 'bastion_nw',
    zone: 'bastion',
    x: -34,
    z: -118,
    radius: 8,
    mobs: ['cinderblade', 'cinderblade', 'pyre_acolyte', 'obsidian_colossus'],
    leaderArchetype: 'cinderblade',
    leaderChance: 0.9,
    levelMin: 8,
    levelMax: 10,
    respawnSec: 22,
  },
  {
    id: 'bastion_ne',
    zone: 'bastion',
    x: 34,
    z: -118,
    radius: 8,
    mobs: ['cinderblade', 'pyre_acolyte', 'pyre_acolyte', 'obsidian_colossus'],
    leaderArchetype: 'obsidian_colossus',
    leaderChance: 0.9,
    levelMin: 8,
    levelMax: 10,
    respawnSec: 22,
  },
];

export const TRAINING_DUMMY_POS = { x: 10, z: 54 };
