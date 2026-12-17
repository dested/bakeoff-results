import Svg, { Circle as C, Ellipse as E, G, Path as P, Rect as R } from 'react-native-svg'
import { Court, Petty } from './logo'
export const ink = '#211b1b',
  white = '#fffdf4',
  paper = '#fff6e3',
  gold = '#ffcf38',
  red = '#fa4c36',
  peach = '#ff9884',
  mint = '#96dfb5',
  lilac = '#cdb7fd',
  blue = '#9ddcff'
export function Star({ x = 0, y = 0, s = 1, color = white }) {
  return (
    <P
      d="M0 -14 Q1 -2 11 0 Q1 2 0 14 Q-2 2 -11 0 Q-2 -2 0 -14Z"
      transform={`translate(${x} ${y}) scale(${s})`}
      stroke={ink}
      strokeWidth={2.6}
      fill={color}
      strokeLinejoin="round"
    />
  )
}
export function Wordmark() {
  return (
    <G transform="rotate(-8 94 65)" strokeLinejoin="round">
      {[4, 0].map((dy) => (
        <G
          key={dy}
          transform={`translate(0 ${dy})`}
          fill={dy ? ink : white}
          stroke={ink}
          strokeWidth={dy ? 7 : 4}
        >
          <P d={Petty} transform="translate(5 0) scale(1.03 1.19)" />
          <P d={Court} transform="translate(-4 57) scale(1.06 1.19)" />
        </G>
      ))}
    </G>
  )
}
export function Gravel() {
  return (
    <G stroke={ink} strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round">
      <P fill="#b55d31" d="M-6 16Q-3 38 -9 87Q-11 98 0 98Q10 98 9 87Q4 35 6 16" />
      <P stroke="#ffb25e" strokeWidth={3} d="M-2 24L-3 50" />
      <R x={-32} y={-21} width={64} height={42} rx={7} fill="#994a29" />
      <P stroke="none" fill="#d67938" d="M-28 -18H27V5H-28Z" />
      <R x={-12} y={-21} width={24} height={42} fill={gold} />
      <P stroke="none" fill="#fff6a1" d="M-10 -18H10V-6H-10Z" />
      {[-41, 26].map((x) => (
        <G key={x}>
          <R x={x} y={-26} width={15} height={52} rx={6} fill="#bc6432" />
          <P d={`M${x + 5} -19v16`} strokeWidth={4} stroke="#ffb764" />
        </G>
      ))}
    </G>
  )
}
export function Judge({ blink = false, slam = false, happy = false }) {
  const wig = '#e4d9cf'
  return (
    <G stroke={ink} strokeWidth={3.4} strokeLinejoin="round" strokeLinecap="round">
      {/* the robe */}
      <P d="M-45 28Q-92 40 -97 100L82 103 Q77 50 43 31Z" fill="#37323b" />
      <P d="M-70 95Q-70 65 -94 69L-98 94M58 67L63 97H77M35 89L52 61" fill={ink} />
      <P d="M-68 53Q-50 35 -40 39L-41 84L-73 69Z M30 40L60 51L47 65L51 70L29 87Z" fill="#504653" />
      <P d="M-36 44L-12 62L10 39L24 38L-6 94H-25L-49 42Z" fill={white} />
      <P d="M-16 56L-34 90H2Z" fill="#fff7de" />
      <C cx={-15} cy={62} r={10} fill={gold} />
      <P d="M-20 62H-10M-15 62V69" strokeWidth={2.4} />
      <G transform={slam ? 'translate(0 7)' : ''}>
        {/* curls and ears */}
        <P
          d="M-66 -39C-88 -41 -92 -23 -83 -15C-94 -7 -92 4 -85 10C-97 22 -88 34 -77 34C-78 52 -49 54 -43 31L52 35C61 60 87 48 85 34C100 31 96 13 90 8C100 -4 94 -16 87 -18C94 -34 82 -40 72 -40Z"
          fill={wig}
        />
        <P
          d="M-67 -15Q-77 -76 -69 -78Q-64 -83 -26 -55Q-1 -62 28 -53Q60 -80 66 -76Q72 -74 69 -19 Q85 7 66 30C43 56 -45 54 -65 30Q-83 10 -67 -15Z"
          fill={white}
        />
        <P d="M-61 -63L-43 -49L-60 -36Z M57 -61L43 -49L60 -36Z" fill={peach} stroke="none" />
        <P d="M-69 15Q-33 53 63 22Q52 46 -3 45Q-54 45 -69 15Z" fill="#f9e6c6" stroke="none" />
        <P
          d="M-76 -31C-79 -44 -68 -53 -54 -53Q-50 -69 -33 -66Q-25 -79 -6 -71Q9 -79 23 -69Q39 -73 47 -58C60 -60 71 -51 71 -38C67 -17 43 -18 39 -30Q26 -22 18 -32Q-1 -24 -9 -34Q-24 -23 -35 -31C-42 -18 -63 -18 -62 -34"
          fill="#fff7e6"
        />
        <P
          d="M-35 -31C-41 -46 -19 -52 -21 -40 M-9 -34C-16 -49 4 -54 3 -42 M18 -32C8 -46 29 -52 29 -40M39 -30Q34 -41 44 -45"
          fill="none"
          strokeWidth={2.8}
        />
        {[-1, 1].map((s) => (
          <G transform={`scale(${s} 1)`} key={s}>
            {[-19, 5, 29].map((y, i) => (
              <G key={y} transform={`translate(${71 - i * 2} ${y})`}>
                <P
                  fill={i === 2 ? wig : '#fff5e5'}
                  d="M-5 -14C12 -23 25 -5 12 8C-2 21 -22 4 -12 -9Q-8 -14 -5 -14Z"
                />
                <P d="M2 3C-6 1 1 -8 6 -2Q10 5 3 10" strokeWidth={2.6} fill="none" />
              </G>
            ))}
          </G>
        ))}
        {/* under oath */}
        <G transform="translate(-9 2)">
          <E cx={-34} cy={12} rx={10} ry={5.8} fill={peach} stroke="none" />
          <E cx={41} cy={12} rx={11} ry={6} fill={peach} stroke="none" />
          {happy ? (
            <P d="M-33 2q7 -14 15 0M15 2q8 -14 16 0" fill="none" strokeWidth={5} />
          ) : (
            <G>
              {!blink && (
                <>
                  <E cx={-24} cy={-1} rx={4.5} ry={7.5} fill={ink} />
                  <E cx={21} cy={-1} rx={4.5} ry={7.5} fill={ink} />
                </>
              )}
              <P d="M-34 -10L-15 -5M12 -5L32 -11" strokeWidth={5} />
            </G>
          )}
          <P fill={ink} d="M-5 6Q0 3 4 6L0 10Z" />
          <P d="M0 9C-1 15 -8 18 -12 13 M0 9C1 16 10 17 12 13" fill="none" strokeWidth={2.9} />
        </G>
        <P d="M-55 8l-17 -4M-55 14l-20 3M41 10l19 -5M44 16l17 2" strokeWidth={2.7} />
      </G>
      <G
        transform={
          slam ? 'translate(-148 51) rotate(-91) scale(.89)' : 'translate(-110 11) rotate(-32) scale(.89)'
        }
      >
        <Gravel />
        <P
          d="M10 53C27 52 29 85 5 85C-21 87 -23 74 -18 70Q-24 62 -16 59Q-16 49 -3 50Q2 49 10 53Z"
          fill={white}
        />
        <P d="M-16 59L-7 59M-18 70L-9 70" strokeWidth={2.8} />
      </G>
      <P d="M26 95 C22 81 29 71 43 71C65 68 81 88 66 96Z" fill={white} />
      <P d="M39 86L38 94M51 86L53 94" strokeWidth={2.7} />
    </G>
  )
}
export function Desk({ x = -200, w = 400 }) {
  return (
    <G stroke={ink} strokeWidth={3.5} strokeLinejoin="round">
      <R x={x} y={95} width={w} height={70} fill="#ba6039" />
      <R x={x} y={94} width={w} height={13} fill="#ec9750" />
      <P d={`M${x} 111h${w}`} stroke="#803f29" strokeWidth={5} />
      <R x={-178} y={84} width={82} height={12} rx={4} fill="#914323" />
      <R x={-172} y={78} width={69} height={10} rx={5} fill="#e89245" />
    </G>
  )
}
export function Bench({ w, blink, slam }: { w: number; blink: boolean; slam: boolean }) {
  return (
    <Svg width={w} height={(w * 270) / 430} viewBox="0 0 430 270">
      <G fill="#ffdc5a">
        {Array.from({ length: 18 }, (_, i) => (
          <P d="M240 250L180 -180L285 -180Z" transform={`rotate(${i * 20} 240 250)`} key={i} />
        ))}
      </G>
      <G transform="translate(25 31) scale(.875 .96)">
        <Wordmark />
      </G>
      <Star x={19} y={38} s={0.68} />
      <Star x={145} y={17} s={0.7} color={ink} />
      <Star x={248} y={52} s={1.02} />
      <Star x={412} y={69} s={0.59} color={ink} />
      <Star x={42} y={208} s={1.0} />
      <Star x={77} y={191} s={0.48} color={ink} />
      <G transform="translate(326 151)">
        <Judge blink={blink} slam={slam} />
        <Desk x={-355} w={500} />
        <P
          d="M-209 56l-20 -1m25 13l-15 6M-202 43l-14 -9"
          fill="none"
          stroke={ink}
          strokeLinecap="round"
          strokeWidth={4}
        />
      </G>
    </Svg>
  )
}
