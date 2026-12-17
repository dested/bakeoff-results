import React, { createContext, PropsWithChildren, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CRIMES, crime, juryComment, PEOPLE, person, pleaFor, sentenceFor, Sentence } from '../data/court';
import { playSound, setSoundEnabled } from '../lib/audio';

export type Point = { x: number; y: number };
export type Evidence = { kind: 'sentence' | 'drawing' | 'photo'; text: string; uri?: string; strokes?: Point[][] };
export type Vote = { jurorId: string; guilty: boolean; comment: string; at: number };
export type Activity = { id: string; text: string; at: number; kind?: 'filing' | 'plea' | 'vote' | 'verdict' | 'service' | 'appeal' };
export type CaseStatus = 'plea' | 'jury' | 'verdict' | 'sentence' | 'serving' | 'served' | 'closed';
export type CourtCase = {
  id: string; number: string; createdAt: number; plaintiffId: string; defendantId: string; crimeId: string;
  customTitle?: string; customAccusation?: string; evidence: Evidence; status: CaseStatus; plea?: string;
  juryCalled: boolean; votes: Vote[]; verdict?: 'guilty' | 'not-guilty'; sentence?: Sentence;
  completedTasks: number[]; appealed?: boolean; appealResult?: 'backfired' | 'reduced' | 'upheld'; appealGrounds?: string;
  activity: Activity[];
};

type FileResult = { id?: string; error?: string };
type CourtContext = {
  cases: CourtCase[]; soundOn: boolean; setSoundOn: (v: boolean) => void; notice: string; setNotice: (v: string) => void;
  fileCase: (defendantId: string, crimeId: string, evidence: Evidence, customTitle?: string, customAccusation?: string) => FileResult;
  submitPlea: (id: string, plea: string) => void; callJury: (id: string) => void; addNextVote: (id: string) => void;
  castUserVote: (id: string, guilty: boolean, comment?: string) => void; revealVerdict: (id: string) => void;
  startService: (id: string) => void; toggleTask: (id: string, index: number) => void; markServed: (id: string) => void;
  appealCase: (id: string, grounds: string) => 'backfired' | 'reduced' | 'upheld'; getCase: (id?: string) => CourtCase | undefined;
  juryFor: (c: CourtCase) => string[]; optOut: (id: string) => void; resetCourt: () => void;
};

const Court = createContext<CourtContext | null>(null);
export const isFilm = Platform.OS === 'web' && typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('film') === '1';
const STORAGE_KEY = 'petty-court-v1';
const now = Date.now();
const act = (text: string, kind: Activity['kind'] = 'filing', offset = 0): Activity => ({ id: `${Math.random()}-${text}`, text, kind, at: now - offset });
const evidenceFor = (crimeId: string): Evidence => ({ kind: 'sentence', text: crime(crimeId).evidence });

