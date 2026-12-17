import type { Category, Friend, FriendId } from '@/types';

export const CAST: Record<FriendId, Friend> = {
  mags: {
    id: 'mags', name: 'Mags', nick: 'Mags', epithet: 'The Prosecutor',
    blurb: 'Keeps a ledger. Has never once let it go. Says "for the record" in casual conversation.',
    color: '#FF7BAC',
    voice: { pitch: 330, timbre: 'square', rate: 17, wobble: 0.15 },
    traits: { mercy: 0.12, drama: 0.3, chaos: 0.15, pedantry: 0.7 }, conformity: 0.1,
    proneTo: ['borrow', 'manners'], peeves: ['time', 'borrow', 'plans'],
  },
  dev: {
    id: 'dev', name: 'Dev', nick: 'Dev', epithet: 'The Fry Bandit',
    blurb: 'Loud, hungry, delighted by trouble. Has never seen a plate that was not a shared plate.',
    color: '#FF9A3C',
    voice: { pitch: 200, timbre: 'sawtooth', rate: 19, wobble: 0.35 },
    traits: { mercy: 0.45, drama: 0.6, chaos: 0.7, pedantry: 0.1 }, conformity: 0.2,
    proneTo: ['food', 'borrow', 'noise'], peeves: ['food', 'spoilers'],
  },
  juno: {
    id: 'juno', name: 'Juno', nick: 'Juno', epithet: 'The Softie',
    blurb: 'Votes not guilty, then apologises to the defendant, then to the plaintiff. Brings snacks to every verdict.',
    color: '#7BE0B4',
    voice: { pitch: 490, timbre: 'sine', rate: 16, wobble: 0.2 },
    traits: { mercy: 0.95, drama: 0.4, chaos: 0.25, pedantry: 0.1 }, conformity: 0.6,
    proneTo: ['chat', 'plans'], peeves: ['manners'],
  },
  tobe: {
    id: 'tobe', name: 'Tobe', nick: 'Tobe', epithet: 'The Pedant',
    blurb: 'Will correct the timeline of your own alleged crime. Needs the receipt. Has the receipt.',
    color: '#5B83FF',
    voice: { pitch: 255, timbre: 'triangle', rate: 15, wobble: 0.05 },
    traits: { mercy: 0.3, drama: 0.1, chaos: 0.1, pedantry: 1 }, conformity: 0.0,
    proneTo: ['spoilers', 'manners'], peeves: ['tech', 'spoilers', 'manners'],
  },
  roz: {
    id: 'roz', name: 'Roz', nick: 'Roz', epithet: 'The Drama',
    blurb: 'Every verdict is a season finale. Gasps on cue. Would like a harsher sentence, with a soundtrack.',
    color: '#C77DFF',
    voice: { pitch: 410, timbre: 'sawtooth', rate: 18, wobble: 0.5 },
    traits: { mercy: 0.1, drama: 1, chaos: 0.5, pedantry: 0.2 }, conformity: 0.3,
    proneTo: ['noise', 'plans'], peeves: ['plans', 'chat', 'manners'],
  },
  cal: {
    id: 'cal', name: 'Cal', nick: 'Cal', epithet: 'The Snack',
    blurb: 'Half asleep, fully fed. Votes last, comments on the food, somehow gets it right.',
    color: '#FFD23C',
    voice: { pitch: 165, timbre: 'triangle', rate: 12, wobble: 0.25 },
    traits: { mercy: 0.6, drama: 0.1, chaos: 0.55, pedantry: 0.0 }, conformity: 0.5,
    proneTo: ['food', 'time'], peeves: ['food'],
  },
  pri: {
    id: 'pri', name: 'Pri', nick: 'Pri', epithet: 'The Receipts',
    blurb: 'Screenshots everything. Votes with the room, then tells you what the room said about you.',
    color: '#3CC8D4',
    voice: { pitch: 450, timbre: 'square', rate: 20, wobble: 0.3 },
    traits: { mercy: 0.5, drama: 0.8, chaos: 0.3, pedantry: 0.4 }, conformity: 0.95,
    proneTo: ['chat', 'tech'], peeves: ['chat', 'tech', 'plans'],
  },
  otis: {
    id: 'otis', name: 'Otis', nick: 'Otis', epithet: 'The Deadpan',
    blurb: 'Has never changed expression. Votes against whoever voted before him. Comments in single words.',
    color: '#9AA8C7',
    voice: { pitch: 125, timbre: 'sine', rate: 10, wobble: 0.02 },
    traits: { mercy: 0.35, drama: 0.0, chaos: 0.3, pedantry: 0.3 }, conformity: -0.85,
    proneTo: ['space', 'chat'], peeves: ['space', 'noise'],
  },
  nads: {
    id: 'nads', name: 'Nads', nick: 'Nads', epithet: 'The Repeat Offender',
    blurb: 'Perpetually five minutes away. Charming about it. Sympathises with every defendant because they have been one.',
    color: '#FF6B5B',
    voice: { pitch: 360, timbre: 'triangle', rate: 18, wobble: 0.4 },
    traits: { mercy: 0.82, drama: 0.7, chaos: 0.6, pedantry: 0.05 }, conformity: 0.3,
    proneTo: ['time', 'plans', 'chat'], peeves: ['manners'],
  },
  kit: {
    id: 'kit', name: 'Kit', nick: 'Kit', epithet: 'The Wildcard',
    blurb: 'Votes on vibes alone. Commits to a bit for weeks. Types in lowercase, speaks in references.',
    color: '#B6F05A',
    voice: { pitch: 530, timbre: 'square', rate: 22, wobble: 0.6 },
    traits: { mercy: 0.5, drama: 0.9, chaos: 0.95, pedantry: 0.0 }, conformity: 0.05,
    proneTo: ['noise', 'tech', 'spoilers'], peeves: ['tech', 'misc'],
  },
};

