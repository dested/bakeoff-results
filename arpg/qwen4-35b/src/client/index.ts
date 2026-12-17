// Cinderreach client - bootstrap: network, input, HUD, film autopilot.
import { AREAS, CLASSES, SKILLS, SKILL_MAP, RARITY, type AreaId, type ClassId, type ItemInst } from '../shared/config';
import type { ClientMsg, ServerMsg, SnapEnt, GameEvent } from '../shared/protocol';
import { WebGLRenderer } from './render';
import { SoundEngine } from './audio';
import { buildItemIcon } from './art';
import { genName, mulberry32 } from '../shared/util';
import { solidsFor } from '../shared/props';
import { AREAS as A } from '../shared/config';

const params = new URLSearchParams(location.search);
const FILM = params.has('film');

// ------------------------------------------------------------------ state
let ws: WebSocket | null = null;
let me: any = null;
let world: any = null;
const ents = new Map<number, SnapEnt>();
let myPos = { x: 0, y: 0 };
let myTarget: { x: number; y: number } | null = null;
let cds = new Map<string, number>();
let atkT = 0;
let chatLog: { from: string; text: string; ch: string }[] = [];
let partyMembers: any[] = [];
let tradeState: any = null;
let boonsPending: string[] = [];
let shopItems: any[] = [];
let targetId: number | null = null;
let areaName = '';
let dead = false;
let seq = 0;

const sound = new SoundEngine();

// ------------------------------------------------------------------ dom
const root = document.getElementById('app')!;
root.innerHTML = `
<canvas id="gl"></canvas><canvas id="ov"></canvas>
<div id="hud">
  <div id="topleft">
    <div id="portrait"></div>
    <div id="bars">
      <div class="bar hp"><div id="hpfill"></div><span id="hptext"></span></div>
      <div class="bar mp"><div id="mpfill"></div><span id="mptext"></span></div>
      <div class="bar xp"><div id="xpfill"></div></div>
      <div id="lvltxt"></div>
    </div>
  </div>
  <div id="areatitle"></div>
  <div id="bossbar" style="display:none"><div id="bossfill"></div><span id="bosstxt"></span></div>
  <div id="targetbar" style="display:none"><span id="targettxt"></span><div class="bar tgt"><div id="tgtfill"></div></div></div>
  <div id="skillbar"></div>
  <div id="rightcol">
    <div id="partybox" style="display:none"></div>
    <div id="chatbox"></div>
    <input id="chatinput" placeholder="press Enter to talk" style="display:none"/>
  </div>
  <div id="invpanel" class="panel" style="display:none"></div>
  <div id="charpanel" class="panel" style="display:none"></div>
  <div id="tradepanel" class="panel" style="display:none"></div>
  <div id="shoppanel" class="panel" style="display:none"></div>
  <div id="boonpanel" style="display:none"></div>
  <div id="deathoverlay" style="display:none"><div>You have fallen.<br><small>the ash keeps what it takes</small><br><button id="respawnbtn">Return to Emberhold</button></div></div>
  <div id="toasts"></div>
</div>`;

