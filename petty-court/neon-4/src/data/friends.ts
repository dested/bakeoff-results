import { Friend } from './types';

export const USER_ID = 'me';

export const FRIENDS: Friend[] = [
  {
    id: USER_ID,
    name: 'You',
    handle: '@you',
    isUser: true,
    archetype: 'Chief Petty Litigator',
    shortBio: 'Never forgets a stolen fry. Always brings receipts.',
    probationNote:
      'Maintains an encyclopedic memory for shared appetizers and loaned cables. Suspiciously charming during cross-examination.',
    catchphrase: 'See you in court.',
    appearance: {
      skin: '#E0AC8B',
      hairColor: '#2B1F1B',
      hairStyle: 'tuft',
      shirtColor: '#C8322B',
      bgTint: '#FAE4E2',
      glasses: 'none',
      accessory: 'none',
    },
    traits: {
      strictness: 0.55,
      chaos: 0.4,
      loyalty: 0.65,
      foodSensitive: 0.9,
      timeSensitive: 0.7,
      techSensitive: 0.8,
    },
    bonds: {},
  },
  {
    id: 'marco',
    name: 'Marco',
    handle: '@marco',
    archetype: 'Serial Appetizer Tax Collector',
    shortBio: 'Calls stealing 4 fries "quality control." Owes 2 chargers.',
    probationNote:
      'Claims he is "not hungry" before ordering, then conducts unauthorized raids on adjacent plates. Remarkably lovable despite a 100% snack recidivism rate.',
    catchphrase: 'Relax, I only took the crispy one.',
    appearance: {
      skin: '#D69A72',
      hairColor: '#2A1B14',
      hairStyle: 'curly',
      shirtColor: '#E0A42B',
      bgTint: '#FCF0D2',
      glasses: 'none',
      accessory: 'none',
    },
    traits: {
      strictness: 0.42,
      chaos: 0.72,
      loyalty: 0.6,
      foodSensitive: 0.25, // thinks food sharing is a human right
      timeSensitive: 0.5,
      techSensitive: 0.35,
    },
    bonds: { me: -1, priya: -2, sam: 2, nadia: -2 },
  },
  {
    id: 'priya',
    name: 'Priya',
    handle: '@priya',
    archetype: 'Supreme Receipt Keeper',
    shortBio: 'Has screenshots from 2023 sorted into folders.',
    probationNote:
      'Brings forensic precision to brunch disputes. Has lent out four USB-C chargers and remembers the exact serial numbers of all four.',
    catchphrase: 'Interesting claim. Exhibit B says otherwise.',
    appearance: {
      skin: '#8D5538',
      hairColor: '#191311',
      hairStyle: 'bob',
      shirtColor: '#1F7A6E',
      bgTint: '#DFF2EE',
      glasses: 'tortoise',
      accessory: 'hoops',
    },
    traits: {
      strictness: 0.78,
      chaos: 0.22,
      loyalty: 0.55,
      foodSensitive: 0.8,
      timeSensitive: 0.88,
      techSensitive: 0.95,
    },
    bonds: { marco: -2, devon: -2, cleo: 2, tessa: 1 },
  },
  {
    id: 'devon',
    name: 'Devon',
    handle: '@devon',
    archetype: 'Certified Shower-Text Optimist',
    shortBio: '"5 mins away" means currently locating left shoe.',
    probationNote:
      'Treats ETA estimates as aspirational poetry. Somehow always arrives bearing iced coffees, which has narrowly saved him from three convictions.',
    catchphrase: 'I was spiritually on my way!',
    appearance: {
      skin: '#683D28',
      hairColor: '#171210',
      hairStyle: 'locs',
      shirtColor: '#486B5A',
      bgTint: '#E2EFE7',
      glasses: 'none',
      accessory: 'beanie',
    },
    traits: {
      strictness: 0.34,
      chaos: 0.65,
      loyalty: 0.75,
      foodSensitive: 0.55,
      timeSensitive: 0.1, // will defend lateness to the grave
      techSensitive: 0.45,
    },
    bonds: { priya: -2, sam: 2, nadia: 1, bram: 1 },
  },
  {
    id: 'tessa',
    name: 'Tessa',
    handle: '@tessa',
    archetype: 'Self-Appointed Legal Scholar',
    shortBio: 'Took one Intro to Law class. Yells "HEARSAY!" at dinner.',
    probationNote:
      'Regularly cites fictional Supreme Court precedents such as People v. Cold Nachos (2022). Lives for procedural drama and dramatic gavel bangs.',
    catchphrase: 'Objection! Leading the snack witness!',
    appearance: {
      skin: '#F3C8B2',
      hairColor: '#B84A27',
      hairStyle: 'bun',
      shirtColor: '#364966',
      bgTint: '#E3EAF4',
      glasses: 'none',
      accessory: 'blazer',
    },
    traits: {
      strictness: 0.74,
      chaos: 0.38,
      loyalty: 0.45,
      foodSensitive: 0.72,
      timeSensitive: 0.75,
      techSensitive: 0.68,
    },
    bonds: { priya: 1, kenji: 1, marco: -1 },
  },
  {
    id: 'kenji',
    name: 'Kenji',
    handle: '@kenji',
    archetype: 'The Quiet Instigator',
    shortBio: 'Says 6 words all trial. Every word is devastating.',
    probationNote:
      'Observes in calm silence until dropping one surgically funny verdict comment that flips the entire room. Quietly maintains a split-check ledger.',
    catchphrase: 'Noted. Guilty.',
    appearance: {
      skin: '#EAC09E',
      hairColor: '#1B1A20',
      hairStyle: 'parted',
      shirtColor: '#2B3A4E',
      bgTint: '#E4E9F0',
      glasses: 'wire',
      accessory: 'none',
    },
    traits: {
      strictness: 0.68,
      chaos: 0.48,
      loyalty: 0.5,
      foodSensitive: 0.85,
      timeSensitive: 0.65,
      techSensitive: 0.75,
    },
    bonds: { bram: 2, tessa: 1, marco: -1 },
  },
  {
    id: 'nadia',
    name: 'Nadia',
    handle: '@nadia',
    archetype: 'Aux Cord Monarch',
    shortBio: 'Will forgive fry theft. Will NEVER forgive skipping the bridge.',
    probationNote:
      'Curates road-trip playlists like museum exhibitions. Currently pursuing Marco across three jurisdictions for an unreturned Nintendo Switch cable.',
    catchphrase: 'You skipped right before the beat drop?!',
    appearance: {
      skin: '#C68863',
      hairColor: '#21161A',
      hairStyle: 'wavy',
      shirtColor: '#754D85',
      bgTint: '#EFE4F4',
      glasses: 'none',
      accessory: 'clips',
    },
    traits: {
      strictness: 0.62,
      chaos: 0.42,
      loyalty: 0.65,
      foodSensitive: 0.5,
      timeSensitive: 0.55,
      techSensitive: 0.9,
    },
    bonds: { marco: -3, cleo: 2, devon: 1 },
  },
  {
    id: 'sam',
    name: 'Sam',
    handle: '@sam',
    archetype: 'Chaotic Peacemaker',
    shortBio: 'Votes based solely on who made the funnier excuse.',
    probationNote:
      'Has four friends’ hoodies neatly folded in their trunk "just in case it gets chilly." Brings snacks to court and laughs during solemn verdicts.',
    catchphrase: 'Wait that excuse was actually fire though.',
    appearance: {
      skin: '#D99E7B',
      hairColor: '#E5C67E',
      hairStyle: 'buzz',
      shirtColor: '#D96B43',
      bgTint: '#FCEAE2',
      glasses: 'none',
      accessory: 'freckles',
    },
    traits: {
      strictness: 0.36,
      chaos: 0.88,
      loyalty: 0.8,
      foodSensitive: 0.45,
      timeSensitive: 0.3,
      techSensitive: 0.4,
    },
    bonds: { marco: 2, devon: 2, me: 1 },
  },
  {
    id: 'cleo',
    name: 'Cleo',
    handle: '@cleo',
    archetype: 'The Brunch Detective',
    shortBio: 'Spots "Active 2m ago" from 40 yards away.',
    probationNote:
      'Gasps audibly at every plot twist. Takes group-chat read receipts personally and runs full timelines on who watched whose story first.',
    catchphrase: 'Oh, you had time to post a latte but not reply?!',
    appearance: {
      skin: '#7A4730',
      hairColor: '#1B1312',
      hairStyle: 'braids',
      shirtColor: '#23828A',
      bgTint: '#DEF0F2',
      glasses: 'cateye',
      accessory: 'hoops',
    },
    traits: {
      strictness: 0.72,
      chaos: 0.55,
      loyalty: 0.6,
      foodSensitive: 0.75,
      timeSensitive: 0.7,
      techSensitive: 0.65,
    },
    bonds: { priya: 2, nadia: 2, me: 1 },
  },
  {
    id: 'bram',
    name: 'Bram',
    handle: '@bram',
    archetype: 'The Gentle Giant Who Remembers',
    shortBio: 'Not mad, just deeply disappointed since 2024.',
    probationNote:
      'Still gently mourning a missing Pyrex lid from fourteen months ago. His warm sigh during cross-examination has extracted six spontaneous confessions.',
    catchphrase: 'I’m not mad. Just… tell the truth.',
    appearance: {
      skin: '#E6BA9C',
      hairColor: '#4F3524',
      hairStyle: 'shortBeard',
      shirtColor: '#4F6D44',
      bgTint: '#E5EFE1',
      glasses: 'none',
      accessory: 'beard',
    },
    traits: {
      strictness: 0.52,
      chaos: 0.18,
      loyalty: 0.85,
      foodSensitive: 0.7,
      timeSensitive: 0.62,
      techSensitive: 0.55,
    },
    bonds: { kenji: 2, devon: 1, me: 2 },
  },
];

export const FRIEND_MAP: Record<string, Friend> = Object.fromEntries(
  FRIENDS.map((f) => [f.id, f])
);

export function getFriend(id: string): Friend {
  return FRIEND_MAP[id] ?? FRIENDS[0];
}

export function getOtherFriends(excludeIds: string[] = []): Friend[] {
  return FRIENDS.filter((f) => !excludeIds.includes(f.id));
}
