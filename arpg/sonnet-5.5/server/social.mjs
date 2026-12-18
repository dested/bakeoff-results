// Parties, trading, chat, shops, stash, reviving and NPC interaction.
import { PARTY_MAX, INV_SIZE, STASH_SIZE, CHAT_MAX } from '../shared/consts.js';
import { BASES, genItem, buyPrice, sellPrice } from '../shared/game/items.js';
import { potionPrice } from '../shared/stats.js';
import { inTown, levelAt } from '../shared/map.js';
import { nearestOpen } from '../shared/physics.js';
import * as Combat from './combat.mjs';

const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

// ------------------------------------------------------------------ party
export function partyOf(w, p) { return p.partyId ? w.parties.get(p.partyId) : null; }
function sendParty(w, party) {
  const m = party.members.map((id) => w.players.get(id)).filter(Boolean).map((q) => ({ id: q.id, n: q.ch.name, c: q.ch.cls, lv: q.ch.level, hp: Math.round(q.hp), mh: q.S.maxHp, dead: q.dead ? 1 : 0 }));
  const msg = { k: 'party', id: party.id, leader: party.leader, m };
  for (const q of party.members) w.players.get(q)?.sendObj(msg);
}
export function invite(w, p, tid) {
  const t = w.players.get(tid);
  if (!t || !t.joined || t === p) return;
  const pa = partyOf(w, p);
  if (pa && pa.leader !== p.id) return p.err('party', 'Only the party leader can invite');
  if (pa && pa.members.length >= PARTY_MAX) return p.err('party', 'Party is full');
  if (t.partyId) return p.err('party', `${t.ch.name} is already in a party`);
  if (t.invites.has(p.id) && t.invites.get(p.id) > w.time) return;
  t.invites.set(p.id, w.time + 30);
  t.sendObj({ k: 'pinv', from: p.id, n: p.ch.name });
  p.msg(`Party invitation sent to ${t.ch.name}.`, 'sys');
}
export function acceptInvite(w, p, fromId) {
  const exp = p.invites.get(fromId);
  if (!exp || exp < w.time) return p.err('party', 'That invitation expired');
  p.invites.delete(fromId);
  const f = w.players.get(fromId);
  if (!f || !f.joined) return;
  if (p.partyId) return;
  let pa = partyOf(w, f);
  if (!pa) { pa = { id: w.nextParty++, leader: f.id, members: [f.id] }; w.parties.set(pa.id, pa); f.partyId = pa.id; }
  if (pa.members.length >= PARTY_MAX) return p.err('party', 'Party is full');
  pa.members.push(p.id); p.partyId = pa.id;
  for (const id of pa.members) w.players.get(id)?.msg(`${p.ch.name} joined the party.`, 'party');
  sendParty(w, pa); f.updDesc?.(); p.updDesc?.();
}
export function leaveParty(w, p, silent) {
  const pa = partyOf(w, p); if (!pa) return;
  pa.members = pa.members.filter((id) => id !== p.id); p.partyId = 0;
  p.sendObj({ k: 'party', id: 0, m: [] });
  if (pa.members.length <= 1) { for (const id of pa.members) { const q = w.players.get(id); if (q) { q.partyId = 0; q.sendObj({ k: 'party', id: 0, m: [] }); if (!silent) q.msg('The party disbanded.', 'party'); } } w.parties.delete(pa.id); return; }
  if (pa.leader === p.id) pa.leader = pa.members[0];
  for (const id of pa.members) w.players.get(id)?.msg(`${p.ch.name} left the party.`, 'party');
  sendParty(w, pa);
}
export function kick(w, p, id) {
  const pa = partyOf(w, p); if (!pa || pa.leader !== p.id || id === p.id) return;
  const q = w.players.get(id); if (!q || q.partyId !== pa.id) return;
  q.msg('You were removed from the party.', 'party'); leaveParty(w, q, true);
}
export function partyOp(w, p, m) {
  switch (m.op) {
    case 'invite': return invite(w, p, m.id | 0);
    case 'accept': return acceptInvite(w, p, m.id | 0);
    case 'decline': p.invites.delete(m.id | 0); return;
    case 'leave': return leaveParty(w, p);
    case 'kick': return kick(w, p, m.id | 0);
  }
}

