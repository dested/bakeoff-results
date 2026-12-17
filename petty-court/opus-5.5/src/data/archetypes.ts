import type { CrimeCategory } from '@/engine/types';

// What a person's record says about them. Shown on the rap sheet.
// Notes avoid pronouns so they read the same whether the sheet is yours or a friend's.
// Title notes also go on the share card, so they stay short (two lines there: under ~58 characters).

export interface TitleNote {
  title: string;
  note: string;
}

/**
 * Most-convicted category -> rap sheet title + one-line judge's note. Used when the convictions in that
 * category are a mix of crimes, so these stay general: no naming a crime the person wasn't convicted of.
 */
export const CRIME_TITLES: Record<CrimeCategory, TitleNote> = {
  food: { title: 'Serial Snacker', note: 'Last seen near a plate that belonged to someone else.' },
  late: { title: 'Professionally En Route', note: 'Five minutes away since records began.' },
  borrow: { title: 'Long-Term Borrower', note: 'Everything borrowed. Nothing returned. Lids included.' },
  chat: { title: 'Group Chat Menace', note: 'The group chat has screenshots. Many screenshots.' },
  home: { title: 'Domestic Disturbance', note: 'The household has filed a joint complaint.' },
  spoiler: { title: 'Known Spoiler', note: 'Knows how it ends. Cannot keep it in.' },
  social: { title: 'Etiquette Outlaw', note: 'Broke the unwritten rules. They are written now.' },
  misc: { title: 'Uncategorised Menace', note: 'Crimes so specific the court had to invent new paperwork.' },
};

/** Crime id -> title, when one crime clearly leads the person's convictions. Custom charges use the category. */
export const CRIME_ID_TITLES: Partial<Record<string, TitleNote>> = {
  fries: { title: 'Fry Larcenist', note: 'Asked for one fry. Took the carton.' },
  lastslice: { title: 'Last-Slice Opportunist', note: 'Was not going to take it. Took it.' },
  leftovers: { title: 'Leftover Raider', note: 'Reads the name on the label. Eats it anyway.' },
  onmyway: { title: 'Allegedly En Route', note: '"On my way," typed from the shower. Again.' },
  fiveminutes: { title: 'Five-Minute Fabulist', note: 'Five minutes is a feeling, not a unit.' },
  charger: { title: 'Charger Collector', note: 'Holder of many chargers. Owner of none.' },
  hoodie: { title: 'Hoodie Annexer', note: 'Borrowed it once. Lives in it now.' },
  tupperware: { title: 'Tupperware Hoarder', note: 'Has every lid in the group. Returns none.' },
  leftonread: { title: 'Read-Receipt Menace', note: 'Seen. Not replied. Seen again. Still not replied.' },
  voicenote: { title: 'Unlicensed Podcaster', note: 'Voice notes with chapters. Some with an interval.' },
  replyall: { title: 'Reply-All Hazard', note: 'Everyone got it. Everyone.' },
  thermostat: { title: 'Thermostat Tyrant', note: 'Has opinions about the dial. Acts on them.' },
  blanket: { title: 'Blanket Bandit', note: 'Last known address of the good blanket.' },
  dishes: { title: 'Soak Artist', note: 'Leaves it to soak. For days. Calls it a process.' },
  aux: { title: 'Aux Hijacker', note: 'Took the aux. Played one song. Forty times.' },
  spoilers: { title: 'Finale Leaker', note: 'Knows how it ends. Shared it. Unprompted.' },
  watchedahead: { title: 'Binge Defector', note: 'Watched ahead. Then acted surprised.' },
  facespoiler: { title: 'Poker-Face Failure', note: 'Said nothing. The face said everything.' },
  shotgun: { title: 'Dibs Outlaw', note: 'Called shotgun from indoors. More than once.' },
  badphoto: { title: 'Bad-Angle Paparazzo', note: 'Posted the blurry one. On purpose.' },
  couchspot: { title: 'Seat Squatter', note: 'The spot was taken. Sat in it anyway.' },
  noworries: { title: 'Passive Aggressor', note: '"No worries." There were worries.' },
  plant: { title: 'Overwaterer at Large', note: 'The plant was fine. Then came the watering can.' },
  rename: { title: 'Rogue Rebrander', note: 'Renamed the group chat. Nobody voted.' },
};

/**
 * `clean` and `newcomer` are headline titles for people with no convictions; the rest describe how someone
 * behaves in court (the "In court" box). The two lists never share a title, so the sheet never repeats itself.
 */
