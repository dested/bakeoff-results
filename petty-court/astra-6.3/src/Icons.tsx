import Svg, { Circle as C, G, Path as P, Rect as R } from 'react-native-svg'
import { blue, gold, ink, lilac, mint, peach, red, white } from './Bench'
const paths = {
  sound: 'M3 9h4l6-5v16l-6-5H3z M16 9q3 3 0 6M19 6q6 6 0 12',
  mute: 'M3 9h4l6-5v16l-6-5H3z M17 10l5 5m0-5-5 5',
  help: 'M8 9a4 4 0 118 0q0 2-2 3t-2 3m0 4v.1',
  plus: 'M4 12h16M12 4v16',
  close: 'M5 5l14 14M5 19L19 5',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  back: 'M20 12H4m7 7-7-7 7-7',
  right: 'M9 5l7 7-7 7',
  down: 'M5 9l7 7 7-7',
  check: 'M3 13l6 6L21 5',
  more: 'M5 12h.1m7 0h.1m7 0h.1',
  share: 'M12 15V2M7 7l5-5 5 5M6 10H4v11h16V10h-2',
  save: 'M12 2v13m-5-5 5 5 5-5M3 17v4h18v-4',
  draw: 'M3 21l1-6L17 2l5 5L9 20zM14 5l5 5M5 15l4 4',
  text: 'M4 8V5h16v3m-8-3v14m-3 0h6',
  photo: 'M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 11-8 0 4 4 0 018 0',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 018 0v4m-4 4v2',
  trash: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4 0v-7',
  undo: 'M9 4L3 10l6 6m-6-6h11q7 0 7 9',
  heart: 'M12 21L4 13C-3 5 8-1 12 7C16-1 27 5 20 13Z',
  chat: 'M4 16q-8-13 8-13 11 0 10 9-1 9-13 7l-6 2zM8 11h.1m4 0h.1m4 0h.1',
  tick: 'M21 12a9 9 0 11-18 0 9 9 0 0118 0M8 12l3 3 5-6',
  time: 'M21 12a9 9 0 11-18 0 9 9 0 0118 0M12 7v6l3 2',
  dice: 'M3 3h18v18H3zM8 8h.1M12 12h.1M16 16h.1',
  pause: 'M8 6v12m8-12v12',
  play: 'M6 3l14 9-14 9z',
  file: 'M5 2h10l4 4v16H5zM9 10h6M9 14h4M9 18h6',
  people: 'M14 8a4 4 0 11-8 0 4 4 0 018 0M2 21c0-10 16-10 16 0M17 5q5 3 0 6M19 15q3 1 3 6',
  shield: 'M12 2L3 6q0 12 9 16 9-4 9-16zM8 12l3 3 5-6',
  swap: 'M3 7h17l-4-4M21 17H4l4 4',
  court: 'M2 9l10-7 10 7v1H2zM4 19v-9h3v9m3 0v-9h4v9m3 0v-9h3v9M2 19h20v3H2z',
  records: 'M2 20V5h8l2 3h8v3M2 20l3-9h17l-3 9z',
  sentences: 'M4 17V5Q4 2 7 2h14q-2 0-2 4v12q0 4-4 4H6M8 7h7M8 11h5M1 17h13q-1 5 2 5H6q-5 0-5-5Z',
  gavel: 'M11 3l10 10-5 5L6 8zM5 9l7-7M15 19l7-7M10 12L2 20l2 2 8-8',
  filter: 'M3 8h5m4 0h9M3 16h10m4 0h4M8 6h4v4H8zM13 14h4v4h-4z',
}
export type SymbolName = keyof typeof paths
export function Icon({
  name,
  size = 22,
  color = ink,
  fill = 'none',
  weight,
}: {
  name: SymbolName
  size?: number
  color?: string
  fill?: string
  weight?: number
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <P
        d={paths[name]}
        stroke={color}
        strokeWidth={weight ?? (name === 'more' ? 4 : 2.5)}
        strokeLinejoin="round"
        strokeLinecap="round"
        fill={fill}
      />
    </Svg>
  )
}
export function Fry({ x = 0, y = 0, r = 0 }) {
  return (
    <G transform={`translate(${x} ${y}) rotate(${r} 30 33)`}>
      <R x={26} y={5} width={8} height={32} rx={1} fill={gold} />
      <P d="M30 9v9" stroke="#fff4a6" strokeWidth={2} />
    </G>
  )
}
export function Prop({ kind, size = 45 }: { kind: number; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 60 60">
      <G stroke={ink} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round">
        {
          [
            <G key={0} transform="rotate(-7 30 30)">
              <Fry x={-11} y={5} r={-18} />
              <Fry x={-6} />
              <Fry x={5} y={3} r={9} />
              <Fry x={11} y={7} r={23} />
              <P d="M9 25Q30 41 51 25L46 55H14Z" fill={red} />
              <P d="M21 41q10 11 18 0" fill="none" stroke={white} strokeWidth={4} />
            </G>,
            <G key={1} transform="rotate(13 30 30)">
              <P d="M17 39l-5 16m29-16 6 16M24 7L11 18M34 7l14 11" fill="none" strokeWidth={4} />
              <C cx={30} cy={32} r={21} fill={red} />
              <C cx={30} cy={32} r={16} fill={white} />
              <P d="M30 21v12l8 1" fill="none" />
              <P d="M5 18Q8 -3 24 7ZM36 7Q56 -2 55 18Z" fill={red} />
            </G>,
            <G key={2} transform="rotate(12 30 30)">
              <P d="M29 37v5c0 19 22 14 22 0V28M22 6v13m14-13v13" fill="none" strokeWidth={4} />
              <R x={15} y={15} width={28} height={25} rx={6} fill={white} />
              <P d="M31 18l-9 11h6l-1 9 9-13h-6z" fill={gold} strokeWidth={2} />
            </G>,
            <G key={3}>
              <P d="M10 14L7 52m44-39 2 39M21 4l9 10 9-10" fill="none" />
              <R x={4} y={13} width={52} height={35} rx={5} fill={lilac} />
              <R x={9} y={18} width={32} height={24} rx={5} fill={white} />
              <P d="M21 24l10 6-10 6z" fill={red} />
              <P d="M46 25h4m-4 6h4" />
            </G>,
            <G key={4} transform="rotate(-9 30 30)">
              <P d="M9 39C-5 11 22 6 30 6Q58 6 56 30Q54 50 27 48L9 56Z" fill={mint} />
              <P d="M17 25l6 7 11-12m-7 6 5 6 11-12" fill="none" />
            </G>,
            <G key={5} transform="rotate(10 30 30)">
              <P d="M17 47V11L50 4V38M17 20L50 13" fill={red} strokeWidth={4} />
              <C cx={11} cy={48} r={8} fill={lilac} />
              <C cx={43} cy={40} r={8} fill={lilac} />
            </G>,
            <G key={6}>
              <P d="M5 36Q15 15 21 9L51 12Q53 25 45 48L19 55Z" fill={blue} />
              <P d="M29 13Q21 28 17 42L44 38M11 24l37 2M20 9L8 6l-5 10 10 6" fill={white} />
              <P d="M21 18l-9 18 7 7 7-22Z" fill={lilac} />
            </G>,
            <G key={7}>
              <P d="M6 42L16 9L53 18L44 53Z" fill={white} />
              <P d="M17 26q18 13 34 4L44 53 6 42Z" fill={peach} />
              <P d="M22 19l16 4m-4 10-7 10" fill="none" />
              <C cx={19} cy={36} r={2} />
              <C cx={35} cy={42} r={2} />
            </G>,
            <G key={8} transform="rotate(-10 30 30)">
              <P d="M11 6h27l11 11v37H11Z" fill={white} />
              <P d="M38 6v12h11" fill={gold} />
              <P d="M22 27q2 -9 11 -7q11 6 1 12l-4 4v2m0 7v1" strokeWidth={5} fill="none" />
            </G>,
          ][kind]
        }
      </G>
    </Svg>
  )
}
