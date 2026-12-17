import type { ServerWebSocket } from 'bun';
import { CLASSES, getTalentDef, xpForLevel } from '../shared/classes';
import {
  computeCharacterStats,
  createStarterGear,
  extractVisualGear,
  gambleCost,
  generateItem,
  temperCost,
  VENDOR_OFFERS,
} from '../shared/items';
import { MONSTERS } from '../shared/monsters';
import { dist, dist2, getZoneAt, isInsideTown, resolveObstacles, stepMovement } from '../shared/physics';
import type {
  ClassId,
  ClientMsg,
  CombatEvent,
  EquipSlot,
  GroundLootSnap,
  HazardSnap,
  ItemData,
  MonsterArchetypeId,
  MonsterSnap,
  OnlinePlayerSummary,
  PlayerDynamicSnap,
  PlayerPublicMeta,
  ProjectileSnap,
  SelfPrivateState,
  ServerMsg,
  SkillSlot,
  StatKey,
  ZoneId,
} from '../shared/types';
import {
  BOSS_CENTER,
  MONSTER_CAMPS,
  NPCS,
  TOWN_SPAWN,
  TRAINING_DUMMY_POS,
  WAYSTONES,
} from '../shared/world';
import {
  addBuff,
  pickLeaderAffixes,
  pickLeaderName,
  tickHazards,
  tickMonsters,
  tickPlayerChannels,
  tickProjectiles,
  tryCastSkill,
  type CombatContext,
} from './combat';
import { PersistenceDB, type PersistedCharacter } from './db';
import {
  cleanupFilmCompanions,
  createShowcasePlayer,
  spawnFilmCompanions,
  syncFilmCompanionsToOwner,
  tickFilmCompanions,
} from './film';
import { validateClientMsg } from './security';
import {
  broadcastPartyUpdate,
  cancelTrade,
  handleChat,
  handleEmote,
  handleInspect,
  handlePartyInvite,
  handlePartyLeave,
  handlePartyRespond,
  handlePartyWarp,
  handleTradeLock,
  handleTradeModify,
  handleTradeRequest,
  handleTradeRespond,
  isItemLockedInTrade,
  MAX_INVENTORY_SIZE,
  sendSystemChat,
  type SocialContext,
} from './social';
import type {
  ServerHazard,
  ServerLoot,
  ServerMonster,
  ServerParty,
  ServerPlayer,
  ServerProjectile,
  ServerTrade,
  SocketData,
} from './state';

const TICK_HZ = 20;
const TICK_MS = 1000 / TICK_HZ;
const MAX_STASH_SIZE = 32;
const VIEW_RADIUS = 52;
const VIEW_RADIUS_SQ = VIEW_RADIUS * VIEW_RADIUS;

export class GameServer {
  public db: PersistenceDB;
  public players = new Map<string, ServerPlayer>();
  public monsters = new Map<string, ServerMonster>();
  public projectiles = new Map<string, ServerProjectile>();
  public hazards = new Map<string, ServerHazard>();
  public loots = new Map<string, ServerLoot>();
  public parties = new Map<string, ServerParty>();
  public trades = new Map<string, ServerTrade>();

  private idCounter = 1;
  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private lastTickAt = Date.now();
  private tickEvents: Array<{ x: number; z: number; ev: CombatEvent }> = [];
  private campRespawnAt = new Map<string, number>();
  private bossRespawnAt = 0;
  private lastAutosaveAt = Date.now();
  private lastOnlineBroadcastAt = Date.now();
  private lastPartyBroadcastAt = Date.now();

  constructor(dbPath: string = 'data/vespermark.db') {
    this.db = new PersistenceDB(dbPath);
    this.spawnInitialWorld();
  }

  public nextId = (prefix: string): string => {
    return `${prefix}_${(this.idCounter++).toString(36)}`;
  };

  public start(): void {
    this.lastTickAt = Date.now();
    this.tickTimer = setInterval(() => this.tick(), TICK_MS);
  }

  public stop(): void {
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
    this.saveAllDirty(true);
    this.db.close();
  }

  private spawnInitialWorld(): void {
    // Town Training Dummy
    this.spawnMonster('town_dummy', 'training_dummy', TRAINING_DUMMY_POS.x, TRAINING_DUMMY_POS.z, 1, false);

    // Spawn all camps
    for (const camp of MONSTER_CAMPS) {
      this.spawnCamp(camp.id);
    }

    // Spawn Malakor Boss
    this.spawnBoss();
  }

  private spawnCamp(campId: string): void {
    const camp = MONSTER_CAMPS.find((c) => c.id === campId);
    if (!camp) return;

    const lvl = camp.levelMin + Math.floor(Math.random() * (camp.levelMax - camp.levelMin + 1));
    const hasLeader = camp.leaderArchetype && Math.random() < camp.leaderChance;

    // Scale extra pack size mildly when 15+ players are online so 40 bots never starve for targets
    const extraCount = this.players.size >= 24 ? 2 : this.players.size >= 10 ? 1 : 0;
    const list = [...camp.mobs];
    for (let e = 0; e < extraCount; e++) {
      list.push(camp.mobs[e % camp.mobs.length]);
    }

    list.forEach((arch, idx) => {
      const a = (idx / list.length) * Math.PI * 2 + Math.random() * 0.5;
      const r = 1.6 + Math.random() * (camp.radius * 0.65);
      const pos = resolveObstacles(camp.x + Math.cos(a) * r, camp.z + Math.sin(a) * r, 0.9, false);
      this.spawnMonster(camp.id, arch, pos.x, pos.z, lvl, false);
    });

    if (hasLeader && camp.leaderArchetype) {
      const pos = resolveObstacles(camp.x, camp.z, 1.1, false);
      this.spawnMonster(camp.id, camp.leaderArchetype, pos.x, pos.z, lvl + 1, true);
    }
  }

  private spawnBoss(): void {
    const m = this.spawnMonster('boss_sanctum', 'malakor_boss', BOSS_CENTER.x, BOSS_CENTER.z, 9, false);
    m.isBoss = true;
    m.bossPhase = 1;
    m.bossNextBigAt = Date.now() + 4500;
    this.bossRespawnAt = 0;
  }

  public spawnMonster = (
    campId: string,
    archetype: MonsterArchetypeId,
    x: number,
    z: number,
    level: number,
    isLeader: boolean,
    summonedBy?: string
  ): ServerMonster => {
    const def = MONSTERS[archetype];
    const id = this.nextId('mob');
    const isBoss = archetype === 'malakor_boss';
    const hpScale = isLeader ? 2.65 : 1.0;
    const dmgScale = isLeader ? 1.32 : 1.0;
    const maxHp = Math.round((def.baseHp + (level - 1) * def.hpPerLevel) * hpScale);
    const damage = Math.round((def.baseDamage + (level - 1) * def.dmgPerLevel) * dmgScale);

    const m: ServerMonster = {
      id,
      campId,
      archetype,
      name: isLeader ? pickLeaderName() : def.name,
      zone: getZoneAt(x, z),
      level,
      isLeader,
      isBoss,
      affixes: isLeader ? pickLeaderAffixes(level) : [],
      homeX: x,
      homeZ: z,
      x,
      z,
      dir: Math.random() * Math.PI * 2,
      hp: maxHp,
      maxHp,
      baseMaxHp: maxHp,
      damage,
      armor: def.armor + level * 2,
      moveSpeed: def.moveSpeed,
      radius: def.radius * (isLeader ? 1.2 : 1.0),
      anim: 0,
      animUntil: 0,
      dead: false,
      deadAt: 0,
      leashUntil: 0,
      targetId: null,
      nextAttackAt: 0,
      specialCdAt: Date.now() + 2500 + Math.random() * 2000,
      shieldUpUntil: 0,
      immuneUntil: 0,
      frozenUntil: 0,
      chilledUntil: 0,
      stunnedUntil: 0,
      sunderedUntil: 0,
      markedUntil: 0,
      markedBy: null,
      burnUntil: 0,
      burnDps: 0,
      burnOwner: null,
      poisonUntil: 0,
      poisonDps: 0,
      poisonOwner: null,
      nextDotTick: Date.now() + 700,
      bossPhase: 1,
      bossPhase2Triggered: false,
      bossPhase3Triggered: false,
      bossPylonIds: [],
      bossNextBigAt: 0,
      bossEnraged: false,
      damageByPlayer: new Map(),
      summonedBy,
    };
    this.monsters.set(id, m);
    return m;
  };

