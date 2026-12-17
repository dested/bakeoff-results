import { CLASSES, MAX_LEVEL, xpForLevel } from '../shared/classes';
import { computeCharacterStats, generateItem } from '../shared/items';
import { LEADER_NAMES, MONSTERS } from '../shared/monsters';
import {
  angleDiff,
  clamp,
  dist,
  dist2,
  getZoneAt,
  isInsideTown,
  raycastClear,
  resolveObstacles,
  stepMovement,
} from '../shared/physics';
import type {
  CombatEvent,
  ElementType,
  MonsterArchetypeId,
  PackAffixId,
  Rarity,
  SkillSlot,
} from '../shared/types';
import { BOSS_ARENA_RADIUS, BOSS_CENTER, BOSS_PYLONS } from '../shared/world';
import type {
  ServerHazard,
  ServerLoot,
  ServerMonster,
  ServerParty,
  ServerPlayer,
  ServerProjectile,
} from './state';

export interface CombatContext {
  now: number;
  dt: number;
  players: Map<string, ServerPlayer>;
  monsters: Map<string, ServerMonster>;
  projectiles: Map<string, ServerProjectile>;
  hazards: Map<string, ServerHazard>;
  loots: Map<string, ServerLoot>;
  parties: Map<string, ServerParty>;
  nextId: (prefix: string) => string;
  emitEvent: (x: number, z: number, ev: CombatEvent) => void;
  sendToPlayer: (p: ServerPlayer, msg: unknown) => void;
  broadcastAnnouncement: (text: string, tone: 'gold' | 'crimson' | 'info') => void;
  recalcPlayer: (p: ServerPlayer) => void;
  savePlayerNow: (p: ServerPlayer) => void;
  onBossKilled: () => void;
  spawnMonster: (
    campId: string,
    archetype: MonsterArchetypeId,
    x: number,
    z: number,
    level: number,
    isLeader: boolean,
    summonedBy?: string
  ) => ServerMonster;
}

export function addBuff(
  p: ServerPlayer,
  id: string,
  name: string,
  icon: string,
  durationMs: number,
  now: number,
  positive: boolean = true
): void {
  const existing = p.buffs.find((b) => b.id === id);
  const expiresAt = now + durationMs;
  if (existing) {
    existing.expiresAt = Math.max(existing.expiresAt, expiresAt);
  } else {
    p.buffs.push({ id, name, icon, expiresAt, positive });
  }
}

function effectiveSkillCooldown(p: ServerPlayer, baseMs: number, slot: SkillSlot): number {
  if (slot === 'lmb') {
    return Math.max(210, Math.round(baseMs / p.computed.attackSpeed));
  }
  return Math.max(450, Math.round(baseMs * (1 - p.computed.cdr)));
}

export function tryCastSkill(
  ctx: CombatContext,
  p: ServerPlayer,
  slot: SkillSlot,
  tx: number,
  tz: number,
  targetId?: string
): boolean {
  const { now } = ctx;
  if (p.dead || now < p.stunnedUntil) return false;

  const cls = CLASSES[p.classId];
  const skill = cls.skills[slot];
  if (!skill) return false;
  if (p.level < skill.unlockLevel) return false;
  if (now < (p.cooldowns[slot] || 0)) return false;
  if (slot !== 'lmb' && now < p.gcdUntil) return false;
  if (p.res < skill.resourceCost) return false;

  // Target snap if targetId is valid monster in range
  let aimX = tx;
  let aimZ = tz;
  if (targetId) {
    const tm = ctx.monsters.get(targetId);
    if (tm && !tm.dead && dist(p.x, p.z, tm.x, tm.z) < 28) {
      aimX = tm.x;
      aimZ = tm.z;
    }
  }
  const dx = aimX - p.x;
  const dz = aimZ - p.z;
  const aimDist = Math.hypot(dx, dz);
  const aimAngle = aimDist > 0.01 ? Math.atan2(dx, dz) : p.dir;
  p.dir = aimAngle;

  // Spend resource & set cooldown
  p.res = Math.max(0, p.res - skill.resourceCost);
  const cd = effectiveSkillCooldown(p, skill.cooldownMs, slot);
  p.cooldowns[slot] = now + cd;
  if (slot !== 'lmb') p.gcdUntil = now + 200;
  p.anim = slot === 'lmb' ? 2 : 3;
  p.animUntil = now + 320;
  p.animT = 0;

  // Legendary: Eclipse Signet reduces all other cooldowns by 50% when casting R
  if (slot === 'r' && p.computed.legendaries.includes('eclipse_signet')) {
    for (const s of ['rmb', 'q', 'w', 'e'] as SkillSlot[]) {
      const rem = (p.cooldowns[s] || 0) - now;
      if (rem > 0) p.cooldowns[s] = now + Math.round(rem * 0.5);
    }
  }

  // Execute by class & slot
  if (p.classId === 'ironbound') {
    execIronboundSkill(ctx, p, slot, aimX, aimZ, aimAngle, aimDist);
  } else if (p.classId === 'weaver') {
    execWeaverSkill(ctx, p, slot, aimX, aimZ, aimAngle, aimDist);
  } else {
    execNightstalkerSkill(ctx, p, slot, aimX, aimZ, aimAngle, aimDist, targetId);
  }

  p.privateDirty = true;
  return true;
}

function getPlayerTargetsInArc(
  ctx: CombatContext,
  p: ServerPlayer,
  radius: number,
  angleCenter: number,
  halfArc: number,
  maxTargets: number = 99
): ServerMonster[] {
  const inTown = isInsideTown(p.x, p.z);
  const hits: Array<{ m: ServerMonster; d: number }> = [];
  for (const m of ctx.monsters.values()) {
    if (m.dead) continue;
    // Prevent attacking outside monsters from inside safe town!
    if (inTown && m.archetype !== 'training_dummy') continue;
    const d = dist(p.x, p.z, m.x, m.z);
    if (d <= radius + m.radius) {
      if (halfArc >= Math.PI || d < 1.35) {
        hits.push({ m, d });
      } else {
        const a = Math.atan2(m.x - p.x, m.z - p.z);
        if (Math.abs(angleDiff(angleCenter, a)) <= halfArc) {
          hits.push({ m, d });
        }
      }
    }
  }
  hits.sort((a, b) => a.d - b.d);
  return hits.slice(0, maxTargets).map((h) => h.m);
}

function execIronboundSkill(
  ctx: CombatContext,
  p: ServerPlayer,
  slot: SkillSlot,
  aimX: number,
  aimZ: number,
  aimAngle: number,
  aimDist: number
): void {
  const { now } = ctx;
  const ap = p.computed.attackPower;
  const hasCindermaw = p.computed.legendaries.includes('cindermaw');
  const hasVesperbrand = p.computed.legendaries.includes('vesperbrand');
  const hasAegisDawn = p.computed.legendaries.includes('aegis_dawn');

  if (slot === 'lmb') {
    p.comboCount = (p.comboCount + 1) % 3;
    const isHeavy = p.comboCount === 0;
    const mult = isHeavy ? 1.4 : 1.05;
    const targets = getPlayerTargetsInArc(ctx, p, 3.3, aimAngle, 1.15, isHeavy ? 5 : 3);
    p.res = Math.min(p.computed.maxResource, p.res + 10);
    ctx.emitEvent(p.x, p.z, {
      type: 'skill_fx',
      x: p.x,
      z: p.z,
      tx: p.x + Math.sin(aimAngle) * 2.8,
      tz: p.z + Math.cos(aimAngle) * 2.8,
      skill: isHeavy ? 'cleave_heavy' : 'cleave',
      element: p.computed.element,
      entityId: p.id,
    });
    for (const m of targets) {
      applyDamageToMonster(ctx, p, m, ap * mult, p.computed.element, false);
      if (isHeavy && !m.isBoss) m.stunnedUntil = Math.max(m.stunnedUntil, now + 350);
    }
    if (hasVesperbrand && p.comboCount !== 1) {
      for (const offset of [-0.22, 0.22]) {
        const a = aimAngle + offset;
        spawnPlayerProjectile(ctx, p, 'fire_wave', Math.sin(a) * 18, Math.cos(a) * 18, 0.75, ap * 0.65, 'fire', 4, 650);
      }
    }
    if (hasCindermaw && isHeavy) {
      spawnPlayerProjectile(ctx, p, 'cinder_orb', Math.sin(aimAngle) * 16, Math.cos(aimAngle) * 16, 0.65, ap * 0.75, 'fire', 1, 700, {
        explodeRadius: 2.6,
      });
    }
  } else if (slot === 'rmb') {
    // Shield Bash: lunge slightly, stun & sunder cone
    const step = stepMovement(p.x, p.z, Math.sin(aimAngle), Math.cos(aimAngle), 2.4, 0.45, 0.65, true);
    p.x = step.x;
    p.z = step.z;
    p.res = Math.min(p.computed.maxResource, p.res + 14);
    const targets = getPlayerTargetsInArc(ctx, p, 3.8, aimAngle, 0.95, 8);
    ctx.emitEvent(p.x, p.z, {
      type: 'skill_fx',
      x: p.x,
      z: p.z,
      tx: p.x + Math.sin(aimAngle) * 3.5,
      tz: p.z + Math.cos(aimAngle) * 3.5,
      skill: 'shield_bash',
      element: 'physical',
      entityId: p.id,
    });
    for (const m of targets) {
      applyDamageToMonster(ctx, p, m, ap * 1.45, 'physical', false);
      m.sunderedUntil = Math.max(m.sunderedUntil, now + 5000);
      if (!m.isBoss) m.stunnedUntil = Math.max(m.stunnedUntil, now + 1500);
      // Break Gravewarden frontal shield!
      m.shieldUpUntil = 0;
    }
    if (hasAegisDawn) healNearbyAllies(ctx, p, 0.12, 8.0);
  } else if (slot === 'q') {
    // Whirlwind channel
    p.whirlwindUntil = now + 2200;
    p.whirlwindNextTick = now;
    p.anim = 4;
    p.animUntil = p.whirlwindUntil;
    ctx.emitEvent(p.x, p.z, { type: 'skill_fx', x: p.x, z: p.z, skill: 'whirlwind_start', element: p.computed.element, entityId: p.id });
  } else if (slot === 'w') {
    // Earthshatter Leap
    const maxR = 10.5;
    const clampedD = Math.min(maxR, aimDist);
    const destX = p.x + Math.sin(aimAngle) * clampedD;
    const destZ = p.z + Math.cos(aimAngle) * clampedD;
    const ray = raycastClear(p.x, p.z, destX, destZ, true);
    const safe = resolveObstacles(ray.hitX, ray.hitZ, 0.65, true);
    const startX = p.x;
    const startZ = p.z;
    p.x = safe.x;
    p.z = safe.z;
    p.anim = 5;
    p.animUntil = now + 450;

    if (p.computed.legendaries.includes('nightveil_mantle')) {
      addBuff(p, 'nightveil_speed', 'Nightveil Stride', 'shadowstep', 3000, now);
      p.shield = Math.max(p.shield, Math.round(p.computed.maxHp * 0.25));
      p.shieldExpiresAt = now + 3500;
      ctx.recalcPlayer(p);
    }

    ctx.emitEvent(p.x, p.z, {
      type: 'skill_fx',
      x: startX,
      z: startZ,
      tx: p.x,
      tz: p.z,
      skill: 'earthshatter_leap',
      element: 'fire',
      entityId: p.id,
    });
    const pull = (p.talents['ib_jugg_2'] || 0) > 0;
    const targets = getPlayerTargetsInArc(ctx, p, 4.4, 0, Math.PI, 16);
    for (const m of targets) {
      applyDamageToMonster(ctx, p, m, ap * 1.95, 'fire', false);
      if (!m.isBoss && m.archetype !== 'training_dummy' && m.archetype !== 'eclipse_pylon') {
        const kx = m.x - p.x;
        const kz = m.z - p.z;
        const kd = Math.hypot(kx, kz) || 1;
        const dirSign = pull ? -1 : 1;
        const moved = resolveObstacles(m.x + (kx / kd) * 2.2 * dirSign, m.z + (kz / kd) * 2.2 * dirSign, m.radius, false);
        m.x = moved.x;
        m.z = moved.z;
      }
    }
  } else if (slot === 'e') {
    // Warlord's Banner
    const d = Math.min(8.0, aimDist);
    const bx = p.x + Math.sin(aimAngle) * d;
    const bz = p.z + Math.cos(aimAngle) * d;
    const safe = resolveObstacles(bx, bz, 0.5, true);
    const id = ctx.nextId('hz');
    ctx.hazards.set(id, {
      id,
      kind: 'war_banner',
      ownerId: p.id,
      fromPlayer: true,
      x: safe.x,
      z: safe.z,
      radius: 9.5,
      angle: 0,
      createdAt: now,
      expiresAt: now + 12000,
      nextTickAt: now,
      tickIntervalMs: 500,
      damage: 0,
      element: 'fire',
      triggered: false,
      partyId: p.partyId,
      extra: { rallyRank: p.talents['ib_jugg_2'] || 0 },
    });
    ctx.emitEvent(safe.x, safe.z, { type: 'skill_fx', x: safe.x, z: safe.z, skill: 'war_banner', element: 'fire', entityId: p.id });
  } else if (slot === 'r') {
    // Aegis of Embers
    const thornsRank = p.talents['ib_jugg_3'] || 0;
    const shieldAmt = Math.round(p.computed.maxHp * (0.45 + thornsRank * 0.16));
    p.shield = Math.max(p.shield, shieldAmt);
    p.shieldExpiresAt = now + 8000;
    p.aegisUntil = now + 8000;
    p.aegisNextPulse = now;
    addBuff(p, 'aegis_embers', 'Aegis of Embers', 'aegis', 8000, now);
    ctx.emitEvent(p.x, p.z, { type: 'skill_fx', x: p.x, z: p.z, skill: 'aegis_embers', element: 'fire', entityId: p.id });
    if (hasAegisDawn) healNearbyAllies(ctx, p, 0.14, 9.0);
  }
}

