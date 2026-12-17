type PersonId = string;

export type Personality =
  | 'harsh'
  | 'lenient'
  | 'chaotic'
  | 'loyal'
  | 'gossip'
  | 'romantic'
  | 'soft'
  | 'grudge'
  | 'skeptic';

export type EvidenceType = 'photo' | 'drawing' | 'sentence';

export type CaseStatus =
  | 'filed'
  | 'pleaded'
  | 'trial'
  | 'verdict'
  | 'sentenced'
  | 'served'
  | 'dismissed'
  | 'appealed';

export type SentenceStatus = 'pending' | 'served' | 'appealed';

export type Evidence = {
  type: EvidenceType;
  data: string; // file uri / svg path / sentence text
  caption?: string;
};

export type Vote = {
  friendId: PersonId;
  guilty: boolean;
  comment: string;
};

export type Friend = {
  id: PersonId;
  name: string;
  handle: string;
  avatar: string; // inline SVG
  personality: Personality;
  bio: string;
  colours: { hair: string; skin: string; wear: string };
  quotes: {
    pleadGuilty: string[];
    pleadNotGuilty: string[];
    voteGuilty: string[];
    voteNotGuilty: string[];
    summon: string[];
  };
  grudges: { targetId: PersonId; reason: string }[];
  relationship: number;
};

export type Case = {
  id: string;
  accuserId: PersonId;
  defendantId: PersonId;
  charge: string;
  evidence: Evidence;
  status: CaseStatus;
  plea?: 'guilty' | 'not-guilty' | 'no-comment';
  pleaText?: string;
  votes: Vote[];
  verdict?: 'guilty' | 'not-guilty';
  sentence?: string;
  sentenceNote?: string;
  sentenceStatus: SentenceStatus;
  appealed: boolean;
  appealResult?: 'granted' | 'denied' | 'backfire';
  createdAt: number;
};

export type CourtState = {
  me: Friend;
  friends: Friend[];
  cases: Case[];
  activeCaseId: string | null;
  soundOn: boolean;
  film: { active: boolean; step: number };
};

// -----------------------------------------------------------------------------
// Procedural faces (all art made in code, no remote images)
// -----------------------------------------------------------------------------

type FacePart =
  | { kind: 'circle'; cx: number; cy: number; r: number; fill: string; stroke?: string }
  | { kind: 'rect'; x: number; y: number; w: number; h: number; fill: string; rx?: number }
  | { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number; fill: string }
  | { kind: 'path'; d: string; fill: string; stroke?: string; sw?: number }
  | { kind: 'line'; x1: number; y1: number; x2: number; y2: number; stroke: string; sw?: number };

const svgEsc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function circle(cx: number, cy: number, r: number, fill: string, stroke?: string): FacePart {
  return { kind: 'circle', cx, cy, r, fill, stroke };
}
function rect(x: number, y: number, w: number, h: number, fill: string, rx = 0): FacePart {
  return { kind: 'rect', x, y, w, h, fill, rx };
}
function ellipse(cx: number, cy: number, rx: number, ry: number, fill: string): FacePart {
  return { kind: 'ellipse', cx, cy, rx, ry, fill };
}
function path(d: string, fill: string, stroke?: string, sw = 2): FacePart {
  return { kind: 'path', d, fill, stroke, sw };
}
function line(x1: number, y1: number, x2: number, y2: number, stroke: string, sw = 2): FacePart {
  return { kind: 'line', x1, y1, x2, y2, stroke, sw };
}

function partToString(p: FacePart): string {
  switch (p.kind) {
    case 'circle':
      return `<circle cx="${p.cx}" cy="${p.cy}" r="${p.r}" fill="${svgEsc(p.fill)}"${p.stroke ? ` stroke="${svgEsc(p.stroke)}" stroke-width="2"` : ''} />`;
    case 'rect':
      return `<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" fill="${svgEsc(p.fill)}"${p.rx ? ` rx="${p.rx}"` : ''} />`;
    case 'ellipse':
      return `<ellipse cx="${p.cx}" cy="${p.cy}" rx="${p.rx}" ry="${p.ry}" fill="${svgEsc(p.fill)}" />`;
    case 'path':
      return p.stroke
        ? `<path d="${svgEsc(p.d)}" stroke="${svgEsc(p.stroke)}" stroke-width="${p.sw}" fill="none" />`
        : `<path d="${svgEsc(p.d)}" fill="${svgEsc(p.fill)}" />`;
    case 'line':
      return `<line x1="${p.x1}" y1="${p.y1}" x2="${p.x2}" y2="${p.y2}" stroke="${svgEsc(p.stroke)}" stroke-width="${p.sw ?? 2}" stroke-linecap="round" />`;
  }
}

