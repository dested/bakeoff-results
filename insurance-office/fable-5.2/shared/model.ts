// What travels between the server and the pages. Money is always whole cents, dates are YYYY-MM-DD.

export type Role = 'INTAKE' | 'ADJUSTER' | 'SUPERVISOR' | 'AUDITOR';
export type Status = 'new' | 'open' | 'decided' | 'closed';
export type PayStatus = 'paid' | 'waiting' | 'void';
export type Product = 'HOME' | 'CAR' | 'BOAT';

export const STATUSES: Status[] = ['new', 'open', 'decided', 'closed'];
export const OFFICES = ['North Shore', 'South Shore', 'Harbor'];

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

export type StepKey = 'assign' | 'call' | 'refuse' | 'estimate' | 'decide' | 'pay' | 'sign' | 'close' | 'done';

export interface Step {
  key: StepKey;
  text: string; // what has to happen, as an instruction
  why: string; // why it is on the desk now, in one sentence
  fact: string; // the same without the diary's words, for those who may not read them
  due: string | null;
  late: number; // days past due, 0 when it is not late yet
  heat: number; // what the morning is sorted by
}

export type Why = '' | 'before' | 'after' | 'kind';

export interface ClaimRow {
  id: string;
  status: Status;
  version: number;
  policyId: string;
  customerId: string;
  customer: string;
  phone: string;
  town: string;
  office: string;
  product: Product;
  insured: string;
  adjusterId: string | null;
  loss: string;
  lossDate: string;
  reported: string;
  closed: string | null;
  place: string;
  what: string;
  estimateCents: number | null;
  reserveCents: number;
  limitCents: number;
  deductibleCents: number;
  covered: boolean;
  coverWhy: Why;
  policyStart: string;
  policyEnd: string | null;
  // money, null for intake
  grossCents: number | null;
  recoveredCents: number | null;
  paidCents: number | null;
  waitingCents: number | null;
  toPayCents: number | null; // still to go out: estimate, less deductible, less paid and waiting
  // time
  lastActivity: string;
  ageDays: number;
  quietDays: number;
  overdue: boolean;
  followUp: string | null;
  followUpWhy: string | null;
  contacted: boolean;
  lastNote: { at: string; by: string; text: string } | null;
  lastWork: string; // when the person who has it, or money, last moved it
  word: { at: string; by: string; text: string; many: boolean } | null; // what somebody else wrote since
  assignedOn: string | null;
  assignedBy: string | null;
  justHanded: boolean; // handed over, and the new adjuster hasn't touched it yet
  sentBack: { id: string; by: string; on: string; why: string; amountCents: number; payee: string } | null;
  otherName: string | null;
  otherPhone: string | null;
  step: Step;
  flags: string[];
}

export interface PaymentRow {
  id: string;
  claimId: string; // as written in the file, also when there is no such claim
  claimMissing: boolean;
  customer: string;
  office: string;
  product: Product | null;
  adjusterId: string | null;
  claimStatus: Status | null;
  date: string;
  payee: string;
  amountCents: number; // minus: money that came back
  status: PayStatus;
  enteredBy: string;
  signedBy: string | null;
  memo: string;
  stoppedBy: string | null;
  stoppedOn: string | null;
  stoppedWhy: string | null;
}

export interface CustomerRow {
  id: string;
  name: string;
  born: number;
  phone: string;
  email: string;
  address: string;
  town: string;
  since: string;
  alsoId: string | null; // the second number the same person had
  alsoName: string | null;
  policies: number;
  active: number;
  claims: number;
  openClaims: number;
}

export interface PolicyRow {
  id: string;
  customerId: string;
  customer: string;
  town: string;
  office: string;
  product: Product;
  insured: string;
  covers: string[];
  limitCents: number;
  deductibleCents: number;
  premiumCents: number;
  start: string;
  end: string | null;
  endedBecause: string;
  active: boolean;
  claims: number;
  openClaims: number;
}

export interface HistoryRow {
  n: number;
  at: string;
  userId: string;
  claimId: string | null;
  about: string | null; // payment, customer or finding the line is about
  field: string;
  from: string | number | boolean | null;
  to: string | number | boolean | null;
  detail: string | null;
  version: number | null;
}

export interface NoteRow {
  id: number;
  at: string;
  by: string;
  text: string;
  hidden?: boolean;
  old: boolean;
  call: 'reached' | 'tried' | null;
  back: boolean; // taken back with the change it was written with
}

export interface FileRow {
  id: number;
  name: string;
  type: string;
  size: number;
  by: string;
  at: string;
}

export interface Finding {
  id: number;
  kind: string;
  office: string | null;
  claimId: string | null;
  customerId: string | null;
  paymentId: string | null;
  text: string;
  action: string;
  open: boolean;
  settledBy: string | null;
  settledAt: string | null;
  settledText: string | null;
}

export interface ClaimFile {
  claim: ClaimRow;
  customer: CustomerRow;
  policy: PolicyRow;
  otherPolicies: PolicyRow[];
  otherClaims: ClaimRow[];
  payments: PaymentRow[] | null;
  notes: NoteRow[];
  files: FileRow[];
  history: HistoryRow[];
  findings: Finding[];
  old: { kind: string; id: string; row: Record<string, string> }[];
}
