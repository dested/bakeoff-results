// The rows that can't come in yet, gathered into jobs: forty rows with one problem are one job.

import { useRef, useState } from 'preact/hooks'
import type { Field, Problem, Row } from './api'
import { money, num, date, ONE, PLACEHOLDER } from './format'
import { play } from './sound'

type Edit = { line: number; values: Partial<Record<Field, string>> }

interface Props {
  rows: Row[]
  currency: string
  onFix: (edits: Edit[]) => Promise<void>
  onUnfix: (line: number) => void
}

const JOBS: Record<string, [string, string, string]> = {
  'email-double-at': ['email address has two @ signs', 'email addresses have two @ signs', 'One @ too many. Check the corrected address is the one you know.'],
  'email-at-word': ['email address says “at” instead of @', 'email addresses say “at” instead of @', 'Written out by hand, so no mail would reach them.'],
  'email-cut': ['email address stops short', 'email addresses stop short', 'The end is missing. Type the rest.'],
  'email-no-at': ['email address has no @', 'email addresses have no @', 'Type the whole address, or bring them in by phone.'],
  'email-comma': ['email address has a comma for a dot', 'email addresses have a comma for a dot', ''],
  'email-space': ['email address has a space in it', 'email addresses have spaces in them', ''],
  'email-two': ['row has two email addresses', 'rows have two email addresses', 'The book holds one each.'],
  'email-bad': ['email address isn’t one', 'email addresses aren’t email addresses', ''],
  'phone-spreadsheet': ['phone number was cut short by the spreadsheet', 'phone numbers were cut short by the spreadsheet', 'It kept something like 5.55499E+09 and threw the last digits away. Type the real number, or bring them in without it.'],
  'phone-bad': ['phone number can’t be read', 'phone numbers can’t be read', ''],
  'phone-short': ['phone number is too short', 'phone numbers are too short', ''],
  'phone-long': ['phone number is too long', 'phone numbers are too long', ''],
  'date-impossible': ['date doesn’t exist', 'dates don’t exist', 'Like the 30th of February. Pick the day you meant.'],
  'date-unreadable': ['date can’t be read', 'dates can’t be read', ''],
  'date-partial': ['date is only part of a date', 'dates are only part of a date', ''],
  'date-order': ['date is written the other way round', 'dates are written the other way round', ''],
  'money-unreadable': ['amount can’t be read', 'amounts can’t be read', ''],
  'money-spreadsheet': ['amount was rounded off by the spreadsheet', 'amounts were rounded off by the spreadsheet', ''],
  'yesno-unreadable': ['answer is neither yes nor no', 'answers are neither yes nor no', ''],
  'sheet-error': ['cell holds a spreadsheet error', 'cells hold a spreadsheet error', 'Where a value should be, the old spreadsheet left something like #N/A. Type what belongs there, or bring them in without it.'],
  garbled: ['value has letters missing', 'values have letters missing', 'Some letters were lost before the file reached us. Type them back.'],
  'no-name': ['line has no name', 'lines have no name', 'The book files people by name.'],
  'name-bad': ['name isn’t a name', 'names aren’t names', ''],
  'no-contact': ['person has no email and no phone', 'people have no email and no phone', 'The book needs one way to reach them. Add either one — or leave them here until you know.'],
  'postcode-spreadsheet': ['postcode was spoiled by the spreadsheet', 'postcodes were spoiled by the spreadsheet', ''],
}

const open = (r: Row) => r.status === 'waiting'
const inBook = (r: Row) => r.status === 'new' || r.status === 'joined'

/** Can this row come in with the field simply left empty? */
function droppable(r: Row, f: Field): boolean {
  if (f === 'name') return false
  if (r.problems.length !== 1) return false
  if (f === 'email') return !!r.values.phone && !!r.problems[0].raw
  if (f === 'phone') return !!r.values.email && !!r.problems[0].raw
  return true
}

