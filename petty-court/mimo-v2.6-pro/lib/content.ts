import type { Category, Crime, Sentence, VoiceId, Verdict } from './types';

export const categoryMeta: Record<
  Category,
  { label: string; icon: string; blurb: string; color: string }
> = {
  food: {
    label: 'Food',
    icon: '🍟',
    blurb: 'Fries. Slices. Bites that were not bites.',
    color: '#E8A33D',
  },
  time: {
    label: 'Time',
    icon: '⏳',
    blurb: '"On my way." "Five minutes." "Soon."',
    color: '#6B4C9A',
  },
  property: {
    label: 'Property',
    icon: '🔌',
    blurb: 'Chargers. Hoodies. The good scissors.',
    color: '#2A9D8F',
  },
  digital: {
    label: 'Digital',
    icon: '📱',
    blurb: 'Left on read. Screenshots. The group photo.',
    color: '#457B9D',
  },
  social: {
    label: 'Social',
    icon: '🎤',
    blurb: 'Your story, told better. The aux. The plus-one.',
    color: '#C4342F',
  },
  space: {
    label: 'Space',
    icon: '🧼',
    blurb: 'The dish "soaking". The fridge reorganization.',
    color: '#2D6A4F',
  },
};

export const crimes: Crime[] = [
  {
    id: 'fries_plate',
    category: 'food',
    title: 'Ate your fries off your plate',
    charge:
      'That the accused, while the plaintiff was briefly a person who looked away, removed and consumed fries directly from the plaintiff’s plate, with fingers, in a manner described by witnesses as "audacious".',
    flavor: 'The oldest crime in the book. The book is a menu.',
    evidencePrompts: ['Photo of the crime scene (the plate)', 'A drawing of the moment', 'One damning sentence'],
  },
  {
    id: 'not_hungry',
    category: 'food',
    title: 'Said "I’m not hungry" then ate half',
    charge:
      'That the accused declared a formal position of non-hunger, then engaged in sustained eating of the plaintiff’s food, representing a breach of the snack treaty.',
    flavor: 'A crime of words and also of hands.',
    evidencePrompts: ['Screenshot of the group chat', 'A drawing of the betrayal', 'One damning sentence'],
  },
  {
    id: 'last_slice',
    category: 'food',
    title: 'Took the last slice and said nothing',
    charge:
      'That the accused took the last slice, failed to announce it, and later said "I thought someone else had it" while chewing.',
    flavor: 'Silence is a condiment.',
    evidencePrompts: ['Photo of the empty box', 'A sketch of the empty box', 'One damning sentence'],
  },
  {
    id: 'carton_drinker',
    category: 'food',
    title: 'Drank the juice from the carton',
    charge:
      'That the accused applied their mouth to a shared vessel, a vessel with a cup drawer two feet away, and then returned the carton to the fridge as though nothing had happened.',
    flavor: 'The cup drawer is right there.',
    evidencePrompts: ['Photo of the carton', 'A drawing of the carton’s shame', 'One damning sentence'],
  },
  {
    id: 'cooking_interesting',
    category: 'food',
    title: 'Called your cooking "interesting"',
    charge:
      'That the accused, upon being fed, used the word "interesting" about the plaintiff’s cooking, in a tone, with a face, in front of others.',
    flavor: 'Interesting is not a flavor.',
    evidencePrompts: ['A drawing of the face', 'Photo of the meal', 'One damning sentence'],
  },
  {
    id: 'on_my_way',
    category: 'time',
    title: 'Said "on my way" from the shower',
    charge:
      'That the accused transmitted the phrase "on my way" while demonstrably wet, stationary, and in a state of pre-departure, causing the plaintiff to order for two and eat for one.',
    flavor: 'The shower is not a vehicle.',
    evidencePrompts: ['Timestamp evidence', 'A drawing of the shower', 'One damning sentence'],
  },
  {
    id: 'five_minutes',
    category: 'time',
    title: 'Was "five minutes away" for forty',
    charge:
      'That the accused maintained a position of five minutes for a period in excess of half an hour, and then said "what, no one was waiting".',
    flavor: 'Time is fake when you are not the one standing there.',
    evidencePrompts: ['Photo of the empty chair', 'A drawing of the clock', 'One damning sentence'],
  },
  {
    id: 'late_cancel',
    category: 'time',
    title: 'Cancelled ten minutes before',
    charge:
      'That the accused, having confirmed twice (twice), cancelled the arrangement at T-minus ten minutes, citing "a thing" that was not specified and was possibly a nap.',
    flavor: 'Two confirmations. One betrayal.',
    evidencePrompts: ['Screenshot of the "confirmed" text', 'A drawing of the cancellation', 'One damning sentence'],
  },
  {
    id: 'why_didnt_you_start',
    category: 'time',
    title: 'Arrived late then said "why didn’t you start?"',
    charge:
      'That the accused arrived after the agreed time and immediately assigned blame to the people who were on time, as if punctuality were a character flaw.',
    flavor: 'A truly dizzying legal maneuver.',
    evidencePrompts: ['Photo of the waiting room', 'A drawing of the audacity', 'One damning sentence'],
  },
  {
    id: 'charger_march',
    category: 'property',
    title: 'Has had your charger since March',
    charge:
      'That the accused took possession of the plaintiff’s charger in the month of March and has retained it through at least one season change, using phrases like "I’ll bring it" and not bringing it.',
    flavor: 'It is July. The charger has a new family.',
    evidencePrompts: ['Photo of the empty outlet', 'A drawing of the charger in exile', 'One damning sentence'],
  },
  {
    id: 'hoodie_immunity',
    category: 'property',
    title: 'Borrowed the hoodie and claimed diplomatic immunity',
    charge:
      'That the accused wears the plaintiff’s hoodie in public, in photos, and in the group chat, and when asked said "it basically lives at mine now".',
    flavor: 'Sovereignty does not extend to fleece.',
    evidencePrompts: ['Photo of the hoodie in the wild', 'A drawing of the hoodie', 'One damning sentence'],
  },
  {
    id: 'good_scissors',
    category: 'property',
    title: 'Used the good scissors on cardboard',
    charge:
      'That the accused used the fabric scissors, the good ones, the ones with the ribbon, on a cardboard box, and then put them back in the drawer like a criminal returning to the scene.',
    flavor: 'The ribbon. The beautiful ribbon.',
    evidencePrompts: ['Photo of the scissors', 'A drawing of the cardboard', 'One damning sentence'],
  },
  {
    id: 'lost_remote',
    category: 'property',
    title: 'Lost the remote in the couch’s dimension',
    charge:
      'That the accused used the remote last, and the remote is now gone, and the couch has been dismantled, and the remote is not in the couch.',
    flavor: 'The couch is innocent.',
    evidencePrompts: ['Photo of the dismantled couch', 'A drawing of the void', 'One damning sentence'],
  },
  {
    id: 'left_on_read',
    category: 'digital',
    title: 'Left you on read then posted',
    charge:
      'That the accused opened the plaintiff’s message, did not reply, and within nine minutes posted a story of a sunset with the caption "blessed".',
    flavor: 'The sunset did not require a text back. You did.',
    evidencePrompts: ['Screenshot of the read receipt', 'A drawing of the sunset', 'One damning sentence'],
  },
  {
    id: 'screenshot_chat',
    category: 'digital',
    title: 'Screenshotted the private chat',
    charge:
      'That the accused captured the contents of a private chat and let it "accidentally" become known to third parties, causing the plaintiff to explain a joke to people who did not want the joke explained.',
    flavor: 'The chat was a sacred space.',
    evidencePrompts: ['A drawing of the betrayal', 'Photo of the reaction', 'One damning sentence'],
  },
  {
    id: 'group_photo',
    category: 'digital',
    title: 'Changed the group photo to a bad one of you',
    charge:
      'That the accused updated the group avatar to a photograph of the plaintiff in which the plaintiff appears to be a different, worse species.',
    flavor: 'It stays there for months.',
    evidencePrompts: ['The photo in question', 'A drawing of your face', 'One damning sentence'],
  },
  {
    id: 'voice_note',
    category: 'digital',
    title: 'Sent a voice note longer than a podcast',
    charge:
      'That the accused sent a voice note of a duration greater than six minutes, which contained a preamble, a tangent, and the information "I’ll just tell you later".',
    flavor: 'Nobody is commuting that far.',
    evidencePrompts: ['Screenshot of the waveform', 'A drawing of the waveform', 'One damning sentence'],
  },
  {
    id: 'story_thief',
    category: 'social',
    title: 'Told your story better than you',
    charge:
      'That the accused took a story belonging to the plaintiff, added voices, received the laugh, and said "you had to be there" as if the plaintiff had not been there.',
    flavor: 'The punchline has been misappropriated.',
    evidencePrompts: ['A drawing of the retelling', 'Photo of the group laughing', 'One damning sentence'],
  },
  {
    id: 'laughed_early',
    category: 'social',
    title: 'Laughed before the punchline',
    charge:
      'That the accused laughed during the setup, causing the plaintiff to lose the thread, and then said "sorry sorry go on" which is worse.',
    flavor: 'The joke is dead and it was not your joke to kill.',
    evidencePrompts: ['A drawing of the moment', 'Photo of the group', 'One damning sentence'],
  },
  {
    id: 'aux_dictator',
    category: 'social',
    title: 'Held the aux like a throne',
    charge:
      'That the accused controlled the music for a period of four hours, skipped two requests, and said "trust me" which is what a tyrant says.',
    flavor: 'The aux is a public utility.',
    evidencePrompts: ['Photo of the speaker', 'A drawing of the queue', 'One damning sentence'],
  },
  {
    id: 'plus_one',
    category: 'social',
    title: 'Brought a plus-one unannounced',
    charge:
      'That the accused arrived with an additional human, unannounced, into a dinner with four chairs, and then said "you don’t mind, right?" while the person stood there.',
    flavor: 'The chairs were counted. The chairs are always counted.',
    evidencePrompts: ['Photo of the four chairs', 'A drawing of the fifth person', 'One damning sentence'],
  },
  {
    id: 'fell_asleep_movie',
    category: 'social',
    title: 'Fell asleep during your film pick',
    charge:
      'That the accused fell asleep during a film the plaintiff chose, snored during the quiet bit, and woke up to say "what happened".',
    flavor: 'The quiet bit was the film.',
    evidencePrompts: ['Photo of the sleeping', 'A drawing of the betrayal', 'One damning sentence'],
  },
  {
    id: 'soaking_dish',
    category: 'space',
    title: 'Left one dish "soaking" for a week',
    charge:
      'That the accused placed a single dish in the sink with water and a word of hope, and did not return to it for seven days, and the dish has become a home for something.',
    flavor: 'Soaking is a verb, not a lifestyle.',
    evidencePrompts: ['Photo of the dish', 'A drawing of the dish', 'One damning sentence'],
  },
  {
    id: 'fridge_coup',
    category: 'space',
    title: 'Reorganized the fridge without a mandate',
    charge:
      'That the accused rearranged the refrigerator in the night, moving the plaintiff’s items to "where they make sense", and the plaintiff could not find their yogurt for two days.',
    flavor: 'A coup with magnets.',
    evidencePrompts: ['Photo of the new fridge', 'A drawing of the old fridge', 'One damning sentence'],
  },
  {
    id: 'moved_stuff',
    category: 'space',
    title: 'Moved your stuff to "clean"',
    charge:
      'That the accused cleaned the plaintiff’s personal items into a bag, and then could not remember which bag, and then said "it’s somewhere safe".',
    flavor: 'Safe is a place. Name it.',
    evidencePrompts: ['Photo of the bag situation', 'A drawing of the void', 'One damning sentence'],
  },
  {
    id: 'bed_crime',
    category: 'space',
    title: 'Ate in your bed',
    charge:
      'That the accused consumed food in the plaintiff’s bed, getting crumbs in the situation, and said "it’s just toast" as if toast were not a crumb machine.',
    flavor: 'Toast is a crumb machine.',
    evidencePrompts: ['Photo of the crumbs', 'A drawing of the toast', 'One damning sentence'],
  },
];

