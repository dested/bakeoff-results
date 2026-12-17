import { useCallback, useEffect, useState } from 'react';
import { storage, COURT_STORAGE_KEY } from './storage';
import {
  Case,
  CourtState,
  Evidence,
  Friend,
  FRIENDS,
  ME,
  ME_ID,
  createCase,
  findFriend,
  juryFor,
  newCaseId,
  pleaFor,
  sentenceFor,
  voteFor,
} from './friends-and-cases';

export type { Case, Evidence, Friend, CourtState };
export { FRIENDS, ME, ME_ID, createCase, findFriend, juryFor, newCaseId, pleaFor, sentenceFor, voteFor };

let state: CourtState = {
  me: ME,
  friends: FRIENDS,
  cases: [],
  activeCaseId: null,
  soundOn: true,
  film: { active: false, step: 0 },
};

const listeners = new Set<(s: CourtState) => void>();
let loaded = false;

function emit() {
  listeners.forEach((fn) => fn(state));
}

export function getState(): CourtState {
  return state;
}

export async function loadState(): Promise<void> {
  if (loaded) return;
  loaded = true;
  try {
    const saved = await storage.get<CourtState>(COURT_STORAGE_KEY);
    if (saved) {
      state = { ...state, ...saved, friends: saved.friends || FRIENDS, cases: saved.cases || [], me: saved.me || ME };
    }
  } catch {
    // seed state is fine
  }
  emit();
}

async function persist() {
  try {
    await storage.set(COURT_STORAGE_KEY, state);
  } catch {
    // ignore
  }
}

function set(partial: Partial<CourtState>) {
  state = { ...state, ...partial };
  emit();
  persist();
}

export function addFriendGrudge(friendId: string, targetId: string, reason: string) {
  const f = state.friends.find((x) => x.id === friendId);
  if (!f) return;
  const already = f.grudges.some((g) => g.targetId === targetId);
  if (!already) {
    f.grudges.push({ targetId, reason });
  }
  set({ friends: [...state.friends] });
}

export function createCaseAndFile({
  accuserId,
  defendantId,
  charge,
  evidence,
}: {
  accuserId: string;
  defendantId: string;
  charge: string;
  evidence: Evidence;
}) {
  const c = createCase({ accuserId, defendantId, charge, evidence });
  state.cases.unshift(c);
  state.activeCaseId = c.id;
  emit();
  persist();
  return c;
}

export function setPlea(caseId: string, plea: Case['plea'], text: string) {
  const c = state.cases.find((x) => x.id === caseId);
  if (!c) return;
  c.plea = plea;
  c.pleaText = text;
  c.status = 'pleaded';
  set({ cases: [...state.cases] });
}

export function addVote(caseId: string, vote: { friendId: string; guilty: boolean; comment: string }) {
  const c = state.cases.find((x) => x.id === caseId);
  if (!c) return;
  if (c.votes.some((v) => v.friendId === vote.friendId)) return;
  c.votes.push(vote);
  if (c.votes.length >= juryFor(c).length) {
    c.status = 'verdict';
    const guilty = c.votes.filter((v) => v.guilty).length > c.votes.length / 2;
    c.verdict = guilty ? 'guilty' : 'not-guilty';
    const s = sentenceFor(c.charge, guilty);
    c.sentence = s.sentence;
    c.sentenceNote = s.note;
  }
  set({ cases: [...state.cases] });
}

export function setStatus(caseId: string, status: any) {
  const c = state.cases.find((x) => x.id === caseId);
  if (!c) return;
  c.status = status;
  set({ cases: [...state.cases] });
}

export function deliverVerdict(caseId: string) {
  const c = state.cases.find((x) => x.id === caseId);
  if (!c) return;
  const guilty = c.votes.filter((v) => v.guilty).length > c.votes.length / 2;
  c.verdict = guilty ? 'guilty' : 'not-guilty';
  const s = sentenceFor(c.charge, guilty);
  c.sentence = s.sentence;
  c.sentenceNote = s.note;
  c.status = 'sentenced';
  set({ cases: [...state.cases] });
}

export function serveSentence(caseId: string) {
  const c = state.cases.find((x) => x.id === caseId);
  if (!c) return;
  c.sentenceStatus = 'served';
  c.status = 'served';
  // grudges: loser holds grudge against winner
  if (c.verdict === 'guilty') {
    const loser = findFriend(c.defendantId);
    const winner = findFriend(c.accuserId);
    if (loser && winner) {
      loser.grudges.push({ targetId: winner.id, reason: `Lost the case: "${c.charge}"` });
      addFriendGrudge(winner.id, loser.id, `Won against them: "${c.charge}"`);
    }
  }
  set({ cases: [...state.cases], friends: [...state.friends] });
}

export function appeal(caseId: string) {
  const c = state.cases.find((x) => x.id === caseId);
  if (!c || c.appealed) return;
  c.appealed = true;
  const roll = Math.random();
  if (roll < 0.4) {
    c.appealResult = 'granted';
    c.verdict = 'not-guilty';
    c.sentence = 'Case thrown out on appeal. Walk free.';
    c.sentenceStatus = 'served';
    c.status = 'dismissed';
  } else if (roll < 0.75) {
    c.appealResult = 'denied';
    c.sentenceStatus = 'pending';
    c.status = 'sentenced';
  } else {
    c.appealResult = 'backfire';
    c.sentence = 'Appeal backfired: sentence doubled. Serve both.';
    c.sentenceStatus = 'pending';
    c.status = 'sentenced';
  }
  set({ cases: [...state.cases] });
}

export function setFilm(active: boolean, step = 0) {
  state.film = { active, step };
  emit();
}

export function filmStep(step: number) {
  state.film.step = step;
  emit();
}

export function setSoundOn(on: boolean) {
  state.soundOn = on;
  set({ soundOn: on });
}

export function useStore() {
  const [s, setS] = useState<CourtState>(state);
  useEffect(() => {
    const fn = (s: CourtState) => setS(s);
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, []);
  const memo = useCallback(() => s, [s]);
  return memo();
}
