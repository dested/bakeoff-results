import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { Icon } from '@/art/icons';
import { mutateFace } from '@/art/faces';
import { CAST, ORDER } from '@/data/cast';
import { computeRap } from '@/engine/rap';
import { actions, useStore } from '@/store/store';
import { C } from '@/theme';
import { Btn } from '@/ui/Btn';
import { CaseRow } from '@/ui/CaseRow';
import { Person } from '@/ui/Person';
import { RapSheet } from '@/ui/RapSheet';
import { RapShareSheet } from '@/ui/RapShare';
import { Screen } from '@/ui/Screen';
import { T } from '@/ui/T';
import { Tap } from '@/ui/Tap';

export default function Record() {
  const router = useRouter();
  const s = useStore((st) => st);
  const { width: winW } = useWindowDimensions();
  const W = Math.min(winW, 480);
  const [share, setShare] = useState(false);
  const raps = useMemo(() => ORDER.map((f) => computeRap(s, f)), [s.record, s.sentences, s.cases, s.rel, s.me]);
  const files = s.caseOrder.map((id) => s.cases[id]).filter((c) => c && (c.status === 'recess' || (c.status === 'decided' && c.revealed))).slice(0, 25);
  const sorted = raps.slice().sort((a, b) => b.convictions - a.convictions);
  const cell = Math.floor((W - 32 - 10) / 2);
  return (
    <Screen scroll bottomPad={96} overlay={<RapShareSheet visible={share} onClose={() => setShare(false)} />}>
      <View style={{ paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <T f="display" size={28} color={C.gold}>
          THE RECORD
        </T>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Tap onPress={() => actions.setFace(mutateFace(s.me.face, 1))} film="record.face" style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: C.plum3, borderWidth: 3, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="dice" size={21} color={C.paper} />
          </Tap>
          <Tap onPress={() => setShare(true)} film="record.share" style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: C.gold, borderWidth: 3, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="share" size={21} color={C.ink} />
          </Tap>
        </View>
      </View>
      <RapSheet who="you" />
      <View style={{ paddingHorizontal: 16, marginTop: 22 }}>
        <T f="display" size={18} color={C.gold} ls={0.6}>
          EVERYONE ELSE'S
        </T>
        <T f="ui" size={13} color={C.mute} style={{ marginBottom: 10 }}>
          Tap a friend for their rap sheet. Warning: they have one on you too.
        </T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {sorted.map((r) => (
            <Tap key={r.who} onPress={() => router.push(`/friend/${r.who}`)} film={`record.friend.${r.who}`} style={{ width: cell }}>
              <View style={{ backgroundColor: C.plum2, borderRadius: 16, borderWidth: 3, borderColor: C.ink, padding: 10, flexDirection: 'row', gap: 8, alignItems: 'center', boxShadow: `0px 3px 0px 0px ${C.ink}` }}>
                <Person id={r.who} size={50} mood={r.convictions > 6 ? 'sweat' : 'neutral'} />
                <View style={{ flex: 1 }}>
                  <T f="uiHeavy" size={15} color={C.paper} lh={18}>
                    {r.name}
                  </T>
                  <T f="marker" size={11} color={CAST[r.who as keyof typeof CAST].color} lh={14} numberOfLines={2}>
                    {r.epithet}
                  </T>
                  <T f="ui" size={11} color={C.mute} lh={14}>
                    {r.convictions} guilty
                  </T>
                </View>
              </View>
            </Tap>
          ))}
        </View>
      </View>
      {files.length ? (
        <View style={{ marginTop: 22 }}>
          <View style={{ paddingHorizontal: 16, marginBottom: 8 }}>
            <T f="display" size={18} color={C.gold} ls={0.6}>
              YOUR CASE FILES
            </T>
            <T f="ui" size={13} color={C.mute}>
              Every verdict, replayable and shareable.
            </T>
          </View>
          {files.map((c) => (
            <CaseRow key={c.id} c={c} />
          ))}
        </View>
      ) : null}
    </Screen>
  );
}
