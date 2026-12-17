import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { CONTENT } from '@/content';
import { fill } from '@/content/fill';
import { CAST, FEUDS, ORDER, START_GRUDGES } from '@/data/cast';
import { makeFace } from '@/art/faces';
import { classify, makeTitle, lastNoun } from '@/engine/classify';
import {
  APPEAL_STYLES, backfireSentence, computeVotes, makeSentence, npcPlea, pickMitigation, pickSentenceT, rollAppeal, rollPress,
} from '@/engine/court';
import { Rng, clamp } from '@/engine/rng';
import { nameOf, unresolvedGrudges } from '@/engine/world';
import { IS_FILM } from '@/film/flag';
import type { Category, FriendId, Plea, PersonId, VoteKind } from '@/types';
import { FRIEND_IDS } from '@/types';
import { seedState, VERSION } from './seed';
import type {
  AppealRec, CaseRec, Evidence, FeedItem, Grudge, PressResult, RecordEntry, SentenceRec, State,
} from './model';

const KEY = 'pettifog.state.v1';
const MIN = 60e3;

/* ───────────── tiny store ───────────── */

let state: State = seedState(Date.now(), 'boot');
let hydrated = false;
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const getState = () => state;
function commit(next: State) {
  state = next;
  listeners.forEach((l) => l());
  persistSoon();
}
export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore(subscribe, () => sel(state), () => sel(state));
}
export function useHydrated(): boolean {
  return useSyncExternalStore(subscribe, () => hydrated, () => hydrated);
}

let persistTimer: ReturnType<typeof setTimeout> | null = null;

/** Photos live in the saved state as small data URIs; keep only the newest few so the saved blob stays small. */
function compactForStorage(s: State): State {
  const photoCases = s.caseOrder.filter((id) => s.cases[id]?.evidence.some((e) => e.kind === 'photo' && e.uri));
  if (photoCases.length <= 12) return s;
  const drop = new Set(photoCases.slice(12));
  const cases = { ...s.cases };
  for (const id of drop) {
    const c = cases[id];
    cases[id] = { ...c, evidence: c.evidence.map((e) => (e.kind === 'photo' ? { kind: 'exhibit' as const, exhibit: c.exhibit } : e)) };
  }
  return { ...s, cases };
}

export function flushPersist() {
  if (IS_FILM || !hydrated) return;
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = null;
  AsyncStorage.setItem(KEY, JSON.stringify(compactForStorage(state))).catch(() => {});
}

function persistSoon() {
  if (IS_FILM) return;
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(flushPersist, 500);
}

export async function hydrate(): Promise<void> {
  const now = Date.now();
  if (IS_FILM) {
    state = seedState(now, 'film');
    state.sim.nextServedAt = now + 3600e3;
    state.sim.nextJuryAt = now + 3600e3;
    state.sim.nextBuzzAt = now + 3600e3;
    // film: a fixed, friendly opening state
    hydrated = true;
    listeners.forEach((l) => l());
    return;
  }
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as State;
      if (parsed && parsed.v === VERSION && parsed.cases && parsed.rel) {
        state = parsed;
        state.sim.lastTickAt = Math.min(state.sim.lastTickAt, now);
      }
    } else {
      state = seedState(now, 'p' + now);
    }
  } catch {
    state = seedState(now, 'p' + now);
  }
  hydrated = true;
  listeners.forEach((l) => l());
}

/* ───────────── helpers ───────────── */

let uid = 0;
let filmIdUsed = false;
function nextId(s: State, prefix: string, now: number) {
  uid++;
  // film mode replays one hand-picked case (see scripts/film-seed.ts): Dev denies, the press cracks him, 6-3 guilty
  if (IS_FILM && prefix === 'c' && !filmIdUsed) {
    filmIdUsed = true;
    return 'cfilm26';
  }
  return `${prefix}${now.toString(36)}${(s.sim.counter + uid).toString(36)}`;
}
function addFeed(feed: FeedItem[], item: Omit<FeedItem, 'id' | 'read'> & { read?: boolean }, now: number): FeedItem[] {
  const f: FeedItem = { id: 'f' + now.toString(36) + feed.length + Math.floor(Math.random() * 1e4).toString(36), read: false, ...item };
  return [f, ...feed].slice(0, 80);
}
const titleCase = (t: string) => t.replace(/^The\s+/i, 'the ');

