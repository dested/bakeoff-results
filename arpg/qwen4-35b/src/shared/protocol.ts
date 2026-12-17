// Cinderreach - network protocol shared by server, client and bots.
import type { AreaId, ClassId, ItemInst } from './config';

export const DIRS = 8;

export interface Vec { x: number; y: number; }

export type Channel = 'say' | 'party' | 'whisper' | 'system';

export interface ChatMsg { from: string; text: string; ch: Channel; to?: string; id: number; t: number; }

export type GameEvent =
  | { k: 'dmg'; a: number; b: number; v: number; crit?: boolean; kind?: string; el?: string }
  | { k: 'heal'; a: number; v: number }
  | { k: 'die'; i: number; by?: number; cls?: string }
  | { k: 'spawn'; i: number; t: string; x: number; y: number; c?: string; l?: number; n?: string }
  | { k: 'despawn'; i: number }
  | { k: 'fx'; id: string; x?: number; y?: number; tx?: number; ty?: number; r?: number; c?: number; dir?: number }
  | { k: 'sfx'; id: string; x?: number; y?: number; v?: number }
  | { k: 'shake'; v: number }
  | { k: 'msg'; text: string; kind?: 'info' | 'warn' | 'loot' | 'boss' | 'good' }
  | { k: 'loot'; i?: number; item?: ItemInst; gold?: number; potion?: number }
  | { k: 'lvl'; lv: number }
  | { k: 'boon'; options: string[] }
  | { k: 'boss'; phase: number; hp: number; hpMax: number; name: string; enrage?: boolean }
  | { k: 'area'; id: AreaId; name: string; sub: string }
  | { k: 'portal'; id: string; to: AreaId; label: string; level?: number }
  | { k: 'chat'; from: string; text: string; ch: Channel; id: number; to?: string }
  | { k: 'party'; op: string; text: string; members?: any[] }
  | { k: 'trade'; op: string; text: string; state?: any }
  | { k: 'err'; code: string; msg: string }
  | { k: 'gold'; v: number; total: number }
  | { k: 'xp'; v: number }
  | { k: 'stats' }
  | { k: 'equip' }
  | { k: 'inv' }
  | { k: 'cd'; id: string; t: number }
  | { k: 'status'; i: number; s: number }
  | { k: 'res'; i: number; x: number; y: number };

export interface SnapEnt {
  i: number; x: number; y: number; d: number; a: number; h: number;
  t: 'p' | 'm' | 'n'; c?: string; l?: number; n?: string; e?: number; s?: number; b?: number;
}

export interface Snap { t: 'snap'; s: number; time: number; ents: SnapEnt[]; ev: GameEvent[]; }

export interface YouInfo {
  id: number; name: string; cls: ClassId; level: number; xp: number; xpNext: number;
  hp: number; hpMax: number; mp: number; mpMax: number; gold: number;
  stats: any; inv: ItemInst[]; eq: Record<string, ItemInst | null>;
  boons: string[]; area: AreaId; token: string; potions: number;
  skillLevels: Record<string, number>; pendingBoons: number;
  x?: number; y?: number;
}

export interface WorldInfo {
  areas: { id: AreaId; name: string; sub: string; minLevel: number }[];
  players: number; uptime: number; version: string;
  bossHp?: number; bossMax?: number; bossName?: string; bossPhase?: number;
  remembers?: { name: string; kills: number; last: number }[];
}

export type ClientMsg =
  | { t: 'hello'; name: string; cls: ClassId; token?: string }
  | { t: 'move'; x: number; y: number; seq: number }
  | { t: 'stop' }
  | { t: 'skill'; id: string; target?: number; x?: number; y?: number; seq: number }
  | { t: 'attack'; target?: number; x?: number; y?: number; seq: number }
  | { t: 'interact'; id: string; kind: string; x?: number; y?: number }
  | { t: 'pickup'; i: number }
  | { t: 'chat'; text: string; ch?: Channel; to?: string }
  | { t: 'party'; op: 'invite' | 'accept' | 'decline' | 'leave' | 'kick'; name?: string; id?: number }
  | { t: 'trade'; op: 'request' | 'accept' | 'decline' | 'cancel' | 'add' | 'remove' | 'ready'; target?: number; uid?: number; gold?: number }
  | { t: 'equip'; uid: number }
  | { t: 'unequip'; slot: string }
  | { t: 'sell'; uids: number[] }
  | { t: 'buy'; base: string }
  | { t: 'potion' }
  | { t: 'boon'; id: string }
  | { t: 'respawn' }
  | { t: 'ping'; ts: number }
  | { t: 'emote'; id: string };

export type ServerMsg =
  | { t: 'welcome'; you: YouInfo; world: WorldInfo; tick: number }
  | Snap
  | { t: 'err'; code: string; msg: string }
  | { t: 'pong'; ts: number }
  | { t: 'you'; you: Partial<YouInfo> }
  | { t: 'chat'; msg: ChatMsg }
  | { t: 'party'; op: string; text: string; members?: any[]; invites?: any[] }
  | { t: 'trade'; op: string; text: string; state?: any }
  | { t: 'inv'; inv: ItemInst[]; eq: Record<string, ItemInst | null>; gold: number; potions: number }
  | { t: 'stats'; stats: any; hp: number; mp: number }
  | { t: 'gold'; v: number; total: number }
  | { t: 'boons'; options: string[]; pending: number }
  | { t: 'area'; id: AreaId; name: string; sub: string }
  | { t: 'shop'; items: any[] }
  | { t: 'closed'; reason: string };

export const VERSION = '1.0.0';