export type Person = {
  id: string;
  name: string;
  initials: string;
  color: string;
  ink: string;
  role: string;
  tagline: string;
  personality: string;
  grudge: string;
  face: {
    skin: string;
    hair: string;
    style:
      | "bob"
      | "crop"
      | "curls"
      | "waves"
      | "buns"
      | "short"
      | "afro"
      | "long"
      | "swoop";
    glasses?: boolean;
    freckles?: boolean;
    earrings?: boolean;
    facialHair?: boolean;
  };
};

export type CrimeTemplate = {
  id: string;
  label: string;
  title: string;
  accusation: string;
  evidence: string;
  icon:
    | "fries"
    | "clock"
    | "charger"
    | "hoodie"
    | "message"
    | "seat"
    | "music"
    | "snack";
  sentenceId: string;
};

export type Sentence = {
  title: string;
  decree: string;
  tasks: string[];
  appealTwist: string;
};

export const PEOPLE: Person[] = [
  {
    id: "you",
    name: "Alex",
    initials: "AL",
    color: "#FFE08A",
    ink: "#332300",
    role: "The Reasonable Wildcard",
    tagline: "I can explain, but I brought a pen just in case.",
    personality:
      "A fair-minded swing voter who follows the evidence until someone makes a surprisingly good point about snacks.",
    grudge: "Being invited at 18:59 to a plan that begins at 19:00.",
    face: {
      skin: "#B97952",
      hair: "#34251F",
      style: "crop",
      freckles: true,
    },
  },
  {
    id: "maya",
    name: "Maya",
    initials: "MA",
    color: "#FFC7D9",
    ink: "#451A2B",
    role: "The Lenient Peacemaker",
    tagline: "Every verdict improves with mercy and dip.",
    personality:
      "Lenient voter; looks for the honest mistake, the kind repair, and any excuse to adjourn for an optional snack.",
    grudge: "The myth that the last fry becomes ownerless through loneliness.",
    face: {
      skin: "#8C5238",
      hair: "#241A18",
      style: "waves",
      glasses: true,
      earrings: true,
    },
  },
  {
    id: "theo",
    name: "Theo",
    initials: "TH",
    color: "#C9E4FF",
    ink: "#122C46",
    role: "Chief Timestamp Forensicist",
    tagline: "The shower has a timestamp.",
    personality:
      "Forensic voter; trusts receipts, read receipts, and a timeline with neatly labelled arrows.",
    grudge: "An ETA that contains no numbers and at least one emotional metaphor.",
    face: {
      skin: "#D7A077",
      hair: "#4B2D21",
      style: "short",
      facialHair: true,
    },
  },
  {
    id: "priya",
    name: "Priya",
    initials: "PR",
    color: "#D8D0FF",
    ink: "#282049",
    role: "Keeper of Tiny Precedents",
    tagline: "We discussed this in the group chat on Tuesday.",
    personality:
      "Rule-based voter; loves a clear agreement, a narrow ruling, and precedent that fits on one sticky note.",
    grudge: "Chargers returned in knots with their own origin story.",
    face: {
      skin: "#A96F4B",
      hair: "#211918",
      style: "long",
      earrings: true,
    },
  },
  {
    id: "jules",
    name: "Jules",
    initials: "JU",
    color: "#FFD0B5",
    ink: "#482512",
    role: "Resident Courtroom Dramatist",
    tagline: "I object on behalf of the narrative arc.",
    personality:
      "Dramatic voter; wants the evidence to land, the twist to twirl, and the verdict to have satisfying punctuation.",
    grudge: "A grand entrance delayed by someone who is only emotionally out the door.",
    face: {
      skin: "#E7B48F",
      hair: "#B95F32",
      style: "swoop",
      freckles: true,
    },
  },
  {
    id: "noor",
    name: "Noor",
    initials: "NO",
    color: "#C8F0DE",
    ink: "#103D2C",
    role: "Counsel for the Third Explanation",
    tagline: "What if the cushion had its own agenda?",
    personality:
      "Devil's-advocate voter; gently explores the least obvious theory, then votes with surprising common sense.",
    grudge: "Seat-saving systems with no published constitution.",
    face: {
      skin: "#9B6245",
      hair: "#2B2020",
      style: "bob",
      glasses: true,
      earrings: true,
    },
  },
  {
    id: "ben",
    name: "Ben",
    initials: "BE",
    color: "#E7DFC5",
    ink: "#3A321D",
    role: "The Practical Fixer",
    tagline: "Can we solve this with a calendar invite?",
    personality:
      "Restorative voter; cares less about winning than about a repair everyone can finish before the kettle boils.",
    grudge: "Planning around the person who said 'anything works' and then vanished.",
    face: {
      skin: "#6F4534",
      hair: "#201A18",
      style: "short",
      facialHair: true,
    },
  },
  {
    id: "zadie",
    name: "Zadie",
    initials: "ZA",
    color: "#F3C5FF",
    ink: "#40164E",
    role: "Agent of Boutique Chaos",
    tagline: "The minutes need one surprising bit.",
    personality:
      "Chaos voter; supports the funniest fair interpretation, but never at the cost of someone's comfort or snack.",
    grudge: "Playlists that call one person's shuffle a democracy.",
    face: {
      skin: "#C98C67",
      hair: "#3A202C",
      style: "buns",
      freckles: true,
      earrings: true,
    },
  },
  {
    id: "felix",
    name: "Felix",
    initials: "FE",
    color: "#C5EBF2",
    ink: "#113940",
    role: "The Narrative Evidence Editor",
    tagline: "Strong motive. Weak second act.",
    personality:
      "Story-driven voter; wants motive, means, and a plot hole check before delivering a beautifully phrased verdict.",
    grudge: "Messages answered by posting a completely unrelated photo.",
    face: {
      skin: "#EDBE9D",
      hair: "#6A432A",
      style: "curls",
      glasses: true,
    },
  },
  {
    id: "lena",
    name: "Lena",
    initials: "LE",
    color: "#F6D2A8",
    ink: "#43290F",
    role: "Minister of Restorative Snacks",
    tagline: "No damages beyond reasonable crunch.",
    personality:
      "Restitution voter; asks who lost what, what would fix it, and whether the fix can involve one tiny biscuit.",
    grudge: "The phrase 'I thought you did not want it' spoken over an empty wrapper.",
    face: {
      skin: "#70442F",
      hair: "#1D1716",
      style: "afro",
      earrings: true,
    },
  },
];

