export type CrimeCategory =
  | 'fries'
  | 'omw'
  | 'charger'
  | 'read'
  | 'spoiler'
  | 'aux'
  | 'slice'
  | 'split'
  | 'custom';

export type AvatarExpression =
  | 'neutral'
  | 'smug'
  | 'shocked'
  | 'laughing'
  | 'guilty'
  | 'judge';

export interface FriendAppearance {
  skin: string;
  hairColor: string;
  hairStyle:
    | 'curly'
    | 'bob'
    | 'locs'
    | 'bun'
    | 'parted'
    | 'wavy'
    | 'buzz'
    | 'braids'
    | 'shortBeard'
    | 'tuft';
  shirtColor: string;
  bgTint: string;
  glasses?: 'tortoise' | 'wire' | 'cateye' | 'none';
  accessory?: 'hoops' | 'beanie' | 'headphones' | 'clips' | 'freckles' | 'beard' | 'blazer' | 'none';
}

export interface Friend {
  id: string;
  name: string;
  handle: string;
  isUser?: boolean;
  archetype: string;
  shortBio: string;
  probationNote: string;
  catchphrase: string;
  appearance: FriendAppearance;
  // Personality weights (0..1)
  traits: {
    strictness: number; // likelihood to vote guilty
    chaos: number;      // wildcard contrarian streak
    loyalty: number;    // softens for friends with high warmth
    foodSensitive: number;
    timeSensitive: number;
    techSensitive: number;
  };
  /** Pre-existing loyalties/rivalries with other IDs (-3..+3) */
  bonds: Record<string, number>;
}

export interface SketchStroke {
  color: string;
  width: number;
  points: { x: number; y: number }[];
}

export interface SketchStamp {
  id: string;
  kind: 'marker1' | 'circle' | 'arrow' | 'fry' | 'x';
  x: number;
  y: number;
}

export type ReenactmentSceneId =
  | 'empty_fries'
  | 'charger_hostage'
  | 'shower_omw'
  | 'read_receipt'
  | 'last_slice'
  | 'aux_crime'
  | 'fry_tribute';

export type Exhibit =
  | {
      kind: 'quote';
      quote: string;
      source: 'GROUP CHAT' | 'OVERHEARD' | 'RECEIPT' | 'EYEWITNESS';
      timestamp: string;
    }
  | {
      kind: 'sketch';
      strokes: SketchStroke[];
      stamps: SketchStamp[];
      caption: string;
    }
  | {
      kind: 'photo';
      uri?: string;
      reenactmentId?: ReenactmentSceneId;
      caption: string;
      takenAt: string;
    };

export type PleaType =
  | 'NOT GUILTY'
  | 'GUILTY (NO REGRETS)'
  | 'COUNTER-ACCUSATION'
  | 'TEMPORARY HANGRINESS'
  | 'PLEADS THE FIFTH';

export interface DefensePlea {
  pleaType: PleaType;
  statement: string;
  counterExhibit?: Exhibit;
  submittedAt: number;
}

export interface JuryVote {
  jurorId: string;
  vote: 'GUILTY' | 'NOT_GUILTY';
  comment: string;
  expression: AvatarExpression;
  revealed: boolean;
  isUserVote?: boolean;
}

export type AppealOutcome = 'GRANTED' | 'REDUCED' | 'BACKFIRED';

export interface AppealRecord {
  grounds: string;
  outcome: AppealOutcome;
  judgeQuip: string;
  revisedSentence?: string;
  filedAt: number;
}

export interface ProofOfService {
  note: string;
  exhibit?: Exhibit;
  submittedBy: string;
  submittedAt: number;
  accepted: boolean;
  rejectedOnce?: boolean;
}

export type CaseStatus =
  | 'SUMMONED'      // Filed, awaiting defendant plea
  | 'DELIBERATING'  // Plea entered, jury voting in progress
  | 'VERDICT_READY' // All votes in, ready for 10s Verdict Showstopper
  | 'SENTENCED'     // Guilty verdict revealed, sentence awaiting service
  | 'PROOF_SUBMITTED' // Defendant delivered proof, awaiting Plaintiff stamp
  | 'SERVED'        // Sentence fulfilled & stamped SERVED!
  | 'ACQUITTED'     // Not Guilty!
  | 'OVERTURNED'    // Appeal succeeded!
  | 'TRUCE';        // Dropped peacefully with love

export interface CourtCase {
  id: string;
  caseNumber: string;
  codeSection: string;
  category: CrimeCategory;
  title: string;
  plaintiffId: string;
  defendantId: string;
  exhibit: Exhibit;
  requestedSentence: string;
  createdAt: number;
  status: CaseStatus;
  plea?: DefensePlea;
  juryVotes: JuryVote[];
  verdict?: 'GUILTY' | 'NOT_GUILTY';
  verdictSeen?: boolean;
  sentence?: string;
  originalSentence?: string;
  bailiffNudges: { text: string; from: string; at: number }[];
  appeal?: AppealRecord;
  proof?: ProofOfService;
  truceNote?: string;
}

export interface GrudgeEntry {
  pairKey: string; // sorted `${a}::${b}`
  personA: string;
  personB: string;
  heat: number; // -5 (besties) to +10 (petty cold war)
  title: string;
  lastReason: string;
  scoreA: number; // wins by A over B
  scoreB: number; // wins by B over A
}

export interface MemoryEvent {
  id: string;
  at: number;
  actorId: string;
  targetId: string;
  kind: 'SUED' | 'VOTED_GUILTY' | 'VOTED_INNOCENT' | 'BACKFIRED' | 'SERVED' | 'TRUCE';
  caseTitle: string;
  category: CrimeCategory;
}

export interface CourtState {
  userName: string;
  cases: CourtCase[];
  grudges: Record<string, GrudgeEntry>;
  memories: MemoryEvent[];
  nextCaseSeq: number;
  soundMuted: boolean;
  tickerMessages: { id: string; text: string; actorId?: string }[];
}
