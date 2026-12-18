// Attack: join with prototype-chain keys as class (CLASSES['__proto__'] is truthy) -> exception outside try/catch.
import { WebSocket, health, report, summary, sleep, PORT, randName, tok } from './lib.mjs';
async function tryJoin(cls, extra = {}) {
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`); ws.on('error', () => {});
  await new Promise((r) => ws.on('open', r));
  ws.send(JSON.stringify({ k: 'join', name: randName('P'), cls, token: tok(), ...extra }));
  await sleep(300); try { ws.close(); } catch {}
}
for (const cls of ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'valueOf']) {
  const h0 = await health(); if (!h0.ok) { report('alive before join cls=' + cls, false, 'down'); break; }
  await tryJoin(cls); await sleep(200);
  const h = await health();
  report(`join with cls=${cls} does not crash server`, h.ok, `healthAfter=${h.ok}`);
  if (!h.ok) break;
}
summary();
