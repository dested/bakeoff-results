import type { Person } from './types';

export const PLAYER_ID = 'you';

export const judge = {
  id: 'judge',
  name: 'Judge Biscuit',
  title: 'Presiding, Court of Petty Offenses, Room 4B',
  blurb:
    'A fat grey tabby in a powdered wig. Has heard every case since 2019 and believes in exactly one thing: procedure.',
  catchphrase: 'The court has heard enough. The court has heard too much. The court will decide.',
};

export const clerk = {
  name: 'Gerald',
  role: 'the gavel',
  blurb: 'Not a person. Takes the job very seriously.',
};

export const pigeon = {
  name: 'Kevin',
  role: 'court pigeon, delivery of sentences',
  blurb: 'Delivers sentences. Sometimes eats them. Appeals have been filed about Kevin.',
};

export const friends: Person[] = [
  {
    id: 'priya',
    name: 'Priya Kapoor',
    nickname: 'The Ferret',
    face: 'priya',
    blurb: 'Once argued a single french fry was a shared resource. Won.',
    voice: 'ferret',
    grudges: ['The samosa of 2022. She has receipts.', 'You said "just one" and it was four.'],
    catchphrase: 'The middle of the plate is a commons.',
    allegiance: -3,
  },
  {
    id: 'marcus',
    name: 'Marcus Chen',
    nickname: 'Power Bank',
    face: 'marcus',
    blurb: 'Runs a lending library of one (1) white cable. Overdue notices are personal.',
    voice: 'warden',
    grudges: [
      'You called his AirDrop folder "unhinged".',
      'Your charger came home at 11% and he has not forgotten.',
    ],
    catchphrase: 'It is not your charger. It is the charger.',
    allegiance: -5,
  },
  {
    id: 'tessa',
    name: 'Tessa Bloom',
    nickname: undefined,
    face: 'tessa',
    blurb: 'Believes "on my way" is a mood, not a movement.',
    voice: 'late',
    grudges: [
      'You started the film without her. She was only forty minutes late.',
      'You once texted "where are you" and she has never emotionally arrived.',
    ],
    catchphrase: 'I am five minutes away. I am always five minutes away.',
    allegiance: 2,
  },
  {
    id: 'ollie',
    name: 'Ollie Grant',
    nickname: undefined,
    face: 'ollie',
    blurb: 'Keeps a mental map of every shelf. Has never forgiven the popcorn pan incident.',
    voice: 'neat',
    grudges: [
      'The good pan was used for popcorn. For popcorn.',
      'Someone moved his mug two inches and it "changed the morning".',
    ],
    catchphrase: 'That pan has a purpose and it is not cinema.',
    allegiance: 1,
  },
  {
    id: 'nadia',
    name: 'Nadia Petrov',
    nickname: 'Sleeper Agent',
    face: 'nadia',
    blurb: 'Falls asleep mid-sentence in the group chat. Wakes up and votes anyway.',
    voice: 'sleeper',
    grudges: [
      'You screenshotted the typo. The typo lives on.',
      'You said "you had to be there" and she was asleep there.',
    ],
    catchphrase: 'I saw it. I was unconscious, but I saw it.',
    allegiance: 4,
  },
  {
    id: 'jake',
    name: 'Jake Williams',
    nickname: 'The Snorer',
    face: 'jake',
    blurb: 'Eats whatever is closest to him, including things that are not his.',
    voice: 'snorer',
    grudges: [
      'You woke him up during the film. Again.',
      'He was told there would be snacks. There were snacks. They were yours.',
    ],
    catchphrase: 'I thought it was communal. Everything near me is communal.',
    allegiance: -1,
  },
  {
    id: 'amara',
    name: 'Amara Osei',
    nickname: undefined,
    face: 'amara',
    blurb: 'Will retell your story at the next hang and absolutely destroy with it.',
    voice: 'storyteller',
    grudges: [
      'You interrupted her at brunch and it became a whole bit.',
      'You told the punchline. Her punchline.',
    ],
    catchphrase: 'Let me tell it. I will do the voices.',
    allegiance: 3,
  },
  {
    id: 'felix',
    name: 'Felix Nakamura',
    nickname: 'The Aux',
    face: 'felix',
    blurb: 'Controls the speaker. Believes this is a sacred trust and also a dictatorship.',
    voice: 'aux',
    grudges: [
      'You said "put anything on" then skipped twice.',
      'You described his playlist as "brave".',
    ],
    catchphrase: 'The aux is not a democracy and you knew that.',
    allegiance: 0,
  },
  {
    id: 'rosa',
    name: 'Rosa Delgado',
    nickname: 'The Archivist',
    face: 'rosa',
    blurb: 'Remembers 2019 in high definition. Files more cases than anyone.',
    voice: 'archivist',
    grudges: [
      'You forgot her birthday in 2021. There is a spreadsheet.',
      'You said "that was ages ago" and she produced a timeline.',
    ],
    catchphrase: 'I have the date. I always have the date.',
    allegiance: -2,
  },
  {
    id: 'dev',
    name: 'Dev Okonkwo',
    nickname: 'Two Bites',
    face: 'dev',
    blurb: 'Takes "just a bite" and the bite is structurally half the thing.',
    voice: 'bites',
    grudges: [
      'You nicked his leftover pad thai and called it "rescuing".',
      'He asked for one fry and you gave him a lecture about sharing.',
    ],
    catchphrase: 'That was two bites. Maximum.',
    allegiance: 1,
  },
];

export const friendById = (id: string): Person =>
  friends.find((f) => f.id === id) ?? {
    id: 'you',
    name: 'You',
    face: 'you',
    blurb: 'The defendant of last resort.',
    voice: 'bites',
    grudges: [],
    catchphrase: 'I would like to speak to my lawyer.',
    allegiance: 0,
  };

export const allPeople = () => [...friends];
