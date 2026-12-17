import { dist, isInsideTown } from '../shared/physics';
import type { ChatMessage, ItemData, PartyInfo, TradeState } from '../shared/types';
import type { ServerParty, ServerPlayer, ServerTrade } from './state';

export const MAX_PARTY_SIZE = 5;
export const MAX_INVENTORY_SIZE = 28;

export interface SocialContext {
  now: number;
  players: Map<string, ServerPlayer>;
  parties: Map<string, ServerParty>;
  trades: Map<string, ServerTrade>;
  nextId: (prefix: string) => string;
  sendToPlayer: (p: ServerPlayer, msg: unknown) => void;
  emitEvent: (x: number, z: number, ev: any) => void;
  saveAtomicTrade: (a: ServerPlayer, b: ServerPlayer) => void;
}

export function buildPartyInfo(ctx: SocialContext, party: ServerParty): PartyInfo {
  const members: PartyInfo['members'] = [];
  for (const mid of party.memberIds) {
    const p = ctx.players.get(mid);
    if (!p) continue;
    members.push({
      id: p.id,
      name: p.name,
      classId: p.classId,
      level: p.level,
      hp: Math.round(p.hp),
      maxHp: p.computed.maxHp,
      x: Math.round(p.x * 10) / 10,
      z: Math.round(p.z * 10) / 10,
      zone: p.zone,
    });
  }
  return { id: party.id, leaderId: party.leaderId, members };
}

export function broadcastPartyUpdate(ctx: SocialContext, party: ServerParty): void {
  const info = buildPartyInfo(ctx, party);
  for (const mid of party.memberIds) {
    const p = ctx.players.get(mid);
    if (p) ctx.sendToPlayer(p, { type: 'party_update', party: info });
  }
}

export function handlePartyInvite(ctx: SocialContext, inviter: ServerPlayer, targetId: string): void {
  const target = ctx.players.get(targetId);
  if (!target || target.id === inviter.id) return;
  if (target.isShowcase && !inviter.isShowcase) {
    ctx.sendToPlayer(inviter, { type: 'error', message: 'Cannot invite showcase NPCs.' });
    return;
  }
  if (target.partyId) {
    ctx.sendToPlayer(inviter, { type: 'error', message: `${target.name} is already in a party.` });
    return;
  }

  let party: ServerParty | undefined;
  if (inviter.partyId) {
    party = ctx.parties.get(inviter.partyId);
  }
  if (!party) {
    const pid = ctx.nextId('pty');
    party = {
      id: pid,
      leaderId: inviter.id,
      memberIds: new Set([inviter.id]),
      pendingInvites: new Map(),
    };
    ctx.parties.set(pid, party);
    inviter.partyId = pid;
    inviter.gearVersion++;
    broadcastPartyUpdate(ctx, party);
  }

  if (party.memberIds.size >= MAX_PARTY_SIZE) {
    ctx.sendToPlayer(inviter, { type: 'error', message: 'Party is full (max 5).' });
    return;
  }

  party.pendingInvites.set(target.id, ctx.now + 30000);
  ctx.sendToPlayer(target, {
    type: 'party_invite_received',
    partyId: party.id,
    fromId: inviter.id,
    fromName: inviter.name,
  });
  sendSystemChat(ctx, inviter, `Invited ${target.name} to your party.`);
}

export function handlePartyRespond(ctx: SocialContext, p: ServerPlayer, partyId: string, accept: boolean): void {
  const party = ctx.parties.get(partyId);
  if (!party) return;
  const exp = party.pendingInvites.get(p.id);
  if (!exp || exp < ctx.now) {
    party.pendingInvites.delete(p.id);
    return;
  }
  party.pendingInvites.delete(p.id);
  if (!accept) return;
  if (p.partyId) return;
  if (party.memberIds.size >= MAX_PARTY_SIZE) {
    ctx.sendToPlayer(p, { type: 'error', message: 'Party is already full.' });
    return;
  }

  party.memberIds.add(p.id);
  p.partyId = party.id;
  p.gearVersion++;
  broadcastPartyUpdate(ctx, party);
  for (const mid of party.memberIds) {
    const m = ctx.players.get(mid);
    if (m) sendSystemChat(ctx, m, `${p.name} joined the party!`);
  }
}

export function handlePartyLeave(ctx: SocialContext, p: ServerPlayer): void {
  if (!p.partyId) return;
  const party = ctx.parties.get(p.partyId);
  p.partyId = null;
  p.gearVersion++;
  ctx.sendToPlayer(p, { type: 'party_update', party: null });
  if (!party) return;

  party.memberIds.delete(p.id);
  if (party.memberIds.size === 0) {
    ctx.parties.delete(party.id);
    return;
  }
  if (party.leaderId === p.id) {
    party.leaderId = Array.from(party.memberIds)[0];
  }
  broadcastPartyUpdate(ctx, party);
}

