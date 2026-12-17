import { CrimeCategory, ReenactmentSceneId } from './types';

export interface CrimePreset {
  category: CrimeCategory;
  shortLabel: string;
  badge: string;
  codeSection: string;
  baseTitle: string;
  dramaticTitles: string[];
  sampleQuotes: { quote: string; source: 'GROUP CHAT' | 'OVERHEARD' | 'RECEIPT' | 'EYEWITNESS' }[];
  sentences: string[];
  backfireUpgrades: string[];
  defaultReenactment: ReenactmentSceneId;
}

export const CRIME_PRESETS: CrimePreset[] = [
  {
    category: 'fries',
    shortLabel: 'Fry Theft',
    badge: 'SNACK',
    codeSection: '§ 104.B',
    baseTitle: 'Grand Larceny of a "Just One" French Fry',
    dramaticTitles: [
      'Premeditated Extraction of the Longest, Crispiest Curly Fry Without Treaty',
      'Aggravated Appetizer Piracy After Stating "I’m Not Even Hungry"',
      'First-Degree Fry Poaching in Broad Diner Daylight',
    ],
    sampleQuotes: [
      { quote: 'I don’t want anything, I’ll just steal one fry.', source: 'OVERHEARD' },
      { quote: 'Relax, it was sitting at the edge of the basket.', source: 'EYEWITNESS' },
    ],
    sentences: [
      'Buy the Plaintiff One (1) Large Fry Tribute & Present It With Both Hands',
      'Forfeit All Shared-Appetizer Rights for 48 Hours & Wear the "Fry Bandit" Title',
      'Deliver a Formal 3-Line Victorian Apology Poem Dedicated to the Fallen Fry',
    ],
    backfireUpgrades: [
      'CONTEMPT UPGRADE: Buy Large Fries PLUS Premium Dipping Sauce & Draw an Apology Fry!',
      'DOUBLE JEOPARDY PENALTY: Large Fry Tribute + Uninterrupted First Dibs on Next 2 Meals!',
    ],
    defaultReenactment: 'empty_fries',
  },
  {
    category: 'omw',
    shortLabel: 'Fake "OMW"',
    badge: 'TIME',
    codeSection: '§ 208.A',
    baseTitle: 'Fraudulent "On My Way" Sent While Still in the Shower',
    dramaticTitles: [
      'Reckless Fabrication of an ETA While Horizontally in Bed',
      'Conspiracy to Claim "Pulling Up Now" From Seven Miles Away',
      'Felony Time-Warp Misrepresentation Under § 208.A',
    ],
    sampleQuotes: [
      { quote: 'Literally walking out the door rn (sent 29 mins before shoes)', source: 'GROUP CHAT' },
      { quote: 'Traffic is crazy!! (was still conditioning hair)', source: 'GROUP CHAT' },
    ],
    sentences: [
      'Send a Live Shoe-On-Foot Proof Photo Before Saying "OMW" Next Hangout',
      'Arrive 7 Minutes Early to the Next Hangout & Guard the Table',
      'Provide One (1) Iced Coffee Peace Offering on Arrival Next Time',
    ],
    backfireUpgrades: [
      'CONTEMPT UPGRADE: Must Arrive 10 Minutes Early AND Text Live Updates Every Corner!',
      'DOUBLE PENALTY: Live Shoe-On-Foot Photo + Buy the Table’s First Round of Sodas!',
    ],
    defaultReenactment: 'shower_omw',
  },
  {
    category: 'charger',
    shortLabel: 'Charger Theft',
    badge: 'TECH',
    codeSection: '§ 305.C',
    baseTitle: 'Unlawful Detention of a USB-C Charger Since March',
    dramaticTitles: [
      'Hostage-Taking of a Fast-Charging Brick Across Two Calendar Seasons',
      'Grand Misappropriation of the Good Braided Cable',
      'Interstate Smuggling of Borrowed Electronics Without Parole',
    ],
    sampleQuotes: [
      { quote: 'Wait I swear I put it in your bag??', source: 'GROUP CHAT' },
      { quote: 'Oh THAT white cable? I thought it came with my couch.', source: 'OVERHEARD' },
    ],
    sentences: [
      'Return the Cable Coiled Apple-Store Neat + Handwritten Ransom Apology',
      'Serve as Designated Human Power Bank for the Entire Next Outing',
      'Surrender Best Wall Adapter for 72 Hours of Supervised Custody',
    ],
    backfireUpgrades: [
      'CONTEMPT UPGRADE: Return Cable Coiled With a Bow + Include a Backup Cable Tie!',
      'DOUBLE PENALTY: Full Cable Parole + Buy Plaintiff a Treat Under $6!',
    ],
    defaultReenactment: 'charger_hostage',
  },
  {
    category: 'read',
    shortLabel: 'Left on Read',
    badge: 'TEXT',
    codeSection: '§ 412.R',
    baseTitle: 'Felony Left-on-Read While Actively Posting Stories',
    dramaticTitles: [
      'Brazen Blue-Ticking Followed Immediately by a Latte Boomerang',
      'Willful Abandonment of a Group-Chat Plan While Online',
      'First-Degree Ghosting in Broad Instagram Daylight',
    ],
    sampleQuotes: [
      { quote: 'Read 11:42 AM — Posted brunch story 11:46 AM.', source: 'RECEIPT' },
      { quote: 'OMG I totally typed a reply in my head!!', source: 'GROUP CHAT' },
    ],
    sentences: [
      'Reply to Plaintiff’s Next 3 Texts Within 90 Seconds Using Full Punctuation',
      'Send One (1) Unprompted Genuine Compliment Essay (Minimum 2 Sentences)',
      'React With Maximum Enthusiasm to Plaintiff’s Next 3 Group-Chat Memes',
    ],
    backfireUpgrades: [
      'CONTEMPT UPGRADE: 60-Second Replies With Formal Greetings ("Dearest Plaintiff,")!',
      'DOUBLE PENALTY: Compliment Essay PLUS Voice Note Reading It Aloud!',
    ],
    defaultReenactment: 'read_receipt',
  },
  {
    category: 'aux',
    shortLabel: 'Aux Hijack',
    badge: 'VIBE',
    codeSection: '§ 509.V',
    baseTitle: 'Unauthorized Vibe Disruption on Shared Car Aux',
    dramaticTitles: [
      'Skipping an Anthem Three Seconds Before the Bridge Drops',
      'Hostile Takeover of the Bluetooth Queue Without Parliamentary Vote',
      'Reckless Deployment of a 9-Minute Sad Acoustic Track on a Friday',
    ],
    sampleQuotes: [
      { quote: 'Trust me, wait til minute four, it gets good.', source: 'OVERHEARD' },
      { quote: 'My thumb slipped onto Next Track, I swear!', source: 'EYEWITNESS' },
    ],
    sentences: [
      'Surrender Full Aux Privileges to Plaintiff for the Next Entire Car Ride',
      'Add One (1) Song of Plaintiff’s Choice to Your Main Playlist for 7 Days',
      'Perform a 5-Second Dramatic Lip-Sync to the Skipped Chorus',
    ],
    backfireUpgrades: [
      'CONTEMPT UPGRADE: Aux Exile for TWO Car Rides + Praise Plaintiff’s DJ Taste Publicly!',
      'DOUBLE PENALTY: Two Songs Added to Main Playlist + Zero Skip Rights!',
    ],
    defaultReenactment: 'aux_crime',
  },
  {
    category: 'slice',
    shortLabel: 'Last Slice',
    badge: 'SNACK',
    codeSection: '§ 109.P',
    baseTitle: 'Aggravated Claiming of the Final Slice Without Asking',
    dramaticTitles: [
      'Unilateral Annexation of the Last Slice While Everyone Was Looking Away',
      'Stealth Consumption of the Final Dumpling Without Conducting a Room Poll',
      'Petty Gluttony in the First Degree',
    ],
    sampleQuotes: [
      { quote: 'Nobody was grabbing it for like twelve whole seconds!', source: 'OVERHEARD' },
      { quote: 'I didn’t want it to get cold, I did a public service.', source: 'EYEWITNESS' },
    ],
    sentences: [
      'Buy Plaintiff a Sweet Treat Under $6 Within 7 Days',
      'Announce "Does Anyone Want This?" Loudly Before Every Last Bite for a Week',
      'Bring Bonus Snacks to Next Hangout Labeled "Court-Ordered Restitution"',
    ],
    backfireUpgrades: [
      'CONTEMPT UPGRADE: Sweet Treat Tribute + Plaintiff Picks the Next Dinner Spot!',
      'DOUBLE PENALTY: Double Snack Restitution + Hand-Drawn Slice Apology!',
    ],
    defaultReenactment: 'last_slice',
  },
  {
    category: 'spoiler',
    shortLabel: 'Spoiler Drop',
    badge: 'LORE',
    codeSection: '§ 601.S',
    baseTitle: 'Reckless Disclosure of Episode 4 Plot Twist',
    dramaticTitles: [
      'Saying "Wait You Didn’t Know He Was the Villain?!" Without Warning',
      'Catastrophic Narrative Sabotage in a Shared Group Chat',
      'Unlicensed Plot-Twist Detonation Within 72 Hours of Airing',
    ],
    sampleQuotes: [
      { quote: 'Oh come on, it’s been out for four whole days!', source: 'GROUP CHAT' },
      { quote: 'I didn’t spoil it, I just said "get tissues for minute 38!"', source: 'OVERHEARD' },
    ],
    sentences: [
      'Watch One (1) Episode of Plaintiff’s Comfort Show & Give a 5-Star Review',
      'Type "[SPOILER CHECK]" Before Mentioning Any TV Show for 14 Days',
      'Provide Popcorn & Drinks for the Next Watch Party',
    ],
    backfireUpgrades: [
      'CONTEMPT UPGRADE: Watch TWO Episodes + Bring Gourmet Popcorn!',
      'DOUBLE PENALTY: Full Popcorn Catering + Zero Media Commentary for 7 Days!',
    ],
    defaultReenactment: 'read_receipt',
  },
  {
    category: 'split',
    shortLabel: 'Split Math',
    badge: 'BILL',
    codeSection: '§ 714.M',
    baseTitle: 'Creative Arithmetic After Ordering Three Cocktails',
    dramaticTitles: [
      'Proposing "Let’s Just Split Evenly!" After Ordering the Truffle Pasta',
      'Suspiciously Slow Venmo Settlement Under § 714.M',
      'Phantom Tip-Rounding Conspiracy at Brunch',
    ],
    sampleQuotes: [
      { quote: 'Let’s not make it weird with math, just split it evenly!', source: 'OVERHEARD' },
      { quote: 'Wait I totally thought I sent that Venmo last Sunday.', source: 'GROUP CHAT' },
    ],
    sentences: [
      'Cover Coffee or Boba for Plaintiff at the Next Meet-Up',
      'Serve as Official Designated Receipt Calculator for the Next 2 Dinners',
      'Send a Ceremonial $1.00 Venmo With a 20-Word Apology Memo',
    ],
    backfireUpgrades: [
      'CONTEMPT UPGRADE: Coffee + Pastry Tribute + Designated Bill Math Officer!',
      'DOUBLE PENALTY: Cover Next Round of Appetizers + Ceremonial Apology Memo!',
    ],
    defaultReenactment: 'empty_fries',
  },
];

