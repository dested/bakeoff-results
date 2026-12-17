import React, { useEffect, useRef } from 'react'
import { Animated, Easing, View, StyleSheet } from 'react-native'
import { onHapticVisual } from '../audio/haptics'

export function ShakeHost({ children }: { children: React.ReactNode }) {
  const y = useRef(new Animated.Value(0)).current
  const s = useRef(new Animated.Value(1)).current
  const flash = useRef(new Animated.Value(0)).current

  useEffect(() => {
    return onHapticVisual((strength) => {
      const amp = 2 + strength * 5
      Animated.sequence([
        Animated.timing(y, { toValue: amp, duration: 40, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(y, { toValue: -amp * 0.6, duration: 45, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(y, { toValue: 0, duration: 60, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      ]).start()
      s.setValue(1 - strength * 0.012)
      Animated.spring(s, { toValue: 1, useNativeDriver: true, friction: 6, tension: 180 }).start()
      flash.setValue(strength * 0.1)
      Animated.timing(flash, { toValue: 0, duration: 160, useNativeDriver: true }).start()
    })
  }, [y, s, flash])

  return (
    <View style={{ flex: 1 }}>
      <Animated.View style={{ flex: 1, transform: [{ translateY: y }, { scale: s }] }}>{children}</Animated.View>
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: '#22262E', opacity: flash, zIndex: 999 },
        ]}
      />
    </View>
  )
}