import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { ME_LOOKS, ROSTER } from './data/roster';
import { CHARGE_INDEX } from './data/charges';
import type {
  AppealOutcome,
  CaseRecord,
  Evidence,
  Me,
  Sentence,
  Settings,
  State,
  VerdictKind,
} from './types';

const STORAGE_KEY = 'docket.state.v3';
const ME_ID = 'you';

const defaultSettings: Settings = {
  sound: true,
  haptics: true,
  kindness: true,
  showHud: true,
};

export type FileCaseInput = {
  chargeId?: string;
  chargeTitle: string;
  article: string;
  severity: 1 | 2 | 3;
  defendantId: string;
  evidence?: Evidence;
  statement: string;
  plaintiffId?: string;
  filedByCourt?: boolean;
};

export type CourtAction =
  | { type: 'hydrate'; state: State }
  | { type: 'file'; payload: { case: CaseRecord } }
  | { type: 'plea'; caseId: string; kind: 'guilty' | 'innocent' | 'silent'; text: string }
  | { type: 'comment'; caseId: string; friendId: string; text: string; vote: VerdictKind | null }
  | { type: 'vote'; caseId: string; friendId: string; vote: VerdictKind }
  | { type: 'verdict'; caseId: string; guilty: boolean; line: string }
  | { type: 'sentence'; caseId: string; sentence: Sentence }
  | { type: 'appeal'; caseId: string; outcome: AppealOutcome; note: string; sentence?: Sentence }
  | { type: 'serve'; caseId: string }
  | { type: 'forgive'; caseId: string }
  | { type: 'note'; caseId: string; friendId: string; text: string }
  | { type: 'status'; caseId: string; status: CaseRecord['status'] }
  | { type: 'settings'; patch: Partial<Settings> }
  | { type: 'me'; patch: Partial<Me> }
  | { type: 'reset' };

function patchCase(
  state: State,
  caseId: string,
  fn: (c: CaseRecord) => CaseRecord
): State {
  return { ...state, cases: state.cases.map((c) => (c.id === caseId ? fn(c) : c)) };
}

export function reducer(state: State, action: CourtAction): State {
  switch (action.type) {
    case 'hydrate':
      return action.state;
    case 'file':
      return {
        ...state,
        firstRun: false,
        counter: state.counter + 1,
        cases: [action.payload.case, ...state.cases],
      };
    case 'plea':
      return patchCase(state, action.caseId, (c) => ({
        ...c,
        status: 'in_trial',
        plea: { kind: action.kind, text: action.text, ts: Date.now() },
      }));
    case 'comment':
      return patchCase(state, action.caseId, (c) => ({
        ...c,
        comments: [
          ...c.comments,
          {
            id: `${action.caseId}-${action.friendId}-${c.comments.length}`,
            friendId: action.friendId,
            text: action.text,
            vote: action.vote,
            ts: Date.now(),
          },
        ],
      }));
    case 'vote':
      return patchCase(state, action.caseId, (c) => ({
        ...c,
        votes: { ...c.votes, [action.friendId]: action.vote },
      }));
    case 'verdict':
      return patchCase(state, action.caseId, (c) => {
        const guiltyVotes = Object.values(c.votes).filter((v) => v === 'guilty').length;
        const innocentVotes = Object.values(c.votes).filter((v) => v === 'innocent').length;
        return {
          ...c,
          status: 'sentencing',
          verdict: {
            guilty: action.guilty,
            guiltyVotes,
            innocentVotes,
            line: action.line,
            ts: Date.now(),
          },
        };
      });
    case 'sentence':
      return patchCase(state, action.caseId, (c) => ({
        ...c,
        status: 'serving',
        sentence: { ...action.sentence, served: false, ts: Date.now() },
      }));
    case 'appeal':
      return patchCase(state, action.caseId, (c) => ({
        ...c,
        status: action.outcome === 'acquitted' ? 'closed' : 'serving',
        appeal: {
          ts: Date.now(),
          outcome: action.outcome,
          note: action.note,
          sentence: action.sentence,
        },
        sentence:
          action.outcome === 'acquitted'
            ? undefined
            : action.sentence
              ? { ...action.sentence, served: false, ts: Date.now() }
              : c.sentence,
      }));
    case 'serve':
      return patchCase(state, action.caseId, (c) =>
        c.sentence
          ? {
              ...c,
              status: 'closed',
              sentence: { ...c.sentence, served: true, servedOn: Date.now() },
              forgiven: true,
            }
          : c
      );
    case 'forgive':
      return patchCase(state, action.caseId, (c) => ({ ...c, forgiven: true }));
    case 'note':
      return patchCase(state, action.caseId, (c) => ({
        ...c,
        notes: [...(c.notes ?? []), { friendId: action.friendId, text: action.text, ts: Date.now() }],
      }));
    case 'status':
      return patchCase(state, action.caseId, (c) => ({ ...c, status: action.status }));
    case 'settings':
      return { ...state, settings: { ...state.settings, ...action.patch } };
    case 'me':
      return { ...state, me: { ...state.me, ...action.patch } };
    case 'reset':
      return makeInitialState();
    default:
      return state;
  }
}

