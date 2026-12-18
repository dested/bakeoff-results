// Load-test / soak bots: connect through the real WebSocket interface and play (leave town, fight, loot, return).
// usage: ./bots --port <n> [--host 127.0.0.1] --count <n> --seconds <n>
import WebSocket from 'ws';
import { Brain } from '../shared/brain.js';

const args = process.argv.slice(2);
const arg = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const PORT = parseInt(arg('port', '8080'), 10), HOST = arg('host', '127.0.0.1');
const COUNT = parseInt(arg('count', '4'), 10), SECONDS = parseFloat(arg('seconds', '60'));
const VERBOSE = args.includes('--verbose');
const log = (...a) => { if (VERBOSE) console.error(...a); };

const totals = { joined: 0, kills: 0, loot: 0, deaths: 0, errors: 0 };
const bots = [];
const CLS = ['warden', 'stalker', 'emberist'];
const rid = () => Math.random().toString(36).slice(2, 8);
const runTag = rid();
let ending = false;

function startBot(i) {
  const cls = CLS[i % 3];
  const name = `Bot ${runTag}${i}`.slice(0, 16).replace(/ /g, '') ;
  const token = 'bot-' + rid() + rid() + rid() + rid();
  const brain = new Brain({ huntSecs: Math.max(12, Math.min(80, SECONDS * 0.5)), seed: (Math.random() * 1e9) | 0 });
  const bot = { name, cls, brain, ws: null, seq: 1, joined: false, timer: null, open: false };
  bots.push(bot);
  const ws = new WebSocket(`ws://${HOST}:${PORT}/ws`, { perMessageDeflate: false });
  bot.ws = ws;
  ws.on('open', () => { bot.open = true; ws.send(JSON.stringify({ k: 'join', name, cls, token })); });
  ws.on('message', (data) => {
    let m; try { m = JSON.parse(data.toString()); } catch { totals.errors++; return; }
    if (m.k === 'welcome') { bot.joined = true; totals.joined++; bot.t0 = performance.now(); bot.timer = setInterval(() => step(bot), 50); log('joined', name, cls); }
    else if (m.k === 'err' && !bot.joined) { totals.errors++; log('join error', m); }
    else if (m.k === 'kicked') { totals.errors++; }
    brain.onMessage(m);
    if (m.k === 'kill') totals.kills++;
    else if (m.k === 'pk') { totals.loot++; if (VERBOSE) log('pickup', JSON.stringify(m)); }
    else if (m.k === 'dr' && VERBOSE) log('drop', m.g ? 'gold' : m.p ? 'pot' : m.it?.n);
    else if (m.k === 'dead') totals.deaths++;
  });
  ws.on('error', (e) => { if (!ending) { totals.errors++; log('ws error', name, e.message); } });
  ws.on('close', () => { if (bot.timer) clearInterval(bot.timer); if (!ending) { totals.errors++; log('unexpected close', name); } });
}
function step(bot) {
  const ws = bot.ws; if (ws.readyState !== 1) return;
  const now = (performance.now() - bot.t0) / 1000;
  let mv; try { mv = bot.brain.tick(now); } catch (e) { totals.errors++; log('brain error', e.stack); mv = { dx: 0, dy: 0 }; }
  if (mv.dx || mv.dy || bot.moving) { ws.send(JSON.stringify({ k: 'i', q: bot.seq++, x: +mv.dx.toFixed(3), y: +mv.dy.toFixed(3) })); bot.moving = !!(mv.dx || mv.dy); }
  else if (now - (bot.lastKeep || 0) > 0.5) { ws.send(JSON.stringify({ k: 'i', q: bot.seq++, x: 0, y: 0 })); bot.lastKeep = now; }
  const out = bot.brain.msgs; bot.brain.msgs = [];
  for (const m of out) ws.send(JSON.stringify(m));
}
for (let i = 0; i < COUNT; i++) setTimeout(() => startBot(i), i * Math.min(120, 3000 / Math.max(1, COUNT)));
setTimeout(async () => {
  ending = true;
  for (const b of bots) { clearInterval(b.timer); try { b.ws.close(); } catch {} }
  await new Promise((r) => setTimeout(r, 500));
  console.log(JSON.stringify({ joined: totals.joined, kills: totals.kills, loot: totals.loot, deaths: totals.deaths, errors: totals.errors }));
  process.exit(0);
}, (SECONDS + COUNT * Math.min(0.12, 3 / Math.max(1, COUNT))) * 1000);
