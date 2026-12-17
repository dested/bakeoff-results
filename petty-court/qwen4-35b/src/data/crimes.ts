export type Sentence = {
  text: string
  steps: string[]
  weight: 1 | 2 | 3
}

export type Charge = {
  id: string
  title: string
  plain: string
  category: string
  exhibits: string[]
  pleas: string[]
  jabs: string[]
  sentences: Sentence[]
}

export const CATEGORIES = ['Borrowing', 'Food & Drink', 'Time & Motion', 'Communication', 'Public & Civic', 'Digital'] as const

export const CHARGES: Charge[] = [
  {
    id: 'charger',
    title: 'Retention of Charging Equipment Beyond a Reasonable Season',
    plain: 'You have had my charger since March. It is April. It is still with you.',
    category: 'Borrowing',
    exhibits: ['A photograph of an empty socket', 'A drawing of a cable coiled like a python', 'One damning sentence'],
    pleas: [
      'It was between homes.',
      'I was charging a different charger. With it.',
      'Possession is nine-tenths of the law, and I have had it since March.',
      'It is not stolen. It is in storage. Emotionally.',
    ],
    jabs: [
      'I have a cable drawer. A full one. He does not.',
      'March. He said March like it was a country.',
      'This is the one. This is the one we all have.',
    ],
    sentences: [
      {
        text: 'Return the charger, with a written account of where it has been since March.',
        steps: ['Locate the charger', 'Write forty words of account', 'Hand it over in person', 'Answer one question about March'],
        weight: 2,
      },
      {
        text: 'Charge something, in the presence of the complainant. Anything small.',
        steps: ['Find a device', 'Plug it in where they can see', 'Say "there. Done."'],
        weight: 1,
      },
      {
        text: 'Purchase a replacement charger and surrender the original to the public register.',
        steps: ['Buy a charger', 'Label it "not mine"', 'File it with the Bench'],
        weight: 3,
      },
    ],
  },
  {
    id: 'fries',
    title: 'Consumption of Chips from an Adjacent Plate',
    plain: 'You ate my fries. Mine. The ones I ordered because I was sad.',
    category: 'Food & Drink',
    exhibits: ['A photograph of an empty basket', 'A drawing of a single mournful fry', 'One damning sentence'],
    pleas: [
      'They were sad fries. I improved them.',
      'You were not going to finish them. I took a burden.',
      'They were already cold. Cold fries are a public resource.',
      'I had one. Then I had two. Then it was structural.',
    ],
    jabs: [
      'I have eaten similar. Under protest.',
      'The complainant orders fries and then does not eat them. Think on that.',
      'This is why we cannot have nice baskets.',
    ],
    sentences: [
      {
        text: 'Return three fries. Warm. In writing.',
        steps: ['Apologise to the fries by name', 'Order three fries', 'Photograph them', 'Deliver one fry, verbally'],
        weight: 1,
      },
      {
        text: 'Buy a round. State the crime aloud when it arrives.',
        steps: ['Order for the table', 'Announce the charge', 'Pay without being asked'],
        weight: 2,
      },
      {
        text: 'Compose a formal apology to the chip that was eaten.',
        steps: ['Draft the apology', 'Read it at the table', 'Accept one groan'],
        weight: 2,
      },
    ],
  },
  {
    id: 'shower',
    title: 'Declaration of Imminent Arrival from a Bathroom',
    plain: 'You said "on my way" from the shower. You were in the shower. For twenty minutes.',
    category: 'Time & Motion',
    exhibits: ['A drawing of a shower head with a speech bubble', 'A photograph of a steamed mirror', 'One damning sentence'],
    pleas: [
      'I was rinsing. That is not a journey.',
      'I said "on my way" as an intention. Intentions are travel.',
      'The shower was twenty minutes. The drive was four. The math was mine.',
      'I was thinking about you. That is a kind of coming.',
    ],
    jabs: [
      'Everyone in this room has done it. Do not look at me.',
      'The complainant has waited. We have all waited.',
      'Twenty minutes of bubble time is not "on my way".',
    ],
    sentences: [
      {
        text: 'Send a photograph of yourself actually leaving. Dated. No shower.',
        steps: ['Actually leave the house', 'Photograph the door', 'Send it with a timestamp'],
        weight: 1,
      },
      {
        text: 'Time yourself leaving. Beat your previous record. Report it to the Bench.',
        steps: ['Time a real departure', 'Beat the record', 'File the result'],
        weight: 2,
      },
      {
        text: 'Arrive early to the next gathering and say nothing about it.',
        steps: ['Leave at the agreed time', 'Arrive first', 'Refuse to mention it'],
        weight: 2,
      },
    ],
  },
  {
    id: 'k',
    title: 'Deployment of a Single Letter as a Complete Emotional Response',
    plain: 'You replied "k." to four paragraphs about my dad.',
    category: 'Communication',
    exhibits: ['A drawing of the letter k, alone, in a box', 'A screenshot of the exchange', 'One damning sentence'],
    pleas: [
      'It was not dismissive. It was efficient.',
      'K is a complete sentence. It means "I am processing".',
      'You wanted a response. I gave you a letter. What more?',
      'I was busy. I was busy being busy.',
    ],
    jabs: [
      'One letter. One. For that much feeling.',
      'The complainant wrote a essay. We all read it. Twice.',
      'This is a pattern and the pattern is letters.',
    ],
    sentences: [
      {
        text: 'Reply in full sentences. Minimum of four words. No abbreviations.',
        steps: ['Draft a reply of at least four words', 'Send it', 'Resist the urge to add "lol"'],
        weight: 1,
      },
      {
        text: 'Ask one question about what you were told, unprompted.',
        steps: ['Remember the conversation', 'Ask a follow-up question', 'Listen to the answer'],
        weight: 2,
      },
      {
        text: 'Write a two-paragraph response to something small, as practice.',
        steps: ['Pick a small thing', 'Write two paragraphs', 'Send it to the complainant'],
        weight: 2,
      },
    ],
  },
  {
    id: 'fridge',
    title: 'Substitution of a Meal with Condiments',
    plain: 'You replaced my lunch with sriracha and a note that said "upgrade".',
    category: 'Food & Drink',
    exhibits: ['A photograph of a fridge shelf', 'A drawing of a bottle where a sandwich was', 'One damning sentence'],
    pleas: [
      'It was an upgrade. I stand by the note.',
      'You had enough. Everyone had enough.',
      'Hot sauce is a food group. This is not controversial.',
      'I meant to buy more. I meant to on Tuesday.',
    ],
    jabs: [
      'The fridge is a shared resource and he treats it like a pantry of one.',
      'An upgrade. Say it with feeling.',
      'Somebody check this person\'s grocery habits.',
    ],
    sentences: [
      {
        text: 'Replace the meal, and the note, and one additional snack for the shelf.',
        steps: ['Buy the replacement', 'Write a better note', 'Restock the shelf'],
        weight: 2,
      },
      {
        text: 'Cook one thing for the complainant. Any thing. Edible.',
        steps: ['Choose a recipe', 'Cook it', 'Label it with your name'],
        weight: 3,
      },
      {
        text: 'Audit the communal fridge and remove one item that is not yours.',
        steps: ['Open the fridge', 'Find something not yours', 'Remove it quietly'],
        weight: 1,
      },
    ],
  },
  {
    id: 'late',
    title: 'Fashionable Lateness to a Time-Sensitive Event',
    plain: 'You arrived forty minutes late to a reservation that had your name on it.',
    category: 'Time & Motion',
    exhibits: ['A drawing of a clock with no hands', 'A photograph of a table for one', 'One damning sentence'],
    pleas: [
      'Forty minutes is not late. It is early for everyone else.',
      'I was late in a way that made it your problem to worry.',
      'The reservation was for 7:00. I arrived at the vibe of 7:40.',
      'Traffic. There was no traffic. There was a feeling.',
    ],
    jabs: [
      'They held the table. We held the grudge.',
      'Forty minutes. In a restaurant. With a name.',
      'This is the third time and I have the receipts.',
    ],
    sentences: [
      {
        text: 'Arrive first to the next gathering. Say nothing about it.',
        steps: ['Leave at the agreed time', 'Arrive before everyone', 'Refuse to mention it'],
        weight: 2,
      },
      {
        text: 'Send a true time of arrival, once, in advance.',
        steps: ['Estimate honestly', 'Send it early', 'Meet it'],
        weight: 1,
      },
      {
        text: 'Pay for the appetisers everyone ordered while you were not there.',
        steps: ['Check the bill', 'Pay the extras', 'Do not make a speech'],
        weight: 2,
      },
    ],
  },
  {
    id: 'speaker',
    title: 'Broadcast of Personal Audio into an Enclosed Space',
    plain: 'You played a playlist on the bus. Out loud. For eleven stops.',
    category: 'Public & Civic',
    exhibits: ['A drawing of a bus with sound coming out', 'A photograph of someone else\'s face', 'One damning sentence'],
    pleas: [
      'It was a good playlist. That is the whole defence.',
      'The bus was empty. Emotionally.',
      'Everyone was listening. Some of them were enjoying it.',
      'I had earbuds. They were in the bus. A different bus.',
    ],
    jabs: [
      'Eleven stops. I counted. I counted the whole way.',
      'The complainant sat beside me and did not speak. Take that in.',
      'Public space. Public audio. Publicised regret.',
    ],
    sentences: [
      {
        text: 'Record a public apology at volume three. Witnesses optional, ears not.',
        steps: ['Write the apology', 'Record it at low volume', 'Play it to one person'],
        weight: 2,
      },
      {
        text: 'Wear earbuds in public for one full week. Report compliance.',
        steps: ['Find earbuds', 'Wear them in public', 'Report to the Bench'],
        weight: 1,
      },
      {
        text: 'Curate a playlist the complainant will actually like, and send it.',
        steps: ['Ask what they like', 'Build a playlist', 'Send it with no notes'],
        weight: 2,
      },
    ],
  },
  {
    id: 'spoiler',
    title: 'Pre-Emptive Disclosure of a Plot, Followed by Minimisation',
    plain: 'You told me how it ends. Then said I "would not have liked it anyway".',
    category: 'Digital',
    exhibits: ['A drawing of a mouth with a zipped lid', 'A photograph of a remote control', 'One damning sentence'],
    pleas: [
      'I would not have liked it anyway. That was the mercy.',
      'You were going to watch it eventually. I saved you suspense-free time.',
      'It was a film. A film about a fish. Low stakes.',
      'I did not spoil the ending. I spoiled a middle.',
    ],
    jabs: [
      'He said "would not have liked it anyway" and then laughed. We heard it.',
      'The complainant was three hours in. Three.',
      'This is a hobby at this point.',
    ],
    sentences: [
      {
        text: 'Watch the remainder in silence, then report one thing you liked.',
        steps: ['Watch to the end', 'Find one good thing', 'Report it unprompted'],
        weight: 2,
      },
      {
        text: 'Apologise without the word "but".',
        steps: ['Draft the apology', 'Remove every "but"', 'Send it'],
        weight: 1,
      },
      {
        text: 'Recommend something you both have not seen, and do not mention the plot.',
        steps: ['Pick something new', 'Recommend it', 'Say nothing about the story'],
        weight: 2,
      },
    ],
  },
  {
    id: 'photo',
    title: 'Photobomb of a Candid, Followed by a Request for the Photograph',
    plain: 'You were in every photo of her. Then asked for the photos.',
    category: 'Digital',
    exhibits: ['A drawing of a head in the corner of a frame', 'A photograph of a sunset with an elbow', 'One damning sentence'],
    pleas: [
      'I was in the background. Background is not foreground.',
      'You asked for the photo. I was in the photo. It is circular.',
      'I improve photographs. This is documented.',
      'Send me the ones I am not in. I will send you none I am in.',
    ],
    jabs: [
      'Forty photos of one sunset. None sent. He is in all of them.',
      'The elbow. We all saw the elbow.',
      'This is archival work and he is the archive.',
    ],
    sentences: [
      {
        text: 'Send the photographs you were asked for. Crop yourself out. Honestly.',
        steps: ['Find the photos', 'Crop yourself out', 'Send them with no caption'],
        weight: 2,
      },
      {
        text: 'Take one photograph of the complainant that is entirely about them.',
        steps: ['Notice something good', 'Photograph it', 'Send it the same day'],
        weight: 2,
      },
      {
        text: 'Attend the next event without a phone. Report on what you saw.',
        steps: ['Leave the phone somewhere', 'Attend', 'Describe one thing you saw'],
        weight: 3,
      },
    ],
  },
  {
    id: 'voicename',
    title: 'Submission of a Voice Note of Four Minutes and Twelve Seconds',
    plain: 'You sent a voice note. Four minutes. Twelve seconds. No summary.',
    category: 'Communication',
    exhibits: ['A drawing of a waveform that goes on forever', 'A photograph of a progress bar', 'One damning sentence'],
    pleas: [
      'It was a story. Stories have length.',
      'You could have listened at 2x. You chose not to.',
      'Four minutes is nothing. I have sent eleven.',
      'I was processing out loud. That is healthy.',
    ],
    jabs: [
      'Twelve seconds. He counted the seconds. We did not.',
      'Nobody has time for four minutes. Nobody.',
      'The complainant fell asleep at minute three. Twice.',
    ],
    sentences: [
      {
        text: 'Send a written summary of your next voice note before you send it.',
        steps: ['Record the note', 'Write a three-line summary', 'Send both'],
        weight: 1,
      },
      {
        text: 'Keep future voice notes under ninety seconds. Verified by the Bench.',
        steps: ['Time yourself', 'Stay under ninety seconds', 'Report compliance'],
        weight: 2,
      },
      {
        text: 'Reply to the complainant\'s next message with a message of similar length.',
        steps: ['Read their message', 'Match its length', 'Send it'],
        weight: 2,
      },
    ],
  },
  {
    id: 'jacket',
    title: 'Seasonal Denial of a Borrowed Jacket',
    plain: 'You lent me a jacket in March and mentioned it in July. It is gone.',
    category: 'Borrowing',
    exhibits: ['A drawing of a hanger, empty', 'A photograph of a coat stand', 'One damning sentence'],
    pleas: [
      'It is at my parents. It is always at my parents.',
      'I was going to give it back. I was going to in the summer.',
      'It fits you better than it fits me. That is not theft, that is tailoring.',
      'July is a long time to wait for a jacket.',
    ],
    jabs: [
      'March to July. That is a season. Two of them.',
      'The complainant wore it once and mentioned it once. That is the whole crime.',
      'Somebody has a coat stand and it is not this person\'s.',
    ],
    sentences: [
      {
        text: 'Return the jacket. Clean. With a note explaining the summer.',
        steps: ['Find the jacket', 'Explain the summer', 'Return it'],
        weight: 2,
      },
      {
        text: 'Replace it, or return it and buy the complainant a coffee for the wait.',
        steps: ['Choose: replace or coffee', 'Do the thing', 'Do not mention the wait'],
        weight: 2,
      },
      {
        text: 'Inventory everything you are currently holding that is not yours.',
        steps: ['Open a cupboard', 'List three items', 'Return one today'],
        weight: 3,
      },
    ],
  },
  {
    id: 'money',
    title: 'Outstanding Debt, Cheerfully Unpaid',
    plain: 'You owe me eleven pounds across four platforms. You will "transfer it tomorrow".',
    category: 'Borrowing',
    exhibits: ['A drawing of a phone with a payment app', 'A photograph of a receipt', 'One damning sentence'],
    pleas: [
      'Tomorrow. I swear on it. I have sworn before.',
      'Eleven pounds is not a debt, it is a rounding error of friendship.',
      'I was going to send it. Then I was going to send it richer.',
      'You could have asked. You did not ask. That is on you.',
    ],
    jabs: [
      'Four platforms. Four. I have the screenshots.',
      'Tomorrow has been for eleven days.',
      'He said "swear on it" and then swore on it again.',
    ],
    sentences: [
      {
        text: 'Transfer the eleven pounds. Today. With a note that says "tomorrow".',
        steps: ['Open a payment app', 'Send eleven pounds', 'Add the note'],
        weight: 1,
      },
      {
        text: 'Pay for everything next time, and say nothing about the debt.',
        steps: ['Plan a night out', 'Pay in full', 'Refuse to mention the eleven'],
        weight: 2,
      },
      {
        text: 'Write a ledger of every debt you owe anyone, and settle one.',
        steps: ['List your debts', 'Pick one', 'Settle it this week'],
        weight: 3,
      },
    ],
  },
  {
    id: 'shortcut',
    title: 'Unsanctioned Navigation Adding Forty Minutes',
    plain: 'You took a shortcut. It added forty minutes. You insisted.',
    category: 'Time & Motion',
    exhibits: ['A drawing of a map with a confident line', 'A photograph of a bridge', 'One damning sentence'],
    pleas: [
      'I have a feel for it. The feel was wrong. The feel was right about the feel.',
      'It was shorter. Visually. On the screen.',
      'We arrived. That is the only metric that matters.',
      'You could have driven. You did not drive.',
    ],
    jabs: [
      'Forty minutes. For a shortcut. A shortcut.',
      'She said "I have a feel for it" and the feel had us on a bridge.',
      'The complainant asked to be let out. Twice.',
    ],
    sentences: [
      {
        text: 'Drive the agreed route next time. No commentary.',
        steps: ['Agree a route', 'Follow it', 'Say nothing about the alternative'],
        weight: 2,
      },
      {
        text: 'Apologise at the first opportunity, using the word "shortcut".',
        steps: ['Wait for a gap', 'Use the word', 'Do not explain the feel'],
        weight: 1,
      },
      {
        text: 'Plan one journey end to end and share it before anyone gets in.',
        steps: ['Pick a destination', 'Map the route', 'Share it in advance'],
        weight: 2,
      },
    ],
  },
  {
    id: 'sunset',
    title: 'Forty Photographs of One Sunset, None Shared',
    plain: 'You took forty photos of one sunset. You have never sent one.',
    category: 'Public & Civic',
    exhibits: ['A drawing of a sun with a camera', 'A photograph of a gallery grid', 'One damning sentence'],
    pleas: [
      'They are on my phone. Your phone is also a phone.',
      'I was taking them for me. It was my sunset too.',
      'Forty is not a lot. Forty is a warm-up.',
      'I will send them. Eventually. When they are good.',
    ],
    jabs: [
      'Eventually. It is always eventually.',
      'The complainant asked for one. One. Out of forty.',
      'Somebody has a gallery and it is full of suns.',
    ],
    sentences: [
      {
        text: 'Send one sunset. The best of the forty. No caption.',
        steps: ['Pick the best one', 'Send it', 'Do not explain it'],
        weight: 1,
      },
      {
        text: 'Take one photograph a week and send it to the group. No context.',
        steps: ['Pick a week', 'Take one photo', 'Send it mid-week'],
        weight: 2,
      },
      {
        text: 'Attend the next sunset without a phone and describe it out loud.',
        steps: ['Leave the phone', 'Watch it', 'Describe one thing'],
        weight: 3,
      },
    ],
  },
  {
    id: 'karaoke',
    title: 'Performance Described by the Room as a War Crime',
    plain: 'You sang. The room described it as a war crime. You continued.',
    category: 'Public & Civic',
    exhibits: ['A drawing of a microphone with warning signs', 'A photograph of an empty room', 'One damning sentence'],
    pleas: [
      'It was crowd work. The crowd was me.',
      'War crimes are subjective and I am passionate.',
      'You all joined in at the end. Nobody denied it.',
      'I was sober. That is the defence.',
    ],
    jabs: [
      'He continued. After the room spoke. He continued.',
      'I have heard better in a car. Barely.',
      'The complainant covered the song. To be kind.',
    ],
    sentences: [
      {
        text: 'Perform one song at volume two. The room may speak.',
        steps: ['Choose a song', 'Sing it quietly', 'Accept feedback'],
        weight: 2,
      },
      {
        text: 'Apologise to the room, in writing, using the phrase "war crime".',
        steps: ['Draft the apology', 'Include the phrase', 'Read it aloud'],
        weight: 1,
      },
      {
        text: 'Take a singing lesson. Report progress to the Bench, audio optional.',
        steps: ['Find a lesson', 'Attend one', 'Report without singing'],
        weight: 3,
      },
    ],
  },
  {
    id: 'book',
    title: 'Return of a Book That Is a Different Book',
    plain: 'You returned my book. It was a different book. Same cover energy.',
    category: 'Borrowing',
    exhibits: ['A drawing of two books, one lying', 'A photograph of a shelf', 'One damning sentence'],
    pleas: [
      'It was the same story. Different pages.',
      'I borrowed it from someone else and returned it to you. Circular.',
      'You would not have noticed. You were on your phone.',
      'It had my name in it. That is proof of return.',
    ],
    jabs: [
      'Different book. Same spine. Different book.',
      'The complainant read the last page first. Out of spite.',
      'This is how libraries end.',
    ],
    sentences: [
      {
        text: 'Replace the book, or return the original and a handwritten review.',
        steps: ['Find the original or a replacement', 'Write a short review', 'Hand both over'],
        weight: 2,
      },
      {
        text: 'Read the last chapter aloud to the complainant. Without spoiling the middle.',
        steps: ['Read the chapter', 'Avoid the middle', 'Accept one comment'],
        weight: 2,
      },
      {
        text: 'Catalogue every book you currently owe anyone.',
        steps: ['List your debts', 'Pick one', 'Return it this month'],
        weight: 3,
      },
    ],
  },
  {
    id: 'wifi',
    title: 'Indefinite Occupancy of Another\'s Wi-Fi',
    plain: 'You asked to "just hop on" the wifi in March. You are still on it.',
    category: 'Digital',
    exhibits: ['A drawing of a router with a queue', 'A photograph of a password sheet', 'One damning sentence'],
    pleas: [
      'I was going to ask again. To renew.',
      'It is a public house. I am a guest in good standing.',
      'You never said no. Silence is consent in networking.',
      'I use it less than your thermostat.',
    ],
    jabs: [
      'March. He said March. It is now a season.',
      'The complainant changed the password. He knew it.',
      'Somebody has a router and a following.',
    ],
    sentences: [
      {
        text: 'Renew the agreement in writing. One paragraph. Signed.',
        steps: ['Write the paragraph', 'Sign it', 'Hand it over'],
        weight: 1,
      },
      {
        text: 'Bring a gift to the next connection. Small. Relevant.',
        steps: ['Choose a gift', 'Bring it', 'Say nothing about the wifi'],
        weight: 2,
      },
      {
        text: 'Set up your own connection and leave the network politely.',
        steps: ['Look into a provider', 'Order something', 'Say goodbye to the router'],
        weight: 3,
      },
    ],
  },
  {
    id: 'dumpling',
    title: 'Theft of the Last Dumpling, Described as "Lunch"',
    plain: 'You ate the last dumpling and called it "lunch". There were six.',
    category: 'Food & Drink',
    exhibits: ['A drawing of an empty steamer', 'A photograph of a chopstick alone', 'One damning sentence'],
    pleas: [
      'It was lunch. It was clearly lunch.',
      'There were six. I had two of them. It was balanced.',
      'You were going to eat it while you typed. I saved you the mess.',
      'Lunch is a state of mind, not a count.',
    ],
    jabs: [
      'He called it lunch. There were six. Do the arithmetic.',
      'The complainant waited all day for one dumpling.',
      'This is the kind of person who says "last one" and means it.',
    ],
    sentences: [
      {
        text: 'Order a steamer. Six. Count them out loud.',
        steps: ['Order six dumplings', 'Count them aloud', 'Give one to the complainant'],
        weight: 2,
      },
      {
        text: 'Apologise using the word "lunch" correctly.',
        steps: ['Draft the apology', 'Use "lunch" properly', 'Send it'],
        weight: 1,
      },
      {
        text: 'Cook something for the complainant that takes longer than a dumpling.',
        steps: ['Pick a recipe', 'Cook it', 'Serve it warm'],
        weight: 3,
      },
    ],
  },
  {
    id: 'like2019',
    title: 'Liking a Photograph from 2019 at Two in the Morning',
    plain: 'You liked a photo from 2019. At 2am. No comment. No message.',
    category: 'Digital',
    exhibits: ['A drawing of a heart with a dust layer', 'A photograph of a phone at night', 'One damning sentence'],
    pleas: [
      'It was a nice photo. Nice photos age well.',
      'I was asleep. My thumb was awake.',
      'A like is not a message. A like is a nod.',
      'You should have been happy I remembered.',
    ],
    jabs: [
      '2am. 2019. A nod.',
      'He remembered the photo and not the conversation.',
      'This is how feuds actually start.',
    ],
    sentences: [
      {
        text: 'Send an actual message. Words. About something recent.',
        steps: ['Think of something recent', 'Write two sentences', 'Send it'],
        weight: 1,
      },
      {
        text: 'Like something from this week instead. Prove the thumb is current.',
        steps: ['Find something new', 'Like it', 'Say nothing'],
        weight: 1,
      },
      {
        text: 'Arrange to see the complainant. In person. Within the month.',
        steps: ['Pick a day', 'Suggest it', 'Actually go'],
        weight: 3,
      },
    ],
  },
  {
    id: 'seens',
    title: 'Reading a Message and Replying with a Sticker',
    plain: 'You read my message about the job and replied with a sticker of a frog.',
    category: 'Communication',
    exhibits: ['A drawing of a frog, suspicious', 'A screenshot of a read receipt', 'One damning sentence'],
    pleas: [
      'The frog was supportive. The frog is always supportive.',
      'Words are heavy. Frogs are not.',
      'You did not need advice. You needed a frog.',
      'I was saving a better response. It is coming.',
    ],
    jabs: [
      'A frog. For that news. A frog.',
      'The complainant needed one sentence. She got an amphibian.',
      'We have all seen the frog. We have all suffered.',
    ],
    sentences: [
      {
        text: 'Reply with one sentence of actual support. No stickers for a week.',
        steps: ['Write one sentence', 'Send it', 'No stickers for seven days'],
        weight: 1,
      },
      {
        text: 'Ask how the thing went. Follow up. Unprompted.',
        steps: ['Remember the news', 'Ask how it went', 'Listen'],
        weight: 2,
      },
      {
        text: 'Send the frog to the complainant with a handwritten note explaining it.',
        steps: ['Draw or print the frog', 'Write the note', 'Send both'],
        weight: 2,
      },
    ],
  },
  {
    id: 'umbrella',
    title: 'Return of Property in a Wetters State Than Received',
    plain: 'You borrowed my umbrella and returned it wet. On purpose. You said it was "airing".',
    category: 'Borrowing',
    exhibits: ['A drawing of a dripping umbrella', 'A photograph of a puddle', 'One damning sentence'],
    pleas: [
      'It was airing. Airing is a thing umbrellas do.',
      'It was raining. The umbrella got wet. That is weather, not crime.',
      'I returned it the same day. Same day is good.',
      'You did not mind. You mentioned it later.',
    ],
    jabs: [
      'On purpose. He said "airing" and then left it on the radiator.',
      'The complainant used it the next morning. It rained on her face.',
      'Weather is not a defence for a deliberate wet umbrella.',
    ],
    sentences: [
      {
        text: 'Return it dry. Or return a new umbrella and a dry apology.',
        steps: ['Dry the umbrella', 'Return it', 'Add a dry sentence'],
        weight: 1,
      },
      {
        text: 'Carry a spare umbrella for a week and offer it once.',
        steps: ['Buy a cheap umbrella', 'Carry it', 'Offer it to someone'],
        weight: 2,
      },
      {
        text: 'Write the weather report for the day you borrowed it. Read it aloud.',
        steps: ['Find the forecast', 'Write it up', 'Read it at the table'],
        weight: 2,
      },
    ],
  },
  {
    id: 'should',
    title: 'Proposal of a Plan That Will Never Be Scheduled',
    plain: 'You said "we should do something" in November. Nothing has been done.',
    category: 'Communication',
    exhibits: ['A drawing of a calendar with nothing in it', 'A photograph of a group chat', 'One damning sentence'],
    pleas: [
      'I meant it. Meaning it is the plan.',
      'We should. That is the proposal. The scheduling is a separate crime.',
      'Everyone says it. It is a greeting, not a contract.',
      'Next month. It is next month now.',
    ],
    jabs: [
      'November. He said November. It is a season.',
      '"We should" is the most expensive phrase in the English language.',
      'Somebody should schedule it. Somebody should.',
    ],
    sentences: [
      {
        text: 'Name a day. Any day. Put it in a calendar everyone can see.',
        steps: ['Pick a day', 'Write it down', 'Show three people'],
        weight: 2,
      },
      {
        text: 'Do one small thing with the complainant this week. No plan required.',
        steps: ['Pick something small', 'Do it', 'Do not call it "should"'],
        weight: 2,
      },
      {
        text: 'Retire the phrase "we should" for one month. Report compliance.',
        steps: ['Notice when you say it', 'Stop saying it', 'Report to the Bench'],
        weight: 1,
      },
    ],
  },
]

export const chargeById = (id: string) => CHARGES.find((c) => c.id === id)

export const CHARGE_BY_ID: Record<string, Charge> = Object.fromEntries(CHARGES.map((c) => [c.id, c]))