import React, { useState, useEffect } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Phone,
  Mail,
  MapPin,
  ShieldCheck,
  ShieldX,
  Pencil,
  Check,
  Clock3,
  ArrowDownLeft,
  MessageSquareText,
  History,
  Send,
  Plus,
  PenLine,
  UserRoundPlus,
  CalendarClock,
  Search,
  X,
  LockKeyhole,
} from 'lucide-react'
import {
  useApp,
  api,
  Avatar,
  Status,
  Product,
  Person,
  ClaimLabel,
  Empty,
  usd,
  cap,
  sort,
  today,
  days,
  date,
  stamp,
  lossName,
  isOpen,
  unassigned,
  overdue,
  due,
  flags,
  nameOf,
  Modal,
  SearchBox,
  Field,
  Alert,
  Actions,
  norm,
  match,
  fieldNames,
  describe,
  AdjusterSelect,
  MoneyInput,
  cents,
  statuses,
  balance,
} from './common'

const editAmount = (n) => (n == null ? '' : (n / 100).toFixed(2))
const canAssign = (app, c) => !c.closed && (app.sup || (app.intake && c.status === 'new' && !c.adjusterId))
const steps = (c) => {
  if (c.closed) return 'Closed on ' + date(c.closed)
  if (c.nextStep) return c.nextStep
  if (unassigned(c) || c.adjusterId === 'wfenner') return 'Assign an adjuster in ' + c.office
  if (c.waitingCents) return 'Review the payment waiting for a signature'
  if (!c.covered) return 'Review the coverage exception and contact the customer'
  if (c.status === 'new') return 'Contact the customer and confirm loss details'
  if (c.status === 'decided')
    return balance(c) === 0
      ? 'Confirm settlement and close the claim'
      : 'Review the outstanding balance for payment'
  if (c.estimateCents == null) return 'Obtain a repair estimate'
  return 'Review the estimate and record a decision'
}
function Fact({ k, children, em = false }) {
  return (
    <div className={'between fact' + (em ? ' em' : '')}>
      <span>{k}</span>
      <strong>{children}</strong>
    </div>
  )
}
function Contact({ c, p, a }) {
  const { show, codes, claims, open } = useApp()
  const others = claims.filter((x) => x.customerId === c.customerId && x.id !== c.id)
  const active = p.start <= c.lossDate && (!p.end || c.lossDate <= p.end)
  const includes = p.covers.split(' ').includes(c.loss)
  return (
    <>
      <section className="panel box">
        <div className="between">
          <h2>Policyholder</h2>
          <button className="link" onClick={() => show('customer', { a })}>
            {a.id}
            <ArrowUpRight />
          </button>
        </div>
        <div className="contact-name row gap12">
          <Avatar name={a.name} size={41} />
          <div className="stack gap4">
            <strong>{a.name}</strong>
            <small>Customer since {a.since.slice(0, 4)}</small>
          </div>
        </div>
        <div className="contacts stack gap12">
          <a href={'tel:' + a.phone}>
            <Phone />
            {a.phone}
          </a>
          {a.email ? (
            <a href={'mailto:' + a.email}>
              <Mail />
              {a.email}
            </a>
          ) : (
            <span>
              <Mail />
              No email on file
            </span>
          )}
          <span>
            <MapPin />
            {a.address}, {a.town}
          </span>
        </div>
      </section>
      <section className="panel box">
        <div className="between">
          <h2>Policy &amp; coverage</h2>
        </div>
        <div className="row gap12 contract">
          <Product code={p.product} />
          <div className="stack gap4">
            <strong>
              {p.id} · {cap(p.product)}
            </strong>
            <small>{p.insured}</small>
          </div>
        </div>
        <div className="facts">
          <Fact k="Effective">{date(p.start)}</Fact>
          <Fact k="Expires">{p.end ? date(p.end) : 'Ongoing'}</Fact>
          {p.end && <Fact k="Reason">{p.endedBecause}</Fact>}
          <Fact k="Policy limit">{usd(p.limitCents)}</Fact>
          <Fact k="Deductible">{usd(p.deductibleCents)}</Fact>
        </div>
        <div className={'cover ' + (!c.covered ? 'failed' : '')}>
          <div className="row gap8">
            {c.covered ? <ShieldCheck /> : <ShieldX />}
            {c.covered ? 'Covered' : 'Not covered'}
          </div>
          <span>
            {active ? <Check /> : <X />}
            {active
              ? 'Policy active on loss date'
              : c.lossDate < p.start
                ? 'Loss before policy start'
                : 'Loss after policy end'}
          </span>
          <span>
            {includes ? <Check /> : <X />}
            {lossName[c.loss]} {includes ? 'included' : 'excluded'}
          </span>
        </div>
        <details>
          <summary>All covered losses</summary>
          {p.covers.split(' ').map((k) => (
            <div className="smallline" key={k}>
              {codes.losses[k]}
            </div>
          ))}
        </details>
      </section>
      {others.length > 0 && (
        <section className="panel box">
          <h3>Related claims</h3>
          {others.map((x) => (
            <button key={x.id} className="other between" onClick={() => open(x.id, [c, ...others])}>
              <span className="link">{x.id}</span>
              {lossName[x.loss]}
              <Status s={x.status} />
            </button>
          ))}
        </section>
      )}
    </>
  )
}

