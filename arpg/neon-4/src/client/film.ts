import { itemScore } from '../shared/items';
import { dist, isInsideTown } from '../shared/physics';
import type { MonsterSnap, SkillSlot } from '../shared/types';
import { BOSS_CENTER, WAYSTONES } from '../shared/world';
import type { GameNet } from './net';
import type { PanelController } from './ui/panels';

/**
 * Autonomous pro-player AI for ?film=1 (60-second showcase).
 * Uses strictly the real WebSocket client interface (movement, skills, pickups, equip, waystones, town portal, chat).
 */
export class FilmDirector {
  private startedAt = 0;
  private stage:
    | 'login'
    | 'town_greet'
    | 'leave_gate'
    | 'barrow_fight'
    | 'barrow_equip'
    | 'ossuary_fight'
    | 'bastion_march'
    | 'boss_fight'
    | 'boss_loot'
    | 'town_victory' = 'login';
  private stageSince = 0;
  private saidGreet = false;
  private openedInvOnce = false;
  private equippedBarrowLoot = false;
  private warpedOssuary = false;
  private warpedBastion = false;
  private openedPortalHome = false;
  private linkedVictory = false;
  private lastCastAt = 0;
  private lastPickupAt = 0;
  private lastMoveSendAt = 0;
  private prevPosX = 0;
  private prevPosZ = 58;
  private stuckCount = 0;
  public cameraOrbitExtra = 0;

  constructor(
    private net: GameNet,
    private panels: PanelController,
    private triggerJoin: () => void,
    private startAudio: () => void
  ) {}

  public begin(): void {
    this.startedAt = performance.now();
    this.stageSince = this.startedAt;
    this.startAudio();
  }

