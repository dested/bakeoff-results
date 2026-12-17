import { CONTENT } from '@/content';
import { fill } from '@/content/fill';
import type { InsightKey } from '@/content/types';
import { CAST } from '@/data/cast';
import type { Grudge, State } from '@/store/model';
import type { Category, FriendId, PersonId } from '@/types';
import { CATEGORIES, FRIEND_IDS } from '@/types';
import { Rng, hashStr } from './rng';
import { nameOf, unresolvedGrudges } from './world';

export interface Rap {
  who: PersonId;
  name: string;
  convictions: number;
  acquittals: number;
  filed: number;
  byCat: { cat: Category; n: number }[];
  top?: Category;
  epithet: string;
  insights: string[];
  headline: string;
  pettiness: number;
  served: number;
  unserved: number;
  appealsWon: number;
  appealsLost: number;
  backfired: number;
  guiltyRate?: number;
  votesCast: number;
  grudgesAgainstYou: Grudge[]; // for a friend: what they hold against you
  grudgesYouHold: number; // for you: how many unresolved grudges are out there
  fileNo: number;
}

export const CAT_LABEL: Record<Category, string> = {
  food: 'Food crimes', time: 'Lateness', borrow: 'Borrowing', chat: 'Messaging', plans: 'Plans', space: 'Space', noise: 'Noise',
  spoilers: 'Spoilers', tech: 'Tech', manners: 'Manners', misc: 'Misc.',
};

export function computeRap(s: State, who: PersonId): Rap {
  const mine = s.record.filter((r) => r.who === who);
  const convictions = mine.filter((r) => r.outcome === 'guilty').length;
  const acquittals = mine.length - convictions;
  const filed = s.record.filter((r) => r.by === who).length;
  const counts = new Map<Category, number>();
  for (const r of mine) if (r.outcome === 'guilty') counts.set(r.category, (counts.get(r.category) ?? 0) + 1);
  const byCat = [...counts.entries()].map(([cat, n]) => ({ cat, n })).sort((a, b) => b.n - a.n);
  const top = byCat[0]?.cat;
  const sens = Object.values(s.sentences).filter((x) => x.owner === who && x.kind !== 'frivolous' || (x.owner === who && x.kind === 'frivolous'));
  const served = sens.filter((x) => x.status === 'served').length;
  const unserved = sens.filter((x) => x.status === 'pending').length;
  const cases = Object.values(s.cases).filter((c) => c.defendant === who && c.appeal);
  const appealsWon = cases.filter((c) => c.appeal!.outcome === 'overturned' || c.appeal!.outcome === 'reduced').length;
  const appealsLost = cases.filter((c) => c.appeal!.outcome === 'upheld').length;
  const backfired = cases.filter((c) => c.appeal!.outcome === 'backfire').length;
  // how harsh a juror
  let g = 0;
  let nv = 0;
  for (const c of Object.values(s.cases)) {
    for (const v of c.votes ?? []) {
      if (v.juror === who) {
        nv++;
        if (v.vote === 'guilty') g++;
      }
    }
  }
  const guiltyRate = nv >= 6 ? g / nv : undefined;
  const grudgesAgainstYou = who !== 'you' ? unresolvedGrudges(s, who as FriendId) : [];
  const grudgesYouHold = who === 'you' ? FRIEND_IDS.reduce((n, f) => n + unresolvedGrudges(s, f).length, 0) : 0;
  const name = nameOf(s, who);
  const rng = new Rng('rap' + who + convictions);
  const epithet = top ? rng.pick(CONTENT.EPITHETS[top]) : mine.length === 0 ? 'Suspiciously Spotless' : 'Acquitted (Allegedly)';
  const pettiness = Math.min(100, Math.round(14 + filed * 7 + convictions * 5 + (who === 'you' ? 0 : CAST[who as FriendId].traits.drama * 12)));

  // insights: warm, funny readouts
  const keys: InsightKey[] = [];
  if (top && byCat[0].n >= 2) keys.push(`top:${top}` as InsightKey);
  if (convictions === 0) keys.push('clean');
  if (who === 'you' && unserved > 0) keys.push('unserved');
  if (who === 'you' && served > 0 && unserved === 0) keys.push('allServed');
  if (appealsWon > 0) keys.push('appealsWon');
  if (appealsLost > 0) keys.push('appealsLost');
  if (backfired > 0) keys.push('backfired');
  if (guiltyRate !== undefined && guiltyRate > 0.7) keys.push('harshJuror');
  if (guiltyRate !== undefined && guiltyRate < 0.38) keys.push('softJuror');
  if (filed >= 4) keys.push('serialPlaintiff');
  if (who === 'you' && grudgesYouHold > 0) keys.push('grudges');
  if (who !== 'you' && grudgesAgainstYou.length > 0) keys.push('grudges');
  if (top && byCat[1]) keys.push(`top:${byCat[1].cat}` as InsightKey);
  if (!keys.length) keys.push('newbie');
  const worst = who === 'you' ? FRIEND_IDS.slice().sort((a, b) => unresolvedGrudges(s, b).length - unresolvedGrudges(s, a).length)[0] : undefined;
  const insights = keys.slice(0, 3).map((k) => {
    const lines = CONTENT.INSIGHTS[k] ?? CONTENT.INSIGHTS.newbie;
    const n = k.startsWith('top:') ? counts.get(k.slice(4) as Category) ?? 1 : k === 'unserved' ? unserved : k === 'grudges' ? (who === 'you' ? grudgesYouHold : grudgesAgainstYou.length) : convictions;
    return fill(new Rng(who + k).pick(lines), { n, name, who: worst ? CAST[worst].name : '' });
  });
  const headline = who === 'you' ? '' : CONTENT.PROFILES[who as FriendId].headline;
  return {
    who, name, convictions, acquittals, filed, byCat, top, epithet, insights, headline, pettiness, served, unserved, appealsWon, appealsLost, backfired,
    guiltyRate, votesCast: nv, grudgesAgainstYou, grudgesYouHold, fileNo: 100 + (hashStr(String(who)) % 900),
  };
}

export { CATEGORIES };
