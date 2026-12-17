// Core data model for Roo Court.

export type PersonId =
  | 'you'
  | 'dev'
  | 'marisol'
  | 'tom'
  | 'priya'
  | 'jules'
  | 'nana'
  | 'kenji'
  | 'bea'
  | 'biscuit';

export type NpcId = Exclude<PersonId, 'you'>;

export type Mood = 'neutral' | 'smug' | 'shocked' | 'angry' | 'sad' | 'happy';

export type CrimeCategory =
  | 'food' // fries, last slice, leftovers
  | 'late' // "on my way" from the shower
  | 'borrow' // charger since March, hoodie, tupperware
  | 'chat' // left on read, reply-all, voice notes, 4am memes
  | 'home' // thermostat, good blanket, dishes, the aux
  | 'spoiler' // spoilers, watching ahead
  | 'social' // dibs violations, shotgun, photo crimes
  | 'misc';

/** Names of the drawn crime icons in src/art/CrimeIcon.tsx */
export type IconName =
  | 'fries'
  | 'pizza'
  | 'dumpling'
  | 'shower'
  | 'clock'
  | 'charger'
  | 'hoodie'
  | 'tupperware'
  | 'chat'
  | 'voicenote'
  | 'thermostat'
  | 'blanket'
  | 'tv'
  | 'aux'
  | 'camera'
  | 'finger'
  | 'car'
  | 'plant'
  | 'gavel';

/** Names of the drawn "photos" in src/art/EvidencePhoto.tsx (the evidence locker). */
export type PhotoName =
  | 'empty-fries'
  | 'phone-1pct'
  | 'shower-phone'
  | 'thermostat-cold'
  | 'last-slice-gone'
  | 'tv-spoiler'
  | 'served-fries'
  | 'returned-charger'
  | 'apology-note';

export interface Crime {
  id: string;
  /** Legal name. "Fry Larceny in the First Degree" */
  title: string;
  /** What a normal person would say. "Ate my fries" */
  plain: string;
  category: CrimeCategory;
  icon: IconName;
  /** 1 = parking ticket, 3 = the trial of the century */
  severity: 1 | 2 | 3;
  /** Placeholder text for the one damning sentence. */
  evidencePrompt: string;
  /** A few ready-made damning sentences (used by NPCs and for "suggest"). */
  evidenceLines: string[];
  /** The object of the crime, used in dialogue: "the fries", "my charger" -> {thing} */
  thing: string;
}

export interface SentenceDef {
  id: string;
  /** Imperative, addressed to the convict: "Buy the plaintiff a large fries and present it on one knee." */
  text: string;
  /** Short label for the wheel: "Fries on one knee" */
  short: string;
  category: CrimeCategory | 'any';
  /** What counts as proof: "A photo of the fries, mid-kneel." */
  proof: string;
  /** Hours given to serve it. */
  hours: number;
}

export type Evidence =
  | { kind: 'line'; text: string }
  | { kind: 'drawing'; strokes: Stroke[]; w: number; h: number; text?: string }
  | { kind: 'photo'; uri: string; text?: string }
  | { kind: 'locker'; photo: PhotoName; text?: string };

export interface Stroke {
  color: string;
  width: number;
  points: number[]; // flat x,y,x,y...
}

export type Vote = 'guilty' | 'not_guilty';
export type Plea = 'guilty' | 'not_guilty' | 'no_contest';

export interface ChatMsg {
  id: string;
  /** who speaks: a person or the judge/court */
  from: PersonId | 'judge' | 'court';
  text: string;
  /** ms since case.filedAt when it appears */
  at: number;
  kind: 'plea' | 'comment' | 'vote' | 'rebuttal' | 'system' | 'objection';
  vote?: Vote;
  mood?: Mood;
}

export type CaseStatus =
  | 'awaiting_plea' // the defendant (you) has to answer
  | 'in_session' // jury deliberating
  | 'verdict_ready' // all votes in, verdict not yet revealed
  | 'sentenced' // guilty, sentence being served
  | 'appealing'
  | 'served' // sentence done
  | 'acquitted'
  | 'dismissed'; // recess called / mercy / filter

export interface SentenceState {
  defId: string;
  text: string;
  short: string;
  proof: string;
  dueAt: number;
  doubled?: boolean;
  extra?: string; // added by a failed appeal
  servedAt?: number;
  proofEvidence?: Evidence;
  mercy?: boolean;
  mercyAsked?: boolean;
  /** times the plaintiff sent the proof back (the court allows one) */
  rejected?: number;
  /** when the plaintiff answers a plea for mercy, and what they will say */
  mercyAt?: number;
  mercyWill?: boolean;
  extra2?: string;
  proofAt?: number;
  /** NPC plaintiff accepts the player's proof at this time */
  acceptAt?: number;
}

export interface AppealState {
  filedAt: number;
  by: PersonId;
  resolvesAt: number;
  outcome: 'overturned' | 'upheld' | 'backfired';
  seen?: boolean;
}

export interface Case {
  id: string;
  no: number; // case number shown as No. 0047
  plaintiff: PersonId;
  defendant: PersonId;
  crimeId: string;
  /** custom charge text when the plaintiff typed their own (already passed the petty filter) */
  customCharge?: string;
  evidence: Evidence;
  filedAt: number;
  jurors: PersonId[];
  plea?: Plea;
  pleaAt?: number;
  messages: ChatMsg[];
  votes: Partial<Record<PersonId, Vote>>;
  /** ms offset after filedAt when the jury is done */
  votesDoneAt?: number;
  status: CaseStatus;
  verdict?: Vote;
  verdictSeen?: boolean;
  verdictAt?: number;
  sentence?: SentenceState;
  appeal?: AppealState;
  /** cases filed before the player arrived */
  historic?: boolean;
  dismissReason?: string;
  nickname?: string;
  /** when an NPC convict sends proof */
  npcServeAt?: number;
  npcAppealAt?: number;
  overturned?: boolean;
  contempt?: boolean;
  recessAt?: number;
  lastNagAt?: number;
  /** when the NPC jurors finished, if the player still has to vote */
  npcVotesDoneAt?: number;
  nagCount?: number;
}

export interface Grudge {
  from: PersonId;
  to: PersonId;
  level: number; // 0..10
  reason: string;
  since: number;
}
