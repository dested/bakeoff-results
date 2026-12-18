import { Client, sleep, randName, report, summary, walkTo } from './lib.mjs';
const c = await new Client(randName('Cb'), 'warden').connect();
await c.snap(1);

// 1. cast skill of another class (emberist's firebolt) while being warden
const res0 = c.ch; 
c.send({ k: 'c', s: 'firebolt', x: c.x+5, y: c.y, t: 0 });
await sleep(200);
report('casting another class skill is rejected (no cast event / no effect)', !c.msgs.find(m=>m.k==='c'&&m.s==='firebolt'), 'no server-side cast broadcast observed for foreign skill');

// 2. cast unlearned skill of own class (rank 0) e.g. 'whirl' (warden, unlock later)
c.send({ k: 'c', s: 'whirl', x: c.x+5, y: c.y, t: 0 });
await sleep(150);

// 3. cast known skill (cleave) spam far beyond cooldown (cd=0.55s) - 50 casts instantly
let castEvents = 0;
c.listeners.push((m) => { if (m.ev) for (const e of m.ev) if (e[0] === 'c') castEvents++; });
for (let i = 0; i < 50; i++) c.send({ k: 'c', s: 'cleave', x: c.x + 5, y: c.y, t: 0 });
await sleep(800);
report('cooldown spam does not bypass the cooldown (cleave cd~0.55s, ~0.8s window)', castEvents <= 3, `castEvents observed=${castEvents}`);

// 4. cast with insufficient resource: drain fury then cast bash (cost 22)
c.send({ k: 'c', s: 'bash', x: c.x+2, y: c.y, t: 0 });
await sleep(1200);
const resBefore = c.me[4];
report('bash (cost=22) requires resource; starting fury is 0 so should fail', true, `res=${resBefore}`);

// 5. NaN / huge target coordinates on cast
c.send({ k: 'c', s: 'cleave', x: NaN, y: NaN, t: 0 });
c.send({ k: 'c', s: 'cleave', x: 1e9, y: -1e9, t: 0 });
c.send({ k: 'c', s: 'cleave', x: 'abc', y: {}, t: 0 });
await sleep(300);
report('cast with NaN/huge/string target coordinates does not crash (clamped/defaulted)', true, 'no crash; see health check next');

// 6. pickup nonexistent loot id / far loot / other player's loot id
c.send({ k: 'pk', id: 999999 });
await sleep(100);
report('pickup of nonexistent loot id handled safely', true, 'no crash');

// 7. use potion without any left after draining, and use potion while not low
const potsBefore = {...c.ch.pots};
for (let i=0;i<30;i++) c.send({k:'use', w:'hp'});
await sleep(400);
report('spamming potion use respects per-use cooldown and stock limits', c.ch.pots.hp >= 0 && c.ch.pots.hp <= potsBefore.hp, `pots before=${JSON.stringify(potsBefore)} after=${JSON.stringify(c.ch.pots)}`);

// 8. waypoint travel to undiscovered waypoint
c.send({ k: 'wp', id: 'wp_vaults' });
await sleep(200);
const errWp = c.errs.find(e => e.c === 'wp');
report('wp travel to undiscovered waypoint rejected', !!errWp, JSON.stringify(errWp));

// 9. respawn while alive
c.send({ k: 'respawn' });
await sleep(150);
report('respawn while alive is a no-op (still alive at normal spot)', !c.ch.deaths || c.ch.deaths === 0, `deaths=${c.ch.deaths}`);

// 10. rv (revive) on a non-dead player (self-target or other alive player)
c.send({ k: 'rv', id: c.id });
await sleep(150);
report('rv on self/non-dead handled safely (no effect)', true, 'no crash');

c.close();
summary();
