// Chat, parties and trading. Server only.
import { PARTY_MAX, INV_SIZE } from '../shared/defs.js';
import { dist } from '../shared/util.js';

const clean = (s, n = 200) => String(s).replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, n);
const byName = (R, name) => { const n = String(name || '').toLowerCase(); for (const p of R.players.values()) if (p.name.toLowerCase() === n) return p; return null; };

export function chat(R, p, ch, text, to) {
  if (typeof text !== 'string') return;
  const t = Date.now();
  p.chatTimes = p.chatTimes.filter((x) => t - x < 10000);
  if (p.chatTimes.length >= 8) return p.warn('You are talking too fast.');
  p.chatTimes.push(t);
  text = clean(text); if (!text) return;
  const msg = ['chat', { ch: 'say', from: p.name, fromId: p.id, text, cls: p.cls }];
  if (ch === 'party') {
    const party = R.parties.get(p.partyId); if (!party) return p.warn('You are not in a party.');
    msg[1].ch = 'party'; const s = JSON.stringify(msg);
    for (const id of party.members) { const q = R.players.get(id); if (q) q.sendRaw(s); }
  } else if (ch === 'w') {
    const q = byName(R, to); if (!q) return p.warn('No one by that name is here.');
    msg[1].ch = 'w'; msg[1].to = q.name; const s = JSON.stringify(msg);
    q.sendRaw(s); if (q !== p) p.sendRaw(s);
  } else {
    R.sendAll(msg);
    R.emit(p.x, p.y, ['say', p.id, text.slice(0, 90)]);
  }
}

// ------------------------------------------------------------------------------- parties
function partyMsg(R, party) {
  return { id: party.id, leader: party.leader, members: party.members.map((id) => { const q = R.players.get(id); return q ? { id, name: q.name, cls: q.cls, lvl: q.level } : null; }).filter(Boolean) };
}
function broadcastParty(R, party) {
  const m = JSON.stringify(['party', partyMsg(R, party)]);
  for (const id of party.members) { const q = R.players.get(id); if (q) q.sendRaw(m); }
}
function setParty(R, p, id) { p.partyId = id; p.ver++; R.emitAll(['pty', p.id, id]); }

export function leaveParty(R, p, quiet) {
  const party = R.parties.get(p.partyId); if (!party) { p.partyId = 0; return; }
  party.members = party.members.filter((id) => id !== p.id);
  setParty(R, p, 0);
  if (!quiet) p.send(['party', null]);
  if (party.members.length <= 1) {
    for (const id of party.members) { const q = R.players.get(id); if (q) { setParty(R, q, 0); q.send(['party', null]); q.send(['sys', 'Your party has disbanded.', 'party']); } }
    R.parties.delete(party.id);
  } else {
    if (party.leader === p.id) party.leader = party.members[0];
    broadcastParty(R, party);
    for (const id of party.members) { const q = R.players.get(id); if (q) q.send(['sys', `${p.name} left the party.`, 'party']); }
  }
}

export function party(R, p, op, arg) {
  if (op === 'invite') {
    const q = typeof arg === 'string' ? byName(R, arg) : R.players.get(arg);
    if (!q || q === p) return p.warn('No such player.');
    if (q.partyId) return p.warn(`${q.name} is already in a party.`);
    const party = R.parties.get(p.partyId);
    if (party && party.leader !== p.id) return p.warn('Only the party leader can invite.');
    if (party && party.members.length >= PARTY_MAX) return p.warn('Your party is full.');
    q.invitesFrom.set(p.id, R.time + 60);
    q.send(['pinv', p.id, p.name]);
    p.send(['sys', `You invited ${q.name}.`, 'party']);
  } else if (op === 'accept') {
    const q = R.players.get(arg);
    if (!q || !(p.invitesFrom.get(arg) > R.time)) return;
    p.invitesFrom.delete(arg);
    if (p.partyId) leaveParty(R, p, true);
    let party = R.parties.get(q.partyId);
    if (!party) { party = { id: R.nextPartyId++, leader: q.id, members: [q.id] }; R.parties.set(party.id, party); setParty(R, q, party.id); }
    if (party.members.length >= PARTY_MAX) return p.warn('That party is full.');
    party.members.push(p.id); setParty(R, p, party.id);
    broadcastParty(R, party);
    for (const id of party.members) { const m = R.players.get(id); if (m) m.send(['sys', `${p.name} joined the party.`, 'party']); }
  } else if (op === 'decline') {
    const q = R.players.get(arg); if (p.invitesFrom.delete(arg) && q) q.send(['sys', `${p.name} declined.`, 'party']);
  } else if (op === 'leave') {
    if (p.partyId) leaveParty(R, p);
  } else if (op === 'kick') {
    const party = R.parties.get(p.partyId), q = R.players.get(arg);
    if (!party || party.leader !== p.id || !q || q === p || !party.members.includes(q.id)) return;
    q.send(['sys', 'You were removed from the party.', 'party']);
    leaveParty(R, q);
  }
}

export function sendPartyPositions(R, p) {
  const party = R.parties.get(p.partyId); if (!party) return;
  const rows = [];
  for (const id of party.members) { const q = R.players.get(id); if (q && q !== p) rows.push([id, Math.round(q.x * 10) / 10, Math.round(q.y * 10) / 10, Math.ceil(q.hp), q.stats.hp, q.level, R.world.zoneAt(q.x, q.y)]); }
  p.send(['pm', rows]);
}

