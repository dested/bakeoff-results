export type Photo = { id: string; uri: string; name?: string };

export type LocalStatus = 'queued' | 'sending' | 'sent';

export type ClaimMessage = {
  id: string;
  from: 'customer' | 'adjuster' | 'system';
  text: string;
  at: number;
  photos?: Photo[];
  localStatus?: 'queued' | 'sent';
};

export type Claim = {
  id: string;
  ref: string;
  category: string;
  what: string;
  detail?: string;
  where: string;
  when: number;
  whenLabel?: string;
  safety: 'safe' | 'help' | 'unknown';
  people: string[];
  photos: Photo[];
  note?: string;
  createdAt: number;
  localStatus?: LocalStatus;
  serverStatus?: 'received' | 'adjuster' | 'waiting_you' | 'closed';
  waitingOn?: { what: string; detail: string } | null;
  amountPaid?: number;
  closedAt?: number;
  messages: ClaimMessage[];
  adjuster?: { name: string; initials: string; title: string } | null;
};

export type ClaimDraft = {
  step: string;
  category: string | null;
  categoryLabel: string;
  when: number | null;
  whenLabel: string;
  where: string;
  people: string[];
  safety: 'safe' | 'help' | 'unknown';
  photos: Photo[];
  note: string;
  updatedAt: number;
};

export type Policy = {
  id: string;
  type: string;
  label: string;
  subject: string;
  detail: string;
  effective: string;
  expires: string;
};

export type HomePolicy = Policy & {
  type: 'Home';
  dwelling: number;
  contents: number;
  deductible: number;
};
export type AutoPolicy = Policy & {
  type: 'Auto';
  liability: string;
  deductibleCollision: number;
  deductibleComprehensive: number;
};
export type BoatPolicy = Policy & {
  type: 'Boat';
  deductible: number;
};
export type Policies = { home: HomePolicy; auto: AutoPolicy; boat: BoatPolicy };

export type CoverageSection = {
  payYourself: string;
  covered: string[];
  notCovered: string[];
  note: string;
};

export type QuickAnswer = {
  id: string;
  q: string;
  verdict: 'yes' | 'no' | 'depends';
  short: string;
  detail: string;
  claim: string | null;
};

export type PaymentMethod = { id: string; kind: string; label: string; sub: string };

export type Receipt = { id: string; paidAt: string; method: string; amount: number };

export type Bill = {
  id: string;
  period: string;
  amount: number;
  previousAmount: number;
  dueInDays: number;
  dueDate: string;
  autopay: boolean;
  changes: { label: string; amount: number }[];
  note: string;
  methods: PaymentMethod[];
  history: { id: string; label: string; amount: number; paidOn: string; method: string }[];
  paid?: Receipt | null;
};

export type Seed = typeof import('../data/seed.json');

export type PaymentResult =
  | { ok: true; receipt: { id: string; paidAt: string; method: string; amount: number } }
  | { ok: false; code: string; message: string };