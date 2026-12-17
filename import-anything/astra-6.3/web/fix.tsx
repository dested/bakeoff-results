import { useState } from 'react'
import { Check, ChevronRight, Download, Layers } from 'lucide-react'
import { Batch, fields, Issue, num, Person, api, missing } from './data'
import { Avatar, Details, Dialog, Patch } from './people'

export type Drafts = Record<string, { line: number; field: string; value: string }>
type Group = { issue: Issue; p: Person }[]
const plural = (n: number) => num(n) + ' row' + (n === 1 ? '' : 's')
function Bulk({ group, patch, close }: { group: Group; patch: Patch; close: () => void }) {
  const { kind, field } = group[0].issue
  const [mode, setMode] = useState(
    ['doubleAt', 'writtenAt'].includes(kind)
      ? 'symbol'
      : kind === 'emailEnd' || kind === 'noAt'
        ? 'append'
        : kind === 'rounded'
          ? 'clear'
          : 'replace',
  )
  const [find, setFind] = useState(''),
    [value, setValue] = useState('')
  const [key, setKey] = useState(field)
  const changes: Record<number, Record<string, string>> = {}
  for (const {
    p,
    issue: { value: old },
  } of group) {
    const next =
      mode === 'symbol'
        ? old.replace(/@@|\s+at\s+/gi, '@')
        : mode === 'clear'
          ? ''
          : mode === 'append'
            ? old + value
            : mode === 'replace'
              ? value
              : find
                ? old.split(find).join(value)
                : old
    if (next !== old) changes[p.line] = { [key]: next }
  }
  const count = Object.keys(changes).length
  const ready = count > 0 && (mode !== 'replace' || value.trim())
  return (
    <Dialog title="Fix together" close={close}>
      <div className="coin">
        <Layers />
      </div>
      <h2>Fix {plural(group.length)} together</h2>
      <p>{group[0].issue.reason}</p>
      <div className="formstack">
        {kind === 'missingContact' && (
          <select value={key} onChange={(e) => setKey(e.target.value)}>
            <option value="email">Email</option>
            <option value="phone">Phone</option>
          </select>
        )}
        <label>
          Change to make
          <select
            value={mode}
            onChange={(e) => {
              setMode(e.target.value)
              setValue('')
            }}
          >
            {['doubleAt', 'writtenAt'].includes(kind) && (
              <option value="symbol">Replace {kind === 'doubleAt' ? '@@' : '“ at ”'} with @</option>
            )}
            <option value="replace">Use one value for all</option>
            <option value="find">Find and replace</option>
            <option value="append">Add to the end</option>
            {!['missingName', 'missingContact'].includes(kind) && (
              <option value="clear">
                Clear the invalid {fields[field]?.toLowerCase()} on these rows
              </option>
            )}
          </select>
        </label>
        {mode === 'find' && (
          <input placeholder="Text to find" value={find} onChange={(e) => setFind(e.target.value)} />
        )}
        {!['symbol', 'clear'].includes(mode) && (
          <input
            data-film="bulk-value"
            autoFocus
            placeholder={
              mode === 'append' ? 'Text to add' : mode === 'find' ? 'Replace with' : fields[key]
            }
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        )}
        {mode === 'clear' && (
          <p className="warning hint">
            This removes just these values. A customer without another way to reach them will still wait.
          </p>
        )}
      </div>
      <h3>After this change</h3>
      <div className="previewlist">
        {group.map(({ p, issue }) => (
          <div key={p.line}>
            <small>Line {p.line}</small>
            <b>{(changes[p.line]?.[key] ?? issue.value) || '—'}</b>
          </div>
        ))}
      </div>
      <div className="actions">
        <button className="btn" onClick={close}>
          Cancel
        </button>
        <button
          className="btn primary"
          data-film="apply"
          disabled={!ready}
          onClick={() => patch(changes, close)}
        >
          Apply to {plural(count)}
        </button>
      </div>
    </Dialog>
  )
}

