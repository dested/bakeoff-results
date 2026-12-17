// The court: filing, juries, verdicts, sentences, appeals, grudges and the friends' own lives.
import { CRIMES, CRIME_BY_ID } from '@/data/crimes';
import { pettyCheck } from '@/data/filter';
import { EXCUSES, FILINGS_AGAINST_YOU, HISTORY, JUDGE, JURY, PLEAS, REACTIONS } from '@/data/lines';
import { DEFENDABLE, NPCS, PEOPLE, STARTING_GRUDGES } from '@/data/people';
import { APPEAL_EXTRAS, SENTENCES } from '@/data/sentences';
import { chance, hashStr, mulberry32, pick, range, shuffle, type Rng } from './rng';
import { caseNo, fill, nameOf } from './text';
import type {
  Case,
  ChatMsg,
  Crime,
  CrimeCategory,
  Evidence,
  Grudge,
  NpcId,
  PersonId,
  PhotoName,
  Plea,
  SentenceDef,
  Vote,
} from './types';

export interface YouLookState {
  skin: number;
  hair: number;
  hairColor: number;
  extra: number;
}

export interface WorldState {
  /** the last lines the jury said, so nobody repeats themselves for a while */
  recentLines?: string[];
  v: number;
  createdAt: number;
  seed: number;
  nextNo: number;
  cases: Case[];
  grudges: Grudge[];
  youName: string;
  youLook: YouLookState;
  muted: boolean;
  /** last time the app was open, so time passes while it's closed */
  lastSeen?: number;
  /** when a friend next files against the player */
  nextSummonsAt: number;
  /** when the friends next sue each other */
  nextNpcCaseAt: number;
  summonsIdx: number;
  filedFirst: boolean;
}

export interface Pace {
  /** multiplies all trial timings (1 = normal, <1 faster) */
  trial: number;
  /** ms after a verdict before an NPC convict submits proof */
  serveDelay: [number, number];
  /** ms between friends filing against the player */
  summonsEvery: [number, number];
  /** ms between friend vs friend cases */
  npcCaseEvery: [number, number];
  appealMs: number;
  /** how often a plaintiff chases an unserved sentence */
  nagEvery: number;
  /** how long the jury waits for the player's vote */
  juryWait: number;
}

export const NORMAL_PACE: Pace = {
  trial: 1,
  serveDelay: [40_000, 120_000],
  summonsEvery: [150_000, 420_000],
  npcCaseEvery: [90_000, 240_000],
  appealMs: 9_000,
  nagEvery: 240_000,
  juryWait: 600_000,
};

export const FILM_PACE: Pace = {
  trial: 0.74,
  serveDelay: [8_000, 8_000],
  summonsEvery: [9e12, 9e12],
  npcCaseEvery: [9e12, 9e12],
  appealMs: 5_000,
  nagEvery: 9e12,
  juryWait: 600_000,
};

let pace: Pace = NORMAL_PACE;
export function setPace(p: Pace) {
  pace = p;
}

const DAY = 86_400_000;

/** How the friends chase an unserved sentence. */
const NAGS: Record<string, string[]> = {
  default: ['Just checking in on {thing}. The court is also checking in.', 'Tick tock.', 'The sentence is not going to serve itself.'],
  dev: ['no rush. but also rush.', "bro I'm literally waiting. and I'm never early. think about that."],
  marisol: ['babe. the sentence.', "I'm not mad. I'm hungry. Serve it."],
  tom: ['hey no pressure at all :) (some pressure)', 'just a gentle reminder from your friend tom about the sentence'],
  priya: ['For the record: the sentence remains unserved.', 'Per the ruling, proof is outstanding. I have noted this.'],
  jules: ['SERVE IT', 'THE PEOPLE ARE WAITING', 'tick tock tick tock tick tock'],
  nana: ['no pressure sweetie 🥺 but the court is waiting', 'whenever you are ready 🥺 (soon)'],
  kenji: ['so', 'still waiting lowkey'],
  bea: ['Screenshot taken. Sentence still outstanding.', 'Day one of waiting. I am keeping a log.'],
};

export function crimeOf(c: Case): Crime {
  return CRIME_BY_ID[c.crimeId] ?? CRIMES[0];
}

export function chargeTitle(c: Case): string {
  return c.customCharge ? c.customCharge : crimeOf(c).title;
}

// ---------------------------------------------------------------------------------------------
// Grudges

export function grudge(w: WorldState, from: PersonId, to: PersonId): number {
  const g = w.grudges.find((x) => x.from === from && x.to === to);
  return g ? g.level : 0;
}

export function bumpGrudge(w: WorldState, from: PersonId, to: PersonId, delta: number, reason: string, now: number) {
  if (from === to || from === 'biscuit') return;
  let g = w.grudges.find((x) => x.from === from && x.to === to);
  if (!g) {
    if (delta <= 0) return;
    g = { from, to, level: 0, reason, since: now };
    w.grudges.push(g);
  }
  g.level = Math.max(0, Math.min(10, g.level + delta));
  if (delta > 0) {
    g.reason = reason;
    g.since = now;
  }
  if (g.level <= 0.05) w.grudges = w.grudges.filter((x) => x !== g);
}

/** Grudges expire: one level a week, a little at a time. */
function decayGrudges(w: WorldState, dtMs: number) {
  const dec = (dtMs / (7 * DAY)) * 1;
  if (!(dec > 0)) return;
  for (const g of w.grudges) g.level = Math.max(0, g.level - dec);
  w.grudges = w.grudges.filter((g) => g.level > 0.05);
}

// ---------------------------------------------------------------------------------------------
// World creation

export function createWorld(now: number, seed = Math.floor(Math.random() * 1e9)): WorldState {
  const w: WorldState = {
    v: 3,
    createdAt: now,
    seed,
    nextNo: 1,
    cases: [],
    grudges: [],
    youName: 'You',
    youLook: { skin: 1, hair: 1, hairColor: 0, extra: 0 },
    muted: false,
    nextSummonsAt: Number.MAX_SAFE_INTEGER, // set once the player has filed their first case
    nextNpcCaseAt: now + (pace === FILM_PACE ? 9e12 : 60_000),
    summonsIdx: 0,
    filedFirst: false,
  };
  for (const g of STARTING_GRUDGES) w.grudges.push({ ...g, since: now - 30 * DAY });
  seedHistory(w, now);
  return w;
}

