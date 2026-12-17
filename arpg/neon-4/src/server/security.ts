import type { ClassId, ClientMsg, EquipSlot, SkillSlot, StatKey, ZoneId } from '../shared/types';

const VALID_CLASSES = new Set<ClassId>(['ironbound', 'weaver', 'nightstalker']);
const VALID_SLOTS = new Set<SkillSlot>(['lmb', 'rmb', 'q', 'w', 'e', 'r']);
const VALID_EQUIP = new Set<EquipSlot>(['weapon', 'offhand', 'helm', 'armor', 'ring', 'amulet']);
const VALID_STATS = new Set<StatKey>(['might', 'vitality', 'arcana', 'agility']);
const VALID_ZONES = new Set<ZoneId>(['town', 'barrow', 'ossuary', 'bastion', 'sanctum']);
const VALID_CHANNELS = new Set(['global', 'zone', 'party', 'trade']);
const VALID_EMOTES = new Set(['wave', 'cheer', 'taunt', 'boss']);

export class RateLimiter {
  private tokens: number;
  private lastRefill: number;
  private violations: number = 0;

  constructor(private ratePerSec: number = 70, private burst: number = 120) {
    this.tokens = burst;
    this.lastRefill = Date.now();
  }

  consume(cost: number = 1): { ok: boolean; kick: boolean } {
    const now = Date.now();
    const dt = Math.max(0, (now - this.lastRefill) / 1000);
    this.lastRefill = now;
    this.tokens = Math.min(this.burst, this.tokens + dt * this.ratePerSec);
    if (this.tokens >= cost) {
      this.tokens -= cost;
      return { ok: true, kick: false };
    }
    this.violations++;
    return { ok: false, kick: this.violations > 45 };
  }
}

export function isFiniteNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

export function isSafeNonNegInt(v: unknown, max: number = 1_000_000_000): v is number {
  return typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && v <= max;
}

export function sanitizeName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .replace(/[^A-Za-z0-9 _-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 18);
  if (cleaned.length < 2) return null;
  return cleaned;
}

export function sanitizeChat(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .replace(/[\x00-\x1F\x7F<>]/g, '')
    .trim()
    .slice(0, 200);
  if (cleaned.length === 0) return null;
  return cleaned;
}

function isShortId(v: unknown, maxLen: number = 64): v is string {
  return typeof v === 'string' && v.length > 0 && v.length <= maxLen;
}

/**
 * Strictly validates every client message against the allowed intent schema.
 * Rejects tampered payloads, NaN/Infinity coordinates, negative gold, or arbitrary fields.
 */