function makeInitialState(): State {
  return {
    version: 3,
    me: { name: 'You', look: ME_LOOKS[0] },
    cases: [],
    settings: defaultSettings,
    firstRun: true,
    counter: 0,
  };
}
function seedCases(): CaseRecord[] {
  const now = Date.now();
  const day = 86400000;
  const c = CHARGE_INDEX;
  const base = makeInitialState();
  const mk = (partial: Partial<CaseRecord> & { id: string; number: string }): CaseRecord => ({
    chargeId: undefined,
    chargeTitle: 'Unnamed Charge',
    article: '',
    severity: 1,
    plaintiffId: 'you',
    defendantId: 'marcus',
    evidence: { kind: 'words', text: 'No further detail was offered.' },
    statement: '',
    status: 'filed',
    createdAt: now,
    comments: [],
    votes: {},
    ...partial,
  });

  const cases: CaseRecord[] = [
    mk({
      id: 'seed-1',
      number: 'DKT-0041',
      chargeId: 'lastslice',
      chargeTitle: c['lastslice']?.title ?? 'The Taking of the Last Slice',
      article: c['lastslice']?.article ?? 'Article 4 of the Kitchen Compact',
      severity: 2,
      plaintiffId: 'nia',
      defendantId: ME_ID,
      evidence: { kind: 'words', text: 'The slice was there. Then it was not. There were crumbs.' },
      statement: 'There was one slice. There are now crumbs. That is the whole case.',
      status: 'filed',
      createdAt: now - 3600_000 * 5,
      opened: true,
    }),
    mk({
      id: 'seed-2',
      number: 'DKT-0039',
      chargeId: 'charger',
      chargeTitle: c['charger']?.title ?? 'Unlawful Retention of a Charging Cable',
      article: c['charger']?.article ?? 'The Standing Order (Cables)',
      severity: 3,
      plaintiffId: 'dee',
      defendantId: 'tomas',
      evidence: { kind: 'words', text: 'It has been on his keyring since March.' },
      statement: 'He has had my charger since March and calls it "in circulation".',
      status: 'serving',
      createdAt: now - day * 9,
      verdict: { guilty: true, guiltyVotes: 6, innocentVotes: 2, line: 'The court finds the cable guilty.', ts: now - day * 8 },
      sentence: {
        text: 'Hand over the charger. Immediately. In person. With a witness.',
        severity: 3,
        durationDays: 7,
        serviceTask: 'Tomas must produce the charger at the next gathering, in front of one other person.',
        alternatives: ['Tomas may buy a replacement charger and keep the old one as a museum piece.'],
        served: false,
        ts: now - day * 8,
      },
      comments: [
        { id: 's2-1', friendId: 'otis', text: 'Precedent: the 2023 fridge case. The cable was never returned.', vote: 'guilty', ts: 0 },
        { id: 's2-2', friendId: 'wren', text: 'He did say it was "in circulation". That is not the same as "returned".', vote: 'guilty', ts: 0 },
        { id: 's2-3', friendId: 'rusty', text: 'I have seen the keyring. It is a crime scene.', vote: 'guilty', ts: 0 },
      ],
    }),
    mk({
      id: 'seed-3',
      number: 'DKT-0034',
      chargeId: 'onmyway',
      chargeTitle: c['onmyway']?.title ?? "Excessive Use of 'On My Way'",
      article: c['onmyway']?.article ?? 'The Hallway Act, Section 2',
      severity: 3,
      plaintiffId: 'otis',
      defendantId: 'priya',
      evidence: { kind: 'words', text: 'Timestamped: 19:04 "on my way". Arrival: 19:41.' },
      statement: 'She said on my way from the shower. The shower lasted 37 minutes.',
      status: 'closed',
      createdAt: now - day * 21,
      verdict: { guilty: true, guiltyVotes: 7, innocentVotes: 1, line: 'The court finds the phrase guilty.', ts: now - day * 20 },
      sentence: {
        text: 'Say "on my way" in the group chat and then arrive within four minutes. Twice.',
        severity: 2,
        durationDays: 7,
        serviceTask: 'Two on-my-way promises must be kept to the minute.',
        alternatives: ['Priya may stop using the phrase entirely, which the court will accept.'],
        served: true,
        servedOn: now - day * 13,
        ts: now - day * 20,
      },
      comments: [
        { id: 's3-1', friendId: 'kit', text: 'I laughed. Sorry. I am laughing again.', vote: 'guilty', ts: 0 },
        { id: 's3-2', friendId: 'dee', text: 'The shower does not take 37 minutes. I timed it once.', vote: 'guilty', ts: 0 },
      ],
    }),
    mk({
      id: 'seed-4',
      number: 'DKT-0028',
      chargeId: 'replyall',
      chargeTitle: c['replyall']?.title ?? 'Unauthorised Reply-All',
      article: c['replyall']?.article ?? 'Article 9 of the Good Neighbour Compact',
      severity: 1,
      plaintiffId: 'rusty',
      defendantId: 'sabine',
      evidence: { kind: 'words', text: 'Forty-one people received the apology. Nobody had asked.' },
      statement: 'She apologised to the entire group chat for something she did to one person.',
      status: 'closed',
      createdAt: now - day * 30,
      verdict: { guilty: false, guiltyVotes: 2, innocentVotes: 6, line: 'The court finds no harm done.', ts: now - day * 29 },
      comments: [
        { id: 's4-1', friendId: 'marcus', text: 'Nobody minded the email. We all forwarded it.', vote: 'innocent', ts: 0 },
        { id: 's4-2', friendId: 'nia', text: 'Reply-all is just love with admin.', vote: 'innocent', ts: 0 },
      ],
    }),
  ];
  return cases;
}