export const CUSTOM_CRIME_PRESET: CrimePreset = {
  category: 'custom',
  shortLabel: 'Custom Crime',
  badge: 'PETTY',
  codeSection: '§ 999.P',
  baseTitle: 'Miscellaneous Petty Shenanigans Against the Peace',
  dramaticTitles: [
    'Unprecedented Petty Misconduct Requiring Immediate Judicial Review',
    'High Misdemeanor of Audacious Friend-Group Nerve',
  ],
  sampleQuotes: [
    { quote: 'Honestly, I would do it again.', source: 'OVERHEARD' },
  ],
  sentences: [
    'Write a 3-Line Victorian Apology Poem & Deliver It Dramatically',
    'Bring Snacks to Next Hangout & Announce "Compliments of the Defendant"',
    'Change Plaintiff’s Contact Nickname to "Your Honor" Until Friday',
  ],
  backfireUpgrades: [
    'CONTEMPT UPGRADE: Victorian Apology Poem PLUS a Hand-Drawn Peace Offering!',
    'DOUBLE PENALTY: Snacks Tribute + Address Plaintiff as "Your Honor" All Weekend!',
  ],
  defaultReenactment: 'empty_fries',
};

export function getCrimePreset(cat: CrimeCategory): CrimePreset {
  return CRIME_PRESETS.find((c) => c.category === cat) ?? CUSTOM_CRIME_PRESET;
}

