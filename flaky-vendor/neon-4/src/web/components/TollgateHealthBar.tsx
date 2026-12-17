import { formatDuration, formatElapsedClock } from '../../shared/catalog'
import type { TollgateHealthSnapshot } from '../../shared/types'

interface Props {
  health: TollgateHealthSnapshot
  now: number
}

export function TollgateHealthBar({ health, now }: Props) {
  const outageMs =
    health.state === 'outage' && health.outageStartedAt
      ? Math.max(health.outageDurationMs, now - health.outageStartedAt)
      : 0

  const cleanPct =
    health.recent.total > 0
      ? Math.round((health.recent.clean / health.recent.total) * 100)
      : 100

  let headline = 'Tollgate is healthy'
  let subline =
    health.recent.total > 0
      ? `Avg ${health.recent.avgLatencyMs}ms · ${cleanPct}% clean across ${health.recent.total} calls (last 2m)`
      : 'Standing by — ready for Saturday kite orders'

  if (health.state === 'outage') {
    headline = `Tollgate is DOWN — unavailable for ${formatElapsedClock(outageMs)}`
    subline =
      'New charges paused so no money is stranded · Probing every 1s · All orders safely saved to disk'
  } else if (health.state === 'recovering') {
    const dur = health.lastOutageDurationMs ? formatDuration(health.lastOutageDurationMs) : 'brief'
    headline = `Tollgate is back after ${dur} outage`
    subline = 'Draining queued orders and verifying uncertain payments automatically'
  } else if (health.state === 'degraded') {
    headline = 'Tollgate is shaky — protecting every order'
    subline = `Avg ${health.recent.avgLatencyMs}ms · ${cleanPct}% clean · Verifying ledger before retrying so nobody pays twice`
  } else if (health.lastOutageEndedAt && now - health.lastOutageEndedAt < 90_000 && health.lastOutageDurationMs) {
    subline += ` · Recovered from ${formatDuration(health.lastOutageDurationMs)} outage`
  }

  const maxBucket = Math.max(
    1,
    ...health.sparkline.map((b) => b.ok + b.slow + b.retryable + b.error + b.outage),
  )

  return (
    <section
      className={`health-bar health-bar--${health.state}`}
      aria-label="Tollgate payment processor status"
    >
      <div className="health-bar__left">
        <div className={`health-beacon health-beacon--${health.state}`} />
        <div className="health-bar__text">
          <div className="health-bar__title-row">
            <strong className="health-bar__headline">{headline}</strong>
            {health.state === 'degraded' && health.activeSymptoms.length > 0 && (
              <div className="health-bar__symptoms">
                {health.activeSymptoms.slice(0, 3).map((s) => (
                  <span key={s} className="symptom-pill">
                    {s}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div className="health-bar__subline">{subline}</div>
        </div>
      </div>

      <div className="health-bar__right" title="Tollgate responses per second (last 60s)">
        <div className="sparkline-meta">
          <span className="sparkline-label">60s pulse</span>
          <span className="sparkline-legend">
            <i className="dot dot--ok" /> ok
            <i className="dot dot--warn" /> slow/429
            <i className="dot dot--err" /> err/down
          </span>
        </div>
        <div className="sparkline" role="img" aria-label="60 second Tollgate request pulse">
          {health.sparkline.map((b) => {
            const total = b.ok + b.slow + b.retryable + b.error + b.outage
            const pct = total === 0 ? 12 : Math.max(22, Math.min(100, Math.round((total / maxBucket) * 100)))
            let tone = 'idle'
            if (b.outage > 0) tone = 'outage'
            else if (b.error > 0) tone = 'error'
            else if (b.retryable > 0 || b.slow > 0) tone = 'warn'
            else if (b.ok > 0) tone = 'ok'

            return (
              <div
                key={b.secOffset}
                className={`sparkline__bar sparkline__bar--${tone}`}
                style={{ height: `${pct}%` }}
              />
            )
          })}
        </div>
      </div>
    </section>
  )
}
