export type PublicStatus = 'working' | 'paid' | 'failed'

export type OrderPhase =
  | 'QUEUED'
  | 'CHARGING'
  | 'VERIFYING_UNCERTAIN'
  | 'VERIFYING_DECLINE'
  | 'PAID_AUDITING'
  | 'PAID_REFUNDING'
  | 'PAID_VERIFIED'
  | 'FAILED_CONFIRMED'

export type AttemptState =
  | 'IN_FLIGHT'
  | 'PAID'
  | 'REJECTED_RETRYABLE'
  | 'DECLINED_UNVERIFIED'
  | 'CONFIRMED_DECLINED'
  | 'FALSE_DECLINE_PAID'
  | 'UNCERTAIN'
  | 'CONFIRMED_NO_CHARGE'

export type EventDirection =
  | 'customer'
  | 'sent'
  | 'received'
  | 'no_answer'
  | 'webhook'
  | 'decision'
  | 'put_right'
  | 'system'
  | 'operator'

export type TollgateState = 'healthy' | 'degraded' | 'outage' | 'recovering'

export interface CreateOrderRequest {
  key: string
  customer: string
  item: string
  card: string
  amountCents: number
}

export interface CreateOrderResponse {
  id: string
  status: PublicStatus
}

export interface PublicOrder {
  id: string
  key: string
  status: PublicStatus
  message: string
}

export interface VendorChargeRecord {
  chargeId: string
  orderId: string
  amountCents: number
  status: 'paid' | 'refunded'
  isPrimary: boolean
  discoveredVia: string
  firstSeenAt: number
  refundRequestedAt: number | null
  refundedAt: number | null
}

export interface ChargeAttemptRecord {
  id: number
  orderId: string
  attemptNo: number
  state: AttemptState
  startedAt: number
  endedAt: number | null
  safeAfter: number
  httpStatus: number | null
  vendorChargeId: string | null
  detail: string | null
}

export interface OrderEventRecord {
  id: number
  orderId: string
  at: number
  seq: number
  direction: EventDirection
  kind: string
  summary: string
  httpMethod: string | null
  httpPath: string | null
  httpStatus: number | null
  latencyMs: number | null
  payload: Record<string, unknown> | null
}

export interface OpsOrderRow {
  id: string
  key: string
  customer: string
  item: string
  cardLast4: string
  amountCents: number
  status: PublicStatus
  phase: OrderPhase
  message: string
  primaryChargeId: string | null
  attemptsCount: number
  refundAttemptsCount: number
  safeAfter: number | null
  auditNotBefore: number | null
  auditVerifiedAt: number | null
  createdAt: number
  updatedAt: number
  settledAt: number | null
  hadFalseDecline: boolean
  hadDuplicateCharge: boolean
  hadDuplicateRefunded: boolean
  hadUncertainRecovery: boolean
  duplicateRefundedCents: number
  activeDuplicatesCents: number
  needsAttention: boolean
  attentionReason: string | null
  manualFlag: boolean
  manualNote: string | null
  eventsCount: number
}

export interface OpsOrderDetail extends OpsOrderRow {
  charges: VendorChargeRecord[]
  attempts: ChargeAttemptRecord[]
  events: OrderEventRecord[]
  phoneSummary: {
    headline: string
    explanation: string
    netTakenCents: number
    refundedCents: number
    nextStep: string
  }
}

export interface HealthBucket {
  secOffset: number // -59 .. 0
  ok: number
  slow: number
  retryable: number // 429
  error: number // 500, timeout, false_decline, double
  outage: number // 503, network error during outage
}

export interface TollgateHealthSnapshot {
  state: TollgateState
  outageStartedAt: number | null
  outageDurationMs: number
  lastOutageDurationMs: number | null
  lastOutageEndedAt: number | null
  nextProbeAt: number | null
  activeSymptoms: string[]
  recent: {
    windowSec: number
    total: number
    clean: number
    slow: number
    busy429: number
    error500: number
    down503: number
    timeouts: number
    declined402: number
    falseDeclines: number
    doubleCharges: number
    avgLatencyMs: number
  }
  sparkline: HealthBucket[]
  concurrencyLimit: number
  inFlightCount: number
}

export interface OpsSummary {
  serverNow: number
  tollgate: TollgateHealthSnapshot
  counts: {
    total: number
    waiting: number
    queued: number
    inFlight: number
    verifyingUncertain: number
    verifyingDecline: number
    auditing: number
    refunding: number
    paid: number
    failed: number
    putRight: number
    needsAttention: number
  }
  money: {
    inDoubtCents: number
    uncertainCents: number
    queuedCents: number
    refundingCents: number
    paidNetCents: number
    protectedCents: number
    refundedDuplicatesCents: number
  }
  putRight: {
    ordersCount: number
    duplicatesRefundedCount: number
    falseDeclinesCaughtCount: number
    uncertainRecoveredCount: number
  }
  oldestWaitingMs: number
  inDoubtCount: number
}

export type OrderFilter =
  | 'all'
  | 'waiting'
  | 'queued'
  | 'verifying'
  | 'in_doubt'
  | 'put_right'
  | 'duplicates'
  | 'false_declines'
  | 'uncertain_recovered'
  | 'needs_attention'
  | 'paid'
  | 'failed'