export const feedText = {
  fmt: fill,
};

/* ───────────── actions ───────────── */

export type FileResult = { ok: true; id: string } | { ok: false; reason: 'snack'; defendant: FriendId };

export const actions = {
  /* --- me --- */
  setName(name: string) {
    const n = name.trim().slice(0, 14) || 'You';
    commit({ ...state, me: { ...state.me, name: n } });
  },
  setFace(face: State['me']['face']) {
    commit({ ...state, me: { ...state.me, face } });
  },
  setSetting(k: keyof State['settings'], v: boolean) {
    commit({ ...state, settings: { ...state.settings, [k]: v } });
  },
  setFlag(k: keyof State['flags'], v = true) {
    commit({ ...state, flags: { ...state.flags, [k]: v } });
  },
  resetAll() {
    const now = Date.now();
    commit(seedState(now, 'p' + now));
  },

  /* --- filing --- */
  canFileAgainst(defendant: FriendId, now = Date.now()): boolean {
    const recent = (state.filedAgainst[defendant] ?? []).filter((t) => now - t < 30 * MIN);
    return recent.length < 2;
  },

  fileCase(input: { defendant: FriendId; text: string; presetId?: string; evidence: Evidence[]; now?: number }): FileResult {
    const now = input.now ?? Date.now();
    if (!actions.canFileAgainst(input.defendant, now)) return { ok: false, reason: 'snack', defendant: input.defendant };
    const s = state;
    const preset = input.presetId ? CONTENT.CRIMES.find((c) => c.id === input.presetId) : undefined;
    const text = input.text.trim();
    const cl = preset ? { category: preset.category, exhibit: preset.exhibit } : classify(text);
    const id = nextId(s, 'c', now);
    const rng = new Rng(id + ':file');
    const evidence = [...input.evidence];
    if (!evidence.some((e) => e.kind === 'text')) evidence.unshift({ kind: 'text', text });
    const c: CaseRec = {
      id, createdAt: now, plaintiff: 'you', defendant: input.defendant, role: 'plaintiff', status: 'trial',
      chargeText: text, title: preset?.title ?? makeTitle(text), category: cl.category, thing: preset?.thing ?? lastNoun(text),
      exhibit: cl.exhibit, presetId: preset?.id, evidence,
    };
    const np = npcPlea(s, c, rng);
    c.plea = np.plea;
    c.defense = np.line;
    const filed = (s.filedAgainst[input.defendant] ?? []).filter((t) => now - t < 30 * MIN);
    commit({
      ...s,
      cases: { ...s.cases, [id]: c },
      caseOrder: [id, ...s.caseOrder],
      flags: { ...s.flags, firstCaseFiled: true },
      filedAgainst: { ...s.filedAgainst, [input.defendant]: [...filed, now] },
      sim: { ...s.sim, counter: s.sim.counter + 1 },
    });
    return { ok: true, id };
  },

  /* --- trial inputs --- */
  setPlea(caseId: string, plea: Plea, defense: string) {
    const c = state.cases[caseId];
    if (!c) return;
    commit({ ...state, cases: { ...state.cases, [caseId]: { ...c, plea, defense } } });
  },
  press(caseId: string, promptId: PressResult['prompt']): PressResult | null {
    const c = state.cases[caseId];
    if (!c) return null;
    const res = rollPress(state, c, promptId, new Rng(caseId + ':press' + promptId));
    commit({ ...state, cases: { ...state.cases, [caseId]: { ...c, press: res } } });
    return res;
  },
  castVote(caseId: string, vote: VoteKind, comment: string) {
    const c = state.cases[caseId];
    if (!c) return;
    commit({ ...state, cases: { ...state.cases, [caseId]: { ...c, youVote: vote, youComment: comment } } });
  },

  /** All inputs are in: the jury votes, the verdict is reached, sentence + relationships are settled. Unrevealed until the game show plays. */
  deliberate(caseId: string, nowIn?: number) {
    const s0 = state;
    const c = s0.cases[caseId];
    if (!c || c.votes) return;
    const now = nowIn ?? Date.now();
    const rng = new Rng(caseId + ':jury');
    const { votes, verdict } = computeVotes(s0, c, rng);
    const margin = Math.abs(2 * verdict.g - verdict.n);
    const sentences = { ...s0.sentences };
    let sentenceId: string | undefined;
    let frivolousSentenceId: string | undefined;
    let mitigation: string | undefined;
    if (verdict.guilty) {
      const t = pickSentenceT(c, rng, margin);
      const rec = makeSentence(s0, c, c.defendant, c.plaintiff, t, 'main', 's', now);
      sentences[rec.id] = rec;
      sentenceId = rec.id;
      mitigation = pickMitigation(s0, c.defendant, rng);
    } else if (verdict.n - verdict.g >= 7 || rng.chance(0.3)) {
      const t = rng.pick(CONTENT.SENTENCES_FRIVOLOUS);
      const rec = makeSentence(s0, c, c.plaintiff, c.defendant, t, 'frivolous', 'f', now);
      sentences[rec.id] = rec;
      frivolousSentenceId = rec.id;
      mitigation = pickMitigation(s0, c.plaintiff, rng);
    }
    const nc: CaseRec = { ...c, votes, verdict, sentenceId, frivolousSentenceId, mitigation, status: 'decided', decidedAt: now };
    const entry: RecordEntry = {
      id: nextId(s0, 'r', now), who: c.defendant, by: c.plaintiff, category: c.category, title: c.title, thing: c.thing,
      outcome: verdict.guilty ? 'guilty' : 'acquitted', at: now, caseId,
    };

    // relationships
    const rel = { ...s0.rel };
    const bump = (f: PersonId, d: number, grudge?: Omit<Grudge, 'id' | 'at'>) => {
      if (f === 'you') return;
      const r = rel[f];
      rel[f] = {
        affinity: clamp(r.affinity + d, -1, 1),
        grudges: grudge ? [...r.grudges, { ...grudge, id: 'g' + now.toString(36) + f + r.grudges.length, at: now }] : r.grudges,
      };
    };
    let feed = s0.feed;
    const P = nameOf(s0, c.plaintiff);
    const D = nameOf(s0, c.defendant);
    if (c.role === 'plaintiff') {
      if (verdict.guilty && c.plea !== 'guilty') {
        const gt = fill(new Rng(caseId + ':gb').pick(CONTENT.FEED.grudgeBorn), { who: D, grudge: titleCase(c.title) });
        feed = addFeed(feed, { at: now + 1, kind: 'grudge', who: c.defendant, text: gt, caseId, read: false }, now);
      }
      if (verdict.guilty) bump(c.defendant, c.plea === 'guilty' ? -0.04 : -0.12, c.plea === 'guilty' ? undefined : { text: titleCase(c.title), category: c.category, kind: 'conviction', caseId });
      else bump(c.defendant, 0.06);
      for (const v of votes) bump(v.juror, (v.vote === 'guilty') === verdict.guilty ? 0.02 : -0.02);
    } else if (c.role === 'defendant') {
      if (verdict.guilty) bump(c.plaintiff, 0.05);
      else bump(c.plaintiff, -0.1, { text: `losing ${titleCase(c.title)}`, category: c.category, kind: 'conviction', caseId });
    } else {
      const y = c.youVote;
      const against: PersonId = y === 'guilty' ? c.defendant : c.plaintiff;
      const forWho: PersonId = y === 'guilty' ? c.plaintiff : c.defendant;
      const decisive = (y === 'guilty') === verdict.guilty;
      bump(against, decisive ? -0.1 : -0.05, decisive && margin <= 3 ? { text: `your vote on ${P}'s ${titleCase(c.title).replace(/^the /, '')}`, category: c.category, kind: 'vote', caseId } : undefined);
      bump(forWho, 0.06);
      if (against !== 'you' && margin <= 5) {
        const complaint = fill(new Rng(caseId + ':gv').pick(CONTENT.GRUDGE_ABOUT_VOTE[against as FriendId]), {
          who: against === c.defendant ? 'me' : nameOf(s0, c.defendant),
          vote: y === 'guilty' ? 'guilty' : 'not guilty',
        });
        feed = addFeed(feed, { at: now + 1, kind: 'grudge', who: against, text: complaint, caseId, read: false }, now);
      }
      const t = fill(rngPick(CONTENT.FEED.verdictOnOthers, rng), { P, D, n: `${verdict.g}-${verdict.n - verdict.g}` });
      feed = addFeed(feed, { at: now, kind: 'verdict', who: c.plaintiff, text: t, caseId, read: true }, now);
    }
    commit({
      ...s0,
      cases: { ...s0.cases, [caseId]: nc },
      sentences,
      record: [entry, ...s0.record],
      rel,
      feed,
    });
  },

  markRevealed(caseId: string) {
    const c = state.cases[caseId];
    if (!c || c.revealed) return;
    commit({ ...state, cases: { ...state.cases, [caseId]: { ...c, revealed: true } } });
  },

  /** the mercy cord: strike the case from the record, no score, no grudge */
  recess(caseId: string) {
    const s = state;
    const c = s.cases[caseId];
    if (!c) return;
    const sentences = { ...s.sentences };
    for (const id of [c.sentenceId, c.frivolousSentenceId]) if (id && sentences[id]) delete sentences[id];
    // undo the record entry + give a little love
    const record = s.record.filter((r) => r.caseId !== caseId);
    const rel = { ...s.rel };
    for (const f of FRIEND_IDS) {
      const g = rel[f].grudges.filter((x) => x.caseId !== caseId);
      if (g.length !== rel[f].grudges.length) rel[f] = { ...rel[f], grudges: g };
    }
    commit({ ...s, cases: { ...s.cases, [caseId]: { ...c, status: 'recess', recessBy: 'you', sentenceId: undefined, frivolousSentenceId: undefined, revealed: true } }, sentences, record, rel });
  },

  /* --- sentences --- */
  serveSentence(sentenceId: string, proof?: Evidence, now = Date.now()) {
    const s = state;
    const sen = s.sentences[sentenceId];
    if (!sen || sen.status !== 'pending') return null;
    const c = s.cases[sen.caseId];
    const rel = { ...s.rel };
    let feed = s.feed;
    const about = sen.about;
    if (sen.owner === 'you' && about !== 'you') {
      const f = about as FriendId;
      rel[f] = {
        affinity: clamp(rel[f].affinity + 0.08, -1, 1),
        grudges: rel[f].grudges.map((g) => (g.caseId === sen.caseId || g.kind === 'unserved' ? { ...g, resolved: true } : g)),
      };
      const rng = new Rng(sentenceId + ':served');
      const line = fill(rng.pick(CONTENT.SERVED_REACTIONS[f]), { D: nameOf(s, 'you'), sentence: sen.short });
      feed = addFeed(feed, { at: now, kind: 'sentence', who: f, text: line, caseId: sen.caseId, sentenceId, read: true }, now);
      feed = addFeed(feed, { at: now, kind: 'info', text: fill(rng.pick(CONTENT.FEED.youServed), { sentence: sen.short }), read: true }, now);
    }
    commit({
      ...s,
      sentences: { ...s.sentences, [sentenceId]: { ...sen, status: 'served', servedAt: now, proof } },
      rel,
      feed,
      cases: c ? s.cases : s.cases,
    });
    return sen;
  },

  npcServe(sentenceId: string, now = Date.now()) {
    const s = state;
    const sen = s.sentences[sentenceId];
    if (!sen || sen.status !== 'pending' || sen.owner === 'you') return;
    const rng = new Rng(sentenceId + ':npc');
    const who = sen.owner as FriendId;
    const caption = fill(rng.pick(CONTENT.PROOF_CAPTIONS), { D: nameOf(s, who), sentence: sen.short });
    const opener = fill(rng.pick(CONTENT.SERVE_OPENERS[who]), { D: nameOf(s, who), sentence: sen.short });
    const proof: Evidence = { kind: 'exhibit', exhibit: s.cases[sen.caseId]?.exhibit ?? 'generic', text: caption };
    let feed = addFeed(s.feed, { at: now, kind: 'sentence', who, text: opener, caseId: sen.caseId, sentenceId, read: false }, now);
    commit({ ...s, sentences: { ...s.sentences, [sentenceId]: { ...sen, status: 'served', servedAt: now, proof, proofCaption: caption } }, feed });
  },

  /* --- appeals --- */
  fileAppeal(caseId: string, ground: string, style: AppealRec['style'], custom: boolean, now = Date.now()): AppealRec | null {
    const s = state;
    const c = s.cases[caseId];
    if (!c || c.appeal || !c.sentenceId) return null;
    const rng = new Rng(caseId + ':appeal');
    const rec = rollAppeal(s, c, style, ground, custom, rng, now);
    const sentences = { ...s.sentences };
    const orig = sentences[c.sentenceId];
    let cases = { ...s.cases };
    let feed = s.feed;
    const extra: SentenceRec[] = [];
    if (rec.outcome === 'overturned' && orig) {
      sentences[orig.id] = { ...orig, status: 'commuted' };
    } else if (rec.outcome === 'reduced' && orig) {
      sentences[orig.id] = { ...orig, status: 'commuted' };
      const tiny = rng.pick(CONTENT.SENTENCES_ANY.filter((t) => t.effort === 'tiny').concat(CONTENT.SENTENCES_ANY));
      extra.push(makeSentence(s, c, orig.owner, orig.about, tiny, 'reduced', 'r', now));
    } else if (rec.outcome === 'backfire' && rec.backfireKind && orig) {
      if (rec.backfireKind === 'crossclaim' && c.plaintiff !== 'you') {
        const id = nextId(s, 'c', now);
        const cc: CaseRec = {
          id, createdAt: now, plaintiff: c.plaintiff, defendant: 'you', role: 'defendant', status: 'served',
          chargeText: 'Appealed. Over ' + c.thing + '. Out loud. In a court.', title: 'The Appeal Affair', category: 'manners', thing: 'the appeal',
          exhibit: 'generic', evidence: [{ kind: 'text', text: 'Appealed. Over ' + c.thing + '.' }],
          plaintiffLine: fill(rng.pick(CONTENT.PLAINTIFF_STATEMENTS[c.plaintiff as FriendId]), { D: nameOf(s, 'you'), thing: 'the appeal' }),
          fromGrudge: 'your appeal',
        };
        cases = { ...cases, [id]: cc };
        feed = addFeed(feed, { at: now, kind: 'served', who: c.plaintiff, text: `${nameOf(s, c.plaintiff)} has filed a cross-claim.`, caseId: id }, now);
        s.caseOrder = [id, ...s.caseOrder];
      } else {
        const t = backfireSentence(rec.backfireKind === 'crossclaim' ? 'contempt' : rec.backfireKind, rng, c, orig);
        if (t) extra.push(makeSentence(s, c, orig.owner, orig.about, t, rec.backfireKind === 'doubled' ? 'doubled' : 'contempt', 'x', now));
      }
    }
    for (const e of extra) sentences[e.id] = e;
    cases = { ...cases, [caseId]: { ...cases[caseId], appeal: rec } };
    const rel = { ...s.rel };
    if (rec.outcome === 'backfire' && c.plaintiff !== 'you') {
      const f = c.plaintiff as FriendId;
      rel[f] = { ...rel[f], affinity: clamp(rel[f].affinity - 0.05, -1, 1) };
    }
    commit({ ...s, cases, sentences, rel, feed });
    return rec;
  },

  /** film: a friend serves you papers right now (optionally a specific friend / exhibit) */
  forceServed(opts?: { plaintiff?: FriendId; exhibit?: string }) {
    const now = Date.now();
    const s = state;
    const sim = { ...s.sim, counter: s.sim.counter + 1 };
    const c = makeServedCase(s, new Rng('forced' + sim.counter), now, sim, opts);
    if (!c) return;
    const op = fill(new Rng(c.id).pick(CONTENT.NEW_CASE_OPENERS[c.plaintiff as FriendId]), { thing: c.thing, title: c.title, D: nameOf(s, 'you'), P: CAST[c.plaintiff as FriendId].name });
    commit({
      ...s,
      cases: { ...s.cases, [c.id]: c },
      caseOrder: [c.id, ...s.caseOrder],
      feed: addFeed(s.feed, { at: now, kind: 'served', who: c.plaintiff, text: op, caseId: c.id }, now),
      sim,
    });
  },

  /* --- feed --- */
  markFeedRead() {
    if (!state.feed.some((f) => !f.read)) return;
    commit({ ...state, feed: state.feed.map((f) => (f.read ? f : { ...f, read: true })) });
  },
  pushInfo(text: string, who?: PersonId, kind: FeedItem['kind'] = 'info', extra: Partial<FeedItem> = {}) {
    commit({ ...state, feed: addFeed(state.feed, { at: Date.now(), kind, who, text, ...extra }, Date.now()) });
  },

  /* --- the living world --- */
  tick(nowIn?: number): { newFeed: number } {
    const now = nowIn ?? Date.now();
    let s = state;
    const rng = new Rng('tick' + now + s.sim.counter);
    let changed = false;
    let feed = s.feed;
    let cases = s.cases;
    let caseOrder = s.caseOrder;
    let sim = { ...s.sim };
    let sentences = s.sentences;
    const before = feed.length;

    const pendingServed = Object.values(cases).filter((c) => c.status === 'served').length;
    const openJury = Object.values(cases).filter((c) => c.status === 'jury').length;

    // a friend serves you papers
    if (now >= sim.nextServedAt && pendingServed < 2 && s.flags.firstCaseFiled !== undefined) {
      const c = makeServedCase({ ...s, cases, rel: s.rel }, rng, now, sim);
      if (c) {
        cases = { ...cases, [c.id]: c };
        caseOrder = [c.id, ...caseOrder];
        const op = fill(rng.pick(CONTENT.NEW_CASE_OPENERS[c.plaintiff as FriendId]), { thing: c.thing, title: c.title, D: nameOf(s, 'you'), P: nameOf(s, c.plaintiff) });
        feed = addFeed(feed, { at: now, kind: 'served', who: c.plaintiff, text: op, caseId: c.id }, now);
        changed = true;
      }
      sim.nextServedAt = now + (90 + rng.int(150)) * 1000;
      sim.counter++;
    }
    // friends take each other to court
    if (now >= sim.nextJuryAt && openJury < 3) {
      const c = makeJuryCase({ ...s, cases }, rng, now, sim);
      if (c) {
        cases = { ...cases, [c.id]: c };
        caseOrder = [c.id, ...caseOrder];
        changed = true;
      }
      sim.nextJuryAt = now + (50 + rng.int(110)) * 1000;
      sim.counter++;
    }
    // friends sometimes appeal their own sentences, and appeals can backfire for them too
    for (const sen of Object.values(sentences)) {
      if (sen.status === 'pending' && sen.owner !== 'you' && sen.kind === 'main' && sen.nags === 0 && now - sen.createdAt > 22e3 && rng.chance(0.14)) {
        const who = sen.owner as FriendId;
        const r3 = new Rng(sen.id + ':fappeal');
        const outcome = r3.pick(['upheld', 'upheld', 'backfire', 'backfire', 'reduced'] as const);
        const base = fill(r3.pick(CONTENT.FEED.appealedNpc), { D: nameOf(s, who) });
        sentences = { ...sentences, [sen.id]: { ...sen, nags: 1 } };
        if (outcome === 'backfire') {
          const t = r3.pick(CONTENT.SENTENCES_CONTEMPT);
          const c0 = cases[sen.caseId];
          if (c0) {
            const extra = makeSentence(s, c0, who, sen.about, t, 'contempt', 'x', now);
            sentences = { ...sentences, [extra.id]: extra };
            feed = addFeed(feed, { at: now, kind: 'appeal', who, text: `${base} It backfired. New sentence: ${extra.short}.`, caseId: sen.caseId, read: false }, now);
          }
        } else {
          feed = addFeed(feed, { at: now, kind: 'appeal', who, text: `${base} ${outcome === 'upheld' ? 'Upheld. The gavel was unmoved.' : 'Slightly reduced. The Judge was in a mood.'}`, caseId: sen.caseId, read: false }, now);
        }
        changed = true;
      }
    }
    // friends serve their sentences
    for (const sen of Object.values(sentences)) {
      if (sen.status === 'pending' && sen.owner !== 'you') {
        const delay = (35 + (sen.id.length * 7) % 55) * 1000;
        if (now - sen.createdAt > delay) {
          const who = sen.owner as FriendId;
          const r2 = new Rng(sen.id + ':npc');
          const caption = fill(r2.pick(CONTENT.PROOF_CAPTIONS), { D: nameOf(s, who), sentence: sen.short });
          const opener = fill(r2.pick(CONTENT.SERVE_OPENERS[who]), { D: nameOf(s, who), sentence: sen.short });
          const proof: Evidence = { kind: 'exhibit', exhibit: cases[sen.caseId]?.exhibit ?? 'generic', text: caption };
          sentences = { ...sentences, [sen.id]: { ...sen, status: 'served', servedAt: now, proof, proofCaption: caption } };
          feed = addFeed(feed, { at: now, kind: 'sentence', who, text: opener, caseId: sen.caseId, sentenceId: sen.id }, now);
          changed = true;
        }
      }
    }
    // friends follow up on YOUR sentences (never meanly, never forever)
    for (const sen of Object.values(sentences)) {
      if (sen.status !== 'pending' || sen.owner !== 'you' || sen.about === 'you') continue;
      const c = cases[sen.caseId];
      if (!c?.revealed) continue;
      const last = sen.lastNagAt ?? sen.createdAt;
      const gap = sen.nags === 0 ? 55e3 : sen.nags < 3 ? 100e3 : 6 * 3600e3; // a few nudges per visit, one more each time you come back
      if (now - last > gap) {
        const f = sen.about as FriendId;
        const lines = CONTENT.NAGS[f][Math.min(sen.nags, 2)];
        const r2 = new Rng(sen.id + ':nag' + sen.nags);
        feed = addFeed(feed, { at: now, kind: 'nag', who: f, text: fill(r2.pick(lines), { D: nameOf(s, 'you'), sentence: sen.short }), caseId: sen.caseId, sentenceId: sen.id }, now);
        sentences = { ...sentences, [sen.id]: { ...sen, nags: sen.nags + 1, lastNagAt: now } };
        changed = true;
      }
      // after a long, long time the court lets it go with a warm pardon
      if (now - sen.createdAt > 6 * 864e5) {
        sentences = { ...sentences, [sen.id]: { ...sentences[sen.id], status: 'lapsed' } };
        changed = true;
      }
    }
    // ambient gossip
    if (now >= sim.nextBuzzAt) {
      const a = rng.pick(FRIEND_IDS);
      const b = rng.pick(FEUDS.filter((f) => f.a === a || f.b === a).map((f) => (f.a === a ? f.b : f.a)).concat(FRIEND_IDS.filter((x) => x !== a)));
      const text = fill(rng.pick(CONTENT.TICKER), { who: CAST[a].name, D: CAST[b].name, thing: rng.pick(CONTENT.CRIMES).thing });
      feed = addFeed(feed, { at: now, kind: 'info', who: a, text, read: true }, now);
      sim.nextBuzzAt = now + (120 + rng.int(180)) * 1000;
      changed = true;
    }
    sim.lastTickAt = now;
    if (changed || feed !== s.feed) {
      commit({ ...s, cases, caseOrder, sentences, feed, sim });
    } else if (sim.nextServedAt !== s.sim.nextServedAt || sim.nextJuryAt !== s.sim.nextJuryAt || sim.nextBuzzAt !== s.sim.nextBuzzAt) {
      commit({ ...s, sim });
    }
    return { newFeed: feed.length - before };
  },
};

