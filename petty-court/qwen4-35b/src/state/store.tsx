import AsyncStorage from '@react-native-async-storage/async-storage'
import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef } from 'react'
import { CHARGE_BY_ID } from '../data/crimes'
import { CREW, ME, byId } from '../data/crew'
import { APPEAL_LINES, JURY_LINES, type AppealKind } from '../data/lines'
import { caseNo, hashStr, mulberry32, pick, pickN } from '../lib/rng'

export type Evidence =
  | { kind: 'photo'; scene: string; caption: string }
  | { kind: 'drawing'; strokes: number[][][]; caption: string }
  | { kind: 'sentence'; text: string; caption: string }

export type Vote = { id: string; vote: 'guilty' | 'not guilty'; comment: string }

export type SentenceState = { text: string; steps: { text: string; done: boolean }[]; served: boolean }

export type CourtCase = {
  id: string
  no: string
  filedBy: string
  against: string
  chargeId: string
  evidence?: Evidence
  status: 'filed' | 'plea' | 'jury' | 'verdict' | 'sentence' | 'served' | 'dropped'
  createdAt: number
  pleaText?: string
  jury?: Vote[]
  verdict?: 'guilty' | 'not guilty'
  sentence?: SentenceState
  appeal?: { kind: AppealKind; text: string }
  madeUp?: boolean
  seed: number
}

export type State = {
  ready: boolean
  cases: CourtCase[]
  grudge: Record<string, number>
  counter: number
}

type Action =
  | { type: 'hydrate'; state: State }
  | { type: 'file'; caseData: CourtCase }
  | { type: 'plea'; id: string; text: string }
  | { type: 'jury'; id: string; votes: Vote[] }
  | { type: 'verdict'; id: string; verdict: 'guilty' | 'not guilty'; sentence?: SentenceState }
  | { type: 'step'; id: string; index: number }
  | { type: 'serve'; id: string }
  | { type: 'appeal'; id: string; kind: AppealKind; text: string; sentence: SentenceState }
  | { type: 'drop'; id: string; madeUp: boolean }

const KEY = 'petty-court-v3'

export const grudgeKey = (from: string, to: string) => `${from}>${to}`

const emptyState: State = { ready: false, cases: [], grudge: {}, counter: 0 }

function bumpGrudge(g: Record<string, number>, from: string, to: string, delta: number) {
  const k = grudgeKey(from, to)
  const v = Math.max(0, (g[k] ?? 0) + delta)
  return { ...g, [k]: v }
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'hydrate':
      return action.state
    case 'file':
      return { ...state, cases: [action.caseData, ...state.cases], counter: state.counter + 1 }
    case 'plea':
      return { ...state, cases: state.cases.map((c) => (c.id === action.id ? { ...c, pleaText: action.text, status: 'plea' } : c)) }
    case 'jury':
      return { ...state, cases: state.cases.map((c) => (c.id === action.id ? { ...c, jury: action.votes, status: 'jury' } : c)) }
    case 'verdict': {
      let grudge = state.grudge
      if (action.verdict === 'guilty') {
        const c = state.cases.find((x) => x.id === action.id)
        if (c) {
          grudge = bumpGrudge(grudge, c.against, c.filedBy, 1)
          grudge = bumpGrudge(grudge, c.filedBy, c.against, 1)
        }
      }
      return {
        ...state,
        grudge,
        cases: state.cases.map((c) =>
          c.id === action.id
            ? { ...c, verdict: action.verdict, sentence: action.sentence, status: action.verdict === 'guilty' ? 'sentence' : 'verdict' }
            : c
        ),
      }
    }
    case 'step':
      return {
        ...state,
        cases: state.cases.map((c) => {
          if (c.id !== action.id || !c.sentence) return c
          const steps = c.sentence.steps.map((s, i) => (i === action.index ? { ...s, done: true } : s))
          return { ...c, sentence: { ...c.sentence, steps } }
        }),
      }
    case 'serve': {
      const c = state.cases.find((x) => x.id === action.id)
      let grudge = state.grudge
      if (c) {
        grudge = bumpGrudge(grudge, c.against, c.filedBy, -2)
        grudge = bumpGrudge(grudge, c.filedBy, c.against, -2)
      }
      return {
        ...state,
        grudge,
        cases: state.cases.map((x) => (x.id === action.id && x.sentence ? { ...x, sentence: { ...x.sentence, served: true }, status: 'served' } : x)),
      }
    }
    case 'appeal':
      return {
        ...state,
        cases: state.cases.map((c) => (c.id === action.id ? { ...c, appeal: { kind: action.kind, text: action.text }, sentence: action.sentence } : c)),
      }
    case 'drop': {
      const c = state.cases.find((x) => x.id === action.id)
      let grudge = state.grudge
      if (c && action.madeUp) {
        grudge = { ...grudge, [grudgeKey(c.against, c.filedBy)]: 0, [grudgeKey(c.filedBy, c.against)]: 0 }
      }
      return { ...state, grudge, cases: state.cases.map((x) => (x.id === action.id ? { ...x, madeUp: action.madeUp, status: 'dropped' } : x)) }
    }
    default:
      return state
  }
}