  public tick(now: number, dt: number): void {
    const elapsed = (now - this.startedAt) / 1000;
    const stageSec = (now - this.stageSince) / 1000;

    if (this.stage === 'login') {
      if (elapsed >= 1.2) {
        this.triggerJoin();
        this.setStage('town_greet', now);
      }
      return;
    }

    const self = this.net.selfState;
    const dyn = this.net.getSelfDynamic();
    if (!self || !dyn) return;

    if (dyn.anim === 6) {
      this.net.send({ type: 'respawn' });
      return;
    }

    // Smart pro-player potion drinking!
    if (dyn.hp / Math.max(1, dyn.maxHp) < 0.55 && self.hpPotions > 0 && self.potionCdUntil <= 0) {
      this.net.send({ type: 'use_potion', kind: 'hp' });
    }
    if (dyn.res / Math.max(1, dyn.maxRes) < 0.25 && self.mpPotions > 0 && self.potionCdUntil <= 0) {
      this.net.send({ type: 'use_potion', kind: 'mp' });
    }
    if (self.statPoints > 0) this.net.send({ type: 'spend_stat', stat: 'might' });

    const pos = this.net.getSelfRenderPos();

    // STAGE 1: Town greeting & rallying companions (1.2s -> 4.6s)
    if (this.stage === 'town_greet') {
      if (!this.saidGreet && stageSec > 0.9) {
        this.saidGreet = true;
        this.net.send({ type: 'chat', channel: 'party', text: 'Onward through the Iron Gate — to the Barrow!' });
        this.net.send({ type: 'emote', kind: 'cheer' });
      }
      if (stageSec > 1.8) {
        this.steerToward(0, 49, now);
      }
      if (stageSec > 3.2) {
        this.setStage('leave_gate', now);
      }
      return;
    }

    // STAGE 2: Stride through the Northern Iron Gate into Weeping Barrow (4.6s -> 8.2s)
    if (this.stage === 'leave_gate') {
      this.steerToward(0, 31, now);
      if (pos.z < 36 || stageSec > 4.0) {
        this.setStage('barrow_fight', now);
      }
      return;
    }

    // STAGE 3: Barrow Pack Combat & Leader Loot Drop (8.2s -> 18.5s)
    if (this.stage === 'barrow_fight') {
      const bestLoot = this.findNearbyValuableLoot(pos.x, pos.z, 13);
      if (bestLoot) {
        if (dist(pos.x, pos.z, bestLoot.x, bestLoot.z) <= 3.8) {
          if (now - this.lastPickupAt > 240) {
            this.lastPickupAt = now;
            this.net.send({ type: 'pickup', lootId: bestLoot.id });
          }
        } else {
          this.steerToward(bestLoot.x, bestLoot.z, now);
          return;
        }
      }

      if (self.inventory.length > 0 && stageSec > 5.0 && !this.equippedBarrowLoot) {
        this.setStage('barrow_equip', now);
        return;
      }

      const target = this.findBestMonster(pos.x, pos.z, 26);
      if (target) {
        this.fightMonster(target, pos.x, pos.z, now, false);
      } else {
        this.steerToward(14, 14, now);
      }

      if (elapsed > 15.5) {
        if (self.inventory.length > 0 && !this.equippedBarrowLoot) this.setStage('barrow_equip', now);
        else this.setStage('ossuary_fight', now);
      }
      return;
    }

    // STAGE 4: Briefly open Gear panel, equip best upgrade so 3D weapon visibly transforms!
    if (this.stage === 'barrow_equip') {
      if (!this.openedInvOnce) {
        this.openedInvOnce = true;
        this.panels.forceOpen('inventory');
      }
      if (!this.equippedBarrowLoot && stageSec > 0.8) {
        this.equippedBarrowLoot = true;
        const best = [...self.inventory].sort((a, b) => itemScore(b, self.classId) - itemScore(a, self.classId))[0];
        if (best) this.net.send({ type: 'equip', itemId: best.id });
      }
      if (stageSec > 2.0) {
        this.panels.closeAll();
        this.setStage('ossuary_fight', now);
      }
      return;
    }

    // STAGE 5: Sunken Ossuary Escalation (17.5s -> 25.5s)
    if (this.stage === 'ossuary_fight') {
      if (!this.warpedOssuary) {
        const bws = WAYSTONES.find((w) => w.zone === 'barrow')!;
        if (isInsideTown(pos.x, pos.z) || dist(pos.x, pos.z, bws.x, bws.z) <= 8.8) {
          this.warpedOssuary = true;
          this.net.send({ type: 'waystone_travel', zone: 'ossuary' });
          return;
        }
        // Quick Town Portal -> instant Waystone jump to Ossuary!
        this.net.send({ type: 'town_portal' });
        return;
      }

      const target = this.findBestMonster(pos.x, pos.z, 26);
      if (target) {
        this.fightMonster(target, pos.x, pos.z, now, false);
      } else {
        this.steerToward(-10, -46, now);
      }

      if (elapsed > 25.0) {
        this.setStage('bastion_march', now);
      }
      return;
    }

    // STAGE 6: Cinder Bastion Volcanic Ramparts -> Storm the Obsidian Sanctum! (25s -> 30s)
    if (this.stage === 'bastion_march') {
      if (!this.warpedBastion) {
        const ows = WAYSTONES.find((w) => w.zone === 'ossuary')!;
        if (isInsideTown(pos.x, pos.z) || dist(pos.x, pos.z, ows.x, ows.z) <= 9.2) {
          this.warpedBastion = true;
          this.net.send({ type: 'waystone_travel', zone: 'bastion' });
          return;
        }
        this.net.send({ type: 'town_portal' });
        return;
      }

      // Stride straight through the obsidian gate into Malakor's Sanctum!
      if (pos.z > -136) {
        this.steerToward(0, -146, now);
        // Use Earthshatter Leap forward to cross the gate heroically!
        if (pos.z < -123 && (self.cooldowns.w || 0) <= 100 && now - this.lastCastAt > 500) {
          this.lastCastAt = now;
          this.net.send({ type: 'cast', slot: 'w', tx: 0, tz: -136 });
        }
      } else {
        this.net.send({ type: 'film_command', action: 'sync_party' });
        this.setStage('boss_fight', now);
      }
      return;
    }

    // STAGE 7: CLIMAX — Malakor, the Eclipse Sovereign 3-Phase Boss Fight! (35s -> 53s)
    if (this.stage === 'boss_fight') {
      const boss = this.findBoss();
      if (!boss || boss.hp <= 0) {
        this.setStage('boss_loot', now);
        return;
      }

      // Rush into Golden Safe Rune during Phase 3 Cataclysm Nova!
      const safeRune = this.net.hazards.find((h) => h.kind === 'safe_rune');
      if (safeRune && dist(pos.x, pos.z, safeRune.x, safeRune.z) > safeRune.radius - 0.6) {
        this.steerToward(safeRune.x, safeRune.z, now);
        return;
      }

      // Sidestep imminent red telegraph circles
      const danger = this.net.hazards.find(
        (h) =>
          !h.fromPlayer &&
          h.kind === 'telegraph_circle' &&
          !h.label?.includes('CATACLYSM') &&
          dist(pos.x, pos.z, h.x, h.z) < h.radius + 0.5
      );
      if (danger) {
        const ax = pos.x - danger.x || 1;
        const az = pos.z - danger.z || 1;
        this.steerToward(pos.x + ax * 4, pos.z + az * 4, now);
        return;
      }

      // Shatter Eclipse Pylons during Phase 2!
      const pylons = Array.from(this.net.monsters.values())
        .map((e) => e.snap)
        .filter((m) => m.archetype === 'eclipse_pylon' && m.hp > 0)
        .sort((a, b) => dist(pos.x, pos.z, a.x, a.z) - dist(pos.x, pos.z, b.x, b.z));
      const target = pylons[0] || boss;
      if (target === boss && (boss.status & 128) !== 0) {
        // Wait briefly if boss is still immune while pylons spawn
        this.steerToward(BOSS_CENTER.x + 8, BOSS_CENTER.z - 5, now);
      } else {
        this.fightMonster(target, pos.x, pos.z, now, true);
      }

      if (elapsed > 53.5) {
        this.setStage('boss_loot', now);
      }
      return;
    }

    // STAGE 8: Collect Malakor's Legendary Loot & Equip -> Town Portal Home!
    if (this.stage === 'boss_loot') {
      const leg = this.findNearbyValuableLoot(pos.x, pos.z, 18);
      if (leg && stageSec < 2.4) {
        if (dist(pos.x, pos.z, leg.x, leg.z) <= 3.8) {
          if (now - this.lastPickupAt > 200) {
            this.lastPickupAt = now;
            this.net.send({ type: 'pickup', lootId: leg.id });
          }
        } else {
          this.steerToward(leg.x, leg.z, now);
        }
        return;
      }

      const legInv = self.inventory.find((i) => i.rarity === 'legendary');
      if (legInv) this.net.send({ type: 'equip', itemId: legInv.id });

      if (!this.openedPortalHome) {
        this.openedPortalHome = true;
        this.net.send({ type: 'town_portal' });
        this.setStage('town_victory', now);
      }
      return;
    }

    // STAGE 9: Triumphant Return to Lanternhold Square — Show Off Gear & Link Legendary in Chat! (54s -> 60s)
    if (this.stage === 'town_victory') {
      if (dist(pos.x, pos.z, 0, 58.5) > 2.2 && stageSec < 2.2) {
        this.steerToward(0, 58.5, now);
      } else {
        this.cameraOrbitExtra = Math.sin(stageSec * 0.65) * 0.4;
        if (!this.linkedVictory && stageSec > 0.7) {
          this.linkedVictory = true;
          const legEq = self.equipment.weapon || Object.values(self.equipment)[0];
          this.net.send({
            type: 'chat',
            channel: 'global',
            text: 'Malakor has fallen! Claimed in the Obsidian Sanctum:',
            linkItemId: legEq?.id,
          });
          this.net.send({ type: 'emote', kind: 'cheer' });
        }
      }
    }
  }