// ------------------------------------------------------------------ trade
export function cancelTrade(w, p, reason) {
  const tr = p.trade; if (!tr) return;
  for (const id of [tr.a, tr.b]) { const q = w.players.get(id); if (q) { q.trade = null; q.sendObj({ k: 'trade', close: 1, why: reason || 'Trade cancelled' }); } }
  w.trades.delete(tr.id);
}
function tradeView(w, tr, forId) {
  const other = forId === tr.a ? tr.b : tr.a, o = w.players.get(other), me = w.players.get(forId);
  const view = (pid, pl) => ({ items: tr.offers[pid].items.map((u) => pl?.ch.inv.find((it) => it && it.u === u)).filter(Boolean), gold: tr.offers[pid].gold, ok: tr.ok[pid] });
  return { k: 'trade', id: tr.id, with: o ? o.ch.name : '?', mine: view(forId, me), theirs: view(other, o) };
}
function pushTrade(w, tr) { for (const id of [tr.a, tr.b]) w.players.get(id)?.sendObj(tradeView(w, tr, id)); }
export function tradeOp(w, p, m) {
  const t = w.time;
  switch (m.op) {
    case 'req': {
      const q = w.players.get(m.id | 0);
      if (!q || q === p || !q.joined || q.dead || p.dead) return;
      if (p.trade || q.trade) return p.err('trade', 'Already trading');
      if (Math.hypot(p.x - q.x, p.y - q.y) > 14) return p.err('trade', 'Too far away');
      q.tradeReq = { from: p.id, until: t + 20 };
      q.sendObj({ k: 'trq', from: p.id, n: p.ch.name });
      p.msg(`Trade request sent to ${q.ch.name}.`, 'sys');
      return;
    }
    case 'accept': {
      const r = p.tradeReq, q = r && w.players.get(r.from);
      if (!r || r.until < t || !q || q.trade || p.trade || q.dead) return p.err('trade', 'That request expired');
      p.tradeReq = null;
      const tr = { id: w.newId(), a: q.id, b: p.id, offers: { [q.id]: { items: [], gold: 0 }, [p.id]: { items: [], gold: 0 } }, ok: { [q.id]: false, [p.id]: false }, changed: t };
      w.trades.set(tr.id, tr); p.trade = tr; q.trade = tr; pushTrade(w, tr);
      return;
    }
    case 'decline': p.tradeReq = null; return;
  }
  const tr = p.trade; if (!tr) return;
  const other = w.players.get(tr.a === p.id ? tr.b : tr.a);
  if (!other) return cancelTrade(w, p);
  switch (m.op) {
    case 'cancel': return cancelTrade(w, p, `${p.ch.name} cancelled the trade`);
    case 'add': {
      const it = p.ch.inv[m.i | 0]; if (!it) return;
      const off = tr.offers[p.id];
      if (off.items.includes(it.u) || off.items.length >= 12) return;
      off.items.push(it.u); break;
    }
    case 'rm': { const off = tr.offers[p.id]; off.items = off.items.filter((u) => u !== m.u); break; }
    case 'gold': { tr.offers[p.id].gold = Math.max(0, Math.min(p.ch.gold, Math.floor(+m.n || 0))); break; }
    case 'ok': {
      if (t - tr.changed < 1.2) return p.err('trade', 'The offer just changed — check it first');
      tr.ok[p.id] = !tr.ok[p.id];
      if (tr.ok[tr.a] && tr.ok[tr.b]) return finishTrade(w, tr);
      pushTrade(w, tr); return;
    }
    default: return;
  }
  tr.ok[tr.a] = false; tr.ok[tr.b] = false; tr.changed = t;
  pushTrade(w, tr);
}
function finishTrade(w, tr) {
  const A = w.players.get(tr.a), B = w.players.get(tr.b);
  if (!A || !B) return cancelTrade(w, A || B);
  if (Math.hypot(A.x - B.x, A.y - B.y) > 16) return cancelTrade(w, A, 'Too far apart');
  const take = (P, off) => off.items.map((u) => P.ch.inv.findIndex((it) => it && it.u === u));
  const ia = take(A, tr.offers[A.id]), ib = take(B, tr.offers[B.id]);
  if (ia.includes(-1) || ib.includes(-1)) return cancelTrade(w, A, 'Items changed');
  const ga = Math.min(tr.offers[A.id].gold, A.ch.gold), gb = Math.min(tr.offers[B.id].gold, B.ch.gold);
  const freeA = A.ch.inv.filter((x) => !x).length + ia.length, freeB = B.ch.inv.filter((x) => !x).length + ib.length;
  if (freeA < ib.length || freeB < ia.length) return cancelTrade(w, A, 'Not enough inventory space');
  const itemsA = ia.map((i) => A.ch.inv[i]), itemsB = ib.map((i) => B.ch.inv[i]);
  for (const i of ia) A.ch.inv[i] = null; for (const i of ib) B.ch.inv[i] = null;
  for (const it of itemsB) A.giveItem(it); for (const it of itemsA) B.giveItem(it);
  A.ch.gold += gb - ga; B.ch.gold += ga - gb;
  A.dirty.add('inv'); B.dirty.add('inv'); A.dirty.add('gold'); B.dirty.add('gold');
  A.trade = null; B.trade = null; w.trades.delete(tr.id);
  A.sendObj({ k: 'trade', close: 1, why: 'Trade complete', done: 1 }); B.sendObj({ k: 'trade', close: 1, why: 'Trade complete', done: 1 });
  A.save(true); B.save(true);
  w.emit('trd', A.x, A.y, A.id, B.id);
}

