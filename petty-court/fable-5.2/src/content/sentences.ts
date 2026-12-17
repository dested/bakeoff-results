import type { SentencePreset } from './types';

/**
 * Every sentence is written by the court, never the plaintiff.
 * House rules: small, silly, free, doable in a couple of minutes, survivable in public,
 * and secretly nice. No food or drink dares. Nobody gets humiliated.
 */
export const SENTENCES: SentencePreset[] = [
  // ------------------------- FOOD -------------------------
  {
    id: 'food-documentary',
    cats: ['food'],
    title: 'Nature Documentary',
    text: "{D} must narrate the first two minutes of {P}'s next meal in the hushed voice of a nature documentary.",
    proof: [
      `Done. "And here, the lone diner approaches the noodle." Two minutes. I asked for a third.`,
      'Narrated it in a whisper. I got emotional about a crust.',
      `Served. I said "observe" so many times it stopped being a word.`,
    ],
  },
  {
    id: 'food-tribute',
    cats: ['food'],
    title: 'The Golden Tribute',
    text: '{D} must offer {P} the single best thing on their own next plate, presented on a napkin with a small bow.',
    proof: [
      'Tribute paid. It was the long golden one. I bowed. A stranger clapped.',
      "Presented on a napkin, with a bow. Giving up the best one hurt in a way I can't describe.",
    ],
  },
  {
    id: 'food-plate-guard',
    cats: ['food'],
    title: 'Plate Security',
    text: `{D} must act as bodyguard to {P}'s plate for two minutes, declaring "the plate is secure" whenever anyone reaches for anything.`,
    proof: [
      'The plate was secure. I said so fourteen times in two minutes. I was asked to stop.',
      'Guarded the plate. Nobody got near it. Including, at one point, its owner.',
    ],
  },
  {
    id: 'food-eulogy',
    cats: ['food'],
    title: 'Eulogy for a Snack',
    text: `{D} must stand and deliver a 30-second eulogy to {P} for what was eaten, beginning "It was taken too soon."`,
    proof: [
      `Eulogy delivered. "It was taken too soon. By me." There was a silence.`,
      `Done. I stood. I spoke. I called it "a brave little snack". Somebody sniffed.`,
    ],
  },

  // ------------------------- LATE -------------------------
  {
    id: 'late-early',
    cats: ['late'],
    title: 'Ten Minutes Early',
    text: `{D} must arrive 10 minutes early to the next plan and text {P} "I'm here" once a minute until the plan begins.`,
    proof: [
      `I was ten minutes early. I sent "I'm here" ten times. It was cold. I have learned.`,
      'Arrived early. Nobody warns you how boring it is. Ten texts sent.',
      `Done. "I'm here." "Still here." "Here." I see now what I put people through.`,
    ],
  },
  {
    id: 'late-updates',
    cats: ['late'],
    title: 'Live Travel Updates',
    text: '{D} must send {P} live updates on the way to the next plan, starting with photographic proof of shoes on feet.',
    proof: [
      `Sent the shoe photo. Then "door." Then "street." Then "bus." Nineteen updates in total.`,
      'Live updates delivered. I narrated a traffic light. It was a long one.',
    ],
  },
  {
    id: 'late-crier',
    cats: ['late'],
    title: 'Town Crier',
    text: `{D} must announce their arrival at the next plan to {P} like a town crier: the exact time, then "and all is well."`,
    proof: [
      `Announced it. "It is 6:58 and all is well." In a cafe. People looked up.`,
      `Town crier duty done. I did not have a bell. I said "ding".`,
    ],
  },
  {
    id: 'late-clock',
    cats: ['late'],
    title: 'Apology to the Clock',
    text: '{D} must apologise out loud to the nearest clock for at least 20 seconds, with {P} as witness.',
    proof: [
      "Apologised to the clock on the oven. It's seven minutes fast, so honestly we're even.",
      'Done. I told a wall clock I would do better. It just kept ticking. Cold.',
    ],
  },

  // ----------------------- BORROWED -----------------------
  {
    id: 'borrowed-letter',
    cats: ['borrowed'],
    title: 'Letter From the Hostage',
    text: `{D} must return it to {P} with a handwritten apology from the item's point of view, beginning "I have seen things."`,
    proof: [
      `Returned, with the letter. It begins "I have seen things. Mostly the inside of a drawer."`,
      'Handed back. The letter runs to two pages. It turns out it had a lot to say.',
      `Done. I signed the note "yours, at last". Writing it got to me a bit.`,
    ],
  },
  {
    id: 'borrowed-ceremony',
    cats: ['borrowed'],
    title: 'Handover Ceremony',
    text: '{D} must return it to {P} in a formal handover ceremony: both hands, a short speech, and a hummed anthem.',
    proof: [
      "Ceremony held. I hummed an anthem. I don't know whose. It went on a bit.",
      'Returned with both hands and a speech. I thanked it for its service.',
    ],
  },
  {
    id: 'borrowed-inventory',
    cats: ['borrowed'],
    title: 'Full Disclosure',
    text: '{D} must send {P} a complete written inventory of everything else belonging to {P} that is currently in their home.',
    proof: [
      "Inventory sent. It was longer than expected. There is a spoon I can't explain.",
      'Listed everything. Eleven items. I am as surprised as anyone.',
    ],
  },
  {
    id: 'borrowed-library',
    cats: ['borrowed'],
    title: 'Library Rules',
    text: '{D} must make {P} a handwritten library card with a due date on it, and sign it in front of a witness.',
    proof: [
      `Library card made. I drew a little stamp on it. The due date says "immediately".`,
      'Card issued and signed in front of a witness. I have also fined myself, in spirit.',
    ],
  },

  // ------------------------ TEXTING ------------------------
  {
    id: 'texting-letter',
    cats: ['texting'],
    title: 'Yours Faithfully',
    text: `{D}'s next three messages to {P} must be written as formal letters, from "Dear Sir or Madam" to "Yours faithfully."`,
    proof: [
      `Sent. "Dear Sir or Madam, I write regarding tonight. Yes. Yours faithfully." Three of those.`,
      `Done. Signing off "warmest regards" under a message that said "lol" took something from me.`,
    ],
  },
  {
    id: 'texting-prompt',
    cats: ['texting'],
    title: 'Prompt Reply Order',
    text: "{D} must answer {P}'s next message within 60 seconds, in full sentences, with one sincere compliment.",
    proof: [
      `Replied in 41 seconds. Full sentences. I called the message "well structured".`,
      `Done. Under a minute. I wrote "great question" and I meant it.`,
    ],
  },
  {
    id: 'texting-minutes',
    cats: ['texting'],
    title: 'Minutes of the Chat',
    text: '{D} must send {P} formal minutes of their most recent conversation, with bullet points and one action item.',
    proof: [
      `Minutes sent. Three bullet points. Action item one: "reply to my friends."`,
      'Minutes delivered. They had headings. I have never felt so organised.',
    ],
  },
  {
    id: 'texting-ode',
    cats: ['texting'],
    title: 'Ode of Apology',
    text: '{D} must compose a four-line poem of apology and send it to {P}. It must rhyme. The court will check.',
    proof: [
      `Poem sent. I rhymed "seen" with "mean" and "been". Honestly, it's not bad.`,
      `Done. Four lines. It rhymes. One of the rhymes is "sorry" with "sorry".`,
    ],
  },

  // ------------------------ SPOILERS ------------------------
  {
    id: 'spoilers-fake',
    cats: ['spoilers'],
    title: 'Three Fake Endings',
    text: '{D} must tell {P} three completely invented spoilers with total sincerity. At least one must involve a submarine.',
    proof: [
      'Delivered three fake endings. They believed the submarine. Nobody believed the wedding.',
      'Done. I said the dog was the narrator all along. I held eye contact.',
    ],
  },
  {
    id: 'spoilers-silent',
    cats: ['spoilers'],
    title: 'Silent Screening',
    text: '{D} must watch the opening scene of the next episode with {P} in total silence, communicating only by thumbs and gasping.',
    proof: [
      'Watched in silence. I gasped twice. Both gasps were permitted.',
      `Not one word. One thumbs up. I have never wanted to say "called it" so badly.`,
    ],
  },
  {
    id: 'spoilers-recap',
    cats: ['spoilers'],
    title: 'Previously, On Me',
    text: `{D} must give {P} a dramatic 30-second "previously on..." recap of their own day, with no spoilers for how it ends.`,
    proof: [
      `Recap delivered. "Previously: a bus was missed." I did the voice.`,
      'Done. I ended on a cliffhanger about lunch. No spoilers.',
    ],
  },
  {
    id: 'spoilers-alert',
    cats: ['spoilers'],
    title: 'Spoiler Alert',
    text: `For two minutes, {D} must begin every sentence to {P} with "Spoiler alert:" — including "hello".`,
    proof: [
      `"Spoiler alert: hi." "Spoiler alert: I'm getting some water." Two full minutes.`,
      `Done. "Spoiler alert: I'm sorry." That one I meant.`,
    ],
  },

  // ------------------------- HOME -------------------------
  {
    id: 'home-museum',
    cats: ['home'],
    title: 'Museum Guide',
    text: `{D} must give {P} a 60-second guided museum tour of the scene of the crime, including the words "and on your left."`,
    proof: [
      `Tour given. "And on your left, the scene, largely as I left it." I mentioned a gift shop.`,
      'Done. I pointed with a flat hand, like a professional. Nobody tipped.',
    ],
  },
  {
    id: 'home-reopening',
    cats: ['home'],
    title: 'Grand Reopening',
    text: '{D} must put it right, then hold a grand reopening for {P}, with a short speech and the cutting of an imaginary ribbon.',
    proof: [
      `Put right. Ribbon cut. I said "I declare this open." Light applause.`,
      'Fixed it and held the ceremony. The imaginary scissors were enormous.',
    ],
  },
  {
    id: 'home-butler',
    cats: ['home'],
    title: 'Two-Minute Butler',
    text: `{D} must serve as {P}'s butler for two minutes, asking "will that be all?" after every task.`,
    proof: [
      `Butlered for two minutes. Fetched a cushion and a glass of water. "Will that be all?" It was not.`,
      "Done. I left the room backwards, bowing. I'd do it again.",
    ],
  },
  {
    id: 'home-oath',
    cats: ['home'],
    title: 'Oath on the Kettle',
    text: '{D} must place one hand on the kettle, or the nearest appliance, and swear to {P} never to do it again.',
    proof: [
      'Sworn on the kettle. It was still warm. It felt binding.',
      'Hand on the toaster, oath taken. The toaster has witnessed worse.',
    ],
  },

  // ------------------------- VIBES -------------------------
  {
    id: 'vibes-radio',
    cats: ['vibes'],
    title: 'By Request Only',
    text: "{D} must introduce the next three songs of {P}'s choosing like a radio host who truly loves each song.",
    proof: [
      `Introduced all three. "That was a classic, and so is this." I may have found my calling.`,
      `Done. I said "smooth sounds for a smooth evening" about a song I cannot stand.`,
    ],
  },
  {
    id: 'vibes-carriage',
    cats: ['vibes'],
    title: 'Your Carriage Awaits',
    text: `{D} must open the next door for {P} and say "your carriage awaits" — even if it is a bus.`,
    proof: [
      'Opened the door. Said the line. It was a bus. The driver nodded.',
      `"Your carriage awaits." It was the door to a shop. It still counts.`,
    ],
  },
  {
    id: 'vibes-hype',
    cats: ['vibes'],
    title: 'Personal Hype Crew',
    text: "{D} must be {P}'s personal hype crew for two minutes, announcing {P}'s every move as a triumph.",
    proof: [
      `Hyped for two minutes. "THEY HAVE PICKED UP THE REMOTE." I lost my voice a little.`,
      'Done. I announced a sip of water like a title fight.',
    ],
  },
  {
    id: 'vibes-poetry',
    cats: ['vibes'],
    title: 'The Correct Words',
    text: "{D} must read aloud the real lyrics of a song of {P}'s choosing, as solemn poetry, one hand on heart.",
    proof: [
      `Read the lyrics as poetry. Hand on heart. The chorus is just "yeah" nine times.`,
      `Done. I paused meaningfully after every "baby".`,
    ],
  },

  // ------------------------ PROMISES ------------------------
  {
    id: 'promises-calendar',
    cats: ['promises'],
    title: 'In the Calendar',
    text: `{D} must name an actual day, time and place to see {P}, right now, and say "it's in the calendar" out loud.`,
    proof: [
      `Named a day, a time and a place. Said "it's in the calendar." It really is in the calendar.`,
      'Done. Thursday, 7pm, the usual place. I have set two reminders and told a witness.',
    ],
  },
  {
    id: 'promises-contract',
    cats: ['promises'],
    title: 'Signed and Witnessed',
    text: '{D} must write {P} a one-line contract on any scrap of paper, sign it, and have it witnessed by a third party or a houseplant.',
    proof: [
      'Contract signed. Witnessed by a fern. The fern has been told its duties.',
      'Written, signed and witnessed. The witness was my neighbour. She has questions.',
    ],
  },
  {
    id: 'promises-forecast',
    cats: ['promises'],
    title: 'Reliability Forecast',
    text: "{D} must present {P} with a weather forecaster's report on their own reliability for the week ahead.",
    proof: [
      `Forecast given. "Mostly reliable, with a chance of naps on Thursday." I did the hands.`,
      `Done. I predicted "scattered punctuality". It felt honest.`,
    ],
  },
  {
    id: 'promises-pinky',
    cats: ['promises'],
    title: 'Pinky Oath',
    text: `{D} must swear a pinky promise to {P}, reciting in full: "I will do the thing I said, when I said, so help me."`,
    proof: [
      `Pinky sworn. Full recital. I added "so help me" twice, to be safe.`,
      'Done. It is legally a pinky promise now. I looked it up. I did not look it up.',
    ],
  },

  // ----------------------- FITS ANYTHING -----------------------
  {
    id: 'any-breaking-news',
    cats: [],
    title: 'Breaking News',
    text: '{D} must apologise to {P} in the voice of a newsreader announcing breaking news.',
    proof: [
      `"Breaking: local friend admits fault." I shuffled some papers and everything.`,
      `Apology broadcast. I finished with "back to you in the studio."`,
    ],
  },
  {
    id: 'any-compliments',
    cats: [],
    title: 'Compliment Tax',
    text: '{D} must pay {P} three sincere compliments. None may be sarcastic. The court will know.',
    proof: [
      'Three compliments paid. All sincere. The third one got a bit emotional.',
      `Paid in full. I said "you're a good listener" and was made to repeat it.`,
    ],
  },
  {
    id: 'any-sketch',
    cats: [],
    title: 'Courtroom Sketch',
    text: '{D} must draw a courtroom sketch of their own crime in under a minute and present it to {P}, signed.',
    proof: [
      'Sketch presented. I am a stick figure in it. The stick figure looks sorry.',
      `Signed and delivered. It is mostly arrows. One is labelled "me (wrong)".`,
    ],
  },
  {
    id: 'any-ovation',
    cats: [],
    title: 'Standing Ovation',
    text: "{D} must greet {P}'s next entrance into a room with a 20-second standing ovation. No explanation may be offered.",
    proof: [
      'Ovation delivered as they walked in. They looked behind them. Twice.',
      "Stood. Clapped. Twenty seconds is much longer than you'd think.",
    ],
  },
  {
    id: 'any-herald',
    cats: [],
    title: 'Royal Herald',
    text: "{D} must announce {P}'s next entrance into a room, loudly, with at least three made-up titles.",
    proof: [
      `"Presenting: Keeper of the Remote, Defender of the Last Biscuit." I was made to do it again.`,
      'Announced. I gave them four titles. They have asked to keep two.',
    ],
  },
  {
    id: 'any-bedtime',
    cats: [],
    title: 'Bedtime Story',
    text: `{D} must retell the crime to {P} as a bedtime story, beginning "Once upon a time" and ending with a moral.`,
    proof: [
      `Story told. The moral was "and that is why we ask first." I did voices.`,
      `"Once upon a time, I was wrong. The end." They asked for it again.`,
    ],
  },
  {
    id: 'any-song',
    cats: [],
    title: 'Sorry, in Song',
    text: '{D} must sing an apology to {P} to the tune of a birthday song. All four lines.',
    proof: [
      `Sung. All four lines. I went for the high note on "sorry".`,
      `Done. "Happy sorry to you." It doesn't scan. I committed anyway.`,
    ],
  },
  {
    id: 'any-six-words',
    cats: [],
    title: 'The Six Words',
    text: `{D} must send {P} exactly six words: "You were right. I was wrong." Nothing after it. No "but".`,
    proof: [
      `Sent. Six words. No "but". Typing it felt like lifting a piano.`,
      `Message delivered. I typed "but" four times and deleted it four times.`,
    ],
  },
];

