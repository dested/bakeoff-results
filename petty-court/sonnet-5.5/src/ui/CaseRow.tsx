import { useRouter } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { nameOf } from '@/engine/world';
import type { CaseRec } from '@/store/model';
import { getState } from '@/store/store';
import { C } from '@/theme';
import { Person } from './Person';
import { T } from './T';
import { Tap } from './Tap';

export function CaseRow({ c }: { c: CaseRec }) {
  const router = useRouter();
  const s = getState();
  const you = c.role !== 'juror';
  const win = c.role === 'plaintiff' ? c.verdict?.guilty : c.role === 'defendant' ? !c.verdict?.guilty : undefined;
  return (
    <Tap onPress={() => router.push(`/case/${c.id}`)} style={{ marginHorizontal: 16, marginBottom: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.paper, borderRadius: 14, borderWidth: 3, borderColor: C.ink, padding: 10 }}>
        <Person id={c.defendant} size={40} mood={c.verdict?.guilty ? 'sad' : 'proud'} />
        <View style={{ flex: 1 }}>
          <T f="uiHeavy" size={13} color={C.ink} numberOfLines={1}>
            {nameOf(s, c.plaintiff)} v. {nameOf(s, c.defendant)}: {c.title}
          </T>
          <T f="type" size={12} color={C.plum3} numberOfLines={1}>
            {c.sentenceId && s.sentences[c.sentenceId] ? s.sentences[c.sentenceId].short : c.status === 'recess' ? 'Struck from the record' : 'No sentence'}
            {you && win !== undefined ? (win ? ' · you won' : ' · you lost') : ''}
          </T>
        </View>
        <View style={{ backgroundColor: c.status === 'recess' ? C.teal : c.verdict?.guilty ? C.red : C.green, borderRadius: 8, borderWidth: 2.5, borderColor: C.ink, paddingHorizontal: 7, paddingVertical: 2 }}>
          <T f="display" size={12} color={c.verdict?.guilty && c.status !== 'recess' ? C.white : C.ink} lh={15}>
            {c.status === 'recess' ? 'RECESS' : c.verdict?.guilty ? 'GUILTY' : 'FREE'}
          </T>
        </View>
      </View>
    </Tap>
  );
}
