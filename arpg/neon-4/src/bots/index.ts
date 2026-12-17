import { CLASSES } from '../shared/classes';
import { itemScore } from '../shared/items';
import { dist, isInsideTown } from '../shared/physics';
import type {
  ClassId,
  GroundLootSnap,
  MonsterSnap,
  SelfPrivateState,
  ServerMsg,
  SkillSlot,
} from '../shared/types';
import { MONSTER_CAMPS } from '../shared/world';

interface Args {
  port: number;
  count: number;
  seconds: number;
}

function parseArgs(argv: string[]): Args {
  let port = 3000;
  let count = 4;
  let seconds = 30;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--port' && argv[i + 1]) port = Number(argv[++i]);
    else if (a.startsWith('--port=')) port = Number(a.slice(7));
    else if (a === '--count' && argv[i + 1]) count = Number(argv[++i]);
    else if (a.startsWith('--count=')) count = Number(a.slice(7));
    else if (a === '--seconds' && argv[i + 1]) seconds = Number(argv[++i]);
    else if (a.startsWith('--seconds=')) seconds = Number(a.slice(7));
  }
  return {
    port: Number.isFinite(port) && port > 0 ? port : 3000,
    count: Number.isFinite(count) && count > 0 ? Math.floor(count) : 4,
    seconds: Number.isFinite(seconds) && seconds > 0 ? seconds : 30,
  };
}

const stats = {
  joined: 0,
  kills: 0,
  loot: 0,
  deaths: 0,
  errors: 0,
};

const CLASS_LIST: ClassId[] = ['ironbound', 'weaver', 'nightstalker'];
const BARROW_CAMPS = MONSTER_CAMPS.filter((c) => c.zone === 'barrow');

