import type { FaceSpec } from '@/art/faces';

export type FriendId = 'mags' | 'dev' | 'juno' | 'tobe' | 'roz' | 'cal' | 'pri' | 'otis' | 'nads' | 'kit';
export type PersonId = FriendId | 'you';
export const FRIEND_IDS: FriendId[] = ['mags', 'dev', 'juno', 'tobe', 'roz', 'cal', 'pri', 'otis', 'nads', 'kit'];

export type Category =
  | 'food' | 'time' | 'borrow' | 'chat' | 'plans' | 'space' | 'noise' | 'spoilers' | 'tech' | 'manners' | 'misc';
export const CATEGORIES: Category[] = ['food', 'time', 'borrow', 'chat', 'plans', 'space', 'noise', 'spoilers', 'tech', 'manners', 'misc'];

export type ExhibitId =
  | 'fries' | 'charger' | 'shower' | 'pizza' | 'mug' | 'hoodie' | 'tupperware' | 'phone' | 'parking'
  | 'seat' | 'speaker' | 'fish' | 'remote' | 'receipt' | 'generic';
export const EXHIBIT_IDS: ExhibitId[] = [
  'fries', 'charger', 'shower', 'pizza', 'mug', 'hoodie', 'tupperware', 'phone', 'parking', 'seat', 'speaker', 'fish', 'remote', 'receipt', 'generic',
];

export type Mood = 'neutral' | 'smug' | 'shock' | 'sus' | 'laugh' | 'sad' | 'angry' | 'sleepy' | 'proud' | 'sweat' | 'wink';
export const MOODS: Mood[] = ['neutral', 'smug', 'shock', 'sus', 'laugh', 'sad', 'angry', 'sleepy', 'proud', 'sweat', 'wink'];

export type Plea = 'guilty' | 'not_guilty' | 'no_contest';
export type VoteKind = 'guilty' | 'not_guilty';

export type { FaceSpec };

export interface Voice {
  pitch: number; // base Hz for the "blip" voice
  timbre: 'square' | 'sine' | 'triangle' | 'sawtooth';
  rate: number; // blips per second
  wobble: number; // 0..1 pitch variance
}

export interface Friend {
  id: FriendId;
  name: string; // full first name, used in UI
  nick: string; // short, used in tight spaces
  epithet: string; // "The Prosecutor"
  blurb: string; // one-line personality for the rap sheet
  color: string; // signature accent color
  voice: Voice;
  /** 0..1 */
  traits: { mercy: number; drama: number; chaos: number; pedantry: number };
  /** -1 (contrarian) .. 1 (follows the room) */
  conformity: number;
  proneTo: Category[]; // categories this friend tends to commit
  peeves: Category[]; // categories this friend tends to file about / votes harder on
}