function seedCases(): CourtCase[] {
  const communitySnackSentence = sentenceFor('last-snack', 'seed-community-snack');
  const readSentence = sentenceFor('left-on-read', 'seed-read');
  const playlistSentence = sentenceFor('playlist', 'seed-playlist');
  return [
    { id: 'charger-live', number: 'PC–0042', createdAt: now - 1000 * 60 * 18, plaintiffId: 'you', defendantId: 'theo', crimeId: 'charger', evidence: evidenceFor('charger'), status: 'jury', plea: pleaFor('theo', 'charger'), juryCalled: true, completedTasks: [],
      votes: [{ jurorId: 'zadie', guilty: true, comment: juryComment('zadie', true, 'charger'), at: now - 60000 }, { jurorId: 'felix', guilty: true, comment: juryComment('felix', true, 'charger'), at: now - 40000 }],
      activity: [act('Felix voted guilty: “The battery percentage is basically a confession.”', 'vote', 40000), act('Theo entered a heavily annotated defence.', 'plea', 100000), act('You filed The Great Cable Custody Dispute.', 'filing', 1080000)] },
    { id: 'incoming-shower', number: 'PC–0043', createdAt: now - 1000 * 60 * 5, plaintiffId: 'maya', defendantId: 'you', crimeId: 'on-my-way', evidence: evidenceFor('on-my-way'), status: 'plea', juryCalled: false, votes: [], completedTasks: [],
      activity: [act('Maya filed against you. The shower has been subpoenaed.', 'filing', 300000)] },
    { id: 'jury-duty', number: 'PC–0039', createdAt: now - 1000 * 60 * 55, plaintiffId: 'priya', defendantId: 'zadie', crimeId: 'playlist', evidence: evidenceFor('playlist'), status: 'jury', juryCalled: true, votes: [], completedTasks: [], activity: [act('Your jury summons arrived. Priya v. Zadie. Four skips. No chorus.', 'filing', 3300000)] },
    { id: 'read-record', number: 'PC–0031', createdAt: now - 1000 * 60 * 60 * 26, plaintiffId: 'felix', defendantId: 'you', crimeId: 'left-on-read', evidence: evidenceFor('left-on-read'), status: 'serving', plea: pleaFor('you', 'left-on-read'), juryCalled: true, votes: [], verdict: 'guilty', sentence: readSentence, completedTasks: [0],
      activity: [act('You completed “Answer the original message.” One task remains suspiciously easy.', 'service', 4000000), act('Verdict: guilty of administrative disappearance.', 'verdict', 90000000)] },
    { id: 'playlist-served', number: 'PC–0024', createdAt: now - 1000 * 60 * 60 * 74, plaintiffId: 'zadie', defendantId: 'you', crimeId: 'playlist', evidence: evidenceFor('playlist'), status: 'served', plea: pleaFor('you', 'playlist'), juryCalled: true, votes: [], verdict: 'guilty', sentence: playlistSentence, completedTasks: [0, 1, 2],
      activity: [act('Sentence served. The three-song peace queue was described as “mostly listenable”.', 'service', 250000000), act('Zadie still brings up the chorus. Fondly. Loudly.', 'verdict', 260000000)] },
    { id: 'snack-acquitted', number: 'PC–0018', createdAt: now - 1000 * 60 * 60 * 120, plaintiffId: 'you', defendantId: 'maya', crimeId: 'last-snack', evidence: evidenceFor('last-snack'), status: 'closed', plea: pleaFor('maya', 'last-snack'), juryCalled: true, votes: [], verdict: 'not-guilty', completedTasks: [],
      activity: [act('Not guilty. The wrapper’s testimony was ruled “too crinkly to verify”.', 'verdict', 430000000), act('You filed The Final Crumb Incident.', 'filing', 432000000)] },
    { id: 'cushion-acquitted', number: 'PC–0014', createdAt: now - 1000 * 60 * 60 * 150, plaintiffId: 'noor', defendantId: 'jules', crimeId: 'saved-seat', evidence: evidenceFor('saved-seat'), status: 'closed', plea: pleaFor('jules', 'saved-seat'), juryCalled: true, votes: [], verdict: 'not-guilty', completedTasks: [],
      activity: [act('The jacket’s security credentials could not be verified. Jules left with the cushion’s blessing.', 'verdict', 520000000)] },
    { id: 'community-snack', number: 'PC–0009', createdAt: now - 1000 * 60 * 60 * 190, plaintiffId: 'lena', defendantId: 'ben', crimeId: 'last-snack', evidence: evidenceFor('last-snack'), status: 'served', plea: pleaFor('ben', 'last-snack'), juryCalled: true, votes: [], verdict: 'guilty', sentence: communitySnackSentence, completedTasks: [0, 1, 2],
      activity: [act('Ben served a two-sentence tribute to the wrapper. Lena called it “adequately crinkled”.', 'service', 640000000)] },
  ];
}

