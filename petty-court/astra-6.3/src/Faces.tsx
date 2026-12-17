import React from 'react'
import Svg, { Circle as C, Ellipse as E, G, Path as P, Rect as R } from 'react-native-svg'
import { blue, gold, ink, lilac, paper, red, white } from './Bench'
export const names = ['You', 'Rocco', 'Pip', 'Dot', 'Gus', 'Bean', 'Jinx', 'Biscuit', 'Miso']
export const colors = [
  gold,
  '#97d9ff',
  '#b6ecd1',
  '#ffadbe',
  '#ffca6f',
  '#ffe585',
  '#b9a7fa',
  '#ffac86',
  '#a6d5fd',
]
export const ids = names.map((_, i) => i)
const pink = '#ff9388',
  tan = '#d38b56',
  green = '#92d351'
function Blush({ x = 24, y = 66, color = pink }) {
  return (
    <G fill={color} stroke="none">
      <E cx={50 - x} cy={y} rx={6} ry={3.7} />
      <E cx={50 + x} cy={y} rx={6} ry={3.7} />
    </G>
  )
}
function Eyes({ x = 14, y = 57, color = ink, happy = false }) {
  return happy ? (
    <P fill="none" stroke={color} strokeWidth={4} d={`M${46 - x} ${y}q4 -7 8 0 M${46 + x} ${y}q4 -7 8 0`} />
  ) : (
    <G fill={color} stroke="none">
      <E cx={50 - x} cy={y} rx={3.6} ry={5} />
      <E cx={50 + x} cy={y} rx={3.6} ry={5} />
    </G>
  )
}
const nose = <P d="M45 62Q50 59 55 62L50 67Z" fill={ink} />
const grin = <P d="M40 69Q45 74 50 66Q55 74 60 69" fill="none" strokeWidth={2.5} />
export function FaceArt({ id, happy = false }: { id: number; happy?: boolean }) {
  const face = <Eyes happy={happy} />
  return (
    <G stroke={ink} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round">
      {
        [
          <G key={0}>
            <P d="M14 105L16 59C16 9 84 5 84 56L87 105Z" fill={white} />
            <Blush />
            <Eyes happy={happy} x={13} />
            <P d="M43 66q7 8 14 0" fill="none" />
            <G transform="rotate(-11 50 40)">
              <P d="M17 40C15 0 76 -4 82 34Z" fill={red} />
              <P d="M50 10Q35 19 41 37M55 11Q72 21 68 37" fill="none" strokeWidth={2.2} />
              <C cx={49} cy={9} r={4} fill={ink} />
              <P d="M17 40Q47 27 82 34Q101 38 93 43Q89 47 47 42Q26 39 17 40Z" fill={red} />
            </G>
          </G>,
          <G key={1}>
            <P d="M24 104Q24 73 50 74Q76 73 76 104Z" fill={ink} />
            <P
              d="M18 45Q10 28 20 24Q27 22 39 33L73 31Q84 24 87 29Q92 37 82 49Q96 67 90 68L84 68L87 75L78 74Q46 94 19 74L12 76L15 68L9 67Z"
              fill="#979398"
            />
            <P
              d="M17 60Q20 46 35 47Q43 47 50 54Q59 43 72 48Q84 51 83 63Q75 77 56 64H41Q20 77 17 60Z"
              fill="#393039"
            />
            <E cx={50} cy={69} rx={16} ry={11} fill={paper} stroke="none" />
            <Eyes x={16} color={white} happy={happy} />
            {nose}
            {grin}
            <G transform="rotate(-10 48 35)">
              <P d="M19 33C17 8 64 -7 76 33Z" fill={red} />
              <P d="M37 27Q37 18 44 15M52 25L51 15" fill="none" strokeWidth={2} />
              <R x={15} y={27} width={65} height={15} rx={6} fill={red} />
              <R x={53} y={28} width={13} height={13} rx={2} fill={white} />
              <P d="M59 33v3" />
            </G>
          </G>,
          <G key={2}>
            <P
              d="M39 27Q30 14 33 11Q40 9 50 20Q50 9 55 12Q60 14 58 27C78 29 85 44 84 65Q82 78 73 81Q89 84 92 100H19Q14 86 22 75C4 55 21 33 39 27Z"
              fill={gold}
            />
            <Blush x={22} />
            <Eyes x={16} happy={happy} />
            <P
              d="M31 64C31 58 41 61 44 60Q51 56 56 60C60 62 67 60 67 65Q63 75 48 74Q32 73 31 64Z"
              fill="#ff873d"
            />
            <P d="M34 67H58" strokeWidth={2.3} />
            <P d="M15 58C11 7 92 9 85 61" strokeWidth={5} fill="none" />
            {[8, 75].map((x) => (
              <R key={x} x={x} y={45} width={15} height={26} rx={7} fill={lilac} />
            ))}
          </G>,
          <G key={3}>
            <P
              d="M23 104Q21 91 31 84Q0 69 25 46Q17 5 28 4Q40 2 43 38H55C60 -7 86 -5 73 46C98 73 77 80 69 85Q78 89 79 104Z"
              fill={white}
            />
            <P d="M31 17L35 37M68 19L64 38" stroke={pink} strokeWidth={6} />
            <Blush y={71} />
            <Eyes happy={happy} y={63} x={13} />
            <P d="M46 70l8 5M54 70l-8 5" strokeWidth={2.6} />
            <P d="M68 42Q47 55 53 29Q56 25 68 35C86 19 89 56 68 42Z" fill={red} />
            <C cx={68} cy={38} r={5} fill={pink} />
          </G>,
          <G key={4}>
            <P
              d="M19 45C0 24 24 10 37 29Q50 25 63 29C81 11 98 31 82 45C95 73 79 80 73 83Q82 93 85 103H15Q17 90 26 82Q7 76 19 45Z"
              fill={tan}
            />
            <E cx={50} cy={70} rx={16} ry={12} fill="#ffdcaa" stroke="none" />
            {face}
            {nose}
            <P d="M50 67v5m-5 0h10" strokeWidth={2.5} />
            <G fill="none">
              <C cx={34} cy={56} r={13} />
              <C cx={66} cy={56} r={13} />
              <P d="M47 54h6M21 53L13 51M79 53L87 51" />
            </G>
            <P d="M18 92Q49 79 83 92L87 105H13Z" fill="#58987b" />
          </G>,
          <G key={5}>
            <P
              d="M22 103Q21 88 28 80Q-1 69 17 48C12 24 37 18 46 36H56C71 16 90 32 84 49Q101 70 73 80Q80 89 79 103Z"
              fill={green}
            />
            <E cx={30} cy={44} rx={11} ry={12} fill={white} stroke="none" />
            <E cx={70} cy={44} rx={11} ry={12} fill={white} stroke="none" />
            <Eyes x={19} y={45} happy={happy} />
            <Blush x={26} y={61} />
            <P d="M33 65Q50 74 67 65" fill="none" />
            <P d="M37 27l-6 -15 13 6 6 -12 8 12 11 -7 -5 16Z" fill="#ff982c" />
            <P d="M35 101Q49 65 67 101Z" fill={paper} stroke="none" />
          </G>,
          <G key={6}>
            <P
              d="M17 105L26 82Q9 74 15 51L16 20Q16 15 22 19L41 33L60 32Q84 12 84 21L85 52Q91 75 75 82L86 102Z"
              fill="#3d3845"
            />
            <P d="M21 48L35 51M65 51L79 47" stroke={ink} fill="none" />
            <G fill="#ffea84" stroke="none">
              <E cx={33} cy={56} rx={9} ry={8} />
              <E cx={67} cy={56} rx={9} ry={8} />
            </G>
            <Eyes x={17} y={55} happy={happy} />
            <P d="M7 61l13 4M80 65l12 -5M88 73l-8 -2M10 73l10 -2" fill="none" />
            <P d="M45 64h10l-5 4Z" stroke={pink} fill={pink} />
            <P d="M27 84Q49 92 74 84L77 94Q47 101 24 94Z" fill={red} />
            <C cx={50} cy={94} r={6} fill={gold} />
          </G>,
          <G key={7}>
            <P d="M21 103Q22 90 29 83C6 78 11 25 49 26Q85 24 82 65Q81 76 72 84L80 104Z" fill="#ffe4ac" />
            <P
              d="M30 32Q20 18 11 42Q1 74 16 67Q24 65 30 32Z M66 30C80 12 103 73 84 67Q73 64 66 30Z"
              fill="#b97546"
            />
            <E cx={64} cy={54} rx={10} ry={14} fill={tan} stroke="none" />
            {face}
            {nose}
            <P d="M45 71V77C45 85 55 85 55 77V71Z" fill={pink} />
            {grin}
            <P d="M23 91Q40 83 70 89L76 99L40 94L21 99Z" fill={blue} />
          </G>,
          <G key={8}>
            <P
              d="M36 22Q48 8 60 24Q77 19 79 36Q96 41 87 57Q99 75 81 79Q80 94 67 91Q50 109 37 89Q19 97 17 81Q2 72 12 58Q2 43 21 36Q20 20 36 22Z"
              fill={white}
            />
            <P
              d="M29 46Q40 51 47 43Q58 50 67 43L72 49Q90 38 87 56Q84 66 74 62Q71 82 51 82Q27 81 26 62Q12 65 12 52Q13 40 26 50Z"
              fill="#77615d"
            />
            <Eyes color={white} x={12} y={59} happy={happy} />
            <P d="M47 68l3 3 4 -3" fill="none" />
            <G transform="translate(69 30)" fill={pink} strokeWidth={2.4}>
              <P d="M-6 -5C-6 -15 8 -14 7 -6Q18 -4 9 4Q12 16 1 10Q-9 17 -9 5Q-20 -4 -6 -5Z" />
              <C r={5} fill={gold} />
            </G>
          </G>,
        ][id]
      }
    </G>
  )
}
export const Face = React.memo(function Face({
  id,
  size = 60,
  happy = false,
}: {
  id: number
  size?: number
  happy?: boolean
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      style={{ borderRadius: size / 2, backgroundColor: colors[id], overflow: 'hidden' }}
    >
      <FaceArt id={id} happy={happy} />
      <C cx={50} cy={50} r={48} stroke={ink} fill="none" strokeWidth={size < 50 ? 4.5 : 3.6} />
    </Svg>
  )
})