const style = document.createElement('style');
style.textContent = `
html,body{margin:0;overflow:hidden;background:#000;font-family:'Segoe UI',system-ui,sans-serif;color:#e8d9b0}
#gl,#ov{position:absolute;inset:0;width:100vw;height:100vh}
#ov{pointer-events:none}
#hud{position:absolute;inset:0;pointer-events:none}
#hud *{pointer-events:auto}
#topleft{position:absolute;top:12px;left:12px;display:flex;gap:10px;align-items:center}
#portrait{width:56px;height:56px;border:2px solid #6b5a33;border-radius:6px;background:#1a140c}
.bar{position:relative;width:220px;height:16px;background:#241c10;border:1px solid #000;border-radius:3px;overflow:hidden;margin-bottom:3px}
.bar>div{height:100%;width:100%}
.hp>div{background:linear-gradient(#e05545,#a02a20)}
.mp>div{background:linear-gradient(#4aa8ff,#2060c0)}
.xp{height:6px}.xp>div{background:#c9b26a}
.bar span{position:absolute;inset:0;text-align:center;font-size:11px;line-height:16px;text-shadow:0 1px 2px #000}
#lvltxt{font-size:12px;color:#c9b26a}
#areatitle{position:absolute;top:14px;left:50%;transform:translateX(-50%);font-size:20px;letter-spacing:2px;color:#e8d9b0;text-shadow:0 2px 6px #000;opacity:0;transition:opacity 1s}
#bossbar{position:absolute;top:60px;left:50%;transform:translateX(-50%);width:420px;height:18px;background:#241c10;border:1px solid #6b5a33;border-radius:4px;overflow:hidden}
#bossfill{height:100%;background:linear-gradient(#c9b26a,#8a6a1a);width:100%}
#bosstxt{position:absolute;inset:0;text-align:center;font-size:12px;line-height:18px;text-shadow:0 1px 2px #000}
#targetbar{position:absolute;top:12px;right:12px;width:200px}
.tgt{height:10px}.tgt>div{background:#e05545}
#skillbar{position:absolute;bottom:14px;left:50%;transform:translateX(-50%);display:flex;gap:6px}
.skill{position:relative;width:52px;height:52px;background:#1a140c;border:2px solid #6b5a33;border-radius:6px;cursor:pointer;overflow:hidden}
.skill .glyph{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:bold}
.skill .cd{position:absolute;left:0;bottom:0;width:100%;background:rgba(0,0,0,0.7)}
.skill .key{position:absolute;top:1px;left:3px;font-size:10px;color:#c9b26a}
.skill .mana{position:absolute;bottom:1px;right:3px;font-size:9px;color:#4aa8ff}
#rightcol{position:absolute;right:12px;bottom:12px;width:300px;display:flex;flex-direction:column;gap:6px}
#chatbox{max-height:180px;overflow-y:auto;font-size:12px;background:rgba(10,8,4,0.55);border:1px solid #3a2f1a;border-radius:4px;padding:6px}
#chatbox div{margin-bottom:2px;text-shadow:0 1px 2px #000}
#chatinput{width:100%;background:#1a140c;border:1px solid #6b5a33;color:#e8d9b0;padding:4px}
#partybox{background:rgba(10,8,4,0.55);border:1px solid #3a2f1a;border-radius:4px;padding:6px;font-size:12px}
.panel{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:rgba(16,12,6,0.94);border:2px solid #6b5a33;border-radius:8px;padding:14px;min-width:420px;max-width:640px;max-height:80vh;overflow-y:auto}
.panel h3{margin:0 0 8px;color:#c9b26a}
.itemgrid{display:grid;grid-template-columns:repeat(6,52px);gap:6px}
.itemcell{width:52px;height:52px;border:1px solid #3a2f1a;border-radius:4px;position:relative;cursor:pointer;background:#241c10}
.itemcell img{width:100%;height:100%}
.itemcell .rq{position:absolute;inset:0;border:2px solid;border-radius:4px;pointer-events:none}
.tooltip{position:absolute;background:#100c06;border:1px solid #6b5a33;padding:8px;font-size:12px;z-index:50;max-width:260px;pointer-events:none}
#boonpanel{position:absolute;left:50%;top:40%;transform:translate(-50%,-50%);display:flex;gap:12px}
.boon{width:180px;background:rgba(16,12,6,0.95);border:2px solid #c9b26a;border-radius:8px;padding:12px;cursor:pointer;text-align:center}
.boon:hover{background:#2a2010}
#deathoverlay{position:absolute;inset:0;background:rgba(20,0,0,0.6);display:flex;align-items:center;justify-content:center;text-align:center;font-size:26px}
#deathoverlay button{margin-top:14px;padding:8px 18px;background:#6b5a33;border:none;color:#fff;border-radius:4px;cursor:pointer}
#toasts{position:absolute;left:50%;bottom:90px;transform:translateX(-50%);display:flex;flex-direction:column;gap:4px;align-items:center}
.toast{background:rgba(10,8,4,0.8);border:1px solid #6b5a33;border-radius:4px;padding:4px 12px;font-size:13px;animation:fade 3s forwards}
@keyframes fade{0%{opacity:0}10%{opacity:1}80%{opacity:1}100%{opacity:0}}
`;
document.head.appendChild(style);

const glCanvas = document.getElementById('gl') as HTMLCanvasElement;
const ovCanvas = document.getElementById('ov') as HTMLCanvasElement;
const renderer = new WebGLRenderer(glCanvas, ovCanvas);

// ------------------------------------------------------------------ net
function connect() {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  ws = new WebSocket(`${proto}://${location.host}/ws`);
  ws.onopen = () => {
    const saved = localStorage.getItem('cinderreach_token');
    const name = localStorage.getItem('cinderreach_name') || (FILM ? 'AshenPilgrim' : genName(mulberry32(Date.now())));
    const cls = (localStorage.getItem('cinderreach_cls') || 'warden') as ClassId;
    send({ t: 'hello', name, cls, token: saved || undefined });
  };
  ws.onmessage = (ev) => {
    let m: ServerMsg;
    try { m = JSON.parse(ev.data); } catch { return; }
    onMsg(m);
  };
  ws.onclose = () => { setTimeout(connect, 2000); };
}
function send(m: ClientMsg) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); }