export const FRIENDS: Person[] = PEOPLE.filter((person) => person.id !== "you");

export const CRIMES: CrimeTemplate[] = [
  {
    id: "fries",
    label: "Fries Theft",
    title: "The Case of the Disappearing Fries",
    accusation:
      "Three fries allegedly left a shared carton for an unauthorised private appointment.",
    evidence:
      "Exhibit A: one empty fry carton. Exhibit B: a napkin with a suspiciously crisp alibi.",
    icon: "fries",
    sentenceId: "fries",
  },
  {
    id: "on-my-way",
    label: "Shower ETA",
    title: "The 'On My Way' That Never Left",
    accusation:
      "The defendant announced departure while still engaged in advanced shower negotiations.",
    evidence:
      "Exhibit A: 'on my way' at 18:42. Exhibit B: a shower review at 19:03 praising the water pressure.",
    icon: "clock",
    sentenceId: "on-my-way",
  },
  {
    id: "charger",
    label: "Charger Hostage",
    title: "The Great Cable Custody Dispute",
    accusation:
      "One charger allegedly entered a private arrangement while its owner's phone faded to 3%.",
    evidence:
      "The cable was found around the defendant's power bank, looking like a cable that knew exactly what it did.",
    icon: "charger",
    sentenceId: "charger",
  },
  {
    id: "hoodie",
    label: "Hoodie Overstay",
    title: "The Borrowed Hoodie That Became a Lifestyle",
    accusation:
      "A temporary hoodie loan allegedly developed long-term residential ambitions.",
    evidence:
      "Exhibit A: a photo captioned 'my whole personality now.' Exhibit B: the owner's name on the laundry label.",
    icon: "hoodie",
    sentenceId: "hoodie",
  },
  {
    id: "left-on-read",
    label: "Read & Posted",
    title: "The Reply That Lived Only in the Mind",
    accusation:
      "A message was left on read while the defendant maintained an active public posting schedule.",
    evidence:
      "Read at 21:14. A new post appeared at 21:15 with the caption 'finally unplugging.'",
    icon: "message",
    sentenceId: "left-on-read",
  },
  {
    id: "saved-seat",
    label: "Saved Seat Theft",
    title: "The Jacket Was Clearly on Duty",
    accusation:
      "A carefully saved seat was allegedly occupied after its denim security detail was disregarded.",
    evidence:
      "A jacket had reserved the chair. The defendant allegedly treated it as a decorative suggestion.",
    icon: "seat",
    sentenceId: "saved-seat",
  },
  {
    id: "playlist",
    label: "Playlist Skipping",
    title: "Four Skips and a Funeral for the Chorus",
    accusation:
      "The shared playlist allegedly suffered repeated unauthorised navigation just before every chorus.",
    evidence:
      "Four skips in seven minutes, each followed by 'trust the process.' The process contained no chorus.",
    icon: "music",
    sentenceId: "playlist",
  },
  {
    id: "last-snack",
    label: "Last Snack",
    title: "The Final Crumb Incident",
    accusation:
      "The last snack was allegedly declared communal by the person already holding it.",
    evidence:
      "One empty wrapper, one satisfied sigh, and a defendant asking whether the bin had further questions.",
    icon: "snack",
    sentenceId: "last-snack",
  },
];

