import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getCrimePreset } from '../data/crimes';
import {
  adjudicateAppeal,
  computeGrudgeTitle,
  generateAiDefensePlea,
  generateFriendNudgeReply,
  generateFriendProofOfService,
  generateIncomingSummons,
  generateJuryPanel,
  makePairKey,
} from '../data/dialogue';
import { FRIENDS, getFriend, USER_ID } from '../data/friends';
import { createInitialCourtState } from '../data/seedCases';
import {
  CourtCase,
  CourtState,
  CrimeCategory,
  Exhibit,
  GrudgeEntry,
  PleaType,
  ProofOfService,
} from '../data/types';
import { isFilmMode, loadPersistedState, savePersistedState } from '../services/storage';
import { preloadAllSounds, setSoundMuted } from '../services/sound';

export interface FileCasePayload {
  defendantId: string;
  category: CrimeCategory;
  title: string;
  exhibit: Exhibit;
  requestedSentence: string;
  deterministicFilm?: boolean;
}

export interface RapSheetStats {
  friendId: string;
  convictions: number;
  acquittals: number;
  casesWonAsPlaintiff: number;
  casesFiled: number;
  sentencesServed: number;
  appealsBackfired: number;
  truces: number;
  categoryCounts: Record<string, number>;
  dynamicArchetype: string;
  topGrudges: GrudgeEntry[];
  history: CourtCase[];
}

interface CourtContextValue {
  state: CourtState;
  hydrated: boolean;
  fileCase: (payload: FileCasePayload) => CourtCase;
  submitUserPlea: (caseId: string, pleaType: PleaType, statement: string) => void;
  advanceAiDefense: (caseId: string, deterministicFilm?: boolean) => void;
  revealNextJuror: (caseId: string) => boolean;
  revealAllJurors: (caseId: string) => void;
  castUserJuryVote: (caseId: string, vote: 'GUILTY' | 'NOT_GUILTY', comment: string) => void;
  finalizeVerdict: (caseId: string) => void;
  nudgeDefendant: (caseId: string) => void;
  deliverFriendProof: (caseId: string) => void;
  submitUserProof: (caseId: string, note: string, exhibit?: Exhibit) => void;
  acceptProofOfService: (caseId: string) => void;
  rejectProofOnce: (caseId: string) => void;
  fileAppeal: (caseId: string, grounds: string) => CourtCase | undefined;
  callTruce: (caseId: string) => void;
  triggerNewIncomingSummons: () => CourtCase;
  toggleMute: () => void;
  resetDemoState: () => void;
  getRapSheet: (friendId: string) => RapSheetStats;
  getCaseById: (id: string) => CourtCase | undefined;
}

const CourtContext = createContext<CourtContextValue | null>(null);

function bumpGrudge(
  grudges: Record<string, GrudgeEntry>,
  a: string,
  b: string,
  heatDelta: number,
  reason: string,
  category?: CrimeCategory,
  winnerId?: string
): Record<string, GrudgeEntry> {
  if (a === b) return grudges;
  const key = makePairKey(a, b);
  const [pA, pB] = a < b ? [a, b] : [b, a];
  const prev = grudges[key] ?? {
    pairKey: key,
    personA: pA,
    personB: pB,
    heat: 0,
    title: 'Friendly Side-Eye',
    lastReason: reason,
    scoreA: 0,
    scoreB: 0,
  };
  const nextHeat = Math.max(-5, Math.min(10, prev.heat + heatDelta));
  return {
    ...grudges,
    [key]: {
      ...prev,
      heat: nextHeat,
      title: computeGrudgeTitle(nextHeat, category),
      lastReason: reason,
      scoreA: prev.scoreA + (winnerId === pA ? 1 : 0),
      scoreB: prev.scoreB + (winnerId === pB ? 1 : 0),
    },
  };
}