// ------------------------------------------------------------------ chat
export function chat(w, p, m) {
  const t = w.time;
  p.chatBudget = Math.min(5, (p.chatBudget ?? 5) + (t - (p.chatLast ?? t)) * 0.8); p.chatLast = t;
  if (p.chatBudget < 1) return p.err('chat', 'Slow down!');
  p.chatBudget -= 1;
  let text = clean(m.text, CHAT_MAX); if (!text) return;
  let ch = m.ch === 'party' || m.ch === 'whisper' ? m.ch : 'say';
  let to = m.to;
  if (text[0] === '/') {
    const mm = text.match(/^\/(\w+)\s*(.*)$/); const cmd = (mm?.[1] || '').toLowerCase(), rest = mm?.[2] || '';
    if (cmd === 'p' || cmd === 'party') { ch = 'party'; text = rest; }
    else if (cmd === 'w' || cmd === 'whisper' || cmd === 'tell' || cmd === 't') { ch = 'whisper'; const sp = rest.match(/^"([^"]+)"\s*(.*)$/) || rest.match(/^(\S+)\s*(.*)$/); to = sp?.[1]; text = sp?.[2] || ''; }
    else if (cmd === 'me') { text = '*' + rest + '*'; }
    else if (['wave', 'dance', 'cheer', 'sit'].includes(cmd)) return emote(w, p, cmd);
    else if (cmd === 'who') { p.msg(`Online: ${[...w.players.values()].filter((q) => q.joined).map((q) => q.ch.name).join(', ')}`, 'sys'); return; }
    else if (cmd === 'help') { p.msg('Commands: /p party chat · /w name msg · /me · /wave /dance /cheer /sit · /who', 'sys'); return; }
    else return p.err('chat', 'Unknown command (try /help)');
    if (!text) return;
  }
  // item links: [[uid]]
  const links = {};
  text = text.replace(/\[\[([a-z0-9]{4,16})\]\]/g, (all, uid) => {
    let it = p.ch.inv.find((x) => x && x.u === uid) || Object.values(p.ch.eq).find((x) => x && x.u === uid);
    if (!it) return '';
    links[uid] = it; return `[[${uid}]]`;
  });
  const out = { k: 'chat', ch, from: p.ch.name, fid: p.id, text, cls: p.ch.cls };
  if (Object.keys(links).length) out.links = links;
  if (ch === 'party') {
    const pa = partyOf(w, p); if (!pa) return p.err('chat', 'You are not in a party');
    for (const id of pa.members) w.players.get(id)?.sendObj(out);
  } else if (ch === 'whisper') {
    const q = w.byName.get(String(to || '').toLowerCase());
    if (!q || !q.joined) return p.err('chat', 'Player not found');
    out.to = q.ch.name; q.sendObj(out); p.sendObj(out);
  } else {
    w.broadcast(out);
  }
}
export function emote(w, p, e) {
  if (p.dead || p.dash) return;
  const names = { wave: 'emote_wave', dance: 'emote_dance', cheer: 'emote_cheer', sit: 'emote_sit' };
  if (!Object.hasOwn(names, e)) return;
  w.emit('em', p.x, p.y, p.id, names[e]);
}

