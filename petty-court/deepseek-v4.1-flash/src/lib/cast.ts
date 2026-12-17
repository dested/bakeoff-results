import type {
  CrimeTemplate,
  Friend,
  FriendId,
  GrudgeLink,
  IconName,
  IncomingTemplate,
  PersonId,
} from './types';

export const FRIEND_IDS: FriendId[] = [
  'maya',
  'marcus',
  'priya',
  'theo',
  'jonah',
  'sofia',
  'danny',
  'bea',
];

export const FRIENDS: Record<FriendId, Friend> = {
  maya: {
    id: 'maya',
    name: 'Maya Chen',
    shortName: 'Maya',
    role: 'The Timekeeper',
    bg: '#F5C84B',
    bio: 'Keeps a shared calendar, a private calendar, and a third calendar for the disappointment. Has never been late in her life and considers "ish" a personal insult.',
    quote: "I have a spreadsheet. You're in it.",
    alias: 'The Human Calendar',
    courtSays:
      'Maya has never committed a crime of passion. She has committed several crimes of preparation. The court notes that she arrived five minutes early to her own trial and appeared mildly disappointed in everyone else. Her beef with Priya is now entering its second fiscal quarter.',
    harshness: 0.1,
    categoryBias: { time: 0.18, social: 0.06, chores: 0.06, food: -0.02 },
    crimeBias: { brunch: 0.16, cancel: 0.14, replyall: 0.08, blanket: 0.05 },
    grudges: [
      {
        withId: 'priya',
        text: "Said 'we'll see' about brunch. In April. It is still April's fault.",
        status: 'Open · fiscal quarter two',
      },
    ],
    initialGrudge: { heat: 18, note: 'You were four minutes late once. She noticed.' },
    records: [
      {
        id: 'maya-r1',
        charge: "Scheduled a 'quick catch-up' for two hours",
        icon: 'clock',
        category: 'time',
        verdict: 'guilty',
        sentence: 'Attended her own catch-up five minutes early and apologized for it.',
        served: true,
        date: 'Mar 14',
      },
      {
        id: 'maya-r2',
        charge: "Replied 'per my last email' in the group chat",
        icon: 'replyall',
        category: 'social',
        verdict: 'guilty',
        sentence: "Banned from the phrase 'as previously mentioned' for one week.",
        served: true,
        date: 'Feb 2',
      },
      {
        id: 'maya-r3',
        charge: 'Sent a calendar invite for a phone call',
        icon: 'folder',
        category: 'time',
        verdict: 'cleared',
        note: "The jury found the invite 'efficient, if chilling'.",
        date: 'Jan 19',
      },
    ],
    pleas: {
      guilty: [
        "I did it. I've already put it in the calendar.",
        'Guilty. I would like it noted that I was on time for this hearing.',
        "Fine. I did it, and frankly I'd do it again, schedule permitting.",
      ],
      not_guilty: [
        "I'd like to see a timestamp.",
        "Not guilty. My calendar says otherwise, and my calendar doesn't lie.",
        'I object to the charge, the tone, and the lack of an agenda.',
      ],
      no_contest: [
        "No contest. I don't dispute the facts; I dispute the lack of punctuality.",
        'No contest, without admitting that I was anything less than prepared.',
      ],
    },
    specialPleas: {
      brunch: {
        not_guilty: "I said 'we'll see'. That is a complete sentence with a clear timeline. Check your calendar.",
        no_contest: "No contest. I have already booked the next brunch, and yes, it is in your calendar.",
      },
      myway: {
        guilty: "I've been waiting for someone to file this. Guilty, and I'd like to submit a timeline.",
      },
      replyall: {
        no_contest: 'No contest. I have already drafted a follow-up email explaining the etiquette breach.',
      },
    },
    voteLines: {
      guilty: [
        "I checked the timeline. They're guilty.",
        'The evidence is on time and so am I. Guilty.',
        "I've put the verdict in the shared calendar. Guilty.",
        'I have a spreadsheet that says guilty, and my spreadsheets are never wrong.',
      ],
      not_guilty: [
        "The timeline doesn't add up. I would know.",
        "Not guilty. There's no receipt, no timestamp, no case.",
        "I came in wanting to convict, but I can't argue with the schedule.",
        'Insufficient evidence. I am as surprised as you are.',
      ],
    },
    specialVotes: {
      fry: {
        guilty: [
          'There is no excuse for taking a fry without a verbal contract.',
          'Four fries. No napkin. No remorse. Guilty.',
        ],
        not_guilty: ["The fries were not itemized. I can't convict on a handful."],
      },
      myway: {
        guilty: [
          'I have been waiting for this trial since April. Guilty.',
          "The 'on my way' text was sent from the shower. The shower is not the way. Guilty.",
        ],
        not_guilty: ["If she says she was on her way, I believe her. Not guilty. Please don't quote me."],
      },
      charger: {
        guilty: [
          "It's been since March. MARCH. Guilty, with a calendar.",
          'I have counted the days. There are too many. Guilty.',
        ],
        not_guilty: ['Seven months is a long loan, not a crime. Not guilty. (I hate this.)'],
      },
      ghost: {
        guilty: ["Three days, then 'sorry just saw this'. I have the read receipt. Guilty."],
        not_guilty: ["Not guilty. I've done it. I'm not proud. I'm also not sorry."],
      },
      brunch: {
        guilty: [
          'I asked on Thursday. It is Sunday. I am wearing a nice top. Guilty.',
          "The words 'we'll see' were used. I have the screenshots and a colour-coded calendar. Guilty.",
        ],
        not_guilty: ["Maybe she just needed more time to decide. Not guilty. (She had four days.)"],
      },
      hoodie: {
        guilty: [
          'Borrowed in October. It is now several months later. Guilty.',
          'I put a return date in the calendar. It passed. Guilty.',
        ],
      },
      cancel: {
        guilty: [
          'Booked at 7:00, cancelled at 7:02, mini-golf at 7:06. I rest my case. Guilty.',
          "The timeline is airtight. Unlike the 'migraine'. Guilty.",
        ],
      },
      replyall: {
        guilty: [
          "Five notifications for 'Who is this?' I felt my phone vibrate and my soul leave my body. Guilty.",
        ],
      },
      blanket: {
        guilty: ['I have a bedtime schedule and a blanket policy. Guilty.'],
      },
    },
    serviceNotes: [
      'Done. It was on my calendar. In pen.',
      "Completed twenty minutes early. You're welcome.",
      "Served. I've logged this in the shared folder.",
      'It is finished. I felt a strong urge to colour-code something.',
    ],
    bailiffLines: [
      "Bailiff Bea: 'The court is waiting, {name}. I know where you sleep. I bring snacks.'",
      "Bailiff Bea: '{name}, the judge is tapping her gavel. That is never a good sign.'",
      "Bailiff Bea: 'Tick tock, {name}. The docket does not clear itself.'",
    ],
  },
  marcus: {
    id: 'marcus',
    name: 'Marcus Bell',
    shortName: 'Marcus',
    role: 'The Borrower',
    bg: '#A5C8E8',
    bio: "Treats other people's belongings as public infrastructure. Has never returned anything on time, but has never lost anything either. Believes 'eventually' is a unit of time.",
    quote: "It's not stolen if I was going to return it eventually.",
    alias: 'The Borrower',
    courtSays:
      'Marcus does not steal. In his mind, he simply extends the loan indefinitely. The court has ordered him to return the charger so many times that the charger now has its own case file. He will give it back. Eventually. He always does. Usually.',
    harshness: 0.02,
    categoryBias: { stuff: -0.06, food: 0.08, time: 0.04, social: 0.02 },
    crimeBias: { fry: 0.08, lastbite: 0.06, charger: -0.04, hoodie: 0.02 },
    grudges: [
      {
        withId: 'theo',
        text: 'Borrowed his charger in March, returned it at 4%. Theo brought it up at a birthday dinner.',
        status: 'Simmering · two birthdays deep',
      },
    ],
    initialGrudge: { heat: 12, note: 'You still have his folding chair. He has not noticed. Yet.' },
    records: [
      {
        id: 'marcus-r1',
        charge: 'Returned a borrowed hoodie smelling faintly of kebab',
        icon: 'hoodie',
        category: 'stuff',
        verdict: 'guilty',
        sentence: "Washed it twice. Returned it with a kebab, 'for balance'.",
        served: true,
        date: 'Jan 28',
      },
      {
        id: 'marcus-r2',
        charge: "Filled his water bottle from Jonah's 'fancy' sparkling water",
        icon: 'carton',
        category: 'food',
        verdict: 'guilty',
        sentence: "Replaced the bottle and said 'it's just water' zero times.",
        served: true,
        date: 'Feb 11',
      },
      {
        id: 'marcus-r3',
        charge: "Kept a friend's folding chair for 'the summer'",
        icon: 'folder',
        category: 'stuff',
        verdict: 'guilty',
        sentence: 'Returned the chair. Eventually. After being asked nicely twice.',
        served: true,
        date: 'Dec 9',
      },
    ],
    pleas: {
      guilty: [
        "Yeah, alright. In my defence, it was right there.",
        "Guilty. I was gonna deal with it eventually. That's basically the same as now.",
        "Fine, it was me. You can't prove I wasn't about to fix it.",
      ],
      not_guilty: [
        "That's not mine. I mean— it's not not mine. But I was going to return it.",
        "Not guilty. Possession is nine-tenths of the law, and I'm very possessive.",
        "I resent the implication. I also haven't returned it yet, but I resent it.",
      ],
      no_contest: [
        "No contest. Can I keep it until Friday?",
        "No contest. I'll take the sentence, but I'm not giving a speech.",
      ],
    },
    specialPleas: {
      charger: {
        not_guilty: "It's not stolen if I was going to return it eventually. Which I was. Soon. Not guilty.",
        no_contest: "No contest. It's been in my kitchen so long it knows my Wi-Fi password.",
      },
      fry: {
        no_contest: 'No contest. They were sitting there. Asking for it.',
        not_guilty: "Those fries were abandoned. I was conducting a quality inspection. Not guilty.",
      },
      hoodie: {
        guilty: "Guilty-ish. It stopped being yours when it got comfortable at mine.",
      },
      aux: {
        not_guilty: "I didn't change the song, I improved the vibe. Not guilty.",
      },
      lastbite: {
        guilty: "Guilty. Somebody had to stop you from eating it. It was me. I stopped you. By eating it.",
      },
      leftovers: {
        not_guilty: "The sticker said 'DO NOT EAT'. It didn't say 'DO NOT DO A TASTE TEST'.",
      },
    },
    voteLines: {
      guilty: [
        "Yeah, that was them. I'd know. I've done it.",
        'Guilty. Respect the hustle, but guilty.',
        "Look, if they didn't want it taken, they shouldn't have left it near me either. Guilty.",
      ],
      not_guilty: [
        "Not guilty. I've done worse and gotten away with it, and I turned out fine.",
        "That's not enough evidence to take a charger. I mean a crime. A person.",
        'Free my guy. They were gonna return it eventually.',
      ],
    },
    specialVotes: {
      fry: {
        guilty: ["You don't take a man's fries. That's the one rule I follow. Guilty."],
        not_guilty: ['Not guilty. They were clearly left unattended. Finders keepers.'],
      },
      charger: {
        guilty: [
          'Guilty. But I want the record to show I would have returned it. Eventually.',
          'It has been since March. Even I think that is a long time. Guilty.',
        ],
        not_guilty: ['The charger is thriving. It has a home. Not guilty.'],
      },
      hoodie: {
        guilty: ['Guilty. But only because they got caught. Respect the hoodie, return the hoodie.'],
      },
      leftovers: {
        guilty: ['Guilty. Cold leftovers are a sacred trust.'],
      },
      ghost: {
        guilty: ["Guilty. If you don't want to reply, just say that. Don't lie about seeing it."],
      },
      aux: {
        not_guilty: ['Not guilty. It is the driver’s car. The passenger was lucky to get one song.'],
      },
    },
    serviceNotes: [
      "Fine. Done. You're welcome. Eventually works out.",
      "Alright, it's handled. Can I have it back now?",
      'Done. I was gonna do that anyway. Later. But still.',
      "Served. That's the last favour I'm doing this fiscal quarter.",
    ],
    bailiffLines: [
      "Bailiff Bea: 'The court is waiting, {name}. I know where you sleep. I bring snacks.'",
      "Bailiff Bea: '{name}, the judge is tapping her gavel. That is never a good sign.'",
      "Bailiff Bea: 'Tick tock, {name}. The docket does not clear itself.'",
    ],
  },
  priya: {
    id: 'priya',
    name: 'Priya Nair',
    shortName: 'Priya',
    role: 'The Chaos Agent',
    bg: '#F3A987',
    bio: "Replies 'on my way' from the shower, the bed, and once, a different city. Generous, hilarious, and physically incapable of confirming a plan with a yes or a no.",
    quote: 'I was on my way. Spiritually.',
    alias: 'The Chaos Agent',
    courtSays:
      "Priya's heart is in the right place. Her body is usually somewhere else. The court has lost count of how many times she has been 'literally five minutes away' while visibly still in pyjamas. She once brought snacks to her own trial, which the court found suspiciously generous and possibly a bribe.",
    harshness: -0.03,
    categoryBias: { food: 0.08, time: -0.14, social: 0.04, stuff: 0.0, chores: 0.0 },
    crimeBias: { myway: -0.12, cancel: -0.1, brunch: -0.06, leftovers: 0.12, dip: 0.08 },
    grudges: [
      {
        withId: 'jonah',
        text: "Ate her labeled leftovers, then labeled the empty container 'DELICIOUS'.",
        status: 'Open · snack-related',
      },
    ],
    initialGrudge: { heat: 8, note: 'You left her on read during a crisis. It was a very funny video.' },
    records: [
      {
        id: 'priya-r1',
        charge: "Said 'on my way' from the shower",
        icon: 'shower',
        category: 'time',
        verdict: 'guilty',
        sentence: 'Live location + shower status updates before every ETA for 72 hours.',
        served: true,
        date: 'Mar 30',
      },
      {
        id: 'priya-r2',
        charge: "Replied 'omw' to a dinner that had already ended",
        icon: 'brunch',
        category: 'time',
        verdict: 'guilty',
        sentence: 'Brought dessert to the next three dinners. No shop-bought.',
        served: true,
        date: 'Feb 18',
      },
      {
        id: 'priya-r3',
        charge: 'Double-dipped after being told it was a shared dip',
        icon: 'dip',
        category: 'food',
        verdict: 'cleared',
        note: 'The jury could not determine which chip was the second dip.',
        date: 'Jan 23',
      },
    ],
    pleas: {
      guilty: [
        'Okay, yes, but in my defence, time is a social construct and I was in the shower.',
        'Guilty! Sorry! I meant to do better and then I got distracted by a dog.',
        "Yes, I did it. I'd like to dedicate this guilty plea to my phone charger, which was across the room.",
      ],
      not_guilty: [
        'I was literally on my way. The shower part is a detail.',
        'Not guilty. My intentions were pure. My execution was... also pure, just late.',
      ],
      no_contest: [
        "No contest, but I need everyone to know I looked amazing when I arrived.",
        "No contest, Your Honour. I'm basically guilty of being iconic.",
      ],
    },
    specialPleas: {
      myway: {
        not_guilty: "I was literally on my way. The shower part is a detail. Time is a construct. Not guilty.",
        no_contest: "No contest, but I need everyone to know I looked amazing when I arrived.",
      },
      leftovers: {
        guilty: 'Guilty. Wait, which leftovers? The ones with my name on them? Those were mine. I ate them. Sorry.',
      },
      cancel: {
        not_guilty: "I did have a migraine. The mini-golf was a medical necessity. Fresh air. Not guilty.",
      },
      brunch: {
        not_guilty: "I said 'we'll see'. That's not a no. That's a maybe with mystery.",
      },
      ghost: {
        no_contest: "No contest. I saw the message. I drafted a reply in my head. It was hilarious.",
      },
      dip: {
        not_guilty: 'Double-dipping is just sharing with extra steps. Not guilty.',
      },
    },
    voteLines: {
      guilty: [
        "Guilty! I said what I said and I'll say it again at brunch.",
        'Oh, they did that. I saw them do that. Guilty, unfortunately for them.',
        'Guilty. The vibes were off from the start.',
      ],
      not_guilty: [
        "Not guilty. I've done the same thing and I'm basically a good person.",
        "My gut says innocent. My gut also says have another snack, but it's been right before.",
        'Not guilty. They were probably on their way.',
      ],
    },
    specialVotes: {
      fry: {
        guilty: [
          "A fry thief is a fry thief. I don't make the rules. (I do.)",
          'Guilty. You never take the last fry, and you definitely never take four.',
        ],
        not_guilty: ['Not guilty. Fries are a communal resource. I said what I said.'],
      },
      myway: {
        guilty: [
          "Guilty. I've used that excuse, and even I think she was in the shower too long.",
          'The water was running. I could hear it through the text. Guilty.',
        ],
        not_guilty: ["Not guilty. She was on her way in her heart. Also, I've done worse."],
      },
      aux: {
        guilty: ['Skipping the best part of a song is a crime of passion. Guilty.'],
        not_guilty: ['Not guilty. They probably skipped to a better song. I trust their taste.'],
      },
      replyall: {
        guilty: ["Guilty, and I'd like to add that 'Who is this?' is a hilarious question to reply-all."],
      },
      ghost: {
        guilty: ['Guilty. A story is not a substitute for a reply. I should know. I do both.'],
      },
      hoodie: {
        guilty: ['Guilty. And it looked better on them anyway. Sorry.'],
      },
      cancel: {
        guilty: ["Guilty. If you're gonna lie, don't post it."],
        not_guilty: ['Not guilty. Mini-golf is basically physical therapy.'],
      },
      spoiler: {
        guilty: ["Guilty, but I'd like to know if they were right."],
      },
      carton: {
        guilty: ['Guilty. Glug glug is not a legal defence.'],
      },
    },
    serviceNotes: [
      'Done! Sorry! I meant to do it earlier, I was in the shower.',
      "Okay it's done! I did it in one go and only got distracted twice.",
      'Served! I brought a little snack for after. I ate it. Sorry.',
      "Done. I'd like to thank my alarm, which I ignored twice.",
    ],
    bailiffLines: [
      "Bailiff Bea: 'The court is waiting, {name}. I know where you sleep. I bring snacks.'",
      "Bailiff Bea: '{name}, the judge is tapping her gavel. That is never a good sign.'",
      "Bailiff Bea: 'Tick tock, {name}. The docket does not clear itself.'",
    ],
  },
  theo: {
    id: 'theo',
    name: 'Theo Okafor',
    shortName: 'Theo',
    role: 'The Group Chat Lawyer',
    bg: '#A7C89F',
    bio: "Has never sent a text under four paragraphs. Cites 'group chat precedent'. Once objected to his own birthday toast for being leading.",
    quote: 'For the record, I was typing for eleven minutes.',
    alias: 'The Group Chat Lawyer',
    courtSays:
      "Theo has never lost an argument, mostly because nobody has the time. He treats every conversation as a deposition and every dinner invite as a contract with implicit clauses. He is the only person who has ever objected to his own plea. The objection was sustained.",
    harshness: 0.06,
    categoryBias: { social: 0.1, stuff: 0.06, time: 0.04, food: 0.0, chores: 0.02 },
    crimeBias: { replyall: 0.1, spoiler: 0.12, voice: 0.08, aux: 0.12, dishes: 0.08, wifi: 0.06 },
    grudges: [
      {
        withId: 'marcus',
        text: "The charger thing. And the time Marcus replied 'TL;DR' to his birthday message.",
        status: 'Open · heavily documented',
      },
    ],
    initialGrudge: { heat: 22, note: "You said 'TL;DR' to his message in February. He has not forgotten." },
    records: [
      {
        id: 'theo-r1',
        charge: "Replied-all to a five-person thread with 'Who is this?'",
        icon: 'replyall',
        category: 'social',
        verdict: 'guilty',
        sentence: 'Draft every message twice. Read aloud once.',
        served: true,
        date: 'Mar 8',
      },
      {
        id: 'theo-r2',
        charge: 'Cross-examined a dinner invitation',
        icon: 'brunch',
        category: 'social',
        verdict: 'cleared',
        note: 'The invitation was vague on sides.',
        date: 'Feb 20',
      },
      {
        id: 'theo-r3',
        charge: 'Sent eleven consecutive messages instead of one',
        icon: 'voice',
        category: 'social',
        verdict: 'guilty',
        sentence: 'Use bullet points. Five maximum. We are begging.',
        served: true,
        date: 'Feb 3',
      },
    ],
    pleas: {
      guilty: [
        "I concede the act, while reserving the right to explain the context at length.",
        "Guilty. I'd like to submit a 900-word statement in mitigation, which I have drafted.",
        'The record will show that I did it. The record will also show why it was reasonable.',
      ],
      not_guilty: [
        'Objection. Leading question. Also, I was nowhere near it, and if I was, it was justified.',
        'Not guilty. The charge is vague, the timeline is speculative, and I have notes.',
        "I move to strike the complainant's entire testimony on the grounds that it makes me look bad.",
      ],
      no_contest: [
        "No contest, without prejudice, and I'd like the record to show I used a coaster.",
        "No contest. I'm not saying I did it; I'm saying I'd like to move on.",
      ],
    },
    specialPleas: {
      replyall: {
        no_contest: "No contest, without prejudice. I'd like the record to show I was just trying to identify the sender.",
        not_guilty: "Not guilty. 'Who is this?' was a reasonable inquiry. I have prepared a memo.",
      },
      spoiler: {
        not_guilty: "Not guilty. The statute of limitations on spoilers is 24 hours. I have the case law.",
      },
      aux: {
        not_guilty: 'Not guilty. As a passenger, I had a fiduciary duty to improve the playlist.',
      },
      voice: {
        no_contest: 'No contest. I did listen to the voice note. I simply chose not to respond.',
      },
      charger: {
        guilty: "Guilty. I'd like to note that I returned it at 4%, which is technically a return.",
      },
    },
    voteLines: {
      guilty: [
        'On the record: the facts support guilt. I have prepared a closing statement.',
        'Guilty. The precedent is clear, and I set most of it.',
        "I object to the defence's entire vibe. Guilty.",
      ],
      not_guilty: [
        "Not guilty. The prosecution's case is circumstantial, at best, and their font choices are worse.",
        "I've reviewed the evidence twice. It's thin. Not guilty.",
        "Not guilty. For the record, I'd like to note that I could have prosecuted this better.",
      ],
    },
    specialVotes: {
      fry: {
        guilty: [
          'The fries were in the complainant’s territory. Clear theft under § 4:20. Guilty.',
          'Guilty. A fry left unguarded is still a fry with rights.',
        ],
        not_guilty: ['Not guilty. The fries were not itemized in any written agreement.'],
      },
      myway: {
        guilty: [
          "'On my way' is a representation of fact. The shower is not the way. Guilty.",
          "Guilty. The ETA was material to the brunch contract.",
        ],
        not_guilty: ['Not guilty. The text lacked a specific arrival time. It was an aspiration.'],
      },
      charger: {
        guilty: [
          "I've been waiting for this case. The charger is not a hostage, it's a roommate. Guilty.",
          'The charger was returned at 4% once already. This is a pattern. Guilty.',
        ],
        not_guilty: ['Not guilty. A charger is fungible. Probably. I have not checked.'],
      },
      aux: {
        guilty: [
          'The podcast was about productivity. That is premeditation. Guilty.',
          "Guilty. The aux cord is a sacred trust, and it was breached at 1:47.",
        ],
        not_guilty: ['Not guilty. The driver controls the stereo. It is the one absolute power.'],
      },
      replyall: {
        guilty: ['Guilty. Five recipients. One question. Zero justification.'],
        not_guilty: ["Not guilty. The thread's subject line was ambiguous. I blame the sender."],
      },
      spoiler: {
        guilty: ['Spoilers are a breach of the social contract. Guilty.'],
      },
      voice: {
        guilty: ['A delivered voice note is a binding communication. Guilty.'],
      },
      dishes: {
        guilty: ['Cast iron in the dishwasher is cruel and unusual. Guilty.'],
      },
      dip: {
        guilty: ['Double-dipping is assault with a creamy weapon. Guilty.'],
      },
      carton: {
        guilty: ['The carton is a vessel, not a chalice. Guilty.'],
      },
      lastbite: {
        guilty: ["The defence of 'saving you from yourself' is patently absurd. Guilty."],
      },
      leftovers: {
        guilty: ["The label clearly said DO NOT EAT. That's a contract. Guilty."],
      },
    },
    serviceNotes: [
      "Done, without prejudice. I've kept a copy for the record.",
      "Served. I've drafted a summary of the experience. It's four paragraphs.",
      "Completed. I'd like it noted that I did it correctly the first time.",
      "Done. The court's order has been complied with, reluctantly but thoroughly.",
    ],
    bailiffLines: [
      "Bailiff Bea: 'The court is waiting, {name}. I know where you sleep. I bring snacks.'",
      "Bailiff Bea: '{name}, the judge is tapping her gavel. That is never a good sign.'",
      "Bailiff Bea: 'Tick tock, {name}. The docket does not clear itself.'",
    ],
  },
  jonah: {
    id: 'jonah',
    name: 'Jonah Weiss',
    shortName: 'Jonah',
    role: 'The Snack Menace',
    bg: '#E8B3C4',
    bio: "A human golden retriever with no concept of 'mine'. Eats first, apologizes with his whole chest, then does it again at the next meal. The sticky note said DO NOT EAT. He read it as a suggestion.",
    quote: 'I thought the sticky note was aspirational.',
    alias: 'The Snack Menace',
    courtSays:
      "Jonah is not a bad person. He is a hungry person with poor impulse control and a sincere apology face. The court advises against leaving leftovers unattended in his presence, or labeling them, or making eye contact with him while eating. He has been 'just picking at it' since 2022.",
    harshness: -0.02,
    categoryBias: { food: 0.06, social: -0.06, time: -0.02, stuff: 0.0, chores: 0.02 },
    crimeBias: { leftovers: 0.08, lastbite: 0.06, dip: 0.04, fry: 0.04, ghost: -0.06 },
    grudges: [
      {
        withId: 'priya',
        text: "She labeled her leftovers with his full legal name and 'NOT YOU, JONAH'.",
        status: 'Open · he still thinks about that container',
      },
    ],
    initialGrudge: { heat: 14, note: 'You ate the last dumpling. He counted them. He always counts them.' },
    records: [
      {
        id: 'jonah-r1',
        charge: "Ate Priya's clearly labeled leftovers",
        icon: 'leftovers',
        category: 'food',
        verdict: 'guilty',
        sentence: 'Cook dinner for the group. Edible. Sticky-note apology required.',
        served: true,
        date: 'Mar 21',
      },
      {
        id: 'jonah-r2',
        charge: "Took 'one bite' of Theo's birthday cake before the candles",
        icon: 'lastbite',
        category: 'food',
        verdict: 'guilty',
        sentence: "Bought a replacement cake and sang 'Happy Birthday' twice.",
        served: true,
        date: 'Feb 9',
      },
      {
        id: 'jonah-r3',
        charge: 'Microwaved fish in the shared kitchen',
        icon: 'dip',
        category: 'chores',
        verdict: 'cleared',
        note: 'The jury ruled the kitchen was already a crime scene.',
        date: 'Jan 30',
      },
    ],
    pleas: {
      guilty: [
        "I did it. I'm not proud. I was a little proud. It was really good.",
        "Guilty. I'd like to apologize to everyone, especially the snack.",
        'Yeah, that was me. I saw it, I wanted it, and my hands were faster than my conscience.',
      ],
      not_guilty: [
        'I have no memory of that. I was probably hungry, which is a medical condition.',
        'Not guilty. I was just keeping it safe. In my mouth.',
        'I thought we were sharing. I still think we were sharing.',
      ],
      no_contest: [
        "No contest. I'll bring snacks to the sentencing.",
        "No contest, but I'd like to point out that I would have shared if asked.",
      ],
    },
    specialPleas: {
      leftovers: {
        guilty: "Guilty. I read the sticky note. I read it as a suggestion. It was a really good suggestion.",
        no_contest: 'No contest. In my defence, it was labeled. I respect labels. I just respect hunger more.',
      },
      lastbite: {
        guilty: "Guilty. You were going to eat it anyway. I saved you from yourself. You're welcome.",
      },
      dip: {
        not_guilty: "Not guilty. The dip was shared. I was sharing my germs. That's what friends do.",
      },
      carton: {
        guilty: 'Guilty. In my defence, glasses are for people with time.',
      },
      fry: {
        no_contest: "No contest. They were sitting right there. In a little pile. Basically a buffet.",
      },
    },
    voteLines: {
      guilty: [
        "Guilty. And if there's a snack involved, I'd like it entered as evidence.",
        'They did it. I was there. I was eating.',
        'Guilty. Sorry, friend. The food evidence is compelling.',
      ],
      not_guilty: [
        "Not guilty. I don't think they had it in them. Also, can we get snacks after this?",
        "Not guilty. I'd have remembered if food was involved, and I don't remember.",
        "Innocent. They're a good egg. I love eggs.",
      ],
    },
    specialVotes: {
      fry: {
        guilty: [
          'Guilty. And whoever took them should have at least offered a bite. To me.',
          'Guilty. You never take four. One is a sample. Four is a heist.',
        ],
        not_guilty: ['Not guilty. Fries are meant to be shared. This is a victimless crime.'],
      },
      leftovers: {
        guilty: [
          'Guilty. The label had their name on it. In marker. That is legally binding.',
          'Guilty. I would never eat a labeled leftover. If it had no label, different story.',
        ],
        not_guilty: ['Not guilty. Maybe the label was ironic.'],
      },
      lastbite: {
        guilty: ['Guilty. The last bite is sacred. It is the whole point of the meal.'],
      },
      carton: {
        guilty: ['Guilty. I felt that in my soul. Use a glass.'],
      },
      myway: {
        guilty: ['Guilty, but only because she did not bring snacks from the shower.'],
      },
      dip: {
        guilty: ['Guilty. Dip is a one-way street. No return trips.'],
      },
      fall: {
        guilty: ['Guilty. You help them up first, then you laugh.'],
      },
    },
    serviceNotes: [
      "Done. I brought snacks. I ate the snacks. The snacks are gone.",
      "Okay, done. I'm sorry. I brought you a little something to make up for it.",
      'Served. I was hungry the whole time but I did it.',
      "Finished. I'd like to apologize to everyone, including the snack.",
    ],
    bailiffLines: [
      "Bailiff Bea: 'The court is waiting, {name}. I know where you sleep. I bring snacks.'",
      "Bailiff Bea: '{name}, the judge is tapping her gavel. That is never a good sign.'",
      "Bailiff Bea: 'Tick tock, {name}. The docket does not clear itself.'",
    ],
  },
  sofia: {
    id: 'sofia',
    name: 'Sofia Reyes',
    shortName: 'Sofia',
    role: 'The Ghost',
    bg: '#C7B4E6',
    bio: "Leaves people on read for three business days, then resurfaces with 'sorry just saw this' and a story reaction. Never replies to the plan, always replies to the photo dump. Has never been on time to anything she organized.",
    quote: "Sorry, just saw this. (I didn't.)",
    alias: 'The Ghost',
    courtSays:
      "Sofia is not ignoring you. She is ignoring everyone, which the court finds strangely egalitarian. She will reply to this verdict when she is good and ready, probably with 'sorry just saw this' and a heart reaction on the poster. Her read receipts are a crime scene and she is the only witness.",
    harshness: 0.0,
    categoryBias: { time: 0.12, social: 0.08, stuff: 0.02, food: 0.0, chores: 0.0 },
    crimeBias: { ghost: -0.14, cancel: 0.08, brunch: 0.08, myway: 0.06, aux: 0.08, voice: -0.06 },
    grudges: [
      {
        withId: 'marcus',
        text: 'Asked for the aux, then left her on delivered for two days.',
        status: 'Open · left on delivered',
      },
    ],
    initialGrudge: { heat: 26, note: "You didn't reply to her story. She noticed. She always notices." },
    records: [
      {
        id: 'sofia-r1',
        charge: "Left on read for 72 hours, then said 'just saw this'",
        icon: 'ghost',
        category: 'social',
        verdict: 'guilty',
        sentence: "Reply within 10 minutes for 48 hours. No 'k'.",
        served: true,
        date: 'Apr 2',
      },
      {
        id: 'sofia-r2',
        charge: "Cancelled plans four minutes before with 'my stomach is being weird'",
        icon: 'cancel',
        category: 'time',
        verdict: 'cleared',
        note: 'The stomach could not be subpoenaed.',
        date: 'Mar 2',
      },
      {
        id: 'sofia-r3',
        charge: 'Liked a three-week-old message at 2 a.m.',
        icon: 'eye',
        category: 'social',
        verdict: 'guilty',
        sentence: 'Reply to the original message or delete the reaction. Pick one.',
        served: true,
        date: 'Feb 14',
      },
    ],
    pleas: {
      guilty: [
        "Fine. I saw it. I just didn't know what to say, and then it had been three days, and then it was weird.",
        'Guilty. I meant to reply. I thought about replying. That counts as emotional labour.',
        "Okay, I did it. In my defence, I was on my phone the whole time and simply couldn't face it.",
      ],
      not_guilty: [
        'I was busy. Emotionally. And also my phone was on Do Not Disturb.',
        "Not guilty. I was going to respond, I just didn't want to.",
        "That's a lie. I would never. I mean, I might, but I'd have a better excuse.",
      ],
      no_contest: [
        'No contest. Can we do this over text?',
        "No contest. I'm not looking at the evidence, but I'm sure it's lovely.",
      ],
    },
    specialPleas: {
      ghost: {
        not_guilty: "I replied. Eventually. Time is a construct and 'sorry just saw this' is a courtesy.",
        no_contest: "No contest. I saw it. I was going to reply when I had something clever to say. I still don't.",
      },
      aux: {
        not_guilty: 'Not guilty. It was my car, my aux, and my podcast-free sanctuary.',
      },
      myway: {
        guilty: "Guilty. I've used that excuse myself. I know exactly what it means.",
      },
      cancel: {
        not_guilty: "Not guilty. My stomach was being weird. The mini-golf was a coincidence.",
      },
      voice: {
        no_contest: "No contest. Four minutes is a podcast. I don't do podcasts.",
      },
    },
    voteLines: {
      guilty: [
        "Guilty. I'd have ghosted them after, so I get it.",
        'Guilty. I saw the story. I always see the story.',
        "Yeah, that's a guilty. I'm not replying to the rest of this.",
      ],
      not_guilty: [
        "Not guilty. Honestly, I would have done the same and I'm not sorry.",
        "I'm not reading all that. Not guilty.",
        'Not guilty. They were probably busy. I get busy.',
      ],
    },
    specialVotes: {
      fry: {
        guilty: [
          'Guilty. I saw the story. The fries looked great. No notes.',
          'Guilty. You can have one fry. Maybe two. Four is a lifestyle.',
        ],
        not_guilty: ["Not guilty. I wasn't there. I didn't see anything. I didn't even open the message."],
      },
      myway: {
        guilty: [
          "She texted 'omw' from the shower. I saw the suds in the story. Guilty.",
          "Guilty. I once waited 40 minutes for her. I've been waiting for this verdict too.",
        ],
        not_guilty: ["Not guilty. She was on her way. I can't prove she wasn't. I wasn't looking."],
      },
      aux: {
        guilty: ['Guilty. It was my car. I was in the passenger seat. He knows what he did.'],
        not_guilty: ['Not guilty. It is his turn to pick. I was being generous.'],
      },
      ghost: {
        guilty: [
          "Guilty. 'Sorry just saw this' is a lie I have told myself. It's still a lie.",
          'Guilty. Three days. Then a story. I would know. I invented this.',
        ],
        not_guilty: ['Not guilty. Maybe they were going through something. Not everyone replies instantly.'],
      },
      hoodie: {
        guilty: ['Guilty. The story had a bonfire. I saw it. I always see it.'],
      },
      spoiler: {
        guilty: ['Guilty. I would never spoil anything except the ending of this trial.'],
      },
      lastbite: {
        guilty: ["Guilty. I would never. I'd just order another one on your account."],
      },
      fall: {
        guilty: ['Guilty. And delete the video. Then delete Recently Deleted.'],
      },
      cancel: {
        guilty: ['Guilty. The mini-golf story was posted six minutes later. Six. I counted.'],
        not_guilty: ["Not guilty. Sometimes the stomach is weird and the mini-golf is unrelated."],
      },
      voice: {
        guilty: ['Guilty. I saw the three dots. I mean— I didn’t. But guilty.'],
        not_guilty: ['Not guilty. Four minutes is a long time. I would have needed a snack.'],
      },
      replyall: {
        guilty: ['Guilty. But I left it on read.'],
      },
    },
    serviceNotes: [
      'Done. Sorry, just saw this. (I saw it earlier.)',
      "Okay, it's done. I was gonna do it later. This is later, technically.",
      "Served. I didn't reply to the reminder, but I did the thing.",
      'Done. Can I go now? I have a story to post.',
    ],
    bailiffLines: [
      "Bailiff Bea: 'The court is waiting, {name}. I know where you sleep. I bring snacks.'",
      "Bailiff Bea: '{name}, the judge is tapping her gavel. That is never a good sign.'",
      "Bailiff Bea: 'Tick tock, {name}. The docket does not clear itself.'",
    ],
  },
  danny: {
    id: 'danny',
    name: 'Danny Kim',
    shortName: 'Danny',
    role: 'The Confessor',
    bg: '#8FCBC1',
    bio: 'Pleads guilty before reading the charge. Has never met a conflict he could not apologize for twice. Once confessed to a crime committed in a different group chat. Everyone loves Danny.',
    quote: "I'd like to plead guilty with an explanation.",
    alias: 'The Confessor',
    courtSays:
      "Danny is the only defendant in the court's history to plead guilty before the charge was read. He is polite to a fault, which the court has classified as both a mitigating factor and a public health concern. If you are missing something, check with Danny: he has probably already apologized for taking it.",
    harshness: -0.12,
    categoryBias: { food: 0.04, social: 0.04, stuff: -0.04, time: 0.0, chores: 0.0 },
    crimeBias: { food: -0.1, leftovers: -0.06, fry: -0.12, lastbite: -0.1, hoodie: 0.02, ghost: 0.06 },
    grudges: [
      {
        withId: 'theo',
        text: "Said he'd 'definitely' watch the show Danny recommended, then used his Netflix for six months and never pressed play.",
        status: 'Open · six months of silence',
      },
    ],
    initialGrudge: { heat: 6, note: "He's just happy to be included. Please be nice to Danny." },
    records: [
      {
        id: 'danny-r1',
        charge: 'Returned a borrowed hoodie smelling of ramen',
        icon: 'hoodie',
        category: 'stuff',
        verdict: 'guilty',
        sentence: 'Dry-clean the hoodie and return it with a ramen coupon.',
        served: true,
        date: 'Mar 12',
      },
      {
        id: 'danny-r2',
        charge: "Used Theo's Netflix for six months without watching a single episode",
        icon: 'eye',
        category: 'social',
        verdict: 'guilty',
        sentence: 'Must add a show to the watchlist and actually watch it. Timer on.',
        served: true,
        date: 'Jan 22',
      },
      {
        id: 'danny-r3',
        charge: "Apologized for a crime he didn't commit, just to keep things moving",
        icon: 'shield',
        category: 'social',
        verdict: 'cleared',
        note: 'The court appreciates the enthusiasm.',
        date: 'Feb 16',
      },
    ],
    pleas: {
      guilty: [
        "Guilty. I'm so sorry. I'd like to explain, but also I completely understand if you don't want to hear it.",
        "Guilty. I'm sorry. I'm sorry for apologizing too much as well.",
        "I did it. I'm really sorry. I've already started drafting an apology.",
      ],
      not_guilty: [
        "I didn't do it, but I'm sorry if I did. Wait— can I redo that?",
        'Not guilty? Sorry. Is it okay to say not guilty? I feel bad either way.',
        "I really don't think I did it. But if I did, I'm genuinely sorry and I'll make it right.",
      ],
      no_contest: [
        "No contest. I panicked. I'm sorry. I'm also sorry for saying sorry.",
        "No contest, Your Honour. I don't fully understand the charge, but I'm sure I'm sorry for it.",
      ],
    },
    specialPleas: {
      hoodie: {
        guilty: "Guilty. I washed it. I'm sorry. I washed it twice. It still smells like ramen. I'm sorry.",
      },
      dishes: {
        guilty: "Guilty. I thought 'cast iron' was a suggestion. I'm so sorry. I'll hand-wash everything.",
      },
      ghost: {
        not_guilty: "Not guilty? I always reply immediately. I'm sorry. Is that bad? I can stop.",
      },
      fry: {
        guilty: "Guilty. I'm so sorry. I would have shared if I'd known. I should have asked. I'm sorry.",
      },
      socks: {
        not_guilty: "I didn't do it. I'm sorry. Wait, is it okay to say that?",
      },
      replyall: {
        guilty: "Guilty. I did it once. I'm sorry. I still think about it every day.",
      },
    },
    voteLines: {
      guilty: [
        "Guilty. I'm sorry, I have to be honest. I'm sorry that I'm being honest.",
        "They did it. I'm so sorry. I'd like to apologize to everyone affected.",
        "Guilty. I know because I've done it and I felt terrible. For a bit.",
      ],
      not_guilty: [
        "Not guilty. I just don't think they did it. Sorry if that's wrong.",
        'Not guilty. Everyone deserves the benefit of the doubt, right? Sorry.',
        "I'm going not guilty. Please don't be mad at me.",
      ],
    },
    specialVotes: {
      fry: {
        guilty: [
          "Guilty. I would have given them a fry if they'd asked. This is so sad.",
          "Guilty. I'm sorry, Marcus. You can't just take fries.",
        ],
        not_guilty: ['Not guilty. Maybe they were just holding them. Like a fry babysitter.'],
      },
      myway: {
        guilty: [
          "Guilty. I've done this. I'm sorry. But yes, guilty.",
          "Guilty! The shower is not a mode of transport.",
        ],
        not_guilty: ["Not guilty. Maybe she was on her way in her heart. I don't know. I'm sorry."],
      },
      charger: {
        guilty: [
          "Guilty. I'm sorry, Marcus. Just give it back. Please.",
          'Guilty. I would have returned it by now. I would have returned it twice.',
        ],
        not_guilty: ['Not guilty. Maybe he really was about to return it. I believe in him. Sorry.'],
      },
      aux: {
        guilty: [
          "Guilty, I'm sorry! You can't skip the best part!",
          "Guilty. I always ask before changing the song. I'm sorry for bringing it up.",
        ],
        not_guilty: ["Not guilty. Maybe it was a really good podcast. I don't know."],
      },
      lastbite: {
        guilty: ['Guilty. The last bite is sacred.'],
      },
      dip: {
        guilty: ["Guilty. That's a shared dip, not a personal fountain."],
      },
      replyall: {
        guilty: ["Guilty. I've done it. I'm sorry. I'm so sorry."],
      },
      voice: {
        guilty: ['Guilty! Voice notes are scary, but you have to listen!'],
      },
      spoiler: {
        guilty: ["Guilty. I'm sorry you found out like this."],
      },
      leftovers: {
        guilty: ["Guilty, and I'm so sorry on their behalf.", 'Guilty. The sticky note was very clear.'],
      },
      cancel: {
        guilty: ["Guilty. The story posted itself? I'm sorry, that was mean."],
      },
      blanket: {
        guilty: ["Guilty. I'm sorry, but you can't steal the whole duvet!"],
      },
      fall: {
        guilty: ["Guilty! They could have been hurt! I'm sorry for yelling."],
      },
      ghost: {
        guilty: ['Guilty. I always reply too fast. I am sorry for judging.'],
      },
    },
    serviceNotes: [
      "Done! I'm so sorry it took me a second. I did it twice to be safe.",
      "Served. I'm really sorry. I hope this is okay. Is this okay?",
      'Done. I panicked and overdid it slightly. Sorry.',
      "Finished! I'd like to apologize to everyone who had to watch me do it.",
    ],
    bailiffLines: [
      "Bailiff Bea: 'The court is waiting, {name}. I know where you sleep. I bring snacks.'",
      "Bailiff Bea: '{name}, the judge is tapping her gavel. That is never a good sign.'",
      "Bailiff Bea: 'Tick tock, {name}. The docket does not clear itself.'",
    ],
  },
  bea: {
    id: 'bea',
    name: 'Bea Moreau',
    shortName: 'Bea',
    role: 'The Bailiff',
    bg: '#E96B45',
    bio: "The court's bailiff, snack supplier and unofficial morale officer. Enforces the rules she finds reasonable and invents the rest. Has never once been impartial and has never once been wrong (her words).",
    quote: 'Order in court. I brought snacks.',
    alias: 'The Bailiff',
    courtSays:
      "Bea runs the courtroom the way she runs a dinner party: loudly, warmly, and with strong opinions about who gets the last piece. She is technically employed by the court, which has not stopped her from being fined by it twice. Her mother's stew is not soup. The court has ruled on this. The court will rule on it again if necessary.",
    harshness: 0.04,
    categoryBias: { food: 0.12, social: 0.04, chores: 0.06, stuff: 0.02, time: 0.02 },
    crimeBias: { fry: 0.12, leftovers: 0.1, dip: 0.08, dishes: 0.1, lastbite: 0.08, fall: 0.08, blanket: 0.08 },
    grudges: [
      {
        withId: 'danny',
        text: "Called her mama's stew 'soup'. A soup is what happens when you give up.",
        status: 'Open · unforgivable, allegedly',
      },
    ],
    initialGrudge: { heat: 20, note: "You once called her stew 'soup' too. She says she's over it. She isn't." },
    records: [
      {
        id: 'bea-r1',
        charge: "Called a stew 'soup' in front of the cook",
        icon: 'dip',
        category: 'food',
        verdict: 'guilty',
        sentence: "Write a 100-word apology titled 'Stew Is Not Soup'.",
        served: true,
        date: 'Mar 5',
      },
      {
        id: 'bea-r2',
        charge: 'Ate the snacks she brought to jury deliberations',
        icon: 'leftovers',
        category: 'food',
        verdict: 'cleared',
        note: 'The jury ruled the snacks were evidence.',
        date: 'Feb 24',
      },
      {
        id: 'bea-r3',
        charge: 'Subpoenaed a WhatsApp sticker',
        icon: 'folder',
        category: 'social',
        verdict: 'guilty',
        sentence: 'Apologize to the sticker. Out loud. In front of witnesses.',
        served: true,
        date: 'Feb 1',
      },
    ],
    pleas: {
      guilty: [
        "Guilty, Your Honour. And before you sentence me, I'd like to point out how good I look in this light.",
        "I did it. I'd do it again, but with better snacks.",
        "Guilty. As bailiff, I'm legally required to say this is a miscarriage of justice. As your friend, yeah, I did it.",
      ],
      not_guilty: [
        "Not guilty. I'm the bailiff. I know how this works.",
        "Not guilty. And I'd remind the jury that I know where the snacks are.",
        "I'm shocked, frankly. Shocked and mildly hungry.",
      ],
      no_contest: [
        "No contest. I'll bring snacks to the appeal.",
        "No contest, but I'm keeping my title.",
      ],
    },
    specialPleas: {
      dishes: {
        guilty: "Guilty, but I'd like to remind the court that cast iron and I have a complicated relationship.",
      },
      spoiler: {
        not_guilty: "Not guilty. I didn't spoil it. I enhanced it. You're welcome.",
      },
      blanket: {
        guilty: 'Guilty. I was cold. I would do it again. I am doing it again.',
      },
      wifi: {
        no_contest: "No contest. Greg needed the Wi-Fi. Greg is a good guy. Greg has a PS5.",
      },
      fall: {
        guilty: "Guilty. I laughed. I also filmed it. In my defence, it was incredible television.",
      },
      dip: {
        guilty: "Guilty. The dip was mine, actually. But I'll take the fall for the dip. I'm a giver.",
      },
      carton: {
        no_contest: "No contest. I was thirsty and the glass was in the dishwasher. Which I loaded correctly.",
      },
    },
    voteLines: {
      guilty: [
        "Guilty! The court has spoken. Well, I've spoken. The court will catch up.",
        'Guilty. I brought snacks and I brought receipts.',
        "As bailiff, I've seen the evidence. As a friend, I've seen them do it. Guilty.",
      ],
      not_guilty: [
        "Not guilty. I'm not saying they're innocent, I'm saying make it make sense.",
        'Not guilty. The vibes are murky and the prosecution brought me no snacks.',
        'Not guilty, and I will be accepting snacks as compensation for my emotional labour.',
      ],
    },
    specialVotes: {
      fry: {
        guilty: [
          'Guilty! You don’t touch another person’s fries. That’s in the Constitution. I checked.',
          'Guilty! I would never take a fry without negotiating a treaty first.',
        ],
        not_guilty: ["Not guilty! The fries were asking for it. I said what I said."],
      },
      myway: {
        guilty: [
          'Guilty. Being clean is not an alibi.',
          "Guilty! I've been ready for brunch since yesterday. Some of us respect the reservation.",
        ],
        not_guilty: ['Not guilty. She arrived, didn’t she? The hair was wet, but she arrived.'],
      },
      charger: {
        guilty: [
          'Guilty! I’ve been carrying this charger around in my bag for safe keeping. Just kidding. Guilty.',
          'Guilty! It has been since March. I would know. I’ve been holding the snacks at every hearing.',
        ],
        not_guilty: ['Not guilty. The charger has a better life with Marcus. Look at it. Thriving.'],
      },
      aux: {
        guilty: ['Guilty! In Sofia’s car? No, wait, in Sofia’s car? Even worse. Guilty!'],
        not_guilty: ['Not guilty! Maybe the podcast was really good. I would have to hear it.'],
      },
      replyall: {
        guilty: ["Guilty! I was on that thread and I'm still recovering."],
      },
      leftovers: {
        guilty: ['Guilty! You don’t eat a labelled leftover. That’s how wars start.'],
      },
      ghost: {
        guilty: ['Guilty. “Sorry just saw this” is a confession wearing a cardigan.'],
      },
      brunch: {
        guilty: ['Guilty! I have been dressed since 10. I am wearing a nice top for no reason.'],
      },
      dishes: {
        guilty: ['Guilty! Cast iron remembers. So do I.'],
      },
      lastbite: {
        guilty: ['Guilty! Dessert is serious business.'],
      },
      spoiler: {
        guilty: ['Guilty! You don’t spoil the thing. That’s in the Constitution too.'],
      },
      blanket: {
        guilty: ['Guilty. I was cold once and stole the whole duvet. I understand them. Still guilty.'],
      },
    },
    serviceNotes: [
      "Done! The bailiff serves the sentence. That's called efficiency.",
      'Served. I brought snacks for the court and a little extra flair.',
      'Handled. I did it with feeling, as requested.',
      "Done. I'd like to remind everyone that I look great doing community service.",
    ],
    bailiffLines: [
      "Bailiff Bea: 'The court is waiting, {name}. I know where you sleep. I bring snacks.'",
      "Bailiff Bea: '{name}, the judge is tapping her gavel. That is never a good sign.'",
      "Bailiff Bea: 'Tick tock, {name}. The docket does not clear itself.'",
    ],
  },
};

