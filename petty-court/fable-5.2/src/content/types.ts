// Shared content contracts. The engine (src/engine) consumes these; the writing lives in the sibling files.
export type FriendId = 'dev' | 'bea' | 'marcus' | 'priya' | 'ollie' | 'jo' | 'kenji' | 'wren';
/** a real person added at the table (pass-and-play). The engine treats them like the player: they plead and serve for themselves. */
export type GuestId = `g${number}`;
export type PersonId = FriendId | 'you' | GuestId;

export type CrimeCat = 'food' | 'late' | 'borrowed' | 'texting' | 'spoilers' | 'home' | 'vibes' | 'promises';

/**
 * Template tokens allowed in any line:
 *   {P} plaintiff's name, {D} defendant's name, {thing} the object of the crime ("the fries"),
 *   {charge} the formal charge, {memory} a remembered grievance phrase supplied by the engine
 *   (reads like "you voted guilty over the fries" — written so it fits after "that" / "when").
 * When the user is involved their name is substituted like anyone else's.
 */
export interface CrimePreset {
  id: string;
  cat: CrimeCat;
  /** Chip text in the plaintiff's own words, max ~28 chars: "Ate my fries" */
  chip: string;
  /** Noun phrase with article, lower case: "the fries" */
  thing: string;
  /** Pompous formal charge, Title Case, max ~40 chars: "Grand Theft Potato" */
  charge: string;
  /** One-line invented statute, deadpan: "Snack Act s.3 — a fry offered is a gift; a fry taken is a felony." */
  statute: string;
  /** lower-case words/phrases for matching free-typed crimes to this preset */
  keywords: string[];
  /** 3 one-sentence pieces of evidence the plaintiff can submit about someone else ("They said..."), max ~110 chars each */
  damning: string[];
  /** 2 one-sentence accusations a friend levels at the user, addressed to "you", max ~110 chars */
  accuseYou: string[];
}

export interface SentencePreset {
  id: string;
  /** categories this sentence fits; empty array = fits anything */
  cats: CrimeCat[];
  /** max ~26 chars: "Nature Documentary" */
  title: string;
  /** Full sentence using {D} and {P}: "{D} must narrate {P}'s next meal in the voice of a nature documentary." */
  text: string;
  /** 2-3 first-person proof-of-service messages a friend sends after doing it (any friend could say them) */
  proof: string[];
}

export type Quirk = 'charmer' | 'stickler' | 'solidarity' | 'receipts' | 'follower' | 'drama' | 'hype' | 'grudge';

export interface Friend {
  id: FriendId;
  name: string;
  /** "The Fry Bandit" */
  epithet: string;
  /** 1–2 sentences, court-clerk voice */
  bio: string;
  /** signature colour (hex) used behind their face */
  color: string;
  /** 0..1 baseline tendency to vote guilty */
  strict: number;
  /** 0..1 how often they file cases */
  litigious: number;
  harshOn: CrimeCat[];
  softOn: CrimeCat[];
  /** what they tend to get sued for */
  commits: CrimeCat[];
  quirk: Quirk;
  /** the court's character-witness note — something genuinely nice, one sentence */
  redeeming: string;
  /** friends they have standing beef with before the user ever arrives */
  beefWith: FriendId[];
}

export interface FriendLines {
  /** accused: admits it (unrepentant or sheepish) */
  pleaGuilty: string[];
  /** accused: denies it with an absurd defence */
  pleaNotGuilty: string[];
  /** accused: "guilty, with an explanation" */
  pleaExcuse: string[];
  /** juror comment when voting guilty (any crime) */
  voteGuilty: string[];
  /** juror comment when voting not guilty (any crime) */
  voteNotGuilty: string[];
  /** juror comment voting guilty on a crime they are harsh on */
  harsh: string[];
  /** juror comment voting not guilty on a crime they commit themselves */
  soft: string[];
  /** juror comment voting against someone because of a grudge. MUST contain {memory} */
  grudge: string[];
  /** juror comment siding with a friend they like */
  ally: string[];
  /** opening line when they take the USER to court (addressed to "you") */
  accuseOpen: string[];
  /** reaction on being found guilty */
  convicted: string[];
  /** reaction on being found not guilty */
  acquitted: string[];
  /** as plaintiff, on winning */
  won: string[];
  /** as plaintiff, on losing */
  lost: string[];
  /** grumble that accompanies their proof of service */
  served: string[];
  /** announcing they are appealing */
  appeal: string[];
  /** nudging the user to serve a sentence the user owes them */
  nudge: string[];
  /** to the user after the user voted guilty against them */
  youVotedAgainst: string[];
  /** to the user after the user voted not guilty for them */
  youVotedFor: string[];
  /** rebuttal the accused fires back mid-trial at a juror who voted guilty. May use {J} for that juror's name */
  rebuttal: string[];
}