export const CourtProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<CourtState>(() => createInitialCourtState());
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    preloadAllSounds();
    let mounted = true;
    (async () => {
      const saved = await loadPersistedState<CourtState>();
      if (mounted && saved && Array.isArray(saved.cases) && saved.cases.length > 0) {
        setState(saved);
        setSoundMuted(Boolean(saved.soundMuted));
      }
      if (mounted) setHydrated(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated || isFilmMode()) return;
    void savePersistedState(state);
  }, [state, hydrated]);

  const fileCase = useCallback((payload: FileCasePayload): CourtCase => {
    const preset = getCrimePreset(payload.category);
    let createdCase!: CourtCase;

    setState((prev) => {
      const seq = prev.nextCaseSeq;
      const id = `case-${seq}-${Date.now().toString(36)}`;
      const caseNumber = `№ 2026-0${seq}`;
      const base: CourtCase = {
        id,
        caseNumber,
        codeSection: preset.codeSection,
        category: payload.category,
        title: payload.title.trim() || preset.baseTitle,
        plaintiffId: USER_ID,
        defendantId: payload.defendantId,
        exhibit: payload.exhibit,
        requestedSentence: payload.requestedSentence || preset.sentences[0],
        createdAt: Date.now(),
        status: 'SUMMONED',
        juryVotes: [],
        bailiffNudges: [],
      };

      // Immediately prepare the AI defendant's plea & jury panel so the courtroom opens alive!
      const plea = generateAiDefensePlea(base, prev.memories, prev.grudges);
      const withPlea: CourtCase = { ...base, plea, status: 'DELIBERATING' };
      const jury = generateJuryPanel(
        withPlea,
        prev.memories,
        prev.grudges,
        Boolean(payload.deterministicFilm)
      );
      createdCase = { ...withPlea, juryVotes: jury };

      const defName = getFriend(payload.defendantId).name;
      const nextGrudges = bumpGrudge(
        prev.grudges,
        USER_ID,
        payload.defendantId,
        2,
        `Filed: ${createdCase.title.slice(0, 42)}`,
        payload.category
      );

      return {
        ...prev,
        nextCaseSeq: seq + 1,
        cases: [createdCase, ...prev.cases],
        grudges: nextGrudges,
        memories: [
          {
            id: `mem-${Date.now()}`,
            at: Date.now(),
            actorId: USER_ID,
            targetId: payload.defendantId,
            kind: 'SUED',
            caseTitle: createdCase.title,
            category: payload.category,
          },
          ...prev.memories.slice(0, 40),
        ],
        tickerMessages: [
          {
            id: `tk-${Date.now()}`,
            text: `BREAKING: You just subpoenaed ${defName} under ${preset.codeSection}!`,
            actorId: payload.defendantId,
          },
          ...prev.tickerMessages.slice(0, 6),
        ],
      };
    });

    return createdCase;
  }, []);

  const submitUserPlea = useCallback((caseId: string, pleaType: PleaType, statement: string) => {
    setState((prev) => ({
      ...prev,
      cases: prev.cases.map((c) => {
        if (c.id !== caseId) return c;
        const withPlea: CourtCase = {
          ...c,
          plea: {
            pleaType,
            statement: statement.trim() || 'I plead complete and utter innocence, Your Honor!',
            submittedAt: Date.now(),
          },
          status: 'DELIBERATING',
        };
        const jury = generateJuryPanel(withPlea, prev.memories, prev.grudges);
        return { ...withPlea, juryVotes: jury };
      }),
    }));
  }, []);

  const advanceAiDefense = useCallback((caseId: string, deterministicFilm = false) => {
    setState((prev) => ({
      ...prev,
      cases: prev.cases.map((c) => {
        if (c.id !== caseId || c.plea) return c;
        const plea = generateAiDefensePlea(c, prev.memories, prev.grudges);
        const withPlea: CourtCase = { ...c, plea, status: 'DELIBERATING' };
        const jury = generateJuryPanel(withPlea, prev.memories, prev.grudges, deterministicFilm);
        return { ...withPlea, juryVotes: jury };
      }),
    }));
  }, []);

  const revealNextJuror = useCallback((caseId: string): boolean => {
    let revealedAny = false;
    setState((prev) => ({
      ...prev,
      cases: prev.cases.map((c) => {
        if (c.id !== caseId || c.status !== 'DELIBERATING') return c;
        const nextIdx = c.juryVotes.findIndex((v) => !v.revealed && !v.isUserVote);
        if (nextIdx === -1) return c;
        revealedAny = true;
        const updatedVotes = c.juryVotes.map((v, idx) =>
          idx === nextIdx ? { ...v, revealed: true } : v
        );
        const allDone = updatedVotes.every((v) => v.revealed);
        return {
          ...c,
          juryVotes: updatedVotes,
          status: allDone ? 'VERDICT_READY' : 'DELIBERATING',
        };
      }),
    }));
    return revealedAny;
  }, []);

  const revealAllJurors = useCallback((caseId: string) => {
    setState((prev) => ({
      ...prev,
      cases: prev.cases.map((c) => {
        if (c.id !== caseId || c.status !== 'DELIBERATING') return c;
        const updatedVotes = c.juryVotes.map((v) => (v.isUserVote ? v : { ...v, revealed: true }));
        const allDone = updatedVotes.every((v) => v.revealed);
        return {
          ...c,
          juryVotes: updatedVotes,
          status: allDone ? 'VERDICT_READY' : 'DELIBERATING',
        };
      }),
    }));
  }, []);

  const castUserJuryVote = useCallback(
    (caseId: string, vote: 'GUILTY' | 'NOT_GUILTY', comment: string) => {
      setState((prev) => {
        const target = prev.cases.find((c) => c.id === caseId);
        if (!target) return prev;
        const updatedVotes = target.juryVotes.map((v) =>
          v.isUserVote
            ? {
                ...v,
                vote,
                comment:
                  comment.trim() ||
                  (vote === 'GUILTY'
                    ? 'The receipts do not lie. Guilty!'
                    : 'Honestly too funny to convict. Not Guilty!'),
                expression: vote === 'GUILTY' ? ('judge' as const) : ('laughing' as const),
                revealed: true,
              }
            : { ...v, revealed: true }
        );

        const nextGrudges = bumpGrudge(
          prev.grudges,
          USER_ID,
          target.defendantId,
          vote === 'GUILTY' ? 1 : -2,
          vote === 'GUILTY' ? `Voted Guilty on ${target.title.slice(0, 30)}` : 'Voted Not Guilty as Juror',
          target.category
        );

        return {
          ...prev,
          cases: prev.cases.map((c) =>
            c.id === caseId ? { ...c, juryVotes: updatedVotes, status: 'VERDICT_READY' } : c
          ),
          grudges: nextGrudges,
          memories: [
            {
              id: `mem-v-${Date.now()}`,
              at: Date.now(),
              actorId: USER_ID,
              targetId: target.defendantId,
              kind: vote === 'GUILTY' ? 'VOTED_GUILTY' : 'VOTED_INNOCENT',
              caseTitle: target.title,
              category: target.category,
            },
            ...prev.memories.slice(0, 40),
          ],
        };
      });
    },
    []
  );

  const finalizeVerdict = useCallback((caseId: string) => {
    setState((prev) => {
      const target = prev.cases.find((c) => c.id === caseId);
      if (!target) return prev;
      if (target.verdict && target.verdictSeen) return prev;

      const guiltyCount = target.juryVotes.filter((v) => v.vote === 'GUILTY').length;
      const notGuiltyCount = target.juryVotes.length - guiltyCount;
      const verdict: 'GUILTY' | 'NOT_GUILTY' = guiltyCount >= notGuiltyCount ? 'GUILTY' : 'NOT_GUILTY';

      const preset = getCrimePreset(target.category);
      const sentence = target.requestedSentence || preset.sentences[0];
      const winnerId = verdict === 'GUILTY' ? target.plaintiffId : target.defendantId;
      const defName = getFriend(target.defendantId).name;

      const nextGrudges = bumpGrudge(
        prev.grudges,
        target.plaintiffId,
        target.defendantId,
        verdict === 'GUILTY' ? 1 : 0,
        verdict === 'GUILTY' ? `${defName} convicted (${guiltyCount}-${notGuiltyCount})` : `${defName} acquitted!`,
        target.category,
        winnerId
      );

      return {
        ...prev,
        cases: prev.cases.map((c) =>
          c.id === caseId
            ? {
                ...c,
                verdict,
                verdictSeen: true,
                status: verdict === 'GUILTY' ? 'SENTENCED' : 'ACQUITTED',
                sentence: verdict === 'GUILTY' ? sentence : undefined,
                originalSentence: verdict === 'GUILTY' ? sentence : undefined,
              }
            : c
        ),
        grudges: nextGrudges,
        tickerMessages: [
          {
            id: `tk-v-${Date.now()}`,
            text:
              verdict === 'GUILTY'
                ? `VERDICT: ${defName} found GUILTY (${guiltyCount}–${notGuiltyCount})!`
                : `VERDICT: ${defName} walks free! NOT GUILTY (${notGuiltyCount}–${guiltyCount}).`,
            actorId: target.defendantId,
          },
          ...prev.tickerMessages.slice(0, 6),
        ],
      };
    });
  }, []);

  const nudgeDefendant = useCallback((caseId: string) => {
    setState((prev) => ({
      ...prev,
      cases: prev.cases.map((c) => {
        if (c.id !== caseId) return c;
        const reply = generateFriendNudgeReply(c);
        return {
          ...c,
          bailiffNudges: [
            ...c.bailiffNudges,
            { text: reply, from: getFriend(c.defendantId).name, at: Date.now() },
          ],
        };
      }),
    }));
  }, []);

  const deliverFriendProof = useCallback((caseId: string) => {
    setState((prev) => ({
      ...prev,
      cases: prev.cases.map((c) => {
        if (c.id !== caseId) return c;
        const proof = generateFriendProofOfService(c);
        return {
          ...c,
          status: 'PROOF_SUBMITTED',
          proof,
        };
      }),
    }));
  }, []);

  const submitUserProof = useCallback((caseId: string, note: string, exhibit?: Exhibit) => {
    setState((prev) => {
      const target = prev.cases.find((c) => c.id === caseId);
      if (!target) return prev;
      const proof: ProofOfService = {
        note: note.trim() || 'Sentence served with honor and dramatic flair!',
        exhibit,
        submittedBy: USER_ID,
        submittedAt: Date.now(),
        accepted: true,
      };
      const nextGrudges = bumpGrudge(
        prev.grudges,
        target.plaintiffId,
        target.defendantId,
        -2,
        'Sentence served in full — vibes restored!',
        target.category
      );
      return {
        ...prev,
        cases: prev.cases.map((c) =>
          c.id === caseId ? { ...c, status: 'SERVED', proof } : c
        ),
        grudges: nextGrudges,
        memories: [
          {
            id: `mem-s-${Date.now()}`,
            at: Date.now(),
            actorId: USER_ID,
            targetId: target.plaintiffId,
            kind: 'SERVED',
            caseTitle: target.title,
            category: target.category,
          },
          ...prev.memories.slice(0, 40),
        ],
      };
    });
  }, []);

  const acceptProofOfService = useCallback((caseId: string) => {
    setState((prev) => {
      const target = prev.cases.find((c) => c.id === caseId);
      if (!target) return prev;
      const defName = getFriend(target.defendantId).name;
      const nextGrudges = bumpGrudge(
        prev.grudges,
        target.plaintiffId,
        target.defendantId,
        -2,
        `${defName} served sentence — peace restored`,
        target.category
      );
      return {
        ...prev,
        cases: prev.cases.map((c) =>
          c.id === caseId
            ? {
                ...c,
                status: 'SERVED',
                proof: c.proof
                  ? { ...c.proof, accepted: true }
                  : {
                      note: 'Accepted & stamped SERVED by the court.',
                      submittedBy: c.defendantId,
                      submittedAt: Date.now(),
                      accepted: true,
                    },
              }
            : c
        ),
        grudges: nextGrudges,
        tickerMessages: [
          {
            id: `tk-sv-${Date.now()}`,
            text: `JUSTICE SERVED: ${defName} fulfilled their sentence! Record stamped green.`,
            actorId: target.defendantId,
          },
          ...prev.tickerMessages.slice(0, 6),
        ],
      };
    });
  }, []);

  const rejectProofOnce = useCallback((caseId: string) => {
    setState((prev) => ({
      ...prev,
      cases: prev.cases.map((c) => {
        if (c.id !== caseId) return c;
        const defName = getFriend(c.defendantId).name;
        return {
          ...c,
          status: 'SENTENCED',
          proof: c.proof ? { ...c.proof, rejectedOnce: true } : undefined,
          bailiffNudges: [
            ...c.bailiffNudges,
            {
              text: `${defName}: "WHAT?! Fine, I’ll include extra dipping sauce and try again 😩"`,
              from: defName,
              at: Date.now(),
            },
          ],
        };
      }),
    }));
  }, []);

  const fileAppeal = useCallback((caseId: string, grounds: string): CourtCase | undefined => {
    let updatedCase: CourtCase | undefined;
    setState((prev) => {
      const target = prev.cases.find((c) => c.id === caseId);
      if (!target) return prev;
      const ruling = adjudicateAppeal(target, grounds);

      updatedCase = {
        ...target,
        appeal: ruling,
        status: ruling.outcome === 'GRANTED' ? 'OVERTURNED' : 'SENTENCED',
        sentence: ruling.revisedSentence ?? target.sentence,
      };

      const defName = getFriend(target.defendantId).name;
      const tickerText =
        ruling.outcome === 'BACKFIRED'
          ? `APPEAL BACKFIRED!! ${defName} got hit with Contempt of Snack Court!`
          : ruling.outcome === 'GRANTED'
            ? `APPEAL GRANTED! Chief Justice Biscuit overturned ${defName}’s conviction!`
            : `APPEAL REDUCED: ${defName} talked their way down to light community charm.`;

      return {
        ...prev,
        cases: prev.cases.map((c) => (c.id === caseId ? updatedCase! : c)),
        memories:
          ruling.outcome === 'BACKFIRED'
            ? [
                {
                  id: `mem-bf-${Date.now()}`,
                  at: Date.now(),
                  actorId: target.defendantId,
                  targetId: target.plaintiffId,
                  kind: 'BACKFIRED',
                  caseTitle: target.title,
                  category: target.category,
                },
                ...prev.memories.slice(0, 40),
              ]
            : prev.memories,
        tickerMessages: [
          { id: `tk-ap-${Date.now()}`, text: tickerText, actorId: target.defendantId },
          ...prev.tickerMessages.slice(0, 6),
        ],
      };
    });
    return updatedCase;
  }, []);

  const callTruce = useCallback((caseId: string) => {
    setState((prev) => {
      const target = prev.cases.find((c) => c.id === caseId);
      if (!target) return prev;
      const nextGrudges = bumpGrudge(
        prev.grudges,
        target.plaintiffId,
        target.defendantId,
        -3,
        'Called a Mutual Truce — Friends > Fries',
        target.category
      );
      return {
        ...prev,
        cases: prev.cases.map((c) =>
          c.id === caseId
            ? {
                ...c,
                status: 'TRUCE',
                truceNote: 'Sealed by Mutual Truce. Zero record stain. Friends always outrank fries.',
              }
            : c
        ),
        grudges: nextGrudges,
        tickerMessages: [
          {
            id: `tk-tr-${Date.now()}`,
            text: `MUTUAL TRUCE: Case ${target.caseNumber} sealed with love. All good!`,
          },
          ...prev.tickerMessages.slice(0, 6),
        ],
      };
    });
  }, []);

  const triggerNewIncomingSummons = useCallback((): CourtCase => {
    let created!: CourtCase;
    setState((prev) => {
      const seq = prev.nextCaseSeq;
      const targetUser = seq % 2 === 1;
      const partial = generateIncomingSummons(seq, targetUser);
      created = {
        ...partial,
        id: `case-inc-${seq}-${Date.now().toString(36)}`,
        caseNumber: `№ 2026-0${seq}`,
      };
      const pla = getFriend(created.plaintiffId).name;
      const def = getFriend(created.defendantId).name;
      return {
        ...prev,
        nextCaseSeq: seq + 1,
        cases: [created, ...prev.cases],
        tickerMessages: [
          {
            id: `tk-inc-${Date.now()}`,
            text: targetUser
              ? `NEW SUMMONS! ${pla} is taking YOU to court: "${created.title.slice(0, 38)}..."`
              : `JURY DUTY: ${pla} v. ${def} needs your tiebreaking vote!`,
            actorId: created.plaintiffId,
          },
          ...prev.tickerMessages.slice(0, 6),
        ],
      };
    });
    return created;
  }, []);

  const toggleMute = useCallback(() => {
    setState((prev) => {
      const next = !prev.soundMuted;
      setSoundMuted(next);
      return { ...prev, soundMuted: next };
    });
  }, []);

  const resetDemoState = useCallback(() => {
    setState(createInitialCourtState());
  }, []);

  const getCaseById = useCallback(
    (id: string) => state.cases.find((c) => c.id === id),
    [state.cases]
  );

  const getRapSheet = useCallback(
    (friendId: string): RapSheetStats => {
      const friend = getFriend(friendId);
      const involved = state.cases.filter(
        (c) => (c.defendantId === friendId || c.plaintiffId === friendId) && c.status !== 'TRUCE'
      );
      const asDef = involved.filter((c) => c.defendantId === friendId);
      const asPla = involved.filter((c) => c.plaintiffId === friendId);

      const convictions = asDef.filter(
        (c) => c.verdict === 'GUILTY' && c.status !== 'OVERTURNED'
      ).length;
      const acquittals = asDef.filter(
        (c) => c.verdict === 'NOT_GUILTY' || c.status === 'OVERTURNED'
      ).length;
      const casesWonAsPlaintiff = asPla.filter((c) => c.verdict === 'GUILTY').length;
      const sentencesServed = asDef.filter((c) => c.status === 'SERVED').length;
      const appealsBackfired = asDef.filter((c) => c.appeal?.outcome === 'BACKFIRED').length;
      const truces = state.cases.filter(
        (c) => (c.defendantId === friendId || c.plaintiffId === friendId) && c.status === 'TRUCE'
      ).length;

      const categoryCounts: Record<string, number> = {
        fries: 0,
        omw: 0,
        charger: 0,
        read: 0,
        aux: 0,
        slice: 0,
        spoiler: 0,
        split: 0,
      };
      asDef.forEach((c) => {
        if (c.category in categoryCounts) categoryCounts[c.category] += 1;
      });

      let dynamicArchetype = friend.archetype;
      if (appealsBackfired >= 2) dynamicArchetype = 'Chronic Appeal Gambler';
      else if (friendId === USER_ID && casesWonAsPlaintiff >= 2)
        dynamicArchetype = 'Supreme Petty Prosecutor';
      else if (convictions >= 3 && (categoryCounts.fries + categoryCounts.slice) >= 2)
        dynamicArchetype = 'Group’s Main Character (Snack Menace)';

      const topGrudges = Object.values(state.grudges)
        .filter((g) => g.personA === friendId || g.personB === friendId)
        .sort((a, b) => Math.abs(b.heat) - Math.abs(a.heat));

      return {
        friendId,
        convictions,
        acquittals,
        casesWonAsPlaintiff,
        casesFiled: asPla.length,
        sentencesServed,
        appealsBackfired,
        truces,
        categoryCounts,
        dynamicArchetype,
        topGrudges,
        history: state.cases.filter(
          (c) => c.defendantId === friendId || c.plaintiffId === friendId
        ),
      };
    },
    [state.cases, state.grudges]
  );

  const value = useMemo<CourtContextValue>(
    () => ({
      state,
      hydrated,
      fileCase,
      submitUserPlea,
      advanceAiDefense,
      revealNextJuror,
      revealAllJurors,
      castUserJuryVote,
      finalizeVerdict,
      nudgeDefendant,
      deliverFriendProof,
      submitUserProof,
      acceptProofOfService,
      rejectProofOnce,
      fileAppeal,
      callTruce,
      triggerNewIncomingSummons,
      toggleMute,
      resetDemoState,
      getRapSheet,
      getCaseById,
    }),
    [
      state,
      hydrated,
      fileCase,
      submitUserPlea,
      advanceAiDefense,
      revealNextJuror,
      revealAllJurors,
      castUserJuryVote,
      finalizeVerdict,
      nudgeDefendant,
      deliverFriendProof,
      submitUserProof,
      acceptProofOfService,
      rejectProofOnce,
      fileAppeal,
      callTruce,
      triggerNewIncomingSummons,
      toggleMute,
      resetDemoState,
      getRapSheet,
      getCaseById,
    ]
  );

  return <CourtContext.Provider value={value}>{children}</CourtContext.Provider>;
};

export function useCourt(): CourtContextValue {
  const ctx = useContext(CourtContext);
  if (!ctx) throw new Error('useCourt must be used inside CourtProvider');
  return ctx;
}

export { FRIENDS, USER_ID };
