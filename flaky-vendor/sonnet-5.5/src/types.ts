// Shared shapes. The order is the unit of everything: what was asked, what came back, what was decided.

export type Status = 'working' | 'paid' | 'failed'
export type Tone = 'info' | 'good' | 'warn' | 'bad'

export type LogEntry = {
  n: number
  at: number
  /** order | send | answer | look | event | decide | refund | settle | note */
  kind: string
  tone: Tone
  text: string
  /** The technical side: status codes, milliseconds, ids. */
  detail?: string
}

export type ChargeSeen = {
  id: string
  cents: number
  status: 'paid' | 'refunded'
  firstSeenAt: number
  /** When we last asked for this one back, and how many times. */
  refundAskedAt?: number
  refundAsks: number
  refundedAt?: number
}

export type Fix = { at: number; kind: 'duplicate' | 'false-decline' | 'lost-answer' | 'late-charge'; text: string; cents: number }

/** What the person is told. Only ever changes when it has been written to disk. */
export type Pub = {
  status: Status
  decidedAt: number
  /** Money Tollgate took twice, and how much of it has been confirmed back. */
  dupCents: number
  returnedCents: number
  how: string
}

export type Order = {
  id: string
  key: string
  customer: string
  item: string
  card: string
  amountCents: number
  createdAt: number
  status: Status
  decidedAt: number
  /** Charge requests sent so far. */
  attempts: number
  /** An upper bound for when the latest request left us. Everything about "could it still land" counts from here. */
  sendBy: number
  /** From this moment on, a look at the books is complete for the latest request: nothing from it can still appear. */
  completeAt: number
  answeredAt: number
  /** A request went out and we do not yet know that nothing was taken. */
  unsure: boolean
  /** The last unsure request came back 402. */
  declined: boolean
  notBefore: number
  /** Why it is waiting: queued | sending | gate | busy | unsure | retry */
  why: string
  keepId: string | null
  charges: Record<string, ChargeSeen>
  settled: boolean
  /** A hint said there may be something to look at on a finished order. */
  audit: boolean
  fixes: Fix[]
  anomalies: string[]
  lastLookAt: number
  logN: number
  // Not persisted:
  inflight: null | 'charge' | 'look' | 'refund'
  log: LogEntry[]
  pub: Pub
  ready: Promise<void>
}

export type Sample = { at: number; kind: 'charge' | 'look' | 'refund' | 'probe'; outcome: 'ok' | 'busy' | 'down' | 'error' | 'silent' | 'refused' | 'odd'; code: number; ms: number }

export const money = (cents: number) => `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
