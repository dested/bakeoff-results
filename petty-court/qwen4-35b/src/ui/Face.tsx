import React from 'react'
import { View } from 'react-native'
import Svg, { Circle, Ellipse, G, Path, Rect, Line } from 'react-native-svg'
import type { FaceSpec } from '../data/crew'
import { C } from '../theme'

type Props = {
  spec: FaceSpec
  size?: number
  talking?: boolean
  happy?: boolean
  sad?: boolean
  radius?: number
}

const INK = '#22262E'

function Hair({ spec }: { spec: FaceSpec }) {
  const h = spec.hairColour
  switch (spec.hair) {
    case 'crop':
      return <Path d="M24 46 C24 26 36 18 50 18 C64 18 76 26 76 46 C70 36 62 32 50 32 C38 32 30 36 24 46 Z" fill={h} />
    case 'curls':
      return (
        <G fill={h}>
          <Circle cx={30} cy={34} r={9} />
          <Circle cx={42} cy={26} r={10} />
          <Circle cx={56} cy={25} r={10} />
          <Circle cx={68} cy={32} r={9} />
          <Circle cx={74} cy={44} r={7} />
          <Circle cx={26} cy={45} r={7} />
        </G>
      )
    case 'bun':
      return (
        <G fill={h}>
          <Circle cx={50} cy={16} r={11} />
          <Path d="M24 48 C24 28 36 20 50 20 C64 20 76 28 76 48 C70 38 62 34 50 34 C38 34 30 38 24 48 Z" />
        </G>
      )
    case 'long':
      return (
        <G fill={h}>
          <Path d="M22 52 C22 26 34 16 50 16 C66 16 78 26 78 52 L78 78 C74 78 72 70 72 58 C72 44 64 34 50 34 C36 34 28 44 28 58 C28 70 26 78 22 78 Z" />
        </G>
      )
    case 'buzz':
      return <Path d="M27 44 C27 28 37 21 50 21 C63 21 73 28 73 44 C68 36 60 33 50 33 C40 33 32 36 27 44 Z" fill={h} opacity={0.9} />
    case 'waves':
      return (
        <Path
          d="M24 48 C24 28 34 18 50 18 C66 18 76 28 76 48 C72 40 68 44 64 38 C60 44 56 40 50 36 C44 40 40 44 36 38 C32 44 28 40 24 48 Z"
          fill={h}
        />
      )
    case 'beanie':
      return (
        <G>
          <Path d="M25 40 C25 22 36 14 50 14 C64 14 75 22 75 40 Z" fill={h} />
          <Rect x={23} y={36} width={54} height={8} rx={4} fill={INK} opacity={0.8} />
        </G>
      )
    case 'cap':
      return (
        <G>
          <Path d="M26 40 C26 22 37 15 50 15 C63 15 74 22 74 40 Z" fill={h} />
          <Path d="M48 36 L84 40 C84 44 80 46 74 46 L48 44 Z" fill={h} />
          <Circle cx={50} cy={18} r={3} fill={INK} opacity={0.45} />
        </G>
      )
    case 'afro':
      return (
        <G fill={h}>
          <Circle cx={50} cy={34} r={26} />
          <Circle cx={30} cy={44} r={12} />
          <Circle cx={70} cy={44} r={12} />
        </G>
      )
    case 'side':
      return (
        <Path
          d="M24 50 C24 28 34 18 52 18 C68 18 76 28 76 44 C72 34 62 30 50 32 C40 34 32 40 28 52 Z"
          fill={h}
        />
      )
    default:
      return null
  }
}