export const crimeById = (id: string) => crimes.find((c) => c.id === id);

export const crimesByCategory = (cat: Category) => crimes.filter((c) => c.category === cat);

const crimeSentenceHints: Record<string, string[]> = {
  fries_plate: ['s_fries_tribute'],
  not_hungry: ['s_say_not_hungry', 's_one_bite'],
  last_slice: ['s_one_bite', 's_fries_tribute'],
  carton_drinker: ['s_carton_cup'],
  cooking_interesting: ['s_one_bite'],
  on_my_way: ['s_on_my_way_law'],
  five_minutes: ['s_five_minute_fine'],
  late_cancel: ['s_cancel_notice'],
  why_didnt_you_start: ['s_five_minute_fine'],
  charger_march: ['s_charger_funeral'],
  hoodie_immunity: ['s_hoodie_extradition'],
  good_scissors: ['s_scissors_respect'],
  lost_remote: ['s_remote_search'],
  left_on_read: ['s_like_everything'],
  screenshot_chat: ['s_like_everything', 's_voice_note_limit'],
  group_photo: ['s_group_photo_restitution'],
  voice_note: ['s_voice_note_limit'],
  story_thief: ['s_retell_worse'],
  laughed_early: ['s_listen_more'],
  aux_dictator: ['s_listen_more'],
  plus_one: ['s_plus_one_consent'],
  fell_asleep_movie: ['s_wake_duty'],
  soaking_dish: ['s_dish_vigil'],
  fridge_coup: ['s_fridge_treaty'],
  moved_stuff: ['s_return_stuff'],
  bed_crime: ['s_no_bed_food'],
};

