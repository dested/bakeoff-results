// The records office: everybody's past, on file.
import React from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { router } from 'expo-router';
import { C, OUTLINE } from '@/theme';
import { FRIENDS, FRIEND_BY_ID } from '@/content/cast';
import type { PersonId } from '@/content/types';
import { Avatar, Icon } from '@/art';
import { Face } from '@/ui/Face';
import { Card, Pill, Press, Screen, Stamp, T } from '@/ui/kit';
import { TabBar } from '@/ui/TabBar';
import { useW } from '@/ui/layout';
import { grudge, isFriend, label } from '@/engine/sim';
import { rapSheet } from '@/engine/records';
import { S, useCourt } from '@/engine/store';

function Row({ id, index }: { id: PersonId; index: number }) {
  const r = rapSheet(id);
  const beef = id !== 'you' ? grudge(id, 'you') : 0;
  return (
    <Animated.View entering={FadeInDown.delay(index * 45).duration(260)}>
      <Press onPress={() => router.push(`/records/${id}`)} sound="pop" filmId={`record-${id}`} scaleTo={0.97}>
        <Card style={{ padding: 10, flexDirection: 'row', alignItems: 'center', gap: 11 }} radius={18} color={id === 'you' ? '#FFFBEF' : C.card}>
          <Face id={id} look={S.you.look} size={58} mood={r.owed ? 'guilty' : r.convictions >= 3 ? 'smug' : 'neutral'} />
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <T v="title" size={label(id).length > 10 ? 14.5 : 17} numberOfLines={1} style={{ flexShrink: 1 }}>
                {id === 'you' ? S.you.name.trim() || 'You' : label(id)}
              </T>
              {id === 'you' ? <Pill text="that's you" color={C.ink} textColor={C.yellow} /> : !isFriend(id) ? <Pill text="real person" color={C.violet} /> : null}
            </View>
            <T v="black" size={12.5} color={C.violet} numberOfLines={1}>
              {r.title}
            </T>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 4, alignItems: 'center', flexWrap: 'wrap' }}>
              <Stat icon="gavel" n={r.convictions} text="convictions" />
              <Stat icon="scroll" n={r.filed} text="filed" />
              {r.owed ? <Pill text={`owes ${r.owed}`} color={C.red} icon="clock" /> : null}
              {beef >= 1.5 ? <Pill text="has beef with you" color={C.orange} textColor={C.ink} icon="bolt" /> : null}
            </View>
          </View>
          <Icon name="chevron" size={18} color={C.ink} />
        </Card>
      </Press>
    </Animated.View>
  );
}
function Stat({ icon, n, text }: { icon: 'gavel' | 'scroll'; n: number; text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
      <Icon name={icon} size={13} color={C.muted} />
      <T v="small" size={12} color={C.muted}>
        {n} {n === 1 ? text.replace(/s$/, '') : text}
      </T>
    </View>
  );
}

export default function Records() {
  useCourt();
  const W = useW();
  const sheets = FRIENDS.map((f) => rapSheet(f.id));
  const wanted = sheets.slice().sort((a, b) => b.owed * 3 + b.convictions - (a.owed * 3 + a.convictions))[0];
  const wf = FRIEND_BY_ID[wanted.id as keyof typeof FRIEND_BY_ID];
  const order: PersonId[] = ['you', ...S.guests.map((g) => g.id as PersonId), ...sheets.slice().sort((a, b) => b.convictions - a.convictions).map((s) => s.id)];
  return (
    <Screen edges={['top']}>
      <View style={{ paddingHorizontal: 16, paddingBottom: 6 }}>
        <T v="label" color={C.muted}>
          Everyone has a past
        </T>
        <T v="display" size={28}>
          Records Office
        </T>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
        <Press onPress={() => router.push(`/records/${wanted.id}`)} sound="pop" scaleTo={0.97} filmId="record-wanted">
          <View style={{ backgroundColor: C.paper2, borderRadius: 20, borderWidth: OUTLINE, borderColor: C.ink, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12, boxShadow: `0px 4px 0px ${C.ink}`, marginBottom: 14, marginTop: 4, transform: [{ rotate: '-1deg' }] }}>
            <View style={{ backgroundColor: C.card, borderRadius: 14, borderWidth: 2.5, borderColor: C.ink, padding: 6 }}>
              <Face id={wanted.id} size={Math.min(92, W * 0.22)} mood="smug" />
            </View>
            <View style={{ flex: 1 }}>
              <T v="display" size={W < 400 ? 20 : 25} color={C.red} style={{ letterSpacing: W < 400 ? 1 : 2 }} numberOfLines={1}>
                MOST WANTED
              </T>
              <T v="title" size={19}>
                {wf.name}, {wf.epithet}
              </T>
              <T v="type" size={12.5} style={{ marginTop: 3 }}>
                {wanted.convictions} convictions. {wanted.owed ? `${wanted.owed} sentence${wanted.owed > 1 ? 's' : ''} outstanding. ` : ''}Approach with snacks.
              </T>
            </View>
          </View>
        </Press>
        <View style={{ gap: 8 }}>
          {order.map((id, i) => (
            <Row key={id} id={id} index={i} />
          ))}
        </View>
      </ScrollView>
      <TabBar active="records" />
    </Screen>
  );
}
