// What everyone's history says about them.
import { CRIME_ID_TITLES, CRIME_TITLES, JUDGE_NOTES, STYLE_TITLES, type JudgeNote, type TitleNote } from '@/data/archetypes';
import { hashStr } from './rng';
import { fill, nameOf } from './text';
import type { Case, CrimeCategory, PersonId } from './types';
import { crimeOf, type WorldState } from './world';

export interface RecordSummary {
  pid: PersonId;
  filed: number;
  won: number;
  lost: number;
  accused: number;
  convicted: number;
  acquitted: number;
  served: number;
  outstanding: number;
  appeals: number;
  appealsWon: number;
  contempt: number;
  juryDuty: number;
  juryGuilty: number;
  mercyGiven: number;
  recesses: number;
  topCategory?: CrimeCategory;
  categoryCounts: Partial<Record<CrimeCategory, number>>;
  title: string;
  titleNote: string;
  style: string;
  styleNote: string;
  judgeNote: string;
  cases: Case[];
  beefOut: { to: PersonId; level: number; reason: string }[];
  beefIn: { from: PersonId; level: number; reason: string }[];
  /** 0..100 for the little meters */
  pettiness: number;
  guiltRate: number;
}

const live = (c: Case) => c.status !== 'dismissed';

export function summarize(w: WorldState, pid: PersonId): RecordSummary {
  const mine = w.cases.filter((c) => (c.plaintiff === pid || c.defendant === pid) && live(c));
  const asDef = mine.filter((c) => c.defendant === pid && c.verdictSeen);
  const asPla = mine.filter((c) => c.plaintiff === pid && c.verdictSeen);
  // standing convictions only: an appeal that overturns one sets the verdict back to not guilty
  const convicted = asDef.filter((c) => c.verdict === 'guilty');
  const cat: Partial<Record<CrimeCategory, number>> = {};
  for (const c of convicted) {
    const k = crimeOf(c).category;
    cat[k] = (cat[k] ?? 0) + 1;
  }
  const known = knownFor(convicted);
  const jury = w.cases.filter((c) => live(c) && c.votes[pid] && (c.verdictSeen || c.historic));
  const juryGuilty = jury.filter((c) => c.votes[pid] === 'guilty').length;
  const appeals = mine.filter((c) => c.appeal && c.appeal.by === pid);
  const s: RecordSummary = {
    pid,
    filed: w.cases.filter((c) => c.plaintiff === pid && live(c)).length,
    won: asPla.filter((c) => c.verdict === 'guilty').length,
    lost: asPla.filter((c) => c.verdict === 'not_guilty').length,
    accused: w.cases.filter((c) => c.defendant === pid && live(c)).length,
    convicted: convicted.length,
    acquitted: asDef.filter((c) => c.verdict === 'not_guilty').length,
    served: convicted.filter((c) => c.sentence?.servedAt && !c.sentence.mercy).length,
    outstanding: convicted.filter((c) => c.status === 'sentenced').length,
    appeals: appeals.length,
    appealsWon: appeals.filter((c) => c.appeal!.outcome === 'overturned' && c.status !== 'appealing').length,
    contempt: mine.filter((c) => c.defendant === pid && c.contempt).length,
    juryDuty: jury.length,
    juryGuilty,
    mercyGiven: w.cases.filter((c) => c.plaintiff === pid && c.sentence?.mercy).length,
    recesses: w.cases.filter((c) => (c.plaintiff === pid || c.defendant === pid) && c.status === 'dismissed').length,
    topCategory: known.cat,
    categoryCounts: cat,
    title: '',
    titleNote: '',
    style: '',
    styleNote: '',
    judgeNote: '',
    cases: w.cases.filter((c) => (c.plaintiff === pid || c.defendant === pid) && live(c)),
    beefOut: w.grudges
      .filter((g) => g.from === pid && g.level >= 0.5)
      .sort((a, b) => b.level - a.level)
      .slice(0, 3)
      .map((g) => ({ to: g.to, level: g.level, reason: g.reason })),
    beefIn: w.grudges
      .filter((g) => g.to === pid && g.level >= 0.5 && g.from !== 'biscuit')
      .sort((a, b) => b.level - a.level)
      .slice(0, 3)
      .map((g) => ({ from: g.from, level: g.level, reason: g.reason })),
    pettiness: 0,
    guiltRate: 0,
  };
  // the headline title: what they're known for. Convictions first; no convictions, no crime title.
  let head: TitleNote;
  if (pid === 'biscuit') {
    head = { title: 'Honorary Juror', note: 'Cannot be prosecuted. Votes by smell. Never wrong, says Biscuit.' };
  } else if (known.cat) {
    head = (known.crimeId && CRIME_ID_TITLES[known.crimeId]) || CRIME_TITLES[known.cat];
  } else if (s.accused === 0 && s.filed === 0) {
    head = STYLE_TITLES.newcomer;
  } else {
    head = STYLE_TITLES.clean;
  }
  s.title = head.title;
  s.titleNote = head.note;
  // the style: how they behave in court. Never the same words as the title.
  let st = pickStyle(s);
  if (st.title === s.title) st = STYLE_TITLES.regular;
  s.style = st.title;
  s.styleNote = st.note;
  const notes = JUDGE_NOTES.filter((n) => noteFits(n, s, mine.filter((c) => c.defendant === pid), asDef, convicted));
  const note = notes.length ? notes[hashStr(pid + s.convicted + s.filed) % notes.length] : undefined;
  s.judgeNote = note ? fill(note.text.replace(/\{names\}/g, '{defs}'), { name: pid, def: pid }) : '';
  s.pettiness = Math.min(100, Math.round((s.filed * 14 + s.beefOut.reduce((a, b) => a + b.level, 0) * 4) * 1));
  s.guiltRate = s.juryDuty ? Math.round((juryGuilty / s.juryDuty) * 100) : 0;
  return s;
}

