export type FriendId = 'maya' | 'marcus' | 'priya' | 'theo' | 'jonah' | 'sofia' | 'danny' | 'bea';
export type PersonId = FriendId | 'you';
export type CrimeCategory = 'food' | 'time' | 'stuff' | 'social' | 'chores';
export type PleaChoice = 'guilty' | 'not_guilty' | 'no_contest';
export type VoteChoice = 'guilty' | 'not_guilty';
export type CasePhase = 'filed' | 'plea' | 'voting' | 'deliberating' | 'serving' | 'closed';
export type CaseOrigin = 'seed' | 'user' | 'incoming';

export type IconName =
  | 'docket'
  | 'gavel'
  | 'folder'
  | 'back'
  | 'close'
  | 'chevronRight'
  | 'check'
  | 'plus'
  | 'pen'
  | 'camera'
  | 'quote'
  | 'share'
  | 'soundOn'
  | 'soundOff'
  | 'send'
  | 'shield'
  | 'sparkle'
  | 'clock'
  | 'eye'
  | 'scales'
  | 'bell'
  | 'refresh'
  | 'copy'
  | 'download'
  | 'vote'
  | 'fries'
  | 'shower'
  | 'charger'
  | 'leftovers'
  | 'ghost'
  | 'aux'
  | 'dip'
  | 'spoiler'
  | 'hoodie'
  | 'wifi'
  | 'dishes'
  | 'voice'
  | 'lastbite'
  | 'cancel'
  | 'replyall'
  | 'brunch'
  | 'blanket'
  | 'carton'
  | 'fall'
  | 'image'
  | 'trash'
  | 'undo'
  | 'stamp'
  | 'gallery';

export interface DrawPath {
  d: string;
  color: string;
  width: number;
}

export interface EvidenceItem {
  id: string;
  kind: 'sentence' | 'drawing' | 'photo';
  text?: string;
  paths?: DrawPath[];
  dataUri?: string;
  addedAt: number;
}

export interface Plea {
  choice: PleaChoice;
  statement: string;
  at: number;
}

export interface Vote {
  jurorId: PersonId;
  vote: VoteChoice;
  comment: string;
  at: number;
}

export interface SentenceTask {
  id: string;
  text: string;
  done: boolean;
  doneAt?: number;
  note?: string;
  struck?: boolean;
  appealTax?: boolean;
}

export interface Sentence {
  title: string;
  intro: string;
  tasks: SentenceTask[];
  createdAt: number;
  servedAt?: number;
  appealTax?: boolean;
  reduced?: boolean;
}

export interface Verdict {
  guilty: boolean;
  yes: number;
  no: number;
  at: number;
}

export interface AppealRecord {
  ground: string;
  statement: string;
  allowed: boolean;
  ruling: string;
  effect: string;
  at: number;
}

export interface CaseEvent {
  id: string;
  at: number;
  kind: 'filed' | 'plea' | 'vote' | 'verdict' | 'serve' | 'bailiff' | 'appeal' | 'incoming' | 'closed';
  text: string;
  actorId?: PersonId;
}

export interface CourtCase {
  id: string;
  caseNo: string;
  crimeId: string;
  charge: string;
  facts: string;
  category: CrimeCategory;
  icon: IconName;
  complainantId: PersonId;
  accusedId: PersonId;
  juryIds: PersonId[];
  evidence: EvidenceItem[];
  phase: CasePhase;
  plea?: Plea;
  votes: Vote[];
  votingStartedAt?: number;
  verdict?: Verdict;
  sentence?: Sentence;
  appeal?: AppealRecord;
  createdAt: number;
  closedAt?: number;
  origin: CaseOrigin;
  events: CaseEvent[];
  nudgeAt?: number;
  seedVoteDone?: boolean;
}

export interface Grudge {
  heat: number;
  note: string;
  updatedAt: number;
}

export interface FeedItem {
  id: string;
  at: number;
  actorId: PersonId;
  text: string;
  caseId?: string;
  fresh?: boolean;
}

export interface SeedRecord {
  id: string;
  charge: string;
  icon: IconName;
  category: CrimeCategory;
  verdict: 'guilty' | 'cleared';
  sentence?: string;
  note?: string;
  served?: boolean;
  date: string;
}

export interface GrudgeLink {
  withId: FriendId;
  text: string;
  status: string;
}

export interface Friend {
  id: FriendId;
  name: string;
  shortName: string;
  role: string;
  bg: string;
  bio: string;
  quote: string;
  alias: string;
  courtSays: string;
  harshness: number;
  categoryBias: Partial<Record<CrimeCategory, number>>;
  crimeBias?: Record<string, number>;
  grudges: GrudgeLink[];
  initialGrudge: { heat: number; note: string };
  records: SeedRecord[];
  pleas: Record<PleaChoice, string[]>;
  specialPleas?: Record<string, Partial<Record<PleaChoice, string>>>;
  voteLines: Record<VoteChoice, string[]>;
  specialVotes?: Record<string, Partial<Record<VoteChoice, string | string[]>>>;
  serviceNotes: string[];
  bailiffLines: string[];
}

export interface CrimeTemplate {
  id: string;
  category: CrimeCategory;
  charge: string;
  statute: string;
  icon: IconName;
  facts: string;
  evidenceLine: string;
  doodleIdea: string;
  sentenceTitle: string;
  sentenceIntro: string;
  tasks: string[];
  popularity: number;
}

export interface IncomingTemplate {
  crimeId: string;
  complainantId: FriendId;
  facts: string;
  evidenceLine: string;
  doodlePaths?: DrawPath[];
}

export interface AppState {
  version: number;
  cases: CourtCase[];
  grudges: Record<FriendId, Grudge>;
  feed: FeedItem[];
  nextCaseNo: number;
  incomingIndex: number;
  incomingReadyAt?: number;
  sound: boolean;
  seededAt: number;
}
