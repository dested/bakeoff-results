export type Mood =
  | 'neutral'
  | 'smug'
  | 'shocked'
  | 'guilty'
  | 'happy'
  | 'angry'
  | 'sleepy'
  | 'dead'
  | 'thinking';

export type HairStyle =
  | 'buzz'
  | 'afro'
  | 'bob'
  | 'long'
  | 'bun'
  | 'curls'
  | 'locs'
  | 'bald'
  | 'hijab'
  | 'cap'
  | 'beanie'
  | 'mohawk'
  | 'ponytail'
  | 'buzzcut';

export type Accessory =
  | 'none'
  | 'glasses'
  | 'roundglasses'
  | 'shades'
  | 'earring'
  | 'headphones'
  | 'headscarf'
  | 'freckles';

export type Look = {
  bg: string;
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  shirt: string;
  accent: string;
  accessory: Accessory;
  beard?: boolean;
  freckles?: boolean;
  wide?: boolean;
};

export type Speech = {
  guiltyPlea: string[];
  innocentPlea: string[];
  silentPlea: string[];
  juryGuilty: string[];
  juryInnocent: string[];
  verdictGuilty: string[];
  verdictInnocent: string[];
  sentenceReact: string[];
  appealSupport: string[];
  appealBackfire: string[];
  grudge: string[];
  forgive: string[];
  greeting: string[];
  filing: string[];
  chatter: string[];
};

export type Friend = {
  id: string;
  name: string;
  handle: string;
  tagline: string;
  persona: string;
  likes: string[];
  hates: string[];
  look: Look;
  speech: Speech;
  habits: string[];
  grudges: { against: string; reason: string }[];
};

export type Charge = {
  id: string;
  title: string;
  article: string;
  summary: string;
  severity: 1 | 2 | 3;
  evidencePrompts: string[];
  sentencePool: string[];
  tags: string[];
};

export type Evidence =
  | { kind: 'photo'; uri: string; width?: number; height?: number }
  | { kind: 'sketch'; paths: string[]; strokes: number }
  | { kind: 'words'; text: string };

export type VerdictKind = 'guilty' | 'innocent';

export type JuryComment = {
  id: string;
  friendId: string;
  text: string;
  vote: VerdictKind | null;
  ts: number;
};

export type Sentence = {
  text: string;
  severity: number;
  durationDays: number;
  serviceTask: string;
  alternatives: string[];
  appealNote?: string;
};

export type CaseStatus =
  | 'filed'
  | 'awaiting_plea'
  | 'in_trial'
  | 'sentencing'
  | 'serving'
  | 'appealed'
  | 'closed';

export type AppealOutcome = 'reduced' | 'upheld' | 'doubled' | 'acquitted';

export type CaseRecord = {
  id: string;
  number: string;
  chargeId?: string;
  chargeTitle: string;
  article: string;
  severity: 1 | 2 | 3;
  plaintiffId: string;
  defendantId: string;
  evidence: Evidence;
  statement: string;
  status: CaseStatus;
  createdAt: number;
  filedByCourt?: boolean;
  plea?: { kind: 'guilty' | 'innocent' | 'silent'; text: string; ts: number };
  comments: JuryComment[];
  votes: Record<string, VerdictKind>;
  verdict?: {
    guilty: boolean;
    guiltyVotes: number;
    innocentVotes: number;
    line: string;
    ts: number;
  };
  sentence?: Sentence & { served: boolean; ts: number; servedOn?: number };
  appeal?: {
    ts: number;
    outcome: AppealOutcome;
    note: string;
    sentence?: Sentence;
  };
  forgiven?: boolean;
  notes?: { friendId: string; text: string; ts: number }[];
  opened?: boolean;
};

export type PersonRecord = {
  id: string;
  filedAgainst: number;
  convicted: number;
  acquitted: number;
  activeSentences: number;
  sentencesServed: number;
  forgiven: number;
  grudges: number;
  lastSeen: number;
};

export type Me = {
  name: string;
  look: Look;
};

export type Settings = {
  sound: boolean;
  haptics: boolean;
  kindness: boolean;
  showHud: boolean;
};

export type State = {
  version: number;
  me: Me;
  cases: CaseRecord[];
  settings: Settings;
  firstRun: boolean;
  counter: number;
};
