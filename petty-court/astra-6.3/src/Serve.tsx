import { useEffect, useRef, useState } from 'react'
import { Animated, Easing, ScrollView, View } from 'react-native'
import Svg, { G, Path as P } from 'react-native-svg'
import { Star, gold, ink, mint, paper, peach, red, white } from './Bench'
import { Face, names } from './Faces'
import { Fry, Icon, Prop } from './Icons'
import { Rays, Shower, Stamp } from './Reveal'
import { ServiceArt } from './Tasks'
import { State, Suit, crimes, goal, guilty, number, order, tally } from './law'
import { buzz, fx } from './sound'
import {
  Action,
  Foot,
  Head,
  Label,
  Page,
  Pill,
  Plate,
  Pop,
  Sheet,
  T,
  Tap,
  center,
  edge,
  gap,
  shade,
  web,
} from './ui'

export function SentenceList({
  state,
  open,
  home,
}: {
  state: State
  open: (c: Suit) => void
  home: () => void
}) {
  const owed = state.cases.filter((c) => c.read && guilty(c) && !c.cleared)
  const pending = owed.filter((c) => !c.done)
  return (
    <Page>
      <Head n={34}>Sentences</Head>
      <T c={shade} style={{ marginTop: -10 }}>
        Little debts to society. Payable in taps.
      </T>
      <Label>{pending.length} to serve</Label>
      {!pending.length ? (
        <Plate bg={mint} style={{ padding: 20, gap: 14 }}>
          <Head n={22}>All square.</Head>
          <T>Even the floor is clean. Suspicious.</T>
          <Action bg={white} on={home} compact>
            Head to court
          </Action>
        </Plate>
      ) : null}
      {pending.map((c) => (
        <Tap key={c.id} on={() => open(c)} flat>
          <Plate style={{ padding: 16, gap: 14 }}>
            <View style={gap(12)}>
              <Face id={c.who} size={52} />
              <View style={{ flex: 1 }}>
                <Label c={shade}>
                  {names[c.who]} · {number(c.id)}
                </Label>
                <T f="Black" n={19}>
                  {crimes[c.what].title}
                </T>
              </View>
              <Icon name="right" />
            </View>
            <T n={16}>{order(c)}</T>
            <View style={gap(8)}>
              <View style={{ flex: 1 }}>
                <Meter n={c.served || 0} max={goal(c)} />
              </View>
              <T n={14}>
                {c.served || 0} / {goal(c)}
              </T>
            </View>
            <Pill bg={gold}>
              {c.served
                ? 'Finish serving'
                : Date.now() - c.at >= 86400000
                  ? 'Reminder · Still owed'
                  : 'Ready to serve'}
            </Pill>
          </Plate>
        </Tap>
      ))}
      <Label>Time served</Label>
      {owed
        .filter((c) => c.done)
        .map((c) => (
          <Tap key={c.id} on={() => open(c)} style={[gap(11), { paddingVertical: 4 }]}>
            <Face id={c.who} size={48} happy />
            <View style={{ flex: 1 }}>
              <T n={17}>{crimes[c.what].title}</T>
              <T n={14} c={shade}>
                {names[c.who]} · {number(c.id)}
              </T>
            </View>
            <Pill bg={mint}>Served</Pill>
          </Tap>
        ))}
    </Page>
  )
}