function Notes({ data, c }) {
  const { staff, intake, editor, update, reload, notify } = useApp()
  const [tab, set] = useState('notes'),
    [note, write] = useState(''),
    [busy, work] = useState(false),
    [err, error] = useState(''),
    [search, query] = useState('')
  const notes = data.notes.filter((r) => !search || match(staff[r.userId]?.name + r.note, search))
  const history = [...data.history].reverse().concat(data.archive)
  async function send(e) {
    e.preventDefault()
    if (!note.trim() || busy) return
    work(true)
    try {
      await api('claims/' + c.id + '/notes', 'POST', { note, version: c.version })
      write('')
      error('')
      query('')
      notify('Note added')
      await reload()
    } catch (e) {
      error(e.message)
    } finally {
      work(false)
    }
  }
  return (
    <section className="panel notes">
      <div className="tabs">
        <button className={tab === 'notes' ? 'active' : ''} onClick={() => set('notes')} data-act="notes">
          <MessageSquareText />
          Notes <b>{data.notes.length}</b>
        </button>
        <button
          className={tab === 'history' ? 'active' : ''}
          onClick={() => set('history')}
          data-act="history"
        >
          <History />
          History <b>{history.length}</b>
        </button>
      </div>
      {tab === 'notes' ? (
        <>
          {(editor || (intake && c.status === 'new')) && (
            <form className="write" onSubmit={send}>
              <div className="entry">
                <textarea
                  placeholder="Add a note…"
                  value={note}
                  onChange={(e) => write(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) send(e)
                  }}
                  rows={note ? 3 : 1}
                  maxLength="10000"
                />
                <button
                  className="btn small primary"
                  disabled={busy || !note.trim()}
                  type="submit"
                  data-act="post"
                >
                  <Send />
                  Add note
                </button>
              </div>
              {err && (
                <Alert>
                  {err}{' '}
                  <button
                    className="link"
                    type="button"
                    onClick={async () => {
                      await reload()
                      error('')
                    }}
                  >
                    Refresh file
                  </button>
                </Alert>
              )}
            </form>
          )}
          {data.notes.length > 4 && (
            <div className="findnote">
              <SearchBox value={search} set={query} placeholder="Find in notes" />
            </div>
          )}
          {!notes.length && <Empty>{search ? 'No matching notes.' : 'No notes yet.'}</Empty>}
          {notes.map((n) => (
            <div className="note" key={n.id}>
              <Avatar name={staff[n.userId]?.name} />
              <div className="grow">
                <div className="between">
                  <strong>{staff[n.userId]?.name}</strong>
                  <small>{stamp(n.at)}</small>
                </div>
                <p>{n.note}</p>
              </div>
            </div>
          ))}
        </>
      ) : (
        <>
          <div className="historycap row gap8">
            <LockKeyhole />
            Read-only history · Version {c.version}
          </div>
          {history.map((h, i) => (
            <div key={i} className="note">
              <Avatar name={staff[h.userId]?.name} />
              <div className="grow">
                <div className="between">
                  <strong>{nameOf(staff, h.userId)}</strong>
                  <small>{stamp(h.at)}</small>
                </div>
                <p>
                  <strong>{fieldNames[h.field]}</strong>
                </p>
                <div className="diff">
                  {h.from != null && (
                    <>
                      <span>{describe(h.field, h.from, staff)}</span> <ArrowRight />{' '}
                    </>
                  )}
                  {describe(h.field, h.to, staff)}
                </div>
              </div>
            </div>
          ))}
          {c.id <= '26-0623' && (
            <div className="note">
              <History />
              <div className="grow">
                <strong>Imported from the claims register</strong>
                <p>
                  December 1, 2026 · Original notes{intake ? '' : ' and payment ledger'} preserved as
                  received.
                </p>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  )
}
function Money({ data, c }) {
  const { editor, show, staff, user, sup } = useApp()
  const waiting = data.payments.filter((p) => p.status === 'waiting')
  const edit = editor && !c.closed
  const canPay = edit && c.covered && c.limitCents > c.paidCents + c.waitingCents
  return (
    <>
      {waiting.map((p) => (
        <section key={p.id} className="box panel approval">
          <div className="row gap8">
            <PenLine />
            <strong>Awaiting approval</strong>
            <span className="grow" />
            <small>{days(p.date)}d waiting</small>
          </div>
          <h2>{usd(p.amountCents, true)}</h2>
          <strong>{p.payee}</strong>
          <p>
            Requested by {nameOf(staff, p.enteredBy)} · {usd(staff[p.enteredBy]?.pays_up_to_usd * 100)}{' '}
            authority
          </p>
          {editor && (sup || p.enteredBy === user.login) && (
            <div className="row gap10">
              {sup && p.enteredBy !== user.login && (
                <button
                  className="btn primary grow"
                  data-act="approve"
                  onClick={() => show('approve', { c, p })}
                >
                  <Check />
                  Review payment
                </button>
              )}
              <button className="btn" onClick={() => show('void', { c, p })}>
                Void
              </button>
            </div>
          )}
        </section>
      ))}
      <section className="box panel finances">
        <div className="between">
          <h2>Financials</h2>
          {edit && (
            <button className="link" data-act="financial" onClick={() => show('financial', { c })}>
              <Pencil />
              Edit
            </button>
          )}
        </div>
        <div className="sumcards">
          <div>
            <small>Reserve</small>
            <strong>{usd(c.reserveCents, true)}</strong>
          </div>
          <div>
            <small>Net paid</small>
            <strong>{usd(c.paidCents, true)}</strong>
          </div>
        </div>
        <div className="facts">
          <Fact k="Damage estimate">{usd(c.estimateCents, true)}</Fact>
          <Fact k="Deductible (once)">−{usd(c.deductibleCents, true)}</Fact>
          <Fact k="Issued">
            {c.issuedCents > 0 ? '−' : ''}
            {usd(c.issuedCents, true)}
          </Fact>
          {!!c.waitingCents && <Fact k="Waiting">−{usd(c.waitingCents, true)}</Fact>}
          {c.issuedCents !== c.paidCents && (
            <Fact k="Recovered">{usd(c.issuedCents - c.paidCents, true)}</Fact>
          )}
          <Fact k="Estimated balance" em>
            {c.covered ? usd(balance(c), true) : 'Not covered'}
          </Fact>
        </div>
        <div className="capacity">
          <div className="bar">
            <i
              style={{
                width:
                  Math.max(0, Math.min(100, (100 * (c.paidCents + c.waitingCents)) / c.limitCents)) + '%',
              }}
            />
          </div>
          <small>
            {usd(Math.max(0, c.limitCents - c.paidCents - c.waitingCents))} of {usd(c.limitCents)} limit
            available
          </small>
        </div>
        {canPay && (
          <button className="btn full" onClick={() => show('payment', { c, data })} data-act="pay">
            <Plus />
            New payment
          </button>
        )}
        {editor && c.paidCents > 0 && (
          <button className="link recover" onClick={() => show('recovery', { c, data })}>
            <ArrowDownLeft />
            Record recovery
          </button>
        )}
      </section>
      <section className="box panel ledger">
        <div className="between">
          <h2>Payments</h2>
          <span className="badge">{data.payments.length}</span>
        </div>
        {!data.payments.length && <p className="muted">No payments yet.</p>}
        {data.payments.map((p) => (
          <div key={p.id} className="payment">
            <div className="between">
              <strong>{p.payee}</strong>
              <strong className={p.amountCents < 0 ? 'tint' : ''}>{usd(p.amountCents, true)}</strong>
            </div>
            <div className="between">
              <small>
                {p.id} · {date(p.date)}
              </small>
              {p.amountCents < 0 ? <span className="badge green">Recovered</span> : <Status s={p.status} />}
            </div>
            <small>
              By {nameOf(staff, p.enteredBy)}
              {p.signedBy && ' · Signed by ' + nameOf(staff, p.signedBy)}
            </small>
          </div>
        ))}
      </section>
    </>
  )
}
export function Claim() {
  const app = useApp()
  const {
    id,
    back,
    page,
    rev,
    files,
    dir,
    customers,
    policies,
    editor,
    intake,
    show,
    order,
    open,
    modal,
    codes,
  } = app
  const [data, set] = useState(),
    [err, error] = useState('')
  const pos = order.indexOf(id)
  const step = (n) => {
    if (order[pos + n]) open(order[pos + n])
  }
  useEffect(() => {
    let valid = true
    api('claims/' + id + '/file')
      .then((data) => {
        if (valid) {
          error('')
          set(data)
        }
      })
      .catch((e) => {
        if (valid) error(e.message)
      })
    return () => {
      valid = false
    }
  }, [id, rev])
  useEffect(() => {
    const handler = (e) => {
      if (e.target.closest('input,textarea,select') || modal) return
      if (e.key === '[') step(-1)
      if (e.key === ']') step(1)
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  })
  if (err)
    return (
      <Alert>
        {err}{' '}
        <button className="link" onClick={back}>
          Go back
        </button>
      </Alert>
    )
  if (!data) return <Empty>Opening claim…</Empty>
  const c = data.claim,
    p = policies[c.policyId],
    a = customers[c.customerId],
    edit = editor && isOpen(c)
  if (!p || !a) return <Alert>This claim has moved out of your workspace.</Alert>
  return (
    <div className="file">
      <div className="between filenav">
        <button className="link" data-act="back" onClick={back}>
          <ArrowLeft />
          Back to {page === 'home' ? 'overview' : page}
        </button>
        {pos >= 0 && order.length > 1 && (
          <div className="row gap10">
            <small>
              {pos + 1} of {order.length}
            </small>
            <button className="icon" disabled={!pos} title="Previous claim [" onClick={() => step(-1)}>
              <ChevronLeft />
            </button>
            <button
              className="icon"
              title="Next claim ]"
              disabled={pos === order.length - 1}
              onClick={() => step(1)}
            >
              <ChevronRight />
            </button>
          </div>
        )}
      </div>
      <div className="pagehead between">
        <div className="row gap16">
          <Product code={c.product} size={55} />
          <div>
            <div className="row gap12 wrap">
              <h1>{c.name}</h1>
              <Status s={c.status} />
              {overdue(c) && (
                <span className="badge red">
                  <Clock3 />
                  {c.idle}d inactive
                </span>
              )}
            </div>
            <div className="row gap8 meta">
              Claim {c.id} <i />
              {cap(c.product)} <i />
              {lossName[c.loss]}
              <i />
              {c.office}
            </div>
          </div>
        </div>
        <div className="row gap10">
          {editor && (
            <button
              className={'btn ' + (c.closed ? '' : 'primary')}
              data-act="status"
              onClick={() => show('status', { c })}
            >
              {c.closed ? 'Reopen claim' : 'Change status'}
              <ChevronDown />
            </button>
          )}
          {intake && canAssign(app, c) && (
            <button className="btn primary" onClick={() => show('assign', { c })}>
              <UserRoundPlus />
              Assign adjuster
            </button>
          )}
        </div>
      </div>
      {!!flags(c).length && (
        <div className="warnings">
          <Alert>Review this record · {flags(c).join(' · ')}</Alert>
        </div>
      )}
      <div className={'casegrid ' + (intake ? 'two' : '')}>
        <div className="casecol">
          <Contact {...{ a, c, p }} />
        </div>
        <div className="casecol">
          <section className="panel box incident">
            <div className="between">
              <h2>Loss details</h2>
              {edit && (
                <button className="link" onClick={() => show('facts', { c })}>
                  <Pencil />
                  Edit facts
                </button>
              )}
            </div>
            <div className="factsline">
              <div>
                <small>Loss date</small>
                <strong>{date(c.lossDate)}</strong>
              </div>
              <div>
                <small>Reported</small>
                <strong>{date(c.reported)}</strong>
              </div>
              <div>
                <small>Claim age</small>
                <strong>{c.age} days</strong>
              </div>
            </div>
            <p>{c.story}</p>
            <div className="row gap8 muted">
              <MapPin />
              {c.place}
            </div>
            <div className="between assigned">
              <div className="row gap10">
                <small>Adjuster</small>
                <Person id={c.adjusterId} size={26} />
              </div>
              {canAssign(app, c) && (
                <button className="link" data-act="assign" onClick={() => show('assign', { c })}>
                  {c.adjusterId ? 'Reassign' : 'Assign'}
                </button>
              )}
            </div>
          </section>
          <section className="panel nextstep">
            <div className="between">
              <div className="row gap8">
                <CalendarClock />
                <strong>{c.closed ? 'Resolved' : 'Next step'}</strong>
                {c.due && (
                  <span className={'badge ' + (due(c) ? 'red' : 'green')}>Due {date(c.due, false)}</span>
                )}
              </div>
              {edit && (
                <button className="link" data-act="follow" onClick={() => show('step', { c })}>
                  {c.due || c.nextStep ? 'Edit' : 'Set follow-up'}
                </button>
              )}
            </div>
            <p>{steps(c)}</p>
          </section>
          <Notes {...{ data, c }} />
        </div>
        {!intake && (
          <div className="casecol">
            <Money {...{ data, c }} />
          </div>
        )}
      </div>
    </div>
  )
}

function IntakeForm({ initial, send, footer }) {
  const { dir, customers, claims, codes } = useApp()
  const [p, choose] = useState(initial),
    [q, search] = useState(''),
    [lossDate, setDate] = useState(today),
    [loss, setLoss] = useState(''),
    [adjuster, setOwner] = useState('')
  const a = p && customers[p.customerId]
  const found = dir.customers
    .filter((a) => a.query.includes(norm(q)))
    .flatMap((a) => a.policies.map((p) => ({ a, p })))
    .sort((r, s) => Number(match(s.p.id, q)) - Number(match(r.p.id, q)))
    .slice(0, 40)
  const covered =
    loss &&
    lossDate &&
    p &&
    p.start <= lossDate &&
    (!p.end || lossDate <= p.end) &&
    p.covers.split(' ').includes(loss)
  const similar = p && claims.filter((c) => c.policyId === p.id && c.lossDate === lossDate)
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault()
        if (!p) {
          choose(found[0]?.p)
          return
        }
        const fd = new FormData(e.currentTarget)
        send(
          'claims',
          'POST',
          {
            policyId: p.id,
            loss,
            lossDate,
            reported: fd.get('reported'),
            place: fd.get('place'),
            story: fd.get('story'),
            adjusterId: adjuster || null,
          },
          'Claim created',
        )
      }}
    >
      {!p ? (
        <>
          <Field label="Find a customer or policy">
            <SearchBox
              value={q}
              set={search}
              placeholder="Search a name, phone, address or last four policy digits"
            />
          </Field>
          <div className="results policyresults">
            {!found.length && <Empty />}
            {found.map(({ a, p }) => (
              <button key={p.id} className="row gap12" type="button" onClick={() => choose(p)}>
                <Product code={p.product} />
                <div className="grow stack gap4">
                  <strong>
                    {a.name} · {a.town}
                  </strong>
                  <small>
                    {p.id} · {p.insured}
                  </small>
                </div>
                {p.end && <span className="badge amber">Ended {date(p.end)}</span>}
                <ChevronRight />
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="between policybox">
            <div className="row gap10">
              <Product code={p.product} />
              <div className="stack gap4">
                <strong>
                  {a.name} · {p.id}
                </strong>
                <small>
                  {p.insured} · {p.office}
                </small>
              </div>
            </div>
            <button
              className="link"
              type="button"
              onClick={() => {
                choose(null)
                setOwner('')
              }}
            >
              Change
            </button>
          </div>
          <div className="row gap12">
            <Field label="Date of loss">
              <input
                required
                type="date"
                value={lossDate}
                max={today}
                onChange={(e) => setDate(e.target.value)}
              />
            </Field>
            <Field label="Reported">
              <input type="date" required name="reported" defaultValue={today} max={today} min={lossDate} />
            </Field>
          </div>
          <Field label="Loss type">
            <select required value={loss} onChange={(e) => setLoss(e.target.value)}>
              <option value="">Choose a type of loss</option>
              {Object.entries(codes.losses).map(([k, v]) => (
                <option value={k} key={k}>
                  {v}
                </option>
              ))}
            </select>
          </Field>
          {loss && (
            <Alert tone={covered ? 'green' : 'orange'}>
              {covered
                ? 'Covered on date of loss · ' + usd(p.deductibleCents) + ' deductible'
                : 'Not covered on this policy for that date and loss type. The report can still be recorded.'}
            </Alert>
          )}
          {!!similar.length && (
            <Alert>
              Check for a duplicate. Already reported on this policy for that day ·{' '}
              {similar.map((c) => c.id).join(', ')}
            </Alert>
          )}
          <Field label="Location">
            <input
              name="place"
              required
              defaultValue={p.product === 'HOME' ? a.address + ', ' + a.town : ''}
              placeholder="Street, town or landmark"
            />
          </Field>
          <Field label="What happened">
            <textarea
              required
              name="story"
              maxLength={5000}
              placeholder="Record the caller’s account of the loss."
            />
          </Field>
          <Field label="Hand off to">
            <AdjusterSelect office={p.office} value={adjuster} set={setOwner} />
          </Field>
          {footer('Create claim')}
        </>
      )}
    </form>
  )
}

function PaymentForm({ c, data, recovery, send, footer }) {
  const { user } = useApp()
  const earlier = data.payments.find((p) => p.amountCents > 0 && p.status === 'paid')
  const [payee, setPayee] = useState(recovery ? '' : earlier?.payee || c.name)
  const [mode, setMode] = useState('net'),
    [value, setValue] = useState('')
  const [key] = useState(() => crypto.randomUUID())
  const deductible = c.issuedCents || c.waitingCents || recovery ? 0 : c.deductibleCents
  const net = (cents(value) || 0) - (mode === 'gross' ? deductible : 0)
  const held = !recovery && net > user.pays_up_to_usd * 100
  const max = recovery ? c.paidCents : c.limitCents - c.paidCents - c.waitingCents
  const remaining = balance(c)
  const [review, check] = useState(false)
  const [close, setClose] = useState(false)
  const final = close && !recovery && !held && !c.waitingCents
  const action = recovery
    ? 'Record recovery'
    : held
      ? 'Request approval'
      : final
        ? 'Pay & close claim'
        : 'Issue payment'
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault()
        if (!review) {
          check(true)
          return
        }
        send(
          'claims/' + c.id + (recovery ? '/recoveries' : '/payments'),
          'POST',
          {
            amountCents: net,
            payee,
            key,
            version: c.version,
            ...(mode === 'gross' ? { grossCents: cents(value) } : {}),
            ...(final ? { close: true } : {}),
          },
          recovery
            ? 'Recovery recorded'
            : held
              ? 'Sent for approval'
              : final
                ? 'Payment issued and claim closed'
                : 'Payment issued',
        )
      }}
    >
      <ClaimLabel c={c} />
      {c.possibleDuplicate && !recovery && (
        <Alert>
          Another claim has the same policy, loss date and loss type. Check for overlapping payments before
          issuing funds.
        </Alert>
      )}
      {review ? (
        <div className="stack gap16">
          <div className="policybox stack gap12">
            <Fact k={recovery ? 'Received from' : 'Payee'}>{payee}</Fact>
            <Fact k={recovery ? 'Recovery' : 'Payment'} em>
              {usd(net, true)}
            </Fact>
            <Fact k="Action">{action}</Fact>
          </div>
          <button className="link" type="button" onClick={() => check(false)}>
            Edit details
          </button>
        </div>
      ) : (
        <>
          <Field label={recovery ? 'Received from' : 'Payee'}>
            <input
              required
              autoComplete="off"
              maxLength={250}
              value={payee}
              onChange={(e) => setPayee(e.target.value)}
            />
          </Field>
          {!recovery && (
            <div className="seg">
              <button
                type="button"
                className={mode === 'net' ? 'active' : ''}
                onClick={() => {
                  setMode('net')
                  setValue('')
                }}
              >
                Net payment
              </button>
              <button
                type="button"
                className={mode === 'gross' ? 'active' : ''}
                onClick={() => {
                  setMode('gross')
                  setValue('')
                }}
              >
                Gross invoice
              </button>
            </div>
          )}
          <Field
            label={
              recovery
                ? 'Amount received'
                : mode === 'net'
                  ? 'Amount going out, after deductible'
                  : 'Invoice amount before deductible'
            }
          >
            <MoneyInput value={value} set={setValue} positive required data-act="pay-amount" />
          </Field>
          {!recovery && remaining > 0 && (
            <button
              type="button"
              className="link"
              data-act="balance"
              onClick={() => setValue(editAmount(remaining + (mode === 'gross' ? deductible : 0)))}
            >
              Use estimated balance · {usd(remaining, true)} net
            </button>
          )}
          {!recovery && (
            <div className="policybox stack gap10">
              <Fact k="Deductible">
                {deductible
                  ? usd(deductible) + (mode === 'gross' ? ' subtracted' : ' already excluded')
                  : 'Applied earlier'}
              </Fact>
              <Fact k="Available policy limit">{usd(max, true)}</Fact>
              <Fact k="My payment authority">{usd(user.pays_up_to_usd * 100, true)}</Fact>
              <Fact k="Amount to pay" em>
                {usd(Math.max(net, 0), true)}
              </Fact>
            </div>
          )}
          {value && net <= 0 && <Alert>The amount must exceed the applicable deductible.</Alert>}
          {net > max && (
            <Alert>
              Amount exceeds the available {recovery ? 'recovery balance' : 'policy limit'} of{' '}
              {usd(max, true)}.
            </Alert>
          )}
          {!recovery && !held && !c.waitingCents && (
            <label className="row gap10">
              <input
                data-act="close-after"
                type="checkbox"
                checked={close}
                onChange={(e) => setClose(e.target.checked)}
              />
              Close claim and release reserve after payment
            </label>
          )}
        </>
      )}
      {held && (
        <Alert>
          {user.role === 'SUPERVISOR'
            ? 'Above your authority. You cannot sign your own request.'
            : 'A supervisor must sign this payment before funds are issued.'}
        </Alert>
      )}
      {footer(review ? action : 'Review details', net <= 0 || net > max || !payee.trim())}
    </form>
  )
}

export function Editor() {
  const app = useApp()
  const { modal, closeModal, notify, reload, open, codes, user, staff } = app
  const { c, p, data, type } = modal
  const [err, error] = useState(''),
    [busy, work] = useState(false),
    [latest, conflict] = useState(null)
  const [owner, setOwner] = useState(''),
    [status, setStatus] = useState(
      c?.closed ? 'open' : c?.status === 'new' ? 'open' : c?.status === 'open' ? 'decided' : 'closed',
    )
  const [reserve, setReserve] = useState(editAmount(c?.reserveCents)),
    [estimate, setEstimate] = useState(editAmount(c?.estimateCents))
  const [step, setStep] = useState(c?.nextStep || ''),
    [dueDate, setDue] = useState(c?.due || '')
  const [loss, setLoss] = useState(c?.loss),
    [dateValue, setDate] = useState(c?.lossDate)
  const [close, setClose] = useState(false)
  const titles = {
    orphan: 'Unmatched payment',
    new: 'New claim',
    payment: 'New payment',
    recovery: 'Record recovery',
    approve: 'Review payment',
    void: 'Void waiting payment',
    financial: 'Edit financials',
    assign: c?.adjusterId ? 'Reassign claim' : 'Assign adjuster',
    facts: 'Edit loss details',
    step: 'Set follow-up',
    status: c?.closed ? 'Reopen claim' : 'Change status',
  }
  async function send(path, method, body, msg) {
    if (busy) return
    work(true)
    error('')
    try {
      const res = await api(path, method, body)
      await reload()
      closeModal()
      notify(msg)
      if (type === 'new') open(res.id, [res])
    } catch (e) {
      error(e.message)
      if (e.status === 409 && c) {
        try {
          conflict(await api('claims/' + c.id + '/file'))
        } catch {
          conflict({})
        }
      }
    } finally {
      work(false)
    }
  }
  const footer = (submit, disabled = false) =>
    latest ? (
      <>
        <Alert>{err}</Alert>
        {latest.claim && (
          <div className="stack gap8 conflict">
            <strong>Latest version · {latest.claim.version}</strong>
            {latest.history.slice(-4).map((h, i) => (
              <div key={i}>
                {nameOf(staff, h.userId)} · {fieldNames[h.field]} · {describe(h.field, h.to, staff)}
              </div>
            ))}
          </div>
        )}
        <button
          type="button"
          className="btn"
          onClick={() => {
            closeModal()
            reload()
          }}
        >
          Discard draft and refresh
        </button>
      </>
    ) : (
      <Actions submit={submit} error={err} busy={busy} disabled={disabled} />
    )
  let inner
  if (type === 'new') inner = <IntakeForm initial={p} {...{ send, footer }} />
  else if (type === 'orphan')
    inner = (
      <div className="form">
        <Alert>Claim {p.claimId} is missing from the export. This issued payment is in suspense.</Alert>
        <Fact k="Payment">{p.id}</Fact>
        <Fact k="Payee">{p.payee}</Fact>
        <Fact k="Amount">{usd(p.amountCents, true)}</Fact>
        <Fact k="Entered by">{nameOf(staff, p.enteredBy)}</Fact>
        <Fact k="Date">{date(p.date)}</Fact>
      </div>
    )
  else if (type === 'payment' || type === 'recovery')
    inner = <PaymentForm {...{ c, data, send, footer }} recovery={type === 'recovery'} />
  else if (type === 'approve' || type === 'void') {
    const sign = type === 'approve'
    inner = (
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault()
          send(
            'payments/' + p.id + '/' + type,
            'POST',
            { version: c.version, close: sign && close },
            sign ? (close ? 'Payment approved and claim closed' : 'Payment approved') : 'Payment voided',
          )
        }}
      >
        <ClaimLabel c={c} />
        <div className="policybox stack gap12">
          <Fact k="Requested by">{nameOf(staff, p.enteredBy)}</Fact>
          <Fact k="Authority">{usd(staff[p.enteredBy]?.pays_up_to_usd * 100)}</Fact>
          <Fact k="Payee">{p.payee}</Fact>
          <Fact k="Payment ID">{p.id}</Fact>
          <Fact k="Estimated damage">{usd(c.estimateCents, true)}</Fact>
          <Fact k="Deductible">{usd(c.deductibleCents, true)}</Fact>
          <Fact k="Net payment" em>
            {usd(p.amountCents, true)}
          </Fact>
        </div>
        {sign ? (
          <>
            <Alert tone="green">
              Covered on {date(c.lossDate)} · {usd(c.limitCents - c.paidCents - c.waitingCents)} of limit
              remaining after commitments
            </Alert>
            <p>
              Signing as <strong>{user.name}</strong> will issue this payment immediately.
            </p>
            {c.waitingCents === p.amountCents && (
              <label className="row gap10">
                <input
                  type="checkbox"
                  data-act="close-after"
                  checked={close}
                  onChange={(e) => setClose(e.target.checked)}
                />
                Close claim and release {usd(c.reserveCents)} reserve
              </label>
            )}
          </>
        ) : (
          <Alert>
            Voiding stops this request before money goes out. The record will remain in the ledger.
          </Alert>
        )}
        {footer(sign ? (close ? 'Approve & close claim' : 'Approve payment') : 'Void payment')}
      </form>
    )
  } else {
    const patch = (fields, msg) => send('claims/' + c.id, 'PATCH', { version: c.version, ...fields }, msg)
    const save = (e) => {
      e.preventDefault()
      const fd = new FormData(e.currentTarget)
      if (type === 'financial')
        patch({ reserveCents: cents(reserve), estimateCents: cents(estimate) }, 'Financials updated')
      if (type === 'assign') patch({ adjusterId: owner }, 'Assigned to ' + nameOf(staff, owner))
      if (type === 'step') patch({ nextStep: step, due: dueDate || null }, 'Follow-up updated')
      if (type === 'status') patch({ status }, 'Status changed to ' + status)
      if (type === 'facts')
        patch(
          { loss, lossDate: dateValue, place: fd.get('place'), story: fd.get('story') },
          'Loss details updated',
        )
    }
    const blocked = status === 'closed' && c.waitingCents > 0
    inner = (
      <form className="form" onSubmit={save}>
        <ClaimLabel c={c} />
        {type === 'assign' && (
          <>
            <Fact k="Current owner">{nameOf(staff, c.adjusterId)}</Fact>
            <Field label={'Adjuster · ' + c.office}>
              <AdjusterSelect value={owner} set={setOwner} office={c.office} required />
            </Field>
            {footer('Assign claim', !owner || owner === c.adjusterId)}
          </>
        )}
        {type === 'status' && (
          <>
            <Fact k="Current status">
              <Status s={c.status} />
            </Fact>
            <div className="statuschoices">
              {statuses.map((k) => (
                <button
                  key={k}
                  type="button"
                  data-act={'status-' + k}
                  className={'row gap12 ' + (k === status ? 'chosen' : '')}
                  onClick={() => setStatus(k)}
                  disabled={k === c.status}
                >
                  <Status s={k} />
                  <span className="grow">{codes.claim_status[k.toUpperCase()]}</span>
                  {k === status && <Check />}
                </button>
              ))}
            </div>
            {status === 'closed' && (
              <Alert>
                {blocked
                  ? 'Resolve the waiting payment before closing this claim.'
                  : 'Closing releases the ' + usd(c.reserveCents) + ' reserve and clears any follow-up.'}
              </Alert>
            )}
            {footer(
              status === 'closed' ? 'Close claim' : 'Change to ' + status,
              blocked || status === c.status,
            )}
          </>
        )}
        {type === 'step' && (
          <>
            <Field label="Next step">
              <textarea
                maxLength={300}
                placeholder="What needs to happen next?"
                value={step}
                onChange={(e) => setStep(e.target.value)}
              />
            </Field>
            <Field label="Due date" hint="Appears on the priority queue when due.">
              <input type="date" value={dueDate} onChange={(e) => setDue(e.target.value)} />
            </Field>
            {(c.nextStep || c.due) && (
              <button
                type="button"
                className="link"
                onClick={() => {
                  setStep('')
                  setDue('')
                }}
              >
                Clear follow-up
              </button>
            )}
            {footer('Save follow-up')}
          </>
        )}
        {type === 'financial' && (
          <>
            <Field label="Damage estimate before deductible">
              <MoneyInput value={estimate} set={setEstimate} />
            </Field>
            <Fact k="Deductible">{usd(c.deductibleCents, true)}</Fact>
            <Fact k="Already issued or waiting">{usd(c.issuedCents + c.waitingCents, true)}</Fact>
            <Field label="Outstanding reserve">
              <MoneyInput value={reserve} set={setReserve} required />
            </Field>
            {estimate && c.covered && (
              <button
                type="button"
                className="link"
                onClick={() => setReserve(editAmount(balance({ ...c, estimateCents: cents(estimate) })))}
              >
                Use estimated balance · {usd(balance({ ...c, estimateCents: cents(estimate) }), true)}
              </button>
            )}
            {footer('Save financials')}
          </>
        )}
        {type === 'facts' && (
          <>
            <Field label="Loss type">
              <select value={loss} onChange={(e) => setLoss(e.target.value)}>
                {Object.entries(codes.losses).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Date of loss">
              <input
                type="date"
                value={dateValue}
                onChange={(e) => setDate(e.target.value)}
                required
                max={c.reported}
              />
            </Field>
            <Field label="Location">
              <input name="place" defaultValue={c.place} required />
            </Field>
            <Field label="What happened">
              <textarea name="story" defaultValue={c.story} required maxLength={5000} />
            </Field>
            {footer('Save facts')}
          </>
        )}
      </form>
    )
  }
  return (
    <Modal
      title={titles[type]}
      width={type === 'new' ? 640 : 520}
      close={() => {
        if (!busy) closeModal()
      }}
    >
      {inner}
    </Modal>
  )
}