function onMsg(m: ServerMsg) {
  switch (m.t) {
    case 'welcome':
      me = m.you; world = m.world;
      localStorage.setItem('cinderreach_token', me.token);
      localStorage.setItem('cinderreach_name', me.name);
      localStorage.setItem('cinderreach_cls', me.cls);
      myPos = { x: me.x ?? 0, y: me.y ?? 0 };
      renderer.setArea(me.area);
      areaName = AREAS[me.area as AreaId].name;
      showAreaTitle();
      buildSkillbar();
      toast(`Welcome to Cinderreach, ${me.name}.`);
      if (FILM) startFilm();
      break;
    case 'snap': {
      for (const e of m.ents) ents.set(e.i, e);
      // prune entities that have drifted far out of view (prevents stale targets/sprites)
      if (ents.size > 120) {
        for (const [k, v] of ents) {
          if (k === me?.id) continue;
          if (Math.hypot(v.x - myPos.x, v.y - myPos.y) > 60) ents.delete(k);
        }
      }
      const self = ents.get(me?.id ?? -1);
      if (self) {
        // soft correction toward authoritative position
        myPos.x += (self.x - myPos.x) * 0.25;
        myPos.y += (self.y - myPos.y) * 0.25;
      }
      for (const ev of m.ev) handleEvent(ev);
      break;
    }
    case 'inv': me.inv = m.inv; me.eq = m.eq; me.gold = m.gold; me.potions = m.potions; renderInv(); renderChar(); break;
    case 'stats': me.stats = m.stats; me.hp = m.hp; me.mp = m.mp; me.hpMax = m.stats.hpMax; me.mpMax = m.stats.mpMax; break;
    case 'you': Object.assign(me, m.you); break;
    case 'area': if (me) me.area = m.id; ents.clear(); targetId = null; renderer.setArea(m.id as AreaId); areaName = m.name; showAreaTitle(); sound.ambience(m.id as AreaId); sound.music(trackFor(m.id)); break;
    case 'gold': me.gold = m.total; break;
    case 'chat': addChat(m.msg); break;
    case 'party': if (m.op === 'state') { partyMembers = m.members || []; renderParty(); } else if (m.text) toast(m.text); break;
    case 'trade': tradeState = m.state; renderTrade(); break;
    case 'boons': boonsPending = m.options; renderBoons(); break;
    case 'shop': shopItems = m.items; renderShop(); break;
    case 'err': if (m.code === 'dead') { dead = true; document.getElementById('deathoverlay')!.style.display = 'flex'; } else if (m.code !== 'rate') toast(m.msg, '#e05545'); break;
  }
}

function handleEvent(ev: GameEvent) {
  switch (ev.k) {
    case 'dmg': {
      const b = ents.get(ev.b);
      if (b) renderer.addFloat(b.x, b.y, String(ev.v), ev.crit ? '#ffd166' : (ev.kind === 'miss' ? '#aaa' : '#fff'), ev.crit);
      if (ev.a === me?.id && ev.b === me?.id) { /* self hit */ }
      sound.sfx(ev.crit ? 'crit' : 'hit_light', { x: b?.x, y: b?.y });
      break;
    }
    case 'heal': { const a = ents.get(ev.a); if (a) renderer.addFloat(a.x, a.y, '+' + ev.v, '#7ad46a'); break; }
    case 'die': {
      const e = ents.get(ev.i);
      if (e) ents.delete(ev.i);
      if (ev.i === me?.id) { dead = true; document.getElementById('deathoverlay')!.style.display = 'flex'; }
      break;
    }
    case 'spawn': { ents.set(ev.i, { i: ev.i, x: ev.x, y: ev.y, d: 0, a: 0, h: 1, t: ev.t === 'm' ? 'm' : ev.t === 'p' ? 'p' : 'n', c: ev.c, n: ev.n }); break; }
    case 'despawn': ents.delete(ev.i); break;
    case 'fx': renderer.spawnFxEvent(ev.id, ev.x ?? myPos.x, ev.y ?? myPos.y, ev.tx, ev.ty, ev.r); sound.sfx(ev.id, { x: ev.x, y: ev.y }); break;
    case 'sfx': sound.sfx(ev.id, { x: ev.x, y: ev.y }); break;
    case 'shake': renderer.shake(ev.v); break;
    case 'msg': toast(ev.text, ev.kind === 'boss' ? '#c9b26a' : ev.kind === 'loot' ? '#5ad46a' : '#e8d9b0'); break;
    case 'loot': {
      if (ev.item) toast(`Picked up ${ev.item.name} (${(RARITY as any)[ev.item.rarity].name})`, (RARITY as any)[ev.item.rarity].color);
      else if (ev.gold) toast(`+${ev.gold} gold`, '#ffd166');
      else if (ev.potion) toast(`+${ev.potion} draught`, '#ff5a5a');
      break;
    }
    case 'lvl': toast(`Level ${ev.lv}!`, '#ffd166'); break;
    case 'boss': {
      const bb = document.getElementById('bossbar')!;
      bb.style.display = 'block';
      document.getElementById('bosstxt')!.textContent = `${ev.name} - phase ${ev.phase}${ev.enrage ? ' (enraged)' : ''}`;
      document.getElementById('bossfill')!.style.width = (ev.hp / ev.hpMax * 100) + '%';
      break;
    }
    case 'xp': break;
  }
}

