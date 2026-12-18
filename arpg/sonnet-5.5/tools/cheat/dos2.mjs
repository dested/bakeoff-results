import { WebSocket, Client, sleep, randName, report, summary, health, PORT, tok } from './lib.mjs';
import { execSync } from 'node:child_process';
function rss() { try { const pid = require('node:fs').readFileSync('/tmp/t/cheat/server_8140.pid','utf8').trim(); return parseInt(execSync(`ps -o rss= -p ${pid}`).toString().trim(),10);} catch { return -1; } }
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);

console.log('RSS before:', rss(), 'KB');
const h0 = await health();
console.log('health before:', JSON.stringify(h0));

// 1. flood: one connected player sends 10k messages rapidly
{
  const c = await new Client(randName('Fl')).connect();
  const t0 = Date.now();
  for (let i = 0; i < 10000; i++) c.send({ k: 'ping', t: i });
  await sleep(1500);
  const h = await health();
  report('10k rapid messages from one connection: server stays responsive', h.ok && h.ms < 200, `healthOk=${h.ok} healthMs=${h.ms}`);
  c.close();
}

// 2. 200 simultaneous connections that never join
{
  const socks = [];
  for (let i = 0; i < 200; i++) {
    const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`); ws.on('error', () => {});
    socks.push(ws);
  }
  await sleep(1000);
  const h = await health();
  report('200 simultaneous non-joining connections: server stays healthy', h.ok, `healthOk=${h.ok} healthMs=${h.ms} playersCounted=n/a`);
  for (const s of socks) try { s.close(); } catch {}
  await sleep(500);
}

// 3. rapid join/leave churn x 200 cycles
{
  const t0 = Date.now();
  for (let i = 0; i < 200; i++) {
    const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`); ws.on('error', () => {});
    await new Promise(r => ws.on('open', r));
    ws.send(JSON.stringify({ k: 'join', name: randName('Ch'), cls: 'warden', token: tok() }));
    await sleep(5);
    ws.close();
  }
  const h = await health();
  report('200 rapid join/leave cycles: server stays healthy', h.ok, `healthOk=${h.ok} healthMs=${h.ms} elapsedMs=${Date.now()-t0}`);
}

// 4. party invite spam + trade request spam between two real players
{
  const A = await new Client(randName('Pa')).connect();
  const B = await new Client(randName('Pb')).connect();
  await A.snap(1); await B.snap(1);
  for (let i = 0; i < 500; i++) A.send({ k: 'party', op: 'invite', id: B.id });
  for (let i = 0; i < 500; i++) A.send({ k: 'trade', op: 'req', id: B.id });
  await sleep(800);
  const h = await health();
  report('party invite + trade request spam: server stays healthy', h.ok, `healthOk=${h.ok}`);
  A.close(); B.close();
}

console.log('RSS after:', rss(), 'KB');
summary();
