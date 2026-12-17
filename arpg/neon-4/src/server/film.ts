import { CLASSES } from '../shared/classes';
import { computeCharacterStats, extractVisualGear, generateItem } from '../shared/items';
import { dist, getZoneAt, isInsideTown, stepMovement } from '../shared/physics';
import type { ClassId, EquipSlot, ItemData, SkillSlot, ZoneId } from '../shared/types';
import { TOWN_SPAWN } from '../shared/world';
import { tryCastSkill, type CombatContext } from './combat';
import { broadcastPartyUpdate, handleChat, type SocialContext } from './social';
import type { ServerMonster, ServerParty, ServerPlayer } from './state';

/**
 * Creates a non-tradable, non-persisted showcase actor for ?film=1 recordings.
 * Never touches SQLite and cannot trade with or drop loot for regular players.
 */
export function createShowcasePlayer(
  id: string,
  name: string,
  classId: ClassId,
  level: number,
  x: number,
  z: number,
  ownerId: string,
  aiRole?: ServerPlayer['aiRole']
): ServerPlayer {
  const equipment: Partial<Record<EquipSlot, ItemData>> = {};
  if (classId === 'ironbound') {
    equipment.weapon = generateItem({ itemLevel: level, rarity: 'rare', slot: 'weapon', classBias: 'ironbound' });
    equipment.weapon.visual = 'greatsword';
    equipment.weapon.element = 'fire';
    equipment.offhand = generateItem({ itemLevel: level, rarity: 'epic', slot: 'offhand', classBias: 'ironbound' });
    equipment.offhand.visual = 'tower_shield';
    equipment.armor = generateItem({ itemLevel: level, rarity: 'epic', slot: 'armor', classBias: 'ironbound' });
    equipment.armor.visual = 'plate';
    equipment.helm = generateItem({ itemLevel: level, rarity: 'rare', slot: 'helm', classBias: 'ironbound' });
    equipment.helm.visual = 'horned_helm';
    equipment.ring = generateItem({ itemLevel: level, rarity: 'legendary', specificLegendary: 'vampiric_band' });
    equipment.amulet = generateItem({ itemLevel: level, rarity: 'rare', slot: 'amulet', classBias: 'ironbound' });
  } else if (classId === 'weaver') {
    equipment.weapon = generateItem({ itemLevel: level, rarity: 'legendary', specificLegendary: 'stormweaver_spire' });
    equipment.offhand = generateItem({ itemLevel: level, rarity: 'epic', slot: 'offhand', classBias: 'weaver' });
    equipment.offhand.visual = 'grimoire';
    equipment.armor = generateItem({ itemLevel: level, rarity: 'epic', slot: 'armor', classBias: 'weaver' });
    equipment.armor.visual = 'vestments';
    equipment.helm = generateItem({ itemLevel: level, rarity: 'legendary', specificLegendary: 'frostcrown' });
    equipment.ring = generateItem({ itemLevel: level, rarity: 'rare', slot: 'ring', classBias: 'weaver' });
  } else {
    equipment.weapon = generateItem({ itemLevel: level, rarity: 'legendary', specificLegendary: 'venomfang_blades' });
    equipment.offhand = generateItem({ itemLevel: level, rarity: 'epic', slot: 'offhand', classBias: 'nightstalker' });
    equipment.offhand.visual = 'quiver';
    equipment.armor = generateItem({ itemLevel: level, rarity: 'legendary', specificLegendary: 'nightveil_mantle' });
    equipment.helm = generateItem({ itemLevel: level, rarity: 'epic', slot: 'helm', classBias: 'nightstalker' });
    equipment.helm.visual = 'witch_hat';
    equipment.ring = generateItem({ itemLevel: level, rarity: 'legendary', specificLegendary: 'galestrider_ring' });
  }

  const stats =
    classId === 'ironbound'
      ? { might: 10, vitality: 8, arcana: 0, agility: 4 }
      : classId === 'weaver'
        ? { might: 0, vitality: 6, arcana: 14, agility: 2 }
        : { might: 4, vitality: 6, arcana: 0, agility: 12 };

  const talents: Record<string, number> =
    classId === 'ironbound'
      ? { ib_exec_1: 3, ib_exec_2: 2, ib_jugg_1: 2 }
      : classId === 'weaver'
        ? { aw_pyro_1: 3, aw_cryo_1: 2, aw_cryo_2: 2 }
        : { ns_exec_1: 3, ns_venom_1: 2, ns_venom_3: 2 };

  const computed = computeCharacterStats(classId, level, stats, talents, equipment, [], Date.now());
  const gear = extractVisualGear(classId, equipment);

  return {
    id,
    ws: null,
    nameKey: `showcase_${id}`,
    name,
    token: 'showcase',
    classId,
    level,
    xp: 0,
    gold: 640,
    statPoints: 2,
    talentPoints: 1,
    stats,
    talents,
    equipment,
    inventory: [],
    stash: [],
    hpPotions: 6,
    mpPotions: 5,
    potionCdUntil: 0,
    unlockedWaystones: ['town', 'barrow', 'ossuary', 'bastion'] as ZoneId[],
    kills: 18,
    bossKills: 0,
    deaths: 0,
    x,
    z,
    dir: Math.PI,
    hp: computed.maxHp,
    res: computed.maxResource,
    shield: 0,
    shieldExpiresAt: 0,
    dead: false,
    deadAt: 0,
    anim: 0,
    animUntil: 0,
    animT: 0,
    zone: getZoneAt(x, z),
    computed,
    gear,
    gearVersion: 1,
    cooldowns: { lmb: 0, rmb: 0, q: 0, w: 0, e: 0, r: 0 },
    gcdUntil: 0,
    comboCount: 0,
    whirlwindUntil: 0,
    whirlwindNextTick: 0,
    barrageUntil: 0,
    barrageNextTick: 0,
    barrageDir: 0,
    aegisUntil: 0,
    aegisNextPulse: 0,
    guaranteedCritUntil: 0,
    vampiricCdUntil: 0,
    stunnedUntil: 0,
    buffs: [],
    lastProcessedSeq: 0,
    moveBudgetSec: 0,
    lastMoveInputTime: Date.now(),
    lastInputDx: 0,
    lastInputDz: 0,
    partyId: null,
    activeTradeId: null,
    seenPlayerVersions: new Map(),
    dirtySave: false,
    privateDirty: false,
    isShowcase: true,
    showcaseOwnerId: ownerId,
    aiRole,
  };
}

