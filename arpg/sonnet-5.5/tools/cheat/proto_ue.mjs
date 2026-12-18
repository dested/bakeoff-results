import { Client, sleep, randName, report, summary } from './lib.mjs';
const c = await new Client(randName('Pu')).connect();
await c.snap(1);
c.listeners.push((m) => { if (m.k==='ch'||m.k==='err') console.log('MSG', JSON.stringify(m).slice(0,400)); });
console.log('eq before', JSON.stringify(c.ch.eq));
c.send({ k: 'ue', slot: '__proto__' });
await sleep(300);
console.log('eq after __proto__ unequip:', JSON.stringify(c.ch.eq));
console.log('inv after:', JSON.stringify(c.ch.inv.filter(x=>x)));
// does the server still function for this connection? try a normal op
c.send({ k: 'ue', slot: 'feet' });
await sleep(200);
console.log('normal unequip still works:', JSON.stringify(c.ch.inv.filter(x=>x)));
c.close();