export function juryFor(c: CourtCase): string[] {
  const rnd = mulberry32(c.seed ^ 0x9e3779b9)
  const accused = c.against
  const complainant = c.filedBy
  const pool = CREW.filter((f) => f.id !== accused).map((f) => f.id)
  const preferred = pool.filter((id) => id !== complainant)
  const chosen = pickN(preferred, 5, rnd)
  if (chosen.length < 5) {
    for (const id of pool) {
      if (chosen.length >= 5) break
      if (!chosen.includes(id)) chosen.push(id)
    }
  }
  return chosen
}

export function computeVotes(c: CourtCase, grudge: Record<string, number>): Vote[] {
  const rnd = mulberry32(c.seed ^ 0x51ed270b)
  const jurors = juryFor(c)
  const charge = CHARGE_BY_ID[c.chargeId]
  const evidenceStrength =
    c.evidence?.kind === 'sentence' ? 0.1 : c.evidence?.kind === 'photo' ? 0.06 : c.evidence?.kind === 'drawing' ? 0.04 : 0
  return jurors.map((id) => {
    const f = byId(id)!
    const style = f.juror.style
    const lines = JURY_LINES[style] ?? JURY_LINES.dry
    let score = f.juror.bias
    score += (grudge[grudgeKey(id, c.against)] ?? 0) * 0.07
    score += (grudge[grudgeKey(id, c.filedBy)] ?? 0) * -0.03
    if (c.filedBy === ME) score += 0.04
    score += evidenceStrength
    score += (rnd() - 0.5) * 0.3
    const vote: 'guilty' | 'not guilty' = score > 0.5 ? 'guilty' : 'not guilty'
    const pool = vote === 'guilty' ? lines.guilty : lines.notGuilty
    let comment = pick(pool, rnd)
    if (rnd() > 0.5 && charge) comment = comment + ' ' + pick(charge.jabs, rnd)
    return { id, vote, comment }
  })
}

export function chooseSentence(c: CourtCase, priorCount: number, grudgeLevel: number): SentenceState {
  const charge = CHARGE_BY_ID[c.chargeId]
  if (!charge) return { text: 'Nothing. The Bench is embarrassed.', steps: [{ text: 'Do nothing', done: false }, { text: 'Accept it', done: false }], served: false }
  const options = charge.sentences
  const scored = options.map((s) => {
    let w = s.weight
    if (priorCount > 1) w += 1
    if (grudgeLevel > 1) w += 0.5
    if (c.evidence) w += 0.4
    return { s, w }
  })
  scored.sort((a, b) => b.w - a.w)
  const best = scored[0].s
  return { text: best.text, steps: best.steps.map((t) => ({ text: t, done: false })), served: false }
}

export function pickAppeal(c: CourtCase): AppealKind {
  const rnd = mulberry32(c.seed ^ 0x77aa31)
  const r = rnd()
  if (r < 0.26) return 'granted'
  if (r < 0.68) return 'denied'
  return 'backfire'
}

function makeCase(partial: Partial<CourtCase> & { filedBy: string; against: string; chargeId: string }): CourtCase {
  const seed = hashStr(partial.chargeId + partial.filedBy + partial.against + String(partial.createdAt ?? Date.now()) + String(Math.random()))
  return {
    id: 'c' + seed.toString(36),
    no: caseNo(Math.abs(seed) % 8999),
    seed,
    createdAt: partial.createdAt ?? Date.now(),
    status: partial.status ?? 'filed',
    filedBy: partial.filedBy,
    against: partial.against,
    chargeId: partial.chargeId,
    evidence: partial.evidence,
    pleaText: partial.pleaText,
    jury: partial.jury,
    verdict: partial.verdict,
    sentence: partial.sentence,
    appeal: partial.appeal,
    madeUp: partial.madeUp,
  }
}

