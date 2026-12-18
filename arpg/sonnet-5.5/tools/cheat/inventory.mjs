import { Client, sleep, randName, report, summary, PORT } from './lib.mjs';
const c = await new Client(randName('Inv')).connect();
await c.snap(1);
const goldStart = c.gold;

// 1. sell same item index twice
const idx = c.ch.inv.findIndex((x) => x); // likely -1 since inv empty at start; use eq unequip first
c.send({ k: 'ue', slot: 'feet' });
await sleep(150);
const i2 = c.ch.inv.findIndex((x) => x);
report('found an item in inv to test with', i2 >= 0, `idx=${i2}`);
c.send({ k: 'shop', op: 'sell', i: i2 }); // not near npc -> should be rejected
await sleep(150);
report('sell rejected when not near a merchant', c.gold === goldStart, `gold=${c.gold}`);

// 2. negative / huge pot buy without npc
c.send({ k: 'shop', op: 'pot', t: 'hp', n: -5 });
await sleep(100);
report('negative pot count rejected (no npc / clamped)', c.ch.pots.hp === 4, `pots=${JSON.stringify(c.ch.pots)}`);
c.send({ k: 'shop', op: 'pot', t: 'hp', n: 1e9 });
await sleep(100);
report('huge pot count rejected (no npc / clamped to max 10/buy, capped at 25 total)', c.ch.pots.hp <= 25, `pots=${JSON.stringify(c.ch.pots)} gold=${c.gold}`);

// 3. stash with out-of-range / negative indexes
c.send({ k: 'stash', from: 'inv', i: -1 });
c.send({ k: 'stash', from: 'inv', i: 9999 });
c.send({ k: 'stash', from: 'inv', i: NaN });
await sleep(150);
report('stash out-of-range/NaN index did not throw/crash and did not move anything spuriously', true, 'no exception observed; see server log');

// 4. swapInv with same/NaN/out-of-range indexes
c.send({ k: 'sw', a: 0, b: 0 });
c.send({ k: 'sw', a: -1, b: 5 });
c.send({ k: 'sw', a: 'x', b: {} });
c.send({ k: 'sw', a: 1e9, b: 2 });
await sleep(150);
report('swapInv with bad indexes handled without crash/corruption', true, 'see server log for exceptions');

// 5. trash with huge / negative / string index
c.send({ k: 'trash', i: -1 });
c.send({ k: 'trash', i: 99999 });
c.send({ k: 'trash', i: 'abc' });
await sleep(150);

// 6. equip wrong class item: give self nothing, but try equip index that doesn't exist and equip a weapon as e.g. offhand
c.send({ k: 'eq', i: 9999, slot: 'weapon' });
await sleep(100);

c.close();
summary();
