import { Client, sleep, randName, report, summary, walkTo } from './lib.mjs';
const A = await new Client(randName('TrC')).connect();
const B = await new Client(randName('TrD')).connect();
const C = await new Client(randName('TrE')).connect();
await A.snap(1); await B.snap(1); await C.snap(1);
await walkTo(B, A.x, A.y); await walkTo(C, A.x, A.y);

// A trades with B
A.send({ k: 'trade', op: 'req', id: B.id }); await sleep(150);
B.send({ k: 'trade', op: 'accept', id: A.id }); await sleep(250);
report('A-B trade open', !!A.trade && !!B.trade);

// C tries to request trade with A while A is already trading with B
C.send({ k: 'trade', op: 'req', id: A.id }); await sleep(200);
const errC = C.errs.find(e => e.c === 'trade');
report('second simultaneous trade request to busy player rejected', !!errC, JSON.stringify(errC));

// A tries to accept a (nonexistent) second trade request anyway / or B tries req to C while trading
B.send({ k: 'trade', op: 'req', id: C.id }); await sleep(200);
const errB = B.errs.find(e => e.c === 'trade');
report('player already trading cannot start a second trade', !!errB, JSON.stringify(errB));

// Disconnect-mid-trade: A offers item then A's socket closes before accept
A.send({ k: 'ue', slot: 'chest' }); await sleep(150);
const idx = A.ch.inv.findIndex(x => x);
const uid = A.ch.inv[idx]?.u;
A.send({ k: 'trade', op: 'add', i: idx }); await sleep(200);
A.close();
await sleep(500);
// B should get trade closed
const bClosed = B.trade && B.trade.close === 1;
report('disconnect mid-trade cancels trade for the other side (no stuck state)', bClosed, JSON.stringify(B.trade));

// Reconnect A with same identity to verify item wasn't lost or duped
summary();
B.close(); C.close();
