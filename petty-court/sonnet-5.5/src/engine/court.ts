import { CONTENT } from '@/content';
import { fill } from '@/content/fill';
import type { SentenceT } from '@/content/types';
import { CAST, ORDER } from '@/data/cast';
import type { AppealRec, CaseRec, PressResult, SentenceRec, State, Vote } from '@/store/model';
import type { Category, FriendId, Mood, PersonId, Plea, VoteKind } from '@/types';
import { FRIEND_IDS } from '@/types';
import { Rng, clamp } from './rng';
import { VOTE_MOODS, affinity, nameOf, unresolvedGrudges } from './world';

/* ───────────── jury ───────────── */

/** Which ballot does a written line announce? null = could be either. */
export function lineVote(line: string): VoteKind | null {
  const l = line.toLowerCase();
  if (/\bnot guilty\b/.test(l)) return 'not_guilty';
  if (/\bguilty\b/.test(l)) return 'guilty';
  return null;
}

export function jurorsFor(c: Pick<CaseRec, 'plaintiff' | 'defendant' | 'role'>): PersonId[] {
  const js: PersonId[] = ORDER.filter((f) => f !== c.plaintiff && f !== c.defendant);
  if (c.role === 'juror') js.unshift('you');
  return js;
}

export function evidenceBonus(c: CaseRec): number {
  let b = 0;
  for (const e of c.evidence) {
    if (e.kind === 'photo') b += 0.1;
    else if (e.kind === 'sketch') b += 0.06;
    else if (e.kind === 'exhibit') b += 0.03;
    else if (e.kind === 'text' && (e.text?.length ?? 0) > 40) b += 0.02;
  }
  return Math.min(b, 0.16);
}

export interface JuryResult {
  votes: Vote[];
  verdict: { guilty: boolean; g: number; n: number };
}

export function computeVotes(s: State, c: CaseRec, rng: Rng): JuryResult {
  const jurors = jurorsFor(c);
  const P = nameOf(s, c.plaintiff);
  const D = nameOf(s, c.defendant);
  const vars = { P, D, thing: c.thing };
  let base = 0.545 + evidenceBonus(c);
  if (c.plea === 'no_contest') base += 0.2;
  if (c.press?.outcome === 'crack') base += 0.18;
  if (c.press?.outcome === 'zinger') base -= 0.14;
  const used = new Set<string>();
  const votes: Vote[] = [];
  let gSoFar = 0;
  let nSoFar = 0;

  for (const j of jurors) {
    if (j === 'you') {
      const v = c.youVote ?? 'guilty';
      votes.push({ juror: 'you', vote: v, comment: c.youComment || '', mood: v === 'guilty' ? 'smug' : 'proud', tag: 'you' });
      if (v === 'guilty') gSoFar++;
      else nSoFar++;
      continue;
    }
    const f = CAST[j as FriendId];
    let p: number;
    if (c.plea === 'guilty') {
      p = 0.95;
    } else {
      p = base;
      p += 0.22 * (affinity(s, j, c.plaintiff) - affinity(s, j, c.defendant));
      if (f.peeves.includes(c.category)) p += 0.09;
      if (f.proneTo.includes(c.category)) p -= 0.12;
      p -= 0.34 * (f.traits.mercy - 0.5);
      if (c.defendant === 'you') p += Math.min(0.1, 0.05 * unresolvedGrudges(s, j as FriendId).length) - 0.04;
      if (c.plaintiff === 'you') p -= Math.min(0.14, 0.07 * unresolvedGrudges(s, j as FriendId).length);
      p += (rng.next() - 0.5) * 0.32 * (0.45 + f.traits.chaos);
      const seen = gSoFar + nSoFar;
      if (seen > 0) p += f.conformity * 0.24 * ((gSoFar - nSoFar) / seen);
    }
    p = clamp(p, 0.05, 0.95);
    const vote: VoteKind = rng.chance(p) ? 'guilty' : 'not_guilty';
    if (vote === 'guilty') gSoFar++;
    else nSoFar++;

    // comment (lines are matched to the vote they announce, so a "Guilty. ..." line never rides a not-guilty ballot)
    const L = CONTENT.JURORS[j as FriendId];
    let comment = '';
    let tag: Vote['tag'] = 'plain';
    const grudges = c.defendant === 'you' ? unresolvedGrudges(s, j as FriendId) : [];
    const fitting = (lines: string[]) =>
      lines.filter((l) => {
        const lv = lineVote(l);
        return lv === null || lv === vote;
      });
    const fits = (lines: string[]) => {
      const ok = fitting(lines);
      return ok.length ? ok : lines;
    };
    if (c.role === 'juror' && c.youVote && rng.chance(0.22)) {
      comment = fill(rng.pickFresh(L.youVoted, used), { ...vars, vote: c.youVote === 'guilty' ? 'guilty' : 'not guilty' });
      tag = 'you';
    } else if (vote === 'guilty' && grudges.length && fitting(L.grudge).length && rng.chance(0.6)) {
      comment = fill(rng.pickFresh(fits(L.grudge), used), { ...vars, grudge: rng.pick(grudges).text });
      tag = 'grudge';
    } else if (f.proneTo.includes(c.category) && fitting(L.conflict).length && rng.chance(0.5)) {
      comment = fill(rng.pickFresh(fits(L.conflict), used), vars);
      tag = 'conflict';
    } else {
      comment = fill(rng.pickFresh(fits(L[vote]), used), vars);
    }
    const mood: Mood = rng.pick(VOTE_MOODS[j as FriendId][vote]);
    votes.push({ juror: j, vote, comment, mood, tag });
  }
  const g = votes.filter((v) => v.vote === 'guilty').length;
  const n = votes.length;
  return { votes, verdict: { guilty: g * 2 > n, g, n } };
}