  // ==================== WEBSOCKET LIFECYCLE ====================

  public handleMessage(ws: ServerWebSocket<SocketData>, raw: string | Buffer): void {
    const rate = ws.data.limiter.consume(1);
    if (!rate.ok) {
      if (rate.kick) {
        this.sendRaw(ws, { type: 'error', message: 'Rate limit exceeded.' });
        ws.close(1008, 'Rate limit exceeded');
      }
      return;
    }

    const text = typeof raw === 'string' ? raw : raw.toString('utf8');
    const msg = validateClientMsg(text);
    if (!msg) {
      this.sendRaw(ws, { type: 'error', message: 'Malformed request.' });
      return;
    }

    if (msg.type === 'ping') {
      this.sendRaw(ws, { type: 'pong', t: msg.t, serverTime: Date.now() });
      return;
    }

    if (msg.type === 'join') {
      this.handleJoin(ws, msg.name, msg.classId, msg.token, msg.film === true);
      return;
    }

    const playerId = ws.data.playerId;
    if (!playerId) {
      this.sendRaw(ws, { type: 'error', message: 'Not joined.' });
      return;
    }
    const p = this.players.get(playerId);
    if (!p) return;

    this.dispatchPlayerMsg(p, msg);
  }

  public handleClose(ws: ServerWebSocket<SocketData>): void {
    const playerId = ws.data.playerId;
    if (!playerId) return;
    const p = this.players.get(playerId);
    if (!p) return;
    if (p.ws !== ws) return;

    if (p.activeTradeId) {
      cancelTrade(this.makeSocialContext(Date.now()), p.activeTradeId, `${p.name} disconnected.`);
    }
    if (p.partyId) {
      handlePartyLeave(this.makeSocialContext(Date.now()), p);
    }
    if (p.isShowcase) {
      cleanupFilmCompanions(p.id, this.players, this.parties, this.loots);
    } else {
      this.savePlayerNow(p);
    }
    this.players.delete(playerId);
    this.broadcastOnlineList();
  }