// ------------------------------------------------------------------ npc interaction, shops, stash
function npcNear(w, p, id, r = 7) {
  const n = w.map.npcs.find((x) => x.id === id);
  if (!n) return null;
  return Math.hypot(n.x - p.x, n.y - p.y) <= r ? n : null;
}
function genStock(w, p) {
  const lvl = p.ch.level;
  const items = [];
  for (let i = 0; i < 14; i++) {
    const rar = w.rng() < 0.12 ? 2 : w.rng() < 0.45 ? 1 : 0;
    const slot = ['weapon', 'weapon', 'offhand', 'head', 'chest', 'hands', 'feet', 'amulet', 'ring', 'chest', 'head', 'feet'][i % 12];
    items.push(genItem(() => w.rng(), Math.max(1, lvl + (w.rng() < 0.5 ? 1 : 0)), { rarity: rar, slot, cls: p.ch.cls }));
  }
  return items;
}
export function interact(w, p, id) {
  const n = npcNear(w, p, id); if (!n) return p.err('npc', 'Too far away');
  if (n.shop === 'gear') {
    if (!p.shop || w.time - p.shop.at > 300 || p.shop.lvl !== p.ch.level) p.shop = { at: w.time, lvl: p.ch.level, items: genStock(w, p) };
    p.sendObj({ k: 'shop', npc: n.id, name: n.name, role: n.role, items: p.shop.items.map((it) => ({ it, price: buyPrice(it) })) });
  } else if (n.shop === 'potions') {
    p.sendObj({ k: 'shop', npc: n.id, name: n.name, role: n.role, pots: { price: potionPrice(p.ch.level) } });
  } else if (n.shop === 'gamble') {
    const base = 30 + p.ch.level * 18;
    p.sendObj({ k: 'shop', npc: n.id, name: n.name, role: n.role, gamble: { weapon: Math.round(base * 1.6), offhand: base, head: base, chest: base, hands: base, feet: base, amulet: Math.round(base * 1.5), ring: Math.round(base * 1.4) } });
  } else if (n.stash) {
    p.sendObj({ k: 'stash', name: n.name });
  } else if (n.board) {
    p.sendObj({ k: 'board', hall: w.store.world.hall.slice(0, 12), bossKills: w.store.world.boss.kills, top: (w.store.world.top || []).slice(0, 10), online: [...w.players.values()].filter((q) => q.joined).map((q) => ({ n: q.ch.name, c: q.ch.cls, l: q.ch.level })).sort((a, b) => b.l - a.l).slice(0, 20) });
  } else if (n.lore !== undefined) {
    p.sendObj({ k: 'lore', name: n.name, role: n.role, text: 'The lamps hold, traveller — for now. Past this gate the dusk never ends. The Gloamwood first, then the Reach, then the Vaults beneath the Cinder Crown. Orvane snuffed the First Flame down there. Bring friends. Bring light. And come back to tell us about it.' });
  } else if (n.shrine) {
    p.hp = p.S.maxHp; p.res = Math.max(p.res, p.S.maxRes * 0.5); p.sendObj({ k: 'shrine', respecCost: p.ch.level * 40 }); w.emit('shr', n.x, n.y, p.id);
  }
}
export function shopOp(w, p, m) {
  if (m.op === 'buy') {
    if (!npcNear(w, p, 'smith')) return p.err('npc', 'Too far away');
    const idx = m.i | 0; const it = p.shop?.items[idx]; if (!it) return;
    const price = buyPrice(it);
    if (p.ch.gold < price) return p.err('shop', 'Not enough gold');
    if (p.freeSlot() < 0) return p.err('inv', 'Inventory full');
    p.ch.gold -= price; p.shop.items[idx] = null; p.shop.items = p.shop.items.filter(Boolean);
    p.giveItem(it); p.dirty.add('gold'); p.sendObj({ k: 'shop', npc: 'smith', name: 'Odo Brassfist', role: 'Blacksmith', items: p.shop.items.map((x) => ({ it: x, price: buyPrice(x) })) });
    p.sendObj({ k: 'snd', s: 'buy' });
  } else if (m.op === 'sell') {
    if (!w.map.npcs.some((n) => (n.shop === 'gear' || n.shop === 'potions' || n.shop === 'gamble') && Math.hypot(n.x - p.x, n.y - p.y) <= 7)) return p.err('npc', 'Visit a merchant');
    const i = m.i | 0, it = p.ch.inv[i]; if (!it) return;
    p.ch.gold += sellPrice(it); p.ch.inv[i] = null; p.dirty.add('inv'); p.dirty.add('gold');
    p.sendObj({ k: 'snd', s: 'sell' });
  } else if (m.op === 'pot') {
    if (!npcNear(w, p, 'alch')) return p.err('npc', 'Too far away');
    const kind = m.t === 'mp' ? 'mp' : 'hp'; const n = Math.max(1, Math.min(10, m.n | 0 || 1));
    const price = potionPrice(p.ch.level) * n;
    if (p.ch.pots[kind] + n > 25) return p.err('shop', 'You cannot carry more');
    if (p.ch.gold < price) return p.err('shop', 'Not enough gold');
    p.ch.gold -= price; p.ch.pots[kind] += n; p.dirty.add('gold'); p.dirty.add('pots'); p.sendObj({ k: 'snd', s: 'buy' });
  } else if (m.op === 'gamble') {
    if (!npcNear(w, p, 'gamb')) return p.err('npc', 'Too far away');
    const slot = String(m.slot); const base = 30 + p.ch.level * 18;
    const costs = { weapon: base * 1.6, offhand: base, head: base, chest: base, hands: base, feet: base, amulet: base * 1.5, ring: base * 1.4 };
    if (!Object.hasOwn(costs, slot)) return; const price = Math.round(costs[slot]);
    if (!Number.isFinite(price) || price <= 0) return;
    if (!(p.ch.gold >= price)) return p.err('shop', 'Not enough gold');
    if (p.freeSlot() < 0) return p.err('inv', 'Inventory full');
    p.ch.gold -= price;
    const r = w.rng(); const rar = r < 0.04 ? 3 : r < 0.24 ? 2 : r < 0.72 ? 1 : 0;
    const it = genItem(() => w.rng(), p.ch.level + (w.rng() < 0.5 ? 1 : 0), { rarity: rar, slot, cls: p.ch.cls, src: 'chest' });
    p.giveItem(it); p.dirty.add('gold'); p.sendObj({ k: 'gambled', it }); p.sendObj({ k: 'snd', s: 'buy' });
  }
}
export function stashOp(w, p, m) {
  if (!npcNear(w, p, 'stash', 8)) return p.err('npc', 'Too far from the stash');
  const ch = p.ch;
  const src = m.from === 'stash' ? ch.stash : ch.inv, dst = m.from === 'stash' ? ch.inv : ch.stash;
  const i = m.i | 0; if (!(i >= 0 && i < src.length) || !src[i]) return;
  const j = dst.indexOf(null); if (j < 0) return p.err('inv', 'No room');
  dst[j] = src[i]; src[i] = null; p.dirty.add('inv'); p.dirty.add('stash');
}
export function trashItem(w, p, i) {
  const it = p.ch.inv[i | 0]; if (!it) return;
  p.ch.inv[i | 0] = null; p.dirty.add('inv');
}
export function swapInv(w, p, a, b) {
  const inv = p.ch.inv; a |= 0; b |= 0;
  if (a < 0 || b < 0 || a >= INV_SIZE || b >= INV_SIZE || a === b) return;
  [inv[a], inv[b]] = [inv[b], inv[a]]; p.dirty.add('inv');
}