/** Order in which ballots are flipped: thin margins clinch on the very last card. */
export function revealOrder(votes: Vote[], rng: Rng): number[] {
  const idx = votes.map((_, i) => i);
  const g = votes.filter((v) => v.vote === 'guilty').length;
  const n = votes.length;
  const winner: VoteKind = g * 2 > n ? 'guilty' : 'not_guilty';
  const wCount = winner === 'guilty' ? g : n - g;
  const margin = wCount - (n - wCount);
  if (margin > 3) return rng.shuffle(idx);
  // keep the lead flipping back and forth, clinch on the last card
  const win = rng.shuffle(idx.filter((i) => votes[i].vote === winner));
  const lose = rng.shuffle(idx.filter((i) => votes[i].vote !== winner));
  const out: number[] = [];
  // alternate loser/winner; last card is a winner
  while (win.length || lose.length) {
    if (lose.length && (out.length % 2 === 0 || !win.length)) out.push(lose.shift()!);
    else if (win.length) out.push(win.shift()!);
    else out.push(lose.shift()!);
  }
  // ensure last is a winning vote
  const lastWin = out.map((i, k) => [i, k] as const).filter(([i]) => votes[i].vote === winner).pop();
  if (lastWin && lastWin[1] !== out.length - 1) {
    const [i] = out.splice(lastWin[1], 1);
    out.push(i);
  }
  return out;
}

export function duringReaction(s: State, c: CaseRec, rng: Rng, avoid?: PersonId[]): { who: FriendId; text: string; mood: Mood } {
  const pool = ORDER.filter((f) => f !== c.plaintiff && f !== c.defendant && !(avoid ?? []).includes(f));
  const who = rng.pick(pool.length ? pool : ORDER);
  const lines = CONTENT.JURORS[who].during;
  const text = rng.chance(0.85) ? rng.pick(lines) : rng.pick(CONTENT.REACTION_GENERIC);
  const mood = rng.pick<Mood>(['shock', 'sus', 'laugh', 'smug', 'sweat', 'neutral']);
  return { who, text, mood };
}

/* ───────────── pleas, defenses, press ───────────── */

