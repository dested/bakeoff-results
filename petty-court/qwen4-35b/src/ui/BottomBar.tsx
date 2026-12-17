import React from 'react'
import { View, Text, Pressable } from 'react-native'
import { usePathname, router } from 'expo-router'
import { C, F, shadow } from '../theme'
import { IconBook, IconCrew, IconGavel } from './icons'
import { play } from '../audio/sound'
import { haptic } from '../audio/haptics'

const TABS = [
  { href: '/docket', label: 'Docket', Icon: IconGavel, testID: 'tab-docket' },
  { href: '/book', label: 'The Book', Icon: IconBook, testID: 'tab-book' },
  { href: '/crew', label: 'Crew', Icon: IconCrew, testID: 'tab-crew' },
]

export function BottomBar() {
  const pathname = usePathname()
  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: C.card,
        borderTopWidth: 2,
        borderColor: C.ink,
        paddingBottom: 6,
        paddingTop: 6,
        paddingHorizontal: 6,
        ...shadow(2),
      }}
    >
      {TABS.map((t) => {
        const active = pathname === t.href || (t.href === '/docket' && pathname === '/')
        const colour = active ? C.stamp : C.muted
        return (
          <Pressable
            key={t.href}
            testID={t.testID}
            accessibilityRole="button"
            onPress={() => {
              play('whoosh', { volume: 0.35 })
              haptic('light')
              router.replace(t.href as any)
            }}
            style={{ flex: 1, alignItems: 'center', paddingVertical: 6, borderRadius: 10, backgroundColor: active ? 'rgba(200,64,46,0.07)' : 'transparent' }}
          >
            <t.Icon size={22} colour={colour} />
            <Text
              style={{
                fontFamily: F.display,
                fontSize: 11,
                letterSpacing: 1.1,
                textTransform: 'uppercase',
                color: colour,
                marginTop: 3,
                fontWeight: active ? '900' : '700',
              }}
            >
              {t.label}
            </Text>
            <View style={{ position: 'absolute', top: -6, height: 3, width: active ? 44 : 0, backgroundColor: C.brass, borderRadius: 2 }} />
          </Pressable>
        )
      })}
    </View>
  )
}