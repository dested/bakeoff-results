export type Mood = 'neutral' | 'happy' | 'smug' | 'guilty' | 'shocked' | 'angry' | 'sad' | 'sideeye';

export type HairStyle =
  | 'buzz'
  | 'curly'
  | 'bun'
  | 'bob'
  | 'mop'
  | 'bald'
  | 'beanie'
  | 'long'
  | 'waves'
  | 'braids'
  | 'slick'
  | 'bun';

export interface Face {
  skin: string;
  head: 'round' | 'oval' | 'square' | 'heart';
  hair: HairStyle;
  hairColor: string;
  eyes: 'dot' | 'wide' | 'tired';
  brows: 'flat' | 'raised' | 'angry' | 'worried';
  mouth: 'smile' | 'grin' | 'flat' | 'smirk';
  glasses?: 'round' | 'square' | 'sunglasses' | 'reading';
  facialHair?: 'beard' | 'stubble' | 'mustache' | 'goatee';
  extras?: Array<'freckles' | 'blush' | 'earrings' | 'mole' | 'bandaid' | 'wrinkles'>;
  shirt: string;
  collar: 'round' | 'vneck' | 'shirt' | 'hoodie';
}

export type Category =
  | 'food'
  | 'time'
  | 'property'
  | 'chat'
  | 'plans'
  | 'noise'
  | 'money'
  | 'betrayal'
  | 'hygiene'
  | 'generic';

export interface Person {
  id: string;
  name: string;
  alias: string;
  tagline: string;
  face: Face;
  /** 0..1 how quick to convict */
  strict: number;
  /** 0..1 how often they file cases */
  petty: number;
  /** 0..1 base warmth toward "you" */
  warm: number;
  /** 0..1 how long they hold grudges */
  grudge: number;
  /** categories they are personally offended by */
  hates: Category[];
  /** categories they think are not real crimes */
  forgives: Category[];
  speaks: string;
}

export type Verdict = 'guilty' | 'notguilty' | 'mistrial';

export type EvidenceType = 'photo' | 'draw' | 'line' | 'stock' | 'none';

export interface Stroke {
  color: string;
  width: number;
  points: Array<[number, number]>;
}

export interface Evidence {
  type: EvidenceType;
  uri?: string | null;
  strokes?: Stroke[];
  text?: string;
  /** id of a drawn illustration shown as a "photo" */
  stock?: string;
}

export interface Case {
  id: string;
  no: number;
  prosecutorId: string;
  defendantId: string;
  chargeId: string;
  chargeText: string;
  category: Category;
  story?: string;
  evidence: Evidence;
  createdAt: number;
  /** where the trial is */
  stage: 'open' | 'plea' | 'rebuttal' | 'jury' | 'verdict' | 'sentence' | 'proof' | 'done';
  plea?: { kind: 'guilty' | 'notguilty' | 'nocontest'; text: string };
  rebuttal?: { text: string; sharp: number };
  votes?: Vote[];
  verdict?: Verdict;
  verdictAt?: number;
  sentence?: Sentence;
  appeal?: { ground: string; outcome?: 'overturned' | 'denied'; text?: string; at: number };
  /** a mistrial anyone can call; ends the case with no record */
  mistrialBy?: string;
  settled?: boolean;
  /** your vote when you sit on the jury */
  myVote?: boolean;
}

export interface Vote {
  jurorId: string;
  guilty: boolean;
  comment: string;
}

export interface Sentence {
  id: string;
  text: string;
  /** what the convicted has to hand over as proof */
  proof: 'photo' | 'draw' | 'text' | 'none';
  dueMs: number;
  issuedAt: number;
  status: 'owed' | 'submitted' | 'served' | 'rejected' | 'overdue';
  attempts: number;
  /** the convicted's submission */
  submission?: Evidence;
  /** the victim's reaction to the last submission */
  review?: string;
  servedAt?: number;
}

export interface Grudge {
  holderId: string;
  againstId: string;
  reason: string;
  since: number;
  weight: number;
  /** settled grudges are listed as "settled" and no longer count */
  settled?: boolean;
}

export interface Friendship {
  a: string;
  b: string;
  note: string;
}

export interface AppState {
  you: string;
  soundOn: boolean;
  caseCounter: number;
  cases: Case[];
  grudges: Grudge[];
  /** pending world timers */
  nextSummonAt: number;
  nextJurorAt: number;
  lastSeenAt: number;
  seeded: boolean;
  filmToursDone?: boolean;
}

export const YOU = 'you';

export function isYou(id: string) {
  return id === YOU;
}
