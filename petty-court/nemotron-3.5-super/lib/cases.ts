import {
  Case,
  CaseStatus,
  CHARGES,
  Friend,
  Evidence,
  ME_ID,
  SentenceStatus,
  Vote,
  findFriend,
  juryFor,
} from './friends';

export type CaseId = string;
export type { Case, Vote };

export function newCaseId(): CaseId {
  return 'case_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
}

export function createCase({
  accuserId,
  defendantId,
  charge,
  evidence,
}: {
  accuserId: string;
  defendantId: string;
  charge: string;
  evidence: Evidence;
}): Case {
  return {
    id: newCaseId(),
    accuserId,
    defendantId,
    charge,
    evidence,
    status: 'filed',
    votes: [],
    sentenceStatus: 'pending',
    appealed: false,
    createdAt: Date.now(),
  };
}

// -----------------------------------------------------------------------------
// Plea: the accused answers back, in character
// -----------------------------------------------------------------------------

export function pleaFor(defendant: Friend, charge: string): { plea: Case['plea']; text: string } {
  const q = defendant.quotes;
  const chargeL = charge.toLowerCase();
  const strong = /fry|charger|slice|hoodie|beer|loudest/.test(chargeL);
  let plea: Case['plea'];
  let options: string[];
  if (strong) {
    plea = Math.random() < 0.5 ? 'guilty' : 'not-guilty';
    options = plea === 'guilty' ? q.pleadGuilty : q.pleadNotGuilty;
  } else {
    plea = 'no-comment';
    options = ['I have no comment. Ask my lawyer.', 'I decline to answer on the advice of my cat.'];
  }
  const text = options[Math.floor(Math.random() * options.length)];
  return { plea, text };
}

// -----------------------------------------------------------------------------
// Jury voting in character
// -----------------------------------------------------------------------------

export function voteFor(voter: Friend, case_: Case, evidenceStrength: number): Vote {
  const defGrudges = voter.grudges.map((g) => g.targetId);
  const grudgeVsDef = defGrudges.includes(case_.defendantId);
  const grudgeVsAcc = defGrudges.includes(case_.accuserId);
  let p = 0.45 + evidenceStrength * 0.35;
  if (case_.plea === 'guilty') p += 0.15;
  if (case_.plea === 'not-guilty') p -= 0.1;
  if (case_.plea === 'no-comment') p += 0.05;
  if (grudgeVsDef) p += 0.2;
  if (grudgeVsAcc) p -= 0.15;
  if (voter.id === ME_ID) p = 0.5;
  p = Math.min(0.95, Math.max(0.05, p));
  const guilty = Math.random() < p;
  const options = guilty ? voter.quotes.voteGuilty : voter.quotes.voteNotGuilty;
  const comment = options[Math.floor(Math.random() * options.length)];
  return { friendId: voter.id, guilty, comment };
}

// -----------------------------------------------------------------------------
// Sentences: silly, fitting the crime
// -----------------------------------------------------------------------------

const FRY = [
  'Buy the next three rounds of fries — and let everyone else pick first.',
  'Stand at the chip shop window and apologise to every fry that passes.',
  'Eat a plain potato in front of the group and call it a fry.',
];
const CHARGER = [
  'Sit on the floor beside a wall outlet for one full hour, holding the charger like a baby.',
  'Buy the defendant a new charger. A long one. Bright pink.',
  'Carry the group’s charging brick in a little pouch around their neck for a week.',
];
const SHOWER = [
  'Send a voice note saying “on my way” to the group chat every morning for a week.',
  'Announce every bathroom break in the group chat with an ETA.',
  'Write “I am on my way” 100 times and post the photo.',
];
const SLICE = [
  'Buy the next pizza and let everyone else choose their slice first.',
  'Eat only the crusts at the next pizza night.',
];
const READ = [
  'Send a “good morning” text to the group every day for a week, unanswered or not.',
  'Write a handwritten apology letter to the phone.',
];
const HOODIE = [
  'Wear the hoodie inside out for an entire day and take a selfie in public.',
  'Return the hoodie dry-cleaned, with a note pinned to it.',
];
const LOUD = [
  'Order the quietest thing on the menu next time and eat it with extra enthusiasm.',
  'Announce every order like an auctioneer for one meal.',
];
const SPOT = [
  'Yield your favourite spot to the plaintiff for the next three hangouts.',
  'Sit on the floor for one evening and call it “the new favourite spot.”',
];
const BEER = [
  'Replace the beer, plus interest: one extra six-pack.',
  'Serve drinks to the whole group for one round, on foot.',
];
const NICKNAME = [
  'Introduce themselves by their embarrassing nickname to three new people.',
  'Wear a name tag with the nickname for a week.',
];
const DEFAULT = [
  'Do the plaintiff’s least favourite household chore for one week.',
  'Write a poem about the crime and recite it at the next gathering.',
];

export function sentenceFor(charge: string, guilty: boolean): { sentence: string; note: string } {
  const c = charge.toLowerCase();
  let pool: string[];
  if (/fry/.test(c)) pool = FRY;
  else if (/charger/.test(c)) pool = CHARGER;
  else if (/shower|on my way/.test(c)) pool = SHOWER;
  else if (/slice|pizza/.test(c)) pool = SLICE;
  else if (/read|text|message/.test(c)) pool = READ;
  else if (/hoodie|sweater|jacket/.test(c)) pool = HOODIE;
  else if (/loud|menu/.test(c)) pool = LOUD;
  else if (/spot|seat|chair/.test(c)) pool = SPOT;
  else if (/beer|drink/.test(c)) pool = BEER;
  else if (/nickname|name/.test(c)) pool = NICKNAME;
  else pool = DEFAULT;
  const sentence = pool[Math.floor(Math.random() * pool.length)];
  const note = guilty ? 'Fits the crime. Served cold.' : 'Case dismissed. No sentence. Hold the grudge if you must.';
  return { sentence, note };
}

export function backfireSentence(original: string): string {
  const harsher = [
    'Appeal denied. Sentence doubled: ' + original.toLowerCase(),
    'Appeal backfired. The sentence now applies to both of you.',
    'Appeal backfired. You must serve the sentence AND host the next hangout.',
  ];
  return harsher[Math.floor(Math.random() * harsher.length)];
}