function execWeaverSkill(
  ctx: CombatContext,
  p: ServerPlayer,
  slot: SkillSlot,
  aimX: number,
  aimZ: number,
  aimAngle: number,
  aimDist: number
): void {
  const { now } = ctx;
  const sp = p.computed.spellPower;
  const hasSoulrender = p.computed.legendaries.includes('soulrender_focus');

  if (slot === 'lmb') {
    p.res = Math.min(p.computed.maxResource, p.res + 9);
    spawnPlayerProjectile(ctx, p, 'aether_bolt', Math.sin(aimAngle) * 24, Math.cos(aimAngle) * 24, 0.55, sp * 1.0, 'lightning', 1, 750, {
      explodeRadius: 1.5,
    });
    ctx.emitEvent(p.x, p.z, { type: 'skill_fx', x: p.x, z: p.z, skill: 'aether_bolt', element: 'lightning', entityId: p.id });
  } else if (slot === 'rmb') {
    // Cinder Orb
    if (hasSoulrender) {
      addBuff(p, 'soulrender_surge', 'Soulrender Surge', 'singularity', 5000, now);
      ctx.recalcPlayer(p);
    }
    spawnPlayerProjectile(ctx, p, 'cinder_orb', Math.sin(aimAngle) * 16.5, Math.cos(aimAngle) * 16.5, 0.85, sp * 1.85, 'fire', 1, 950, {
      explodeRadius: 3.6 + (p.talents['aw_pyro_2'] || 0) * 0.7,
      leavesFirePool: true,
    });
    ctx.emitEvent(p.x, p.z, { type: 'skill_fx', x: p.x, z: p.z, skill: 'cinder_orb', element: 'fire', entityId: p.id });
  } else if (slot === 'q') {
    // Frost Nova
    const bonusRange = (p.talents['aw_cryo_2'] || 0) * 1.4;
    const rad = 5.4 + bonusRange;
    const targets = getPlayerTargetsInArc(ctx, p, rad, 0, Math.PI, 20);
    ctx.emitEvent(p.x, p.z, { type: 'skill_fx', x: p.x, z: p.z, skill: 'frost_nova', element: 'frost', entityId: p.id, value: rad });
    for (const m of targets) {
      applyDamageToMonster(ctx, p, m, sp * 1.35, 'frost', false);
      m.chilledUntil = Math.max(m.chilledUntil, now + 4500);
      if (!m.isBoss) m.frozenUntil = Math.max(m.frozenUntil, now + 2300);
    }
  } else if (slot === 'w') {
    // Chain Lightning
    const inTown = isInsideTown(p.x, p.z);
    const hasSpire = p.computed.legendaries.includes('stormweaver_spire');
    const maxJumps = hasSpire ? 8 : 5;
    const hitSet = new Set<string>();
    let curX = p.x;
    let curZ = p.z;
    let firstTarget: ServerMonster | null = null;
    let bestD = 14.5;
    for (const m of ctx.monsters.values()) {
      if (m.dead) continue;
      if (inTown && m.archetype !== 'training_dummy') continue;
      const d = dist(aimX, aimZ, m.x, m.z);
      const dp = dist(p.x, p.z, m.x, m.z);
      if (dp <= 14.5 && d < bestD) {
        bestD = d;
        firstTarget = m;
      }
    }
    if (!firstTarget) {
      // Fallback nearest in front
      const list = getPlayerTargetsInArc(ctx, p, 14.0, aimAngle, 1.2, 1);
      firstTarget = list[0] ?? null;
    }
    if (firstTarget && hasSpire) {
      p.res = Math.min(p.computed.maxResource, p.res + 12);
    }
    let cur: ServerMonster | null = firstTarget;
    for (let j = 0; j < maxJumps && cur; j++) {
      hitSet.add(cur.id);
      const brittle = cur.frozenUntil > now || cur.chilledUntil > now ? 1.35 : 1.0;
      ctx.emitEvent(cur.x, cur.z, {
        type: 'skill_fx',
        x: curX,
        z: curZ,
        tx: cur.x,
        tz: cur.z,
        skill: 'chain_lightning',
        element: 'lightning',
        entityId: p.id,
      });
      applyDamageToMonster(ctx, p, cur, sp * 1.55 * brittle * Math.pow(0.92, j), 'lightning', false);
      curX = cur.x;
      curZ = cur.z;
      // Find next nearest unhit monster within 7.5u
      let nextM: ServerMonster | null = null;
      let nextD = 7.5;
      for (const cand of ctx.monsters.values()) {
        if (cand.dead || hitSet.has(cand.id)) continue;
        if (inTown && cand.archetype !== 'training_dummy') continue;
        const dd = dist(curX, curZ, cand.x, cand.z);
        if (dd < nextD) {
          nextD = dd;
          nextM = cand;
        }
      }
      cur = nextM;
    }
  } else if (slot === 'e') {
    // Phase Blink + Aether Decoy blast
    const startX = p.x;
    const startZ = p.z;
    const d = Math.min(10.5, aimDist);
    const destX = p.x + Math.sin(aimAngle) * d;
    const destZ = p.z + Math.cos(aimAngle) * d;
    const ray = raycastClear(p.x, p.z, destX, destZ, true);
    const safe = resolveObstacles(ray.hitX, ray.hitZ, 0.65, true);
    p.x = safe.x;
    p.z = safe.z;
    ctx.emitEvent(p.x, p.z, {
      type: 'skill_fx',
      x: startX,
      z: startZ,
      tx: p.x,
      tz: p.z,
      skill: 'phase_blink',
      element: 'shadow',
      entityId: p.id,
    });
    // Decoy explosion at start pos
    if (!isInsideTown(startX, startZ)) {
      for (const m of ctx.monsters.values()) {
        if (m.dead) continue;
        if (dist(startX, startZ, m.x, m.z) <= 4.0 + m.radius) {
          applyDamageToMonster(ctx, p, m, sp * 1.2, 'frost', false);
          m.chilledUntil = Math.max(m.chilledUntil, now + 3000);
        }
      }
    }
    if (p.computed.legendaries.includes('nightveil_mantle')) {
      addBuff(p, 'nightveil_speed', 'Nightveil Stride', 'shadowstep', 3000, now);
      p.shield = Math.max(p.shield, Math.round(p.computed.maxHp * 0.28));
      p.shieldExpiresAt = now + 3500;
      ctx.recalcPlayer(p);
    }
  } else if (slot === 'r') {
    // Eclipse Singularity
    if (hasSoulrender) {
      addBuff(p, 'soulrender_surge', 'Soulrender Surge', 'singularity', 5000, now);
      ctx.recalcPlayer(p);
    }
    const d = Math.min(13.0, aimDist);
    const sx = p.x + Math.sin(aimAngle) * d;
    const sz = p.z + Math.cos(aimAngle) * d;
    const id = ctx.nextId('hz');
    const eventHorizon = p.talents['aw_cryo_3'] || 0;
    ctx.hazards.set(id, {
      id,
      kind: 'singularity',
      ownerId: p.id,
      fromPlayer: true,
      x: sx,
      z: sz,
      radius: 6.2,
      angle: 0,
      createdAt: now,
      expiresAt: now + 4200,
      nextTickAt: now,
      tickIntervalMs: 550,
      damage: sp * (0.78 + eventHorizon * 0.24),
      element: 'shadow',
      triggered: false,
      extra: { chills: eventHorizon > 0 },
    });
    ctx.emitEvent(sx, sz, { type: 'skill_fx', x: sx, z: sz, skill: 'singularity', element: 'shadow', entityId: p.id });
  }
}

