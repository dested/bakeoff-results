export type Money = { symbol: string; decimal: string }
const M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const num = (n: number) => n.toLocaleString('en-US')
export const day = (iso: string | null) => (iso ? `${+iso.slice(8)} ${M[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}` : '')
export function money(cents: number, look: Money) {
  const [w, f] = (Math.abs(cents) / 100).toFixed(2).split('.')
  const body = w.replace(/\B(?=(\d{3})+$)/g, look.decimal === ',' ? '.' : ',') + (look.decimal === ',' ? ',' : '.') + f
  return look.symbol.length > 1 ? `${body} ${look.symbol}` : look.decimal === ',' && look.symbol ? `${body} ${look.symbol}` : look.symbol + body
}
export function when(iso: string) {
  const d = new Date(iso), now = new Date()
  const t = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  const same = d.toDateString() === now.toDateString()
  return same ? `today, ${t}` : `${d.getDate()} ${M[d.getMonth()]}${d.getFullYear() === now.getFullYear() ? '' : ' ' + d.getFullYear()}, ${t}`
}
export const people = (n: number) => (n === 1 ? '1 customer' : `${num(n)} customers`)
export const some = (n: number, one: string, many: string) => `${num(n)} ${n === 1 ? one : many}`
