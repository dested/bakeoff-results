import { lerpAngle, stepMovement } from '../shared/physics';
import type {
  ChatMessage,
  ClassId,
  ClientMsg,
  CombatEvent,
  GroundLootSnap,
  HazardSnap,
  ItemData,
  MonsterSnap,
  OnlinePlayerSummary,
  PartyInfo,
  PlayerDynamicSnap,
  PlayerPublicMeta,
  ProjectileSnap,
  SelfPrivateState,
  ServerMsg,
  TradeState,
} from '../shared/types';

interface PendingInput {
  seq: number;
  dx: number;
  dz: number;
  dt: number;
  speed: number;
}

interface InterpState<T> {
  prevX: number;
  prevZ: number;
  prevDir: number;
  prevAt: number;
  currX: number;
  currZ: number;
  currDir: number;
  currAt: number;
  renderX: number;
  renderZ: number;
  renderDir: number;
  snap: T;
  meta?: PlayerPublicMeta;
}

/**
 * Network + Client-Side Prediction + Server Reconciliation + Smooth 100ms Entity Interpolation.
 * Guarantees crisp zero-stutter movement even on a connection with 100ms+ latency!
 */
export class GameNet {
  private ws: WebSocket | null = null;
  public connected = false;
  public selfId: string | null = null;
  public selfState: SelfPrivateState | null = null;
  public pingMs = 0;
  public bossRespawnSec = 0;

  // Client-side predicted self coordinates + smooth reconciliation error blend
  public predX = 0;
  public predZ = 68;
  public predDir = Math.PI;
  public visualOffsetX = 0;
  public visualOffsetZ = 0;
  private selfMoveSpeed = 7.5;
  private inputSeq = 0;
  private pendingInputs: PendingInput[] = [];

  // Buffered remote entities
  public players = new Map<string, InterpState<PlayerDynamicSnap>>();
  public playerMetas = new Map<string, PlayerPublicMeta>();
  public monsters = new Map<string, InterpState<MonsterSnap>>();
  public projectiles: ProjectileSnap[] = [];
  public hazards: HazardSnap[] = [];
  public loot: GroundLootSnap[] = [];
  public onlineList: OnlinePlayerSummary[] = [];
  public party: PartyInfo | null = null;
  public trade: TradeState | null = null;

  // Callbacks to UI / Audio / Renderer
  public onWelcome?: (self: SelfPrivateState) => void;
  public onError?: (message: string, code?: string) => void;
  public onSelfUpdate?: (self: SelfPrivateState) => void;
  public onCombatEvents?: (events: CombatEvent[]) => void;
  public onChat?: (msg: ChatMessage) => void;
  public onAnnouncement?: (text: string, tone: 'gold' | 'crimson' | 'info') => void;
  public onLootAcquired?: (kind: 'item' | 'gold' | 'potion', name: string, rarity?: string) => void;
  public onPartyInvite?: (partyId: string, fromName: string) => void;
  public onTradeRequest?: (tradeId: string, fromName: string) => void;
  public onTradeUpdate?: (trade: TradeState | null, reason?: string) => void;
  public onInspect?: (data: Extract<ServerMsg, { type: 'inspect_result' }>) => void;
  public onOnlineList?: (list: OnlinePlayerSummary[]) => void;
  public onPartyUpdate?: (party: PartyInfo | null) => void;
  public onDisconnect?: () => void;

  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private lastJoinPayload: { name: string; classId: ClassId; film?: boolean } | null = null;