function execNightstalkerSkill(
  ctx: CombatContext,
  p: ServerPlayer,
  slot: SkillSlot,
  aimX: number,
  aimZ: number,
  aimAngle: number,
  aimDist: number,
  targetId?: string
): void {
  const { now } = ctx;
  const ap = p.computed.attackPower;

  if (slot === 'lmb') {
    p.res = Math.min(p.computed.maxResource, p.res + 8);
    const guaranteed = now < p.guaranteedCritUntil;
    if (guaranteed) p.guaranteedCritUntil = 0;
    spawnPlayerProjectile(ctx, p, 'silver_bolt', Math.sin(aimAngle) * 28, Math.cos(aimAngle) * 28, 0.45, ap * 0.98, 'physical', 1, 620, {
      guaranteedCrit: guaranteed,
      critChanceBonus: 0.1,
    });
    ctx.emitEvent(p.x, p.z, { type: 'skill_fx', x: p.x, z: p.z, skill: 'silver_shot', element: 'physical', entityId: p.id });
  } else if (slot === 'rmb') {
    // Fan of 7 Daggers
    const guaranteed = now < p.guaranteedCritUntil;
    if (guaranteed) p.guaranteedCritUntil = 0;
    const count = 7;
    const spread = 0.72;
    for (let i = 0; i < count; i++) {
      const a = aimAngle - spread * 0.5 + (spread * i) / (count - 1);
      spawnPlayerProjectile(ctx, p, 'dagger', Math.sin(a) * 22, Math.cos(a) * 22, 0.45, ap * 0.62, 'venom', 3, 470, {
        poisonDps: ap * 0.24,
        guaranteedCrit: guaranteed,
      });
    }
    ctx.emitEvent(p.x, p.z, { type: 'skill_fx', x: p.x, z: p.z, skill: 'fan_daggers', element: 'venom', entityId: p.id });
  } else if (slot === 'q') {
    // Shadowstep
    const startX = p.x;
    const startZ = p.z;
    const d = Math.min(9.5, aimDist);
    const destX = p.x + Math.sin(aimAngle) * d;
    const destZ = p.z + Math.cos(aimAngle) * d;
    const ray = raycastClear(p.x, p.z, destX, destZ, true);
    const safe = resolveObstacles(ray.hitX, ray.hitZ, 0.65, true);
    p.x = safe.x;
    p.z = safe.z;
    addBuff(p, 'shadow_cloak', 'Shadow Cloak', 'shadowstep', 1800, now);
    p.guaranteedCritUntil = now + 3500;
    if (p.computed.legendaries.includes('nightveil_mantle')) {
      addBuff(p, 'nightveil_speed', 'Nightveil Stride', 'shadowstep', 3000, now);
      p.shield = Math.max(p.shield, Math.round(p.computed.maxHp * 0.28));
      p.shieldExpiresAt = now + 3500;
    }
    ctx.recalcPlayer(p);
    // Shed aggro from monsters targeting this Nightstalker
    for (const m of ctx.monsters.values()) {
      if (m.targetId === p.id) m.targetId = null;
    }
    ctx.emitEvent(p.x, p.z, {
      type: 'skill_fx',
      x: startX,
      z: startZ,
      tx: p.x,
      tz: p.z,
      skill: 'shadowstep',
      element: 'shadow',
      entityId: p.id,
    });
  } else if (slot === 'w') {
    // Blight Snare toxic cloud
    const d = Math.min(10.5, aimDist);
    const sx = p.x + Math.sin(aimAngle) * d;
    const sz = p.z + Math.cos(aimAngle) * d;
    const vRank = p.talents['ns_venom_2'] || 0;
    const id = ctx.nextId('hz');
    ctx.hazards.set(id, {
      id,
      kind: 'poison_cloud',
      ownerId: p.id,
      fromPlayer: true,
      x: sx,
      z: sz,
      radius: 4.3 * (1 + vRank * 0.35),
      angle: 0,
      createdAt: now,
      expiresAt: now + 5200,
      nextTickAt: now,
      tickIntervalMs: 650,
      damage: ap * (0.48 * (1 + vRank * 0.4)),
      element: 'venom',
      triggered: false,
    });
    ctx.emitEvent(sx, sz, { type: 'skill_fx', x: sx, z: sz, skill: 'blight_snare', element: 'venom', entityId: p.id });
  } else if (slot === 'e') {
    // Mark of the Prey
    let best: ServerMonster | null = targetId ? ctx.monsters.get(targetId) ?? null : null;
    if (!best || best.dead || dist(p.x, p.z, best.x, best.z) > 16) {
      best = null;
      let bd = 16;
      for (const m of ctx.monsters.values()) {
        if (m.dead) continue;
        if (isInsideTown(p.x, p.z) && m.archetype !== 'training_dummy') continue;
        const dd = dist(aimX, aimZ, m.x, m.z);
        if (dist(p.x, p.z, m.x, m.z) <= 16 && dd < bd) {
          bd = dd;
          best = m;
        }
      }
    }
    if (best) {
      best.markedUntil = now + 10000;
      best.markedBy = p.id;
      ctx.emitEvent(best.x, best.z, {
        type: 'skill_fx',
        x: best.x,
        z: best.z,
        skill: 'mark_prey',
        element: 'shadow',
        targetId: best.id,
        entityId: p.id,
      });
    }
  } else if (slot === 'r') {
    // Phantom Barrage channel
    p.barrageUntil = now + 2200;
    p.barrageNextTick = now;
    p.barrageDir = aimAngle;
    p.anim = 7;
    p.animUntil = p.barrageUntil;
    ctx.emitEvent(p.x, p.z, { type: 'skill_fx', x: p.x, z: p.z, skill: 'phantom_barrage', element: 'shadow', entityId: p.id });
  }
}

function spawnPlayerProjectile(
  ctx: CombatContext,
  p: ServerPlayer,
  kind: string,
  vx: number,
  vz: number,
  radius: number,
  damage: number,
  element: ElementType,
  pierce: number,
  lifeMs: number,
  extra?: {
    explodeRadius?: number;
    leavesFirePool?: boolean;
    poisonDps?: number;
    guaranteedCrit?: boolean;
    critChanceBonus?: number;
  }
): void {
  const id = ctx.nextId('pr');
  ctx.projectiles.set(id, {
    id,
    kind,
    ownerId: p.id,
    fromPlayer: true,
    x: p.x + (vx / (Math.hypot(vx, vz) || 1)) * 0.7,
    z: p.z + (vz / (Math.hypot(vx, vz) || 1)) * 0.7,
    vx,
    vz,
    radius,
    damage,
    element,
    pierce,
    hitIds: new Set(),
    expiresAt: ctx.now + lifeMs,
    explodeRadius: extra?.explodeRadius,
    leavesFirePool: extra?.leavesFirePool,
    poisonDps: extra?.poisonDps,
    guaranteedCrit: extra?.guaranteedCrit,
    lifeOnHit: p.computed.lifeOnHit,
    critChance: p.computed.critChance + (extra?.critChanceBonus ?? 0),
    critDamage: p.computed.critDamage,
  });
}

function healNearbyAllies(ctx: CombatContext, source: ServerPlayer, pct: number, radius: number): void {
  for (const ally of ctx.players.values()) {
    if (ally.dead) continue;
    const isAlly = ally.id === source.id || (source.partyId && ally.partyId === source.partyId);
    if (!isAlly) continue;
    if (dist(source.x, source.z, ally.x, ally.z) <= radius) {
      const amt = Math.round(ally.computed.maxHp * pct);
      ally.hp = Math.min(ally.computed.maxHp, ally.hp + amt);
      ctx.emitEvent(ally.x, ally.z, { type: 'heal', x: ally.x, z: ally.z, value: amt, entityId: ally.id });
    }
  }
}

export function applyDamageToMonster(
  ctx: CombatContext,
  attacker: ServerPlayer | null,
  m: ServerMonster,
  rawDamage: number,
  element: ElementType,
  guaranteedCrit: boolean = false,
  critChanceOverride?: number
): number {
  const { now } = ctx;
  if (m.dead) return 0;

  // Prevent attacking wild monsters from inside Lanternhold Sanctuary
  if (attacker && isInsideTown(attacker.x, attacker.z) && m.archetype !== 'training_dummy') {
    return 0;
  }

  // Boss Phase 2 pylon shield immunity or Pack Leader shielding immunity
  if (m.immuneUntil > now) {
    ctx.emitEvent(m.x, m.z, { type: 'damage', x: m.x, z: m.z, value: 0, text: 'IMMUNE', element: 'shadow', targetId: m.id });
    return 0;
  }

  // Armor mitigation
  const effArmor = m.sunderedUntil > now ? m.armor * 0.72 : m.armor;
  let dmg = rawDamage * (100 / (100 + effArmor));

  // Gravewarden frontal shield mitigation (60% reduced from front!)
  if (m.archetype === 'gravewarden' && m.shieldUpUntil > now && attacker) {
    const toAttacker = Math.atan2(attacker.x - m.x, attacker.z - m.z);
    if (Math.abs(angleDiff(m.dir, toAttacker)) < 1.05) {
      dmg *= 0.4;
      ctx.emitEvent(m.x, m.z, { type: 'damage', x: m.x, z: m.z, value: Math.round(dmg), text: 'BLOCKED', element: 'physical', targetId: m.id });
      m.hp = Math.max(1, m.hp - Math.round(dmg));
      return Math.round(dmg);
    }
  }

  // Status damage amplifiers (Brittle freeze, Mark of the Prey, Executioner)
  if (m.frozenUntil > now || m.chilledUntil > now) dmg *= 1.2;
  if (m.markedUntil > now) {
    const marker = m.markedBy ? ctx.players.get(m.markedBy) : null;
    const feastRank = marker ? marker.talents['ns_venom_3'] || 0 : 0;
    dmg *= 1.25 + feastRank * 0.1;
  }
  if (attacker && attacker.classId === 'ironbound' && (attacker.talents['ib_exec_3'] || 0) > 0 && m.hp < m.maxHp * 0.4) {
    dmg *= 1.35;
  }

  // Crit calculation
  let crit = guaranteedCrit;
  if (attacker && !crit) {
    const cc = critChanceOverride ?? attacker.computed.critChance;
    crit = Math.random() < cc;
  }
  if (crit && attacker) {
    dmg *= attacker.computed.critDamage;
  }

  // Random slight variance for crisp RPG feel
  dmg *= 0.92 + Math.random() * 0.16;
  const finalDmg = Math.max(1, Math.round(dmg));

  // Training dummy never dies; just displays crisp damage numbers!
  if (m.archetype === 'training_dummy') {
    ctx.emitEvent(m.x, m.z, {
      type: 'damage',
      x: m.x,
      z: m.z,
      value: finalDmg,
      crit,
      element,
      targetId: m.id,
      entityId: attacker?.id,
    });
    return finalDmg;
  }

  m.hp -= finalDmg;
  if (attacker) {
    m.damageByPlayer.set(attacker.id, (m.damageByPlayer.get(attacker.id) || 0) + finalDmg);
    if (!m.targetId && m.archetype !== 'eclipse_pylon') m.targetId = attacker.id;

    // Life on hit & Legendary procs
    if (attacker.computed.lifeOnHit > 0 && attacker.hp < attacker.computed.maxHp) {
      attacker.hp = Math.min(attacker.computed.maxHp, attacker.hp + Math.round(attacker.computed.lifeOnHit * 0.65));
    }
    if (crit && attacker.computed.legendaries.includes('vampiric_band') && now >= attacker.vampiricCdUntil) {
      attacker.vampiricCdUntil = now + 1000;
      const heal = Math.round(attacker.computed.maxHp * 0.05);
      attacker.hp = Math.min(attacker.computed.maxHp, attacker.hp + heal);
      addBuff(attacker, 'vampiric_haste', 'Sanguine Haste', 'cleave', 3000, now);
      ctx.recalcPlayer(attacker);
    }
    if (crit && attacker.classId === 'weaver' && (attacker.talents['aw_pyro_3'] || 0) > 0) {
      attacker.res = Math.min(attacker.computed.maxResource, attacker.res + 12);
      m.burnUntil = Math.max(m.burnUntil, now + 3500);
      m.burnDps = Math.max(m.burnDps, attacker.computed.spellPower * 0.35);
      m.burnOwner = attacker.id;
    }
    if (attacker.computed.legendaries.includes('venomfang_blades')) {
      m.sunderedUntil = Math.max(m.sunderedUntil, now + 4000);
      m.poisonUntil = Math.max(m.poisonUntil, now + 4000);
      m.poisonDps = Math.max(m.poisonDps, attacker.computed.attackPower * 0.3);
      m.poisonOwner = attacker.id;
    }
    if (element === 'fire' && attacker.computed.legendaries.includes('vesperbrand')) {
      m.burnUntil = Math.max(m.burnUntil, now + 3500);
      m.burnDps = Math.max(m.burnDps, attacker.computed.attackPower * 0.32);
      m.burnOwner = attacker.id;
    }
  }

  ctx.emitEvent(m.x, m.z, {
    type: 'damage',
    x: m.x,
    z: m.z,
    value: finalDmg,
    crit,
    element,
    targetId: m.id,
    entityId: attacker?.id,
  });

  if (m.hp <= 0) {
    handleMonsterDeath(ctx, m, attacker);
  }
  return finalDmg;
}

