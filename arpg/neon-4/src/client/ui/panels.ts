import { CLASSES } from '../../shared/classes';
import {
  gambleCost,
  itemEffectivePower,
  itemScore,
  RARITY_COLORS,
  temperCost,
  VENDOR_OFFERS,
} from '../../shared/items';
import type {
  ClassId,
  EquipSlot,
  ItemData,
  SelfPrivateState,
  ServerMsg,
  SkillSlot,
  StatKey,
  TradeState,
} from '../../shared/types';
import { WAYSTONES, ZONES } from '../../shared/world';
import { renderIconSvg } from '../renderer/icons';
import type { GameNet } from '../net';

export type PanelId =
  | null
  | 'inventory'
  | 'talents'
  | 'social'
  | 'waystones'
  | 'blacksmith'
  | 'apothecary'
  | 'stash'
  | 'trade'
  | 'inspect';

const STAT_LABELS: Record<string, string> = {
  attackPower: 'Attack Power',
  spellPower: 'Spell Power',
  armor: 'Armor',
  maxHp: 'Max Health',
  maxResource: 'Max Resource',
  attackSpeed: 'Attack Speed %',
  moveSpeed: 'Move Speed %',
  critChance: 'Crit Chance %',
  critDamage: 'Crit Damage %',
  lifeOnHit: 'Life on Hit',
  cdr: 'Cooldown Red. %',
  magicFind: 'Magic Find %',
  might: 'Might',
  vitality: 'Vitality',
  arcana: 'Arcana',
  agility: 'Agility',
};

export class PanelController {
  public activePanel: PanelId = null;
  private modalLayer = document.getElementById('modal-layer')!;
  private tooltipEl = document.getElementById('tooltip')!;
  private contextMenu = document.getElementById('context-menu')!;
  private inspectData: Extract<ServerMsg, { type: 'inspect_result' }> | null = null;

  constructor(private net: GameNet, private onSoundClick: () => void) {
    document.addEventListener('click', () => this.hideContextMenu());
  }

  public openPanel(panel: PanelId): void {
    this.hideTooltip();
    this.activePanel = this.activePanel === panel ? null : panel;
    this.render();
  }

  public forceOpen(panel: PanelId): void {
    this.hideTooltip();
    this.activePanel = panel;
    this.render();
  }

  public closeAll(): void {
    this.activePanel = null;
    this.hideTooltip();
    this.hideContextMenu();
    this.modalLayer.innerHTML = '';
  }

  public showInspect(data: Extract<ServerMsg, { type: 'inspect_result' }>): void {
    this.inspectData = data;
    this.forceOpen('inspect');
  }

