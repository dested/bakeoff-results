// "This is what we think each column is." Real values, and one move to put it right.

import { useEffect, useState } from 'preact/hooks'
import type { ColumnInfo } from './api'
import { date, FIELD_NAMES, money, num } from './format'
import { play } from './sound'

const CHOICES = ['name', 'firstName', 'lastName', 'email', 'phone', 'street', 'address', 'city', 'postcode', 'since', 'owesCents', 'mayEmail', 'extra']

interface Props {
  columns: ColumnInfo[]
  locked: boolean
  onField: (index: number, field: string) => void
  onOrder: (index: number, order: string) => void
}

/** What will be saved, when that isn't what the file literally says. */
function readsAs(c: ColumnInfo, raw: string, read: ColumnInfo['reads'][number]): string | null {
  if (read === null || read === undefined) return null
  if (c.field === 'since') return date(read as string)
  if (c.field === 'mayEmail') return /^(yes|no)$/i.test(raw) ? null : read ? 'yes' : 'no'
  if (c.field === 'owesCents') return (read as number) < 0 ? `you owe ${money(-(read as number), '')}` : null
  return read === raw ? null : String(read)
}

function footnote(c: ColumnInfo, onOrder: Props['onOrder'], locked: boolean) {
  if (c.field === 'since') {
    if (c.serial) return <p class="note">The spreadsheet had turned these dates into numbers</p>
    if (c.ambiguousOrder)
      return (
        <p class="note">
          Read as {c.order === 'mdy' ? 'month/day' : 'day/month'}.{' '}
          {!locked && (
            <button class="link" onClick={() => onOrder(c.index, c.order === 'mdy' ? 'dmy' : 'mdy')}>
              Swap
            </button>
          )}
        </p>
      )
  }
  if (c.field === 'mayEmail' && c.inverted) return <p class="note">A mark here means “don’t email”</p>
  if (c.field === 'owesCents' && c.negate) return <p class="note">Credit: you owe them</p>
  if (c.field === 'postcode' && c.pad) return <p class="note">Lost 0 put back at the front</p>
  if (c.field === 'extra') return <p class="note">Kept with each customer, under this heading</p>
  return null
}

export function Columns({ columns, locked, onField, onOrder }: Props) {
  const [open, setOpen] = useState<number | null>(null)
  useEffect(() => {
    if (open === null) return
    const menu = document.querySelector<HTMLElement>('.menu')
    if (menu) {
      const r = menu.getBoundingClientRect()
      if (r.bottom > innerHeight - 8) window.scrollBy({ top: r.bottom - innerHeight + 16, behavior: 'smooth' })
    }
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !(e.target as HTMLElement).closest('.picker')) setOpen(null)
    }
    window.addEventListener('pointerdown', close)
    window.addEventListener('keydown', close)
    return () => {
      window.removeEventListener('pointerdown', close)
      window.removeEventListener('keydown', close)
    }
  }, [open])

  return (
    <section class="block" data-film="columns">
      <header class="block-head">
        <h2>Check the columns</h2>
        <p>
          {locked
            ? 'These are locked while customers from this list are in your book. Take the import back to change one.'
            : 'This is what we think each column is. If one is wrong, press it and pick the right one.'}
        </p>
      </header>
      <div class="columns">
        {columns.map((c) => (
          <div class={`column ${c.field === 'extra' ? 'is-extra' : ''}`} key={c.index}>
            <p class="heading" title={c.heading}>
              {/^Column \d+/.test(c.heading) ? <span class="muted">{c.heading} · no heading</span> : <>“{c.heading}”</>}
            </p>
            <div class="picker">
              <button
                class="pill"
                data-film={`column-${c.index}`}
                disabled={locked}
                aria-haspopup="listbox"
                aria-expanded={open === c.index}
                onClick={() => {
                  play('click')
                  setOpen(open === c.index ? null : c.index)
                }}
              >
                {FIELD_NAMES[c.field]}
                <span class="caret">▾</span>
              </button>
              {open === c.index && (
                <ul class="menu" role="listbox">
                  {CHOICES.map((f) => (
                    <li key={f}>
                      <button
                        role="option"
                        aria-selected={f === c.field}
                        data-film={`choice-${f}`}
                        onClick={() => {
                          setOpen(null)
                          play('fix')
                          if (f !== c.field) onField(c.index, f)
                        }}
                      >
                        {FIELD_NAMES[f]}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <ul class="samples">
              {c.samples.length ? (
                c.samples.map((s, i) => {
                  const as = readsAs(c, s, c.reads[i])
                  return (
                    <li key={s}>
                      {s}
                      {as && <span class="reads"> → {as}</span>}
                    </li>
                  )
                })
              ) : (
                <li class="muted">(empty in this file)</li>
              )}
            </ul>
            {c.filled > 0 && <p class="count">{num(c.filled)} filled in</p>}
            {footnote(c, onOrder, locked)}
          </div>
        ))}
      </div>
    </section>
  )
}
