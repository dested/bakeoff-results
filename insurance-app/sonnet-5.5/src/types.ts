// Shared data model. The server (server/index.js + shared/seed.js) returns exactly these shapes.
// All dates are ISO-8601 strings. All money is integer cents.

export type PolicyKind = 'home' | 'auto' | 'boat';

export interface Customer {
  id: string;
  name: string; // 'Nora J. Whitlock'
  firstName: string; // 'Nora'
  email: string;
  phone: string;
  address: { line1: string; city: string; state: string; zip: string };
  memberSince: string;
}

export interface Fact {
  label: string;
  value: string;
}

export interface CoverageItem {
  title: string; // 'Hitting a deer or other animal'
  text: string; // plain words, 1-3 short sentences, no jargon
  youPay?: string; // '$250', 'Nothing', 'The first $1,000'
}

export interface InsuranceCard {
  title: string; // 'Auto insurance ID card'
  insured: string; // 'Nora J. Whitlock'
  subject: string; // '2019 Subaru Outback'
  subjectLines: Fact[]; // [{label:'VIN', value:'…'}, {label:'Plate', value:'7KDL412 (MN)'}]
  policyNumber: string;
  effective: string;
  expires: string;
  insurer: string; // 'Harbor & Pine Mutual Insurance Company'
  naic: string;
  limitsLine?: string; // 'Liability 100/300/100'
  claimsPhone: string;
}

export interface Policy {
  id: PolicyKind;
  kind: PolicyKind;
  name: string; // 'Home' | 'Car' | 'Boat'
  headline: string; // '2019 Subaru Outback'
  detail: string; // 'Plate 7KDL412'
  number: string;
  effective: string;
  expires: string;
  premiumCents: number; // per month
  summary: string; // one friendly sentence: what this policy is for
  limits: Fact[]; // the most we pay, in words: {label:'Rebuilding your house', value:'Up to $385,000'}
  youPay: Fact[]; // deductibles etc: {label:'Hitting a deer, hail, theft, glass', value:'$250'}
  covered: CoverageItem[];
  notCovered: CoverageItem[];
  depends: CoverageItem[]; // "it depends" situations
  card?: InsuranceCard; // auto and boat have cards
}

export type Verdict = 'yes' | 'yes-but' | 'depends' | 'no';
export interface Scenario {
  id: string;
  policy: PolicyKind;
  ask: string; // 'A deer runs into my car'
  keywords: string[]; // lowercase words people might type: ['deer','animal','moose','elk']
  verdict: Verdict;
  short: string; // 'Yes. Comprehensive covers this.'
  text: string; // plain words, 1-3 sentences
  youPay: string; // '$250' | 'Nothing' | 'All of it' | 'Depends'
  tip?: string; // 'Photograph the damage before you move the car.'
  claimKind?: ClaimKind; // when there is a "Report this" button
}

export type ClaimKind = 'animal' | 'crash' | 'theft' | 'home' | 'storm' | 'boat' | 'other';
export type ClaimStatus =
  | 'received'
  | 'with_adjuster'
  | 'waiting_on_you'
  | 'in_review'
  | 'approved'
  | 'paid'
  | 'closed';

export interface Adjuster {
  name: string; // 'Priya Raman'
  role: string; // 'Auto & boat claims adjuster'
  phone: string;
  hours: string; // 'Mon–Fri 8–5, usually replies within an hour'
  initials: string;
  color: string; // hex avatar colour
}

export interface Step {
  key: string;
  label: string; // 'We received your claim'
  state: 'done' | 'now' | 'todo';
  at?: string;
  note?: string;
}

export interface Task {
  id: string;
  title: string; // "Your plumber's invoice"
  detail: string;
  kind: 'photo' | 'document' | 'answer';
  done: boolean;
  dueAt?: string;
}

export interface Photo {
  id: string;
  url: string; // '/api/media/<name>.jpg' from the server, or a data: URL locally
}

export interface Message {
  id: string;
  clientId?: string; // idempotency key for customer messages
  claimId: string;
  from: 'adjuster' | 'customer' | 'system';
  name: string;
  text: string;
  at: string;
  photos: Photo[];
}

