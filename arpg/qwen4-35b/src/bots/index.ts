// Cinderreach bots - plays the game through the real network interface.
import WebSocket from 'ws';
import { AREAS, SKILLS, type ClassId } from '../shared/config';
import type { ClientMsg, ServerMsg, SnapEnt } from '../shared/protocol';
import { genName, mulberry32 } from '../shared/util';

interface Args { port: number; count: number; seconds: number; host: string; verbose: boolean; }

function parseArgs(): Args {
  const a = process.argv.slice(2);
  const get = (k: string, d: string) => { const i = a.indexOf(k); return i >= 0 && a[i + 1] ? a[i + 1] : d; };
  return {
    port: Number(get('--port', '8080')),
    count: Number(get('--count', '4')),
    seconds: Number(get('--seconds', '60')),
    host: get('--host', '127.0.0.1'),
    verbose: a.includes('--verbose'),
  };
}

const CLS: ClassId[] = ['warden', 'emberwright', 'nightblade'];

interface Bot {
  ws: WebSocket; id: number; name: string; cls: ClassId;
  me: any; ents: Map<number, SnapEnt>;
  kills: number; loot: number; deaths: number; errors: number;
  seq: number; state: 'join' | 'toGate' | 'fight' | 'loot' | 'return' | 'sell';
  target: number | null; lastMove: { x: number; y: number } | null;
  joined: boolean; died: boolean; respawnAt: number;
  rng: () => number; skillT: number; joinedAt: number;
  lastSnapAt: number; potionT: number; potions: number;
}

function send(ws: WebSocket, m: ClientMsg) { try { ws.send(JSON.stringify(m)); } catch { /* */ } }

function makeBot(idx: number, args: Args): Bot {
  const rng = mulberry32(1000 + idx * 77);
  return {
    ws: null as any, id: -1, name: genName(rng) + idx, cls: CLS[idx % 3],
    me: null, ents: new Map(), kills: 0, loot: 0, deaths: 0, errors: 0,
    seq: 0, state: 'join', target: null, lastMove: null,
    joined: false, died: false, respawnAt: 0, rng, skillT: 0, joinedAt: 0, lastSnapAt: 0,
    potionT: 0, potions: 0,
  };
}

function connect(bot: Bot, args: Args) {
  const url = `ws://${args.host}:${args.port}/ws`;
  let ws: WebSocket;
  try { ws = new WebSocket(url); } catch { bot.errors++; return; }
  bot.ws = ws;
  ws.on('open', () => {
    send(ws, { t: 'hello', name: bot.name, cls: bot.cls });
  });
  ws.on('message', (raw) => {
    let m: ServerMsg;
    try { m = JSON.parse(String(raw)); } catch { bot.errors++; return; }
    onMsg(bot, m, args);
  });
  ws.on('error', () => { bot.errors++; });
  ws.on('close', () => { /* bot stays counted; reconnect once if time left */ });
}

function onMsg(bot: Bot, m: ServerMsg, args: Args) {
  switch (m.t) {
    case 'welcome':
      bot.me = m.you; bot.id = m.you.id; bot.joined = true; bot.joinedAt = Date.now();
      bot.potions = (m.you as any).potions ?? 0;
      send(bot.ws, { t: 'move', x: bot.me.x ?? 0, y: (bot.me.y ?? 0) + 1, seq: ++bot.seq });
      break;
    case 'snap': {
      bot.lastSnapAt = Date.now();
      for (const e of m.ents) bot.ents.set(e.i, e);
      // prune far entities
      if (bot.ents.size > 400) {
        const me = bot.ents.get(bot.id);
        for (const [k, v] of bot.ents) if (k !== bot.id && me && Math.hypot(v.x - me.x, v.y - me.y) > 60) bot.ents.delete(k);
      }
      for (const ev of m.ev) handleEvent(bot, ev, args);
      break;
    }
    case 'err': break;
    case 'chat': break;
    case 'area': if (bot.me) { bot.me.area = m.id; bot.state = m.id === 'town' ? 'sell' : 'fight'; } break;
    case 'you': if (bot.me) Object.assign(bot.me, m.you); break;
    default: break;
  }
}

function handleEvent(bot: Bot, ev: any, args: Args) {
  if (ev.k === 'die') {
    if (ev.by === bot.id) bot.kills++;
    if (ev.i === bot.id) { bot.deaths++; bot.died = true; bot.respawnAt = Date.now() + 8500; }
  } else if (ev.k === 'loot' && ev.toId === bot.id) {
    if (ev.item) bot.loot++;
    if (ev.gold) bot.loot++;
    if (ev.potion) { bot.loot++; bot.potions += ev.potion; }
  } else if (ev.k === 'gold' && ev.toId === bot.id) {
    bot.loot++;
  } else if (ev.k === 'res' && ev.i === bot.id) {
    bot.died = false;
  } else if (ev.k === 'resp') {
    bot.died = false;
  }
}

function dist(a: SnapEnt | any, b: SnapEnt | any) { return Math.hypot(a.x - b.x, a.y - b.y); }