export const sentences: Sentence[] = [
  {
    id: 's_fries_tribute',
    category: 'food',
    text: 'Must purchase replacement fries and present them to the plaintiff with both hands, at eye level, before eating any.',
    servings: 2,
    checkin: [
      'Bought the fries. Looked at them. Held them up like a trophy. Justice is heavy.',
      'Fries delivered. Plaintiff took the first one slowly. I felt that in my chest.',
    ],
  },
  {
    id: 's_one_bite',
    category: 'food',
    text: 'For one (1) week, may only take "just a bite" if the bite is described out loud in advance and approved by a witness.',
    servings: 3,
    checkin: [
      'Day 1: described a bite. Witness said "that is not a bite". I have been corrected.',
      'Day 2: asked first. Was denied. Ate my own food. It was humbling.',
      'Day 3: accidentally said "just a bite" and caught myself mid-word. The court would be proud.',
    ],
  },
  {
    id: 's_carton_cup',
    category: 'food',
    text: 'Must use a cup for everything for 48 hours. Soup. Milk. The last sip of coffee. Everything.',
    servings: 2,
    checkin: [
      'Drank soup from a cup. It was wrong. The cup knew. I knew.',
      'Finished the milk in a cup like a person. I feel like a new man. A worse man.',
    ],
  },
  {
    id: 's_say_not_hungry',
    category: 'food',
    text: 'Must not say "I’m not hungry" for 72 hours. If hungry, must say "I am about to commit a crime" instead.',
    servings: 3,
    checkin: [
      'Said "I am about to commit a crime" at a bus stop. People moved away. I am free though.',
      'Almost said it. Stopped. Said the crime thing. My sister hung up.',
    ],
  },
  {
    id: 's_on_my_way_law',
    category: 'time',
    text: 'May not say "on my way" unless already in motion, verified by Kevin the court pigeon, who will be watching.',
    servings: 3,
    checkin: [
      'Wanted to say it. Was in bed. Said "I have not left" instead. It was humiliating and correct.',
      'Walked 40 feet first, then said it. The pigeon saw. The pigeon nodded.',
      'Caught myself. Said "I will leave in a minute" which is at least honest. Kevin wrote it down.',
    ],
  },
  {
    id: 's_five_minute_fine',
    category: 'time',
    text: 'For a week, must arrive five minutes early to everything and say "I am early" out loud, with eye contact.',
    servings: 3,
    checkin: [
      'Arrived early. Said it. The group chat found it unsettling. Good.',
      'Two days early to a dentist. Said it to the dentist. The dentist did not care but I did.',
    ],
  },
  {
    id: 's_cancel_notice',
    category: 'time',
    text: 'Any cancellation must be accompanied by a written reason of at least twelve words, and the words cannot be "a thing".',
    servings: 2,
    checkin: [
      'Cancelled something and wrote 14 words. It felt like homework. It was homework.',
      'Wanted to cancel. Wrote the words. Then went anyway. The words were wasted.',
    ],
  },
  {
    id: 's_charger_funeral',
    category: 'property',
    text: 'Must return the charger in person, gift-wrapped, with a handwritten apology addressed to the cable.',
    servings: 2,
    checkin: [
      'Wrapped the charger in newspaper. Wrote "I am sorry I was not your home". It felt right.',
      'Delivered the cable. The plaintiff read the note. We stood there in silence. Justice.',
    ],
  },
  {
    id: 's_hoodie_extradition',
    category: 'property',
    text: 'Must wear a different hoodie every day for a week and post proof, so the original can live in peace.',
    servings: 3,
    checkin: [
      'Day 1: borrowed a hoodie from my own closet. It was strange to be loyal to something.',
      'Day 3: wore a jacket not a hoodie. Loophole closed by the court. I respect it.',
      'Day 7: returned to the original hoodie but it has been renamed in my heart.',
    ],
  },
  {
    id: 's_scissors_respect',
    category: 'property',
    text: 'Must buy the plaintiff new scissors and tie a ribbon on them in front of a witness.',
    servings: 1,
    checkin: ['Scissors bought. Ribbon tied. Witness was a small child who did not care. I cared.'],
  },
  {
    id: 's_remote_search',
    category: 'property',
    text: 'Must find the remote or buy a replacement with a bow on it and apologize to the couch on camera.',
    servings: 2,
    checkin: [
      'Searched the couch dimension. Found 4 pens and a grape. No remote.',
      'Bought a remote with a bow. Apologized to the couch. The couch forgave me. The plaintiff has not.',
    ],
  },
  {
    id: 's_like_everything',
    category: 'digital',
    text: 'Must like every post the plaintiff makes for a week, with no commentary, at irregular intervals.',
    servings: 3,
    checkin: [
      'Liked a photo of a sandwich at 7am. The plaintiff noticed. The plaintiff posted again.',
      'Day 4: liked a story about a bird. I do not care about the bird. The bird has my support.',
      'Day 7: liked a post that was a screenshot of this app. I have become the joke.',
    ],
  },
  {
    id: 's_voice_note_limit',
    category: 'digital',
    text: 'All voice notes must be under 20 seconds. If longer, must delete and speak to a human instead.',
    servings: 2,
    checkin: [
      'Recorded 40 seconds. Deleted it. Called instead. We talked for an hour. I am changing.',
      'Sent a 17-second note. It contained no information. It was the best thing I have ever sent.',
    ],
  },
  {
    id: 's_group_photo_restitution',
    category: 'digital',
    text: 'Must restore the group photo to an approved image and let the plaintiff choose the next three.',
    servings: 1,
    checkin: ['Photo restored. Plaintiff chose a photo of a duck. The duck stays. The duck earns it.'],
  },
  {
    id: 's_retell_worse',
    category: 'social',
    text: 'Must retell one of the plaintiff’s stories at the next hang, but worse, on purpose, and name the plaintiff as the original author.',
    servings: 1,
    checkin: [
      'Told the story like a Wikipedia article. Nobody laughed. The plaintiff got the credit. Perfect.',
    ],
  },
  {
    id: 's_listen_more',
    category: 'social',
    text: 'For one hang, must wait three full seconds before speaking and not skip anything in the queue.',
    servings: 2,
    checkin: [
      'Counted three seconds every time. Someone asked if I was okay. I was counting.',
      'Did not skip a single song. Even the long one. Even the weird one. I am at peace.',
    ],
  },
  {
    id: 's_plus_one_consent',
    category: 'social',
    text: 'Any future plus-one must be announced 24 hours in advance with a one-line character reference.',
    servings: 1,
    checkin: [
      'Announced a plus-one with a character reference. It read: "means well, eats less than Jake". Approved.',
    ],
  },
  {
    id: 's_wake_duty',
    category: 'social',
    text: 'Must stay awake for one (1) full film chosen by the plaintiff and provide one (1) real reaction at the end.',
    servings: 1,
    checkin: [
      'Stayed awake. The film was 2h40. My reaction was "that was long". The plaintiff accepted it.',
    ],
  },
  {
    id: 's_dish_vigil',
    category: 'space',
    text: 'Must wash every dish they use immediately, while the food is still warm in their memory.',
    servings: 3,
    checkin: [
      'Washed a pan while it was still hot. Burned my finger a little. Justice is warm.',
      'Day 3: someone left a dish for me. I washed it anyway. The court would say I overachieved.',
      'Day 7: my hands are dry but my sink is a cathedral.',
    ],
  },
  {
    id: 's_fridge_treaty',
    category: 'space',
    text: 'Must not touch the fridge organization for two weeks and apologize to one (1) yogurt.',
    servings: 2,
    checkin: [
      'Apologized to the yogurt out loud. The yogurt said nothing. The yogurt is the bigger person.',
      'Two weeks of fridge anarchy. I did not touch a single shelf. I have grown.',
    ],
  },
  {
    id: 's_return_stuff',
    category: 'space',
    text: 'Must find and return every item they "put somewhere safe", or replace it with something nicer and a note.',
    servings: 2,
    checkin: [
      'Found the bag. The bag had a second bag inside it. I am a monster. Returned both.',
      'Could not find the mug. Bought a better mug. The note said "this one has a handle and a future".',
    ],
  },
  {
    id: 's_no_bed_food',
    category: 'space',
    text: 'Must eat all food standing in the kitchen for three days and describe the crumbs as "not mine" never again.',
    servings: 2,
    checkin: [
      'Ate toast standing up like a horse in a kitchen. It was undignified. The bed is clean.',
      'Day 3: sat on the floor of the kitchen. Considered the crumbs of my life. Moved on.',
    ],
  },
];

