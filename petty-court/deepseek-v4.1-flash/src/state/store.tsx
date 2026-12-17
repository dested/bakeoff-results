import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  STATE_VERSION,
  applyAppeal,
  applyCastVote,
  applyEnterPlea,
  applyFileCase,
  applyNudgeServe,
  applyServeTask,
  applyVerdict,
  markFeedSeen as engineMarkFeedSeen,
  seedState,
  tick as engineTick,
  type FileCaseInput,
} from '@/lib/engine';
import { FILM_MODE, FILM_SCALE } from '@/lib/film';
import { playSfx, setSfxEnabled } from '@/lib/sfx';
import type { AppState, AppealRecord, PleaChoice, VoteChoice } from '@/lib/types';

const STORAGE_KEY = 'misdemeanor.state.v1';

interface CourtContextValue {
  state: AppState;
  film: boolean;
  hydrated: boolean;
  fileCase: (input: FileCaseInput) => string;
  enterPlea: (caseId: string, choice: PleaChoice, statement: string) => void;
  castVote: (caseId: string, choice: VoteChoice, comment: string) => void;
  revealVerdict: (caseId: string) => void;
  serveTask: (caseId: string, taskId: string) => void;
  nudgeServe: (caseId: string) => void;
  appeal: (caseId: string, groundId: string, statement: string) => AppealRecord | null;
  markFeedSeen: () => void;
  toggleSound: () => void;
  resetAll: () => void;
}

const CourtContext = createContext<CourtContextValue | null>(null);

function isValidState(raw: any): raw is AppState {
  return (
    raw &&
    typeof raw === 'object' &&
    raw.version === STATE_VERSION &&
    Array.isArray(raw.cases) &&
    raw.grudges &&
    typeof raw.grudges === 'object' &&
    Array.isArray(raw.feed) &&
    typeof raw.nextCaseNo === 'number' &&
    typeof raw.incomingIndex === 'number'
  );
}

export function CourtProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(() => seedState());
  const stateRef = useRef<AppState>(state);
  const [hydrated, setHydrated] = useState<boolean>(FILM_MODE);
  const hydratedRef = useRef<boolean>(FILM_MODE);
  const saveTimer = useRef<any>(null);

  const commit = useCallback((next: AppState) => {
    if (next === stateRef.current) return;
    stateRef.current = next;
    setState(next);
  }, []);

  // Hydrate from storage (skipped in film mode so every film run is identical)
  useEffect(() => {
    if (FILM_MODE) {
      hydratedRef.current = true;
      setHydrated(true);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (!cancelled && raw) {
          const parsed = JSON.parse(raw);
          if (isValidState(parsed)) {
            commit(parsed);
            setSfxEnabled(parsed.sound !== false);
          }
        }
      } catch {
        // ignore corrupt storage; fresh seed is already loaded
      } finally {
        if (!cancelled) {
          hydratedRef.current = true;
          setHydrated(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [commit]);

  // Persist (debounced)
  useEffect(() => {
    if (FILM_MODE || !hydrated) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
    }, 250);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [state, hydrated]);

  // Apply sound setting
  useEffect(() => {
    setSfxEnabled(state.sound !== false);
  }, [state.sound]);

  // Simulation heartbeat
  useEffect(() => {
    const interval = FILM_MODE ? 220 : 450;
    const id = setInterval(() => {
      const now = Date.now();
      const next = engineTick(stateRef.current, now, {
        film: FILM_MODE,
        scale: FILM_MODE ? FILM_SCALE : 1,
      });
      if (next !== stateRef.current) commit(next);
    }, interval);
    return () => clearInterval(id);
  }, [commit]);

  const fileCase = useCallback(
    (input: FileCaseInput): string => {
      const { state: next, caseId } = applyFileCase(stateRef.current, input, Date.now());
      commit(next);
      return caseId;
    },
    [commit]
  );

  const enterPlea = useCallback(
    (caseId: string, choice: PleaChoice, statement: string) => {
      commit(applyEnterPlea(stateRef.current, caseId, choice, statement, Date.now()));
    },
    [commit]
  );

  const castVote = useCallback(
    (caseId: string, choice: VoteChoice, comment: string) => {
      commit(applyCastVote(stateRef.current, caseId, choice, comment, Date.now()));
    },
    [commit]
  );

  const revealVerdict = useCallback(
    (caseId: string) => {
      commit(
        applyVerdict(stateRef.current, caseId, Date.now(), {
          film: FILM_MODE,
          scale: FILM_MODE ? FILM_SCALE : 1,
        })
      );
    },
    [commit]
  );

  const serveTask = useCallback(
    (caseId: string, taskId: string) => {
      commit(applyServeTask(stateRef.current, caseId, taskId, Date.now()));
    },
    [commit]
  );

  const nudgeServe = useCallback(
    (caseId: string) => {
      commit(
        applyNudgeServe(stateRef.current, caseId, Date.now(), {
          film: FILM_MODE,
          scale: FILM_MODE ? FILM_SCALE : 1,
        })
      );
    },
    [commit]
  );

  const appeal = useCallback(
    (caseId: string, groundId: string, statement: string): AppealRecord | null => {
      const { state: next, appeal: rec } = applyAppeal(
        stateRef.current,
        caseId,
        groundId,
        statement,
        Date.now(),
        { film: FILM_MODE, scale: FILM_MODE ? FILM_SCALE : 1 }
      );
      commit(next);
      return rec;
    },
    [commit]
  );

  const markFeedSeen = useCallback(() => {
    commit(engineMarkFeedSeen(stateRef.current));
  }, [commit]);

  const toggleSound = useCallback(() => {
    const next = !(stateRef.current.sound !== false);
    setSfxEnabled(next);
    commit({ ...stateRef.current, sound: next });
    if (next) playSfx('tap');
  }, [commit]);

  const resetAll = useCallback(() => {
    const fresh = seedState();
    fresh.sound = stateRef.current.sound !== false;
    commit(fresh);
    hydratedRef.current = true;
    setHydrated(true);
    AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
  }, [commit]);

  const value: CourtContextValue = {
    state,
    film: FILM_MODE,
    hydrated,
    fileCase,
    enterPlea,
    castVote,
    revealVerdict,
    serveTask,
    nudgeServe,
    appeal,
    markFeedSeen,
    toggleSound,
    resetAll,
  };

  return <CourtContext.Provider value={value}>{children}</CourtContext.Provider>;
}

export function useCourt(): CourtContextValue {
  const ctx = useContext(CourtContext);
  if (!ctx) throw new Error('useCourt must be used inside CourtProvider');
  return ctx;
}