  private setStage(s: FilmDirector['stage'], now: number): void {
    this.stage = s;
    this.stageSince = now;
    this.stuckCount = 0;
  }

  private steerToward(tx: number, tz: number, now: number): void {
    const gap = now - this.lastMoveSendAt;
    if (gap < 48) return;
    const stepDt = Math.min(0.11, Math.max(0.05, gap / 1000));
    this.lastMoveSendAt = now;

    const pos = this.net.getSelfRenderPos();
    if (dist(pos.x, pos.z, this.prevPosX, this.prevPosZ) < 0.08) {
      this.stuckCount++;
    } else {
      this.stuckCount = 0;
    }
    this.prevPosX = pos.x;
    this.prevPosZ = pos.z;

    let dx = tx - pos.x;
    let dz = tz - pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.35) return;
    dx /= d;
    dz /= d;

    // Obstacle sidestep if ever clipped by a plinth or pillar!
    if (this.stuckCount >= 3) {
      const ang = this.stuckCount % 6 < 3 ? 1.25 : -1.25;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const rx = dx * ca - dz * sa;
      const rz = dx * sa + dz * ca;
      dx = rx;
      dz = rz;
    }

    const dir = Math.atan2(dx, dz);
    this.net.sendMoveInput(dx, dz, dir, stepDt);
  }

  private findBestMonster(px: number, pz: number, maxR: number): MonsterSnap | null {
    let best: MonsterSnap | null = null;
    let bestScore = -1e9;
    for (const ent of this.net.monsters.values()) {
      const m = ent.snap;
      if (m.hp <= 0 || m.archetype === 'training_dummy') continue;
      const d = dist(px, pz, m.x, m.z);
      if (d > maxR) continue;
      let sc = -d;
      if (m.archetype === 'eclipse_pylon') sc += 40;
      else if (m.isBoss) sc += 25;
      else if (m.isLeader) sc += 14;
      if (sc > bestScore) {
        bestScore = sc;
        best = m;
      }
    }
    return best;
  }

  private findBoss(): MonsterSnap | null {
    for (const ent of this.net.monsters.values()) {
      if (ent.snap.isBoss) return ent.snap;
    }
    return null;
  }

  private findNearbyValuableLoot(px: number, pz: number, maxR: number) {
    let best = null;
    let bestScore = -1;
    for (const lt of this.net.loot) {
      const d = dist(px, pz, lt.x, lt.z);
      if (d > maxR) continue;
      const score =
        lt.kind === 'item'
          ? lt.item?.rarity === 'legendary'
            ? 100
            : lt.item?.rarity === 'epic'
              ? 60
              : lt.item?.rarity === 'rare'
                ? 40
                : 15
          : 5;
      if (score > bestScore) {
        bestScore = score;
        best = lt;
      }
    }
    return best;
  }

  private fightMonster(m: MonsterSnap, px: number, pz: number, now: number, isBossFight: boolean): void {
    const self = this.net.selfState;
    const dyn = this.net.getSelfDynamic();
    if (!self || !dyn) return;
    const d = dist(px, pz, m.x, m.z);

    if (d > 2.8) {
      this.steerToward(m.x, m.z, now);
    }

    if (now - this.lastCastAt < 230) return;

    const skillCosts: Record<SkillSlot, number> = { lmb: 0, rmb: 18, q: 28, w: 22, e: 25, r: 35 };
    const tryOrder: SkillSlot[] = isBossFight
      ? ['e', 'r', 'w', 'q', 'rmb', 'lmb']
      : d > 4.5
        ? ['w', 'e', 'q', 'rmb', 'lmb']
        : ['q', 'rmb', 'e', 'r', 'lmb'];

    for (const slot of tryOrder) {
      if ((self.cooldowns[slot] || 0) > 120) continue;
      if (dyn.res < skillCosts[slot]) continue;
      if (slot === 'w' && d < 3.4) continue;
      if ((slot === 'lmb' || slot === 'rmb' || slot === 'q') && d > 3.9) continue;
      this.lastCastAt = now;
      this.net.send({ type: 'cast', slot, tx: m.x, tz: m.z, targetId: m.id });
      return;
    }
  }
}