export function Verdict({
  c,
  share,
  serve,
  appeal,
  home,
}: {
  c: Suit
  share: () => void
  serve: () => void
  appeal: () => void
  home: () => void
}) {
  const g = guilty(c)
  const [petition, ask] = useState(false)
  const [minutes, show] = useState(false)
  return (
    <>
      <Page>
        <Plate bg={g ? gold : mint} style={{ padding: 18, overflow: 'hidden', gap: 17 }}>
          <Rays color={g ? '#ffdf65' : '#b8f4d3'} s={600} />
          <View style={[center, { gap: 11 }]}>
            <Label>
              {names[c.by]} vs. {names[c.who]}
            </Label>
            <Face id={c.who} happy={!g || !!c.done} size={102} />
            <Head n={25} align="center">
              {crimes[c.what].title}
            </Head>
            <View style={{ marginBottom: 10 }}>
              <Stamp
                bg={g ? peach : white}
                label={c.appeal === 'won' ? 'OVERTURNED' : g ? 'GUILTY' : 'NOT GUILTY'}
                size={g ? 35 : 26}
              />
            </View>
          </View>
          <View style={[gap(7), center]}>
            {c.votes.map((v, i) => (
              <View key={i} style={center}>
                <Face id={v.id} size={34} />
                <View
                  style={{
                    backgroundColor: v.guilty ? red : mint,
                    borderColor: ink,
                    borderWidth: 1.6,
                    width: 15,
                    height: 15,
                    borderRadius: 12,
                    marginTop: -8,
                  }}
                />
              </View>
            ))}
            <View style={{ marginLeft: 4 }}>
              <T f="Black" n={15}>
                {tally(c)} guilty
              </T>
              <T f="Black" n={15}>
                {5 - tally(c)} clear
              </T>
            </View>
          </View>
        </Plate>
        <Plate style={{ padding: 16, gap: 10 }} bg={c.done ? mint : white}>
          <View style={gap(9)}>
            <Prop kind={c.what} size={38} />
            <Head n={22}>{!g ? 'Free to go' : c.done ? 'Sentence served!' : 'The sentence'}</Head>
          </View>
          <T n={18}>
            {g
              ? order(c)
              : c.appeal === 'won'
                ? 'The judge found a typo. The whole thing is thrown out.'
                : 'Insufficient drama. All charges dropped.'}
          </T>
          {c.done && (
            <T c={ink} n={15}>
              {names[c.by]} · “{crimes[c.what].thanks}”
            </T>
          )}
        </Plate>
        {g && !c.done && !c.appeal && !c.served && (
          <Tap on={() => ask(true)} style={[gap(7), center, { paddingVertical: 5 }]}>
            <Icon name="undo" size={18} />
            <T>Risk an appeal</T>
          </Tap>
        )}
        {c.appeal === 'doubled' && (
          <T n={15} align="center">
            Appeal denied. The judge doubled it.
          </T>
        )}
        <Tap on={() => show(true)} style={[gap(7), center, { padding: 7 }]}>
          <Icon name="file" size={18} />
          <T>Court transcript</T>
        </Tap>
      </Page>
      <Foot>
        <View style={gap(10)}>
          <View style={{ flex: 1 }}>
            <Action on={share} sound="print" id="share" compact icon="share" bg={white}>
              Share
            </Action>
          </View>
          <View style={{ flex: 1.6 }}>
            {g && !c.done ? (
              <Action on={serve} id="serve" compact icon="gavel">
                {c.served ? 'Resume' : 'Serve sentence'}
              </Action>
            ) : (
              <Action on={home} id="home" compact>
                Back to court
              </Action>
            )}
          </View>
        </View>
      </Foot>
      {minutes && (
        <Sheet close={() => show(false)} title={'Case ' + number(c.id)}>
          <Label>Defense · {names[c.who]}</Label>
          <T n={19}>“{c.plea}”</T>
          <Label>
            Jury · {tally(c)} guilty, {5 - tally(c)} clear
          </Label>
          {c.votes.map((v) => (
            <View key={v.id} style={gap(12)}>
              <Face id={v.id} size={47} />
              <View style={{ flex: 1, gap: 5 }}>
                <Pill bg={v.guilty ? peach : mint}>
                  {names[v.id]} · {v.guilty ? 'Guilty' : 'Clear'}
                </Pill>
                <T>{v.line}</T>
              </View>
            </View>
          ))}
          <T n={14} c={shade}>
            Private evidence erased at close of trial.
          </T>
        </Sheet>
      )}
      {petition && (
        <Sheet title="Double or nothing" close={() => ask(false)}>
          <T n={18}>
            Judge Meow will flip a coin. Heads, the verdict is overturned. Tails, the sentence doubles.
          </T>
          <T c={shade}>One appeal. No take-backs.</T>
          <Action
            on={() => {
              ask(false)
              appeal()
            }}
            icon="undo"
          >
            Flip for freedom
          </Action>
          <Action on={() => ask(false)} compact bg={paper}>
            Keep sentence
          </Action>
        </Sheet>
      )}
    </>
  )
}
export function Appeal({ won, next }: { won: boolean; next: () => void }) {
  const [land, set] = useState(false)
  const v = useRef(new Animated.Value(0)).current
  useEffect(() => {
    fx('coin')
    Animated.timing(v, { toValue: 1, duration: 2100, useNativeDriver: !web, easing: Easing.linear }).start()
    const t = setTimeout(() => {
      set(true)
      fx(won ? 'win' : 'bang')
      buzz('heavy')
    }, 2150)
    return () => clearTimeout(t)
  }, [])
  return (
    <View style={{ flex: 1, backgroundColor: won && land ? mint : gold }}>
      <Rays color="#ffffff40" s={1400} />
      <View style={[center, { flex: 1, gap: 27 }]}>
        <Head n={35}>{land ? (won ? 'Overturned!' : 'Double duty!') : 'Court of appeals'}</Head>
        <Animated.View
          style={[
            edge,
            center,
            {
              width: 156,
              height: 156,
              borderRadius: 90,
              borderWidth: 5,
              backgroundColor: '#f2a42f',
              transform: [
                {
                  translateY: v.interpolate({
                    inputRange: [0, 0.25, 0.5, 0.75, 1],
                    outputRange: [0, -95, -125, -95, 0],
                  }),
                },
                {
                  scaleX: v.interpolate({
                    inputRange: Array.from({ length: 21 }, (_, i) => i / 20),
                    outputRange: Array.from({ length: 21 }, (_, i) => (i % 2 ? 0.02 : 1)),
                  }),
                },
              ],
            },
          ]}
        >
          <View style={[edge, center, { width: 128, height: 128, borderRadius: 90, backgroundColor: gold }]}>
            <Head n={34}>{land ? (won ? 'Heads' : 'Tails') : '?'}</Head>
          </View>
        </Animated.View>
        <T n={19}>
          {land ? (won ? 'Freedom, on a technicality.' : 'Twice the sentence. Ouch.') : 'Heads or tails…'}
        </T>
      </View>
      {land && (
        <Foot bg="transparent">
          <Action on={next} bg={white}>
            See ruling
          </Action>
        </Foot>
      )}
    </View>
  )
}
function Meter({ n, max }: { n: number; max: number }) {
  return (
    <View style={gap(4)}>
      {Array.from({ length: max }, (_, i) => (
        <View
          key={i}
          style={[edge, { borderWidth: 1.7, height: 14, flex: 1, backgroundColor: i < n ? mint : white }]}
        />
      ))}
    </View>
  )
}
function Potato({ i, on, size }: { i: number; on: () => void; size: number }) {
  const t = useRef(new Animated.Value(0)).current
  const [off, hide] = useState(false)
  return (
    <Animated.View
      style={{
        opacity: t.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] }),
        transform: [
          { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, (2 - i) * size * 0.84] }) },
          { translateY: t.interpolate({ inputRange: [0, 0.55, 1], outputRange: [0, -241, -187] }) },
          {
            rotate: t.interpolate({ inputRange: [0, 1], outputRange: [(i % 2 ? -8 : 7) + 'deg', 365 + 'deg'] }),
          },
          { scale: t.interpolate({ inputRange: [0, 0.45, 1], outputRange: [1, 1.19, 0.48] }) },
        ],
      }}
    >
      <Tap
        id={'fry' + i}
        label={'Return fry ' + (i + 1)}
        inactive={off}
        sound={'note' + i}
        on={() => {
          hide(true)
          on()
          Animated.timing(t, {
            toValue: 1,
            duration: 490,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: !web,
          }).start()
        }}
      >
        <Svg width={size} height={size * 2.08} viewBox="0 0 60 125">
          <G strokeWidth={3.5} stroke={ink} strokeLinecap="round" strokeLinejoin="round">
            <P d="M14 14l10-9 20 3 3 100-10 10-23-5Z" fill={gold} />
            <P d="M37 118l-3-102 10-8 3 100Z" fill="#f99e2e" />
            <P d="M14 14l20 2 10-8-20-3Z" fill="#fff7b3" />
            <P d="M20 21l1 22" stroke={white} />
            <P d="M20 60v4m9-4v4m-7 5q3 3 5 0" fill="none" />
          </G>
        </Svg>
      </Tap>
    </Animated.View>
  )
}
function Fries({ n, act, w }: { n: number; act: () => void; w: number }) {
  const [took, take] = useState(n)
  const initialCount = useRef(n).current
  useEffect(() => {
    const t = setTimeout(() => take(n), 360)
    return () => clearTimeout(t)
  }, [n])
  return (
    <View style={[center, { gap: 20 }]}>
      <View style={[center, { height: 158 }]}>
        <Svg width={184} height={158} viewBox="0 0 92 79">
          <G stroke={ink} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round">
            <P d="M14 34C15 23 77 21 78 34L70 73H22Z" fill="#aa3321" />
            <G transform="translate(5 -4) scale(1.35)">
              {Array.from({ length: took }, (_, i) => (
                <Fry key={i} x={(i - 2) * 6} r={(i - 2) * 11} y={i % 2 ? 3 : 0} />
              ))}
            </G>
            <P d="M14 33Q46 52 78 33L70 74H22Z" fill={red} />
            <G fill={white} stroke={white}>
              <P d="M37 53v3m18-3v3M42 60q4 5 8 0" fill="none" strokeWidth={3} />
            </G>
          </G>
          <Star x={10} y={13} s={0.42} />
          <Star x={80} y={18} s={0.38} />
        </Svg>
      </View>
      <View style={gap(2)}>
        {[0, 1, 2, 3, 4].map((i) => (
          <View key={i} style={{ width: w * 0.138 }}>
            {i < took && i < initialCount ? <View /> : <Potato size={w * 0.138} i={i} on={act} />}
          </View>
        ))}
      </View>
    </View>
  )
}
const tasks = [
  [],
  ['LEAVE NOW · 6:00', 'LEAVE NOW · 6:01', 'LEAVE NOW · 6:02', 'LEAVE NOW · 6:03'],
  [
    '20% · A little juice',
    '40% · Getting warmer',
    '60% · Arm day',
    '80% · Almost there',
    '100% · Unlimited power',
  ],
  ['Episode 7 · No spoilers', 'Episode 6 · Who’s that?', 'Episode 5 · Wow!', 'Episode 4 · Never seen it'],
  ['“still here”', '“breathing normally”', '“how are you?”'],
  ['One song', 'The radio edit', 'The acoustic version', 'The remix', 'The remix of the remix'],
  ['Top left · Nice and snug', 'Top right · Pillow check', 'Bottom right · Toasty', 'Bottom left · Burrito!'],
  ['Excellent elbows', 'Delightful sneeze', 'Good soup posture'],
  ['A polite nod', 'A sweeping gesture', 'The full opera bow'],
]
export function Serve({
  c,
  w,
  patch,
  done,
}: {
  c: Suit
  w: number
  patch: (s: Partial<Suit>) => void
  done: () => void
}) {
  const [n, set] = useState(c.served || 0)
  const goalN = goal(c),
    crime = crimes[c.what],
    count = crime.count

  function act() {
    if (n === goalN) return
    set((a) => Math.min(goalN, a + 1))
  }
  useEffect(() => {
    if (n === goalN) {
      const t = setTimeout(() => {
        fx('win')
        buzz('win')
        done()
      }, 570)
      return () => clearTimeout(t)
    }
    if (n && n !== c.served) patch({ served: n })
  }, [n])
  const cur = n % count

  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 20, flexGrow: 1, justifyContent: 'space-evenly' }}>
      <View style={[center, { gap: 7 }]}>
        <View style={gap(8)}>
          <Face id={c.who} size={40} />
          <Label>{names[c.who]} · Community service</Label>
        </View>
        <Head n={27} align="center">
          {
            [
              'Pay back the fries',
              'Rise and shine',
              'Power to the people',
              'Unwatch it',
              'Prove you exist',
              'Surrender the aux',
              'Burrito duty',
              'Pay in compliments',
              'A formal apology',
            ][c.what]
          }
        </Head>
        <T align="center" n={17}>
          {order(c)}
        </T>
      </View>
      <Plate bg={gold} style={{ padding: 16, gap: 14 }}>
        <View style={{ alignSelf: 'center' }}>
          <Pill bg={white}>
            {n} / {goalN} {crime.item}
          </Pill>
        </View>
        {c.what === 0 ? (
          <Fries key={Math.floor(Math.min(n, goalN - 1) / 5)} n={n === goalN ? 5 : cur} act={act} w={w} />
        ) : (
          <View style={[center, { gap: 22, paddingVertical: 24 }]}>
            <ServiceArt c={c} n={n} act={act} />
            <T n={20} f="Black" align="center">
              {tasks[c.what][n === goalN ? count - 1 : cur]}
            </T>
            <View style={{ width: '95%' }}>
              <Action id="do" sound={'note' + cur} icon="check" on={act}>
                {crime.action}
              </Action>
            </View>
          </View>
        )}
      </Plate>
      <Meter n={n} max={goalN} />
      <T align="center" n={17}>
        {n === goalN
          ? 'That’s the lot!'
          : c.what === 0
            ? 'Tap each fry to return it.'
            : 'Tap to serve your sentence.'}
      </T>
    </ScrollView>
  )
}
export function Served({ c, share, home }: { c: Suit; share: () => void; home: () => void }) {
  return (
    <View style={{ flex: 1, backgroundColor: mint }}>
      <Rays s={1250} color="#afeecb" />
      <View style={[center, { flex: 1, gap: 26, padding: 24 }]}>
        <Pop>
          <Stamp label="SERVED!" bg={gold} size={46} />
        </Pop>
        <Pop delay={190}>
          <View style={gap(9)}>
            <Face id={c.who} happy size={106} />
            <Icon name="heart" fill={red} size={40} />
            <Face id={c.by} happy size={106} />
          </View>
        </Pop>
        <Pop delay={300}>
          <Plate style={{ padding: 19, gap: 7 }}>
            <Label>{names[c.by]}</Label>
            <Head align="center" n={22}>
              “{crimes[c.what].thanks}”
            </Head>
          </Plate>
        </Pop>
        <T n={18} f="Black">
          Debt paid. Friendship intact.
        </T>
      </View>
      <Foot bg="transparent">
        <Action id="share" sound="print" on={share} icon="share">
          Share verdict
        </Action>
        <Action id="home" bg={white} on={home} compact>
          Back to court
        </Action>
      </Foot>
      <Shower />
    </View>
  )
}