function Eyes({ spec, talking }: { spec: FaceSpec; talking?: boolean }) {
  const y = 50
  switch (spec.eyes) {
    case 'dots':
      return (
        <G fill={INK}>
          <Circle cx={41} cy={y} r={2.8} />
          <Circle cx={59} cy={y} r={2.8} />
        </G>
      )
    case 'round':
      return (
        <G>
          <Circle cx={41} cy={y} r={4.6} fill="#FFFDF8" stroke={INK} strokeWidth={1.6} />
          <Circle cx={59} cy={y} r={4.6} fill="#FFFDF8" stroke={INK} strokeWidth={1.6} />
          <Circle cx={41.6} cy={y + 0.4} r={2} fill={INK} />
          <Circle cx={59.6} cy={y + 0.4} r={2} fill={INK} />
        </G>
      )
    case 'sleepy':
      return (
        <G stroke={INK} strokeWidth={2.2} strokeLinecap="round" fill="none">
          <Path d={`M36 ${y} q5 4 10 0`} />
          <Path d={`M54 ${y} q5 4 10 0`} />
        </G>
      )
    case 'wide':
      return (
        <G>
          <Ellipse cx={41} cy={y} rx={5.4} ry={5} fill="#FFFDF8" stroke={INK} strokeWidth={1.6} />
          <Ellipse cx={59} cy={y} rx={5.4} ry={5} fill="#FFFDF8" stroke={INK} strokeWidth={1.6} />
          <Circle cx={41} cy={y} r={2.4} fill={INK} />
          <Circle cx={59} cy={y} r={2.4} fill={INK} />
        </G>
      )
    case 'lines':
      return (
        <G stroke={INK} strokeWidth={2.4} strokeLinecap="round">
          <Line x1={36} y1={y} x2={46} y2={y} />
          <Line x1={54} y1={y} x2={64} y2={y} />
        </G>
      )
    default:
      return null
  }
}

function Brows({ spec }: { spec: FaceSpec }) {
  const y = 42
  const s = { stroke: INK, strokeWidth: 2.4, strokeLinecap: 'round' as const, fill: 'none' }
  switch (spec.brows) {
    case 'raised':
      return (
        <G {...s}>
          <Path d={`M35 ${y - 2} q6 -4 12 -1`} />
          <Path d={`M53 ${y - 3} q6 -3 12 1`} />
        </G>
      )
    case 'angry':
      return (
        <G {...s}>
          <Path d={`M35 ${y - 1} l12 4`} />
          <Path d={`M65 ${y - 1} l-12 4`} />
        </G>
      )
    case 'worried':
      return (
        <G {...s}>
          <Path d={`M35 ${y + 3} l12 -4`} />
          <Path d={`M65 ${y + 3} l-12 -4`} />
        </G>
      )
    default:
      return (
        <G {...s}>
          <Line x1={35} y1={y} x2={47} y2={y} />
          <Line x1={53} y1={y} x2={65} y2={y} />
        </G>
      )
  }
}

function Mouth({ spec, talking, happy, sad }: { spec: FaceSpec; talking?: boolean; happy?: boolean; sad?: boolean }) {
  const y = 64
  if (talking) {
    return <Ellipse cx={50} cy={y + 1} rx={5} ry={4.2} fill={INK} />
  }
  if (happy) {
    return <Path d={`M40 ${y - 2} q10 10 20 0`} stroke={INK} strokeWidth={2.6} strokeLinecap="round" fill="none" />
  }
  if (sad) {
    return <Path d={`M40 ${y + 3} q10 -8 20 0`} stroke={INK} strokeWidth={2.6} strokeLinecap="round" fill="none" />
  }
  switch (spec.mouth) {
    case 'smile':
      return <Path d={`M41 ${y - 1} q9 8 18 0`} stroke={INK} strokeWidth={2.6} strokeLinecap="round" fill="none" />
    case 'flat':
      return <Line x1={42} y1={y} x2={58} y2={y} stroke={INK} strokeWidth={2.6} strokeLinecap="round" />
    case 'open':
      return <Ellipse cx={50} cy={y + 1} rx={5.5} ry={4.5} fill={INK} />
    case 'smirk':
      return <Path d={`M42 ${y} q8 5 16 -2`} stroke={INK} strokeWidth={2.6} strokeLinecap="round" fill="none" />
    case 'grin':
      return (
        <G>
          <Path d={`M40 ${y - 2} q10 9 20 0 Z`} fill={INK} />
          <Rect x={43} y={y - 1} width={14} height={3} rx={1} fill="#FFFDF8" />
        </G>
      )
    case 'o':
      return <Circle cx={50} cy={y + 1} r={3.6} fill={INK} />
    default:
      return null
  }
}