// ------------------------------------------------------------------ lantern caches
export function openChest(w, p, id) {
  const c = w.map.chests.find((x) => x.id === id); if (!c || p.dead) return;
  if (Math.hypot(c.x - p.x, c.y - p.y) > 4.2) return p.err('chest', 'Too far away');
  p.chestCd ||= {};
  if ((p.chestCd[id] || 0) > w.time) return p.err('chest', 'Already looted — it refills in a few minutes');
  p.chestCd[id] = w.time + 300;
  const lvl = Math.max(1, Math.round(require_level(c)));
  const n = 1 + (w.rng() < 0.6 ? 1 : 0) + (w.rng() < 0.2 ? 1 : 0);
  for (let i = 0; i < n; i++) { const a = w.rng() * 6.28, d = 1.2 + w.rng() * 1.4; const o = nearestOpen(w.map, w.map.solid, c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, 0.35); p.addDrop({ item: genItem(() => w.rng(), lvl + 1, { src: 'chest', cls: p.ch.cls, mf: p.S.mf }), x: o[0], y: o[1], from: 'chest' }); }
  p.addDrop({ gold: Math.round((20 + lvl * 9) * (0.7 + w.rng() * 0.8) * (1 + p.S.gf / 100)), x: c.x + 0.5, y: c.y + 1.6 });
  if (w.rng() < 0.35) p.addDrop({ pot: w.rng() < 0.6 ? 'hp' : 'mp', x: c.x - 0.6, y: c.y + 1.4 });
  w.emit('cho', c.x, c.y, p.id, id);
  p.sendObj({ k: 'chestok', id, until: 300 });
}
function require_level(c) { return levelAt(c.zone, c.y); }