export const USER_BASE = {
  id: 'you' as PersonId,
  name: 'You',
  shortName: 'You',
  role: 'The Main Character',
  bg: '#2E6654',
  alias: 'The Main Character',
  quote: 'I have never done anything wrong, ever, in my life.',
  bio: "Mostly innocent. Occasionally has fries. The court's read on you grows with every case on your file.",
  courtSays:
    "The court has reviewed your file and finds you 'a lot, in a fun way'. You have a habit of being right about small things and wrong about when to bring them up. Your friends keep coming back, which the court interprets as either loyalty or a shared inability to let anything go. You are hereby reminded that the fries were never yours.",
  records: [
    {
      id: 'you-r1',
      charge: "Paid someone back 'later' (it was three weeks later)",
      icon: 'charger',
      category: 'stuff',
      verdict: 'guilty' as const,
      sentence: 'Paid back with 4% interest and a formal apology. The court accepted the Venmo request as contrition.',
      served: true,
      date: 'Jan 12',
    },
    {
      id: 'you-r2',
      charge: "Took the last painkiller and put the empty box back in the cupboard",
      icon: 'shield',
      category: 'chores',
      verdict: 'cleared' as const,
      note: "The box was empty when you found it. The court notes your 'that's so weird' face was convincing.",
      date: 'Jan 29',
    },
    {
      id: 'you-r3',
      charge: "Said 'I'll be there in 10' while still looking for shoes",
      icon: 'clock',
      category: 'time',
      verdict: 'guilty' as const,
      sentence: 'Walked to brunch in silence and let Maya choose the table.',
      served: true,
      date: 'Mar 3',
    },
  ] as {
    id: string;
    charge: string;
    icon: IconName;
    category: 'food' | 'time' | 'stuff' | 'social' | 'chores';
    verdict: 'guilty' | 'cleared';
    sentence?: string;
    note?: string;
    served?: boolean;
    date: string;
  }[],
};