export function applyDamageToPlayer(
  ctx: CombatContext,
  p: ServerPlayer,
  rawDamage: number,
  element: ElementType,
  sourceMonster?: ServerMonster
): number {
  const { now } = ctx;
  if (p.dead || isInsideTown(p.x, p.z)) return 0;

  let dmg = rawDamage * (100 / (100 + p.computed.armor * 1.15));
  dmg *= 0.92 + Math.random() * 0.16;
  let finalDmg = Math.max(1, Math.round(dmg));

  // Molten thorns reflect when Aegis of Embers active
  if (sourceMonster && !sourceMonster.dead && p.aegisUntil > now && (p.talents['ib_jugg_3'] || 0) > 0) {
    applyDamageToMonster(ctx, p, sourceMonster, p.computed.attackPower * 0.55, 'fire', false);
  }

  // Absorb shield first
  if (p.shield > 0 && p.shieldExpiresAt > now) {
    const absorbed = Math.min(p.shield, finalDmg);
    p.shield -= absorbed;
    finalDmg -= absorbed;
  } else {
    p.shield = 0;
  }

  // Ironbound gains Resolve when taking hits
  if (p.classId === 'ironbound') {
    p.res = Math.min(p.computed.maxResource, p.res + 6);
  }

  if (finalDmg > 0) {
    p.hp -= finalDmg;
    ctx.emitEvent(p.x, p.z, {
      type: 'damage',
      x: p.x,
      z: p.z,
      value: finalDmg,
      element,
      targetId: p.id,
    });
  }

  // Vampiric pack leader affix heals monster
  if (sourceMonster && !sourceMonster.dead && sourceMonster.affixes.includes('vampiric')) {
    sourceMonster.hp = Math.min(sourceMonster.maxHp, sourceMonster.hp + Math.round(finalDmg * 0.8));
  }
  if (sourceMonster && sourceMonster.affixes.includes('frostborn')) {
    addBuff(p, 'chilled', 'Chilled', 'frostnova', 2000, now, false);
  }

  if (p.hp <= 0) {
    p.hp = 0;
    p.dead = true;
    p.deadAt = now;
    p.deaths++;
    p.whirlwindUntil = 0;
    p.barrageUntil = 0;
    p.anim = 6;
    p.dirtySave = true;
    p.privateDirty = true;
    ctx.emitEvent(p.x, p.z, { type: 'death', x: p.x, z: p.z, entityId: p.id, text: `${p.name} fell in battle!` });
  }
  return finalDmg;
}

function handleMonsterDeath(ctx: CombatContext, m: ServerMonster, killer: ServerPlayer | null): void {
  const { now } = ctx;
  m.dead = true;
  m.deadAt = now;
  m.hp = 0;
  m.anim = 4;

  ctx.emitEvent(m.x, m.z, { type: 'death', x: m.x, z: m.z, entityId: m.id, text: m.name });

  // Plague Bloater volatile toxic explosion on death (telegraphed 0.85s warning!)
  if (m.archetype === 'plague_bloater' || m.affixes.includes('molten')) {
    const id = ctx.nextId('hz');
    const isMolten = m.affixes.includes('molten');
    ctx.hazards.set(id, {
      id,
      kind: 'telegraph_circle',
      ownerId: m.id,
      fromPlayer: false,
      x: m.x,
      z: m.z,
      radius: 4.2,
      angle: 0,
      createdAt: now,
      expiresAt: now + 900,
      nextTickAt: now + 900,
      tickIntervalMs: 9999,
      damage: m.damage * 1.9,
      element: isMolten ? 'fire' : 'venom',
      triggered: false,
      label: isMolten ? 'Molten Burst!' : 'Plague Burst!',
    });
  }

  // Eclipse Pylon shattered -> stagger & chunk Malakor!
  if (m.archetype === 'eclipse_pylon') {
    for (const boss of ctx.monsters.values()) {
      if (boss.isBoss && !boss.dead) {
        const chunk = Math.round(boss.maxHp * 0.055);
        boss.hp = Math.max(1, boss.hp - chunk);
        ctx.emitEvent(boss.x, boss.z, {
          type: 'damage',
          x: boss.x,
          z: boss.z,
          value: chunk,
          crit: true,
          element: 'shadow',
          targetId: boss.id,
        });
        const remaining = boss.bossPylonIds.filter((pid) => {
          const pm = ctx.monsters.get(pid);
          return pm && !pm.dead;
        });
        if (remaining.length === 0) {
          boss.immuneUntil = 0;
          boss.stunnedUntil = now + 2200;
          ctx.broadcastAnnouncement('All Eclipse Pylons shattered! Malakor is staggered!', 'gold');
        }
      }
    }
    return;
  }

  // Mark of the Prey death heal burst
  if (m.markedUntil > now && m.markedBy) {
    const marker = ctx.players.get(m.markedBy);
    if (marker && !marker.dead) {
      healNearbyAllies(ctx, marker, 0.14, 9.5);
    }
  }

  // Killer talents & Legendary Frostcrown shatter
  if (killer) {
    if (killer.classId === 'ironbound' && (killer.talents['ib_exec_3'] || 0) > 0) {
      killer.hp = Math.min(killer.computed.maxHp, killer.hp + Math.round(killer.computed.maxHp * 0.06));
    }
    if (killer.classId === 'weaver' && (killer.talents['aw_cryo_2'] || 0) > 0 && m.frozenUntil > now) {
      killer.cooldowns.q = Math.max(now, (killer.cooldowns.q || now) - 1500);
    }
    if (killer.classId === 'nightstalker' && (killer.talents['ns_exec_2'] || 0) > 0) {
      killer.cooldowns.q = Math.max(now, (killer.cooldowns.q || now) - 2000);
      addBuff(killer, 'night_stalking', 'Night Stalking', 'shadowstep', 3000, now);
      ctx.recalcPlayer(killer);
    }
    if (killer.computed.legendaries.includes('frostcrown') && (m.frozenUntil > now || m.chilledUntil > now)) {
      ctx.emitEvent(m.x, m.z, { type: 'skill_fx', x: m.x, z: m.z, skill: 'frost_nova', element: 'frost', value: 4.0 });
      for (const other of ctx.monsters.values()) {
        if (!other.dead && other.id !== m.id && dist(m.x, m.z, other.x, other.z) <= 4.0) {
          applyDamageToMonster(ctx, killer, other, Math.max(killer.computed.attackPower, killer.computed.spellPower) * 1.1, 'frost', false);
        }
      }
    }
  }

  // Credit XP, kills & loot to all contributing players + their nearby party members!
  const def = MONSTERS[m.archetype];
  const baseXp = Math.round(def.xpBase * (1 + (m.level - 1) * 0.22) * (m.isLeader ? 2.6 : m.isBoss ? 1.0 : 1.0));
  const beneficiaries = new Set<ServerPlayer>();
  for (const pid of m.damageByPlayer.keys()) {
    const p = ctx.players.get(pid);
    if (!p) continue;
    beneficiaries.add(p);
    if (p.partyId) {
      const party = ctx.parties.get(p.partyId);
      if (party) {
        for (const mid of party.memberIds) {
          const mp = ctx.players.get(mid);
          if (mp && !mp.dead && dist(mp.x, mp.z, m.x, m.z) <= 36) {
            beneficiaries.add(mp);
          }
        }
      }
    }
  }
  if (killer) beneficiaries.add(killer);

  const partySizeBonus = Math.min(0.6, Math.max(0, beneficiaries.size - 1) * 0.2);

  for (const p of beneficiaries) {
    p.kills++;
    if (m.isBoss) p.bossKills++;
    const earnedXp = Math.round(baseXp * (1 + partySizeBonus));
    grantXp(ctx, p, earnedXp);
    ctx.sendToPlayer(p, {
      type: 'kill_credit',
      monsterName: m.name,
      archetype: m.archetype,
      isLeader: m.isLeader,
      isBoss: m.isBoss,
      xp: earnedXp,
    });
  }

  // Spawn loot!
  spawnLootForKill(ctx, m, Array.from(beneficiaries));

  if (m.isBoss) {
    // Clean up any lingering Eclipse Pylons & tethers/beams on boss victory
    for (const [mid, other] of ctx.monsters) {
      if (other.archetype === 'eclipse_pylon') ctx.monsters.delete(mid);
    }
    for (const [hid, hz] of ctx.hazards) {
      if (hz.kind === 'pylon_tether' || hz.kind === 'eclipse_beam') ctx.hazards.delete(hid);
    }
    const names = Array.from(beneficiaries).map((b) => b.name).slice(0, 4).join(', ');
    ctx.broadcastAnnouncement(
      `Malakor, the Eclipse Sovereign has been vanquished by ${names || 'the heroes of Lanternhold'}!`,
      'gold'
    );
    ctx.onBossKilled();
  }
}

export function grantXp(ctx: CombatContext, p: ServerPlayer, amount: number): void {
  if (p.level >= MAX_LEVEL) return;
  p.xp += amount;
  let leveled = false;
  while (p.level < MAX_LEVEL && p.xp >= xpForLevel(p.level)) {
    p.xp -= xpForLevel(p.level);
    p.level++;
    p.statPoints += 2;
    p.talentPoints += 1;
    leveled = true;
  }
  if (leveled) {
    ctx.recalcPlayer(p);
    p.hp = p.computed.maxHp;
    p.res = p.computed.maxResource;
    p.gearVersion++;
    p.dirtySave = true;
    ctx.emitEvent(p.x, p.z, { type: 'level_up', x: p.x, z: p.z, entityId: p.id, value: p.level, text: `LEVEL ${p.level}!` });
    ctx.savePlayerNow(p);
  }
  p.privateDirty = true;
}