/**
 * What the convictions add up to: the category with the most (a tie goes to the most recent), and, when one
 * crime clearly leads within that category, that crime. A mix (the blanket and the dishes) keeps the category.
 */
function knownFor(convicted: Case[]): { cat?: CrimeCategory; crimeId?: string } {
  type Tally = { n: number; last: number };
  const when = (c: Case) => c.verdictAt ?? c.filedAt;
  const cats = new Map<CrimeCategory, Tally>();
  const crimes = new Map<string, Tally & { cat: CrimeCategory }>();
  for (const c of convicted) {
    const cr = crimeOf(c);
    const a = cats.get(cr.category) ?? { n: 0, last: -Infinity };
    cats.set(cr.category, { n: a.n + 1, last: Math.max(a.last, when(c)) });
    const b = crimes.get(cr.id) ?? { n: 0, last: -Infinity, cat: cr.category };
    crimes.set(cr.id, { ...b, n: b.n + 1, last: Math.max(b.last, when(c)) });
  }
  const ahead = (a: Tally, b: Tally) => a.n > b.n || (a.n === b.n && a.last > b.last);
  let cat: CrimeCategory | undefined;
  for (const [k, v] of cats) if (!cat || ahead(v, cats.get(cat)!)) cat = k;
  if (!cat) return {};
  const inCat = [...crimes].filter(([, v]) => v.cat === cat).sort((a, b) => b[1].n - a[1].n);
  const crimeId = inCat.length === 1 || inCat[0][1].n > inCat[1][1].n ? inCat[0][0] : undefined;
  return { cat, crimeId };
}

function noteFits(n: JudgeNote, s: RecordSummary, charged: Case[], tried: Case[], convicted: Case[]): boolean {
  if (s.pid === 'biscuit' && n.text.includes('Biscuit')) return false;
  const inCat = (cs: Case[]) => (n.cat ? cs.some((c) => crimeOf(c).category === n.cat) : cs.length > 0);
  switch (n.need) {
    case undefined:
      return true;
    case 'seen':
      return s.filed + s.accused + s.juryDuty > 0;
    case 'plaintiff':
      return s.filed > 0;
    case 'defendant':
      return inCat(charged);
    case 'pleaded':
      return inCat(tried.filter((c) => c.plea === 'not_guilty'));
    case 'convicted':
      return inCat(convicted);
    case 'owes':
      return s.outstanding > 0;
    case 'juror':
      return s.juryDuty > 0;
    case 'clean':
      return s.convicted === 0;
  }
}

function pickStyle(s: RecordSummary): TitleNote {
  const T = STYLE_TITLES;
  if (s.contempt > 0 || s.appeals >= 2) return T.appealGambler;
  if (s.outstanding >= 2) return T.fugitive;
  if (s.mercyGiven >= 1) return T.mercyGiver;
  if (s.filed >= 4 && s.filed > s.accused) return T.litigious;
  if (s.accused >= 3 && s.acquitted >= s.convicted * 2) return T.teflon;
  if (s.juryDuty >= 4 && s.juryGuilty / s.juryDuty >= 0.75) return T.hangingJuror;
  if (s.juryDuty >= 4 && s.juryGuilty / s.juryDuty <= 0.3) return T.softJuror;
  if (s.served >= 2) return T.doesTheirTime;
  // nothing remarkable yet: say what their docket looks like (the headline already says "clean"/"new")
  if (s.accused + s.filed === 0) return s.juryDuty > 0 ? T.spectator : T.unknown;
  if (s.accused === 0) return T.neverSued;
  if (s.convicted === 0) return s.acquitted > 0 ? T.acquittedOnly : T.awaitingTrial;
  return s.convicted === 1 ? T.firstOffender : T.regular;
}

// ---------------------------------------------------------------------------------------------
// Names in sentences. The player's default name is "You", which conjugates like a pronoun.

const isDefaultYou = (pid: PersonId) => pid === 'you' && nameOf('you') === 'You';

/** "Tom holds a grudge" / "You hold a grudge" / "Sam holds a grudge": `nameVerb(pid, 'holds', 'hold')`. */
export function nameVerb(pid: PersonId, verbS: string, verb: string): string {
  return `${nameOf(pid)} ${isDefaultYou(pid) ? verb : verbS}`;
}

/** A name mid-sentence: "sued you", "a grudge against you" (a chosen name stays as it is). */
export function nameMid(pid: PersonId): string {
  return isDefaultYou(pid) ? 'you' : nameOf(pid);
}

/**
 * Grudge reasons are stored as written at the time ("sent the proof back", "Let You walk on No. 0021."):
 * capitalise, finish the sentence, and lower-case a mid-sentence "You" (it is always the player).
 */
export function tidyReason(t: string): string {
  let r = t.trim();
  if (!r) return r;
  r = r.replace(/([^.!?\s]\s+)You\b/g, '$1you');
  r = r[0].toUpperCase() + r.slice(1);
  return /[.!?…"”')]$/.test(r) ? r : r + '.';
}
