import AsyncStorage from '@react-native-async-storage/async-storage'
import { useLocalSearchParams } from 'expo-router'
import React, { useEffect, useRef, useState } from 'react'
import { AppState, BackHandler, KeyboardAvoidingView, Platform, View, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { gold, ink, mint, paper, white } from '../src/Bench'
import { names } from '../src/Faces'
import { Charges, Exhibit, Suspects } from '../src/File'
import { Film } from '../src/Film'
import { Home, Tabs } from '../src/Home'
import { Icon } from '../src/Icons'
import { State, Suit, available, crimes, goal, guilty, initial, makeCase, newDispute, number } from '../src/law'
import { Profile, Records } from '../src/Records'
import { Reveal, night } from '../src/Reveal'
import { Appeal, SentenceList, Serve, Served, Verdict } from '../src/Serve'
import { Share } from '../src/Share'
import { fx, silence } from '../src/sound'
import { Trial } from '../src/Trial'
import { Action, Bar, Pop, Round, Sheet, T, center, gap } from '../src/ui'
const key = 'petty.court.v1'
type Screen =
  | 'tabs'
  | 'pick'
  | 'charge'
  | 'proof'
  | 'case'
  | 'reveal'
  | 'verdict'
  | 'appeal'
  | 'serve'
  | 'done'
  | 'share'
  | 'profile'
type Modal = '' | 'help' | 'truce'
function incoming(s: State, by = 1 + (s.serial % 8), what = (s.serial + 2) % 8) {
  if (s.peace || s.cases.some((c) => c.who === 0 && !c.cleared && !c.read)) return s
  const last = s.cases.find((p) => p.read && p.who !== 0 && p.votes.some((v) => !v.id && v.guilty))
  if (last && s.serial % 2 === 1) by = last.who
  const c = makeCase(s.serial + 1, by, 0, what)
  if (last && last.who === by)
    c.proof = { note: 'You voted me guilty on ' + number(last.id) + '. Anyway… ' + crimes[what].proof }
  return { ...s, serial: c.id, last: c.at, cases: [c, ...s.cases] }
}
function counter(s: State, c: Suit) {
  if (
    s.peace ||
    c.by !== 0 ||
    c.manual ||
    s.cases.filter((i) => !i.read && !i.cleared && i.who === 0).length >= 2 ||
    s.cases.some((i) => i.by === c.who && i.who === 0 && Date.now() - i.at < 3600000)
  )
    return s
  const reply = makeCase(s.serial + 1, c.who, 0, (c.what + 4) % 8)
  reply.proof = {
    note:
      `Funny how you had time to file ${number(c.id)}. ` +
      [
        'My fries are gone.',
        'Still waiting outside.',
        'My battery is at 1%.',
        'I see you watched ahead.',
        'Still waiting for a text back.',
        'But you can’t skip one song?',
        'I’m still cold.',
        'I want my discount.',
      ][reply.what],
  }
  return { ...s, serial: reply.id, last: reply.at, cases: [reply, ...s.cases] }
}
export default function Index() {
  const params = useLocalSearchParams<{ film?: string }>()
  const film = params.film === '1'
  const size = useWindowDimensions(),
    w = Math.min(520, size.width)
  const safe = useSafeAreaInsets()
  const [state, update] = useState<State>(initial)
  const [ready, boot] = useState(false)
  const [stack, stackSet] = useState<Screen[]>(['tabs'])
  const screen = stack[stack.length - 1]
  const [tab, select] = useState(0)
  const [who, pick] = useState(0),
    [what, choose] = useState(0)
  const [caseId, setCase] = useState(129)
  const [profile, setProfile] = useState(0)
  const [modal, setModal] = useState<Modal>('')
  const [notice, snooze] = useState(false)
  const [toast, show] = useState('')
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  function info(msg: string) {
    if (toastTimer.current) clearTimeout(toastTimer.current)
    show(msg)
    toastTimer.current = setTimeout(() => show(''), 2350)
  }
  useEffect(() => {
    if (film) {
      boot(true)
      return
    }
    AsyncStorage.getItem(key)
      .then((v) => {
        if (v) {
          const s: State = JSON.parse(v)
          silence(s.quiet)
          update(Date.now() - s.last > 3600000 ? incoming(s) : s)
        }
      })
      .catch(() => info('Couldn’t open local records. Starting a fresh session.'))
      .finally(() => boot(true))
  }, [])
  useEffect(() => {
    if (!ready || film) return
    AsyncStorage.setItem(key, JSON.stringify(state)).catch(() =>
      info('Storage full. This session may not save.'),
    )
  }, [state, ready])
  useEffect(() => {
    if (!ready || film) return
    const wake = () => update((s) => (Date.now() - s.last > 240000 ? incoming(s) : s))
    const timer = setInterval(wake, 60000)
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') wake()
    })
    return () => {
      clearInterval(timer)
      sub.remove()
    }
  }, [ready])
  const c = state.cases.find((d) => d.id === caseId)!
  const owed = state.cases.filter((i) => i.read && !i.done && !i.cleared && guilty(i)).length
  const push = (s: Screen) => {
    stackSet((st) => [...st, s])
    show('')
  }
  const back = () => {
    show('')
    if (modal) setModal('')
    else if (stack.length > 1 && screen !== 'reveal' && screen !== 'appeal') stackSet((st) => st.slice(0, -1))
  }
  const home = () => {
    stackSet(['tabs'])
    select(0)
  }
  const open = (d: Suit) => {
    if (!d.who && !d.plea) fx('summons')
    setCase(d.id)
    push(d.read ? 'verdict' : d.sealed ? 'reveal' : 'case')
  }
  const patch = (v: Partial<Suit>) =>
    update((s) => ({ ...s, cases: s.cases.map((i) => (i.id === caseId ? { ...i, ...v } : i)) }))
  useEffect(() => {
    const b = BackHandler.addEventListener('hardwareBackPress', () => {
      if (modal || stack.length > 1) {
        back()
        return true
      }
      if (tab) {
        select(0)
        return true
      }
      return false
    })
    return () => b.remove()
  })
  function seal(v: Partial<Suit>, reply = false) {
    update((s) => {
      const next = { ...s, cases: s.cases.map((i) => (i.id === caseId ? { ...i, ...v } : i)) }
      return reply ? counter(next, c) : v.read && c.by !== 0 ? newDispute(next) : next
    })
  }
  function toggle() {
    const quiet = !state.quiet
    silence(quiet)
    update({ ...state, quiet })
    if (!quiet) fx('note3')
  }
  useEffect(() => {
    if (!ready || film || screen !== 'tabs' || tab !== 0 || notice) return
    const due = state.cases.find((i) => i.read && !i.done && !i.cleared && guilty(i))
    if (!due) return
    const timer = setTimeout(() => {
      info(
        names[due.by] +
          ' is still waiting. ' +
          (goal(due) - (due.served || 0)) +
          ' ' +
          crimes[due.what].item +
          ' left in Sentences.',
      )
      snooze(true)
    }, 12000)
    return () => clearTimeout(timer)
  }, [ready, screen, tab, notice, state.cases])
  if (!ready) return null
  const bg =
    screen === 'reveal'
      ? night
      : (screen === 'tabs' && !tab) || screen === 'appeal'
        ? gold
        : screen === 'done'
          ? mint
          : paper
  const header = (title: string, right?: React.ReactNode) => <Bar title={title} back={back} right={right} />
  function renderScreen() {
    switch (screen) {
      case 'tabs':
        return (
          <>
            {tab === 0 ? (
              <Home
                state={state}
                w={w}
                open={open}
                file={() => {
                  if (!film) fx('theme')
                  push('pick')
                }}
                help={() => setModal('help')}
                sound={toggle}
                judge={() =>
                  info(
                    ['Judge Meow demands snacks.', 'Order! And a side of fries.', 'The court will now nap.'][
                      film ? 1 : Math.floor(Math.random() * 3)
                    ],
                  )
                }
              />
            ) : tab === 1 ? (
              <SentenceList state={state} open={open} home={home} />
            ) : (
              <Records
                state={state}
                open={open}
                show={(i) => {
                  setProfile(i)
                  push('profile')
                }}
              />
            )}
            <Tabs selected={tab} set={select} owed={owed} />
          </>
        )
      case 'profile':
        return (
          <>
            {header('Court records')}
            <Profile
              state={state}
              id={profile}
              open={open}
              block={() =>
                update(
                  profile === 0
                    ? { ...state, peace: !state.peace }
                    : {
                        ...state,
                        blocked: state.blocked.includes(profile)
                          ? state.blocked.filter((i) => i !== profile)
                          : [...state.blocked, profile],
                      },
                )
              }
            />
          </>
        )
      case 'pick':
        return (
          <>
            {header('File a case')}
            <Suspects
              w={w}
              state={state}
              info={info}
              pick={(id) => {
                pick(id)
                push('charge')
              }}
            />
          </>
        )
      case 'charge':
        return (
          <>
            {header('The charge')}
            <Charges
              who={who}
              choose={(i) => {
                choose(i)
                push('proof')
              }}
            />
          </>
        )
      case 'proof':
        return (
          <>
            {header('The evidence')}
            <Exhibit
              who={who}
              what={what}
              info={info}
              send={(proof, manual) => {
                if (!available(state, who)) {
                  info('This friend is taking a breather.')
                  return
                }
                const d = makeCase(state.serial + 1, 0, who, what, proof, manual)
                setCase(d.id)
                update({ ...state, serial: d.id, cases: [d, ...state.cases] })
                stackSet(['tabs', 'case'])
              }}
            />
          </>
        )
      case 'case':
        return (
          <>
            {header(
              'Case ' + number(c.id),
              <Round icon="shield" label="Call a truce" on={() => setModal('truce')} />,
            )}
            <Trial
              state={state}
              c={c}
              patch={patch}
              reveal={() => {
                patch({ proof: {}, sealed: true })
                stackSet(['tabs', 'reveal'])
              }}
              drop={() => setModal('truce')}
            />
          </>
        )
      case 'reveal':
        return (
          <Reveal
            c={c}
            w={w}
            finish={() => {
              seal({ proof: {}, read: true }, !guilty(c))
              stackSet(['tabs', 'verdict'])
            }}
          />
        )
      case 'verdict':
        return (
          <>
            {header('Ruling ' + number(c.id))}
            <Verdict
              c={c}
              home={home}
              share={() => push('share')}
              serve={() => push('serve')}
              appeal={() => {
                patch({ appeal: Math.random() < 0.5 ? 'doubled' : 'won' })
                push('appeal')
              }}
            />
          </>
        )
      case 'appeal':
        return <Appeal won={c.appeal === 'won'} next={() => stackSet((st) => st.slice(0, -1))} />
      case 'serve':
        return (
          <>
            {header('Sentence ' + number(c.id))}
            <Serve
              c={c}
              w={w}
              patch={patch}
              done={() => {
                seal({ done: true, served: goal(c) }, true)
                stackSet(['tabs', 'done'])
              }}
            />
          </>
        )
      case 'done':
        return <Served c={c} share={() => push('share')} home={home} />
      case 'share':
        return (
          <>
            {header('Verdict card')}
            <Share c={c} info={info} />
          </>
        )
    }
  }
  return (
    <View style={[center, { backgroundColor: '#31283b', flex: 1 }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1, width: w, backgroundColor: bg, paddingTop: safe.top, overflow: 'hidden' }}
      >
        <Pop key={screen} slide style={{ flex: 1, backgroundColor: screen === 'tabs' ? paper : bg }}>
          {renderScreen()}
        </Pop>
        {modal === 'truce' && (
          <Sheet title="Call a truce?" close={back}>
            <T>
              Either side can stop the trial. The case disappears, evidence included. No verdict, no hard
              feelings.
            </T>
            <Action
              icon="heart"
              bg={mint}
              on={() => {
                update((s) => ({ ...s, cases: s.cases.filter((i) => i.id !== caseId) }))
                setModal('')
                home()
                info('Truce called. Case erased.')
              }}
            >
              End & erase case
            </Action>
            <Action compact bg={white} on={back}>
              Resume trial
            </Action>
          </Sheet>
        )}
        {modal === 'help' && (
          <Sheet title="House rules" close={back}>
            <T f="Black" n={19}>
              Judge the crime. Love the criminal.
            </T>
            <T f="Body">
              File against a character. The crew plays along automatically, or switch on Pass phone to let
              friends plead and vote in person.
            </T>
            <T f="Body">
              Use pretend names and consensual evidence only. No targeting strangers, public comments or
              dogpiling. A friend gets one case from you at a time, then a breather.
            </T>
            <View style={gap(12)}>
              <Icon name="shield" size={28} />
              <T style={{ flex: 1 }}>
                Tap the shield in a trial to stop it and erase the case. No explanation needed.
              </T>
            </View>
            <T f="Body">
              Only this device keeps records. Evidence is erased after the trial. Share cards include only the
              cartoon cast and the ruling.
            </T>
            <T f="Body">
              Put any character off limits from their record. Stop incoming charges against you here.
            </T>
            <Action
              bg={state.peace ? gold : mint}
              icon="shield"
              on={() => {
                update({ ...state, peace: !state.peace })
                setModal('')
                info(state.peace ? 'Open for charges.' : 'You’re off limits.')
              }}
            >
              {state.peace ? 'Allow charges against me' : 'Make me off limits'}
            </Action>
            <Action compact bg={white} on={back}>
              Understood, Your Honor
            </Action>
          </Sheet>
        )}
        {!!toast && (
          <View
            pointerEvents="none"
            style={[center, { position: 'absolute', bottom: 95, left: 20, right: 20 }]}
          >
            <Pop style={{ backgroundColor: ink, paddingVertical: 13, paddingHorizontal: 18, borderRadius: 15 }}>
              <T n={15} c={white} align="center">
                {toast}
              </T>
            </Pop>
          </View>
        )}
        {film && <Film />}
      </KeyboardAvoidingView>
    </View>
  )
}
