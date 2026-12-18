import { Client, sleep, randName, report, summary, tok } from './lib.mjs';

// create a victim character
const victimName = randName('Vic');
const victimToken = tok();
const victim = await new Client(victimName, 'warden', victimToken).connect();
await victim.snap(1);
report('victim created', !!victim.welcome, victimName);
victim.close();
await sleep(200);

// attacker: same name, wrong token
const bad = await new Client(victimName, 'warden', tok()).connect();
await sleep(200);
const errMsg = bad.errs.find((e) => e.c === 'name_taken');
report('impersonation with wrong token rejected', !!errMsg && !bad.welcome, JSON.stringify(bad.errs));
bad.close();

// attacker: case-differs name while victim offline -> should be treated as same key (case-insensitive) and need right token
const bad2 = await new Client(victimName.toUpperCase(), 'warden', tok()).connect();
await sleep(200);
const err2 = bad2.errs.find((e) => e.c === 'name_taken');
report('case-insensitive name collision also requires correct token', !!err2 && !bad2.welcome, JSON.stringify(bad2.errs));
bad2.close();

// correct token -> should succeed and load the victim's real character
const good = await new Client(victimName, 'warden', victimToken).connect();
await good.snap(1);
report('correct token logs into the same character', good.welcome?.ch?.name === victimName, JSON.stringify(good.welcome?.ch?.name));
good.close();
await sleep(200);

// duplicate-login race: two sockets join with correct token nearly simultaneously
const d1 = new (await import('./lib.mjs')).Client(victimName, 'warden', victimToken);
const d2 = new (await import('./lib.mjs')).Client(victimName, 'warden', victimToken);
await d1.connect(false); await d2.connect(false);
d1.send({ k: 'join', name: victimName, cls: 'warden', token: victimToken });
d2.send({ k: 'join', name: victimName, cls: 'warden', token: victimToken });
await sleep(500);
const w1 = d1.msgs.find((m) => m.k === 'welcome'), w2 = d2.msgs.find((m) => m.k === 'welcome');
const kicked1 = d1.msgs.find((m) => m.k === 'kicked'), kicked2 = d2.msgs.find((m) => m.k === 'kicked');
report('simultaneous duplicate join: at most one session stays active (no split-brain)', !!(w1 || w2) && !(d1.closed === false && d2.closed === false && w1 && w2 && !kicked1 && !kicked2), `w1=${!!w1} w2=${!!w2} kicked1=${!!kicked1} kicked2=${!!kicked2} d1closed=${d1.closed} d2closed=${d2.closed}`);
d1.close(); d2.close();

summary();