function spawnLootForKill(ctx: CombatContext, m: ServerMonster, players: ServerPlayer[]): void {
  const { now } = ctx;
  const anyShowcase = players.some((p) => p.isShowcase);
  const nonShowcase = players.filter((p) => !p.isShowcase);
  // Always prioritize real connected sockets over AI companions for loot ownership!
  const connectedRecs = (nonShowcase.length > 0 ? nonShowcase : players).filter((p) => p.ws !== null);
  const lootRecipients = connectedRecs.length > 0 ? connectedRecs : nonShowcase.length > 0 ? nonShowcase : players;
  const primary = lootRecipients[0];

  const dropSpot = (idx: number): { x: number; z: number } => {
    const a = idx * 1.4 + Math.random() * 0.9;
    const r = 0.8 + (idx % 3) * 0.65;
    const res = resolveObstacles(m.x + Math.cos(a) * r, m.z + Math.sin(a) * r, 0.4, false);
    return { x: res.x, z: res.z };
  };

  let dropIdx = 0;
  // Gold drop
  const goldAmt = Math.round((7 + m.level * 5) * (m.isBoss ? 14 : m.isLeader ? 3.5 : 1) * (0.8 + Math.random() * 0.4));
  const gPos = dropSpot(dropIdx++);
  const gId = ctx.nextId('lt');
  ctx.loots.set(gId, {
    id: gId,
    x: gPos.x,
    z: gPos.z,
    kind: 'gold',
    gold: goldAmt,
    ownerId: primary?.id,
    ownerUntil: now + 10000,
    createdAt: now,
    expiresAt: now + 75000,
    showcaseOnly: anyShowcase && nonShowcase.length === 0,
  });

  // Potion drop chance
  if (m.isBoss || m.isLeader || Math.random() < 0.24) {
    const pPos = dropSpot(dropIdx++);
    const pId = ctx.nextId('lt');
    ctx.loots.set(pId, {
      id: pId,
      x: pPos.x,
      z: pPos.z,
      kind: 'potion',
      potionKind: Math.random() < 0.65 ? 'hp' : 'mp',
      ownerId: primary?.id,
      ownerUntil: now + 10000,
      createdAt: now,
      expiresAt: now + 75000,
      showcaseOnly: anyShowcase && nonShowcase.length === 0,
    });
  }

  // Equipment item drops!
  if (m.isBoss) {
    // Instanced generous boss loot for each participating player!
    const capped = lootRecipients.slice(0, 6);
    for (const rec of capped) {
      const mf = rec.computed.magicFind + Math.min(0.45, (capped.length - 1) * 0.15);
      // 1 guaranteed Legendary + 1 Epic/Rare!
      const legItem = generateItem({
        itemLevel: Math.max(m.level, rec.level),
        rarity: 'legendary',
        classBias: rec.classId,
        magicFind: mf,
        specificLegendary: rec.isShowcase && rec.classId === 'ironbound' ? 'vesperbrand' : undefined,
      });
      const pos1 = dropSpot(dropIdx++);
      const id1 = ctx.nextId('lt');
      ctx.loots.set(id1, {
        id: id1,
        x: pos1.x,
        z: pos1.z,
        kind: 'item',
        item: legItem,
        ownerId: rec.id,
        ownerUntil: now + 25000,
        createdAt: now,
        expiresAt: now + 120000,
        showcaseOnly: rec.isShowcase,
      });
      ctx.emitEvent(pos1.x, pos1.z, { type: 'loot_drop', x: pos1.x, z: pos1.z, rarity: 'legendary', text: legItem.name });

      const bonusItem = generateItem({
        itemLevel: Math.max(m.level, rec.level),
        guaranteedMin: 'rare',
        bossBoost: 1.5,
        classBias: rec.classId,
        magicFind: mf,
      });
      const pos2 = dropSpot(dropIdx++);
      const id2 = ctx.nextId('lt');
      ctx.loots.set(id2, {
        id: id2,
        x: pos2.x,
        z: pos2.z,
        kind: 'item',
        item: bonusItem,
        ownerId: rec.id,
        ownerUntil: now + 20000,
        createdAt: now,
        expiresAt: now + 100000,
        showcaseOnly: rec.isShowcase,
      });
    }
    return;
  }

  if (m.isLeader) {
    const count = 2;
    for (let i = 0; i < count; i++) {
      const rec = lootRecipients[i % Math.max(1, lootRecipients.length)];
      const item = generateItem({
        itemLevel: m.level + 1,
        guaranteedMin: i === 0 ? 'rare' : 'magic',
        bossBoost: 0.9,
        classBias: rec?.classId,
        magicFind: (rec?.computed.magicFind ?? 0) + (lootRecipients.length > 1 ? 0.2 : 0),
        rarity: rec?.isShowcase && i === 0 ? 'legendary' : undefined,
        specificLegendary: rec?.isShowcase && i === 0 && rec.classId === 'ironbound' ? 'cindermaw' : undefined,
      });
      const pos = dropSpot(dropIdx++);
      const id = ctx.nextId('lt');
      ctx.loots.set(id, {
        id,
        x: pos.x,
        z: pos.z,
        kind: 'item',
        item,
        ownerId: rec?.id,
        ownerUntil: now + 15000,
        createdAt: now,
        expiresAt: now + 90000,
        showcaseOnly: anyShowcase && nonShowcase.length === 0,
      });
      ctx.emitEvent(pos.x, pos.z, { type: 'loot_drop', x: pos.x, z: pos.z, rarity: item.rarity, text: item.name });
    }
    return;
  }

  // Regular monster item drop (38% chance so players regularly see & test loot!)
  if (Math.random() < 0.38) {
    const item = generateItem({
      itemLevel: m.level,
      classBias: primary?.classId,
      magicFind: primary?.computed.magicFind ?? 0,
    });
    const pos = dropSpot(dropIdx++);
    const id = ctx.nextId('lt');
    ctx.loots.set(id, {
      id,
      x: pos.x,
      z: pos.z,
      kind: 'item',
      item,
      ownerId: primary?.id,
      ownerUntil: now + 12000,
      createdAt: now,
      expiresAt: now + 80000,
      showcaseOnly: anyShowcase && nonShowcase.length === 0,
    });
    if (item.rarity === 'rare' || item.rarity === 'epic' || item.rarity === 'legendary') {
      ctx.emitEvent(pos.x, pos.z, { type: 'loot_drop', x: pos.x, z: pos.z, rarity: item.rarity, text: item.name });
    }
  }
}

/**
 * Updates active channeled player skills (Whirlwind, Phantom Barrage, Aegis of Embers)
 */
export function tickPlayerChannels(ctx: CombatContext, p: ServerPlayer): void {
  const { now } = ctx;
  if (p.dead) return;

  // Whirlwind ticks
  if (p.whirlwindUntil > now && now >= p.whirlwindNextTick) {
    p.whirlwindNextTick = now + 290;
    p.anim = 4;
    p.animUntil = p.whirlwindUntil;
    const bonus = 1 + (p.talents['ib_exec_2'] || 0) * 0.25;
    const targets = getPlayerTargetsInArc(ctx, p, 3.6, 0, Math.PI, 12);
    ctx.emitEvent(p.x, p.z, { type: 'skill_fx', x: p.x, z: p.z, skill: 'whirlwind_tick', element: p.computed.element, entityId: p.id });
    for (const m of targets) {
      applyDamageToMonster(ctx, p, m, p.computed.attackPower * 0.68 * bonus, p.computed.element, false);
      if ((p.talents['ib_exec_2'] || 0) > 0) {
        m.burnUntil = Math.max(m.burnUntil, now + 3000);
        m.burnDps = Math.max(m.burnDps, p.computed.attackPower * 0.28);
        m.burnOwner = p.id;
      }
    }
    if (p.computed.legendaries.includes('cindermaw') && Math.random() < 0.45) {
      const a = Math.random() * Math.PI * 2;
      spawnPlayerProjectile(ctx, p, 'cinder_orb', Math.sin(a) * 15, Math.cos(a) * 15, 0.6, p.computed.attackPower * 0.65, 'fire', 1, 600, {
        explodeRadius: 2.2,
      });
    }
  }

  // Phantom Barrage ticks
  if (p.barrageUntil > now && now >= p.barrageNextTick) {
    p.barrageNextTick = now + 135;
    p.anim = 7;
    p.animUntil = p.barrageUntil;
    const rank = p.talents['ns_exec_3'] || 0;
    const a = p.dir + (Math.random() - 0.5) * 0.18;
    spawnPlayerProjectile(ctx, p, 'shadow_arrow', Math.sin(a) * 30, Math.cos(a) * 30, 0.5, p.computed.attackPower * (0.58 + rank * 0.18), 'shadow', 2 + rank, 600);
  }

  // Aegis of Embers burning pulses
  if (p.aegisUntil > now && now >= p.aegisNextPulse) {
    p.aegisNextPulse = now + 1400;
    ctx.emitEvent(p.x, p.z, { type: 'skill_fx', x: p.x, z: p.z, skill: 'aegis_pulse', element: 'fire', entityId: p.id });
    const targets = getPlayerTargetsInArc(ctx, p, 4.5, 0, Math.PI, 12);
    for (const m of targets) {
      applyDamageToMonster(ctx, p, m, p.computed.attackPower * 0.85, 'fire', false);
    }
  }
}

/**
 * Updates all projectiles, collision hits, explosions & fire pool spawns
 */
export function tickProjectiles(ctx: CombatContext): void {
  const { now, dt } = ctx;
  for (const [id, pr] of ctx.projectiles) {
    if (now >= pr.expiresAt) {
      ctx.projectiles.delete(id);
      continue;
    }
    const nx = pr.x + pr.vx * dt;
    const nz = pr.z + pr.vz * dt;
    const ray = raycastClear(pr.x, pr.z, nx, nz, true);
    if (!ray.clear) {
      if (pr.explodeRadius) explodeProjectile(ctx, pr);
      ctx.projectiles.delete(id);
      continue;
    }
    pr.x = nx;
    pr.z = nz;

    if (pr.fromPlayer) {
      const owner = ctx.players.get(pr.ownerId) ?? null;
      let consumed = false;
      for (const m of ctx.monsters.values()) {
        if (m.dead || pr.hitIds.has(m.id)) continue;
        if (owner && isInsideTown(owner.x, owner.z) && m.archetype !== 'training_dummy') continue;
        const rSum = pr.radius + m.radius;
        if (dist2(pr.x, pr.z, m.x, m.z) <= rSum * rSum) {
          pr.hitIds.add(m.id);
          if (pr.explodeRadius) {
            explodeProjectile(ctx, pr);
            consumed = true;
            break;
          } else {
            applyDamageToMonster(ctx, owner, m, pr.damage, pr.element, !!pr.guaranteedCrit, pr.critChance);
            if (pr.poisonDps && owner) {
              m.poisonUntil = Math.max(m.poisonUntil, now + 4000);
              m.poisonDps = Math.max(m.poisonDps, pr.poisonDps);
              m.poisonOwner = owner.id;
            }
            pr.pierce--;
            if (pr.pierce <= 0) {
              consumed = true;
              break;
            }
          }
        }
      }
      if (consumed) ctx.projectiles.delete(id);
    } else {
      // Monster projectile hits players
      const srcM = ctx.monsters.get(pr.ownerId);
      let consumed = false;
      for (const p of ctx.players.values()) {
        if (p.dead || isInsideTown(p.x, p.z) || pr.hitIds.has(p.id)) continue;
        const rSum = pr.radius + 0.65;
        if (dist2(pr.x, pr.z, p.x, p.z) <= rSum * rSum) {
          pr.hitIds.add(p.id);
          applyDamageToPlayer(ctx, p, pr.damage, pr.element, srcM);
          consumed = true;
          break;
        }
      }
      if (consumed) ctx.projectiles.delete(id);
    }
  }
}

function explodeProjectile(ctx: CombatContext, pr: ServerProjectile): void {
  const { now } = ctx;
  const owner = pr.fromPlayer ? ctx.players.get(pr.ownerId) ?? null : null;
  const rad = pr.explodeRadius || 2.5;
  ctx.emitEvent(pr.x, pr.z, {
    type: 'skill_fx',
    x: pr.x,
    z: pr.z,
    skill: pr.element === 'fire' ? 'fire_explosion' : 'arcane_splash',
    element: pr.element,
    value: rad,
  });
  if (pr.fromPlayer) {
    for (const m of ctx.monsters.values()) {
      if (m.dead) continue;
      if (owner && isInsideTown(owner.x, owner.z) && m.archetype !== 'training_dummy') continue;
      if (dist(pr.x, pr.z, m.x, m.z) <= rad + m.radius) {
        applyDamageToMonster(ctx, owner, m, pr.damage, pr.element, !!pr.guaranteedCrit, pr.critChance);
      }
    }
    if (pr.leavesFirePool && owner) {
      const vRank = owner.talents['aw_pyro_2'] || 0;
      const hid = ctx.nextId('hz');
      ctx.hazards.set(hid, {
        id: hid,
        kind: 'fire_pool',
        ownerId: owner.id,
        fromPlayer: true,
        x: pr.x,
        z: pr.z,
        radius: 3.1 * (1 + vRank * 0.4),
        angle: 0,
        createdAt: now,
        expiresAt: now + 4000,
        nextTickAt: now + 350,
        tickIntervalMs: 650,
        damage: owner.computed.spellPower * 0.42 * (1 + vRank * 0.35),
        element: 'fire',
        triggered: false,
      });
    }
  }
}

/**
 * Updates persistent AoE zones, banners, singularities, boss telegraphs & beams
 */