function seedState(): State {
  const now = Date.now()
  const day = 86400000
  const cases: CourtCase[] = [
    makeCase({
      filedBy: 'dev',
      against: ME,
      chargeId: 'k',
      evidence: { kind: 'sentence', text: 'She replied "k." to a paragraph about her dad.', caption: 'Exhibit A' },
      status: 'filed',
      createdAt: now - day * 0.2,
    }),
    makeCase({
      filedBy: 'mara',
      against: ME,
      chargeId: 'should',
      evidence: { kind: 'drawing', strokes: [], caption: 'A calendar with nothing in it' },
      status: 'filed',
      createdAt: now - day * 1.1,
    }),
    makeCase({
      filedBy: ME,
      against: 'toby',
      chargeId: 'fridge',
      evidence: { kind: 'photo', scene: 'fridge', caption: 'The shelf, after' },
      status: 'served',
      createdAt: now - day * 4,
      pleaText: 'It was an upgrade. I stand by the note.',
      jury: [
        { id: 'priya', vote: 'guilty', comment: 'Guilty. Next.' },
        { id: 'sana', vote: 'guilty', comment: 'Guilty. As a citizen, I am concerned.' },
        { id: 'ben', vote: 'not guilty', comment: 'Not guilty. He meant well. He always means well.' },
        { id: 'cleo', vote: 'guilty', comment: 'Guilty. I have photos.' },
        { id: 'rue', vote: 'guilty', comment: 'Guilty. Obviously.' },
      ],
      verdict: 'guilty',
      sentence: {
        text: 'Replace the meal, and the note, and one additional snack for the shelf.',
        steps: [
          { text: 'Buy the replacement', done: true },
          { text: 'Write a better note', done: true },
          { text: 'Restock the shelf', done: true },
        ],
        served: true,
      },
    }),
    makeCase({
      filedBy: 'gus',
      against: ME,
      chargeId: 'late',
      status: 'dropped',
      madeUp: true,
      createdAt: now - day * 6,
    }),
  ]
  const grudge: Record<string, number> = {
    [grudgeKey('mara', ME)]: 2,
    [grudgeKey('dev', ME)]: 3,
    [grudgeKey('priya', ME)]: 1,
    [grudgeKey('toby', ME)]: 1,
    [grudgeKey('gus', ME)]: 2,
    [grudgeKey(ME, 'dev')]: 3,
    [grudgeKey(ME, 'toby')]: 2,
    [grudgeKey(ME, 'gus')]: 1,
    [grudgeKey(ME, 'mara')]: 1,
  }
  return { ready: true, cases, grudge, counter: cases.length }
}

type Ctx = {
  state: State
  fileCase: (input: { against: string; chargeId: string; evidence?: Evidence; filedBy?: string }) => CourtCase
  setPlea: (id: string, text: string) => void
  runJury: (id: string) => Vote[]
  decide: (id: string) => { verdict: 'guilty' | 'not guilty'; sentence?: SentenceState } | null
  serveStep: (id: string, index: number) => void
  markServed: (id: string) => void
  appealCase: (id: string) => { kind: AppealKind; text: string; sentence: SentenceState } | null
  dropCase: (id: string, madeUp: boolean) => void
  grudgeBetween: (from: string, to: string) => number
  statsFor: (who: string) => { filed: number; against: number; won: number; lost: number; served: number; grudges: number }
  reset: () => void
  incoming: CourtCase[]
  mine: CourtCase[]
}

const CourtCtx = createContext<Ctx | null>(null)

