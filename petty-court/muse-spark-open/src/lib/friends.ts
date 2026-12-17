import { Friend } from "./types";

export const FRIENDS: Friend[] = [
  {
    id: "maya",
    name: "Maya",
    emoji: "😤",
    color: "#FF4D5A",
    bg: "#2E1518",
    personality: "Dramatic, never forgets. Treats every slight like a war crime.",
    bias: "Always votes guilty if food is involved",
    grudges: ["You ate her leftover sushi in 2023. She remembers the wasabi."],
  },
  {
    id: "jay",
    name: "Jay",
    emoji: "😎",
    color: "#5B8DEF",
    bg: "#162040",
    personality: "Chill to a fault. Thinks everything is 'not that deep'.",
    bias: "Leans not guilty — forgiveness is his brand",
    grudges: ["You never returned his hoodie. He pretends not to care."],
  },
  {
    id: "priya",
    name: "Priya",
    emoji: "🤨",
    color: "#A78BFA",
    bg: "#231840",
    personality: "Forensic. Will cross-reference your alibi with timestamps.",
    bias: "Votes on evidence quality, ruthless about weak cases",
    grudges: ["You said you'd watch her rec and didn't. She checked."],
  },
  {
    id: "omar",
    name: "Omar",
    emoji: "😏",
    color: "#FF8C42",
    bg: "#2E1E10",
    personality: "Chaotic neutral. Votes with vibes and vendettas.",
    bias: "Unpredictable — bribable with humor",
    grudges: ["You beat him at Mario Kart with a blue shell. Unforgiven."],
  },
  {
    id: "zara",
    name: "Zara",
    emoji: "🥺",
    color: "#FF7EB6",
    bg: "#2E1830",
    personality: "Sweet but secretly keeps receipts. A velvet hammer.",
    bias: "Sympathetic to defendants who apologize well",
    grudges: ["You left her on read for 3 days. She counted."],
  },
  {
    id: "leo",
    name: "Leo",
    emoji: "🤓",
    color: "#3DD68C",
    bg: "#14332A",
    personality: "Rules lawyer. Quotes the friend constitution nobody agreed to.",
    bias: "Strict constructionist — if it's technically allowed, not guilty",
    grudges: ["You touched his thermostat. The treaty was clear."],
  },
  {
    id: "sam",
    name: "Sam",
    emoji: "😇",
    color: "#FFD23F",
    bg: "#2E2810",
    personality: "Peacemaker who secretly loves drama. Brings popcorn.",
    bias: "Tries to be fair, swayed by whoever argues better",
    grudges: ["You spoiled the finale. He had it on his calendar."],
  },
  {
    id: "kai",
    name: "Kai",
    emoji: "🥴",
    color: "#2EC4B6",
    bg: "#123030",
    personality: "Unhinged in the best way. Has definitely done worse.",
    bias: "Votes guilty out of projection — 'we've all been there'",
    grudges: ["You ate the last slice and said 'I thought no one wanted it.'"],
  },
];

export const YOU: Friend = {
  id: "you",
  name: "You",
  emoji: "🫵",
  color: "#FFF8E7",
  bg: "#2A2A3E",
  personality: "The accused. The plaintiff. The legend.",
  bias: "",
  grudges: [],
};

export function getFriend(id: string): Friend | undefined {
  if (id === "you") return YOU;
  return FRIENDS.find((f) => f.id === id);
}

// Comments per friend for voting
export const VOTE_COMMENTS: Record<string, { guilty: string[]; not_guilty: string[] }> = {
  maya: {
    guilty: ["LOCK THEM UP. I've seen this before.", "Guilty. And I want reparations.", "This is personal now."],
    not_guilty: ["Fine. Not guilty. But I'm watching you.", "Acquitted... this time."],
  },
  jay: {
    guilty: ["Yeah okay that's kinda foul ngl", "Gotta say guilty on this one chief"],
    not_guilty: ["Nah let them live", "Not guilty fr, we've all done worse", "Free my dawg"],
  },
  priya: {
    guilty: ["Evidence is damning. Guilty.", "Timeline checks out. Guilty.", "Exhibit A is conclusive."],
    not_guilty: ["Insufficient evidence. Not guilty.", "Reasonable doubt. Acquitted.", "Case not proven."],
  },
  omar: {
    guilty: ["GUILTY! (I just like saying it)", "Guilty and I want front row for the sentence 😈"],
    not_guilty: ["Not guilty — but only because it's funny", "Innocent! The chaos must continue"],
  },
  zara: {
    guilty: ["I'm sorry... but guilty 🥺", "This hurts me more than it hurts you. Guilty."],
    not_guilty: ["Everyone deserves grace. Not guilty 💛", "Not guilty — let's hug it out"],
  },
  leo: {
    guilty: ["Per Article 4 of the Roommate Accord: guilty.", "Statute clearly violated. Guilty."],
    not_guilty: ["Technically not illegal. Not guilty.", "No precedent for conviction. Acquitted."],
  },
  sam: {
    guilty: ["I deliberated for 8 seconds and... guilty!", "The people have spoken (it's me, I'm people) — guilty"],
    not_guilty: ["Not guilty — love wins!", "Acquitted! Now kiss and make up"],
  },
  kai: {
    guilty: ["GUILTY LMAO you did that", "Guilty as charged and I respect it", "Guilty but iconic behavior"],
    not_guilty: ["Not guilty — I've done worse on a Tuesday", "Free! Go commit more crimes"],
  },
};

export const DEFENSE_LINES: Record<string, string[]> = {
  maya: ["It was MY fries. I labeled them. With a DATE.", "Three witnesses saw you lick the spoon and put it back."],
  jay: ["Bro I was literally 2 mins away (I was still in bed)", "My phone died, my dog ate my charger, Mercury was in retrograde"],
  priya: ["Per the group chat history, page 47, you agreed to share.", "I have screenshots. Timestamps. Metadata."],
  omar: ["I plead the fifth... and also not guilty", "My client (me) was possessed by hunger"],
  zara: ["I didn't mean to! I thought you were done 🥺", "I saved you the last piece! Doesn't that count?"],
  leo: ["Objection! The prosecution has no standing.", "If you read the fine print of our lease..."],
  sam: ["Can't we all just... share the fries? 🍟❤️", "I brought snacks next time! That should count for something"],
  kai: ["No regrets. Would do again. But legally not guilty.", "It was an accident (I meant to eat MORE)"],
};

export const SENTENCE_REACTIONS: Record<string, string> = {
  maya: "Justice is SERVED. Like those fries should have been.",
  jay: "Damn. Free my guy till it's backwards.",
  priya: "Sentence is proportionate. Court adjourned.",
  omar: "LETS GOOO best trial ever",
  zara: "Aw... be nice serving it okay? 🥺",
  leo: "The court has spoken. *bangs gavel*",
  sam: "We love restorative justice in this house!",
  kai: "SENTENCE?! This is better than Netflix",
};
