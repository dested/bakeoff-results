import type { HealthBucket, TollgateHealthSnapshot, TollgateState } from '../shared/types'
import type { HealthSampleInput, PinwheelStore } from './db'

const WINDOW_MS = 120_000
const RECENT_SYMPTOM_WINDOW_MS = 15_000
const ANOMALY_SYMPTOM_WINDOW_MS = 10_000
const MAX_CONCURRENCY = 18
const MIN_CONCURRENCY = 5

export class TollgateHealthMonitor {
  private samples: HealthSampleInput[] = []
  private outageStartedAt: number | null = null
  private lastOutageDurationMs: number | null = null
  private lastOutageEndedAt: number | null = null
  private recoveringUntil = 0
  private nextProbeAt: number | null = null

  private consecutiveNetworkErrors = 0
  private consecutiveTimeouts = 0
  private consecutiveClean = 0

  private concurrencyLimit = MAX_CONCURRENCY
  private inFlightCount = 0

  constructor(
    private readonly store: PinwheelStore,
    private readonly onRecovered: () => void,
    private readonly onChanged: () => void,
  ) {
    const now = Date.now()
    this.samples = this.store.getRecentHealthSamples(now - WINDOW_MS)
  }

  isOutage(): boolean {
    return this.outageStartedAt !== null
  }

  getConcurrencyLimit(): number {
    return this.concurrencyLimit
  }

  getInFlightCount(): number {
    return this.inFlightCount
  }

  setInFlightCount(n: number) {
    this.inFlightCount = n
  }

  setNextProbeAt(ts: number | null) {
    this.nextProbeAt = ts
  }

  record(sample: HealthSampleInput) {
    this.samples.push(sample)
    this.store.recordHealthSample(sample)
    this.trim(sample.at)

    const wasOutage = this.outageStartedAt !== null

    if (sample.outcome === 'down_503') {
      this.consecutiveClean = 0
      this.consecutiveNetworkErrors += 1
      if (!this.outageStartedAt) {
        this.outageStartedAt = sample.at
      }
    } else if (sample.outcome === 'timeout') {
      this.consecutiveClean = 0
      this.consecutiveTimeouts += 1
      if (this.consecutiveTimeouts >= 5 && !this.outageStartedAt) {
        this.outageStartedAt = sample.at
      }
    } else if (sample.outcome === 'busy_429') {
      this.consecutiveClean = 0
      this.consecutiveNetworkErrors = 0
      this.consecutiveTimeouts = 0
      this.concurrencyLimit = Math.max(MIN_CONCURRENCY, Math.floor(this.concurrencyLimit * 0.7))
      if (wasOutage) {
        this.endOutage(sample.at)
      }
    } else if (sample.outcome === 'error_500') {
      this.consecutiveClean = 0
      this.consecutiveNetworkErrors = 0
      this.consecutiveTimeouts = 0
      // A 500 means Tollgate is answering (down() only returns 503 or silence)
      if (wasOutage) {
        this.endOutage(sample.at)
      }
    } else {
      // ok, slow, declined_402, false_decline, double_charge -> Tollgate is UP!
      this.consecutiveNetworkErrors = 0
      this.consecutiveTimeouts = 0
      this.consecutiveClean += 1
      if (this.consecutiveClean >= 3 && this.concurrencyLimit < MAX_CONCURRENCY) {
        this.concurrencyLimit = Math.min(MAX_CONCURRENCY, this.concurrencyLimit + 1)
        this.consecutiveClean = 0
      }
      if (wasOutage) {
        this.endOutage(sample.at)
      }
    }

    this.onChanged()
  }

  recordConnectionRefused(at: number, operation: HealthSampleInput['operation'], latencyMs: number) {
    this.consecutiveNetworkErrors += 1
    this.consecutiveClean = 0
    this.samples.push({
      at,
      operation,
      outcome: 'down_503',
      httpStatus: 0,
      latencyMs,
    })
    this.store.recordHealthSample({
      at,
      operation,
      outcome: 'down_503',
      httpStatus: 0,
      latencyMs,
    })
    this.trim(at)
    if (this.consecutiveNetworkErrors >= 1 && !this.outageStartedAt) {
      this.outageStartedAt = at
    }
    this.onChanged()
  }

  private endOutage(now: number) {
    if (this.outageStartedAt !== null) {
      this.lastOutageDurationMs = Math.max(0, now - this.outageStartedAt)
      this.lastOutageEndedAt = now
      this.outageStartedAt = null
      this.nextProbeAt = null
      this.recoveringUntil = now + 7_000
      this.onRecovered()
    }
  }

  private trim(now: number) {
    const cutoff = now - WINDOW_MS
    while (this.samples.length > 0 && this.samples[0]!.at < cutoff) {
      this.samples.shift()
    }
    if (this.samples.length % 100 === 0) {
      this.store.pruneOldHealthSamples(now - 600_000)
    }
  }

