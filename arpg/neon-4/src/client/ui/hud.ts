import { CLASSES } from '../../shared/classes';
import { RARITY_COLORS } from '../../shared/items';
import { PACK_AFFIX_NAMES } from '../../shared/monsters';
import type {
  ChatMessage,
  CombatEvent,
  GroundLootSnap,
  ItemData,
  MonsterSnap,
  PartyInfo,
  PlayerDynamicSnap,
  PlayerPublicMeta,
  SelfPrivateState,
  SkillSlot,
} from '../../shared/types';
import { BOSS_CENTER, BOX_OBSTACLES, TOWN_BOUNDS, WAYSTONES, WORLD_BOUNDS, ZONES } from '../../shared/world';
import type { IsometricEngine } from '../renderer/engine';
import { renderIconSvg } from '../renderer/icons';
import type { GameNet } from '../net';

interface FloatingText {
  x: number;
  y: number;
  z: number;
  text: string;
  cls: string;
  createdAt: number;
  duration: number;
  el: HTMLDivElement;
}

interface SpeechBubble {
  entityId: string;
  text: string;
  expiresAt: number;
  el: HTMLDivElement;
}

export class HudController {
  private worldOverlay = document.getElementById('world-overlay')!;
  private lowHpEl = document.getElementById('low-hp-vignette')!;
  private partyHudEl = document.getElementById('party-hud')!;
  private targetBarEl = document.getElementById('target-bar')!;
  private bossBarEl = document.getElementById('boss-bar')!;
  private announceEl = document.getElementById('announcement-banner')!;
  private zoneNameEl = document.getElementById('zone-name')!;
  private zoneSubEl = document.getElementById('zone-sub')!;
  private minimapCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;
  private minimapCtx = this.minimapCanvas.getContext('2d')!;
  private chatLogEl = document.getElementById('chat-log')!;
  private skillSlotsRow = document.getElementById('skill-slots-row')!;
  private buffBarEl = document.getElementById('buff-bar')!;
  private hpFillEl = document.getElementById('hp-orb-fill')!;
  private hpShieldEl = document.getElementById('hp-orb-shield')!;
  private hpTextEl = document.getElementById('hp-orb-text')!;
  private resGlassEl = document.getElementById('res-orb-glass')!;
  private resFillEl = document.getElementById('res-orb-fill')!;
  private resTextEl = document.getElementById('res-orb-text')!;
  private xpFillEl = document.getElementById('xp-bar-fill')!;
  private xpTextEl = document.getElementById('xp-bar-text')!;
  private potHpCount = document.getElementById('pot-hp-count')!;
  private potMpCount = document.getElementById('pot-mp-count')!;
  private deathOverlay = document.getElementById('death-overlay')!;
  private toastStack = document.getElementById('toast-stack')!;

  private floats: FloatingText[] = [];
  private bubbles = new Map<string, SpeechBubble>();
  private lootEls = new Map<string, HTMLDivElement>();
  private entityLabelEls = new Map<string, HTMLDivElement>();
  private skillElMap = new Map<SkillSlot, { slot: HTMLDivElement; cd: HTMLDivElement }>();
  private builtClassId: string | null = null;
  private announceTimer: ReturnType<typeof setTimeout> | null = null;

  public hoveredMonsterId: string | null = null;
  public onClickLoot?: (lootId: string) => void;
  public onClickNpc?: (role: string) => void;
  public onClickPlayer?: (playerId: string, clientX: number, clientY: number) => void;
  public onCastSkillBtn?: (slot: SkillSlot) => void;
  public onShowItemTooltip?: (item: ItemData, x: number, y: number) => void;
  public onShowSkillTooltip?: (slot: SkillSlot, x: number, y: number) => void;
  public onHideTooltip?: () => void;

  public showAnnouncement(text: string, tone: 'gold' | 'crimson' | 'info'): void {
    this.announceEl.textContent = text;
    this.announceEl.className = tone === 'crimson' ? 'crimson' : '';
    this.announceEl.classList.remove('hidden');
    if (this.announceTimer) clearTimeout(this.announceTimer);
    this.announceTimer = setTimeout(() => this.announceEl.classList.add('hidden'), 5200);
  }

