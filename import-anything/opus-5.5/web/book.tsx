import { useEffect, useMemo, useState } from 'preact/hooks'
import { api, type Customer, type Past } from './api.ts'
import { day, money, num, people, when } from './format.ts'

const H = 48
export function BookPage({ undo, open, toStart, size }: { undo: (id?: string) => Promise<void>; open: (id: string) => void; toStart: () => void; size: number }) {
  const [list, setList] = useState<Customer[] | null>(null)
  const [past, setPast] = useState<Past[]>([])
  const [find, setFind] = useState('')
  const [who, setWho] = useState<string | null>(null)
  const [top, setTop] = useState(0)
  const load = () => Promise.all([api.customers().then(setList), api.history().then(setPast)]).catch(() => setList([]))
  useEffect(() => { load() }, [size])
  const look = past.find((p) => p.money.symbol)?.money ?? past[0]?.money ?? { symbol: '', decimal: '.' }
  const q = find.trim().toLowerCase()
  const rows = useMemo(() => (list ?? []).filter((c) => !q || [c.name, c.email, c.phone, c.street, c.city, c.postcode, ...Object.values(c.extra)].some((v) => v?.toLowerCase().includes(q))).sort((a, b) => (a.name ?? '').split(' ').slice(-1)[0].localeCompare((b.name ?? '').split(' ').slice(-1)[0]) || (a.name ?? '').localeCompare(b.name ?? '')), [list, q])
  const one = list?.find((c) => c.id === who)
  const from = Math.max(0, Math.floor(top / H) - 6), to = from + 36

  return (
    <main class="bookpage">
      <section class="headline">
        <h1>{list === null ? 'The customer book' : list.length ? `${people(list.length)} in the book.` : 'The book is empty.'}</h1>
        {list !== null && !list.length && <p class="sub">It fills up when you bring a file in. <button class="link" data-film="start" onClick={toStart}>Bring customers in</button></p>}
      </section>
      {list !== null && list.length > 0 && (
        <section class="booklist">
          <label class="find wide"><span class="vh">Find somebody</span><input type="search" placeholder="Name, phone, town, anything" value={find} onInput={(e) => { setFind(e.currentTarget.value); setTop(0) }} /></label>
          <div class="scroll" onScroll={(e) => setTop(e.currentTarget.scrollTop)}>
            <div style={{ height: rows.length * H + 'px', position: 'relative' }}>
              {rows.slice(from, to).map((c, k) => (
                <button key={c.id} class={`entry ${who === c.id ? 'on' : ''}`} style={{ transform: `translateY(${(from + k) * H}px)` }} onClick={() => setWho(who === c.id ? null : c.id)}>
                  <b>{c.name}</b><span>{c.phone ?? ''}</span><span>{c.email ?? ''}</span><span>{c.city ?? ''}</span><span class="n right">{c.owesCents ? (c.owesCents < 0 ? <span class="credit">you owe {money(c.owesCents, look)}</span> : money(c.owesCents, look)) : ''}</span>
                </button>
              ))}
              {!rows.length && <p class="none">Nobody by that name.</p>}
            </div>
          </div>
        </section>
      )}
      <aside class="side">
        {one && (
          <div class="card">
            <h2>{one.name}</h2>
            <dl>
              {one.phone && <><dt>Phone</dt><dd>{one.phone}</dd></>}
              {one.email && <><dt>Email</dt><dd>{one.email}{one.mayEmail === null ? '' : one.mayEmail ? ' (you may write)' : ' (don’t write)'}</dd></>}
              {(one.street || one.city) && <><dt>Address</dt><dd>{[one.street, [one.city, one.postcode].filter(Boolean).join(' ')].filter(Boolean).join(', ')}</dd></>}
              {one.since && <><dt>Customer since</dt><dd>{day(one.since)}</dd></>}
              {one.owesCents !== null && <><dt>{one.owesCents < 0 ? 'You owe them' : 'Owes you'}</dt><dd>{money(one.owesCents, look)}</dd></>}
              {Object.entries(one.extra).filter(([, v]) => v).map(([k, v]) => <><dt>{k}</dt><dd>{v}</dd></>)}
            </dl>
          </div>
        )}
        <div class="card">
          <h2>Files you brought in</h2>
          {!past.length && <p class="small">None yet. Each file stays listed here, and can be taken back whole.</p>}
          {past.map((p) => (
            <div key={p.id} class={`past ${p.undone && !p.inBook ? 'off' : ''}`}>
              <b>{p.name}</b>
              <small>{p.undone && !p.inBook ? `Taken back ${when(p.undone.at)}` : `${when(p.at)}. ${num(p.added)} new${p.changed ? `, ${num(p.changed)} changed` : ''}${p.waiting ? `, ${num(p.waiting)} still waiting` : ''}`}</small>
              <div><button class="link" onClick={() => open(p.id)}>{p.waiting && p.inBook ? 'Fix the waiting ones' : 'Open'}</button>{p.inBook > 0 && <button class="link" onClick={async () => { await undo(p.id); load() }}>Take it back</button>}</div>
            </div>
          ))}
        </div>
      </aside>
    </main>
  )
}