/** Add-ons when an appeal backfires. Lower-case start; each reads after "PLUS: ". */
export const BACKFIRE: string[] = [
  `must address {P} as "Your Excellency" in the next three messages.`,
  'must bow to {P} at the next hello and again at the next goodbye.',
  `must sign the next message to {P} "yours, the convicted".`,
  `must say "no further questions" on leaving each of the next three rooms.`,
  'must thank Judge Crumb by name, out loud, facing a window.',
  "must carry one item of {P}'s choosing for one hundred steps, counted aloud.",
  `must write "I will not waste the court's time" five times and send {P} the photo.`,
  `must open the next message to {P} with "good morning, you were right", whatever the hour.`,
  "must hum a stately fanfare at {P}'s next entrance into any room.",
  'must apologise to Bailiff Mo for the extra walk. He will hear it eventually.',
];

/** Proof-of-service notes the PLAYER can tap to submit. */
export const YOU_PROOF: string[] = [
  'Done. There were witnesses. They are changed.',
  'Sentence served. Please note that I did the voice.',
  'It is done. I will not be taking questions.',
  'Served in full. I have never been so sorry or so thorough.',
  'Done. A stranger saw. We nodded. They understood.',
  'Debt paid. Somebody tell the pigeon.',
  "Done. I'd do the sentence again. Not the crime. Just the sentence.",
  'Served. There is footage. Nobody is getting the footage.',
];