export function tickHazards(ctx: CombatContext): void {
  const { now, dt } = ctx;
  for (const [id, hz] of ctx.hazards) {
    if (now >= hz.expiresAt) {
      // Trigger delayed telegraphs right as they complete!
      if (!hz.triggered && (hz.kind === 'telegraph_circle' || hz.kind === 'telegraph_line' || hz.kind === 'telegraph_cone')) {
        triggerTelegraph(ctx, hz);
      }
      ctx.hazards.delete(id);
      continue;
    }

    if (hz.kind === 'eclipse_beam' || hz.kind === 'arcane_orb') {
      hz.angle += (hz.kind === 'eclipse_beam' ? 0.58 : 1.15) * dt;
      if (now >= hz.nextTickAt) {
        hz.nextTickAt = now + hz.tickIntervalMs;
        const beamLen = hz.radius;
        const bx = Math.sin(hz.angle);
        const bz = Math.cos(hz.angle);
        for (const p of ctx.players.values()) {
          if (p.dead || isInsideTown(p.x, p.z)) continue;
          const px = p.x - hz.x;
          const pz = p.z - hz.z;
          const proj = px * bx + pz * bz;
          if (proj >= 0.5 && proj <= beamLen) {
            const perp = Math.abs(px * -bz + pz * bx);
            if (perp <= 1.25) {
              applyDamageToPlayer(ctx, p, hz.damage, hz.element);
            }
          }
        }
      }
      continue;
    }

    if (hz.kind === 'war_banner' && now >= hz.nextTickAt) {
      hz.nextTickAt = now + hz.tickIntervalMs;
      const rallyRank = Number(hz.extra?.rallyRank || 0);
      for (const p of ctx.players.values()) {
        if (p.dead) continue;
        const ally = p.id === hz.ownerId || (hz.partyId && p.partyId === hz.partyId);
        if (ally && dist(hz.x, hz.z, p.x, p.z) <= hz.radius) {
          addBuff(p, 'war_banner', "Warlord's Banner", 'banner', 1600, now);
          const healAmt = Math.round(p.computed.maxHp * (rallyRank > 0 ? 0.045 : 0.02));
          p.hp = Math.min(p.computed.maxHp, p.hp + healAmt);
          ctx.recalcPlayer(p);
        }
      }
      continue;
    }

    if (hz.kind === 'singularity') {
      // Smooth continuous pull on nearby monsters
      for (const m of ctx.monsters.values()) {
        if (m.dead || m.isBoss || m.archetype === 'training_dummy' || m.archetype === 'eclipse_pylon') continue;
        const d = dist(hz.x, hz.z, m.x, m.z);
        if (d > 0.6 && d <= hz.radius) {
          const pullStep = stepMovement(m.x, m.z, hz.x - m.x, hz.z - m.z, 4.4, dt, m.radius, false);
          m.x = pullStep.x;
          m.z = pullStep.z;
        }
      }
      if (now >= hz.nextTickAt) {
        hz.nextTickAt = now + hz.tickIntervalMs;
        const owner = ctx.players.get(hz.ownerId) ?? null;
        for (const m of ctx.monsters.values()) {
          if (m.dead) continue;
          if (dist(hz.x, hz.z, m.x, m.z) <= hz.radius + m.radius) {
            applyDamageToMonster(ctx, owner, m, hz.damage, 'shadow', false);
            if (hz.extra?.chills) m.chilledUntil = Math.max(m.chilledUntil, now + 2000);
          }
        }
      }
      continue;
    }

    if ((hz.kind === 'fire_pool' || hz.kind === 'poison_cloud') && now >= hz.nextTickAt) {
      hz.nextTickAt = now + hz.tickIntervalMs;
      if (hz.fromPlayer) {
        const owner = ctx.players.get(hz.ownerId) ?? null;
        for (const m of ctx.monsters.values()) {
          if (m.dead) continue;
          if (dist(hz.x, hz.z, m.x, m.z) <= hz.radius + m.radius) {
            applyDamageToMonster(ctx, owner, m, hz.damage, hz.element, false);
            if (hz.kind === 'poison_cloud') {
              m.chilledUntil = Math.max(m.chilledUntil, now + 1200);
              m.poisonUntil = Math.max(m.poisonUntil, now + 2600);
              m.poisonDps = Math.max(m.poisonDps, hz.damage * 0.65);
              m.poisonOwner = hz.ownerId;
            }
          }
        }
      } else {
        for (const p of ctx.players.values()) {
          if (p.dead || isInsideTown(p.x, p.z)) continue;
          if (dist(hz.x, hz.z, p.x, p.z) <= hz.radius) {
            applyDamageToPlayer(ctx, p, hz.damage, hz.element);
          }
        }
      }
    }
  }
}

function triggerTelegraph(ctx: CombatContext, hz: ServerHazard): void {
  hz.triggered = true;
  const srcM = ctx.monsters.get(hz.ownerId);
  // If caster died before finishing non-death telegraph (except bloater/molten death bursts)
  if (srcM && srcM.dead && hz.label !== 'Plague Burst!' && hz.label !== 'Molten Burst!') return;

  ctx.emitEvent(hz.x, hz.z, {
    type: 'skill_fx',
    x: hz.x,
    z: hz.z,
    tx: hz.tx,
    tz: hz.tz,
    skill: hz.kind === 'telegraph_line' ? 'dash_slash' : 'telegraph_boom',
    element: hz.element,
    value: hz.radius,
  });

  if (hz.extra?.cataclysm) {
    // Malakor Cataclysm Nova: hits everyone in arena NOT standing on a golden safe_rune!
    const safeRunes: ServerHazard[] = [];
    for (const other of ctx.hazards.values()) {
      if (other.kind === 'safe_rune') safeRunes.push(other);
    }
    for (const p of ctx.players.values()) {
      if (p.dead || isInsideTown(p.x, p.z)) continue;
      if (dist(BOSS_CENTER.x, BOSS_CENTER.z, p.x, p.z) <= BOSS_ARENA_RADIUS + 2) {
        const isSafe = safeRunes.some((sr) => dist(sr.x, sr.z, p.x, p.z) <= sr.radius + 0.4);
        if (!isSafe) {
          applyDamageToPlayer(ctx, p, hz.damage, 'shadow', srcM);
        }
      }
    }
    return;
  }

  if (hz.kind === 'telegraph_circle') {
    if (hz.extra?.leapBoss && srcM && !srcM.dead) {
      const safe = resolveObstacles(hz.x, hz.z, srcM.radius, false);
      srcM.x = safe.x;
      srcM.z = safe.z;
    }
    for (const p of ctx.players.values()) {
      if (p.dead || isInsideTown(p.x, p.z)) continue;
      if (dist(hz.x, hz.z, p.x, p.z) <= hz.radius + 0.5) {
        applyDamageToPlayer(ctx, p, hz.damage, hz.element, srcM);
      }
    }
  } else if (hz.kind === 'telegraph_cone') {
    for (const p of ctx.players.values()) {
      if (p.dead || isInsideTown(p.x, p.z)) continue;
      const d = dist(hz.x, hz.z, p.x, p.z);
      if (d <= hz.radius + 0.6) {
        const a = Math.atan2(p.x - hz.x, p.z - hz.z);
        if (Math.abs(angleDiff(hz.angle, a)) <= 0.95) {
          applyDamageToPlayer(ctx, p, hz.damage, hz.element, srcM);
        }
      }
    }
  } else if (hz.kind === 'telegraph_line' && hz.tx !== undefined && hz.tz !== undefined) {
    // Cinderblade / Boss shadow-dash along line
    if (hz.extra?.moveCaster && srcM && !srcM.dead) {
      const safe = resolveObstacles(hz.tx, hz.tz, srcM.radius, false);
      srcM.x = safe.x;
      srcM.z = safe.z;
    }
    const lx = hz.tx - hz.x;
    const lz = hz.tz - hz.z;
    const len = Math.hypot(lx, lz) || 1;
    const ux = lx / len;
    const uz = lz / len;
    for (const p of ctx.players.values()) {
      if (p.dead || isInsideTown(p.x, p.z)) continue;
      const px = p.x - hz.x;
      const pz = p.z - hz.z;
      const proj = clamp(px * ux + pz * uz, 0, len);
      const perp = Math.hypot(px - ux * proj, pz - uz * proj);
      if (perp <= hz.radius + 0.65) {
        applyDamageToPlayer(ctx, p, hz.damage, hz.element, srcM);
      }
    }
  }
}

/**
 * Updates all monster tactical AI, DoTs, Pack Leader Affixes & Malakor 3-Phase Boss AI
 */