// ------------------------------------------------------------------ hud helpers
function toast(text: string, col = '#e8d9b0') {
  const t = document.createElement('div');
  t.className = 'toast'; t.style.color = col; t.textContent = text;
  document.getElementById('toasts')!.appendChild(t);
  setTimeout(() => t.remove(), 3000);
}
function addChat(m: any) {
  chatLog.push(m); if (chatLog.length > 60) chatLog.shift();
  const box = document.getElementById('chatbox')!;
  const col = m.ch === 'party' ? '#4aa8ff' : m.ch === 'system' ? '#c9b26a' : m.ch === 'whisper' ? '#9d6bff' : '#e8d9b0';
  const pre = m.ch === 'system' ? '' : m.ch === 'party' ? '[P] ' : m.ch === 'whisper' ? `[W→${m.to}] ` : '';
  box.innerHTML += `<div style="color:${col}">${pre}${m.from ? m.from + ': ' : ''}${escapeHtml(m.text)}</div>`;
  box.scrollTop = box.scrollHeight;
}
function escapeHtml(s: string) { return s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c] as string)); }
function showAreaTitle() {
  const el = document.getElementById('areatitle')!;
  el.textContent = areaName.toUpperCase();
  el.style.opacity = '1';
  setTimeout(() => { el.style.opacity = '0'; }, 2600);
}
function trackFor(a: AreaId) {
  if (a === 'town') return 'town';
  if (a === 'throne') return 'boss';
  return a as any;
}

function buildSkillbar() {
  if (!me) return;
  const bar = document.getElementById('skillbar')!;
  bar.innerHTML = '';
  const cls = me.cls as ClassId;
  const skills = SKILLS.filter(s => s.cls === cls);
  skills.forEach((s, i) => {
    const unlocked = s.level <= (me.level || 1);
    const el = document.createElement('div');
    el.className = 'skill'; el.dataset.id = s.id;
    el.innerHTML = `<div class="glyph" style="color:${unlocked ? '#e8d9b0' : '#555'}">${s.name[0]}</div><div class="key">${i + 1}</div><div class="mana">${s.mana}</div><div class="cd" style="height:0%"></div>`;
    el.title = `${s.name} - ${s.desc}`;
    el.onclick = () => useSkill(s.id);
    bar.appendChild(el);
  });
}

function useSkill(id: string) {
  const s = SKILL_MAP[id];
  if (!s || !me || dead) return;
  if ((cds.get(id) || 0) > performance.now()) return;
  // choose target: current target or nearest monster in range
  let tgt = targetId;
  if (tgt == null || !ents.has(tgt)) tgt = nearestMonster(s.range);
  cds.set(id, performance.now() + s.cd * 1000 * (1 - (me.stats?.cdrPct || 0)));
  send({ t: 'skill', id, target: tgt ?? undefined, x: myTarget?.x, y: myTarget?.y, seq: ++seq });
  sound.sfx(s.sfx, { x: myPos.x, y: myPos.y });
}

function nearestMonster(range: number): number | null {
  let best: number | null = null, bd = range;
  for (const e of ents.values()) {
    if (e.t !== 'm' || e.h <= 0) continue;
    const d = Math.hypot(e.x - myPos.x, e.y - myPos.y);
    if (d < bd) { bd = d; best = e.i; }
  }
  return best;
}