export function spawnFilmCompanions(
  owner: ServerPlayer,
  players: Map<string, ServerPlayer>,
  parties: Map<string, ServerParty>,
  nextId: (prefix: string) => string,
  socialCtx: SocialContext
): void {
  // Spawn 2 active party companions framing Aldric right in the Sanctuary square!
  const sera = createShowcasePlayer(
    nextId('sc'),
    'Seraphina',
    'weaver',
    8,
    owner.x - 3.2,
    owner.z + 1.8,
    owner.id,
    'companion_weaver'
  );
  const kael = createShowcasePlayer(
    nextId('sc'),
    'Kaelen',
    'nightstalker',
    8,
    owner.x + 3.2,
    owner.z + 1.8,
    owner.id,
    'companion_stalker'
  );

  // Also populate Lanternhold Square with 4 atmospheric online heroes showing off diverse gear!
  const townFolkSpecs: Array<{ name: string; cls: ClassId; lvl: number; x: number; z: number; dir: number; leg?: boolean }> = [
    { name: 'Theron', cls: 'ironbound', lvl: 11, x: -7.2, z: 61.5, dir: 0.7, leg: true },
    { name: 'Isolde', cls: 'weaver', lvl: 10, x: 7.4, z: 61.0, dir: -0.8, leg: true },
    { name: 'Vexia', cls: 'nightstalker', lvl: 9, x: -11.5, z: 67.2, dir: 1.2 },
    { name: 'Bramwell', cls: 'ironbound', lvl: 9, x: 10.8, z: 67.8, dir: -1.1 },
  ];

  players.set(sera.id, sera);
  players.set(kael.id, kael);
  for (const tf of townFolkSpecs) {
    const p = createShowcasePlayer(nextId('sc'), tf.name, tf.cls, tf.lvl, tf.x, tf.z, owner.id, 'town_idle');
    p.dir = tf.dir;
    if (tf.leg && tf.cls === 'ironbound') {
      p.equipment.weapon = generateItem({ itemLevel: 10, rarity: 'legendary', specificLegendary: 'vesperbrand' });
      p.equipment.helm = generateItem({ itemLevel: 10, rarity: 'legendary', specificLegendary: 'fallen_king_crown' });
      p.gear = extractVisualGear(p.classId, p.equipment);
    }
    players.set(p.id, p);
  }

  // Form a real 3-player Party!
  const pid = nextId('pty');
  const party: ServerParty = {
    id: pid,
    leaderId: owner.id,
    memberIds: new Set([owner.id, sera.id, kael.id]),
    pendingInvites: new Map(),
  };
  parties.set(pid, party);
  owner.partyId = pid;
  sera.partyId = pid;
  kael.partyId = pid;
  owner.gearVersion++;
  broadcastPartyUpdate(socialCtx, party);

  handleChat(socialCtx, sera, 'party', 'Ready to push past the Barrow and face Malakor!');
}