export function CourtProvider({ children, filmMode = false }: { children: React.ReactNode; filmMode?: boolean }) {
  const [state, dispatch] = useReducer(reducer, emptyState)
  const loaded = useRef(false)

  useEffect(() => {
    if (loaded.current) return
    loaded.current = true
    let cancelled = false
    ;(async () => {
      if (filmMode) {
        if (!cancelled) dispatch({ type: 'hydrate', state: seedState() })
        return
      }
      try {
        const raw = await AsyncStorage.getItem(KEY)
        if (cancelled) return
        if (raw) {
          const parsed = JSON.parse(raw) as State
          dispatch({ type: 'hydrate', state: { ...parsed, ready: true } })
        } else {
          dispatch({ type: 'hydrate', state: seedState() })
        }
      } catch {
        if (!cancelled) dispatch({ type: 'hydrate', state: seedState() })
      }
    })()
    return () => {
      cancelled = true
    }
  }, [filmMode])

  useEffect(() => {
    if (!state.ready || filmMode) return
    const t = setTimeout(() => {
      AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {})
    }, 200)
    return () => clearTimeout(t)
  }, [state, filmMode])

  const fileCase = useCallback<Ctx['fileCase']>(
    (input) => {
      const c = makeCase({
        filedBy: input.filedBy ?? ME,
        against: input.against,
        chargeId: input.chargeId,
        evidence: input.evidence,
      })
      dispatch({ type: 'file', caseData: c })
      return c
    },
    []
  )

  const setPlea = useCallback((id: string, text: string) => dispatch({ type: 'plea', id, text }), [])

  const runJury = useCallback(
    (id: string) => {
      const c = state.cases.find((x) => x.id === id)
      if (!c) return []
      const votes = computeVotes(c, state.grudge)
      dispatch({ type: 'jury', id, votes })
      return votes
    },
    [state.cases, state.grudge]
  )

  const decide = useCallback<Ctx['decide']>(
    (id) => {
      const c = state.cases.find((x) => x.id === id)
      if (!c || !c.jury) return null
      const guiltyCount = c.jury.filter((v) => v.vote === 'guilty').length
      const verdict = guiltyCount * 2 > c.jury.length ? 'guilty' : 'not guilty'
      const prior = state.cases.filter((x) => x.against === c.against && x.verdict === 'guilty' && x.id !== c.id).length
      const sentence =
        verdict === 'guilty' ? chooseSentence(c, prior, state.grudge[grudgeKey(c.filedBy, c.against)] ?? 0) : undefined
      dispatch({ type: 'verdict', id, verdict, sentence })
      return { verdict, sentence }
    },
    [state.cases, state.grudge]
  )

  const serveStep = useCallback((id: string, index: number) => dispatch({ type: 'step', id, index }), [])
  const markServed = useCallback((id: string) => dispatch({ type: 'serve', id }), [])

  const appealCase = useCallback<Ctx['appealCase']>(
    (id) => {
      const c = state.cases.find((x) => x.id === id)
      if (!c || !c.sentence || c.verdict !== 'guilty') return null
      const kind = pickAppeal(c)
      const lines = APPEAL_LINES[kind]
      let steps = c.sentence.steps.slice()
      if (kind === 'granted' && steps.length > 1) steps = steps.slice(0, steps.length - 1)
      if (kind === 'denied') steps = [...steps, { text: 'One additional step, for the audacity of asking', done: false }]
      if (kind === 'backfire') steps = [...steps, ...steps.map((s) => ({ ...s, text: s.text + ' — again, by order of the Bench', done: false }))]
      const sentence: SentenceState = { text: c.sentence.text, steps, served: false }
      dispatch({ type: 'appeal', id, kind, text: lines.bench, sentence })
      return { kind, text: lines.bench, sentence }
    },
    [state.cases]
  )

  const dropCase = useCallback((id: string, madeUp: boolean) => dispatch({ type: 'drop', id, madeUp }), [])

  const grudgeBetween = useCallback((from: string, to: string) => state.grudge[grudgeKey(from, to)] ?? 0, [state.grudge])

  const statsFor = useCallback<Ctx['statsFor']>(
    (who) => {
      const filed = state.cases.filter((c) => c.filedBy === who && c.status !== 'dropped').length
      const against = state.cases.filter((c) => c.against === who && c.status !== 'dropped').length
      const won = state.cases.filter((c) => (c.filedBy === who && c.verdict === 'guilty') || (c.filedBy !== ME && c.against === who && c.verdict === 'not guilty')).length
      const lost = state.cases.filter((c) => (c.filedBy === who && c.verdict === 'not guilty') || (c.filedBy !== ME && c.against === who && c.verdict === 'guilty')).length
      const served = state.cases.filter((c) => c.sentence?.served && (c.against === who || c.filedBy === who)).length
      const grudges = Object.entries(state.grudge).filter(([k, v]) => k.startsWith(who + '>') && v > 0).length
      return { filed, against, won, lost, served, grudges }
    },
    [state.cases, state.grudge]
  )

  const reset = useCallback(() => dispatch({ type: 'hydrate', state: seedState() }), [])

  const incoming = useMemo(
    () => state.cases.filter((c) => c.against === ME && c.status !== 'dropped' && c.status !== 'served'),
    [state.cases]
  )
  const mine = useMemo(() => state.cases.filter((c) => c.filedBy === ME && c.status !== 'dropped'), [state.cases])

  const value: Ctx = {
    state,
    fileCase,
    setPlea,
    runJury,
    decide,
    serveStep,
    markServed,
    appealCase,
    dropCase,
    grudgeBetween,
    statsFor,
    reset,
    incoming,
    mine,
  }

  return <CourtCtx.Provider value={value}>{children}</CourtCtx.Provider>
}

export function useCourt() {
  const c = useContext(CourtCtx)
  if (!c) throw new Error('useCourt outside provider')
  return c
}

export function useCase(id: string | undefined) {
  const { state } = useCourt()
  return state.cases.find((c) => c.id === id)
}