class BotClient {
  private ws: WebSocket | null = null;
  private id: string | null = null;
  private self: SelfPrivateState | null = null;
  private x = 0;
  private z = 68;
  private hp = 150;
  private maxHp = 150;
  private res = 100;
  private dead = false;
  private seq = 0;
  private monsters: MonsterSnap[] = [];
  private loot: GroundLootSnap[] = [];
  private mode: 'leave_town' | 'hunt' | 'return_town' = 'leave_town';
  private campIdx: number;
  private myKills = 0;
  private myLoots = 0;
  private returnedOnce = false;
  private lastCastAt = 0;
  private lastPickupAt = 0;
  private localCdUntil: Record<SkillSlot, number> = { lmb: 0, rmb: 0, q: 0, w: 0, e: 0, r: 0 };
  private lastX = 0;
  private lastZ = 68;
  private stuckTicks = 0;
  private closed = false;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private idx: number,
    private port: number,
    private runEndAt: number,
    private runTag: string
  ) {
    this.campIdx = idx % BARROW_CAMPS.length;
  }

  public start(): void {
    const ws = new WebSocket(`ws://127.0.0.1:${this.port}/ws`);
    this.ws = ws;

    ws.onopen = () => {
      const cls = CLASS_LIST[this.idx % CLASS_LIST.length];
      const name = `Bot_${this.runTag}_${this.idx}`;
      this.send({ type: 'join', name, classId: cls });
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as ServerMsg;
        this.onMessage(msg);
      } catch {
        stats.errors++;
      }
    };

    ws.onerror = () => {
      if (!this.closed) stats.errors++;
    };

    ws.onclose = () => {
      if (this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
    };
  }

  public stop(): void {
    this.closed = true;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    try {
      this.ws?.close();
    } catch {}
  }

  private send(obj: unknown): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(obj));
    }
  }

  private onMessage(msg: ServerMsg): void {
    const now = Date.now();
    if (msg.type === 'welcome') {
      this.id = msg.id;
      this.self = msg.self;
      this.x = msg.x;
      this.z = msg.z;
      this.hp = msg.self.computed.maxHp;
      this.maxHp = msg.self.computed.maxHp;
      this.res = msg.self.computed.maxResource;
      stats.joined++;
      this.timer = setInterval(() => this.tick(), 60);
    } else if (msg.type === 'self_state') {
      this.self = msg.self;
      for (const s of ['lmb', 'rmb', 'q', 'w', 'e', 'r'] as SkillSlot[]) {
        this.localCdUntil[s] = now + (msg.self.cooldowns[s] || 0);
      }
      this.autoUpgrade();
    } else if (msg.type === 'snapshot') {
      this.x = msg.selfX;
      this.z = msg.selfZ;
      this.monsters = msg.monsters;
      this.loot = msg.loot;
      const me = msg.players.find((p) => p.id === this.id);
      if (me) {
        const wasDead = this.dead;
        this.hp = me.hp;
        this.maxHp = me.maxHp;
        this.res = me.res;
        this.dead = me.anim === 6;
        if (!wasDead && this.dead) {
          stats.deaths++;
          setTimeout(() => {
            if (!this.closed) this.send({ type: 'respawn' });
          }, 250);
        }
      }
    } else if (msg.type === 'kill_credit') {
      stats.kills++;
      this.myKills++;
    } else if (msg.type === 'loot_acquired') {
      stats.loot++;
      this.myLoots++;
    } else if (msg.type === 'error') {
      if (msg.code === 'NAME_IN_USE' || msg.message.includes('Malformed') || msg.message.includes('Rate limit')) {
        stats.errors++;
      }
    }
  }

  private autoUpgrade(): void {
    if (!this.self) return;
    if (this.self.statPoints > 0) {
      const stat =
        this.self.classId === 'ironbound' ? 'might' : this.self.classId === 'weaver' ? 'arcana' : 'agility';
      this.send({ type: 'spend_stat', stat });
    }
    if (this.self.talentPoints > 0) {
      const cls = CLASSES[this.self.classId];
      for (const t of cls.talents) {
        if (this.self.level >= t.reqLevel && (this.self.talents[t.id] || 0) < t.maxRank) {
          this.send({ type: 'spend_talent', talentId: t.id });
          break;
        }
      }
    }
    for (const it of this.self.inventory) {
      const eq = this.self.equipment[it.slot];
      if (!eq || itemScore(it, this.self.classId) > itemScore(eq, this.self.classId) + 3) {
        this.send({ type: 'equip', itemId: it.id });
        break;
      }
    }
  }

  private tick(): void {
    if (this.closed || !this.self || this.dead) return;
    const now = Date.now();
    const timeLeftMs = this.runEndAt - now;

    // Drink potions when needed
    if (this.hp < this.maxHp * 0.5 && this.self.hpPotions > 0 && this.self.potionCdUntil <= 0) {
      this.send({ type: 'use_potion', kind: 'hp' });
    }

    // Stuck detection
    if (dist(this.x, this.z, this.lastX, this.lastZ) < 0.08) {
      this.stuckTicks++;
    } else {
      this.stuckTicks = 0;
    }
    this.lastX = this.x;
    this.lastZ = this.z;

    // Return to town after fighting & looting (or in final 4s so every bot completes the full loop!)
    const shouldReturnNow =
      (!this.returnedOnce && timeLeftMs < 4000 && !isInsideTown(this.x, this.z)) ||
      (!this.returnedOnce && this.myKills >= 2 && this.myLoots >= 1) ||
      this.self.inventory.length >= 18 ||
      (this.hp < this.maxHp * 0.25 && this.self.hpPotions === 0);

    if (shouldReturnNow && this.mode !== 'return_town') {
      this.mode = 'return_town';
    }

    if (this.mode === 'return_town') {
      if (isInsideTown(this.x, this.z)) {
        this.returnedOnce = true;
        if (this.self.inventory.length > 0) {
          this.send({ type: 'vendor_sell_junk' });
        }
        if (this.hp >= this.maxHp * 0.85 && timeLeftMs > 5000) {
          this.campIdx = (this.campIdx + 1) % BARROW_CAMPS.length;
          this.mode = 'leave_town';
        }
        return;
      }
      if (this.z < 18 || timeLeftMs < 3000) {
        this.send({ type: 'town_portal' });
      } else if (Math.abs(this.x) > 5.0 && this.z < 46) {
        this.moveToward(0, 41);
      } else {
        this.moveToward(0, 56);
      }
      return;
    }

    if (this.mode === 'leave_town') {
      if (isInsideTown(this.x, this.z)) {
        // Steer cleanly past the central Waystone (0, 64) toward the wide Northern Gate (0, 45)
        if (this.z > 61 && Math.abs(this.x) < 2.6) {
          this.moveToward(this.idx % 2 === 0 ? -3.8 : 3.8, 58);
        } else if (this.z > 50 && Math.abs(this.x) > 4.2) {
          this.moveToward(0, 50);
        } else {
          this.moveToward(0, 38);
        }
        return;
      }
      this.mode = 'hunt';
    }

    // Loot nearby drops immediately!
    const nearestLoot = this.findNearestLoot(12.5);
    if (nearestLoot && this.self.inventory.length < 26) {
      const dl = dist(this.x, this.z, nearestLoot.x, nearestLoot.z);
      if (dl <= 3.9) {
        if (now - this.lastPickupAt > 180) {
          this.lastPickupAt = now;
          this.send({ type: 'pickup', lootId: nearestLoot.id });
        }
      } else {
        this.moveToward(nearestLoot.x, nearestLoot.z);
      }
      return;
    }

    // Hunt monsters!
    const target = this.findNearestMonster(28);
    if (target) {
      const dm = dist(this.x, this.z, target.x, target.z);
      const preferredRange = this.self.classId === 'ironbound' ? 2.4 : 8.5;

      if (dm > preferredRange + 0.6) {
        this.moveToward(target.x, target.z);
      } else if (this.self.classId !== 'ironbound' && dm < 3.4) {
        this.moveToward(this.x + (this.x - target.x), this.z + (this.z - target.z));
      }

      if (dm <= preferredRange + 2.4 && now - this.lastCastAt > 240) {
        const cls = CLASSES[this.self.classId];
        const slots: SkillSlot[] = ['r', 'q', 'w', 'rmb', 'e', 'lmb'];
        for (const sl of slots) {
          const sk = cls.skills[sl];
          if (this.self.level < sk.unlockLevel) continue;
          if (this.res < sk.resourceCost) continue;
          if (now < (this.localCdUntil[sl] || 0)) continue;
          if (sl === 'q' && this.self.classId === 'weaver' && dm > 5.2) continue;
          if (sl === 'rmb' && this.self.classId === 'ironbound' && dm > 3.6) continue;
          if (sl === 'lmb' && this.self.classId === 'ironbound' && dm > 3.2) continue;

          this.lastCastAt = now;
          this.localCdUntil[sl] = now + Math.max(280, Math.round(sk.cooldownMs * 0.85));
          this.send({ type: 'cast', slot: sl, tx: target.x, tz: target.z, targetId: target.id });
          break;
        }
      }
    } else {
      // Patrol toward assigned Barrow camp
      const camp = BARROW_CAMPS[this.campIdx];
      if (dist(this.x, this.z, camp.x, camp.z) < 4.5) {
        this.campIdx = (this.campIdx + 1) % BARROW_CAMPS.length;
      } else {
        this.moveToward(camp.x, camp.z);
      }
    }
  }

  private findNearestMonster(maxR: number): MonsterSnap | null {
    let best: MonsterSnap | null = null;
    let bd = maxR;
    for (const m of this.monsters) {
      if (m.hp <= 0 || m.archetype === 'training_dummy' || m.isBoss) continue;
      const d = dist(this.x, this.z, m.x, m.z);
      if (d < bd) {
        bd = d;
        best = m;
      }
    }
    return best;
  }

  private findNearestLoot(maxR: number): GroundLootSnap | null {
    const now = Date.now();
    let best: GroundLootSnap | null = null;
    let bd = maxR;
    for (const lt of this.loot) {
      if (lt.ownerId && lt.ownerId !== this.id && lt.ownerUntil && lt.ownerUntil > now) continue;
      const d = dist(this.x, this.z, lt.x, lt.z);
      if (d < bd) {
        bd = d;
        best = lt;
      }
    }
    return best;
  }

  private moveToward(tx: number, tz: number): void {
    let dx = tx - this.x;
    let dz = tz - this.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.2) return;
    dx /= d;
    dz /= d;
    if (this.stuckTicks >= 4) {
      const ang = (this.idx % 2 === 0 ? 1 : -1) * 1.15;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const rx = dx * ca - dz * sa;
      const rz = dx * sa + dz * ca;
      dx = rx;
      dz = rz;
    }
    this.send({
      type: 'input',
      seq: ++this.seq,
      dx,
      dz,
      dir: Math.atan2(dx, dz),
      dt: 0.06,
    });
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const runEndAt = Date.now() + args.seconds * 1000;
  const runTag = Math.random().toString(36).slice(2, 6);
  const bots: BotClient[] = [];

  const staggerMs = Math.min(40, Math.max(10, Math.floor(1200 / Math.max(1, args.count))));

  for (let i = 0; i < args.count; i++) {
    const b = new BotClient(i, args.port, runEndAt, runTag);
    bots.push(b);
    b.start();
    await Bun.sleep(staggerMs);
  }

  const remaining = Math.max(200, runEndAt - Date.now());
  await Bun.sleep(remaining);

  for (const b of bots) b.stop();
  await Bun.sleep(250);

  console.log(JSON.stringify(stats));
  process.exit(0);
}

main();