export function handlePartyWarp(ctx: SocialContext, p: ServerPlayer): void {
  if (p.dead || !p.partyId) return;
  const party = ctx.parties.get(p.partyId);
  if (!party) return;
  const leader = ctx.players.get(party.leaderId);
  if (!leader || leader.id === p.id || leader.dead) {
    // Warp to any living teammate
    for (const mid of party.memberIds) {
      const m = ctx.players.get(mid);
      if (m && m.id !== p.id && !m.dead) {
        p.x = m.x + 1.2;
        p.z = m.z + 1.2;
        ctx.emitEvent(p.x, p.z, { type: 'skill_fx', x: p.x, z: p.z, skill: 'town_portal', element: 'lightning' });
        return;
      }
    }
    return;
  }
  p.x = leader.x + (Math.random() - 0.5) * 2.0;
  p.z = leader.z + (Math.random() - 0.5) * 2.0;
  ctx.emitEvent(p.x, p.z, { type: 'skill_fx', x: p.x, z: p.z, skill: 'town_portal', element: 'lightning' });
}

// ==================== ATOMIC PLAYER-TO-PLAYER TRADING ====================

export function isItemLockedInTrade(ctx: SocialContext, p: ServerPlayer, itemId: string): boolean {
  if (!p.activeTradeId) return false;
  const tr = ctx.trades.get(p.activeTradeId);
  if (!tr || tr.status !== 'active') return false;
  const list = tr.aId === p.id ? tr.aItems : tr.bItems;
  return list.includes(itemId);
}

function sendTradeState(ctx: SocialContext, tr: ServerTrade, reason?: string): void {
  const a = ctx.players.get(tr.aId);
  const b = ctx.players.get(tr.bId);
  if (!a || !b) return;

  const mapItems = (p: ServerPlayer, ids: string[]): ItemData[] =>
    ids.map((id) => p.inventory.find((it) => it.id === id)).filter((x): x is ItemData => !!x);

  const stateA: TradeState = {
    tradeId: tr.id,
    partnerId: b.id,
    partnerName: b.name,
    myItems: mapItems(a, tr.aItems),
    myGold: tr.aGold,
    myLocked: tr.aLocked,
    partnerItems: mapItems(b, tr.bItems),
    partnerGold: tr.bGold,
    partnerLocked: tr.bLocked,
  };
  const stateB: TradeState = {
    tradeId: tr.id,
    partnerId: a.id,
    partnerName: a.name,
    myItems: mapItems(b, tr.bItems),
    myGold: tr.bGold,
    myLocked: tr.bLocked,
    partnerItems: mapItems(a, tr.aItems),
    partnerGold: tr.aGold,
    partnerLocked: tr.aLocked,
  };
  ctx.sendToPlayer(a, { type: 'trade_update', trade: stateA, reason });
  ctx.sendToPlayer(b, { type: 'trade_update', trade: stateB, reason });
}

export function cancelTrade(ctx: SocialContext, tradeId: string, reason: string = 'Trade cancelled.'): void {
  const tr = ctx.trades.get(tradeId);
  if (!tr) return;
  ctx.trades.delete(tradeId);
  const a = ctx.players.get(tr.aId);
  const b = ctx.players.get(tr.bId);
  if (a && a.activeTradeId === tradeId) {
    a.activeTradeId = null;
    ctx.sendToPlayer(a, { type: 'trade_update', trade: null, reason });
  }
  if (b && b.activeTradeId === tradeId) {
    b.activeTradeId = null;
    ctx.sendToPlayer(b, { type: 'trade_update', trade: null, reason });
  }
}

export function handleTradeRequest(ctx: SocialContext, requester: ServerPlayer, targetId: string): void {
  const target = ctx.players.get(targetId);
  if (!target || target.id === requester.id) return;
  if (requester.isShowcase || target.isShowcase) {
    ctx.sendToPlayer(requester, { type: 'error', message: 'Showcase heroes cannot trade.' });
    return;
  }
  if (requester.activeTradeId || target.activeTradeId) {
    ctx.sendToPlayer(requester, { type: 'error', message: 'One of you is already trading.' });
    return;
  }
  if (dist(requester.x, requester.z, target.x, target.z) > 16) {
    ctx.sendToPlayer(requester, { type: 'error', message: 'Move closer to trade!' });
    return;
  }
  const id = ctx.nextId('trd');
  const tr: ServerTrade = {
    id,
    aId: requester.id,
    bId: target.id,
    status: 'pending',
    createdAt: ctx.now,
    aItems: [],
    bItems: [],
    aGold: 0,
    bGold: 0,
    aLocked: false,
    bLocked: false,
  };
  ctx.trades.set(id, tr);
  ctx.sendToPlayer(target, { type: 'trade_request_received', tradeId: id, fromId: requester.id, fromName: requester.name });
  sendSystemChat(ctx, requester, `Sent trade request to ${target.name}.`);
}

