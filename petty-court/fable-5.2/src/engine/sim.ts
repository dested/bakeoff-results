// The court itself: how a case moves, how eight invented friends plead, vote, sulk and remember.
import { FRIENDS, FRIEND_BY_ID, LINES } from '@/content/cast';
import { CRIMES } from '@/content/crimes';
import { BACKFIRE, SENTENCES } from '@/content/sentences';
import { BAILIFF, JUDGE, MEMORY } from '@/content/court';
import type { CrimeCat, CrimePreset, FriendId, GuestId, PersonId } from '@/content/types';
import { chargeFromPreset, type Charge } from './filter';
import { S, changed, emit } from './store';
import type { AppealResult, Case, Evidence, FeedItem, MemoryKind, PleaKind, Speaker } from './types';

// ---------- randomness & pacing ----------
let seed = (Date.now() ^ 0x9e3779b9) >>> 0;
export function reseed(n: number) {
  seed = n >>> 0;
}
export function rnd(): number {
  seed = (seed + 0x6d2b79f5) >>> 0;
  let t = seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function pick<T>(arr: T[]): T {
  return arr[Math.floor(rnd() * arr.length)];
}
let pace = 1;
export function setPace(p: number) {
  pace = p;
}
const d = (ms: number) => ms * pace;
/** The film cannot wait an afternoon for a snail: sentences get served promptly and nobody appeals. */
let quick = false;
export function setQuickServe(on: boolean) {
  quick = on;
}

let uidN = 0;
const uid = () => `${Date.now().toString(36)}${(uidN++).toString(36)}${Math.floor(rnd() * 1e6).toString(36)}`;

export const ALL_FRIENDS: FriendId[] = FRIENDS.map((f) => f.id);
export const isFriend = (id: PersonId | Speaker): id is FriendId => Object.prototype.hasOwnProperty.call(FRIEND_BY_ID, id);
/** the player, or a real person added at the table: somebody who speaks for themselves */
export const isHuman = (id: PersonId): boolean => !isFriend(id);
export function guestOf(id: PersonId | Speaker) {
  return S.guests.find((g) => g.id === id);
}
export function everyone(): PersonId[] {
  return [...ALL_FRIENDS, 'you', ...S.guests.map((g) => g.id)];
}

// ---------- names & templating ----------
export function label(id: PersonId): string {
  if (id === 'you') return S.you.name.trim() || 'You';
  return isFriend(id) ? FRIEND_BY_ID[id].name : guestOf(id)?.name ?? 'Somebody who left';
}
/** true when the player is being called "You" (no name on the paperwork), so verbs need to agree */
export function isYouWord(id: PersonId): boolean {
  return id === 'you' && !S.you.name.trim();
}
export function speakerName(who: Speaker): string {
  if (who === 'judge') return 'Judge Crumb';
  if (who === 'bailiff') return 'Bailiff Mo';
  return label(who);
}
/** name used inside a sentence spoken by somebody else */
function nameIn(id: PersonId, c: { plaintiff: PersonId; defendant: PersonId }): string {
  if (id !== 'you') return label(id);
  const n = S.you.name.trim();
  if (n) return n;
  if (c.defendant === 'you') return 'the accused';
  if (c.plaintiff === 'you') return 'the plaintiff';
  return 'our juror';
}
export function fill(text: string, c: Pick<Case, 'plaintiff' | 'defendant' | 'thing' | 'charge'>, extra?: { memory?: string; J?: string }): string {
  let out = text.replace(/\{(P|D|thing|charge|memory|J)\}/g, (_m, k: string) => {
    switch (k) {
      case 'P':
        return nameIn(c.plaintiff, c);
      case 'D':
        return nameIn(c.defendant, c);
      case 'thing':
        return c.thing;
      case 'charge':
        return c.charge;
      case 'memory':
        return extra?.memory ?? 'you know what you did';
      case 'J':
        return extra?.J ?? 'you';
      default:
        return '';
    }
  });
  out = out.replace(/(^|[.!?…]\s+|^["'])(the accused|the plaintiff|our juror)/g, (_m, a: string, b: string) => a + b[0].toUpperCase() + b.slice(1));
  // Nobody says "Sorry, the accused." When a line speaks TO the nameless player, drop the name-shaped hole.
  out = out.replace(/(^|[.!?…]\s+)(?:The accused|The plaintiff|Our juror)[,.]\s+(\w)/g, (_m, a: string, b: string) => a + b.toUpperCase());
  out = out.replace(/,\s+(?:the accused|the plaintiff|our juror)([.!?])/g, '$1');
  out = out.replace(/([:;]\s+)(?:the accused|the plaintiff|our juror),\s+/g, '$1');
  return out;
}
/** A sentence handed to (or won by) a player with no name on file reads better as "You must..." / "...your next meal". */
function personalise(text: string, c: Pick<Case, 'plaintiff' | 'defendant'>): string {
  if (S.you.name.trim()) return text;
  let out = text;
  if (c.defendant === 'you') {
    out = out
      .replace(/\bThe accused's\b/g, 'Your')
      .replace(/\bthe accused's\b/g, 'your')
      .replace(/\bThe accused\b/g, 'You')
      .replace(/\bthe accused\b/g, 'you')
      .replace(/\bthemselves\b/g, 'yourself')
      .replace(/\btheir\b/g, 'your')
      .replace(/\bTheir\b/g, 'Your')
      .replace(/\bthey\b/g, 'you')
      .replace(/\bthem\b/g, 'you');
  }
  if (c.plaintiff === 'you') {
    out = out
      .replace(/\bThe plaintiff's\b/g, 'Your')
      .replace(/\bthe plaintiff's\b/g, 'your')
      .replace(/\bThe plaintiff\b/g, 'You')
      .replace(/\bthe plaintiff\b/g, 'you');
  }
  // "you enters a room" -> "you enter a room"
  out = out.replace(/\b([Yy]ou) (is|has|does|goes|was|[a-z]{2,}(?:[^s]s|ies|shes|ches|xes))\b/g, (m, you: string, verb: string) => {
    const fixed: Record<string, string> = { is: 'are', has: 'have', does: 'do', goes: 'go', was: 'were' };
    if (fixed[verb]) return `${you} ${fixed[verb]}`;
    if (!YOU_VERBS.has(verb)) return m;
    if (/ies$/.test(verb)) return `${you} ${verb.slice(0, -3)}y`;
    if (/(shes|ches|xes)$/.test(verb)) return `${you} ${verb.slice(0, -2)}`;
    return `${you} ${verb.slice(0, -1)}`;
  });
  return out;
}
const YOU_VERBS = new Set(
  'enters arrives walks wants says asks orders eats gets chooses picks likes needs sees speaks sends sits stands leaves returns finishes decides names owns reaches takes makes gives tells thinks knows comes looks turns calls starts stops opens closes brings holds keeps lets feels hears reads writes wins loses plays pays agrees approves allows notices mentions requests demands replies answers texts tries carries watches'.split(' '),
);
function pickLine(pool: string[] | undefined, fallback = '...'): string {
  if (!pool || pool.length === 0) return fallback;
  const fresh = pool.filter((l) => !S.used.includes(l));
  const line = pick(fresh.length ? fresh : pool);
  S.used.push(line);
  if (S.used.length > 260) S.used.splice(0, S.used.length - 260);
  return line;
}

// ---------- grudges & memory ----------
const gk = (holder: PersonId, about: PersonId) => `${holder}>${about}`;
export function grudge(holder: PersonId, about: PersonId): number {
  return S.grudge[gk(holder, about)] ?? 0;
}
/** `c`: the case that caused it, so that striking the case from the record can also take the hard feelings back */
function addGrudge(holder: PersonId, about: PersonId, delta: number, c?: Case) {
  if (holder === about) return;
  const before = grudge(holder, about);
  const v = Math.round(Math.max(-3, Math.min(6, before + delta)) * 2) / 2;
  S.grudge[gk(holder, about)] = v;
  if (c && v !== before) (c.deltas ||= []).push([holder, about, v - before]);
}
function undoGrudges(c: Case) {
  for (const [holder, about, delta] of c.deltas ?? []) {
    const v = Math.round(Math.max(-3, Math.min(6, grudge(holder, about) - delta)) * 2) / 2;
    if (v === 0) delete S.grudge[gk(holder, about)];
    else S.grudge[gk(holder, about)] = v;
  }
  c.deltas = [];
}
function remember(holder: PersonId, about: PersonId, kind: MemoryKind, c: Case, at: number) {
  if (holder === about) return;
  S.memories.push({ holder, about, kind, thing: c.thing, caseId: c.id, at });
  if (S.memories.length > 300) S.memories.splice(0, S.memories.length - 300);
}
export function recall(holder: PersonId, about: PersonId) {
  for (let i = S.memories.length - 1; i >= 0; i--) {
    const m = S.memories[i];
    if (m.holder === holder && m.about === about && S.cases[m.caseId]?.outcome !== 'sealed') return m;
  }
  return undefined;
}
export function memoryPhrase(holder: PersonId, about: PersonId): string | undefined {
  const m = recall(holder, about);
  if (!m) return undefined;
  const pool = MEMORY[m.kind];
  if (!pool || !pool.length) return undefined;
  const idx = Math.abs(Math.floor(m.at) + m.thing.length) % pool.length;
  return (pool[idx] ?? pool[0]).replace(/\{thing\}/g, m.thing);
}

/** Why one person is cross with another, for the records office (third person, no quotation marks needed). */
export function grudgeReason(holder: PersonId, about: PersonId): string | undefined {
  const m = recall(holder, about);
  if (!m) return undefined;
  switch (m.kind) {
    case 'votedGuilty':
      return `voted guilty over ${m.thing}`;
    case 'sued':
      return `took them to court over ${m.thing}`;
    case 'wonAgainst':
      return `won the case about ${m.thing}`;
    case 'rejectedProof':
      return 'sent back a perfectly good proof of service';
    case 'appealed':
      return `appealed the verdict about ${m.thing}`;
  }
}

// ---------- feed helpers ----------
function say(c: Case, who: Speaker, text: string, at: number, more?: Partial<FeedItem>) {
  c.feed.push({ id: uid(), at, who, kind: 'say', text, ...more });
}
function schedule(c: Case, at: number, type: string, n?: number) {
  c.pending.push({ at: Math.round(at), type, n });
  c.pending.sort((a, b) => a.at - b.at);
}
function nextNpcJuror(c: Case, from: number): PersonId | undefined {
  for (let i = from; i < c.jurors.length; i++) if (isFriend(c.jurors[i])) return c.jurors[i];
  return undefined;
}

// ---------- filing ----------
export interface Filing extends Charge {
  plaintiff: PersonId;
  defendant: PersonId;
  chip: string;
  evidence: Evidence;
}

function shuffle<T>(a: T[]): T[] {
  const out = a.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Everything about how a trial will go (jury order, the plea, each juror's mood) hangs off one number per case. */
function srand(seed: number, k: number): number {
  let t = (seed + Math.imul(k + 1, 0x9e3779b1)) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  t = Math.imul(t ^ (t >>> 13), 0x5bd1e995);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function seededShuffle<T>(a: T[], seed: number): T[] {
  const out = a.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(srand(seed, 200 + i) * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
let nextSeed: number | null = null;
/** The film asks for a particular trial so that it is the same every time. */
export function setNextCaseSeed(n: number | null) {
  nextSeed = n;
}

/** Seven jurors: the invented friends who are not in the case, plus the player when the player is not a party. */
function juryFor(plaintiff: PersonId, defendant: PersonId, seed: number, includeYou: boolean, withGuests = false): PersonId[] {
  const humans: PersonId[] = [];
  if (includeYou && plaintiff !== 'you' && defendant !== 'you') humans.push('you');
  // real people at the table who are not in the case get a (sealed) ballot too: at most three of them
  if (withGuests) for (const g of S.guests) if (g.id !== plaintiff && g.id !== defendant && humans.length < 4) humans.push(g.id);
  const friends = seededShuffle(ALL_FRIENDS.filter((p) => p !== plaintiff && p !== defendant), seed + 7).slice(0, 7 - humans.length);
  return seededShuffle<PersonId>([...friends, ...humans], seed);
}

function makeCase(f: Filing, at: number, includeYou: boolean, withGuests = false): Case {
  const seed = nextSeed ?? Math.floor(rnd() * 2147483647);
  nextSeed = null;
  const c: Case = {
    id: uid(),
    no: S.nextNo++,
    plaintiff: f.plaintiff,
    defendant: f.defendant,
    crimeId: f.crimeId,
    cat: f.cat,
    chip: f.chip,
    thing: f.thing,
    charge: f.charge,
    statute: f.statute,
    evidence: f.evidence,
    createdAt: at,
    stage: 'open',
    jurors: juryFor(f.plaintiff, f.defendant, seed, includeYou, withGuests),
    seed,
    votes: [],
    feed: [],
    pending: [],
  };
  S.cases[c.id] = c;
  S.order.unshift(c.id);
  return c;
}

/** Is there already an open case against this person? (House rule 4: no pile-ons.) */
export function openCaseAgainst(defendant: PersonId, by?: PersonId): Case | undefined {
  for (const id of S.order) {
    const c = S.cases[id];
    if (!c || c.defendant !== defendant || c.outcome === 'sealed') continue;
    // anybody's trial in progress counts: while somebody is in the dock, everyone else waits their turn
    if (c.stage !== 'done') return c;
    // and one plaintiff cannot stack a second case on a sentence they are still owed
    if (by && c.plaintiff !== by) continue;
    if (c.sentence && (c.sentence.status === 'owed' || c.sentence.status === 'proof')) return c;
  }
  return undefined;
}

export function fileCase(f: Filing, now = Date.now()): Case {
  const c = makeCase(f, now, true, true);
  schedule(c, now + d(350), 'open');
  if (isHuman(f.plaintiff)) S.firstFiled = true;
  changed();
  return c;
}

// ---------- the trial, step by step ----------
function stepOpen(c: Case, at: number) {
  say(c, 'judge', fill(pickLine(JUDGE.open), c), at);
  if (isFriend(c.plaintiff) && isHuman(c.defendant)) {
    say(c, c.plaintiff, fill(pickLine(LINES[c.plaintiff].accuseOpen), c), at + 1);
  }
  c.feed.push({ id: uid(), at: at + 2, who: c.plaintiff, kind: 'evidence', text: c.chip, evidence: c.evidence });
}
function stepCallPlea(c: Case, at: number) {
  say(c, 'judge', fill(pickLine(JUDGE.callPlea), c), at);
  c.stage = 'plea';
}
function npcPleaKind(id: FriendId, seed: number): PleaKind {
  const q = FRIEND_BY_ID[id].quirk;
  const r = srand(seed, 99);
  if (q === 'charmer') return r < 0.5 ? 'guilty' : r < 0.8 ? 'excuse' : 'notGuilty';
  if (q === 'stickler') return r < 0.7 ? 'notGuilty' : 'excuse';
  if (q === 'follower') return r < 0.55 ? 'excuse' : r < 0.85 ? 'guilty' : 'notGuilty';
  if (q === 'grudge') return r < 0.6 ? 'notGuilty' : 'excuse';
  return r < 0.25 ? 'guilty' : r < 0.6 ? 'excuse' : 'notGuilty';
}
function stepNpcPlea(c: Case, at: number, force?: PleaKind) {
  const id = c.defendant as FriendId;
  const kind = force ?? npcPleaKind(id, c.seed);
  const L = LINES[id];
  const pool = kind === 'guilty' ? L.pleaGuilty : kind === 'excuse' ? L.pleaExcuse : L.pleaNotGuilty;
  const text = fill(pickLine(pool), c);
  c.plea = { kind, text };
  c.feed.push({ id: uid(), at, who: id, kind: 'plea', text, pleaKind: kind });
}
function stepCallJury(c: Case, at: number) {
  say(c, 'judge', fill(pickLine(JUDGE.callJury), c), at);
  c.stage = 'jury';
}

type TrialView = Pick<Case, 'cat' | 'defendant' | 'plaintiff' | 'evidence' | 'seed'> & { plea?: { kind: PleaKind }; votes: { guilty: boolean }[]; closingUsed?: boolean };
function voteScore(c: TrialView, juror: FriendId): number {
  const f = FRIEND_BY_ID[juror];
  let s = f.strict;
  if (f.harshOn.includes(c.cat)) s += 0.24;
  if (f.softOn.includes(c.cat)) s -= 0.26;
  const gw = f.quirk === 'grudge' ? 0.2 : 0.11;
  s += gw * grudge(juror, c.defendant) - gw * grudge(juror, c.plaintiff);
  const ev = c.evidence.kind === 'none' ? -0.05 : c.evidence.kind === 'sentence' ? 0.07 : 0.11;
  s += f.quirk === 'receipts' ? ev * 2 : ev;
  if (c.plea?.kind === 'guilty') s += 0.3;
  if (c.plea?.kind === 'excuse') s -= 0.04;
  if (c.plea?.kind === 'notGuilty' && f.quirk === 'stickler') s += 0.08;
  if (f.quirk === 'drama') s += 0.1;
  if (f.quirk === 'solidarity') s -= 0.08;
  if (f.quirk === 'follower' && c.votes.length > 0) {
    const g = c.votes.filter((v) => v.guilty).length;
    s += g * 2 > c.votes.length ? 0.22 : g * 2 < c.votes.length ? -0.22 : 0;
  }
  if (c.closingUsed) s += 0.07;
  s += (srand(c.seed, 10 + ALL_FRIENDS.indexOf(juror)) - 0.5) * 0.5;
  return s;
}

/** What would happen if this exact case were filed with this seed? Used by the film to pick a close one. */
export function predictTrial(f: Pick<Filing, 'plaintiff' | 'defendant' | 'cat' | 'evidence'>, seed: number) {
  const jurors = juryFor(f.plaintiff, f.defendant, seed, true);
  const plea = isFriend(f.defendant) ? { kind: npcPleaKind(f.defendant, seed) } : undefined;
  const run = (closingUsed: boolean) => {
    const view: TrialView = { ...f, seed, plea, votes: [], closingUsed };
    for (const j of jurors) {
      if (!isFriend(j)) continue;
      view.votes.push({ guilty: voteScore(view, j) > 0.5 });
    }
    return view.votes.map((v) => v.guilty);
  };
  // "shaky" = a closing statement from the plaintiff could change somebody's vote
  const a = run(false);
  const b = run(true);
  return { jurors, plea: plea?.kind, votes: a, votesAfterStatement: b, shaky: a.some((v, i) => v !== b[i]) };
}

function stepNpcVote(c: Case, juror: FriendId, at: number, sealed = false) {
  const f = FRIEND_BY_ID[juror];
  const L = LINES[juror];
  const guilty = voteScore(c, juror) > 0.5;
  let text: string | undefined;
  // a grudge gets aired in court once, with relish; after that it only resurfaces now and then
  const m = guilty ? recall(juror, c.defendant) : undefined;
  const mem = m ? memoryPhrase(juror, c.defendant) : undefined;
  if (guilty && m && mem && grudge(juror, c.defendant) >= 1.5 && rnd() < ((m.used ?? 0) === 0 ? 0.75 : 0.08)) {
    m.used = (m.used ?? 0) + 1;
    text = fill(pickLine(L.grudge), c, { memory: mem });
  } else if (guilty && f.harshOn.includes(c.cat) && rnd() < 0.75) {
    text = fill(pickLine(L.harsh), c);
  } else if (!guilty && f.softOn.includes(c.cat) && rnd() < 0.75) {
    text = fill(pickLine(L.soft), c);
  } else if (!guilty && grudge(juror, c.defendant) <= -1 && rnd() < 0.7) {
    text = fill(pickLine(L.ally), c);
  } else {
    text = fill(pickLine(guilty ? L.voteGuilty : L.voteNotGuilty), c);
  }
  c.votes.push({ by: juror, guilty, text, at, sealed });
  c.feed.push({ id: uid(), at, who: juror, kind: 'vote', text, guilty, sealed });
}

/** The last three friends on the jury vote by secret ballot. The judge opens those at the verdict. */
export function isSealedJuror(c: Case, juror: PersonId): boolean {
  if (juror !== 'you' && isHuman(juror)) return true; // real people at the table always vote in secret
  const npcs: PersonId[] = c.jurors.filter((j) => isFriend(j));
  const realBallots = c.jurors.filter((j) => j !== 'you' && isHuman(j)).length;
  return npcs.indexOf(juror) >= npcs.length - Math.max(0, 3 - realBallots);
}
/** The next person at the table whose vote the court is waiting for. */
export function nextHumanJuror(c: Case): PersonId | undefined {
  if (c.stage !== 'jury') return undefined;
  const waiting = (j: PersonId) => !c.votes.some((v) => v.by === j);
  // the phone's owner may vote whenever they like; the phone only goes round the table once the friends have had their say
  if (c.jurors.includes('you') && waiting('you')) return 'you';
  if (c.jurors.some((j) => isFriend(j) && waiting(j))) return undefined;
  return c.jurors.find((j) => isHuman(j) && waiting(j));
}
export function sealedCount(c: Case): number {
  return c.votes.filter((v) => v.sealed).length;
}

function allVoted(c: Case) {
  return c.votes.length >= c.jurors.length;
}

function process(c: Case, type: string, n: number | undefined, at: number) {
  switch (type) {
    case 'open':
      stepOpen(c, at);
      schedule(c, at + d(1700), 'callPlea');
      break;
    case 'callPlea':
      stepCallPlea(c, at);
      if (isFriend(c.defendant)) {
        c.typing = c.defendant;
        schedule(c, at + d(2300), 'npcPlea');
      } else {
        emit('needsYou', c.id);
      }
      break;
    case 'npcPlea':
      c.typing = undefined;
      stepNpcPlea(c, at);
      schedule(c, at + d(2100), 'callJury');
      break;
    case 'callJury': {
      stepCallJury(c, at);
      const first = nextNpcJuror(c, 0);
      c.typing = first;
      schedule(c, at + d(1500), 'npcVote', 0);
      break;
    }
    case 'npcVote': {
      let i = n ?? 0;
      while (i < c.jurors.length && (!isFriend(c.jurors[i]) || c.votes.some((v) => v.by === c.jurors[i]))) i++;
      if (i >= c.jurors.length) {
        c.typing = undefined;
        if (allVoted(c)) schedule(c, at + d(900), 'juryDone');
        break;
      }
      const juror = c.jurors[i] as FriendId;
      const sealed = isSealedJuror(c, juror);
      stepNpcVote(c, juror, at, sealed);
      const last = c.votes[c.votes.length - 1];
      const guiltyCount = c.votes.filter((v) => v.guilty && !v.sealed).length;
      const nextJ = nextNpcJuror(c, i + 1);
      let gap = nextJ && isSealedJuror(c, nextJ) ? d(sealed ? 800 : 1300) : d(1500 + rnd() * 700);
      if (!sealed && last.guilty && !c.rebutted && isFriend(c.defendant) && (guiltyCount >= 2 || rnd() < 0.35)) {
        c.rebutted = true;
        schedule(c, at + d(1150), 'rebuttal', i);
        gap += d(1300);
      }
      const next = nextNpcJuror(c, i + 1);
      c.typing = next;
      if (next) schedule(c, at + gap, 'npcVote', i + 1);
      else if (allVoted(c)) schedule(c, at + Math.min(gap, d(1500)), 'juryDone');
      else emit('needsYou', c.id);
      break;
    }
    case 'rebuttal': {
      const juror = c.jurors[n ?? 0];
      const text = fill(pickLine(LINES[c.defendant as FriendId].rebuttal), c, { J: juror === 'you' ? S.you.name.trim() || 'you' : label(juror) });
      c.feed.push({ id: uid(), at, who: c.defendant, kind: 'rebuttal', text });
      break;
    }
    case 'juryDone':
      c.typing = undefined;
      say(c, 'judge', fill(pickLine(JUDGE.verdictIntro), c), at);
      c.stage = 'ready';
      emit('ready', c.id);
      break;
    case 'bailiff': {
      if (!c.sentence || c.sentence.status !== 'owed') break;
      c.sentence.nudges++;
      say(c, 'bailiff', c.defendant === 'you' ? fill(pickLine(BAILIFF.nudgeYou), c) : isHuman(c.defendant) ? `Mo is waiting on ${label(c.defendant)}. Patiently. It is the main thing he does.` : fill(pickLine(BAILIFF.nudgeFriend), c), at);
      if (isHuman(c.defendant)) {
        emit('toast', { who: 'bailiff', text: c.feed[c.feed.length - 1].text, caseId: c.id });
        if (c.sentence.nudges === 1 && isFriend(c.plaintiff)) {
          say(c, c.plaintiff, fill(pickLine(LINES[c.plaintiff].nudge), c), at + 1);
        }
        if (c.sentence.nudges < 3) schedule(c, at + d(150000 * c.sentence.nudges), 'bailiff');
      }
      break;
    }
    case 'npcServe':
      stepNpcServe(c, at);
      break;
    case 'npcAccept':
      if (c.sentence && c.sentence.status === 'proof') markServed(c, at);
      break;
  }
}

// ---------- verdict ----------
export function tally(c: Case) {
  const g = c.votes.filter((v) => v.guilty).length;
  return { g, n: c.votes.length - g };
}

function chooseSentence(c: Case) {
  const fits = SENTENCES.filter((s) => s.cats.includes(c.cat));
  const any = SENTENCES.filter((s) => s.cats.length === 0);
  const recent = new Set(S.order.slice(0, 14).map((id) => S.cases[id].sentence?.presetId));
  let pool = (fits.length ? (rnd() < 0.82 ? fits : any) : any).filter((s) => !recent.has(s.id));
  if (!pool.length) pool = fits.length ? fits : SENTENCES;
  return pick(pool);
}

function applyVerdict(c: Case, at: number) {
  const { g, n } = tally(c);
  const guilty = g > n;
  c.verdict = { guilty, g, n, at };
  c.outcome = guilty ? 'guilty' : 'notGuilty';
  c.stage = 'done';
  c.typing = undefined;
  c.pending = [];
  const D = c.defendant;
  const P = c.plaintiff;
  c.feed.push({ id: uid(), at, who: 'judge', kind: 'stamp', text: fill(pickLine(guilty ? JUDGE.guilty : JUDGE.notGuilty), c), stamp: guilty ? 'guilty' : 'notGuilty' });

  // who holds what against whom, from now on
  addGrudge(D, P, guilty ? 1.5 : 0.5, c);
  remember(D, P, 'sued', c, at);
  if (!guilty) addGrudge(P, D, 0.5, c);
  if (guilty) remember(D, P, 'wonAgainst', c, at + 1);
  for (const v of c.votes) {
    if (v.guilty) {
      addGrudge(D, v.by, 0.5, c);
      remember(D, v.by, 'votedGuilty', c, at + 2);
      addGrudge(P, v.by, -0.5, c);
    } else {
      addGrudge(D, v.by, -0.5, c);
      addGrudge(P, v.by, 0.5, c);
    }
  }

  if (isFriend(D)) say(c, D, fill(pickLine(guilty ? LINES[D].convicted : LINES[D].acquitted), c), at + 3);
  if (isFriend(P)) say(c, P, fill(pickLine(guilty ? LINES[P].won : LINES[P].lost), c), at + 4);
  const mine = c.votes.find((v) => v.by === 'you');
  if (mine && isFriend(D)) {
    const DL = LINES[D];
    say(c, D, pickLine(mine.guilty ? DL.youVotedAgainst : DL.youVotedFor), at + 5, { to: 'you' });
  }

  if (guilty) {
    const sp = chooseSentence(c);
    c.sentence = { presetId: sp.id, title: sp.title, text: personalise(fill(sp.text, c), c), status: 'owed', rejected: 0, nudges: 0, revealed: false };
  } else {
    c.closedAt = at;
  }
}

/** The player presses the big button. Returns the verdict so the show can start. */
export function hearVerdict(id: string, now = Date.now()) {
  const c = S.cases[id];
  if (!c || c.verdict) return c?.verdict;
  applyVerdict(c, now);
  S.verdictsSeen++;
  if (S.verdictsSeen === 1) scheduleWorld(now);
  changed();
  return c.verdict;
}

/** The sentence has been read out; from here the bailiff is on the case. */
export function revealSentence(id: string, now = Date.now()) {
  const c = S.cases[id];
  if (!c?.sentence || c.sentence.revealed) return;
  c.sentence.revealed = true;
  c.sentence.revealedAt = now;
  c.feed.push({ id: uid(), at: now, who: 'judge', kind: 'note', text: `${fill(pickLine(JUDGE.sentenceIntro), c)}` });
  if (isFriend(c.defendant)) {
    schedule(c, now + (quick ? 1200 : d(5500)), 'bailiff');
    schedule(c, now + (quick ? 3000 : d(15000 + rnd() * 9000)), 'npcServe');
  } else {
    schedule(c, now + d(70000), 'bailiff');
  }
  changed();
}

// ---------- serving, proof, appeals ----------
export function appealOdds(c: Case): Record<AppealResult, number> {
  const margin = c.verdict ? c.verdict.g - c.verdict.n : 3;
  const overturned = Math.max(0.12, Math.min(0.42, 0.44 - 0.06 * margin));
  const backfire = Math.max(0.2, Math.min(0.5, 0.2 + 0.05 * margin));
  return { overturned, backfire, upheld: Math.max(0.05, 1 - overturned - backfire) };
}
export function rollAppeal(c: Case): AppealResult {
  const o = appealOdds(c);
  const r = rnd();
  return r < o.overturned ? 'overturned' : r < o.overturned + o.upheld ? 'upheld' : 'backfire';
}
function applyAppealResult(c: Case, result: AppealResult, at: number) {
  if (!c.sentence) return;
  c.sentence.appeal = result;
  if (result === 'overturned') {
    c.sentence.status = 'overturned';
    c.closedAt = at;
    c.pending = [];
    c.feed.push({ id: uid(), at, who: 'judge', kind: 'stamp', text: fill(pickLine(JUDGE.appealOverturned), c), stamp: 'overturned' });
  } else if (result === 'upheld') {
    c.feed.push({ id: uid(), at, who: 'judge', kind: 'stamp', text: fill(pickLine(JUDGE.appealUpheld), c), stamp: 'upheld' });
  } else {
    const who = isYouWord(c.defendant) ? 'You' : label(c.defendant);
    c.sentence.addOn = personalise(`${who} ${fill(pickLine(BACKFIRE), c).replace(/^[A-Z]/, (m) => m.toLowerCase())}`, c);
    c.feed.push({ id: uid(), at, who: 'judge', kind: 'stamp', text: fill(pickLine(JUDGE.appealBackfire), c), stamp: 'backfire' });
  }
  addGrudge(c.plaintiff, c.defendant, 0.5, c);
  remember(c.plaintiff, c.defendant, 'appealed', c, at);
}
/** The player appeals their own sentence. The wheel has already been spun in the UI. */
export function playerAppeal(id: string, result: AppealResult, now = Date.now()) {
  const c = S.cases[id];
  if (!c?.sentence || c.sentence.appeal) return;
  say(c, c.defendant, 'I appeal.', now - 1);
  applyAppealResult(c, result, now);
  changed();
}

function markServed(c: Case, at: number) {
  if (!c.sentence) return;
  c.sentence.status = 'served';
  c.sentence.servedAt = at;
  c.closedAt = at;
  c.pending = [];
  c.feed.push({ id: uid(), at, who: 'judge', kind: 'stamp', text: fill(pickLine(JUDGE.served), c), stamp: 'served' });
  addGrudge(c.plaintiff, c.defendant, -1, c);
  addGrudge(c.defendant, c.plaintiff, -0.5, c);
}

function stepNpcServe(c: Case, at: number, instant = false) {
  const s = c.sentence;
  if (!s || s.status !== 'owed') return;
  const D = c.defendant as FriendId;
  if (!quick && !s.appeal && s.rejected === 0 && rnd() < (instant ? 0.3 : 0.22)) {
    say(c, D, fill(pickLine(LINES[D].appeal), c), at);
    applyAppealResult(c, rollAppeal(c), at + 1);
    if (c.sentence?.status === 'owed' && !instant) schedule(c, at + d(11000), 'npcServe');
    return;
  }
  const preset = SENTENCES.find((x) => x.id === s.presetId);
  s.proofText = pickLine(preset?.proof, 'Done. It is done. Please stop looking at me.');
  s.status = 'proof';
  c.feed.push({ id: uid(), at, who: D, kind: 'proof', text: s.proofText });
  say(c, D, fill(pickLine(LINES[D].served), c), at + 1);
  if (isHuman(c.plaintiff) && s.rejected === 0) {
    say(c, 'bailiff', fill(pickLine(BAILIFF.delivered), c), at + 2);
    emit('toast', { who: 'bailiff', text: `${label(D)} says the sentence is served. Proof is in.`, caseId: c.id });
    emit('needsYou', c.id);
  } else if (isHuman(c.plaintiff)) {
    say(c, 'judge', 'The court accepts this one on your behalf. Let it go. You have won twice now.', at + 2);
    markServed(c, at + 3);
  } else if (!instant) {
    schedule(c, at + d(2600), 'npcAccept');
  }
}

export function acceptProof(id: string, now = Date.now()) {
  const c = S.cases[id];
  if (!c?.sentence || c.sentence.status !== 'proof') return;
  markServed(c, now);
  changed();
}
export function rejectProof(id: string, now = Date.now()) {
  const c = S.cases[id];
  if (!c?.sentence || c.sentence.status !== 'proof' || c.sentence.rejected > 0) return;
  c.sentence.rejected++;
  c.sentence.status = 'owed';
  say(c, c.plaintiff, 'Not good enough. Again, with feeling.', now);
  addGrudge(c.defendant, c.plaintiff, 1, c);
  remember(c.defendant, c.plaintiff, 'rejectedProof', c, now);
  schedule(c, now + d(9000), 'npcServe');
  changed();
}
/** The plaintiff lets it go. */
export function pardon(id: string, now = Date.now()) {
  const c = S.cases[id];
  if (!c?.sentence || c.sentence.status === 'served') return;
  c.sentence.status = 'pardoned';
  c.closedAt = now;
  c.pending = [];
  c.feed.push({ id: uid(), at: now, who: 'judge', kind: 'stamp', text: 'Pardoned by the plaintiff. The court pretends it is not moved.', stamp: 'pardoned' });
  addGrudge(c.defendant, c.plaintiff, -2);
  changed();
}
/** The player says they have done their time. */
export function submitProof(id: string, text: string, now = Date.now()) {
  const c = S.cases[id];
  if (!c?.sentence || c.sentence.status !== 'owed') return;
  c.sentence.status = 'proof';
  c.sentence.proofText = text;
  c.pending = [];
  c.feed.push({ id: uid(), at: now, who: c.defendant, kind: 'proof', text });
  say(c, 'bailiff', fill(pickLine(BAILIFF.delivered), c), now + 1);
  schedule(c, now + d(3200), 'npcAccept');
  changed();
}

// ---------- the player's part in a trial ----------
export function submitPlea(id: string, kind: PleaKind, text: string, now = Date.now()) {
  const c = S.cases[id];
  if (!c || c.plea || c.stage !== 'plea') return;
  const t = fill(text, c);
  c.plea = { kind, text: t };
  c.feed.push({ id: uid(), at: now, who: c.defendant, kind: 'plea', text: t, pleaKind: kind });
  schedule(c, now + d(1500), 'callJury');
  changed();
}
export function castVote(id: string, guilty: boolean, text: string, now = Date.now(), who: PersonId = 'you') {
  const c = S.cases[id];
  if (!c || c.stage !== 'jury' || !isHuman(who) || c.votes.some((v) => v.by === who) || !c.jurors.includes(who)) return;
  const t = fill(text, c);
  const sealed = isSealedJuror(c, who);
  c.votes.push({ by: who, guilty, text: t, at: now, sealed });
  c.feed.push({ id: uid(), at: now, who, kind: 'vote', text: t, guilty, sealed });
  if (allVoted(c) && !c.pending.some((p) => p.type === 'juryDone')) schedule(c, now + d(1200), 'juryDone');
  changed();
}
/** Somebody at the table has wandered off: they leave the jury rather than hold up the verdict. */
export function abstain(id: string, who: PersonId, now = Date.now()) {
  const c = S.cases[id];
  if (!c || c.stage !== 'jury' || !isHuman(who) || c.votes.some((v) => v.by === who)) return;
  c.jurors = c.jurors.filter((j) => j !== who);
  c.feed.push({ id: uid(), at: now, who: 'judge', kind: 'note', text: `${label(who)} abstains. The court notes it, and their absence.` });
  if (allVoted(c) && !c.pending.some((p) => p.type === 'juryDone')) schedule(c, now + d(900), 'juryDone');
  changed();
}
export function closingStatement(id: string, text: string, now = Date.now()) {
  const c = S.cases[id];
  if (!c || c.closingUsed || c.stage === 'done') return;
  c.closingUsed = true;
  say(c, c.plaintiff, fill(text, c), now);
  changed();
}
const OBJECTIONS = [
  'Objection! {J} has done far worse, and I have been too polite to bring it up.',
  'Objection. {J} was not even there. {J} was getting snacks.',
  'Objection: hearsay, heresy, and frankly, cheek.',
  'Objection! I move that {J} be removed from the jury for being right.',
  'Objection. On the grounds that I do not like where this is going.',
  'Objection! {J} is leading the jury. Away from me. Where it should be.',
];
const OVERRULED = [
  'Overruled. But noted, and enjoyed.',
  'Overruled. The court admires the volume, if not the law.',
  'Overruled. One objection per trial. That was it. Was it worth it?',
  'Overruled. The pigeon has heard better. From a pigeon.',
];
/** A human in the dock may object, once, to a juror who has just voted guilty out loud. It changes nothing. It feels great. */
export function canObject(c: Case): boolean {
  return c.stage === 'jury' && isHuman(c.defendant) && !c.rebutted && c.votes.some((v) => v.guilty && !v.sealed && isFriend(v.by));
}
export function objection(id: string, now = Date.now()) {
  const c = S.cases[id];
  if (!c || !canObject(c)) return;
  const v = [...c.votes].reverse().find((x) => x.guilty && !x.sealed && isFriend(x.by));
  if (!v) return;
  c.rebutted = true;
  c.feed.push({ id: uid(), at: now, who: c.defendant, kind: 'rebuttal', text: fill(pickLine(OBJECTIONS), c, { J: label(v.by) }) });
  say(c, 'judge', pickLine(OVERRULED), now + 1);
  changed();
}
/** Either side can drop it. The court records this as a hug. */
export function settleCase(id: string, now = Date.now()) {
  const c = S.cases[id];
  if (!c || c.stage === 'done') return;
  c.stage = 'done';
  c.outcome = 'settled';
  c.closedAt = now;
  c.pending = [];
  c.typing = undefined;
  c.feed.push({ id: uid(), at: now, who: 'judge', kind: 'stamp', text: fill(pickLine(JUDGE.settled), c), stamp: 'settled' });
  addGrudge(c.defendant, c.plaintiff, -1);
  addGrudge(c.plaintiff, c.defendant, -1);
  changed();
}
/** The off switch: the accused strikes the case from the record. No questions asked. */
export function sealCase(id: string, now = Date.now()) {
  const c = S.cases[id];
  if (!c) return;
  undoGrudges(c);
  c.stage = 'done';
  c.outcome = 'sealed';
  c.closedAt = now;
  c.pending = [];
  c.typing = undefined;
  c.sentence = undefined;
  c.verdict = undefined;
  c.votes = [];
  c.plea = undefined;
  c.evidence = { kind: 'none' };
  c.chip = 'Sealed';
  c.charge = 'Struck from the record';
  c.statute = '';
  c.thing = 'a sealed matter';
  c.crimeId = undefined;
  c.cat = 'vibes';
  c.jurors = [];
  c.feed = [{ id: uid(), at: now, who: 'judge', kind: 'stamp', text: pickLine(JUDGE.sealed), stamp: 'sealed' }];
  S.memories = S.memories.filter((m) => m.caseId !== id);
  changed();
}

/** If a case has nothing scheduled but is clearly waiting on the court (not on a person), set it moving again. */
function heal(c: Case, now: number): boolean {
  if (c.outcome === 'sealed' || c.outcome === 'settled') return false;
  if (c.stage === 'open') {
    schedule(c, now + d(600), c.feed.length ? 'callPlea' : 'open');
    return true;
  }
  if (c.stage === 'plea') {
    if (c.plea) schedule(c, now + d(900), 'callJury');
    else if (isFriend(c.defendant)) schedule(c, now + d(900), 'npcPlea');
    else return false;
    return true;
  }
  if (c.stage === 'jury') {
    if (c.jurors.some((j) => isFriend(j) && !c.votes.some((v) => v.by === j))) schedule(c, now + d(900), 'npcVote', 0);
    else if (allVoted(c)) schedule(c, now + d(700), 'juryDone');
    else return false;
    return true;
  }
  const st = c.sentence;
  if (c.stage === 'done' && st && st.revealed) {
    // (the old sentences still outstanding from before you arrived stay outstanding: that is their charm)
    if (st.status === 'owed' && isFriend(c.defendant) && !c.seeded) {
      schedule(c, now + d(9000), 'npcServe');
      return true;
    }
    if (st.status === 'proof' && (isHuman(c.defendant) || isFriend(c.plaintiff))) {
      schedule(c, now + d(2500), 'npcAccept');
      return true;
    }
  }
  return false;
}

// ---------- the clock ----------
export function tick(now = Date.now()): boolean {
  let did = false;
  for (const id of S.order) {
    const c = S.cases[id];
    if (!c) continue;
    let guard = 0;
    while (c.pending.length && c.pending[0].at <= now && guard++ < 40) {
      const p = c.pending.shift()!;
      try {
        process(c, p.type, p.n, p.at < now - 4000 ? now : p.at);
      } catch (e) {
        // a line that will not render must never stall a trial; the watchdog below picks the case back up
        if (typeof console !== 'undefined') console.warn('court hiccup', p.type, e);
      }
      did = true;
    }
    if (!c.pending.length && heal(c, now)) did = true;
  }
  let guard = 0;
  while (S.world.length && S.world[0].at <= now && guard++ < 10) {
    const p = S.world.shift()!;
    processWorld(p.type, now);
    did = true;
  }
  if (did) changed();
  return did;
}

// ---------- the world: eight friends with lives of their own ----------
function scheduleW(at: number, type: string) {
  S.world.push({ at, type });
  S.world.sort((a, b) => a.at - b.at);
}
function scheduleWorld(now: number) {
  if (!S.world.some((w) => w.type === 'sueYou')) scheduleW(now + d(38000), 'sueYou');
  if (!S.world.some((w) => w.type === 'juryDuty')) scheduleW(now + d(95000), 'juryDuty');
}
function weighted<T>(items: T[], w: (t: T) => number): T {
  const ws = items.map((i) => Math.max(0.01, w(i)));
  let r = rnd() * ws.reduce((a, b) => a + b, 0);
  for (let i = 0; i < items.length; i++) {
    r -= ws[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}
function crimeFor(cats: CrimeCat[] | undefined): CrimePreset {
  const recent = new Set(S.order.slice(0, 12).map((id) => S.cases[id].crimeId));
  let pool = CRIMES.filter((c) => (!cats || cats.includes(c.cat)) && !recent.has(c.id));
  if (!pool.length) pool = CRIMES.filter((c) => !cats || cats.includes(c.cat));
  if (!pool.length) pool = CRIMES;
  return pick(pool);
}

/** A friend takes the player to court. */
export function friendSuesYou(now = Date.now(), who?: FriendId, crimeId?: string): Case | undefined {
  const busy = S.order.some((id) => {
    const k = S.cases[id];
    if (k.defendant !== 'you' || k.outcome === 'sealed') return false;
    if (k.stage !== 'done') return true;
    // no pile-ons: nobody sues you while you still owe a sentence, unless you have sat on it for a good while
    const owing = k.sentence && (k.sentence.status === 'owed' || k.sentence.status === 'proof');
    return !!owing && now - (k.verdict?.at ?? now) < 8 * 60000;
  });
  if (busy) return undefined;
  const plaintiff = who ?? weighted(ALL_FRIENDS, (f) => FRIEND_BY_ID[f].litigious + 0.25 * Math.max(0, grudge(f, 'you')) + (openCaseAgainst(f, 'you') ? 0.4 : 0));
  const preset = (crimeId && CRIMES.find((c) => c.id === crimeId)) || crimeFor(rnd() < 0.7 ? FRIEND_BY_ID[plaintiff].harshOn : undefined);
  const useSketch = rnd() < 0.3;
  const c = makeCase(
    {
      ...chargeFromPreset(preset),
      plaintiff,
      defendant: 'you',
      chip: preset.chip,
      evidence: useSketch ? { kind: 'sketch', cat: preset.cat } : { kind: 'sentence', text: pick(preset.accuseYou) },
    },
    now,
    true,
  );
  schedule(c, now + d(300), 'open');
  emit('summons', c.id);
  return c;
}

/** Two friends go to court and the player gets jury duty. */
export function friendsGoToCourt(now = Date.now(), live = true): Case {
  const plaintiff = weighted(ALL_FRIENDS, (f) => FRIEND_BY_ID[f].litigious);
  const others = ALL_FRIENDS.filter((f) => f !== plaintiff && !openCaseAgainst(f));
  const defendant = weighted(others.length ? others : ALL_FRIENDS.filter((f) => f !== plaintiff), (f) => 0.3 + 0.35 * Math.max(0, grudge(plaintiff, f)) + (FRIEND_BY_ID[plaintiff].beefWith.includes(f) ? 0.5 : 0));
  const preset = crimeFor(FRIEND_BY_ID[defendant].commits);
  const kind = rnd();
  const c = makeCase(
    {
      ...chargeFromPreset(preset),
      plaintiff,
      defendant,
      chip: preset.chip,
      evidence: kind < 0.3 ? { kind: 'sketch', cat: preset.cat } : { kind: 'sentence', text: pick(preset.damning) },
    },
    now,
    live,
  );
  if (live) {
    schedule(c, now + d(300), 'open');
    emit('juryDuty', c.id);
  }
  return c;
}

function processWorld(type: string, now: number) {
  if (type === 'sueYou') {
    // let the player finish what they are in the middle of: nobody gets served while reading a verdict or inspecting proof
    const midSomething = S.order.some((id) => {
      const k = S.cases[id];
      const n = needsYou(k);
      if (n === 'verdict' || n === 'sentence' || n === 'proof' || n === 'plea' || n === 'vote') return true;
      // ...or still waiting to see a sentence they just won get served (Mo is quick the first minute or so)
      if (isHuman(k.plaintiff) && isFriend(k.defendant) && k.sentence?.status === 'owed' && !k.seeded && now - (k.sentence.revealedAt ?? k.verdict?.at ?? 0) < d(48000)) return true;
      // and not while a real person at the table is in the middle of their own case
      const guestCase = (k.plaintiff !== 'you' && isHuman(k.plaintiff)) || (k.defendant !== 'you' && isHuman(k.defendant));
      return guestCase && !isClosed(k) && now - (k.verdict?.at ?? now) < 4 * 60000;
    });
    if (midSomething) {
      scheduleW(now + d(14000), 'sueYou');
      return;
    }
    // and a case that closed a moment ago gets its moment (the SERVED stamp, the confetti) before the next summons
    const justClosed = !quick && S.order.some((id) => {
      const k = S.cases[id];
      return !!k && !!k.closedAt && now - k.closedAt < 9000;
    });
    if (justClosed) {
      scheduleW(now + 8000, 'sueYou');
      return;
    }
    const filed = friendSuesYou(now);
    scheduleW(now + (filed ? d(170000 + rnd() * 90000) : d(40000)), 'sueYou');
  } else if (type === 'juryDuty') {
    const waiting = S.order.filter((id) => {
      const c = S.cases[id];
      return c.stage !== 'done' && c.plaintiff !== 'you' && c.defendant !== 'you';
    }).length;
    if (waiting < 2) friendsGoToCourt(now, true);
    scheduleW(now + d(150000 + rnd() * 100000), 'juryDuty');
  }
}

/** Run a whole friends-only trial in one go (history, and things that happened while the app was shut). */
function resolveInstant(c: Case, at: number, fate: 'served' | 'owed' | 'natural' = 'natural') {
  let t = at;
  stepOpen(c, t);
  t += 60000;
  stepCallPlea(c, t);
  t += 90000;
  stepNpcPlea(c, t);
  t += 60000;
  stepCallJury(c, t);
  for (const j of c.jurors) {
    if (!isFriend(j)) continue;
    t += 120000 + Math.floor(rnd() * 600000);
    stepNpcVote(c, j, t);
  }
  c.jurors = c.jurors.filter((j) => isFriend(j));
  t += 300000;
  say(c, 'judge', fill(pickLine(JUDGE.verdictIntro), c), t);
  applyVerdict(c, t + 1000);
  if (c.sentence) {
    c.sentence.revealed = true;
    if (fate === 'owed') {
      say(c, 'bailiff', fill(pickLine(BAILIFF.nudgeFriend), c), t + 3600000);
      c.sentence.nudges = 1;
      return;
    }
    let guard = 0;
    let ts = t + 3600000 * (2 + Math.floor(rnd() * 20));
    while (c.sentence && c.sentence.status === 'owed' && guard++ < 3) {
      stepNpcServe(c, ts, true);
      ts += 3600000;
    }
    if (c.sentence && c.sentence.status === 'proof') markServed(c, ts);
  }
}

const HOUR = 3600000;
const DAY = 24 * HOUR;

/** The friends had lives before you turned up. This writes three weeks of them. */
export function seedHistory(now = Date.now()) {
  const keep = seed;
  reseed(20240607);
  for (const f of FRIENDS) for (const b of f.beefWith) S.grudge[gk(f.id, b)] = 2;
  const plan: [FriendId, FriendId, CrimeCat, number, ('served' | 'owed' | 'natural')?][] = [
    ['bea', 'dev', 'food', 23],
    ['priya', 'marcus', 'late', 21],
    ['kenji', 'ollie', 'borrowed', 19],
    ['wren', 'jo', 'home', 18],
    ['dev', 'bea', 'spoilers', 16],
    ['jo', 'kenji', 'vibes', 14],
    ['marcus', 'priya', 'texting', 12],
    ['bea', 'kenji', 'spoilers', 11],
    ['wren', 'dev', 'food', 9],
    ['priya', 'wren', 'promises', 8],
    ['ollie', 'dev', 'food', 6],
    ['jo', 'marcus', 'late', 5],
    ['kenji', 'bea', 'spoilers', 4],
    ['bea', 'ollie', 'borrowed', 3, 'owed'],
    ['priya', 'jo', 'home', 2],
    ['dev', 'marcus', 'texting', 1, 'owed'],
  ];
  const usedCrimes = new Set<string>();
  plan.forEach(([p, dft, cat, daysAgo, fate], i) => {
    const options = CRIMES.filter((c) => c.cat === cat && !usedCrimes.has(c.id));
    const preset = options[0] ?? CRIMES.filter((c) => c.cat === cat)[0] ?? CRIMES[0];
    usedCrimes.add(preset.id);
    const at = now - daysAgo * DAY - Math.floor(rnd() * 8 * HOUR);
    const c = makeCase(
      { ...chargeFromPreset(preset), plaintiff: p, defendant: dft, chip: preset.chip, evidence: i % 3 === 1 ? { kind: 'sketch', cat } : { kind: 'sentence', text: preset.damning[i % preset.damning.length] } },
      at,
      false,
    );
    c.seeded = true;
    resolveInstant(c, at, fate ?? 'served');
    if (i === 9) {
      // one of them used the off switch. The court asked no questions.
      const id = c.id;
      const keepNo = c.no;
      sealCaseQuiet(id, at + 2 * HOUR);
      S.cases[id].no = keepNo;
    }
  });
  S.used = [];
  reseed(keep);
}
function sealCaseQuiet(id: string, at: number) {
  const c = S.cases[id];
  undoGrudges(c);
  c.stage = 'done';
  c.outcome = 'sealed';
  c.closedAt = at;
  c.sentence = undefined;
  c.verdict = undefined;
  c.votes = [];
  c.plea = undefined;
  c.evidence = { kind: 'none' };
  c.chip = 'Sealed';
  c.charge = 'Struck from the record';
  c.statute = '';
  c.thing = 'a sealed matter';
  c.crimeId = undefined;
  c.cat = 'vibes';
  c.jurors = [];
  c.feed = [{ id: uid(), at, who: 'judge', kind: 'stamp', text: JUDGE.sealed[0], stamp: 'sealed' }];
  S.memories = S.memories.filter((m) => m.caseId !== id);
}

/** Called when the app opens: if you have been gone a while, the friends have been busy. */
export function catchUp(now = Date.now()) {
  const gap = S.lastOpen ? now - S.lastOpen : 0;
  if (S.verdictsSeen > 0 && gap > 40 * 60000) {
    const n = gap > 12 * HOUR ? 2 : 1;
    const ids: string[] = [];
    for (let i = 0; i < n; i++) {
      const at = now - Math.floor((gap * (i + 1)) / (n + 2));
      const c = friendsGoToCourt(at, false);
      resolveInstant(c, at, 'natural');
      // it all happened while you were away, so none of it is allowed to have happened in the future
      if (c.closedAt && c.closedAt > now) c.closedAt = now - 5 * 60000;
      if (c.verdict && c.verdict.at > now) c.verdict.at = now - 20 * 60000;
      ids.push(c.id);
    }
    S.away = { cases: ids };
    // and somebody has probably been stewing
    if (!S.world.some((w) => w.type === 'sueYou') || S.world[0].at > now + 20000) {
      S.world = S.world.filter((w) => w.type !== 'sueYou');
      scheduleW(now + 12000, 'sueYou');
    }
  }
  if (S.verdictsSeen > 0) scheduleWorld(now);
  S.lastOpen = now;
  // the archive is not infinite: after a long time the oldest closed cases are quietly shredded
  if (S.order.length > 140) {
    const keep = new Set(S.order.slice(0, 110));
    for (const id of S.order.slice(110)) {
      if (isClosed(S.cases[id])) delete S.cases[id];
      else keep.add(id);
    }
    S.order = S.order.filter((id) => keep.has(id) && S.cases[id]);
  }
}

// ---------- real people at the table ----------
export function addGuest(name: string, look: number): GuestId | null {
  const clean = name.trim().slice(0, 14);
  if (!clean || S.guests.length >= 9) return null;
  let n = 1;
  while (S.guests.some((g) => g.id === `g${n}`)) n++;
  const id = `g${n}` as GuestId;
  S.guests.push({ id, name: clean, look });
  changed();
  return id;
}
/** A real person's off switch: they, and every case that mentions them, are gone. */
export function removeGuest(id: PersonId) {
  const gone = new Set(S.order.filter((k) => S.cases[k].plaintiff === id || S.cases[k].defendant === id));
  gone.forEach((k) => {
    undoGrudges(S.cases[k]);
    delete S.cases[k];
  });
  // ballots they cast in other people's trials go too
  for (const k of S.order) {
    const c = S.cases[k];
    // a decided case keeps its count: their ballot stays, but with no name on it ("Somebody who left")
    if (!c || c.verdict || c.stage === 'ready') continue;
    c.votes = c.votes.filter((v) => v.by !== id);
    c.jurors = c.jurors.filter((j) => j !== id);
    c.feed = c.feed.filter((f) => f.who !== id);
  }
  S.order = S.order.filter((k) => !gone.has(k));
  S.memories = S.memories.filter((m) => m.holder !== id && m.about !== id && !gone.has(m.caseId));
  for (const k of Object.keys(S.grudge)) if (k.startsWith(`${id}>`) || k.endsWith(`>${id}`)) delete S.grudge[k];
  S.guests = S.guests.filter((g) => g.id !== id);
  changed();
}

// ---------- questions the screens ask ----------
export type Need = 'plea' | 'vote' | 'verdict' | 'sentence' | 'proof' | 'owe' | null;
export function needsYou(c: Case): Need {
  if (c.stage === 'plea' && isHuman(c.defendant) && !c.plea) return 'plea';
  if (nextHumanJuror(c)) return 'vote';
  if (c.stage === 'ready') return 'verdict';
  if (c.sentence && !c.sentence.revealed) return 'sentence';
  if (c.sentence?.status === 'proof' && isHuman(c.plaintiff) && isFriend(c.defendant)) return 'proof';
  if (c.sentence?.status === 'owed' && isHuman(c.defendant)) return 'owe';
  return null;
}
export function isClosed(c: Case): boolean {
  if (c.stage !== 'done') return false;
  if (c.sentence && (c.sentence.status === 'owed' || c.sentence.status === 'proof')) return false;
  return true;
}
/** A plaintiff's words, in quotation marks unless they brought their own. */
export function quoted(chip: string): string {
  return /["“”]/.test(chip) ? chip : `“${chip}.”`;
}
export function caseTitle(c: Case): string {
  return `${label(c.plaintiff)} v. ${label(c.defendant)}`;
}
export function docketNo(c: Case): string {
  return `TC-${String(c.no).padStart(4, '0')}`;
}
export function ago(at: number, now = Date.now()): string {
  const s = Math.max(0, now - at) / 1000;
  if (s < 50) return 'just now';
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  const dd = Math.round(s / 86400);
  return dd === 1 ? 'yesterday' : `${dd} days ago`;
}
