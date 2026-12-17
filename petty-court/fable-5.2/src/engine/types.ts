import type { CrimeCat, GuestId, PersonId } from '@/content/types';

/** A finger stroke: flat [x0, y0, x1, y1, ...] normalised to 0..1 of the pad. */
export type Stroke = number[];

export type Evidence =
  | { kind: 'none' }
  | { kind: 'sentence'; text: string }
  | { kind: 'drawing'; strokes: Stroke[] }
  | { kind: 'photo'; uri: string }
  /** the court sketch artist: the stand-in when there is no camera */
  | { kind: 'sketch'; cat: CrimeCat };

export type Speaker = PersonId | 'judge' | 'bailiff';
export type PleaKind = 'guilty' | 'notGuilty' | 'excuse';

export interface FeedItem {
  id: string;
  at: number;
  who: Speaker;
  kind: 'say' | 'plea' | 'vote' | 'rebuttal' | 'evidence' | 'note' | 'proof' | 'stamp';
  text: string;
  guilty?: boolean;
  pleaKind?: PleaKind;
  /** secret ballot: hidden until the verdict is read */
  sealed?: boolean;
  /** said to one person in particular */
  to?: PersonId;
  stamp?: 'guilty' | 'notGuilty' | 'served' | 'overturned' | 'upheld' | 'backfire' | 'settled' | 'sealed' | 'pardoned';
  evidence?: Evidence;
}

export interface Vote {
  by: PersonId;
  guilty: boolean;
  text: string;
  at: number;
  sealed?: boolean;
}

/** plea: waiting for the accused · jury: votes coming in · ready: verdict waiting to be heard · done */
export type Stage = 'open' | 'plea' | 'jury' | 'ready' | 'done';
export type Outcome = 'guilty' | 'notGuilty' | 'settled' | 'sealed';
export type SentenceStatus = 'owed' | 'proof' | 'served' | 'overturned' | 'pardoned';
export type AppealResult = 'overturned' | 'upheld' | 'backfire';

export interface Sentence {
  presetId: string;
  title: string;
  text: string;
  status: SentenceStatus;
  addOn?: string;
  proofText?: string;
  rejected: number;
  appeal?: AppealResult;
  servedAt?: number;
  nudges: number;
  /** the player has watched the sentence being read out */
  revealed: boolean;
  revealedAt?: number;
}

export interface Pending {
  at: number;
  type: string;
  n?: number;
}

export interface Case {
  id: string;
  no: number;
  plaintiff: PersonId;
  defendant: PersonId;
  crimeId?: string;
  cat: CrimeCat;
  /** what happened, in the plaintiff's words */
  chip: string;
  thing: string;
  charge: string;
  statute: string;
  evidence: Evidence;
  createdAt: number;
  stage: Stage;
  jurors: PersonId[];
  /** decides the jury order, the plea and every juror's mood on the day */
  seed: number;
  plea?: { kind: PleaKind; text: string };
  votes: Vote[];
  feed: FeedItem[];
  pending: Pending[];
  typing?: Speaker;
  verdict?: { guilty: boolean; g: number; n: number; at: number };
  outcome?: Outcome;
  sentence?: Sentence;
  closedAt?: number;
  /** invented history from before the player arrived */
  seeded?: boolean;
  rebutted?: boolean;
  closingUsed?: boolean;
  /** every change this case made to who is cross with whom: [holder, about, delta] */
  deltas?: [PersonId, PersonId, number][];
}

export type MemoryKind = 'votedGuilty' | 'sued' | 'rejectedProof' | 'wonAgainst' | 'appealed';
export interface Memory {
  holder: PersonId;
  about: PersonId;
  kind: MemoryKind;
  thing: string;
  caseId: string;
  at: number;
  /** how many times the holder has already brought this up in court (nobody likes a broken record) */
  used?: number;
}

export interface State {
  v: number;
  you: { name: string; look: number };
  /** real people at the table */
  guests: { id: GuestId; name: string; look: number }[];
  cases: Record<string, Case>;
  order: string[];
  nextNo: number;
  grudge: Record<string, number>;
  memories: Memory[];
  used: string[];
  world: Pending[];
  firstFiled: boolean;
  verdictsSeen: number;
  muted: boolean;
  lastOpen: number;
  away?: { cases: string[] };
}
