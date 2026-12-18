import { Client, sleep, randName, report, summary, walkTo } from './lib.mjs';
for (const key of ['constructor', 'toString', 'valueOf', 'hasOwnProperty', 'isPrototypeOf']) {
  const c = await new Client(randName('Pv')).connect();
  await c.snap(1);
  await walkTo(c, 180, 497);
  const g0 = c.gold;
  c.send({ k: 'shop', op: 'gamble', slot: key });
  await sleep(300);
  report(`gamble slot="${key}" does not bypass gold check`, c.gold === g0, `gold ${g0} -> ${c.gold}`);
  c.close();
}
summary();
