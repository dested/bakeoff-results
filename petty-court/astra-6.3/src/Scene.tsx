import { useEffect, useRef, useState } from 'react'
import { Animated, Easing, View } from 'react-native'
import Svg, { Ellipse as E, G, Path as P } from 'react-native-svg'
import { gold, ink, paper, red, Star, white } from './Bench'
import { FaceArt } from './Faces'
import { Fry, Prop } from './Icons'
import { fx } from './sound'
import { edge, gap, Label, Tap, web } from './ui'

// The reenactment in Exhibit A is built from layers, so the hand can
// actually take the fries out of the carton and leave the carton behind.
export function Scene({ who, what }: { who: number; what: number }) {
  const [width, setWidth] = useState(330)
  const [caught, setCaught] = useState(false)
  const v = useRef(new Animated.Value(0)).current
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const f = what === 0
  function replay() {
    v.stopAnimation()
    v.setValue(0)
    setCaught(false)
    Animated.timing(v, { toValue: 1, duration: 2250, easing: Easing.linear, useNativeDriver: !web }).start()
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      fx('pop')
      setCaught(true)
    }, 1610)
  }
  useEffect(() => {
    replay()
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
  }, [])
  const scale = width / 350
  const inputRange = [0, 0.12, 0.33, 0.46, 0.51, 0.59, 0.7, 0.76, 0.9, 1]
  const move = (outputRange: number[]) =>
    v.interpolate({ inputRange, outputRange: outputRange.map((x) => x * scale) })
  const rot = (outputRange: number[]) =>
    v.interpolate({ inputRange, outputRange: outputRange.map((x) => x + 'deg') })
  const paw = [0, 0, -42, -119, -122, -113, -10, 0, 1, 0]
  const lift = [0, -1, -19, -8, 0, -27, -6, 0, 0, 0]
  return (
    <Tap label="Replay reenactment" on={replay} flat>
      <View
        style={[
          edge,
          {
            height: width * 0.4,
            backgroundColor: '#a2ddf4',
            borderRadius: 13,
            borderWidth: 1.9,
            overflow: 'hidden',
          },
        ]}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      >
        <Svg viewBox="0 0 350 140" width="100%" height="100%" preserveAspectRatio="none">
          <P d="M0 92H350V140H0Z" fill="#f4aa60" stroke={ink} strokeWidth={2.5} />
          <E cx={91} cy={123} rx={54} ry={7} fill="#ce7741" />
          <P
            d="M12 108h16m-5 7h6m125 13h32M2 132h39m266-30h11"
            stroke="#c87747"
            strokeWidth={3}
            strokeLinecap="round"
          />
          <Star x={29} y={68} s={0.6} />
          <Star x={157} y={28} s={0.67} />
        </Svg>
        <Animated.View
          style={{
            position: 'absolute',
            right: 7 * scale,
            top: 1,
            transform: [
              { translateY: move([57, 35, 0, 0, 7, 0, 0, 5, -2, 0]) },
              { rotate: rot([4, 0, -4, -6, -6, -3, 0, 5, -2, 0]) },
            ],
          }}
        >
          <Svg width={scale * 140} height={scale * 140} viewBox="0 0 100 100">
            <FaceArt id={who} happy={caught} />
          </Svg>
        </Animated.View>
        {f && (
          <View style={{ position: 'absolute', left: 42 * scale, top: 29 * scale }}>
            <Svg width={scale * 100} height={scale * 100} viewBox="0 0 60 60">
              <G stroke={ink} strokeWidth={1.8} strokeLinejoin="round">
                <Fry x={-11} y={9} r={-21} />
                <Fry x={11} y={8} r={24} />
              </G>
            </Svg>
          </View>
        )}
        <Animated.View
          style={{
            position: 'absolute',
            left: 42 * scale,
            top: 29 * scale,
            transform: [
              { translateX: move(paw.map((x, i) => (i < 5 ? 0 : 122 + x))) },
              { translateY: move(lift.map((x, i) => (i < 5 ? 0 : x))) },
              { rotate: rot([0, 0, 0, 0, 0, 11, 15, 21, 21, 21]) },
            ],
          }}
        >
          {f ? (
            <Svg width={scale * 100} height={scale * 100} viewBox="0 0 60 60">
              <G stroke={ink} strokeWidth={1.8} strokeLinejoin="round">
                <Fry x={-7} y={2} r={-9} />
                <Fry x={7} y={5} r={9} />
                <Fry y={-2} />
              </G>
            </Svg>
          ) : (
            <Prop kind={what} size={96 * scale} />
          )}
        </Animated.View>
        {f && (
          <View style={{ position: 'absolute', left: 42 * scale, top: 29 * scale }}>
            <Svg width={scale * 100} height={scale * 100} viewBox="0 0 60 60">
              <P
                d="M9 25Q30 41 51 25L46 55H14Z"
                stroke={ink}
                strokeWidth={1.9}
                strokeLinejoin="round"
                fill={red}
              />
              <P d="M21 41q10 11 18 0" fill="none" stroke={white} strokeLinecap="round" strokeWidth={4} />
            </Svg>
          </View>
        )}
        <Animated.View
          style={{
            position: 'absolute',
            left: 190 * scale,
            top: 56 * scale,
            transform: [{ translateX: move(paw) }, { translateY: move(lift) }],
          }}
        >
          <Svg width={scale * 62} height={scale * 58} viewBox="0 0 62 58">
            <G strokeWidth={3} strokeLinecap="round" stroke={ink}>
              <P
                d="M58 27C48 17 48 6 29 7Q8 4 11 16Q4 21 9 28Q6 37 19 41L31 43Q39 54 53 48Q65 40 58 27Z"
                fill={
                  ['#fff6de', '#57515a', gold, white, '#db9357', '#92d351', '#3d3845', '#ffe4ac', paper][who]
                }
              />
              <P d="M11 16l13 2M9 28l13 2" />
            </G>
          </Svg>
        </Animated.View>
        <View style={[gap(5), { position: 'absolute', top: 7, left: 8 }]}>
          <View
            style={{
              borderRadius: 8,
              width: 9,
              height: 9,
              backgroundColor: red,
              borderWidth: 1.3,
              borderColor: ink,
            }}
          />
          <Label n={10}>Reenactment</Label>
        </View>
      </View>
    </Tap>
  )
}
