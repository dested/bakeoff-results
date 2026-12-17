export type Role = 'intake' | 'adjuster' | 'supervisor' | 'auditor';
export type Status = 'new' | 'open' | 'decided' | 'closed';
export type Decision = 'pay' | 'deny' | null;

export interface Person {
  id: string; name: string; role: Role; team: string | null;
  limitCents: number | null; started: string; left: string | null;
}
export interface Customer {
  id: string; name: string; fileName: string; born: number; phone: string; email: string;
  address: string; town: string; since: string; mergedInto: string | null; version: number;
}
export interface Policy {
  id: string; customerId: string; office: string; product: string; insured: string; covers: string[];
  limitCents: number; deductibleCents: number; premiumCents: number;
  start: string; end: string | null; endedBecause: string;
}
export interface Claim {
  id: string; policyId: string; office: string; status: Status; adjusterId: string | null;
  loss: string; lossDate: string; reported: string; closed: string | null;
  place: string; what: string; estimateCents: number | null; reserveCents: number;
  decision: Decision; decisionWhy: string;
  followUp: string | null; followWhy: string; followKind: 'promise' | 'diary' | null;
  /** the day somebody wrote down that the customer is waiting for an answer, until the adjuster writes on the claim */ asked: string | null;
  /** why a supervisor refused a payment, until the adjuster writes on the claim or pays again */ refused: string | null;
  /** the last day somebody worked on it on these pages without writing a note: decided, entered the estimate, put a fact right */ touched: string | null;
  version: number;
}
export interface Payment {
  id: string; claimId: string; date: string; payee: string; amountCents: number;
  status: 'paid' | 'waiting' | 'void'; enteredBy: string; signedBy: string | null; firstSignedBy: string | null;
  /** whether it comes off the money set aside when it goes out; null when nobody said */ fromReserve: boolean | null; why: string;
  /** the day it went out, when that is not the day it was entered: the day of the second signature */ paidOn: string | null;
  method: string; memo: string;
}
export interface Party { id: number; claimId: string; name: string; what: string; phone: string; email: string; note: string; gone: number }
export interface Note { id: number; claimId: string; at: string; by: string; text: string; money: boolean; /** 1 when the writer said that they spoke to the customer, 0 when not; null for older notes, where only the words can tell */ reached: number | null }
export interface FileRow { id: number; claimId: string; at: string; by: string; name: string; type: string; size: number }
export interface HistoryRow {
  id: number; at: string; userId: string; entity: 'claim' | 'customer' | 'policy' | 'payment'; entityId: string;
  field: string; from: unknown; to: unknown; why: string;
}
export interface Issue {
  id: number; kind: string; claimId: string | null; customerId: string | null; policyId: string | null; paymentId: string | null;
  what: string; did: string; needs: boolean; doneBy: string | null; doneAt: string | null; doneWhy: string;
}

export type StepCode = 'owner' | 'assign' | 'call' | 'notcovered' | 'overlimit' | 'signature' | 'estimate' | 'below' | 'decide' | 'pay' | 'close' | 'none';
export interface Step {
  code: StepCode;
  /** what to do, as an order: "Make the first call" */
  label: string;
  /** why now, in one sentence */
  why: string;
  /** the day it should have happened by */
  due: string | null;
  /** who has to do it: the adjuster or the supervisor */
  who: 'adjuster' | 'supervisor' | null;
  urgency: number;
}

/** One claim as every list and number sees it. */
export interface ClaimRow {
  id: string; version: number; status: Status; office: string; adjusterId: string | null;
  customerId: string; customer: string; town: string; policyId: string; product: string; insured: string;
  loss: string; lossDate: string; reported: string; closed: string | null; place: string; what: string;
  estimateCents: number | null; deductibleCents: number; reserveCents: number | null;
  paidCents: number | null; waitingCents: number | null; leftCents: number | null;
  /** paid past the policy limit */ overCents: number | null;
  /** paid past the estimate less the deductible */ tooMuchCents: number | null;
  /** closed with this much of the estimate never paid */ shortCents: number | null;
  covered: boolean; coverWhy: string; decision: Decision;
  last: string; quiet: number; overdue: boolean; age: number;
  followUp: string | null;
  /** somebody wrote down that the customer is waiting for an answer, and nobody has answered yet */ asking: boolean;
  step: Step;
}
