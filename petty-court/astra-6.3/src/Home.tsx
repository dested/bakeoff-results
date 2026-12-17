import { useEffect, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Bench, blue, gold, ink, lilac, mint, red, white } from './Bench'
import { Face, names } from './Faces'
import { Icon } from './Icons'
import { State, Suit, crimes, stage } from './law'
import { buzz } from './sound'
import { Action, Head, Pill, Plate, Round, T, Tap, center, gap, row, shade } from './ui'

const tags: Record<string, string> = {
  'Your plea': '#ffc5b5',
  'Your vote': lilac,
  'In session': '#a0dfbe',
  'To serve': gold,
  Served: mint,
  'Verdict ready': gold,
  Acquitted: blue,
  Truce: mint,
  Overturned: mint,
}
export function CaseTile({ c, on }: { c: Suit; on: () => void }) {
  const status = stage(c)
  const id = c.who || c.by
  return (
    <Tap on={on} id={'case' + c.id} flat>
      <Plate style={[gap(13), { paddingHorizontal: 14, paddingVertical: 14 }]} depth={2}>
        <Face id={id} size={64} />
        <View style={{ flex: 1, gap: 4 }}>
          <Pill bg={tags[status] || blue}>{status}</Pill>
          <T f="Black" n={19}>
            {crimes[c.what].title}
          </T>
          <T c={shade} n={14}>
            {names[c.by]} vs. {names[c.who]}
          </T>
        </View>
        <Icon name="right" size={20} weight={3} />
      </Plate>
    </Tap>
  )
}
export function Home({
  state,
  w,
  open,
  file,
  help,
  sound,
  judge,
}: {
  state: State
  w: number
  open: (c: Suit) => void
  file: () => void
  help: () => void
  sound: () => void
  judge: () => void
}) {
  const [blink, setBlink] = useState(false),
    [slam, setSlam] = useState(false)
  useEffect(() => {
    let end: any
    const i = setInterval(() => {
      setBlink(true)
      end = setTimeout(() => setBlink(false), 150)
    }, 3400)
    return () => {
      clearInterval(i)
      clearTimeout(end)
    }
  }, [])
  const active = state.cases.filter((c) => !c.read && !c.cleared)
  const [mine, setMine] = useState(false)
  const list = active.filter((c) => !mine || c.who === 0 || c.by === 0)
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingBottom: 24 }}
    >
      <View style={{ backgroundColor: gold, borderBottomColor: ink, borderBottomWidth: 3 }}>
        <Bench w={w} blink={blink} slam={slam} />
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
          <Tap
            label="Bang the gavel"
            id="bang"
            sound="bang"
            on={() => {
              buzz('heavy')
              setSlam(true)
              setTimeout(() => {
                setSlam(false)
                judge()
              }, 220)
            }}
            style={{ height: (w * 270) / 430 }}
          />
        </View>
        <View style={[gap(9), { position: 'absolute', top: 14, right: 18 }]}>
          <Round icon={state.quiet ? 'mute' : 'sound'} on={sound} size={38} label="Toggle sound" />
          <Round icon="help" label="Court rules" size={38} on={help} />
        </View>
      </View>
      <View style={{ paddingHorizontal: 20, paddingTop: 20, gap: 14 }}>
        <Action id="file" on={file} icon="plus">
          File a case
        </Action>
        <View style={[row, { justifyContent: 'space-between', marginTop: 13, marginBottom: 2 }]}>
          <View style={gap(9)}>
            <Head n={28}>On the docket</Head>
            <View style={[center, { backgroundColor: ink, borderRadius: 20, width: 27, height: 27 }]}>
              <T c={white} n={15}>
                {list.length}
              </T>
            </View>
          </View>
          <Tap label="Filter cases" style={gap(6)} on={() => setMine(!mine)}>
            <T n={15}>{mine ? 'Mine' : 'All'}</T>
            <Icon name="filter" size={19} />
          </Tap>
        </View>
        {list.length ? (
          list.map((c) => <CaseTile key={c.id} c={c} on={() => open(c)} />)
        ) : (
          <Plate style={{ padding: 24, gap: 10, ...center }}>
            <Face id={5} happy />
            <Head n={21}>Suspiciously quiet.</Head>
            <T align="center">Somebody must have done something.</T>
          </Plate>
        )}
      </View>
    </ScrollView>
  )
}
export function Tabs({ selected, set, owed }: { selected: number; set: (i: number) => void; owed: number }) {
  const safe = useSafeAreaInsets()
  return (
    <View
      style={[
        row,
        {
          justifyContent: 'space-around',
          backgroundColor: white,
          paddingTop: 11,
          paddingBottom: Math.max(15, safe.bottom),
          borderTopWidth: 2.4,
          borderColor: ink,
        },
      ]}
    >
      {(['court', 'sentences', 'records'] as const).map((s, i) => (
        <Tap on={() => set(i)} key={i} id={s} style={[center, { gap: 4, width: 102 }]}>
          <View
            style={[
              center,
              {
                width: 62,
                height: 36,
                borderRadius: 30,
                borderWidth: 2,
                borderColor: i === selected ? ink : white,
                backgroundColor: i === selected ? gold : white,
              },
            ]}
          >
            <Icon name={s} size={25} weight={2.1} />
            {i === 1 && owed > 0 && (
              <View
                style={[
                  center,
                  {
                    position: 'absolute',
                    top: -3,
                    right: 3,
                    width: 19,
                    height: 19,
                    borderRadius: 10,
                    borderWidth: 1.7,
                    borderColor: ink,
                    backgroundColor: red,
                  },
                ]}
              >
                <T n={11} f="Black" c={white}>
                  {owed}
                </T>
              </View>
            )}
          </View>
          <T n={14} f="Black">
            {['Court', 'Sentences', 'Records'][i]}
          </T>
        </Tap>
      ))}
    </View>
  )
}