export function faceFeatures(personality: Personality, colours: { hair: string; wear: string }): FacePart[] {
  const hair = colours.hair;
  switch (personality) {
    case 'skeptic':
      return [
        path('M30 50 Q50 40 70 52 Q90 40 110 50 L110 78 Q60 92 30 78 Z', hair),
        path('M58 80 Q70 84 82 80', 'none', '#5B3A2E', 3),
      ];
    case 'harsh':
      return [
        path('M30 46 Q60 30 110 46 L110 72 Q60 84 30 72 Z', hair),
        path('M58 82 Q70 76 82 82', 'none', '#5B3A2E', 3),
        rect(44, 50, 52, 10, '#2B2B3A', 3), // glasses
      ];
    case 'chaotic':
      return [
        path('M30 44 L40 28 L52 40 L42 24 L56 32 L46 20 L62 30 L50 16 L66 24 Q100 40 110 52 L110 74 Q60 86 30 74 Z', hair),
        path('M58 84 Q70 80 82 84 M78 86 Q70 84 62 86', 'none', '#5B3A2E', 3), // smirk
        circle(116, 66, 4, '#C9A227'), // earring
      ];
    case 'romantic':
      return [
        path('M30 48 Q55 32 80 48 Q105 32 110 50 L110 76 Q60 90 30 76 Z', hair),
        path('M62 84 Q70 88 78 84', 'none', '#B3402A', 3),
        path('M60 42 L70 32 L80 42 Z', '#D92556'), // heart clip
      ];
    case 'loyal':
      return [
        path('M30 44 Q55 30 80 44 Q105 30 110 46 L110 72 Q60 84 30 72 Z', hair),
        path('M60 82 Q70 86 80 82', 'none', '#5B3A2E', 3),
        rect(38, 38, 64, 14, '#3B4A3B', 4), // cap
        line(52, 44, 56, 46, '#3B4A3B', 2),
        line(60, 46, 66, 44, '#3B4A3B', 2),
      ];
    case 'gossip':
      return [
        path('M26 46 Q60 34 114 48 L114 80 Q60 94 26 80 Z', hair),
        path('M56 86 Q70 80 84 86', 'none', '#B3402A', 4),
      ];
    case 'soft':
      return [
        path('M28 52 Q60 42 112 54 L112 84 Q60 96 28 84 Z', hair),
        path('M62 82 Q70 85 78 82', 'none', '#8A5A2E', 3),
        rect(42, 48, 56, 16, '#2B2B3A', 4), // round glasses
      ];
    case 'grudge':
      return [
        path('M30 40 Q60 24 90 44 Q100 28 112 48 L112 80 Q60 94 28 80 Z', hair),
        path('M58 84 Q70 78 82 84 M64 86 Q70 82 76 86', 'none', '#5B3A2E', 3), // frown
        path('M78 40 Q70 56 78 72', 'none', '#333', 2), // hair over eye
      ];
    default:
      return [
        path('M30 48 Q60 36 110 48 L110 74 Q60 88 30 74 Z', hair),
        path('M60 82 Q70 84 80 82', 'none', '#5B3A2E', 3),
      ];
  }
}

export function buildDescriptor(f: Friend): FacePart[] {
  const { hair, skin, wear } = f.colours;
  const parts: FacePart[] = [];
  parts.push(rect(44, 118, 52, 22, wear)); // shoulders
  parts.push(ellipse(70, 66, 42, 52, skin)); // face
  parts.push(...faceFeatures(f.personality, f.colours)); // hair + mouth + accessory
  parts.push(circle(56, 58, 5, '#222')); // eyes
  parts.push(circle(84, 58, 5, '#222'));
  parts.push(line(50, 50, 62, 48, '#333')); // brows
  parts.push(line(78, 48, 90, 50, '#333'));
  parts.push(line(68, 62, 72, 72, skin, 4)); // nose
  return parts;
}