export interface ClaimSummary {
  id: string;
  number: string; // 'HP-C-26-0412'
  clientId?: string;
  kind: ClaimKind;
  policyId: PolicyKind;
  title: string; // 'Burst pipe in the laundry room'
  status: ClaimStatus;
  statusLabel: string; // 'Waiting on you'
  waitingOn: 'you' | 'harbor' | null;
  waitingForCount: number; // open customer tasks
  headline: string; // one line: "Waiting on you: your plumber's invoice"
  reportedAt: string;
  incidentAt: string;
  updatedAt: string;
  adjusterName?: string;
  messageCount: number;
  lastMessageAt?: string;
  lastMessageFrom?: 'adjuster' | 'customer' | 'system';
  paidCents?: number;
}

export interface ClaimDetail extends ClaimSummary {
  where: string;
  summary: string; // what the customer reported, in a sentence
  adjuster?: Adjuster;
  holder: string; // who has it right now: 'Priya Raman, your adjuster'
  tasks: Task[];
  steps: Step[];
  next: { title: string; text: string; when?: string };
  money: {
    deductibleCents: number;
    estimateCents?: number;
    paidCents?: number;
    paidAt?: string;
    note?: string;
  };
  coverageNote?: string; // 'Covered under Comprehensive on your Outback. You pay the $250 deductible.'
  adjusterTyping?: boolean;
  messages: Message[];
}

export interface BillLine {
  policyId: PolicyKind;
  label: string; // 'Home — 14 Cormorant Lane'
  cents: number;
  previousCents: number;
  why: string; // plain words, why this line changed (or "No change")
}

export interface Bill {
  id: string;
  periodLabel: string; // 'December'
  dueDate: string; // today + 6 days at seeding time
  graceUntil: string;
  totalCents: number;
  previousTotalCents: number;
  status: 'due' | 'paid';
  headlineWhy: string; // one-two sentences about why the total went up
  lines: BillLine[];
  paidAt?: string;
}

export interface PaymentMethod {
  id: string;
  type: 'card' | 'bank';
  label: string; // 'Visa ending 4417' | 'Lakeshore Credit Union checking ending 6620'
  last4: string;
  exp?: string; // 'MM/YY'
  isDefault: boolean;
}

export interface Payment {
  id: string;
  at: string;
  cents: number;
  methodLabel: string;
  status: 'paid' | 'failed';
  receiptNo: string;
}

export interface Contacts {
  claimsPhone: string;
  claimsPhoneHours: string;
  officeName: string;
  officeAddress: string;
  officeHours: string;
  officePhone: string;
  email: string;
}

export interface Me {
  serverTime: string;
  customer: Customer;
  policies: Policy[];
  scenarios: Scenario[];
  bill: Bill;
  paymentMethods: PaymentMethod[];
  payments: Payment[];
  claims: ClaimSummary[];
  contacts: Contacts;
}

// ---- what the app sends ----
export interface ClaimSubmission {
  clientId: string; // idempotency key, made on the phone: 'c_…'
  kind: ClaimKind;
  what: string; // 'Hit an animal' (or free text)
  where: string;
  when: string; // ISO
  whenLabel?: string; // 'Just now'
  note: string;
  safe: 'yes' | 'hurt' | 'unsure';
  others: { involved: 'no' | 'yes' | 'unsure'; details?: string };
  photos: { id: string; dataUrl: string }[];
  createdAt: string; // when the person finished on the phone
  location?: { lat: number; lng: number };
}

export interface MessageSubmission {
  clientId: string;
  text: string;
  taskId?: string;
  photos: { id: string; dataUrl: string }[];
  createdAt: string;
}

export interface PayRequest {
  clientId: string;
  methodId: string;
  cents: number;
}
export interface PayFailure {
  ok: false;
  code: 'declined' | 'expired' | 'insufficient' | 'network' | 'invalid';
  title: string; // 'Your bank didn't approve this payment'
  message: string; // calm, plain words; says nothing was charged
  advice: string; // what to do next
}
export interface PaySuccess {
  ok: true;
  payment: Payment;
  bill: Bill;
}
