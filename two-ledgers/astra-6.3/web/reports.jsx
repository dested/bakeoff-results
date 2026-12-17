import React, { useState, useRef } from 'react'
import {
  Printer,
  ChevronRight,
  Landmark,
  BookOpen,
  CircleCheck,
  Flag,
  ArrowUpRight,
  NotebookPen,
  FileDown,
  FileSpreadsheet,
  ArrowLeft,
  ShieldCheck,
} from 'lucide-react'
import {
  key,
  ids,
  sum,
  delta,
  amount,
  money,
  num,
  day,
  cap,
  R,
  DATA,
  bank,
  books,
  first,
  title,
  single,
  ownerIDs,
} from './model'
import { useDesk, Tag, Money, IconBtn, Empty } from './ui'

function Numbers({ name, lines, amount, desc, plus = false }) {
  const { browse } = useDesk()
  return (
    <button className="drill" onClick={() => browse(name, lines, desc, amount)}>
      <Money c={amount} plus={plus} />
    </button>
  )
}
function Bridge({ compact = false }) {
  const { p, browse } = useDesk()
  return (
    <div className={'bridge ' + (compact ? 'compact' : '')}>
      {p.parts.map((part) => (
        <button key={part.name} onClick={() => browse(part.name, part.lines, part.desc, part.amount)}>
          <span>{part.name}</span>
          <span className="grow" />
          <span className="count">{part.lines.length} lines</span>
          <Money c={part.amount} plus />
          <ChevronRight />
        </button>
      ))}
    </div>
  )
}
export function Balance() {
  const { m, p, browse } = useDesk()
  let both = bank.concat(books)
  const opening =
    'Bank opening equals the first running balance less its movement. Books open lower by the three checks written last December.'
  const data = [
    ['Opening balance', () => [], (side) => (side ? DATA.bookOpening : DATA.opening)],
    ['Money in', (list) => list.filter((i) => R[i].c > 0)],
    ['Money out', (list) => list.filter((i) => R[i].c < 0)],
    ['Net movement', (list) => list],
    ['Closing balance', (list) => list, (side) => (side ? p.endBooks : p.endBank)],
  ]
  return (
    <div className="proof-grid tall">
      <section>
        <div className="panel ledger">
          <h2>Year in dollars</h2>
          <div className="ledger-line">
            <span />
            <b>
              <Landmark />
              Bank
            </b>
            <b>
              <BookOpen />
              Books
            </b>
          </div>
          {data.map(([name, filter, amount], index) => (
            <div key={name} className="ledger-line">
              <span>{name}</span>
              {[bank, books].map((list, i) => {
                let side = i ? 'Books' : 'Bank',
                  lines = filter(list),
                  c = amount ? amount(i) : sum(lines)
                return (
                  <Numbers
                    key={i}
                    name={side + ' · ' + name.toLowerCase()}
                    lines={index === 0 ? [bank[0], ...(i ? DATA.carry : [])] : lines}
                    amount={c}
                    desc={
                      index === 0
                        ? opening +
                          ' ' +
                          money(DATA.opening) +
                          ' − ' +
                          money(-sum(DATA.carry)) +
                          ' = ' +
                          money(DATA.bookOpening) +
                          '.'
                        : index === 4
                          ? 'Includes opening balance ' +
                            money(i ? DATA.bookOpening : DATA.opening) +
                            ' plus net movements.'
                          : side + ' movements during ' + DATA.year + '.'
                    }
                  />
                )
              })}
            </div>
          ))}
          <p>{opening}</p>
        </div>
        <div className="panel proof-note">
          <CircleCheck />
          <div>
            <h3>Every cent accounted for</h3>
            <p>
              All {num(both.length)} source lines appear once. {m.open.length} remain unmatched. The bridge
              explains the gap without changing either ledger.
            </p>
          </div>
        </div>
      </section>
      <section className="panel bridge-panel">
        <div className="bridge-head">
          <h2>From books to bank</h2>
          <small>Bank less books · select a row to see the lines</small>
        </div>
        <div className="equation-row">
          <span>Books at Dec 31</span>
          <Numbers
            name="Books at close"
            lines={books}
            desc={'Opening balance ' + money(DATA.bookOpening) + ' plus net book movements.'}
            amount={p.endBooks}
          />
        </div>
        <div className="scroll-list">
          <Bridge />
        </div>
        <div className="equation-row">
          <span>Net difference</span>
          <Numbers
            name="Bank less books"
            lines={both}
            amount={p.gap}
            desc={
              'Opening difference ' +
              money(DATA.opening - DATA.bookOpening) +
              ' plus bank movements less book movements.'
            }
          />
        </div>
        <div className="equation-row">
          <span>Bank at Dec 31</span>
          <Numbers
            name="Bank at close"
            lines={bank}
            amount={p.endBank}
            desc={'Opening balance ' + money(DATA.opening) + ' plus net bank movements.'}
          />
        </div>
        <button
          className="residual"
          onClick={() =>
            browse(
              'Residual check',
              both,
              'Closing difference less all items in the bridge. Open transactions are included with their original signs on the bank side and reversed on the book side.',
              p.residual,
            )
          }
        >
          <CircleCheck />
          Unexplained
          <span className="grow" />
          <Money c={p.residual} />
          <ChevronRight />
        </button>
      </section>
    </div>
  )
}