export function handleTradeRespond(ctx: SocialContext, p: ServerPlayer, tradeId: string, accept: boolean): void {
  const tr = ctx.trades.get(tradeId);
  if (!tr || tr.status !== 'pending' || tr.bId !== p.id) return;
  const a = ctx.players.get(tr.aId);
  if (!a || !accept || a.activeTradeId || p.activeTradeId) {
    ctx.trades.delete(tradeId);
    if (a && !accept) sendSystemChat(ctx, a, `${p.name} declined your trade request.`);
    return;
  }
  tr.status = 'active';
  a.activeTradeId = tr.id;
  p.activeTradeId = tr.id;
  sendTradeState(ctx, tr);
}

export function handleTradeModify(
  ctx: SocialContext,
  p: ServerPlayer,
  op: { kind: 'add'; itemId: string } | { kind: 'remove'; itemId: string } | { kind: 'gold'; gold: number }
): void {
  if (!p.activeTradeId) return;
  const tr = ctx.trades.get(p.activeTradeId);
  if (!tr || tr.status !== 'active') return;
  const isA = tr.aId === p.id;
  if (!isA && tr.bId !== p.id) return;

  const list = isA ? tr.aItems : tr.bItems;
  if (op.kind === 'add') {
    if (list.length >= 8 || list.includes(op.itemId)) return;
    const owned = p.inventory.find((it) => it.id === op.itemId);
    if (!owned) return;
    list.push(op.itemId);
  } else if (op.kind === 'remove') {
    const idx = list.indexOf(op.itemId);
    if (idx === -1) return;
    list.splice(idx, 1);
  } else if (op.kind === 'gold') {
    if (!Number.isSafeInteger(op.gold) || op.gold < 0 || op.gold > p.gold) {
      ctx.sendToPlayer(p, { type: 'error', message: 'Invalid gold amount.' });
      return;
    }
    if (isA) tr.aGold = op.gold;
    else tr.bGold = op.gold;
  }

  // Anti-scam rule: ANY modification immediately unlocks BOTH sides!
  tr.aLocked = false;
  tr.bLocked = false;
  sendTradeState(ctx, tr);
}

export function handleTradeLock(ctx: SocialContext, p: ServerPlayer, locked: boolean): void {
  if (!p.activeTradeId) return;
  const tr = ctx.trades.get(p.activeTradeId);
  if (!tr || tr.status !== 'active') return;
  const isA = tr.aId === p.id;
  if (!isA && tr.bId !== p.id) return;

  if (isA) tr.aLocked = locked;
  else tr.bLocked = locked;

  if (tr.aLocked && tr.bLocked) {
    commitAtomicTrade(ctx, tr);
  } else {
    sendTradeState(ctx, tr);
  }
}

