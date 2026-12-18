// UI dev harness: a mock G so every screen can be exercised without a server.
// ?login=1  ?open=inv,char,skills,map,help  ?npc=quarter|gambler|smith|keeper  ?trade=1  ?dead=1  ?boss=1  ?way=1  ?cls=kindler
import { createState } from '../state.js';
import { initUI, updateUI } from './index.js';
import { CLASSES, BASES, BASE_IDS, UNIQUES, MODS, xpToNext, INV_SIZE, FLASK_PRICE, gamblePrice } from '../../../shared/defs.js';
import { baseStats } from '../../../shared/items.js';
import { mulberry32 } from '../../../shared/util.js';

const q = new URLSearchParams(location.search);
const G = createState(); window.G = G;
const rnd = mulberry32(7); let nid = 1000;
const cls = q.get('cls') || 'warden';
function mkItem(base, rar, ilvl, u) {
  const b = BASES[base]; const it = { id: nid++, base, slot: b.slot, name: b.name, rar, ilvl, req: Math.max(1, ilvl - 1), mods: [], val: Math.round(8 * ilvl * (1 + rar * 1.5)), ...baseStats(base, ilvl) };
  if (b.cls) it.cls = b.cls;
  if (u) { const d = UNIQUES[u]; it.u = u; it.name = d.name; it.mods = d.mods.map((m) => m.slice()); it.rar = 3; return it; }
  const keys = Object.keys(MODS).filter((k) => MODS[k].slots.includes(b.slot) && k !== 'skill');
  for (let i = 0; i < rar * 2; i++) { const k = keys.splice(Math.floor(rnd() * keys.length), 1)[0]; if (!k) break; const d = MODS[k]; it.mods.push([k, +(d.v[0] + rnd() * (d.v[1] - d.v[0])).toFixed(d.dec || 0)]); }
  if (rar === 1) it.name = (MODS[it.mods[0][0]].pre || 'Kindled') + ' ' + b.name; if (rar === 2) it.name = 'Gloam ' + b.name + ' of Ruin';
  return it;
}
const C = CLASSES[cls];
G.char = { name: 'Ashgrim', cls, level: 7, xp: 420, xpNext: xpToNext(7), gold: 1840, flasks: 5, attrs: { ...C.attrs }, attrPts: 6, skillPts: 2,
  skills: Object.fromEntries(C.skills.map((s, i) => [s, i < 4 ? 2 : 0])), talents: [0, -1, -1], wps: ['town', 'bridge'], quest: { i: 3, n: 2 },
  stats: { hp: 310, mp: 120, dmg: [22, 41], aps: 1.32, crit: 11.5, critDmg: 175, armor: 96, dr: 32, dodge: 4, block: 12, move: 6.8, regen: 2.4, mpRegen: 2.1, cdr: 8, mf: 14, gf: 25, aoe: 6, loh: 2, thorns: 4, ranks: Object.fromEntries(C.skills.map((s, i) => [s, i < 4 ? 2 : 0])), attrs: { str: C.attrs.str + 6, dex: C.attrs.dex, vit: C.attrs.vit + 4, wil: C.attrs.wil } } };