export const sentenceByCategory = (cat: Category) => sentences.filter((s) => s.category === cat);

export const pickSentence = (cat: Category, seed: number, crimeId?: string): Sentence => {
  const hints = crimeId ? crimeSentenceHints[crimeId] : undefined;
  if (hints && hints.length > 0) {
    const id = hints[Math.abs(seed) % hints.length];
    const hit = sentenceById(id);
    if (hit) return hit;
  }
  const pool = sentenceByCategory(cat);
  return pool[Math.abs(seed) % pool.length];
};

export const sentenceById = (id: string) => sentences.find((s) => s.id === id);

export const pleas: Record<VoiceId, string[]> = {
  ferret: [
    'The plate was in the middle. The middle is a commons. I don’t make the rules — I simply live by the ones that favor me.',
    'I would like to remind the court that "fries" is plural and plural things belong to everyone. I have a diagram.',
    'I plead not guilty, and also I would like the court to know the plaintiff was talking and I was hungry and these are two separate facts.',
  ],
  warden: [
    'It is not your charger. It is the charger. The charger belongs to whoever is using it, which is me, which is why it is mine.',
    'I have been holding this cable in trust. Trust is not a crime. Losing it would have been a crime. I did not lose it.',
    'I plead not guilty, and I would like to note the plaintiff has never once said "please" to the cable.',
  ],
  late: [
    'I said "on my way" and I meant it spiritually. My body was still in the shower but my intentions had left the building.',
    'Time is a construct and I am a free person inside it. I plead not guilty and also I am almost there.',
    'I was five minutes away the whole time. The five minutes were just longer where I was standing. That is science.',
  ],
  neat: [
    'The pan has a purpose and the purpose is not cinema. I plead guilty to caring and not guilty to the charge.',
    'I moved the mug two inches because it was wrong there. I would do it again. I would move it three inches next time.',
    'I am not sorry. I am organized. There is a difference and the difference is a clean counter.',
  ],
  sleeper: [
    'I saw the message. I was unconscious, but I saw it. The subconscious is a valid inbox.',
    'I plead not guilty and I would like the court to note I have been asleep for most of this and it has been the best month of my life.',
    'I did not leave you on read. I left you on slept. There is a difference and the difference is a nap.',
  ],
  snorer: [
    'I thought it was communal. Everything near me is communal. That is how physics works in a living room.',
    'I plead guilty to eating and not guilty to the idea that it was yours. It was on a table. Tables are public.',
    'I fell asleep during the film because the film was quiet and I was tired and these are not crimes in a free country.',
  ],
  storyteller: [
    'I did not steal your story. I improved the delivery. You are welcome. The room was dying and I saved it.',
    'I plead not guilty to theft and guilty to being the best version of this tale. Someone had to do it.',
    'You told it and it was fine. I told it and it was a moment. The moment had your name on it, sort of.',
  ],
  aux: [
    'The aux is not a democracy. You said "put anything on" and I put something on. That is contract law.',
    'I skipped two songs because two songs were crimes. I protected the room. The room didn’t say thank you.',
    'I plead not guilty and I would like the court to know the playlist has a narrative arc and your request did not fit it.',
  ],
  archivist: [
    'I have the date. I always have the date. The date is 2019 and I have a spreadsheet and the spreadsheet has colors.',
    'I plead not guilty to "holding a grudge" and guilty to "keeping records", which is a civic duty.',
    'You said "that was ages ago" and I produced a timeline. The timeline has a header. The header is your name.',
  ],
  bites: [
    'That was two bites. Maximum. I have a small mouth and big ambitions and I am sorry about neither.',
    'I plead not guilty to "half" and guilty to "a bite that was optimistic". Optimism is not a crime.',
    'The food was in the danger zone. I rescued it. A rescue can involve eating. That is just the logistics.',
  ],
  judge: [
    'The court has heard enough. The court has heard too much. The court will decide.',
  ],
};

