import { Client, sleep, randName, report, tok, walkTo } from './lib.mjs';
// Create N players, do heavy activity (trade, buy, equip), keep connections open; the orchestrator will kill -9 the server externally.
const N = 8;
const names = [], tokens = [];
const clients = [];
for (let i = 0; i < N; i++) {
  const n = randName('Pk'); const t = tok();
  names.push(n); tokens.push(t);
  const c = await new Client(n, 'warden', t).connect();
  clients.push(c);
}
await Promise.all(clients.map(c => c.snap(1)));
import('node:fs').then(fs => fs.writeFileSync('/tmp/t/cheat/persist_names.json', JSON.stringify({ names, tokens })));
// heavy concurrent activity for a few seconds
let stop = false;
const workers = clients.map(async (c, i) => {
  let q = 1;
  while (!stop) {
    c.send({ k: 'i', q: q++, x: Math.sin(i+q*0.1), y: Math.cos(i+q*0.1) });
    if (q % 7 === 0) c.send({ k: 'ue', slot: 'feet' });
    if (q % 11 === 0) c.send({ k: 'eq', i: 0, slot: 'feet' });
    if (q % 13 === 0) c.send({ k: 'sw', a: 0, b: 1 });
    await sleep(15);
  }
});
// trades between pairs
(async () => {
  for (let round = 0; round < 50 && !stop; round++) {
    const A = clients[round % N], B = clients[(round+1) % N];
    A.send({ k: 'trade', op: 'req', id: B.id });
    await sleep(50);
    B.send({ k: 'trade', op: 'accept', id: A.id });
    await sleep(80);
    A.send({ k: 'trade', op: 'add', i: 0 });
    await sleep(50);
    A.send({ k: 'trade', op: 'ok' });
    await sleep(50);
    B.send({ k: 'trade', op: 'ok' });
    await sleep(150);
    A.send({ k: 'trade', op: 'cancel' });
    await sleep(50);
  }
})();
console.log('WORKERS_RUNNING');
await sleep(6000);
stop = true;
await sleep(200);
console.log('DONE_PHASE1');