export const APPEAL_GROUNDS: { id: string; label: string; legalNote: string }[] = [
  {
    id: 'vegetable',
    label: 'Technically, a fry is a vegetable',
    legalNote: 'Nutritional Loophole Doctrine',
  },
  {
    id: 'retrograde',
    label: 'Mercury was clearly in retrograde',
    legalNote: 'Celestial Force Majeure § 12',
  },
  {
    id: 'smiling',
    label: 'Plaintiff was smiling when they filed',
    legalNote: 'Mistrial by Vibes',
  },
  {
    id: 'mybad',
    label: 'Double Jeopardy — I already said "my bad"',
    legalNote: 'Prior Apology Immunity',
  },
  {
    id: 'hangry',
    label: 'I plead Temporary Hangriness',
    legalNote: 'Diminished Snack Capacity',
  },
];

export const REENACTMENT_SCENES: {
  id: ReenactmentSceneId;
  title: string;
  stamp: string;
  defaultCaption: string;
}[] = [
  {
    id: 'empty_fries',
    title: 'Crime Scene: Empty Fry Basket',
    stamp: 'EXHIBIT A • 1 FRY LEFT',
    defaultCaption: 'One cold crumb left behind as a mockery.',
  },
  {
    id: 'shower_omw',
    title: 'Forensic Log: "OMW" From Shower',
    stamp: 'GPS: STILL IN BATHROOM',
    defaultCaption: 'Steam visible on mirror at time of text.',
  },
  {
    id: 'charger_hostage',
    title: 'Suspect Sighting: My USB-C Cable',
    stamp: 'MISSING SINCE MARCH',
    defaultCaption: 'Braided 2m cable spotted plugged into enemy couch.',
  },
  {
    id: 'read_receipt',
    title: 'Screenshot: Read 11:42 AM',
    stamp: 'POSTED STORY 4M LATER',
    defaultCaption: 'Caught blue-ticking in 4K Ultra HD.',
  },
  {
    id: 'last_slice',
    title: 'Empty Pizza Box Forensics',
    stamp: 'ZERO WARNING GIVEN',
    defaultCaption: 'Only one pepperoni grease ghost remains.',
  },
  {
    id: 'aux_crime',
    title: 'Dashboard Evidence: Track Skipped',
    stamp: 'SKIPPED AT 2:14',
    defaultCaption: 'Skipped right before the iconic bridge.',
  },
  {
    id: 'fry_tribute',
    title: 'Peace Offering: Large Crispy Fries',
    stamp: 'PROOF OF SERVICE',
    defaultCaption: 'Fresh large curly fries secured with extra dipping sauce.',
  },
];