function shown(r: Row, f: Field, currency: string): string {
  const v = r.values[f]
  if (v === null) return r.answers?.[f] ? r.answers[f]! : `no ${ONE[f]}`
  if (f === 'owesCents') return money(v as number, currency)
  if (f === 'since') return date(v as string)
  if (f === 'mayEmail') return v ? 'yes' : 'no'
  return String(v)
}

/** the next empty box in the same job, so the keyboard carries on where it was */
function onward(from: HTMLElement | null | undefined) {
  const job = from?.closest('.job')
  if (job) requestAnimationFrame(() => requestAnimationFrame(() => job.querySelector<HTMLInputElement>('li:not(.done) input')?.focus({ preventScroll: false })))
}

function FixRow({ row, problem, currency, onFix, onUnfix }: { row: Row; problem: Problem; currency: string; onFix: Props['onFix']; onUnfix: Props['onUnfix'] }) {
  const [typed, setTyped] = useState<Partial<Record<Field, string>>>({})
  const [changing, setChanging] = useState(false)
  const done = !open(row) && !changing
  const who = row.values.name ?? row.values.email ?? row.values.phone ?? `Line ${row.line}`
  const more = [row.values.name ? (row.values.email ?? row.values.phone) : null, row.values.city].filter(Boolean)[0]
  // every box this row has ever needed stays, so a wrong answer can always be put right
  const all = [...(row.original ?? []), ...row.problems]
  const inputs = [...new Set(all.flatMap((p): Field[] => (p.kind === 'no-contact' ? ['email', 'phone'] : [p.field])))]
  const suggestion = all.find((p) => p.suggestion)
  const answered = Object.keys(row.answers ?? {}) as Field[]
  const refused = (f: Field) => (row.fixed && open(row) ? row.answers?.[f] : undefined)

  const save = async (from: HTMLElement) => {
    const values = changing ? typed : Object.fromEntries(Object.entries(typed).filter(([, v]) => v.trim() !== ''))
    if (!Object.keys(values).length) return
    setChanging(false)
    await onFix([{ line: row.line, values }])
    setTyped({})
    onward(from)
  }
  const use = async (values: Partial<Record<Field, string>>, from: HTMLElement) => {
    play('fix')
    setChanging(false)
    await onFix([{ line: row.line, values }])
    onward(from)
  }

  return (
    <li class={`fixrow ${done ? 'done' : ''}`} data-film={`row-${row.line}`}>
      <div class="who">
        <strong>{who}</strong>
        <span>
          line {row.line}
          {more ? ` · ${more}` : ''}
          {row.values.owesCents ? ` · ${row.values.owesCents > 0 ? 'owes' : 'you owe'} ${money(Math.abs(row.values.owesCents), currency)}` : ''}
        </span>
        {row.known && open(row) && <span class="known">Already in your book from last time</span>}
      </div>
      <div class="says">
        {problem.raw ? (
          <>
            file says <code>{problem.raw}</code>
          </>
        ) : (
          <span class="muted">nothing written</span>
        )}
      </div>
      {done ? (
        <div class="fixed">
          <span class="tick">✓</span> {(answered.length ? answered : [problem.field]).map((f) => shown(row, f, currency)).join(' · ')}
          {!inBook(row) && (
            <>
              <button
                class="link"
                onClick={() => {
                  setTyped({ ...row.answers })
                  setChanging(true)
                }}
              >
                Change
              </button>
              <button class="link" onClick={() => onUnfix(row.line)}>
                Undo
              </button>
            </>
          )}
        </div>
      ) : (
        <div class="answer">
          {row.earlier && (
            <button class="suggest" onClick={(e) => void use(row.earlier!, e.currentTarget)}>
              Last time you typed <b>{Object.values(row.earlier).filter(Boolean).join(', ') || 'nothing'}</b> · use it
            </button>
          )}
          {!row.earlier && suggestion && (
            <button class="suggest" data-film={`suggest-${row.line}`} onClick={(e) => void use({ [suggestion.field]: suggestion.suggestion }, e.currentTarget)}>
              Use <b>{suggestion.suggestion}</b>
            </button>
          )}
          <div class={`inputs ${inputs.length > 1 ? 'two' : ''}`}>
            {inputs.map((f) => (
              <input
                key={f}
                data-film={`fix-${row.line}-${f}`}
                aria-label={`${ONE[f]} for ${who}`}
                placeholder={PLACEHOLDER[f]}
                value={typed[f] ?? refused(f) ?? ''}
                spellcheck={false}
                autocomplete="off"
                onInput={(e) => {
                  const value = e.currentTarget.value
                  setTyped((t) => ({ ...t, [f]: value }))
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    play('fix')
                    void save(e.currentTarget)
                  }
                }}
              />
            ))}
            <button
              class="save"
              data-film={`save-${row.line}`}
              disabled={!changing && !Object.values(typed).some((v) => v.trim())}
              onClick={(e) => {
                play('fix')
                void save(e.currentTarget)
              }}
            >
              Save
            </button>
          </div>
          {row.fixed && <p class="why">{row.problems.map((p) => p.reason).join(' ')}</p>}
          {!row.fixed && row.problems.length > 1 && <p class="why">{row.problems.slice(1).map((p) => p.reason).join(' ')}</p>}
        </div>
      )}
    </li>
  )
}

