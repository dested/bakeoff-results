import type { Category, Sentence } from '../sim/types';

export interface ChargeDef {
  id: string;
  /** short chip label */
  chip: string;
  /** how the clerk reads it out */
  formal: string;
  /** what they did, in a sentence: "ate my fries" */
  deed: string;
  category: Category;
  /** 0..1 how serious the jury thinks it is (very low numbers still get heard) */
  severity: number;
  sentences: Array<{ text: string; proof: Sentence['proof'] }>;
  /** stock illustration id for a stand-in photo */
  stock: string;
  /** suggested damning sentence */
  story: string;
}

export const CHARGES: ChargeDef[] = [
  {
    id: 'fries',
    chip: 'ate my fries',
    formal: 'FELONY FRY THEFT IN THE SECOND DEGREE',
    deed: 'ate my fries',
    category: 'food',
    severity: 0.7,
    sentences: [
      { text: 'Buy the victim fries within 48 hours. Photo proof required. Ketchup counts as a confession.', proof: 'photo' },
      { text: 'Hand over one large fries, undipped, while saying "these are yours and they always were".', proof: 'photo' },
      { text: 'Write a 60-word apology to the potato. Read aloud. Emoji do not count as words.', proof: 'text' },
    ],
    stock: 'fries',
    story: 'He looked me in the eye and ate the last one.',
  },
  {
    id: 'lastslice',
    chip: 'took the last slice',
    formal: 'UNLAWFUL CONSUMPTION OF THE FINAL SLICE',
    deed: 'took the last slice without asking',
    category: 'food',
    severity: 0.65,
    sentences: [
      { text: 'Order the victim a whole pizza of their choosing. No Hawaiian. Photo of the pizza required.', proof: 'photo' },
      { text: 'Bring snacks for everyone next time. Enough for everyone. The Court will count.', proof: 'photo' },
    ],
    stock: 'pizza',
    story: 'There was one slice. I was in the bathroom for ninety seconds.',
  },
  {
    id: 'bite',
    chip: "took a 'bite to check'",
    formal: 'UNSOLICITED TASTING OF ANOTHER PERSON’S BURGER',
    deed: "took a 'bite to check it is good'",
    category: 'food',
    severity: 0.4,
    sentences: [
      { text: 'Replace the item and let the victim watch them eat the whole thing without comment.', proof: 'photo' },
      { text: 'Surrender one bite of everything you eat for a day. Victim chooses the bite.', proof: 'text' },
    ],
    stock: 'burger',
    story: 'It was a bite the size of a small country.',
  },
  {
    id: 'cereal',
    chip: 'left the empty box',
    formal: 'CONSUMPTION WITH INTENT TO DECEIVE (THE EMPTY BOX DEFENCE)',
    deed: 'ate my food and put the empty box back',
    category: 'food',
    severity: 0.6,
    sentences: [
      { text: 'Replace the item, plus one of equal value as "emotional damages". Photo required.', proof: 'photo' },
      { text: 'Label everything in the shared cupboard with the owner’s name. In pen.', proof: 'photo' },
    ],
    stock: 'cereal',
    story: 'The box was 2% full. The 2% was dust.',
  },
  {
    id: 'otw',
    chip: "'on my way' from the shower",
    formal: 'FRAUDULENT USE OF THE PHRASE "ON MY WAY"',
    deed: "said 'on my way' while still in the shower",
    category: 'time',
    severity: 0.6,
    sentences: [
      { text: 'Arrive somewhere ten minutes early and wait. Send a selfie of the waiting.', proof: 'photo' },
      { text: 'Text your real ETA for one week. Include the shower.', proof: 'text' },
    ],
    stock: 'phone',
    story: 'The message said "omw". The video call said "hair wet".',
  },
  {
    id: 'late',
    chip: 'was late. again.',
    formal: 'CHRONIC TARDIVITY (HABITUAL)',
    deed: 'was late, again',
    category: 'time',
    severity: 0.45,
    sentences: [
      { text: 'Buy the first round of drinks at the next gathering. Receipt required.', proof: 'photo' },
      { text: 'Arrive fifteen minutes early to the next two things and say nothing about it.', proof: 'photo' },
    ],
    stock: 'clock',
    story: 'Ninety minutes. He had time to stop for a snack on the way.',
  },
  {
    id: 'read',
    chip: 'left me on read',
    formal: 'WILFUL FAILURE TO REPLY (SEEN AT 2:14 PM)',
    deed: 'left me on read',
    category: 'chat',
    severity: 0.5,
    sentences: [
      { text: 'Reply with a full paragraph. At least four sentences. Emoji are not sentences.', proof: 'text' },
      { text: 'Answer the next three messages within one minute. The Court will be watching.', proof: 'text' },
    ],
    stock: 'phone',
    story: 'Seen at 2:14. Still seen. Still 2:14.',
  },
  {
    id: 'lol',
    chip: "replied 'lol' to a paragraph",
    formal: 'DISMISSIVE ABBREVIATION IN THE FIRST DEGREE',
    deed: "replied 'lol' to a three-paragraph message",
    category: 'chat',
    severity: 0.35,
    sentences: [
      { text: 'Send a voice note of at least forty seconds. It must contain a real laugh.', proof: 'text' },
    ],
    stock: 'phone',
    story: 'I poured my heart out. I got three letters and no capital.',
  },
  {
    id: 'typo',
    chip: 'corrected my typo in the chat',
    formal: 'GRAMMAR POLICING WITHOUT A BADGE',
    deed: 'corrected my typo in front of everyone',
    category: 'chat',
    severity: 0.3,
    sentences: [
      { text: 'Use one wrong word, on purpose, in the group chat. Do not explain it.', proof: 'text' },
    ],
    stock: 'phone',
    story: 'It was one typo. It became a thread with eleven replies.',
  },
  {
    id: 'charger',
    chip: 'has my charger',
    formal: 'UNLAWFUL RETENTION OF A CHARGER (SINCE MARCH)',
    deed: 'has had my charger since March',
    category: 'property',
    severity: 0.75,
    sentences: [
      { text: 'Return the charger within 24 hours. Photo of the charger in the victim’s hand required.', proof: 'photo' },
      { text: 'Return the charger with a new cable as interest. Compounding since March.', proof: 'photo' },
    ],
    stock: 'charger',
    story: 'It is October. He says it is "basically his now".',
  },
  {
    id: 'hoodie',
    chip: 'stole my hoodie',
    formal: 'HOODIE WITHHELD IN CIRCUMSTANCES OF AGGRAVATION',
    deed: 'has my hoodie and wears it more than I do',
    category: 'property',
    severity: 0.6,
    sentences: [
      { text: 'Return the hoodie, washed, with the drawstrings even. Photo proof required.', proof: 'photo' },
      { text: 'Surrender one hoodie of equal or greater softness as rent.', proof: 'photo' },
    ],
    stock: 'hoodie',
    story: 'I have seen it in four of her photos. I have not seen it in my wardrobe.',
  },
  {
    id: 'umbrella',
    chip: 'killed my umbrella',
    formal: 'RECKLESS ENDANGERMENT OF AN UMBRELLA',
    deed: 'borrowed my umbrella and left it dead in a car',
    category: 'property',
    severity: 0.45,
    sentences: [
      { text: 'Replace the umbrella. It must be bigger. Photo of the open umbrella required.', proof: 'photo' },
    ],
    stock: 'umbrella',
    story: 'It was inside-out in the back seat like it had seen things.',
  },
  {
    id: 'gas',
    chip: 'skipped gas money',
    formal: 'EVASION OF GAS MONEY (THE "I’LL GET YOU NEXT TIME" DEFENCE)',
    deed: 'did not chip in for gas',
    category: 'money',
    severity: 0.7,
    sentences: [
      { text: 'Pay the gas money with interest. The Court sets interest at one snack of the driver’s choosing.', proof: 'photo' },
      { text: 'Drive next time. Everyone. Including the pick-ups.', proof: 'text' },
    ],
    stock: 'car',
    story: 'Four rides. Three reminders. One "oh did I not?".',
  },
  {
    id: 'venmo',
    chip: "said 'I'll Venmo you'",
    formal: 'ISSUING A WORTHLESS "I’LL VENMO YOU"',
    deed: "said 'I'll Venmo you' and did not",
    category: 'money',
    severity: 0.65,
    sentences: [
      { text: 'Pay the amount, plus one pound as "court costs". Screenshot of the payment required.', proof: 'photo' },
    ],
    stock: 'phone',
    story: 'That was March. The Venmo is still "coming".',
  },
  {
    id: 'cancelled',
    chip: "cancelled with 'something came up'",
    formal: 'PERJURY BY SOCIAL MEDIA STORY',
    deed: "cancelled with 'something came up' and posted from a bar",
    category: 'plans',
    severity: 0.7,
    sentences: [
      { text: 'Attend the next plan. On time. Stay for a minimum of one hour. Photo required.', proof: 'photo' },
      { text: 'Make the next plan yourself and see it through. No "we should" allowed.', proof: 'text' },
    ],
    stock: 'phone',
    story: 'Something came up. The something had a DJ.',
  },
  {
    id: 'aux',
    chip: 'hogged the aux',
    formal: 'AUXILIARY CONTROL IN THE FIRST DEGREE',
    deed: 'hogged the aux and played sad songs the whole way',
    category: 'noise',
    severity: 0.35,
    sentences: [
      { text: 'Surrender the aux for one full trip. The victim chooses. No skipping.', proof: 'text' },
    ],
    stock: 'car',
    story: 'Forty minutes of men whispering about their exes.',
  },
  {
    id: 'loud',
    chip: 'screamed at a game at 2am',
    formal: 'SONIC ASSAULT BY GAMING',
    deed: 'screamed at a video game at two in the morning',
    category: 'noise',
    severity: 0.6,
    sentences: [
      { text: 'One night of silent gaming. Whisper only. Video evidence of a whispered "let’s go".', proof: 'photo' },
      { text: 'Buy earplugs for everyone in the flat. Good ones.', proof: 'photo' },
    ],
    stock: 'clock',
    story: 'I heard the word "noob" through two walls and a dream.',
  },
  {
    id: 'speaker',
    chip: 'took a call on speaker',
    formal: 'PUBLIC BROADCAST WITHOUT HEADPHONES',
    deed: 'took a call on speaker in a shared space',
    category: 'noise',
    severity: 0.4,
    sentences: [
      { text: 'Use headphones for one week. Photo of the headphones in use required.', proof: 'photo' },
    ],
    stock: 'phone',
    story: 'The whole carriage now knows about his dentist.',
  },
  {
    id: 'dishes',
    chip: "left dishes 'to soak'",
    formal: 'CRUELTY TO A SINK',
    deed: "left dishes 'to soak' for a week",
    category: 'hygiene',
    severity: 0.6,
    sentences: [
      { text: 'Wash every dish in the flat, including the pan everyone is afraid of. Photo of the empty sink required.', proof: 'photo' },
      { text: 'Do the dishes for a week without being asked. The Court defines "asked" as any mention.', proof: 'text' },
    ],
    stock: 'dishes',
    story: 'They were soaking for so long they got a second layer of food.',
  },
  {
    id: 'shoes',
    chip: 'shoes on the bed',
    formal: 'FOOTWEAR ON THE BEDDING (RECKLESS)',
    deed: 'put shoes on the bed',
    category: 'hygiene',
    severity: 0.5,
    sentences: [
      { text: 'Wash the sheets. All of them. Including the one nobody remembers buying. Photo required.', proof: 'photo' },
    ],
    stock: 'bed',
    story: 'Shoes. On the duvet. On the pillow side.',
  },
  {
    id: 'spoiler',
    chip: 'spoiled the finale',
    formal: 'SPOILING WITH PREMEDITATION',
    deed: 'spoiled the finale and said "everyone knew"',
    category: 'betrayal',
    severity: 0.8,
    sentences: [
      { text: 'Watch the victim’s least favourite film with them. No phone. No falling asleep.', proof: 'text' },
      { text: 'Supply snacks for the next group watch. Quiet snacks.', proof: 'photo' },
    ],
    stock: 'tv',
    story: 'He said "you’ll never guess who dies" and then made me guess.',
  },
  {
    id: 'catchup',
    chip: "said 'we should catch up'",
    formal: 'ISSUING AN INSINCERE CATCH-UP',
    deed: "said 'we should catch up' and never followed up",
    category: 'betrayal',
    severity: 0.3,
    sentences: [
      { text: 'Name a date and a time. A real one. In the calendar. Screenshot required.', proof: 'photo' },
    ],
    stock: 'phone',
    story: 'Three "we should catch up"s and zero caught-ups.',
  },
];

export const CHARGE_BY_ID: Record<string, ChargeDef> = Object.fromEntries(CHARGES.map((c) => [c.id, c]));

export const GENERIC: ChargeDef = {
  id: 'generic',
  chip: 'something else petty',
  formal: 'PETTY CONDUCT, GENERAL CHARGE',
  deed: 'did something petty',
  category: 'generic',
  severity: 0.5,
  sentences: [
    { text: 'Make it right, in whatever way the victim names. The Court trusts the victim. Photo proof required.', proof: 'photo' },
    { text: 'Bring a snack of the victim’s choosing and a written apology of no fewer than fifty words.', proof: 'text' },
    { text: 'Do the dishes, the bins, or the school run. Victim’s choice. Photo proof.', proof: 'photo' },
  ],
  stock: 'gavel',
  story: 'Words cannot express how little this mattered and how much it matters now.',
};

export function chargeById(id: string): ChargeDef {
  return CHARGE_BY_ID[id] ?? { ...GENERIC, id };
}