export function cleanupFilmCompanions(
  ownerId: string,
  players: Map<string, ServerPlayer>,
  parties: Map<string, ServerParty>,
  loots: Map<string, { showcaseOnly?: boolean }>
): void {
  for (const [id, p] of players) {
    if (p.isShowcase && p.showcaseOwnerId === ownerId) {
      if (p.partyId) {
        const party = parties.get(p.partyId);
        if (party) {
          party.memberIds.delete(id);
          if (party.memberIds.size === 0) parties.delete(p.partyId);
        }
      }
      players.delete(id);
    }
  }
  // Remove showcase-only loots if no showcase players left
  let anyShowcase = false;
  for (const p of players.values()) {
    if (p.isShowcase) {
      anyShowcase = true;
      break;
    }
  }
  if (!anyShowcase) {
    for (const [lid, lt] of loots) {
      if (lt.showcaseOnly) loots.delete(lid);
    }
  }
}

export function syncFilmCompanionsToOwner(owner: ServerPlayer, players: Map<string, ServerPlayer>): void {
  let idx = 0;
  for (const p of players.values()) {
    if (p.isShowcase && p.showcaseOwnerId === owner.id && (p.aiRole === 'companion_weaver' || p.aiRole === 'companion_stalker')) {
      idx++;
      p.x = owner.x + (idx === 1 ? -2.6 : 2.6);
      p.z = owner.z + 1.4;
      p.zone = getZoneAt(p.x, p.z);
      p.dead = false;
      p.hp = p.computed.maxHp;
      p.res = p.computed.maxResource;
    }
  }
}

/**
 * Drives the AI party companions (Seraphina & Kaelen) using the exact same combat skills as real players!
 */
