// The first thing they see: people they know.

import { useMemo, useState } from 'preact/hooks'
import type { Row, Values } from './api'
import { date, hue, initials, money, num } from './format'

export function Card({ v, currency, tag, delay = 0 }: { v: Values; currency: string; tag?: string; delay?: number }) {
  const town = [v.postcode, v.city].filter(Boolean).join(' ')
  return (
    <article class="card" style={{ animationDelay: `${delay}ms` }}>
      <div class="avatar" style={{ '--h': String(hue(v.name)) }}>
        {initials(v.name)}
      </div>
      <div class="who">
        <h3>{v.name ?? <em>No name</em>}</h3>
        <p class="contact">{v.email ? v.email.split('@').flatMap((part, i) => (i ? ['@', <wbr />, part] : [part])) : v.phone ?? '—'}</p>
        {v.email && v.phone && <p class="contact">{v.phone}</p>}
        {v.street && <p class="place">{v.street}</p>}
        {town && <p class="place">{town}</p>}
        <p class="facts">
          {v.since && <span class="since">Since {date(v.since)}</span>}
          {v.owesCents !== null && v.owesCents > 0 && <span class="chip owes">Owes {money(v.owesCents, currency)}</span>}
          {v.owesCents !== null && v.owesCents < 0 && <span class="chip credit">You owe {money(-v.owesCents, currency)}</span>}
          {tag && <span class="chip waiting">{tag}</span>}
        </p>
      </div>
    </article>
  )
}

/** The first few in file order, making sure any accented names are among them. */
function pick(rows: Row[], n: number): Row[] {
  const good = rows.filter((r) => r.status !== 'waiting' && r.values.name)
  const special = good.filter((r) => /[^\x00-\x7f]|['’]/.test(r.values.name!)).slice(0, 4)
  const chosen = new Set([...good.slice(0, n - special.length), ...special])
  for (const r of good) {
    if (chosen.size >= n) break
    chosen.add(r)
  }
  return [...chosen].sort((a, b) => a.line - b.line)
}

export function People({ rows, currency }: { rows: Row[]; currency: string }) {
  const [all, setAll] = useState(false)
  const [q, setQ] = useState('')
  const [limit, setLimit] = useState(100)
  const faces = useMemo(() => pick(rows, 8), [rows])
  const found = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return needle
      ? rows.filter((r) => [r.values.name, r.values.email, r.values.phone, r.values.city, r.values.street].some((x) => x?.toLowerCase().includes(needle)))
      : rows
  }, [rows, q])

  return (
    <section class="people" data-film="people">
      <div class="cards">
        {faces.map((r, i) => (
          <Card key={r.line} v={r.values} currency={currency} delay={120 + i * 70} />
        ))}
      </div>
      <button class="link more" data-film="see-all" onClick={() => setAll(!all)}>
        {all ? 'Hide the list' : `See all ${num(rows.length)} as a list`}
      </button>
      {all && (
        <div class="sheet">
          <input class="search" placeholder="Find someone you know…" value={q} onInput={(e) => setQ(e.currentTarget.value)} />
          <table>
            <thead>
              <tr>
                <th>Line</th><th>Name</th><th>Email</th><th>Phone</th><th>Town</th><th>Since</th><th class="right">Owes</th>
              </tr>
            </thead>
            <tbody>
              {found.slice(0, limit).map((r) => (
                <tr key={r.line} class={r.status === 'waiting' ? 'is-waiting' : ''}>
                  <td class="muted">{r.line}</td>
                  <td>{r.values.name}</td>
                  <td>{r.values.email}</td>
                  <td>{r.values.phone}</td>
                  <td>{r.values.city}</td>
                  <td>{r.values.since && date(r.values.since)}</td>
                  <td class="right">{r.values.owesCents !== null && money(r.values.owesCents, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {found.length > limit && (
            <button class="link" onClick={() => setLimit(limit + 400)}>
              Show more ({num(found.length - limit)} left)
            </button>
          )}
        </div>
      )}
    </section>
  )
}
