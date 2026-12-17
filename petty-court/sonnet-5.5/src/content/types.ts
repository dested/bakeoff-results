import type { Category, ExhibitId, FriendId, Plea } from '@/types';

/** Template variables available in every content string. Missing vars are left as-is, so only use the ones listed per field. */
export interface Vars {
  P?: string; // plaintiff name
  D?: string; // defendant name
  thing?: string; // the object of the crime: "fries"
  title?: string; // case title: "The Fries Incident"
  n?: number | string;
  who?: string; // some other friend
  grudge?: string; // text of a grudge: "the Tupperware (2023)"
  sentence?: string; // short sentence label
  vote?: string; // "guilty" | "not guilty"
  name?: string; // the subject of a record line
}

export interface CrimePreset {
  id: string;
  /** What the plaintiff says. Past tense, starts with a verb, NO subject, first person ("Ate my fries."). */
  text: string;
  /** 2-4 word case caption: "The Fries Incident" */
  title: string;
  category: Category;
  exhibit: ExhibitId;
  /** noun for templates: "fries" */
  thing: string;
  /** 1 = mild, 3 = ridiculous. Only used for flavour. */
  silly: 1 | 2 | 3;
}

export interface SentenceT {
  /** Imperative, addressed to the convicted. Supports {P} (the plaintiff, the person who was wronged) {D} (the convicted) {thing}. */
  text: string;
  /** 2-5 word label for cards: "Fry replacement + bow" */
  short: string;
  effort: 'tiny' | 'small' | 'medium';
}

export interface JurorLines {
  /** Said when voting guilty. Short (<= 90 chars). May use {P} {D} {thing}. In this friend's voice. */
  guilty: string[];
  not_guilty: string[];
  /** Quick reactions while testimony is going on. No vars needed. <= 50 chars. */
  during: string[];
  /** Used when this juror holds a grudge against the defendant. Uses {grudge}. */
  grudge: string[];
  /** Used when the juror is guilty of the same kind of thing themselves. Uses {thing}. */
  conflict: string[];
  /** Used (jury duty) when the user votes first. Uses {vote} ("guilty"/"not guilty"). */
  youVoted: string[];
  /** After the verdict, if they were on the winning / losing side. */
  win: string[];
  lose: string[];
}

export interface JudgeLines {
  open: string[]; // "Order! Order in the court of petty crimes." {P} {D}
  readCharge: string[]; // uses {P} {D} {title}
  askPlea: string[];
  /** Judge announcing verdict after the game-show reveal. Uses {D} {n} (guilty votes) */
  guilty: string[];
  not_guilty: string[];
  sentenceIntro: string[];
  mitigationIntro: string[]; // "The court notes, in mitigation:" style lead-ins
  recess: string[]; // when someone pulls "Not funny anymore"
  served: string[]; // when sentence served
  frivolous: string[]; // plaintiff loses big
  appealOpen: string[];
  appealUpheld: string[];
  appealOverturned: string[];
  appealReduced: string[];
  appealBackfire: string[];
  lapse: string[]; // statute of limitations: sentence lapses with a warm pardon
  snackBreak: string[]; // a friend was in court too often today: cooling-off. uses {D}
  declinePetty: string[]; // when a charge isn't petty enough / too mean. Kind, in character.
  pressSustained: string[];
  pressOverruled: string[];
}

export interface BailiffLines {
  allRise: string[];
  servePapers: string[]; // "You've been served" knocks. uses {P}
  order: string[];
  nextCase: string[];
}

export interface AppealBackfire {
  kind: 'doubled' | 'contempt' | 'crossclaim';
  headline: string; // 3-6 words
  text: string; // judge's explanation, 1-2 sentences. {D} {P} {thing}
  /** Optional extra sentence that gets ADDED to the original. */
  sentence?: SentenceT;
}

