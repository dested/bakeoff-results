import { Database } from 'bun:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import type { ClassId, EquipSlot, ItemData, StatKey, ZoneId } from '../shared/types';

export interface PersistedCharacter {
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
  unlockedWaystones: ZoneId[];
  kills: number;
  bossKills: number;
  deaths: number;
  lastX: number;
  lastZ: number;
}

export class PersistenceDB {
  private db: Database;

  constructor(dbPath: string = 'data/vespermark.db') {
    mkdirSync(dirname(dbPath), { recursive: true });
    this.db = new Database(dbPath, { create: true });
    this.db.run('PRAGMA journal_mode = WAL;');
    this.db.run('PRAGMA synchronous = NORMAL;');
    this.db.run(`
      CREATE TABLE IF NOT EXISTS characters (
        name_key TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        token TEXT NOT NULL,
        class_id TEXT NOT NULL,
        level INTEGER NOT NULL DEFAULT 1,
        xp INTEGER NOT NULL DEFAULT 0,
        gold INTEGER NOT NULL DEFAULT 50,
        stat_points INTEGER NOT NULL DEFAULT 0,
        talent_points INTEGER NOT NULL DEFAULT 0,
        stats_json TEXT NOT NULL,
        talents_json TEXT NOT NULL,
        equipment_json TEXT NOT NULL,
        inventory_json TEXT NOT NULL,
        stash_json TEXT NOT NULL,
        hp_potions INTEGER NOT NULL DEFAULT 3,
        mp_potions INTEGER NOT NULL DEFAULT 2,
        waystones_json TEXT NOT NULL,
        kills INTEGER NOT NULL DEFAULT 0,
        boss_kills INTEGER NOT NULL DEFAULT 0,
        deaths INTEGER NOT NULL DEFAULT 0,
        last_x REAL NOT NULL DEFAULT 0,
        last_z REAL NOT NULL DEFAULT 68,
        updated_at INTEGER NOT NULL
      );
    `);
  }

  loadCharacter(name: string): PersistedCharacter | null {
    const key = name.trim().toLowerCase();
    const row = this.db
      .query('SELECT * FROM characters WHERE name_key = ?')
      .get(key) as Record<string, unknown> | null;
    if (!row) return null;
    try {
      return {
        nameKey: String(row.name_key),
        name: String(row.name),
        token: String(row.token),
        classId: String(row.class_id) as ClassId,
        level: Number(row.level) || 1,
        xp: Number(row.xp) || 0,
        gold: Number(row.gold) || 0,
        statPoints: Number(row.stat_points) || 0,
        talentPoints: Number(row.talent_points) || 0,
        stats: JSON.parse(String(row.stats_json)),
        talents: JSON.parse(String(row.talents_json)),
        equipment: JSON.parse(String(row.equipment_json)),
        inventory: JSON.parse(String(row.inventory_json)),
        stash: JSON.parse(String(row.stash_json)),
        hpPotions: Number(row.hp_potions) || 0,
        mpPotions: Number(row.mp_potions) || 0,
        unlockedWaystones: JSON.parse(String(row.waystones_json)),
        kills: Number(row.kills) || 0,
        bossKills: Number(row.boss_kills) || 0,
        deaths: Number(row.deaths) || 0,
        lastX: Number(row.last_x) || 0,
        lastZ: Number(row.last_z) || 68,
      };
    } catch {
      return null;
    }
  }

  getPreview(name: string): { exists: boolean; name?: string; classId?: ClassId; level?: number } {
    const key = name.trim().toLowerCase();
    const row = this.db
      .query('SELECT name, class_id, level FROM characters WHERE name_key = ?')
      .get(key) as { name: string; class_id: string; level: number } | null;
    if (!row) return { exists: false };
    return { exists: true, name: row.name, classId: row.class_id as ClassId, level: row.level };
  }

  saveCharacter(c: PersistedCharacter): void {
    this.db.run(
      `INSERT INTO characters (
        name_key, name, token, class_id, level, xp, gold,
        stat_points, talent_points, stats_json, talents_json,
        equipment_json, inventory_json, stash_json,
        hp_potions, mp_potions, waystones_json,
        kills, boss_kills, deaths, last_x, last_z, updated_at
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(name_key) DO UPDATE SET
        name=excluded.name,
        token=excluded.token,
        class_id=excluded.class_id,
        level=excluded.level,
        xp=excluded.xp,
        gold=excluded.gold,
        stat_points=excluded.stat_points,
        talent_points=excluded.talent_points,
        stats_json=excluded.stats_json,
        talents_json=excluded.talents_json,
        equipment_json=excluded.equipment_json,
        inventory_json=excluded.inventory_json,
        stash_json=excluded.stash_json,
        hp_potions=excluded.hp_potions,
        mp_potions=excluded.mp_potions,
        waystones_json=excluded.waystones_json,
        kills=excluded.kills,
        boss_kills=excluded.boss_kills,
        deaths=excluded.deaths,
        last_x=excluded.last_x,
        last_z=excluded.last_z,
        updated_at=excluded.updated_at`,
      [
        c.nameKey,
        c.name,
        c.token,
        c.classId,
        c.level,
        c.xp,
        c.gold,
        c.statPoints,
        c.talentPoints,
        JSON.stringify(c.stats),
        JSON.stringify(c.talents),
        JSON.stringify(c.equipment),
        JSON.stringify(c.inventory),
        JSON.stringify(c.stash),
        c.hpPotions,
        c.mpPotions,
        JSON.stringify(c.unlockedWaystones),
        c.kills,
        c.bossKills,
        c.deaths,
        c.lastX,
        c.lastZ,
        Date.now(),
      ]
    );
  }

  saveAtomicPair(a: PersistedCharacter, b: PersistedCharacter): void {
    const tx = this.db.transaction((c1: PersistedCharacter, c2: PersistedCharacter) => {
      this.saveCharacter(c1);
      this.saveCharacter(c2);
    });
    tx(a, b);
  }

  close(): void {
    this.db.close();
  }
}
