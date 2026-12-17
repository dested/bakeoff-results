export type Role = 'INTAKE' | 'ADJUSTER' | 'SUPERVISOR' | 'AUDITOR';
export type ClaimStatus = 'new' | 'open' | 'decided' | 'closed';

export interface User {
  id: string;
  name: string;
  role: Role;
  team: string | null;
  limitCents: number | null;
  startedDate: string;
  leftDate: string | null;
  active: boolean;
  openClaims?: number;
}

export interface ClaimListItem {
  id: string;
  status: ClaimStatus;
  policyId: string;
  office: string;
  adjusterId: string | null;
  adjusterName: string | null;
  adjusterLeftDate: string | null;
  lossCode: string;
  lossLabel: string;
  lossDate: string;
  reportedDate: string;
  closedDate: string | null;
  lastActivityDate: string;
  daysInactive: number;
  isOverdue: boolean;
  place: string;
  whatHappened: string;
  estimateCents: number | null;
  reserveCents: number;
  paidCents: number | null;
  waitingCents: number | null;
  waitingCount: number;
  product: 'HOME' | 'CAR' | 'BOAT';
  insured: string;
  limitCents: number;
  deductibleCents: number;
  customerId: string;
  customerName: string;
  canonicalCustomerId: string;
  canonicalCustomerName: string;
  isDuplicateCustomer: boolean;
  customerTown: string;
  covered: boolean;
  version: number;
  flags: string[];
  urgencyReasons?: string[];
}

export interface ClaimsFilterState {
  q?: string;
  scope?: string;
  status?: string;
  office?: string;
  adjusterId?: string;
  product?: string;
  loss?: string;
  covered?: string;
  overdue?: string;
  hasWaitingPayment?: string;
  ageBucket?: string;
  anomaly?: string;
  sort?: string;
  dir?: string;
}

export interface SavedFilter {
  id: number;
  name: string;
  filters: ClaimsFilterState;
  createdAt?: string;
}

export interface ClaimDetailData {
  claim: {
    id: string;
    status: ClaimStatus;
    policyId: string;
    office: string;
    adjusterId: string | null;
    adjusterName: string | null;
    adjusterLeftDate: string | null;
    lossCode: string;
    lossLabel: string;
    lossDate: string;
    reportedDate: string;
    closedDate: string | null;
    lastActivityDate: string;
    daysInactive: number;
    isOverdue: boolean;
    place: string;
    whatHappened: string;
    estimateCents: number | null;
    reserveCents: number;
    version: number;
    legacyUnit: string | null;
    legacyDateFormat: boolean;
  };
  coverage: {
    covered: boolean;
    policyActiveOnLossDate: boolean;
    perilCovered: boolean;
    reasons: string[];
  };
  policy: {
    id: string;
    customerId: string;
    office: string;
    product: 'HOME' | 'CAR' | 'BOAT';
    productLabel: string;
    insured: string;
    covers: Array<{ code: string; label: string }>;
    limitCents: number;
    deductibleCents: number;
    premiumCents: number;
    startDate: string;
    endDate: string | null;
    endedBecause: string | null;
    legacyDateFormat: boolean;
  };
  customer: {
    id: string;
    name: string;
    born: number;
    phone: string;
    email: string | null;
    address: string;
    town: string;
    sinceDate: string;
    canonicalId: string;
    isDuplicate: boolean;
    linkedRecords: Array<{
      id: string;
      name: string;
      rawName: string;
      phone: string;
      rawPhone: string;
      email: string | null;
      address: string;
      sinceDate: string;
      isDuplicate: boolean;
    }>;
    policies: Array<{
      id: string;
      product: string;
      insured: string;
      limitCents: number;
      deductibleCents: number;
      startDate: string;
      endDate: string | null;
      active: boolean;
    }>;
    otherClaims: Array<{
      id: string;
      policyId: string;
      status: ClaimStatus;
      lossCode: string;
      lossDate: string;
      adjusterName: string | null;
      reserveCents: number;
      whatHappened: string;
      isSameDaySister: boolean;
    }>;
  };
  financials: null | {
    estimateCents: number | null;
    deductibleCents: number;
    deductibleApplied: boolean;
    reserveCents: number;
    paidCents: number;
    grossPaidCents: number;
    recoveredCents: number;
    waitingCents: number;
    policyLimitCents: number;
    remainingLimitCents: number;
    estimatedPayableCents: number | null;
    remainingEstimatePayableCents: number | null;
    userAuthorityLimitCents: number | null;
  };
  payments: null | Array<{
    id: string;
    date: string;
    payee: string;
    amountCents: number;
    status: 'paid' | 'waiting' | 'void';
    rawStatus: string;
    isRecovery: boolean;
    enteredBy: string;
    enteredByName: string;
    signedBy: string | null;
    signedByName: string | null;
    canApprove: boolean;
  }>;
  notes: Array<{
    id: number;
    writtenAt: string;
    authorId: string;
    authorName: string;
    authorRole: Role;
    body: string;
  }>;
  history: Array<{
    at: string;
    userId: string;
    field: string;
    from: any;
    to: any;
  }>;
  anomalies: Array<{
    code: string;
    severity: 'critical' | 'warning' | 'info';
    title: string;
    detail: string;
    relatedClaimId?: string;
  }>;
  nextStep: string;
  suggestedPayees: string[];
  officeAdjusters: Array<{
    id: string;
    name: string;
    limitCents: number;
    openCount: number;
  }>;
  permissions: {
    canEditClaim: boolean;
    canReassign: boolean;
    canPay: boolean;
    canAddNote: boolean;
    canSeePayments: boolean;
  };
}

export type PageRoute =
  | { page: 'morning' }
  | { page: 'claims'; filters?: ClaimsFilterState }
  | { page: 'claim'; claimId: string }
  | { page: 'approvals' }
  | { page: 'customers'; initialQuery?: string }
  | { page: 'reports' }
  | { page: 'data-quality' };
