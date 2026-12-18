import { Client, sleep, randName, report, summary, walkTo } from './lib.mjs';
for (const key of ['constructor', 'toString', 'valueOf', 'hasOwnProperty', 'isPrototypeOf', 'propertyIsEnumerable', 'toLocaleString']) {
  const c = await new Client(randName('Pw')).connect();
  await c.snap(1);
  await walkTo(c, 180, 497);
  c.send({ k: 'shop', op: 'gamble', slot: key });
  await sleep(200);
  // force a dirty('gold') flush by trashing an item (trash doesn't touch gold)... use 'ue' then 'eq' won't touch gold either.
  // simplest: try a sell of a junk item which always sets dirty gold even if it fails validation? sell requires npc proximity (we're at gambler, not smith/alch - but gear/potions/gamble shops all count per code `n.shop==='gear'||'potions'||'gamble'`). Use feet item.
  c.send({ k: 'ue', slot: 'feet' }); await sleep(100);
  const idx = c.ch.inv.findIndex(x=>x);
  c.send({ k: 'shop', op: 'sell', i: idx }); await sleep(200);
  const corrupted = c.gold === null; // NaN serializes to null in JSON
  report(`gamble slot="${key}": gold corrupted to NaN (bypasses gold check)?`, !corrupted, `gold=${c.gold}`);
  c.close();
}
summary();