function renderInv() {
  const p = document.getElementById('invpanel')!;
  if (p.style.display === 'none') return;
  let html = '<h3>Satchel &nbsp;<small style="color:#ffd166">' + (me.gold || 0) + ' gold</small></h3><div class="itemgrid">';
  for (const it of me.inv || []) {
    html += `<div class="itemcell" data-uid="${it.uid}"><img src="${iconFor(it)}"><div class="rq" style="border-color:${(RARITY as any)[it.rarity].color}"></div></div>`;
  }
  html += '</div><h3 style="margin-top:12px">Equipped</h3><div class="itemgrid">';
  for (const slot of ['weapon', 'offhand', 'helm', 'chest', 'boots', 'ring', 'amulet']) {
    const it = me.eq?.[slot];
    html += `<div class="itemcell" data-slot="${slot}">${it ? `<img src="${iconFor(it)}"><div class="rq" style="border-color:${(RARITY as any)[it.rarity].color}"></div>` : ''}</div>`;
  }
  html += '</div>';
  p.innerHTML = html;
  p.querySelectorAll('.itemcell[data-uid]').forEach(el2 => {
    (el2 as HTMLElement).onclick = () => { send({ t: 'equip', uid: Number((el2 as HTMLElement).dataset.uid) }); };
  });
  p.querySelectorAll('.itemcell[data-slot]').forEach(el2 => {
    (el2 as HTMLElement).onclick = () => { send({ t: 'unequip', slot: (el2 as HTMLElement).dataset.slot! }); };
  });
}
const iconCache = new Map<string, string>();
function iconFor(it: ItemInst): string {
  const key = it.slot + it.rarity + (it.weapon || '');
  let c = iconCache.get(key);
  if (!c) { c = buildItemIcon(it.slot, it.rarity, it.weapon).toDataURL(); iconCache.set(key, c); }
  return c;
}

function renderChar() {
  const p = document.getElementById('charpanel')!;
  if (p.style.display === 'none') return;
  const s = me.stats || {};
  p.innerHTML = `<h3>${me.name} - ${CLASSES[me.cls as ClassId].name}, level ${me.level}</h3>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;font-size:13px">
  <div>Damage ${Math.round(s.dmgMin || 0)}-${Math.round(s.dmgMax || 0)}</div><div>Attack speed ${s.atkSpeed || 1}</div>
  <div>Armor ${s.armor || 0}</div><div>Crit ${Math.round((s.crit || 0) * 100)}%</div>
  <div>Move ${s.moveSpeed || 5}</div><div>Life steal ${Math.round((s.lifeSteal || 0) * 100)}%</div>
  <div>Cooldown red ${Math.round((s.cdrPct || 0) * 100)}%</div><div>XP bonus ${Math.round((s.xpPct || 0) * 100)}%</div>
  </div><h3 style="margin-top:10px">Boons</h3><div style="font-size:12px">${(me.boons || []).map((b: string) => b).join(', ') || 'none yet'}</div>`;
}

function renderParty() {
  const box = document.getElementById('partybox')!;
  if (!partyMembers.length) { box.style.display = 'none'; return; }
  box.style.display = 'block';
  box.innerHTML = partyMembers.map(m => `<div>${m.name} ${m.level}${m.leader ? ' ★' : ''} <span style="color:#e05545">${Math.round(m.hp / m.hpMax * 100)}%</span></div>`).join('');
}

function renderTrade() {
  const p = document.getElementById('tradepanel')!;
  if (!tradeState) { p.style.display = 'none'; return; }
  p.style.display = 'block';
  p.innerHTML = `<h3>Trade</h3><div>Offering: ${tradeState.ga || 0} gold, ${(tradeState.ia || []).length} items</div>
  <div>Theirs: ${tradeState.gb || 0} gold, ${(tradeState.ib || []).length} items</div>
  <button id="tradeready">${tradeState.ra ? 'Ready ✓' : 'Ready'}</button> <button id="tradecancel">Cancel</button>`;
  document.getElementById('tradeready')!.onclick = () => send({ t: 'trade', op: 'ready' });
  document.getElementById('tradecancel')!.onclick = () => send({ t: 'trade', op: 'cancel' });
}

function renderShop() {
  const p = document.getElementById('shoppanel')!;
  p.style.display = 'block';
  p.innerHTML = '<h3>Old Renn, Broker</h3>' + shopItems.map(it => `<div style="margin:4px 0"><button data-base="${it.base}">${it.base}</button> - ${it.cost}g</div>`).join('') + '<button id="shopclose">Close</button>';
  p.querySelectorAll('button[data-base]').forEach((el) => { const b = el as HTMLElement; b.onclick = () => send({ t: 'buy', base: b.dataset.base! }); });
  document.getElementById('shopclose')!.onclick = () => { p.style.display = 'none'; };
}

