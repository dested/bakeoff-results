import React from 'react'
import { View, Text, ScrollView } from 'react-native'
import { router } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { GROUND_RULES } from '../src/data/lines'
import { C, F, radius } from '../src/theme'
import { BottomBar } from '../src/ui/BottomBar'
import { Btn, Label, Paper, Rule, Stamp } from '../src/ui/primitives'
import { IconScale } from '../src/ui/icons'

export default function Rules() {
  const insets = useSafeAreaInsets()
  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <IconScale size={26} colour={C.brass} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.display, fontSize: 20, letterSpacing: 1.6, color: C.ink, textTransform: 'uppercase', fontWeight: '900' }}>Ground Rules</Text>
          <Label>posted by the door of Room 4B</Label>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 110 }} showsVerticalScrollIndicator={false}>
        <Paper tone="folder" style={{ padding: 14 }}>
          <View style={{ alignItems: 'center' }}>
            <Stamp text="PETTY COURT" colour={C.stamp} size={20} rotate={-3} />
            <Text style={{ fontFamily: F.serif, fontSize: 15, color: C.inkSoft, fontStyle: 'italic', textAlign: 'center', marginTop: 12, lineHeight: 22 }}>
              A courthouse for the small things friends do to each other. File a charge. A jury of friends votes. The Bench sentences. Everyone goes home slightly
              more fond of each other, mostly.
            </Text>
          </View>
        </Paper>

        {GROUND_RULES.map((r, i) => (
          <Paper key={i} style={{ padding: 14, marginTop: 12 }}>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
              <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontFamily: F.display, fontSize: 13, color: C.brassSoft, fontWeight: '900' }}>{i + 1}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: F.display, fontSize: 14.5, letterSpacing: 0.6, color: C.ink, textTransform: 'uppercase', fontWeight: '900', lineHeight: 19 }}>{r.title}</Text>
                <Text style={{ fontFamily: F.body, fontSize: 13.5, color: C.inkSoft, marginTop: 6, lineHeight: 19 }}>{r.body}</Text>
              </View>
            </View>
          </Paper>
        ))}

        <Rule style={{ marginVertical: 18 }} />
        <View style={{ alignItems: 'center' }}>
          <Text style={{ fontFamily: F.mono, fontSize: 11, color: C.muted, textAlign: 'center', lineHeight: 17 }}>
            Petty Court is a fiction. The crew is invented.
            {'\n'}The grudge is yours, and it clears when you say so.
          </Text>
          <View style={{ marginTop: 14 }}>
            <Btn colour={C.ink} onPress={() => router.back()}>
              Back to the docket
            </Btn>
          </View>
        </View>
      </ScrollView>
      <BottomBar />
    </View>
  )
}