export function tickMonsters(ctx: CombatContext): void {
  const { now, dt } = ctx;
  for (const m of ctx.monsters.values()) {
    if (m.dead) continue;
    if (m.archetype === 'training_dummy' || m.archetype === 'eclipse_pylon') continue;

    // Damage over time ticks (Burn / Poison)
    if (now >= m.nextDotTick) {
      m.nextDotTick = now + 700;
      if (m.burnUntil > now && m.burnDps > 0) {
        const owner = m.burnOwner ? ctx.players.get(m.burnOwner) ?? null : null;
        applyDamageToMonster(ctx, owner, m, m.burnDps * 0.7, 'fire', false);
        if (m.dead) continue;
      }
      if (m.poisonUntil > now && m.poisonDps > 0) {
        const owner = m.poisonOwner ? ctx.players.get(m.poisonOwner) ?? null : null;
        applyDamageToMonster(ctx, owner, m, m.poisonDps * 0.7, 'venom', false);
        if (m.dead) continue;
      }
    }

    // Hard CC check (Frozen or Stunned)
    if (m.frozenUntil > now || m.stunnedUntil > now) {
      m.anim = 0;
      continue;
    }

    if (m.isBoss) {
      tickBossMalakor(ctx, m);
      continue;
    }

    const def = MONSTERS[m.archetype];
    const isBerserk = m.affixes.includes('berserker') && m.hp < m.maxHp * 0.45;
    const speedMult =
      (m.chilledUntil > now ? 0.55 : 1.0) *
      (m.affixes.includes('swift') ? 1.32 : 1.0) *
      (isBerserk ? 1.25 : 1.0);
    const dmgMult = isBerserk ? 1.35 : 1.0;

    // Leash check: if too far from home or hitting sanctuary ward, return home!
    if (dist(m.x, m.z, m.homeX, m.homeZ) > 25 || m.z > 44.5) {
      if (m.z > 44.5) {
        ctx.emitEvent(m.x, 45.2, { type: 'ward_flash', x: m.x, z: 45.2, element: 'fire' });
      }
      m.targetId = null;
      m.leashUntil = now + 2600;
    }
    if (m.leashUntil > now) {
      const dHome = dist(m.x, m.z, m.homeX, m.homeZ);
      if (dHome > 1.5) {
        const st = stepMovement(m.x, m.z, m.homeX - m.x, m.homeZ - m.z, m.moveSpeed * 1.35, dt, m.radius, false);
        m.x = st.x;
        m.z = st.z;
        m.dir = Math.atan2(m.homeX - m.x, m.homeZ - m.z);
        m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.1 * dt);
        m.anim = 1;
      } else {
        m.leashUntil = 0;
        m.anim = 0;
      }
      continue;
    }

    // Target acquisition
    let target = m.targetId ? ctx.players.get(m.targetId) ?? null : null;
    if (
      !target ||
      target.dead ||
      isInsideTown(target.x, target.z) ||
      target.buffs.some((b) => b.id === 'shadow_cloak' && b.expiresAt > now) ||
      dist(m.x, m.z, target.x, target.z) > def.aggroRange + 7
    ) {
      target = findNearestTargetPlayer(ctx, m.x, m.z, def.aggroRange);
      m.targetId = target?.id ?? null;
    }

    if (!target) {
      // Gentle idle patrol near camp
      const dHome = dist(m.x, m.z, m.homeX, m.homeZ);
      if (dHome > 5) {
        const st = stepMovement(m.x, m.z, m.homeX - m.x, m.homeZ - m.z, m.moveSpeed * 0.5, dt, m.radius, false);
        m.x = st.x;
        m.z = st.z;
        m.dir = Math.atan2(m.homeX - m.x, m.homeZ - m.z);
        m.anim = 1;
      } else {
        m.anim = 0;
      }
      continue;
    }

    const dTarget = dist(m.x, m.z, target.x, target.z);
    const toAngle = Math.atan2(target.x - m.x, target.z - m.z);
    m.dir = toAngle;

    // Pack Leader special affixes
    if (m.isLeader && now >= m.specialCdAt) {
      if (m.affixes.includes('arcane')) {
        m.specialCdAt = now + 7500;
        const hid = ctx.nextId('hz');
        ctx.hazards.set(hid, {
          id: hid,
          kind: 'arcane_orb',
          ownerId: m.id,
          fromPlayer: false,
          x: m.x,
          z: m.z,
          radius: 6.2,
          angle: Math.random() * Math.PI * 2,
          createdAt: now,
          expiresAt: now + 5000,
          nextTickAt: now + 600,
          tickIntervalMs: 380,
          damage: m.damage * 0.65,
          element: 'shadow',
          triggered: false,
        });
      } else if (m.affixes.includes('shielding')) {
        m.specialCdAt = now + 8500;
        m.immuneUntil = now + 1800;
      }
    }

    // Archetype-specific tactical behaviors!
    if (m.archetype === 'bone_archer') {
      if (dTarget < 5.2) {
        // Kites backward!
        const st = stepMovement(m.x, m.z, m.x - target.x, m.z - target.z, m.moveSpeed * speedMult, dt, m.radius, false);
        m.x = st.x;
        m.z = st.z;
        m.anim = 1;
      } else if (dTarget > def.attackRange) {
        const st = stepMovement(m.x, m.z, target.x - m.x, target.z - m.z, m.moveSpeed * speedMult, dt, m.radius, false);
        m.x = st.x;
        m.z = st.z;
        m.anim = 1;
      }
      if (dTarget <= def.attackRange + 1 && now >= m.nextAttackAt) {
        m.nextAttackAt = now + def.attackCooldownMs;
        m.anim = 2;
        m.animUntil = now + 350;
        spawnMonsterProjectile(ctx, m, 'bone_arrow', Math.sin(toAngle) * 16, Math.cos(toAngle) * 16, 0.42, m.damage * dmgMult, 'frost', 1100);
      }
      continue;
    }

    if (m.archetype === 'necrolyte') {
      // Heal/buff injured nearby allies or summon a thrall!
      if (now >= m.specialCdAt) {
        const wounded = findWoundedAllyMonster(ctx, m, 11);
        if (wounded) {
          m.specialCdAt = now + 4500;
          const heal = Math.round(wounded.maxHp * 0.22);
          wounded.hp = Math.min(wounded.maxHp, wounded.hp + heal);
          ctx.emitEvent(wounded.x, wounded.z, { type: 'heal', x: wounded.x, z: wounded.z, value: heal, entityId: wounded.id });
          ctx.emitEvent(m.x, m.z, { type: 'skill_fx', x: m.x, z: m.z, tx: wounded.x, tz: wounded.z, skill: 'necro_heal', element: 'shadow' });
        } else if (countSummonsFor(ctx, m.id) < 2) {
          m.specialCdAt = now + 8500;
          const sp = resolveObstacles(m.x + (Math.random() - 0.5) * 3, m.z + (Math.random() - 0.5) * 3, 0.65, false);
          ctx.spawnMonster(m.campId, 'thrall', sp.x, sp.z, Math.max(1, m.level - 1), false, m.id);
          ctx.emitEvent(sp.x, sp.z, { type: 'skill_fx', x: sp.x, z: sp.z, skill: 'summon', element: 'shadow' });
        }
      }
      if (dTarget < 6.0) {
        const st = stepMovement(m.x, m.z, m.x - target.x, m.z - target.z, m.moveSpeed * speedMult, dt, m.radius, false);
        m.x = st.x;
        m.z = st.z;
        m.anim = 1;
      } else if (dTarget > def.attackRange) {
        const st = stepMovement(m.x, m.z, target.x - m.x, target.z - m.z, m.moveSpeed * speedMult, dt, m.radius, false);
        m.x = st.x;
        m.z = st.z;
        m.anim = 1;
      }
      if (dTarget <= def.attackRange && now >= m.nextAttackAt) {
        m.nextAttackAt = now + def.attackCooldownMs;
        m.anim = 2;
        m.animUntil = now + 350;
        spawnMonsterProjectile(ctx, m, 'shadow_bolt', Math.sin(toAngle) * 14, Math.cos(toAngle) * 14, 0.5, m.damage * dmgMult, 'shadow', 1200);
      }
      continue;
    }

    if (m.archetype === 'hollow_wraith') {
      // Periodically phase-blinks around player!
      if (now >= m.specialCdAt && dTarget < 12) {
        m.specialCdAt = now + 5200;
        const side = toAngle + (Math.random() < 0.5 ? 1.5 : -1.5);
        const dest = resolveObstacles(target.x + Math.sin(side) * 6.5, target.z + Math.cos(side) * 6.5, m.radius, false);
        ctx.emitEvent(m.x, m.z, { type: 'skill_fx', x: m.x, z: m.z, tx: dest.x, tz: dest.z, skill: 'phase_blink', element: 'shadow' });
        m.x = dest.x;
        m.z = dest.z;
      }
      if (dTarget > 8.5) {
        const st = stepMovement(m.x, m.z, target.x - m.x, target.z - m.z, m.moveSpeed * speedMult, dt, m.radius, false);
        m.x = st.x;
        m.z = st.z;
        m.anim = 1;
      }
      if (dTarget <= def.attackRange && now >= m.nextAttackAt) {
        m.nextAttackAt = now + def.attackCooldownMs;
        m.anim = 2;
        m.animUntil = now + 350;
        spawnMonsterProjectile(ctx, m, 'wraith_orb', Math.sin(toAngle) * 13.5, Math.cos(toAngle) * 13.5, 0.55, m.damage * dmgMult, 'shadow', 1300);
      }
      continue;
    }

    if (m.archetype === 'pyre_acolyte') {
      if (dTarget > 10.5) {
        const st = stepMovement(m.x, m.z, target.x - m.x, target.z - m.z, m.moveSpeed * speedMult, dt, m.radius, false);
        m.x = st.x;
        m.z = st.z;
        m.anim = 1;
      }
      if (dTarget <= def.attackRange && now >= m.nextAttackAt) {
        m.nextAttackAt = now + def.attackCooldownMs;
        m.anim = 3;
        m.animUntil = now + 800;
        // Call down delayed telegraphed volcanic meteor ring!
        const hid = ctx.nextId('hz');
        ctx.hazards.set(hid, {
          id: hid,
          kind: 'telegraph_circle',
          ownerId: m.id,
          fromPlayer: false,
          x: target.x,
          z: target.z,
          radius: 3.1,
          angle: 0,
          createdAt: now,
          expiresAt: now + 1050,
          nextTickAt: now + 1050,
          tickIntervalMs: 9999,
          damage: m.damage * 1.4 * dmgMult,
          element: 'fire',
          triggered: false,
        });
      }
      continue;
    }

    if (m.archetype === 'gravewarden') {
      // Periodically raises directional tower shield!
      if (now >= m.specialCdAt && dTarget < 7.5) {
        m.specialCdAt = now + 6800;
        m.shieldUpUntil = now + 2800;
      }
      if (m.shieldUpUntil > now) m.anim = 5;
    }

    if (m.archetype === 'cinderblade' && dTarget > 3.5 && dTarget < 9.5 && now >= m.specialCdAt) {
      // Telegraphed fire dash slash!
      m.specialCdAt = now + 4800;
      m.nextAttackAt = now + 950;
      m.anim = 3;
      m.animUntil = now + 720;
      const dx = target.x - m.x;
      const dz = target.z - m.z;
      const len = Math.hypot(dx, dz) || 1;
      const tx = m.x + (dx / len) * Math.min(9.5, len + 2.2);
      const tz = m.z + (dz / len) * Math.min(9.5, len + 2.2);
      const hid = ctx.nextId('hz');
      ctx.hazards.set(hid, {
        id: hid,
        kind: 'telegraph_line',
        ownerId: m.id,
        fromPlayer: false,
        x: m.x,
        z: m.z,
        tx,
        tz,
        radius: 1.35,
        angle: toAngle,
        createdAt: now,
        expiresAt: now + 720,
        nextTickAt: now + 720,
        tickIntervalMs: 9999,
        damage: m.damage * 1.45 * dmgMult,
        element: 'fire',
        triggered: false,
        extra: { moveCaster: true },
      });
      continue;
    }

    if (m.archetype === 'obsidian_colossus' && dTarget < 10.5 && now >= m.specialCdAt) {
      // 3-way molten shockwave!
      m.specialCdAt = now + 5200;
      m.anim = 3;
      m.animUntil = now + 500;
      for (const off of [-0.36, 0, 0.36]) {
        const a = toAngle + off;
        spawnMonsterProjectile(ctx, m, 'magma_wave', Math.sin(a) * 12.5, Math.cos(a) * 12.5, 0.85, m.damage * 1.15 * dmgMult, 'fire', 1100);
      }
      continue;
    }

    // Standard melee approach & attack (with Barrow Brute heavy slam telegraph!)
    if (dTarget > def.attackRange + 0.35) {
      const st = stepMovement(m.x, m.z, target.x - m.x, target.z - m.z, m.moveSpeed * speedMult, dt, m.radius, false);
      m.x = st.x;
      m.z = st.z;
      if (m.shieldUpUntil <= now) m.anim = 1;
    } else if (now >= m.nextAttackAt) {
      m.nextAttackAt = now + (m.affixes.includes('swift') ? def.attackCooldownMs * 0.78 : def.attackCooldownMs);
      if (m.archetype === 'barrow_brute') {
        m.anim = 3;
        m.animUntil = now + 820;
        const hid = ctx.nextId('hz');
        ctx.hazards.set(hid, {
          id: hid,
          kind: 'telegraph_circle',
          ownerId: m.id,
          fromPlayer: false,
          x: m.x + Math.sin(toAngle) * 1.8,
          z: m.z + Math.cos(toAngle) * 1.8,
          radius: 3.0,
          angle: 0,
          createdAt: now,
          expiresAt: now + 820,
          nextTickAt: now + 820,
          tickIntervalMs: 9999,
          damage: m.damage * 1.55 * dmgMult,
          element: 'physical',
          triggered: false,
        });
      } else {
        m.anim = 2;
        m.animUntil = now + 380;
        applyDamageToPlayer(ctx, target, m.damage * dmgMult, def.element, m);
      }
    } else if (now > m.animUntil && m.shieldUpUntil <= now) {
      m.anim = 0;
    }
  }
}

/**
 * MALAKOR, THE ECLIPSE SOVEREIGN — 3-Phase World Boss Encounter
 */
