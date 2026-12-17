import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
} from 'react';
import { crimes, pardonLines, pickSentence, sentenceById } from './content';
import type { Case, Draft, Evidence, JurorVote, Verdict, Vote } from './types';
import { friends, PLAYER_ID } from './world';

const STORAGE_KEY = 'petty-court-v1';

export type State = {
  playerName: string;
  cases: Case[];
  draft: Draft;
  grudges: Record<string, number>;
  served: number;
  filed: number;
  dismissed: number;
  seenIntro: boolean;
  film: boolean;
};

const emptyDraft: Draft = {
  category: null,
  crimeId: null,
  title: '',
  charge: '',
  accusedId: null,
  evidence: null,
};

export const initialState: State = {
  playerName: 'You',
  cases: [],
  draft: emptyDraft,
  grudges: {},
  served: 0,
  filed: 0,
  dismissed: 0,
  seenIntro: false,
  film: false,
};

export type Action =
  | { type: 'hydrate'; state: State }
  | { type: 'set_name'; name: string }
  | { type: 'draft_category'; category: Draft['category'] }
  | { type: 'draft_crime'; crimeId: string }
  | { type: 'draft_accused'; accusedId: string }
  | { type: 'draft_evidence'; evidence: Evidence | null }
  | { type: 'draft_reset' }
  | { type: 'file_case'; caseId: string; at: number }
  | { type: 'set_phase'; caseId: string; phase: Case['phase'] }
  | { type: 'set_plea'; caseId: string; plea: string }
  | { type: 'add_vote'; caseId: string; vote: JurorVote }
  | { type: 'set_verdict'; caseId: string; verdict: Verdict; sentenceId: string }
  | { type: 'tick_serving'; caseId: string }
  | { type: 'finish_serving'; caseId: string }
  | { type: 'pardon'; caseId: string }
  | { type: 'appeal'; caseId: string; result: 'worse' | 'same' | 'mercy' }
  | { type: 'dismiss_intro' }
  | { type: 'set_film'; on: boolean }
  | { type: 'seed_case'; c: Case }
  | { type: 'seed_npc' }
  | { type: 'reset_all' };

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'hydrate':
      return { ...state, ...action.state, film: state.film };
    case 'set_name':
      return { ...state, playerName: action.name };
    case 'draft_category':
      return {
        ...state,
        draft: {
          ...emptyDraft,
          category: action.category,
          crimeId: null,
          title: '',
          charge: '',
          accusedId: state.draft.accusedId,
        },
      };
    case 'draft_crime': {
      const crime = crimes.find((c) => c.id === action.crimeId);
      return {
        ...state,
        draft: {
          ...state.draft,
          crimeId: action.crimeId,
          title: crime?.title ?? '',
          charge: crime?.charge ?? '',
          category: crime?.category ?? state.draft.category,
        },
      };
    }
    case 'draft_accused':
      return { ...state, draft: { ...state.draft, accusedId: action.accusedId } };
    case 'draft_evidence':
      return { ...state, draft: { ...state.draft, evidence: action.evidence } };
    case 'draft_reset':
      return { ...state, draft: emptyDraft };
    case 'file_case': {
      const d = state.draft;
      const crime = crimes.find((c) => c.id === d.crimeId);
      const newCase: Case = {
        id: action.caseId,
        createdAt: action.at,
        category: crime?.category ?? 'social',
        crimeId: d.crimeId ?? 'story_thief',
        title: d.title || crime?.title || 'A petty crime',
        charge: d.charge || crime?.charge || 'The court is unclear on the details but the vibes are bad.',
        plaintiffId: PLAYER_ID,
        accusedId: d.accusedId ?? 'priya',
        evidence: d.evidence,
        phase: 'filed',
        plea: null,
        votes: [],
        verdict: null,
        sentenceId: null,
        sentenceText: null,
        servingsDone: 0,
        appealCount: 0,
        notes: [],
      };
      return {
        ...state,
        cases: [newCase, ...state.cases],
        draft: emptyDraft,
        filed: state.filed + 1,
      };
    }
    case 'seed_case':
      return { ...state, cases: [action.c, ...state.cases] };
    case 'seed_npc': {
      const npc = buildNpcCase(state.cases.length + state.filed * 3 + 7);
      return { ...state, cases: [npc, ...state.cases] };
    }
    case 'set_phase':
      return {
        ...state,
        cases: state.cases.map((c) => (c.id === action.caseId ? { ...c, phase: action.phase } : c)),
      };
    case 'set_plea':
      return {
        ...state,
        cases: state.cases.map((c) =>
          c.id === action.caseId ? { ...c, plea: action.plea, phase: c.phase === 'filed' ? 'plea' : c.phase } : c
        ),
      };
    case 'add_vote':
      return {
        ...state,
        cases: state.cases.map((c) => {
          if (c.id !== action.caseId) return c;
          const votes = [...c.votes.filter((v) => v.jurorId !== action.vote.jurorId), action.vote];
          return { ...c, votes, phase: c.phase === 'plea' ? 'jury' : c.phase };
        }),
      };
    case 'set_verdict': {
      const sentence = sentenceById(action.sentenceId);
      return {
        ...state,
        cases: state.cases.map((c) => {
          if (c.id !== action.caseId) return c;
          const notes = [...c.notes];
          if (action.verdict === 'not_guilty') {
            notes.push('Found not guilty. The plaintiff is writing a strongly worded text.');
          }
          return {
            ...c,
            verdict: action.verdict,
            sentenceId: action.sentenceId,
            sentenceText: sentence?.text ?? 'Must do one small ridiculous thing and mean it.',
            phase: action.verdict === 'not_guilty' || action.verdict === 'mistrial' ? 'sentenced' : 'sentenced',
          };
        }),
      };
    }
    case 'tick_serving':
      return {
        ...state,
        cases: state.cases.map((c) =>
          c.id === action.caseId
            ? {
                ...c,
                phase: 'serving',
                servingsDone: Math.min(
                  (sentenceById(c.sentenceId ?? '')?.servings ?? 1),
                  c.servingsDone + 1
                ),
                notes: [...c.notes, nextCheckin(c)],
              }
            : c
        ),
      };
    case 'finish_serving':
      return {
        ...state,
        served: state.served + 1,
        cases: state.cases.map((c) =>
          c.id === action.caseId
            ? { ...c, phase: 'served', servingsDone: sentenceById(c.sentenceId ?? '')?.servings ?? 1 }
            : c
        ),
      };
    case 'pardon':
      return {
        ...state,
        dismissed: state.dismissed + 1,
        cases: state.cases.map((c) =>
          c.id === action.caseId
            ? {
                ...c,
                phase: 'dismissed',
                pardon: pardonLines[Math.floor(Math.random() * pardonLines.length)],
              }
            : c
        ),
      };
    case 'appeal': {
      return {
        ...state,
        cases: state.cases.map((c) => {
          if (c.id !== action.caseId) return c;
          const base = sentenceById(c.sentenceId ?? '');
          if (action.result === 'mercy') {
            return {
              ...c,
              appealCount: c.appealCount + 1,
              sentenceText: 'One small errand: say something kind to a household object in front of a witness.',
              notes: [...c.notes, 'Appeal succeeded. The court was in a mood.'],
            };
          }
          if (action.result === 'worse') {
            return {
              ...c,
              appealCount: c.appealCount + 1,
              sentenceText: `${base?.text ?? c.sentenceText ?? ''} AND, because of the appeal, a dramatic reading of the original crime at the next hang.`,
              notes: [...c.notes, 'Appeal backfired spectacularly.'],
            };
          }
          return {
            ...c,
            appealCount: c.appealCount + 1,
            notes: [...c.notes, 'Appeal denied. A lecture was administered.'],
          };
        }),
      };
    }
    case 'dismiss_intro':
      return { ...state, seenIntro: true };
    case 'set_film':
      return { ...state, film: action.on };
    case 'reset_all':
      return { ...initialState, playerName: state.playerName, seenIntro: true, film: state.film };
    default:
      return state;
  }
}

