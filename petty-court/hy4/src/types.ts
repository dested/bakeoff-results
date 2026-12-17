export type FaceSpec = {
  skin: string;
  hair: string;
  style: 'curly' | 'bob' | 'cap' | 'beanie' | 'flop' | 'bangs' | 'long' | 'messy' | 'bun';
  eyes: 'dot' | 'sleepy' | 'wide' | 'squint' | 'sharp';
  mouth: 'grin' | 'smirk' | 'flat' | 'o' | 'frown' | 'teeth';
  extra: 'glasses' | 'hoops' | 'stubble' | 'freckles' | 'monocle' | 'none';
  bg: string;
};

export type Friend = {
  id: string;
  name: string;
  short: string;
  alias: string;
  job: string;
  blurb: string;
  face: FaceSpec;
  color: string;
  bias: number;
  grudge: number;
  held: string;
  catchphrase: string;
  plea: { guilty: string[]; notGuilty: string[] };
  comments: { guilty: string[]; notGuilty: string[] };
  remembers: string[];
};

export type Crime = {
  id: string;
  title: string;
  short: string;
  category: string;
  icon: string;
};

export type Sentence = {
  title: string;
  detail: string;
  due: string;
  stamp: string;
  upgradeTitle: string;
  upgradeDetail: string;
};

export type Evidence =
  | { kind: 'photo'; photoId?: string; uri?: string; caption: string }
  | { kind: 'draw'; strokes: { x: number; y: number }[][]; caption: string }
  | { kind: 'sentence'; text: string; caption: string };

export type Vote = { jurorId: string; guilty: boolean; comment: string };

export type CaseItem = {
  id: string;
  caseNo: string;
  title: string;
  crimeId: string;
  plaintiffId: string;
  defendantId: string;
  evidence: Evidence;
  filedAt: number;
  filedBy: 'you' | 'npc';
  plea: 'guilty' | 'not_guilty' | 'fifth' | null;
  pleaLine: string | null;
  votes: Vote[];
  verdict: 'guilty' | 'not_guilty' | null;
  sentence: Sentence | null;
  appeal: 'none' | 'upheld' | 'reduced' | 'enhanced';
  appealLine: string | null;
  served: boolean;
  servedProof: string | null;
  servedAt: number | null;
  nudges: number;
  dismissed: boolean;
};

export type State = {
  cases: CaseItem[];
  grudges: Record<string, number>;
  memory: string[];
  openCount: number;
  lastSpawn: number;
  seenRules: boolean;
  muted: boolean;
};
