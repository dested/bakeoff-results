import React, { useRef, useState } from 'react'
import { View, Text, PanResponder, Pressable } from 'react-native'
import Svg, { Path, Circle, Rect, Ellipse, G, Line } from 'react-native-svg'
import { C, F, radius } from '../theme'
import { Face } from './Face'
import type { FaceSpec } from '../data/crew'

const INK = '#22262E'

export type Stroke = number[][]

export function strokeToPath(stroke: Stroke, w: number, h: number) {
  if (!stroke.length) return ''
  const pts = stroke.map(([x, y]) => [x * w, y * h])
  let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`
  for (let i = 1; i < pts.length; i++) {
    const [x, y] = pts[i]
    const [px, py] = pts[i - 1]
    const mx = (px + x) / 2
    const my = (py + y) / 2
    d += ` Q ${px.toFixed(1)} ${py.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`
  }
  const last = pts[pts.length - 1]
  d += ` L ${last[0].toFixed(1)} ${last[1].toFixed(1)}`
  return d
}

export function DrawingPreview({ strokes, size = 120, bg = C.card }: { strokes: Stroke[]; size?: number; bg?: string }) {
  return (
    <View style={{ width: size, height: size, borderRadius: radius.md, overflow: 'hidden', backgroundColor: bg, borderWidth: 1.5, borderColor: C.cardEdge }}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100">
        {strokes.map((s, i) => (
          <Path key={i} d={strokeToPath(s, 100, 100)} stroke={INK} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        ))}
      </Svg>
    </View>
  )
}

export function DrawingPad({
  strokes,
  onChange,
  height = 240,
  colour = INK,
  width = 4,
}: {
  strokes: Stroke[]
  onChange: (s: Stroke[]) => void
  height?: number
  colour?: string
  width?: number
}) {
  const [live, setLive] = useState<Stroke | null>(null)
  const sizeRef = useRef({ w: 300, h: height })

  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        const { locationX, locationY } = evt.nativeEvent
        const { w, h } = sizeRef.current
        setLive([[locationX / w, locationY / h]])
      },
      onPanResponderMove: (evt) => {
        const { locationX, locationY } = evt.nativeEvent
        const { w, h } = sizeRef.current
        setLive((prev) => (prev ? [...prev, [locationX / w, locationY / h]] : [[locationX / w, locationY / h]]))
      },
      onPanResponderRelease: () => {
        setLive((prev) => {
          if (prev && prev.length > 1) onChange([...strokes, prev])
          return null
        })
      },
      onPanResponderTerminationRequest: () => false,
    })
  ).current

  return (
    <View
      {...responder.panHandlers}
      onLayout={(e) => {
        sizeRef.current = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height }
      }}
      style={{
        height,
        backgroundColor: '#FFFDF8',
        borderWidth: 2,
        borderColor: C.ink,
        borderRadius: radius.lg,
        overflow: 'hidden',
      }}
      testID="drawing-pad"
    >
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
        {/* faint guide grid so it reads as a sketch pad */}
        {[20, 40, 60, 80].map((v) => (
          <Line key={'h' + v} x1={0} y1={v} x2={100} y2={v} stroke={C.line} strokeWidth={0.4} strokeDasharray="2 3" />
        ))}
        {strokes.map((s, i) => (
          <Path key={i} d={strokeToPath(s, 100, 100)} stroke={colour} strokeWidth={width} fill="none" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        ))}
        {live ? <Path d={strokeToPath(live, 100, 100)} stroke={colour} strokeWidth={width} fill="none" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" /> : null}
      </Svg>
      {strokes.length === 0 && !live ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.mono, fontSize: 12, color: C.muted, textAlign: 'center', paddingHorizontal: 20 }}>
            Draw it with your finger.
            {'\n'}It does not have to be good.
          </Text>
        </View>
      ) : null}
    </View>
  )
}

/* ---------------- Evidence booth ---------------- */

export const SCENES = ['fries', 'charger', 'shower', 'fridge', 'bus', 'sunset'] as const
export type Scene = (typeof SCENES)[number]

export const SCENE_LABEL: Record<Scene, string> = {
  fries: 'The basket, after',
  charger: 'The socket, abandoned',
  shower: 'The shower, occupied',
  fridge: 'The shelf, restocked',
  bus: 'The bus, broadcast',
  sunset: 'The sunset, unshared',
}

function SceneArt({ scene }: { scene: Scene }) {
  switch (scene) {
    case 'fries':
      return (
        <G>
          <Rect x={0} y={62} width={100} height={38} fill="#C99A62" />
          <Rect x={0} y={62} width={100} height={4} fill="#A87B45" />
          <Path d="M28 62 L34 40 L66 40 L72 62 Z" fill={C.stamp} stroke={INK} strokeWidth={1.6} />
          <Rect x={34} y={44} width={32} height={4} fill="#FFFDF8" opacity={0.8} />
          <Path d="M40 40 L38 30 M46 40 L45 28 M52 40 L53 27 M58 40 L60 29" stroke="#E8B33C" strokeWidth={3} strokeLinecap="round" />
          <Path d="M78 66 L88 58" stroke="#E8B33C" strokeWidth={3.4} strokeLinecap="round" />
          <Circle cx={88} cy={57} r={2} fill="#E8B33C" />
        </G>
      )
    case 'charger':
      return (
        <G>
          <Rect x={0} y={0} width={100} height={100} fill="#DDD6C6" />
          <Rect x={34} y={26} width={32} height={40} rx={5} fill="#FFFDF8" stroke={INK} strokeWidth={1.8} />
          <Rect x={44} y={34} width={4} height={12} rx={2} fill={INK} />
          <Rect x={52} y={34} width={4} height={12} rx={2} fill={INK} />
          <Circle cx={50} cy={56} r={4} fill="none" stroke={INK} strokeWidth={1.6} />
          <Path d="M50 66 C50 78 30 78 30 88 C30 94 40 94 46 92" stroke={INK} strokeWidth={3} fill="none" strokeLinecap="round" />
          <Rect x={62} y={70} width={26} height={16} rx={3} fill={INK} />
          <Rect x={64} y={72} width={22} height={12} rx={2} fill="#3A5A9C" />
          <Rect x={65} y={73} width={5} height={10} fill={C.stamp} />
        </G>
      )
    case 'shower':
      return (
        <G>
          <Rect x={0} y={0} width={100} height={100} fill="#CFE0E4" />
          <Path d="M50 8 L50 22" stroke={INK} strokeWidth={3} />
          <Ellipse cx={50} cy={26} rx={14} ry={6} fill="#9FB6BC" stroke={INK} strokeWidth={1.6} />
          {[38, 46, 54, 62].map((x, i) => (
            <Path key={i} d={`M${x} 34 q2 8 0 16 q-2 8 0 14`} stroke="#7FA3AD" strokeWidth={2} fill="none" strokeLinecap="round" />
          ))}
          <Circle cx={30} cy={62} r={7} fill="#FFFDF8" opacity={0.85} />
          <Circle cx={40} cy={72} r={5} fill="#FFFDF8" opacity={0.7} />
          <Circle cx={68} cy={66} r={6} fill="#FFFDF8" opacity={0.8} />
          <Path d="M20 84 q6 -6 12 0 q6 6 12 0" stroke="#7FA3AD" strokeWidth={2} fill="none" />
        </G>
      )
    case 'fridge':
      return (
        <G>
          <Rect x={0} y={0} width={100} height={100} fill="#E4E9EC" />
          <Rect x={10} y={58} width={80} height={5} fill="#9FB6BC" />
          <Rect x={18} y={30} width={12} height={28} rx={3} fill={C.stamp} stroke={INK} strokeWidth={1.4} />
          <Rect x={21} y={24} width={6} height={8} rx={2} fill={INK} />
          <Rect x={38} y={36} width={10} height={22} rx={3} fill={C.brass} stroke={INK} strokeWidth={1.4} />
          <Rect x={56} y={40} width={14} height={18} rx={2} fill="#FFFDF8" stroke={INK} strokeWidth={1.4} />
          <Path d="M58 46 h10 M58 50 h8" stroke={INK} strokeWidth={1.2} />
          <Rect x={76} y={44} width={8} height={14} rx={2} fill={C.teal} stroke={INK} strokeWidth={1.2} />
        </G>
      )
    case 'bus':
      return (
        <G>
          <Rect x={0} y={0} width={100} height={100} fill="#D6DEF0" />
          <Rect x={8} y={40} width={84} height={44} rx={8} fill="#FFFDF8" stroke={INK} strokeWidth={1.8} />
          <Rect x={16} y={48} width={20} height={16} rx={3} fill="#9FB6BC" />
          <Rect x={42} y={48} width={20} height={16} rx={3} fill="#9FB6BC" />
          <Circle cx={26} cy={88} r={7} fill={INK} />
          <Circle cx={74} cy={88} r={7} fill={INK} />
          {[0, 1, 2].map((i) => (
            <Path key={i} d={`M${60 + i * 8} ${20 + i * 4} q6 -8 12 -2`} stroke={C.stamp} strokeWidth={2.4} fill="none" strokeLinecap="round" />
          ))}
        </G>
      )
    case 'sunset':
      return (
        <G>
          <Rect x={0} y={0} width={100} height={60} fill="#E8A25C" />
          <Rect x={0} y={40} width={100} height={20} fill="#D2604A" />
          <Circle cx={50} cy={52} r={16} fill="#E8B33C" />
          <Path d="M0 66 q20 -10 40 0 q20 10 40 0 q10 -5 20 0 L100 100 L0 100 Z" fill="#3A5A9C" />
          <Rect x={62} y={20} width={22} height={14} rx={3} fill={INK} />
          <Circle cx={73} cy={27} r={4} fill="#FFFDF8" />
        </G>
      )
    default:
      return null
  }
}

export function BoothPhoto({
  scene,
  face,
  caption,
  width = 200,
  stampText,
}: {
  scene: Scene
  face: FaceSpec
  caption: string
  width?: number
  stampText?: string
}) {
  const h = width * 1.18
  return (
    <View style={{ width, backgroundColor: '#FFFDF8', borderWidth: 2, borderColor: C.ink, borderRadius: 6, padding: 8, paddingBottom: 10 }}>
      <View style={{ borderRadius: 4, overflow: 'hidden', borderWidth: 1.5, borderColor: C.cardEdge }}>
        <Svg width="100%" height={width * 0.86} viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
          <Rect x={0} y={0} width={100} height={100} fill="#EFE9DC" />
          <SceneArt scene={scene} />
        </Svg>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 8 }}>
        <Face spec={face} size={34} radius={8} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.mono, fontSize: 10.5, color: C.inkSoft, lineHeight: 14 }}>{caption}</Text>
          <Text style={{ fontFamily: F.mono, fontSize: 9, color: C.muted, marginTop: 2 }}>EXHIBIT · RECONSTRUCTED</Text>
        </View>
        {stampText ? (
          <View style={{ borderWidth: 2, borderColor: C.stamp, borderRadius: 4, paddingHorizontal: 5, paddingVertical: 2, transform: [{ rotate: '-8deg' }] }}>
            <Text style={{ fontFamily: F.display, fontSize: 10, color: C.stamp, fontWeight: '900', letterSpacing: 1 }}>{stampText}</Text>
          </View>
        ) : null}
      </View>
    </View>
  )
}

export function Booth({
  scene,
  face,
  onShoot,
}: {
  scene: Scene
  face: FaceSpec
  onShoot: (scene: Scene) => void
}) {
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={{ position: 'relative' }}>
        <BoothPhoto scene={scene} face={face} caption={SCENE_LABEL[scene]} width={210} />
        <View
          style={{
            position: 'absolute',
            top: 10,
            right: 10,
            backgroundColor: 'rgba(34,38,46,0.85)',
            borderRadius: 4,
            paddingHorizontal: 6,
            paddingVertical: 2,
          }}
        >
          <Text style={{ fontFamily: F.mono, fontSize: 9, color: '#B9B3A4' }}>REC · 00:0{Math.floor(Math.random() * 9)}</Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 14, flexWrap: 'wrap', justifyContent: 'center' }}>
        {SCENES.map((s) => (
          <Pressable
            key={s}
            testID={`booth-scene-${s}`}
            onPress={() => onShoot(s)}
            style={{
              borderWidth: 2,
              borderColor: s === scene ? C.ink : C.cardEdge,
              borderRadius: 8,
              overflow: 'hidden',
              width: 52,
              height: 52,
            }}
          >
            <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
              <Rect x={0} y={0} width={100} height={100} fill="#EFE9DC" />
              <SceneArt scene={s} />
            </Svg>
          </Pressable>
        ))}
      </View>
      <Text style={{ fontFamily: F.mono, fontSize: 11, color: C.muted, marginTop: 10, textAlign: 'center' }}>
        Petty Court reconstructs. It does not surveil.
      </Text>
    </View>
  )
}