import React, { useMemo } from 'react';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { AvatarShapes } from '@/art/Avatar';
import { StampShapes } from '@/art/Stamp';
import { CAT_LABEL, computeRap } from '@/engine/rap';
import { getState, useStore } from '@/store/store';
import { C, F } from '@/theme';
import { CardSheet, wrap } from './Share';

export function RapShareCard({ svgRef }: { svgRef?: React.Ref<any> }) {
  const s = getState();
  const rap = computeRap(s, 'you');
  const maxN = Math.max(1, ...rap.byCat.map((b) => b.n));
  return (
    <Svg ref={svgRef} width="100%" height="100%" viewBox="0 0 1080 1350">
      <Defs>
        <LinearGradient id="rbg" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={C.plum2} />
          <Stop offset="1" stopColor={C.plum0} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={1080} height={1350} fill="url(#rbg)" />
      {Array.from({ length: 9 }).map((_, i) => (
        <Path key={i} d={`M540 700 L${-300 + i * 240} -100 L${-180 + i * 240} -100 Z`} fill={C.plum3} opacity={0.35} />
      ))}
      <SvgText x={60} y={104} fontFamily={F.display} fontSize={74} fill={C.gold}>
        PETTIFOG
      </SvgText>
      <SvgText x={1020} y={100} fontFamily={F.marker} fontSize={34} fill={C.mute} textAnchor="end">
        court of petty crimes
      </SvgText>
      <G transform="rotate(-1 540 700)">
        <Rect x={66} y={168} width={960} height={1030} rx={28} fill={C.ink} />
        <Rect x={56} y={156} width={960} height={1030} rx={28} fill={C.paper2} stroke={C.ink} strokeWidth={8} />
        <SvgText x={96} y={218} fontFamily={F.type} fontSize={32} fill={C.plum3}>
          CASE FILE No. {String(rap.fileNo).padStart(4, '0')}
        </SvgText>
        {/* mugshot */}
        <Rect x={96} y={246} width={400} height={500} rx={16} fill="#D8C79F" stroke={C.ink} strokeWidth={6} />
        {Array.from({ length: 8 }).map((_, i) => (
          <Rect key={i} x={96} y={270 + i * 56} width={i % 2 ? 34 : 56} height={4} fill={C.ink} opacity={0.5} />
        ))}
        <G transform="translate(116 262) scale(3.6)">
          <AvatarShapes face={s.me.face} mood="sus" bust />
        </G>
        <Rect x={126} y={650} width={340} height={78} rx={6} fill="#fff" stroke={C.ink} strokeWidth={5} transform="rotate(-2 296 690)" />
        <SvgText x={296} y={680} fontFamily={F.type} fontSize={22} fill={C.ink} textAnchor="middle" transform="rotate(-2 296 690)">
          PETTIFOG P.D.
        </SvgText>
        <SvgText x={296} y={714} fontFamily={F.display} fontSize={30} fill={C.ink} textAnchor="middle" transform="rotate(-2 296 690)">
          {rap.name.toUpperCase().slice(0, 12)}
        </SvgText>
        {/* name block */}
        <SvgText x={530} y={296} fontFamily={F.uiHeavy} fontSize={26} fill={C.plum3} letterSpacing={3}>
          KNOWN FOR
        </SvgText>
        {wrap(rap.epithet, 17, 3).map((ln, i) => (
          <SvgText key={i} x={530} y={362 + i * 62} fontFamily={F.display} fontSize={54} fill={C.ink}>
            {ln}
          </SvgText>
        ))}
        <SvgText x={530} y={560} fontFamily={F.uiHeavy} fontSize={24} fill={C.plum3} letterSpacing={3}>
          PETTINESS
        </SvgText>
        <Rect x={530} y={578} width={440} height={34} rx={17} fill={C.paper} stroke={C.ink} strokeWidth={5} />
        <Rect x={533} y={581} width={Math.max(20, (434 * rap.pettiness) / 100)} height={28} rx={14} fill={rap.pettiness > 70 ? C.red : C.gold} />
        <SvgText x={970} y={660} fontFamily={F.display} fontSize={48} fill={C.ink} textAnchor="end">
          {rap.pettiness}/100
        </SvgText>
        {/* stats */}
        {[
          { n: rap.convictions, l: 'GUILTY', c: C.red2 },
          { n: rap.acquittals, l: 'CLEARED', c: C.green2 },
          { n: rap.filed, l: 'FILED', c: C.ink },
          { n: rap.grudgesYouHold, l: 'GRUDGES OUT', c: C.plum3 },
        ].map((st, i) => (
          <G key={i} transform={`translate(${96 + i * 232} 784)`}>
            <Rect x={0} y={0} width={212} height={118} rx={16} fill={C.paper} stroke={C.ink} strokeWidth={5} />
            <SvgText x={106} y={70} fontFamily={F.display} fontSize={60} fill={st.c} textAnchor="middle">
              {st.n}
            </SvgText>
            <SvgText x={106} y={102} fontFamily={F.uiHeavy} fontSize={20} fill={C.plum3} textAnchor="middle" letterSpacing={2}>
              {st.l}
            </SvgText>
          </G>
        ))}
        {/* offenses */}
        {rap.byCat.slice(0, 3).map((b, i) => (
          <G key={b.cat} transform={`translate(96 ${946 + i * 46})`}>
            <SvgText x={0} y={30} fontFamily={F.uiBold} fontSize={28} fill={C.ink}>
              {CAT_LABEL[b.cat]}
            </SvgText>
            <Rect x={250} y={6} width={600} height={30} rx={15} fill={C.paper} stroke={C.ink} strokeWidth={4} />
            <Rect x={253} y={9} width={Math.max(16, (594 * b.n) / maxN)} height={24} rx={12} fill={C.gold} />
            <SvgText x={900} y={32} fontFamily={F.display} fontSize={30} fill={C.ink} textAnchor="end">
              {b.n}
            </SvgText>
          </G>
        ))}
        {/* what it says */}
        <SvgText x={96} y={1114} fontFamily={F.marker} fontSize={30} fill={C.red2}>
          what this says about me:
        </SvgText>
        {wrap(rap.insights[0] ?? '', 52, 2).map((ln, i) => (
          <SvgText key={i} x={96} y={1156 + i * 34} fontFamily={F.type} fontSize={28} fill={C.ink}>
            {ln}
          </SvgText>
        ))}
      </G>
      {rap.convictions > 0 ? (
        <G transform="translate(700 300) rotate(12)">
          <StampShapes text="ON FILE" color={C.red} w={300} h={90} />
        </G>
      ) : null}
      <SvgText x={540} y={1290} fontFamily={F.uiHeavy} fontSize={30} fill={C.mute} textAnchor="middle" letterSpacing={1}>
        PETTIFOG · TAKE YOUR FRIENDS TO COURT OVER NOTHING
      </SvgText>
    </Svg>
  );
}

export function RapShareSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const name = useStore((s) => s.me.name);
  return (
    <CardSheet visible={visible} onClose={onClose} wrapperId="share-card-rap" name="pettifog-rap-sheet" title="My Pettifog rap sheet" text={`${name}'s rap sheet. Allegedly.`}>
      {(ref) => <RapShareCard svgRef={ref} />}
    </CardSheet>
  );
}