  public showPlayerContextMenu(playerId: string, name: string, clientX: number, clientY: number): void {
    this.contextMenu.innerHTML = `
      <div style="padding:4px 8px;font-size:12px;color:#e4c27a;border-bottom:1px solid rgba(200,160,90,0.3)">${name}</div>
      <button data-act="inspect">Inspect Gear</button>
      <button data-act="party">Invite to Party</button>
      <button data-act="trade">Request Trade</button>
    `;
    this.contextMenu.style.left = `${Math.min(window.innerWidth - 175, clientX)}px`;
    this.contextMenu.style.top = `${Math.min(window.innerHeight - 135, clientY)}px`;
    this.contextMenu.classList.remove('hidden');

    this.contextMenu.querySelectorAll('button').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const act = (btn as HTMLElement).dataset.act;
        if (act === 'inspect') this.net.send({ type: 'inspect', targetId: playerId });
        if (act === 'party') this.net.send({ type: 'party_invite', targetId: playerId });
        if (act === 'trade') this.net.send({ type: 'trade_request', targetId: playerId });
        this.hideContextMenu();
      };
    });
  }

  public hideContextMenu(): void {
    this.contextMenu.classList.add('hidden');
  }

  public showItemTooltip(item: ItemData, clientX: number, clientY: number, compareEquipped: boolean = true): void {
    const col = RARITY_COLORS[item.rarity];
    const eff = itemEffectivePower(item);
    const powerLabel = item.slot === 'weapon' ? 'Weapon Power' : item.slot === 'ring' || item.slot === 'amulet' ? 'Relic Power' : 'Armor';
    const temperStr = item.temper > 0 ? ` +${item.temper}` : '';

    let diffHtml = '';
    const self = this.net.selfState;
    if (compareEquipped && self) {
      const eq = self.equipment[item.slot];
      if (eq && eq.id !== item.id) {
        const diff = itemScore(item, self.classId) - itemScore(eq, self.classId);
        diffHtml =
          diff >= 0
            ? `<div class="tt-diff-pos" style="margin-top:6px">▲ Upgrade (+${diff} Rating vs Equipped)</div>`
            : `<div class="tt-diff-neg" style="margin-top:6px">▼ Downgrade (${diff} Rating vs Equipped)</div>`;
      } else if (!eq) {
        diffHtml = `<div class="tt-diff-pos" style="margin-top:6px">▲ Empty Slot Upgrade</div>`;
      }
    }

    this.tooltipEl.style.borderColor = col;
    this.tooltipEl.innerHTML = `
      <div class="tt-title" style="color:${col}">${item.name}${temperStr}</div>
      <div class="tt-sub">${item.rarity.toUpperCase()} ${item.baseType} · iLv.${item.itemLevel} · ${item.slot.toUpperCase()}</div>
      <div class="tt-power">${eff} ${powerLabel}${item.element ? ` · <span style="color:#ffae63">${item.element.toUpperCase()}</span>` : ''}</div>
      ${item.affixes.map((a) => `<div class="tt-affix">+${a.value} ${STAT_LABELS[a.stat] || a.stat}</div>`).join('')}
      ${item.legendaryDesc ? `<div class="tt-leg">★ ${item.legendaryDesc}</div>` : ''}
      ${item.flavor ? `<div class="tt-flavor">"${item.flavor}"</div>` : ''}
      ${diffHtml}
      <div class="tt-sub" style="margin-top:7px;margin-bottom:0">Sell Value: ${item.sellValue}g · Click to Equip · Shift+Click to Link</div>
    `;
    this.positionTooltip(clientX, clientY);
    this.tooltipEl.classList.remove('hidden');
  }

  public showSkillTooltip(slot: SkillSlot, clientX: number, clientY: number): void {
    const self = this.net.selfState;
    if (!self) return;
    const sk = CLASSES[self.classId].skills[slot];
    this.tooltipEl.style.borderColor = '#d4a656';
    this.tooltipEl.innerHTML = `
      <div class="tt-title" style="color:#ffe29c">${sk.name} [${sk.keyLabel}]</div>
      <div class="tt-sub">Unlocks Lv.${sk.unlockLevel} · Cooldown ${(sk.cooldownMs / 1000).toFixed(1)}s · Cost ${sk.resourceCost} ${CLASSES[self.classId].resourceName}</div>
      <div style="color:#e5d9c3">${sk.description}</div>
    `;
    this.positionTooltip(clientX, clientY);
    this.tooltipEl.classList.remove('hidden');
  }

  public hideTooltip(): void {
    this.tooltipEl.classList.add('hidden');
  }

  private positionTooltip(x: number, y: number): void {
    const w = 295;
    const h = 230;
    const left = x + 18 + w > window.innerWidth ? Math.max(8, x - w - 14) : x + 18;
    const top = y + 18 + h > window.innerHeight ? Math.max(8, window.innerHeight - h - 12) : y + 14;
    this.tooltipEl.style.left = `${left}px`;
    this.tooltipEl.style.top = `${top}px`;
  }

  public render(): void {
    if (!this.activePanel) {
      this.modalLayer.innerHTML = '';
      return;
    }
    const self = this.net.selfState;
    if (!self) return;

    if (this.activePanel === 'inventory') this.renderInventory(self);
    else if (this.activePanel === 'talents') this.renderTalents(self);
    else if (this.activePanel === 'social') this.renderSocial(self);
    else if (this.activePanel === 'waystones') this.renderWaystones(self);
    else if (this.activePanel === 'blacksmith') this.renderBlacksmith(self);
    else if (this.activePanel === 'apothecary') this.renderApothecary(self);
    else if (this.activePanel === 'stash') this.renderStash(self);
    else if (this.activePanel === 'trade') this.renderTrade(self);
    else if (this.activePanel === 'inspect') this.renderInspect();
  }

  private wrapPanel(title: string, bodyHtml: string): HTMLDivElement {
    this.modalLayer.innerHTML = `
      <div class="panel-window">
        <div class="panel-head">
          <h2>${title}</h2>
          <button class="panel-close" id="modal-close-btn">✕ Close [Esc]</button>
        </div>
        <div id="panel-body">${bodyHtml}</div>
      </div>
    `;
    const closeBtn = document.getElementById('modal-close-btn');
    if (closeBtn) closeBtn.onclick = () => this.closeAll();
    return document.getElementById('panel-body') as HTMLDivElement;
  }

  private makeItemCell(item: ItemData | undefined, label: string, onClick: (ev: MouseEvent) => void, compare = true): HTMLDivElement {
    const div = document.createElement('div');
    div.className = 'item-cell';
    if (item) {
      const col = RARITY_COLORS[item.rarity];
      div.style.borderColor = col;
      div.innerHTML = `
        ${renderIconSvg(item.slot, 34, col)}
        <div style="min-width:0">
          <div class="slot-label">${label}</div>
          <div class="item-title" style="color:${col};overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${item.name}${item.temper ? ` +${item.temper}` : ''}</div>
        </div>
      `;
      div.onmouseenter = (e) => this.showItemTooltip(item, e.clientX, e.clientY, compare);
      div.onmousemove = (e) => this.showItemTooltip(item, e.clientX, e.clientY, compare);
      div.onmouseleave = () => this.hideTooltip();
    } else {
      div.innerHTML = `
        ${renderIconSvg(label.toLowerCase(), 34, '#5e564a')}
        <div><div class="slot-label">${label}</div><div style="font-size:11px;color:#6b6257">Empty</div></div>
      `;
    }
    div.onclick = (e) => {
      this.onSoundClick();
      onClick(e);
    };
    return div;
  }

  private renderInventory(self: SelfPrivateState): void {
    const c = self.computed;
    const body = this.wrapPanel(
      `EQUIPMENT & PACK · ${self.gold} GOLD`,
      `<div class="inv-layout">
        <div>
          <div style="font-size:12px;color:#c9a663;margin-bottom:6px">EQUIPPED GEAR (Click to Unequip)</div>
          <div class="equip-grid" id="inv-equip-grid"></div>
          <div class="stat-summary">
            <div>Attack Power: <b>${c.attackPower}</b></div>
            <div>Spell Power: <b>${c.spellPower}</b></div>
            <div>Armor: <b>${c.armor}</b></div>
            <div>Crit Chance: <b>${Math.round(c.critChance * 100)}%</b></div>
            <div>Attack Spd: <b>${c.attackSpeed.toFixed(2)}x</b></div>
            <div>Move Spd: <b>${c.moveSpeed.toFixed(1)}</b></div>
            <div>Life on Hit: <b>${c.lifeOnHit}</b></div>
            <div>Magic Find: <b>+${Math.round(c.magicFind * 100)}%</b></div>
          </div>
        </div>
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
            <span style="font-size:12px;color:#c9a663">PACK (${self.inventory.length}/28 · Click to Equip · Shift+Click to Link in Chat)</span>
          </div>
          <div class="bag-grid" id="inv-bag-grid"></div>
        </div>
      </div>`
    );

    const eqGrid = body.querySelector('#inv-equip-grid')!;
    for (const slot of ['weapon', 'offhand', 'helm', 'armor', 'ring', 'amulet'] as EquipSlot[]) {
      const it = self.equipment[slot];
      eqGrid.appendChild(
        this.makeItemCell(
          it,
          slot.toUpperCase(),
          (e) => {
            if (!it) return;
            if (e.shiftKey) {
              this.net.send({ type: 'chat', channel: 'global', text: 'Check out my gear:', linkItemId: it.id });
            } else {
              this.net.send({ type: 'unequip', slot });
            }
          },
          false
        )
      );
    }

    const bagGrid = body.querySelector('#inv-bag-grid')!;
    if (self.inventory.length === 0) {
      bagGrid.innerHTML = `<div style="grid-column:1/-1;color:#8c8172;font-style:italic;padding:18px 0">Your pack is empty. Defeat monsters outside the Northern Gate for loot!</div>`;
    } else {
      for (const it of self.inventory) {
        bagGrid.appendChild(
          this.makeItemCell(it, it.slot.toUpperCase(), (e) => {
            if (e.shiftKey) {
              this.net.send({ type: 'chat', channel: 'global', text: 'Found:', linkItemId: it.id });
            } else {
              this.net.send({ type: 'equip', itemId: it.id });
            }
          })
        );
      }
    }
  }

  private renderTalents(self: SelfPrivateState): void {
    const cls = CLASSES[self.classId];
    const pathA = cls.talents.filter((t) => t.path === 'A');
    const pathB = cls.talents.filter((t) => t.path === 'B');

    const body = this.wrapPanel(
      `ATTRIBUTES & TALENTS · ${cls.name.toUpperCase()} Lv.${self.level}`,
      `<div style="margin-bottom:14px;padding:10px 12px;background:rgba(15,13,15,0.88);border:1px solid rgba(204,162,92,0.35);border-radius:6px">
        <div style="display:flex;justify-content:space-between;margin-bottom:8px">
          <span style="color:#f2d18c;font-weight:700">CORE ATTRIBUTES</span>
          <span style="color:#69f2a3;font-weight:700">Unspent Stat Points: ${self.statPoints}</span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px" id="stat-alloc-row"></div>
      </div>
      <div style="display:flex;justify-content:space-between;margin-bottom:8px">
        <span style="color:#f2d18c;font-weight:700">CLASS MASTERY PATHS</span>
        <span style="color:#ffd863;font-weight:700">Unspent Talent Points: ${self.talentPoints}</span>
      </div>
      <div class="talent-columns">
        <div id="path-a-col"><h3 style="margin:0 0 8px;color:#ffbd69">${pathA[0]?.pathName || 'Path A'}</h3></div>
        <div id="path-b-col"><h3 style="margin:0 0 8px;color:#78c8ff">${pathB[0]?.pathName || 'Path B'}</h3></div>
      </div>`
    );

    const statRow = body.querySelector('#stat-alloc-row')!;
    const statDefs: Array<{ key: StatKey; label: string; desc: string }> = [
      { key: 'might', label: 'Might', desc: '+Atk, +Armor, +HP' },
      { key: 'vitality', label: 'Vitality', desc: '+Max HP, +Armor' },
      { key: 'arcana', label: 'Arcana', desc: '+Spell Power, +Res' },
      { key: 'agility', label: 'Agility', desc: '+Atk, +Crit, +Spd' },
    ];
    for (const sd of statDefs) {
      const box = document.createElement('div');
      box.style.cssText = 'padding:7px 9px;background:#161317;border:1px solid rgba(196,158,92,0.3);border-radius:5px';
      box.innerHTML = `
        <div style="display:flex;justify-content:space-between;font-weight:700">
          <span>${sd.label}</span>
          <span style="color:#ffd878">${self.computed[sd.key]}</span>
        </div>
        <div style="font-size:11px;color:#998e7e;margin:3px 0 6px">${sd.desc}</div>
      `;
      const btn = document.createElement('button');
      btn.className = 'btn-sm green';
      btn.style.width = '100%';
      btn.textContent = '+1 Point';
      btn.disabled = self.statPoints <= 0;
      btn.style.opacity = self.statPoints > 0 ? '1' : '0.4';
      btn.onclick = () => {
        this.onSoundClick();
        this.net.send({ type: 'spend_stat', stat: sd.key });
      };
      box.appendChild(btn);
      statRow.appendChild(box);
    }

    const renderPath = (container: Element, list: typeof pathA) => {
      for (const td of list) {
        const rank = self.talents[td.id] || 0;
        const canBuy = self.talentPoints > 0 && self.level >= td.reqLevel && rank < td.maxRank;
        const card = document.createElement('div');
        card.className = 'talent-card';
        card.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
            <strong style="color:#f7e2b2">${td.name}</strong>
            <span style="font-size:12px;color:#ffd25c">Rank ${rank} / ${td.maxRank}</span>
          </div>
          <div style="font-size:12px;color:#bfb4a2;margin-bottom:7px">${td.description}</div>
          <div style="display:flex;justify-content:space-between;align-items:center">
            <span style="font-size:11px;color:${self.level >= td.reqLevel ? '#7be69e' : '#ff7b7b'}">Requires Lv.${td.reqLevel}</span>
          </div>
        `;
        const btn = document.createElement('button');
        btn.className = 'btn-sm green';
        btn.textContent = rank >= td.maxRank ? 'MAXED' : 'Learn';
        btn.disabled = !canBuy;
        btn.style.opacity = canBuy ? '1' : '0.45';
        btn.onclick = () => {
          this.onSoundClick();
          this.net.send({ type: 'spend_talent', talentId: td.id });
        };
        card.lastElementChild!.appendChild(btn);
        container.appendChild(card);
      }
    };
    renderPath(body.querySelector('#path-a-col')!, pathA);
    renderPath(body.querySelector('#path-b-col')!, pathB);
  }

  private renderSocial(self: SelfPrivateState): void {
    const party = this.net.party;
    const body = this.wrapPanel(
      `PARTY & ONLINE HEROES (${this.net.onlineList.length} IN VESPERMARK)`,
      `<div style="margin-bottom:14px;padding:10px 12px;background:rgba(16,18,16,0.9);border:1px solid rgba(104,230,152,0.35);border-radius:6px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
          <strong style="color:#78f5ab">YOUR PARTY (+20% XP & +15% Magic Find per ally!)</strong>
          <div style="display:flex;gap:8px">
            ${party ? `<button class="btn-sm green" id="btn-party-warp">Warp to Party</button><button class="btn-sm red" id="btn-party-leave">Leave Party</button>` : ''}
          </div>
        </div>
        <div id="party-members-list">${
          party
            ? party.members
                .map((m) => `<div style="font-size:13px;padding:3px 0">★ <b>${m.name}</b> · Lv.${m.level} ${CLASSES[m.classId].name} · ${ZONES[m.zone].name}</div>`)
                .join('')
            : '<div style="color:#9a9182;font-size:12.5px">Solo adventurer. Invite any online hero below to group up!</div>'
        }</div>
      </div>
      <div style="font-size:12px;color:#c9a663;margin-bottom:6px">ONLINE HEROES</div>
      <div id="online-roster" style="display:flex;flex-direction:column;gap:6px"></div>`
    );

    const warpBtn = body.querySelector('#btn-party-warp') as HTMLButtonElement | null;
    if (warpBtn) warpBtn.onclick = () => { this.net.send({ type: 'party_warp' }); this.closeAll(); };
    const leaveBtn = body.querySelector('#btn-party-leave') as HTMLButtonElement | null;
    if (leaveBtn) leaveBtn.onclick = () => this.net.send({ type: 'party_leave' });

    const roster = body.querySelector('#online-roster')!;
    for (const pl of this.net.onlineList) {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:7px 10px;background:#161316;border:1px solid rgba(196,158,92,0.28);border-radius:5px';
      row.innerHTML = `
        <div><b>${pl.name}</b> <span style="color:#a89b86">· Lv.${pl.level} ${CLASSES[pl.classId].name} · ${ZONES[pl.zone].name}</span></div>
        <div style="display:flex;gap:6px"></div>
      `;
      const actions = row.lastElementChild!;
      if (pl.id !== self.id) {
        const bInv = document.createElement('button');
        bInv.className = 'btn-sm green';
        bInv.textContent = 'Invite';
        bInv.onclick = () => this.net.send({ type: 'party_invite', targetId: pl.id });

        const bTrd = document.createElement('button');
        bTrd.className = 'btn-sm';
        bTrd.textContent = 'Trade';
        bTrd.onclick = () => { this.net.send({ type: 'trade_request', targetId: pl.id }); this.closeAll(); };

        const bIns = document.createElement('button');
        bIns.className = 'btn-sm';
        bIns.textContent = 'Inspect';
        bIns.onclick = () => this.net.send({ type: 'inspect', targetId: pl.id });

        actions.append(bInv, bTrd, bIns);
      } else {
        actions.innerHTML = '<span style="font-size:11px;color:#ffd269">YOU</span>';
      }
      roster.appendChild(row);
    }
  }

  private renderWaystones(self: SelfPrivateState): void {
    const bossText =
      this.net.bossRespawnSec > 0
        ? `Malakor respawns in ${this.net.bossRespawnSec}s`
        : 'Malakor, the Eclipse Sovereign awaits in the Obsidian Sanctum!';

    const body = this.wrapPanel(
      'VESPERMARK REALM & WAYSTONES',
      `<div style="margin-bottom:12px;padding:10px 12px;background:rgba(42,14,18,0.65);border:1px solid rgba(255,84,84,0.45);border-radius:6px;color:#ffb4b4">
        <b>WORLD BOSS STATUS:</b> ${bossText}
      </div>
      <div style="font-size:12.5px;color:#b8aa95;margin-bottom:10px">Walk near a zone's Waystone to attune it, then fast-travel anytime from Lanternhold or another Waystone.</div>
      <div id="waystone-list" style="display:grid;grid-template-columns:1fr 1fr;gap:10px"></div>`
    );

    const list = body.querySelector('#waystone-list')!;
    for (const ws of WAYSTONES) {
      const unlocked = self.unlockedWaystones.includes(ws.zone);
      const zm = ZONES[ws.zone];
      const card = document.createElement('div');
      card.style.cssText = 'padding:11px 13px;background:#161418;border:1px solid rgba(196,158,92,0.4);border-radius:6px';
      card.innerHTML = `
        <div style="font-weight:700;color:#f5d896">${ws.name}</div>
        <div style="font-size:12px;color:#9f9687;margin:2px 0 8px">${zm.name} (${zm.levelRange})</div>
      `;
      const btn = document.createElement('button');
      btn.className = 'btn-sm green';
      btn.textContent = unlocked ? 'Travel Now' : 'Not Yet Discovered';
      btn.disabled = !unlocked;
      btn.style.opacity = unlocked ? '1' : '0.45';
      btn.onclick = () => {
        this.net.send({ type: 'waystone_travel', zone: ws.zone });
        this.closeAll();
      };
      card.appendChild(btn);
      list.appendChild(card);
    }
  }

  private renderBlacksmith(self: SelfPrivateState): void {
    const body = this.wrapPanel(
      `GARRICK THE FORGEMASTER · ${self.gold} GOLD`,
      `<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
        <div>
          <h3 style="margin:0 0 8px;color:#ffca6b">MYSTERY GAMBLING</h3>
          <div style="font-size:12px;color:#b3a590;margin-bottom:8px">Forge a mystery piece scaled to Lv.${self.level + 1} with heightened Rare, Epic & Legendary odds!</div>
          <div id="gamble-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-bottom:14px"></div>

          <h3 style="margin:0 0 8px;color:#ffca6b">TEMPER EQUIPPED GEAR (+14% Power/Rank)</h3>
          <div id="temper-grid" style="display:flex;flex-direction:column;gap:6px"></div>
        </div>
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
            <h3 style="margin:0;color:#ffca6b">SELL PACK ITEMS</h3>
            <button class="btn-sm" id="btn-sell-junk">Sell All Common/Magic</button>
          </div>
          <div id="sell-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:7px"></div>
        </div>
      </div>`
    );

    const sellJunk = body.querySelector('#btn-sell-junk') as HTMLButtonElement;
    sellJunk.onclick = () => { this.onSoundClick(); this.net.send({ type: 'vendor_sell_junk' }); };

    const gGrid = body.querySelector('#gamble-grid')!;
    for (const slot of ['weapon', 'offhand', 'helm', 'armor', 'ring', 'amulet'] as EquipSlot[]) {
      const cost = gambleCost(self.level, slot);
      const btn = document.createElement('button');
      btn.className = 'btn-sm';
      btn.innerHTML = `Mystery ${slot.toUpperCase()}<br><span style="color:#ffd863">${cost}g</span>`;
      btn.onclick = () => { this.onSoundClick(); this.net.send({ type: 'vendor_gamble', slot }); };
      gGrid.appendChild(btn);
    }

    const tGrid = body.querySelector('#temper-grid')!;
    for (const slot of ['weapon', 'offhand', 'helm', 'armor', 'ring', 'amulet'] as EquipSlot[]) {
      const it = self.equipment[slot];
      if (!it) continue;
      const cost = temperCost(it);
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:5px 8px;background:#161316;border:1px solid rgba(196,158,92,0.3);border-radius:4px;font-size:12px';
      row.innerHTML = `<span style="color:${RARITY_COLORS[it.rarity]}">${it.name} (+${it.temper}/5)</span>`;
      const btn = document.createElement('button');
      btn.className = 'btn-sm green';
      btn.textContent = it.temper >= 5 ? 'MAX' : `Temper ${cost}g`;
      btn.disabled = it.temper >= 5 || self.gold < cost;
      btn.onclick = () => { this.onSoundClick(); this.net.send({ type: 'vendor_temper', itemId: it.id, equippedSlot: slot }); };
      row.appendChild(btn);
      tGrid.appendChild(row);
    }

    const sGrid = body.querySelector('#sell-grid')!;
    if (self.inventory.length === 0) {
      sGrid.innerHTML = `<div style="grid-column:1/-1;color:#8e8375;font-size:12px">No items in pack to sell.</div>`;
    } else {
      for (const it of self.inventory) {
        sGrid.appendChild(
          this.makeItemCell(it, `SELL ${it.sellValue}g`, () => {
            this.net.send({ type: 'vendor_sell', itemId: it.id });
          })
        );
      }
    }
  }

  private renderApothecary(self: SelfPrivateState): void {
    const body = this.wrapPanel(
      `MIRELLA THE APOTHECARY · ${self.gold} GOLD`,
      `<div style="font-size:12.5px;color:#b8ab96;margin-bottom:12px">Stock up on restorative flasks and potent 5-minute combat elixirs before venturing into the Cinder Bastion!</div>
      <div id="apoth-list" style="display:grid;grid-template-columns:1fr 1fr;gap:10px"></div>`
    );
    const list = body.querySelector('#apoth-list')!;
    for (const off of VENDOR_OFFERS) {
      const card = document.createElement('div');
      card.style.cssText = 'padding:11px 13px;background:#171419;border:1px solid rgba(196,158,92,0.4);border-radius:6px';
      card.innerHTML = `
        <div style="font-weight:700;color:#f5d896">${off.name}</div>
        <div style="font-size:12px;color:#b2a695;margin:4px 0 9px">${off.description}</div>
      `;
      const btn = document.createElement('button');
      btn.className = 'btn-sm green';
      btn.textContent = `Buy · ${off.cost} Gold`;
      btn.disabled = self.gold < off.cost;
      btn.onclick = () => { this.onSoundClick(); this.net.send({ type: 'vendor_buy', offerId: off.id }); };
      card.appendChild(btn);
      list.appendChild(card);
    }
  }

  private renderStash(self: SelfPrivateState): void {
    const body = this.wrapPanel(
      `SANCTUARY VAULT (${self.stash.length}/32) — PERSISTENT STORAGE`,
      `<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
        <div>
          <div style="font-size:12px;color:#c9a663;margin-bottom:6px">VAULT (Click to Withdraw)</div>
          <div class="bag-grid" style="grid-template-columns:1fr 1fr" id="stash-vault-grid"></div>
        </div>
        <div>
          <div style="font-size:12px;color:#c9a663;margin-bottom:6px">YOUR PACK (Click to Deposit)</div>
          <div class="bag-grid" style="grid-template-columns:1fr 1fr" id="stash-pack-grid"></div>
        </div>
      </div>`
    );
    const vGrid = body.querySelector('#stash-vault-grid')!;
    for (const it of self.stash) {
      vGrid.appendChild(this.makeItemCell(it, 'WITHDRAW', () => this.net.send({ type: 'stash_withdraw', itemId: it.id })));
    }
    const pGrid = body.querySelector('#stash-pack-grid')!;
    for (const it of self.inventory) {
      pGrid.appendChild(this.makeItemCell(it, 'DEPOSIT', () => this.net.send({ type: 'stash_deposit', itemId: it.id })));
    }
  }

  private renderTrade(self: SelfPrivateState): void {
    const tr = this.net.trade;
    if (!tr) {
      this.closeAll();
      return;
    }
    const body = this.wrapPanel(
      `TRADE WITH ${tr.partnerName.toUpperCase()}`,
      `<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:14px">
        <div style="padding:10px;background:#161317;border:1.5px solid ${tr.myLocked ? '#5eff9c' : 'rgba(196,158,92,0.4)'};border-radius:6px">
          <div style="font-weight:700;color:#ffe08a;margin-bottom:6px">YOUR OFFER ${tr.myLocked ? '✓ LOCKED' : ''}</div>
          <div id="tr-my-items" style="display:grid;grid-template-columns:1fr 1fr;gap:6px;min-height:66px;margin-bottom:8px"></div>
          <div style="display:flex;gap:6px;align-items:center">
            <span style="font-size:12px">Gold:</span>
            <input id="tr-gold-in" type="number" min="0" max="${self.gold}" value="${tr.myGold}" style="width:95px;background:#0d0c0f;color:#ffd866;border:1px solid #8a6d3b;padding:4px" />
            <button class="btn-sm" id="tr-gold-set">Set</button>
          </div>
        </div>
        <div style="padding:10px;background:#161317;border:1.5px solid ${tr.partnerLocked ? '#5eff9c' : 'rgba(196,158,92,0.4)'};border-radius:6px">
          <div style="font-weight:700;color:#8cc8ff;margin-bottom:6px">${tr.partnerName.toUpperCase()}'S OFFER ${tr.partnerLocked ? '✓ LOCKED' : ''}</div>
          <div id="tr-partner-items" style="display:grid;grid-template-columns:1fr 1fr;gap:6px;min-height:66px;margin-bottom:8px"></div>
          <div style="font-size:13px;color:#ffd866">Offered Gold: <b>${tr.partnerGold}g</b></div>
        </div>
      </div>
      <div style="display:flex;gap:10px;margin-bottom:12px">
        <button class="btn-sm green" id="tr-lock-btn">${tr.myLocked ? 'Unlock Offer' : 'Lock & Confirm Trade'}</button>
        <button class="btn-sm red" id="tr-cancel-btn">Cancel Trade</button>
      </div>
      <div style="font-size:12px;color:#c9a663;margin-bottom:6px">CLICK PACK ITEM TO ADD TO TRADE</div>
      <div class="bag-grid" id="tr-pack-grid"></div>`
    );

    const myBox = body.querySelector('#tr-my-items')!;
    for (const it of tr.myItems) {
      myBox.appendChild(this.makeItemCell(it, 'REMOVE', () => this.net.send({ type: 'trade_remove_item', itemId: it.id }), false));
    }
    const pBox = body.querySelector('#tr-partner-items')!;
    for (const it of tr.partnerItems) {
      pBox.appendChild(this.makeItemCell(it, it.slot.toUpperCase(), () => {}, true));
    }

    const offeredIds = new Set(tr.myItems.map((i) => i.id));
    const packGrid = body.querySelector('#tr-pack-grid')!;
    for (const it of self.inventory) {
      if (offeredIds.has(it.id)) continue;
      packGrid.appendChild(this.makeItemCell(it, 'OFFER', () => this.net.send({ type: 'trade_add_item', itemId: it.id }), false));
    }

    (body.querySelector('#tr-gold-set') as HTMLButtonElement).onclick = () => {
      const val = Math.max(0, Math.floor(Number((body.querySelector('#tr-gold-in') as HTMLInputElement).value) || 0));
      this.net.send({ type: 'trade_set_gold', gold: val });
    };
    (body.querySelector('#tr-lock-btn') as HTMLButtonElement).onclick = () =>
      this.net.send({ type: 'trade_lock', locked: !tr.myLocked });
    (body.querySelector('#tr-cancel-btn') as HTMLButtonElement).onclick = () =>
      this.net.send({ type: 'trade_cancel' });
  }

  private renderInspect(): void {
    const d = this.inspectData;
    if (!d) return;
    const body = this.wrapPanel(
      `INSPECTING ${d.name.toUpperCase()} · Lv.${d.level} ${CLASSES[d.classId].name.toUpperCase()}`,
      `<div style="margin-bottom:10px;color:#b8aa96;font-size:13px">Kills: <b>${d.kills}</b> · Malakor Boss Kills: <b>${d.bossKills}</b> · Atk: <b>${d.computed.attackPower}</b> · Spell: <b>${d.computed.spellPower}</b> · Armor: <b>${d.computed.armor}</b></div>
      <div class="equip-grid" style="grid-template-columns:repeat(3,1fr)" id="inspect-equip-grid"></div>`
    );
    const grid = body.querySelector('#inspect-equip-grid')!;
    for (const slot of ['weapon', 'offhand', 'helm', 'armor', 'ring', 'amulet'] as EquipSlot[]) {
      grid.appendChild(this.makeItemCell(d.equipment[slot], slot.toUpperCase(), () => {}, true));
    }
  }
}