function evidence() {
  const issue = DATA.owners[0],
    vendor = R[issue.books[0]].who,
    ending = R[issue.bank[0]].text.slice(-4)
  const transfers = DATA.groups.filter((g) => first(g).text.startsWith('TRANSFER '))
  let flagged = transfers.filter((g) => issue.bank.includes(first(g).id))
  let usual = transfers.filter((g) => R[g.books[0]].who === vendor && !issue.bank.includes(first(g).id))
  let staff = transfers.filter((g) => first(g).text.endsWith(ending) && R[g.books[0]].kind === 'expenses')
  return {
    issue,
    vendor,
    ending,
    flagged,
    usual,
    staff,
    normal: first(usual[0]).text.slice(-4),
    person: R[staff[0].books[0]].who,
  }
}
export function Owner() {
  const { m, inspect, browse, show, navigate } = useDesk(),
    [tab, set] = useState(0)
  if (!DATA.owners.length) return <Empty>No alerts</Empty>
  let { issue, vendor, ending, flagged, usual, staff, normal, person } = evidence()
  const month = (i) => new Date(R[i].date + 'T12:00:00').toLocaleDateString('en-US', { month: 'long' })
  const tabs = [
      ['Flagged transfers', flagged],
      ['Other supplier transfers', usual],
      ['Reimbursements', staff],
    ],
    rows = tabs[tab][1]
  return (
    <div className="owner-grid tall">
      <article className="panel finding">
        <div className="finding-top">
          <Tag tone="red" icon={Flag}>
            Verify before paying again
          </Tag>
          <h2>{vendor}</h2>
          <button
            className="exposure"
            onClick={() =>
              browse(
                'Flagged payments',
                issue.bank,
                'Total paid to the alternate ending. This is the amount to investigate.',
                -sum(issue.bank),
              )
            }
          >
            {money(-sum(issue.bank))} <ArrowUpRight />
          </button>
          <span>
            across {flagged.length} transfers · {month(issue.bank[0])} – {month(issue.bank.at(-1))}
          </span>
        </div>
        <div className="scroll-list">
          <h3>Where did the money go?</h3>
          <p>
            These {flagged.length} payments went to an account ending in <mark>…{ending}</mark>. The other{' '}
            {usual.length} transfers to {vendor} went to <b>…{normal}</b>, including payments before and after the
            change.
          </p>
          <p>
            The same <mark>…{ending}</mark> appears on {staff.length} expense reimbursements to <b>{person}</b>.
            All {flagged.length} flagged entries were recorded under <b>{R[issue.books[0]].entered_by}</b>, use{' '}
            {R[issue.books[0]].reference.replace(/\d+$/, '')} references and fall below the $1,000 second-signature
            threshold.
          </p>
          <p>
            Four digits can coincide. The entries don’t establish account ownership or who approved a transfer.
          </p>
          {m.notes.owner && <div className="box">{m.notes.owner}</div>}
        </div>
        <footer>
          <button className="text-btn" onClick={() => navigate(0)}>
            <ArrowLeft />
            Review
          </button>
          <span className="grow" />
          <button onClick={() => show('note', { k: 'owner' })}>
            <NotebookPen />
            {m.notes.owner ? 'Edit follow-up' : 'Add follow-up'}
          </button>
        </footer>
      </article>
      <section className="owner-evidence">
        <div className="panel evidence">
          <div className="tabs">
            {tabs.map(([name, arr], i) => (
              <button data-evidence={i} key={i} className={tab === i ? 'active' : ''} onClick={() => set(i)}>
                {name}
                <span className="bubble">{arr.length}</span>
              </button>
            ))}
          </div>
          <div className="table-scroll" key={tab}>
            <table>
              <thead>
                <tr>
                  <th>Bank line</th>
                  <th>Payee on transfer</th>
                  <th>Ending</th>
                  <th>Book entry</th>
                  <th>Entered by</th>
                  <th className="right">Paid</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((g) => {
                  let b = first(g),
                    e = R[g.books[0]]
                  return (
                    <tr key={key(g)} onClick={() => inspect(b.id)}>
                      <td>
                        {day(b.date)}
                        <small>{b.id}</small>
                      </td>
                      <td>{b.label}</td>
                      <td>
                        <span className={'tag ' + (tab === 1 ? 'plain' : 'sand')}>…{b.text.slice(-4)}</span>
                      </td>
                      <td>
                        <button
                          className="inline"
                          onClick={(event) => {
                            event.stopPropagation()
                            inspect(e.id)
                          }}
                        >
                          {e.reference || e.note}
                        </button>
                        <small>{e.id}</small>
                      </td>
                      <td>{cap(e.entered_by)}</td>
                      <td className="right">
                        <Money c={-b.c} />
                      </td>
                      <td>
                        <IconBtn title={'View ' + b.id} icon={ChevronRight} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
        <div className="panel next-step">
          <ShieldCheck />
          <div>
            <h3>Verify the full account independently</h3>
            <p>
              Ask the bank for the beneficiary details. Call {vendor} on a trusted number and confirm each invoice
              and the account they expected to be paid into.
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}
function download(ext, content, type) {
  let a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([content], { type }))
  a.download = 'Tern-Street-' + DATA.year + '-reconciliation.' + ext
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
function reportRows(m) {
  return [
    ['Matched', m.groups.slice().sort((a, b) => first(a).id.localeCompare(first(b).id))],
    ['Suggested · still open', m.suggestions],
    ['Unpaired', m.unpaired],
    ['Reviewed · unpaired', m.kept],
  ]
}
function groupText(g, m) {
  let prefix = g.id ? '' : m.byKey.has(key(g)) ? (g.manual ? 'Confirmed. ' : 'Automatic. ') : 'Proposed. '
  return (
    prefix +
    (m.checked.has(key(g)) ? 'Checked. ' : '') +
    g.why +
    (m.notes[key(g)] ? ' Note — ' + m.notes[key(g)] : '')
  )
}
function spreadsheet(m) {
  const out = [
    [
      'Status',
      'Group',
      'ID',
      'Date',
      'Side',
      'Description',
      'Kind',
      'Reference',
      'Entered by',
      'Original note',
      'Amount',
      'Bank balance',
      'Group difference on first line',
      'Explanation',
      'Owner review',
    ],
  ]
  reportRows(m).forEach(([status, groups]) =>
    groups.forEach((g) =>
      ids(g).forEach((i, j) => {
        let r = R[i]
        out.push([
          status,
          key(g),
          i,
          r.date,
          r.line ? 'Bank' : 'Books',
          r.text || r.who,
          r.kind,
          r.reference,
          r.entered_by,
          r.note,
          r.amount,
          r.balance,
          j === 0 ? (delta(g) / 100).toFixed(2) : '',
          groupText(g, m),
          ownerIDs.has(i) ? 'Verify beneficiary' : '',
        ])
      }),
    ),
  )
  download(
    'csv',
    '\uFEFF' +
      out
        .map((row) =>
          row
            .map((s) => {
              let value = String(s ?? '')
              if (/^[=+@-]/.test(value) && isNaN(Number(value))) value = "'" + value
              return '"' + value.replaceAll('"', '""') + '"'
            })
            .join(','),
        )
        .join('\r\n'),
    'text/csv',
  )
}
function readable(i) {
  let r = R[i]
  return [i, day(r.date), r.text || r.who, r.reference, r.entered_by, r.note, money(r.c)]
    .filter(Boolean)
    .join(' · ')
}
const printStyles = `
*{box-sizing:border-box}body{max-width:1100px;margin:30px auto;padding:0 3%;color:#33262c;font:15px/1.45 system-ui,sans-serif}h1,h2{font:600 28px Georgia,serif;color:#57243d}h2{font-size:22px}h3{font-size:16px}section,p,tr{break-inside:avoid}header{border-bottom:3px solid #57243d}button{border:0;background:none;font:inherit;padding:0;text-align:left;color:inherit}table{width:100%;border-collapse:collapse;font-size:13px}td,th{border-bottom:1px solid #e4dcdf;padding:8px;text-align:left;vertical-align:top}th{background:#f5efea}svg{display:none}.bridge button,.report-line{display:flex;width:100%;align-items:center;border-bottom:1px solid #eadfe0;padding:5px 0;gap:10px}.money{white-space:nowrap;font-variant-numeric:tabular-nums}.grow{flex:1}.bridge .money{width:120px;text-align:right}.count,small{color:#715d67}.report-grid{display:grid;grid-template-columns:1fr 1fr;gap:32px}.report-line{justify-content:space-between}.summary,.appendix{break-before:page}.report-risk{padding:14px;background:#fcf2e5}.appendix td:nth-child(3){width:12%}.report-doc>header{padding-bottom:10px}.report-line strong{font-weight:600}p{overflow-wrap:anywhere}td{overflow-wrap:anywhere}.appendix td:first-child,.appendix td:nth-child(2){width:29%}.report-doc h2{margin:14px 0 6px}@page{size:A4;margin:14mm}@media print{body{font-size:11px;margin:0;padding:0}h1{font-size:20px}h2{font-size:16px}h3{font-size:12px}table{font-size:9px}td,th{padding:4px}p{margin:5px 0}.report-grid{gap:15px}.bridge button,.report-line{padding:3px 0}.bridge .money{width:66px}thead{display:table-header-group}}`
function Appendix({ m }) {
  return (
    <div>
      {reportRows(m)
        .filter(([, gs]) => gs.length)
        .reverse()
        .map(([label, gs]) => (
          <article key={label} className="appendix">
            <h2>
              {label} · {gs.length}
            </h2>
            <table>
              <thead>
                <tr>
                  <th>Bank</th>
                  <th>Books</th>
                  <th>Bank less books</th>
                  <th>Explanation</th>
                </tr>
              </thead>
              <tbody>
                {gs.map((g) => (
                  <tr key={key(g)}>
                    <td>
                      {g.bank.map((i) => (
                        <p key={i}>{readable(i)}</p>
                      ))}
                    </td>
                    <td>
                      {g.books.map((i) => (
                        <p key={i}>{readable(i)}</p>
                      ))}
                    </td>
                    <td>{money(delta(g))}</td>
                    <td>{groupText(g, m)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </article>
        ))}
    </div>
  )
}
export function Report() {
  const { p, m, show, navigate, browse } = useDesk(),
    ref = useRef()
  const unmatchedBank = m.open.filter((i) => R[i].line),
    unmatchedBooks = m.open.filter((i) => R[i].entry)
  const links = [
    ['Matched groups', m.groups.length, [...m.linked.keys()]],
    ['Confirmed by hand', m.groups.filter((g) => g.manual).length, m.groups.filter((g) => g.manual).flatMap(ids)],
    ['Pending suggestions', m.suggestions.length, m.suggestions.flatMap(ids)],
    ['Unmatched bank lines', unmatchedBank.length, unmatchedBank],
    ['Unmatched book entries', unmatchedBooks.length, unmatchedBooks],
  ]
  function exportReport(print) {
    let documentText =
      '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Tern Street Bindery · ' +
      DATA.year +
      ' reconciliation</title><style>' +
      printStyles +
      '</style></head><body>' +
      ref.current.innerHTML +
      '</body></html>'
    if (print) {
      let frame = document.createElement('iframe')
      frame.style.cssText = 'position:absolute;width:1px;height:1px;left:-999px;top:0;border:0'
      frame.onload = () => {
        frame.contentWindow.focus()
        frame.contentWindow.print()
        setTimeout(() => frame.remove(), 30000)
      }
      frame.srcdoc = documentText
      document.body.appendChild(frame)
    } else download('html', documentText, 'text/html')
  }
  return (
    <div className="report-grid-ui">
      <section className="panel preview" ref={ref}>
        <article className="report-doc">
          <header>
            <span>TERN STREET BINDERY &nbsp; / &nbsp; {DATA.year}</span>
            <h2>Bank reconciliation</h2>For the year ended December 31, {DATA.year} · USD ·{' '}
            {m.open.length
              ? m.held.size === m.open.length
                ? 'Reviewed with open items'
                : 'Review in progress'
              : 'All lines matched'}
          </header>
          <div className="report-grid">
            <section>
              <h3>Account activity</h3>
              {[
                [bank, DATA.opening, p.endBank],
                [books, DATA.bookOpening, p.endBooks],
              ].map(([list, start, end], i) => (
                <div key={i}>
                  <div className="report-line">
                    <strong>{i ? 'Books' : 'Bank'} at Jan 1</strong>
                    <Numbers
                      name="Opening balances"
                      lines={[bank[0], ...DATA.carry]}
                      desc="First bank balance less first movement. Books additionally reflect the prior checks."
                      amount={start}
                    />
                  </div>
                  <div className="report-line">
                    Net movements
                    <Numbers name="Net movements" lines={list} amount={sum(list)} />
                  </div>
                  <div className="report-line">
                    <strong>Closing balance</strong>
                    <Numbers
                      name="Closing balance"
                      lines={list}
                      desc={'Includes opening ' + money(start)}
                      amount={end}
                    />
                  </div>
                </div>
              ))}
              <h3>Review status</h3>
              {links.map(([name, n, list]) => (
                <button key={name} className="report-line" onClick={() => browse(name, list)}>
                  {name}
                  <strong>{n}</strong>
                </button>
              ))}
              <p>
                Pending suggestions count toward unmatched lines. Reviewed unpaired items stay on their original
                side. Matching never changes a source amount.
              </p>
            </section>
            <section>
              <h3>Bank less books</h3>
              <Bridge compact />
              <div className="report-line">
                <strong>Difference</strong>
                <Numbers
                  name="Difference"
                  lines={[...bank, ...books]}
                  amount={p.gap}
                  desc="Includes opening difference."
                />
              </div>
              <div className="report-line">
                <strong>Unexplained</strong>
                <Numbers
                  name="Residual"
                  lines={[...bank, ...books]}
                  amount={p.residual}
                  desc="Difference less the bridge items."
                />
              </div>
              <p>
                Opening books include three checks from the prior December. Add unmatched bank lines and subtract
                unmatched book entries. Each matched difference uses bank less books.
              </p>
            </section>
          </div>
          <section className="report-method">
            <h3>How to read the schedules</h3>
            <p>
              Each row is a settlement or a separate open item. Positive amounts are receipts. The difference
              includes fees and entry errors, with the signs shown from the bank’s perspective. Cardpoint payouts
              cover weekly sales less refunds and an inferred fee. Confirm wire charges against remittances and
              check potential duplicates before posting any corrections.
            </p>
            <p>
              Open items come first, followed by matched groups in bank order. A single check deposit may cover
              several customers. A match confirms the accounting link only. Payment authorization needs separate
              verification.
            </p>
          </section>
          {DATA.owners.map((issue, i) => (
            <section className="report-risk" key={i}>
              <h3>For the owner · verify the beneficiary</h3>
              <p>{issue.why}</p>
              <p>
                Bank lines {issue.bank.join(', ')} · Book entries {issue.books.join(', ')}
              </p>
              {m.notes.owner && <p>Follow-up — {m.notes.owner}</p>}
            </section>
          ))}
        </article>
        <div className="print-only">
          <Appendix m={m} />
        </div>
      </section>
      <aside className="exports">
        <div className="panel">
          <h2>Handover</h2>
          <p>
            The summary and full schedules include all {num(bank.length + books.length)} lines, match reasons,
            notes and the owner alert.
          </p>
          <button className="primary" onClick={() => exportReport(false)}>
            <FileDown />
            Save report · HTML
          </button>
          <button onClick={() => exportReport(true)}>
            <Printer />
            Print or save PDF
          </button>
          <button onClick={() => spreadsheet(m)}>
            <FileSpreadsheet />
            Export ledger · CSV
          </button>
        </div>
        <div className="panel">
          <h3>Review schedules</h3>
          {reportRows(m).map(([label, gs]) => (
            <button
              className="schedule"
              key={label}
              disabled={!gs.length}
              onClick={() => (label === 'Matched' ? navigate(1) : browse(label, gs.flatMap(ids)))}
            >
              {label}
              <span className="grow" />
              {gs.length}
              <ChevronRight />
            </button>
          ))}
        </div>
      </aside>
    </div>
  )
}
