import React from 'react'
import Svg, { Circle, Path, Rect, Line, G, Ellipse } from 'react-native-svg'
import { C } from '../theme'

const INK = C.ink

export function IconGavel({ size = 22, colour = INK }: { size?: number; colour?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <G stroke={colour} strokeWidth={2} strokeLinecap="round" fill="none">
        <Path d="M4 20h9" />
        <Path d="M8.5 15.5 15 9" />
        <Rect x={12.2} y={4.2} width={7.5} height={5} rx={1.2} transform="rotate(45 16 6.7)" />
      </G>
    </Svg>
  )
}

export function IconBook({ size = 22, colour = INK }: { size?: number; colour?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <G stroke={colour} strokeWidth={2} strokeLinejoin="round" fill="none">
        <Path d="M4 5.5C4 4.7 4.7 4 5.5 4H11v16H5.5C4.7 20 4 19.3 4 18.5Z" />
        <Path d="M20 5.5C20 4.7 19.3 4 18.5 4H13v16h5.5c.8 0 1.5-.7 1.5-1.5Z" />
        <Line x1={12} y1={4} x2={12} y2={20} />
      </G>
    </Svg>
  )
}

export function IconCrew({ size = 22, colour = INK }: { size?: number; colour?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <G stroke={colour} strokeWidth={2} fill="none">
        <Circle cx={9} cy={8} r={3.2} />
        <Path d="M3.5 19c0-3 2.5-5 5.5-5s5.5 2 5.5 5" />
        <Circle cx={17} cy={9} r={2.4} />
        <Path d="M15.5 14.6c2.6-.6 5 1.2 5 4.4" />
      </G>
    </Svg>
  )
}

export function IconCamera({ size = 22, colour = INK }: { size?: number; colour?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <G stroke={colour} strokeWidth={2} fill="none" strokeLinejoin="round">
        <Path d="M3 8.5C3 7.7 3.7 7 4.5 7h2.6l1.2-2h7.4l1.2 2h2.6c.8 0 1.5.7 1.5 1.5v9c0 .8-.7 1.5-1.5 1.5h-15C3.7 19 3 18.3 3 17.5Z" />
        <Circle cx={12} cy={13} r={3.4} />
      </G>
    </Svg>
  )
}

export function IconPencil({ size = 22, colour = INK }: { size?: number; colour?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <G stroke={colour} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round">
        <Path d="M4 20l1-4L16 5l3 3L8 19Z" />
        <Path d="M14 7l3 3" />
      </G>
    </Svg>
  )
}

export function IconQuote({ size = 22, colour = INK }: { size?: number; colour?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <G fill={colour}>
        <Path d="M6 17c-1.7 0-3-1.3-3-3 0-3.2 2.3-5.8 5-6.6l.6 1.5C6.9 9.5 6 10.6 5.8 12H6Z" />
        <Path d="M14 17c-1.7 0-3-1.3-3-3 0-3.2 2.3-5.8 5-6.6l.6 1.5c-1.7.6-2.6 1.7-2.8 3.1H14Z" />
      </G>
    </Svg>
  )
}

export function IconStamp({ size = 22, colour = INK }: { size?: number; colour?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <G stroke={colour} strokeWidth={2} fill="none" strokeLinejoin="round">
        <Path d="M9 3.5h6l-1 6.5h-4Z" />
        <Rect x={4} y={10} width={16} height={4} rx={1.4} />
        <Path d="M5.5 17h13" />
        <Path d="M4.5 20.5h15" />
      </G>
    </Svg>
  )
}

export function IconCheck({ size = 20, colour = INK }: { size?: number; colour?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M4 12.5l5 5L20 6" stroke={colour} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  )
}

export function IconArrow({ size = 20, colour = INK }: { size?: number; colour?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M9 5l7 7-7 7" stroke={colour} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  )
}

export function IconScale({ size = 22, colour = INK }: { size?: number; colour?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <G stroke={colour} strokeWidth={1.9} fill="none" strokeLinecap="round">
        <Line x1={12} y1={4} x2={12} y2={19} />
        <Line x1={6} y1={7} x2={18} y2={7} />
        <Path d="M3 14a3 3 0 0 0 6 0L6 7Z" />
        <Path d="M15 14a3 3 0 0 0 6 0l-3-7Z" />
        <Line x1={8} y1={20} x2={16} y2={20} />
      </G>
    </Svg>
  )
}

export function IconPaperclip({ size = 20, colour = INK }: { size?: number; colour?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M20 10.5l-8 8a4.5 4.5 0 0 1-6.4-6.4l8-8a3 3 0 1 1 4.3 4.3l-8 8a1.5 1.5 0 0 1-2.2-2.2l7.3-7.2"
        stroke={colour}
        strokeWidth={1.9}
        fill="none"
        strokeLinecap="round"
      />
    </Svg>
  )
}