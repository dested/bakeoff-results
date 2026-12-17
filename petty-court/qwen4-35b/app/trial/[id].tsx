import React, { useEffect, useMemo, useRef, useState } from 'react'
import { View, Text, ScrollView, Pressable, Animated, Easing, Dimensions } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { CHARGE_BY_ID } from '../../src/data/crimes'
import { CREW, ME, byId } from '../../src/data/crew'
import { BENCH_CLOSING_GUILTY, BENCH_CLOSING_NOTGUILTY, BENCH_OPENING, MAKE_UP_LINES, PLEA_VOICE, SERVED_LINES } from '../../src/data/lines'
import { C, F, radius, shadow } from '../../src/theme'
import { useCase, useCourt } from '../../src/state/store'
import { Btn, Label, Paper, Rule, Stamp } from '../../src/ui/primitives'
import { Face } from '../../src/ui/Face'
import { Typewriter } from '../../src/ui/Typewriter'
import { BoothPhoto, DrawingPreview } from '../../src/ui/evidence'
import { IconCheck, IconGavel } from '../../src/ui/icons'
import { mulberry32, pick } from '../../src/lib/rng'
import { play } from '../../src/audio/sound'
import { haptic } from '../../src/audio/haptics'

const { width: W } = Dimensions.get('window')

const PLEA_OPTIONS: { key: string; label: string; line: string }[] = [
  { key: 'guilty', label: 'Guilty', line: 'Guilty. I did it. I will serve it and I will not enjoy it.' },
  { key: 'contest', label: 'Contest it', line: 'I contest it. The charge is exaggerated, the evidence is sentimental, and I have notes.' },
  { key: 'complicated', label: "It's complicated", line: 'It is complicated. There were circumstances. There are always circumstances.' },
  { key: 'silence', label: 'Silence', line: '…' },
]

function EvidenceView({ c }: { c: NonNullable<ReturnType<typeof useCase>> }) {
  const e = c.evidence
  if (!e) return <Text style={{ fontFamily: F.mono, fontSize: 12, color: C.muted }}>No evidence. The Bench is suspicious.</Text>
  if (e.kind === 'drawing') return <DrawingPreview strokes={e.strokes} size={130} />
  if (e.kind === 'photo') {
    const other = c.filedBy === ME ? c.against : c.filedBy
    const face = other === ME ? CREW[0].face : byId(other)?.face ?? CREW[0].face
    return <BoothPhoto scene={e.scene as any} face={face} caption={e.caption} width={170} stampText="EXHIBIT" />
  }
  return (
    <Paper style={{ padding: 12, backgroundColor: '#FFFDF8' }}>
      <Text style={{ fontFamily: F.serif, fontSize: 16, color: C.ink, fontStyle: 'italic', lineHeight: 22 }}>“{e.text}”</Text>
      <Label style={{ marginTop: 6 }}>— the complainant, under oath-ish</Label>
    </Paper>
  )
}

function JurorRow({ id, vote, comment, revealed }: { id: string; vote: 'guilty' | 'not guilty'; comment: string; revealed: boolean }) {
  const f = byId(id)!
  const anim = useRef(new Animated.Value(0)).current
  useEffect(() => {
    if (revealed) {
      Animated.spring(anim, { toValue: 1, useNativeDriver: false, friction: 6, tension: 90 }).start()
      play('vote', { volume: 0.5 })
    }
  }, [revealed, anim])
  const col = vote === 'guilty' ? C.stamp : C.teal
  return (
    <Animated.View style={{ opacity: anim, transform: [{ translateX: anim.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) as any }] }}>
      <Paper style={{ padding: 10, marginBottom: 8, borderColor: revealed ? col : C.cardEdge }}>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
          <Face spec={f.face} size={42} />
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={{ fontFamily: F.display, fontSize: 13, letterSpacing: 0.8, color: C.ink, textTransform: 'uppercase', fontWeight: '800' }}>{f.short}</Text>
              <Label>{f.juror.style}</Label>
              <View style={{ flex: 1 }} />
              {revealed ? (
                <View style={{ borderWidth: 2, borderColor: col, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 1, transform: [{ rotate: '-4deg' }] }}>
                  <Text style={{ fontFamily: F.display, fontSize: 11, color: col, fontWeight: '900', letterSpacing: 1, textTransform: 'uppercase' }}>{vote}</Text>
                </View>
              ) : (
                <Label>deliberating…</Label>
              )}
            </View>
            {revealed ? (
              <Text style={{ fontFamily: F.body, fontSize: 13.5, color: C.inkSoft, marginTop: 6, lineHeight: 18 }}>“{comment}”</Text>
            ) : null}
          </View>
        </View>
      </Paper>
    </Animated.View>
  )
}

