import React, { useMemo, useState } from 'react'
import { View, Text, ScrollView, TextInput, Pressable, KeyboardAvoidingView, Platform } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { CREW, ME, byId } from '../src/data/crew'
import { CHARGES, CATEGORIES, CHARGE_BY_ID } from '../src/data/crimes'
import { C, F, radius, shadow } from '../src/theme'
import { useCourt, type Evidence } from '../src/state/store'
import { Btn, Label, Paper, Rule, Stamp } from '../src/ui/primitives'
import { Face } from '../src/ui/Face'
import { Booth, DrawingPad, SCENE_LABEL, type Scene, type Stroke } from '../src/ui/evidence'
import { IconCamera, IconPencil, IconQuote, IconCheck } from '../src/ui/icons'
import { strikeReason, KIND_NOTE_TEXT } from '../src/lib/kindness'
import { play } from '../src/audio/sound'
import { haptic } from '../src/audio/haptics'

type Step = 0 | 1 | 2 | 3
type ProofKind = 'photo' | 'draw' | 'say' | null

const STEPS = ['Who', 'What', 'Proof', 'File']

export default function FileCase() {
  const insets = useSafeAreaInsets()
  const params = useLocalSearchParams<{ who?: string }>()
  const { fileCase } = useCourt()
  const [step, setStep] = useState<Step>(params.who ? 1 : 0)
  const [who, setWho] = useState<string | null>(params.who ?? null)
  const [chargeId, setChargeId] = useState<string | null>(null)
  const [custom, setCustom] = useState<string | null>(null)
  const [customOpen, setCustomOpen] = useState(false)
  const [strike, setStrike] = useState<string | null>(null)
  const [proof, setProof] = useState<ProofKind>(null)
  const [scene, setScene] = useState<Scene>('fries')
  const [strokes, setStrokes] = useState<Stroke[]>([])
  const [sentence, setSentence] = useState('')
  const [filed, setFiled] = useState(false)

  const charge = chargeId && chargeId !== 'custom' ? CHARGE_BY_ID[chargeId] : null
  const whoFriend = who && who !== ME ? byId(who) : null
  const faceSpec = whoFriend?.face ?? CREW[0].face

  const canNext = step === 0 ? !!who : step === 1 ? !!chargeId : step === 2 ? !!proof : true

  const submit = () => {
    if (!who || !chargeId) return
    let evidence: Evidence | undefined
    if (proof === 'photo') evidence = { kind: 'photo', scene, caption: SCENE_LABEL[scene] }
    else if (proof === 'draw') evidence = { kind: 'drawing', strokes, caption: 'Drawn by the complainant' }
    else if (proof === 'say' && sentence.trim()) evidence = { kind: 'sentence', text: sentence.trim(), caption: 'One damning sentence' }
    const c = fileCase({ against: who, chargeId, evidence })
    setFiled(true)
    setTimeout(() => {
      router.replace(`/trial/${c.id}`)
    }, 900)
  }

  const chargePlain = custom && chargeId === 'custom' ? custom : charge?.plain ?? ''
  const chargeTitle = custom && chargeId === 'custom' ? 'A Charge of Your Own Coinage' : charge?.title ?? ''

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.paper }} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
      <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center' }}>
        <Pressable
          testID="file-close"
          onPress={() => {
            play('whoosh', { volume: 0.4 })
            router.back()
          }}
          style={{ width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, borderColor: C.cardEdge, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' }}
        >
          <Text style={{ fontFamily: F.display, fontSize: 16, color: C.inkSoft }}>✕</Text>
        </Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={{ fontFamily: F.display, fontSize: 17, letterSpacing: 1.4, color: C.ink, textTransform: 'uppercase', fontWeight: '900' }}>
            Charge Sheet
          </Text>
          <Label>Form PC-1 · no account required</Label>
        </View>
        <View style={{ width: 36 }} />
      </View>

      {/* step indicator */}
      <View style={{ flexDirection: 'row', gap: 6, paddingHorizontal: 16, marginTop: 12 }}>
        {STEPS.map((s, i) => {
          const done = i < step
          const active = i === step
          return (
            <View key={s} style={{ flex: 1, alignItems: 'center' }}>
              <View
                style={{
                  height: 5,
                  width: '100%',
                  borderRadius: 3,
                  backgroundColor: done ? C.teal : active ? C.stamp : C.cardEdge,
                }}
              />
              <Text
                style={{
                  fontFamily: F.display,
                  fontSize: 10.5,
                  letterSpacing: 1.2,
                  textTransform: 'uppercase',
                  marginTop: 4,
                  color: active ? C.ink : done ? C.teal : C.muted,
                  fontWeight: active ? '900' : '700',
                }}
              >
                {s}
              </Text>
            </View>
          )
        })}
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 140 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {step === 0 ? (
          <View>
            <Text style={{ fontFamily: F.serif, fontSize: 17, color: C.inkSoft, fontStyle: 'italic', marginBottom: 12, lineHeight: 22 }}>
              Who did it? Pick a face. The court will do the rest, badly.
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {CREW.map((f) => {
                const active = who === f.id
                return (
                  <Pressable
                    key={f.id}
                    testID={`file-face-${f.id}`}
                    onPress={() => {
                      play('tap', { volume: 0.5 })
                      haptic('light')
                      setWho(f.id)
                    }}
                    style={({ pressed }) => [
                      {
                        width: '48%',
                        flexGrow: 1,
                        backgroundColor: active ? f.tint : C.card,
                        borderWidth: 2,
                        borderColor: active ? f.colour : C.cardEdge,
                        borderRadius: radius.lg,
                        padding: 10,
                        alignItems: 'center',
                        ...shadow(1),
                      },
                      pressed && { transform: [{ scale: 0.97 }] },
                    ]}
                  >
                    <Face spec={f.face} size={62} />
                    <Text style={{ fontFamily: F.display, fontSize: 14, letterSpacing: 0.8, color: C.ink, textTransform: 'uppercase', marginTop: 6, fontWeight: '800' }}>
                      {f.short}
                    </Text>
                    <Text style={{ fontFamily: F.mono, fontSize: 9.5, color: C.muted, marginTop: 2, textAlign: 'center' }}>{f.tag}</Text>
                    {active ? (
                      <View style={{ position: 'absolute', top: 6, right: 6 }}>
                        <IconCheck size={16} colour={f.colour} />
                      </View>
                    ) : null}
                  </Pressable>
                )
              })}
            </View>
          </View>
        ) : null}

        {step === 1 ? (
          <View>
            <Text style={{ fontFamily: F.serif, fontSize: 17, color: C.inkSoft, fontStyle: 'italic', marginBottom: 12, lineHeight: 22 }}>
              What did they do? Pick a charge, or mint your own.
            </Text>
            {CATEGORIES.map((cat) => {
              const list = CHARGES.filter((c) => c.category === cat)
              if (!list.length) return null
              return (
                <View key={cat} style={{ marginBottom: 14 }}>
                  <Label colour={C.muted} style={{ marginBottom: 6 }}>
                    {cat}
                  </Label>
                  {list.map((c) => {
                    const active = chargeId === c.id
                    return (
                      <Pressable
                        key={c.id}
                        testID={`file-charge-${c.id}`}
                        onPress={() => {
                          play('tap', { volume: 0.5 })
                          haptic('light')
                          setChargeId(c.id)
                          setCustom(null)
                          setStrike(null)
                        }}
                        style={({ pressed }) => [
                          {
                            backgroundColor: active ? '#FBEDE9' : C.card,
                            borderWidth: 2,
                            borderColor: active ? C.stamp : C.cardEdge,
                            borderRadius: radius.md,
                            padding: 10,
                            marginBottom: 8,
                          },
                          pressed && { transform: [{ scale: 0.99 }] },
                        ]}
                      >
                        <Text style={{ fontFamily: F.display, fontSize: 12.5, letterSpacing: 0.6, color: active ? C.stamp : C.inkSoft, textTransform: 'uppercase', fontWeight: '800' }}>
                          {c.title}
                        </Text>
                        <Text style={{ fontFamily: F.body, fontSize: 13.5, color: C.ink, marginTop: 4, lineHeight: 18 }}>{c.plain}</Text>
                      </Pressable>
                    )
                  })}
                </View>
              )
            })}

            <Pressable
              testID="file-custom-toggle"
              onPress={() => {
                play('tap', { volume: 0.4 })
                setCustomOpen((v) => !v)
              }}
              style={{ marginTop: 4, marginBottom: 8 }}
            >
              <Text style={{ fontFamily: F.display, fontSize: 13, letterSpacing: 1, color: C.blue, textTransform: 'uppercase', textDecorationLine: 'underline' }}>
                {customOpen ? 'Hide my own charge' : 'Mint my own charge'}
              </Text>
            </Pressable>
            {customOpen ? (
              <Paper style={{ padding: 12 }}>
                <TextInput
                  testID="file-custom-input"
                  value={custom ?? ''}
                  onChangeText={(t) => {
                    setCustom(t)
                    setStrike(null)
                    if (t.trim().length > 3) setChargeId('custom')
                  }}
                  placeholder="One damning sentence…"
                  placeholderTextColor={C.muted}
                  multiline
                  style={{ fontFamily: F.body, fontSize: 15, color: C.ink, minHeight: 60, textAlignVertical: 'top' }}
                />
                {strike ? (
                  <View style={{ marginTop: 8, backgroundColor: '#FBEDE9', borderLeftWidth: 3, borderLeftColor: C.stamp, padding: 8, borderRadius: 4 }}>
                    <Text style={{ fontFamily: F.body, fontSize: 12.5, color: C.stampDeep, lineHeight: 17 }}>{strike}</Text>
                  </View>
                ) : null}
              </Paper>
            ) : null}
          </View>
        ) : null}

        {step === 2 ? (
          <View>
            <Text style={{ fontFamily: F.serif, fontSize: 17, color: C.inkSoft, fontStyle: 'italic', marginBottom: 12, lineHeight: 22 }}>
              Proof. The court accepts photographs, finger drawings, and one damning sentence.
            </Text>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
              {(
                [
                  ['photo', 'Photo', IconCamera],
                  ['draw', 'Draw', IconPencil],
                  ['say', 'Say it', IconQuote],
                ] as const
              ).map(([k, label, Icon]) => {
                const active = proof === k
                return (
                  <Pressable
                    key={k}
                    testID={`file-proof-${k}`}
                    onPress={() => {
                      play('tap', { volume: 0.5 })
                      haptic('light')
                      setProof(k)
                    }}
                    style={({ pressed }) => [
                      {
                        flex: 1,
                        backgroundColor: active ? C.ink : C.card,
                        borderWidth: 2,
                        borderColor: active ? C.ink : C.cardEdge,
                        borderRadius: radius.md,
                        paddingVertical: 12,
                        alignItems: 'center',
                        gap: 6,
                      },
                      pressed && { transform: [{ scale: 0.97 }] },
                    ]}
                  >
                    <Icon size={22} colour={active ? C.brassSoft : C.inkSoft} />
                    <Text style={{ fontFamily: F.display, fontSize: 12, letterSpacing: 1, color: active ? C.white : C.inkSoft, textTransform: 'uppercase', fontWeight: '800' }}>
                      {label}
                    </Text>
                  </Pressable>
                )
              })}
            </View>

            {proof === 'photo' ? (
              <View>
                <Booth scene={scene} face={faceSpec} onShoot={(s) => setScene(s)} />
                <View style={{ marginTop: 12 }}>
                  <Btn
                    testID="file-booth-shoot"
                    onPress={() => {
                      setProof('photo')
                    }}
                    colour={C.ink}
                    style={{ alignSelf: 'center' }}
                  >
                    Shoot it
                  </Btn>
                </View>
              </View>
            ) : null}

            {proof === 'draw' ? (
              <View>
                <DrawingPad strokes={strokes} onChange={setStrokes} height={260} />
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, justifyContent: 'center' }}>
                  <Btn variant="outline" size="sm" onPress={() => setStrokes([])} testID="file-draw-clear">
                    Clear
                  </Btn>
                </View>
              </View>
            ) : null}

            {proof === 'say' ? (
              <View>
                <Paper style={{ padding: 12 }}>
                  <TextInput
                    testID="file-say-input"
                    value={sentence}
                    onChangeText={setSentence}
                    placeholder="Say the thing you cannot unsee…"
                    placeholderTextColor={C.muted}
                    multiline
                    style={{ fontFamily: F.body, fontSize: 16, color: C.ink, minHeight: 70, textAlignVertical: 'top' }}
                  />
                </Paper>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                  {[charge?.plain ?? 'They did the thing.', 'I have witnesses. They are me.', 'The evidence is in the room.'].map((s) => (
                    <Pressable
                      key={s}
                      testID={`file-say-suggest`}
                      onPress={() => {
                        play('tap', { volume: 0.4 })
                        setSentence(s)
                      }}
                      style={{ backgroundColor: C.card, borderWidth: 1.5, borderColor: C.cardEdge, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 6 }}
                    >
                      <Text style={{ fontFamily: F.body, fontSize: 12, color: C.inkSoft }}>{s}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}
          </View>
        ) : null}

        {step === 3 ? (
          <View>
            <Paper tone="folder" style={{ padding: 16 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Label>Form PC-1 · Charge</Label>
                <Label>{who ? (who === ME ? 'yourself' : byId(who)?.name) : ''}</Label>
              </View>
              <Rule style={{ marginVertical: 10 }} />
              <Text style={{ fontFamily: F.display, fontSize: 16, letterSpacing: 0.8, color: C.ink, textTransform: 'uppercase', fontWeight: '900', lineHeight: 20 }}>
                {chargeTitle || 'Unnamed grievance'}
              </Text>
              <Text style={{ fontFamily: F.body, fontSize: 15, color: C.inkSoft, marginTop: 8, lineHeight: 21 }}>{chargePlain}</Text>
              <Rule style={{ marginVertical: 12 }} />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Face spec={faceSpec} size={44} />
                <View style={{ flex: 1 }}>
                  <Label>Exhibit</Label>
                  <Text style={{ fontFamily: F.body, fontSize: 13.5, color: C.ink, marginTop: 2 }}>
                    {proof === 'photo' ? SCENE_LABEL[scene] : proof === 'draw' ? `Finger drawing, ${strokes.length} stroke${strokes.length === 1 ? '' : 's'}` : proof === 'say' ? sentence || '—' : 'None. Bold.'}
                  </Text>
                </View>
              </View>
            </Paper>
            <Text style={{ fontFamily: F.mono, fontSize: 11.5, color: C.muted, marginTop: 12, textAlign: 'center', lineHeight: 16 }}>
              Filing puts this in front of a jury of your friends.
              {'\n'}They will vote. They will comment. They will remember.
            </Text>
          </View>
        ) : null}
      </ScrollView>

      {/* footer */}
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          flexDirection: 'row',
          gap: 10,
          padding: 16,
          paddingBottom: insets.bottom + 12,
          backgroundColor: C.paper,
          borderTopWidth: 1.5,
          borderColor: C.line,
        }}
      >
        {step > 0 ? (
          <Btn variant="outline" onPress={() => setStep((s) => (s - 1) as Step)} testID="file-back">
            Back
          </Btn>
        ) : null}
        <View style={{ flex: 1 }}>
          {step < 3 ? (
            <Btn
              testID="file-next"
              onPress={() => {
                if (!canNext) {
                  play('buzzer', { volume: 0.4 })
                  return
                }
                setStep((s) => (s + 1) as Step)
              }}
              disabled={!canNext}
              colour={C.ink}
            >
              {step === 2 ? 'Review' : 'Next'}
            </Btn>
          ) : (
            <Btn testID="file-submit" onPress={submit} size="lg" colour={C.stamp}>
              File it
            </Btn>
          )}
        </View>
      </View>

      {filed ? (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(242,236,223,0.9)', alignItems: 'center', justifyContent: 'center', zIndex: 50 }}>
          <Stamp text="FILED" size={44} rotate={-10} scale={1.4} />
          <Text style={{ fontFamily: F.mono, fontSize: 13, color: C.inkSoft, marginTop: 18 }}>The court will convene.</Text>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  )
}