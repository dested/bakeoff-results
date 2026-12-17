import type {
  CreateOrderRequest,
  CreateOrderResponse,
  OpsOrderDetail,
  OpsOrderRow,
  OpsSummary,
  PublicOrder,
} from '../shared/types'

export interface LiveCue {
  type:
    | 'order.created'
    | 'order.replay'
    | 'order.paid'
    | 'order.failed'
    | 'order.uncertain'
    | 'put_right.duplicate_refund'
    | 'put_right.false_decline'
    | 'put_right.uncertain_recovery'
    | 'tollgate.outage'
    | 'tollgate.recovered'
  orderId?: string
  amountCents?: number
  at: number
}

export class PinwheelClient {
  constructor(private readonly filmSessionId: string | null = null) {}

  private prefix(): string {
    return this.filmSessionId ? `/api/film/${this.filmSessionId}` : '/api'
  }

  async createOrder(req: CreateOrderRequest): Promise<{ data: CreateOrderResponse; status: number }> {
    const res = await fetch(`${this.prefix()}/orders`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(req),
    })
    const data = (await res.json()) as CreateOrderResponse & { error?: string }
    if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`)
    return { data, status: res.status }
  }

  async getPublicOrder(id: string): Promise<PublicOrder> {
    const res = await fetch(`${this.prefix()}/orders/${encodeURIComponent(id)}`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return (await res.json()) as PublicOrder
  }

  async getOpsSummary(): Promise<OpsSummary> {
    const res = await fetch(`${this.prefix()}/ops/summary`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return (await res.json()) as OpsSummary
  }

  async listOpsOrders(): Promise<OpsOrderRow[]> {
    const res = await fetch(`${this.prefix()}/ops/orders`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return (await res.json()) as OpsOrderRow[]
  }

  async getOpsOrderDetail(id: string): Promise<OpsOrderDetail> {
    const res = await fetch(`${this.prefix()}/ops/orders/${encodeURIComponent(id)}`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return (await res.json()) as OpsOrderDetail
  }

  async checkOrderNow(id: string): Promise<OpsOrderDetail> {
    const res = await fetch(`${this.prefix()}/ops/orders/${encodeURIComponent(id)}/check`, {
      method: 'POST',
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return (await res.json()) as OpsOrderDetail
  }

  async setManualFlag(id: string, flagged: boolean, note: string | null): Promise<OpsOrderDetail> {
    const res = await fetch(`${this.prefix()}/ops/orders/${encodeURIComponent(id)}/flag`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ flagged, note }),
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return (await res.json()) as OpsOrderDetail
  }

  connectStream(handlers: {
    onSnapshot: (data: { summary: OpsSummary; orders: OpsOrderRow[] }) => void
    onCue: (cue: LiveCue) => void
    onConnectionChange: (connected: boolean) => void
  }): () => void {
    const es = new EventSource(`${this.prefix()}/ops/stream`)
    es.onopen = () => handlers.onConnectionChange(true)
    es.onerror = () => handlers.onConnectionChange(false)
    es.addEventListener('snapshot', (ev) => {
      try {
        const parsed = JSON.parse((ev as MessageEvent).data) as {
          summary: OpsSummary
          orders: OpsOrderRow[]
        }
        handlers.onConnectionChange(true)
        handlers.onSnapshot(parsed)
      } catch {
        // ignore
      }
    })
    es.addEventListener('cue', (ev) => {
      try {
        const parsed = JSON.parse((ev as MessageEvent).data) as LiveCue
        handlers.onCue(parsed)
      } catch {
        // ignore
      }
    })
    return () => {
      es.close()
    }
  }
}

export async function startFilmSession(): Promise<{ sessionId: string; startedAt: number }> {
  const res = await fetch('/api/film/start', { method: 'POST' })
  if (!res.ok) throw new Error(`Failed to start film session: HTTP ${res.status}`)
  return (await res.json()) as { sessionId: string; startedAt: number }
}

export async function stopFilmSession(sessionId: string): Promise<void> {
  await fetch(`/api/film/${encodeURIComponent(sessionId)}/stop`, { method: 'POST' }).catch(() => undefined)
}