// ------------------------------------------------------------------ revive / respawn
export function startRevive(w, p, id) {
  const q = w.players.get(id);
  if (!q || !q.dead || p.dead || q === p) return;
  if (Math.hypot(q.x - p.x, q.y - p.y) > 4.5) return p.err('revive', 'Move closer');
  const dur = p.S.pw.reviver ? 1.5 : 4;
  p.rv = { id, until: w.time + dur, dur };
  w.emit('rvs', p.x, p.y, p.id, q.id, dur);
}
export function updateRevive(w, p, t) {
  const rv = p.rv; const q = w.players.get(rv.id);
  if (!q || !q.dead || p.dead || Math.hypot(q.x - p.x, q.y - p.y) > 5.5 || p.stunUntil > t || p.dash) { p.rv = null; w.emit('rve', p.x, p.y, p.id); return; }
  if (t >= rv.until) {
    p.rv = null;
    q.dead = false; q.hp = q.S.maxHp * (p.S.pw.reviver ? 0.6 : 0.5); q.invulnUntil = t + 2.5; q.dirtyForce = true;
    q.msg(`${p.ch.name} revived you.`, 'good');
    w.emit('rev', q.x, q.y, q.id);
  }
}
export function respawn(w, p) {
  if (!p.dead || w.time - p.deadAt < 2.0) return;
  p.dead = false; p.hp = p.S.maxHp; p.res = Math.min(p.S.maxRes, p.res);
  p.teleport(w.map.spawn.x + (w.rng() - 0.5) * 6, w.map.spawn.y + (w.rng() - 0.5) * 3);
  p.invulnUntil = w.time + 2;
  w.emit('port', p.x, p.y, p.id);
}

export function onLeave(w, p) {
  cancelTrade(w, p, `${p.ch.name} disconnected`);
  leaveParty(w, p);
  for (const q of w.players.values()) { q.invites.delete(p.id); }
  if (!/^Bot[a-z0-9]{6,}$/.test(p.ch.name) && !w.film) w.broadcast({ k: 'sys', t: `${p.ch.name} left.`, id: p.id });
}

export function update(w) {
  if (w.tick % 10 === 0) {
    for (const pa of w.parties.values()) sendParty(w, pa);
    Combat.partyAuras(w);
  }
  // trades auto-cancel when too far
  if (w.tick % 20 === 0) for (const tr of w.trades.values()) { const A = w.players.get(tr.a), B = w.players.get(tr.b); if (!A || !B || A.dead || B.dead || Math.hypot(A.x - B.x, A.y - B.y) > 18) { cancelTrade(w, A || B, 'Trade cancelled'); break; } }
}
