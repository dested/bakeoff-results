export interface Friend {
  id: string;
  name: string;
  color: string;
  skin: string;
  hairStyle: "crop" | "bun" | "long" | "curly" | "cap" | "bald" | "bob" | "ponytail";
  hairColor: string;
  accessory: "none" | "glasses" | "earring" | "beanie" | "headband" | "glasses-round";
  bio: string;
  traits: string[];
  pleaGuilty: string[];
  pleaNotGuilty: string[];
  voteGuilty: string[];
  voteNotGuilty: string[];
  grievances: { charge: string; details: string; evidence: string }[];
  blurb: string;
}

export const YOU_ID = "you";

export const FRIENDS: Friend[] = [
  {
    id: "maya",
    name: "Maya",
    color: "#FF7BAC",
    skin: "#C68642",
    hairStyle: "bun",
    hairColor: "#2A1E17",
    accessory: "earring",
    bio: "Dramatic. Always mid-sentence. Has had your charger since March.",
    traits: ["dramatic", "late", "owed you money"],
    pleaGuilty: [
      "Okay fine. The charger is in my bag. It has been since March.",
      "Guilty. I have no defence and also no charger on me, ironically.",
    ],
    pleaNotGuilty: [
      "The charger chose me. I was merely its vessel.",
      "Not guilty. The charger left of its own free will.",
    ],
    voteGuilty: [
      "The charger has a family. It deserves justice.",
      "March?! It's December! GUILTY.",
      "I've seen the charger. It's living its best life in her drawer. Guilty.",
    ],
    voteNotGuilty: [
      "Chargers wander. It's not a crime, it's a lifestyle.",
      "Maybe the charger wanted to be adopted. Not guilty.",
    ],
    grievances: [
      {
        charge: "Grand theft charger",
        details: "She has had my charger since March and every 'bringing it tomorrow' is a lie.",
        evidence: "My phone is at 4% and she texted me from 98%.",
      },
      {
        charge: "Emotional damage (group chat)",
        details: "She reacted '😂' to my message that took me 20 minutes to write.",
        evidence: "I saw the reaction. It was a single tear of laughter. Cruel.",
      },
    ],
    blurb: "Files the most cases, wins the fewest. Holds grudges like they're a full-time job.",
  },
  {
    id: "theo",
    name: "Theo",
    color: "#4D7CFE",
    skin: "#F1C27D",
    hairStyle: "crop",
    hairColor: "#4A3123",
    accessory: "glasses",
    bio: "Claims the fries 'were unattended'. Technically correct. Still a crime.",
    traits: ["hungry", "technically correct", "ketchup enjoyer"],
    pleaGuilty: [
      "Guilty. I ate the fries. But I used ketchup, so it was a meal.",
      "I plead guilty with a side of remorse.",
    ],
    pleaNotGuilty: [
      "The fries were abandoned property. Finders keepers.",
      "Not guilty. They were unattended. I was doing a public service.",
    ],
    voteGuilty: [
      "Unattended fries are still someone's fries. GUILTY.",
      "He looked me in the eye while chewing. Guilty and disrespectful.",
      "The ketchup was the aggravating factor. Guilty.",
    ],
    voteNotGuilty: [
      "Fries are communal by ancient law. Not guilty.",
      "He did say 'help yourself' once. In 2022. Not guilty.",
    ],
    grievances: [
      {
        charge: "Grand theft fries",
        details: "He ate my fries. All of them. With ketchup. While I watched.",
        evidence: "I have the empty carton. It still smells like betrayal.",
      },
      {
        charge: "Last slice without asking",
        details: "He took the last slice of pizza and said 'you weren't gonna eat it'.",
        evidence: "I was literally reaching for it.",
      },
    ],
    blurb: "Food crimes specialist. The jury fears him at snack time.",
  },
  {
    id: "jules",
    name: "Jules",
    color: "#2FBF71",
    skin: "#8D5524",
    hairStyle: "bob",
    hairColor: "#1B1B1B",
    accessory: "none",
    bio: "Said 'on my way' from the shower 40 minutes ago. The shower is 4 minutes long.",
    traits: ["sarcastic", "'on my way'", "shower-dweller"],
    pleaGuilty: [
      "Guilty. 'On my way' was aspirational.",
      "Fine, guilty. But in my defence the shower was nice.",
    ],
    pleaNotGuilty: [
      "Not guilty. Time is a social construct in bathrooms.",
      "'On my way' is a state of mind, not a location.",
    ],
    voteGuilty: [
      "40 minutes. FORTY. The group chat has the timestamps. Guilty.",
      "I've been 'on my way' to things since 2019. Guilty as charged.",
    ],
    voteNotGuilty: [
      "Shower acoustics distort time. Not guilty.",
      "Everyone deserves one long shower. Not guilty.",
    ],
    grievances: [
      {
        charge: "False 'on my way'",
        details: "Said 'on my way' from the shower. That was 40 minutes ago. I have receipts.",
        evidence: "Screenshot of 'on my way 🚿' sent at 19:02. It is now 19:42.",
      },
    ],
    blurb: "The group's most unreliable narrator. Sentences involving waiting are his specialty.",
  },
  {
    id: "priya",
    name: "Priya",
    color: "#9B6BFF",
    skin: "#E8B98A",
    hairStyle: "ponytail",
    hairColor: "#3A2A1A",
    accessory: "headband",
    bio: "The group's calm. Files tidy, well-evidenced cases. The jury trusts her.",
    traits: ["organized", "fair", "remembers everything"],
    pleaGuilty: [
      "Guilty. I will accept the sentence and improve.",
      "I plead guilty and will reflect on it in my notes app.",
    ],
    pleaNotGuilty: [
      "I respectfully plead not guilty and have prepared a spreadsheet.",
      "Not guilty, and I have three witnesses and a timeline.",
    ],
    voteGuilty: [
      "The evidence is well-organized. That's almost more damning. Guilty.",
      "As a juror I must say: guilty, with a note.",
    ],
    voteNotGuilty: [
      "The defence had a spreadsheet too. Fair is fair. Not guilty.",
      "I vote not guilty but I'm logging it in my journal.",
    ],
    grievances: [
      {
        charge: "Left me on read",
        details: "I sent a voice note explaining my feelings and got '👍'. A thumbs up.",
        evidence: "The voice note was 4 minutes long. The thumbs up arrived in 6 seconds.",
      },
    ],
    blurb: "Files fewer cases than anyone — and every single one lands. The jury listens when she talks.",
  },
  {
    id: "sam",
    name: "Sam",
    color: "#FFC53D",
    skin: "#F1C27D",
    hairStyle: "curly",
    hairColor: "#7A4A21",
    accessory: "beanie",
    bio: "Said 'brb, 5 min' in 2019. Still in the bathroom. The legend.",
    traits: ["gamer", "brb since 2019", "snacks in the dark"],
    pleaGuilty: [
      "Guilty. It's been 5 minutes for 6 years.",
      "I plead guilty to the brb and also to the snack theft.",
    ],
    pleaNotGuilty: [
      "'Brb 5 min' is a figure of speech. Like 'I'll be right back'.",
      "Not guilty. The game was loading. Technically.",
    ],
    voteGuilty: [
      "2019?! The statute of limitations is a myth. Guilty.",
      "He's still holding the controller. Guilty.",
    ],
    voteNotGuilty: [
      "Loading screens are a human right. Not guilty.",
      "5 minutes in gamer time is 5 seconds. Not guilty.",
    ],
    grievances: [
      {
        charge: "BRB that never ends",
        details: "Went to 'brb 5 min' in 2019 and the group chat still shows 'typing…'.",
        evidence: "My router has restarted twice waiting.",
      },
    ],
    blurb: "One eternal brb. The record books treat it like a national emergency.",
  },
  {
    id: "noor",
    name: "Noor",
    color: "#FF8A3D",
    skin: "#A9714B",
    hairStyle: "long",
    hairColor: "#221510",
    accessory: "earring",
    bio: "Borrowed your hoodie in April. Returned it smelling of 'mystery'.",
    traits: ["borrower", "mystery smells", "cozy"],
    pleaGuilty: [
      "Guilty. The hoodie smells like a campfire and a secret.",
      "I plead guilty to the hoodie and to the smell.",
    ],
    pleaNotGuilty: [
      "The hoodie chose the smell. I'm just the dry cleaner.",
      "Not guilty. It was 'vintage'. It's called vintage.",
    ],
    voteGuilty: [
      "I smelled the hoodie once. Once. Guilty.",
      "The mystery smell has a name and it's Noor. Guilty.",
    ],
    voteNotGuilty: [
      "Scents are subjective. Not guilty.",
      "Campfire is a personality. Not guilty.",
    ],
    grievances: [
      {
        charge: "Hoodie betrayal",
        details: "Borrowed my hoodie in April, returned it smelling of a mystery.",
        evidence: "I can still smell it through the screen.",
      },
    ],
    blurb: "One hoodie, one mystery smell, zero apologies. The record remembers the scent.",
  },
  {
    id: "rafa",
    name: "Rafa",
    color: "#3ECF8E",
    skin: "#D9A066",
    hairStyle: "crop",
    hairColor: "#101010",
    accessory: "glasses-round",
    bio: "Keeps 'forgetting' his card at the exact moment the bill arrives.",
    traits: ["bill dodger", "'forgot my card'", "mysteriously cashless"],
    pleaGuilty: [
      "Guilty. My card was in my other pants. The other other pants.",
      "I plead guilty and will Venmo you immediately. (He won't.)",
    ],
    pleaNotGuilty: [
      "My card is a shy card. It hides when the bill comes.",
      "Not guilty. I have witnesses: my empty wallet.",
    ],
    voteGuilty: [
      "The bill arrives, the card vanishes. Every time. Guilty.",
      "I've seen him pay for coffee. The card works. Guilty.",
    ],
    voteNotGuilty: [
      "Maybe the card is just commitment-phobic. Not guilty.",
      "He did pay for the water once. Not guilty, but fined 3 fries.",
    ],
    grievances: [
      {
        charge: "Bill dodging",
        details: "'Forgot my card' at the exact moment the bill arrived. Again.",
        evidence: "Three restaurants. Three 'forgot my cards'. One pattern.",
      },
    ],
    blurb: "The group's most consistent criminal. Sentences are always paid in fries, which he also eats.",
  },
  {
    id: "ivy",
    name: "Ivy",
    color: "#B18CFF",
    skin: "#F3D0B0",
    hairStyle: "curly",
    hairColor: "#C96F2E",
    accessory: "none",
    bio: "Sends 6-minute voice notes at 2am. Also took the last slice. Both.",
    traits: ["2am voice notes", "last slice", "chaotic good"],
    pleaGuilty: [
      "Guilty. The voice note was 6 minutes and the slice was chocolate.",
      "I plead guilty to the slice. The voice note was art.",
    ],
    pleaNotGuilty: [
      "The voice note was a gift. You can't criminalize art.",
      "The slice chose me. It was looking at me.",
    ],
    voteGuilty: [
      "A 6-minute voice note at 2am is a war crime in most countries. Guilty.",
      "The last slice had my name on it. Literally. Guilty.",
    ],
    voteNotGuilty: [
      "Voice notes are how she says goodnight. Not guilty.",
      "Chocolate slice at midnight is self-care. Not guilty.",
    ],
    grievances: [
      {
        charge: "Emotional damage (voice note)",
        details: "Sent a 6-minute voice note at 2am about a pigeon. A pigeon.",
        evidence: "I was asleep. The pigeon was not worth it.",
      },
      {
        charge: "Last slice without asking",
        details: "Ate the last slice of my birthday cake. Said 'it was small'.",
        evidence: "It was not small. It was the last one.",
      },
    ],
    blurb: "Guilty of vibes-based crimes. The record shows a pattern of 2am pigeons.",
  },
  {
    id: "oskar",
    name: "Oskar",
    color: "#6BCBFF",
    skin: "#E0AC69",
    hairStyle: "bald",
    hairColor: "#3A2A1A",
    accessory: "glasses",
    bio: "Starts sentences with 'actually'. The group chat has a counter. It's at 214.",
    traits: ["'actually'", "counter at 214", "well, technically"],
    pleaGuilty: [
      "Guilty. But actually, was it really a crime? ...Yes. Guilty.",
      "I plead guilty to the 'actually' and throw myself on the mercy of the court.",
    ],
    pleaNotGuilty: [
      "Actually, 'actually' is a conversational tool. Not guilty.",
      "Not guilty. Technically, being right is not a crime.",
    ],
    voteGuilty: [
      "The counter is at 214. That's not a hobby, that's a felony. Guilty.",
      "He 'actually'-ed me during my story. Guilty.",
    ],
    voteNotGuilty: [
      "Knowledge is power. Not guilty, but fined 2 fries for tone.",
      "Sometimes 'actually' is medically necessary. Not guilty.",
    ],
    grievances: [
      {
        charge: "Actually-ing in chat",
        details: "Replied 'actually' to my message about my own birthday. My birthday.",
        evidence: "The counter in the group chat went from 213 to 214.",
      },
    ],
    blurb: "The 'actually' counter is public record. His sentences always involve explaining himself.",
  },
  {
    id: "lena",
    name: "Lena",
    color: "#F45B69",
    skin: "#C68642",
    hairStyle: "long",
    hairColor: "#5A2E1B",
    accessory: "earring",
    bio: "The archivist. Remembers every grudge since 2016. Files cases on your behalf.",
    traits: ["remembers everything", "files for you", "archivist"],
    pleaGuilty: [
      "Guilty, and I've already filed the paperwork for the appeal.",
      "I plead guilty. I also have a backup plea.",
    ],
    pleaNotGuilty: [
      "Not guilty, and I have the receipts from 2016 to prove it.",
      "I plead not guilty. The archive supports me.",
    ],
    voteGuilty: [
      "I have it in the archive. Guilty, with a footnote.",
      "The archive says guilty. The archive is never wrong.",
    ],
    voteNotGuilty: [
      "The archive says this one's hearsay. Not guilty.",
      "I checked the archive twice. Not guilty, but noted.",
    ],
    grievances: [
      {
        charge: "You never like my playlist",
        details: "Made a playlist for the road trip and you liked exactly zero songs.",
        evidence: "Zero likes. Twenty-two songs. The math is insulting.",
      },
      {
        charge: "Left me on read",
        details: "Left my 'are we still on for Thursday?' on read for 6 hours.",
        evidence: "Thursday is sacred. Six hours is a eternity.",
      },
    ],
    blurb: "Holds the group's collective memory. If Lena files it, the jury already believes it.",
  },
];

export const friendById = (id: string): Friend | undefined =>
  FRIENDS.find((f) => f.id === id);

export const displayName = (id: string): string =>
  id === YOU_ID ? "You" : friendById(id)?.name ?? "???";

export const pick = <T,>(arr: T[], rng: () => number = Math.random): T =>
  arr[Math.floor(rng() * arr.length) % arr.length];
