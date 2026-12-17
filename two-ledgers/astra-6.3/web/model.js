export let DATA, R, base, proposed, singles, bank, books, ownerIDs
export const film = new URLSearchParams(location.search).get('film') === '1'
export const ids = (g) => [...g.bank, ...g.books]
export const key = (g) => ids(g).join('-')
export const sum = (lines) => lines.reduce((a, i) => a + R[i].c, 0)
export const delta = (g) => sum(g.bank) - sum(g.books)
export const amount = (g) => (g.bank.length ? sum(g.bank) : sum(g.books))
const dollars = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const monthDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })
export const money = (c, plus = false) =>
  (c < 0 ? '−' : plus && c > 0 ? '+' : '') + '$' + dollars.format(Math.abs(c) / 100)
export const num = (n) => n.toLocaleString('en-US')
export const day = (d) => monthDay.format(new Date(d + 'T12:00:00'))
export const cap = (s) => s?.replace(/^./, (a) => a.toUpperCase())
export const title = (g) =>
  g.kind === 'Deposit' ? 'Check deposit' : R[g.books[0]]?.who || cap(R[g.bank[0]].text.toLowerCase())
export const first = (g) => R[ids(g)[0]]
export const types = {
  'Amount typo': 'Amount mismatch',
  Installments: 'Split payment',
  Deposit: 'Check deposit',
  'Wire fee': 'Wire fee',
  Direct: 'Direct match',
  Combined: 'Combined payment',
}
export function initialize(data) {
  DATA = data
  R = data.rows
  bank = Object.keys(R).filter((i) => R[i].line)
  books = Object.keys(R).filter((i) => R[i].entry)
  for (const r of Object.values(R))
    r.index = [
      r.id,
      r.date,
      r.text,
      r.reference,
      r.who,
      r.kind,
      r.entered_by,
      r.note,
      r.amount,
      money(r.c),
      day(r.date),
    ]
      .join(' ')
      .toLowerCase()
  base = data.groups.filter((g) => !g.review)
  proposed = data.groups.filter((g) => g.review)
  singles = new Map(data.singles.map((s) => [s.id, s]))
  ownerIDs = new Set(data.owners.flatMap(ids))
}
export function lookup(i, q) {
  return q
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .every((s) => R[i].index.includes(s))
}
export function single(i) {
  let s = singles.get(i) || {
    kind: 'Released',
    why: 'No active match. Search the other ledger or leave this line unpaired.',
    links: [],
  }
  return { ...s, bank: R[i].line ? [i] : [], books: R[i].entry ? [i] : [] }
}
export function derive(db) {
  let byKey = new Map(base.map((g) => [key(g), g])),
    notes = {},
    checked = new Set(),
    held = new Set(),
    hidden = new Set()
  for (let action of db.events.slice(0, db.pos)) {
    for (let k of action.remove || []) byKey.delete(k)
    if (action.add) byKey.set(key(action.add), action.add)
    Object.assign(notes, action.notes)
    for (let k of action.check || []) checked.add(k)
    for (let k of action.uncheck || []) checked.delete(k)
    for (let k of action.dismiss || []) hidden.add(k)
    for (let k of action.restore || []) hidden.delete(k)
    for (let i of action.hold || []) held.add(i)
    for (let i of action.release || []) held.delete(i)
  }
  let linked = new Map(),
    groups = [...byKey.values()]
  for (let g of groups)
    for (let i of ids(g)) {
      if (linked.has(i)) throw Error('Already matched ' + i)
      linked.set(i, g)
    }
  let open = Object.keys(R).filter((i) => !linked.has(i)),
    suggested = new Map(),
    suggestions = []
  for (let g of DATA.groups) {
    if (!hidden.has(key(g)) && ids(g).every((i) => !linked.has(i) && !held.has(i))) {
      suggestions.push(g)
      ids(g).forEach((i) => suggested.set(i, g))
    }
  }
  let unpaired = open.filter((i) => !suggested.has(i) && !held.has(i)).map(single)
  let kept = open.filter((i) => held.has(i)).map(single)
  // A note follows its first source line if a match is split or recombined.
  let activeNotes = {},
    origins = {}
  for (let [k, text] of Object.entries(notes)) {
    if (!text) continue
    let id = k.split('-')[0],
      current = linked.get(id) || suggested.get(id)
    let destination = current ? key(current) : id
    activeNotes[destination] = [activeNotes[destination], text].filter(Boolean).join('\n')
    ;(origins[destination] ??= []).push(k)
  }
  return {
    groups,
    linked,
    open,
    suggested,
    suggestions,
    unpaired,
    kept,
    checked,
    held,
    hidden,
    notes: activeNotes,
    origins,
    byKey,
  }
}
export function proof(m) {
  const start = DATA.opening - DATA.bookOpening
  const endBank = DATA.opening + sum(bank),
    endBooks = DATA.bookOpening + sum(books)
  const parts = [
    {
      name: 'Opening difference',
      amount: start,
      lines: DATA.carry,
      desc: 'Books already reflected three December checks. Their January debits offset this opening difference.',
    },
  ]
  function add(name, lines, amount, desc) {
    if (lines.length) parts.push({ name, lines, amount, desc })
  }
  let nonzero = m.groups.filter((g) => delta(g)),
    kinds = [...new Set(nonzero.map((g) => g.kind))]
  for (let k of kinds) {
    let rows = nonzero.filter((g) => g.kind === k)
    add(
      { 'Wire fee': 'Likely wire fees', 'Card payout': 'Cardpoint fees', 'Amount typo': 'Amount mismatches' }[k] ||
        k + ' differences',
      rows.flatMap(ids),
      rows.reduce((a, g) => a + delta(g), 0),
      'Bank total less books total across these matches.',
    )
  }
  for (let side of ['bank', 'books']) {
    let left = m.open.filter((i) => (side === 'bank' ? R[i].line : R[i].entry))
    let buckets = {}
    for (let i of left) {
      let kind = m.suggested.has(i) ? 'Pending suggestions' : single(i).kind
      ;(buckets[kind] ??= []).push(i)
    }
    for (let [k, list] of Object.entries(buckets))
      add(
        k + ' · ' + side,
        list,
        sum(list) * (side === 'bank' ? 1 : -1),
        side === 'bank'
          ? 'Unmatched bank movements are added at their original sign.'
          : 'Unmatched book movements are subtracted, so the sign is reversed.',
      )
  }
  return {
    endBank,
    endBooks,
    gap: endBank - endBooks,
    parts,
    residual: endBank - endBooks - parts.reduce((a, p) => a + p.amount, 0),
  }
}
export const storeKey = () => 'tern-street-v1-' + DATA.year
export function restore() {
  if (!film)
    try {
      let saved = JSON.parse(localStorage.getItem(storeKey()))
      if (saved) {
        derive(saved)
        return saved
      }
    } catch (e) {
      console.warn(e)
    }
  return { pos: 0, events: [] }
}
