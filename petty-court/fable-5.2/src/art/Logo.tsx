// App logo mark: Judge Crumb, wig and all, on fry-yellow.
import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { C } from '@/theme';
import { JUDGE_ROBE, JudgeHead } from './Judge';

const INK = C.ink;
const o = { stroke: INK, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

/** `bleed` drops the rounded corners + outline and fills the whole square (for the app icon PNG). */
function LogoMarkImpl({ size, bleed = false }: { size: number; bleed?: boolean }): React.JSX.Element {
  const bottom = bleed ? 142 : 137;
  return (
    <Svg width={size} height={size} viewBox="18 2 140 140">
      {bleed ? <Rect x={18} y={2} width={140} height={140} fill={C.yellow} /> : <Rect x={21.5} y={5.5} width={133} height={133} rx={31} fill={C.yellow} />}
      <Circle cx={88} cy={74} r={56} fill="#FFDD77" />
      <Path d={`M 44 ${bottom} C 44 116 62 101 88 101 C 114 101 132 116 132 ${bottom} Z`} fill={JUDGE_ROBE} {...o} strokeWidth={7} />
      <JudgeHead pose="idle" />
      <Path d="M 58 107 Q 88 118 118 107" fill="none" stroke={INK} strokeWidth={13} strokeLinecap="round" />
      <Path d="M 58 107 Q 88 118 118 107" fill="none" stroke="#FFFFFF" strokeWidth={6} strokeLinecap="round" />
      <Path d={`M 79 113 L 88 114 L 87.4 ${bottom} L 75 ${bottom} Z`} fill="#FFFFFF" {...o} strokeWidth={5} />
      <Path d={`M 97 113 L 88 114 L 88.6 ${bottom} L 101 ${bottom} Z`} fill="#FFFFFF" {...o} strokeWidth={5} />
      {bleed ? null : <Rect x={21.5} y={5.5} width={133} height={133} rx={31} fill="none" stroke={INK} strokeWidth={7} />}
    </Svg>
  );
}

export const LogoMark = React.memo(LogoMarkImpl) as (p: { size: number; bleed?: boolean }) => React.JSX.Element;