function hash(text: string) { let n = 0; for (let i = 0; i < text.length; i += 1) n = ((n << 5) - n + text.charCodeAt(i)) | 0; return Math.abs(n); }
function jurorsFor(c: CourtCase) {
  const pool = PEOPLE.filter(p => p.id !== c.plaintiffId && p.id !== c.defendantId).map(p => p.id);
  const offset = hash(c.id + c.crimeId) % pool.length;
  if (c.plaintiffId !== 'you' && c.defendantId !== 'you') {
    const others = pool.filter(id => id !== 'you');
    const otherOffset = hash(c.id + c.crimeId) % others.length;
    return ['you', ...[...others.slice(otherOffset), ...others.slice(0, otherOffset)].slice(0, 4)];
  }
  return [...pool.slice(offset), ...pool.slice(0, offset)].slice(0, 5);
}
function voteFor(jurorId: string, c: CourtCase) {
  const appetite: Record<string, number> = { you: 5, maya: 4, theo: 8, priya: 7, jules: 6, noor: 4, ben: 5, zadie: 6, felix: 7, lena: 6 };
  const crimeBias = ['fries', 'charger', 'on-my-way'].includes(c.crimeId) ? 1 : 0;
  return (hash(`${jurorId}-${c.id}-${c.crimeId}`) % 10) < (appetite[jurorId] || 5) + crimeBias;
}

export function containsUnkindness(text: string) {
  return /\b(ugly|stupid|idiot|loser|dumb|fat|worthless|hate you|kill yourself|kys|retard|bitch|slut|whore|faggot|nigger|tranny|psycho|freak)\b/i.test(text);
}