export const CRIMES: CrimeTemplate[] = [
  {
    id: 'fry',
    category: 'food',
    charge: 'Fry Theft',
    statute: 'Penal Code § 4:20 — Grand Theft Spud',
    icon: 'fries',
    facts: 'Reached across the table and took a handful of my fries without asking.',
    evidenceLine: "I watched you eat four of my fries and then say you 'weren't even hungry.'",
    doodleIdea: 'Draw the scene of the crime: a carton, a hand, no shame.',
    sentenceTitle: 'The Fry Bandit Accord',
    sentenceIntro: 'The court believes in restorative justice, ideally with salt.',
    tasks: [
      'Pay up: one large fries, extra salt, no sharing',
      'Hand over the fries FIRST, then take your own',
      "Announce in the group chat: 'I am the Fry Bandit'",
    ],
    popularity: 10,
  },
  {
    id: 'myway',
    category: 'time',
    charge: "The 'On My Way' Lie",
    statute: 'Penal Code § 12:01 — Temporal Fraud',
    icon: 'shower',
    facts: "Texted 'on my way' while still in the shower.",
    evidenceLine: "Your 'omw' arrived at 7:02. Your hair was wet in the photo you posted at 7:20.",
    doodleIdea: 'Draw a shower with a phone in it. You know the one.',
    sentenceTitle: 'The Honest ETA Programme',
    sentenceIntro: 'Time is a construct. The court has graciously decided to construct some.',
    tasks: [
      'Send a live location before every departure for 72 hours',
      "Attach a 'still in the shower' disclaimer to every ETA",
      'Arrive somewhere on time. Voluntarily. No prize.',
    ],
    popularity: 9,
  },
  {
    id: 'charger',
    category: 'stuff',
    charge: 'Charger Hostage',
    statute: 'Penal Code § 6:66 — Unlawful Detention of a Charger',
    icon: 'charger',
    facts: 'Has had my charger since March. It is nearly June.',
    evidenceLine: 'Your charger has been living in my kitchen since March. It has a name now. His name is Kevin.',
    doodleIdea: 'Draw the charger holding a tiny ransom note.',
    sentenceTitle: 'Operation: Safe Return',
    sentenceIntro: 'No charger was harmed in the making of this sentence. Yet.',
    tasks: [
      'Return the charger. With the cable. Both pieces.',
      'Charge it to 100% before handover',
      'Hand-deliver a handwritten apology, hostage-letter font encouraged',
    ],
    popularity: 9,
  },
  {
    id: 'leftovers',
    category: 'food',
    charge: 'Leftover Larceny',
    statute: 'Penal Code § 4:21 — Crime Against Leftovers',
    icon: 'leftovers',
    facts: "Ate my clearly labeled leftovers. The label said 'DO NOT EAT'. It also said my name.",
    evidenceLine: "The sticky note said 'DO NOT EAT — THIS MEANS YOU'. You left the empty box on the counter with a smiley face.",
    doodleIdea: 'Draw a takeaway box with a very clear warning label.',
    sentenceTitle: 'Kitchen Restitution',
    sentenceIntro: 'The court has found the sticky note to be legally binding. And a little hurt.',
    tasks: [
      'Cook dinner for the household. It must be edible.',
      'Post a sticky-note apology on the fridge',
      'Replace the leftovers. Same dish. Extra portion.',
    ],
    popularity: 10,
  },
  {
    id: 'ghost',
    category: 'social',
    charge: 'Read Receipt Ghosting',
    statute: 'Penal Code § 88:0 — Leaving on Read for 72 Hours',
    icon: 'ghost',
    facts: "Left me on read for three days, then replied 'sorry just saw this'.",
    evidenceLine: 'You left me on read for 72 hours and then posted a story. I have timestamps.',
    doodleIdea: 'Draw a ghost holding a phone with 47 unread messages.',
    sentenceTitle: 'The Responsiveness Order',
    sentenceIntro: 'The court acknowledges that replying is hard. The court is over it.',
    tasks: [
      'Reply within 10 minutes for 48 hours. Typing indicator counts.',
      "No 'sorry just saw this' for one week",
      "Send one unprompted 'how are you?' message. With a question mark.",
    ],
    popularity: 9,
  },
  {
    id: 'aux',
    category: 'stuff',
    charge: 'Theft of Aux',
    statute: 'Penal Code § 33:3 — Hijacking the Aux Cord',
    icon: 'aux',
    facts: 'Changed the music mid-song without consulting the car.',
    evidenceLine: 'You skipped the best part of the song to play a podcast. About productivity.',
    doodleIdea: 'Draw an aux cable being yanked out mid-banger.',
    sentenceTitle: 'Aux Privileges Suspended',
    sentenceIntro: 'Music is a shared language. You used it to say something rude.',
    tasks: [
      'DJ privileges suspended for 7 days',
      "Listen to the complainant's playlist, front to back, no skipping",
      'Issue a verbal apology over the car speakers',
    ],
    popularity: 8,
  },
  {
    id: 'hoodie',
    category: 'stuff',
    charge: 'Hoodie Abandonment',
    statute: 'Penal Code § 6:67 — Failure to Return a Hoodie',
    icon: 'hoodie',
    facts: 'Borrowed my hoodie in October. Still has it. It smells like them now.',
    evidenceLine: 'You borrowed it for one night in October. I saw it in your story. It was at a bonfire.',
    doodleIdea: 'Draw the hoodie living its best life without you.',
    sentenceTitle: 'Hoodie Repatriation Act',
    sentenceIntro: 'The hoodie has been located. It is requested to come home.',
    tasks: [
      'Return the hoodie freshly washed and folded',
      'Include a written letter of thanks. Minimum three sentences.',
      "Do not 'borrow' anything else for 30 days",
    ],
    popularity: 8,
  },
  {
    id: 'dishes',
    category: 'chores',
    charge: 'Dishwasher Crimes',
    statute: 'Penal Code § 9:12 — Cast-Iron in the Dishwasher',
    icon: 'dishes',
    facts: 'Put a cast-iron pan in the dishwasher. Again. After being told.',
    evidenceLine: 'The pan was still warm when I found it in the dishwasher. It looked betrayed.',
    doodleIdea: 'Draw a sad cast-iron pan covered in soap bubbles.',
    sentenceTitle: 'The Hand-Wash Penitentiary',
    sentenceIntro: 'The pan has rights. The court has checked.',
    tasks: [
      'Hand-wash every dish for 7 days',
      'Re-season the cast iron. With care. And an apology.',
      "Tape a 'NO' note to the dishwasher door for one week",
    ],
    popularity: 7,
  },
  {
    id: 'replyall',
    category: 'social',
    charge: 'Reply-All Menace',
    statute: 'Penal Code § 88:1 — Unnecessary Reply-All',
    icon: 'replyall',
    facts: "Replied all to a five-person thread with 'Who is this?'",
    evidenceLine: "Five people. Five separate notifications. All of them said 'Who is this?'",
    doodleIdea: 'Draw an envelope with five angry little arrows.',
    sentenceTitle: 'The Drafting Deadlock',
    sentenceIntro: 'The court has read the thread. The court wishes it hadn’t.',
    tasks: [
      'Draft every message twice before sending for one week',
      'Read the thread before replying. Out loud, if needed.',
      "Send one email that simply says 'Received. Thank you.'",
    ],
    popularity: 7,
  },
  {
    id: 'spoiler',
    category: 'social',
    charge: 'Unsolicited Spoiler',
    statute: 'Penal Code § 77:7 — Spoiling the Thing',
    icon: 'spoiler',
    facts: 'Told me what happens in the show I was literally watching.',
    evidenceLine: "I said 'don't tell me, I'm on episode four.' You said, and I quote, 'oh, so when—'",
    doodleIdea: 'Draw a TV with a piece of tape over its mouth.',
    sentenceTitle: 'The No-Spoiler Injunction',
    sentenceIntro: 'The court understands excitement. The court does not understand you.',
    tasks: [
      'Watch the next three episodes with a sworn oath of silence',
      "Write 'I will not spoil the thing' 20 times",
      'Let someone else pick what to watch. No commentary.',
    ],
    popularity: 7,
  },
  {
    id: 'voice',
    category: 'social',
    charge: 'Ignoring a 4-Minute Voice Note',
    statute: 'Penal Code § 52:0 — Failure to Listen to the Whole Thing',
    icon: 'voice',
    facts: "Left my four-minute voice note on 'delivered' since Tuesday.",
    evidenceLine: "I sang a little song at minute three. You would have loved it. You didn't hear it.",
    doodleIdea: 'Draw a voice note with a tiny sad face and a timer.',
    sentenceTitle: 'The Listening Tour',
    sentenceIntro: 'The court notes that four minutes is not that long. The court has listened to longer.',
    tasks: [
      'Listen to the entire voice note. Twice.',
      'Send a timestamped summary of minute three',
      "Record a 2-minute voice note back. No 'lol'.",
    ],
    popularity: 6,
  },
  {
    id: 'lastbite',
    category: 'food',
    charge: 'Last-Bite Snatching',
    statute: 'Penal Code § 4:23 — Grand Theft Dessert',
    icon: 'lastbite',
    facts: "Ate the last bite of my dessert 'to save me from myself'.",
    evidenceLine: "You said 'you'll thank me later' while chewing. I did not thank you later.",
    doodleIdea: 'Draw a cake with one slice missing and a suspicious fork.',
    sentenceTitle: 'Dessert Forfeiture',
    sentenceIntro: 'The court will not stand between a person and their last bite. You did.',
    tasks: [
      'Buy two desserts. Give both away.',
      'Watch the complainant eat the whole thing. No sad eyes.',
      "No 'I was helping' speeches for 48 hours",
    ],
    popularity: 6,
  },
  {
    id: 'cancel',
    category: 'time',
    charge: 'Cancelled Plans, Fake Headache',
    statute: 'Penal Code § 12:05 — Flaking with Malice Aforethought',
    icon: 'cancel',
    facts: "Cancelled at 7:02 for a 7:00 dinner, claimed a migraine, posted a mini-golf story.",
    evidenceLine: "You cancelled with a 'migraine' at 7:02. The mini-golf story went up at 7:06.",
    doodleIdea: 'Draw a tiny golf flag sticking out of a sick note.',
    sentenceTitle: 'The Hospitality Penalty',
    sentenceIntro: 'The court respects a good excuse. That was not one.',
    tasks: [
      'Host and pay for the next dinner',
      'Mini-golf banned for one month',
      "Apologize using the word 'migraine' zero times",
    ],
    popularity: 6,
  },
  {
    id: 'brunch',
    category: 'time',
    charge: "The Indefinite 'We'll See'",
    statute: 'Penal Code § 12:09 — Misdemeanor Maybe',
    icon: 'brunch',
    facts: "Said 'we'll see' about brunch and never confirmed. I have been dressed since 10.",
    evidenceLine: "I asked about brunch on Thursday. It is now Sunday. I am wearing a nice top for no reason.",
    doodleIdea: 'Draw a stack of pancakes nobody showed up for.',
    sentenceTitle: 'The Reservation Mandate',
    sentenceIntro: 'The court has been dressed since 10 as well. It is not amused.',
    tasks: [
      'Organize the next three brunches. With reservations.',
      'Publicly commit to a time, date, and venue',
      "No 'we'll see' for 30 days. Use 'yes' or 'no' like an adult.",
    ],
    popularity: 6,
  },
  {
    id: 'blanket',
    category: 'chores',
    charge: 'Midnight Blanket Appropriation',
    statute: 'Penal Code § 2:00 — Grand Theft Duvet',
    icon: 'blanket',
    facts: 'Took the entire duvet at 3 a.m. and denies it.',
    evidenceLine: 'I woke up cold. You were wrapped like a spring roll. You denied everything from inside the duvet.',
    doodleIdea: 'Draw a person rolled up like a giant burrito.',
    sentenceTitle: 'The Cold Side Accord',
    sentenceIntro: 'The court has reviewed the blanket-to-body ratio. It was not shared.',
    tasks: [
      'Sleep on the cold side for three nights',
      'Buy a second duvet. Same tog. No debate.',
      'Confess in the group chat before 9 a.m.',
    ],
    popularity: 5,
  },
  {
    id: 'carton',
    category: 'food',
    charge: 'Drinking From the Carton',
    statute: 'Penal Code § 4:24 — Direct-from-Carton Consumption',
    icon: 'carton',
    facts: 'Drank straight from the orange juice carton and put it back.',
    evidenceLine: "The pulp on the rim. The backwash. I have a photo. I'm not sharing it. It's evidence.",
    doodleIdea: 'Draw a juice carton with a straw and a guilty face.',
    sentenceTitle: 'The Juice Integrity Order',
    sentenceIntro: 'There was a glass. There is always a glass.',
    tasks: [
      'Buy a new carton and pour it into a glass. In front of everyone.',
      "Label the old carton 'CRIME SCENE'",
      'Use a glass for all beverages for one week',
    ],
    popularity: 5,
  },
  {
    id: 'fall',
    category: 'social',
    charge: 'Laughing at My Fall',
    statute: 'Penal Code § 3:03 — Failure to Assist (While Filming)',
    icon: 'fall',
    facts: 'Watched me trip over the rug, laughed, and did not help me up.',
    evidenceLine: "You asked me to 'do it again, but slower' before you even asked if I was okay.",
    doodleIdea: 'Draw a banana peel holding a phone.',
    sentenceTitle: 'The Chivalry Repair Order',
    sentenceIntro: 'It was a little bit funny. The video was not necessary.',
    tasks: [
      "Carry the complainant's snacks for 48 hours",
      'Delete the video. Then delete Recently Deleted.',
      'Walk one pace behind. No commentary.',
    ],
    popularity: 5,
  },
];

