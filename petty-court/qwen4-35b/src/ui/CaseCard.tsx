import React from 'react'
import { View, Text, Pressable } from 'react-native'
import { router } from 'expo-router'
import { CHARGE_BY_ID } from '../data/crimes'
import { CREW, ME, YOU, byId } from '../data/crew'
import { C, F, radius, shadow } from '../theme'
import { Face } from './Face'
import { Label, Rule, Stamp } from './primitives'
import { play } from '../audio/sound'
import { haptic } from '../audio/haptics'
import type { CourtCase } from '../state/store'

export function statusMeta(c: CourtCase) {
  if (c.status === 'dropped') return c.madeUp ? { text: 'MADE UP', colour: C.teal } : { text: 'DROPPED', colour: C.muted }
  if (c.status === 'filed') return { text: 'AWAITING PLEA', colour: C.brass }
  if (c.status === 'plea') return { text: 'DEFENCE FILED', colour: C.blue }
  if (c.status === 'jury') return { text: 'WITH THE JURY', colour: C.plum }
  if (c.status === 'verdict') return { text: 'NOT GUILTY', colour: C.teal }
  if (c.status === 'sentence') return { text: 'SENTENCE PENDING', colour: C.stamp }
  return { text: 'SERVED', colour: C.teal }
}

export function otherFace(c: CourtCase) {
  const other = c.filedBy === ME ? c.against : c.filedBy
  if (other === ME) return YOU.face
  return (byId(other) ?? CREW[0]).face
}

export function whoLabel(id: string) {
  return id === ME ? 'You' : byId(id)?.short ?? 'Someone'
}

export function CaseCard({ c, onPress, compact }: { c: CourtCase; onPress?: () => void; compact?: boolean }) {
  const charge = CHARGE_BY_ID[c.chargeId]
  const meta = statusMeta(c)
  const accent = c.filedBy === ME ? C.stamp : C.blue
  const go = () => {
    play('tap', { volume: 0.5 })
    haptic('light')
    ;(onPress ?? (() => router.push(`/trial/${c.id}`)))()
  }
  return (
    <Pressable
      testID={`case-${c.id}`}
      onPress={go}
      style={({ pressed }) => [
        {
          backgroundColor: C.card,
          borderWidth: 1.5,
          borderColor: C.cardEdge,
          borderRadius: radius.lg,
          padding: 12,
          marginBottom: 10,
          ...shadow(1),
        },
        pressed && { transform: [{ scale: 0.99 }] },
      ]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ position: 'relative' }}>
          <Face spec={otherFace(c)} size={compact ? 38 : 46} />
          <View
            style={{
              position: 'absolute',
              top: -4,
              right: -4,
              width: 16,
              height: 16,
              borderRadius: 8,
              backgroundColor: accent,
              borderWidth: 2,
              borderColor: C.card,
            }}
          />
        </View>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Label colour={C.muted}>{c.no}</Label>
            <View style={{ flex: 1 }} />
            <View style={{ backgroundColor: meta.colour, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 }}>
              <Text style={{ fontFamily: F.display, fontSize: 9.5, letterSpacing: 1, color: C.white, fontWeight: '800' }}>{meta.text}</Text>
            </View>
          </View>
          <Text
            numberOfLines={2}
            style={{ fontFamily: F.body, fontSize: compact ? 13.5 : 15, fontWeight: '700', color: C.ink, marginTop: 3, lineHeight: 18 }}
          >
            {charge?.plain ?? 'An unnamed grievance'}
          </Text>
          <Text style={{ fontFamily: F.mono, fontSize: 10.5, color: C.muted, marginTop: 4 }}>
            {c.filedBy === ME ? 'You filed against ' + whoLabel(c.against) : whoLabel(c.filedBy) + ' filed against you'}
          </Text>
        </View>
      </View>
    </Pressable>
  )
}

export function SectionTitle({ children, count, colour = C.ink }: { children: React.ReactNode; count?: number; colour?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 18, marginBottom: 8 }}>
      <Text style={{ fontFamily: F.display, fontSize: 15, letterSpacing: 1.6, textTransform: 'uppercase', color: colour, fontWeight: '800' }}>
        {children}
      </Text>
      {count !== undefined ? (
        <View style={{ backgroundColor: colour, borderRadius: 999, minWidth: 20, height: 20, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 }}>
          <Text style={{ fontFamily: F.display, fontSize: 11, color: C.white, fontWeight: '800' }}>{count}</Text>
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <Rule colour={C.line} />
      </View>
    </View>
  )
}

