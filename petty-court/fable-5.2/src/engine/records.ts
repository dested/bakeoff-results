// The records office: what a person's history of petty crime says about them.
import { FRIEND_BY_ID } from '@/content/cast';
import { TITLES } from '@/content/court';
import type { CrimeCat, PersonId } from '@/content/types';
import { everyone, grudge, grudgeReason, isFriend } from './sim';
import { S } from './store';
import type { Case } from './types';

export interface RapSheet {
  id: PersonId;
  accused: number;
  convictions: number;
  acquittals: number;
  filed: number;
  won: number;
  served: number;
  owed: number;
  votesG: number;
  votesN: number;
  topCat?: CrimeCat;
  title: string;
  diagnosis: string;
  juror?: { title: string; diagnosis: string };
  priors: Case[];
  filedCases: Case[];
  grudges: { about: PersonId; level: number; why?: string }[];
  heldBy: { holder: PersonId; level: number; why?: string }[];
  redeeming: string;
}

function hashStr(s: string) {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

export function rapSheet(id: PersonId): RapSheet {
  const cases = S.order.map((k) => S.cases[k]).filter((c) => c && c.outcome !== 'sealed');
  const priors = cases.filter((c) => c.defendant === id && c.stage === 'done');
  const filedCases = cases.filter((c) => c.plaintiff === id);
  const convicted = priors.filter((c) => c.outcome === 'guilty' && c.sentence?.status !== 'overturned');
  const acquittals = priors.filter((c) => c.outcome === 'notGuilty' || c.sentence?.status === 'overturned').length;
  const catCount: Partial<Record<CrimeCat, number>> = {};
  convicted.forEach((c) => (catCount[c.cat] = (catCount[c.cat] ?? 0) + 1));
  const topCat = (Object.keys(catCount) as CrimeCat[]).sort((a, b) => (catCount[b] ?? 0) - (catCount[a] ?? 0))[0];
  let votesG = 0;
  let votesN = 0;
  cases.forEach((c) => c.votes.forEach((v) => v.by === id && (v.guilty ? votesG++ : votesN++)));
  const h = hashStr(id);
  let t: { title: string; diagnosis: string };
  if (convicted.length >= 1 && topCat) t = TITLES.byCat[topCat][h % TITLES.byCat[topCat].length];
  else if (filedCases.length >= 3 && filedCases.length > priors.length) t = TITLES.litigator[h % TITLES.litigator.length];
  else if (priors.length >= 1 && convicted.length === 0) t = TITLES.acquitted[h % TITLES.acquitted.length];
  else if (filedCases.length >= 2) t = TITLES.litigator[h % TITLES.litigator.length];
  else t = TITLES.clean[h % TITLES.clean.length];
  let juror: RapSheet['juror'];
  const nv = votesG + votesN;
  if (nv >= 4 && votesG / nv >= 0.72) juror = TITLES.hangingJuror[h % TITLES.hangingJuror.length];
  else if (nv >= 4 && votesG / nv <= 0.34) juror = TITLES.softJuror[h % TITLES.softJuror.length];

  const grudges = everyone().filter((p) => p !== id)
    .map((about) => ({ about, level: grudge(id, about), why: grudgeReason(id, about) }))
    .filter((g) => g.level >= 1)
    .sort((a, b) => (b.about === 'you' ? 100 : b.level) - (a.about === 'you' ? 100 : a.level))
    .slice(0, 4);
  const heldBy = everyone().filter((p) => p !== id)
    .map((holder) => ({ holder, level: grudge(holder, id), why: grudgeReason(holder, id) }))
    .filter((g) => g.level >= 1)
    .sort((a, b) => b.level - a.level)
    .slice(0, 4);

  return {
    id,
    accused: priors.length,
    convictions: convicted.length,
    acquittals,
    filed: filedCases.length,
    won: filedCases.filter((c) => c.outcome === 'guilty').length,
    served: convicted.filter((c) => c.sentence?.status === 'served').length,
    owed: convicted.filter((c) => c.sentence?.status === 'owed' || c.sentence?.status === 'proof').length,
    votesG,
    votesN,
    topCat,
    title: t.title,
    diagnosis: t.diagnosis,
    juror,
    priors,
    filedCases,
    grudges,
    heldBy,
    redeeming: id === 'you' ? 'Showed up. Filed the paperwork. Believes in justice, or at least in fries.' : isFriend(id) ? FRIEND_BY_ID[id].redeeming : 'Came to court in person, sat in the dock, and took it like a champion. The court respects a good sport.',
  };
}

/** e.g. "simmering" — how to describe a grudge level without numbers */
export function grudgeWord(level: number): string {
  if (level >= 4.5) return 'operatic';
  if (level >= 3.5) return 'will be mentioned at weddings';
  if (level >= 2.5) return 'simmering';
  if (level >= 1.5) return 'noted';
  return 'mild';
}