function renderBoons() {
  const p = document.getElementById('boonpanel')!;
  if (!boonsPending.length) { p.style.display = 'none'; return; }
  p.style.display = 'flex';
  p.innerHTML = boonsPending.map(id => `<div class="boon" data-id="${id}"><b>${boonName(id)}</b><div style="font-size:12px;margin-top:6px">${boonDesc(id)}</div></div>`).join('');
  p.querySelectorAll('.boon').forEach(el2 => { const el = el2 as HTMLElement; el.onclick = () => { send({ t: 'boon', id: el.dataset.id! }); boonsPending = []; p.style.display = 'none'; }; });
}
function boonName(id: string) { return { b_w_power: 'Oathbreaker', b_w_stone: 'Stonehide', b_w_tempo: 'Iron Tempo', b_w_jugg: 'Juggernaut', b_e_pyre: 'Pyre', b_e_well: 'Deep Well', b_e_soul: 'Soulfeed', b_e_wind: 'Cinder Step', b_n_venom: 'Creeping Venom', b_n_edge: 'Whetted Edge', b_n_shade: 'Second Shade', b_n_hunt: 'The Hunt', b_any_ward: 'Ashen Ward', b_any_greed: 'Gravedigger', b_any_vit: 'Deep Breath' }[id] || id; }
function boonDesc(id: string) { return { b_w_power: '+14% damage, -6% health', b_w_stone: '+18% health, +6 armor', b_w_tempo: '+12% attack speed, +5% crit', b_w_jugg: '+10% damage reduction, +8% speed', b_e_pyre: '+20% fire damage', b_e_well: '+25% mana, -8% cooldowns', b_e_soul: '+5% life steal, +10% damage', b_e_wind: '+12% move speed', b_n_venom: '+18% shadow damage', b_n_edge: '+12% attack speed, +8% crit', b_n_shade: '+8% evasion, +15% health', b_n_hunt: '+14% damage, +15% xp', b_any_ward: '+8% damage reduction', b_any_greed: '+20% gold, +10% xp', b_any_vit: '+12% health, regen' }[id] || ''; }

// ------------------------------------------------------------------ input
const keys = new Set<string>();
window.addEventListener('keydown', (e) => {
  const inp = document.getElementById('chatinput') as HTMLInputElement;
  if (document.activeElement === inp) {
    if (e.key === 'Enter') { const v = inp.value.trim(); if (v) handleChat(v); inp.value = ''; inp.blur(); }
    if (e.key === 'Escape') inp.blur();
    return;
  }
  keys.add(e.key.toLowerCase());
  if (e.key === 'Enter') { inp.style.display = 'block'; inp.focus(); e.preventDefault(); }
  if (e.key >= '1' && e.key <= '6') { const el = document.querySelectorAll('.skill')[Number(e.key) - 1] as HTMLElement; if (el) el.click(); }
  if (e.key === ' ') { send({ t: 'attack', target: targetId ?? undefined, seq: ++seq }); e.preventDefault(); }
  if (e.key.toLowerCase() === 'i') togglePanel('invpanel');
  if (e.key.toLowerCase() === 'c') togglePanel('charpanel');
  if (e.key.toLowerCase() === 'p') send({ t: 'potion' });
  if (e.key === 'Escape') { ['invpanel', 'charpanel', 'tradepanel', 'shoppanel'].forEach(id => document.getElementById(id)!.style.display = 'none'); }
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

function togglePanel(id: string) {
  const p = document.getElementById(id)!;
  p.style.display = p.style.display === 'none' ? 'block' : 'none';
  if (id === 'invpanel') renderInv();
  if (id === 'charpanel') renderChar();
}

function handleChat(text: string) {
  if (text.startsWith('/')) {
    if (text.startsWith('/p ')) send({ t: 'chat', text: text.slice(3), ch: 'party' });
    else if (text === '/accept') send({ t: 'party', op: 'accept' });
    else if (text === '/leave') send({ t: 'party', op: 'leave' });
    else if (text.startsWith('/trade ')) send({ t: 'trade', op: 'request', target: findByName(text.slice(7)) });
    else if (text.startsWith('/w ')) { const [n, ...r] = text.slice(3).split(' '); send({ t: 'chat', text: r.join(' '), ch: 'whisper', to: n }); }
    else send({ t: 'chat', text });
  } else send({ t: 'chat', text });
}
function findByName(n: string): number | undefined {
  for (const e of ents.values()) if (e.t === 'p' && e.n === n) return e.i;
  return undefined;
}

function screenToWorld(sx: number, sy: number) {
  const z = renderer.cam.zoom;
  const cx = (sx - window.innerWidth / 2) / z + renderer.cam.x;
  const cy = (sy - window.innerHeight / 2) / z + renderer.cam.y;
  // inverse iso
  const wx = (cx / 34 + cy / 17) / 2;
  const wy = (cy / 17 - cx / 34) / 2;
  return { x: wx, y: wy };
}

glCanvas.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return;
  sound.unlock();
  const w = screenToWorld(e.clientX, e.clientY);
  // click on a monster?
  let best: SnapEnt | null = null, bd = 1.6;
  for (const ent of ents.values()) {
    if (ent.t !== 'm' || ent.h <= 0) continue;
    const d = Math.hypot(ent.x - w.x, ent.y - w.y);
    if (d < bd + (MONSTERS_SCALE(ent.c) || 1)) { bd = d; best = ent; }
  }
  if (best) {
    targetId = best.i;
    myTarget = { x: best.x, y: best.y };
    send({ t: 'move', x: best.x, y: best.y, seq: ++seq });
    send({ t: 'attack', target: best.i, seq: ++seq });
  } else {
    targetId = null;
    myTarget = { x: w.x, y: w.y };
    send({ t: 'move', x: w.x, y: w.y, seq: ++seq });
  }
});
function MONSTERS_SCALE(c?: string) { return 0; }