function FixLine({
  p,
  issue,
  patch,
  inspect,
  drafts,
  update,
}: {
  p: Person
  issue: Issue
  patch: Patch
  inspect: () => void
  drafts: Drafts
  update: (d: Drafts) => void
}) {
  const id = p.line + '-' + issue.field
  const [key, setKey] = useState(drafts[id]?.field ?? issue.field)
  const v = drafts[id]?.value ?? issue.value
  function set(next: string, field = key) {
    const d = { ...drafts }
    if (next === issue.value) delete d[id]
    else d[id] = { line: p.line, field, value: next }
    update(d)
  }
  return (
    <form
      className="fixline"
      onSubmit={(e) => {
        e.preventDefault()
        patch({ [p.line]: { [key]: key === 'layout' ? 'confirmed' : v } })
      }}
    >
      <span className="fileline">Line {p.line}</span>
      <button className="person" type="button" onClick={inspect}>
        <Avatar name={p.data.name} />
        <div>
          <strong>{p.data.name || 'Missing name'}</strong>
          <small>
            {issue.kind === 'missingName' ? p.data.email || p.data.phone : p.data.phone || p.data.email}
          </small>
        </div>
        <ChevronRight size={15} />
      </button>
      {key === 'layout' ? (
        <button className="link" type="button" onClick={inspect}>
          Review details
        </button>
      ) : (
        <label>
          {issue.kind === 'missingContact' ? (
            <select
              value={key}
              onChange={(e) => {
                setKey(e.target.value)
                set(v, e.target.value)
              }}
            >
              <option value="email">Email</option>
              <option value="phone">Phone</option>
            </select>
          ) : (
            <span>{fields[key]}</span>
          )}
          <input
            aria-label={fields[key] + ' line ' + p.line}
            data-film={'fix-' + p.line}
            value={v}
            placeholder={key === 'since' ? 'YYYY-MM-DD' : fields[key]}
            onChange={(e) => set(e.target.value)}
            autoComplete="off"
          />
        </label>
      )}
      <button
        className="btn"
        data-film={'save-' + p.line}
        disabled={v === issue.value && key !== 'layout'}
      >
        <Check />
        {key === 'layout' ? 'Confirm' : v ? 'Save' : 'Clear'}
      </button>
    </form>
  )
}

export function Waiting({
  b,
  patch,
  drafts,
  update,
}: {
  b: Batch
  patch: Patch
  drafts: Drafts
  update: (d: Drafts) => void
}) {
  const [bulk, setBulk] = useState<Group | null>(null),
    [inspect, setInspect] = useState<Person | null>(null)
  const groups: Record<string, Group> = {}
  for (const p of b.people) for (const issue of p.issues) (groups[issue.kind] ??= []).push({ p, issue })
  async function download() {
    const rows = await api('imports/' + b.id + '/waiting')
    const csv = [
      ['File line', 'Problem', ...b.columns.map((c) => c.heading), 'Corrections'],
      ...rows.map((r: any) => [
        r.line,
        r.reasons.join(' '),
        ...r.values,
        Object.entries(r.corrections)
          .map(([k, v]) => fields[k] + ' = ' + v)
          .join(', '),
      ]),
    ]
      .map((row) => row.map((v: unknown) => '"' + String(v).replaceAll('"', '""') + '"').join(','))
      .join('\r\n')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv' }))
    link.download = 'waiting.csv'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 3000)
  }
  if (!missing(b))
    return (
      <div className="panel nobody fade">
        <div className="coin">
          <Check />
        </div>
        <h2>All rows ready</h2>
        <p>Nothing left to fix. Import the corrected rows to finish.</p>
      </div>
    )
  return (
    <div className="fade">
      {Object.keys(drafts).length > 1 && (
        <div className="hint saving">
          <span>
            {Object.keys(drafts).length} unsaved {Object.keys(drafts).length === 1 ? 'edit' : 'edits'}
          </span>
          <button className="link" onClick={() => update({})}>
            Discard edits
          </button>
        </div>
      )}
      <div className="subrow">
        <p>Fix a value or clear it if you don’t know it. Select a name to see the whole row.</p>
        <button className="link" onClick={download}>
          <Download /> Download waiting rows
        </button>
      </div>
      {Object.entries(groups).map(([kind, group]) => (
        <div className="panel repair" key={kind}>
          <div className="grouphead">
            <span>{plural(group.length)}</span>
            <strong>{group[0].issue.reason}</strong>
            {group.length > 1 && kind !== 'layout' && (
              <button
                data-film={'bulk-' + kind}
                className="link"
                onClick={() =>
                  setBulk(
                    group.map(({ p, issue }) => ({
                      p,
                      issue: {
                        ...issue,
                        value: drafts[p.line + '-' + issue.field]?.value ?? issue.value,
                      },
                    })),
                  )
                }
              >
                <Layers /> Fix together
              </button>
            )}
          </div>
          {group.map(({ p, issue }) => (
            <FixLine
              key={p.line + '-' + issue.field}
              {...{ p, issue, patch, drafts, update }}
              inspect={() => setInspect(p)}
            />
          ))}
        </div>
      ))}
      {bulk && <Bulk group={bulk} patch={patch} close={() => setBulk(null)} />}
      {inspect && <Details p={inspect} batch={b} patch={patch} close={() => setInspect(null)} />}
    </div>
  )
}
