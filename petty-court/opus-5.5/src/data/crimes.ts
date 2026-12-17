import type { Crime } from '@/engine/types';

// The court's book of offences. Evidence lines are written without names, in the
// first person, and without pronouns for the accused, so any plaintiff can use them
// against anyone (including "you").

export const CRIMES: Crime[] = [
  {
    id: 'fries',
    title: 'Fry Larceny in the First Degree',
    plain: 'Ate my fries',
    category: 'food',
    icon: 'fries',
    severity: 2,
    evidencePrompt: 'She said "just one". It was fourteen.',
    evidenceLines: [
      'I asked "do you want your own?" and got "no, I\'m fine". Fourteen fries later.',
      'I went to get ketchup. I came back to three fries and a crime scene.',
      'I count my fries. I always count my fries. I am eleven fries short.',
    ],
    thing: 'the fries',
  },
  {
    id: 'onmyway',
    title: 'Fraudulent Misrepresentation of Transit Status',
    plain: 'Said "on my way" from the shower',
    category: 'late',
    icon: 'shower',
    severity: 2,
    evidencePrompt: '"On my way" at 7:02. The voice note at 7:05 had running water in it.',
    evidenceLines: [
      '"On my way" arrived at 7:02. A voice note at 7:05 had running water in it.',
      'I got "leaving now". Forty minutes later I got "ok leaving now for real".',
      'The text said "on my way". The background noise said "shower".',
    ],
    thing: 'the "on my way"',
  },
  {
    id: 'charger',
    title: 'Unlawful Detention of a Charging Cable',
    plain: 'Has had my charger since March',
    category: 'borrow',
    icon: 'charger',
    severity: 2,
    evidencePrompt: 'Borrowed it "for one sec" in March. It is no longer March.',
    evidenceLines: [
      'It was borrowed "for one second" in March. That second has lasted all year.',
      'My phone has lived on 1% since spring. I know exactly where my charger is.',
      'I\'ve seen it. Plugged in by somebody else\'s bed. It looks happy there.',
    ],
    thing: 'the charger',
  },

  // ---- food
  {
    id: 'lastslice',
    title: 'Unlawful Seizure of the Final Slice',
    plain: 'Took the last slice',
    category: 'food',
    icon: 'pizza',
    severity: 2,
    evidencePrompt: 'Nobody asked "does anyone want this?". Nobody.',
    evidenceLines: [
      'I was saving it. Everyone knew I was saving it. I had made eye contact with it.',
      'Nobody asked "does anyone want the last slice?". It simply left this earth.',
      'I turned around for one second. Box open. Box empty. Box closed.',
    ],
    thing: 'the last slice',
  },
  {
    id: 'leftovers',
    title: 'Trespass Upon Labelled Leftovers',
    plain: 'Ate my leftovers (my NAME was on them)',
    category: 'food',
    icon: 'dumpling',
    severity: 3,
    evidencePrompt: 'My name was on the box. In marker. Underlined.',
    evidenceLines: [
      'My name was on the box. In marker. Underlined twice. It is a very clean box now.',
      'I thought about those dumplings all day at work. I came home to an empty box.',
      'The lid was put back on an empty box. That\'s not hunger. That\'s premeditation.',
    ],
    thing: 'the leftovers',
  },

  // ---- late
  {
    id: 'fiveminutes',
    title: 'Gross Misstatement of Five Minutes',
    plain: 'Said "five minutes". It was forty.',
    category: 'late',
    icon: 'clock',
    severity: 1,
    evidencePrompt: '"Five minutes" at 8:10. Arrived 8:52. Brought no explanation.',
    evidenceLines: [
      '"Five minutes" was at 8:10. I finished a whole drink. Then another whole drink.',
      'I watched the little dot on the map. It didn\'t move. Then it went the wrong way.',
      'I ordered for two. The food came, went cold, and was eaten. By me. Alone.',
    ],
    thing: 'the "five minutes"',
  },

  // ---- borrow
  {
    id: 'hoodie',
    title: 'Wrongful Annexation of Outerwear',
    plain: 'Kept my hoodie',
    category: 'borrow',
    icon: 'hoodie',
    severity: 2,
    evidencePrompt: 'It was "just for the walk home". That was two winters ago.',
    evidenceLines: [
      'It was "just for the walk home". That walk has now lasted two winters.',
      'I\'ve seen my hoodie in three group photos. I wasn\'t in any of them.',
      'It smells like someone else\'s laundry now. I think it\'s been converted.',
    ],
    thing: 'the hoodie',
  },
  {
    id: 'tupperware',
    title: 'Grand Tupperware Retention',
    plain: 'Never gave back my Tupperware',
    category: 'borrow',
    icon: 'tupperware',
    severity: 2,
    evidencePrompt: 'I sent it over full of soup. It never came home.',
    evidenceLines: [
      'I sent it over full of soup. I\'ve been sent photos of the soup. Never the box.',
      'The blue lid. I would know it anywhere. I have seen it in the wrong kitchen.',
      'It\'s been "in the dishwasher" since July. That is a very long cycle.',
    ],
    thing: 'the Tupperware',
  },

  // ---- chat
  {
    id: 'leftonread',
    title: 'Wilful Abandonment of a Message',
    plain: 'Left me on read',
    category: 'chat',
    icon: 'chat',
    severity: 1,
    evidencePrompt: 'Read at 9:14am. Online all day. Replied never.',
    evidenceLines: [
      '"Read 9:14am." Then online all day. Then nothing. I have the receipts.',
      'I asked a yes-or-no question. Three days later: neither yes nor no.',
      'I watched the typing dots appear and vanish four times. Then silence.',
    ],
    thing: 'the message',
  },
  {
    id: 'voicenote',
    title: 'Excessive Duration of Audio Correspondence',
    plain: 'Sent me a 4-minute voice note',
    category: 'chat',
    icon: 'voicenote',
    severity: 1,
    evidencePrompt: '"Quick one!" Four minutes, thirty-seven seconds.',
    evidenceLines: [
      'It started with "okay, quick one". It was four minutes and thirty-seven seconds.',
      'Two minutes in, a coffee was ordered. I heard the whole order. Oat milk.',
      'The actual point arrived at 3:52. The voice note was 4:10 long.',
    ],
    thing: 'the voice note',
  },
  {
    id: 'replyall',
    title: 'Reckless Endangerment by Reply-All',
    plain: 'Replied-all with "lol"',
    category: 'chat',
    icon: 'chat',
    severity: 2,
    evidencePrompt: 'Fourteen people. One "lol". Zero context.',
    evidenceLines: [
      'Fourteen people were on that thread. All fourteen received "lol".',
      'It was an email about parking. The reply-all said "haha love this".',
      'The reply-all started a chain. The chain is still going. I am still in it.',
    ],
    thing: 'the reply-all',
  },

  // ---- home
  {
    id: 'thermostat',
    title: 'Unauthorised Tampering with a Climate System',
    plain: 'Changed the thermostat',
    category: 'home',
    icon: 'thermostat',
    severity: 2,
    evidencePrompt: 'I left it on 21. I came back to 17. I could see my breath.',
    evidenceLines: [
      'I left it on 21. I came home to 17. I could see my breath. Indoors.',
      'It was changed while I was in the shower. I know because I got out into winter.',
      'There\'s a sticky note on it now that says "DON\'T". It is not my sticky note.',
    ],
    thing: 'the thermostat',
  },
  {
    id: 'blanket',
    title: 'Seizure of the Good Blanket',
    plain: 'Took the good blanket',
    category: 'home',
    icon: 'blanket',
    severity: 2,
    evidencePrompt: 'Got up for one second. Came back. Blanket gone. Culprit cosy.',
    evidenceLines: [
      'I got up for one second to get a drink. I came back to the scratchy blanket.',
      'The good blanket was on me. Then I sneezed. Then it was on someone else.',
      'Everyone knows the scratchy one is the guest blanket. Everyone.',
    ],
    thing: 'the good blanket',
  },
  {
    id: 'dishes',
    title: 'Constructive Abandonment of Dishes',
    plain: 'Left the dishes "soaking" for 3 days',
    category: 'home',
    icon: 'tupperware',
    severity: 2,
    evidencePrompt: '"It\'s soaking." Since Sunday. It is Wednesday.',
    evidenceLines: [
      'The pan has been "soaking" since Sunday. It is now a pond. Something lives there.',
      'I was told "it\'s soaking". Three days on, it is extremely soaked.',
      'There\'s a fork in the sink I\'ve started to think of as a housemate.',
    ],
    thing: 'the dishes',
  },
  {
    id: 'aux',
    title: 'Hostile Takeover of the Aux',
    plain: 'Took the aux and played the same song',
    category: 'home',
    icon: 'aux',
    severity: 2,
    evidencePrompt: 'Same song. Nine times. I counted every one.',
    evidenceLines: [
      'Same song. Nine times. I counted. I had no choice but to count.',
      'I had the aux for one song. It was taken back mid-chorus.',
      'The aux was taken with the words "trust me". I did not trust. I was right.',
    ],
    thing: 'the aux',
  },

  // ---- spoiler
  {
    id: 'spoilers',
    title: 'Unlawful Disclosure of Plot',
    plain: 'Spoiled the finale',
    category: 'spoiler',
    icon: 'tv',
    severity: 3,
    evidencePrompt: 'Posted a GIF of the ending. In the group chat. I hadn\'t watched it.',
    evidenceLines: [
      'I said I hadn\'t watched it yet. The very next message was a GIF of the ending.',
      '"I won\'t say anything, but wow, that wedding." I hadn\'t got to the wedding.',
      'I muted the show\'s name everywhere. I forgot to mute the group chat.',
    ],
    thing: 'the finale',
  },
  {
    id: 'watchedahead',
    title: 'Unilateral Advancement of a Shared Series',
    plain: 'Watched ahead without me',
    category: 'spoiler',
    icon: 'tv',
    severity: 2,
    evidencePrompt: 'Our deal: Fridays, together. It was Wednesday. Three episodes ahead.',
    evidenceLines: [
      'We had a deal. Fridays, together. On Thursday I heard "no spoilers, but wow".',
      'The "continue watching" bar says episode 8. We were on episode 5. Together.',
      'I joked "what happens next?" and got a very specific face.',
    ],
    thing: 'the next episode',
  },
  {
    id: 'facespoiler',
    title: 'Spoilage by Facial Expression',
    plain: 'Spoiled it with their face',
    category: 'spoiler',
    icon: 'tv',
    severity: 1,
    evidencePrompt: 'Said "no spoilers". Then did a face. The face spoiled it.',
    evidenceLines: [
      '"No spoilers." Then a tiny sad face during episode four. I knew instantly.',
      'There was a gasp five minutes before the twist. Not at the twist. Before.',
      'I asked "is this character going to be okay?". The silence said everything.',
    ],
    thing: 'the twist',
  },

  // ---- social
  {
    id: 'shotgun',
    title: 'Breach of the Shotgun Accords',
    plain: 'Stole shotgun (I called it)',
    category: 'social',
    icon: 'car',
    severity: 1,
    evidencePrompt: 'I called shotgun at the door. Front seat: occupied. By the accused.',
    evidenceLines: [
      'I called shotgun at the front door. Clearly. Loudly. With witnesses.',
      'Shotgun was called from inside a shower, which the Accords do not permit.',
      'I called dibs on the window seat. I got the middle seat, and a lecture.',
    ],
    thing: 'the front seat',
  },
  {
    id: 'badphoto',
    title: 'Publication of a Regrettable Image',
    plain: 'Posted the bad photo of me',
    category: 'social',
    icon: 'camera',
    severity: 2,
    evidencePrompt: 'Twelve photos. Eleven fine. Posted the one where I\'m mid-sneeze.',
    evidenceLines: [
      'There were twelve photos. Eleven were fine. The one posted was mid-sneeze.',
      'I said "not that one". It was posted with the caption "this one".',
      'I was mid-bite. It\'s been the group chat picture for three weeks.',
    ],
    thing: 'the photo',
  },
  {
    id: 'couchspot',
    title: 'Occupation of a Reserved Seat',
    plain: 'Sat in my spot on the couch',
    category: 'social',
    icon: 'finger',
    severity: 1,
    evidencePrompt: 'Got up for a snack. Came back. My spot. Taken. Cushion still warm.',
    evidenceLines: [
      'I got up for a snack. I came back and my spot was taken. My cushion. Warm.',
      'Everyone knows that\'s my spot. There is literally a dent. It is my dent.',
      '"I didn\'t know it was your spot." It has been my spot since 2017.',
    ],
    thing: 'the spot on the couch',
  },

  // ---- misc
  {
    id: 'noworries',
    title: 'Passive-Aggressive Deployment of "No Worries"',
    plain: 'Said "no worries" (there were worries)',
    category: 'misc',
    icon: 'chat',
    severity: 1,
    evidencePrompt: 'I apologised. I got "no worries." With a full stop.',
    evidenceLines: [
      'I said sorry. I got "no worries." With a full stop. The full stop had worries.',
      '"No worries!!" Two exclamation marks. Nobody is that fine.',
      'It said "no worries :)". That smiley has never looked more worried.',
    ],
    thing: 'the "no worries"',
  },
  {
    id: 'plant',
    title: 'Aggravated Overwatering of the Office Plant',
    plain: 'Overwatered the office plant',
    category: 'misc',
    icon: 'plant',
    severity: 2,
    evidencePrompt: 'I water it on Mondays. It was also watered Tuesday to Friday.',
    evidenceLines: [
      'I water it on Mondays. It was also watered Tuesday to Friday. It\'s drowning in kindness.',
      'The plant has a sign that says "DO NOT WATER". Someone watered the sign.',
      'There is a puddle under the plant. The plant looks tired. So do I.',
    ],
    thing: 'the office plant',
  },
  {
    id: 'rename',
    title: 'Unauthorised Rebranding of a Group Chat',
    plain: 'Renamed the group chat',
    category: 'misc',
    icon: 'chat',
    severity: 1,
    evidencePrompt: 'Renamed the chat "Fries Anonymous" at 2am. No vote was held.',
    evidenceLines: [
      'The group chat was renamed at 2am. No vote was held. No one was consulted.',
      'We were "The Group". We are now "Biscuit and Associates". Nobody agreed to this.',
      'I muted the chat. I can still see the name. I can never unsee the name.',
    ],
    thing: 'the group chat name',
  },
];

/** Used when the plaintiff writes their own charge (after the petty check). Not shown in the list. */
export const CUSTOM_CRIME: Crime = {
  id: 'custom',
  title: 'Conduct Unbecoming of a Friend',
  plain: 'Something else',
  category: 'misc',
  icon: 'gavel',
  severity: 1,
  evidencePrompt: 'Describe the incident. The court is sitting down.',
  evidenceLines: [
    'I saw it happen. I will never unsee it.',
    'There were witnesses. Well, one witness. Me.',
    'The court has heard of worse. The court has not heard of this.',
  ],
  thing: 'the incident',
};

export const CRIME_BY_ID: Record<string, Crime> = {};
for (const c of [...CRIMES, CUSTOM_CRIME]) CRIME_BY_ID[c.id] = c;