  private handleJoin(
    ws: ServerWebSocket<SocketData>,
    name: string,
    classId: ClassId,
    token?: string,
    filmMode: boolean = false
  ): void {
    if (ws.data.playerId) return;
    const now = Date.now();

    // Film / autonomous showcase mode: isolated non-persisted Lv 7 showcase hero + party companions
    if (filmMode) {
      ws.data.filmClient = true;
      const id = this.nextId('pl');
      const hero = createShowcasePlayer(
        id,
        'Aldric',
        'ironbound',
        8,
        0,
        58.5,
        id
      );
      hero.ws = ws;
      ws.data.playerId = id;
      this.players.set(id, hero);

      // Ensure Malakor Boss is ready & alive for the 60s film!
      this.ensureBossReady();

      this.sendRaw(ws, {
        type: 'welcome',
        id: hero.id,
        token: 'showcase',
        serverTime: now,
        self: this.buildPrivateState(hero, now),
        x: hero.x,
        z: hero.z,
        bossRespawnSec: this.bossRespawnRemainingSec(now),
      });

      spawnFilmCompanions(hero, this.players, this.parties, this.nextId, this.makeSocialContext(now));
      this.broadcastOnlineList();
      return;
    }

    const nameKey = name.toLowerCase();
    // Check if already actively online
    for (const existing of this.players.values()) {
      if (existing.nameKey === nameKey) {
        if (token && token === existing.token && existing.ws) {
          // Reconnect take-over with valid token
          const oldWs = existing.ws;
          oldWs.data.playerId = null;
          oldWs.close(4000, 'Reconnected in another window');
          existing.ws = ws;
          ws.data.playerId = existing.id;
          existing.seenPlayerVersions.clear();
          this.sendRaw(ws, {
            type: 'welcome',
            id: existing.id,
            token: existing.token,
            serverTime: now,
            self: this.buildPrivateState(existing, now),
            x: existing.x,
            z: existing.z,
            bossRespawnSec: this.bossRespawnRemainingSec(now),
          });
          return;
        }
        this.sendRaw(ws, { type: 'error', code: 'NAME_IN_USE', message: `${name} is already online in Vespermark.` });
        return;
      }
    }

    const saved = this.db.loadCharacter(name);
    const id = this.nextId('pl');
    let player: ServerPlayer;

    if (saved) {
      const safePos = resolveObstacles(saved.lastX, saved.lastZ, 0.65, true);
      // Respawn safely inside town if saved position was deep in danger
      const spawnX = isInsideTown(safePos.x, safePos.z) ? safePos.x : TOWN_SPAWN.x + (Math.random() - 0.5) * 6;
      const spawnZ = isInsideTown(safePos.x, safePos.z) ? safePos.z : TOWN_SPAWN.z + (Math.random() - 0.5) * 5;
      const computed = computeCharacterStats(
        saved.classId,
        saved.level,
        saved.stats,
        saved.talents,
        saved.equipment,
        [],
        now
      );
      player = {
        id,
        ws,
        nameKey: saved.nameKey,
        name: saved.name,
        token: saved.token,
        classId: saved.classId,
        level: saved.level,
        xp: saved.xp,
        gold: saved.gold,
        statPoints: saved.statPoints,
        talentPoints: saved.talentPoints,
        stats: saved.stats,
        talents: saved.talents,
        equipment: saved.equipment,
        inventory: saved.inventory,
        stash: saved.stash,
        hpPotions: saved.hpPotions,
        mpPotions: saved.mpPotions,
        potionCdUntil: 0,
        unlockedWaystones: saved.unlockedWaystones.length > 0 ? saved.unlockedWaystones : ['town'],
        kills: saved.kills,
        bossKills: saved.bossKills,
        deaths: saved.deaths,
        x: spawnX,
        z: spawnZ,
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
        zone: getZoneAt(spawnX, spawnZ),
        computed,
        gear: extractVisualGear(saved.classId, saved.equipment),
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
        moveBudgetSec: 0.12,
        lastMoveInputTime: now,
        lastInputDx: 0,
        lastInputDz: 0,
        partyId: null,
        activeTradeId: null,
        seenPlayerVersions: new Map(),
        dirtySave: false,
        privateDirty: false,
        isShowcase: false,
      };
    } else {
      const starterGear = createStarterGear(classId);
      const stats: Record<StatKey, number> = { might: 0, vitality: 0, arcana: 0, agility: 0 };
      const talents: Record<string, number> = {};
      const computed = computeCharacterStats(classId, 1, stats, talents, starterGear, [], now);
      const spawnX = TOWN_SPAWN.x + (Math.random() - 0.5) * 9;
      const spawnZ = TOWN_SPAWN.z + (Math.random() - 0.5) * 6;
      const newToken = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}_${Math.random().toString(36).slice(2)}`;
      player = {
        id,
        ws,
        nameKey,
        name,
        token: newToken,
        classId,
        level: 1,
        xp: 0,
        gold: 60,
        statPoints: 0,
        talentPoints: 0,
        stats,
        talents,
        equipment: starterGear,
        inventory: [],
        stash: [],
        hpPotions: 4,
        mpPotions: 3,
        potionCdUntil: 0,
        unlockedWaystones: ['town'],
        kills: 0,
        bossKills: 0,
        deaths: 0,
        x: spawnX,
        z: spawnZ,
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
        zone: 'town',
        computed,
        gear: extractVisualGear(classId, starterGear),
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
        moveBudgetSec: 0.12,
        lastMoveInputTime: now,
        lastInputDx: 0,
        lastInputDz: 0,
        partyId: null,
        activeTradeId: null,
        seenPlayerVersions: new Map(),
        dirtySave: true,
        privateDirty: false,
        isShowcase: false,
      };
      this.savePlayerNow(player);
    }

    ws.data.playerId = id;
    this.players.set(id, player);

    this.sendRaw(ws, {
      type: 'welcome',
      id: player.id,
      token: player.token,
      serverTime: now,
      self: this.buildPrivateState(player, now),
      x: player.x,
      z: player.z,
      bossRespawnSec: this.bossRespawnRemainingSec(now),
    });

    sendSystemChat(
      this.makeSocialContext(now),
      player,
      saved
        ? `Welcome back to Lanternhold Sanctuary, ${player.name} (Lv.${player.level} ${CLASSES[player.classId].name}).`
        : `Welcome to Lanternhold Sanctuary, ${player.name}! Head North through the Iron Gate to enter The Weeping Barrow.`
    );
    this.broadcastOnlineList();
  }

  private dispatchPlayerMsg(p: ServerPlayer, msg: ClientMsg): void {
    const now = Date.now();
    switch (msg.type) {
      case 'input': {
        if (msg.seq <= p.lastProcessedSeq) return;
        p.lastProcessedSeq = msg.seq;
        if (p.dead || now < p.stunnedUntil) return;

        // Server-authoritative time-budget anti-speedhack:
        // Refill budget strictly from real server elapsed time, capped at 0.16s burst.
        const elapsedSec = Math.max(0, (now - p.lastMoveInputTime) / 1000);
        p.lastMoveInputTime = now;
        p.moveBudgetSec = Math.min(0.16, p.moveBudgetSec + elapsedSec * 1.08);
        const stepDt = Math.min(msg.dt, p.moveBudgetSec, 0.11);
        p.moveBudgetSec = Math.max(0, p.moveBudgetSec - stepDt);

        p.lastInputDx = msg.dx;
        p.lastInputDz = msg.dz;
        const speedMult =
          p.whirlwindUntil > now ? 0.85 : p.barrageUntil > now ? 0.55 : 1.0;
        const res = stepMovement(
          p.x,
          p.z,
          msg.dx,
          msg.dz,
          p.computed.moveSpeed * speedMult,
          stepDt,
          0.65,
          true
        );
        p.x = res.x;
        p.z = res.z;
        if (msg.dir !== undefined) {
          p.dir = msg.dir;
        } else if (res.moved) {
          p.dir = Math.atan2(msg.dx, msg.dz);
        }
        if (res.moved && now > p.animUntil) {
          p.anim = 1;
        } else if (!res.moved && now > p.animUntil && p.anim === 1) {
          p.anim = 0;
        }
        this.checkZoneAndWaystoneUnlock(p, now);
        return;
      }

      case 'cast': {
        tryCastSkill(this.makeCombatContext(now, 0.05), p, msg.slot, msg.tx, msg.tz, msg.targetId);
        return;
      }

      case 'pickup': {
        this.handlePickup(p, msg.lootId, now);
        return;
      }

      case 'equip': {
        this.handleEquip(p, msg.itemId, now);
        return;
      }

      case 'unequip': {
        this.handleUnequip(p, msg.slot, now);
        return;
      }

      case 'use_potion': {
        this.handleUsePotion(p, msg.kind, now);
        return;
      }

      case 'spend_stat': {
        if (p.statPoints <= 0) return;
        p.statPoints--;
        p.stats[msg.stat] = (p.stats[msg.stat] || 0) + 1;
        this.recalcPlayer(p, now);
        p.dirtySave = true;
        p.privateDirty = true;
        return;
      }

      case 'spend_talent': {
        if (p.talentPoints <= 0) return;
        const tdef = getTalentDef(msg.talentId);
        if (!tdef || tdef.classId !== p.classId) return;
        if (p.level < tdef.reqLevel) return;
        const cur = p.talents[tdef.id] || 0;
        if (cur >= tdef.maxRank) return;
        p.talentPoints--;
        p.talents[tdef.id] = cur + 1;
        this.recalcPlayer(p, now);
        p.dirtySave = true;
        p.privateDirty = true;
        return;
      }

      case 'vendor_buy': {
        this.handleVendorBuy(p, msg.offerId, now);
        return;
      }

      case 'vendor_sell': {
        this.handleVendorSell(p, msg.itemId, now);
        return;
      }

      case 'vendor_sell_junk': {
        this.handleVendorSellJunk(p, now);
        return;
      }

      case 'vendor_gamble': {
        this.handleVendorGamble(p, msg.slot, now);
        return;
      }

      case 'vendor_temper': {
        this.handleVendorTemper(p, msg.itemId, msg.equippedSlot, now);
        return;
      }

      case 'stash_deposit': {
        this.handleStashMove(p, msg.itemId, 'deposit', now);
        return;
      }

      case 'stash_withdraw': {
        this.handleStashMove(p, msg.itemId, 'withdraw', now);
        return;
      }

      case 'waystone_travel': {
        this.handleWaystoneTravel(p, msg.zone, now);
        return;
      }

      case 'town_portal': {
        this.handleTownPortal(p, now);
        return;
      }

      case 'respawn': {
        if (!p.dead) return;
        p.dead = false;
        p.x = TOWN_SPAWN.x + (Math.random() - 0.5) * 4;
        p.z = TOWN_SPAWN.z + (Math.random() - 0.5) * 4;
        p.zone = 'town';
        p.hp = p.computed.maxHp;
        p.res = p.computed.maxResource;
        p.shield = 0;
        p.anim = 0;
        p.privateDirty = true;
        this.emitEvent(p.x, p.z, { type: 'skill_fx', x: p.x, z: p.z, skill: 'town_portal', element: 'lightning' });
        return;
      }

      case 'party_invite':
        handlePartyInvite(this.makeSocialContext(now), p, msg.targetId);
        return;
      case 'party_respond':
        handlePartyRespond(this.makeSocialContext(now), p, msg.partyId, msg.accept);
        return;
      case 'party_leave':
        handlePartyLeave(this.makeSocialContext(now), p);
        return;
      case 'party_warp':
        handlePartyWarp(this.makeSocialContext(now), p);
        return;
      case 'trade_request':
        handleTradeRequest(this.makeSocialContext(now), p, msg.targetId);
        return;
      case 'trade_respond':
        handleTradeRespond(this.makeSocialContext(now), p, msg.tradeId, msg.accept);
        return;
      case 'trade_add_item':
        handleTradeModify(this.makeSocialContext(now), p, { kind: 'add', itemId: msg.itemId });
        return;
      case 'trade_remove_item':
        handleTradeModify(this.makeSocialContext(now), p, { kind: 'remove', itemId: msg.itemId });
        return;
      case 'trade_set_gold':
        handleTradeModify(this.makeSocialContext(now), p, { kind: 'gold', gold: msg.gold });
        return;
      case 'trade_lock':
        handleTradeLock(this.makeSocialContext(now), p, msg.locked);
        return;
      case 'trade_cancel':
        if (p.activeTradeId) cancelTrade(this.makeSocialContext(now), p.activeTradeId);
        return;
      case 'inspect':
        handleInspect(this.makeSocialContext(now), p, msg.targetId);
        return;
      case 'chat':
        handleChat(this.makeSocialContext(now), p, msg.channel, msg.text, msg.linkItemId);
        return;
      case 'emote':
        handleEmote(this.makeSocialContext(now), p, msg.kind);
        return;
      case 'film_command':
        if (p.isShowcase && msg.action === 'sync_party') {
          syncFilmCompanionsToOwner(p, this.players);
        }
        return;
    }
  }

  // ==================== ITEM, VENDOR & TRAVEL ACTIONS ====================

  private handlePickup(p: ServerPlayer, lootId: string, now: number): void {
    if (p.dead) return;
    const lt = this.loots.get(lootId);
    if (!lt) return;
    if (lt.showcaseOnly && !p.isShowcase) return;
    if (dist(p.x, p.z, lt.x, lt.z) > 4.6) {
      this.sendToPlayer(p, { type: 'error', message: 'Move closer to pick that up.' });
      return;
    }
    if (lt.ownerId && lt.ownerId !== p.id && lt.ownerUntil && lt.ownerUntil > now) {
      const owner = this.players.get(lt.ownerId);
      const sameParty = !!(owner && p.partyId && owner.partyId === p.partyId);
      if (!sameParty) {
        this.sendToPlayer(p, { type: 'error', message: 'That loot is reserved briefly for another hero.' });
        return;
      }
    }

    if (lt.kind === 'gold') {
      const amt = lt.gold || 0;
      this.loots.delete(lootId);
      p.gold += amt;
      p.dirtySave = true;
      p.privateDirty = true;
      this.sendToPlayer(p, { type: 'loot_acquired', kind: 'gold', name: `${amt} Gold`, gold: amt });
      return;
    }

    if (lt.kind === 'potion') {
      const isHp = lt.potionKind !== 'mp';
      if (isHp && p.hpPotions >= 10) {
        this.sendToPlayer(p, { type: 'error', message: 'Crimson Flask belt is full (10).' });
        return;
      }
      if (!isHp && p.mpPotions >= 10) {
        this.sendToPlayer(p, { type: 'error', message: 'Aether Vial belt is full (10).' });
        return;
      }
      this.loots.delete(lootId);
      if (isHp) p.hpPotions++;
      else p.mpPotions++;
      p.dirtySave = true;
      p.privateDirty = true;
      this.sendToPlayer(p, {
        type: 'loot_acquired',
        kind: 'potion',
        name: isHp ? 'Crimson Flask' : 'Aether Vial',
      });
      return;
    }

    if (lt.kind === 'item' && lt.item) {
      if (p.inventory.length >= MAX_INVENTORY_SIZE) {
        this.sendToPlayer(p, { type: 'error', message: 'Inventory is full! Visit Garrick in town to sell.' });
        return;
      }
      this.loots.delete(lootId);
      p.inventory.push(lt.item);
      p.dirtySave = true;
      p.privateDirty = true;
      this.sendToPlayer(p, {
        type: 'loot_acquired',
        kind: 'item',
        name: lt.item.name,
        rarity: lt.item.rarity,
      });
      if (lt.item.rarity === 'legendary' && !p.isShowcase) {
        this.savePlayerNow(p);
      }
    }
  }

  private handleEquip(p: ServerPlayer, itemId: string, now: number): void {
    if (isItemLockedInTrade(this.makeSocialContext(now), p, itemId)) {
      this.sendToPlayer(p, { type: 'error', message: 'Cannot equip an item locked in trade.' });
      return;
    }
    const idx = p.inventory.findIndex((it) => it.id === itemId);
    if (idx === -1) return;
    const item = p.inventory[idx];
    const prev = p.equipment[item.slot];
    p.inventory.splice(idx, 1);
    if (prev) p.inventory.push(prev);
    p.equipment[item.slot] = item;
    p.gear = extractVisualGear(p.classId, p.equipment);
    p.gearVersion++;
    this.recalcPlayer(p, now);
    p.dirtySave = true;
    p.privateDirty = true;
  }

  private handleUnequip(p: ServerPlayer, slot: EquipSlot, now: number): void {
    const prev = p.equipment[slot];
    if (!prev) return;
    if (p.inventory.length >= MAX_INVENTORY_SIZE) {
      this.sendToPlayer(p, { type: 'error', message: 'Inventory full.' });
      return;
    }
    delete p.equipment[slot];
    p.inventory.push(prev);
    p.gear = extractVisualGear(p.classId, p.equipment);
    p.gearVersion++;
    this.recalcPlayer(p, now);
    p.dirtySave = true;
    p.privateDirty = true;
  }

  private handleUsePotion(p: ServerPlayer, kind: 'hp' | 'mp', now: number): void {
    if (p.dead) return;
    if (now < p.potionCdUntil) return;
    if (kind === 'hp') {
      if (p.hpPotions <= 0 || p.hp >= p.computed.maxHp) return;
      p.hpPotions--;
      const heal = Math.round(p.computed.maxHp * 0.48);
      p.hp = Math.min(p.computed.maxHp, p.hp + heal);
      p.potionCdUntil = now + 2200;
      this.emitEvent(p.x, p.z, { type: 'heal', x: p.x, z: p.z, value: heal, entityId: p.id });
    } else {
      if (p.mpPotions <= 0 || p.res >= p.computed.maxResource) return;
      p.mpPotions--;
      const gain = Math.round(p.computed.maxResource * 0.55);
      p.res = Math.min(p.computed.maxResource, p.res + gain);
      p.potionCdUntil = now + 1800;
    }
    p.dirtySave = true;
    p.privateDirty = true;
  }

  private nearTownVendor(p: ServerPlayer): boolean {
    if (!isInsideTown(p.x, p.z)) return false;
    return NPCS.some((n) => dist(p.x, p.z, n.x, n.z) <= 18);
  }

  private handleVendorBuy(p: ServerPlayer, offerId: string, now: number): void {
    if (!this.nearTownVendor(p)) {
      this.sendToPlayer(p, { type: 'error', message: 'Visit Mirella or Garrick in Lanternhold to purchase.' });
      return;
    }
    const offer = VENDOR_OFFERS.find((o) => o.id === offerId);
    if (!offer) return;
    if (p.gold < offer.cost) {
      this.sendToPlayer(p, { type: 'error', message: 'Not enough Gold.' });
      return;
    }

    if (offer.kind === 'hp_potion') {
      if (p.hpPotions >= 10) {
        this.sendToPlayer(p, { type: 'error', message: 'Crimson Flask belt full (10).' });
        return;
      }
      p.gold -= offer.cost;
      p.hpPotions = Math.min(10, p.hpPotions + 2);
    } else if (offer.kind === 'mp_potion') {
      if (p.mpPotions >= 10) {
        this.sendToPlayer(p, { type: 'error', message: 'Aether Vial belt full (10).' });
        return;
      }
      p.gold -= offer.cost;
      p.mpPotions = Math.min(10, p.mpPotions + 2);
    } else if (offer.kind === 'elixir_fury') {
      p.gold -= offer.cost;
      addBuff(p, 'elixir_fury', 'Elixir of Fury', 'cleave', 300000, now);
      this.recalcPlayer(p, now);
    } else if (offer.kind === 'elixir_iron') {
      p.gold -= offer.cost;
      addBuff(p, 'elixir_iron', 'Elixir of Ironblood', 'shield', 300000, now);
      this.recalcPlayer(p, now);
    } else if (offer.kind === 'elixir_fortune') {
      p.gold -= offer.cost;
      addBuff(p, 'elixir_fortune', 'Elixir of Fortune', 'mark', 300000, now);
      this.recalcPlayer(p, now);
    }
    p.dirtySave = true;
    p.privateDirty = true;
  }

  private handleVendorSell(p: ServerPlayer, itemId: string, now: number): void {
    if (!this.nearTownVendor(p)) {
      this.sendToPlayer(p, { type: 'error', message: 'Return to Lanternhold to sell items.' });
      return;
    }
    if (isItemLockedInTrade(this.makeSocialContext(now), p, itemId)) return;
    const idx = p.inventory.findIndex((i) => i.id === itemId);
    if (idx === -1) return;
    const item = p.inventory[idx];
    p.inventory.splice(idx, 1);
    p.gold += item.sellValue;
    p.dirtySave = true;
    p.privateDirty = true;
  }

  private handleVendorSellJunk(p: ServerPlayer, now: number): void {
    if (!this.nearTownVendor(p)) {
      this.sendToPlayer(p, { type: 'error', message: 'Return to Lanternhold to sell items.' });
      return;
    }
    const socialCtx = this.makeSocialContext(now);
    let earned = 0;
    let sold = 0;
    const kept: ItemData[] = [];
    for (const it of p.inventory) {
      if ((it.rarity === 'common' || it.rarity === 'magic') && !isItemLockedInTrade(socialCtx, p, it.id)) {
        earned += it.sellValue;
        sold++;
      } else {
        kept.push(it);
      }
    }
    if (sold === 0) return;
    p.inventory = kept;
    p.gold += earned;
    p.dirtySave = true;
    p.privateDirty = true;
    sendSystemChat(socialCtx, p, `Sold ${sold} Common/Magic items to Garrick for ${earned} Gold.`);
  }

  private handleVendorGamble(p: ServerPlayer, slot: EquipSlot, now: number): void {
    if (!this.nearTownVendor(p)) {
      this.sendToPlayer(p, { type: 'error', message: 'Visit Garrick’s Forge in Lanternhold to gamble.' });
      return;
    }
    if (p.inventory.length >= MAX_INVENTORY_SIZE) {
      this.sendToPlayer(p, { type: 'error', message: 'Inventory full!' });
      return;
    }
    const cost = gambleCost(p.level, slot);
    if (p.gold < cost) {
      this.sendToPlayer(p, { type: 'error', message: `Need ${cost} Gold to forge a mystery ${slot}.` });
      return;
    }
    p.gold -= cost;
    const item = generateItem({
      itemLevel: p.level + 1,
      slot,
      classBias: p.classId,
      magicFind: p.computed.magicFind + 0.55,
      guaranteedMin: 'magic',
      bossBoost: 0.75,
    });
    p.inventory.push(item);
    p.dirtySave = true;
    p.privateDirty = true;
    this.sendToPlayer(p, { type: 'loot_acquired', kind: 'item', name: item.name, rarity: item.rarity });
    sendSystemChat(this.makeSocialContext(now), p, `Garrick forged [${item.name}] (${item.rarity.toUpperCase()})!`);
  }

  private handleVendorTemper(p: ServerPlayer, itemId: string, equippedSlot: EquipSlot | undefined, now: number): void {
    if (!this.nearTownVendor(p)) {
      this.sendToPlayer(p, { type: 'error', message: 'Visit Garrick’s Forge to temper gear.' });
      return;
    }
    let item: ItemData | undefined;
    if (equippedSlot && p.equipment[equippedSlot]?.id === itemId) {
      item = p.equipment[equippedSlot];
    } else {
      if (isItemLockedInTrade(this.makeSocialContext(now), p, itemId)) return;
      item = p.inventory.find((i) => i.id === itemId);
    }
    if (!item || item.temper >= 5) return;
    const cost = temperCost(item);
    if (p.gold < cost) {
      this.sendToPlayer(p, { type: 'error', message: `Need ${cost} Gold to temper +${item.temper + 1}.` });
      return;
    }
    p.gold -= cost;
    item.temper++;
    p.gear = extractVisualGear(p.classId, p.equipment);
    p.gearVersion++;
    this.recalcPlayer(p, now);
    p.dirtySave = true;
    p.privateDirty = true;
    this.emitEvent(p.x, p.z, { type: 'skill_fx', x: p.x, z: p.z, skill: 'level_up', element: 'fire' });
    sendSystemChat(this.makeSocialContext(now), p, `Tempered ${item.name} to +${item.temper}!`);
  }

  private handleStashMove(p: ServerPlayer, itemId: string, dir: 'deposit' | 'withdraw', now: number): void {
    if (!isInsideTown(p.x, p.z)) {
      this.sendToPlayer(p, { type: 'error', message: 'Use the Sanctuary Vault in Lanternhold.' });
      return;
    }
    if (dir === 'deposit') {
      if (isItemLockedInTrade(this.makeSocialContext(now), p, itemId)) return;
      if (p.stash.length >= MAX_STASH_SIZE) {
        this.sendToPlayer(p, { type: 'error', message: 'Sanctuary Vault is full.' });
        return;
      }
      const idx = p.inventory.findIndex((i) => i.id === itemId);
      if (idx === -1) return;
      const [it] = p.inventory.splice(idx, 1);
      p.stash.push(it);
    } else {
      if (p.inventory.length >= MAX_INVENTORY_SIZE) {
        this.sendToPlayer(p, { type: 'error', message: 'Inventory is full.' });
        return;
      }
      const idx = p.stash.findIndex((i) => i.id === itemId);
      if (idx === -1) return;
      const [it] = p.stash.splice(idx, 1);
      p.inventory.push(it);
    }
    p.dirtySave = true;
    p.privateDirty = true;
  }

  private checkZoneAndWaystoneUnlock(p: ServerPlayer, now: number): void {
    const z = getZoneAt(p.x, p.z);
    if (z !== p.zone) {
      p.zone = z;
    }
    for (const ws of WAYSTONES) {
      if (!p.unlockedWaystones.includes(ws.zone) && dist(p.x, p.z, ws.x, ws.z) <= 8.5) {
        p.unlockedWaystones.push(ws.zone);
        p.dirtySave = true;
        p.privateDirty = true;
        sendSystemChat(this.makeSocialContext(now), p, `Discovered Waystone: ${ws.name}!`);
        this.emitEvent(ws.x, ws.z, { type: 'skill_fx', x: ws.x, z: ws.z, skill: 'town_portal', element: 'lightning' });
      }
    }
  }

  private handleWaystoneTravel(p: ServerPlayer, targetZone: ZoneId, now: number): void {
    if (p.dead) return;
    const dest = WAYSTONES.find((w) => w.zone === targetZone);
    if (!dest) return;
    if (!p.unlockedWaystones.includes(targetZone)) {
      this.sendToPlayer(p, { type: 'error', message: 'You have not discovered that Waystone yet.' });
      return;
    }
    // Must be inside town OR near any Waystone
    const nearAny = isInsideTown(p.x, p.z) || WAYSTONES.some((w) => dist(p.x, p.z, w.x, w.z) <= 10);
    if (!nearAny) {
      this.sendToPlayer(p, { type: 'error', message: 'Stand near a Waystone or in Lanternhold to fast travel.' });
      return;
    }
    const safe = resolveObstacles(dest.x + 2.2, dest.z + 2.0, 0.65, true);
    p.x = safe.x;
    p.z = safe.z;
    p.zone = getZoneAt(p.x, p.z);
    this.emitEvent(p.x, p.z, { type: 'skill_fx', x: p.x, z: p.z, skill: 'town_portal', element: 'lightning' });
    if (p.isShowcase) syncFilmCompanionsToOwner(p, this.players);
  }

  private handleTownPortal(p: ServerPlayer, now: number): void {
    if (p.dead) return;
    const startX = p.x;
    const startZ = p.z;
    // Leave swirling blue portal visual briefly at origin & destination
    const hid = this.nextId('hz');
    this.hazards.set(hid, {
      id: hid,
      kind: 'town_portal',
      ownerId: p.id,
      fromPlayer: true,
      x: startX,
      z: startZ,
      radius: 1.8,
      angle: 0,
      createdAt: now,
      expiresAt: now + 3500,
      nextTickAt: now + 99999,
      tickIntervalMs: 99999,
      damage: 0,
      element: 'lightning',
      triggered: false,
    });
    const safe = resolveObstacles(TOWN_SPAWN.x + (Math.random() - 0.5) * 3.5, 59.0 + (Math.random() - 0.5) * 1.5, 0.65, true);
    p.x = safe.x;
    p.z = safe.z;
    p.zone = 'town';
    this.emitEvent(p.x, p.z, { type: 'skill_fx', x: p.x, z: p.z, skill: 'town_portal', element: 'lightning' });
    if (p.isShowcase) syncFilmCompanionsToOwner(p, this.players);
  }

  // ==================== MAIN 20 HZ SIMULATION TICK ====================

  private tick(): void {
    const now = Date.now();
    const dt = Math.min(0.1, Math.max(0.01, (now - this.lastTickAt) / 1000));
    this.lastTickAt = now;
    this.tickEvents.length = 0;

    const combatCtx = this.makeCombatContext(now, dt);

    // 1. Update player buffs, regen, channels, party auras
    for (const p of this.players.values()) {
      // Remove expired buffs
      const before = p.buffs.length;
      if (before > 0) {
        p.buffs = p.buffs.filter((b) => b.expiresAt > now);
        if (p.buffs.length !== before) {
          this.recalcPlayer(p, now);
          p.privateDirty = true;
        }
      }
      if (p.shield > 0 && p.shieldExpiresAt <= now) {
        p.shield = 0;
      }

      if (!p.dead) {
        const inTown = isInsideTown(p.x, p.z);
        const hpRegen = inTown ? p.computed.maxHp * 0.22 : p.computed.hpRegen;
        const resRegen = inTown ? p.computed.maxResource * 0.3 : p.computed.resourceRegen;
        if (p.hp < p.computed.maxHp) p.hp = Math.min(p.computed.maxHp, p.hp + hpRegen * dt);
        if (p.res < p.computed.maxResource) p.res = Math.min(p.computed.maxResource, p.res + resRegen * dt);

        // Legendary Crown of the Fallen Sovereign aura for nearby party members!
        if (p.partyId && p.computed.legendaries.includes('fallen_king_crown')) {
          const party = this.parties.get(p.partyId);
          if (party) {
            for (const mid of party.memberIds) {
              const ally = this.players.get(mid);
              if (ally && !ally.dead && dist(p.x, p.z, ally.x, ally.z) <= 14) {
                addBuff(ally, 'crown_aura', 'Sovereign Aura', 'crown', 1500, now);
                this.recalcPlayer(ally, now);
              }
            }
          }
        }

        tickPlayerChannels(combatCtx, p);

        // Reset animation to idle after brief inactivity
        if (now > p.animUntil && p.anim !== 0 && now - p.lastMoveInputTime > 140) {
          p.anim = 0;
        }
      } else if (now - p.deadAt > 5000 && !p.isShowcase) {
        // Gentle auto-respawn safety net for bots / AFK after 5s if they didn't click Respawn
        p.dead = false;
        p.x = TOWN_SPAWN.x + (Math.random() - 0.5) * 5;
        p.z = TOWN_SPAWN.z + (Math.random() - 0.5) * 4;
        p.zone = 'town';
        p.hp = p.computed.maxHp;
        p.res = p.computed.maxResource;
        p.anim = 0;
        p.privateDirty = true;
      }
    }

    // 2. Tick AI film companions
    tickFilmCompanions(combatCtx);

    // 3. Tick projectiles, hazards, and monsters
    tickProjectiles(combatCtx);
    tickHazards(combatCtx);
    tickMonsters(combatCtx);

    // 4. Clean up dead monsters & schedule dynamic camp respawns
    this.tickRespawnsAndLootExpiry(now);

    // 5. Broadcast spatial snapshots to all connected human/bot sockets
    this.broadcastSnapshots(now);

    // 6. Periodic Party HP bars & Online list & SQLite autosave
    if (now - this.lastPartyBroadcastAt > 650) {
      this.lastPartyBroadcastAt = now;
      const sctx = this.makeSocialContext(now);
      for (const party of this.parties.values()) {
        broadcastPartyUpdate(sctx, party);
      }
    }
    if (now - this.lastOnlineBroadcastAt > 4000) {
      this.lastOnlineBroadcastAt = now;
      this.broadcastOnlineList();
    }
    if (now - this.lastAutosaveAt > 15000) {
      this.lastAutosaveAt = now;
      this.saveAllDirty(false);
    }
  }

  private tickRespawnsAndLootExpiry(now: number): void {
    // Prune dead monsters after 1.6s death animation window
    for (const [id, m] of this.monsters) {
      if (m.dead && now - m.deadAt > 1600) {
        this.monsters.delete(id);
      }
    }

    // Check camp respawn timers (scales faster when many players/bots are online!)
    const speedFactor = this.players.size >= 24 ? 0.42 : this.players.size >= 10 ? 0.65 : 1.0;
    for (const camp of MONSTER_CAMPS) {
      let alive = 0;
      for (const m of this.monsters.values()) {
        if (!m.dead && m.campId === camp.id && !m.summonedBy) alive++;
      }
      if (alive === 0) {
        const scheduled = this.campRespawnAt.get(camp.id);
        if (!scheduled) {
          this.campRespawnAt.set(camp.id, now + Math.round(camp.respawnSec * 1000 * speedFactor));
        } else if (now >= scheduled) {
          this.campRespawnAt.delete(camp.id);
          this.spawnCamp(camp.id);
        }
      }
    }

    // Boss respawn
    if (this.bossRespawnAt > 0 && now >= this.bossRespawnAt) {
      this.spawnBoss();
      this.broadcastAnnouncement('Malakor, the Eclipse Sovereign has risen once more in the Obsidian Sanctum!', 'crimson');
    }

    // Prune expired loots & stale pending trades
    for (const [id, lt] of this.loots) {
      if (now >= lt.expiresAt) this.loots.delete(id);
    }
    for (const [id, tr] of this.trades) {
      if (tr.status === 'pending' && now - tr.createdAt > 30000) {
        this.trades.delete(id);
      }
    }
  }

  private ensureBossReady(): void {
    for (const m of this.monsters.values()) {
      if (m.isBoss && !m.dead) return;
    }
    // Remove leftover boss pylons
    for (const [id, m] of this.monsters) {
      if (m.campId === 'boss_sanctum') this.monsters.delete(id);
    }
    this.spawnBoss();
  }

  private bossRespawnRemainingSec(now: number): number {
    if (this.bossRespawnAt <= now) return 0;
    return Math.ceil((this.bossRespawnAt - now) / 1000);
  }

  // ==================== SNAPSHOT BUILDING ====================

  private broadcastSnapshots(now: number): void {
    const bossRespawnSec = this.bossRespawnRemainingSec(now);

    // Pre-build reusable dynamic snapshots once per tick!
    const allPlayerSnaps = new Map<string, PlayerDynamicSnap>();
    for (const p of this.players.values()) {
      let flags = 0;
      if (p.buffs.some((b) => b.id === 'shadow_cloak' && b.expiresAt > now)) flags |= 1;
      if (p.aegisUntil > now) flags |= 2;
      if (p.buffs.some((b) => b.id === 'war_banner' && b.expiresAt > now)) flags |= 4;
      if (isInsideTown(p.x, p.z)) flags |= 8;
      if (p.stunnedUntil > now) flags |= 16;
      if (p.buffs.some((b) => b.id === 'elixir_fury' && b.expiresAt > now)) flags |= 32;
      if (p.buffs.some((b) => b.id === 'elixir_iron' && b.expiresAt > now)) flags |= 64;

      allPlayerSnaps.set(p.id, {
        id: p.id,
        x: Math.round(p.x * 100) / 100,
        z: Math.round(p.z * 100) / 100,
        dir: Math.round(p.dir * 100) / 100,
        hp: Math.round(p.hp),
        maxHp: p.computed.maxHp,
        res: Math.round(p.res),
        maxRes: p.computed.maxResource,
        shield: Math.round(p.shield),
        level: p.level,
        anim: p.anim,
        animT: p.animT,
        flags,
        zone: p.zone,
      });
    }

    const allMonsterSnaps: Array<{ m: ServerMonster; snap: MonsterSnap }> = [];
    for (const m of this.monsters.values()) {
      let status = 0;
      if (m.frozenUntil > now) status |= 1;
      if (m.chilledUntil > now) status |= 2;
      if (m.burnUntil > now) status |= 4;
      if (m.poisonUntil > now) status |= 8;
      if (m.markedUntil > now) status |= 16;
      if (m.sunderedUntil > now) status |= 32;
      if (m.stunnedUntil > now) status |= 64;
      if (m.immuneUntil > now) status |= 128;

      allMonsterSnaps.push({
        m,
        snap: {
          id: m.id,
          archetype: m.archetype,
          name: m.name,
          x: Math.round(m.x * 100) / 100,
          z: Math.round(m.z * 100) / 100,
          dir: Math.round(m.dir * 100) / 100,
          hp: Math.round(m.hp),
          maxHp: m.maxHp,
          level: m.level,
          isLeader: m.isLeader,
          isBoss: m.isBoss,
          bossPhase: m.isBoss ? m.bossPhase : undefined,
          affixes: m.affixes.length > 0 ? m.affixes : undefined,
          anim: m.anim,
          status,
        },
      });
    }

    const allProjSnaps: Array<{ pr: ServerProjectile; snap: ProjectileSnap }> = [];
    for (const pr of this.projectiles.values()) {
      allProjSnaps.push({
        pr,
        snap: {
          id: pr.id,
          kind: pr.kind,
          x: Math.round(pr.x * 100) / 100,
          z: Math.round(pr.z * 100) / 100,
          vx: Math.round(pr.vx * 10) / 10,
          vz: Math.round(pr.vz * 10) / 10,
          radius: pr.radius,
          element: pr.element,
          fromPlayer: pr.fromPlayer,
        },
      });
    }

    const allHazardSnaps: Array<{ hz: ServerHazard; snap: HazardSnap }> = [];
    for (const hz of this.hazards.values()) {
      const dur = Math.max(1, hz.expiresAt - hz.createdAt);
      allHazardSnaps.push({
        hz,
        snap: {
          id: hz.id,
          kind: hz.kind,
          x: Math.round(hz.x * 100) / 100,
          z: Math.round(hz.z * 100) / 100,
          tx: hz.tx !== undefined ? Math.round(hz.tx * 100) / 100 : undefined,
          tz: hz.tz !== undefined ? Math.round(hz.tz * 100) / 100 : undefined,
          radius: hz.radius,
          angle: Math.round(hz.angle * 100) / 100,
          progress: Math.min(1, Math.max(0, (now - hz.createdAt) / dur)),
          fromPlayer: hz.fromPlayer,
          label: hz.label,
        },
      });
    }

    for (const viewer of this.players.values()) {
      if (!viewer.ws) continue;

      const visPlayers: PlayerDynamicSnap[] = [];
      const newMetas: PlayerPublicMeta[] = [];

      for (const other of this.players.values()) {
        const sameTown = viewer.zone === 'town' && other.zone === 'town';
        const inView =
          other.id === viewer.id ||
          sameTown ||
          dist2(viewer.x, viewer.z, other.x, other.z) <= VIEW_RADIUS_SQ;
        if (!inView) continue;

        visPlayers.push(allPlayerSnaps.get(other.id)!);
        if (viewer.seenPlayerVersions.get(other.id) !== other.gearVersion) {
          viewer.seenPlayerVersions.set(other.id, other.gearVersion);
          newMetas.push({
            id: other.id,
            name: other.name,
            classId: other.classId,
            level: other.level,
            gear: other.gear,
            partyId: other.partyId,
            isShowcase: other.isShowcase,
          });
        }
      }

      const visMonsters: MonsterSnap[] = [];
      for (const entry of allMonsterSnaps) {
        if (entry.m.isBoss || dist2(viewer.x, viewer.z, entry.m.x, entry.m.z) <= VIEW_RADIUS_SQ) {
          visMonsters.push(entry.snap);
        }
      }

      const visProjs: ProjectileSnap[] = [];
      for (const entry of allProjSnaps) {
        if (dist2(viewer.x, viewer.z, entry.pr.x, entry.pr.z) <= VIEW_RADIUS_SQ) {
          visProjs.push(entry.snap);
        }
      }

      const visHazards: HazardSnap[] = [];
      for (const entry of allHazardSnaps) {
        if (dist2(viewer.x, viewer.z, entry.hz.x, entry.hz.z) <= VIEW_RADIUS_SQ) {
          visHazards.push(entry.snap);
        }
      }

      const visLoot: GroundLootSnap[] = [];
      for (const lt of this.loots.values()) {
        if (lt.showcaseOnly && !viewer.isShowcase) continue;
        if (dist2(viewer.x, viewer.z, lt.x, lt.z) <= VIEW_RADIUS_SQ) {
          visLoot.push({
            id: lt.id,
            x: Math.round(lt.x * 100) / 100,
            z: Math.round(lt.z * 100) / 100,
            kind: lt.kind,
            gold: lt.gold,
            potionKind: lt.potionKind,
            item: lt.item,
            ownerId: lt.ownerId,
            ownerUntil: lt.ownerUntil,
            createdAt: lt.createdAt,
          });
        }
      }

      const visEvents: CombatEvent[] = [];
      for (const ev of this.tickEvents) {
        if (dist2(viewer.x, viewer.z, ev.x, ev.z) <= VIEW_RADIUS_SQ * 1.15) {
          visEvents.push(ev.ev);
        }
      }

      const snapMsg: ServerMsg = {
        type: 'snapshot',
        serverTime: now,
        ackSeq: viewer.lastProcessedSeq,
        selfX: Math.round(viewer.x * 100) / 100,
        selfZ: Math.round(viewer.z * 100) / 100,
        selfMoveSpeed: Math.round(viewer.computed.moveSpeed * 100) / 100,
        players: visPlayers,
        playerMetas: newMetas.length > 0 ? newMetas : undefined,
        monsters: visMonsters,
        projectiles: visProjs,
        hazards: visHazards,
        loot: visLoot,
        events: visEvents,
        bossRespawnSec,
      };
      this.sendRaw(viewer.ws, snapMsg);

      if (viewer.privateDirty) {
        viewer.privateDirty = false;
        this.sendRaw(viewer.ws, { type: 'self_state', self: this.buildPrivateState(viewer, now) });
      }
    }
  }

  private buildPrivateState(p: ServerPlayer, now: number): SelfPrivateState {
    const cooldowns: Record<SkillSlot, number> = {
      lmb: Math.max(0, (p.cooldowns.lmb || 0) - now),
      rmb: Math.max(0, (p.cooldowns.rmb || 0) - now),
      q: Math.max(0, (p.cooldowns.q || 0) - now),
      w: Math.max(0, (p.cooldowns.w || 0) - now),
      e: Math.max(0, (p.cooldowns.e || 0) - now),
      r: Math.max(0, (p.cooldowns.r || 0) - now),
    };
    return {
      id: p.id,
      name: p.name,
      classId: p.classId,
      level: p.level,
      xp: p.xp,
      xpNext: xpForLevel(p.level),
      gold: p.gold,
      statPoints: p.statPoints,
      talentPoints: p.talentPoints,
      stats: p.stats,
      talents: p.talents,
      equipment: p.equipment,
      inventory: p.inventory,
      stash: p.stash,
      hpPotions: p.hpPotions,
      mpPotions: p.mpPotions,
      potionCdUntil: Math.max(0, p.potionCdUntil - now),
      cooldowns,
      buffs: p.buffs.filter((b) => b.expiresAt > now),
      unlockedWaystones: p.unlockedWaystones,
      kills: p.kills,
      bossKills: p.bossKills,
      deaths: p.deaths,
      computed: p.computed,
    };
  }

  private broadcastOnlineList(): void {
    const list: OnlinePlayerSummary[] = [];
    for (const p of this.players.values()) {
      list.push({
        id: p.id,
        name: p.name,
        classId: p.classId,
        level: p.level,
        zone: p.zone,
        partyId: p.partyId,
      });
    }
    for (const p of this.players.values()) {
      if (p.ws) this.sendRaw(p.ws, { type: 'online_list', players: list });
    }
  }

  private broadcastAnnouncement = (text: string, tone: 'gold' | 'crimson' | 'info'): void => {
    for (const p of this.players.values()) {
      if (p.ws) this.sendRaw(p.ws, { type: 'announcement', text, tone });
    }
  };

  private emitEvent = (x: number, z: number, ev: CombatEvent): void => {
    this.tickEvents.push({ x, z, ev });
  };

  private recalcPlayer = (p: ServerPlayer, now: number = Date.now()): void => {
    p.computed = computeCharacterStats(p.classId, p.level, p.stats, p.talents, p.equipment, p.buffs, now);
    if (p.hp > p.computed.maxHp) p.hp = p.computed.maxHp;
    if (p.res > p.computed.maxResource) p.res = p.computed.maxResource;
  };

  private toPersisted(p: ServerPlayer): PersistedCharacter {
    return {
      nameKey: p.nameKey,
      name: p.name,
      token: p.token,
      classId: p.classId,
      level: p.level,
      xp: p.xp,
      gold: p.gold,
      statPoints: p.statPoints,
      talentPoints: p.talentPoints,
      stats: p.stats,
      talents: p.talents,
      equipment: p.equipment,
      inventory: p.inventory,
      stash: p.stash,
      hpPotions: p.hpPotions,
      mpPotions: p.mpPotions,
      unlockedWaystones: p.unlockedWaystones,
      kills: p.kills,
      bossKills: p.bossKills,
      deaths: p.deaths,
      lastX: p.x,
      lastZ: p.z,
    };
  }

  private savePlayerNow = (p: ServerPlayer): void => {
    if (p.isShowcase) return;
    p.dirtySave = false;
    this.db.saveCharacter(this.toPersisted(p));
  };

  private saveAllDirty(forceAll: boolean): void {
    for (const p of this.players.values()) {
      if (p.isShowcase) continue;
      if (forceAll || p.dirtySave) {
        p.dirtySave = false;
        this.db.saveCharacter(this.toPersisted(p));
      }
    }
  }

  private sendToPlayer = (p: ServerPlayer, msg: unknown): void => {
    if (!p.ws) return;
    this.sendRaw(p.ws, msg);
  };

  private sendRaw(ws: ServerWebSocket<SocketData>, msg: unknown): void {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // Socket closed
    }
  }

  private makeCombatContext(now: number, dt: number): CombatContext {
    return {
      now,
      dt,
      players: this.players,
      monsters: this.monsters,
      projectiles: this.projectiles,
      hazards: this.hazards,
      loots: this.loots,
      parties: this.parties,
      nextId: this.nextId,
      emitEvent: this.emitEvent,
      sendToPlayer: this.sendToPlayer,
      broadcastAnnouncement: this.broadcastAnnouncement,
      recalcPlayer: (p) => this.recalcPlayer(p, now),
      savePlayerNow: this.savePlayerNow,
      onBossKilled: () => {
        this.bossRespawnAt = Date.now() + 70000;
      },
      spawnMonster: this.spawnMonster,
    };
  }

  private makeSocialContext(now: number): SocialContext {
    return {
      now,
      players: this.players,
      parties: this.parties,
      trades: this.trades,
      nextId: this.nextId,
      sendToPlayer: this.sendToPlayer,
      emitEvent: this.emitEvent,
      saveAtomicTrade: (a, b) => {
        if (a.isShowcase || b.isShowcase) return;
        a.dirtySave = false;
        b.dirtySave = false;
        this.db.saveAtomicPair(this.toPersisted(a), this.toPersisted(b));
      },
    };
  }
}
