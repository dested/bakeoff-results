import { html, useEffect, useRef, useState } from '/lib/preact-htm.js'

export const ctx = { base: '' }
export const api = async (path, opts) => {
  const res = await fetch(ctx.base + path, opts)
  const text = await res.text()
  let body = null
  try { body = JSON.parse(text) } catch {}
  if (!res.ok && !body) throw new Error('HTTP ' + res.status)
  return { status: res.status, body }
}

export const money = (c) => '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const moneyShort = (c) => (c % 100 === 0 ? '$' + (c / 100).toLocaleString('en-US') : money(c))
export const pad = (n) => String(n).padStart(2, '0')
export const hms = (t) => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` }
export const hm = (t) => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}` }
export const dur = (ms) => {
  ms = Math.max(0, ms)
  const s = Math.floor(ms / 1000)
  if (s < 1) return 'under 1 s'
  if (s < 60) return `${s} s`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m} min ${pad(s % 60)} s`
  const h = Math.floor(m / 60)
  return `${h} h ${pad(m % 60)} min`
}
export const durShort = (ms) => {
  ms = Math.max(0, ms)
  const s = Math.floor(ms / 1000)
  if (s < 1) return '<1s'
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  return m < 60 ? `${m}m ${pad(s % 60)}s` : `${Math.floor(m / 60)}h ${pad(m % 60)}m`
}
export const ago = (ms) => (ms < 1500 ? 'just now' : `${dur(ms)} ago`)
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`

/** Where "now" is on the server, from the last answer we had. */
let skew = 0
export const noteServerTime = (serverNow) => { skew = serverNow - Date.now() }
export const serverNow = () => Date.now() + skew

export function navigate(href, replace) {
  if (location.pathname + location.search === href) return
  history[replace ? 'replaceState' : 'pushState']({}, '', href)
  window.dispatchEvent(new Event('navigate'))
  window.scrollTo(0, 0)
}
export function Link({ href, children, class: cls, title, ...rest }) {
  const go = (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    navigate(href)
  }
  return html`<a href=${ctx.film ? href : href} class=${cls} title=${title} onClick=${go} ...${rest}>${children}</a>`
}

/** Poll an endpoint; keeps the last good answer so a hiccup never blanks the page. */
export function usePoll(path, every = 1000) {
  const [state, setState] = useState({ data: null, error: null, at: 0 })
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    let timer
    let n = 0
    const go = async () => {
      const mine = ++n
      try {
        const r = await api(path)
        if (!alive.current || mine !== n) return
        if (r.body && r.body.now) noteServerTime(r.body.now)
        setState({ data: r.body, error: r.status >= 400 ? `HTTP ${r.status}` : null, at: Date.now() })
      } catch (e) {
        if (alive.current) setState((s) => ({ ...s, error: String(e.message || e) }))
      }
      if (alive.current) timer = setTimeout(go, every)
    }
    setState({ data: null, error: null, at: 0 })
    go()
    return () => { alive.current = false; clearTimeout(timer) }
  }, [path, every])
  return state
}

/** Re-render every so often, for things that count up. */
export function useTick(ms = 1000) {
  const [, set] = useState(0)
  useEffect(() => { const t = setInterval(() => set((n) => n + 1), ms); return () => clearInterval(t) }, [ms])
}

export function useRoute() {
  const [, set] = useState(0)
  useEffect(() => {
    const f = () => set((n) => n + 1)
    window.addEventListener('navigate', f)
    window.addEventListener('popstate', f)
    return () => { window.removeEventListener('navigate', f); window.removeEventListener('popstate', f) }
  }, [])
  return { path: location.pathname, query: new URLSearchParams(location.search) }
}

export function uuid() {
  try { return crypto.randomUUID() } catch { return 'k-' + Math.random().toString(36).slice(2) + Date.now().toString(36) }
}
