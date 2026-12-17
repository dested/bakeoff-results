import { CONTENT } from '@/content';
import { CAST, START_GRUDGES } from '@/data/cast';
import { makeFace } from '@/art/faces';
import { Rng } from '@/engine/rng';
import type { Category } from '@/types';
import { FRIEND_IDS } from '@/types';
import type { RecordEntry, State } from './model';

export const VERSION = 1;

export function seedState(now: number, seedStr: string): State {
  const rng = new Rng(seedStr);
  const rel = {} as State['rel'];
  for (const f of FRIEND_IDS) rel[f] = { affinity: 0.1 + rng.next() * 0.3, grudges: [] };
  for (const g of START_GRUDGES) {
    rel[g.friend].grudges.push({ id: 'g-start-' + g.friend, text: g.text, category: g.category, kind: 'initial', at: now - rng.int(400) * 864e5 });
    rel[g.friend].affinity -= 0.12;
  }
  const record: RecordEntry[] = [];
  const bag = CONTENT.CRIMES;
  let k = 0;
  for (const f of FRIEND_IDS) {
    const prone = CAST[f].proneTo;
    const n = 3 + rng.int(5);
    for (let i = 0; i < n; i++) {
      const cat = rng.chance(0.75) ? rng.pick(prone) : rng.pick(['food', 'time', 'chat', 'manners', 'misc'] as Category[]);
      const pool = bag.filter((c) => c.category === cat);
      const p = pool.length ? rng.pick(pool) : rng.pick(bag);
      record.push({
        id: 'seed' + k++, who: f, by: rng.pick(FRIEND_IDS.filter((x) => x !== f)), category: p.category, title: p.title, thing: p.thing,
        outcome: rng.chance(0.78) ? 'guilty' : 'acquitted', at: now - (1 + rng.int(500)) * 864e5, seeded: true,
      });
    }
  }
  // the player has a (short) past too
  for (const g of START_GRUDGES.slice(0, 4)) {
    const pool = bag.filter((c) => c.category === g.category);
    const p = pool.length ? rng.pick(pool) : rng.pick(bag);
    record.push({ id: 'seed' + k++, who: 'you', by: g.friend, category: g.category, title: p.title, thing: p.thing, outcome: 'guilty', at: now - (30 + rng.int(300)) * 864e5, seeded: true });
  }
  return {
    v: VERSION,
    me: { name: 'You', face: makeFace(seedStr + ':me') },
    cases: {},
    caseOrder: [],
    sentences: {},
    rel,
    record,
    feed: [],
    settings: { sound: true, music: true, haptics: true },
    sim: { nextServedAt: now + 38e3, nextJuryAt: now, nextBuzzAt: now + 70e3, counter: 1, lastTickAt: now },
    flags: { firstCaseFiled: false, seenRules: false, seenVerdictHint: false },
    filedAgainst: {},
  };
}