  public connectAndJoin(name: string, classId: ClassId, film: boolean = false): void {
    this.lastJoinPayload = { name, classId, film };
    if (this.ws) {
      try {
        this.ws.close();
      } catch {}
    }

    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${proto}://${location.host}/ws`);
    this.ws = ws;

    ws.onopen = () => {
      this.connected = true;
      const savedToken = !film ? localStorage.getItem(`vm_tok_${name.trim().toLowerCase()}`) || undefined : undefined;
      this.send({ type: 'join', name, classId, token: savedToken, film });
      if (this.pingTimer) clearInterval(this.pingTimer);
      this.pingTimer = setInterval(() => {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
          this.send({ type: 'ping', t: performance.now() });
        }
      }, 2000);
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as ServerMsg;
        this.handleServerMsg(msg);
      } catch {}
    };

    ws.onclose = () => {
      this.connected = false;
      if (this.pingTimer) {
        clearInterval(this.pingTimer);
        this.pingTimer = null;
      }
      this.onDisconnect?.();
    };
  }

  public send(msg: ClientMsg): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  /**
   * Called each tick when the player moves; applies immediate client-side prediction
   * using the exact shared deterministic physics step, and queues the input for reconciliation.
   */
  public sendMoveInput(dx: number, dz: number, dir: number | undefined, dt: number): void {
    if (!this.selfId || !this.connected) return;
    const seq = ++this.inputSeq;
    const clampedDt = Math.min(0.1, Math.max(0.005, dt));
    const res = stepMovement(this.predX, this.predZ, dx, dz, this.selfMoveSpeed, clampedDt, 0.65, true);
    this.predX = res.x;
    this.predZ = res.z;
    if (dir !== undefined) this.predDir = dir;
    else if (res.moved) this.predDir = Math.atan2(dx, dz);

    this.pendingInputs.push({ seq, dx, dz, dt: clampedDt, speed: this.selfMoveSpeed });
    if (this.pendingInputs.length > 45) this.pendingInputs.shift();

    this.send({ type: 'input', seq, dx, dz, dir: this.predDir, dt: clampedDt });
  }

  private handleServerMsg(msg: ServerMsg): void {
    switch (msg.type) {
      case 'welcome':
        this.selfId = msg.id;
        this.selfState = msg.self;
        this.predX = msg.x;
        this.predZ = msg.z;
        this.visualOffsetX = 0;
        this.visualOffsetZ = 0;
        this.selfMoveSpeed = msg.self.computed.moveSpeed;
        this.bossRespawnSec = msg.bossRespawnSec;
        this.pendingInputs = [];
        if (this.lastJoinPayload && !this.lastJoinPayload.film) {
          try {
            localStorage.setItem(`vm_tok_${msg.self.name.toLowerCase()}`, msg.token);
            localStorage.setItem('vm_last_name', msg.self.name);
            localStorage.setItem('vm_last_class', msg.self.classId);
          } catch {}
        }
        this.onWelcome?.(msg.self);
        return;

      case 'pong':
        this.pingMs = Math.round(performance.now() - msg.t);
        return;

      case 'error':
        this.onError?.(msg.message, msg.code);
        return;

      case 'self_state':
        this.selfState = msg.self;
        this.selfMoveSpeed = msg.self.computed.moveSpeed;
        this.onSelfUpdate?.(msg.self);
        return;

      case 'snapshot':
        this.applySnapshot(msg);
        return;

      case 'chat_msg':
        this.onChat?.(msg.msg);
        return;

      case 'announcement':
        this.onAnnouncement?.(msg.text, msg.tone);
        return;

      case 'loot_acquired':
        this.onLootAcquired?.(msg.kind, msg.name, msg.rarity);
        return;

      case 'party_invite_received':
        this.onPartyInvite?.(msg.partyId, msg.fromName);
        return;

      case 'party_update':
        this.party = msg.party;
        this.onPartyUpdate?.(msg.party);
        return;

      case 'trade_request_received':
        this.onTradeRequest?.(msg.tradeId, msg.fromName);
        return;

      case 'trade_update':
        this.trade = msg.trade;
        this.onTradeUpdate?.(msg.trade, msg.reason);
        return;

      case 'inspect_result':
        this.onInspect?.(msg);
        return;

      case 'online_list':
        this.onlineList = msg.players;
        this.onOnlineList?.(msg.players);
        return;
    }
  }

  private applySnapshot(msg: Extract<ServerMsg, { type: 'snapshot' }>): void {
    const now = performance.now();
    this.bossRespawnSec = msg.bossRespawnSec;
    this.selfMoveSpeed = msg.selfMoveSpeed;

    // 1. Reconcile self prediction smoothly against authoritative server position!
    this.pendingInputs = this.pendingInputs.filter((inp) => inp.seq > msg.ackSeq);
    let reconX = msg.selfX;
    let reconZ = msg.selfZ;
    for (const inp of this.pendingInputs) {
      const r = stepMovement(reconX, reconZ, inp.dx, inp.dz, this.selfMoveSpeed, inp.dt, 0.65, true);
      reconX = r.x;
      reconZ = r.z;
    }
    const errX = this.predX - reconX;
    const errZ = this.predZ - reconZ;
    const errDist = Math.hypot(errX, errZ);
    if (errDist > 3.2) {
      // Teleport / Blink / Leap / Town Portal -> snap cleanly
      this.predX = reconX;
      this.predZ = reconZ;
      this.visualOffsetX = 0;
      this.visualOffsetZ = 0;
    } else if (errDist > 0.05) {
      // Exponentially absorb small lag corrections without visible stutter!
      this.visualOffsetX += this.predX - reconX;
      this.visualOffsetZ += this.predZ - reconZ;
      this.predX = reconX;
      this.predZ = reconZ;
    }

    // 2. Update cached player public metas
    if (msg.playerMetas) {
      for (const meta of msg.playerMetas) {
        this.playerMetas.set(meta.id, meta);
      }
    }

    // 3. Update remote players interpolation buffers
    const seenP = new Set<string>();
    for (const ps of msg.players) {
      seenP.add(ps.id);
      const meta = this.playerMetas.get(ps.id);
      const existing = this.players.get(ps.id);
      if (!existing) {
        this.players.set(ps.id, {
          prevX: ps.x,
          prevZ: ps.z,
          prevDir: ps.dir,
          prevAt: now - 50,
          currX: ps.x,
          currZ: ps.z,
          currDir: ps.dir,
          currAt: now,
          renderX: ps.x,
          renderZ: ps.z,
          renderDir: ps.dir,
          snap: ps,
          meta,
        });
      } else {
        existing.prevX = existing.renderX;
        existing.prevZ = existing.renderZ;
        existing.prevDir = existing.renderDir;
        existing.prevAt = now;
        existing.currX = ps.x;
        existing.currZ = ps.z;
        existing.currDir = ps.dir;
        existing.currAt = now + 68; // smooth 68ms interpolation window absorbs 100ms jitter gracefully!
        existing.snap = ps;
        existing.meta = meta;
      }
    }
    for (const id of this.players.keys()) {
      if (!seenP.has(id)) this.players.delete(id);
    }

    // 4. Update monsters interpolation buffers
    const seenM = new Set<string>();
    for (const ms of msg.monsters) {
      seenM.add(ms.id);
      const existing = this.monsters.get(ms.id);
      if (!existing) {
        this.monsters.set(ms.id, {
          prevX: ms.x,
          prevZ: ms.z,
          prevDir: ms.dir,
          prevAt: now - 50,
          currX: ms.x,
          currZ: ms.z,
          currDir: ms.dir,
          currAt: now,
          renderX: ms.x,
          renderZ: ms.z,
          renderDir: ms.dir,
          snap: ms,
        });
      } else {
        const jump = Math.hypot(ms.x - existing.renderX, ms.z - existing.renderZ);
        if (jump > 6.5) {
          existing.prevX = ms.x;
          existing.prevZ = ms.z;
          existing.renderX = ms.x;
          existing.renderZ = ms.z;
        } else {
          existing.prevX = existing.renderX;
          existing.prevZ = existing.renderZ;
        }
        existing.prevDir = existing.renderDir;
        existing.prevAt = now;
        existing.currX = ms.x;
        existing.currZ = ms.z;
        existing.currDir = ms.dir;
        existing.currAt = now + 68;
        existing.snap = ms;
      }
    }
    for (const id of this.monsters.keys()) {
      if (!seenM.has(id)) this.monsters.delete(id);
    }

    this.projectiles = msg.projectiles;
    this.hazards = msg.hazards;
    this.loot = msg.loot;

    if (msg.events.length > 0) {
      this.onCombatEvents?.(msg.events);
    }
  }

  /**
   * Advances smooth interpolation for all entities & decays self reconciliation offset every frame.
   */
  public interpolateFrame(dt: number): void {
    const now = performance.now();
    const decay = Math.exp(-13 * dt);
    this.visualOffsetX *= decay;
    this.visualOffsetZ *= decay;
    if (Math.abs(this.visualOffsetX) < 0.002) this.visualOffsetX = 0;
    if (Math.abs(this.visualOffsetZ) < 0.002) this.visualOffsetZ = 0;

    for (const [id, ent] of this.players) {
      if (id === this.selfId) {
        ent.renderX = this.predX + this.visualOffsetX;
        ent.renderZ = this.predZ + this.visualOffsetZ;
        ent.renderDir = this.predDir;
        continue;
      }
      const span = Math.max(1, ent.currAt - ent.prevAt);
      const t = Math.min(1.25, Math.max(0, (now - ent.prevAt) / span));
      const clampedT = Math.min(1, t);
      ent.renderX = ent.prevX + (ent.currX - ent.prevX) * clampedT;
      ent.renderZ = ent.prevZ + (ent.currZ - ent.prevZ) * clampedT;
      ent.renderDir = lerpAngle(ent.prevDir, ent.currDir, clampedT);
    }

    for (const ent of this.monsters.values()) {
      const span = Math.max(1, ent.currAt - ent.prevAt);
      const t = Math.min(1, Math.max(0, (now - ent.prevAt) / span));
      ent.renderX = ent.prevX + (ent.currX - ent.prevX) * t;
      ent.renderZ = ent.prevZ + (ent.currZ - ent.prevZ) * t;
      ent.renderDir = lerpAngle(ent.prevDir, ent.currDir, t);
    }
  }

  public getSelfDynamic(): PlayerDynamicSnap | null {
    if (!this.selfId) return null;
    return this.players.get(this.selfId)?.snap ?? null;
  }

  public getSelfRenderPos(): { x: number; z: number } {
    return { x: this.predX + this.visualOffsetX, z: this.predZ + this.visualOffsetZ };
  }
}