  public addToast(html: string, durationMs = 4500, interactive = false): HTMLDivElement {
    const div = document.createElement('div');
    div.className = 'toast-card';
    div.innerHTML = html;
    this.toastStack.appendChild(div);
    if (!interactive || durationMs > 0) {
      setTimeout(() => div.remove(), durationMs);
    }
    return div;
  }

  public addChatMessage(msg: ChatMessage): void {
    const div = document.createElement('div');
    div.className = `chat-line ch-${msg.channel}`;
    const prefix =
      msg.channel === 'system'
        ? ''
        : `[${msg.channel.toUpperCase()}] ${msg.senderName || 'Hero'}: `;
    div.appendChild(document.createTextNode(prefix + msg.text));

    if (msg.linkedItem) {
      const it = msg.linkedItem;
      const span = document.createElement('span');
      span.className = 'chat-item-link';
      span.style.color = RARITY_COLORS[it.rarity];
      span.textContent = ` [${it.name}]`;
      span.onmouseenter = (e) => this.onShowItemTooltip?.(it, e.clientX, e.clientY);
      span.onmousemove = (e) => this.onShowItemTooltip?.(it, e.clientX, e.clientY);
      span.onmouseleave = () => this.onHideTooltip?.();
      div.appendChild(span);
    }

    this.chatLogEl.appendChild(div);
    while (this.chatLogEl.children.length > 65) {
      this.chatLogEl.firstChild?.remove();
    }
    this.chatLogEl.scrollTop = this.chatLogEl.scrollHeight;

    // Show floating speech bubble above speaker!
    if (msg.senderId && msg.channel !== 'system') {
      this.showSpeechBubble(msg.senderId, msg.text + (msg.linkedItem ? ` [${msg.linkedItem.name}]` : ''));
    }
  }

  public showSpeechBubble(entityId: string, text: string): void {
    const existing = this.bubbles.get(entityId);
    if (existing) existing.el.remove();
    const el = document.createElement('div');
    el.className = 'speech-bubble';
    el.textContent = text;
    this.worldOverlay.appendChild(el);
    this.bubbles.set(entityId, { entityId, text, expiresAt: performance.now() + 4200, el });
  }

  private lastImmuneFloatAt = 0;

  public spawnCombatFloat(ev: CombatEvent): void {
    if (ev.type === 'damage') {
      if (ev.text === 'IMMUNE') {
        const now = performance.now();
        if (now - this.lastImmuneFloatAt < 550) return;
        this.lastImmuneFloatAt = now;
      }
      const text = ev.text ? `${ev.text}` : `${ev.value}${ev.crit ? '!' : ''}`;
      this.pushFloat(ev.x, 1.9, ev.z, text, ev.crit ? 'crit' : '', 850);
    } else if (ev.type === 'heal' && ev.value) {
      this.pushFloat(ev.x, 2.0, ev.z, `+${ev.value}`, 'heal', 850);
    } else if (ev.type === 'level_up') {
      this.pushFloat(ev.x, 2.6, ev.z, ev.text || 'LEVEL UP!', 'levelup', 1700);
    } else if (ev.type === 'emote' && ev.entityId && ev.text) {
      this.showSpeechBubble(ev.entityId, ev.text);
    }
  }

  private pushFloat(x: number, y: number, z: number, text: string, cls: string, duration: number): void {
    if (this.floats.length > 48) {
      const oldest = this.floats.shift();
      oldest?.el.remove();
    }
    const el = document.createElement('div');
    el.className = `float-dmg ${cls}`;
    el.textContent = text;
    this.worldOverlay.appendChild(el);
    this.floats.push({
      x: x + (Math.random() - 0.5) * 0.6,
      y,
      z: z + (Math.random() - 0.5) * 0.6,
      text,
      cls,
      createdAt: performance.now(),
      duration,
      el,
    });
  }

