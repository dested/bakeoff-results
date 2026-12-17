import type { CrimeCategory, NpcId, PersonId } from '@/engine/types';

export interface Person {
  id: PersonId;
  name: string;
  /** what the group calls them; shown under the face */
  tag: string;
  /** one-line bio, deadpan */
  bio: string;
  /** brand colour for their chat bubble / card accent */
  color: string;
  /** 0..1 probability of a guilty vote before grudges and evidence */
  harshness: number;
  /** crimes they commit most */
  signature: CrimeCategory[];
  /** how they type in the jury chat */
  voice: string;
  /** chance they appeal when convicted */
  appetiteForAppeal: number;
  /** relative chance they file a case on any given tick */
  litigiousness: number;
}

export const PEOPLE: Record<PersonId, Person> = {
  you: {
    id: 'you',
    name: 'You',
    tag: 'the new defendant',
    bio: 'Joined the group chat. Immediately started litigating.',
    color: '#F5B82E',
    harshness: 0.5,
    signature: [],
    voice: '',
    appetiteForAppeal: 0,
    litigiousness: 0,
  },
  dev: {
    id: 'dev',
    name: 'Dev',
    tag: '"on my way"',
    bio: 'Has said "five minutes" 412 times. Has been five minutes away for most of his adult life.',
    color: '#3D6BE0',
    harshness: 0.45,
    signature: ['late', 'chat'],
    voice: 'smooth, overconfident, elaborate excuses, lots of "technically"',
    appetiteForAppeal: 0.6,
    litigiousness: 0.8,
  },
  marisol: {
    id: 'marisol',
    name: 'Marisol',
    tag: 'just one fry',
    bio: 'Does not order fries. Has never once gone without fries.',
    color: '#E5432D',
    harshness: 0.6,
    signature: ['food'],
    voice: 'cheeky, unbothered, denies everything with crumbs on her face, uses "babe"',
    appetiteForAppeal: 0.4,
    litigiousness: 1,
  },
  tom: {
    id: 'tom',
    name: 'Tom',
    tag: 'has your charger',
    bio: 'Gentle giant. Owns nothing. Has everything. Your hoodie is in his car.',
    color: '#16A274',
    harshness: 0.3,
    signature: ['borrow'],
    voice: 'warm, slow, apologetic, "i was literally going to give it back"',
    appetiteForAppeal: 0.2,
    litigiousness: 0.4,
  },
  priya: {
    id: 'priya',
    name: 'Priya',
    tag: 'did a semester',
    bio: 'Did one semester of law in 2019. Has never let it go. Cites precedent at brunch.',
    color: '#8E5CF7',
    harshness: 0.7,
    signature: ['chat', 'social'],
    voice: 'precise, legal jargon used slightly wrong, cites case numbers, "for the record"',
    appetiteForAppeal: 0.8,
    litigiousness: 1.2,
  },
  jules: {
    id: 'jules',
    name: 'Jules',
    tag: 'chaos agent',
    bio: 'Has never voted not guilty. Has never been asked to explain why.',
    color: '#F2709C',
    harshness: 0.92,
    signature: ['chat', 'home', 'social'],
    voice: 'ALL CAPS, chaotic, gleeful, wants blood (metaphorically), bad takes delivered loudly',
    appetiteForAppeal: 1,
    litigiousness: 1.3,
  },
  nana: {
    id: 'nana',
    name: 'Nana',
    tag: 'mom of the group',
    bio: 'Brings snacks to every trial. Believes in second chances. Is quietly keeping score.',
    color: '#F29B38',
    harshness: 0.2,
    signature: ['chat', 'social'],
    voice: 'soft, kind, lowercase, "aw", "🥺", "everyone deserves grace", secretly petty about lateness',
    appetiteForAppeal: 0.1,
    litigiousness: 0.5,
  },
  kenji: {
    id: 'kenji',
    name: 'Kenji',
    tag: 'watched ahead',
    bio: 'Finished the series without you. Says "no spoilers" and then spoils it with his face.',
    color: '#2BB3C0',
    harshness: 0.5,
    signature: ['spoiler', 'food'],
    voice: 'dry, deadpan, very short, lowercase, "lowkey", can be bribed with snacks',
    appetiteForAppeal: 0.3,
    litigiousness: 0.7,
  },
  bea: {
    id: 'bea',
    name: 'Bea',
    tag: 'keeps receipts',
    bio: 'Controls the thermostat. Screenshots everything. Remembers a slight from 2017 in HD.',
    color: '#6E8B3D',
    harshness: 0.65,
    signature: ['home', 'borrow'],
    voice: 'cold, precise, has a screenshot for everything, holds grudges with dates',
    appetiteForAppeal: 0.5,
    litigiousness: 1.1,
  },
  biscuit: {
    id: 'biscuit',
    name: 'Biscuit',
    tag: 'good boy (juror)',
    bio: "Nana's dog. Honorary juror. Votes by sniffing the evidence. Cannot be prosecuted.",
    color: '#C9873F',
    harshness: 0.5,
    signature: [],
    voice: 'woof. *sniffs evidence*. bark (guilty).',
    appetiteForAppeal: 0,
    litigiousness: 0,
  },
};

export const NPCS: NpcId[] = ['dev', 'marisol', 'tom', 'priya', 'jules', 'nana', 'kenji', 'bea', 'biscuit'];
/** people who can be taken to court (Biscuit is a good boy and cannot be prosecuted) */
export const DEFENDABLE: PersonId[] = ['marisol', 'dev', 'tom', 'kenji', 'bea', 'jules', 'priya', 'nana'];

/** Starting grudges between the friends. level 0..10 */
export const STARTING_GRUDGES: { from: PersonId; to: PersonId; level: number; reason: string }[] = [
  { from: 'bea', to: 'dev', level: 6, reason: 'Arrived at her 30th three hours late with a gas-station card.' },
  { from: 'nana', to: 'dev', level: 4, reason: 'Said "on my way" to her birthday. Was not on his way.' },
  { from: 'marisol', to: 'kenji', level: 5, reason: 'Spoiled the finale in the group chat. With a GIF.' },
  { from: 'kenji', to: 'marisol', level: 4, reason: 'Ate the leftover dumplings with his name on the box.' },
  { from: 'priya', to: 'jules', level: 4, reason: 'Renamed the group chat "Priya\'s Law Firm (Unlicensed)".' },
  { from: 'jules', to: 'priya', level: 3, reason: 'Was objected to. At karaoke.' },
  { from: 'tom', to: 'bea', level: 3, reason: 'Made him return the hoodie. On a video call. With witnesses.' },
  { from: 'dev', to: 'bea', level: 3, reason: 'Thermostat set to 17°. In his own home.' },
  { from: 'bea', to: 'tom', level: 2, reason: 'Still has her good Tupperware. The blue one.' },
  { from: 'marisol', to: 'priya', level: 2, reason: 'Was called "the defendant" at her own birthday.' },
  { from: 'kenji', to: 'jules', level: 2, reason: 'Jules took the aux. Played the same song nine times.' },
  { from: 'bea', to: 'you', level: 1, reason: 'You sat in her spot on the couch. Once. She noticed.' },
];