function SameAnswer({ rows, field, raw, onFix }: { rows: Row[]; field: Field; raw: string; onFix: Props['onFix'] }) {
  const [v, setV] = useState('')
  const go = () => {
    if (!v.trim()) return
    play('fix')
    void onFix(rows.map((r) => ({ line: r.line, values: { [field]: v } })))
  }
  return (
    <div class="same">
      <span>
        <b>{num(rows.length)}</b> of them say <code>{raw}</code>. One answer for all:
      </span>
      <input placeholder={PLACEHOLDER[field]} value={v} onInput={(e) => setV(e.currentTarget.value)} onKeyDown={(e) => e.key === 'Enter' && go()} />
      <button class="secondary" onClick={go} disabled={!v.trim()}>
        Set all {num(rows.length)}
      </button>
    </div>
  )
}

function Job({ kind, items, currency, onFix, onUnfix }: { kind: string; items: { row: Row; problem: Problem }[]; currency: string; onFix: Props['onFix']; onUnfix: Props['onUnfix'] }) {
  const [all, setAll] = useState(false)
  const todo = items.filter((i) => open(i.row))
  const [one, many, explain] = JOBS[kind] ?? ['row needs a look', 'rows need a look', '']
  const count = todo.length || items.length
  const suggested = todo.filter((i) => i.row.problems.some((p) => p.suggestion))
  const remembered = todo.filter((i) => i.row.earlier)
  const field = items[0].problem.field
  const drop = todo.filter((i) => i.row.problems[0] && droppable(i.row, i.row.problems[0].field))
  const dropField = drop[0]?.row.problems[0].field

  const raws = new Map<string, Row[]>()
  for (const i of todo) {
    const p = i.row.problems.find((p) => p.field === field)
    if (p?.raw) raws.set(p.raw, [...(raws.get(p.raw) ?? []), i.row])
  }
  // only a value that means something ("paid", "maybe") can have one answer for everyone
  const repeated = ['sheet-error', 'phone-spreadsheet', 'name-bad', 'no-name'].includes(kind) || field === 'email' ? [] : [...raws].filter(([, rows]) => rows.length >= 3).slice(0, 3)

  // "3 streets have a spreadsheet error", not "3 cells"
  const oneField = items.every((i) => i.problem.field === field)
  const thing = ONE[field] === 'yes or no' ? 'yes-or-no answer' : ONE[field]
  const things = thing === 'email address' ? 'email addresses' : thing + 's'
  const named =
    kind === 'sheet-error' && oneField
      ? [`${thing} has a spreadsheet error instead`, `${things} have a spreadsheet error instead`]
      : null

  const PAGE = 5
  // a page of rows at a time: a fixed row stays where it was until its whole page is done
  const firstTodo = items.findIndex((i) => open(i.row))
  const start = firstTodo < 0 ? 0 : firstTodo - (firstTodo % PAGE)
  const visible = all ? items : items.slice(start, start + PAGE)

  return (
    <div class={`job ${todo.length ? '' : 'finished'}`} data-film={`job-${kind}`}>
      <div class="job-head">
        <span class="count-badge">{todo.length ? num(todo.length) : '✓'}</span>
        <div class="job-title">
          <h3>
            {num(count)} {count === 1 ? (named?.[0] ?? one) : (named?.[1] ?? many)}
            {!todo.length && ' — sorted'}
          </h3>
          {explain && todo.length > 0 && <p>{explain}</p>}
        </div>
        <div class="bulk">
          {remembered.length > 1 && (
            <button
              class="primary small"
              onClick={() => {
                play('fix')
                void onFix(remembered.map(({ row }) => ({ line: row.line, values: row.earlier! })))
              }}
            >
              Use last time’s {num(remembered.length)} answers
            </button>
          )}
          {suggested.length > 1 && !remembered.length && (
            <button
              class="primary small"
              data-film={`all-suggest-${kind}`}
              onClick={() => {
                play('fix')
                void onFix(suggested.map(({ row }) => ({ line: row.line, values: Object.fromEntries(row.problems.filter((p) => p.suggestion).map((p) => [p.field, p.suggestion!])) })))
              }}
            >
              Use all {num(suggested.length)} suggestions
            </button>
          )}
          {drop.length > 0 && dropField && (
            <button
              class="secondary small"
              data-film={`drop-${kind}`}
              onClick={() => {
                play('fix')
                void onFix(drop.map(({ row }) => ({ line: row.line, values: { [row.problems[0].field]: '' } })))
              }}
            >
              {drop.length === 1 ? 'Bring it in' : `Bring all ${num(drop.length)} in`}
              {dropField === 'mayEmail' ? ' and leave “May we email?” blank' : ` without the ${ONE[dropField]}`}
            </button>
          )}
        </div>
      </div>
      {repeated.map(([raw, rows]) => (
        <SameAnswer key={raw} raw={raw} rows={rows} field={field} onFix={onFix} />
      ))}
      <ul class="fixlist">
        {visible.map(({ row, problem }) => (
          <FixRow key={row.line} row={row} problem={problem} currency={currency} onFix={onFix} onUnfix={onUnfix} />
        ))}
      </ul>
      {items.length > PAGE && (
        <button class="link more" data-film={`more-${kind}`} onClick={() => setAll(!all)}>
          {all ? 'Show fewer' : `Show all ${num(items.length)}`}
        </button>
      )}
    </div>
  )
}