  public syncSelfHud(self: SelfPrivateState, dyn: PlayerDynamicSnap | null, pingMs: number, onlineCount: number): void {
    // Build skill buttons once per class
    if (this.builtClassId !== self.classId) {
      this.builtClassId = self.classId;
      this.resGlassEl.className = `orb-glass res-orb ${self.classId}`;
      this.skillSlotsRow.innerHTML = '';
      this.skillElMap.clear();
      const cls = CLASSES[self.classId];
      for (const slot of ['lmb', 'rmb', 'q', 'w', 'e', 'r'] as SkillSlot[]) {
        const sk = cls.skills[slot];
        const div = document.createElement('div');
        div.className = 'skill-slot';
        div.innerHTML = `<span class="key-tag">${sk.keyLabel}</span>${renderIconSvg(sk.icon, 42)}`;
        const cd = document.createElement('div');
        cd.className = 'skill-cd-overlay hidden';
        div.appendChild(cd);
        div.onclick = () => this.onCastSkillBtn?.(slot);
        div.onmouseenter = (e) => this.onShowSkillTooltip?.(slot, e.clientX, e.clientY);
        div.onmousemove = (e) => this.onShowSkillTooltip?.(slot, e.clientX, e.clientY);
        div.onmouseleave = () => this.onHideTooltip?.();
        this.skillSlotsRow.appendChild(div);
        this.skillElMap.set(slot, { slot: div, cd });
      }
    }

    const hp = dyn ? dyn.hp : self.computed.maxHp;
    const maxHp = dyn ? dyn.maxHp : self.computed.maxHp;
    const shield = dyn ? dyn.shield : 0;
    const res = dyn ? dyn.res : self.computed.maxResource;
    const maxRes = dyn ? dyn.maxRes : self.computed.maxResource;

    const hpPct = Math.max(0, Math.min(100, (hp / Math.max(1, maxHp)) * 100));
    const shPct = Math.max(0, Math.min(100, (shield / Math.max(1, maxHp)) * 100));
    const resPct = Math.max(0, Math.min(100, (res / Math.max(1, maxRes)) * 100));

    this.hpFillEl.style.height = `${hpPct}%`;
    this.hpShieldEl.style.height = `${shPct}%`;
    this.hpTextEl.textContent = shield > 0 ? `${hp}+${shield}` : `${hp} / ${maxHp}`;
    this.resFillEl.style.height = `${resPct}%`;
    this.resTextEl.textContent = `${res} / ${maxRes}`;

    // Danger red vignette pulse when HP < 32%!
    if (hp > 0 && hp / Math.max(1, maxHp) < 0.32) {
      this.lowHpEl.classList.add('danger');
      this.lowHpEl.style.opacity = '0.85';
    } else {
      this.lowHpEl.classList.remove('danger');
      this.lowHpEl.style.opacity = '0';
    }

    // Death screen
    this.deathOverlay.classList.toggle('hidden', !dyn || dyn.anim !== 6);

    // XP bar
    const xpPct = Math.min(100, (self.xp / Math.max(1, self.xpNext)) * 100);
    this.xpFillEl.style.width = `${xpPct}%`;
    const ptsText = self.statPoints + self.talentPoints > 0 ? ` · +${self.statPoints + self.talentPoints} PTS!` : '';
    this.xpTextEl.textContent = `Lv. ${self.level} ${CLASSES[self.classId].name} · ${self.xp} / ${self.xpNext} XP · ${self.gold}g${ptsText}`;

    // Highlight Talents button when points available
    const talentBtn = document.querySelector('#quick-buttons button[data-panel="talents"]');
    if (talentBtn) talentBtn.classList.toggle('has-points', self.statPoints > 0 || self.talentPoints > 0);

    // Potions
    this.potHpCount.textContent = String(self.hpPotions);
    this.potMpCount.textContent = String(self.mpPotions);

    // Skill unlock / cooldown badges
    const cls = CLASSES[self.classId];
    for (const [slot, refs] of this.skillElMap) {
      const sk = cls.skills[slot];
      const locked = self.level < sk.unlockLevel;
      refs.slot.classList.toggle('locked', locked);
      const rem = self.cooldowns[slot] || 0;
      if (locked) {
        refs.cd.classList.remove('hidden');
        refs.cd.textContent = `L${sk.unlockLevel}`;
      } else if (rem > 250) {
        refs.cd.classList.remove('hidden');
        refs.cd.textContent = (rem / 1000).toFixed(1);
      } else {
        refs.cd.classList.add('hidden');
      }
    }

    // Buff pills
    const now = Date.now();
    this.buffBarEl.innerHTML = self.buffs
      .filter((b) => b.expiresAt > now)
      .slice(0, 6)
      .map((b) => `<span class="buff-pill ${b.positive ? '' : 'neg'}">${b.name} ${Math.ceil((b.expiresAt - now) / 1000)}s</span>`)
      .join('');

    // Zone banner
    const zone = dyn ? dyn.zone : 'town';
    const zmeta = ZONES[zone];
    this.zoneNameEl.textContent = zmeta.name;
    this.zoneSubEl.innerHTML = `${zmeta.levelRange} · <span>${pingMs} ms</span> · <span>${onlineCount} online</span>`;
  }

