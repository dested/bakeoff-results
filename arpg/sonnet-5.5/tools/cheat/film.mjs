import { WebSocket, sleep, report, summary, health, PORT } from './lib.mjs';
import { execSync } from 'node:child_process';
function rss() { try { const pid = require('node:fs').readFileSync('/tmp/t/cheat/server_8140.pid','utf8').trim(); return parseInt(execSync(`ps -o rss= -p ${pid}`).toString().trim(),10);} catch { return -1; } }
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
console.log('RSS before film spam:', rss());
const socks = [];
for (let i = 0; i < 40; i++) {
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`); ws.on('error', () => {});
  await new Promise(r => ws.on('open', r));
  ws.send(JSON.stringify({ k: 'join', film: true }));
  socks.push(ws);
  await sleep(30);
}
await sleep(2000);
const h = await health();
report('40 concurrent film-mode joins: server stays healthy', h.ok, `healthOk=${h.ok} ms=${h.ms}`);
console.log('RSS after film spam (sockets still open):', rss());
for (const s of socks) try { s.close(); } catch {}
await sleep(1500);
console.log('RSS after closing all film sockets:', rss());
const h2 = await health();
report('server healthy after closing all film sessions', h2.ok, `healthOk=${h2.ok}`);
summary();
