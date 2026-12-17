import type { CrimeCat, CrimePreset } from './types';

/**
 * The statute book. Five presets per category, funniest / most universal first.
 * `damning` is the plaintiff talking about someone else ("They ...").
 * `accuseYou` is a friend talking straight at the player ("You ...").
 */
export const CRIMES: CrimePreset[] = [
  // ------------------------- FOOD -------------------------
  {
    id: 'food-fries',
    cat: 'food',
    chip: 'Ate my fries',
    thing: 'the fries',
    charge: 'Grand Theft Potato',
    statute: 'Snack Act s.3 — a fry offered is a gift; a fry taken is a felony.',
    keywords: [
      'ate my', 'ate all my', 'ate half my', 'eating my', 'eat my', 'eats my', 'fries', 'last fry',
      'stole a fry', 'took a fry', 'chips', 'a chip', 'wedges', 'potato', 'nuggets', 'onion rings',
      'off my plate', 'my plate', 'just one', 'not hungry', 'stole my food', 'my food',
    ],
    damning: [
      `They said "I'm not hungry" at 7:01pm. At 7:04pm the fries were gone.`,
      `They said "just one" and took eleven. I counted. I will always have the number eleven.`,
      'They ordered a side salad as cover. The salad was never touched. My fries were.',
    ],
    accuseYou: [
      `You said "can I try one?" and then you tried all of them.`,
      'At 7:04pm I had fries. At 7:06pm I had a napkin, some salt and your apology.',
    ],
  },
  {
    id: 'food-bite',
    cat: 'food',
    chip: `"Just a bite" took half`,
    thing: 'the sandwich',
    charge: 'Obtaining Half a Sandwich by Deception',
    statute: `Snack Act s.7 — a bite is one (1) bite. "Just a taste" is not a unit.`,
    keywords: [
      'ate my', 'ate all my', 'ate half my', 'eating my', 'eat my', 'eats my', 'bite', 'a sip',
      'just a sip', 'taste', 'can i try', 'try my', 'tried my', 'sandwich', 'burger', 'my wrap',
      'half of my', 'half my', 'my drink', 'milkshake', 'mouthful',
    ],
    damning: [
      `They asked for "a bite". I got back a crescent moon.`,
      `They said "just to taste it" and tasted it all the way to the middle.`,
      'I handed over a sandwich. What came back was a souvenir of a sandwich.',
    ],
    accuseYou: [
      'You asked for one bite of my sandwich and handed me back the outline of a sandwich.',
      `You said "just a sip" and then I heard the straw hit the bottom.`,
    ],
  },
  {
    id: 'food-slice',
    cat: 'food',
    chip: 'Took the last slice',
    thing: 'the last slice',
    charge: 'Unlawful Annexation of the Last Slice',
    statute: 'Pizza Convention art.8 — the last slice must be offered to the room, out loud, before it is touched.',
    keywords: [
      'ate my', 'ate all my', 'ate half my', 'eating my', 'eat my', 'eats my', 'last slice', 'slice',
      'pizza', 'last one', 'last piece', 'last bit', 'the last of', 'biscuit', 'biscuits', 'cookie',
      'cookies', 'cake', 'dumpling', 'dumplings', 'doughnut', 'donut', 'last chocolate',
    ],
    damning: [
      `There was no "does anyone want this?" There was only the sound of chewing.`,
      'They took it while I was fetching napkins. For everyone. Including them.',
      "They'd had four. I'd had two. The numbers were right there on the table.",
    ],
    accuseYou: [
      `You took the last slice without saying "anyone want this?" We have a ritual for a reason.`,
      'I went to get napkins for the table. I came back to an empty box and you, chewing.',
    ],
  },
  {
    id: 'food-leftovers',
    cat: 'food',
    chip: 'Ate my labelled leftovers',
    thing: 'the leftovers',
    charge: 'Burglary of a Clearly Labelled Tub',
    statute: `Fridge Code s.12 — a name on a lid is a fence. "I thought it was communal" is not a gate.`,
    keywords: [
      'ate my', 'ate all my', 'ate half my', 'eating my', 'eat my', 'eats my', 'leftover', 'leftovers',
      'from the fridge', 'in the fridge', 'label', 'labelled', 'labeled', 'my name on', 'my lunch',
      'pasta', 'curry', 'takeaway', 'takeout', 'yoghurt', 'yogurt', 'was saving', 'saving it',
      'saving for',
    ],
    damning: [
      'The tub had my name on it. In capitals. Underlined. They ate around the label.',
      'They washed the tub and put it back empty, like tidying up a crime scene.',
      `Their defence was "I thought it was communal." It said my name on the lid.`,
    ],
    accuseYou: [
      'My name was on the lid in capitals. You ate it anyway, at 11pm, standing at the fridge.',
      'I thought about that pasta all day. You thought about it for nine seconds.',
    ],
  },
  {
    id: 'food-mix',
    cat: 'food',
    chip: 'Picked out all the good bits',
    thing: 'the snack mix',
    charge: 'Strip-Mining a Shared Snack Bowl',
    statute: 'Shared Bowl Treaty art.2 — the mix shall be eaten as mixed. No prospecting.',
    keywords: [
      'ate my', 'ate all my', 'ate half my', 'eating my', 'eat my', 'eats my', 'good bits', 'best bits',
      'best ones', 'good ones', 'picked out', 'picked all', 'snack mix', 'trail mix', 'the mix',
      'the nuts', 'cashew', 'cashews', 'peanuts', 'raisin', 'raisins', 'the bowl', 'sweets', 'candy',
      'chocolates', 'popcorn', 'crisps', 'toppings', 'snack', 'snacks',
    ],
    damning: [
      'It began the evening as a mix. It is now a bowl of raisins.',
      `They said "I'm just having a few" while visibly digging.`,
      'Every chocolate one is gone. The raisins were left behind as a message.',
    ],
    accuseYou: [
      'There were cashews in that mix. Past tense. You were seen digging.',
      `You handed me a bowl of only raisins and said "there's loads left."`,
    ],
  },

  // ------------------------- LATE -------------------------
  {
    id: 'late-shower',
    cat: 'late',
    chip: `"On my way" from the shower`,
    thing: `the "on my way" text`,
    charge: 'Perjury in a Towel',
    statute: `Punctuality Act s.1 — "on my way" requires, at minimum, both shoes and a closed front door.`,
    keywords: [
      'on my way', 'omw', 'shower', 'leaving now', 'just leaving', 'left yet', 'still at home',
      'out the door', 'setting off', 'on the way', "hadn't left", 'not left yet',
    ],
    damning: [
      `They texted "on my way" at 7:02pm. In the voice note that followed, I could hear the shower.`,
      `They sent "omw", then four minutes later asked the group what they should wear.`,
      'Their location was shared. It did not move for forty minutes. It was their bathroom.',
    ],
    accuseYou: [
      `You texted "on my way". I rang you. It echoed. Only bathrooms echo like that.`,
      `You said "leaving now" at 7:02. At 7:20 you asked me what the dress code was.`,
    ],
  },
  {
    id: 'late-five',
    cat: 'late',
    chip: `"5 mins away" (was not)`,
    thing: 'the five minutes',
    charge: 'Counterfeiting Five Minutes',
    statute: 'Punctuality Act s.5 — five minutes shall contain five minutes.',
    keywords: [
      '5 mins', 'five mins', '2 mins', 'two mins', '10 mins', 'ten mins', 'mins away', 'minutes away',
      'said 5 minutes', 'said five minutes', 'said two minutes', 'more minutes', 'nearly there',
      'almost there', 'around the corner', 'round the corner', 'be there in', 'minutes late', 'mins late',
      'hour late', 'always late', 'was late', 'is late', 'so late', 'late again', 'late to', 'late for',
      'running late', 'turned up late', 'showed up late', 'arrived late', 'lateness', 'kept me waiting',
    ],
    damning: [
      `They said "5 mins" at 6:30, at 6:45 and at 7:10. It was the same five minutes.`,
      `"Just around the corner." Which corner? No corner is forty minutes long.`,
      `They said "nearly there" from a train that had not yet left the station.`,
    ],
    accuseYou: [
      `You were "two minutes away" for half an hour. I would like to see these minutes.`,
      `You said "just around the corner." I walked round every corner. You were on none of them.`,
    ],
  },
  {
    id: 'late-coming',
    cat: 'late',
    chip: `Yelled "coming!" (wasn't)`,
    thing: 'the wait outside',
    charge: `Fraudulent Shout of "Coming!"`,
    statute: `Punctuality Act s.9 — "coming!" may be shouted only while moving towards the door.`,
    keywords: [
      'coming!', 'yelled coming', 'shouted coming', 'said coming', 'not ready', "wasn't ready",
      'wasnt ready', 'getting ready', 'basically ready', 'waiting outside', 'i was outside',
      'waited outside', 'pick them up', 'picked them up', 'doorbell', 'one sec', 'two secs', 'hairdryer',
      'waiting in the car',
    ],
    damning: [
      `I texted "outside". They replied "coming!" Then I heard a hairdryer start.`,
      `They said "come up for a second." I was there 35 minutes. I watered a plant.`,
      `They opened the door holding one sock and said "I'm basically ready."`,
    ],
    accuseYou: [
      `I said "I'm outside." You said "coming!" I then sat through two full songs and the news.`,
      `You opened the door with one shoe on and the words "I'm basically ready."`,
    ],
  },
  {
    id: 'late-alarm',
    cat: 'late',
    chip: 'Overslept. Again.',
    thing: 'the alarm',
    charge: 'Contempt of Alarm',
    statute: 'Punctuality Act s.2 — snooze may be pressed twice. A ninth press is a decision.',
    keywords: [
      'overslept', 'oversleep', 'slept in', 'slept through', 'still asleep', 'was asleep', 'fell asleep',
      'alarm', 'alarms', 'snooze', 'snoozed', 'just woke up', 'woke up late', 'napping', 'a nap',
      'still in bed', 'lie in',
    ],
    damning: [
      'They set six alarms. They defeated all six.',
      `Their "sorry, just woke up" arrived at the exact minute we had agreed to meet.`,
      `They said they were "resting their eyes". It was 2pm. We had tickets.`,
    ],
    accuseYou: [
      `Your "sorry just woke up" arrived at the precise minute we were due to meet.`,
      "You set six alarms and beat every one. I'd be impressed if I weren't standing outside.",
    ],
  },
  {
    id: 'late-table',
    cat: 'late',
    chip: 'So late we lost the table',
    thing: 'the table',
    charge: 'Reckless Endangerment of a Booking',
    statute: 'Reservations Order r.4 — a booking is held for fifteen minutes; a grudge, somewhat longer.',
    keywords: [
      'lost the table', 'lost our table', 'we lost the', 'so late we', 'our table', 'table for',
      'gave away our', 'booking', 'reservation', 'booked for', 'made us miss', 'miss the start',
      'missed the start', 'missed the beginning', 'missed the opening', 'missed the first',
      'missed the trailers', 'missed the train', 'missed the film', 'missed the movie', 'missed the bus',
      'missed kick',
    ],
    damning: [
      `The booking was for 7:30. They arrived at 8:15 and said "ooh, is it busy?"`,
      'I held a table for six on my own for half an hour. I ordered bread to look occupied.',
      `The waiter asked "is your friend still coming?" three times, each time more gently.`,
    ],
    accuseYou: [
      'The table was booked for 7:30. You arrived at 8:10 with a long story about a bus.',
      `You left me alone at a table for six for half an hour. The waiter started calling me "champ".`,
    ],
  },

  // ----------------------- BORROWED -----------------------
  {
    id: 'borrowed-charger',
    cat: 'borrowed',
    chip: 'Had my charger since March',
    thing: 'the charger',
    charge: 'Unlawful Detention of a Charger',
    statute: 'Lending Act s.2 — a "quick borrow" ends when the battery is full.',
    keywords: [
      'charger', 'charging cable', 'phone cable', 'my cable', 'usb', 'adapter', 'adaptor', 'power bank',
      'since march',
    ],
    damning: [
      `They borrowed it "for five minutes" in March. It has since had a birthday.`,
      'I spotted my charger in the background of their photo. It looked settled.',
      `When I asked, they said "oh, is this one yours?" It has my initials on it.`,
    ],
    accuseYou: [
      'You borrowed my charger in March. It lives with you now. It has a favourite socket.',
      `I asked for my charger back and you said "which one?" There should only be one.`,
    ],
  },
  {
    id: 'borrowed-hoodie',
    cat: 'borrowed',
    chip: 'Still wearing my hoodie',
    thing: 'the hoodie',
    charge: 'Adverse Possession of a Hoodie',
    statute: 'Lending Act s.6 — a hoodie lent for one cold evening is still lent in the spring.',
    keywords: [
      'hoodie', 'jumper', 'sweater', 'sweatshirt', 'fleece', 'cardigan', 'my jacket', 'wearing my',
      'wore my', 'wears my',
    ],
    damning: [
      'They were cold in October. It is now spring. They are still in my hoodie.',
      'They wore it to my birthday. I complimented it before I realised.',
      `They said "it's basically mine now." That is not how any of this works.`,
    ],
    accuseYou: [
      `You wore my hoodie to my own house and said "what, this old thing?" It's MY old thing.`,
      'I lent you a hoodie for one cold walk home. That walk has now lasted five months.',
    ],
  },
  {
    id: 'borrowed-book',
    cat: 'borrowed',
    chip: 'Never gave my book back',
    thing: 'the book',
    charge: 'Holding a Paperback Without Trial',
    statute: 'Lending Act s.11 — a borrowed book must be read, returned, or at the very least moved.',
    keywords: [
      'my book', 'the book', 'a book', 'my books', 'novel', 'paperback', 'hardback', 'bookmark',
      'library book', 'never read it',
    ],
    damning: [
      "They've had it for two years. The bookmark is on page 9.",
      'It is propping up their lamp. I saw it. My book is furniture now.',
      `They said "I'm really getting into it." The bookmark says otherwise.`,
    ],
    accuseYou: [
      "You've had my book for two years and the bookmark is on page 9. Release it.",
      'My book is holding up your lamp. I recognised the spine.',
    ],
  },
  {
    id: 'borrowed-pen',
    cat: 'borrowed',
    chip: 'Walked off with my pen',
    thing: 'the good pen',
    charge: 'Petty Larceny of the Good Pen',
    statute: 'Stationery Ordinance s.1 — everyone knows which pen is the good pen. It does not leave the room.',
    keywords: [
      'my pen', 'the pen', 'a pen', 'good pen', 'pencil', 'biro', 'stationery', 'highlighter', 'pocketed',
      'walked off with',
    ],
    damning: [
      'They asked to borrow a pen. It went into a pocket. The pocket left.',
      'It was the good pen. They knew. Everybody knows the good pen.',
      'I now own nine bad pens and one memory.',
    ],
    accuseYou: [
      'You borrowed my good pen to sign one thing, and then you and the pen left together.',
      'I have seen my pen in your bag. It did not look like it was there against its will.',
    ],
  },
  {
    id: 'borrowed-lid',
    cat: 'borrowed',
    chip: 'Returned my tub with no lid',
    thing: 'the lid',
    charge: 'Separating a Tub From Its Lid',
    statute: 'Lending Act s.14 — the tub comes home. Washed. With its own lid.',
    keywords: [
      'the lid', 'no lid', 'without the lid', 'without its lid', 'lids', 'my tub', 'food tub',
      'plastic tub', 'my container', 'food container', 'lunchbox', 'lunch box', 'baking tray',
      'casserole dish',
    ],
    damning: [
      'I sent them home with soup. The tub came back four months later. Alone.',
      'The lid they returned is not my lid. It fits nothing I own. It is a stranger.',
      `They said "lids just sort of go." Lids do not go. Lids are taken.`,
    ],
    accuseYou: [
      'I gave you soup in good faith. The tub came home without its lid. They were a pair.',
      'You returned my tub with a lid that fits nothing in my kitchen. Whose lid is this?',
    ],
  },

  // ------------------------ TEXTING ------------------------
  {
    id: 'texting-read',
    cat: 'texting',
    chip: 'Left me on read',
    thing: 'the unanswered message',
    charge: 'Reading With Intent to Ignore',
    statute: 'Correspondence Act s.2 — to be seen is to be owed.',
    keywords: [
      'on read', 'left on seen', 'seen at', 'saw my message', 'read my message', "didn't reply",
      'didnt reply', 'never replied', 'never replies', 'no reply', "hasn't replied", 'not replied',
      "won't reply", "doesn't reply", 'ignored my', 'ignoring my', 'ignores my', 'ghosted', 'ghosting',
      'text back', 'texted back', 'no response', 'aired me', 'unanswered',
    ],
    damning: [
      'Seen at 9:42pm. It is now a different month.',
      "They didn't reply to me, but they did post a photo of some soup.",
      `They were "typing..." for four minutes. Then nothing. I waited like a dog at a window.`,
    ],
    accuseYou: [
      'You saw my message at 9:42pm. I know, because it told me. Then: silence.',
      `You didn't reply to me, but you did find time to "like" a picture of a sandwich.`,
    ],
  },
  {
    id: 'texting-k',
    cat: 'texting',
    chip: `Replied "k"`,
    thing: `the "k"`,
    charge: 'Assault With a Single Letter',
    statute: 'Correspondence Act s.5 — a reply shall contain at least one vowel.',
    keywords: [
      'replied k', 'replied "k"', 'just k', 'just "k"', 'said k', 'said "k"', 'sent k', 'sent "k"', '"k"',
      'one letter', 'one word', 'one-word', 'thumbs up', 'thumbs-up', 'dry text', 'dry reply',
      'replied ok', 'just ok', 'replied "ok"', 'replied nice', 'short reply', 'blunt',
    ],
    damning: [
      `I sent four paragraphs. They sent "k". Not even the full "ok".`,
      'I wrote from the heart. They replied with a thumbs up.',
      `They answered my good news with "nice". Lower case. No exclamation mark.`,
    ],
    accuseYou: [
      `I sent you four paragraphs. You sent back one letter. The letter was "k".`,
      `I told you my good news and you replied "nice". No exclamation mark. Nothing.`,
    ],
  },
  {
    id: 'texting-voice',
    cat: 'texting',
    chip: '7-minute voice note',
    thing: 'the voice note',
    charge: 'Podcasting Without a Licence',
    statute: "Correspondence Act s.8 — any voice note over two minutes is a broadcast and needs the listener's consent.",
    keywords: [
      'voice note', 'voice message', 'voicenote', 'voice memo', 'voicemail', 'minute voice',
      'minute audio', 'audio message', 'podcast', 'long story short', 'rambling', 'rambled',
    ],
    damning: [
      `Seven minutes, eleven seconds. The answer to my question was "yes".`,
      `It begins "okay so, long story short." It is not short.`,
      'At minute four they order a coffee. I heard the entire transaction.',
    ],
    accuseYou: [
      `You sent me a seven-minute voice note. The information in it was "see you at 8".`,
      `Your voice note had an interval. You said "hang on" and I listened to a door.`,
    ],
  },
  {
    id: 'texting-burst',
    cat: 'texting',
    chip: 'One thought, 14 texts',
    thing: 'the fourteen texts',
    charge: 'Disturbing the Peace (14 Counts)',
    statute: 'Correspondence Act s.3 — one thought, one message, one buzz.',
    keywords: [
      '14 texts', 'fourteen texts', 'one thought', 'separate texts', 'separate messages',
      'one word at a time', 'blowing up my phone', 'blew up my phone', 'spam', 'notifications', 'buzzing',
      'buzzed', 'double text', 'triple text', 'too many texts', 'too many messages', 'texts in a row',
      'messages in a row', 'memes',
    ],
    damning: [
      'My phone buzzed fourteen times. It was one sentence, delivered in pieces.',
      `"hey" / "so" / "quick q" / "actually" / "nvm". That was the entire message.`,
      'I was somewhere quiet. My pocket sounded like a wasp in a jar.',
    ],
    accuseYou: [
      `You sent "hey", "so", "quick question", "actually" and "never mind". Five buzzes. No content.`,
      'My phone buzzed fourteen times in a silent room. It was you, sending one sentence.',
    ],
  },
  {
    id: 'texting-poll',
    cat: 'texting',
    chip: 'Ignores the group poll',
    thing: 'the poll',
    charge: 'Loitering Near a Poll Without Voting',
    statute: 'Group Chat Charter art.6 — silence on a poll counts as volunteering to book it.',
    keywords: [
      'poll', 'rsvp', "didn't vote", 'never voted', "hasn't voted", 'which day', "didn't answer",
      "hasn't answered", 'never answers', 'when are you free', 'availability',
    ],
    damning: [
      'The poll has been open for nine days. They have been online for all nine.',
      'They reacted to the poll with a laughing face. That is not a date.',
      'Seven of us voted. They sent a video of a goat instead.',
    ],
    accuseYou: [
      'The poll had two options and you have had nine days. You sent a video of a goat.',
      `Everyone has voted on a date except you. You have, however, been "active now".`,
    ],
  },

  // ------------------------ SPOILERS ------------------------
  {
    id: 'spoilers-finale',
    cat: 'spoilers',
    chip: 'Spoiled the finale',
    thing: 'the finale',
    charge: 'Spoiling in the First Degree',
    statute: `Spoiler Act s.1 — "have you seen it yet?" must be followed by a pause long enough to answer.`,
    keywords: [
      'spoil', 'spoiled', 'spoilt', 'spoiler', 'spoilers', 'spoiling', 'finale', 'the ending',
      'how it ends', 'who dies', 'who died', 'last episode', 'final episode', 'told me what happens',
      'what happens at the end',
    ],
    damning: [
      `I said "don't tell me anything." They said "I won't. But when the boat sinks —"`,
      `They asked "have you seen it yet?" and did not wait for the answer.`,
      `They said "no spoilers, but bring tissues for episode six." That is a spoiler.`,
    ],
    accuseYou: [
      `I said "I'm on episode four." You said "oh, so before the lighthouse burns down."`,
      `You said "no spoilers" and then acted out the last scene with your hands.`,
    ],
  },
  {
    id: 'spoilers-ahead',
    cat: 'spoilers',
    chip: 'Watched ahead without me',
    thing: 'the episode',
    charge: 'Unauthorised Solo Viewing',
    statute: 'Co-Viewing Treaty art.1 — a series begun together is finished together, or not at all.',
    keywords: [
      'spoil', 'spoiled', 'spoilt', 'spoiler', 'spoilers', 'spoiling', 'watched ahead', 'watch ahead',
      'watching ahead', 'ahead without me', 'watched it without me', 'watched without me', 'our show',
      'next episode', 'binge', 'binged', 'skipped ahead', 'carried on watching', 'kept watching',
      'watched the rest',
    ],
    damning: [
      `It was OUR show. I came back to "Resume episode 9". We were on episode 6.`,
      'They laughed at a joke half a second before it happened.',
      `They said "I only had it on in the background." For three episodes.`,
    ],
    accuseYou: [
      `We were on episode 6. Your screen now says "Resume episode 9". Explain the gap.`,
      "You laughed before the joke. You've seen it. You've seen it without me.",
    ],
  },
  {
    id: 'spoilers-score',
    cat: 'spoilers',
    chip: 'Told me the score',
    thing: 'the score',
    charge: 'Broadcasting a Result Without Consent',
    statute: `Spoiler Act s.4 — the words "I'm recording it" place the entire group chat under oath.`,
    keywords: [
      'spoil', 'spoiled', 'spoilt', 'spoiler', 'spoilers', 'spoiling', 'the score', 'final score',
      'the result', 'who won', 'recording it', 'recorded it', 'the match', 'the game', 'the race',
      'cup final', 'the winner', 'watching it later', 'watch it later', 'what a goal',
    ],
    damning: [
      `I said "I'm watching it later." They texted "WHAT A GOAL" to the whole group.`,
      `They said "I won't say who won, but you'll be happy." So now I know who won.`,
      `I had muted everything. They rang me. To say "did you SEE that?"`,
    ],
    accuseYou: [
      `I said I was recording it. You texted "WOW", then "sorry", then the actual score.`,
      `You said "I won't tell you who won, but you'll like it." That is telling me who won.`,
    ],
  },
  {
    id: 'spoilers-twist',
    cat: 'spoilers',
    chip: 'Guessed the twist out loud',
    thing: 'the twist',
    charge: 'Reckless Deduction During a Film',
    statute: 'Spoiler Act s.9 — theories are to be kept in the mouth until the credits.',
    keywords: [
      'spoil', 'spoiled', 'spoilt', 'spoiler', 'spoilers', 'spoiling', 'guess', 'guessed', 'guessing',
      'the twist', 'plot twist', 'the killer', 'the murderer', 'theory', 'theories', 'called it',
      'predicted', 'whodunnit', 'whodunit', 'mystery', "it's him", "it's her", 'worked it out',
      'figured it out',
    ],
    damning: [
      `Ten minutes in, they said "it's the gardener." It was the gardener.`,
      `At the credits they said "called it." Yes. Out loud. At minute ten. We remember.`,
      'They paused it to explain their theory. Their theory was the plot.',
    ],
    accuseYou: [
      `Ten minutes in you said "it's the gardener." It was the gardener. I had 80 minutes left.`,
      "You paused the film to present a theory. The theory was correct. That's worse.",
    ],
  },
  {
    id: 'spoilers-bit',
    cat: 'spoilers',
    chip: `"Ooh, watch this bit"`,
    thing: 'the good bit',
    charge: "Unlicensed Director's Commentary",
    statute: 'Spoiler Act s.7 — nobody may announce a good bit in advance of the good bit.',
    keywords: [
      'spoil', 'spoiled', 'spoilt', 'spoiler', 'spoilers', 'spoiling', 'this bit', 'watch this',
      'wait for it', 'seen it before', 'rewatch', 'here it comes', 'quoting', 'quotes along',
      'says the lines', 'mouths the lines', 'favourite part', 'favorite part', 'good bit', 'best bit',
      'this part',
    ],
    damning: [
      `They said "watch this bit" eleven times. It is all bits. That is what a film is.`,
      `During the funeral scene they whispered "don't worry, he's fine."`,
      'They mouthed the lines half a second early, while looking at me.',
    ],
    accuseYou: [
      `You said "ooh, this is the bit" before every single bit. I never got to find one myself.`,
      `In the funeral scene you whispered "don't worry, he's fine." I was enjoying worrying.`,
    ],
  },

  // ------------------------- HOME -------------------------
  {
    id: 'home-soak',
    cat: 'home',
    chip: `"Soaking" since Sunday`,
    thing: 'the pan',
    charge: 'Fraudulent Soaking',
    statute: 'Sink Act s.2 — soaking is a process, not an address.',
    keywords: [
      'soak', 'soaking', 'soaked', 'since sunday', 'the dishes', 'dirty dishes', 'washing up', 'wash up',
      'the pan', 'frying pan', 'saucepan', 'the sink', 'dishwasher', 'cutlery', "didn't wash",
      'never washes', 'dirty plates', 'crumbs',
    ],
    damning: [
      `The pan has been "soaking" since Sunday. It is not soaking. It has retired.`,
      `They said "it needs to soak." It was a spoon.`,
      'The water in that pan now has a surface. The surface has a colour.',
    ],
    accuseYou: [
      `Your pan has been "soaking" since Sunday. At this point it is a pond.`,
      `You told me a spoon "needed to soak". A spoon. Overnight.`,
    ],
  },
  {
    id: 'home-roll',
    cat: 'home',
    chip: 'Left the empty toilet roll',
    thing: 'the empty roll',
    charge: 'Leaving the Scene of an Empty Roll',
    statute: 'Bathroom Code s.1 — whoever finishes the roll replaces the roll. One square is not a roll.',
    keywords: [
      'loo roll', 'toilet roll', 'toilet paper', 'loo paper', 'bog roll', 'empty roll', 'the roll',
      'empty tube',
    ],
    damning: [
      'They left one square on the roll. One. As a legal technicality.',
      'The new roll was balanced on top of the old tube. The tube remains.',
      "The spare rolls are one arm's length away. I measured. With my arm.",
    ],
    accuseYou: [
      "You left a single square on the roll so that, technically, you didn't finish it.",
      'You balanced the new roll on top of the empty tube. That is not replacing. That is stacking.',
    ],
  },
  {
    id: 'home-thermostat',
    cat: 'home',
    chip: 'Touched the thermostat',
    thing: 'the thermostat',
    charge: 'Unilateral Climate Change',
    statute: 'Heating Accord art.3 — the dial is set by treaty. A blanket is the first resort.',
    keywords: [
      'thermostat', 'heating', 'the heat', 'heater', 'temperature', 'radiator', 'air con', 'aircon',
      'air conditioning', 'too hot', 'too warm', 'too cold', 'freezing', 'boiling', 'the dial',
      'window open', 'opened the window', 'turned it up',
    ],
    damning: [
      'I left it on a sensible number. I came home to a greenhouse and a person in shorts.',
      'They turn the heating up and then open a window. We are warming the street.',
      "They moved it one notch a day, hoping I wouldn't notice. I noticed on day one.",
    ],
    accuseYou: [
      'The heating was on a sensible number. You turned it to "tropical" and put on shorts.',
      'You turned the heating up and then opened a window. We are now heating the outdoors.',
    ],
  },
  {
    id: 'home-mug',
    cat: 'home',
    chip: 'Used my mug',
    thing: 'the mug',
    charge: "Joyriding in Another Person's Mug",
    statute: 'Cupboard Code s.4 — every home has The Mug. Everybody knows which one it is.',
    keywords: [
      'my mug', 'the mug', 'a mug', 'mugs', 'my cup', 'favourite cup', 'favorite cup', 'my glass',
    ],
    damning: [
      'There are eleven mugs in that cupboard. They chose mine. They always choose mine.',
      'I found it on their desk with the teabag still in. It had been there some time.',
      `They said "it's just a mug." It is not just a mug. It has a handle I trust.`,
    ],
    accuseYou: [
      'There are eleven mugs in the cupboard. You looked at all eleven and picked mine.',
      'I found my mug in your room. It had been there long enough to grow a ring.',
    ],
  },
  {
    id: 'home-bin',
    cat: 'home',
    chip: 'Keeps stacking the full bin',
    thing: 'the bin',
    charge: 'Building a Bin Tower Without a Permit',
    statute: 'Bin Law s.1 — whoever places the item that does not fit takes the bag out.',
    keywords: [
      'the bin', 'bins', 'bin bag', 'bin day', 'full bin', 'trash', 'rubbish', 'garbage', 'recycling',
      'take it out', 'take out the', 'took out the', 'overflowing',
    ],
    damning: [
      'The bin was full. They balanced a banana skin on top like the last block in a tower.',
      `They pushed it all down with one foot and said "loads of room."`,
      `They said "I took it out last time." Last time was a different season.`,
    ],
    accuseYou: [
      'The bin was full. You balanced a pizza box on it like you were finishing a sculpture.',
      `You pressed the rubbish down with your foot and announced there was "loads of room".`,
    ],
  },

  // ------------------------- VIBES -------------------------
  {
    id: 'vibes-aux',
    cat: 'vibes',
    chip: 'Hijacked the aux',
    thing: 'the aux',
    charge: 'Seizing the Aux Without a Mandate',
    statute: 'Aux Act s.1 — the queue is a democracy. "Trust me" is not a vote.',
    keywords: [
      'aux', 'playlist', 'the queue', 'queued', 'my song', 'songs', 'skipped', 'skips', 'the speaker',
      'the music', 'bluetooth', 'changed the song', 'the remote', 'changed the channel',
    ],
    damning: [
      `They skipped my song at the good bit to play something "we HAVE to hear".`,
      'They queued eleven songs in a row. Mine is now scheduled for Thursday.',
      `They said "trust me" and put on a nine-minute live version.`,
    ],
    accuseYou: [
      'You skipped my song 40 seconds in to play a nine-minute live version of yours.',
      `You said "trust me" and took the aux. We did trust you. That was our mistake.`,
    ],
  },
  {
    id: 'vibes-dinner',
    cat: 'vibes',
    chip: `"I don't mind", vetoed all`,
    thing: 'the dinner decision',
    charge: 'Obstruction of Dinner',
    statute: `Decisions Act s.1 — whoever says "I don't mind" has waived the right to mind.`,
    keywords: [
      "don't mind", 'dont mind', "i'm easy", 'im easy', 'whatever you want', 'veto', 'vetoed', 'vetoes',
      "can't decide", 'cant decide', "couldn't decide", "won't decide", 'where to eat', 'indecisive',
      "anything's fine", 'anything is fine', 'up to you', 'dunno', 'fussy', 'you choose', 'you pick',
    ],
    damning: [
      `They said "I'm easy, you pick." I picked five places. All five were "hmm, not that."`,
      `They said "anything's fine" and then made a noise at noodles.`,
      `We stood outside for 25 minutes. Their only contribution was the word "dunno".`,
    ],
    accuseYou: [
      `You said "I don't mind, you choose." I chose five times. You minded five times.`,
      `You said "anything's fine" and then turned down noodles like they'd wronged you.`,
    ],
  },
  {
    id: 'vibes-shotgun',
    cat: 'vibes',
    chip: 'Stole shotgun',
    thing: 'the front seat',
    charge: 'Shotgun Fraud (Called It Indoors)',
    statute: 'Front Seat Rules r.1 — shotgun is called outdoors, in sight of the car, on the day.',
    keywords: [
      'shotgun', 'front seat', 'passenger seat', 'window seat', 'best seat', 'dibs', 'my seat',
      'the good chair', 'my spot',
    ],
    damning: [
      "They called shotgun from inside the house. The car wasn't even visible.",
      'I called it fair and square. They simply got in, as if the law were a suggestion.',
      'They called shotgun on Tuesday. For Saturday. By text.',
    ],
    accuseYou: [
      'You called shotgun on Tuesday, by text, for a journey on Saturday. Inadmissible.',
      'I called shotgun in sight of the car. You just walked faster. That is not a legal system.',
    ],
  },
  {
    id: 'vibes-lyrics',
    cat: 'vibes',
    chip: 'Wrong lyrics, full volume',
    thing: 'the lyrics',
    charge: 'Confident Forgery of a Chorus',
    statute: 'Karaoke Statute s.3 — volume shall not exceed certainty.',
    keywords: [
      'lyrics', 'wrong words', 'singing', 'sings', 'sang', 'the chorus', 'karaoke', 'humming', 'hummed',
      'whistling', 'whistles', 'out of tune', 'off key', 'full volume',
    ],
    damning: [
      'Wrong words. Full volume. Eyes closed. They pointed at me on the chorus.',
      'They have sung it wrong for years. Last week they corrected ME.',
      "They don't know the verses, so they sing the chorus again, but quieter.",
    ],
    accuseYou: [
      'You sang the wrong words at full volume and then pointed at me as if I were next.',
      "You don't know the verse, so you hummed it with total confidence. Humming is not a verse.",
    ],
  },
  {
    id: 'vibes-film',
    cat: 'vibes',
    chip: 'Talked through the film',
    thing: 'the film',
    charge: 'Heckling a Film That Cannot Hear You',
    statute: `Quiet Enjoyment Act s.2 — "wait, who's that?" may be asked once per film.`,
    keywords: [
      'talked through', 'talks through', 'talking through', 'talked during', 'talks during',
      'talking during', 'through the film', 'through the movie', 'during the film', 'during the movie',
      'cinema', "who's that", 'whos that', 'whispering', 'whispered', 'on their phone', 'asking questions',
      'kept asking',
    ],
    damning: [
      `They asked "wait, who's that?" about the main character. In the final act.`,
      'They looked at their phone for ten minutes, then asked what they had missed.',
      `They said "this is a bit slow" during the only quiet scene.`,
    ],
    accuseYou: [
      `You asked "wait, who's that?" It was the main character. We were ninety minutes in.`,
      'You were on your phone for ten minutes, then asked me to explain the plot. Loudly.',
    ],
  },

  // ------------------------ PROMISES ------------------------
  {
    id: 'promises-cancel',
    cat: 'promises',
    chip: 'Cancelled last minute',
    thing: 'the cancelled plan',
    charge: 'Aggravated Flaking (Shoes Were On)',
    statute: 'Plans Act s.1 — once the other party has shoes on, the plan is binding.',
    keywords: [
      'cancel', 'cancelled', 'canceled', 'cancelling', 'cancels', 'bailed', 'bail on', 'flake', 'flaked',
      'flakes', 'flaky', 'last minute', 'last-minute', 'rain check', 'raincheck', 'stood me up',
      'something came up', "can't make it", 'cant make it', 'no show', 'no-show', 'pulled out',
      'dropped out',
    ],
    damning: [
      'They cancelled at 6:55 for a 7:00 plan. I was on the bus. I waved at their street.',
      `The text said "so sorry, something came up." The something was their sofa.`,
      "It's the third time. I had put on real shoes.",
    ],
    accuseYou: [
      'You cancelled at 6:55 for a 7pm plan. I was already wearing outdoor shoes.',
      `You said "something came up." I have since learned that the something was a blanket.`,
    ],
  },
  {
    id: 'promises-hangout',
    cat: 'promises',
    chip: `"We should hang out" x14`,
    thing: 'the hangout',
    charge: 'Issuing Plans With No Intent to Supply',
    statute: `Plans Act s.6 — "we should hang out" must be followed by an actual day within the same breath.`,
    keywords: [
      'hang out', 'hangout', 'we should', 'catch up', 'coffee sometime', "let's do", 'lets do',
      'do this again', 'never happens', 'get together', 'meet up', 'x14', 'sometime soon',
      'one of these days',
    ],
    damning: [
      `They have said "we should hang out" fourteen times. I have the dates. None of them are dates.`,
      `I replied "great, when?" They liked the message.`,
      `They said "let's do something soon!" in March. Of last year.`,
    ],
    accuseYou: [
      `You've said "we should hang out" fourteen times. I said "when?" You liked the message.`,
      `You said "soon!" eight months ago. I would like the court to define "soon".`,
    ],
  },
  {
    id: 'promises-ice',
    cat: 'promises',
    chip: 'Promised to bring ice',
    thing: 'the ice',
    charge: 'Dereliction of Ice Duty',
    statute: 'Party Provisions Act s.2 — the one job is the one job.',
    keywords: [
      'the ice', 'bring ice', 'bringing ice', 'brought ice', 'bag of ice', 'forgot the ice', 'ice cubes',
      'get ice', 'buy ice',
    ],
    damning: [
      'They had one job. The job was ice. They arrived with a single lemon.',
      `They wrote "ice: sorted" in the group, with a thumbs up. I have looked. It was not sorted.`,
      'We cooled the drinks in the sink, with cold water and hope.',
    ],
    accuseYou: [
      'You had one job and the job was ice. You turned up with a lemon and a smile.',
      `You wrote "ice: sorted" in the group chat. I have checked. It was never sorted.`,
    ],
  },
  {
    id: 'promises-photos',
    cat: 'promises',
    chip: `"I'll send the photos"`,
    thing: 'the photos',
    charge: `Failure to Send the Photos "Tonight"`,
    statute: `Plans Act s.9 — "I'll send them tonight" refers to the night on which it is said.`,
    keywords: [
      'photos', 'the photo', 'the pics', 'those pics', 'pictures', 'the album', 'the videos',
    ],
    damning: [
      `"I'll send them tonight." That was the beach trip. We have since had winter.`,
      'They sent one photo. I am blinking in it.',
      `I have asked five times. Each time: "oh yeah! Tonight." Tonight never comes.`,
    ],
    accuseYou: [
      `You said "I'll send the photos tonight." That was the beach. It has since snowed.`,
      'You took two hundred photos and sent me one. I am mid-blink in it.',
    ],
  },
  {
    id: 'promises-move',
    cat: 'promises',
    chip: `"I'll help you move"`,
    thing: 'the move',
    charge: 'Desertion on Moving Day',
    statute: 'Plans Act s.12 — an offer to help carry things is enforceable up every flight of stairs.',
    keywords: [
      'help me move', 'help you move', 'helping me move', 'moving day', 'moving house', 'moving flat',
      'moving in', 'moving out', 'my move', 'the move', 'boxes', 'the sofa', 'flat-pack',
    ],
    damning: [
      `They said "of course I'll help you move!" On the day: "wait, is it today today?"`,
      'They arrived as the last box went in, and asked whether there was pizza.',
      'They carried one lamp. They have mentioned the lamp six times since.',
    ],
    accuseYou: [
      'You promised to help me move. You arrived as the last box went in and asked about pizza.',
      `You carried one lamp up one flight of stairs and now call it "helping me move".`,
    ],
  },
];

