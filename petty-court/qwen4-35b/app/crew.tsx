import React, { useState } from 'react'
import { View, Text, ScrollView, Pressable } from 'react-native'
import { router } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { CREW, ME } from '../src/data/crew'
import { C, F, radius } from '../src/theme'
import { useCourt } from '../src/state/store'
import { BottomBar } from '../src/ui/BottomBar'
import { Btn, Label, Paper, Rule } from '../src/ui/primitives'
import { Face } from '../src/ui/Face'
import { IconCrew } from '../src/ui/icons'
import { play } from '../src/audio/sound'
import { haptic } from '../src/audio/haptics'

export default function Crew() {
  const insets = useSafeAreaInsets()
  const { grudgeBetween } = useCourt()
  const [open, setOpen] = useState<string | null>(null)

  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <IconCrew size={26} colour={C.plum} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.display, fontSize: 20, letterSpacing: 1.6, color: C.ink, textTransform: 'uppercase', fontWeight: '900' }}>The Crew</Text>
          <Label>the jury pool · the accused pool · your friends</Label>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 110 }} showsVerticalScrollIndicator={false}>
        <Paper style={{ padding: 12, marginBottom: 14 }}>
          <Text style={{ fontFamily: F.serif, fontSize: 14.5, color: C.inkSoft, fontStyle: 'italic', lineHeight: 21 }}>
            Everyone here is a fixture of your group chat. They vote in character, they remember, and they are all slightly wrong. Tap a face for the file.
          </Text>
        </Paper>

        {CREW.map((f) => {
          const isOpen = open === f.id
          const grudge = grudgeBetween(f.id, ME)
          return (
            <View key={f.id} style={{ marginBottom: 10 }}>
              <Pressable
                testID={`crew-${f.id}`}
                onPress={() => {
                  play('tap', { volume: 0.5 })
                  haptic('light')
                  setOpen(isOpen ? null : f.id)
                }}
                style={({ pressed }) => [
                  {
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    backgroundColor: isOpen ? f.tint : C.card,
                    borderWidth: 2,
                    borderColor: isOpen ? f.colour : C.cardEdge,
                    borderRadius: radius.lg,
                    padding: 12,
                  },
                  pressed && { transform: [{ scale: 0.99 }] },
                ]}
              >
                <Face spec={f.face} size={54} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: F.display, fontSize: 16, letterSpacing: 0.8, color: C.ink, textTransform: 'uppercase', fontWeight: '900' }}>{f.short}</Text>
                  <Text style={{ fontFamily: F.mono, fontSize: 10.5, color: f.colour, marginTop: 2 }}>{f.tag}</Text>
                  {grudge > 0 ? <Label style={{ marginTop: 2 }}>holds one against you</Label> : null}
                </View>
                <Text style={{ fontFamily: F.display, fontSize: 18, color: C.muted }}>{isOpen ? '−' : '+'}</Text>
              </Pressable>

              {isOpen ? (
                <Paper style={{ marginTop: 6, padding: 14, borderColor: f.colour }}>
                  <Text style={{ fontFamily: F.body, fontSize: 14, color: C.ink, lineHeight: 20 }}>{f.blurb}</Text>
                  <Rule style={{ marginVertical: 10 }} />
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Label>Juror style</Label>
                    <Text style={{ fontFamily: F.display, fontSize: 13, color: f.colour, textTransform: 'uppercase', letterSpacing: 1, fontWeight: '800' }}>{f.juror.style}</Text>
                    <View style={{ flex: 1 }} />
                    <Label>bias</Label>
                    <View style={{ width: 70, height: 8, backgroundColor: C.cardEdge, borderRadius: 4, overflow: 'hidden' }}>
                      <View style={{ width: `${f.juror.bias * 100}%`, height: '100%', backgroundColor: f.colour }} />
                    </View>
                  </View>
                  <Text style={{ fontFamily: F.body, fontSize: 13, color: C.inkSoft, marginTop: 8, lineHeight: 18, fontStyle: 'italic' }}>{f.juror.notes}</Text>
                  {f.holds.length ? (
                    <View style={{ marginTop: 10 }}>
                      <Label>on the record against you</Label>
                      {f.holds.map((h, i) => (
                        <Text key={i} style={{ fontFamily: F.body, fontSize: 12.5, color: C.inkSoft, marginTop: 4, lineHeight: 17 }}>
                          • {h}
                        </Text>
                      ))}
                    </View>
                  ) : null}
                  <View style={{ marginTop: 12 }}>
                    <Btn
                      testID={`crew-file-${f.id}`}
                      colour={f.colour}
                      size="sm"
                      onPress={() => {
                        play('stamp', { volume: 0.6 })
                        router.push({ pathname: '/file', params: { who: f.id } })
                      }}
                    >
                      File against {f.short}
                    </Btn>
                  </View>
                </Paper>
              ) : null}
            </View>
          )
        })}
      </ScrollView>
      <BottomBar />
    </View>
  )
}