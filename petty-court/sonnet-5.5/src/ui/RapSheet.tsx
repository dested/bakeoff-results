import React, { useMemo } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { Icon } from '@/art/icons';
import { Stamp } from '@/art/Stamp';
import { CONTENT } from '@/content';
import { CAST } from '@/data/cast';
import { CAT_LABEL, computeRap } from '@/engine/rap';
import { useStore } from '@/store/store';
import { C } from '@/theme';
import type { FriendId, PersonId } from '@/types';
import { Person } from './Person';
import { T } from './T';

const WALL = '#D8C79F';

function Stat({ n, label, color = C.ink }: { n: number | string; label: string; color?: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingVertical: 6, backgroundColor: C.paper, borderRadius: 12, borderWidth: 2.5, borderColor: C.ink }}>
      <T f="display" size={26} color={color} lh={28}>
        {n}
      </T>
      <T f="uiHeavy" size={10} color={C.plum3} ls={0.8} upper lh={12}>
        {label}
      </T>
    </View>
  );
}

/** A manila-folder rap sheet with a mugshot. This is the screen people show each other. */
export function RapSheet({ who }: { who: PersonId }) {
  const s = useStore((st) => st);
  const rap = useMemo(() => computeRap(s, who), [s.record, s.sentences, s.cases, s.rel, s.me, who]);
  const { width: winW } = useWindowDimensions();
  const W = Math.min(winW, 480) - 28;
  const friend = who === 'you' ? null : CAST[who as FriendId];
  const accent = friend?.color ?? C.gold;
  const maxN = Math.max(1, ...rap.byCat.map((b) => b.n));
  const bullets = who === 'you' ? rap.insights : CONTENT.PROFILES[who as FriendId].bullets.slice(0, 3);
  return (
    <View style={{ width: W, alignSelf: 'center' }}>
      {/* folder tab */}
      <View style={{ alignSelf: 'flex-start', marginLeft: 18, backgroundColor: C.paper3, borderTopLeftRadius: 12, borderTopRightRadius: 12, borderWidth: 3, borderBottomWidth: 0, borderColor: C.ink, paddingHorizontal: 14, paddingTop: 4, paddingBottom: 2 }}>
        <T f="type" size={13} color={C.ink} lh={16}>
          CASE FILE No. {String(rap.fileNo).padStart(4, '0')}
        </T>
      </View>
      <View style={{ backgroundColor: C.paper2, borderRadius: 18, borderTopLeftRadius: 4, borderWidth: 3, borderColor: C.ink, padding: 12, boxShadow: `0px 5px 0px 0px ${C.ink}` }}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          {/* mugshot */}
          <View style={{ width: W * 0.4, height: W * 0.52, backgroundColor: WALL, borderRadius: 10, borderWidth: 3, borderColor: C.ink, overflow: 'hidden', alignItems: 'center' }}>
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
              <View key={i} style={{ position: 'absolute', left: 0, top: 10 + i * (W * 0.52 / 7), width: i % 2 ? 14 : 24, height: 2, backgroundColor: C.ink, opacity: 0.55 }} />
            ))}
            <View style={{ position: 'absolute', left: 6, bottom: 0, top: 0, width: 2, backgroundColor: C.ink, opacity: 0.4 }} />
            <View style={{ marginTop: 14 }}>
              <Person id={who} size={W * 0.4 - 6} mood={who === 'you' ? 'sus' : 'neutral'} bust />
            </View>
            <View style={{ position: 'absolute', bottom: 8, left: 14, right: 14, backgroundColor: C.white, borderRadius: 4, borderWidth: 3, borderColor: C.ink, paddingVertical: 3, alignItems: 'center', transform: [{ rotate: '-2deg' }] }}>
              <T f="type" size={11} color={C.ink} lh={13}>
                PETTIFOG P.D.
              </T>
              <T f="display" size={14} color={C.ink} lh={17} numberOfLines={1}>
                {rap.name.toUpperCase()}
              </T>
              <T f="type" size={11} color={C.red2} lh={13}>
                #{String(rap.fileNo * 7).slice(0, 5)}
              </T>
            </View>
          </View>
          <View style={{ flex: 1 }}>
            <T f="uiHeavy" size={11} color={C.plum3} ls={1} upper>
              {who === 'you' ? 'Your record' : friend!.epithet}
            </T>
            <T f="display" size={30} color={C.ink} lh={32} numberOfLines={1}>
              {rap.name}
            </T>
            <View style={{ alignSelf: 'flex-start', backgroundColor: accent, borderRadius: 8, borderWidth: 2.5, borderColor: C.ink, paddingHorizontal: 8, paddingVertical: 2, marginTop: 4, transform: [{ rotate: '-1.5deg' }] }}>
              <T f="marker" size={14} color={C.ink} lh={18}>
                {rap.epithet}
              </T>
            </View>
            <T f="uiBold" size={12} color={C.plum3} style={{ marginTop: 8 }}>
              PETTINESS
            </T>
            <View style={{ height: 14, borderRadius: 7, backgroundColor: C.paper, borderWidth: 2.5, borderColor: C.ink, overflow: 'hidden' }}>
              <View style={{ width: `${rap.pettiness}%`, height: '100%', backgroundColor: rap.pettiness > 70 ? C.red : C.gold }} />
            </View>
            <T f="display" size={16} color={C.ink} lh={20}>
              {rap.pettiness}/100
            </T>
            {friend ? (
              <T f="ui" size={12} color={C.plum3} lh={15} style={{ marginTop: 2 }}>
                {friend.blurb}
              </T>
            ) : null}
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
          <Stat n={rap.convictions} label="Guilty" color={C.red2} />
          <Stat n={rap.acquittals} label="Cleared" color={C.green2} />
          <Stat n={rap.filed} label="Filed" />
          <Stat n={who === 'you' ? rap.grudgesYouHold : rap.grudgesAgainstYou.length} label={who === 'you' ? 'Grudges out' : 'Grudges'} color={C.plum3} />
        </View>

        {rap.byCat.length ? (
          <View style={{ marginTop: 12 }}>
            <T f="uiHeavy" size={11} color={C.plum3} ls={1.2} upper>
              Offenses on file
            </T>
            {rap.byCat.slice(0, 4).map((b) => (
              <View key={b.cat} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 5 }}>
                <T f="uiBold" size={13} color={C.ink} style={{ width: 92 }}>
                  {CAT_LABEL[b.cat]}
                </T>
                <View style={{ flex: 1, height: 14, borderRadius: 7, backgroundColor: C.paper, borderWidth: 2, borderColor: C.ink, overflow: 'hidden' }}>
                  <View style={{ width: `${(b.n / maxN) * 100}%`, height: '100%', backgroundColor: accent }} />
                </View>
                <T f="display" size={14} color={C.ink} style={{ width: 22, textAlign: 'right' }}>
                  {b.n}
                </T>
              </View>
            ))}
          </View>
        ) : null}

        <View style={{ marginTop: 12, backgroundColor: C.paper, borderRadius: 12, borderWidth: 2.5, borderColor: C.ink, padding: 10 }}>
          <T f="marker" size={13} color={C.red2} lh={16}>
            {who === 'you' ? 'What this says about you' : `What this says about ${rap.name}`}
          </T>
          {who !== 'you' && rap.headline ? (
            <T f="uiHeavy" size={15} color={C.ink} lh={19} style={{ marginTop: 2 }}>
              {rap.headline}
            </T>
          ) : null}
          {bullets.map((b, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
              <T f="type" size={13} color={C.red2} lh={17}>
                {'>'}
              </T>
              <T f="type" size={13} color={C.ink} lh={17} style={{ flex: 1 }}>
                {b}
              </T>
            </View>
          ))}
        </View>

        {who !== 'you' && rap.grudgesAgainstYou.length ? (
          <View style={{ marginTop: 10, backgroundColor: C.plum, borderRadius: 12, borderWidth: 2.5, borderColor: C.ink, padding: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Icon name="fire" size={15} color={C.gold} />
              <T f="uiHeavy" size={12} color={C.gold} upper ls={1}>
                {rap.name} still hasn't forgotten
              </T>
            </View>
            {rap.grudgesAgainstYou.slice(0, 4).map((g) => (
              <T key={g.id} f="uiBold" size={14} color={C.paper} style={{ marginTop: 3 }}>
                - {g.text}
              </T>
            ))}
          </View>
        ) : null}
        {who === 'you' && rap.convictions > 0 ? (
          <View pointerEvents="none" style={{ position: 'absolute', right: 10, top: 132, opacity: 0.9 }}>
            <Stamp text="ON FILE" color={C.red} width={104} rotate={12} />
          </View>
        ) : null}
      </View>
    </View>
  );
}