export const juryComments: Record<VoiceId, { guilty: string[]; innocent: string[]; abstain: string[] }> = {
  ferret: {
    guilty: ['She’s done this before. I have a file.', 'Guilty. And I want the fries returned in coin form.'],
    innocent: ['The plate was a commons. I will not be taking questions.'],
    abstain: ['I abstain on the grounds that I also wanted fries.'],
  },
  warden: {
    guilty: ['Guilty. And the cable should be returned with a note to the cable.'],
    innocent: ['The evidence is a photo of an outlet. That is not evidence. That is a hole.'],
    abstain: ['I have a conflict of interest. I own a cable. I own all the cables.'],
  },
  late: {
    guilty: ['I was late to this vote and I still know they did it.'],
    innocent: ['I don’t think they did it. Also sorry I’m late, the light was crazy.'],
    abstain: ['I need five minutes. I’ll be right there. (she was not right there)'],
  },
  neat: {
    guilty: ['This is a mess and I mean that organizationally and morally.'],
    innocent: ['The story has a clean shape and the shape does not include guilt.'],
    abstain: ['I abstain until the counter is clean.'],
  },
  sleeper: {
    guilty: ['I woke up for this and it is guilty. Back to bed.'],
    innocent: ['I was asleep for the crime so it didn’t happen. That’s just how time works.'],
    abstain: ['Zzz. (the vote has been recorded as "maybe")'],
  },
  snorer: {
    guilty: ['They did it. I would know. I do this kind of thing professionally.'],
    innocent: ['Innocent. I have eaten things that were not mine and this is not that.'],
    abstain: ['I vote snacks.'],
  },
  storyteller: {
    guilty: ['Oh they did it. And honestly? Good story. Guilty.'],
    innocent: ['Not guilty. This story has a twist and the twist is mercy.'],
    abstain: ['I need to hear it retold by me before I decide.'],
  },
  aux: {
    guilty: ['Guilty. The vibe is guilty. The playlist says guilty.'],
    innocent: ['The track listing is innocent and I trust the track listing.'],
    abstain: ['I’ll vote after this song. (the song is 7 minutes)'],
  },
  archivist: {
    guilty: ['Guilty. I have the receipts from a similar incident in 2019.'],
    innocent: ['I checked the archive. There is no prior. The record is clean. Boring, but clean.'],
    abstain: ['I abstain pending a date check. The date check takes a while.'],
  },
  bites: {
    guilty: ['Guilty. Two bites of justice. Maximum.'],
    innocent: ['Not guilty. I’ve looked at the evidence and I also want some.'],
    abstain: ['I abstain but I did take a bite of the evidence.'],
  },
  judge: {
    guilty: ['The jury is unanimous and the court is bored.'],
    innocent: ['A rare mercy. The court is mildly surprised.'],
    abstain: ['The jury has wandered off. Again.'],
  },
};

