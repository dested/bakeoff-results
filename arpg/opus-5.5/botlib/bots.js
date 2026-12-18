// ./bots --port <n> --count <n> --seconds <n>
// Each bot joins over the real WebSocket protocol, leaves town, fights, picks up loot and returns.
// Prints JSON: { joined, kills, loot, deaths, errors }
import WebSocket from 'ws';
import { BotBrain } from '../shared/botbrain.js';

const args = process.argv.slice(2);
const opt = { port: 8080, count: 4, seconds: 60, host: '127.0.0.1', verbose: false };
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--port') opt.port = +args[++i];
  else if (a === '--count') opt.count = +args[++i];
  else if (a === '--seconds') opt.seconds = +args[++i];
  else if (a === '--host') opt.host = args[++i];
  else if (a === '--verbose' || a === '-v') opt.verbose = true;
}

const CLASSES = ['warden', 'stalker', 'lampwright'];
const bots = [];
const totals = { joined: 0, kills: 0, loot: 0, deaths: 0, errors: 0 };
const errLog = [];
const runId = Math.random().toString(36).slice(2, 6);

function startBot(i) {
  const name = `Bot${runId}${i}`.slice(0, 16);
  const cls = CLASSES[i % 3];
  const b = { name, cls, ws: null, brain: null, closedByUs: false, open: false, attempts: 0 };
  let ws = null;
  const send = (m) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };
  b.brain = new BotBrain(send, { log: (s) => { if (opt.verbose) console.error(name, s); } });
  const connect = () => {
    b.attempts++;
    ws = new WebSocket(`ws://${opt.host}:${opt.port}/ws`);
    b.ws = ws;
    let opened = false;
    ws.on('open', () => { opened = true; b.open = true; send({ t: 'hello', name, cls, token: b.token, bot: 1 }); });
    ws.on('message', (data) => {
      let m;
      try { m = JSON.parse(data.toString()); } catch { b.brain.stats.errors++; return; }
      if (m.t === 'welcome' && m.token) b.token = m.token;
      if (m.t === 'welcome' && b.brain.stats.joined) { b.brain.zones = {}; }
      try { b.brain.onMessage(m); } catch (e) { b.brain.stats.errors++; errLog.push(String(e.stack || e)); }
    });
    ws.on('error', (e) => { if (opened) { b.brain.stats.errors++; errLog.push(`${name}: ${e.message}`); } });
    ws.on('close', (code) => {
      if (b.closedByUs) return;
      // server not up yet, or busy: retry quietly for a while before calling it an error
      if (!opened && b.attempts < 40) { setTimeout(connect, 500); return; }
      b.brain.stats.errors++; errLog.push(`${name}: closed ${code}`);
      if (b.attempts < 40) setTimeout(connect, 1000); // reconnect with our token (e.g. server restart)
    });
  };
  connect();
  bots.push(b);
}

// stagger joins a little, like real people
for (let i = 0; i < opt.count; i++) setTimeout(() => startBot(i), i * Math.min(150, 3000 / Math.max(1, opt.count)));

let last = performance.now();
const loop = setInterval(() => {
  const now = performance.now();
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  for (const b of bots) {
    try { b.brain.update(dt); } catch (e) { b.brain.stats.errors++; errLog.push(String(e.stack || e)); }
  }
}, 50);

setTimeout(() => {
  clearInterval(loop);
  for (const b of bots) {
    b.closedByUs = true;
    try { b.ws.close(); } catch {}
    for (const k of Object.keys(totals)) totals[k] += k === 'joined' ? Math.min(1, b.brain.stats[k]) : b.brain.stats[k];
  }
  if (opt.verbose && errLog.length) console.error(errLog.slice(0, 20).join('\n'));
  process.stdout.write(JSON.stringify(totals) + '\n');
  setTimeout(() => process.exit(0), 300);
}, opt.seconds * 1000);
