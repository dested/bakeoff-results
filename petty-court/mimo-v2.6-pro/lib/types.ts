import type { FaceId } from '../components/Face';

export type Category =
  | 'food'
  | 'time'
  | 'property'
  | 'digital'
  | 'social'
  | 'space';

export type Verdict = 'guilty' | 'not_guilty' | 'guilty_with_excuses' | 'mistrial';

export type Phase =
  | 'draft'
  | 'filed'
  | 'plea'
  | 'jury'
  | 'verdict'
  | 'sentenced'
  | 'serving'
  | 'served'
  | 'dismissed';

export type Evidence =
  | { kind: 'sentence'; text: string }
  | { kind: 'drawing'; strokes: number[][] }
  | { kind: 'photo'; uri: string; caption?: string };

export type Vote = 'guilty' | 'not_guilty' | 'abstain';

export type JurorVote = {
  jurorId: string;
  vote: Vote;
  comment: string;
  at: number;
};

export type Person = {
  id: string;
  name: string;
  nickname?: string;
  face: FaceId;
  blurb: string;
  voice: VoiceId;
  grudges: string[];
  catchphrase: string;
  allegiance: number;
};

export type VoiceId =
  | 'ferret'
  | 'warden'
  | 'late'
  | 'neat'
  | 'sleeper'
  | 'snorer'
  | 'storyteller'
  | 'aux'
  | 'archivist'
  | 'bites'
  | 'judge';

export type Crime = {
  id: string;
  category: Category;
  title: string;
  charge: string;
  flavor: string;
  evidencePrompts: string[];
  sentenceIds?: string[];
};

export type Sentence = {
  id: string;
  category: Category;
  text: string;
  servings: number;
  checkin: string[];
};

export type Case = {
  id: string;
  createdAt: number;
  category: Category;
  crimeId: string;
  title: string;
  charge: string;
  plaintiffId: string;
  accusedId: string;
  evidence: Evidence | null;
  phase: Phase;
  plea: string | null;
  votes: JurorVote[];
  verdict: Verdict | null;
  sentenceId: string | null;
  sentenceText: string | null;
  servingsDone: number;
  appealCount: number;
  pardon?: string;
  notes: string[];
};

export type Draft = {
  category: Category | null;
  crimeId: string | null;
  title: string;
  charge: string;
  accusedId: string | null;
  evidence: Evidence | null;
};