export function CourtProvider({ children }: PropsWithChildren) {
  const [cases, setCases] = useState<CourtCase[]>(seedCases);
  const [soundOn, setSoundState] = useState(true);
  const [notice, setNotice] = useState('');
  const [hydrated, setHydrated] = useState(isFilm);
  const casesRef = useRef(cases);
  casesRef.current = cases;

  useEffect(() => {
    if (isFilm) { void AsyncStorage.removeItem(STORAGE_KEY).catch(() => undefined); return; }
    let alive = true;
    void AsyncStorage.getItem(STORAGE_KEY).then(raw => {
      if (!alive) return;
      if (raw) try { const saved = JSON.parse(raw); if (Array.isArray(saved.cases)) setCases(saved.cases); if (typeof saved.soundOn === 'boolean') { setSoundState(saved.soundOn); setSoundEnabled(saved.soundOn); } } catch { /* Keep the original docket if storage is malformed. */ }
      setHydrated(true);
    }).catch(() => setHydrated(true));
    return () => { alive = false; };
  }, []);
  useEffect(() => { if (hydrated && !isFilm) void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ cases, soundOn })).catch(() => undefined); }, [cases, hydrated, soundOn]);
  useEffect(() => { if (isFilm) return; const notes = [
    'Noor has reopened the cushion constitution. Ben is taking minutes.',
    'Jules objected to a verdict on the grounds of “insufficient gasp”.',
    'Lena awarded someone one restorative biscuit. The gallery is pleased.',
    'Zadie remembers the skipped chorus. She always remembers the chorus.',
  ]; let i = 0; const timer = setInterval(() => { setNotice(notes[i++ % notes.length]); setTimeout(() => setNotice(''), 5500); }, 38000); return () => clearInterval(timer); }, []);
  useEffect(() => {
    if (isFilm) return;
    const timer = setTimeout(() => {
      if (casesRef.current.some(c => c.defendantId === 'you' && c.status === 'plea')) return;
      const options = [{ friend: 'lena', crime: 'last-snack' }, { friend: 'jules', crime: 'saved-seat' }, { friend: 'noor', crime: 'hoodie' }];
      const pick = options[Math.floor(Date.now() / 1000) % options.length];
      const id = `incoming-${Date.now()}`;
      const filed: CourtCase = { id, number: `PC–${String(50 + casesRef.current.length).padStart(4, '0')}`, createdAt: Date.now(), plaintiffId: pick.friend, defendantId: 'you', crimeId: pick.crime, evidence: evidenceFor(pick.crime), status: 'plea', juryCalled: false, votes: [], completedTasks: [], activity: [act(`${person(pick.friend).name} filed a fresh complaint. The group chat has gone suspiciously quiet.`)] };
      setCases(old => [filed, ...old]); setNotice(`${person(pick.friend).name} just filed against you: ${crime(pick.crime).label}. Your defence awaits.`);
      setTimeout(() => setNotice(''), 6500);
    }, 75000);
    return () => clearTimeout(timer);
  }, []);

  const update = (id: string, change: (c: CourtCase) => CourtCase) => setCases(old => old.map(c => c.id === id ? change(c) : c));
  const value = useMemo<CourtContext>(() => ({
    cases, soundOn, notice, setNotice,
    setSoundOn: (v) => { setSoundState(v); setSoundEnabled(v); },
    getCase: (id) => cases.find(c => c.id === id),
    juryFor: jurorsFor,
    fileCase: (defendantId, crimeId, evidence, customTitle, customAccusation) => {
      const dirty = [customTitle, customAccusation, evidence.text].filter(Boolean).some(t => containsUnkindness(t || ''));
      if (dirty) return { error: 'Court hears crimes, not cruelty. Try the fries, not the friend.' };
      const duplicate = casesRef.current.find(c => c.defendantId === defendantId && c.plaintiffId === 'you' && c.crimeId === crimeId && !['served', 'closed'].includes(c.status));
      if (duplicate) return { error: `This grudge is already in session. One trial per tiny crime — no pile-ons.`, id: duplicate.id };
      const id = isFilm ? 'film-case' : `case-${Date.now()}`;
      const number = isFilm ? 'PC–0044' : `PC–${String(44 + casesRef.current.length).padStart(4, '0')}`;
      const created: CourtCase = { id, number, createdAt: Date.now(), plaintiffId: 'you', defendantId, crimeId, evidence, customTitle, customAccusation, status: 'plea', juryCalled: false, votes: [], completedTasks: [], activity: [act(`${person(defendantId).name} has been served. Dramatic gasp expected shortly.`)] };
      setCases(old => [created, ...old]); playSound('stamp');
      return { id };
    },
    submitPlea: (id, plea) => {
      if (containsUnkindness(plea)) return;
      update(id, c => ({ ...c, plea, activity: [act(`${person(c.defendantId).name}: “${plea}”`, 'plea'), ...c.activity] })); playSound('swoosh');
    },
    callJury: (id) => { update(id, c => ({ ...c, juryCalled: true, status: 'jury', activity: [act('Five jurors have put their phones away. Mostly.', 'vote'), ...c.activity] })); playSound('swoosh'); },
    addNextVote: (id) => {
      const c = casesRef.current.find(item => item.id === id); if (!c || c.status !== 'jury') return;
      const jurorId = jurorsFor(c)[c.votes.length]; if (!jurorId || jurorId === 'you') return;
      const guilty = voteFor(jurorId, c); const comment = juryComment(jurorId, guilty, c.crimeId);
      update(id, old => old.votes.length >= 5 ? old : ({ ...old, votes: [...old.votes, { jurorId, guilty, comment, at: Date.now() }], activity: [act(`${person(jurorId).name} voted ${guilty ? 'guilty' : 'not guilty'}.`, 'vote'), ...old.activity] }));
      playSound('stamp');
    },
    castUserVote: (id, guilty, comment) => {
      const c = casesRef.current.find(item => item.id === id); if (!c) return;
      if (comment && containsUnkindness(comment)) return;
      const text = comment?.trim() || juryComment('you', guilty, c.crimeId);
      update(id, old => old.votes.some(v => v.jurorId === 'you') ? old : ({ ...old, votes: [...old.votes, { jurorId: 'you', guilty, comment: text, at: Date.now() }], activity: [act(`You voted ${guilty ? 'guilty' : 'not guilty'}. Your jury badge remains imaginary.`, 'vote'), ...old.activity] })); playSound('stamp');
    },
    revealVerdict: (id) => {
      const c = casesRef.current.find(item => item.id === id); if (!c || c.votes.length < 5) return;
      const guilty = c.votes.filter(v => v.guilty).length >= 3;
      update(id, old => ({ ...old, status: 'verdict', verdict: guilty ? 'guilty' : 'not-guilty', sentence: guilty ? sentenceFor(old.crimeId, old.id) : undefined, activity: [act(guilty ? 'GUILTY. The tiny gavel has spoken.' : 'NOT GUILTY. Someone owes the wrapper an apology.', 'verdict'), ...old.activity] }));
      playSound('gavel'); setTimeout(() => { playSound(guilty ? 'fanfare' : 'success'); playSound('cheer'); }, 280);
    },
    startService: (id) => { update(id, c => ({ ...c, status: 'serving', activity: [act('Sentence accepted. The court has unreasonably high hopes.', 'service'), ...c.activity] })); playSound('swoosh'); },
    toggleTask: (id, index) => { update(id, c => ({ ...c, completedTasks: c.completedTasks.includes(index) ? c.completedTasks.filter(i => i !== index) : [...c.completedTasks, index] })); playSound('stamp'); },
    markServed: (id) => { update(id, c => c.sentence && c.completedTasks.length >= c.sentence.tasks.length ? ({ ...c, status: 'served', activity: [act('SENTENCE SERVED. Grudge downgraded to an anecdote.', 'service'), ...c.activity] }) : c); playSound('success'); },
    appealCase: (id, grounds) => {
      const c = casesRef.current.find(item => item.id === id); if (!c?.sentence) return 'upheld';
      const roll = hash(id + grounds) % 5; const result = roll <= 2 ? 'backfired' : roll === 3 ? 'reduced' : 'upheld';
      update(id, old => {
        if (!old.sentence) return old;
        const sentence = result === 'backfired' ? { ...old.sentence, title: `${old.sentence.title} II: The Backfire`, tasks: [...old.sentence.tasks, old.sentence.appealTwist] } : result === 'reduced' ? { ...old.sentence, title: `${old.sentence.title} (Mercy Edition)`, tasks: old.sentence.tasks.slice(0, 2) } : old.sentence;
        return { ...old, appealed: true, appealResult: result, appealGrounds: grounds, sentence, status: 'sentence', completedTasks: result === 'reduced' ? old.completedTasks.filter(i => i < 2) : old.completedTasks, activity: [act(`Appeal ${result === 'backfired' ? 'BACKFIRED' : result}. The Chaos Bench has left the building.`, 'appeal'), ...old.activity] };
      });
      playSound(result === 'backfired' ? 'gavel' : 'success'); return result;
    },
    optOut: (id) => { update(id, c => ({ ...c, status: 'closed', verdict: undefined, sentence: undefined, completedTasks: [], activity: [act('Case closed by consent. No verdict, no penalty, no hard feelings.', 'service'), ...c.activity] })); setNotice('Case closed. Friendship outranks the bit.'); playSound('success'); },
    resetCourt: () => { setCases(seedCases()); setNotice('Fresh docket. Same suspicious friends.'); },
  }), [cases, notice, soundOn]);

  return <Court.Provider value={value}>{children}</Court.Provider>;
}

export function useCourt() { const context = useContext(Court); if (!context) throw new Error('useCourt outside provider'); return context; }
export function caseTitle(c: CourtCase) { return c.customTitle?.trim() || crime(c.crimeId).title; }
export function caseAccusation(c: CourtCase) { return c.customAccusation?.trim() || crime(c.crimeId).accusation; }
export function caseProgress(c: CourtCase) { return c.status === 'plea' ? 1 : c.status === 'jury' ? 2 : c.status === 'verdict' ? 3 : 4; }
export function verdictTally(c: CourtCase) { return { guilty: c.votes.filter(v => v.guilty).length, innocent: c.votes.filter(v => !v.guilty).length }; }
export function allCrimes() { return CRIMES; }
