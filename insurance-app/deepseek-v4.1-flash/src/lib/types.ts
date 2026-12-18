export type Category = 'auto' | 'home' | 'boat';
export type TextSize = 'standard' | 'large' | 'largest';
export type Cents = number;

export type SampleKey =
  | 'car-deer'
  | 'car-close'
  | 'home-floor'
  | 'home-cabinet'
  | 'home-pipe'
  | 'home-drying'
  | 'roof'
  | 'boat-rock'
  | 'boat-marina';

export type PhotoRef = {
  id: string;
  sampleKey?: SampleKey;
  uri?: string;
  caption?: string;
};

export type Adjuster = {
  name: string;
  firstName: string;
  role: string;
  phone: string;
  hours: string;
  initials: string;
  color: string;
};

export type Message = {
  id: string;
  from: 'adjuster' | 'you' | 'company';
  author: string;
  body: string;
  at: string;
  photoKey?: SampleKey;
  photoUri?: string;
  photoCaption?: string;
  pending?: boolean;
};

export type TimelineStep = {
  title: string;
  detail: string;
  at?: string;
  state: 'done' | 'current' | 'next';
};

export type ClaimAction = {
  kind: 'approve_quote';
  label: string;
  amount: number;
  quoteFrom: string;
};

export type ClaimStatus = 'received' | 'working' | 'waiting_on_you' | 'waiting_on_us' | 'paid';

export type Claim = {
  id: string;
  category: Category;
  what: string;
  where: string;
  when: string;
  whenIso?: string;
  note: string;
  safe: boolean;
  others: string;
  photos: PhotoRef[];
  status: ClaimStatus;
  statusLabel: string;
  waitingOn: 'you' | 'company' | 'none';
  waitingTitle?: string;
  waitingDetail?: string;
  action?: ClaimAction;
  adjuster: Adjuster;
  messages: Message[];
  timeline: TimelineStep[];
  createdAt: string;
  submittedLabel: string;
  paid?: {
    amount: number;
    paidTo: string;
    dateLabel: string;
    summary: string;
  };
  deductible?: number;
  coverageLine?: string;
  unread?: boolean;
  isSeed?: boolean;
};

export type Draft = {
  category?: Category;
  what?: string;
  where: string;
  whenChoice: 'now' | 'today' | 'other';
  whenLabel: string;
  whenIso: string;
  safe?: boolean;
  others?: string;
  note: string;
  photos: PhotoRef[];
  startedAt: string;
  updatedAt: string;
};

export type ClaimPayload = {
  id: string;
  category: Category;
  what: string;
  where: string;
  when: string;
  whenIso?: string;
  note: string;
  safe: boolean;
  others: string;
  photos: PhotoRef[];
  createdAt: string;
  submittedLabel: string;
  client: 'harbor-pine-expo';
};

export type OutboxItem = {
  id: string;
  payload: ClaimPayload;
  createdAt: string;
  attempts: number;
  lastError?: string;
};

export type Payment = {
  id: string;
  amount: number;
  paidAt: string;
  methodLabel: string;
  confirmation: string;
};

export type PaymentMethod = {
  id: string;
  brand: 'visa' | 'mastercard';
  last4: string;
  label: string;
  sublabel: string;
  expired?: boolean;
};

export type AppData = {
  version: 1;
  seededAt: string;
  claims: Claim[];
  outbox: OutboxItem[];
  draft: Draft | null;
  textSize: TextSize;
  forcedOffline: boolean;
  payment: Payment | null;
};

export type ScenarioVerdict = 'yes' | 'depends' | 'no';

export type PolicyScenario = {
  id: string;
  question: string;
  tags: string[];
  verdict: ScenarioVerdict;
  headline: string;
  detail: string;
  actionNote?: string;
};

export type Policy = {
  category: Category;
  label: string;
  policyNumber: string;
  nickname: string;
  effective: string;
  renews: string;
  premiumNote: string;
  plainSummary: string;
  covered: { title: string; detail: string }[];
  notCovered: { title: string; detail: string }[];
  pay: {
    deductible: number;
    deductibleLabel: string;
    rows: { label: string; value: string }[];
    bottomLine: string;
  };
  scenarios: PolicyScenario[];
  watchOut: { verdict: ScenarioVerdict; title: string; detail: string }[];
};

export type BillLine = {
  id: string;
  name: string;
  detail: string;
  amount: number;
  previous: number;
  change: number;
  reason: string;
  shortReason: string;
};

export type BillInfo = {
  dueDate: string;
  previousDueDate: string;
  amount: number;
  previousAmount: number;
  change: number;
  lines: BillLine[];
  boatNote: string;
  history: { label: string; dueDate: string; amount: number; status: string }[];
  paymentMethods: PaymentMethod[];
};