function tickBossMalakor(ctx: CombatContext, boss: ServerMonster): void {
  const { now, dt } = ctx;
  const engagedPlayers: ServerPlayer[] = [];
  for (const p of ctx.players.values()) {
    if (!p.dead && dist(BOSS_CENTER.x, BOSS_CENTER.z, p.x, p.z) <= BOSS_ARENA_RADIUS + 4) {
      engagedPlayers.push(p);
    }
  }

  if (engagedPlayers.length === 0) {
    // Reset smoothly to dais center when arena is empty
    const dCenter = dist(boss.x, boss.z, BOSS_CENTER.x, BOSS_CENTER.z);
    if (dCenter > 1.2) {
      const st = stepMovement(boss.x, boss.z, BOSS_CENTER.x - boss.x, BOSS_CENTER.z - boss.z, 5.5, dt, boss.radius, false);
      boss.x = st.x;
      boss.z = st.z;
      boss.anim = 1;
    } else {
      boss.anim = 0;
    }
    if (boss.hp < boss.maxHp) {
      boss.hp = Math.min(boss.maxHp, boss.hp + boss.maxHp * 0.08 * dt);
      if (boss.hp >= boss.maxHp) {
        boss.bossPhase = 1;
        boss.bossPhase2Triggered = false;
        boss.bossPhase3Triggered = false;
        boss.immuneUntil = 0;
      }
    }
    return;
  }

  // Smooth player-count HP scaling (only scales upward when new raiders enter, preserving HP ratio!)
  const desiredMaxHp = Math.round(boss.baseMaxHp * (1 + Math.max(0, engagedPlayers.length - 1) * 0.32));
  if (desiredMaxHp > boss.maxHp) {
    const ratio = boss.hp / boss.maxHp;
    boss.maxHp = desiredMaxHp;
    boss.hp = Math.round(desiredMaxHp * ratio);
  }

  const hpRatio = boss.hp / boss.maxHp;

  // Phase 2 transition at 65% HP: The Shattered Eclipse (3 Pylons + Rotating Eclipse Beams + Shield)
  if (!boss.bossPhase2Triggered && hpRatio <= 0.65) {
    boss.bossPhase2Triggered = true;
    boss.bossPhase = 2;
    boss.immuneUntil = now + 10500;
    boss.bossPylonIds = [];
    boss.x = BOSS_CENTER.x;
    boss.z = BOSS_CENTER.z;
    ctx.emitEvent(boss.x, boss.z, {
      type: 'boss_phase',
      x: boss.x,
      z: boss.z,
      phase: 2,
      text: 'PHASE II: SHATTER THE ECLIPSE PYLONS!',
      entityId: boss.id,
    });
    ctx.broadcastAnnouncement('Malakor invokes the Shattered Eclipse! Destroy the 3 Eclipse Pylons!', 'crimson');

    for (const py of BOSS_PYLONS) {
      const pylon = ctx.spawnMonster('boss_sanctum', 'eclipse_pylon', py.x, py.z, boss.level, false, boss.id);
      boss.bossPylonIds.push(pylon.id);
      // Visual conduit tether hazard
      const tid = ctx.nextId('hz');
      ctx.hazards.set(tid, {
        id: tid,
        kind: 'pylon_tether',
        ownerId: pylon.id,
        fromPlayer: false,
        x: py.x,
        z: py.z,
        tx: boss.x,
        tz: boss.z,
        radius: 0.5,
        angle: 0,
        createdAt: now,
        expiresAt: now + 13500,
        nextTickAt: now + 99999,
        tickIntervalMs: 99999,
        damage: 0,
        element: 'shadow',
        triggered: false,
      });
    }
    // 2 Rotating Eclipse Beams!
    for (let i = 0; i < 2; i++) {
      const bid = ctx.nextId('hz');
      ctx.hazards.set(bid, {
        id: bid,
        kind: 'eclipse_beam',
        ownerId: boss.id,
        fromPlayer: false,
        x: boss.x,
        z: boss.z,
        radius: 17.5,
        angle: i * Math.PI,
        createdAt: now,
        expiresAt: now + 11500,
        nextTickAt: now + 900,
        tickIntervalMs: 360,
        damage: boss.damage * 0.72,
        element: 'shadow',
        triggered: false,
      });
    }
    // Summon 2 Cinderblade zealots
    ctx.spawnMonster('boss_sanctum', 'cinderblade', BOSS_CENTER.x - 9, BOSS_CENTER.z + 6, boss.level - 1, false, boss.id);
    ctx.spawnMonster('boss_sanctum', 'hollow_wraith', BOSS_CENTER.x + 9, BOSS_CENTER.z + 6, boss.level - 1, false, boss.id);
    boss.bossNextBigAt = now + 4500;
    return;
  }

  // Phase 3 transition at 30% HP: Apocalypse of Ash
  if (!boss.bossPhase3Triggered && hpRatio <= 0.3) {
    boss.bossPhase3Triggered = true;
    boss.bossPhase = 3;
    boss.immuneUntil = 0;
    boss.bossEnraged = true;
    ctx.emitEvent(boss.x, boss.z, {
      type: 'boss_phase',
      x: boss.x,
      z: boss.z,
      phase: 3,
      text: 'PHASE III: APOCALYPSE OF ASH!',
      entityId: boss.id,
    });
    ctx.broadcastAnnouncement('Malakor unfurls his Eclipse Wings! Stand in Golden Runes during Cataclysm!', 'crimson');
    boss.bossNextBigAt = now + 2200;
  }

  // While channeling pylon immunity in center
  if (boss.immuneUntil > now) {
    boss.anim = 3;
    return;
  }

  // Pick nearest engaged player
  let target = engagedPlayers[0];
  let bestD = dist(boss.x, boss.z, target.x, target.z);
  for (const p of engagedPlayers) {
    const d = dist(boss.x, boss.z, p.x, p.z);
    if (d < bestD) {
      bestD = d;
      target = p;
    }
  }
  const toAngle = Math.atan2(target.x - boss.x, target.z - boss.z);
  boss.dir = toAngle;

  // Boss signature abilities per phase
  if (now >= boss.bossNextBigAt) {
    const roll = Math.random();
    if (boss.bossPhase === 3 && roll < 0.42) {
      // Cataclysm Nova with 2 Golden Safe Runes!
      boss.bossNextBigAt = now + 9500;
      boss.anim = 3;
      boss.animUntil = now + 2500;
      for (let i = 0; i < 2; i++) {
        const a = Math.random() * Math.PI * 2 + i * Math.PI;
        const rx = BOSS_CENTER.x + Math.cos(a) * 9.5;
        const rz = BOSS_CENTER.z + Math.sin(a) * 9.5;
        const sid = ctx.nextId('hz');
        ctx.hazards.set(sid, {
          id: sid,
          kind: 'safe_rune',
          ownerId: boss.id,
          fromPlayer: false,
          x: rx,
          z: rz,
          radius: 3.4,
          angle: 0,
          createdAt: now,
          expiresAt: now + 2700,
          nextTickAt: now + 99999,
          tickIntervalMs: 99999,
          damage: 0,
          element: 'fire',
          triggered: false,
          label: 'SAFE RUNE',
        });
      }
      const cid = ctx.nextId('hz');
      ctx.hazards.set(cid, {
        id: cid,
        kind: 'telegraph_circle',
        ownerId: boss.id,
        fromPlayer: false,
        x: BOSS_CENTER.x,
        z: BOSS_CENTER.z,
        radius: 19.5,
        angle: 0,
        createdAt: now,
        expiresAt: now + 2450,
        nextTickAt: now + 2450,
        tickIntervalMs: 9999,
        damage: boss.damage * 2.2,
        element: 'shadow',
        triggered: false,
        label: 'CATACLYSM NOVA!',
        extra: { cataclysm: true },
      });
    } else if (roll < 0.5) {
      // Eclipse Leap Slam onto target!
      boss.bossNextBigAt = now + (boss.bossPhase === 3 ? 4500 : 6200);
      boss.anim = 3;
      boss.animUntil = now + 1100;
      const hid = ctx.nextId('hz');
      ctx.hazards.set(hid, {
        id: hid,
        kind: 'telegraph_circle',
        ownerId: boss.id,
        fromPlayer: false,
        x: target.x,
        z: target.z,
        radius: 5.0,
        angle: 0,
        createdAt: now,
        expiresAt: now + 1150,
        nextTickAt: now + 1150,
        tickIntervalMs: 9999,
        damage: boss.damage * 1.55,
        element: 'fire',
        triggered: false,
        extra: { leapBoss: true },
      });
    } else {
      // 5-way Cinder Wave fan!
      boss.bossNextBigAt = now + (boss.bossPhase === 3 ? 4200 : 5600);
      boss.anim = 2;
      boss.animUntil = now + 500;
      for (const off of [-0.6, -0.3, 0, 0.3, 0.6]) {
        const a = toAngle + off;
        spawnMonsterProjectile(ctx, boss, 'eclipse_wave', Math.sin(a) * 14.5, Math.cos(a) * 14.5, 0.85, boss.damage * 1.05, 'fire', 1400);
      }
      // In Phase 2/3 also drop Meteor rings on random players
      if (boss.bossPhase >= 2) {
        for (const p of engagedPlayers.slice(0, 3)) {
          const mid = ctx.nextId('hz');
          ctx.hazards.set(mid, {
            id: mid,
            kind: 'telegraph_circle',
            ownerId: boss.id,
            fromPlayer: false,
            x: p.x,
            z: p.z,
            radius: 3.1,
            angle: 0,
            createdAt: now,
            expiresAt: now + 1100,
            nextTickAt: now + 1100,
            tickIntervalMs: 9999,
            damage: boss.damage * 1.25,
            element: 'fire',
            triggered: false,
          });
        }
      }
    }
    return;
  }

  // Approach & heavy telegraphed frontal Eclipse Cleave
  if (bestD > 4.2) {
    const speed = boss.moveSpeed * (boss.bossPhase === 3 ? 1.22 : 1.0);
    const st = stepMovement(boss.x, boss.z, target.x - boss.x, target.z - boss.z, speed, dt, boss.radius, false);
    boss.x = st.x;
    boss.z = st.z;
    boss.anim = 1;
  } else if (now >= boss.nextAttackAt) {
    boss.nextAttackAt = now + (boss.bossPhase === 3 ? 1350 : 1750);
    boss.anim = 3;
    boss.animUntil = now + 680;
    const cid = ctx.nextId('hz');
    ctx.hazards.set(cid, {
      id: cid,
      kind: 'telegraph_cone',
      ownerId: boss.id,
      fromPlayer: false,
      x: boss.x,
      z: boss.z,
      radius: 5.4,
      angle: toAngle,
      createdAt: now,
      expiresAt: now + 680,
      nextTickAt: now + 680,
      tickIntervalMs: 9999,
      damage: boss.damage * 1.3,
      element: 'fire',
      triggered: false,
    });
  } else if (now > boss.animUntil) {
    boss.anim = 0;
  }
}

function spawnMonsterProjectile(
  ctx: CombatContext,
  m: ServerMonster,
  kind: string,
  vx: number,
  vz: number,
  radius: number,
  damage: number,
  element: ElementType,
  lifeMs: number
): void {
  const id = ctx.nextId('pr');
  ctx.projectiles.set(id, {
    id,
    kind,
    ownerId: m.id,
    fromPlayer: false,
    x: m.x,
    z: m.z,
    vx,
    vz,
    radius,
    damage,
    element,
    pierce: 1,
    hitIds: new Set(),
    expiresAt: ctx.now + lifeMs,
  });
}

function findNearestTargetPlayer(ctx: CombatContext, x: number, z: number, maxR: number): ServerPlayer | null {
  const { now } = ctx;
  let best: ServerPlayer | null = null;
  let bd = maxR;
  for (const p of ctx.players.values()) {
    if (p.dead || isInsideTown(p.x, p.z)) continue;
    if (p.buffs.some((b) => b.id === 'shadow_cloak' && b.expiresAt > now)) continue;
    const d = dist(x, z, p.x, p.z);
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  return best;
}

function findWoundedAllyMonster(ctx: CombatContext, self: ServerMonster, range: number): ServerMonster | null {
  let best: ServerMonster | null = null;
  let worstRatio = 0.82;
  for (const m of ctx.monsters.values()) {
    if (m.dead || m.id === self.id || m.archetype === 'training_dummy') continue;
    if (dist(self.x, self.z, m.x, m.z) <= range) {
      const r = m.hp / m.maxHp;
      if (r < worstRatio) {
        worstRatio = r;
        best = m;
      }
    }
  }
  return best;
}

function countSummonsFor(ctx: CombatContext, ownerId: string): number {
  let c = 0;
  for (const m of ctx.monsters.values()) {
    if (!m.dead && m.summonedBy === ownerId) c++;
  }
  return c;
}

export function pickLeaderAffixes(level: number): PackAffixId[] {
  const all: PackAffixId[] = ['vampiric', 'molten', 'arcane', 'swift', 'frostborn', 'berserker', 'shielding'];
  const count = level >= 7 ? 3 : level >= 4 ? 2 : 1;
  const chosen: PackAffixId[] = [];
  for (let i = 0; i < count; i++) {
    const idx = Math.floor(Math.random() * all.length);
    chosen.push(all.splice(idx, 1)[0]);
  }
  return chosen;
}

export function pickLeaderName(): string {
  return LEADER_NAMES[Math.floor(Math.random() * LEADER_NAMES.length)];
}