export const CRIME_BY_ID: Record<string, CrimeTemplate> = Object.fromEntries(
  CRIMES.map((c) => [c.id, c])
);

export const INCOMING_QUEUE: IncomingTemplate[] = [
  {
    crimeId: 'aux',
    complainantId: 'sofia',
    facts: 'Changed the music mid-song without consulting the car. My car. My aux. My podcast-free sanctuary.',
    evidenceLine:
      "You skipped the best part of the song to play a podcast about productivity. In my car. I have the Bluetooth log.",
  },
  {
    crimeId: 'replyall',
    complainantId: 'theo',
    facts: "Replied-all to a five-person thread with 'Who is this?' Five people. Five notifications.",
    evidenceLine:
      "I have screenshots, a timeline, and a memo. The memo is nine paragraphs. You're in it.",
  },
  {
    crimeId: 'voice',
    complainantId: 'priya',
    facts: "Left my four-minute voice note on 'delivered' since Tuesday.",
    evidenceLine: "I sang a little song at minute three. You would've loved it. You didn't hear it.",
  },
  {
    crimeId: 'brunch',
    complainantId: 'maya',
    facts: "Said 'we'll see' about brunch and never confirmed. I have been dressed since 10.",
    evidenceLine: "I asked on Thursday. It is Sunday. I am wearing a nice top for no reason. I have a calendar.",
  },
  {
    crimeId: 'hoodie',
    complainantId: 'marcus',
    facts: 'Borrowed my hoodie in October. Still has it. It smells like you now.',
    evidenceLine: 'You wore it in your story. At a bonfire. I saw the whole thing from my couch.',
  },
];

