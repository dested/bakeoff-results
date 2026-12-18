import { Client, sleep, randName } from './lib.mjs';
const c = await new Client(randName('Pr')).connect();
await c.snap(3);
console.log(JSON.stringify(c.welcome.npcs));
console.log(JSON.stringify(c.welcome.wps));
console.log(c.welcome.x, c.welcome.y, JSON.stringify(c.me));
console.log(JSON.stringify(c.ch).slice(0, 1500));
c.close();
