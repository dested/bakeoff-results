import { useSyncExternalStore } from 'react'
import { AppState, Platform } from 'react-native'
import Constants from 'expo-constants'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Network from 'expo-network'

export const web = Platform.OS === 'web'
export const film =
  web && typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('film') === '1'
const root = web
  ? ''
  : process.env.EXPO_PUBLIC_API_URL ||
    'http://' + (Constants.expoConfig?.hostUri?.split(':')[0] || 'localhost') + ':3000'
const key = film ? 'harbor-film' : 'harbor-v1'
export type Kind = 'home' | 'auto' | 'marine'
export type Report = { what: string; where: string; when: string; note: string }
export type Draft = Report & {
  id: string
  kind: Kind
  safe: string
  others: string
  who: string
  photos: string[]
  step: number
  readyToReview?: boolean
}
export type Claim = Draft & { filed: number; number?: number; arrived?: number }
export type Message = {
  id: string
  claim: string
  time: number
  text: string
  mine?: boolean
  photos?: string[]
  pending?: boolean
  first?: boolean
}
export type Receipt = { method: string; number: number; paid: number }
type State = {
  owner: string
  forced: boolean
  issue: number
  draft?: Draft
  claims: Claim[]
  messages: Message[]
  read: Record<string, number>
  receipt?: Receipt
  large: boolean
}
const uid = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)
export const newDraft = (): Draft => ({
  id: uid(),
  step: 0,
  kind: 'auto',
  what: '',
  when: new Date().toISOString(),
  where: '',
  safe: '',
  others: '',
  who: '',
  note: '',
  photos: [],
})
let data: State = {
  owner: uid(),
  forced: film,
  issue: Date.now(),
  claims: [],
  messages: [],
  read: {},
  large: false,
}
let connection = { offline: film, saveError: false }
const listeners = new Set<() => void>()
function emit() {
  listeners.forEach((f) => f())
}
function flag(p: Partial<typeof connection>) {
  connection = { ...connection, ...p }
  emit()
}
function subscribe(f: () => void) {
  listeners.add(f)
  return () => {
    listeners.delete(f)
  }
}
export const state = () => data
export const useData = () => useSyncExternalStore(subscribe, state, state)
const status = () => connection
export const useStatus = () => useSyncExternalStore(subscribe, status, status)
let lastWrite = Promise.resolve()
export function update(p: Partial<State>) {
  const next = { ...data, ...p }
  const serialized = JSON.stringify(next)
  try {
    if (web) localStorage.setItem(key, serialized)
    else
      lastWrite = lastWrite
        .then(() => AsyncStorage.setItem(key, serialized))
        .then(() => {
          if (connection.saveError) flag({ saveError: false })
        })
        .catch(() => flag({ saveError: true }))
    data = next
    if (web && connection.saveError) flag({ saveError: false })
    emit()
    return true
  } catch {
    flag({ saveError: true })
    return false
  }
}

// Keep large attachments out of draft writes. Only reference them after storage commits.
let photoDB: Promise<IDBDatabase> | undefined
async function photoStore() {
  if (!photoDB)
    photoDB = new Promise((resolve, reject) => {
      const req = indexedDB.open('harbor-attachments', 1)
      req.onupgradeneeded = () => req.result.createObjectStore('images')
      req.onerror = () => reject(req.error)
      req.onsuccess = () => resolve(req.result)
    })
  return photoDB
}
export async function saveImage(uri: string) {
  const id = 'image-' + uid()
  if (!web) await AsyncStorage.setItem(id, uri)
  else {
    const db = await photoStore()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('images', 'readwrite')
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error)
      tx.objectStore('images').put(uri, id)
    })
  }
  return id
}
export async function getImage(id: string): Promise<string> {
  if (!id.startsWith('image-')) return id
  if (!web) {
    const uri = await AsyncStorage.getItem(id)
    if (!uri) throw Error('Missing photo')
    return uri
  }
  const db = await photoStore()
  return new Promise((resolve, reject) => {
    const req = db.transaction('images').objectStore('images').get(id)
    req.onerror = () => reject(req.error)
    req.onsuccess = () => (req.result ? resolve(req.result) : reject(Error('Missing photo')))
  })
}
let reachable = true
const blocked = () => data.forced || !reachable
const pending = new Set<AbortController>()
async function request(path: string, body?: object) {
  if (blocked()) throw Error('Offline')
  const control = new AbortController()
  pending.add(control)
  const timer = setTimeout(() => control.abort(), 20000)
  try {
    const res = await fetch(root + '/api/' + path, {
      signal: control.signal,
      ...(body
        ? {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ owner: data.owner, ...body }),
          }
        : {}),
    })
    if (!res.ok) throw Error('Retry')
    const result = await res.json()
    if (!blocked() && connection.offline) flag({ offline: false })
    return result
  } catch (e) {
    flag({ offline: true })
    throw e
  } finally {
    pending.delete(control)
    clearTimeout(timer)
  }
}
export async function pay(method: string): Promise<Receipt | undefined> {
  const result = await request('payment', { method })
  if (result.declined) return
  update({ receipt: result })
  return result
}
let running = false,
  rerun = false
