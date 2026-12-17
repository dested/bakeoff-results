// The front door, the book itself, and the list of past imports.

import { useEffect, useMemo, useState } from 'preact/hooks'
import { api, type Customer, type ImportListItem } from './api'
import { date, hue, initials, money, num, plural, when } from './format'

export function Start({ onPick, busy, over, bookSize, onBook }: { onPick: (f: File) => void; busy: string | null; over: boolean; bookSize: number; onBook: () => void }) {
  return (
    <main class="start">
      <h1>
        Bring your customers
        <br />
        <em>with you</em>
      </h1>
      <p class="lead">Drop the customer list from your old system. You’ll see your people first, and nothing goes into your book until you say so.</p>
      <label class={`dropzone ${over ? 'over' : ''} ${busy ? 'busy' : ''}`} data-film="drop">
        <input
          type="file"
          accept=".csv,.tsv,.txt,.xlsx,.xls,.vcf,.html,.htm,text/*"
          onChange={(e) => {
            const f = e.currentTarget.files?.[0]
            if (f) onPick(f)
            e.currentTarget.value = ''
          }}
        />
        {busy ? (
          <>
            <div class="spinner" />
            <strong>Reading {busy}…</strong>
          </>
        ) : (
          <>
            <svg viewBox="0 0 80 80" width="76" height="76" aria-hidden="true">
              <path d="M22 8h27l15 15v45a4 4 0 0 1-4 4H22a4 4 0 0 1-4-4V12a4 4 0 0 1 4-4z" fill="#fff" stroke="currentColor" stroke-width="2.5" />
              <path d="M49 8v11a4 4 0 0 0 4 4h11" fill="none" stroke="currentColor" stroke-width="2.5" />
              <path d="M41 33v24m-10-9 10 10 10-10" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            <strong>{over ? 'Let go — we’ll take it from here' : 'Drop your customer list here'}</strong>
            <span class="choose">or choose the file</span>
          </>
        )}
      </label>
      <ul class="promises">
        <li>
          <b>Just as it is</b>
          <span>No tidying up first. CSV, Excel or text, from whatever made it.</span>
        </li>
        <li>
          <b>Nothing is thrown away</b>
          <span>Anything we can’t read waits for you, with the reason.</span>
        </li>
        <li>
          <b>Easy to take back</b>
          <span>A whole import comes out in one press, even next week.</span>
        </li>
      </ul>
      {bookSize > 0 && (
        <p>
          <button class="link" onClick={onBook}>
            Your book has {plural(bookSize, 'customer')} — open it
          </button>
        </p>
      )}
    </main>
  )
}

const csvCell = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s)

function download(list: Customer[]) {
  const extras = [...new Set(list.flatMap((c) => Object.keys(c.extra)))]
  const head = ['Name', 'Email', 'Phone', 'Street', 'Town', 'Postcode', 'Customer since', 'Owes', 'May email', ...extras]
  const rows = list.map((c) => [
    c.name, c.email, c.phone, c.street, c.city, c.postcode, c.since,
    c.owesCents === null ? '' : (c.owesCents / 100).toFixed(2),
    c.mayEmail === null ? '' : c.mayEmail ? 'yes' : 'no',
    ...extras.map((k) => c.extra[k] ?? ''),
  ])
  const text = '\ufeff' + [head, ...rows].map((r) => r.map((v) => csvCell(v ?? '')).join(',')).join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }))
  a.download = 'my-customer-book.csv'
  a.click()
  URL.revokeObjectURL(a.href)
}