type CourtContextValue = {
  state: State;
  dispatch: React.Dispatch<CourtAction>;
  ready: boolean;
  fileCase: (input: FileCaseInput) => CaseRecord;
  resetCourt: () => void;
};

const CourtContext = createContext<CourtContextValue | null>(null);

export function CourtProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, makeInitialState);
  const [ready, setReady] = useState(false);
  const hydrated = useRef(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      let next: State | null = null;
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as State;
          if (parsed && parsed.version === 3 && Array.isArray(parsed.cases)) {
            next = { ...parsed, settings: { ...defaultSettings, ...parsed.settings } };
          }
        }
      } catch {
        next = null;
      }
      if (!next) {
        next = { ...makeInitialState(), cases: seedCases() };
      }
      if (!alive) return;
      dispatch({ type: 'hydrate', state: next });
      hydrated.current = true;
      setReady(true);
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated.current) return;
    const t = setTimeout(() => {
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
    }, 250);
    return () => clearTimeout(t);
  }, [state]);

  const fileCase = useCallback(
    (input: FileCaseInput) => {
    const id = `c${Date.now().toString(36)}${Math.floor(Math.random() * 999)}`;
    const caseRecord: CaseRecord = {
      id,
      number: `DKT-${String(state.counter + 1).padStart(4, '0')}`,
      chargeId: input.chargeId,
      chargeTitle: input.chargeTitle,
      article: input.article,
      severity: input.severity,
      plaintiffId: input.plaintiffId ?? ME_ID,
      defendantId: input.defendantId,
      evidence: input.evidence ?? { kind: 'words', text: 'No evidence was attached. The court is not amused.' },
      statement: input.statement,
      status: 'filed',
      createdAt: Date.now(),
      filedByCourt: input.filedByCourt,
      comments: [],
      votes: {},
    };
    dispatch({ type: 'file', payload: { case: caseRecord } });
    return caseRecord;
    },
    [state.counter]
  );

  const resetCourt = useCallback(() => {
    dispatch({ type: 'reset' });
  }, []);

  const value = useMemo(
    () => ({ state, dispatch, ready, fileCase, resetCourt }),
    [state, ready, fileCase, resetCourt]
  );

  return <CourtContext.Provider value={value}>{children}</CourtContext.Provider>;
}

export function useCourt() {
  const ctx = useContext(CourtContext);
  if (!ctx) throw new Error('useCourt must be used inside CourtProvider');
  return ctx;
}

export { ME_ID, makeInitialState, seedCases };