function seedHistory(w: WorldState, now: number) {
  const rng = mulberry32(w.seed ^ 0x51ed);
  const n = HISTORY.length;
  HISTORY.forEach((h, i) => {
    const crime = CRIME_BY_ID[h.crimeId] ?? CRIMES[0];
    const filedAt = now - (n - i) * 2.6 * DAY - range(rng, 0, DAY);
    const jurors = pickJury(rng, h.pla, h.def);
    const votes: Partial<Record<PersonId, Vote>> = {};
    let guiltyCount = 0;
    jurors.forEach((j, k) => {
      // make the tally agree with the recorded verdict
      const lean = h.verdict === 'guilty' ? k < Math.ceil(jurors.length / 2) + (rng() < 0.5 ? 1 : 0) : k < Math.floor(jurors.length / 2) - (rng() < 0.5 ? 1 : 0);
      votes[j] = lean ? 'guilty' : 'not_guilty';
      if (lean) guiltyCount++;
    });
    const sdef = h.sentenceId ? SENTENCES.find((s) => s.id === h.sentenceId) : undefined;
    const sentence = h.verdict === 'guilty' ? sdef ?? pickSentence(rng, crime.category) : undefined;
    const c: Case = {
      id: 'h' + (i + 1),
      no: w.nextNo++,
      plaintiff: h.pla,
      defendant: h.def,
      crimeId: crime.id,
      evidence: { kind: 'line', text: h.line },
      filedAt,
      jurors,
      plea: 'not_guilty',
      pleaAt: 0,
      messages: [],
      votes,
      votesDoneAt: 0,
      status: h.verdict === 'guilty' ? 'served' : 'acquitted',
      verdict: h.verdict,
      verdictSeen: true,
      verdictAt: filedAt + 3600_000,
      historic: true,
      nickname: h.nickname,
      sentence: sentence
        ? {
            defId: sentence.id,
            text: fill(sentence.text, { pla: h.pla, def: h.def, thing: crime.thing }),
            short: sentence.short,
            proof: sentence.proof,
            dueAt: filedAt + sentence.hours * 3600_000,
            servedAt: filedAt + 5 * 3600_000,
          }
        : undefined,
    };
    void guiltyCount;
    w.cases.push(c);
  });
}

// ---------------------------------------------------------------------------------------------
// Rules (what keeps it kind)

export type FileRefusal =
  | { ok: false; code: 'biscuit' | 'cooling' | 'double' | 'personal' | 'serious' | 'language' | 'self'; message: string };

export function canFile(w: WorldState, pla: PersonId, def: PersonId, texts: string[], now: number): { ok: true } | FileRefusal {
  if (def === pla) return { ok: false, code: 'self', message: 'You cannot sue yourself. We checked. Twice.' };
  if (def === 'biscuit') return { ok: false, code: 'biscuit', message: fill(pickLine(JUDGE.refusedBiscuit, now), {}) };
  for (const t of texts) {
    const r = pettyCheck(t);
    if (!r.ok) {
      return { ok: false, code: r.reason, message: fill(pickLine(JUDGE.refusedNotPetty, now + t.length), { def }) };
    }
  }
  const open = w.cases.find(
    (c) => c.plaintiff === pla && c.defendant === def && ['awaiting_plea', 'in_session', 'verdict_ready', 'appealing'].includes(c.status),
  );
  if (open)
    return {
      ok: false,
      code: 'double',
      message: `${nameOf(def)} is already on trial for ${chargeTitle(open)}. One grudge at a time.`,
    };
  if (convictionsThisWeek(w, def, now) >= 3)
    return { ok: false, code: 'cooling', message: fill(pickLine(JUDGE.coolingOff, now), { def }) };
  return { ok: true };
}

/** Midnight on the most recent Monday: the court's week. */
export function weekStart(now: number): number {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  const dow = (d.getDay() + 6) % 7; // Monday = 0
  return d.getTime() - dow * DAY;
}

export function convictionsThisWeek(w: WorldState, pid: PersonId, now: number): number {
  const from = weekStart(now);
  return w.cases.filter(
    (c) => c.defendant === pid && c.verdict === 'guilty' && c.verdictSeen && !c.historic && (c.verdictAt ?? 0) >= from && c.status !== 'dismissed',
  ).length;
}

function pickLine(bank: string[], salt: number): string {
  if (!bank || bank.length === 0) return '';
  return bank[Math.abs(Math.floor(salt)) % bank.length];
}

// ---------------------------------------------------------------------------------------------
// Filing

export interface FileInput {
  plaintiff: PersonId;
  defendant: PersonId;
  crimeId: string;
  customCharge?: string;
  evidence: Evidence;
  /** friend-vs-friend cases seat the player on the jury */
  withYouOnJury?: boolean;
}

function pickJury(rng: Rng, pla: PersonId, def: PersonId, size = 5): PersonId[] {
  const pool = NPCS.filter((p) => p !== pla && p !== def) as PersonId[];
  let j = shuffle(rng, pool).slice(0, size);
  // the dog makes it onto most juries
  if (!j.includes('biscuit') && pool.includes('biscuit') && rng() < 0.55) j = [...j.slice(0, size - 1), 'biscuit'];
  return j;
}

export function fileCase(w: WorldState, input: FileInput, now: number, seedSalt = 0): Case {
  const timeSalt = pace === FILM_PACE ? 0 : now % 1e7;
  const rng = mulberry32(w.seed ^ hashStr(input.plaintiff + input.defendant + input.crimeId) ^ timeSalt ^ seedSalt);
  const c: Case = {
    id: 'c' + w.nextNo + '-' + Math.floor(rng() * 1e6).toString(36),
    no: w.nextNo++,
    plaintiff: input.plaintiff,
    defendant: input.defendant,
    crimeId: input.crimeId,
    customCharge: input.customCharge,
    evidence: input.evidence,
    filedAt: now,
    jurors: input.withYouOnJury ? [...pickJury(rng, input.plaintiff, input.defendant, 4), 'you'] : pickJury(rng, input.plaintiff, input.defendant),
    messages: [],
    votes: {},
    status: input.defendant === 'you' ? 'awaiting_plea' : 'in_session',
  };
  c.messages.push({
    id: 'm0',
    from: 'judge',
    kind: 'system',
    at: 0,
    text: fill(pickLine(input.defendant === 'you' ? JUDGE.summons : JUDGE.filed, rng() * 1000), {
      pla: input.plaintiff,
      def: input.defendant,
      crime: chargeTitle(c),
    }),
  });
  // the friends remember, and the court notes it
  const motive = input.plaintiff !== 'you' ? w.grudges.find((g) => g.from === input.plaintiff && g.to === input.defendant && g.level >= 1.5 && g.reason) : undefined;
  const motiveText = motive ? `Motive on file. ${nameOf(input.plaintiff)} has not forgotten: “${motive.reason}”` : '';
  // the court mentions a grudge once; after that everyone knows
  if (motive && !w.cases.some((x) => x.plaintiff === input.plaintiff && x.defendant === input.defendant && x.messages.some((m) => m.id === 'motive' && m.text === motiveText))) {
    c.messages.push({ id: 'motive', from: 'court', kind: 'system', at: 400, text: motiveText });
  }
  bumpGrudge(w, input.defendant, input.plaintiff, 1, `${caseNo(c.no)}: sued over ${crimeOf(c).thing}.`, now);
  if (input.defendant !== 'you') {
    const plea = npcPlea(w, c, rng);
    scriptPlea(c, plea, npcPleaText(c, plea, rng), 1800 * pace.trial);
    scriptJury(w, c, rng, 1800 * pace.trial + 1500 * pace.trial);
  }
  w.cases.unshift(c);
  if (input.plaintiff === 'you' && !w.filedFirst) {
    w.filedFirst = true;
    // the friends notice the new litigant. Someone files back soon.
    w.nextSummonsAt = now + Math.max(70_000, pace.summonsEvery[0] * 0.5);
  }
  return c;
}