export function BookPage({ currency, onStart }: { currency: string; onStart: () => void }) {
  const [list, setList] = useState<Customer[] | null>(null)
  const [q, setQ] = useState('')
  const [limit, setLimit] = useState(100)
  const [openId, setOpen] = useState<number | null>(null)
  useEffect(() => {
    void api.customers().then(setList)
  }, [])
  const sorted = useMemo(() => [...(list ?? [])].sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '')), [list])
  const needle = q.trim().toLowerCase()
  const found = needle
    ? sorted.filter((c) => [c.name, c.email, c.phone, c.city, c.street, ...Object.values(c.extra)].some((x) => x?.toLowerCase().includes(needle)))
    : sorted
  if (!list) return <main class="page" />
  const owed = list.reduce((a, c) => a + Math.max(0, c.owesCents ?? 0), 0)
  const credit = list.reduce((a, c) => a - Math.min(0, c.owesCents ?? 0), 0)
  return (
    <main class="page">
      <header class="block-head">
        <h1>Your book</h1>
        <p>
          {list.length ? (
            <>
              {plural(list.length, 'customer')}
              {owed > 0 && <> · {money(owed, currency)} owed to you</>}
              {credit > 0 && (
                <>
                  {' '}
                  · {money(credit, currency)} in credit, that you owe · {money(owed - credit, currency)} net
                </>
              )}
            </>
          ) : (
            'Nobody here yet.'
          )}
        </p>
      </header>
      {!list.length ? (
        <button class="primary" onClick={onStart}>
          Bring in your customers
        </button>
      ) : (
        <div class="sheet" data-film="book">
          <div class="tools">
            <input class="search" placeholder="Search by name, town, phone…" value={q} onInput={(e) => setQ(e.currentTarget.value)} />
            <button class="secondary" onClick={() => download(sorted)}>
              Download a copy
            </button>
          </div>
          <table>
            <thead>
              <tr>
                <th>Name</th><th>Email</th><th>Phone</th><th>Town</th><th>Since</th><th class="right">Owes</th>
              </tr>
            </thead>
            <tbody>
              {found.slice(0, limit).map((c) => (
                <>
                  <tr key={c.id} class="clickable" onClick={() => setOpen(openId === c.id ? null : c.id)}>
                    <td>
                      <span class="mini" style={{ '--h': String(hue(c.name)) }}>
                        {initials(c.name)}
                      </span>
                      {c.name}
                    </td>
                    <td>{c.email}</td>
                    <td>{c.phone}</td>
                    <td>{c.city}</td>
                    <td>{c.since && date(c.since)}</td>
                    <td class="right">{c.owesCents !== null && money(c.owesCents, currency)}</td>
                  </tr>
                  {openId === c.id && (
                    <tr class="details" key={`${c.id}-d`}>
                      <td colSpan={6}>
                        <dl>
                          <dt>Street</dt><dd>{c.street ?? '—'}</dd>
                          <dt>Postcode</dt><dd>{c.postcode ?? '—'}</dd>
                          <dt>May we email?</dt><dd>{c.mayEmail === null ? 'Not known' : c.mayEmail ? 'Yes' : 'No'}</dd>
                          {Object.entries(c.extra).map(([k, v]) => (
                            <>
                              <dt>{k}</dt>
                              <dd>{v}</dd>
                            </>
                          ))}
                        </dl>
                      </td>
                    </tr>
                  )}
                </>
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
    </main>
  )
}

export function History({ version, onOpen, onUndo, onStart }: { version: number; onOpen: (id: string) => void; onUndo: (i: ImportListItem) => void; onStart: () => void }) {
  const [list, setList] = useState<ImportListItem[] | null>(null)
  useEffect(() => {
    void api.imports().then(setList)
  }, [version])
  if (!list) return <main class="page" />
  return (
    <main class="page">
      <header class="block-head">
        <h1>Past imports</h1>
        <p>Any of these can be taken back whole. Whoever was new goes; whoever was changed is put back as they were.</p>
      </header>
      {!list.length && (
        <button class="primary" onClick={onStart}>
          Bring in your customers
        </button>
      )}
      <ul class="history" data-film="history">
        {[...list].reverse().map((i) => (
          <li key={i.id}>
            <div>
              <h3>{i.name}</h3>
              <p>
                {when(i.createdAt)} · {plural(i.rows, 'row')} ·{' '}
                {i.inBook ? (
                  <b>
                    {num(i.added)} added, {num(i.changed)} changed, {num(i.waiting)} waiting
                  </b>
                ) : i.undoneAt ? (
                  <b>taken back {when(i.undoneAt)}</b>
                ) : (
                  <b>not brought in yet</b>
                )}
              </p>
            </div>
            <div class="buttons">
              <button class="secondary" onClick={() => onOpen(i.id)}>
                Open
              </button>
              {i.inBook > 0 && (
                <button class="quiet" data-film={`history-undo-${i.id}`} onClick={() => onUndo(i)}>
                  Take back
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </main>
  )
}
