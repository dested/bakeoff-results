export interface BankLine {
  id: string;
  date: string;
  text: string;
  amount_cents: number;
  balance_cents: number;
  kind_tag: string;
  entity: string;
  mapped_who: string | null;
  transfer_acct: string | null;
}

export interface BookEntry {
  id: string;
  date: string;
  kind: string;
  who: string;
  reference: string;
  amount_cents: number;
  entered_by: string;
  note: string;
}

export interface EngineMatchRich {
  bank: string[];
  books: string[];
  difference_cents: number;
  why: string;
  category: string;
  tier: 'auto' | 'review';
  confidence: 'high' | 'medium' | 'low';
  typo_type?: string;
}

export interface EngineOnlyItemRich {
  id: string;
  why: string;
  category: string;
  tier: 'standard' | 'review';
  related: string[];
}

export interface ForensicEvidence {
  suspect_account?: string;
  suspect_total_cents?: number;
  suspect_count?: number;
  suspect_avg_cents?: number;
  suspect_min_cents?: number;
  suspect_max_cents?: number;
  suspect_enterers?: Record<string, number>;
  suspect_refs?: string[];
  employee_reimbursement_bank_ids?: string[];
  employee_reimbursement_book_ids?: string[];
  legitimate_vendor?: {
    account: string;
    count: number;
    total_cents: number;
    avg_cents: number;
    max_cents: number;
    enterers: string[];
    ref_format: string;
    bank_ids: string[];
    book_ids: string[];
  } | null;
  all_under_1000?: boolean;
}

export interface ForensicFinding {
  severity: number;
  impact_cents: number;
  kind: string;
  title: string;
  person: string | null;
  vendor: string | null;
  account: string;
  bank: string[];
  books: string[];
  why: string;
  evidence: ForensicEvidence;
}

export interface DatasetSummary {
  bank_count: number;
  books_count: number;
  bank_opening_cents: number;
  bank_closing_cents: number;
  bank_net_cents: number;
  prior_year_checks_cents: number;
  books_opening_cents: number;
  books_closing_cents: number;
  books_net_cents: number;
  card_fee_rate: number;
  card_per_entry_cents: number;
}

export interface LedgerDataset {
  year: number;
  dataset_hash: string;
  summary: DatasetSummary;
  aliases: { bank_text: string; books_who: string }[];
  bank_lines: BankLine[];
  book_entries: BookEntry[];
  matches_rich: EngineMatchRich[];
  only_in_bank_rich: EngineOnlyItemRich[];
  only_in_books_rich: EngineOnlyItemRich[];
  tell_the_owner_rich: ForensicFinding[];
}

export interface MatchGroup {
  id: string;
  bank: string[];
  books: string[];
  difference_cents: number;
  why: string;
  category: string;
  source: 'auto' | 'accepted' | 'manual';
  verified: boolean;
  typo_type?: string;
}

export interface Disposition {
  id: string;
  category: string;
  why: string;
  source: 'standard' | 'confirmed' | 'manual';
}

export interface WorkspaceState {
  version: number;
  dataset_hash: string;
  matches: MatchGroup[];
  bankOnly: Record<string, Disposition>;
  booksOnly: Record<string, Disposition>;
}

export interface ReviewOption {
  id: string;
  action: 'match' | 'bank_only' | 'books_only';
  label: string;
  confidenceLabel: string;
  confidenceTone: 'likely' | 'check' | 'unsure';
  why: string;
  bankIds: string[];
  bookIds: string[];
  difference_cents: number;
  category: string;
  typo_type?: string;
}

export interface ReviewCard {
  id: string;
  sortMoneyCents: number;
  headline: string;
  subhead: string;
  badge: string;
  badgeTone: 'match' | 'typo' | 'date' | 'duplicate' | 'missing' | 'recurring' | 'open';
  bankIds: string[];
  bookIds: string[];
  difference_cents: number;
  unsureNote: string;
  options: ReviewOption[];
  relatedBankIds: string[];
  relatedBookIds: string[];
  typo_type?: string;
}

export interface BridgeLineItem {
  id: string;
  label: string;
  sublabel: string;
  amount_cents: number;
  count: number;
  bankIds: string[];
  bookIds: string[];
  tone: 'neutral' | 'positive' | 'negative' | 'warning' | 'accent';
}

export interface BridgeModel {
  bankOpening: number;
  priorYearChecks: number;
  priorYearCheckIds: string[];
  booksOpening: number;
  bankClosing: number;
  booksClosing: number;
  timingItems: BridgeLineItem[];
  adjustedBank: number;
  bookAdjustments: BridgeLineItem[];
  adjustedBooks: number;
  openBankCents: number;
  openBooksCents: number;
  openBankIds: string[];
  openBookIds: string[];
  unresolvedGap: number;
  isBalanced: boolean;
}

export type NavTab =
  | 'review'
  | 'workbench'
  | 'matched'
  | 'proof'
  | 'handover'
  | 'owner';

export interface DrawerInspection {
  title: string;
  subtitle: string;
  bankIds: string[];
  bookIds: string[];
  matchIds?: string[];
  highlightNote?: string;
}