function PaperBits({ fire }: { fire: boolean }) {
  const bits = useMemo(() => {
    const rnd = mulberry32(42)
    return Array.from({ length: 22 }, () => ({
      x: rnd() * W,
      delay: rnd() * 500,
      rot: rnd() * 360,
      colour: [C.stamp, C.brass, C.teal, C.blue, C.plum][Math.floor(rnd() * 5)],
      w: 6 + rnd() * 8,
      h: 8 + rnd() * 10,
    }))
  }, [])
  const anims = useRef(bits.map(() => new Animated.Value(0))).current
  useEffect(() => {
    if (!fire) return
    bits.forEach((b, i) => {
      anims[i].setValue(0)
      Animated.timing(anims[i], { toValue: 1, duration: 1600 + b.delay, delay: b.delay, easing: Easing.out(Easing.quad), useNativeDriver: true }).start()
    })
  }, [fire, bits, anims])
  if (!fire) return null
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 40 }}>
      {bits.map((b, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            left: b.x,
            top: -20,
            width: b.w,
            height: b.h,
            backgroundColor: b.colour,
            opacity: anims[i].interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateY: anims[i].interpolate({ inputRange: [0, 1], outputRange: [0, 900] }) as any },
              { rotate: anims[i].interpolate({ inputRange: [0, 1], outputRange: [`${b.rot}deg`, `${b.rot + 540}deg`] }) as any },
            ],
          }}
        />
      ))}
    </View>
  )
}