export function validateClientMsg(rawText: string): ClientMsg | null {
  if (rawText.length > 4096) return null;
  let obj: Record<string, unknown>;
  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    obj = parsed as Record<string, unknown>;
  } catch {
    return null;
  }

  switch (obj.type) {
    case 'join': {
      const name = sanitizeName(obj.name);
      if (!name || !VALID_CLASSES.has(obj.classId as ClassId)) return null;
      const token = typeof obj.token === 'string' && obj.token.length <= 80 ? obj.token : undefined;
      return { type: 'join', name, classId: obj.classId as ClassId, token, film: obj.film === true };
    }
    case 'ping':
      if (!isFiniteNum(obj.t)) return null;
      return { type: 'ping', t: obj.t };
    case 'input':
      if (
        !isSafeNonNegInt(obj.seq, 1e12) ||
        !isFiniteNum(obj.dx) ||
        !isFiniteNum(obj.dz) ||
        !isFiniteNum(obj.dt)
      ) {
        return null;
      }
      return {
        type: 'input',
        seq: obj.seq,
        dx: Math.max(-1, Math.min(1, obj.dx)),
        dz: Math.max(-1, Math.min(1, obj.dz)),
        dir: isFiniteNum(obj.dir) ? obj.dir : undefined,
        dt: Math.max(0, Math.min(0.12, obj.dt)),
      };
    case 'cast':
      if (!VALID_SLOTS.has(obj.slot as SkillSlot) || !isFiniteNum(obj.tx) || !isFiniteNum(obj.tz)) {
        return null;
      }
      return {
        type: 'cast',
        slot: obj.slot as SkillSlot,
        tx: obj.tx,
        tz: obj.tz,
        targetId: isShortId(obj.targetId) ? obj.targetId : undefined,
      };
    case 'pickup':
      if (!isShortId(obj.lootId)) return null;
      return { type: 'pickup', lootId: obj.lootId };
    case 'equip':
      if (!isShortId(obj.itemId)) return null;
      return { type: 'equip', itemId: obj.itemId };
    case 'unequip':
      if (!VALID_EQUIP.has(obj.slot as EquipSlot)) return null;
      return { type: 'unequip', slot: obj.slot as EquipSlot };
    case 'use_potion':
      if (obj.kind !== 'hp' && obj.kind !== 'mp') return null;
      return { type: 'use_potion', kind: obj.kind };
    case 'spend_stat':
      if (!VALID_STATS.has(obj.stat as StatKey)) return null;
      return { type: 'spend_stat', stat: obj.stat as StatKey };
    case 'spend_talent':
      if (!isShortId(obj.talentId, 40)) return null;
      return { type: 'spend_talent', talentId: obj.talentId };
    case 'vendor_buy':
      if (!isShortId(obj.offerId, 40)) return null;
      return { type: 'vendor_buy', offerId: obj.offerId };
    case 'vendor_sell':
      if (!isShortId(obj.itemId)) return null;
      return { type: 'vendor_sell', itemId: obj.itemId };
    case 'vendor_sell_junk':
      return { type: 'vendor_sell_junk' };
    case 'vendor_gamble':
      if (!VALID_EQUIP.has(obj.slot as EquipSlot)) return null;
      return { type: 'vendor_gamble', slot: obj.slot as EquipSlot };
    case 'vendor_temper':
      if (!isShortId(obj.itemId)) return null;
      return {
        type: 'vendor_temper',
        itemId: obj.itemId,
        equippedSlot: VALID_EQUIP.has(obj.equippedSlot as EquipSlot) ? (obj.equippedSlot as EquipSlot) : undefined,
      };
    case 'stash_deposit':
      if (!isShortId(obj.itemId)) return null;
      return { type: 'stash_deposit', itemId: obj.itemId };
    case 'stash_withdraw':
      if (!isShortId(obj.itemId)) return null;
      return { type: 'stash_withdraw', itemId: obj.itemId };
    case 'waystone_travel':
      if (!VALID_ZONES.has(obj.zone as ZoneId)) return null;
      return { type: 'waystone_travel', zone: obj.zone as ZoneId };
    case 'town_portal':
      return { type: 'town_portal' };
    case 'respawn':
      return { type: 'respawn' };
    case 'party_invite':
      if (!isShortId(obj.targetId)) return null;
      return { type: 'party_invite', targetId: obj.targetId };
    case 'party_respond':
      if (!isShortId(obj.partyId) || typeof obj.accept !== 'boolean') return null;
      return { type: 'party_respond', partyId: obj.partyId, accept: obj.accept };
    case 'party_leave':
      return { type: 'party_leave' };
    case 'party_warp':
      return { type: 'party_warp' };
    case 'trade_request':
      if (!isShortId(obj.targetId)) return null;
      return { type: 'trade_request', targetId: obj.targetId };
    case 'trade_respond':
      if (!isShortId(obj.tradeId) || typeof obj.accept !== 'boolean') return null;
      return { type: 'trade_respond', tradeId: obj.tradeId, accept: obj.accept };
    case 'trade_add_item':
      if (!isShortId(obj.itemId)) return null;
      return { type: 'trade_add_item', itemId: obj.itemId };
    case 'trade_remove_item':
      if (!isShortId(obj.itemId)) return null;
      return { type: 'trade_remove_item', itemId: obj.itemId };
    case 'trade_set_gold':
      if (!isSafeNonNegInt(obj.gold, 100_000_000)) return null;
      return { type: 'trade_set_gold', gold: obj.gold };
    case 'trade_lock':
      if (typeof obj.locked !== 'boolean') return null;
      return { type: 'trade_lock', locked: obj.locked };
    case 'trade_cancel':
      return { type: 'trade_cancel' };
    case 'inspect':
      if (!isShortId(obj.targetId)) return null;
      return { type: 'inspect', targetId: obj.targetId };
    case 'chat': {
      const text = sanitizeChat(obj.text);
      if (!text || !VALID_CHANNELS.has(String(obj.channel))) return null;
      return {
        type: 'chat',
        channel: obj.channel as 'global' | 'zone' | 'party' | 'trade',
        text,
        linkItemId: isShortId(obj.linkItemId) ? obj.linkItemId : undefined,
      };
    }
    case 'emote':
      if (!VALID_EMOTES.has(String(obj.kind))) return null;
      return { type: 'emote', kind: obj.kind as 'wave' | 'cheer' | 'taunt' | 'boss' };
    case 'film_command':
      if (obj.action !== 'start_showcase' && obj.action !== 'sync_party') return null;
      return { type: 'film_command', action: obj.action };
    default:
      return null;
  }
}