export const SENTENCES: Record<string, Sentence> = {
  fries: {
    title: "The Crisp Restoration Act",
    decree: "Make the fry ecosystem whole, with consent and no mandatory purchases.",
    tasks: [
      "Offer the original fry holder three fries, or a snack they prefer; a sincere fry-free alternative is valid.",
      "Present a 20-second weather report for the carton: expect scattered crumbs with a high chance of crunch.",
      "At the next shared snack, let the original fry holder choose the dip and take the first ceremonial dip.",
    ],
    appealTwist:
      "The appeal uncovers one emergency fry in the original carton. Backfire: add a tiny retirement ceremony for it—two sincere sentences to any willing audience, then let its owner decide its fate.",
  },
  "on-my-way": {
    title: "The Temporal Repair Order",
    decree: "Repair the space-time continuum with updates people can actually use.",
    tasks: [
      "Before the next plan, send one honest ETA with a real number and your current stage of readiness.",
      "Give a five-minute warning when genuinely leaving; leaving emotionally does not count.",
      "Offer the waiting person the next meeting-time choice and add a ten-minute buffer if they want one.",
    ],
    appealTwist:
      "The appeal finds 'on my way' typed beside an unopened conditioner bottle. Backfire: add a three-line soap-opera recap titled 'The Conditioner Cliffhanger' to the chat, warning that it contains no useful travel information.",
  },
  charger: {
    title: "The Cable Accords",
    decree: "Return power to the people, or at least to the person whose phone is at 3%.",
    tasks: [
      "Return the charger loosely coiled, with both ends visible and no mysterious cable origami.",
      "Offer the owner first use for ten minutes, or another interval that suits you both.",
      "With the owner's approval, add a tiny paper name tag to the cable and photograph its important new career.",
    ],
    appealTwist:
      "The appeal exposes a second cable behind the sofa. Backfire: add a charger census, labelling every available lead 'mysterious', 'working', or 'please stop folding me' with each owner's approval.",
  },
  hoodie: {
    title: "The Soft Goods Handover",
    decree: "Restore the hoodie without making laundry a constitutional crisis.",
    tasks: [
      "Agree when and how to return it: clean, dry, folded, and with any pocket treasures disclosed.",
      "Offer the owner first wear at the next get-together, weather and laundry permitting.",
      "Write a two-line postcard from the hoodie beginning 'Wish you were warm'; deliver it privately with the return.",
    ],
    appealTwist:
      "The appeal discovers the owner once borrowed the hoodie too. Backfire: create a shared-custody calendar with exactly one entry—'Ask first'—unless both prefer simple permanent return.",
  },
  "left-on-read": {
    title: "The Communication Loop Closure",
    decree: "Close the communication loop without demanding instant replies forever.",
    tasks: [
      "Answer the original message now, even if the answer is 'I still need time to decide.'",
      "Send one apology of no more than eight words; no paragraph and no disappearing into a documentary series.",
      "Let the original sender choose a low-stakes emoji or sticker to mark the matter resolved.",
    ],
    appealTwist:
      "The appeal finds three more posts timestamped during the alleged reply. Backfire: add a mock out-of-office caption—'Currently online, but not administratively available'—to the private chat, not the public feed.",
  },
  "saved-seat": {
    title: "The Cushion Claims Settlement",
    decree: "Clarify chair law while leaving everyone free to sit elsewhere.",
    tasks: [
      "At the next gathering, offer the displaced person first choice of the available seats.",
      "Make a tiny reserved sign only if they want one; include an absurd title such as Chief Cushion Officer.",
      "Ask before moving anyone's seat marker, then wait for an actual answer rather than interpreting a shrug.",
    ],
    appealTwist:
      "The appeal reveals the rescued seat had a better view of the snacks. Backfire: add a 30-second guided tour of its amenities for any willing listener, then surrender the clipboard; an imaginary clipboard is fine.",
  },
  playlist: {
    title: "The Skip-Button Peace Treaty",
    decree: "Restore the group's delicate musical ceasefire, subject to everyone's vetoes.",
    tasks: [
      "Ask the original DJ whether to replay the skipped track; a veto is final and needs no essay.",
      "Build a three-song peace queue with one pick from each side and one mutually tolerated wildcard.",
      "Before your next skip, ask the group and accept no with only one tasteful sigh.",
    ],
    appealTwist:
      "The appeal uncovers four earlier skips in the log. Backfire: add a dramatic sports-commentary recap for opt-in listeners, then hand one song pick to the original DJ.",
  },
  "last-snack": {
    title: "The Final Crumb Reparations",
    decree: "Balance the snack universe without ordering anyone to buy a banquet.",
    tasks: [
      "Offer a replacement snack or share an agreed alternative; if nobody wants food, a sincere note settles this step.",
      "Give the original snack owner first choice of the next shared treat, including the choice to decline.",
      "Write a two-sentence tribute to the wrapper, focusing on its crinkle and service to crunch.",
    ],
    appealTwist:
      "The appeal locates an identical snack behind the cereal. Backfire: add an optional taste test and award the surviving snack a paper ribbon reading Best Supporting Crunch.",
  },
};