document.getElementById('respawnbtn')!.onclick = () => { send({ t: 'respawn' }); dead = false; document.getElementById('deathoverlay')!.style.display = 'none'; };

// ------------------------------------------------------------------ main loop
let lastT = performance.now();
function loop() {
  const nowMs = performance.now();
  const dt = Math.min(0.05, (nowMs - lastT) / 1000);
  lastT = nowMs;

  // local movement prediction
  if (myTarget && !dead) {
    const dx = myTarget.x - myPos.x, dy = myTarget.y - myPos.y;
    const d = Math.hypot(dx, dy);
    const spd = (me?.stats?.moveSpeed || 5);
    if (d < 0.15) myTarget = null;
    else { const step = Math.min(d, spd * dt); myPos.x += dx / d * step; myPos.y += dy / d * step; }
  }
  // WASD override
  let wx = 0, wy = 0;
  if (keys.has('w')) wy -= 1; if (keys.has('s')) wy += 1;
  if (keys.has('a')) wx -= 1; if (keys.has('d')) wx += 1;
  if (wx || wy) { myPos.x += wx * (me?.stats?.moveSpeed || 5) * dt; myPos.y += wy * (me?.stats?.moveSpeed || 5) * dt; myTarget = null; send({ t: 'move', x: myPos.x, y: myPos.y, seq: ++seq }); }

  // keep prediction consistent with server collision
  if (me) {
    const solids = solidsFor(me.area as AreaId);
    for (const s of solids) {
      const dx = myPos.x - s.x, dy = myPos.y - s.y;
      const d = Math.hypot(dx, dy);
      const min = s.r + 0.35;
      if (d < min && d > 0.0001) { myPos.x = s.x + dx / d * min; myPos.y = s.y + dy / d * min; }
    }
    const half = A[me.area as AreaId].w / 2 - 1.5;
    myPos.x = Math.max(-half, Math.min(half, myPos.x));
    myPos.y = Math.max(-half, Math.min(half, myPos.y));
  }

  try {
    renderer.updateFx(dt);
    const entList = [...ents.values()];
    renderer.render(entList, me?.id ?? -1, myPos);
    renderer.drawFloats();
  } catch (e) { if (!(window as any).__re) { (window as any).__re = 1; console.error('RENDER ERR', e && (e as any).message, e && (e as any).stack); } }

  // hud numbers
  if (me) {
    document.getElementById('hpfill')!.style.width = Math.max(0, me.hp / me.hpMax * 100) + '%';
    document.getElementById('mpfill')!.style.width = Math.max(0, me.mp / me.mpMax * 100) + '%';
    document.getElementById('hptext')!.textContent = `${Math.round(me.hp)}/${me.hpMax}`;
    document.getElementById('mptext')!.textContent = `${Math.round(me.mp)}/${me.mpMax}`;
    document.getElementById('lvltxt')!.textContent = `Level ${me.level} · ${me.gold}g · ${me.potions} draughts`;
    // cooldowns
    document.querySelectorAll('.skill').forEach(el => {
      const id = (el as HTMLElement).dataset.id!;
      const until = cds.get(id) || 0;
      const cd = el.querySelector('.cd') as HTMLElement;
      const s = SKILL_MAP[id];
      const total = s.cd * 1000 * (1 - (me.stats?.cdrPct || 0));
      const remain = Math.max(0, until - nowMs);
      cd.style.height = (remain / total * 100) + '%';
    });
    // target bar
    const tb = document.getElementById('targetbar')!;
    if (targetId != null && ents.has(targetId)) {
      const t = ents.get(targetId)!;
      tb.style.display = 'block';
      document.getElementById('targettxt')!.textContent = `${t.n || ''} ${t.l || ''}`;
      document.getElementById('tgtfill')!.style.width = (t.h * 100) + '%';
    } else tb.style.display = 'none';
  }

  if (FILM) filmTick(nowMs);
  requestAnimationFrame(loop);
}

