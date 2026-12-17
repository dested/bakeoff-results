export type FriendId = string;
export type CaseId = string;

export type Friend = {
  id: FriendId;
  name: string;
  emoji: string;
  color: string;
  bg: string;
  personality: string;
  bias: string; // voting bias hint
  grudges: string[];
};

export type EvidenceType = "photo" | "doodle" | "sentence";
export type Evidence = {
  type: EvidenceType;
  content: string; // uri or text
  doodlePaths?: string[][]; // for doodle
};

export type CrimeTag =
  | "food crime"
  | "ghosting"
  | "charger theft"
  | "thermostat war"
  | "loud chewing"
  | "spoiler"
  | "group chat"
  | "borrowing"
  | "sleep betrayal"
  | "playlist crime";

export type Sentence = {
  text: string;
  emoji: string;
  duration: string;
  served: boolean;
  progress: number; // 0-100
};

export type Verdict = "guilty" | "not_guilty" | "hung";
export type CaseStatus = "filing" | "defense" | "deliberation" | "verdict" | "sentencing" | "closed";

export type Vote = {
  friendId: FriendId;
  vote: "guilty" | "not_guilty";
  comment: string;
  delay: number;
};

export type Case = {
  id: CaseId;
  title: string;
  description: string;
  crimeTag: CrimeTag;
  defendantId: FriendId | "you";
  plaintiffId: FriendId | "you";
  evidence: Evidence;
  defense?: string;
  votes: Vote[];
  verdict?: Verdict;
  sentence?: Sentence;
  appealUsed: boolean;
  appealBackfire?: string;
  status: CaseStatus;
  createdAt: number;
  isFromFriends: boolean; // filed against you
};

export type Record = {
  casesWon: number;
  casesLost: number;
  guiltyVerdicts: number;
  notGuiltyVerdicts: number;
  sentencesServed: number;
  reputation: string;
  title: string;
};

export const CRIME_TAGS: CrimeTag[] = [
  "food crime",
  "ghosting",
  "charger theft",
  "thermostat war",
  "loud chewing",
  "spoiler",
  "group chat",
  "borrowing",
  "sleep betrayal",
  "playlist crime",
];

export const CRIME_LABELS: globalThis.Record<CrimeTag, { emoji: string; color: string }> = {
  "food crime": { emoji: "🍟", color: "#FF8C42" },
  ghosting: { emoji: "👻", color: "#A78BFA" },
  "charger theft": { emoji: "🔌", color: "#FFD23F" },
  "thermostat war": { emoji: "🥶", color: "#5B8DEF" },
  "loud chewing": { emoji: "😤", color: "#FF4D5A" },
  spoiler: { emoji: "🤐", color: "#3DD68C" },
  "group chat": { emoji: "💬", color: "#2EC4B6" },
  borrowing: { emoji: "👕", color: "#FF7EB6" },
  "sleep betrayal": { emoji: "😴", color: "#9A95B0" },
  "playlist crime": { emoji: "🎵", color: "#5B8DEF" },
};

export const SENTENCES: { text: string; emoji: string; duration: string }[] = [
  { text: "Buy everyone boba. No exceptions.", emoji: "🧋", duration: "48 hours" },
  { text: "Must reply 'on my way' with live location for a week", emoji: "📍", duration: "7 days" },
  { text: "DJ privileges revoked. Only lo-fi.", emoji: "🎧", duration: "3 days" },
  { text: "Official Fry Tax Collector — owes fries forever", emoji: "🍟", duration: "eternal" },
  { text: "Must compliment the plaintiff daily for 5 days", emoji: "💌", duration: "5 days" },
  { text: "Group chat display name is now 'Certified Menace'", emoji: "😈", duration: "1 week" },
  { text: "Host the next hangout and pay for snacks", emoji: "🍿", duration: "1 hangout" },
  { text: "Write a 3-line apology poem and perform it", emoji: "📜", duration: "24 hours" },
  { text: "Wear socks with slides until forgiven", emoji: "🧦", duration: "3 days" },
  { text: "Must send a good morning text to the group daily", emoji: "☀️", duration: "1 week" },
  { text: "Charger returned + handwritten thank-you note", emoji: "🔌", duration: "immediate" },
  { text: "Thermostat locked at 72°F by court order", emoji: "🌡️", duration: "2 weeks" },
];