function rngPick<T>(arr: T[], rng: Rng): T {
  return rng.pick(arr);
}

/* ───────────── NPC-made cases ───────────── */

function makeServedCase(s: State, rng: Rng, now: number, sim: State['sim'], ov?: { plaintiff?: FriendId; exhibit?: string }): CaseRec | null {
  const taken = new Set(Object.values(s.cases).filter((c) => c.status === 'served').map((c) => c.plaintiff));
  const cands = FRIEND_IDS.filter((f) => !taken.has(f));
  if (!cands.length) return null;
  const plaintiff = ov?.plaintiff ?? rng.weighted(cands, (f) => 1 + unresolvedGrudges(s, f).length * 2.5 + Math.max(0, -s.rel[f].affinity) * 3);
  const gr = unresolvedGrudges(s, plaintiff);
  const peev = CAST[plaintiff].peeves;
  const cat: Category = gr.length && rng.chance(0.4) ? gr[0].category : rng.pick(peev);
  const pool = ov?.exhibit ? CONTENT.CRIMES.filter((c) => c.exhibit === ov.exhibit) : CONTENT.CRIMES.filter((c) => c.category === cat);
  const preset = pool.length ? rng.pick(pool) : rng.pick(CONTENT.CRIMES);
  const id = 'c' + now.toString(36) + (sim.counter + 100).toString(36);
  const D = nameOf(s, 'you');
  return {
    id, createdAt: now, plaintiff, defendant: 'you', role: 'defendant', status: 'served',
    chargeText: preset.text, title: preset.title, category: preset.category, thing: preset.thing, exhibit: preset.exhibit, presetId: preset.id,
    evidence: [{ kind: 'text', text: preset.text }, { kind: 'exhibit', exhibit: preset.exhibit }],
    plaintiffLine: fill(rng.pick(CONTENT.PLAINTIFF_STATEMENTS[plaintiff]), { D, P: CAST[plaintiff].name, thing: preset.thing }),
    fromGrudge: gr.length ? gr[0].text : undefined,
  };
}