const PLEA_VOICES: Record<string, { lead: string; close: string }> = {
  you: {
    lead: "I plead 'I can explain', while accepting that this phrase has never shortened a meeting.",
    close: "Please weigh my intentions, the evidence, and the fact that I brought my own pen.",
  },
  maya: {
    lead: "I plead mostly innocent, with a generous side of context.",
    close: "If mercy needs a mascot, I am available and have brought optional dip.",
  },
  theo: {
    lead: "I plead not guilty pending a full reconstruction of the timeline, including buffer time.",
    close: "I have annotated the receipts; none required dramatic zooming.",
  },
  priya: {
    lead: "I plead innocent under the precedent of 'we have all had a day'.",
    close: "I request a narrow ruling, a tidy schedule, and no new paperwork after lunch.",
  },
  jules: {
    lead: "I plead not guilty and request that the record reflect this tasteful gasp.",
    close: "If the court requires a closing statement, I have three endings and one optional curtain call.",
  },
  noor: {
    lead: "I plead innocent while remaining open to a surprising third explanation.",
    close: "Let the truth emerge, ideally with a plot twist and adequate hydration.",
  },
  ben: {
    lead: "I plead not guilty, but I have already drafted a solution and a calendar invite.",
    close: "Whatever the verdict, let us fix it in five minutes and keep the group chat charming.",
  },
  zadie: {
    lead: "I plead chaos, which my legal team—a pencil—says is not technically a plea.",
    close: "I accept a fair verdict, provided the minutes include the surprising bit.",
  },
  felix: {
    lead: "I plead innocent: the evidence has excellent tension but several plot holes.",
    close: "I ask for justice, closure, and one well-placed semicolon.",
  },
  lena: {
    lead: "I plead not guilty, subject to a snack break and a look at who actually benefited.",
    close: "May the outcome be fair, restorative, and crunchy only if everyone wants that.",
  },
};

