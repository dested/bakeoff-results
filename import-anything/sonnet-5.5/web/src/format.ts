// Numbers, dates and names of things, the way a person would say them.

import type { Field } from './api'

export const num = (n: number) => n.toLocaleString('en-US')

export const plural = (n: number, one: string, many = one + 's') => `${num(n)} ${n === 1 ? one : many}`

export const money = (cents: number, currency: string) =>
  `${cents < 0 ? '−' : ''}${currency}${(Math.abs(cents) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const date = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return `${d} ${MONTHS[m - 1]} ${y}`
}

export const when = (stamp: string) =>
  new Date(stamp).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export const FIELD_NAMES: Record<string, string> = {
  name: 'Name',
  firstName: 'First name',
  lastName: 'Last name',
  email: 'Email',
  phone: 'Phone',
  street: 'Street',
  address: 'Whole address',
  city: 'Town / city',
  postcode: 'Postcode / ZIP',
  since: 'Customer since',
  owesCents: 'What they owe',
  mayEmail: 'May we email?',
  extra: 'Keep as a note',
}

export const ONE: Record<Field, string> = {
  name: 'name', email: 'email address', phone: 'phone number', street: 'street', city: 'town', postcode: 'postcode',
  since: '“customer since” date', owesCents: 'amount', mayEmail: 'yes or no',
}

export const PLACEHOLDER: Record<Field, string> = {
  name: 'First and last name', email: 'name@example.com', phone: 'Phone number', street: 'Street', city: 'Town', postcode: 'Postcode',
  since: 'e.g. 28 February 2019', owesCents: 'e.g. 12.50', mayEmail: 'yes or no',
}

export const initials = (name: string | null) => {
  const w = (name ?? '?').split(/\s+/).filter((x) => /\p{L}/u.test(x))
  return ((w[0]?.[0] ?? '?') + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase()
}

export const hue = (s: string | null) => {
  let h = 0
  for (const c of s ?? '') h = (h * 31 + c.codePointAt(0)!) >>> 0
  return [310, 280, 340, 150, 200, 30, 90, 250][h % 8]
}