function commitAtomicTrade(ctx: SocialContext, tr: ServerTrade): void {
  const a = ctx.players.get(tr.aId);
  const b = ctx.players.get(tr.bId);
  if (!a || !b) {
    cancelTrade(ctx, tr.id, 'Partner disconnected.');
    return;
  }

  // Re-verify ALL invariants right at commit!
  if (tr.aGold < 0 || tr.bGold < 0 || tr.aGold > a.gold || tr.bGold > b.gold) {
    cancelTrade(ctx, tr.id, 'Insufficient gold.');
    return;
  }
  const aUnique = new Set(tr.aItems);
  const bUnique = new Set(tr.bItems);
  if (aUnique.size !== tr.aItems.length || bUnique.size !== tr.bItems.length) {
    cancelTrade(ctx, tr.id, 'Invalid trade items.');
    return;
  }

  const aGiving: ItemData[] = [];
  for (const id of tr.aItems) {
    const it = a.inventory.find((x) => x.id === id);
    if (!it) {
      cancelTrade(ctx, tr.id, 'Item no longer in inventory.');
      return;
    }
    aGiving.push(it);
  }
  const bGiving: ItemData[] = [];
  for (const id of tr.bItems) {
    const it = b.inventory.find((x) => x.id === id);
    if (!it) {
      cancelTrade(ctx, tr.id, 'Item no longer in inventory.');
      return;
    }
    bGiving.push(it);
  }

  const aFinalInvLen = a.inventory.length - aGiving.length + bGiving.length;
  const bFinalInvLen = b.inventory.length - bGiving.length + aGiving.length;
  if (aFinalInvLen > MAX_INVENTORY_SIZE || bFinalInvLen > MAX_INVENTORY_SIZE) {
    cancelTrade(ctx, tr.id, 'Not enough inventory space.');
    return;
  }

  // Execute atomic swap!
  a.inventory = a.inventory.filter((x) => !aUnique.has(x.id));
  b.inventory = b.inventory.filter((x) => !bUnique.has(x.id));
  a.inventory.push(...bGiving);
  b.inventory.push(...aGiving);
  a.gold = a.gold - tr.aGold + tr.bGold;
  b.gold = b.gold - tr.bGold + tr.aGold;

  a.activeTradeId = null;
  b.activeTradeId = null;
  ctx.trades.delete(tr.id);

  // Persist BOTH characters in a single SQLite transaction!
  ctx.saveAtomicTrade(a, b);
  a.privateDirty = true;
  b.privateDirty = true;

  ctx.sendToPlayer(a, { type: 'trade_update', trade: null, reason: 'Trade completed!' });
  ctx.sendToPlayer(b, { type: 'trade_update', trade: null, reason: 'Trade completed!' });
  sendSystemChat(ctx, a, `Trade with ${b.name} completed!`);
  sendSystemChat(ctx, b, `Trade with ${a.name} completed!`);
}

// ==================== CHAT, ITEM LINKS & INSPECT ====================

export function sendSystemChat(ctx: SocialContext, p: ServerPlayer, text: string): void {
  ctx.sendToPlayer(p, {
    type: 'chat_msg',
    msg: {
      id: ctx.nextId('ch'),
      channel: 'system',
      text,
      timestamp: ctx.now,
    },
  });
}

export function handleChat(
  ctx: SocialContext,
  sender: ServerPlayer,
  channel: 'global' | 'zone' | 'party' | 'trade',
  text: string,
  linkItemId?: string
): void {
  let linkedItem: ItemData | undefined;
  if (linkItemId) {
    linkedItem =
      sender.inventory.find((i) => i.id === linkItemId) ||
      Object.values(sender.equipment).find((i) => i && i.id === linkItemId);
  }

  const msg: ChatMessage = {
    id: ctx.nextId('ch'),
    channel,
    senderId: sender.id,
    senderName: sender.name,
    text,
    linkedItem,
    timestamp: ctx.now,
  };

  if (channel === 'party') {
    if (!sender.partyId) {
      sendSystemChat(ctx, sender, 'You are not in a party.');
      return;
    }
    const party = ctx.parties.get(sender.partyId);
    if (!party) return;
    for (const mid of party.memberIds) {
      const m = ctx.players.get(mid);
      if (m) ctx.sendToPlayer(m, { type: 'chat_msg', msg });
    }
    return;
  }

  for (const p of ctx.players.values()) {
    if (channel === 'zone' && p.zone !== sender.zone) continue;
    ctx.sendToPlayer(p, { type: 'chat_msg', msg });
  }
}

export function handleInspect(ctx: SocialContext, viewer: ServerPlayer, targetId: string): void {
  const target = ctx.players.get(targetId);
  if (!target) return;
  ctx.sendToPlayer(viewer, {
    type: 'inspect_result',
    id: target.id,
    name: target.name,
    classId: target.classId,
    level: target.level,
    equipment: target.equipment,
    computed: target.computed,
    kills: target.kills,
    bossKills: target.bossKills,
  });
}

export function handleEmote(
  ctx: SocialContext,
  sender: ServerPlayer,
  kind: 'wave' | 'cheer' | 'taunt' | 'boss'
): void {
  const texts: Record<typeof kind, string> = {
    wave: 'waves warmly.',
    cheer: 'raises their weapon in triumph!',
    taunt: 'challenges the darkness ahead!',
    boss: 'calls the heroes to Malakor’s Obsidian Sanctum!',
  };
  ctx.emitEvent(sender.x, sender.z, {
    type: 'emote',
    x: sender.x,
    z: sender.z,
    entityId: sender.id,
    text: `${sender.name} ${texts[kind]}`,
    skill: kind,
  });
  if (kind === 'boss') {
    for (const p of ctx.players.values()) {
      sendSystemChat(ctx, p, `[Rally] ${sender.name} ${texts[kind]}`);
    }
  }
}
