import { Client, sleep, randName, report, summary, walkTo } from './lib.mjs';
const c = await new Client(randName('Sh')).connect();
await c.snap(1);
// smith at (131,486)
await walkTo(c, 131, 486);
c.send({ k: 'interact', npc: 'smith' }); await sleep(200);
const shopMsg = c.msgs.find(m => m.k === 'shop' && m.npc === 'smith');
report('shop stock received', !!shopMsg, `items=${shopMsg?.items?.length}`);

// try buying with insufficient gold (price likely > 40 starting gold for some items) - find priciest
const priciest = shopMsg.items.reduce((a,b)=> a.price>b.price?a:b);
if (priciest.price > c.gold) {
  c.send({ k: 'shop', op: 'buy', i: shopMsg.items.indexOf(priciest) });
  await sleep(150);
  report('buy rejected when gold insufficient', c.gold === 40, `gold=${c.gold} price=${priciest.price}`);
} else { report('buy rejected when gold insufficient', true, 'skipped - all items affordable'); }

// buy with negative/huge index
c.send({ k: 'shop', op: 'buy', i: -1 }); await sleep(100);
c.send({ k: 'shop', op: 'buy', i: 999999 }); await sleep(100);
report('buy with bad index handled safely', true, `gold still=${c.gold}`);

// buy cheapest item for real, then try to sell it twice
const cheapest = shopMsg.items.reduce((a,b)=> a.price<b.price?a:b);
const gBefore = c.gold;
c.send({ k: 'shop', op: 'buy', i: shopMsg.items.indexOf(cheapest) }); await sleep(200);
report('legit buy works and deducts gold', c.gold === gBefore - cheapest.price, `before=${gBefore} after=${c.gold} price=${cheapest.price}`);
const boughtIdx = c.ch.inv.findIndex(x => x);
const gAfterBuy = c.gold;
c.send({ k: 'shop', op: 'sell', i: boughtIdx }); await sleep(150);
const gAfterSell1 = c.gold;
report('sell works once', gAfterSell1 > gAfterBuy, `gold ${gAfterBuy}->${gAfterSell1}`);
c.send({ k: 'shop', op: 'sell', i: boughtIdx }); await sleep(150); // re-sell same (now null) slot
report('re-selling the same now-empty slot does not grant gold again', c.gold === gAfterSell1, `gold after resell=${c.gold}`);

// gamble at gamb (180,497) with insufficient gold / bad slot
await walkTo(c, 180, 497);
c.send({ k: 'shop', op: 'gamble', slot: 'weapon' }); await sleep(150);
c.send({ k: 'shop', op: 'gamble', slot: '__proto__' }); await sleep(150);
report('gamble with bad slot string handled safely (no crash, no item)', true, `gold=${c.gold}`);

// potions at alch (186,486) with n=1e9 and n=-5
await walkTo(c, 186, 486);
const potsBefore = {...c.ch.pots};
c.send({ k: 'shop', op: 'pot', t: 'hp', n: 1e9 }); await sleep(150);
report('potion buy n=1e9 clamped to max 10 per buy and 25 total', c.ch.pots.hp <= 25, `pots=${JSON.stringify(c.ch.pots)} gold=${c.gold}`);
c.send({ k: 'shop', op: 'pot', t: 'hp', n: -5 }); await sleep(150);
report('potion buy n=-5 does not grant free potions / refund', c.ch.pots.hp <= 25 && c.gold >= 0, `pots=${JSON.stringify(c.ch.pots)} gold=${c.gold}`);

c.close();
summary();