/** Short tab labels (max 10 chars). */
export const CAT_LABEL: Record<CrimeCat, string> = {
  food: 'Snacks',
  late: 'Lateness',
  borrowed: 'Borrowing',
  texting: 'Texting',
  spoilers: 'Spoilers',
  home: 'House',
  vibes: 'Vibes',
  promises: 'Promises',
};

/** The pompous name of the division of the court that hears each kind of case. */
export const CAT_DIVISION: Record<CrimeCat, string> = {
  food: 'Snack Division',
  late: 'Bureau of Chronology',
  borrowed: 'Office of Outstanding Loans',
  texting: 'Registry of Read Receipts',
  spoilers: 'Spoiler Protection Unit',
  home: 'Court of Common Areas',
  vibes: 'Atmospheric Crimes Unit',
  promises: 'Chamber of Broken Plans',
};

/**
 * OPTIONAL helper (not in the original brief): category-level stems for free-typed crimes that match
 * no preset. Lets the engine pick the right division / sentence pool while still using GENERIC wording.
 * Written to be safe with plain substring matching (no stem here is hiding inside an unrelated word).
 */
export const CAT_KEYWORDS: Record<CrimeCat, string[]> = {
  food: ['ate my', 'eating my', 'eat my', 'eats my', 'drank my', 'my food', 'my snack', 'my lunch', 'my dinner', 'my dessert', 'my drink', 'snack', 'chocolate', 'hungry'],
  late: ['was late', 'is late', 'so late', 'always late', 'late again', 'late to', 'late for', 'minutes late', 'hour late', 'running late', 'on time', 'kept me waiting', 'waiting for', 'overslept'],
  borrowed: ['borrow', 'borrowed', 'borrows', 'lent me', 'lent them', 'i lent', 'gave back', 'give back', 'give it back', 'never returned', "hasn't returned", 'still has my', 'has had my', 'kept my', 'walked off with'],
  texting: ['text', 'texts', 'texted', 'message', 'messages', 'reply', 'replied', 'group chat', 'voice note', 'call me back', 'called me back', 'typing', 'emoji'],
  spoilers: ['spoil', 'spoiled', 'spoiler', 'spoilers', 'the ending', 'episode', 'finale', 'twist', 'the plot'],
  home: ['dishes', 'washing up', 'the sink', 'the bin', 'bathroom', 'toilet', 'fridge', 'kitchen', 'hoover', 'vacuum', 'laundry', 'chores', 'flatmate', 'housemate', 'roommate', 'tidy', 'the heating', 'my towel', 'my shampoo'],
  vibes: ['aux', 'song', 'songs', 'music', 'playlist', 'singing', 'karaoke', 'shotgun', 'the film', 'the movie', 'cinema', 'talked over', 'the remote', "can't decide", 'the vibe', 'board game', 'cheated at'],
  promises: ['promise', 'promised', 'promises', 'cancel', 'cancelled', 'canceled', 'bailed', 'flake', 'flaked', 'said they would', "said they'd", 'was supposed to', 'supposed to', 'forgot to', 'never showed', 'no show', 'stood me up', 'we should', 'one job'],
};

