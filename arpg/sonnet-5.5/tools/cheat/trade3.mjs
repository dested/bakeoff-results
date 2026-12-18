import { Client, sleep, randName, report, summary, walkTo, tok } from './lib.mjs';
const nameA = randName('TrF'), tokenA = tok();
const A = await new Client(nameA, 'warden', tokenA).connect();
await A.snap(1);
A.send({ k: 'ue', slot: 'chest' }); await sleep(150);
const idx = A.ch.inv.findIndex(x => x);
const uid = A.ch.inv[idx]?.u;
report('item unequipped to inv', !!uid, `uid=${uid} idx=${idx}`);

const B = await new Client(randName('TrG')).connect();
await walkTo(B, A.x, A.y);
A.send({ k: 'trade', op: 'req', id: B.id }); await sleep(150);
B.send({ k: 'trade', op: 'accept', id: A.id }); await sleep(250);
A.send({ k: 'trade', op: 'add', i: idx }); await sleep(200);
A.close(); // disconnect mid trade with item offered but not accepted
await sleep(600);
B.close();

// reconnect A, verify exactly one copy of item exists (not lost, not duped)
await sleep(300);
const A2 = await new Client(nameA, 'warden', tokenA).connect();
await A2.snap(1);
const count = A2.ch.inv.filter(x => x && x.u === uid).length + Object.values(A2.ch.eq).filter(x => x && x.u === uid).length;
report('item preserved exactly once after disconnect-mid-trade (no loss, no dupe)', count === 1, `count=${count}`);
A2.close();
summary();