  snapshot(now = Date.now()): TollgateHealthSnapshot {
    this.trim(now)

    const recent = {
      windowSec: WINDOW_MS / 1000,
      total: 0,
      clean: 0,
      slow: 0,
      busy429: 0,
      error500: 0,
      down503: 0,
      timeouts: 0,
      declined402: 0,
      falseDeclines: 0,
      doubleCharges: 0,
      avgLatencyMs: 0,
    }

    let latencySum = 0
    let latencyCount = 0

    // For live symptoms & degraded detection, focus on the last 15 seconds (10s for resolved anomalies)
    const hotCutoff = now - RECENT_SYMPTOM_WINDOW_MS
    const anomalyCutoff = now - ANOMALY_SYMPTOM_WINDOW_MS
    let hotTotal = 0
    let hotTimeouts = 0
    let hot500 = 0
    let hot429 = 0
    let hotSlow = 0
    let hotFalseDecline = 0
    let hotDouble = 0

    // 60-second sparkline (secOffset -59 .. 0)
    const buckets: HealthBucket[] = Array.from({ length: 60 }, (_, i) => ({
      secOffset: i - 59,
      ok: 0,
      slow: 0,
      retryable: 0,
      error: 0,
      outage: 0,
    }))
    const bucketBaseSec = Math.floor(now / 1000) - 59

    for (const s of this.samples) {
      recent.total += 1
      if (s.outcome !== 'timeout' && s.outcome !== 'down_503') {
        latencySum += s.latencyMs
        latencyCount += 1
      }

      const isHot = s.at >= hotCutoff
      const isHotAnomaly = s.at >= anomalyCutoff
      if (isHot && s.operation !== 'probe') hotTotal += 1

      switch (s.outcome) {
        case 'ok':
          recent.clean += 1
          break
        case 'slow':
          recent.slow += 1
          recent.clean += 1
          if (isHot) hotSlow += 1
          break
        case 'declined_402':
          recent.declined402 += 1
          recent.clean += 1
          break
        case 'busy_429':
          recent.busy429 += 1
          if (isHot) hot429 += 1
          break
        case 'error_500':
          recent.error500 += 1
          if (isHot) hot500 += 1
          break
        case 'down_503':
          recent.down503 += 1
          break
        case 'timeout':
          recent.timeouts += 1
          if (isHot) hotTimeouts += 1
          break
        case 'false_decline':
          recent.falseDeclines += 1
          if (isHotAnomaly) hotFalseDecline += 1
          break
        case 'double_charge':
          recent.doubleCharges += 1
          if (isHotAnomaly) hotDouble += 1
          break
      }

      const bIdx = Math.floor(s.at / 1000) - bucketBaseSec
      if (bIdx >= 0 && bIdx < 60) {
        const b = buckets[bIdx]!
        if (s.outcome === 'down_503') b.outage += 1
        else if (s.outcome === 'timeout' || s.outcome === 'error_500' || s.outcome === 'false_decline' || s.outcome === 'double_charge') b.error += 1
        else if (s.outcome === 'busy_429') b.retryable += 1
        else if (s.outcome === 'slow') b.slow += 1
        else b.ok += 1
      }
    }

    recent.avgLatencyMs = latencyCount > 0 ? Math.round(latencySum / latencyCount) : 0

    const activeSymptoms: string[] = []
    if (this.outageStartedAt !== null) {
      activeSymptoms.push('503 / no response')
    } else {
      if (hotTimeouts >= 1) activeSymptoms.push(`${hotTimeouts} silent timeout${hotTimeouts > 1 ? 's' : ''}`)
      if (hot500 >= 1) activeSymptoms.push(`${hot500} server error${hot500 > 1 ? 's' : ''} (500)`)
      if (hot429 >= 1) activeSymptoms.push(`rate limited (429)`)
      if (hotFalseDecline >= 1) activeSymptoms.push(`false decline${hotFalseDecline > 1 ? 's' : ''} caught`)
      if (hotDouble >= 1) activeSymptoms.push(`double charge${hotDouble > 1 ? 's' : ''} caught`)
      if (hotSlow >= 2) activeSymptoms.push(`slow responses`)
    }

    let state: TollgateState = 'healthy'
    if (this.outageStartedAt !== null) {
      state = 'outage'
    } else if (now < this.recoveringUntil) {
      state = 'recovering'
    } else if (
      hotTimeouts >= 2 ||
      hot500 >= 2 ||
      hot429 >= 2 ||
      (hotTotal >= 3 && (hotTimeouts + hot500 + hot429) / hotTotal >= 0.2) ||
      hotFalseDecline >= 1 ||
      hotDouble >= 1
    ) {
      state = 'degraded'
    }

    return {
      state,
      outageStartedAt: this.outageStartedAt,
      outageDurationMs: this.outageStartedAt !== null ? Math.max(0, now - this.outageStartedAt) : 0,
      lastOutageDurationMs: this.lastOutageDurationMs,
      lastOutageEndedAt: this.lastOutageEndedAt,
      nextProbeAt: this.nextProbeAt,
      activeSymptoms,
      recent,
      sparkline: buckets,
      concurrencyLimit: this.concurrencyLimit,
      inFlightCount: this.inFlightCount,
    }
  }
}
