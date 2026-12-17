// The shapes everything else is built on. All money is whole cents, all dates are whole days.

export type BankType =
  | "card" | "deposit" | "check" | "transfer" | "standing" | "debit"
  | "refund" | "wages" | "charge" | "interest" | "customer" | "other";

export interface BankLine {
  id: string; idx: number; date: string; day: number; text: string;
  cents: number; balance: number | null;
  type: BankType;
  name: string;            // the name as the bank prints it, without the rest
  refs: string[];          // invoice numbers the bank passes on
  count: number | null;    // "3 INVOICES", "DEPOSIT 4 CHECKS"
  part: number | null;     // "PART 1"
  acct: string | null;     // last four digits a transfer went to
  week: number | null;     // the Monday a card payout is for
  checkNo: string | null;
  foreign: boolean;
}

export type EntryGroup = "receipt" | "card" | "bill" | "refund" | "wages" | "expenses" | "other";

export interface Entry {
  id: string; idx: number; date: string; day: number; kind: string; who: string;
  ref: string; cents: number; by: string; note: string;
  group: EntryGroup;
  refNo: string;           // the digits of an invoice number, or the reference as it is
  checkNo: string | null;
}

/** How a match was arrived at. The UI groups the easy ones by this. */
export type Rule =
  | "reference" | "name" | "several" | "parts" | "deposit" | "card" | "check"
  | "regular" | "transfer" | "refund" | "wages" | "expenses" | "fee" | "typo" | "loose" | "hand";

export type DiffKind = "none" | "card-fee" | "bank-fee" | "swapped" | "digit" | "decimal" | "missing" | "unpaid" | "unknown";

export interface Slip { at: number; right: number; kind: DiffKind }

export interface Candidate {
  bank: number[]; books: number[];
  value: number;           // log-odds against leaving every line in it open
  diff: number;            // bank less books
  diffKind: DiffKind;
  rule: Rule;
  facts: string[];         // plain-language reasons, strongest first
  doubts: string[];        // plain-language reasons against
  slips?: Slip[];          // which entry could have been typed wrong, the likeliest first
}

/** An entry whose date cannot be right, going by the payment and by the invoices numbered next to it. */
export interface DateOff { at: number; day: number; next: string }

export interface Match extends Candidate {
  dateOff?: DateOff;
  margin: number;          // how much worse the best story without this match is
  sure: boolean;
  why: string;
  rivals: Candidate[];     // the next best explanations for the same lines
}

export type LooseReason =
  | "last-year-check" | "bank-charge" | "interest" | "not-written-down" | "paid-twice" | "subscription"
  | "entered-twice" | "year-end" | "year-end-check" | "year-end-card" | "never-arrived" | "never-left" | "unknown";

export interface Loose {
  side: "bank" | "books"; idx: number; reason: LooseReason; why: string;
  twin?: { bank?: number; books?: number };   // the line it doubles
  rivals: Candidate[];
  sure: boolean;
}

export interface Finding {
  id: string;
  level: "tell" | "check" | "fine";
  title: string;
  who: string | null;
  bank: number[]; books: number[];
  cents: number;
  why: string;              // one paragraph, for the file
  quiet: string;            // the same without saying who, for a reader who need not know
  rests: string[];          // what it rests on, one fact each
  unknown: string[];        // what the two files cannot show
  ask: string[];            // what to do or ask next
}

export interface NameLink { bankName: string; who: string; score: number; byRef: number; named: number; byAmount: number; lines: number; different: boolean }

export interface Year {
  bank: BankLine[]; books: Entry[];
  year: number; firstDay: number; lastDay: number;
  opening: number; closing: number;
}

export interface Result {
  matches: Match[]; loose: Loose[]; findings: Finding[]; names: NameLink[];
  fee: { rate: number; each: number; weeks: number; exact: number } | null;
  ms: number;
}