/** For free-typed crimes that match no preset. */
export const GENERIC: { charges: string[]; statutes: string[]; things: string[] } = {
  charges: [
    'Unspecified Shenanigans (2nd Degree)',
    'Conduct Unbecoming a Friend',
    'Doing It Again',
    'Knowing Exactly What They Did',
    'Audacity Without a Licence',
    'Taking a Liberty (Aggravated)',
    'General Nonsense in a Built-Up Area',
    'Carrying On Regardless',
  ],
  statutes: [
    'Friendship Act s.1 — you know what you did.',
    `Friendship Act s.2 — whether "it's not a big deal" is for the court to decide.`,
    'Friendship Act s.7 — ignorance of the group chat is no defence.',
    `Friendship Act s.11 — "I was joking" must be filed before the offence, not after.`,
    'Petty Offences Act s.3 — no grievance is too small for this court. That is the point of it.',
    'General Nuisance Order r.4 — once is funny. This was not once.',
    'Common Decency Code s.9 — honestly.',
    'Bylaw 40 — the court has no idea what this is, but it does not care for it.',
  ],
  things: [
    'the incident',
    'the whole thing',
    'the situation',
    'the matter at hand',
    'the events in question',
    'the alleged nonsense',
    'that business the other day',
    'the thing that happened',
  ],
};
