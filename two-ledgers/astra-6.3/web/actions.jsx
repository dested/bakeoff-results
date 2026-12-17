import React, { useState, useRef, useEffect } from 'react'
import {
  Search,
  Check,
  CheckCheck,
  Plus,
  Flag,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  PencilLine,
  Undo2,
  Redo2,
  StickyNote,
  X,
  Unlink2,
  Filter,
  CheckCircle,
  Square,
  SquareCheck,
  BookOpen,
  Landmark,
  History,
  ArrowUpDown,
  AlertTriangle,
  Keyboard,
} from 'lucide-react'
import {
  key,
  ids,
  sum,
  delta,
  amount,
  day,
  cap,
  R,
  DATA,
  first,
  title,
  lookup,
  ownerIDs,
  types,
  bank,
  books,
} from './model'
import { useDesk, IconBtn, Select, Empty, Money, SearchBox, Source, Modal } from './ui'
import { Compare } from './review'
export function Matched() {
  const { m, inspect, show, act } = useDesk()
  const [q, setQ] = useState(''),
    [filter, setFilter] = useState('All types'),
    [status, setStatus] = useState('All matches'),
    [pg, setPage] = useState(0),
    [sort, setSort] = useState('Oldest first')
  let rows = m.groups.filter(
    (g) =>
      (filter === 'All types' || filter === g.kind) &&
      (status === 'All matches' ||
        (status === 'Checked' && m.checked.has(key(g))) ||
        (status === 'Unchecked' && !m.checked.has(key(g))) ||
        (status === 'Confirmed' && g.manual) ||
        (status === 'Automatic' && !g.manual) ||
        (status === 'Nonzero difference' && delta(g)) ||
        (status === 'Owner alert' && ids(g).some((i) => ownerIDs.has(i)))) &&
      (!q ||
        ids(g).some((i) => lookup(i, q)) ||
        (g.why + ' ' + (m.notes[key(g)] || '')).toLowerCase().includes(q.toLowerCase())),
  )
  rows.sort((a, b) =>
    sort === 'Largest first'
      ? Math.abs(amount(b)) - Math.abs(amount(a))
      : sort === 'Biggest gap'
        ? Math.abs(delta(b)) - Math.abs(delta(a))
        : (sort === 'Oldest first' ? 1 : -1) * first(a).id.localeCompare(first(b).id),
  )
  let page = Math.max(0, Math.min(pg, Math.ceil(rows.length / 20) - 1)),
    shown = rows.slice(20 * page, 20 * page + 20)
  const allChecked = shown.every((g) => m.checked.has(key(g)))
  const toggle = (list) => {
    let marked = list.every((g) => m.checked.has(key(g)))
    act({
      label:
        (marked ? 'Cleared check on ' : 'Checked ') + list.length + (list.length === 1 ? ' match' : ' matches'),
      [marked ? 'uncheck' : 'check']: list.map(key),
    })
  }
  const checked = m.groups.filter((g) => m.checked.has(key(g))).length
  return (
    <div className="panel tall matched">
      <div className="tools">
        <SearchBox
          q={q}
          set={(s) => {
            setQ(s)
            setPage(0)
          }}
          placeholder="Search names, IDs, reference, amount or reason…"
        />
        <Select
          value={filter}
          icon={Filter}
          choices={['All types', ...[...new Set(m.groups.map((g) => g.kind))].sort()]}
          onChange={(v) => {
            setFilter(v)
            setPage(0)
          }}
        />
        <Select
          value={status}
          onChange={(v) => {
            setStatus(v)
            setPage(0)
          }}
          choices={[
            'All matches',
            'Automatic',
            'Confirmed',
            'Nonzero difference',
            'Unchecked',
            'Checked',
            'Owner alert',
          ]}
        />
        <Select
          value={sort}
          icon={ArrowUpDown}
          choices={['Oldest first', 'Newest first', 'Largest first', 'Biggest gap']}
          onChange={(v) => {
            setSort(v)
            setPage(0)
          }}
        />
      </div>
      <div className="table-scroll" key={q + filter + status + page + sort}>
        <table>
          <thead>
            <tr>
              <th>
                <IconBtn
                  title="Toggle checks on this page"
                  icon={allChecked ? SquareCheck : Square}
                  disabled={!shown.length}
                  onClick={() => toggle(shown)}
                />
              </th>
              <th>Bank statement</th>
              <th>Books</th>
              <th className="right">Bank total</th>
              <th className="right">Difference</th>
              <th>Match reason</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {shown.map((g, index) => {
              let b = first(g),
                e = R[g.books[0]],
                checked = m.checked.has(key(g))
              return (
                <tr key={key(g)} onClick={() => show('group', { g, rows, index: 20 * page + index })}>
                  <td onClick={(e) => e.stopPropagation()}>
                    <IconBtn
                      title={checked ? 'Clear check' : 'Mark checked'}
                      icon={checked ? SquareCheck : Square}
                      style={{ color: checked ? 'var(--teal)' : '#b7b0b2' }}
                      onClick={() => toggle([g])}
                    />
                  </td>
                  <td>
                    <b>
                      {b.text}
                      {g.bank.length > 1 ? ' +' + (g.bank.length - 1) : ''}
                    </b>
                    <small>
                      {day(b.date)} · {g.bank.join(', ')}
                    </small>
                  </td>
                  <td>
                    <b>
                      {e.who}
                      {g.books.length > 1 ? ' +' + (g.books.length - 1) : ''}
                    </b>
                    <small>
                      {e.reference || cap(e.kind)} · {e.id}
                    </small>
                  </td>
                  <td className="right">
                    <Money c={amount(g)} />
                  </td>
                  <td className={'right ' + (delta(g) ? 'diff' : 'ok')}>
                    <Money c={delta(g)} plus />
                  </td>
                  <td>
                    {ids(g).some((i) => ownerIDs.has(i)) && <Flag className="diff" />}
                    {g.manual && <CheckCircle className="ok" />}
                    {m.notes[key(g)] && <StickyNote />} {g.why}
                  </td>
                  <td>
                    <IconBtn title={'View ' + b.id} icon={ChevronRight} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!rows.length && <Empty>No matches in this view</Empty>}
      </div>
      <footer>
        <strong>{rows.length} matches</strong>
        <small>· {checked} checked this year</small>
        <button className="link" disabled={!shown.length} onClick={() => toggle(shown)}>
          <CheckCheck />
          {allChecked ? 'Uncheck' : 'Check'} this page
        </button>
        <span className="grow" />
        <small>
          {rows.length ? 20 * page + 1 : 0} – {20 * page + shown.length} of {rows.length}
        </small>
        <IconBtn title="Previous page" icon={ChevronLeft} disabled={!page} onClick={() => setPage(page - 1)} />
        <IconBtn
          title="Next page"
          icon={ChevronRight}
          disabled={(page + 1) * 20 >= rows.length}
          onClick={() => setPage(page + 1)}
        />
      </footer>
    </div>
  )
}
export function Group({ g: initial, rows = [initial], index = 0 }) {
  const { m, act, note, edit, done } = useDesk()
  const [pos, go] = useState(index)
  const g = rows[pos],
    k = key(g),
    checked = m.checked.has(k)
  function unmatch() {
    act({ label: 'Unmatched ' + title(g), remove: [k], uncheck: [k], restore: [k] })
    done()
  }
  function check() {
    act({ label: (checked ? 'Unchecked ' : 'Checked ') + title(g), [checked ? 'uncheck' : 'check']: [k] })
    if (pos < rows.length - 1) go(pos + 1)
  }
  useEffect(() => {
    const keydown = (e) => {
      if (e.target.closest('dialog') !== [...document.querySelectorAll('dialog')].at(-1)) return
      if (e.key === 'ArrowRight' && pos < rows.length - 1) go(pos + 1)
      if (e.key === 'ArrowLeft' && pos > 0) go(pos - 1)
      if (e.key === 'v') check()
    }
    document.addEventListener('keydown', keydown)
    return () => document.removeEventListener('keydown', keydown)
  })
  return (
    <Modal
      heading={'Match · ' + g.bank.join(', ')}
      cls="large"
      foot={
        <>
          <button onClick={() => edit(g)}>
            <PencilLine />
            Edit
          </button>
          <button onClick={unmatch}>
            <Unlink2 />
            Unmatch
          </button>
          <button className="text-btn" onClick={() => note(g)}>
            <StickyNote />
            Note
          </button>
          <span className="grow" />
          {rows.length > 1 && (
            <>
              <small>
                {pos + 1} / {rows.length}
              </small>
              <IconBtn title="Previous match" disabled={!pos} icon={ChevronLeft} onClick={() => go(pos - 1)} />
              <IconBtn
                title="Next match"
                disabled={pos === rows.length - 1}
                icon={ChevronRight}
                onClick={() => go(pos + 1)}
              />
            </>
          )}
          <button className="primary" onClick={check}>
            <Check />
            {checked ? 'Uncheck' : 'Check' + (pos < rows.length - 1 ? ' & next' : '')} <kbd>V</kbd>
          </button>
        </>
      }
    >
      <Compare g={g} key={k} matched />
    </Modal>
  )
}
function rank(i, selected, target) {
  let r = R[i],
    opposite = selected.filter((j) => !!R[j].line !== !!r.line)
  if (!opposite.length) return 0
  let exact = r.c === target
  let gap = Math.min(...opposite.map((j) => Math.abs(r.d - R[j].d)))
  let party = opposite.some((j) => R[j].who && r.who === R[j].who)
  let ref = opposite.some((j) => (r.ref && R[j].refs?.includes(r.ref)) || (R[j].ref && r.refs?.includes(R[j].ref)))
  return (
    exact * 150 + party * 90 + ref * 130 + (Math.sign(r.c) === Math.sign(target) ? 45 : 0) - Math.min(100, gap)
  )
}
function Bin({ side, selection, toggle, eligible }) {
  const isBank = side === 'bank',
    list = isBank ? bank : books,
    Icon = isBank ? Landmark : BookOpen
  const { m } = useDesk(),
    [q, setQ] = useState(''),
    [position, setPos] = useState(0)
  let target = (isBank ? -1 : 1) * delta(selection),
    picked = selection[side],
    all = ids(selection)
  let choices = list.filter((i) => !picked.includes(i) && eligible(i) && lookup(i, q))
  let sorted = choices.map((i) => [i, rank(i, all, target)]).sort((a, b) => b[1] - a[1])
  let chosen = Math.min(position, sorted.length - 1),
    entries = useRef()
  function navigate(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    let next = chosen
    if (e.key === 'ArrowDown') next = Math.min(sorted.length - 1, chosen + 1)
    else if (e.key === 'ArrowUp') next = Math.max(0, chosen - 1)
    else if (e.key === 'Enter' && sorted[chosen]) {
      toggle(sorted[chosen][0])
      next = 0
      setQ('')
    } else return
    e.preventDefault()
    setPos(next)
    entries.current.children[next]?.scrollIntoView({ block: 'nearest' })
  }
  const row = (i, on, highlight) => {
    let r = R[i]
    return (
      <button
        className={'pick ' + (on ? 'picked' : '') + (highlight ? ' highlighted' : '')}
        key={i}
        onClick={() => toggle(i)}
      >
        {on ? <X /> : <Plus />}
        <span className="grow">
          <strong>{r.text || r.who}</strong>
          <small>
            {i} · {day(r.date)}
            {r.entry && ' · ' + (r.reference || r.kind)} {r.note && ' · ' + r.note}
          </small>
        </span>
        <span>
          <Money c={r.c} />
          {!on &&
            (m.linked.has(i) ? (
              <small className="diff">Matched</small>
            ) : target === r.c ? (
              <small className="ok">Exact amount</small>
            ) : null)}
        </span>
      </button>
    )
  }
  return (
    <div className={'bin ' + side}>
      <header>
        <Icon />
        {isBank ? 'Bank' : 'Books'} <span className="bubble">{picked.length}</span>
        <span className="grow" />
        <Money c={sum(picked)} />
      </header>
      {picked.length > 0 && <div className="taken">{picked.map((i) => row(i, true, false))}</div>}
      <SearchBox
        q={q}
        set={(s) => {
          setQ(s)
          setPos(0)
          entries.current.scrollTop = 0
        }}
        data-side={side}
        data-focus={isBank ? true : undefined}
        onKeyDown={navigate}
        placeholder={'Search ' + choices.length + ' lines by amount, name, date or ID'}
      />
      <div className="picks" ref={entries}>
        {sorted.map(([i], idx) => row(i, false, idx === chosen))}
        {!sorted.length && <Empty>No available lines</Empty>}
      </div>
    </div>
  )
}
export function Editor({ g }) {
  const { m, act, done, back } = useDesk(),
    [selection, select] = useState({ bank: g?.bank || [], books: g?.books || [] }),
    [pool, setPool] = useState('Open lines'),
    [why, setWhy] = useState(''),
    [warn, setWarn] = useState(false)
  const original = g && m.byKey.has(key(g)) ? key(g) : null
  function eligible(i) {
    return pool === 'All lines' || !m.linked.has(i) || original === key(m.linked.get(i))
  }
  function toggle(i) {
    const side = R[i].line ? 'bank' : 'books',
      which = selection[side]
    select({ ...selection, [side]: which.includes(i) ? which.filter((x) => x !== i) : [...which, i] })
    setWarn(false)
  }
  const selected = ids(selection),
    touched = [
      ...new Set(
        selected
          .map((i) => m.linked.get(i))
          .filter(Boolean)
          .map(key)
          .filter((k) => k !== original),
      ),
    ]
  const diff = delta(selection),
    same = g && key(g) === key(selection) && !g.id
  const ready = selection.bank.length && selection.books.length && (same || !diff || why.trim())
  function save() {
    if (!ready) return
    if (touched.length && !warn) {
      setWarn(true)
      return
    }
    let group = {
      ...selection,
      manual: true,
      kind: same ? g.kind : 'Manual',
      difference_cents: diff,
      why: why.trim() || (same ? g.why : 'Manually paired. The selected totals agree.'),
    }
    let remove = original ? [original, ...touched] : touched
    act({ label: 'Matched ' + selected.length + ' lines', add: group, remove, uncheck: remove, release: selected })
    done()
  }
  useEffect(() => {
    function shortcut(e) {
      if (!e.target.closest('dialog')?.classList.contains('editor')) return
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault()
        save()
      }
      if (e.altKey && ['b', 'l'].includes(e.key)) {
        e.preventDefault()
        document.querySelector(e.key === 'b' ? '[data-side=bank]' : '[data-side=books]').focus()
      }
    }
    document.addEventListener('keydown', shortcut)
    return () => document.removeEventListener('keydown', shortcut)
  })
  return (
    <Modal
      heading="Match by hand"
      cls="editor"
      foot={
        <>
          <button
            onClick={() => {
              select({ bank: [], books: [] })
              setWarn(false)
            }}
          >
            Clear selection
          </button>
          <button className="text-btn" onClick={back}>
            Cancel
          </button>
          <span className="grow" />
          <strong>Difference</strong>
          <span className={diff ? 'diff' : 'ok'}>
            <Money c={diff} plus />
          </span>
          <button disabled={!ready} className="primary" onClick={save}>
            <Check />
            {warn ? 'Replace & match' : 'Confirm match'}
          </button>
        </>
      }
    >
      <div className="editor-top">
        <Select choices={['Open lines', 'All lines']} value={pool} onChange={setPool} />
        <small>Use ↑ ↓ and Enter in either search. Alt B for bank, Alt L for books. Ctrl Enter to confirm.</small>
      </div>
      <div className="bins">
        {['bank', 'books'].map((s) => (
          <Bin key={s} side={s} selection={selection} toggle={toggle} eligible={eligible} />
        ))}
      </div>
      <input
        className="field"
        aria-label="Reason"
        placeholder={
          same ? g.why : diff ? 'Explain this difference to confirm the match' : 'Reason for this match (optional)'
        }
        value={why}
        onChange={(e) => setWhy(e.target.value)}
      />
      {touched.length > 0 && (
        <div className="warning">
          <AlertTriangle />
          This replaces {touched.length} other match{touched.length === 1 ? '' : 'es'} ({touched.join(', ')}).
          Remaining lines will reopen.
        </div>
      )}
    </Modal>
  )
}
export function Note({ k, g }) {
  const { back, m, act } = useDesk(),
    [s, set] = useState(m.notes[k] || '')
  function submit() {
    act({
      label: 'Updated note · ' + (g ? first(g).id : 'Owner alert'),
      notes: { ...Object.fromEntries((m.origins[k] || []).map((old) => [old, ''])), [k]: s.trim() },
    })
    back()
  }
  return (
    <Modal
      heading={g ? 'Note · ' + first(g).id : 'Owner follow-up'}
      cls="narrow"
      foot={
        <>
          <button onClick={back}>Cancel</button>
          <span className="grow" />
          <button className="primary" onClick={submit}>
            Save note
          </button>
        </>
      }
    >
      <textarea
        className="field"
        data-focus
        rows="5"
        placeholder="What should the accountant know?"
        value={s}
        onChange={(e) => set(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit()
        }}
      />
      <small>Included in the accountant’s report. Ctrl + Enter saves.</small>
    </Modal>
  )
}
export function Batch({ bulk }) {
  const { act, done, back } = useDesk(),
    [list, choose] = useState(bulk.map((g) => g.id))
  return (
    <Modal
      heading={bulk[0].kind}
      foot={
        <>
          <button onClick={back}>Cancel</button>
          <span className="grow" />
          <Money c={sum(list)} />
          <button
            className="primary"
            disabled={!list.length}
            onClick={() => {
              act({ label: 'Kept ' + list.length + ' unpaired', hold: list })
              done()
            }}
          >
            Keep {list.length} unpaired
          </button>
        </>
      }
    >
      <p>Mark selected lines as reviewed. They stay unpaired in the balance and report.</p>
      {bulk.map((g) => (
        <div key={g.id} className="batch-row">
          <input
            type="checkbox"
            checked={list.includes(g.id)}
            onChange={() => choose(list.includes(g.id) ? list.filter((i) => i !== g.id) : [...list, g.id])}
          />
          <div>
            <Source id={g.id} />
            <small>{g.why}</small>
          </div>
        </div>
      ))}
    </Modal>
  )
}
export function HistoryPanel() {
  const { db, travel, browse } = useDesk()
  return (
    <Modal
      heading="Activity history"
      cls="narrow"
      foot={
        <>
          <button disabled={!db.pos} onClick={() => travel(-1)}>
            <Undo2 />
            Undo
          </button>
          <button disabled={db.pos === db.events.length} onClick={() => travel(1)}>
            <Redo2 />
            Redo
          </button>
        </>
      }
    >
      {db.events
        .map((event, i) => {
          let affected = [
            ...(event.add ? ids(event.add) : []),
            ...['check', 'uncheck', 'remove', 'hold', 'release', 'dismiss'].flatMap((k) => event[k] || []),
            ...Object.keys(event.notes || {}),
          ]
          let list = [...new Set(affected.flatMap((s) => s.split('-')).filter((id) => R[id]))]
          let detail =
            event.add?.why ||
            Object.values(event.notes || {})
              .filter(Boolean)
              .join(' ')
          return (
            <button
              key={i}
              className={'event ' + (db.pos <= i ? 'faded' : '')}
              onClick={() => browse(event.label, list.length ? list : DATA.owners.flatMap(ids), detail)}
            >
              <History />
              <span className="grow">
                {event.label}
                <small>
                  {new Date(event.time).toLocaleString()} {db.pos <= i ? ' · Undone' : ''}
                </small>
              </span>
              <ChevronRight />
            </button>
          )
        })
        .reverse()}
      <div className="event">
        <CheckCircle />
        Year loaded · automatic matches applied
      </div>
    </Modal>
  )
}
export function Help() {
  return (
    <Modal heading="Keyboard shortcuts" cls="narrow">
      <dl>
        {Object.entries({
          'Review, Matched, Balance, Report, Owner': '1 – 5',
          'Search all lines': '/',
          'Match by hand': 'M',
          'Next / previous suggestion': 'J / K or ↓ ↑',
          'Confirm selected review': 'Enter',
          'Edit selected match': 'E',
          'Add a note': 'N',
          'Add line in manual search': '↑ ↓ Enter',
          'Navigate an open match': '← →',
          'Check & next in open match': 'V',
          'Focus bank or books in editor': 'Alt B / Alt L',
          'Confirm manual match': 'Ctrl Enter',
          'Activity history': 'H',
          'Undo / redo': 'Ctrl Z / Ctrl Shift Z',
          'Close dialog': 'Esc',
          'This reference': '?',
        }).map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>
              <kbd>{v}</kbd>
            </dd>
          </div>
        ))}
      </dl>
    </Modal>
  )
}
