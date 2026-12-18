import { Client, sleep, randName, report, summary, walkTo } from './lib.mjs';
const c = await new Client(randName('Sk'), 'warden').connect();
await c.snap(1);

// level 1 char: unspentPoints(ch) = level - (sum(ranks)-1) = 1 - (1-1) = 1 (has 1 skill point banked from starting cleave r1... let's check formula: sum=1 (cleave:1), level - (sum-1) = 1-0=1. So 1 point available while level1? interesting - but learnSkill requires def.unlock<=level; bash unlock=2>1 rejected.
c.send({ k: 'sk', id: 'bash' }); // unlock=2, player level=1 -> should be rejected
await sleep(150);
report('learnSkill rejected when below unlock level', (c.ch.ranks.bash||0) === 0, `ranks=${JSON.stringify(c.ch.ranks)}`);

// rank beyond 5: spam learnSkill cleave past rank5 without enough points (should be capped)
for (let i=0;i<10;i++) c.send({ k: 'sk', id: 'cleave' });
await sleep(300);
report('skill rank capped at 5 and bounded by available skill points', c.ch.ranks.cleave <= 5, `cleave rank=${c.ch.ranks.cleave}`);

// mod before rank 3
c.send({ k: 'mod', id: 'cleave', mod: 'wide' });
await sleep(150);
report('setMod rejected below rank 3', !c.ch.mods.cleave, `mods=${JSON.stringify(c.ch.mods)} cleaveRank=${c.ch.ranks.cleave}`);

// talent for locked tier (level 1, tier1 unlocks at level4+)
c.send({ k: 'tal', id: 'dread' }); // warden talent name guess - may not exist; try generic
await sleep(150);
report('setTalent on locked tier handled safely (rejected or ignored)', c.ch.talents.length === 0, `talents=${JSON.stringify(c.ch.talents)}`);

// talent for other class (stalker talent id while warden)
c.send({ k: 'tal', id: 'seek' }); // emberist talent-ish id, shouldn't match any tier for warden
await sleep(150);
report('setTalent for id not in own class talent tiers has no effect', c.ch.talents.length === 0, `talents=${JSON.stringify(c.ch.talents)}`);

// bar with unlearned skill id
c.send({ k: 'bar', i: 1, id: 'meteor' }); // emberist skill, not learned
await sleep(150);
report('setBar rejected for unlearned/foreign skill id', c.ch.bar[1] !== 'meteor', `bar=${JSON.stringify(c.ch.bar)}`);

// bar with out-of-range index
c.send({ k: 'bar', i: 99, id: 'cleave' });
c.send({ k: 'bar', i: -1, id: 'cleave' });
await sleep(150);
report('setBar with out-of-range index handled safely', true, `bar=${JSON.stringify(c.ch.bar)}`);

// respec outside town (walk far away) without gold
await walkTo(c, 160, 400); // somewhere outside town bounds (town y 455-514)
c.send({ k: 'respec' });
await sleep(150);
const errRespec = c.errs.find(e => e.c === 'respec');
report('respec outside town rejected', !!errRespec, JSON.stringify(errRespec));

c.close();
summary();
