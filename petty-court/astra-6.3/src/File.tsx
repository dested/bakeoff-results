import { manipulateAsync, SaveFormat } from 'expo-image-manipulator'
import * as Picker from 'expo-image-picker'
import { useRef, useState } from 'react'
import { Image, Keyboard, ScrollView, TextInput, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { gold, ink, mint, paper, red, white } from './Bench'
import { Face, ids, names } from './Faces'
import { Icon, Prop } from './Icons'
import { available, crimes, Evidence, Line, State } from './law'
import { Scene } from './Scene'
import {
  Action,
  center,
  edge,
  fill,
  Foot,
  gap,
  Head,
  Label,
  Page,
  Plate,
  Pop,
  Round,
  row,
  shade,
  T,
  Tap,
  web,
} from './ui'

export function Suspects({
  state,
  pick,
  info,
  w,
}: {
  state: State
  pick: (id: number) => void
  info: (s: string) => void
  w: number
}) {
  const pool = ids.filter((id) => id && available(state, id))
  const size = Math.min(94, (w - 105) / 3)
  return (
    <Page>
      <Head n={32}>Who’s on trial?</Head>
      <T f="Body" c={shade} style={{ marginTop: -10 }}>
        Pick a friend. They’ll find out soon enough.
      </T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 5, rowGap: 14 }}>
        {[1, 2, 3, 4, 5, 6, 7, 8, 0].map((id) => {
          const locked = id !== 0 && !pool.includes(id)
          return (
            <View style={{ width: '33.33%' }} key={id}>
              <Pop delay={id * 26}>
                <Tap
                  id={'pick' + id}
                  on={() =>
                    locked
                      ? info(
                          state.blocked.includes(id)
                            ? 'Sitting out. Visit their record to bring them back.'
                            : 'Finish their trial and sentence, then give them two minutes between filings.',
                        )
                      : pool.length
                        ? pick(id || pool[Math.floor(Math.random() * pool.length)])
                        : info('Everyone is taking a breather. Try later.')
                  }
                  style={[center, { gap: 7, paddingVertical: 8, opacity: locked ? 0.52 : 1 }]}
                >
                  {id ? (
                    <Face id={id} size={size} />
                  ) : (
                    <View
                      style={[
                        edge,
                        center,
                        {
                          width: size,
                          height: size,
                          borderRadius: size / 2,
                          backgroundColor: white,
                          borderStyle: 'dashed',
                        },
                      ]}
                    >
                      <Icon name="dice" size={37} />
                    </View>
                  )}
                  <T f="Black" n={17}>
                    {id ? names[id] : 'Surprise me'}
                  </T>
                  {locked && (
                    <View style={{ position: 'absolute', top: size - 20, right: 16 }}>
                      <Icon name="lock" fill={white} />
                    </View>
                  )}
                </Tap>
              </Pop>
            </View>
          )
        })}
      </View>
      <View style={[gap(12), { marginHorizontal: 9, marginTop: 6 }]}>
        <Icon name="people" size={24} />
        <T n={14} c={shade} style={{ flex: 1 }}>
          Together? Pick a character for your friend. Choose “Pass phone” before filing.
        </T>
      </View>
    </Page>
  )
}
export function Charges({ who, choose }: { who: number; choose: (i: number) => void }) {
  return (
    <Page>
      <View style={gap(11)}>
        <Face id={who} size={52} />
        <View style={{ flex: 1 }}>
          <Head n={26}>What did {names[who]} do?</Head>
        </View>
      </View>
      {[...crimes].map((c, i) => (
        <Tap id={'charge' + i} key={i} on={() => choose(i)} flat>
          <Plate style={[gap(14), { padding: 10 }]} depth={2} r={16}>
            <Prop kind={i} size={45} />
            <View style={{ flex: 1, gap: 3 }}>
              <T f="Black" n={18}>
                {c.title}
              </T>
              <T n={14} c={shade} f="Body">
                {c.desc}
              </T>
            </View>
            <Icon name="right" size={19} />
          </Plate>
        </Tap>
      ))}
    </Page>
  )
}
export function Sketch({ lines }: { lines: Line[] }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 320 180" preserveAspectRatio="none">
      {lines.map((l, i) => (
        <Path
          key={i}
          d={l.points}
          stroke={l.color}
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      ))}
    </Svg>
  )
}
function Pad({ drawing, set }: { drawing: Line[]; set: (d: Line[]) => void }) {
  const [color, setColor] = useState(ink)
  const layout = useRef({ width: 320, height: 180 })
  const latest = useRef(drawing)
  latest.current = drawing
  function stroke(x: number, y: number, first = false) {
    const l = layout.current
    x = Math.round((x * 320) / l.width)
    y = Math.round((y * 180) / l.height)
    const lines = latest.current.slice(-150)
    if (first) lines.push({ color, points: `M${x} ${y}l.1 .1` })
    else if (lines.length) {
      const last = lines[lines.length - 1]
      if (last.points.length < 20000) lines[lines.length - 1] = { ...last, points: last.points + `L${x} ${y}` }
    }
    latest.current = lines
    set(lines)
  }
  return (
    <View style={{ gap: 8 }}>
      <View
        style={{
          backgroundColor: white,
          aspectRatio: 320 / 180,
          borderRadius: 10,
          overflow: 'hidden',
          borderWidth: 1.6,
          borderColor: '#94867a',
        }}
      >
        <Sketch lines={drawing} />
        <View
          onLayout={(e) => (layout.current = e.nativeEvent.layout)}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderTerminationRequest={() => false}
          onResponderGrant={(e) => stroke(e.nativeEvent.locationX, e.nativeEvent.locationY, true)}
          onResponderMove={(e) => stroke(e.nativeEvent.locationX, e.nativeEvent.locationY)}
          style={[fill, web && ({ touchAction: 'none', cursor: 'crosshair' } as any)]}
        />
      </View>
      <View style={[gap(10), { justifyContent: 'space-between' }]}>
        {[ink, red, '#278de3', '#339459', '#ffb700'].map((c) => (
          <Tap
            key={c}
            label="Pen color"
            on={() => setColor(c)}
            style={[
              center,
              {
                backgroundColor: c,
                borderRadius: 32,
                width: 31,
                height: 31,
                borderColor: ink,
                borderWidth: 1.8,
              },
            ]}
          >
            {color === c && <Icon name="check" color={white} size={17} />}
          </Tap>
        ))}
        <Round size={35} label="Undo" icon="undo" on={() => set(drawing.slice(0, -1))} />
        <Round icon="trash" label="Clear" size={35} on={() => set([])} />
      </View>
    </View>
  )
}
export function Exhibit({
  who,
  what,
  send,
  info,
}: {
  who: number
  what: number
  send: (e: Evidence, m: boolean) => void
  info: (s: string) => void
}) {
  const crime = crimes[what]
  const [mode, change] = useState(0)
  const [note, write] = useState(what === 8 ? '' : crime.proof)
  const [photo, upload] = useState('')
  const [drawing, draw] = useState<Line[]>([])
  const [manual, pass] = useState(false)
  const [busy, setBusy] = useState(false)
  async function pick(camera: boolean) {
    if (busy) return
    try {
      setBusy(true)
      if (camera && !(await Picker.requestCameraPermissionsAsync()).granted) {
        info('Camera unavailable. You can choose a photo instead.')
        return
      }
      const options = { mediaTypes: ['images'] as Picker.MediaType[], quality: 0.8 }
      const res = camera
        ? await Picker.launchCameraAsync(options)
        : await Picker.launchImageLibraryAsync(options)
      if (res.canceled) return
      const img = res.assets[0]
      const { base64 } = await manipulateAsync(
        img.uri,
        [{ resize: img.width > img.height ? { width: 680 } : { height: 680 } }],
        { compress: 0.62, base64: true, format: SaveFormat.JPEG },
      )
      if (!base64) throw Error()
      upload('data:image/jpeg;base64,' + base64)
    } catch {
      info('Couldn’t read that photo. Try a different one.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <ScrollView
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 20, gap: 17 }}
      >
        <View style={gap(12)}>
          <Face id={who} size={65} />
          <View style={{ flex: 1, gap: 2 }}>
            <Label c={shade}>You vs. {names[who]}</Label>
            <Head n={25}>{crime.title}</Head>
          </View>
        </View>
        <Plate style={{ padding: 16, gap: 14 }}>
          <View style={[row, { justifyContent: 'space-between' }]}>
            <Head n={25}>Exhibit A</Head>
            <Prop kind={what} size={43} />
          </View>
          <View style={[gap(6)]}>
            {(['text', 'draw', 'photo'] as const).map((key, i) => (
              <View key={i} style={{ flex: 1 }}>
                <Tap
                  id={key}
                  style={[
                    gap(6),
                    center,
                    {
                      paddingVertical: 9,
                      borderRadius: 12,
                      backgroundColor: i === mode ? gold : paper,
                      borderWidth: 2,
                      borderColor: i === mode ? ink : paper,
                    },
                  ]}
                  on={() => {
                    Keyboard.dismiss()
                    change(i)
                  }}
                >
                  <Icon name={key} size={17} />
                  <T n={15}>{['Text', 'Draw', 'Photo'][i]}</T>
                </Tap>
              </View>
            ))}
          </View>
          {mode === 0 && <Scene who={who} what={what} />}
          {mode === 0 ? (
            <View
              style={[
                edge,
                {
                  backgroundColor: paper,
                  borderRadius: 13,
                  padding: 13,
                  borderColor: '#d8cbb7',
                  borderWidth: 1.5,
                },
              ]}
            >
              <TextInput
                accessibilityLabel="Evidence"
                maxLength={110}
                multiline
                placeholder="One damning sentence…"
                placeholderTextColor={shade}
                value={note}
                onChangeText={write}
                style={[
                  {
                    fontSize: 20,
                    lineHeight: 28,
                    fontFamily: 'Bold',
                    color: ink,
                    minHeight: 86,
                    padding: 0,
                    textAlignVertical: 'top',
                  },
                  web && ({ outlineStyle: 'none' } as any),
                ]}
              />
              <View style={[row, { justifyContent: 'space-between' }]}>
                <T n={13} c={shade}>
                  {note.length}/110
                </T>
                <Tap
                  label={note ? 'Clear text' : 'Restore example'}
                  on={() => write(note ? '' : crime.proof)}
                  style={gap(6)}
                >
                  <Icon name={note ? 'trash' : 'undo'} size={16} />
                  <T n={13}>{note ? 'Clear' : 'Restore'}</T>
                </Tap>
              </View>
            </View>
          ) : mode === 1 ? (
            <Pad drawing={drawing} set={draw} />
          ) : (
            <>
              {photo ? (
                <Image
                  source={{ uri: photo }}
                  resizeMode="contain"
                  style={{ width: '100%', height: 175, borderRadius: 14 }}
                />
              ) : (
                <T c={shade}>Only use a photo everyone’s okay with. Keep faces out of it.</T>
              )}
              <Action compact bg={gold} icon="photo" on={() => pick(false)}>
                {busy ? 'Opening…' : photo ? 'Change photo' : 'Choose a photo'}
              </Action>
              {!web && (
                <Action compact bg={paper} on={() => pick(true)}>
                  Take a photo
                </Action>
              )}
            </>
          )}
          <View style={gap(6)}>
            <Icon name="lock" size={16} color={shade} />
            <T f="Body" c={shade} n={13} style={{ flex: 1 }}>
              Private here. Erased when you reveal the verdict.
            </T>
          </View>
        </Plate>
        <Tap on={() => pass(!manual)} id="pass" style={[gap(11), { padding: 6 }]}>
          <Icon name="people" size={25} />
          <View style={{ flex: 1 }}>
            <T f="Black" n={17}>
              Pass phone
            </T>
            <T n={14} c={shade}>
              {manual ? 'Friends play defense & jury.' : 'The crew will plead & vote for you.'}
            </T>
          </View>
          <View
            style={[
              edge,
              {
                backgroundColor: manual ? mint : '#dbd2c7',
                width: 52,
                padding: 3,
                alignItems: manual ? 'flex-end' : 'flex-start',
              },
            ]}
          >
            <View style={[edge, { width: 21, height: 21, backgroundColor: white }]} />
          </View>
        </Tap>
      </ScrollView>
      <Foot>
        <Action
          id="submit"
          icon="gavel"
          sound="bang"
          on={() => {
            if ((mode === 0 && !note.trim()) || (mode === 1 && !drawing.length) || (mode === 2 && !photo)) {
              info('Evidence, please! Add something or use the suggested text.')
              return
            }
            send(mode === 0 ? { note: note.trim() } : mode === 1 ? { drawing } : { photo }, manual)
          }}
        >
          Call the jury
        </Action>
      </Foot>
    </>
  )
}
