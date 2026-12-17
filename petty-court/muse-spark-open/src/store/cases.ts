import { Case, Verdict, SENTENCES, CRIME_TAGS } from "../lib/types";
import { FRIENDS, VOTE_COMMENTS, DEFENSE_LINES } from "../lib/friends";

const TITLES = [
  "The Great Fry Heist",
  "Charger Hostage Situation",
  "The Thermostat Betrayal",
  "Operation: Ghosted Again",
  "The Last Slice Lie",
  "Spoiler Alert (You Spoiled It)",
  "The Hoodie That Never Came Home",
  "Loud Chewing at 2 AM",
  "Playlist Sabotage",
  "The Group Chat Bomb",
];

const DESCS = [
  "Ate my fries after explicitly asking 'are you gonna eat those?' and I said YES.",
  "Has had my charger since MARCH. It's May. I have asked 4 times. Seen leaving house with it.",
  "Set thermostat to 62°F in winter. My plants died. My soul died.",
  "Said 'on my way' — location showed still at home for 27 minutes.",
  "Ate the last slice and said 'I thought no one wanted it.' WE ALL WANTED IT.",
  "Spoiled the finale in the group chat with no warning. No spoiler tag. Nothing.",
  "Borrowed hoodie 6 months ago. Now it's 'their' hoodie. Wearing it in their pic.",
  "Chews like a lawnmower next to my ear every movie night. Every. Time.",
  "Added Baby Shark to the road trip playlist. On purpose. Twice.",
  "Sent 47 messages at 1am about a dream they had. We were all asleep.",
];

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function makeVotes(defendantId: string): Case["votes"] {
  // 7 jurors (exclude defendant if they're a friend)
  const jurors = FRIENDS.filter((f) => f.id !== defendantId);
  // Pick 5-7 to vote, shuffle
  const shuffled = [...jurors].sort(() => Math.random() - 0.5);
  const voters = shuffled.slice(0, 5 + Math.floor(Math.random() * 2));

  // Bias verdict slightly toward guilty for drama (60% guilty)
  const guiltyBias = Math.random() < 0.6;

  return voters.map((f, i) => {
    // Each friend has lean
    let vote: "guilty" | "not_guilty";
    if (f.id === "maya" || f.id === "kai") vote = Math.random() < 0.75 ? "guilty" : "not_guilty";
    else if (f.id === "jay" || f.id === "zara") vote = Math.random() < 0.4 ? "guilty" : "not_guilty";
    else vote = guiltyBias ? (Math.random() < 0.65 ? "guilty" : "not_guilty") : Math.random() < 0.5 ? "guilty" : "not_guilty";

    const comments = VOTE_COMMENTS[f.id]?.[vote] ?? ["Guilty!", "Not guilty!"];
    return {
      friendId: f.id,
      vote,
      comment: pick(comments),
      delay: (i + 1) * 700 + Math.random() * 400,
    };
  });
}

function verdictFromVotes(votes: Case["votes"]): Verdict {
  const guilty = votes.filter((v) => v.vote === "guilty").length;
  const total = votes.length;
  if (guilty >= Math.ceil(total * 0.6)) return "guilty";
  if (guilty <= Math.floor(total * 0.4)) return "not_guilty";
  return "hung";
}

export function generateCase(opts?: Partial<Case> & { defendantId?: string }): Case {
  const defendantId = opts?.defendantId ?? pick(FRIENDS).id;
  const plaintiffPool = FRIENDS.filter((f) => f.id !== defendantId);
  const plaintiffId = (pick(plaintiffPool as any) as any).id;
  const idx = Math.floor(Math.random() * TITLES.length);
  const votes = makeVotes(defendantId);
  const verdict = verdictFromVotes(votes);
  const sentence = verdict === "guilty" ? pick(SENTENCES) : undefined;

  return {
    id: Math.random().toString(36).slice(2, 9),
    title: TITLES[idx],
    description: DESCS[idx],
    crimeTag: pick(CRIME_TAGS as any),
    defendantId,
    plaintiffId,
    evidence: { type: "sentence", content: DESCS[idx] },
    defense: pick(DEFENSE_LINES[defendantId] ?? ["Not guilty! I have an alibi!"]),
    votes,
    verdict,
    sentence: sentence
      ? { ...sentence, served: false, progress: Math.floor(Math.random() * 60) }
      : undefined,
    appealUsed: false,
    status: Math.random() < 0.5 ? "closed" : verdict === "hung" ? "deliberation" : "closed",
    createdAt: Date.now() - Math.floor(Math.random() * 1000 * 60 * 60 * 48),
    isFromFriends: defendantId === "you",
    ...opts,
  } as Case;
}

export function generateStarterCases(): Case[] {
  // 3 cases: one guilty closed, one not guilty, one live deliberation
  const c1 = generateCase({ title: "The Fry Heist of '24", description: "Ate the last garlic fry without asking. Garlic. Fry.", crimeTag: "food crime", defendantId: "maya", plaintiffId: "you", status: "closed" as const });
  const c2 = generateCase({ title: "Thermostat Treason", description: "Set AC to 61°F overnight. Penguins were comfortable. We were not.", crimeTag: "thermostat war", defendantId: "leo", plaintiffId: "zara", status: "closed" as const });
  // Live case for immediate drama
  const liveVotes = makeVotes("you");
  const c3: Case = {
    id: "live1",
    title: "The Charger Abduction",
    description: "Has had my charger since March. It's now May. Seen using it at brunch.",
    crimeTag: "charger theft",
    defendantId: "you",
    plaintiffId: "kai",
    evidence: { type: "sentence", content: "My charger. My room. March 3rd. Still not returned May 11th." },
    defense: undefined,
    votes: liveVotes,
    verdict: undefined,
    sentence: undefined,
    appealUsed: false,
    status: "deliberation",
    createdAt: Date.now() - 1000 * 60 * 14,
    isFromFriends: true,
  };
  return [c3, c1, c2];
}

export function seedFriendsCases(youPlaintiff = false): Case {
  // A case filed AGAINST you that is fresh
  const plaintiff = pick(FRIENDS as any[]);
  const titles = ["You Stole My Fries", "Ghosted the Group Chat", "The Great Hoodie Heist"];
  const descs = [
    "You said 'just one fry' and took seven. I counted.",
    "Left us on read for 2 days then said 'lol sorry just saw this'",
    "Borrowed my hoodie and now it's in your closet. I saw it on FaceTime.",
  ];
  const i = Math.floor(Math.random() * titles.length);
  return {
    id: Math.random().toString(36).slice(2, 9),
    title: titles[i],
    description: descs[i],
    crimeTag: pick(CRIME_TAGS as any),
    defendantId: "you",
    plaintiffId: plaintiff.id,
    evidence: { type: "sentence", content: descs[i] },
    votes: makeVotes("you"),
    verdict: undefined,
    sentence: undefined,
    appealUsed: false,
    status: "deliberation",
    createdAt: Date.now(),
    isFromFriends: true,
  };
}