export function npcPlea(s: State, c: CaseRec, rng: Rng): { plea: Plea; line: string } {
  const D = c.defendant as FriendId;
  const f = CAST[D];
  const hasPhoto = c.evidence.some((e) => e.kind === 'photo');
  const pGuilty = 0.07 + 0.22 * (1 - f.traits.chaos) + (hasPhoto ? 0.12 : 0) + (f.traits.mercy > 0.8 ? 0.06 : 0);
  const pNoContest = 0.12;
  const r = rng.next();
  const vars = { P: nameOf(s, c.plaintiff), D: nameOf(s, D), thing: c.thing };
  if (r < pGuilty) return { plea: 'guilty', line: fill(rng.pick(CONTENT.PLEA_GUILTY[D]), vars) };
  if (r < pGuilty + pNoContest) return { plea: 'no_contest', line: fill(rng.pick(CONTENT.PLEA_NO_CONTEST[D]), vars) };
  const flavor = CONTENT.DEFENSE_FLAVOR[D];
  const body = fill(rng.pick(CONTENT.DEFENSE_NOT_GUILTY[c.category]), vars);
  const pre = rng.chance(0.55) ? fill(rng.pick(flavor.pre), vars) + ' ' : '';
  const post = rng.chance(0.5) ? ' ' + fill(rng.pick(flavor.post), vars) : '';
  return { plea: 'not_guilty', line: (pre + body + post).trim() };
}

export function rollPress(s: State, c: CaseRec, promptId: PressResult['prompt'], rng: Rng): PressResult {
  const prompt = CONTENT.PRESS_PROMPTS.find((p) => p.id === promptId) ?? CONTENT.PRESS_PROMPTS[0];
  const hasPhoto = c.evidence.some((e) => e.kind === 'photo');
  const odds = {
    objection: { crack: 0.34, double: 0.4, zinger: 0.26 },
    really: { crack: 0.46, double: 0.34, zinger: 0.2 },
    record: { crack: 0.3, double: 0.42, zinger: 0.28 },
  }[promptId];
  const crack = odds.crack + (hasPhoto ? 0.1 : 0);
  const r = rng.next();
  const outcome: PressResult['outcome'] = r < crack ? 'crack' : r < crack + odds.double ? 'double' : 'zinger';
  const bank = outcome === 'crack' ? CONTENT.PRESS_CRACK : outcome === 'double' ? CONTENT.PRESS_DOUBLE : CONTENT.PRESS_ZINGER;
  const reply = fill(rng.pick(bank[c.category]), { P: nameOf(s, c.plaintiff), D: nameOf(s, c.defendant), thing: c.thing });
  return { prompt: promptId, promptLabel: prompt.label, outcome, reply };
}

/* ───────────── sentences ───────────── */

const EFFORT_MS = { tiny: 3 * 3600e3, small: 12 * 3600e3, medium: 36 * 3600e3 } as const;

export function makeSentence(
  s: State,
  c: CaseRec,
  owner: PersonId,
  about: PersonId,
  t: SentenceT,
  kind: SentenceRec['kind'],
  idSuffix: string,
  now: number,
): SentenceRec {
  const vars = { P: nameOf(s, about), D: nameOf(s, owner), thing: c.thing };
  return {
    id: `${c.id}-${idSuffix}`,
    caseId: c.id,
    owner,
    about,
    text: fill(t.text, vars),
    short: fill(t.short, vars),
    effort: t.effort,
    kind,
    createdAt: now,
    due: now + EFFORT_MS[t.effort],
    status: 'pending',
    nags: 0,
  };
}

export function pickSentenceT(c: { category: Category }, rng: Rng, margin: number, exclude?: string): SentenceT {
  const own = CONTENT.SENTENCES[c.category];
  const useOwn = rng.chance(0.78) && own.length > 0;
  let pool = useOwn ? own : CONTENT.SENTENCES_ANY;
  // thin margin → gentler sentence
  if (margin <= 3) {
    const soft = pool.filter((p) => p.effort !== 'medium');
    if (soft.length) pool = soft;
  }
  const filtered = exclude ? pool.filter((p) => p.text !== exclude) : pool;
  return rng.pick(filtered.length ? filtered : pool);
}

export function pickMitigation(s: State, who: PersonId, rng: Rng): string {
  if (who === 'you') return rng.chance(0.75) ? rng.pick(CONTENT.MITIGATION_YOU) : rng.pick(CONTENT.MITIGATION_GENERIC);
  return rng.chance(0.7) ? rng.pick(CONTENT.MITIGATION[who as FriendId]) : rng.pick(CONTENT.MITIGATION_GENERIC);
}