export function Jobs({ rows, currency, onFix, onUnfix }: Props) {
  const jobs = new Map<string, { row: Row; problem: Problem }[]>()
  for (const row of rows) {
    if (!open(row) && !row.fixed) continue
    // a row stays in the job the file put it in, however it has been answered since
    const problem = row.original?.[0] ?? row.problems[0]
    if (!problem) continue
    if (!jobs.has(problem.kind)) jobs.set(problem.kind, [])
    jobs.get(problem.kind)!.push({ row, problem })
  }
  const waiting = rows.filter(open).length
  // biggest jobs first, in an order that stays put as they are done
  const order = useRef<string[]>([])
  for (const [kind] of [...jobs].sort((a, b) => b[1].length - a[1].length)) if (!order.current.includes(kind)) order.current.push(kind)

  if (!jobs.size) return null
  return (
    <section class="block" data-film="jobs">
      <header class="block-head">
        <h2>{waiting ? `${num(waiting)} ${waiting === 1 ? 'row needs' : 'rows need'} you` : 'Everything on your list is sorted'}</h2>
        <p>
          {waiting
            ? 'They stay out of your book until they’re right. Everyone else can come in now — no need to wait.'
            : 'Nothing is left waiting.'}
        </p>
      </header>
      {order.current
        .filter((k) => jobs.has(k))
        .map((kind) => (
          <Job key={kind} kind={kind} items={jobs.get(kind)!} currency={currency} onFix={onFix} onUnfix={onUnfix} />
        ))}
    </section>
  )
}