// ------------------------------------------------------------------------------- trading
function tradeView(p) {
  const tr = p.trade, q = tr.other;
  const side = (s) => ({ items: s.items.map((i) => s.owner.inv[i]).filter(Boolean), gold: s.gold, locked: s.locked, ok: s.ok });
  return { with: { id: q.id, name: q.name }, mine: side(tr.mine), theirs: side(q.trade.mine) };
}
function sendTrade(p) { p.send(['trade', tradeView(p)]); p.trade.other.send(['trade', tradeView(p.trade.other)]); }
function unlockBoth(p) { for (const s of [p.trade.mine, p.trade.other.trade.mine]) { s.locked = false; s.ok = false; } }

export function cancelTrade(R, p, why) {
  const tr = p.trade; if (!tr) return;
  const q = tr.other; p.trade = null;
  p.send(['trade', null]);
  if (q && q.trade) { q.trade = null; q.send(['trade', null]); if (why) q.send(['sys', why, 'warn']); }
  if (why) p.send(['sys', why, 'warn']);
}
export function checkTradeRange(R, p) {
  const q = p.trade && p.trade.other;
  if (q && (q.gone || dist(p.x, p.y, q.x, q.y) > 14)) cancelTrade(R, p, 'Trade cancelled: too far apart.');
}

export function trade(R, p, op, arg) {
  if (op === 'req') {
    const q = typeof arg === 'string' ? byName(R, arg) : R.players.get(arg);
    if (!q || q === p || p.dead) return p.warn('No such player.');
    if (dist(p.x, p.y, q.x, q.y) > 10) return p.warn('You must be closer to trade.');
    if (p.trade || q.trade) return p.warn('Someone is busy trading.');
    q.tradeReqFrom.set(p.id, R.time + 45);
    q.send(['treq', p.id, p.name]);
    p.send(['sys', `You asked ${q.name} to trade.`, 'info']);
    return;
  }
  if (op === 'accept') {
    const q = R.players.get(arg);
    if (!q || !(p.tradeReqFrom.get(arg) > R.time) || p.trade || q.trade || dist(p.x, p.y, q.x, q.y) > 12) return;
    p.tradeReqFrom.delete(arg);
    p.trade = { other: q, mine: { owner: p, items: [], gold: 0, locked: false, ok: false } };
    q.trade = { other: p, mine: { owner: q, items: [], gold: 0, locked: false, ok: false } };
    return sendTrade(p);
  }
  if (op === 'decline') { const q = R.players.get(arg); if (p.tradeReqFrom.delete(arg) && q) q.send(['sys', `${p.name} declined to trade.`, 'info']); return; }
  const tr = p.trade; if (!tr) return;
  const mine = tr.mine, q = tr.other, theirs = q.trade.mine;
  if (op === 'cancel') return cancelTrade(R, p, 'Trade cancelled.');
  if (op === 'add') {
    if (!Number.isInteger(arg) || arg < 0 || arg >= INV_SIZE || !p.inv[arg] || mine.items.includes(arg) || mine.items.length >= 8) return;
    mine.items.push(arg); unlockBoth(p);
  } else if (op === 'remove') {
    if (!Number.isInteger(arg) || arg < 0 || arg >= mine.items.length) return;
    mine.items.splice(arg, 1); unlockBoth(p);
  } else if (op === 'gold') {
    if (!Number.isInteger(arg) || arg < 0) return;
    mine.gold = Math.min(arg, p.gold); unlockBoth(p);
  } else if (op === 'lock') { mine.locked = true; }
  else if (op === 'unlock') { unlockBoth(p); }
  else if (op === 'confirm') {
    if (!mine.locked || !theirs.locked) return p.warn('Both sides must lock first.');
    mine.ok = true;
    if (theirs.ok) return finishTrade(R, p, q);
  } else return;
  sendTrade(p);
}

function finishTrade(R, p, q) {
  const a = p.trade.mine, b = q.trade.mine;
  const give = (s) => s.items.map((i) => s.owner.inv[i]);
  const ai = give(a), bi = give(b);
  const free = (pl, s) => pl.inv.filter((x) => !x).length + s.items.length;
  // validate everything again, then swap atomically
  if (ai.includes(null) || bi.includes(null) || ai.includes(undefined) || bi.includes(undefined) || a.gold > p.gold || b.gold > q.gold || a.gold < 0 || b.gold < 0) return cancelTrade(R, p, 'Trade failed.');
  if (free(p, a) < bi.length || free(q, b) < ai.length) return cancelTrade(R, p, 'Trade failed: not enough bag space.');
  p.trade = null; q.trade = null;
  for (const i of a.items) p.inv[i] = null;
  for (const i of b.items) q.inv[i] = null;
  for (const it of bi) p.inv[p.inv.indexOf(null)] = it;
  for (const it of ai) q.inv[q.inv.indexOf(null)] = it;
  p.gold += b.gold - a.gold; q.gold += a.gold - b.gold;
  for (const x of [p, q]) { x.invDirty = true; x.charDirty = true; x.dirty = true; x.send(['trade', null]); x.send(['sys', 'Trade complete.', 'loot']); }
  if (R.savePlayer) { R.savePlayer(p); R.savePlayer(q); } // both sides hit the disk together
}

export function onLeave(R, p) {
  if (p.trade) cancelTrade(R, p, 'Trade cancelled: they left.');
  if (p.partyId) leaveParty(R, p, true);
}
