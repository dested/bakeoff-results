import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { byId, CAST, DAMNING_LINES } from './data';
import { appealFor, computeVotes, filmAppeal, filmVotes, makeCase, pleaLineFor, seedState, sentenceFor, spawnNpcCase, verdictFor } from './engine';
import { CaseItem, Evidence, State } from './types';

const KEY = 'petty.court.v3';

export const isFilm = Platform.OS === 'web' && typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('film') === '1';

type Ctx = {
  state: State;
  fileCase: (crimeId: string, defendantId: string, evidence: Evidence) => string;
  setPlea: (id: string, plea: 'guilty' | 'not_guilty' | 'fifth', line?: string) => void;
  castVote: (id: string, guilty: boolean) => void;
  resolve: (id: string) => void;
  appeal: (id: string) => void;
  serve: (id: string, proof: string) => void;
  nudge: (id: string) => void;
  dismiss: (id: string) => void;
  wipe: () => void;
  setMuted: (v: boolean) => void;
  rulesSeen: () => void;
};

const StoreCtx = createContext<Ctx | null>(null);

export function useStore() {
  const v = useContext(StoreCtx);
  if (!v) throw new Error('Store missing');
  return v;
}

function nowLine(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>(() => seedState());
  const hydrated = useRef(false);

  useEffect(() => {
    (async () => {
      if (isFilm) {
        setState(seedState());
        hydrated.current = true;
        return;
      }
      try {
        const raw = Platform.OS === 'web' ? window.localStorage.getItem(KEY) : await AsyncStorage.getItem(KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as State;
          if (parsed && Array.isArray(parsed.cases) && parsed.grudges) {
            const s = { ...seedState(), ...parsed };
            s.openCount = (s.openCount || 0) + 1;
            const spawn = spawnNpcCase(s);
            if (!s.muted && spawn && Date.now() - (s.lastSpawn || 0) > 45000) {
              s.cases = [spawn.case, ...s.cases];
              s.grudges = spawn.grudges;
              s.memory = spawn.memory;
              s.lastSpawn = Date.now();
            }
            setState(s);
          }
        }
      } catch (e) {
        // a corrupt record just starts a fresh court, quietly
      }
      hydrated.current = true;
    })();
  }, []);

  useEffect(() => {
    if (!hydrated.current || isFilm) return;
    const raw = JSON.stringify(state);
    try {
      if (Platform.OS === 'web') window.localStorage.setItem(KEY, raw);
      else AsyncStorage.setItem(KEY, raw);
    } catch (e) { /* no room in the filing cabinet */ }
  }, [state]);

  const patch = useCallback((id: string, fn: (c: CaseItem, s: State) => Partial<CaseItem>, extra?: (s: State, c: CaseItem) => Partial<State>) => {
    setState((s) => {
      const c = s.cases.find((x) => x.id === id);
      if (!c) return s;
      const updated = { ...c, ...fn(c, s) };
      const cases = s.cases.map((x) => x.id === id ? updated : x);
      return extra ? { ...s, cases, ...extra(s, updated) } : { ...s, cases };
    });
  }, []);

  const fileCase = useCallback((crimeId: string, defendantId: string, evidence: Evidence): string => {
    const id = 'case-' + Math.random().toString(36).slice(2, 9);
    setState((s) => {
      const no = '№ ' + String(45 + s.cases.length).padStart(4, '0');
      const base = makeCase({ id, caseNo: no, crimeId, plaintiffId: 'you', defendantId, evidence, filedBy: 'you' });
      const c = { ...base, votes: isFilm ? filmVotes(base) : computeVotes(base, s.grudges), pleaLine: pleaLineFor(base) };
      return { ...s, cases: [c, ...s.cases], memory: ['You filed ' + no + ' at ' + nowLine() + '. It felt good.', ...s.memory].slice(0, 8) };
    });
    return id;
  }, []);

  const setPlea = useCallback((id: string, plea: 'guilty' | 'not_guilty' | 'fifth', line?: string) => {
    patch(id, (c) => ({ plea, pleaLine: line || (c.defendantId === 'you' ? (plea === 'guilty' ? 'Guilty. I would like the record to show I was hungry.' : plea === 'fifth' ? 'I plead the fifth and I plead the fries.' : 'Not guilty, and I have a witness who is also me.') : c.pleaLine) }));
  }, [patch]);

  const castVote = useCallback((id: string, guilty: boolean) => {
    patch(id, (c) => ({
      votes: [...c.votes.filter((v) => v.jurorId !== 'you'), {
        jurorId: 'you', guilty,
        comment: guilty ? 'I know how this looks. Guilty.' : 'I believe in reasonable doubt and snacks.',
      }],
    }));
  }, [patch]);

  const resolve = useCallback((id: string) => {
    setState((s) => {
      const c = s.cases.find((x) => x.id === id);
      if (!c || c.verdict) return s;
      const verdict = verdictFor(c);
      const sentence = verdict === 'guilty' ? sentenceFor(c) : null;
      const grudges = { ...s.grudges };
      const memory = [...s.memory];
      if (c.defendantId !== 'you' && verdict === 'guilty') {
        grudges[c.defendantId] = Math.min(5, (grudges[c.defendantId] || 0) + 1);
        memory.unshift(byId(c.defendantId).name.split(' ')[0] + ' will remember ' + c.caseNo + '. Fondly. Mostly.');
      }
      if (c.defendantId === 'you' && verdict === 'not_guilty' && c.plaintiffId !== 'you') {
        grudges[c.plaintiffId] = Math.max(0, (grudges[c.plaintiffId] || 0) - 1);
        memory.unshift('The court let you off. ' + byId(c.plaintiffId).name.split(' ')[0] + ' is writing it down anyway.');
      }
      memory.unshift(verdict === 'guilty' ? c.caseNo + ': GUILTY. The bench was not surprised.' : c.caseNo + ': NOT GUILTY. The defendant is insufferable about it.');
      const updated: CaseItem = { ...c, verdict, sentence };
      return { ...s, cases: s.cases.map((x) => x.id === id ? updated : x), grudges, memory: memory.slice(0, 8) };
    });
  }, []);

  const appeal = useCallback((id: string) => {
    patch(id, (c) => {
      const a = isFilm ? filmAppeal() : appealFor(c);
      return { appeal: a.result, appealLine: a.line, sentence: a.result === 'reduced' && c.sentence ? { ...c.sentence, title: 'ONE SINCERE APOLOGY', detail: 'Say sorry out loud, in the group chat, and mean it a little.', due: 'Before the group chat moves on', stamp: 'APPEAL GRANTED' } : a.result === 'enhanced' && c.sentence ? { ...c.sentence, title: c.sentence.upgradeTitle, detail: c.sentence.upgradeDetail } : c.sentence };
    }, (s, c) => c.appeal === 'enhanced' && c.plaintiffId !== 'you' ? {
      grudges: { ...s.grudges, [c.plaintiffId]: Math.min(5, (s.grudges[c.plaintiffId] || 0) + 1) },
      memory: ['The appeal backfired. Everyone saw it.', ...s.memory].slice(0, 8),
    } : {});
  }, [patch]);

  const serve = useCallback((id: string, proof: string) => {
    patch(id, (c) => ({ served: true, servedProof: proof, servedAt: Date.now() }), (s, c) => ({
      grudges: Object.fromEntries(Object.entries(s.grudges).map(([k, v]) => [k, Math.max(0, v - (c.defendantId === 'you' ? 1 : 0))])),
      memory: [c.defendantId === 'you' ? 'You served ' + c.caseNo + '. The court noticed, and softened.' : byId(c.defendantId).name.split(' ')[0] + ' served ' + c.caseNo + '. Grudges were quietly reduced.', ...s.memory].slice(0, 8),
    }));
  }, [patch]);

  const nudge = useCallback((id: string) => {
    patch(id, (c) => ({ nudges: c.nudges + 1 }), (s) => ({ memory: ['The bailiff has been sent. Again.', ...s.memory].slice(0, 8) }));
  }, [patch]);

  const dismiss = useCallback((id: string) => { patch(id, () => ({ dismissed: true })); }, [patch]);
  const wipe = useCallback(() => setState(seedState()), []);
  const setMuted = useCallback((v: boolean) => setState((s) => ({ ...s, muted: v })), []);
  const rulesSeen = useCallback(() => setState((s) => ({ ...s, seenRules: true })), []);

  return <StoreCtx.Provider value={{ state, fileCase, setPlea, castVote, resolve, appeal, serve, nudge, dismiss, wipe, setMuted, rulesSeen }}>{children}</StoreCtx.Provider>;
}

export function useCase(id: string): CaseItem | undefined {
  const { state } = useStore();
  return state.cases.find((c) => c.id === id);
}
