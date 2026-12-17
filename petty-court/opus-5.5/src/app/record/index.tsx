import { router } from 'expo-router';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Line } from 'react-native-svg';

import { NPCS, PEOPLE } from '@/data/people';
import { summarize } from '@/engine/record';
import { bookingNo, nameOf } from '@/engine/text';
import type { PersonId } from '@/engine/types';
import { useWorld } from '@/store/store';
import { sfx } from '@/audio/sfx';
import { haptic } from '@/ui/feedback';
import { FaceOf } from '@/ui/CaseBits';
import { Card, Press, Rise, SectionLabel, Txt } from '@/ui/kit';
import { Mugshot } from '@/ui/Mugshot';
import { TabBar } from '@/ui/TabBar';
import { C } from '@/ui/theme';

export default function RecordIndex() {
  const w = useWorld();
  const insets = useSafeAreaInsets();
  const { width: winW } = useWindowDimensions();
  const W = Math.min(winW, 520);
  const people: PersonId[] = ['you', ...NPCS];
  const sums = people.map((p) => summarize(w, p));
  const cell = (W - 32 - 12) / 2;
  const you = sums[0];
  return (
    <View style={{ flex: 1, backgroundColor: C.paper, paddingTop: insets.top }}>
      <View style={{ paddingHorizontal: 16, paddingTop: 8 }}>
        <Txt v="display" size={28}>
          THE RECORD
        </Txt>
        <Txt v="black" size={11} color={C.ink2} upper spacing={1.6}>
          Everyone’s crimes. Everyone’s grudges.
        </Txt>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 140, paddingTop: 12 }}>
        <Rise>
          <Press onPress={() => router.push('/record/you')} filmId="record-you" color={C.mustard} faceStyle={{ padding: 12, flexDirection: 'row', gap: 14, alignItems: 'center' }}>
            <Mugshot id="you" size={112} name={nameOf('you')} mood="smug" no={bookingNo('you')} />
            <View style={{ flex: 1 }}>
              <Txt v="type" size={12} color={C.ink2}>
                YOUR RECORD
              </Txt>
              <Txt v="display" size={22} lh={25}>
                {you.title}
              </Txt>
              <Txt v="ui" size={13} color={C.ink2} numberOfLines={3}>
                {you.titleNote}
              </Txt>
              <Txt v="black" size={13} style={{ marginTop: 6 }}>
                {you.filed} filed · {you.won} won · {you.convicted} convicted
              </Txt>
            </View>
          </Press>
        </Rise>

        <SectionLabel>The usual suspects</SectionLabel>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {sums.slice(1).map((s, i) => (
            <Rise key={s.pid} delay={i * 40}>
              <Press onPress={() => router.push(`/record/${s.pid}`)} filmId={`record-${s.pid}`} style={{ width: cell }} faceStyle={{ padding: 8, alignItems: 'center' }}>
                <Mugshot id={s.pid} size={cell - 22} name={PEOPLE[s.pid].name} mood={s.convicted > s.acquitted ? 'smug' : 'neutral'} no={bookingNo(s.pid)} tint={PEOPLE[s.pid].color + '30'} />
                <Txt v="display" size={14.5} center lh={18} style={{ marginTop: 6 }} numberOfLines={2}>
                  {s.title}
                </Txt>
                <Txt v="bold" size={12} color={C.ink2} center>
                  {s.pid === 'biscuit' ? `${s.juryDuty} juries · votes ${s.guiltRate}% guilty` : `${s.convicted === 1 ? '1 conviction' : `${s.convicted} convictions`} · ${s.filed} filed`}
                </Txt>
              </Press>
            </Rise>
          ))}
        </View>

        <SectionLabel>The beef map</SectionLabel>
        <BeefMap size={W - 40} />
      </ScrollView>
      <TabBar active="record" />
    </View>
  );
}

/** Who holds what against whom. Thicker = older, deeper, pettier. */
function BeefMap({ size }: { size: number }) {
  const w = useWorld();
  const people: PersonId[] = ['you', 'dev', 'marisol', 'tom', 'priya', 'jules', 'nana', 'kenji', 'bea'];
  const r = size * 0.38;
  const pos = (i: number) => {
    const a = (i / people.length) * Math.PI * 2 - Math.PI / 2;
    return { x: size / 2 + r * Math.cos(a), y: size / 2 + r * Math.sin(a) };
  };
  const idx = (p: PersonId) => people.indexOf(p);
  const pairs = new Map<string, { a: PersonId; b: PersonId; lvl: number }>();
  for (const g of w.grudges) {
    if (idx(g.from) < 0 || idx(g.to) < 0) continue;
    const k = [g.from, g.to].sort().join('|');
    const e = pairs.get(k) ?? { a: g.from, b: g.to, lvl: 0 };
    e.lvl += g.level;
    pairs.set(k, e);
  }
  const face = size * 0.14;
  return (
    <Card pad={0} color={C.card}>
      <View style={{ width: size, height: size }}>
        <Svg width={size} height={size} style={{ position: 'absolute' }}>
          {[...pairs.values()].map((p) => {
            const A = pos(idx(p.a));
            const B = pos(idx(p.b));
            return <Line key={p.a + p.b} x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke={p.a === 'you' || p.b === 'you' ? C.red : C.ink} strokeWidth={1 + Math.min(9, p.lvl) * 0.9} strokeLinecap="round" opacity={0.25 + Math.min(1, p.lvl / 8) * 0.6} />;
          })}
        </Svg>
        {people.map((p, i) => {
          const P = pos(i);
          return (
            <Pressable
              key={p}
              accessibilityRole="button"
              accessibilityLabel={p === 'you' ? 'Your record' : `${nameOf(p)}'s record`}
              onPress={() => {
                sfx('tap2');
                haptic('select');
                router.push(`/record/${p}`);
              }}
              style={({ pressed }) => ({ position: 'absolute', left: P.x - face / 2 - 8, top: P.y - face / 2, width: face + 16, alignItems: 'center', transform: [{ scale: pressed ? 0.92 : 1 }] })}>
              <FaceOf id={p} size={face} mood={p === 'jules' ? 'smug' : 'neutral'} bg={PEOPLE[p].color + '55'} />
              {/* a paper tag, so grudge lines never run through a name */}
              <View style={{ backgroundColor: C.card, borderRadius: 6, paddingHorizontal: 4, marginTop: -3 }}>
                <Txt v="black" size={10.5}>
                  {nameOf(p)}
                </Txt>
              </View>
            </Pressable>
          );
        })}
      </View>
      <Txt v="ui" size={12} color={C.ink3} center style={{ paddingBottom: 10 }}>
        Grudges fade a little every week. The court believes in fresh fries.
      </Txt>
    </Card>
  );
}
