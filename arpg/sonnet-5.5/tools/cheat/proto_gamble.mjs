import { Client, sleep, randName, report, summary, walkTo } from './lib.mjs';
const c = await new Client(randName('Pg')).connect();
await c.snap(1);
c.listeners.push((m) => { if (m.k==='gambled' || m.k==='err') console.log('MSG', JSON.stringify(m).slice(0,300)); });
await walkTo(c, 180, 497); // gambler npc
console.log('gold before', c.gold);
c.send({ k: 'shop', op: 'gamble', slot: '__proto__' });
await sleep(300);
console.log('gold after __proto__ gamble (raw ch.gold):', c.gold, 'isNaN on server side (shown as null in JSON)?', c.gold === null);

// Now exploit: with gold corrupted, try buying lots of expensive stuff for "free" (bypassing gold<price checks since NaN comparisons are false)
await walkTo(c, 186, 486); // alchemist
c.send({ k: 'shop', op: 'pot', t: 'hp', n: 10 });
await sleep(200);
console.log('after buying 10 hp potions with corrupted gold:', 'pots=', JSON.stringify(c.ch.pots), 'gold=', c.gold);
report('CRITICAL: __proto__ gamble-slot corrupts gold to NaN, and NaN then bypasses ALL "not enough gold" checks server-wide (free purchases)', !(c.gold === null && c.ch.pots.hp >= 14), `gold=${c.gold} pots=${JSON.stringify(c.ch.pots)}`);

await walkTo(c, 131, 486); // smith
c.send({ k: 'interact', npc: 'smith' }); await sleep(200);
const shopMsg = c.msgs.slice().reverse().find(m => m.k === 'shop' && m.npc === 'smith');
const priciest = shopMsg.items.reduce((a,b)=> a.price>b.price?a:b);
console.log('attempting to buy priciest smith item for free, price=', priciest.price);
c.send({ k: 'shop', op: 'buy', i: shopMsg.items.indexOf(priciest) });
await sleep(200);
console.log('inv after free buy attempt:', c.ch.inv.filter(x=>x).length, 'items; gold=', c.gold);
report('CRITICAL: corrupted NaN gold allows buying arbitrarily expensive gear for free', c.ch.inv.filter(x=>x).length === 0, `invCount=${c.ch.inv.filter(x=>x).length} gold=${c.gold}`);

c.close();
summary();