  public syncPartyHud(party: PartyInfo | null, selfId: string | null): void {
    if (!party || party.members.length === 0) {
      this.partyHudEl.innerHTML = '';
      return;
    }
    this.partyHudEl.innerHTML = party.members
      .filter((m) => m.id !== selfId)
      .map((m) => {
        const pct = Math.max(0, Math.min(100, (m.hp / Math.max(1, m.maxHp)) * 100));
        return `<div class="party-member-card">
          <div class="party-member-top"><span>${m.name}</span><span>Lv.${m.level}</span></div>
          <div class="party-member-zone">${CLASSES[m.classId].name} · ${ZONES[m.zone].name}</div>
          <div class="mini-bar-bg"><div class="mini-bar-fill" style="width:${pct}%"></div></div>
        </div>`;
      })
      .join('');
  }

  public updateWorldOverlays(engine: IsometricEngine, net: GameNet): void {
    const now = performance.now();

    // 1. Update floating combat numbers
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      const p = (now - f.createdAt) / f.duration;
      if (p >= 1) {
        f.el.remove();
        this.floats.splice(i, 1);
        continue;
      }
      const scr = engine.worldToScreen(f.x, f.y + p * 2.1, f.z);
      f.el.style.left = `${scr.x}px`;
      f.el.style.top = `${scr.y}px`;
      f.el.style.opacity = String(1 - Math.pow(p, 2));
    }

    // 2. Update Speech Bubbles
    for (const [id, b] of this.bubbles) {
      if (now >= b.expiresAt) {
        b.el.remove();
        this.bubbles.delete(id);
        continue;
      }
      const pl = net.players.get(id);
      if (!pl) {
        b.el.style.display = 'none';
        continue;
      }
      const scr = engine.worldToScreen(pl.renderX, 3.0, pl.renderZ);
      b.el.style.display = scr.visible ? 'block' : 'none';
      b.el.style.left = `${scr.x}px`;
      b.el.style.top = `${scr.y}px`;
    }

    // 3. Update NPC & Other Player Nameplates
    const activeLabels = new Set<string>();
    const selfPos = net.getSelfRenderPos();

    for (const npc of engine.world.npcMeshes) {
      if (Math.hypot(npc.x - selfPos.x, npc.z - selfPos.z) > 34) continue;
      const key = `npc_${npc.id}`;
      activeLabels.add(key);
      let el = this.entityLabelEls.get(key);
      if (!el) {
        el = document.createElement('div');
        el.className = 'world-label npc';
        el.textContent = `${npc.name} · ${npc.title.split('·')[0].trim()}`;
        el.onclick = (e) => {
          e.stopPropagation();
          this.onClickNpc?.(npc.role);
        };
        this.worldOverlay.appendChild(el);
        this.entityLabelEls.set(key, el);
      }
      const scr = engine.worldToScreen(npc.x, 2.75, npc.z);
      el.style.display = scr.visible ? 'block' : 'none';
      el.style.left = `${scr.x}px`;
      el.style.top = `${scr.y}px`;
    }