export function tickFilmCompanions(ctx: CombatContext): void {
  const { now, dt } = ctx;
  for (const p of ctx.players.values()) {
    if (!p.isShowcase || !p.aiRole) continue;

    if (p.aiRole === 'town_idle') {
      // Gentle idle turn/browse in town square
      if (Math.random() < 0.015) {
        p.dir += (Math.random() - 0.5) * 0.8;
      }
      p.anim = 0;
      continue;
    }

    const owner = p.showcaseOwnerId ? ctx.players.get(p.showcaseOwnerId) : null;
    if (!owner) continue;

    if (p.dead) {
      if (now - p.deadAt > 3000) {
        p.dead = false;
        p.hp = p.computed.maxHp;
        p.res = p.computed.maxResource;
        p.x = owner.x + 2;
        p.z = owner.z + 2;
      }
      continue;
    }

    // Drink potion if low
    if (p.hp < p.computed.maxHp * 0.45 && now >= p.potionCdUntil) {
      p.hp = Math.min(p.computed.maxHp, p.hp + Math.round(p.computed.maxHp * 0.5));
      p.potionCdUntil = now + 4500;
      ctx.emitEvent(p.x, p.z, { type: 'heal', x: p.x, z: p.z, value: Math.round(p.computed.maxHp * 0.5), entityId: p.id });
    }

    const dOwner = dist(p.x, p.z, owner.x, owner.z);
    if (dOwner > 22) {
      // Follow leader through Waystone / Town Portal!
      p.x = owner.x + (p.aiRole === 'companion_weaver' ? -2.5 : 2.5);
      p.z = owner.z + 1.5;
      p.zone = getZoneAt(p.x, p.z);
      continue;
    }

    // Find best monster near owner (prioritize Eclipse Pylons > Boss > Leader > nearest!)
    let target: ServerMonster | null = null;
    let bestScore = -1e9;
    if (!isInsideTown(owner.x, owner.z)) {
      for (const m of ctx.monsters.values()) {
        if (m.dead || m.archetype === 'training_dummy') continue;
        const dm = dist(owner.x, owner.z, m.x, m.z);
        if (dm > 20) continue;
        let score = -dm;
        if (m.archetype === 'eclipse_pylon') score += 200;
        else if (m.isBoss && m.immuneUntil > now) score -= 1000;
        else if (m.isBoss) score += 45;
        else if (m.isLeader) score += 18;
        if (score > bestScore) {
          bestScore = score;
          target = m;
        }
      }
    }

    if (target) {
      const dT = dist(p.x, p.z, target.x, target.z);
      const desired = p.aiRole === 'companion_weaver' ? 8.0 : 6.8;
      if (dT > desired + 2.2) {
        const st = stepMovement(p.x, p.z, target.x - p.x, target.z - p.z, p.computed.moveSpeed, dt, 0.65, true);
        p.x = st.x;
        p.z = st.z;
        p.dir = Math.atan2(target.x - p.x, target.z - p.z);
        p.anim = 1;
      } else if (dT < desired - 2.6) {
        const st = stepMovement(p.x, p.z, p.x - target.x, p.z - target.z, p.computed.moveSpeed * 0.85, dt, 0.65, true);
        p.x = st.x;
        p.z = st.z;
        p.dir = Math.atan2(target.x - p.x, target.z - p.z);
        p.anim = 1;
      }

      // Cast signature combos!
      const order: SkillSlot[] =
        p.aiRole === 'companion_weaver'
          ? ['r', 'q', 'w', 'rmb', 'lmb']
          : ['e', 'r', 'w', 'rmb', 'lmb'];
      for (const slot of order) {
        if (slot === 'q' && p.aiRole === 'companion_weaver' && dT > 6.0) continue;
        if (tryCastSkill(ctx, p, slot, target.x, target.z, target.id)) {
          break;
        }
      }
    } else {
      // Follow smoothly behind leader
      const offX = p.aiRole === 'companion_weaver' ? -2.6 : 2.6;
      const offZ = 2.0;
      const gx = owner.x + offX;
      const gz = owner.z + offZ;
      if (dist(p.x, p.z, gx, gz) > 1.4) {
        const st = stepMovement(p.x, p.z, gx - p.x, gz - p.z, p.computed.moveSpeed * 0.96, dt, 0.65, true);
        p.x = st.x;
        p.z = st.z;
        p.dir = Math.atan2(gx - p.x, gz - p.z);
        p.anim = 1;
      } else {
        p.anim = 0;
      }
    }
    p.zone = getZoneAt(p.x, p.z);
  }
}
