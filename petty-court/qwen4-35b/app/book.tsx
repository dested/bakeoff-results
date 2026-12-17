import React, { useMemo } from 'react'
import { View, Text, ScrollView, Pressable } from 'react-native'
import { router } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { CREW, ME, byId } from '../src/data/crew'
import { CHARGE_BY_ID } from '../src/data/crimes'
import { EMPTY_DOCKET, TROUCE_LINE, characterRead } from '../src/data/lines'
import { C, F, radius } from '../src/theme'
import { useCourt } from '../src/state/store'
import { BottomBar } from '../src/ui/BottomBar'
import { Btn, Label, Paper, Rule, Stamp } from '../src/ui/primitives'
import { Face } from '../src/ui/Face'
import { IconBook } from '../src/ui/icons'
import { play } from '../src/audio/sound'
import { haptic } from '../src/audio/haptics'

function Stat({ n, label, colour = C.ink }: { n: number | string; label: string; colour?: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingVertical: 8 }}>
      <Text style={{ fontFamily: F.display, fontSize: 26, color: colour, fontWeight: '900' }}>{n}</Text>
      <Label style={{ marginTop: 2 }}>{label}</Label>
    </View>
  )
}

export default function Book() {
  const insets = useSafeAreaInsets()
  const { state, statsFor, grudgeBetween, reset } = useCourt()
  const stats = statsFor(ME)
  const read = characterRead(stats)

  const history = useMemo(
    () => state.cases.filter((c) => c.status === 'served' || c.status === 'dropped').sort((a, b) => b.createdAt - a.createdAt),
    [state.cases]
  )

  const heldByMe = useMemo(
    () =>
      Object.entries(state.grudge)
        .filter(([k, v]) => k.startsWith(ME + '>') && v > 0)
        .map(([k, v]) => ({ id: k.split('>')[1], n: v })),
    [state.grudge]
  )
  const heldAgainstMe = useMemo(
    () =>
      Object.entries(state.grudge)
        .filter(([k, v]) => k.endsWith('>' + ME) && v > 0)
        .map(([k, v]) => ({ id: k.split('>')[0], n: v })),
    [state.grudge]
  )

  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <IconBook size={26} colour={C.stamp} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.display, fontSize: 20, letterSpacing: 1.6, color: C.ink, textTransform: 'uppercase', fontWeight: '900' }}>The Book</Text>
          <Label>what the record shows</Label>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 110 }} showsVerticalScrollIndicator={false}>
        <Paper tone="folder" style={{ padding: 14 }}>
          <View style={{ flexDirection: 'row' }}>
            <Stat n={stats.filed} label="filed" colour={C.stamp} />
            <Stat n={stats.won} label="won" colour={C.teal} />
            <Stat n={stats.lost} label="lost" colour={C.plum} />
            <Stat n={stats.served} label="served" colour={C.blue} />
          </View>
          <Rule style={{ marginVertical: 8 }} />
          <Text style={{ fontFamily: F.serif, fontSize: 15, color: C.inkSoft, fontStyle: 'italic', lineHeight: 22, textAlign: 'center' }}>{read}</Text>
        </Paper>

        {heldAgainstMe.length || heldByMe.length ? (
          <Paper style={{ padding: 14, marginTop: 14 }}>
            <Label>The grudges, on the record</Label>
            {heldAgainstMe.map((h) => {
              const f = byId(h.id)
              if (!f) return null
              return (
                <View key={h.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 }}>
                  <Face spec={f.face} size={34} />
                  <Text style={{ fontFamily: F.body, fontSize: 13.5, color: C.ink, flex: 1 }}>{f.short} holds one against you.</Text>
                  <Stamp text={`×${h.n}`} colour={C.stamp} size={12} rotate={-4} />
                </View>
              )
            })}
            {heldByMe.map((h) => {
              const f = byId(h.id)
              if (!f) return null
              return (
                <View key={h.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 }}>
                  <Face spec={f.face} size={34} />
                  <Text style={{ fontFamily: F.body, fontSize: 13.5, color: C.inkSoft, flex: 1 }}>You hold one against {f.short}.</Text>
                </View>
              )
            })}
            <Text style={{ fontFamily: F.mono, fontSize: 11, color: C.muted, marginTop: 10, lineHeight: 16 }}>
              Grudges clear when a sentence is served or you make up. Nobody keeps a permanent score.
            </Text>
          </Paper>
        ) : null}

        <View style={{ marginTop: 18, marginBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Label>The record</Label>
          <View style={{ flex: 1, height: 1.5, backgroundColor: C.line }} />
        </View>

        {history.length === 0 ? (
          <Paper style={{ padding: 16, alignItems: 'center' }}>
            <Text style={{ fontFamily: F.serif, fontSize: 15, color: C.muted, fontStyle: 'italic', textAlign: 'center', lineHeight: 21 }}>{EMPTY_DOCKET[0]}</Text>
          </Paper>
        ) : (
          history.map((c) => {
            const charge = CHARGE_BY_ID[c.chargeId]
            const other = c.filedBy === ME ? c.against : c.filedBy
            const f = other === ME ? CREW[0] : byId(other) ?? CREW[0]
            const guilty = c.verdict === 'guilty'
            return (
              <Pressable
                key={c.id}
                testID={`book-case-${c.id}`}
                onPress={() => {
                  play('tap', { volume: 0.5 })
                  router.push(`/trial/${c.id}`)
                }}
                style={({ pressed }) => [
                  { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.card, borderWidth: 1.5, borderColor: C.cardEdge, borderRadius: radius.md, padding: 10, marginBottom: 8 },
                  pressed && { transform: [{ scale: 0.99 }] },
                ]}
              >
                <Face spec={f.face} size={38} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: F.display, fontSize: 12.5, letterSpacing: 0.6, color: C.inkSoft, textTransform: 'uppercase', fontWeight: '800' }}>{charge?.title}</Text>
                  <Text style={{ fontFamily: F.mono, fontSize: 10.5, color: C.muted, marginTop: 2 }}>
                    {c.no} · {c.status === 'served' ? (c.sentence?.served ? 'served' : 'pending') : c.madeUp ? 'made up' : 'dropped'}
                  </Text>
                </View>
                {c.status !== 'dropped' ? (
                  <Stamp text={guilty ? 'GUILTY' : 'NOT GUILTY'} colour={guilty ? C.stamp : C.teal} size={10} rotate={-4} />
                ) : (
                  <Stamp text={c.madeUp ? 'MADE UP' : 'DROPPED'} colour={C.teal} size={10} rotate={-4} />
                )}
              </Pressable>
            )
          })
        )}

        <View style={{ marginTop: 18 }}>
          <Btn
            variant="outline"
            colour={C.muted}
            testID="book-reset"
            onPress={() => {
              play('buzzer', { volume: 0.4 })
              reset()
            }}
          >
            Burn the Book and start again
          </Btn>
          <Text style={{ fontFamily: F.mono, fontSize: 10.5, color: C.muted, marginTop: 8, textAlign: 'center' }}>
            Wipes every case and grudge. The crew forgets. You do not.
          </Text>
        </View>
      </ScrollView>
      <BottomBar />
    </View>
  )
}