    for (const [id, ent] of net.players) {
      if (id === net.selfId || !ent.meta) continue;
      if (Math.hypot(ent.renderX - selfPos.x, ent.renderZ - selfPos.z) > 34) continue;
      const key = `pl_${id}`;
      activeLabels.add(key);
      let el = this.entityLabelEls.get(key);
      const isParty = !!(net.party && ent.meta.partyId === net.party.id);
      if (!el) {
        el = document.createElement('div');
        el.onclick = (e) => {
          e.stopPropagation();
          this.onClickPlayer?.(id, e.clientX, e.clientY);
        };
        this.worldOverlay.appendChild(el);
        this.entityLabelEls.set(key, el);
      }
      el.className = `world-label player ${isParty ? 'party' : ''}`;
      el.textContent = `${ent.meta.name} (Lv.${ent.snap.level})`;
      const scr = engine.worldToScreen(ent.renderX, 2.55, ent.renderZ);
      el.style.display = scr.visible ? 'block' : 'none';
      el.style.left = `${scr.x}px`;
      el.style.top = `${scr.y}px`;
    }

    for (const [key, el] of this.entityLabelEls) {
      if (key.startsWith('mhp_')) continue;
      if (!activeLabels.has(key)) {
        el.remove();
        this.entityLabelEls.delete(key);
      }
    }

    // 3b. Floating mini HP bars over damaged monsters & Pack Leaders
    const activeMobBars = new Set<string>();
    for (const [id, ent] of net.monsters) {
      const m = ent.snap;
      if (m.hp <= 0 || m.isBoss || m.archetype === 'training_dummy') continue;
      if (m.hp >= m.maxHp && !m.isLeader && m.archetype !== 'eclipse_pylon') continue;
      if (Math.hypot(ent.renderX - selfPos.x, ent.renderZ - selfPos.z) > 28) continue;
      const key = `mhp_${id}`;
      activeMobBars.add(key);
      let el = this.entityLabelEls.get(key);
      if (!el) {
        el = document.createElement('div');
        el.className = `mob-hp-float ${m.isLeader ? 'leader' : ''}`;
        el.innerHTML = '<div></div>';
        this.worldOverlay.appendChild(el);
        this.entityLabelEls.set(key, el);
      }
      const pct = Math.max(0, Math.min(100, (m.hp / Math.max(1, m.maxHp)) * 100));
      (el.firstElementChild as HTMLElement).style.width = `${pct}%`;
      const scr = engine.worldToScreen(ent.renderX, m.isLeader ? 3.1 : 2.35, ent.renderZ);
      el.style.display = scr.visible ? 'block' : 'none';
      el.style.left = `${scr.x}px`;
      el.style.top = `${scr.y}px`;
    }
    for (const [key, el] of this.entityLabelEls) {
      if (key.startsWith('mhp_') && !activeMobBars.has(key)) {
        el.remove();
        this.entityLabelEls.delete(key);
      }
    }

    // 4. Clickable Ground Loot Nameplates (Diablo-style with crisp vertical de-overlap!)
    const activeLoot = new Set<string>();
    const placedPills: Array<{ el: HTMLDivElement; x: number; y: number }> = [];
    for (const lt of net.loot) {
      if (Math.hypot(lt.x - selfPos.x, lt.z - selfPos.z) > 28) continue;
      activeLoot.add(lt.id);
      let el = this.lootEls.get(lt.id);
      if (!el) {
        el = document.createElement('div');
        el.className = 'loot-pill';
        if (lt.kind === 'gold') {
          el.style.color = '#ffd552';
          el.style.borderColor = '#b88f28';
          el.textContent = `${lt.gold} Gold`;
        } else if (lt.kind === 'potion') {
          el.style.color = lt.potionKind === 'mp' ? '#6ec4ff' : '#ff6b78';
          el.style.borderColor = el.style.color;
          el.textContent = lt.potionKind === 'mp' ? 'Aether Vial' : 'Crimson Flask';
        } else if (lt.item) {
          const col = RARITY_COLORS[lt.item.rarity];
          el.style.color = col;
          el.style.borderColor = col;
          el.textContent = lt.item.rarity === 'legendary' ? `★ ${lt.item.name}` : lt.item.name;
          el.onmouseenter = (e) => this.onShowItemTooltip?.(lt.item!, e.clientX, e.clientY);
          el.onmousemove = (e) => this.onShowItemTooltip?.(lt.item!, e.clientX, e.clientY);
          el.onmouseleave = () => this.onHideTooltip?.();
        }
        el.onclick = (e) => {
          e.stopPropagation();
          this.onClickLoot?.(lt.id);
        };
        this.worldOverlay.appendChild(el);
        this.lootEls.set(lt.id, el);
      }
      const scr = engine.worldToScreen(lt.x, 1.05, lt.z);
      if (!scr.visible) {
        el.style.display = 'none';
        continue;
      }
      el.style.display = 'block';
      let py = scr.y;
      for (let pass = 0; pass < 6; pass++) {
        let bumped = false;
        for (const other of placedPills) {
          if (Math.abs(other.x - scr.x) < 128 && Math.abs(other.y - py) < 25) {
            py = other.y - 26;
            bumped = true;
          }
        }
        if (!bumped) break;
      }
      placedPills.push({ el, x: scr.x, y: py });
      el.style.left = `${scr.x}px`;
      el.style.top = `${py}px`;
    }
    for (const [id, el] of this.lootEls) {
      if (!activeLoot.has(id)) {
        el.remove();
        this.lootEls.delete(id);
      }
    }