function tick(bot: Bot, args: Args) {
  if (!bot.joined || !bot.me) return;
  const nowMs = Date.now();
  if (bot.died) {
    if (nowMs > bot.respawnAt) { send(bot.ws, { t: 'respawn' }); bot.died = false; bot.state = 'toGate'; }
    return;
  }
  const me = bot.ents.get(bot.id);
  if (!me) return;
  const area = bot.me.area;
  const hpFrac = (me as any).h ?? 1;

  // survive: drink and retreat when hurt
  if (hpFrac < 0.55 && bot.potions > 0 && nowMs > bot.potionT) {
    send(bot.ws, { t: 'potion' }); bot.potionT = nowMs + 2000; bot.potions--;
  }
  if (hpFrac < 0.22 && bot.state === 'fight') { bot.state = 'return'; return; }

  // choose behaviour
  if (bot.state === 'toGate') {
    const gate = AREAS.town.portals[0];
    if (area !== 'town') { bot.state = 'fight'; return; }
    moveToward(bot, gate.x, gate.y);
    if (dist(me, gate) < 2.2) { send(bot.ws, { t: 'interact', kind: 'portal', id: 'gate' }); bot.state = 'fight'; }
    return;
  }
  if (bot.state === 'return') {
    if (area === 'town') { bot.state = 'sell'; return; }
    // find a portal back
    const def = AREAS[area as keyof typeof AREAS];
    const back = def?.portals.find(p => p.to === 'town' || p.to === 'fields' || p.to === 'hollow' || p.to === 'wastes');
    if (back) { moveToward(bot, back.x, back.y); if (dist(me, back) < 2.2) send(bot.ws, { t: 'interact', kind: 'portal', id: back.id }); }
    else moveToward(bot, 0, 0);
    return;
  }
  if (bot.state === 'sell') {
    // sell everything, then go fight again
    const uids = (bot.me.inv || []).map((i: any) => i.uid);
    if (uids.length) send(bot.ws, { t: 'sell', uids });
    bot.state = 'toGate';
    return;
  }
  if (bot.state === 'fight') {
    if (area === 'town') { bot.state = 'toGate'; return; }
    // grab nearby loot first
    let drop: SnapEnt | null = null; let dd = 1e9;
    for (const e of bot.ents.values()) {
      if (e.t !== 'n') continue;
      if (e.c !== 'drop_item' && e.c !== 'drop_gold' && e.c !== 'drop_potion') continue;
      const d = dist(me, e);
      if (d < dd) { dd = d; drop = e; }
    }
    if (drop && dd < 6) {
      moveToward(bot, drop.x, drop.y);
      if (dd < 2.4) { send(bot.ws, { t: 'pickup', i: drop.i }); }
      return;
    }
    // find nearest live monster, preferring ones we can handle
    const myLv = bot.me.level || 1;
    let best: SnapEnt | null = null; let bd = 1e9;
    let alt: SnapEnt | null = null; let ald = 1e9;
    for (const e of bot.ents.values()) {
      if (e.t !== 'm' || e.h <= 0) continue;
      const d = dist(me, e);
      if ((e.l || 1) <= myLv + 1) { if (d < bd) { bd = d; best = e; } }
      if (d < ald) { ald = d; alt = e; }
    }
    if (!best) best = alt;
    if (!best) {
      // no monster in view: walk toward the nearest known spawn cluster
      const def = AREAS[area as keyof typeof AREAS];
      let cx = 0, cy = 0, bd2 = 1e9;
      for (const s of def?.spawns || []) {
        const d = Math.hypot(s.x - me.x, s.y - me.y);
        if (d < bd2) { bd2 = d; cx = s.x; cy = s.y; }
      }
      moveToward(bot, cx + (bot.rng() * 2 - 1) * 4, cy + (bot.rng() * 2 - 1) * 4);
      return;
    }
    bot.target = best.i;
    const skill = pickSkill(bot);
    if (bd > 2.2) moveToward(bot, best.x, best.y);
    else {
      send(bot.ws, { t: 'stop' });
      if (skill && nowMs > bot.skillT) { send(bot.ws, { t: 'skill', id: skill, target: best.i, seq: ++bot.seq }); bot.skillT = nowMs + 900; }
      else send(bot.ws, { t: 'attack', target: best.i, seq: ++bot.seq });
    }
    // occasionally return to town to sell
    if (bot.rng() < 0.002 || (bot.me.gold || 0) > 400) { bot.state = 'return'; }
    return;
  }
  if (bot.state === 'loot') { bot.state = 'fight'; }
}

function moveToward(bot: Bot, x: number, y: number) {
  const me = bot.ents.get(bot.id); if (!me) return;
  if (bot.lastMove && Math.hypot(bot.lastMove.x - x, bot.lastMove.y - y) < 0.4) return;
  bot.lastMove = { x, y };
  send(bot.ws, { t: 'move', x, y, seq: ++bot.seq });
}

function pickSkill(bot: Bot): string | null {
  const lv = bot.me.level || 1;
  const avail = SKILLS.filter(s => s.cls === bot.cls && s.level <= lv);
  if (!avail.length) return null;
  return avail[Math.floor(bot.rng() * avail.length)].id;
}

async function main() {
  const args = parseArgs();
  console.error(`[bots] connecting ${args.count} bots to ${args.host}:${args.port} for ${args.seconds}s`);
  const bots: Bot[] = [];
  for (let i = 0; i < args.count; i++) { const b = makeBot(i, args); bots.push(b); connect(b, args); }
  const iv = setInterval(() => { for (const b of bots) { try { tick(b, args); } catch { b.errors++; } } }, 120);
  const start = Date.now();
  await new Promise(res => setTimeout(res, args.seconds * 1000));
  clearInterval(iv);
  for (const b of bots) { try { b.ws.close(); } catch { /* */ } }
  await new Promise(res => setTimeout(res, 300));
  const out = {
    joined: bots.filter(b => b.joined).length,
    kills: bots.reduce((a, b) => a + b.kills, 0),
    loot: bots.reduce((a, b) => a + b.loot, 0),
    deaths: bots.reduce((a, b) => a + b.deaths, 0),
    errors: bots.reduce((a, b) => a + b.errors, 0),
  };
  console.log(JSON.stringify(out));
  process.exit(0);
}

main().catch(e => { console.error(e); process.exit(1); });