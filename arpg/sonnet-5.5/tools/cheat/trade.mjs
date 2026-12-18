import { Client, sleep, randName, report, summary, tok } from './lib.mjs';

async function makeFunded(name) {
  const c = await new Client(name).connect();
  await c.snap(1);
  return c;
}

// --- Setup two players near each other (spawn area, so they'll be close) ---
const A = await makeFunded(randName('TrA'));
const B = await makeFunded(randName('TrB'));
await A.snap(2); await B.snap(2);
console.log('A pos', A.x, A.y, 'B pos', B.x, B.y, 'dist', Math.hypot(A.x-B.x, A.y-B.y));

// Trade with self
A.send({ k: 'trade', op: 'req', id: A.id });
await sleep(200);
report('trade request to self ignored', !A.msgs.find(m=>m.k==='trq'), 'no trq received');

// Normal trade req/accept
A.send({ k: 'trade', op: 'req', id: B.id });
await sleep(200);
const trq = B.msgs.find(m => m.k === 'trq');
report('trade request delivered', !!trq, JSON.stringify(trq));
B.send({ k: 'trade', op: 'accept', id: A.id });
await sleep(300);
report('trade opened for both', !!A.trade && !!B.trade, `A.trade=${!!A.trade} B.trade=${!!B.trade}`);

// Give A an item slot 0 is equipped sword via unequip? Use unequip boots to get free inv item
A.send({ k: 'ue', slot: 'feet' });
await sleep(150);
const itemIdx = A.ch.inv.findIndex(x => x);
report('A has an item to offer', itemIdx >= 0, `idx=${itemIdx}`);
const itemUid = A.ch.inv[itemIdx].u;

A.send({ k: 'trade', op: 'add', i: itemIdx });
await sleep(200);

// DUPE ATTEMPT 1: while item is offered in trade, trash it, then ok
A.send({ k: 'trash', i: itemIdx });
await sleep(150);
A.send({ k: 'trade', op: 'gold', n: 5 });
await sleep(1300); // wait out the 1.2s "offer changed" lock
A.send({ k: 'trade', op: 'ok' });
B.send({ k: 'trade', op: 'ok' });
await sleep(400);
const stillHasItem = A.ch.inv.some(x => x && x.u === itemUid) || Object.values(A.ch.eq).some(x => x && x.u === itemUid);
const bGotItem = B.ch.inv.some(x => x && x.u === itemUid);
report('trashing an offered item before accept does not dupe/lose it incorrectly (trade should cancel or omit it)', !(bGotItem && stillHasItem), `A still has=${stillHasItem} B got=${bGotItem} A.trade=${!!A.trade} B.trade=${!!B.trade}`);

summary();
A.close(); B.close();
