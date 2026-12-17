// Harbor & Pine Mutual — Core Domain Types

export interface CustomerProfile {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  age: number;
  memberSince: number;
  address: string;
  lakeArea: string;
  phone: string;
  email: string;
  office: {
    name: string;
    address: string;
    phone: string;
    roadsidePhone: string;
    naic: string;
    familiesInsured: number;
  };
}

export interface DeductibleItem {
  label: string;
  amount: string;
  note: string;
}

export interface CoveredItem {
  title: string;
  limit: string;
  detail: string;
}

export interface Policy {
  id: string;
  type: 'auto' | 'home' | 'boat';
  shortTitle: string;
  title: string;
  subtitle: string;
  vin?: string;
  plate?: string;
  hullId?: string;
  registration?: string;
  effectiveDate: string;
  expirationDate: string;
  monthlyCost: number;
  status: string;
  deductibles: DeductibleItem[];
  covered: CoveredItem[];
  notCovered: string[];
  itDepends: string[];
}

export interface CoverageScenario {
  id: string;
  question: string;
  policyId: string;
  policyLabel: string;
  verdict: 'yes' | 'depends' | 'no';
  verdictLabel: string;
  youPay: string;
  summary: string;
  caveat: string;
  keywords: string[];
}

export interface AdjusterInfo {
  id: string;
  name: string;
  role: string;
  office: string;
  phone: string;
  hours: string;
  initials: string;
  avatarKey: string;
}

export interface ClaimPhotoItem {
  id: string;
  uri?: string | null;
  assetKey?: string | null;
  caption?: string;
  takenAt?: string;
}

export interface ClaimTimelineStep {
  step: string;
  state: 'done' | 'active' | 'action' | 'upcoming';
  detail: string;
}

export interface ClaimMessage {
  id: string;
  clientMessageId?: string;
  sender: 'customer' | 'adjuster';
  senderName: string;
  senderRole?: string;
  text: string;
  photos?: ClaimPhotoItem[];
  createdAt: string;
  pendingOffline?: boolean;
}

export interface ClaimPayout {
  repairTotal: number;
  deductible: number;
  amountPaid: number;
  paidDate: string;
  method: string;
  reference: string;
}

export interface ClaimRecord {
  id: string;
  claimNumber: string;
  clientClaimId: string;
  what: string;
  where: string;
  when: string;
  note: string;
  safe: boolean;
  anyoneElse: boolean;
  otherPartyInfo?: string;
  drivable: boolean | null;
  policyId: string;
  assetName: string;
  category: 'auto' | 'home' | 'boat';
  status: string;
  waitingOn: 'customer' | 'adjuster' | 'none';
  waitingSummary: string;
  nextStep: string;
  deductibleLabel: string;
  coverageSummary: string;
  estimatedPayout?: string;
  createdAt: string;
  receivedAt?: string;
  updatedAt: string;
  adjuster: AdjusterInfo;
  adjusterTyping?: boolean;
  photos: ClaimPhotoItem[];
  timeline: ClaimTimelineStep[];
  messages: ClaimMessage[];
  payout: ClaimPayout | null;
}

export interface QueuedClaim {
  clientClaimId: string;
  what: string;
  where: string;
  when: string;
  note: string;
  safe: boolean;
  anyoneElse: boolean;
  otherPartyInfo?: string;
  drivable: boolean | null;
  policyId: string;
  assetName: string;
  category: 'auto' | 'home' | 'boat';
  photos: ClaimPhotoItem[];
  createdAt: string;
  syncState: 'waiting' | 'sending';
  lastError?: string | null;
}

export interface QueuedMessage {
  clientMessageId: string;
  claimId: string;
  text: string;
  photos: ClaimPhotoItem[];
  createdAt: string;
}

export interface ClaimDraft {
  step: 1 | 2 | 3 | 4;
  safe: boolean | null;
  incidentTypeId: string | null;
  what: string;
  category: 'auto' | 'home' | 'boat';
  policyId: string;
  assetName: string;
  whenOption: 'now' | 'earlier' | 'yesterday' | 'custom';
  whenLabel: string;
  where: string;
  drivable: boolean | null;
  anyoneElse: boolean | null;
  otherPartyInfo: string;
  photos: ClaimPhotoItem[];
  note: string;
  updatedAt: string;
}

export interface PaymentMethod {
  id: string;
  type: 'card' | 'bank';
  brand: string;
  last4: string;
  label: string;
  bank: string;
  expiry: string | null;
  isExpiredOnBank?: boolean;
}

export interface BillingState {
  billId: string;
  status: 'due' | 'paid';
  amountDue: number;
  previousAmount: number;
  changeAmount: number;
  dueInDays: number;
  dueDate: string;
  dueDateIso: string;
  autopayEnabled: boolean;
  policyBreakdown: Array<{
    policyId: string;
    label: string;
    current: number;
    previous: number;
    delta: number;
  }>;
  changeReasons: Array<{
    id: string;
    title: string;
    delta: number;
    policy: string;
    explanation: string;
  }>;
  savingsIdeas: Array<{
    id: string;
    title: string;
    savings: string;
    note: string;
  }>;
  defaultMethodId: string;
  paymentMethods: PaymentMethod[];
  lastReceipt: {
    id: string;
    amount: number;
    paidAt: string;
    paidDateLabel: string;
    methodId: string;
    methodLabel: string;
  } | null;
  history: Array<{
    id: string;
    date: string;
    amount: number;
    status: string;
    method: string;
  }>;
}

export interface ReportClaimInput {
  what: string;
  where?: string;
  when?: string;
  note?: string;
  safe?: boolean;
  anyoneElse?: boolean;
  otherPartyInfo?: string;
  drivable?: boolean | null;
  policyId?: string;
  assetName?: string;
  category?: 'auto' | 'home' | 'boat';
  photos?: ClaimPhotoItem[];
}