export const ORDER: FriendId[] = ['mags', 'dev', 'juno', 'tobe', 'roz', 'cal', 'pri', 'otis', 'nads', 'kit'];

/** Friends with long-running beefs of their own (they file against each other, not just you). */
export const FEUDS: { a: FriendId; b: FriendId; category: Category; note: string }[] = [
  { a: 'mags', b: 'nads', category: 'time', note: 'The 7:30 Incident (it started at 8:05)' },
  { a: 'dev', b: 'cal', category: 'food', note: 'The Great Burrito Audit' },
  { a: 'roz', b: 'otis', category: 'plans', note: 'Opening Night (he said "nice")' },
  { a: 'tobe', b: 'kit', category: 'spoilers', note: 'The Finale Thing' },
  { a: 'juno', b: 'dev', category: 'borrow', note: 'The Cardigan That Never Came Home' },
  { a: 'pri', b: 'mags', category: 'chat', note: 'Seen At 4:12 PM' },
  { a: 'kit', b: 'otis', category: 'noise', note: 'The Kazoo' },
];

/** What each friend holds against you on day one. "text" completes: "Still hasn't forgotten ___". */
export const START_GRUDGES: { friend: FriendId; text: string; category: Category }[] = [
  { friend: 'mags', text: 'the Tupperware (2023)', category: 'borrow' },
  { friend: 'dev', text: 'the "one bite" of the burrito (it was half)', category: 'food' },
  { friend: 'roz', text: 'Opening Night ("I\'ll try to make it")', category: 'plans' },
  { friend: 'pri', text: 'leaving her story on 10 for three days', category: 'chat' },
  { friend: 'cal', text: 'the last pretzel at Cal\'s', category: 'food' },
  { friend: 'kit', text: 'not getting the bit', category: 'misc' },
  { friend: 'tobe', text: 'saying "basically the same thing"', category: 'manners' },
];

export const JUDGE_VOICE = { pitch: 105, timbre: 'sawtooth' as const, rate: 11, wobble: 0.08 };
export const BAILIFF_VOICE = { pitch: 150, timbre: 'square' as const, rate: 14, wobble: 0.1 };
export const YOU_VOICE = { pitch: 285, timbre: 'triangle' as const, rate: 16, wobble: 0.2 };
