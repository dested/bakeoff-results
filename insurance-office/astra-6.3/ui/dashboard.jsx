import { ageKey, ageKeys } from './lists'
import React, { useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  Wallet,
  PenLine,
  Clock3,
  CalendarDays,
  Plus,
  FolderOpen,
  Files,
  Download,
  MapPin,
  UserRoundCheck,
  ShieldAlert,
  BookOpenCheck,
  HandCoins,
  ChartColumn,
} from 'lucide-react'
import {
  useApp,
  Avatar,
  Status,
  Product,
  Person,
  ClaimLabel,
  Empty,
  usd,
  cap,
  num,
  sum,
  sort,
  today,
  days,
  date,
  lossName,
  unassigned,
  overdue,
  due,
  flags,
  products,
  offices,
  toCSV,
  Modal,
} from './common'

function Spark({ rows, by = 'reported', value, period = 7, id }) {
  const buckets = Array.from({ length: 16 }, () => 0)
  rows.forEach((c) => {
    const i = Math.floor(days(c[by]) / period)
    if (i >= 0 && i < 16) buckets[15 - i] += value ? c[value] : 1
  })
  const max = Math.max(...buckets, 1)
  const d = buckets.map((v, i) => [i * 8, 40 - (35 * v) / max])
  const line = d.reduce(
    (s, [x, y], i) =>
      i ? s + ' C' + (x - 4) + ' ' + d[i - 1][1] + ' ' + (x - 4) + ' ' + y + ' ' + x + ' ' + y : 'M0 ' + y,
    '',
  )
  return (
    <svg className="spark" viewBox="-1 -2 123 51" role="img">
      <title>
        {(value ? 'Amount' : 'Count') +
          ' by ' +
          (by === 'lastActivity' ? 'last activity' : by === 'date' ? 'entry date' : 'report date') +
          ' · ' +
          period +
          '-day groups, last 16 periods'}
      </title>
      <defs>
        <linearGradient id={'spark' + id} x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".21" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".01" />
        </linearGradient>
      </defs>
      <path d={line + ' V48H0Z'} fill={'url(#spark' + id + ')'} />
      <path d={line} fill="none" strokeWidth="2.2" strokeLinecap="round" stroke="currentColor" />
    </svg>
  )
}
function Metric({ title, icon: Icon, count, sub, action, color, rows, ...props }) {
  return (
    <button className={'metric panel ' + color} onClick={action}>
      <span className="row gap10">
        <span className="metric-icon">
          <Icon />
        </span>
        {title}
      </span>
      <div className="metric-value">{count}</div>
      <small>{sub}</small>
      <Spark rows={rows} {...props} id={color} />
    </button>
  )
}
function Metrics() {
  const { opened, claims, waiting, dir, intake, audit, adj, list } = useApp()
  const late = opened.filter(overdue),
    loose = opened.filter(unassigned),
    recent = claims.filter((c) => days(c.reported) < 7)
  const reserved = sum(opened, 'reserveCents')
  return (
    <div className="metrics">
      <Metric
        title={adj ? 'My open claims' : 'Open claims'}
        icon={FolderOpen}
        color="teal"
        rows={opened}
        count={num(opened.length)}
        sub={recent.length + ' in the last 7 days'}
        action={() => list('claims', { tab: 'active' })}
      />
      {intake ? (
        <Metric
          title="Needs assignment"
          icon={UserRoundCheck}
          color="orange"
          rows={loose}
          count={loose.length}
          sub={loose.filter((c) => c.age > 7).length + ' older than a week'}
          action={() => list('claims', { tab: 'unassigned' })}
        />
      ) : (
        <Metric
          title="Overdue"
          icon={Clock3}
          color="orange"
          rows={late}
          by="lastActivity"
          count={late.length}
          sub={late.filter((c) => c.idle > 60).length + ' idle over 60 days'}
          action={() => list('claims', { tab: 'overdue' })}
        />
      )}
      {intake ? (
        <Metric
          title="New claims"
          icon={Files}
          color="purple"
          rows={opened.filter((c) => c.status === 'new')}
          count={opened.filter((c) => c.status === 'new').length}
          sub="Awaiting first review"
          action={() => list('claims', { tab: 'new' })}
        />
      ) : adj ? (
        <Metric
          title="Decided"
          icon={BookOpenCheck}
          color="purple"
          rows={opened.filter((c) => c.status === 'decided')}
          count={opened.filter((c) => c.status === 'decided').length}
          sub="Ready for review"
          action={() => list('claims', { tab: 'decided' })}
        />
      ) : (
        <Metric
          title="Awaiting approval"
          icon={PenLine}
          color="purple"
          rows={waiting}
          by="date"
          period={2}
          count={waiting.length}
          sub={usd(sum(waiting, 'amountCents')) + ' waiting'}
          action={() => list('payments', { tab: 'waiting' })}
        />
      )}
      {intake ? (
        <Metric
          title="Overdue"
          icon={Clock3}
          color="blue"
          rows={late}
          by="lastActivity"
          count={late.length}
          sub="Idle over 30 days"
          action={() => list('claims', { tab: 'overdue' })}
        />
      ) : (
        <Metric
          title="Open reserves"
          icon={Wallet}
          color="blue"
          rows={opened}
          value="reserveCents"
          count={usd(reserved)}
          sub={usd(Math.round(reserved / Math.max(1, opened.length) / 100) * 100) + ' avg. per claim'}
          action={() => list('claims', { tab: 'active', sort: 'reserveCents', dir: -1 })}
        />
      )}
    </div>
  )
}
function Queue() {
  const { sup, adj, audit, intake, opened, claims, files, open, list, queue, setQueue, waiting } = useApp()
  const tabs = [
    ['due', 'Follow-ups', sort(opened.filter(due), (c) => c.due)],
    ['waiting', 'Approvals', sort(waiting, (p) => p.date).map((p) => ({ ...files[p.claimId], payment: p }))],
    ['overdue', 'Overdue', sort(opened.filter(overdue), (c) => c.idle, -1)],
    ['unassigned', 'Unassigned', sort(opened.filter(unassigned), (c) => c.age, -1)],
    [
      'decided',
      'Decided',
      sort(
        opened.filter((c) => c.status === 'decided'),
        (c) => c.idle,
        -1,
      ),
    ],
    [
      'new',
      'New claims',
      sort(
        opened.filter((c) => c.status === 'new'),
        (c) => c.age,
        -1,
      ),
    ],
    [
      'exceptions',
      'Exceptions',
      sort(
        claims.filter((c) => flags(c).length),
        (c) => (c.paidCents > c.limitCents ? 0 : c.issuedCents && !c.covered ? 1 : 2),
      ),
    ],
  ]
  const order = intake
    ? ['unassigned', 'new', 'overdue']
    : adj
      ? ['due', 'overdue', 'new', 'decided']
      : audit
        ? ['exceptions', 'waiting', 'overdue']
        : ['due', 'waiting', 'overdue', 'unassigned']
  const choices = order
    .map((k) => tabs.find((t) => t[0] === k))
    .filter(([k, , rows]) => k !== 'due' || rows.length)
  const [tab, , rows] = choices.find((x) => x[0] === queue) || choices.find((x) => x[2].length) || choices[0]
  const approvals = tab === 'waiting'
  const view = () => (approvals ? list('payments', { tab }) : list('claims', { tab }))
  return (
    <section className="panel queue">
      <div className="paneltitle between">
        <h2>Priority queue</h2>
        <button className="link" onClick={view}>
          View all <ArrowRight />
        </button>
      </div>
      <div className="tabs">
        {choices.map(([k, l, r]) => (
          <button key={k} data-tab={k} className={tab === k ? 'active' : ''} onClick={() => setQueue(k)}>
            {l}
            <b>{r.length}</b>
          </button>
        ))}
      </div>
      <table className="queuetable">
        <thead>
          <tr>
            <th>Claimant</th>
            <th>Loss type</th>
            <th>{adj ? 'Status' : intake ? 'Office' : 'Adjuster'}</th>
            {!intake && <th className="end">{approvals ? 'Payment' : 'Reserve'}</th>}
            <th className="end">
              {approvals
                ? 'Waiting'
                : tab === 'exceptions'
                  ? 'Issue'
                  : tab === 'overdue'
                    ? 'Inactive'
                    : tab === 'due'
                      ? 'Due'
                      : 'Age'}
            </th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, 5).map((c, i) => (
            <tr
              key={c.payment?.id || c.id}
              tabIndex={0}
              data-claim={c.id}
              onKeyDown={(e) => {
                if (e.key === 'Enter') open(c.id, rows)
              }}
              onClick={() => open(c.id, rows)}
            >
              <td>
                <ClaimLabel c={c} />
              </td>
              <td>{lossName[c.loss]}</td>
              <td>
                {adj ? <Status s={c.status} /> : intake ? c.office : <Person id={c.adjusterId} short />}
              </td>
              {!intake && (
                <td className="end semi">{usd(approvals ? c.payment.amountCents : c.reserveCents, true)}</td>
              )}
              <td className="end">
                <span className={'badge ' + (tab === 'overdue' ? 'red' : 'amber')}>
                  {tab === 'exceptions'
                    ? flags(c)[0]
                    : tab === 'due'
                      ? date(c.due, false)
                      : (approvals ? days(c.payment.date) : tab === 'overdue' ? c.idle : c.age) + 'd'}
                </span>
              </td>
              <td>
                <ChevronRight />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <Empty>Nothing in this queue.</Empty>}
    </section>
  )
}
function Team() {
  const { opened, user, people, list } = useApp()
  const team = sort(
    people
      .filter((p) => p.team === user.team && p.role === 'ADJUSTER')
      .map((p) => {
        const rows = opened.filter((c) => c.adjusterId === p.login)
        return { ...p, n: rows.length, late: rows.filter(overdue).length }
      }),
    (p) => p.n,
    -1,
  )
  const max = Math.max(1, ...team.map((p) => p.n))
  return (
    <section className="panel workload">
      <div className="paneltitle between">
        <h2>Team workload</h2>
        <button className="link" onClick={() => list('claims', { tab: 'active', sort: 'adjusterId' })}>
          View all <ArrowRight />
        </button>
      </div>
      <div className="between legend">
        <span>
          <i />
          On track
        </span>
        <span>
          <i className="orange" />
          Overdue
        </span>
        <small>Open claims</small>
      </div>
      <div className="teammates">
        {team.map((p) => (
          <button
            className="mate row gap12"
            key={p.login}
            onClick={() => list('claims', { owner: p.login, tab: 'active' })}
          >
            <Avatar name={p.name} size={36} />
            <div className="stack grow">
              <div className="between">
                <strong>
                  {p.name}
                  {p.left ? ' · Left' : ''}
                </strong>
                <strong>{p.n}</strong>
              </div>
              <div className="bar" title={p.n - p.late + ' on track · ' + p.late + ' overdue'}>
                <i style={{ width: ((p.n - p.late) / max) * 100 + '%' }} />
                <i className="orange" style={{ width: (p.late / max) * 100 + '%' }} />
              </div>
            </div>
          </button>
        ))}
      </div>
    </section>
  )
}
function Mix() {
  const { opened, list, sup } = useApp()
  const groups = products.map((product) => opened.filter((c) => c.product === product).length)
  let offset = 0
  return (
    <section className="panel mix">
      <div className="paneltitle">
        <h2>Open claims by product</h2>
      </div>
      <div className="row donut">
        <svg viewBox="0 0 120 120">
          {groups.map((n, i) => {
            const x = offset,
              count = (n / Math.max(opened.length, 1)) * 100
            offset += count
            return (
              <circle
                key={i}
                cx="60"
                cy="60"
                r="51"
                strokeWidth="13"
                fill="none"
                className={'stroke' + i}
                strokeDasharray={Math.max(0, count - 0.65) + ' 100'}
                strokeDashoffset={-x}
                transform="rotate(-90 60 60)"
                pathLength="100"
              />
            )
          })}
          <text x="60" y="61" textAnchor="middle">
            {opened.length}
          </text>
          <text x="60" y="77" textAnchor="middle" className="sub">
            Open
          </text>
        </svg>
        <div className="grow stack">
          {products.map((p, i) => (
            <button
              key={p}
              className="row gap10"
              onClick={() => list('claims', { tab: 'active', product: p })}
            >
              <i className={'fill' + i} />
              {cap(p)}
              <strong>{groups[i]}</strong>
              <small>{Math.round((100 * groups[i]) / Math.max(1, opened.length))}%</small>
            </button>
          ))}
        </div>
      </div>
      {!sup && (
        <div className="mixage">
          <div className="between">
            <h3>Age of open claims</h3>
            <small>Days</small>
          </div>
          {ageKeys.map((age) => {
            const count = opened.filter((c) => ageKey(c) === age).length
            return (
              <button className="row gap12" key={age} onClick={() => list('claims', { tab: 'active', age })}>
                <span>{age}</span>
                <div className="bar grow">
                  <i style={{ width: (100 * count) / Math.max(1, opened.length) + '%' }} />
                </div>
                <strong>{count}</strong>
              </button>
            )
          })}
        </div>
      )}
    </section>
  )
}
function Recent() {
  const { claims, list, open, adj, intake } = useApp()
  const rows = sort(claims, (c) => c.reported + c.id, -1).slice(0, 5)
  return (
    <section className="panel recent">
      <div className="between paneltitle">
        <h2>Recently reported</h2>
        <button className="link" onClick={() => list('claims', { sort: 'reported', dir: -1 })}>
          View all <ArrowRight />
        </button>
      </div>
      {rows.map((c) => (
        <button key={c.id} className="recentrow row" onClick={() => open(c.id, rows)}>
          <Product code={c.product} size={32} />
          <strong>{c.name}</strong>
          <small>{c.id}</small>
          <span>{lossName[c.loss]}</span>
          <small>{date(c.reported, false)}</small>
          <Status s={c.status} />
          <ChevronRight />
        </button>
      ))}
    </section>
  )
}
function Offices() {
  const { opened, list, intake, claims, show, audit, suspense } = useApp()
  return (
    <section className="panel">
      <div className="paneltitle">
        <h2>{intake ? 'Needs assignment by office' : 'Open claims by office'}</h2>
      </div>
      {offices.map((o) => (
        <button
          className="office row gap12"
          key={o}
          onClick={() => list('claims', { office: o, tab: intake ? 'unassigned' : 'active' })}
        >
          <MapPin />
          {o}
          <strong className="grow end">
            {opened.filter((c) => c.office === o && (!intake || unassigned(c))).length}
          </strong>
          <ChevronRight />
        </button>
      ))}
      {audit && (
        <button className="office row gap12" onClick={() => list('payments', { tab: 'suspense' })}>
          <ShieldAlert />
          Unmatched payments<strong className="grow end">{suspense.length}</strong>
          <ChevronRight />
        </button>
      )}
    </section>
  )
}
export function Dashboard() {
  const { user, sup, adj, canCreate, audit, show, list, go, opened } = useApp()
  return (
    <div className="dash">
      <div className="pagehead between">
        <div>
          <h1>Good morning, {user.name.split(' ')[0]}</h1>
          <div className="row gap8 muted meta">
            <CalendarDays />
            Tuesday, December 1, 2026 <i /> <MapPin />
            {user.team || 'All offices'}
            {audit && ' · Read only'}
          </div>
        </div>
        <div className="row gap10">
          {sup && (
            <button className="btn" onClick={() => go('reports')}>
              <ChartColumn />
              View reports
            </button>
          )}
          {canCreate ? (
            <button className="btn primary" onClick={() => show('new')}>
              <Plus />
              New claim
            </button>
          ) : (
            <button className="btn primary" onClick={() => list('claims', { tab: 'active' })}>
              {adj ? 'My claims' : 'Browse claims'}
              <ArrowRight />
            </button>
          )}
        </div>
      </div>
      <Metrics />
      <div className="dashgrid">
        <Queue />
        {sup ? <Team /> : <Mix />}
        <Recent />
        {sup ? (
          <Mix />
        ) : adj ? (
          <section className="panel">
            <div className="paneltitle">
              <h2>My work</h2>
            </div>
            {[
              ['due', 'Follow-ups due', due],
              ['new', 'Ready to start', (c) => c.status === 'new'],
              ['waiting', 'Waiting for signature', (c) => c.waitingCents > 0],
              ['uncovered', 'Review coverage', (c) => !c.covered],
            ].map(([k, l, fn]) => (
              <button
                className="office row gap12"
                key={k}
                onClick={() =>
                  list('claims', { tab: k, ...(k === 'uncovered' ? { tab: 'active', coverage: 'no' } : {}) })
                }
              >
                {l}
                <strong className="grow end">{opened.filter(fn).length}</strong>
                <ChevronRight />
              </button>
            ))}
          </section>
        ) : (
          <Offices />
        )}
      </div>
    </div>
  )
}