/* ───────────── appeals ───────────── */

export const APPEAL_STYLES: { id: AppealRec['style']; label: string; sub: string; risk: number; reward: number }[] = [
  { id: 'polite', label: 'Polite', sub: 'Hat in hand. Small odds, small risk.', risk: 0.3, reward: 0.4 },
  { id: 'technical', label: 'Technical', sub: 'Cite something. Anything.', risk: 0.6, reward: 0.6 },
  { id: 'theatrical', label: 'Theatrical', sub: 'Gasps. Pauses. Big swings.', risk: 0.9, reward: 0.85 },
];

export function appealOdds(
  s: State,
  c: CaseRec,
  style: AppealRec['style'],
  custom: boolean,
): { overturned: number; reduced: number; upheld: number; backfire: number } {
  const base = {
    polite: { overturned: 0.17, reduced: 0.33, upheld: 0.4, backfire: 0.1 },
    technical: { overturned: 0.25, reduced: 0.15, upheld: 0.3, backfire: 0.3 },
    theatrical: { overturned: 0.34, reduced: 0.1, upheld: 0.15, backfire: 0.41 },
  }[style];
  // mood of the room
  const owner = c.defendant;
  let mood = 0;
  for (const f of ORDER) {
    if (f === c.plaintiff || f === owner) continue;
    mood += affinity(s, f, owner);
  }
  mood = mood / 8;
  const narrow = c.verdict && Math.abs(c.verdict.g - (c.verdict.n - c.verdict.g)) <= 2 ? 0.07 : 0;
  const shift = clamp(mood * 0.12 + narrow + (custom ? 0.03 : 0), -0.08, 0.16);
  const o = { ...base };
  o.overturned += shift * 0.6;
  o.reduced += shift * 0.2;
  o.backfire -= shift * 0.5;
  o.upheld -= shift * 0.3;
  const tot = o.overturned + o.reduced + o.upheld + o.backfire;
  return { overturned: o.overturned / tot, reduced: o.reduced / tot, upheld: o.upheld / tot, backfire: o.backfire / tot };
}

export function rollAppeal(
  s: State,
  c: CaseRec,
  style: AppealRec['style'],
  ground: string,
  custom: boolean,
  rng: Rng,
  now: number,
): AppealRec {
  const o = appealOdds(s, c, style, custom);
  const r = rng.next();
  const outcome: AppealRec['outcome'] =
    r < o.overturned ? 'overturned' : r < o.overturned + o.reduced ? 'reduced' : r < o.overturned + o.reduced + o.upheld ? 'upheld' : 'backfire';
  const vars = { P: nameOf(s, c.plaintiff), D: nameOf(s, c.defendant), thing: c.thing };
  const J = CONTENT.JUDGE;
  const pickLine = (arr: string[]) => fill(rng.pick(arr), vars);
  if (outcome === 'backfire') {
    const b = rng.pick(CONTENT.BACKFIRES);
    return { ground, style, outcome, backfireKind: b.kind, headline: b.headline, text: fill(b.text, vars) + ' ' + pickLine(J.appealBackfire), at: now };
  }
  const bank = outcome === 'overturned' ? J.appealOverturned : outcome === 'reduced' ? J.appealReduced : J.appealUpheld;
  return { ground, style, outcome, text: pickLine(bank), at: now };
}

export function backfireSentence(kind: NonNullable<AppealRec['backfireKind']>, rng: Rng, c: CaseRec, original?: SentenceRec): SentenceT | null {
  const specific = CONTENT.BACKFIRES.filter((b) => b.kind === kind && b.sentence);
  if (kind === 'crossclaim') return null;
  if (kind === 'doubled' && original) return { text: original.text, short: original.short + ' (again)', effort: original.effort };
  if (specific.length && rng.chance(0.6)) return rng.pick(specific).sentence!;
  return rng.pick(CONTENT.SENTENCES_CONTEMPT);
}

export { FRIEND_IDS };