function npcPlea(w: WorldState, c: Case, rng: Rng): Plea {
  const d = c.defendant as NpcId;
  const p = PEOPLE[d];
  // the signature crime is the one they're least likely to admit
  const sig = p.signature.includes(crimeOf(c).category);
  const r = rng();
  if (r < (sig ? 0.08 : 0.2)) return 'guilty';
  if (r < (sig ? 0.14 : 0.3)) return 'no_contest';
  void w;
  return 'not_guilty';
}

function npcPleaText(c: Case, plea: Plea, rng: Rng): string {
  const d = c.defendant as Exclude<NpcId, 'biscuit'>;
  const crime = crimeOf(c);
  const ctx = { pla: c.plaintiff, def: c.defendant, thing: crime.thing, crime: chargeTitle(c) };
  if (plea === 'not_guilty') {
    const ex = EXCUSES[d]?.[crime.category];
    if (ex && ex.length && rng() < 0.75) return fill(pick(rng, ex), ctx);
  }
  const bank = PLEAS[d]?.[plea] ?? ['No comment.'];
  return fill(pick(rng, bank), ctx);
}

function scriptPlea(c: Case, plea: Plea, text: string, at: number) {
  c.plea = plea;
  c.pleaAt = at;
  c.messages.push({ id: 'plea', from: c.defendant, kind: 'plea', at, text, mood: plea === 'guilty' ? 'sad' : plea === 'no_contest' ? 'neutral' : 'smug' });
  const judgeBank = plea === 'guilty' ? JUDGE.pleaGuilty : plea === 'no_contest' ? JUDGE.noContest : JUDGE.pleaNotGuilty;
  c.messages.push({
    id: 'plea-j',
    from: 'judge',
    kind: 'system',
    at: at + 900 * pace.trial,
    text: fill(pickLine(judgeBank, at + c.no), { def: c.defendant, pla: c.plaintiff }),
  });
}

/** The player's plea when summoned. */
export function playerPlea(w: WorldState, caseId: string, plea: Plea, text: string, now: number) {
  const c = w.cases.find((x) => x.id === caseId);
  if (!c || c.status !== 'awaiting_plea') return;
  const at = now - c.filedAt;
  scriptPlea(c, plea, text, at);
  c.status = 'in_session';
  const rng = mulberry32(w.seed ^ hashStr(c.id + plea));
  scriptJury(w, c, rng, at + 1600 * pace.trial);
}

function evidenceWeight(e: Evidence): number {
  switch (e.kind) {
    case 'photo':
    case 'locker':
      return 0.12;
    case 'drawing':
      return 0.1;
    default:
      return e.text && e.text.length > 30 ? 0.06 : 0.03;
  }
}

