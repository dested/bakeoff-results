import React, { useEffect, useRef, useState } from 'react'
import { Animated, Easing, View, useWindowDimensions } from 'react-native'
import Svg, { G, Path as P } from 'react-native-svg'
import { Desk, Judge, Star, blue, gold, ink, lilac, mint, red, white } from './Bench'
import { Face, names } from './Faces'
import { Icon } from './Icons'
import { Suit, Vote, guilty } from './law'
import { buzz, fx } from './sound'
import { Action, Foot, Label, Plate, Pop, T, center, fill, gap, web } from './ui'
export const night = '#2f2441'
const shades = [gold, red, mint, blue, lilac, white]
export function Shower() {
  const { height } = useWindowDimensions()
  const a = useRef(new Animated.Value(0)).current
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 2500, easing: Easing.linear, useNativeDriver: !web }).start()
  }, [])
  return (
    <View pointerEvents="none" style={[fill, { overflow: 'hidden' }]}>
      {Array.from({ length: 52 }, (_, i) => {
        const k = (i * 79) % 101
        const interp = (outputRange: number[]) => a.interpolate({ inputRange: [0, 0.22, 0.5, 1], outputRange })
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              borderColor: ink,
              borderWidth: 1.1,
              borderRadius: i % 4 === 0 ? 7 : 1,
              backgroundColor: shades[i % 6],
              width: 9,
              height: i % 4 === 0 ? 9 : 17,
              top: '50%',
              left: `${k}%`,
              opacity: a.interpolate({ inputRange: [0, 0.72, 1], outputRange: [1, 1, 0] }),
              transform: [
                { translateY: interp([30, -170 - (i % 7) * 48, -120 - (i % 7) * 43, height * 0.9]) },
                { translateX: interp([(50 - k) * 4, 0, 25 * Math.cos(i), 65 * Math.sin(i)]) },
                {
                  rotate: a.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0deg', `${i % 2 ? 1 : -1}080deg`],
                  }),
                },
              ],
            }}
          />
        )
      })}
    </View>
  )
}
export function Rays({ s = 790, color = '#413154' }: { s?: number; color?: string }) {
  const v = useRef(new Animated.Value(0)).current
  useEffect(() => {
    let anim = Animated.loop(
      Animated.timing(v, { toValue: 1, duration: 32000, useNativeDriver: !web, easing: Easing.linear }),
    )
    anim.start()
    return () => anim.stop()
  }, [])
  return (
    <View pointerEvents="none" style={[fill, center, { overflow: 'hidden' }]}>
      <Animated.View
        style={{
          position: 'absolute',
          width: s,
          height: s,
          transform: [{ rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }],
        }}
      >
        <Svg width={s} height={s} viewBox="0 0 500 500">
          {Array.from({ length: 16 }, (_, i) => (
            <P key={i} fill={color} d="M250 250L222 2H278Z" transform={`rotate(${i * 22.5} 250 250)`} />
          ))}
        </Svg>
      </Animated.View>
    </View>
  )
}
function Ballot({ v, show, size }: { v: Vote; show: boolean; size: number }) {
  const a = useRef(new Animated.Value(0)).current
  useEffect(() => {
    if (show) Animated.spring(a, { toValue: 1, speed: 24, bounciness: 11, useNativeDriver: !web }).start()
  }, [show])
  return (
    <Animated.View
      style={{
        width: size,
        transform: [
          { scaleX: a.interpolate({ inputRange: [0, 0.32, 1], outputRange: [1, 0.03, 1] }) },
          { translateY: a.interpolate({ inputRange: [0, 0.43, 1], outputRange: [0, -16, 0] }) },
        ],
      }}
    >
      <Plate
        r={13}
        bg={!show ? white : v.guilty ? '#ff8067' : mint}
        style={[center, { height: size * 1.34, gap: 6 }]}
      >
        <Face id={v.id} size={size * 0.67} />
        {show ? (
          <T f="Black" n={size * 0.16}>
            {v.guilty ? 'GUILTY' : 'CLEAR'}
          </T>
        ) : (
          <Icon name="lock" size={17} />
        )}
      </Plate>
    </Animated.View>
  )
}
export function Stamp({ label, bg, size = 46 }: { label: string; bg: string; size?: number }) {
  return (
    <View style={{ transform: [{ rotate: '-7deg' }], alignSelf: 'center' }}>
      <Plate r={16} bg={bg} depth={6} style={{ padding: 5, borderWidth: 3.5 }}>
        <View
          style={{
            borderWidth: 2.2,
            borderColor: ink,
            paddingHorizontal: 17,
            paddingVertical: 3,
            borderRadius: 10,
          }}
        >
          <T n={size} f="Heavy" align="center">
            {label}
          </T>
        </View>
      </Plate>
    </View>
  )
}
function Knock({ children }: { children: React.ReactNode }) {
  const v = useRef(new Animated.Value(0)).current
  useEffect(() => {
    Animated.spring(v, { toValue: 1, speed: 35, bounciness: 5, useNativeDriver: !web }).start()
  }, [])
  return (
    <Animated.View
      style={{
        opacity: v,
        transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [2.6, 1] }) }],
      }}
    >
      {children}
    </Animated.View>
  )
}
export function Reveal({ c, w, finish }: { c: Suit; w: number; finish: () => void }) {
  const [n, count] = useState(0)
  const g = guilty(c),
    final = n >= 6
  const flash = useRef(new Animated.Value(0)).current
  const beat = useRef(new Animated.Value(0)).current
  useEffect(() => {
    if (n === 0 || n >= 7) return
    beat.setValue(1)
    Animated.spring(beat, { toValue: 0, speed: 24, bounciness: 10, useNativeDriver: !web }).start()
  }, [n])
  useEffect(() => {
    fx('roll')
    const ts = [1100, 2180, 3220, 4340, 5940, 7040, 7270, 7840].map((t, i) =>
      setTimeout(() => {
        count(i + 1)
        if (i < 5) {
          fx('vote' + i)
          buzz('light')
        }
        if (i === 5) {
          buzz('heavy')
          fx('bang')
          flash.setValue(1)
          Animated.timing(flash, { toValue: 0, duration: 320, useNativeDriver: !web }).start()
        }
        if (i === 6) {
          fx('win')
          buzz('win')
        }
      }, t),
    )
    return () => ts.forEach(clearTimeout)
  }, [])
  const yes = c.votes.slice(0, n).filter((v) => v.guilty).length
  const height = useWindowDimensions().height
  const unit = Math.min((w - 70) / 5, 67, height * 0.079)
  return (
    <View style={{ backgroundColor: night, flex: 1 }}>
      <Rays s={1100} />
      <View style={[center, { flex: 1, justifyContent: 'space-evenly', paddingTop: 18 }]}>
        <View style={[center, { gap: 7 }]}>
          <Label c={gold} n={14}>
            The jury finds
          </Label>
          <T f="Heavy" n={34} c={white}>
            {names[c.who]}…
          </T>
        </View>
        <Pop>
          <Animated.View
            style={{
              transform: [
                { translateY: beat.interpolate({ inputRange: [0, 1], outputRange: [0, n === 6 ? 13 : -6] }) },
              ],
            }}
          >
            <Svg width={w} height={Math.min(w * 0.59, height * 0.28)} viewBox="0 0 360 220">
              <G transform="translate(214 99)">
                <Judge blink={n === 5} happy={n >= 7 && !g} slam={n === 6} />
                <Desk x={-192} w={296} />
              </G>
              <Star x={34} y={44} s={0.85} color={gold} />
              <Star x={120} y={13} s={0.6} />
              <Star x={316} y={36} s={1.2} color={gold} />
              <Star x={324} y={160} s={0.7} />
            </Svg>
          </Animated.View>
        </Pop>
        <View style={gap(6)}>
          {c.votes.map((v, i) => (
            <Ballot key={i} v={v} show={n > i} size={unit} />
          ))}
        </View>
        <View style={gap(20)}>
          <View style={center}>
            <Pop key={yes}>
              <T f="Heavy" n={50} c="#ff876c">
                {yes}
              </T>
            </Pop>
            <Label c={white}>Guilty</Label>
          </View>
          <T f="Heavy" n={33} c={white}>
            –
          </T>
          <View style={center}>
            <Pop key={Math.min(n, 5) - yes}>
              <T f="Heavy" n={50} c={mint}>
                {Math.min(n, 5) - yes}
              </T>
            </Pop>
            <Label c={white}>Clear</Label>
          </View>
        </View>
        <View style={[center, { height: height * 0.135 }]}>
          {final ? (
            <Knock>
              <Stamp
                label={g ? 'GUILTY!' : 'NOT GUILTY'}
                bg={g ? '#ff735e' : mint}
                size={g ? w * 0.126 : w * 0.083}
              />
            </Knock>
          ) : (
            <Pop key={n}>
              <T n={21} c={gold} f="Heavy">
                {
                  [
                    'Ballots sealed.',
                    'One vote in…',
                    'Three to go…',
                    'Two to go…',
                    'Last vote…',
                    'Order in the court!',
                  ][n]
                }
              </T>
            </Pop>
          )}
        </View>
      </View>
      <View style={{ minHeight: 96 }}>
        {n === 8 && (
          <Pop>
            <Foot bg="transparent">
              <Action on={finish} id="finish" bg={gold} icon="arrow">
                {g ? 'See sentence' : 'See verdict'}
              </Action>
            </Foot>
          </Pop>
        )}
      </View>
      {final && <Shower />}
      <Animated.View pointerEvents="none" style={[fill, { opacity: flash, backgroundColor: white }]} />
    </View>
  )
}