const CRIME_PLEAS: Record<string, string> = {
  fries:
    "The fries were briefly relocated for quality control. I admit the quality was excellent and the control was delicious.",
  "on-my-way":
    "When I said 'on my way', I was spiritually in transit while physically negotiating with a conditioner bottle.",
  charger:
    "I was safeguarding the charger from an untidy drawer. My phone being attached was a coincidence with excellent battery life.",
  hoodie:
    "The hoodie entered my life as a guest, then applied for long-term residency. I was awaiting its paperwork, not avoiding the return label.",
  "left-on-read":
    "I composed a reply with real emotional range and saved it exclusively in my head. Posting was a separate administrative department.",
  "saved-seat":
    "I interpreted the jacket as abstract décor. This was a failure of the humanities, not a hostile expansion of seating territory.",
  playlist:
    "The skip was an investigative tap to establish whether the button still worked. It did. Repeatedly. Science has regrets.",
  "last-snack":
    "I heard the ancient call of 'someone should finish this'. I now accept that someone had a name and it was not necessarily mine.",
};

const JURY_VOICES: Record<
  string,
  { guilty: string; notGuilty: string }
> = {
  you: {
    guilty:
      "Guilty. I reviewed my flexible definition of innocence and found it insufficiently rigid.",
    notGuilty:
      "Not guilty. My reasonable doubt has a clipboard and several firm underlines.",
  },
  maya: {
    guilty:
      "Guilty, but the court recommends mercy, a fresh start, and an optional snack.",
    notGuilty:
      "Not guilty. Let us release this misunderstanding with a tiny lunch and no sequel.",
  },
  theo: {
    guilty:
      "Guilty. The timeline has more holes than the defence, and I have labelled each one Exhibit H.",
    notGuilty:
      "Not guilty. The chain of evidence has a missing link, and I refuse to improvise it.",
  },
  priya: {
    guilty:
      "Guilty. We established a rule, the rule was clear, and the group chat was not a loophole.",
    notGuilty:
      "Not guilty. Precedent requires evidence, not merely a very confident accusation.",
  },
  jules: {
    guilty: "Guilty! I gasped at Exhibit A, and I stand by the gasp.",
    notGuilty:
      "Not guilty. The twist was strong, but reasonable doubt earned the final spotlight.",
  },
  noor: {
    guilty:
      "Guilty, though the minutes should note that a squirrel with a tiny briefcase remains uninterviewed.",
    notGuilty:
      "Not guilty. The obvious explanation is suspiciously well-lit; I prefer the surprising one.",
  },
  ben: {
    guilty:
      "Guilty. Now let us make the repair so simple that we finish before the kettle boils.",
    notGuilty:
      "Not guilty. Good news: we can skip the verdict drama and prevent the sequel instead.",
  },
  zadie: {
    guilty:
      "Guilty, mostly because the evidence put on a little paper hat and I respect commitment.",
    notGuilty:
      "Not guilty. Chaos abstains, and I am merely its enthusiastic stationery manager.",
  },
  felix: {
    guilty:
      "Guilty. The evidence has motive, means, and a third-act reveal with excellent pacing.",
    notGuilty:
      "Not guilty. The plot is compelling, but the clues are doing too much exposition.",
  },
  lena: {
    guilty:
      "Guilty. The remedy is restoration, one sincere apology, and no inflation of snack damages.",
    notGuilty:
      "Not guilty. Only our meeting time was conclusively consumed, and we can all share that cost.",
  },
};