    // 5. Boss & Target Health Bars
    let bossSnap: MonsterSnap | null = null;
    for (const ent of net.monsters.values()) {
      if (ent.snap.isBoss && ent.snap.hp > 0 && Math.hypot(ent.renderX - selfPos.x, ent.renderZ - selfPos.z) < 34) {
        bossSnap = ent.snap;
        break;
      }
    }
    if (bossSnap) {
      this.bossBarEl.classList.remove('hidden');
      const pct = Math.max(0, Math.min(100, (bossSnap.hp / Math.max(1, bossSnap.maxHp)) * 100));
      const immuneTag = (bossSnap.status & 128) !== 0 ? ' · [ECLIPSE SHIELD — DESTROY PYLONS!]' : '';
      this.bossBarEl.innerHTML = `
        <div class="target-head">
          <span class="target-name boss">${bossSnap.name} — Phase ${bossSnap.bossPhase || 1}${immuneTag}</span>
          <span>${bossSnap.hp} / ${bossSnap.maxHp}</span>
        </div>
        <div class="target-hp-bg">
          <div class="target-hp-fill boss" style="width:${pct}%"></div>
          <div class="boss-phase-mark" style="left:30%"></div>
          <div class="boss-phase-mark" style="left:65%"></div>
        </div>
      `;
    } else {
      this.bossBarEl.classList.add('hidden');
    }

    // Hovered or nearest damaged monster bar
    let targetSnap: MonsterSnap | null = this.hoveredMonsterId ? net.monsters.get(this.hoveredMonsterId)?.snap ?? null : null;
    if (targetSnap && (targetSnap.hp <= 0 || targetSnap.isBoss)) targetSnap = null;
    if (!targetSnap) {
      let bestD = 16;
      for (const ent of net.monsters.values()) {
        const m = ent.snap;
        if (m.isBoss || m.hp <= 0 || m.archetype === 'training_dummy') continue;
        if (m.hp < m.maxHp || m.isLeader) {
          const d = Math.hypot(ent.renderX - selfPos.x, ent.renderZ - selfPos.z);
          if (d < bestD) {
            bestD = d;
            targetSnap = m;
          }
        }
      }
    }
    if (targetSnap) {
      this.targetBarEl.classList.remove('hidden');
      const pct = Math.max(0, Math.min(100, (targetSnap.hp / Math.max(1, targetSnap.maxHp)) * 100));
      const affHtml = (targetSnap.affixes || [])
        .map((a) => `<span style="color:${PACK_AFFIX_NAMES[a].color}">${PACK_AFFIX_NAMES[a].label}</span>`)
        .join(' · ');
      this.targetBarEl.innerHTML = `
        <div class="target-head">
          <span class="target-name ${targetSnap.isLeader ? 'leader' : ''}">${targetSnap.isLeader ? '★ ' : ''}${targetSnap.name} (Lv.${targetSnap.level})</span>
          <span>${targetSnap.hp} / ${targetSnap.maxHp}</span>
        </div>
        <div class="target-hp-bg"><div class="target-hp-fill" style="width:${pct}%"></div></div>
        ${affHtml ? `<div class="target-affixes">${affHtml}</div>` : ''}
      `;
    } else {
      this.targetBarEl.classList.add('hidden');
    }