const items = new Array(INV_SIZE).fill(null);
const picks = [['longsword', 2], ['hatchet', 0], ['ashstaff', 1], ['longbow', 1], ['buckler', 1], ['helm', 0], ['hauberk', 2], ['gauntlets', 1], ['greaves', 0], ['ring', 2], ['amulet', 1], ['robe', 0], ['jerkin', 1], ['wand', 0], ['quiver', 0], ['focus', 1], ['circlet', 2], ['maul', 1], ['cap', 0], ['shoes', 1]];
picks.forEach(([b, r], i) => { items[i] = mkItem(b, r, 5 + (i % 4)); });
items[21] = mkItem('waraxe', 3, 7, 'gravecleaver'); items[22] = mkItem('greaves', 3, 6, 'gloamstriders'); items[30] = mkItem('duskbow', 3, 9, 'duskfang');
G.inv = { items, equip: { weapon: mkItem('shortsword', 1, 5), offhand: mkItem('towershield', 1, 6), helm: mkItem('helm', 1, 4), chest: mkItem('hauberk', 0, 4), gloves: null, boots: mkItem('shoes', 0, 3), ring: null, amulet: mkItem('amulet', 2, 5) } };
G.myId = 1; G.zone = +(q.get('zone') || 2);
const me = { id: 1, k: 'p', n: 'Ashgrim', c: cls, l: 7, x: 109.5, y: 250, f: -1.2, hp: +(q.get('hp') || 240), mhp: 310, mp: 64, st: 0 };
G.me = me; G.entities.set(1, me);
const add = (e) => G.entities.set(e.id, e);
add({ id: 2, k: 'p', n: 'Vesper', c: 'kindler', l: 8, x: 113, y: 252, f: 0, hp: 150, mhp: 220, st: 0 });
add({ id: 3, k: 'p', n: 'Thrush', c: 'nightjar', l: 6, x: 104, y: 246, f: 0, hp: 60, mhp: 200, st: 0 });
add({ id: 5, k: 'p', n: 'Stranger', c: 'warden', l: 3, x: 118, y: 240, f: 0, hp: 200, mhp: 200, st: 0 });
add({ id: 10, k: 'm', t: 'brute', l: 7, x: 112, y: 240, f: 0, hp: 620, mhp: 900, st: 0, el: 2, n: 'Rotmaw the Patient', af: ['molten', 'vampiric'] });
for (let i = 0; i < 9; i++) add({ id: 20 + i, k: 'm', t: i % 2 ? 'thorn' : 'rootling', l: 6, x: 100 + rnd() * 24, y: 232 + rnd() * 14, f: 0, hp: 20, mhp: 40, st: 0, el: i < 3 ? 1 : 0 });
add({ id: 40, k: 'l', x: 108, y: 247, it: { name: 'Widowwail', rar: 3, slot: 'weapon', base: 'longbow' } });
if (q.get('boss')) add({ id: 50, k: 'm', t: 'suneater', l: 13, x: 112, y: 236, f: 0, hp: 1400, mhp: 2600, st: 0, el: 3 });
G.party = { id: 1, leader: 1, members: [{ id: 1, name: 'Ashgrim', cls, lvl: 7 }, { id: 2, name: 'Vesper', cls: 'kindler', lvl: 8 }, { id: 3, name: 'Thrush', cls: 'nightjar', lvl: 6 }, { id: 4, name: 'Old Brann', cls: 'warden', lvl: 9 }] };
G.partyPos.set(4, { x: 112, y: 300, hp: 300, mhp: 420, lvl: 9, zone: 1 });
G.mouse.hover = q.get('boss') ? 0 : 10; G.ping = 42;
G.now = performance.now() / 1000;
G.cds = { [C.skills[2]]: { end: G.now + 4.2, dur: 7 }, flask: { end: G.now + 60, dur: 80 } };
G.chatLog = [{ ch: 'say', from: 'Vesper', fromId: 2, cls: 'kindler', text: 'anyone for the Abbey? need a warden' }, { ch: 'party', from: 'Thrush', fromId: 3, cls: 'nightjar', text: 'witch on the left, kill her first' }, { ch: 'w', from: 'Old Brann', fromId: 4, cls: 'warden', text: 'got a spare Sunforged axe if you want it' }];
const emitAll = () => { G.emit('char'); G.emit('inv'); };
Object.assign(G.act, {
  join: (name, c) => { if (/bad/i.test(name)) { setTimeout(() => G.emit('reject', 'That name belongs to someone else.'), 300); return; } G.char.name = name; me.n = name; setTimeout(() => { G.joined = true; G.emit('join'); emitAll(); G.emit('zone', G.zone); }, 300); },
  equip: (i) => { const it = G.inv.items[i]; if (!it) return; const o = G.inv.equip[it.slot]; G.inv.equip[it.slot] = it; G.inv.items[i] = o || null; G.emit('inv'); },
  unequip: (s) => { const it = G.inv.equip[s]; const i = G.inv.items.indexOf(null); if (it && i >= 0) { G.inv.items[i] = it; G.inv.equip[s] = null; G.emit('inv'); } },
  drop: (i) => { G.inv.items[i] = null; G.emit('inv'); G.emit('sys', 'Dropped.', 'info'); },
  swap: (a, b) => { const t = G.inv.items[a]; G.inv.items[a] = G.inv.items[b]; G.inv.items[b] = t; G.emit('inv'); },
  sell: (i) => { const it = G.inv.items[i]; if (!it) return; G.char.gold += it.val; G.inv.items[i] = null; emitAll(); },
  buyFlask: (n) => { G.char.flasks += n; G.char.gold -= n * FLASK_PRICE; G.emit('char'); },
  gamble: (s) => { const i = G.inv.items.indexOf(null); if (i < 0) return; G.char.gold -= gamblePrice(G.char.level, s); const b = BASE_IDS.filter((k) => BASES[k].slot === s); G.inv.items[i] = mkItem(b[Math.floor(rnd() * b.length)], Math.floor(rnd() * 3), 7); emitAll(); G.emit('sys', 'Old Sable hands you ' + G.inv.items[i].name + '.', 'loot'); },
  reforge: (i) => { const it = G.inv.items[i]; G.char.gold -= it.val * 4 + 50; const n = mkItem(it.base, it.rar, it.ilvl); n.id = it.id; G.inv.items[i] = n; emitAll(); },
  heal: () => { me.hp = me.mhp; G.emit('sys', 'The Hearth warms you.', 'info'); }, respec: () => { G.char.attrPts += 12; G.emit('char'); },
  skillUp: (id) => { G.char.skills[id] = (G.char.skills[id] || 0) + 1; G.char.stats.ranks[id] = G.char.skills[id]; G.char.skillPts--; G.emit('char'); },
  attr: (k, n) => { G.char.attrs[k] += n; G.char.stats.attrs[k] += n; G.char.attrPts -= n; G.emit('char'); },
  talent: (t, c) => { G.char.talents[t] = c; G.emit('char'); },
  chat: (ch, text, to) => { const m = { ch, from: G.char.name, fromId: 1, cls, text, to }; G.chatLog.push(m); G.emit('chat', m); },
  party: (op, arg) => { G.emit('sys', 'party ' + op + ' ' + (arg || ''), 'party'); if (op === 'leave') { G.party = null; G.emit('party'); } },
  trade: (op, arg) => { const t = G.trade; if (op === 'req' || op === 'accept') { G.trade = { with: { id: 2, name: 'Vesper' }, mine: { items: [], gold: 0, locked: false, ok: false }, theirs: { items: [mkItem('pyrestaff', 2, 7), mkItem('ring', 1, 6)], gold: 250, locked: true, ok: false } }; } else if (!t) return; else if (op === 'add') { const it = G.inv.items[arg]; if (it) { t.mine.items.push(it); G.inv.items[arg] = null; G.emit('inv'); } } else if (op === 'remove') { const it = t.mine.items.splice(arg, 1)[0]; G.inv.items[G.inv.items.indexOf(null)] = it; G.emit('inv'); } else if (op === 'gold') t.mine.gold = arg; else if (op === 'lock') t.mine.locked = true; else if (op === 'unlock') t.mine.locked = false; else if (op === 'confirm') t.mine.ok = true; else if (op === 'cancel') G.trade = null; G.emit('trade'); },
  waypoint: (id) => G.emit('sys', 'Travelling to ' + id, 'info'), recall: () => G.emit('sys', 'Recalling…', 'info'), respawn: () => { G.dead = false; me.hp = me.mhp; G.emit('alive'); },
  flask: () => { if (G.char.flasks > 0) { G.char.flasks--; me.hp = Math.min(me.mhp, me.hp + 120); G.cds.flask = { end: G.now + 8, dur: 8 }; } }, inspect: (id) => G.emit('inspect', { id, name: 'Vesper', cls: 'kindler', level: 8, equip: { weapon: mkItem('pyrestaff', 2, 7), helm: mkItem('circlet', 2, 7), chest: mkItem('robe', 1, 6) } }),
  castSlot: (s) => { const id = C.skills[s]; G.cds[id] = { end: G.now + 5, dur: 5 }; },
});
if (q.get('film')) G.film = true;
initUI(G);
if (!q.get('login')) { G.joined = true; G.emit('join'); emitAll(); if (q.get('zone')) G.emit('zone', G.zone); }
for (const p of (q.get('open') || '').split(',')) if (p) window.dispatchEvent(new KeyboardEvent('keydown', { key: { inv: 'i', char: 'c', skills: 'k', map: 'm', help: 'h' }[p] || p }));
if (q.get('npc')) { const n = G.world.pois.npcs.find((x) => x.id === q.get('npc')); if (n) { me.x = n.x + 1; me.y = n.y + 2; G.zone = 0; } G.emit('npc', q.get('npc')); }
if (q.get('way')) G.emit('waystone', 'bridge');
if (q.get('trade')) G.act.trade('req', 2);
if (q.get('dead')) { G.dead = true; me.hp = 0; G.emit('dead'); }
if (q.get('pops')) { G.emit('pinv', 5, 'Stranger'); G.emit('treq', 3, 'Thrush'); G.emit('sys', 'Witch-Hunt complete', 'quest'); G.emit('sys', 'You find Widowwail.', 'loot'); G.emit('playermenu', 5, 900, 520); }
let last = performance.now();
(function loop() { const n = performance.now(); const dt = Math.min(0.1, (n - last) / 1000); last = n; G.now = n / 1000; G.dt = dt; if (!q.get('static')) { me.mp = Math.min(120, me.mp + dt * 2); } updateUI(dt); requestAnimationFrame(loop); })();