function nextCheckin(c: Case): string {
  const s = sentenceById(c.sentenceId ?? '');
  const lines = s?.checkin ?? [
    'Serving. It is going fine. It is going.',
    'Done. The court is satisfied. I am not.',
  ];
  const idx = Math.min(c.servingsDone, lines.length - 1);
  return lines[idx];
}

const npcCrimePool = [
  'left_on_read',
  'group_photo',
  'story_thief',
  'laughed_early',
  'fridge_coup',
  'bed_crime',
  'five_minutes',
  'charger_march',
  'voice_note',
  'soaking_dish',
];

const npcSentenceLines = [
  'The court has reviewed your file and finds it "a lot".',
  'A friendly reminder that the docket remembers everything.',
  'Filed in good fun. You know what you did.',
  'The pigeon has been dispatched. The pigeon is persistent.',
];

export function buildNpcCase(seed: number): Case {
  const friend = friends[seed % friends.length];
  const crimeId = npcCrimePool[seed % npcCrimePool.length];
  const crime = crimes.find((c) => c.id === crimeId) ?? crimes[0];
  const id = 'npc' + seed.toString(36) + Math.random().toString(36).slice(2, 6);
  return {
    id,
    createdAt: Date.now() - (seed % 5) * 3600000,
    category: crime.category,
    crimeId: crime.id,
    title: crime.title,
    charge: crime.charge,
    plaintiffId: friend.id,
    accusedId: PLAYER_ID,
    evidence: {
      kind: 'sentence',
      text: npcSentenceLines[seed % npcSentenceLines.length],
    },
    phase: 'filed',
    plea: null,
    votes: [],
    verdict: null,
    sentenceId: null,
    sentenceText: null,
    servingsDone: 0,
    appealCount: 0,
    notes: [friend.catchphrase],
  };
}