export function makeFace(f: Friend): string {
  const w = 140, h = 140;
  const body = buildDescriptor(f).map(partToString).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
}

// -----------------------------------------------------------------------------
// The gang
// -----------------------------------------------------------------------------

export const ME_ID = 'me';

export const CHARGES = [
  'Ate my fries',
  'Said “on my way” from the shower',
  'Has had my charger since March',
  'Stole the last slice of pizza',
  'Left me on read for three days',
  'Borrowed my hoodie and never gave it back',
  'Ordered the loudest thing on the menu and made me split it',
  'Sat in my favourite spot',
  'Took the last beer and didn’t replace it',
  'Told everyone my embarrassing nickname',
];

const FRIENDS_RAW = [
  {
    id: 'maya',
    name: 'Maya',
    handle: '@mayabytes',
    avatar: '',
    personality: 'harsh',
    bio: "Keeps a spreadsheet of everyone's debts. What it says about her: she remembers, and she files.",
    colours: { hair: '#1A1A2F', skin: '#E3C28F', wear: '#4A3F7A' },
    quotes: {
      pleadGuilty: ['Fine. I ate the fries. They were cold and I panicked.'],
      pleadNotGuilty: ['The fries were already dead when I found them.'],
      voteGuilty: ['Guilty. Next case.', 'Open and shut.'],
      voteNotGuilty: ['Not guilty. This is a waste of my time.'],
      summon: ["You've been summoned, again."],
    },
    grudges: [{ targetId: 'jordan', reason: 'Took credit for her group chat joke in 2023' }],
    relationship: -10,
  },
  {
    id: 'jordan',
    name: 'Jordan',
    handle: '@chaoticjordan',
    avatar: '',
    personality: 'chaotic',
    bio: "Votes based on the moon. What it says about them: unpredictability is their only policy.",
    colours: { hair: '#F5C66B', skin: '#F2B88A', wear: '#7C4A2E' },
    quotes: {
      pleadGuilty: ['Guilty as charged, and I’d do it again. Those fries were begging for it.'],
      pleadNotGuilty: ['I plead the fifth, the fourth, and also Tuesday.'],
      voteGuilty: ['GUILTY. Also, chaos.', 'Guilty. Why not.'],
      voteNotGuilty: ['Not guilty. The fries sacrificed themselves.'],
      summon: ['Court is in session?? I brought snacks.'],
    },
    grudges: [],
    relationship: 15,
  },
  {
    id: 'sasha',
    name: 'Sasha',
    handle: '@sasharoses',
    avatar: '',
    personality: 'romantic',
    bio: "Believes every crime is a cry for love. What it says about her: soft heart, harder group chat.",
    colours: { hair: '#D92556', skin: '#F5D7A6', wear: '#E39FD2' },
    quotes: {
      pleadGuilty: ['Guilty... because I love you more than fries.'],
      pleadNotGuilty: ['My heart could never steal a fry. Only your heart.'],
      voteGuilty: ['Guilty, but I’ll still bring you soup.'],
      voteNotGuilty: ['Not guilty. Love conquers fry crime.'],
      summon: ['Oh, drama! I love drama.'],
    },
    grudges: [],
    relationship: 20,
  },
  {
    id: 'dev',
    name: 'Dev',
    handle: '@devnull',
    avatar: '',
    personality: 'skeptic',
    bio: "Demands proof for everything. What it says about him: innocent until proven guilty beyond reasonable doubt.",
    colours: { hair: '#3B324A', skin: '#CFA982', wear: '#2B2B3A' },
    quotes: {
      pleadGuilty: ['Fine, guilty. The evidence is damning and I’m tired.'],
      pleadNotGuilty: ['Correlation is not causation. Where is the forensic fry analysis?'],
      voteGuilty: ['Guilty. The preponderance is sufficient.'],
      voteNotGuilty: ['Not guilty. Insufficient evidence. Case dismissed in my mind.'],
      summon: ['I hope you brought evidence.'],
    },
    grudges: [{ targetId: 'casey', reason: 'Spread a rumour that he uses Comic Sans' }],
    relationship: 5,
  },
  {
    id: 'riley',
    name: 'Riley',
    handle: '@rileynow',
    avatar: '',
    personality: 'loyal',
    bio: "Votes for friends no matter what. What it says about them: loyalty over truth, every time.",
    colours: { hair: '#6B4A2E', skin: '#D9B38C', wear: '#3B4A3B' },
    quotes: {
      pleadGuilty: ['Guilty, but my friends will vouch for me.'],
      pleadNotGuilty: ['Not guilty. My people have my back.'],
      voteGuilty: ['Guilty... sorry, I can’t do it.'],
      voteNotGuilty: ['Not guilty. They’re my friend.'],
      summon: ['You called? I’m on your side.'],
    },
    grudges: [],
    relationship: 25,
  },
  {
    id: 'casey',
    name: 'Casey',
    handle: '@caseychaos',
    avatar: '',
    personality: 'gossip',
    bio: "Knows everybody’s business. What it says about them: the record is never complete without their commentary.",
    colours: { hair: '#8A5A2E', skin: '#E8CFA0', wear: '#C9A227' },
    quotes: {
      pleadGuilty: ['Guilty. And while we’re here, here’s what else they did last summer...'],
      pleadNotGuilty: ['Not guilty, but the real criminal is standing right there.'],
      voteGuilty: ['Guilty. Also, have you heard about the charger?'],
      voteNotGuilty: ['Not guilty. Boring. Next.'],
      summon: ['Ooh, who’s in trouble? Spill.'],
    },
    grudges: [],
    relationship: 10,
  },
  {
    id: 'quinn',
    name: 'Quinn',
    handle: '@quinnsoft',
    avatar: '',
    personality: 'soft',
    bio: "Can’t stay mad at anyone. What it says about them: the softest sentence in the building.",
    colours: { hair: '#D4A373', skin: '#F5D7A6', wear: '#8A9BA8' },
    quotes: {
      pleadGuilty: ['Guilty... I’m so sorry. I’ll make it up to you.'],
      pleadNotGuilty: ['Not guilty. Can we all just get along?'],
      voteGuilty: ['Guilty... but please be gentle.'],
      voteNotGuilty: ['Not guilty. Everyone makes mistakes.'],
      summon: ['Oh dear. Is everyone okay?'],
    },
    grudges: [],
    relationship: 30,
  },
  {
    id: 'morgan',
    name: 'Morgan',
    handle: '@morganminds',
    avatar: '',
    personality: 'grudge',
    bio: "Never forgets, never forgives. What it says about them: the grudge list is longer than the docket.",
    colours: { hair: '#2B2B3A', skin: '#CFA982', wear: '#1B1B2F' },
    quotes: {
      pleadGuilty: ['Guilty. You’ll regret crossing me.'],
      pleadNotGuilty: ['Not guilty. I’m keeping notes either way.'],
      voteGuilty: ['Guilty. I remember everything.'],
      voteNotGuilty: ['Not guilty. For now.'],
      summon: ['I’ve been waiting for this.'],
    },
    grudges: [{ targetId: 'dev', reason: 'Beat her at trivia and gloated for a month' }],
    relationship: -5,
  },
];

export const FRIENDS: Friend[] = FRIENDS_RAW.map((f) => ({
  ...f,
  personality: f.personality as Personality,
  avatar: makeFace(f as Friend),
}));

const ME_RAW = {
  id: ME_ID,
  name: 'You',
  handle: '@you',
  avatar: '',
  personality: 'soft',
  bio: 'The plaintiff, the defendant, the appeal.',
  colours: { hair: '#5B4A8A', skin: '#E3C28F', wear: '#7C6A9A' },
  quotes: { pleadGuilty: [], pleadNotGuilty: [], voteGuilty: [], voteNotGuilty: [], summon: [] },
  grudges: [],
  relationship: 0,
};

export const ME: Friend = {
  ...ME_RAW,
  personality: ME_RAW.personality as Personality,
  avatar: makeFace(ME_RAW as Friend),
  relationship: 0,
};

export function findFriend(id: PersonId): Friend | undefined {
  if (id === ME_ID) return ME;
  return FRIENDS.find((f) => f.id === id);
}

export function juryFor(case_: Case): Friend[] {
  return FRIENDS.filter((f) => f.id !== case_.accuserId && f.id !== case_.defendantId);
}