export function Reports() {
  const { user, claims, opened, dir, payments, list, notify } = useApp()
  const [detail, drill] = useState(null)
  const late = opened.filter(overdue),
    net = sum(claims, 'paidCents'),
    reserves = sum(opened, 'reserveCents')
  const current = dir.policies.filter((p) => !p.end || p.end >= today)
  const groups = [...products, ''].map((product) => {
    const match = (r) => !product || r.product === product
    const active = opened.filter(match)
    const premium = sum(current.filter(match), 'premiumCents'),
      paid = sum(claims.filter(match), 'paidCents'),
      reserve = sum(active, 'reserveCents'),
      incurred = paid + reserve
    return {
      product,
      count: active.length,
      premium,
      paid,
      reserve,
      incurred,
      ratio: premium ? ((incurred / premium) * 100).toFixed(2) + '%' : '—',
    }
  })
  const buckets = ageKeys.map((age) => {
    const rows = opened.filter((c) => ageKey(c) === age)
    return { age, n: rows.length, late: rows.filter(overdue).length, reserve: sum(rows, 'reserveCents') }
  })
  const max = Math.max(...buckets.map((x) => x.n), 1)
  const byOwner = sort(
    [...new Set(opened.map((r) => r.adjusterId))].map((id) => {
      const work = opened.filter((r) => r.adjusterId === id)
      return { id, n: work.length, late: work.filter(overdue).length, reserve: sum(work, 'reserveCents') }
    }),
    (p) => p.n,
    -1,
  )
  const exportReport = () => {
    toCSV(
      'Losses by product',
      [
        ['Product', (g) => cap(g.product) || 'Total'],
        ['Open claims', (g) => g.count],
        ['Open reserves', (g) => g.reserve / 100],
        ['Net paid', (g) => g.paid / 100],
        ['Incurred losses', (g) => g.incurred / 100],
        ['Active annual premium', (g) => g.premium / 100],
        ['Incurred / premium', (g) => g.ratio],
      ],
      groups,
    )
    notify('Product report exported')
  }
  return (
    <div className="reports">
      <div className="pagehead between">
        <div>
          <h1>Reports</h1>
          <div className="row gap8 meta muted">
            <CalendarDays />
            As of December 1, 2026
            <i />
            <MapPin />
            {user.team || 'All offices'}
          </div>
        </div>
        <button className="btn" onClick={exportReport}>
          <Download />
          Export by product
        </button>
      </div>
      <div className="metrics">
        <Metric
          title="Open claims"
          icon={FolderOpen}
          color="teal"
          rows={opened}
          count={opened.length}
          sub="All except closed"
          action={() => list('claims', { tab: 'active' })}
        />
        <Metric
          title="Overdue"
          icon={Clock3}
          color="orange"
          by="lastActivity"
          rows={late}
          count={late.length}
          sub="Over 30 days inactive"
          action={() => list('claims', { tab: 'overdue' })}
        />
        <Metric
          title="Open reserves"
          icon={Wallet}
          color="blue"
          value="reserveCents"
          rows={opened}
          count={usd(reserves)}
          sub="Set aside on open claims"
          action={() => list('claims', { tab: 'active', sort: 'reserveCents', dir: -1 })}
        />
        <Metric
          title="Net paid"
          icon={HandCoins}
          color="purple"
          by="date"
          value="amountCents"
          rows={payments.filter((p) => p.status === 'paid')}
          count={usd(net, true)}
          sub="All issued less recoveries"
          action={() => list('payments', { tab: 'issued' })}
        />
      </div>
      <div className="reportgrid">
        <section className="panel">
          <div className="paneltitle between">
            <h2>Open claims by age</h2>
            <small>Days since report</small>
          </div>
          <table className="reporttable">
            <thead>
              <tr>
                <th>Days</th>
                <th>Open claims</th>
                <th className="end">Overdue</th>
                <th className="end">Reserves</th>
              </tr>
            </thead>
            <tbody>
              {buckets.map(({ age, n, late, reserve }) => (
                <tr key={age}>
                  <td>{age}</td>
                  <td>
                    <button
                      className="agebar row gap12"
                      onClick={() => list('claims', { tab: 'active', age })}
                    >
                      <div className="bar grow">
                        <i style={{ width: (n / max) * 100 + '%' }} />
                      </div>
                      <strong>{n}</strong>
                    </button>
                  </td>
                  <td className="end">
                    <button onClick={() => list('claims', { tab: 'overdue', age })}>{late}</button>
                  </td>
                  <td className="end">
                    <button
                      onClick={() => list('claims', { tab: 'active', age, sort: 'reserveCents', dir: -1 })}
                    >
                      {usd(reserve)}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="panel">
          <div className="paneltitle between">
            <h2>Team workload</h2>
            <button className="link" onClick={() => list('claims', { tab: 'active', sort: 'adjusterId' })}>
              All open <ArrowRight />
            </button>
          </div>
          <div className="teamwrap">
            <table className="reporttable">
              <thead>
                <tr>
                  <th>Adjuster</th>
                  <th className="end">Open</th>
                  <th className="end">Overdue</th>
                  <th className="end">Reserves</th>
                </tr>
              </thead>
              <tbody>
                {byOwner.map(({ id, n, late, reserve }) => {
                  const owner = id || 'none'
                  return (
                    <tr key={owner}>
                      <td>
                        <Person id={id} size={27} />
                      </td>
                      <td className="end">
                        <button onClick={() => list('claims', { owner, tab: 'active' })}>{n}</button>
                      </td>
                      <td className="end">
                        <button onClick={() => list('claims', { owner, tab: 'overdue' })}>{late}</button>
                      </td>
                      <td className="end">
                        <button
                          onClick={() =>
                            list('claims', { owner, tab: 'active', sort: 'reserveCents', dir: -1 })
                          }
                        >
                          {usd(reserve)}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      <section className="panel byproduct">
        <div className="paneltitle between">
          <h2>Losses against premium</h2>
          <small>By product</small>
        </div>
        <div className="tablewrap">
          <table className="reporttable">
            <thead>
              <tr>
                <th>Product</th>
                {[
                  'Open claims',
                  'Open reserves',
                  'Net paid',
                  'Incurred losses',
                  'Annual premium',
                  'Incurred / premium',
                ].map((t) => (
                  <th key={t} className="end">
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <tr key={g.product}>
                  <td>
                    {g.product ? (
                      <strong className="row gap10">
                        <Product code={g.product} size={30} />
                        {cap(g.product)}
                      </strong>
                    ) : (
                      <strong>Total</strong>
                    )}
                  </td>
                  <td className="end">
                    <button onClick={() => list('claims', { product: g.product, tab: 'active' })}>
                      {g.count}
                    </button>
                  </td>
                  <td className="end">
                    <button
                      onClick={() =>
                        list('claims', { product: g.product, tab: 'active', sort: 'reserveCents', dir: -1 })
                      }
                    >
                      {usd(g.reserve, true)}
                    </button>
                  </td>
                  <td className="end">
                    <button onClick={() => list('payments', { product: g.product, tab: 'issued' })}>
                      {usd(g.paid, true)}
                    </button>
                  </td>
                  <td className="end">
                    <button onClick={() => drill(g)}>{usd(g.incurred, true)}</button>
                  </td>
                  <td className="end">
                    <button
                      onClick={() =>
                        list('customers', { product: g.product, term: 'current', policyList: true })
                      }
                    >
                      {usd(g.premium, true)}
                    </button>
                  </td>
                  <td className="end">
                    <button className="ratio" onClick={() => drill(g)}>
                      {g.ratio}
                      <ArrowUpRight />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="definition">
          Incurred losses include net payments across all years and reserves on open claims. Annual premium
          counts each currently active policy once. This compares past losses with the current book of
          business. Earned premium by year was unavailable.
        </p>
      </section>
      {detail && (
        <Modal
          title={(cap(detail.product) || 'Total') + ' · Loss calculation'}
          close={() => drill(null)}
          width={560}
        >
          <div className="form calc">
            <button
              className="between"
              onClick={() => list('payments', { tab: 'issued', product: detail.product })}
            >
              Net payments{' '}
              <strong>
                {usd(detail.paid, true)} <ArrowUpRight />
              </strong>
            </button>
            <button
              className="between"
              onClick={() =>
                list('claims', { tab: 'active', product: detail.product, sort: 'reserveCents', dir: -1 })
              }
            >
              Plus open reserves{' '}
              <strong>
                {usd(detail.reserve, true)} <ArrowUpRight />
              </strong>
            </button>
            <div className="between">
              <strong>Incurred losses</strong>
              <strong>{usd(detail.incurred, true)}</strong>
            </div>
            <button
              className="between"
              onClick={() =>
                list('customers', { product: detail.product, term: 'current', policyList: true })
              }
            >
              Divided by active annual premium{' '}
              <strong>
                {usd(detail.premium, true)} <ArrowUpRight />
              </strong>
            </button>
            <div className="between">
              <strong>Incurred / premium</strong>
              <h2>{detail.ratio}</h2>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