export const STYLE_TITLES: {
  litigious: TitleNote;
  teflon: TitleNote;
  hangingJuror: TitleNote;
  softJuror: TitleNote;
  fugitive: TitleNote;
  doesTheirTime: TitleNote;
  appealGambler: TitleNote;
  mercyGiver: TitleNote;
  spectator: TitleNote;
  unknown: TitleNote;
  neverSued: TitleNote;
  acquittedOnly: TitleNote;
  awaitingTrial: TitleNote;
  firstOffender: TitleNote;
  regular: TitleNote;
  clean: TitleNote;
  newcomer: TitleNote;
} = {
  litigious: { title: 'Frequent Filer', note: 'Files cases the way other people send memes.' },
  teflon: { title: 'Teflon Defendant', note: 'Charged often. Convicted never. The court is looking into it.' },
  hangingJuror: { title: 'Hanging Juror', note: 'Votes guilty before the evidence finishes loading.' },
  softJuror: { title: 'Soft Touch', note: 'Believes every excuse. Wrong every time. Undeterred.' },
  fugitive: { title: 'Fugitive from Justice', note: 'Sentences outstanding. Whereabouts unknown. Probably the shower.' },
  doesTheirTime: { title: 'Model Inmate', note: 'Every sentence served, on time, with proof. Frankly suspicious.' },
  appealGambler: { title: 'Appeal Gambler', note: 'Double or nothing, every time. Mostly double.' },
  mercyGiver: { title: 'The Merciful', note: "Won, then let it go. The court doesn't understand it, but respects it." },
  spectator: { title: 'Gallery Regular', note: 'Has judged others. Has never been judged. Convenient.' },
  unknown: { title: 'Unknown Quantity', note: 'Has not sued, been sued or sat on a jury. Yet.' },
  neverSued: { title: 'Never the Defendant', note: 'Sues others. Has never been sued. The group chat has noticed.' },
  acquittedOnly: { title: 'Benefit of the Doubt', note: 'Charged, then cleared. The jury liked the vibe.' },
  awaitingTrial: { title: 'Awaiting Trial', note: 'Charges pending. Bail set at one (1) snack.' },
  firstOffender: { title: 'First Offender', note: 'One conviction. The court calls that a warm-up.' },
  regular: { title: 'Known to the Court', note: 'Knows the way in. Knows where the snacks are.' },
  // headline titles only
  clean: { title: 'Clean Record', note: 'No convictions on file. The court is watching closely.' },
  newcomer: { title: 'New to the Docket', note: 'No record yet. Give it a week.' },
};

/**
 * Who a judge's note may be said about. Anything about pleas, sentences or giving things back is said only
 * about someone who has actually been the defendant.
 * - seen: has filed, been charged or sat on a jury
 * - plaintiff: has filed a case
 * - defendant: has been charged (with `cat`: charged in that category)
 * - pleaded: pleaded not guilty at a trial that reached a verdict (with `cat`: in that category)
 * - convicted: has a conviction (with `cat`: in that category)
 * - owes: has a sentence still to serve
 * - juror: has sat on a jury
 * - clean: no convictions
 */
export type NoteNeed = 'seen' | 'plaintiff' | 'defendant' | 'pleaded' | 'convicted' | 'owes' | 'juror' | 'clean';

export interface JudgeNote {
  /** {name} follows the "you" rule: object, or past/modal subject only. {names} is the possessive. */
  text: string;
  need?: NoteNeed;
  cat?: CrimeCategory;
}

/** Judge Roo's closing remark. One is picked from the notes that fit the person's record. */
export const JUDGE_NOTES: JudgeNote[] = [
  { text: 'The court has seen {name} before. The court will see {name} again.', need: 'seen' },
  { text: 'Forty years on the bench and {name} still surprised me. Once.', need: 'seen' },
  { text: 'Do not lend {name} anything with a plug.', need: 'convicted', cat: 'borrow' },
  { text: '{name} pleaded not guilty with crumbs in evidence. Bold.', need: 'pleaded', cat: 'food' },
  { text: 'If {name} said five minutes, the court recommends packing a lunch.', need: 'defendant', cat: 'late' },
  { text: 'The court would trust {name} with its wig. Not with its fries.', need: 'defendant', cat: 'food' },
  { text: "{name} would make an excellent lawyer. That's not a compliment.", need: 'plaintiff' },
  { text: '{names} known associates: the jury, the snacks, Biscuit.', need: 'seen' },
  { text: "The court's advice to {name}: return the charger. Any charger. All of them.", need: 'defendant', cat: 'borrow' },
  { text: "The court's advice to {name}: serve the sentence. The proof will not photograph itself.", need: 'owes' },
  { text: 'Mostly harmless. Occasionally fries-adjacent.' },
  { text: '{name} once waited for the jury with snacks. The court remembers kindness.', need: 'seen' },
  { text: "The court keeps a folder on {name}. It's a fun folder." },
  { text: 'The court has nothing on {name}. Yet.', need: 'clean' },
  { text: 'As a juror, {name} could not be bribed. Not for less than two snacks.', need: 'juror' },
];
