export type Role = "INTAKE" | "ADJUSTER" | "SUPERVISOR" | "AUDITOR";
export type Status = "new" | "open" | "decided" | "closed";

export interface Person {
  id: string;
  name: string;
  role: Role;
  team: string | null;
  limitCents: number | null;
  started: string;
  left: string | null;
}

export interface Codes {
  products: Record<string, string>;
  losses: Record<string, string>;
}

export type Tone = "red" | "amber" | "blue" | "grey";

export interface Assessment {
  /** What should happen next, in a few words. */
  next: string;
  act: "assign" | "start" | "estimate" | "decide" | "pay" | "wait" | "close" | "release" | "duplicate" | "chase" | "none";
  /** Why it matters today (empty for quiet claims). */
  why: string;
  tone: Tone;
  score: number;
  /** The customer has been asking. */
  chasing: boolean;
  silentDays: number;
  ageDays: number;
  overdue: boolean;
  /** Still to be paid to finish, or null when it can't be worked out. */
  owedCents: number | null;
}

/** One claim as a row in any list. */
export interface ClaimRow extends Assessment {
  id: string;
  status: Status;
  policyId: string;
  customerId: string;
  customer: string;
  town: string;
  product: string;
  office: string;
  adjusterId: string | null;
  loss: string;
  lossDate: string;
  reported: string;
  closed: string | null;
  lastActivity: string;
  estimateCents: number | null;
  reserveCents: number;
  paidCents: number | null;
  waitingCents: number | null;
  covered: boolean;
  flags: string[];
  duplicateOf: string | null;
  version: number;
  /** "Look at this again on …" */
  followUp: string | null;
  followUpNote: string | null;
  /** What was decided, once it was: we pay, or we don't. */
  decision: "pay" | "deny" | null;
  decisionReason: string | null;
  mine: boolean;
}

export interface PaymentRow {
  id: string;
  claimId: string;
  date: string;
  payee: string;
  amountCents: number;
  status: "issued" | "held" | "void";
  enteredBy: string;
  signedBy: string | null;
  signedAt: string | null;
  stopReason: string | null;
  /** Whether signing it is expected to take it off the reserve. */
  takeOff?: number;
}

export interface Finding {
  id: number;
  kind: string;
  claimId: string | null;
  customerId: string | null;
  paymentId: string | null;
  message: string;
  amountCents: number | null;
  other: string | null;
}

export interface NoteRow {
  id: number;
  at: string;
  by: string;
  text: string | null; // null when hidden from this person
}

export interface HistoryRow {
  seq: number;
  at: string;
  userId: string;
  claimId: string | null;
  field: string;
  from: unknown;
  to: unknown;
  detail: string | null;
}

export interface ClaimFull {
  claim: ClaimRow & { place: string; story: string; closedReason: string | null };
  policy: {
    id: string;
    office: string;
    product: string;
    insured: string;
    covers: string[];
    limitCents: number;
    deductibleCents: number;
    premiumCents: number;
    start: string;
    end: string | null;
    endedBecause: string | null;
  };
  customer: {
    id: string;
    name: string;
    born: number;
    phone: string;
    email: string | null;
    address: string;
    town: string;
    since: string;
    records: { id: string; name: string }[];
  };
  money: {
    estimateCents: number | null;
    deductibleCents: number;
    reserveCents: number;
    limitCents: number;
    paidOutCents: number | null;
    recoveredCents: number | null;
    netPaidCents: number | null;
    waitingCents: number | null;
    limitRoomCents: number | null;
    owedCents: number | null;
  };
  payments: PaymentRow[] | null;
  notes: NoteRow[];
  history: HistoryRow[];
  findings: Finding[];
  related: {
    id: string;
    policyId: string;
    product: string;
    loss: string;
    lossDate: string;
    status: Status;
    adjusterId: string | null;
    canOpen: boolean;
  }[];
  otherPolicies: { id: string; product: string; insured: string; start: string; end: string | null; covers: string[] }[];
  can: {
    work: boolean;
    pay: boolean;
    reserve: boolean;
    status: boolean;
    assign: boolean;
    note: boolean;
    seeMoney: boolean;
  };
  payees: string[];
  /** Set when a payment of yours was sent back here: the next one needs a signature whatever its size. */
  sentBack: string | null;
  files: { id: number; claimId: string; name: string; type: string; size: number; addedBy: string; addedAt: string; removedAt: string | null }[];
}