export default function Trial() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const insets = useSafeAreaInsets()
  const c = useCase(id)
  const { setPlea, runJury, decide, serveStep, markServed, appealCase, dropCase } = useCourt()
  const [revealed, setRevealed] = useState(0)
  const [moment, setMoment] = useState<'idle' | 'roll' | 'slam' | 'done'>('idle')
  const [appealShown, setAppealShown] = useState<any>(null)
  const slam = useRef(new Animated.Value(0)).current
  const ranJury = useRef(false)
  const charge = c ? CHARGE_BY_ID[c.chargeId] : null

  useEffect(() => {
    if (!c) return
    if (c.status === 'jury' || c.status === 'sentence' || c.status === 'verdict' || c.status === 'served') {
      if (!ranJury.current) setRevealed(c.jury?.length ?? 0)
    }
  }, [c?.status])

  // jury reveal animation
  useEffect(() => {
    if (!c?.jury) return
    if (revealed >= c.jury.length) return
    if (!ranJury.current) return
    const t = setTimeout(() => setRevealed((r) => r + 1), 900)
    return () => clearTimeout(t)
  }, [revealed, c?.jury])

  if (!c) {
    return (
      <View style={{ flex: 1, backgroundColor: C.paper, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: F.body, color: C.muted }}>Case not found.</Text>
      </View>
    )
  }

  const accused = c.against === ME ? null : byId(c.against)
  const complainant = c.filedBy === ME ? null : byId(c.filedBy)
  const rnd = mulberry32(c.seed)
  const opening = BENCH_OPENING[c.seed % BENCH_OPENING.length]
  const closing = c.verdict === 'guilty' ? BENCH_CLOSING_GUILTY[c.seed % BENCH_CLOSING_GUILTY.length] : BENCH_CLOSING_NOTGUILTY[c.seed % BENCH_CLOSING_NOTGUILTY.length]
  const servedLine = SERVED_LINES[c.seed % SERVED_LINES.length]
  const madeUpLine = MAKE_UP_LINES[c.seed % MAKE_UP_LINES.length]

  const tally = useMemo(() => {
    if (!c.jury) return { g: 0, n: 0 }
    const shown = c.jury.slice(0, revealed)
    return { g: shown.filter((v) => v.vote === 'guilty').length, n: shown.filter((v) => v.vote === 'not guilty').length }
  }, [c.jury, revealed])

  const doPlea = (line: string) => {
    haptic('medium')
    setPlea(c.id, line)
  }

  const callJury = () => {
    play('murmur', { volume: 0.5 })
    haptic('light')
    ranJury.current = true
    runJury(c.id)
    setRevealed(0)
  }

  const bringVerdict = () => {
    setMoment('roll')
    play('drumroll', { volume: 0.8 })
    haptic('light')
    setTimeout(() => {
      const res = decide(c.id)
      setMoment('slam')
      play('gavel', { volume: 1 })
      setTimeout(() => play('sting', { volume: 0.9 }), 260)
      haptic('heavy')
      Animated.sequence([
        Animated.timing(slam, { toValue: 1, duration: 260, easing: Easing.out(Easing.back(2)), useNativeDriver: false }),
        Animated.spring(slam, { toValue: 1.06, useNativeDriver: false, friction: 4, tension: 200 }),
        Animated.spring(slam, { toValue: 1, useNativeDriver: false, friction: 5, tension: 160 }),
      ]).start()
      setTimeout(() => {
        setMoment('done')
        if (res?.verdict === 'guilty') play('cheer', { volume: 0.5 })
        else play('ding', { volume: 0.6 })
      }, 700)
    }, 2400)
  }

  const serveAll = () => {
    if (!c.sentence) return
    c.sentence.steps.forEach((_, i) => serveStep(c.id, i))
    setTimeout(() => {
      markServed(c.id)
      play('served', { volume: 0.9 })
      haptic('success')
    }, c.sentence.steps.length * 220 + 200)
  }

  const doAppeal = () => {
    const res = appealCase(c.id)
    if (!res) return
    setAppealShown(res)
    play('appeal', { volume: 0.8 })
    haptic('medium')
    if (res.kind === 'backfire') setTimeout(() => play('buzzer', { volume: 0.5 }), 500)
  }

  const phase =
    c.status === 'filed' ? 'charge' : c.status === 'plea' ? 'plea' : c.status === 'jury' ? 'jury' : c.status === 'verdict' ? 'verdict' : c.status === 'sentence' ? 'sentence' : c.status === 'served' ? 'served' : 'dropped'

  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <PaperBits fire={moment === 'slam' && c.verdict === 'guilty'} />

      {/* header */}
      <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Pressable
          testID="trial-close"
          onPress={() => {
            play('whoosh', { volume: 0.4 })
            router.back()
          }}
          style={{ width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, borderColor: C.cardEdge, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' }}
        >
          <Text style={{ fontFamily: F.display, fontSize: 16, color: C.inkSoft }}>✕</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.display, fontSize: 15, letterSpacing: 1.2, color: C.ink, textTransform: 'uppercase', fontWeight: '900' }}>
            {c.no} · Room 4B
          </Text>
          <Label>
            {c.filedBy === ME ? 'You v ' : byId(c.filedBy)?.short + ' v '}
            {c.against === ME ? 'You' : byId(c.against)?.short}
          </Label>
        </View>
        <IconGavel size={24} colour={C.brass} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 150 }} showsVerticalScrollIndicator={false}>
        {/* charge sheet always visible at top */}
        <Paper tone="folder" style={{ padding: 14 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Label>The charge</Label>
            <Label>{charge?.category}</Label>
          </View>
          <Text style={{ fontFamily: F.display, fontSize: 15, letterSpacing: 0.6, color: C.ink, textTransform: 'uppercase', fontWeight: '900', marginTop: 6, lineHeight: 19 }}>
            {charge?.title}
          </Text>
          <Text style={{ fontFamily: F.body, fontSize: 14.5, color: C.inkSoft, marginTop: 6, lineHeight: 20 }}>{charge?.plain}</Text>
          <Rule style={{ marginVertical: 10 }} />
          <EvidenceView c={c} />
        </Paper>

        {phase === 'charge' ? (
          <View style={{ marginTop: 16 }}>
            <Paper style={{ padding: 12 }}>
              <Label colour={C.brass}>The Bench</Label>
              <Typewriter text={opening} style={{ fontFamily: F.serif, fontSize: 15.5, color: C.ink, fontStyle: 'italic', marginTop: 6, lineHeight: 22 }} />
            </Paper>
            {c.filedBy === ME ? (
              <View style={{ marginTop: 14 }}>
                <Btn
                  testID="trial-hear-defence"
                  size="lg"
                  colour={C.ink}
                  onPress={() => {
                    const voice = PLEA_VOICE[c.against] ?? PLEA_VOICE.rue
                    const line = `${pick(voice.open, rnd)} ${pick(charge?.pleas ?? ['No comment.'], rnd)} ${pick(voice.close, rnd)}`
                    doPlea(line)
                  }}
                >
                  Hear the defence
                </Btn>
              </View>
            ) : (
              <View style={{ marginTop: 14 }}>
                <Label style={{ marginBottom: 8 }}>Enter your plea</Label>
                <View style={{ gap: 8 }}>
                  {PLEA_OPTIONS.map((p) => (
                    <Btn key={p.key} testID={`trial-plea-${p.key}`} variant="outline" colour={C.ink} onPress={() => doPlea(p.line)}>
                      {p.label}
                    </Btn>
                  ))}
                </View>
              </View>
            )}
          </View>
        ) : null}

        {phase === 'plea' ? (
          <View style={{ marginTop: 16 }}>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
              <Face spec={c.against === ME ? CREW[0].face : accused?.face ?? CREW[0].face} size={54} talking={false} />
              <Paper style={{ flex: 1, padding: 12, borderColor: C.blue }}>
                <Label colour={C.blue}>The defence</Label>
                <Typewriter
                  text={c.pleaText ?? ''}
                  style={{ fontFamily: F.body, fontSize: 15, color: C.ink, marginTop: 6, lineHeight: 21 }}
                />
              </Paper>
            </View>
            <View style={{ marginTop: 16 }}>
              <Btn testID="trial-call-jury" size="lg" colour={C.plum} onPress={callJury}>
                Call the jury
              </Btn>
            </View>
          </View>
        ) : null}

        {phase === 'jury' ? (
          <View style={{ marginTop: 16 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <Label>The jury</Label>
              <View style={{ flex: 1, height: 8, backgroundColor: C.cardEdge, borderRadius: 4, overflow: 'hidden', flexDirection: 'row' }}>
                <View style={{ backgroundColor: C.stamp, width: `${(tally.g / Math.max(1, revealed)) * 100}%` }} />
                <View style={{ backgroundColor: C.teal, width: `${(tally.n / Math.max(1, revealed)) * 100}%` }} />
              </View>
              <Label>{tally.g}–{tally.n}</Label>
            </View>
            {c.jury?.map((v, i) => (
              <JurorRow key={v.id} id={v.id} vote={v.vote} comment={v.comment} revealed={i < revealed} />
            ))}
            {revealed >= (c.jury?.length ?? 0) && c.jury?.length ? (
              <View style={{ marginTop: 10 }}>
                <Btn testID="trial-verdict" size="lg" colour={C.stamp} onPress={bringVerdict}>
                  Bring in the verdict
                </Btn>
              </View>
            ) : null}
          </View>
        ) : null}

        {(phase === 'verdict' || phase === 'sentence' || phase === 'served') && moment !== 'idle' ? null : null}

        {phase === 'verdict' ? (
          <View style={{ marginTop: 16, alignItems: 'center' }}>
            <Stamp text="NOT GUILTY" colour={C.teal} size={34} rotate={-6} />
            <Paper style={{ padding: 12, marginTop: 16 }}>
              <Label colour={C.brass}>The Bench</Label>
              <Text style={{ fontFamily: F.serif, fontSize: 15.5, color: C.ink, fontStyle: 'italic', marginTop: 6, lineHeight: 22 }}>{closing}</Text>
            </Paper>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
              <Btn variant="outline" colour={C.teal} onPress={() => { dropCase(c.id, true); play('served', { volume: 0.6 }); haptic('success') }} testID="trial-make-up">
                Make up
              </Btn>
              <Btn colour={C.ink} onPress={() => router.back()}>Back to docket</Btn>
            </View>
          </View>
        ) : null}

        {phase === 'sentence' ? (
          <View style={{ marginTop: 16 }}>
            <Paper style={{ padding: 14, borderColor: C.stamp }}>
              <Label colour={C.stamp}>The sentence</Label>
              <Text style={{ fontFamily: F.serif, fontSize: 17, color: C.ink, marginTop: 8, lineHeight: 24 }}>{c.sentence?.text}</Text>
              <Rule style={{ marginVertical: 12 }} />
              <Label>{c.against === ME ? 'You must serve:' : `${byId(c.against)?.short} must serve:`}</Label>
              <View style={{ marginTop: 8, gap: 8 }}>
                {c.sentence?.steps.map((s, i) => (
                  <Pressable
                    key={i}
                    testID={`trial-serve-${i}`}
                    onPress={() => {
                      if (s.done) return
                      serveStep(c.id, i)
                      play('tap', { volume: 0.5 })
                      haptic('light')
                    }}
                    style={({ pressed }) => [
                      {
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 10,
                        padding: 10,
                        borderRadius: radius.md,
                        borderWidth: 1.5,
                        borderColor: s.done ? C.teal : C.cardEdge,
                        backgroundColor: s.done ? '#E7F1EE' : C.card,
                      },
                      pressed && { transform: [{ scale: 0.99 }] },
                    ]}
                  >
                    <View
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 6,
                        borderWidth: 2,
                        borderColor: s.done ? C.teal : C.muted,
                        backgroundColor: s.done ? C.teal : 'transparent',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {s.done ? <IconCheck size={14} colour={C.white} /> : null}
                    </View>
                    <Text style={{ fontFamily: F.body, fontSize: 14, color: s.done ? C.teal : C.ink, flex: 1, textDecorationLine: s.done ? 'line-through' : 'none' }}>
                      {s.text}
                    </Text>
                  </Pressable>
                ))}
              </View>
              {c.sentence && c.sentence.steps.every((s) => s.done) ? (
                <View style={{ marginTop: 12 }}>
                  <Btn testID="trial-served" size="lg" colour={C.teal} onPress={serveAll}>
                    Mark sentence served
                  </Btn>
                </View>
              ) : null}
            </Paper>

            {!c.sentence?.served ? (
              <View style={{ marginTop: 12 }}>
                <Btn variant="outline" colour={C.plum} testID="trial-appeal" onPress={doAppeal}>
                  Appeal to a higher bench
                </Btn>
              </View>
            ) : null}

            {appealShown ? (
              <Paper style={{ marginTop: 12, padding: 12, borderColor: appealShown.kind === 'granted' ? C.teal : appealShown.kind === 'backfire' ? C.stamp : C.plum }}>
                <Stamp
                  text={appealShown.kind === 'granted' ? 'GRANTED' : appealShown.kind === 'backfire' ? 'BACKFIRES' : 'DENIED'}
                  colour={appealShown.kind === 'granted' ? C.teal : appealShown.kind === 'backfire' ? C.stamp : C.plum}
                  size={16}
                  rotate={-4}
                />
                <Text style={{ fontFamily: F.body, fontSize: 13.5, color: C.inkSoft, marginTop: 10, lineHeight: 19 }}>{appealShown.text}</Text>
              </Paper>
            ) : null}
          </View>
        ) : null}

        {phase === 'served' ? (
          <View style={{ marginTop: 16, alignItems: 'center' }}>
            <Stamp text="SERVED" colour={C.teal} size={36} rotate={-7} />
            <Paper style={{ padding: 12, marginTop: 16 }}>
              <Text style={{ fontFamily: F.serif, fontSize: 15.5, color: C.ink, fontStyle: 'italic', lineHeight: 22 }}>{servedLine}</Text>
            </Paper>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
              <Btn testID="trial-share" colour={C.stamp} onPress={() => router.push(`/share/${c.id}`)}>
                Make a picture
              </Btn>
              <Btn variant="outline" colour={C.ink} onPress={() => router.back()}>
                Back to docket
              </Btn>
            </View>
          </View>
        ) : null}

        {phase === 'dropped' ? (
          <View style={{ marginTop: 16, alignItems: 'center' }}>
            <Stamp text={c.madeUp ? 'MADE UP' : 'DROPPED'} colour={C.teal} size={30} rotate={-6} />
            <Text style={{ fontFamily: F.serif, fontSize: 15, color: C.inkSoft, fontStyle: 'italic', marginTop: 14, textAlign: 'center', lineHeight: 21 }}>
              {madeUpLine}
            </Text>
          </View>
        ) : null}
      </ScrollView>

      {/* verdict moment overlay */}
      {moment === 'roll' || moment === 'slam' ? (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(25,28,35,0.94)', alignItems: 'center', justifyContent: 'center', zIndex: 60 }}>
          {moment === 'roll' ? (
            <View style={{ alignItems: 'center' }}>
              <Text style={{ fontFamily: F.display, fontSize: 26, letterSpacing: 3, color: C.brassSoft, textTransform: 'uppercase' }}>The jury has retired</Text>
              <Text style={{ fontFamily: F.mono, fontSize: 12, color: '#8B8574', marginTop: 10 }}>…</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {moment === 'slam' || moment === 'done' ? (
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', zIndex: 61 }}>
          <Animated.View style={{ transform: [{ scale: slam.interpolate({ inputRange: [0, 1], outputRange: [2.6, 1] }) as any }, { rotate: '-8deg' }], opacity: slam }}>
            <Stamp text={c.verdict === 'guilty' ? 'GUILTY' : 'NOT GUILTY'} colour={c.verdict === 'guilty' ? C.stamp : C.teal} size={52} rotate={0} scale={1} />
          </Animated.View>
        </View>
      ) : null}
    </View>
  )
}