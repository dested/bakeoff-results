import { useState } from 'react'
import { View } from 'react-native'
import { gold, ink, mint, white } from './Bench'
import { Face, colors, ids, names } from './Faces'
import { CaseTile } from './Home'
import { Icon } from './Icons'
import { State, Suit, bios, crimes, guilty, labels, number, rivals } from './law'
import { Action, Head, Label, Page, Pill, Plate, Sheet, T, Tap, center, edge, gap, row, shade } from './ui'

export function Records({
  state,
  show,
  open,
}: {
  state: State
  show: (i: number) => void
  open: (c: Suit) => void
}) {
  const [all, filter] = useState(false)
  const visible = state.cases.filter((c) => !c.cleared)
  const logs = visible.filter((c) => c.read)
  const feud = ids.map((i) => ({ i, r: rivals(visible, i)[0] })).sort((a, b) => b.r.n - a.r.n)[0]
  const latest = logs[0]
  return (
    <Page>
      <Head n={34}>Court records</Head>
      <View style={gap(10)}>
        {['The crew', 'Case book'].map((s, i) => (
          <View key={i} style={{ flex: 1 }}>
            <Tap
              id={i ? 'log' : 'crew'}
              style={[edge, center, { backgroundColor: all === !!i ? ink : white, padding: 11 }]}
              on={() => filter(!!i)}
            >
              <T c={all === !!i ? white : ink}>{s}</T>
            </Tap>
          </View>
        ))}
      </View>
      {all ? (
        <>
          <Label>{logs.length} closed cases</Label>
          {logs.map((c) => (
            <CaseTile key={c.id} c={c} on={() => open(c)} />
          ))}
        </>
      ) : (
        <>
          <Tap on={() => show(feud.i)} flat>
            <Plate bg={gold} style={{ padding: 16, gap: 10 }}>
              <View style={[row, { justifyContent: 'space-between' }]}>
                <Label>Longest grudge</Label>
                <Icon name="arrow" />
              </View>
              <View style={gap(12)}>
                <View style={row}>
                  <Face id={feud.i} size={58} />
                  <View style={{ marginLeft: -10 }}>
                    <Face id={feud.r.i} size={58} />
                  </View>
                </View>
                <View style={{ flex: 1 }}>
                  <Head n={19}>
                    {names[feud.i]} vs. {names[feud.r.i]}
                  </Head>
                  <T n={14}>{feud.r.n} filings. A whole franchise.</T>
                </View>
              </View>
            </Plate>
          </Tap>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 14 }}>
            {ids.map((id) => {
              const cases = logs.filter((c) => c.who === id)
              return (
                <View key={id} style={{ width: '31.5%' }}>
                  <Tap id={'friend' + id} on={() => show(id)}>
                    <Plate
                      style={[center, { paddingVertical: 11, gap: 5 }]}
                      depth={2}
                      r={16}
                      bg={latest?.who === id ? '#ffe1af' : white}
                    >
                      <Face id={id} size={70} />
                      <T f="Black" n={17}>
                        {names[id]}
                      </T>
                      <T c={shade} n={13}>
                        {state.blocked.includes(id) ? 'Off limits' : cases.length + ' cases'}
                      </T>
                    </Plate>
                  </Tap>
                </View>
              )
            })}
          </View>
          <T c={shade} n={14} align="center">
            Tap a face for their file and friendship settings.
          </T>
        </>
      )}
    </Page>
  )
}
export function Profile({
  state,
  id,
  open,
  block,
}: {
  state: State
  id: number
  open: (c: Suit) => void
  block: () => void
}) {
  const cases = state.cases.filter((c) => !c.cleared && (c.by === id || c.who === id))
  const charged = cases.filter((c) => c.who === id && c.read)
  const convicted = charged.filter(guilty)
  const voted = state.cases
    .filter((c) => !c.cleared && c.read)
    .flatMap((c) => c.votes.filter((v) => v.id === id))
  const r = rivals(cases, id)[0],
    rival = names[r.i]
  const [settings, edit] = useState(false)
  const isOff = id === 0 ? state.peace : state.blocked.includes(id)
  const titles = [
    'Potato bandit',
    'Time optimist',
    'Cable collector',
    'Season skipper',
    'Phantom texter',
    'Repeat remixer',
    'Duvet goblin',
    'Coupon baron',
    'Certified goof',
  ]
  const top = convicted[0]
  const verdict = top ? titles[top.what] : labels[id]
  return (
    <>
      <Page>
        <Plate bg={colors[id]} style={{ gap: 14, padding: 16 }}>
          <View style={[row, { justifyContent: 'space-between' }]}>
            <Label>Personnel file · 0{id + 1}</Label>
            <Tap
              on={() => edit(true)}
              style={[edge, center, { padding: 7, backgroundColor: white }]}
              label="Friendship settings"
            >
              <Icon name={isOff ? 'lock' : 'shield'} size={18} />
            </Tap>
          </View>
          <View style={gap(14)}>
            <Face id={id} size={93} />
            <View style={{ flex: 1, gap: 4 }}>
              <Head n={31}>{names[id]}</Head>
              <Pill bg={white}>{verdict}</Pill>
            </View>
          </View>
          <T n={17}>{bios[id]}</T>
          <View style={[row, { borderTopWidth: 2, borderColor: ink, paddingTop: 10 }]}>
            {[
              ['Filed', cases.filter((c) => c.by === id).length],
              ['Guilty', convicted.length],
              ['Served', charged.filter((c) => c.done).length],
            ].map(([s, n]) => (
              <View style={[center, { flex: 1 }]} key={s}>
                <Head n={25}>{n}</Head>
                <Label>{s}</Label>
              </View>
            ))}
          </View>
        </Plate>
        <Plate style={{ padding: 16, gap: 14 }}>
          <View style={gap(12)}>
            <Face id={r.i} size={50} />
            <View style={{ flex: 1, gap: 3 }}>
              <Label c={shade}>Favorite grudge</Label>
              <T n={17}>
                {r.n ? rival + ' · ' + r.n + (r.n === 1 ? ' filing' : ' filings') : 'None yet. Give it time.'}
              </T>
            </View>
          </View>
          <T n={16}>
            {voted.length
              ? `Voted guilty ${voted.filter((v) => v.guilty).length} out of ${voted.length} times. ${voted.filter((v) => v.guilty).length > voted.length / 2 ? 'A tough crowd of one.' : 'A big fan of reasonable doubt.'}`
              : 'Has yet to wield the power of a jury badge.'}
          </T>
          {top && (
            <T c={shade} n={15}>
              Last conviction · {crimes[top.what].title} {number(top.id)}
            </T>
          )}
        </Plate>
        <Tap style={[row, { justifyContent: 'space-between', paddingVertical: 6 }]} on={() => edit(true)}>
          <T>{isOff ? 'Off limits' : 'Friendship settings'}</T>
          <Icon name="shield" />
        </Tap>
        <Head n={23}>Cases & grudges</Head>
        {cases.map((c) => (
          <CaseTile key={c.id} c={c} on={() => open(c)} />
        ))}
      </Page>
      {settings && (
        <Sheet title="Friendship first" close={() => edit(false)}>
          <T>
            Off limits stops new charges against {id ? names[id] : 'you'}. Jury duty stays open. You can change
            this anytime.
          </T>
          <T c={shade}>To end an open trial and erase the evidence, use “Call a truce” inside the case.</T>
          <Action
            bg={isOff ? mint : gold}
            icon="shield"
            on={() => {
              block()
              edit(false)
            }}
          >
            {isOff ? 'Allow new charges' : 'Make off limits'}
          </Action>
        </Sheet>
      )}
    </>
  )
}