export function getFriend(id: PersonId): Friend | null {
  if (id === 'you') return null;
  return FRIENDS[id];
}

export function personName(id: PersonId): string {
  if (id === 'you') return 'You';
  return FRIENDS[id].name;
}

export function personFirst(id: PersonId): string {
  if (id === 'you') return 'You';
  return FRIENDS[id].shortName;
}

export function personRole(id: PersonId): string {
  if (id === 'you') return USER_BASE.role;
  return FRIENDS[id].role;
}

export function personBg(id: PersonId): string {
  if (id === 'you') return USER_BASE.bg;
  return FRIENDS[id].bg;
}

export function friendIdsExcept(...exclude: PersonId[]): FriendId[] {
  return FRIEND_IDS.filter((id) => !exclude.includes(id));
}

export const APPEAL_GROUNDS = [
  { id: 'hungry', label: 'The jury was hungry.', detail: 'A well-fed jury is a fair jury.' },
  { id: 'framed', label: 'New evidence: I was framed.', detail: 'I cannot produce it yet. But I can feel it.' },
  { id: 'excessive', label: 'The sentence is excessive (and I have plans).', detail: 'I have tickets. They are not refundable.' },
  { id: 'showed', label: 'I showed up. That should count for something.', detail: 'Attendance is the first step toward justice.' },
];

