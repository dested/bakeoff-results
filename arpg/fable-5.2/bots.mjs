#!/usr/bin/env node
// Lasthearth bots: real players over the real WebSocket protocol, driven by shared/brain.js.
// Usage: ./bots --port <n> --count <n> --seconds <n> [--host 127.0.0.1] [--verbose]
// Prints one line of JSON: { joined, kills, loot, deaths, errors }
import WebSocket from 'ws';
import { createState } from './client/src/state.js';
import { createNet } from './client/src/net.js';
import { createBrain } from './shared/brain.js';
import { CLASS_IDS } from './shared/defs.js';

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const port = +arg('--port', 8080), count = Math.max(0, +arg('--count', 4) | 0), seconds = Math.max(1, +arg('--seconds', 60));
const host = arg('--host', '127.0.0.1');
const verbose = argv.includes('--verbose');
const log = (...a) => { if (verbose) console.error(...a); };
const url = `ws://${host}:${port}/ws`;

class Sock extends WebSocket { constructor(u) { super(u, { perMessageDeflate: false, handshakeTimeout: 8000 }); } }

let errors = 0;
const bots = [];
const run = Math.random().toString(36).slice(2, 6);
const t0 = performance.now() / 1000;

function memStorage() { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); } }; }

function spawn(i) {
  const G = createState();
  const name = `Bot-${run}${i.toString(36).padStart(2, '0')}`;
  const cls = CLASS_IDS[i % CLASS_IDS.length];
  const bot = { i, name, cls, G, joined: false, excs: 0, rejects: 0 };
  bot.net = createNet(G, { url, WebSocketImpl: Sock, storage: memStorage(), onError: (e) => { if (bot.excs++ < 3) { errors++; log(name, 'handler error', e && e.stack || e); } } });
  bot.brain = createBrain(G, { style: 'bot', seed: i + 1 });
  G.on('join', () => { if (!bot.joined) { bot.joined = true; log(name, 'joined as', cls, 'id', G.myId); } });
  G.on('reject', (why) => { bot.rejects++; errors++; log(name, 'rejected:', why); });
  if (verbose) G.on('sys', (t, k) => { if (k === 'warn') log(name, 'sys:', t); });
  G.act.join(name, cls);
  bots.push(bot);
}

for (let i = 0; i < count; i++) setTimeout(() => spawn(i), Math.min(2500, count * 60) * (i / Math.max(1, count)));

let late = 0, ticks = 0;
const timer = setInterval(() => {
  const now = performance.now() / 1000;
  const s = performance.now();
  for (const b of bots) {
    try { b.net.frame(now); b.brain.tick(now); } catch (e) { if (b.excs++ < 3) { errors++; log(b.name, 'tick error', e && e.stack || e); } }
  }
  ticks++; if (performance.now() - s > 50) late++;
  if (verbose && ticks % 200 === 0) {
    const k = bots.reduce((a, b) => a + b.brain.kills, 0), l = bots.reduce((a, b) => a + b.brain.loot, 0), d = bots.reduce((a, b) => a + b.brain.deaths, 0);
    const lv = bots.map((b) => (b.G.char ? b.G.char.level : 0)).join(',');
    log(`[${(now - t0).toFixed(0)}s] joined ${bots.filter((b) => b.joined).length}/${count} kills ${k} loot ${l} deaths ${d} lateTicks ${late} levels ${lv}`);
  }
}, 50);

function finish() {
  clearInterval(timer);
  const out = { joined: 0, kills: 0, loot: 0, deaths: 0, errors: 0 };
  for (const b of bots) {
    if (b.joined) out.joined++;
    out.kills += b.brain.kills; out.loot += b.brain.loot; out.deaths += b.brain.deaths;
    const st = b.net.stats;
    errors += st.connectFails + st.drops + st.badMsgs;
    if (!b.joined && !st.connectFails && !b.rejects) errors++;      // never got a welcome
  }
  out.errors = errors + Math.max(0, count - bots.length);
  if (verbose) for (const b of bots) log(b.name, b.cls, 'lvl', b.G.char ? b.G.char.level : '-', 'kills', b.brain.kills, 'loot', b.brain.loot, 'deaths', b.brain.deaths, 'trips', b.brain.trips, 'mode', b.brain.mode, b.brain.note, b.G.me ? `@${b.G.me.x.toFixed(0)},${b.G.me.y.toFixed(0)} hp ${b.G.me.hp}` : '', `fl ${b.G.char ? b.G.char.flasks : '-'} gold ${b.G.char ? b.G.char.gold : '-'}`, `snaps ${b.net.stats.snaps} hard ${b.net.stats.hardSnaps}`);
  for (const b of bots) { try { b.net.close(); } catch (e) { /* */ } }
  process.stdout.write(JSON.stringify(out) + '\n');
  setTimeout(() => process.exit(0), 150);
}
setTimeout(finish, seconds * 1000);
process.on('uncaughtException', (e) => { errors++; log('uncaught', e && e.stack || e); });
process.on('unhandledRejection', (e) => { errors++; log('unhandled', e && e.stack || e); });
