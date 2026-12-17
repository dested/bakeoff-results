/**
 * The contract between the app and the little API that plays Harbor & Pine.
 * The server (server/index.js) and the app (src/) both follow this file.
 * All dates are ISO strings. Money is a number of dollars (two decimals).
 */

export type PolicyId = 'home' | 'auto' | 'boat';

export interface Customer {
  id: string;
  firstName: string;
  lastName: string;
  memberSince: number; // year
  phone: string;
  email: string;
  address: { line1: string; city: string; state: string; zip: string };
}

export interface Company {
  name: string; // "Harbor & Pine Mutual"
  tagline: string;
  claimsPhone: string; // answered day and night
  roadsidePhone: string;
  officePhone: string;
  officeAddress: string;
  officeHours: string;
  companyCode: string; // printed on the insurance card
}

export interface Policy {
  id: PolicyId;
  number: string;
  /** "Home", "Car", "Boat" */
  label: string;
  /** "14 Loon Hollow Road", "2019 Subaru Outback", "Second Wind (16 ft Lund)" */
  itemName: string;
  /** one line more, e.g. plate, or "House, garage and dock" */
  itemDetail: string;
  effective: string; // ISO date
  expires: string; // ISO date
  monthly: number;
  insured: string[]; // names on the policy
  /** Only on auto: what an officer needs to see */
  vehicle?: { year: number; make: string; model: string; color: string; vin: string; plate: string; plateState: string };
  /** Only on boat */
  vessel?: { year: number; make: string; model: string; name: string; registration: string; hullId: string; motor: string };
}

export type ClaimStatus =
  | 'received' // we have it, nobody assigned yet
  | 'assigned' // an adjuster has it
  | 'reviewing' // adjuster is working on it
  | 'approved' // payment approved, on its way
  | 'paid'
  | 'closed';

export interface Adjuster {
  name: string;
  firstName: string;
  phone: string;
  hours: string; // "Weekdays 8 to 5" / "On call this week, day and night"
}

export interface TimelineEntry {
  id: string;
  at: string;
  title: string; // "Priya visited and looked at the ceiling"
  detail?: string;
}

export interface PhotoRef {
  id: string;
  /** path on the API, e.g. /api/photos/abc123 */
  url: string;
}

export interface Message {
  id: string;
  /** set by the app when it wrote the message; used to send each message once */
  clientId?: string;
  from: 'you' | 'adjuster' | 'company';
  name: string; // "Tom Bergstrom", "You", "Harbor & Pine"
  text: string;
  at: string;
  photos: PhotoRef[];
}

/** Something the claim is waiting for the customer to do. */
export interface Ask {
  id: string;
  /** "Send a photo of the plumber's invoice" */
  title: string;
  /** Why, in a sentence or two. */
  detail: string;
  kind: 'photo' | 'reply';
  /** For kind 'reply': one-tap answers. */
  quickReplies?: string[];
  askedAt: string;
}

export interface Claim {
  id: string; // claim number, e.g. "HP-26-01187"
  clientId?: string; // the id the app gave it before it was sent
  policyId: PolicyId | 'other';
  /** Short human title: "Water through the kitchen ceiling" */
  title: string;
  /** The four things `report()` takes, kept exactly as they arrived. */
  what: string;
  where: string;
  when: string;
  note: string;
  safe: 'ok' | 'hurt' | 'unknown';
  others: OthersInvolved;
  filedAt: string;
  status: ClaimStatus;
  /** One sentence: where it is right now. */
  statusLine: string;
  /** One or two sentences: what happens next and roughly when. */
  nextLine: string;
  /** Who the claim is waiting on right now. */
  waitingOn: 'you' | 'us' | 'nobody';
  /** Present only when waitingOn is 'you'. */
  ask?: Ask;
  adjuster?: Adjuster;
  timeline: TimelineEntry[]; // oldest first
  messages: Message[]; // oldest first
  photos: PhotoRef[];
  /** What the customer pays themselves on this claim, if known. */
  deductible?: number;
  /** Present when status is approved or paid. */
  payout?: { amount: number; paidOn?: string; method: string; estimate?: number };
}

export interface OthersInvolved {
  none: boolean;
  otherDriver?: boolean;
  passengers?: boolean;
  witness?: boolean;
  police?: boolean;
  /** free words: names, plate, report number */
  details?: string;
}

export interface BillLine {
  policyId: PolicyId;
  label: string; // "Home — 14 Loon Hollow Road"
  amount: number;
  lastAmount: number;
}

export interface BillChange {
  policyId: PolicyId;
  label: string;
  delta: number; // + went up, 0 no change
  /** Plain words. */
  why: string;
}

export interface PayMethod {
  id: string;
  kind: 'card' | 'bank';
  label: string; // "Visa ending 4417"
  detail: string; // "Card on file" / "Tamarack Community Credit Union"
  isDefault: boolean;
}

export interface Payment {
  id: string;
  date: string;
  amount: number;
  method: string;
  confirmation: string;
}

export interface Bill {
  id: string;
  /** "December bill" */
  label: string;
  amountDue: number;
  dueDate: string; // ISO date
  lastAmount: number;
  status: 'due' | 'paid';
  lines: BillLine[];
  changes: BillChange[];
  /** One honest sentence about what did NOT cause the change. */
  reassurance: string;
  methods: PayMethod[];
  history: Payment[]; // newest first
  paid?: Payment;
  /** When the next bill is expected, shown after paying. */
  nextBillDate: string;
}

export interface Snapshot {
  serverTime: string;
  company: Company;
  customer: Customer;
  policies: Policy[];
  claims: Claim[]; // newest first
  bill: Bill;
}

/* ---------- requests ---------- */

export interface UploadPhoto {
  id: string;
  /** data:image/jpeg;base64,... */
  dataUrl: string;
}

/** POST /api/claims — safe to send twice: the second time returns the same claim. */
export interface FileClaimRequest {
  clientId: string;
  policyId: PolicyId | 'other';
  title: string;
  what: string;
  where: string;
  when: string;
  note: string;
  safe: 'ok' | 'hurt' | 'unknown';
  others: OthersInvolved;
  coords?: { lat: number; lon: number };
  photos: UploadPhoto[];
  /** when the customer pressed Send on the phone (may be long before it arrived) */
  writtenAt: string;
}
export interface FileClaimResponse {
  ok: true;
  duplicate: boolean;
  claim: Claim;
}

/** POST /api/claims/:id/messages — safe to send twice. */
export interface SendMessageRequest {
  clientId: string;
  text: string;
  photos: UploadPhoto[];
  /** set when this message answers claim.ask */
  askId?: string;
}

/** POST /api/pay */
export interface PayRequest {
  clientId: string;
  billId: string;
  methodId: string; // an id from bill.methods, or "new-card"
  newCard?: { number: string; exp: string; zip: string };
}
export type PayResponse =
  | { ok: true; payment: Payment; bill: Bill }
  | {
      ok: false;
      /** 'declined' = the bank said no; 'invalid' = the details typed are wrong */
      code: 'declined' | 'invalid' | 'already_paid';
      /** calm, plain words, safe to show as is */
      message: string;
      charged: false;
    };

/** One row of GET /api/claims (everything that has arrived, from every phone). */
export interface ArrivedClaim {
  id: string;
  clientId: string;
  what: string;
  where: string;
  when: string;
  note: string;
  policyId: string;
  title: string;
  photos: number;
  writtenAt: string;
  receivedAt: string;
  install: string;
}

/** shared/world.js */
export function buildWorld(now?: Date): Snapshot;
