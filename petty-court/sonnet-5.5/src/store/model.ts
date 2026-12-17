import type { Category, ExhibitId, FaceSpec, FriendId, Mood, PersonId, Plea, VoteKind } from '@/types';

export interface Stroke {
  d: string;
  color: string;
  w: number;
}

export interface Evidence {
  kind: 'text' | 'photo' | 'sketch' | 'exhibit';
  text?: string; // statement
  uri?: string; // photo (data uri)
  strokes?: Stroke[]; // sketch
  exhibit?: ExhibitId; // court artist's drawing
}

export interface Vote {
  juror: PersonId;
  vote: VoteKind;
  comment: string;
  mood: Mood;
  tag?: 'grudge' | 'conflict' | 'you' | 'plain';
}

export type Role = 'plaintiff' | 'defendant' | 'juror';
export type CaseStatus = 'served' | 'jury' | 'trial' | 'decided' | 'recess';

export interface PressResult {
  prompt: 'objection' | 'really' | 'record';
  promptLabel: string;
  outcome: 'crack' | 'double' | 'zinger';
  reply: string;
}

export interface AppealRec {
  ground: string;
  style: 'polite' | 'technical' | 'theatrical';
  outcome: 'overturned' | 'reduced' | 'upheld' | 'backfire';
  backfireKind?: 'doubled' | 'contempt' | 'crossclaim';
  headline?: string;
  text: string;
  at: number;
}

export interface CaseRec {
  id: string;
  createdAt: number;
  plaintiff: PersonId;
  defendant: PersonId;
  role: Role; // the user's role
  status: CaseStatus;
  chargeText: string;
  title: string;
  category: Category;
  thing: string;
  exhibit: ExhibitId;
  presetId?: string;
  evidence: Evidence[];
  plaintiffLine?: string;
  plea?: Plea;
  defense?: string;
  press?: PressResult;
  youVote?: VoteKind;
  youComment?: string;
  votes?: Vote[];
  verdict?: { guilty: boolean; g: number; n: number };
  revealed?: boolean; // game-show reveal watched
  sentenceId?: string;
  frivolousSentenceId?: string;
  mitigation?: string;
  appeal?: AppealRec;
  recessBy?: PersonId;
  fromGrudge?: string; // "this is about the vote on Juno's case"
  decidedAt?: number;
}

export type SentenceStatus = 'pending' | 'served' | 'lapsed' | 'commuted';

export interface SentenceRec {
  id: string;
  caseId: string;
  owner: PersonId; // who must serve it
  about: PersonId; // who was wronged (plaintiff) / who is owed
  text: string;
  short: string;
  effort: 'tiny' | 'small' | 'medium';
  kind: 'main' | 'frivolous' | 'contempt' | 'doubled' | 'reduced';
  createdAt: number;
  due: number;
  status: SentenceStatus;
  servedAt?: number;
  nags: number;
  lastNagAt?: number;
  proof?: Evidence;
  proofCaption?: string;
}

export interface Grudge {
  id: string;
  text: string;
  category: Category;
  kind: 'initial' | 'conviction' | 'vote' | 'unserved' | 'appeal';
  at: number;
  caseId?: string;
  resolved?: boolean;
}

export interface Rel {
  affinity: number; // -1..1 how they feel about you
  grudges: Grudge[];
}

export interface RecordEntry {
  id: string;
  who: PersonId; // the defendant
  by: PersonId; // the plaintiff
  category: Category;
  title: string;
  thing: string;
  outcome: 'guilty' | 'acquitted';
  at: number;
  caseId?: string;
  seeded?: boolean;
}

export interface FeedItem {
  id: string;
  at: number;
  kind: 'served' | 'verdict' | 'sentence' | 'nag' | 'appeal' | 'grudge' | 'forgive' | 'info';
  who?: PersonId;
  text: string;
  caseId?: string;
  sentenceId?: string;
  read: boolean;
}

export interface Settings {
  sound: boolean;
  music: boolean;
  haptics: boolean;
}

export interface SimState {
  nextServedAt: number;
  nextJuryAt: number;
  nextBuzzAt: number;
  counter: number; // monotonically increasing for ids/seeds
  lastTickAt: number;
}

export interface Me {
  name: string;
  face: FaceSpec;
}

export interface State {
  v: number;
  me: Me;
  cases: Record<string, CaseRec>;
  caseOrder: string[];
  sentences: Record<string, SentenceRec>;
  rel: Record<FriendId, Rel>;
  record: RecordEntry[];
  feed: FeedItem[];
  settings: Settings;
  sim: SimState;
  flags: { firstCaseFiled: boolean; seenRules: boolean; seenVerdictHint: boolean };
  /** per defendant: timestamps of cases filed against them by you (cooling-off) */
  filedAgainst: Record<string, number[]>;
}
