import { useEffect, useRef, useState } from 'react'
import { Animated, Easing, View } from 'react-native'
import { ink, white } from './Bench'
import { fx } from './sound'
import { center, targets, track, web } from './ui'

// Timings in seconds. Each entry presses the mounted control through the same handler as a finger.
const timeline: [number, string][] = [
  [1, 'bang'],
  [3.5, 'file'],
  [6.2, 'pick1'],
  [8.8, 'charge0'],
  [12.2, 'submit'],
  [18.8, 'Objection!'],
  [25.8, 'reveal'],
  [35.1, 'finish'],
  [38.8, 'serve'],
  [41, 'fry2'],
  [42, 'fry0'],
  [43, 'fry3'],
  [44, 'fry4'],
  [45, 'fry1'],
  [48.7, 'share'],
  [52.3, 'back'],
  [53.5, 'home'],
  [55.6, 'case131'],
]
export function Film() {
  const [point, set] = useState([0, 0])
  const a = useRef(new Animated.Value(1)).current
  useEffect(() => {
    track((x, y) => {
      set([x, y])
      a.stopAnimation()
      a.setValue(0)
      Animated.timing(a, { toValue: 1, duration: 530, useNativeDriver: !web, easing: Easing.linear }).start()
    })
    fx('theme')
    const timers = timeline.map(([at, key]) =>
      setTimeout(() => {
        let attempts = 0
        function click() {
          const btn = targets.get(key)
          if (btn) btn()
          else if (attempts++ < 12) timers.push(setTimeout(click, 80))
        }
        click()
      }, at * 1000),
    )
    return () => {
      timers.forEach(clearTimeout)
      track(() => {})
    }
  }, [])
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        center,
        {
          position: 'absolute',
          top: point[1] - 25,
          left: point[0] - 25,
          width: 50,
          height: 50,
          borderRadius: 25,
          backgroundColor: '#ffffff99',
          borderWidth: 2.5,
          borderColor: ink,
          opacity: a.interpolate({ inputRange: [0, 0.41, 1], outputRange: [0.96, 0.9, 0] }),
          transform: [{ scale: a.interpolate({ inputRange: [0, 0.21, 1], outputRange: [0.66, 0.51, 1.38] }) }],
        },
      ]}
    >
      <View style={{ width: 30, height: 30, borderRadius: 20, backgroundColor: white }} />
    </Animated.View>
  )
}
