import { Client, sleep, randName, report, summary, walkTo } from './lib.mjs';
const c = await new Client(randName('Pg2')).connect();
await c.snap(1);
let gambled = [];
c.listeners.push((m) => { if (m.k==='gambled') gambled.push(m.it); });
await walkTo(c, 180, 497);
console.log('gold start', c.gold);
// step 1: corrupt gold via __proto__ (costs NaN, bypasses check)
c.send({ k: 'shop', op: 'gamble', slot: '__proto__' });
await sleep(200);
// step 2: now gamble for REAL gear with a normal slot - should be "free" since gold is NaN (NaN<price is false)
for (const slot of ['weapon','chest','amulet','ring']) {
  c.send({ k: 'shop', op: 'gamble', slot });
  await sleep(150);
}
console.log('gold after free real gambles:', c.gold);
console.log('items gambled for free:', gambled.length, JSON.stringify(gambled.map(it=>({n:it.n,r:it.r,l:it.l,v:it.v}))));
report('CRITICAL confirmed: after one __proto__ gamble corrupts gold to NaN, subsequent real gambles grant real items (incl. high rarity) for free, repeatedly, for the rest of the session', gambled.length === 0, `goldNow=${c.gold} itemsGrantedFree=${gambled.length}`);
c.close();
summary();
