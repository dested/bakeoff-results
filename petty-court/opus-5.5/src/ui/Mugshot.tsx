import { View } from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';

import type { Mood, PersonId } from '@/engine/types';
import { FaceOf } from './CaseBits';
import { Txt } from './kit';
import { C, F } from './theme';

/** A mugshot: face against a height chart, holding a placard. */
export function Mugshot({ id, size, mood = 'neutral', no, name, tint = '#DCD3C4' }: { id: PersonId; size: number; mood?: Mood; no?: string; name: string; tint?: string }) {
  const h = size * 1.08;
  const lines = [];
  for (let i = 0; i <= 10; i++) {
    const y = (i / 10) * h;
    lines.push(<Line key={'l' + i} x1={0} x2={size} y1={y} y2={y} stroke={C.ink} strokeWidth={i % 2 === 0 ? 2 : 1} opacity={i % 2 === 0 ? 0.35 : 0.18} />);
    if (i % 2 === 0 && i > 0 && i < 10)
      lines.push(
        <SvgText key={'t' + i} x={6} y={y - 4} fontSize={size * 0.05} fill={C.ink} opacity={0.5} fontFamily={F.type}>
          {`${7 - i / 2}'`}
        </SvgText>,
      );
  }
  return (
    <View style={{ width: size, height: h, overflow: 'hidden', borderRadius: 12, borderWidth: 2.5, borderColor: C.ink, backgroundColor: tint }}>
      <Svg width={size} height={h} style={{ position: 'absolute' }}>
        <Rect x={0} y={0} width={size} height={h} fill={tint} />
        {lines}
      </Svg>
      <View style={{ position: 'absolute', left: size * 0.1, top: size * 0.06 }}>
        <FaceOf id={id} size={size * 0.8} mood={mood} />
      </View>
      <View
        style={{
          position: 'absolute',
          left: size * 0.16,
          right: size * 0.16,
          bottom: size * 0.05,
          backgroundColor: C.ink,
          borderRadius: 4,
          paddingVertical: size * 0.02,
          alignItems: 'center',
          borderWidth: 2,
          borderColor: '#000',
        }}>
        <Txt v="type" size={Math.max(8, size * 0.05)} color={C.paper} lh={Math.max(9, size * 0.06)}>
          ROO COURT {no ?? ''}
        </Txt>
        <Txt v="display" size={Math.max(10, size * 0.085)} color={C.white} lh={Math.max(12, size * 0.1)} numberOfLines={1}>
          {name.toUpperCase()}
        </Txt>
      </View>
    </View>
  );
}
