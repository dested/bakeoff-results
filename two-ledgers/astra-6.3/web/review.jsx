import React, { useState, useEffect, useRef } from 'react'
import {
  Landmark,
  BookOpen,
  ArrowUpDown,
  ChevronDown,
  ChevronUp,
  PencilLine,
  ArrowRight,
  Split,
  Copy,
  FileQuestion,
  ListFilter,
  StickyNote,
  Unlink2,
  Link2,
  Globe2,
  CalendarDays,
  Layers,
  X,
  CornerDownLeft,
  Lightbulb,
  Flag,
  Search,
  CircleCheck,
  ArrowUpRight,
  Receipt,
  ListChecks,
  Clock3,
  CheckCheck,
} from 'lucide-react'
import {
  key,
  ids,
  sum,
  delta,
  amount,
  money,
  day,
  cap,
  R,
  DATA,
  first,
  title,
  types,
  lookup,
  ownerIDs,
} from './model'
import { useDesk, IconBtn, Select, Tag, Empty, Money, SearchBox, Source } from './ui'
const designs = {
  'Wire fee': [Globe2, 'blue'],
  'Amount typo': [PencilLine, 'sand'],
  Installments: [Split, 'green'],
  Deposit: [Layers, 'violet'],
  'Date gap': [CalendarDays, 'red'],
  'Duplicate entry': [Copy, 'red'],
  'Extra payment': [Copy, 'red'],
  'Missing receipt': [FileQuestion, 'sand'],
  'Account charges': [Landmark, 'blue'],
  'Year end': [Clock3, 'violet'],
  'Direct debits': [Receipt, 'violet'],
}
function QueueRow({ g, active, choose }) {
  const [Icon, tone] = designs[g.kind] || [g.bank.length ? Landmark : BookOpen, g.bank.length ? 'blue' : 'green'],
    ref = useRef()
  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: 'nearest' })
  }, [active])
  return (
    <button ref={ref} data-row={key(g)} className={'queue-row ' + (active ? 'chosen' : '')} onClick={choose}>
      <span className={'symbol ' + tone}>
        <Icon />
      </span>
      <span className="grow clip">
        <strong>{title(g)}</strong>
        <small>
          {day(first(g).date)}
          <span>·</span>
          {g.kind === 'Deposit' ? g.books.length + ' checks' : types[g.kind] || g.kind}
        </small>
      </span>
      <span className="row-money">
        <Money c={amount(g)} />
        {g.id && <small>{g.bank.length ? 'Bank only' : 'Books only'}</small>}
      </span>
    </button>
  )
}
export function Doc({ list, side }) {
  const isBank = side === 'bank',
    Icon = isBank ? Landmark : BookOpen
  const { inspect } = useDesk()
  return (
    <section className={'doc ' + side}>
      <header>
        <Icon />
        {isBank ? 'Bank statement' : 'Bindery books'} <span className="bubble">{list.length}</span>
      </header>
      <div className="doc-inner">
        {list.map((i) => {
          let r = R[i]
          return (
            <button
              key={i}
              className={'entry ' + (list.length === 1 ? 'sole' : '')}
              onClick={() => inspect(i)}
              title={'Inspect ' + i}
            >
              <div className="entry-meta">
                {day(r.date)}, {DATA.year}
                <span className="grow" />
                <span className="mono">{i}</span>
                <ArrowUpRight />
              </div>
              <div className="entry-main">
                <span className="grow">{r.text || r.who}</span>
                <Money c={r.c} />
              </div>
              {!isBank && (
                <small>
                  {r.reference || cap(r.kind)} · {cap(r.entered_by)}
                  {r.note && ' · ' + r.note}
                </small>
              )}
            </button>
          )
        })}
        {!list.length && <p className="absent">No corresponding {isBank ? 'bank line' : 'entry'} found</p>}
      </div>
      {list.length > 1 && (
        <div className="doc-sub">
          Total <Money c={sum(list)} />
        </div>
      )}
    </section>
  )
}
function Reason({ g, matched }) {
  let certain = matched || !g.review
  let confidence = matched
    ? g.manual
      ? 'Confirmed'
      : 'Auto-matched'
    : g.id
      ? g.bank.length
        ? 'Bank only'
        : 'Books only'
      : certain
        ? 'Strong match'
        : g.kind === 'Date gap'
          ? 'Uncertain'
          : g.kind === 'Installments' || (g.kind === 'Amount typo' && !first(g).refs.length)
            ? 'Possible match'
            : 'Likely match'
  let text = g.why
  if (!matched && g.kind === 'Deposit')
    text += ' None are marked as checks. Compare these invoices with the deposit slip.'
  if (!matched && g.kind === 'Installments') text += ' No invoice number appears at the bank.'
  return (
    <div className="reason">
      <div className="why-heading">
        <Lightbulb />
        {g.id ? 'What to check' : matched ? 'Match reason' : 'Why these match'}
        <Tag tone={certain && !g.id ? 'green' : 'sand'}>{confidence}</Tag>
      </div>
      <p>{text}</p>
    </div>
  )
}
export function Compare({ g, matched = false }) {
  const { m, note, show, browse } = useDesk()
  return (
    <div className="compare">
      <div className="papers">
        <Doc list={g.bank} side="bank" />
        <span className="connector">{g.id ? <Unlink2 /> : <Link2 />}</span>
        <Doc list={g.books} side="books" />
      </div>
      <div className={'variance ' + (delta(g) ? '' : 'zero')}>
        <span>Difference</span>
        <small>Bank − books</small>
        <span className="grow" />
        <span className="equation">
          {money(sum(g.bank))} − {sum(g.books) < 0 ? '(' + money(sum(g.books)) + ')' : money(sum(g.books))} =
        </span>
        <Money c={delta(g)} plus />
        {delta(g) === 0 && <CircleCheck />}
      </div>
      <Reason g={g} matched={matched} />
      {g.comparisons?.length > 0 && (
        <button
          className="link similar"
          onClick={() =>
            browse(
              'Similar international receipts',
              g.comparisons,
              'Each bank receipt is ' +
                money(delta(g)) +
                ' below its invoice. These original amounts suggest a fee, subject to verification.',
            )
          }
        >
          Compare similar receipts <ArrowUpRight />
        </button>
      )}
      {g.links?.length > 0 && (
        <div className="related">
          <h4>Related lines</h4>
          {g.links.map((i) => (
            <Source key={i} id={i} />
          ))}
        </div>
      )}
      {ids(g).some((i) => ownerIDs.has(i)) && (
        <button className="danger full" onClick={() => show('owner')}>
          <Flag />
          Requires owner review
          <ArrowRight />
        </button>
      )}
      {m.notes[key(g)] && (
        <button className="note-text" onClick={() => note(g)}>
          <StickyNote />
          {m.notes[key(g)]}
        </button>
      )}
    </div>
  )
}
export function Review({ queue, setQueue }) {
  const { m, edit, note, act, modal, notify, show } = useDesk()
  const { tab, filter, q, sort, selected } = queue,
    [find, findSet] = useState(false)
  const change = (p) => setQueue((x) => ({ ...x, ...p }))
  const tabs = [
    ['Suggestions', m.suggestions],
    ['Unpaired', m.unpaired],
    ['Reviewed', m.kept],
  ]
  const raw = tabs[tab][1],
    kinds = [...new Set(raw.map((g) => g.kind))]
  let groups = raw.filter(
    (g) =>
      (filter === 'All types' || filter === g.kind) &&
      (!q || ids(g).some((i) => lookup(i, q)) || g.kind.toLowerCase().includes(q.toLowerCase())),
  )
  groups.sort((a, b) =>
    sort === 'Largest first'
      ? Math.abs(amount(b)) - Math.abs(amount(a))
      : sort === 'Biggest gap'
        ? Math.abs(delta(b)) - Math.abs(delta(a))
        : (sort === 'Oldest first' ? 1 : -1) * (first(a).d - first(b).d),
  )
  useEffect(() => {
    if (filter !== 'All types' && !kinds.includes(filter)) change({ filter: 'All types' })
  }, [filter, raw])
  const ix = Math.max(
      0,
      groups.findIndex((g) => key(g) === selected),
    ),
    g = groups[ix]
  const move = (n, wrap = false) => {
    if (groups.length)
      change({
        selected: key(
          groups[
            wrap ? (ix + n + groups.length) % groups.length : Math.min(groups.length - 1, Math.max(0, ix + n))
          ],
        ),
      })
  }
  function submit() {
    if (!g) return
    let k = key(g)
    if (ix === groups.length - 1) move(-1)
    else move(1)
    if (groups.length === 1) change({ filter: 'All types', q: '', selected: '' })
    if (g.id)
      act(tab === 2 ? { label: 'Reopened ' + k, release: [k] } : { label: 'Kept ' + k + ' unpaired', hold: [k] })
    else act({ label: 'Matched ' + title(g), add: { ...g, manual: true } })
  }
  function reject() {
    move(1, true)
    act({ label: 'Separated ' + title(g), dismiss: [key(g)] })
    if (groups.length === 1) change({ filter: 'All types' })
  }
  useEffect(() => {
    if (modal) return
    const handler = (e) => {
      if (e.metaKey || e.ctrlKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return
      if (['j', 'ArrowDown', 's'].includes(e.key)) {
        e.preventDefault()
        document.activeElement?.blur()
        move(1, true)
      }
      if (['k', 'ArrowUp'].includes(e.key)) {
        e.preventDefault()
        document.activeElement?.blur()
        move(-1, true)
      }
      if (!g) return
      if (e.key === 'e') {
        e.preventDefault()
        edit(g)
      }
      if (e.key === 'n') {
        e.preventDefault()
        note(g)
      }
      if (e.key === 'Enter' && !e.repeat && e.target.tagName !== 'BUTTON') {
        e.preventDefault()
        submit()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  })
  const bulk = groups.filter((x) => x.kind === g?.kind)
  return (
    <div className="workspace">
      <aside className="panel queue">
        <div className="tabs">
          {tabs.map(([name, items], i) => (
            <button
              key={name}
              className={tab === i ? 'active' : ''}
              onClick={() => change({ tab: i, selected: '', q: '', filter: 'All types' })}
            >
              {name}
              <span className="bubble">{items.length}</span>
            </button>
          ))}
        </div>
        <div className="tools">
          {find || q ? (
            <>
              <SearchBox q={q} set={(q) => change({ q })} placeholder="Search this queue" autoFocus />
              <IconBtn
                icon={X}
                title="Close search"
                onClick={() => {
                  findSet(false)
                  change({ q: '' })
                }}
              />
            </>
          ) : (
            <>
              <Select
                value={sort}
                choices={['Largest first', 'Biggest gap', 'Oldest first', 'Newest first']}
                icon={ArrowUpDown}
                onChange={(sort) => change({ sort })}
                aria="Sort queue"
              />
              <span className="grow" />
              <Select
                value={filter}
                choices={['All types', ...kinds]}
                icon={ListFilter}
                onChange={(filter) => change({ filter })}
                aria="Filter queue"
              />
              <IconBtn icon={Search} title="Search queue" onClick={() => findSet(true)} />
            </>
          )}
        </div>
        <div className="scroll-list" key={tab + sort + q + filter}>
          {groups.map((x) => (
            <QueueRow
              key={key(x)}
              g={x}
              active={x === g}
              choose={() => {
                change({ selected: key(x) })
                document.activeElement.blur()
              }}
            />
          ))}
          {!groups.length && (
            <Empty>
              {raw.length
                ? 'Nothing found'
                : tab === 2
                  ? 'Reviewed unpaired lines will appear here'
                  : 'Queue clear'}
              {raw.length > 0 && (
                <button onClick={() => change({ filter: 'All types', q: '' })}>Clear filters</button>
              )}
            </Empty>
          )}
        </div>
      </aside>
      {!g ? (
        <div className="panel empty">
          <CheckCheck />
          <h2>{raw.length ? 'No results' : 'All caught up'}</h2>
          <button onClick={() => edit()}>Match by hand</button>
        </div>
      ) : (
        <article className="panel detail">
          <header>
            <div className="detail-title">
              <h2>{g.id ? (tab === 2 ? 'Reviewed line' : 'Unpaired line') : 'Suggested match'}</h2>
              <Tag>{types[g.kind] || g.kind}</Tag>
            </div>
            <span className="grow" />
            <span className="paging">
              {ix + 1} of {groups.length}
            </span>
            <IconBtn title="Previous · K" icon={ChevronUp} onClick={() => move(-1, true)} />
            <IconBtn title="Next · J" icon={ChevronDown} onClick={() => move(1, true)} />
          </header>
          <div className="detail-body" key={key(g)}>
            <Compare g={g} />
            {tab === 1 && bulk.length > 1 && (
              <button className="link" onClick={() => show('batch', { bulk })}>
                <ListChecks />
                Review {bulk.length} similar lines together
              </button>
            )}
          </div>
          <footer>
            <button onClick={() => edit(g)} title="Edit match · E">
              <PencilLine />
              {g.id ? 'Find match' : 'Edit match'}
            </button>
            <button className="text-btn" onClick={() => note(g)} title="Add note · N">
              <StickyNote />
              {m.notes[key(g)] ? 'Edit note' : 'Add note'}
            </button>
            <span className="grow" />
            {!g.id && (
              <button className="text-btn" onClick={reject} title="Move both sides to Unpaired">
                Separate
              </button>
            )}
            <button className="text-btn" title="Next · S" onClick={() => move(1, true)}>
              Skip
            </button>
            <button className="primary" data-confirm onClick={submit}>
              {tab === 2 ? 'Reopen' : g.id ? 'Keep unpaired' : 'Confirm match'}{' '}
              <kbd>
                <CornerDownLeft />
              </kbd>
            </button>
          </footer>
        </article>
      )}
    </div>
  )
}
