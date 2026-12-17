import React, { useEffect, useRef, useState } from 'react'
import { Image, ScrollView, View } from 'react-native'
import { blue, gold, ink, lilac, mint, paper, peach, white } from './Bench'
import { Face, names } from './Faces'
import { Sketch } from './File'
import { Icon, Prop } from './Icons'
import { crimes, nextVote, State, Suit, Vote } from './law'
import { buzz, fx } from './sound'
import { Action, center, edge, Foot, gap, Head, Label, Pill, Plate, Pop, row, shade, Sheet, T, Tap } from './ui'

export function Trial({
  c,
  state,
  patch,
  reveal,
  drop,
}: {
  c: Suit
  state: State
  patch: (s: Partial<Suit>) => void
  reveal: () => void
  drop: () => void
}) {
  const crime = crimes[c.what],
    k = c.votes.length
  const [voting, vote] = useState(0)
  const [skip, skipSeat] = useState(false)
  const custom = !!(c.proof.photo || c.proof.drawing || (c.proof.note && c.proof.note !== crime.proof))
  const [visible, show] = useState(!(c.manual && custom))
  const [paused, pause] = useState(false)
  const [line, pickLine] = useState(0)
  const scroll = useRef<React.ElementRef<typeof ScrollView>>(null)
  const human = c.who === 0 || c.manual
  const you = c.who !== 0 && c.by !== 0
  const jurySeat = (c.manual && !skip) || (you && k === 4)
  const auto = !c.plea ? !human : k < 5 && !jurySeat
  const juror = you ? 0 : c.manual && k < 5 ? nextVote(c, state.cases).id : 0
  const plead = (plea: string, admit = false) => {
    fx('pop')
    patch({ plea, admit })
  }
  const cast = (v: Vote) => {
    fx('vote' + k)
    buzz('light')
    patch({ votes: [...c.votes, v] })
  }
  useEffect(() => {
    if (paused || !auto) return
    const t = setTimeout(
      () => {
        if (!c.plea) plead(crime.excuse)
        else cast(nextVote(c, state.cases))
      },
      !c.plea ? 2000 : k === 0 ? 2450 : 1700,
    )
    return () => clearTimeout(t)
  }, [c.id, c.plea, k, paused, auto, state.blocked])
  const bottom = () => setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 120)
  useEffect(() => {
    if (k || c.plea) bottom()
  }, [k, c.plea, c.reactions.length])
  const quips =
    voting === 1
      ? ['The math is mathing.', 'I saw the whole thing.', 'Straight to snack jail.']
      : ['Seems like a setup.', 'I blame the economy.', 'No further questions.']
  const react = (r: string) => {
    patch({ reactions: [...c.reactions, r] })
  }
  return (
    <>
      <ScrollView
        ref={scroll}
        showsVerticalScrollIndicator={false}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 16, paddingTop: 8, gap: 14 }}
      >
        <Plate style={{ overflow: 'hidden' }} depth={3}>
          <View
            style={[
              center,
              { backgroundColor: gold, padding: 14, gap: 9, borderBottomWidth: 2, borderColor: ink },
            ]}
          >
            <View style={gap(12)}>
              <Face size={45} id={c.by} />
              <T f="Black" n={17}>
                {names[c.by]} vs. {names[c.who]}
              </T>
              <Face size={45} id={c.who} />
            </View>
            <Head n={26} align="center">
              {crime.title}
            </Head>
          </View>
          <View style={{ padding: 16, gap: 9 }}>
            <View style={gap(7)}>
              <Prop kind={c.what} size={26} />
              <Label c={shade}>Exhibit A</Label>
            </View>
            {!visible ? (
              <Tap on={() => show(true)} style={gap(8)}>
                <Icon name="lock" />
                <T style={{ flex: 1 }}>Private evidence. Tap if you’re OK seeing it.</T>
              </Tap>
            ) : c.proof.photo ? (
              <Image
                source={{ uri: c.proof.photo }}
                style={{ height: 180, width: '100%' }}
                resizeMode="contain"
              />
            ) : c.proof.drawing ? (
              <View style={{ aspectRatio: 320 / 180 }}>
                <Sketch lines={c.proof.drawing} />
              </View>
            ) : (
              <T n={18}>{c.proof.note || crime.proof}</T>
            )}
          </View>
        </Plate>
        {c.plea ? (
          <Pop>
            <Plate style={{ padding: 14, gap: 7 }} bg={blue} depth={2}>
              <View style={gap(6)}>
                <Label>
                  {names[c.who]} · Pleads {c.admit ? 'guilty' : 'not guilty'}
                </Label>
              </View>
              <T f="Black" n={18}>
                “{c.plea}”
              </T>
            </Plate>
          </Pop>
        ) : human ? (
          <View style={{ gap: 12 }}>
            <Head n={24}>{c.manual ? `Pass to ${names[c.who]}` : 'How do you plead?'}</Head>
            {c.manual && (
              <T c={shade}>
                Playing {names[c.who]}? Pick your defense. You can end the case here, no questions asked.
              </T>
            )}
            {[
              [crime.excuse, 'Not guilty'],
              ['I was framed. Check the group chat.', 'Not guilty'],
              ['I did it. I’d like a tiny bit of mercy.', 'Guilty'],
            ].map(([text, plea], i) => (
              <Tap id={'plea' + i} key={i} on={() => plead(text, i === 2)}>
                <Plate style={{ padding: 13, gap: 4 }} depth={2} bg={i === 2 ? '#ffdac7' : white}>
                  <Label>{plea}</Label>
                  <T n={17}>“{text}”</T>
                </Plate>
              </Tap>
            ))}
          </View>
        ) : (
          <View style={gap(10)}>
            <Face size={36} id={c.who} />
            <T c={shade}>{names[c.who]} is lawyering up…</T>
          </View>
        )}
        {c.plea && (
          <>
            <View style={[row, { justifyContent: 'space-between', marginTop: 6 }]}>
              <Head n={23}>Jury box</Head>
              <View style={gap(6)}>
                <Icon name="lock" size={15} />
                <Label>{k}/5 voted</Label>
              </View>
            </View>
            {c.votes.map((v) => (
              <Pop key={v.id}>
                <View style={[gap(10), { alignItems: 'flex-start' }]}>
                  <Face id={v.id} size={43} />
                  <View style={{ flex: 1 }}>
                    <View
                      style={{
                        alignSelf: 'flex-start',
                        backgroundColor: white,
                        borderWidth: 1.8,
                        borderColor: ink,
                        borderRadius: 16,
                        borderTopLeftRadius: 5,
                        paddingHorizontal: 13,
                        paddingVertical: 9,
                        gap: 3,
                      }}
                    >
                      <T n={13} f="Black" c={shade}>
                        {names[v.id]}
                      </T>
                      <T>{v.line}</T>
                    </View>
                  </View>
                </View>
              </Pop>
            ))}
            {c.reactions.map((r) => (
              <Pop key={r}>
                <View style={[gap(10), { justifyContent: 'flex-end', flexWrap: 'wrap' }]}>
                  <Pill bg={lilac}>You · {r}</Pill>
                  <T n={14} f="Black">
                    {r === 'Objection!'
                      ? 'Judge Meow · Overruled. With love.'
                      : r === 'Gasp!'
                        ? 'Pip gasped a little louder.'
                        : 'Gus added it to the minutes.'}
                  </T>
                </View>
              </Pop>
            ))}
            {k < 5 && !jurySeat && (
              <View style={gap(8)}>
                <Icon name="chat" size={19} />
                <T c={shade} n={14}>
                  {paused ? 'Court is in recess.' : names[nextVote(c, state.cases).id] + ' is typing…'}
                </T>
              </View>
            )}
            {k === 5 && (
              <Pop>
                <View style={[gap(6), center]}>
                  <Icon name="lock" size={17} />
                  <T c={shade}>All five ballots are sealed.</T>
                </View>
              </Pop>
            )}
          </>
        )}
      </ScrollView>
      <Foot border>
        {!c.plea && human ? (
          <Action compact on={drop} bg={paper} icon="heart">
            Call a truce
          </Action>
        ) : k === 5 ? (
          <Action id="reveal" icon="gavel" on={reveal}>
            Reveal verdict
          </Action>
        ) : c.plea && jurySeat ? (
          <View style={{ gap: 11 }}>
            <T align="center" f="Black" n={17}>
              {c.manual ? `Pass to juror ${names[juror]}` : 'You’re juror #5. Your vote?'}
            </T>
            <View style={gap(10)}>
              {['Guilty', 'Not guilty'].map((s, i) => (
                <View style={{ flex: 1 }} key={s}>
                  <Action id={'vote' + i} bg={i ? mint : peach} compact on={() => vote(i + 1)}>
                    {s}
                  </Action>
                </View>
              ))}
            </View>
            {c.manual && (
              <Tap on={() => skipSeat(true)} style={center}>
                <T n={14}>Let the crew vote instead</T>
              </Tap>
            )}
          </View>
        ) : (
          <View style={[gap(7), { justifyContent: 'space-between' }]}>
            {['Objection!', 'Gasp!', 'Wow.'].map((r) => (
              <Tap
                key={r}
                id={r}
                on={() => react(r)}
                sound={r === 'Objection!' ? 'bang' : 'pop'}
                inactive={c.reactions.includes(r)}
                style={[edge, { backgroundColor: white, paddingHorizontal: 12, paddingVertical: 9 }]}
              >
                <T n={14}>{r}</T>
              </Tap>
            ))}
            <Tap on={() => pause(!paused)} label={paused ? 'Resume' : 'Pause'} style={{ padding: 8 }}>
              <Icon name={paused ? 'play' : 'pause'} />
            </Tap>
          </View>
        )}
      </Foot>
      {!!voting && (
        <Sheet title="Anything to add?" close={() => vote(0)}>
          <T c={shade}>
            {names[juror]} votes {voting === 1 ? 'guilty' : 'not guilty'}. Pick a comment.
          </T>
          {quips.map((q, i) => (
            <Tap key={q} on={() => pickLine(i)}>
              <Plate depth={1} bg={line === i ? gold : white} style={{ padding: 16 }}>
                <T>{q}</T>
              </Plate>
            </Tap>
          ))}
          <Action
            icon="lock"
            on={() => {
              cast({ id: juror, guilty: voting === 1, line: quips[line] })
              vote(0)
              pickLine(0)
            }}
          >
            Seal vote
          </Action>
        </Sheet>
      )}
    </>
  )
}