function Accessory({ spec }: { spec: FaceSpec }) {
  switch (spec.accessory) {
    case 'glasses':
      return (
        <G stroke={INK} strokeWidth={2} fill="none">
          <Circle cx={41} cy={50} r={8.5} />
          <Circle cx={59} cy={50} r={8.5} />
          <Line x1={49.5} y1={50} x2={50.5} y2={50} />
          <Line x1={32.5} y1={48} x2={26} y2={46} />
          <Line x1={67.5} y1={48} x2={74} y2={46} />
        </G>
      )
    case 'shades':
      return (
        <G fill={INK}>
          <Rect x={32} y={45} width={17} height={10} rx={3} />
          <Rect x={51} y={45} width={17} height={10} rx={3} />
          <Line x1={49} y1={49} x2={51} y2={49} stroke={INK} strokeWidth={2} />
        </G>
      )
    case 'earrings':
      return (
        <G fill={C.brass} stroke={INK} strokeWidth={1}>
          <Circle cx={26} cy={62} r={3} />
          <Circle cx={74} cy={62} r={3} />
        </G>
      )
    case 'beard':
      return (
        <Path
          d="M30 58 C30 78 40 84 50 84 C60 84 70 78 70 58 C66 70 58 74 50 74 C42 74 34 70 30 58 Z"
          fill={spec.hairColour}
          opacity={0.95}
        />
      )
    case 'moustache':
      return <Path d="M42 60 q8 -4 16 0 q-8 4 -16 0 Z" fill={spec.hairColour} />
    case 'freckles':
      return (
        <G fill={INK} opacity={0.5}>
          <Circle cx={36} cy={58} r={1.1} />
          <Circle cx={39} cy={61} r={1.1} />
          <Circle cx={61} cy={61} r={1.1} />
          <Circle cx={64} cy={58} r={1.1} />
        </G>
      )
    case 'headset':
      return (
        <G stroke={INK} strokeWidth={2.4} fill="none">
          <Path d="M26 46 C26 26 74 26 74 46" />
          <Rect x={20} y={44} width={9} height={14} rx={4} fill={C.brass} stroke={INK} strokeWidth={1.6} />
          <Rect x={71} y={44} width={9} height={14} rx={4} fill={C.brass} stroke={INK} strokeWidth={1.6} />
        </G>
      )
    default:
      return null
  }
}

export function Face({ spec, size = 64, talking, happy, sad, radius }: Props) {
  const r = radius ?? size * 0.28
  return (
    <View style={{ width: size, height: size, borderRadius: r, overflow: 'hidden', backgroundColor: spec.bg }}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100">
        <Rect x={0} y={0} width={100} height={100} fill={spec.bg} />
        <G>
          <Ellipse cx={50} cy={56} rx={25} ry={27} fill={spec.skin} stroke={INK} strokeWidth={2} />
          <Hair spec={spec} />
          <Brows spec={spec} />
          <Eyes spec={spec} talking={talking} />
          <Mouth spec={spec} talking={talking} happy={happy} sad={sad} />
          <Accessory spec={spec} />
        </G>
      </Svg>
    </View>
  )
}

export function FaceRing({ spec, size = 44, active, colour }: { spec: FaceSpec; size?: number; active?: boolean; colour?: string }) {
  return (
    <View
      style={{
        width: size + 6,
        height: size + 6,
        borderRadius: size * 0.28 + 3,
        borderWidth: active ? 3 : 2,
        borderColor: active ? colour ?? C.ink : C.cardEdge,
        backgroundColor: active ? (colour ?? C.ink) : 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Face spec={spec} size={size} radius={size * 0.26} />
    </View>
  )
}