/** The group names its convictions. "The Charger Incident", "The Fries Incident, Part II"… */
function nicknameFor(w: WorldState, c: Case): string | undefined {
  if (c.crimeId === 'custom') return undefined;
  const thing = crimeOf(c).thing.replace(/^the /, '').replace(/"/g, '');
  const SMALL = new Set(['on', 'the', 'of', 'a', 'an', 'in', 'to', 'at', 'for', 'and', 'from', 'with']);
  const cap = thing
    .split(' ')
    .map((word, i) => (i > 0 && SMALL.has(word) ? word : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(' ');
  const same = w.cases.filter((x) => x !== c && x.nickname && x.nickname.includes(` ${cap} `)).length;
  const nth = ['', 'Second ', 'Third ', 'Fourth ', 'Fifth ', 'Sixth ', 'Seventh ', 'Latest '][Math.min(same, 7)];
  return `The ${nth}${cap} Incident`;
}

/** Jules only has one volume. */
/**
 * Pick a line nobody has said lately. The first pick uses the case's own random stream exactly as before (so votes
 * and timings never shift); only a repeat is re-rolled, on a side stream.
 */
function freshLine(w: WorldState, rng: () => number, list: string[]): string {
  const first = pick(rng, list);
  const recent = (w.recentLines ??= []);
  let out = first;
  if (recent.includes(first) && list.length > 1) {
    const r2 = mulberry32(hashStr(first) ^ recent.length);
    for (let i = 0; i < 8; i++) {
      const c = pick(r2, list);
      if (!recent.includes(c)) {
        out = c;
        break;
      }
    }
  }
  recent.push(out);
  if (recent.length > 120) recent.splice(0, recent.length - 120);
  return out;
}

function shout(j: PersonId, text: string): string {
  return j === 'jules' ? text.toUpperCase() : text;
}

/** How the jury refers to an old case in conversation. */
function caseRef(c: Case): string {
  return c.nickname ? c.nickname.replace(/^The (Second|Third|Fourth|Fifth|Sixth|Seventh|Latest )?/, (_, n?: string) => 'the ' + (n ? n.toLowerCase() : '')) : caseNo(c.no);
}

function priorsIn(w: WorldState, pid: PersonId, cat: CrimeCategory, before: number): Case[] {
  return w.cases.filter(
    (c) => c.defendant === pid && c.verdict === 'guilty' && crimeOf(c).category === cat && c.filedAt < before && c.status !== 'dismissed',
  );
}

function jurorVote(w: WorldState, c: Case, j: PersonId, rng: Rng): { vote: Vote; reason: 'grudge' | 'memory' | 'plain' | 'soft' } {
  const p = PEOPLE[j];
  const crime = crimeOf(c);
  let pr = p.harshness;
  const gDef = grudge(w, j, c.defendant);
  const gPla = grudge(w, j, c.plaintiff);
  pr += gDef * 0.07 - gPla * 0.05;
  pr += evidenceWeight(c.evidence);
  if (c.plea === 'guilty') pr += 0.35;
  if (c.plea === 'no_contest') pr += 0.12;
  const priors = priorsIn(w, c.defendant, crime.category, c.filedAt);
  pr += Math.min(0.2, priors.length * 0.07);
  // hypocrisy: it's hard to convict someone for your own signature crime
  if (p.signature.includes(crime.category)) pr -= 0.18;
  // mercy: if the defendant has had a rough week, the softer jurors go easy
  if (convictionsThisWeek(w, c.defendant, c.filedAt) >= 2) pr -= 0.15;
  if (j === 'jules') pr = Math.max(pr, 0.9);
  if (j === 'biscuit') pr = 0.5 + evidenceWeight(c.evidence);
  pr = Math.max(0.04, Math.min(0.96, pr));
  const vote: Vote = rng() < pr ? 'guilty' : 'not_guilty';
  let reason: 'grudge' | 'memory' | 'plain' | 'soft' = 'plain';
  if (vote === 'guilty' && gDef >= 2.5 && rng() < 0.65) reason = 'grudge';
  else if (vote === 'guilty' && priors.length > 0 && rng() < 0.6) reason = 'memory';
  return { vote, reason };
}

function scriptJury(w: WorldState, c: Case, rng: Rng, start: number) {
  const crime = crimeOf(c);
  const T = pace.trial;
  let t = start;
  const order = shuffle(rng, c.jurors);
  // force the chaos agent to go early; they always do
  const ji = order.indexOf('jules');
  if (ji > 0) {
    order.splice(ji, 1);
    order.unshift('jules');
  }
  let mid = 0;
  const priorsAll = priorsIn(w, c.defendant, crime.category, c.filedAt);
  order.forEach((j, idx) => {
    const bank = JURY[j as NpcId];
    if (!bank) return;
    // you can only agree with someone who has already spoken
    const spoke = order.slice(0, idx);
    const noJur = (ls: string[]) => {
      if (spoke.length) return ls;
      const ok = ls.filter((l) => !l.includes('{jur}'));
      return ok.length ? ok : ls;
    };
    const ctxBase = {
      def: c.defendant,
      pla: c.plaintiff,
      thing: crime.thing,
      crime: chargeTitle(c),
      jur: spoke.length ? spoke[spoke.length - 1] : c.plaintiff,
      case: priorsAll.length ? caseRef(priorsAll.reduce((a, b) => (b.filedAt > a.filedAt ? b : a))) : undefined,
    };
    // banter before voting, sometimes
    if (rng() < 0.38 && bank.banter.length) {
      const banterLine = freshLine(w, rng, noJur(bank.banter));
      const anyJ = pick(rng, order.filter((o) => o !== j));
      c.messages.push({ id: 'b' + mid++, from: j, kind: 'comment', at: t, text: shout(j, fill(banterLine, { ...ctxBase, jur: spoke.includes(anyJ) ? anyJ : ctxBase.jur })) });
      t += range(rng, 700, 1100) * T;
    }
    const { vote, reason } = jurorVote(w, c, j, rng);
    let lines = vote === 'guilty' ? bank.guilty : bank.not_guilty;
    if (reason === 'grudge' && bank.grudge.length) lines = bank.grudge;
    if (reason === 'memory' && bank.memory.length && ctxBase.case) lines = bank.memory;
    c.messages.push({
      id: 'v' + mid++,
      from: j,
      kind: 'vote',
      vote,
      at: t,
      text: shout(j, fill(freshLine(w, rng, noJur(lines)), ctxBase)),
      mood: vote === 'guilty' ? (reason === 'grudge' ? 'angry' : 'smug') : 'happy',
    });
    c.votes[j] = vote;
    t += range(rng, 1250, 1750) * T;
  });
  // ensure it isn't a tie
  const g = Object.values(c.votes).filter((v) => v === 'guilty').length;
  const n = Object.values(c.votes).length;
  if (g * 2 === n) {
    // Biscuit (or the last juror) breaks ties
    const last = order[order.length - 1];
    c.votes[last] = c.votes[last] === 'guilty' ? 'not_guilty' : 'guilty';
    const msg = [...c.messages].reverse().find((m) => m.from === last && m.kind === 'vote');
    if (msg) {
      msg.vote = c.votes[last];
      const b = JURY[last as NpcId];
      msg.text = fill(pick(rng, msg.vote === 'guilty' ? b.guilty : b.not_guilty), { def: c.defendant, pla: c.plaintiff, thing: crime.thing, crime: chargeTitle(c) });
    }
  }
  if (c.jurors.includes('you') && !c.votes.you) {
    // the jury waits for the player (up to a point)
    c.votesDoneAt = undefined;
    c.npcVotesDoneAt = t;
    c.messages.push({ id: 'wait-you', from: 'court', kind: 'system', at: t, text: 'The jury is waiting on one vote. Yours.' });
    return;
  }
  c.votesDoneAt = t;
  c.messages.push({ id: 'done', from: 'court', kind: 'system', at: t, text: 'The jury has reached a verdict.' });
}

/** The player casts a vote as a juror. */
export function playerVote(w: WorldState, caseId: string, vote: Vote, text: string, now: number) {
  const c = w.cases.find((x) => x.id === caseId);
  if (!c || c.votes.you || c.status !== 'in_session' || !c.jurors.includes('you')) return;
  const at = Math.max(now - c.filedAt, (c.messages.find((m) => m.id === 'wait-you')?.at ?? 0) - 1);
  c.votes.you = vote;
  c.messages.push({ id: 'v-you', from: 'you', kind: 'vote', vote, at, text, mood: vote === 'guilty' ? 'smug' : 'happy' });
  const rng = mulberry32(hashStr(c.id + vote + text));
  const others = c.jurors.filter((j) => j !== 'you' && j !== 'biscuit');
  const responder = others.length ? (pick(rng, others) as NpcId) : null;
  let t = Math.max(at + 1200, c.npcVotesDoneAt ?? 0);
  if (responder && JURY[responder]?.banter.length) {
    c.messages.push({ id: 'vr-you', from: responder, kind: 'comment', at: at + 1100, text: fill(freshLine(w, rng, JURY[responder].banter), { def: c.defendant, pla: c.plaintiff, thing: crimeOf(c).thing, jur: 'you' }) });
    t = Math.max(t, at + 2000);
  }
  c.messages = c.messages.filter((m) => m.id !== 'wait-you' || m.at <= at);
  c.votesDoneAt = t;
  c.messages.push({ id: 'done', from: 'court', kind: 'system', at: t, text: 'The jury has reached a verdict.' });
}

/** The plaintiff's one rebuttal during deliberation. */
export function addRebuttal(w: WorldState, caseId: string, from: PersonId, text: string, now: number) {
  const c = w.cases.find((x) => x.id === caseId);
  if (!c) return;
  const at = now - c.filedAt;
  c.messages.push({ id: 'r' + c.messages.length, from, kind: 'rebuttal', at, text });
  const rng = mulberry32(hashStr(text) ^ c.no);
  // the bench rules on it
  const rulings: Record<string, string[]> = {
    'Objection!': ['Sustained. The court isn’t sure what to, but sustained.', 'Overruled. Lovely energy, though.', 'Sustained. Everyone calm down. Especially me.'],
    'I have receipts.': ['The court will allow the receipts. The court loves receipts.', 'Receipts admitted. Somebody screenshot that.'],
    'Look at the evidence.': ['The jury is reminded to look at the evidence. Again. Properly this time.', 'So ordered. Eyes on the exhibit, everyone.'],
    'Lies. All lies.': ['Noted. Loudly.', 'The court has heard “lies” and will weigh it accordingly. Lightly.'],
  };
  const ruling = rulings[text] ? pick(rng, rulings[text]) : 'Noted.';
  c.messages.push({ id: 'rj' + c.messages.length, from: 'judge', kind: 'system', at: at + 500, text: ruling });
  // and it lands: a juror who hadn't spoken yet might come round
  const later = c.messages.find((m) => m.kind === 'vote' && m.vote === 'not_guilty' && m.at > at + 1600 && m.from !== 'you' && m.from !== 'biscuit');
  const all = Object.values(c.votes);
  const wouldTie = (all.filter((v) => v === 'guilty').length + 1) * 2 === all.length;
  if (later && from === c.plaintiff && !wouldTie && rng() < 0.5) {
    const j = later.from as NpcId;
    later.vote = 'guilty';
    later.text = shout(j, 'That rebuttal got me. Guilty.');
    later.mood = 'smug';
    c.votes[j] = 'guilty';
  }
  // the accused answers back
  const backs: Record<string, string[]> = {
    'Objection!': ['objection to the objection', 'on what grounds. name one ground', 'you can’t just shout objection. can you?'],
    'I have receipts.': ['receipts from WHEN', 'those receipts are doctored and everyone here knows it', 'show the jury then. go on. i’ll wait'],
    'Look at the evidence.': ['i have looked at it. it’s a drawing', 'i’m looking. i see nothing. i see a stick figure', 'the evidence is circumstantial and also badly drawn'],
    'Lies. All lies.': ['lies is a very strong word for what i did', 'i have never lied in court. the group chat, maybe', 'bold of you. in this economy'],
  };
  if (c.defendant !== 'biscuit' && c.defendant !== from && backs[text]) {
    const r2 = mulberry32(hashStr(text + c.id));
    c.messages.push({ id: 'rd' + c.messages.length, from: c.defendant, kind: 'comment', at: at + 2100, mood: 'angry', text: shout(c.defendant, pick(r2, backs[text])) });
  }
  // somebody can't resist
  const responder = pick(rng, c.jurors) as NpcId;
  const bank = JURY[responder]?.banter;
  if (bank?.length) {
    c.messages.push({
      id: 'rr' + c.messages.length,
      from: responder,
      kind: 'comment',
      at: at + 3700,
      text: fill(freshLine(w, rng, bank), { def: c.defendant, pla: c.plaintiff, thing: crimeOf(c).thing, jur: c.plaintiff }),
    });
  }
}

// ---------------------------------------------------------------------------------------------
// Verdicts & sentences

export function tally(c: Case): { guilty: number; notGuilty: number } {
  let g = 0;
  let n = 0;
  for (const v of Object.values(c.votes)) v === 'guilty' ? g++ : n++;
  return { guilty: g, notGuilty: n };
}

export function computeVerdict(c: Case): Vote {
  const t = tally(c);
  return t.guilty > t.notGuilty ? 'guilty' : 'not_guilty';
}

function pickSentence(rng: Rng, cat: CrimeCategory): SentenceDef {
  const pool = SENTENCES.filter((s) => s.category === cat);
  const any = SENTENCES.filter((s) => s.category === 'any');
  if (pool.length && rng() < 0.7) return pick(rng, pool);
  return pick(rng, any.length ? any : SENTENCES);
}

/** Six options for the sentence wheel and the index it lands on. Deterministic per case. */
export function sentenceWheel(w: WorldState, c: Case): { options: SentenceDef[]; land: number } {
  const rng = mulberry32(w.seed ^ hashStr(c.id + 'wheel'));
  const cat = crimeOf(c).category;
  const own = shuffle(rng, SENTENCES.filter((s) => s.category === cat));
  const any = shuffle(rng, SENTENCES.filter((s) => s.category === 'any'));
  const opts = [...own.slice(0, 3), ...any].slice(0, 6);
  while (opts.length < 6) opts.push(pick(rng, SENTENCES));
  // it lands on something fitting the crime, most of the time
  const target = own.length && rng() < 0.85 ? own[Math.floor(rng() * Math.min(3, own.length))] : opts[3];
  const options = shuffle(mulberry32(c.no * 31 + 7), opts);
  return { options, land: pickIndex(options, target) };
}

function pickIndex(opts: SentenceDef[], s: SentenceDef | undefined): number {
  const i = s ? opts.indexOf(s) : -1;
  return i >= 0 ? i : 0;
}

/** Called when the verdict show is watched. Applies grudges, picks the sentence. */
export function revealVerdict(w: WorldState, caseId: string, now: number) {
  const c = w.cases.find((x) => x.id === caseId);
  if (!c || c.verdictSeen) return;
  const v = computeVerdict(c);
  c.verdict = v;
  c.verdictSeen = true;
  c.verdictAt = now;
  // the parties have feelings about it, in the chat, right away
  const at = now - c.filedAt;
  const d = c.defendant as Exclude<NpcId, 'biscuit'>;
  const p = c.plaintiff as Exclude<NpcId, 'biscuit'>;
  if (c.defendant !== 'you' && REACTIONS[d]) {
    const bank = v === 'guilty' ? REACTIONS[d].convicted : REACTIONS[d].acquitted;
    if (bank?.length) c.messages.push({ id: 'react-def', from: d, kind: 'comment', at: at + 900, text: fill(pickLine(bank, c.no * 7), { pla: c.plaintiff, def: c.defendant, thing: crimeOf(c).thing }), mood: v === 'guilty' ? 'sad' : 'happy' });
  }
  if (c.plaintiff !== 'you' && REACTIONS[p]) {
    const bank = v === 'guilty' ? REACTIONS[p].won : REACTIONS[p].lost;
    if (bank?.length) c.messages.push({ id: 'react-pla', from: p, kind: 'comment', at: at + 1900, text: fill(pickLine(bank, c.no * 11), { pla: c.plaintiff, def: c.defendant, thing: crimeOf(c).thing }), mood: v === 'guilty' ? 'smug' : 'angry' });
  }
  const crime = crimeOf(c);
  if (v === 'guilty' && !c.nickname) c.nickname = nicknameFor(w, c);
  if (v === 'guilty') {
    const { options, land } = sentenceWheel(w, c);
    const s = options[land];
    c.sentence = {
      defId: s.id,
      text: fill(s.text, { pla: c.plaintiff, def: c.defendant, thing: crime.thing }),
      short: s.short,
      proof: s.proof,
      dueAt: now + s.hours * 3600_000,
    };
    c.status = 'sentenced';
    bumpGrudge(w, c.defendant, c.plaintiff, 2, `${caseNo(c.no)}: convicted of ${crime.title}.`, now);
    for (const [j, vote] of Object.entries(c.votes)) if (vote === 'guilty') bumpGrudge(w, c.defendant, j as PersonId, 0.5, `Voted guilty on ${caseNo(c.no)}.`, now);
    if (c.defendant !== 'you') scheduleNpcConvict(w, c, now);
  } else {
    c.status = 'acquitted';
    bumpGrudge(w, c.plaintiff, c.defendant, 1, `${caseNo(c.no)}: walked free on ${crime.title}.`, now);
    for (const [j, vote] of Object.entries(c.votes)) if (vote === 'not_guilty') bumpGrudge(w, c.plaintiff, j as PersonId, 0.5, `Let ${nameOf(c.defendant)} walk on ${caseNo(c.no)}.`, now);
  }
}

/** NPC convict: maybe appeal, otherwise serve and send proof. */
function scheduleNpcConvict(w: WorldState, c: Case, now: number) {
  const d = c.defendant as NpcId;
  const rng = mulberry32(w.seed ^ hashStr(c.id + 'conv'));
  const appeal = c.plaintiff !== 'you' || pace === FILM_PACE ? false : rng() < PEOPLE[d].appetiteForAppeal * 0.45;
  if (appeal) {
    // they sulk for a bit first, so the plaintiff gets to enjoy the sentencing
    c.npcAppealAt = now + 25_000;
    return;
  }
  const delay = range(rng, pace.serveDelay[0], pace.serveDelay[1]);
  c.npcServeAt = now + delay;
}

/** What a friend sends as proof: a photo when the sentence is something you can photograph, otherwise a sworn statement. */
function npcProof(c: Case, line: string): Evidence {
  const s = c.sentence!;
  const t = (s.text + ' ' + s.proof).toLowerCase().replace(/voice note/g, 'voice message');
  if (/fries|fry|snack|bite|meal|treat|crisps|food|plate|biscuit/.test(t)) return { kind: 'locker', photo: 'served-fries', text: line };
  if (/return|give back|bring (it|them) back|charger|hoodie|tupperware|found/.test(t)) return { kind: 'locker', photo: 'returned-charger', text: line };
  if (/apolog|sorry|letter|card|note/.test(t)) return { kind: 'locker', photo: 'apology-note', text: line };
  return { kind: 'line', text: `Sworn statement: “${s.short}”, done. ${line}` };
}

function proofPhotoFor(cat: CrimeCategory): PhotoName {
  switch (cat) {
    case 'food':
      return 'served-fries';
    case 'borrow':
      return 'returned-charger';
    default:
      return 'apology-note';
  }
}

/** The convict (anyone) submits proof. NPC plaintiffs accept on their own; the player accepts by hand. */
export function submitProof(w: WorldState, caseId: string, proof: Evidence, now: number) {
  const c = w.cases.find((x) => x.id === caseId);
  if (!c || !c.sentence) return;
  c.sentence.proofEvidence = proof;
  c.sentence.proofAt = now;
  if (c.plaintiff !== 'you') {
    c.sentence.acceptAt = now + 3500 * pace.trial;
  }
}

/**
 * The player sends a friend's proof back. The court allows exactly one do-over:
 * after that the judge inspects it personally and it is fine. Nobody gets kept on the hook forever.
 */
export function rejectProof(w: WorldState, caseId: string, now: number) {
  const c = w.cases.find((x) => x.id === caseId);
  if (!c || !c.sentence?.proofEvidence || c.plaintiff !== 'you' || (c.sentence.rejected ?? 0) >= 1) return;
  const s = c.sentence;
  s.rejected = (s.rejected ?? 0) + 1;
  s.proofEvidence = undefined;
  s.proofAt = undefined;
  const at = now - c.filedAt;
  const rng = mulberry32(hashStr(c.id + 'redo'));
  c.messages.push({ id: 'rej-y', from: 'you', kind: 'comment', at, text: 'Sent back. Not good enough.' });
  c.messages.push({ id: 'rej-j', from: 'judge', kind: 'system', at: at + 600, text: 'Proof returned to sender. The court allows one do-over. One.' });
  c.messages.push({ id: 'rej-d', from: c.defendant, kind: 'comment', at: at + 2000, mood: 'angry', text: pick(rng, ['fine. FINE. doing it again', 'unbelievable. ok. round two', 'you are a tyrant. redoing it', 'wow. ok. with feeling this time then']) });
  bumpGrudge(w, c.defendant, c.plaintiff, 0.5, 'sent the proof back', now);
  c.npcServeAt = now + range(rng, pace.serveDelay[0], pace.serveDelay[1]);
}

export function acceptProof(w: WorldState, caseId: string, now: number) {
  const c = w.cases.find((x) => x.id === caseId);
  if (!c || !c.sentence) return;
  c.sentence.servedAt = now;
  c.status = 'served';
  c.messages.push({ id: 'served-j', from: 'judge', kind: 'system', at: now - c.filedAt + 300, text: pickLine(JUDGE.served, c.no * 5) });
  bumpGrudge(w, c.plaintiff, c.defendant, -2, '', now);
  bumpGrudge(w, c.defendant, c.plaintiff, -1, '', now);
}

export function showMercy(w: WorldState, caseId: string, now: number) {
  const c = w.cases.find((x) => x.id === caseId);
  if (!c || !c.sentence) return;
  c.sentence.mercy = true;
  c.sentence.servedAt = now;
  c.status = 'served';
  bumpGrudge(w, c.defendant, c.plaintiff, -3, '', now);
  bumpGrudge(w, c.plaintiff, c.defendant, -2, '', now);
  if (c.defendant !== 'you') {
    const d = c.defendant as Exclude<NpcId, 'biscuit'>;
    c.messages.push({ id: 'mercy', from: d, kind: 'comment', at: now - c.filedAt, text: fill(pickLine(REACTIONS[d]?.mercy ?? ['thank you'], now), { pla: c.plaintiff }) });
  }
}

/** The player asks an NPC plaintiff for mercy. Returns whether it was granted. */
export function askMercy(w: WorldState, caseId: string, now: number): boolean {
  const c = w.cases.find((x) => x.id === caseId);
  if (!c || !c.sentence || c.plaintiff === 'you') return false;
  if (c.sentence.mercyAsked) return false;
  c.sentence.mercyAsked = true;
  const p = c.plaintiff;
  const g = grudge(w, p, 'you');
  const rng = mulberry32(hashStr(c.id + 'mercy'));
  const granted = p === 'nana' || rng() < 0.55 - g * 0.06 - PEOPLE[p].harshness * 0.3;
  // they take a moment. it is a big decision. for them.
  c.sentence.mercyWill = granted;
  c.sentence.mercyAt = now + range(rng, 3500, 6500);
  c.messages.push({ id: 'mercy-ask', from: 'you', kind: 'comment', at: now - c.filedAt, text: pick(rng, ['please. i am begging. mercy?', 'i throw myself on the mercy of the plaintiff', 'have a heart. i have learned so much.']) });
  c.messages.push({ id: 'mercy-wait', from: 'judge', kind: 'system', at: now - c.filedAt + 700, text: `${nameOf(p)} is considering it. Nobody breathe.` });
  return granted;
}

function resolveMercy(w: WorldState, c: Case, now: number) {
  const s = c.sentence!;
  s.mercyAt = undefined;
  if (s.mercyWill) {
    showMercy(w, c.id, now);
    c.messages.push({ id: 'mercy-j', from: 'judge', kind: 'system', at: now - c.filedAt + 600, text: pickLine(JUDGE.mercy, now) });
  } else {
    const rng = mulberry32(hashStr(c.id + 'nope'));
    c.messages.push({ id: 'mercy-no', from: c.plaintiff, kind: 'comment', at: now - c.filedAt, text: pick(rng, ['no', 'i thought about it. no.', 'no. but i respect the begging', 'absolutely not. serve it.', 'nice try. no.']) });
  }
}

// ---------------------------------------------------------------------------------------------
// Appeals: double or nothing

export function fileAppeal(w: WorldState, caseId: string, by: PersonId, now: number) {
  const c = w.cases.find((x) => x.id === caseId);
  if (!c || !c.sentence || c.appeal) return;
  const rng = mulberry32(w.seed ^ hashStr(c.id + 'appeal'));
  const t = tally(c);
  const margin = (t.guilty - t.notGuilty) / Math.max(1, t.guilty + t.notGuilty); // landslides are hard to overturn
  const r = rng();
  const pOver = 0.42 - margin * 0.3;
  const outcome = r < pOver ? 'overturned' : r < pOver + 0.36 ? 'upheld' : 'backfired';
  c.appeal = { filedAt: now, by, resolvesAt: now + pace.appealMs, outcome };
  c.status = 'appealing';
  c.messages.push({ id: 'appeal-j', from: 'judge', kind: 'system', at: now - c.filedAt + 1200, text: fill(pickLine(JUDGE.appealFiled, c.no * 3), { def: c.defendant, pla: c.plaintiff }) });
  if (by !== 'you') {
    const d = by as Exclude<NpcId, 'biscuit'>;
    c.messages.push({ id: 'appeal', from: d, kind: 'comment', at: now - c.filedAt, text: fill(pickLine(REACTIONS[d]?.appeal ?? ['I appeal.'], now), { pla: c.plaintiff }) });
  }
}

function resolveAppeal(w: WorldState, c: Case, now: number) {
  if (!c.appeal || !c.sentence) return;
  const rng = mulberry32(hashStr(c.id + 'extra'));
  if (c.appeal.outcome === 'overturned') {
    c.status = 'acquitted';
    c.verdict = 'not_guilty';
    c.overturned = true;
    bumpGrudge(w, c.plaintiff, c.defendant, 1, `${caseNo(c.no)}: got off on appeal. On appeal!`, now);
  } else {
    c.sentence.doubled = true;
    c.sentence.extra = pick(rng, APPEAL_EXTRAS);
    if (c.appeal.outcome === 'backfired') {
      c.sentence.extra2 = pick(rng, APPEAL_EXTRAS.filter((x) => x !== c.sentence!.extra));
      c.contempt = true;
    }
    c.status = 'sentenced';
    if (c.defendant !== 'you') c.npcServeAt = now + range(rng, pace.serveDelay[0], pace.serveDelay[1]);
  }
}

// ---------------------------------------------------------------------------------------------
// Recess: anyone can end any case, any time, no reason needed.

export function callRecess(w: WorldState, caseId: string, now: number) {
  const c = w.cases.find((x) => x.id === caseId);
  if (!c) return;
  c.status = 'dismissed';
  c.dismissReason = 'recess';
  c.recessAt = now;
  // everything stops: nobody finishes typing, nobody votes, nothing is pending
  const at = now - c.filedAt;
  c.messages = c.messages.filter((m) => m.at <= at);
  c.votesDoneAt = undefined;
  c.npcVotesDoneAt = undefined;
  c.npcServeAt = undefined;
  c.npcAppealAt = undefined;
  if (c.sentence) c.sentence.mercyAt = undefined;
  bumpGrudge(w, c.defendant, c.plaintiff, -10, '', now);
  bumpGrudge(w, c.plaintiff, c.defendant, -10, '', now);
}

// ---------------------------------------------------------------------------------------------
// Time passes

export type WorldEvent =
  | { type: 'summons'; caseId: string; by: PersonId }
  | { type: 'proof'; caseId: string; by: PersonId }
  | { type: 'accepted'; caseId: string; by: PersonId }
  | { type: 'appealResolved'; caseId: string; outcome: string }
  | { type: 'npcCase'; caseId: string }
  | { type: 'juryDone'; caseId: string }
  | { type: 'appealFiled'; caseId: string; by: PersonId }
  | { type: 'nag'; caseId: string; by: PersonId; text: string }
  | { type: 'mercy'; caseId: string; granted: boolean };

export function tick(w: WorldState, now: number, lastTick: number): WorldEvent[] {
  const ev: WorldEvent[] = [];
  decayGrudges(w, Math.max(0, Math.min(now - lastTick, 30 * DAY)));
  for (const c of w.cases) {
    if (c.historic) continue;
    // the player sat on this jury and wandered off: the court proceeds without them
    if (c.status === 'in_session' && c.votesDoneAt == null && c.npcVotesDoneAt != null && now - c.filedAt > c.npcVotesDoneAt + pace.juryWait) {
      c.jurors = c.jurors.filter((j) => j !== 'you');
      c.votesDoneAt = now - c.filedAt;
      c.messages.push({ id: 'done', from: 'court', kind: 'system', at: now - c.filedAt, text: 'The jury proceeded without you. Biscuit took your seat.' });
    }
    if (c.status === 'in_session' && c.votesDoneAt != null && now - c.filedAt >= c.votesDoneAt) {
      c.status = 'verdict_ready';
      ev.push({ type: 'juryDone', caseId: c.id });
      // friend-vs-friend cases reveal themselves, unless the player was on the jury and wants to watch
      if (c.plaintiff !== 'you' && c.defendant !== 'you' && !c.jurors.includes('you')) revealVerdict(w, c.id, now);
    }
    if (c.status === 'verdict_ready' && !c.verdictSeen && c.jurors.includes('you') && now - c.filedAt > (c.votesDoneAt ?? 0) + pace.juryWait) {
      revealVerdict(w, c.id, now);
    }
    if (c.status === 'appealing' && c.appeal && now >= c.appeal.resolvesAt) {
      resolveAppeal(w, c, now);
      ev.push({ type: 'appealResolved', caseId: c.id, outcome: c.appeal.outcome });
    }
    if (c.status === 'sentenced' && c.sentence?.mercyAt && now >= c.sentence.mercyAt) {
      resolveMercy(w, c, now);
      ev.push({ type: 'mercy', caseId: c.id, granted: !!c.sentence.mercy });
    }
    if (c.status === 'sentenced' && c.npcAppealAt && now >= c.npcAppealAt && !c.appeal) {
      c.npcAppealAt = undefined;
      fileAppeal(w, c.id, c.defendant, now);
      ev.push({ type: 'appealFiled', caseId: c.id, by: c.defendant });
    }
    if (c.status === 'sentenced' && c.npcServeAt && now >= c.npcServeAt && c.sentence && !c.sentence.proofEvidence) {
      const d = c.defendant as Exclude<NpcId, 'biscuit'>;
      const line = c.sentence.rejected
        ? pick(mulberry32(c.no), ['redone. with feeling. happy?', 'take two. i put my whole heart in it this time', 'there. again. better. you monster'])
        : fill(pickLine(REACTIONS[d]?.served ?? ['done.'], c.no), { pla: c.plaintiff, thing: crimeOf(c).thing });
      submitProof(w, c.id, npcProof(c, line), now);
      if (c.plaintiff === 'you') ev.push({ type: 'proof', caseId: c.id, by: c.defendant });
      else acceptProof(w, c.id, now);
    }
    if (c.status === 'sentenced' && c.sentence?.acceptAt && now >= c.sentence.acceptAt && !c.sentence.servedAt) {
      acceptProof(w, c.id, now);
      ev.push({ type: 'accepted', caseId: c.id, by: c.plaintiff });
    }
  }
  // the court follows up: plaintiffs chase unserved sentences
  for (const c of w.cases) {
    if (c.historic || c.status !== 'sentenced' || c.defendant !== 'you' || c.plaintiff === 'you' || !c.sentence || c.sentence.proofEvidence) continue;
    const last = c.lastNagAt ?? c.verdictAt ?? now;
    // they ask, then they ask less often, then they let it go (and remember)
    const n = c.nagCount ?? 0;
    if (n >= 5 && now > c.sentence.dueAt && now - last >= pace.nagEvery * 8) {
      c.sentence.mercy = true;
      c.sentence.servedAt = now;
      c.status = 'served';
      c.messages.push({ id: 'dropped', from: c.plaintiff, kind: 'comment', at: now - c.filedAt, text: 'fine. consider it dropped. i will be bringing it up at every birthday from now on', mood: 'sad' });
      c.messages.push({ id: 'dropped-j', from: 'judge', kind: 'system', at: now - c.filedAt + 1, text: 'Sentence dropped by the plaintiff. The record will show it was never served. The record is petty like that.' });
      bumpGrudge(w, c.plaintiff, 'you', 1.5, `${caseNo(c.no)}: never served the sentence.`, now);
      ev.push({ type: 'nag', caseId: c.id, by: c.plaintiff, text: 'Dropped it. Will remember it.' });
      continue;
    }
    if (now - last >= Math.min(6 * 3600_000, pace.nagEvery * 2 ** Math.min(n, 6))) {
      c.lastNagAt = now;
      const p = c.plaintiff as Exclude<NpcId, 'biscuit'>;
      const overdue = now > c.sentence.dueAt;
      const bank = NAGS[p] ?? NAGS.default;
      const text = fill(bank[(c.nagCount ?? 0) % bank.length], { pla: c.plaintiff, def: 'you', thing: crimeOf(c).thing });
      c.nagCount = (c.nagCount ?? 0) + 1;
      c.messages.push({ id: 'nag' + c.nagCount, from: p, kind: 'comment', at: now - c.filedAt, text: overdue ? text + ' (overdue)' : text, mood: 'angry' });
      ev.push({ type: 'nag', caseId: c.id, by: p, text });
    }
  }
  // friends file against the player
  // A daily rhythm: the first sitting is lively, after that the group has lives. No one is owed attention.
  const firstDay = now - w.createdAt < DAY;
  if (now >= w.nextSummonsAt) {
    const rng = mulberry32(w.seed ^ w.summonsIdx * 7919);
    w.nextSummonsAt = now + range(rng, pace.summonsEvery[0], pace.summonsEvery[1]);
    if (filedToday(w, now, (c) => c.defendant === 'you') >= (firstDay ? 6 : 3)) {
      w.nextSummonsAt = tomorrowAt(now, range(rng, 8, 19));
    } else {
      const c = npcSuesYou(w, now, rng);
      if (c) ev.push({ type: 'summons', caseId: c.id, by: c.plaintiff });
    }
  }
  // and each other
  if (now >= w.nextNpcCaseAt) {
    const rng = mulberry32(w.seed ^ (now % 1e6));
    w.nextNpcCaseAt = now + range(rng, pace.npcCaseEvery[0], pace.npcCaseEvery[1]);
    if (filedToday(w, now, (c) => c.plaintiff !== 'you' && c.defendant !== 'you') >= (firstDay ? 8 : 4)) {
      w.nextNpcCaseAt = tomorrowAt(now, range(rng, 8, 20));
    } else {
      const c = npcSuesNpc(w, now, rng);
      if (c) ev.push({ type: 'npcCase', caseId: c.id });
    }
  }
  return ev;
}

function filedToday(w: WorldState, now: number, pred: (c: Case) => boolean): number {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  const from = d.getTime();
  return w.cases.filter((c) => !c.historic && c.filedAt >= from && pred(c)).length;
}

/** Some time tomorrow, `hour` o'clock local (fractional hours allowed). */
function tomorrowAt(now: number, hour: number): number {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d.getTime() + DAY + hour * 3600_000;
}

function npcSuesYou(w: WorldState, now: number, rng: Rng): Case | null {
  // mercy: no pile-ons. If the player has had a rough day, the group leaves them alone.
  const pending = w.cases.filter((c) => c.defendant === 'you' && c.status === 'awaiting_plea').length;
  if (pending >= 2) return null;
  if (convictionsThisWeek(w, 'you', now) >= 3) return null;
  // whoever has the biggest grudge against you is most likely to file, otherwise the next in line
  const order = FILINGS_AGAINST_YOU.map((f, i) => ({ f, i, score: grudge(w, f.by, 'you') * 2 + PEOPLE[f.by].litigiousness + rng() * 2 }));
  order.sort((a, b) => b.score - a.score);
  if (w.summonsIdx === 0) {
    const bea = order.findIndex((o) => o.f.by === 'bea' && o.f.crimeId === 'couchspot');
    if (bea > 0) order.unshift(...order.splice(bea, 1));
  }
  for (const { f } of order) {
    const ok = canFile(w, f.by, 'you', [], now);
    if (!ok.ok) continue;
    const used = w.cases.some((c) => c.plaintiff === f.by && c.defendant === 'you' && c.crimeId === f.crimeId);
    if (used) continue;
    w.summonsIdx++;
    return fileCase(w, { plaintiff: f.by, defendant: 'you', crimeId: f.crimeId, evidence: { kind: 'line', text: f.line } }, now);
  }
  // The scripted grievances have all been aired. The group keeps finding new ones, and it notices
  // patterns: whatever you've been convicted of before is what they'll suspect you of next.
  const humans = DEFENDABLE.filter((p) => p !== 'you' && canFile(w, p, 'you', [], now).ok);
  if (!humans.length) return null;
  const pla = humans
    .map((p) => ({ p, score: grudge(w, p, 'you') * 2 + PEOPLE[p].litigiousness + rng() * 2.5 }))
    .sort((a, b) => b.score - a.score)[0].p;
  const recent = w.cases
    .filter((c) => c.defendant === 'you' && c.plaintiff === pla)
    .slice(0, 6)
    .map((c) => c.crimeId);
  const mine = w.cases.filter((c) => c.defendant === 'you' && c.verdict === 'guilty').map((c) => crimeOf(c).category);
  const pool = CRIMES.filter((c) => !recent.includes(c.id));
  if (!pool.length) return null;
  const weighted = pool.map((c) => ({ c, score: rng() + mine.filter((m) => m === c.category).length * 0.35 + (PEOPLE[pla].signature.includes(c.category) ? -0.3 : 0) }));
  weighted.sort((a, b) => b.score - a.score);
  const crime = weighted[0].c;
  w.summonsIdx++;
  return fileCase(w, { plaintiff: pla, defendant: 'you', crimeId: crime.id, evidence: { kind: 'line', text: pick(rng, crime.evidenceLines) } }, now);
}

function npcSuesNpc(w: WorldState, now: number, rng: Rng): Case | null {
  const live = w.cases.filter((c) => !c.historic && c.plaintiff !== 'you' && c.defendant !== 'you' && c.status === 'in_session').length;
  if (live >= 1) return null;
  // grudges drive litigation
  const gs = w.grudges.filter((g) => g.from !== 'you' && g.to !== 'you' && g.from !== 'biscuit' && g.to !== 'biscuit' && g.level >= 1);
  const g = gs.length ? pick(rng, gs) : null;
  const pla = (g ? g.from : pick(rng, DEFENDABLE.filter((p) => p !== 'you'))) as PersonId;
  const def = (g ? g.to : pick(rng, DEFENDABLE.filter((p) => p !== pla && p !== 'you'))) as PersonId;
  const sig = PEOPLE[def].signature;
  const crimes = CRIMES.filter((c) => sig.includes(c.category));
  const crime = crimes.length ? pick(rng, crimes) : pick(rng, CRIMES);
  if (!canFile(w, pla, def, [], now).ok) return null;
  return fileCase(w, { plaintiff: pla, defendant: def, crimeId: crime.id, evidence: { kind: 'line', text: pick(rng, crime.evidenceLines) }, withYouOnJury: true }, now);
}
