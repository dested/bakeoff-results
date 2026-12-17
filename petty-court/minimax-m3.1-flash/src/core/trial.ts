import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useCourt, ME_ID } from './store';
import { ROSTER } from './data/roster';
import { makeRng } from './rng';
import { haptic } from './haptics';
import { playSound } from './sound';
import {
  appealOutcome,
  buildSentence,
  friendById,
  juryComment,
  pleaFor,
  verdictLine,
  type AppealResult,
} from './derive';
import type { CaseRecord, VerdictKind } from './types';

export type TrialPhase =
  | 'idle'
  | 'notified'
  | 'awaiting_plea'
  | 'plea'
  | 'session'
  | 'deliberation'
  | 'voting'
  | 'verdict'
  | 'sentencing'
  | 'done';

type Timer = ReturnType<typeof setTimeout>;

export function useTrial(caseId: string, opts?: { autoStart?: boolean }) {
  const { state, dispatch } = useCourt();
  const c = useMemo(
    () => state.cases.find((x) => x.id === caseId),
    [state.cases, caseId]
  );
  const [phase, setPhase] = useState<TrialPhase>('idle');
  const [pleaText, setPleaText] = useState('');
  const [verdictRun, setVerdictRun] = useState(0);
  const [appeal, setAppeal] = useState<AppealResult | null>(null);
  const [appealRun, setAppealRun] = useState(0);
  const timers = useRef<Timer[]>([]);
  const started = useRef(false);
  // Each phase does its work exactly once. The case object changes identity
  // every time the court dispatches something, so without this the phases
  // would queue their work over and over again.
  const fired = useRef<Record<string, boolean>>({});
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const clear = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);

  const later = useCallback((ms: number, fn: () => void) => {
    const t = setTimeout(() => {
      timers.current = timers.current.filter((x) => x !== t);
      fn();
    }, ms);
    timers.current.push(t);
  }, []);

  useEffect(() => clear, [clear]);

  const jury = useMemo(() => {
    if (!c) return [] as string[];
    return ROSTER.map((f) => f.id).filter((id) => id !== c.defendantId);
  }, [c]);

  const userIsDefendant = c?.defendantId === ME_ID;
  const userIsJury = !!c && c.defendantId !== ME_ID;

  /** Kick the whole thing off. */
  const begin = useCallback(() => {
    if (!c || started.current) return;
    started.current = true;
    if (userIsDefendant) {
      setPhase('awaiting_plea');
    } else {
      setPhase('notified');
      playSound('bell', { volume: 0.7 });
      later(1500, () => setPhase('plea'));
    }
  }, [c, userIsDefendant, later]);

  useEffect(() => {
    if (!c) return;
    if (c.status === 'filed' && phase === 'idle' && opts?.autoStart !== false) {
      begin();
    }
    if (c.status === 'in_trial' && phase === 'idle') {
      setPhase('session');
    }
  }, [c, phase, begin, opts?.autoStart]);

  // The plea lands.
  useEffect(() => {
    if (!c || phase !== 'plea' || fired.current.plea) return;
    fired.current.plea = true;
    const friend = friendById(c.defendantId);
    if (!friend) return;
    const p = pleaFor(friend, c);
    let i = 0;
    const tick = () => {
      i += 1;
      setPleaText(p.text.slice(0, i));
      playSound('type', { volume: 0.5 });
      if (i < p.text.length) {
        later(26, tick);
      } else {
        later(700, () => {
          dispatch({ type: 'plea', caseId: c.id, kind: p.kind, text: p.text });
          setPhase('session');
        });
      }
    };
    later(200, tick);
  }, [c, phase, dispatch, later]);

  // The court convenes.
  useEffect(() => {
    if (phase !== 'session') return;
    playSound('gavel', { volume: 0.9 });
    void haptic('heavy');
    later(1200, () => setPhase('deliberation'));
  }, [phase, later]);

  // Jury deliberation: comments, then votes.
  useEffect(() => {
    if (!c || phase !== 'deliberation' || fired.current.deliberation) return;
    fired.current.deliberation = true;
    const rng = makeRng(`${c.id}:deliberation`);
    const commenters = rng.shuffle(jury).slice(0, Math.min(4, jury.length));
    let delay = 400;
    commenters.forEach((fid, i) => {
      later(delay, () => {
        const friend = friendById(fid);
        if (!friend) return;
        const vote: VerdictKind = decideVote(friend, c, rng);
        dispatch({ type: 'comment', caseId: c.id, friendId: fid, text: juryComment(friend, c, vote), vote });
        playSound('type', { volume: 0.45 });
      });
      delay += 1150 + Math.round(rng.next() * 750);
      if (i === commenters.length - 1) {
        later(delay + 400, () => setPhase('voting'));
      }
    });
  }, [c, phase, jury, dispatch, later]);

  // Votes are cast one by one.
  useEffect(() => {
    if (!c || phase !== 'voting' || fired.current.voting) return;
    fired.current.voting = true;
    const rng = makeRng(`${c.id}:voting`);
    const order = rng.shuffle(jury);
    let delay = 200;
    order.forEach((fid) => {
      later(delay, () => {
        const friend = friendById(fid);
        if (!friend) return;
        const vote = decideVote(friend, c, rng);
        dispatch({ type: 'vote', caseId: c.id, friendId: fid, vote });
        playSound('blip', { volume: 0.8 });
        void haptic('tick');
      });
      delay += 480;
    });
    // The player's own vote, cast automatically but changeable until the verdict.
    later(delay + 300, () => {
      if (userIsJury) {
        const vote: VerdictKind = rng.chance(0.62) ? 'guilty' : 'innocent';
        dispatch({ type: 'vote', caseId: c.id, friendId: ME_ID, vote });
      }
      later(900, () => setPhase('verdict'));
    });
  }, [c, phase, jury, dispatch, later, userIsJury]);

  // The verdict.
  useEffect(() => {
    if (!c || phase !== 'verdict' || fired.current.verdict) return;
    fired.current.verdict = true;
    const votes = Object.values(c.votes);
    const guilty = votes.filter((v) => v === 'guilty').length;
    const innocent = votes.filter((v) => v === 'innocent').length;
    const isGuilty = guilty > innocent;
    playSound('drumroll', { volume: 0.85 });
    later(2400, () => {
      dispatch({
        type: 'verdict',
        caseId: c.id,
        guilty: isGuilty,
        line: verdictLine(c, isGuilty, state.me.name),
      });
      setVerdictRun((r) => r + 1);
      playSound('stamp', { volume: 1 });
      void haptic('heavy');
      if (isGuilty) playSound('crowd', { volume: 0.7 });
      else playSound('cheer', { volume: 0.7 });
      later(1800, () => setPhase('sentencing'));
    });
  }, [c, phase, dispatch, later, state.me.name]);

  // The sentence.
  useEffect(() => {
    if (!c || phase !== 'sentencing' || fired.current.sentencing) return;
    fired.current.sentencing = true;
    if (c.verdict && !c.sentence) {
      const rng = makeRng(`${c.id}:sentence`);
      const sentence = buildSentence(c, rng);
      dispatch({ type: 'sentence', caseId: c.id, sentence });
      playSound('sent', { volume: 0.9 });
      void haptic('impact');
    }
    later(1500, () => setPhase('done'));
  }, [c, phase, dispatch, later]);

  const plead = useCallback(
    (kind: 'guilty' | 'innocent' | 'silent') => {
      if (!c) return;
      const text =
        kind === 'guilty'
          ? 'Fine. Guilty. Write it down and make it official.'
          : kind === 'innocent'
            ? 'Not guilty. And I want it on the record that I said no.'
            : 'I decline to comment. I am going to make a coffee.';
      dispatch({ type: 'plea', caseId: c.id, kind, text });
      setPhase('session');
    },
    [c, dispatch]
  );

  const castVote = useCallback(
    (vote: VerdictKind) => {
      if (!c) return;
      dispatch({ type: 'vote', caseId: c.id, friendId: ME_ID, vote });
      playSound('blip', { volume: 0.9 });
    },
    [c, dispatch]
  );

  const doAppeal = useCallback(() => {
    if (!c || !c.sentence) return null;
    const rng = makeRng(`${c.id}:appeal:${Date.now()}`);
    const result = appealOutcome(c, rng);
    dispatch({
      type: 'appeal',
      caseId: c.id,
      outcome: result.outcome,
      note: result.note,
      sentence: result.sentence,
    });
    setAppeal(result);
    setAppealRun((r) => r + 1);
    playSound(result.outcome === 'reduced' || result.outcome === 'acquitted' ? 'cheer' : 'boo', {
      volume: 0.8,
    });
    void haptic(result.outcome === 'doubled' ? 'error' : 'success');
    return result;
  }, [c, dispatch]);

  const serve = useCallback(() => {
    if (!c) return;
    dispatch({ type: 'serve', caseId: c.id });
    playSound('coin', { volume: 0.9 });
    void haptic('success');
  }, [c, dispatch]);

  const forgive = useCallback(() => {
    if (!c) return;
    dispatch({ type: 'forgive', caseId: c.id });
    playSound('cheer', { volume: 0.6 });
    void haptic('success');
  }, [c, dispatch]);

  return {
    c,
    phase,
    pleaText,
    verdictRun,
    appeal,
    appealRun,
    jury,
    userIsDefendant,
    userIsJury,
    plead,
    castVote,
    doAppeal,
    serve,
    forgive,
    begin,
  };
}

function decideVote(friend: any, c: CaseRecord, rng: ReturnType<typeof makeRng>): VerdictKind {
  if (!friend) return 'innocent';
  // Grudges push towards guilty, affection towards innocent.
  const grudge =
    c.defendantId && friend.grudges.some((g: { against: string }) => g.against === c.defendantId);
  const bias = grudge ? 0.26 : 0;
  const severityBias = c.severity >= 3 ? 0.16 : c.severity === 2 ? 0.06 : -0.04;
  const base = 0.54 + bias + severityBias;
  return rng.next() < base ? 'guilty' : 'innocent';
}