const JURY_REASONS: Record<
  string,
  { guilty: string; notGuilty: string }
> = {
  fries: {
    guilty: "The crisp trail ends at the defendant's napkin; the napkin declines comment.",
    notGuilty:
      "Crumbs are not fingerprints, and the empty carton has failed to identify anyone in a lineup.",
  },
  "on-my-way": {
    guilty: "The ETA travelled farther than the defendant did.",
    notGuilty:
      "The shower's water usage remains hearsay, and 'on my way' has tragically vague jurisdiction.",
  },
  charger: {
    guilty:
      "The battery percentage rose in exact proportion to the owner's percentage dropping.",
    notGuilty:
      "A shared plug is not a signed confession, however smug the charging icon looked.",
  },
  hoodie: {
    guilty: "The cuffs know too much, but the laundry label is decisive.",
    notGuilty:
      "Looking cosy in a hoodie is not ownership, theft, or a recognised legal standard.",
  },
  "left-on-read": {
    guilty:
      "The read receipt and fresh post formed a two-panel graphic novel called Meanwhile.",
    notGuilty:
      "Being online is not the same as having replied, and the timeline deserves a sensible editor.",
  },
  "saved-seat": {
    guilty:
      "The jacket was performing one job—chair security—and deserved professional recognition.",
    notGuilty:
      "A jacket cannot convey clear title to upholstered property, however authoritatively it is draped.",
  },
  playlist: {
    guilty: "The skip log has a rhythm, and unfortunately that rhythm is skip, skip, skip.",
    notGuilty:
      "One skipped track does not prove a pattern; autoplay remains a convenient little mystery.",
  },
  "last-snack": {
    guilty: "The final wrapper offered closing remarks from the bin.",
    notGuilty:
      "A missing snack proves only that snack time occurred, hardly a revelation in this group.",
  },
};

export function person(id: string): Person {
  return PEOPLE.find((candidate) => candidate.id === id) ?? PEOPLE[0]!;
}

export function crime(id: string): CrimeTemplate {
  return CRIMES.find((candidate) => candidate.id === id) ?? CRIMES[0]!;
}

function seedHash(seed: string | number): number {
  const text = String(seed);
  let hash = 0;

  for (let index = 0; index < text.length; index += 1) {
    hash = (hash * 31 + text.charCodeAt(index)) % 2147483647;
  }

  return hash;
}

export function sentenceFor(
  crimeId: string,
  caseSeed?: string | number,
): Sentence {
  const selected = SENTENCES[crime(crimeId).sentenceId] ?? SENTENCES.fries!;

  if (caseSeed === undefined || selected.tasks.length < 2) {
    return selected;
  }

  // A seeded rotation varies repeat case cards without changing the required steps.
  const offset = seedHash(caseSeed) % selected.tasks.length;
  return {
    ...selected,
    tasks: [
      ...selected.tasks.slice(offset),
      ...selected.tasks.slice(0, offset),
    ],
  };
}

export function pleaFor(personId: string, crimeId: string): string {
  const speaker = person(personId);
  const charge = crime(crimeId);
  const voice = PLEA_VOICES[speaker.id] ?? PLEA_VOICES.you!;
  const defence = CRIME_PLEAS[charge.id] ?? CRIME_PLEAS.fries!;

  return `${voice.lead} ${defence} ${voice.close}`;
}

export function juryComment(
  personId: string,
  guilty: boolean,
  crimeId: string,
): string {
  const juror = person(personId);
  const charge = crime(crimeId);
  const voice = JURY_VOICES[juror.id] ?? JURY_VOICES.you!;
  const reason = JURY_REASONS[charge.id] ?? JURY_REASONS.fries!;

  return guilty
    ? `${voice.guilty} ${reason.guilty}`
    : `${voice.notGuilty} ${reason.notGuilty}`;
}
