import { WebSocket, sleep, report, summary, health, PORT, Client, randName } from './lib.mjs';
// Baseline: one real player in the main world, measure tick cost via stats log before/after heavy film spam.
const real = await new Client(randName('Fb')).connect();
await real.snap(5);
console.log('baseline health:', JSON.stringify(await health()));
const N = 150;
console.log(`opening ${N} film-mode connections (each spawns a full secondary world + 3 AI bots)...`);
const socks = [];
const t0 = Date.now();
for (let i = 0; i < N; i++) {
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`); ws.on('error', () => {});
  await new Promise(r => ws.on('open', r));
  ws.send(JSON.stringify({ k: 'join', film: true }));
  socks.push(ws);
}
console.log(`opened ${N} film sessions in ${Date.now()-t0}ms`);
await sleep(4000);
const h = await health();
report(`server still answers /healthz quickly after ${N} concurrent film sessions`, h.ok && h.ms < 300, `healthOk=${h.ok} ms=${h.ms}`);
// check real player's own movement still responsive (snapshot rate not stalled)
const snapsBefore = real.snaps;
await sleep(1000);
const snapsAfter = real.snaps;
report('real players keep receiving ~20Hz snapshots while many film worlds tick in background', (snapsAfter - snapsBefore) >= 15, `snaps in 1s = ${snapsAfter-snapsBefore}`);
for (const s of socks) try { s.close(); } catch {}
real.close();
summary();