function makeJuryCase(s: State, rng: Rng, now: number, sim: State['sim']): CaseRec | null {
  let plaintiff: FriendId;
  let defendant: FriendId;
  let cat: Category;
  const feud = rng.chance(0.55) ? rng.pick(FEUDS) : null;
  if (feud) {
    const flip = rng.chance(0.5);
    plaintiff = flip ? feud.a : feud.b;
    defendant = flip ? feud.b : feud.a;
    cat = feud.category;
  } else {
    plaintiff = rng.pick(FRIEND_IDS);
    defendant = rng.pick(FRIEND_IDS.filter((f) => f !== plaintiff));
    cat = rng.chance(0.6) ? rng.pick(CAST[defendant].proneTo) : rng.pick(CAST[plaintiff].peeves);
  }
  const open = Object.values(s.cases).filter((c) => c.status === 'jury');
  if (open.some((c) => c.plaintiff === plaintiff && c.defendant === defendant)) return null;
  const used = new Set(open.map((c) => c.presetId));
  const pool = CONTENT.CRIMES.filter((c) => c.category === cat && !used.has(c.id));
  const preset = pool.length ? rng.pick(pool) : rng.pick(CONTENT.CRIMES);
  const id = 'c' + now.toString(36) + (sim.counter + 500).toString(36);
  const c: CaseRec = {
    id, createdAt: now, plaintiff, defendant, role: 'juror', status: 'jury',
    chargeText: preset.text, title: preset.title, category: preset.category, thing: preset.thing, exhibit: preset.exhibit, presetId: preset.id,
    evidence: [{ kind: 'text', text: preset.text }, { kind: 'exhibit', exhibit: preset.exhibit }],
  };
  const np = npcPlea(s, c, rng);
  c.plea = np.plea;
  c.defense = np.line;
  c.plaintiffLine = fill(rng.pick(CONTENT.PLAINTIFF_STATEMENTS[plaintiff]), { D: CAST[defendant].name, P: CAST[plaintiff].name, thing: preset.thing });
  return c;
}

/** exported for the film director / first-run seeding */
export function seedOpeningCases() {
  const s = state;
  const now = Date.now();
  const rng = new Rng('opening');
  let cases = s.cases;
  let order = s.caseOrder;
  const sim = { ...s.sim };
  for (let i = 0; i < 2; i++) {
    const c = makeJuryCase({ ...s, cases }, rng, now - i * 1000, sim);
    if (c) {
      cases = { ...cases, [c.id]: c };
      order = [c.id, ...order];
      sim.counter++;
    }
  }
  commit({ ...s, cases, caseOrder: order, sim: { ...sim, nextJuryAt: now + 70e3 } });
}

if (typeof window !== 'undefined' && typeof __DEV__ !== 'undefined' && __DEV__) (window as any).__pet = { actions, getState };

export { APPEAL_STYLES };
export const ALL_ORDER = ORDER;
