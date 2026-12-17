import { useEffect, useRef } from 'react'
import { Animated, Easing, View } from 'react-native'
import Svg, { Path as P } from 'react-native-svg'
import { blue, gold, ink, lilac, mint, peach, red, white } from './Bench'
import { Face } from './Faces'
import { Icon, Prop } from './Icons'
import { Suit, crimes, goal } from './law'
import { Pop, Tap, center, edge, gap, row, web } from './ui'

function Battery({ n }: { n: number }) {
  return (
    <View style={[row, { paddingVertical: 22 }]}>
      <View style={[edge, gap(3), { height: 112, borderWidth: 4, backgroundColor: white, padding: 8 }]}>
        {[1, 2, 3, 4, 5].map((i) => (
          <View key={i} style={{ borderRadius: 7, width: 36, height: 84, backgroundColor: '#dfddcf' }}>
            {n >= i && <Pop style={{ flex: 1, borderRadius: 7, backgroundColor: n === 1 ? red : '#51c78d' }} />}
          </View>
        ))}
      </View>
      <View style={[edge, { width: 13, height: 55, backgroundColor: ink }]} />
      <View style={{ position: 'absolute', left: 92 }}>
        <Svg width={58} height={90} viewBox="0 0 58 90">
          <P
            d="M32 3L5 52H25L19 87L53 35H33Z"
            fill={gold}
            stroke={ink}
            strokeWidth={4}
            strokeLinejoin="round"
          />
        </Svg>
      </View>
    </View>
  )
}
function Television({ id, n }: { id: number; n: number }) {
  return (
    <View style={[edge, row, { backgroundColor: lilac, borderWidth: 4, padding: 10, gap: 12 }]}>
      <View
        style={[
          edge,
          center,
          { backgroundColor: blue, width: 164, height: 130, borderWidth: 3, overflow: 'hidden' },
        ]}
      >
        <Pop key={n}>
          <Face id={1 + ((id + n) % 8)} size={92} happy={n % 2 === 0} />
        </Pop>
        <View style={{ position: 'absolute', top: 6, left: 6, transform: [{ rotate: '180deg' }] }}>
          <Svg width={33} height={20} viewBox="0 0 33 20">
            <P
              d="M2 1L16 10L2 19ZM17 1L31 10L17 19Z"
              fill={white}
              stroke={ink}
              strokeWidth={2}
              strokeLinejoin="round"
            />
          </Svg>
        </View>
      </View>
      <View style={{ gap: 8 }}>
        {[0, 1].map((i) => (
          <View
            key={i}
            style={[
              center,
              edge,
              {
                width: 24,
                height: 24,
                backgroundColor: white,
                transform: [{ rotate: n * 80 + i * 45 + 'deg' }],
              },
            ]}
          >
            <View style={{ height: 3, width: 16, backgroundColor: ink }} />
          </View>
        ))}
        <Icon name="sound" />
      </View>
    </View>
  )
}
function Tuck({ id, n }: { id: number; n: number }) {
  return (
    <View style={[edge, center, { width: 151, height: 160, backgroundColor: white, overflow: 'hidden' }]}>
      <View style={{ position: 'absolute', top: 7 }}>
        <Face id={id} size={77} happy={n > 1} />
      </View>
      <View
        style={[
          edge,
          center,
          { position: 'absolute', bottom: -5, backgroundColor: blue, width: 160, height: 91 },
        ]}
      >
        <Icon name="heart" size={36} color={ink} fill={red} />
      </View>
      {[0, 1, 2, 3].map(
        (i) =>
          n > i && (
            <Pop
              key={i}
              style={{
                position: 'absolute',
                top: i < 2 ? -12 : 128,
                left: i === 0 || i === 3 ? -25 : 97,
                transform: [{ rotate: '35deg' }],
                width: 65,
                height: 50,
                borderRadius: 12,
                borderWidth: 2.4,
                backgroundColor: lilac,
                borderColor: ink,
              }}
            />
          ),
      )}
    </View>
  )
}
function Record({ n }: { n: number }) {
  const r = useRef(new Animated.Value(0)).current
  useEffect(() => {
    const a = Animated.loop(
      Animated.timing(r, { toValue: 1, duration: 2450, useNativeDriver: !web, easing: Easing.linear }),
    )
    a.start()
    return () => a.stop()
  }, [])
  return (
    <Animated.View
      style={[
        center,
        {
          width: 156,
          height: 156,
          borderRadius: 80,
          backgroundColor: ink,
          transform: [{ rotate: r.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }],
        },
      ]}
    >
      {[140, 118, 103].map((d) => (
        <View
          key={d}
          style={[edge, { borderColor: '#544955', position: 'absolute', width: d, height: d, borderRadius: d }]}
        />
      ))}
      <View
        style={[
          center,
          { width: 73, height: 73, backgroundColor: [lilac, mint, blue, peach, red][n % 5], borderRadius: 40 },
        ]}
      >
        <Prop kind={5} size={48} />
      </View>
    </Animated.View>
  )
}
export function ServiceArt({ c, n, act }: { c: Suit; n: number; act: () => void }) {
  const what = c.what,
    max = crimes[what].count,
    cur = n === goal(c) ? max : n % max
  const shake = useRef(new Animated.Value(0)).current
  useEffect(() => {
    shake.setValue(0)
    Animated.timing(shake, { toValue: 1, duration: 360, useNativeDriver: !web }).start()
  }, [n])
  const swing = what === 1 ? 18 : what === 2 ? 6 : 0
  return (
    <Tap
      label={crimes[what].action}
      on={act}
      sound={'note' + cur}
      style={[center, { height: 165, minWidth: 225 }]}
    >
      <Animated.View
        style={{
          transform: [
            {
              translateY: shake.interpolate({
                inputRange: [0, 0.4, 1],
                outputRange: [0, what === 8 ? 25 : 0, 0],
              }),
            },
            {
              scaleY: shake.interpolate({ inputRange: [0, 0.4, 1], outputRange: [1, what === 8 ? 0.7 : 1, 1] }),
            },
            {
              rotate: shake.interpolate({
                inputRange: [0, 0.18, 0.36, 0.54, 0.72, 1],
                outputRange: [0, 1, -1, 0.7, -0.55, 0].map((x) => swing * x + 'deg'),
              }),
            },
          ],
        }}
      >
        {what === 2 ? (
          <Battery n={cur} />
        ) : what === 3 ? (
          <Television id={c.who} n={cur} />
        ) : what === 5 ? (
          <Record n={cur} />
        ) : what === 6 ? (
          <Tuck id={c.by} n={cur} />
        ) : what === 8 ? (
          <Pop key={n}>
            <Face id={c.who} happy={n > 0} size={143} />
          </Pop>
        ) : (
          <Pop key={n}>
            <Prop kind={what} size={155} />
          </Pop>
        )}
      </Animated.View>
    </Tap>
  )
}