    // 6. Real-Time Minimap Radar
    this.drawMinimap(net, selfPos.x, selfPos.z);
  }

  private drawMinimap(net: GameNet, sx: number, sz: number): void {
    const ctx = this.minimapCtx;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    const scale = 1.6; // pixels per world unit
    const cx = w / 2;
    const cy = h / 2;
    const toX = (wx: number) => cx + (wx - sx) * scale;
    const toY = (wz: number) => cy + (wz - sz) * scale;

    ctx.fillStyle = '#121318';
    ctx.fillRect(0, 0, w, h);

    // Zone tints
    const drawZoneRect = (zMin: number, zMax: number, fill: string) => {
      ctx.fillStyle = fill;
      ctx.fillRect(0, toY(zMin), w, (zMax - zMin) * scale);
    };
    drawZoneRect(-172, -130, 'rgba(95, 22, 42, 0.45)');
    drawZoneRect(-130, -76, 'rgba(95, 36, 18, 0.35)');
    drawZoneRect(-76, -14, 'rgba(26, 62, 68, 0.35)');
    drawZoneRect(-14, 46, 'rgba(34, 48, 32, 0.35)');
    ctx.fillStyle = 'rgba(135, 102, 54, 0.35)';
    ctx.fillRect(toX(TOWN_BOUNDS.minX), toY(TOWN_BOUNDS.minZ), (TOWN_BOUNDS.maxX - TOWN_BOUNDS.minX) * scale, (TOWN_BOUNDS.maxZ - TOWN_BOUNDS.minZ) * scale);

    // Obstacles
    for (const b of BOX_OBSTACLES) {
      ctx.fillStyle = b.kind === 'lava_chasm' ? '#d94816' : '#4a4540';
      ctx.fillRect(toX(b.x - b.hw), toY(b.z - b.hd), b.hw * 2 * scale, b.hd * 2 * scale);
    }

    // Waystones (cyan diamonds)
    for (const ws of WAYSTONES) {
      const px = toX(ws.x);
      const py = toY(ws.z);
      ctx.fillStyle = '#5ec6ff';
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Legendary/Rare loot stars
    for (const lt of net.loot) {
      if (lt.kind === 'item' && lt.item && (lt.item.rarity === 'legendary' || lt.item.rarity === 'epic')) {
        ctx.fillStyle = RARITY_COLORS[lt.item.rarity];
        ctx.fillRect(toX(lt.x) - 2, toY(lt.z) - 2, 4, 4);
      }
    }

    // Monsters
    for (const ent of net.monsters.values()) {
      if (ent.snap.hp <= 0 || ent.snap.archetype === 'training_dummy') continue;
      ctx.fillStyle = ent.snap.isBoss ? '#ff2b38' : ent.snap.isLeader ? '#ffd247' : '#d6534b';
      const r = ent.snap.isBoss ? 4.5 : ent.snap.isLeader ? 3.2 : 2.1;
      ctx.beginPath();
      ctx.arc(toX(ent.renderX), toY(ent.renderZ), r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Other players & party
    for (const [id, ent] of net.players) {
      if (id === net.selfId) continue;
      const isParty = !!(net.party && ent.meta?.partyId === net.party.id);
      ctx.fillStyle = isParty ? '#4df59b' : '#66b5ff';
      ctx.beginPath();
      ctx.arc(toX(ent.renderX), toY(ent.renderZ), isParty ? 3.5 : 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Boss sanctum marker
    ctx.strokeStyle = 'rgba(255,60,60,0.65)';
    ctx.beginPath();
    ctx.arc(toX(BOSS_CENTER.x), toY(BOSS_CENTER.z), 4, 0, Math.PI * 2);
    ctx.stroke();

    // Self arrow at center
    ctx.fillStyle = '#ffe994';
    ctx.beginPath();
    ctx.arc(cx, cy, 3.8, 0, Math.PI * 2);
    ctx.fill();
  }
}
