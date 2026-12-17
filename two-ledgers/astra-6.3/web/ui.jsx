import React, { useContext, createContext, useRef, useEffect, useState } from 'react'
import {
  ChevronRight,
  ChevronDown,
  X,
  ArrowUpRight,
  BookOpen,
  Landmark,
  Search,
  AlertTriangle,
  Feather,
} from 'lucide-react'
import { key, ids, sum, amount, money, num, day, cap, R, ownerIDs, title, single, lookup } from './model'
export const Context = createContext()
export const useDesk = () => useContext(Context)
export function IconBtn({ icon: Icon, title, children, ...p }) {
  return (
    <button aria-label={title} title={title} className="icon-btn" {...p}>
      <Icon />
      {children}
    </button>
  )
}
export function Select({ value, choices, onChange, icon: Icon, aria = 'Select' }) {
  return (
    <label className="select">
      {Icon && <Icon />}
      {value}
      <ChevronDown />
      <select aria-label={aria} value={value} onChange={(e) => onChange(e.target.value)}>
        {choices.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
    </label>
  )
}
export function Tag({ tone = 'plain', icon: Icon, children }) {
  return (
    <span className={'tag ' + tone}>
      {Icon && <Icon />}
      {children}
    </span>
  )
}
export function Money({ c, plus = false }) {
  return <span className="money">{money(c, plus)}</span>
}
export function SearchBox({ q, set, placeholder = 'Search lines…', ...p }) {
  return (
    <div className="search">
      <Search />
      <input placeholder={placeholder} value={q} onChange={(e) => set(e.target.value)} {...p} />
      {q && <IconBtn icon={X} title="Clear" onClick={() => set('')} />}
    </div>
  )
}
export function Modal({ heading, children, cls = '', foot }) {
  const { back } = useDesk(),
    el = useRef()
  useEffect(() => {
    let dlg = el.current
    dlg.showModal()
    dlg.querySelector('[data-focus]')?.focus()
    return () => dlg.close()
  }, [])
  return (
    <dialog
      className={cls}
      ref={el}
      onCancel={(e) => {
        e.preventDefault()
        back()
      }}
      onClick={(e) => {
        if (e.target === el.current && e.clientY > 0) back()
      }}
    >
      <div className="dialog-inner">
        <div className="dlg-title">
          <h2>{heading}</h2>
          <IconBtn icon={X} title="Close · Esc" onClick={back} />
        </div>
        <div className="dlg-content">{children}</div>
        {foot && <footer>{foot}</footer>}
      </div>
    </dialog>
  )
}
export function Empty({ children }) {
  return (
    <div className="empty">
      <Feather />
      {children}
    </div>
  )
}
export function Source({ id, active = false, status = false }) {
  const { inspect, m } = useDesk(),
    r = R[id]
  return (
    <button className={'source ' + (active ? 'focused' : '')} onClick={() => inspect(id)}>
      <span className="mono">{id}</span>
      <span>{day(r.date)}</span>
      <span className="grow">
        {r.text || r.who}
        {r.entry && (
          <small>
            {r.reference || r.kind} · {cap(r.entered_by)} {r.note && '· ' + r.note}
          </small>
        )}
      </span>
      {status && (
        <small className="source-state">
          {m.linked.has(id)
            ? 'Matched'
            : m.suggested.has(id)
              ? 'Suggested'
              : m.held.has(id)
                ? 'Reviewed'
                : 'Unpaired'}
        </small>
      )}
      <Money c={r.c} />
      <ChevronRight />
    </button>
  )
}
export function Record({ id }) {
  const { m, edit, jump, show, back } = useDesk(),
    r = R[id],
    gg = m.linked.get(id),
    g = gg || m.suggested.get(id) || single(id)
  let pairs = r.line
    ? [
        ['Bank text', r.text],
        ['Balance after', money(Math.round(+r.balance * 100))],
      ]
    : [
        ['Name', r.who],
        ['Reference', r.reference],
        ['Kind', r.kind],
        ['Entered by', r.entered_by],
        ['Original note', r.note],
      ]
  return (
    <Modal
      heading={(r.line ? 'Bank line ' : 'Book entry ') + id}
      cls="narrow"
      foot={
        <>
          <button onClick={back}>Back</button>
          <span className="grow" />
          <button onClick={() => edit(g)}>Edit match</button>
          <button className="primary" onClick={() => jump(g)}>
            {gg ? 'View match' : 'Open in review'}
            <ArrowUpRight />
          </button>
        </>
      }
    >
      <dl>
        {[['Date', r.date], ['Amount', money(r.c)], ...pairs].map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v || '—'}</dd>
          </div>
        ))}
      </dl>
      <div className="box">
        <Tag tone={gg ? 'green' : 'sand'}>
          {gg ? 'Matched' : g.id ? (m.held.has(id) ? 'Reviewed · unpaired' : 'Unpaired') : 'Suggestion'}
        </Tag>
        <p>{g.why}</p>
        {m.notes[key(g)] && <p>Note · {m.notes[key(g)]}</p>}
      </div>
      {ownerIDs.has(id) && (
        <button className="danger full" onClick={() => show('owner')}>
          <AlertTriangle />
          Included in owner alert
        </button>
      )}
      {ids(g)
        .filter((i) => i !== id)
        .map((i) => (
          <Source key={i} id={i} />
        ))}
    </Modal>
  )
}
export function Explorer({ lines = Object.keys(R), heading = 'Search all lines', desc, value }) {
  const { m, inspect } = useDesk(),
    [position, setPosition] = useState(0),
    [q, set] = useState(''),
    [side, sideSet] = useState('All lines'),
    [status, statusSet] = useState('Any status')
  const filtered = lines.filter(
    (i) =>
      (side === 'All lines' || (side === 'Bank' ? R[i].line : R[i].entry)) &&
      (status === 'Any status' || (status === 'Matched') === m.linked.has(i)) &&
      lookup(i, q),
  )
  const cursor = Math.min(filtered.length - 1, position)
  function move(e) {
    if (e.key === 'Enter' && cursor >= 0) {
      e.preventDefault()
      inspect(filtered[cursor])
    }
    if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
      e.preventDefault()
      setPosition(Math.max(0, Math.min(filtered.length - 1, cursor + (e.key === 'ArrowUp' ? -1 : 1))))
      const parent = e.target.closest('.dlg-content')
      requestAnimationFrame(() => {
        let item = parent.querySelector('.focused')
        if (!item) return
        let top = parent.querySelector('.sticky').getBoundingClientRect().bottom
        let bounds = item.getBoundingClientRect()
        if (bounds.top < top) parent.scrollTop -= top - bounds.top
        else item.scrollIntoView({ block: 'nearest' })
      })
    }
  }
  return (
    <Modal heading={heading} cls="explorer">
      {desc && (
        <div className="explainer">
          {desc}
          {value != null && <Money c={value} />}
        </div>
      )}
      <div className="tools sticky">
        <SearchBox
          q={q}
          set={(q) => {
            set(q)
            setPosition(0)
          }}
          placeholder="Name, amount, date, ID or reference"
          onKeyDown={move}
          data-focus
        />
        <Select value={side} onChange={sideSet} choices={['All lines', 'Bank', 'Books']} />
        <Select value={status} onChange={statusSet} choices={['Any status', 'Matched', 'Unmatched']} />
      </div>
      <div className="line-stats">
        <b>{num(filtered.length)} lines</b>
        <span className="grow" />
        <Landmark /> Bank <Money c={sum(filtered.filter((i) => R[i].line))} />
        <BookOpen /> Books <Money c={sum(filtered.filter((i) => R[i].entry))} />
      </div>
      {filtered.map((i, index) => (
        <Source key={i} id={i} active={index === cursor} status />
      ))}
      {!filtered.length && <Empty>No lines found</Empty>}
    </Modal>
  )
}
