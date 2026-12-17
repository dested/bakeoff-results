export interface ChargeDef {
  id: string;
  title: string;
  hint: string;
  category: string;
  damningSentence: string;
}

export const CHARGES: ChargeDef[] = [
  {
    id: "fries",
    title: "Grand theft fries",
    hint: "Unattended fries are still someone's fries.",
    category: "food",
    damningSentence: "He ate my fries. All of them. With ketchup. While I was watching.",
  },
  {
    id: "charger",
    title: "Grand theft charger",
    hint: "A charger borrowed in March is a charger stolen.",
    category: "property",
    damningSentence: "My phone is at 4% and she texted me from 98%. The charger is hers now.",
  },
  {
    id: "onmyway",
    title: "False 'on my way'",
    hint: "'On my way' is a location, not a vibe.",
    category: "time",
    damningSentence: "Said 'on my way' at 19:02. It is now 19:42. I have the screenshots.",
  },
  {
    id: "slice",
    title: "Last slice without asking",
    hint: "The last slice is sacred.",
    category: "food",
    damningSentence: "There was one slice left. It had my name on it. Literally.",
  },
  {
    id: "bill",
    title: "Bill dodging",
    hint: "'Forgot my card' at the exact moment the bill arrives.",
    category: "money",
    damningSentence: "Three restaurants, three 'forgot my cards', one very suspicious pattern.",
  },
  {
    id: "hoodie",
    title: "Hoodie betrayal",
    hint: "Borrowed in April, returned smelling of mystery.",
    category: "property",
    damningSentence: "I can still smell the hoodie through the screen.",
  },
  {
    id: "voicenote",
    title: "Emotional damage (voice note)",
    hint: "A 6-minute voice note at 2am about a pigeon.",
    category: "noise",
    damningSentence: "I was asleep. The pigeon was not worth six minutes.",
  },
  {
    id: "brb",
    title: "BRB that never ends",
    hint: "'brb 5 min' said in 2019. Still typing.",
    category: "time",
    damningSentence: "The group chat still shows 'typing…' since 2019. My router has restarted twice.",
  },
  {
    id: "actually",
    title: "Actually-ing in chat",
    hint: "The 'actually' counter went up during my story.",
    category: "chat",
    damningSentence: "He said 'actually' during my story about my own life.",
  },
  {
    id: "read",
    title: "Left me on read",
    hint: "6 hours. The message was 'are we still on for Thursday?'",
    category: "chat",
    damningSentence: "Left 'are we still on for Thursday?' on read for six hours. Thursday is sacred.",
  },
  {
    id: "playlist",
    title: "Zero likes on my playlist",
    hint: "22 songs. Zero likes. The math is insulting.",
    category: "chat",
    damningSentence: "I made a playlist for the road trip and you liked exactly zero of the twenty-two songs.",
  },
  {
    id: "custom",
    title: "Something else petty",
    hint: "Write your own charge. Keep it petty, keep it kind.",
    category: "custom",
    damningSentence: "The court will hear it.",
  },
];

export const chargeById = (id: string) => CHARGES.find((c) => c.id === id) ?? CHARGES[CHARGES.length - 1];