export interface PressPrompt {
  id: 'objection' | 'really' | 'record';
  label: string; // button label <= 26 chars
  sub: string; // tiny caption <= 40 chars
}

export type InsightKey =
  | `top:${Category}` // most convicted-of category. vars {n}
  | 'clean' // no convictions
  | 'unserved' // has unserved overdue sentences {n}
  | 'allServed'
  | 'appealsWon' | 'appealsLost' | 'backfired'
  | 'harshJuror' | 'softJuror'
  | 'serialPlaintiff' | 'grudges' | 'favourite' | 'rival'
  | 'newbie';

export interface FriendProfile {
  /** one-line summary under the mugshot (what the record says about them) */
  headline: string;
  /** 3 short "known for" bullets (what this record says about them) */
  bullets: string[];
}

export interface Contents {
  CRIMES: CrimePreset[];
  DEFENSE_NOT_GUILTY: Record<Category, string[]>;
  DEFENSE_FLAVOR: Record<FriendId, { pre: string[]; post: string[] }>;
  PLEA_GUILTY: Record<FriendId, string[]>;
  PLEA_NO_CONTEST: Record<FriendId, string[]>;
  PLAINTIFF_STATEMENTS: Record<FriendId, string[]>;
  PRESS_PROMPTS: PressPrompt[];
  PRESS_CRACK: Record<Category, string[]>;
  PRESS_DOUBLE: Record<Category, string[]>;
  PRESS_ZINGER: Record<Category, string[]>;
  USER_DEFENSE_CHIPS: string[];
  USER_PLEA_LINES: Record<Plea, string[]>;
  JURORS: Record<FriendId, JurorLines>;
  REACTION_GENERIC: string[];
  SENTENCES: Record<Category, SentenceT[]>;
  SENTENCES_ANY: SentenceT[];
  SENTENCES_FRIVOLOUS: SentenceT[];
  SENTENCES_CONTEMPT: SentenceT[];
  MITIGATION_GENERIC: string[];
  MITIGATION: Record<FriendId, string[]>;
  MITIGATION_YOU: string[];
  JUDGE: JudgeLines;
  BAILIFF: BailiffLines;
  APPEAL_GROUNDS: Record<Category, string[]>;
  BACKFIRES: AppealBackfire[];
  NAGS: Record<FriendId, [string[], string[], string[]]>; // [gentle, firmer, dramatic]. vars {D}=the convicted {sentence}
  SERVED_REACTIONS: Record<FriendId, string[]>; // plaintiff reacting to a served sentence. {D} {sentence}
  PROOF_CAPTIONS: string[]; // captions on an NPC's "proof" card. {D} {sentence}
  SERVE_OPENERS: Record<FriendId, string[]>; // what a friend says when they serve YOUR case's sentence. {sentence}
  NEW_CASE_OPENERS: Record<FriendId, string[]>; // friend's line when they serve YOU papers. {thing} {title}
  GRUDGE_ABOUT_VOTE: Record<FriendId, string[]>; // a friend's complaint about how YOU voted on their case. {who} {vote}
  EPITHETS: Record<Category, string[]>; // rap-sheet titles by most-convicted category (2 each). e.g. "Repeat Fry Offender"
  INSIGHTS: Record<InsightKey, string[]>; // sentences about someone's record. {n} {name} {who}
  PROFILES: Record<FriendId, FriendProfile>;
  TICKER: string[]; // "{who} is typing a complaint about {D}…" gossip lines for the live strip. {who} {D} {thing}
  FEED: {
    filedAgainstYou: string[]; // {P} {title}
    verdictOnOthers: string[]; // {P} {D} {n} (e.g. "Mags v Dev: guilty 6-3")
    servedByNpc: string[]; // {D} {sentence}
    appealedNpc: string[]; // {D}
    youServed: string[]; // {sentence}
    grudgeBorn: string[]; // {who} {grudge}
    forgiven: string[]; // {who}
  };
}