export const verdictCopy: Record<Verdict, { label: string; sub: string; sound: 'fanfare' | 'wahwah' | 'sting' | 'cheer' }> = {
  guilty: {
    label: 'GUILTY',
    sub: 'The court finds beyond a reasonable snack.',
    sound: 'fanfare',
  },
  not_guilty: {
    label: 'NOT GUILTY',
    sub: 'The court is as surprised as you are.',
    sound: 'wahwah',
  },
  guilty_with_excuses: {
    label: 'GUILTY, OBVIOUSLY',
    sub: 'With excuses. The excuses were bad. The crime was good.',
    sound: 'cheer',
  },
  mistrial: {
    label: 'MISTRIAL',
    sub: 'The jury got distracted. We start again in spirit.',
    sound: 'sting',
  },
};

export const appealOutcomes = [
  {
    id: 'worse',
    text: 'THE APPEAL COURT IS FEELING CATTY. The sentence has been doubled and the court has added a public apology to a household object.',
    kind: 'worse' as const,
  },
  {
    id: 'same',
    text: 'The appeal is denied with a lecture about responsibility that you must listen to in full.',
    kind: 'same' as const,
  },
  {
    id: 'mercy',
    text: 'A rare mercy. The appeal court is in a good mood because someone brought snacks. Sentence reduced to a single humiliating errand.',
    kind: 'mercy' as const,
  },
  {
    id: 'public',
    text: 'The appeal is denied and the court has ordered a dramatic reading of the original crime at the next hang.',
    kind: 'worse' as const,
  },
];

export const pardonLines = [
  'Dismissed with kindness. The court is not crying, it is allergic to justice.',
  'Case closed by a pardon. Both parties have agreed to blame the weather.',
  'Pardoned. The gavel is disappointed. The gavel will recover.',
  'The plaintiff has chosen mercy. The plaintiff will regret it briefly and then feel excellent.',
];