async function sync() {
  if (blocked()) return
  if (running) {
    rerun = true
    return
  }
  running = true
  try {
    await lastWrite
    if (connection.saveError) return
    for (const claim of data.claims.filter((c) => !c.arrived)) {
      const response = await request('claims', {
        ...claim,
        photos: await Promise.all(claim.photos.map(getImage)),
      })
      update({ claims: data.claims.map((c) => (c.id === claim.id ? { ...c, ...response } : c)) })
    }
    for (const m of data.messages.filter((m) => m.pending)) {
      await request('messages', {
        ...m,
        pending: false,
        photos: await Promise.all((m.photos || []).map(getImage)),
      })
      update({ messages: data.messages.map((t) => (t.id === m.id ? { ...t, pending: false } : t)) })
    }
    const replies: Message[] = await request('inbox?owner=' + data.owner)
    const additions = replies.filter((r) => !data.messages.some((m) => m.id === r.id))
    if (additions.length) update({ messages: [...data.messages, ...additions] })
  } catch {
    /* The next successful request resumes the same outbox. */
  } finally {
    running = false
    if (rerun) {
      rerun = false
      void sync()
    }
  }
}
function refresh() {
  flag({ offline: blocked() })
  if (blocked()) pending.forEach((c) => c.abort())
  else void sync()
}
function offline(on: boolean) {
  update({ forced: !!on })
  refresh()
}
export const waiting = () => data.claims.filter((c) => !c.arrived).length
export function startDraft() {
  if (!data.draft) update({ draft: newDraft() })
}
export function editDraft(p: Partial<Draft>, id?: string) {
  if (data.draft && (!id || data.draft.id === id)) update({ draft: { ...data.draft, ...p } })
}
export async function file(d: Draft) {
  if (data.claims.some((c) => c.id === d.id)) return d.id
  const c: Claim = { ...d, filed: Date.now() }
  if (!update({ claims: [c, ...data.claims], ...(data.draft?.id === d.id ? { draft: undefined } : {}) }))
    return
  await lastWrite
  if (connection.saveError) {
    // Keep the form open when the native write itself failed.
    data = { ...data, claims: data.claims.filter((v) => v.id !== d.id), draft: d }
    emit()
    return
  }
  void sync()
  return c.id
}
function report(r: Report) {
  return file({
    ...newDraft(),
    kind: /boat|hull/i.test(r.what) ? 'marine' : /home|roof|house/i.test(r.what) ? 'home' : 'auto',
    ...r,
  })
}
export function sendMessage(claim: string, text: string, photos: string[]) {
  const m: Message = { id: uid(), mine: true, pending: true, claim, time: Date.now(), text, photos }
  if (!update({ messages: [...data.messages, m] })) return false
  void sync()
  return true
}
export function thread(id: string) {
  return data.messages.filter((m) => m.claim === id).sort((a, b) => a.time - b.time)
}
export function unread(id: string) {
  return thread(id).some((m) => !m.mine && m.time > (data.read[id] || 0))
}
export function action(id: string) {
  const list = thread(id)
  if (id === 'roof') return !list.some((m) => m.mine && m.photos?.length)
  const question = list.find((m) => m.first)
  return !!question && !list.some((m) => m.mine && m.time >= question.time)
}
export function markRead(id: string) {
  if (unread(id)) update({ read: { ...data.read, [id]: Date.now() } })
}
declare global {
  interface Window {
    __app: { offline: typeof offline; report: typeof report; waiting: typeof waiting }
  }
}
let ready: Promise<void> | undefined
export function initialize() {
  return (ready ??= (async () => {
    try {
      const saved = web ? localStorage.getItem(key) : await AsyncStorage.getItem(key)
      if (saved && !film) data = JSON.parse(saved)
      update({})
    } catch {
      flag({ saveError: true })
    }
    if (web) {
      reachable = navigator.onLine
      window.__app = { offline, report, waiting }
      window.addEventListener('storage', (event) => {
        if (event.key !== key || !event.newValue || film) return
        const saved: State = JSON.parse(event.newValue)
        if (saved.owner !== data.owner) return
        const changed = saved.forced !== data.forced
        data = saved
        if (changed) refresh()
        else emit()
      })
      window.addEventListener('online', () => {
        reachable = true
        refresh()
      })
      window.addEventListener('offline', () => {
        reachable = false
        refresh()
      })
      if ('serviceWorker' in navigator && !__DEV__)
        navigator.serviceWorker.register('/sw.js').catch(() => {})
    } else
      Network.addNetworkStateListener((s) => {
        reachable = s.isConnected !== false
        refresh()
      })
    AppState.addEventListener('change', (s) => {
      if (s === 'active') void sync()
    })
    refresh()
    setInterval(() => {
      if (web || AppState.currentState === 'active') void sync()
    }, 2200)
  })())
}
