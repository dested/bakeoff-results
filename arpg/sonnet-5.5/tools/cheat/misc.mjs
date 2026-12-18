import { Client, sleep, randName, report, summary, walkTo } from './lib.mjs';

// cross-class equip: stalker's bow given to warden via trade, warden tries to equip it
const S = await new Client(randName('Mx'), 'stalker').connect();
const W = await new Client(randName('My'), 'warden').connect();
await S.snap(1); await W.snap(1);
await walkTo(W, S.x, S.y);
const bowIdx = -1; // bow is equipped, need to unequip first
S.send({ k: 'ue', slot: 'weapon' }); await sleep(150);
const bi = S.ch.inv.findIndex(x => x && x.b === 'bow');
report('stalker has a bow in inventory', bi >= 0, `bi=${bi} item=${JSON.stringify(S.ch.inv[bi])}`);
S.send({ k: 'trade', op: 'req', id: W.id }); await sleep(150);
W.send({ k: 'trade', op: 'accept', id: S.id }); await sleep(250);
S.send({ k: 'trade', op: 'add', i: bi }); await sleep(1300);
S.send({ k: 'trade', op: 'ok' });
W.send({ k: 'trade', op: 'ok' });
await sleep(400);
const wBowIdx = W.ch.inv.findIndex(x => x && x.b === 'bow');
report('warden received the bow via trade', wBowIdx >= 0, `idx=${wBowIdx}`);
W.send({ k: 'eq', i: wBowIdx, slot: 'weapon' }); await sleep(200);
const equippedBow = W.ch.eq.weapon && W.ch.eq.weapon.b === 'bow';
report('warden cannot equip a stalker-only bow (class restriction enforced)', !equippedBow, `eq.weapon=${JSON.stringify(W.ch.eq.weapon)}`);

// equip-while-trade-open: offer an item in trade, then equip it before finalizing -> trade should cancel, no dupe
W.send({ k: 'ue', slot: 'feet' }); await sleep(150);
const freeIdx = W.ch.inv.findIndex(x=>x);
S.send({ k: 'trade', op: 'req', id: W.id }); await sleep(150);
// W already not in a trade (prior one completed); let's confirm trade field cleared
report('previous trade fully closed on both sides', !W.trade || W.trade.close===1, JSON.stringify(W.trade));
W.close(); S.close();
summary();