export const APPEAL_RULINGS = {
  allowed: [
    {
      ruling: "The court has reviewed the feathers. One task is hereby struck from the record. Don't make it weird.",
      effect: 'One task struck from your sentence.',
    },
    {
      ruling: 'On this occasion, and this occasion only, the court finds the sentence a touch much. One task is removed.',
      effect: 'Sentence reduced by one task.',
    },
  ],
  backfired: [
    {
      ruling: 'Appeal dismissed. The court finds the appeal itself to be a petty crime. Sentenced accordingly.',
      effect: 'Appeal tax: one extra task has been added.',
      extra: "Write 100 lines: 'I will not waste the Right Honourable Judge Pigeon's time.'",
    },
    {
      ruling: 'The court has reread the transcript and found it even more damning the second time. Appeal dismissed, with costs.',
      effect: 'Appeal tax: sentence extended by one task.',
      extra: "Buy Judge Pigeon a bag of sunflower seeds and apologize to her on one knee.",
    },
    {
      ruling: 'Appeal dismissed. The court notes that you had every opportunity to be less guilty and simply did not take it.',
      effect: 'Appeal tax: an additional task is now in force.',
      extra: "Refer to the complainant as 'Your Honour' for 24 hours. With a straight face.",
    },
  ],
};

export const COMMENT_CHIPS: Record<string, string[]> = {
  guilty: ['Guilty. Obviously.', 'I have seen enough.', 'The evidence is evidence-ing.', 'Court is back in session.'],
  not_guilty: ['Not guilty. Let them cook.', 'I have reasonable doubt.', 'Innocent. This time.', 'Case closed. Next.'],
  plea_guilty: ['Fine. I did it.', 'Okay, yes. Sorry.', 'Guilty. It was right there.'],
  plea_not_guilty: ['I was framed.', 'That is a lie.', 'I plead the fifth fry.'],
  plea_no_contest: ['No contest. Next question.', 'I did it but I am not saying it.', 'Can we do this over text?'],
};
