import React, { useMemo } from 'react'
import { View, Text, ScrollView, Pressable } from 'react-native'
import { router } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { CREW, ME, byId } from '../src/data/crew'
import { CHARGE_BY_ID } from '../src/data/crimes'
import { EMPTY_DOCKET, TROUCE_LINE } from '../src/data/lines'
import { C, F, radius, shadow } from '../src/theme'
import { useCourt } from '../src/state/store'
import { BottomBar } from '../src/ui/BottomBar'
import { CaseCard, SectionTitle, statusMeta, whoLabel } from '../src/ui/CaseCard'
import { Btn, Label, Paper, Rule, Stamp } from '../src/ui/primitives'
import { Face } from '../src/ui/Face'
import { IconGavel, IconScale } from '../src/ui/icons'
import { mulberry32 } from '../src/lib/rng'
import { play } from '../src/audio/sound'
import { haptic } from '../src/audio/haptics'

export default function Docket() {
  const insets = useSafeAreaInsets()
  const { state, incoming, mine, statsFor, grudgeBetween } = useCourt()
  const stats = statsFor(ME)

  const awaiting = useMemo(() => incoming.filter((c) => c.status === 'filed'), [incoming])
  const active = useMemo(() => mine.filter((c) => c.status !== 'served' && c.status !== 'dropped'), [mine])
  const served = useMemo(() => state.cases.filter((c) => c.status === 'served' || c.status === 'dropped'), [state.cases])

  const holders = useMemo(() => {
    return CREW.map((f) => ({ f, n: grudgeBetween(f.id, ME) })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n)
  }, [grudgeBetween])

  const recentLosses = useMemo(() => {
    const losses = state.cases
      .filter((c) => c.against === ME && c.verdict === 'guilty')
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 3)
    return losses.length >= 3
  }, [state.cases])

  const rumour = useMemo(() => {
    const rnd = mulberry32(7)
    const f = CREW[Math.floor(rnd() * CREW.length)]
    return `${f.short} is telling people about ${f.holds[0]?.toLowerCase() ?? 'something'}.`
  }, [])

  if (!state.ready) {
    return (
      <View style={{ flex: 1, backgroundColor: C.paper, alignItems: 'center', justifyContent: 'center' }}>
        <IconScale size={44} colour={C.muted} />
      </View>
    )
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 14, paddingHorizontal: 16, paddingBottom: 150 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Wordmark */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 }}>
          <View style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
            <IconGavel size={22} colour={C.brassSoft} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.display, fontSize: 26, letterSpacing: 1.2, color: C.ink, textTransform: 'uppercase', fontWeight: '900', lineHeight: 27 }}>
              Petty Court
            </Text>
            <Text style={{ fontFamily: F.mono, fontSize: 10, letterSpacing: 0.6, color: C.muted, marginTop: 2 }}>
              Municipal Court of Minor Grievances
            </Text>
          </View>
          <Pressable
            testID="open-rules"
            onPress={() => {
              play('tap', { volume: 0.4 })
              router.push('/rules')
            }}
            style={{ width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, borderColor: C.cardEdge, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card }}
          >
            <Text style={{ fontFamily: F.serif, fontSize: 17, color: C.inkSoft, fontStyle: 'italic' }}>i</Text>
          </Pressable>
        </View>

        <View style={{ marginTop: 10, marginBottom: 6 }}>
          <Rule />
        </View>

        {/* Summons band */}
        {awaiting.length > 0 ? (
          <Pressable
            testID="summons"
            onPress={() => {
              play('stamp', { volume: 0.7 })
              haptic('medium')
              router.push(`/trial/${awaiting[0].id}`)
            }}
            style={({ pressed }) => [
              {
                backgroundColor: C.night,
                borderRadius: radius.lg,
                padding: 14,
                marginBottom: 6,
                borderWidth: 2,
                borderColor: C.ink,
                ...shadow(2),
              },
              pressed && { transform: [{ scale: 0.99 }] },
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ backgroundColor: C.stamp, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 }}>
                <Text style={{ fontFamily: F.display, fontSize: 12, letterSpacing: 1.4, color: C.white, fontWeight: '900' }}>
                  SUMMONS
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: F.body, fontSize: 15, color: C.white, fontWeight: '700' }}>
                  {awaiting.length === 1 ? 'You are being sued.' : `${awaiting.length} cases against you.`}
                </Text>
                <Text style={{ fontFamily: F.mono, fontSize: 11, color: '#B9B3A4', marginTop: 3 }}>
                  {whoLabel(awaiting[0].filedBy)} filed: “{CHARGE_BY_ID[awaiting[0].chargeId]?.title.slice(0, 42)}…”
                </Text>
              </View>
            </View>
          </Pressable>
        ) : (
          <Paper tone="folder" style={{ padding: 14, marginBottom: 6 }}>
            <Text style={{ fontFamily: F.body, fontSize: 14, color: C.inkSoft, lineHeight: 19 }}>
              {EMPTY_DOCKET[0]}
            </Text>
          </Paper>
        )}

        {recentLosses ? (
          <Paper style={{ padding: 12, marginBottom: 6, borderColor: C.brass, backgroundColor: '#FBF3E0' }}>
            <Label colour={C.brass}>A note from the Bench</Label>
            <Text style={{ fontFamily: F.body, fontSize: 13.5, color: C.inkSoft, marginTop: 5, lineHeight: 18 }}>{TROUCE_LINE}</Text>
          </Paper>
        ) : null}

        <SectionTitle count={awaiting.length} colour={C.stamp}>
          Against you
        </SectionTitle>
        {awaiting.length === 0 ? (
          <Text style={{ fontFamily: F.mono, fontSize: 12, color: C.muted, marginBottom: 8 }}>Nothing. Enjoy it.</Text>
        ) : (
          awaiting.map((c) => <CaseCard key={c.id} c={c} />)
        )}

        <SectionTitle count={active.length}>Your cases</SectionTitle>
        {active.length === 0 ? (
          <Text style={{ fontFamily: F.mono, fontSize: 12, color: C.muted, marginBottom: 8 }}>
            You have filed nothing. Suspicious.
          </Text>
        ) : (
          active.map((c) => <CaseCard key={c.id} c={c} />)
        )}

        {/* Grudges held */}
        {holders.length > 0 ? (
          <>
            <SectionTitle count={holders.length} colour={C.plum}>
              Grudges held of you
            </SectionTitle>
            <Paper style={{ padding: 12 }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                {holders.slice(0, 6).map(({ f, n }) => (
                  <Pressable
                    key={f.id}
                    testID={`grudge-${f.id}`}
                    onPress={() => {
                      play('tap', { volume: 0.4 })
                      router.push('/crew')
                    }}
                    style={{ alignItems: 'center', width: 62 }}
                  >
                    <Face spec={f.face} size={46} />
                    <Text style={{ fontFamily: F.display, fontSize: 10.5, letterSpacing: 0.6, color: C.inkSoft, marginTop: 4, textTransform: 'uppercase' }}>
                      {f.short}
                    </Text>
                    <View style={{ backgroundColor: C.plum, borderRadius: 999, paddingHorizontal: 6, paddingVertical: 1, marginTop: 2 }}>
                      <Text style={{ fontFamily: F.mono, fontSize: 9, color: C.white }}>{n}×</Text>
                    </View>
                  </Pressable>
                ))}
              </View>
              <Text style={{ fontFamily: F.body, fontSize: 12.5, color: C.muted, marginTop: 10, lineHeight: 17 }}>
                They hold it. Serve a sentence or make up and the Book clears it.
              </Text>
            </Paper>
          </>
        ) : null}

        <SectionTitle count={served.length} colour={C.teal}>
          Closed
        </SectionTitle>
        {served.length === 0 ? (
          <Text style={{ fontFamily: F.mono, fontSize: 12, color: C.muted, marginBottom: 8 }}>The Book is empty.</Text>
        ) : (
          served.slice(0, 4).map((c) => <CaseCard key={c.id} c={c} compact />)
        )}

        <View style={{ height: 20 }} />
        <Text style={{ fontFamily: F.mono, fontSize: 10.5, color: C.muted, textAlign: 'center', lineHeight: 15 }}>
          {rumour}
        </Text>
      </ScrollView>

      {/* CTA */}
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 62 + insets.bottom,
          paddingHorizontal: 16,
          paddingBottom: 8,
          backgroundColor: C.paper,
          paddingTop: 10,
          borderTopWidth: 1.5,
          borderColor: C.line,
        }}
      >
        <Btn
          testID="file-cta"
          onPress={() => {
            play('whoosh', { volume: 0.5 })
            haptic('medium')
            router.push('/file')
          }}
          size="lg"
          colour={C.stamp}
          style={{ flexDirection: 'row', gap: 10 }}
        >
          <Text style={{ fontFamily: F.display, fontSize: 19, letterSpacing: 1.4, color: C.white, fontWeight: '900', textTransform: 'uppercase' }}>
            File a charge
          </Text>
        </Btn>
      </View>

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
        <BottomBar />
      </View>
    </View>
  )
}