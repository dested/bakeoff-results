import {
  APPEAL_GROUNDS,
  APPEAL_RULINGS,
  COMMENT_CHIPS,
  CRIMES,
  CRIME_BY_ID,
  FRIENDS,
  FRIEND_IDS,
  INCOMING_QUEUE,
  USER_BASE,
  friendIdsExcept,
  personFirst,
  personName,
} from './cast';
import type {
  AppealRecord,
  AppState,
  CaseEvent,
  CasePhase,
  CourtCase,
  CrimeCategory,
  CrimeTemplate,
  DrawPath,
  EvidenceItem,
  FeedItem,
  FriendId,
  Grudge,
  PersonId,
  Plea,
  PleaChoice,
  Sentence,
  SentenceTask,
  Verdict,
  Vote,
  VoteChoice,
} from './types';

export const STATE_VERSION = 1;
export const APPEAL_BASE_CHANCE = 38;

let uidCounter = 0;
export function uid(prefix = 'id'): string {
  uidCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${uidCounter.toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
}

export function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 15;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

function pick<T>(arr: T[], seed: string): T {
  return arr[Math.floor(hash(seed) * arr.length) % arr.length];
}

function asLines(v: string | string[] | undefined): string[] {
  if (v == null) return [];
  return Array.isArray(v) ? v : [v];
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function roundHundred(n: number): number {
  return Math.round(n * 100) / 100;
}

function event(kind: CaseEvent['kind'], at: number, text: string, actorId?: PersonId): CaseEvent {
  return { id: uid('ev'), at, kind, text, actorId };
}

function feedItem(at: number, actorId: PersonId, text: string, caseId?: string, fresh = true): FeedItem {
  return { id: uid('fd'), at, actorId, text, caseId, fresh };
}

// ------------------------------------------------------------------ people helpers

export function caseNoString(n: number): string {
  return String(n).padStart(4, '0');
}

export function caseCaption(c: CourtCase): string {
  return `${personFirst(c.complainantId)} v. ${personFirst(c.accusedId)}`;
}

export function caseTag(c: CourtCase): string {
  return `No. ${c.caseNo}`;
}

export function userSide(c: CourtCase): 'complainant' | 'accused' | 'juror' | 'observer' {
  if (c.complainantId === 'you') return 'complainant';
  if (c.accusedId === 'you') return 'accused';
  if (c.juryIds.includes('you')) return 'juror';
  return 'observer';
}

export function isUserParty(c: CourtCase): boolean {
  return c.complainantId === 'you' || c.accusedId === 'you';
}

export function userVote(c: CourtCase): Vote | undefined {
  return c.votes.find((v) => v.jurorId === 'you');
}

export function activeTasks(sentence?: Sentence): SentenceTask[] {
  if (!sentence) return [];
  return sentence.tasks.filter((t) => !t.struck);
}

export function sentenceProgress(sentence?: Sentence): { done: number; total: number; pending: SentenceTask[] } {
  const tasks = activeTasks(sentence);
  const done = tasks.filter((t) => t.done).length;
  return { done, total: tasks.length, pending: tasks.filter((t) => !t.done) };
}

export function pendingAutoJurors(c: CourtCase): PersonId[] {
  const voted = new Set(c.votes.map((v) => v.jurorId));
  return c.juryIds.filter((id) => id !== 'you' && !voted.has(id));
}

export function caseNeedsYou(c: CourtCase): boolean {
  if (c.phase === 'plea' && c.accusedId === 'you') return true;
  if (c.phase === 'voting' && c.juryIds.includes('you') && !userVote(c)) return true;
  if (c.phase === 'deliberating') return true;
  if (c.phase === 'serving' && c.accusedId === 'you') return true;
  return false;
}

export function caseStatusLabel(c: CourtCase): string {
  switch (c.phase) {
    case 'filed':
      return 'Awaiting plea';
    case 'plea':
      return c.accusedId === 'you' ? 'Your plea is due' : 'Awaiting plea';
    case 'voting':
      if (c.juryIds.includes('you') && !userVote(c)) return 'Your vote is needed';
      return 'Jury voting';
    case 'deliberating':
      return 'Verdict ready';
    case 'serving':
      if (c.accusedId === 'you') {
        const p = sentenceProgress(c.sentence);
        return p.done === 0 ? 'Serve your sentence' : `Serving ${p.done}/${p.total}`;
      }
      {
        const p = sentenceProgress(c.sentence);
        return `Bailiff serving ${p.done}/${p.total}`;
      }
    case 'closed':
      if (c.verdict?.guilty) return 'Sentence served';
      return 'Cleared';
    default:
      return '';
  }
}

export function caseOutcomeLabel(c: CourtCase): string {
  if (c.phase === 'closed') {
    if (c.verdict?.guilty) return 'Guilty';
    if (c.verdict) return 'Not guilty';
    return 'Closed';
  }
  return '';
}

export function sortCases(cases: CourtCase[]): CourtCase[] {
  return [...cases].sort((a, b) => b.createdAt - a.createdAt);
}

export function activeCases(state: AppState): CourtCase[] {
  return sortCases(state.cases.filter((c) => c.phase !== 'closed'));
}

export function closedCases(state: AppState): CourtCase[] {
  return sortCases(state.cases.filter((c) => c.phase === 'closed'));
}

// ------------------------------------------------------------------ grudges

export interface GrudgeTier {
  key: 'cool' | 'warm' | 'hot' | 'hotter' | 'boiling';
  label: string;
}

export function grudgeTier(heat: number): GrudgeTier {
  if (heat < 10) return { key: 'cool', label: 'All good (for now)' };
  if (heat < 25) return { key: 'warm', label: 'Simmering' };
  if (heat < 45) return { key: 'hot', label: 'Keeping score' };
  if (heat < 70) return { key: 'hotter', label: 'Lawyering up' };
  return { key: 'boiling', label: 'Season finale energy' };
}

export function grudgeFor(state: AppState, friendId: FriendId): Grudge {
  return (
    state.grudges[friendId] ?? {
      heat: FRIENDS[friendId].initialGrudge.heat,
      note: FRIENDS[friendId].initialGrudge.note,
      updatedAt: state.seededAt,
    }
  );
}

function bumpGrudge(state: AppState, friendId: FriendId, delta: number, note: string, now: number): AppState {
  const cur = grudgeFor(state, friendId);
  const next: Grudge = {
    heat: clamp(Math.round(cur.heat + delta), 0, 100),
    note,
    updatedAt: now,
  };
  return { ...state, grudges: { ...state.grudges, [friendId]: next } };
}

// ------------------------------------------------------------------ jury + votes + pleas

function pickJury(complainantId: PersonId, accusedId: PersonId, seed: string): PersonId[] {
  const bothFriends = complainantId !== 'you' && accusedId !== 'you';
  if (bothFriends) {
    const pool = friendIdsExcept(complainantId, accusedId, 'bea');
    const sorted = [...pool].sort((a, b) => hash(seed + ':' + a) - hash(seed + ':' + b));
    return ['you', ...sorted.slice(0, 4)];
  }
  const pool = friendIdsExcept(complainantId, accusedId, 'bea');
  const sorted = [...pool].sort((a, b) => hash(seed + ':' + a) - hash(seed + ':' + b));
  return sorted.slice(0, 5);
}

export function voteProbability(c: CourtCase, jurorId: PersonId): number {
  if (jurorId === 'you') return 0.5;
  const f = FRIENDS[jurorId];
  let p =
    0.57 +
    (f.harshness ?? 0) +
    (f.categoryBias[c.category] ?? 0) +
    (f.crimeBias?.[c.crimeId] ?? 0);
  if (c.accusedId === 'you') p += 0.03 + ((f.initialGrudge.heat - 20) / 600);
  if (c.complainantId === 'you') p -= 0.03;
  return clamp(p, 0.22, 0.88);
}

function generateVote(c: CourtCase, jurorId: FriendId, at: number): Vote {
  const f = FRIENDS[jurorId];
  const r = hash(`${c.id}:${jurorId}:vote`);
  const guilty = r < voteProbability(c, jurorId);
  const vote: VoteChoice = guilty ? 'guilty' : 'not_guilty';
  const special = asLines(f.specialVotes?.[c.crimeId]?.[vote]);
  const pool = special.length ? special : f.voteLines[vote];
  const comment = pick(pool, `${c.id}:${jurorId}:comment:${vote}`);
  return { jurorId, vote, comment, at };
}

function generatePlea(c: CourtCase, at: number): Plea {
  if (c.accusedId === 'you') {
    return { choice: 'not_guilty', statement: 'I plead the fifth fry.', at };
  }
  const f = FRIENDS[c.accusedId];
  let p =
    0.34 +
    (f.harshness ?? 0) * 0.7 +
    (f.categoryBias[c.category] ?? 0) * 0.7 +
    (f.crimeBias?.[c.crimeId] ?? 0) * 0.7;
  p = clamp(p, 0.12, 0.75);
  const r = hash(`${c.id}:plea:${c.accusedId}`);
  const choice: PleaChoice = r < p ? 'guilty' : r < p + 0.17 ? 'no_contest' : 'not_guilty';
  const special = asLines(f.specialPleas?.[c.crimeId]?.[choice]);
  const pool = special.length ? special : f.pleas[choice];
  const statement = pick(pool, `${c.id}:plea-line:${choice}`);
  return { choice, statement, at };
}

export function pleaLabel(choice: PleaChoice): string {
  if (choice === 'guilty') return 'Guilty';
  if (choice === 'not_guilty') return 'Not guilty';
  return 'No contest';
}

export function voteLabel(vote: VoteChoice): string {
  return vote === 'guilty' ? 'Guilty' : 'Not guilty';
}

// ------------------------------------------------------------------ case building

interface BuildCaseInput {
  id?: string;
  caseNo: number;
  crimeId: string;
  complainantId: PersonId;
  accusedId: PersonId;
  origin: CourtCase['origin'];
  phase: CasePhase;
  createdAt: number;
  facts?: string;
  evidenceLine?: string;
  evidence?: EvidenceItem[];
  events?: CaseEvent[];
  juryIds?: PersonId[];
}

export function buildCase(input: BuildCaseInput): CourtCase {
  const crime = CRIME_BY_ID[input.crimeId];
  const caseNo = caseNoString(input.caseNo);
  const id = input.id ?? `case-${caseNo}`;
  const evidence: EvidenceItem[] = input.evidence
    ? [...input.evidence]
    : input.evidenceLine
      ? [
          {
            id: uid('evd'),
            kind: 'sentence',
            text: input.evidenceLine,
            addedAt: input.createdAt,
          },
        ]
      : [];
  const baseEvents: CaseEvent[] = input.events ?? [
    {
      id: uid('ev'),
      at: input.createdAt,
      kind: 'filed',
      text: `${personName(input.complainantId)} filed ${crime.charge} against ${personName(input.accusedId)}.`,
      actorId: input.complainantId,
    },
  ];
  return {
    id,
    caseNo,
    crimeId: crime.id,
    charge: crime.charge,
    facts: input.facts?.trim() || crime.facts,
    category: crime.category,
    icon: crime.icon,
    complainantId: input.complainantId,
    accusedId: input.accusedId,
    juryIds: input.juryIds ?? pickJury(input.complainantId, input.accusedId, caseNo),
    evidence,
    phase: input.phase,
    votes: [],
    createdAt: input.createdAt,
    origin: input.origin,
    events: baseEvents,
  };
}

function seedVote(c: CourtCase, jurorId: PersonId, vote: VoteChoice, comment: string, at: number): void {
  c.votes.push({ jurorId, vote, comment, at });
}

function withSentenceTasks(c: CourtCase): Sentence {
  const crime = CRIME_BY_ID[c.crimeId];
  return {
    title: crime.sentenceTitle,
    intro: crime.sentenceIntro,
    tasks: crime.tasks.map((text, i) => ({ id: `${c.id}-t${i}`, text, done: false })),
    createdAt: Date.now(),
  };
}

// ------------------------------------------------------------------ seed

export function seedState(now = Date.now()): AppState {
  const grudges = {} as Record<FriendId, Grudge>;
  FRIEND_IDS.forEach((id) => {
    const f = FRIENDS[id];
    grudges[id] = { heat: f.initialGrudge.heat, note: f.initialGrudge.note, updatedAt: now };
  });

  // --- 0414: You v. Marcus — Charger Hostage (serving, 1/3 done)
  const c14 = buildCase({
    caseNo: 414,
    crimeId: 'charger',
    complainantId: 'you',
    accusedId: 'marcus',
    origin: 'seed',
    phase: 'serving',
    createdAt: now - 2 * 3600 * 1000,
  });
  c14.plea = {
    choice: 'guilty',
    statement: pick(asLines(FRIENDS.marcus.specialPleas?.charger?.guilty).length ? asLines(FRIENDS.marcus.specialPleas?.charger?.guilty) : FRIENDS.marcus.pleas.guilty, 'seed-414-plea'),
    at: now - 2 * 3600 * 1000 + 40000,
  };
  const jury14 = c14.juryIds.filter((id): id is FriendId => id !== 'you');
  const votes14: Array<[VoteChoice, string]> = [
    ['guilty', 'The charger has a name. Kevin has been held against his will. Guilty.'],
    ['guilty', 'I have seen the charger in your kitchen, Marcus. With my own eyes.'],
    ['guilty', 'The evidence is evidence-ing. Guilty.'],
    ['not_guilty', "Maybe Kevin likes it there. I'm just saying there are two sides."],
    ['guilty', 'Return what is not yours. Guilty.'],
  ];
  jury14.forEach((j, i) => {
    seedVote(c14, j, votes14[i % votes14.length][0], votes14[i % votes14.length][1], now - 2 * 3600 * 1000 + 60000 + i * 45000);
  });
  c14.votingStartedAt = now - 2 * 3600 * 1000 + 42000;
  c14.verdict = { guilty: true, yes: 4, no: 1, at: now - 90 * 60 * 1000 };
  const sentence14 = withSentenceTasks(c14);
  sentence14.createdAt = now - 85 * 60 * 1000;
  sentence14.tasks[0].done = true;
  sentence14.tasks[0].doneAt = now - 9000;
  sentence14.tasks[0].note = pick(FRIENDS.marcus.serviceNotes, 'seed-414-serve');
  c14.sentence = sentence14;
  c14.events = [
    { id: 'ev-414-1', at: c14.createdAt, kind: 'filed', actorId: 'you', text: 'You filed Charger Hostage against Marcus Bell.' },
    { id: 'ev-414-2', at: c14.plea.at, kind: 'plea', actorId: 'marcus', text: `Marcus pleaded GUILTY: "${c14.plea.statement}"` },
    { id: 'ev-414-3', at: c14.verdict.at, kind: 'verdict', text: 'The jury found Marcus GUILTY of Charger Hostage, 4–1.' },
    { id: 'ev-414-4', at: sentence14.tasks[0].doneAt!, kind: 'bailiff', actorId: 'bea', text: `Bailiff Bea escorted Marcus through: "${sentence14.tasks[0].text}".` },
  ];

  // --- 0415: Maya v. Priya — The 'On My Way' Lie (voting, you on jury, 1 seeded vote)
  const c15 = buildCase({
    caseNo: 415,
    crimeId: 'myway',
    complainantId: 'maya',
    accusedId: 'priya',
    origin: 'seed',
    phase: 'voting',
    createdAt: now - 50 * 60 * 1000,
    juryIds: ['you', 'danny', 'marcus', 'theo', 'sofia'],
  });
  c15.plea = {
    choice: 'not_guilty',
    statement: pick(asLines(FRIENDS.priya.specialPleas?.myway?.not_guilty).length ? asLines(FRIENDS.priya.specialPleas?.myway?.not_guilty) : FRIENDS.priya.pleas.not_guilty, 'seed-415-plea'),
    at: now - 40 * 60 * 1000,
  };
  c15.votingStartedAt = now - 38 * 60 * 1000;
  const dannyPool = asLines(FRIENDS.danny.specialVotes?.myway?.guilty);
  const dannyLine = pick(dannyPool.length ? dannyPool : FRIENDS.danny.voteLines.guilty, 'seed-415-danny');
  seedVote(c15, 'danny', 'guilty', dannyLine, now - 40000);
  c15.events = [
    { id: 'ev-415-1', at: c15.createdAt, kind: 'filed', actorId: 'maya', text: 'Maya Chen filed The \'On My Way\' Lie against Priya Nair.' },
    { id: 'ev-415-2', at: c15.plea.at, kind: 'plea', actorId: 'priya', text: `Priya pleaded NOT GUILTY: "${c15.plea.statement}"` },
  ];

  // --- 0416: Sofia v. You — Theft of Aux (plea due)
  const q = INCOMING_QUEUE[0];
  const crime16 = CRIME_BY_ID[q.crimeId];
  const c16 = buildCase({
    caseNo: 416,
    crimeId: q.crimeId,
    complainantId: q.complainantId,
    accusedId: 'you',
    origin: 'incoming',
    phase: 'plea',
    createdAt: now - 22 * 60 * 1000,
    facts: q.facts,
    evidenceLine: q.evidenceLine,
    events: [
      { id: 'ev-416-1', at: now - 22 * 60 * 1000, kind: 'filed', actorId: q.complainantId, text: `${personName(q.complainantId)} filed ${crime16.charge} against you.` },
      { id: 'ev-416-2', at: now - 22 * 60 * 1000 + 2000, kind: 'incoming', actorId: 'you', text: 'You have been summoned. Enter a plea to continue.' },
    ],
  });

  // nudge 0414's bailiff clock so the first auto-serve lands ~7s after load
  c14.nudgeAt = undefined;

  const feed: FeedItem[] = [
    { id: 'fd-1', at: now - 4000, actorId: 'sofia', text: 'Sofia filed Theft of Aux against you. You have been summoned.', caseId: c16.id, fresh: true },
    { id: 'fd-2', at: now - 9000, actorId: 'marcus', text: `Marcus served: "${sentence14.tasks[0].text}".`, caseId: c14.id, fresh: true },
    { id: 'fd-3', at: now - 30000, actorId: 'danny', text: 'Danny voted GUILTY in Maya v. Priya. He looked conflicted about it.', caseId: c15.id, fresh: true },
    { id: 'fd-4', at: now - 6 * 60 * 1000, actorId: 'bea', text: 'Bailiff Bea: "The docket is open. Please form an orderly queue of grievances."', fresh: false },
    { id: 'fd-5', at: now - 9 * 60 * 1000, actorId: 'you', text: 'You won Charger Hostage v. Marcus. The people are calling it "the Kevin verdict".', caseId: c14.id, fresh: false },
    { id: 'fd-6', at: now - 50 * 60 * 1000, actorId: 'maya', text: 'Maya filed The \'On My Way\' Lie against Priya. The calendar has been entered into evidence.', caseId: c15.id, fresh: false },
  ];

  return {
    version: STATE_VERSION,
    cases: [c16, c15, c14],
    grudges,
    feed,
    nextCaseNo: 417,
    incomingIndex: 1,
    incomingReadyAt: undefined,
    sound: true,
    seededAt: now,
  };
}

// ------------------------------------------------------------------ state helpers

function replaceCase(state: AppState, next: CourtCase): AppState {
  const i = state.cases.findIndex((c) => c.id === next.id);
  if (i < 0) return state;
  const cases = [...state.cases];
  cases[i] = next;
  return { ...state, cases };
}

function getCase(state: AppState, caseId: string): CourtCase | undefined {
  return state.cases.find((c) => c.id === caseId);
}

function addFeed(state: AppState, item: FeedItem): AppState {
  return { ...state, feed: [item, ...state.feed].slice(0, 60) };
}

function scheduleIncoming(state: AppState, now: number, scale: number, film: boolean): AppState {
  if (film) return state;
  if (state.incomingReadyAt != null) return state;
  if (state.incomingIndex >= INCOMING_QUEUE.length) return state;
  return { ...state, incomingReadyAt: now + 3200 * scale };
}

// ------------------------------------------------------------------ verdict

export function computeVerdict(c: CourtCase, at: number): Verdict {
  const yes = c.votes.filter((v) => v.vote === 'guilty').length;
  const no = c.votes.filter((v) => v.vote === 'not_guilty').length;
  return { guilty: yes > no, yes, no, at };
}

export function applyVerdict(
  state: AppState,
  caseId: string,
  now: number,
  opts: { film?: boolean; scale?: number } = {}
): AppState {
  const scale = opts.scale ?? 1;
  const film = !!opts.film;
  const c = getCase(state, caseId);
  if (!c || c.phase !== 'deliberating') return state;
  const v = computeVerdict(c, now);
  let s = state;
  if (v.guilty) {
    const sentence: Sentence = {
      title: CRIME_BY_ID[c.crimeId].sentenceTitle,
      intro: CRIME_BY_ID[c.crimeId].sentenceIntro,
      tasks: CRIME_BY_ID[c.crimeId].tasks.map((text, i) => ({ id: `${c.id}-t${i}`, text, done: false })),
      createdAt: now,
    };
    const nc: CourtCase = {
      ...c,
      phase: 'serving',
      verdict: v,
      sentence,
      events: [
        ...c.events,
        event('verdict', now, `The jury finds ${personName(c.accusedId)} GUILTY of ${c.charge}, ${v.yes}–${v.no}.`),
      ],
    };
    s = replaceCase(s, nc);
    s = addFeed(
      s,
      feedItem(now, c.accusedId, `GUILTY: ${personName(c.accusedId)} is sentenced in the ${c.charge} case (${v.yes}–${v.no}).`, c.id)
    );
    if (c.accusedId === 'you') {
      s = bumpGrudge(s, c.complainantId as FriendId, 6, `You were found guilty of ${c.charge}. They're keeping the receipt.`, now);
    } else if (c.complainantId === 'you') {
      s = bumpGrudge(s, c.accusedId, 2, `You took them to court over ${c.charge}. They'll remember the verdict.`, now);
    }
  } else {
    const nc: CourtCase = {
      ...c,
      phase: 'closed',
      closedAt: now,
      verdict: v,
      events: [
        ...c.events,
        event('verdict', now, `The jury finds ${personName(c.accusedId)} NOT GUILTY of ${c.charge}, ${v.yes}–${v.no}.`),
        event('closed', now, `${personName(c.accusedId)} walks free. ${personName(c.complainantId)} is requesting a moment.`),
      ],
    };
    s = replaceCase(s, nc);
    s = addFeed(
      s,
      feedItem(now, c.accusedId, `NOT GUILTY: ${personName(c.accusedId)} walks free in the ${c.charge} case (${v.yes}–${v.no}).`, c.id)
    );
    if (c.complainantId === 'you') {
      s = bumpGrudge(s, c.accusedId as FriendId, 8, `You accused them of ${c.charge} and the jury let them walk. Awkward.`, now);
    } else if (c.accusedId === 'you') {
      s = bumpGrudge(s, c.complainantId as FriendId, 4, `You were cleared of ${c.charge}. They're not thrilled about it.`, now);
    }
    s = scheduleIncoming(s, now, scale, film);
  }
  return s;
}

// ------------------------------------------------------------------ closing + serving

function finalizeIfDone(
  state: AppState,
  caseId: string,
  now: number,
  opts: { film?: boolean; scale?: number } = {}
): AppState {
  const scale = opts.scale ?? 1;
  const film = !!opts.film;
  const c = getCase(state, caseId);
  if (!c || c.phase !== 'serving' || !c.sentence) return state;
  const active = activeTasks(c.sentence);
  if (active.some((t) => !t.done)) return state;
  const nc: CourtCase = {
    ...c,
    phase: 'closed',
    closedAt: now,
    sentence: { ...c.sentence, servedAt: now },
    events: [
      ...c.events,
      event('closed', now, `${personName(c.accusedId)} has completed the sentence in ${c.charge}. Debt paid.`),
    ],
  };
  let s = replaceCase(state, nc);
  const first = personFirst(c.accusedId);
  s = addFeed(
    s,
    feedItem(now, c.accusedId, `Sentence complete: ${first} paid their debt to ${personFirst(c.complainantId)} in the ${c.charge} case.`, c.id)
  );
  if (c.accusedId === 'you') {
    s = bumpGrudge(s, c.complainantId as FriendId, -5, `You served your sentence for ${c.charge}. They're cooling off.`, now);
  } else if (c.complainantId === 'you') {
    s = bumpGrudge(s, c.accusedId, -6, `They served their sentence for ${c.charge}. You two are square. Kind of.`, now);
  }
  s = scheduleIncoming(s, now, scale, film);
  return s;
}

function serveNextFriendTask(
  state: AppState,
  caseId: string,
  now: number,
  opts: { film?: boolean; scale?: number } = {}
): AppState {
  const c = getCase(state, caseId);
  if (!c || c.phase !== 'serving' || !c.sentence || c.accusedId === 'you') return state;
  const task = activeTasks(c.sentence).find((t) => !t.done);
  if (!task) return finalizeIfDone(state, caseId, now, opts);
  const friend = FRIENDS[c.accusedId];
  const servedCount = activeTasks(c.sentence).filter((t) => t.done).length;
  const note = pick(friend.serviceNotes, `${c.id}:${task.id}:note`);
  const tasks = c.sentence.tasks.map((t) =>
    t.id === task.id ? { ...t, done: true, doneAt: now, note } : t
  );
  const nc: CourtCase = {
    ...c,
    sentence: { ...c.sentence, tasks },
    events: [
      ...c.events,
      event(
        'bailiff',
        now,
        `Bailiff Bea escorted ${personFirst(c.accusedId)} through: "${task.text}".`,
        'bea'
      ),
    ],
  };
  let s = replaceCase(state, nc);
  s = addFeed(
    s,
    feedItem(
      now,
      c.accusedId,
      `${personFirst(c.accusedId)} served: "${task.text}". ${note}`,
      c.id
    )
  );
  s = finalizeIfDone(s, caseId, now, opts);
  return s;
}

// ------------------------------------------------------------------ tick

export function tick(
  state: AppState,
  now: number,
  opts: { film?: boolean; scale?: number } = {}
): AppState {
  const scale = opts.scale ?? 1;
  const film = !!opts.film;
  let s = state;
  const ids = s.cases.map((c) => c.id);

  for (const id of ids) {
    const c = getCase(s, id);
    if (!c) continue;

    if (c.phase === 'filed' && c.origin === 'user') {
      if (now - c.createdAt >= 1100 * scale) {
        const plea = generatePlea(c, now);
        const nc: CourtCase = {
          ...c,
          plea,
          phase: 'voting',
          votingStartedAt: now,
          events: [
            ...c.events,
            event('plea', now, `${personName(c.accusedId)} entered a plea of ${pleaLabel(plea.choice).toUpperCase()}: "${plea.statement}"`, c.accusedId),
          ],
        };
        s = replaceCase(s, nc);
        s = addFeed(
          s,
          feedItem(now, c.accusedId, `${personFirst(c.accusedId)} pleaded ${pleaLabel(plea.choice).toUpperCase()} to ${c.charge}: "${plea.statement}"`, c.id)
        );
      }
      continue;
    }

    if (c.phase === 'voting') {
      const voted = new Set(c.votes.map((v) => v.jurorId));
      const next = c.juryIds.find((j) => j !== 'you' && !voted.has(j));
      if (!next) continue;
      const lastAt = c.votes.length
        ? Math.max(...c.votes.map((v) => v.at), c.votingStartedAt ?? 0)
        : (c.votingStartedAt ?? c.createdAt);
      const delay = (c.votes.length === 0 ? 650 : 1150) * scale;
      if (now - lastAt >= delay) {
        const vote = generateVote(c, next as FriendId, now);
        const votes = [...c.votes, vote];
        const allIn = c.juryIds.every((j) => votes.some((v) => v.jurorId === j));
        const nc: CourtCase = {
          ...c,
          votes,
          ...(allIn
            ? {
                phase: 'deliberating' as CasePhase,
                events: [...c.events, event('vote', now, 'The jury has finished voting and is deliberating.')],
              }
            : {}),
        };
        s = replaceCase(s, nc);
      }
      continue;
    }

    if (c.phase === 'serving' && c.sentence) {
      if (c.accusedId !== 'you') {
        const lastTouch = Math.max(
          c.sentence.createdAt,
          ...c.sentence.tasks.map((t) => t.doneAt ?? 0),
          ...c.events.filter((e) => e.kind === 'bailiff' || e.kind === 'verdict').map((e) => e.at)
        );
        if (now - lastTouch >= 16000 * scale) {
          s = serveNextFriendTask(s, id, now, opts);
        }
      } else {
        const lastTouch = Math.max(
          c.sentence.createdAt,
          ...c.sentence.tasks.map((t) => t.doneAt ?? 0),
          ...c.events.filter((e) => e.kind === 'serve' || e.kind === 'appeal').map((e) => e.at),
          c.nudgeAt ?? 0
        );
        if (now - lastTouch >= 28000 * scale && now - (c.nudgeAt ?? 0) >= 28000 * scale) {
          const f = FRIENDS.bea;
          const line = pick(f.bailiffLines, `${c.id}:nudge:${c.events.length}`).replace('{name}', 'You');
          const nc: CourtCase = {
            ...c,
            nudgeAt: now,
            events: [...c.events, event('bailiff', now, line, 'bea')],
          };
          s = replaceCase(s, nc);
          s = addFeed(s, feedItem(now, 'bea', line, c.id));
        }
      }
    }
  }

  // incoming queue
  if (!film && s.incomingReadyAt != null && now >= s.incomingReadyAt) {
    if (s.incomingIndex < INCOMING_QUEUE.length) {
      const q = INCOMING_QUEUE[s.incomingIndex];
      const crime = CRIME_BY_ID[q.crimeId];
      const caseNo = s.nextCaseNo;
      const nc = buildCase({
        caseNo,
        crimeId: q.crimeId,
        complainantId: q.complainantId,
        accusedId: 'you',
        origin: 'incoming',
        phase: 'plea',
        createdAt: now,
        facts: q.facts,
        evidenceLine: q.evidenceLine,
        events: [
          { id: uid('ev'), at: now, kind: 'filed', actorId: q.complainantId, text: `${personName(q.complainantId)} filed ${crime.charge} against you.` },
          { id: uid('ev'), at: now, kind: 'incoming', actorId: 'you', text: 'You have been summoned. Enter a plea to continue.' },
        ],
      });
      s = {
        ...s,
        cases: [nc, ...s.cases],
        nextCaseNo: caseNo + 1,
        incomingIndex: s.incomingIndex + 1,
        incomingReadyAt: undefined,
      };
      s = bumpGrudge(s, q.complainantId, 2, `They finally filed ${crime.charge}. You're on the docket.`, now);
      s = addFeed(
        s,
        feedItem(now, q.complainantId, `NEW CASE: ${personFirst(q.complainantId)} v. You — ${crime.charge}. You've been summoned.`, nc.id)
      );
    } else {
      s = { ...s, incomingReadyAt: undefined };
    }
  }

  return s;
}

// ------------------------------------------------------------------ user actions

export interface FileCaseInput {
  crimeId: string;
  accusedId: FriendId;
  facts: string;
  evidence: EvidenceItem[];
}

export function applyFileCase(
  state: AppState,
  input: FileCaseInput,
  now: number
): { state: AppState; caseId: string } {
  const crime = CRIME_BY_ID[input.crimeId];
  const caseNo = state.nextCaseNo;
  const c = buildCase({
    caseNo,
    crimeId: input.crimeId,
    complainantId: 'you',
    accusedId: input.accusedId,
    origin: 'user',
    phase: 'filed',
    createdAt: now,
    facts: input.facts,
    evidence: input.evidence,
  });
  let s: AppState = {
    ...state,
    cases: [c, ...state.cases],
    nextCaseNo: caseNo + 1,
  };
  s = bumpGrudge(s, input.accusedId, 5, `You filed ${crime.charge} against them. Bold move.`, now);
  s = addFeed(
    s,
    feedItem(now, 'you', `You filed ${crime.charge} against ${personFirst(input.accusedId)}. Case No. ${caseNoString(caseNo)}.`, c.id)
  );
  return { state: s, caseId: c.id };
}

export function applyEnterPlea(
  state: AppState,
  caseId: string,
  choice: PleaChoice,
  statement: string,
  now: number
): AppState {
  const c = getCase(state, caseId);
  if (!c || c.phase !== 'plea' || c.accusedId !== 'you') return state;
  const text = statement.trim() || defaultPleaStatement(choice);
  const plea: Plea = { choice, statement: text, at: now };
  const nc: CourtCase = {
    ...c,
    plea,
    phase: 'voting',
    votingStartedAt: now,
    events: [
      ...c.events,
      event('plea', now, `You entered a plea of ${pleaLabel(choice).toUpperCase()}: "${text}"`, 'you'),
    ],
  };
  let s = replaceCase(state, nc);
  s = addFeed(
    s,
    feedItem(now, 'you', `You pleaded ${pleaLabel(choice).toUpperCase()} in ${caseCaption(c)}: "${text}"`, c.id)
  );
  const complainant = c.complainantId;
  if (complainant !== 'you') {
    if (choice === 'guilty') {
      s = bumpGrudge(s, complainant, -2, `You owned up to ${c.charge}. They noticed.`, now);
    } else if (choice === 'not_guilty') {
      s = bumpGrudge(s, complainant, 4, `You made them take ${c.charge} to trial.`, now);
    } else {
      s = bumpGrudge(s, complainant, 1, `You 'no contested' ${c.charge}. They're not sure how to feel.`, now);
    }
  }
  return s;
}

export function defaultPleaStatement(choice: PleaChoice): string {
  if (choice === 'guilty') return 'Fine. I did it. I am sorry, and I will be less like this.';
  if (choice === 'not_guilty') return 'I was framed. I plead the fifth fry.';
  return 'No contest. I did it, but I am not saying it out loud.';
}

export function applyCastVote(
  state: AppState,
  caseId: string,
  choice: VoteChoice,
  comment: string,
  now: number
): AppState {
  const c = getCase(state, caseId);
  if (!c || c.phase !== 'voting' || !c.juryIds.includes('you') || userVote(c)) return state;
  const text = comment.trim() || (choice === 'guilty' ? 'Guilty. Obviously.' : 'Not guilty. I have reasonable doubt.');
  const myVote: Vote = { jurorId: 'you', vote: choice, comment: text, at: now };
  const votes: Vote[] = [...c.votes, myVote];
  // Once the user has voted, the rest of the jury hands down their votes.
  c.juryIds.forEach((jid, i) => {
    if (jid === 'you') return;
    if (votes.some((v) => v.jurorId === jid)) return;
    votes.push(generateVote(c, jid, now + i));
  });
  const nc: CourtCase = {
    ...c,
    votes,
    phase: 'deliberating',
    events: [...c.events, event('vote', now, 'The jury has finished voting and is deliberating.')],
  };
  let s = replaceCase(state, nc);
  s = addFeed(
    s,
    feedItem(now, 'you', `You voted ${voteLabel(choice).toUpperCase()} in ${caseCaption(c)}: "${text}"`, c.id)
  );
  return s;
}

export function applyServeTask(
  state: AppState,
  caseId: string,
  taskId: string,
  now: number,
  note?: string
): AppState {
  const c = getCase(state, caseId);
  if (!c || c.phase !== 'serving' || !c.sentence || c.accusedId !== 'you') return state;
  const task = c.sentence.tasks.find((t) => t.id === taskId);
  if (!task || task.struck || task.done) return state;
  const tasks = c.sentence.tasks.map((t) =>
    t.id === taskId
      ? { ...t, done: true, doneAt: now, note: note?.trim() || 'Served. The court believes you. Mostly.' }
      : t
  );
  const nc: CourtCase = {
    ...c,
    sentence: { ...c.sentence, tasks },
    events: [...c.events, event('serve', now, `You served: "${task.text}".`, 'you')],
  };
  let s = replaceCase(state, nc);
  const doneNow = activeTasks(c.sentence).filter((t) => t.done).length + 1;
  s = addFeed(
    s,
    feedItem(now, 'you', `You served task ${Math.min(doneNow, activeTasks(c.sentence).length)}/${activeTasks(c.sentence).length} in ${caseCaption(c)}: "${task.text}".`, c.id)
  );
  s = finalizeIfDone(s, caseId, now, {});
  return s;
}

export function applyNudgeServe(
  state: AppState,
  caseId: string,
  now: number,
  opts: { film?: boolean; scale?: number } = {}
): AppState {
  return serveNextFriendTask(state, caseId, now, opts);
}

export function applyAppeal(
  state: AppState,
  caseId: string,
  groundId: string,
  statement: string,
  now: number,
  opts: { film?: boolean; scale?: number } = {}
): { state: AppState; appeal: AppealRecord | null } {
  const c = getCase(state, caseId);
  if (!c || c.phase !== 'serving' || !c.sentence || c.accusedId !== 'you' || c.appeal) {
    return { state, appeal: null };
  }
  const ground = APPEAL_GROUNDS.find((g) => g.id === groundId) ?? APPEAL_GROUNDS[0];
  const chance = hash(`${c.id}:${ground.id}:appeal`);
  const allowed = chance * 100 < APPEAL_BASE_CHANCE;
  const ruling = allowed
    ? pick(APPEAL_RULINGS.allowed, `${c.id}:${ground.id}:ruling`)
    : pick(APPEAL_RULINGS.backfired, `${c.id}:${ground.id}:ruling`);
  let tasks = c.sentence.tasks.map((t) => ({ ...t }));
  let nextSentence: Sentence = { ...c.sentence };
  if (allowed) {
    const target =
      tasks.find((t) => !t.done && !t.struck && !t.appealTax) ??
      tasks.find((t) => !t.struck && !t.appealTax) ??
      tasks.find((t) => !t.struck);
    if (target) {
      tasks = tasks.map((t) => (t.id === target.id ? { ...t, struck: true } : t));
    }
    nextSentence = { ...nextSentence, tasks, reduced: true };
  } else {
    const extra = (ruling as { extra?: string }).extra;
    const text = extra ?? "Write 100 lines: 'I will not waste the Right Honourable Judge Pigeon's time.'";
    const taxTask: SentenceTask = {
      id: `${c.id}-tax-${tasks.length}`,
      text,
      done: false,
      appealTax: true,
    };
    tasks = [...tasks, taxTask];
    nextSentence = { ...nextSentence, tasks, appealTax: true };
  }
  const appeal: AppealRecord = {
    ground: ground.label,
    statement: statement.trim(),
    allowed,
    ruling: ruling.ruling,
    effect: ruling.effect,
    at: now,
  };
  const nc: CourtCase = {
    ...c,
    appeal,
    sentence: nextSentence,
    events: [
      ...c.events,
      event(
        'appeal',
        now,
        `You appealed on the grounds that ${ground.label.toLowerCase().replace(/\.$/, '')}. Judge Pigeon ruled: ${allowed ? 'APPEAL ALLOWED' : 'APPEAL DISMISSED'}. ${ruling.ruling}`,
        'you'
      ),
    ],
  };
  let s = replaceCase(state, nc);
  s = addFeed(
    s,
    feedItem(now, 'bea', `Judge Pigeon ${allowed ? 'ALLOWED' : 'DISMISSED'} your appeal in ${caseCaption(c)}. ${ruling.effect}`, c.id)
  );
  if (c.complainantId !== 'you') {
    s = bumpGrudge(
      s,
      c.complainantId as FriendId,
      allowed ? -2 : 3,
      allowed
        ? `The judge cut you a break on ${c.charge}. They're pretending not to mind.`
        : `You appealed your ${c.charge} sentence and wasted everyone's afternoon.`,
      now
    );
  }
  s = finalizeIfDone(s, caseId, now, opts);
  return { state: s, appeal };
}

export function markFeedSeen(state: AppState): AppState {
  if (!state.feed.some((f) => f.fresh)) return state;
  return { ...state, feed: state.feed.map((f) => (f.fresh ? { ...f, fresh: false } : f)) };
}

export function unreadFeedCount(state: AppState): number {
  return state.feed.filter((f) => f.fresh).length;
}

// ------------------------------------------------------------------ records

export interface RecordEntry {
  id: string;
  charge: string;
  icon: CourtCase['icon'];
  category: CrimeCategory;
  verdict: 'guilty' | 'cleared' | 'pending';
  sentence?: string;
  note?: string;
  served?: boolean;
  date: string;
  caseId?: string;
  phase?: CasePhase;
  statusLabel?: string;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatShortDate(ts: number): string {
  const d = new Date(ts);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

export function formatRelative(ts: number, now = Date.now()): string {
  const diff = Math.max(0, now - ts);
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d === 1) return 'yesterday';
  if (d < 14) return `${d}d ago`;
  return formatShortDate(ts);
}

export function recordsFor(state: AppState, personId: PersonId): RecordEntry[] {
  const seedRecords = personId === 'you' ? USER_BASE.records : FRIENDS[personId].records;
  const fromCases: RecordEntry[] = sortCases(state.cases)
    .filter((c) => c.complainantId === personId || c.accusedId === personId)
    .map((c) => {
      let verdict: RecordEntry['verdict'] = 'pending';
      if (c.verdict) verdict = c.verdict.guilty ? 'guilty' : 'cleared';
      else if (c.phase === 'closed') verdict = 'cleared';
      const isAccused = c.accusedId === personId;
      const other = isAccused ? c.complainantId : c.accusedId;
      let sentence: string | undefined;
      let note: string | undefined;
      if (c.phase === 'closed') {
        if (verdict === 'guilty' && c.sentence) {
          sentence = `Sentenced to: ${c.sentence.title}. ${activeTasks(c.sentence).length} task${activeTasks(c.sentence).length === 1 ? '' : 's'}, completed.`;
        } else if (verdict === 'guilty' && !c.sentence) {
          sentence = `Sentenced in ${c.charge}.`;
        } else if (c.verdict) {
          note = c.verdict.guilty ? undefined : `Cleared of ${c.charge}.`;
        }
      } else if (c.verdict?.guilty) {
        sentence = `Sentenced to: ${c.sentence?.title ?? CRIME_BY_ID[c.crimeId].sentenceTitle}. Still serving.`;
      } else {
        note = `${isAccused ? 'Accused' : 'Complainant'} in ${caseCaption(c)} · ${caseStatusLabel(c)}`;
      }
      return {
        id: `case-${c.id}`,
        charge: c.charge,
        icon: c.icon,
        category: c.category,
        verdict,
        sentence,
        note,
        served: c.phase === 'closed' ? !!c.sentence?.servedAt || verdict === 'cleared' : false,
        date: c.phase === 'closed' && c.closedAt ? formatShortDate(c.closedAt) : formatShortDate(c.createdAt),
        caseId: c.id,
        phase: c.phase,
        statusLabel: caseStatusLabel(c),
      };
    });
  return [...fromCases, ...seedRecords.map((r) => ({ ...r, verdict: r.verdict as 'guilty' | 'cleared' }))];
}

export function caseRecordStatus(c: CourtCase): 'guilty' | 'cleared' | 'pending' {
  if (c.verdict) return c.verdict.guilty ? 'guilty' : 'cleared';
  if (c.phase === 'closed') return 'cleared';
  return 'pending';
}

export function randomDoodleSeed(crime: CrimeTemplate): DrawPath[] {
  const r = hash(crime.id + ':doodle');
  const paths: DrawPath[] = [];
  const pts = 10;
  for (let i = 0; i < pts; i++) {
    const angle = r * 6.28 + (i / pts) * 6.28;
    const x = 50 + Math.cos(angle) * (22 + ((i * 13) % 10));
    const y = 50 + Math.sin(angle) * (18 + ((i * 7) % 12));
    paths.push({ d: `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`, color: '#1C1712', width: 4 });
  }
  return paths;
}

export function crimeSuggestions(category?: CrimeCategory): CrimeTemplate[] {
  return category ? CRIMES.filter((c) => c.category === category) : CRIMES;
}