export function chooseSentenceFor(c: Case, seed: number) {
  return pickSentence(c.category, seed, c.crimeId);
}

type Store = {
  state: State;
  dispatch: React.Dispatch<Action>;
  ready: boolean;
};

const StoreCtx = createContext<Store>({
  state: initialState,
  dispatch: () => {},
  ready: false,
});

export function StoreProvider({ children, filmMode }: { children: React.ReactNode; filmMode?: boolean }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const readyRef = useRef(false);
  const [ready, setReady] = React.useState(false);

  useEffect(() => {
    if (filmMode) {
      dispatch({ type: 'set_film', on: true });
    }
  }, [filmMode]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (!cancelled && raw) {
          const parsed = JSON.parse(raw) as Partial<State>;
          dispatch({ type: 'hydrate', state: { ...initialState, ...parsed } });
          const cases = parsed.cases ?? [];
          const against = cases.filter((c) => c.accusedId === PLAYER_ID).length;
          if (against === 0 && cases.length < 6) {
            dispatch({ type: 'seed_npc' });
          }
        } else if (!cancelled) {
          dispatch({ type: 'seed_npc' });
        }
      } catch {
        if (!cancelled) dispatch({ type: 'seed_npc' });
      } finally {
        if (!cancelled) {
          readyRef.current = true;
          setReady(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!ready || filmMode || state.film) return;
    const t = setTimeout(() => {
      void AsyncStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          ...state,
          film: false,
        })
      ).catch(() => {});
    }, 250);
    return () => clearTimeout(t);
  }, [state, ready, filmMode]);

  const value = useMemo(() => ({ state, dispatch, ready }), [state, ready]);
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  return useContext(StoreCtx);
}

export function useCase(id: string | undefined) {
  const { state } = useStore();
  return state.cases.find((c) => c.id === id);
}

export function newId() {
  return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
}

export function weightedGuilty(votes: JurorVote[]): Verdict {
  const total = votes.length;
  if (total === 0) return 'mistrial';
  const guilty = votes.filter((v) => v.vote === 'guilty').length;
  const innocent = votes.filter((v) => v.vote === 'not_guilty').length;
  const abstain = votes.filter((v) => v.vote === 'abstain').length;
  if (abstain >= total / 2) return 'mistrial';
  if (guilty === 0 && innocent === 0) return 'mistrial';
  if (guilty > innocent) {
    return guilty >= total - 1 && total >= 3 ? 'guilty' : 'guilty_with_excuses';
  }
  return 'not_guilty';
}

export function pickJuryPool(exclude: string[], count: number) {
  const pool = friends.filter((f) => f.id !== exclude[0] && f.id !== exclude[1]);
  const sorted = [...pool].sort((a, b) => a.allegiance - b.allegiance);
  return sorted.slice(0, count);
}

export function randomVote(friendId: string, seed: number): Vote {
  const f = friends.find((x) => x.id === friendId);
  const bias = (f?.allegiance ?? 0) + ((seed % 5) - 2);
  if (bias < -3) return 'not_guilty';
  if (bias > 2) return 'guilty';
  return (seed % 7 === 0) ? 'abstain' : seed % 3 === 0 ? 'not_guilty' : 'guilty';
}