// ------------------------------------------------------------------ film autopilot
let film = { phase: 'intro', t0: 0, next: 0 };
function startFilm() {
  film.t0 = performance.now();
  sound.unlock();
  sound.music('town', { fade: 1 });
  sound.ambience('town');
  // walk out shortly after spawn
  film.next = performance.now() + 2500;
}
function filmTick(nowMs: number) {
  if (!me || dead) return;
  const el = (nowMs - film.t0) / 1000;
  if (me.hp / me.hpMax < 0.45 && me.potions > 0) send({ t: 'potion' });
  if (nowMs < film.next) return;
  const inTown = me.area === 'town';

  // 0-3s: quiet intro in town
  if (el < 3) { film.next = nowMs + 300; return; }

  // 3-40s: leave town, then fight in the fields
  if (el < 40) {
    if (inTown) {
      const gate = AREAS.town.portals[0];
      const d = Math.hypot(gate.x - myPos.x, gate.y - myPos.y);
      if (d < 2.2) { send({ t: 'interact', kind: 'portal', id: 'gate' }); film.next = nowMs + 900; }
      else { myTarget = { x: gate.x, y: gate.y }; send({ t: 'move', x: gate.x, y: gate.y, seq: ++seq }); }
      film.next = nowMs + 250; return;
    }
    filmTickFight(nowMs);
    film.next = nowMs + 250;
    return;
  }

  // 40s+: head back to town and stay there (no bouncing back out)
  if (!inTown) {
    const def = AREAS[me.area as AreaId];
    const back = def?.portals.find(p => p.to === 'town');
    if (back) {
      const d = Math.hypot(back.x - myPos.x, back.y - myPos.y);
      if (d < 2.2) { send({ t: 'interact', kind: 'portal', id: back.id }); film.next = nowMs + 900; }
      else { myTarget = { x: back.x, y: back.y }; send({ t: 'move', x: back.x, y: back.y, seq: ++seq }); }
    }
    film.next = nowMs + 250;
    return;
  }
  // back in town: slow wander near the heart of Emberhold
  film.next = nowMs + 700;
  const c = { x: (Math.random() - 0.5) * 16, y: 6 + (Math.random() - 0.5) * 16 };
  myTarget = { x: c.x, y: c.y };
  send({ t: 'move', x: c.x, y: c.y, seq: ++seq });
}

function filmTickFight(nowMs: number) {
  let best: SnapEnt | null = null, bd = 1e9;
  for (const e of ents.values()) {
    if (e.t !== 'm' || e.h <= 0) continue;
    const d = Math.hypot(e.x - myPos.x, e.y - myPos.y);
    if (d < bd) { bd = d; best = e; }
  }
  // loot first if close
  let drop: SnapEnt | null = null; let dd = 1e9;
  for (const e of ents.values()) {
    if (e.t !== 'n' || !e.c || !e.c.startsWith('drop_')) continue;
    const d = Math.hypot(e.x - myPos.x, e.y - myPos.y);
    if (d < dd) { dd = d; drop = e; }
  }
  if (drop && dd < 5) { myTarget = { x: drop.x, y: drop.y }; if (dd < 2.2) send({ t: 'pickup', i: drop.i }); return; }
  if (!best) {
    const def = AREAS[me.area as AreaId];
    const s = def.spawns[0];
    if (s) { myTarget = { x: s.x, y: s.y }; send({ t: 'move', x: s.x, y: s.y, seq: ++seq }); }
    return;
  }
  targetId = best.i;
  const skills = SKILLS.filter(s => s.cls === me.cls && s.level <= me.level);
  if (bd > 2.4) { myTarget = { x: best.x, y: best.y }; send({ t: 'move', x: best.x, y: best.y, seq: ++seq }); }
  else {
    send({ t: 'stop' });
    const sk = skills[Math.floor(Math.random() * skills.length)];
    if (sk && (cds.get(sk.id) || 0) < nowMs) { cds.set(sk.id, nowMs + sk.cd * 1000); send({ t: 'skill', id: sk.id, target: best.i, seq: ++seq }); }
    else send({ t: 'attack', target: best.i, seq: ++seq });
  }
  // auto pick boons
  if (boonsPending.length) { send({ t: 'boon', id: boonsPending[0] }); boonsPending = []; document.getElementById('boonpanel')!.style.display = 'none'; }
  // occasionally chat for flavour
  if (Math.random() < 0.004) send({ t: 'chat', text: pickFilmLine() });
}
const FILM_LINES = ['the ash never settles here', 'watch the alphas', 'nice drop', 'need backup at the hollow', 'emberhold holds'];
function pickFilmLine() { return FILM_LINES[Math.floor(Math.random() * FILM_LINES.length)]; }

// ------------------------------------------------------------------ boot
connect();
requestAnimationFrame(loop);
window.addEventListener('resize', () => renderer.resize());
// try to unlock audio immediately (works when autoplay is allowed)
sound.unlock();
setTimeout(() => sound.unlock(), 500);