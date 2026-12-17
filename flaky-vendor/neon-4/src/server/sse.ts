import type { LiveCueEvent, OrderEngine } from './engine'

/**
 * Creates a Server-Sent Events (SSE) Response streaming throttled snapshots + instant live cues
 * from an OrderEngine so both the Saturday Status page and Kite Shop stay updated in real time.
 */
export function createSseResponse(engine: OrderEngine, req: Request): Response {
  const encoder = new TextEncoder()
  let closed = false
  let pendingFlush: ReturnType<typeof setTimeout> | null = null
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null
  let unsubscribe: (() => void) | null = null

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (event: string, data: unknown) => {
        if (closed) return
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`))
        } catch {
          cleanup()
        }
      }

      const pushSnapshot = () => {
        send('snapshot', {
          summary: engine.getOpsSummary(),
          orders: engine.listOpsOrders(),
        })
      }

      const scheduleSnapshot = () => {
        if (pendingFlush || closed) return
        pendingFlush = setTimeout(() => {
          pendingFlush = null
          pushSnapshot()
        }, 120)
      }

      const cleanup = () => {
        if (closed) return
        closed = true
        if (pendingFlush) clearTimeout(pendingFlush)
        if (heartbeatTimer) clearInterval(heartbeatTimer)
        if (unsubscribe) unsubscribe()
        try {
          controller.close()
        } catch {
          // ignore
        }
      }

      // Send immediate initial state
      pushSnapshot()

      unsubscribe = engine.subscribe((cue: LiveCueEvent) => {
        if (cue.type !== 'state.changed') {
          send('cue', cue)
        }
        scheduleSnapshot()
      })

      // Regular 1s snapshot refresh keeps sparkline, wait timers, and outage duration smooth
      heartbeatTimer = setInterval(() => {
        pushSnapshot()
      }, 1_000)

      req.signal.addEventListener('abort', cleanup)
    },
    cancel() {
      closed = true
      if (pendingFlush) clearTimeout(pendingFlush)
      if (heartbeatTimer) clearInterval(heartbeatTimer)
      if (unsubscribe) unsubscribe()
    },
  })

  return new Response(stream, {
    headers: {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive',
    },
  })
}
